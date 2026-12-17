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
  let enter = 0;
  let exit = 1;

  // 6-axis slab test without allocating intermediate arrays or closures.
  let s = horizontal + previousPlayer.x - previous.x;
  let e = horizontal + player.x - current.x;
  if (s <= 0 && e <= 0) return false;
  if (s < 0) enter = Math.max(enter, s / (s - e));
  if (e < 0) exit = Math.min(exit, s / (s - e));

  s = horizontal - previousPlayer.x + previous.x;
  e = horizontal - player.x + current.x;
  if (s <= 0 && e <= 0) return false;
  if (s < 0) enter = Math.max(enter, s / (s - e));
  if (e < 0) exit = Math.min(exit, s / (s - e));

  s = depth + previous.z;
  e = depth + current.z;
  if (s <= 0 && e <= 0) return false;
  if (s < 0) enter = Math.max(enter, s / (s - e));
  if (e < 0) exit = Math.min(exit, s / (s - e));

  s = depth - previous.z;
  e = depth - current.z;
  if (s <= 0 && e <= 0) return false;
  if (s < 0) enter = Math.max(enter, s / (s - e));
  if (e < 0) exit = Math.min(exit, s / (s - e));

  s = previous.y + bounds.maxY - previousPlayer.minY;
  e = current.y + bounds.maxY - player.minY;
  if (s <= 0 && e <= 0) return false;
  if (s < 0) enter = Math.max(enter, s / (s - e));
  if (e < 0) exit = Math.min(exit, s / (s - e));

  s = previousPlayer.maxY - previous.y - bounds.minY;
  e = player.maxY - current.y - bounds.minY;
  if (s <= 0 && e <= 0) return false;
  if (s < 0) enter = Math.max(enter, s / (s - e));
  if (e < 0) exit = Math.min(exit, s / (s - e));

  return enter < exit;
}

