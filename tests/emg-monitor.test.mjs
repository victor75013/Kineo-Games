import assert from 'node:assert/strict';
import test from 'node:test';
import { setupEmgMonitor } from '../src/ui/screens/EmgMonitor.js';
import { createEmgConnection } from '../src/features/emg/EmgConnection.js';
import { confirmEmgRelease, emgEffort, getEmgActivationAdc } from '../src/features/emg/EmgEffort.js';

test('EMG activation is binary and requires a raw reading strictly above 3500', () => {
  assert.equal(emgEffort(0), 0);
  assert.equal(emgEffort(3499.99), 0);
  assert.equal(emgEffort(3500), 0);
  assert.equal(emgEffort(3500.01), 1);
  assert.equal(emgEffort(4095), 1);
});

test('EMG activation uses the threshold of the current exercise', () => {
  for (const [exercise, expected] of [['kneeExtension', 1600], ['deadlift', 3000], ['eccentricCurl', 1300], ['heelPress', 3500]]) {
    const threshold = getEmgActivationAdc(exercise);
    assert.equal(threshold, expected);
    assert.equal(emgEffort(threshold, threshold), 0);
    assert.equal(emgEffort(threshold + 1, threshold), 1);
  }
});

test('EMG requires a continuous release before counting the repetition', () => {
  const workout = {};
  assert.equal(confirmEmgRelease(workout, true, 0), false);
  assert.equal(confirmEmgRelease(workout, false, 150), false);
  assert.equal(confirmEmgRelease(workout, true, 160), false);
  assert.equal(confirmEmgRelease(workout, true, 339), false);
  assert.equal(confirmEmgRelease(workout, true, 340), true);
  assert.equal(workout.thresholdSince, undefined);
});

test('EMG monitor freezes and resumes split serial frames without disconnecting', async t => {
  function stubGlobal(object, key, value) {
    const descriptor = Object.getOwnPropertyDescriptor(object, key);
    Object.defineProperty(object, key, { configurable: true, value });
    t.after(() => {
      if (descriptor) Object.defineProperty(object, key, descriptor);
      else delete object[key];
    });
  }

  function element() {
    return {
      children: [],
      textContent: '',
      style: { setProperty() {} },
      setAttribute(name, value) { this[name] = value; },
      append(...children) { this.children.push(...children); }
    };
  }

  const frames = new Map();
  let nextFrame = 0;
  stubGlobal(globalThis, 'requestAnimationFrame', callback => {
    frames.set(++nextFrame, callback);
    return nextFrame;
  });
  stubGlobal(globalThis, 'cancelAnimationFrame', id => frames.delete(id));
  stubGlobal(globalThis, 'window', { devicePixelRatio: 1 });
  stubGlobal(globalThis, 'document', { createElement: element });

  const axisLabels = [];
  let plottedY;
  const context = {
    setTransform() {}, clearRect() {}, setLineDash() {}, beginPath() {},
    moveTo() {}, lineTo() {}, stroke() {}, fill() {},
    fillText(label) { axisLabels.push(label); },
    arc(_x, y) { plottedY = y; }
  };
  const canvas = { clientWidth: 450, clientHeight: 160, getContext: () => context };
  const values = element();
  const toggle = element();
  const pause = element();
  const smoothing = element();
  const historyPanel = element();
  const position = element();
  const close = element();
  const ischios = element();
  const quadriceps = element();
  const measurements = element();
  const controls = {
    canvas,
    dl: values,
    '.imu-monitor-status': element(),
    '#emg-serial-toggle': toggle,
    '#emg-pause': pause,
    '#emg-smoothing': smoothing,
    '#emg-history': historyPanel,
    '#emg-history-position': position,
    '#emg-history-time': element(),
    '#emg-time-end': element(),
    '#emg-serial-status': element(),
    '#emg-close': close,
    '#emg-ischios': ischios,
    '#emg-quadriceps': quadriceps,
    '#emg-measurements': measurements
  };
  const dialog = Object.assign(new EventTarget(), {
    querySelector: selector => controls[selector],
    querySelectorAll: () => [],
    closest: () => null,
    showModal() { this.open = true; },
    close() {
      this.open = false;
      this.dispatchEvent(new Event('close'));
    }
  });

  let controller;
  let cancelled = false;
  let closed = false;
  let baudRate;
  const readable = new ReadableStream({
    start(source) { controller = source; },
    cancel() { cancelled = true; }
  });
  const port = {
    readable,
    async open(options) { baudRate = options.baudRate; },
    async close() { closed = !readable.locked; }
  };
  const connection = createEmgConnection({ async requestPort() { return port; } });
  const trigger = element();
  setupEmgMonitor(dialog, trigger, connection);
  trigger.onclick();
  ischios.onclick();
  assert.equal(ischios['aria-pressed'], 'true');
  assert.equal(measurements.hidden, false);
  const reading = toggle.onclick();
  const flush = () => new Promise(resolve => setImmediate(resolve));
  function drawFrame() {
    for (const [id, callback] of [...frames]) {
      frames.delete(id);
      callback(performance.now());
    }
  }
  await flush();
  assert.equal(baudRate, 115200);

  const encoder = new TextEncoder();
  controller.enqueue(encoder.encode('EMG:1234\nMIN:0 MAX:4095 EM'));
  controller.enqueue(encoder.encode('G:2300.25\r\nEMG:5000\nEMG:bad\n'));
  await flush();
  drawFrame();
  const displayedValue = new Intl.NumberFormat('fr-FR').format(2300.25);
  assert.equal(values.children[0].children[1].textContent, `${displayedValue} ADC`);
  assert.deepEqual(axisLabels, ['4095', '2048', '0']);
  assert.ok(Number.isFinite(plottedY));

  assert.equal(pause.disabled, false);
  pause.onclick();
  assert.equal(frames.size, 0);
  assert.equal(historyPanel.hidden, false);
  assert.equal(position.max, '1');
  position.value = '0';
  position.oninput();
  assert.equal(values.children[0].children[1].textContent, `${new Intl.NumberFormat('fr-FR').format(1234)} ADC`);
  position.value = '1';
  position.oninput();
  const smoothedY = plottedY;
  assert.equal(smoothing['aria-pressed'], 'true');
  smoothing.onclick();
  assert.ok(smoothedY > plottedY);
  assert.equal(values.children[0].children[1].textContent, `${displayedValue} ADC`);
  assert.equal(frames.size, 0);
  smoothing.onclick();
  assert.equal(plottedY, smoothedY);
  controller.enqueue(encoder.encode('EMG:3575\n'));
  await flush();
  assert.equal(connection.getSignal().emg, 3575);
  assert.equal(values.children[0].children[1].textContent, `${displayedValue} ADC`);
  pause.onclick();
  drawFrame();
  assert.equal(historyPanel.hidden, true);
  assert.equal(values.children[0].children[1].textContent, `${new Intl.NumberFormat('fr-FR').format(3575)} ADC`);

  close.onclick();
  await flush();
  assert.ok(connection.isConnected());
  assert.equal(cancelled, false);
  assert.equal(closed, false);
  assert.equal(frames.size, 0);

  controller.enqueue(encoder.encode('EMG:2000\nEMG:2100\nEMG:2000\nEMG:2100\n'));
  await flush();
  assert.equal(connection.getSignal().emg, 2100);
  assert.equal(connection.getSignal(performance.now(), { calibration: true }), undefined);
  assert.equal(connection.getSignal(performance.now() + 201), undefined);

  trigger.onclick();
  assert.equal(toggle.textContent, 'Déconnecter');
  pause.onclick();
  assert.equal(position.max, '6');
  position.value = '0';
  position.oninput();
  assert.equal(values.children[0].children[1].textContent, `${new Intl.NumberFormat('fr-FR').format(1234)} ADC`);
  quadriceps.onclick();
  assert.equal(smoothing.hidden, true);
  assert.equal(pause.disabled, true);
  assert.equal(ischios['aria-pressed'], 'false');
  drawFrame();
  assert.equal(values.children[0].children[0].textContent, 'Quadriceps');
  controller.enqueue(encoder.encode('EMG:3333\n'));
  await flush();
  pause.onclick();
  assert.equal(position.max, '0');
  assert.equal(values.children[0].children[1].textContent, `${new Intl.NumberFormat('fr-FR').format(3333)} ADC`);
  ischios.onclick();
  pause.onclick();
  assert.equal(position.max, '6');
  toggle.onclick();
  await reading;
  assert.ok(cancelled && closed);
  assert.equal(connection.getSignal(), undefined);
  close.onclick();
});
