/* --------------------------------------------------
   Fichier : src/modes/runner/logic/CollisionLogic.js
   Rôle    : Algorithme pur d'intersection AABB entre le joueur et un obstacle
   Qui le modifie : Développeur Gameplay / Logique Runner
-------------------------------------------------- */

export function checkPlayerObstacleCollision(playerBox, obstacleBox) {
  const hitZ = Math.abs(obstacleBox.z) < obstacleBox.hz + playerBox.halfZ;
  const hitX = Math.abs(obstacleBox.x - playerBox.x) < obstacleBox.hx + playerBox.halfW - 0.1;
  const hitY = playerBox.minY < obstacleBox.maxY && playerBox.maxY > obstacleBox.minY;
  return hitZ && hitX && hitY;
}

export function checkMovingObstacleCollision(previousPlayer, player, previous, current, bounds) {
  const horizontal = player.halfW + bounds.hx - 0.1;
  const depth = player.halfZ + bounds.hz;
  const margins = (runner, obstacle) => [
    horizontal + runner.x - obstacle.x,
    horizontal - runner.x + obstacle.x,
    depth + obstacle.z,
    depth - obstacle.z,
    obstacle.y + bounds.maxY - runner.minY,
    runner.maxY - obstacle.y - bounds.minY
  ];
  const before = margins(previousPlayer, previous);
  const after = margins(player, current);
  let enter = 0;
  let exit = 1;
  for (let index = 0; index < before.length; index++) {
    const start = before[index];
    const end = after[index];
    if (start <= 0 && end <= 0) return false;
    if (start < 0) enter = Math.max(enter, start / (start - end));
    if (end < 0) exit = Math.min(exit, start / (start - end));
  }
  return enter < exit;
}

