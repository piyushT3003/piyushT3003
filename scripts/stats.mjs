// Generates assets/stats.svg — live GitHub stats with a 3D isometric contribution skyline.
// Runs daily in GitHub Actions (.github/workflows/stats.yml). Usage: node scripts/stats.mjs [--mock]
import fs from 'fs';
import { C, setTheme, MONO, esc, r1, rot, proj, svgDoc } from './lib.mjs';

const USER = process.env.GH_USER || 'piyushT3003';
const OUT = sfx => new URL(`../assets/stats${sfx}.svg`, import.meta.url);

async function fetchData() {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error('GITHUB_TOKEN missing');
  const q = `query($login:String!){user(login:$login){
    followers{totalCount}
    contributionsCollection{totalCommitContributions totalPullRequestContributions
      contributionCalendar{totalContributions weeks{contributionDays{contributionCount date}}}}
    repositories(ownerAffiliations:OWNER,isFork:false,first:100,privacy:PUBLIC){totalCount
      nodes{stargazerCount languages(first:10,orderBy:{field:SIZE,direction:DESC}){edges{size node{name color}}}}}}}`;
  const res = await fetch('https://api.github.com/graphql', { method: 'POST', headers: { Authorization: `bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': USER }, body: JSON.stringify({ query: q, variables: { login: USER } }) });
  const j = await res.json();
  if (j.errors || !j.data?.user) throw new Error(JSON.stringify(j.errors || j));
  const u = j.data.user, cc = u.contributionsCollection;
  const langs = {};
  let stars = 0;
  for (const r of u.repositories.nodes) { stars += r.stargazerCount; for (const e of r.languages.edges) { const k = e.node.name; langs[k] = langs[k] || { size: 0, color: e.node.color || '#888' }; langs[k].size += e.size; } }
  return {
    total: cc.contributionCalendar.totalContributions, commits: cc.totalCommitContributions, prs: cc.totalPullRequestContributions,
    repos: u.repositories.totalCount, stars, followers: u.followers.totalCount,
    weeks: cc.contributionCalendar.weeks.map(w => w.contributionDays.map(d => d.contributionCount)),
    langs: Object.entries(langs).map(([name, v]) => ({ name, ...v })).sort((a, b) => b.size - a.size),
  };
}

function mock() {
  let s = 3; const R = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  return { total: 642, commits: 588, prs: 12, repos: 21, stars: 9, followers: 14,
    weeks: Array.from({ length: 53 }, (_, w) => Array.from({ length: 7 }, () => Math.max(0, Math.round((R() * 9 - 3) * (0.4 + w / 53))))),
    langs: [{ name: 'Python', size: 50, color: '#3572A5' }, { name: 'TypeScript', size: 25, color: '#3178c6' }, { name: 'JavaScript', size: 14, color: '#f1e05a' }, { name: 'HTML', size: 8, color: '#e34c26' }, { name: 'CSS', size: 3, color: '#663399' }] };
}

function render(d) {
  const W = 1200, H = 440;
  let defs = '', css = '', body = '';
  defs += `<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${C.dark ? '#120e26' : '#f3efff'}"/><stop offset="0.6" stop-color="${C.dark ? '#07070d' : '#fbfbfe'}"/><stop offset="1" stop-color="${C.bg}"/></linearGradient>
<radialGradient id="glow" cx="0.75" cy="0.55" r="0.6"><stop offset="0" stop-color="${C.violetD}" stop-opacity="${C.dark ? 0.35 : 0.12}"/><stop offset="1" stop-color="${C.violetD}" stop-opacity="0"/></radialGradient>
<linearGradient id="num" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${C.hi}"/><stop offset="1" stop-color="${C.quote2}"/></linearGradient>
<clipPath id="fr"><rect width="${W}" height="${H}" rx="26"/></clipPath>
<filter id="bl" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
  css += `.rise{animation:rise 1.1s cubic-bezier(.2,.8,.2,1) both}@keyframes rise{from{opacity:0;transform:translateY(26px)}to{opacity:1;transform:none}}
.wave{animation:wave 6s ease-in-out infinite}@keyframes wave{0%,100%{opacity:.55}10%{opacity:1}22%{opacity:.55}}
.in{animation:in 1s ease both}@keyframes in{from{opacity:0;transform:translateX(-10px)}to{opacity:1;transform:none}}
.bar{animation:grow 1.6s cubic-bezier(.2,.8,.2,1) both;transform-box:fill-box;transform-origin:left}@keyframes grow{from{transform:scaleX(0)}to{transform:scaleX(1)}}`;
  body += `<g clip-path="url(#fr)"><rect width="${W}" height="${H}" fill="url(#bg)"/><rect width="${W}" height="${H}" fill="url(#glow)"/>`;

  // ---- 3D skyline ----
  const weeks = d.weeks.slice(-52);
  const max = Math.max(1, ...weeks.flat());
  const cx = 815, cy = 318, size = 330;
  const R3 = q => rot(rot(q, 0, -0.62), -0.62, 0);
  const P = q => proj(R3(q), cx, cy, size, 6);
  const nW = weeks.length, cell = 1.75 / nW, bw = cell * 0.78;
  const pt = (x, y, z) => { const q = P([x, y, z]); return `${r1(q[0])},${r1(q[1])}`; };
  // floor
  const x0 = -0.875, z0 = -cell * 3.5;
  body += `<polygon points="${pt(x0 - 0.02, 0, z0 - 0.02)} ${pt(-x0 + 0.02, 0, z0 - 0.02)} ${pt(-x0 + 0.02, 0, -z0 + 0.02)} ${pt(x0 - 0.02, 0, -z0 + 0.02)}" fill="${C.violet}" fill-opacity="0.05" stroke="${C.violet}" stroke-opacity="0.25"/>`;
  const sides = [['x0', [-1, 0, 0]], ['x1', [1, 0, 0]], ['z0', [0, 0, -1]], ['z1', [0, 0, 1]]].filter(([, n]) => R3(n)[2] < 0).map(([k]) => k);
  const cells = [];
  weeks.forEach((wk, wi) => wk.forEach((c, di) => cells.push({ wi, di, c })));
  const depth = ({ wi, di }) => R3([x0 + wi * cell, 0, z0 + di * cell])[2];
  cells.sort((a, b) => depth(b) - depth(a));
  const pal = C.dark ? (t => t < 0.25 ? '#4c1d95' : t < 0.5 ? '#7c3aed' : t < 0.75 ? '#a78bfa' : '#22d3ee') : (t => t < 0.25 ? '#c4b5fd' : t < 0.5 ? '#8b5cf6' : t < 0.75 ? '#6d28d9' : '#0891b2');
  for (const { wi, di, c } of cells) {
    const t = Math.sqrt(c / max), h = -(0.03 + t * 0.4);
    const ax = x0 + wi * cell, az = z0 + di * cell, bx = ax + bw, bz = az + bw;
    const col = pal(t);
    const quad = { x0: [[ax, az], [ax, bz]], x1: [[bx, az], [bx, bz]], z0: [[ax, az], [bx, az]], z1: [[ax, bz], [bx, bz]] };
    let g = '';
    if (!c) { body += `<polygon points="${pt(ax, 0, az)} ${pt(bx, 0, az)} ${pt(bx, 0, bz)} ${pt(ax, 0, bz)}" fill="${C.violet}" fill-opacity="0.08"/>`; continue; }
    sides.forEach((sd, n) => { const [[p1, q1], [p2, q2]] = quad[sd]; g += `<polygon points="${pt(p1, 0, q1)} ${pt(p2, 0, q2)} ${pt(p2, h, q2)} ${pt(p1, h, q1)}" fill="${col}" fill-opacity="${n ? 0.45 : 0.7}"/>`; });
    g += `<polygon class="wave" style="animation-delay:${r1(wi * 0.06 + 1.6)}s" points="${pt(ax, h, az)} ${pt(bx, h, az)} ${pt(bx, h, bz)} ${pt(ax, h, bz)}" fill="${col}" stroke="#fff" stroke-opacity="${c ? 0.25 : 0.04}" stroke-width="0.5"/>`;
    body += `<g class="rise" style="animation-delay:${r1(wi * 0.025)}s">${g}</g>`;
  }

  // ---- numbers ----
  const X = 56;
  body += `<text class="in mono" x="${X}" y="62" font-size="12" fill="${C.amber}" letter-spacing="2">// LAST 12 MONTHS</text>
<text class="in" x="${X - 3}" y="132" font-size="68" font-weight="800" fill="url(#num)" letter-spacing="-2.5">${d.total.toLocaleString('en-IN')}</text>
<text class="in" x="${X}" y="160" font-size="15" fill="${C.sub}">contributions on GitHub</text>`;
  const days = d.weeks.flat();
  let best = 0, cur = 0; for (const c of days) { cur = c ? cur + 1 : 0; best = Math.max(best, cur); }
  const active = days.filter(c => c > 0).length;
  const stats = [['Commits', d.commits, C.violet], ['Public repos', d.repos, C.cyan], ['Active days', active, C.amber], ['Longest streak', best, C.pink]];
  stats.forEach(([l, v, col], i) => {
    const x = X + (i % 2) * 170, y = 200 + Math.floor(i / 2) * 70;
    body += `<g class="in" style="animation-delay:${0.2 + i * 0.1}s"><rect x="${x}" y="${y}" width="156" height="58" rx="14" fill="${C.dark ? '#ffffff' : '#ffffff'}" fill-opacity="${C.dark ? 0.03 : 0.7}" stroke="${col}" stroke-opacity="0.3"/>
<text x="${x + 16}" y="${y + 28}" font-size="22" font-weight="800" fill="${C.text}">${esc(Number(v).toLocaleString('en-IN'))}</text>
<text x="${x + 16}" y="${y + 46}" class="mono" font-size="10.5" fill="${col}" letter-spacing="1">${esc(l.toUpperCase())}</text></g>`;
  });
  // languages bar
  const top = d.langs.slice(0, 5), tot = top.reduce((s, l) => s + l.size, 0) || 1;
  let lx = X; const lw = 326, ly = 358;
  body += `<text class="in mono" x="${X}" y="${ly - 10}" font-size="10.5" fill="${C.dim}" letter-spacing="1.5">TOP LANGUAGES · BY CODE SIZE</text><g class="bar">`;
  top.forEach(l => { const w = Math.max(2, lw * l.size / tot); body += `<rect x="${r1(lx)}" y="${ly}" width="${r1(w)}" height="9" fill="${l.color}"/>`; lx += w; });
  body += `</g><rect x="${X}" y="${ly}" width="${lw}" height="9" rx="4.5" fill="none" stroke="${C.shadow}" stroke-opacity="0.2"/>`;
  let gx = X;
  top.forEach(l => { const s = `${l.name} ${Math.round(l.size / tot * 100)}%`; body += `<circle cx="${gx + 4}" cy="${ly + 30}" r="4" fill="${l.color}"/><text x="${gx + 13}" y="${ly + 34}" font-size="11.5" fill="${C.sub}">${esc(s)}</text>`; gx += s.length * 6.4 + 26; });
  body += `<text x="${W - 40}" y="${H - 22}" text-anchor="end" class="mono" font-size="10.5" fill="${C.dim}">updated ${new Date().toISOString().slice(0, 10)}</text>`;
  body += `</g><rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="26" stroke="${C.line}" stroke-opacity="0.09"/>`;
  return svgDoc(W, H, `<defs>${defs}</defs>${body}`, { title: `${d.total} GitHub contributions in the last year`, css });
}

const data = process.argv.includes('--mock') ? mock() : await fetchData();
for (const th of ['dark', 'light']) { setTheme(th); fs.writeFileSync(OUT(th === 'light' ? '-light' : ''), render(data)); }
console.log('wrote stats.svg', data.total, 'contributions');
