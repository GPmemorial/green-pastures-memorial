import * as THREE from "three";

// Four-season outdoor system for the paddock and pasture. The barn interior is
// lit by its own set of lights and is never touched by a season change.

export const SEASONS = ["spring", "summer", "fall", "winter"];

export function seasonForDate(date = new Date()) {
  const m = date.getMonth(); // 0 = January, local calendar
  if (m >= 2 && m <= 4) return "spring";
  if (m >= 5 && m <= 7) return "summer";
  if (m >= 8 && m <= 10) return "fall";
  return "winter";
}

export const SEASON_LOOKS = {
  spring: {
    sky: { horizon: "#fbe3dc", zenith: "#7fb2e6", low: "#d9e6cf", sun: "#fff6e0", sunPower: 0.55, glow: "#ffe8dc", glowAmt: 0.25 },
    fog: "#f3ddd6",
    hemiSky: "#eaf2ff",
    hemiGround: "#6f8a4a",
    hemiIntensity: 0.95,
    sun: "#fff1dc",
    sunIntensity: 1.55,
    sunPos: [14, 26, 40],
    grass: "#e2ffd0",
    hills: "#e6ffd6",
    path: "#ffffff",
  },
  summer: {
    sky: { horizon: "#ffd08a", zenith: "#3f6fb8", low: "#b89a5a", sun: "#ffd28a", sunPower: 0.95, glow: "#ffb860", glowAmt: 0.35 },
    fog: "#efc896",
    hemiSky: "#ffe0b0",
    hemiGround: "#5a4a26",
    hemiIntensity: 0.8,
    sun: "#ffe2b4",
    sunIntensity: 1.6,
    sunPos: [18, 16, 48],
    grass: "#d8f0a8",
    hills: "#d2eca0",
    path: "#ffffff",
  },
  fall: {
    sky: { horizon: "#ffb45a", zenith: "#6a6aa8", low: "#c88a48", sun: "#ffc070", sunPower: 1.0, glow: "#ff9a40", glowAmt: 0.45 },
    fog: "#e8b070",
    hemiSky: "#ffd2a0",
    hemiGround: "#6a4424",
    hemiIntensity: 0.8,
    sun: "#ffcf90",
    sunIntensity: 1.5,
    sunPos: [-16, 13, 46],
    grass: "#e8c27a",
    hills: "#e2b870",
    path: "#f2dcc0",
  },
  winter: {
    sky: { horizon: "#f2b8b0", zenith: "#2e3f74", low: "#9aa6c4", sun: "#ffd0c0", sunPower: 0.45, glow: "#f0a0a0", glowAmt: 0.3 },
    fog: "#c9c6d6",
    hemiSky: "#c8d6f4",
    hemiGround: "#8a8fa8",
    hemiIntensity: 0.95,
    sun: "#d8dcf4",
    sunIntensity: 1.05,
    sunPos: [-20, 12, 44],
    grass: "#ffffff",
    hills: "#ffffff",
    path: "#e8ecf4",
    snow: 1,
  },
};

function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function groundHeight(x, z) {
  const lz = z - 48;
  const dist = Math.hypot(x, lz - 52);
  const nearBarn = lz < 30 ? 0 : Math.min(1, (lz - 30) / 16);
  const rise = Math.max(0, dist - 16) * 0.11 * nearBarn;
  const wave = Math.sin(x * 0.05) * 2.2 + Math.cos(lz * 0.04) * 1.8 + Math.sin((x + lz) * 0.025) * 1.2;
  const hill = rise + wave * Math.min(1, dist / 28) * nearBarn - 0.02;
  const onYard = Math.abs(x) <= 18 && z >= 23 && z <= 69;
  return onYard ? Math.max(0, hill) : hill;
}

// Scatter points on the pasture grass, away from the dirt path and memorial rows.
function scatterPoints(rand, count, { pathHalf = 2.3, zMin = 32, zMax = 70, xMax = 17 } = {}) {
  const pts = [];
  let guard = 0;
  while (pts.length < count && guard < count * 20) {
    guard += 1;
    const x = (rand() * 2 - 1) * xMax;
    const z = zMin + rand() * (zMax - zMin);
    if (Math.abs(x) < pathHalf) continue;
    // memorial plaques sit around x = ±4.15
    if (Math.abs(Math.abs(x) - 4.15) < 0.9) continue;
    pts.push([x, z]);
  }
  return pts;
}

function flowerTexture() {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  ctx.strokeStyle = "#4f7a30";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(32, 62);
  ctx.lineTo(32, 34);
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    ctx.beginPath();
    ctx.ellipse(32 + Math.cos(a) * 11, 24 + Math.sin(a) * 11, 9, 7, a, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#f2c14e";
  ctx.beginPath();
  ctx.arc(32, 24, 5, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildWildflowers() {
  const rand = mulberry32(4242);
  const pts = scatterPoints(rand, 520, { pathHalf: 2.1 });
  const geo = new THREE.PlaneGeometry(0.26, 0.32);
  geo.translate(0, 0.16, 0);
  const mat = new THREE.MeshStandardMaterial({ map: flowerTexture(), alphaTest: 0.45, roughness: 0.8, side: THREE.DoubleSide });
  const mesh = new THREE.InstancedMesh(geo, mat, pts.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const palette = ["#f6f1e4", "#f4c6d6", "#fbe6a8", "#d9c8f0", "#ffffff", "#f2a8bc"].map((c) => new THREE.Color(c));
  pts.forEach(([x, z], i) => {
    const s = 0.7 + rand() * 0.8;
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rand() * Math.PI);
    m.compose(new THREE.Vector3(x, groundHeight(x, z), z), q, new THREE.Vector3(s, s, s));
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, palette[Math.floor(rand() * palette.length)]);
  });
  mesh.instanceMatrix.needsUpdate = true;
  return mesh;
}

function leafTexture() {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(32, 2);
  ctx.bezierCurveTo(58, 16, 58, 46, 32, 62);
  ctx.bezierCurveTo(6, 46, 6, 16, 32, 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildFallenLeaves() {
  const rand = mulberry32(909);
  const pts = [];
  // along the path edges
  for (let i = 0; i < 260; i += 1) {
    const side = rand() > 0.5 ? 1 : -1;
    const x = side * (1.2 + rand() * 1.6) * (rand() > 0.25 ? 1 : 0.6);
    pts.push([x, 32 + rand() * 36]);
  }
  // along the fence lines
  for (let i = 0; i < 220; i += 1) {
    const side = rand() > 0.5 ? 1 : -1;
    const x = side * (5.2 + rand() * 1.8);
    pts.push([x, 32.5 + rand() * 33]);
  }
  // scattered across the grass
  pts.push(...scatterPoints(rand, 260, { pathHalf: 2.6 }));
  const geo = new THREE.PlaneGeometry(0.26, 0.3);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshStandardMaterial({
    map: leafTexture(),
    alphaTest: 0.5,
    roughness: 0.85,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, pts.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const palette = ["#c8451e", "#e07a22", "#e8b43a", "#9c2a1e", "#b8651c", "#d9a036"].map((c) => new THREE.Color(c));
  pts.forEach(([x, z], i) => {
    const s = 0.7 + rand() * 0.7;
    e.set((rand() - 0.5) * 0.2, rand() * Math.PI * 2, (rand() - 0.5) * 0.2);
    q.setFromEuler(e);
    m.compose(new THREE.Vector3(x, groundHeight(x, z) + 0.03, z), q, new THREE.Vector3(s, s, s));
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, palette[Math.floor(rand() * palette.length)]);
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.renderOrder = 2;
  return mesh;
}

// Snow lying on top of the fence rails, posts and gate.
function buildFenceSnow(pasture) {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xf4f7fb, roughness: 0.95 });
  pasture.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const size = new THREE.Vector3();
  pasture.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry?.type?.startsWith("Box")) return;
    box.setFromObject(obj);
    box.getSize(size);
    if (size.y > 3 || size.x > 40) return;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(size.x + 0.05, 0.07, size.z + 0.05), mat);
    cap.position.set((box.min.x + box.max.x) / 2, box.max.y + 0.03, (box.min.z + box.max.z) / 2);
    cap.rotation.y = obj.rotation.y;
    group.add(cap);
  });
  return group;
}

function lanternMesh() {
  const g = new THREE.Group();
  const iron = new THREE.MeshStandardMaterial({ color: 0x1e1a18, roughness: 0.5, metalness: 0.6 });
  const glow = new THREE.MeshStandardMaterial({
    color: 0xffd79a,
    emissive: 0xffb454,
    emissiveIntensity: 2.2,
    roughness: 0.4,
  });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.4, 0.3), glow);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.27, 0.17, 4), iron);
  cap.position.y = 0.28;
  cap.rotation.y = Math.PI / 4;
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.05, 0.33), iron);
  base.position.y = -0.22;
  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: flakeTexture(),
      color: 0xffc070,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  halo.scale.set(1.5, 1.5, 1);
  g.add(halo);
  g.add(body, cap, base);
  g.userData.glow = glow;
  return g;
}

function buildWinterLanterns() {
  const group = new THREE.Group();
  const glows = [];
  const spots = [];
  for (let z = 34.6; z <= 64; z += 4.8) {
    spots.push([-6.3, z], [6.3, z]);
  }
  spots.push([-1.7, 31.4], [1.7, 31.4]);
  for (const [x, z] of spots) {
    const l = lanternMesh();
    l.position.set(x, 1.58, z);
    group.add(l);
    glows.push(l.userData.glow);
  }
  // warm pools of light from a few of the lanterns
  for (const [x, z] of [[-6.3, 39.4], [6.3, 44.2], [-6.3, 54], [6.3, 58.8], [0, 31.4]]) {
    const light = new THREE.PointLight(0xffb866, 9, 7, 1.6);
    light.position.set(x, 1.6, z);
    group.add(light);
  }
  group.userData.glows = glows;
  return group;
}

function flakeTexture() {
  const size = 32;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.5, "rgba(255,255,255,0.8)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

function buildSnowfall(count) {
  const rand = mulberry32(77);
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    positions[i * 3] = (rand() - 0.5) * 44;
    positions[i * 3 + 1] = rand() * 16;
    positions[i * 3 + 2] = 24 + rand() * 52;
    seeds[i] = rand() * 10;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: { value: 0 }, uMap: { value: flakeTexture() }, uSize: { value: 7 } },
    vertexShader: `
      attribute float aSeed;
      uniform float uTime;
      uniform float uSize;
      varying float vFade;
      void main() {
        vec3 p = position;
        float fall = mod(p.y - uTime * (0.55 + fract(aSeed) * 0.45), 16.0);
        p.y = fall;
        p.x += sin(uTime * 0.6 + aSeed * 3.1) * 0.6;
        p.z += cos(uTime * 0.45 + aSeed * 2.3) * 0.4;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = uSize * (18.0 / max(1.0, -mv.z)) * (0.7 + fract(aSeed * 1.7) * 0.6);
        vFade = smoothstep(0.0, 1.5, fall) * (1.0 - smoothstep(40.0, 70.0, -mv.z));
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      varying float vFade;
      void main() {
        vec4 t = texture2D(uMap, gl_PointCoord);
        gl_FragColor = vec4(1.0, 1.0, 1.0, t.a * 0.85 * vFade);
      }
    `,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return points;
}

export function createSeasonSystem({ scene, pasture, sky, grassMaterials, pathMaterial, mobile }) {
  const flowers = buildWildflowers();
  const leaves = buildFallenLeaves();
  const fenceSnow = buildFenceSnow(pasture);
  const winterLanterns = buildWinterLanterns();
  const snowfall = buildSnowfall(mobile ? 380 : 900);
  pasture.add(flowers, leaves, fenceSnow, winterLanterns, snowfall);

  const skyUniforms = {
    uHorizon: { value: new THREE.Color() },
    uZenith: { value: new THREE.Color() },
    uLow: { value: new THREE.Color() },
    uSunColor: { value: new THREE.Color() },
    uSunPower: { value: 0.85 },
    uGlow: { value: new THREE.Color() },
    uGlowAmt: { value: 0 },
  };
  sky.material.uniforms = skyUniforms;
  sky.material.fragmentShader = `
    varying vec3 vPos;
    uniform vec3 uHorizon;
    uniform vec3 uZenith;
    uniform vec3 uLow;
    uniform vec3 uSunColor;
    uniform float uSunPower;
    uniform vec3 uGlow;
    uniform float uGlowAmt;
    void main() {
      vec3 d = normalize(vPos);
      float h = d.y;
      vec3 col = mix(uHorizon, uZenith, smoothstep(0.02, 0.62, h));
      col = mix(uLow, col, smoothstep(-0.18, 0.05, h));
      float facing = max(dot(d, normalize(vec3(0.35, 0.12, 0.92))), 0.0);
      col = mix(col, uGlow, pow(facing, 3.0) * uGlowAmt * (1.0 - smoothstep(0.0, 0.5, h)));
      float sun = pow(facing, 48.0);
      col += uSunColor * sun * uSunPower;
      gl_FragColor = vec4(col, 1.0);
    }
  `;
  sky.material.needsUpdate = true;

  // Snow blanket for the grass and hills: wash the green texture to soft white
  // while keeping a little of its texture.
  const snowUniforms = { value: 0 };
  for (const material of grassMaterials) {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uSnowCover = snowUniforms;
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform float uSnowCover;")
        .replace(
          "#include <map_fragment>",
          `#include <map_fragment>
#ifdef USE_MAP
if (uSnowCover > 0.5) {
  float lum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
  diffuseColor.rgb = mix(vec3(0.80, 0.85, 0.93), vec3(0.97, 0.98, 1.0), smoothstep(0.08, 0.3, lum));
}
#endif`
        );
    };
    material.needsUpdate = true;
  }

  const outdoorHemi = new THREE.HemisphereLight(0xffd4a4, 0x5a3826, 0.72);
  const outdoorSun = new THREE.DirectionalLight(0xffe2b4, 1.42);
  const outdoorAmbient = new THREE.AmbientLight(0xffd0a0, 0.2);
  scene.add(outdoorHemi, outdoorSun, outdoorAmbient);

  let current = null;
  function apply(season) {
    if (!SEASON_LOOKS[season]) season = "summer";
    current = season;
    const look = SEASON_LOOKS[season];
    skyUniforms.uHorizon.value.set(look.sky.horizon);
    skyUniforms.uZenith.value.set(look.sky.zenith);
    skyUniforms.uLow.value.set(look.sky.low);
    skyUniforms.uSunColor.value.set(look.sky.sun);
    skyUniforms.uSunPower.value = look.sky.sunPower;
    skyUniforms.uGlow.value.set(look.sky.glow);
    skyUniforms.uGlowAmt.value = look.sky.glowAmt;
    scene.fog.color.set(look.fog);
    scene.background.set(look.fog);
    outdoorHemi.color.set(look.hemiSky);
    outdoorHemi.groundColor.set(look.hemiGround);
    outdoorHemi.intensity = look.hemiIntensity;
    outdoorSun.color.set(look.sun);
    outdoorSun.intensity = look.sunIntensity;
    outdoorSun.position.set(...look.sunPos);
    for (const material of grassMaterials) material.color.set(look.grass);
    snowUniforms.value = look.snow ? 1 : 0;
    pathMaterial.color.set(look.path);
    flowers.visible = season === "spring";
    leaves.visible = season === "fall";
    fenceSnow.visible = season === "winter";
    winterLanterns.visible = season === "winter";
    snowfall.visible = season === "winter";
    pasture.userData.trees?.userData.setSeason?.(season);
  }

  return {
    apply,
    get current() {
      return current;
    },
    lights: [outdoorHemi, outdoorSun, outdoorAmbient],
    update(t) {
      if (snowfall.visible) snowfall.material.uniforms.uTime.value = t;
      if (winterLanterns.visible) {
        winterLanterns.userData.glows.forEach((g, i) => {
          g.emissiveIntensity = 2.1 + Math.sin(t * 2.4 + i * 1.3) * 0.35;
        });
      }
    },
  };
}
