export function intersects(player, obstacle) {
  const hitZ = Math.abs(obstacle.z) < obstacle.hz + player.halfZ;
  const hitX = Math.abs(obstacle.x - player.x) < obstacle.hx + player.halfW - 0.1;
  const hitY = player.minY < obstacle.maxY && player.maxY > obstacle.minY;
  return hitZ && hitX && hitY;
}
