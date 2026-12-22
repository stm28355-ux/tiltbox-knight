# 今の状況（次の会話・予約の回は、ここから続ける）

- 今どこ（12/22 09:50）：1.0.0 を出した（タグ v1.0.0、Pages）。下請けの確かめ1回目の20件は直した（decisions）。ふり返り・成績表・記憶・手順書も済み。
- 次にやること（5時間枠が戻った 12:15 ごろ）：
  1. 下請けの確かめ2回目（xhigh、1回目の直しと新しく足した所：詰んだ時の窓・キーで道具を置く・シャベル・★の傷・読み込み直し・スマホの小窓を中心に）。報告は scratchpad の review2/report.md。
  2. 1件ずつ再現して直す → 1.0.1（version.js・package.json・README）→ タグ → push → Pages の確かめ。
  3. ふり返り（下請けの回数・残り）と成績表の表1（下請け 2）を直す。
- 釣り合い（1.0.0）：人に近いボット 16回で16回、素直 16回で10回。★ 平均 56／75。単調さ：ずっと続く作業 48%。
- 毎回の決まり：game-build の手順書に従う。試しの物は scratchpad に。部屋の束は `node tools/gen-rooms.mjs 12 20000` で作り直す（src/core/rooms.js を手で直さない）。
- 確かめ方：`npm test`、`npm run check`、`node tools/bot.mjs --seeds 8 --kind human|naive|smart`、`node tools/shots.mjs <scratchpad>/shots`
- プレビュー：ClaudeCode/.claude/launch.json の tiltbox-knight（ポート 5281）。場面は `?test=start` ほか（main.js の scene）。
- 週の上限：始め 24%（08:38）、1.0.0 で 29%。5時間枠は 1.0.0 で 74%（12:10 に戻る。別の会話の Glimmer Glade と分け合う）。
