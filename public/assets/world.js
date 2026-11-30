// The 3D hallway: fog, moonlight, four crooked doors, the visitor's lantern and the ghost made of letters.
// Everything is built from code (no model files). house.js drives it through the small API returned below.
import * as THREE from "/assets/vendor/three.min.js";
import { ghostShape, ghostLetters, ghostRadius } from "/assets/core.js";

const DOOR_W = 0.92;
const DOOR_H = 1.95;
const DOOR_Z = -2;
// The ghost and the lantern stand a fixed share of the way from the doors to the camera,
// so they keep the same size on screen in every layout.
const LIGHT_SHARE = 0.34;
const GHOST_SHARE = 0.3;
const TILTS = [0.035, -0.025, 0.03, -0.04];
const LIFTS = [0.02, -0.03, 0.04, 0];

const smooth = (t) => t * t * (3 - 2 * t);
// How much bigger she looks when she has come right up to the glass.
const CLOSE_GROW = 0.9;

function canvasTexture(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function glowTexture(inner, outer = "rgba(0,0,0,0)") {
  return canvasTexture(128, 128, (g, w) => {
    const grad = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    grad.addColorStop(0, inner);
    grad.addColorStop(1, outer);
    g.fillStyle = grad;
    g.fillRect(0, 0, w, w);
  });
}

function noise(g, w, h, count, alpha) {
  for (let i = 0; i < count; i++) {
    g.fillStyle = `rgba(${Math.random() < 0.5 ? "0,0,0" : "255,240,220"},${Math.random() * alpha})`;
    g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }
}

function wallpaperTexture() {
  const tex = canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = "#2a2f45";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "rgba(170,185,230,0.12)";
    g.lineWidth = 3;
    for (let x = 0; x < w; x += 64) {
      g.beginPath();
      g.moveTo(x + 32, 0);
      g.lineTo(x + 32, h);
      g.stroke();
    }
    g.fillStyle = "rgba(190,200,240,0.09)";
    for (let y = 32; y < h; y += 64) {
      for (let x = 0; x < w; x += 64) {
        const cx = x + (y % 128 ? 0 : 32);
        g.beginPath();
        g.moveTo(cx, y - 14);
        g.lineTo(cx + 7, y);
        g.lineTo(cx, y + 14);
        g.lineTo(cx - 7, y);
        g.fill();
      }
    }
    noise(g, w, h, 900, 0.18);
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function floorTexture() {
  const tex = canvasTexture(256, 256, (g, w, h) => {
    for (let x = 0; x < w; x += 32) {
      const shade = 38 + Math.floor(Math.random() * 16);
      g.fillStyle = `rgb(${shade + 12},${shade},${shade - 8})`;
      g.fillRect(x, 0, 32, h);
      g.fillStyle = "rgba(0,0,0,0.55)";
      g.fillRect(x, 0, 2, h);
      g.fillRect(x, Math.random() * h, 32, 2);
    }
    noise(g, w, h, 1400, 0.22);
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// Old mirror glass: grey-blue silvering, fogged patches, and dark spots where the silver has worn away.
function mirrorTexture() {
  return canvasTexture(256, 256, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, "#9aa6bb");
    grad.addColorStop(0.5, "#6f7b91");
    grad.addColorStop(1, "#8d98ad");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 14; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      const r = 20 + Math.random() * 60;
      const fog = g.createRadialGradient(x, y, 0, x, y, r);
      fog.addColorStop(0, "rgba(235,240,250,0.35)");
      fog.addColorStop(1, "rgba(235,240,250,0)");
      g.fillStyle = fog;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 30; i++) {
      g.fillStyle = `rgba(20,22,30,${Math.random() * 0.35})`;
      const edge = Math.random() < 0.5;
      g.beginPath();
      g.arc(edge ? (Math.random() < 0.5 ? Math.random() * 18 : w - Math.random() * 18) : Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 0, Math.PI * 2);
      g.fill();
    }
    noise(g, w, h, 500, 0.12);
  });
}

// Soft, tileable smoke: many blurred blobs, wrapped at the edges so the texture can scroll forever.
function smokeTexture() {
  const tex = canvasTexture(256, 256, (g, w, h) => {
    for (let i = 0; i < 70; i++) {
      const x = Math.random() * w;
      const y = h * 0.15 + Math.random() * h * 0.7;
      const r = 18 + Math.random() * 46;
      for (const [dx, dy] of [[0, 0], [-w, 0], [w, 0]]) {
        const blob = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
        blob.addColorStop(0, `rgba(255,255,255,${0.08 + Math.random() * 0.1})`);
        blob.addColorStop(1, "rgba(255,255,255,0)");
        g.fillStyle = blob;
        g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
      }
    }
  });
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

// Fog on the glass with a name written in it backwards, the way a finger writes on a mirror.
function fogNameTexture(text, font, mirrored) {
  return canvasTexture(1024, 200, (g, w, h) => {
    g.translate(w / 2, h / 2);
    if (mirrored) g.scale(-1, 1);
    g.font = "120px " + font;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.filter = "blur(1.5px)";
    g.fillStyle = "rgba(230,236,248,0.75)";
    g.fillText(text, 0, 0);
    g.filter = "none";
    g.fillStyle = "rgba(230,236,248,0.35)";
    const width = g.measureText(text).width;
    for (let i = 0; i < 6; i++) g.fillRect(-width / 2 + Math.random() * width, 40 + Math.random() * 10, 3, 20 + Math.random() * 30);
  });
}

// Long black hair falling from the crown, parted around the face, with a few strands hanging across it.
function hairTexture() {
  return canvasTexture(128, 224, (g, w, h) => {
    g.lineCap = "round";
    const strand = (x0, y0, x1, y1, bend, width, alpha) => {
      g.strokeStyle = `rgba(3,3,6,${alpha})`;
      g.lineWidth = width;
      g.beginPath();
      g.moveTo(x0, y0);
      g.bezierCurveTo(x0 + bend, y0 + (y1 - y0) * 0.3, x1 - bend * 0.3, y0 + (y1 - y0) * 0.6, x1, y1);
      g.stroke();
    };
    for (let i = 0; i < 160; i++) {
      const side = i % 2 ? 1 : -1;
      const x0 = w / 2 + side * Math.random() * 14;
      const x1 = w / 2 + side * (34 + Math.random() * 26);
      strand(x0, 6 + Math.random() * 8, x1, h * (0.6 + Math.random() * 0.4), side * (26 + Math.random() * 10), 1 + Math.random() * 2.5, 0.55 + Math.random() * 0.45);
    }
    for (let i = 0; i < 16; i++) {
      const x0 = w / 2 + (Math.random() - 0.5) * 30;
      strand(x0, 10, x0 + (Math.random() - 0.5) * 22, h * (0.45 + Math.random() * 0.3), (Math.random() - 0.5) * 10, 0.8 + Math.random(), 0.5 + Math.random() * 0.3);
    }
  });
}

function roomTexture(warm) {
  return canvasTexture(64, 128, (g, w, h) => {
    const grad = g.createRadialGradient(w / 2, h * 0.72, 2, w / 2, h * 0.6, h * 0.7);
    grad.addColorStop(0, warm ? "#fff2c4" : "#5f9fb2");
    grad.addColorStop(warm ? 0.45 : 0.25, warm ? "#ffae4a" : "#10303f");
    grad.addColorStop(1, warm ? "#5a2408" : "#050d14");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  });
}

function letterTexture(ch, font) {
  return canvasTexture(64, 64, (g, w) => {
    g.font = `48px ${font}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.shadowColor = "rgba(150,210,255,0.95)";
    g.shadowBlur = 12;
    g.fillStyle = "#f4fbff";
    g.fillText(ch, w / 2, w / 2 + 3);
    g.shadowBlur = 0;
    g.fillText(ch, w / 2, w / 2 + 3);
  });
}

function labelTexture(text, font) {
  const size = 64;
  const probe = document.createElement("canvas").getContext("2d");
  probe.font = `${size}px ${font}`;
  const width = Math.ceil(probe.measureText(text).width) + 48;
  const tex = canvasTexture(width, 96, (g, w, h) => {
    g.font = `${size}px ${font}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.shadowColor = "rgba(255,190,90,1)";
    g.shadowBlur = 18;
    g.fillStyle = "#fff4dc";
    g.fillText(text, w / 2, h / 2 + 4);
  });
  return { tex, aspect: width / 96 };
}

// A brass name plate, painted on the door itself so a ghost in front of it is never covered.
function plateTexture(text, font) {
  return canvasTexture(256, 128, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, "#f0cd86");
    grad.addColorStop(1, "#b8873e");
    g.fillStyle = grad;
    g.beginPath();
    g.roundRect(4, 4, w - 8, h - 8, 14);
    g.fill();
    g.strokeStyle = "rgba(60,35,10,0.6)";
    g.lineWidth = 3;
    g.stroke();
    g.fillStyle = "#1d1207";
    g.textAlign = "center";
    g.textBaseline = "middle";
    const words = String(text).split(" ");
    let size = 60;
    let lines = [text];
    for (; size > 22; size -= 2) {
      g.font = `${size}px ${font}, "Nirmala UI", "Noto Sans Devanagari", serif`;
      if (g.measureText(text).width <= w - 30) { lines = [text]; break; }
      const cut = Math.ceil(words.length / 2);
      const two = [words.slice(0, cut).join(" "), words.slice(cut).join(" ")].filter(Boolean);
      if (two.length === 2 && size <= 48 && two.every((l) => g.measureText(l).width <= w - 30)) { lines = two; break; }
    }
    lines.forEach((l, k) => g.fillText(l, w / 2, h / 2 + (k - (lines.length - 1) / 2) * size * 1.05 + 3));
  });
}

// Her face: gaunt and grey-white, sunken cheeks, deep black eye hollows, blood running from the eyes
// and from the corners of a thin mouth. Her hair (a separate layer) hangs across it.
function maryFace() {
  return canvasTexture(128, 160, (g) => {
    const skin = g.createRadialGradient(64, 70, 6, 64, 78, 62);
    skin.addColorStop(0, "#ece6dc");
    skin.addColorStop(0.7, "#b9b2a8");
    skin.addColorStop(1, "rgba(120,114,108,0)");
    g.fillStyle = skin;
    g.beginPath();
    g.ellipse(64, 80, 40, 60, 0, 0, Math.PI * 2);
    g.fill();
    g.filter = "blur(4px)";
    g.fillStyle = "rgba(60,52,50,0.45)";
    g.beginPath();
    g.ellipse(34, 100, 9, 20, 0.2, 0, Math.PI * 2);
    g.ellipse(94, 100, 9, 20, -0.2, 0, Math.PI * 2);
    g.fill();
    g.filter = "blur(2px)";
    g.fillStyle = "rgba(2,2,4,0.97)";
    g.beginPath();
    g.ellipse(44, 66, 12, 15, 0.15, 0, Math.PI * 2);
    g.ellipse(84, 66, 12, 15, -0.15, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.ellipse(64, 122, 13, 3.5, 0, 0, Math.PI * 2);
    g.fill();
    g.filter = "none";
    const bleed = (x0, y0, x1, y1, width) => {
      g.strokeStyle = "rgba(122,0,8,0.92)";
      g.lineWidth = width;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(x0, y0);
      g.bezierCurveTo(x0 + 3, y0 + (y1 - y0) * 0.3, x1 - 3, y0 + (y1 - y0) * 0.6, x1, y1);
      g.stroke();
      g.fillStyle = "rgba(122,0,8,0.92)";
      g.beginPath();
      g.arc(x1, y1, width * 0.9, 0, Math.PI * 2);
      g.fill();
    };
    bleed(42, 78, 39, 118, 3);
    bleed(47, 78, 49, 100, 2);
    bleed(84, 78, 87, 124, 3);
    bleed(52, 123, 50, 150, 2.5);
    bleed(76, 123, 79, 146, 2.5);
  });
}

// Her old gown: grey-white cloth with long folds and stains, torn into rags at the hem.
// (Lathe texture: the hem is at the top of this canvas.)
function gownTexture() {
  return canvasTexture(128, 256, (g, w, h) => {
    g.fillStyle = "#d8d3ca";
    g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 6 + Math.random() * 8) {
      g.fillStyle = `rgba(60,55,50,${0.05 + Math.random() * 0.15})`;
      g.fillRect(x, 0, 2 + Math.random() * 3, h);
    }
    for (let i = 0; i < 9; i++) {
      const x = Math.random() * w;
      const y = 40 + Math.random() * (h - 60);
      const stain = g.createRadialGradient(x, y, 0, x, y, 10 + Math.random() * 18);
      stain.addColorStop(0, "rgba(70,50,40,0.35)");
      stain.addColorStop(1, "rgba(70,50,40,0)");
      g.fillStyle = stain;
      g.fillRect(x - 30, y - 30, 60, 60);
    }
    g.globalCompositeOperation = "destination-out";
    g.beginPath();
    g.moveTo(0, 0);
    for (let x = 0; x <= w; x += 6) g.lineTo(x, 8 + Math.random() * 34);
    g.lineTo(w, 0);
    g.closePath();
    g.fill();
    g.globalCompositeOperation = "source-over";
  });
}

// "BLOODY MARY", three times, smeared on the glass in blood-red lipstick, with drips that run down.
const BLOOD_MARKS = [
  { x: 300, y: 92, a: -0.07, s: 80 },
  { x: 720, y: 250, a: 0.05, s: 70 },
  { x: 380, y: 405, a: -0.03, s: 66 },
].map((m) => ({ ...m, drips: Array.from({ length: 7 }, () => ({ dx: Math.random() - 0.5, len: 30 + Math.random() * 90, w: 2.5 + Math.random() * 3.5 })) }));

function drawBlood(g, font, grow) {
  g.clearRect(0, 0, 1024, 512);
  for (const m of BLOOD_MARKS) {
    g.save();
    g.translate(m.x, m.y);
    g.rotate(m.a);
    g.font = `italic bold ${m.s}px ${font}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.shadowColor = "rgba(90,0,0,0.8)";
    g.shadowBlur = 5;
    g.fillStyle = "rgba(150,6,14,0.94)";
    g.fillText("BLOODY MARY", 0, 0);
    g.shadowBlur = 0;
    const width = g.measureText("BLOODY MARY").width;
    g.strokeStyle = g.fillStyle;
    g.lineCap = "round";
    for (const d of m.drips) {
      const x = d.dx * width * 0.9;
      const y0 = m.s * 0.28;
      const y1 = y0 + d.len * grow;
      g.lineWidth = d.w;
      g.beginPath();
      g.moveTo(x, y0);
      g.lineTo(x, y1);
      g.stroke();
      g.beginPath();
      g.arc(x, y1, d.w * 0.95, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }
}

// The aged oval portrait of Mary I by Antonis Mor (1554, public domain): tinted, cracked, in a gilt frame.
function portraitTexture(img) {
  return canvasTexture(256, 320, (g, w, h) => {
    g.save();
    g.beginPath();
    g.ellipse(w / 2, h / 2, w / 2 - 14, h / 2 - 14, 0, 0, Math.PI * 2);
    g.clip();
    g.fillStyle = "#1a0d08";
    g.fillRect(0, 0, w, h);
    if (img) g.drawImage(img, 14, 14, w - 28, h - 28);
    g.globalCompositeOperation = "multiply";
    g.fillStyle = "rgba(150,70,50,0.55)";
    g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = "source-over";
    const vignette = g.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, h / 2);
    vignette.addColorStop(0, "rgba(0,0,0,0)");
    vignette.addColorStop(1, "rgba(0,0,0,0.75)");
    g.fillStyle = vignette;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "rgba(240,225,200,0.35)";
    g.lineWidth = 1.2;
    for (let i = 0; i < 5; i++) {
      let x = 30 + Math.random() * (w - 60);
      let y = 20 + Math.random() * (h - 40);
      g.beginPath();
      g.moveTo(x, y);
      for (let s = 0; s < 6; s++) {
        x += (Math.random() - 0.5) * 40;
        y += (Math.random() - 0.3) * 30;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    g.restore();
    const gilt = g.createLinearGradient(0, 0, w, h);
    gilt.addColorStop(0, "#f1cf7c");
    gilt.addColorStop(0.5, "#8a5e1e");
    gilt.addColorStop(1, "#d9aa52");
    g.strokeStyle = gilt;
    g.lineWidth = 16;
    g.beginPath();
    g.ellipse(w / 2, h / 2, w / 2 - 9, h / 2 - 9, 0, 0, Math.PI * 2);
    g.stroke();
  });
}

function ghostGeometry() {
  const pts = [];
  for (let i = 0; i <= 24; i++) {
    const y = 1 - i / 24;
    pts.push(new THREE.Vector2(Math.max(0.001, ghostRadius(y)), y));
  }
  return new THREE.LatheGeometry(pts, 36);
}

// Gives the browser a moment between building steps, so no single task blocks input for long.
const pause = () => new Promise((resolve) => { setTimeout(resolve, 0); });

export async function createWorld(canvas, opts) {
  let reduced = opts.reducedMotion;
  const font = opts.font;
  // One context, made here so a missing or software-only GPU fails quietly and the flat hallway stays.
  const gl = canvas.getContext("webgl2", {
    alpha: false, depth: true, stencil: false, antialias: devicePixelRatio < 1.5,
    powerPreference: "high-performance", failIfMajorPerformanceCaveat: true,
  });
  const info = gl && gl.getExtension("WEBGL_debug_renderer_info");
  if (!gl || /swiftshader|llvmpipe|softpipe|software|basic render/i.test(String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)))) {
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    throw new Error("no hardware WebGL");
  }
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.setClearColor(0x010205);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x020308, 0.13);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 60);

  // After dark the house is almost black: the visitor's lantern is the only real light until the ghost is set free.
  const hemi = new THREE.HemisphereLight(0x5a6c9c, 0x120d0a, 0.1);
  scene.add(hemi);
  const moon = new THREE.DirectionalLight(0x9fb4ff, 0.18);
  moon.position.set(-4, 6, 3);
  scene.add(moon);

  await pause();

  /* ---------- the house ---------- */
  const wallMat = new THREE.MeshLambertMaterial({ map: wallpaperTexture() });
  // The whole far wall is the studio's mirror. What you see through it is the reflection of the room,
  // and she stands in that reflection. The glass is drawn last so it dims everything behind it.
  const mirrorTex = mirrorTexture();
  const glassMat = new THREE.MeshLambertMaterial({ map: mirrorTex, transparent: true, opacity: 0.32, depthWrite: false });
  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), glassMat);
  backWall.renderOrder = 6;
  scene.add(backWall);
  const crackCanvas = document.createElement("canvas");
  crackCanvas.width = 1024;
  crackCanvas.height = 512;
  const crackTex = new THREE.CanvasTexture(crackCanvas);
  const cracks = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: crackTex, transparent: true, depthWrite: false, opacity: 0.85 }));
  cracks.renderOrder = 7;
  scene.add(cracks);
  // Condensation on the glass. The pointer wipes a clear patch, and the breath of the room slowly fogs it again.
  const misty = document.createElement("canvas");
  misty.width = 512;
  misty.height = 256;
  const mistyCtx = misty.getContext("2d");
  mistyCtx.fillStyle = "rgba(215,224,238,0.85)";
  mistyCtx.fillRect(0, 0, 512, 256);
  const mistyTex = new THREE.CanvasTexture(misty);
  const condensation = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: mistyTex, transparent: true, depthWrite: false, opacity: 0.18 }));
  condensation.renderOrder = 7;
  scene.add(condensation);
  const glassPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -DOOR_Z);
  const fogName = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: fogNameTexture(opts.masked, font, true), transparent: true, depthWrite: false }));
  fogName.renderOrder = 7;
  scene.add(fogName);
  const bloodCanvas = document.createElement("canvas");
  bloodCanvas.width = 1024;
  bloodCanvas.height = 512;
  const bloodCtx = bloodCanvas.getContext("2d");
  drawBlood(bloodCtx, font, 0.15);
  const bloodTex = new THREE.CanvasTexture(bloodCanvas);
  bloodTex.colorSpace = THREE.SRGBColorSpace;
  const blood = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: bloodTex, transparent: true, depthWrite: false, opacity: 0.3, toneMapped: false }));
  blood.renderOrder = 7;
  scene.add(blood);
  // Her namesake's portrait, hung on the mirror's frame above the first door, with a small brass plaque.
  const portraitMat = new THREE.MeshBasicMaterial({ map: portraitTexture(null), transparent: true, color: 0x9a8f86 });
  const portrait = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.78), portraitMat);
  portrait.renderOrder = 8;
  const portraitImg = new Image();
  portraitImg.src = "/assets/mary-i.webp";
  portraitImg.decode().then(() => {
    portraitMat.map.dispose();
    portraitMat.map = portraitTexture(portraitImg);
    portraitMat.needsUpdate = true;
  }).catch(() => { /* the empty gilt frame stays */ });
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.13), new THREE.MeshBasicMaterial({ map: plateTexture("Mary I · 1554", font), color: 0xa89a88 }));
  plaque.position.set(0, -0.48, 0);
  portrait.add(plaque);
  scene.add(portrait);
  const floorMat = new THREE.MeshLambertMaterial({ map: floorTexture() });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), floorMat);
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  // The ballet barre along the mirror.
  const barre = new THREE.Mesh(new THREE.BoxGeometry(1, 0.05, 0.05), new THREE.MeshLambertMaterial({ color: 0x7a5a36 }));
  scene.add(barre);
  const sideWalls = [-1, 1].map((side) => {
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(22, 4.6), wallMat);
    wall.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
    scene.add(wall);
    return { wall, side };
  });
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(1, 16), new THREE.MeshLambertMaterial({ color: 0x0c0a10 }));
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, 4.4, 2);
  scene.add(ceiling);

  // A tall moonlit window on the left wall, with a beam of light falling across the floor.
  const windowGroup = new THREE.Group();
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2.1), new THREE.MeshBasicMaterial({ color: 0x2e3a60, fog: false }));
  windowGroup.add(pane);
  const barMat = new THREE.MeshBasicMaterial({ color: 0x0b0d16 });
  windowGroup.add(new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.1, 0.02), barMat));
  const crossBar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.06, 0.02), barMat);
  crossBar.position.y = 0.25;
  windowGroup.add(crossBar);
  scene.add(windowGroup);
  const beamTex = canvasTexture(64, 256, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, "rgba(170,195,255,0.55)");
    grad.addColorStop(1, "rgba(170,195,255,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  });
  const beam = new THREE.Mesh(
    new THREE.PlaneGeometry(1.2, 5),
    new THREE.MeshBasicMaterial({ map: beamTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.12, side: THREE.DoubleSide }),
  );
  scene.add(beam);

  // Names of earlier lost addresses scratched into the wallpaper above the doors.
  const scratch = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0.7 }));
  scratch.visible = false;
  scene.add(scratch);

  await pause();

  /* ---------- doors ---------- */
  const frameMat = new THREE.MeshLambertMaterial({ color: 0x1e120c });
  const knobMat = new THREE.MeshBasicMaterial({ color: 0xd9a85a });
  const warmTex = roomTexture(true);
  const coldTex = roomTexture(false);
  const glowWarm = glowTexture("rgba(255,180,90,0.9)");
  const doors = [];
  for (const [i, info] of opts.doors.entries()) {
    const group = new THREE.Group();
    const room = new THREE.Mesh(new THREE.PlaneGeometry(DOOR_W, DOOR_H), new THREE.MeshBasicMaterial({ color: 0x000000, fog: false }));
    room.position.set(0, DOOR_H / 2, -0.04);
    group.add(room);
    const pivot = new THREE.Group();
    pivot.position.set(-DOOR_W / 2, 0, 0);
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(DOOR_W, DOOR_H, 0.05), glassMat);
    leaf.renderOrder = 6;
    leaf.position.set(DOOR_W / 2, DOOR_H / 2, 0);
    pivot.add(leaf);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), knobMat);
    knob.position.set(DOOR_W - 0.12, DOOR_H * 0.48, 0.05);
    pivot.add(knob);
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(DOOR_W * 0.8, DOOR_W * 0.4), new THREE.MeshBasicMaterial({ map: plateTexture(info.plate, font), toneMapped: false }));
    plate.position.set(DOOR_W / 2, DOOR_H * 0.8, 0.03);
    pivot.add(plate);
    group.add(pivot);
    for (const [w, h, x, y] of [[0.09, DOOR_H + 0.12, -DOOR_W / 2 - 0.045, DOOR_H / 2 + 0.03], [0.09, DOOR_H + 0.12, DOOR_W / 2 + 0.045, DOOR_H / 2 + 0.03], [DOOR_W + 0.3, 0.12, 0, DOOR_H + 0.06]]) {
      const part = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.12), frameMat);
      part.position.set(x, y, 0.02);
      group.add(part);
    }
    let under = null;
    let light = null;
    if (info.warm) {
      under = new THREE.Mesh(new THREE.PlaneGeometry(DOOR_W * 1.3, 0.5), new THREE.MeshBasicMaterial({ map: glowWarm, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.6 }));
      under.rotation.x = -Math.PI / 2;
      under.position.set(0, 0.012, 0.2);
      group.add(under);
      light = new THREE.PointLight(0xffa64d, 0.7, 2.6, 1.5);
      light.position.set(0, 0.35, 0.45);
      group.add(light);
    }
    group.rotation.z = TILTS[i % TILTS.length];
    scene.add(group);
    doors.push({ group, pivot, room, plate, under, light, open: 0, target: 0, warm: info.warm, x: 0, z: DOOR_Z });
    await pause();
  }

  await pause();

  /* ---------- smoke: layers drifting behind the glass (in the reflection) and low in front of it ---------- */
  const smokeTex = smokeTexture();
  const smoke = [
    { z: DOOR_Z - 2.4, y: 1.5, h: 3.4, speed: 0.006, alpha: 0.32, order: 1 },
    { z: DOOR_Z - 1.1, y: 1.1, h: 2.8, speed: -0.009, alpha: 0.28, order: 1 },
    { z: DOOR_Z + 0.6, y: 0.7, h: 1.8, speed: 0.012, alpha: 0.18, order: 8 },
    { z: DOOR_Z + 1.6, y: 0.45, h: 1.3, speed: -0.016, alpha: 0.18, order: 8 },
  ].map((s, i) => {
    const map = smokeTex.clone();
    map.needsUpdate = true;
    map.repeat.set(1.6 + i * 0.4, 1);
    map.offset.x = Math.random();
    const mat = new THREE.MeshBasicMaterial({ map, color: 0xaab4c8, transparent: true, depthWrite: false, opacity: s.alpha });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
    mesh.renderOrder = s.order;
    scene.add(mesh);
    return { ...s, mesh, mat, map, phase: Math.random() * 6 };
  });

  /* ---------- the visitor's lantern ---------- */
  const lantern = new THREE.Group();
  const lanternLight = new THREE.PointLight(0xffb866, 6.5, 7, 1.6);
  lantern.add(lanternLight);
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffe3a6 }));
  lantern.add(flame);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture("rgba(255,200,120,0.85)"), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  halo.scale.set(0.9, 0.9, 1);
  lantern.add(halo);
  scene.add(lantern);
  // The candle's own reflection in the glass.
  const echo = new THREE.Group();
  echo.add(new THREE.Mesh(flame.geometry, flame.material));
  const echoHalo = new THREE.Sprite(halo.material);
  echoHalo.scale.set(0.7, 0.7, 1);
  echo.add(echoHalo);
  const echoLight = new THREE.PointLight(0xffb866, 2.2, 5, 1.6);
  echo.add(echoLight);
  scene.add(echo);

  await pause();

  /* ---------- the ghost made of letters ---------- */
  const ghostGeo = ghostGeometry();
  const basePositions = ghostGeo.attributes.position.array.slice();
  const ghost = new THREE.Group();
  const bodyMat = new THREE.MeshLambertMaterial({ map: gownTexture(), color: 0xffffff, emissive: 0x06080e, transparent: true, opacity: 0.5, depthWrite: false });
  const body = new THREE.Mesh(ghostGeo, bodyMat);
  ghost.add(body);
  const ghostGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture("rgba(150,200,255,0.55)"), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  ghostGlow.scale.set(2.1, 2.1, 1);
  ghostGlow.position.set(0, 0.5, -0.1);
  ghost.add(ghostGlow);
  const face = new THREE.Sprite(new THREE.SpriteMaterial({ map: maryFace(), transparent: true, depthWrite: false }));
  face.scale.set(0.5, 0.62, 1);
  face.position.set(0, 0.68, 0.48);
  face.renderOrder = 3;
  ghost.add(face);
  // Her long hair, falling over her face.
  const hairMat = new THREE.SpriteMaterial({ map: hairTexture(), transparent: true, depthWrite: false });
  const hair = new THREE.Sprite(hairMat);
  hair.scale.set(1.05, 1.25, 1);
  hair.position.set(0, 0.5, 0.5);
  hair.renderOrder = 3.5;
  ghost.add(hair);
  // Two pale points where her eyes are: all you can see of her when your light is somewhere else.
  const glintMat = new THREE.SpriteMaterial({ map: glowTexture("rgba(235,240,255,1)"), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, fog: false });
  const glints = [-0.11, 0.11].map((x) => {
    const s = new THREE.Sprite(glintMat);
    s.scale.setScalar(0.08);
    s.position.set(x, 0.72, 0.5);
    s.renderOrder = 4;
    ghost.add(s);
    return s;
  });

  const shape = ghostShape(80).filter((p) => p.y < 0.95 && !(p.y > 0.5 && p.y < 0.86 && Math.abs(p.x) < 0.3));
  const chars = ghostLetters(opts.name.slice(1) || opts.name, shape.length);
  const letterMats = new Map();
  for (const ch of new Set(chars)) {
    letterMats.set(ch, new THREE.SpriteMaterial({ map: letterTexture(ch, font), transparent: true, depthWrite: false }));
    if (letterMats.size % 4 === 0) await pause();
  }
  const letters = shape.map((p, i) => {
    const s = new THREE.Sprite(letterMats.get(chars[i]));
    const base = new THREE.Vector3(p.x * 1.02, p.y, p.z * 1.02 + 0.02);
    s.scale.setScalar(0.16);
    s.position.copy(base);
    s.renderOrder = 2;
    ghost.add(s);
    return { s, base, phase: Math.random() * Math.PI * 2, from: new THREE.Vector3((Math.random() - 0.5) * 6, Math.random() * 3, (Math.random() - 0.5) * 3) };
  });
  ghost.position.set(0, 0.9, DOOR_Z - 3);
  ghost.visible = Boolean(opts.arrived);
  // She is drawn after the glass, fog and condensation, so once she is near she is crisp, not behind a haze.
  ghost.traverse((o) => { o.renderOrder += 9; });
  scene.add(ghost);

  await pause();

  /* ---------- dust in the air ---------- */
  const DUST = 220;
  const dustPos = new Float32Array(DUST * 3);
  for (let i = 0; i < DUST; i++) {
    dustPos[i * 3] = (Math.random() - 0.5) * 9;
    dustPos[i * 3 + 1] = Math.random() * 4;
    dustPos[i * 3 + 2] = -2 + Math.random() * 7;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ size: 0.035, map: glowTexture("rgba(255,255,255,1)"), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xc9d6ff, opacity: 0.35 }));
  scene.add(dust);

  /* ---------- state ---------- */
  const state = {
    w: 1, h: 1, top: 0, bottom: 0,
    light: new THREE.Vector3(0.6, 1.3, 0.95),
    lightGoal: new THREE.Vector3(0.6, 1.3, 0.95),
    lightZ: 0.95, ghostZ: 0.6,
    ghostVel: new THREE.Vector3(),
    userMoved: false, intro: 0, camBase: new THREE.Vector3(), lookAt: new THREE.Vector3(),
    halfX: 2, gone: false, shake: 0,
    story: null, strays: [], label: null, flyers: [], closeAt: [], avoid: null,
    gs: 1.05, wallX: 3, arrived: Boolean(opts.arrived), arriveAt: 0, bloodGlow: 0.3, dripGrow: opts.arrived ? 1 : 0.15, dripTimer: 0, gutter: 0, wrongs: 0, tilt: 0, wasLit: true, refog: 0, lit: 1, creep: 0, stepTimer: 1.2, stepX: 0, camShake: 0, warm: 0, warmGoal: 0, closeCued: false,
  };
  const screenA = new THREE.Vector3();
  const screenB = new THREE.Vector3();
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const tmp = new THREE.Vector3();
  const lightPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.95);

  function layout() {
    const aspect = state.w / Math.max(1, state.h - state.top - state.bottom);
    const spacing = aspect < 1 ? 1.12 : Math.min(2.1, 1.3 + (aspect - 1) * 0.7);
    const n = doors.length;
    doors.forEach((d, i) => {
      const x = (i - (n - 1) / 2) * spacing;
      d.x = x;
      d.z = DOOR_Z + Math.abs(x) * 0.12;
      d.group.position.set(x, LIFTS[i % LIFTS.length], d.z);
      d.group.rotation.y = -x * 0.06;
    });
    const half = ((n - 1) / 2) * spacing + DOOR_W / 2;
    state.halfX = half;
    state.gs = aspect < 1 ? 1.1 : aspect > 2.8 ? 0.8 : 1.05;
    const wallX = half + 1.1;
    backWall.scale.set(wallX * 2, 4.6, 1);
    backWall.position.set(0, 2.3, DOOR_Z - 0.03);
    mirrorTex.wrapS = mirrorTex.wrapT = THREE.RepeatWrapping;
    mirrorTex.repeat.set(wallX * 0.6, 1.5);
    cracks.scale.set(wallX * 2, 4.6, 1);
    cracks.position.set(0, 2.3, DOOR_Z + 0.08);
    state.wallX = wallX;
    condensation.scale.set(wallX * 2, 4.6, 1);
    condensation.position.set(0, 2.3, DOOR_Z + 0.07);
    smoke.forEach((s) => {
      s.mesh.scale.set(wallX * 2 + 3, s.h, 1);
      s.mesh.position.set(0, s.y, s.z);
    });
    const bw = Math.min(6.4, half * 2 + 0.4);
    blood.scale.set(bw, bw / 2, 1);
    blood.position.set(0, 1.45, DOOR_Z + 0.075);
    portrait.position.set(doors[0].x, DOOR_H + 0.72, doors[0].z + 0.1);
    const nameW = Math.min(4.2, half * 1.6);
    fogName.scale.set(nameW, nameW * (200 / 1024), 1);
    fogName.position.set(0, DOOR_H + 0.42, DOOR_Z + 0.06);
    wallMat.map.repeat.set(wallX * 0.9, 2.2);
    barre.scale.set(wallX * 2, 1, 1);
    barre.position.set(0, 1.0, DOOR_Z + 0.3);
    floor.scale.set(wallX * 2, 24, 1);
    floor.position.set(0, 0, 0);
    floorMat.map.repeat.set(wallX * 1.4, 15);
    ceiling.scale.set(wallX * 2, 1.5, 1);
    for (const { wall, side } of sideWalls) wall.position.set(side * wallX, 2.3, 1);
    windowGroup.position.set(-wallX + 0.01, 2.2, 1.4);
    windowGroup.rotation.y = Math.PI / 2;
    beam.position.set(-wallX + 1.3, 1.6, 1.5);
    beam.rotation.set(0, Math.PI / 2, -0.75);
    scratch.position.set(0, DOOR_H + 0.95, DOOR_Z + 0.07);
    if (scratch.visible) scratch.scale.set(Math.min(6, half * 2), Math.min(6, half * 2) * (240 / 1024), 1);

    // Frame the doors inside the free band between the top bar and the talk panel.
    const bandH = Math.max(120, state.h - state.top - state.bottom);
    const bandFrac = bandH / state.h;
    const fov = aspect < 1 ? 58 : 48;
    camera.fov = fov;
    camera.aspect = state.w / state.h;
    const tan = Math.tan(THREE.MathUtils.degToRad(fov / 2));
    const contentW = half * 2 + 1.1;
    const contentH = 3.1;
    const dist = Math.max(contentW / (2 * tan * camera.aspect * 0.96), contentH / (2 * tan * bandFrac));
    state.lookAt.set(0, 1.15, DOOR_Z);
    state.camBase.set(0, 1.6, DOOR_Z + dist);
    state.lightZ = DOOR_Z + dist * LIGHT_SHARE;
    state.ghostZ = DOOR_Z + dist * GHOST_SHARE;
    lightPlane.constant = -state.lightZ;
    state.lightGoal.z = state.lightZ;
    camera.updateProjectionMatrix();
    applyCamera(0);
  }

  function applyCamera(t) {
    const drift = reduced ? 0 : 1;
    const intro = reduced ? 0 : 1 - smooth(Math.min(1, state.intro / 3.2));
    camera.position.set(
      state.camBase.x + Math.sin(t * 0.21) * 0.08 * drift + (state.light.x / Math.max(1, state.halfX)) * 0.12 * drift,
      state.camBase.y + Math.sin(t * 0.17) * 0.04 * drift + intro * 0.5,
      state.camBase.z + intro * 2.4,
    );
    if (state.camShake > 0) {
      camera.position.x += (Math.random() - 0.5) * state.camShake * 0.14;
      camera.position.y += (Math.random() - 0.5) * state.camShake * 0.1;
    }
    camera.lookAt(state.lookAt);
    camera.updateMatrixWorld();
    camera.updateProjectionMatrix();
    const bandCenter = state.top + (state.h - state.top - state.bottom) / 2;
    const cy = 1 - (2 * bandCenter) / state.h;
    camera.projectionMatrix.elements[9] = -cy;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  }

  function resize(w, h, top, bottom) {
    Object.assign(state, { w, h, top, bottom });
    renderer.setSize(w, h, false);
    layout();
  }

  /* ---------- input: the lantern ---------- */
  function rayFromScreen(x, y) {
    ndc.set((x / state.w) * 2 - 1, -(y / state.h) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    return raycaster.ray;
  }

  function clampLight(v) {
    v.x = THREE.MathUtils.clamp(v.x, -state.halfX - 0.3, state.halfX + 0.3);
    v.y = THREE.MathUtils.clamp(v.y, 0.35, 2.6);
    v.z = state.lightZ;
    return v;
  }

  function setPointer(x, y) {
    const ray = rayFromScreen(x, y);
    if (ray.intersectPlane(lightPlane, tmp)) {
      state.lightGoal.copy(clampLight(tmp));
      state.userMoved = true;
    }
    if (ray.intersectPlane(glassPlane, tmp)) wipe(tmp);
  }

  // Wipe a soft clear patch in the condensation where the pointer crosses the glass.
  function wipe(p) {
    const u = (p.x + state.wallX) / (state.wallX * 2);
    const v = 1 - p.y / 4.6;
    if (u < 0 || u > 1 || v < 0 || v > 1) return;
    const x = u * 512;
    const y = v * 256;
    const r = 26;
    const hole = mistyCtx.createRadialGradient(x, y, 0, x, y, r);
    hole.addColorStop(0, "rgba(0,0,0,1)");
    hole.addColorStop(1, "rgba(0,0,0,0)");
    mistyCtx.globalCompositeOperation = "destination-out";
    mistyCtx.fillStyle = hole;
    mistyCtx.fillRect(x - r, y - r, r * 2, r * 2);
    mistyCtx.globalCompositeOperation = "source-over";
    mistyTex.needsUpdate = true;
  }

  function nudge(dx, dy) {
    state.lightGoal.x += dx * 0.32;
    state.lightGoal.y += dy * 0.25;
    clampLight(state.lightGoal);
    state.userMoved = true;
  }

  function hitsGhost(x, y) {
    if (state.gone) return false;
    const ray = rayFromScreen(x, y);
    return ray.distanceToPoint(tmp.copy(ghost.position).add(new THREE.Vector3(0, 0.5, 0))) < 0.5;
  }

  /* ---------- story moments ---------- */
  function openDoor(d, warm) {
    d.target = 1;
    d.room.material.map = warm ? warmTex : coldTex;
    d.room.material.color.set(0xffffff);
    d.room.material.needsUpdate = true;
  }

  // A letter flies in out of the dark towards the ghost's empty first place.
  function flyLetter(ch, hit) {
    const mat = new THREE.SpriteMaterial({ map: letterTexture(ch, font), transparent: true, depthWrite: false });
    const s = new THREE.Sprite(mat);
    s.scale.setScalar(0.42);
    s.renderOrder = 5;
    const from = new THREE.Vector3((Math.random() - 0.5) * state.halfX * 2, 2.8, DOOR_Z - 0.5);
    s.position.copy(from);
    scene.add(s);
    state.flyers.push({ s, mat, from, t: reduced ? 10 : 0, hit });
  }

  function restore(ch, doorIndex, roomName) {
    const d = doors[doorIndex];
    flyLetter(ch, true);
    const { tex, aspect } = labelTexture(roomName, font);
    const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0 }));
    label.scale.set(0.34 * aspect, 0.34, 1);
    label.renderOrder = 4;
    scene.add(label);
    if (state.label) scene.remove(state.label);
    state.label = label;
    state.story = { t: reduced ? 20 : 0, door: d, label, start: ghost.position.clone(), cued: {} };
    state.warmGoal = 1;
    // The finger finishes the name in the fog, and now it reads the right way round.
    fogName.material.map.dispose();
    fogName.material.map = fogNameTexture(opts.name, font, false);
    fogName.material.needsUpdate = true;
  }

  // A wrong name cracks the glass: a star of jagged lines from a random point, adding up over time.
  function crack() {
    const g = crackCanvas.getContext("2d");
    const x0 = 120 + Math.random() * 784;
    const y0 = 80 + Math.random() * 300;
    g.strokeStyle = "rgba(225,232,245,0.8)";
    g.lineCap = "round";
    const arms = 6 + Math.floor(Math.random() * 4);
    for (let a = 0; a < arms; a++) {
      let x = x0;
      let y = y0;
      let dir = (a / arms) * Math.PI * 2 + Math.random() * 0.4;
      g.lineWidth = 2.2;
      g.beginPath();
      g.moveTo(x, y);
      const steps = 5 + Math.floor(Math.random() * 6);
      for (let s = 0; s < steps; s++) {
        dir += (Math.random() - 0.5) * 0.6;
        x += Math.cos(dir) * (14 + Math.random() * 22);
        y += Math.sin(dir) * (10 + Math.random() * 16);
        g.lineTo(x, y);
      }
      g.stroke();
    }
    g.lineWidth = 1.2;
    g.beginPath();
    g.arc(x0, y0, 10 + Math.random() * 12, 0, Math.PI * 2);
    g.stroke();
    crackTex.needsUpdate = true;
  }

  function wrong(ch, doorIndex, hue, label) {
    flyLetter(ch, false);
    crack();
    state.wrongs++;
    state.shake = reduced ? 0 : 0.6;
    state.camShake = reduced ? 0 : 0.25;
    if (doorIndex < 0) return;
    const d = doors[doorIndex];
    openDoor(d, false);
    state.closeAt.push({ d, t: 5.4 });
    releaseStray(d, hue, label);
  }

  // A small story ghost in its own tint, made of the letters of its own lost address. It peeks out of its door,
  // hovers there for a moment, then floats up and fades. The letter ghost steps aside while it is out.
  function releaseStray(d, hue, label = "") {
    const tint = new THREE.Color().setHSL(hue, 0.18, 0.8);
    const mat = new THREE.MeshLambertMaterial({ color: tint, emissive: new THREE.Color().setHSL(hue, 0.15, 0.12), transparent: true, opacity: 0, depthWrite: false });
    const g = new THREE.Group();
    g.add(new THREE.Mesh(ghostGeo, mat));
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: ghostGlow.material.map, color: tint, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
    glow.scale.set(1.8, 1.8, 1);
    glow.position.set(0, 0.5, -0.1);
    g.add(glow);
    const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: face.material.map, transparent: true, depthWrite: false, opacity: 0 }));
    f.scale.set(0.5, 0.5, 1);
    f.position.set(0, 0.68, 0.48);
    f.renderOrder = 3;
    g.add(f);
    const mats = [mat, glow.material, f.material];
    const text = label.replace(/[^A-Za-z0-9-]/g, "").toUpperCase() || "?";
    const spots = ghostShape(30).filter((p) => p.y < 0.95 && !(p.y > 0.5 && p.y < 0.86 && Math.abs(p.x) < 0.3));
    const chars = ghostLetters(text, spots.length);
    spots.forEach((p, i) => {
      if (!letterMats.has(chars[i])) letterMats.set(chars[i], new THREE.SpriteMaterial({ map: letterTexture(chars[i], font), transparent: true, depthWrite: false }));
      const m = new THREE.SpriteMaterial({ map: letterMats.get(chars[i]).map, color: tint, transparent: true, depthWrite: false, opacity: 0 });
      const sp = new THREE.Sprite(m);
      sp.scale.setScalar(0.19);
      sp.position.set(p.x * 1.02, p.y, p.z * 1.02 + 0.02);
      sp.renderOrder = 2;
      g.add(sp);
      mats.push(m);
    });
    g.scale.setScalar(0.6);
    g.position.set(d.x, 0.45, d.z - 0.05);
    scene.add(g);
    state.strays.push({ g, mats, t: 0, d });
    // Where the story ghost appears on screen, measured at the letter ghost's depth (it stands nearer the camera).
    state.avoid = d.x * (1 - GHOST_SHARE);
  }

  function secret(doorIndex) {
    const d = doors[doorIndex];
    openDoor(d, true);
    state.closeAt.push({ d, t: 5.4 });
    releaseStray(d, 0.12, "?");
  }

  // Earlier lost addresses, and the names of reflections that came out of the doors, fogged on the glass.
  function setWallNames(names, gouged = []) {
    if (!names.length && !gouged.length) return;
    const tex = canvasTexture(1024, 240, (g) => {
      g.font = "52px " + font;
      g.textBaseline = "middle";
      gouged.slice(-3).forEach((n, k) => {
        g.save();
        g.translate(30 + k * 340, 200);
        g.rotate((k % 2 ? 1 : -1) * 0.05);
        for (let j = 0; j < 3; j++) {
          g.fillStyle = j ? "rgba(200,210,230,0.25)" : "rgba(225,232,245,0.7)";
          g.fillText(n.length > 12 ? n.slice(0, 11) : n, j * 1.6, j * 1.2);
        }
        g.restore();
      });
      g.font = `38px ${font}`;
      g.fillStyle = "rgba(225,215,190,0.85)";
      g.textBaseline = "middle";
      names.forEach((n, k) => {
        g.save();
        g.translate(40 + (k % 3) * 330, 44 + Math.floor(k / 3) * 70);
        g.rotate((k % 2 ? -1 : 1) * 0.04);
        g.fillText(n.length > 18 ? n.slice(0, 17) + "…" : n, 0, 0);
        g.restore();
      });
    });
    scratch.material.map = tex;
    scratch.material.needsUpdate = true;
    scratch.visible = true;
    layout();
  }

  /* ---------- animation ---------- */
  const clock = new THREE.Clock();
  let raf = 0;
  let running = false;
  const goal = new THREE.Vector3();
  const before = new THREE.Vector3();

  // How much of the lantern's light falls on the ghost, measured on screen (1 = in the light, 0 = in the dark).
  function lightOnGhost() {
    screenA.copy(ghost.position).add(tmp.set(0, 0.75 * ghost.scale.y, 0)).project(camera);
    screenB.copy(state.light).project(camera);
    const dx = ((screenA.x - screenB.x) / 2) * state.w;
    const dy = ((screenA.y - screenB.y) / 2) * state.h;
    const r = Math.max(110, Math.min(state.w, state.h) * 0.3);
    const d = Math.hypot(dx, dy);
    return 1 - smooth(THREE.MathUtils.clamp((d - r * 0.55) / (r * 0.6), 0, 1));
  }

  // The ghost never moves while the lantern is on it. Each moment it spends in the dark, it comes a step closer.
  function animateGhostIdle(t, dt) {
    // The moment the light leaves her, everything holds its breath before she moves.
    const settled = state.arrived && state.intro - state.arriveAt > 2.2;
    if (state.lit < 0.35 && state.wasLit && settled) {
      state.wasLit = false;
      state.stepTimer = Math.max(state.stepTimer, 1.1);
      opts.onCue?.("dark");
    }
    if (state.lit > 0.6) state.wasLit = true;
    if (state.lit < 0.35 && settled) {
      state.stepTimer -= dt;
      if (state.stepTimer <= 0) {
        state.stepTimer = reduced ? 0.3 : 0.5 + Math.random() * 0.6;
        state.creep = Math.min(reduced ? 0.45 : 1, state.creep + (reduced ? 0.025 : 0.11));
        state.stepX = THREE.MathUtils.lerp(state.stepX, (Math.random() - 0.5) * 0.6, reduced ? 0.1 : 0.4);
      }
    }
    const camZ = state.camBase.z;
    const k = smooth(state.creep);
    // She stands deep in the reflection and comes right up to the other side of the glass.
    const z = THREE.MathUtils.lerp(DOOR_Z - 3.2, DOOR_Z - 0.1, k);
    const grow = 1 + k * CLOSE_GROW;
    ghost.scale.set(state.gs * grow, state.gs * 1.35 * grow, state.gs * grow);
    // Keep the whole ghost on screen: nearer the camera the visible width is smaller.
    const halfAt = ((state.halfX + 0.5) * (camZ - z)) / Math.max(0.1, camZ - DOOR_Z);
    const limit = Math.max(0, halfAt - 0.5 * ghost.scale.x);
    goal.set(THREE.MathUtils.clamp(state.stepX, -limit, limit), 0.3 + k * 0.22, z);
    if (state.avoid !== null && Math.abs(goal.x - state.avoid) < 1.1) {
      const side = goal.x === state.avoid ? -Math.sign(state.avoid || 1) : Math.sign(goal.x - state.avoid);
      const pushed = state.avoid + side * 1.1;
      goal.x = Math.abs(pushed) <= limit ? pushed : state.avoid - side * 1.1;
    }
    before.copy(ghost.position);
    const rate = state.avoid !== null ? 4.5 : reduced ? 1.2 : 30;
    ghost.position.lerp(goal, 1 - Math.exp(-dt * rate));
    state.ghostVel.copy(ghost.position).sub(before).divideScalar(dt || 1);
    if (state.shake > 0) {
      state.shake -= dt;
      ghost.position.x += Math.sin(t * 60) * 0.03 * state.shake;
    }
    if (state.creep >= 0.9 && state.lit > 0.6 && !state.closeCued) {
      state.closeCued = true;
      opts.onCue?.("close");
    }
  }

  function animateStory(dt) {
    const s = state.story;
    s.t += dt;
    const d = s.door;
    // Found out: she drifts back into the dark and is gone, and the real page opens its own door.
    const fade = smooth(Math.min(1, Math.max(0, (s.t - 0.3) / 1.6)));
    const back = new THREE.Vector3(s.start.x, s.start.y + 0.3, DOOR_Z - 4);
    fogName.material.opacity = 1 - smooth(Math.min(1, Math.max(0, (s.t - 1.4) / 2)));
    glassMat.opacity = 0.32 - fade * 0.16;
    cracks.material.opacity = 0.85 * (1 - fade);
    ghost.position.lerpVectors(s.start, back, fade);
    bodyMat.opacity = 0.5 * (1 - fade);
    face.material.opacity = 1 - fade;
    hairMat.opacity = 1 - fade;
    ghostGlow.material.opacity = 0;
    glintMat.opacity = 0;
    if (s.t > 0.9 && !s.cued.whole) {
      s.cued.whole = true;
      opts.onCue?.("whole");
    }
    if (s.t > 1.2 && !s.cued.door) {
      s.cued.door = true;
      openDoor(d, true);
      opts.onCue?.("door");
    }
    const spell = smooth(Math.min(1, Math.max(0, (s.t - 1.6) / 1.4)));
    s.label.position.set(d.x, DOOR_H + 0.5, d.z + 0.3);
    s.label.material.opacity = spell;
    letters.forEach((L, idx) => {
      const tx = d.x - ghost.position.x + (idx / letters.length - 0.5) * 1.2;
      const ty = DOOR_H + 0.5 - ghost.position.y;
      const tz = d.z + 0.3 - ghost.position.z;
      L.s.position.set(
        THREE.MathUtils.lerp(L.base.x, tx, spell),
        THREE.MathUtils.lerp(L.base.y, ty, spell),
        THREE.MathUtils.lerp(L.base.z, tz, spell),
      );
      L.s.material.opacity = 1 - spell;
    });
    if (s.t > 4.2) {
      state.gone = true;
      ghost.visible = false;
      state.story = null;
      opts.onCue?.("home");
    }
  }

  function frame() {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, clock.getDelta());
    const t = clock.elapsedTime;
    state.intro = t;
    state.camShake = Math.max(0, state.camShake - dt);
    state.warm += (state.warmGoal - state.warm) * (1 - Math.exp(-dt * 1.1));
    hemi.intensity = (reduced ? 0.32 : 0.1) + state.warm * 1.0;
    hemi.color.setRGB(0.35 + state.warm * 0.65, 0.42 + state.warm * 0.38, 0.61 - state.warm * 0.2);
    moon.intensity = (reduced ? 0.4 : 0.18) + state.warm * 0.5;
    scene.fog.density = (reduced ? 0.1 : 0.13) - state.warm * 0.07;

    // The lantern follows the visitor, or drifts on its own until they move it.
    if (!state.userMoved && !reduced) {
      state.lightGoal.set(Math.sin(t * 0.5) * Math.min(1.4, state.halfX * 0.6), 1.3 + Math.sin(t * 0.9) * 0.15, state.lightZ);
    }
    if (reduced) state.light.copy(state.lightGoal);
    else state.light.lerp(state.lightGoal, 1 - Math.exp(-dt * 10));
    lantern.position.copy(state.light);
    echo.position.set(state.light.x, state.light.y, 2 * DOOR_Z - state.light.z);
    // A slow, soft wobble (under one cycle a second), never a strobe.
    const flicker = reduced ? 1 : 0.86 + Math.sin(t * 2.3) * 0.06 + Math.sin(t * 5.1) * 0.05 + Math.sin(t * 0.7) * 0.03;
    state.gutter = Math.max(0, state.gutter - dt * 1.1);
    lanternLight.intensity = 6.5 * flicker * (1 - 0.75 * state.gutter);
    // The blood on the glass brightens with each call of her name; its drips keep running for a while.
    blood.material.opacity += (state.bloodGlow - blood.material.opacity) * (1 - Math.exp(-dt * 3));
    if (state.dripGrow < 1 && state.bloodGlow > 0.3) {
      state.dripGrow = reduced ? 1 : Math.min(1, state.dripGrow + dt / 3.5);
      state.dripTimer += dt;
      if (state.dripTimer > 0.08 || state.dripGrow === 1) {
        state.dripTimer = 0;
        drawBlood(bloodCtx, font, state.dripGrow);
        bloodTex.needsUpdate = true;
      }
    }
    state.tilt += ((reduced ? 0 : Math.min(0.32, state.wrongs * 0.08) * (state.wrongs % 2 ? 1 : -1)) - state.tilt) * (1 - Math.exp(-dt * 4));
    portrait.rotation.z = state.tilt;
    portraitMat.color.setScalar(Math.max(0.22, 0.6 - state.wrongs * 0.09) + state.warm * 0.35);
    halo.material.opacity = 0.75 * flicker;

    if (!state.gone) {
      const litGoal = state.story || state.warmGoal ? 1 : lightOnGhost();
      state.lit += (litGoal - state.lit) * (1 - Math.exp(-dt * 8));
      if (!state.story) opts.onCreep?.(state.creep);
      for (const m of letterMats.values()) m.color.setScalar(0.06 + 0.94 * state.lit);
      if (state.story) animateStory(dt);
      else animateGhostIdle(t, dt);
      // In the light it holds perfectly still, like a statue. Only in the dark (or once it is free) does it sway.
      const still = state.story ? 0 : smooth(state.lit);
      const bob = reduced ? 0 : Math.sin(t * 2.1) * 0.05 * (1 - still);
      body.position.y = bob;
      const look = THREE.MathUtils.clamp((state.light.x - ghost.position.x) * 0.04, -0.05, 0.05);
      face.position.set(look, 0.68 + bob, 0.48);
      glints.forEach((g, i) => g.position.set((i ? 0.11 : -0.11) + look, 0.72 + bob, 0.5));
      ghostGlow.position.y = 0.5 + bob;
      ghost.rotation.z = reduced ? 0 : THREE.MathUtils.clamp(-state.ghostVel.x * 0.12, -0.35, 0.35);
      if (!state.story) {
        const appear = !state.arrived ? 0 : reduced ? 1 : smooth(Math.min(1, Math.max(0, (state.intro - state.arriveAt - 0.3) / 1.6)));
        const shiver = reduced ? 0 : 0.008;
        letters.forEach((L) => {
          const wob = reduced ? 0 : Math.sin(t * 2.4 + L.phase) * 0.025;
          L.s.position.set(
            THREE.MathUtils.lerp(L.from.x, L.base.x, appear) + (Math.random() - 0.5) * shiver,
            THREE.MathUtils.lerp(L.from.y, L.base.y, appear) + bob + wob,
            THREE.MathUtils.lerp(L.from.z, L.base.z, appear),
          );
          L.s.material.opacity = Math.min(1, appear * 1.4);
        });
        bodyMat.opacity = (0.08 + 0.42 * state.lit) * appear;
        face.material.opacity = appear * state.lit;
        hairMat.opacity = appear * (0.25 + 0.75 * state.lit);
        glintMat.opacity = appear * (1 - state.lit) * (reduced ? 0.45 : 0.85);
      } else {
        glintMat.opacity = 0;
      }
      const pos = ghostGeo.attributes.position;
      for (let v = 0; v < pos.count; v++) {
        const by = basePositions[v * 3 + 1];
        if (by < 0.25) {
          const a = Math.atan2(basePositions[v * 3 + 2], basePositions[v * 3]);
          pos.array[v * 3 + 1] = by + (reduced ? 0 : Math.sin(a * 7 + t * 4) * 0.035 * (1 - by / 0.25));
        }
      }
      pos.needsUpdate = true;
    }

    // Letters typed by the visitor fly out of the dark: the right one joins the ghost, a wrong one bounces off.
    state.flyers = state.flyers.filter((f) => {
      f.t += dt;
      const k = smooth(Math.min(1, f.t / 0.9));
      const target = tmp.copy(ghost.position).add(new THREE.Vector3(0, 1.12, 0.3));
      f.s.position.lerpVectors(f.from, target, k);
      f.s.position.y += Math.sin(k * Math.PI) * 0.6;
      if (f.hit) {
        f.s.scale.setScalar(0.42 - k * 0.12);
        f.mat.opacity = f.t < 0.9 ? 1 : Math.max(0, 1 - (f.t - 3.4) / 1);
        if (f.t > 0.9) f.s.position.copy(target);
      } else {
        f.mat.opacity = f.t < 0.9 ? 1 : Math.max(0, 1 - (f.t - 0.9) / 0.5);
        if (f.t > 0.9) f.s.position.y -= (f.t - 0.9) * 1.5;
      }
      if (f.mat.opacity <= 0 || (f.hit && state.gone)) {
        scene.remove(f.s);
        f.mat.map.dispose();
        f.mat.dispose();
        return false;
      }
      return true;
    });

    // Doors swing; wrong doors close again after their ghost has left.
    state.closeAt = state.closeAt.filter((c) => {
      c.t -= dt;
      if (c.t <= 0) {
        c.d.target = 0;
        c.d.slam = true;
      }
      return c.t > 0;
    });
    doors.forEach((d) => {
      if (reduced) d.open = d.target;
      else d.open += (d.target - d.open) * (1 - Math.exp(-dt * (d.slam ? 16 : 3.5)));
      d.pivot.rotation.y = -d.open * 1.75;
      if (d.slam && d.open < 0.04) {
        d.slam = false;
        if (!reduced) state.camShake = 0.45;
        opts.onCue?.("slam");
      }
      if (d.target === 0 && d.open < 0.01) d.room.material.color.set(0x000000);
      d.room.visible = d.open > 0.01;
      if (d.under) {
        d.under.material.opacity = reduced ? 0.6 : 0.45 + Math.sin(t * 2) * 0.15;
        d.light.intensity = 0.7 + d.open * 4;
      }
    });

    // Story ghosts drift out of the doors and float away.
    state.strays = state.strays.filter((s) => {
      s.t += dt;
      const out = reduced ? 1 : smooth(Math.min(1, s.t / 1.1));
      const away = reduced ? 0 : smooth(Math.min(1, Math.max(0, (s.t - 4) / 1.3)));
      const bob = reduced ? 0 : Math.sin(s.t * 2.6) * 0.04;
      // It stays centred in its own doorway (clear of the swung door leaf) and only steps a little way out.
      s.g.position.set(s.d.x + (reduced ? 0 : Math.sin(s.t * 1.3) * 0.03), 0.45 + bob + away * 1.1, s.d.z - 0.05 + out * 0.35);
      const fade = (reduced ? 1 : Math.min(1, s.t / 0.6)) * (1 - away);
      s.mats.forEach((m, i) => { m.opacity = fade * (i === 0 ? 0.6 : i === 1 ? 0.8 : 1); });
      if (s.t > 5.3) {
        scene.remove(s.g);
        s.mats.forEach((m) => m.dispose());
        if (!state.strays.some((o) => o !== s && o.t < 5.3)) state.avoid = null;
        return false;
      }
      return true;
    });

    if (!reduced) {
      const arr = dustGeo.attributes.position.array;
      for (let i = 0; i < DUST; i++) {
        arr[i * 3 + 1] += dt * 0.04;
        arr[i * 3] += Math.sin(t * 0.3 + i) * dt * 0.02;
        if (arr[i * 3 + 1] > 4) arr[i * 3 + 1] = 0;
      }
      dustGeo.attributes.position.needsUpdate = true;
      beam.material.opacity = 0.1 + Math.sin(t * 0.7) * 0.03;
      smoke.forEach((s) => {
        s.map.offset.x += s.speed * dt * 6;
        s.mat.opacity = s.alpha * (0.8 + Math.sin(t * 0.25 + s.phase) * 0.2) * (1 - state.warm * 0.6);
      });
    }
    state.refog += dt;
    if (state.refog > 0.5) {
      state.refog = 0;
      // Once the name is right the glass stays clear; until then it slowly fogs over again.
      if (state.warmGoal) mistyCtx.clearRect(0, 0, 512, 256);
      else {
        mistyCtx.fillStyle = "rgba(215,224,238,0.03)";
        mistyCtx.fillRect(0, 0, 512, 256);
      }
      mistyTex.needsUpdate = true;
    }

    applyCamera(t);
    renderer.render(scene, camera);
    opts.onFrame?.(doorRects());
  }

  const corners = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  function doorRects() {
    return doors.map((d) => {
      d.group.updateMatrixWorld();
      corners[0].set(-DOOR_W / 2 - 0.09, -0.02, 0);
      corners[1].set(DOOR_W / 2 + 0.09, -0.02, 0);
      corners[2].set(-DOOR_W / 2 - 0.09, DOOR_H + 0.12, 0);
      corners[3].set(DOOR_W / 2 + 0.09, DOOR_H + 0.12, 0);
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const c of corners) {
        c.applyMatrix4(d.group.matrixWorld).project(camera);
        const sx = ((c.x + 1) / 2) * state.w;
        const sy = ((1 - c.y) / 2) * state.h;
        x0 = Math.min(x0, sx); x1 = Math.max(x1, sx);
        y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
      }
      return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    });
  }

  return {
    // Compiles every shader in the background (parallel compile where the browser has it) before the first frame.
    prepare: () => renderer.compileAsync(scene, camera),
    resize, setPointer, nudge, hitsGhost, setWallNames, restore, wrong, secret,
    setGentle(on) { reduced = on; },
    // One call of her name: the candle gutters and the blood on the glass brightens.
    chant(n) {
      state.gutter = 1;
      state.bloodGlow = Math.min(1, 0.35 + n * 0.22);
    },
    // On the third call she is there, deep in the glass.
    arrive() {
      if (state.arrived) return;
      state.arrived = true;
      state.arriveAt = state.intro;
      state.bloodGlow = Math.max(state.bloodGlow, 0.95);
      ghost.visible = true;
    },
    // A wrong name brings her a step closer, lit or not.
    approach(amount) { state.creep = Math.min(reduced ? 0.45 : 1, state.creep + amount); },
    setPlates(names) {
      doors.forEach((d, i) => {
        d.plate.material.map.dispose();
        d.plate.material.map = plateTexture(names[i], font);
        d.plate.material.needsUpdate = true;
      });
    },
    start() {
      if (running) return;
      running = true;
      clock.getDelta();
      raf = requestAnimationFrame(frame);
    },
    stop() {
      running = false;
      cancelAnimationFrame(raf);
    },
  };
}
