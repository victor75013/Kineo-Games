import * as THREE from 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.module.js';

export function createScene() {
  const scene = new THREE.Scene();
  const runnerBackground = new THREE.Color(0x8ec9ff);
  const coachingBackground = new THREE.Color(0xe8d5b5);
  scene.background = runnerBackground;
  scene.fog = new THREE.Fog(0x8ec9ff, 30, 110);

  const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.1, 200);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  document.body.appendChild(renderer.domElement);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 0.9));
  const sun = new THREE.DirectionalLight(0xffffff, 0.8);
  sun.position.set(5, 10, 5);
  scene.add(sun);

  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });

  return {
    scene,
    camera,
    renderer,
    showRunnerBackground() {
      scene.background = runnerBackground;
      scene.fog = new THREE.Fog(0x8ec9ff, 30, 110);
    },
    showCoachingBackground() {
      scene.background = coachingBackground;
      scene.fog = null;
    }
  };
}
