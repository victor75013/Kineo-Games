/* --------------------------------------------------
   Fichier : src/modes/runner/entities/PlayerMesh.js
   Rôle    : Création et assemblage du modèle 3D du joueur (forme & matériaux uniquement)
   Qui le modifie : Direction Artistique 3D / Modeleur Runner
-------------------------------------------------- */

import * as THREE from '../../../core/three.js';
import { RUNNER_CONFIG } from '../config/config.js';
import { RUNNER_THEME } from '../theme/theme.js';
import { getRunnerOutfit, RUNNER_WARDROBE } from '../theme/wardrobe.js';
import { applyOutfitShader } from '../theme/outfitShader.js';

const crashPoses = {
  low: {
    image: 'runner-crash.png',
    tilts: [-0.04, -0.12, -0.57, -0.71],
    heights: [0.92, 0.84, 0.76, 0.65],
    lightCompensation: [0.99, 0.96, 0.84, 0.77]
  },
  high: {
    image: 'runner-crash-barrier.png',
    // The atlas already shows the backward fall from the game camera angle.
    tilts: [0, 0, 0, 0],
    heights: [0.94, 0.86, 0.75, 0.65],
    baselines: [0.945, 0.90, 0.925, 0.90],
    scales: [1, 0.94, 0.83, 0.73]
  },
  block: {
    image: 'runner-crash-crates-bent.png',
    tilts: [-0.04, -0.29, -0.72, -0.88],
    heights: [0.97, 0.90, 0.85, 0.81],
    baselines: [0.985, 0.97, 0.97, 0.98],
    lightCompensation: [0.99, 0.94, 0.83, 0.79]
  }
};

const runningBaselines = [0.925, 0.943, 0.944, 0.925];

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
  let runReady = false;
  let jumpReady = false;
  let slideReady = false;
  let slideAtlasReady = false;
  let sidestepReady = false;
  let pose = 'run';
  let frame = 0;
  let direction = 1;
  let impactType = 'low';
  const atlas = loader.load(new URL('../../../../assets/art/runner-run.png', import.meta.url).href, () => {
    runReady = true;
    updateVisibility();
  });
  atlas.repeat.set(0.5, 0.5);

  const jumpAtlas = loader.load(new URL('../../../../assets/art/runner-jump.png', import.meta.url).href, () => {
    jumpReady = true;
    updateVisibility();
  });
  jumpAtlas.repeat.set(0.5, 0.5);

  const sidestepAtlas = loader.load(new URL('../../../../assets/art/runner-sidestep.png', import.meta.url).href, () => {
    sidestepReady = true;
    updateVisibility();
  });
  sidestepAtlas.repeat.set(0.5, 0.5);

  const loadedCrashes = new Set();
  const crashAtlases = Object.fromEntries(Object.entries(crashPoses).map(([type, settings]) => {
    const url = new URL(`../../../../assets/art/${settings.image}`, import.meta.url);
    const texture = loader.load(url.href, () => {
      loadedCrashes.add(type);
      updateVisibility();
    });
    texture.repeat.set(0.5, 0.5);
    return [type, texture];
  }));

  const slideTexture = loader.load(new URL('../../../../assets/art/runner-slide.png', import.meta.url).href, () => {
    slideReady = true;
    updateVisibility();
  });
  const slideAtlas = loader.load(new URL('../../../../assets/art/runner-slide-frames.png', import.meta.url).href, () => {
    slideAtlasReady = true;
    updateVisibility();
  });
  slideAtlas.repeat.set(0.5, 0.5);

  const visualHeight = RUNNER_CONFIG.player.height * 1.28;
  const runSize = visualHeight / 0.88;
  const runSprite = createSprite(atlas, runSize, 0.95, 0.5);
  const slideHeight = visualHeight * RUNNER_CONFIG.slideScaleTarget * 1.14;
  const slideSize = slideHeight / 0.64;
  const slideWidth = slideSize * 1.26;
  const slideSprite = createSprite(slideTexture, slideSize, 0.84, 0.46, slideWidth);
  const transitionSize = slideSize * 0.85;
  const transitionWidth = slideWidth * 0.85;
  const slideTransition = createSprite(slideAtlas, transitionSize, 0.91, 0.46, transitionWidth);
  const contactShadow = createContactShadow();
  const outfitColors = { shirt: { value: new THREE.Vector4() }, pants: { value: new THREE.Vector4() } };
  applyOutfitShader(runSprite.material, outfitColors, true);
  applyOutfitShader(slideTransition.material, outfitColors, true);
  applyOutfitShader(slideSprite.material, outfitColors, false);
  root.add(rig, runSprite, slideSprite, slideTransition, contactShadow);

  function updateVisibility() {
    const useJump = pose === 'jump' && jumpReady;
    const useSidestep = pose === 'sidestep' && sidestepReady;
    const crashType = loadedCrashes.has(impactType) ? impactType : 'low';
    const useCrash = pose === 'crash' && loadedCrashes.has(crashType);
    const texture = useCrash ? crashAtlases[crashType] : useJump ? jumpAtlas : useSidestep ? sidestepAtlas : atlas;
    texture.offset.set((frame % 2) * 0.5, frame < 2 ? 0.5 : 0);
    runSprite.material.map = texture;
    // As the low impact sprite tilts toward the sun, offset the extra direct light.
    const light = useCrash ? (crashPoses[crashType].lightCompensation?.[frame] ?? 1) : 1;
    runSprite.material.color.setRGB(light, light, light);
    runSprite.customDepthMaterial.map = texture;
    const scale = useCrash ? (crashPoses[crashType].scales?.[frame] ?? 1) : 1;
    runSprite.scale.x = (useSidestep || useCrash ? direction : 1) * scale;
    runSprite.scale.y = scale;
    const tilt = useCrash ? crashPoses[crashType].tilts[frame] : 0;
    const baseline = pose === 'run' ? runningBaselines[frame] :
      (useCrash && crashPoses[crashType].baselines?.[frame]) || 0.95;
    const footAnchor = runSize * (baseline - 0.5) * scale;
    runSprite.rotation.x = tilt;
    runSprite.position.y = Math.cos(tilt) * footAnchor;
    runSprite.position.z = Math.sin(tilt) * footAnchor;
    runSprite.visible = pose !== 'slide' && (runReady || useJump || useSidestep || useCrash);
    const useSlideAtlas = pose === 'slide' && slideAtlasReady && (frame !== 2 || !slideReady);
    slideSprite.visible = pose === 'slide' && slideReady && !useSlideAtlas;
    slideTransition.visible = useSlideAtlas;
    if (useSlideAtlas) {
      slideAtlas.offset.set((frame % 2) * 0.5, frame < 2 ? 0.5 : 0);
      // Mirror the entry poses so the same hand leads throughout the slide.
      slideTransition.scale.x = frame < 2 ? -1 : 1;
      slideTransition.position.x = slideTransition.scale.x * transitionWidth * 0.04;
      slideTransition.position.y = transitionSize * ([0.89, 0.92, 0.91, 0.91][frame] - 0.5);
    }
    fallback.visible = !runSprite.visible && !slideSprite.visible && !slideTransition.visible;
  }

  function setFrame(nextFrame, nextPose = 'run', nextDirection = 1, nextImpactType = 'low') {
    pose = nextPose;
    frame = nextFrame;
    direction = nextDirection;
    impactType = nextImpactType;
    updateVisibility();
    // Distance from the foot anchor to the furthest visible part of the falling sprite.
    if (pose !== 'crash') return 0;
    const settings = crashPoses[loadedCrashes.has(impactType) ? impactType : 'low'];
    return Math.max(0, -Math.sin(settings.tilts[frame])) * runSize * settings.heights[frame] * (settings.scales?.[frame] ?? 1);
  }

  function refreshOutfit() {
    const { shirt, pants } = getRunnerOutfit();
    const shirtColor = RUNNER_WARDROBE.shirt[shirt].color;
    const pantsColor = RUNNER_WARDROBE.pants[pants].color;
    for (const [key, selected] of [['shirt', shirtColor], ['pants', pantsColor]]) {
      const color = new THREE.Color(selected ?? 0);
      outfitColors[key].value.set(color.r, color.g, color.b, Number(selected !== null));
    }
    body.material.color.setHex(shirtColor ?? RUNNER_THEME.player.body);
    legs.material.color.setHex(pantsColor ?? RUNNER_THEME.player.pants);
  }

  function updateContactShadow(groundY = 0) {
    const height = Math.max(0, root.position.y - groundY);
    contactShadow.position.y = groundY + 0.013 - root.position.y;
    const spread = 1 + height * 0.32;
    contactShadow.scale.set(spread, spread, 1);
    contactShadow.material.opacity = 1 / (1 + height * 2.6);
  }

  setFrame(0);
  return { root, rig, setFrame, refreshOutfit, updateContactShadow };
}

