import * as THREE from '../../../core/three.js';
import { RUNNER_THEME } from '../theme/theme.js';
import { createRuinedImpact } from './RuinedImpact.js';
import { createBeachSky } from './BeachSky.js';

// Colours are painted into the geometry, including the distant atmospheric haze.
function layer() {
  const positions = [], colors = [];
  function triangle(a, b, c, ca, cb = ca, cc = ca) {
    positions.push(...a, ...b, ...c);
    for (const color of [ca, cb, cc]) colors.push(color.r, color.g, color.b);
  }
  function quad(a, b, c, d, lower, upper = lower) {
    triangle(a, b, c, lower, lower, upper);
    triangle(a, c, d, lower, upper, upper);
  }
  function mesh() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    return new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
      vertexColors: true, fog: false, side: THREE.DoubleSide, toneMapped: false
    }));
  }
  return { triangle, quad, mesh };
}

const paint = hex => new THREE.Color(hex);

// Shared paint stops from the horizon to the zenith, then the two cloud facets.
const palettes = {
  sunny: {
    sky: [0xffefbf, 0xa0f2e7, 0x24b7da, 0x237eca],
    glow: [0xffeda0, 0xfffddc], clouds: [0xf6faff, 0xabdbf6]
  },
  snow: {
    sky: [0xffedd7, 0xf2f5fc, 0x89b8de, 0x677eb9],
    glow: [0xffe6dc, 0xfffaf0], clouds: [0xfffaff, 0xd1e4f7]
  },
  overcast: {
    sky: [0xf4debb, 0xc2d6d7, 0x647e99, 0x414967],
    glow: [0xe8dbc4, 0xdad7ce], clouds: [0xb2c5d0, 0x7d93aa]
  },
  night: {
    sky: [0x488ba2, 0x236392, 0x10255c, 0x110e36],
    glow: [0x408ed0, 0x9feafa], clouds: [0x4775a9, 0x24457e]
  },
  ruins: RUNNER_THEME.ruins.horizon
};

const moon = new THREE.Vector3(.17, .417, -1).normalize();

function cloudNoise(x, y) {
  const hash = (a, b) => {
    const seed = Math.imul(a, 1597334677) ^ Math.imul(b, 3812015801);
    return (Math.imul(seed ^ (seed >>> 16), 73244475) >>> 0) / 4294967296;
  };
  const ix = Math.floor(x), iy = Math.floor(y);
  const u = THREE.MathUtils.smoothstep(x - ix, 0, 1);
  const v = THREE.MathUtils.smoothstep(y - iy, 0, 1);
  return THREE.MathUtils.lerp(
    THREE.MathUtils.lerp(hash(ix, iy), hash(ix + 1, iy), u),
    THREE.MathUtils.lerp(hash(ix, iy + 1), hash(ix + 1, iy + 1), u), v
  );
}

function skyDome(style) {
  const palette = palettes[style];
  const [base, horizon, high, zenith] = palette.sky.map(paint);
  const [halo, core] = palette.glow.map(paint);
  const smoke = palette.smoke?.map(paint);
  const geometry = new THREE.SphereGeometry(160, smoke ? 144 : 96, smoke ? 96 : 64);
  const position = geometry.attributes.position;
  const colors = [];
  const direction = new THREE.Vector3();
  const sun = style === 'night' ? moon : new THREE.Vector3(-.69, smoke ? .26 : .53, -1).normalize();
  const cloud = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    direction.fromBufferAttribute(position, i).normalize();
    const h = Math.max(0, direction.y);
    const color = base.clone().lerp(horizon, Math.min(1, h * 5))
      .lerp(high, Math.min(1, h * 1.65))
      .lerp(zenith, h ** 3);
    const glow = Math.max(0, sun.dot(direction));
    if (smoke) {
      const x = direction.x * 7.7 + direction.z * 2.8;
      const y = direction.y * 11.6 + direction.x * 1.9;
      const fold = cloudNoise(x * 0.71 - 2, y * 0.66 + 5.2);
      const grain = 0.58 * cloudNoise(x + fold * 1.6, y - fold * 1.85)
        + 0.28 * cloudNoise(x * 2.7 + 4.5, y * 2.1)
        + 0.14 * cloudNoise(x * 5.45 - 2.7, y * 4.9);
      const thickness = THREE.MathUtils.smoothstep(grain + h * 0.21, 0.25, 0.78);
      cloud.copy(smoke[0]).lerp(smoke[1], 0.18 + grain * 0.54).lerp(halo, glow ** 16 * 0.30);
      color.lerp(halo, glow ** 24 * 0.45).lerp(cloud, 0.23 + thickness * 0.70);
      color.lerp(core, THREE.MathUtils.smoothstep(glow, 0.99946, 0.99986) * (1 - 0.71 * thickness));
    } else {
      const spread = style === 'night' ? 110 : 16;
      color.lerp(halo, glow ** spread * .72).lerp(core, glow ** (spread * 8));
    }
    colors.push(color.r, color.g, color.b);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const dome = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
    side: THREE.BackSide, vertexColors: true, depthWrite: false, fog: false
  }));
  dome.renderOrder = -100;
  return dome;
}

function nightLights() {
  const { triangle, quad, mesh } = layer();
  const ivory = paint(0xfffbdc), ice = paint(0xc0eaff);
  // A tilted crescent cut from two arcs sharing their tips.
  const arc = (angle, width) => {
    const x = width * Math.cos(angle), y = 6 * Math.sin(angle);
    return [moon.x*110 + x + .36*y, moon.y*110 + y - .36*x, moon.z*110];
  };
  for (let i = 0; i < 36; i++) {
    const a = i*Math.PI/36 - Math.PI/2, b = a + Math.PI/36;
    quad(arc(a,-6), arc(a,-1.7), arc(b,-1.7), arc(b,-6), ivory);
  }
  // Deterministic stars stay in place when the player leaves the tunnel.
  for (let i = 1; i <= 230; i++) {
    const x = 138 * Math.sin(i*37.31), y = 22 + 67 * ((i*.618034)%1);
    if (Math.hypot(x - moon.x*110, y - moon.y*110) < 9) continue;
    const r = i%9 === 0 ? .87 : .18 + .19*(i%3);
    const color = i%3 ? ice : ivory;
    triangle([x-r,y,-108], [x+r,y,-108], [x,y+r*.42,-108], color);
    triangle([x-r*.36,y,-108], [x+r*.36,y,-108], [x,y+r*1.6,-108], color);
    triangle([x-r*.36,y,-108], [x+r*.36,y,-108], [x,y-r,-108], color);
  }
  const lights = mesh();
  lights.material.depthWrite = false;
  lights.renderOrder = -95;
  return lights;
}

function clouds(style) {
  const { triangle, mesh } = layer();
  // Tapered tails and split light/shade planes echo the painted clouds at home.
  const shapes = [[-105,47,1.3],[-38,53,.81],[52,64,1.6],
    [28,44,.53],[117,38,1.1],[-5,106,1.4],[165,81,2],[-190,87,1.8]];
  if (style === 'overcast') {
    shapes.push([-72,67,2.7], [14,85,2.55], [114,60,2.5], [-14,45,1.1], [-165,51,2]);
  } else if (style === 'snow') {
    shapes.push([-68,67,1.6], [89,48,1.3], [8,87,1.85]);
  }
  for (const [x, y, size] of shapes) {
    const scale = style === 'overcast' ? size * 1.26 : size;
    const stretch = style === 'sunny' ? 1 : .82 + .34 * Math.sin(x);
    const point = (u, v) => [x + u * scale, y + (v * stretch + .105 * u) * scale, -171];
    const center = point(0, 1);
    const edge = [[-24,0],[-13,1],[-10,2.7],[-8,2.9],[-6,2],[-5,5],
      [-2,7.6],[1,8.2],[4,7],[6,4],[8,4.7],[11,4],[13,2],[24,1],
      [7,-.6],[11,-1.7],[-4,-.9],[-1,0]];
    const warm = style === 'sunny' && x < 0;
    const white = paint(warm ? 0xfff9df : palettes[style].clouds[0]);
    const blue = paint(warm ? 0xcbe8e0 : palettes[style].clouds[1]);
    if (style === 'overcast' && size > 2) {
      white.multiplyScalar(.82);
      blue.multiplyScalar(.78);
    }
    edge.forEach((p, i) => {
      const color = i < 7 || i === 9 ? white : blue;
      triangle(center, point(...p), point(...edge[(i+1)%edge.length]), color);
    });
  }
  const bank = mesh();
  bank.scale.setScalar(.55);
  bank.material.depthWrite = false;
  bank.renderOrder = -90;
  return bank;
}

function citadel() {
  const { triangle, quad, mesh } = layer();
  // At this distance only the skyline and the atmospheric gradient read.
  const stone = paint(0x51b7ba);
  function tower(x, z, radius, height, peak) {
    const ring = (i, y, r) => {
      const a = i * Math.PI / 4;
      return [x + Math.sin(a)*r, y, z + Math.cos(a)*r];
    };
    for (let i = 0; i < 8; i++) {
      quad(ring(i,10,radius), ring(i+1,10,radius),
        ring(i+1,height,radius), ring(i,height,radius), stone);
      triangle(ring(i,height,radius*1.15), ring(i+1,height,radius*1.15), [x,peak,z], stone);
    }
  }
  tower(-1,-3,3.6,50,63);
  tower(5,-2,1.9,47,57);
  tower(-6,0,1.55,43,51);
  tower(8,1,1.25,41,49);
  tower(1,3,3,42,49);
  tower(-10,3,1.25,38,44);
  tower(11,4,1.4,37,43);
  tower(-4,5,1.6,37,45);
  return mesh();
}

function ridge(seed, base, crest, tint) {
  const { triangle, quad, mesh } = layer();
  function random() {
    seed = seed * 16807 % 2147483647;
    return seed / 2147483647;
  }
  const fog = paint(0x91d5cd);
  const height = x => base + crest*Math.exp(-x*x/380)
    + 6*Math.sin(x*.071) + 3*Math.sin(x*.16) + Math.min(17,Math.abs(x)*.21);
  let y = height(-320);
  for (let x = -320; x < 320; x += 4) {
    const next = height(x+4) + random()*2;
    const top = paint(tint).lerp(fog, random()*.23);
    quad([x,-12,0],[x+4,-12,0],[x+4,next,0],[x,y,0],fog,top);
    const r = 2 + random()*3;
    const center = [x,y-2,1];
    const edge = Array.from({length:11}, (_,i) => {
      const a = i*Math.PI*2/11;
      return [x+Math.cos(a)*r,y-2+Math.sin(a)*r*(.8+random()*.46),.2];
    });
    edge.forEach((p,i) => {
      const light = Math.max(0,(p[1]-y+2+x-p[0])/r);
      const shade = top.clone().lerp(paint(0xddeca0),light*.19);
      triangle(center,p,edge[(i+1)%11],top,shade,shade);
    });
    y = next;
  }
  return mesh();
}

function citySkyline() {
  const { quad, mesh } = layer();
  const fog = paint(RUNNER_THEME.ruins.fog.color);
  const walls = paint(palettes.ruins.skyline);
  const shadow = paint(palettes.ruins.smoke[0]);
  for (let row = 0; row < 2; row++) {
    for (let index = -27; index <= 27; index++) {
      const width = 4.6 + cloudNoise(index + row * 4, 9.5) * 4.8;
      const x = index * 6.8 + row * 3.1;
      const z = -117 + row * 13 + cloudNoise(index, row) * 4;
      const height = 8.5 + cloudNoise(index * 0.38, row * 3.75) * (row ? 20 : 32);
      const color = walls.clone().lerp(fog, row ? 0.18 : 0.44);
      const top = i => height - cloudNoise(index + i * 0.75, row * 6 + 4.2) * 5.5;
      for (let bay = 0; bay < 4; bay++) {
        const a = x + width * bay / 4, b = a + width / 4;
        quad([a, -9, z], [b, -9, z], [b, top(bay + 1), z], [a, top(bay), z], fog, color);
      }
      quad([x + width, -9, z], [x + width + 2.2, -9, z - 2.5],
        [x + width + 2.2, top(4) - 1.1, z - 2.5], [x + width, top(4), z], fog, color.clone().lerp(shadow, 0.33));
      for (let y = 5; y < height - 4.8; y += 3.2) {
        for (let bay = 1; bay <= 3; bay++) {
          const a = x + bay * width / 4 - 0.33;
          if (cloudNoise(a, y) < 0.36) continue;
          quad([a, y, z + 0.06], [a + 0.78, y, z + 0.06],
            [a + 0.78, y + 1.35, z + 0.06], [a, y + 1.35, z + 0.06], color.clone().lerp(shadow, 0.54));
        }
      }
    }
  }
  const skyline = mesh();
  skyline.name = 'Ruined city skyline';
  skyline.geometry.translate(0, 0, 112);
  skyline.position.z = -112;
  skyline.material.transparent = true;
  skyline.material.depthWrite = false;
  return skyline;
}

export function createValleySky(scene, onMissileImpact) {
  const valley = new THREE.Group();
  const skies = new Map();
  let beachSky;
  let impact;
  let skyline;
  const castle = citadel();
  castle.position.set(0, 4, -146);
  const hill = ridge(47, 17, 18, 0x54babb);
  hill.position.z = -137;
  const woods = ridge(89, 11, 6, 0x50afa3);
  woods.position.z = -114;
  const landscape = new THREE.Group();
  landscape.position.set(0, -3.25, -5.9);
  landscape.add(castle, hill, woods);
  valley.add(landscape);
  valley.visible = false;
  scene.add(valley);

  // Repaint from the original palette on weather changes only.
  const surfaces = landscape.children.map(mesh => {
    const { color, position } = mesh.geometry.attributes;
    return { mesh, color, position, source: color.array.slice() };
  });
  return {
    restartImpact() { impact?.restart(); },
    setForestHaze(amount) {
      if (!skyline) return;
      skyline.material.opacity = 1 - amount;
      skyline.visible = skyline.material.opacity > 0.02;
    },
    setWeather(weather) {
      valley.visible = Boolean(weather);
      if (!weather) {
        impact?.setActive(false);
        return;
      }
      const style = weather.sky;
      landscape.visible = style !== 'beach';
      if (!skies.has(style)) {
        const sky = new THREE.Group();
        if (style === 'beach') {
          beachSky = createBeachSky();
          sky.add(beachSky.mesh);
        } else {
          sky.add(skyDome(style));
          if (style !== 'ruins') sky.add(clouds(style));
          if (style === 'night') sky.add(nightLights());
        }
        skies.set(style, sky);
        valley.add(sky);
      }
      for (const [name, sky] of skies) sky.visible = name === style;
      const fog = paint(weather.fog.color);
      const ruins = style === 'ruins' ? palettes.ruins : null;
      if (ruins && !impact) {
        impact = createRuinedImpact(onMissileImpact);
        skyline = citySkyline();
        landscape.add(skyline);
        valley.add(impact.group);
      }
      impact?.setActive(Boolean(ruins));
      if (skyline) skyline.visible = Boolean(ruins);
      castle.visible = !ruins;
      woods.visible = !ruins;
      const tint = paint(ruins?.hills ?? (weather.night ? 0x5796d7 : weather.snow ? 0xf2faff : 0xb8c3ce));
      const c = new THREE.Color();
      for (const { mesh, color, position, source } of surfaces) {
        color.array.set(source);
        if (mesh === castle) {
          const silhouette = paint(weather.night ? 0x183260 : weather.snow ? 0x829ebb
            : weather.canRain ? 0x536879 : 0x43acb5);
          for (let i = 0; i < color.count; i++) {
            const haze = THREE.MathUtils.smoothstep(position.getY(i), 22, 60);
            c.copy(fog).lerp(silhouette, .08 + .76 * haze);
            color.setXYZ(i, c.r, c.g, c.b);
          }
        } else if (style !== 'sunny') {
          const shade = weather.night ? .64 : weather.snow ? 1.18 : .92;
          for (let i = 0; i < color.count; i++) {
            c.fromArray(source, i * 3);
            const light = c.r * .3 + c.g * .55 + c.b * .15;
            const altitude = Math.max(0, Math.min(1, position.getY(i) / 55));
            c.copy(tint).multiplyScalar(light * shade).lerp(fog, .64 - altitude * .53);
            color.setXYZ(i, c.r, c.g, c.b);
          }
        }
        color.needsUpdate = true;
      }
    },
    update(camera, heading, dt = 0) {
      if (!valley.visible) return;
      // TrackElevation subtracts the local tangent from the road. Apply that
      // same change of frame to distant landmarks, independent of camera yaw.
      valley.rotation.y = heading;
      valley.position.copy(camera.position);
      if (skies.get('beach')?.visible) beachSky.update(dt);
      impact?.update(dt);
    }
  };
}
