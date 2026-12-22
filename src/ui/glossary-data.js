// 遊び方と用語集の中身（手順10）。図が先、文は3行まで。数は表から作る。
// 画面に依らない文字列だけなので、node のテストで中身を確かめられる（test/glossary.test.js）。
import { KINDS, BALL_DMG, makeRoom, tilt } from '../core/board.js';
import { CHAPTERS, ITEMS, CHARMS, BAG_MAX, BASE_UNDOS } from '../core/game.js';
import { DEFS, THEMES, pieceArt, tileArt, pieceIcon, tileIcon, itemIcon, heartSvg, starSvg, undoSvg, arrowSvg } from './art.js';

export const ITEM_TEXT = {
  stake: '空いた床に柱を1本立てる。止め所を作る',
  shovel: '穴を1つふさぐ。空いた床なら穴を1つ掘る',
  herb: 'ハートを1つ戻す。使うのも1手に数える',
  iron: '箱の壁ぎわの空いた床に、鉄の玉を1つ置く',
  mossball: '空いた床を苔にする。そこで止まる',
};
export const CHARM_TEXT = {
  helm: 'ハートの上限が1つ増える',
  feather: '騎士が穴に落ちない',
  thornShield: 'いばら・とげ玉で騎士が痛くならない。当ててきた魔物も1減る',
  gauntlet: '騎士の当てる力が2。かたい虫にも効く',
  hourglass: '戻すが章ごとに2回増える',
  map: '道具を4つから選べる',
};

// 細長い盤の絵（説明用）：cells は 'K' 騎士・'S' スライム・'B' 玉・'H' かたい虫・'o' 穴・'#' 柱・'x' いばら・'m' 苔・'.' 床
const CODE = { K: 'hero', S: 'slime', B: 'ball', H: 'shell', U: 'urchin', G: 'ghost', T: 'statue' };
export function stripSvg(rows, { arrow = null, size = 360, ch = 1 } = {}) {
  const th = THEMES[ch];
  const h = rows.length;
  const w = rows[0].length;
  let s = '';
  rows.forEach((row, y) => [...row].forEach((c, x) => {
    s += `<rect x="${x * 100}" y="${y * 100}" width="100" height="100" fill="${th.floor}" stroke="${th.grain}" stroke-width="3"/>`;
    if ('#oxm^>v<'.includes(c)) s += `<g transform="translate(${x * 100} ${y * 100})">${tileArt(c, th)}</g>`;
    if (CODE[c]) s += `<g transform="translate(${x * 100} ${y * 100})">${pieceArt(CODE[c])}</g>`;
  }));
  const ah = arrow ? 70 : 0;
  const arr = arrow ? `<g transform="translate(${w * 50 - 35} ${h * 100 + 2}) scale(.7)"><path transform="rotate(${{ up: 0, right: 90, down: 180, left: 270 }[arrow]} 50 50)" d="M50 10 L88 52 L64 52 L64 90 L36 90 L36 52 L12 52Z" fill="#ffd54a" stroke="#2b1a10" stroke-width="7" stroke-linejoin="round"/></g>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${(size * (h * 100 + ah)) / (w * 100)}" viewBox="0 0 ${w * 100} ${h * 100 + ah}">${DEFS}${s}${arr}</svg>`;
}
// 1行の盤を傾けた後の絵を、本当の決まり（tilt）で作る（説明と動きが食い違わない）
function after(row, dir) {
  const pieces = [];
  const rows = [[...row].map((c, x) => { if (CODE[c]) { pieces.push([CODE[c], x, 0]); return '.'; } return c; }).join('')];
  const { room } = tilt(makeRoom({ rows, pieces }), dir);
  const out = [...room.t];
  const back = Object.fromEntries(Object.entries(CODE).map(([k, v]) => [v, k]));
  for (const q of room.p) out[q.x] = back[q.k];
  return out.join('');
}
export const figTilt = (row, dir) => pair(stripSvg([row], { arrow: dir }), stripSvg([after(row, dir)]));
const pair = (a, b, arrow) => `<div class="fig-pair">${a}<span class="fig-to">→</span>${b}</div>`;
const wrapSvg = (html) => `<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0"></svg>${html}`;

// 章の始めの窓に出す「この章で増える物」：[絵, 名前, 1行]
export const FRESH_ICONS = {
  1: [[() => pieceIcon('hero', 48), '後ろを取る', '同じ向きに逃げると、後ろから当たる'], [() => tileIcon('o', 48), '穴', '魔物を落とすと倒れる。騎士は落ちるとハート−1'], [() => tileIcon('#', 48), '柱', '止め所になる']],
  2: [[() => pieceIcon('ball', 48), '鉄の玉', `当てると ${BALL_DMG} 減る。穴を埋める`], [() => pieceIcon('shell', 48), 'かたい虫', '騎士が当てても効かない']],
  3: [[() => tileIcon('m', 48), '苔', '入るとそこで止まる'], [() => tileIcon('x', 48), 'いばら', '当たった生き物が1減る'], [() => pieceIcon('urchin', 48), 'とげ玉', '騎士が当てると、騎士も1減る']],
  4: [[() => pieceIcon('ghost', 48), 'おばけ', '穴に落ちない'], [() => pieceIcon('statue', 48), '石像', '滑らない。2回当てる']],
  5: [[() => tileIcon('>', 48), '向き床', '矢印の向きにだけ入れる'], [() => pieceIcon('boxking', 48), '箱庭の王', '体力 7。2×2 の大きな主']],
};

const FIRST = { slime: 1, shell: 2, urchin: 3, ghost: 4, statue: 4, bigslime: 1, bigshell: 2, thornking: 3, giant: 4, boxking: 5 };
const KIND_TEXT = {
  slime: ['いちばん多い魔物。当てれば倒れる。', '後ろから騎士に当たると、ハート−1。'],
  shell: ['騎士が当てても効かない。', '鉄の玉・穴・いばらで倒す。'],
  urchin: ['騎士が当てると倒れるが、騎士も1減る。', '玉か穴で倒せば痛くない。'],
  ghost: ['穴の上を滑って行く（落ちない）。', '当てるか、玉で潰す。'],
  statue: ['滑らない（その場から動かない）。体力 2。', '他の物の止め所にもなる。'],
  bigslime: ['1章の主。2×2・体力 3。', '当てられると ハート−2。'],
  bigshell: ['2章の主。体力 4。騎士が当てても効かない。', '鉄の玉で潰す。'],
  thornking: ['3章の主。体力 5。', '騎士が当てると、騎士も1減る。'],
  giant: ['4章の主。体力 5。滑らない。', '離れてから当てに行く。'],
  boxking: ['5章の主。体力 7。', '玉の連鎖でまとめて削る。'],
};

// 分類 → 項目。項目は { id, name, fig: () => HTML, text: [最大3行] }。並びは「遊び方 → 出てくる章の順」
export const GLOSSARY = [
  {
    cat: '遊び方',
    items: [
      { id: 'cycle', name: 'ひとまわり', fig: () => cycleFig(), text: ['箱を傾けて、魔物を全部倒すと部屋が片づく。', '片づくと道具を1つ選び、次の部屋へ。', '5部屋目の主を倒すと、お守りを選んで次の章へ。'] },
      { id: 'tilt', name: '傾ける', fig: () => figTilt('.B..K.', 'left'), text: ['矢印キー・WASD・矢印を押すと、箱が傾く。', '騎士も魔物も玉も、一緒に止まるまで滑る。', '右の小窓に、4つの向きの結果がいつも出ている。'] },
      { id: 'strike', name: '当てる', fig: () => figTilt('K..S..', 'right'), text: ['滑ってきてぶつかった方が当てる。後ろを取った方が勝つ。', '1マスも滑れなかった物は当てない（壁や止まった物の隣）。', '騎士→魔物は 1、魔物→騎士はハート−1。'] },
      { id: 'chain', name: '連鎖', fig: () => figTilt('B.S.SS', 'right'), text: ['当てて倒したら、止まらずにその先へ滑り続ける。', '1回で何匹も倒せる。', `鉄の玉は当てると ${BALL_DMG} 減らすので、並んだ魔物をまとめて潰せる。`] },
      { id: 'hearts', name: 'ハート', fig: () => `<div class="fig-row">${heartSvg(true, 60)}${heartSvg(true, 60)}${heartSvg(false, 60)}</div>`, text: ['騎士の命。当てられる・穴に落ちる・いばらで減る。', '章の中で持ち越し、章の始めに満タンに戻る。', '0 になったら、戻すか、章の始めから（部屋は同じ）。'] },
      { id: 'undo', name: '戻す', fig: () => `<div class="fig-row">${undoSvg(80)}</div>`, text: ['1手前に戻る（Z キー）。ハートも戻る。', `章ごとに ${BASE_UNDOS} 回。お守りで増える。`] },
      { id: 'stars', name: '★', fig: () => `<div class="fig-row">${starSvg(true, 56)}${starSvg(true, 56)}${starSvg(true, 56)}</div>`, text: ['傷なしで、一番少ない手数以内に片づけると★3。', '2手多いまで★2、それより多いと★1。傷を受けたら★2まで。', '道具を使うのも1手。ヒントを見た部屋は★1。'] },
      { id: 'hint', name: 'ヒント', fig: () => `<div class="fig-row">${arrowSvg('right', 80)}</div>`, text: ['今の形から、傷なしで片づく次の1手を見せる（H キー）。傷なしの道が無ければ、傷が一番少ない道。', '見た部屋の★は1つになる。', 'もう片づかない形になると、上の帯と窓で知らせる。'] },
    ],
  },
  {
    cat: '魔物（出てくる章の順）',
    items: Object.keys(FIRST).sort((a, b) => FIRST[a] - FIRST[b] || (KINDS[a].boss ? 1 : 0) - (KINDS[b].boss ? 1 : 0)).map((k) => ({
      id: k,
      name: KINDS[k].name,
      fig: () => pieceIcon(k, 150),
      text: [...KIND_TEXT[k], `${FIRST[k]}章から。`].slice(0, 3),
    })),
  },
  {
    cat: '騎士・物・床（章の順）',
    items: [
      { id: 'hero', name: '騎士', fig: () => pieceIcon('hero', 150), text: ['自分。騎士だけを動かすことはできない。', '傾けると、ほかの物と一緒に滑る。', '穴に落ちるとハート−1で、入口に戻る。'] },
      { id: 'pillar', name: '柱', fig: () => tileIcon('#', 150), text: ['動かない壁。滑ってきた物はその手前で止まる。', '1章から。'] },
      { id: 'hole', name: '穴', fig: () => tileIcon('o', 150), text: ['入った魔物は落ちて倒れる。騎士はハート−1。', '鉄の玉が入ると埋まって床になる。', 'おばけと主は落ちない。1章から。'] },
      { id: 'ball', name: '鉄の玉', fig: () => pieceIcon('ball', 150), text: [`滑ってきて当てると ${BALL_DMG} 減らす（騎士にはハート−1）。`, '騎士や魔物が当たっても何も起きない。', '2章から。'] },
      { id: 'moss', name: '苔', fig: () => tileIcon('m', 150), text: ['入った物は、そこで止まる。', '魔物を真ん中で止めてから当てる。', '3章から。'] },
      { id: 'thorn', name: 'いばら', fig: () => tileIcon('x', 150), text: ['壁と同じく止まるが、当たった生き物は1減る。', 'かたい虫も倒せる。騎士も痛い。', '3章から。'] },
      { id: 'arrow', name: '向き床', fig: () => tileIcon('>', 150), text: ['矢印の向きに滑る時だけ入れる。', 'ほかの向きからは壁になる。', '5章から。'] },
    ],
  },
  {
    cat: `道具（袋に ${BAG_MAX} つまで）`,
    items: Object.entries(ITEMS).sort((a, b) => a[1].ch - b[1].ch).map(([k, it]) => ({ id: `it-${k}`, name: it.name, fig: () => itemIcon(k, 150), text: [`${ITEM_TEXT[k]}。使うと1手に数える。`, it.place ? '押してから、光ったマスを押す（キーは矢印と Enter。右クリックか Esc でやめる）。' : '押すとすぐ使う。', `${it.ch}章から選べる。`] })),
  },
  {
    cat: 'お守り（主を倒すと選ぶ）',
    items: Object.entries(CHARMS).map(([k, c]) => ({ id: `ch-${k}`, name: c.name, fig: () => itemIcon(k, 150), text: [`${CHARM_TEXT[k]}。`, '持っているだけで、ずっと効く。'] })),
  },
];

function cycleFig() {
  const steps = [['傾ける', arrowSvg('right', 46)], ['当てる', pieceIcon('slime', 46)], ['片づく', starSvg(true, 46)], ['道具', itemIcon('stake', 46)]];
  return `<div class="cycle">${steps.map(([n, ic], i) => `<div class="cy">${ic}<b>${n}</b></div>${i < steps.length - 1 ? '<span class="fig-to">→</span>' : '<span class="fig-to">↺</span>'}`).join('')}</div><svg width="0" height="0"></svg>`;
}

export { CHAPTERS, wrapSvg };
