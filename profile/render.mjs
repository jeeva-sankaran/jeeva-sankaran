import { mkdir, readFile, writeFile } from 'node:fs/promises';
import config from './config.json' with { type: 'json' };
import portrait from './portrait.json' with { type: 'json' };

const data = JSON.parse(await readFile(new URL('./data/github.json', import.meta.url), 'utf8'));
const out = new URL('./cards/', import.meta.url);
const root = new URL('../', import.meta.url);
const number = new Intl.NumberFormat('en-US');
const month = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' });
const shortDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

const themes = {
  dark: {
    bg: '#0C171E', panel: '#13252E', border: '#29434D', text: '#F1FCFC', muted: '#A6BFC4', accent: '#70E9DD',
    ramp: ['#192B33', '#24525A', '#277D7D', '#30B8AA', '#70E9DD'],
    photo: ['#12232C', '#19333D', '#24505B', '#2B6670', '#367E84', '#45999B', '#5CB6B4', '#86D4CD', '#B5ECE3'],
    series: ['#70E9DD', '#91B9FF', '#E9C486', '#F5A5A5', '#AFD99C', '#C3B0EF'],
  },
  light: {
    bg: '#F2FAFA', panel: '#E7F3F3', border: '#B7D1D4', text: '#10272E', muted: '#40636A', accent: '#075E60',
    ramp: ['#DFEDEE', '#B7DDDA', '#71B9B5', '#2E8988', '#075E60'],
    photo: ['#12343D', '#1F4851', '#2B626B', '#3B7B80', '#519596', '#72AFAE', '#92C6C2', '#BCDCD8', '#DEF0EC'],
    series: ['#087774', '#3766A5', '#936015', '#9E484A', '#426D34', '#6D4C93'],
  },
};

const pixelGlyphs = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01111', '10000', '10000', '10111', '10001', '10001', '01111'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
};

function escape(value) {
  return String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
}

function safeLink(value) {
  const link = new URL(value);
  if (!['https:', 'mailto:'].includes(link.protocol) || link.username || link.password || /[\s()<>]/.test(value)) {
    throw new Error(`Invalid profile link: ${value}`);
  }
  return value;
}

function box(x, y, width, height, fill, radius = 0, extra = '') {
  return `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${radius}" fill="${fill}" ${extra}/>`;
}

function label(x, y, value, size, fill, options = '') {
  return `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" ${options}>${escape(value)}</text>`;
}

function pop(band, content) {
  return `<g class="build" style="--delay:${Math.round(band * 55)}ms">${content}</g>`;
}

function panel(width, height, theme, content) {
  return box(.5, .5, width - 1, height - 1, theme.bg, 16, `stroke="${theme.border}"`) + content;
}

function svg(width, height, name, content) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="title">
<title id="title">${escape(name)}</title>
<style>
text{font-family:system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
.mono{font-family:ui-monospace,"Cascadia Mono","Segoe UI Mono",Consolas,monospace}
.build{animation:build 720ms cubic-bezier(.2,.75,.25,1) var(--delay,0ms) both}
@keyframes build{0%{opacity:.76;transform:translateY(2px)}100%{opacity:1;transform:translateY(0)}}
@media(prefers-reduced-motion:reduce){.build{animation:none}}
</style>
${content}
</svg>\n`;
}

function card(width, height, name, theme, content) {
  return svg(width, height, name, panel(width, height, theme, content));
}

function hero(theme, mobile = false) {
  const width = mobile ? 480 : 840;
  const height = mobile ? 238 : 322;
  const frame = mobile ? 12 : 16;
  const photoStep = mobile ? 3.7 : 6.15;
  const photoSize = Math.floor(photoStep * 40) + 2;
  const px = mobile ? 19 : 31;
  const py = mobile ? 43 : 37;
  const photoBands = Array.from({ length: 8 }, () => Array(9).fill(''));
  for (const [row, pixels] of portrait.entries()) {
    for (const [column, tone] of [...pixels].entries()) {
      const x = (px + column * photoStep).toFixed(1);
      const y = (py + row * photoStep).toFixed(1);
      const band = Math.floor((row + column) / 10);
      const size = photoStep - (mobile ? .54 : .9);
      photoBands[band][Number(tone)] += `M${x} ${y}h${size.toFixed(2)}v${size.toFixed(2)}h-${size.toFixed(2)}Z`;
    }
  }
  const photo = photoBands.map((tones, band) => pop(band, tones.map((path, tone) => path ? `<path fill="${theme.photo[tone]}" d="${path}"/>` : '').join(''))).join('');

  const x0 = mobile ? 199 : 330;
  const y0 = mobile ? 59 : 77;
  const pixelName = config.pixelName.toUpperCase();
  if (!/^[A-Z]{1,8}$/.test(pixelName)) throw new Error('Set a pixel name with 1–8 letters.');
  const step = Math.min(mobile ? 8.25 : 14.1, (width - x0 - 20) / (pixelName.length * 6 - 1));
  const ink = Array.from({ length: pixelName.length * 3 }, () => '');
  let back = '';
  for (const [letterIndex, letter] of [...pixelName].entries()) {
    const glyph = pixelGlyphs[letter];
    for (const [row, bits] of glyph.entries()) {
      for (const [column, bit] of [...bits].entries()) {
        const x = Math.round(x0 + (letterIndex * 6 + column) * step);
        const y = Math.round(y0 + row * step);
        back += box(x, y, step - 2, step - 2, theme.ramp[0], 1.5);
        if (bit === '1') ink[letterIndex * 3 + Math.floor(column / 2)] += box(x, y, step - 2, step - 2, theme.accent, 1.5);
      }
    }
  }
  const small = `class="mono"`;
  const fullName = label(x0, mobile ? 147 : 218, config.name, mobile ? 18 : 31, theme.text, 'font-weight="690"');
  const roles = mobile
    ? config.roleMobile.map((line, index) => label(x0, 176 + index * 22, line, 16, theme.muted)).join('')
    : label(x0, 252, config.role, 21, theme.muted);
  const location = label(x0, mobile ? 221 : 281, config.location, mobile ? 12 : 14, theme.muted, small);
  const frameBox = box(px - frame / 2, py - frame / 2, photoSize + frame, photoSize + frame, theme.panel, 3, `stroke="${theme.border}"`);
  const separatorX = mobile ? 180 : 303;
  return card(width, height, `${config.name} — ${config.role}`, theme,
    `${frameBox}${photo}<path d="M${separatorX} ${py}v${photoSize}" stroke="${theme.border}"/>${back}${ink.map((part, band) => pop(band + 3, part)).join('')}${fullName}${roles}${location}`);
}

function experience(theme, mobile = false) {
  const firstY = mobile ? 110 : 109;
  const gap = mobile ? 63 : 46;
  const height = firstY + gap * (config.experience.length - 1) + (mobile ? 57 : 31);
  const line = `<path d="M43 ${firstY - 6}V${firstY + gap * (config.experience.length - 1)}" stroke="${theme.ramp[2]}" stroke-width="2" class="build"/>`;
  const log = config.experience.map(({ place, role }, index) => {
    const y = firstY + index * gap;
    return pop(index + 3, `${box(37, y - 9, 13, 13, index === 0 ? theme.accent : theme.ramp[2], 2)}` +
      label(69, y + 4, place, mobile ? 22 : 21, theme.text, 'font-weight="650"') +
      label(mobile ? 69 : 416, y + (mobile ? 28 : 4), role, 19, theme.muted));
  }).join('');
  const width = mobile ? 480 : 840;
  return card(width, height, 'Experience', theme,
    label(32, 53, 'Experience', 30, theme.text, 'font-weight="700"') +
    label(width - 34, 52, 'git log --graph', 16, theme.accent, 'class="mono" text-anchor="end"') +
    line + log);
}

function stack(theme, mobile = false) {
  const cardWidth = mobile ? 480 : 840;
  let y = 86;
  const rows = config.stack.map(({ label: group, tools }, index) => {
    const heading = label(32, y, group, 17, theme.muted);
    let x = 32;
    const names = tools.map((tool, toolIndex) => {
      const width = 47 + tool.length * 9.5;
      if (x + width > cardWidth - 30 && x > 32) {
        x = 32;
        y += 45;
      }
      const chip = box(x, y + 12, width, 37, theme.panel, 5, `stroke="${theme.border}"`) +
        box(x + 11, y + 25, 10, 10, theme.ramp[3], 2) +
        label(x + 29, y + 36, tool, 16, theme.text);
      x += width + 10;
      return pop(index * 3 + toolIndex, chip);
    }).join('');
    y += 75;
    return heading + names;
  }).join('');
  return card(cardWidth, y - 8, 'Tech stack', theme, label(32, 53, 'Tech stack', 30, theme.text, 'font-weight="700"') + rows);
}

function summarizeActivity(calendar) {
  let longest = [];
  let run = [];
  let previous = [];
  for (const day of calendar) {
    if (!day.count) {
      previous = run;
      run = [];
      continue;
    }
    run.push(day.date);
    if (run.length > longest.length) longest = [...run];
  }
  const current = run.length || previous.length;
  return { longest, current, total: calendar.reduce((sum, day) => sum + day.count, 0) };
}

const activity = summarizeActivity(data.calendar);

function calendar(theme, mobile = false) {
  const width = mobile ? 480 : 840;
  const xStart = mobile ? 45 : 78;
  const step = mobile ? 7.8 : 13.5;
  const tileSize = mobile ? 6.1 : 10.5;
  const first = Date.parse(data.calendar[0].date);
  const offset = new Date(first).getUTCDay();
  const streak = new Set(activity.longest);
  const grouped = Array.from({ length: 12 }, () => '');
  const monthLabels = new Map();
  let previousMonth = '';
  for (const [index, day] of data.calendar.entries()) {
    const col = Math.floor((index + offset) / 7);
    const row = (index + offset) % 7;
    const x = Math.round((xStart + col * step) * 10) / 10;
    const y = 115 + row * 14;
    const monthName = month.format(new Date(day.date));
    const lastLabel = [...monthLabels.keys()].at(-1) ?? -10;
    if (monthName !== previousMonth && col < 52 && (index > 0 || Number(day.date.slice(-2)) <= 10) && (col - lastLabel) * step >= 29) {
      monthLabels.set(col, label(x, 99, monthName, 12, theme.muted, 'class="mono"'));
    }
    previousMonth = monthName;
    const outline = streak.has(day.date) ? `stroke="${theme.accent}" stroke-width="1.4"` : '';
    const tile = box(x, y, tileSize, 10.5, theme.ramp[day.level], 2, outline);
    grouped[Math.floor(col / 5)] += tile;
  }

  const weekLabels = ['Mon', 'Wed', 'Fri'].map((day, index) => label(mobile ? 12 : 32, 138 + index * 28, day, 12, theme.muted, 'class="mono"')).join('');
  const streakDates = [...new Set([activity.longest[0], activity.longest.at(-1)].filter(Boolean))];
  const streakRange = streakDates.map(day => shortDate.format(new Date(day))).join(' – ') || 'No active days';
  const metrics = [
    [number.format(activity.total), 'Contributions'],
    [`${activity.current} days`, 'Current streak'],
    [activity.longest.length === 1 ? '1 day' : `${activity.longest.length} days`, 'Longest streak'],
  ].map(([value, title], index) => {
    const x = 24 + index * (mobile ? 148 : 262);
    return label(x, 273, value, mobile ? 28 : 34, theme.text, 'font-weight="700"') + label(x, 298, title, 16, theme.muted);
  }).join('');
  return card(width, 335, 'GitHub contribution calendar', theme,
    label(24, 53, 'GitHub activity', 30, theme.text, 'font-weight="700"') +
    label(width - 24, 52, 'Past year', 16, theme.muted, 'class="mono" text-anchor="end"') +
    [...monthLabels.values()].join('') + weekLabels + grouped.map((group, index) => pop(index, group)).join('') +
    `<path d="M24 231H${width - 24}" stroke="${theme.border}"/>` + metrics +
    label(mobile ? 320 : 548, 319, streakRange, 13, theme.muted, 'class="mono"'));
}

function stats(theme) {
  const entries = [['Commits', data.commits], ['Pull requests', data.pullRequests], ['Issues', data.issues], ['Stars', data.stars], ['Repositories', data.repos]];
  const max = Math.max(1, ...entries.map(([, value]) => value));
  const towers = entries.map(([name, value], index) => {
    const x = 39 + index * 78;
    const levels = Math.ceil(7 * Math.log1p(value) / Math.log1p(max));
    const bricks = Array.from({ length: 7 }, (_, level) => {
      const tile = box(x - 14, 216 - level * 16, 28, 11, theme.ramp[level < levels ? 3 : 0], 2);
      return level < levels ? pop(level + index, tile) : tile;
    }).join('');
    return bricks + label(x, 103, number.format(value), 25, theme.text, 'font-weight="700" text-anchor="middle"') +
      label(x, 250, name, 12, theme.muted, 'text-anchor="middle"');
  }).join('');
  return panel(410, 295, theme,
    label(21, 45, 'Public GitHub stats', 23, theme.text, 'font-weight="700"') +
    towers + label(21, 274, 'Activity past year · stars and repos total', 13, theme.muted));
}

function percentages(languageBytes) {
  const ranked = Object.entries(languageBytes).sort(([a, first], [b, second]) => second - first || a.localeCompare(b));
  if (!ranked.length) return [];
  const visible = ranked.slice(0, 5);
  if (ranked.length > 5) visible.push(['Other', ranked.slice(5).reduce((sum, [, bytes]) => sum + bytes, 0)]);
  const total = visible.reduce((sum, [, bytes]) => sum + bytes, 0);
  const rows = visible.map(([name, bytes]) => ({ name, exact: bytes / total * 100, value: Math.floor(bytes / total * 100) }));
  const order = [...rows].sort((a, b) => (b.exact - b.value) - (a.exact - a.value));
  const remainder = 100 - rows.reduce((sum, row) => sum + row.value, 0);
  for (const row of order.slice(0, remainder)) row.value += 1;
  return rows;
}

const languages = percentages(data.languages);

function languageCard(theme) {
  const fills = languages.flatMap((language, index) => Array(language.value).fill(theme.series[index]));
  const grid = Array.from({ length: 100 }, (_, index) => {
    const x = 21 + index % 10 * 15;
    const row = Math.floor(index / 10);
    return pop(row, box(x, 82 + row * 15, 11.5, 11.5, fills[index] ?? theme.ramp[0], 2));
  }).join('');
  const legend = languages.map(({ name, value, exact }, index) => {
    const y = 104 + index * 24;
    return box(204, y - 10, 10, 10, theme.series[index], 2) +
      label(221, y, name, 15, theme.text) +
      label(388, y, value === 0 && exact > 0 ? '<1%' : `${value}%`, 14, theme.muted, 'class="mono" text-anchor="end"');
  }).join('');
  return panel(410, 295, theme,
    label(21, 45, 'Repository languages', 23, theme.text, 'font-weight="700"') + grid + legend +
    label(21, 274, languages.length ? 'By bytes in public, non-fork repositories' : 'No language data in public repositories', 13, theme.muted));
}

function activityDetails(theme, mobile = false) {
  const languagesPanel = `<g transform="translate(${mobile ? '0 307' : '430 0'})">${languageCard(theme)}</g>`;
  return svg(mobile ? 410 : 840, mobile ? 602 : 295, 'Public GitHub stats and repository languages', stats(theme) + languagesPanel);
}

function footer(theme) {
  const track = Array.from({ length: 24 }, (_, index) => pop(Math.floor(index / 2), box(305 + index * 12, 28, 8, 8, theme.ramp[Math.min(4, 1 + Math.floor(index / 7))], 1))).join('');
  return card(840, 64, 'Profile card source', theme,
    label(24, 38, 'profile/cards', 16, theme.muted, 'class="mono"') + track +
    label(813, 38, 'View README source', 16, theme.accent, 'text-anchor="end"'));
}

const assets = {
  hero: theme => hero(theme), 'hero-mobile': theme => hero(theme, true),
  experience, 'experience-mobile': theme => experience(theme, true),
  stack, 'stack-mobile': theme => stack(theme, true),
  calendar, 'calendar-mobile': theme => calendar(theme, true),
  'activity-details': theme => activityDetails(theme), 'activity-details-mobile': theme => activityDetails(theme, true),
  footer,
};

await mkdir(out, { recursive: true });
for (const [name, render] of Object.entries(assets)) {
  for (const [mode, theme] of Object.entries(themes)) {
    await writeFile(new URL(`${name}-${mode}.svg`, out), render(theme));
  }
}

function picture(name, alt, width = '100%', mobile = false) {
  const directory = 'profile/cards';
  const sources = mobile ? [
    ['(max-width: 550px) and (prefers-color-scheme: dark)', `${name}-mobile-dark`],
    ['(max-width: 550px)', `${name}-mobile-light`],
  ] : [];
  sources.push(['(prefers-color-scheme: dark)', `${name}-dark`]);
  const variants = sources.map(([media, file]) => `<source media="${media}" srcset="${directory}/${file}.svg">`).join('');
  const image = `<img width="${width}" alt="${escape(alt)}" src="${directory}/${name}-light.svg">`;
  return `<picture>${variants}${image}</picture>`;
}

function link(labelText, url) {
  return `[${labelText}](${safeLink(url)})`;
}

const statsAlt = `${data.commits} indexed public commits, ${data.pullRequests} public pull requests, and ${data.issues} public issues in the past year. ${data.stars} stars and ${data.repos} public non-fork repositories.`;
const languagesAlt = languages.map(({ name, value, exact }) => `${name} ${value === 0 && exact > 0 ? 'less than 1' : value}%`).join(', ');
const daysText = count => `${count} ${count === 1 ? 'day' : 'days'}`;
const calendarAlt = `GitHub activity in the past year. ${activity.total} contributions. Current streak: ${daysText(activity.current)}. Longest streak: ${daysText(activity.longest.length)}.`;
const sourceUrl = safeLink(`https://github.com/${config.username}/${config.username}`);

const readme = `<!-- Generated by profile/render.mjs. Edit profile/config.json to update the copy. -->

# ${config.name}

${picture('hero', '', '100%', true)}

**${config.role}** based in ${config.location}.

${config.intro}

${link('Portfolio', config.links.portfolio)} · ${link('LinkedIn', config.links.linkedin)} · ${link('Email', config.links.email)}

## Selected XR work

${config.projects.map(project => `- **${project.name}** — ${project.summary}`).join('\n')}

${link('View project case studies', config.links.work)} · ${link('Portfolio source code', config.links.source)}

## Research and experience

${config.focus}

${picture('experience', config.experience.map(item => `${item.role} at ${item.place}`).join('. ') + '.', '100%', true)}

## Tools and technologies

${picture('stack', config.stack.map(group => `${group.label}: ${group.tools.join(', ')}`).join('. ') + '.', '100%', true)}

## GitHub activity

${picture('calendar', calendarAlt, '100%', true)}

${picture('activity-details', `${statsAlt} ${languagesAlt || 'No public repository language data'}.`, '100%', true)}

<details>
<summary>Activity and language data as text</summary>

- ${calendarAlt}
- ${statsAlt}
- ${languagesAlt ? `Public repository languages by bytes: ${languagesAlt}.` : 'No public repository language data.'}

</details>

<a href="${escape(sourceUrl)}">${picture('footer', 'View the profile README source')}</a>
`;

await writeFile(new URL('README.md', root), readme);
console.log(`Rendered ${Object.keys(assets).length * Object.keys(themes).length} SVGs and README.md.`);
