import ids from './data/ids.json';
import { voice } from './sound';

export interface Pal { P: string; K: string; U: string; W: string; G: string }
export const pal = (dark: boolean): Pal => dark ? { P: '#0a0a0a', K: '#f3f3f0', U: '#2036ff', W: '#ffffff', G: '#8f8f89' } : { P: '#f3f3f0', K: '#0a0a0a', U: '#2036ff', W: '#ffffff', G: '#6d6d67' };
export const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const k = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
export const expo = (x: number) => x >= 1 ? 1 : 1 - 2 ** (-10 * x);
export const io = (x: number) => x < .5 ? 8 * x ** 4 : 1 - (-2 * x + 2) ** 4 / 2;
const e = (t: number, a: number, b: number) => expo(k(t, a, b)), s = (t: number, a: number, b: number) => io(k(t, a, b));
const mix = (a: number, b: number, x: number) => a + (b - a) * x;
export const rnd = (i: number, j = 0) => { const x = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return x - Math.floor(x); };
const SAY = ids.say.map(x => x[0] as string), NUM = ids.say.map(x => x[1] as number), LINE = SAY.join(' ');
const FONT = 'Geist,system-ui,sans-serif', TR = -.065;

export class Stage {
  g: CanvasRenderingContext2D; W = 1; H = 1; D = 1;
  constructor(public cv: HTMLCanvasElement) { this.g = cv.getContext('2d', { alpha: false })!; }
  size(w: number, h: number, d = Math.min(devicePixelRatio || 1, 1.75)) { this.W = w; this.H = h; this.D = d; this.cv.width = Math.round(w * d); this.cv.height = Math.round(h * d); }
  get tall() { return this.H > this.W; }
  get m() { return Math.max(18, this.W * .028); }
  start(bg: string) { this.g.setTransform(this.D, 0, 0, this.D, 0, 0); this.g.globalAlpha = 1; this.box(0, 0, this.W, this.H, bg); }
  box(x: number, y: number, w: number, h: number, c: string) { this.g.fillStyle = c; this.g.fillRect(x, y, w, h); }
  font(z: number, w = 800, tr = TR) { this.g.font = `${w} ${z}px ${FONT}`; try { (this.g as any).letterSpacing = `${tr * z}px`; } catch { /* older Safari */ } }
  wid(t: string, z: number, w = 800, tr = TR) { this.font(100, w, tr); return this.g.measureText(t).width * z / 100; }
  fit(t: string, mw: number, mh: number, w = 800, tr = TR) { return Math.min(mw / this.wid(t, 1, w, tr), mh / .76); }
  type(t: string, x: number, y: number, z: number, c: string, al: CanvasTextAlign = 'left', w = 800, tr = TR) { this.font(z, w, tr); this.g.textAlign = al; this.g.textBaseline = 'alphabetic'; this.g.fillStyle = c; this.g.fillText(t, al === 'center' ? x + tr * z / 2 : x, y); }
  /** Text that rises out of a hidden edge. */
  lift(t: string, x: number, y: number, z: number, c: string, p: number, w = 800, tr = TR, out = 0) { if (p <= 0 || out >= 1) return; const g = this.g; g.save(); g.beginPath(); g.rect(x - z * .12, y - z * .86, this.wid(t, z, w, tr) + z * .3, z * 1.12); g.clip(); this.type(t, x, y + (1 - p) * z * 1.05 - out * z * 1.15, z, c, 'left', w, tr); g.restore(); }
  /** One line at the bottom that says what is happening. */
  say(t: string, b: number, a: number, z1: number, bg: string, c: string) {
    if (b < a || b > z1) return; const { W, H, m } = this, z = clamp(W * .034, 23, H * .058), sp = z * .24, lines: string[][] = [[]]; let w = 0;
    for (const x of t.split(' ')) { const q = this.wid(x, z, 700, -.045) + sp; if (w + q > W - m * 2) { lines.push([]); w = 0; } lines.at(-1)!.push(x); w += q; }
    const h = lines.length * z * 1.16 + m * 1.5; this.box(0, H - h, W, h, bg); let n = 0;
    lines.forEach((l, i) => { let x = m; const y = H - m * .95 - (lines.length - 1 - i) * z * 1.16; for (const o of l) { this.lift(o, x, y, z, c, e(b, a + n * .07, a + n * .07 + .8), 700, -.045, io(k(b, z1 - .5, z1))); x += this.wid(o, z, 700, -.045) + sp; n++; } });
  }
  get floor() { return this.H * (this.tall ? .84 : .845); }
}

const MAP: [number, number, string[], number][] = [[0, 0, ['story', 'tale', 'novel', 'book', 'poem', 'plot'], 1], [-1050, -430, ['tell', 'say', 'speak', 'ask', 'talk'], 0], [980, 520, ['me', 'you', 'us', 'them'], 0], [1120, -560, ['cat', 'dog', 'tiger', 'bird'], 0], [-1000, 560, ['rice', 'bread', 'mango', 'tea'], 0], [80, -960, ['code', 'data', 'chip', 'robot'], 0], [40, 980, ['rain', 'river', 'sea', 'cloud'], 0]];
const NEXT: [string, number][] = [['about', 71], ['of', 12], ['with', 9], ['from', 8]];
export const odds = (T: number) => { const x = NEXT.map(n => (n[1] / 71) ** (1 / T)), z = x.reduce((a, b) => a + b, 0); return x.map(v => v / z); };
export const arrow = (st: Stage, x: number, y: number, z: number, c: string) => { const g = st.g; g.strokeStyle = c; g.lineWidth = z * .16; g.lineCap = 'butt'; g.lineJoin = 'miter'; g.beginPath(); g.moveTo(x + z, y - z * .7); g.lineTo(x + z, y); g.lineTo(x, y); g.moveTo(x + z * .42, y - z * .4); g.lineTo(x + .06 * z, y); g.lineTo(x + z * .42, y + z * .4); g.stroke(); };

function columns(st: Stage, b: number, five: boolean, c: Pal) {
  const { W, H, g, m } = st, fl = st.floor, share = [.29, .22, .13, .36], X = [0, .29, .51, .64].map(v => v * W), z = Math.min(...SAY.map((w, i) => st.fit(w, share[i] * W - m * 1.7, H * .3))), sp = st.wid(' ', z);
  st.start(c.P); let nx = m; const raw = SAY.map(w => { const x = nx; nx += st.wid(w, z) + sp; return x; });
  const bl = five ? 1 : e(b, 4, 4.8); if (bl > 0) st.box(X[3], fl * (1 - bl), W, fl * bl, c.U);
  let push = 0; const base = fl * mix(.52, .34, five ? s(b, 0, 1) : 0);
  SAY.forEach((w, i) => {
    const q = five ? 1 : i ? e(b, i, i + .7) : e(b, 1, 1.7), px = X[i] + m * .6; if (i && q > 0) push = Math.max(0, mix(0, px - raw[i], q));
    const x = q > 0 ? mix(raw[i] + (i > 1 && !five ? Math.max(0, X[i - 1] + m * .6 - raw[i - 1]) * (b >= i - 1 ? 1 - q : 0) * 0 : 0), px, q) : raw[i] + push, dy = five ? 0 : [0, .05, -.04, .02][i] * H * q * (1 - s(b, 6, 7)), col = i === 3 && bl > .4 ? c.W : c.K;
    if (i && q > 0) st.box(X[i] - 1.5, 0, 3, fl * q, c.K);
    st.type(w, x, base + dy, z, col);
    if (!five && i && b > i && b < i + .5) { g.globalAlpha = 1 - (b - i) * 2; st.box(X[i] - 14 * (1 - (b - i) * 2), 0, 28 * (1 - (b - i) * 2), fl, c.U); g.globalAlpha = 1; }
    if (five) { const n = String(NUM[i]), nz = st.fit('8'.repeat(n.length), share[i] * W - m * 1.15, H * .26), p = e(b, .3 + i * .5, .9 + i * .5); if (p > 0) { const roll = b < 1.1 + i * .5; st.lift(roll ? String(Math.floor(10 ** (n.length - 1) * (1 + rnd(i, Math.floor(b * 14)) * 8.9))) : n, px, fl * .34 + H * .08 + nz * .74, nz, col, p); } }
  });
  return { fl, X };
}

/** Bars that move with the voice while it says a word. Without sound they follow the beat. */
function mouth(st: Stage, b: number, col: string) { const { W, H } = st, n = st.tall ? 15 : 27, w = W / n, v = voice(n), f = b % 1; st.g.fillStyle = col; for (let i = 0; i < n; i++) { const q = v ? v[i] : Math.exp(-f * 3.2) * (.25 + .75 * rnd(i, Math.floor(b * 9))) * Math.sin(Math.PI * (i + .5) / n), h = Math.max(4, q * H * .13); st.g.fillRect(i * w + w * .1, H - h, w * .8, h); } }

const scenes: ((st: Stage, b: number, c: Pal, quiet?: boolean) => void)[] = [
  (st, b, c) => { // you type, one word a beat
    const { W, H, m } = st; if (b < 4) { const i = Math.floor(b), q = e(b - i, 0, .55), bg = [c.P, c.K, c.U, c.P][i], fg = [c.K, c.P, c.W, c.K][i]; st.start(bg); const z = st.fit(SAY[i], W * .94, H * .86) * mix(1.45, 1, q); st.type(SAY[i], W / 2, H / 2 + z * .27, z, fg, 'center'); mouth(st, b, i === 2 ? c.W : c.U); return; }
    st.start(c.P); const z = st.fit(LINE + 'i', W - m * 2, H * .3), y = H * .42, p = e(b, 4, 4.7); st.lift(LINE, m, y, z, c.K, p); if (b % 1 < .55 || b > 7) st.box(m + st.wid(LINE, z) + z * .03, y - z * .78, z * .07, z * .95, c.U);
    const kw = clamp(W * .3, 170, 380), kh = kw * .46, d = kw * .055, pr = b >= 7 ? 1 : 0, en = e(b, 4.6, 5.4), x = W - m - kw, ky = mix(H + 20, H * (st.tall ? .56 : .55), en); st.box(x + d, ky + d, kw, kh, c.K); st.box(x + d * pr, ky + d * pr, kw, kh, c.U); st.type('Enter', x + d * pr + kw * .09, ky + d * pr + kh * .62, kh * .4, c.W); arrow(st, x + d * pr + kw * .7, ky + d * pr + kh * .55, kh * .27, c.W);
    st.say('You type something and press Enter.', b, 4.3, 8.4, c.P, c.K);
  },
  (st, b, c) => { // the question
    const { W, H, m } = st, L = ['What happens', 'in the next', 'second?']; st.start(c.K); const z = Math.min(...L.map(l => st.fit(l, W - m * 2, H * .24))); L.forEach((l, i) => st.lift(l, m, m + z * (.86 + i * .98), z, i === 2 ? c.U === c.P ? c.W : c.P : c.P, e(b, i, i + .8)));
    const t = (b / 8).toFixed(3), nz = st.fit('0.000 s', W * (st.tall ? .8 : .34), H * .2); st.box(0, H - m * .5, W * b / 8, m * .5, c.U); st.type(t + ' s', W - m, st.tall ? m + z * 2.9 + nz * 1.1 : m + z * 2.82, nz, c.U, 'right');
  },
  (st, b, c) => { // zeros and ones: your text as it really is stored
    const { W, m } = st, fl = st.floor, n = LINE.length, cell = Math.min((W - m * 2) / n, (fl - m * 1.6) / 9.6), x0 = (W - cell * n) / 2, y0 = m + cell * 1.15 + (fl - m - cell * 9.4) / 2, scan = Math.floor(b / .2); st.start(c.P);
    for (let i = 0; i < n; i++) { const p = e(b, i * .2, i * .2 + .5); if (p <= 0) continue; const hot = i === scan || b > 4 && rnd(i, Math.floor(b * 3)) > .84, bits = LINE.charCodeAt(i).toString(2).padStart(8, '0'); st.type(LINE[i], x0 + (i + .5) * cell, y0 - cell * .25, cell * .92, hot ? c.U : c.K, 'center');
      for (let j = 0; j < 8; j++) { const v = b < i * .2 + .45 + j * .05 ? rnd(i * 9 + j, Math.floor(b * 24)) > .5 : bits[j] === '1', h = cell * p, X = x0 + i * cell, Y = y0 + j * cell; if (v) st.box(X, Y, cell + .5, h + .5, hot ? c.U : c.K); if (cell > 15) st.type(v ? '1' : '0', X + cell / 2, Y + cell * .68, cell * .5, v ? hot ? c.W : c.P : c.G, 'center', 700, 0); } }
    st.say('First, it becomes zeros and ones.', b, .2, 8.4, c.P, c.K);
  },
  (st, b, c) => { // the chip
    const { W, H, m, g } = st, fl = st.floor, T = st.tall, sz = Math.min(W * (T ? .56 : .3), fl * (T ? .4 : .62)), cx = T ? W / 2 : W * .27, cy = T ? fl * .33 : fl * .52, h = sz / 2; st.start(c.K); const n = 9, pw = sz / n * .46, on = e(b, 0, 1);
    for (let s4 = 0; s4 < 4; s4++) for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * sz / n, L = (s4 % 2 ? H : W) * on, d = s4 < 2 ? 1 : -1; if (s4 % 2) st.box(cx + o - pw / 2, d > 0 ? cy : cy - L, pw, L, c.P); else st.box(d > 0 ? cx : cx - L, cy + o - pw / 2, L, pw, c.P);
      for (let j = 0; j < 4; j++) { const q = 1 - (b * .3 + rnd(i * 5 + s4, j)) % 1, r = h + q * Math.max(W, H) * .6; g.globalAlpha = k(b, .4, 1); if (s4 % 2) st.box(cx + o - pw / 2, cy + d * r, pw, pw * 2, c.U); else st.box(cx + d * r, cy + o - pw / 2, pw * 2, pw, c.U); g.globalAlpha = 1; } }
    st.box(cx - h * 1.06, cy - h * 1.06, sz * 1.06, sz * 1.06, c.K); st.box(cx - h, cy - h, sz, sz, c.P); const N = 11, u = sz * .88 / N; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const v = rnd(x * 31 + y, Math.floor(b * 5 + rnd(x, y) * 4)); if (v > .3) st.box(cx - h * .88 + x * u + u * .08, cy - h * .88 + y * u + u * .08, u * .84, u * .84, v > .72 ? c.U : c.K); }
    const tx = T ? 0 : W * .5, tw = W - tx, ty = T ? fl * .62 : fl * .3, th = fl - ty; st.box(tx, ty, tw, T ? th : fl * .46, c.P); const z = st.fit('175 billion', tw - m * 2, H * .2), q = expo(k(b, .8, 3.6)); st.type(`${Math.round(175 * q)} billion`, tx + m, ty + m * .6 + z * .8, z, c.U); const z2 = Math.min(z * .34, 40); st.lift('small sums for every word', tx + m, ty + m * .6 + z * .8 + z2 * 1.5, z2, c.K, e(b, 1.6, 2.6), 700, -.04); st.lift('in GPT-3 alone', tx + m, ty + m * .6 + z * .8 + z2 * 2.7, z2, c.K, e(b, 2, 3), 700, -.04);
    st.say('Then chips start doing maths.', b, .3, 8.4, c.K, c.P);
  },
  (st, b, c) => { columns(st, b, false, c); st.say('The AI cuts your words into pieces.', b, .3, 8.4, c.P, c.K); },
  (st, b, c) => { // numbers, and the shelf they come from
    const { W, m } = st, { fl } = columns(st, b, true, c), h = fl * .2, y = fl - h; st.box(0, y, W, h, c.K); const z = h * .3, S = ids.shelf as [number, string][], at = S.findIndex(x => x[1] === 'story'), gap = z * 1.1, w = S.map(([i, t]) => Math.max(st.wid(t, z), st.wid(String(i), z * .6, 500, 0)) + gap); let x = 0; const px = w.map(v => { const q = x; x += v; return q; }), off = mix(px[Math.min(S.length - 1, at + 16)] || 0, px[at] - W * .5 + w[at] / 2, s(b, 0, 4)) - 0;
    S.forEach(([i, t], j) => { const X = px[j] - off; if (X < -400 || X > W) return; const hit = j === at && b > 4; if (hit) st.box(X - gap / 2, y, w[j], h, c.U); st.type(t, X, y + h * .48, z, hit ? c.W : c.P); st.type(String(i), X, y + h * .8, z * .62, hit ? c.W : c.G, 'left', 500, 0); });
    st.say('Every piece has a number in its list of 199,998.', b, .3, 8.4, c.P, c.K);
  },
  (st, b, c, quiet) => { // places
    const { W, H, g } = st, fl = quiet ? H : st.floor; st.start(c.P); const u = Math.min(W, H * 1.5) / 1280, sc = u * mix(.36, 1.15, s(b, .3, 5)), a = b * .05 + (quiet ? 0 : -.3), X = (x: number, y: number) => W * (quiet && !st.tall ? .5 : .5) + (x * Math.cos(a) - y * Math.sin(a)) * sc, Y = (x: number, y: number) => fl / 2 + (x * Math.sin(a) + y * Math.cos(a)) * sc;
    g.strokeStyle = c.K; g.lineWidth = 1; g.globalAlpha = .16; for (let i = -14; i <= 14; i++) { g.beginPath(); g.moveTo(X(i * 180, -2600), Y(i * 180, -2600)); g.lineTo(X(i * 180, 2600), Y(i * 180, 2600)); g.moveTo(X(-2600, i * 180), Y(-2600, i * 180)); g.lineTo(X(2600, i * 180), Y(2600, i * 180)); g.stroke(); } g.globalAlpha = 1;
    MAP.forEach(([cx, cy, ws, main], n) => ws.forEach((w, i) => { const big = main && !i, an = i * 2.4 + n, r = i ? (main ? 255 : 190) + rnd(n, i) * (main ? 60 : 110) : main ? 0 : 60, px = cx + Math.cos(an) * r * 1.35, py = cy + Math.sin(an) * r, x = X(px, py), y = Y(px, py), z = (big ? 104 : main ? 54 : 46) * Math.max(sc, .32 * u), d = z * .26; if (x < -300 || x > W + 100 || y < -80 || y > H + 80) return; const L = e(b, 4 + i * .25, 4.7 + i * .25);
      if (main && i && L > 0) { g.strokeStyle = c.U; g.lineWidth = 5 * u; g.beginPath(); g.moveTo(X(0, 0), Y(0, 0)); g.lineTo(mix(X(0, 0), x, L), mix(Y(0, 0), y, L)); g.stroke(); } }));
    MAP.forEach(([cx, cy, ws, main], n) => ws.forEach((w, i) => { const big = main && !i, an = i * 2.4 + n, r = i ? (main ? 255 : 190) + rnd(n, i) * (main ? 60 : 110) : main ? 0 : 60, px = cx + Math.cos(an) * r * 1.35, py = cy + Math.sin(an) * r, x = X(px, py), y = Y(px, py), z = (big ? 104 : main ? 54 : 46) * Math.max(sc, .32 * u); if (x < -300 || x > W + 100 || y < -80 || y > H + 80) return;
      if (big) { const q = st.wid(w, z) + z * .5; st.box(x - q / 2, y - z * .62, q, z * 1.2, c.U); st.type(w, x, y + z * .2, z, c.W, 'center'); } else { const q = st.wid(w, z) + z * .3; st.box(x - z * .14, y - z * .5, q + z * .28, z, c.P); st.box(x - z * .14, y - z * .14, z * .28, z * .28, main && b > 4 ? c.U : c.K); st.type(w, x + z * .32, y + z * .24, z, c.K); } }));
    if (!quiet) st.say('Each number gets a place, near similar words.', b, .3, 8.4, c.P, c.K);
  },
  (st, b, c, quiet) => { // attention
    const { W, H, m, g } = st, fl = quiet ? H * .9 : st.floor, z = st.fit(LINE, W - m * 3, H * .2), y = fl * .8, sp = st.wid(' ', z); st.start(c.U); let x = m * 1.5; const P = SAY.map(w => { const q = st.wid(w, z), r = { x: x + q / 2, w: q, l: x }; x += q + sp; return r; }), A = [.46, .17, .09, .28];
    SAY.forEach((w, i) => { if (i < 3) { const p = e(b, 1 + (2 - i) * .7, 2 + (2 - i) * .7); if (p > 0) { const x0 = P[3].x, x1 = P[i].x, top = y - z * .95, h = Math.min(top - m - A[i] * z * .3, Math.abs(x0 - x1) * .62), N = 40; g.strokeStyle = c.W; g.lineWidth = 4 + A[i] * z * .55; g.beginPath(); for (let j = 0; j <= N * p; j++) { const a = Math.PI * j / N; g.lineTo((x0 + x1) / 2 + (x0 - x1) / 2 * Math.cos(a), top - Math.sin(a) * h); } g.stroke(); for (let j = 0; j < 3 && p >= 1; j++) { const a = Math.PI * (1 - (b * .22 + j / 3) % 1), d = 8 + A[i] * z * .22; st.box((x0 + x1) / 2 + (x0 - x1) / 2 * Math.cos(a) - d / 2, top - Math.sin(a) * h - d / 2, d, d, '#0a0a0a'); } } }
      st.lift(w, P[i].l, y, z, i === 3 ? '#0a0a0a' : c.W, e(b, i * .12, .8 + i * .12)); const q = e(b, 3 + i * .2, 3.8 + i * .2), nz = Math.max(18, z * .3); if (i < 3 || b > 3.5) st.lift(`${Math.round(A[i] * 100)}%`, P[i].l + z * .04, y + nz * 1.35, nz, c.W, q, 700, -.03); });
    if (!quiet) st.say('Every word looks back at the ones before it.', b, .3, 8.4, c.U, c.W);
  },
  (st, b, c, quiet) => { // chances
    const { W, H, m } = st, fl = quiet ? H : st.floor, T = b < 3.6 ? 1 : mix(mix(1, 2.6, s(b, 3.6, 4.7)), .38, s(b, 5.2, 6.4)), O = odds(T), top = m * 1.2 + (st.tall ? H * .13 : H * .1), n = 4, gp = m * .5, w = (W - m * 2 - gp * 3) / n, pk = quiet ? 0 : io(k(b, 6.8, 7.3)); st.start(c.P);
    if (!quiet) { const z = Math.min(st.fit(LINE + ' …', W * (st.tall ? .9 : .5), H * .1), 76); st.type(LINE + ' …', m, m + z * .8, z, c.K); const tz = clamp(W * .022, 15, 30), tw = st.tall ? W - m * 2 : W * .3, tx = W - m - tw, ty = st.tall ? m + z * 1.5 : m + tz; const q = e(b, 3.2, 4); if (q > 0) { st.lift('Temperature', tx, ty, tz, c.K, q, 700, -.03); st.type(T.toFixed(1), W - m, ty, tz * q, c.U, 'right'); st.box(tx, ty + tz * .5, tw * q, 6, c.K); st.box(tx + tw * clamp((T - .2) / 2.6) - tz * .3, ty + tz * .5 - tz * .3 + 3, tz * .6, tz * .6, c.U); } }
    NEXT.forEach(([t, p], i) => { const g0 = e(b, .5 + i * .3, 1.5 + i * .3), H1 = (fl - top - H * .16) * O[i] / Math.max(.74, O[0]) * g0 + 4, x = m + i * (w + gp), z = Math.min(st.fit('about', w * .92, H * .1), 92), hot = !i; st.box(x, fl - H1, w, H1, hot ? c.U : c.K); if (g0 > .1) { st.type(t, x, fl - H1 - z * 1, z, hot ? c.U : c.K); st.type(`${Math.round(O[i] * 100)}%`, x, fl - H1 - z * .2, z * .62, hot ? c.U : c.G, 'left', 700, -.03); } });
    if (pk > 0) { const x = m, H1 = (fl - top - H * .16) * O[0] / Math.max(.74, O[0]); st.box(mix(x, 0, pk), mix(fl - H1, 0, pk), mix(w, W, pk), mix(H1, H, pk), c.U); if (b > 7) { const z = st.fit('about', W * .94, H * .86) * mix(1.4, 1, e(b, 7, 7.6)); st.type('about', W / 2, H / 2 + z * .27, z, c.W, 'center'); mouth(st, b, '#0a0a0a'); } return; }
    if (!quiet) { st.say('It gives every next word a chance.', b, .3, 3.5, c.P, c.K); st.say('Temperature makes it daring, or safe.', b, 3.6, 7, c.P, c.K); }
  },
  (st, b, c) => { // and again
    const { W, H, m } = st, X = ['a', 'brave', 'robot']; if (b < 3) { const i = Math.floor(b), q = e(b - i, 0, .55); st.start([c.K, c.P, c.K][i]); const z = st.fit(X[i], W * .94, H * .86) * mix(1.45, 1, q); st.type(X[i], W / 2, H / 2 + z * .27, z, [c.P, c.K, c.P][i], 'center'); mouth(st, b, c.U); return; }
    st.start(c.P); if (b < 4) { if (b % .5 < .28) st.box(m, H * .3, W * .02, H * .3, c.U); return; } const L = ['tell me a story', 'about a brave', 'robot'], fl = st.floor, z = Math.min(...L.map(l => st.fit(l, W - m * 2, fl * .27))); L.forEach((l, i) => { const p = e(b, 4 + i * .3, 4.9 + i * .3), y = m + z * (.86 + i * .99); if (i === 2) { const q = st.wid(l, z); st.box(m - z * .05, y - z * .8, (q + z * .2) * p, z * .98, c.U); } st.lift(l, m, y, z, i === 2 ? c.W : c.K, p); });
    st.say('It adds one word, then starts all over again.', b, 4.4, 8.4, c.P, c.K);
  },
  (st, b, c) => title(st, b, c),
];

/** The name. The animation ends on it and the website starts on it. */
export function title(st: Stage, b: number, c: Pal) {
  const { W, H, m } = st, T = st.tall, bl = e(b, 0, 1.1); st.start(c.P);
  if (T) { const z = st.fit('works:)', W - m * 2, H * .2), y0 = H * .27, bh = H * .25; st.box(0, y0, W * bl, bh, c.U); st.lift('how', m, y0 - z * .16, z, c.K, e(b, .4, 1.5)); const lz = st.fit('LLM', W - m * 2, bh * .72); st.lift('LLM', m, y0 + bh / 2 + lz * .36, lz, c.W, e(b, .7, 1.8)); st.lift('works:)', m, y0 + bh + z * .92, z, c.K, e(b, 1, 2.1)); return; }
  const bx = W * .43, bh = H * .55; st.box(bx, 0, W - bx, bh * bl, c.U); const lz = st.fit('LLM', W - bx - m * 2, bh * .74), hz = Math.min(lz, st.fit('how', bx - m * 1.6, bh * .8)), y = bh - m * 1.1; st.lift('how', m, y, hz, c.K, e(b, .4, 1.5)); st.lift('LLM', bx + m, y, lz, c.W, e(b, .7, 1.8)); const wz = st.fit('works:)', W * .66, H * .33); st.lift('works:)', m, bh + (H - bh) * .5 + wz * .3, wz, c.K, e(b, 1, 2.1));
}
export const scene = (st: Stage, n: number, b: number, c: Pal) => scenes[n](st, b, c);

/** The big moving title of each part. */
export function head(st: Stage, n: number, t: number, c: Pal) {
  const { W, H, m, g } = st, NAME = ['', 'Vocabulary', 'Tokenizer', 'Vectors and attention', 'Next word'][n], bg = [c.P, c.K, c.U, c.P, c.K][n], fg = [c.K, c.P, c.W, c.K, c.P][n];
  const z = st.tall && n === 3 ? st.fit('Vectors and', W - m * 2, H * .16) : st.fit(NAME, W - m * 2, H * .34), lines = st.tall && n === 3 ? ['Vectors and', 'attention'] : [NAME], bh = z * (lines.length * .98 + .16) + m, ah = H - bh;
  st.start(bg);
  if (n === 1) { const rows = 5, rh = (ah - m) / rows, S = ids.belt as [number, string][]; for (let r = 0; r < rows; r++) { const dir = r % 2 ? 1 : -1, zz = rh * .62; let x = -((t * 46 * (1 + r * .12) + r * 330) % 2400); if (dir > 0) x = -2400 - x; for (let i = 0; x < W && i < 60; i++) { const [id, w] = S[(i * 3 + r * 11) % S.length], hot = (i + r * 3) % 7 === 2, a = st.wid(w, zz), q = st.wid(String(id), zz * .5, 500, 0); if (x + a + q > -20) { if (hot) st.box(x - zz * .2, r * rh + rh * .12, a + q + zz * .62, rh * .8, c.U); st.type(w, x, r * rh + rh * .72, zz, hot ? c.W : fg); st.type(String(id), x + a + zz * .16, r * rh + rh * .72, zz * .5, hot ? c.W : c.G, 'left', 500, 0); } x += a + q + zz * .95; } } }
  if (n === 2) { const w = ['un', 'bel', 'ievably'], full = 'unbelievably', q = t % 5, zz = st.fit(full + 'iii', W - m * 2, ah * .62), y = ah * .56 + zz * .26; let x = m; w.forEach((p, i) => { const o = e(q, .6 + i * .5, 1.3 + i * .5) * (1 - s(q, 4.2, 4.9)), a = st.wid(p, zz), dx = i * zz * .3 * o, dy = [-.09, .1, -.06][i] * ah * o; if (o > .02) { g.globalAlpha = Math.min(1, o * 1.4); st.box(x + dx - zz * .06, y + dy - zz * .84, a + zz * .1, zz * 1.12, i === 1 ? '#0a0a0a' : c.W); g.globalAlpha = 1; } st.type(p, x + dx, y + dy, zz, o > .4 ? i === 1 ? '#ffffff' : '#0a0a0a' : c.W); x += a; }); }
  if (n === 3) { g.save(); g.beginPath(); g.rect(0, 0, W, ah); g.clip(); const H0 = st.H; st.H = ah; scenes[6](st, 5.5 + t * .6, c, true); st.H = H0; g.restore(); }
  if (n === 4) { const H0 = st.H; st.H = ah; scenes[8](st, 2.6 + (Math.sin(t * .7 - 1.2) + 1) * 1.05, { ...c, P: c.K, K: c.P }, true); st.H = H0; }
  st.box(0, ah, W, bh, bg); if (n !== 2) st.box(0, ah, W, 3, fg);
  lines.forEach((l, i) => st.type(l, m, ah + z * (.86 + i * .98) + m * .2, z, fg)); const bz = clamp(W * .05, 40, 76); st.box(W - m - bz, m, bz, bz, n === 2 ? '#0a0a0a' : c.U); st.type(String(n), W - m - bz / 2, m + bz * .74, bz * .68, c.W, 'center');
}
