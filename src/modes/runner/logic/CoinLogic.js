import * as THREE from '../../../core/three.js';
import { RUNNER_CONFIG } from '../config/config.js';
import { checkPlayerObstacleCollision } from './CollisionLogic.js';
import { applyTrackOffset } from '../entities/TrackOffset.js';

const radius = 0.38;
const coinY = radius + 0.01;
const spawnZ = -38;
const coinHalfThickness = 0.051;
const coinGeometry = new THREE.CylinderGeometry(radius, radius, coinHalfThickness * 2, 20);
coinGeometry.rotateX(Math.PI / 2);
const rimGeometry = new THREE.TorusGeometry(radius * 0.8, 0.026, 5, 20);
const stampGeometry = new THREE.CircleGeometry(radius * 0.38, 4);
const gold = new THREE.MeshPhongMaterial({ color: 0xe3a333, shininess: 42 });
const highlight = new THREE.MeshPhongMaterial({ color: 0xffdd76, shininess: 55 });

export function createCoinLogic(scene) {
  const coins = [];
  const spareCoins = [];
  let remaining = 0;

  function createCoin() {
    const coin = new THREE.Group();
    coin.add(new THREE.Mesh(coinGeometry, gold));
    for (const side of [-1, 1]) {
      const rim = new THREE.Mesh(rimGeometry, highlight);
      rim.position.z = side * (coinHalfThickness + 0.002);
      const stamp = new THREE.Mesh(stampGeometry, highlight);
      stamp.position.z = side * (coinHalfThickness + 0.003);
      stamp.rotation.y = side < 0 ? Math.PI : 0;
      coin.add(rim, stamp);
    }
    for (const part of coin.children) {
      part.updateMatrix();
      part.matrixAutoUpdate = false;
    }
    return coin;
  }

  function recycle(coin) {
    scene.remove(coin);
    spareCoins.push(coin);
  }

  function spawnCoin(obstacles, groundHeightAt, heightAt, offsetAt) {
    const safeLanes = RUNNER_CONFIG.lanes.filter(x => obstacles.every(({ mesh, hz }) =>
      mesh.position.x !== x || Math.abs(mesh.position.z - spawnZ) > hz + 4
    ));
    if (!safeLanes.length) return;
    const x = safeLanes[Math.floor(Math.random() * safeLanes.length)];

    const coin = spareCoins.pop() ?? createCoin();
    coin.rotation.y = 0;
    coin.userData.height = coinY + groundHeightAt(spawnZ, x);
    coin.position.set(x, coin.userData.height + heightAt(spawnZ), spawnZ);
    applyTrackOffset(coin, offsetAt);
    scene.add(coin);
    coins.push(coin);
  }

  return {
    prepareMaterials(preview) {
      preview.add(new THREE.Mesh(coinGeometry, gold));
    },
    reset() {
      coins.forEach(recycle);
      coins.length = 0;
      remaining = 0;
    },

    update(dt, distance, playerBox, obstacles, groundHeightAt = () => 0,
      blocksSpawnBetween = () => false, heightAt = () => 0, offsetAt = () => 0) {
      let collected = 0;
      const coinHx = radius + 0.1;
      for (let index = coins.length - 1; index >= 0; index--) {
        const coin = coins[index];
        const previousZ = coin.position.z;
        coin.position.z += distance;
        coin.position.y = coin.userData.height + heightAt(coin.position.z);
        coin.rotation.y += dt * 4;
        applyTrackOffset(coin, offsetAt);
        const nearestZ = Math.max(previousZ, Math.min(0, coin.position.z));
        let pickedUp = false;
        if (Math.abs(nearestZ) < radius + playerBox.halfZ) {
          pickedUp =
            Math.abs(coin.position.x - playerBox.x) < coinHx + playerBox.halfW - 0.1 &&
            playerBox.minY < coin.userData.height + radius &&
            playerBox.maxY > coin.userData.height - radius;
        }
        if (pickedUp || coin.position.z > RUNNER_CONFIG.despawnZ) {
          recycle(coin);
          coins.splice(index, 1);
          if (pickedUp) collected++;
        }
      }

      remaining -= distance;
      if (remaining <= 0) {
        if (!blocksSpawnBetween(spawnZ - 0.5, spawnZ + 0.5)) spawnCoin(obstacles, groundHeightAt, heightAt, offsetAt);
        remaining = 17 + Math.random() * 19;
      }
      return collected;
    }
  };
}
