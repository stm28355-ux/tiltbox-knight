// 部屋の束を作る：種で部屋をたくさん作り、ソルバーで「傷なしで解ける・最短の手数が章の幅に入る・その章の新しい物を使う」物だけ残す。
// 使い方：node tools/gen-rooms.mjs [1章あたりの数=12] [試す数=4000]
// 出力：src/core/rooms.js（入門の部屋も、ここで最短の手数を付けて書く）
import { writeFileSync } from 'node:fs';
import { DIR_KEYS, KINDS, makeRoom, tilt } from '../src/core/board.js';
import { solve } from '../src/core/solver.js';
import { rand } from '../src/core/rng.js';
import { INTRO } from '../src/core/intro-rooms.js';

const PER = Number(process.argv[2] ?? 12);
const TRIES = Number(process.argv[3] ?? 4000);

// 章ごとの作り方。len は最短の手数の幅
const SPEC = {
  1: { n: 7, pillars: [2, 5], holes: [1, 3], foes: { slime: [2, 4] }, balls: [0, 0], len: [3, 5], need: (e) => e.some((v) => v.kills.some((k) => k.by === 'hero')) },
  2: { n: 7, pillars: [1, 4], holes: [1, 3], foes: { slime: [1, 2], shell: [1, 2] }, balls: [1, 2], len: [4, 7], need: (e) => e.some((v) => v.kills.some((k) => k.how === 'ball')) },
  3: { n: 7, pillars: [1, 3], holes: [0, 2], moss: [1, 3], thorns: [1, 3], foes: { slime: [1, 2], shell: [0, 1], urchin: [1, 1] }, balls: [0, 1], len: [5, 8], need: (e) => e.some((v) => v.kills.some((k) => k.how === 'thorn')) && e.some((v) => v.moss.length) },
  4: { n: 7, pillars: [1, 3], holes: [1, 3], moss: [0, 2], thorns: [0, 2], foes: { ghost: [1, 2], statue: [1, 1], slime: [0, 1] }, balls: [0, 1], len: [6, 9], need: (e) => e.some((v) => v.kills.some((k) => k.k === 'ghost')) },
  5: { n: 7, pillars: [1, 3], holes: [0, 2], moss: [0, 2], thorns: [0, 1], arrows: [2, 4], foes: { slime: [1, 2], shell: [0, 1], urchin: [0, 1], ghost: [0, 1] }, balls: [0, 2], len: [7, 10], need: (e) => e.reduce((a, v) => a + v.arrows, 0) >= 2 },
};
const BOSS = {
  1: { n: 8, boss: 'bigslime', pillars: [2, 4], holes: [1, 2], foes: { slime: [1, 2] }, balls: [0, 0], len: [5, 8] },
  2: { n: 8, boss: 'bigshell', pillars: [2, 4], holes: [1, 2], foes: { slime: [0, 1] }, balls: [2, 3], len: [6, 9] },
  3: { n: 8, boss: 'thornking', pillars: [1, 3], holes: [0, 1], moss: [1, 2], thorns: [1, 3], foes: { slime: [0, 1] }, balls: [1, 2], len: [7, 10] },
  4: { n: 8, boss: 'giant', pillars: [1, 3], holes: [1, 2], moss: [0, 2], thorns: [0, 2], foes: { ghost: [1, 1] }, balls: [1, 2], len: [7, 10] },
  5: { n: 8, boss: 'boxking', pillars: [1, 3], holes: [0, 2], moss: [0, 2], thorns: [0, 1], arrows: [1, 3], foes: { slime: [0, 1] }, balls: [2, 3], len: [8, 11] },
};

let seed = 20261222;
const rnd = () => { let r; [r, seed] = rand(seed); return r; };
const ri = ([a, b]) => a + Math.floor(rnd() * (b - a + 1));

function makeTpl(spec, id, ch) {
  const n = spec.n;
  const g = Array.from({ length: n }, () => Array(n).fill('.'));
  const used = new Set();
  const free = () => {
    for (let t = 0; t < 200; t++) {
      const x = Math.floor(rnd() * n);
      const y = Math.floor(rnd() * n);
      if (g[y][x] === '.' && !used.has(`${x},${y}`)) return [x, y];
    }
    return null;
  };
  const pieces = [];
  if (spec.boss) {
    const x = 1 + Math.floor(rnd() * (n - 3));
    const y = 1 + Math.floor(rnd() * (n - 3));
    for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) used.add(`${x + dx},${y + dy}`);
    pieces.push([spec.boss, x, y]);
  }
  const put = (count, ch2) => { for (let i = 0; i < count; i++) { const c = free(); if (c) g[c[1]][c[0]] = ch2; } };
  put(ri(spec.pillars), '#');
  put(ri(spec.holes ?? [0, 0]), 'o');
  put(ri(spec.moss ?? [0, 0]), 'm');
  put(ri(spec.thorns ?? [0, 0]), 'x');
  const arrows = ri(spec.arrows ?? [0, 0]);
  for (let i = 0; i < arrows; i++) { const c = free(); if (c) g[c[1]][c[0]] = '^>v<'[Math.floor(rnd() * 4)]; }
  const piece = (k) => { for (let t = 0; t < 50; t++) { const c = free(); if (c && g[c[1]][c[0]] !== 'o' && !'^>v<'.includes(g[c[1]][c[0]])) { used.add(`${c[0]},${c[1]}`); pieces.push([k, c[0], c[1]]); return; } } };
  piece('hero');
  for (const [k, r] of Object.entries(spec.foes)) for (let i = ri(r); i > 0; i--) piece(k);
  for (let i = ri(spec.balls); i > 0; i--) piece('ball');
  return { id, ch, rows: g.map((r) => r.join('')), pieces };
}

// 部屋のよさ：連鎖・最初の手の罠（傷を受ける向き）・使う向きの数
function score(tpl, sol) {
  const r = makeRoom(tpl);
  let traps = 0;
  for (const d of DIR_KEYS) if (tilt(r, d).ev.heroDmg) traps++;
  const chain = Math.max(...sol.evs.map((e) => e.chain));
  const dirs = new Set(sol.dirs).size;
  return { traps, chain, dirs, s: chain * 3 + traps * 2 + dirs };
}

function build(spec, ch, prefix, per, tries) {
  const seen = new Set();
  const ok = [];
  const t0 = Date.now();
  for (let t = 0; t < tries && ok.length < per * 10; t++) {
    const tpl = makeTpl(spec, `${prefix}${ch}-${t}`, ch);
    const r = makeRoom(tpl);
    if (!r.p.some((q) => KINDS[q.k].enemy) || !r.p.some((q) => q.k === 'hero')) continue;
    const key = tpl.rows.join('') + JSON.stringify(tpl.pieces);
    if (seen.has(key)) continue;
    seen.add(key);
    const sol = solve(r, { maxDepth: spec.len[1], maxStates: 120000 });
    if (!sol || sol.len < spec.len[0]) continue;
    if (spec.need && !spec.need(sol.evs)) continue;
    const sc = score(tpl, sol);
    ok.push({ ...tpl, par: sol.len, best: sol.dirs, _s: sc.s, _chain: sc.chain, _traps: sc.traps });
  }
  ok.sort((a, b) => b._s - a._s);
  const pick = ok.slice(0, per);
  console.log(`${prefix}${ch}: 候補 ${ok.length} → ${pick.length}（${((Date.now() - t0) / 1000).toFixed(1)} 秒）手数 ${pick.map((p) => p.par).join(',')} 連鎖 ${pick.map((p) => p._chain).join(',')}`);
  return pick.map(({ _s, _chain, _traps, ...rest }) => rest);
}

const out = { intro: {}, pool: {}, boss: {} };
for (const ch of [1, 2, 3, 4, 5]) {
  const tpl = INTRO[ch];
  const sol = solve(makeRoom(tpl), { maxDepth: 10 });
  if (!sol) throw new Error(`入門 ${ch} が解けない`);
  out.intro[ch] = { ...tpl, par: sol.len, best: sol.dirs };
  console.log(`入門${ch}: 手数 ${sol.len} ${sol.dirs.join(' ')}`);
}
for (const ch of [1, 2, 3, 4, 5]) out.pool[ch] = build(SPEC[ch], ch, 'r', PER, TRIES);
for (const ch of [1, 2, 3, 4, 5]) out.boss[ch] = build(BOSS[ch], ch, 'b', Math.max(4, Math.ceil(PER / 3)), TRIES);

writeFileSync(new URL('../src/core/rooms.js', import.meta.url), `// tools/gen-rooms.mjs が作った部屋の束（手で直さない）。par＝ソルバーの最短の手数（傷なし）、best＝その手\nexport const ROOMS = ${JSON.stringify(out)};\n`);
console.log('書いた：src/core/rooms.js');
