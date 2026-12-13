import { batch, tint } from './ArchGeometry.js';
import { addSnowLayer, addSnowPatch } from './ScenerySnow.js';

// 02-porte-des-pisteurs. Local X runs along the lintel, +Z faces the runner.
const models = new Map();
const beamY = 7.04;
const tau = Math.PI * 2;

function build(half) {
  const { triangle, quad, mesh } = batch();
  const cloth = batch();
  let seed = 41;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const oak = 0xb76831, heartwood = 0x904722, sunlight = 0xf2a54e;

  // Tapered, chamfered timber. The same local frame places the split grain
  // on the face even on the sloping posts and diagonal knee braces.
  function timber(x, y, endX, endY, w, endW, z, depth, color) {
    const length = Math.hypot(endX-x, endY-y);
    const dx = (endX-x) / length, dy = (endY-y) / length;
    const point = (t, u, v) => {
      const offset = (w + (endW-w)*t) * u * .5;
      return [x + dx*length*t - dy*offset, y + dy*length*t + dx*offset, z + v*depth*.5];
    };
    const rim = [[-.88,1],[.88,1],[1,.85],[1,-.85],[.88,-1],[-.88,-1],[-1,-.85],[-1,.85]];
    for (let i=0; i<rim.length; i++) {
      const a = rim[i], b = rim[(i+1)%rim.length];
      const shade = [1,1.14,.86,.75,.73,.77,.71,.86][i];
      quad(point(0,...a), point(1,...a), point(1,...b), point(0,...b),
        tint(color,shade*.92), tint(color,shade*1.07));
      for (const t of [0,1]) triangle(point(t,0,0),point(t,...a),point(t,...b),tint(color,.82));
    }
    // Wide, tapered planes of lighter sapwood along the cut edges.
    for (let i=0; i<Math.ceil(length*1.7); i++) {
      const t = random()*.91;
      const end = Math.min(1, t + (.38 + random()*1.25)/length);
      const edge = (i%2 ? 1 : -1)*.86;
      const color = i%3 ? 0xd9893c : 0xf6b651;
      triangle(point(t,edge,1.005),point(end,edge,1.005),
        point(t+(end-t)*.18,edge*(.62+random()*.29),1.005),
        tint(color),tint(color,.73),tint(color,.88));
    }
    const face = (t,u) => point(t,u,1 + .014/depth);
    for (let i=0; i<Math.ceil(length*3); i++) {
      const t = random()*.89;
      const span = Math.min(1-t, (.26 + random()*1.42)/length);
      const u = random()*1.48-.74;
      const width = (.025 + random()*.07) / w;
      const end = u + (random()-.5)*.16;
      const c = i%4 === 0 ? tint(sunlight,.89) : tint(color,.64+random()*.23);
      triangle(face(t,u), face(t+span*.43,u+width), face(t+span,end), c);
    }
    // A long irregular split down the length of the log.
    const crack = [[0,.045],[.22,.014],[.41,.054],[.65,.002],[.82,-.024],[1,.012]];
    for (let i=1; i<crack.length; i++) {
      const [a,u] = crack[i-1], [b,v] = crack[i];
      triangle(face(a,u), face(b,v), face(a,u+.043), tint(heartwood,.72));
    }
  }

  function peg(x,y,z,r) {
    const corners = [[-1,-1],[1,-1],[1,1],[-1,1]];
    const p = (i,h) => {
      const [u,v] = corners[i%4];
      const size = r * (1 - .2*h);
      return [x+u*size,y+v*size,z+h*.19];
    };
    for(let i=0;i<4;i++) {
      quad(p(i,0),p(i+1,0),p(i+1,1),p(i,1),tint(heartwood),tint(oak));
      triangle(p(i,1),p(i+1,1),[x,y,z+.245],tint(i<2 ? 0xb46830 : 0xe9a760));
    }
  }

  // Rounded rectangular loops. Offset the facets around each section so the
  // light follows the spiral of the strands, including around the corners.
  function binding(center, vertical, width, depth, radius, slope = 0) {
    const samples = 48, sides = 8;
    const section = (i, j) => {
      const a = tau*i/samples, b = tau*(j/sides + i*.0625);
      const c = Math.cos(a), s = Math.sin(a);
      const rounded = v => Math.sign(v) * Math.pow(Math.abs(v)<1e-8 ? 0 : Math.abs(v), .38);
      const strand = radius*(j%2 ? .89 : 1);
      const across = rounded(c)*(width + strand*Math.cos(b));
      const along = strand*Math.sin(b);
      const out = rounded(s)*(depth + strand*Math.cos(b));
      return vertical
        ? [center[0]+across,center[1]+along+slope*across,center[2]+out]
        : [center[0]+along,center[1]+across,center[2]+out];
    };
    for(let i=0;i<samples;i++) {
      for(let j=0;j<sides;j++) {
        const color = tint(j%2 ? 0xf6bc7e : 0xffdda6);
        quad(section(i,j),section(i+1,j),section(i+1,j+1),section(i,j+1),color);
      }
    }
  }

  function footing(x) {
    const ring = (i, level) => {
      const [u,v] = [[-1,-.69],[-.74,-1],[.73,-1],[1,-.68],[1,.65],[.74,1],[-.76,1],[-1,.65]][i%8];
      const r = [1,.88,.79][level];
      return [x + 1.66*r*u, [-.15,1.08,1.24][level], 1.24*r*v];
    };
    for (let i=0;i<8;i++) {
      const a=ring(i,0), b=ring(i+1,0), c=ring(i+1,1), d=ring(i,1);
      const middle = [(a[0]+c[0])/2,.37+random()*.5,(a[2]+c[2])*.53];
      for (const [k,p,q] of [[.92,a,b],[.83,b,c],[1,c,d],[1.08,d,a]]) {
        triangle(p,q,middle,tint(0xb19c80,k));
      }
      quad(d,c,ring(i+1,2),ring(i,2),tint(0xd0b797));
      triangle(ring(i,2),ring(i+1,2),[x,1.24,0],tint(0xc5b396));
    }
    // Moss runs down the sloping front face of the sandstone.
    for (let i=0;i<17;i++) {
      const u = random()*1.7-.85;
      const h = random()*.29;
      const moss = tint(i%2 ? 0x84922f : 0xb4b33b);
      quad([x+u-.07,1.08,1.13],[x+u+.16,1.08,1.13],
        [x+u+.22,1.25,.98],[x+u,1.25,.98],moss);
      triangle([x+u-.07,1.08,1.13],[x+u+.16,1.08,1.13],[x+u+.06,1.06-h,1.135+h*.18],moss);
    }
    for (let i=0;i<24;i++) {
      const bx = x + (random()-.5)*2.9;
      const h = random()*.4+.11;
      triangle([bx-.065,-.03,1.28],[bx+.07,-.03,1.29],[bx+random()*.44-.22,h,1.37],
        tint(0x50782a),tint(0x6a8929),tint(0xc3ca41));
    }
  }

  const span = half + 2.36;
  timber(-span,beamY,span,beamY,.96,.96,.33,1.26,oak);
  for (const side of [-1,1]) {
    const base = side*(half+1.48), top = side*(half+.48);
    const xAt = y => base + (top-base)*(y-1.17)/7.02;
    footing(base);
    timber(base,1.17,top,8.19,1.93,.98,0,1.35,0xa85529);
    timber(xAt(4.47),4.47,side*2.35,6.83,.56,.64,-.14,.81,oak);
    timber(base-1.15,1.62,base+1.15,1.62,.68,.68,0,1.77,oak);
    for (const s of [-1,1]) {
      peg(base+s*.71,1.62,.865,.145);
      peg(xAt(beamY)+s*.65,beamY,.94,.147);
    }
    timber(xAt(5.87),5.87,xAt(6.43),6.43,.39,.39,.79,.43,0xbb682b);
    for (const y of [2.52,3.01]) {
      const chevron = (u,h) => [xAt(y+h)+u,y+h,.687];
      for (const s of [-1,1]) {
        quad(chevron(0,.1),chevron(s*.47,-.25),chevron(s*.47,.02),chevron(0,.39),tint(0xffdf9a));
      }
    }
    for (const y of [4.06,4.26]) {
      binding([xAt(y),y,0],true,.84,.735,.108,-side*.035);
    }
    for(let i=-2;i<=2;i++) {
      binding([xAt(beamY)+i*.145,beamY,.14],false,.51,.89,.081);
    }
    binding([side*2.96,beamY,.33],false,.52,.68,.083);
    peg(side*2.4,6.78,.945,.076);
  }

  const sag = x => 6.19 + .103*x*x;
  const cord = (x,j) => [x,sag(x)+Math.cos(j*tau/6)*.048,1.08+Math.sin(j*tau/6)*.048];
  for (let i=0;i<48;i++) {
    const x = (i-24)*.1;
    for(let j=0;j<6;j++) {
      quad(cord(x,j),cord(x+.1,j),cord(x+.1,j+1),cord(x,j+1),tint(i%3 ? 0xffd994 : 0xe7b16e));
    }
  }
  for(const x of [-1.22,0,1.22]) {
    const w = x ? .39 : .65;
    const hue = x ? 0xffd28a : 0xffad0d;
    const tip = [x+Math.sign(x)*.1,sag(x)-(x ? .71 : 1.08),1.24];
    const fold = [x,sag(x)-.19,1.24];
    const left = [x-w,sag(x-w),1.12], right = [x+w,sag(x+w),1.12];
    cloth.triangle(left,[x,sag(x),1.14],fold,tint(hue,.78));
    cloth.triangle(fold,[x,sag(x),1.14],right,tint(hue,.9));
    cloth.triangle(left,fold,tip,tint(hue,1.12));
    cloth.triangle(fold,right,tip,tint(hue));
  }
  const pennants = cloth.mesh();
  pennants.receiveShadow = false;
  pennants.material.emissive.setHex(0x301900);
  return [mesh(), pennants];
}

export function addTimberGate(group, half) {
  if (!models.has(half)) models.set(half, build(half));
  for (const model of models.get(half)) group.add(model.clone());
  const snow = addSnowLayer(group);
  for (const side of [-1,1]) {
    addSnowPatch(snow,side*(half+2.36)/2,7.56,.31,(half+2.36)*.59,.13,.71);
    addSnowPatch(snow,side*(half+.48),8.23,0,.58,.1,.76);
    addSnowPatch(snow,side*(half+1.48),1.99,.75,1.17,.08,.23);
  }
}
