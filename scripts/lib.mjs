// Shared helpers: 3D projection baked into SMIL frames, design tokens, primitives.
const DARK = {
  dark: true, bg: '#05050a', panel: '#0c0c16', panel2: '#11111f',
  text: '#f4f4fb', sub: '#a3a3bd', dim: '#6b6b86', hi: '#ffffff',
  violet: '#a78bfa', violetD: '#7c3aed', cyan: '#22d3ee', pink: '#f472b6',
  amber: '#fbbf24', green: '#34d399', blue: '#60a5fa', red: '#fb7185',
  line: '#ffffff', cardTop: '#15152a', cardMid: '#0b0b15', cardBot: '#090911',
  keyTop1: '#1c1c33', keyTop2: '#101020', shadow: '#000000', keyText: '#e8e8f6',
  btn1: '#1a1a30', btn2: '#0b0b15', footBg: '#1b1038', star: '#ffffff', quote2: '#c4b5fd', glare: '#ffffff',
};
const LIGHT = {
  dark: false, bg: '#fbfbfe', panel: '#ffffff', panel2: '#f5f4fc',
  text: '#13121f', sub: '#4a4a63', dim: '#8a8aa3', hi: '#13121f',
  violet: '#7c3aed', violetD: '#6d28d9', cyan: '#0891b2', pink: '#db2777',
  amber: '#d97706', green: '#059669', blue: '#2563eb', red: '#e11d48',
  line: '#1e1b4b', cardTop: '#ffffff', cardMid: '#faf9ff', cardBot: '#f4f2fd',
  keyTop1: '#ffffff', keyTop2: '#f2f0fb', shadow: '#3b0764', keyText: '#1f1d33',
  btn1: '#ffffff', btn2: '#f4f2fd', footBg: '#ede9fe', star: '#7c3aed', quote2: '#7c3aed', glare: '#ffffff',
};
export const C = { ...DARK };
export function setTheme(t) { Object.assign(C, t === 'light' ? LIGHT : DARK); }
// brand colours that are too pale on light backgrounds get deepened for text
export function ink(hex) {
  if (hex === 'TEXT') return C.text;
  if (C.dark) return hex;
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  const k = lum > 0.55 ? 0.5 : lum > 0.4 ? 0.72 : 1;
  r = Math.round(r * k); g = Math.round(g * k); b = Math.round(b * k);
  return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}
export const swatch = hex => (hex === 'TEXT' ? C.text : hex);
export const SANS = "'PInter','Inter','Segoe UI',-apple-system,BlinkMacSystemFont,'Helvetica Neue',Arial,sans-serif";
export const MONO = "'PMono','JetBrains Mono','SF Mono','Cascadia Code',Consolas,'Liberation Mono',monospace";

export const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const r1 = n => Math.round(n * 10) / 10;

export function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- 3D ----------
export function rot([x, y, z], ax, ay, az = 0) {
  let c = Math.cos(ax), s = Math.sin(ax);
  [y, z] = [y * c - z * s, y * s + z * c];
  c = Math.cos(ay); s = Math.sin(ay);
  [x, z] = [x * c + z * s, -x * s + z * c];
  c = Math.cos(az); s = Math.sin(az);
  [x, y] = [x * c - y * s, x * s + y * c];
  return [x, y, z];
}
// perspective projection; returns [sx, sy, depth(-1 front..1 back), scale]
export function proj([x, y, z], cx, cy, size, dist = 3.2) {
  const f = dist / (dist + z);
  return [cx + x * size * f, cy + y * size * f, z, f];
}

// SMIL animate with seamless loop (first frame appended)
export function anim(attr, frames, dur, extra = '') {
  const v = [...frames, frames[0]].join(';');
  return `<animate attributeName="${attr}" values="${v}" dur="${dur}s" repeatCount="indefinite" ${extra}/>`;
}

export const depthOpacity = (z, lo = 0.18, hi = 1) => r1(Math.max(lo, Math.min(hi, lo + (hi - lo) * (1 - (z + 1) / 2))) * 100) / 100;

// Generic animated wireframe. rotate(v,t)->[x,y,z]; norm = max |z| for depth shading
export function wireframe({ verts, edges, frames, dur, cx, cy, size, stroke, width = 1.4, dots = true, dotFill, dotR = 3, dist = 3.2, rotate, norm = 1 }) {
  const P = [];
  for (let i = 0; i < frames; i++) { const t = i / frames; P.push(verts.map(v => proj(rotate(v, t), cx, cy, size, dist))); }
  let out = '<g>';
  for (const [a, b] of edges) {
    const d = P.map(p => `M${r1(p[a][0])},${r1(p[a][1])}L${r1(p[b][0])},${r1(p[b][1])}`);
    const o = P.map(p => depthOpacity((p[a][2] + p[b][2]) / 2 / norm));
    out += `<path stroke="${stroke}" stroke-width="${width}" stroke-linecap="round">${anim('d', d, dur)}${anim('stroke-opacity', o, dur)}</path>`;
  }
  if (dots) verts.forEach((_, k) => {
    out += `<circle fill="${dotFill || stroke}">${anim('cx', P.map(p => r1(p[k][0])), dur)}${anim('cy', P.map(p => r1(p[k][1])), dur)}${anim('r', P.map(p => r1(dotR * p[k][3])), dur)}${anim('opacity', P.map(p => depthOpacity(p[k][2] / norm, 0.25)), dur)}</circle>`;
  });
  return out + '</g>';
}

// Point cloud with per-frame positions provided: fn(t) -> array of [x,y,z]
export function cloud({ frames, dur, cx, cy, size, fn, fill, r = 2.4, dist = 3.2 }) {
  const F = [];
  for (let i = 0; i < frames; i++) F.push(fn(i / frames).map(p => proj(p, cx, cy, size, dist)));
  const n = F[0].length;
  let out = '';
  for (let k = 0; k < n; k++) {
    const col = typeof fill === 'function' ? fill(k) : fill;
    out += `<circle fill="${col}">${anim('cx', F.map(f => r1(f[k][0])), dur)}${anim('cy', F.map(f => r1(f[k][1])), dur)}${anim('r', F.map(f => r1(r * f[k][3])), dur)}${anim('opacity', F.map(f => depthOpacity(f[k][2], 0.15)), dur)}</circle>`;
  }
  return out;
}

// ---------- shapes ----------
export function icosahedron() {
  const t = (1 + Math.sqrt(5)) / 2;
  const v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]]
    .map(p => { const l = Math.hypot(...p); return p.map(c => c / l); });
  const e = [];
  for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) {
    const d = Math.hypot(v[i][0] - v[j][0], v[i][1] - v[j][1], v[i][2] - v[j][2]);
    if (d < 1.1) e.push([i, j]);
  }
  return { verts: v, edges: e };
}
export function cube() {
  const v = []; for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) v.push([x, y, z].map(c => c * 0.6));
  const e = []; for (let i = 0; i < 8; i++) for (let j = i + 1; j < 8; j++) { const diff = [0, 1, 2].filter(k => v[i][k] !== v[j][k]).length; if (diff === 1) e.push([i, j]); }
  return { verts: v, edges: e };
}
export function octahedron() {
  const v = [[1, 0, 0], [-1, 0, 0], [0, 1.25, 0], [0, -1.25, 0], [0, 0, 1], [0, 0, -1]];
  const e = []; for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) if (Math.floor(i / 2) !== Math.floor(j / 2)) e.push([i, j]);
  return { verts: v, edges: e };
}

// ---------- 2D primitives ----------
export function wrap(text, maxChars) {
  const words = text.split(' '); const lines = []; let cur = '';
  for (const w of words) { if ((cur + ' ' + w).trim().length > maxChars) { lines.push(cur.trim()); cur = w; } else cur += ' ' + w; }
  if (cur.trim()) lines.push(cur.trim());
  return lines;
}
export const textW = (s, size, k = 0.56) => s.length * size * k;

export function pill(x, y, label, color0, { size = 12, h = 24, mono = false } = {}) {
  const color = swatch(color0), tc = ink(color0);
  const w = textW(label, size, mono ? 0.62 : 0.58) + 22;
  return { w, svg: `<g><rect x="${r1(x)}" y="${y}" width="${r1(w)}" height="${h}" rx="${h / 2}" fill="${color}" fill-opacity="0.1" stroke="${color}" stroke-opacity="0.35"/><text x="${r1(x + w / 2)}" y="${y + h / 2 + size * 0.36}" text-anchor="middle" font-size="${size}" fill="${tc}" font-family="${mono ? MONO : SANS}" font-weight="600">${esc(label)}</text></g>` };
}

export function svgDoc(w, h, body, { title = '', css = '' } = {}) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" fill="none" role="img" aria-label="${esc(title)}">
<title>${esc(title)}</title>
<style>
text{font-family:${SANS}}
text[font-weight="800"],text[font-weight="750"]{font-family:'PGrotesk',${SANS}}
.mono,text.mono{font-family:${MONO}}
${css}
@media (prefers-reduced-motion: reduce){*{animation:none!important}}
</style>
${body}
</svg>`;
}

// Glass card frame with running-light border, glare sweep and float
export function cardFrame(id, x, y, w, h, a, b, { rx = 22, glare = true, delay = 0 } = {}) {
  const per = 2 * (w + h) - (8 - 2 * Math.PI) * rx;
  const seg = per * 0.22;
  return {
    defs: `
<linearGradient id="${id}bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${C.cardTop}"/><stop offset="0.55" stop-color="${C.cardMid}"/><stop offset="1" stop-color="${C.cardBot}"/></linearGradient>
<linearGradient id="${id}run" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>
<radialGradient id="${id}glow" cx="0.85" cy="0.1" r="0.8"><stop offset="0" stop-color="${a}" stop-opacity="${C.dark ? 0.28 : 0.14}"/><stop offset="1" stop-color="${a}" stop-opacity="0"/></radialGradient>
<linearGradient id="${id}glare" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="0.5" stop-color="#fff" stop-opacity="0.09"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<filter id="${id}sh" x="-20%" y="-20%" width="140%" height="150%"><feGaussianBlur stdDeviation="12"/></filter>
<clipPath id="${id}clip"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}"/></clipPath>`,
    css: `
.${id}run{stroke-dasharray:${r1(seg)} ${r1(per - seg)};animation:${id}run 7s linear infinite;animation-delay:-${delay}s}
@keyframes ${id}run{to{stroke-dashoffset:-${r1(per)}}}
.${id}glare{animation:${id}glare 7s ease-in-out infinite;animation-delay:${delay}s}
@keyframes ${id}glare{0%,55%{transform:translateX(-${w + 300}px) skewX(-20deg)}85%,100%{transform:translateX(${w + 300}px) skewX(-20deg)}}`,
    under: `${C.dark ? '' : `<rect x="${x + 10}" y="${y + 14}" width="${w - 20}" height="${h - 14}" rx="${rx}" fill="${a}" opacity="0.16" filter="url(#${id}sh)"/>`}
<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="url(#${id}bg)"/>
<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="url(#${id}glow)"/>
<g clip-path="url(#${id}clip)" opacity="0.5">${gridPattern(x, y, w, h, 28)}</g>`,
    over: `
${glare ? `<g clip-path="url(#${id}clip)"><rect class="${id}glare" x="${x}" y="${y - 40}" width="160" height="${h + 80}" fill="url(#${id}glare)"/></g>` : ''}
<rect x="${x + 0.5}" y="${y + 0.5}" width="${w - 1}" height="${h - 1}" rx="${rx}" stroke="${C.line}" stroke-opacity="${C.dark ? 0.08 : 0.1}"/>
<rect class="${id}run" x="${x + 0.5}" y="${y + 0.5}" width="${w - 1}" height="${h - 1}" rx="${rx}" stroke="url(#${id}run)" stroke-width="1.6" stroke-linecap="round"/>`,
  };
}
export function gridPattern(x, y, w, h, s) {
  let d = '';
  for (let i = x + s; i < x + w; i += s) d += `M${i},${y}V${y + h}`;
  for (let j = y + s; j < y + h; j += s) d += `M${x},${j}H${x + w}`;
  return `<path d="${d}" stroke="${C.line}" stroke-opacity="${C.dark ? 0.025 : 0.035}"/>`;
}

// Animated 3D wave mesh (rows+cols polylines), baked frames
export function waveMesh({ cx, cy, size, cols = 16, rows = 10, frames = 40, dur = 6, tiltX = 1.0, rotY = 0, spanX = 2.4, spanZ = 1.6, amp = 0.18, color = '#22d3ee', color2, width = 1.1, height = (x, z, t) => 0, spin = 0 }) {
  const F = [];
  for (let f = 0; f < frames; f++) {
    const t = f / frames;
    const g = [];
    for (let j = 0; j < rows; j++) { const row = []; for (let i = 0; i < cols; i++) {
      const x = -spanX / 2 + spanX * i / (cols - 1), z = -spanZ / 2 + spanZ * j / (rows - 1);
      const y = -height(x, z, t) * amp * 5;
      row.push(proj(rot([x, y, z], tiltX, rotY + spin * 2 * Math.PI * t), cx, cy, size));
    } g.push(row); }
    F.push(g);
  }
  let out = '';
  const line = (pts) => 'M' + pts.map(p => `${r1(p[0])},${r1(p[1])}`).join('L');
  for (let j = 0; j < rows; j++) {
    const op = r1(0.25 + 0.75 * (j / (rows - 1))) ;
    out += `<path stroke="${color}" stroke-opacity="${op}" stroke-width="${width}" stroke-linejoin="round">${anim('d', F.map(g => line(g[j])), dur)}</path>`;
  }
  for (let i = 0; i < cols; i++) {
    out += `<path stroke="${color2 || color}" stroke-opacity="0.35" stroke-width="${width * 0.8}">${anim('d', F.map(g => line(g.map(r => r[i]))), dur)}</path>`;
  }
  return out;
}
