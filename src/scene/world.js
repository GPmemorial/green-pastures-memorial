import * as THREE from "three";
import { drawPortrait, loadImage } from "../portraits.js";
import {
  dirtTexture,
  grassTexture,
  makeStandard,
  plankFloorTexture,
  woodTexture,
} from "./textures.js";

const EYE = 1.62;
const DOOR_STYLES = {
  "classic-oak": { wood: "#8a5a32", trim: "#6a4324", metal: "#c4a46a" },
  "dark-walnut": { wood: "#3f2a22", trim: "#2a1b16", metal: "#d0b27a" },
  "weathered-barnwood": { wood: "#7d6d5c", trim: "#5b5046", metal: "#b7a48a" },
  "white-trim": { wood: "#8d6844", trim: "#f4efe6", metal: "#c4a46a" },
};

const PLACE_LABEL = {
  "classic-oak": "Classic Oak Dutch Door",
  "dark-walnut": "Dark Walnut",
  "weathered-barnwood": "Weathered Barnwood",
  "white-trim": "White-Trimmed Barn Door",
};

export function doorStyleLabel(style) {
  return PLACE_LABEL[style] || "Barn door";
}

export function slotPose(location, slotIndex) {
  if (location === "barn") {
    const side = slotIndex % 2 === 0 ? -1 : 1;
    const row = Math.floor(slotIndex / 2);
    const z = 3.3 + row * 2.85;
    const yaw = side < 0 ? 2.08 : -2.08;
    const frontX = Math.sin(yaw);
    const frontZ = Math.cos(yaw);
    return {
      x: side * 2.02,
      y: 0,
      z,
      yaw,
      standX: side * 0.55,
      standZ: z + frontZ * 1.15,
      lookX: side * 2.02,
      lookZ: z,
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

function makeTree(x, z, scale = 1) {
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16 * scale, 0.24 * scale, 2.2 * scale, 7),
    new THREE.MeshStandardMaterial({ color: 0x5a3b24, roughness: 0.9 })
  );
  trunk.position.y = 1.1 * scale;
  trunk.castShadow = true;
  tree.add(trunk);
  const greens = [0x3f6b32, 0x4d7a38, 0x355c2c];
  for (let i = 0; i < 3; i += 1) {
    const crown = new THREE.Mesh(
      new THREE.IcosahedronGeometry((1.15 - i * 0.18) * scale, 0),
      new THREE.MeshStandardMaterial({ color: greens[i], roughness: 0.92, flatShading: true })
    );
    crown.position.set((i - 1) * 0.25 * scale, (2.3 + i * 0.55) * scale, (i % 2) * 0.15);
    crown.castShadow = true;
    tree.add(crown);
  }
  tree.position.set(x, 0, z);
  return tree;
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
    antialias: window.innerWidth > 720,
    alpha: false,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth > 720 ? 1.75 : 1.4));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = window.innerWidth > 720;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xe7c49a, 42, 110);
  scene.background = new THREE.Color(0xe7c49a);

  const camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.08, 180);
  camera.rotation.order = "YXZ";

  const hemi = new THREE.HemisphereLight(0xffe6c4, 0x6a7344, 1.05);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffd2a0, 1.55);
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
  scene.add(new THREE.AmbientLight(0xffe6c8, 0.38));

  for (const z of [5, 12, 19]) {
    const lamp = new THREE.PointLight(0xffd2a0, 28, 16, 1.4);
    lamp.position.set(0, 3.5, z);
    scene.add(lamp);
  }

  const sky = new THREE.Mesh(new THREE.SphereGeometry(140, 24, 16), skyMaterial());
  scene.add(sky);

  const oak = woodTexture("#8a5a32", "#5a381c", [2, 3]);
  const darkWood = woodTexture("#4a3122", "#2a1b12", [2, 3]);
  const floorMap = plankFloorTexture();
  const grass = grassTexture();
  const dirt = dirtTexture();
  const oakMat = makeStandard(oak);
  const beamMat = makeStandard(darkWood);
  const floorMat = makeStandard(floorMap, { roughness: 0.78 });
  const grassMat = makeStandard(grass, { roughness: 0.96 });

  const barn = new THREE.Group();
  scene.add(barn);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14.6, 26.4), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0.01, 13);
  floor.receiveShadow = true;
  barn.add(floor);

  function wall(w, h, d, x, y, z, mat = oakMat) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    barn.add(mesh);
    return mesh;
  }

  wall(0.28, 4.6, 26.4, -7.35, 2.3, 13);
  wall(0.28, 4.6, 26.4, 7.35, 2.3, 13);
  wall(14.8, 4.6, 0.28, 0, 2.3, 0.05);
  wall(5.3, 4.6, 0.28, -4.7, 2.3, 26.15);
  wall(5.3, 4.6, 0.28, 4.7, 2.3, 26.15);
  wall(4.3, 1.3, 0.28, 0, 3.95, 26.15);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(15.4, 0.22, 27), beamMat);
  roof.position.set(0, 4.7, 13);
  barn.add(roof);

  const ceiling = new THREE.Mesh(
    new THREE.PlaneGeometry(14.6, 26.2),
    new THREE.MeshStandardMaterial({ color: 0x8a5a34, roughness: 0.9, side: THREE.DoubleSide })
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, 4.48, 13);
  barn.add(ceiling);

  for (let z = 2; z <= 24; z += 3.4) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(14.4, 0.18, 0.22), beamMat);
    beam.position.set(0, 4.35, z);
    barn.add(beam);
  }

  for (const side of [-1, 1]) {
    for (let i = 0; i < 8; i += 1) {
      const z = 3.3 + i * 2.85;
      wall(4.7, 3.3, 0.12, side * 4.7, 1.65, z - 1.4);
      const back = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 3.3, 2.7),
        oakMat
      );
      back.position.set(side * 7.05, 1.65, z);
      barn.add(back);
    }
    wall(4.7, 3.3, 0.12, side * 4.7, 1.65, 3.3 + 7 * 2.85 + 1.4);
  }

  for (const side of [-1, 1]) {
    for (const z of [6.5, 13.5, 20.5]) {
      const pane = new THREE.Mesh(
        new THREE.PlaneGeometry(1.3, 0.9),
        new THREE.MeshStandardMaterial({
          color: 0xffe2b0,
          emissive: 0xffc98a,
          emissiveIntensity: 0.55,
          roughness: 0.4,
        })
      );
      pane.position.set(side * 7.18, 3.35, z);
      pane.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
      barn.add(pane);
    }
  }

  const leftDoor = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.1, 1.7), beamMat);
  leftDoor.position.set(-2.15, 1.55, 26.7);
  leftDoor.rotation.y = 0.7;
  barn.add(leftDoor);
  const rightDoor = leftDoor.clone();
  rightDoor.position.x = 2.15;
  rightDoor.rotation.y = -0.7;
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

  const path = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 42), makeStandard(dirt, { roughness: 0.95 }));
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

  const treeSpots = [
    [-12, 38, 1.1], [12.5, 40, 1.2], [-13, 50, 1.3], [13, 52, 1.15],
    [-11, 60, 1.25], [12, 61, 1.05], [-20, 44, 1.4], [21, 47, 1.35],
    [-22, 58, 1.5], [20, 57, 1.45], [-8, 72, 1.6], [9, 74, 1.55],
    [0, 78, 1.8], [-15, 70, 1.4], [16, 71, 1.35],
  ];
  for (const [x, z, s] of treeSpots) pasture.add(makeTree(x, z, s));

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
  const pointer = { down: false, x: 0, y: 0, moved: 0, id: null };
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

  function addOfferings(parent, memorial) {
    const counts = memorial.tributes || {};
    const items = [];
    for (let i = 0; i < Math.min(counts.carrot || 0, 4); i += 1) items.push("carrot");
    for (let i = 0; i < Math.min(counts.apple || 0, 4); i += 1) items.push("apple");
    for (let i = 0; i < Math.min(counts.wildflower || 0, 4); i += 1) items.push("flower");
    items.forEach((kind, i) => {
      let mesh;
      if (kind === "carrot") {
        mesh = new THREE.Mesh(
          new THREE.ConeGeometry(0.035, 0.16, 6),
          new THREE.MeshStandardMaterial({ color: 0xe07a2f, roughness: 0.7 })
        );
        mesh.rotation.z = Math.PI;
      } else if (kind === "apple") {
        mesh = new THREE.Mesh(
          new THREE.SphereGeometry(0.055, 8, 8),
          new THREE.MeshStandardMaterial({ color: 0xb4332a, roughness: 0.55 })
        );
      } else {
        mesh = new THREE.Mesh(
          new THREE.SphereGeometry(0.045, 7, 7),
          new THREE.MeshStandardMaterial({ color: i % 2 ? 0xe8d36a : 0xd9e7f2, roughness: 0.6 })
        );
      }
      mesh.position.set(-0.28 + (i % 4) * 0.16, 0.08, 0.42);
      parent.add(mesh);
    });
  }

  function mat(color, extras = {}) {
    return new THREE.MeshStandardMaterial({ color, roughness: 0.72, ...extras });
  }

  function shopAccent(itemId) {
    const group = new THREE.Group();
    if (itemId === "hay-bale") {
      const bale = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.26, 0.28), mat(0xc9a24e, { roughness: 0.95 }));
      bale.position.y = 0.13;
      const bandA = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.03, 0.04), mat(0x8a6830));
      const bandB = bandA.clone();
      bandA.position.set(0, 0.16, 0.08);
      bandB.position.set(0, 0.16, -0.08);
      group.add(bale, bandA, bandB);
    } else if (itemId === "western-saddle" || itemId === "english-saddle") {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 0.22), mat(itemId === "western-saddle" ? 0x6b3d22 : 0x3f2a1c));
      seat.position.y = 0.16;
      const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.1, 8), mat(0x5a321c));
      horn.position.set(0, 0.24, itemId === "western-saddle" ? 0.08 : 0.02);
      group.add(seat, horn);
    } else if (itemId === "cowboy-hat" || itemId === "hunt-cap") {
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.02, 16), mat(itemId === "cowboy-hat" ? 0x6a4528 : 0x1f1a16));
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.1, 12), mat(itemId === "cowboy-hat" ? 0x7a5230 : 0x2a2420));
      brim.position.y = 0.04;
      crown.position.y = 0.1;
      group.add(brim, crown);
    } else if (itemId === "lariat-rope" || itemId === "rope-halter") {
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.025, 8, 16), mat(0xcbb892));
      coil.rotation.x = Math.PI / 2;
      coil.position.y = 0.04;
      group.add(coil);
    } else if (itemId === "silver-spur") {
      const spur = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.012, 8, 14), mat(0xd5dbe2, { metalness: 0.7, roughness: 0.3 }));
      spur.position.y = 0.08;
      group.add(spur);
    } else if (itemId === "leather-bridle" || itemId === "leather-halter" || itemId === "nylon-halter") {
      const loop = new THREE.Mesh(
        new THREE.TorusGeometry(0.11, 0.018, 8, 16),
        mat(itemId === "nylon-halter" ? 0x3f5d78 : 0x5a3420)
      );
      loop.position.y = 0.14;
      group.add(loop);
      if (itemId === "leather-halter") {
        const plate = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.01), mat(0xc4a46a, { metalness: 0.5 }));
        plate.position.set(0, 0.14, 0.11);
        group.add(plate);
      }
    } else if (itemId === "show-jump") {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.28, 0.04), mat(0xf4efe6));
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.03, 0.03), mat(0xc4493a));
      post.position.set(-0.1, 0.14, 0);
      const postB = post.clone();
      postB.position.x = 0.1;
      rail.position.set(0, 0.2, 0);
      group.add(post, postB, rail);
    } else if (itemId === "blue-ribbon" || itemId === "grand-champion" || itemId === "reserve-champion") {
      const color = itemId === "blue-ribbon" ? 0x2f5fad : itemId === "reserve-champion" ? 0xb33a3a : 0xd4b06a;
      const rosette = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.03, 16), mat(color));
      rosette.rotation.x = Math.PI / 2;
      rosette.position.y = 0.16;
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 0.01), mat(color));
      tail.position.set(0.03, 0.07, 0);
      group.add(rosette, tail);
      if (itemId === "grand-champion") {
        const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.035, 16), mat(0xf4efe6));
        inner.rotation.x = Math.PI / 2;
        inner.position.y = 0.16;
        group.add(inner);
      }
    } else if (itemId === "peppermint-tin" || itemId === "cookie-jar") {
      const jar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, 0.14, 12),
        mat(itemId === "peppermint-tin" ? 0xc4493a : 0xd9c4a0)
      );
      jar.position.y = 0.08;
      group.add(jar);
    } else if (itemId === "sugar-cubes") {
      for (let i = 0; i < 3; i += 1) {
        const cube = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.06), mat(0xf7f1e4));
        cube.position.set(-0.07 + i * 0.07, 0.04, 0);
        group.add(cube);
      }
    } else if (itemId === "treat-basket") {
      const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.1, 10), mat(0xa97842));
      basket.position.y = 0.06;
      const apple = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), mat(0xb4332a));
      apple.position.set(-0.03, 0.13, 0);
      const carrot = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.1, 6), mat(0xe07a2f));
      carrot.position.set(0.04, 0.14, 0.02);
      group.add(basket, apple, carrot);
    } else {
      const token = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.08), mat(0xb0894f));
      token.position.y = 0.05;
      group.add(token);
    }
    return group;
  }

  function addShopAccents(parent, memorial) {
    const gifts = (memorial.gifts || []).slice(0, 8);
    gifts.forEach((gift, index) => {
      const accent = shopAccent(gift.itemId);
      const col = index % 4;
      const row = Math.floor(index / 4);
      accent.position.set(-0.42 + col * 0.28, 0.02, 0.52 + row * 0.26);
      parent.add(accent);
    });
  }

  function makeBarnMemorial(memorial) {
    const pose = slotPose("barn", memorial.slotIndex);
    const style = DOOR_STYLES[memorial.doorStyle] || DOOR_STYLES["classic-oak"];
    const group = new THREE.Group();
    group.position.set(pose.x, 0, pose.z);
    group.rotation.y = pose.yaw;

    const doorMat = new THREE.MeshStandardMaterial({ color: style.wood, roughness: 0.82 });
    const trimMat = new THREE.MeshStandardMaterial({ color: style.trim, roughness: 0.7 });
    const lower = new THREE.Mesh(new THREE.BoxGeometry(1.52, 1.12, 0.08), doorMat);
    lower.position.set(0, 0.62, 0);
    lower.castShadow = true;
    const upper = new THREE.Mesh(new THREE.BoxGeometry(1.52, 1.12, 0.08), doorMat);
    upper.position.set(0, 1.82, 0);
    upper.castShadow = true;
    group.add(lower, upper);

    const split = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.06, 0.1), trimMat);
    split.position.set(0, 1.2, 0.02);
    group.add(split);

    const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.52, 0.1), trimMat);
    frameL.position.set(-0.82, 1.24, 0.02);
    const frameR = frameL.clone();
    frameR.position.x = 0.82;
    const frameT = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.1, 0.1), trimMat);
    frameT.position.set(0, 2.46, 0.02);
    group.add(frameL, frameR, frameT);

    if (memorial) {
      const frameColor = memorial.goldenGlow ? 0xd4b06a : 0x5a3b24;
      const pictureFrame = new THREE.Mesh(
        new THREE.BoxGeometry(0.86, 1.04, 0.05),
        new THREE.MeshStandardMaterial({
          color: frameColor,
          roughness: 0.45,
          metalness: memorial.goldenGlow ? 0.35 : 0.08,
          emissive: memorial.goldenGlow ? 0x8a6420 : 0x000000,
          emissiveIntensity: memorial.goldenGlow ? 0.25 : 0,
        })
      );
      pictureFrame.position.set(0, 1.78, 0.07);
      group.add(pictureFrame);

      const photo = new THREE.Mesh(
        new THREE.PlaneGeometry(0.74, 0.92),
        new THREE.MeshBasicMaterial({ color: 0xe8d7bf, toneMapped: false })
      );
      photo.position.set(0, 1.78, 0.1);
      group.add(photo);
      textureFor(memorial).then((texture) => {
        photo.material.map = texture;
        photo.material.needsUpdate = true;
      });

      const plate = new THREE.Mesh(
        new THREE.PlaneGeometry(0.98, 0.3),
        new THREE.MeshBasicMaterial({ map: nameplateTexture(memorial), toneMapped: false })
      );
      plate.position.set(0, 0.78, 0.07);
      group.add(plate);

      addLantern(group, 0.64, 2.05, 0.14, memorial.goldenGlow || (memorial.tributes?.lantern || 0) > 0);
      addOfferings(group, memorial);
      addShopAccents(group, memorial);

      const hit = new THREE.Mesh(
        new THREE.BoxGeometry(1.7, 2.5, 0.5),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hit.position.set(0, 1.25, 0.1);
      hit.userData = { memorialId: memorial.id };
      group.add(hit);
      clickables.push(hit);
    } else {
      const hit = new THREE.Mesh(
        new THREE.BoxGeometry(1.7, 2.5, 0.45),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hit.position.set(0, 1.25, 0.1);
      hit.userData = { empty: { location: "barn", slotIndex: arguments[1] } };
      group.add(hit);
      clickables.push(hit);
    }
    return group;
  }

  function makeEmptyBarn(slotIndex) {
    const pose = slotPose("barn", slotIndex);
    const style = DOOR_STYLES["classic-oak"];
    const group = new THREE.Group();
    group.position.set(pose.x, 0, pose.z);
    group.rotation.y = pose.yaw;
    const doorMat = new THREE.MeshStandardMaterial({ color: style.wood, roughness: 0.86 });
    const lower = new THREE.Mesh(new THREE.BoxGeometry(1.52, 1.12, 0.08), doorMat);
    lower.position.set(0, 0.62, 0);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(1.52, 1.12, 0.08), doorMat);
    upper.position.set(0, 1.82, 0);
    const split = new THREE.Mesh(
      new THREE.BoxGeometry(1.56, 0.06, 0.1),
      new THREE.MeshStandardMaterial({ color: style.trim, roughness: 0.7 })
    );
    split.position.set(0, 1.2, 0.02);
    group.add(lower, upper, split);
    const hit = new THREE.Mesh(
      new THREE.BoxGeometry(1.7, 2.5, 0.45),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hit.position.set(0, 1.25, 0.1);
    hit.userData = { empty: { location: "barn", slotIndex } };
    group.add(hit);
    clickables.push(hit);
    return group;
  }

  function makePaddockMemorial(memorial, slotIndex, occupied) {
    const pose = slotPose("paddock", slotIndex);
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
      const plaque = new THREE.Mesh(
        new THREE.BoxGeometry(1.05, 1.48, 0.07),
        new THREE.MeshStandardMaterial({
          color: memorial.goldenGlow ? 0xd4b06a : 0x5a3b24,
          roughness: 0.5,
          metalness: memorial.goldenGlow ? 0.3 : 0.05,
        })
      );
      plaque.position.set(0, 1.42, 0.14);
      group.add(plaque);

      const photo = new THREE.Mesh(
        new THREE.PlaneGeometry(0.82, 1.02),
        new THREE.MeshBasicMaterial({ color: 0xe8d7bf, toneMapped: false })
      );
      photo.position.set(0, 1.52, 0.19);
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
      addOfferings(group, memorial);
      addShopAccents(group, memorial);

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
      hit.userData = { empty: { location: "paddock", slotIndex } };
      group.add(hit);
      clickables.push(hit);
    }
    return group;
  }

  function rebuildMemorials(list) {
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
    for (let i = 0; i < 16; i += 1) {
      const memorial = barnUsed.get(i);
      memorialRoot.add(memorial ? makeBarnMemorial(memorial) : makeEmptyBarn(i));
    }
    for (let i = 0; i < 12; i += 1) {
      memorialRoot.add(makePaddockMemorial(paddockUsed.get(i), i, Boolean(paddockUsed.get(i))));
    }
  }

  const raycaster = new THREE.Raycaster();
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
    pointer.moved = 0;
    pointer.id = event.pointerId;
    canvas.setPointerCapture?.(event.pointerId);
  }

  function onPointerMove(event) {
    if (!pointer.down || (pointer.id != null && event.pointerId !== pointer.id)) return;
    const dx = event.clientX - pointer.x;
    const dy = event.clientY - pointer.y;
    pointer.moved += Math.hypot(dx, dy);
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    if (pointer.moved > 6) {
      yaw -= dx * 0.005;
      pitch -= dy * 0.004;
      pitch = THREE.MathUtils.clamp(pitch, -1.05, 0.85);
      applyLook();
      walkTarget = null;
    }
  }

  function onPointerUp(event) {
    if (!pointer.down) return;
    pointer.down = false;
    if (pointer.moved > 8) return;
    const hit = pick(event.clientX, event.clientY);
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
  canvas.addEventListener("pointercancel", () => {
    pointer.down = false;
  });

  window.addEventListener("keydown", (event) => {
    if (event.target && ["INPUT", "TEXTAREA", "SELECT"].includes(event.target.tagName)) return;
    keys.add(event.key.toLowerCase());
  });
  window.addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()));

  function viewSpot(place) {
    const narrow = window.innerWidth < 721;
    const spots = {
      barn: narrow
        ? { x: 0.2, z: 3.55, yaw: Math.PI + 0.78, pitch: -0.02 }
        : { x: 0, z: 4.8, yaw: Math.PI, pitch: -0.04 },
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
    const lookYaw = Math.atan2(pose.lookX - pose.standX, pose.lookZ - pose.standZ) + Math.PI;
    camera.position.set(pose.standX, EYE, pose.standZ);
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
  };
}
