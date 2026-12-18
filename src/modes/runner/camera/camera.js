/* --------------------------------------------------
   Fichier : src/modes/runner/camera/camera.js
   Rôle    : Configuration et mise à jour de la caméra du Runner
   Qui le modifie : Direction Artistique 3D Runner
-------------------------------------------------- */

import { passageShot, MOUTH, blend } from '../logic/Passage.js';

export const RUNNER_CAMERA_CONFIG = {
  fov: 70,
  near: 0.1,
  far: 200,
  height: 3.25,
  distanceZ: 5.9,
  followLerp: 0.1,
  playerFollowMultiplier: 0.6,
  lookAtMultiplierX: 0.4,
  lookAtY: 1.2,
  lookAtZ: -10
};

// Shift the optical centre instead of pointing the lens away from the runner.
// The off-axis projection keeps the horizon level and the road symmetrical.
export function setRunnerFraming(camera, shift = 0) {
  const offset = shift * camera.getFilmWidth();
  if (camera.filmOffset === offset) return;
  camera.filmOffset = offset;
  camera.updateProjectionMatrix();
}

export const TURN_SECONDS = 1.11;

// Negative times are the last part of the wardrobe turn. Both camera modes
// sample the same flight, so the dolly keeps its velocity on the first step.
function flight(t) {
  const phase = (from, to) => ease(Math.max(0, Math.min(1, (t - from) / (to - from))));
  const pull = phase(-.72, .46) - phase(.46, 1.72);
  const dive = phase(.45, 1.56) - phase(1.56, 2.45);
  return { back: 1.85 * pull - .42 * dive, lift: .52 * pull - .63 * dive };
}

export function updateRunnerCamera(camera, playerX, heightAt, offsetAt, dt = 1 / 60, elapsed = Infinity, passage = null, approach = 0) {
  const { height, distanceZ, lookAtY, lookAtZ } = RUNNER_CAMERA_CONFIG;
  setRunnerFraming(camera);
  const { back, lift } = flight(elapsed);
  const shot = passageShot(passage?.s ?? 0, passage?.entering ?? true);
  const joining = passage && passage.s<4;
  const w = passage ? shot.weight*mix(passage.approach ?? 1,1,blend(0,4,passage.s)) : approach;
  const z = mix(distanceZ+back,shot.back,w);
  const side = Math.sign(passage?.x ?? playerX);
  // Keep the lens inside the last ring if a lane change is requested
  // immediately after the player reaches the open deck.
  const focus = passage ? mix(passage.x,playerX,blend(MOUTH+3,MOUTH+6,passage.s))
    + side*shot.sway*.39 : playerX;
  const followX = mix(playerX * RUNNER_CAMERA_CONFIG.playerFollowMultiplier,focus,w) + offsetAt(z);
  const follow = mix(RUNNER_CAMERA_CONFIG.followLerp,.23,w);
  const eyeX = camera.position.x+(followX-camera.position.x)*(1-(1-follow)**(dt*60));
  const datum = joining ? heightAt(0) : 0;
  const eyeY = mix(height+lift+(joining ? datum : heightAt(z)*.6),heightAt(0)+(passage ? shot.lift : 1.86),w);
  camera.position.set(eyeX,eyeY,z);
  const aimZ = mix(lookAtZ,-2,w);
  const aimOffset = offsetAt(passage?.weather === 'beach' ? aimZ : lookAtZ);
  camera.lookAt(mix(playerX*RUNNER_CAMERA_CONFIG.lookAtMultiplierX,playerX,w)+aimOffset,
    mix(lookAtY+(joining ? datum : heightAt(lookAtZ)),heightAt(0)+shot.aim,w),aimZ);
  if (passage) camera.rotateZ(-side*.045*shot.sway);
}

const ease = t => t * t * t * (10 + t * (6 * t - 15));
const mix = (a, b, t) => a + (b - a) * t;

export function updateRunnerAppearanceCamera(camera, progress = 0, approach = 1, seconds = null) {
  const { height, distanceZ, lookAtY, lookAtZ } = RUNNER_CAMERA_CONFIG;
  const stacked = camera.aspect <= 1;
  // Keep the hand readable before pulling away on the pivot.
  const departure = ease(progress ** 1.45);
  const arrival = approach * approach * (3 - 2 * approach);
  const preview = arrival * (1 - departure);
  const distance = stacked ? 3.85 : 3.62;
  const eye = stacked ? 1.75 : 1.52;
  const portraitPitch = Math.atan2(stacked ? -.77 : -.38, distance);
  // Carry the approach through the menu and fade the same arc into takeoff.
  const orbit = seconds === null ? 0 : preview * (stacked ? .52 : 1);
  const phase = (seconds ?? 0) * Math.PI / 6;
  const sweep = approach === 1 ? 0 : Math.sin(Math.PI * arrival) ** 2;
  const x = orbit * .32 * Math.sin(phase)
    + (stacked ? .19 : .62) * sweep
    - (stacked ? .32 : .95) * (1 - arrival) ** 2
    + (stacked ? .12 : .38) * Math.sin(Math.PI * departure);
  const y = .055 * orbit * Math.sin(phase*2) - .42*sweep + mix(2.9, eye, arrival) + (height - eye) * departure;
  const z = .115 * orbit * Math.sin(phase) - .48*sweep + mix(14.4, distance, arrival) + (distanceZ - distance) * departure;
  const { back, lift } = flight((progress - 1) * TURN_SECONDS);
  camera.position.set(x, y + lift, z + back);

  // Blend viewing angles, not target depths. A distant look-at point would
  // otherwise pull the camera abruptly upward as soon as the runner turns.
  const pitch = mix(Math.atan2(1.25, 14.4), portraitPitch, arrival)
    + .048*sweep - orbit * .014 * Math.sin(phase*2)
    + departure * (Math.atan2(lookAtY - height - lift, distanceZ + back - lookAtZ) - portraitPitch);
  const halfField = Math.tan(camera.fov * Math.PI / 360);
  const rise = stacked ? Math.atan(halfField * .34) * preview : 0;
  const shift = stacked ? 0 : Math.min(.18 * camera.aspect, .255);
  setRunnerFraming(camera, shift * 2 * halfField * preview);
  const yaw = Math.atan2(-x, z);
  camera.lookAt(x + Math.sin(yaw), y + lift + Math.tan(pitch - rise), z + back - Math.cos(yaw));
}
