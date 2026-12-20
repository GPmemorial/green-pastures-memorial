import * as THREE from "three";

function canvasTexture(draw, size = 512, repeat = [1, 1]) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  draw(ctx, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeat[0], repeat[1]);
  texture.anisotropy = 4;
  return texture;
}

function noise(ctx, size, alpha, color) {
  const img = ctx.getImageData(0, 0, size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * alpha;
    img.data[i] = Math.max(0, Math.min(255, img.data[i] + n));
    img.data[i + 1] = Math.max(0, Math.min(255, img.data[i + 1] + n));
    img.data[i + 2] = Math.max(0, Math.min(255, img.data[i + 2] + n));
  }
  ctx.putImageData(img, 0, 0);
  if (color) {
    ctx.fillStyle = color;
  }
}

export function woodTexture(base, dark, repeat = [2, 2]) {
  return canvasTexture((ctx, size) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 3) {
      ctx.strokeStyle = `rgba(40, 22, 10, ${0.04 + Math.random() * 0.08})`;
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x < size; x += 16) {
        ctx.lineTo(x, y + Math.sin(x * 0.04 + y) * 1.4);
      }
      ctx.stroke();
    }
    ctx.fillStyle = dark;
    for (let x = 0; x < size; x += 64) {
      ctx.globalAlpha = 0.12;
      ctx.fillRect(x, 0, 2, size);
    }
    ctx.globalAlpha = 1;
    noise(ctx, size, 18);
  }, 512, repeat);
}

export function plankFloorTexture() {
  return canvasTexture((ctx, size) => {
    const plank = size / 8;
    for (let i = 0; i < 8; i += 1) {
      const shade = 118 + ((i * 17) % 28);
      ctx.fillStyle = `rgb(${shade + 30}, ${shade - 10}, ${shade - 40})`;
      ctx.fillRect(0, i * plank, size, plank - 2);
      ctx.fillStyle = "rgba(40, 22, 10, 0.18)";
      ctx.fillRect(0, i * plank + plank - 2, size, 2);
      for (let g = 0; g < 18; g += 1) {
        ctx.strokeStyle = `rgba(60, 32, 14, ${0.05 + Math.random() * 0.08})`;
        ctx.beginPath();
        const y = i * plank + 4 + Math.random() * (plank - 8);
        ctx.moveTo(0, y);
        ctx.lineTo(size, y + (Math.random() - 0.5) * 4);
        ctx.stroke();
      }
    }
    noise(ctx, size, 12);
  }, 512, [4, 10]);
}

export function grassTexture() {
  return canvasTexture((ctx, size) => {
    ctx.fillStyle = "#5f8a3e";
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 1800; i += 1) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      ctx.strokeStyle = Math.random() > 0.5 ? "#6f9a48" : "#4d7532";
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (Math.random() - 0.5) * 4, y - 4 - Math.random() * 6);
      ctx.stroke();
    }
    noise(ctx, size, 10);
  }, 512, [18, 18]);
}

export function paverTexture() {
  return canvasTexture((ctx, size) => {
    ctx.fillStyle = "#4a2c24";
    ctx.fillRect(0, 0, size, size);
    const cols = 8;
    const rows = 14;
    const bw = size / cols;
    const bh = size / rows;
    for (let row = 0; row < rows; row += 1) {
      const offset = row % 2 === 0 ? 0 : bw / 2;
      for (let col = -1; col < cols + 1; col += 1) {
        const x = col * bw + offset;
        const y = row * bh;
        const warm = 78 + ((row * 17 + col * 11) % 36);
        ctx.fillStyle = `rgb(${warm + 62}, ${warm + 18}, ${warm - 8})`;
        ctx.fillRect(x + 2, y + 2, bw - 4, bh - 4);
        ctx.fillStyle = "rgba(255, 214, 170, 0.1)";
        ctx.fillRect(x + 4, y + 4, bw - 10, 2);
        ctx.fillStyle = "rgba(40, 18, 12, 0.16)";
        ctx.fillRect(x + 4, y + bh - 6, bw - 8, 2);
      }
    }
    noise(ctx, size, 14);
  }, 512, [5, 18]);
}

export function tongueGrooveTexture() {
  return canvasTexture((ctx, size) => {
    ctx.fillStyle = "#c49258";
    ctx.fillRect(0, 0, size, size);
    const board = size / 12;
    for (let i = 0; i < 12; i += 1) {
      const shade = 158 + ((i * 11) % 22);
      ctx.fillStyle = `rgb(${shade + 36}, ${shade - 8}, ${shade - 52})`;
      ctx.fillRect(0, i * board, size, board - 1);
      ctx.fillStyle = "rgba(92, 52, 22, 0.28)";
      ctx.fillRect(0, i * board + board - 2, size, 2);
      for (let g = 0; g < 10; g += 1) {
        ctx.strokeStyle = `rgba(110, 64, 28, ${0.05 + Math.random() * 0.08})`;
        ctx.beginPath();
        const y = i * board + 3 + Math.random() * (board - 6);
        ctx.moveTo(0, y);
        ctx.lineTo(size, y + (Math.random() - 0.5) * 3);
        ctx.stroke();
      }
    }
    noise(ctx, size, 10);
  }, 512, [2, 2]);
}

export function dirtTexture() {
  return canvasTexture((ctx, size) => {
    ctx.fillStyle = "#8a6a45";
    ctx.fillRect(0, 0, size, size);
    noise(ctx, size, 22);
  }, 256, [2, 8]);
}

export function makeStandard(map, extras = {}) {
  return new THREE.MeshStandardMaterial({
    map,
    roughness: 0.86,
    metalness: 0.02,
    ...extras,
  });
}
