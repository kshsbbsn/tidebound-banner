// Tidebound Banner — every sound is synthesised with WebAudio: sword
// clangs, bow twangs, ember crackles, the mending tide, victory bells.
// No audio files, nothing loaded over the network.

let ctx = null;
export let muted = false;

export function toggleMute() {
  muted = !muted;
  return muted;
}

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = audio();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, gain = 0.08, delay = 0) {
  if (muted) return;
  const ac = audio();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const len = Math.floor(ac.sampleRate * dur);
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const amp = ac.createGain();
  amp.gain.value = gain;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 900;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  select: () => tone(660, 0.07, 'triangle', 0.06),
  move: () => { tone(220, 0.09, 'triangle', 0.05, 180); noise(0.08, 0.03); },
  sword: () => { noise(0.14, 0.12); tone(1400, 0.16, 'square', 0.03, 500); },
  bow: () => { tone(900, 0.12, 'sawtooth', 0.04, 300); noise(0.1, 0.05, 0.05); },
  nova: () => { noise(0.4, 0.16); tone(160, 0.4, 'sawtooth', 0.1, 60); },
  heal: () => { tone(523, 0.18, 'sine', 0.08); tone(784, 0.24, 'sine', 0.08, null, 0.1); },
  shield: () => tone(392, 0.2, 'triangle', 0.09, 523),
  hurt: () => tone(200, 0.14, 'square', 0.06, 120),
  death: () => { tone(330, 0.4, 'triangle', 0.1, 82); noise(0.3, 0.06); },
  turn: () => tone(494, 0.1, 'triangle', 0.05),
  victory: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.35, 'triangle', 0.1, null, i * 0.14)),
  defeat: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.1, null, i * 0.17)),
};
