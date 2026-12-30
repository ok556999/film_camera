export const FILMS = [
  { id: "none", name: "沒有菲林效果", short: "沒有菲林效果", desc: "原圖色調", thumb: "assets/film-none.jpg" },
  { id: "ektar", name: "Kodak Ektar 100", short: "Ektar 100", desc: "鮮明、飽和高", thumb: "assets/film-ektar.jpg" },
  { id: "portra", name: "Kodak portra 400", short: "portra 400", desc: "自然、略暖", thumb: "assets/film-portra.jpg" },
  { id: "ultramax", name: "Kodak ultramax 400", short: "ultramax 400", desc: "鮮明飽和", thumb: "assets/film-ultramax.jpg" },
  { id: "gold", name: "Kodak gold 200", short: "gold 200", desc: "偏暖、金黃", thumb: "assets/film-gold.jpg" },
  { id: "colorplus", name: "Kodak colorplus 200", short: "colorplus 200", desc: "柔和、復古", thumb: "assets/film-colorplus.jpg" },
  { id: "trix", name: "Kodak Tri-x 400", short: "Tri-x 400", desc: "黑白、對比明顯", thumb: "assets/film-trix.jpg" },
  { id: "e100", name: "Kodak ektachrome E100", short: "ektachrome E100", desc: "正片、色調中性", thumb: "assets/film-e100.jpg" },
];

export function filmById(id) {
  return FILMS.find((f) => f.id === id) || FILMS[0];
}

function clamp01(x) {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

function curve(x, lift = 0, gain = 1, contrast = 1) {
  x = x * gain + lift;
  x = (x - 0.5) * contrast + 0.5;
  return clamp01(x);
}

function satRGB(r, g, b, s) {
  const l = r * 0.299 + g * 0.587 + b * 0.114;
  return [clamp01(l + (r - l) * s), clamp01(l + (g - l) * s), clamp01(l + (b - l) * s)];
}

function hash2(x, y, seed) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1274126177);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function grainAt(x, y, seed, amt, luma) {
  const n = hash2(x, y, seed) * 2 - 1;
  const w = Math.max(0.3, Math.min(1, 1 - Math.abs(luma - 0.5) * 1.2));
  return n * amt * w;
}

export function gradeImageData(imageData, filmId, brightness = 0, withGrain = true) {
  const d = imageData.data;
  const w = imageData.width;
  const bright = 1 + (brightness / 100) * 0.55;
  const seeds = { ektar: 1, portra: 2, ultramax: 3, gold: 4, colorplus: 5, trix: 6, e100: 7 };
  const grains = { ektar: 0.012, portra: 0.02, ultramax: 0.022, gold: 0.035, colorplus: 0.03, trix: 0.07, e100: 0.012 };
  const seed = seeds[filmId] || 0;
  const gAmt = withGrain ? grains[filmId] || 0 : 0;

  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    let r = d[i] / 255;
    let g = d[i + 1] / 255;
    let b = d[i + 2] / 255;
    const x = p % w;
    const y = (p / w) | 0;

    if (filmId === "ektar") {
      [r, g, b] = satRGB(r, g, b, 1.45);
      r = curve(r, 0, 1, 1.12);
      g = curve(g, 0, 1, 1.12);
      b = curve(b, 0, 1, 1.12);
      b = clamp01(b * 1.03);
    } else if (filmId === "portra") {
      [r, g, b] = satRGB(r, g, b, 0.98);
      r = curve(r, 0.02, 1, 0.96);
      g = curve(g, 0.02, 1, 0.96);
      b = curve(b, 0.02, 1, 0.96);
      r = clamp01(r * 1.04 + 0.01);
      b = clamp01(b * 0.95);
    } else if (filmId === "ultramax") {
      [r, g, b] = satRGB(r, g, b, 1.3);
      r = curve(r, 0, 1, 1.08);
      g = curve(g, 0, 1, 1.08);
      b = curve(b, 0, 1, 1.08);
      r = clamp01(r * 1.03);
    } else if (filmId === "gold") {
      const gDom = g > r && g > b;
      [r, g, b] = satRGB(r, g, b, 1.08);
      r = curve(r, 0.05, 1, 0.86);
      g = curve(g, 0.05, 1, 0.86);
      b = curve(b, 0.05, 1, 0.86);
      r = clamp01(r * 1.08 + 0.03);
      g = clamp01(g * 1.03 + 0.02);
      b = clamp01(b * 0.82);
      if (gDom) r = clamp01(r + 0.05);
    } else if (filmId === "colorplus") {
      [r, g, b] = satRGB(r, g, b, 0.72);
      r = curve(r, 0.07, 1, 0.84);
      g = curve(g, 0.07, 1, 0.84);
      b = curve(b, 0.07, 1, 0.84);
      r = clamp01(r * 1.03 + 0.02);
      g = clamp01(g + 0.01);
      b = clamp01(b * 0.93 + 0.02);
    } else if (filmId === "trix") {
      let l = r * 0.3 + g * 0.55 + b * 0.15;
      l = curve(l, 0, 1, 1.3);
      r = g = b = l;
    } else if (filmId === "e100") {
      [r, g, b] = satRGB(r, g, b, 1.15);
      r = curve(r, -0.015, 1, 1.14);
      g = curve(g, -0.015, 1, 1.14);
      b = curve(b, -0.015, 1, 1.14);
    }

    if (gAmt) {
      const luma = (r + g + b) / 3;
      const n = grainAt(x, y, seed, gAmt, luma);
      r = clamp01(r + n);
      g = clamp01(g + n);
      b = clamp01(b + n);
    }

    r = clamp01(r * bright);
    g = clamp01(g * bright);
    b = clamp01(b * bright);

    d[i] = Math.round(r * 255);
    d[i + 1] = Math.round(g * 255);
    d[i + 2] = Math.round(b * 255);
  }
  return imageData;
}

export function gradeCanvas(source, filmId, brightness = 0, withGrain = true) {
  const w = source.width || source.videoWidth;
  const h = source.height || source.videoHeight;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(source, 0, 0, w, h);
  if (filmId === "none" && !brightness && !withGrain) return canvas;
  const img = ctx.getImageData(0, 0, w, h);
  gradeImageData(img, filmId, brightness, withGrain && filmId !== "none");
  ctx.putImageData(img, 0, 0);
  return canvas;
}

export function cropCanvas(source, ratio) {
  if (!ratio) return source;
  const w = source.width;
  const h = source.height;
  const current = w / h;
  let cw = w;
  let ch = h;
  let x = 0;
  let y = 0;
  if (current > ratio) {
    cw = Math.round(h * ratio);
    x = Math.round((w - cw) / 2);
  } else if (current < ratio) {
    ch = Math.round(w / ratio);
    y = Math.round((h - ch) / 2);
  }
  const canvas = document.createElement("canvas");
  canvas.width = cw;
  canvas.height = ch;
  canvas.getContext("2d").drawImage(source, x, y, cw, ch, 0, 0, cw, ch);
  return canvas;
}

export function resizeLongEdge(source, longEdge) {
  if (!longEdge) return source;
  const w = source.width;
  const h = source.height;
  const long = Math.max(w, h);
  if (long <= longEdge) return source;
  const scale = longEdge / long;
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}
