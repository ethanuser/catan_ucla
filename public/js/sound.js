// The game's sounds. Most are short recordings in public/audio, played by name with fx().
// The dice and the claps are made here from bursts of noise, so no two rolls sound the same.
const { Kit } = window;
const NAMES = ["coffee", "spirit", "swipes", "books", "research", "card", "walk", "dorm", "landmark", "trade", "bank", "offer", "yes", "no",
  "turn", "start", "bruin", "trojan", "raid", "steal", "discard", "bus", "fair", "pass", "buy", "award", "passing", "win", "tick", "chat", "den", "longest", "end", "join", "undo",
  "guard", "senior", "duty", "send", "bumped", "locker", "march", "rivals", "safe", "painted", "pin", "academics", "athletics", "arts", "flag", "perk", "grants", "pennants", "tickets", // Rivalry Week
  "credit", "hours", "donor", "labs", "rooms", "key", "walkon", "transfer", "detour", "drill", "quiz", "scout", "crowd", "tailgate", "meet", "mic", "truck", "rush", "flyers", "soldout"]; // its perk cards
const clips = {}, last = {}, recent = [];
let ctx, out, noise, asked;

export const heard = []; // the latest clips played, for tests
function start() {
  if (ctx) return;
  ctx = new AudioContext();
  out = ctx.createDynamicsCompressor(); // a limiter, so sounds that overlap don't crackle
  out.threshold.value = -8; out.knee.value = 4; out.ratio.value = 14; out.attack.value = 0.002; out.release.value = 0.12;
  out.connect(ctx.destination);
}

// Browsers only let sound start after a tap or key, so wake it up on the first one, and again after a phone pauses it.
const wake = () => { if (Kit.Sound.on) { start(); if (ctx.state !== "running") ctx.resume().catch(() => {}); load(); } };
for (const type of ["pointerup", "touchend", "keydown"]) addEventListener(type, wake, { capture: true, passive: true });

export function load() { // fetched once, when the first game or lobby opens
  if (asked || !Kit.Sound.on) return;
  asked = true;
  const decoder = new OfflineAudioContext(1, 1, 44100);
  for (const name of NAMES) fetch(`audio/${name}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status))).then((b) => decoder.decodeAudioData(b)).then((clip) => (clips[name] = clip)).catch((e) => console.warn("sound", name, e));
}

// Play a clip. gain: 1 is as recorded. wait: seconds from now. Repeats closer than a blink are dropped.
export function fx(name, { gain = 1, wait = 0 } = {}) {
  if (!Kit.Sound.on || !clips[name] || ctx?.state !== "running") return;
  const at = ctx.currentTime + wait;
  if (Math.abs(at - (last[name] ?? -1)) < 0.07) return;
  if (gain < 1 && recent.length > 2 && ctx.currentTime - recent[0] < 0.4) return; // with quick bots, other people's moves would pile up
  if (gain < 1) { recent.push(ctx.currentTime); if (recent.length > 3) recent.shift(); }
  last[name] = at;
  const src = ctx.createBufferSource(), g = ctx.createGain();
  src.buffer = clips[name];
  g.gain.value = gain * Kit.Sound.volume * 1.2;
  src.connect(g).connect(out);
  src.start(at);
  heard.push(name);
  if (heard.length > 40) heard.shift();
}

function audio() {
  if (!Kit.Sound.on || ctx?.state !== "running") return null;
  if (!noise) {
    noise = ctx.createBuffer(1, ctx.sampleRate * 0.4, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return ctx;
}

function burst(at, { freq, q = 1, len, gain }) {
  const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = noise;
  f.type = "bandpass"; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(gain * (Kit.Sound.volume ?? 0.5), at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  src.connect(f).connect(g).connect(out);
  src.start(at, Math.random() * 0.2, len);
}

export function dice() {
  if (!audio()) return;
  const t = ctx.currentTime;
  for (const d of [0, 0.07, 0.13, 0.24, 0.33, 0.47]) burst(t + d, { freq: 1500 + Math.random() * 1400, q: 3, len: 0.045, gain: 0.7 - d });
}
// Eight even claps, a crowd's worth each.
export function eightClap(wait = 0) {
  if (!audio()) return;
  const t = ctx.currentTime + 0.05 + wait;
  for (let i = 0; i < 8; i++) for (let k = 0; k < 4; k++) burst(t + i * 0.24 + Math.random() * 0.022, { freq: 1100 + Math.random() * 900, q: 1.1, len: 0.08, gain: 0.35 });
}
