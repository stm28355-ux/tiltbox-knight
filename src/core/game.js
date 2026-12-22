// 通しの決まり（純粋な関数）：章・部屋・ハート・戻す・道具・お守り・★。state を書き換えず、新しい state を返す。
// 盤の決まりは board.js、部屋の束は rooms.js（tools/gen-rooms.mjs が作る）。
import { rand } from './rng.js';
import { KINDS, TILES, cleared, cloneRoom, enemiesLeft, makeRoom, tileAt, tilt } from './board.js';
import { ROOMS } from './rooms.js';
import { canClearSteps, runSteps } from './solver.js';

export const SAVE_VERSION = 1;
export const BAG_MAX = 3;
export const BASE_HEARTS = 3;
export const BASE_UNDOS = 3;
export const ROOMS_PER_CH = 5; // 入門1・束から3・主1

export const CHAPTERS = [
  { id: 1, name: '森の箱', fresh: '後ろを取る・穴へ落とす・柱を止め所にする', boss: 'bigslime' },
  { id: 2, name: '石切り場の箱', fresh: '鉄の玉で潰す・玉で穴を埋める・かたい虫は玉か穴へ', boss: 'bigshell' },
  { id: 3, name: 'いばらの庭の箱', fresh: '苔で止めてから当てる・いばらへ運ぶ・とげ玉はハートと交換', boss: 'thornking' },
  { id: 4, name: '月夜の箱', fresh: 'おばけは穴に落ちない・動かない石像を止め所にして2回当てる', boss: 'giant' },
  { id: 5, name: '王の宝箱', fresh: '向き床で通る向きを選ぶ・2×2 の主を連鎖で削る', boss: 'boxking' },
];

// 道具（使い切り。使うと1手に数える）。place：置ける所（floor＝空いた床、edge＝箱の壁ぎわの空いた床、dig＝穴か空いた床、null＝置かない）
export const ITEMS = {
  stake: { name: '杭', ch: 1, place: 'floor', color: '#b07a45', shape: 'stake' },
  shovel: { name: 'シャベル', ch: 1, place: 'dig', color: '#d9a866', shape: 'shovel' },
  herb: { name: '薬草', ch: 1, place: null, color: '#5cc46a', shape: 'herb' },
  iron: { name: '鉄の玉', ch: 2, place: 'edge', color: '#8a93a6', shape: 'ball' },
  mossball: { name: '苔の玉', ch: 3, place: 'floor', color: '#7bbf4a', shape: 'moss' },
};

// お守り（主を倒すと3つから1つ。ずっと効く）
export const CHARMS = {
  helm: { name: '鉄の兜', color: '#9aa6b8' },
  feather: { name: '羽の靴', color: '#f2e6b0' },
  thornShield: { name: 'いばらの盾', color: '#4f9a52' },
  gauntlet: { name: '力の籠手', color: '#e0743c' },
  hourglass: { name: '砂時計', color: '#e8c45a' },
  map: { name: '宝の地図', color: '#d9b77a' },
};

export const chapter = (s) => CHAPTERS[s.ch - 1];
export const fxOf = (s) => ({ feather: s.charms.includes('feather'), thornShield: s.charms.includes('thornShield'), gauntlet: s.charms.includes('gauntlet') });
export const maxHeartsOf = (charms) => BASE_HEARTS + (charms.includes('helm') ? 1 : 0);
export const undosOf = (charms) => BASE_UNDOS + (charms.includes('hourglass') ? 2 : 0);
export const offerSize = (s) => (s.ch === 1 ? 2 : 3) + (s.charms.includes('map') ? 1 : 0);

export function tplById(id) {
  for (const ch of Object.keys(ROOMS.intro)) if (ROOMS.intro[ch].id === id) return ROOMS.intro[ch];
  for (const list of [...Object.values(ROOMS.pool), ...Object.values(ROOMS.boss)]) {
    const t = list.find((x) => x.id === id);
    if (t) return t;
  }
  return null;
}

function pickN(rs, list, n) {
  const a = list.slice();
  const out = [];
  while (out.length < n && a.length) {
    let r;
    [r, rs] = rand(rs);
    out.push(a.splice(Math.floor(r * a.length), 1)[0]);
  }
  return [out, rs];
}

// 章の部屋を選ぶ：入門・束から3・主1
function chapterRooms(rs, ch) {
  const pool = ROOMS.pool[ch] ?? [];
  const boss = ROOMS.boss[ch] ?? [];
  let mids;
  let b;
  [mids, rs] = pickN(rs, pool, ROOMS_PER_CH - 2);
  [b, rs] = pickN(rs, boss, 1);
  return [[ROOMS.intro[ch].id, ...mids.map((t) => t.id), ...b.map((t) => t.id)], rs];
}

function enterRoom(s, ri) {
  const tpl = tplById(s.rooms[ri]);
  return { ...s, ri, room: makeRoom(tpl), par: tpl.par, tilts: 0, roomDmg: 0, hist: [], phase: 'play', offer: null, lastEv: null };
}

function startChapter(s, ch) {
  const [rooms, rs] = chapterRooms(s.rs, ch);
  const hearts = maxHeartsOf(s.charms);
  const undos = undosOf(s.charms);
  const base = { ...s, ch, rs, rooms, hearts, undos };
  base.chStart = { hearts, undos, items: s.items.slice(), charms: s.charms.slice(), starSum: s.starSum, rs };
  return enterRoom(base, 0);
}

export function newGame(seed = 1) {
  const s = {
    v: SAVE_VERSION, seed, rs: seed >>> 0, ch: 1, ri: 0, rooms: [], room: null, par: 0, tilts: 0, hist: [],
    hearts: BASE_HEARTS, undos: BASE_UNDOS, items: [], charms: [], phase: 'play', offer: null,
    starSum: 0, roomStars: [], tiltsTotal: 0, done: false, stats: { kills: 0, rooms: 0, bestChain: 0, retries: 0 }, lastEv: null,
  };
  return startChapter(s, 1);
}

// ★：傷なしで一番少ない手以内なら3。傷を受けたら2まで
export const starsFor = (tilts, par, dmg = 0) => Math.min(dmg > 0 ? 2 : 3, tilts <= par ? 3 : tilts <= par + 2 ? 2 : 1);
export const isBossRoom = (s) => s.ri === s.rooms.length - 1;
export const bossOf = (s) => s.room?.p.find((q) => KINDS[q.k].boss) ?? null;

function snapshot(s, item = false) {
  return { room: s.room, hearts: s.hearts, items: s.items, tilts: s.tilts, roomDmg: s.roomDmg ?? 0, item };
}

// 傾ける
export function doTilt(s, dir) {
  if (s.phase !== 'play') return s;
  const { room, ev } = tilt(s.room, dir, fxOf(s));
  if (!ev.moved) return { ...s, lastEv: ev };
  const hearts = Math.max(0, s.hearts - ev.heroDmg);
  const stats = { ...s.stats, kills: s.stats.kills + ev.kills.length, bestChain: Math.max(s.stats.bestChain, ev.chain) };
  let n = { ...s, room, hearts, roomDmg: (s.roomDmg ?? 0) + ev.heroDmg, tilts: s.tilts + 1, tiltsTotal: s.tiltsTotal + 1, hist: [...s.hist, snapshot(s)], stats, lastEv: ev };
  if (hearts <= 0) return { ...n, phase: 'lost' };
  if (cleared(room)) n = roomCleared(n);
  return n;
}

function roomCleared(s) {
  const st = hintedHere(s) ? 1 : starsFor(s.tilts, s.par, s.roomDmg ?? 0);
  const n = { ...s, starSum: s.starSum + st, roomStars: [...s.roomStars, st], stats: { ...s.stats, rooms: s.stats.rooms + 1 }, lastStars: st };
  if (isBossRoom(n)) {
    if (n.ch >= CHAPTERS.length) return { ...n, phase: 'done', done: true };
    const left = Object.keys(CHARMS).filter((c) => !n.charms.includes(c));
    const [offer, rs] = pickN(n.rs, left, 3);
    return { ...n, rs, phase: 'charm', offer };
  }
  const can = Object.keys(ITEMS).filter((k) => ITEMS[k].ch <= n.ch);
  const [offer, rs] = pickN(n.rs, can, offerSize(n));
  return { ...n, rs, phase: 'pick', offer };
}

// 道具を選ぶ。袋がいっぱいなら drop 番目と入れ替える。i が null なら取らない
export function pickItem(s, i, drop = null) {
  if (s.phase !== 'pick') return s;
  let items = s.items.slice();
  if (i != null) {
    const it = s.offer[i];
    if (!it) return s;
    if (items.length >= BAG_MAX) {
      if (drop == null || !items[drop]) return s;
      items.splice(drop, 1);
    }
    items.push(it);
  }
  return enterRoom({ ...s, items }, s.ri + 1);
}

export function pickCharm(s, i) {
  if (s.phase !== 'charm') return s;
  const c = s.offer[i];
  if (!c) return s;
  const charms = [...s.charms, c];
  return startChapter({ ...s, charms }, s.ch + 1);
}

export const canUndo = (s) => (s.phase === 'play' || s.phase === 'lost') && s.hist.length > 0 && (s.undos > 0 || s.hist[s.hist.length - 1].item === true);
export function undo(s) {
  if (!canUndo(s)) return s;
  const h = s.hist[s.hist.length - 1];
  // 道具を置いた直後の戻すは数えない（置き間違いのやり直し）
  return { ...s, room: h.room, hearts: h.hearts, items: h.items, tilts: h.tilts, roomDmg: h.roomDmg ?? 0, hist: s.hist.slice(0, -1), undos: h.item ? s.undos : s.undos - 1, phase: 'play', lastEv: null };
}

// 章の始めからやり直す（部屋は同じ）
export function retryChapter(s) {
  const c = s.chStart;
  const n = { ...s, hinted: null, rs: c.rs, hearts: c.hearts, undos: c.undos, items: c.items.slice(), charms: c.charms.slice(), starSum: c.starSum, roomStars: s.roomStars.slice(0, (s.ch - 1) * ROOMS_PER_CH), stats: { ...s.stats, retries: s.stats.retries + 1 } };
  return enterRoom(n, 0);
}

// 道具を置ける所か
export function canPlace(s, idx, x, y) {
  if (s.phase !== 'play') return false;
  const it = ITEMS[s.items[idx]];
  if (!it) return false;
  if (!it.place) return s.hearts < maxHeartsOf(s.charms);
  const r = s.room;
  if (x < 0 || y < 0 || x >= r.w || y >= r.h) return false;
  const c = tileAt(r, x, y);
  const taken = r.p.some((q) => {
    const n = KINDS[q.k].size ?? 1;
    return x >= q.x && x < q.x + n && y >= q.y && y < q.y + n;
  });
  if (it.place === 'dig') return TILES[c].hole === true || (c === '.' && !taken);
  if (it.place === 'edge' && !(x === 0 || y === 0 || x === r.w - 1 || y === r.h - 1)) return false;
  return c === '.' && !taken;
}

export function useItem(s, idx, x = 0, y = 0) {
  if (!canPlace(s, idx, x, y)) return s;
  const k = s.items[idx];
  const items = s.items.filter((_, i) => i !== idx);
  const base = { ...s, items, hist: [...s.hist, snapshot(s, true)], tilts: s.tilts + 1, lastEv: null };
  if (k === 'herb') return { ...base, hearts: Math.min(maxHeartsOf(s.charms), s.hearts + 1) };
  const room = cloneRoom(s.room);
  const at = y * room.w + x;
  if (k === 'stake') room.t[at] = '#';
  else if (k === 'shovel') room.t[at] = TILES[room.t[at]].hole ? '.' : 'o';
  else if (k === 'mossball') room.t[at] = 'm';
  else if (k === 'iron') { room.p.push({ id: room.nid, k: 'ball', x, y, hp: 1 }); room.nid++; }
  return { ...base, room };
}

// 「今やること」
export function nextTask(s) {
  if (s.phase === 'done') return { text: 'クリア！', left: 0 };
  if (s.phase === 'lost') return { text: 'ハートが尽きた：戻すか、章の始めから', left: 0 };
  if (s.phase === 'pick') return { text: '道具を1つ選ぶ', left: 0 };
  if (s.phase === 'charm') return { text: 'お守りを1つ選ぶ', left: 0 };
  return { text: isBossRoom(s) ? '主と手下を全部倒す' : '魔物を全部倒す', left: enemiesLeft(s.room) };
}

export { enemiesLeft };

// 詰んだか：null＝まだ片づく（分からない時も）／'item'＝傾けるだけでは片づかないが、袋の道具を1つ今置けば片づく／'stuck'＝どちらでも片づかない
// 画面では stuckSteps を少しずつ進める（重い部屋で止まらないように）。テスト・道具は stuckInfo で一度に
export function* stuckSteps(s) {
  if (s.phase !== 'play' || !s.room) return null;
  const fx = fxOf(s);
  if ((yield* canClearSteps(s.room, fx)) !== false) return null;
  // 袋の道具を今1つ置けば片づくか。置く所を全部試すので、全部で調べる形の数に上限を付け、越えたら「分からない」（知らせない）
  const budget = { left: 200000 };
  const tried = new Set();
  for (let i = 0; i < s.items.length; i++) {
    const k = s.items[i];
    if (!ITEMS[k]?.place || tried.has(k)) continue;
    tried.add(k);
    for (let y = 0; y < s.room.h; y++) for (let x = 0; x < s.room.w; x++) {
      if (!canPlace(s, i, x, y)) continue;
      const v = yield* canClearSteps(useItem(s, i, x, y).room, fx, 60000, budget);
      if (v === true) return 'item';
      if (v === null) return null;
    }
  }
  return 'stuck';
}
export const stuckInfo = (s) => runSteps(stuckSteps(s));

// 部屋の束が変わって、保存の部屋が無くなった時は、その章を始めから（お守り・道具は章の始めのまま）
export function fixRooms(s) {
  if (!s || (s.rooms ?? []).every((id) => tplById(id))) return s;
  const c = s.chStart ?? { items: s.items, charms: s.charms, starSum: s.starSum, rs: s.rs };
  const base = { ...s, hinted: null, rs: c.rs, items: c.items.slice(), charms: c.charms.slice(), starSum: c.starSum, roomStars: s.roomStars.slice(0, (s.ch - 1) * ROOMS_PER_CH), offer: null, done: false };
  return startChapter(base, s.ch);
}

// ヒントを見た部屋は★が1つまで
export const markHint = (s) => (s.phase === 'play' ? { ...s, hinted: s.ri + 1 + s.ch * 10 } : s);
export const hintedHere = (s) => s.hinted === s.ri + 1 + s.ch * 10;

// 確かめの場面用：ch 章の ri 部屋目へ飛ぶ（お守りと道具も渡せる）
export function jumpTo(seed, ch, ri = 0, { charms = [], items = [] } = {}) {
  let s = { ...newGame(seed), charms, items };
  s = startChapter(s, ch);
  return enterRoom(s, ri);
}
