import type { Look } from "@/lib/looks";

/**
 * 룩을 픽셀에 적용합니다. Safari는 canvas의 ctx.filter를 지원하지 않으므로
 * WebGL 셰이더로 처리하고, WebGL이 없으면 같은 식을 CPU로 계산합니다.
 */
const VERT = `attribute vec2 p; varying vec2 uv;
void main(){ uv = p*.5+.5; gl_Position = vec4(p,0.,1.); }`;

const FRAG = `precision highp float;
varying vec2 uv;
uniform sampler2D tex; uniform vec2 size; uniform float seed;
uniform float sat, exposure, contrast, fade, glow, vignette, grain, grainSize;
uniform vec3 mixw, shadow, highlight;
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031 + seed*.137); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){
  vec3 c = texture2D(tex, uv).rgb;
  if (glow > 0.) {
    vec3 b = vec3(0.); float r = .035*max(size.x,size.y);
    for (int i=0;i<16;i++){ float f=float(i); float a=f*2.39996; float d=sqrt((f+.5)/16.)*r;
      b += texture2D(tex, uv + vec2(cos(a),sin(a))*d/size).rgb; }
    b /= 16.; b *= b;
    c = mix(c, 1.-(1.-c)*(1.-b), glow);
  }
  c *= exposure;
  float l = dot(c, mixw);
  c = clamp(mix(vec3(l), c, sat), 0., 1.);
  c = mix(c, c*c*(3.-2.*c), contrast);
  c *= highlight;
  c += shadow*fade*(1.-c);
  vec2 q = uv-.5;
  c *= 1. - vignette*smoothstep(.12,.62,dot(q,q)*1.35);
  float n = hash(floor(uv*size/grainSize)) + hash(floor(uv*size/grainSize)+17.) - 1.;
  c += n*grain*(1.15-.6*dot(c,vec3(.333)));
  gl_FragColor = vec4(clamp(c,0.,1.),1.);
}`;

type GL = {
  canvas: HTMLCanvasElement;
  gl: WebGLRenderingContext;
  u: (name: string) => WebGLUniformLocation | null;
};
let shared: GL | null | undefined;

function setup(): GL | null {
  if (shared !== undefined && !(shared && shared.gl.isContextLost())) return shared;
  shared = null;
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl", { alpha: false, preserveDrawingBuffer: true });
  if (!gl) return null;
  const program = gl.createProgram()!;
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(program, "p");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [k, v] of [
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]
  ]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  shared = { canvas, gl, u: (name) => gl.getUniformLocation(program, name) };
  return shared;
}

/** 반환된 캔버스는 재사용되므로 다음 호출 전에 바로 그려야 합니다. */
export function gradeCanvas(source: HTMLCanvasElement, look: Look, seed = 1): HTMLCanvasElement {
  if (look.id === "original") return source;
  const g = setup();
  if (!g) return gradeOnCpu(source, look);
  const { gl, canvas, u } = g;
  const { width, height } = source;
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  gl.viewport(0, 0, width, height);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
  gl.uniform2f(u("size"), width, height);
  gl.uniform1f(u("seed"), seed);
  gl.uniform1f(u("sat"), look.sat);
  gl.uniform1f(u("exposure"), look.exposure);
  gl.uniform1f(u("contrast"), look.contrast);
  gl.uniform1f(u("fade"), look.fade);
  gl.uniform1f(u("glow"), look.glow);
  gl.uniform1f(u("vignette"), look.vignette);
  gl.uniform1f(u("grain"), look.grain);
  gl.uniform1f(u("grainSize"), Math.max(1, Math.max(width, height) / 620));
  gl.uniform3fv(u("mixw"), look.mix);
  gl.uniform3fv(u("shadow"), look.shadow);
  gl.uniform3fv(u("highlight"), look.highlight);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  return canvas;
}

function gradeOnCpu(source: HTMLCanvasElement, look: Look): HTMLCanvasElement {
  const out = document.createElement("canvas");
  out.width = source.width;
  out.height = source.height;
  const ctx = out.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(source, 0, 0);
  const image = ctx.getImageData(0, 0, out.width, out.height);
  const d = image.data;
  for (let i = 0; i < d.length; i += 4) {
    const rgb = [d[i]! / 255, d[i + 1]! / 255, d[i + 2]! / 255].map((v) => v * look.exposure);
    const l = rgb[0]! * look.mix[0] + rgb[1]! * look.mix[1] + rgb[2]! * look.mix[2];
    const x = (i / 4) % out.width / out.width - 0.5;
    const y = Math.floor(i / 4 / out.width) / out.height - 0.5;
    const t = Math.min(1, Math.max(0, ((x * x + y * y) * 1.35 - 0.12) / 0.5));
    const vig = 1 - look.vignette * t * t * (3 - 2 * t);
    const noise = (Math.random() + Math.random() - 1) * look.grain;
    for (let k = 0; k < 3; k++) {
      let c = Math.min(1, Math.max(0, l + (rgb[k]! - l) * look.sat));
      c += (c * c * (3 - 2 * c) - c) * look.contrast;
      c *= look.highlight[k]!;
      c += look.shadow[k]! * look.fade * (1 - c);
      d[i + k] = (c * vig + noise) * 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return out;
}
