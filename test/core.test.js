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

// 2回目の確かめで見つかった物（詰んだ知らせ・ヒント・保存の部屋）
import { canClear, leastDamage } from '../src/core/solver.js';
import { stuckInfo, fixRooms, tplById, jumpTo } from '../src/core/game.js';
import { KINDS, DIR_KEYS } from '../src/core/board.js';

const inRoom = (id, items = [], charms = []) => { const s = jumpTo(1, 1, 0, { items, charms }); const t = tplById(id); return { ...s, room: makeRoom(t), par: t.par }; };

test('詰んだかは、傷を数えずに形だけで最後まで調べる', () => {
  // 騎士だけが残り、魔物が穴の向こうに無い形
  const r = room(['.......', '.......', '.......', '...#...', '.......', '.......', '.......'], [['hero', 0, 0], ['shell', 3, 2]]);
  assert.equal(canClear(r), false, 'かたい虫は騎士では倒れない（玉もいばらも穴もない）');
  const r2 = room(E7, [['hero', 0, 0], ['slime', 6, 6]]);
  assert.equal(canClear(r2), true);
  const ld = leastDamage(room(E7, [['hero', 3, 3], ['slime', 3, 0]]));
  assert.ok(ld && ld.dirs.length > 0, '傷が一番少ない道が出る');
});

test('入門の部屋は、傷なしで行ける形のどこからでも、傷なしで片づく（わなが無い）', () => {
  for (const ch of [1, 2, 3, 4, 5]) {
    const tpl = ROOMS.intro[ch];
    const seen = new Set([roomKey(makeRoom(tpl))]);
    let fr = [makeRoom(tpl)];
    while (fr.length) {
      const nx = [];
      for (const r of fr) for (const d of DIR_KEYS) {
        const { room: a, ev } = tilt(r, d);
        if (!ev.moved || ev.heroDmg || seen.has(roomKey(a))) continue;
        seen.add(roomKey(a));
        if (!a.p.some((q) => KINDS[q.k].enemy)) continue;
        assert.ok(solve(a, { maxDepth: 14 }), `${tpl.id} にわな`);
        nx.push(a);
      }
      fr = nx;
    }
  }
});

test('束の部屋は、お守りを持っても傷なしで par 手以内に解ける', () => {
  const fxs = [];
  for (let m = 1; m < 8; m++) fxs.push({ feather: !!(m & 1), thornShield: !!(m & 2), gauntlet: !!(m & 4) });
  for (const list of [...Object.values(ROOMS.pool), ...Object.values(ROOMS.boss)]) for (const t of list) {
    for (const fx of fxs) assert.ok(solve(makeRoom(t), { maxDepth: t.par, fx, maxStates: 200000 }), `${t.id} ${JSON.stringify(fx)}`);
  }
});

test('道具を置けばまだ片づく形は「詰んだ」と言わない', () => {
  // 止め所が足りず傾けるだけでは当てられないが、杭を1本立てれば当てられる形
  const r = room(['.......', '.......', '#.....#', '.......', '.......', '....#..', '.......'], [['hero', 6, 4], ['slime', 0, 0]]);
  const s = { ...jumpTo(1, 1, 0, { items: ['stake'] }), room: r };
  assert.equal(stuckInfo({ ...s, items: [] }), 'stuck', '道具なしでは詰み');
  assert.equal(stuckInfo(s), 'item', '杭があれば、まだ片づく');
  assert.equal(stuckInfo(inRoom(ROOMS.intro[1].id)), null, '始めの形は詰んでいない');
});

test('保存の部屋が束に無い時は、その章を始めからにする', () => {
  const s = jumpTo(3, 2, 2, { charms: ['helm'], items: ['stake'] });
  const broken = { ...s, rooms: s.rooms.map((id, i) => (i === 1 ? 'r2-なくなった' : id)) };
  const f = fixRooms(broken);
  assert.equal(f.ch, 2);
  assert.equal(f.ri, 0);
  assert.ok(f.rooms.every((id) => tplById(id)));
  assert.equal(fixRooms(s), s, '部屋があればそのまま');
});
