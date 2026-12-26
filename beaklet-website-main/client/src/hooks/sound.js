// Sound on the product page: the map's city scenes, the nib scratching on the writing pad and a
// small tick on the detail cards. One switch (the button on the map) turns all of it off, and the
// choice is remembered for the visit. Browsers only let sound start after a click or a tap.
import { SCENES } from '../content/sounds.js';

const KEY = 'bkMuted';
const url = (name) => `/media/audio/${name}.mp3`;

export function soundOn() {
  try { return sessionStorage.getItem(KEY) !== '1'; } catch { return true; }
}
export function setSoundOn(on) {
  try { sessionStorage.setItem(KEY, on ? '0' : '1'); } catch { /* private mode: not remembered */ }
}

function fade(audio, to, done) {
  clearInterval(audio.bkFade);
  const step = to > audio.volume ? 0.05 : -0.06;
  audio.bkFade = setInterval(() => {
    let v = audio.volume + step;
    if ((step > 0 && v >= to) || (step < 0 && v <= to)) {
      v = to;
      clearInterval(audio.bkFade);
      if (done) done();
    }
    audio.volume = Math.max(0, Math.min(1, v));
  }, 45);
}

/** Starts one zone's scene and returns the function that fades it out. */
export function playScene(zone) {
  const def = SCENES[zone];
  if (!def || !soundOn()) return () => {};
  const timers = [];
  let live = true;
  const loops = def.loops.map(([name, volume]) => {
    const a = new Audio(url(name));
    a.loop = true;
    a.volume = 0;
    a.play().catch(() => {});
    fade(a, volume);
    return a;
  });
  (def.shots || []).forEach(([name, min, max, volume], i) => {
    const wait = () => (min + Math.random() * (max - min)) * 1000;
    const fire = () => {
      if (!live) return;
      const a = new Audio(url(name));
      a.volume = volume;
      a.play().catch(() => {});
      timers[i] = setTimeout(fire, wait());
    };
    timers[i] = setTimeout(fire, wait());
  });
  return () => {
    live = false;
    timers.forEach(clearTimeout);
    loops.forEach((a) => fade(a, 0, () => a.pause()));
  };
}

let ctx = null;
function audioContext() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!ctx) ctx = new AC();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

// ---- the nib on paper: one recorded loop whose loudness and speed follow the hand ----
let pen = null; // { gain, src }
export function scratchStart() {
  if (!soundOn() || pen) return;
  const c = audioContext();
  if (!c) return;
  const gain = c.createGain();
  gain.gain.value = 0;
  gain.connect(c.destination);
  const mine = { gain, src: null };
  pen = mine;
  fetch(url('pen-write'))
    .then((r) => r.arrayBuffer())
    .then((data) => c.decodeAudioData(data))
    .then((buffer) => {
      const src = c.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      src.loopStart = 0.3;
      src.loopEnd = buffer.duration - 0.3;
      src.connect(gain);
      src.start();
      mine.src = src;
    })
    .catch(() => {});
}
export function scratchMove(speed) {
  if (!soundOn() || !pen) return;
  pen.gain.gain.setTargetAtTime(Math.min(0.85, 0.22 + speed * 0.02), ctx.currentTime, 0.04);
  if (pen.src) pen.src.playbackRate.setTargetAtTime(0.92 + Math.min(speed, 24) * 0.012, ctx.currentTime, 0.08);
}
export function scratchEnd() {
  if (pen) pen.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
}

/** A soft paper tick when the pointer lands on a detail card. */
export function tick() {
  // A page that has not been clicked yet may not make sound: stay quiet rather than warn.
  if (!soundOn() || (navigator.userActivation && !navigator.userActivation.hasBeenActive)) return;
  const c = audioContext();
  if (!c) return;
  const length = Math.round(c.sampleRate * 0.09);
  const buffer = c.createBuffer(1, length, c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buffer;
  const high = c.createBiquadFilter();
  high.type = 'highpass';
  high.frequency.value = 3200;
  const gain = c.createGain();
  gain.gain.setValueAtTime(0.02, c.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.08);
  src.connect(high).connect(gain).connect(c.destination);
  src.start();
}
