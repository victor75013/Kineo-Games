import { batch, limestone, stoneDetails, tint } from './ArchGeometry.js';
import { addSnowLayer, addSnowPatch } from './ScenerySnow.js';

// 05-porte-des-bannieres. The two towers sit behind the arch ring.
const models = new Map();
const spring = 2.39;
const parapet = 6.12;
const count = 15;

function build(half) {
  let seed = 509;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const stone = batch(), detail = batch(), cloth = batch();
  const palette = [0xe8a761, 0xd8995c, 0xe7ac71, 0xd99c64, 0xf2bc76];
  const { block, brick, rod, leaf, cluster } = stoneDetails(stone, detail, random, palette);
  const inner = half + .12;
  const pier = half + 1.39;

  function moss(x, y, z, width) {
    for (let i=0; i<10; i++) {
      const t = i/9;
      const px = x + width*(t-.5);
      const h = Math.sin(t*Math.PI)*.085;
      const tone = tint(i%2 ? 0x8c9a29 : 0x99a934);
      detail.triangle([px-.11,y,z-.12],[px+.12,y,z-.12],[px,y+h+.035,z+.06],tone);
      leaf(px,y+h,z,.1+random()*.18,random()*2-1,1.08);
    }
  }

  // Separate wedge stones, a projecting coping, then a deeper central key.
  function point(index, radius, height) {
    const angle = Math.PI * index / count;
    return [radius * Math.cos(angle), spring + height * Math.sin(angle)];
  }
  for (let i = 0; i < count; i++) {
    function wedge(r1, h1, r2, h2, depth, shade) {
      block([point(i,r1,h1), point(i,r2,h2), point(i+1,r2,h2), point(i+1,r1,h1)], depth, shade);
    }
    if (i === 7) {
      block([[-.44,5.51],[.44,5.51],[.78,7.02],[.64,7.2],[-.64,7.2],[-.78,7.02]],1.37,1.14);
      moss(0,7.21,1.26,.62);
      continue;
    }
    wedge(inner,3.26,inner+1,4.19,1,1.05);
    if (i >= 3 && i <= 11) {
      wedge(inner+.99,4.18,inner+1.07,4.28,.97,.62);
      wedge(inner+1.06,4.27,inner+1.39,4.61,1.12,1.02);
      if (i === 4 || i === 10) wedge(inner+1.34,4.57,inner+1.66,4.9,.86,1);
      const raised = i === 4 || i === 10;
      const [x,y] = point(i+.5,inner+(raised ? 1.66 : 1.39),raised ? 4.9 : 4.61);
      moss(x,y,raised ? .83 : 1.09,.47);
    }
  }

  // Recessed mortar closes the bevel gaps from both directions of travel.
  for (let i=1; i<count; i++) {
    for (const z of [-.79,.79]) {
      const p = (t,offset) => [...point(t,inner+offset,3.26+offset*.93),z];
      const top = i>3 && i<12 ? 1.33 : .94;
      stone.quad(p(i-.14,.035),p(i+.14,.035),p(i+.14,top),p(i-.14,top),tint(0x71482b));
    }
  }

  function standard(x) {
    const y = 5.19;
    rod(x,y,1.32,1.86,.137,0x98502a);
    for (const side of [-1,1]) {
      rod(x+side*.85,y,1.32,.19,.175,0xc17739);
      rod(x+side*.51,y,1.32,.16,.17,0xe3ce96);
      const mount = x+side*.69;
      const bracket = (a,b,z) => [mount+a,y+b,z];
      for (const edge of [-.08,.08]) {
        detail.quad(bracket(edge,-.19,.86),bracket(edge,.1,.86),
          bracket(edge,.1,1.29),bracket(edge,-.19,1.29),tint(0x71431d));
      }
      detail.quad(bracket(-.08,-.19,.86),bracket(.08,-.19,.86),
        bracket(.08,-.19,1.29),bracket(-.08,-.19,1.29),tint(0x613a1f));
      const strap = x+side*.51;
      detail.quad([strap-.075,y-.24,1.42],[strap+.075,y-.24,1.42],
        [strap+.075,y,1.48],[strap-.075,y,1.48],tint(0xdac398));
    }

    // A continuous V-cut hem, with a central crease and narrow turned edges.
    const top = [x,y-.16,1.42], dip = [x,y-.43,1.52];
    const fold = [x,y-1.11,1.62], notch = [x,y-1.75,1.55];
    for (const side of [-1,1]) {
      const pin = [x+side*.56,y-.16,1.44];
      const tip = [x+side*.61,y-2.32,1.59];
      const ridge = [x+side*.48,y-1.52,1.47];
      cloth.triangle(pin,top,dip,tint(0xc43719),tint(0x9c2617),tint(0xf55820));
      cloth.triangle(pin,dip,fold,tint(0xb72d13),tint(0xd73917),tint(0xff5118));
      cloth.triangle(pin,fold,ridge,tint(0xbf3012),tint(0xff501a),tint(0xe84012));
      cloth.triangle(fold,notch,ridge,tint(0xf44b14),tint(0xff7022),tint(0xf85112));
      cloth.triangle(ridge,notch,tip,tint(0xf74b14),tint(0xff7022),tint(0xff8126));
      cloth.triangle(pin,ridge,tip,tint(0x9e2b15),tint(0xd83912),tint(0xff6519));
    }
  }

  // Side posts and fences are outside the paving. Each pennant follows the
  // same sagging line as the supporting cord, including its endpoint heights.
  function bunting(side) {
    const start = half+2.55, post = half+5.52;
    const at = (t, h = 0, depth = 0) => [
      side*(start+(post-start)*t), 3.65 + .95*t - 2.77*t*(1-t) + h, .34+depth
    ];
    const oak = tint(0xa96535);
    const timber = (x,y,z,w,h,d,color) => {
      const p = (a,b,c) => [side*(x+a*w/2),y+b*h/2,z+c*d/2];
      for (const s of [-1,1]) {
        detail.quad(p(-1,-1,s),p(1,-1,s),p(1,1,s),p(-1,1,s),color);
        detail.quad(p(s,-1,-1),p(s,-1,1),p(s,1,1),p(s,1,-1),color);
        detail.quad(p(-1,s,-1),p(1,s,-1),p(1,s,1),p(-1,s,1),color);
      }
    };
    timber(post,2.52,0,.37,5.2,.39,oak);
    timber(post,4.58,.21,.78,.16,.19,tint(0x814722));
    for (const h of [4.43,4.54,4.65]) rod(side*post,h,.26,.42,.056,0xe6b574);
    for (const x of [half+3.99,half+5.27]) {
      timber(x,.76,.61,.27,1.61,.3,oak);
      timber(x,1.23,.66,.29,.26,.41,tint(0x847359));
    }
    for (const y of [.57,1.23]) timber(half+4.72,y,.51,2.22,.21,.22,oak);
    for (let i=0; i<32; i++) {
      const t = i/32, u = (i+1)/32;
      detail.quad(at(t),at(u),at(u,.045),at(t,.045),tint(0xf2c57f));
    }
    for (let i=0; i<5; i++) {
      const t = .12+i*.185;
      const tip = at(t-.035,-.58-random()*.16,.18);
      const center = at(t,-.12,.115);
      const left = at(t-.084), right = at(t+.084);
      cloth.triangle(left,right,center,tint(0xc54416));
      cloth.triangle(left,center,tip,tint(0xff6922));
      cloth.triangle(center,right,tip,tint(0xe94512));
    }
  }

  for (const side of [-1,1]) {
    const upright = (left,right,y0,y1,z,shade=1) => {
      brick(side > 0 ? left : -right,side > 0 ? right : -left,y0,y1,z,shade);
    };
    upright(half-.16,pier+1.89,-.15,1.06,1.34,.9);
    upright(half-.06,pier+1.54,1.06,1.55,1.15);
    upright(inner,pier+.01,1.55,spring,1.02);
    // Recessed infill follows the outer edge without cutting into the opening.
    const outerAt = y => (inner+1)*Math.sqrt(1-((y-spring)/4.19)**2)-.16;
    for (let row=0; row<3; row++) {
      const y = 1.55+row*1.35;
      upright(pier+.01,pier+1.33,y,y+1.35,.95,.94);
      const low = Math.max(y,spring), high = y+1.35;
      block([[side*outerAt(low),low],[side*(pier+.01),low],
        [side*(pier+.01),high],[side*outerAt(high),high]],.74,.83);
    }
    for (let i=0; i<3; i++) {
      const left = pier-1.44+i*.98;
      upright(left,left+.98,5.6,parapet,1.07);
      moss(side*(left+.29),parapet,1.08,.56);
      if (i !== 1) cluster(side*(left+.24),parapet,1.08,.25,1.04);
    }
    for (const dx of [-.78,.78]) {
      upright(pier+dx-.4,pier+dx+.4,parapet,6.69,.86);
      if (dx*side > 0) moss(side*(pier+dx),6.7,.8,.41);
    }
    standard(side*pier);
    bunting(side);
    moss(side*(pier+.78),1.56,1.13,.77);
    moss(side*(pier-.41),1.56,1.13,.39);
    cluster(side*(pier+.6),1.54,1.16,.31,1.05);
    for (let i=0; i<7; i++) {
      const x = side*(half+.18+random()*3.05);
      const z = 1.8+random()*.4, y = .17+random()*.17;
      for (let k=0; k<5; k++) {
        const a = k*Math.PI*.4;
        const u = Math.cos(a)*.075, v = Math.sin(a)*.075;
        detail.quad([x,y,z],[x+u*.53-v*.55,y+v*.5+u*.55,z],
          [x+u,y+v,z+.023],[x+u*.53+v*.55,y+v*.5-u*.55,z],tint(0xfff9db));
      }
      detail.triangle([x-.033,y-.018,z+.031],[x+.033,y-.018,z+.031],[x,y+.033,z+.031],tint(0xffb016));
      detail.triangle([x-.012,0,z],[x+.012,0,z],[x,y,z],tint(0x739331));
    }
    for (let i=0; i<36; i++) {
      const x = side*(half+.12+random()*3.43);
      leaf(x,-.06,1.42+random()*.57,.21+random()*.32,Math.PI+random()*1.7-.85,1.02);
    }
  }
  const flags = cloth.mesh();
  flags.material.emissive.setHex(0x200600);
  return [stone.mesh(limestone(random,.8)),detail.mesh(),flags];
}

export function addBannerGate(group, half) {
  if (!models.has(half)) models.set(half, build(half));
  for (const mesh of models.get(half)) group.add(mesh.clone());
  const snow = addSnowLayer(group);
  addSnowPatch(snow,0,7.24,0,.82,.13,1.38);
  for (const side of [-1,1]) {
    for (const dx of [-.78,.78]) addSnowPatch(snow,side*(half+1.39+dx),6.73,0,.48,.12,.97);
    addSnowPatch(snow,side*(half+1.93),1.08,1.23,1.17,.11,.21);
    for (let i=1;i<=3;i++) {
      const t = i*Math.PI/count;
      addSnowPatch(snow,side*(half+1.51)*Math.sin(t),spring+4.61*Math.cos(t),0,
        .68,.12,1.15,-side*t*.86);
    }
  }
}
