import test from 'node:test';
import assert from 'node:assert/strict';
import { BEACH_DIVE_OFFSET, LEVEL, MOUTH, RELEASE, advanceRamp, beachRampX, passageShot, rampY } from '../src/modes/runner/logic/Passage.js';
import { RUNNER_CONFIG } from '../src/modes/runner/config/config.js';
import { updateRunnerCamera } from '../src/modes/runner/camera/camera.js';
import { BEACH_PORTAL_SECTION, beachZone } from '../src/modes/runner/logic/BeachZones.js';

test('The beach promenade leads directly to the harbor portal', () => {
  assert.equal(beachZone(0), 'beach');
  assert.equal(beachZone(BEACH_PORTAL_SECTION - 1), 'beach');
  assert.equal(beachZone(BEACH_PORTAL_SECTION), 'harbor');
  assert.equal(beachZone(RUNNER_CONFIG.segmentCount - 1), 'beach');
});

test('The beach tunnel curves seaward and aligns with the underwater track before opening', () => {
  assert.equal(beachRampX(-4, true), 0);
  assert.equal(beachRampX(0, false), BEACH_DIVE_OFFSET);
  assert.equal(beachRampX(LEVEL, true), BEACH_DIVE_OFFSET);
  assert.equal(beachRampX(LEVEL, false), 0);
  for (let distance = 0.1; distance < LEVEL - 1; distance += 0.1) {
    const entering = beachRampX(distance, true);
    assert.ok(entering >= beachRampX(distance - 0.1, true));
    assert.ok(Math.abs(entering + beachRampX(distance, false) - BEACH_DIVE_OFFSET) < 1e-10);
  }
});

test('Entry and exit share a smooth slope and level out before the portal opens', () => {
  for (const entering of [true,false]) {
    const sign = entering ? 1 : -1;
    assert.equal(rampY(0,entering),sign*3.45);
    for(let i=1;i<=LEVEL*60;i++) {
      const change = rampY(i/60,entering)-rampY((i-1)/60,entering);
      assert.ok(change*sign<=0 && Math.abs(change)<.01);
    }
    assert.ok(rampY(LEVEL,entering)===0);
    assert.ok(rampY(MOUTH,entering)===0);
  }
});

test('The camera leaves the vault before pulling up at every frame rate', () => {
  for (const fps of [20,30,60,120]) {
    let s=0;
    for(let frame=0;frame<fps*4 && s<RELEASE;frame++) {
      const delta=advanceRamp(s,1/fps,RUNNER_CONFIG.speedStart);
      assert.ok(delta>0 && delta<=RUNNER_CONFIG.speedStart/fps+1e-10);
      s+=delta;
      if(s>=LEVEL && s<MOUTH+4) {
        const shot=passageShot(s,true);
        assert.equal(shot.weight,1);
        assert.ok(shot.lift<2.3);
      }
    }
    assert.ok(s>=RELEASE);
  }
});

test('The camera follows the descending and ascending grades in opposite directions', () => {
  const dive = passageShot(7,true);
  const ascent = passageShot(7,false);
  const pitch = ({aim,lift,back}) => Math.atan2(aim-lift,back+2);
  assert.ok(pitch(dive)<0);
  assert.ok(pitch(ascent)>0);
});

test('Camera hands back to pursuit without changing pitch or position', () => {
  for (const entering of [true,false]) {
    const view = {filmOffset:0,getFilmWidth:()=>35,position:{x:1.5,set(x,y,z){Object.assign(this,{x,y,z});}},
      lookAt(...aim){this.aim=aim;}, rotateZ(roll){this.roll=roll;}};
    const update = p => updateRunnerCamera(view,2.5,()=>0,()=>0,1/60,10,p);
    update({s:RELEASE,entering,x:2.5});
    const before = [view.position.x,view.position.y,view.position.z,...view.aim];
    update(null);
    assert.deepEqual([view.position.x,view.position.y,view.position.z,...view.aim],before);
    assert.ok(Math.abs(view.roll)<1e-10);
  }
});
