import * as THREE from '../../../core/three.js';
import { beachRampX } from '../logic/Passage.js';

const box = new THREE.BoxGeometry();
const pole = new THREE.CylinderGeometry(.5,.5,1,8);
const boat = new THREE.SphereGeometry(.5, 12, 6);
const dockWood = [0x9a6b45,0xc09870,0xb0845f,0xae7e57];
const stone = [0x8c9794,0xa2a496,0x758986,0xb8ab94,0x647d7d];

const walls = [0xe8c5a5,0xe4d6ad,0xeab6a2,0xd1d7be,0xaec9c2];
const shutters = [0x367777,0x667c63,0x486778,0x376f83];
const gableShape = new THREE.Shape();
gableShape.moveTo(-.5,0);
gableShape.lineTo(.5,0);
gableShape.lineTo(0,1);
gableShape.closePath();
const gable = new THREE.ExtrudeGeometry(gableShape,{depth:1,bevelEnabled:false}).translate(0,0,-.5);

export function beachHouses(add, index) {
  const x = -24.4 - (index * 7 % 6) * .78;
  const z = (index * 3 % 5 - 2) * .68;
  const floors = 2 + Number(index % 5 === 1 || index % 5 === 3);
  const height = floors * 1.66;
  const width = 4.8 + (index % 3) * .51;
  const depth = 5.3 + (index * 3 % 4) * .62;
  const front = x + width / 2;
  const roof = index % 2 ? 0x9b624c : 0xb97658;
  const wall = walls[index % walls.length];
  const shutter = shutters[index % shutters.length];
  add(box,0xb2a58e,x,-.16,z,width+.22,.47,depth+.30);
  add(box,wall,x,height/2-.16,z,width,height,depth);
  add(gable,wall,x,height-.17,z,width,.99,depth);
  for (const side of [-1,1]) {
    add(box,roof,x+side*width*.248,height+.47,z,width*.595,.16,depth+.55,0,0,-side*.37);
    add(box,0x8c5a45,x,height+.94,z,.14,.12,depth+.59);
  }
  add(box,wall,x-.67,height+.72,z-depth*.25,.38,.94,.44);
  add(box,roof,x-.67,height+1.23,z-depth*.25,.52,.11,.58);
  for (let floor=0;floor<floors;floor++) {
    const y = .82 + floor * 1.66;
    for (let column=0;column<3;column++) {
      const wz = z + (column-1)*depth*.26;
      const door = floor===0 && column===1;
      const frameHeight = door ? 1.31 : .95;
      add(box,0xf5e4ce,front+.037,y,wz,.08,frameHeight+.15,.84);
      add(box,door ? 0x776451 : 0x4c6a78,front+.087,y,wz,.037,frameHeight,.65);
      if (!door) {
        add(box,0x99b3ae,front+.111,y+.19,wz-.14,.024,.32,.198);
        for (const side of [-1,1]) add(box,shutter,front+.121,y,wz+side*.46,.059,.99,.25);
        add(box,0xe4d0ad,front+.18,y-.54,wz,.30,.103,1.12);
      }
    }
    const gz = z + depth*.5;
    add(box,0xefe1c9,x,y,gz+.046,.93,1.04,.073);
    add(box,0x476879,x,y,gz+.098,.72,.81,.045);
    add(box,shutter,x-.58,y,gz+.108,.24,.89,.059);
    add(box,shutter,x+.58,y,gz+.108,.24,.89,.059);
  }
  if (index % 3 !== 2) {
    add(box,0xded1b4,front+.48,1.82,z,1.03,.139,depth*.76);
    add(box,0xd0c7ae,front+.95,2.38,z,.072,.062,depth*.76);
    for (let rail=0;rail<10;rail++) {
      add(pole,0xcbc8b3,front+.95,2.10,z+(rail-4.5)*depth*.078,.045,.58,.045);
    }
    const planterZ=z+(index % 2 ? -1 : 1)*depth*.26;
    add(box,0xa97051,front+.74,2.04,planterZ,.32,.30,.93);
    add(boat,0x6b8358,front+.75,2.25,planterZ,.39,.29,.88);
  } else {
    const awning = index % 2 ? 0xb96459 : 0x518589;
    for (let stripe=0;stripe<8;stripe++) {
      add(box,stripe%2 ? awning : 0xf0dfbb,front+.38,1.56,z+(stripe-3.5)*.24,.91,.065,.24,0,0,-.18);
    }
  }
  if (index % 4 === 1) {
    const back = x-5.3;
    add(box,0xccbba2,back,2.77,z-1.10,4.0,6.1,4.6);
    add(box,0xa7775d,back,5.91,z-1.10,4.21,.17,4.8);
    for (let floor=0;floor<4;floor++) {
      for (const side of [-1,1]) {
        add(box,0x5a747b,back+2.015,.71+floor*1.35,z-1.1+side*.82,.056,.76,.76);
        add(box,0xe4d4b8,back+2.14,.32+floor*1.35,z-1.1+side*.82,.25,.10,.9);
      }
    }
  }
}

function dock(add, length, center, z) {
  for (let i = 0; i < Math.round(length * 3); i++) {
    add(box, dockWood[i % 4], center - length / 2 + i / 3 + .166, -.056, z, .322, .16, 1.76);
  }
  for (const side of [-1,1]) {
    for (const x of [center-length*.46,center,center+length*.46]) {
      add(pole, 0x735640, x, -.01, z + side * .81,.18,1.20,.18);
      add(pole, 0xd2c7a8, x,.61,z+side*.81,.20,.05,.20);
    }
  }
}

export function beachHarbor(add, index, entrance) {
  for (let i = 0; i < 7; i++) {
    const z = (i - 3) * 1.426;
    add(box, stone[(i + index) % stone.length], 6.10, -.21, z, 2.52, .47, 1.414);
    add(box, 0xc2b7a2, 6.05, .047, z, 2.65, .075, 1.418);
  }
  if (entrance) {
    const lane = 2.5;
    for (let row = 0; row < 38; row++) {
      const s = -.9 + row * .31;
      const x = lane + beachRampX(s, true);
      const z = 2 - s;
      const yaw = -Math.atan((beachRampX(s + .16, true) - beachRampX(s - .16, true)) / .32);
      add(box, dockWood[row % 4], x, .026 - s * .016, z, 2.55, .082, .345, 0, yaw);
      if (row % 4 === 0 && s > 3.2) {
        add(pole, 0x83624b, x + 1.18, .24 - s * .016, z,.119,.84,.119);
        add(pole, 0x83624b, x - 1.18, .24 - s * .016, z,.119,.84,.119);
      }
    }
    for (const x of [1.32,3.65]) add(pole,0xeabf76,x,.76,2.97,.105,1.65,.105);
    add(box,0x315e6e,2.5,2.77,2.06,2.38,.29,.12);
    for (const [x, roll] of [[2.28,-.5],[2.71,.5]]) {
      add(box,0xf6e8c5,x,2.73,2.134,.45,.055,.021,0,0,roll);
    }
  } else if (index % 2) {
    dock(add, 6, 9.55, -.25);
    for (const [z,tint] of [[-2.25,0x346b86],[1.81,0xa94948]]) {
      add(boat,tint,10.7,-.198,z,2.5,.57,1.02,0,.22);
      add(boat,0xf7ebd8,10.68,-.051,z,2.36,.31,.94,0,.22);
      add(box,0xd1ae83,10.69,.06,z,.96,.095,.57,0,.22);
      add(box,0x6a8e97,10.36,.26,z,.22,.35,.60,0,.22);
    }
  } else {
    for (let i = 0; i < 3; i++) {
      const z = (i - 1) * 2.9;
      const x = 10.1 + i * 1.61;
      add(boat,i % 2 ? 0xf1d36d : 0xe36f55,x,-.16,z,.60,.59,.56);
      add(pole,0xf4eee2,x,.02,z,.08,.54,.08);
      add(boat,0xffe6a9,x,.31,z,.24,.21,.23);
    }
  }
}
