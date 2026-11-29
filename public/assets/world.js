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

function doorTexture() {
  return canvasTexture(128, 256, (g, w, h) => {
    g.fillStyle = "#4a2f22";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "rgba(0,0,0,0.5)";
    g.lineWidth = 5;
    g.strokeRect(16, 18, w - 32, h * 0.38);
    g.strokeRect(16, h * 0.5, w - 32, h * 0.42);
    g.strokeStyle = "rgba(255,210,160,0.12)";
    g.lineWidth = 2;
    g.strokeRect(20, 22, w - 40, h * 0.38 - 8);
    g.strokeRect(20, h * 0.5 + 4, w - 40, h * 0.42 - 8);
    for (let i = 0; i < 40; i++) {
      g.strokeStyle = `rgba(0,0,0,${Math.random() * 0.25})`;
      g.beginPath();
      const x = Math.random() * w;
      g.moveTo(x, 0);
      g.lineTo(x + (Math.random() - 0.5) * 10, h);
      g.stroke();
    }
    noise(g, w, h, 600, 0.2);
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

// Face drawn on a canvas so the ghost can change expression cheaply.
function faceTexture(mood) {
  return canvasTexture(128, 128, (g) => {
    g.fillStyle = "#14182b";
    const eye = (x) => {
      g.beginPath();
      if (mood === "happy") {
        g.lineWidth = 7;
        g.strokeStyle = "#14182b";
        g.lineCap = "round";
        g.arc(x, 62, 10, Math.PI * 1.1, Math.PI * 1.9);
        g.stroke();
        return;
      }
      g.ellipse(x, 58, 10, mood === "wide" ? 15 : 13, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#ffffff";
      g.beginPath();
      g.arc(x + 3, 52, 3.5, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#14182b";
    };
    eye(42);
    eye(86);
    g.fillStyle = "rgba(255,140,170,0.55)";
    g.beginPath();
    g.ellipse(28, 78, 9, 5, 0, 0, Math.PI * 2);
    g.ellipse(100, 78, 9, 5, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#14182b";
    g.fillStyle = "#14182b";
    g.lineWidth = 5;
    g.lineCap = "round";
    g.beginPath();
    if (mood === "happy") g.arc(64, 78, 11, Math.PI * 0.15, Math.PI * 0.85);
    else if (mood === "wide") g.ellipse(64, 86, 6, 8, 0, 0, Math.PI * 2);
    else g.arc(64, 94, 9, Math.PI * 1.2, Math.PI * 1.8);
    if (mood === "wide") g.fill();
    else g.stroke();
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
  const reduced = opts.reducedMotion;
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
  renderer.toneMappingExposure = 1.15;
  renderer.setClearColor(0x05070d);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x0a0e1a, 0.075);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 60);

  scene.add(new THREE.HemisphereLight(0x5a6c9c, 0x120d0a, 1.1));
  const moon = new THREE.DirectionalLight(0x9fb4ff, 1.2);
  moon.position.set(-4, 6, 3);
  scene.add(moon);

  await pause();

  /* ---------- the house ---------- */
  const wallMat = new THREE.MeshLambertMaterial({ map: wallpaperTexture() });
  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), wallMat);
  scene.add(backWall);
  const floorMat = new THREE.MeshLambertMaterial({ map: floorTexture() });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), floorMat);
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshLambertMaterial({ color: 0x5c1f2b }));
  rug.rotation.x = -Math.PI / 2;
  rug.position.y = 0.005;
  scene.add(rug);
  const wainscotMat = new THREE.MeshLambertMaterial({ color: 0x24160f });
  const wainscot = new THREE.Mesh(new THREE.BoxGeometry(1, 0.9, 0.06), wainscotMat);
  scene.add(wainscot);
  const sideWalls = [-1, 1].map((side) => {
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(14, 4.6), wallMat);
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
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2.1), new THREE.MeshBasicMaterial({ color: 0x9fb8ff, fog: false }));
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
    new THREE.MeshBasicMaterial({ map: beamTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.35, side: THREE.DoubleSide }),
  );
  scene.add(beam);

  // Names of earlier lost addresses scratched into the wallpaper above the doors.
  const scratch = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0.7 }));
  scratch.visible = false;
  scene.add(scratch);

  await pause();

  /* ---------- doors ---------- */
  const woodTex = doorTexture();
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
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(DOOR_W, DOOR_H, 0.05), new THREE.MeshLambertMaterial({ map: woodTex }));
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

  /* ---------- the visitor's lantern ---------- */
  const lantern = new THREE.Group();
  const lanternLight = new THREE.PointLight(0xffb866, 5, 9, 1.25);
  lantern.add(lanternLight);
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffe3a6 }));
  lantern.add(flame);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture("rgba(255,200,120,0.85)"), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  halo.scale.set(0.9, 0.9, 1);
  lantern.add(halo);
  scene.add(lantern);

  await pause();

  /* ---------- the ghost made of letters ---------- */
  const ghostGeo = ghostGeometry();
  const basePositions = ghostGeo.attributes.position.array.slice();
  const ghost = new THREE.Group();
  const bodyMat = new THREE.MeshLambertMaterial({ color: 0xdfe8ff, emissive: 0x3a4c78, transparent: true, opacity: 0.42, depthWrite: false });
  const body = new THREE.Mesh(ghostGeo, bodyMat);
  ghost.add(body);
  const ghostGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture("rgba(150,200,255,0.55)"), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  ghostGlow.scale.set(2.1, 2.1, 1);
  ghostGlow.position.set(0, 0.5, -0.1);
  ghost.add(ghostGlow);
  const faces = { sad: faceTexture("sad"), wide: faceTexture("wide"), happy: faceTexture("happy") };
  const face = new THREE.Sprite(new THREE.SpriteMaterial({ map: faces.sad, transparent: true, depthWrite: false }));
  face.scale.set(0.5, 0.5, 1);
  face.position.set(0, 0.68, 0.48);
  face.renderOrder = 3;
  ghost.add(face);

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
  ghost.position.set(0, 0.9, 0.6);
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
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ size: 0.035, map: glowTexture("rgba(255,255,255,1)"), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xc9d6ff, opacity: 0.7 }));
  scene.add(dust);

  /* ---------- state ---------- */
  const state = {
    w: 1, h: 1, top: 0, bottom: 0,
    light: new THREE.Vector3(0.6, 1.3, 0.95),
    lightGoal: new THREE.Vector3(0.6, 1.3, 0.95),
    lightZ: 0.95, ghostZ: 0.6,
    ghostVel: new THREE.Vector3(),
    userMoved: false, intro: 0, camBase: new THREE.Vector3(), lookAt: new THREE.Vector3(),
    halfX: 2, gone: false, shake: 0, moodTimer: 0,
    story: null, strays: [], label: null, flyers: [], closeAt: [], avoid: null,
  };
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
    ghost.scale.setScalar(aspect < 1 ? 1.2 : aspect > 2.8 ? 0.8 : 1.1);
    const wallX = half + 1.1;
    backWall.scale.set(wallX * 2, 4.6, 1);
    backWall.position.set(0, 2.3, DOOR_Z - 0.03);
    wallMat.map.repeat.set(wallX * 0.9, 2.2);
    wainscot.scale.set(wallX * 2, 1, 1);
    wainscot.position.set(0, 0.45, DOOR_Z - 0.01);
    floor.scale.set(wallX * 2, 16, 1);
    floor.position.set(0, 0, 4);
    floorMat.map.repeat.set(wallX * 1.4, 10);
    rug.scale.set(Math.min(1.8, half), 9, 1);
    rug.position.set(0, 0.005, 2.6);
    ceiling.scale.set(wallX * 2, 1, 1);
    for (const { wall, side } of sideWalls) wall.position.set(side * wallX, 2.3, 4.5);
    windowGroup.position.set(-wallX + 0.01, 2.2, 1.4);
    windowGroup.rotation.y = Math.PI / 2;
    beam.position.set(-wallX + 1.3, 1.6, 1.5);
    beam.rotation.set(0, Math.PI / 2, -0.75);
    scratch.position.set(0, DOOR_H + 0.95, DOOR_Z + 0.01);
    if (scratch.visible) scratch.scale.set(Math.min(6, half * 2), Math.min(6, half * 2) * (160 / 1024), 1);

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
    if (!state.story && !state.gone) ghost.position.z = state.ghostZ;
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
    if (rayFromScreen(x, y).intersectPlane(lightPlane, tmp)) {
      state.lightGoal.copy(clampLight(tmp));
      state.userMoved = true;
    }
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
  }

  function wrong(ch, doorIndex, hue, label) {
    flyLetter(ch, false);
    state.shake = reduced ? 0 : 0.6;
    face.material.map = faces.wide;
    state.moodTimer = 1.6;
    if (doorIndex < 0) return;
    const d = doors[doorIndex];
    openDoor(d, false);
    state.closeAt.push({ d, t: 5.4 });
    releaseStray(d, hue, label);
  }

  // A small story ghost in its own tint, made of the letters of its own lost address. It peeks out of its door,
  // hovers there for a moment, then floats up and fades. The letter ghost steps aside while it is out.
  function releaseStray(d, hue, label = "") {
    const tint = new THREE.Color().setHSL(hue, 0.6, 0.86);
    const mat = new THREE.MeshLambertMaterial({ color: tint, emissive: new THREE.Color().setHSL(hue, 0.6, 0.22), transparent: true, opacity: 0, depthWrite: false });
    const g = new THREE.Group();
    g.add(new THREE.Mesh(ghostGeo, mat));
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: ghostGlow.material.map, color: tint, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
    glow.scale.set(1.8, 1.8, 1);
    glow.position.set(0, 0.5, -0.1);
    g.add(glow);
    const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: faces.wide, transparent: true, depthWrite: false, opacity: 0 }));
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
    face.material.map = faces.happy;
    state.moodTimer = 2.5;
  }

  function setWallNames(names) {
    if (!names.length) return;
    const tex = canvasTexture(1024, 160, (g) => {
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

  function animateGhostIdle(t, dt) {
    goal.set(state.light.x - 0.45 * Math.sign(state.light.x || 1), THREE.MathUtils.clamp(state.light.y - 0.6, 0.35, 1.15), state.ghostZ);
    // Keep the whole ghost on screen: at its depth the visible width is smaller than at the doors.
    const limit = state.halfX * (1 - GHOST_SHARE) + 0.25 - 0.45 * ghost.scale.x;
    goal.x = THREE.MathUtils.clamp(goal.x, -limit, limit);
    if (state.avoid !== null && Math.abs(goal.x - state.avoid) < 1.1) {
      const side = goal.x === state.avoid ? -Math.sign(state.avoid || 1) : Math.sign(goal.x - state.avoid);
      const pushed = state.avoid + side * 1.1;
      goal.x = Math.abs(pushed) <= limit ? pushed : state.avoid - side * 1.1;
    }
    before.copy(ghost.position);
    if (reduced) ghost.position.copy(goal);
    else ghost.position.lerp(goal, 1 - Math.exp(-dt * (state.avoid === null ? 1.6 : 4.5)));
    state.ghostVel.copy(ghost.position).sub(before).divideScalar(dt || 1);
    if (state.shake > 0) {
      state.shake -= dt;
      ghost.position.x += Math.sin(t * 60) * 0.03 * state.shake;
    }
  }

  function animateStory(dt) {
    const s = state.story;
    s.t += dt;
    const d = s.door;
    const glow = smooth(Math.min(1, Math.max(0, (s.t - 0.9) / 0.6)));
    bodyMat.emissive.setRGB(0.23 + glow * 0.5, 0.3 + glow * 0.4, 0.47 + glow * 0.2);
    ghostGlow.scale.setScalar(2.1 + glow * 0.8);
    if (s.t > 0.9 && !s.cued.whole) {
      s.cued.whole = true;
      face.material.map = faces.happy;
      opts.onCue?.("whole");
    }
    const travel = smooth(Math.min(1, Math.max(0, (s.t - 1.4) / 2)));
    const front = new THREE.Vector3(d.x, 0.5, d.z + 0.8);
    ghost.position.lerpVectors(s.start, front, travel);
    if (s.t > 2.8 && !s.cued.door) {
      s.cued.door = true;
      openDoor(d, true);
      opts.onCue?.("door");
    }
    const spell = smooth(Math.min(1, Math.max(0, (s.t - 3.4) / 1.4)));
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
    const inside = smooth(Math.min(1, Math.max(0, (s.t - 4.4) / 1.6)));
    ghost.position.z -= inside * 0.9;
    bodyMat.opacity = 0.42 * (1 - inside);
    face.material.opacity = 1 - inside;
    ghostGlow.material.opacity = 1 - inside;
    if (s.t > 6.1) {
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

    // The lantern follows the visitor, or drifts on its own until they move it.
    if (!state.userMoved && !reduced) {
      state.lightGoal.set(Math.sin(t * 0.5) * Math.min(1.4, state.halfX * 0.6), 1.3 + Math.sin(t * 0.9) * 0.15, state.lightZ);
    }
    if (reduced) state.light.copy(state.lightGoal);
    else state.light.lerp(state.lightGoal, 1 - Math.exp(-dt * 10));
    lantern.position.copy(state.light);
    const flicker = reduced ? 1 : 0.92 + Math.sin(t * 13) * 0.04 + Math.sin(t * 7.3) * 0.04;
    lanternLight.intensity = 5 * flicker;
    halo.material.opacity = 0.75 * flicker;

    if (state.moodTimer > 0) {
      state.moodTimer -= dt;
      if (state.moodTimer <= 0 && !state.story && !state.gone) face.material.map = faces.sad;
    }

    if (!state.gone) {
      if (state.story) animateStory(dt);
      else animateGhostIdle(t, dt);
      const bob = reduced ? 0 : Math.sin(t * 2.1) * 0.05;
      body.position.y = bob;
      face.position.y = 0.68 + bob;
      ghostGlow.position.y = 0.5 + bob;
      ghost.rotation.z = reduced ? 0 : THREE.MathUtils.clamp(-state.ghostVel.x * 0.12, -0.35, 0.35);
      if (!state.story) {
        const appear = reduced ? 1 : smooth(Math.min(1, Math.max(0, (state.intro - 0.6) / 2)));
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
        bodyMat.opacity = 0.42 * appear;
        face.material.opacity = appear;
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
      if (c.t <= 0) c.d.target = 0;
      return c.t > 0;
    });
    doors.forEach((d) => {
      if (reduced) d.open = d.target;
      else d.open += (d.target - d.open) * (1 - Math.exp(-dt * 3.5));
      d.pivot.rotation.y = -d.open * 1.75;
      if (d.target === 0 && d.open < 0.01) d.room.material.color.set(0x000000);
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
      beam.material.opacity = 0.3 + Math.sin(t * 0.7) * 0.05;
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
