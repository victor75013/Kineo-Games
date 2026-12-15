import * as THREE from '../../../core/three.js';
import { RUNNER_THEME } from '../theme/theme.js';
import { batch, tint } from './ArchGeometry.js';
import { addFracture } from './SceneryGeometry.js';

const palette = RUNNER_THEME.ruins.tunnel;
const ink = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
const dark = tint(palette.crack);
const edge = tint(palette.crackEdge);

export function createTunnelCracks(radius, length, section) {
  const glass = batch();
  const rim = radius - 0.035;
  for (const [index, theta] of [0.61, 1.49, 2.52].entries()) {
    const center = theta + 0.15 * Math.sin(section * 1.8 + index);
    const z = (index - 1) * length * 0.22 + 1.25 * Math.sin(section * 1.4 + index);
    function project(u, v) {
      const angle = center + u / radius;
      return [rim * Math.cos(angle), rim * Math.sin(angle), z + v];
    }
    for (let ray = 0; ray < 7; ray++) {
      const bearing = (ray + 0.14 * Math.sin(ray * 3 + section)) * Math.PI * 2 / 7;
      const distance = 0.64 + ((ray * 3 + section + index) % 7) * 0.17;
      const path = [[0, 0]];
      for (let step = 1; step <= 5; step++) {
        const angle = bearing + 0.27 * Math.sin(step * 2.7 + index + ray);
        const reach = distance * step / 5;
        path.push([Math.cos(angle) * reach, Math.sin(angle) * reach * 1.63]);
      }
      addFracture(glass, path, ray % 3 ? 0.019 : 0.036, dark, edge, project);
      if (ray % 2 === 0) {
        const [u, v] = path[2];
        const bend = bearing - 0.9;
        addFracture(glass, [path[2], [u + Math.cos(bend) * 0.39, v + Math.sin(bend) * 0.45],
          [u + Math.cos(bend + 0.24) * 0.75, v + Math.sin(bend + 0.24) * 0.86]],
          0.014, dark, edge, project);
      }
    }
  }
  const cracks = glass.mesh();
  cracks.name = 'Cracks in the glass';
  cracks.material.dispose();
  cracks.material = ink;
  cracks.castShadow = cracks.receiveShadow = false;
  return cracks;
}
