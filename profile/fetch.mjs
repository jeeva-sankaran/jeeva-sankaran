import { mkdir, rename, writeFile } from 'node:fs/promises';
import config from './config.json' with { type: 'json' };

const { username } = config;
if (!/^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i.test(username)) {
  throw new Error('Set a valid GitHub username in profile/config.json.');
}

const headers = { 'User-Agent': 'GitHub-Profile-Cards', Accept: 'application/vnd.github+json' };

async function request(url, requestHeaders = headers) {
  const response = await fetch(url, {
    headers: requestHeaders,
    redirect: 'error',
    signal: AbortSignal.timeout(20_000),
  });
  return response;
}

async function api(path) {
  const url = `https://api.github.com/${path}`;
  const token = process.env.GITHUB_TOKEN;
  let response = await request(url, token ? { ...headers, Authorization: `Bearer ${token}` } : headers);
  if (token && [401, 403, 404].includes(response.status)) {
    await response.body?.cancel();
    response = await request(url);
  }
  if (!response.ok) throw new Error(`GitHub API returned HTTP ${response.status} for ${path}`);
  return response.json();
}

async function repoLanguages() {
  const repos = [];
  for (let page = 1; ; page += 1) {
    const batch = await api(`users/${username}/repos?type=owner&per_page=100&page=${page}`);
    repos.push(...batch.filter(repo => !repo.private && !repo.fork));
    if (batch.length < 100) break;
  }
  const languages = Object.create(null);
  for (const repo of repos.filter(repo => repo.language)) {
    const breakdown = await api(`repos/${username}/${encodeURIComponent(repo.name)}/languages`);
    for (const [language, bytes] of Object.entries(breakdown)) {
      languages[language] = (languages[language] ?? 0) + bytes;
    }
  }
  return { languages, repos: repos.length, stars: repos.reduce((total, repo) => total + repo.stargazers_count, 0) };
}

async function contributionCalendar() {
  const response = await request(`https://github.com/users/${username}/contributions`, { ...headers, Accept: 'text/html' });
  if (!response.ok) throw new Error(`Contribution calendar returned HTTP ${response.status}`);
  const html = await response.text();
  const tooltips = new Map([...html.matchAll(/<tool-tip\b([^>]*)>([^<]*)<\/tool-tip>/g)].map(([, attrs, text]) => [attribute(attrs, 'for'), text]));
  const calendar = [...html.matchAll(/<td\b([^>]*\bdata-date="\d{4}-\d{2}-\d{2}"[^>]*)>/g)]
    .map(([, attrs]) => {
      const date = attribute(attrs, 'data-date');
      const level = Number(attribute(attrs, 'data-level') ?? NaN);
      const label = tooltips.get(attribute(attrs, 'id'))?.trim() ?? '';
      const count = label.match(/^(No|[\d,]+) contributions?\b/);
      if (!count || !Number.isInteger(level) || level < 0 || level > 4) {
        throw new Error(`Could not read the contribution count for ${date}.`);
      }
      return { date, level, count: count[1] === 'No' ? 0 : Number(count[1].replaceAll(',', '')) };
    }).sort((first, second) => first.date.localeCompare(second.date));
  const dates = new Set(calendar.map(day => day.date));
  const dayMs = 86_400_000;
  if (calendar.length < 350 || calendar.length > 375 || dates.size !== calendar.length ||
      calendar.some((day, index) => index > 0 && Date.parse(day.date) - Date.parse(calendar[index - 1].date) !== dayMs)) {
    throw new Error('GitHub returned an unexpected contribution calendar. Existing cards were preserved.');
  }
  return calendar;
}

function attribute(attributes, name) {
  return attributes.match(new RegExp(`(?:^|\\s)${name}="([^"]*)"`))?.[1];
}

async function count(endpoint, query) {
  const results = await api(`search/${endpoint}?q=${encodeURIComponent(`${query} is:public`)}&per_page=1`);
  if (results.incomplete_results || !Number.isSafeInteger(results.total_count)) {
    throw new Error(`GitHub returned an incomplete ${endpoint} search.`);
  }
  return results.total_count;
}

const [calendar, repositories] = await Promise.all([contributionCalendar(), repoLanguages()]);
const from = calendar[0].date;
const to = calendar.at(-1).date;
const [commits, pullRequests, issues] = await Promise.all([
  count('commits', `author:${username} author-date:${from}..${to}`),
  count('issues', `author:${username} is:pr created:${from}..${to}`),
  count('issues', `author:${username} is:issue created:${from}..${to}`),
]);
const data = { calendar, ...repositories, commits, pullRequests, issues };
const dataFolder = new URL('./data/', import.meta.url);
await mkdir(dataFolder, { recursive: true });
const temporary = new URL(`./data/github.${process.pid}.tmp`, import.meta.url);
await writeFile(temporary, `${JSON.stringify(data)}\n`);
await rename(temporary, new URL('./data/github.json', import.meta.url));
console.log(`Fetched ${calendar.length} GitHub contribution days and ${repositories.repos} public repositories.`);
