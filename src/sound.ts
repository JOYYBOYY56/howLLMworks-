import ids from './data/ids.json';
import clips from './data/clips.json';

/** The music is made here, in the browser, and its tune comes from the numbers of the words.
    Two things are recordings: the narrator (Kokoro, an open AI voice) and the keyboard (Mechvibes, CC BY 4.0). */
export const BEAT = 60 / 144;
let ac: AudioContext | null = null, dry: GainNode, band: GainNode, pump: GainNode, wet: ConvolverNode, noise: AudioBuffer, ear: AnalyserNode, timer = 0;
export let on = false;
const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);
const tape: Record<string, { b: AudioBuffer, at: number }> = {}; let loading: Promise<unknown> | null = null;
/** Turns the recordings into sound once, and finds where each one really starts. */
function load(c: BaseAudioContext) { return loading ||= Promise.all(Object.entries(clips as Record<string, string>).map(async ([k, v]) => { const raw = Uint8Array.from(atob(v), x => x.charCodeAt(0)); try { const b = await c.decodeAudioData(raw.buffer), d = b.getChannelData(0); let i = 0; while (i < d.length && Math.abs(d[i]) < (k[0] === 'k' ? .012 : k[0] === 'p' || k[0] === 'u' ? .006 : .03)) i++; tape[k] = { b, at: Math.max(0, i / b.sampleRate - .002) }; } catch { /* that one stays silent */ } })); }

function wake(ctx?: BaseAudioContext) {
  const c = (ctx ?? new AudioContext()) as AudioContext;
  dry = c.createGain(); dry.gain.value = .62; band = c.createGain(); band.connect(dry); pump = c.createGain(); pump.connect(band);
  ear = c.createAnalyser(); ear.fftSize = 1024; ear.smoothingTimeConstant = .55; dry.connect(ear);
  const squash = c.createDynamicsCompressor(); squash.threshold.value = -12; squash.ratio.value = 4; squash.attack.value = .006; squash.release.value = .1;
  const soft = c.createWaveShaper(), bend = new Float32Array(1025), low = c.createGain(); for (let i = 0; i < 1025; i++) { const x = (i / 512 - 1) * 1.6; bend[i] = Math.tanh(x) * .93; } soft.curve = bend; low.gain.value = .78;
  dry.connect(squash).connect(low).connect(soft).connect(c.destination);
  wet = c.createConvolver(); const n = c.sampleRate * 1.5 | 0, r = c.createBuffer(2, n, c.sampleRate);
  for (let k = 0; k < 2; k++) { const d = r.getChannelData(k); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 4; }
  wet.buffer = r; const w = c.createGain(); w.gain.value = .2; wet.connect(w).connect(band);
  noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  load(c); return ac = c;
}
export function unlock() { if (!ac) wake(); ac!.resume(); on = true; }
export function silence() { on = false; }

const env = (t: number, peak: number, a: number, d: number) => { const g = ac!.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); return g; };
const osc = (type: OscillatorType, f: number, t: number, len: number, off = 0) => { const o = ac!.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = off; o.start(t); o.stop(t + len); return o; };
const hiss = (t: number, len: number, type: BiquadFilterType, from: number, to = from, q = 1) => { const s = ac!.createBufferSource(), f = ac!.createBiquadFilter(); s.buffer = noise; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(from, t); if (to !== from) f.frequency.exponentialRampToValueAtTime(to, t + len); s.connect(f); s.start(t, Math.random()); s.stop(t + len); return f; };
const lp = (t: number, from: number, to: number, d: number, q = 1) => { const f = ac!.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = q; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + d); return f; };
const curve = (k: number) => { const c = new Float32Array(257); for (let i = 0; i < 257; i++) c[i] = Math.tanh((i / 128 - 1) * k); return c; }, HARD = curve(2.6);

/* the recordings */
const clip = (t: number, k: string, v: number, rate = 1, room = 0) => { const c = tape[k]; if (!c) return 0; const s = ac!.createBufferSource(), g = ac!.createGain(); s.buffer = c.b; s.playbackRate.value = rate; g.gain.value = v; s.connect(g).connect(dry); if (room) { const w = ac!.createGain(); w.gain.value = room; g.connect(w).connect(wet); } s.start(t, c.at); return (c.b.duration - c.at) / rate; };
/** One real key of a mechanical keyboard. Never the same key twice in a row. */
let lastKey = 0; const type = (t: number, v = .5) => { lastKey = (lastKey + 1 + Math.floor(Math.random() * 6)) % 8; clip(t, 'k' + lastKey, v * 1.4 * (.85 + Math.random() * .3), .97 + Math.random() * .06); };
/** The narrator. The music steps back while she speaks. */
const say = (t: number, k: string, v = 1.15) => { const d = clip(t, k, v, 1, .35); if (!d) return; band.gain.setTargetAtTime(.5, Math.max(ac!.currentTime, t - .03), .015); band.gain.setTargetAtTime(1, t + d, .06); };

/* the instruments */
const kick = (t: number, v = .74) => { const o = osc('sine', 170, t, .32), s = ac!.createWaveShaper(), g = env(t, v, .001, .27); s.curve = HARD; o.frequency.exponentialRampToValueAtTime(52, t + .055); o.frequency.exponentialRampToValueAtTime(43, t + .28); o.connect(s).connect(g).connect(band); hiss(t, .02, 'highpass', 3200).connect(env(t, v * .5, .001, .014)).connect(band);
  pump.gain.setValueAtTime(.18, t); pump.gain.linearRampToValueAtTime(1, t + BEAT * .72); };
const clap = (t: number, v = .8) => { for (const d of [0, .011, .023]) hiss(t + d, .03, 'bandpass', 1700, 1500, .8).connect(env(t + d, v * .7, .001, .012)).connect(band); const g = env(t + .028, v, .001, .13); hiss(t + .028, .18, 'bandpass', 1650, 1300, .7).connect(g).connect(band); g.connect(wet); };
const hat = (t: number, v = .12, d = .035) => hiss(t, d + .03, 'highpass', 8600).connect(env(t, v, .001, d)).connect(band);
const crash = (t: number, v = .34) => { const g = env(t, v, .002, 1.5); hiss(t, 1.6, 'highpass', 5200, 3600).connect(g).connect(band); g.connect(wet); };
/** Rolling bass. */
const bass = (t: number, m: number, v = .34, d = .12) => { const f = lp(t, 1100, 150, d, 5), g = env(t, v, .003, d); osc('sawtooth', hz(m), t, d + .05).connect(f); osc('square', hz(m), t, d + .05, 8).connect(f); f.connect(g).connect(pump); const o = osc('sine', hz(m - 12 < 26 ? m : m - 12), t, d + .05), h = env(t, v * .7, .003, d); o.connect(h).connect(pump); };
/** Wide bright chord. */
const stab = (t: number, ms: number[], v = .12, d = .2, open = 5200) => { const f = lp(t, open, 420, d, 2), g = env(t, v, .003, d); for (const m of ms) for (const x of [-12, 11]) osc('sawtooth', hz(m), t, d + .05, x).connect(f); f.connect(g); g.connect(pump); g.connect(wet); };
/** The lead. This is what plays the numbers. */
const lead = (t: number, m: number, v = .13, d = .15) => { for (const [dt, k] of [[0, 1], [BEAT * .75, .34]]) { const f = lp(t + dt, 4600 * (k > .9 ? 1 : .6), 700, d, 3), g = env(t + dt, v * k, .002, d); osc('sawtooth', hz(m), t + dt, d + .04, -7).connect(f); osc('square', hz(m), t + dt, d + .04, 7).connect(f); f.connect(g).connect(pump); } };
const pad = (t: number, ms: number[], d: number, v = .035) => { const f = lp(t, 500, 2600, d, 1), g = ac!.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .1); g.gain.setValueAtTime(v, t + d * .85); g.gain.linearRampToValueAtTime(0, t + d); for (const m of ms) for (const x of [-9, 9]) osc('sawtooth', hz(m), t, d, x).connect(f); f.connect(g); g.connect(pump); g.connect(wet); };
/** A rush upwards before a drop: wind, and a drum roll that keeps doubling. */
const rise = (t: number, beats: number, v = .2) => { const d = beats * BEAT, g = ac!.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + d * .97); g.gain.linearRampToValueAtTime(0, t + d); hiss(t, d, 'bandpass', 500, 8500, 1.2).connect(g).connect(band); for (let b = 0; b < beats; b += b < beats / 2 ? .5 : b < beats - 1 ? .25 : .125) clap(t + b * BEAT, .1 + .22 * b / beats); };
export const boom = (t: number, v = 1, d = .9) => { const o = osc('sine', 150, t, d + .1), s = ac!.createWaveShaper(), g = env(t, v, .002, d); s.curve = HARD; o.frequency.exponentialRampToValueAtTime(46, t + .1); o.frequency.exponentialRampToValueAtTime(30, t + d); o.connect(s).connect(g).connect(band); const h = env(t, v * .35, .002, .3); hiss(t, .34, 'lowpass', 6000, 240).connect(h).connect(band); h.connect(wet); };
const snip = (t: number, v = .26) => { for (const d of [0, .055]) hiss(t + d, .04, 'highpass', 5200 + d * 30000, 7000).connect(env(t + d, d ? v : v * .6, .002, .028)).connect(dry); };

/** A key you press yourself: the clean recording, quiet, past the effects the music goes through. */
const tap = (k: string, v: number) => { const c = tape[k]; if (!c) return; const s = ac!.createBufferSource(), g = ac!.createGain(); s.buffer = c.b; s.playbackRate.value = .98 + Math.random() * .04; g.gain.value = v * (.9 + Math.random() * .2); s.connect(g).connect(ac!.destination); s.start(now(), c.at); };
/* small sounds for the page: a soft low "dub", with a different little top for each thing you do */
const now = () => ac!.currentTime + .003, ready = () => on && !!ac;
const dub = (t: number, v = .4, f = 74, d = .13) => { const o = osc('sine', f * 2.1, t, d + .05), g = env(t, v * .7, .002, d); o.frequency.exponentialRampToValueAtTime(f, t + .035); o.connect(g).connect(dry); };
const pop = (t: number, m: number, v = .1, d = .09) => { const o = osc('triangle', hz(m), t, d + .04), g = env(t, v, .002, d); o.connect(g).connect(dry); g.connect(wet); };
const swish = (t: number, up: boolean, v = .09) => { const g = ac!.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .06); g.gain.exponentialRampToValueAtTime(.0001, t + .2); hiss(t, .22, 'bandpass', up ? 700 : 3200, up ? 3200 : 700, 1.3).connect(g).connect(dry); };
const KEYS = .13; let lastTap = 0, down = false;
export const ui = {
  /** Any button. */
  tick() { if (ready()) dub(now(), .42); },
  press() { if (ready()) { clip(now(), 'k9', .7); dub(now(), .7, 52, .3); } },
  /** A tiny touch when the pointer arrives on something you can press. */
  over() { if (ready()) hiss(now(), .02, 'bandpass', 3400, 3000, 3).connect(env(now(), .05, .001, .01)).connect(dry); },
  /** One typed character, on a real mechanical keyboard. */
  key(ch: string) { if (!ready()) return; if (ch === ' ') lastTap = 6; else if (ch === '\n') lastTap = 7; else if (ch === '') lastTap = 8; else lastTap = (lastTap % 6 + 1 + Math.floor(Math.random() * 4)) % 6; tap('p' + (lastTap === 8 ? 2 : lastTap), KEYS); down = true; },
  /** The key coming back up. */
  up() { if (ready() && down) { down = false; tap('u' + (lastTap === 8 ? 2 : lastTap), KEYS); } },
  /** A slider or a graph being moved: one notch, higher for more. */
  note(x: number, v = .1) { if (ready()) { const t = now(); pop(t, 57 + Math.round(clamp01(x) * 19), v, .05); dub(t, v * 1.3, 70, .05); } },
  /** A word you press. */
  word(x: number) { if (ready()) { const t = now(); dub(t, .36); pop(t + .01, NOTE[Math.round(clamp01(x) * 9)] + 12, .11, .16); } },
  /** A word being added. */
  add(n = 1) { if (ready()) for (let i = 0; i < n; i++) { const t = now() + i * .075; dub(t, .34, 74 + i * 7, .1); pop(t, NOTE[i + 2] + 12, .08); } },
  /** Saved, or something opened. */
  good() { if (ready()) { const t = now(); dub(t, .4); pop(t, 69, .1, .1); pop(t + .08, 76, .1, .22); } },
  /** Cleared, deleted, taken back. */
  back() { if (ready()) { const t = now(); swish(t, false); dub(t + .07, .42, 58, .16); } },
  flip(up: boolean) { if (ready()) { const t = now(); swish(t, up); dub(t + .06, .4, up ? 88 : 60); } },
  /** The title of a part landing as you scroll to it. */
  land() { if (ready()) { const t = now(); swish(t, true, .06); dub(t + .16, .62, 46, .42); } },
  /** Zeros and ones under the pointer. */
  bit(one: boolean) { if (ready()) { const o = osc('sine', one ? 1500 : 900, now(), .03), g = env(now(), .028, .001, .016); o.connect(g).connect(dry); } },
  word1() { if (ready()) hiss(now(), .02, 'bandpass', 2200, 1800, 2).connect(env(now(), .07, .001, .014)).connect(dry); },
  wipe() { if (ready()) { const t = now(); snip(t, .22); snip(t + .12, .22); dub(t + .3, .7, 48, .35); } },
};
const clamp01 = (x: number) => Math.max(0, Math.min(1, x || 0));

/* The tune is the sentence itself. "tell me a story" is 145692, 668, 261 and 4869 inside GPT-5.
   That is sixteen digits: one for every half beat of a scene. Each digit is a note in D minor. */
const DIGITS = (ids.say as [string, number][]).map(x => String(x[1])), TUNE = DIGITS.join('').split('').map(Number), NOTE = [60, 62, 64, 65, 67, 69, 72, 74, 76, 77];
const ROOT = [38, 34, 41, 36], CHORD = [[62, 65, 69], [58, 65, 70], [60, 65, 69], [60, 64, 67]];     // Dm, B flat, F, C
export const SCENES = 11, SCENE = 8;           // eleven scenes of eight beats
function step(s: number, t: number) {
  const beat = s / 4, sc = Math.floor(beat / SCENE), b = beat - sc * SCENE, h = (s % 32) / 2, q = s % 4, c = sc % 4, root = ROOT[c], chord = CHORD[c], tune = NOTE[TUNE[Math.floor(h)]];
  if (sc === 0) {                                                                    // four words land, then the narrator says them
    if (b < 4) { if (q === 0) { kick(t); boom(t, .7, .4); stab(t, [50, 57, 62], .13, .22); if (b === 0) crash(t, .15); } else if (b > 3) type(t, .5); return; }
    if (b === 4) say(t + .02, 'tell'); if (b < 6.8 && s % 2 === 0) type(t, .42); if (b === 7) { clip(t, 'k9', 1); boom(t, .9, .6); } return;
  }
  if (sc === 1) {                                                                    // holding its breath
    if (b === 0) { crash(t); boom(t, .9, 1.2); pad(t, chord.map(m => m - 12), 7.4 * BEAT, .05); } if (b < 7.5) { if (q === 0) kick(t, b < 4 ? .55 : .75); hat(t, q === 2 ? .32 : .13); if (q) bass(t, root, .1 + b * .022, .09); } if (b === 4) rise(t, 3.5, .24); return;
  }
  if (sc === 10) {                                                                   // the name
    if (b === 0) { crash(t, .3); boom(t, 1.15, 2.6); stab(t, [50, 57, 62, 65, 69], .17, 2.4, 6500); pad(t, [50, 57, 62, 65, 69], 6.4 * BEAT, .04); }
    if (b === .75) say(t, 'name', 1.25); if (b === 4.5) { kick(t); boom(t, .8, 1.6); stab(t, [50, 62, 69, 74], .13, 1.2); } if (h % 1 === 0 && b >= 5 && b < 8) lead(t, tune + 12, .06 * (8 - b) / 3, .2); return;
  }
  if (sc === 9 && b < 4) { if (b === 0) { say(t + .01, 'robot'); } if (b < 3 && q === 0) { kick(t); boom(t, .7, .4); stab(t, chord, .1, .2); } if (b === 3) rise(t, 1, .2); return; }     // three words, then a breath
  if (sc === 8 && b >= 7) { if (b === 7) { say(t + .01, 'about'); boom(t, .8, .5); } return; }
  const top = sc === 9 ? b - 4 : b, gap = b >= 7.5 && (sc === 3 || sc === 6 || sc === 7);                          // everything stops for half a beat before the big changes
  if (top === 0) { crash(t); boom(t, .7, .7); if (sc !== 9) snip(t, .16); }
  if (gap) return;
  if (q === 0) kick(t); if (q === 2) hat(t, .5, .1); hat(t, q === 0 ? .1 : .19); if (b % 2 === 1) clap(t, .85);
  if (q) bass(t, b >= 6 && q === 3 ? root + 12 : root, .27); if (sc > 5 && q === 3) bass(t + BEAT / 8, root, .22, .06);
  const HITS = sc % 2 ? [0, .75, 1.5, 2.5, 3.25] : [.5, 1.25, 2.5, 3.5]; if (HITS.includes(b % 4)) stab(t, chord, .26, sc > 5 ? .24 : .17, 5200 + sc * 350);
  if (h % 1 === 0 && sc !== 2) lead(t, tune + (sc > 6 ? 12 : 0), .21); else if (sc > 4 && q % 2) lead(t, tune + 12, .09, .08);
  if (sc === 4 && (b === 1 || b === 2 || b === 3)) { snip(t, .42); boom(t, .7, .35); }
  if (sc === 5 && b < 2) type(t, .4);                                               // the number reels
  if (sc % 2 && b === 6 && sc !== 9) rise(t, gap ? 1 : sc === 5 ? 2 : 1.5, .16);
}
let start = 0;
export function play(delay = .12) {
  if (!ac) wake(); start = ac!.currentTime + delay; let s = Math.max(0, Math.ceil(-delay / BEAT * 4)); clearInterval(timer);
  const run = () => { while (s < SCENES * SCENE * 4 && start + s * BEAT / 4 < ac!.currentTime + .35) { const t = start + s * BEAT / 4; if (on) step(s, Math.max(t, ac!.currentTime)); s++; } if (s >= SCENES * SCENE * 4) clearInterval(timer); };
  run(); timer = window.setInterval(run, 60);
}
const bins = new Uint8Array(512);
/** How loud each part of the voice is right now, for the bars in the animation. */
export function voice(n: number): number[] | null { if (!on || !ac || ac.state !== 'running') return null; ear.getByteFrequencyData(bins); return Array.from({ length: n }, (_, i) => { const a = Math.floor(3 + (i / n) ** 1.7 * 85), b = Math.max(a + 1, Math.floor(3 + ((i + 1) / n) ** 1.7 * 85)); let m = 0; for (let j = a; j < b; j++) m = Math.max(m, bins[j]); return (m / 255) ** 1.6; }); }
export const clock = () => ac ? ac.currentTime - start : 0;
export function stop() { clearInterval(timer); if (ac && dry) { const d = dry, c = ac; d.gain.setTargetAtTime(0, c.currentTime, .08); setTimeout(() => { if (dry === d) { d.gain.cancelScheduledValues(c.currentTime); d.gain.setTargetAtTime(.62, c.currentTime, .02); } }, 700); } }
/** Renders the score without speakers. Only the tests use it. */
/** Renders the score without speakers. Only the tests use it. */
export async function bounce(from = 0, scenes = SCENES) { const o = new OfflineAudioContext(2, 44100 * (scenes * SCENE * BEAT + 1.4), 44100); const keep = [ac, dry, band, pump, wet, ear, noise] as const; wake(o); await loading; for (let s = 0; s < scenes * SCENE * 4; s++) step(s + from * SCENE * 4, .1 + s * BEAT / 4); const b = await o.startRendering(); if (keep[0]) [ac, dry, band, pump, wet, ear, noise] = keep; else ac = null; return b.getChannelData(0); }
