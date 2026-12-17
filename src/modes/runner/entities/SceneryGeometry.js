import * as THREE from '../../../core/three.js';

// Bake the small facets together so ropes, scales and foliage cost no extra draws.
export function facets(build) {
  const positions = [], normals = [], colors = [];
  const point = new THREE.Vector3();
  const angles = new THREE.Euler();
  const rotation = new THREE.Quaternion();
  const tint = new THREE.Color();
  function part(shape, color, x,y,z, w,h,d, pitch=0,yaw=0,roll=0) {
    const { position, normal, color: vertexColor } = shape.attributes;
    rotation.setFromEuler(angles.set(pitch,yaw,roll));
    tint.setHex(color);
    for (let i=0; i<(shape.index?.count ?? position.count); i++) {
      const k = shape.index ? shape.index.getX(i) : i;
      point.fromBufferAttribute(position,k);
      point.set(point.x*w,point.y*h,point.z*d).applyQuaternion(rotation);
      positions.push(point.x+x,point.y+y,point.z+z);
      point.fromBufferAttribute(normal,k);
      point.set(point.x/w,point.y/h,point.z/d).normalize().applyQuaternion(rotation);
      normals.push(point.x,point.y,point.z);
      colors.push(
        tint.r * (vertexColor?.getX(k) ?? 1),
        tint.g * (vertexColor?.getY(k) ?? 1),
        tint.b * (vertexColor?.getZ(k) ?? 1)
      );
    }
  }
  build(part);
  const geometry = new THREE.BufferGeometry();
  for (const [name,data] of Object.entries({position:positions,normal:normals,color:colors})) {
    geometry.setAttribute(name,new THREE.Float32BufferAttribute(data,3));
  }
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
