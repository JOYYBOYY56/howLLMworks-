// The page is cut the way a tokenizer cuts a sentence.
precision highp float;
uniform sampler2D uNew, uOld;
uniform vec2 uRes;
uniform float uP, uSeed;
uniform int uMode;              // 0 columns, 1 rows, 2 punch, 3 blocks, 9 page wipe
uniform vec3 uBlue, uInk;
varying vec2 vUv;
float rnd(float n){ return fract(sin(n * 91.345 + uSeed * 7.13) * 43758.5453); }
float outX(float x){ x = clamp(x, 0., 1.); return x >= 1. ? 1. : 1. - pow(2., -10. * x); }
float inOut(float x){ x = clamp(x, 0., 1.); return x < .5 ? 8.*x*x*x*x : 1. - pow(-2.*x + 2., 4.) / 2.; }
// uneven strips, like words of different lengths
vec2 strip(float x, float n){ float i = floor(x * n), a = i / n + (rnd(i) - .5) * .55 / n * step(.5, i);
  if (x < a) i -= 1.; else { float j = i + 1., b = j / n + (rnd(j) - .5) * .55 / n; if (x >= b && j < n) i = j; }
  return vec2(i, mod(i, 2.) * 2. - 1.); }
void main(){
  vec2 uv = vUv; float n = uRes.x > uRes.y ? 7. : 4.;
  if (uMode == 9) {
    vec2 s = strip(uv.x, n); float d = rnd(s.x + 3.) * .26, y = s.y > 0. ? uv.y : 1. - uv.y;
    float a = inOut(uP * 2.6 - d), b = inOut((uP * 2. - 1.) * 1.35 - d);
    float on = step(y, a) * step(b, y);
    gl_FragColor = vec4(mix(uInk, uBlue, step(.45, rnd(s.x + 9.))) * on, on); return;
  }
  vec4 c;
  if (uMode == 0 || uMode == 1) {
    vec2 q = uMode == 0 ? uv : uv.yx; vec2 s = strip(q.x, uMode == 0 ? n : 5.);
    float p = outX(uP * 1.35 - rnd(s.x + 5.) * .35), y = q.y + s.y * p, k = step(0., y) * step(y, 1.);
    vec2 o = vec2(q.x, y), w = vec2(q.x, y - s.y); if (uMode == 1) { o = o.yx; w = w.yx; }
    c = mix(texture2D(uNew, clamp(w, 0., 1.)), texture2D(uOld, clamp(o, 0., 1.)), k);
    float seam = min(abs(y), abs(y - 1.)); c.rgb = mix(uBlue, c.rgb, smoothstep(.0, .012 + .05 * (1. - p), seam + step(.985, p)));
  } else if (uMode == 2) {
    float p = outX(uP); vec2 z = (uv - .5) * mix(.55, 1., p) + .5; float e = .03 * (1. - p);
    c = vec4(texture2D(uNew, z + vec2(e, 0.)).r, texture2D(uNew, z).g, texture2D(uNew, z - vec2(e, 0.)).b, 1.);
    vec4 o = texture2D(uOld, (uv - .5) * (1. - .5 * uP) + .5); c = mix(o, c, step(.09, uP));
  } else {
    float cell = max(uRes.x, uRes.y) / 14.; vec2 g = floor(uv * uRes / cell); float r = rnd(g.x + g.y * 17.) * .7;
    float a = step(r, uP), b = step(r + .2, uP); c = mix(texture2D(uOld, uv), vec4(uBlue, 1.), a); c = mix(c, texture2D(uNew, uv), b);
  }
  gl_FragColor = vec4(c.rgb, 1.);
}
