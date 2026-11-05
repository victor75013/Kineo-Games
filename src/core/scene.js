import * as THREE from './three.js';
import { THEME } from '../theme.js';

export function createScene() {
  const scene = new THREE.Scene();
  const { fog, hemisphereLight, sunLight } = THEME.scene;
  const runnerBackground = new THREE.Color(THEME.scene.runnerBackground);
  const coachingBackground = new THREE.Color(THEME.scene.coachingBackground);
  const createFog = () => new THREE.Fog(fog.color, fog.near, fog.far);
  scene.background = runnerBackground;
  scene.fog = createFog();

  const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.1, 200);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  document.body.appendChild(renderer.domElement);

  scene.add(new THREE.HemisphereLight(hemisphereLight.sky, hemisphereLight.ground, hemisphereLight.intensity));
  const sun = new THREE.DirectionalLight(sunLight.color, sunLight.intensity);
  sun.position.set(...sunLight.position);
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
      scene.fog = createFog();
    },
    showCoachingBackground() {
      scene.background = coachingBackground;
      scene.fog = null;
    }
  };
}
