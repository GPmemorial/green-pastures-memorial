import * as THREE from "three";
import { drawPortrait, loadImage } from "../portraits.js";
import { isHangingItem, frameItem, plushItem, memoryVideoItem, isRibbonItem } from "../../shared/shop.js";
import {
  dirtTexture,
  grassTexture,
  makeStandard,
  paverTexture,
  plankFloorTexture,
  tongueGrooveTexture,
  woodTexture,
} from "./textures.js";
import { buildPastureTrees } from "./trees.js";
import { flagCanvas } from "../flags.js";
import { isCountryCode } from "../../shared/countries.js";
import { createSeasonSystem, seasonForDate, SEASONS } from "./seasons.js";

const EYE = 1.62;
const DOOR_STYLES = {
  "classic-oak": { kind: "arched", wood: "#c4965c", trim: "#1a1a1c", metal: "#d4b06a" },
  "dark-walnut": { kind: "dutch", wood: "#3f2a22", trim: "#1c1c1e", metal: "#d0b27a" },
  "weathered-barnwood": { kind: "xbrace", wood: "#8a6848", trim: "#1a1a1c", metal: "#c4a46a" },
  "white-trim": { kind: "uyoke", wood: "#b88852", trim: "#161618", metal: "#d4b06a" },
};

const PLACE_LABEL = {
  "classic-oak": "Arched Iron & Brass Finial",
  "dark-walnut": "Classic Dark Walnut Dutch Door",
  "weathered-barnwood": "Rustic X-Brace Sliding Door",
  "white-trim": "Curved U-Yolk Sliding Door",
};

export function doorStyleLabel(style) {
  return PLACE_LABEL[style] || "Barn door";
}

// [x, z] posts along the far fence of the pasture (z = 66), clear of the pasture trees.
export const PASTURE_SPOTS = [
  [-12.6, 64.3], [-9.0, 64.3], [-5.4, 64.3], [-1.9, 64.3],
  [1.9, 64.3], [5.4, 64.3], [9.0, 64.3], [12.6, 64.3],
];

export function slotPose(location, slotIndex) {
  if (location === "barn") {
    const side = slotIndex % 2 === 0 ? -1 : 1;
    const row = Math.floor(slotIndex / 2);
    const z = 3.3 + row * 2.85;
    const yaw = side < 0 ? Math.PI / 2 : -Math.PI / 2;
    return {
      x: side * 2.28,
      y: 0,
      z,
      yaw,
      standX: side * 0.7,
      standZ: z,
      lookX: side * 2.28,
      lookZ: z,
    };
  }
  if (location === "pasture") {
    // Pasture memorials stand on posts along the far pasture fence, facing back down the path.
    const spot = PASTURE_SPOTS[Math.min(Math.max(slotIndex, 0), PASTURE_SPOTS.length - 1)];
    return {
      x: spot[0],
      y: 0,
      z: spot[1],
      yaw: Math.PI,
      standX: spot[0],
      standZ: spot[1] - 3.0,
      lookX: spot[0],
      lookZ: spot[1],
    };
  }
  const side = slotIndex % 2 === 0 ? -1 : 1;
  const row = Math.floor(slotIndex / 2);
  const z = 36.4 + row * 4.6;
  return {
    x: side * 4.15,
    y: 0,
    z,
    yaw: side < 0 ? Math.PI / 2 : -Math.PI / 2,
    standX: side * 2.15,
    standZ: z,
    lookX: side * 4.15,
    lookZ: z,
  };
}

function skyMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {},
    vertexShader: `
      varying vec3 vPos;
      void main() {
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vPos;
      void main() {
        float h = normalize(vPos).y;
        vec3 horizon = vec3(0.96, 0.74, 0.46);
        vec3 zenith = vec3(0.42, 0.60, 0.78);
        vec3 low = vec3(0.62, 0.58, 0.38);
        vec3 col = mix(horizon, zenith, smoothstep(0.02, 0.62, h));
        col = mix(low, col, smoothstep(-0.18, 0.05, h));
        float sun = pow(max(dot(normalize(vPos), normalize(vec3(0.35, 0.12, 0.92))), 0.0), 48.0);
        col += vec3(1.0, 0.82, 0.5) * sun * 0.85;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

function hillMesh(grass) {
  const geo = new THREE.PlaneGeometry(160, 160, 48, 48);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const dist = Math.hypot(x, z - 52);
    const nearBarn = z < 30 ? 0 : Math.min(1, (z - 30) / 16);
    const rise = Math.max(0, dist - 16) * 0.11 * nearBarn;
    const wave =
      Math.sin(x * 0.05) * 2.2 +
      Math.cos(z * 0.04) * 1.8 +
      Math.sin((x + z) * 0.025) * 1.2;
    pos.setY(i, rise + wave * Math.min(1, dist / 28) * nearBarn);
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, makeStandard(grass, { roughness: 0.95 }));
  mesh.receiveShadow = true;
  return mesh;
}

// Portrait frames. Every memorial starts with a free matte black iron frame that
// matches the barn's dark iron stall hardware; shop upgrades change the finish.
const FRAME_FINISHES = {
  "black-iron": { color: "#1c1c1f", roughness: 0.62, metalness: 0.55, accent: "#34343a", accentRough: 0.42 },
  // No environment map in the scene, so metals lean on colour + soft self-light to read as gold/silver.
  gold: { color: "#d8ad4e", roughness: 0.36, metalness: 0.45, accent: "#f3dc96", accentRough: 0.26, glow: "#6b4c12" },
  silver: { color: "#dfe3e8", roughness: 0.3, metalness: 0.45, accent: "#ffffff", accentRough: 0.2, glow: "#6d737b" },
};

function frameFinish(memorial) {
  const style = memorial?.frameStyle || "black-iron";
  if (style === "custom" && /^#[0-9a-fA-F]{6}$/.test(memorial.frameColor || "")) {
    const base = new THREE.Color(memorial.frameColor);
    const accent = base.clone().offsetHSL(0, 0, 0.12);
    return { color: base, roughness: 0.42, metalness: 0.12, accent, accentRough: 0.32, accentMetal: 0.18 };
  }
  const f = FRAME_FINISHES[style] || FRAME_FINISHES["black-iron"];
  return {
    color: new THREE.Color(f.color),
    roughness: f.roughness,
    metalness: f.metalness,
    accent: new THREE.Color(f.accent),
    accentRough: f.accentRough,
    accentMetal: 0.85,
    glow: f.glow,
  };
}

// A bevelled frame: outer moulding, a raised inner lip, and neat corner accents.
function portraitFrame(memorial, w, h, border, depth = 0.05) {
  const finish = frameFinish(memorial);
  const group = new THREE.Group();
  const glow = finish.glow ? new THREE.Color(finish.glow) : new THREE.Color(0x000000);
  const mat = new THREE.MeshStandardMaterial({
    color: finish.color,
    roughness: finish.roughness,
    metalness: finish.metalness,
    emissive: glow,
    emissiveIntensity: finish.glow ? 0.35 : 0,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: finish.accent,
    roughness: finish.accentRough,
    metalness: finish.accentMetal,
    emissive: glow,
    emissiveIntensity: finish.glow ? 0.3 : 0,
  });
  const outer = new THREE.Mesh(new THREE.BoxGeometry(w, h, depth), mat);
  outer.castShadow = true;
  group.add(outer);
  // bevel: a slightly smaller raised rim, and a recessed inner lip around the photo
  const rim = new THREE.Mesh(new THREE.BoxGeometry(w - border * 0.5, h - border * 0.5, depth * 0.5), mat);
  rim.position.z = depth * 0.7;
  group.add(rim);
  const lipW = w - border * 1.5;
  const lipH = h - border * 1.5;
  const lip = new THREE.Mesh(new THREE.BoxGeometry(lipW, lipH, depth * 0.3), accentMat);
  lip.position.z = depth * 0.8;
  group.add(lip);
  const corner = Math.min(border * 0.62, 0.07);
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const stud = new THREE.Mesh(new THREE.BoxGeometry(corner, corner, depth * 0.45), accentMat);
      stud.position.set(sx * (w / 2 - border * 0.5), sy * (h / 2 - border * 0.5), depth * 0.95);
      stud.rotation.z = Math.PI / 4;
      group.add(stud);
    }
  }
  return group;
}

function railFence(from, to, woodMat) {
  const group = new THREE.Group();
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const len = Math.hypot(dx, dz);
  const steps = Math.max(1, Math.round(len / 2.4));
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.25, 0.14), woodMat);
    post.position.set(from.x + dx * t, 0.62, from.z + dz * t);
    post.castShadow = true;
    group.add(post);
  }
  for (const y of [0.48, 0.92]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, len), woodMat);
    rail.position.set((from.x + to.x) / 2, y, (from.z + to.z) / 2);
    rail.rotation.y = Math.atan2(dx, dz);
    group.add(rail);
  }
  return group;
}

function nameplateTexture(memorial) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#c6a15a";
  ctx.fillRect(0, 0, 512, 160);
  ctx.fillStyle = "#8d6a32";
  ctx.fillRect(8, 8, 496, 144);
  ctx.fillStyle = "#f4e6c4";
  ctx.font = "600 42px Fraunces, Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText(memorial.horseName.slice(0, 18), 256, 72);
  const years = [memorial.birthYear, memorial.passingYear].filter(Boolean).join(" – ");
  ctx.font = "600 28px Nunito Sans, sans-serif";
  ctx.fillText(years || "Remembered", 256, 116);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}


// Country flag badge mounted just to the right of the brass nameplate.
const flagTextureCache = new Map();
function countryFlagTexture(code) {
  if (!flagTextureCache.has(code)) {
    const texture = new THREE.CanvasTexture(flagCanvas(code, 256));
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    flagTextureCache.set(code, texture);
  }
  return flagTextureCache.get(code);
}

// Brass stall-number plaque ("STALL 1") mounted on each occupied stall or fence post.
function stallNumberTexture(memorial) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#d9b46a";
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = "#8a6528";
  ctx.fillRect(10, 10, 236, 236);
  ctx.fillStyle = "#e3c27c";
  ctx.fillRect(18, 18, 220, 220);
  // Screw heads in the corners.
  ctx.fillStyle = "#7a5a22";
  for (const [x, y] of [[32, 32], [224, 32], [32, 224], [224, 224]]) {
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  const n = memorial.stallNumber;
  ctx.fillStyle = "#3b2708";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "800 44px Nunito Sans, Arial, sans-serif";
  ctx.fillText("STALL", 128, 70);
  const digits = String(n);
  ctx.font = `800 ${digits.length > 2 ? 104 : 132}px Fraunces, Georgia, serif`;
  ctx.fillText(digits, 128, 162);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// Crisp vinyl-sticker heart: warm rose-red heart with a thick white sticker border,
// a soft drop shadow and a subtle glossy highlight.
let heartStickerTexture = null;
function heartStickerCanvasTexture() {
  if (heartStickerTexture) return heartStickerTexture;
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  const heartPath = (scale, dx = 0, dy = 0) => {
    ctx.beginPath();
    const steps = 240;
    for (let i = 0; i <= steps; i += 1) {
      const t = (i / steps) * Math.PI * 2;
      const x = 16 * Math.sin(t) ** 3;
      const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
      const px = size / 2 + x * scale + dx;
      const py = size / 2 - y * scale + dy + size * 0.02;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  };
  // Soft shadow under the sticker.
  ctx.save();
  ctx.shadowColor = "rgba(40, 16, 12, 0.45)";
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 10;
  heartPath(12.4);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.restore();
  // White sticker border.
  heartPath(12.4);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(214, 196, 190, 0.9)";
  ctx.stroke();
  // Warm red / rose heart.
  heartPath(9.9);
  const fill = ctx.createLinearGradient(0, size * 0.18, 0, size * 0.86);
  fill.addColorStop(0, "#f0506a");
  fill.addColorStop(0.45, "#dc2f4c");
  fill.addColorStop(1, "#b01e3c");
  ctx.fillStyle = fill;
  ctx.fill();
  // Subtle sheen on the upper-left lobe.
  ctx.save();
  heartPath(9.9);
  ctx.clip();
  const sheen = ctx.createRadialGradient(size * 0.37, size * 0.36, 4, size * 0.37, size * 0.36, size * 0.2);
  sheen.addColorStop(0, "rgba(255, 255, 255, 0.62)");
  sheen.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, size, size);
  ctx.beginPath();
  ctx.ellipse(size * 0.36, size * 0.34, size * 0.075, size * 0.04, -0.6, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
  ctx.fill();
  ctx.restore();
  heartStickerTexture = new THREE.CanvasTexture(canvas);
  heartStickerTexture.colorSpace = THREE.SRGBColorSpace;
  heartStickerTexture.anisotropy = 4;
  return heartStickerTexture;
}

function portraitCanvas(memorial, image) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 640;
  drawPortrait(canvas, {
    name: memorial.horseName,
    seed: memorial.portraitSeed,
    photo: image,
  });
  return canvas;
}

export function createWorld(canvas, hooks = {}) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth > 720 ? 2 : 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = window.innerWidth > 720;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xe7c49a, 42, 110);
  scene.background = new THREE.Color(0xe7c49a);

  const camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.08, 180);
  camera.rotation.order = "YXZ";

  const hemi = new THREE.HemisphereLight(0xffd4a4, 0x5a3826, 0.72);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffe2b4, 1.42);
  sun.position.set(18, 16, 48);
  sun.castShadow = renderer.shadowMap.enabled;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = 90;
  sun.shadow.camera.left = -30;
  sun.shadow.camera.right = 30;
  sun.shadow.camera.top = 30;
  sun.shadow.camera.bottom = -30;
  scene.add(sun);
  scene.add(new THREE.AmbientLight(0xffd0a0, 0.2));
  const aisleFill = new THREE.DirectionalLight(0xffc078, 0.38);
  aisleFill.position.set(0, 5.4, 8);
  scene.add(aisleFill);
  const doorwayGlow = new THREE.DirectionalLight(0xfff3d4, 0.85);
  doorwayGlow.position.set(0, 3.6, 36);
  scene.add(doorwayGlow);

  for (const z of [6.4, 13.4, 20.4]) {
    const lamp = new THREE.PointLight(0xffbe78, 52, 16, 1.28);
    lamp.position.set(0, 4.62, z);
    scene.add(lamp);
  }
  for (const z of [8.4, 18.2]) {
    const fill = new THREE.PointLight(0xffc890, 14, 9, 1.7);
    fill.position.set(0, 2.9, z);
    scene.add(fill);
  }

  const sky = new THREE.Mesh(new THREE.SphereGeometry(140, 24, 16), skyMaterial());
  scene.add(sky);

  const oak = tongueGrooveTexture();
  const darkWood = woodTexture("#6a4528", "#3a2414", [2, 3]);
  const floorMap = plankFloorTexture();
  const paverMap = paverTexture();
  const grass = grassTexture();
  const dirt = dirtTexture();
  const oakMat = makeStandard(oak, { roughness: 0.78 });
  const beamMat = makeStandard(darkWood, { roughness: 0.7 });
  const floorMat = makeStandard(floorMap, { roughness: 0.78 });
  const paverMat = makeStandard(paverMap, { roughness: 0.82 });
  const grassMat = makeStandard(grass, { roughness: 0.96 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1c, roughness: 0.42, metalness: 0.72 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4b06a, roughness: 0.32, metalness: 0.78 });
  const honeyMat = makeStandard(woodTexture("#c4965c", "#8a5a30", [1, 2]), { roughness: 0.74 });

  const barn = new THREE.Group();
  scene.add(barn);

  const stallFloor = new THREE.Mesh(new THREE.PlaneGeometry(14.6, 26.4), floorMat);
  stallFloor.rotation.x = -Math.PI / 2;
  stallFloor.position.set(0, 0.005, 13);
  stallFloor.receiveShadow = true;
  barn.add(stallFloor);

  const aisle = new THREE.Mesh(new THREE.PlaneGeometry(4.15, 26.2), paverMat);
  aisle.rotation.x = -Math.PI / 2;
  aisle.position.set(0, 0.02, 13);
  aisle.receiveShadow = true;
  barn.add(aisle);

  function wall(w, h, d, x, y, z, mat = oakMat) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    barn.add(mesh);
    return mesh;
  }

  function addBeam(w, h, d, x, y, z, rotZ = 0) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), beamMat);
    mesh.position.set(x, y, z);
    mesh.rotation.z = rotZ;
    mesh.castShadow = true;
    barn.add(mesh);
    return mesh;
  }

  function addBeamBetween(ax, ay, az, bx, by, bz, thickness = 0.16) {
    const dx = bx - ax;
    const dy = by - ay;
    const dz = bz - az;
    const len = Math.hypot(dx, dy, dz);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(thickness, len, thickness), beamMat);
    mesh.position.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
    mesh.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(dx, dy, dz).normalize()
    );
    mesh.castShadow = true;
    barn.add(mesh);
    return mesh;
  }

  function addGusset(x, y, z) {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.48, 0.04), ironMat);
    plate.position.set(x, y, z);
    barn.add(plate);
    for (const [dx, dy] of [[-0.14, -0.14], [0.14, -0.14], [-0.14, 0.14], [0.14, 0.14]]) {
      const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.055, 6), ironMat);
      bolt.rotation.x = Math.PI / 2;
      bolt.position.set(x + dx, y + dy, z + 0.03);
      barn.add(bolt);
    }
  }

  const EAVE_Y = 6.28;
  const RIDGE_Y = 7.95;
  const HALF_W = 7.2;

  wall(0.28, 6.35, 26.4, -7.35, 3.18, 13);
  wall(0.28, 6.35, 26.4, 7.35, 3.18, 13);
  wall(14.8, 6.35, 0.28, 0, 3.18, 0.05);
  wall(4.55, 6.35, 0.28, -5.1, 3.18, 26.15);
  wall(4.55, 6.35, 0.28, 5.1, 3.18, 26.15);
  wall(5.7, 2.15, 0.28, 0, 5.28, 26.15);

  const vaultMat = makeStandard(tongueGrooveTexture(), { roughness: 0.78, side: THREE.DoubleSide });
  const gableMat = makeStandard(tongueGrooveTexture(), { roughness: 0.8, side: THREE.DoubleSide });
  const slopeLen = Math.hypot(HALF_W, RIDGE_Y - EAVE_Y);
  const slopeAngle = Math.atan2(RIDGE_Y - EAVE_Y, HALF_W);
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(side * HALF_W * 0.5, (EAVE_Y + RIDGE_Y) * 0.5, 13);
    pivot.rotation.z = -side * slopeAngle;
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(slopeLen + 0.2, 26.6), vaultMat);
    panel.rotation.x = -Math.PI / 2;
    panel.receiveShadow = true;
    pivot.add(panel);
    barn.add(pivot);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(slopeLen + 0.35, 0.1, 27.1), beamMat);
    roof.position.set(side * HALF_W * 0.5, (EAVE_Y + RIDGE_Y) * 0.5 + 0.12, 13);
    roof.rotation.z = -side * slopeAngle;
    barn.add(roof);
  }

  const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 26.6), beamMat);
  ridge.position.set(0, RIDGE_Y - 0.08, 13);
  ridge.castShadow = true;
  barn.add(ridge);

  function addGable(z, face) {
    const shape = new THREE.Shape();
    shape.moveTo(-7.25, EAVE_Y - 0.05);
    shape.lineTo(0, RIDGE_Y + 0.02);
    shape.lineTo(7.25, EAVE_Y - 0.05);
    shape.closePath();
    const gable = new THREE.Mesh(new THREE.ShapeGeometry(shape), gableMat);
    gable.position.set(0, 0, z);
    if (face < 0) gable.rotation.y = Math.PI;
    barn.add(gable);
  }
  addGable(0.22, 1);
  addGable(25.98, -1);

  for (let i = 0; i < 8; i += 1) {
    const z = 1.7 + i * 3.2;
    addBeam(14.3, 0.24, 0.28, 0, 5.92, z);
    addBeam(0.18, RIDGE_Y - 5.92, 0.18, 0, (RIDGE_Y + 5.92) / 2, z);
    for (const side of [-1, 1]) {
      addBeam(0.34, 5.92, 0.34, side * 2.72, 2.96, z);
      addBeamBetween(side * 2.72, 4.55, z, side * 1.35, 5.92, z, 0.16);
      addBeamBetween(side * 2.72, 5.92, z, side * 0.15, RIDGE_Y - 0.12, z, 0.14);
      addBeamBetween(side * 6.95, EAVE_Y - 0.08, z, side * 0.12, RIDGE_Y - 0.1, z, 0.12);
      addGusset(side * 2.52, 5.72, z + 0.18);
      addGusset(side * 2.52, 4.85, z + 0.18);
    }
  }

  for (const side of [-1, 1]) {
    for (let i = 0; i < 8; i += 1) {
      const z = 3.3 + i * 2.85;
      wall(4.5, 3.55, 0.12, side * 4.85, 1.78, z - 1.4);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.55, 2.7), oakMat);
      back.position.set(side * 7.05, 1.78, z);
      back.receiveShadow = true;
      barn.add(back);
    }
    wall(4.5, 3.55, 0.12, side * 4.85, 1.78, 3.3 + 7 * 2.85 + 1.4);
  }

  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xffe7c4,
    emissive: 0xffd09a,
    emissiveIntensity: 0.62,
    roughness: 0.22,
    metalness: 0.04,
  });
  for (const side of [-1, 1]) {
    for (const z of [3.6, 8.2, 12.8, 17.4, 22.0]) {
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 0.7), glassMat);
      pane.position.set(side * 7.18, 5.42, z);
      pane.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
      barn.add(pane);
      const frameZ = side * 7.15;
      const top = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 1.68), ironMat);
      top.position.set(frameZ, 5.8, z);
      const bot = top.clone();
      bot.position.y = 5.04;
      const left = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.8, 0.05), ironMat);
      left.position.set(frameZ, 5.42, z - 0.82);
      const right = left.clone();
      right.position.z = z + 0.82;
      const mullionV = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.7, 0.035), ironMat);
      mullionV.position.set(frameZ, 5.42, z);
      const mullionH = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.035, 1.55), ironMat);
      mullionH.position.set(frameZ, 5.42, z);
      barn.add(top, bot, left, right, mullionV, mullionH);
    }
  }

  const sconceGlow = new THREE.MeshStandardMaterial({
    color: 0xffe2b0,
    emissive: 0xffc078,
    emissiveIntensity: 1.7,
    roughness: 0.32,
  });
  function addSconce(x, y, z, facing) {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.38, 10), ironMat);
    body.position.set(x, y, z);
    barn.add(body);
    const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.07, 8), sconceGlow);
    glow.position.set(x + facing * 0.015, y + 0.22, z);
    barn.add(glow);
    const glowDown = glow.clone();
    glowDown.position.y = y - 0.22;
    barn.add(glowDown);
  }

  for (const z of [4.9, 11.3, 17.7, 23.3]) {
    addSconce(-2.52, 2.95, z, 1);
    addSconce(2.52, 2.95, z, -1);
  }

  function addChandelier(z, wagonWheel) {
    const group = new THREE.Group();
    const radius = wagonWheel ? 1.05 : 0.78;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.05, 8, 32), ironMat);
    ring.rotation.x = Math.PI / 2;
    group.add(ring);
    if (wagonWheel) {
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.08, 10), ironMat);
      group.add(hub);
    } else {
      const inner = new THREE.Mesh(
        new THREE.TorusGeometry(0.46, 0.035, 8, 24),
        new THREE.MeshStandardMaterial({
          color: 0xf0d7a0,
          emissive: 0xffc878,
          emissiveIntensity: 1.15,
          roughness: 0.28,
          metalness: 0.45,
        })
      );
      inner.rotation.x = Math.PI / 2;
      group.add(inner);
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(radius, 0.02, 6, 28),
        new THREE.MeshStandardMaterial({
          color: 0xffe2b0,
          emissive: 0xffb45a,
          emissiveIntensity: 1.4,
          roughness: 0.3,
        })
      );
      halo.rotation.x = Math.PI / 2;
      group.add(halo);
    }
    const candles = wagonWheel ? 12 : 10;
    for (let i = 0; i < candles; i += 1) {
      const angle = (i / candles) * Math.PI * 2;
      if (wagonWheel) {
        const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, radius, 5), ironMat);
        spoke.rotation.z = Math.PI / 2;
        spoke.rotation.y = angle;
        spoke.position.set(Math.cos(angle) * radius * 0.5, 0.02, Math.sin(angle) * radius * 0.5);
        group.add(spoke);
      }
      const candle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.026, 0.28, 6),
        new THREE.MeshStandardMaterial({ color: 0xf7f0de, roughness: 0.5 })
      );
      candle.position.set(Math.cos(angle) * radius, 0.2, Math.sin(angle) * radius);
      group.add(candle);
      const flame = new THREE.Mesh(
        new THREE.SphereGeometry(0.042, 8, 8),
        new THREE.MeshStandardMaterial({
          color: 0xffe7b0,
          emissive: 0xffb45a,
          emissiveIntensity: 2.6,
          roughness: 0.28,
        })
      );
      flame.position.set(Math.cos(angle) * radius, 0.38, Math.sin(angle) * radius);
      group.add(flame);
    }
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.55, 6), ironMat);
    chain.position.y = 0.95;
    group.add(chain);
    group.position.set(0, 4.72, z);
    barn.add(group);
  }

  addChandelier(6.4, true);
  addChandelier(13.4, false);
  addChandelier(20.4, true);

  const loft = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.18, 3.05), honeyMat);
  loft.position.set(0, 3.82, 24.45);
  loft.castShadow = true;
  loft.receiveShadow = true;
  barn.add(loft);
  const loftFace = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.42, 0.1), honeyMat);
  loftFace.position.set(0, 3.62, 22.95);
  barn.add(loftFace);
  for (const x of [-4.4, 4.4]) {
    const hay = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.55, 0.7),
      new THREE.MeshStandardMaterial({ color: 0xc9a24e, roughness: 0.95 })
    );
    hay.position.set(x, 4.48, 24.2);
    hay.scale.set(1.15, 1.45, 1.05);
    barn.add(hay);
  }
  const rail = new THREE.Mesh(new THREE.BoxGeometry(12.3, 0.055, 0.055), ironMat);
  rail.position.set(0, 4.72, 22.92);
  barn.add(rail);
  const railLow = rail.clone();
  railLow.position.y = 4.08;
  barn.add(railLow);
  for (let x = -5.9; x <= 5.9; x += 0.34) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.82, 6), ironMat);
    bar.position.set(x, 4.32, 22.92);
    barn.add(bar);
  }

  const clockCanvas = document.createElement("canvas");
  clockCanvas.width = 256;
  clockCanvas.height = 256;
  const clockCtx = clockCanvas.getContext("2d");
  clockCtx.fillStyle = "#f4efe6";
  clockCtx.beginPath();
  clockCtx.arc(128, 128, 118, 0, Math.PI * 2);
  clockCtx.fill();
  clockCtx.strokeStyle = "#2a2118";
  clockCtx.lineWidth = 10;
  clockCtx.stroke();
  clockCtx.fillStyle = "#2a2118";
  clockCtx.font = "700 22px Georgia, serif";
  clockCtx.textAlign = "center";
  clockCtx.fillText("XII", 128, 48);
  clockCtx.strokeStyle = "#2a2118";
  clockCtx.lineWidth = 8;
  clockCtx.beginPath();
  clockCtx.moveTo(128, 128);
  clockCtx.lineTo(128, 46);
  clockCtx.stroke();
  clockCtx.strokeStyle = "#8a3b2a";
  clockCtx.lineWidth = 7;
  clockCtx.beginPath();
  clockCtx.moveTo(128, 128);
  clockCtx.lineTo(188, 156);
  clockCtx.stroke();
  clockCtx.fillStyle = "#2a2118";
  clockCtx.beginPath();
  clockCtx.arc(128, 128, 8, 0, Math.PI * 2);
  clockCtx.fill();
  const clockMap = new THREE.CanvasTexture(clockCanvas);
  clockMap.colorSpace = THREE.SRGBColorSpace;
  const barnClock = new THREE.Mesh(
    new THREE.CircleGeometry(0.62, 32),
    new THREE.MeshBasicMaterial({ map: clockMap, toneMapped: false, side: THREE.DoubleSide })
  );
  const clockPlaque = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.55, 0.06), honeyMat);
  clockPlaque.position.set(0, 5.62, 22.88);
  barn.add(clockPlaque);
  barnClock.position.set(0, 5.62, 22.84);
  barnClock.rotation.y = Math.PI;
  barn.add(barnClock);
  const clockRim = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.04, 8, 28), ironMat);
  clockRim.position.set(0, 5.62, 22.82);
  barn.add(clockRim);

  const leftDoor = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.55, 2.05), honeyMat);
  leftDoor.position.set(-2.7, 1.78, 26.62);
  leftDoor.rotation.y = 0.95;
  barn.add(leftDoor);
  const rightDoor = leftDoor.clone();
  rightDoor.position.x = 2.7;
  rightDoor.rotation.y = -0.95;
  barn.add(rightDoor);

  const pasture = new THREE.Group();
  scene.add(pasture);
  const hills = hillMesh(grass);
  hills.position.set(0, -0.02, 48);
  pasture.add(hills);

  const yard = new THREE.Mesh(new THREE.PlaneGeometry(36, 46), grassMat);
  yard.rotation.x = -Math.PI / 2;
  yard.position.set(0, 0.0, 46);
  yard.receiveShadow = true;
  pasture.add(yard);

  const pathMat = makeStandard(dirt, { roughness: 0.95 });
  const path = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 42), pathMat);
  path.rotation.x = -Math.PI / 2;
  path.position.set(0, 0.02, 46);
  pasture.add(path);

  const fenceMat = makeStandard(woodTexture("#7a5634", "#4a301c", [1, 1]));
  pasture.add(railFence({ x: -6.3, z: 32.2 }, { x: -6.3, z: 64 }, fenceMat));
  pasture.add(railFence({ x: 6.3, z: 32.2 }, { x: 6.3, z: 64 }, fenceMat));
  pasture.add(railFence({ x: -16, z: 32 }, { x: -6.3, z: 32 }, fenceMat));
  pasture.add(railFence({ x: 6.3, z: 32 }, { x: 16, z: 32 }, fenceMat));
  pasture.add(railFence({ x: -16, z: 32 }, { x: -16, z: 66 }, fenceMat));
  pasture.add(railFence({ x: 16, z: 32 }, { x: 16, z: 66 }, fenceMat));
  pasture.add(railFence({ x: -16, z: 66 }, { x: 16, z: 66 }, fenceMat));

  const gate = new THREE.Group();
  const gatePostL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.7, 0.22), fenceMat);
  gatePostL.position.set(-1.7, 0.85, 31.4);
  const gatePostR = gatePostL.clone();
  gatePostR.position.x = 1.7;
  const gateLeaf = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.15, 0.08), fenceMat);
  gateLeaf.position.set(-2.5, 0.7, 31.7);
  gateLeaf.rotation.y = 0.9;
  gate.add(gatePostL, gatePostR, gateLeaf);
  pasture.add(gate);

  // [x, z, scale, kind] — spreading pasture oaks, warm maples, drooping
  // willows by the fence line, and layered evergreens in the far treeline.
  const treeSpots = [
    [-12, 38, 1.1, "oak"], [12.5, 40, 1.15, "maple"], [-13, 50, 1.25, "willow"], [13, 52, 1.15, "oak"],
    [-11, 60, 1.2, "maple"], [12, 61, 1.1, "willow"], [-20, 44, 1.35, "oak"], [21, 47, 1.3, "maple"],
    [-22, 58, 1.4, "oak"], [20, 57, 1.35, "willow"], [-8, 72, 1.35, "pine"], [9, 74, 1.3, "pine"],
    [0, 78, 1.5, "pine"], [-15, 70, 1.25, "pine"], [16, 71, 1.25, "oak"],
    [-27, 52, 1.3, "pine"], [27, 54, 1.3, "pine"], [-4, 84, 1.4, "pine"], [5, 86, 1.45, "pine"],
    [-21, 78, 1.3, "pine"], [23, 79, 1.3, "pine"], [-31, 66, 1.25, "oak"], [31, 66, 1.25, "maple"],
  ];
  const pastureTrees = buildPastureTrees(treeSpots);
  pasture.userData.trees = pastureTrees;
  pasture.add(pastureTrees);

  // Seasons: outdoor lighting is separate from the barn's, so the barn stays cozy.
  const seasons = createSeasonSystem({
    scene,
    pasture,
    sky,
    grassMaterials: [grassMat, hills.material],
    pathMaterial: pathMat,
    mobile: window.innerWidth <= 720,
  });
  const indoorLayer = 1;
  camera.layers.enable(indoorLayer);
  barn.traverse((obj) => obj.layers.set(indoorLayer));
  for (const light of [hemi, sun, aisleFill, doorwayGlow]) light.layers.set(indoorLayer);
  scene.traverse((obj) => {
    if (obj.isAmbientLight && !seasons.lights.includes(obj)) obj.layers.set(indoorLayer);
    if (obj.isPointLight) obj.layers.set(indoorLayer);
  });
  for (const light of seasons.lights) light.layers.set(0);
  const outdoorSun = seasons.lights[1];
  outdoorSun.castShadow = renderer.shadowMap.enabled;
  outdoorSun.shadow.mapSize.set(1024, 1024);
  outdoorSun.shadow.camera.near = 2;
  outdoorSun.shadow.camera.far = 120;
  outdoorSun.shadow.camera.left = -40;
  outdoorSun.shadow.camera.right = 40;
  outdoorSun.shadow.camera.top = 40;
  outdoorSun.shadow.camera.bottom = -40;
  sun.castShadow = false;

  const memorialRoot = new THREE.Group();
  scene.add(memorialRoot);
  const clickables = [];
  const lanterns = [];
  const portraitCache = new Map();

  let memorials = [];
  let yaw = Math.PI;
  let pitch = -0.04;
  let walkTarget = null;
  let jumping = null;
  const keys = new Set();
  // Generous tap tolerance so a slightly shaky finger on a phone still counts as a tap.
  const TAP_SLOP = 16;
  const pointer = { down: false, x: 0, y: 0, startX: 0, startY: 0, moved: 0, maxDist: 0, id: null, type: "mouse" };
  const clock = new THREE.Clock();
  let currentPlace = "barn";

  function applyLook() {
    camera.rotation.y = yaw;
    camera.rotation.x = pitch;
  }
  applyLook();

  function clampWalk(pos) {
    if (pos.z < 26.05) {
      pos.x = THREE.MathUtils.clamp(pos.x, -1.85, 1.85);
      pos.z = THREE.MathUtils.clamp(pos.z, 1.15, 26.05);
    } else if (pos.z < 31.6) {
      pos.x = THREE.MathUtils.clamp(pos.x, -1.55, 1.55);
      pos.z = THREE.MathUtils.clamp(pos.z, 26.05, 31.6);
    } else {
      pos.x = THREE.MathUtils.clamp(pos.x, -14.2, 14.2);
      pos.z = THREE.MathUtils.clamp(pos.z, 31.6, 64.5);
    }
    pos.y = EYE;
  }

  function placeName(z) {
    if (z < 26) return "barn";
    if (z < 33) return "gate";
    return "pasture";
  }

  async function textureFor(memorial) {
    const cacheKey = `${memorial.id}:${memorial.photoUrl || ""}:${memorial.portraitSeed}:${memorial.horseName}`;
    if (portraitCache.has(cacheKey)) return portraitCache.get(cacheKey);
    let image = null;
    if (memorial.photoUrl) {
      try {
        image = await loadImage(memorial.photoUrl);
      } catch {
        image = null;
      }
    }
    const canvasEl = portraitCanvas(memorial, image);
    const texture = new THREE.CanvasTexture(canvasEl);
    texture.colorSpace = THREE.SRGBColorSpace;
    portraitCache.set(cacheKey, texture);
    return texture;
  }

  function addLantern(parent, x, y, z, glow) {
    const lamp = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.22, 0.16),
      new THREE.MeshStandardMaterial({
        color: 0x3a2a1c,
        emissive: glow ? 0xffc56a : 0xffb14a,
        emissiveIntensity: glow ? 1.4 : 0.85,
        roughness: 0.4,
      })
    );
    const cap = new THREE.Mesh(
      new THREE.ConeGeometry(0.12, 0.1, 8),
      new THREE.MeshStandardMaterial({ color: 0x2c2118, roughness: 0.6 })
    );
    cap.position.y = 0.16;
    lamp.add(body, cap);
    lamp.position.set(x, y, z);
    parent.add(lamp);
    lanterns.push(body);
    return lamp;
  }

  // Soft round grounding shadow so floor gifts read clearly against the brick aisle.
  let giftShadowTexture = null;
  function giftShadowDisc(radius) {
    if (!giftShadowTexture) {
      const c = document.createElement("canvas");
      c.width = c.height = 256;
      const ctx = c.getContext("2d");
      const g = ctx.createRadialGradient(128, 128, 6, 128, 128, 126);
      g.addColorStop(0, "rgba(28, 16, 8, 0.5)");
      g.addColorStop(0.5, "rgba(28, 16, 8, 0.3)");
      g.addColorStop(1, "rgba(28, 16, 8, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 256, 256);
      giftShadowTexture = new THREE.CanvasTexture(c);
      giftShadowTexture.colorSpace = THREE.SRGBColorSpace;
    }
    const disc = new THREE.Mesh(
      new THREE.PlaneGeometry(radius * 2.3, radius * 2.3),
      new THREE.MeshBasicMaterial({ map: giftShadowTexture, transparent: true, depthWrite: false })
    );
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 0.006;
    disc.renderOrder = 1;
    return disc;
  }

  // Tribute offerings (carrots, apples, wildflowers) left on the floor in front of a stall.
  // Returns the placed meshes so the gift layout can arrange them with the shop gifts.
  function addOfferings(parent, memorial) {
    const counts = memorial.tributes || {};
    const items = [];
    for (let i = 0; i < Math.min(counts.carrot || 0, 4); i += 1) items.push("carrot");
    for (let i = 0; i < Math.min(counts.apple || 0, 4); i += 1) items.push("apple");
    for (let i = 0; i < Math.min(counts.wildflower || 0, 4); i += 1) items.push("flower");
    const placed = [];
    items.forEach((kind, i) => {
      const mesh = new THREE.Group();
      const body3d = new THREE.Group();
      mesh.add(body3d);
      if (kind === "carrot") {
        const body = new THREE.Mesh(
          new THREE.ConeGeometry(0.035, 0.16, 18),
          new THREE.MeshPhysicalMaterial({ color: 0xe8742a, roughness: 0.5, clearcoat: 0.25 })
        );
        body.rotation.z = Math.PI / 2;
        body.rotation.y = 0.35;
        body.position.y = 0.035;
        body3d.add(body);
        for (let k = 0; k < 3; k += 1) {
          const top = new THREE.Mesh(new THREE.ConeGeometry(0.009, 0.07, 6), mat(0x4f8334));
          top.position.set(0.105, 0.035 + (k - 1) * 0.012, (k - 1) * 0.018);
          top.rotation.z = -Math.PI / 2 + (k - 1) * 0.3;
          body3d.add(top);
        }
      } else if (kind === "apple") {
        const apple = appleMesh(0xc2352b, 0.058);
        body3d.add(apple);
      } else {
        // wildflower: petals around a golden center on a short green stem with a leaf
        const petalColor = i % 2 ? 0xf2cf3e : 0xf4f7fb;
        const centerColor = i % 2 ? 0x8a5a1c : 0xf0c23a;
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.005, 0.05, 6), mat(0x4f7a32));
        stem.position.y = 0.025;
        body3d.add(stem);
        const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), mat(0x5f8a38));
        leaf.scale.set(1.5, 0.25, 0.7);
        leaf.position.set(0.018, 0.025, 0.004);
        leaf.rotation.z = -0.4;
        body3d.add(leaf);
        const head = new THREE.Group();
        head.position.y = 0.056;
        for (let k = 0; k < 7; k += 1) {
          const a = (k / 7) * Math.PI * 2;
          const petal = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), mat(petalColor, { roughness: 0.6 }));
          petal.scale.set(1.25, 0.32, 0.62);
          petal.position.set(Math.cos(a) * 0.026, 0, Math.sin(a) * 0.026);
          petal.rotation.y = -a;
          head.add(petal);
        }
        const center = new THREE.Mesh(new THREE.SphereGeometry(0.014, 12, 8), mat(centerColor, { roughness: 0.6 }));
        center.scale.y = 0.6;
        center.position.y = 0.004;
        head.add(center);
        body3d.add(head);
      }
      mesh.traverse((obj) => { if (obj.isMesh) obj.castShadow = true; });
      mesh.userData.addShadow = () => mesh.add(giftShadowDisc(kind === "carrot" ? 0.07 : 0.06));
      mesh.userData.offering = kind;
      parent.add(mesh);
      placed.push(mesh);
    });
    return placed;
  }

  function mat(color, extras = {}) {
    return new THREE.MeshStandardMaterial({ color, roughness: 0.72, ...extras });
  }

  // Polished leather with a soft clearcoat sheen for boutique tack.
  function leatherMat(color, extras = {}) {
    return new THREE.MeshPhysicalMaterial({ color, roughness: 0.38, metalness: 0.02, clearcoat: 0.55, clearcoatRoughness: 0.32, ...extras });
  }
  function silkMat(color, extras = {}) {
    return new THREE.MeshPhysicalMaterial({ color, roughness: 0.42, metalness: 0, sheen: 1, sheenRoughness: 0.35, sheenColor: new THREE.Color(0xffffff), side: THREE.DoubleSide, ...extras });
  }
  const polishedBrass = new THREE.MeshStandardMaterial({ color: 0xd9b25f, roughness: 0.24, metalness: 0.88 });
  const polishedSilver = new THREE.MeshStandardMaterial({ color: 0xe3e7ec, roughness: 0.18, metalness: 0.95 });
  const goldFoil = new THREE.MeshStandardMaterial({ color: 0xe2bf67, roughness: 0.28, metalness: 0.8, side: THREE.DoubleSide });

  function shadowize(group) {
    group.traverse((obj) => { if (obj.isMesh) obj.castShadow = true; });
    return group;
  }

  // Soft sitting horse plushie in a classic coat color.
  const PLUSH_COATS = {
    "plush-chestnut": { coat: 0xa8562b, mane: 0xf2e3bf, legs: 0xa8562b, muzzle: 0x8a4523, hoof: 0x4a2c1c, marking: "star-blaze" },
    "plush-bay": { coat: 0x7a3f22, mane: 0x1d1612, legs: 0x241b16, muzzle: 0x3a241a, hoof: 0x17110e, marking: null },
    "plush-black": { coat: 0x26232a, mane: 0x141216, legs: 0x1d1a20, muzzle: 0x1d1a20, hoof: 0x121014, marking: "star" },
    "plush-gray": { coat: 0xb9bcc2, mane: 0xe3e5e9, legs: 0xa9adb4, muzzle: 0x9a9ea6, hoof: 0x6f747c, marking: "dapple" },
    "plush-palomino": { coat: 0xd9ad5c, mane: 0xf3e6c0, legs: 0xd9ad5c, muzzle: 0xc79a50, hoof: 0x8a6532, marking: null },
    "plush-buckskin": { coat: 0xc9a466, mane: 0x2a211a, legs: 0x3a2e24, muzzle: 0x4a3a2c, hoof: 0x221a14, marking: null },
    "plush-paint": { coat: 0x7b4a2c, mane: 0x3a261a, legs: 0xf1ece2, muzzle: 0xe9c9bd, hoof: 0x5a3a28, marking: "paint" },
    "plush-appaloosa": { coat: 0x9c5a34, mane: 0xefe6d6, legs: 0x8c5030, muzzle: 0xd8b9ad, hoof: 0x4e2e1d, marking: "blanket" },
    "plush-cremello": { coat: 0xf3efe6, mane: 0xfbf8f0, legs: 0xf3efe6, muzzle: 0xe7b3ad, hoof: 0xcdbfae, marking: null },
  };

  function plushHorse(itemId) {
    const c = PLUSH_COATS[itemId] || PLUSH_COATS["plush-chestnut"];
    const group = new THREE.Group();
    const soft = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.96, metalness: 0 });
    const coat = soft(c.coat);
    const maneMat = soft(c.mane);
    const legMat = soft(c.legs);
    const hoofMat = soft(c.hoof ?? 0x3a2418);
    const white = soft(0xf6f2ea);
    const add = (mesh, x, y, z, sx = 1, sy = 1, sz = 1) => {
      mesh.position.set(x, y, z);
      mesh.scale.set(sx, sy, sz);
      mesh.castShadow = true;
      group.add(mesh);
      return mesh;
    };
    const ball = (r, m = coat, seg = 18) => new THREE.Mesh(new THREE.SphereGeometry(r, seg, seg), m);
    const capsule = (r, len, m, seg = 12) => new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 4, seg), m);

    // plump seated hindquarters resting on the ground, chest lifted
    add(ball(0.135), 0, 0.125, -0.04, 1.12, 0.92, 1.05);
    add(ball(0.1), 0, 0.19, 0.05, 0.92, 1.05, 0.85);
    // folded hind legs at the sides, each ending in a round plush hoof pad facing forward
    for (const sx of [-1, 1]) {
      add(ball(0.062, legMat, 14), sx * 0.118, 0.062, -0.02, 0.75, 0.95, 1.45);
      add(ball(0.046, hoofMat, 14), sx * 0.118, 0.045, 0.075, 1.0, 0.78, 0.6);
    }
    // chunky straight front legs planted forward with dark plush hooves
    for (const sx of [-1, 1]) {
      add(capsule(0.034, 0.1, legMat, 12), sx * 0.05, 0.085, 0.125);
      add(ball(0.036, hoofMat, 12), sx * 0.05, 0.03, 0.128, 1.02, 0.72, 1.05);
    }
    // bushy fluffy tail spilling out behind the rump
    add(ball(0.045, maneMat, 12), -0.07, 0.1, -0.17, 0.9, 1.25, 1.0);
    add(ball(0.04, maneMat, 12), -0.1, 0.06, -0.15, 0.85, 1.0, 1.0);
    add(ball(0.034, maneMat, 12), -0.085, 0.15, -0.16, 0.9, 1.0, 0.9);
    add(ball(0.03, maneMat, 10), -0.05, 0.17, -0.17, 0.9, 0.9, 0.9);
    // short thick neck and big round stuffed head
    const neck = capsule(0.052, 0.07, coat);
    neck.rotation.x = 0.35;
    add(neck, 0, 0.3, 0.08);
    add(ball(0.076), 0, 0.4, 0.13, 1.0, 0.95, 0.98);
    add(ball(0.045, coat, 14), -0.04, 0.385, 0.17, 1, 0.9, 0.9);
    add(ball(0.045, coat, 14), 0.04, 0.385, 0.17, 1, 0.9, 0.9);
    // big soft rounded snout
    const snout = capsule(0.046, 0.03, soft(c.muzzle), 16);
    snout.rotation.x = Math.PI / 2 - 0.2;
    add(snout, 0, 0.37, 0.2, 1.05, 1, 0.9);
    const nostrilMat = soft(0x3a2a26);
    add(ball(0.006, nostrilMat, 8), -0.016, 0.372, 0.246, 1, 1.3, 0.6);
    add(ball(0.006, nostrilMat, 8), 0.016, 0.372, 0.246, 1, 1.3, 0.6);
    // soft perky plush ears with pink inner ear
    for (const sx of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.065, 10), coat);
      ear.rotation.z = -sx * 0.22;
      add(ear, sx * 0.04, 0.478, 0.115);
      const inner = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.042, 8), soft(0xd9a7a0));
      inner.rotation.z = -sx * 0.22;
      add(inner, sx * 0.04, 0.476, 0.127);
    }
    // glossy button eyes with a tiny highlight
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x0d0b0a, roughness: 0.1, metalness: 0.1 });
    for (const sx of [-1, 1]) {
      add(ball(0.014, eyeMat, 12), sx * 0.05, 0.415, 0.182);
      add(ball(0.0045, white, 6), sx * 0.054, 0.421, 0.193);
    }
    // blush cheeks
    const blush = new THREE.MeshStandardMaterial({ color: 0xe59a9a, roughness: 1, transparent: true, opacity: 0.55 });
    add(ball(0.015, blush, 10), -0.056, 0.383, 0.19, 1, 0.7, 0.4);
    add(ball(0.015, blush, 10), 0.056, 0.383, 0.19, 1, 0.7, 0.4);
    // fluffy mane down the crest
    for (let i = 0; i < 6; i += 1) {
      const t = i / 5;
      add(ball(0.032 - t * 0.003, maneMat, 12), 0, 0.44 - t * 0.15, 0.065 - t * 0.075, 0.7, 1, 1.0);
      if (i > 0 && i < 5) {
        add(ball(0.02, maneMat, 10), 0.026, 0.43 - t * 0.14, 0.06 - t * 0.07, 0.8, 1.1, 1);
        add(ball(0.02, maneMat, 10), -0.026, 0.43 - t * 0.14, 0.06 - t * 0.07, 0.8, 1.1, 1);
      }
    }
    // big poofy forelock tuft between the ears
    add(ball(0.036, maneMat, 12), 0, 0.47, 0.14, 1.1, 1.0, 0.85);
    add(ball(0.024, maneMat, 10), 0.02, 0.455, 0.175, 0.9, 1.0, 0.7);
    add(ball(0.022, maneMat, 10), -0.018, 0.452, 0.172, 0.9, 1.0, 0.7);

    // coat markings
    if (c.marking === "star" || c.marking === "star-blaze") {
      add(ball(0.013, white, 8), 0, 0.432, 0.2, 1, 1, 0.35);
    }
    if (c.marking === "star-blaze") {
      const blaze = capsule(0.009, 0.04, white, 8);
      blaze.rotation.x = 0.35;
      add(blaze, 0, 0.4, 0.212);
    }
    if (c.marking === "dapple") {
      const dapple = soft(0xa3a8b0);
      [[-0.09, 0.16, -0.08], [0.08, 0.18, -0.09], [-0.06, 0.11, -0.15], [0.07, 0.1, -0.14], [0, 0.21, -0.13]].forEach(([x, y, z]) =>
        add(ball(0.022, dapple, 8), x, y, z, 1, 1, 0.25)
      );
    }
    if (c.marking === "paint") {
      add(ball(0.06, white, 12), -0.12, 0.14, -0.02, 0.3, 1, 1.1);
      add(ball(0.05, white, 12), 0.125, 0.12, -0.08, 0.3, 0.9, 1);
      add(ball(0.045, white, 12), 0.0, 0.19, -0.16, 1, 0.8, 0.3);
      add(ball(0.03, white, 10), 0.0, 0.415, 0.2, 0.8, 1.2, 0.3);
    }
    if (c.marking === "blanket") {
      add(ball(0.1, white, 14), 0, 0.14, -0.12, 1.1, 0.8, 0.5);
      const spot = soft(0x5a3320);
      [[-0.05, 0.18, -0.15], [0.04, 0.19, -0.15], [0, 0.12, -0.17], [-0.06, 0.1, -0.16], [0.06, 0.11, -0.16]].forEach(([x, y, z]) =>
        add(ball(0.014, spot, 8), x, y, z, 1, 1, 0.5)
      );
    }
    // cute mini fabric halter: noseband around the muzzle, cheek straps up to a tiny brass ring
    const halterColors = {
      "plush-chestnut": 0xb5433a,
      "plush-bay": 0xc8913f,
      "plush-black": 0x8e2f45,
      "plush-gray": 0x3f6b4a,
      "plush-palomino": 0xb5433a,
      "plush-buckskin": 0x3f6b4a,
      "plush-paint": 0xc8913f,
      "plush-appaloosa": 0x8e2f45,
      "plush-cremello": 0xb5654a,
    };
    const halterMat = new THREE.MeshStandardMaterial({ color: halterColors[itemId] ?? 0xb5433a, roughness: 0.85 });
    const noseband = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.0055, 8, 28), halterMat);
    noseband.rotation.x = Math.PI / 2 - 0.2;
    add(noseband, 0, 0.372, 0.205, 1.05, 1.0, 1);
    for (const sx of [-1, 1]) {
      const cheek = capsule(0.005, 0.05, halterMat, 8);
      cheek.rotation.x = -0.8;
      cheek.rotation.z = sx * 0.25;
      add(cheek, sx * 0.05, 0.402, 0.19);
      const crown = capsule(0.005, 0.045, halterMat, 8);
      crown.rotation.z = Math.PI / 2;
      crown.rotation.x = -0.3;
      add(crown, sx * 0.034, 0.43, 0.1);
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.008, 0.0022, 6, 16), new THREE.MeshStandardMaterial({ color: 0xd4af5f, roughness: 0.35, metalness: 0.7 }));
    ring.rotation.y = Math.PI / 2;
    add(ring, 0.052, 0.386, 0.205);
    group.scale.setScalar(1.15);
    return group;
  }

  // Flat triangular silk pleat lying in the XY plane (faces the viewer).
  function pleatGeometry(width, length) {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(-width / 2, length * 0.82);
    shape.lineTo(0, length);
    shape.lineTo(width / 2, length * 0.82);
    shape.closePath();
    return new THREE.ShapeGeometry(shape);
  }

  // A hanging show ribbon: layered pleated silk rosette, gold center, and two gold-trimmed tails.
  // Origin is the hanging point at the top; everything hangs downward (-y).
  function showRibbon(itemId, scale = 1) {
    const group = new THREE.Group();
    const palette = itemId === "blue-ribbon"
      ? { main: 0x1f4a9c, alt: 0x3567bd, light: 0x6f95d8, tail: 0x234f9f, center: 0xf4efe2 }
      : itemId === "reserve-champion"
        ? { main: 0x9c2824, alt: 0xc4433c, light: 0xe08a80, tail: 0xa22e2a, center: 0xf4efe2 }
        : { main: 0x1f4a9c, alt: 0xb8312c, light: 0xf1efe6, tail: 0x2a4a92, center: 0xfbf6e6 };
    const tri = itemId === "grand-champion";
    const silk = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.48, metalness: 0.02, side: THREE.DoubleSide });
    const cy = -0.092;
    // small brass pin at the hanging point
    const pin = new THREE.Mesh(new THREE.SphereGeometry(0.008, 10, 8), polishedBrass);
    pin.position.set(0, 0.0, 0.006);
    group.add(pin);
    const back = new THREE.Mesh(new THREE.CircleGeometry(0.05, 28), silk(palette.main));
    back.position.set(0, cy, -0.004);
    group.add(back);
    // outer pleated ring
    const outerGeo = pleatGeometry(0.021, 0.05);
    const outerN = 24;
    for (let i = 0; i < outerN; i += 1) {
      const a = (i / outerN) * Math.PI * 2;
      const order = tri ? [palette.main, palette.alt, palette.light] : i % 2 ? [palette.alt] : [palette.main];
      const petal = new THREE.Mesh(outerGeo, silk(order[0]));
      petal.rotation.z = a - Math.PI / 2; // local +y points radially outward
      petal.position.set(Math.cos(a) * 0.03, cy + Math.sin(a) * 0.03, 0.001 + (i % 2) * 0.0025);
      group.add(petal);
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.074, 0.0032, 6, 40), goldFoil);
    ring.position.set(0, cy, 0.005);
    group.add(ring);
    // inner pleated fan
    const innerGeo = pleatGeometry(0.014, 0.034);
    const innerN = 16;
    for (let i = 0; i < innerN; i += 1) {
      const a = (i / innerN) * Math.PI * 2 + 0.13;
      const order = tri ? [palette.light, palette.main, palette.alt] : i % 2 ? [palette.main] : [palette.light];
      const petal = new THREE.Mesh(innerGeo, silk(order[0]));
      petal.rotation.z = a - Math.PI / 2;
      petal.position.set(Math.cos(a) * 0.018, cy + Math.sin(a) * 0.018, 0.008);
      group.add(petal);
    }
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.027, 28), silk(tri ? palette.alt : palette.main));
    disc.position.set(0, cy, 0.011);
    group.add(disc);
    const goldRim = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.0035, 8, 28), polishedBrass);
    goldRim.position.set(0, cy, 0.014);
    group.add(goldRim);
    const center = new THREE.Mesh(new THREE.CircleGeometry(0.017, 24), silk(palette.center));
    center.position.set(0, cy, 0.0145);
    group.add(center);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(tri ? 0.007 : 0.0055, 10, 8), polishedBrass);
    dot.scale.z = 0.6;
    dot.position.set(0, cy, 0.017);
    group.add(dot);
    // two hanging tails with gold-foil edges and a V-cut bottom
    const tailShape = new THREE.Shape();
    tailShape.moveTo(-0.023, 0);
    tailShape.lineTo(0.023, 0);
    tailShape.lineTo(0.023, -0.15);
    tailShape.lineTo(0, -0.128);
    tailShape.lineTo(-0.023, -0.15);
    tailShape.closePath();
    const tailGeo = new THREE.ShapeGeometry(tailShape);
    [-1, 1].forEach((side) => {
      const tail = new THREE.Mesh(tailGeo, silk(palette.tail));
      tail.position.set(side * 0.025, cy - 0.035, -0.001);
      tail.rotation.z = side * -0.07;
      group.add(tail);
      [-1, 1].forEach((edge) => {
        const trim = new THREE.Mesh(new THREE.PlaneGeometry(0.0045, 0.14), goldFoil);
        trim.position.set(side * 0.025 + edge * 0.0205, cy - 0.035 - 0.07, 0.0005);
        trim.rotation.z = side * -0.07;
        group.add(trim);
      });
    });
    group.scale.setScalar(scale);
    return shadowize(group);
  }

  function twine(radius, y, z, matT) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.006, 6, 24), matT);
    band.rotation.y = Math.PI / 2;
    band.scale.set(1, 0.62, 1);
    band.position.set(0, y, z);
    return band;
  }

  function appleMesh(color = 0xb4332a, r = 0.04) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), new THREE.MeshPhysicalMaterial({ color, roughness: 0.28, clearcoat: 0.8, clearcoatRoughness: 0.18 }));
    body.scale.set(1, 0.92, 1);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.004, r * 0.5, 6), mat(0x5a3a1c));
    stem.position.y = r * 0.95;
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(r * 0.28, 8, 6), mat(0x5f8434));
    leaf.scale.set(1.6, 0.25, 0.8);
    leaf.position.set(r * 0.3, r * 1.05, 0);
    g.add(body, stem, leaf);
    return g;
  }

  function carrotMesh(len = 0.11) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.ConeGeometry(len * 0.22, len, 12), new THREE.MeshPhysicalMaterial({ color: 0xe47a28, roughness: 0.5, clearcoat: 0.25 }));
    body.rotation.x = Math.PI;
    body.position.y = len / 2;
    g.add(body);
    for (let i = 0; i < 3; i += 1) {
      const top = new THREE.Mesh(new THREE.ConeGeometry(len * 0.06, len * 0.45, 6), mat(0x4f8334));
      top.position.set((i - 1) * len * 0.08, len + len * 0.18, 0);
      top.rotation.z = (i - 1) * 0.35;
      g.add(top);
    }
    return g;
  }

  function shopAccent(itemId) {
    const group = new THREE.Group();
    if (isRibbonItem(itemId)) {
      // Ribbons hang under the nameplate; this fallback is only used if one is placed elsewhere.
      const ribbon = showRibbon(itemId);
      ribbon.position.y = 0.27;
      group.add(ribbon);
    } else if (itemId === "hay-bale") {
      const hay = new THREE.MeshStandardMaterial({ color: 0xcdaa55, roughness: 0.96 });
      const bale = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.24, 0.26), hay);
      bale.position.y = 0.12;
      group.add(bale);
      const top = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.02, 0.26), new THREE.MeshStandardMaterial({ color: 0xdcbd6a, roughness: 0.98 }));
      top.position.y = 0.235;
      group.add(top);
      // loose straw wisps along the cut ends
      const straw = new THREE.MeshStandardMaterial({ color: 0xe3c878, roughness: 1 });
      for (let i = 0; i < 14; i += 1) {
        const wisp = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 0.1 + (i % 3) * 0.03, 4), straw);
        wisp.rotation.z = Math.PI / 2;
        wisp.rotation.y = ((i % 5) - 2) * 0.08;
        wisp.position.set(((i % 4) - 1.5) * 0.07, 0.04 + (i % 6) * 0.034, (i % 2 ? 1 : -1) * 0.131);
        group.add(wisp);
      }
      const twineMat = new THREE.MeshStandardMaterial({ color: 0x8a6a38, roughness: 0.95 });
      [-0.11, 0.11].forEach((x) => {
        const band = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.25, 0.27), twineMat);
        band.position.set(x, 0.12, 0);
        group.add(band);
        const band2 = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.012, 0.27), twineMat);
        band2.position.set(x, 0.246, 0);
        group.add(band2);
      });
      // tied knot with little loops
      [-1, 1].forEach((side) => {
        const loop = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.004, 6, 12), twineMat);
        loop.position.set(side * 0.02, 0.262, 0.0);
        loop.rotation.x = Math.PI / 2.4;
        group.add(loop);
      });
      const knot = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 6), twineMat);
      knot.position.set(0, 0.252, 0);
      group.add(knot);
    } else if (itemId === "western-saddle") {
      const leather = leatherMat(0x6b3d22);
      const dark = leatherMat(0x452616);
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.2), leather);
      seat.position.y = 0.2;
      const cantle = new THREE.Mesh(new THREE.SphereGeometry(0.1, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), leather);
      cantle.scale.set(1.25, 0.55, 0.75);
      cantle.position.set(0, 0.21, -0.09);
      const swell = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, 0.08), leather);
      swell.position.set(0, 0.24, 0.08);
      const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.026, 0.08, 12), dark);
      horn.position.set(0, 0.29, 0.085);
      const hornCap = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.034, 0.016, 16), dark);
      hornCap.position.set(0, 0.335, 0.085);
      const hornTop = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.004, 16), polishedSilver);
      hornTop.position.set(0, 0.345, 0.085);
      [-1, 1].forEach((side) => {
        const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.025, 0.24), dark);
        skirt.position.set(0, 0.16, 0);
        group.add(skirt);
        const fender = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.14, 0.13), leather);
        fender.position.set(side * 0.17, 0.09, 0.0);
        group.add(fender);
        const concho = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.006, 16), polishedSilver);
        concho.rotation.z = Math.PI / 2;
        concho.position.set(side * 0.178, 0.15, 0.0);
        group.add(concho);
        const stirrup = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.009, 8, 16, Math.PI), leatherMat(0x5a321c));
        stirrup.rotation.z = Math.PI;
        stirrup.rotation.y = Math.PI / 2;
        stirrup.position.set(side * 0.18, 0.04, 0);
        group.add(stirrup);
      });
      group.add(seat, cantle, swell, horn, hornCap, hornTop);
    } else if (itemId === "english-saddle") {
      const leather = leatherMat(0x3a2418);
      const flap = leatherMat(0x4a2e1e);
      const seat = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2), leather);
      seat.scale.set(1.25, 0.42, 0.85);
      seat.position.y = 0.15;
      const cantle = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.018, 8, 18, Math.PI), leather);
      cantle.rotation.x = Math.PI / 2;
      cantle.position.set(0, 0.19, -0.08);
      const pommel = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.014, 8, 16, Math.PI), leather);
      pommel.rotation.x = -Math.PI / 2;
      pommel.position.set(0, 0.2, 0.08);
      [-1, 1].forEach((side) => {
        const f = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.012, 20), flap);
        f.rotation.z = Math.PI / 2;
        f.scale.set(1, 1, 1.15);
        f.position.set(side * 0.135, 0.1, 0.01);
        group.add(f);
        const knee = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 10), leather);
        knee.scale.set(0.35, 0.8, 1);
        knee.position.set(side * 0.145, 0.12, 0.07);
        group.add(knee);
        const stirrupLeather = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.08, 0.014), leather);
        stirrupLeather.position.set(side * 0.14, 0.07, -0.03);
        group.add(stirrupLeather);
        const iron = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.005, 8, 16), polishedSilver);
        iron.rotation.y = Math.PI / 2;
        iron.position.set(side * 0.14, 0.028, -0.03);
        group.add(iron);
      });
      group.add(seat, cantle, pommel);
    } else if (itemId === "cowboy-hat") {
      const felt = new THREE.MeshStandardMaterial({ color: 0x7a5230, roughness: 0.88 });
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.012, 32), felt);
      brim.scale.set(1, 1, 0.86);
      brim.position.y = 0.03;
      const brimCurlL = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.008, 6, 24, Math.PI), felt);
      brimCurlL.rotation.x = Math.PI / 2;
      brimCurlL.position.y = 0.035;
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.092, 0.12, 24), felt);
      crown.position.y = 0.095;
      const top = new THREE.Mesh(new THREE.SphereGeometry(0.076, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), felt);
      top.scale.set(1, 0.45, 1);
      top.position.y = 0.15;
      const crease = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.03, 0.12), new THREE.MeshStandardMaterial({ color: 0x5e3c22, roughness: 0.9 }));
      crease.position.y = 0.165;
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.093, 0.096, 0.026, 24), leatherMat(0x2c1c11));
      band.position.y = 0.05;
      const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.02, 0.006), polishedBrass);
      buckle.position.set(0, 0.05, 0.096);
      group.add(brim, brimCurlL, crown, top, crease, band, buckle);
    } else if (itemId === "hunt-cap") {
      const velvet = new THREE.MeshPhysicalMaterial({ color: 0x1d1d22, roughness: 0.85, sheen: 0.8, sheenColor: new THREE.Color(0x555560) });
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.1, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), velvet);
      dome.scale.set(1, 0.85, 1.08);
      dome.position.y = 0.03;
      const peak = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.01, 24, 1, false, 0, Math.PI), new THREE.MeshPhysicalMaterial({ color: 0x111114, roughness: 0.3, clearcoat: 0.6 }));
      peak.position.set(0, 0.03, 0.02);
      peak.rotation.y = Math.PI;
      peak.scale.set(1, 1, 0.7);
      const button = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), polishedBrass);
      button.position.y = 0.115;
      group.add(dome, peak, button);
    } else if (itemId === "silver-spur") {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.009, 10, 24, Math.PI * 1.35), polishedSilver);
      band.rotation.z = Math.PI * 0.82;
      band.position.y = 0.07;
      const shank = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.07, 10), polishedSilver);
      shank.rotation.x = Math.PI / 2;
      shank.position.set(0, 0.07, -0.085);
      const rowel = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.006, 10), polishedSilver);
      rowel.rotation.z = Math.PI / 2;
      rowel.position.set(0, 0.07, -0.13);
      group.add(band, shank, rowel);
      for (const side of [-1, 1]) {
        const tip = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), polishedSilver);
        tip.position.set(side * 0.052, 0.018, 0.02);
        group.add(tip);
      }
    } else if (itemId === "leather-bridle") {
      const leather = leatherMat(0x3b2316);
      const crown = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.009, 8, 28), leather);
      crown.position.y = 0.12;
      const nose = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.008, 8, 28), leather);
      nose.rotation.x = Math.PI / 2.2;
      nose.position.set(0, 0.07, 0.02);
      const bit = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.005, 8, 18), polishedBrass);
      bit.position.set(0.1, 0.1, 0);
      const bit2 = bit.clone();
      bit2.position.x = -0.1;
      const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.16, 0.008), leather);
      cheek.position.set(0.07, 0.13, 0.03);
      const cheek2 = cheek.clone();
      cheek2.position.x = -0.07;
      [-1, 1].forEach((side) => {
        const buckle = new THREE.Mesh(new THREE.TorusGeometry(0.011, 0.003, 6, 4), polishedBrass);
        buckle.position.set(side * 0.085, 0.15, 0.035);
        group.add(buckle);
      });
      group.add(crown, nose, bit, bit2, cheek, cheek2);
    } else if (itemId === "show-jump") {
      const white = new THREE.MeshPhysicalMaterial({ color: 0xf7f3ea, roughness: 0.45, clearcoat: 0.3 });
      [-0.12, 0.12].forEach((x) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.3, 0.028), white);
        post.position.set(x, 0.15, 0);
        group.add(post);
        const foot = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.014, 0.05), leatherMat(0x3a2a1c));
        foot.position.set(x, 0.007, 0);
        group.add(foot);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), polishedBrass);
        cap.position.set(x, 0.305, 0);
        group.add(cap);
        [0.1, 0.17, 0.24].forEach((y, i) => {
          const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.022, 0.03), mat(i % 2 ? 0x2f4f3a : 0xa8322c));
          stripe.position.set(x, y, 0);
          group.add(stripe);
        });
        const cup = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.012, 0.03), polishedBrass);
        cup.position.set(x * 0.8, 0.2, 0.02);
        group.add(cup);
      });
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.26, 12), white);
      rail.rotation.z = Math.PI / 2;
      rail.position.set(0, 0.21, 0.02);
      group.add(rail);
      [0.07, 0, -0.07].forEach((x) => {
        const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.03, 12), mat(0xa8322c));
        stripe.rotation.z = Math.PI / 2;
        stripe.position.set(x, 0.21, 0.02);
        group.add(stripe);
      });
      const rail2 = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.26, 12), mat(0x2f4f3a));
      rail2.rotation.z = Math.PI / 2;
      rail2.position.set(0, 0.12, 0.02);
      group.add(rail2);
    } else if (itemId === "peppermint-tin") {
      const tin = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.1, 28), new THREE.MeshPhysicalMaterial({ color: 0xf4efe4, roughness: 0.4, clearcoat: 0.4 }));
      tin.position.y = 0.05;
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.079, 0.079, 0.022, 28), polishedBrass);
      lid.position.y = 0.108;
      group.add(tin, lid);
      for (let i = 0; i < 10; i += 1) {
        const a = (i / 10) * Math.PI * 2;
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.09, 0.004), mat(0xb8342e, { roughness: 0.5 }));
        stripe.position.set(Math.cos(a) * 0.0755, 0.05, Math.sin(a) * 0.0755);
        stripe.rotation.y = -a + Math.PI / 2;
        group.add(stripe);
      }
      const label = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.004, 24), new THREE.MeshStandardMaterial({ color: 0xfbf7ee, roughness: 0.6 }));
      label.rotation.x = Math.PI / 2;
      label.position.set(0, 0.055, 0.076);
      const labelRim = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.003, 6, 24), polishedBrass);
      labelRim.position.copy(label.position);
      labelRim.position.z += 0.002;
      group.add(label, labelRim);
    } else if (itemId === "cookie-jar") {
      const glass = new THREE.MeshPhysicalMaterial({ color: 0xf3e8d0, roughness: 0.15, transmission: 0.35, transparent: true, opacity: 0.82, clearcoat: 0.6 });
      const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.068, 0.15, 24), glass);
      jar.position.y = 0.075;
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.082, 0.02, 24), leatherMat(0xa8743f, { clearcoat: 0.2 }));
      lid.position.y = 0.158;
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.016, 12, 10), leatherMat(0x8a5a30));
      knob.position.y = 0.176;
      group.add(jar, lid, knob);
      const cookieMat = new THREE.MeshStandardMaterial({ color: 0xc99155, roughness: 0.85 });
      [[-0.03, 0.04, 0.02], [0.03, 0.045, -0.01], [0, 0.085, 0.02], [0.025, 0.1, -0.02], [-0.02, 0.12, 0]].forEach(([x, y, z], i) => {
        const cookie = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.012, 16), cookieMat);
        cookie.position.set(x, y, z);
        cookie.rotation.set(i % 2 ? 0.2 : -0.15, i, 0.1);
        group.add(cookie);
      });
    } else if (itemId === "sugar-cubes") {
      const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.018, 28), new THREE.MeshPhysicalMaterial({ color: 0xf8f5ee, roughness: 0.2, clearcoat: 0.7 }));
      dish.position.y = 0.009;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.108, 0.004, 8, 32), polishedBrass);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.018;
      group.add(dish, rim);
      const sugar = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.55, clearcoat: 0.15 });
      [[-0.04, 0.036, 0.01, 0.2], [0.012, 0.036, 0.025, -0.3], [0.045, 0.036, -0.02, 0.5], [-0.015, 0.036, -0.03, 0.1], [-0.012, 0.072, 0.0, 0.4], [0.028, 0.072, -0.005, -0.2], [0.006, 0.108, 0.0, 0.15]].forEach(([x, y, z, r]) => {
        const cube = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.036, 0.036), sugar);
        cube.position.set(x, y, z);
        cube.rotation.y = r;
        group.add(cube);
      });
    } else if (itemId === "treat-basket") {
      const wicker = new THREE.MeshStandardMaterial({ color: 0xb98a4e, roughness: 0.85 });
      const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.095, 0.1, 20, 1, true), wicker);
      basket.material = new THREE.MeshStandardMaterial({ color: 0xb98a4e, roughness: 0.85, side: THREE.DoubleSide });
      basket.position.y = 0.05;
      const bottom = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.008, 20), wicker);
      bottom.position.y = 0.004;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.009, 8, 28), new THREE.MeshStandardMaterial({ color: 0x9a6a36, roughness: 0.8 }));
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.1;
      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.007, 8, 24, Math.PI), wicker);
      handle.position.y = 0.1;
      group.add(basket, bottom, rim, handle);
      for (let i = 0; i < 3; i += 1) {
        const weave = new THREE.Mesh(new THREE.TorusGeometry(0.116 - i * 0.007, 0.0025, 5, 28), new THREE.MeshStandardMaterial({ color: 0xd9ad70, roughness: 0.8 }));
        weave.rotation.x = Math.PI / 2;
        weave.position.y = 0.025 + i * 0.028;
        group.add(weave);
      }
      const apples = [[-0.045, 0.12, 0.02, 0xb4332a], [0.04, 0.125, -0.02, 0x8fae3e], [0.0, 0.115, 0.045, 0xc8322a]];
      apples.forEach(([x, y, z, c]) => {
        const a = appleMesh(c, 0.036);
        a.position.set(x, y, z);
        group.add(a);
      });
      [[-0.02, 0.3], [0.05, -0.25]].forEach(([x, tilt]) => {
        const c = carrotMesh(0.1);
        c.position.set(x, 0.12, -0.03);
        c.rotation.z = tilt;
        c.rotation.x = -0.3;
        group.add(c);
      });
    } else if (itemId === "carrot") {
      // $1.99 Carrot keepsake: three garden carrots with leafy tops, tied with twine, lying on a small cloth.
      const cloth = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.004, 28), mat(0xf3e8d2, { roughness: 0.9 }));
      cloth.scale.z = 0.8;
      cloth.position.y = 0.002;
      group.add(cloth);
      const carrotMat = new THREE.MeshPhysicalMaterial({ color: 0xe8742a, roughness: 0.5, clearcoat: 0.25 });
      [[-0.04, 0.018, 0.25], [0.0, 0.03, 0.0], [0.04, 0.018, -0.25]].forEach(([x, y, rot]) => {
        const carrot = new THREE.Group();
        const body = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.15, 18), carrotMat);
        body.rotation.x = Math.PI / 2;
        carrot.add(body);
        for (let k = 0; k < 3; k += 1) {
          const top = new THREE.Mesh(new THREE.ConeGeometry(0.007, 0.06, 6), mat(0x4f8334));
          top.position.set((k - 1) * 0.012, (k === 1 ? 0.012 : 0), -0.1);
          top.rotation.x = -Math.PI / 2 + (k === 1 ? 0.25 : 0);
          carrot.add(top);
        }
        carrot.position.set(x, y, 0);
        carrot.rotation.y = rot;
        group.add(carrot);
      });
      const twine = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.004, 8, 24), mat(0xc9a04e, { roughness: 0.8 }));
      twine.rotation.x = Math.PI / 2;
      twine.scale.set(1, 0.55, 1);
      twine.position.set(0, 0.03, -0.035);
      group.add(twine);
    } else if (itemId === "apple") {
      // $1.99 Apple keepsake: a shiny red apple resting on a small cloth.
      const cloth = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.004, 28), mat(0xf3e8d2, { roughness: 0.9 }));
      cloth.position.y = 0.002;
      group.add(cloth);
      const apple = appleMesh(0xc2352b, 0.062);
      apple.position.y = 0.058;
      group.add(apple);
    } else if (itemId === "wildflowers") {
      // $1.99 Wildflowers keepsake: a small bunch of meadow blooms wrapped in kraft paper and tied with twine.
      const paper = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.022, 0.09, 16, 1, true), new THREE.MeshStandardMaterial({ color: 0xd9bd8e, roughness: 0.9, side: THREE.DoubleSide }));
      paper.position.y = 0.045;
      group.add(paper);
      const twine = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.0035, 8, 20), mat(0x7a5a30, { roughness: 0.85 }));
      twine.rotation.x = Math.PI / 2;
      twine.position.y = 0.05;
      group.add(twine);
      const blooms = [
        [-0.035, 0.13, 0.0, 0xf4f7fb, 0xf0c23a],
        [0.0, 0.16, -0.02, 0xf7f3e6, 0xe0a92a],
        [0.035, 0.135, 0.005, 0xf2cf3e, 0x8a5a1c],
        [-0.018, 0.145, 0.03, 0xc9a4e0, 0xf6e08a],
        [0.02, 0.15, 0.028, 0xf0a6b8, 0xf6e08a],
      ];
      blooms.forEach(([x, y, z, petalColor, centerColor]) => {
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.0035, y - 0.03, 6), mat(0x4f7a32));
        stem.position.set(x / 2, (y + 0.03) / 2, z / 2);
        stem.rotation.z = -x * 2.2;
        stem.rotation.x = z * 2.2;
        group.add(stem);
        const head = new THREE.Group();
        head.position.set(x, y, z);
        head.rotation.x = -0.5;
        for (let k = 0; k < 7; k += 1) {
          const a = (k / 7) * Math.PI * 2;
          const petal = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 8), mat(petalColor, { roughness: 0.6 }));
          petal.scale.set(1.25, 0.32, 0.62);
          petal.position.set(Math.cos(a) * 0.02, 0, Math.sin(a) * 0.02);
          petal.rotation.y = -a;
          head.add(petal);
        }
        const center = new THREE.Mesh(new THREE.SphereGeometry(0.011, 12, 8), mat(centerColor, { roughness: 0.6 }));
        center.scale.y = 0.6;
        center.position.y = 0.003;
        head.add(center);
        group.add(head);
      });
    } else if (itemId === "memorial-lantern") {
      // $0.99 Memorial Lantern: a brass-framed glass lantern with a lit candle, standing on the floor.
      const brass = new THREE.MeshStandardMaterial({ color: 0xc9a04e, roughness: 0.32, metalness: 0.75 });
      const darkBrass = new THREE.MeshStandardMaterial({ color: 0x8a6a30, roughness: 0.4, metalness: 0.7 });
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.096, 0.018, 20), darkBrass);
      foot.position.y = 0.009;
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.084, 0.022, 20), brass);
      base.position.y = 0.029;
      group.add(foot, base);
      const glowGlass = new THREE.MeshPhysicalMaterial({
        color: 0xffd98a,
        emissive: 0xffb347,
        emissiveIntensity: 0.55,
        roughness: 0.12,
        transmission: 0.35,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
      });
      const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.068, 0.17, 4, 1, false, Math.PI / 4), glowGlass);
      glass.position.y = 0.125;
      glass.renderOrder = 2;
      group.add(glass);
      const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.07, 14), new THREE.MeshStandardMaterial({ color: 0xf8efd8, roughness: 0.6 }));
      candle.position.y = 0.075;
      group.add(candle);
      const flame = new THREE.Mesh(
        new THREE.SphereGeometry(0.012, 10, 8),
        new THREE.MeshStandardMaterial({ color: 0xfff4c8, emissive: 0xffc25a, emissiveIntensity: 3.2, roughness: 0.3 })
      );
      flame.scale.set(0.8, 1.7, 0.8);
      flame.position.y = 0.126;
      group.add(flame);
      const innerGlow = new THREE.PointLight(0xffb85c, 0.35, 0.9, 2);
      innerGlow.position.y = 0.13;
      group.add(innerGlow);
      // four brass corner posts
      for (let i = 0; i < 4; i += 1) {
        const a = (i / 4) * Math.PI * 2;
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.176, 0.011), brass);
        post.position.set(Math.cos(a) * 0.066, 0.126, Math.sin(a) * 0.066);
        post.rotation.y = -a;
        group.add(post);
      }
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.07, 0.016, 4, 1, false, Math.PI / 4), brass);
      rim.position.y = 0.218;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.092, 0.06, 4, 1, false, Math.PI / 4), brass);
      roof.position.y = 0.256;
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), darkBrass);
      cap.position.y = 0.29;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.005, 8, 18), brass);
      ring.position.y = 0.318;
      group.add(rim, roof, cap, ring);
    } else {
      const token = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.08), mat(0xb0894f));
      token.position.y = 0.05;
      group.add(token);
    }
    return shadowize(group);
  }

  function bridleHook() {
    const hook = new THREE.Group();
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, 0.018), brassMat);
    const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.07, 8), ironMat);
    peg.rotation.x = Math.PI / 2;
    peg.position.z = 0.04;
    const curl = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.008, 6, 12, Math.PI), ironMat);
    curl.rotation.y = Math.PI / 2;
    curl.position.set(0, -0.02, 0.07);
    hook.add(plate, peg, curl);
    return hook;
  }

  function buckleMesh(w = 0.026, h = 0.02) {
    const g = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.TorusGeometry(w / 2, 0.0032, 6, 4), polishedBrass);
    frame.rotation.z = Math.PI / 4;
    frame.scale.set(1, h / w, 1);
    const tongue = new THREE.Mesh(new THREE.BoxGeometry(0.0028, h * 0.9, 0.0028), polishedBrass);
    g.add(frame, tongue);
    return g;
  }

  function hangingHalter(itemId) {
    const group = new THREE.Group();
    const isRope = itemId === "rope-halter";
    const color = itemId === "nylon-halter" ? 0x2f4a3a : isRope ? 0xcbb892 : 0x5a3420;
    const strap = isRope
      ? new THREE.MeshStandardMaterial({ color, roughness: 0.92 })
      : itemId === "nylon-halter"
        ? new THREE.MeshStandardMaterial({ color, roughness: 0.6 })
        : leatherMat(color);
    const r = isRope ? 0.011 : 0.012;
    const crown = new THREE.Mesh(new THREE.TorusGeometry(0.058, r, 8, 18, Math.PI), strap);
    crown.rotation.z = Math.PI;
    crown.position.set(0, -0.03, 0.08);
    const cheekL = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.17, 0.012), strap);
    cheekL.position.set(-0.055, -0.14, 0.08);
    const cheekR = cheekL.clone();
    cheekR.position.x = 0.055;
    const nose = new THREE.Mesh(new THREE.TorusGeometry(0.06, r, 8, 20), strap);
    nose.rotation.x = Math.PI / 2.4;
    nose.position.set(0, -0.23, 0.09);
    const throat = new THREE.Mesh(new THREE.TorusGeometry(0.046, r * 0.85, 8, 16, Math.PI), strap);
    throat.rotation.x = Math.PI;
    throat.position.set(0, -0.11, 0.07);
    group.add(crown, cheekL, cheekR, nose, throat);
    // brass buckles at the crown and cheek joints, plus brass rings at the noseband
    [[-0.058, -0.045], [0.058, -0.045]].forEach(([x, y]) => {
      const b = buckleMesh();
      b.position.set(x, y, 0.092);
      group.add(b);
    });
    [-1, 1].forEach((side) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.003, 8, 16), polishedBrass);
      ring.position.set(side * 0.058, -0.215, 0.1);
      group.add(ring);
    });
    const chinRing = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.0032, 8, 18), polishedBrass);
    chinRing.position.set(0, -0.285, 0.1);
    group.add(chinRing);
    const leadClip = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.03, 8), polishedBrass);
    leadClip.position.set(0, -0.31, 0.1);
    group.add(leadClip);
    if (itemId === "leather-halter") {
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.026, 0.006), polishedBrass);
      plate.position.set(0, -0.215, 0.152);
      const plateEdge = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.031, 0.003), new THREE.MeshStandardMaterial({ color: 0x8a6420, roughness: 0.35, metalness: 0.8 }));
      plateEdge.position.set(0, -0.215, 0.149);
      // engraved name line
      const line = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.003, 0.002), new THREE.MeshStandardMaterial({ color: 0x5a3e12, roughness: 0.5, metalness: 0.6 }));
      line.position.set(0, -0.215, 0.156);
      // stitched edges on the cheek pieces
      [-0.055, 0.055].forEach((x) => {
        [-0.007, 0.007].forEach((dx) => {
          const seam = new THREE.Mesh(new THREE.BoxGeometry(0.0018, 0.15, 0.002), new THREE.MeshStandardMaterial({ color: 0xe2c48e, roughness: 0.8 }));
          seam.position.set(x + dx, -0.14, 0.087);
          group.add(seam);
        });
      });
      group.add(plateEdge, plate, line);
    }
    return shadowize(group);
  }

  function hangingTreatBall() {
    const group = new THREE.Group();
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 6), mat(0xcbb892, { roughness: 0.9 }));
    rope.position.set(0, -0.1, 0.08);
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(0.078, 12, 10),
      mat(0xb84332, { roughness: 0.48 })
    );
    ball.position.set(0, -0.23, 0.08);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.076, 0.009, 6, 14), mat(0xf0d7a2, { roughness: 0.55 }));
    band.rotation.x = Math.PI / 2;
    band.position.copy(ball.position);
    const hole = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.006, 6, 10), mat(0x6a2a22));
    hole.position.set(0, -0.22, 0.145);
    group.add(rope, ball, band, hole);
    return group;
  }

  function hangingRope(itemId) {
    const group = new THREE.Group();
    const color = itemId === "lariat-rope" ? 0xd8c49a : 0xc4ae84;
    const ropeMat = mat(color, { roughness: 0.9 });
    for (let i = 0; i < 3; i += 1) {
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.062 - i * 0.004, 0.014, 6, 14), ropeMat);
      coil.rotation.x = Math.PI / 2.15;
      coil.position.set(i % 2 ? 0.008 : -0.006, -0.08 - i * 0.045, 0.08);
      group.add(coil);
    }
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.12, 6), ropeMat);
    tail.position.set(0.04, -0.2, 0.08);
    tail.rotation.z = 0.35;
    group.add(tail);
    if (itemId === "lariat-rope") {
      const honda = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.008, 6, 10), ropeMat);
      honda.position.set(-0.03, -0.24, 0.09);
      group.add(honda);
    }
    return group;
  }

  function hangingAccent(itemId) {
    const group = new THREE.Group();
    group.add(bridleHook());
    if (itemId === "treat-ball") group.add(hangingTreatBall());
    else if (itemId === "lariat-rope" || itemId === "lead-rope") group.add(hangingRope(itemId));
    else group.add(hangingHalter(itemId));
    return group;
  }

  function hangSlots(location, doorStyle) {
    if (location !== "barn") {
      return [
        { x: -0.62, y: 1.92, z: 0.26 },
        { x: 0.62, y: 1.7, z: 0.26 },
        { x: -0.62, y: 1.4, z: 0.26 },
        { x: 0.62, y: 1.28, z: 0.26 },
        { x: -0.78, y: 1.62, z: 0.26 },
        { x: 0.78, y: 1.5, z: 0.26 },
      ];
    }
    const belowY = doorStyle === "weathered-barnwood" ? 1.36 : 1.34;
    return [
      { x: -0.52, y: 2.12, z: 0.18 },
      { x: 0.52, y: 1.86, z: 0.18 },
      { x: -0.24, y: belowY, z: 0.18 },
      { x: 0.24, y: belowY, z: 0.18 },
      { x: -0.52, y: 1.58, z: 0.18 },
      { x: 0.52, y: 1.46, z: 0.18 },
    ];
  }

  // Barn stall nameplates sit right below the horizontal mid rail (the break between the upper
  // grille / opening and the lower wood door): rail bottom is 1.205 and the brass rim is 0.34 tall,
  // so the rim top lands at 1.19, just under the rail, on every barn door style.
  const BARN_PLATE_Y = 1.02;

  // Ribbons hang in a tidy row directly underneath the brass nameplate (rosette at top, tails down),
  // on barn stall doors and on outdoor paddock / pasture posts alike.
  function nameplateBottom(memorial) {
    if (memorial.location !== "barn") return { bottom: 0.86 - 0.13, z: 0.215, width: 0.9 };
    const plateY = BARN_PLATE_Y;
    return { bottom: plateY - 0.17, z: 0.15, width: 0.98 };
  }

  function addNameplateRibbons(parent, memorial, ribbons) {
    if (!ribbons.length) return;
    const { bottom, z, width } = nameplateBottom(memorial);
    const shown = ribbons.slice(0, 8);
    const perRow = Math.min(4, shown.length);
    const spacing = Math.min(0.25, (width - 0.06) / Math.max(1, perRow));
    const scale = Math.min(1.35, spacing / 0.17);
    shown.forEach((gift, index) => {
      const row = Math.floor(index / perRow);
      const col = index % perRow;
      const count = Math.min(perRow, shown.length - row * perRow);
      const ribbon = showRibbon(gift.itemId, scale);
      ribbon.position.set((col - (count - 1) / 2) * spacing, bottom - 0.02 - row * 0.3 * scale, z + row * 0.012);
      ribbon.userData.ribbon = gift.itemId;
      parent.add(ribbon);
    });
  }

  // Size multipliers for the gifts placed on the floor in front of stalls / paddock posts.
  const FLOOR_GIFT_SCALE = 1.6;
  const PLUSH_GIFT_SCALE = 1.45;
  const OFFERING_SCALE = 1.6;

  function addShopAccents(parent, memorial, offerings = []) {
    // Frame upgrades change the portrait frame itself; they are not placed as stall accents.
    const gifts = [...(memorial.gifts || [])].filter((gift) => !frameItem(gift.itemId) && !memoryVideoItem(gift.itemId)).sort((a, b) =>
      String(a.createdAt || "").localeCompare(String(b.createdAt || ""))
    );
    const hanging = gifts.filter((gift) => isHangingItem(gift.itemId));
    const ribbons = gifts.filter((gift) => isRibbonItem(gift.itemId));
    const floor = gifts.filter((gift) => !isHangingItem(gift.itemId) && !plushItem(gift.itemId) && !isRibbonItem(gift.itemId)).slice(0, 8);
    const plushies = gifts.filter((gift) => plushItem(gift.itemId)).slice(0, 6);
    const slots = hangSlots(memorial.location, memorial.doorStyle);
    addNameplateRibbons(parent, memorial, ribbons);
    hanging.slice(0, slots.length).forEach((gift, index) => {
      const accent = hangingAccent(gift.itemId);
      const slot = slots[index];
      accent.position.set(slot.x, slot.y, slot.z);
      parent.add(accent);
    });

    // Floor gifts are enlarged and arranged in tidy, centered rows on the apron in front of the
    // stall door (or paddock / pasture post), with tribute carrots, apples and flowers alongside.
    const box = new THREE.Box3();
    // Measure in the memorial's own frame (offerings are already parented to the rotated memorial group).
    const measure = (obj, scale) => {
      obj.scale.setScalar(scale);
      const holder = obj.parent;
      if (holder) holder.remove(obj);
      obj.position.set(0, 0, 0);
      obj.rotation.set(0, 0, 0);
      obj.updateMatrixWorld(true);
      box.setFromObject(obj);
      if (holder) holder.add(obj);
      return {
        w: Math.max(0.08, box.max.x - box.min.x),
        d: Math.max(0.08, box.max.z - box.min.z),
        cx: (box.max.x + box.min.x) / 2,
        cz: (box.max.z + box.min.z) / 2,
      };
    };
    const gap = 0.07;
    const maxRowWidth = window.innerWidth < 721 ? 1.45 : 2.3;
    const pieces = [];
    const plushPieces = [];
    floor.forEach((gift) => {
      const accent = shopAccent(gift.itemId);
      const size = measure(accent, FLOOR_GIFT_SCALE);
      accent.add(giftShadowDisc(Math.max(size.w, size.d) * 0.42 / FLOOR_GIFT_SCALE));
      pieces.push({ obj: accent, ...size });
    });
    offerings.forEach((mesh) => {
      pieces.push({ obj: mesh, ...measure(mesh, OFFERING_SCALE) });
    });
    plushies.forEach((gift) => {
      const plush = plushHorse(gift.itemId);
      const size = measure(plush, 1.15 * PLUSH_GIFT_SCALE);
      plush.add(giftShadowDisc(Math.max(size.w, size.d) * 0.45 / (1.15 * PLUSH_GIFT_SCALE)));
      plushPieces.push({ obj: plush, ...size, plush: true });
    });

    // Greedy rows: fill left to right, wrap when the row would grow wider than the stall front.
    const rows = [];
    let row = [];
    let rowW = 0;
    pieces.forEach((piece) => {
      const add = piece.w + (row.length ? gap : 0);
      if (row.length && rowW + add > maxRowWidth) {
        rows.push(row);
        row = [];
        rowW = 0;
      }
      rowW += piece.w + (row.length ? gap : 0);
      row.push(piece);
    });
    if (row.length) rows.push(row);

    // Offerings measured before their grounding shadows were attached.
    offerings.forEach((mesh) => mesh.userData.addShadow?.(mesh.userData.shadowRadius));

    // Plush horses sit in centered rows of up to three in front of the keepsakes and offerings,
    // so the smaller gifts stay visible against the door instead of hidden behind the plushies.
    for (let i = 0; i < plushPieces.length; i += 3) {
      rows.push(plushPieces.slice(i, i + 3));
    }


    // Start just in front of the door / post; plush rows sit a little further out so their
    // taller heads do not hide the ribbons hanging under the nameplate.
    let z = 0.2;
    rows.forEach((r) => {
      const depth = Math.max(...r.map((p) => p.d));
      const total = r.reduce((sum, p) => sum + p.w, 0) + gap * (r.length - 1);
      let x = -total / 2;
      const zc = z + depth / 2;
      r.forEach((p) => {
        p.obj.position.set(x + p.w / 2 - p.cx, p.plush ? 0 : 0.012, zc - p.cz);
        if (p.plush) p.obj.rotation.y = -p.obj.position.x * 0.35;
        parent.add(p.obj);
        x += p.w + gap;
      });
      z = zc + depth / 2 + 0.09;
    });
  }

  // Stall number plaque: on barn stalls it sits on the upper-left corner of the stall front,
  // above and beside the portrait, well clear of the nameplate, its ribbons, floor gifts and
  // any sticker near the nameplate. On paddock / pasture posts it caps the top of the post.

  // Optional country flag: a small brass-framed badge to the right of the nameplate, vertically
  // centred on it. Barn: the nameplate rim ends at x = 0.49 and the stall front at 0.83, so a
  // 0.27-wide badge centred at x = 0.665 sits in the gap. Paddock / pasture: the plaque frame ends
  // near x = 0.56, so the badge sits just outside it, clear of the nameplate and ribbons.
  function addCountryFlag(group, memorial, location) {
    const code = String(memorial?.countryCode || "").toUpperCase();
    if (!isCountryCode(code)) return;
    const barn = location === "barn";
    const w = barn ? 0.27 : 0.25;
    const h = w * 0.7;
    const badge = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({
        map: countryFlagTexture(code),
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      })
    );
    if (barn) badge.position.set(0.49 + 0.035 + w / 2, BARN_PLATE_Y, 0.135);
    else badge.position.set(0.45 + 0.03 + w / 2 + 0.1, 0.86, 0.245);
    badge.renderOrder = 2;
    badge.userData.countryFlag = code;
    group.add(badge);
  }

  function addStallNumberPlaque(group, memorial, location) {
    if (memorial.stallNumber == null) return;
    const barn = location === "barn";
    const size = barn ? 0.27 : 0.26;
    const plaque = new THREE.Group();
    const back = new THREE.Mesh(new THREE.BoxGeometry(size + 0.03, size + 0.03, 0.025), brassMat);
    plaque.add(back);
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size),
      new THREE.MeshBasicMaterial({ map: stallNumberTexture(memorial), toneMapped: false })
    );
    face.position.z = 0.014;
    plaque.add(face);
    if (barn) plaque.position.set(0, 2.62, 0.15);
    else plaque.position.set(0, 2.36, 0.2);
    plaque.userData.stallNumber = memorial.stallNumber;
    group.add(plaque);
  }

  // Free Heart Horse sticker. Barn: on the stall door's upper-left, over the top-left corner of
  // the portrait frame (clear of the lantern on the right, the brass nameplate, the ribbons under
  // it and the floor gifts) where it stays fully on screen on phones for stalls on either side of
  // the aisle. Paddock / pasture: on the top-left corner of the portrait plaque frame, opposite
  // the lantern.
  function addHeartSticker(group, memorial) {
    if (!(memorial && (memorial.isHeartHorse === true || memorial.isHeartHorse === 1))) return;
    const barn = memorial.location === "barn";
    const side = 0.22;
    const sticker = new THREE.Mesh(
      new THREE.PlaneGeometry(side, side),
      new THREE.MeshBasicMaterial({
        map: heartStickerCanvasTexture(),
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      })
    );
    if (barn) {
      sticker.position.set(-0.33, 2.25, 0.2);
      sticker.rotation.z = 0.16;
    } else {
      sticker.position.set(-0.43, 2.07, 0.262);
      sticker.rotation.z = 0.16;
    }
    sticker.renderOrder = 3;
    sticker.userData.heartSticker = true;
    group.add(sticker);
  }

  function addGrilleBars(group, y, height, skipCenter) {
    for (let i = -5; i <= 5; i += 1) {
      if (skipCenter && Math.abs(i) <= 1) continue;
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, height, 6), ironMat);
      bar.position.set(i * 0.145, y, 0.07);
      group.add(bar);
    }
  }

  function addSlidingTrack(group) {
    const track = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.05, 0.07), ironMat);
    track.position.set(0, 2.72, 0.1);
    group.add(track);
    for (const x of [-0.62, 0.62]) {
      const hanger = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.05), ironMat);
      hanger.position.set(x, 2.62, 0.1);
      group.add(hanger);
      const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 10), ironMat);
      roller.rotation.z = Math.PI / 2;
      roller.position.set(x, 2.74, 0.12);
      group.add(roller);
    }
  }

  function buildStallFront(styleId, memorial, slotIndex) {
    const style = DOOR_STYLES[styleId] || DOOR_STYLES["classic-oak"];
    const group = new THREE.Group();
    const woodMat = new THREE.MeshStandardMaterial({ color: style.wood, roughness: 0.72 });
    const seamMat = new THREE.MeshStandardMaterial({ color: 0x6a4528, roughness: 0.8 });

    const lower = new THREE.Mesh(new THREE.BoxGeometry(1.66, 1.2, 0.08), woodMat);
    lower.position.set(0, 0.62, 0);
    lower.castShadow = true;
    group.add(lower);

    for (const x of [-0.78, -0.52, -0.26, 0, 0.26, 0.52, 0.78]) {
      const seam = new THREE.Mesh(new THREE.BoxGeometry(0.014, 1.16, 0.018), seamMat);
      seam.position.set(x, 0.62, 0.05);
      group.add(seam);
    }

    const postL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.78, 0.09), ironMat);
    postL.position.set(-0.9, 1.39, 0.04);
    const postR = postL.clone();
    postR.position.x = 0.9;
    group.add(postL, postR);

    const midRail = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.07, 0.08), ironMat);
    midRail.position.set(0, 1.24, 0.05);
    group.add(midRail);

    if (style.kind === "arched") {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.038, 8, 22, Math.PI), ironMat);
      arch.position.set(0, 2.16, 0.05);
      group.add(arch);
      addGrilleBars(group, 1.76, 0.98, Boolean(memorial));
      for (const x of [-0.9, 0.9]) {
        const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.034, 0.08, 8), brassMat);
        neck.position.set(x, 2.82, 0.04);
        group.add(neck);
        const finial = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 12), brassMat);
        finial.position.set(x, 2.9, 0.04);
        group.add(finial);
      }
    } else if (style.kind === "uyoke") {
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.07, 0.08), ironMat);
      top.position.set(0, 2.54, 0.05);
      group.add(top);
      const yoke = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.036, 8, 20, Math.PI), ironMat);
      yoke.rotation.z = Math.PI;
      yoke.position.set(0, 2.08, 0.08);
      group.add(yoke);
      const yokeDropL = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.36, 0.045), ironMat);
      yokeDropL.position.set(-0.4, 1.9, 0.08);
      const yokeDropR = yokeDropL.clone();
      yokeDropR.position.x = 0.4;
      group.add(yokeDropL, yokeDropR);
      addGrilleBars(group, 1.88, 1.18, true);
      addSlidingTrack(group);
    } else if (style.kind === "xbrace") {
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.07, 0.08), ironMat);
      top.position.set(0, 2.54, 0.05);
      group.add(top);
      addGrilleBars(group, 1.88, 1.18, Boolean(memorial));
      const braceA = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.08, 0.035), woodMat);
      braceA.position.set(0, 0.58, 0.055);
      braceA.rotation.z = 0.58;
      const braceB = braceA.clone();
      braceB.rotation.z = -0.58;
      const ironA = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.025, 0.02), ironMat);
      ironA.position.set(0, 0.58, 0.078);
      ironA.rotation.z = 0.58;
      const ironB = ironA.clone();
      ironB.rotation.z = -0.58;
      group.add(braceA, braceB, ironA, ironB);
      addSlidingTrack(group);
    } else {
      const upper = new THREE.Mesh(new THREE.BoxGeometry(1.66, 1.16, 0.08), woodMat);
      upper.position.set(0, 1.86, 0);
      group.add(upper);
      for (const x of [-0.52, 0, 0.52]) {
        const seam = new THREE.Mesh(new THREE.BoxGeometry(0.014, 1.1, 0.018), seamMat);
        seam.position.set(x, 1.86, 0.05);
        group.add(seam);
      }
      const split = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.06, 0.1), ironMat);
      split.position.set(0, 1.24, 0.05);
      group.add(split);
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.08, 0.08), ironMat);
      top.position.set(0, 2.48, 0.05);
      group.add(top);
      for (const y of [0.42, 0.92, 1.62, 2.12]) {
        const hinge = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.03), ironMat);
        hinge.position.set(-0.78, y, 0.07);
        group.add(hinge);
      }
    }

    if (memorial) {
      const pictureFrame = portraitFrame(memorial, 0.8, 0.96, 0.06, 0.045);
      pictureFrame.position.set(0, 1.86, 0.085);
      group.add(pictureFrame);

      const photo = new THREE.Mesh(
        new THREE.PlaneGeometry(0.68, 0.84),
        new THREE.MeshBasicMaterial({ color: 0xe8d7bf, toneMapped: false })
      );
      photo.position.set(0, 1.86, 0.15);
      group.add(photo);
      textureFor(memorial).then((texture) => {
        photo.material.map = texture;
        photo.material.needsUpdate = true;
      });

      const plateY = BARN_PLATE_Y;
      const plate = new THREE.Mesh(
        new THREE.PlaneGeometry(0.92, 0.28),
        new THREE.MeshBasicMaterial({ map: nameplateTexture(memorial), toneMapped: false })
      );
      plate.position.set(0, plateY, 0.12);
      group.add(plate);
      const plateRim = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.34, 0.025), brassMat);
      plateRim.position.set(0, plateY, 0.1);
      group.add(plateRim);

      addLantern(group, 0.62, 2.15, 0.16, memorial.goldenGlow || (memorial.tributes?.lantern || 0) > 0);
      addHeartSticker(group, memorial);
      addShopAccents(group, memorial, addOfferings(group, memorial));
      addStallNumberPlaque(group, memorial, "barn");
      addCountryFlag(group, memorial, "barn");

      const hit = new THREE.Mesh(
        new THREE.BoxGeometry(1.8, 2.7, 0.5),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hit.position.set(0, 1.35, 0.1);
      hit.userData = { memorialId: memorial.id };
      group.add(hit);
      clickables.push(hit);
    } else {
      const hit = new THREE.Mesh(
        new THREE.BoxGeometry(1.8, 2.7, 0.45),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hit.position.set(0, 1.35, 0.1);
      hit.userData = { empty: { location: "barn", slotIndex } };
      group.add(hit);
      clickables.push(hit);
    }
    return group;
  }

  function makeBarnMemorial(memorial) {
    const pose = slotPose("barn", memorial.slotIndex);
    const group = buildStallFront(memorial.doorStyle, memorial, memorial.slotIndex);
    group.position.set(pose.x, 0, pose.z);
    group.rotation.y = pose.yaw;
    return group;
  }

  function makeEmptyBarn(slotIndex) {
    const pose = slotPose("barn", slotIndex);
    const emptyStyles = ["classic-oak", "white-trim", "weathered-barnwood", "dark-walnut"];
    const group = buildStallFront(emptyStyles[slotIndex % 4], null, slotIndex);
    group.position.set(pose.x, 0, pose.z);
    group.rotation.y = pose.yaw;
    return group;
  }

  function makePaddockMemorial(memorial, slotIndex, occupied, location = "paddock") {
    const pose = slotPose(location, slotIndex);
    const group = new THREE.Group();
    group.position.set(pose.x, 0, pose.z);
    group.rotation.y = pose.yaw;

    const post = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 2.05, 0.2),
      new THREE.MeshStandardMaterial({ color: 0x6a4528, roughness: 0.88 })
    );
    post.position.set(0, 1.02, 0);
    post.castShadow = true;
    group.add(post);

    if (occupied) {
      const plaque = portraitFrame(memorial, 1.05, 1.48, 0.1, 0.07);
      plaque.position.set(0, 1.42, 0.14);
      group.add(plaque);

      const photo = new THREE.Mesh(
        new THREE.PlaneGeometry(0.82, 1.02),
        new THREE.MeshBasicMaterial({ color: 0xe8d7bf, toneMapped: false })
      );
      photo.position.set(0, 1.52, 0.235);
      group.add(photo);
      textureFor(memorial).then((texture) => {
        photo.material.map = texture;
        photo.material.needsUpdate = true;
      });

      const plate = new THREE.Mesh(
        new THREE.PlaneGeometry(0.9, 0.26),
        new THREE.MeshBasicMaterial({ map: nameplateTexture(memorial), toneMapped: false })
      );
      plate.position.set(0, 0.86, 0.19);
      group.add(plate);
      addLantern(group, 0.42, 2.05, 0.18, memorial.goldenGlow || (memorial.tributes?.lantern || 0) > 0);
      addHeartSticker(group, memorial);
      addShopAccents(group, memorial, addOfferings(group, memorial));
      addStallNumberPlaque(group, memorial, location);
      addCountryFlag(group, memorial, location);

      const hit = new THREE.Mesh(
        new THREE.BoxGeometry(1.2, 2.0, 0.55),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hit.position.set(0, 1.2, 0.16);
      hit.userData = { memorialId: memorial.id };
      group.add(hit);
      clickables.push(hit);
    } else {
      const hit = new THREE.Mesh(
        new THREE.BoxGeometry(0.7, 1.6, 0.45),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hit.position.set(0, 1.0, 0.1);
      hit.userData = { empty: { location, slotIndex } };
      group.add(hit);
      clickables.push(hit);
    }
    return group;
  }

  function rebuildMemorials(next) {
    const list = Array.isArray(next) ? next : [];
    memorials = list;
    clickables.length = 0;
    lanterns.length = 0;
    while (memorialRoot.children.length) {
      const child = memorialRoot.children.pop();
      child.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
      });
    }
    const barnUsed = new Map(list.filter((m) => m.location === "barn").map((m) => [m.slotIndex, m]));
    const paddockUsed = new Map(list.filter((m) => m.location === "paddock").map((m) => [m.slotIndex, m]));
    const pastureUsed = new Map(list.filter((m) => m.location === "pasture").map((m) => [m.slotIndex, m]));
    for (let i = 0; i < 16; i += 1) {
      const memorial = barnUsed.get(i);
      const barnMemorial = memorial ? makeBarnMemorial(memorial) : makeEmptyBarn(i);
      barnMemorial.traverse((obj) => obj.layers.set(1));
      memorialRoot.add(barnMemorial);
    }
    for (let i = 0; i < 12; i += 1) {
      memorialRoot.add(makePaddockMemorial(paddockUsed.get(i), i, Boolean(paddockUsed.get(i))));
    }
    // Pasture posts appear once a horse rests there, so the empty pasture stays open.
    for (let i = 0; i < PASTURE_SPOTS.length; i += 1) {
      if (pastureUsed.get(i)) memorialRoot.add(makePaddockMemorial(pastureUsed.get(i), i, true, "pasture"));
    }
  }

  const raycaster = new THREE.Raycaster();
  // Barn stalls live on the indoor layer (1); test every layer so aisle portraits are tappable.
  raycaster.layers.enableAll();
  const ndc = new THREE.Vector2();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  function pick(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(clickables, false);
    if (hits[0]) return hits[0].object.userData;
    const point = new THREE.Vector3();
    if (raycaster.ray.intersectPlane(ground, point)) {
      return { walk: point };
    }
    return null;
  }

  function onPointerDown(event) {
    pointer.down = true;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    pointer.startX = event.clientX;
    pointer.startY = event.clientY;
    pointer.moved = 0;
    pointer.maxDist = 0;
    pointer.type = event.pointerType || "mouse";
    pointer.id = event.pointerId;
    canvas.setPointerCapture?.(event.pointerId);
  }

  function onPointerMove(event) {
    if (!pointer.down || (pointer.id != null && event.pointerId !== pointer.id)) return;
    const dx = event.clientX - pointer.x;
    const dy = event.clientY - pointer.y;
    pointer.moved += Math.hypot(dx, dy);
    pointer.maxDist = Math.max(pointer.maxDist, Math.hypot(event.clientX - pointer.startX, event.clientY - pointer.startY));
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    if (pointer.maxDist > TAP_SLOP) {
      yaw -= dx * 0.005;
      pitch -= dy * 0.004;
      pitch = THREE.MathUtils.clamp(pitch, -1.05, 0.85);
      applyLook();
      walkTarget = null;
    }
  }

  function onPointerUp(event, cancelled = false) {
    if (!pointer.down) return;
    pointer.down = false;
    if (pointer.id != null && event.pointerId != null && event.pointerId !== pointer.id) return;
    const endDist = Math.hypot(event.clientX - pointer.startX, event.clientY - pointer.startY);
    if (Math.max(pointer.maxDist, endDist) > TAP_SLOP) return;
    // Use where the finger first landed; a small wobble on release should not move the target.
    const hit = pick(pointer.startX, pointer.startY);
    if (cancelled && (!hit || hit.walk)) return;
    if (!hit) return;
    if (hit.memorialId) {
      hooks.onSelectMemorial?.(hit.memorialId);
      return;
    }
    if (hit.empty) {
      hooks.onSelectEmpty?.(hit.empty);
      return;
    }
    if (hit.walk) {
      walkTarget = hit.walk.clone();
      jumping = null;
    }
  }

  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", (event) => onPointerUp(event, true));

  window.addEventListener("keydown", (event) => {
    if (event.target && ["INPUT", "TEXTAREA", "SELECT"].includes(event.target.tagName)) return;
    keys.add(event.key.toLowerCase());
  });
  window.addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()));

  function viewSpot(place) {
    const narrow = window.innerWidth < 721;
    const spots = {
      barn: narrow
        ? { x: 0.12, z: 3.55, yaw: Math.PI + 0.78, pitch: 0.05 }
        : { x: 0, z: 3.9, yaw: Math.PI, pitch: 0.06 },
      gate: { x: 0, z: 29.4, yaw: Math.PI, pitch: -0.03 },
      pasture: narrow
        ? { x: -0.4, z: 35.4, yaw: Math.PI + 0.72, pitch: -0.02 }
        : { x: 0, z: 33.1, yaw: Math.PI, pitch: -0.03 },
    };
    return spots[place] || spots.barn;
  }

  function jumpTo(place) {
    const spot = viewSpot(place);
    jumping = { ...spot };
    walkTarget = null;
    currentPlace = place;
    camera.position.set(spot.x, EYE, spot.z);
    yaw = spot.yaw;
    pitch = spot.pitch;
    applyLook();
    jumping = null;
    hooks.onPlace?.(place);
  }

  function focusMemorial(id) {
    const memorial = memorials.find((item) => item.id === id);
    if (!memorial) return;
    const pose = slotPose(memorial.location, memorial.slotIndex);
    const narrow = window.innerWidth < 721;
    const standX = narrow ? pose.standX * 0.42 : pose.standX;
    const lookYaw = Math.atan2(pose.lookX - standX, pose.lookZ - pose.standZ) + Math.PI;
    camera.position.set(standX, EYE, pose.standZ);
    yaw = lookYaw;
    pitch = 0.04;
    applyLook();
    jumping = null;
    walkTarget = null;
    clampWalk(camera.position);
  }

  function nudge(dir) {
    const forward = new THREE.Vector3(Math.sin(yaw + Math.PI), 0, Math.cos(yaw + Math.PI));
    const right = new THREE.Vector3(forward.z, 0, -forward.x);
    const step = 1.15;
    const next = camera.position.clone();
    if (dir === "forward") next.addScaledVector(forward, step);
    if (dir === "back") next.addScaledVector(forward, -step);
    if (dir === "left") next.addScaledVector(right, -step);
    if (dir === "right") next.addScaledVector(right, step);
    clampWalk(next);
    walkTarget = next;
    jumping = null;
  }

  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.fov = w < 721 ? 78 : 68;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }
  window.addEventListener("resize", resize);
  resize();
  const start = viewSpot("barn");
  camera.position.set(start.x, EYE, start.z);
  yaw = start.yaw;
  pitch = start.pitch;
  applyLook();


  // ---- Real live visitors: tasteful 3D equestrian avatars for other people on the site right now ----
  const visitorRoot = new THREE.Group();
  visitorRoot.name = "live-visitors";
  scene.add(visitorRoot);
  const liveVisitors = new Map();

  // Six muted, high-end barn outfit palettes.
  const VISITOR_STYLES = [
    { top: 0x26324f, topKind: "jacket", legs: 0xd9cfb8, boot: 0x2a1d15, skin: 0xe8bfa0, hair: 0x3b2a20, head: "cap", cap: 0x1d2336 },
    { top: 0x2f4a36, topKind: "vest", shirt: 0xe9e1cf, legs: 0xcfc3a8, boot: 0x3a261a, skin: 0xc9956f, hair: 0x1f1712, head: "hair" },
    { top: 0x6b2a33, topKind: "sweater", legs: 0x3d4a60, boot: 0x2c2018, skin: 0xf0cdb2, hair: 0x8a6a45, head: "hair" },
    { top: 0xb08a5a, topKind: "coat", legs: 0x4a4038, boot: 0x33241a, skin: 0x8d5e3f, hair: 0x241a14, head: "cap", cap: 0x5a4632 },
    { top: 0x3a3a3d, topKind: "jacket", legs: 0xd6ccb4, boot: 0x1f1713, skin: 0xd8a882, hair: 0x5a5a5c, head: "hair" },
    { top: 0x5d3a55, topKind: "sweater", legs: 0x35405a, boot: 0x2e2119, skin: 0xb9825f, hair: 0x2b1d16, head: "cap", cap: 0x4a2e44 },
  ];

  let shadowDiscTexture = null;
  function visitorShadowTexture() {
    if (shadowDiscTexture) return shadowDiscTexture;
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const ctx = c.getContext("2d");
    const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    g.addColorStop(0, "rgba(20, 12, 6, 0.42)");
    g.addColorStop(0.55, "rgba(20, 12, 6, 0.2)");
    g.addColorStop(1, "rgba(20, 12, 6, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    shadowDiscTexture = new THREE.CanvasTexture(c);
    shadowDiscTexture.colorSpace = THREE.SRGBColorSpace;
    return shadowDiscTexture;
  }

  function buildVisitorAvatar(styleIndex) {
    const s = VISITOR_STYLES[((styleIndex % VISITOR_STYLES.length) + VISITOR_STYLES.length) % VISITOR_STYLES.length];
    const cloth = (color, roughness = 0.82) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 });
    const topMat = cloth(s.top, s.topKind === "sweater" ? 0.95 : 0.78);
    const shirtMat = cloth(s.shirt ?? 0xe6dcc8, 0.9);
    const legMat = cloth(s.legs, 0.9);
    const bootMat = leatherMat(s.boot, { roughness: 0.42 });
    const skinMat = cloth(s.skin, 0.7);
    const hairMat = cloth(s.hair, 0.85);
    const cast = renderer.shadowMap.enabled;

    const root = new THREE.Group();
    const body = new THREE.Group();
    root.add(body);

    const mesh = (geo, m, x, y, z) => {
      const o = new THREE.Mesh(geo, m);
      o.position.set(x, y, z);
      o.castShadow = cast;
      return o;
    };

    // Legs with riding boots; pivot at the hip.
    const legs = [];
    for (const side of [-1, 1]) {
      const leg = new THREE.Group();
      leg.position.set(side * 0.1, 0.9, 0);
      const thigh = mesh(new THREE.CapsuleGeometry(0.078, 0.36, 4, 12), legMat, 0, -0.25, 0);
      leg.add(thigh);
      const boot = mesh(new THREE.CylinderGeometry(0.072, 0.064, 0.4, 14), bootMat, 0, -0.66, 0);
      leg.add(boot);
      const foot = mesh(new THREE.BoxGeometry(0.11, 0.07, 0.25), bootMat, 0, -0.865, 0.055);
      foot.geometry.translate(0, 0, 0);
      leg.add(foot);
      body.add(leg);
      legs.push(leg);
    }

    // Hips / seat of the breeches.
    body.add(mesh(new THREE.CylinderGeometry(0.17, 0.185, 0.16, 16), legMat, 0, 0.9, 0));

    // Torso.
    const torso = mesh(new THREE.CapsuleGeometry(0.17, 0.3, 6, 16), topMat, 0, 1.2, 0);
    torso.scale.set(1.08, 1, 0.78);
    body.add(torso);
    if (s.topKind === "vest") {
      // Quilted vest over a light shirt: shirt shows at the collar and sleeves.
      const collar = mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.08, 12), shirtMat, 0, 1.46, 0);
      body.add(collar);
    } else {
      const collar = mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.06, 12), topMat, 0, 1.455, 0);
      body.add(collar);
    }
    if (s.topKind === "coat") {
      const hem = mesh(new THREE.CylinderGeometry(0.2, 0.225, 0.2, 16), topMat, 0, 0.98, 0);
      hem.scale.set(1.05, 1, 0.8);
      body.add(hem);
    }
    if (s.topKind === "jacket") {
      // Small brass buttons down the front.
      const btn = new THREE.MeshStandardMaterial({ color: 0xc9a45c, roughness: 0.35, metalness: 0.6 });
      for (const y of [1.3, 1.18, 1.06]) body.add(mesh(new THREE.SphereGeometry(0.012, 8, 8), btn, 0, y, 0.132));
    }

    // Arms; pivot at the shoulder.
    const arms = [];
    for (const side of [-1, 1]) {
      const arm = new THREE.Group();
      arm.position.set(side * 0.225, 1.4, 0);
      const sleeveMat = s.topKind === "vest" ? shirtMat : topMat;
      const upper = mesh(new THREE.CapsuleGeometry(0.052, 0.4, 4, 10), sleeveMat, 0, -0.26, 0);
      arm.add(upper);
      const hand = mesh(new THREE.SphereGeometry(0.048, 10, 10), skinMat, 0, -0.52, 0);
      arm.add(hand);
      arm.rotation.z = side * 0.06;
      body.add(arm);
      arms.push(arm);
    }

    // Neck and head.
    body.add(mesh(new THREE.CylinderGeometry(0.05, 0.058, 0.08, 10), skinMat, 0, 1.49, 0));
    const head = mesh(new THREE.SphereGeometry(0.112, 18, 16), skinMat, 0, 1.6, 0);
    head.scale.set(0.94, 1.08, 0.98);
    body.add(head);
    const hair = mesh(new THREE.SphereGeometry(0.118, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat, 0, 1.612, -0.008);
    hair.scale.set(0.96, 1.08, 1.0);
    body.add(hair);
    if (s.head === "cap") {
      const capMat = cloth(s.cap, 0.6);
      const crown = mesh(new THREE.SphereGeometry(0.122, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), capMat, 0, 1.635, 0);
      crown.scale.set(0.98, 0.8, 1.02);
      body.add(crown);
      const brim = mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.014, 16, 1, false, -Math.PI / 2, Math.PI), capMat, 0, 1.638, 0.075);
      brim.scale.set(1.05, 1, 1.25);
      body.add(brim);
    } else {
      // Hair gathered low at the back.
      const bun = mesh(new THREE.SphereGeometry(0.06, 12, 10), hairMat, 0, 1.56, -0.1);
      body.add(bun);
    }

    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.42, 28),
      new THREE.MeshBasicMaterial({ map: visitorShadowTexture(), transparent: true, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.012;
    shadow.renderOrder = 1;
    root.add(shadow);

    return { root, body, legs, arms };
  }

  function shortestAngle(from, to) {
    let d = (to - from) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  function setLiveVisitors(list) {
    const seen = new Set();
    for (const v of Array.isArray(list) ? list : []) {
      if (!v || typeof v.id !== "string") continue;
      const x = Number(v.x);
      const z = Number(v.z);
      if (!Number.isFinite(x) || !Number.isFinite(z)) continue;
      seen.add(v.id);
      let entry = liveVisitors.get(v.id);
      if (!entry) {
        const avatar = buildVisitorAvatar(Number(v.style) || 0);
        avatar.root.position.set(x, 0, z);
        avatar.root.rotation.y = (Number(v.yaw) || 0) + Math.PI;
        visitorRoot.add(avatar.root);
        entry = {
          ...avatar,
          x,
          z,
          tx: x,
          tz: z,
          yaw: (Number(v.yaw) || 0) + Math.PI,
          tyaw: (Number(v.yaw) || 0) + Math.PI,
          phase: Math.random() * Math.PI * 2,
          walk: 0,
          born: performance.now(),
        };
        avatar.root.scale.setScalar(0.001);
        liveVisitors.set(v.id, entry);
      }
      // Big jumps (e.g. the visitor used a quick-place button) snap instead of gliding across the grounds.
      if (Math.hypot(x - entry.tx, z - entry.tz) > 9) {
        entry.x = x;
        entry.z = z;
      }
      entry.tx = x;
      entry.tz = z;
      if (Number.isFinite(Number(v.yaw))) entry.tyaw = Number(v.yaw) + Math.PI;
    }
    for (const [id, entry] of liveVisitors) {
      if (seen.has(id)) continue;
      entry.leaving = true;
      entry.leftAt = entry.leftAt ?? performance.now();
    }
  }

  function updateLiveVisitors(dt, t) {
    for (const [id, e] of liveVisitors) {
      const px = e.x;
      const pz = e.z;
      e.x = THREE.MathUtils.damp(e.x, e.tx, 3.2, dt);
      e.z = THREE.MathUtils.damp(e.z, e.tz, 3.2, dt);
      e.yaw += shortestAngle(e.yaw, e.tyaw) * (1 - Math.exp(-4.5 * dt));
      const speed = dt > 0 ? Math.hypot(e.x - px, e.z - pz) / dt : 0;
      const targetWalk = speed > 0.18 ? Math.min(1, speed / 1.6) : 0;
      e.walk = THREE.MathUtils.damp(e.walk, targetWalk, 5, dt);
      e.phase += dt * (3.2 + e.walk * 4.2);

      // Fade/scale in gently on arrival, out when they leave.
      const age = (performance.now() - e.born) / 600;
      let scale = Math.min(1, Math.max(0.001, age));
      if (e.leaving) {
        e.fade = 1 - (performance.now() - e.leftAt) / 450;
        if (e.fade <= 0) {
          visitorRoot.remove(e.root);
          e.root.traverse((o) => {
            if (o.isMesh) {
              o.geometry.dispose();
              if (o.material.map !== shadowDiscTexture) o.material.dispose();
              else o.material.dispose();
            }
          });
          liveVisitors.delete(id);
          continue;
        }
        scale *= Math.max(0.001, e.fade);
      }
      e.root.scale.setScalar(scale);

      const swing = Math.sin(e.phase) * 0.42 * e.walk;
      e.legs[0].rotation.x = swing;
      e.legs[1].rotation.x = -swing;
      e.arms[0].rotation.x = -swing * 0.7;
      e.arms[1].rotation.x = swing * 0.7;
      const bob = Math.abs(Math.sin(e.phase)) * 0.025 * e.walk + Math.sin(t * 1.3 + e.phase) * 0.004 * (1 - e.walk);
      e.body.position.y = bob;

      e.root.position.set(e.x, 0, e.z);
      e.root.rotation.y = e.yaw;
      // Someone standing in the viewer's own spot (e.g. both just arrived at the entrance) would fill
      // the camera with the inside of their head, so fade them out until they are a little apart.
      const gap = Math.hypot(e.x - camera.position.x, e.z - camera.position.z);
      e.root.visible = gap > 0.6;
      // Never draw someone standing right inside the viewer's own spot.
      e.root.visible = true;
    }
  }

  function liveVisitorCount() {
    let n = 0;
    for (const e of liveVisitors.values()) if (!e.leaving) n += 1;
    return n;
  }


  function tick() {
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    lanterns.forEach((lamp, i) => {
      lamp.material.emissiveIntensity = 0.75 + Math.sin(t * 3 + i) * 0.18;
    });

    if (jumping) {
      camera.position.x = THREE.MathUtils.damp(camera.position.x, jumping.x, 4.2, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, jumping.z, 4.2, dt);
      yaw = THREE.MathUtils.damp(yaw, jumping.yaw, 4.2, dt);
      pitch = THREE.MathUtils.damp(pitch, jumping.pitch, 4.2, dt);
      applyLook();
      if (
        Math.hypot(camera.position.x - jumping.x, camera.position.z - jumping.z) < 0.05 &&
        Math.abs(yaw - jumping.yaw) < 0.02
      ) {
        jumping = null;
      }
    } else {
      const forward = new THREE.Vector3(Math.sin(yaw + Math.PI), 0, Math.cos(yaw + Math.PI));
      const right = new THREE.Vector3(forward.z, 0, -forward.x);
      const move = new THREE.Vector3();
      if (keys.has("w") || keys.has("arrowup")) move.add(forward);
      if (keys.has("s") || keys.has("arrowdown")) move.sub(forward);
      if (keys.has("a") || keys.has("arrowleft")) move.sub(right);
      if (keys.has("d") || keys.has("arrowright")) move.add(right);
      if (move.lengthSq() > 0) {
        move.normalize().multiplyScalar(2.35 * dt);
        camera.position.add(move);
        walkTarget = null;
      } else if (walkTarget) {
        const dx = walkTarget.x - camera.position.x;
        const dz = walkTarget.z - camera.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.08) walkTarget = null;
        else {
          camera.position.x += (dx / dist) * Math.min(dist, 2.2 * dt);
          camera.position.z += (dz / dist) * Math.min(dist, 2.2 * dt);
        }
      }
      clampWalk(camera.position);
    }

    const place = placeName(camera.position.z);
    if (place !== currentPlace) {
      currentPlace = place;
      hooks.onPlace?.(place);
    }

    seasons.update(t);
    updateLiveVisitors(dt, t);
    renderer.render(scene, camera);
    requestAnimationFrame(tick);
  }
  tick();


  return {
    setMemorials: rebuildMemorials,
    jumpTo,
    focusMemorial,
    nudge,
    getPlace: () => currentPlace,
    setSeason: (season) => seasons.apply(season),
    getSeason: () => seasons.current,
    getPose: () => ({ x: camera.position.x, z: camera.position.z, yaw, area: placeName(camera.position.z) }),
    setLiveVisitors,
    getLiveVisitorCount: liveVisitorCount,
  };
}
