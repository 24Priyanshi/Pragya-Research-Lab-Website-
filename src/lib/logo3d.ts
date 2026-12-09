/**
 * The lab logo as a floating 3D print, drawn with plain WebGL (no library).
 *
 * The flat logo file is the only input: its letters become a raised relief on a
 * printed plate, and both colours are read from the image itself, so replacing
 * src/assets/brand/logo.* updates the model too. The print texture is the real
 * FDM look: stacked layer lines on the side walls, toolpath lines and outline
 * passes on the top faces.
 */

const VERTEX = `
attribute vec2 p;
void main() { gl_Position = vec4(p, 0.0, 1.0); }
`;

const FRAGMENT = `
precision highp float;

uniform sampler2D uSdf;      // distance to the letters, 0.5 = edge
uniform vec2 uRes;
uniform vec2 uHalf;          // half size of the logo in model units
uniform float uRange;        // model units covered by one half of the distance texture
uniform vec3 uBase;          // plate colour, from the image
uniform vec3 uInk;           // letter colour, from the image
uniform vec2 uAngle;         // yaw, pitch
uniform float uLift;         // levitation offset
uniform float uScale;        // pixels per model unit

const float PLATE_Z = 0.075;
const float RAISE = 0.04;

float roundRect(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

float letters2d(vec2 p) {
  vec2 uv = clamp(vec2(p.x / uHalf.x, -p.y / uHalf.y) * 0.5 + 0.5, 0.0, 1.0);
  float d = (texture2D(uSdf, uv).r - 0.5) * 2.0 * uRange;
  return max(d, roundRect(p, uHalf, 0.0));
}

float extrude(float d, float z, float h) {
  vec2 w = vec2(d, abs(z) - h);
  return min(max(w.x, w.y), 0.0) + length(max(w, 0.0));
}

float plate(vec3 p) {
  float bevel = 0.016;
  return extrude(roundRect(p.xy, uHalf + 0.075, 0.1) + bevel, p.z, PLATE_Z - bevel) - bevel;
}

float relief(vec3 p) {
  return extrude(letters2d(p.xy) + 0.004, p.z - PLATE_Z - RAISE * 0.5, RAISE * 0.5) - 0.004;
}

float map(vec3 p) { return min(plate(p), relief(p)); }

vec3 normalAt(vec3 p) {
  vec2 e = vec2(0.0035, 0.0);
  return normalize(vec3(
    map(p + e.xyy) - map(p - e.xyy),
    map(p + e.yxy) - map(p - e.yxy),
    map(p + e.yyx) - map(p - e.yyx)));
}

float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }

mat3 rotation() {
  float cy = cos(uAngle.x), sy = sin(uAngle.x), cp = cos(uAngle.y), sp = sin(uAngle.y);
  mat3 yaw = mat3(cy, 0.0, -sy, 0.0, 1.0, 0.0, sy, 0.0, cy);
  mat3 pitch = mat3(1.0, 0.0, 0.0, 0.0, cp, sp, 0.0, -sp, cp);
  return pitch * yaw;
}

float shadowToLight(vec3 p, vec3 l) {
  float t = 0.012, lit = 1.0;
  for (int i = 0; i < 24; i++) {
    float d = map(p + l * t);
    lit = min(lit, 14.0 * d / t);
    t += clamp(d, 0.008, 0.04);
    if (lit < 0.0 || t > 0.4) break;
  }
  return clamp(lit, 0.0, 1.0);
}

void main() {
  vec2 screen = (gl_FragCoord.xy - 0.5 * uRes) / uScale;
  screen.y += 0.06;

  // soft shadow on the "table" below, shrinking as the print rises
  vec2 g = (screen - vec2(0.0, -0.66)) / vec2(0.95 - uLift * 1.2, 0.085);
  float floorShade = (1.0 - smoothstep(0.2, 1.0, length(g))) * (0.3 - uLift * 0.9);

  mat3 R = rotation();
  // multiplying a vector on the left applies the inverse rotation
  vec3 ro = (vec3(0.0, -uLift, 5.0)) * R;
  vec3 rd = normalize(vec3(screen, -5.0)) * R;

  float b = dot(ro, rd);
  float disc = b * b - dot(ro, ro) + 1.55;
  float t = -b - sqrt(max(disc, 0.0));
  float pixel = 1.0 / uScale;
  float nearest = 1.0;
  bool hit = false;

  if (disc > 0.0) {
    for (int i = 0; i < 110; i++) {
      float d = map(ro + rd * t);
      nearest = min(nearest, d);
      if (d < 0.0007) { hit = true; break; }
      t += d * 0.85;
      if (t > -b + 1.4) break;
    }
  }

  if (!hit) {
    // smooth silhouette, otherwise only the floor shadow
    float edge = 1.0 - smoothstep(0.0, 1.5 * pixel, nearest);
    vec3 rim = uBase * 0.7;
    float a = edge + floorShade * (1.0 - edge);
    gl_FragColor = vec4(rim * edge, a);
    return;
  }

  vec3 p = ro + rd * t;
  vec3 n = normalAt(p);
  bool isInk = relief(p) < plate(p);
  vec3 color = isInk ? uInk : uBase;

  // ---- 3D-print texture ----
  float period = max(0.0125, 3.6 * pixel);          // line spacing, never finer than the screen can show
  float k = 6.2831853 / period;
  float groove = 0.0;

  if (abs(n.z) > 0.7) {
    // top faces: outline passes follow the shape, the inside is filled diagonally
    float edgeDist = isInk ? -letters2d(p.xy) : -roundRect(p.xy, uHalf + 0.075, 0.1);
    vec2 dir = vec2(0.7071, 0.7071);
    float phase = dot(p.xy, dir) * k;
    vec2 slope = dir;
    if (edgeDist < period * 2.6 && edgeDist >= 0.0) {
      phase = edgeDist * k;
      vec2 e = vec2(0.004, 0.0);
      slope = normalize(vec2(
        letters2d(p.xy + e.xy) - letters2d(p.xy - e.xy),
        letters2d(p.xy + e.yx) - letters2d(p.xy - e.yx)) + vec2(0.0001));
      if (!isInk) slope = normalize(p.xy + vec2(0.0001));
    }
    n = normalize(n + vec3(slope * sin(phase) * 0.34, 0.0));
    groove = pow(0.5 + 0.5 * cos(phase), 6.0);
  } else {
    // side walls: stacked layers
    float phase = p.z * k * 1.08;
    n = normalize(n + vec3(0.0, 0.0, sin(phase) * 0.75));
    groove = pow(0.5 + 0.5 * cos(phase), 3.0);
  }

  float grain = hash(floor(p.xy * 380.0) + floor(p.z * 380.0)) - 0.5;

  // ---- light: warm key from the upper left, matte plastic sheen ----
  vec3 key = normalize(vec3(-0.55, 0.65, 0.6)) * R;
  vec3 fill = normalize(vec3(0.8, -0.1, 0.45)) * R;
  float lit = shadowToLight(p + normalAt(p) * 0.004, key);
  float diffuse = max(dot(n, key), 0.0) * (0.45 + 0.55 * lit);
  float soft = max(dot(n, fill), 0.0);
  vec3 halfway = normalize(key - rd);
  float sheen = pow(max(dot(n, halfway), 0.0), 26.0) * 0.28 * lit;
  float ao = isInk ? 1.0 : mix(0.72, 1.0, smoothstep(0.0, 0.035, letters2d(p.xy)));
  if (p.z < PLATE_Z - 0.01) ao = 1.0;

  vec3 shade = color * (0.5 + 0.55 * diffuse + 0.12 * soft) * ao;
  shade *= 1.0 - groove * 0.16;
  shade *= 1.0 + grain * 0.07;
  shade += vec3(sheen);

  gl_FragColor = vec4(clamp(shade, 0.0, 1.0), 1.0);
}
`;

interface Model {
  sdf: Uint8Array;
  width: number;
  height: number;
  rangePx: number;
  base: [number, number, number];
  ink: [number, number, number];
}

/** Reads the logo's pixels, then lets the background thread do the heavy maths. */
function buildModel(image: HTMLImageElement): Promise<Model> {
  const width = image.naturalWidth;
  const height = image.naturalHeight;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(image, 0, 0, width, height);
  const pixels = ctx.getImageData(0, 0, width, height).data;

  const worker = new Worker(new URL('./logo3d.worker.ts', import.meta.url), { type: 'module' });
  return new Promise((resolve, reject) => {
    worker.onmessage = (event: MessageEvent<Model>) => {
      worker.terminate();
      resolve(event.data);
    };
    worker.onerror = (error) => {
      worker.terminate();
      reject(error);
    };
    worker.postMessage({ pixels, width, height }, [pixels.buffer]);
  });
}

function compile(gl: WebGLRenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type)!;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return shader;
}

/** Waits for the driver to finish compiling without freezing the page, where it allows. */
async function whenLinked(gl: WebGLRenderingContext, program: WebGLProgram): Promise<boolean> {
  const ext = gl.getExtension('KHR_parallel_shader_compile');
  if (ext) {
    await new Promise<void>((resolve) => {
      const poll = () =>
        gl.getProgramParameter(program, ext.COMPLETION_STATUS_KHR) ? resolve() : requestAnimationFrame(poll);
      poll();
    });
  }
  return Boolean(gl.getProgramParameter(program, gl.LINK_STATUS));
}

/** Starts the floating print inside `stage`. If WebGL is unavailable the flat logo stays. */
export async function mountLogo3d(stage: HTMLElement, canvas: HTMLCanvasElement, src: string) {
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, antialias: false });
  if (!gl) return;

  const image = new Image();
  image.src = src;
  await image.decode();
  const model = await buildModel(image);

  const program = gl.createProgram()!;
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT));
  gl.linkProgram(program);
  if (!(await whenLinked(gl, program))) return;
  gl.useProgram(program);

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'p');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, model.width, model.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, model.sdf);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const at = (name: string) => gl.getUniformLocation(program, name);
  const uRes = at('uRes');
  const uAngle = at('uAngle');
  const uLift = at('uLift');
  const uScale = at('uScale');
  gl.uniform2f(at('uHalf'), 1, model.height / model.width);
  gl.uniform1f(at('uRange'), (model.rangePx * 2) / model.width);
  gl.uniform3fv(at('uBase'), model.base);
  gl.uniform3fv(at('uInk'), model.ink);

  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  const pointer = { x: 0, y: 0 };
  const eased = { x: 0, y: 0 };
  let visible = true;
  let frame = 0;

  function resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(canvas.clientWidth * ratio);
    canvas.height = Math.round(canvas.clientHeight * ratio);
    gl!.viewport(0, 0, canvas.width, canvas.height);
  }

  function draw(ms: number) {
    const t = ms / 1000;
    const moving = !still.matches;
    eased.x += (pointer.x - eased.x) * 0.06;
    eased.y += (pointer.y - eased.y) * 0.06;
    const yaw = moving ? Math.sin(t * 0.65) * 0.46 + eased.x * 0.4 : -0.32;
    const pitch = moving ? -0.16 + Math.sin(t * 0.9) * 0.09 + eased.y * 0.25 : -0.2;
    const lift = moving ? Math.sin(t * 1.35) * 0.055 : 0;
    gl!.uniform2f(uRes, canvas.width, canvas.height);
    gl!.uniform1f(uScale, Math.min(canvas.width / 2.5, canvas.height / 1.55));
    gl!.uniform2f(uAngle, yaw, pitch);
    gl!.uniform1f(uLift, lift);
    gl!.drawArrays(gl!.TRIANGLES, 0, 3);
  }

  function loop(ms: number) {
    draw(ms);
    frame = visible && !still.matches ? requestAnimationFrame(loop) : 0;
  }

  function wake() {
    if (!frame) frame = requestAnimationFrame(loop);
  }

  resize();
  draw(0);
  stage.classList.add('ready');
  wake();

  new ResizeObserver(() => {
    resize();
    wake();
  }).observe(canvas);
  // Nothing is drawn while the logo is off screen.
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) wake();
  }).observe(stage);
  still.addEventListener('change', wake);
  window.addEventListener(
    'pointermove',
    (e) => {
      pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
    },
    { passive: true },
  );
}
