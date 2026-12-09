/**
 * Background animations for the sections of the Research page. One small 2D
 * canvas per section (no WebGL: browsers cap WebGL contexts per page), one
 * shared frame loop, drawing only while a section is on screen. Colours come
 * from the --anim-* tokens; a Pause control and prefers-reduced-motion stop
 * the motion (WCAG 2.2.2).
 */

export const SCENES = ['attn', 'morph', 'ripple', 'lego', 'needles', 'boids', 'arm'] as const;
export type SceneName = (typeof SCENES)[number];

interface Palette {
  ink: string;
  accent: string;
  muted: string;
  line: string;
  font: string;
}

interface Point {
  x: number;
  y: number;
}

interface Run {
  ctx: CanvasRenderingContext2D;
  w: number;
  h: number;
  t: number;
  ptr: Point | null;
  c: Palette;
}

interface Scene<S> {
  init(w: number, h: number): S;
  step(run: Run, s: S, dt: number): void;
}

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const TAU = Math.PI * 2;

/* NLP: one word attends to the others; arcs thicken by weight. */
const attn: Scene<{ words: string[]; q: number; wt: number[]; tg: number[] | null; next: number }> = {
  init() {
    const words = ['Pragya', 'studies', 'how', 'models', 'read', 'and', 'write'];
    return { words, q: 0, wt: words.map(() => 1 / words.length), tg: null, next: 0 };
  },
  step({ ctx: g, w, h, t, c }, s, dt) {
    const n = s.words.length;
    if (t >= s.next) {
      s.q = (s.q + 1 + Math.floor(Math.random() * (n - 1))) % n;
      const m = s.words.map((_, i) => (i === s.q ? 0 : Math.exp(Math.random() * 3)));
      const z = m.reduce((a, b) => a + b, 0);
      s.tg = m.map((x) => x / z);
      s.next = t + 2.6;
    }
    if (s.tg) for (let i = 0; i < n; i++) s.wt[i] += (s.tg[i] - s.wt[i]) * Math.min(1, dt * 3);
    const y = h * 0.82;
    const x0 = w * 0.5;
    const x1 = w * 0.95;
    const xs = s.words.map((_, i) => x0 + ((x1 - x0) * i) / (n - 1));
    g.lineCap = 'round';
    g.strokeStyle = c.ink;
    for (let i = 0; i < n; i++) {
      if (i === s.q) continue;
      const a = xs[s.q];
      const b = xs[i];
      const ht = Math.min(h * 0.3, Math.abs(b - a) * 0.6 + 8);
      g.beginPath();
      g.moveTo(a, y - 12);
      g.quadraticCurveTo((a + b) / 2, y - 12 - ht * 2, b, y - 12);
      g.globalAlpha = 0.1 + 0.7 * s.wt[i];
      g.lineWidth = 0.6 + 5 * s.wt[i];
      g.stroke();
    }
    g.font = `600 12px ${c.font}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    s.words.forEach((wd, i) => {
      g.fillStyle = i === s.q ? c.ink : c.muted;
      g.globalAlpha = i === s.q ? 0.95 : 0.6;
      g.fillText(wd, xs[i], y);
    });
    g.textAlign = 'start';
  },
};

/* Multimodality: a dot picture (sun over waves) re-forms into lines of text. */
interface Dot {
  ix: number;
  iy: number;
  r: number;
  del: number;
  tx: number;
  ty: number;
  tr: number;
}
const morph: Scene<{ d: Dot[]; sp: number }> = {
  init(w, h) {
    const sp = Math.max(9, Math.round(Math.min(w, h) / 22));
    const cols = Math.floor((w * 0.42) / sp);
    const rows = Math.floor((h * 0.74) / sp);
    const ox = w * 0.52;
    const oy = h * 0.14;
    const lines: Point[] = [];
    for (let r = 0; r < rows; r += 2) {
      const len = Math.floor(cols * rnd(0.45, 1));
      for (let k = 0; k < len; k++) lines.push({ x: ox + k * sp, y: oy + r * sp });
    }
    const d: Dot[] = [];
    for (let r = 0; r < rows; r++) {
      for (let k = 0; k < cols; k++) {
        const u = k / cols - 0.5;
        const v = r / rows - 0.5;
        const sun = Math.max(0, 1 - Math.hypot(u - 0.12, v + 0.14) * 3.4);
        const sea = v > 0.12 ? (0.5 + 0.5 * Math.sin(u * 16 + v * 9)) * 0.7 : 0;
        d.push({ ix: ox + k * sp, iy: oy + r * sp, r: Math.min(1, sun * 1.4 + sea), del: Math.random() * 0.4, tx: 0, ty: 0, tr: 0 });
      }
    }
    d.sort(() => Math.random() - 0.5);
    d.forEach((p, i) => {
      const target = lines[i % Math.max(1, lines.length)] ?? { x: ox, y: oy };
      p.tx = target.x;
      p.ty = target.y;
      p.tr = i < lines.length ? 0.75 : 0;
    });
    return { d, sp };
  },
  step({ ctx: g, t, c }, s) {
    const base = 0.5 - 0.5 * Math.cos(t * 0.45);
    g.fillStyle = c.ink;
    g.globalAlpha = 0.5;
    for (const p of s.d) {
      let m = Math.min(1, Math.max(0, (base - p.del) / 0.6));
      m = m * m * (3 - 2 * m);
      const r = (p.r + (p.tr - p.r) * m) * s.sp * 0.4;
      if (r < 0.3) continue;
      g.beginPath();
      g.arc(p.ix + (p.tx - p.ix) * m, p.iy + (p.ty - p.iy) * m, r, 0, TAU);
      g.fill();
    }
  },
};

/* Physics-inspired networks: rings from two drifting sources interfere. */
const ripple: Scene<null> = {
  init() {
    return null;
  },
  step({ ctx: g, w, h, t, c }) {
    const lam = 22;
    const reach = Math.hypot(w, h) * 0.7;
    const sources = [
      { x: w * (0.68 + 0.07 * Math.sin(t * 0.13)), y: h * (0.4 + 0.08 * Math.cos(t * 0.17)) },
      { x: w * (0.87 + 0.05 * Math.cos(t * 0.11)), y: h * (0.66 + 0.08 * Math.sin(t * 0.19)) },
    ];
    g.strokeStyle = c.ink;
    g.lineWidth = 1.2;
    for (const src of sources) {
      for (let r = (t * 18) % lam; r < reach; r += lam) {
        g.globalAlpha = 0.3 * Math.max(0, 1 - r / reach) ** 1.5;
        g.beginPath();
        g.arc(src.x, src.y, r, 0, TAU);
        g.stroke();
      }
    }
  },
};

/* Foundation models (Language Lego): bricks drop and snap into a wall. */
interface Brick {
  c: number;
  bw: number;
  lvl: number;
  y: number;
  gold: boolean;
}
const lego: Scene<{ u: number; cols: number; ox: number; hgt: number[]; bricks: Brick[]; fall: Brick | null; fade: number; next: number }> = {
  init(w) {
    const u = Math.max(14, Math.round(w / 40));
    const cols = Math.floor((w * 0.44) / u);
    return { u, cols, ox: w - cols * u - u, hgt: new Array<number>(cols).fill(0), bricks: [], fall: null, fade: 1, next: 0 };
  },
  step({ ctx: g, h, t, c }, s, dt) {
    const u = s.u;
    const bh = u * 0.7;
    const floor = h - 8;
    const max = Math.floor((h * 0.62) / bh);
    if (dt > 0 && !s.fall && t > s.next && s.fade === 1) {
      const bw = [2, 2, 3, 4][Math.floor(Math.random() * 4)];
      const col = Math.floor(Math.random() * (s.cols - bw + 1));
      const lvl = Math.max(...s.hgt.slice(col, col + bw));
      if (lvl >= max) s.fade = 0.999;
      else s.fall = { c: col, bw, lvl, y: -u, gold: Math.random() < 0.3 };
    }
    if (s.fall) {
      const f = s.fall;
      const ty = floor - (f.lvl + 1) * bh;
      f.y = Math.min(ty, f.y + dt * 260);
      if (f.y >= ty) {
        for (let i = f.c; i < f.c + f.bw; i++) s.hgt[i] = f.lvl + 1;
        s.bricks.push(f);
        s.fall = null;
        s.next = t + 0.25;
      }
    }
    if (s.fade < 1) {
      s.fade -= dt * 0.8;
      if (s.fade <= 0) {
        s.bricks = [];
        s.hgt.fill(0);
        s.fade = 1;
      }
    }
    const all = s.fall ? [...s.bricks, s.fall] : s.bricks;
    for (const b of all) {
      const x = s.ox + b.c * u;
      const y = b === s.fall ? b.y : floor - (b.lvl + 1) * bh;
      g.globalAlpha = 0.45 * Math.max(0, s.fade);
      g.fillStyle = b.gold ? c.accent : c.ink;
      g.fillRect(x + 1, y, b.bw * u - 2, bh - 1);
      for (let i = 0; i < b.bw; i++) g.fillRect(x + i * u + u * 0.28, y - u * 0.16, u * 0.44, u * 0.16);
    }
  },
};

/* Alignment: needles turn to face a target; slow ones show gold while off. */
interface Needle {
  x: number;
  y: number;
  an: number;
  k: number;
}
const needles: Scene<{ a: Needle[]; sp: number }> = {
  init(w, h) {
    const sp = 26;
    const a: Needle[] = [];
    for (let y = sp / 2; y < h; y += sp) {
      for (let x = sp / 2; x < w; x += sp) a.push({ x, y, an: rnd(0, TAU), k: Math.random() < 0.12 ? 0.15 : rnd(1.5, 3) });
    }
    return { a, sp };
  },
  step({ ctx: g, w, h, t, ptr, c }, s, dt) {
    const target = ptr ?? { x: w * (0.68 + 0.24 * Math.sin(t * 0.21)), y: h * (0.5 + 0.35 * Math.sin(t * 0.33)) };
    const len = s.sp * 0.32;
    g.lineWidth = 1.6;
    g.lineCap = 'round';
    for (const n of s.a) {
      let d = Math.atan2(target.y - n.y, target.x - n.x) - n.an;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      n.an += d * Math.min(1, n.k * dt);
      const off = Math.abs(d) > 0.6;
      g.strokeStyle = off ? c.accent : c.ink;
      g.globalAlpha = (off ? 0.55 : 0.25) * Math.min(1, (n.x / w) * 1.6);
      g.beginPath();
      g.moveTo(n.x - Math.cos(n.an) * len, n.y - Math.sin(n.an) * len);
      g.lineTo(n.x + Math.cos(n.an) * len, n.y + Math.sin(n.an) * len);
      g.stroke();
    }
  },
};

/* Anthropomorphism: a flock from three local rules, scattering from the cursor. */
interface Boid {
  x: number;
  y: number;
  vx: number;
  vy: number;
}
const boids: Scene<Boid[]> = {
  init(w, h) {
    return Array.from({ length: Math.min(90, Math.round((w * h) / 3600)) }, () => ({
      x: rnd(w * 0.4, w),
      y: rnd(0, h),
      vx: rnd(-30, 30),
      vy: rnd(-30, 30),
    }));
  },
  step({ ctx: g, w, h, ptr, c }, flock, dt) {
    for (const a of flock) {
      let cx = 0;
      let cy = 0;
      let ax = 0;
      let ay = 0;
      let sx = 0;
      let sy = 0;
      let n = 0;
      for (const b of flock) {
        if (a === b) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = dx * dx + dy * dy;
        if (d < 3600) {
          n++;
          cx += b.x;
          cy += b.y;
          ax += b.vx;
          ay += b.vy;
          if (d < 300) {
            sx -= dx;
            sy -= dy;
          }
        }
      }
      if (n) {
        a.vx += ((cx / n - a.x) * 0.6 + (ax / n - a.vx) * 1.2 + sx * 3) * dt;
        a.vy += ((cy / n - a.y) * 0.6 + (ay / n - a.vy) * 1.2 + sy * 3) * dt;
      }
      if (ptr) {
        const dx = a.x - ptr.x;
        const dy = a.y - ptr.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d < 70) {
          a.vx += (dx / d) * 220 * dt;
          a.vy += (dy / d) * 220 * dt;
        }
      }
      const sp = Math.hypot(a.vx, a.vy) || 1;
      const lim = Math.min(55, Math.max(25, sp));
      a.vx = (a.vx / sp) * lim;
      a.vy = (a.vy / sp) * lim;
    }
    g.fillStyle = c.ink;
    for (const a of flock) {
      a.x = (a.x + a.vx * dt + w) % w;
      a.y = (a.y + a.vy * dt + h) % h;
      g.globalAlpha = 0.45 * Math.min(1, (a.x / w) * 1.8);
      g.save();
      g.translate(a.x, a.y);
      g.rotate(Math.atan2(a.vy, a.vx));
      g.beginPath();
      g.moveTo(6, 0);
      g.lineTo(-4, 3);
      g.lineTo(-4, -3);
      g.fill();
      g.restore();
    }
  },
};

/* Physical AI: a two-joint arm reaches for a target by inverse kinematics. */
const arm: Scene<Point[]> = {
  init() {
    return [];
  },
  step({ ctx: g, w, h, t, ptr, c }, trail, dt) {
    const bx = w * 0.76;
    const by = h - 14;
    const l1 = Math.min(h * 0.42, w * 0.18);
    const l2 = l1 * 0.85;
    const target = ptr && ptr.x > w * 0.45 ? ptr : { x: bx + Math.sin(t * 0.6) * l1 * 1.1, y: by - l1 * 0.95 + Math.sin(t * 1.2) * l1 * 0.35 };
    const dx = target.x - bx;
    const dy = target.y - by;
    const d = Math.min(Math.hypot(dx, dy), l1 + l2 - 1);
    const q2 = -Math.acos(Math.max(-1, Math.min(1, (d * d - l1 * l1 - l2 * l2) / (2 * l1 * l2))));
    const q1 = Math.atan2(dy, dx) - Math.atan2(l2 * Math.sin(q2), l1 + l2 * Math.cos(q2));
    const ex = bx + l1 * Math.cos(q1);
    const ey = by + l1 * Math.sin(q1);
    const fx = ex + l2 * Math.cos(q1 + q2);
    const fy = ey + l2 * Math.sin(q1 + q2);
    if (dt > 0) {
      trail.push({ x: fx, y: fy });
      if (trail.length > 90) trail.shift();
    }
    g.strokeStyle = c.accent;
    g.globalAlpha = 0.45;
    g.lineWidth = 1;
    g.beginPath();
    trail.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
    g.stroke();
    g.strokeStyle = c.ink;
    g.globalAlpha = 0.5;
    g.lineCap = 'round';
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(bx, by);
    g.lineTo(ex, ey);
    g.stroke();
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(ex, ey);
    g.lineTo(fx, fy);
    g.stroke();
    g.globalAlpha = 0.35;
    g.fillStyle = c.ink;
    g.fillRect(bx - 26, by, 52, 6);
    g.fillStyle = c.accent;
    g.globalAlpha = 0.85;
    g.beginPath();
    g.arc(target.x, target.y, 4, 0, TAU);
    g.fill();
  },
};

// Each scene keeps its own state type; the runner only passes it back.
const REGISTRY: Record<SceneName, Scene<unknown>> = {
  attn: attn as Scene<unknown>,
  morph: morph as Scene<unknown>,
  ripple: ripple as Scene<unknown>,
  lego: lego as Scene<unknown>,
  needles: needles as Scene<unknown>,
  boids: boids as Scene<unknown>,
  arm: arm as Scene<unknown>,
};

interface Slot {
  canvas: HTMLCanvasElement;
  host: HTMLElement;
  scene: Scene<unknown>;
  ctx: CanvasRenderingContext2D | null;
  state: unknown;
  w: number;
  h: number;
  t: number;
  ptr: Point | null;
  visible: boolean;
  drawn: boolean;
}

function readPalette(el: Element): Palette {
  const cs = getComputedStyle(el);
  return {
    ink: cs.getPropertyValue('--anim-ink').trim(),
    accent: cs.getPropertyValue('--anim-accent').trim(),
    muted: cs.getPropertyValue('--anim-muted').trim(),
    line: cs.getPropertyValue('--anim-line').trim(),
    font: getComputedStyle(document.body).fontFamily,
  };
}

/**
 * Starts every canvas[data-bg] on the page. The button toggles motion; its
 * label is swapped between the two data-label-* values.
 */
export function mountResearchBackgrounds(button: HTMLButtonElement | null): void {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  let paused = reduce.matches;
  let palette = readPalette(document.documentElement);

  const slots: Slot[] = [];
  document.querySelectorAll<HTMLCanvasElement>('canvas[data-bg]').forEach((canvas) => {
    const name = canvas.dataset.bg as SceneName;
    const host = canvas.parentElement;
    if (!host || !(name in REGISTRY)) return;
    slots.push({ canvas, host, scene: REGISTRY[name], ctx: null, state: null, w: 0, h: 0, t: 0, ptr: null, visible: false, drawn: false });
  });
  if (slots.length === 0) return;

  const redrawAll = () => {
    palette = readPalette(document.documentElement);
    for (const s of slots) s.drawn = false;
  };
  new MutationObserver(redrawAll).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  const label = () => {
    if (!button) return;
    button.textContent = (paused ? button.dataset.labelPlay : button.dataset.labelPause) ?? '';
  };
  label();
  button?.addEventListener('click', () => {
    paused = !paused;
    label();
  });
  reduce.addEventListener('change', () => {
    paused = reduce.matches;
    label();
  });

  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        const slot = slots.find((s) => s.host === e.target);
        if (slot) slot.visible = e.isIntersecting;
      }
    },
    { rootMargin: '100px' },
  );
  for (const slot of slots) {
    io.observe(slot.host);
    slot.host.addEventListener('pointermove', (e) => {
      const r = slot.host.getBoundingClientRect();
      slot.ptr = { x: e.clientX - r.left, y: e.clientY - r.top };
      if (paused) slot.drawn = false;
    });
    slot.host.addEventListener('pointerleave', () => {
      slot.ptr = null;
    });
  }

  const fit = (slot: Slot): boolean => {
    const r = slot.canvas.getBoundingClientRect();
    const w = Math.round(r.width);
    const h = Math.round(r.height);
    if (w === slot.w && h === slot.h && slot.ctx) return false;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    slot.w = w;
    slot.h = h;
    slot.canvas.width = w * dpr;
    slot.canvas.height = h * dpr;
    slot.ctx = slot.canvas.getContext('2d');
    slot.ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    slot.state = slot.scene.init(w, h);
    slot.t = 0;
    return true;
  };

  let last = performance.now();
  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    for (const slot of slots) {
      if (!slot.visible) continue;
      const resized = fit(slot);
      if (!slot.ctx || slot.w === 0 || slot.h === 0) continue;
      if (paused && !resized && slot.drawn) continue;
      if (!paused) slot.t += dt;
      slot.ctx.clearRect(0, 0, slot.w, slot.h);
      slot.scene.step({ ctx: slot.ctx, w: slot.w, h: slot.h, t: slot.t, ptr: slot.ptr, c: palette }, slot.state, paused ? 0 : dt);
      slot.ctx.globalAlpha = 1;
      slot.drawn = true;
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
