// 見せる物の総点検（手順22）。遊ぶ人に見せる物が、その時点で使える物だけか・余分がないかを調べる。
// 問題の一覧を返す。test/audit.test.js が「空であること」を見張る。
import { KINDS, TILES, makeRoom } from './board.js';
import { CHAPTERS, ITEMS, CHARMS } from './game.js';
import { ROOMS } from './rooms.js';

export function auditShown() {
  const out = [];
  CHAPTERS.forEach((c) => {
    if (!c.fresh) out.push(`${c.name}：新しく増える判断が書いていない（手順17）`);
    if (!ROOMS.intro[c.id]) out.push(`${c.name}：入門の部屋がない`);
    if ((ROOMS.pool[c.id] ?? []).length < 3) out.push(`${c.name}：束の部屋が3つ未満`);
    if ((ROOMS.boss[c.id] ?? []).length < 1) out.push(`${c.name}：主の部屋がない`);
    for (const t of ROOMS.boss[c.id] ?? []) if (!t.pieces.some(([k]) => k === c.boss)) out.push(`${t.id}：その章の主がいない`);
  });
  const all = [...Object.values(ROOMS.intro), ...Object.values(ROOMS.pool).flat(), ...Object.values(ROOMS.boss).flat()];
  for (const t of all) {
    const r = makeRoom(t);
    for (const c of r.t) if (!TILES[c]) out.push(`${t.id}：知らない床 ${c}`);
    for (const q of r.p) if (!KINDS[q.k]) out.push(`${t.id}：知らない駒 ${q.k}`);
    if (r.p.filter((q) => q.k === 'hero').length !== 1) out.push(`${t.id}：騎士が1人でない`);
    // まだ出ていない物（その章より後で出る魔物・床）を見せない
    const firstCh = { shell: 2, ball: 2, urchin: 3, ghost: 4, statue: 4, m: 3, x: 3, '^': 5, '>': 5, v: 5, '<': 5 };
    for (const q of r.p) if ((firstCh[q.k] ?? 1) > t.ch && !KINDS[q.k].boss) out.push(`${t.id}：${KINDS[q.k].name} は ${firstCh[q.k]}章から`);
    for (const c of new Set(r.t)) if ((firstCh[c] ?? 1) > t.ch) out.push(`${t.id}：${TILES[c].name} は ${firstCh[c]}章から`);
  }
  for (const [k, it] of Object.entries(ITEMS)) if (!CHAPTERS.some((c) => c.id >= it.ch)) out.push(`${it.name}：どの章でも出ない`);
  if (Object.keys(CHARMS).length < 4) out.push('お守りが少なく、3つから選べない');
  return out;
}
