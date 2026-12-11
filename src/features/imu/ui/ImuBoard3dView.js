/* --------------------------------------------------
   Fichier : src/features/imu/ui/ImuBoard3dView.js
   Rôle    : Visualisation 3D Three.js de l'Arduino Nano 33 BLE Sense Rev2
             - Repère local : +X droite, +Y haut (composants), -Z arrière (USB)
             - Grille et caméra fixes, axes X/Y/Z solidaires de la carte
             - Rendu à la demande, redimensionnement et nettoyage WebGL propres
   -------------------------------------------------- */

import * as THREE from '../../../core/three.js';

/**
 * Convertit le quaternion Madgwick (w, x, y, z) du repère IMU vers Three.js.
 * Correspondance IMU -> Three.js : X -> +Z, Y -> -/+X, Z -> +Y.
 * Le signe de Y IMU est inversé pour rendre cohérents les mouvements montants et descendants de l’USB.
 */
export function mapImuQuaternionToThree(q) {
  if (!q) {
    return { x: 0, y: 0, z: 0, w: 1 };
  }

  const w = Number.isFinite(q.w) ? q.w : 1;
  const x = Number.isFinite(q.x) ? q.x : 0;
  const y = Number.isFinite(q.y) ? q.y : 0;
  const z = Number.isFinite(q.z) ? q.z : 0;
  const norm = Math.hypot(w, x, y, z) || 1;

  return {
    x: -y / norm,
    y: z / norm,
    z: x / norm,
    w: w / norm
  };
}

function createNanoBoardMesh() {
  const boardGroup = new THREE.Group();

  // Dimensions proportionnelles à la Nano 33 BLE Sense Rev2 (45 mm x 18 mm)
  const boardLength = 3.2;  // Axe Z (-Z = USB, +Z = opposé)
  const boardWidth = 1.28;  // Axe X (-X = gauche A0..A7, +X = droite D0..D13)
  const boardThick = 0.10;  // Axe Y (+Y = dessus composants, -Y = dessous)

  // Matériaux partagés (nettoyés dans dispose())
  const pcbTopMat = new THREE.MeshStandardMaterial({ color: 0x0f5c6e, roughness: 0.55, metalness: 0.1 });
  const pcbBottomMat = new THREE.MeshStandardMaterial({ color: 0x08303b, roughness: 0.7, metalness: 0.05 });
  const pcbEdgeMat = new THREE.MeshStandardMaterial({ color: 0x184e59, roughness: 0.6 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0xcfd6dc, roughness: 0.28, metalness: 0.85 });
  const darkCavityMat = new THREE.MeshStandardMaterial({ color: 0x161a20, roughness: 0.8 });
  const chipMat = new THREE.MeshStandardMaterial({ color: 0x1b2028, roughness: 0.45, metalness: 0.15 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.3, metalness: 0.85 });
  const headerPlasticMat = new THREE.MeshStandardMaterial({ color: 0x141619, roughness: 0.75 });
  const buttonMat = new THREE.MeshStandardMaterial({ color: 0xe6e9ec, roughness: 0.4 });
  const ledMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 0.6 });

  // 1. PCB principal (matériaux distincts dessus +Y et dessous -Y)
  // BoxGeometry face order: +X, -X, +Y (top), -Y (bottom), +Z, -Z
  const pcbGeo = new THREE.BoxGeometry(boardWidth, boardThick, boardLength);
  const pcbMesh = new THREE.Mesh(pcbGeo, [
    pcbEdgeMat, pcbEdgeMat, pcbTopMat, pcbBottomMat, pcbEdgeMat, pcbEdgeMat
  ]);
  boardGroup.add(pcbMesh);

  // 2. Connecteur Micro-USB à l'extrémité arrière (-Z)
  const usbShell = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.20, 0.40), metalMat);
  usbShell.position.set(0, boardThick / 2 + 0.10, -boardLength / 2 - 0.06);
  boardGroup.add(usbShell);

  const usbCavity = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.11, 0.04), darkCavityMat);
  usbCavity.position.set(0, boardThick / 2 + 0.10, -boardLength / 2 - 0.25);
  boardGroup.add(usbCavity);

  // 3. Module Bluetooth NINA-B306 (capot métallique + zone antenne PCB)
  const ninaShield = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.16, 0.72), metalMat);
  ninaShield.position.set(0, boardThick / 2 + 0.08, 0.92);
  boardGroup.add(ninaShield);

  const ninaAntenna = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.04, 0.28), darkCavityMat);
  ninaAntenna.position.set(0, boardThick / 2 + 0.02, 1.38);
  boardGroup.add(ninaAntenna);

  // 4. Capteurs centraux (BMI270 + BMM150) & microcontrôleur/composants
  const bmiChip = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.07, 0.24), chipMat);
  bmiChip.position.set(-0.18, boardThick / 2 + 0.035, 0.05);
  boardGroup.add(bmiChip);

  const bmmChip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.18), chipMat);
  bmmChip.position.set(0.20, boardThick / 2 + 0.03, -0.10);
  boardGroup.add(bmmChip);

  // 5. Bouton Reset & LED d'état (repères visuels asymétriques)
  const resetBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.08, 16), buttonMat);
  resetBtn.position.set(0, boardThick / 2 + 0.04, -0.68);
  boardGroup.add(resetBtn);

  const powerLed = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.04, 0.06), ledMat);
  powerLed.position.set(0.36, boardThick / 2 + 0.02, -1.18);
  boardGroup.add(powerLed);

  // 6. Deux rangées de 15 broches (gauche -X, droite +X) + soudures visibles dessous
  const pinCount = 15;
  const pinSpacing = 0.18;
  const pinStartZ = -((pinCount - 1) * pinSpacing) / 2;
  const headerGeo = new THREE.BoxGeometry(0.14, 0.14, pinCount * pinSpacing + 0.06);
  const pinGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.36, 8);
  const padGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.02, 10);

  [-boardWidth / 2 + 0.11, boardWidth / 2 - 0.11].forEach((xPos) => {
    const header = new THREE.Mesh(headerGeo, headerPlasticMat);
    header.position.set(xPos, -boardThick / 2 - 0.07, 0);
    boardGroup.add(header);

    for (let i = 0; i < pinCount; i += 1) {
      const zPos = pinStartZ + i * pinSpacing;
      const pin = new THREE.Mesh(pinGeo, goldMat);
      pin.position.set(xPos, -boardThick / 2 - 0.18, zPos);
      boardGroup.add(pin);

      const topPad = new THREE.Mesh(padGeo, goldMat);
      topPad.position.set(xPos, boardThick / 2 + 0.01, zPos);
      boardGroup.add(topPad);
    }
  });

  // 7. Axes physiques de la carte solidaires du modèle
  // X (rouge) = opposé à l'USB (+Z), Y (vert) = droite (+X), Z (bleu) = face composants (+Y)
  const axisOrigin = new THREE.Vector3(0, boardThick / 2 + 0.04, 0);
  const axisX = new THREE.ArrowHelper(new THREE.Vector3(0, 0, 1), axisOrigin, 1.05, 0xcf3f2b, 0.18, 0.10);
  const axisY = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), axisOrigin, 1.35, 0x0e9d80, 0.18, 0.10);
  const axisZ = new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), axisOrigin, 0.95, 0x2742c8, 0.18, 0.10);
  boardGroup.add(axisX, axisY, axisZ);

  return boardGroup;
}

export function createImuBoard3dView(canvas) {
  if (!canvas) {
    return {
      setQuaternion() {},
      reset() {},
      resize() {},
      dispose() {}
    };
  }

  let renderer = null;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  } catch {
    renderer = null;
  }

  if (!renderer) {
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#2f261c';
      ctx.font = '13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('WebGL indisponible (vue 3D neutre)', canvas.width / 2, canvas.height / 2);
    }
    return {
      setQuaternion() {},
      reset() {},
      resize() {},
      dispose() {}
    };
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

  const scene = new THREE.Scene();

  // Caméra fixe en vue frontale 3/4 légèrement plongeante (USB au premier plan, face composants visible)
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 50);
  camera.position.set(0, 2.3, -3.6);
  camera.lookAt(0, 0, 0);

  // Éclairage fixe
  const ambientLight = new THREE.AmbientLight(0xffffff, 0.72);
  const keyLight = new THREE.DirectionalLight(0xffffff, 0.85);
  keyLight.position.set(3, 5, 4);
  const fillLight = new THREE.DirectionalLight(0xdbeafe, 0.35);
  fillLight.position.set(-3, -2, -3);
  scene.add(ambientLight, keyLight, fillLight);

  // Grille horizontale fixe sous la carte (référence de lecture)
  const grid = new THREE.GridHelper(5.5, 11, 0x6b5b4b, 0xb8a898);
  grid.position.y = -1.05;
  scene.add(grid);

  // Modèle Nano 33 BLE Sense Rev2
  const boardGroup = createNanoBoardMesh();
  scene.add(boardGroup);

  function render() {
    renderer.render(scene, camera);
  }

  function resize() {
    const width = canvas.clientWidth || canvas.width || 280;
    const height = canvas.clientHeight || canvas.height || 200;
    if (width <= 0 || height <= 0) {
      return;
    }
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    render();
  }

  function setQuaternion(imuQuat) {
    const q3d = mapImuQuaternionToThree(imuQuat);
    boardGroup.quaternion.set(q3d.x, q3d.y, q3d.z, q3d.w);
    render();
  }

  function reset() {
    boardGroup.quaternion.set(0, 0, 0, 1);
    render();
  }

  let resizeObserver = null;
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => resize());
    resizeObserver.observe(canvas);
  }

  resize();

  function dispose() {
    if (resizeObserver) {
      resizeObserver.disconnect();
      resizeObserver = null;
    }
    scene.traverse((obj) => {
      if (obj.geometry) {
        obj.geometry.dispose();
      }
      if (obj.material) {
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
    renderer.dispose();
  }

  return {
    setQuaternion,
    reset,
    resize,
    dispose
  };
}
