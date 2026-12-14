import test from 'node:test';
import assert from 'node:assert/strict';
import { wolfPass, wolfLeap, crossingBlocked, crossingProgress, crossingZ, crossingRadius } from '../src/modes/runner/logic/Wildlife.js';
import { RUNNER_CONFIG } from '../src/modes/runner/config/config.js';

test('Crossings exclude obstacle rows and long decks across the track wrap', () => {
  const length = RUNNER_CONFIG.segmentLength * RUNNER_CONFIG.segmentCount;
  const crossings = [{position:{z:8}}];
  for (const lap of [-1,0,1]) {
    const center = 8 + crossingZ + lap*length;
    assert.ok(crossingBlocked(crossings,length,center-6,center+6));
    assert.ok(crossingBlocked(crossings,length,center-24,center-crossingRadius+.01));
    assert.ok(!crossingBlocked(crossings,length,center+crossingRadius+.01,center+8));
  }
});

test('Animals wait at both edges and cross continuously at varying frame rates', () => {
  assert.equal(crossingProgress(-1),0);
  assert.equal(crossingProgress(2),1);
  assert.equal(crossingProgress(.5),.5);
  for (const fps of [20,30,60,120]) {
    let last = 0;
    for (let i=0;i<=fps;i++) {
      const now = crossingProgress(i/fps);
      assert.ok(now>=last && now-last<1.12/fps);
      last=now;
    }
  }
});

test('Wolf runs alongside, changing sides only behind the camera', () => {
  for (const start of [0,13]) {
    const {side,z} = wolfPass(start);
    assert.ok(z>6);
    for(let i=1;i<540;i++) {
      const current = wolfPass(start+i/60);
      assert.equal(current.side,side);
      assert.ok(Math.abs(current.z-wolfPass(start+(i-1)/60).z)<.11);
      if(i>=180 && i<=360) assert.ok(current.z<0 && current.z>-3);
    }
    assert.ok(wolfPass(start+8.99).z>6);
    assert.equal(wolfPass(start+9),null);
    assert.equal(wolfPass(start+13).side,-side);
  }
});

test('Wolf clears obstacles for the full length of its body', () => {
  for (const {hz,maxY} of Object.values(RUNNER_CONFIG.obstacles)) {
    for(const direction of [-1,1]) {
      const dz = direction*(hz+1.35);
      assert.ok(wolfLeap(dz,maxY+.61,4.8+hz)>maxY);
    }
  }
  assert.equal(wolfLeap(8,1.1,4.7),0);
});
