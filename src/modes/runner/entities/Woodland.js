import * as THREE from '../../../core/three.js';

// A shared crown for the trees and the low woodland fringe. Keep the lobes
// and the sprays of leaves in one buffer for the existing instanced draws.
export function createCanopyGeometry() {
  const positions = [], normals = [], colors = [], uv = [], indices = [];
  // The two halves have different tints. Share the centre, but keep both
  // copies of the seam so the highlights and triangle order stay unchanged.
  function leafFan(outline, emitEdge) {
    const centre = positions.length / 3 - 1;
    for (let half = 0; half < 2; half++) {
      const first = positions.length / 3;
      for (let k = 0; k <= 3; k++) emitEdge(outline[(half * 3 + k) % 6], half);
      for (let k = first; k < first + 3; k++) indices.push(centre, k, k + 1);
    }
  }
  function vertex(x,y,z,nx,ny,nz,light) {
    positions.push(x,y,z);
    normals.push(nx,ny,nz);
    uv.push(.5+x*.34+z*.13,.5+y*.42-z*.18);
    const sun = Math.max(0,Math.min(1,.48+y*.78));
    colors.push((.25+sun*1.1)*light,(1.09+sun*.22)*light,(1.99-sun*1.15)*light);
  }
  const cluster = new THREE.IcosahedronGeometry(1,1);
  const satellite = new THREE.IcosahedronGeometry(1,0);
  function lobe(shape,x,y,z,w,h,d,light) {
    const p = shape.attributes.position;
    for(let i=0;i<p.count;i++) {
      const u=p.getX(i), v=p.getY(i), t=p.getZ(i);
      const r=1+.088*Math.sin(6*u+3*t+x)*Math.cos(8*v-z);
      indices.push(positions.length / 3);
      vertex(x+w*u*r,y+h*v*r,z+d*t*r,u,v,t,light);
      // Project each face along its strongest axis, including the underside.
      if (i%3===2) {
        const first=positions.length-9;
        const axis=k=>Math.abs(normals[first+k]+normals[first+k+3]+normals[first+k+6]);
        const horizontal=axis(1)>Math.max(axis(0),axis(2));
        for(let j=0;j<3;j++) {
          const offset=first+j*3;
          uv[uv.length-6+j*2]=.5+positions[offset+(horizontal || axis(2)>axis(0) ? 0 : 2)]*.36;
          uv[uv.length-5+j*2]=.5+positions[offset+(horizontal ? 2 : 1)]*.36;
        }
      }
    }
  }
  lobe(cluster,0,.06,0,.79,.78,.79,1);
  for(let i=0;i<9;i++) {
    const a=i*Math.PI*2/9;
    const x=Math.cos(a), z=Math.sin(a);
    const y=.24*Math.sin(i*4.3);
    const size=.41+.08*Math.cos(i*2.7);
    lobe(satellite,x*.61,y,z*.61,size,.51+y*.34,size,.94+.12*Math.sin(i*7));
    // Pointed leaves break up the outline at the edge of each clump.
    for(let j=-1;j<=1;j++) {
      const angle=a+j*.23, dx=Math.cos(angle), dz=Math.sin(angle);
      const lift=.1+.15*Math.sin(i*3+j*4);
      const leaf=(radius,height,offset,tint)=>{
        vertex(dx*radius-dz*offset,y+height,dz*radius+dx*offset,dx*.6,.8,dz*.6,tint);
      };
      const reach=.62+size;
      for(const row of [0,1]) {
        const r=reach-row*.26;
        const h=lift+row*.31;
        const root=r-.33;
        const tip=r+.05-.045*j;
        const outline = [[root,h-.12,0],[r-.18,h+.04,.092],
          [r-.06,h+.012,.075],[tip,h-.12,0],[r-.06,h+.012,-.075],[r-.18,h+.04,-.092]];
        leaf(r-.135,h+.064,0,1.14);
        leafFan(outline, (point, half) => leaf(...point, half ? 1.08 : .94));
      }
    }
  }
  // Drooping leaves against the sky, with a folded central vein.
  for(let i=0;i<24;i++) {
    const a=i*Math.PI/12, x=Math.cos(a), z=Math.sin(a);
    const y=-.18+.09*Math.sin(i*3.1);
    const length=.36+.1*Math.cos(i*2.7);
    const shade=.94+.2*Math.sin(i*4);
    const outline=[[0,0],[-.086,.34],[-.073,.68],[.026,1],[.08,.56],[.072,.2]];
    function blade([offset,t],r,brightness) {
      const radius=r-.34*(1-t)**2;
      vertex(x*radius-z*offset,y-t*length,z*radius+x*offset,x*.68,.73,z*.68,brightness*shade);
      colors.splice(colors.length-3,3,.83*brightness*shade,1.04*brightness*shade,.65*brightness*shade);
    }
    blade([0,.44],.828,1.14);
    leafFan(outline, (point, half) => blade(point,.78,half ? .72 : .94));
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setIndex(indices);
  for(const [name,data] of Object.entries({position:positions,normal:normals,color:colors,uv})) {
    geometry.setAttribute(name,new THREE.Float32BufferAttribute(data,name==='uv'?2:3));
  }
  return geometry;
}

export function createBroadleafTrunk() {
  const trunk=new THREE.CylinderGeometry(.13,.41,1,9,6);
  const p=trunk.attributes.position;
  for(let i=0;i<p.count;i++) {
    const t=p.getY(i)+.5;
    const spread=1+Math.exp(-t*14)*(.65+.32*Math.cos(4*Math.atan2(p.getZ(i),p.getX(i))));
    p.setX(i,p.getX(i)*spread+.22*Math.sin(t*5));
    p.setZ(i,p.getZ(i)*spread+.16*Math.sin(t*3));
  }
  trunk.computeVertexNormals();
  return trunk;
}
