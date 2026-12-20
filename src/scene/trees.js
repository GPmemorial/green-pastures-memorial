import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";

// Rich, painterly New England farm trees for the paddock and pasture.
// Every tree is baked into two merged meshes (wood + foliage) with vertex
// colors, plus one merged mesh of soft ground-shade decals, so the whole
// planting costs only three draw calls.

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

const tmpColor = new THREE.Color();
const tmpMat = new THREE.Matrix4();
const tmpQuat = new THREE.Quaternion();
const tmpScale = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

function paint(geo, colorFn) {
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i += 1) {
    colorFn(pos.getX(i), pos.getY(i), pos.getZ(i), tmpColor, i);
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  if (!geo.index) {
    // keep indexed + non-indexed consistent for merging
  }
  return geo;
}

function plain(geo) {
  // mergeGeometries needs identical attribute sets; drop uvs we don't use
  geo.deleteAttribute("uv");
  return geo;
}

// Tapered tube following a list of points with matching radii.
function tubeGeometry(points, radii, radial = 7, cap = true) {
  const positions = [];
  const indices = [];
  const n = points.length;
  const tangents = [];
  for (let i = 0; i < n; i += 1) {
    const a = points[Math.max(0, i - 1)];
    const b = points[Math.min(n - 1, i + 1)];
    tangents.push(new THREE.Vector3().subVectors(b, a).normalize());
  }
  let normal = new THREE.Vector3(1, 0, 0);
  if (Math.abs(tangents[0].dot(normal)) > 0.9) normal.set(0, 0, 1);
  const rings = [];
  for (let i = 0; i < n; i += 1) {
    const t = tangents[i];
    normal = normal.clone().sub(t.clone().multiplyScalar(normal.dot(t)));
    if (normal.lengthSq() < 1e-6) normal.set(1, 0, 0).sub(t.clone().multiplyScalar(t.x));
    normal.normalize();
    const binormal = new THREE.Vector3().crossVectors(t, normal).normalize();
    rings.push({ normal: normal.clone(), binormal });
  }
  for (let i = 0; i < n; i += 1) {
    const { normal: nrm, binormal } = rings[i];
    for (let j = 0; j < radial; j += 1) {
      const ang = (j / radial) * Math.PI * 2;
      const ridge = 1 + 0.07 * Math.sin(ang * 3 + i * 1.7) + 0.04 * Math.cos(ang * 5 - i);
      const r = radii[i] * ridge;
      const p = points[i]
        .clone()
        .addScaledVector(nrm, Math.cos(ang) * r)
        .addScaledVector(binormal, Math.sin(ang) * r);
      positions.push(p.x, p.y, p.z);
    }
  }
  for (let i = 0; i < n - 1; i += 1) {
    for (let j = 0; j < radial; j += 1) {
      const a = i * radial + j;
      const b = i * radial + ((j + 1) % radial);
      const c = (i + 1) * radial + j;
      const d = (i + 1) * radial + ((j + 1) % radial);
      indices.push(a, c, b, b, c, d);
    }
  }
  if (cap) {
    const tipIndex = positions.length / 3;
    const tip = points[n - 1];
    positions.push(tip.x, tip.y, tip.z);
    for (let j = 0; j < radial; j += 1) {
      const a = (n - 1) * radial + j;
      const b = (n - 1) * radial + ((j + 1) % radial);
      indices.push(a, tipIndex, b);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

const BARK = {
  oak: [new THREE.Color("#4a3526"), new THREE.Color("#6b4e36"), new THREE.Color("#8a6a4a")],
  maple: [new THREE.Color("#4b382b"), new THREE.Color("#6a5240"), new THREE.Color("#8d735c")],
  willow: [new THREE.Color("#4a3a28"), new THREE.Color("#6d5a3c"), new THREE.Color("#8f7a52")],
  pine: [new THREE.Color("#3e2a1e"), new THREE.Color("#5a3c28"), new THREE.Color("#744f34")],
};

function barkPainter(kind, rand, baseY = 0) {
  const [dark, mid, light] = BARK[kind];
  const phase = rand() * 10;
  return (x, y, z, out) => {
    const streak = 0.5 + 0.5 * Math.sin(Math.atan2(z, x) * 4 + phase + y * 0.6);
    const grain = 0.5 + 0.5 * Math.sin(y * 3.1 + phase * 2 + Math.atan2(z, x) * 2);
    out.copy(dark).lerp(mid, streak * 0.8 + 0.2).lerp(light, grain * 0.35);
    // mossy, darker foot near the ground
    const foot = THREE.MathUtils.clamp(1 - (y - baseY) / 0.9, 0, 1);
    out.lerp(dark, foot * 0.45);
  };
}

const LEAF = {
  oak: {
    deep: "#3d5a28",
    mid: "#5f8236",
    light: "#8aa644",
    sun: "#c2c25e",
  },
  maple: {
    deep: "#7a3e1c",
    mid: "#b8662a",
    light: "#dc9236",
    sun: "#f2c45c",
  },
  mapleGreen: {
    deep: "#4a6428",
    mid: "#7a9436",
    light: "#b0ae42",
    sun: "#dcc25a",
  },
  willow: {
    deep: "#566c30",
    mid: "#849a44",
    light: "#b2ba60",
    sun: "#dcd28a",
  },
  pine: {
    deep: "#24422c",
    mid: "#365e38",
    light: "#527a42",
    sun: "#84944c",
  },
};

// Seasonal foliage looks. Each maps a leaf's original lightness onto a new
  // colour ramp, so the painted shading is kept while the hue changes.
  // kind ids: 0 oak, 1 maple (autumn-toned), 2 maple (green-toned), 3 willow, 4 pine
  export const TREE_SEASONS = {
    summer: {
      // current look, except maples turn lush green
      ramps: { 1: ["#2f5522", "#4f7a2c", "#7c9c3a", "#b8bc58"] },
      snow: 0,
    },
    spring: {
      ramps: {
        0: ["#c98aa6", "#e6aec0", "#f5d3d8", "#fff1e6"],
        1: ["#d98fae", "#eeaac2", "#f8cfd6", "#fff4ea"],
        2: ["#d48aa8", "#eca6be", "#f7ccd4", "#fff2e8"],
        3: ["#6f9a3c", "#9cc455", "#c6de78", "#e8f0a0"],
        4: ["#2a4c30", "#3e6a3c", "#5e8a48", "#94a856"],
      },
      snow: 0,
    },
    fall: {
      ramps: {
        0: ["#7a2e14", "#b8501c", "#dc7e26", "#f0b644"],
        1: ["#6e1620", "#a8242a", "#d24a24", "#f09a34"],
        2: ["#8a2418", "#c2401e", "#e2702a", "#f4b040"],
        3: ["#8a6a1e", "#bd9428", "#e0bc44", "#f6e08a"],
      },
      snow: 0,
    },
    winter: {
      // frosted, bare-ish grey-brown crowns; evergreens stay deep green
      ramps: {
        0: ["#4e4640", "#6e655c", "#9a9086", "#d8d2ca"],
        1: ["#524842", "#726860", "#9e948a", "#dcd6ce"],
        2: ["#524842", "#726860", "#9e948a", "#dcd6ce"],
        3: ["#6a6252", "#8a8270", "#b2aa98", "#e0dcd2"],
        4: ["#223c2a", "#32563a", "#4a7044", "#7a8c50"],
      },
      snow: 1,
    },
  };

  function palette(name) {
  const p = LEAF[name];
  return {
    deep: new THREE.Color(p.deep),
    mid: new THREE.Color(p.mid),
    light: new THREE.Color(p.light),
    sun: new THREE.Color(p.sun),
  };
}

// A lumpy foliage clump: an icosahedron pushed around by smooth noise.
function clumpGeometry(radius, rand, squash = 0.78, detail = 1) {
  const geo = new THREE.IcosahedronGeometry(radius, detail);
  const pos = geo.attributes.position;
  const p1 = rand() * 10;
  const p2 = rand() * 10;
  const p3 = rand() * 10;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 1) {
    v.fromBufferAttribute(pos, i);
    const n =
      Math.sin(v.x * 2.3 / radius + p1) * Math.cos(v.y * 2.1 / radius + p2) +
      Math.sin(v.z * 2.7 / radius + p3) * 0.7 +
      Math.cos((v.x + v.z) * 4.1 / radius + p1) * 0.35;
    const k = 1 + n * 0.16;
    pos.setXYZ(i, v.x * k, v.y * k * squash, v.z * k);
  }
  const smooth = mergeVertices(geo, 1e-4);
  geo.dispose();
  smooth.computeVertexNormals();
  return plain(smooth);
}

function place(geo, x, y, z, sx = 1, sy = 1, sz = 1, rotY = 0) {
  tmpQuat.setFromAxisAngle(UP, rotY);
  tmpMat.compose(new THREE.Vector3(x, y, z), tmpQuat, tmpScale.set(sx, sy, sz));
  geo.applyMatrix4(tmpMat);
  return geo;
}

// Colour foliage by height within the crown: shadowed underneath, sunlit on top,
// with per-clump variation.
function foliagePainter(pal, crownBase, crownTop, rand, center) {
  const shift = (rand() - 0.5) * 0.25;
  return (x, y, z, out) => {
    const h = THREE.MathUtils.clamp((y - crownBase) / Math.max(0.01, crownTop - crownBase), 0, 1);
    const dx = x - center.x;
    const dz = z - center.z;
    const outward = THREE.MathUtils.clamp(Math.hypot(dx, dz) / Math.max(0.01, center.r), 0, 1);
    const n = 0.5 + 0.5 * Math.sin(x * 3.7 + y * 2.9 + z * 3.3);
    out.copy(pal.deep).lerp(pal.mid, THREE.MathUtils.smoothstep(h, 0.0, 0.55));
    out.lerp(pal.light, THREE.MathUtils.smoothstep(h, 0.45, 0.95) * 0.85);
    out.lerp(pal.sun, THREE.MathUtils.smoothstep(h, 0.7, 1.0) * (0.35 + outward * 0.4) * n);
    out.offsetHSL(shift * 0.03, 0, shift * 0.06 + (n - 0.5) * 0.05);
  };
}

function curve(from, dir, length, bend, steps) {
  const pts = [];
  const radii = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const p = from.clone().addScaledVector(dir, length * t).addScaledVector(bend, length * t * t);
    pts.push(p);
  }
  return { pts, radii };
}

function buildTrunkAndRoots(wood, kind, rand, s, opts) {
  const { height, baseR, topR, leanX, leanZ, roots = 5 } = opts;
  const steps = 7;
  const pts = [];
  const radii = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    pts.push(new THREE.Vector3(leanX * s * t * t, height * s * t, leanZ * s * t * t));
    const flare = 1 + 1.25 * Math.pow(1 - t, 3.2);
    const r = THREE.MathUtils.lerp(baseR, topR, Math.pow(t, 0.85)) * flare * s;
    radii.push(r);
  }
  const bark = barkPainter(kind, rand);
  wood.push(paint(tubeGeometry(pts, radii, 8), bark));
  for (let i = 0; i < roots; i += 1) {
    const ang = (i / roots) * Math.PI * 2 + rand() * 0.7;
    const len = (0.55 + rand() * 0.45) * s * (baseR / 0.3);
    const dir = new THREE.Vector3(Math.cos(ang), -0.18, Math.sin(ang)).normalize();
    const start = new THREE.Vector3(0, 0.32 * s, 0);
    const rootPts = [];
    const rootR = [];
    for (let k = 0; k <= 3; k += 1) {
      const t = k / 3;
      const p = start.clone().addScaledVector(dir, len * t);
      p.y = 0.32 * s * (1 - t) - 0.04 * t;
      rootPts.push(p);
      rootR.push(baseR * s * (0.62 * (1 - t) + 0.08));
    }
    wood.push(paint(tubeGeometry(rootPts, rootR, 5), bark));
  }
  return pts[steps];
}

function addBranch(wood, kind, rand, from, dir, length, r0, r1) {
  const bend = new THREE.Vector3((rand() - 0.5) * 0.25, 0.2 + rand() * 0.2, (rand() - 0.5) * 0.25);
  const { pts } = curve(from, dir, length, bend, 4);
  const radii = pts.map((_, i) => THREE.MathUtils.lerp(r0, r1, i / (pts.length - 1)));
  wood.push(paint(tubeGeometry(pts, radii, 5), barkPainter(kind, rand)));
  return pts[pts.length - 1];
}

function addClump(foliage, pal, rand, x, y, z, radius, crown, squash = 0.78, stretch = 1) {
  const g = clumpGeometry(radius, rand, squash, radius > 0.9 ? 1 : 1);
  place(g, x, y, z, stretch, 1, 1 / Math.sqrt(stretch), rand() * Math.PI);
  foliage.push(paint(g, foliagePainter(pal, crown.base, crown.top, rand, crown.center)));
}

// Small leafy tufts scattered over a crown's surface so the canopy reads as
// foliage rather than smooth balloons.
function surfaceTufts(foliage, pal, rand, cx, cy, cz, rx, ry, count, size, crown, squash = 0.8) {
  for (let i = 0; i < count; i += 1) {
    const u = rand() * 2 - 1;
    const ang = rand() * Math.PI * 2;
    const rr = Math.sqrt(Math.max(0, 1 - u * u));
    // bias toward the upper and outer surface
    const yy = u * 0.75 + 0.2;
    const g = clumpGeometry(size * (0.8 + rand() * 0.45), rand, squash, 1);
    place(
      g,
      cx + Math.cos(ang) * rr * rx * 0.9,
      cy + yy * ry * 0.88,
      cz + Math.sin(ang) * rr * rx * 0.9,
      1.25,
      0.85,
      1.25,
      ang
    );
    foliage.push(paint(g, foliagePainter(pal, crown.base, crown.top, rand, crown.center)));
  }
}

function broadleaf(wood, foliage, kind, rand, s, palName) {
  const pal = palette(palName);
  const oak = kind === "oak";
  const top = buildTrunkAndRoots(wood, kind, rand, s, {
    height: oak ? 3.0 : 2.7,
    baseR: oak ? 0.34 : 0.28,
    topR: oak ? 0.2 : 0.16,
    leanX: (rand() - 0.5) * 0.5,
    leanZ: (rand() - 0.5) * 0.5,
    roots: 5,
  });
  const crownR = (oak ? 2.9 : 2.3) * s;
  const crownY = top.y + (oak ? 1.55 : 1.7) * s;
  const crown = {
    base: crownY - crownR * 0.75,
    top: crownY + crownR * 0.7,
    center: { x: top.x, z: top.z, r: crownR },
  };
  // Forked main limbs reaching up into the crown
  const limbs = oak ? 5 : 4;
  const tips = [];
  for (let i = 0; i < limbs; i += 1) {
    const ang = (i / limbs) * Math.PI * 2 + rand() * 0.6;
    const spread = oak ? 0.75 : 0.55;
    const dir = new THREE.Vector3(Math.cos(ang) * spread, 1, Math.sin(ang) * spread).normalize();
    const from = top.clone().add(new THREE.Vector3(0, -0.5 * s * rand(), 0));
    const tip = addBranch(wood, kind, rand, from, dir, (oak ? 1.7 : 1.6) * s, (oak ? 0.17 : 0.13) * s, 0.06 * s);
    tips.push(tip);
    // secondary fork
    if (rand() > 0.35) {
      const d2 = dir.clone().add(new THREE.Vector3(Math.cos(ang + 0.9) * 0.6, 0.2, Math.sin(ang + 0.9) * 0.6)).normalize();
      addBranch(wood, kind, rand, tip.clone().lerp(from, 0.35), d2, 0.8 * s, 0.07 * s, 0.035 * s);
    }
  }
  // Central mass
  addClump(foliage, pal, rand, top.x, crownY, top.z, crownR * 0.62, crown, oak ? 0.7 : 0.85);
  // Ring of lobes, larger and lower for oaks (spreading), rounder for maples
  const lobes = oak ? 8 : 7;
  for (let i = 0; i < lobes; i += 1) {
    const ang = (i / lobes) * Math.PI * 2 + rand() * 0.5;
    const dist = crownR * (oak ? 0.62 : 0.52) * (0.85 + rand() * 0.3);
    const y = crownY + (rand() - 0.55) * crownR * (oak ? 0.35 : 0.5);
    addClump(
      foliage,
      pal,
      rand,
      top.x + Math.cos(ang) * dist,
      y,
      top.z + Math.sin(ang) * dist,
      crownR * (0.36 + rand() * 0.12),
      crown,
      oak ? 0.66 : 0.82,
      1 + rand() * 0.3
    );
  }
  // Upper lobes for a layered, irregular silhouette
  const uppers = oak ? 4 : 4;
  for (let i = 0; i < uppers; i += 1) {
    const ang = (i / uppers) * Math.PI * 2 + rand();
    const dist = crownR * (0.22 + rand() * 0.25);
    addClump(
      foliage,
      pal,
      rand,
      top.x + Math.cos(ang) * dist,
      crownY + crownR * (0.38 + rand() * 0.18),
      top.z + Math.sin(ang) * dist,
      crownR * (0.32 + rand() * 0.1),
      crown,
      0.75
    );
  }
  surfaceTufts(
    foliage, pal, rand, top.x, crownY, top.z,
    crownR * (oak ? 0.92 : 0.8), crownR * (oak ? 0.62 : 0.72),
    oak ? 34 : 28, crownR * 0.15, crown, 0.7
  );
  // Smaller tufts at the limb tips soften the outline
  for (const tip of tips) {
    addClump(foliage, pal, rand, tip.x, tip.y + 0.25 * s, tip.z, crownR * (0.26 + rand() * 0.08), crown, 0.72);
  }
  return { shade: crownR * 1.25 };
}

function willow(wood, foliage, rand, s) {
  const pal = palette("willow");
  const top = buildTrunkAndRoots(wood, "willow", rand, s, {
    height: 2.9,
    baseR: 0.36,
    topR: 0.22,
    leanX: (rand() - 0.5) * 0.6,
    leanZ: (rand() - 0.5) * 0.6,
    roots: 5,
  });
  const crownR = 2.7 * s;
  const crownY = top.y + 1.5 * s;
  const crown = {
    base: crownY - crownR * 1.25,
    top: crownY + crownR * 0.55,
    center: { x: top.x, z: top.z, r: crownR },
  };
  const limbs = 5;
  for (let i = 0; i < limbs; i += 1) {
    const ang = (i / limbs) * Math.PI * 2 + rand() * 0.5;
    const dir = new THREE.Vector3(Math.cos(ang) * 0.8, 1, Math.sin(ang) * 0.8).normalize();
    const tip = addBranch(wood, "willow", rand, top.clone(), dir, 1.5 * s, 0.15 * s, 0.06 * s);
    addBranch(
      wood,
      "willow",
      rand,
      tip,
      new THREE.Vector3(Math.cos(ang) * 1.0, 0.15, Math.sin(ang) * 1.0).normalize(),
      0.7 * s,
      0.05 * s,
      0.025 * s
    );
  }
  // Domed crown
  addClump(foliage, pal, rand, top.x, crownY + 0.2 * s, top.z, crownR * 0.6, crown, 0.62);
  const lobes = 8;
  for (let i = 0; i < lobes; i += 1) {
    const ang = (i / lobes) * Math.PI * 2 + rand() * 0.4;
    const dist = crownR * 0.58 * (0.85 + rand() * 0.3);
    addClump(
      foliage,
      pal,
      rand,
      top.x + Math.cos(ang) * dist,
      crownY - 0.05 * s + (rand() - 0.5) * 0.3 * s,
      top.z + Math.sin(ang) * dist,
      crownR * (0.36 + rand() * 0.08),
      crown,
      0.6,
      1.15
    );
  }
  surfaceTufts(foliage, pal, rand, top.x, crownY, top.z, crownR * 0.85, crownR * 0.5, 22, crownR * 0.13, crown, 0.65);
  // Drooping curtains: chains of small, slightly flattened leafy tufts that
  // hang from the crown rim, each a little shorter or longer.
  const curtain = (ang, dist, drop, count, size) => {
    const bx = top.x + Math.cos(ang) * dist;
    const bz = top.z + Math.sin(ang) * dist;
    const sway = (rand() - 0.5) * 0.25;
    for (let k = 0; k < count; k += 1) {
      const t = count === 1 ? 0 : k / (count - 1);
      const y = crownY - 0.25 * s - drop * t;
      const out = dist + sway * t * s * 2;
      const g = clumpGeometry(size * (1 - 0.3 * t), rand, 1, 1);
      place(
        g,
        top.x + Math.cos(ang) * out + (rand() - 0.5) * 0.12 * s,
        y,
        top.z + Math.sin(ang) * out + (rand() - 0.5) * 0.12 * s,
        0.8,
        2.1,
        0.8,
        ang
      );
      foliage.push(paint(g, foliagePainter(pal, crown.base, crown.top, rand, crown.center)));
    }
  };
  const strands = 26;
  for (let i = 0; i < strands; i += 1) {
    const ang = (i / strands) * Math.PI * 2 + rand() * 0.25;
    curtain(ang, crownR * (0.74 + rand() * 0.16), crownR * (0.55 + rand() * 0.6), 6 + Math.floor(rand() * 2), crownR * 0.15);
  }
  // Inner strands, slightly shorter
  for (let i = 0; i < 9; i += 1) {
    const ang = (i / 9) * Math.PI * 2 + rand();
    curtain(ang, crownR * (0.42 + rand() * 0.16), crownR * (0.35 + rand() * 0.35), 4, crownR * 0.14);
  }
  return { shade: crownR * 1.3 };
}

function evergreen(wood, foliage, rand, s) {
  const pal = palette("pine");
  const height = 6.2 * s;
  const steps = 5;
  const pts = [];
  const radii = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    pts.push(new THREE.Vector3(0, height * t, 0));
    radii.push(THREE.MathUtils.lerp(0.26, 0.05, t) * s * (1 + 0.8 * Math.pow(1 - t, 4)));
  }
  wood.push(paint(tubeGeometry(pts, radii, 6), barkPainter("pine", rand)));
  const crown = {
    base: 0.8 * s,
    top: height * 1.02,
    center: { x: 0, z: 0, r: 1.9 * s },
  };
  const tiers = 6;
  for (let i = 0; i < tiers; i += 1) {
    const t = i / (tiers - 1);
    const y = (1.1 + t * 4.4) * s;
    const tierR = THREE.MathUtils.lerp(1.85, 0.45, t) * s;
    const skirt = 5 + Math.round((1 - t) * 3);
    // central filler
    addClump(foliage, pal, rand, 0, y + 0.1 * s, 0, tierR * 0.7, crown, 0.55);
    for (let j = 0; j < skirt; j += 1) {
      const ang = (j / skirt) * Math.PI * 2 + i * 0.7 + rand() * 0.4;
      const dist = tierR * (0.55 + rand() * 0.2);
      const g = clumpGeometry(tierR * (0.5 + rand() * 0.12), rand, 0.5, 1);
      place(g, Math.cos(ang) * dist, y - 0.08 * s + (rand() - 0.5) * 0.15 * s, Math.sin(ang) * dist, 1.25, 0.9, 1.25, ang);
      foliage.push(paint(g, foliagePainter(pal, crown.base, crown.top, rand, crown.center)));
    }
  }
  addClump(foliage, pal, rand, 0, height * 0.98, 0, 0.42 * s, crown, 1.5);
  return { shade: 2.1 * s };
}

function shadeTexture() {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, "rgba(22, 28, 12, 0.8)");
  g.addColorStop(0.5, "rgba(28, 36, 16, 0.58)");
  g.addColorStop(0.82, "rgba(32, 40, 18, 0.26)");
  g.addColorStop(1, "rgba(34, 42, 20, 0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  // dappled light gaps
  const rand = mulberry32(7);
  ctx.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 26; i += 1) {
    const ang = rand() * Math.PI * 2;
    const d = rand() * size * 0.42;
    const r = 3 + rand() * 8;
    const x = size / 2 + Math.cos(ang) * d;
    const y = size / 2 + Math.sin(ang) * d;
    const spot = ctx.createRadialGradient(x, y, 0, x, y, r);
    spot.addColorStop(0, "rgba(0,0,0,0.4)");
    spot.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = spot;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Ground height under a tree: the flat pasture yard (y = 0) or the rolling
// hills mesh beyond it, whichever is higher. Mirrors hillMesh in world.js,
// whose "nearBarn" test uses the hill mesh's LOCAL z (world z - 48).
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

export function buildPastureTrees(spots) {
  const wood = [];
  const foliage = [];
  const shades = [];
  spots.forEach(([x, z, s, kind], index) => {
    const rand = mulberry32(1000 + index * 97);
    const w = [];
    const f = [];
    let info;
    if (kind === "willow") info = willow(w, f, rand, s);
    else if (kind === "pine") info = evergreen(w, f, rand, s);
    else if (kind === "maple") info = broadleaf(w, f, "maple", rand, s, index % 2 ? "maple" : "mapleGreen");
    else info = broadleaf(w, f, "oak", rand, s, "oak");
    const kindId = kind === "pine" ? 4 : kind === "willow" ? 3 : kind === "maple" ? (index % 2 ? 1 : 2) : 0;
    for (const g of f) {
      const n = g.attributes.position.count;
      const ids = new Float32Array(n).fill(kindId);
      g.setAttribute("aKind", new THREE.BufferAttribute(ids, 1));
    }
    const y = groundHeight(x, z);
    const rot = rand() * Math.PI * 2;
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromAxisAngle(UP, rot),
      new THREE.Vector3(1, 1, 1)
    );
    for (const g of w) wood.push(g.applyMatrix4(m));
    for (const g of f) foliage.push(g.applyMatrix4(m));
    const shade = new THREE.PlaneGeometry(info.shade * 2.3, info.shade * 2.3);
    shade.rotateX(-Math.PI / 2);
    shade.translate(x + 0.6 * s, y + 0.035, z - 0.5 * s);
    shades.push(shade);
  });

  const group = new THREE.Group();
  const woodMesh = new THREE.Mesh(
    mergeGeometries(wood, false),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 })
  );
  woodMesh.castShadow = true;
  woodMesh.receiveShadow = true;
  const foliageMesh = new THREE.Mesh(
    mergeGeometries(foliage, false),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: false })
  );
  // Seasonal recolouring happens in the shader from the baked base colours,
  // so switching seasons is instant and costs no geometry rebuilds.
  const seasonUniforms = {
    uSkyFill: { value: new THREE.Color("#ffe0b0") },
    uSeasonOn: { value: 0 },
    uSnow: { value: 0 },
    uRamps: { value: Array.from({ length: 20 }, () => new THREE.Color(1, 1, 1)) },
    uRampOn: { value: [0, 0, 0, 0, 0] },
  };
  const baseColors = foliageMesh.geometry.attributes.color.array.slice();
  // Soft translucency: lift the shaded, camera-facing sides of the crowns with
  // a warm glow tinted by each leaf's own colour, so they read lush not murky.
  foliageMesh.material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, seasonUniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float aKind;\nvarying float vKind;\nvarying vec3 vBaseColor;\nvarying vec3 vSeasonNormal;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvKind = aKind;\nvBaseColor = color;\nvSeasonNormal = normalize(normalMatrix * normal);");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
uniform vec3 uSkyFill;
uniform float uSeasonOn;
uniform float uSnow;
uniform vec3 uRamps[20];
uniform float uRampOn[5];
varying float vKind;
varying vec3 vBaseColor;
varying vec3 vSeasonNormal;
vec3 seasonLeaf() {
  if (uSeasonOn < 0.5) return vBaseColor;
  int k = int(vKind + 0.5);
  if (uRampOn[k] < 0.5) return vBaseColor;
  float l = dot(vBaseColor, vec3(0.2126, 0.7152, 0.0722));
  float t = smoothstep(0.04, 0.5, l);
  vec3 c = mix(uRamps[k * 4], uRamps[k * 4 + 1], smoothstep(0.0, 0.5, t));
  c = mix(c, uRamps[k * 4 + 2], smoothstep(0.4, 0.85, t));
  c = mix(c, uRamps[k * 4 + 3], smoothstep(0.8, 1.0, t) * 0.8);
  return c;
}`
      )
      .replace(
        "#include <emissivemap_fragment>",
        "#include <emissivemap_fragment>\n#ifdef USE_COLOR\ntotalEmissiveRadiance += vColor.rgb * (uSkyFill * 0.26 + vec3(0.05));\n#endif"
      )
      .replace("#include <color_fragment>", "#include <color_fragment>\n#ifdef USE_COLOR\ndiffuseColor.rgb = seasonLeaf();\n#endif")
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
#ifdef USE_COLOR
if (uSnow > 0.5) {
  float up = smoothstep(0.15, 0.7, vSeasonNormal.y);
  float grain = 0.5 + 0.5 * sin(vBaseColor.g * 90.0 + vBaseColor.r * 57.0);
  float snowAmt = up * (0.62 + 0.3 * grain) * (vKind > 3.5 ? 1.0 : 0.8);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.93, 0.98), snowAmt);
}
#endif`
      );
  };

  group.userData.setSeason = (season) => {
    const cfg = TREE_SEASONS[season];
    seasonUniforms.uSeasonOn.value = cfg ? 1 : 0;
    seasonUniforms.uSnow.value = cfg ? cfg.snow : 0;
    for (let k = 0; k < 5; k += 1) {
      const ramp = cfg?.ramps?.[k];
      seasonUniforms.uRampOn.value[k] = ramp ? 1 : 0;
      if (ramp) ramp.forEach((hex, i) => seasonUniforms.uRamps.value[k * 4 + i].set(hex));
    }
    foliageMesh.material.needsUpdate = false;
  };
  foliageMesh.castShadow = true;
  foliageMesh.receiveShadow = true;
  const shadeMesh = new THREE.Mesh(
    mergeGeometries(shades, false),
    new THREE.MeshBasicMaterial({
      map: shadeTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 1.0,
    })
  );
  shadeMesh.renderOrder = 1;
  group.add(woodMesh, foliageMesh, shadeMesh);
  for (const g of [...wood, ...foliage, ...shades]) g.dispose();
  return group;
}
