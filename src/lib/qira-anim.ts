/**
 * QIRA page: an animated diagram of prefill with token halting. Columns are prompt tokens, rows are layers
 * (bottom = first layer). Every token is computed up to the decision layer; there most context tokens halt.
 * "Drop" mode: halted tokens are gone from the later layers, so the last token cannot attend to the answer.
 * "QIRA" mode: their keys and values for every later layer are predicted (dashed cells), so it still can.
 * Colours come from the --anim-* tokens; Pause and prefers-reduced-motion stop the motion (WCAG 2.2.2).
 */

interface Palette {
  ink: string;
  accent: string;
  muted: string;
  line: string;
  text: string;
  font: string;
}

const TOKENS = 16;
const LAYERS = 10;
const DECISION = 5; // rows 0..4 are computed for every token
const QUESTION = [12, 13, 14, 15]; // never halt
const KEEP = [2, 8]; // context tokens the selector keeps
const ANSWER = 5; // a halted context token that holds the answer
const ROW_S = 0.32; // seconds per layer
const HOLD_S = 3.2; // pause at the end of a cycle

function readPalette(): Palette {
  const cs = getComputedStyle(document.documentElement);
  const v = (n: string) => cs.getPropertyValue(n).trim();
  return {
    ink: v('--anim-ink'),
    accent: v('--anim-accent'),
    muted: v('--anim-muted'),
    line: v('--anim-line'),
    text: v('--text'),
    font: getComputedStyle(document.body).fontFamily,
  };
}

const continues = (i: number) => QUESTION.includes(i) || KEEP.includes(i);

export function mountQiraDiagram(root: HTMLElement): void {
  const canvas = root.querySelector<HTMLCanvasElement>('canvas');
  const caption = root.querySelector<HTMLElement>('[data-caption]');
  const pauseBtn = root.querySelector<HTMLButtonElement>('[data-pause]');
  const modeBtns = [...root.querySelectorAll<HTMLButtonElement>('[data-mode]')];
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const g: CanvasRenderingContext2D = ctx;

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  let paused = reduce.matches;
  let mode: 'drop' | 'qira' = 'qira';
  let t = 0;
  let palette = readPalette();
  let w = 0;
  let h = 0;
  const cycle = LAYERS * ROW_S + 1.6 + HOLD_S;
  const END = cycle - HOLD_S / 2; // a moment in the final, complete frame
  if (paused) t = END;

  const setCaption = () => {
    if (!caption) return;
    caption.textContent =
      mode === 'qira'
        ? 'QIRA: halted tokens stop computing at the decision layer, but their keys and values for every later layer are predicted (dashed), so the last token can still attend to the answer.'
        : 'Dropping: halted tokens disappear from every later layer, so the last token can no longer attend to the answer they held.';
  };
  const setMode = (m: 'drop' | 'qira') => {
    mode = m;
    for (const b of modeBtns) b.setAttribute('aria-pressed', String(b.dataset.mode === m));
    setCaption();
    t = paused ? END : 0;
    draw();
  };
  const label = () => {
    if (pauseBtn) pauseBtn.textContent = (paused ? pauseBtn.dataset.labelPlay : pauseBtn.dataset.labelPause) ?? '';
  };
  for (const b of modeBtns) b.addEventListener('click', () => setMode(b.dataset.mode === 'drop' ? 'drop' : 'qira'));
  pauseBtn?.addEventListener('click', () => {
    paused = !paused;
    label();
    draw();
  });
  reduce.addEventListener('change', () => {
    paused = reduce.matches;
    label();
  });
  new MutationObserver(() => {
    palette = readPalette();
    draw();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  const fit = () => {
    const r = canvas.getBoundingClientRect();
    const nw = Math.round(r.width);
    const nh = Math.round(r.height);
    if (nw === w && nh === h) return;
    w = nw;
    h = nh;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  function draw() {
    fit();
    if (w === 0 || h === 0) return;
    const c = palette;
    const tc = t % cycle;
    const front = Math.min(LAYERS, tc / ROW_S); // rows reached so far (fractional)
    const phone = w < 560;
    const left = phone ? 8 : 128;
    const right = 8;
    const top = phone ? 30 : 48; // room for the attention arcs above the top layer
    const bottom = 34;
    const cw = (w - left - right) / TOKENS;
    const ch = (h - top - bottom) / LAYERS;
    const pad = Math.max(1.5, Math.min(cw, ch) * 0.14);
    const x = (i: number) => left + i * cw;
    const y = (r: number) => h - bottom - (r + 1) * ch; // row 0 at the bottom
    g.clearRect(0, 0, w, h);
    g.font = `${phone ? 10 : 12}px ${c.font}`;
    g.textBaseline = 'middle';

    // decision layer
    const yd = y(DECISION - 1);
    g.strokeStyle = c.accent;
    g.lineWidth = 1.5;
    g.setLineDash([6, 4]);
    g.beginPath();
    g.moveTo(phone ? 0 : left - 8, yd);
    g.lineTo(w - right, yd);
    g.stroke();
    g.setLineDash([]);
    if (!phone) {
      g.fillStyle = c.text;
      g.textAlign = 'right';
      g.fillText('layer L', left - 12, y(LAYERS - 1) + ch / 2);
      g.fillText('decision layer', left - 12, yd - 8);
      g.fillText('layer 1', left - 12, y(0) + ch / 2);
    }

    for (let i = 0; i < TOKENS; i++) {
      for (let r = 0; r < LAYERS; r++) {
        const reach = Math.max(0, Math.min(1, front - r));
        if (reach <= 0) continue;
        const cx = x(i) + pad;
        const cy = y(r) + pad;
        const sw = cw - 2 * pad;
        const sh = ch - 2 * pad;
        const halted = r >= DECISION && !continues(i);
        g.globalAlpha = reach;
        if (!halted) {
          g.fillStyle = c.ink;
          g.globalAlpha = reach * (QUESTION.includes(i) ? 0.9 : 0.55);
          g.fillRect(cx, cy, sw, sh);
        } else if (mode === 'qira') {
          g.strokeStyle = c.accent;
          g.lineWidth = 1.2;
          g.setLineDash([3, 2]);
          g.strokeRect(cx + 0.5, cy + 0.5, sw - 1, sh - 1);
          g.setLineDash([]);
        }
        g.globalAlpha = 1;
      }
    }

    // token labels
    g.textAlign = 'center';
    for (let i = 0; i < TOKENS; i++) {
      const lx = x(i) + cw / 2;
      if (i === ANSWER) {
        g.fillStyle = c.accent;
        g.beginPath();
        g.arc(lx, h - bottom + 12, 4, 0, Math.PI * 2);
        g.fill();
      } else {
        g.fillStyle = QUESTION.includes(i) ? c.ink : c.muted;
        g.globalAlpha = 0.8;
        g.fillRect(lx - 3, h - bottom + 10, 6, 4);
        g.globalAlpha = 1;
      }
    }
    if (!phone) {
      g.fillStyle = c.text;
      g.textAlign = 'left';
      g.fillText('context', x(0), h - 8);
      g.fillText('answer', x(ANSWER) - 4, h - 8);
      g.textAlign = 'right';
      g.fillText('question', x(TOKENS), h - 8);
    }

    // attention from the last token at the top layer, once the front has arrived
    const p = Math.max(0, Math.min(1, (tc - LAYERS * ROW_S) / 1.2));
    if (p > 0) {
      const sx = x(TOKENS - 1) + cw / 2;
      const sy = y(LAYERS - 1) + ch / 2;
      const targets = [...KEEP, ANSWER, 0, 10];
      for (const j of targets) {
        const reachable = continues(j) || mode === 'qira';
        const tx = x(j) + cw / 2;
        const ty = y(LAYERS - 1) + ch / 2;
        const mx = (sx + tx) / 2;
        const my = Math.max(4, sy - (top - 4) * (0.5 + Math.abs(sx - tx) / w) * 1.6);
        g.strokeStyle = j === ANSWER ? c.accent : c.ink;
        g.globalAlpha = (reachable ? (j === ANSWER ? 0.95 : 0.45) : 0.35) * p;
        g.lineWidth = j === ANSWER ? 2.4 : 1.2;
        g.setLineDash(reachable ? [] : [2, 4]);
        g.beginPath();
        g.moveTo(sx, sy);
        // the curve is drawn up to fraction p
        const steps = 24;
        for (let k = 1; k <= steps * p; k++) {
          const u = k / steps;
          const bx = (1 - u) * (1 - u) * sx + 2 * (1 - u) * u * mx + u * u * tx;
          const by = (1 - u) * (1 - u) * sy + 2 * (1 - u) * u * my + u * u * ty;
          g.lineTo(bx, by);
        }
        g.stroke();
        g.setLineDash([]);
        if (!reachable && p >= 1) {
          // nothing to attend to: a small cross where the token used to be
          g.globalAlpha = 0.8;
          g.strokeStyle = c.muted;
          g.lineWidth = 1.5;
          const s = Math.min(cw, ch) * 0.18;
          g.beginPath();
          g.moveTo(tx - s, ty - s);
          g.lineTo(tx + s, ty + s);
          g.moveTo(tx + s, ty - s);
          g.lineTo(tx - s, ty + s);
          g.stroke();
        }
      }
      g.globalAlpha = 1;
    }
  }

  let visible = false;
  new IntersectionObserver((e) => (visible = e.some((x) => x.isIntersecting)), { rootMargin: '100px' }).observe(root);
  window.addEventListener('resize', () => draw());
  let last = performance.now();
  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (visible && !paused) {
      t += dt;
      draw();
    }
    requestAnimationFrame(frame);
  };
  label();
  setCaption();
  draw();
  requestAnimationFrame(frame);
}
