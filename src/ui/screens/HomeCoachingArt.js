function cleanSquatAtlas(image) {
  const atlas = document.createElement('canvas');
  atlas.width = image.naturalWidth;
  atlas.height = image.naturalHeight;
  const context = atlas.getContext('2d');
  context.drawImage(image, 0, 0);
  const { width, height } = atlas;
  // Only the first two squat poses contain the translucent veil.
  const pixels = context.getImageData(0, 0, width, height / 2);
  const original = pixels.data.slice();
  for (let y = 0; y < pixels.height; y++) {
    for (let x = 0; x < width; x++) {
      const alpha = (y * width + x) * 4 + 3;
      if (original[alpha] === 0 || original[alpha] >= 128) continue;
      // Keep the antialiased pixels immediately adjacent to the silhouette.
      const touchesFigure = original[alpha - width * 4] >= 128
        || original[alpha + width * 4] >= 128
        || (x > 0 && original[alpha - 4] >= 128)
        || (x + 1 < width && original[alpha + 4] >= 128);
      if (!touchesFigure) pixels.data[alpha] = 0;
    }
  }
  context.putImageData(pixels, 0, 0);
  return atlas;
}

export function setupHomeCoachingArt(homeScreen) {
  const source = new Image();
  source.onload = () => {
    const atlas = cleanSquatAtlas(source);
    homeScreen.style.setProperty('--coaching-squat-atlas', `url("${atlas.toDataURL()}")`);
  };
  source.src = new URL('../../../assets/art/coaching-squat.png', import.meta.url).href;
}
