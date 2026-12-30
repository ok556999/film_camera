import { FILMS, filmById, gradeCanvas, cropCanvas, resizeLongEdge } from "./films.js";
import { FRAMES, frameById, frameSrc, loadFrameImage, randomStyle, FRAME_W, FRAME_H, WIN } from "./frames.js";

const RATIOS = [
  { id: "original", label: "原比例", value: null, icon: [15, 20] },
  { id: "1:1", label: "1:1", value: 1, icon: [17, 17] },
  { id: "4:5", label: "4:5", value: 4 / 5, icon: [15, 19] },
  { id: "3:4", label: "3:4", value: 3 / 4, icon: [14, 19] },
  { id: "9:16", label: "9:16", value: 9 / 16, icon: [11, 20] },
];

const SIZES = [
  { id: "original", label: "與原圖相同" },
  { id: "edge2048", label: "長邊 2048 像素", longEdge: 2048 },
  { id: "edge1280", label: "長邊 1280 像素", longEdge: 1280 },
  { id: "file2m", label: "檔案約 2 MB", maxBytes: 2 * 1024 * 1024 },
  { id: "file1m", label: "檔案約 1 MB", maxBytes: 1 * 1024 * 1024 },
  { id: "file500k", label: "檔案約 500 KB", maxBytes: 500 * 1024 },
];

const COLORS = ["#F2F0EA", "#1A1B19", "#C8102E", "#E4577A", "#E8C547"];
const WIDTHS = [3, 6, 11];

const BACK = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>`;
const CHECK = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`;
const CHEV = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg>`;

const state = {
  screen: "entry",
  mode: 1,
  filmId: "none",
  original: null,
  cropId: "original",
  sizeId: "original",
  sizeOpen: false,
  brightness: 0,
  frameId: "none",
  frameStyle: null,
  resolvedStyle: null,
  tool: null,
  color: "#C8102E",
  width: 6,
  text: "",
  textDraft: "",
  textX: 0.5,
  textY: 0.88,
  textSize: 19,
  strokes: [],
  currentStroke: null,
  zoom: 1,
  panX: 0,
  panY: 0,
  cameraFake: false,
  cameraNote: "",
  saveMsg: "",
  lastExport: null,
};

const app = document.getElementById("app");
let cameraStream = null;
let cameraRAF = 0;
let fakeScene = null;
let liveCanvas = null;
let pointers = new Map();
let pinchStart = null;

function ratioValue() {
  return RATIOS.find((r) => r.id === state.cropId)?.value ?? null;
}
function sizeOpt() {
  return SIZES.find((s) => s.id === state.sizeId) || SIZES[0];
}
function processedPhoto(withGrain = true) {
  if (!state.original) return null;
  let c = gradeCanvas(state.original, state.filmId, state.brightness, withGrain);
  c = cropCanvas(c, ratioValue());
  const size = sizeOpt();
  if (size.longEdge) c = resizeLongEdge(c, size.longEdge);
  return c;
}

function stopCamera() {
  if (cameraRAF) cancelAnimationFrame(cameraRAF);
  cameraRAF = 0;
  if (cameraStream) {
    cameraStream.getTracks().forEach((t) => t.stop());
    cameraStream = null;
  }
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

async function ensureFakeScene() {
  if (!fakeScene) fakeScene = await loadImage("assets/scene.jpg");
  return fakeScene;
}

function wantFakeCamera() {
  const q = new URLSearchParams(location.search);
  return q.get("camera") === "fake" || q.get("fake") === "1";
}

async function startCamera(video) {
  stopCamera();
  state.cameraFake = false;
  state.cameraNote = "";
  if (!wantFakeCamera() && navigator.mediaDevices?.getUserMedia) {
    try {
      cameraStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1440 } },
        audio: false,
      });
      video.srcObject = cameraStream;
      await video.play();
      return;
    } catch (err) {
      state.cameraNote = "未能使用鏡頭，改用示範畫面";
    }
  } else {
    state.cameraNote = "未能使用鏡頭，改用示範畫面";
  }
  state.cameraFake = true;
  await ensureFakeScene();
}

function drawCover(ctx, source, dw, dh, t = 0) {
  const sw = source.videoWidth || source.width;
  const sh = source.videoHeight || source.height;
  const scale = Math.max(dw / sw, dh / sh);
  const cw = dw / scale;
  const ch = dh / scale;
  const ox = (sw - cw) / 2 + Math.sin(t / 1800) * Math.min(12, (sw - cw) / 4);
  const oy = (sh - ch) / 2 + Math.cos(t / 2200) * Math.min(10, (sh - ch) / 4);
  ctx.drawImage(source, ox, oy, cw, ch, 0, 0, dw, dh);
}

function startPreviewLoop(video, canvas) {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const tick = (now) => {
    const parent = canvas.parentElement;
    const dw = Math.max(2, parent.clientWidth);
    const dh = Math.max(2, parent.clientHeight);
    if (canvas.width !== dw || canvas.height !== dh) {
      canvas.width = dw;
      canvas.height = dh;
    }
    const src = state.cameraFake ? fakeScene : video;
    if (src && (state.cameraFake || video.readyState >= 2)) {
      const tmp = document.createElement("canvas");
      tmp.width = dw;
      tmp.height = dh;
      const tctx = tmp.getContext("2d");
      if (state.cameraFake) drawCover(tctx, src, dw, dh, now);
      else drawCover(tctx, src, dw, dh, 0);
      if (state.filmId === "none") {
        ctx.drawImage(tmp, 0, 0);
      } else {
        const graded = gradeCanvas(tmp, state.filmId, 0, false);
        ctx.drawImage(graded, 0, 0);
      }
    }
    cameraRAF = requestAnimationFrame(tick);
  };
  cameraRAF = requestAnimationFrame(tick);
}

function capturePhoto(video) {
  const canvas = document.createElement("canvas");
  if (state.cameraFake) {
    canvas.width = fakeScene.width;
    canvas.height = fakeScene.height;
    canvas.getContext("2d").drawImage(fakeScene, 0, 0);
  } else {
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 960;
    canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
  }
  state.original = canvas;
  state.cropId = "original";
  state.sizeId = "original";
  state.brightness = 0;
  state.frameId = "none";
  state.frameStyle = null;
  state.resolvedStyle = null;
  state.tool = null;
  state.text = "";
  state.textX = 0.5;
  state.textY = 0.88;
  state.textSize = 19;
  state.strokes = [];
  state.zoom = 1;
  state.panX = 0;
  state.panY = 0;
  state.saveMsg = "";
  state.lastExport = null;
}

function render() {
  stopCamera();
  if (state.screen === "entry") renderEntry();
  else if (state.screen === "film") renderFilm();
  else if (state.screen === "camera") renderCamera();
  else if (state.screen === "edit") renderEdit();
  else if (state.screen === "frame") renderFrame();
  else if (state.screen === "save") renderSave();
}

function renderEntry() {
  app.innerHTML = `
    <div class="screen" data-screen="entry">
      <div class="top"><div class="brand">菲林底片模擬器</div><div class="sp"></div></div>
      <div class="hero"><h1>選擇拍攝方式</h1><p>兩個模式都可以在拍完後調校、加相框，再存入相簿。</p></div>
      <div class="modes">
        <button class="card" data-mode="1">
          <div class="thumb"><img src="assets/film-gold.jpg" alt=""></div>
          <div class="txt"><div class="kicker">模式1</div><h2>先選菲林，即時拍攝</h2><p>先選菲林，再開相機，螢幕即時顯示菲林效果。</p>
          <div class="flow"><span>選菲林</span><i>›</i><span>即時拍攝</span><i>›</i><span>調校 · 相框</span></div></div>
        </button>
        <button class="card" data-mode="2">
          <div class="thumb"><img src="assets/film-none.jpg" alt=""></div>
          <div class="txt"><div class="kicker">模式2</div><h2>先拍照，再選菲林</h2><p>先拍照，拍完之後再選菲林。</p>
          <div class="flow"><span>拍照</span><i>›</i><span>選菲林</span><i>›</i><span>調校 · 相框</span></div></div>
        </button>
      </div>
      <div class="base"><div class="note">預設沒有菲林效果。相框在影完相後才選，預設沒有相框。</div></div>
    </div>`;
  app.querySelectorAll("[data-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.mode = Number(btn.dataset.mode);
      state.filmId = "none";
      state.screen = state.mode === 1 ? "film" : "camera";
      render();
    });
  });
}

function filmRows() {
  return FILMS.map((f) => {
    const sel = f.id === state.filmId;
    return `<button class="row ${sel ? "sel" : ""}" data-film="${f.id}">
      <div class="sw"><img src="${f.thumb}" alt=""></div>
      <div class="nm"><b>${f.name}</b><small>${f.desc}</small></div>
      ${f.id === "none" ? `<span class="tag">預設</span>` : ""}
      <span class="ck">${sel ? CHECK : ""}</span>
    </button>`;
  }).join("");
}

function renderFilm() {
  const preview = filmById(state.filmId).thumb;
  app.innerHTML = `
    <div class="screen" data-screen="film">
      <div class="top">
        <button class="back" data-back>${BACK}</button>
        <div class="ttl">選擇菲林</div><div class="sp"></div><div class="mode">模式1</div>
      </div>
      <div class="film-layout">
        <div class="film-preview"><div class="box"><img src="${preview}" alt=""></div></div>
        <div class="film-side">
          <div class="list">${filmRows()}</div>
          <div class="cap">小圖為各款的近似色調示意，不是實測。</div>
          <div style="flex:1"></div>
          <div class="foot"><button class="btn" data-open-cam>開啟相機</button></div>
        </div>
      </div>
    </div>`;
  app.querySelector("[data-back]").onclick = () => { state.screen = "entry"; render(); };
  app.querySelectorAll("[data-film]").forEach((btn) => {
    btn.onclick = () => { state.filmId = btn.dataset.film; renderFilm(); };
  });
  app.querySelector("[data-open-cam]").onclick = () => { state.screen = "camera"; render(); };
}

function renderCamera() {
  const film = filmById(state.filmId);
  const plain = state.filmId === "none";
  app.innerHTML = `
    <div class="screen" data-screen="camera">
      <div class="top">
        <button class="back" data-back>${BACK}</button>
        <div class="sp"></div><div class="mode">模式${state.mode}</div>
      </div>
      <div class="vf">
        <video playsinline muted autoplay></video>
        <canvas></canvas>
        <div class="pill ${plain ? "plain" : ""}"><span class="dot"></span>${plain ? "沒有菲林效果" : film.name}</div>
      </div>
      <div class="camfoot">
        <button class="shutter" data-shutter aria-label="拍照"><i></i></button>
        <div class="note">${state.mode === 1 ? "即時畫面已套用所選菲林" : "拍攝前不選菲林，拍完後再選"}</div>
        <div class="cam-status" data-cam-status></div>
      </div>
    </div>`;
  const video = app.querySelector("video");
  const canvas = app.querySelector("canvas");
  liveCanvas = canvas;
  app.querySelector("[data-back]").onclick = () => {
    state.screen = state.mode === 1 ? "film" : "entry";
    render();
  };
  app.querySelector("[data-shutter]").onclick = () => {
    capturePhoto(video);
    state.screen = "edit";
    render();
  };
  startCamera(video).then(() => {
    const status = app.querySelector("[data-cam-status]");
    if (status) status.textContent = state.cameraNote;
    startPreviewLoop(video, canvas);
  });
}

function drawPreviewCanvas(canvas, photo) {
  if (!photo) return;
  canvas.width = photo.width;
  canvas.height = photo.height;
  canvas.getContext("2d").drawImage(photo, 0, 0);
}

function renderEdit() {
  const photo = processedPhoto(true);
  const filmHint = state.mode === 2 ? "拍後第一次選菲林，預設沒有菲林效果" : "可轉換菲林";
  app.innerHTML = `
    <div class="screen" data-screen="edit">
      <div class="top">
        <button class="back" data-back>${BACK}</button>
        <div class="ttl">調校</div><div class="sp"></div><div class="mode">模式${state.mode}</div>
      </div>
      <div class="edit-layout">
        <div class="prev"><div class="box"><canvas></canvas></div></div>
        <div class="panel">
          <div class="sec">
            <div class="h"><b>菲林</b><span>${filmHint}</span></div>
            <div class="chips">
              ${FILMS.map((f) => `<button class="chip ${f.id === state.filmId ? "sel" : ""}" data-film="${f.id}"><div class="th"><img src="${f.thumb}" alt=""></div><small>${f.short}</small></button>`).join("")}
            </div>
            <div class="keep">轉換菲林時，保留大小、裁切和光暗。</div>
          </div>
          <div class="sec">
            <button class="line" data-size-toggle style="border-top:1px solid #2C2E2B"><b>輸出尺寸</b><span class="v">${sizeOpt().label} ${CHEV}</span></button>
            <div class="size-opts ${state.sizeOpen ? "open" : ""}">
              ${SIZES.map((s) => `<button class="${s.id === state.sizeId ? "on" : ""}" data-size="${s.id}">${s.label}</button>`).join("")}
            </div>
            <div class="h" style="margin:10px 0 0"><b>裁切比例</b><span>置中裁切</span></div>
            <div class="ratios">
              ${RATIOS.map((r) => `<button class="${r.id === state.cropId ? "on" : ""}" data-crop="${r.id}"><i class="ic" style="width:${r.icon[0]}px;height:${r.icon[1]}px"></i>${r.label}</button>`).join("")}
            </div>
          </div>
          <div class="sec">
            <div class="h" style="margin-bottom:0"><b>光暗</b><span>調整整張相片</span></div>
            <div class="slider">
              <span class="lab">−</span>
              <input type="range" min="-100" max="100" value="${state.brightness}" data-bright>
              <span class="lab">+</span>
              <span class="val" data-bright-val>${state.brightness}</span>
            </div>
          </div>
          <div class="foot" style="background:#1A1B19;padding:10px 0 16px"><button class="btn" data-next>下一步：選擇相框</button></div>
        </div>
      </div>
    </div>`;
  drawPreviewCanvas(app.querySelector(".prev canvas"), photo);
  app.querySelector("[data-back]").onclick = () => { state.screen = "camera"; render(); };
  app.querySelectorAll("[data-film]").forEach((btn) => {
    btn.onclick = () => { state.filmId = btn.dataset.film; renderEdit(); };
  });
  app.querySelector("[data-size-toggle]").onclick = () => { state.sizeOpen = !state.sizeOpen; renderEdit(); };
  app.querySelectorAll("[data-size]").forEach((btn) => {
    btn.onclick = () => { state.sizeId = btn.dataset.size; state.sizeOpen = false; renderEdit(); };
  });
  app.querySelectorAll("[data-crop]").forEach((btn) => {
    btn.onclick = () => { state.cropId = btn.dataset.crop; renderEdit(); };
  });
  const range = app.querySelector("[data-bright]");
  range.oninput = () => {
    state.brightness = Number(range.value);
    app.querySelector("[data-bright-val]").textContent = state.brightness;
    drawPreviewCanvas(app.querySelector(".prev canvas"), processedPhoto(true));
  };
  app.querySelector("[data-next]").onclick = () => { state.screen = "frame"; render(); };
}

function miniPrint(kind, style, photoUrl) {
  if (kind === "none") {
    return `<div class="none"><img src="${photoUrl}" alt=""></div>`;
  }
  return `<div class="print"><img class="pic" src="${photoUrl}" alt=""><div class="fr"><img src="${frameSrc(kind, style)}" alt=""></div></div>`;
}

function currentPhotoURL() {
  const photo = processedPhoto(true);
  return photo ? photo.toDataURL("image/jpeg", 0.86) : "assets/film-none.jpg";
}

function previewStyle() {
  if (state.frameStyle != null) return state.frameStyle;
  if (state.resolvedStyle != null) return state.resolvedStyle;
  return 0;
}

function renderFrame() {
  const photoUrl = currentPhotoURL();
  const framed = state.frameId !== "none";
  const style = previewStyle();
  const frame = frameById(state.frameId);
  app.innerHTML = `
    <div class="screen" data-screen="frame">
      <div class="top">
        <button class="back" data-back>${BACK}</button>
        <div class="ttl">相框</div><div class="sp"></div><div class="step">拍後</div>
      </div>
      <div class="frame-layout">
        <div class="stage">
          ${framed
            ? `<div class="print"><div class="win"><img class="pic" src="${photoUrl}" alt=""></div><div class="fr"><img src="${frameSrc(state.frameId, style)}" alt=""></div></div>`
            : `<div class="plain"><img src="${photoUrl}" alt=""></div>`}
        </div>
        <div class="panel">
          <div class="kinds">
            <button class="kind ${state.frameId === "none" ? "sel" : ""}" data-frame="none">
              <div class="th">${miniPrint("none", 0, photoUrl)}</div><small>沒有相框</small>
            </button>
            ${FRAMES.map((f) => `<button class="kind ${state.frameId === f.id ? "sel" : ""}" data-frame="${f.id}"><div class="th">${miniPrint(f.id, 0, photoUrl)}</div><small>${f.short}</small></button>`).join("")}
          </div>
          <div class="full">${framed ? frame.full : "預設沒有相框。選一款相框後，可再自選該款的款式。"}</div>
          ${framed ? `
            <div class="styles">
              <div class="h"><b>款式</b><span>共 10 種</span></div>
              <div class="srow">
                ${Array.from({ length: 10 }, (_, i) => `<button class="st ${state.frameStyle === i ? "sel" : ""}" data-style="${i}"><div class="print"><div class="win"><img class="pic" src="${photoUrl}" alt=""></div><div class="fr"><img src="${frameSrc(state.frameId, i)}" alt=""></div></div><small>${i + 1}</small></button>`).join("")}
              </div>
              <div class="rand">可自選款式；沒有選款式，就隨機使用其中一種。</div>
            </div>` : ""}
          <div style="flex:1"></div>
          <div class="foot" style="background:#1A1B19;padding:10px 0 16px"><button class="btn" data-next>下一步：儲存</button></div>
        </div>
      </div>
    </div>`;
  app.querySelector("[data-back]").onclick = () => { state.screen = "edit"; render(); };
  app.querySelectorAll("[data-frame]").forEach((btn) => {
    btn.onclick = () => {
      const id = btn.dataset.frame;
      if (id !== state.frameId) {
        state.frameId = id;
        state.frameStyle = null;
        state.resolvedStyle = null;
      }
      renderFrame();
    };
  });
  app.querySelectorAll("[data-style]").forEach((btn) => {
    btn.onclick = () => {
      state.frameStyle = Number(btn.dataset.style);
      state.resolvedStyle = state.frameStyle;
      renderFrame();
    };
  });
  app.querySelector("[data-next]").onclick = () => {
    if (state.frameId !== "none" && state.frameStyle == null) {
      state.resolvedStyle = randomStyle();
    } else if (state.frameId !== "none") {
      state.resolvedStyle = state.frameStyle;
    } else {
      state.resolvedStyle = null;
    }
    state.zoom = 1;
    state.panX = 0;
    state.panY = 0;
    state.screen = "save";
    render();
  };
}

function coverLayout(photo, winW, winH, zoom, panX, panY) {
  const cover = Math.max(winW / photo.width, winH / photo.height);
  const scale = Math.max(1, zoom);
  const dw = photo.width * cover * scale;
  const dh = photo.height * cover * scale;
  let x = (winW - dw) / 2 + panX;
  let y = (winH - dh) / 2 + panY;
  x = Math.min(0, Math.max(winW - dw, x));
  y = Math.min(0, Math.max(winH - dh, y));
  return { dw, dh, x, y, scale };
}

function clampPan(photo, winW, winH) {
  const layout = coverLayout(photo, winW, winH, state.zoom, state.panX, state.panY);
  state.zoom = layout.scale;
  state.panX = layout.x - (winW - layout.dw) / 2;
  state.panY = layout.y - (winH - layout.dh) / 2;
}

function paintSavePhoto() {
  const photo = processedPhoto(true);
  const win = app.querySelector(".win") || app.querySelector(".plain");
  if (!photo || !win) return;
  let canvas = win.querySelector("canvas.pic");
  if (!canvas) {
    canvas = document.createElement("canvas");
    canvas.className = "pic";
    win.prepend(canvas);
  }
  const rect = win.getBoundingClientRect();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.max(2, Math.round(rect.width * dpr));
  canvas.height = Math.max(2, Math.round(rect.height * dpr));
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (state.frameId === "none") {
    const cover = Math.max(canvas.width / photo.width, canvas.height / photo.height);
    const dw = photo.width * cover;
    const dh = photo.height * cover;
    ctx.drawImage(photo, (canvas.width - dw) / 2, (canvas.height - dh) / 2, dw, dh);
  } else {
    clampPan(photo, rect.width, rect.height);
    const layout = coverLayout(photo, rect.width, rect.height, state.zoom, state.panX, state.panY);
    ctx.drawImage(photo, layout.x * dpr, layout.y * dpr, layout.dw * dpr, layout.dh * dpr);
  }
  paintStrokes();
}

function paintStrokes() {
  const layer = app.querySelector(".draw-layer");
  const host = app.querySelector(".print") || app.querySelector(".plain");
  if (!layer || !host) return;
  const rect = host.getBoundingClientRect();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  layer.width = Math.max(2, Math.round(rect.width * dpr));
  layer.height = Math.max(2, Math.round(rect.height * dpr));
  const ctx = layer.getContext("2d");
  ctx.clearRect(0, 0, layer.width, layer.height);
  const all = state.currentStroke ? state.strokes.concat([state.currentStroke]) : state.strokes;
  for (const s of all) {
    if (s.points.length < 1) continue;
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = s.width * dpr;
    if (s.erase) {
      ctx.globalCompositeOperation = "destination-out";
      ctx.strokeStyle = "#000";
    } else {
      ctx.globalCompositeOperation = "source-over";
      ctx.strokeStyle = s.color;
    }
    ctx.beginPath();
    s.points.forEach((p, i) => {
      const x = p.x * layer.width;
      const y = p.y * layer.height;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
    ctx.restore();
  }
}

function pointerPos(e, el) {
  const r = el.getBoundingClientRect();
  return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height, cx: e.clientX, cy: e.clientY };
}

function clampText() {
  state.textX = Math.min(0.95, Math.max(0.05, state.textX));
  state.textY = Math.min(0.95, Math.max(0.05, state.textY));
  state.textSize = Math.min(64, Math.max(10, state.textSize));
}

function applyTextStyle() {
  const cap = app.querySelector(".cap-txt");
  if (!cap) return;
  clampText();
  cap.textContent = state.text;
  cap.style.color = state.color;
  cap.style.left = `${state.textX * 100}%`;
  cap.style.top = `${state.textY * 100}%`;
  cap.style.fontSize = `${state.textSize}px`;
  cap.classList.toggle("has-text", Boolean(state.text));
}

function hitText(e) {
  const cap = app.querySelector(".cap-txt");
  if (!cap || !state.text) return false;
  if (e.target === cap || cap.contains(e.target)) return true;
  const r = cap.getBoundingClientRect();
  return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
}

function bindSaveGestures() {
  const host = app.querySelector(".print") || app.querySelector(".plain");
  const win = app.querySelector(".win") || app.querySelector(".plain");
  if (!host) return;
  let owner = null;

  const stopPage = (e) => {
    if (e.cancelable) e.preventDefault();
  };

  const beginPhotoPinch = () => {
    const pts = [...pointers.values()];
    const dx = pts[0].x - pts[1].x;
    const dy = pts[0].y - pts[1].y;
    pinchStart = {
      dist: Math.hypot(dx, dy),
      zoom: state.zoom,
      panX: state.panX,
      panY: state.panY,
      mx: (pts[0].x + pts[1].x) / 2,
      my: (pts[0].y + pts[1].y) / 2,
    };
  };

  const beginTextPinch = () => {
    const pts = [...pointers.values()];
    pinchStart = {
      dist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y),
      size: state.textSize,
    };
  };

  const onDown = (e) => {
    stopPage(e);
    host.setPointerCapture?.(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (state.tool === "brush" || state.tool === "eraser") {
      owner = "draw";
      const p = pointerPos(e, host);
      state.currentStroke = {
        color: state.color,
        width: state.tool === "eraser" ? state.width * 2.2 : state.width,
        erase: state.tool === "eraser",
        points: [{ x: p.x, y: p.y }],
      };
      paintStrokes();
      return;
    }
    if (!owner) owner = hitText(e) ? "text" : "photo";
    if (owner === "text") {
      if (pointers.size === 1) pinchStart = { last: { x: e.clientX, y: e.clientY } };
      if (pointers.size === 2) beginTextPinch();
      return;
    }
    if (state.frameId !== "none" && pointers.size === 2) beginPhotoPinch();
    else if (pointers.size === 1) pinchStart = { last: { x: e.clientX, y: e.clientY } };
  };

  const onMove = (e) => {
    if (!pointers.has(e.pointerId) && !state.currentStroke) return;
    stopPage(e);
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (owner === "draw" && state.currentStroke) {
      const p = pointerPos(e, host);
      state.currentStroke.points.push({ x: p.x, y: p.y });
      paintStrokes();
      return;
    }
    if (owner === "text") {
      const hostRect = host.getBoundingClientRect();
      if (pointers.size === 2) {
        if (!pinchStart?.size) beginTextPinch();
        const pts = [...pointers.values()];
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        state.textSize = pinchStart.size * (dist / Math.max(1, pinchStart.dist));
        applyTextStyle();
      } else if (pointers.size === 1) {
        const last = pinchStart?.last || { x: e.clientX, y: e.clientY };
        state.textX += (e.clientX - last.x) / hostRect.width;
        state.textY += (e.clientY - last.y) / hostRect.height;
        pinchStart = { last: { x: e.clientX, y: e.clientY } };
        applyTextStyle();
      }
      return;
    }
    if (owner !== "photo" || state.frameId === "none") return;
    const photo = processedPhoto(true);
    const rect = win.getBoundingClientRect();
    if (pointers.size === 2) {
      if (!pinchStart?.zoom) beginPhotoPinch();
      const pts = [...pointers.values()];
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      state.zoom = Math.max(1, pinchStart.zoom * (dist / Math.max(1, pinchStart.dist)));
      const mx = (pts[0].x + pts[1].x) / 2;
      const my = (pts[0].y + pts[1].y) / 2;
      state.panX = pinchStart.panX + (mx - pinchStart.mx);
      state.panY = pinchStart.panY + (my - pinchStart.my);
      clampPan(photo, rect.width, rect.height);
      paintSavePhoto();
    } else if (pointers.size === 1) {
      const last = pinchStart?.last || { x: e.clientX, y: e.clientY };
      state.panX += e.clientX - last.x;
      state.panY += e.clientY - last.y;
      pinchStart = { last: { x: e.clientX, y: e.clientY } };
      clampPan(photo, rect.width, rect.height);
      paintSavePhoto();
    }
  };

  const onUp = (e) => {
    pointers.delete(e.pointerId);
    if (state.currentStroke) {
      if (state.currentStroke.points.length) state.strokes.push(state.currentStroke);
      state.currentStroke = null;
      paintStrokes();
    }
    if (pointers.size === 0) {
      owner = null;
      pinchStart = null;
    } else if (pointers.size === 1) {
      pinchStart = { last: [...pointers.values()][0], size: state.textSize, zoom: state.zoom, panX: state.panX, panY: state.panY };
    }
  };

  host.addEventListener("pointerdown", onDown, { passive: false });
  host.addEventListener("pointermove", onMove, { passive: false });
  host.addEventListener("pointerup", onUp);
  host.addEventListener("pointercancel", onUp);
  host.addEventListener("touchstart", stopPage, { passive: false });
  host.addEventListener("touchmove", stopPage, { passive: false });
  host.addEventListener("wheel", (e) => {
    if (state.tool === "brush" || state.tool === "eraser") return;
    if (hitText(e)) {
      e.preventDefault();
      state.textSize += e.deltaY < 0 ? 1.5 : -1.5;
      applyTextStyle();
      return;
    }
    if (state.frameId === "none") return;
    e.preventDefault();
    const photo = processedPhoto(true);
    const rect = win.getBoundingClientRect();
    state.zoom = Math.max(1, state.zoom * (e.deltaY < 0 ? 1.06 : 0.94));
    clampPan(photo, rect.width, rect.height);
    paintSavePhoto();
  }, { passive: false });
}

function renderSave() {
  const photoUrl = currentPhotoURL();
  const framed = state.frameId !== "none";
  const style = state.resolvedStyle ?? 0;
  const drawing = state.tool === "brush" || state.tool === "eraser";
  app.innerHTML = `
    <div class="screen" data-screen="save">
      <div class="top">
        <button class="back" data-back>${BACK}</button>
        <div class="ttl">儲存</div><div class="sp"></div>
      </div>
      <div class="save-layout">
        <div>
          <div class="stage save-stage">
            ${framed
              ? `<div class="print ${drawing ? "drawing" : ""}">
                  <div class="win"></div>
                  <div class="fr"><img src="${frameSrc(state.frameId, style)}" alt=""></div>
                  <canvas class="draw-layer"></canvas>
                  <div class="cap-txt ${state.text ? "has-text" : ""}" style="color:${state.color};left:${state.textX * 100}%;top:${state.textY * 100}%;font-size:${state.textSize}px">${escapeHtml(state.text)}</div>
                </div>`
              : `<div class="plain ${drawing ? "drawing" : ""}">
                  <canvas class="draw-layer"></canvas>
                  <div class="cap-txt ${state.text ? "has-text" : ""}" style="color:${state.color};left:${state.textX * 100}%;top:${state.textY * 100}%;font-size:${state.textSize}px">${escapeHtml(state.text)}</div>
                </div>`}
          </div>
          <div class="gest">${framed ? "相框內相片可雙指縮放、拖動；縮小後仍填滿相片窗。文字可拖到任何位置，雙指可改大小。" : "沒有相框時，相片以原構圖顯示。文字可拖到任何位置，雙指可改大小。"}</div>
        </div>
        <div class="side">
          <div class="tools">
            <div class="trow">
              <button class="tool ${state.tool === "text" ? "on" : ""}" data-tool="text">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 6V4.5h14V6M12 4.5v15M9 19.5h6"/></svg><span>文字</span>
              </button>
              <button class="tool ${state.tool === "brush" ? "on" : ""}" data-tool="brush">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15.5 4.5l4 4L9 19H5v-4z"/><path d="M13 7l4 4"/></svg><span>畫筆</span>
              </button>
              <button class="tool ${state.tool === "eraser" ? "on" : ""}" data-tool="eraser">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15.5L13.5 6a2 2 0 0 1 2.8 0l3.7 3.7a2 2 0 0 1 0 2.8L13.5 19H8z"/><path d="M9 10.5l5 5M13.5 19H20"/></svg><span>橡皮擦</span>
              </button>
            </div>
            <div class="opts">
              ${state.tool === "text" ? `
                <div class="inputbar">
                  <input data-text maxlength="40" value="${escapeAttr(state.textDraft || state.text)}" placeholder="輸入文字">
                  <button class="done" data-text-done>完成</button>
                </div>
                <div class="orow"><span class="lab">文字大小</span><div class="size-btns">
                  <button type="button" data-text-smaller aria-label="縮小文字">−</button>
                  <button type="button" data-text-larger aria-label="放大文字">+</button>
                </div></div>` : `
                <div class="orow"><span class="lab">顏色</span><div class="sws">
                  ${COLORS.map((c) => `<button class="${c === state.color ? "on" : ""}" data-color="${c}"><b style="background:${c}"></b></button>`).join("")}
                </div></div>
                <div class="orow"><span class="lab">粗幼</span><div class="wds">
                  ${WIDTHS.map((w) => `<button class="${w === state.width ? "on" : ""}" data-width="${w}"><b style="width:${w + 1}px;height:${w + 1}px"></b></button>`).join("")}
                </div></div>`}
            </div>
          </div>
          <div class="save-msg" data-save-msg>${state.saveMsg}</div>
          <div style="flex:1"></div>
          <div class="foot">
            <button class="btn" data-save>存入相簿</button>
            <div class="note">JPG 格式，解像度盡量與原圖一樣</div>
          </div>
        </div>
      </div>
    </div>`;
  app.querySelector("[data-back]").onclick = () => { state.screen = "frame"; render(); };
  app.querySelectorAll("[data-tool]").forEach((btn) => {
    btn.onclick = () => {
      state.tool = state.tool === btn.dataset.tool ? null : btn.dataset.tool;
      if (state.tool === "text") state.textDraft = state.text;
      renderSave();
    };
  });
  app.querySelectorAll("[data-color]").forEach((btn) => {
    btn.onclick = () => { state.color = btn.dataset.color; renderSave(); };
  });
  app.querySelectorAll("[data-width]").forEach((btn) => {
    btn.onclick = () => { state.width = Number(btn.dataset.width); renderSave(); };
  });
  const input = app.querySelector("[data-text]");
  if (input) {
    input.focus();
    input.oninput = () => {
      state.textDraft = input.value;
      state.text = input.value;
      applyTextStyle();
    };
    app.querySelector("[data-text-done]").onclick = () => {
      state.text = input.value;
      state.tool = null;
      renderSave();
    };
    app.querySelector("[data-text-smaller]").onclick = () => {
      state.textSize -= 3;
      applyTextStyle();
    };
    app.querySelector("[data-text-larger]").onclick = () => {
      state.textSize += 3;
      applyTextStyle();
    };
  }
  app.querySelector("[data-save]").onclick = saveToAlbum;
  requestAnimationFrame(() => {
    paintSavePhoto();
    applyTextStyle();
    bindSaveGestures();
  });
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function escapeAttr(s) {
  return escapeHtml(s);
}

async function composeExportCanvas() {
  const photo = processedPhoto(true);
  const framed = state.frameId !== "none";
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");

  if (!framed) {
    canvas.width = photo.width;
    canvas.height = photo.height;
    ctx.drawImage(photo, 0, 0);
  } else {
    const winH = Math.max(photo.height, Math.round(photo.width * WIN.h / WIN.w));
    const winW = Math.round(winH * WIN.w / WIN.h);
    const scale = winW / WIN.w;
    canvas.width = Math.round(FRAME_W * scale);
    canvas.height = Math.round(FRAME_H * scale);
    const wx = WIN.x * scale;
    const wy = WIN.y * scale;
    const ww = WIN.w * scale;
    const wh = WIN.h * scale;
    ctx.fillStyle = "#111";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.beginPath();
    ctx.rect(wx, wy, ww, wh);
    ctx.clip();
    const previewWin = app.querySelector(".win")?.getBoundingClientRect();
    const sx = previewWin ? ww / previewWin.width : 1;
    const sy = previewWin ? wh / previewWin.height : 1;
    const exportLayout = coverLayout(photo, ww, wh, state.zoom, state.panX * sx, state.panY * sy);
    ctx.drawImage(photo, wx + exportLayout.x, wy + exportLayout.y, exportLayout.dw, exportLayout.dh);
    ctx.restore();
    const frameImg = await loadFrameImage(state.frameId, state.resolvedStyle ?? 0);
    ctx.drawImage(frameImg, 0, 0, canvas.width, canvas.height);
  }

  const strokeLayer = document.createElement("canvas");
  strokeLayer.width = canvas.width;
  strokeLayer.height = canvas.height;
  const sctx = strokeLayer.getContext("2d");
  for (const s of state.strokes) {
    if (!s.points.length) continue;
    sctx.save();
    sctx.lineCap = "round";
    sctx.lineJoin = "round";
    sctx.lineWidth = s.width * (canvas.width / 360);
    if (s.erase) {
      sctx.globalCompositeOperation = "destination-out";
      sctx.strokeStyle = "#000";
    } else {
      sctx.globalCompositeOperation = "source-over";
      sctx.strokeStyle = s.color;
    }
    sctx.beginPath();
    s.points.forEach((p, i) => {
      const x = p.x * canvas.width;
      const y = p.y * canvas.height;
      if (i === 0) sctx.moveTo(x, y);
      else sctx.lineTo(x, y);
    });
    sctx.stroke();
    sctx.restore();
  }
  ctx.drawImage(strokeLayer, 0, 0);

  if (state.text) {
    if (document.fonts?.ready) await document.fonts.ready;
    ctx.save();
    ctx.fillStyle = state.color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const host = app.querySelector(".print") || app.querySelector(".plain");
    const previewW = host?.getBoundingClientRect().width || 240;
    const fontSize = Math.max(8, state.textSize * (canvas.width / previewW));
    ctx.font = `500 ${fontSize}px "Noto Sans TC", "Noto Sans CJK TC", sans-serif`;
    ctx.letterSpacing = `${fontSize * 0.08}px`;
    const lines = String(state.text).split(/\r?\n/);
    const lineHeight = fontSize * 1.2;
    const startY = canvas.height * state.textY - ((lines.length - 1) * lineHeight) / 2;
    lines.forEach((line, i) => {
      ctx.fillText(line, canvas.width * state.textX, startY + i * lineHeight);
    });
    ctx.restore();
  }
  return canvas;
}

function canvasToJpeg(canvas, quality) {
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
}

async function encodeJpeg(canvas) {
  const size = sizeOpt();
  if (!size.maxBytes) return canvasToJpeg(canvas, 0.92);
  let lo = 0.4;
  let hi = 0.95;
  let best = await canvasToJpeg(canvas, 0.92);
  for (let i = 0; i < 7; i++) {
    const q = (lo + hi) / 2;
    const blob = await canvasToJpeg(canvas, q);
    if (blob.size > size.maxBytes) hi = q;
    else {
      lo = q;
      best = blob;
    }
  }
  if (best.size > size.maxBytes) {
    const smaller = resizeLongEdge(canvas, Math.round(Math.max(canvas.width, canvas.height) * 0.85));
    return encodeJpeg(smaller);
  }
  return best;
}

function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return url;
}

async function saveToAlbum() {
  state.saveMsg = "正在輸出 JPG…";
  const msg = app.querySelector("[data-save-msg]");
  if (msg) msg.textContent = state.saveMsg;
  const canvas = await composeExportCanvas();
  const blob = await encodeJpeg(canvas);
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const name = `film-sim-${stamp}.jpg`;
  downloadBlob(blob, name);
  state.lastExport = { name, size: blob.size, type: blob.type, width: canvas.width, height: canvas.height };
  state.saveMsg = "已下載 JPG。瀏覽器不能直接寫入系統相簿時，請在下載項目中儲存到相簿。";
  if (msg) msg.textContent = state.saveMsg;
  window.__filmSimLastExport = { blob, canvas, meta: state.lastExport };
}

window.__filmSim = {
  state,
  processedPhoto,
  composeExportCanvas,
  encodeJpeg,
  coverLayout,
};

render();
window.addEventListener("resize", () => {
  if (state.screen === "save") {
    paintSavePhoto();
    applyTextStyle();
  }
});
