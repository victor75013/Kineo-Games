import { Group } from '../../../core/three.js';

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
