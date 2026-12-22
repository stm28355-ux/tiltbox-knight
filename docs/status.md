# 今の状況（次の会話は、ここから続ける）

- 今どこ（12/22 13:00）：1.0.1 を出した（タグ v1.0.1、Pages）。下請けの確かめ2回目（遊べなくなる物 0・直した方がよい 6・小さい 13）は全部直した（decisions）。下請けの確かめは2回で終わり（手順36）。
- 次にやること：なし。人の感想（12/22 夜：面白さ 2・また遊びたい いいえ・クリア）を成績表・手順書に写し、全部直さないと決めた（ふり返りの「人の感想」）。
- 釣り合い（1.0.1）：人に近いボット 16回で16回、素直 16回で12回。★ 平均 58／75。単調さ：ずっと続く作業 39%。道具を1種類だけ取るボットはどれも 16回、取らないと 8回。
- 毎回の決まり：game-build の手順書に従う。試しの物は scratchpad に。部屋の束は `node tools/gen-rooms.mjs 12 30000` で作り直す（約3分。src/core/rooms.js を手で直さない）。束を作り直すと保存の部屋が無くなることがあり、その時は章の始めから続く（game.js の fixRooms）。
- 確かめ方：`npm test`、`npm run check`、`node tools/bot.mjs --seeds 16 --kind human|naive|smart`、`node tools/shots.mjs <scratchpad>/shots`
- プレビュー：ClaudeCode/.claude/launch.json の tiltbox-knight（ポート 5281）。場面は `?test=start` ほか（main.js の scene。詰んだ窓は `?test=stuck`）。
- 週の上限：始め 24%（08:38）、1.0.0 で 29%、1.0.1 で 32%。5時間枠は 2回目の確かめから 1.0.1 までで 1→23%。
