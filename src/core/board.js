// 箱の盤の決まり（純粋な関数）。傾けると、動く物が全部その向きの奥から順に止まるまで滑る。
// 1マス以上滑ってきて、止まった物にぶつかった方が「当てる」。倒したら止まらずに滑り続ける。
// 画面・ボット・ソルバー・テストが、同じ tilt() を使う。

export const DIRS = { up: [0, -1], right: [1, 0], down: [0, 1], left: [-1, 0] };
export const DIR_KEYS = ['up', 'right', 'down', 'left'];
export const ARROWS = { '^': 'up', '>': 'right', v: 'down', '<': 'left' };

// 床：. 床／# 柱／o 穴／m 苔／x いばら／^ > v < 向き床（矢印の向きにだけ入れる）
export const TILES = {
  '.': { name: '床' },
  '#': { name: '柱', wall: true },
  o: { name: '穴', hole: true },
  m: { name: '苔', moss: true },
  x: { name: 'いばら', wall: true, thorn: true },
  '^': { name: '向き床', arrow: 'up' },
  '>': { name: '向き床', arrow: 'right' },
  v: { name: '向き床', arrow: 'down' },
  '<': { name: '向き床', arrow: 'left' },
};

// 動く物。hit＝騎士に当てたときに減るハート。size 2 は 2×2（主）
export const KINDS = {
  hero: { name: '騎士', hp: 1, creature: true },
  ball: { name: '鉄の玉', hp: 1 },
  slime: { name: 'スライム', hp: 1, enemy: true, creature: true, hit: 1 },
  shell: { name: 'かたい虫', hp: 1, enemy: true, creature: true, hit: 1, hard: true },
  urchin: { name: 'とげ玉', hp: 1, enemy: true, creature: true, hit: 1, spiky: true },
  ghost: { name: 'おばけ', hp: 1, enemy: true, creature: true, hit: 1, float: true },
  statue: { name: '石像', hp: 2, enemy: true, creature: true, hit: 1, still: true },
  bigslime: { name: '大スライム', hp: 3, enemy: true, creature: true, hit: 2, size: 2, float: true, boss: true },
  bigshell: { name: '大かたい虫', hp: 4, enemy: true, creature: true, hit: 2, size: 2, float: true, boss: true, hard: true },
  thornking: { name: 'いばらの王', hp: 5, enemy: true, creature: true, hit: 2, size: 2, float: true, boss: true, spiky: true },
  giant: { name: '石の巨人', hp: 5, enemy: true, creature: true, hit: 2, size: 2, float: true, boss: true, still: true },
  boxking: { name: '箱庭の王', hp: 7, enemy: true, creature: true, hit: 2, size: 2, float: true, boss: true },
};

export const BALL_DMG = 3;

const sizeOf = (p) => KINDS[p.k].size ?? 1;
export function cellsOf(p) {
  const n = sizeOf(p);
  if (n === 1) return [[p.x, p.y]];
  const out = [];
  for (let dy = 0; dy < n; dy++) for (let dx = 0; dx < n; dx++) out.push([p.x + dx, p.y + dy]);
  return out;
}

// 部屋の型（文字の行と駒の一覧）から、遊ぶ形を作る
export function makeRoom(tpl) {
  const rows = tpl.rows;
  const h = rows.length;
  const w = rows[0].length;
  const t = rows.join('').split('');
  let nid = 1;
  const p = tpl.pieces.map(([k, x, y, hp]) => ({ id: nid++, k, x, y, hp: hp ?? KINDS[k].hp }));
  const hero = p.find((q) => q.k === 'hero');
  return { w, h, t, p, ent: hero ? { x: hero.x, y: hero.y } : { x: 0, y: 0 }, nid };
}

export const tileAt = (r, x, y) => (x < 0 || y < 0 || x >= r.w || y >= r.h ? '#' : r.t[y * r.w + x]);
export const enemiesLeft = (r) => r.p.filter((q) => KINDS[q.k].enemy).length;
export const heroOf = (r) => r.p.find((q) => q.k === 'hero');
export const cleared = (r) => enemiesLeft(r) === 0;

export function cloneRoom(r) {
  return { w: r.w, h: r.h, t: r.t.slice(), p: r.p.map((q) => ({ ...q })), ent: r.ent, nid: r.nid };
}

// 当てる：by が to に当たった。減る量を返す（[to が受ける, by が受ける]）。騎士が受ける分はハート
function strikeDamage(by, to, fx) {
  const B = KINDS[by.k];
  const T = KINDS[to.k];
  if (by.k === 'ball') {
    if (to.k === 'hero') return [1, 0];
    if (T.creature) return [BALL_DMG, 0];
    return [0, 0];
  }
  if (by.k === 'hero') {
    if (!T.enemy) return [0, 0];
    const pow = fx.gauntlet ? 2 : 1;
    const dmg = T.hard && !fx.gauntlet ? 0 : pow;
    return [dmg, T.spiky && !fx.thornShield ? 1 : 0];
  }
  if (B.enemy && to.k === 'hero') return [B.hit ?? 1, fx.thornShield ? 1 : 0];
  return [0, 0];
}

// 傾ける。r は書き換えない。fx はお守りの効き目（feather 騎士が穴に落ちない・thornShield・gauntlet）
export function tilt(r0, dir, fx = {}) {
  const [dx, dy] = DIRS[dir];
  const r = cloneRoom(r0);
  const ev = { dir, paths: {}, hits: [], kills: [], fills: [], moss: [], thorns: [], arrows: 0, heroDmg: 0, heroFell: false, respawn: null, steps: 0 };
  const occ = new Map();
  const key = (x, y) => y * r.w + x;
  for (const q of r.p) for (const [x, y] of cellsOf(q)) occ.set(key(x, y), q);
  const lead = (q) => Math.max(...cellsOf(q).map(([x, y]) => x * dx + y * dy));
  const order = r.p.filter((q) => !KINDS[q.k].still).sort((a, b) => lead(b) - lead(a));
  const dead = new Set();
  let heroHurt = (n, step) => { ev.heroDmg += n; ev.hits.push({ to: 'hero', dmg: n, step }); };

  const kill = (q, how, step, by) => {
    dead.add(q.id);
    for (const [x, y] of cellsOf(q)) if (occ.get(key(x, y)) === q) occ.delete(key(x, y));
    if (KINDS[q.k].enemy) ev.kills.push({ id: q.id, k: q.k, how, step, by: by?.k ?? null });
  };

  for (const p of order) {
    if (dead.has(p.id)) continue;
    for (const [x, y] of cellsOf(p)) occ.delete(key(x, y));
    const P = KINDS[p.k];
    const path = [[p.x, p.y]];
    let moved = 0;
    let fellHero = false;
    for (let guard = 0; guard < 64; guard++) {
      const next = cellsOf(p).map(([x, y]) => [x + dx, y + dy]);
      let wall = false;
      let thorn = false;
      const blockers = new Set();
      for (const [x, y] of next) {
        const c = tileAt(r, x, y);
        const T = TILES[c];
        if (T.wall) { wall = true; if (T.thorn) thorn = true; }
        else if (T.arrow && T.arrow !== dir) wall = true;
        else { const q = occ.get(key(x, y)); if (q && q !== p) blockers.add(q); }
      }
      if (wall || blockers.size) {
        if (moved === 0) break;
        // 当てる
        let selfDmg = 0;
        if (thorn && P.creature && !(p.k === 'hero' && fx.thornShield)) {
          selfDmg += 1;
          ev.thorns.push({ id: p.id, step: moved });
        }
        let allDied = blockers.size > 0;
        for (const q of blockers) {
          const [dq, dp] = strikeDamage(p, q, fx);
          if (q.k === 'hero') {
            if (dq) heroHurt(dq, moved);
            allDied = false;
          } else if (dq) {
            q.hp -= dq;
            ev.hits.push({ by: p.id, to: q.id, dmg: dq, step: moved });
            if (q.hp <= 0) kill(q, p.k === 'ball' ? 'ball' : 'hit', moved, p);
            else allDied = false;
          } else {
            allDied = false;
            ev.hits.push({ by: p.id, to: q.id, dmg: 0, step: moved });
          }
          selfDmg += dp;
        }
        if (selfDmg) {
          if (p.k === 'hero') heroHurt(selfDmg, moved);
          else if (P.creature) {
            p.hp -= selfDmg;
            if (p.hp <= 0) { kill(p, thorn ? 'thorn' : 'hit', moved, null); break; }
          }
        }
        if (wall || !allDied) break;
        continue; // 倒したので滑り続ける
      }
      // 1マス進む
      p.x += dx;
      p.y += dy;
      moved++;
      path.push([p.x, p.y]);
      const cs = cellsOf(p);
      ev.arrows += cs.filter(([x, y]) => TILES[tileAt(r, x, y)].arrow).length;
      if (sizeOf(p) === 1) {
        const c = tileAt(r, p.x, p.y);
        if (TILES[c].hole) {
          const floats = P.float || (p.k === 'hero' && fx.feather);
          if (!floats) {
            if (p.k === 'ball') {
              r.t[key(p.x, p.y)] = '.';
              ev.fills.push({ x: p.x, y: p.y, step: moved });
              dead.add(p.id);
            } else if (p.k === 'hero') {
              fellHero = true;
              ev.heroFell = true;
              heroHurt(1, moved);
              dead.add(p.id);
            } else {
              kill(p, 'hole', moved, null);
            }
            break;
          }
        }
      }
      if (cs.some(([x, y]) => TILES[tileAt(r, x, y)].moss)) { ev.moss.push({ id: p.id, step: moved }); break; }
    }
    ev.paths[p.id] = path;
    ev.steps = Math.max(ev.steps, path.length - 1);
    if (!dead.has(p.id)) for (const [x, y] of cellsOf(p)) occ.set(key(x, y), p);
    if (fellHero) p.fell = true;
  }

  // 落ちた騎士は入口へ（ふさがっていたら一番近い空き）
  const hero = r.p.find((q) => q.k === 'hero');
  if (hero && hero.fell) {
    delete hero.fell;
    const spot = nearestFree(r, occ, r.ent.x, r.ent.y);
    hero.x = spot.x;
    hero.y = spot.y;
    dead.delete(hero.id);
    ev.respawn = { x: spot.x, y: spot.y };
  }
  r.p = r.p.filter((q) => !dead.has(q.id));
  ev.chain = ev.kills.length;
  ev.moved = Object.values(ev.paths).some((pa) => pa.length > 1) || ev.kills.length > 0;
  return { room: r, ev };
}

function nearestFree(r, occ, sx, sy) {
  const seen = new Set();
  const q = [[sx, sy]];
  while (q.length) {
    const [x, y] = q.shift();
    const k = y * r.w + x;
    if (seen.has(k)) continue;
    seen.add(k);
    const c = tileAt(r, x, y);
    if (x >= 0 && y >= 0 && x < r.w && y < r.h && (c === '.' || c === 'm') && !occ.has(k)) return { x, y };
    for (const [ddx, ddy] of Object.values(DIRS)) {
      const nx = x + ddx;
      const ny = y + ddy;
      if (nx >= 0 && ny >= 0 && nx < r.w && ny < r.h) q.push([nx, ny]);
    }
  }
  return { x: sx, y: sy };
}

// 盤の形を1つの文字列に（ソルバーの同じ形まとめ・テスト用）
export function roomKey(r) {
  const ps = r.p.map((q) => `${q.k}${q.x},${q.y},${q.hp}`).sort().join('|');
  return r.t.join('') + '/' + ps;
}

// 文字の絵（確かめ用）
export function ascii(r) {
  const g = [];
  for (let y = 0; y < r.h; y++) g.push(r.t.slice(y * r.w, (y + 1) * r.w));
  const ch = { hero: 'K', ball: 'B', slime: 'S', shell: 'H', urchin: 'U', ghost: 'G', statue: 'T' };
  for (const q of r.p) for (const [x, y] of cellsOf(q)) g[y][x] = ch[q.k] ?? 'X';
  return g.map((row) => row.join('')).join('\n');
}
