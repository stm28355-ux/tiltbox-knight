// 通しのボットを何回か回し、章ごとの手数・やり直し・傷を出す。--mono <ファイル> で単調さの記録も書く。
// node tools/bot.mjs [--seeds 10] [--kind human|naive|smart] [--items case|stake|iron|herb|none] [--charm case|helm|...] [--mono <scratchpad>/mono.json]
// 単調さは：node ~/.claude/skills/game-build/道具/単調さ.mjs <scratchpad>/mono.json
import { writeFileSync } from 'node:fs';
import { playThrough } from '../src/core/bot.js';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const seeds = Number(arg('--seeds', 10));
const kind = arg('--kind', 'human');
const items = arg('--items', 'case');
const charm = arg('--charm', 'case');
const mono = arg('--mono', null);

const t0 = Date.now();
const runs = Array.from({ length: seeds }, (_, i) => playThrough(i + 1, { kind, items, charm }));
const n = runs[0].segs.length;
const segs = runs[0].segs.map((g, i) => ({ name: g.name, actions: {} }));
for (const r of runs) r.segs.forEach((g, i) => { for (const [k, v] of Object.entries(g.actions)) segs[i].actions[k] = (segs[i].actions[k] ?? 0) + v; });
const avg = (f) => (runs.reduce((a, r) => a + f(r), 0) / seeds).toFixed(1);
console.log(`${kind}・道具 ${items}・お守り ${charm}：通し ${seeds} 回でクリア ${runs.filter((r) => r.done).length} 回（${((Date.now() - t0) / 1000).toFixed(1)} 秒）。★ 平均 ${avg((r) => r.stars)}／${n * 5 * 3}、一番の連鎖 平均 ${avg((r) => r.bestChain)}`);
for (let i = 0; i < n; i++) {
  console.log(`  ${segs[i].name}  手 ${avg((r) => r.segs[i].turns)}  やり直し ${avg((r) => r.segs[i].retries)}  傷 ${avg((r) => r.segs[i].dmg)}  最短より多い手 ${avg((r) => r.segs[i].overPar)}  ${Object.entries(segs[i].actions).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join('・')}`);
}
const rd = {};
for (const r of runs) for (const [k, v] of Object.entries(r.roomDmg)) rd[k] = (rd[k] ?? 0) + v;
console.log('傷の多い部屋：' + Object.entries(rd).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => k + ' ' + v).join('・'));
if (mono) {
  writeFileSync(mono, JSON.stringify({ game: 'Tiltbox Knight', unit: '章', segments: segs.map(({ name, actions }) => ({ name, actions: Object.fromEntries(Object.entries(actions).filter(([k]) => !k.startsWith('お守り'))) })) }, null, 1));
  console.log(`単調さの記録：${mono}`);
}
