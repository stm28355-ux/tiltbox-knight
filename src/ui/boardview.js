// 盤を描く（SVG）・滑る動き・先の形（薄い絵）。心臓部の部屋（room）と、傾けた時の出来事（ev）だけを読む。
import { KINDS, TILES, cellsOf } from '../core/board.js';
import { DEFS, THEMES, pieceArt, tileArt } from './art.js';

const RIM = 34;
const STEP = 58; // 1マス滑る時間（ミリ秒）。目で追える速さ

const big = (k) => (KINDS[k].size ?? 1) === 2;

function floorSvg(r, th) {
  let s = `<rect x="0" y="0" width="${r.w * 100}" height="${r.h * 100}" fill="${th.floor}"/>`;
  for (let y = 0; y < r.h * 2; y++) {
    s += `<path d="M0 ${y * 50} H${r.w * 100}" stroke="${th.grain}" stroke-width="2"/>`;
    const off = (y % 2) * 100 + 50;
    for (let x = off; x < r.w * 100; x += 200) s += `<path d="M${x} ${y * 50} V${y * 50 + 50}" stroke="${th.grain}" stroke-width="2"/>`;
    s += `<path d="M${(y * 37) % 160 + 20} ${y * 50 + 22} q30 -6 60 0" stroke="${th.grain}" stroke-width="1.6" fill="none" opacity=".7"/>`;
  }
  return s;
}

function rimSvg(r, th) {
  const W = r.w * 100;
  const H = r.h * 100;
  const R = RIM;
  const nail = (x, y) => `<circle cx="${x}" cy="${y}" r="7" fill="#ffd54a" stroke="#2b1a10" stroke-width="3"/>`;
  return `<rect x="${-R}" y="${-R}" width="${W + R * 2}" height="${H + R * 2}" rx="22" fill="${th.rim}" stroke="#2b1a10" stroke-width="6"/>
    <rect x="${-R + 6}" y="${-R + 6}" width="${W + R * 2 - 12}" height="${R - 10}" rx="12" fill="${th.rimHi}" opacity=".6"/>
    <rect x="-4" y="-4" width="${W + 8}" height="${H + 8}" rx="6" fill="#2b1a10"/>
    ${nail(-R / 2, -R / 2)}${nail(W + R / 2, -R / 2)}${nail(-R / 2, H + R / 2)}${nail(W + R / 2, H + R / 2)}`;
}

export const tileLayer = (r, th) => r.t.map((c, i) => {
  if (c === '.') return '';
  const x = (i % r.w) * 100;
  const y = Math.floor(i / r.w) * 100;
  return `<g class="tile" data-i="${i}" transform="translate(${x} ${y})">${tileArt(c, th)}</g>`;
}).join('');

function hpPips(q) {
  const max = KINDS[q.k].hp;
  if (max <= 1) return '';
  const n = big(q.k) ? 200 : 100;
  const w = Math.min(n - 20, max * 16);
  let s = '';
  for (let i = 0; i < max; i++) s += `<rect x="${(n - w) / 2 + i * (w / max) + 2}" y="${n - 14}" width="${w / max - 4}" height="10" rx="3" fill="${i < q.hp ? '#ff5a6e' : '#e9dccb'}" stroke="#2b1a10" stroke-width="2.5"/>`;
  return `<g class="hp">${s}</g>`;
}

export const pieceG = (q, extra = '') => `<g class="pc pc-${q.k}" data-id="${q.id}" transform="translate(${q.x * 100} ${q.y * 100})" ${extra}><g class="pc-body">${pieceArt(q.k)}</g>${hpPips(q)}</g>`;

// 盤を描く。opts.mini は小窓（動きなし・縁を細く）
export function boardSvg(r, ch, opts = {}) {
  const th = THEMES[ch] ?? THEMES[1];
  const W = r.w * 100;
  const H = r.h * 100;
  const R = opts.mini ? 10 : RIM;
  const pieces = r.p.slice().sort((a, b) => a.y - b.y).map((q) => pieceG(q)).join('');
  return `<svg class="board-svg" xmlns="http://www.w3.org/2000/svg" viewBox="${-R} ${-R} ${W + R * 2} ${H + R * 2}" preserveAspectRatio="xMidYMid meet">${DEFS}
    ${opts.mini ? `<rect x="${-R}" y="${-R}" width="${W + R * 2}" height="${H + R * 2}" rx="10" fill="${th.rim}"/>` : rimSvg(r, th)}
    <g class="floor">${floorSvg(r, th)}</g><g class="tiles">${tileLayer(r, th)}</g>
    <g class="marks"></g><g class="pieces">${pieces}</g><g class="ghosts"></g><g class="fx"></g>
    <rect class="hitbox" x="0" y="0" width="${W}" height="${H}" fill="transparent"/></svg>`;
}

// 先の形：傾けた後の駒を薄く、倒れる物に✕、騎士が傷を受けるなら赤い輪
export function showGhost(svg, from, res) {
  const g = svg.querySelector('.ghosts');
  if (!g) return;
  if (!res) { g.innerHTML = ''; return; }
  const { room, ev } = res;
  const killed = new Set(ev.kills.map((k) => k.id));
  let s = '';
  for (const q of room.p) {
    const was = from.p.find((o) => o.id === q.id);
    if (was && was.x === q.x && was.y === q.y) continue;
    s += `<g opacity=".45" transform="translate(${q.x * 100} ${q.y * 100})">${pieceArt(q.k)}</g>`;
  }
  for (const q of from.p) {
    if (!killed.has(q.id)) continue;
    const n = big(q.k) ? 200 : 100;
    s += `<g transform="translate(${q.x * 100} ${q.y * 100})"><path d="M${n * 0.22} ${n * 0.22} L${n * 0.78} ${n * 0.78} M${n * 0.78} ${n * 0.22} L${n * 0.22} ${n * 0.78}" stroke="#ff3b4e" stroke-width="${n * 0.11}" stroke-linecap="round" opacity=".9"/></g>`;
  }
  // 道のり（細い線）
  for (const [id, path] of Object.entries(ev.paths)) {
    if (path.length < 2) continue;
    const q = from.p.find((o) => o.id === Number(id));
    const off = q && big(q.k) ? 100 : 50;
    s += `<path d="M${path.map(([x, y]) => `${x * 100 + off} ${y * 100 + off}`).join(' L')}" fill="none" stroke="#fff" stroke-width="6" stroke-dasharray="10 10" opacity=".7"/>`;
  }
  const hero = room.p.find((q) => q.k === 'hero');
  if (ev.heroDmg && hero) s += `<circle cx="${hero.x * 100 + 50}" cy="${hero.y * 100 + 50}" r="44" fill="none" stroke="#ff3b4e" stroke-width="10"/><text x="${hero.x * 100 + 50}" y="${hero.y * 100 + 16}" text-anchor="middle" font-size="40" font-weight="900" fill="#ff3b4e" stroke="#fff" stroke-width="6" paint-order="stroke">−${ev.heroDmg}</text>`;
  if (ev.chain >= 2) {
    const k = ev.kills[ev.kills.length - 1];
    const q = from.p.find((o) => o.id === k.id);
    if (q) s += `<text x="${q.x * 100 + 50}" y="${q.y * 100 - 4}" text-anchor="middle" font-size="44" font-weight="900" fill="#ffd54a" stroke="#2b1a10" stroke-width="7" paint-order="stroke">${ev.chain}連</text>`;
  }
  g.innerHTML = s;
}

// 印（道具を置ける所・ヒントの向きなど）
export function showMarks(svg, cells, color = '#7ec8ff', cur = null) {
  const g = svg.querySelector('.marks');
  if (!g) return;
  g.innerHTML = cells.map(([x, y]) => `<rect x="${x * 100 + 8}" y="${y * 100 + 8}" width="84" height="84" rx="14" fill="${color}" opacity=".35" stroke="${color}" stroke-width="6"/>`).join('')
    + (cur ? `<rect class="cur" x="${cur[0] * 100 + 2}" y="${cur[1] * 100 + 2}" width="96" height="96" rx="16" fill="none" stroke="#2b1a10" stroke-width="8" stroke-dasharray="16 10"/>` : '');
}

const fxText = (x, y, text, color, size = 42) => `<text class="fx-pop" x="${x}" y="${y}" text-anchor="middle" font-size="${size}" font-weight="900" fill="${color}" stroke="#2b1a10" stroke-width="7" paint-order="stroke">${text}</text>`;
const spark = (x, y, color = '#ffd54a') => {
  let s = '';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    s += `<path d="M${x + Math.cos(a) * 14} ${y + Math.sin(a) * 14} L${x + Math.cos(a) * 40} ${y + Math.sin(a) * 40}" stroke="${color}" stroke-width="8" stroke-linecap="round"/>`;
  }
  return `<g class="fx-spark">${s}<circle cx="${x}" cy="${y}" r="16" fill="#fff"/></g>`;
};

// 滑る動き。from の駒を ev.paths の通りに動かし、当たり・倒れ・落ちを時間どおりに出す。終わったら done()
export function animate(svg, from, to, ev, ch, { onHit, onKill, onHurt, onFall, onDone, speed = 1 } = {}) {
  const th = THEMES[ch] ?? THEMES[1];
  const step = STEP / speed;
  const els = new Map();
  for (const el of svg.querySelectorAll('.pieces .pc')) els.set(Number(el.dataset.id), el);
  const fx = svg.querySelector('.fx');
  const events = [];
  const byId = new Map(from.p.map((q) => [q.id, q]));
  for (const h of ev.hits) {
    const by = h.by ? byId.get(h.by) : null;
    const to2 = h.to === 'hero' ? from.p.find((q) => q.k === 'hero') : byId.get(h.to);
    events.push({ t: h.step, f: () => {
      const path = by ? ev.paths[by.id] : null;
      const at = path ? path[Math.min(h.step, path.length - 1)] : to2 ? [to2.x, to2.y] : [0, 0];
      const tgt = h.to === 'hero' ? null : ev.paths[h.to];
      const tp = tgt ? tgt[tgt.length - 1] : at;
      const cx = (at[0] + tp[0]) / 2 * 100 + 50;
      const cy = (at[1] + tp[1]) / 2 * 100 + 50;
      fx.insertAdjacentHTML('beforeend', spark(cx, cy, h.to === 'hero' ? '#ff5a6e' : '#ffd54a'));
      if (h.to === 'hero') { fx.insertAdjacentHTML('beforeend', fxText(cx, cy - 30, `−${h.dmg}`, '#ff5a6e')); onHurt?.(h.dmg); }
      else if (h.dmg) { fx.insertAdjacentHTML('beforeend', fxText(cx, cy - 30, `${h.dmg}`, '#fff', 36)); onHit?.(h.dmg); }
      else onHit?.(0);
      const el = els.get(h.to);
      if (el) { el.classList.remove('hurt'); void el.getBBox(); el.classList.add('hurt'); }
    } });
  }
  ev.kills.forEach((k, i) => events.push({ t: k.step, f: () => {
    const el = els.get(k.id);
    if (el) el.classList.add(k.how === 'hole' ? 'fall' : 'poof');
    const q = byId.get(k.id);
    if (q && ev.chain >= 2) {
      const path = ev.paths[q.id];
      const p = path ? path[path.length - 1] : [q.x, q.y];
      fx.insertAdjacentHTML('beforeend', fxText(p[0] * 100 + 50, p[1] * 100 + 10, `${i + 1}連`, '#ffd54a', 40 + i * 6));
    }
    onKill?.(i + 1, k);
  } }));
  for (const f of ev.fills) events.push({ t: f.step, f: () => {
    const tile = svg.querySelector(`.tile[data-i="${f.y * from.w + f.x}"]`);
    if (tile) tile.innerHTML = `<circle cx="50" cy="50" r="30" fill="#8a93a6" stroke="#2b1a10" stroke-width="4" opacity=".55"/>`;
    for (const [id, path] of Object.entries(ev.paths)) {
      const last = path[path.length - 1];
      const q = byId.get(Number(id));
      if (q?.k === 'ball' && last[0] === f.x && last[1] === f.y) els.get(q.id)?.classList.add('fall');
    }
    onFall?.('fill');
  } });
  if (ev.heroFell) {
    const hero = from.p.find((q) => q.k === 'hero');
    const path = ev.paths[hero.id];
    events.push({ t: path.length - 1, f: () => { els.get(hero.id)?.classList.add('fall'); onFall?.('hero'); } });
  }
  events.sort((a, b) => a.t - b.t);
  const total = (ev.steps + 1) * step + 160;
  const t0 = performance.now();
  let fired = 0;
  const frame = () => {
    cancelAnimationFrame(raf);
    clearTimeout(timer);
    if (ended) return;
    const t = performance.now() - t0;
    for (const [id, path] of Object.entries(ev.paths)) {
      const el = els.get(Number(id));
      if (!el || path.length < 2) continue;
      const u = Math.min(path.length - 1, t / step);
      const i = Math.floor(u);
      const f = u - i;
      const a = path[i];
      const b = path[Math.min(i + 1, path.length - 1)];
      el.setAttribute('transform', `translate(${(a[0] + (b[0] - a[0]) * f) * 100} ${(a[1] + (b[1] - a[1]) * f) * 100})`);
    }
    while (fired < events.length && events[fired].t * step <= t) events[fired++].f();
    if (t < total) next();
    else { ended = true; while (fired < events.length) events[fired++].f(); onDone?.(); }
  };
  // 隠れた窓でも止まらない：rAF が 50ms 来なければ時間で進める（S6）
  let raf = 0;
  let timer = 0;
  let ended = false;
  function next() { cancelAnimationFrame(raf); clearTimeout(timer); raf = requestAnimationFrame(frame); timer = setTimeout(frame, 50); }
  next();
  return total;
}

// 盤の上のマス（クリックの位置 → マス）
export function cellAt(svg, r, e) {
  const pt = svg.createSVGPoint();
  pt.x = e.clientX;
  pt.y = e.clientY;
  const m = svg.getScreenCTM();
  if (!m) return null;
  const p = pt.matrixTransform(m.inverse());
  const x = Math.floor(p.x / 100);
  const y = Math.floor(p.y / 100);
  return x >= 0 && y >= 0 && x < r.w && y < r.h ? [x, y] : null;
}

export { STEP, cellsOf, TILES };
