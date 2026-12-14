import * as THREE from '../../../core/three.js';
import { limestone } from './ArchGeometry.js';

const ground = -.1;
const tau = Math.PI * 2;

function sequence(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

export function meadowStoneTexture() {
  return limestone(sequence(771), .87);
}

// Paint broad pools of light, then short tapered strokes. Mirrored wrapping
// keeps the verge continuous between recycled sections and river banks.
export function meadowTexture() {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const random = sequence(133);
  ctx.fillStyle = '#94b83f';
  ctx.fillRect(0,0,size,size);
  const palette = ['#58863b','#729b35','#b4c946','#d4d852','#729e45','#c5cc42'];
  for (let i=0; i<680; i++) {
    const x = random()*size, y = random()*size;
    const r = (i<95 ? 190 : 55) * (.26+random());
    ctx.fillStyle = palette[i%palette.length];
    ctx.globalAlpha = .15+random()*.32;
    ctx.beginPath();
    for (let j=0; j<14; j++) {
      const a = j*tau/14, radius = r*(.64+random()*.41);
      ctx.lineTo(x+Math.cos(a)*radius, y+Math.sin(a)*radius*.57);
    }
    ctx.fill();
  }
  for (let i=0; i<4300; i++) {
    const x = random()*size, y = random()*size;
    ctx.globalAlpha = .25+random()*.5;
    ctx.fillStyle = ['#dbe462','#f0ea87','#639334','#719e32','#bfd348'][i%5];
    for (let j=0; j<3; j++) {
      const px = x+random()*15, py = y+random()*8, w = 3+random()*10;
      ctx.beginPath();
      ctx.moveTo(px,py);
      ctx.lineTo(px+w*.52,py-2);
      ctx.lineTo(px+w,py-random()*7);
      ctx.lineTo(px+w*.55,py+1.6);
      ctx.fill();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.MirroredRepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

// One draw for all stone and one for all undergrowth on a section.
function surface() {
  const positions = [], colors = [];
  function triangle(a,b,c,base,mid=base,tip=base) {
    positions.push(...a,...b,...c);
    for (const hex of [base,mid,tip]) {
      colors.push((hex >> 16)/255, ((hex >> 8)&255)/255, (hex&255)/255);
    }
  }
  function mesh(material) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    geometry.computeVertexNormals();
    if (material.map) {
      // Project each flat facet along its dominant normal to keep the stone grain sharp.
      const normals = geometry.getAttribute('normal');
      const uv = [];
      for (let i=0; i<positions.length; i+=3) {
        const nx = Math.abs(normals.getX(i/3)), ny = Math.abs(normals.getY(i/3));
        const nz = Math.abs(normals.getZ(i/3));
        const u = nx > ny && nx > nz ? positions[i+2] : positions[i];
        const v = ny >= nx && ny > nz ? positions[i+2] : positions[i+1];
        uv.push(u*.42,v*.42);
      }
      geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    }
    const object = new THREE.Mesh(geometry,material);
    object.receiveShadow = true;
    return object;
  }
  return { triangle, mesh, get count() { return positions.length / 3; } };
}

export function createMeadow({index,halfWidth,length,bankPosition,water,riverEdges,arch,gateZ,landmark,rockMaterial,leafMaterial}) {
  const random = sequence(1739 + index*5197);
  const rock = surface(), green = surface();
  // Preserve whole plants when reducing distant detail. The index order keeps
  // broad silhouettes and moss first, followed by smaller flowers and blades.
  const tiers = [[], [], [], []];
  function finishPlant(start, tier) {
    for (let i=start; i<green.count; i++) tiers[tier].push(i);
  }
  const pick = colors => colors[Math.floor(random()*colors.length)];

  // Broken shoulders and a tilted upper plane give the rock a readable
  // silhouette even in the flat lighting under the tree canopy.
  function boulder(x,z,size,aspect,moss,marked=false,groundY=ground) {
    const n = 7+Math.floor(random()*3);
    const yaw = random()*tau;
    const h = size*aspect;
    const lean = (random()-.5)*size*.64;
    const slope = (random()-.5)*.46;
    const foot = [], shoulder = [], rim = [];
    const cap = [x+lean,groundY+h,z-size*.07];
    const stone = pick([0x545365,0x565762,0x505664,0x615965]);
    const lit = pick([0xf3ac71,0xe19a68,0xeaba87]);
    const top = moss ? 0x93a22f : 0xd99868;
    for (let i=0; i<n; i++) {
      const a = yaw + (i+random()*.31)*tau/n;
      const dx = Math.cos(a)*size, dz = Math.sin(a)*size*.8;
      const w = .81+random()*.22;
      const k = .32+random()*.32;
      foot.push([x+dx*w,groundY-(water ? .43 : .08),z+dz*w]);
      shoulder.push([x+dx*(k+.19)+lean*.6,groundY+h*(.4+random()*.32),z+dz*(k+.19)]);
      rim.push([x+dx*k+lean,groundY+h*(.83+random()*.13+slope*Math.cos(a)),z+dz*k]);
    }
    // Place the small ochre trail mark on the broadest forward-facing facet.
    if (marked) {
      let best = -Infinity, face;
      for (let i=0; i<n; i++) {
        const j = (i+1)%n;
        const score = (shoulder[i][2]+shoulder[j][2]-2*z) + Math.abs(shoulder[i][0]-shoulder[j][0]);
        if (score>best) {
          best = score;
          face = [shoulder[i],shoulder[j],foot[j]];
        }
      }
      const [a,b,c] = face;
      const paint = (t,w) => {
        const angle = -2.91+t*4.18;
        const u = .35+(.29-w)*Math.cos(angle);
        const v = .31+(.2-w)*Math.sin(angle)-.24*(u-.35);
        return a.map((p,k) => p+(b[k]-p)*u+(c[k]-p)*v+(k===2 ? .009 : 0));
      };
      for (let i=0; i<14; i++) {
        const t=i/14, u=(i+1)/14;
        const l=paint(t,.1*Math.sin(t*Math.PI)), r=paint(u,.1*Math.sin(u*Math.PI));
        if (i!==0) rock.triangle(paint(t,0),l,r,0xffbf79);
        if (i!==13) rock.triangle(paint(t,0),r,paint(u,0),0xffbf79);
      }
    }
    for (let i=0; i<n; i++) {
      const j = (i+1)%n;
      // Painted planes: a narrow sunward ridge, slate flanks and cool reflected grass.
      const west = (x-(shoulder[i][0]+shoulder[j][0])*.5)/size;
      const sun = west > .27;
      const face = sun ? 0x906e62 : pick([stone,stone,0x495361,0x65606a]);
      const bevel = sun ? lit : west > -.12 ? 0x987968 : 0x635c63;
      const lip = sun ? 0xffcb82 : west > -.12 ? 0xbf8965 : 0x726663;
      rock.triangle(foot[i],shoulder[i],foot[j],0x293f40,face,0x39464d);
      rock.triangle(foot[j],shoulder[i],shoulder[j],0x354549,stone,face);
      const chip = shoulder[i].map((v,k) => .48*v+.32*rim[i][k]+.2*shoulder[j][k]);
      rock.triangle(shoulder[i],rim[i],chip,face,bevel,sun ? 0xef995e : stone);
      rock.triangle(shoulder[i],chip,shoulder[j],face,face,stone);
      rock.triangle(chip,rim[i],shoulder[j],face,bevel,face);
      rock.triangle(shoulder[j],rim[i],rim[j],bevel,lip,bevel);
      const covered = moss && west < .32 && random() < .83;
      rock.triangle(rim[i],cap,rim[j],covered ? 0x88952c : lip,top,covered ? 0xaeba32 : bevel);
      if (covered) {
        const a = rim[i], b = rim[j], c = shoulder[j];
        const point = (t,u) => a.map((v,k) => v+(b[k]-v)*t+(c[k]-v)*u+
          (k===1 ? .008 : (v-cap[k])*.014));
        const length = .38+.58*random();
        for (let k=0; k<5; k++) {
          const t = k*.19;
          const depth = (.4+.6*Math.sin(13*(t+i))**2)*length;
          green.triangle(point(t,0),point((t+.095)*(1-depth),depth),point(t+.19,0),
            0x889f29,0x405826,0xa2af32);
        }
      }
    }
  }

  function tuft(x,z,size,broad) {
    const angle = random()*tau;
    const count = broad ? 7 : 6;
    const base = broad ? 0x103f38 : 0x497726;
    const shades = broad ? [0x286338,0x528734,0x155346,0x779c31] :
      [0x9cb731,0xb8cc39,0x779c2d,0xc0cb3c];
    for (let i=0; i<count; i++) {
      const a = angle + i*2.4;
      const dx = Math.cos(a), dz = Math.sin(a);
      const h = size*(.56+.51*random());
      const spread = size*((broad ? .58 : .36)+random()*.78);
      const w = size*(broad ? .139 : .092);
      const point = (f,y,width) => [x+f*spread*dx-width*dz,ground+h*y,z+f*spread*dz+width*dx];
      const root = point(0,-.08,0), tip = point(1,broad ? .76 : 1,0);
      const l = point(.31,.52,-w), r = point(.31,.52,w);
      const color = pick(shades);
      if (broad) {
        // The large foreground blades curl over at the tip. Keep the two
        // sides of the midrib distinct even in the shade of a tree.
        let left=root, right=root, spine=root;
        const sun = i%4===0 ? 0xb7bf38 : color;
        for (let k=1;k<=4;k++) {
          const t=k/4;
          const width=w*Math.sin(Math.PI*t)**.73;
          const rise=1.98*t-1.36*t*t;
          const bend=w*.65*t*t;
          const a=point(t,rise,bend-width), b=point(t,rise,bend+width);
          const ridge=point(t,rise+width*.35/size,bend);
          const low=k===1 ? base : color;
          if(k>1) {
            green.triangle(left,a,spine,low,sun,low);
            green.triangle(spine,b,right,low,base,base);
          }
          if(k<4) {
            green.triangle(a,ridge,spine,sun,sun,low);
            green.triangle(spine,ridge,b,low,color,base);
          }
          left=a; right=b; spine=ridge;
        }
      } else {
        green.triangle(root,l,r,base,color,base);
        green.triangle(l,tip,r,color,0xc5d54b,color);
      }
    }
  }

  function daisy(x,z,size) {
    const y = ground + size*(1.55+random()*1.35);
    const center = [x,y,z];
    const petals = random() < .7 ? 5 : 6;
    const yaw = random()*tau;
    const tilt = .42+random()*.42;
    const petal = pick([0xffffef,0xfff9d5,0xfffdeb,0xfff095]);
    green.triangle([x-.014,ground,z],[x+.014,ground,z],center,0x49772e,0x638d27,0xaec447);
    const at = (a,r,lift) => [x+Math.cos(a)*r*size,
      y+size*(lift-Math.sin(a)*r*Math.sin(tilt)),z+Math.sin(a)*r*size*Math.cos(tilt)];
    for (let i=0; i<petals; i++) {
      const a = yaw+i*tau/petals;
      const l = at(a-.44,.72,.14), r = at(a+.44,.72,.14);
      green.triangle(center,l,r,0xffeaaa,petal,petal);
      const outer = at(a-.26,1,.18), inner = at(a+.26,1,.18);
      green.triangle(l,outer,r,petal);
      green.triangle(outer,inner,r,petal);
      green.triangle([x,y+.27*size,z],at(a,.34,.12),at(a+tau/petals,.34,.12),0xffb01e);
    }
  }

  for (const side of [-1,1]) {
    const px = d => side*(halfWidth+d);
    const randZ = () => (random()-.5)*(length-.35);
    for (let i=0; i<3; i++) {
      let size = (i === 0 ? 1.28+random()*.76 : .37+random()*.58)*(water ? .56 : 1);
      let d = .19+size+random()*(i === 0 ? .66 : 3.4);
      if (landmark?.side === side) {
        const room = landmark.x - landmark.gap - halfWidth;
        size = Math.min(size, room*.38);
        d = Math.min(d,room-size-.19);
      }
      const x = px(d);
      let z = (i===0 ? side*(index%2 ? 1 : -1)*2.65 : randZ());
      if (index===1 && z<0) z=.32+i*.53;
      if (arch && Math.abs(z)<2.1+size) z = Math.sign(z)*(2.1+size);
      if (Math.abs((1-index)*length+z-gateZ)<2+size) z = index===0 ? 1.6 : -1.6;
      z = bankPosition(x,z);
      const start = green.count;
      boulder(x,z,size,.65+random()*.46,i===0 && (index+side)%3!==0,i===0 && side<0 && index%4===1);
      for (let j=0; j<3; j++) {
        const bx = x+side*(j-1)*size*.69;
        const bz = bankPosition(bx,z+size*(.55+random()*.23));
        boulder(bx,bz,size*(.13+random()*.26),.65+random()*.35,false);
        tuft(bx,bz+.19,.26+random()*.53,true);
      }
      finishPlant(start,0);
    }

    if (index === 0) {
      const start = green.count;
      const x = px(3.83);
      boulder(x,gateZ+1.23-length,1.31,.84,true);
      boulder(x-side*.87,gateZ+1.72-length,.51,.73,false);
      tuft(x-side*.54,gateZ+1.96-length,.73,true);
      finishPlant(start,0);
    }
    for (let i=0; i<128; i++) {
      const start = green.count;
      const d = .31+Math.pow(random(),1.42)*7.5;
      const x = px(d);
      const broad = d>1.65 && i%8===0;
      const size = broad ? .34+random()*.65 : .085+random()*.16;
      tuft(x,bankPosition(x,randZ()),size,broad);
      finishPlant(start,broad ? 0 : (i%2 ? 2 : 3));
    }
    for (let i=0; i<10; i++) {
      const d = .56+random()**1.65*4.85;
      const z = bankPosition(px(d),randZ());
      const count = 3+Math.floor(random()*5);
      for (let j=0; j<count; j++) {
        const x = px(d+(random()-.5)*.68);
        const fz = z+(random()-.5)*.9;
        const size = .046+random()*.053;
        const start = green.count;
        tuft(x,fz,size*1.52,false);
        daisy(x,fz,size);
        finishPlant(start,j%3+1);
      }
    }
  }
  // Continue the meadow down to the water in irregular groups, leaving
  // open stretches between the rocks and keeping all three lanes clear.
  if (water) for (const side of [-1,1]) for (const bank of [-1,1]) {
    const edge = x => riverEdges(x)[bank < 0 ? 0 : 1];
    for (let i=0; i<5; i++) {
      const size = i===0 ? .62+random()*.29 : .34+random()*.69;
      const x = side*(halfWidth+size+.16+i*2.35+random()*.57);
      const z = edge(x)+bank*(.22+size*.45);
      const start = green.count;
      boulder(x,z,size,.74+random()*.3,i%3!==1,false,-.21);
      boulder(x-side*size*.73,z-bank*size*.36,size*.37,.8,false,false,-.17);
      tuft(x+side*size*.68,z,.45+random()*.46,true);
      tuft(x-side*size*.74,z+bank*.35,.43,true);
      const count = 1+Math.floor(random()*4);
      for (let j=0; j<count; j++) {
        const px=x+side*(.26+j*.34+random()*.19);
        boulder(px,edge(px)+bank*(random()*.33-.1),.14+random()*.27,.54+random()*.43,j===0,false,-.36);
      }
      finishPlant(start,0);
      for (let j=0; j<9; j++) {
        const px=x+side*(size*.65+random()*.94);
        const pz=edge(px)+bank*(.58+random()*.68);
        const blade=green.count;
        tuft(px,pz,.12+random()*.23,false);
        if(j%2===0) daisy(px,pz,.078+random()*.055);
        finishPlant(blade,1+j%2);
      }
    }
  }
  // Uneven grass shelves break the straight seam at the outer paving edges.
  for (const side of [-1,1]) {
    const x = side*halfWidth;
    const steps = 32;
    const edge = i => {
      const z = length*(i/steps-.5);
      const reach = -.065+.16*Math.sin(z*1.9+index+side)**4+.097*random();
      return [[x-side*reach,.014,z],[x+side*.13,.012,z],[x+side*(.4+random()*.23),ground-.003,z]];
    };
    let prev = edge(0);
    for(let i=1;i<=steps;i++) {
      const next = edge(i);
      const z = (prev[0][2]+next[0][2])*.5;
      if (!water || Math.abs(z)>riverEdges(x)[1]+length/steps) {
        const start = green.count;
        const shade = pick([0x677e31,0x879a3c,0x526925,0x78872e]);
        const tip = i%5 ? shade : 0x997045;
        green.triangle(prev[0],prev[1],next[1],tip,shade,shade);
        green.triangle(prev[0],next[1],next[0],tip,shade,tip);
        green.triangle(prev[1],prev[2],next[2],shade,0x54772c,0x789836);
        green.triangle(prev[1],next[2],next[1],shade,0x789836,shade);
        if(random()<.63) tuft(x+side*random()*.21,z,.17+random()*.21,false);
        if(random()<.045) {
          tuft(x+side*.44,z,.42,true);
          for(let j=0;j<4;j++) daisy(x+side*(.28+random()*.55),z+random()*.45,.072+random()*.054);
        }
        finishPlant(start,0);
      }
      prev=next;
    }
  }
  // Frame the approach to the rampart with sunlit rocks behind broad leaves.
  if (index===1) for (const side of [-1,1]) {
    const start=green.count;
    const x=side*(halfWidth+2.32);
    const z=-length*.4;
    boulder(x,z,1.58,side<0 ? .92 : .78,true);
    boulder(x-side*1.03,z+.52,.57,.65,false);
    tuft(x-side*.88,z+1.16,1.67,true);
    tuft(x-side*1.41,z+.65,.88,true);
    for(let i=0;i<6;i++) daisy(x-side*(1.16+random()*.66),z+random()*1.45,.09+random()*.052);
    finishPlant(start,0);
  }
  const rocks = rock.mesh(rockMaterial);
  rocks.castShadow = true;
  const flowers = green.mesh(leafMaterial);
  flowers.geometry.setIndex(tiers.flat());
  const limits = tiers.map(t => t.length);
  for (let i=1; i<limits.length; i++) limits[i] += limits[i-1];
  flowers.onBeforeRender = (_, scene, camera) => {
    const distance = Math.abs(camera.position.z - flowers.matrixWorld.elements[14]);
    const level = distance < 28 ? 3 : distance < 42 ? 2 : distance < 60 ? 1 : 0;
    flowers.geometry.setDrawRange(0, limits[level]);
  };
  return { rocks, flowers };
}
