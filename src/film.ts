import { Stage, scene, pal, clamp } from './draw';
import { cutter, rgb } from './gl';
import * as sound from './sound';

const MODE = [3, 2, 3, 0, 1, 0, 3, 1, 0, 2, 0], TURN = 1.25;
export const END = 10 * sound.SCENE + 7;

/** Plays the eleven scenes. The picture follows the clock of the music, so every cut lands on a beat. */
export function film(cv: HTMLCanvasElement, dark: () => boolean, onEnd: () => void, onTitle: (b: number) => void) {
  const now = new Stage(document.createElement('canvas')), old = new Stage(document.createElement('canvas')), cut = cutter(cv), flat = cut ? null : cv.getContext('2d');
  let live = false, t0 = 0, loud = false, lastC = -1, lastW = 0, held = -1;
  const touch = matchMedia('(pointer:coarse)').matches; let sharp = touch ? 1.5 : 1.75, slow = 0, lastN = 0;
  const size = () => { const w = cv.clientWidth, h = cv.clientHeight; if (!w) return; const d = Math.min(devicePixelRatio || 1, sharp); now.size(w, h, d); old.size(w, h, d); cv.width = now.cv.width; cv.height = now.cv.height; held = -1; };
  const show = (b: number) => {
    const c = pal(dark()), n = clamp(Math.floor(b / sound.SCENE), 0, 10), l = b - n * sound.SCENE, p = n ? clamp(l / TURN) : 1; scene(now, n, l, c);
    if (p < 1 && held !== n) { scene(old, n - 1, 7.99, c); held = n; if (cut) cut.put(1, old.cv); }
    if (cut) { cut.put(0, now.cv); cut.set(p < 1 ? MODE[n] : 2, p, n * 3.7, rgb(c.U), rgb('#0a0a0a')); } else flat!.drawImage(now.cv, 0, 0);
    onTitle(b - 80);
  };
  const beat = () => {
    const w = (performance.now() - t0) / 1000; if (!loud) return w / sound.BEAT;
    const c = sound.clock(); if (c !== lastC) { lastC = c; lastW = w; } else if (w - lastW > .6) { loud = false; t0 = performance.now() - Math.max(0, c) * 1000; }   // no working speakers: carry on without them
    return c / sound.BEAT;
  };
  /** A slow device gets a slightly softer picture instead of a jumpy one. */
  const pace = (n: number) => { const d = n - lastN; lastN = n; if (d > 200) return; slow = slow * .94 + d * .06; if (slow > 26 && sharp > 1) { sharp = Math.max(1, sharp * .82); slow = 14; size(); } };
  const loop = (n: number) => { if (!live) return; pace(n); const b = beat(); if (b >= END) { live = false; onEnd(); return; } show(Math.max(0, b)); requestAnimationFrame(loop); };
  return { size, show, beat, play() { size(); t0 = performance.now() + 120; loud = sound.on; lastC = -1; lastW = 0; if (loud) sound.play(); live = true; requestAnimationFrame(loop); }, /** Sound turned on half way: start the music from this moment. */
    join() { if (loud || !live) return; const b = beat(); sound.play(-b * sound.BEAT); loud = true; },
    stop() { live = false; sound.stop(); }, get live() { return live; } };
}
