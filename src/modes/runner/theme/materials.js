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

  let seed = 1729;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  for (let index = 0; index < 800; index++) {
    const x = random() * size;
    const y = random() * size;
    const width = surface === 'wood' ? 7 + random() * 38 : 1 + random() * 6;
    const height = surface === 'wood' ? 0.5 + random() * 1.5 : 1 + random() * 4;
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
  if (surface === 'grass') {
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(42, 2);
  }

  textures.set(surface, texture);
  return texture;
}
