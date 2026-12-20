const COATS = [
  { coat: "#7a4528", mane: "#2c1810", blaze: "#f3e6cc", muzzle: "#5a301c" },
  { coat: "#9a5530", mane: "#3a2214", blaze: "#f7edd8", muzzle: "#6e3c22" },
  { coat: "#3f3832", mane: "#1a1612", blaze: "#e4d7c2", muzzle: "#2a2420" },
  { coat: "#c6a56e", mane: "#f0e2c4", blaze: "#fff6e6", muzzle: "#a78452" },
  { coat: "#a7adb3", mane: "#f0ebe3", blaze: "#fbf8f3", muzzle: "#7d848c" },
  { coat: "#5c4636", mane: "#241910", blaze: "#efe2cc", muzzle: "#3e2c22" },
  { coat: "#8b5a38", mane: "#f3e7cc", blaze: "#fff8ec", muzzle: "#6a4228" },
  { coat: "#4e3226", mane: "#1c120c", blaze: "#eadcc4", muzzle: "#342018" },
];

function hashSeed(seed, name = "") {
  let h = Number(seed) || 1;
  for (let i = 0; i < name.length; i += 1) h = (h * 33 + name.charCodeAt(i)) >>> 0;
  return h;
}

export function drawPortrait(canvas, { name = "", seed = 1, photo = null } = {}) {
  const ctx = canvas.getContext("2d");
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  if (photo) {
    const scale = Math.max(w / photo.width, h / photo.height);
    const dw = photo.width * scale;
    const dh = photo.height * scale;
    ctx.drawImage(photo, (w - dw) / 2, (h - dh) / 2, dw, dh);
    return;
  }

  const n = hashSeed(seed, name);
  const palette = COATS[n % COATS.length];
  const facing = n % 2 === 0 ? 1 : -1;

  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#f6e6c8");
  sky.addColorStop(0.62, "#e7d2ae");
  sky.addColorStop(1, "#d3c09a");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = "rgba(86, 118, 64, 0.22)";
  ctx.beginPath();
  ctx.ellipse(w * 0.5, h * 0.9, w * 0.62, h * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(w * 0.5, h * 0.56);
  ctx.scale(facing * (w / 420), h / 520);

  ctx.fillStyle = palette.coat;
  ctx.beginPath();
  ctx.moveTo(-118, 150);
  ctx.quadraticCurveTo(-130, 40, -70, -10);
  ctx.quadraticCurveTo(-40, -36, -8, -28);
  ctx.quadraticCurveTo(10, -120, 48, -168);
  ctx.quadraticCurveTo(108, -196, 128, -132);
  ctx.quadraticCurveTo(156, -108, 148, -62);
  ctx.quadraticCurveTo(168, -28, 132, -8);
  ctx.quadraticCurveTo(96, 18, 62, 8);
  ctx.quadraticCurveTo(40, 70, 18, 150);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = palette.mane;
  ctx.beginPath();
  ctx.moveTo(-6, -20);
  ctx.quadraticCurveTo(-48, -120, 18, -196);
  ctx.quadraticCurveTo(8, -120, 16, -36);
  ctx.quadraticCurveTo(-8, -28, -6, -20);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(28, -176);
  ctx.lineTo(8, -228);
  ctx.lineTo(52, -178);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(78, -168);
  ctx.lineTo(98, -224);
  ctx.lineTo(104, -156);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = palette.blaze;
  ctx.beginPath();
  ctx.moveTo(78, -150);
  ctx.quadraticCurveTo(96, -96, 108, -48);
  ctx.quadraticCurveTo(92, -40, 78, -52);
  ctx.quadraticCurveTo(70, -100, 78, -150);
  ctx.fill();

  ctx.fillStyle = palette.muzzle;
  ctx.beginPath();
  ctx.ellipse(128, -42, 28, 20, 0.15, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#1a120c";
  ctx.beginPath();
  ctx.ellipse(86, -112, 9, 11, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#f7f1e4";
  ctx.beginPath();
  ctx.arc(89, -116, 2.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#2a1a12";
  ctx.beginPath();
  ctx.ellipse(146, -40, 5, 3.5, 0.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  const vignette = ctx.createRadialGradient(w / 2, h * 0.45, w * 0.18, w / 2, h / 2, w * 0.74);
  vignette.addColorStop(0, "rgba(0,0,0,0)");
  vignette.addColorStop(1, "rgba(62, 38, 18, 0.26)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, w, h);
}

export function portraitDataUrl(options) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 640;
  drawPortrait(canvas, options);
  return canvas.toDataURL("image/jpeg", 0.9);
}

export function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
}
