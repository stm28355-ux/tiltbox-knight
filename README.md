# かたむけ箱の騎士（Tiltbox Knight）

木のからくり箱を4方向に傾けて、中の騎士で魔物を倒す手番パズル。ブラウザで遊べる：https://stm28355-ux.github.io/tiltbox-knight/

- 箱を傾けると、騎士も魔物も鉄の玉も、一緒に止まるまで滑る（騎士だけを動かすことはできない）。
- 1マス以上滑ってきてぶつかった方が「当てる」。後ろを取った方が勝つ。
- 当てて倒したら止まらずに滑り続ける。1回で何匹も倒せる（連鎖）。
- 右の小窓に、4つの向きに傾けた結果がいつも出ている。矢印に指を乗せると、盤に薄く出る。

## 遊べる物（版 1.0.0）

- 5章（森・石切り場・いばらの庭・月夜・王の宝箱）× 5部屋（入門・束から3部屋・主）。
- 部屋の束：章ごとに12部屋＋主4部屋。全部、ソルバーが「傷なしで解ける」と確かめた物（★の基準も最短の手数）。
- 魔物 5種＋主 5体、床 5種（柱・穴・苔・いばら・向き床）、道具 5種、お守り 6種。
- 操作：矢印キー・WASD（傾ける）、Z（戻す）、1〜3（道具）、H（ヒント）、Esc・右クリック（道具をやめる）。マウスだけでも遊べる。

## 中身の場所

- 盤の決まり：`src/core/board.js`（tilt）、ソルバー：`src/core/solver.js`、通し：`src/core/game.js`
- 部屋の束：`src/core/rooms.js`（`node tools/gen-rooms.mjs 12 30000` が作る。手で直さない）、入門の部屋：`src/core/intro-rooms.js`
- 絵：`src/ui/art.js`（SVG）、盤と動き：`src/ui/boardview.js`、画面：`src/ui/main.js`、用語集：`src/ui/glossary-data.js`

## 道具

- `npm test`（決まり・部屋の束が解けるか・総点検・用語集・画面のコードが読めるか）
- `npm run check`（本物のブラウザで押して通す）
- `node tools/bot.mjs --seeds 16 --kind human|naive|smart`（通しのボット。`--items`・`--charm`・`--mono`）
- `node tools/shots.mjs <出力フォルダ>`（全部の場面を4つの大きさで撮り、はみ出しを測る）
- 企画と決めたこと：`docs/plan.md`・`docs/decisions.md`、状況：`docs/status.md`
