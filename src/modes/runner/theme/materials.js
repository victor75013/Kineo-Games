import * as THREE from '../../../core/three.js';

const textures = new Map();

export function getRunnerTexture(surface) {
  if (textures.has(surface)) return textures.get(surface);

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d');
  context.fillStyle = '#e5e5e5';
  context.fillRect(0, 0, size, size);

  if (surface === 'treadPlate') {
    for (let row = 0; row < 4; row++) {
      for (let column = 0; column < 10; column++) {
        context.save();
        context.translate(10 + column * 12, 16 + row * 32);
        context.rotate((row + column) % 2 ? Math.PI / 3 : -Math.PI / 3);
        context.fillStyle = '#969696';
        context.fillRect(-2, -8, 5, 17);
        context.fillStyle = '#f9f9f9';
        context.fillRect(-2, -8, 2, 15);
        context.restore();
      }
    }
    context.fillStyle = '#656565';
    for (const x of [7, 121]) {
      for (const y of [8, 120]) {
        context.beginPath();
        context.arc(x, y, 3.5, 0, Math.PI * 2);
        context.fill();
      }
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.anisotropy = 4;
    textures.set(surface, texture);
    return texture;
  }

  let seed = 1729;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  const brushed = surface === 'wood' || surface === 'brushedMetal';
  for (let index = 0; index < 800; index++) {
    const x = random() * size;
    const y = random() * size;
    const width = brushed ? 7 + random() * 38 : 1 + random() * 6;
    const height = brushed ? 0.5 + random() * 1.5 : 1 + random() * 4;
    context.fillStyle = index % 3 ? 'rgba(75, 75, 75, .11)' : 'rgba(255, 255, 255, .26)';
    context.fillRect(x, y, width, height);
  }

  if (surface === 'bark') {
    for (let index = 0; index < 52; index++) {
      const x = random() * size;
      const y = random() * size - 25;
      context.strokeStyle = index % 3 ? 'rgba(54, 41, 34, .24)' : 'rgba(255, 235, 198, .26)';
      context.lineWidth = 0.6 + random() * 1.4;
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(x + random() * 2.8 - 1.4, y + 19);
      context.lineTo(x + random() * 3 - 1.5, y + 34 + random() * 29);
      context.stroke();
    }
  }

  if (surface === 'stone') {
    context.strokeStyle = 'rgba(255, 255, 255, .45)';
    context.lineWidth = 3;
    context.strokeRect(1.5, 1.5, size - 3, size - 3);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 4;
  textures.set(surface, texture);
  return texture;
}
