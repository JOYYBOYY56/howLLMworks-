import cutFrag from './shaders/cut.frag';
import fieldFrag from './shaders/field.frag';

export type RGB = [number, number, number];
export const rgb = (c: string): RGB => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255) as RGB;
const VERT = 'attribute vec2 p;varying vec2 vUv;void main(){vUv=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';

function program(cv: HTMLCanvasElement, frag: string) {
  const gl = cv.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: false });
  if (!gl) return null;
  const pr = gl.createProgram()!;
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(s)); return null; }
    gl.attachShader(pr, s);
  }
  gl.linkProgram(pr); gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  const at = new Map<string, WebGLUniformLocation | null>();
  const u = (n: string) => { if (!at.has(n)) at.set(n, gl.getUniformLocation(pr, n)); return at.get(n)!; };
  return { gl, u, draw: () => { gl.viewport(0, 0, cv.width, cv.height); gl.drawArrays(gl.TRIANGLES, 0, 3); } };
}

/** Mixes the old and the new picture with one of the cuts. */
export function cutter(cv: HTMLCanvasElement) {
  const p = program(cv, cutFrag);
  if (!p) return null;
  const { gl, u } = p, tex = [0, 1].map(i => {
    const t = gl.createTexture()!; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  });
  gl.uniform1i(u('uNew'), 0); gl.uniform1i(u('uOld'), 1);
  const put = (i: number, src: HTMLCanvasElement) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex[i]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, src); };
  const set = (mode: number, prog: number, seed: number, blue: RGB, ink: RGB) => {
    gl.uniform1i(u('uMode'), mode); gl.uniform1f(u('uP'), prog); gl.uniform1f(u('uSeed'), seed);
    gl.uniform2f(u('uRes'), cv.width, cv.height); gl.uniform3fv(u('uBlue'), blue); gl.uniform3fv(u('uInk'), ink); p.draw();
  };
  return { put, set };
}

export function field(cv: HTMLCanvasElement) {
  const p = program(cv, fieldFrag);
  if (!p) return null;
  return (t: number, scroll: number, vel: number, mouse: [number, number], paper: RGB, ink: RGB, blue: RGB) => {
    const { gl, u } = p;
    gl.uniform2f(u('uRes'), cv.width, cv.height); gl.uniform2f(u('uMouse'), ...mouse);
    gl.uniform1f(u('uT'), t); gl.uniform1f(u('uScroll'), scroll); gl.uniform1f(u('uVel'), vel);
    gl.uniform3fv(u('uPaper'), paper); gl.uniform3fv(u('uInk'), ink); gl.uniform3fv(u('uBlue'), blue); p.draw();
  };
}
