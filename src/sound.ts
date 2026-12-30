import clips from './data/clips.json';

/** The page sounds. The keyboard is a recording (Mechvibes, CC BY 4.0), the rest is made here in the browser. */
let ac: AudioContext | null = null, dry: GainNode, band: GainNode, wet: ConvolverNode, noise: AudioBuffer;
export let on = false;
const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);
const tape: Record<string, { b: AudioBuffer, at: number }> = {}; let loading: Promise<unknown> | null = null;
/** Turns the recordings into sound once, and finds where each one really starts. */
function load(c: BaseAudioContext) { return loading ||= Promise.all(Object.entries(clips as Record<string, string>).map(async ([k, v]) => { const raw = Uint8Array.from(atob(v), x => x.charCodeAt(0)); try { const b = await c.decodeAudioData(raw.buffer), d = b.getChannelData(0); let i = 0; while (i < d.length && Math.abs(d[i]) < (k[0] === 'k' ? .012 : .006)) i++; tape[k] = { b, at: Math.max(0, i / b.sampleRate - .002) }; } catch { /* that one stays silent */ } })); }

function wake(ctx?: BaseAudioContext) {
  const c = (ctx ?? new AudioContext()) as AudioContext;
  dry = c.createGain(); dry.gain.value = .62; band = c.createGain(); band.connect(dry);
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

/* the recordings */
const clip = (t: number, k: string, v: number, rate = 1, room = 0) => { const c = tape[k]; if (!c) return 0; const s = ac!.createBufferSource(), g = ac!.createGain(); s.buffer = c.b; s.playbackRate.value = rate; g.gain.value = v; s.connect(g).connect(dry); if (room) { const w = ac!.createGain(); w.gain.value = room; g.connect(w).connect(wet); } s.start(t, c.at); return (c.b.duration - c.at) / rate; };
/** A key you press yourself: the clean recording, quiet, past the effects. */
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
};
const clamp01 = (x: number) => Math.max(0, Math.min(1, x || 0));

const NOTE = [60, 62, 64, 65, 67, 69, 72, 74, 76, 77];
