// 絵（SVG の文字列）。盤・駒・床・道具・お守り。1マスは 100×100 の座標で描く。
// 画面に依らない文字列だけなので、用語集・窓・盤の全部で同じ絵を使える。輪郭は濃い色で囲む（手順32）。
const OL = '#2b1a10';
const SW = 4;

// 章ごとの箱の色（明るい色。暗くしない）
export const THEMES = {
  1: { name: '森の箱', floor: '#f0cf98', grain: '#ddb276', rim: '#9a6334', rimHi: '#c98d50', back: ['#bfe6a8', '#7fc6a0'], leaf: '#5fb36a' },
  2: { name: '石切り場の箱', floor: '#e6dccb', grain: '#cbbda4', rim: '#8a7660', rimHi: '#b49c80', back: ['#f3dfb8', '#d8b98a'], leaf: '#c9a46a' },
  3: { name: 'いばらの庭の箱', floor: '#f4d3b0', grain: '#e2b48c', rim: '#a0503c', rimHi: '#d07a5c', back: ['#ffd6dc', '#f2a7b8'], leaf: '#e46d8a' },
  4: { name: '月夜の箱', floor: '#d9d3f0', grain: '#bdb3e2', rim: '#5d5296', rimHi: '#8478c4', back: ['#a9b6f0', '#7d86d8'], leaf: '#fff2a8' },
  5: { name: '王の宝箱', floor: '#f6dca0', grain: '#e7c172', rim: '#a8402c', rimHi: '#e0a73c', back: ['#ffe6a6', '#f4b86a'], leaf: '#ffd54a' },
};

const eyes = (cx, cy, gap = 13, r = 5.5) => `<g class="eyes"><ellipse cx="${cx - gap}" cy="${cy}" rx="${r}" ry="${r * 1.25}" fill="${OL}"/><ellipse cx="${cx + gap}" cy="${cy}" rx="${r}" ry="${r * 1.25}" fill="${OL}"/>
  <circle cx="${cx - gap + 1.6}" cy="${cy - 2}" r="${r * 0.38}" fill="#fff"/><circle cx="${cx + gap + 1.6}" cy="${cy - 2}" r="${r * 0.38}" fill="#fff"/></g>`;
const blush = (cx, cy, gap = 22) => `<ellipse cx="${cx - gap}" cy="${cy}" rx="6" ry="3.5" fill="#ff8a9a" opacity=".55"/><ellipse cx="${cx + gap}" cy="${cy}" rx="6" ry="3.5" fill="#ff8a9a" opacity=".55"/>`;
const shadow = (w = 34) => `<ellipse cx="50" cy="86" rx="${w}" ry="8" fill="#000" opacity=".18"/>`;

// 駒（1マス＝100。2×2 の主は 200 の中に描く）
export function pieceArt(k) {
  switch (k) {
    case 'hero':
      return `${shadow(28)}
        <path d="M30 60 Q50 92 70 60 L70 78 Q50 90 30 78Z" fill="#4a7ad8" stroke="${OL}" stroke-width="${SW}" stroke-linejoin="round"/>
        <circle cx="50" cy="50" r="26" fill="url(#gHelm)" stroke="${OL}" stroke-width="${SW}"/>
        <path d="M27 46 Q50 38 73 46 L73 56 Q50 50 27 56Z" fill="#2f3a52" stroke="${OL}" stroke-width="3"/>
        <ellipse cx="41" cy="51" rx="3.6" ry="4.4" fill="#fff"/><ellipse cx="59" cy="51" rx="3.6" ry="4.4" fill="#fff"/>
        <path d="M50 24 Q60 8 76 14 Q64 18 58 28Z" fill="#e8463c" stroke="${OL}" stroke-width="3" stroke-linejoin="round"/>
        <path d="M74 54 L90 30" stroke="${OL}" stroke-width="9" stroke-linecap="round"/><path d="M74 54 L90 30" stroke="#e8eef8" stroke-width="5" stroke-linecap="round"/>
        <path d="M70 58 L80 50" stroke="#c98d30" stroke-width="6" stroke-linecap="round"/>
        <ellipse cx="40" cy="36" rx="8" ry="4" fill="#fff" opacity=".6"/>`;
    case 'ball':
      return `${shadow(30)}<circle cx="50" cy="52" r="31" fill="url(#gIron)" stroke="${OL}" stroke-width="${SW}"/>
        <circle cx="40" cy="40" r="9" fill="#fff" opacity=".55"/><path d="M28 62 Q50 78 72 62" fill="none" stroke="#5a6070" stroke-width="3" opacity=".6"/>`;
    case 'slime':
      return `${shadow(32)}<path d="M18 78 Q14 44 50 22 Q86 44 82 78 Q50 86 18 78Z" fill="url(#gSlime)" stroke="${OL}" stroke-width="${SW}" stroke-linejoin="round"/>
        <ellipse cx="38" cy="40" rx="8" ry="5" fill="#fff" opacity=".7"/>${eyes(50, 56)}${blush(50, 66)}
        <path d="M44 68 Q50 73 56 68" fill="none" stroke="${OL}" stroke-width="3" stroke-linecap="round"/>`;
    case 'shell':
      return `${shadow(32)}<g stroke="${OL}" stroke-width="3" stroke-linecap="round"><path d="M24 70 L14 80"/><path d="M76 70 L86 80"/><path d="M30 78 L24 88"/><path d="M70 78 L76 88"/></g>
        <ellipse cx="50" cy="60" rx="32" ry="24" fill="#3c3048" stroke="${OL}" stroke-width="${SW}"/>
        <path d="M18 56 Q50 8 82 56 Q50 48 18 56Z" fill="url(#gShell)" stroke="${OL}" stroke-width="${SW}" stroke-linejoin="round"/>
        <path d="M50 22 L50 52" stroke="${OL}" stroke-width="3"/><circle cx="36" cy="38" r="4" fill="#ffe08a"/><circle cx="64" cy="38" r="4" fill="#ffe08a"/>
        <ellipse cx="38" cy="30" rx="6" ry="3" fill="#fff" opacity=".6"/>${eyes(50, 68, 12, 4.6)}`;
    case 'urchin': {
      let sp = '';
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const x1 = 50 + Math.cos(a) * 22, y1 = 54 + Math.sin(a) * 22, x2 = 50 + Math.cos(a) * 40, y2 = 54 + Math.sin(a) * 40;
        sp += `<path d="M${x1 - Math.sin(a) * 6} ${y1 + Math.cos(a) * 6} L${x2} ${y2} L${x1 + Math.sin(a) * 6} ${y1 - Math.cos(a) * 6}Z"/>`;
      }
      return `${shadow(30)}<g fill="#c27ad8" stroke="${OL}" stroke-width="3" stroke-linejoin="round">${sp}</g>
        <circle cx="50" cy="54" r="25" fill="url(#gUrchin)" stroke="${OL}" stroke-width="${SW}"/>${eyes(50, 54, 10, 4.6)}${blush(50, 63, 17)}
        <ellipse cx="42" cy="42" rx="6" ry="3.5" fill="#fff" opacity=".6"/>`;
    }
    case 'ghost':
      return `<ellipse cx="50" cy="90" rx="22" ry="6" fill="#000" opacity=".12"/>
        <path d="M22 74 L22 46 Q22 16 50 16 Q78 16 78 46 L78 74 Q71 66 64 76 Q57 66 50 76 Q43 66 36 76 Q29 66 22 74Z" fill="url(#gGhost)" stroke="${OL}" stroke-width="${SW}" stroke-linejoin="round"/>
        ${eyes(50, 44, 11, 4.8)}${blush(50, 54, 18)}<ellipse cx="50" cy="58" rx="4" ry="5" fill="${OL}"/>
        <ellipse cx="38" cy="28" rx="7" ry="4" fill="#fff" opacity=".8"/>`;
    case 'statue':
      return `${shadow(34)}<path d="M20 86 L20 40 Q20 14 50 14 Q80 14 80 40 L80 86Z" fill="url(#gStatue)" stroke="${OL}" stroke-width="${SW}" stroke-linejoin="round"/>
        <path d="M28 34 Q50 22 72 34" fill="none" stroke="#8b8fa0" stroke-width="4"/>
        <circle cx="38" cy="46" r="10" fill="#7ff3ff" opacity=".45"/><circle cx="62" cy="46" r="10" fill="#7ff3ff" opacity=".45"/><rect x="32" y="42" width="12" height="9" rx="3" fill="#bff8ff" stroke="${OL}" stroke-width="2.5"/><rect x="56" y="42" width="12" height="9" rx="3" fill="#bff8ff" stroke="${OL}" stroke-width="2.5"/>
        <path d="M40 66 L60 66" stroke="${OL}" stroke-width="4" stroke-linecap="round"/><path d="M30 76 L70 76" stroke="#8b8fa0" stroke-width="3"/>`;
    case 'bigslime':
      return `<ellipse cx="100" cy="182" rx="76" ry="14" fill="#000" opacity=".18"/>
        <path d="M24 170 Q14 84 100 34 Q186 84 176 170 Q100 186 24 170Z" fill="url(#gSlime)" stroke="${OL}" stroke-width="6" stroke-linejoin="round"/>
        <path d="M62 44 L74 18 L90 36 L100 12 L110 36 L126 18 L138 44Z" fill="#ffd54a" stroke="${OL}" stroke-width="5" stroke-linejoin="round"/>
        <ellipse cx="70" cy="80" rx="16" ry="9" fill="#fff" opacity=".7"/>${eyes(100, 112, 26, 10)}${blush(100, 132, 44)}
        <path d="M86 138 Q100 150 114 138" fill="none" stroke="${OL}" stroke-width="5" stroke-linecap="round"/>`;
    case 'bigshell':
      return `<ellipse cx="100" cy="182" rx="76" ry="14" fill="#000" opacity=".18"/>
        <g stroke="${OL}" stroke-width="5" stroke-linecap="round"><path d="M40 140 L18 166"/><path d="M160 140 L182 166"/><path d="M56 160 L44 186"/><path d="M144 160 L156 186"/></g>
        <ellipse cx="100" cy="124" rx="70" ry="50" fill="#3c3048" stroke="${OL}" stroke-width="6"/>
        <path d="M28 116 Q100 4 172 116 Q100 98 28 116Z" fill="url(#gShell)" stroke="${OL}" stroke-width="6" stroke-linejoin="round"/>
        <path d="M100 42 L100 106" stroke="${OL}" stroke-width="5"/><circle cx="70" cy="78" r="8" fill="#ffe08a"/><circle cx="130" cy="78" r="8" fill="#ffe08a"/>
        <path d="M60 30 L100 12 L140 30" fill="none" stroke="#ffd54a" stroke-width="6" stroke-linecap="round"/>${eyes(100, 140, 24, 9)}`;
    case 'thornking': {
      let sp = '';
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const x1 = 100 + Math.cos(a) * 50, y1 = 106 + Math.sin(a) * 50, x2 = 100 + Math.cos(a) * 88, y2 = 106 + Math.sin(a) * 88;
        sp += `<path d="M${x1 - Math.sin(a) * 12} ${y1 + Math.cos(a) * 12} L${x2} ${y2} L${x1 + Math.sin(a) * 12} ${y1 - Math.cos(a) * 12}Z"/>`;
      }
      return `<g fill="#4f9a52" stroke="${OL}" stroke-width="4" stroke-linejoin="round">${sp}</g>
        <circle cx="100" cy="106" r="56" fill="url(#gUrchin)" stroke="${OL}" stroke-width="6"/>
        <circle cx="100" cy="46" r="16" fill="#ff6f91" stroke="${OL}" stroke-width="4"/><circle cx="100" cy="46" r="6" fill="#ffd54a"/>
        ${eyes(100, 106, 22, 9)}${blush(100, 128, 38)}<path d="M84 132 Q100 142 116 132" fill="none" stroke="${OL}" stroke-width="5" stroke-linecap="round"/>`;
    }
    case 'giant':
      return `<ellipse cx="100" cy="184" rx="80" ry="12" fill="#000" opacity=".2"/>
        <path d="M24 180 L24 70 Q24 20 100 20 Q176 20 176 70 L176 180Z" fill="url(#gStone)" stroke="${OL}" stroke-width="6" stroke-linejoin="round"/>
        <path d="M40 60 Q100 34 160 60" fill="none" stroke="#8b8fa0" stroke-width="7"/>
        <rect x="58" y="78" width="26" height="18" rx="5" fill="#9ff0ff" stroke="${OL}" stroke-width="4"/><rect x="116" y="78" width="26" height="18" rx="5" fill="#9ff0ff" stroke="${OL}" stroke-width="4"/>
        <path d="M74 134 L126 134" stroke="${OL}" stroke-width="7" stroke-linecap="round"/><path d="M40 156 L160 156" stroke="#8b8fa0" stroke-width="5"/>
        <path d="M24 100 L6 120 L24 130" fill="url(#gStone)" stroke="${OL}" stroke-width="5"/><path d="M176 100 L194 120 L176 130" fill="url(#gStone)" stroke="${OL}" stroke-width="5"/>`;
    case 'boxking':
      return `<ellipse cx="100" cy="184" rx="80" ry="12" fill="#000" opacity=".2"/>
        <path d="M30 170 Q10 120 40 96 L160 96 Q190 120 170 170Z" fill="#d8463c" stroke="${OL}" stroke-width="6" stroke-linejoin="round"/>
        <path d="M40 100 Q100 120 160 100" fill="none" stroke="#ffd54a" stroke-width="8"/>
        <circle cx="100" cy="104" r="66" fill="url(#gKing)" stroke="${OL}" stroke-width="6"/>
        <path d="M56 50 L64 14 L84 36 L100 6 L116 36 L136 14 L144 50Z" fill="#ffd54a" stroke="${OL}" stroke-width="5" stroke-linejoin="round"/>
        <circle cx="100" cy="30" r="7" fill="#ff5a6e" stroke="${OL}" stroke-width="3"/>
        <ellipse cx="74" cy="74" rx="14" ry="8" fill="#fff" opacity=".55"/>
        ${eyes(100, 104, 24, 9)}${blush(100, 126, 40)}
        <path d="M86 134 Q100 144 114 134" fill="none" stroke="${OL}" stroke-width="5" stroke-linecap="round"/>
        <path d="M66 88 L84 94 M134 88 L116 94" stroke="${OL}" stroke-width="5" stroke-linecap="round"/>`;
    default:
      return '';
  }
}

// 床（タイル）。x,y はマスの左上（100 単位）
export function tileArt(c, th) {
  switch (c) {
    case '#':
      return `<rect x="6" y="10" width="88" height="86" rx="10" fill="${th.rim}" stroke="${OL}" stroke-width="${SW}"/>
        <rect x="6" y="4" width="88" height="70" rx="10" fill="url(#gPillar)" stroke="${OL}" stroke-width="${SW}"/>
        <path d="M20 22 Q50 14 80 22 M20 40 Q50 32 80 40 M20 58 Q50 50 80 58" stroke="#00000022" stroke-width="3" fill="none"/>`;
    case 'o':
      return `<ellipse cx="50" cy="52" rx="40" ry="38" fill="#5b3a22"/><ellipse cx="50" cy="56" rx="36" ry="33" fill="url(#gHole)"/>
        <path d="M14 46 Q50 12 86 46" fill="none" stroke="#00000055" stroke-width="5"/>`;
    case 'm':
      return `<g fill="#6cc04a" stroke="#2f6a2a" stroke-width="3"><circle cx="30" cy="62" r="18"/><circle cx="70" cy="62" r="18"/><circle cx="50" cy="44" r="20"/><circle cx="50" cy="70" r="18"/></g>
        <g fill="#a8e27a"><circle cx="44" cy="38" r="6"/><circle cx="26" cy="56" r="4"/><circle cx="66" cy="56" r="5"/></g>`;
    case 'x':
      return `<rect x="6" y="8" width="88" height="86" rx="14" fill="#3f7a3a" stroke="${OL}" stroke-width="${SW}"/>
        <path d="M14 70 Q34 30 54 62 Q70 26 88 56" fill="none" stroke="#2a5426" stroke-width="9" stroke-linecap="round"/>
        <g fill="#ff5c6c" stroke="${OL}" stroke-width="2.5" stroke-linejoin="round"><path d="M22 40 L30 20 L36 42Z"/><path d="M50 30 L58 8 L64 32Z"/><path d="M72 46 L82 26 L86 50Z"/><path d="M34 74 L42 56 L48 78Z"/><path d="M62 78 L70 60 L76 82Z"/></g>
        <circle cx="54" cy="56" r="7" fill="#ffd1dc" stroke="${OL}" stroke-width="2.5"/>`;
    case '^': case '>': case 'v': case '<': {
      const rot = { '^': 0, '>': 90, v: 180, '<': 270 }[c];
      return `<rect x="8" y="8" width="84" height="84" rx="12" fill="#cfe9f0" stroke="#5a9ab0" stroke-width="3"/>
        <g transform="rotate(${rot} 50 50)" fill="none" stroke="#2f6f9a" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"><path d="M24 50 L50 24 L76 50"/><path d="M24 76 L50 50 L76 76" opacity=".55"/></g>`;
    }
    default:
      return '';
  }
}

export const DEFS = `<defs>
  <radialGradient id="gHelm" cx=".38" cy=".3" r=".8"><stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#cdd8ea"/><stop offset="1" stop-color="#8996b0"/></radialGradient>
  <radialGradient id="gIron" cx=".35" cy=".3" r=".85"><stop offset="0" stop-color="#d6dbe6"/><stop offset=".45" stop-color="#8a93a6"/><stop offset="1" stop-color="#3d4352"/></radialGradient>
  <radialGradient id="gSlime" cx=".4" cy=".3" r=".85"><stop offset="0" stop-color="#d6ffcf"/><stop offset=".5" stop-color="#7fdc72"/><stop offset="1" stop-color="#3aa65a"/></radialGradient>
  <linearGradient id="gShell" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb35c"/><stop offset="1" stop-color="#e2602e"/></linearGradient>
  <radialGradient id="gUrchin" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#f6d2ff"/><stop offset="1" stop-color="#a65ac8"/></radialGradient>
  <linearGradient id="gGhost" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6f0ff"/><stop offset="1" stop-color="#b9a6f2"/></linearGradient>
  <linearGradient id="gStatue" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9d6e6"/><stop offset="1" stop-color="#6f819c"/></linearGradient>
  <linearGradient id="gStone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f0dcb4"/><stop offset="1" stop-color="#b8945e"/></linearGradient>
  <linearGradient id="gPillar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e0a868"/><stop offset="1" stop-color="#b9783e"/></linearGradient>
  <radialGradient id="gKing" cx=".4" cy=".3" r=".85"><stop offset="0" stop-color="#f0d6ff"/><stop offset=".55" stop-color="#a77be0"/><stop offset="1" stop-color="#6a44b0"/></radialGradient>
  <radialGradient id="gHole" cx=".5" cy=".4" r=".7"><stop offset="0" stop-color="#0d0806"/><stop offset="1" stop-color="#3a2416"/></radialGradient>
</defs>`;

// 1つの絵を小さな SVG に（用語集・札・小窓の外で使う）
export function iconSvg(inner, size = 64, box = 100, bg = '') {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${box} ${box}">${DEFS}${bg}${inner}</svg>`;
}
export const pieceIcon = (k, size = 64) => iconSvg(pieceArt(k), size, ['bigslime', 'bigshell', 'thornking', 'giant', 'boxking'].includes(k) ? 200 : 100);
export const tileIcon = (c, size = 64, th = THEMES[1]) => iconSvg(tileArt(c, th), size, 100, `<rect width="100" height="100" rx="12" fill="${th.floor}"/>`);

// 道具とお守りの絵（物なので顔なし）
export function itemArt(k) {
  switch (k) {
    case 'stake': return `<path d="M50 92 L36 64 L36 14 Q50 6 64 14 L64 64Z" fill="url(#gPillar)" stroke="${OL}" stroke-width="${SW}" stroke-linejoin="round"/><path d="M36 26 L64 26" stroke="${OL}" stroke-width="3"/>`;
    case 'shovel': return `<path d="M50 10 L50 58" stroke="${OL}" stroke-width="12" stroke-linecap="round"/><path d="M50 10 L50 58" stroke="#c98d50" stroke-width="6" stroke-linecap="round"/><path d="M38 12 L62 12" stroke="${OL}" stroke-width="10" stroke-linecap="round"/><path d="M30 58 L70 58 L66 80 Q50 96 34 80Z" fill="url(#gIron)" stroke="${OL}" stroke-width="${SW}" stroke-linejoin="round"/>`;
    case 'herb': return `<path d="M50 90 L50 40" stroke="#3a7a2a" stroke-width="5"/><path d="M50 60 Q20 56 18 26 Q46 28 50 60Z" fill="#5cc46a" stroke="${OL}" stroke-width="3.5"/><path d="M50 50 Q80 44 82 14 Q54 18 50 50Z" fill="#7ad86a" stroke="${OL}" stroke-width="3.5"/><circle cx="50" cy="30" r="7" fill="#ff7a8a" stroke="${OL}" stroke-width="3"/>`;
    case 'iron': return pieceArt('ball');
    case 'mossball': return tileArt('m', THEMES[1]);
    case 'helm': return `<path d="M20 70 Q20 18 50 16 Q80 18 80 70 L64 70 L64 52 L36 52 L36 70Z" fill="url(#gHelm)" stroke="${OL}" stroke-width="${SW}" stroke-linejoin="round"/><path d="M50 16 L50 52" stroke="${OL}" stroke-width="3"/><path d="M48 16 Q60 0 76 6" fill="none" stroke="#e8463c" stroke-width="7" stroke-linecap="round"/>`;
    case 'feather': return `<path d="M24 80 Q30 30 76 16 Q70 60 24 80Z" fill="#fff6d6" stroke="${OL}" stroke-width="${SW}" stroke-linejoin="round"/><path d="M24 80 L66 28" stroke="#c9a24a" stroke-width="3"/><path d="M30 86 L44 70" stroke="${OL}" stroke-width="4" stroke-linecap="round"/>`;
    case 'thornShield': return `<path d="M50 12 L84 24 Q84 66 50 90 Q16 66 16 24Z" fill="#4f9a52" stroke="${OL}" stroke-width="${SW}" stroke-linejoin="round"/><g fill="#ff5c6c" stroke="${OL}" stroke-width="2.5"><path d="M30 40 L38 24 L42 44Z"/><path d="M58 44 L64 26 L70 46Z"/><path d="M44 66 L50 50 L56 68Z"/></g>`;
    case 'gauntlet': return `<path d="M26 86 L26 46 Q26 26 40 26 L40 16 Q48 10 54 16 L54 24 Q62 18 68 24 L68 30 Q78 28 78 40 L78 86Z" fill="#e0743c" stroke="${OL}" stroke-width="${SW}" stroke-linejoin="round"/><path d="M26 70 L78 70" stroke="#ffd54a" stroke-width="6"/>`;
    case 'hourglass': return `<path d="M28 12 L72 12 L72 18 Q72 40 54 50 Q72 60 72 82 L72 88 L28 88 L28 82 Q28 60 46 50 Q28 40 28 18Z" fill="#fff6d6" stroke="${OL}" stroke-width="${SW}" stroke-linejoin="round"/><path d="M36 82 Q50 66 64 82Z" fill="#e8c45a"/><path d="M40 24 L60 24 Q56 38 50 44 Q44 38 40 24Z" fill="#e8c45a"/>`;
    case 'map': return `<path d="M14 24 L38 16 L62 24 L86 16 L86 78 L62 86 L38 78 L14 86Z" fill="#f3dcaa" stroke="${OL}" stroke-width="${SW}" stroke-linejoin="round"/><path d="M38 16 L38 78 M62 24 L62 86" stroke="#c9a46a" stroke-width="3"/><path d="M24 64 Q40 40 56 54 T76 36" fill="none" stroke="#c0503c" stroke-width="3" stroke-dasharray="5 4"/><path d="M70 30 L80 40 M80 30 L70 40" stroke="#c0503c" stroke-width="4"/>`;
    default: return '';
  }
}
export const itemIcon = (k, size = 56) => iconSvg(itemArt(k), size);

// ハート・★・戻す の小さな印
export const heartSvg = (on, size = 26) => `<svg width="${size}" height="${size}" viewBox="0 0 100 100"><path d="M50 88 Q10 60 10 34 Q10 12 32 12 Q44 12 50 26 Q56 12 68 12 Q90 12 90 34 Q90 60 50 88Z" fill="${on ? '#ff5a6e' : '#e9dccb'}" stroke="${OL}" stroke-width="7" stroke-linejoin="round"/>${on ? '<ellipse cx="32" cy="32" rx="9" ry="6" fill="#fff" opacity=".6"/>' : ''}</svg>`;
export const starSvg = (on, size = 22) => `<svg width="${size}" height="${size}" viewBox="0 0 100 100"><path d="M50 6 L62 38 L96 38 L68 58 L78 92 L50 72 L22 92 L32 58 L4 38 L38 38Z" fill="${on ? '#ffd54a' : '#e9dccb'}" stroke="${OL}" stroke-width="7" stroke-linejoin="round"/></svg>`;
export const undoSvg = (size = 26) => `<svg width="${size}" height="${size}" viewBox="0 0 100 100"><path d="M30 30 L12 48 L30 66" fill="none" stroke="${OL}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/><path d="M16 48 L62 48 Q86 48 86 70 Q86 88 64 88" fill="none" stroke="${OL}" stroke-width="12" stroke-linecap="round"/><path d="M30 30 L12 48 L30 66" fill="none" stroke="#7ec8ff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><path d="M16 48 L62 48 Q86 48 86 70 Q86 88 64 88" fill="none" stroke="#7ec8ff" stroke-width="6" stroke-linecap="round"/></svg>`;
export const arrowSvg = (dir, size = 40) => {
  const rot = { up: 0, right: 90, down: 180, left: 270 }[dir];
  return `<svg width="${size}" height="${size}" viewBox="0 0 100 100"><g transform="rotate(${rot} 50 50)"><path d="M50 10 L88 52 L64 52 L64 90 L36 90 L36 52 L12 52Z" fill="#ffd54a" stroke="${OL}" stroke-width="7" stroke-linejoin="round"/></g></svg>`;
};
