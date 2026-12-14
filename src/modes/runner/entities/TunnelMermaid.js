import * as THREE from '../../../core/three.js';
import { RUNNER_THEME } from '../theme/theme.js';
import { batch, tint } from './ArchGeometry.js';
import { bodyGeometry, facets } from './SceneryGeometry.js';

const sides = [-1, 1];
const oval = new THREE.SphereGeometry(1, 14, 10);
const characterMaterial = new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0x647265, shininess: 23 });
const finMaterial = new THREE.MeshPhongMaterial({
  vertexColors: true, side: THREE.DoubleSide, specular: 0x8dbbad, shininess: 35
});
const scales = new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0xb8eddb, shininess: 44 });
scales.customProgramCacheKey = () => 'mermaid-scales';
scales.onBeforeCompile = shader => {
  shader.vertexShader = 'varying vec3 mermaidTail;\n' + shader.vertexShader.replace(
    '#include <begin_vertex>', '#include <begin_vertex>\nmermaidTail = transformed;'
  );
  shader.fragmentShader = 'varying vec3 mermaidTail;\n' + shader.fragmentShader.replace('#include <color_fragment>', `
    #include <color_fragment>
    float row = mermaidTail.z * 15.0;
    float column = atan(mermaidTail.y, mermaidTail.x) * 2.54648;
    float rim = abs(fract(column + 0.5 * mod(floor(row), 2.0)) - 0.5);
    float scallop = fract(row) - 0.48 * rim * rim * 4.0;
    float ridge = smoothstep(0.61, 0.83, scallop);
    diffuseColor.rgb *= 0.88 + 0.14 * scallop + 0.33 * ridge;
  `);
};

function sculpt(build) {
  return new THREE.Mesh(facets(add =>
    build((color, ...dimensions) => add(oval, color, ...dimensions))), characterMaterial);
}

function createHair(colors, flow) {
  const material = new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0x647677, shininess: 31 });
  material.customProgramCacheKey = () => 'mermaid-hair';
  material.onBeforeCompile = shader => {
    shader.uniforms.mermaidFlow = flow;
    shader.vertexShader = 'uniform float mermaidFlow;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', `
      #include <begin_vertex>
      float weight = smoothstep(0.03, 1.22, transformed.z);
      float wave = mermaidFlow * 2.4 - transformed.z * 4.1 + transformed.x * 5.3;
      transformed.y += weight * 0.16 * sin(wave);
      transformed.x += weight * 0.14 * cos(wave - 0.55);
    `);
  };

  const paint = new THREE.Color(colors.hair);
  const positions = [], vertexColors = [], indices = [];
  const sections = 9, edges = 8;
  // Thick, tapered locks share a silhouette at the roots and separate in the current.
  for (let lock = -4; lock <= 4; lock++) {
    const start = positions.length / 3;
    const strandLength = 0.98 + (4 - Math.abs(lock)) * 0.094;
    for (let ring = 0; ring <= sections; ring++) {
      const t = ring / sections;
      const x = lock * (0.046 + t * 0.062) + 0.065 * Math.sin(t * 4.3 + lock) * t;
      const y = 0.206 - Math.abs(lock) * 0.025 + 0.12 * Math.sin(t * 2.9 + lock * 0.38) * t;
      const width = (0.062 + 0.015 * Math.sin(t * 4.5 + lock)) * (0.02 + (1 - t) ** 0.64);
      for (let side = 0; side < edges; side++) {
        const angle = side * Math.PI * 2 / edges;
        positions.push(x + Math.cos(angle) * width, y + Math.sin(angle) * width * 0.68, t * strandLength);
        const sheen = 0.68 + 0.44 * Math.max(0, Math.sin(angle)) + 0.13 * Math.cos(lock * 2.4);
        vertexColors.push(paint.r * sheen, paint.g * sheen, paint.b * sheen);
        if (ring === sections) continue;
        const a = start + ring * edges + side;
        const b = start + ring * edges + (side + 1) % edges;
        indices.push(a, b, a + edges, b, b + edges, a + edges);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(vertexColors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  geometry.boundingSphere.radius += 0.22;
  const hair = new THREE.Mesh(geometry, material);
  hair.name = 'Flowing hair';
  return hair;
}

function createTailFin(colors) {
  const flukes = batch();
  // Radial folds grow out of the ankle and end in a scalloped pearl edge.
  const root = tint(colors.tail, .76), pearl = tint(0xffedc4, .94);
  for (const side of sides) {
    const point = (t,u) => {
      const fold = Math.cos(10*Math.PI*u);
      const span = t*(1+.035*fold);
      return [
        side*(.035*(1-t)+span*(.96*u+.11*Math.sin(Math.PI*u))),
        .14*Math.sin(Math.PI*t)+span*(.065*fold-.12+.19*u),
        -.055+span*(.43+.4*u-.09*Math.sin(Math.PI*u))
      ];
    };
    for(let i=0;i<30;i++) {
      const u=i/30, v=(i+1)/30;
      const shade=.88+.16*Math.cos(10*Math.PI*(u+v)/2);
      const silk=tint(colors.fin,shade);
      const middle=tint(colors.tail,shade).lerp(silk,.55);
      const layers=[[0,root],[.44,middle],[.91,silk],[1,pearl]];
      for(let j=1;j<layers.length;j++) {
        const [a,base]=layers[j-1], [b,tip]=layers[j];
        if (j === 1) flukes.triangle(point(a,u),point(b,v),point(b,u),base,tip,tip);
        else flukes.quad(point(a,u),point(a,v),point(b,v),point(b,u),base,tip);
      }
    }
  }
  const mesh = flukes.mesh();
  mesh.material.dispose();
  const flutter = { value: 0 };
  mesh.material = finMaterial.clone();
  mesh.material.customProgramCacheKey = () => 'mermaid-fluke';
  mesh.material.onBeforeCompile = shader => {
    shader.uniforms.flutter = flutter;
    shader.vertexShader = 'uniform float flutter;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', `
        #include <begin_vertex>
        transformed.y += .14*smoothstep(0.,.78,position.z)*sin(flutter-3.*position.z);
      `);
  };
  mesh.userData.flutter = flutter;
  mesh.name = 'Tail fin';
  return mesh;
}

export function createTunnelMermaid(radius, section) {
  const variation = section < 4 ? 0 : 1;
  const colors = RUNNER_THEME.tunnel.mermaids[variation];
  const skin = colors.skin, pearl = variation ? 0xf0c7a6 : 0xe9dfbd;
  const group = new THREE.Group();
  group.name = 'Mermaid';
  group.scale.setScalar(variation ? 1.42 : 1.38);

  group.add(sculpt(add => {
    add(skin, 0, 0.062, -0.34, 0.265, 0.151, 0.43);
    add(skin, 0, 0.15, -0.69, 0.127, 0.124, 0.22, -0.32);
    add(colors.clothes, 0, 0.025, -0.36, 0.266, 0.163, 0.29);
    for (const side of sides) {
      add(colors.fin, side * 0.118, 0.155, -0.47, 0.116, 0.029, 0.18, -0.16, side * 0.16);
      add(pearl, side * 0.13, 0.157, -0.58, 0.033, 0.032, 0.034);
      add(colors.tail, side * 0.12, -0.012, -0.035, 0.144, 0.137, 0.17, 0, side * 0.18);
    }
    add(pearl, 0, 0.142, -0.073, 0.067, 0.023, 0.063);
  }));

  const head = new THREE.Group();
  head.position.set(0, 0.184, -0.83);
  head.add(sculpt(add => {
    add(skin, 0, 0.052, -0.035, 0.194, 0.216, 0.20, -0.22);
    add(skin, 0, -0.046, -0.128, 0.139, 0.119, 0.114);
    add(skin, 0, 0.016, -0.226, 0.040, 0.047, 0.048, 0.25);
    add(variation ? 0x66383d : 0x985456, 0, -0.056, -0.226, 0.061, 0.016, 0.016);
    add(colors.hair, 0, 0.169, 0.014, 0.205, 0.127, 0.219, -0.12, 0, 0.19);
    for (const side of sides) {
      add(skin, side * 0.184, 0.037, -0.008, 0.035, 0.049, 0.038);
      add(0xffebd0, side * 0.093, 0.065, -0.202, 0.047, 0.022, 0.019, 0, side * -0.38);
      add(0x173843, side * 0.099, 0.065, -0.217, 0.021, 0.023, 0.014);
      add(0xfff8d7, side * 0.094, 0.074, -0.229, 0.007, 0.008, 0.005);
      add(colors.hair, side * 0.096, 0.103, -0.205, 0.052, 0.011, 0.014, 0, side * -0.37, side * -0.13);
      add(pearl, side * 0.195, -0.006, -0.024, 0.026, 0.028, 0.025);
      add(colors.fin, side * 0.181, 0.132, -0.094, 0.038, 0.056, 0.064, -0.36, 0, side * 0.51);
    }
    // A small coral flower sits above the ear beside the flowing locks.
    const ear = variation ? 1 : -1;
    for (let petal=0;petal<5;petal++) {
      const angle=petal*Math.PI*.4;
      add(colors.clothes, ear*.20, .158+.048*Math.cos(angle), -.087+.048*Math.sin(angle),
        .024,.052,.03,angle);
    }
    add(pearl,ear*.225,.158,-.087,.026,.032,.032);
    for (let jewel = -2; jewel <= 2; jewel++) {
      add(pearl, jewel * 0.051, 0.184 + (2 - Math.abs(jewel)) * 0.013, -0.145 + jewel * jewel * 0.006,
        0.017, 0.019, 0.016);
    }
  }));
  const flow = { value: 0 };
  head.add(createHair(colors, flow));
  group.add(head);

  const arms = sides.map(side => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.212, 0.063, -0.50);
    shoulder.add(sculpt(add => {
      add(skin, side * 0.045, 0, -0.143, 0.074, 0.069, 0.194, 0.07, side * -0.27);
      add(colors.clothes, side * 0.012, 0.036, -0.02, 0.079, 0.069, 0.101);
    }));
    const elbow = sculpt(add => {
      add(skin, side * 0.018, 0, -0.132, 0.055, 0.047, 0.151, 0.07, side * -0.10);
      add(pearl, side * 0.036, 0.006, -0.236, 0.058, 0.049, 0.028);
      add(skin, side * 0.041, 0.015, -0.299, 0.052, 0.028, 0.087);
    });
    elbow.position.set(side * 0.092, -0.018, -0.263);
    shoulder.add(elbow);
    group.add(shoulder);
    return { shoulder, elbow };
  });

  const tail = new THREE.Mesh(bodyGeometry([[-0.13, 0.224, 0.129], [0.01, 0.257, 0.149],
    [0.28, 0.226, 0.145], [0.51, 0.171, 0.118], [0.72, 0.128, 0.087]],
  colors.tail, colors.fin), scales);
  tail.name = 'Scaly tail';
  const joint = new THREE.Mesh(bodyGeometry([[-0.09, 0.142, 0.102], [0.14, 0.12, 0.088],
    [0.38, 0.088, 0.066], [0.57, 0.054, 0.046], [0.64, 0.046, 0.034]],
  colors.tail, colors.fin), scales);
  joint.position.z = 0.645;
  const fluke = createTailFin(colors);
  fluke.position.z = 0.57;
  joint.add(fluke);
  tail.add(joint);
  group.add(tail);

  return {
    group,
    update(time) {
      const side = variation ? -1 : 1;
      const orbit = time * 0.54 + section * 0.66 + .78;
      const beat = time * 4.10 + section;
      const glide = Math.sin(2 * orbit + 0.43);
      group.position.set(side * (radius + 4.9 + 2.68 * Math.cos(orbit)),
        2.73 + 0.64 * glide, 4.84 * Math.sin(orbit));
      group.rotation.set(
        Math.atan2(1.28 * Math.cos(2 * orbit + 0.43), Math.hypot(2.68 * Math.sin(orbit), 4.84 * Math.cos(orbit))),
        Math.atan2(side * 2.68 * Math.sin(orbit), -4.84 * Math.cos(orbit)),
        side * (0.15 * Math.sin(orbit) + 0.07 * Math.sin(beat - 0.4)), 'YXZ'
      );
      tail.rotation.x = 0.28 * Math.sin(beat);
      joint.rotation.x = 0.37 * Math.sin(beat - 0.88);
      fluke.rotation.x = 0.34 * Math.sin(beat - 1.67);
      fluke.userData.flutter.value = beat - 1.67;
      fluke.rotation.z = 0.085 * Math.sin(beat - 0.53);
      head.rotation.set(0.045 * Math.cos(beat), side * 0.18 * Math.sin(orbit - 0.28), 0.06 * glide);
      flow.value = time + section;
      arms.forEach(({ shoulder, elbow }, index) => {
        const stroke = beat * 0.46 + index * 1.37;
        shoulder.rotation.x = 0.29 * Math.sin(stroke);
        shoulder.rotation.y = sides[index] * (0.24 + 0.19 * Math.cos(stroke));
        elbow.rotation.x = 0.18 + 0.23 * Math.sin(stroke - 0.46);
      });
    }
  };
}
