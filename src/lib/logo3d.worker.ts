/**
 * Background thread for the 3D logo: turns the flat logo into a distance map and
 * measures its two colours. Kept off the page's main thread so loading stays quick.
 */
/** Exact 1-D squared distance transform (Felzenszwalb and Huttenlocher). */
function transform1d(f: Float64Array, n: number): Float64Array {
  const d = new Float64Array(n);
  const v = new Int32Array(n);
  const z = new Float64Array(n + 1);
  let k = 0;
  z[0] = -Infinity;
  z[1] = Infinity;
  for (let q = 1; q < n; q++) {
    let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) {
      k--;
      s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    }
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = Infinity;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    d[q] = (q - v[k]) * (q - v[k]) + f[v[k]];
  }
  return d;
}

/** Distance (in pixels) from every pixel to the nearest pixel where `target` is true. */
function distanceTo(target: Uint8Array, w: number, h: number): Float64Array {
  const far = 1e9;
  const grid = new Float64Array(w * h);
  for (let i = 0; i < grid.length; i++) grid[i] = target[i] ? 0 : far;
  for (let x = 0; x < w; x++) {
    const column = new Float64Array(h);
    for (let y = 0; y < h; y++) column[y] = grid[y * w + x];
    const out = transform1d(column, h);
    for (let y = 0; y < h; y++) grid[y * w + x] = out[y];
  }
  for (let y = 0; y < h; y++) {
    const out = transform1d(grid.slice(y * w, y * w + w), w);
    for (let x = 0; x < w; x++) grid[y * w + x] = Math.sqrt(out[x]);
  }
  return grid;
}


const RANGE_PX = 12;

self.onmessage = (event: MessageEvent<{ pixels: Uint8ClampedArray; width: number; height: number }>) => {
  const { pixels: px, width, height } = event.data;

  // The letters are the lighter of the two colours; split halfway on the green channel.
  let low = 255;
  let high = 0;
  for (let i = 1; i < px.length; i += 4) {
    low = Math.min(low, px[i]);
    high = Math.max(high, px[i]);
  }
  const cut = (low + high) / 2;
  const inside = new Uint8Array(width * height);
  const outside = new Uint8Array(width * height);
  const sums = [
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ];
  for (let i = 0; i < inside.length; i++) {
    const letter = px[i * 4 + 1] > cut;
    inside[i] = letter ? 1 : 0;
    outside[i] = letter ? 0 : 1;
    // colours are averaged away from the blurred boundary
    if (Math.abs(px[i * 4 + 1] - cut) > (high - low) * 0.3) {
      const s = sums[letter ? 1 : 0];
      s[0] += px[i * 4];
      s[1] += px[i * 4 + 1];
      s[2] += px[i * 4 + 2];
      s[3] += 1;
    }
  }
  const mean = (s: number[]) => [s[0] / s[3] / 255, s[1] / s[3] / 255, s[2] / s[3] / 255];

  const toLetter = distanceTo(inside, width, height);
  const toGap = distanceTo(outside, width, height);
  const sdf = new Uint8Array(width * height * 4);
  for (let i = 0; i < inside.length; i++) {
    const signed = inside[i] ? -(toGap[i] - 0.5) : toLetter[i] - 0.5;
    const value = Math.round((Math.max(-1, Math.min(1, signed / RANGE_PX)) * 0.5 + 0.5) * 255);
    sdf.set([value, value, value, 255], i * 4);
  }
  const reply = { sdf, width, height, rangePx: RANGE_PX, base: mean(sums[0]), ink: mean(sums[1]) };
  (self as unknown as { postMessage(m: unknown, t: Transferable[]): void }).postMessage(reply, [sdf.buffer]);
};
