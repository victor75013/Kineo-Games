import { Group } from '../../../core/three.js';

// Only the local transform is constant. The parent still moves along the track.
export function freezeLocalMatrix(object) {
  object.updateMatrix();
  object.matrixAutoUpdate = false;
}

export class SceneryGroup extends Group {
  updateMatrixWorld(force) {
    if (!this.visible) {
      // Recompute the whole branch when it returns, including manually placed sections.
      this.matrixWorldNeedsUpdate = true;
      return;
    }

    super.updateMatrixWorld(force);
  }
}
