import * as THREE from '../../../core/three.js';
import { limestone } from './ArchGeometry.js';
import { reef, createReefMaterial, sunkenArch, bubbles } from './Reef.js';
import { flagstones } from './Flagstones.js';
import { RUNNER_CONFIG } from '../config/config.js';
import { RUNNER_TEXTS } from '../texts/texts.js';
import { RUNNER_THEME } from '../theme/theme.js';

const palette = RUNNER_THEME.tunnel;
const steel = new THREE.MeshLambertMaterial({ color: palette.frame });
const trim = new THREE.MeshLambertMaterial({ color: palette.trim });
const light = new THREE.MeshBasicMaterial({ color: palette.light });
const amber = new THREE.MeshBasicMaterial({ color: palette.amber });
const box = new THREE.BoxGeometry(1, 1, 1);
const unitRing = new THREE.TorusGeometry(1, 0.065, 6, 32, Math.PI);

function beam(group, material, x, y, z, width, height, length) {
  const mesh = new THREE.Mesh(box, material);
  mesh.position.set(x, y, z);
  mesh.scale.set(width, height, length);
  group.add(mesh);
  return mesh;
}

function arch(group, radius, height, y, z, material) {
  const ring = new THREE.Mesh(unitRing, material);
  ring.position.set(0, y, z);
  ring.scale.set(radius, height, 1);
  group.add(ring);
}

function vault(radius, height, length, opacity) {
  const geometry = new THREE.CylinderGeometry(1, 1, length, 32, 1, true, -Math.PI / 2, Math.PI);
  geometry.rotateX(-Math.PI / 2);
  geometry.scale(radius, height, 1);
  return new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
    color: palette.glass, side: THREE.DoubleSide, transparent: true, opacity, depthWrite: false
  }));
}

// A sandstone keystone, warm timber jambs and fins frame both mouths.
const portalStone = new THREE.MeshLambertMaterial({color:0xcfa476});
const portalWood = new THREE.MeshLambertMaterial({color:0x93542b});
const portalMoss = new THREE.MeshLambertMaterial({color:0x779239});
const portalLeaf = new THREE.IcosahedronGeometry(1,0);
function trimPortal(group, radius, entering) {
  const accent = entering ? light : amber;
  // A shaded throat behind the opening carries the gallery colour into
  // the last approach frames, instead of showing the bright far bank.
  const throat = new THREE.Mesh(new THREE.CircleGeometry(1,32,0,Math.PI),
    new THREE.MeshBasicMaterial({color:entering?0x154954:0x366866,
      transparent:true,opacity:.88,depthWrite:false,side:THREE.DoubleSide}));
  throat.scale.set(radius,2.38,1);
  throat.position.set(0,.045,-.46);
  group.add(throat);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(radius+.08,.135,6,24,Math.PI),portalStone);
  ring.position.set(0,1.35,.17);
  group.add(ring);
  arch(group,radius-.026,radius-.04,1.35,.235,accent);
  beam(group,portalStone,0,2.52,.23,.39,.39,.38);
  for (const side of [-1,1]) {
    const x=side*(radius+.08);
    beam(group,portalWood,x,.67,.17,.22,1.36,.27);
    beam(group,portalStone,x,.17,.19,.37,.34,.4);
    beam(group,accent,x,1.24,.17,.26,.085,.31);
    beam(group,accent,side*.123,2.53,.435,.31,.06,.05).rotation.z=side*(entering ? .64 : -.64);
    if (entering) for(let i=0;i<6;i++) {
      const leaf=new THREE.Mesh(portalLeaf,portalMoss);
      leaf.scale.set(.12,.19,.085);
      leaf.position.set(side*(.7+.084*i),2.36-i*.13,.26);
      leaf.rotation.z=side*(i%2 ? .54 : -.46);
      group.add(leaf);
    }
  }
}

export function createTunnelEntrance(bankZ) {
  const group = new THREE.Group();
  const width = RUNNER_CONFIG.tunnelEntranceWidth;
  const radius = width / 2;
  const roof = vault(radius, 2.45, 3.8, 0.29);
  roof.position.set(0, 0.13, -1.84);
  group.add(roof);
  for (const z of [0.09, -1.74, -3.58]) arch(group, radius, 2.45, 0.13, z, steel);
  arch(group, radius - 0.11, 2.24, 0.13, 0.15, light);
  for (const side of [-1, 1]) {
    beam(group, steel, side * radius, -0.02, -1.84, 0.17, 0.36, 3.8);
    beam(group, amber, side * (radius - 0.13), 0.013, -1.8, 0.07, 0.05, 3.7);
    beam(group, light, side * 0.22, 0.018, 0.92, 0.55, 0.026, 0.071).rotation.y = side * 0.54;
  }
  const ramp = beam(group, steel, 0, -0.54, -1.85, width, 0.15, 3.9);
  ramp.rotation.x = -0.235;
  arch(group, radius - 0.13, 2.2, 0.13, -3.57, light);

  trimPortal(group,radius,true);
  addCrossingSign(group, RUNNER_TEXTS.tunnelEntrance, 2.99);
  group.position.z = bankZ;
  group.visible = false;
  return group;
}

function addCrossingSign(group, text, y) {
  const sign = document.createElement('canvas');
  sign.width = 256;
  sign.height = 64;
  const ctx = sign.getContext('2d');
  ctx.fillStyle = palette.sign.face;
  ctx.fillRect(0, 0, sign.width, sign.height);
  ctx.fillStyle = palette.sign.text;
  ctx.fillRect(8, 9, 3, 46);
  ctx.fillRect(245, 9, 3, 46);
  ctx.font = 'bold 36px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 34);
  const board = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 0.44),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sign) }));
  board.position.set(0, y, 0.21);
  group.add(board);
}

function createTunnelExit() {
  const door = new THREE.Group();
  const halfWidth = RUNNER_CONFIG.tunnelEntranceWidth / 2;
  trimPortal(door,halfWidth,false);
  const canopy = vault(halfWidth,2.45,3.8,.22);
  canopy.position.set(0,.13,-1.84);
  door.add(canopy);
  for(const z of [-1.74,-3.58]) arch(door,halfWidth,2.45,.13,z,steel);
  const ramp = beam(door,trim,0,.33,-1.86,halfWidth*2,.14,3.86);
  ramp.rotation.x=.21;
  for (const side of [-1,1]) {
    const rail=beam(door,amber,side*.92,.42,-1.86,.084,.056,3.86);
    rail.rotation.x=.21;
  }
  addCrossingSign(door, RUNNER_TEXTS.tunnelExit, 2.99);
  door.name = 'Tunnel exit';
  return door;
}

function rippledMaterial(color, time, surface) {
  const material = surface ? new THREE.MeshBasicMaterial({color}) :
    new THREE.MeshLambertMaterial({color, vertexColors:true});
  material.onBeforeCompile = shader => {
    shader.uniforms.tunnelTime = time;
    shader.uniforms.causticTint = { value: new THREE.Color(palette.caustic) };
    shader.vertexShader = 'varying vec2 waterXZ;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nwaterXZ = (modelMatrix * vec4(position, 1.0)).xz;'
    );
    shader.fragmentShader = 'varying vec2 waterXZ;\nuniform float tunnelTime;\nuniform vec3 causticTint;\n' +
      shader.fragmentShader.replace('#include <color_fragment>', `
        #include <color_fragment>
        vec2 p = waterXZ * ${surface ? '0.72' : '1.22'};
        float s = tunnelTime * 0.64;
        float wave = sin(p.x + sin(p.y * 1.53 - s)) + sin(p.y * 1.73 - p.x * 0.64 + s);
        float ripple = sin(p.y * 1.2 + p.x * 1.31 + wave * 1.3 - s);
        float caustic = pow(1.0 - abs(ripple), 3.0) * (0.66 + wave * 0.16);
        float shaft = .5+.5*sin(p.x*1.3+p.y*.63+wave*.54+s*.2);
        diffuseColor.rgb *= .78+.21*shaft+.09*wave;
        diffuseColor.rgb += vec3(.12,.22,.16)*pow(shaft,5.)* ${surface ? '1.' : '.18'};
        diffuseColor.rgb = mix(diffuseColor.rgb, causticTint, caustic * ${surface ? '0.45' : '0.16'});
      `);
  };
  material.customProgramCacheKey = () => surface ? 'tunnel-surface' : 'tunnel-caustics';
  return material;
}

// Paint dorsal stripes and bake eyes and fins into the shared school mesh.
function reefFish() {
  const pos=[],rgb=[];
  function part(shape,x,y,z,w,h,d,shade) {
    const p=shape.attributes.position;
    for(let i=0;i<p.count;i++) {
      const u=p.getX(i),v=p.getY(i);
      pos.push(x+w*u,y+h*v,z+d*p.getZ(i));
      const c=shade || (Math.abs(u+.26)<.12 || Math.abs(u-.27)<.115 ? 0x565572 :
        v<-.3 ? 0xfff8d2 : v>.62 ? 0xd89562 : 0xffffff);
      rgb.push((c>>16)/255,((c>>8)&255)/255,(c&255)/255);
    }
  }
  const sphere=new THREE.IcosahedronGeometry(1,1);
  part(new THREE.IcosahedronGeometry(1,2),0,0,0,1,1,1);
  part(new THREE.OctahedronGeometry(1),-.14,.78,0,.49,.59,.19,0xe68c47);
  for(const side of [-1,1]) {
    part(sphere,.59,.17,side*.77,.112,.29,.26,0x132937);
    part(sphere,.62,.27,side*.98,.032,.082,.08,0xfffaff);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  geo.computeVertexNormals();
  return geo;
}

function createRiverDetails(radius) {
  const fish=reefFish();
  const fin = new THREE.ConeGeometry(1, 1, 3);
  fin.rotateZ(-Math.PI / 2);
  const natural = new THREE.MeshLambertMaterial({vertexColors:true});
  const tailMaterial = new THREE.MeshLambertMaterial();
  const transform = new THREE.Object3D();
  const color = new THREE.Color();
  let seed = 193;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  function instance(mesh, index, x, y, z, sx, sy, sz, tint, yaw = 0, lean = 0) {
    transform.position.set(x, y, z);
    transform.rotation.set(lean, yaw, -lean * 0.55);
    transform.scale.set(sx, sy, sz);
    transform.updateMatrix();
    mesh.setMatrixAt(index, transform.matrix);
    mesh.setColorAt(index, color.setHex(tint));
  }

  return function addRiverDetails(group, section) {
    return [-1, 1].map(side => {
      const school = new THREE.Group();
      const bodies = new THREE.InstancedMesh(fish, natural, 9);
      const tails = new THREE.InstancedMesh(fin, tailMaterial, 9);
      const swimmers = [];
      for (let index = 0; index < 9; index++) {
        const x = (random() - 0.5) * 5;
        const y = (random() - 0.5) * 1.55;
        const z = (random() - 0.5) * 3;
        const size = 0.36 + random() * 0.32;
        const tint = palette.fish[(index < 7 ? section : section + 1) % 3];
        instance(bodies, index, x, y, z, size, size * 0.43, size * 0.26, tint);
        tails.setColorAt(index, color.setHex(tint));
        swimmers.push({ x, y, z, size });
      }
      school.add(bodies, tails);
      group.add(school);
      return {
        school, side, phase: section * 1.67 + side, y: 1.05 + (section * 3 % 5) * 0.75,
        swim(time) {
          swimmers.forEach(({ x, y, z, size }, index) => {
            const stroke = Math.sin(time * 11 + index * 1.7);
            transform.position.set(x - size, y, z + stroke * size * 0.18);
            transform.rotation.set(Math.PI, stroke * 0.58, 0);
            transform.scale.set(size * 0.66, size * 0.38, size * 0.23);
            transform.updateMatrix();
            tails.setMatrixAt(index, transform.matrix);
          });
          tails.instanceMatrix.needsUpdate = true;
        }
      };
    });
  };
}

function createShark() {
  const shark = new THREE.Group();
  const back = new THREE.MeshLambertMaterial({ color: palette.shark.back, side: THREE.DoubleSide });
  const belly = new THREE.MeshLambertMaterial({ color: palette.shark.belly });
  const eye = new THREE.MeshBasicMaterial({ color: palette.shark.eye });
  const body = new THREE.IcosahedronGeometry(1, 2);
  const tail = new THREE.Group();
  tail.position.z = 1.7;
  shark.add(tail);

  function oval(group, material, x, y, z, sx, sy, sz) {
    const mesh = new THREE.Mesh(body, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    group.add(mesh);
  }
  function fin(group, points) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
    geometry.computeVertexNormals();
    group.add(new THREE.Mesh(geometry, back));
  }
  oval(shark, back, 0, 0, 0, 0.58, 0.49, 2.04);
  oval(shark, belly, 0, -0.22, -0.15, 0.48, 0.31, 1.7);
  fin(shark, [[0, 0.25, -0.7], [0, 1.21, 0.19], [0, 0.28, 0.86]]);
  oval(tail, back, 0, 0, 0.33, 0.18, 0.19, 0.68);
  fin(tail, [[0, 0, 0.43], [0, 0.9, 1.24], [0, 0, 0.94]]);
  fin(tail, [[0, 0, 0.43], [0, -0.68, 1.16], [0, 0, 0.94]]);
  for (const side of [-1, 1]) {
    oval(shark, eye, side * 0.34, 0.07, -1.57, 0.068, 0.053, 0.071);
    fin(shark, [[side * 0.28, -0.13, -0.75], [side * 1.33, -0.37, 0.61], [side * 0.29, -0.15, 0.51]]);
  }
  return { shark, tail };
}

function createMermaid(colors) {
  const swimmer = new THREE.Group();
  const geometry = new THREE.IcosahedronGeometry(1, 2);
  const surfaces = Object.fromEntries(Object.entries(colors).map(([part, color]) =>
    [part, new THREE.MeshLambertMaterial({ color })]));

  function oval(parent, part, x, y, z, width, height, depth) {
    const mesh = new THREE.Mesh(geometry, surfaces[part]);
    mesh.position.set(x, y, z);
    mesh.scale.set(width, height, depth);
    parent.add(mesh);
    return mesh;
  }

  oval(swimmer, 'skin', 0, 0.21, -0.84, 0.24, 0.28, 0.28);
  oval(swimmer, 'hair', 0, 0.36, -0.69, 0.26, 0.22, 0.29);
  const hair = oval(swimmer, 'hair', 0, 0.37, -0.29, 0.24, 0.13, 0.49);
  oval(swimmer, 'clothes', 0, 0.06, -0.28, 0.32, 0.19, 0.46);
  const arms = [-1, 1].map(side => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.24, 0.07, -0.59);
    oval(arm, 'skin', side * 0.15, 0, -0.24, 0.092, 0.085, 0.34).rotation.y = -side * 0.49;
    swimmer.add(arm);
    return arm;
  });
  const tail = new THREE.Group();
  const fluke = new THREE.Group();
  fluke.position.z = 0.84;
  oval(tail, 'tail', 0, 0, 0.35, 0.31, 0.2, 0.68);
  oval(fluke, 'tail', 0, 0, 0.2, 0.17, 0.125, 0.39);
  for (const side of [-1, 1]) {
    oval(fluke, 'fin', side * 0.25, 0, 0.56, 0.22, 0.055, 0.46).rotation.y = side * 0.72;
  }
  tail.add(fluke);
  swimmer.add(tail);
  return { swimmer, tail, fluke, hair, arms };
}

function addStarfish(window, radius, section, materials) {
  const positions = [[0.38, -1.6], [0.85, 2.45], [2.28, 1.15], [2.69, -2.35]];
  positions.forEach(([baseAngle, z], index) => {
    const angle = baseAngle + Math.sin(section * 1.9 + index) * 0.13;
    const size = 0.21 + ((section + index * 3) % 8) * 0.027;
    const rotation = section * 1.31 + index * 0.76;
    const vertices = [];
    const surfacePoint = (arc, depth, offset) => {
      const theta = angle + arc / radius;
      return [(radius + offset) * Math.cos(theta), (radius + offset) * Math.sin(theta), z + depth];
    };
    const center = surfacePoint(0, 0, 0.073);
    const outline = Array.from({ length: 10 }, (_, point) => {
      const direction = rotation + point * Math.PI / 5;
      const reach = size * (point % 2 ? 0.41 : 1);
      return surfacePoint(Math.cos(direction) * reach, Math.sin(direction) * reach, 0.012);
    });
    for (let point = 0; point < outline.length; point++) {
      vertices.push(...center, ...outline[point], ...outline[(point + 1) % outline.length]);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.computeVertexNormals();
    const star = new THREE.Mesh(geometry, materials[(section + index) % materials.length]);
    star.name = 'Starfish';
    window.add(star);
  });
}

export function createRunnerTunnel(scene) {
  const length = 16;
  const radius = RUNNER_CONFIG.trackWidth / 2 + 0.34;
  const time = { value: 0 };
  const group = new THREE.Group();
  const { lanes, tunnelChance, tunnelExitSpacing } = RUNNER_CONFIG;
  const exits = Array.from({ length: 4 }, () => {
    const door = createTunnelExit();
    group.add(door);
    return door;
  });
  function placeExit(door, z) {
    door.visible = Math.random() < tunnelChance;
    door.position.set(Math.random() < 0.5 ? lanes[0] : lanes[lanes.length - 1], 0, z);
  }
  const water = rippledMaterial(palette.waterSurface, time, true);
  let seed=127;
  const random=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  const texture=limestone(random,.55);
  const ruins=sunkenArch(random,texture);
  const air=bubbles(time,radius,length);
  const floor = rippledMaterial(palette.deck, time, false);
  floor.map=texture;
  const reefMaterial = createReefMaterial(time);
  const joint = new THREE.MeshLambertMaterial({color:0x214955});
  const stoneColors=[0xbca99c,0xac9992,0xa49992,0xb6aaa0,0xafa398];
  const rib = new THREE.TorusGeometry(radius,.19,7,28,Math.PI);
  const edging = new THREE.TorusGeometry(radius-.09,.038,5,32,Math.PI);
  const bronze = new THREE.MeshLambertMaterial({color:0xab773d});
  const jewel = new THREE.OctahedronGeometry(.23);
  const stoneMaterial = new THREE.MeshLambertMaterial();
  const gemMaterial = new THREE.MeshBasicMaterial();
  const shafts = new THREE.PlaneGeometry(length,10);
  const sun = new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,
    uniforms:{ tide:time },
    vertexShader:`varying vec2 v; void main(){
      v=uv;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:`varying vec2 v; uniform float tide;
      void main(){
        float a=v.x+v.y*.33+sin(tide*.36)*.024;
        float beams=pow(.5+.5*sin(a*22.),6.)+.38*pow(.5+.5*sin(a*53.),12.);
        float edge=smoothstep(0.,.17,v.x)*smoothstep(0.,.17,1.-v.x);
        gl_FragColor=vec4(.55,1.,.84,edge*smoothstep(.0,.75,v.y)*smoothstep(0.,.29,1.-v.y)*(.055+.23*beams));
      }`
  });
  const bed = new THREE.MeshLambertMaterial({ color: palette.riverbed });
  const glass = vault(radius, radius, length, 0.12);
  const starfishMaterials = palette.starfish.map(color =>
    new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide }));
  const addRiverDetails = createRiverDetails(radius);
  const chunks = Array.from({ length: 7 }, (_, index) => {
    const chunk = new THREE.Group();
    const window = glass.clone();
    window.position.y = 0.48;
    addStarfish(window, radius, index, starfishMaterials);
    chunk.add(window);
    beam(chunk, joint, 0, -.171, 0, radius*2, .28, length);
    chunk.add(new THREE.Mesh(flagstones(index,[-radius,-1.25,1.25,radius],length,0,stoneColors),floor));
    chunk.add(reef(index,radius,length,reefMaterial),air.clone());
    if(index!==0) {
      const wall=ruins.clone();
      const side=index%2 ? 1 : -1;
      wall.position.set(13.9*side,-3,random()*6-3);
      wall.rotation.set(0,-side*.61,side*.12);
      chunk.add(wall);
    }
    beam(chunk, bed, 0, -3.17, 0, 64, 0.35, length);
    beam(chunk, water, 0, 7.3, 0, 144, 0.1, length);
    for (const side of [-1,1]) {
      const rays=new THREE.Mesh(shafts,sun);
      rays.rotation.y=side*Math.PI/2;
      rays.position.set(side*(radius+1.1),2.27,0);
      chunk.add(rays);
      beam(chunk,steel,side*radius,.21,0,.25,.42,length);
      beam(chunk,bronze,side*radius,.46,0,.31,.095,length);
      beam(chunk,light,side*(radius-.14),.28,0,.045,.04,length);
      beam(chunk,bronze,side*3.94,.014,0,.09,.017,length);
    }
    for(const [geo,mat,offset] of [[rib,steel,0],[edging,bronze,.173],[edging,bronze,-.173]]) {
      const hoop=new THREE.Mesh(geo,mat);
      hoop.position.set(0,.48,offset);
      chunk.add(hoop);
    }
    const stones=new THREE.InstancedMesh(box,stoneMaterial,11);
    const gems=new THREE.InstancedMesh(jewel,gemMaterial,5);
    const pose=new THREE.Object3D();
    for(let i=0;i<11;i++) {
      const angle=Math.PI*i/10;
      pose.scale.set(.4,i===5 ? .82 : .55,.51);
      pose.position.set(radius*Math.cos(angle),.48+radius*Math.sin(angle),0);
      pose.rotation.z=angle-Math.PI/2;
      pose.updateMatrix();
      stones.setMatrixAt(i,pose.matrix);
      stones.setColorAt(i,i===5?portalStone.color:trim.color);
      if(i%2===1) {
        pose.position.z=.24;
        pose.scale.set(.69,1,.48);
        pose.updateMatrix();
        gems.setMatrixAt((i-1)/2,pose.matrix);
        gems.setColorAt((i-1)/2,i===5?amber.color:light.color);
      }
    }
    chunk.add(stones,gems);
    const schools = addRiverDetails(chunk, index);
    const patrol = index % 3 === 1 ? createShark() : null;
    if (patrol) chunk.add(patrol.shark);
    group.add(chunk);
    const mermaid = index % 4 === 2 ? createMermaid(palette.mermaids[index < 4 ? 0 : 1]) : null;
    if (mermaid) chunk.add(mermaid.swimmer);
    return { chunk, schools, patrol, mermaid };
  });
  group.visible = false;
  scene.add(group);

  function updateWildlife() {
    for (const [index, { schools, patrol, mermaid }] of chunks.entries()) {
      for (const { school, side, phase, y, swim } of schools) {
        const drift = time.value * 0.78 + phase;
        school.position.set(side * (radius + 5.12 + 1.12 * Math.cos(drift)),
          y + 0.36 * Math.sin(drift * 0.53), 3.6 * Math.sin(drift));
        school.rotation.y = Math.atan2(-3.6 * Math.cos(drift), -side * 2.3 * Math.sin(drift));
        swim(time.value);
      }
      if (patrol) {
        const side = index === 1 ? -1 : 1;
        const phase = time.value * 0.55 + index * 0.85;
        patrol.shark.position.set(side * (radius + 4.65 + 1.85 * Math.cos(phase)),
          2.3 + Math.sin(phase * 2) * 0.4, 4.8 * Math.sin(phase));
        patrol.shark.rotation.y = Math.atan2(side * 1.85 * Math.sin(phase), -4.8 * Math.cos(phase));
        patrol.tail.rotation.y = Math.sin(time.value * 7 + index) * 0.42;
      }
      if (mermaid) {
        const { swimmer, tail, fluke, hair, arms } = mermaid;
        const side = index < 4 ? 1 : -1;
        const phase = time.value * 0.7 + index * 0.65;
        const kick = time.value * 5 + index;
        swimmer.position.set(side * (radius + 2.85 + 1.15 * Math.cos(phase)),
          2.25 + 0.65 * Math.sin(2 * phase), 4.3 * Math.sin(phase));
        swimmer.rotation.set(0.13 * Math.cos(2 * phase),
          Math.atan2(side * 1.15 * Math.sin(phase), -4.3 * Math.cos(phase)), 0.18 * Math.sin(phase));
        tail.rotation.x = 0.35 * Math.sin(kick);
        fluke.rotation.x = 0.43 * Math.sin(kick - 0.85);
        hair.rotation.z = 0.13 * Math.sin(kick - 1.4);
        arms[0].rotation.x = 0.22 * Math.sin(kick * 0.5);
        arms[1].rotation.x = -arms[0].rotation.x;
      }
    }
  }

  return {
    exits,
    start() {
      chunks.forEach(({ chunk }, index) => { chunk.position.z = length * (0.5 - index); });
      exits.forEach((door, index) => placeExit(door, -(index + 0.5) * tunnelExitSpacing));
      time.value = 0;
      updateWildlife();
    },
    setVisible(visible) { group.visible = visible; },
    update(distance, dt, reducedMotion) {
      for (const door of exits) {
        door.position.z += distance;
        if (door.position.z > 8) placeExit(door, door.position.z - tunnelExitSpacing * exits.length);
      }
      for (const { chunk } of chunks) {
        chunk.position.z += distance;
        if (chunk.position.z > length) chunk.position.z -= length * chunks.length;
      }
      if (!reducedMotion) {
        time.value += dt;
        updateWildlife();
      }
    }
  };
}
