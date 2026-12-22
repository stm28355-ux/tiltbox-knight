// ソルバー：部屋を一番少ない傾きで片づける手を、幅優先で全部探す（同じ形はまとめる）。
// noDamage のときは、騎士が傷を受ける手（当てられる・落ちる・いばら）を使わない。
import { DIR_KEYS, cleared, roomKey, tilt } from './board.js';

// soft：探す数の上限を越えたら、解けないとは言わず { exceeded: true } を返す（詰んだかの知らせに使う）
export function solve(room, { maxDepth = 12, noDamage = true, fx = {}, maxStates = 150000, soft = false } = {}) {
  if (cleared(room)) return { len: 0, dirs: [], evs: [], states: 1 };
  const seen = new Set([roomKey(room)]);
  let frontier = [{ r: room, dirs: [], evs: [], dmg: 0 }];
  for (let d = 1; d <= maxDepth; d++) {
    const next = [];
    for (const node of frontier) {
      for (const dir of DIR_KEYS) {
        const { room: r, ev } = tilt(node.r, dir, fx);
        if (!ev.moved) continue;
        if (noDamage && ev.heroDmg) continue;
        const k = roomKey(r) + (noDamage ? '' : `#${node.dmg + ev.heroDmg}`);
        if (seen.has(k)) continue;
        seen.add(k);
        const n = { r, dirs: [...node.dirs, dir], evs: [...node.evs, ev], dmg: node.dmg + ev.heroDmg };
        if (cleared(r)) return { len: d, dirs: n.dirs, evs: n.evs, dmg: n.dmg, states: seen.size };
        next.push(n);
        if (seen.size > maxStates) return soft ? { exceeded: true, dirs: [] } : null;
      }
    }
    frontier = next;
    if (!frontier.length) break;
  }
  return soft && frontier.length ? { exceeded: true, dirs: [] } : null;
}

// 傷を数えずに、片づく形まで行けるか（詰んだかの知らせに使う）。形だけでまとめて、行ける形を全部見る。
// true＝行ける／false＝どの手でも片づかない／null＝探す数の上限を越えた（分からない）
// 行ける形が何万もある部屋（5章）は 1 秒ほどかかるので、画面では canClearSteps を少しずつ進める（STEP 個ごとに一息つく）
// budget：いくつもの形を続けて調べる時の、全部で調べてよい形の数（{ left }。使った分だけ減る）
const STEP = 400;
export function* canClearSteps(room, fx = {}, maxStates = 400000, budget = null) {
  if (cleared(room)) return true;
  const seen = new Set([roomKey(room)]);
  let frontier = [room];
  while (frontier.length) {
    const next = [];
    for (const r0 of frontier) {
      for (const dir of DIR_KEYS) {
        const { room: r, ev } = tilt(r0, dir, fx);
        if (!ev.moved) continue;
        const k = roomKey(r);
        if (seen.has(k)) continue;
        if (cleared(r)) return true;
        seen.add(k);
        if (seen.size > maxStates) return null;
        if (budget && --budget.left < 0) return null;
        next.push(r);
        if (seen.size % STEP === 0) yield;
      }
    }
    frontier = next;
  }
  return false;
}
export const runSteps = (it) => { let r; do { r = it.next(); } while (!r.done); return r.value; };
export const canClear = (room, fx = {}, maxStates = 400000, budget = null) => runSteps(canClearSteps(room, fx, maxStates, budget));

// 受ける傷が一番少ない片づけ方（同じ傷なら手数が少ない方）。傷なしで片づかない時のヒントに使う
export function leastDamage(room, fx = {}, maxStates = 400000) {
  if (cleared(room)) return { len: 0, dirs: [], dmg: 0 };
  const best = new Map([[roomKey(room), 0]]);
  const buckets = [[{ r: room, dirs: [] }]];
  for (let dmg = 0; dmg < buckets.length; dmg++) {
    let frontier = buckets[dmg] ?? [];
    while (frontier.length) {
      const next = [];
      for (const node of frontier) {
        if ((best.get(roomKey(node.r)) ?? Infinity) < dmg) continue;
        for (const dir of DIR_KEYS) {
          const { room: r, ev } = tilt(node.r, dir, fx);
          if (!ev.moved) continue;
          const d2 = dmg + ev.heroDmg;
          const k = roomKey(r);
          if ((best.get(k) ?? Infinity) <= d2) continue;
          best.set(k, d2);
          if (best.size > maxStates) return null;
          const n = { r, dirs: [...node.dirs, dir] };
          if (cleared(r)) {
            if (d2 === dmg) return { len: n.dirs.length, dirs: n.dirs, dmg };
            (buckets[d2] ??= []).push({ ...n, done: true });
            continue;
          }
          if (d2 === dmg) next.push(n);
          else (buckets[d2] ??= []).push(n);
        }
      }
      frontier = next;
    }
    // この傷の数では片づかなかった。次の傷の数に、片づいた形が入っていれば、それが答え
    const done = (buckets[dmg + 1] ?? []).find((n) => n.done);
    if (done) return { len: done.dirs.length, dirs: done.dirs, dmg: dmg + 1 };
  }
  return null;
}

// その形から、傷なしで片づけられる一番少ない手数（届かなければ null）。ヒントと★に使う
export function bestFrom(room, fx = {}, maxDepth = 12) {
  const s = solve(room, { maxDepth, noDamage: true, fx });
  return s ? s.len : null;
}
