import * as THREE from '../../../core/three.js';
import { batch, limestone, stoneDetails, tint } from './ArchGeometry.js';
import { addSnowLayer, addSnowPatch } from './ScenerySnow.js';

const timber = 0x874624, honey = 0xc47a38, oak = 0x573021, gold = 0xffc460;
const sandstone = [0xc49b70, 0xd5ad7f, 0xb89878, 0xd3b88c, 0xbaa17f];
let rockMap;

// One set of coloured faces per material, including the small joinery.
function workshop(group, seed) {
  const random = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
  const stone = batch(), trim = batch(), glass = batch();
  const details = stoneDetails(stone, trim, random, sandstone);
  const snow = addSnowLayer(group);
  function box(x,y,z,w,h,d,color,angle = 0, target = trim) {
    const point = (u,v) => [x + u*Math.cos(angle) - v*Math.sin(angle),
      y + u*Math.sin(angle) + v*Math.cos(angle)];
    const corners = [point(-w/2,-h/2),point(w/2,-h/2),point(w/2,h/2),point(-w/2,h/2)];
    const front = corners.map(p => [...p,z+d/2]), back = corners.map(p => [...p,z-d/2]);
    target.quad(...front,tint(color,.85),tint(color,1.08));
    target.quad(...back,tint(color));
    for (let i=0; i<4; i++) {
      const j = (i+1)%4;
      target.quad(front[i],front[j],back[j],back[i],tint(color,i === 2 ? 1.15 : .84));
    }
  }
  function finish() {
    rockMap ??= limestone(random, .9);
    group.add(stone.mesh(rockMap), trim.mesh());
    const windows = glass.mesh();
    windows.material.emissive.setHex(0xffbe58);
    windows.castShadow = windows.receiveShadow = false;
    const lantern = new THREE.Group();
    lantern.add(windows);
    lantern.visible = false;
    group.add(lantern);
    group.userData.nightLantern = lantern;
    return lantern;
  }
  return { ...details, box, stone, trim, glass, snow, random, finish };
}

export function buildCottage(group, side) {
  const { brick, box, trim, glass, snow, cluster, random, finish } = workshop(group, 329 + side);
  for (let i=0; i<5; i++) brick(-2.1+i*.84,-1.26+i*.84,0,.54,1.6);
  box(0,1.66,0,3.8,2.32,2.9,0xffdb96);
  for (const z of [-1.46,1.46]) {
    trim.triangle([-1.9,2.8,z],[1.9,2.8,z],[0,4.24,z],tint(0xffda90));
    box(0,2.75,z,3.98,.2,.17,timber);
    box(0,3.39,z,.15,1.24,.15,timber);
    for (const s of [-1,1]) {
      box(s*1.85,1.67,z,.21,2.4,.22,timber);
      box(s*1.54,2.39,z,.86,.13,.16,s === 1 ? timber : honey,s*.8);
      box(s*.46,3.21,z,1.3,.13,.18,timber,-s*.79);
    }
  }
  box(0,.57,0,4,.18,3.16,timber);
  box(-.8,.3,1.82,1.48,.24,.52,oak);
  box(-.79,1.53,1.5,1.04,1.96,.14,oak);
  for (let i=0;i<5;i++) box(-1.135+i*.173,1.49,1.59,.165,1.8,.07,i%2 ? honey : 0xb36330);
  for (const y of [.84,2.1]) box(-.79,y,1.65,.88,.105,.07,timber);
  box(-.52,1.47,1.68,.105,.105,.1,gold,.78);
  box(-.8,.52,1.82,1.3,.14,.56,honey);
  // Project the same timber-framed window onto the front and both gable returns.
  function windowAt(x,z,face) {
    const point = (u,y,v) => face ? [x+face*v,y,z-face*u] : [x+u,y,z+v];
    function rail(u,y,v,w,h,d,color) {
      box(...point(u,y,v),face ? d : w,h,face ? w : d,color);
    }
    rail(0,1.78,.04,1.02,1.09,.12,0x263e42);
    glass.quad(point(-.45,1.3,.108),point(.45,1.3,.108),point(.45,2.25,.108),point(-.45,2.25,.108),tint(0xffffff));
    for (const s of [-1,1]) {
      rail(.48*s,1.78,.14,.105,1.1,.12,timber);
      rail(.68*s,1.78,.08,.23,.98,.12,0x397d72);
      for (const y of [1.46,2.12]) rail(.68*s,y,.16,.24,.065,.06,0x235b56);
    }
    rail(0,1.79,.15,.058,1,.08,honey);
    rail(0,1.83,.15,.94,.06,.08,honey);
    rail(0,2.31,.14,1.17,.12,.2,honey);
    rail(0,1.23,.18,1.2,.17,.34,timber);
    rail(0,1.32,.2,1.26,.06,.37,honey);
    for (let i=0;i<10;i++) {
      const u = i*.11-.5, h = 1.4+random()*.2;
      trim.triangle(point(u-.12,1.32,.27),point(u+.1,1.32,.23),point(u+.05,h,.38),tint(i%2 ? 0x679633 : 0x9cb737));
      if (i%2) rail(u,h,.38,.085,.09,.08,i%3 ? 0xff6942 : 0xffeb9b);
    }
  }
  windowAt(.77,1.45,0);
  for (const s of [-1,1]) {
    windowAt(1.9*s,0,s);
    box(s*1.91,2.66,0,.17,.22,3,timber);
    const angle = -s*Math.atan2(1.65,2.36);
    box(s*1.18,3.41,0,2.94,.18,3.82,oak,angle);
    for (const z of [-1.92,1.92]) box(s*1.18,3.41,z,2.95,.19,.16,honey,angle);
    for (let row=0;row<6;row++) {
      const t = (row+.5)/6;
      for (let i=0;i<10;i++) {
        const tile = [0xc34c28,0xd86030,0xb84025,0xe47237][Math.floor(random()*4)];
        box(s*2.39*t,4.39-1.65*t, (i-4.5)*.394,.54,.11,.39,tile,angle-s*.105);
      }
    }
    for (let i=0;i<3;i++) addSnowPatch(snow,s*(.42+.77*i),4.2-.54*i,0,.57,.17,1.91,angle);
  }
  box(0,4.46,0,.29,.19,4.14,0xab4022);
  addSnowPatch(snow,0,4.57,0,.28,.13,1.97);
  for (let i=0;i<5;i++) box(-.91,3.81+.25*i,-.52,.49,.246,.49,0xc79970);
  box(-.91,5.02,-.52,.65,.16,.65,timber);
  addSnowPatch(snow,-.91,5.12,-.52,.37,.09,.37);
  cluster(-1.76,2.87,1.66,.35,1);
  cluster(1.84,.67,1.71,.42,1);
  finish();
}

export function buildWatchtower(group, side) {
  const { stone, trim, glass, rod, box, cluster, leaf, snow, random, finish } = workshop(group, 488 + side);
  // Tapered courses with recessed mortar, bevelled caps and staggered joints.
  function course(bottom, top, r0, r1, offset, battlement = false) {
    const n = battlement ? 8 : 12;
    const step = 2*Math.PI/n;
    for (let i=0;i<n;i++) {
      const angle = (i+offset)*step;
      const tone = sandstone[Math.floor(random()*sandstone.length)];
      const point = (a,y,r) => [Math.sin(a)*r,y,Math.cos(a)*r];
      const half = step*(battlement ? .286 : .497);
      const left = angle-half, right = angle+half;
      const ring = (a,b,y,r) => [point(a,y,r),point(b,y,r)];
      const rows = [
        ring(left+.018,right-.018,bottom,r0-.055),
        ring(left,right,bottom+.055,r0),
        ring(left,right,top-.065,r1),
        ring(left+.018,right-.018,top,r1-.055)
      ];
      for (let j=0;j<3;j++) {
        const [a,b] = rows[j], [d,c] = rows[j+1];
        stone.quad(a,b,c,d,tint(tone,[.58,.85,1][j]),tint(tone,[.84,1,1.19][j]));
      }
      const inner = battlement ? 1.18 : 0;
      const [a,b] = ring(left,right,bottom,inner), [d,c] = ring(left,right,top,inner);
      stone.quad(...rows[3],c,d,tint(tone,1.09));
      stone.quad(...rows[0],b,a,tint(tone,.64));
      if (battlement) {
        stone.quad(a,b,c,d,tint(tone,.78));
        addSnowPatch(snow,...point(angle,top,1.49),.42,.12,.38);
      }
      for (let j=0;j<2;j++) {
        const u = j ? b : a, v = j ? c : d;
        stone.quad(u,rows[0][j],rows[3][j],v,tint(tone,.7));
        for (let k=1;k<3;k++) stone.triangle(rows[0][j],rows[k][j],rows[k+1][j],tint(tone,.77));
      }
    }
  }
  course(0,.64,1.98,1.92,0);
  course(.64,.94,1.93,1.69,.5);
  for (let i=0;i<8;i++) course(.94+i*.61,1.55+i*.61,1.66-i*.03,1.63-i*.03,(i%2)*.5);
  course(5.82,6.17,1.47,1.89,0);
  course(6.17,6.47,1.91,1.91,.5);
  course(6.47,7.17,1.83,1.79,0,true);
  addSnowPatch(snow,0,6.49,0,1.56,.11,1.56);
  for (const s of [-1,1]) {
    const angle = s*Math.PI/4;
    const pt = (u,y,r) => [Math.sin(angle)*r+Math.cos(angle)*u,y,Math.cos(angle)*r-Math.sin(angle)*u];
    for (const sign of [-1,1]) {
      const u = sign*.21, v = sign*.33;
      stone.quad(pt(u,4.1,1.565),pt(v,4.1,1.565),pt(v,4.97,1.565),pt(u,4.97,1.565),tint(0xd19c63));
      stone.quad(pt(u,4.96,1.565),pt(v,4.96,1.565),pt(0,5.33,1.565),pt(0,5.17,1.565),tint(0xe4c18b));
    }
    stone.quad(pt(-.37,4.04,1.58),pt(.37,4.04,1.58),pt(.37,4.15,1.58),pt(-.37,4.15,1.58),tint(0xe8c58b));
    for (const [target,w,r,color] of [[trim,.21,1.56,0x382e29],[glass,.13,1.57,0xffdb94]]) {
      target.quad(pt(-w,4.14,r),pt(w,4.14,r),pt(w,4.96,r),pt(-w,4.96,r),tint(color));
      target.triangle(pt(-w,4.96,r),pt(w,4.96,r),pt(0,5.18,r),tint(color));
    }
  }
  rod(0,5.78,1.59,1.42,.082,timber);
  for (const s of [-1,1]) {
    rod(s*.56,5.78,1.59,.094,.108,gold);
    box(s*.4,5.72,1.62,.12,.25,.16,0xd54724);
    trim.quad([0,4.27,1.76],[s*.48,3.83,1.65],[s*.48,5.69,1.65],[0,5.64,1.76],
      tint(0xff6226),tint(s<0 ? 0xb32b17 : 0x952611));
    trim.quad([0,4.38,1.78],[s*.48,3.94,1.67],[s*.48,4.01,1.67],[0,4.45,1.78],tint(gold));
    trim.triangle([0,5.35,1.79],[s*.22,4.99,1.75],[0,4.68,1.79],tint(s<0 ? 0xffec9e : gold));
    cluster(s*1.14,6.52,1.43,.37,1);
    cluster(s*1.24,.92,1.34,.4,1);
  }
  for (let i=0;i<8;i++) leaf(-.98+.09*Math.sin(i),6.32-.19*i,i<2 ? 1.53 : 1.19,.3,(i%2-.5)*1.5,1);
  const lantern = finish();
  const light = new THREE.PointLight(0xffb65c,1.75,20,1.35);
  light.position.set(-side*1.25,4.85,1.65);
  lantern.add(light);
}
