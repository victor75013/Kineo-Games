/* --------------------------------------------------
   Fichier : src/modes/runner/entities/PlayerMesh.js
   Rôle    : Création et assemblage du modèle 3D du joueur (forme & matériaux uniquement)
   Qui le modifie : Direction Artistique 3D / Modeleur Runner
-------------------------------------------------- */

import * as THREE from '../../../core/three.js';
import { RUNNER_CONFIG } from '../config/config.js';
import { RUNNER_THEME } from '../theme/theme.js';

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
  const runSprite = createSprite(atlas, visualHeight / 0.88, 0.95, 0.5);
  const slideHeight = visualHeight * RUNNER_CONFIG.slideScaleTarget * 1.14;
  const slideSize = slideHeight / 0.64;
  const slideWidth = slideSize * 1.26;
  const slideSprite = createSprite(slideTexture, slideSize, 0.84, 0.46, slideWidth);
  const transitionSize = slideSize * 0.85;
  const transitionWidth = slideWidth * 0.85;
  const slideTransition = createSprite(slideAtlas, transitionSize, 0.91, 0.46, transitionWidth);
  root.add(rig, runSprite, slideSprite, slideTransition);

  function updateVisibility() {
    const useJump = pose === 'jump' && jumpReady;
    const useSidestep = pose === 'sidestep' && sidestepReady;
    const texture = useJump ? jumpAtlas : useSidestep ? sidestepAtlas : atlas;
    texture.offset.set((frame % 2) * 0.5, frame < 2 ? 0.5 : 0);
    runSprite.material.map = texture;
    runSprite.customDepthMaterial.map = texture;
    runSprite.scale.x = useSidestep ? direction : 1;
    runSprite.visible = pose !== 'slide' && (runReady || useJump || useSidestep);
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

  function setFrame(nextFrame, nextPose = 'run', nextDirection = 1) {
    pose = nextPose;
    frame = nextFrame;
    direction = nextDirection;
    updateVisibility();
  }

  setFrame(0);
  return { root, rig, setFrame };
}

