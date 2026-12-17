/* --------------------------------------------------
   Fichier : src/modes/runner/entities/PlayerMesh.js
   Rôle    : Création et assemblage du modèle 3D du joueur (forme & matériaux uniquement)
   Qui le modifie : Direction Artistique 3D / Modeleur Runner
-------------------------------------------------- */

import * as THREE from '../../../core/three.js';
import { PROFILE, PIVOT, PUSH_OFF } from '../logic/RunnerGreeting.js';
import { motionCell } from '../logic/RunnerMotion.js';
import { RUNNER_CONFIG } from '../config/config.js';
import { RUNNER_THEME } from '../theme/theme.js';
import { getRunnerCharacter, RUNNER_CHARACTERS } from '../theme/wardrobe.js';
import { applyOutfitShader } from '../theme/outfitShader.js';
import { getRunnerHairLayer, getRunnerHeadBounds, RUNNER_AVATAR_IMAGES, RUNNER_HAIR_SHEETS } from '../theme/avatarImages.js';

const crashPoses = {
  low: {
    tilts: [-0.04, -0.12, -0.57, -0.71],
    heights: [0.92, 0.84, 0.76, 0.65],
    lightCompensation: [0.99, 0.96, 0.84, 0.77]
  },
  high: {
    // The atlas already shows the backward fall from the game camera angle.
    tilts: [0, 0, 0, 0],
    heights: [0.94, 0.86, 0.75, 0.65],
    baselines: [0.945, 0.90, 0.925, 0.90],
    scales: [1, 0.94, 0.83, 0.73]
  },
  block: {
    tilts: [-0.04, -0.29, -0.72, -0.88],
    heights: [0.97, 0.90, 0.85, 0.81],
    baselines: [0.985, 0.97, 0.97, 0.98],
    lightCompensation: [0.99, 0.94, 0.83, 0.79]
  }
};

const runningBaselines = [[0.925, 0.943, 0.944, 0.925], [0.931, 0.949, 0.952, 0.928]];
// Bottom opaque pixel in each 512 px portrait cell, in picker order.
const portraitFeet = [494, 495, 471, 470];
const appearanceBaselines = [[0.97, 0.971, 0.967, 0.962], [0.973, 0.974, 0.965, 0.965]];

function createContactShadow() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(44, 28, 16, .64)');
  gradient.addColorStop(0.45, 'rgba(44, 28, 16, .38)');
  gradient.addColorStop(1, 'rgba(44, 28, 16, 0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.45, 0.96),
    new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(canvas),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.013;
  return shadow;
}

function createSlideDust(root) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const context = canvas.getContext('2d');
  const haze = context.createRadialGradient(16, 16, 0, 16, 16, 16);
  haze.addColorStop(0, 'rgba(238, 205, 154, .8)');
  haze.addColorStop(0.55, 'rgba(221, 178, 127, .42)');
  haze.addColorStop(1, 'rgba(218, 165, 110, 0)');
  context.fillStyle = haze;
  context.fillRect(0, 0, 32, 32);
  const map = new THREE.CanvasTexture(canvas);
  return Array.from({ length: 5 }, () => {
    const puff = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false }));
    puff.visible = false;
    root.add(puff);
    return puff;
  });
}

function createSprite(texture, size, baseline, center, width = size) {
  const options = { map: texture, alphaTest: 0.45 };
  const sprite = new THREE.Mesh(
    new THREE.PlaneGeometry(width, size),
    new THREE.MeshLambertMaterial(options)
  );
  sprite.position.set(width * (0.5 - center), size * (baseline - 0.5), 0);
  sprite.visible = false;
  sprite.castShadow = true;
  sprite.receiveShadow = true;
  sprite.customDepthMaterial = new THREE.MeshDepthMaterial({
    ...options,
    depthPacking: THREE.RGBADepthPacking
  });
  return sprite;
}

export function createPlayerMesh() {
  const root = new THREE.Group();
  const rig = new THREE.Group();
  const fallback = new THREE.Group();
  const [width, height, depth] = RUNNER_CONFIG.player.bodyDimensions;

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(width, height * 0.55, depth),
    new THREE.MeshLambertMaterial({ color: RUNNER_THEME.player.body })
  );
  body.position.y = RUNNER_CONFIG.player.bodyPositionY + height * 0.225;

  const legs = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.86, height * 0.45, depth * 0.86),
    new THREE.MeshLambertMaterial({ color: RUNNER_THEME.player.pants })
  );
  legs.position.y = RUNNER_CONFIG.player.bodyPositionY - height * 0.275;

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(
      RUNNER_CONFIG.player.headRadius,
      RUNNER_CONFIG.player.headSegments,
      RUNNER_CONFIG.player.headSegments
    ),
    new THREE.MeshLambertMaterial({ color: RUNNER_THEME.player.head })
  );
  head.position.y = RUNNER_CONFIG.player.headPositionY;

  const hair = new THREE.Mesh(
    new THREE.IcosahedronGeometry(RUNNER_CONFIG.player.headRadius * 0.92, 1),
    new THREE.MeshLambertMaterial({ color: RUNNER_THEME.player.hair })
  );
  hair.position.copy(head.position);
  hair.position.y += 0.08;
  hair.position.z += 0.045;

  for (const part of [legs, body, head, hair]) {
    part.castShadow = true;
    part.receiveShadow = true;
    fallback.add(part);
  }
  rig.add(fallback);

  const loader = new THREE.TextureLoader();
  const hairSheets = Object.fromEntries(Object.entries(RUNNER_HAIR_SHEETS).map(([name, image]) => {
    const record = { ready: false };
    const url = new URL(`../../../../assets/art/${image}`, import.meta.url);
    record.texture = loader.load(url.href, () => {
      record.ready = true;
      updateVisibility();
    });
    return [name, record];
  }));
  const spriteSets = [{}, {}];
  let character = 0;
  let presetIndex = 2;
  let lateralLean = 0;
  let pose = 'run';
  let frame = 0;
  let haircut = 0;
  let direction = 1;
  let impactType = 'low';
  function preloadSprite(avatar, key) {
    const sprites = spriteSets[avatar];
    if (sprites[key]) return;
    const sprite = { ready: false, key };
    sprites[key] = sprite;
    const url = new URL(`../../../../assets/art/${RUNNER_AVATAR_IMAGES[key][avatar]}`, import.meta.url);
    sprite.texture = loader.load(url.href, () => {
      sprite.ready = true;
      if (character === avatar) updateVisibility();
    });
    if (key !== 'slide') sprite.texture.repeat.set(0.5, 0.5);
  }

  const spriteKeys = Object.keys(RUNNER_AVATAR_IMAGES);
  spriteKeys.forEach(key => preloadSprite(0, key));
  preloadSprite(1, 'appearance');
  preloadSprite(1, 'appearanceMedium');
  const artUrl = file => new URL(`../../../../assets/art/${file}`, import.meta.url).href;
  let previewReady = false;
  const previewTexture = loader.load(artUrl('runner-appearance-presets.png'), () => {
    previewReady = true;
    updateVisibility();
  });
  previewTexture.repeat.set(0.5, 0.5);
  // Registration in source pixels: hips stay over the feet as the arm
  // extends, instead of centring each frame on its changing silhouette.
  function loadTransitions(file) {
    const sheet = loader.load(artUrl(file), updateVisibility);
    sheet.generateMipmaps = false;
    sheet.minFilter = THREE.LinearFilter;
    return sheet;
  }
  const transitions = loadTransitions('runner-pivot-landing.png');
  const links = loadTransitions('runner-stride-links.png');
  const hurdles = loadTransitions('runner-hurdles.png');
  const readySheets = [];
  const motionSheets = [];
  const anchors = [
    [165, 165, 165, 165, 165, 165, 165, 165, 166, 166, 166, 164, 159, 158, 159, 157],
    [170, 170, 170, 170, 170, 170, 170, 170, 172, 172, 170, 167, 162, 162, 166, 166],
    [161, 161, 161, 161, 161, 161, 161, 161, 162, 162, 161, 153, 139, 148, 157, 157],
    [161, 161, 161, 161, 161, 161, 161, 161, 163, 163, 165, 160, 155, 154, 156, 159]
  ];
  const soles = [[310,310,310,312], [311,311,311,312], [312,312,312,313], [310,310,310,308]];
  const greetingMaterial = new THREE.MeshBasicMaterial({ transparent: true, alphaTest: .34 });

  function preloadReady(index) {
    if (readySheets[index]) return;
    const texture = loader.load(artUrl(`runner-ready-${index + 1}.png`), updateVisibility);
    texture.generateMipmaps = false;
    texture.minFilter = THREE.LinearFilter;
    readySheets[index] = texture;
    motionSheets[index] = loader.load(artUrl(`runner-motion-${index + 1}.png`), updateVisibility);
  }
  const paintedRuns = [];
  const paintedActions = [];
  const actionRows = ['appearance', 'jump', 'slideAtlas', 'low', 'high', 'block', 'sidestep'];

  function preloadPaintedSheet(sheets, index, suffix, columns, rows) {
    if (sheets[index]) return;
    const sprite = { ready: false };
    sheets[index] = sprite;
    sprite.texture = loader.load(artUrl(`runner-preset-${index + 1}-${suffix}.png`), () => {
      sprite.ready = true;
      updateVisibility();
    });
    sprite.texture.repeat.set(1 / columns, 1 / rows);
  }
  let outfitDetailsReady = false;
  const outfitDetails = loader.load(artUrl('runner-outfit-details.png'), () => {
    outfitDetailsReady = true;
    updateVisibility();
  });
  outfitDetails.generateMipmaps = false;
  outfitDetails.minFilter = THREE.LinearFilter;
  const outfitStyle = { value: new THREE.Vector3() };
  const exposedSkin = { value: new THREE.Color() };

  const visualHeight = RUNNER_CONFIG.player.height * 1.28;
  const runSize = visualHeight / 0.88;
  const runSprite = createSprite(spriteSets[0].run.texture, runSize, 0.95, 0.5);
  // The selection artwork already includes its own highlights and shadows.
  const playingMaterial = runSprite.material;
  const portraitMaterial = new THREE.MeshBasicMaterial({
    map: previewTexture, transparent: true, alphaTest: .05
  });
  const motion = createSprite(null, runSize, 1, .5);
  // Preserve the painted shading while retaining shadows from arches and trees.
  motion.material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <tonemapping_fragment>',
      'gl_FragColor.rgb = mix(diffuseColor.rgb, gl_FragColor.rgb, 0.48);\n#include <tonemapping_fragment>');
  };
  root.add(motion);
  const slideHeight = visualHeight * RUNNER_CONFIG.slideScaleTarget * 1.14;
  const slideSize = slideHeight / 0.64;
  const slideWidth = slideSize * 1.38;
  const slideSprite = createSprite(spriteSets[0].slide.texture, slideSize, 0.84, 0.46, slideWidth);
  const transitionSize = slideSize * 0.85;
  const transitionWidth = slideWidth * 0.85;
  const slideTransition = createSprite(spriteSets[0].slideAtlas.texture, transitionSize, 0.91, 0.46, transitionWidth);
  const contactShadow = createContactShadow();
  const dust = createSlideDust(root);
  const reducedMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  let slideContactTime = 0;
  let dustFade = 0;
  const outfitColors = {
    shirt: { value: new THREE.Vector4() },
    pants: { value: new THREE.Vector4() },
    skin: { value: new THREE.Vector4() },
    hair: { value: new THREE.Vector4() }
  };
  function addOutfitUniforms(sprite, isAtlas) {
    const uniforms = {
      ...outfitColors,
      preview: { value: false },
      outfitDetails: { value: outfitDetails },
      outfitDetailsEnabled: { value: false },
      outfitCell: { value: new THREE.Vector2() },
      outfitStyle,
      exposedSkin,
      appearance: { value: 0 },
      haircut: { value: 0 },
      head: { value: new THREE.Vector4() },
      headCut: { value: 0 },
      hairSheet: { value: null },
      puffSheet: { value: null },
      puffPlacement: { value: new THREE.Vector3() },
      hairPlacement: { value: new THREE.Vector4() },
      hairTile: { value: new THREE.Vector3() }
    };
    applyOutfitShader(sprite.material, uniforms, isAtlas);
    return uniforms;
  }
  const runUniforms = addOutfitUniforms(runSprite, true);
  const detached = new THREE.Group();
  const detachedSprite = createSprite(null, runSize, 0.5, 0.5);
  detachedSprite.castShadow = false;
  const detachedUniforms = { ...runUniforms, headCut: { value: 1 } };
  applyOutfitShader(detachedSprite.material, detachedUniforms, true);
  const detachedHead = head.clone();
  const detachedHair = hair.clone();
  detachedHead.position.sub(head.position);
  detachedHair.position.sub(head.position);
  detached.add(detachedSprite, detachedHead, detachedHair);
  const slideUniforms = addOutfitUniforms(slideSprite, false);
  const slideTransitionUniforms = addOutfitUniforms(slideTransition, true);
  root.add(rig, runSprite, slideSprite, slideTransition, contactShadow, detached);

  function showSprite(mesh, uniforms, source, cell) {
    const greetings = readySheets[presetIndex];
    if (pose === 'greeting' && greetings?.image) {
      const key = frame === PROFILE ? 8 : frame === PIVOT ? 13 : frame === PUSH_OFF ? 15 : frame;
      const row = Math.floor(key / 4);
      const bottom = row * 313 + soles[presetIndex][row];
      const center = (key % 4) * 313 + anchors[presetIndex][key];
      const size = greetings.image.width;
      greetings.repeat.set(312 / size, 312 / size);
      greetings.offset.set((center - 156) / size, 1 - bottom / size);
      greetingMaterial.map = greetings;
      mesh.material = greetingMaterial;
      mesh.customDepthMaterial.map = greetings;
      return;
    }
    const preview = (pose === 'greeting' || pose === 'preview' || pose === 'appearance' && frame === 0) && previewReady;
    if (mesh === runSprite) mesh.material = preview ? portraitMaterial : playingMaterial;
    const paintedRun = source?.key === 'run' && (pose === 'run' || pose === 'sidestep') &&
      paintedRuns[presetIndex]?.ready ? paintedRuns[presetIndex] : null;
    const isSlide = source?.key === 'slide';
    const actionRow = actionRows.indexOf(isSlide ? 'slideAtlas' : source?.key);
    const paintedAction = actionRow >= 0 && paintedActions[presetIndex]?.ready ?
      paintedActions[presetIndex] : null;
    uniforms.preview.value = preview || Boolean(paintedRun || paintedAction);
    uniforms.outfitDetailsEnabled.value = outfitDetailsReady && !uniforms.preview.value;
    if (preview) {
      previewTexture.offset.set((presetIndex % 2) * 0.5, presetIndex < 2 ? 0.5 : 0);
      mesh.material.map = previewTexture;
      mesh.customDepthMaterial.map = previewTexture;
      return;
    }
    if (paintedAction) {
      paintedAction.texture.offset.set((isSlide ? 2 : cell) / 4, (7 - actionRow) / 8);
      mesh.material.map = paintedAction.texture;
      mesh.customDepthMaterial.map = paintedAction.texture;
      return;
    }
    if (paintedRun) {
      paintedRun.texture.offset.set((cell % 2) * 0.5, cell < 2 ? 0.5 : 0);
      mesh.material.map = paintedRun.texture;
      mesh.customDepthMaterial.map = paintedRun.texture;
      return;
    }
    if (source.key !== 'slide') source.texture.offset.set((cell % 2) * 0.5, cell < 2 ? 0.5 : 0);
    // The detail atlas follows the same character, sprite and frame order as the source textures.
    const detailIndex = (character * spriteKeys.length + spriteKeys.indexOf(source.key)) * 4 + cell;
    uniforms.outfitCell.value.set(detailIndex % 16, 7 - Math.floor(detailIndex / 16));
    mesh.material.map = source.texture;
    mesh.customDepthMaterial.map = source.texture;
    uniforms.appearance.value = source.key === 'appearanceMedium' ? 2 : Number(source.key === 'appearance');
    const layer = getRunnerHairLayer(source.key === 'appearanceMedium' ? 0 : haircut,
      source.key === 'appearance' && cell < 2);
    const sheet = layer && hairSheets[layer.sheet];
    const tiedPuff = character === 1 && haircut === 1 && hairSheets.textured.ready;
    const angle = source.key === 'appearance' ? cell : 3;
    const tailSway = source.key === 'run' && !reducedMotion?.matches ? [0.58, 0.32, -0.46, -0.28][cell] : 0.30;
    const profile = angle === 1 || angle === 2;
    uniforms.puffPlacement.value.set(profile ? -1.28 : angle === 0 ? -0.4 : tailSway,
      angle === 0 ? 0.22 : profile ? 0.16 : 0.04, tiedPuff ? (angle === 3 ? 2 : 1) : 0);
    if (tiedPuff) uniforms.puffSheet.value = hairSheets.textured.texture;
    uniforms.haircut.value = sheet?.ready ? haircut : 0;
    if (sheet?.ready) {
      uniforms.hairSheet.value = sheet.texture;
      uniforms.hairPlacement.value.set(...layer.placement);
      uniforms.hairTile.value.set(...layer.tile);
    }
    uniforms.head.value.set(...getRunnerHeadBounds(source.key, cell, character));
  }

  // The cutouts are registered on a common plane. Keep the torso at the
  // same height above the board even when the trailing leg folds underneath.
  const linkRows = [316, 626, 939, 1253];
  const fallRows = [319, 632, 941, 1253];
  const fallFrames = [
    [hurdles, 170, false], [links, 774, false], [hurdles, 475, false],
    [links, 1094, true]
  ];
  function showTransition(texture, center, mirror = false) {
    const profile = texture === transitions;
    const rows = profile ? [312, 625, 934, 1250] : texture === links ? linkRows : fallRows;
    const bottom = rows[presetIndex];
    const height = bottom - (rows[presetIndex - 1] ?? 0);
    const size = texture.image.width;
    texture.repeat.set(312 / size, height / size);
    texture.offset.set((center - 156) / size, 1 - bottom / size);
    runSprite.visible = profile;
    motion.visible = !profile;
    const sprite = profile ? runSprite : motion;
    if (profile) sprite.material = greetingMaterial;
    sprite.material.map = sprite.customDepthMaterial.map = texture;
    sprite.material.color.setHex(0xffffff);
    sprite.rotation.set(0, 0, lateralLean);
    const scale = .935 / 312;
    sprite.scale.set(mirror ? -.935 : .935, scale * height, 1);
    sprite.position.set(0, runSize * scale * height / 2, 0);
    slideSprite.visible = slideTransition.visible = fallback.visible = false;
  }

  function showMotion(texture) {
    const { x, y, mirror, frame: cell } = motionCell(presetIndex, frame, pose === 'slide');
    const size = texture.image.width;
    // Leave a gutter above the recovery frames to exclude the previous row.
    const height = cell >= 12 ? 278 : cell >= 8 ? 270 : Math.min(310, y - Math.floor(cell / 4) * 313);
    const scale = [ .93, .93, .97, .94 ][presetIndex] / 313;
    texture.repeat.set(300 / size, height / size);
    texture.offset.set((x - 150) / size, 1 - y / size);
    motion.material.map = motion.customDepthMaterial.map = texture;
    motion.scale.set((mirror ? -300 : 300) * scale, height * scale, 1);
    motion.rotation.z = 0;
    motion.position.y = runSize * height * scale / 2;
    runSprite.visible = slideSprite.visible = slideTransition.visible = fallback.visible = false;
  }

  function updateVisibility() {
    if (pose === 'greeting') {
      if (frame === PROFILE && transitions.image) return showTransition(transitions, 168);
      if (frame === PIVOT && links.image) return showTransition(links, 166);
      if (frame === PUSH_OFF && links.image) return showTransition(links, 466);
    }
    if (pose === 'waterFall' && links.image && hurdles.image) {
      return showTransition(...fallFrames[frame]);
    }
    const sheet = motionSheets[presetIndex];
    motion.visible = Boolean(sheet?.image && (pose === 'run' || pose === 'slide'));
    if (motion.visible) return showMotion(sheet);
    const sprites = spriteSets[character];
    const desiredKey = pose === 'reaper' ? 'run' : pose === 'waterFall' ? 'jump' : pose === 'crash' ? impactType : pose === 'preview' || pose === 'greeting' ? 'appearance' : pose;
    const paintedHair = desiredKey === 'appearance' && haircut === 2 ? sprites.appearanceMedium : null;
    const source = [paintedHair, sprites[desiredKey], sprites.run, sprites.appearance].find(sprite => sprite?.ready);
    const isAppearance = source?.key === 'appearance' || source?.key === 'appearanceMedium';
    const cell = pose === 'waterFall' ? Math.min(frame, 3) : pose === 'run' ? Math.floor(frame / 2) : pose === 'greeting' ? 0 : isAppearance && desiredKey !== 'appearance' ? 3 : frame;
    const impact = pose === 'crash' ? crashPoses[impactType] : null;
    // Keep self-shadow bands off the flat portrait while the camera is close.
    runSprite.receiveShadow = pose !== 'preview' && pose !== 'greeting' && pose !== 'appearance';
    const portraitReady = (pose === 'preview' || pose === 'greeting') && previewReady;
    const gestureReady = pose === 'greeting' && Boolean(readySheets[presetIndex]?.image);
    runSprite.visible = pose !== 'slide' && (Boolean(source) || portraitReady || gestureReady);
    if (runSprite.visible) showSprite(runSprite, runUniforms, source, cell);
    const light = impact?.lightCompensation?.[frame] ?? 1;
    runSprite.material.color.setRGB(light, light, light);
    const greeting = runSprite.material === greetingMaterial;
    const scale = greeting ? .935 : impact?.scales?.[frame] ?? 1;
    runSprite.scale.x = (greeting || pose === 'sidestep' || impact ? direction : 1) * scale;
    runSprite.scale.y = scale;
    const tilt = impact?.tilts[frame] ?? 0;
    const baseline = greeting ? 1 : runSprite.material === portraitMaterial ? portraitFeet[presetIndex] / 512 :
      isAppearance ? appearanceBaselines[character][cell] : source?.key === 'run' ?
      runningBaselines[character][cell] : impact?.baselines?.[frame] ?? 0.95;
    const footAnchor = runSize * (baseline - 0.5) * scale;
    runSprite.rotation.x = tilt;
    runSprite.rotation.z = lateralLean;
    runSprite.position.x = -Math.sin(lateralLean) * footAnchor;
    const verticalAnchor = Math.cos(lateralLean) * footAnchor;
    runSprite.position.y = Math.cos(tilt) * verticalAnchor;
    runSprite.position.z = Math.sin(tilt) * verticalAnchor;
    const slideFrame = [0, 0, 1, 2, 2, 2, 3, 3][frame];
    const useSlideAtlas = pose === 'slide' && sprites.slideAtlas?.ready && (slideFrame !== 2 || !sprites.slide?.ready);
    slideSprite.visible = pose === 'slide' && Boolean(sprites.slide?.ready) && !useSlideAtlas;
    slideTransition.visible = Boolean(useSlideAtlas);
    if (slideSprite.visible) showSprite(slideSprite, slideUniforms, sprites.slide, 0);
    if (useSlideAtlas) {
      showSprite(slideTransition, slideTransitionUniforms, sprites.slideAtlas, slideFrame);
      // Mirror the entry poses so the same hand leads throughout the slide.
      slideTransition.scale.x = slideFrame < 2 ? -1 : 1;
      slideTransition.position.x = slideTransition.scale.x * transitionWidth * 0.04;
      slideTransition.position.y = transitionSize * ([0.89, 0.92, 0.91, 0.91][slideFrame] - 0.5);
    }
    fallback.visible = !runSprite.visible && !slideSprite.visible && !slideTransition.visible;
  }

  function setFrame(nextFrame, nextPose = 'run', nextDirection = 1, nextImpactType = 'low', lean = 0) {
    if (pose === 'greeting' && nextPose === pose && nextFrame === frame && direction === nextDirection) return;
    runUniforms.headCut.value = 0;
    detached.visible = false;
    head.visible = hair.visible = true;
    runSprite.castShadow = true;
    fallback.rotation.z = 0;
    lateralLean = lean;
    pose = nextPose;
    frame = nextFrame;
    direction = nextDirection;
    impactType = nextImpactType;
    updateVisibility();
    // Distance from the foot anchor to the furthest visible part of the falling sprite.
    if (pose !== 'crash') return 0;
    const settings = crashPoses[impactType];
    return Math.max(0, -Math.sin(settings.tilts[frame])) * runSize * settings.heights[frame] * (settings.scales?.[frame] ?? 1);
  }

  function reaperHeadPosition() {
    setFrame(0, 'reaper');
    const { x, y } = runUniforms.head.value;
    return runSprite.visible
      ? runSprite.localToWorld(new THREE.Vector3((x - 0.5) * runSize, (y - 0.5) * runSize, 0))
      : head.getWorldPosition(new THREE.Vector3());
  }

  function showReaperDefeat(handPosition, fall, direction) {
    setFrame(0, 'reaper', 1, undefined, direction * fall * 1.48);
    const { x, y } = runUniforms.head.value;
    detached.position.copy(root.worldToLocal(handPosition.clone()));
    detached.position.z += 0.1;
    detached.rotation.z = direction * fall * 0.34;
    detached.visible = true;
    detachedSprite.visible = runSprite.visible;
    detachedHead.visible = detachedHair.visible = !runSprite.visible;
    if (runSprite.visible) {
      runUniforms.headCut.value = -1;
      runSprite.castShadow = false;
      detachedSprite.material.map = runSprite.material.map;
      detachedSprite.position.set((0.5 - x) * runSize, (0.5 - y) * runSize, 0);
    } else {
      head.visible = hair.visible = false;
      fallback.rotation.z = direction * fall * 1.48;
    }
  }

  function refreshOutfit() {
    presetIndex = getRunnerCharacter();
    preloadReady(presetIndex);
    preloadPaintedSheet(paintedRuns, presetIndex, 'run', 2, 2);
    preloadPaintedSheet(paintedActions, presetIndex, 'actions', 4, 8);
    const preset = RUNNER_CHARACTERS[presetIndex];
    character = preset.sprite;
    outfitStyle.value.set(Number(preset.shorts), Number(preset.longSleeves), preset.trim);
    exposedSkin.value.setHex(preset.skin ?? 0xe5aa75);
    spriteKeys.forEach(key => preloadSprite(character, key));
    const colors = {
      shirt: preset.shirt,
      pants: preset.pants,
      skin: preset.skin,
      hair: preset.hair
    };
    const fallbackColors = RUNNER_THEME.player;
    for (const [key, mesh, fallbackColor] of [
      ['shirt', body, fallbackColors.body], ['pants', legs, fallbackColors.pants],
      ['skin', head, fallbackColors.head], ['hair', hair, fallbackColors.hair]
    ]) {
      const selected = colors[key];
      const color = new THREE.Color(selected ?? fallbackColor);
      outfitColors[key].value.set(color.r, color.g, color.b, Number(selected !== null));
      mesh.material.color.setHex(selected ?? fallbackColor);
    }
    haircut = preset.haircut;
    updateVisibility();
  }

  function updateContactShadow(groundY = 0, dt = 0, slope = 0) {
    const height = Math.max(0, root.position.y - groundY);
    const spread = 1 + height * 0.32;
    const sliding = pose === 'slide' && height < 0.075;
    contactShadow.position.x = sliding ? -0.12 : 0;
    contactShadow.position.z = sliding ? 0.18 : 0;
    contactShadow.position.y = groundY + slope * contactShadow.position.z + 0.013 - root.position.y;
    contactShadow.rotation.x = -Math.PI / 2 - Math.atan(slope);
    contactShadow.scale.set(spread * (sliding ? 1.36 : 1), spread * (sliding ? 1.25 : 1), 1);
    contactShadow.material.opacity = 1 / (1 + height * 2.6);

    if (sliding && !reducedMotion?.matches) {
      slideContactTime += dt;
      dustFade = 1;
    } else {
      dustFade = Math.max(0, dustFade - dt * 6.5);
      if (dustFade > 0) slideContactTime += dt;
      else slideContactTime = 0;
    }
    dust.forEach((puff, index) => {
      const phase = slideContactTime - index * 0.055;
      puff.visible = dustFade > 0 && phase > 0;
      if (!puff.visible) return;
      const progress = (phase % 0.28) / 0.28;
      const size = 0.13 + progress * 0.31;
      const z = 0.16 + progress * 1.25;
      puff.position.set(-0.46 + index * 0.13 - progress * 0.12,
        groundY - root.position.y + slope * z + 0.075 + progress * 0.10, z);
      puff.scale.set(size * 1.55, size * 0.62, 1);
      puff.material.opacity = Math.sin(Math.PI * progress) * 0.43 * dustFade;
    });
  }

  function prepareActions(renderer, preview) {
    preview.add(new THREE.Mesh(runSprite.geometry, playingMaterial));
    const actions = paintedActions[presetIndex];
    if (actions?.ready) renderer.initTexture(actions.texture);
    if (outfitDetailsReady) renderer.initTexture(outfitDetails);
  }

  setFrame(0);
  return { root, rig, setFrame, prepareActions, refreshOutfit, updateContactShadow, reaperHeadPosition, showReaperDefeat };
}

