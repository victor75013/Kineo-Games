// Apply the bend to the rendered object while keeping its lane position for collisions.
export function applyTrackOffset(object, offsetAt) {
  object.matrixAutoUpdate = false;
  object.updateMatrix();
  object.matrix.elements[12] += offsetAt(object.position.z);
}
