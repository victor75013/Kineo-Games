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

