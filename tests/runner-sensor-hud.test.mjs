import test from 'node:test';
import assert from 'node:assert/strict';
import { createHudRunner } from '../src/modes/runner/ui/HudRunner.js';
import { RUNNER_TEXTS } from '../src/modes/runner/texts/texts.js';

test('The runner warns about sensor loss only in runs started with the sensor', t => {
  const elements = new Map();
  for (const id of ['hud', 'runner-gold', 'runner-gold-count', 'runner-fps', 'runner-sensor',
    'runner-sensor-status', 'runner-sensor-alert']) {
    elements.set(id, { hidden: true, style: {}, textContent: '', toggleAttribute() {} });
  }
  globalThis.document = { getElementById: id => elements.get(id) };
  t.after(() => { delete globalThis.document; });

  const hud = createHudRunner();
  const badge = elements.get('runner-sensor');
  const status = elements.get('runner-sensor-status');
  const alert = elements.get('runner-sensor-alert');
  hud.setVisible(true);
  assert.equal(badge.hidden, false);
  assert.equal(status.textContent, RUNNER_TEXTS.sensorDisconnected);
  hud.setSensorConnected(true);
  hud.setSensorConnected(false);
  assert.equal(alert.textContent, '');

  hud.setSensorConnected(true);
  hud.setVisible(true);
  assert.equal(status.textContent, RUNNER_TEXTS.sensorConnected);
  hud.setSensorConnected(false);
  assert.equal(status.textContent, RUNNER_TEXTS.sensorDisconnected);
  assert.equal(alert.textContent, RUNNER_TEXTS.sensorConnectionLost);
  hud.setSensorConnected(true);
  assert.equal(alert.textContent, '');

  hud.setSensorConnected(false);
  hud.setVisible(false);
  assert.equal(badge.hidden, true);
  assert.equal(alert.textContent, '');
  hud.setVisible(true);
  assert.equal(alert.textContent, '');
});
