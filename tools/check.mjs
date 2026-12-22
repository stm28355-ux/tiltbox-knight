// 押して通す確かめ（手順13）。本物のブラウザ（画面なし）で、始める道・閉じる道を押して通し、エラーがないかを見る。
// 題名 → はじめる → 章の窓（Enter）→ お手本の手で傾けて片づける → 道具の窓を×で閉じても出直す → 選ぶ
// → 道具を置く（右クリックでやめる・置く）→ 戻す → 用語集を開いて選び、外で閉じる → 保存。
// node tools/check.mjs
import { launch, attach, sleep } from './cdp.mjs';
import { serve } from './serve.mjs';
import { tmpdir } from 'node:os'; import { join } from 'node:path';
const server = await serve(5392);
const conn = await launch({ headless: true, port: 9392, userDataDir: join(tmpdir(), 'pc-' + Date.now()) });
const errors = [];
const out = {};
try {
  const { targetId } = await conn.send('Target.createTarget', { url: 'about:blank' });
  const p = await attach(conn, targetId);
  await p.send('Runtime.enable');
  conn.on((m) => { if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description); if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.value).join(' ')); });
  await p.send('Page.navigate', { url: 'http://localhost:5392/' });
  for (let i = 0; i < 50 && !(await p.evaluate('window.__ready === true').catch(() => false)); i++) await sleep(100);
  const ev = (js) => p.evaluate(js, { gesture: true });
  const key = async (k, code = k, vk = 0) => { await p.send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, windowsVirtualKeyCode: vk }); await p.send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: vk }); await sleep(60); };
  const dlg = () => ev('document.querySelector(".dlg h2")?.textContent ?? null');
  out.題名 = await dlg();
  await ev('document.querySelector(".dlg-foot .btn-main").click()');
  await sleep(200);
  out.章の窓 = await dlg();
  await key('Enter', 'Enter', 13);
  await sleep(100);
  out.章の窓が閉じた = (await dlg()) === null;
  // お手本の手（部屋の best）で片づける
  const best = await ev('(() => { const s = window.__state(); return s.rooms[0]; })()');
  const dirs = await ev(`import('/src/core/game.js').then((G) => G.tplById('${best}').best)`);
  const KEY = { up: ['ArrowUp', 38], down: ['ArrowDown', 40], left: ['ArrowLeft', 37], right: ['ArrowRight', 39] };
  for (const d of dirs) { await key(KEY[d][0], KEY[d][0], KEY[d][1]); await sleep(900); }
  await sleep(1500);
  out.片づいた後の窓 = await dlg();
  await ev('document.querySelector(".dlg-x").click()');
  await sleep(150);
  out.バツのあと出直す = await dlg();
  await ev('document.querySelectorAll(".card")[window.__state().offer.findIndex((k) => k !== "herb")].click()');
  await sleep(200);
  out.選んだ後 = { 窓: await dlg(), 道具: await ev('window.__state().items'), 部屋: await ev('window.__state().ri') };
  // 道具を置く：選ぶ → 右クリックでやめる → もう一度選ぶ → 光ったマスを押す
  const it = await ev('window.__state().items[0]');
  await ev('document.querySelector("[data-act=\'item:0\']").click()');
  out.置く所 = await ev('document.querySelectorAll(".marks rect").length');
  await ev('document.querySelector("#box svg").dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }))');
  out.右クリックでやめた = (await ev('document.querySelectorAll(".marks rect").length')) === 0;
  if (it !== 'herb') {
    await ev('document.querySelector("[data-act=\'item:0\']").click()');
    await ev(`(() => { const r = document.querySelector('.marks rect').getBoundingClientRect(); const e = { bubbles: true, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2, button: 0 }; document.querySelector('#box svg').dispatchEvent(new PointerEvent('pointerdown', e)); })()`);
    out.置いた = (await ev('window.__state().items.length')) === 0;
    await key('z', 'KeyZ', 90);
    out.戻すで道具が戻った = (await ev('window.__state().items.length')) === 1;
  }
  await ev('document.querySelector("[data-act=help]").click()');
  out.用語集 = await ev('!!document.querySelector(".gl")');
  await ev('document.querySelector(".gl-item[data-id=chain]").click()');
  out.選んだ項目 = await ev('document.querySelector(".gl-name").textContent');
  await ev('document.querySelector(".dlg-back").dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }))');
  out.外で閉じた = (await dlg()) === null;
  out.保存の部屋 = await ev('JSON.parse(localStorage.getItem("tiltbox-knight") || "null")?.ri');
  // 読み込み直すと題名に「つづける」「はじめから」。はじめからは2回押す（1回では消えない）
  const seed0 = await ev('window.__state().seed');
  await p.send('Page.navigate', { url: 'http://localhost:5392/' });
  for (let i = 0; i < 50 && !(await p.evaluate('window.__ready === true').catch(() => false)); i++) await sleep(100);
  out.題名のボタン = await ev('[...document.querySelectorAll(".dlg-foot .btn")].map((b) => b.textContent)');
  await ev('[...document.querySelectorAll(".dlg-foot .btn")].pop().click()');
  await sleep(150);
  out.はじめから1回で消えない = (await ev('window.__state().seed')) === seed0 && (await dlg()) === 'かたむけ箱の騎士';
  await ev('[...document.querySelectorAll(".dlg-foot .btn")].pop().click()');
  await sleep(200);
  out.はじめから2回で始め直す = (await ev('window.__state().seed')) !== seed0 && (await dlg()) === '1章 森の箱';
  // 詰んだ形：窓と上の帯で知らせる
  await p.send('Page.navigate', { url: 'http://localhost:5392/?test=stuck' });
  for (let i = 0; i < 50 && !(await p.evaluate('window.__ready === true').catch(() => false)); i++) await sleep(100);
  await sleep(200);
  out.詰んだ窓 = await dlg();
  out.詰んだ帯 = await ev('document.getElementById("now").textContent');
  out.エラー = errors;
  console.log(out);
} finally { await conn.close(); server.close(); }
