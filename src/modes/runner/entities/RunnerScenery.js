import { crossingProgress, crossingZ } from '../logic/Wildlife.js';
import * as THREE from '../../../core/three.js';
import { getRunnerTexture } from '../theme/materials.js';
import { checkPlayerObstacleCollision } from '../logic/CollisionLogic.js';
import { buildCottage, buildWatchtower } from './Village.js';
import { createPenguinIgloo } from './PenguinIgloo.js';

const box = new THREE.BoxGeometry(1, 1, 1);
const round = new THREE.IcosahedronGeometry(1, 1);
const bowlGeometry = new THREE.CylinderGeometry(0.16, 0.095, 0.075, 10);
const santaHat = new THREE.ConeGeometry(1, 1, 12);
let materials;
function getMaterials() {
  if (materials) return materials;
  const wood = getRunnerTexture('wood');
  const material = (color, map = null) => new THREE.MeshLambertMaterial({ color, map });
  materials = {
    wood: material(0x926339, wood),
    braces: material(0x563e2b, wood),
    dark: material(0x352f28),
    cloth: material(0xa65034),
    santaRed: material(0xbc232a),
    santaFur: material(0xfff3dd),
    santaGold: material(0xe4b14e),
    tapir: material(0x444139),
    polarFur: material(0xfff7e8),
    polarMuzzle: material(0xe8e3d8),
    penguinFeathers: material(0x203648),
    penguinBill: material(0xe58a32),
    saddle: material(0xb9ac8f),
    ears: material(0x6c5f50),
    uniform: material(0x616c42),
    helmet: material(0x424e36),
    skin: material(0xc59369),
    meal: material(0xe7be78)
  };
  return materials;
}

function piece(group, geometry, material, x, y, z, width, height, depth) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.scale.set(width, height, depth);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function buildCabinGuest(group, material, side) {
  const guest = new THREE.Group();
  guest.position.set(-side * 1.45, 0, 2.25);
  guest.rotation.y = -side * 0.42;
  const eating = side > 0;

  piece(guest, box, material.wood, 0, 0.49, 0, 0.67, 0.12, 0.59);
  for (const x of [-0.25, 0.25]) {
    piece(guest, box, material.braces, x, 0.22, 0, 0.095, 0.44, 0.46);
  }
  for (const x of [-0.13, 0.13]) {
    piece(guest, box, material.tapir, x, 0.58, 0.20, 0.21, 0.22, 0.46);
    piece(guest, box, material.tapir, x, 0.33, 0.42, 0.18, 0.43, 0.19);
    piece(guest, box, material.braces, x, 0.075, 0.49, 0.20, 0.15, 0.33);
  }
  piece(guest, box, eating ? material.cloth : material.uniform, 0, 0.88, 0.01, 0.46, 0.58, 0.30);
  piece(guest, round, material.skin, 0, 1.30, 0.06, 0.16, 0.20, 0.155);
  piece(guest, round, material.braces, 0, 1.43, 0.02, 0.17, 0.11, 0.16);
  piece(guest, box, material.skin, -0.23, 0.91, 0.15, 0.13, 0.22, 0.23).rotation.x = -0.55;
  group.add(guest);

  const costume = new THREE.Group();
  costume.position.copy(guest.position);
  costume.rotation.copy(guest.rotation);
  group.userData.snowLayer.add(costume);
  piece(costume, box, material.santaRed, 0, 0.88, 0.01, 0.49, 0.59, 0.33);
  piece(costume, box, material.santaFur, 0, 0.64, 0.01, 0.51, 0.08, 0.35);
  piece(costume, box, material.dark, 0, 0.76, 0.01, 0.51, 0.07, 0.35);
  piece(costume, box, material.santaGold, 0, 0.76, 0.20, 0.10, 0.085, 0.028);
  for (const x of [-0.13, 0.13]) {
    piece(costume, box, material.santaRed, x, 0.58, 0.20, 0.22, 0.23, 0.47);
  }
  piece(costume, round, material.santaFur, 0, 1.17, 0.19, 0.155, 0.18, 0.10);
  piece(costume, round, material.santaFur, 0, 1.43, 0.03, 0.19, 0.085, 0.18);
  piece(costume, santaHat, material.santaRed, 0.04, 1.61, 0.03, 0.165, 0.30, 0.15).rotation.z = -0.3;
  piece(costume, round, material.santaFur, 0.085, 1.76, 0.03, 0.065, 0.065, 0.065);

  if (eating) {
    const bowl = piece(guest, bowlGeometry, material.braces, -0.10, 0.73, 0.42, 1.3, 1, 1.3);
    piece(guest, round, material.meal, bowl.position.x, 0.77, 0.42, 0.17, 0.035, 0.17);
    const hand = new THREE.Group();
    hand.position.set(0.21, 1.03, 0.1);
    hand.rotation.x = 0.67;
    piece(hand, box, material.skin, -0.03, -0.025, 0.13, 0.13, 0.12, 0.26);
    piece(hand, box, material.wood, -0.10, 0.015, 0.30, 0.035, 0.035, 0.20);
    piece(hand, round, material.meal, -0.10, 0.015, 0.41, 0.04, 0.028, 0.055);
    guest.add(hand);
    group.userData.updateScenery = time => {
      const lift = Math.max(0, Math.sin(time * Math.PI * 0.72));
      hand.rotation.x = 0.67 - lift * lift * 1.09;
      hand.rotation.y = -0.18 - lift * 0.26;
    };
    return;
  }

  piece(guest, box, material.skin, 0.22, 1.04, 0.16, 0.13, 0.32, 0.13).rotation.x = -0.72;
  piece(guest, box, material.braces, 0.055, 1.24, 0.29, 0.046, 0.04, 0.22);
  piece(guest, bowlGeometry, material.braces, 0.055, 1.27, 0.40, 0.44, 1.35, 0.44);
  const puffs = Array.from({ length: 3 }, () => {
    const smoke = new THREE.MeshLambertMaterial({ color: 0xd8d9cd, transparent: true, opacity: 0.16, depthWrite: false });
    const puff = new THREE.Mesh(round, smoke);
    guest.add(puff);
    return puff;
  });
  group.userData.updateScenery = time => {
    puffs.forEach((puff, index) => {
      const rise = (time * 0.31 + index / puffs.length) % 1;
      const size = 0.045 + rise * 0.13;
      puff.position.set(0.055 + rise * 0.32, 1.34 + rise * 0.92, 0.4 + rise * 0.17);
      puff.scale.set(size, size * 0.78, size);
      puff.material.opacity = Math.sin(rise * Math.PI) * 0.22;
    });
  };
  group.userData.updateScenery(0);
}

function buildSentry(group, material, side) {
  const sentry = new THREE.Group();
  sentry.position.set(0, 6.47, 0.48);
  sentry.rotation.y = -side * 0.55;
  for (const x of [-0.13, 0.13]) {
    piece(sentry, box, material.uniform, x, 0.44, 0, 0.21, 0.78, 0.24);
    piece(sentry, box, material.dark, x, 0.10, 0.05, 0.23, 0.19, 0.34);
    piece(sentry, box, material.uniform, x * 2.1, 1.23, 0.15, 0.17, 0.31, 0.27).rotation.x = -0.65;
    piece(sentry, round, material.skin, x, 1.45, 0.32, 0.075, 0.08, 0.09);
    piece(sentry, box, material.dark, x * 0.58, 1.52, 0.35, 0.13, 0.11, 0.27);
  }
  piece(sentry, box, material.uniform, 0, 1.10, 0, 0.47, 0.61, 0.30);
  piece(sentry, box, material.dark, 0, 0.86, 0, 0.47, 0.09, 0.32);
  piece(sentry, round, material.skin, 0, 1.53, 0.04, 0.16, 0.20, 0.15);
  piece(sentry, round, material.helmet, 0, 1.69, 0.04, 0.21, 0.12, 0.20);
  group.add(sentry);
}

function buildTapir(group, material) {
  piece(group, round, material.tapir, -0.06, 0.87, 0, 0.92, 0.48, 0.39);
  piece(group, round, material.saddle, -0.22, 0.89, 0, 0.66, 0.46, 0.40);
  piece(group, round, material.tapir, 0.72, 0.84, 0, 0.47, 0.38, 0.31);
  piece(group, round, material.tapir, 1.02, 0.62, 0, 0.22, 0.25, 0.17);
  for (const z of [-0.23, 0.23]) {
    piece(group, round, material.ears, 0.68, 1.17, z, 0.10, 0.14, 0.07);
    piece(group, round, material.dark, 0.92, 0.91, z * 1.09, 0.045, 0.048, 0.034);
    for (const x of [-0.55, 0.48]) {
      piece(group, round, material.tapir, x, .39, z, .13, .389, .128);
      piece(group, round, material.dark, x+.04, .075, z, .12, .077, .134);
    }
  }
}

export function createNightWolf() {
  const group = new THREE.Group();
  const coat = new THREE.MeshLambertMaterial({ color: 0x687381 });
  const back = new THREE.MeshLambertMaterial({ color: 0x3d4652 });
  const face = new THREE.MeshLambertMaterial({ color: 0x909ba3 });
  const eye = new THREE.MeshBasicMaterial({ color: 0xc4ad70 });
  piece(group, round, coat, 0, 0.78, 0.05, 0.27, 0.31, 0.72);
  piece(group, round, back, 0, 0.94, 0.02, 0.26, 0.17, 0.64);
  piece(group, round, coat, 0, 0.92, -0.48, 0.22, 0.34, 0.26).rotation.x = -0.42;
  piece(group, round, coat, 0, 1.1, -0.69, 0.19, 0.19, 0.25);
  piece(group, round, face, 0, 1.01, -0.9, 0.135, 0.105, 0.22);
  piece(group, round, back, 0, 1.03, -1.09, 0.09, 0.065, 0.06);
  const tail = piece(group, round, back, 0, 0.63, 0.91, 0.115, 0.12, 0.39);
  tail.rotation.x = 0.35;
  const legs = [];
  for (const side of [-1, 1]) {
    piece(group, round, back, side * 0.125, 1.30, -0.59, 0.077, 0.18, 0.085).rotation.z = -side * 0.21;
    piece(group, round, eye, side * 0.167, 1.13, -0.795, 0.023, 0.025, 0.041);
    for (const z of [-0.42, 0.48]) {
      const leg = new THREE.Group();
      leg.position.set(side * 0.15, 0.71, z);
      piece(leg, round, coat, 0, -0.18, 0, 0.086, 0.26, 0.115);
      piece(leg, round, back, 0, -0.48, 0.038, 0.065, 0.23, 0.07);
      piece(leg, round, face, 0, -0.64, -0.04, 0.083, 0.061, 0.13);
      group.add(leg);
      legs.push({ leg, phase: (side > 0 ? Math.PI : 0) + (z > 0 ? Math.PI : 0) });
    }
  }
  group.visible = false;
  return {
    group,
    animate(time, leap, reducedMotion) {
      const stride = reducedMotion ? 0 : time*Math.PI*7;
      const tuck = Math.min(1, leap*1.6);
      const running = reducedMotion ? 0 : 1-tuck;
      const bounce = .036*Math.sin(stride)**2*running;
      group.position.y += bounce;
      group.rotation.x = Math.sin(stride)*.047*running;
      tail.rotation.y = reducedMotion ? 0 : Math.sin(time*5)*.16;
      for (const { leg, phase } of legs) {
        const angle = Math.sin(stride+phase)*.55*running;
        const lift = Math.max(0, Math.cos(stride+phase))*.13*running;
        leg.rotation.x = angle;
        leg.position.y = .71*Math.cos(angle)+lift-bounce+.14*tuck;
      }
    }
  };
}

// Each ring gives the height, forward offset, width and depth of the coat.
// Contiguous rings keep the haunches, chest and throat on one silhouette.
function coatShape(rings) {
  const vertices = [], indices = [];
  const sides = 16;
  rings.forEach(([y,z,w,d],row) => {
    for (let i=0;i<sides;i++) {
      const a = i * 2 * Math.PI / sides;
      vertices.push(Math.cos(a)*w, y, z + Math.sin(a)*d);
      if (!row) continue;
      const u = (row-1)*sides + i, v = (row-1)*sides + (i+1)%sides;
      indices.push(u,u+sides,v,v,u+sides,v+sides);
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

const rooCoat = coatShape([
  [.36,-.13,0,0],[.44,-.14,.24,.28],[.62,-.13,.335,.415],
  [.84,-.06,.314,.36],[1.06,.05,.255,.28],[1.2,.12,.19,.205],
  [1.38,.22,.155,.16],[1.52,.29,.135,.14],[1.6,.32,0,0]
]);
const rooTail = coatShape([
  [0,0,.183,.19],[.24,-.116,.153,.143],[.55,-.275,.106,.094],
  [.92,-.39,.069,.057],[1.18,-.405,.033,.036],[1.28,-.38,0,0]
]);
const soft = new THREE.IcosahedronGeometry(1,2);

export function createKangaroo(halfTrack) {
  const group = new THREE.Group();
  const fur = new THREE.MeshLambertMaterial({ color: 0xb86934 });
  const belly = new THREE.MeshLambertMaterial({ color: 0xffd59a });
  const paws = new THREE.MeshLambertMaterial({ color: 0x61382b });
  const inner = new THREE.MeshLambertMaterial({ color: 0x954328 });
  const { dark, polarFur } = getMaterials();
  piece(group,rooCoat,fur,0,0,0,1,1,1);
  piece(group,soft,belly,0,.9,.217,.22,.38,.119).rotation.x=.17;
  const head = new THREE.Group();
  head.position.set(0,1.52,.32);
  group.add(head);
  piece(head,soft,fur,0,0,0,.221,.218,.255);
  piece(head,soft,belly,0,-.071,.177,.165,.124,.198);
  piece(head,soft,dark,0,-.038,.344,.084,.057,.055);
  const tail = piece(group,rooTail,fur,0,.626,-.336,1,1,1);
  const legs = [-1, 1].map(side => {
    const x = side*.195;
    for (const [mat,width,offset] of [[fur,.083,0],[inner,.042,.054]]) {
      const ear = piece(head,soft,mat,side*.12,.253,-.064+offset,width,.238,.066-offset*.63);
      ear.rotation.set(-.34,0,-side*.22);
    }
    piece(head,soft,dark,side*.176,.03,.146,.043,.058,.052);
    piece(head,round,polarFur,side*.207,.051,.165,.014,.017,.016);
    piece(head,round,belly,side*.166,.115,.104,.04,.019,.066).rotation.x=.22;
    piece(group,soft,fur,x,1.01,.213,.086,.179,.088).rotation.x=-.24;
    piece(group,soft,fur,x,.897,.332,.067,.078,.147).rotation.x=-.27;
    piece(group,soft,paws,x,.862,.452,.057,.077,.064).rotation.x=-.41;
    const leg = new THREE.Group();
    leg.position.set(x,.618,-.105);
    piece(leg,soft,fur,0,-.06,.037,.194,.341,.25).rotation.x=-.48;
    piece(leg,soft,fur,0,-.346,.022,.094,.219,.096).rotation.x=.51;
    piece(leg,soft,paws,0,-.531,.162,.097,.083,.281);
    group.add(leg);
    return leg;
  });
  let enabled = false;
  let scheduled = false;
  let direction = 1;
  let crossingOffset = 0;
  let contacted = false;
  let previousPosition = null;
  group.visible = false;

  function update(time, segmentZ, reducedMotion) {
    previousPosition = group.visible ? { x: group.position.x, y: group.position.y } : null;
    const progress = crossingProgress((segmentZ + 32 + crossingOffset) / 50);
    group.visible = enabled && scheduled;
    if (!group.visible) return;
    const phase = (progress * 6) % 1;
    const hop = reducedMotion ? 0 : 4 * phase * (1 - phase);
    const x = direction * (2 * progress - 1) * (halfTrack + 2);
    group.position.set(x, (Math.abs(x) < halfTrack ? 0 : -0.08) + hop * 0.58, crossingZ);
    group.rotation.set(0, direction * Math.PI / 2, -direction*.069*hop);
    head.rotation.y = reducedMotion ? 0 : -direction*(.28+.17*Math.sin(time*2.7));
    head.rotation.x = hop*.12;
    tail.rotation.x = -Math.PI/2 + hop*.19;
    for (const leg of legs) leg.rotation.x = -hop * 0.58;
  }

  return {
    group,
    setEnabled(value) {
      enabled = value;
      group.visible = false;
    },
    reset() {
      scheduled = enabled && Math.random() < 0.65;
      contacted = false;
      group.visible = false;
      if (scheduled) {
        direction = Math.random() < 0.5 ? -1 : 1;
        crossingOffset = Math.random() * 18 - 15;
      }
    },
    update,
    hit(playerBox, previousBox, segmentZ, distance) {
      if (contacted || !group.visible) return null;
      const { x, y, z: localZ } = group.position;
      const z = segmentZ + localZ;
      const previous = previousPosition ?? { x, y };
      const halfDepth = playerBox.halfZ + 0.32;
      const halfWidth = playerBox.halfW + 0.59;
      const entryX = previous.x - previousBox.x;
      const exitX = x - playerBox.x;
      const bounds = [
        [halfWidth - entryX, halfWidth - exitX],
        [halfWidth + entryX, halfWidth + exitX],
        [halfDepth - (z - distance), halfDepth - z],
        [halfDepth + (z - distance), halfDepth + z],
        [previousBox.maxY - previous.y, playerBox.maxY - y],
        [previous.y + 1.78 - previousBox.minY, y + 1.78 - playerBox.minY]
      ];
      let entry = 0;
      let exit = 1;
      for (const [start, end] of bounds) {
        if (start < 0 && end < 0) return null;
        if (start < 0) entry = Math.max(entry, -start / (end - start));
        if (end < 0) exit = Math.min(exit, start / (start - end));
      }
      if (entry > exit) return null;
      contacted = true;
      return { direction, stopZ: Math.max(0, z + halfDepth + 0.06) };
    },
    movePastPlayer(dt, time, segmentZ, reducedMotion) {
      crossingOffset += dt * 25;
      update(time, segmentZ, reducedMotion);
    }
  };
}

export function createWinterAnimals(side, offset, halfTrack) {
  const group = new THREE.Group();
  const { polarFur, polarMuzzle, penguinFeathers, penguinBill, dark } = getMaterials();
  const bear = new THREE.Group();
  bear.position.set(1.25 * side, 0, 2.65);
  bear.rotation.y = -side * 0.9;
  group.add(bear);
  piece(bear, round, polarFur, 0, 1.03, -0.12, 0.57, 0.62, 1.03);
  piece(bear, round, polarFur, 0, 1.38, 0.51, 0.43, 0.48, 0.52);
  piece(bear, round, polarFur, 0, 1.52, 0.91, 0.31, 0.30, 0.36);
  piece(bear, round, polarMuzzle, 0, 1.42, 1.18, 0.22, 0.15, 0.24);
  piece(bear, round, dark, 0, 1.46, 1.38, 0.095, 0.065, 0.055);
  for (const x of [-1, 1]) {
    piece(bear, round, polarFur, x * 0.22, 1.77, 0.78, 0.105, 0.13, 0.09);
    piece(bear, round, dark, x * 0.20, 1.56, 1.13, 0.041, 0.042, 0.033);
    for (const z of [-0.68, 0.46]) {
      piece(bear, round, polarFur, x * 0.34, 0.48, z, 0.21, 0.45, 0.24);
      piece(bear, round, polarMuzzle, x * 0.34, 0.11, z + 0.08, 0.23, 0.115, 0.29);
    }
  }

  const penguins = [1, 0.78, 0.88].map((size, index) => {
    const penguin = new THREE.Group();
    penguin.scale.setScalar(size);
    group.add(penguin);
    piece(penguin, round, penguinFeathers, 0, 0.4, 0, 0.245, 0.36, 0.22);
    piece(penguin, round, polarFur, 0, 0.38, 0.15, 0.18, 0.26, 0.09);
    piece(penguin, round, penguinFeathers, 0, 0.69, 0.025, 0.185, 0.17, 0.175);
    piece(penguin, round, penguinBill, 0, 0.66, 0.19, 0.058, 0.043, 0.095);
    const feet = [], wings = [];
    for (const x of [-1, 1]) {
      piece(penguin, round, polarFur, x * 0.079, 0.723, 0.158, 0.049, 0.062, 0.033);
      piece(penguin, round, dark, x * 0.079, 0.726, 0.185, 0.022, 0.026, 0.015);
      feet.push(piece(penguin, round, penguinBill, x * 0.09, 0.055, 0.095, 0.088, 0.048, 0.145));
      piece(penguin,round,polarFur,x*.083,.739,.198,.008,.009,.006);
      piece(penguin,round,penguinBill,x*.142,.66,.114,.034,.023,.032);
      wings.push(piece(penguin,soft,penguinFeathers,x*.222,.39,-.018,.07,.217,.094));
    }
    return { penguin, feet, wings, size, impact: null };
  });
  const crossingEdge = halfTrack + 1.25;
  const shelter = crossingEdge + 1.0;
  for (const bank of [-1, 1]) {
    const igloo = createPenguinIgloo();
    igloo.position.set(bank * (crossingEdge + 1.75) - side * offset, 0, crossingZ);
    igloo.rotation.y = -bank * Math.PI / 2;
    group.add(igloo);
  }
  group.userData.hitPenguins = (playerBox, previousBox, segmentZ, distance, time, reducedMotion) => {
    let hit = false;
    for (const walker of penguins) {
      if (walker.impact || !walker.penguin.visible) continue;
      const { penguin, size } = walker;
      const x = group.position.x + penguin.position.x;
      const y = group.position.y + penguin.position.y;
      const z = segmentZ + group.position.z + penguin.position.z;
      const closestZ = Math.max(z - distance, Math.min(0, z));
      const contact = distance > 0 ? 1 - (z - closestZ) / distance : 1;
      const playerAtContact = {
        ...playerBox,
        x: previousBox.x + (playerBox.x - previousBox.x) * contact,
        minY: previousBox.minY + (playerBox.minY - previousBox.minY) * contact,
        maxY: previousBox.maxY + (playerBox.maxY - previousBox.maxY) * contact
      };
      if (!checkPlayerObstacleCollision(playerAtContact, {
        x, z: closestZ, minY: y, maxY: y + 0.86 * size, hx: 0.25 * size, hz: 0.25 * size
      })) continue;

      const direction = Math.sign(x - playerAtContact.x) || Math.sign(penguin.rotation.y);
      walker.impact = { time, x: penguin.position.x, y: penguin.position.y,
        z: penguin.position.z + closestZ - z, yaw: penguin.rotation.y, direction,
        travel: Math.max(0, crossingEdge - x * direction), reducedMotion };
      moveEjectedPenguin(walker, time);
      hit = true;
    }
    return hit;
  };
  group.userData.resetPenguins = () => {
    for (const walker of penguins) walker.impact = null;
    group.userData.updateScenery(0);
  };

  function moveEjectedPenguin({ penguin, impact }, time) {
    const progress = impact.reducedMotion ? 1 : Math.min(1, (time - impact.time) / 0.54);
    const travel = 1 - (1 - progress) ** 2;
    penguin.position.set(impact.x + impact.direction * impact.travel * travel,
      impact.y * (1 - progress) + 4.6 * progress * (1 - progress),
      impact.z - travel * .17);
    penguin.rotation.set(0, impact.yaw + impact.direction * Math.PI * travel,
      -impact.direction * Math.PI * 2 * progress);
  }

  group.userData.updateScenery = time => {
    penguins.forEach((walker, index) => {
      if (walker.impact) {
        moveEjectedPenguin(walker, time);
        return;
      }
      const { penguin, feet } = walker;
      const legDuration = 5.7;
      const cycle = (time + index * 0.52 + (side > 0 ? 0 : 3)) % (legDuration * 2);
      const direction = cycle < legDuration ? 1 : -1;
      const elapsed = cycle % legDuration;
      const progress = Math.min(1, Math.max(0, (elapsed - 0.34) / 5.02));
      const walking = progress > 0 && progress < 1;
      const x = direction * (2 * progress - 1) * shelter;
      const spread = 1 - THREE.MathUtils.smoothstep(Math.abs(x), halfTrack - 0.25, crossingEdge);
      const step = walking ? Math.sin(elapsed * Math.PI * 5) : 0;
      penguin.visible = Math.abs(x) < shelter - 0.16;
      penguin.position.set(x - side * offset,
        Math.max(0, Math.min(0.1, (halfTrack + 0.18 - Math.abs(x)) * 0.55)) + Math.abs(step) * 0.028,
        crossingZ + (index - 1) * 0.68 * spread);
      penguin.rotation.y = direction * Math.PI / 2;
      walker.wings.forEach((wing,i) => {
        wing.rotation.z=(i ? 1 : -1)*(.35+Math.abs(step)*.21);
        wing.rotation.x=step*(i ? .32 : -.32);
      });
      penguin.rotation.x = step * 0.13;
      penguin.rotation.z = 0;
      feet.forEach((foot, footIndex) => {
        const stride = step * (footIndex === 0 ? 1 : -1);
        foot.position.y = 0.055 + Math.max(0, stride) * 0.055;
        foot.position.z = 0.095 + stride * 0.07;
      });
    });
  };
  group.userData.updateScenery(0);
  return group;
}

export function createRunnerScenery(kind, side) {
  const group = new THREE.Group();
  const material = getMaterials();
  if (kind === 'cabin') {
    buildCottage(group, side);
    buildCabinGuest(group, material, side);
    group.rotation.y = -side * 0.42;
  } else if (kind === 'tower') {
    buildWatchtower(group, side);
    buildSentry(group, material, side);
    group.rotation.y = -side * 0.23;
  } else {
    buildTapir(group, material);
    const young = new THREE.Group();
    buildTapir(young, material);
    young.position.set(-side * 0.34, 0, -1.45);
    young.rotation.y = -0.36;
    young.scale.setScalar(0.64);
    group.add(young);
    group.rotation.y = side === 1 ? 0.38 : Math.PI - 0.38;
  }
  return group;
}
