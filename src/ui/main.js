// 画面の入口。心臓部（core）の関数を呼び、描く。押した時の処理と描く処理を分ける。
import * as G from '../core/game.js';
import { KINDS, enemiesLeft, tilt, DIR_KEYS, roomKey } from '../core/board.js';
import { solve, leastDamage } from '../core/solver.js';
import { VERSION } from '../version.js';
import { TEST, SCENE, SCENES, scene, now, loop } from './test.js';
import { load, save, wipe, loadSettings, saveSettings, loadRecords, saveRecords, addCount, setMax, exportText, importText } from './store.js';
import { wake, play, setAudio } from './audio.js';
import { openDialog, closeDialog, dialogOpen } from './dialog.js';
import { openGlossary } from './glossary.js';
import { num, time } from './format.js';
import { startPlaylog, exportPlaylog, note, trimPlaylog } from './playlog.js';
import { boardSvg, showGhost, showMarks, animate, cellAt } from './boardview.js';
import { THEMES, pieceIcon, tileIcon, itemIcon, heartSvg, starSvg, undoSvg, arrowSvg } from './art.js';
import { ITEM_TEXT, CHARM_TEXT, FRESH_ICONS } from './glossary-data.js';

let s = G.fixRooms(load()) ?? G.newGame(Date.now() % 100000);
let rec = loadRecords();
const settings = loadSettings();
setAudio(settings);
let lapStart = now();
let busy = false; // 動いている間
let queued = null;
let mode = null; // { item: 番号 } 道具を置く所を選んでいる
let hover = null;
let hintDir = null;
let hintNote = ''; // ヒントの向きの横に出す言葉（傷を受ける道など）
let previews = null; // 4方向の先の形
let showTitle = !TEST;
const DIR_NAME = { up: '上', right: '右', down: '下', left: '左' };

// ---- 確かめの場面（?test=名前）。tools/shots.mjs が全部を4つの大きさで撮る ----
scene('start', '1章の入門の部屋', () => { s = G.newGame(1); });
scene('title', '題名の窓', () => { s = G.newGame(1); return () => titleDialog(); });
scene('chapter', '章の始めの窓（2章）', () => { s = G.jumpTo(2, 2, 0, { charms: ['helm'] }); return () => chapterDialog(); });
for (const ch of [2, 3, 4, 5]) scene(`ch${ch}`, `${ch}章の束の部屋`, () => { s = G.jumpTo(ch, ch, 2, { charms: ['helm', 'feather', 'map', 'gauntlet'].slice(0, ch - 1), items: ['stake', 'iron', 'herb'].slice(0, ch - 1) }); });
for (const ch of [1, 3, 5]) scene(`boss${ch}`, `${ch}章の主の部屋`, () => { s = G.jumpTo(ch + 10, ch, 4, { charms: ['thornShield', 'hourglass', 'helm', 'map'].slice(0, ch - 1), items: ['shovel', 'mossball', 'iron'] }); });
scene('preview', '矢印に指を乗せた（先の形）', () => { s = G.newGame(1); return () => setHover('right'); });
scene('item', '道具を置く所を選んでいる', () => { s = G.jumpTo(3, 2, 1, { items: ['iron', 'stake', 'herb'] }); return () => selectItem(0); });
scene('hint', 'ヒントを出した', () => { s = G.jumpTo(4, 3, 1); return () => doHint(); });
scene('pick', '道具を選ぶ窓', () => { s = { ...G.jumpTo(5, 1, 1, { items: ['stake'] }), phase: 'pick', offer: ['stake', 'shovel', 'herb'], lastStars: 3 }; return () => pickDialog(); });
scene('pickfull', '道具を選ぶ窓（袋がいっぱい）', () => { s = { ...G.jumpTo(5, 3, 2, { items: ['stake', 'iron', 'herb'], charms: ['map'] }), phase: 'pick', offer: ['iron', 'mossball', 'shovel', 'stake'], lastStars: 2 }; return () => pickDialog(); });
scene('charm', 'お守りを選ぶ窓', () => { s = { ...G.jumpTo(6, 1, 4), phase: 'charm', offer: ['helm', 'feather', 'gauntlet'], lastStars: 3 }; return () => charmDialog(); });
scene('lost', 'ハートが尽きた窓', () => { s = { ...G.jumpTo(7, 2, 2), hearts: 0, phase: 'lost' }; s = { ...s, hist: [{ room: s.room, hearts: 1, items: s.items, tilts: 0 }] }; return () => lostDialog(); });
scene('done', 'クリアの窓', () => { s = { ...G.jumpTo(8, 5, 4, { charms: ['helm', 'feather', 'gauntlet', 'map'] }), phase: 'done', done: true, starSum: 66, stats: { kills: 112, rooms: 25, bestChain: 4, retries: 1 } }; rec.playSec = 2710; return () => doneDialog(); });
scene('long', '一番長くなる記録（はみ出しの確かめ）', () => {
  s = { ...G.jumpTo(9, 5, 3, { charms: Object.keys(G.CHARMS), items: ['mossball', 'mossball', 'mossball'] }), starSum: 75, tilts: 999 };
  rec = { counts: { clears: 9999, kills: 99999, rooms: 99999 }, max: { chain: 9, stars: 75 }, playSec: 359999, laps: [4999, 4999, 4999, 4999, 4999] };
});
scene('stuck', 'もう片づかない形の窓', () => {
  // 2章の入門から、詰む形になる押し方を探して進める
  let fr = [G.jumpTo(12, 2, 0)];
  for (let d = 0; d < 5 && fr.length; d++) {
    const nx = [];
    for (const x of fr) for (const k of DIR_KEYS) { const n = G.doTilt(x, k); if (n.lastEv?.moved && n.phase === 'play') { if (G.stuckInfo(n) === 'stuck') { s = n; return () => stuckDialog(); } nx.push(n); } }
    fr = nx.slice(0, 200);
  }
  s = G.jumpTo(12, 2, 0);
  return () => stuckDialog();
});
scene('help', '遊び方と用語集', () => () => openGlossary('tilt'));
scene('settings', '設定', () => () => openSettings());

// 詰んだか（G.stuckSteps）。行ける形が何万もある部屋では 1 秒ほどかかるので、12ms ずつ進めて画面を止めない。
// 形・袋・お守りが同じなら前の答えを使う。stuckNow は分かっている答えだけを返す（調べている間は null）
let stuckMemo = { key: '', v: null };
let stuckJob = null;
let stuckTold = false; // 「道具なら片づく」を言ったか（片づく形に戻ったら、また言う）
const stuckKey = () => `${roomKey(s.room)}|${s.items.join(',')}|${s.charms.join(',')}`;
const stuckNow = () => (s.phase === 'play' && stuckMemo.key === stuckKey() ? stuckMemo.v : null);
function checkStuck(onDone) {
  if (s.phase !== 'play') return;
  const key = stuckKey();
  if (stuckMemo.key === key) { onDone?.(stuckMemo.v); return; }
  if (stuckJob?.key === key) { if (onDone) stuckJob.onDone = onDone; return; }
  const job = { key, it: G.stuckSteps(s), onDone };
  stuckJob = job;
  const step = () => {
    if (stuckJob !== job) return; // 形が変わった
    const t0 = performance.now();
    let r;
    do { r = job.it.next(); } while (!r.done && performance.now() - t0 < 12);
    if (!r.done) { setTimeout(step, 0); return; }
    stuckJob = null;
    stuckMemo = { key, v: r.value };
    if (!r.value) stuckTold = false;
    if (s.phase !== 'play' || stuckKey() !== key) return;
    renderPanels();
    job.onDone?.(r.value);
  };
  step();
}

// ---- 描く ----
const $game = document.getElementById('game');

function layout() {
  $game.innerHTML = `
    <section class="side side-l panel frame">
      <div class="ch-info"><div class="ch-no"></div><div class="ch-title"></div><div class="rooms"></div><div class="goal"></div></div>
      <div class="blk"><h3>ハート</h3><div class="hearts"></div></div>
      <div class="undo-row"><button class="btn undo" data-act="undo" title="1手前に戻る（Z）"></button><button class="btn retry" data-act="retry" title="章の始めからやり直す（2回押す）">章の始めから</button></div>
      <div class="blk"><h3>道具 <small>押して、置くマスを押す</small></h3><div class="bag"></div></div>
      <div class="blk"><h3>お守り</h3><div class="charms"></div></div>
    </section>
    <section class="stage">
      <div class="box-wrap">
        ${DIR_KEYS.map((d) => `<button class="tilt tilt-${d}" data-act="tilt:${d}" data-dir="${d}" aria-label="${DIR_NAME[d]}へ傾ける">${arrowSvg(d, 44)}</button>`).join('')}
        <div class="box3d" id="box"></div>
        <div class="toast" id="toast"></div>
      </div>
    </section>
    <section class="side side-r panel frame">
      <h3>傾けると <small>指を乗せると盤に薄く出る</small></h3>
      <div class="minis">${DIR_KEYS.map((d) => `<button class="mini mini-${d}" data-act="tilt:${d}" data-dir="${d}"><span class="mini-arrow">${arrowSvg(d, 22)}</span><span class="mini-board"></span><span class="mini-note"></span></button>`).join('')}</div>
      <div class="hint-row"><button class="btn hint" data-act="hint" title="次の1手を見る（H）">ヒント</button><span class="hint-note"></span></div>
      <dl class="recs"></dl>
    </section>`;
}

function renderPanels() {
  const c = G.chapter(s);
  const th = THEMES[s.ch];
  document.body.dataset.ch = s.ch;
  document.body.dataset.screen = s.phase === 'play' ? (G.isBossRoom(s) ? 'boss' : 'room') : s.phase;
  const t = G.nextTask(s);
  const st = stuckNow();
  if (st === 'stuck') { t.text = 'もう片づかない：戻すか、章の始めから'; t.left = 0; }
  else if (st === 'item') { t.text = '傾けるだけでは片づかない：道具を置く'; t.left = 0; }
  document.getElementById('now').innerHTML = `<b>今やること</b><span>${t.text}</span>${t.left > 0 ? `<span class="left">${[...s.room.p.filter((q) => KINDS[q.k].enemy)].slice(0, 6).map((q) => pieceIcon(q.k, 26)).join('')}<em>あと ${t.left}</em></span>` : ''}`;
  $game.querySelector('.ch-no').textContent = `${s.ch}章`;
  $game.querySelector('.ch-title').textContent = th.name;
  $game.querySelector('.rooms').innerHTML = s.rooms.map((_, i) => `<span class="rm ${i < s.ri ? 'done' : i === s.ri ? 'now' : ''} ${i === s.rooms.length - 1 ? 'boss' : ''}">${i === s.rooms.length - 1 ? '主' : i + 1}</span>`).join('');
  $game.querySelector('.goal').innerHTML = s.phase === 'play' ? `<b>${s.tilts}手</b><span>${starSvg(true, 14)}3は傷なし ${s.par}手まで</span>` : '';
  const maxH = G.maxHeartsOf(s.charms);
  $game.querySelector('.hearts').innerHTML = Array.from({ length: maxH }, (_, i) => heartSvg(i < s.hearts, 30)).join('');
  const u = $game.querySelector('.undo');
  u.innerHTML = `${undoSvg(22)}<span>戻す</span><b>${s.undos}</b>`;
  u.disabled = !G.canUndo(s);
  u.title = G.canUndo(s) ? '1手前に戻る（Z）' : s.undos <= 0 ? 'この章の戻すは使い切った' : 'まだ傾けていない';
  $game.querySelector('.bag').innerHTML = Array.from({ length: G.BAG_MAX }, (_, i) => {
    const k = s.items[i];
    if (!k) return '<span class="slot empty"></span>';
    const it = G.ITEMS[k];
    const ok = s.phase === 'play' && (it.place || G.canPlace(s, i));
    return `<button class="slot ${mode?.item === i ? 'on' : ''}" data-act="item:${i}" ${ok ? '' : 'disabled'} title="${it.name}：${ITEM_TEXT[k]}${ok ? '' : k === 'herb' ? '（ハートは満タン）' : ''}">${itemIcon(k, 40)}<span>${it.name}</span><kbd>${i + 1}</kbd></button>`;
  }).join('');
  $game.querySelector('.charms').innerHTML = s.charms.length ? s.charms.map((c2) => `<span class="charm" title="${G.CHARMS[c2].name}：${CHARM_TEXT[c2]}">${itemIcon(c2, 34)}<span>${G.CHARMS[c2].name}</span></span>`).join('') : '<span class="none">主を倒すと選べる</span>';
  const hint = $game.querySelector('.hint');
  hint.disabled = s.phase !== 'play' || busy;
  $game.querySelector('.hint-note').innerHTML = hintDir ? `${arrowSvg(hintDir, 22)}<span>${DIR_NAME[hintDir]}へ${hintNote}</span>` : G.hintedHere(s) ? '<span>この部屋は★1</span>' : '<span>見ると★1</span>';
  const ttl = Object.values(rec.counts).length ? rec : rec;
  $game.querySelector('.recs').innerHTML = `
    <dt>この通しの★</dt><dd>${starSvg(true, 16)} ${num(s.starSum)}</dd>
    <dt>一番の連鎖</dt><dd>${num(Math.max(rec.max.chain ?? 0, s.stats.bestChain))}連</dd>
    <dt>倒した魔物</dt><dd>${num(ttl.counts.kills ?? 0)}</dd>
    <dt>クリアの回数</dt><dd>${num(ttl.counts.clears ?? 0)}</dd>
    <dt>遊んだ時間</dt><dd id="playtime">${time(rec.playSec)}</dd>`;
  for (const b of $game.querySelectorAll('.tilt')) b.disabled = s.phase !== 'play';
}

function renderBoard() {
  const box = document.getElementById('box');
  box.innerHTML = boardSvg(s.room, s.ch);
  box.dataset.size = s.room.w;
  const svg = box.querySelector('svg');
  if (mode) showMarks(svg, placeCells(mode.item), '#7ec8ff', mode.cur);
  else if (hintDir) showMarks(svg, [], '#ffd54a');
  if (hover && previews?.[hover]) showGhost(svg, s.room, previews[hover]);
}

function renderMinis() {
  previews = {};
  for (const d of DIR_KEYS) previews[d] = s.phase === 'play' ? tilt(s.room, d, G.fxOf(s)) : null;
  for (const d of DIR_KEYS) {
    const el = $game.querySelector(`.mini-${d}`);
    const p = previews[d];
    el.classList.toggle('hint-on', hintDir === d);
    el.disabled = s.phase !== 'play';
    if (!p) { el.querySelector('.mini-board').innerHTML = ''; el.querySelector('.mini-note').innerHTML = ''; el.classList.remove('danger', 'good', 'hint-on'); continue; }
    el.querySelector('.mini-board').innerHTML = boardSvg(p.room, s.ch, { mini: true });
    const ev = p.ev;
    const left = enemiesLeft(p.room);
    el.querySelector('.mini-note').innerHTML = !ev.moved ? '<span class="still">動かない</span>'
      : `${ev.kills.length ? `<span class="kill">${pieceIcon(ev.kills[0].k, 18)}×${ev.kills.length}</span>` : ''}${ev.heroDmg ? `<span class="hurt">${heartSvg(true, 16)}−${ev.heroDmg}</span>` : ''}${left === 0 ? '<span class="clear">片づく</span>' : ''}`;
    el.classList.toggle('danger', ev.heroDmg > 0);
    el.classList.toggle('good', ev.kills.length > 0 && !ev.heroDmg);
  }
}

function render() {
  renderPanels();
  renderBoard();
  renderMinis();
  checkStuck();
}

// ---- 押した時 ----
function persist() {
  if (TEST) return;
  if (save(s) && saveRecords(rec)) return;
  // ブラウザの保存がいっぱい：操作の記録を短くしてから、もう一度
  trimPlaylog();
  if (save(s) && saveRecords(rec)) return;
  if (!persist.told) { persist.told = true; toast('<b>保存できなかった</b><small>ブラウザの保存がいっぱい。設定の「書き出す」で写しを取っておく</small>', 4000, 'warn'); }
}

function setHover(d) {
  hover = d;
  const svg = document.querySelector('#box svg');
  if (svg) showGhost(svg, s.room, d && previews?.[d] && !busy ? previews[d] : null);
  for (const b of $game.querySelectorAll('[data-dir]')) b.classList.toggle('hov', b.dataset.dir === d);
}

function boxTilt(d) {
  const box = document.getElementById('box');
  box.dataset.tilt = d;
  setTimeout(() => { if (box.dataset.tilt === d) delete box.dataset.tilt; }, 260);
}

function toast(html, ms = 1100, cls = '') {
  const t = document.getElementById('toast');
  t.className = `toast show ${cls}`;
  t.innerHTML = html;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => { t.className = 'toast'; }, ms);
}

function doTilt(d) {
  if (dialogOpen()) return;
  if (busy) { queued = d; return; }
  if (s.phase !== 'play') { play('no'); return; }
  if (mode) cancelMode();
  const before = s;
  const n = G.doTilt(s, d);
  const ev = n.lastEv;
  if (!ev?.moved) { play('no'); boxTilt(d); return; }
  busy = true;
  hintDir = null;
  setHover(null);
  s = n;
  boxTilt(d);
  play('slide');
  addCount(rec, 'tilts');
  note('傾ける', d);
  const svg = document.querySelector('#box svg');
  animate(svg, before.room, s.room, ev, s.ch, {
    onHit: (dmg) => play(dmg ? 'hit' : 'thud'),
    onKill: (i) => play(i >= 2 ? `chain${Math.min(i, 5)}` : 'pop'),
    onHurt: () => { play('hurt'); const f = document.getElementById('flash'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); },
    onFall: (w) => play(w === 'hero' ? 'fall' : 'fill'),
    onDone: () => afterTilt(before, ev),
  });
}

function afterTilt(before, ev) {
  busy = false;
  addCount(rec, 'kills', ev.kills.length);
  setMax(rec, 'chain', ev.chain);
  if (ev.chain >= 2) toast(`<b>${ev.chain}連！</b>`, 900, 'chain');
  persist();
  render();
  // 矢印に指を乗せたままなら、次の先の形をすぐ出す
  const still = document.querySelector('[data-dir]:hover')?.dataset.dir;
  if (still && s.phase === 'play') setHover(still);
  if (s.phase === 'lost') { play('lost'); setTimeout(lostDialog, 350); return; }
  checkStuck((v) => {
    if (v === 'stuck') { queued = null; if (!busy && !dialogOpen()) { play('lost'); setTimeout(stuckDialog, 300); } }
    else if (v === 'item' && !stuckTold) { stuckTold = true; toast('<b>傾けるだけでは、もう片づかない</b><small>袋の道具を置けば、まだ片づく</small>', 2600, 'warn'); }
  });
  if (s.phase !== 'play') roomDone(before);
  else if (queued) { const q = queued; queued = null; doTilt(q); }
  queued = null;
}

function roomDone(before) {
  play('clear');
  addCount(rec, 'rooms');
  const st = s.lastStars ?? 1;
  const why = G.hintedHere(s) ? '・ヒントを見た → ★1' : (s.roomDmg ?? 0) > 0 ? `・傷 ${s.roomDmg} → ★2まで` : '';
  toast(`<b>片づいた！</b><span class="stars">${[1, 2, 3].map((i) => starSvg(i <= st, 30)).join('')}</span><small>${s.tilts}手（傷なしの一番少ない手 ${s.par}）${why}</small>`, 1600, 'clear');
  if (s.phase === 'done') {
    addCount(rec, 'clears');
    setMax(rec, 'stars', s.starSum);
    rec.laps.push(Math.round((now() - lapStart) / 1000));
    persist();
    setTimeout(doneDialog, 1200);
  } else if (s.phase === 'charm') {
    rec.laps.push(Math.round((now() - lapStart) / 1000));
    lapStart = now();
    persist();
    setTimeout(charmDialog, 1200);
  } else setTimeout(pickDialog, 1100);
}

function bossNotice() {
  const b = G.bossOf(s);
  if (!G.isBossRoom(s) || !b) return;
  play('boss');
  toast(`${pieceIcon(b.k, 84)}<b>主の部屋：${KINDS[b.k].name}</b><small>体力 ${b.hp}。当てられるとハート−${KINDS[b.k].hit}</small>`, 2000, 'boss');
}

function doUndo() {
  if (busy || !G.canUndo(s)) { play('no'); return; }
  closeDialog('undo');
  s = G.undo(s);
  hintDir = null;
  stuckTold = false;
  play('undo');
  persist();
  render();
}

function doHint() {
  if (busy || s.phase !== 'play') return;
  const fx = G.fxOf(s);
  let sol = solve(s.room, { maxDepth: 24, fx, maxStates: 400000 });
  hintNote = '';
  if (!sol) {
    // 傷なしでは片づかない時は、傷が一番少ない道を見せる（困っている時ほどヒントが要る）
    sol = leastDamage(s.room, fx);
    if (sol?.dirs.length) hintNote = `（傷 ${sol.dmg} を受ける道）`;
  }
  if (sol?.dirs.length) { s = G.markHint(s); hintDir = sol.dirs[0]; play('click'); }
  else {
    hintDir = null;
    const st = stuckNow() ?? G.stuckInfo(s);
    toast(st === 'item' ? '<b>傾けるだけでは、もう片づかない</b><small>袋の道具を置けば、まだ片づく</small>' : '<b>この形からは、もう片づかない</b><small>戻すか、章の始めから</small>', 2400, 'warn');
    play('no');
  }
  persist();
  render();
}

function placeCells(i) {
  const out = [];
  for (let y = 0; y < s.room.h; y++) for (let x = 0; x < s.room.w; x++) if (G.canPlace(s, i, x, y)) out.push([x, y]);
  return out;
}

function selectItem(i) {
  if (busy || s.phase !== 'play' || !s.items[i]) return;
  const it = G.ITEMS[s.items[i]];
  if (!it.place) {
    if (!G.canPlace(s, i)) { play('no'); toast('<b>ハートは満タン</b>', 900); return; }
    s = G.useItem(s, i);
    play('heal');
    note('道具', s.items[i] ?? 'herb');
    persist();
    render();
    return;
  }
  if (mode?.item === i) { cancelMode(); return; }
  mode = { item: i, cur: placeCells(i)[0] ?? [0, 0] };
  play('click');
  render();
  toast(`<b>${it.name}</b><small>光ったマスを押す（矢印と Enter でも。右クリックか Esc でやめる）</small>`, 1800);
}

function cancelMode() { mode = null; render(); }

function placeAt(x, y) {
  if (!mode) return;
  const i = mode.item;
  if (!G.canPlace(s, i, x, y)) { play('no'); return; }
  note('道具', s.items[i]);
  s = G.useItem(s, i, x, y);
  mode = null;
  play('place');
  persist();
  render();
}

// ---- 窓 ----
// 今の段階の窓を開く（読み込み直した後・題名を閉じた後も、ここを通す）
function phaseDialog() {
  if (s.phase === 'pick') pickDialog();
  else if (s.phase === 'charm') charmDialog();
  else if (s.phase === 'lost') lostDialog();
  else if (s.phase === 'done') doneDialog();
}

function titleDialog() {
  const has = load();
  openDialog({
    title: 'かたむけ箱の騎士',
    size: 'l',
    body: (el) => {
      el.classList.add('title-body');
      el.innerHTML = `<div class="title-art">${pieceIcon('ghost', 70)}${pieceIcon('slime', 84)}${pieceIcon('hero', 110)}${pieceIcon('ball', 84)}${pieceIcon('urchin', 70)}</div>
        <h1 class="title-logo">Tiltbox Knight</h1>
        <div class="title-rules">
          <div>${arrowSvg('right', 40)}<p><b>箱を傾ける</b>全部が一緒に滑る</p></div>
          <div>${pieceIcon('hero', 40)}${arrowSvg('right', 22)}${pieceIcon('slime', 40)}<p><b>後ろから当てた方が勝つ</b>倒すと止まらず進む</p></div>
          <div>${pieceIcon('ball', 40)}${tileIcon('o', 40)}<p><b>玉で潰す・穴へ落とす</b>魔物を全部倒すと次へ</p></div>
        </div>`;
    },
    buttons: [
      ...(has && !has.done ? [{ label: 'つづける', main: true, act: 'continue' }] : []),
      { label: has && !has.done ? 'はじめから' : 'はじめる', main: !(has && !has.done), act: 'new', close: !(has && !has.done), onClick: (el) => {
        // 途中の通しを消すので、2回押す（設定の「消して始める」・左の「章の始めから」と同じ）
        if (has && !has.done && performance.now() - (el._armed ?? -1e9) > 3000) { el._armed = performance.now(); el.textContent = `もう一度押すと、今の通し（${has.ch}章）が消える`; setTimeout(() => { if (el.isConnected) el.textContent = 'はじめから'; }, 3000); return; }
        if (has) { s = G.newGame(Date.now() % 100000); lapStart = now(); persist(); render(); }
        if (has && !has.done) closeDialog('new');
      } },
    ],
    onClose: (why) => { if (why === 'new' || (s.phase === 'play' && s.ri === 0 && s.tilts === 0 && s.ch === 1)) setTimeout(chapterDialog, 50); else setTimeout(phaseDialog, 50); },
  });
}

function chapterDialog() {
  const c = G.chapter(s);
  const icons = FRESH_ICONS[s.ch];
  openDialog({
    title: `${s.ch}章 ${c.name}`,
    size: 'm',
    body: (el) => {
      el.classList.add('ch-body');
      el.innerHTML = `<p class="ch-lead">この章で増える物</p><div class="fresh">${icons.map(([ic, name, line]) => `<div class="fr">${ic()}<b>${name}</b><span>${line}</span></div>`).join('')}</div>
        <p class="ch-sub">部屋は5つ（最後は主）。ハート ${G.maxHeartsOf(s.charms)}・戻す ${s.undos} 回で始まる</p>`;
    },
    buttons: [{ label: 'はじめる', main: true, act: 'start' }],
  });
}

function pickDialog() {
  let chosen = null;
  const full = s.items.length >= G.BAG_MAX;
  const body = (el) => {
    el.classList.add('pick-body');
    const draw = () => {
      el.innerHTML = `<p class="pick-lead">${full ? '袋がいっぱい：取る道具を選んでから、入れ替える道具を押す' : '次の部屋へ持っていく道具を1つ選ぶ'}</p>
        <div class="cards">${s.offer.map((k, i) => `<button class="card ${chosen === i ? 'on' : ''}" data-act="pick:${i}">${itemIcon(k, 72)}<b>${G.ITEMS[k].name}</b><span>${ITEM_TEXT[k]}</span></button>`).join('')}</div>
        ${full ? `<div class="swap"><span>入れ替える：</span>${s.items.map((k, i) => `<button class="slot" data-act="drop:${i}" ${chosen == null ? 'disabled' : ''}>${itemIcon(k, 34)}<span>${G.ITEMS[k].name}</span></button>`).join('')}</div>` : ''}`;
    };
    draw();
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]');
      if (!b || b.disabled) return;
      const [a, v] = b.dataset.act.split(':');
      if (a === 'pick') {
        if (!full) { finish(Number(v), null); return; }
        chosen = Number(v); play('click'); draw();
      } else if (a === 'drop') finish(chosen, Number(v));
    });
  };
  const finish = (i, drop) => {
    s = G.pickItem(s, i, drop);
    play('ok');
    persist();
    closeDialog('picked');
    render();
    bossNotice();
  };
  openDialog({
    title: '道具を選ぶ',
    size: 'm',
    body,
    buttons: [{ label: '取らない', act: 'skip', onClick: () => { s = G.pickItem(s, null); persist(); render(); bossNotice(); } }],
    onClose: (why) => { if (s.phase === 'pick' && why !== 'skip' && why !== 'picked') setTimeout(pickDialog, 30); },
  });
}

function charmDialog() {
  openDialog({
    title: `${G.chapter(s).name}の主を倒した！`,
    size: 'm',
    body: (el) => {
      el.classList.add('pick-body');
      el.innerHTML = `<p class="pick-lead">お守りを1つ選ぶ（ずっと効く）</p><div class="cards">${s.offer.map((k, i) => `<button class="card" data-act="charm:${i}">${itemIcon(k, 72)}<b>${G.CHARMS[k].name}</b><span>${CHARM_TEXT[k]}</span></button>`).join('')}</div>`;
      el.addEventListener('click', (e) => {
        const b = e.target.closest('[data-act^="charm:"]');
        if (!b) return;
        s = G.pickCharm(s, Number(b.dataset.act.slice(6)));
        play('chapter');
        persist();
        closeDialog('picked');
        render();
        setTimeout(chapterDialog, 60);
      });
    },
    onClose: (why) => { if (s.phase === 'charm' && why !== 'picked') setTimeout(charmDialog, 30); },
  });
}

function lostDialog() {
  const can = G.canUndo(s);
  openDialog({
    title: 'ハートが尽きた',
    size: 's',
    body: `<div class="lost">${heartSvg(false, 48)}<p>${can ? `戻すと、1手前から続けられる（残り ${s.undos} 回）。` : '戻すが残っていない。'}<br>章の始めからやり直すと、部屋は同じ。</p></div>`,
    buttons: [
      ...(can ? [{ label: '戻す', main: true, act: 'undo', onClick: () => { s = G.undo(s); play('undo'); persist(); render(); } }] : []),
      { label: '章の始めから', main: !can, act: 'retry', onClick: () => { s = G.retryChapter(s); play('ok'); persist(); render(); } },
    ],
    onClose: (why) => { if (s.phase === 'lost' && why !== 'undo' && why !== 'retry') setTimeout(lostDialog, 30); },
  });
}

function stuckDialog() {
  const can = G.canUndo(s);
  openDialog({
    title: 'もう片づかない形',
    size: 's',
    body: `<div class="lost">${undoSvg(48)}<p>この形からは、魔物を全部は倒せない。<br>${can ? `戻すと1手前から（残り ${s.undos} 回）。` : ''}章の始めからやり直すと、部屋は同じ。</p></div>`,
    buttons: [
      ...(can ? [{ label: '戻す', main: true, act: 'undo', onClick: () => { s = G.undo(s); play('undo'); persist(); render(); } }] : []),
      { label: '章の始めから', main: !can, act: 'retry', onClick: () => { s = G.retryChapter(s); play('ok'); persist(); render(); } },
    ],
  });
}

function doneDialog() {
  openDialog({
    title: 'クリア！ 王の宝箱を開けた',
    size: 'm',
    body: (el) => {
      el.classList.add('done-body');
      el.innerHTML = `<div class="done-art">${pieceIcon('hero', 96)}${pieceIcon('boxking', 96)}</div>
        <dl class="done-recs"><dt>★</dt><dd>${starSvg(true, 20)} ${num(s.starSum)}</dd><dt>倒した魔物</dt><dd>${num(s.stats.kills)}</dd><dt>一番の連鎖</dt><dd>${num(s.stats.bestChain)}連</dd><dt>遊んだ時間</dt><dd>${time(rec.playSec)}</dd></dl>
        <div class="charms">${s.charms.map((c) => itemIcon(c, 40)).join('')}</div>`;
    },
    buttons: [{ label: 'もう一度', main: true, act: 'again', onClick: () => { s = G.newGame(Date.now() % 100000); lapStart = now(); persist(); render(); setTimeout(chapterDialog, 60); } }],
    onClose: (why) => { if (s.phase === 'done' && why !== 'again') setTimeout(doneDialog, 30); },
  });
}

function openSettings() {
  openDialog({
    title: '設定',
    size: 'm',
    body: (el) => {
      el.innerHTML = `
        <label class="row"><span>音量</span><input type="range" min="0" max="1" step="0.05" value="${settings.volume}" data-act="volume"></label>
        <label class="row"><span>音を切る</span><input type="checkbox" ${settings.mute ? 'checked' : ''} data-act="mute"></label>
        <div class="row"><span>章の始めから</span><button class="btn retry-set" data-act="retry-set">やり直す</button></div>
        <div class="row"><span>保存</span><button class="btn" data-act="export">書き出す</button><button class="btn" data-act="import">読み込む</button></div>
        <textarea class="io" rows="3" placeholder="書き出した文字列"></textarea>
        <div class="row"><span>操作の記録</span><button class="btn" data-act="playlog">書き出す</button></div>
        <div class="row"><span>はじめから</span><button class="btn btn-warn" data-act="reset">消して始める</button></div>
        <p class="ver">版 ${VERSION}</p>`;
      const io = el.querySelector('.io');
      el.querySelector('[data-act=volume]').addEventListener('input', (e) => { settings.volume = Number(e.target.value); setAudio(settings); saveSettings(settings); });
      el.querySelector('[data-act=mute]').addEventListener('change', (e) => { settings.mute = e.target.checked; setAudio(settings); saveSettings(settings); });
      const rs = el.querySelector('[data-act=retry-set]');
      rs.addEventListener('click', () => {
        if (s.phase === 'done') return;
        if (performance.now() - (rs._armed ?? -1e9) > 3000) { rs._armed = performance.now(); rs.textContent = 'もう一度押す'; setTimeout(() => { if (rs.isConnected) rs.textContent = 'やり直す'; }, 3000); return; }
        s = G.retryChapter(s); mode = null; hintDir = null; play('ok'); persist(); render(); closeDialog('retry');
      });
      el.querySelector('[data-act=export]').addEventListener('click', () => { io.value = exportText(s); io.select(); });
      el.querySelector('[data-act=import]').addEventListener('click', () => {
        try { s = G.fixRooms(importText(io.value)); mode = null; hintDir = null; persist(); render(); closeDialog('import'); setTimeout(phaseDialog, 50); } catch { io.value = ''; io.placeholder = 'このゲームの書き出しではありません'; }
      });
      el.querySelector('[data-act=playlog]').addEventListener('click', exportPlaylog);
      const reset = el.querySelector('[data-act=reset]');
      let armed = -1e9;
      reset.addEventListener('click', () => {
        if (performance.now() - armed > 3000) { armed = performance.now(); reset.textContent = 'もう一度押すと消える'; return; }
        wipe(); s = G.newGame(Date.now() % 100000); persist(); render(); closeDialog('reset'); setTimeout(chapterDialog, 60);
      });
    },
  });
}

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  wake();
  const a = el.dataset.act;
  if (a.startsWith('tilt:')) doTilt(a.slice(5));
  else if (a.startsWith('item:')) selectItem(Number(a.slice(5)));
  else if (a === 'undo') doUndo();
  else if (a === 'retry') {
    if (busy || s.phase === 'done') return;
    if (performance.now() - (el._armed ?? -1e9) > 3000) { el._armed = performance.now(); el.textContent = 'もう一度押す'; setTimeout(() => { if (el.isConnected) el.textContent = '章の始めから'; }, 3000); return; }
    el._armed = -1e9; el.textContent = '章の始めから'; closeDialog('retry'); s = G.retryChapter(s); mode = null; hintDir = null; play('ok'); persist(); render();
  }
  else if (a === 'hint') doHint();
  else if (a === 'help') { play('click'); openGlossary(); }
  else if (a === 'settings') { play('click'); openSettings(); }
});
document.addEventListener('pointerover', (e) => {
  const d = e.target.closest?.('[data-dir]')?.dataset.dir ?? null;
  if (d !== hover && !mode) setHover(d);
});
document.addEventListener('pointerdown', (e) => {
  const svg = e.target.closest?.('#box svg');
  if (!svg || !mode || busy) return;
  if (e.button === 2) { cancelMode(); return; }
  const c = cellAt(svg, s.room, e);
  if (c) placeAt(c[0], c[1]);
});
document.addEventListener('contextmenu', (e) => { if (e.target.closest?.('#box') || mode) { e.preventDefault(); if (mode) cancelMode(); } });

const KEYS = { ArrowUp: 'up', ArrowRight: 'right', ArrowDown: 'down', ArrowLeft: 'left', w: 'up', d: 'right', s: 'down', a: 'left', W: 'up', D: 'right', S: 'down', A: 'left' };
document.addEventListener('keydown', (e) => {
  if (e.target.closest?.('input, textarea')) return;
  wake();
  if (dialogOpen()) {
    if (e.key === 'Enter') { const m = document.querySelector('.dlg-foot .btn-main'); if (m) { e.preventDefault(); m.click(); } }
    return;
  }
  if (mode && KEYS[e.key]) {
    e.preventDefault();
    const [dx, dy] = { up: [0, -1], right: [1, 0], down: [0, 1], left: [-1, 0] }[KEYS[e.key]];
    mode.cur = [Math.max(0, Math.min(s.room.w - 1, mode.cur[0] + dx)), Math.max(0, Math.min(s.room.h - 1, mode.cur[1] + dy))];
    renderBoard();
    return;
  }
  if (mode && e.key === 'Enter') { e.preventDefault(); placeAt(mode.cur[0], mode.cur[1]); return; }
  if (KEYS[e.key]) { e.preventDefault(); if (!e.repeat || !busy) doTilt(KEYS[e.key]); }
  else if (e.key === 'z' || e.key === 'Z' || e.key === 'Backspace') { e.preventDefault(); doUndo(); }
  else if (['1', '2', '3'].includes(e.key)) selectItem(Number(e.key) - 1);
  else if (e.key === 'h' || e.key === 'H') doHint();
  else if (e.key === 'Escape' && mode) cancelMode();
});

// ---- 始める ----
layout();
let after = null;
if (TEST && SCENES[SCENE]) after = SCENES[SCENE].setup() ?? null;
render();
after?.();
if (!TEST) {
  startPlaylog();
  if (showTitle) titleDialog();
}
window.__scenes = Object.entries(SCENES).map(([name, v]) => ({ name, note: v.note }));
window.__state = () => s;
window.__ready = true;

let saveIn = 5000;
loop((dt) => {
  if (document.hidden) return;
  rec.playSec += dt / 1000;
  saveIn -= dt;
  if (saveIn <= 0) { saveIn = 5000; if (!TEST) saveRecords(rec); }
  const pt = document.getElementById('playtime');
  if (pt) pt.textContent = time(rec.playSec);
});
