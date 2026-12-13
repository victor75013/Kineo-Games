import * as THREE from '../../../core/three.js';
import { batch, limestone, tint } from './ArchGeometry.js';
import { addSnowLayer, addSnowPatch } from './ScenerySnow.js';

// 03-monolithe-du-vallon. Coordinates are in track units with +Z facing the player.
const models = new Map();

function build(half) {
  const stone = batch(), mineral = batch(), plants = batch();
  let seed = 127;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const sand = 0xf2bcaf;
  const clay = 0xab7250;

  // Carve a channel from paired banks. Its mouth is removed from the face
  // before triangulation, so the bevel and recessed floor survive a close pass.
  function channel(path, z, vein = false) {
    const banks = path.map(([x, y, width], i) => {
      const prev = path[Math.max(0, i - 1)], next = path[Math.min(i + 1, path.length - 1)];
      const dx = next[0] - prev[0], dy = next[1] - prev[1];
      const k = width / (2 * Math.hypot(dx, dy));
      const point = (side, depth) => [x - side*dy*k, y + side*dx*k, z - depth];
      const inset = vein ? .54 : .24;
      const depth = vein ? .075 : .051;
      return [point(-1, 0), point(-inset, depth), point(inset, depth), point(1, 0)];
    });
    const dark = tint(vein ? 0x4a4333 : 0x96603d);
    const lip = tint(vein ? 0x835939 : 0xffdc9e);
    for (let i = 1; i < banks.length; i++) {
      const a = banks[i-1], b = banks[i];
      stone.quad(a[0], b[0], b[1], a[1], dark, tint(clay,.69));
      stone.quad(a[2], b[2], b[3], a[3], dark, lip);
      if (vein) {
        mineral.quad(a[1], b[1], b[2], a[2], tint(0x086766), tint(0x2fbda0));
      } else {
        stone.quad(a[1], b[1], b[2], a[2], dark);
      }
    }
    for (const end of [banks[0], banks[banks.length-1]]) stone.quad(...end, dark);
    return [...banks.map(b => b[0]), ...banks.reverse().map(b => b[3])];
  }

  function arc(x, y, rx, ry, angle, sweep, z) {
    const points = [];
    for (let i = 0; i <= 36; i++) {
      const t = angle + sweep*(i/18 - 1);
      points.push([x + rx*Math.cos(t), y + ry*Math.sin(t), .137 + random()*.014]);
    }
    return channel(points, z);
  }

  function face(boundary, cuts, color) {
    const vertices = [boundary, ...cuts].flat();
    const xy = ring => ring.map(([x,y]) => new THREE.Vector2(x,y));
    const triangles = THREE.ShapeUtils.triangulateShape(xy(boundary), cuts.map(xy));
    for (const [a,b,c] of triangles) {
      stone.triangle(vertices[a], vertices[b], vertices[c], color);
    }
  }

  // The cut stone has a planar carved face, a ragged shoulder and a full back.
  function slab(outline, z, bevel, cuts, color = sand) {
    const front = outline.map(([x,y]) => [x,y,z]);
    const rim = outline.map(([x,y,dx,dy]) => [x+dx,y+dy,z - bevel*(.65 + random()*.6)]);
    const rear = rim.map(([x,y]) => [x,y,-z + .19]);
    const back = front.map(([x,y]) => [x,y,-z]);
    face(front, cuts, tint(color));
    face(back, [], tint(color,.87));
    for (let i = 0; i < front.length; i++) {
      const j = (i+1) % front.length;
      const tone = .77 + random()*.31;
      // Split long edges into uneven facets instead of a uniform chamfer.
      const chip = front[i].map((v,k) => (v + front[j][k] + rim[j][k] + rim[i][k]) / 4);
      chip[2] += bevel * (.08 + .19 * random());
      stone.triangle(front[i], rim[i], chip, tint(color,tone*.87));
      stone.triangle(front[i], chip, front[j], tint(color,tone*1.12));
      stone.triangle(front[j], chip, rim[j], tint(color,tone*.95));
      stone.triangle(rim[i], rim[j], chip, tint(color,tone*.84));
      stone.quad(rim[i], rear[i], rear[j], rim[j], tint(color,.78), tint(color,.92));
      stone.quad(rear[i], back[i], back[j], rear[j], tint(color,.84));
    }
  }

  // Small chips and hairline fractures around the deep turquoise seams.
  function fracture(z, points) {
    for (let i=1; i<points.length; i++) {
      const [x,y] = points[i-1], [u,v] = points[i];
      const width = .052*(1-i/points.length);
      const a = [x,y,z+.008], b = [u,v,z+.008];
      stone.triangle(a,b,[x+width,y+width,z+.008],tint(0x885940));
      stone.triangle(a,b,[x-width*.6,y-width,z+.008],tint(0xffe6bf));
    }
  }

  const beam = 1.28;
  const end = half + 2.64;
  slab([
    [-end,6.64,-.33,-.19], [-5.47,6.69,-.12,-.28], [-4.6,6.59,-.13,-.27], [-2.8,6.56,-.1,-.2],
    [-1.91,6.56,-.1,-.28], [-.14,6.61,0,-.18], [.72,6.55,.09,-.26], [2.67,6.56,.04,-.26], [4.52,6.61,.12,-.28],
    [end,6.66,.35,-.21], [end-.03,7.53,.27,.11], [end-.49,7.93,.11,.21],
    [4.25,8.03,.03,.19], [2.49,8.09,.05,.22], [1.73,7.99,.04,.24],
    [-1.52,8.01,-.05,.17], [-2.4,7.89,-.08,.24], [-3.6,8.03,-.05,.13],
    [-end+.5,7.87,-.25,.18], [-end+.05,7.48,-.29,.21]
  ], beam, .38, [
    arc(0,5.49,2.68,2.36,Math.PI/2,1.00,beam),
    arc(0,5.49,1.92,1.85,Math.PI/2,.84,beam),
    channel([[2.8,6.61,.025],[2.99,6.83,.17],[3.1,7.05,.09],[3.59,7.37,.19],
      [3.69,7.6,.135],[3.95,7.98,.034]],beam,true)
  ]);

  fracture(beam, [[-2.85,6.6],[-2.64,6.88],[-2.46,6.94],[-2.13,7.5],[-1.88,7.71]]);
  fracture(beam, [[3.52,7.35],[3.32,7.4],[2.98,7.28],[2.75,7.3]]);
  for (const side of [-1,1]) {
    const x = n => side*(half+n);
    const z = 1.11;
    const veins = side === 1 ? [
      [[1.14,2.01,.016],[1.41,2.34,.08],[1.61,2.79,.16],[2.16,3.05,.19],[2.52,3.37,.03]]
    ] : [
      [[2.52,3.49,.03],[2.16,3.88,.18],[1.94,4.01,.09],[1.49,4.48,.018]],
      [[2.69,1.2,.03],[2.28,1.46,.19],[2.04,1.78,.11],[1.33,2.27,.016]]
    ];
    const cuts = veins.map(path => channel(path.map(([u,y,w]) => [x(u),y,w]),z,true));
    for (const [rx,ry] of [[1.73,1.88],[1.16,1.29]]) {
      cuts.push(arc(x(-.29),3.75,rx,ry,side === 1 ? 0 : Math.PI,rx > 1.5 ? 1.25 : 1.1,z));
    }
    slab([
      [.25,.37,-.24,-.19], [.12,2.59,-.26,-.04], [.05,4.1,-.32,.08],
      [-.08,6.39,-.29,.12], [.22,6.63,-.08,.15], [1.85,6.62,.25,.13],
      [2.26,5.42,.21,.03], [2.23,5.06,.32,-.05], [2.46,4.7,.18,.04], [2.59,3.92,.25,-.04], [2.65,3.31,.32,-.1],
      [2.83,2.24,.32,.13], [2.98,1.82,.33,.06], [3.12,.34,.36,-.09]
    ].map(([u,y,dx,dy]) => [x(u),y,side*dx,dy]), z,.35,cuts,0xebb6a8);

    if (side > 0) {
      fracture(z,[[x(1.63),2.79],[x(1.81),2.31],[x(1.73),2.15],[x(2.07),1.81]]);
    } else {
      fracture(z,[[x(2.02),4.07],[x(1.88),4.51],[x(2.07),4.79]]);
      fracture(z,[[x(2.1),1.74],[x(1.65),1.69],[x(1.41),1.4],[x(1.18),1.32]]);
    }
    slab([
      [x(.15),-.12,-side*.19,-.1],[x(3.21),-.12,side*.26,-.07],
      [x(3.08),.61,side*.18,.12],[x(1.71),.69,0,.12],[x(.3),.65,-side*.2,.12]
    ],1.33,.19,[],0xc99c6b);
  }

  function ivy(x,y,z,length,angle,light) {
    const p = (u,v,w) => [x + length*(u*Math.cos(angle)-v*Math.sin(angle)),
      y + length*(u*Math.sin(angle)+v*Math.cos(angle)), z + w*length];
    const root = p(0,0,0), tip = p(0,-1,.29), ridge = p(0,-.38,.25);
    const green = random() < .5 ? 0x608228 : 0x90a523;
    for (const sign of [-1,1]) {
      const edge = p(sign*.48,-.46,.19), shoulder = p(sign*.32,-.02,.08);
      plants.triangle(root,shoulder,ridge,tint(green,light*.87));
      plants.triangle(shoulder,edge,ridge,tint(green,light));
      plants.triangle(edge,tip,ridge,tint(green,light*(sign < 0 ? 1.15 : .84)));
    }
  }

  function fern(x,y,z,lean,size) {
    const at = t => [x + size*(lean*t + .15*Math.sin(t*3)), y + size*(1.55*t-.48*t*t), z + .34*t];
    for (let i=0; i<10; i++) {
      const p = at(i/10), q = at((i+1)/10);
      plants.quad(p,q,[q[0]+.018,q[1],q[2]],[p[0]+.018,p[1],p[2]],tint(0xa6b039));
      for (const sign of [-1,1]) {
        const w = size*(.135 + .135*Math.sin(i*.48))*(1-i*.045);
        const mid = [p[0]+w*sign*.63,p[1]+w*.58,p[2]+.08];
        const tip = [p[0]+w*sign,p[1]+w*.7,p[2]+.05];
        const base = [mid[0],mid[1]-.12*size,mid[2]-.04];
        plants.triangle(p,mid,tip,tint(0xb2bb33, .71+i*.06));
        plants.triangle(p,tip,base,tint(0x779628, .66+i*.06));
      }
    }
  }

  function rock(x,z,r) {
    const apex = [x-r*.17,r*.93,z];
    const point = (i,h) => {
      const a = i*Math.PI/3, w = r*(1-.38*h);
      return [x+w*Math.cos(a),r*(h*(.78+.12*Math.sin(a*2))-.08),z+w*.72*Math.sin(a)];
    };
    for(let i=0;i<6;i++) {
      const tone = .86 + random()*.23;
      stone.triangle(apex,point(i,1),point(i+1,1),tint(0xe9c596,tone));
      stone.quad(point(i,0),point(i+1,0),point(i+1,1),point(i,1),tint(0x8e7962,tone),tint(0xc39676,tone));
    }
  }

  for(const side of [-1,1]) {
    const x = side*(half+1.23);
    for(let i=0;i<66;i++) {
      const u = random()*2-1;
      ivy(x+u*1.12,8.13 + random()*.23 - .24*u*u,beam + .12*random(),
        .2 + random()*.42,random()*2.9-1.45,.8 + random()*.44);
    }
    // A second mat of ivy anchors the trailing stem to the lintel.
    for (let i=0; i<24; i++) {
      const u = random()*1.84-.92;
      ivy(x+u,8.05-.24*Math.abs(u),beam+.018, .22+random()*.32, u+random()-.5,.75);
    }
    const n = side > 0 ? 17 : 15;
    for(let i=0;i<n;i++) {
      const t = i/n;
      const p = u => [x+side*(.21*u+.073*Math.sin(10*u)),8.06-3.13*u,1.38-.16*u];
      const a = p(t), b = p(t+1/n);
      plants.quad(a,b,[b[0]+.027,b[1],b[2]],[a[0]+.027,a[1],a[2]],tint(0x596331));
      ivy(...a,(.45 + .18*random())*(1-.45*t), (i%2 ? 1 : -1)*(.35+random()*.79),1.08);
    }
    const base = side*(half+2.56);
    for (const lean of [-1.12,-.69,-.21,.38,.88]) {
      fern(base,.64,1.35,lean*side,1.42-.41*Math.abs(lean));
    }
    rock(side*(half+2.98),1.77,.99);
    rock(side*(half+2.06),1.91,.39);
    rock(side*(half+3.72),1.62,.31);
    for(let i=0;i<32;i++) {
      ivy(side*(half+.3+random()*3.52),-.06,1.43+random(),.13+random()*.31,
        Math.PI+(random()-.5)*1.8,.85);
    }
  }
  const inlay = mineral.mesh();
  inlay.castShadow = false;
  inlay.material.emissive.setHex(0x043e34);
  return [stone.mesh(limestone(random,.55)), inlay, plants.mesh()];
}

export function addValleyMonolith(group, half) {
  if (!models.has(half)) models.set(half, build(half));
  for (const model of models.get(half)) group.add(model.clone());
  const snow = addSnowLayer(group);
  for (const side of [-1,1]) {
    addSnowPatch(snow,side*(half+2.63)/2,8.21,0,(half+2.63)*.59,.19,1.29);
    addSnowPatch(snow,side*(half+1.35),.73,1.22,1.12,.11,.21);
    addSnowPatch(snow,side*(half+3.06),.91,1.77,.68,.11,.55);
  }
}
