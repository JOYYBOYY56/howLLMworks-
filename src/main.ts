import Lenis from 'lenis';
import ids from './data/ids.json';
import { Stage, pal, title, head, expo, clamp, rnd } from './draw';
import { cutter, field, rgb, type RGB } from './gl';
import { film as Film } from './film';
import * as sound from './sound';
// @ts-ignore the model is plain JavaScript
import { dark, painted } from './engine.js';

const $ = <T extends HTMLElement = HTMLElement>(i: string) => document.getElementById(i) as T, all = <T extends Element = HTMLElement>(q: string) => [...document.querySelectorAll<T>(q)] as T[];
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, BLUE = rgb('#2036ff'), BLACK = rgb('#0a0a0a');
const lenis = calm ? null : new Lenis({ lerp: .11, wheelMultiplier: 1.05 });
let y = scrollY, vel = 0;
/* phones: 1 is full quality. The page lowers it by itself when frames start to take too long */
const touch = matchMedia('(pointer:coarse)').matches; let quality = touch ? .8 : 1, pace = 14, odd = false;

/* the page wipe: slices cover the screen, the page moves, the slices leave */
const wipeCv = $<HTMLCanvasElement>('wipe'), wiper = cutter(wipeCv); let wiping = false;
function wipe(then: () => void) {
  if (calm || !wiper || wiping) return then(); wiping = true; wipeCv.hidden = false; wipeCv.width = Math.round(innerWidth * quality); wipeCv.height = Math.round(innerHeight * quality); sound.ui.wipe();
  const t0 = performance.now(), seed = Math.random() * 9; let moved = false;
  const f = (n: number) => { const p = clamp((n - t0) / 1150); if (p > .52 && !moved) { moved = true; then(); } wiper.set(9, p, seed, BLUE, BLACK); if (p < 1) requestAnimationFrame(f); else { wiping = false; wipeCv.hidden = true; } };
  requestAnimationFrame(f);
}
const jump = (el: HTMLElement) => { const to = el.getBoundingClientRect().top + scrollY - (el.id === 'top' ? 200 : 60); if (lenis) lenis.scrollTo(to, { immediate: true, force: true }); else scrollTo(0, to); };
const travel = (id: string) => wipe(() => jump($(id)));
all<HTMLAnchorElement>('a[href^="#"]').forEach(a => a.onclick = e => { e.preventDefault(); travel(a.getAttribute('href')!.slice(1)); });

/* the live background */
const fieldCv = $<HTMLCanvasElement>('field'), paintField = field(fieldCv), mouse: [number, number] = [-999, -999]; let ft = 4, last = 0;
const sizeField = () => { const k = Math.max(.5, quality); fieldCv.width = Math.round(fieldCv.clientWidth * k); fieldCv.height = Math.round(fieldCv.clientHeight * k); };
addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; const k = fieldCv.width / innerWidth; mouse[0] = e.clientX * k; mouse[1] = (innerHeight - e.clientY) * k; }, { passive: true });

/* a page in motion comes apart a little, and always slides back together when it stops */
const loose = (i: number, n: number) => Math.max(-26, Math.min(26, vel)) * (rnd(i, n) - .5) * .9;

/* the name at the top. It stays still; under the pointer its letters turn into the zeros and ones an AI starts from */
const heroCv = $<HTMLCanvasElement>('hc'), hero = new Stage(document.createElement('canvas')), out = heroCv.getContext('2d')!, S0 = 11, CELL = 24; let hb = 99, heroSeen = true, still = false, cols = 0, rows = 0, heat = new Float32Array(0), kind: Uint8Array | null = null, trail: [number, number][] = [], bitAt = 0;
heroCv.parentElement!.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; const r = heroCv.getBoundingClientRect(), yy = e.clientY - r.top; if (e.clientY < 96 || (e.target as Element).closest('button')) return; trail.push([e.clientX, yy]); still = false; const n = performance.now(), k = kind?.[Math.floor(yy / CELL) * cols + Math.floor(e.clientX / CELL)]; if ((k === 1 || k === 3) && n - bitAt > 70) { bitAt = n; sound.ui.bit(Math.random() > .5); } });
const sizeHero = () => { const w = heroCv.clientWidth, h = heroCv.clientHeight; if (!w) return; hero.size(w, h, Math.min(devicePixelRatio || 1, 1.75 * quality)); heroCv.width = hero.cv.width; heroCv.height = hero.cv.height; cols = Math.ceil(w / CELL); rows = Math.ceil(h / CELL); heat = new Float32Array(cols * rows); kind = null; still = false; };
/** 0 paper, 1 letter on paper, 2 blue, 3 letter on blue */
function map(c: ReturnType<typeof pal>) { const t = document.createElement('canvas'); t.width = cols; t.height = rows; const g = t.getContext('2d', { willReadFrequently: true })!, k = CELL * hero.D, blue = rgb(c.U), ink = rgb(c.K); kind = new Uint8Array(cols * rows);
  const all = hero.g.getImageData(0, 0, hero.cv.width, hero.cv.height).data, W = hero.cv.width, H = hero.cv.height, inBlock = (x: number, y: number) => hero.tall ? y > .27 && y < .52 : x > .43 && y < .55;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { const px = Math.min(W - 1, (x + .5) * k | 0), py = Math.min(H - 1, (y + .5) * k | 0), i = (py * W + px) * 4, b = inBlock(px / W, py / H), far = (q: RGB) => Math.abs(all[i] / 255 - q[0]) + Math.abs(all[i + 1] / 255 - q[1]) + Math.abs(all[i + 2] / 255 - q[2]); kind[y * cols + x] = b ? far(blue) > .5 ? 3 : 2 : far(ink) < .5 ? 1 : 0; } }
function drawHero(dt: number) {
  if (still && hb > 8) return; hb += dt / sound.BEAT; const c = pal(dark()), H = heroCv.height, W = heroCv.width, D = hero.D; title(hero, hb, c); if (!kind) map(c);
  for (const [x, yy] of trail) for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const u = Math.floor(x / CELL) + i, v = Math.floor(yy / CELL) + j; if (u < 0 || v < 0 || u >= cols || v >= rows) continue; const p = 1.25 - Math.hypot(i, j) / 3.6 - rnd(u, v) * .3; if (p > heat[v * cols + u]) heat[v * cols + u] = Math.min(1, p); } trail = [];
  let move = Math.abs(vel) > .05; const g = hero.g; g.textAlign = 'center'; g.textBaseline = 'middle'; hero.font(CELL * .82, 700, 0);
  for (let n = 0; n < heat.length; n++) { const q = heat[n]; if (q <= 0) continue; heat[n] = Math.max(0, q - dt * 3.4); move = true; const t = kind![n]; if (t !== 1 && t !== 3) continue; const x = n % cols, v = Math.floor(n / cols), a = Math.min(1, q * 2.4), on = t === 3; g.globalAlpha = a; g.fillStyle = on ? c.U : c.P; g.fillRect(x * CELL, v * CELL, CELL + .5, CELL + .5); g.fillStyle = on ? c.W : c.U; g.fillText(rnd(n, Math.floor(ft * 7 + rnd(n) * 5)) > .5 ? '1' : '0', (x + .5) * CELL, (v + .54) * CELL); }
  g.globalAlpha = 1; out.clearRect(0, 0, W, H); for (let i = 0; i < S0; i++) { const x0 = Math.round(i * W / S0), x1 = Math.round((i + 1) * W / S0); out.drawImage(hero.cv, x0, 0, x1 - x0, H, x0, y > 2 ? loose(i, 3) * D : 0, x1 - x0, H); }
  still = !move;
}

/* the title of each part, and the way it comes apart as you leave it */
const heads = all('.head').map(el => { const cv = el.querySelector('canvas')!, st = new Stage(document.createElement('canvas')), g = cv.getContext('2d')!, n = +el.dataset.n!; let on = false, landed = false, came = calm ? 1 : 0, t = n * 3;
  const size = () => { const w = el.clientWidth, h = el.clientHeight; st.size(w, h, Math.min(devicePixelRatio || 1, 1.5 * quality)); cv.width = st.cv.width; cv.height = st.cv.height; };
  new IntersectionObserver(x => { on = x[0].isIntersecting; }).observe(el);
  return { size, draw(dt: number) { if (!on) return; t += dt * (1 + Math.min(3, Math.abs(vel) * .05)); head(st, n, t, pal(dark())); const r = el.getBoundingClientRect(), W = cv.width, H = cv.height, S = 9; if (r.top < innerHeight * .72 && r.bottom > innerHeight * .1) { if (!landed) { landed = true; sound.ui.land(); } came = Math.min(1, came + dt / .75); } g.clearRect(0, 0, W, H);
    for (let i = 0; i < S; i++) { const x0 = Math.round(i * W / S), x1 = Math.round((i + 1) * W / S), a = 1 - expo(clamp(came * 1.35 - rnd(i, n) * .35)), o = a * H * .14 * (i % 2 ? 1 : -1) + loose(i, n + 5) * st.D; g.drawImage(st.cv, x0, 0, x1 - x0, H, x0, o, x1 - x0, H); } } }; });

/* one clock for everything that moves */
const belts = all('.belt div').map((el, i) => ({ el, x: 0, dir: i % 2 ? 1 : -1, w: 0 }));
function frame(n: number) {
  requestAnimationFrame(frame); lenis?.raf(n); if (document.hidden) return; const dt = Math.min(.05, (n - last) / 1000); last = n; const y1 = scrollY; vel += ((y1 - y) - vel) * .25; y = y1;
  if (movie.live) return; ft += dt; odd = !odd;
  if (dt < .05) { pace = pace * .95 + dt * 1000 * .05; if (pace > 24 && quality > .45) { quality *= .78; pace = 14; fit(); } } const c = pal(dark());
  if (!touch || odd) paintField?.(ft, y * fieldCv.width / innerWidth, Math.max(-22, Math.min(22, vel)), mouse, rgb(c.P), rgb(c.K), BLUE);
  if (heroSeen && !gateOpen) drawHero(dt); heads.forEach(h => h.draw(calm ? 0 : dt));
  for (const b of belts) { b.w ||= b.el.scrollWidth / 2; b.x = (b.x + (60 * dt + Math.abs(vel) * .9) * (vel < -1 ? 1 : -1)) % b.w; b.el.style.transform = `translateX(${b.x > 0 ? b.x - b.w : b.x}px)`; }
  $('prog').style.transform = `scaleX(${y / Math.max(1, document.documentElement.scrollHeight - innerHeight)})`; words();
}

/* the first thing you read: numbers that turn into words as you scroll */
$('state').innerHTML = (ids.statement as [string, number][]).map(([w, n]) => `<span class="sw"><i aria-hidden="true">${n}</i><b>${w}</b></span>`).join(''); const sw = all('.sw'); let shown = -1;
function words() { const r = $('state').getBoundingClientRect(); if (r.top > innerHeight || r.bottom < 0) return; const p = clamp((innerHeight * .86 - r.top) / (r.height + innerHeight * .28)), n = calm ? sw.length : Math.round(p * sw.length); if (n === shown) return; if (n > shown && shown >= 0) sound.ui.word1(); shown = n; sw.forEach((s, i) => s.classList.toggle('on', i < n)); }
$('belt').innerHTML = [0, 1].map(() => (ids.belt as [number, string][]).map(([i, w]) => `<span>${w}<small>${i}</small></span>`).join('')).join('');

/* the animation */
const box = $('film'); let gateOpen = true;
const movie = Film($<HTMLCanvasElement>('fc'), dark, () => close(true), b => { $('fend').classList.toggle('in', b > 2.6); $('ctl').hidden = b > 2.6; });
function open(gate: boolean) { gateOpen = true; lenis?.stop(); document.body.style.overflow = 'hidden'; box.hidden = false; box.classList.remove('off'); box.classList.toggle('gate', gate); document.body.classList.toggle('gated', gate); $('gate').hidden = !gate; $('ctl').hidden = gate; $('fend').classList.remove('in'); if (gate) $('play').focus({ preventScroll: true }); }
function start(loud: boolean) { if (!gateOpen || movie.live) return; if (loud) sound.unlock(); else sound.silence(); label(); $('play').classList.add('down'); sound.ui.press(); setTimeout(() => { $('play').classList.remove('down'); open(false); movie.play(); }, loud ? 170 : 60); }
function close(done = false) { gateOpen = false; document.body.classList.remove('gated'); document.body.style.overflow = ''; lenis?.start(); if (!done) movie.stop(); hb = 99; still = false; heroSeen = true; drawHero(0); box.classList.add('off'); setTimeout(() => { if (!gateOpen) box.hidden = true; }, 380); }
const skip = () => { if (!gateOpen) return; if (!box.classList.contains('gate') && movie.live) movie.stop(); wipe(() => close()); };
const label = () => { $('snd').textContent = sound.on ? 'Sound on' : 'Sound off'; $('mute').textContent = sound.on ? 'Turn sound off' : 'Turn sound on'; };
$('play').onclick = () => start(true); $('hush').onclick = () => start(false); $('skip1').onclick = () => { if (gateOpen) { sound.unlock(); label(); } skip(); }; $('skip2').onclick = skip; $('again').onclick = () => { jump($('top')); wipe(() => { open(false); movie.play(); }); };
$('snd').onclick = () => { if (sound.on) sound.silence(); else { sound.unlock(); sound.ui.press(); } label(); };
$('mute').onclick = () => { if (sound.on) sound.silence(); else { sound.unlock(); movie.join(); } label(); };
$('own1').onclick = () => travel('s1'); $('begin').onclick = () => { sound.ui.press(); lenis ? lenis.scrollTo('#why', { duration: 1.5, offset: 60 }) : jump($('why')); }; $('fbegin').onclick = () => { close(); $('begin').click(); };
const early = () => { if (movie.live && movie.beat() > 82.6) close(); }; box.addEventListener('wheel', early, { passive: true }); box.addEventListener('touchmove', early, { passive: true });
addEventListener('keydown', e => { if (!gateOpen) return; if (e.key === 'Escape') skip(); else if (e.key === 'Enter' && !$('gate').hidden && !(document.activeElement instanceof HTMLButtonElement)) start(true); });

/* mail works even for people without a mail app */
all<HTMLButtonElement>('[data-copy]').forEach(b => b.onclick = async () => {
  const t = b.dataset.copy!; let ok = false; try { await navigator.clipboard.writeText(t); ok = true; } catch { const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; document.body.append(a); a.select(); ok = document.execCommand('copy'); a.remove(); }
  b.textContent = ok ? 'Copied' : 'Select the address above'; setTimeout(() => { b.textContent = 'Copy address'; }, 2200);
});

/* small things: sounds, reveals, where you are */
const BACK = ['clear', 'clear2', 'undo', 'del', 'tstop'], GOOD = ['save', 'tour', 'mReal', 'mOwn', 'peekB'], OWN = ['snd', 'mute', 'begin', 'fbegin', 'again'];
document.addEventListener('click', e => { const b = (e.target as Element).closest<HTMLElement>('button,.mail a'); if (!b || gateOpen || OWN.includes(b.id)) return; const u = sound.ui;
  if (b.dataset.t !== undefined) { const row = [...b.parentElement!.querySelectorAll('[data-t]')]; u.word(row.indexOf(b) / Math.max(1, row.length - 1)); }
  else if (b.id === 'theme') u.flip(dark()); else if (b.dataset.z) u.flip(+b.dataset.z.split(',')[1] > 1);
  else if (b.id === 'add' || b.id === 'dice') u.add(); else if (b.id === 'five') u.add(5); else if (BACK.includes(b.id)) u.back(); else if (GOOD.includes(b.id) || b.dataset.m) u.good(); else u.tick(); }, true);
document.addEventListener('change', e => { if ((e.target as Element).matches('select')) sound.ui.good(); });
if (!touch) document.addEventListener('pointerover', e => { const b = (e.target as Element).closest('button,a,[data-t]'); if (b && !gateOpen && !b.contains(e.relatedTarget as Node)) sound.ui.over(); });
const before = new WeakMap<EventTarget, number>(); let lastNote = 0;
document.addEventListener('input', e => { const f = e.target as HTMLInputElement, n = performance.now(); if (gateOpen || n - lastNote < 18) return;
  if (f.type === 'range') { if (n - lastNote < 70) return; lastNote = n; sound.ui.note((+f.value - +f.min) / (+f.max - +f.min)); return; }
  if (f.tagName !== 'TEXTAREA' && f.type !== 'text') return; lastNote = n; const was = before.get(f) ?? 0, len = f.value.length; before.set(f, len); sound.ui.key(len < was ? '' : f.value[(f.selectionStart || len) - 1] || ''); });
document.addEventListener('keyup', () => sound.ui.up());
let turned = 0; document.addEventListener('pointermove', e => { if (e.buttons && (e.target as Element).matches?.('canvas.sc') && performance.now() - turned > 130) { turned = performance.now(); sound.ui.note(e.clientX / innerWidth, .045); } }, { passive: true });
const seen = new IntersectionObserver(x => x.forEach(o => { if (o.isIntersecting) { o.target.classList.add('in'); seen.unobserve(o.target); } }), { rootMargin: '0px 0px -8% 0px' }); if (!calm) all('.why,.box,.panel,.plot,.nums,.tape,footer h2,.mails').forEach(el => { el.classList.add('rv'); seen.observe(el); }); addEventListener('tour', () => all('.rv').forEach(e => e.classList.add('in')));
const links = all<HTMLAnchorElement>('.nav a[href^="#s"]'), here = new IntersectionObserver(x => x.forEach(o => { if (o.isIntersecting) links.forEach(a => a.getAttribute('href') === '#' + o.target.id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')); }), { rootMargin: '-45% 0px -50% 0px' }); [...all('section'), $('top'), document.querySelector('footer')!].forEach(s => here.observe(s));
new IntersectionObserver(x => { heroSeen = x[0].isIntersecting; document.querySelector('.nav')!.classList.toggle('clear', heroSeen && x[0].intersectionRatio > .72); still = false; }, { threshold: [0, .72] }).observe($('top')); all('textarea,.roll,.scroll').forEach(e => e.setAttribute('data-lenis-prevent-horizontal', ''));
const fit = () => { sizeField(); sizeHero(); heads.forEach(h => h.size()); };
const sizes = () => { fit(); if (movie.live || gateOpen) movie.size(); belts.forEach(b => b.w = 0); }; /* a phone changes its height every time the address bar or the keyboard moves. Only a new width needs new pictures */
let wide = innerWidth; addEventListener('resize', () => { if (touch && innerWidth === wide) return; wide = innerWidth; sizes(); });
painted(() => { still = false; kind = null; });
document.fonts.load('800 40px Geist').catch(() => { }).then(() => { sizes(); requestAnimationFrame(frame); if (calm) { gateOpen = false; box.hidden = true; } else open(true); });
(window as any).__t = { q: () => [quality, Math.round(pace)], show: (b: number) => { movie.stop(); open(false); movie.size(); movie.show(b); }, bounce: sound.bounce, close, open };
