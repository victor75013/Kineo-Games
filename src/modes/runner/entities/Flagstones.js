import * as THREE from '../../../core/three.js';

// Bake one mesh per recycled section. The seed keeps chipped corners and
// mineral patches stationary as the track moves through the camera.
export function flagstones(section, edges, length, gap, palette) {
  let seed = 1931 + section * 7817;
  const rand = () => (seed = (Math.imul(seed,1664525)+1013904223) >>> 0) / 4294967296;
  const positions = [], colors = [], uv = [];
  const tint = new THREE.Color();
  function face(a,b,c, shade) {
    tint.setHex(shade);
    for (const [x,y,z,u,v] of [a,b,c]) {
      positions.push(x,y,z);
      colors.push(tint.r,tint.g,tint.b);
      uv.push(u,v);
    }
  }

  function slab(left,right,back,front) {
    const tone = palette[Math.floor(rand()*palette.length)];
    const x = (left+right)/2, z = (back+front)/2;
    const top = .003 + rand()*.006;
    const flip = rand()>.5 ? 1 : -1;
    const point = (px,py,pz) => [px,py,pz,.5+flip*(px-x)*.35,.5+(pz-z)*.88];
    const center = point(x,top,z);
    const rim = [], base = [];
    // Clockwise in plan view, with independent cuts and occasional deep chips.
    for (const [sx,sz] of [[-1,-1],[-1,1],[1,1],[1,-1]]) {
      const px = sx<0 ? left : right, pz = sz<0 ? back : front;
      const cut = .045+rand()**2*.18;
      const dx = sx*(right-left), dz = sz*(front-back);
      const vertical = sx===sz;
      const edge = (t,inset) => {
        const bx = px-(vertical ? 0 : dx*t);
        const bz = pz-(vertical ? dz*t : 0);
        const bevel = .019+rand()*.028+inset;
        base.push(point(bx,-.037,bz));
        rim.push(point(bx-sx*(vertical ? bevel : .006),top,bz-sz*(vertical ? .006 : bevel)));
      };
      edge(cut/Math.abs(vertical ? dz : dx),0);
      const mid = .32+rand()*.32;
      edge(mid-.07,0);
      edge(mid,rand()**4*.085);
      edge(mid+.08,0);
      edge(1-(.04+rand()*.095)/Math.abs(vertical ? dz : dx),0);
    }
    for (let i=0;i<rim.length;i++) {
      const j = (i+1)%rim.length;
      const a = rim[i], b = rim[j];
      const side = Math.floor(i/5);
      const bevel = [0xffd69a,0x956957,0x80594b,0xf6c48c][side];
      face(center,a,b,tone);
      face(a,base[i],base[j],bevel);
      face(a,base[j],b,i%5===4 ? 0xd4996b : bevel);
      // Broken, flat washes along the lip rather than a continuous outline.
      if (rand()<.38) {
        const mix = (t,d) => point((a[0]*(1-t)+b[0]*t)*(1-d)+x*d,top+.001,
          (a[2]*(1-t)+b[2]*t)*(1-d)+z*d);
        face(mix(.12+rand()*.66,.055+rand()**3*.25),mix(0,0),mix(1,0),
          rand()<.52 ? 0xf6d19f : 0xb48f7e);
      }
    }
  }

  // Keep the banks and section seams exact, staggering only interior joints.
  const rows = 10;
  const step = length/rows;
  for (let col=0;col<edges.length-1;col++) {
    let back = -length/2;
    for (let row=0;row<rows;row++) {
      const boundary = (row+1)*step-length/2;
      const fixed = row===rows-1 || (gap && Math.abs(boundary)<=gap);
      const front = boundary + (fixed ? 0 : (rand()-.5)*.16);
      if (!gap || back>=gap || front<=-gap) {
        slab(edges[col]+.012+rand()*.021, edges[col+1]-.012-rand()*.021,
          back+.009,front-.009);
      }
      back=front;
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geometry.computeVertexNormals();
  return geometry;
}
