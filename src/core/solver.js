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

// その形から、傷なしで片づけられる一番少ない手数（届かなければ null）。ヒントと★に使う
export function bestFrom(room, fx = {}, maxDepth = 12) {
  const s = solve(room, { maxDepth, noDamage: true, fx });
  return s ? s.len : null;
}
