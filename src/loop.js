import * as THREE from 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.module.js';

export function startLoop({ game, coaching, scene, camera, renderer, player }) {
  const clock = new THREE.Clock();

  function loop() {
    requestAnimationFrame(loop);
    const dt = Math.min(clock.getDelta(), 0.05);
    if (game.isPlaying()) game.update(dt);
    if (coaching.isPlaying()) coaching.update(dt);

    if (coaching.isActive()) {
      camera.position.set(0, 2.4, 7);
      camera.lookAt(0, 1.4, -1.5);
    } else {
      camera.position.x += (player.object.position.x * 0.6 - camera.position.x) * 0.1;
      camera.position.set(camera.position.x, 3.6, 7);
      camera.lookAt(player.object.position.x * 0.4, 1.2, -10);
    }
    renderer.render(scene, camera);
  }

  loop();
}
