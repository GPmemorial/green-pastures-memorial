// Bespoke boutique illustrations for every Tack & Tribute Shop item (inline SVG, no emojis).

let uid = 0;

function defs(k) {
  return '<defs>' +
    '<linearGradient id="' + k + 'leather" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8a5430"/><stop offset=".45" stop-color="#64391f"/><stop offset="1" stop-color="#3e2213"/></linearGradient>' +
    '<linearGradient id="' + k + 'leatherD" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5a3824"/><stop offset=".5" stop-color="#3b2316"/><stop offset="1" stop-color="#22130b"/></linearGradient>' +
    '<linearGradient id="' + k + 'brass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6e3a8"/><stop offset=".35" stop-color="#d4af5f"/><stop offset=".6" stop-color="#a67f35"/><stop offset="1" stop-color="#e6c97e"/></linearGradient>' +
    '<linearGradient id="' + k + 'silver" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".3" stop-color="#dfe3e8"/><stop offset=".55" stop-color="#9aa3ad"/><stop offset=".8" stop-color="#e8ebee"/><stop offset="1" stop-color="#b4bcc5"/></linearGradient>' +
    '<linearGradient id="' + k + 'felt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a6440"/><stop offset="1" stop-color="#5a3c24"/></linearGradient>' +
    '<linearGradient id="' + k + 'velvet" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3a3a40"/><stop offset=".5" stop-color="#1d1d22"/><stop offset="1" stop-color="#0e0e11"/></linearGradient>' +
    '<linearGradient id="' + k + 'hay" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e6cc7e"/><stop offset=".5" stop-color="#c9a653"/><stop offset="1" stop-color="#a3833a"/></linearGradient>' +
    '<radialGradient id="' + k + 'apple" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#f07a5a"/><stop offset=".45" stop-color="#c8322a"/><stop offset="1" stop-color="#7c1714"/></radialGradient>' +
    '<radialGradient id="' + k + 'green" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#d6e58a"/><stop offset=".5" stop-color="#8fae3e"/><stop offset="1" stop-color="#4f6b22"/></radialGradient>' +
    '<radialGradient id="' + k + 'sheen" cx=".5" cy=".35" r=".7"><stop offset="0" stop-color="#ffffff" stop-opacity=".55"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient>' +
    '<linearGradient id="' + k + 'paper" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fffdf6"/><stop offset="1" stop-color="#f3ead6"/></linearGradient>' +
    '<linearGradient id="' + k + 'wax" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b8413a"/><stop offset=".5" stop-color="#8e2422"/><stop offset="1" stop-color="#5e1414"/></linearGradient>' +
    '<linearGradient id="' + k + 'wicker" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c8995e"/><stop offset="1" stop-color="#8a6132"/></linearGradient>' +
    '</defs>';
}

const shadow = '<ellipse cx="80" cy="139" rx="50" ry="6" fill="#3a2414" opacity=".16"/>';

function buckle(k, x, y, w = 12, h = 9) {
  return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="2" fill="none" stroke="url(#' + k + 'brass)" stroke-width="2.2"/><line x1="' + (x + w / 2) + '" y1="' + y + '" x2="' + (x + w / 2) + '" y2="' + (y + h) + '" stroke="url(#' + k + 'brass)" stroke-width="1.4"/>';
}

function stitch(d, color = "#e9d3a4") {
  return '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="1" stroke-dasharray="2.2 2.2" opacity=".85"/>';
}

function leatherHalter(k) {
  const L = 'url(#' + k + 'leather)';
  return shadow +
  '<path d="M52 44 C40 70 36 104 44 128" fill="none" stroke="' + L + '" stroke-width="9" stroke-linecap="round"/>' +
  '<path d="M108 44 C120 70 124 104 116 128" fill="none" stroke="' + L + '" stroke-width="9" stroke-linecap="round"/>' +
  stitch("M52 44 C40 70 36 104 44 128") + stitch("M108 44 C120 70 124 104 116 128") +
  '<path d="M44 28 C58 50 102 50 116 28" fill="none" stroke="' + L + '" stroke-width="9" stroke-linecap="round"/>' +
  '<path d="M44 80 C36 108 124 108 116 80" fill="none" stroke="' + L + '" stroke-width="10" stroke-linecap="round"/>' +
  stitch("M42 84 C40 110 120 110 118 84") +
  '<path d="M48 62 C60 74 100 74 112 62" fill="none" stroke="' + L + '" stroke-width="7" stroke-linecap="round"/>' +
  buckle(k, 38, 40) + buckle(k, 110, 40) +
  '<circle cx="45" cy="80" r="4.5" fill="none" stroke="url(#' + k + 'brass)" stroke-width="2.4"/>' +
  '<circle cx="115" cy="80" r="4.5" fill="none" stroke="url(#' + k + 'brass)" stroke-width="2.4"/>' +
  '<rect x="64" y="88" width="32" height="12" rx="2" fill="url(#' + k + 'brass)" stroke="#7a5a22" stroke-width=".8"/>' +
  '<path d="M69 95 h22" stroke="#6b4a1c" stroke-width="1.4" stroke-linecap="round"/>' +
  '<circle cx="67" cy="94" r="1" fill="#6b4a1c"/><circle cx="93" cy="94" r="1" fill="#6b4a1c"/>' +
  '<path d="M80 110 C80 124 92 124 92 136" fill="none" stroke="#cbb487" stroke-width="4" stroke-linecap="round"/>';
}

function ropeHalter(k) {
  const rope = (d, w = 6) => '<path d="' + d + '" fill="none" stroke="#d9c69c" stroke-width="' + w + '" stroke-linecap="round"/><path d="' + d + '" fill="none" stroke="#a88c5a" stroke-width="' + w + '" stroke-dasharray="2 3.4" opacity=".7"/>';
  return shadow +
  rope("M52 44 C40 70 36 104 44 128") + rope("M108 44 C120 70 124 104 116 128") +
  rope("M44 28 C58 50 102 50 116 28") +
  rope("M44 80 C36 108 124 108 116 80", 7) +
  rope("M48 62 C60 74 100 74 112 62", 5) +
  '<circle cx="45" cy="80" r="5" fill="none" stroke="#e6d6ae" stroke-width="3"/>' +
  '<circle cx="115" cy="80" r="5" fill="none" stroke="#e6d6ae" stroke-width="3"/>' +
  '<path d="M80 110 C76 122 84 128 80 138" fill="none" stroke="#d9c69c" stroke-width="5" stroke-linecap="round"/>' +
  '<path d="M74 112 q6 4 12 0" fill="none" stroke="#8e7244" stroke-width="3"/>';
}

function nylonHalter(k) {
  const band = (d, w = 9) => '<path d="' + d + '" fill="none" stroke="#2f4a3a" stroke-width="' + w + '" stroke-linecap="round"/><path d="' + d + '" fill="none" stroke="#4f7359" stroke-width="' + (w - 5) + '" stroke-linecap="round" opacity=".8"/>';
  return shadow +
  band("M52 44 C40 70 36 104 44 128") + band("M108 44 C120 70 124 104 116 128") +
  band("M44 28 C58 50 102 50 116 28") +
  band("M44 80 C36 108 124 108 116 80", 10) +
  band("M48 62 C60 74 100 74 112 62", 7) +
  buckle(k, 38, 40) + buckle(k, 110, 40) +
  '<rect x="40" y="76" width="9" height="8" rx="1.5" fill="none" stroke="url(#' + k + 'brass)" stroke-width="2"/>' +
  '<rect x="111" y="76" width="9" height="8" rx="1.5" fill="none" stroke="url(#' + k + 'brass)" stroke-width="2"/>' +
  '<path d="M80 110 l0 22" stroke="#c9b58a" stroke-width="4" stroke-linecap="round"/>' +
  '<circle cx="80" cy="136" r="4" fill="none" stroke="url(#' + k + 'brass)" stroke-width="2"/>';
}

function coil(cx, cy, rx, ry, color, dark, turns = 4) {
  let out = "";
  for (let i = 0; i < turns; i += 1) {
    out += '<ellipse cx="' + cx + '" cy="' + (cy + i * 5) + '" rx="' + (rx - i * 2) + '" ry="' + (ry - i) + '" fill="none" stroke="' + color + '" stroke-width="6"/>';
    out += '<ellipse cx="' + cx + '" cy="' + (cy + i * 5) + '" rx="' + (rx - i * 2) + '" ry="' + (ry - i) + '" fill="none" stroke="' + dark + '" stroke-width="6" stroke-dasharray="2.4 3.6" opacity=".65"/>';
  }
  return out;
}

function leadRope(k) {
  return shadow +
  '<path d="M80 14 v22" stroke="#3a2417" stroke-width="3"/>' +
  '<circle cx="80" cy="38" r="5" fill="none" stroke="url(#' + k + 'brass)" stroke-width="2.4"/>' +
  coil(80, 62, 34, 16, "#cdb98c", "#9a7d4c") +
  '<path d="M112 74 C124 92 116 112 104 124" fill="none" stroke="#cdb98c" stroke-width="6" stroke-linecap="round"/>' +
  '<rect x="98" y="120" width="12" height="16" rx="3" fill="url(#' + k + 'brass)"/>' +
  '<path d="M101 124 h6 M101 128 h6 M101 132 h6" stroke="#7a5a22" stroke-width="1"/>';
}

function lariat(k) {
  return shadow +
  coil(76, 58, 36, 17, "#e0cfa4", "#a98f5c", 5) +
  '<ellipse cx="112" cy="40" rx="9" ry="7" fill="none" stroke="url(#' + k + 'brass)" stroke-width="3"/>' +
  '<path d="M44 80 C34 98 42 118 56 128" fill="none" stroke="#e0cfa4" stroke-width="6" stroke-linecap="round"/>' +
  '<path d="M56 128 l-4 8 M56 128 l3 8" stroke="#c9b484" stroke-width="2"/>';
}

function rosette(k, kind) {
  const palette = {
    "blue-ribbon": { a: "#3d6fc4", b: "#1f4287", c: "#7ea2e0", tail: "#2a55a0", center: "#f4efe2" },
    "reserve-champion": { a: "#c4433c", b: "#86211e", c: "#e48a80", tail: "#a22e2a", center: "#f4efe2" },
    "grand-champion": { a: "#3d6fc4", b: "#b8312c", c: "#f1efe6", tail: "#3b5fa8", center: "#fbf6e6" },
  }[kind];
  const cx = 80, cy = 60;
  let pleats = "";
  const n = 28;
  for (let i = 0; i < n; i += 1) {
    const a0 = (i / n) * Math.PI * 2;
    const a1 = ((i + 1) / n) * Math.PI * 2;
    const am = (a0 + a1) / 2;
    const rOut = i % 2 ? 45 : 42;
    const col = kind === "grand-champion" ? [palette.a, palette.b, palette.c][i % 3] : i % 2 ? palette.a : palette.b;
    pleats += '<path d="M' + (cx + Math.cos(a0) * 14) + ' ' + (cy + Math.sin(a0) * 14) + ' L' + (cx + Math.cos(a0) * rOut) + ' ' + (cy + Math.sin(a0) * rOut) + ' L' + (cx + Math.cos(am) * (rOut + 4)) + ' ' + (cy + Math.sin(am) * (rOut + 4)) + ' L' + (cx + Math.cos(a1) * rOut) + ' ' + (cy + Math.sin(a1) * rOut) + ' Z" fill="' + col + '"/>';
  }
  let inner = "";
  for (let i = 0; i < 18; i += 1) {
    const a0 = (i / 18) * Math.PI * 2;
    const a1 = ((i + 1) / 18) * Math.PI * 2;
    const col = kind === "grand-champion" ? [palette.c, palette.a, palette.b][i % 3] : i % 2 ? palette.c : palette.a;
    inner += '<path d="M' + cx + ' ' + cy + ' L' + (cx + Math.cos(a0) * 30) + ' ' + (cy + Math.sin(a0) * 30) + ' L' + (cx + Math.cos(a1) * 30) + ' ' + (cy + Math.sin(a1) * 30) + ' Z" fill="' + col + '" opacity=".95"/>';
  }
  const tail = (x, tilt, len) => '<g transform="translate(' + x + ' 92) rotate(' + tilt + ')">' +
      '<path d="M-11 0 H11 L11 ' + len + ' L0 ' + (len - 9) + ' L-11 ' + len + ' Z" fill="' + palette.tail + '"/>' +
      '<path d="M-11 0 H-8 V' + (len - 2.5) + ' L-11 ' + len + ' Z M8 0 H11 V' + len + ' L8 ' + (len - 2.5) + ' Z" fill="url(#' + k + 'brass)"/>' +
      '<path d="M-4 6 V' + (len - 12) + '" stroke="#ffffff" stroke-opacity=".25" stroke-width="2"/>' +
    '</g>';
  return shadow +
    tail(66, 9, 50) + tail(94, -9, 50) +
    pleats +
    '<circle cx="' + cx + '" cy="' + cy + '" r="31" fill="none" stroke="url(#' + k + 'brass)" stroke-width="1.6" opacity=".9"/>' +
    inner +
    '<circle cx="' + cx + '" cy="' + cy + '" r="15" fill="url(#' + k + 'brass)"/>' +
    '<circle cx="' + cx + '" cy="' + cy + '" r="11.5" fill="' + palette.center + '"/>' +
    (kind === "grand-champion"
      ? '<path d="M73 63 L74.5 56 L78 60 L80 54 L82 60 L85.5 56 L87 63 Z" fill="#8a6420"/>'
      : '<circle cx="' + cx + '" cy="' + cy + '" r="6" fill="none" stroke="' + palette.b + '" stroke-width="1.4"/>');
}

function westernSaddle(k) {
  const L = 'url(#' + k + 'leather)';
  return shadow +
  '<path d="M22 92 C22 70 44 66 60 72 L100 72 C118 66 140 70 140 90 C140 104 124 110 112 104 L48 104 C34 110 22 104 22 92 Z" fill="' + L + '"/>' +
  '<path d="M50 100 C44 112 52 128 70 128 L96 128 C112 128 118 112 110 100 Z" fill="url(#' + k + 'leatherD)"/>' +
  stitch("M54 106 C52 118 60 124 70 124 L96 124 C106 124 112 116 108 106") +
  '<path d="M52 74 C50 50 60 40 66 44 C70 36 90 36 94 44 C102 40 110 52 108 74 Z" fill="' + L + '"/>' +
  '<path d="M62 50 C70 44 90 44 98 50 C92 66 68 66 62 50 Z" fill="#4a2a18"/>' +
  '<path d="M72 44 C70 30 74 22 80 22 C86 22 90 30 88 44 Z" fill="' + L + '"/>' +
  '<ellipse cx="80" cy="23" rx="12" ry="5" fill="url(#' + k + 'leatherD)"/>' +
  '<ellipse cx="80" cy="22" rx="9" ry="3" fill="url(#' + k + 'brass)" opacity=".9"/>' +
  '<path d="M58 84 C70 90 92 90 104 84" fill="none" stroke="#b98a4e" stroke-width="1.6" opacity=".8"/>' +
  '<path d="M30 88 c6 -4 12 -4 18 0 M112 88 c6 -4 12 -4 18 0" fill="none" stroke="#c89a5a" stroke-width="1.4" opacity=".8"/>' +
  '<circle cx="80" cy="80" r="3" fill="url(#' + k + 'silver)"/>' +
  '<path d="M112 104 C118 116 112 130 116 136" fill="none" stroke="' + L + '" stroke-width="4"/>' +
  '<circle cx="116" cy="137" r="5" fill="none" stroke="url(#' + k + 'silver)" stroke-width="2"/>';
}

function cowboyHat(k) {
  return shadow +
  '<path d="M14 104 C30 118 130 118 146 104 C132 96 120 98 112 94 L48 94 C40 98 28 96 14 104 Z" fill="url(#' + k + 'felt)"/>' +
  '<path d="M46 96 C44 70 46 40 56 34 C62 44 70 46 80 46 C90 46 98 44 104 34 C114 40 116 70 114 96 Z" fill="url(#' + k + 'felt)"/>' +
  '<path d="M80 47 C76 40 78 34 80 32 C82 34 84 40 80 47" fill="#3e2816" opacity=".6"/>' +
  '<path d="M46 90 C60 96 100 96 114 90 L114 84 C100 90 60 90 46 84 Z" fill="#2c1c11"/>' +
  '<rect x="76" y="84" width="8" height="9" rx="1.5" fill="none" stroke="url(#' + k + 'brass)" stroke-width="1.8"/>' +
  '<path d="M20 106 C40 114 120 114 140 106" fill="none" stroke="#c9a36a" stroke-width="1" opacity=".6"/>';
}

function silverSpur(k) {
  const S = 'url(#' + k + 'silver)';
  let teeth = "";
  for (let i = 0; i < 8; i += 1) { const a = (i / 8) * Math.PI * 2; teeth += '<circle cx="' + (80 + Math.cos(a) * 11) + '" cy="' + (26 + Math.sin(a) * 11) + '" r="2.2" fill="#eef1f4" stroke="#7d8791" stroke-width=".6"/>'; }
  return shadow +
  '<path d="M44 118 C30 100 32 66 56 52 C66 46 76 48 80 56" fill="none" stroke="' + S + '" stroke-width="8" stroke-linecap="round"/>' +
  '<path d="M116 118 C130 100 128 66 104 52 C94 46 84 48 80 56" fill="none" stroke="' + S + '" stroke-width="8" stroke-linecap="round"/>' +
  '<circle cx="44" cy="120" r="6" fill="' + S + '" stroke="#7d8791" stroke-width="1"/>' +
  '<circle cx="116" cy="120" r="6" fill="' + S + '" stroke="#7d8791" stroke-width="1"/>' +
  '<path d="M80 54 L80 30" stroke="' + S + '" stroke-width="7" stroke-linecap="round"/>' +
  '<circle cx="80" cy="26" r="11" fill="' + S + '" stroke="#7d8791" stroke-width="1"/>' + teeth +
  '<circle cx="80" cy="26" r="3" fill="#8d97a1"/>' +
  '<path d="M50 70 c4 6 4 14 2 22" stroke="#ffffff" stroke-width="2" opacity=".7" fill="none"/>';
}

function englishSaddle(k) {
  const L = 'url(#' + k + 'leatherD)';
  return shadow +
  '<path d="M26 86 C30 58 52 50 70 58 C78 62 86 62 94 56 C112 46 134 58 136 82 C128 76 118 78 112 86 C100 74 64 74 52 88 C44 80 34 80 26 86 Z" fill="' + L + '"/>' +
  '<path d="M40 88 C44 104 52 118 62 124 L92 124 C110 122 122 108 124 90 C110 98 54 98 40 88 Z" fill="url(#' + k + 'leather)"/>' +
  '<path d="M60 124 C60 134 70 138 78 134 L82 126" fill="none" stroke="' + L + '" stroke-width="5" stroke-linecap="round"/>' +
  stitch("M46 96 C60 104 104 104 120 96", "#b08a5a") +
  '<path d="M56 70 C66 66 76 68 80 72" stroke="#ffffff" stroke-opacity=".18" stroke-width="3" fill="none"/>' +
  '<path d="M92 110 l0 18" stroke="#5a3a24" stroke-width="3"/>' +
  '<rect x="87" y="126" width="10" height="8" rx="1.5" fill="none" stroke="url(#' + k + 'brass)" stroke-width="1.6"/>';
}

function huntCap(k) {
  return shadow +
  '<path d="M30 96 C30 54 52 34 80 34 C108 34 130 54 130 96 Z" fill="url(#' + k + 'velvet)"/>' +
  '<path d="M22 96 C40 90 120 90 138 98 C140 106 130 110 118 108 L42 108 C30 110 20 104 22 96 Z" fill="#141418"/>' +
  '<path d="M80 34 L80 92" stroke="#4a4a52" stroke-width="1.4"/>' +
  '<path d="M56 40 C50 56 48 74 50 92 M104 40 C110 56 112 74 110 92" stroke="#3a3a42" stroke-width="1.2" fill="none"/>' +
  '<circle cx="80" cy="36" r="4" fill="url(#' + k + 'brass)"/>' +
  '<path d="M40 100 C64 96 100 96 122 100" stroke="#2a2a30" stroke-width="1" fill="none"/>' +
  '<path d="M44 110 C60 128 100 128 116 110" fill="none" stroke="#2a221c" stroke-width="2.4"/>';
}

function bridle(k) {
  const L = 'url(#' + k + 'leatherD)';
  return shadow +
  '<path d="M80 16 c-8 0 -10 8 -4 12" fill="none" stroke="url(#' + k + 'brass)" stroke-width="3"/>' +
  '<path d="M56 30 C40 40 36 70 42 96" fill="none" stroke="' + L + '" stroke-width="6" stroke-linecap="round"/>' +
  '<path d="M104 30 C120 40 124 70 118 96" fill="none" stroke="' + L + '" stroke-width="6" stroke-linecap="round"/>' +
  '<path d="M50 30 C64 40 96 40 110 30" fill="none" stroke="' + L + '" stroke-width="7" stroke-linecap="round"/>' +
  '<path d="M44 70 C60 78 100 78 116 70" fill="none" stroke="' + L + '" stroke-width="6" stroke-linecap="round"/>' +
  '<path d="M42 96 C50 112 110 112 118 96" fill="none" stroke="' + L + '" stroke-width="6" stroke-linecap="round"/>' +
  stitch("M56 30 C40 40 36 70 42 96", "#c9a878") + stitch("M104 30 C120 40 124 70 118 96", "#c9a878") +
  buckle(k, 44, 52, 9, 7) + buckle(k, 107, 52, 9, 7) +
  '<circle cx="44" cy="98" r="7" fill="none" stroke="url(#' + k + 'brass)" stroke-width="2.6"/>' +
  '<circle cx="116" cy="98" r="7" fill="none" stroke="url(#' + k + 'brass)" stroke-width="2.6"/>' +
  '<path d="M50 104 C60 112 100 112 110 104" fill="none" stroke="url(#' + k + 'brass)" stroke-width="3.4"/>' +
  '<path d="M44 105 C34 118 40 134 52 136 C60 138 62 128 56 124" fill="none" stroke="' + L + '" stroke-width="3.5"/>' +
  '<path d="M116 105 C126 118 120 134 108 136 C100 138 98 128 104 124" fill="none" stroke="' + L + '" stroke-width="3.5"/>';
}

function showJump(k) {
  return shadow +
  '<rect x="34" y="30" width="8" height="106" rx="2" fill="#f7f3ea" stroke="#cfc6b4" stroke-width=".8"/>' +
  '<rect x="118" y="30" width="8" height="106" rx="2" fill="#f7f3ea" stroke="#cfc6b4" stroke-width=".8"/>' +
  [44, 58, 72, 86, 100, 114].map((y, i) => '<rect x="34" y="' + y + '" width="8" height="6" fill="' + (i % 2 ? "#f7f3ea" : "#2f4f3a") + '"/><rect x="118" y="' + y + '" width="8" height="6" fill="' + (i % 2 ? "#2f4f3a" : "#f7f3ea") + '"/>').join("") +
  '<path d="M28 136 h20 M112 136 h20" stroke="#3a2a1c" stroke-width="4" stroke-linecap="round"/>' +
  '<rect x="30" y="66" width="16" height="4" rx="1" fill="url(#' + k + 'brass)"/>' +
  '<rect x="114" y="66" width="16" height="4" rx="1" fill="url(#' + k + 'brass)"/>' +
  '<rect x="42" y="64" width="76" height="8" rx="4" fill="#f7f3ea"/>' +
  [50, 66, 82, 98].map((x) => '<rect x="' + x + '" y="64" width="8" height="8" fill="#a8322c"/>').join("") +
  '<rect x="30" y="96" width="16" height="4" rx="1" fill="url(#' + k + 'brass)"/>' +
  '<rect x="114" y="96" width="16" height="4" rx="1" fill="url(#' + k + 'brass)"/>' +
  '<rect x="42" y="94" width="76" height="8" rx="4" fill="#2f4f3a"/>' +
  [58, 74, 90].map((x) => '<rect x="' + x + '" y="94" width="8" height="8" fill="#f7f3ea"/>').join("") +
  '<path d="M24 136 C30 128 40 128 44 136 M116 136 C122 128 132 128 138 136" fill="#4f7338" opacity=".8"/>';
}

function peppermintTin(k) {
  return shadow +
  '<rect x="36" y="60" width="88" height="70" rx="10" fill="#f4efe4" stroke="#b9ad98" stroke-width="1"/>' +
  '<rect x="36" y="52" width="88" height="18" rx="6" fill="url(#' + k + 'brass)"/>' +
  [0, 1, 2, 3, 4].map((i) => '<rect x="' + (44 + i * 16) + '" y="70" width="8" height="60" fill="#b8342e" opacity=".9"/>').join("") +
  '<rect x="50" y="84" width="60" height="30" rx="4" fill="#fbf7ee" stroke="url(#' + k + 'brass)" stroke-width="1.6"/>' +
  '<text x="80" y="97" text-anchor="middle" font-family="Fraunces, Georgia, serif" font-size="9" fill="#7a2a24" font-style="italic">Peppermint</text>' +
  '<text x="80" y="108" text-anchor="middle" font-family="Nunito Sans, sans-serif" font-size="6" fill="#7a5a22" letter-spacing="1.5">TREATS</text>' +
  '<g transform="translate(118 118)"><circle r="12" fill="#fbf7ee" stroke="#d8cdbd"/><path d="M0 -12 A12 12 0 0 1 10 6 L0 0 Z M0 12 A12 12 0 0 1 -10 -6 L0 0 Z M12 0 A12 12 0 0 1 -6 10 L0 0 Z M-12 0 A12 12 0 0 1 6 -10 L0 0 Z" fill="#c8382f"/></g>';
}

function sugarCubes(k) {
  const cube = (x, y, s = 22) => '<g>' +
    '<path d="M' + x + ' ' + y + ' l' + s * 0.55 + ' ' + (-s * 0.3) + ' l' + s * 0.55 + ' ' + s * 0.3 + ' l' + (-s * 0.55) + ' ' + s * 0.3 + ' Z" fill="#ffffff"/>' +
    '<path d="M' + x + ' ' + y + ' l' + s * 0.55 + ' ' + s * 0.3 + ' l0 ' + s * 0.62 + ' l' + (-s * 0.55) + ' ' + (-s * 0.3) + ' Z" fill="#efe9dc"/>' +
    '<path d="M' + (x + s * 1.1) + ' ' + y + ' l' + (-s * 0.55) + ' ' + s * 0.3 + ' l0 ' + s * 0.62 + ' l' + s * 0.55 + ' ' + (-s * 0.3) + ' Z" fill="#e2dbcc"/>' +
  '</g>';
  return shadow +
  '<ellipse cx="80" cy="124" rx="52" ry="12" fill="#e9e3d6" stroke="url(#' + k + 'brass)" stroke-width="2"/>' +
  '<ellipse cx="80" cy="120" rx="42" ry="8" fill="#f8f5ee"/>' +
  cube(40, 104) + cube(70, 108) + cube(98, 102) +
  cube(56, 86) + cube(84, 84) +
  cube(70, 64);
}

function treatBasket(k) {
  return shadow +
  '<path d="M46 70 C46 30 114 30 114 70" fill="none" stroke="url(#' + k + 'wicker)" stroke-width="6"/>' +
  '<path d="M48 70 C48 36 112 36 112 70" fill="none" stroke="#e0bb80" stroke-width="1.4" stroke-dasharray="3 3"/>' +
  '<circle cx="60" cy="70" r="15" fill="url(#' + k + 'apple)"/>' +
  '<circle cx="100" cy="68" r="16" fill="url(#' + k + 'green)"/>' +
  '<circle cx="80" cy="62" r="15" fill="url(#' + k + 'apple)"/>' +
  '<path d="M80 48 c0 -5 2 -8 5 -10" stroke="#5a3a1c" stroke-width="2" fill="none"/>' +
  '<path d="M84 40 c6 -4 10 -2 11 1 c-4 3 -8 2 -11 -1Z" fill="#5f8434"/>' +
  '<path d="M60 56 c0 -4 1 -6 3 -8" stroke="#5a3a1c" stroke-width="2"/>' +
  '<g transform="translate(112 44) rotate(28)"><path d="M0 0 L8 44 L-8 44 Z" fill="#e8802a"/><path d="M-3 8 L-1 40" stroke="#f4a85a" stroke-width="1.4"/><path d="M-6 0 C-10 -10 -4 -16 -2 -8 C0 -18 6 -16 4 -8 C10 -12 10 -4 6 0Z" fill="#4f8334"/></g>' +
  '<g transform="translate(50 46) rotate(-24)"><path d="M0 0 L7 40 L-7 40 Z" fill="#e8802a"/><path d="M-5 0 C-9 -10 -3 -14 -1 -7 C1 -16 6 -14 4 -7 C9 -11 9 -3 5 0Z" fill="#4f8334"/></g>' +
  '<path d="M34 76 L126 76 L116 132 L44 132 Z" fill="url(#' + k + 'wicker)"/>' +
  [86, 96, 106, 116, 126].map((y) => '<path d="M' + (36 + (y - 76) * 0.18) + ' ' + y + ' L' + (124 - (y - 76) * 0.18) + ' ' + y + '" stroke="#6e4a24" stroke-width="1.2" opacity=".55"/>').join("") +
  [50, 62, 74, 86, 98, 110].map((x) => '<path d="M' + x + ' 78 L' + (x + (x - 80) * 0.12) + ' 130" stroke="#e2bd84" stroke-width="1.2" opacity=".6"/>').join("") +
  '<rect x="32" y="72" width="96" height="8" rx="3" fill="#b98a4e"/>';
}

function cookieJar(k) {
  return shadow +
  '<path d="M44 62 C36 70 36 118 46 130 L114 130 C124 118 124 70 116 62 Z" fill="#efe2c6" stroke="#c9b48c" stroke-width="1"/>' +
  '<path d="M48 66 C44 80 44 112 50 124" stroke="#ffffff" stroke-width="4" opacity=".6" fill="none"/>' +
  '<rect x="40" y="56" width="80" height="10" rx="3" fill="#d8c49c"/>' +
  '<ellipse cx="80" cy="54" rx="42" ry="8" fill="#9a6a3c"/>' +
  '<ellipse cx="80" cy="52" rx="42" ry="8" fill="#b5824c"/>' +
  '<circle cx="80" cy="44" r="6" fill="#8a5a30"/>' +
  [[62, 92], [86, 86], [74, 108], [98, 106]].map(([x, y]) => '<g transform="translate(' + x + ' ' + y + ')"><circle r="9" fill="#c99155"/><circle cx="-3" cy="-2" r="1.6" fill="#5a3418"/><circle cx="3" cy="2" r="1.6" fill="#5a3418"/><circle cx="1" cy="-4" r="1.4" fill="#5a3418"/></g>').join("");
}

function hayBale(k) {
  let strands = "";
  for (let i = 0; i < 26; i += 1) {
    const y = 62 + (i * 67) / 26;
    const x1 = 30 + ((i * 37) % 20);
    strands += '<path d="M' + x1 + ' ' + y.toFixed(1) + ' q ' + (20 + (i % 5) * 6) + ' ' + (i % 2 ? -2 : 2) + ' ' + (60 + (i % 7) * 5) + ' 0" stroke="' + (i % 3 ? "#b8923f" : "#f0dc96") + '" stroke-width="1" fill="none" opacity=".7"/>';
  }
  return shadow +
  '<rect x="28" y="58" width="104" height="74" rx="8" fill="url(#' + k + 'hay)"/>' +
  '<path d="M28 66 C28 58 36 58 40 58 L120 58 C128 58 132 62 132 66 L132 72 L28 72 Z" fill="#efd98e" opacity=".7"/>' +
  strands +
  '<rect x="54" y="56" width="7" height="78" rx="2" fill="#8d7040"/>' +
  '<rect x="99" y="56" width="7" height="78" rx="2" fill="#8d7040"/>' +
  '<path d="M54 58 v74 M61 58 v74 M99 58 v74 M106 58 v74" stroke="#c9b07a" stroke-width=".8" stroke-dasharray="2 2"/>' +
  '<path d="M74 94 c4 -6 10 -6 12 0 c-4 4 -8 4 -12 0Z M86 94 c-4 -6 -10 -6 -12 0" fill="none" stroke="#6e5428" stroke-width="2.4"/>' +
  '<circle cx="80" cy="94" r="2.4" fill="#6e5428"/>';
}

function treatBall(k) {
  return shadow +
  '<path d="M80 10 v34" stroke="#c9b487" stroke-width="3.4"/>' +
  '<path d="M80 10 v34" stroke="#9a7d4c" stroke-width="3.4" stroke-dasharray="2 3" opacity=".6"/>' +
  '<circle cx="80" cy="88" r="42" fill="#a8322c"/>' +
  '<circle cx="80" cy="88" r="42" fill="url(#' + k + 'sheen)"/>' +
  '<path d="M38 88 a42 42 0 0 0 84 0" fill="#8a2622" opacity=".35"/>' +
  '<ellipse cx="80" cy="88" rx="42" ry="12" fill="none" stroke="#f0d7a2" stroke-width="4"/>' +
  '<circle cx="80" cy="104" r="11" fill="#5e1a18"/>' +
  '<circle cx="76" cy="101" r="5" fill="#d9a24a"/>' +
  '<circle cx="66" cy="72" r="6" fill="#ffffff" opacity=".28"/>';
}

function frameArt(k, style) {
  const fill = style === "gold" ? 'url(#' + k + 'brass)' : style === "silver" ? 'url(#' + k + 'silver)' : "#355e3b";
  const edge = style === "gold" ? "#7a5a22" : style === "silver" ? "#7d8791" : "#1f3a24";
  return shadow +
  '<rect x="40" y="20" width="80" height="112" rx="3" fill="' + fill + '" stroke="' + edge + '" stroke-width="1.2"/>' +
  '<rect x="46" y="26" width="68" height="100" fill="none" stroke="#ffffff" stroke-opacity=".45" stroke-width="1.2"/>' +
  '<rect x="52" y="32" width="56" height="88" fill="#f6efe0" stroke="' + edge + '" stroke-opacity=".5"/>' +
  '<rect x="58" y="38" width="44" height="76" fill="#d9c39e"/>' +
  '<path d="M58 96 L72 78 L82 90 L90 80 L102 96 L102 114 L58 114 Z" fill="#8a9a6a"/>' +
  '<circle cx="90" cy="52" r="6" fill="#f4dfa0"/>' +
  '<ellipse cx="80" cy="86" rx="12" ry="9" fill="#8a5430"/>' +
  '<path d="M72 80 C70 70 76 66 80 68 C86 64 90 72 88 80 Z" fill="#8a5430"/>' +
  '<path d="M86 70 l4 -6 l0 8" fill="#6e3418"/>' +
  (style === "custom" ? '<g>' + ["#8e2b25", "#1f2f57", "#c98a92", "#3aa6a0"].map((c, i) => '<circle cx="' + (62 + i * 12) + '" cy="138" r="4.5" fill="' + c + '" stroke="#fff" stroke-width="1.2"/>').join("") + '</g>' : "");
}

function memoryVideo(k) {
  return shadow +
  '<rect x="30" y="34" width="100" height="92" rx="6" fill="#2a211c" stroke="url(#' + k + 'brass)" stroke-width="2.4"/>' +
  [42, 58, 74, 90, 106].map((y) => '<rect x="34" y="' + y + '" width="6" height="8" rx="1" fill="#efe4cc" opacity=".85"/><rect x="120" y="' + y + '" width="6" height="8" rx="1" fill="#efe4cc" opacity=".85"/>').join("") +
  '<rect x="44" y="40" width="72" height="80" fill="#6f8aa0"/>' +
  '<path d="M44 100 L62 78 L76 92 L90 74 L116 100 L116 120 L44 120 Z" fill="#6f8a52"/>' +
  '<circle cx="100" cy="56" r="7" fill="#f4dfa0"/>' +
  '<ellipse cx="76" cy="94" rx="16" ry="10" fill="#7a4526"/>' +
  '<path d="M64 88 C60 74 70 68 76 72 C84 66 90 76 88 88 Z" fill="#7a4526"/>' +
  '<path d="M84 72 l6 -8 l-1 10" fill="#5a3018"/>' +
  '<circle cx="80" cy="80" r="13" fill="#ffffff" opacity=".82"/>' +
  '<path d="M76 73 L88 80 L76 87 Z" fill="#3a2414"/>';
}

function extraPhotos(k) {
  return shadow +
  '<g transform="rotate(-10 70 80)"><rect x="34" y="36" width="66" height="80" rx="2" fill="#fffdf8" stroke="#d8cdbb"/><rect x="40" y="42" width="54" height="56" fill="#cbb48e"/></g>' +
  '<g transform="rotate(8 92 80)"><rect x="60" y="32" width="66" height="80" rx="2" fill="#fffdf8" stroke="#d8cdbb"/><rect x="66" y="38" width="54" height="56" fill="#b9c6a0"/><ellipse cx="93" cy="74" rx="14" ry="10" fill="#8a5430"/><path d="M84 68 C82 56 90 52 94 56 C100 50 104 60 102 68Z" fill="#8a5430"/></g>' +
  '<rect x="52" y="44" width="60" height="76" rx="2" fill="#fffdf8" stroke="url(#' + k + 'brass)" stroke-width="1.6"/>' +
  '<rect x="58" y="50" width="48" height="52" fill="#d8c39c"/>' +
  '<circle cx="70" cy="62" r="5" fill="#f4dfa0"/>' +
  '<path d="M58 92 L72 76 L82 86 L90 78 L106 92 L106 102 L58 102 Z" fill="#8a9a6a"/>';
}

const PLUSH = {
  "plush-chestnut": { coat: "#b0603a", light: "#cf8358", shade: "#7e3e1e", mane: "#f2e3bf", maneShade: "#d6bf93", legs: "#b0603a", hoof: "#4a2c1c", muzzle: "#c98a6a", blaze: "star-blaze", halter: "#b5433a" },
  "plush-bay": { coat: "#8a4a2a", light: "#a9663f", shade: "#5a2c16", mane: "#221a16", maneShade: "#120e0c", legs: "#2a201b", hoof: "#17110e", muzzle: "#4a3026", halter: "#c8913f" },
  "plush-black": { coat: "#34313a", light: "#514d59", shade: "#1a181d", mane: "#1a181d", maneShade: "#0c0b0e", legs: "#26232a", hoof: "#121014", muzzle: "#3a3640", blaze: "star", halter: "#8e2f45" },
  "plush-gray": { coat: "#c3c7cd", light: "#e2e5e9", shade: "#949aa3", mane: "#e9ebee", maneShade: "#c4c8ce", legs: "#aeb2b9", hoof: "#6f747c", muzzle: "#a9adb4", mark: "dapple", halter: "#3f6b4a" },
  "plush-palomino": { coat: "#dfb465", light: "#f0cf8c", shade: "#b88a3e", mane: "#f7ecc9", maneShade: "#dfcda0", legs: "#dfb465", hoof: "#8a6532", muzzle: "#d2a55c", halter: "#b5433a" },
  "plush-buckskin": { coat: "#d0ab6c", light: "#e4c68e", shade: "#a8834a", mane: "#2e251d", maneShade: "#1a140f", legs: "#3d3127", hoof: "#221a14", muzzle: "#4e3d2f", halter: "#3f6b4a" },
  "plush-paint": { coat: "#85502f", light: "#a56a45", shade: "#5c3520", mane: "#4a3022", maneShade: "#2e1d14", legs: "#f1ece2", hoof: "#5a3a28", muzzle: "#eccfc3", mark: "paint", halter: "#c8913f" },
  "plush-appaloosa": { coat: "#a4603a", light: "#c27d53", shade: "#7a4426", mane: "#efe6d6", maneShade: "#cdbfa8", legs: "#94542f", hoof: "#4e2e1d", muzzle: "#dcbdb1", mark: "blanket", halter: "#8e2f45" },
  "plush-cremello": { coat: "#f3eee4", light: "#fffdf8", shade: "#d3cabb", mane: "#fbf8f1", maneShade: "#e2dacb", legs: "#f3eee4", hoof: "#cdbfae", muzzle: "#eab8b1", halter: "#b5654a" },
};

function plushFluff(cx, cy, rx, ry, fill, rot = 0, spikes = 11) {
  // soft tufted cloud outline for fluffy plush mane/tail
  const pts = [];
  const n = spikes * 2;
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2;
    const f = i % 2 === 0 ? 1 : 0.8;
    pts.push([cx + Math.cos(a) * rx * f, cy + Math.sin(a) * ry * f]);
  }
  let d = "";
  for (let i = 0; i < n; i += 1) {
    const p = pts[i];
    const q = pts[(i + 1) % n];
    const mx = (p[0] + q[0]) / 2;
    const my = (p[1] + q[1]) / 2;
    d += (i === 0 ? "M" + mx.toFixed(1) + " " + my.toFixed(1) : "") + " Q" + q[0].toFixed(1) + " " + q[1].toFixed(1) + " " + ((q[0] + pts[(i + 2) % n][0]) / 2).toFixed(1) + " " + ((q[1] + pts[(i + 2) % n][1]) / 2).toFixed(1);
  }
  return '<path d="' + d + 'Z" fill="' + fill + '" transform="rotate(' + rot + ' ' + cx + ' ' + cy + ')"/>';
}

function plush(k, id) {
  const c = PLUSH[id] || PLUSH["plush-chestnut"];
  const g = k + "pl";
  const pale = id === "plush-cremello" || id === "plush-gray";
  const edge = id === "plush-cremello" ? ' stroke="#d3c7b3" stroke-width="1"' : "";
  const seam = id === "plush-black" ? "#7a7484" : pale ? "#a89b86" : "#f6e2c4";
  let s = "<defs>" +
    '<radialGradient id="' + g + 'body" cx=".42" cy=".22" r=".9"><stop offset="0" stop-color="' + c.light + '"/><stop offset=".55" stop-color="' + c.coat + '"/><stop offset="1" stop-color="' + c.shade + '"/></radialGradient>' +
    '<radialGradient id="' + g + 'head" cx=".42" cy=".28" r=".85"><stop offset="0" stop-color="' + c.light + '"/><stop offset=".6" stop-color="' + c.coat + '"/><stop offset="1" stop-color="' + c.shade + '"/></radialGradient>' +
    '<radialGradient id="' + g + 'muz" cx=".4" cy=".28" r=".8"><stop offset="0" stop-color="#ffffff" stop-opacity=".35"/><stop offset=".55" stop-color="' + c.muzzle + '"/><stop offset="1" stop-color="' + c.muzzle + '"/></radialGradient>' +
    '<radialGradient id="' + g + 'eye" cx=".35" cy=".3" r=".7"><stop offset="0" stop-color="#6a6468"/><stop offset=".4" stop-color="#1a1718"/><stop offset="1" stop-color="#030202"/></radialGradient>' +
    '<linearGradient id="' + g + 'hoof" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".18"/><stop offset=".35" stop-color="#000000" stop-opacity="0"/><stop offset="1" stop-color="#000000" stop-opacity=".25"/></linearGradient>' +
    "</defs>";
  s += '<ellipse cx="82" cy="145" rx="56" ry="6.5" fill="#3a2414" opacity=".2"/>';

  // big fluffy tail spilling out behind the rump on the left
  s += plushFluff(30, 116, 18, 24, c.maneShade, -14, 11) +
    plushFluff(31, 115, 15, 21, c.mane, -14, 11) +
    '<path d="M26 100 C22 110 22 122 26 132" stroke="' + c.maneShade + '" stroke-width="1.2" fill="none" opacity=".55" stroke-linecap="round"/>' +
    '<path d="M35 99 C33 110 33 122 36 131" stroke="' + c.maneShade + '" stroke-width="1.2" fill="none" opacity=".45" stroke-linecap="round"/>';

  // fluffy mane behind the head and neck (left/back side)
  s += plushFluff(58, 46, 13, 26, c.maneShade, 22, 12) + plushFluff(59, 46, 10.5, 23, c.mane, 22, 12);

  // plump seated body: wide round bottom, chest tapering up to the neck
  const body = "M80 70 C100 70 116 82 121 100 C127 120 122 138 104 141 L56 141 C38 138 33 120 39 100 C44 82 60 70 80 70Z";
  s += '<path d="' + body + '" fill="url(#' + g + 'body)"' + edge + "/>";

  // folded hind legs at the sides: round bottom hoof pads facing forward
  s += '<ellipse cx="47" cy="122" rx="13" ry="17" fill="' + c.legs + '"' + edge + "/>" +
    '<ellipse cx="46" cy="133" rx="12.5" ry="8.5" fill="' + c.hoof + '"/>' +
    '<ellipse cx="46" cy="133" rx="12.5" ry="8.5" fill="url(#' + g + 'hoof)"/>' +
    '<path d="M37 117 C40 112 47 110 53 113" stroke="#ffffff" stroke-opacity=".2" stroke-width="2.2" fill="none" stroke-linecap="round"/>';
  s += '<ellipse cx="113" cy="124" rx="12" ry="15" fill="' + c.legs + '"' + edge + "/>" +
    '<ellipse cx="114" cy="133" rx="11.5" ry="8" fill="' + c.hoof + '"/>' +
    '<ellipse cx="114" cy="133" rx="11.5" ry="8" fill="url(#' + g + 'hoof)"/>';

  // markings
  if (c.mark === "paint") {
    s += '<path d="M104 76 C114 82 122 92 122 106 C122 122 116 134 106 140 C110 126 108 112 102 100 C98 90 98 82 104 76Z" fill="#f6f2ea"/>' +
      '<path d="M40 104 C46 100 52 106 50 114 C49 120 43 124 38 120 C35 114 36 108 40 104Z" fill="#f6f2ea"/>';
  }
  if (c.mark === "blanket") {
    s += '<path d="M40 104 C52 92 70 90 80 92 C90 90 108 92 120 104 C124 118 120 132 112 138 L48 138 C40 132 36 118 40 104Z" fill="#f6f2ea" opacity=".95"/>' +
      [[52, 108], [64, 100], [96, 100], [108, 108], [58, 120], [104, 120], [112, 128], [48, 128], [80, 134]].map(([x, y]) => '<circle cx="' + x + '" cy="' + y + '" r="2.7" fill="#6a3a22"/>').join("");
  }
  if (c.mark === "dapple") {
    s += [[50, 100], [60, 88], [104, 90], [112, 104], [44, 116], [116, 118]].map(([x, y]) => '<circle cx="' + x + '" cy="' + y + '" r="4.6" fill="#a3a8b0" opacity=".55"/><circle cx="' + (x - 1) + '" cy="' + (y - 1) + '" r="2.2" fill="#e4e7eb" opacity=".6"/>').join("");
  }

  // chunky straight front legs planted forward
  for (const x of [69, 91]) {
    s += '<rect x="' + (x - 10) + '" y="96" width="20" height="46" rx="10" fill="' + c.legs + '"' + edge + "/>" +
      '<path d="M' + (x - 10) + ' 129 L' + (x + 10) + ' 129 L' + (x + 10) + ' 133 Q' + (x + 10) + ' 142 ' + x + ' 142 Q' + (x - 10) + ' 142 ' + (x - 10) + ' 133 Z" fill="' + c.hoof + '"/>' +
      '<path d="M' + (x - 10) + ' 129 L' + (x + 10) + ' 129 L' + (x + 10) + ' 133 Q' + (x + 10) + ' 142 ' + x + ' 142 Q' + (x - 10) + ' 142 ' + (x - 10) + ' 133 Z" fill="url(#' + g + 'hoof)"/>' +
      '<path d="M' + (x - 5) + ' 103 L' + (x - 5) + ' 122" stroke="#ffffff" stroke-opacity=".18" stroke-width="2.2" stroke-linecap="round"/>';
  }
  // belly seam stitch between the front legs
  s += '<path d="M80 100 L80 128" stroke="' + seam + '" stroke-width="1" stroke-dasharray="2 2.4" fill="none" opacity=".6"/>';

  // short thick neck
  s += '<path d="M64 82 C62 66 68 54 80 50 L100 58 C96 68 98 78 99 86 C88 91 72 90 64 82Z" fill="url(#' + g + 'body)"' + edge + "/>";

  // fluffy mane down the crest, in front of the neck edge on the left
  s += plushFluff(62, 70, 9, 14, c.maneShade, 10, 9) + plushFluff(63, 70, 7, 12, c.mane, 10, 9) +
    '<path d="M60 26 C54 38 53 54 56 68" stroke="' + c.maneShade + '" stroke-width="1.1" fill="none" opacity=".55" stroke-linecap="round"/>';

  // oversized stuffed head, three-quarter view facing right
  s += '<g transform="rotate(6 84 48)">' +
    '<ellipse cx="83" cy="47" rx="26" ry="22" fill="url(#' + g + 'head)"' + edge + "/>" +
    // big soft rounded snout
    '<ellipse cx="104" cy="59" rx="17" ry="12.5" fill="url(#' + g + 'muz)"/>' +
    '<ellipse cx="100" cy="54" rx="9" ry="4.5" fill="#ffffff" opacity=".2"/>' +
    '<ellipse cx="110" cy="56" rx="1.9" ry="2.5" fill="#3a241c" opacity=".8" transform="rotate(20 110 56)"/>' +
    '<ellipse cx="101" cy="62" rx="1.7" ry="2.2" fill="#3a241c" opacity=".7"/>' +
    '<path d="M99 66 Q105 69.5 113 65" stroke="#3a241c" stroke-width="1.1" fill="none" stroke-linecap="round" opacity=".7"/>' +
    "</g>";

  // blaze / star
  if (c.blaze === "star-blaze" || c.mark === "paint") {
    const w = c.mark === "paint" ? "#f6f2ea" : "#f8f4ec";
    s += '<path d="M80 30 C86 29 90 33 89 38 C92 45 95 51 98 56 C93 60 87 59 85 55 C83 48 78 40 78 35 C77 32 78 31 80 30Z" fill="' + w + '"/>';
  }
  if (c.blaze === "star") {
    s += '<path d="M82 34 l1.8 3.6 l3.8 .4 l-2.8 2.6 l.8 3.8 l-3.4 -2 l-3.2 2 l.8 -3.8 l-2.8 -2.6 l3.8 -.4Z" fill="#f8f4ec"/>';
  }

  // perky plush ears with pink inner ear
  s += '<path d="M66 34 C62 24 62 13 67 9 C73 13 76 24 76 33 Z" fill="url(#' + g + 'head)"' + edge + "/>" +
    '<path d="M88 29 C89 18 93 9 98 6 C102 13 100 25 96 32 Z" fill="url(#' + g + 'head)"' + edge + "/>" +
    '<path d="M67.5 30 C65.5 23 65.5 16 68 13 C71 16 73 24 73 30 Z" fill="#d9a29b"/>' +
    '<path d="M90.5 27 C91 20 93.5 14 96.5 11 C98.5 16 97 24 94.5 28.5 Z" fill="#d9a29b"/>';

  // fluffy forelock tuft between the ears, big and poofy like the reference
  s += plushFluff(80, 24, 15, 11, c.maneShade, -8, 10) + plushFluff(81, 24, 12.5, 9, c.mane, -8, 10) +
    plushFluff(88, 32, 7, 8, c.mane, -25, 8);

  // glossy button eye with tiny highlight
  s += '<circle cx="86" cy="45" r="5" fill="url(#' + g + 'eye)"/>' +
    '<circle cx="84.2" cy="43.1" r="1.8" fill="#ffffff"/>' +
    '<circle cx="87.9" cy="47" r=".8" fill="#ffffff" opacity=".75"/>';
  s += '<ellipse cx="92" cy="54" rx="4.8" ry="2.8" fill="#e89a96" opacity=".45" transform="rotate(10 92 54)"/>';

  // cute mini fabric halter: noseband across the muzzle, cheek strap, tiny brass ring
  const h = c.halter;
  s += '<path d="M95 50 C102 48 112 50 119 56" stroke="' + h + '" stroke-width="3.2" fill="none" stroke-linecap="round"/>' +
    '<path d="M95 50 C90 55 88 62 90 68" stroke="' + h + '" stroke-width="3.2" fill="none" stroke-linecap="round"/>' +
    '<path d="M92 42 C96 48 98 57 98 65" stroke="' + h + '" stroke-width="2.8" fill="none" stroke-linecap="round"/>' +
    '<circle cx="95.5" cy="50.5" r="2.7" fill="none" stroke="#d4af5f" stroke-width="1.5"/>';
  return s;
}

export function memorialNoteArt() {
  const k = "mn" + (uid += 1);
  return '<svg class="shop-art" viewBox="0 0 160 160" aria-hidden="true" focusable="false">' + defs(k) + shadow +
  '<g transform="rotate(-4 80 80)"><rect x="34" y="26" width="92" height="112" rx="3" fill="#efe4cc" stroke="#d6c6a6"/></g>' +
  '<rect x="32" y="22" width="96" height="116" rx="3" fill="url(#' + k + 'paper)" stroke="#d9ccb2"/>' +
  '<rect x="38" y="28" width="84" height="104" fill="none" stroke="url(#' + k + 'brass)" stroke-width="2"/>' +
  '<rect x="42" y="32" width="76" height="96" fill="none" stroke="url(#' + k + 'brass)" stroke-width=".8"/>' +
  [[38, 28], [122, 28], [38, 132], [122, 132]].map(([x, y]) => '<circle cx="' + x + '" cy="' + y + '" r="2.4" fill="url(#' + k + 'brass)"/>').join("") +
  '<path d="M80 44 c-4 -6 -12 -2 -8 4 l8 8 l8 -8 c4 -6 -4 -10 -8 -4Z" fill="#8e2422" opacity=".85"/>' +
  [66, 76, 86, 96].map((y, i) => '<path d="M52 ' + y + ' C64 ' + (y - 2) + ' 76 ' + (y + 2) + ' ' + (i === 3 ? 90 : 108) + ' ' + y + '" stroke="#6b5a48" stroke-width="1.4" fill="none" opacity=".55" stroke-linecap="round"/>').join("") +
  '<path d="M88 106 C96 100 100 108 108 102" stroke="#3a2a4a" stroke-width="1.4" fill="none"/>' +
  '<g transform="translate(112 120)"><circle r="14" fill="url(#' + k + 'wax)"/><circle r="10" fill="none" stroke="#d9705e" stroke-width="1" opacity=".7"/><path d="M0 -6 C-3 -2 -6 0 -6 3 C-6 6 -3 7 0 5 C3 7 6 6 6 3 C6 0 3 -2 0 -6Z" fill="#e8a08e" opacity=".8"/></g>' +
  '</svg>';
}


// $5.99 "Gift a Place in the Barn" e-gift card: ivory & antique gold card in an envelope, brass horseshoe wax seal, ribbon.
export function giftCardArt() {
  const k = "gc" + (uid += 1);
  return '<svg class="shop-art" viewBox="0 0 160 160" aria-hidden="true" focusable="false">' + defs(k) + shadow +
  '<defs><linearGradient id="' + k + 'ivory" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fffdf8"/><stop offset="1" stop-color="#f3e7cf"/></linearGradient>' +
  '<linearGradient id="' + k + 'env" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f8efdc"/><stop offset="1" stop-color="#e9d9b8"/></linearGradient>' +
  '<linearGradient id="' + k + 'rib" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7a1f22"/><stop offset=".5" stop-color="#a8322f"/><stop offset="1" stop-color="#6e1b1e"/></linearGradient>' +
  '<radialGradient id="' + k + 'wax" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#f1d58a"/><stop offset=".5" stop-color="#c9a24e"/><stop offset="1" stop-color="#8a6526"/></radialGradient></defs>' +
  // envelope behind
  '<g transform="rotate(-6 80 92)"><rect x="22" y="58" width="116" height="74" rx="5" fill="url(#' + k + 'env)" stroke="#d3bd90"/>' +
  '<path d="M22 63 L80 104 L138 63" fill="none" stroke="#d3bd90" stroke-width="1.2"/></g>' +
  // ivory gift card
  '<g transform="rotate(4 84 76)"><rect x="34" y="26" width="98" height="92" rx="6" fill="url(#' + k + 'ivory)" stroke="url(#' + k + 'brass)" stroke-width="1.8"/>' +
  '<rect x="40" y="32" width="86" height="80" rx="4" fill="none" stroke="url(#' + k + 'brass)" stroke-width=".8"/>' +
  [[40, 32], [126, 32], [40, 112], [126, 112]].map(([x, y]) => '<circle cx="' + x + '" cy="' + y + '" r="1.8" fill="url(#' + k + 'brass)"/>').join("") +
  '<text x="83" y="52" text-anchor="middle" font-family="Georgia, serif" font-size="8.5" letter-spacing="1.6" fill="#8a6526">GIFT CARD</text>' +
  '<path d="M58 58 H108" stroke="url(#' + k + 'brass)" stroke-width=".8"/>' +
  '<text x="83" y="76" text-anchor="middle" font-family="Georgia, serif" font-size="17" fill="#5a3b24">$5.99</text>' +
  '<text x="83" y="89" text-anchor="middle" font-family="Georgia, serif" font-style="italic" font-size="7.5" fill="#7a6248">A Place in the Barn</text>' +
  '</g>' +
  // ribbon across the envelope front
  '<path d="M18 112 H142 V126 H18 Z" fill="url(#' + k + 'rib)"/>' +
  '<path d="M18 112 H142" stroke="#e6c97e" stroke-width=".8" opacity=".7"/><path d="M18 126 H142" stroke="#e6c97e" stroke-width=".8" opacity=".7"/>' +
  // envelope front pocket sides
  '<path d="M22 132 L22 96 L62 124 Z" fill="#f1e3c6" opacity=".0"/>' +
  // brass horseshoe wax seal
  '<circle cx="80" cy="119" r="17" fill="url(#' + k + 'wax)" stroke="#7a5a20" stroke-width=".8"/>' +
  '<circle cx="80" cy="119" r="13.5" fill="none" stroke="#f6e3a8" stroke-width=".9" opacity=".8"/>' +
  '<path d="M72.5 128 V119.5 A7.5 7.5 0 0 1 87.5 119.5 V128" fill="none" stroke="#fff4cf" stroke-width="3.2" stroke-linecap="round"/>' +
  '<path d="M72.5 128 V119.5 A7.5 7.5 0 0 1 87.5 119.5 V128" fill="none" stroke="#7a5a20" stroke-width=".6" stroke-linecap="round" opacity=".5"/>' +
  [[74.3, 122.5], [73.6, 126], [85.7, 122.5], [86.4, 126], [76.2, 115.2], [83.8, 115.2]].map(([x, y]) => '<circle cx="' + x + '" cy="' + y + '" r=".7" fill="#7a5a20" opacity=".7"/>').join("") +
  '</svg>';
}

function memorialLantern(k) {
  const brass = 'url(#' + k + 'brass)';
  return shadow +
  '<defs>' +
  '<radialGradient id="' + k + 'glow" cx=".5" cy=".55" r=".6"><stop offset="0" stop-color="#fff6cf"/><stop offset=".45" stop-color="#ffd36b"/><stop offset="1" stop-color="#e08a22"/></radialGradient>' +
  '<radialGradient id="' + k + 'halo" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffd36b" stop-opacity=".55"/><stop offset="1" stop-color="#ffd36b" stop-opacity="0"/></radialGradient>' +
  '<linearGradient id="' + k + 'glass" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffffff" stop-opacity=".55"/><stop offset=".25" stop-color="#ffffff" stop-opacity=".05"/><stop offset=".8" stop-color="#ffffff" stop-opacity=".05"/><stop offset="1" stop-color="#ffffff" stop-opacity=".4"/></linearGradient>' +
  '</defs>' +
  '<circle cx="80" cy="86" r="58" fill="url(#' + k + 'halo)"/>' +
  // carry ring and cap
  '<circle cx="80" cy="20" r="8" fill="none" stroke="' + brass + '" stroke-width="3"/>' +
  '<rect x="77" y="27" width="6" height="7" rx="2" fill="' + brass + '"/>' +
  '<path d="M52 50 L80 32 L108 50 Z" fill="' + brass + '" stroke="#7a5a22" stroke-width=".8" stroke-linejoin="round"/>' +
  '<path d="M62 45 L80 35 L80 50 Z" fill="#fff3c9" opacity=".45"/>' +
  '<rect x="48" y="49" width="64" height="7" rx="2" fill="' + brass + '" stroke="#7a5a22" stroke-width=".6"/>' +
  // glass body with warm glow
  '<path d="M55 56 L105 56 L109 116 L51 116 Z" fill="url(#' + k + 'glow)" stroke="#8a6530" stroke-width=".8"/>' +
  '<path d="M55 56 L105 56 L109 116 L51 116 Z" fill="url(#' + k + 'glass)"/>' +
  // candle
  '<rect x="72" y="90" width="16" height="24" rx="2" fill="#fbf3df" stroke="#d9c9a6" stroke-width=".6"/>' +
  '<path d="M80 74 C75 81 75.5 87 80 89.5 C84.5 87 85 81 80 74 Z" fill="#fffbe6"/>' +
  '<path d="M80 79 C78 82.5 78.2 86 80 87.5 C81.8 86 82 82.5 80 79 Z" fill="#ffb23a"/>' +
  // brass frame posts and mullions
  '<path d="M55 56 L51 116" stroke="' + brass + '" stroke-width="4" stroke-linecap="round"/>' +
  '<path d="M105 56 L109 116" stroke="' + brass + '" stroke-width="4" stroke-linecap="round"/>' +
  '<path d="M80 56 L80 116" stroke="' + brass + '" stroke-width="1.6" opacity=".85"/>' +
  '<path d="M53.5 84 L106.5 84" stroke="' + brass + '" stroke-width="1.4" opacity=".7"/>' +
  // glass highlights
  '<path d="M60 62 L58 110" stroke="#ffffff" stroke-width="2" stroke-linecap="round" opacity=".55"/>' +
  // base
  '<rect x="47" y="115" width="66" height="8" rx="2" fill="' + brass + '" stroke="#7a5a22" stroke-width=".6"/>' +
  '<path d="M44 123 L116 123 L120 134 L40 134 Z" fill="' + brass + '" stroke="#7a5a22" stroke-width=".8" stroke-linejoin="round"/>' +
  '<path d="M44 124 L116 124" stroke="#fff3c9" stroke-width="1" opacity=".6"/>';
}

// $1.99 Carrot, Apple, and Wildflowers keepsakes (formerly free visitor tributes).
function shopCarrot(k) {
  const carrot = (x, y, rot, len) => '<g transform="translate(' + x + ' ' + y + ') rotate(' + rot + ')">' +
    '<path d="M0 0 C-9 10 -8 ' + (len * 0.55) + ' -2 ' + len + ' C0 ' + (len + 3) + ' 2 ' + (len + 3) + ' 3 ' + len + ' C8 ' + (len * 0.55) + ' 9 10 0 0 Z" fill="#e8802a" stroke="#b85a16" stroke-width=".8"/>' +
    '<path d="M-3 12 C-4 ' + (len * 0.5) + ' -2 ' + (len * 0.75) + ' -1 ' + (len * 0.9) + '" stroke="#f7ad63" stroke-width="2" fill="none" stroke-linecap="round"/>' +
    [-14, -6, 4, 12, 22].map((yy) => '<path d="M-5 ' + (yy + 18) + ' Q0 ' + (yy + 20) + ' 5 ' + (yy + 17) + '" stroke="#c2621c" stroke-width=".9" fill="none" opacity=".6"/>').join("") +
    '<path d="M0 1 C-2 -10 -8 -16 -6 -24 C-1 -19 0 -10 0 -2 Z" fill="#5f9438"/>' +
    '<path d="M0 1 C1 -12 6 -18 8 -27 C10 -18 4 -9 1 -2 Z" fill="#4f8334"/>' +
    '<path d="M0 1 C4 -8 12 -12 16 -18 C14 -10 7 -5 1 -1 Z" fill="#6aa342"/>' +
    '<path d="M0 1 C-4 -7 -12 -10 -17 -15 C-13 -8 -6 -4 -1 -1 Z" fill="#6aa342"/>' +
    '</g>';
  return shadow +
  '<ellipse cx="80" cy="128" rx="46" ry="9" fill="#f4ead6" stroke="#d8c49c" stroke-width="1"/>' +
  carrot(58, 52, -32, 66) + carrot(100, 50, 30, 64) + carrot(80, 44, 0, 74) +
  '<path d="M62 112 Q80 120 98 112" stroke="#c9a04e" stroke-width="3" fill="none" stroke-linecap="round"/>' +
  '<path d="M80 116 c-8 -8 -16 -2 -12 4 c3 4 9 2 12 -4 c3 6 9 8 12 4 c4 -6 -4 -12 -12 -4 Z" fill="#b8413a"/>';
}

function shopApple(k) {
  return shadow +
  '<ellipse cx="80" cy="126" rx="44" ry="8" fill="#f4ead6" stroke="#d8c49c" stroke-width="1"/>' +
  '<path d="M80 50 C66 36 36 40 34 74 C32 102 52 126 68 126 C74 126 77 123 80 123 C83 123 86 126 92 126 C108 126 128 102 126 74 C124 40 94 36 80 50 Z" fill="url(#' + k + 'apple)"/>' +
  '<path d="M80 50 C74 46 66 45 60 46" stroke="#7c1714" stroke-width="1" fill="none" opacity=".35"/>' +
  '<path d="M80 48 C80 38 82 30 87 22" stroke="#5a3a1c" stroke-width="3.4" fill="none" stroke-linecap="round"/>' +
  '<path d="M86 34 C96 22 112 22 118 28 C110 40 96 42 86 34 Z" fill="#5f8434" stroke="#3f5e22" stroke-width=".7"/>' +
  '<path d="M88 34 C96 32 106 29 116 28" stroke="#9fc26a" stroke-width="1" fill="none"/>' +
  '<ellipse cx="56" cy="66" rx="8" ry="14" transform="rotate(28 56 66)" fill="#ffffff" opacity=".38"/>' +
  '<ellipse cx="104" cy="96" rx="5" ry="9" transform="rotate(-20 104 96)" fill="#ffd9a0" opacity=".18"/>';
}

function shopWildflowers(k) {
  const bloom = (x, y, r, petal, center, n = 7) => {
    let out = '<g transform="translate(' + x + ' ' + y + ')">';
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * 360;
      out += '<ellipse cx="0" cy="' + (-r * 0.72) + '" rx="' + (r * 0.42) + '" ry="' + (r * 0.72) + '" transform="rotate(' + a + ')" fill="' + petal + '" stroke="#00000022" stroke-width=".5"/>';
    }
    out += '<circle r="' + (r * 0.36) + '" fill="' + center + '"/></g>';
    return out;
  };
  const stem = (x1, y1) => '<path d="M80 124 Q' + ((80 + x1) / 2) + ' ' + ((124 + y1) / 2 + 6) + ' ' + x1 + ' ' + y1 + '" stroke="#4f7a32" stroke-width="2.4" fill="none" stroke-linecap="round"/>';
  return shadow +
  stem(40, 62) + stem(60, 44) + stem(80, 36) + stem(100, 46) + stem(120, 64) + stem(70, 58) + stem(92, 60) +
  '<path d="M78 104 C64 100 54 106 50 116 C62 118 74 114 78 104 Z" fill="#5f8a38"/>' +
  '<path d="M82 108 C94 102 106 106 112 116 C100 120 88 116 82 108 Z" fill="#6a9a40"/>' +
  bloom(40, 58, 13, '#f4f7fb', '#f0c23a', 8) +
  bloom(60, 40, 14, '#c9a4e0', '#f6e08a', 6) +
  bloom(80, 32, 16, '#f7f3e6', '#e0a92a', 10) +
  bloom(100, 42, 14, '#f2cf3e', '#8a5a1c', 8) +
  bloom(120, 60, 13, '#f0a6b8', '#f6e08a', 6) +
  bloom(70, 56, 9, '#9fb8ea', '#f0c23a', 6) +
  bloom(92, 58, 9, '#fbfaf5', '#e0a92a', 8) +
  // kraft paper wrap and twine
  '<path d="M56 84 L104 84 L96 134 L64 134 Z" fill="#d9bd8e" stroke="#a98a58" stroke-width=".9" stroke-linejoin="round"/>' +
  '<path d="M56 84 L80 96 L104 84" fill="none" stroke="#b8996a" stroke-width="1" opacity=".7"/>' +
  '<path d="M66 86 L70 132 M94 86 L90 132" stroke="#c8a878" stroke-width="1" opacity=".6"/>' +
  '<path d="M62 110 Q80 116 98 110" stroke="#7a5a30" stroke-width="2.4" fill="none"/>' +
  '<path d="M80 113 c-7 -7 -14 -2 -10 3 c2 3 7 2 10 -3 c3 5 8 6 10 3 c4 -5 -3 -10 -10 -3 Z" fill="none" stroke="#7a5a30" stroke-width="1.8"/>';
}

const ART = {
  "memorial-lantern": memorialLantern,
  "western-saddle": westernSaddle,
  "cowboy-hat": cowboyHat,
  "lariat-rope": lariat,
  "silver-spur": silverSpur,
  "english-saddle": englishSaddle,
  "hunt-cap": huntCap,
  "leather-bridle": bridle,
  "show-jump": showJump,
  "blue-ribbon": (k) => rosette(k, "blue-ribbon"),
  "grand-champion": (k) => rosette(k, "grand-champion"),
  "reserve-champion": (k) => rosette(k, "reserve-champion"),
  "carrot": shopCarrot,
  "apple": shopApple,
  "wildflowers": shopWildflowers,
  "peppermint-tin": peppermintTin,
  "sugar-cubes": sugarCubes,
  "treat-basket": treatBasket,
  "cookie-jar": cookieJar,
  "hay-bale": hayBale,
  "treat-ball": treatBall,
  "leather-halter": leatherHalter,
  "rope-halter": ropeHalter,
  "nylon-halter": nylonHalter,
  "lead-rope": leadRope,
  "frame-gold": (k) => frameArt(k, "gold"),
  "frame-silver": (k) => frameArt(k, "silver"),
  "frame-color": (k) => frameArt(k, "custom"),
  "memory-video": memoryVideo,
  "extra-photos": extraPhotos,
};

export function shopArt(itemId) {
  if (itemId === "memorial-note") return memorialNoteArt();
  if (itemId === "gift-card-place") return giftCardArt();
  const k = "sa" + (uid += 1);
  const draw = ART[itemId] || (PLUSH[itemId] ? (kk) => plush(kk, itemId) : null);
  if (!draw) return "";
  return '<svg class="shop-art" viewBox="0 0 160 160" aria-hidden="true" focusable="false">' + defs(k) + draw(k) + '</svg>';
}
