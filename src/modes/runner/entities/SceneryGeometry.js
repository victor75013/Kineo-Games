import * as THREE from '../../../core/three.js';

// Bake the small facets together so ropes, scales and foliage cost no extra draws.
export function facets(build) {
  const positions = [], normals = [], colors = [];
  const point = new THREE.Vector3();
  const rotation = new THREE.Euler();
  const tint = new THREE.Color();
  function part(shape, color, x,y,z, w,h,d, pitch=0,yaw=0,roll=0) {
    const { position, normal, color: vertexColor } = shape.attributes;
    rotation.set(pitch,yaw,roll);
    tint.setHex(color);
    for (let i=0; i<(shape.index?.count ?? position.count); i++) {
      const k = shape.index ? shape.index.getX(i) : i;
      point.fromBufferAttribute(position,k);
      point.set(point.x*w,point.y*h,point.z*d).applyEuler(rotation);
      positions.push(point.x+x,point.y+y,point.z+z);
      point.fromBufferAttribute(normal,k);
      point.set(point.x/w,point.y/h,point.z/d).normalize().applyEuler(rotation);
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
