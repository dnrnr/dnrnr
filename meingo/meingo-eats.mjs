// meingo-eats.mjs · Meingo runs through the contribution calendar and eats it. No packages needed.
// Live:   GITHUB_TOKEN=... node meingo-eats.mjs --user dnrnr --out dist
// Offline: node meingo-eats.mjs --data days.json --out dist     days.json = [{ "date": "2026-12-28", "level": 0-4, "count": 5 }, ...]
// Writes meingo-eats[-phone][-dark].svg: the year for desktop, the last 26 weeks for phones.
import fs from 'node:fs';
import path from 'node:path';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const HERE = path.dirname(new URL(import.meta.url).pathname), OUT = arg('out', 'dist');
const LEVEL = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };

export async function fetchDays(login, token) {
  const query = 'query($login:String!){user(login:$login){contributionsCollection{contributionCalendar{weeks{contributionDays{date contributionCount contributionLevel}}}}}}';
  const r = await fetch('https://api.github.com/graphql', { method: 'POST', headers: { authorization: `bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify({ query, variables: { login } }) });
  const j = await r.json(); if (!r.ok || j.errors || !j.data?.user) throw new Error('GitHub did not return the calendar: ' + (j.errors?.[0]?.message || r.status));
  return j.data.user.contributionsCollection.contributionCalendar.weeks.flatMap(w => w.contributionDays).map(d => ({ date: d.date, count: d.contributionCount, level: LEVEL[d.contributionLevel] ?? 0 }));
}

// the squares ripen like her: green, chartreuse, mango yellow, orange-pink
const THEME = { light: { empty: '#EBEDF0', edge: '#1F232814', lv: ['', '#7CC243', '#C9D44A', '#FFC928', '#FF6B52'] }, dark: { empty: '#161B22', edge: '#FFFFFF0D', lv: ['', '#4FA044', '#C3CE48', '#FFD23A', '#FF7A5C'] } };
const P = 16, SZ = 12, TOP = 54, BOT = 44, SIDE = 24, SCALE = .36, MOUTH = 90, n = (x, d = 1) => +x.toFixed(d);

export function build(days, { theme = 'light', weeks = 53, sprite }) {
  const C = THEME[theme], col0 = new Date(days[0].date + 'T00:00Z').getUTCDay();
  let cells = days.map((d, i) => ({ ...d, col: Math.floor((i + col0) / 7), row: (i + col0) % 7 }));
  const last = cells.at(-1).col, cut = Math.max(0, last - weeks + 1); cells = cells.filter(c => c.col >= cut).map(c => ({ ...c, col: c.col - cut }));
  const cols = last - cut + 1, W = cols * P - (P - SZ) + 2 * SIDE, H = TOP + 7 * P - (P - SZ) + BOT, X = c => SIDE + c.col * P + SZ / 2, Y = c => TOP + c.row * P + SZ / 2;
  // her route: week by week, up one column and down the next, only where there is something to eat
  const food = cells.filter(c => c.level > 0).sort((a, b) => a.col - b.col || (a.col % 2 ? b.row - a.row : a.row - b.row));
  let t = 0, x = -40, y = TOP + 3 * P + SZ / 2; const way = [[0, x, y]];
  for (const c of food) { const d = Math.hypot(X(c) - x, Y(c) - y) / P; t += .19 + Math.max(0, d - 1) * .075; x = X(c); y = Y(c); c.t = t; way.push([t, x, y]); }
  const out = Math.max(.8, (W + 40 - x) / P * .075); t += out; way.push([t, W + 40, TOP + 3 * P + SZ / 2]); const T = Math.max(8, t + 1.2), pc = s => n(s / T * 100, 3) + '%';
  const walk = way.map(([s, a, b]) => `${pc(s)}{transform:translate(${n(a)}px,${n(b)}px)}`).join('') + `100%{transform:translate(${W + 40}px,${n(way.at(-1)[2])}px)}`;
  // mouth opens just before each square and shuts on it
  const bites = []; for (const c of food) { const a = c.t - .11, b = c.t + .03; if (bites.length && a <= bites.at(-1)[1]) bites.at(-1)[1] = b; else bites.push([a, b]); }
  const steps = (on, off) => `0%{opacity:${off}}` + bites.map(([a, b]) => `${pc(a)}{opacity:${on}}${pc(b)}{opacity:${off}}`).join('') + `100%{opacity:${off}}`;
  const css = `.c{animation:c ${n(T, 2)}s linear infinite}.b{opacity:0;animation:b ${n(T, 2)}s linear infinite}.w{animation:w ${n(T, 2)}s linear infinite}.o{opacity:0;animation:o ${n(T, 2)}s step-end infinite}.s{animation:s ${n(T, 2)}s step-end infinite}.h{animation:h .38s ease-in-out infinite}.l,.r{animation:l .38s ease-in-out infinite}.r{animation-delay:-.19s}`
    // eaten, then a green square grows back and ripens to its own colour by the time she is round again
    + `@keyframes c{0%{transform:scale(1)}${pc(.1)}{transform:scale(0);animation-timing-function:step-end}55%{transform:scale(0);fill:${C.lv[1]}}60%{transform:scale(1);fill:${C.lv[1]}}100%{transform:scale(1)}}`
    + `@keyframes b{0%{opacity:1;transform:scale(.6)}${pc(.45)}{opacity:0;transform:translate(0,5px) scale(2.1)}100%{opacity:0;transform:scale(.6)}}`
    + `@keyframes w{${walk}}@keyframes o{${steps(1, 0)}}@keyframes s{${steps(0, 1)}}@keyframes h{0%,100%{transform:translate(0,0)}50%{transform:translate(0,-6px)}}@keyframes l{0%,100%{transform:rotate(26deg)}50%{transform:rotate(-26deg)}}`
    + '@media(prefers-reduced-motion:reduce){*{animation:none!important}}';
  const R = `M-${SZ / 2 - 2.5} -${SZ / 2}h${SZ - 5}q2.5 0 2.5 2.5v${SZ - 5}q0 2.5-2.5 2.5h-${SZ - 5}q-2.5 0-2.5-2.5v-${SZ - 5}q0-2.5 2.5-2.5z`;
  let grid = '', crumbs = '';
  for (const c of cells) { const at = `transform="translate(${X(c)} ${Y(c)})"`; grid += `<path d="${R}" ${at} fill="${C.empty}" stroke="${C.edge}"/>`; if (!c.level) continue; const f = C.lv[c.level], dl = `style="animation-delay:${n(c.t, 2)}s"`;
    grid += `<g ${at}><path class="c" d="${R}" fill="${f}" stroke="${C.edge}" ${dl}/></g>`; crumbs += `<g ${at}><path class="b" d="M-5-5L0-6L-4 0ZM5-4L6 2L1-1ZM-4 5L-1 1L1 6ZM4 5L2 2L6 3Z" fill="${f}" ${dl}/></g>`; }
  const S = sprite, rest = way.length > 2 ? way.at(-2) : [0, W / 2, y], hip = (cls, x, s) => `<g transform="translate(${x} 140)"><g class="${cls}"><g transform="translate(${-x} -140)">${s}</g></g></g>`;
  const girl = `<g class="w" transform="translate(${n(rest[1])} ${n(rest[2])})"><g transform="scale(${SCALE}) translate(0 -${MOUTH})"><g class="h">${S.back}${hip('l', -10, S.legL)}${hip('r', 10, S.legR)}${S.body}${S.head}${S.armL}${S.armR}<g class="s">${S.cat}</g><g class="o">${S.open}</g></g></g></g>`;
  const label = `Meingo eating the contribution squares`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${label}"><title>${label}</title><style>${css}</style>${grid}${girl}${crumbs}</svg>`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === new URL(import.meta.url).pathname) {
  const file = arg('data'), days = file ? JSON.parse(fs.readFileSync(file, 'utf8')) : await fetchDays(arg('user', process.env.GITHUB_REPOSITORY_OWNER), process.env.GITHUB_TOKEN);
  const sprite = JSON.parse(fs.readFileSync(path.join(HERE, 'meingo-chibi.json'), 'utf8')); fs.mkdirSync(OUT, { recursive: true });
  for (const theme of ['light', 'dark']) for (const [tag, weeks] of [['', 53], ['-phone', 26]]) { const f = `${OUT}/meingo-eats${tag}${theme === 'dark' ? '-dark' : ''}.svg`, s = build(days, { theme, weeks, sprite }); fs.writeFileSync(f, s); console.log(f, Math.round(s.length / 1024) + ' KB'); }
}
