// 小さな音（WebAudio でその場で作る）。音量と切る設定つき（手順10）。
// ブラウザは押す前に音を始めさせないので、最初の押しで wake() を呼ぶ。
let ctx = null;
let master = null;
let settings = { volume: 0.5, mute: false };
let last = 0;

export function setAudio(o) {
  settings = { ...settings, ...o };
  if (master) master.gain.value = settings.mute ? 0 : settings.volume * 0.4;
}

export function wake() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.connect(ctx.destination);
    setAudio(settings);
  }
  if (ctx.state === 'suspended') ctx.resume();
}

function tone(freq, start, dur, { type = 'triangle', vol = 0.5, slide = 0 } = {}) {
  if (!ctx || settings.mute) return;
  const t = ctx.currentTime + start;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq * slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(master);
  o.start(t);
  o.stop(t + dur + 0.02);
}

// 鳴らす音の種類はゲームごとに足す（押した・決まった・大きな得点・章の区切り）
export function play(kind) {
  if (!ctx || settings.mute || ctx.state !== 'running') return;
  const n = performance.now();
  if (n - last < 40) return;
  last = n;
  switch (kind) {
    case 'click': tone(660, 0, 0.04, { type: 'square', vol: 0.05 }); break;
    case 'ok': tone(880, 0, 0.08, { vol: 0.2 }); break;
    case 'big': [523, 659, 784].forEach((f, i) => tone(f, i * 0.06, 0.18, { vol: 0.22 })); break;
    case 'chapter': [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.1, 0.3, { vol: 0.25 })); break;
    case 'no': tone(220, 0, 0.12, { type: 'square', vol: 0.06, slide: 0.8 }); break;
    case 'slide': tone(180, 0, 0.18, { type: 'sawtooth', vol: 0.035, slide: 0.6 }); tone(120, 0.02, 0.2, { type: 'triangle', vol: 0.08, slide: 0.7 }); break;
    case 'thud': tone(110, 0, 0.08, { type: 'square', vol: 0.08, slide: 0.6 }); break;
    case 'hit': tone(330, 0, 0.06, { type: 'square', vol: 0.1 }); tone(660, 0.03, 0.08, { vol: 0.15 }); break;
    case 'pop': tone(520, 0, 0.1, { vol: 0.22, slide: 1.8 }); break;
    case 'chain2': case 'chain3': case 'chain4': case 'chain5': { const n = Number(kind.slice(5)); [523, 659, 784, 1047, 1319].slice(0, n).forEach((f, i) => tone(f, i * 0.045, 0.14, { vol: 0.2 })); break; }
    case 'hurt': tone(200, 0, 0.25, { type: 'sawtooth', vol: 0.12, slide: 0.5 }); break;
    case 'fall': tone(600, 0, 0.4, { vol: 0.15, slide: 0.25 }); break;
    case 'fill': tone(140, 0, 0.15, { type: 'square', vol: 0.1, slide: 0.7 }); break;
    case 'clear': [659, 784, 988, 1319].forEach((f, i) => tone(f, i * 0.08, 0.22, { vol: 0.22 })); break;
    case 'lost': [392, 330, 262].forEach((f, i) => tone(f, i * 0.14, 0.3, { vol: 0.18 })); break;
    case 'undo': tone(700, 0, 0.08, { vol: 0.12, slide: 0.6 }); break;
    case 'boss': [196, 233, 196, 147].forEach((f, i) => tone(f, i * 0.16, 0.3, { type: 'sawtooth', vol: 0.08 })); break;
    case 'heal': [784, 1047].forEach((f, i) => tone(f, i * 0.07, 0.16, { vol: 0.18 })); break;
    case 'place': tone(260, 0, 0.1, { type: 'square', vol: 0.1 }); tone(520, 0.05, 0.1, { vol: 0.12 }); break;
    default: break;
  }
}
