// The live background: a sheet of tokens. It ripples, follows the pointer and gets cut when you scroll fast.
precision highp float;
uniform vec2 uRes, uMouse;
uniform float uT, uScroll, uVel;
uniform vec3 uPaper, uInk, uBlue;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
void main(){
  float cell = clamp(uRes.x / 46., 20., 34.); vec2 px = gl_FragCoord.xy;
  float strip = floor(px.x / (cell * 6.)); px.y -= uScroll * .35 + (h(vec2(strip, 4.)) - .5) * uVel * 9.;
  vec2 id = floor(px / cell), f = fract(px / cell) - .5;
  float w = noise(id * .085 + vec2(uT * .09, -uT * .06)) * .65 + noise(id * .23 - uT * .13) * .35;
  float v = smoothstep(.46, .82, w), m = exp(-distance(gl_FragCoord.xy, uMouse) / (cell * 4.2));
  float s = mix(.045, .40, clamp(v + m * .9, 0., 1.)) ;
  float wide = step(.78, h(id * vec2(.5, 1.) + floor(id.y))) * .0;
  float on = step(abs(f.x), s + wide) * step(abs(f.y), s);
  float blue = clamp(smoothstep(.72, .80, w) + step(.35, m), 0., 1.);
  vec3 c = mix(uPaper, mix(mix(uPaper, uInk, .17), uBlue, blue), on);
  gl_FragColor = vec4(c, 1.);
}
