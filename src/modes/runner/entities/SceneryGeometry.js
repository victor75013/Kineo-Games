import * as THREE from '../../../core/three.js';

// Bake the small facets together so ropes, scales and foliage cost no extra draws.
export function facets(build) {
  // Record the recipe once: generators may use random values or add scenery.
  const parts = [];
  let vertices = 0;
  let corners = 0;
  build((shape, color, x, y, z, w, h, d, pitch = 0, yaw = 0, roll = 0) => {
    parts.push({ shape, color, x, y, z, w, h, d, pitch, yaw, roll });
    vertices += shape.attributes.position.count;
    corners += shape.index?.count ?? shape.attributes.position.count;
  });

  // Preserve the original seams and normals. Use 16-bit indices only when
  // they save space over the nine floats per unindexed vertex.
  const indexed = vertices <= 65535 && vertices * 36 + corners * 2 < corners * 36;
  const indices = indexed ? new Uint16Array(corners) : null;
  const size = (indexed ? vertices : corners) * 3;
  const positions = new Float32Array(size);
  const normals = new Float32Array(size);
  const colors = new Float32Array(size);
  const point = new THREE.Vector3();
  const angles = new THREE.Euler();
  const rotation = new THREE.Quaternion();
  const tint = new THREE.Color();
  let offset = 0;
  let cursor = 0;
  for (const { shape, color, x, y, z, w, h, d, pitch, yaw, roll } of parts) {
    const { position, normal, color: vertexColor } = shape.attributes;
    const count = shape.index?.count ?? position.count;
    if (indices) {
      const base = offset / 3;
      for (let i = 0; i < count; i++) indices[cursor++] = base + (shape.index ? shape.index.getX(i) : i);
    }
    rotation.setFromEuler(angles.set(pitch, yaw, roll));
    tint.setHex(color);
    const limit = indexed ? position.count : count;
    for (let i = 0; i < limit; i++) {
      const k = !indexed && shape.index ? shape.index.getX(i) : i;
      point.fromBufferAttribute(position, k);
      point.set(point.x*w, point.y*h, point.z*d).applyQuaternion(rotation);
      positions[offset] = point.x + x;
      positions[offset + 1] = point.y + y;
      positions[offset + 2] = point.z + z;
      point.fromBufferAttribute(normal, k);
      point.set(point.x/w, point.y/h, point.z/d).normalize().applyQuaternion(rotation).toArray(normals, offset);
      colors[offset] = tint.r * (vertexColor?.getX(k) ?? 1);
      colors[offset + 1] = tint.g * (vertexColor?.getY(k) ?? 1);
      colors[offset + 2] = tint.b * (vertexColor?.getZ(k) ?? 1);
      offset += 3;
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  if (indices) geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  return geometry;
}

export function addFracture(surface, path, width, dark, edge, project) {
  const last = path.length - 1;
  const points = path.map(([x, y], index) => {
    const [x0, y0] = path[Math.max(0, index - 1)];
    const [x1, y1] = path[Math.min(last, index + 1)];
    const scale = width * (1 - 0.9 * index / last) / Math.hypot(x1 - x0, y1 - y0);
    const dx = (y1 - y0) * scale;
    const dy = (x0 - x1) * scale;
    return {
      rim: project(x + dx, y + dy),
      inside: project(x - dx, y - dy),
      lip: project(x + dx * 1.35, y + dy * 1.35)
    };
  });
  for (let index = 1; index < points.length; index++) {
    const start = points[index - 1];
    const end = points[index];
    surface.quad(start.rim, end.rim, end.inside, start.inside, dark);
    surface.quad(start.rim, start.lip, end.lip, end.rim, edge);
  }
}

// Each cross-section has its own profile. The pigment follows the spine and fades into the belly.
export function bodyGeometry(profile, back, belly, bars = 0) {
  const positions = [], colors = [], indices = [];
  const top = new THREE.Color(back), bottom = new THREE.Color(belly), color = new THREE.Color();
  const segments = 14;
  for (const [ring, [z, width, height, lift = 0]] of profile.entries()) {
    for (let index = 0; index < segments; index++) {
      const angle = index * Math.PI * 2 / segments;
      const up = Math.sin(angle);
      positions.push(Math.cos(angle) * width, lift + up * height, z);
      const shading = THREE.MathUtils.smoothstep(up, -0.5, 0.53);
      const band = bars && (0.5 + 0.5 * Math.cos(z * bars + 0.8 * up)) ** 5;
      color.copy(bottom).lerp(top, shading).multiplyScalar(1 - band * (0.10 + shading * 0.19));
      colors.push(color.r, color.g, color.b);
      if (ring === profile.length - 1) continue;
      const a = ring * segments + index;
      const b = ring * segments + (index + 1) % segments;
      indices.push(a, b, a + segments, b, b + segments, a + segments);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
