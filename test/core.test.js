import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRoom, tilt, ascii, roomKey } from '../src/core/board.js';
import { solve } from '../src/core/solver.js';
import { newGame, doTilt, undo, canUndo, useItem, retryChapter, CHAPTERS } from '../src/core/game.js';
import { ROOMS } from '../src/core/rooms.js';
import { playThrough } from '../src/core/bot.js';

const room = (rows, pieces) => makeRoom({ rows, pieces });
const E7 = Array(7).fill('.......');

test('傾けると全部が奥から順に滑り、後ろから来た方が当てる', () => {
  const r = room(E7, [['hero', 1, 3], ['slime', 4, 3]]);
  const { room: a, ev } = tilt(r, 'right');
  assert.equal(ev.kills.length, 1, '騎士が後ろから当てて倒す');
  assert.equal(a.p.find((q) => q.k === 'hero').x, 6, '倒したら止まらずに滑り続ける');
  const { ev: e2 } = tilt(r, 'left');
  assert.equal(e2.heroDmg, 1, '魔物が後ろから当ててくる');
});

test('最初から隣にいた物は当てない', () => {
  const r = room(E7, [['hero', 5, 3], ['slime', 6, 3]]);
  const { ev } = tilt(r, 'right');
  assert.equal(ev.kills.length + ev.heroDmg, 0);
});

test('鉄の玉は潰して連鎖し、穴を埋める', () => {
  const r = room(['.......', '.......', '.......', '.......', '.......', '.......', 'o......'], [['hero', 6, 6], ['ball', 0, 3], ['slime', 3, 3], ['shell', 5, 3]]);
  const { ev } = tilt(r, 'right');
  assert.equal(ev.chain, 2);
  const { room: b, ev: e2 } = tilt(r, 'down');
  assert.equal(e2.fills.length, 1);
  assert.equal(b.t[6 * 7 + 0], '.');
});

test('かたい虫は騎士では倒れず、いばらで倒れる。苔で止まる', () => {
  const r = room(['.......', '.......', '.......', 'x......', '...m...', '.......', '.......'], [['hero', 6, 3], ['shell', 3, 3], ['slime', 3, 0]]);
  const { ev } = tilt(r, 'left');
  assert.ok(ev.kills.some((k) => k.how === 'thorn'));
  const { room: b } = tilt(r, 'down');
  assert.equal(b.p.find((q) => q.k === 'shell').y, 4, '苔で止まる');
  const { ev: e3 } = tilt(room(E7, [['hero', 0, 0], ['shell', 3, 0]]), 'right');
  assert.equal(e3.kills.length, 0);
});

test('tilt は部屋を書き換えない', () => {
  const r = room(E7, [['hero', 1, 3], ['slime', 4, 3]]);
  const k = roomKey(r);
  tilt(r, 'right');
  assert.equal(roomKey(r), k);
});

test('束の部屋は全部、傷なしで par 手で解ける', () => {
  const all = [...Object.values(ROOMS.intro), ...Object.values(ROOMS.pool).flat(), ...Object.values(ROOMS.boss).flat()];
  assert.ok(all.length >= 5 + 5 * 3 + 5);
  for (const t of all) {
    const s = solve(makeRoom(t), { maxDepth: t.par });
    assert.ok(s, `${t.id} が解けない`);
    assert.equal(s.len, t.par, `${t.id} の最短`);
  }
});

test('戻すと傾ける前に戻り、回数が減る', () => {
  let s = newGame(3);
  const s1 = doTilt(s, 'up').lastEv?.moved ? doTilt(s, 'up') : doTilt(s, 'down');
  assert.ok(canUndo(s1));
  const s2 = undo(s1);
  assert.equal(roomKey(s2.room), roomKey(s.room));
  assert.equal(s2.undos, s.undos - 1);
});

test('杭を置くと柱になる・章の始めからやり直せる', () => {
  let s = newGame(5);
  s = { ...s, items: ['stake'] };
  const r = s.room;
  let spot = null;
  for (let i = 0; i < r.t.length && !spot; i++) if (r.t[i] === '.' && !r.p.some((q) => q.y * r.w + q.x === i)) spot = [i % r.w, Math.floor(i / r.w)];
  const n = useItem(s, 0, spot[0], spot[1]);
  assert.equal(n.room.t[spot[1] * r.w + spot[0]], '#');
  assert.equal(n.items.length, 0);
  const back = retryChapter(n);
  assert.equal(back.ri, 0);
});

test('同じ種なら同じ結果', () => {
  assert.deepEqual(playThrough(7, { kind: 'naive' }), playThrough(7, { kind: 'naive' }));
});

test('お手本のボットは最後の章まで届く', () => {
  for (let seed = 1; seed <= 3; seed++) {
    const r = playThrough(seed, { kind: 'smart' });
    assert.equal(r.done, true, `種 ${seed}`);
    assert.equal(r.segs.length, CHAPTERS.length);
  }
});
