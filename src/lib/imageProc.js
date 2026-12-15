// Image clean-up for document photos. Pure functions on greyscale pixel arrays (no DOM),
// so they can be unit-tested. src/lib/scan.js does the canvas work around them.

/** RGBA -> greyscale (Uint8ClampedArray, one byte per pixel). */
export function toGray(rgba, w, h) {
  const g = new Uint8ClampedArray(w * h);
  for (let i = 0, j = 0; j < g.length; i += 4, j += 1) g[j] = (rgba[i] * 299 + rgba[i + 1] * 587 + rgba[i + 2] * 114) / 1000;
  return g;
}

/** Brightness / contrast / glare figures used for the photo-quality warnings. */
export function photoStats(gray, w = 0, h = 0) {
  let sum = 0; let sq = 0; let glare = 0;
  const hist = new Array(256).fill(0);
  for (const v of gray) { sum += v; sq += v * v; hist[v] += 1; if (v >= 250) glare += 1; }
  const n = gray.length || 1;
  const mean = sum / n;
  let acc = 0; let median = 0;
  while (median < 255 && (acc += hist[median]) < n / 2) median += 1;
  // brightness of the four quarters: a big difference means a shadow or uneven light
  let uneven = 0;
  if (w && h) {
    const q = [0, 0, 0, 0]; const c = [0, 0, 0, 0];
    for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 4) { const k = (y < h / 2 ? 0 : 2) + (x < w / 2 ? 0 : 1); q[k] += gray[y * w + x]; c[k] += 1; }
    const m = q.map((v, i) => v / (c[i] || 1));
    uneven = Math.max(...m) - Math.min(...m);
  }
  return { mean, median, uneven, contrast: Math.sqrt(Math.max(0, sq / n - mean * mean)), glare: glare / n };
}

/**
 * Sharpness: variance of the Laplacian. Low values = blurry.
 * Measured on a copy scaled to about 1000 px wide so the number does not depend on camera resolution.
 */
export function blurScore(gray, w, h) {
  let sum = 0; let sq = 0; let n = 0;
  for (let y = 1; y < h - 1; y += 1) {
    for (let x = 1; x < w - 1; x += 1) {
      const i = y * w + x;
      const lap = 4 * gray[i] - gray[i - 1] - gray[i + 1] - gray[i - w] - gray[i + w];
      sum += lap; sq += lap * lap; n += 1;
    }
  }
  if (!n) return 0;
  const mean = sum / n;
  return sq / n - mean * mean;
}

/** Stretches contrast so the darkest 1% become black and the brightest 1% white. */
export function stretch(gray, clip = 0.01) {
  const hist = new Array(256).fill(0);
  for (const v of gray) hist[v] += 1;
  const total = gray.length;
  let lo = 0; let hi = 255; let acc = 0;
  while (lo < 255 && (acc += hist[lo]) < total * clip) lo += 1;
  acc = 0;
  while (hi > 0 && (acc += hist[hi]) < total * clip) hi -= 1;
  const range = Math.max(1, hi - lo);
  const out = new Uint8ClampedArray(gray.length);
  for (let i = 0; i < gray.length; i += 1) out[i] = ((gray[i] - lo) * 255) / range;
  return out;
}

/** 3x3 box blur (used by sharpening and as light noise reduction). */
export function boxBlur(gray, w, h) {
  const out = new Uint8ClampedArray(gray.length);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      let s = 0; let c = 0;
      for (let dy = -1; dy <= 1; dy += 1) {
        const yy = y + dy; if (yy < 0 || yy >= h) continue;
        for (let dx = -1; dx <= 1; dx += 1) {
          const xx = x + dx; if (xx < 0 || xx >= w) continue;
          s += gray[yy * w + xx]; c += 1;
        }
      }
      out[y * w + x] = s / c;
    }
  }
  return out;
}

/** Unsharp mask: brings back edges of slightly blurry digits. */
export function sharpen(gray, w, h, amount = 0.8) {
  const blur = boxBlur(gray, w, h);
  const out = new Uint8ClampedArray(gray.length);
  for (let i = 0; i < gray.length; i += 1) out[i] = gray[i] + amount * (gray[i] - blur[i]);
  return out;
}

/**
 * Adaptive threshold (Bradley–Roth with an integral image): each pixel is compared with the average
 * of its neighbourhood, so shadows and uneven lighting do not turn whole areas black.
 * Returns 0 (ink) / 255 (paper).
 */
export function adaptiveThreshold(gray, w, h, { window = Math.max(15, Math.round(w / 24)), t = 0.15 } = {}) {
  const integral = new Float64Array((w + 1) * (h + 1));
  for (let y = 1; y <= h; y += 1) {
    let row = 0;
    for (let x = 1; x <= w; x += 1) {
      row += gray[(y - 1) * w + (x - 1)];
      integral[y * (w + 1) + x] = integral[(y - 1) * (w + 1) + x] + row;
    }
  }
  const half = Math.floor(window / 2);
  const out = new Uint8ClampedArray(gray.length);
  for (let y = 0; y < h; y += 1) {
    const y0 = Math.max(0, y - half); const y1 = Math.min(h - 1, y + half);
    for (let x = 0; x < w; x += 1) {
      const x0 = Math.max(0, x - half); const x1 = Math.min(w - 1, x + half);
      const count = (x1 - x0 + 1) * (y1 - y0 + 1);
      const sum = integral[(y1 + 1) * (w + 1) + (x1 + 1)] - integral[y0 * (w + 1) + (x1 + 1)]
        - integral[(y1 + 1) * (w + 1) + x0] + integral[y0 * (w + 1) + x0];
      out[y * w + x] = gray[y * w + x] * count <= sum * (1 - t) ? 0 : 255;
    }
  }
  return out;
}

// Dark pixels of a binarised image, sampled so the angle search stays fast on phones
function inkPoints(bin, w, h, max = 40000) {
  const pts = [];
  let ink = 0;
  for (const v of bin) if (v === 0) ink += 1;
  const step = Math.max(1, Math.floor(ink / max));
  let k = 0;
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      if (bin[y * w + x] === 0 && (k++ % step === 0)) pts.push(x, y);
    }
  }
  return pts;
}

// How "line-like" the ink is when projected at an angle (high = text lines are horizontal)
function profileScore(pts, angleDeg, size) {
  const a = (angleDeg * Math.PI) / 180;
  const sin = Math.sin(a); const cos = Math.cos(a);
  const bins = new Float64Array(size * 2 + 1);
  for (let i = 0; i < pts.length; i += 2) {
    const r = Math.round(pts[i + 1] * cos - pts[i] * sin) + size;
    if (r >= 0 && r < bins.length) bins[r] += 1;
  }
  let s = 0;
  for (const b of bins) s += b * b;
  return s;
}

/**
 * Skew angle in degrees (between -maxAngle and +maxAngle) found by projection profiles.
 * Rotate the image by -angle to straighten it.
 */
export function estimateSkew(bin, w, h, { maxAngle = 10, step = 0.5 } = {}) {
  const pts = inkPoints(bin, w, h);
  if (pts.length < 200) return 0;
  const size = Math.ceil(Math.hypot(w, h));
  let best = 0; let bestScore = -1;
  for (let a = -maxAngle; a <= maxAngle + 1e-9; a += step) {
    const s = profileScore(pts, a, size);
    if (s > bestScore) { bestScore = s; best = a; }
  }
  // refine around the best angle
  for (let a = best - step; a <= best + step + 1e-9; a += step / 5) {
    const s = profileScore(pts, a, size);
    if (s > bestScore) { bestScore = s; best = a; }
  }
  return Math.round(best * 10) / 10;
}

/**
 * Is the page turned sideways? Compares how sharp the horizontal vs vertical ink profiles are.
 * Returns true when text lines most likely run vertically (photo rotated 90°).
 */
export function looksSideways(bin, w, h) {
  const rows = new Float64Array(h); const cols = new Float64Array(w);
  let ink = 0;
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) if (bin[y * w + x] === 0) { rows[y] += 1; cols[x] += 1; ink += 1; }
  if (ink < 500) return false;
  // normalised variance of each profile
  const nv = (arr) => {
    const m = arr.reduce((a, b) => a + b, 0) / arr.length;
    return arr.reduce((a, b) => a + (b - m) ** 2, 0) / arr.length / (m * m || 1);
  };
  return nv(cols) > nv(rows) * 1.6;
}

/**
 * Paper detection: the bounding box of the bright page against a darker background (table, bed, hand).
 * Returns { x, y, w, h } or null when the page already fills the photo or no clear page is found.
 */
export function findPaper(gray, w, h) {
  // Otsu threshold
  const hist = new Array(256).fill(0);
  for (const v of gray) hist[v] += 1;
  const total = gray.length;
  let sumAll = 0; for (let i = 0; i < 256; i += 1) sumAll += i * hist[i];
  let sumB = 0; let wB = 0; let best = 0; let thr = 128;
  for (let i = 0; i < 256; i += 1) {
    wB += hist[i]; if (!wB) continue;
    const wF = total - wB; if (!wF) break;
    sumB += i * hist[i];
    const between = wB * wF * ((sumB / wB) - ((sumAll - sumB) / wF)) ** 2;
    if (between > best) { best = between; thr = i; }
  }
  const rowBright = new Float64Array(h); const colBright = new Float64Array(w);
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) if (gray[y * w + x] > thr) { rowBright[y] += 1; colBright[x] += 1; }
  const span = (arr, len) => {
    let a = 0; while (a < arr.length && arr[a] / len < 0.5) a += 1;
    let b = arr.length - 1; while (b > a && arr[b] / len < 0.5) b -= 1;
    return [a, b];
  };
  const [y0, y1] = span(rowBright, w);
  const [x0, x1] = span(colBright, h);
  const bw = x1 - x0 + 1; const bh = y1 - y0 + 1;
  const area = (bw * bh) / (w * h);
  // only crop when there is a clear margin of background and the page is still most of the photo
  if (area > 0.92 || area < 0.3 || bw < w * 0.4 || bh < h * 0.4) return null;
  // never crop away anything that has text on it (a shadowed half of the page is not background)
  const edges = (x0r, y0r, x1r, y1r) => {
    let e = 0; let n = 0;
    for (let y = Math.max(1, y0r); y < Math.min(h - 1, y1r); y += 2) {
      for (let x = Math.max(1, x0r); x < Math.min(w - 1, x1r); x += 2) {
        const i = y * w + x;
        e += Math.abs(4 * gray[i] - gray[i - 1] - gray[i + 1] - gray[i - w] - gray[i + w]); n += 1;
      }
    }
    return n ? e / n : 0;
  };
  const inside = edges(x0, y0, x1, y1);
  const margins = [edges(0, 0, w, y0), edges(0, y1, w, h), edges(0, 0, x0, h), edges(x1, 0, w, h)];
  if (margins.some((m) => m > inside * 0.35)) return null;
  const pad = Math.round(Math.min(w, h) * 0.01);
  return { x: Math.max(0, x0 - pad), y: Math.max(0, y0 - pad), w: Math.min(w, bw + 2 * pad), h: Math.min(h, bh + 2 * pad) };
}

/**
 * Plain-language quality check. Thresholds were set with the test photos in tests/fixtures/dmc.
 * tooBlurry = we should not pretend we can read it.
 */
export function assessQuality({ blur, mean, median = 200, uneven = 0, contrast, glare, width, height }) {
  const warnings = [];
  const tooBlurry = blur < 30;
  // blurry: still read, but every row must be checked by hand
  const blurry = blur < 400;
  if (tooBlurry) warnings.push('The photo is too blurry to read reliably. Please take a new, sharp photo — hold the phone still and tap the screen to focus.');
  else if (blurry) warnings.push('The photo is blurry, so some numbers may be misread. Every mark has been marked for you to check.');
  if (uneven > 45) warnings.push('Part of the page is in shadow or unevenly lit. Move to even light for a better scan.');
  if (Math.min(width, height) < 500) warnings.push('The image is very small (low resolution). A larger photo or scan reads much better.');
  if (mean < 85) warnings.push('The photo is dark. Use better light or switch on the flash.');
  if (contrast < 28) warnings.push('The photo has low contrast (faded or washed out).');
  // blown-out patch on an otherwise grey page (a clean white scan is not glare)
  if (glare > 0.06 && median < 225) warnings.push('There is glare or a bright reflection on the page. Tilt the page slightly away from the light.');
  return { tooBlurry, blurry, warnings };
}
