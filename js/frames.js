export const FRAME_W = 540;
export const FRAME_H = 860;
export const WIN = { x: 40, y: 40, w: 460, h: 620 };

export const FRAMES = [
  {
    id: "heart",
    short: "Heart Sketch",
    full: "富士INSTANT MINI即影即有相紙 (Heart Sketch)",
  },
  {
    id: "confetti",
    short: "Confetti",
    full: "富士instax mini即影即有菲林-Confetti",
  },
  {
    id: "mermaid",
    short: "Mermaid Tail",
    full: "instax mini 即影即有相紙 - Mermaid Tail",
  },
  {
    id: "rainbow",
    short: "Rainbow",
    full: "instant mini 即影即有相紙 - Rainbow",
  },
];

export function frameById(id) {
  return FRAMES.find((f) => f.id === id) || null;
}

export function frameSrc(kind, style) {
  return `frames/${kind}-${style + 1}.svg`;
}

const cache = new Map();

export function loadFrameImage(kind, style) {
  const src = frameSrc(kind, style);
  if (cache.has(src)) return cache.get(src);
  const p = new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
  cache.set(src, p);
  return p;
}

export function randomStyle() {
  return Math.floor(Math.random() * 10);
}
