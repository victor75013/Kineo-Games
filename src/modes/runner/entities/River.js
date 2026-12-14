import * as THREE from '../../../core/three.js';

// Bake the small facets together so ropes, scales and foliage cost no extra draws.
function facets(build) {
  const positions = [], normals = [], colors = [];
  const point = new THREE.Vector3();
  const rotation = new THREE.Euler();
  const tint = new THREE.Color();
  function part(shape, color, x,y,z, w,h,d, pitch=0,yaw=0,roll=0) {
    const {position, normal} = shape.attributes;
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
      colors.push(tint.r,tint.g,tint.b);
    }
  }
  build(part);
  const geometry = new THREE.BufferGeometry();
  for (const [name,data] of Object.entries({position:positions,normal:normals,color:colors})) {
    geometry.setAttribute(name,new THREE.Float32BufferAttribute(data,3));
  }
  return geometry;
}

// Round in world units so the short ends have the same radius as the long edges.
function roundedBoard(width, height, depth, radius) {
  const shape = new THREE.BoxGeometry(width,height,depth,3,3,3);
  const { position, normal } = shape.attributes;
  const core = new THREE.Vector3(width,height,depth).multiplyScalar(.5).addScalar(-radius);
  const min = core.clone().negate();
  const point = new THREE.Vector3(), center = new THREE.Vector3();
  for (let i=0; i<position.count; i++) {
    point.fromBufferAttribute(position,i);
    // Move the inner subdivision lines to the start of the bevel.
    for (const axis of ['x','y','z']) {
      if (Math.abs(point[axis]) < core[axis]) point[axis] = Math.sign(point[axis])*core[axis];
    }
    center.copy(point).clamp(min,core);
    point.sub(center).normalize();
    normal.setXYZ(i,point.x,point.y,point.z);
    point.multiplyScalar(radius).add(center);
    position.setXYZ(i,point.x,point.y,point.z);
  }
  return shape;
}

export function createRiverDetails(width, halfLength, level, trackWidth, edges) {
  const paint = new THREE.MeshLambertMaterial({vertexColors:true});
  const box = new THREE.BoxGeometry();
  const stone = new THREE.IcosahedronGeometry(1,0);
  const round = new THREE.CylinderGeometry(.5,.5,1,8);
  const leaf = new THREE.OctahedronGeometry(1);
  const step = (halfLength*2+.32)/13;
  const board = roundedBoard(width,.16,step-.012,.048);
  const pebble = new THREE.IcosahedronGeometry(1,1);
  const timber = facets(add => {
    for (let i=-6; i<=6; i++) {
      const z = i*step;
      const w = width+.052*Math.sin(i*12.7);
      add(board,[0x905637,0xa97048,0x9f6543,0xb67e52][(i+6)%4],0,-.093,z,w/width,1,1);
      for (let j=0;j<4;j++) {
        add(leaf,j%2 ? 0x805034 : 0xc18a58,.55*Math.sin(i*5+j*3),-.013,z+(j-1.5)*.064,
          .16+.19*Math.abs(Math.sin(j+i)),.003,.009,0,.03*Math.sin(i+j));
      }
      for (const s of [-1,1]) add(round,0x69402e,s*width*.37,0,z,.069,.025,.069);
    }
    for (const s of [-1,1]) {
      const x = s*(width/2-.055);
      add(box,0x67351f,x,-.21,0,.17,.24,halfLength*2+.35);
      for (const end of [-1,1]) {
        const z=end*(halfLength-.21);
        add(round,0x79492f,x,-.12,z,.23,.99,.23);
        add(pebble,0xd49d64,x,.368,z,.115,.038,.115);
        add(round,0x9e4931,x,.12,z,.24,.14,.24);
        for(let i=0;i<3;i++) add(round,0xd7ae76,x,.22+i*.045,z,.26,.038,.26);
      }
      const span=halfLength-.21;
      for(let j=-10;j<10;j++) {
        const t=(j+.5)/10;
        add(round,j%2 ? 0xb68451 : 0xd3a670,x,.082+.19*t*t,t*span,.046,span*.106,.046,
          Math.PI/2-Math.atan(.38*t/span));
      }
    }
  });
  const block = roundedBoard(trackWidth/9-.008,.55,.18,.048);
  const banks = facets(add=>{
    for(const side of [-1,1]) for(let i=-4;i<=4;i++) {
      add(block,[0x796451,0x806950,0x715f54][(i+4)%3],
        i*trackWidth/9,-.31,side*(halfLength+.079),1,1,1);
    }
    for(const s of [-1,1]) for(const b of [-1,1]) {
      for(let i=0;i<14;i++) {
        const x=s*(trackWidth/2+.39+i*.68+.2*Math.sin(i*3+b));
        const z=edges(x)[b<0?0:1];
        if((i+b*s)%4!==0) continue;
        for(let j=0;j<3;j++) {
          const px=x+.32*j, pz=z-b*(.64+.24*Math.sin(i+j*2));
          add(round,j===0?0x477358:0x72974a,px,level+.012,pz,.39-.07*j,.024,.31-.04*j);
          if(j===0) for(let k=0;k<6;k++) {
            const a=k*Math.PI/3;
            add(stone,0xffe6c6,px+.05*Math.sin(a),level+.049,pz+.05*Math.cos(a),.04,.034,.071,0,a);
          }
        }
      }
    }
  });
  const fish = [0xed854b,0xe9b968,0xfff1cb].map(color=>facets(add=>{
    add(pebble,color,0,0,0,.34,.123,.14);
    add(stone,0xfff5cc,.087,.015,0,.078,.115,.138);
    add(leaf,0xe9521c,-.06,.105,0,.13,.06,.025);
    for(const s of [-1,1]) {
      add(leaf,0xff9c30,-.04,0,s*.14,.075,.025,.105,0,-s*.59);
      add(stone,0x253741,.195,.065,s*.075,.029,.029,.029);
    }
  }));
  const fin = facets(add=>{
    for(const s of [-1,1]) add(leaf,0xd67643,-.085,0,s*.051,.128,.052,.054,0,s*.57);
  });
  return group=>{
    const shore = new THREE.Mesh(banks,paint);
    const bridge = new THREE.Mesh(timber,paint);
    bridge.castShadow = bridge.receiveShadow = shore.receiveShadow = true;
    bridge.visible=false;
    group.userData.bridge=bridge;
    const school=new THREE.Group();
    group.add(bridge,shore,school);
    const swimmers=Array.from({length:10},(_,i)=>{
      const body=new THREE.Mesh(fish[i%3],paint);
      const tail=new THREE.Mesh(fin,paint);
      tail.position.x=-.26;
      body.add(tail);
      body.scale.setScalar(.79+.12*(i%3));
      school.add(body);
      return {body,tail};
    });
    school.userData.updateScenery=time=>{
      swimmers.forEach(({body,tail},i)=>{
        const t=time*(.43+.03*(i%3))+i*2.4;
        const x=(i-4.5)*1.48+Math.sin(t)*1.45;
        const [a,b]=edges(x);
        const wave=Math.sin(time*10+i);
        body.position.set(x,level-.165+.024*Math.cos(t*3),(a+b)/2+Math.cos(t)*.84);
        body.rotation.y=Math.atan2(.84*Math.sin(t),1.45*Math.cos(t))+.08*wave;
        tail.rotation.y=.53*wave;
      });
    };
    school.userData.updateScenery(0);
  };
}
