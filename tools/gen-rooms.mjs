// 部屋の束を作る：種で部屋をたくさん作り、ソルバーで「傷なしで解ける・最短の手数が章の幅に入る・その章の新しい物を使う」物だけ残す。
// 使い方：node tools/gen-rooms.mjs [1章あたりの数=12] [試す数=4000]
// 出力：src/core/rooms.js（入門の部屋も、ここで最短の手数を付けて書く）
import { writeFileSync } from 'node:fs';
import { DIR_KEYS, KINDS, cleared, makeRoom, roomKey, tilt } from '../src/core/board.js';
import { solve } from '../src/core/solver.js';
import { rand } from '../src/core/rng.js';
import { INTRO } from '../src/core/intro-rooms.js';
import { roomTrial } from '../src/core/bot.js';

const PER = Number(process.argv[2] ?? 12);
const TRIES = Number(process.argv[3] ?? 4000);

// 章ごとの作り方。len は最短の手数の幅
const SPEC = {
  1: { n: 7, pillars: [2, 5], holes: [1, 3], foes: { slime: [2, 3] }, balls: [0, 0], len: [3, 5], band: [0, 3], noHurt: true, need: (e) => e.some((v) => v.kills.some((k) => k.by === 'hero')) },
  2: { n: 7, pillars: [1, 4], holes: [1, 3], foes: { slime: [1, 2], shell: [1, 2] }, balls: [1, 2], len: [4, 7], band: [1, 5], need: (e) => e.some((v) => v.kills.some((k) => k.how === 'ball')) },
  3: { n: 7, pillars: [1, 3], holes: [0, 2], moss: [1, 3], thorns: [1, 3], foes: { slime: [0, 1], shell: [1, 1], urchin: [1, 1] }, balls: [0, 1], len: [5, 8], band: [3, 8], need: (e) => e.some((v) => v.kills.some((k) => k.how === 'thorn')) && e.some((v) => v.moss.length) },
  4: { n: 7, pillars: [1, 3], holes: [1, 3], moss: [0, 2], thorns: [0, 2], foes: { ghost: [1, 2], statue: [1, 1] }, balls: [0, 1], len: [6, 9], band: [4, 10], ghostMatters: true, need: (e) => e.some((v) => v.kills.some((k) => k.k === 'ghost')) },
  5: { n: 7, pillars: [1, 3], holes: [0, 2], moss: [0, 2], thorns: [0, 1], arrows: [2, 4], foes: { shell: [0, 1], urchin: [0, 1], ghost: [1, 1], statue: [0, 1] }, balls: [0, 2], len: [7, 10], band: [6, 12], need: (e) => e.reduce((a, v) => a + v.arrows, 0) >= 2 },
};
const BOSS = {
  1: { n: 8, boss: 'bigslime', pillars: [2, 4], holes: [1, 2], foes: { slime: [1, 2] }, balls: [0, 0], len: [5, 8], band: [0, 6], noHurt: true },
  2: { n: 8, boss: 'bigshell', pillars: [2, 4], holes: [1, 2], foes: { slime: [0, 1] }, balls: [2, 3], len: [6, 9], band: [1, 8] },
  3: { n: 8, boss: 'thornking', pillars: [1, 3], holes: [0, 1], moss: [1, 2], thorns: [1, 3], foes: { urchin: [0, 1] }, balls: [1, 2], len: [7, 10], band: [3, 10] },
  4: { n: 8, boss: 'giant', pillars: [1, 3], holes: [1, 2], moss: [0, 2], thorns: [0, 2], foes: { ghost: [1, 1] }, balls: [1, 2], len: [7, 10], band: [3, 11], ghostMatters: true },
  5: { n: 8, boss: 'boxking', pillars: [1, 3], holes: [0, 2], moss: [0, 2], thorns: [0, 1], arrows: [1, 3], foes: { ghost: [0, 1] }, balls: [2, 3], len: [8, 11], band: [5, 13] },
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

// 読む人の難しさ：2手先まで読む人（同じ形に戻ると減点）が、何手で片づけ、何回傷を受けるか。
// D＝（手数−最短）＋傷×3（片づかなければ＋15）。章が進むほど D が大きい部屋を選ぶ
function readerD(tpl) {
  let r = makeRoom(tpl);
  const enemies = (x) => x.p.filter((q) => KINDS[q.k].enemy).length;
  const hpSum = (x) => x.p.filter((q) => KINDS[q.k].enemy).reduce((s, q) => s + q.hp, 0);
  const val = (x, dmg) => -enemies(x) * 100 - hpSum(x) * 30 - dmg * 140;
  const seen = new Map();
  let dmg = 0;
  let steps = 0;
  for (; steps < 30 && enemies(r) > 0; ) {
    let best = null;
    for (const d of DIR_KEYS) {
      const a1 = tilt(r, d);
      if (!a1.ev.moved) continue;
      let v = val(a1.room, a1.ev.heroDmg);
      if (enemies(a1.room) > 0) {
        let b2 = -Infinity;
        for (const d2 of DIR_KEYS) { const a2 = tilt(a1.room, d2); if (a2.ev.moved) b2 = Math.max(b2, val(a2.room, a1.ev.heroDmg + a2.ev.heroDmg) - 1); }
        if (b2 > -Infinity) v = Math.max(v, b2);
      } else v += 5000;
      const k = JSON.stringify(a1.room.p.map((q) => [q.k, q.x, q.y, q.hp])) + a1.room.t.join('');
      v -= (seen.get(k) ?? 0) * 60;
      if (!best || v > best.v) best = { v, a1, k };
    }
    if (!best) break;
    dmg += best.a1.ev.heroDmg;
    seen.set(best.k, (seen.get(best.k) ?? 0) + 1);
    r = best.a1.room;
    steps++;
  }
  return enemies(r) > 0 ? steps + 15 + dmg * 3 : steps + dmg * 3;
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

const FX = [];
for (let m = 1; m < 8; m++) FX.push({ feather: !!(m & 1), thornShield: !!(m & 2), gauntlet: !!(m & 4) });
// お守りを持っても、傷なしで par 以内に解けるか（力の籠手で止め所が消え、★3が取れない部屋があった）
const charmSafe = (r, par) => FX.every((fx) => solve(r, { maxDepth: par, fx, maxStates: 120000 }));
// 決まった押し方（1〜3手のくり返し）で、傷なしに片づいてしまうか（考えずに勝てる部屋を外す）
function patternWins(r) {
  const pats = [];
  for (const a of DIR_KEYS) { pats.push([a]); for (const b of DIR_KEYS) { pats.push([a, b]); for (const c of DIR_KEYS) pats.push([a, b, c]); } }
  // 箱を回し続ける（→↓←↑ など。4つの向きの順に回す8通り）も、考えずに勝てる形
  for (let i = 0; i < 4; i++) { pats.push([0, 1, 2, 3].map((j) => DIR_KEYS[(i + j) % 4])); pats.push([0, 3, 2, 1].map((j) => DIR_KEYS[(i + j) % 4])); }
  for (const p of pats) {
    let x = r;
    for (let i = 0; i < 40; i++) {
      const { room, ev } = tilt(x, p[i % p.length]);
      if (ev.heroDmg) break;
      x = room;
      if (!x.p.some((q) => KINDS[q.k].enemy)) return true;
    }
  }
  return false;
}

// おばけをスライムに替えると、答え（最短の手数）が変わるか。4章の新しい読み「おばけは穴に落ちない」が効く部屋だけ残す
function ghostMatters(tpl, par, depth) {
  if (!tpl.pieces.some(([k]) => k === 'ghost')) return true;
  const plain = solve(makeRoom({ ...tpl, pieces: tpl.pieces.map(([k, x, y]) => [k === 'ghost' ? 'slime' : k, x, y]) }), { maxDepth: depth, maxStates: 120000 });
  return !plain || plain.len !== par;
}

// 入門の部屋のわな：傷なしで行ける形のどこかで、傷なしの答えが無くなるか（教えた事をすると罰を受ける形を作らない）
function introTraps(r0) {
  const seen = new Set([roomKey(r0)]);
  let fr = [{ r: r0, path: [] }];
  const bad = [];
  while (fr.length) {
    const nx = [];
    for (const n of fr) for (const d of DIR_KEYS) {
      const { room, ev } = tilt(n.r, d);
      if (!ev.moved || ev.heroDmg) continue;
      const k = roomKey(room);
      if (seen.has(k)) continue;
      seen.add(k);
      if (cleared(room)) continue;
      const p = [...n.path, d];
      if (!solve(room, { maxDepth: 14 })) bad.push(p.join(' '));
      else nx.push({ r: room, path: p });
    }
    fr = nx;
  }
  return bad;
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
    const { D, dmg } = roomTrial({ ...tpl, par: sol.len });
    if (spec.noHurt && dmg > 0) continue;
    if (sol.len >= 4 && patternWins(r)) continue;
    if (!charmSafe(r, sol.len)) continue;
    if (spec.ghostMatters && !ghostMatters(tpl, sol.len, spec.len[1] + 2)) continue;
    if (dmg > (spec.boss ? 1 : 2)) continue;
    if (spec.band && (D < spec.band[0] || D > spec.band[1])) continue;
    ok.push({ ...tpl, par: sol.len, best: sol.dirs, D, _s: sc.s + D, _chain: sc.chain, _traps: sc.traps });
  }
  ok.sort((a, b) => b._s - a._s);
  const pick = ok.slice(0, per);
  console.log(`${prefix}${ch}: 候補 ${ok.length} → ${pick.length}（${((Date.now() - t0) / 1000).toFixed(1)} 秒）手数 ${pick.map((p) => p.par).join(',')} 難しさ ${pick.map((p) => p.D).join(',')} 連鎖 ${pick.map((p) => p._chain).join(',')}`);
  return pick.map(({ _s, _chain, _traps, ...rest }) => rest);
}

const out = { intro: {}, pool: {}, boss: {} };
for (const ch of [1, 2, 3, 4, 5]) {
  const tpl = INTRO[ch];
  const sol = solve(makeRoom(tpl), { maxDepth: 10 });
  if (!sol) throw new Error(`入門 ${ch} が解けない`);
  const bad = introTraps(makeRoom(tpl));
  if (bad.length) throw new Error(`入門 ${ch} にわな：${bad.join(' / ')}`);
  out.intro[ch] = { ...tpl, par: sol.len, best: sol.dirs };
  console.log(`入門${ch}: 手数 ${sol.len} ${sol.dirs.join(' ')}`);
}
for (const ch of [1, 2, 3, 4, 5]) out.pool[ch] = build(SPEC[ch], ch, 'r', PER, TRIES);
for (const ch of [1, 2, 3, 4, 5]) out.boss[ch] = build(BOSS[ch], ch, 'b', Math.max(4, Math.ceil(PER / 3)), TRIES);

writeFileSync(new URL('../src/core/rooms.js', import.meta.url), `// tools/gen-rooms.mjs が作った部屋の束（手で直さない）。par＝ソルバーの最短の手数（傷なし）、best＝その手\nexport const ROOMS = ${JSON.stringify(out)};\n`);
console.log('書いた：src/core/rooms.js');
