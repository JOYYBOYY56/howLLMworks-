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
