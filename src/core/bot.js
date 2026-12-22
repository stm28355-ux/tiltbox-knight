// 通しのボット。心臓部と同じ関数で、最後の章まで遊ぶ。
// kind：smart＝部屋ごとに最短を探す（お手本）／human＝2手先まで読む人（傷を受けたら戻す、詰まったら道具）／naive＝1手先だけ見る人
// 章ごとの「人がすること」（倒し方・使った物）を数え、単調さの物差しに渡せる形で返す。
import { rand } from './rng.js';
import { DIR_KEYS, KINDS, enemiesLeft, heroOf, roomKey, tilt } from './board.js';
import { solve } from './solver.js';
import { CHAPTERS, ITEMS, canPlace, canUndo, doTilt, fxOf, newGame, pickCharm, pickItem, retryChapter, undo, useItem } from './game.js';

const HOW = { hit: '騎士で当てる', ball: '鉄の玉で潰す', hole: '穴へ落とす', thorn: 'いばらへ運ぶ' };

// 形のよさ（読む人の見立て）：魔物が少ない・ハートが多い・騎士と同じ列の魔物がいる
function value(s) {
  if (s.phase === 'lost') return -1e6;
  const r = s.room;
  let v = -enemiesLeft(r) * 100 + s.hearts * 140;
  const h = heroOf(r);
  if (h) for (const q of r.p) if (KINDS[q.k].enemy && (q.x === h.x || q.y === h.y)) v += 6;
  return v;
}

function lookahead(s, depth, fx) {
  let best = -Infinity;
  for (const d of DIR_KEYS) {
    const n = doTilt(s, d);
    if (n === s || !n.lastEv?.moved) continue;
    let v = value(n);
    if (n.phase === 'play' && depth > 1 && enemiesLeft(n.room) > 0) v = Math.max(v, lookahead(n, depth - 1, fx) - 1);
    if (n.phase !== 'play' && n.phase !== 'lost') v += 5000; // 片づいた
    best = Math.max(best, v);
  }
  return best;
}

// 詰まったときの道具：置ける所を全部試し、最短が一番短くなる所に置く
function tryItem(s) {
  let best = null;
  s.items.forEach((k, i) => {
    const it = ITEMS[k];
    if (!it.place) { if (canPlace(s, i)) best = best ?? { s: useItem(s, i), len: 0 }; return; }
    for (let y = 0; y < s.room.h; y++) for (let x = 0; x < s.room.w; x++) {
      if (!canPlace(s, i, x, y)) continue;
      const n = useItem(s, i, x, y);
      const sol = solve(n.room, { maxDepth: 8, fx: fxOf(n), maxStates: 20000 });
      if (sol && (!best || sol.len < best.len)) best = { s: n, len: sol.len };
    }
  });
  return best?.s ?? null;
}

function chooseDir(s, kind, rs, bad = new Set()) {
  const here = roomKey(s.room);
  const depth = kind === 'naive' ? 1 : 2;
  const opts = [];
  for (const d of DIR_KEYS) {
    const n = doTilt(s, d);
    if (!n.lastEv?.moved) continue;
    let v = value(n) - (bad.has(here + '|' + d) ? 100000 : 0);
    if (n.phase !== 'play' && n.phase !== 'lost') v += 5000;
    else if (depth > 1 && n.phase === 'play') v = Math.max(v, lookahead(n, depth - 1) - 1);
    opts.push([d, v]);
  }
  if (!opts.length) return [null, rs];
  const top = Math.max(...opts.map((o) => o[1]));
  const ties = opts.filter((o) => o[1] >= top - 2);
  let r;
  [r, rs] = rand(rs);
  return [ties[Math.floor(r * ties.length)][0], rs];
}

function pickItemBy(s, plan, rs) {
  const o = s.offer;
  let i = 0;
  if (plan === 'none') return pickItem(s, null);
  if (plan !== 'case' && o.includes(plan)) i = o.indexOf(plan);
  else if (plan === 'case') {
    // 場合で選ぶ：ハートが減っていれば薬草、穴が多い章は板、それ以外は玉・杭・苔
    const want = s.hearts <= 1 ? ['herb', 'iron', 'stake'] : ['iron', 'stake', 'mossball', 'shovel', 'herb'];
    i = Math.max(0, o.indexOf(want.find((w) => o.includes(w)) ?? o[0]));
  } else {
    let r;
    [r, rs] = rand(rs);
    i = Math.floor(r * o.length);
  }
  return s.items.length >= 3 ? pickItem(s, i, 0) : pickItem(s, i);
}

export function playThrough(seed = 1, { kind = 'human', items = 'case', charm = 'case', maxRetries = 6 } = {}) {
  let s = newGame(seed);
  let rs = seed * 7919 + 13;
  const segs = CHAPTERS.map((c) => ({ name: `${c.id}章`, turns: 0, retries: 0, dmg: 0, actions: {}, overPar: 0, rooms: 0 }));
  const roomDmg = {};
  const add = (seg, k, n = 1) => { seg.actions[k] = (seg.actions[k] ?? 0) + n; };
  let guard = 0;
  let roomTilts = 0;
  const seen = new Map();
  const bad = new Set();
  while (!s.done && guard++ < 6000) {
    const seg = segs[s.ch - 1];
    if (s.phase === 'pick') { s = pickItemBy(s, items, rs); roomTilts = 0; seen.clear(); continue; }
    if (s.phase === 'charm') {
      const pref = charm === 'case' ? ['gauntlet', 'helm', 'feather', 'thornShield', 'hourglass', 'map'] : [charm];
      const i = Math.max(0, s.offer.indexOf(pref.find((c) => s.offer.includes(c)) ?? s.offer[0]));
      add(seg, `お守り:${s.offer[i]}`);
      s = pickCharm(s, i);
      roomTilts = 0; seen.clear();
      continue;
    }
    if (s.phase === 'lost') {
      if (kind !== 'naive' && canUndo(s)) { s = undo(s); continue; }
      seg.retries++;
      if (seg.retries > maxRetries) break;
      s = retryChapter(s); roomTilts = 0; seen.clear();
      continue;
    }
    // 部屋の中
    let dir;
    if (kind === 'smart') {
      const sol = solve(s.room, { maxDepth: 12, fx: fxOf(s), maxStates: 600000 }) ?? solve(s.room, { maxDepth: 12, fx: fxOf(s), noDamage: false, maxStates: 600000 });
      dir = sol?.dirs[0] ?? null;
    } else {
      const k = roomKey(s.room);
      seen.set(k, (seen.get(k) ?? 0) + 1);
      const stuck = roomTilts > (s.par + 6) || seen.get(k) > 2;
      if (stuck && s.items.length) {
        const n = tryItem(s);
        if (n) { add(seg, `道具:${ITEMS[s.items.find((x) => !n.items.includes(x)) ?? s.items[0]].name}`); s = n; roomTilts = 0; seen.clear(); continue; }
      }
      if (kind === 'naive' && roomTilts > s.par + 20) { seg.retries++; if (seg.retries > maxRetries) break; s = retryChapter(s); roomTilts = 0; seen.clear(); continue; }
      if (seen.get(k) > 4 || roomTilts > s.par + 14) {
        // 迷ったら答えに近い1手（人が「戻す」や「ヒント」で筋を見つける代わり）
        const sol = solve(s.room, { maxDepth: 10, fx: fxOf(s), noDamage: false });
        dir = sol?.dirs[0] ?? null;
      } else {
        [dir, rs] = chooseDir(s, kind, rs, bad);
      }
    }
    if (!dir) { seg.retries++; if (seg.retries > maxRetries) break; s = retryChapter(s); roomTilts = 0; seen.clear(); continue; }
    const before = s;
    s = doTilt(s, dir);
    const ev = s.lastEv;
    if (!ev?.moved) continue;
    seg.turns++;
    roomTilts++;
    if (ev.heroDmg) {
      seg.dmg += ev.heroDmg;
      const rid = s.rooms[s.ri];
      roomDmg[rid] = (roomDmg[rid] ?? 0) + ev.heroDmg;
      if (kind === 'human' && canUndo(s) && s.phase !== 'lost') { bad.add(roomKey(before.room) + '|' + dir); s = undo(s); continue; }
    }
    for (const kl of ev.kills) add(seg, `${HOW[kl.how] ?? kl.how}:${KINDS[kl.k].boss ? '主' : KINDS[kl.k].name}`);
    if (ev.moss.length) add(seg, '苔で止める', ev.moss.length);
    if (ev.fills.length) add(seg, '玉で穴を埋める', ev.fills.length);
    if (ev.arrows) add(seg, '向き床を通す');
    if (ev.chain >= 2) add(seg, `${Math.min(ev.chain, 4)}連`);
    if (s.phase === 'pick' || s.phase === 'charm' || s.phase === 'done') {
      seg.rooms++;
      if (s.tilts > before.par) seg.overPar += s.tilts - before.par;
    }
  }
  return { roomDmg, done: s.done, turns: segs.reduce((a, g) => a + g.turns, 0), segs, stars: s.starSum, bestChain: s.stats.bestChain, charms: s.charms, ch: s.ch };
}

// 1部屋だけを、人に近いボット（2手先まで読む・戻さない）で遊ぶ。部屋の束を作るときの「読む人の難しさ」
// D＝（手数−最短）＋傷×3（片づかなければ＋15）を、種3つの平均で返す
import { makeRoom } from './board.js';
export function roomTrial(tpl) {
  let sum = 0;
  let hurt = 0;
  for (let seed = 1; seed <= 3; seed++) {
    let s = { v: 1, seed, rs: seed, ch: tpl.ch, ri: 0, rooms: [tpl.id], room: makeRoom(tpl), par: tpl.par ?? 0, tilts: 0, hist: [], hearts: 99, undos: 0, items: [], charms: [], phase: 'play', offer: null, starSum: 0, roomStars: [], tiltsTotal: 0, done: false, stats: { kills: 0, rooms: 0, bestChain: 0, retries: 0 } };
    let rs = seed * 31 + 7;
    let dmg = 0;
    let steps = 0;
    const seen = new Map();
    const bad = new Set();
    while (s.phase === 'play' && steps < 40) {
      const k = roomKey(s.room);
      seen.set(k, (seen.get(k) ?? 0) + 1);
      if (seen.get(k) > 3) bad.add(k + '|' + (s.lastDir ?? ''));
      let dir;
      [dir, rs] = chooseDir(s, 'human', rs, bad);
      if (!dir) break;
      const n = doTilt(s, dir);
      dmg += n.lastEv?.heroDmg ?? 0;
      if (n.lastEv?.heroDmg) bad.add(k + '|' + dir);
      s = { ...n, lastDir: dir };
      steps++;
    }
    hurt += dmg;
    sum += s.phase === 'play' ? steps + 15 + dmg * 3 - (tpl.par ?? 0) : steps + dmg * 3 - (tpl.par ?? 0);
  }
  return { D: Math.round(sum / 3), dmg: hurt / 3 };
}
