# 今の状況（次の会話・予約の回は、ここから続ける）

- 今どこ（12/22 09:45）：企画・心臓部・試作まで済み。GitHub（公開）と Pages：https://github.com/stm28355-ux/tiltbox-knight 、https://stm28355-ux.github.io/tiltbox-knight/ 。
- 次にやること：
  1. 釣り合い：2章が壁（人に近いボットのやり直し 2.3・傷 18）。主の部屋（大かたい虫）か束の部屋かを見て、部屋の束の幅・主の体力を直す。ねらいは「人に近い 70〜95%・素直 40〜70%」（docs/plan.md）。
  2. 単調さを測る：`node tools/bot.mjs --seeds 8 --mono <scratchpad>/mono.json` → `node ~/.claude/skills/game-build/道具/単調さ.mjs <scratchpad>/mono.json`。
  3. 道具・お守りの使われ方を測る（`--items stake|iron|herb|none`、`--charm helm|...`）。選ばれない物を直す。
  4. tools/check.mjs を中身に合わせて書き換える（傾ける→片づく→道具の窓→Esc→用語集→外で閉じる→保存）。
  5. 絵と演出：章ごとの背景の飾り、主の登場の帯、結果の画面。前作と並べた写真。
  6. game-ui の採点・`node tools/shots.mjs <scratchpad>/shots`・下請けの確かめ（2回まで）。
  7. 1.0.0 → タグ → push → Pages の確かめ → ふり返り・成績表・記憶・手順書。
- 釣り合い（12/22 09:10）：人に近いボット 8回で 6回（75%）、素直 8回で 4回（50%）。お手本は全部届く。
- 毎回の決まり：game-build の手順書に従う。試しの物は scratchpad に。部屋の束は `node tools/gen-rooms.mjs 12 20000` で作り直す（src/core/rooms.js を手で直さない）。
- 確かめ方：`npm test`、`npm run check`、`node tools/bot.mjs --seeds 8 --kind human|naive|smart`、`node tools/shots.mjs <scratchpad>/shots`
- プレビュー：ClaudeCode/.claude/launch.json の tiltbox-knight（ポート 5281）。場面は `?test=start` ほか（main.js の scene）。
- 週の上限：始め 24%（12/22 08:40）。5時間枠は 09:40 で 55%（別の会話の Glimmer Glade と分け合う）。
