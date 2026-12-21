// Crisp, hand-drawn country flag badges for the stall nameplates, directory and memorial sheet.
// Flags are painted with canvas vector shapes (never Unicode flag emoji, which show up as plain
// letters like "US" or blurry glyphs on Linux, Windows and some browsers) and framed with a thin
// brass/gold border to match the barn's brass nameplates.
import { flagSpec, isCountryCode, countryName } from "../shared/countries.js";

const cache = new Map();
const listeners = new Set();

const C = (hex) => "#" + hex;

function star(ctx, cx, cy, r, color, rot = -Math.PI / 2, points = 5) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i += 1) {
    const rr = i % 2 === 0 ? r : r * 0.382;
    const a = rot + (i * Math.PI) / points;
    const x = cx + Math.cos(a) * rr;
    const y = cy + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function disc(ctx, cx, cy, r, color) {
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

function poly(ctx, pts, color) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function rect(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function hstripes(ctx, w, h, colors, ratios) {
  const rs = ratios || colors.map(() => 1);
  const total = rs.reduce((a, b) => a + b, 0);
  let y = 0;
  colors.forEach((c, i) => {
    const sh = (h * rs[i]) / total;
    rect(ctx, 0, y, w, sh + 0.5, C(c));
    y += sh;
  });
}

function vstripes(ctx, w, h, colors, ratios) {
  const rs = ratios || colors.map(() => 1);
  const total = rs.reduce((a, b) => a + b, 0);
  let x = 0;
  colors.forEach((c, i) => {
    const sw = (w * rs[i]) / total;
    rect(ctx, x, 0, sw + 0.5, h, C(c));
    x += sw;
  });
}

// Crescent opening to the right, optionally with a star beside it.
function crescent(ctx, cx, cy, r, color, bg) {
  disc(ctx, cx, cy, r, color);
  disc(ctx, cx + r * 0.28, cy, r * 0.8, bg);
}

function crescentStar(ctx, cx, cy, r, color, bg, starScale = 0.45, gap = 1.25) {
  crescent(ctx, cx, cy, r, color, bg);
  star(ctx, cx + r * gap, cy, r * starScale, color);
}

function triangleLeft(ctx, w, h, frac, color) {
  poly(ctx, [[0, 0], [w * frac, h / 2], [0, h]], color);
}

function unionJack(ctx, x, y, w, h) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  rect(ctx, x, y, w, h, "#012169");
  ctx.lineCap = "butt";
  // White saltire, then red saltire with the pinwheel offset.
  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = h * 0.2;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w, y + h);
  ctx.moveTo(x + w, y);
  ctx.lineTo(x, y + h);
  ctx.stroke();
  ctx.strokeStyle = "#C8102E";
  ctx.lineWidth = h * 0.067;
  const o = h * 0.055;
  ctx.beginPath();
  // counterchanged diagonals
  ctx.moveTo(x, y + o); ctx.lineTo(x + w / 2, y + h / 2 + o);
  ctx.moveTo(x + w / 2, y + h / 2 - o); ctx.lineTo(x + w, y - o);
  ctx.moveTo(x, y + h - o); ctx.lineTo(x + w / 2, y + h / 2 - o);
  ctx.moveTo(x + w / 2, y + h / 2 + o); ctx.lineTo(x + w, y + h + o);
  ctx.stroke();
  rect(ctx, x + w / 2 - w * 0.1, y, w * 0.2, h, "#FFFFFF");
  rect(ctx, x, y + h / 2 - h * 0.1667, w, h * 0.3334, "#FFFFFF");
  rect(ctx, x + w / 2 - w * 0.06, y, w * 0.12, h, "#C8102E");
  rect(ctx, x, y + h / 2 - h * 0.1, w, h * 0.2, "#C8102E");
  ctx.restore();
}

function nordic(ctx, w, h, field, cross, inner) {
  rect(ctx, 0, 0, w, h, C(field));
  const cx = w * 0.36;
  const t = h * 0.2;
  rect(ctx, cx - t / 2, 0, t, h, C(cross));
  rect(ctx, 0, h / 2 - t / 2, w, t, C(cross));
  if (inner) {
    const t2 = t * 0.5;
    rect(ctx, cx - t2 / 2, 0, t2, h, C(inner));
    rect(ctx, 0, h / 2 - t2 / 2, w, t2, C(inner));
  }
}

function mapleLeaf(ctx, cx, cy, s, color) {
  // Simplified maple leaf silhouette (half outline, mirrored).
  const half = [
    [0, -1.0], [0.1, -0.72], [0.3, -0.8], [0.26, -0.52], [0.56, -0.6], [0.46, -0.34],
    [0.78, -0.36], [0.66, -0.12], [0.84, 0.02], [0.5, 0.16], [0.56, 0.34], [0.12, 0.26],
    [0.1, 0.42], [0.05, 0.42], [0.07, 1.0], [0, 1.0],
  ];
  ctx.beginPath();
  half.forEach(([x, y], i) => (i ? ctx.lineTo(cx + x * s, cy + y * s) : ctx.moveTo(cx + x * s, cy + y * s)));
  for (let i = half.length - 1; i >= 0; i -= 1) ctx.lineTo(cx - half[i][0] * s, cy + half[i][1] * s);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function southernCross(ctx, pts, r, color, extra) {
  for (const [x, y, k] of pts) star(ctx, x, y, r * (k || 1), color, -Math.PI / 2, 7);
  if (extra) star(ctx, extra[0], extra[1], r * 0.55, color, -Math.PI / 2, 5);
}

function ring(ctx, cx, cy, r, lw, color) {
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.lineWidth = lw;
  ctx.strokeStyle = color;
  ctx.stroke();
}

// Draws the flag artwork for `code` into the rectangle (0,0)-(w,h).
function paint(ctx, code, w, h) {
  const spec = flagSpec(code);
  const [kind, a, b] = spec.split(":");
  const list = (s) => (s || "").split(",");
  const cx = w / 2;
  const cy = h / 2;
  switch (kind) {
    case "h": return hstripes(ctx, w, h, list(a));
    case "v": return vstripes(ctx, w, h, list(a));
    case "hr": return hstripes(ctx, w, h, list(a), list(b).map(Number));
    case "vr": return vstripes(ctx, w, h, list(a), list(b).map(Number));
    case "nordic": return nordic(ctx, w, h, a, b, spec.split(":")[3]);
    case "serrated": {
      const [l, r] = list(a);
      rect(ctx, 0, 0, w, h, C(r));
      const teeth = Number(b) || 5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w * 0.25, 0);
      for (let i = 0; i < teeth; i += 1) {
        ctx.lineTo(w * 0.36, ((i + 0.5) * h) / teeth);
        ctx.lineTo(w * 0.25, ((i + 1) * h) / teeth);
      }
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fillStyle = C(l);
      ctx.fill();
      return;
    }
    case "benin":
      rect(ctx, 0, 0, w * 0.4, h, C(list(a)[0]));
      rect(ctx, w * 0.4, 0, w, h / 2, C(list(a)[1]));
      rect(ctx, w * 0.4, h / 2, w, h / 2, C(list(a)[2]));
      return;
    default:
      break;
  }
  const S = SPECIAL[kind];
  if (S) S(ctx, w, h, cx, cy);
  else rect(ctx, 0, 0, w, h, "#f4e6c4");
}

const SPECIAL = {
  us(ctx, w, h) {
    for (let i = 0; i < 13; i += 1) rect(ctx, 0, (i * h) / 13, w, h / 13 + 0.4, i % 2 ? "#FFFFFF" : "#B22234");
    const cw = w * 0.4;
    const ch = (h * 7) / 13;
    rect(ctx, 0, 0, cw, ch, "#3C3B6E");
    for (let row = 0; row < 9; row += 1) {
      const n = row % 2 === 0 ? 6 : 5;
      for (let k = 0; k < n; k += 1) {
        const x = ((row % 2 === 0 ? k * 2 + 1 : k * 2 + 2) * cw) / 12;
        const y = ((row + 1) * ch) / 10;
        star(ctx, x, y, h * 0.036, "#FFFFFF");
      }
    }
  },
  gb(ctx, w, h) { unionJack(ctx, 0, 0, w, h); },
  ca(ctx, w, h, cx, cy) {
    vstripes(ctx, w, h, ["D52B1E", "FFFFFF", "D52B1E"], [1, 2, 1]);
    mapleLeaf(ctx, cx, cy + h * 0.02, h * 0.4, "#D52B1E");
  },
  au(ctx, w, h) {
    rect(ctx, 0, 0, w, h, "#012169");
    unionJack(ctx, 0, 0, w / 2, h / 2);
    star(ctx, w * 0.25, h * 0.75, h * 0.13, "#FFFFFF", -Math.PI / 2, 7);
    southernCross(ctx, [
      [w * 0.75, h * 0.17], [w * 0.75, h * 0.83], [w * 0.6, h * 0.47], [w * 0.9, h * 0.4, 0.85],
    ], h * 0.075, "#FFFFFF", [w * 0.82, h * 0.58]);
  },
  nz(ctx, w, h) {
    rect(ctx, 0, 0, w, h, "#012169");
    unionJack(ctx, 0, 0, w / 2, h / 2);
    for (const [x, y, k] of [[0.75, 0.2], [0.75, 0.8], [0.63, 0.5, 0.85], [0.86, 0.42, 0.9]]) {
      star(ctx, w * x, h * y, h * 0.12 * (k || 1), "#FFFFFF", -Math.PI / 2, 5);
      star(ctx, w * x, h * y, h * 0.075 * (k || 1), "#CC142B", -Math.PI / 2, 5);
    }
  },
  jp(ctx, w, h, cx, cy) { rect(ctx, 0, 0, w, h, "#FFFFFF"); disc(ctx, cx, cy, h * 0.3, "#BC002D"); },
  bd(ctx, w, h) { rect(ctx, 0, 0, w, h, "#006A4E"); disc(ctx, w * 0.45, h / 2, h * 0.3, "#F42A41"); },
  pw(ctx, w, h) { rect(ctx, 0, 0, w, h, "#4AADD6"); disc(ctx, w * 0.42, h / 2, h * 0.3, "#FFDE00"); },
  fr() {},
  br(ctx, w, h, cx, cy) {
    rect(ctx, 0, 0, w, h, "#009C3B");
    poly(ctx, [[w * 0.06, cy], [cx, h * 0.1], [w * 0.94, cy], [cx, h * 0.9]], "#FFDF00");
    disc(ctx, cx, cy, h * 0.25, "#002776");
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, h * 0.25, 0, Math.PI * 2); ctx.clip();
    ctx.strokeStyle = "#FFFFFF"; ctx.lineWidth = h * 0.05;
    ctx.beginPath(); ctx.arc(cx, cy + h * 0.55, h * 0.62, Math.PI * 1.2, Math.PI * 1.8); ctx.stroke();
    ctx.restore();
  },
  mx(ctx, w, h, cx, cy) {
    vstripes(ctx, w, h, ["006847", "FFFFFF", "CE1126"]);
    disc(ctx, cx, cy - h * 0.02, h * 0.15, "#8B5A2B");
    disc(ctx, cx - h * 0.05, cy - h * 0.05, h * 0.06, "#3E7C4F");
    ctx.strokeStyle = "#2E7D32"; ctx.lineWidth = h * 0.035;
    ctx.beginPath(); ctx.arc(cx, cy + h * 0.04, h * 0.2, 0.25, Math.PI - 0.25); ctx.stroke();
  },
  ch(ctx, w, h, cx, cy) {
    rect(ctx, 0, 0, w, h, "#DA291C");
    rect(ctx, cx - h * 0.1, cy - h * 0.3, h * 0.2, h * 0.6, "#FFFFFF");
    rect(ctx, cx - h * 0.3, cy - h * 0.1, h * 0.6, h * 0.2, "#FFFFFF");
  },
  ge(ctx, w, h, cx, cy) {
    rect(ctx, 0, 0, w, h, "#FFFFFF");
    rect(ctx, cx - w * 0.07, 0, w * 0.14, h, "#FF0000");
    rect(ctx, 0, cy - h * 0.1, w, h * 0.2, "#FF0000");
    for (const [x, y] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) {
      const px = w * x, py = h * y;
      rect(ctx, px - w * 0.02, py - h * 0.13, w * 0.04, h * 0.26, "#FF0000");
      rect(ctx, px - w * 0.065, py - h * 0.03, w * 0.13, h * 0.06, "#FF0000");
    }
  },
  gr(ctx, w, h) {
    for (let i = 0; i < 9; i += 1) rect(ctx, 0, (i * h) / 9, w, h / 9 + 0.4, i % 2 ? "#FFFFFF" : "#0D5EAF");
    const s = (h * 5) / 9;
    rect(ctx, 0, 0, s, s, "#0D5EAF");
    rect(ctx, s * 0.4, 0, s * 0.2, s, "#FFFFFF");
    rect(ctx, 0, s * 0.4, s, s * 0.2, "#FFFFFF");
  },
  to(ctx, w, h) {
    rect(ctx, 0, 0, w, h, "#C10000");
    const s = h * 0.5;
    rect(ctx, 0, 0, w * 0.4, s, "#FFFFFF");
    rect(ctx, w * 0.2 - w * 0.025, s * 0.18, w * 0.05, s * 0.64, "#C10000");
    rect(ctx, w * 0.2 - w * 0.075, s * 0.4, w * 0.15, s * 0.16, "#C10000");
  },
  tr(ctx, w, h, cx, cy) { rect(ctx, 0, 0, w, h, "#E30A17"); crescentStar(ctx, w * 0.4, cy, h * 0.25, "#FFFFFF", "#E30A17"); },
  tn(ctx, w, h, cx, cy) {
    rect(ctx, 0, 0, w, h, "#E70013"); disc(ctx, cx, cy, h * 0.3, "#FFFFFF");
    crescentStar(ctx, cx - h * 0.02, cy, h * 0.2, "#E70013", "#FFFFFF", 0.45, 1.1);
  },
  pk(ctx, w, h, cx, cy) {
    rect(ctx, 0, 0, w, h, "#01411C"); rect(ctx, 0, 0, w * 0.25, h, "#FFFFFF");
    crescentStar(ctx, w * 0.62, cy + h * 0.03, h * 0.27, "#FFFFFF", "#01411C", 0.4, 1.2);
  },
  dz(ctx, w, h, cx, cy) {
    vstripes(ctx, w, h, ["006233", "FFFFFF"]);
    crescent(ctx, cx, cy, h * 0.28, "#D21034", "#006233");
    disc(ctx, cx + h * 0.2, cy, h * 0.24, "#D21034");
    disc(ctx, cx + h * 0.13, cy, h * 0.2, "#FFFFFF");
    star(ctx, cx + h * 0.2, cy, h * 0.12, "#D21034");
  },
  mr(ctx, w, h, cx, cy) {
    rect(ctx, 0, 0, w, h, "#00A95C");
    crescent(ctx, cx, cy - h * 0.05, h * 0.27, "#FFD700", "#00A95C");
    ctx.save(); ctx.translate(cx, cy - h * 0.1); ctx.rotate(Math.PI); star(ctx, 0, 0, h * 0.1, "#FFD700"); ctx.restore();
    // flip crescent to open upward
    rect(ctx, 0, 0, w, 0, "#00A95C");
  },
  mv(ctx, w, h, cx, cy) { rect(ctx, 0, 0, w, h, "#D21034"); rect(ctx, w * 0.25, h * 0.25, w * 0.5, h * 0.5, "#007E3A"); crescent(ctx, cx + h * 0.03, cy, h * 0.15, "#FFFFFF", "#007E3A"); },
  my(ctx, w, h) {
    for (let i = 0; i < 14; i += 1) rect(ctx, 0, (i * h) / 14, w, h / 14 + 0.4, i % 2 ? "#FFFFFF" : "#CC0001");
    rect(ctx, 0, 0, w * 0.5, (h * 8) / 14, "#010066");
    crescent(ctx, w * 0.2, h * 0.285, h * 0.17, "#FFCC00", "#010066");
    star(ctx, w * 0.34, h * 0.285, h * 0.12, "#FFCC00", 0, 14);
  },
  sg(ctx, w, h) {
    hstripes(ctx, w, h, ["EF3340", "FFFFFF"]);
    crescent(ctx, w * 0.2, h * 0.25, h * 0.16, "#FFFFFF", "#EF3340");
    for (let i = 0; i < 5; i += 1) {
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
      star(ctx, w * 0.3 + Math.cos(a) * h * 0.1, h * 0.25 + Math.sin(a) * h * 0.1, h * 0.035, "#FFFFFF");
    }
  },
  az(ctx, w, h, cx, cy) {
    hstripes(ctx, w, h, ["00B5E2", "EF3340", "509E2F"]);
    crescent(ctx, cx - w * 0.01, cy, h * 0.16, "#FFFFFF", "#EF3340");
    star(ctx, cx + w * 0.06, cy, h * 0.08, "#FFFFFF", 0, 8);
  },
  uz(ctx, w, h) {
    hstripes(ctx, w, h, ["0099B5", "CE1126", "FFFFFF", "CE1126", "1EB53A"], [5, 0.6, 4, 0.6, 5]);
    crescent(ctx, w * 0.14, h * 0.17, h * 0.1, "#FFFFFF", "#0099B5");
    for (let r = 0; r < 3; r += 1) for (let k = 0; k < (r === 0 ? 3 : r === 1 ? 4 : 5); k += 1)
      star(ctx, w * (0.25 + k * 0.045 + (r === 0 ? 0.03 : 0)), h * (0.07 + r * 0.09), h * 0.025, "#FFFFFF");
  },
  tm(ctx, w, h) {
    rect(ctx, 0, 0, w, h, "#28AE66");
    rect(ctx, w * 0.14, 0, w * 0.1, h, "#C8323C");
    crescent(ctx, w * 0.36, h * 0.25, h * 0.13, "#FFFFFF", "#28AE66");
    for (let i = 0; i < 5; i += 1) star(ctx, w * (0.42 + (i % 2) * 0.05), h * (0.12 + i * 0.06), h * 0.025, "#FFFFFF");
  },
  ly(ctx, w, h, cx, cy) {
    hstripes(ctx, w, h, ["E70013", "000000", "239E46"], [1, 2, 1]);
    crescent(ctx, cx - w * 0.01, cy, h * 0.16, "#FFFFFF", "#000000");
    star(ctx, cx + w * 0.05, cy, h * 0.08, "#FFFFFF");
  },
  cn(ctx, w, h) {
    rect(ctx, 0, 0, w, h, "#EE1C25");
    star(ctx, w / 6, h * 0.25, h * 0.15, "#FFFF00");
    for (const [x, y] of [[0.33, 0.1], [0.4, 0.2], [0.4, 0.35], [0.33, 0.45]]) star(ctx, w * x, h * y, h * 0.05, "#FFFF00");
  },
  vn(ctx, w, h, cx, cy) { rect(ctx, 0, 0, w, h, "#DA251D"); star(ctx, cx, cy, h * 0.3, "#FFFF00"); },
  ma(ctx, w, h, cx, cy) {
    rect(ctx, 0, 0, w, h, "#C1272D");
    ctx.beginPath();
    for (let i = 0; i < 5; i += 1) {
      const a = -Math.PI / 2 + (i * 4 * Math.PI) / 5;
      const x = cx + Math.cos(a) * h * 0.27, y = cy + Math.sin(a) * h * 0.27;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.closePath(); ctx.lineWidth = h * 0.045; ctx.strokeStyle = "#006233"; ctx.stroke();
  },
  so(ctx, w, h, cx, cy) { rect(ctx, 0, 0, w, h, "#4189DD"); star(ctx, cx, cy, h * 0.28, "#FFFFFF"); },
  il(ctx, w, h, cx, cy) {
    rect(ctx, 0, 0, w, h, "#FFFFFF");
    rect(ctx, 0, h * 0.1, w, h * 0.13, "#0038B8");
    rect(ctx, 0, h * 0.77, w, h * 0.13, "#0038B8");
    const r = h * 0.2;
    ctx.lineWidth = h * 0.035; ctx.strokeStyle = "#0038B8";
    for (const flip of [0, Math.PI]) {
      ctx.beginPath();
      for (let i = 0; i < 3; i += 1) {
        const a = flip - Math.PI / 2 + (i * 2 * Math.PI) / 3;
        const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.closePath(); ctx.stroke();
    }
  },
  kr(ctx, w, h, cx, cy) {
    rect(ctx, 0, 0, w, h, "#FFFFFF");
    const r = h * 0.25;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(-Math.PI * 0.31);
    ctx.beginPath(); ctx.arc(0, 0, r, Math.PI, 0); ctx.fillStyle = "#CD2E3A"; ctx.fill();
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI); ctx.fillStyle = "#0047A0"; ctx.fill();
    disc(ctx, -r / 2, 0, r / 2, "#CD2E3A");
    disc(ctx, r / 2, 0, r / 2, "#0047A0");
    ctx.restore();
    const trigram = (tx, ty, ang, bars) => {
      ctx.save(); ctx.translate(tx, ty); ctx.rotate(ang);
      bars.forEach((solid, i) => {
        const y = (i - 1) * h * 0.06;
        if (solid) rect(ctx, -w * 0.07, y - h * 0.018, w * 0.14, h * 0.036, "#000000");
        else {
          rect(ctx, -w * 0.07, y - h * 0.018, w * 0.06, h * 0.036, "#000000");
          rect(ctx, w * 0.01, y - h * 0.018, w * 0.06, h * 0.036, "#000000");
        }
      });
      ctx.restore();
    };
    trigram(w * 0.2, h * 0.25, -Math.PI * 0.3, [1, 1, 1]);
    trigram(w * 0.8, h * 0.75, -Math.PI * 0.3, [0, 0, 0]);
    trigram(w * 0.8, h * 0.25, Math.PI * 0.3, [0, 1, 0]);
    trigram(w * 0.2, h * 0.75, Math.PI * 0.3, [1, 0, 1]);
  },
  in(ctx, w, h, cx, cy) {
    hstripes(ctx, w, h, ["FF9933", "FFFFFF", "138808"]);
    ring(ctx, cx, cy, h * 0.13, h * 0.025, "#000080");
    for (let i = 0; i < 24; i += 1) {
      const a = (i * Math.PI) / 12;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * h * 0.13, cy + Math.sin(a) * h * 0.13);
      ctx.lineWidth = 1; ctx.strokeStyle = "#000080"; ctx.stroke();
    }
  },
  ne(ctx, w, h, cx, cy) { hstripes(ctx, w, h, ["E05206", "FFFFFF", "0DB02B"]);
    disc(ctx, cx, cy, h * 0.12, "#E05206");
  },
  gh(ctx, w, h, cx, cy) { hstripes(ctx, w, h, ["CE1126", "FCD116", "006B3F"]); star(ctx, cx, cy, h * 0.15, "#000000"); },
  bf(ctx, w, h, cx, cy) { hstripes(ctx, w, h, ["EF2B2D", "009E49"]); star(ctx, cx, cy, h * 0.17, "#FCD116"); },
  sn(ctx, w, h, cx, cy) { vstripes(ctx, w, h, ["00853F", "FDEF42", "E31B23"]); star(ctx, cx, cy, h * 0.16, "#00853F"); },
  cm(ctx, w, h, cx, cy) { vstripes(ctx, w, h, ["007A5E", "CE1126", "FCD116"]); star(ctx, cx, cy, h * 0.16, "#FCD116"); },
  mm(ctx, w, h, cx, cy) { hstripes(ctx, w, h, ["FECB00", "34B233", "EA2839"]); star(ctx, cx, cy + h * 0.04, h * 0.3, "#FFFFFF"); },
  et(ctx, w, h, cx, cy) {
    hstripes(ctx, w, h, ["078930", "FCDD09", "DA121A"]);
    disc(ctx, cx, cy, h * 0.25, "#0F47AF");
    ctx.beginPath();
    for (let i = 0; i < 5; i += 1) {
      const a = -Math.PI / 2 + (i * 4 * Math.PI) / 5;
      const x = cx + Math.cos(a) * h * 0.19, y = cy + Math.sin(a) * h * 0.19;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.closePath(); ctx.lineWidth = h * 0.03; ctx.strokeStyle = "#FCDD09"; ctx.stroke();
  },
  kp(ctx, w, h) {
    hstripes(ctx, w, h, ["024FA2", "FFFFFF", "ED1C27", "FFFFFF", "024FA2"], [1, 0.25, 4, 0.25, 1]);
    disc(ctx, w / 3, h / 2, h * 0.22, "#FFFFFF");
    star(ctx, w / 3, h / 2, h * 0.2, "#ED1C27");
  },
  tg(ctx, w, h) {
    for (let i = 0; i < 5; i += 1) rect(ctx, 0, (i * h) / 5, w, h / 5 + 0.4, i % 2 ? "#FFCE00" : "#006A4E");
    const s = (h * 3) / 5;
    rect(ctx, 0, 0, w * 0.4, s, "#D21034");
    star(ctx, w * 0.2, s / 2, s * 0.32, "#FFFFFF");
  },
  gw(ctx, w, h) {
    rect(ctx, 0, 0, w * 0.36, h, "#CE1126");
    rect(ctx, w * 0.36, 0, w, h / 2, "#FCD116");
    rect(ctx, w * 0.36, h / 2, w, h / 2, "#009E49");
    star(ctx, w * 0.18, h / 2, h * 0.17, "#000000");
  },
  lr(ctx, w, h) {
    for (let i = 0; i < 11; i += 1) rect(ctx, 0, (i * h) / 11, w, h / 11 + 0.4, i % 2 ? "#FFFFFF" : "#BF0A30");
    const s = (h * 5) / 11;
    rect(ctx, 0, 0, w * 0.3, s, "#002868");
    star(ctx, w * 0.15, s / 2, s * 0.32, "#FFFFFF");
  },
  cl(ctx, w, h) {
    rect(ctx, 0, 0, w, h / 2, "#FFFFFF"); rect(ctx, 0, h / 2, w, h / 2, "#D52B1E");
    rect(ctx, 0, 0, w / 3, h / 2, "#0039A6");
    star(ctx, w / 6, h / 4, h * 0.15, "#FFFFFF");
  },
  tw(ctx, w, h) {
    rect(ctx, 0, 0, w, h, "#FE0000"); rect(ctx, 0, 0, w / 2, h / 2, "#000095");
    disc(ctx, w / 4, h / 4, h * 0.17, "#FFFFFF");
    star(ctx, w / 4, h / 4, h * 0.15, "#FFFFFF", 0, 12);
    disc(ctx, w / 4, h / 4, h * 0.1, "#000095");
    disc(ctx, w / 4, h / 4, h * 0.085, "#FFFFFF");
  },
  ws(ctx, w, h) {
    rect(ctx, 0, 0, w, h, "#CE1126"); rect(ctx, 0, 0, w / 2, h / 2, "#002B7F");
    for (const [x, y, k] of [[0.25, 0.1], [0.25, 0.38], [0.14, 0.22, 0.8], [0.36, 0.2, 0.8], [0.28, 0.26, 0.5]]) star(ctx, w * x, h * y, h * 0.05 * (k || 1), "#FFFFFF");
  },
  pa(ctx, w, h) {
    rect(ctx, 0, 0, w, h, "#FFFFFF");
    rect(ctx, w / 2, 0, w / 2, h / 2, "#DA121A");
    rect(ctx, 0, h / 2, w / 2, h / 2, "#072357");
    star(ctx, w * 0.25, h * 0.25, h * 0.15, "#072357");
    star(ctx, w * 0.75, h * 0.75, h * 0.15, "#DA121A");
  },
  do(ctx, w, h, cx, cy) {
    rect(ctx, 0, 0, cx, cy, "#002D62"); rect(ctx, cx, 0, cx, cy, "#CE1126");
    rect(ctx, 0, cy, cx, cy, "#CE1126"); rect(ctx, cx, cy, cx, cy, "#002D62");
    rect(ctx, cx - w * 0.05, 0, w * 0.1, h, "#FFFFFF");
    rect(ctx, 0, cy - h * 0.075, w, h * 0.15, "#FFFFFF");
    disc(ctx, cx, cy, h * 0.07, "#00853F");
  },
  cz(ctx, w, h) { rect(ctx, 0, 0, w, h / 2, "#FFFFFF"); rect(ctx, 0, h / 2, w, h / 2, "#D7141A"); triangleLeft(ctx, w, h, 0.5, "#11457E"); },
  ph(ctx, w, h, cx, cy) {
    rect(ctx, 0, 0, w, h / 2, "#0038A8"); rect(ctx, 0, h / 2, w, h / 2, "#CE1126");
    triangleLeft(ctx, w, h, 0.5, "#FFFFFF");
    disc(ctx, w * 0.17, cy, h * 0.1, "#FCD116");
    star(ctx, w * 0.05, h * 0.12, h * 0.06, "#FCD116");
    star(ctx, w * 0.05, h * 0.88, h * 0.06, "#FCD116");
    star(ctx, w * 0.4, cy, h * 0.06, "#FCD116");
  },
  bs(ctx, w, h) { hstripes(ctx, w, h, ["00778B", "FFC72C", "00778B"]); triangleLeft(ctx, w, h, 0.36, "#000000"); },
  sd(ctx, w, h) { hstripes(ctx, w, h, ["D21034", "FFFFFF", "000000"]); triangleLeft(ctx, w, h, 0.34, "#007229"); },
  ss(ctx, w, h) {
    hstripes(ctx, w, h, ["000000", "FFFFFF", "DA121A", "FFFFFF", "078930"], [3, 0.6, 3, 0.6, 3]);
    triangleLeft(ctx, w, h, 0.36, "#0F47AF");
    star(ctx, w * 0.12, h / 2, h * 0.16, "#FCDD09");
  },
  tl(ctx, w, h, cx, cy) {
    rect(ctx, 0, 0, w, h, "#DC241F");
    triangleLeft(ctx, w, h, 0.5, "#FFC726");
    triangleLeft(ctx, w, h, 0.28, "#000000");
    star(ctx, w * 0.09, cy, h * 0.14, "#FFFFFF");
  },
  mz(ctx, w, h, cx, cy) {
    hstripes(ctx, w, h, ["009739", "FFFFFF", "000000", "FFFFFF", "FFD100"], [3, 0.5, 3, 0.5, 3]);
    triangleLeft(ctx, w, h, 0.36, "#D21034");
    star(ctx, w * 0.12, cy, h * 0.14, "#FFD100");
  },
  zw(ctx, w, h) {
    for (const [i, c] of [[0, "319208"], [1, "FFD200"], [2, "DE2010"], [3, "000000"], [4, "DE2010"], [5, "FFD200"], [6, "319208"]]) rect(ctx, 0, (i * h) / 7, w, h / 7 + 0.4, C(c));
    triangleLeft(ctx, w, h, 0.36, "#FFFFFF");
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w * 0.36, h / 2); ctx.lineTo(0, h); ctx.closePath();
    ctx.lineWidth = h * 0.03; ctx.strokeStyle = "#000000"; ctx.stroke();
    star(ctx, w * 0.12, cy_(h), h * 0.17, "#DE2010");
  },
  jo(ctx, w, h, cx, cy) { hstripes(ctx, w, h, ["000000", "FFFFFF", "007A3D"]); triangleLeft(ctx, w, h, 0.36, "#CE1126"); star(ctx, w * 0.12, cy, h * 0.1, "#FFFFFF", 0, 7); },
  ps(ctx, w, h) { hstripes(ctx, w, h, ["000000", "FFFFFF", "007A3D"]); triangleLeft(ctx, w, h, 0.36, "#CE1126"); },
  kw(ctx, w, h) {
    hstripes(ctx, w, h, ["007A3D", "FFFFFF", "CE1126"]);
    poly(ctx, [[0, 0], [w * 0.25, h / 3], [w * 0.25, (h * 2) / 3], [0, h]], "#000000");
  },
  ae(ctx, w, h) { rect(ctx, 0, 0, w, h / 3, "#00732F"); rect(ctx, 0, h / 3, w, h / 3, "#FFFFFF"); rect(ctx, 0, (h * 2) / 3, w, h / 3, "#000000"); rect(ctx, 0, 0, w * 0.25, h, "#FF0000"); },
  om(ctx, w, h) { rect(ctx, 0, 0, w, h / 3, "#FFFFFF"); rect(ctx, 0, h / 3, w, h / 3, "#DB161B"); rect(ctx, 0, (h * 2) / 3, w, h / 3, "#008000"); rect(ctx, 0, 0, w * 0.25, h, "#DB161B"); disc(ctx, w * 0.125, h * 0.17, h * 0.07, "#FFFFFF"); },
  dj(ctx, w, h, cx, cy) { rect(ctx, 0, 0, w, h / 2, "#6AB2E7"); rect(ctx, 0, h / 2, w, h / 2, "#12AD2B"); triangleLeft(ctx, w, h, 0.42, "#FFFFFF"); star(ctx, w * 0.14, cy, h * 0.15, "#D7141A"); },
  cu(ctx, w, h, cx, cy) {
    for (let i = 0; i < 5; i += 1) rect(ctx, 0, (i * h) / 5, w, h / 5 + 0.4, i % 2 ? "#FFFFFF" : "#002A8F");
    triangleLeft(ctx, w, h, 0.4, "#CF142B");
    star(ctx, w * 0.13, cy, h * 0.16, "#FFFFFF");
  },
  pr(ctx, w, h, cx, cy) {
    for (let i = 0; i < 5; i += 1) rect(ctx, 0, (i * h) / 5, w, h / 5 + 0.4, i % 2 ? "#FFFFFF" : "#ED0000");
    triangleLeft(ctx, w, h, 0.42, "#0050F0");
    star(ctx, w * 0.14, cy, h * 0.16, "#FFFFFF");
  },
  za(ctx, w, h) {
    rect(ctx, 0, 0, w, h / 2, "#E03C31");
    rect(ctx, 0, h / 2, w, h / 2, "#001489");
    rect(ctx, 0, h * 0.4, w, h * 0.2, "#FFFFFF");
    poly(ctx, [[0, 0], [w * 0.42, h / 2], [0, h], [0, h * 0.8], [w * 0.27, h / 2], [0, h * 0.2]], "#FFFFFF");
    poly(ctx, [[0, h * 0.1], [w * 0.34, h / 2], [0, h * 0.9]], "#007749");
    poly(ctx, [[0, 0], [w * 0.2, h * 0.3], [w * 0.2, h * 0.7], [0, h], [0, h * 0.86], [w * 0.13, h / 2], [0, h * 0.14]], "#FFB81C");
    poly(ctx, [[0, 0], [w * 0.15, h * 0.33], [w * 0.15, h * 0.67], [0, h]], "#000000");
  },
  jm(ctx, w, h) {
    rect(ctx, 0, 0, w, h, "#009B3A");
    poly(ctx, [[0, 0], [w * 0.12, 0], [w, h * 0.82], [w, h], [w * 0.88, h], [0, h * 0.18]], "#FED100");
    poly(ctx, [[w, 0], [w * 0.88, 0], [0, h * 0.82], [0, h], [w * 0.12, h], [w, h * 0.18]], "#FED100");
    poly(ctx, [[0, h * 0.1], [w * 0.44, h / 2], [0, h * 0.9]], "#000000");
    poly(ctx, [[w, h * 0.1], [w * 0.56, h / 2], [w, h * 0.9]], "#000000");
  },
  gd(ctx, w, h, cx, cy) {
    rect(ctx, 0, 0, w, h, "#CE1126");
    rect(ctx, w * 0.14, h * 0.2, w * 0.72, h * 0.6, "#007A5E");
    poly(ctx, [[w * 0.14, h * 0.2], [cx, cy], [w * 0.14, h * 0.8]], "#FCD116");
    poly(ctx, [[w * 0.86, h * 0.2], [cx, cy], [w * 0.86, h * 0.8]], "#FCD116");
    star(ctx, cx, cy, h * 0.09, "#CE1126");
    star(ctx, cx, h * 0.1, h * 0.06, "#FCD116");
    star(ctx, cx, h * 0.9, h * 0.06, "#FCD116");
  },
  mk(ctx, w, h, cx, cy) {
    rect(ctx, 0, 0, w, h, "#D20000");
    disc(ctx, cx, cy, h * 0.15, "#FFE600");
    ctx.fillStyle = "#FFE600";
    for (let i = 0; i < 8; i += 1) {
      const a = (i * Math.PI) / 4;
      const a1 = a - 0.18, a2 = a + 0.18;
      poly(ctx, [[cx + Math.cos(a1) * h * 0.1, cy + Math.sin(a1) * h * 0.1], [cx + Math.cos(a) * w * 0.6, cy + Math.sin(a) * h * 0.6], [cx + Math.cos(a2) * h * 0.1, cy + Math.sin(a2) * h * 0.1]], "#FFE600");
    }
    disc(ctx, cx, cy, h * 0.15, "#FFE600");
  },
  na(ctx, w, h) {
    poly(ctx, [[0, 0], [w, 0], [0, h]], "#003580");
    poly(ctx, [[w, 0], [w, h], [0, h]], "#009543");
    ctx.lineWidth = h * 0.2; ctx.strokeStyle = "#FFFFFF"; ctx.beginPath(); ctx.moveTo(0, h); ctx.lineTo(w, 0); ctx.stroke();
    ctx.lineWidth = h * 0.13; ctx.strokeStyle = "#D21034"; ctx.beginPath(); ctx.moveTo(0, h); ctx.lineTo(w, 0); ctx.stroke();
    star(ctx, w * 0.2, h * 0.3, h * 0.14, "#FFCE00", 0, 12);
  },
  tz(ctx, w, h) {
    poly(ctx, [[0, 0], [w, 0], [0, h]], "#1EB53A");
    poly(ctx, [[w, 0], [w, h], [0, h]], "#00A3DD");
    ctx.lineWidth = h * 0.36; ctx.strokeStyle = "#FCD116"; ctx.beginPath(); ctx.moveTo(0, h); ctx.lineTo(w, 0); ctx.stroke();
    ctx.lineWidth = h * 0.24; ctx.strokeStyle = "#000000"; ctx.beginPath(); ctx.moveTo(0, h); ctx.lineTo(w, 0); ctx.stroke();
  },
  cg(ctx, w, h) {
    poly(ctx, [[0, 0], [w, 0], [0, h]], "#009543");
    poly(ctx, [[w, 0], [w, h], [0, h]], "#DC241F");
    ctx.lineWidth = h * 0.3; ctx.strokeStyle = "#FBDE4A"; ctx.beginPath(); ctx.moveTo(0, h); ctx.lineTo(w, 0); ctx.stroke();
  },
  cd(ctx, w, h) {
    rect(ctx, 0, 0, w, h, "#007FFF");
    ctx.lineWidth = h * 0.3; ctx.strokeStyle = "#F7D618"; ctx.beginPath(); ctx.moveTo(0, h); ctx.lineTo(w, 0); ctx.stroke();
    ctx.lineWidth = h * 0.2; ctx.strokeStyle = "#CE1021"; ctx.beginPath(); ctx.moveTo(0, h); ctx.lineTo(w, 0); ctx.stroke();
    star(ctx, w * 0.17, h * 0.24, h * 0.16, "#F7D618");
  },
  kn(ctx, w, h) {
    poly(ctx, [[0, 0], [w, 0], [0, h]], "#009E49");
    poly(ctx, [[w, 0], [w, h], [0, h]], "#CE1126");
    ctx.lineWidth = h * 0.4; ctx.strokeStyle = "#FCD116"; ctx.beginPath(); ctx.moveTo(0, h); ctx.lineTo(w, 0); ctx.stroke();
    ctx.lineWidth = h * 0.3; ctx.strokeStyle = "#000000"; ctx.beginPath(); ctx.moveTo(0, h); ctx.lineTo(w, 0); ctx.stroke();
    star(ctx, w * 0.36, h * 0.66, h * 0.1, "#FFFFFF");
    star(ctx, w * 0.64, h * 0.34, h * 0.1, "#FFFFFF");
  },
  tt(ctx, w, h) {
    rect(ctx, 0, 0, w, h, "#CE1126");
    ctx.lineWidth = h * 0.36; ctx.strokeStyle = "#FFFFFF"; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w, h); ctx.stroke();
    ctx.lineWidth = h * 0.24; ctx.strokeStyle = "#000000"; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w, h); ctx.stroke();
  },
  bn(ctx, w, h) {
    rect(ctx, 0, 0, w, h, "#F7E017");
    ctx.lineWidth = h * 0.22; ctx.strokeStyle = "#FFFFFF"; ctx.beginPath(); ctx.moveTo(0, h * 0.2); ctx.lineTo(w, h * 0.8); ctx.stroke();
    ctx.lineWidth = h * 0.2; ctx.strokeStyle = "#000000"; ctx.beginPath(); ctx.moveTo(0, h * 0.38); ctx.lineTo(w, h * 0.98); ctx.stroke();
    disc(ctx, w / 2, h / 2, h * 0.15, "#CF1126");
  },
  bt(ctx, w, h) {
    poly(ctx, [[0, 0], [w, 0], [0, h]], "#FFCC33");
    poly(ctx, [[w, 0], [w, h], [0, h]], "#FF4E12");
    disc(ctx, w / 2, h / 2, h * 0.18, "#FFFFFF");
  },
  pg(ctx, w, h) {
    poly(ctx, [[0, 0], [w, 0], [w, h]], "#CE1126");
    poly(ctx, [[0, 0], [0, h], [w, h]], "#000000");
    star(ctx, w * 0.25, h * 0.55, h * 0.1, "#FFFFFF");
    for (const [x, y] of [[0.72, 0.2], [0.84, 0.42], [0.66, 0.5], [0.78, 0.74], [0.72, 0.36]]) star(ctx, w * x, h * y, h * 0.045, "#FFFFFF");
  },
  sb(ctx, w, h) {
    poly(ctx, [[0, 0], [w, 0], [0, h]], "#0051BA");
    poly(ctx, [[w, 0], [w, h], [0, h]], "#215B33");
    ctx.lineWidth = h * 0.1; ctx.strokeStyle = "#FCD116"; ctx.beginPath(); ctx.moveTo(0, h); ctx.lineTo(w, 0); ctx.stroke();
    for (const [x, y] of [[0.12, 0.12], [0.3, 0.12], [0.21, 0.3], [0.12, 0.46], [0.3, 0.46]]) star(ctx, w * x, h * y, h * 0.05, "#FFFFFF");
  },
  sc(ctx, w, h) {
    const cols = ["003F87", "FCD856", "D62828", "FFFFFF", "007A3D"];
    const tips = [[0, 0], [w * 0.33, 0], [w * 0.67, 0], [w, 0], [w, h], [w * 0.5, h]];
    // Draw wedges from bottom-left.
    const rays = [[w, 0], [w, h * 0.5], [w, h], [w * 0.5, h]];
    poly(ctx, [[0, h], [w, 0], [w, h * 0.0]], C(cols[0]));
    poly(ctx, [[0, h], [0, 0], [w * 0.33, 0]], C(cols[0]));
    poly(ctx, [[0, h], [w * 0.33, 0], [w * 0.67, 0]], C(cols[1]));
    poly(ctx, [[0, h], [w * 0.67, 0], [w, 0]], C(cols[2]));
    poly(ctx, [[0, h], [w, 0], [w, h * 0.5]], C(cols[2]));
    poly(ctx, [[0, h], [w, h * 0.5], [w, h]], C(cols[3]));
    poly(ctx, [[0, h], [w, h], [w * 0.5, h]], C(cols[4]));
    void tips; void rays;
  },
  gy(ctx, w, h) {
    rect(ctx, 0, 0, w, h, "#009E49");
    poly(ctx, [[0, 0], [w, h / 2], [0, h]], "#FFFFFF");
    poly(ctx, [[0, h * 0.06], [w * 0.94, h / 2], [0, h * 0.94]], "#FCD116");
    triangleLeft(ctx, w, h, 0.45, "#000000");
    poly(ctx, [[0, h * 0.08], [w * 0.4, h / 2], [0, h * 0.92]], "#CE1126");
  },
  vu(ctx, w, h, cx, cy) {
    rect(ctx, 0, 0, w, h / 2, "#D21034");
    rect(ctx, 0, h / 2, w, h / 2, "#009543");
    poly(ctx, [[0, 0], [w * 0.36, h / 2], [0, h]], "#000000");
    ctx.strokeStyle = "#FDCE12"; ctx.lineWidth = h * 0.07;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w * 0.36, h * 0.44); ctx.lineTo(w, h * 0.44);
    ctx.moveTo(0, h); ctx.lineTo(w * 0.36, h * 0.56); ctx.lineTo(w, h * 0.56); ctx.stroke();
    ctx.strokeStyle = "#000000"; ctx.lineWidth = h * 0.1;
    ctx.beginPath(); ctx.moveTo(0, h * 0.44); ctx.lineTo(w * 0.3, h * 0.44); ctx.lineTo(w * 0.3, h * 0.56); ctx.lineTo(0, h * 0.56); ctx.stroke();
    disc(ctx, w * 0.15, cy, h * 0.08, "#FDCE12");
  },
  er(ctx, w, h) {
    poly(ctx, [[0, 0], [w, h / 2], [0, h]], "#EA0437");
    poly(ctx, [[0, 0], [w, 0], [w, h / 2]], "#12AD2B");
    poly(ctx, [[0, h], [w, h / 2], [w, h]], "#4189DD");
    ring(ctx, w * 0.27, h / 2, h * 0.16, h * 0.03, "#FFC726");
  },
  ba(ctx, w, h) {
    rect(ctx, 0, 0, w, h, "#002395");
    poly(ctx, [[w * 0.3, 0], [w * 0.8, 0], [w * 0.8, h]], "#FECB00");
    for (let i = 0; i < 7; i += 1) star(ctx, w * (0.27 + i * 0.075), h * (-0.02 + i * 0.15), h * 0.05, "#FFFFFF");
  },
  np(ctx, w, h) {
    rect(ctx, 0, 0, w, h, "#FFFFFF");
    poly(ctx, [[w * 0.2, h * 0.04], [w * 0.72, h * 0.44], [w * 0.4, h * 0.44], [w * 0.76, h * 0.96], [w * 0.2, h * 0.96]], "#DC143C");
    ctx.lineWidth = h * 0.035; ctx.strokeStyle = "#003893"; ctx.stroke();
    disc(ctx, w * 0.36, h * 0.27, h * 0.07, "#FFFFFF");
    star(ctx, w * 0.4, h * 0.72, h * 0.1, "#FFFFFF", 0, 12);
  },
  lk(ctx, w, h) {
    rect(ctx, 0, 0, w, h, "#FFBE29");
    rect(ctx, w * 0.06, h * 0.08, w * 0.1, h * 0.84, "#00534E");
    rect(ctx, w * 0.18, h * 0.08, w * 0.1, h * 0.84, "#EB7400");
    rect(ctx, w * 0.32, h * 0.08, w * 0.62, h * 0.84, "#8D153A");
    disc(ctx, w * 0.62, h / 2, h * 0.17, "#FFBE29");
  },
  la(ctx, w, h, cx, cy) { hstripes(ctx, w, h, ["CE1126", "002868", "CE1126"], [1, 2, 1]); disc(ctx, cx, cy, h * 0.2, "#FFFFFF"); },
  th() {},
  kh(ctx, w, h, cx, cy) {
    hstripes(ctx, w, h, ["032EA1", "E00025", "032EA1"], [1, 2, 1]);
    rect(ctx, cx - w * 0.13, cy + h * 0.1, w * 0.26, h * 0.05, "#FFFFFF");
    rect(ctx, cx - w * 0.1, cy - h * 0.02, w * 0.2, h * 0.12, "#FFFFFF");
    poly(ctx, [[cx, cy - h * 0.2], [cx - w * 0.05, cy - h * 0.02], [cx + w * 0.05, cy - h * 0.02]], "#FFFFFF");
    rect(ctx, cx - w * 0.07, cy - h * 0.1, w * 0.03, h * 0.08, "#FFFFFF");
    rect(ctx, cx + w * 0.04, cy - h * 0.1, w * 0.03, h * 0.08, "#FFFFFF");
  },
  lb(ctx, w, h, cx, cy) {
    hstripes(ctx, w, h, ["EE161F", "FFFFFF", "EE161F"], [1, 2, 1]);
    poly(ctx, [[cx, cy - h * 0.26], [cx - w * 0.04, cy - h * 0.1], [cx - w * 0.11, cy + h * 0.08], [cx - w * 0.02, cy + h * 0.08], [cx - w * 0.015, cy + h * 0.22], [cx + w * 0.015, cy + h * 0.22], [cx + w * 0.02, cy + h * 0.08], [cx + w * 0.11, cy + h * 0.08], [cx + w * 0.04, cy - h * 0.1]], "#00A651");
  },
  croatia(ctx, w, h, cx, cy) {
    hstripes(ctx, w, h, ["FF0000", "FFFFFF", "171796"]);
    for (let r = 0; r < 5; r += 1) for (let k = 0; k < 5; k += 1) {
      if ((r + k) % 2 === 0) rect(ctx, cx - w * 0.075 + k * w * 0.03, cy - h * 0.2 + r * h * 0.08, w * 0.03, h * 0.08, "#FF0000");
      else rect(ctx, cx - w * 0.075 + k * w * 0.03, cy - h * 0.2 + r * h * 0.08, w * 0.03, h * 0.08, "#FFFFFF");
    }
  },
  sa(ctx, w, h, cx, cy) {
    rect(ctx, 0, 0, w, h, "#006C35");
    rect(ctx, w * 0.25, cy - h * 0.12, w * 0.5, h * 0.05, "#FFFFFF");
    rect(ctx, w * 0.3, cy + h * 0.15, w * 0.4, h * 0.035, "#FFFFFF");
    poly(ctx, [[w * 0.72, cy + h * 0.12], [w * 0.68, cy + h * 0.22], [w * 0.74, cy + h * 0.2]], "#FFFFFF");
  },
  pt(ctx, w, h, cy) {
    void cy;
    rect(ctx, 0, 0, w * 0.4, h, "#006600");
    rect(ctx, w * 0.4, 0, w * 0.6, h, "#FF0000");
    disc(ctx, w * 0.4, h / 2, h * 0.17, "#FFE600");
    disc(ctx, w * 0.4, h / 2, h * 0.1, "#FFFFFF");
    rect(ctx, w * 0.4 - w * 0.03, h / 2 - h * 0.07, w * 0.06, h * 0.12, "#FF0000");
  },
  ad(ctx, w, h, cx, cy) {
    vstripes(ctx, w, h, ["0018A8", "FEDF00", "D0103A"], [1, 2, 1]);
    rect(ctx, cx - w * 0.05, cy - h * 0.1, w * 0.1, h * 0.2, "#C7B37F");
  },
  md(ctx, w, h, cx, cy) { vstripes(ctx, w, h, ["0046AE", "FFD200", "CC092F"]); disc(ctx, cx, cy, h * 0.12, "#8B5A2B"); },
  ro() {},
  gt(ctx, w, h, cx, cy) { vstripes(ctx, w, h, ["4997D0", "FFFFFF", "4997D0"]); disc(ctx, cx, cy, h * 0.12, "#6B8E23"); },
  sv(ctx, w, h, cx, cy) { hstripes(ctx, w, h, ["0F47AF", "FFFFFF", "0F47AF"]); disc(ctx, cx, cy, h * 0.1, "#1F6B3A"); },
  ni(ctx, w, h, cx, cy) { hstripes(ctx, w, h, ["0067C6", "FFFFFF", "0067C6"]); poly(ctx, [[cx, cy - h * 0.14], [cx - w * 0.06, cy + h * 0.09], [cx + w * 0.06, cy + h * 0.09]], "#3E8EDE"); },
  hn(ctx, w, h, cx, cy) {
    hstripes(ctx, w, h, ["00BCE4", "FFFFFF", "00BCE4"]);
    for (const [x, y] of [[0, 0], [-0.1, -0.13], [0.1, -0.13], [-0.1, 0.13], [0.1, 0.13]]) star(ctx, cx + w * x, cy + h * y, h * 0.045, "#00BCE4");
  },
  cr() {},
  uy(ctx, w, h) {
    for (let i = 0; i < 9; i += 1) rect(ctx, 0, (i * h) / 9, w, h / 9 + 0.4, i % 2 ? "#0038A8" : "#FFFFFF");
    rect(ctx, 0, 0, w * 0.4, (h * 5) / 9, "#FFFFFF");
    star(ctx, w * 0.2, (h * 2.5) / 9, h * 0.13, "#FCD116", 0, 16);
    disc(ctx, w * 0.2, (h * 2.5) / 9, h * 0.07, "#F6B40E");
  },
  ar(ctx, w, h, cx, cy) {
    hstripes(ctx, w, h, ["74ACDF", "FFFFFF", "74ACDF"]);
    star(ctx, cx, cy, h * 0.15, "#F6B40E", 0, 16);
    disc(ctx, cx, cy, h * 0.08, "#F6B40E");
  },
  py() {},
  bb(ctx, w, h, cx, cy) {
    vstripes(ctx, w, h, ["00267F", "FFC726", "00267F"]);
    poly(ctx, [[cx, cy - h * 0.24], [cx - w * 0.025, cy + h * 0.05], [cx - w * 0.06, cy + h * 0.05], [cx - w * 0.02, cy + h * 0.24], [cx + w * 0.02, cy + h * 0.24], [cx + w * 0.06, cy + h * 0.05], [cx + w * 0.025, cy + h * 0.05]], "#000000");
  },
  lc(ctx, w, h, cx, cy) {
    rect(ctx, 0, 0, w, h, "#66CCFF");
    poly(ctx, [[cx, h * 0.12], [cx - w * 0.14, h * 0.82], [cx + w * 0.14, h * 0.82]], "#FFFFFF");
    poly(ctx, [[cx, h * 0.2], [cx - w * 0.11, h * 0.82], [cx + w * 0.11, h * 0.82]], "#000000");
    poly(ctx, [[cx, h * 0.52], [cx - w * 0.14, h * 0.82], [cx + w * 0.14, h * 0.82]], "#FCD116");
  },
  vc(ctx, w, h, cx, cy) {
    vstripes(ctx, w, h, ["0072C6", "FCD116", "009E60"], [1, 2, 1]);
    for (const [x, y] of [[-0.05, -0.1], [0.05, -0.1], [0, 0.08]]) poly(ctx, [[cx + w * x, cy + h * (y - 0.1)], [cx + w * (x - 0.035), cy + h * (y + 0.07)], [cx + w * (x + 0.035), cy + h * (y + 0.07)]], "#009E60");
  },
  dm(ctx, w, h, cx, cy) {
    rect(ctx, 0, 0, w, h, "#006B3F");
    for (const dx of [-0.035, 0.035]) { rect(ctx, cx + w * dx - w * 0.012, 0, w * 0.024, h, "#FCD116"); rect(ctx, cx + w * dx - w * 0.004, 0, w * 0.008, h, "#000000"); }
    for (const dy of [-0.05, 0.05]) { rect(ctx, 0, cy + h * dy - h * 0.018, w, h * 0.036, "#FCD116"); rect(ctx, 0, cy + h * dy - h * 0.006, w, h * 0.012, "#000000"); }
    disc(ctx, cx, cy, h * 0.2, "#D41C30");
    star(ctx, cx, cy, h * 0.1, "#6B2D7B");
  },
  ag(ctx, w, h, cx, cy) {
    rect(ctx, 0, 0, w, h, "#CE1126");
    poly(ctx, [[0, 0], [w, 0], [cx, h]], "#000000");
    rect(ctx, 0, h * 0.56, w, h * 0.44, "#FFFFFF");
    rect(ctx, 0, h * 0.3, w, h * 0.26, "#0072C6");
    for (let i = 0; i < 12; i += 1) {
      const a = Math.PI + (i * Math.PI) / 11;
      poly(ctx, [[cx, h * 0.56], [cx + Math.cos(a - 0.1) * h * 0.36, h * 0.56 + Math.sin(a - 0.1) * h * 0.36], [cx + Math.cos(a + 0.1) * h * 0.36, h * 0.56 + Math.sin(a + 0.1) * h * 0.36]], "#FCD116");
    }
    disc(ctx, cx, h * 0.56, h * 0.17, "#FCD116");
  },
  ht(ctx, w, h, cx, cy) { rect(ctx, 0, 0, w, h / 2, "#00209F"); rect(ctx, 0, h / 2, w, h / 2, "#D21034"); rect(ctx, cx - w * 0.08, cy - h * 0.15, w * 0.16, h * 0.3, "#FFFFFF"); disc(ctx, cx, cy + h * 0.03, h * 0.06, "#016A16"); },
  kz(ctx, w, h, cx, cy) {
    rect(ctx, 0, 0, w, h, "#00AFCA");
    disc(ctx, cx + w * 0.02, cy - h * 0.05, h * 0.15, "#FEC50C");
    for (let i = 0; i < 16; i += 1) { const a = (i * Math.PI) / 8; rect(ctx, cx + w * 0.02 + Math.cos(a) * h * 0.2 - 1, cy - h * 0.05 + Math.sin(a) * h * 0.2 - 1, 3, 3, "#FEC50C"); }
    rect(ctx, w * 0.06, h * 0.15, w * 0.025, h * 0.7, "#FEC50C");
    star(ctx, cx + w * 0.02, cy - h * 0.28, h * 0.05, "#FEC50C");
  },
  kg(ctx, w, h, cx, cy) {
    rect(ctx, 0, 0, w, h, "#E8112D");
    disc(ctx, cx, cy, h * 0.18, "#FFEF00");
    ring(ctx, cx, cy, h * 0.27, h * 0.02, "#FFEF00");
  },
  tj(ctx, w, h, cx, cy) {
    hstripes(ctx, w, h, ["CC0000", "FFFFFF", "006600"], [2, 3, 2]);
    for (let i = 0; i < 7; i += 1) star(ctx, cx + Math.cos(Math.PI + (i * Math.PI) / 6) * h * 0.16, cy + h * 0.08 + Math.sin(Math.PI + (i * Math.PI) / 6) * h * 0.16, h * 0.03, "#F8C300");
    poly(ctx, [[cx - w * 0.06, cy + h * 0.1], [cx + w * 0.06, cy + h * 0.1], [cx + w * 0.05, cy - h * 0.02], [cx - w * 0.05, cy - h * 0.02]], "#F8C300");
  },
  mn(ctx, w, h) {
    vstripes(ctx, w, h, ["C4272F", "015197", "C4272F"]);
    rect(ctx, w * 0.07, h * 0.25, w * 0.025, h * 0.55, "#F9CF02");
    disc(ctx, w * 0.165, h * 0.42, h * 0.07, "#F9CF02");
    rect(ctx, w * 0.13, h * 0.6, w * 0.07, h * 0.05, "#F9CF02");
  },
  af(ctx, w, h, cx, cy) { vstripes(ctx, w, h, ["000000", "D32011", "007A36"]); ring(ctx, cx, cy, h * 0.17, h * 0.03, "#FFFFFF"); },
  by(ctx, w, h) {
    rect(ctx, 0, 0, w, h * 0.67, "#C8313E"); rect(ctx, 0, h * 0.67, w, h * 0.33, "#4AA657");
    rect(ctx, 0, 0, w * 0.1, h, "#FFFFFF");
    for (let i = 0; i < 6; i += 1) rect(ctx, w * 0.02, (i * h) / 6 + h * 0.02, w * 0.06, h * 0.08, i % 2 ? "#FFFFFF" : "#C8313E");
  },
  ua(ctx, w, h) { hstripes(ctx, w, h, ["0057B7", "FFDD00"]); },
  mt(ctx, w, h) { vstripes(ctx, w, h, ["FFFFFF", "CF142B"]); rect(ctx, w * 0.06, h * 0.1, w * 0.1, h * 0.18, "#A9A9A9"); },
  cy(ctx, w, h, cx, cy) {
    rect(ctx, 0, 0, w, h, "#FFFFFF");
    ctx.fillStyle = "#D57800";
    ctx.beginPath(); ctx.ellipse(cx, cy - h * 0.05, w * 0.13, h * 0.15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#4E5B31"; ctx.lineWidth = h * 0.04;
    ctx.beginPath(); ctx.moveTo(cx - w * 0.1, cy + h * 0.2); ctx.quadraticCurveTo(cx, cy + h * 0.32, cx + w * 0.1, cy + h * 0.2); ctx.stroke();
  },
  al(ctx, w, h, cx, cy) { rect(ctx, 0, 0, w, h, "#E41E20"); disc(ctx, cx, cy, h * 0.16, "#000000"); disc(ctx, cx - w * 0.06, cy - h * 0.18, h * 0.07, "#000000"); disc(ctx, cx + w * 0.06, cy - h * 0.18, h * 0.07, "#000000"); },
  me(ctx, w, h, cx, cy) {
    rect(ctx, 0, 0, w, h, "#C40308");
    ctx.lineWidth = h * 0.06; ctx.strokeStyle = "#D3AE3B"; ctx.strokeRect(h * 0.03, h * 0.03, w - h * 0.06, h - h * 0.06);
    disc(ctx, cx, cy, h * 0.18, "#D3AE3B");
  },
  xk(ctx, w, h, cx, cy) {
    rect(ctx, 0, 0, w, h, "#244AA5");
    ctx.fillStyle = "#D0A650";
    ctx.beginPath(); ctx.moveTo(cx - w * 0.15, cy + h * 0.02);
    ctx.lineTo(cx - w * 0.1, cy - h * 0.05); ctx.lineTo(cx - w * 0.04, cy - h * 0.02); ctx.lineTo(cx, cy - h * 0.1);
    ctx.lineTo(cx + w * 0.06, cy - h * 0.03); ctx.lineTo(cx + w * 0.12, cy - h * 0.06); ctx.lineTo(cx + w * 0.15, cy + h * 0.04);
    ctx.lineTo(cx + w * 0.05, cy + h * 0.14); ctx.lineTo(cx - w * 0.06, cy + h * 0.12); ctx.closePath(); ctx.fill();
    for (const [x, y] of [[-0.12, -0.25], [-0.04, -0.3], [0.04, -0.3], [0.12, -0.25], [0, -0.2], [-0.08, -0.2]]) star(ctx, cx + w * x, cy + h * y, h * 0.04, "#FFFFFF");
  },
  rs(ctx, w, h) { hstripes(ctx, w, h, ["C6363C", "0C4076", "FFFFFF"]); disc(ctx, w * 0.33, h / 2, h * 0.17, "#C6363C"); },
  sk(ctx, w, h) { hstripes(ctx, w, h, ["FFFFFF", "0B4EA2", "EE1C25"]); poly(ctx, [[w * 0.2, h * 0.25], [w * 0.42, h * 0.25], [w * 0.42, h * 0.62], [w * 0.31, h * 0.78], [w * 0.2, h * 0.62]], "#EE1C25"); rect(ctx, w * 0.2, h * 0.25, w * 0.22, h * 0.03, "#FFFFFF"); },
  si(ctx, w, h) { hstripes(ctx, w, h, ["FFFFFF", "0000FF", "FF0000"]); poly(ctx, [[w * 0.17, h * 0.1], [w * 0.33, h * 0.1], [w * 0.33, h * 0.36], [w * 0.25, h * 0.46], [w * 0.17, h * 0.36]], "#005DA4"); },
  li(ctx, w, h) { hstripes(ctx, w, h, ["002B7F", "CF0921"]); disc(ctx, w * 0.2, h * 0.25, h * 0.08, "#FFD83D"); },
  sm() {},
  va(ctx, w, h, cx, cy) { vstripes(ctx, w, h, ["FFE000", "FFFFFF"]); disc(ctx, w * 0.75, cy - h * 0.08, h * 0.14, "#C0C0C0"); rect(ctx, w * 0.66, cy + h * 0.08, w * 0.18, h * 0.05, "#FFD700"); },
  eg(ctx, w, h, cx, cy) { hstripes(ctx, w, h, ["CE1126", "FFFFFF", "000000"]); disc(ctx, cx, cy, h * 0.11, "#C09300"); },
  iq(ctx, w, h, cx, cy) { hstripes(ctx, w, h, ["CE1126", "FFFFFF", "000000"]); rect(ctx, cx - w * 0.1, cy - h * 0.04, w * 0.2, h * 0.08, "#007A3D"); },
  sy(ctx, w, h, cy) { hstripes(ctx, w, h, ["CE1126", "FFFFFF", "000000"]); star(ctx, w * 0.36, h / 2, h * 0.1, "#007A3D"); star(ctx, w * 0.64, h / 2, h * 0.1, "#007A3D"); void cy; },
  ir(ctx, w, h, cx, cy) { hstripes(ctx, w, h, ["239F40", "FFFFFF", "DA0000"]); disc(ctx, cx, cy, h * 0.09, "#DA0000"); },
  ye() {},
  ls(ctx, w, h, cx, cy) { hstripes(ctx, w, h, ["00209F", "FFFFFF", "009543"], [3, 4, 3]); disc(ctx, cx, cy - h * 0.04, h * 0.1, "#000000"); rect(ctx, cx - w * 0.07, cy + h * 0.08, w * 0.14, h * 0.03, "#000000"); },
  sz(ctx, w, h, cx, cy) {
    hstripes(ctx, w, h, ["3E5EB9", "FFD900", "B10C0C", "FFD900", "3E5EB9"], [2, 0.6, 6, 0.6, 2]);
    ctx.fillStyle = "#FFFFFF"; ctx.beginPath(); ctx.ellipse(cx, cy, w * 0.17, h * 0.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#000000"; ctx.beginPath(); ctx.ellipse(cx - w * 0.05, cy, w * 0.1, h * 0.19, 0, 0, Math.PI * 2); ctx.fill();
  },
  bw() {},
  zm(ctx, w, h) {
    rect(ctx, 0, 0, w, h, "#198A00");
    rect(ctx, w * 0.66, h * 0.5, w * 0.113, h * 0.5, "#EF7D00");
    rect(ctx, w * 0.773, h * 0.5, w * 0.113, h * 0.5, "#000000");
    rect(ctx, w * 0.886, h * 0.5, w * 0.114, h * 0.5, "#DE2010");
    star(ctx, w * 0.83, h * 0.3, h * 0.12, "#EF7D00");
  },
  mw(ctx, w, h) { hstripes(ctx, w, h, ["000000", "CE1126", "339E35"]); disc(ctx, w / 2, h / 3, h * 0.17, "#CE1126"); },
  ug(ctx, w, h, cx, cy) {
    for (const [i, c] of [[0, "000000"], [1, "FCDC04"], [2, "D90000"], [3, "000000"], [4, "FCDC04"], [5, "D90000"]]) rect(ctx, 0, (i * h) / 6, w, h / 6 + 0.4, C(c));
    disc(ctx, cx, cy, h * 0.16, "#FFFFFF"); disc(ctx, cx, cy, h * 0.07, "#9C9C9C");
  },
  ke(ctx, w, h, cx, cy) {
    hstripes(ctx, w, h, ["000000", "FFFFFF", "BB0000", "FFFFFF", "006600"], [3, 0.5, 3, 0.5, 3]);
    ctx.fillStyle = "#BB0000"; ctx.beginPath(); ctx.ellipse(cx, cy, w * 0.07, h * 0.3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#000000"; ctx.beginPath(); ctx.ellipse(cx, cy, w * 0.035, h * 0.2, 0, 0, Math.PI * 2); ctx.fill();
  },
  rw(ctx, w, h) { hstripes(ctx, w, h, ["00A1DE", "FAD201", "20603D"], [2, 1, 1]); star(ctx, w * 0.8, h * 0.25, h * 0.12, "#E5BE01", 0, 24); },
  bi(ctx, w, h, cx, cy) {
    poly(ctx, [[0, 0], [cx, cy], [0, h]], "#CE1126");
    poly(ctx, [[w, 0], [cx, cy], [w, h]], "#CE1126");
    poly(ctx, [[0, 0], [cx, cy], [w, 0]], "#1EB53A");
    poly(ctx, [[0, h], [cx, cy], [w, h]], "#1EB53A");
    ctx.lineWidth = h * 0.1; ctx.strokeStyle = "#FFFFFF";
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w, h); ctx.moveTo(w, 0); ctx.lineTo(0, h); ctx.stroke();
    disc(ctx, cx, cy, h * 0.22, "#FFFFFF");
    for (const [x, y] of [[0, -0.09], [-0.06, 0.05], [0.06, 0.05]]) star(ctx, cx + w * x, cy + h * y, h * 0.06, "#CE1126", 0, 6);
  },
  ao(ctx, w, h, cx, cy) {
    rect(ctx, 0, 0, w, h / 2, "#CC092F"); rect(ctx, 0, h / 2, w, h / 2, "#000000");
    star(ctx, cx, cy - h * 0.1, h * 0.1, "#FFCB00");
    ctx.strokeStyle = "#FFCB00"; ctx.lineWidth = h * 0.05;
    ctx.beginPath(); ctx.arc(cx, cy, h * 0.2, 0.3, Math.PI * 0.9); ctx.stroke();
  },
  gq(ctx, w, h, cx, cy) { hstripes(ctx, w, h, ["3E9A00", "FFFFFF", "E32118"]); triangleLeft(ctx, w, h, 0.25, "#0073CE"); disc(ctx, cx, cy, h * 0.1, "#9C7A3C"); },
  ga() {},
  cf(ctx, w, h) {
    hstripes(ctx, w, h, ["003082", "FFFFFF", "289728", "FFCE00"]);
    rect(ctx, cx_(w) - w * 0.07, 0, w * 0.14, h, "#D21034");
    star(ctx, w * 0.15, h * 0.125, h * 0.1, "#FFCE00");
  },
  td() {},
  bj() {},
  ml() {},
  gn() {},
  sl() {},
  ci() {},
  lr2() {},
  gm() {},
  cv(ctx, w, h) {
    rect(ctx, 0, 0, w, h, "#003893");
    rect(ctx, 0, h * 0.5, w, h * 0.25, "#FFFFFF");
    rect(ctx, 0, h * 0.58, w, h * 0.09, "#CF2027");
    for (let i = 0; i < 10; i += 1) {
      const a = Math.PI * 0.55 + (i * Math.PI * 1.0) / 9 + Math.PI * 0.0;
      star(ctx, w * 0.37 + Math.cos(a) * h * 0.2, h * 0.66 + Math.sin(a) * h * 0.2, h * 0.035, "#F7D116");
    }
  },
  st(ctx, w, h, cy) {
    hstripes(ctx, w, h, ["12AD2B", "FFCE00", "12AD2B"], [1, 2, 1]);
    triangleLeft(ctx, w, h, 0.25, "#D21034");
    star(ctx, w * 0.5, h / 2, h * 0.12, "#000000");
    star(ctx, w * 0.72, h / 2, h * 0.12, "#000000");
    void cy;
  },
  mu() {},
  mg(ctx, w, h) { rect(ctx, 0, 0, w * 0.33, h, "#FFFFFF"); rect(ctx, w * 0.33, 0, w, h / 2, "#FC3D32"); rect(ctx, w * 0.33, h / 2, w, h / 2, "#007E3A"); },
  km(ctx, w, h) {
    hstripes(ctx, w, h, ["FFC61E", "FFFFFF", "CE1126", "3A75C4"]);
    triangleLeft(ctx, w, h, 0.42, "#3D8E33");
    crescent(ctx, w * 0.17, h / 2, h * 0.22, "#FFFFFF", "#3D8E33");
  },
  dj2() {},
  so2() {},
  eh() {},
  ng() {},
  na2() {},
  bw2() {},
  fj(ctx, w, h) {
    rect(ctx, 0, 0, w, h, "#68BFE5");
    unionJack(ctx, 0, 0, w / 2, h / 2);
    rect(ctx, w * 0.66, h * 0.3, w * 0.2, h * 0.4, "#FFFFFF");
    rect(ctx, w * 0.735, h * 0.3, w * 0.05, h * 0.4, "#CE1126");
    rect(ctx, w * 0.66, h * 0.42, w * 0.2, h * 0.08, "#CE1126");
  },
  tv(ctx, w, h) {
    rect(ctx, 0, 0, w, h, "#5B97B1");
    unionJack(ctx, 0, 0, w / 2, h / 2);
    for (const [x, y] of [[0.62, 0.55], [0.74, 0.45], [0.86, 0.35], [0.7, 0.72], [0.84, 0.62], [0.9, 0.82], [0.62, 0.85], [0.76, 0.9], [0.92, 0.52]]) star(ctx, w * x, h * y, h * 0.05, "#FFCE00");
  },
  ki(ctx, w, h, cx) {
    rect(ctx, 0, 0, w, h / 2, "#CE1126");
    for (let i = 0; i < 6; i += 1) rect(ctx, 0, h / 2 + (i * h) / 12, w, h / 12 + 0.4, i % 2 ? "#FFFFFF" : "#003F87");
    disc(ctx, cx, h * 0.3, h * 0.13, "#FCD116");
    star(ctx, cx, h * 0.12, h * 0.07, "#FCD116");
  },
  nr(ctx, w, h) {
    rect(ctx, 0, 0, w, h, "#002B7F");
    rect(ctx, 0, h * 0.46, w, h * 0.08, "#FFC61E");
    star(ctx, w * 0.25, h * 0.72, h * 0.13, "#FFFFFF", 0, 12);
  },
  mh(ctx, w, h) {
    rect(ctx, 0, 0, w, h, "#003893");
    poly(ctx, [[0, h], [w, h * 0.42], [w, h * 0.2], [0, h * 0.86]], "#FFFFFF");
    poly(ctx, [[0, h * 0.8], [w, h * 0.1], [w, 0], [0, h * 0.62]], "#DD7500");
    star(ctx, w * 0.2, h * 0.24, h * 0.17, "#FFFFFF", 0, 24);
  },
  fm(ctx, w, h, cx, cy) {
    rect(ctx, 0, 0, w, h, "#75B2DD");
    star(ctx, cx, h * 0.18, h * 0.1, "#FFFFFF");
    star(ctx, cx, h * 0.82, h * 0.1, "#FFFFFF");
    star(ctx, cx - w * 0.2, cy, h * 0.1, "#FFFFFF");
    star(ctx, cx + w * 0.2, cy, h * 0.1, "#FFFFFF");
  },
  to2() {},
  ws2() {},
  hk(ctx, w, h, cx, cy) {
    rect(ctx, 0, 0, w, h, "#DE2910");
    for (let i = 0; i < 5; i += 1) {
      ctx.save(); ctx.translate(cx, cy); ctx.rotate((i * 2 * Math.PI) / 5);
      ctx.beginPath(); ctx.ellipse(0, -h * 0.17, h * 0.08, h * 0.17, 0, 0, Math.PI * 2); ctx.fillStyle = "#FFFFFF"; ctx.fill();
      disc(ctx, h * 0.04, -h * 0.2, h * 0.025, "#DE2910");
      ctx.restore();
    }
  },
  bo() {},
  ve(ctx, w, h, cx, cy) {
    hstripes(ctx, w, h, ["FFCC00", "00247D", "CF142B"]);
    for (let i = 0; i < 8; i += 1) {
      const a = Math.PI * 1.15 + (i * Math.PI * 0.7) / 7;
      star(ctx, cx + Math.cos(a) * h * 0.25, cy + h * 0.08 + Math.sin(a) * h * 0.25, h * 0.035, "#FFFFFF");
    }
  },
  co() {},
  ec(ctx, w, h, cx, cy) { hstripes(ctx, w, h, ["FFDD00", "034EA2", "ED1C24"], [2, 1, 1]); disc(ctx, cx, cy, h * 0.12, "#8C6A3C"); },
  sr(ctx, w, h, cx, cy) {
    hstripes(ctx, w, h, ["377E3F", "FFFFFF", "B40A2D", "FFFFFF", "377E3F"], [2, 1, 4, 1, 2]);
    star(ctx, cx, cy, h * 0.17, "#ECC81D");
  },
  gf() {},
  bz(ctx, w, h, cx, cy) {
    rect(ctx, 0, 0, w, h, "#003F87");
    rect(ctx, 0, 0, w, h * 0.12, "#CE1126");
    rect(ctx, 0, h * 0.88, w, h * 0.12, "#CE1126");
    disc(ctx, cx, cy, h * 0.3, "#FFFFFF");
    ring(ctx, cx, cy, h * 0.24, h * 0.04, "#289728");
  },
  pe() {},
  uy2() {},
};

function cx_(w) { return w / 2; }
function cy_(h) { return h / 2; }

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Paints a flag badge (flag + thin brass frame) filling the canvas.
export function paintFlagBadge(canvas, code) {
  const W = canvas.width;
  const H = canvas.height;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, W, H);
  const b = Math.max(3, Math.round(H * 0.07)); // brass border thickness
  const r = H * 0.08;
  // Soft drop shadow so the badge lifts off the wood.
  ctx.save();
  ctx.shadowColor = "rgba(40, 22, 6, 0.45)";
  ctx.shadowBlur = H * 0.08;
  ctx.shadowOffsetY = H * 0.03;
  roundRect(ctx, 1, 1, W - 2, H - 2 - H * 0.03, r);
  ctx.fillStyle = "#8d6a32";
  ctx.fill();
  ctx.restore();
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, "#f1d58f");
  grad.addColorStop(0.45, "#c6a15a");
  grad.addColorStop(1, "#8d6a32");
  roundRect(ctx, 1, 1, W - 2, H - 2 - H * 0.03, r);
  ctx.fillStyle = grad;
  ctx.fill();
  // Inner dark line + flag.
  const fx = b, fy = b, fw = W - b * 2, fh = H - b * 2 - H * 0.03;
  ctx.save();
  roundRect(ctx, fx, fy, fw, fh, r * 0.4);
  ctx.clip();
  ctx.translate(fx, fy);
  paint(ctx, code, fw, fh);
  // Subtle sheen across the flag.
  const sheen = ctx.createLinearGradient(0, 0, 0, fh);
  sheen.addColorStop(0, "rgba(255,255,255,0.16)");
  sheen.addColorStop(0.5, "rgba(255,255,255,0)");
  sheen.addColorStop(1, "rgba(0,0,0,0.08)");
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, fw, fh);
  ctx.restore();
  roundRect(ctx, fx, fy, fw, fh, r * 0.4);
  ctx.lineWidth = Math.max(1, H * 0.015);
  ctx.strokeStyle = "#6e4f1e";
  ctx.stroke();
}

export function flagCanvas(code, width = 192) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = Math.round(width * 0.7);
  paintFlagBadge(canvas, code);
  return canvas;
}

export function flagDataUrl(code) {
  code = String(code || "").toUpperCase();
  if (!isCountryCode(code)) return "";
  if (!cache.has("url:" + code)) cache.set("url:" + code, flagCanvas(code, 144).toDataURL("image/png"));
  return cache.get("url:" + code);
}

// HTML <img> badge for the directory list and memorial sheet (empty string when no country).
export function flagImgHtml(code, className = "country-flag") {
  code = String(code || "").toUpperCase();
  const url = flagDataUrl(code);
  if (!url) return "";
  const name = countryName(code).replace(/"/g, "&quot;");
  return `<img class="${className}" src="${url}" alt="${name} flag" title="${name}" />`;
}

export function onFlagsReady(fn) {
  listeners.add(fn);
}
