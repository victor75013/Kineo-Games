import test from 'node:test';
import assert from 'node:assert/strict';
import { createAudioManager } from '../src/modes/runner/audio/AudioManager.js';

class MockAudio {
  static instances = [];

  constructor(src) {
    this.src = src;
    this.loop = false;
    this.volume = 1;
    this.muted = false;
    this.currentTime = 0;
    this.paused = true;
    this.listeners = new Map();
    MockAudio.instances.push(this);
  }

  load() {}

  play() {
    this.paused = false;
    return Promise.resolve();
  }

  pause() {
    this.paused = true;
  }

  cloneNode() {
    return new MockAudio(this.src);
  }

  addEventListener(name, listener) {
    const listeners = this.listeners.get(name) ?? new Set();
    listeners.add(listener);
    this.listeners.set(name, listeners);
  }

  removeEventListener(name, listener) {
    this.listeners.get(name)?.delete(listener);
  }
}

test('Runner music stays exclusive and starts again cleanly after stopping', async t => {
  const originalAudio = globalThis.Audio;
  const originalRequestAnimationFrame = globalThis.requestAnimationFrame;
  const originalCancelAnimationFrame = globalThis.cancelAnimationFrame;
  MockAudio.instances = [];
  globalThis.Audio = MockAudio;
  globalThis.requestAnimationFrame = callback =>
    setTimeout(() => callback(performance.now() + 1000), 0);
  globalThis.cancelAnimationFrame = clearTimeout;

  const manager = createAudioManager();
  t.after(() => {
    manager.destroy();
    globalThis.Audio = originalAudio;
    globalThis.requestAnimationFrame = originalRequestAnimationFrame;
    globalThis.cancelAnimationFrame = originalCancelAnimationFrame;
  });

  const tracks = () => MockAudio.instances.filter(audio =>
    audio.src.includes('/assets/runner/audio/') && !audio.src.includes('/sfx/')
  );
  const playingTracks = () => tracks().filter(audio => !audio.paused);

  await manager.playMenu();
  assert.equal(playingTracks().length, 1);
  assert.ok(playingTracks()[0].src.endsWith('/menu-music.ogg'));

  await manager.playRun();
  assert.equal(playingTracks().length, 1);
  assert.ok(playingTracks()[0].src.endsWith('/run-music.ogg'));

  await manager.playDefeat();
  assert.equal(playingTracks().length, 1);
  assert.ok(playingTracks()[0].src.endsWith('/defeat-music.mp3'));

  await manager.playMenu();
  assert.equal(playingTracks().length, 1);
  assert.ok(playingTracks()[0].src.endsWith('/menu-music.ogg'));

  await manager.playRun();
  assert.equal(playingTracks().length, 1);
  assert.ok(playingTracks()[0].src.endsWith('/run-music.ogg'));

  await manager.playSfx('coin');
  const coin = MockAudio.instances.at(-1);
  assert.equal(coin.paused, false);

  await manager.pause();
  assert.equal(coin.paused, true);
  assert.equal(playingTracks().length, 0);

  await manager.resume();
  assert.equal(playingTracks().length, 1);
  assert.ok(playingTracks()[0].src.endsWith('/run-music.ogg'));

  await manager.stop();
  await manager.playRun('ruins');
  assert.equal(playingTracks().length, 1);
  assert.ok(playingTracks()[0].src.endsWith('/onizuka-instrumental.mp3'));
  await manager.pause();
  assert.equal(playingTracks().length, 0);
  await manager.resume();
  assert.ok(playingTracks()[0].src.endsWith('/onizuka-instrumental.mp3'));
  await manager.playRun('beach');
  assert.equal(playingTracks().length, 1);
  const beach = playingTracks()[0];
  assert.ok(beach.src.endsWith('/salou.mp3'));
  assert.equal(beach.loop, true);
  await manager.pause();
  assert.equal(playingTracks().length, 0);
  await manager.resume();
  assert.deepEqual(playingTracks(), [beach]);
  await manager.playDefeat();
  assert.equal(playingTracks().length, 1);
  assert.ok(playingTracks()[0].src.endsWith('/defeat-music.mp3'));
  await manager.stop();
  await manager.playRun();
  assert.equal(playingTracks().length, 1);
  assert.ok(playingTracks()[0].src.endsWith('/run-music.ogg'));
});
