const groups = {
  orientation: {
    keys: ['roll', 'pitch', 'yaw'], labels: ['Roulis', 'Tangage', 'Lacet'], unit: '°', scale: 30
  },
  acceleration: {
    keys: ['ax', 'ay', 'az'], labels: ['X', 'Y', 'Z'], unit: 'g', scale: 2,
    isAvailable: sample => sample.format !== 'float32x4-quat'
  },
  rotation: {
    keys: ['gx', 'gy', 'gz'], labels: ['X', 'Y', 'Z'], unit: '°/s', scale: 25,
    isAvailable: sample => /6axis|x6/.test(sample.format)
  }
};

const colors = ['#008174', '#cc571e', '#6654bc'];
const windowMs = 5000;
const staleAfterMs = 1500;
const number = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });

function windowEndingAt(samples, end, now) {
  let start = end;
  while (start > 0 && samples[start - 1].receivedAt >= now - windowMs) start--;
  return samples.slice(start, end);
}

export function createImuMonitor(element, readSample, initialGroup = groups.orientation) {
  const modes = [...element.querySelectorAll('[data-mode]')];
  let group = initialGroup;
  const canvas = element.querySelector('canvas');
  const status = element.querySelector('.imu-monitor-status');
  const context = canvas.getContext('2d');
  const axes = initialGroup.keys.map((_, index) => {
    const item = document.createElement('div');
    const label = document.createElement('dt');
    const value = document.createElement('dd');
    item.style.setProperty('--axis-color', colors[index]);
    item.append(label, value);
    element.querySelector('dl').append(item);
    return { label, value };
  });

  const history = [];
  let latest;
  let request;
  let lastRefresh = -Infinity;

  function drawChart(group, now, samples) {
    if (!context) return;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const pixelsWide = Math.round(width * ratio);
    const pixelsHigh = Math.round(height * ratio);
    if (canvas.width !== pixelsWide || canvas.height !== pixelsHigh) {
      canvas.width = pixelsWide;
      canvas.height = pixelsHigh;
    }

    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    const axisStart = 39;
    const plotWidth = width - axisStart - 4;
    if (plotWidth < 1 || height < 16) return;

    let max = group.range?.[1] ?? group.scale;
    const plotKeys = group.plotKeys ?? group.keys;
    if (!group.range) {
      for (const sample of samples) {
        if (group.isAvailable?.(sample) === false) continue;
        for (const key of plotKeys) {
          if (Number.isFinite(sample[key])) max = Math.max(max, Math.abs(sample[key]));
        }
      }
      max = Math.ceil(max / group.scale) * group.scale;
    }
    const min = group.range?.[0] ?? -max;
    context.strokeStyle = '#d7e5df';
    context.setLineDash([3, 5]);
    context.beginPath();
    for (let i = 1; i < 5; i++) {
      const x = axisStart + plotWidth * i / 5;
      context.moveTo(x, 8);
      context.lineTo(x, height - 8);
    }
    context.stroke();
    context.setLineDash([]);
    context.fillStyle = '#54706f';
    context.font = '12px system-ui, sans-serif';
    for (const [label, y] of [[max, 8], [Math.round((max + min) / 2), height / 2], [min, height - 8]]) {
      context.fillText(String(label), 1, y + 4);
      context.strokeStyle = label === 0 ? '#99b9b1' : '#d7e5df';
      context.lineWidth = 1;
      context.beginPath();
      context.moveTo(axisStart, y);
      context.lineTo(width - 4, y);
      context.stroke();
    }

    plotKeys.forEach((key, index) => {
      context.strokeStyle = colors[index];
      context.lineWidth = 2.4;
      context.lineJoin = 'round';
      context.lineCap = 'round';
      context.beginPath();
      let previous;
      let end;
      for (const sample of samples) {
        const time = sample.receivedAt;
        const value = sample[key];
        if (!Number.isFinite(value) || group.isAvailable?.(sample) === false) {
          previous = undefined;
          continue;
        }
        const x = axisStart + (1 - (now - time) / windowMs) * plotWidth;
        const y = 8 + (max - value) / (max - min) * (height - 16);
        const wraps = group === groups.orientation && Math.abs(value - previous?.value) > 180;
        if (!previous || wraps || time - previous.time > staleAfterMs) context.moveTo(x, y);
        else context.lineTo(x, y);
        previous = { value, time };
        end = [x, y];
      }
      context.stroke();
      if (end) {
        context.fillStyle = colors[index];
        context.beginPath();
        context.arc(...end, 3.5, 0, Math.PI * 2);
        context.fill();
      }
    });
  }

  function trimHistory(now) {
    let expired = 0;
    while (expired < history.length && history[expired].receivedAt < now - windowMs) expired++;
    if (expired) history.splice(0, expired);
  }

  function addSample(sample) {
    if (sample && sample !== latest) {
      history.push(sample);
      // Serial samples can arrive while a background tab suspends animation frames.
      if (sample.receivedAt - history[0].receivedAt > windowMs + 500) trimHistory(sample.receivedAt);
    }
    latest = sample;
  }

  function refresh(now) {
    if (readSample) addSample(readSample());
    trimHistory(now);
    paint(latest, now, history);
  }

  function paint(sample, now, samples) {
    const fresh = sample && now - sample.receivedAt <= staleAfterMs;
    const available = fresh && group.isAvailable?.(sample) !== false;
    const message = available ? '' : fresh ? 'Le capteur ne transmet pas cette mesure.'
      : samples.length ? 'Signal interrompu' : 'En attente du capteur';
    if (status.textContent !== message) status.textContent = message;
    status.hidden = !message;
    axes.forEach(({ label, value }, i) => {
      const measurement = available ? sample[group.keys[i]] : undefined;
      const formatted = Number.isFinite(measurement) ? `${number.format(measurement)} ${group.unit}` : '—';
      if (label.textContent !== group.labels[i]) label.textContent = group.labels[i];
      if (value.textContent !== formatted) value.textContent = formatted;
    });
    drawChart(group, now, samples);
  }

  function tick(now) {
    if (element.closest('[hidden]')) return;
    if (now - lastRefresh >= 65) {
      lastRefresh = now;
      refresh(now);
    }
    request = requestAnimationFrame(tick);
  }

  for (const button of modes) {
    button.onclick = () => {
      group = groups[button.dataset.mode];
      for (const mode of modes) mode.setAttribute('aria-pressed', String(mode === button));
      refresh(performance.now());
    };
  }
  function resume() {
    cancelAnimationFrame(request);
    lastRefresh = -Infinity;
    request = requestAnimationFrame(tick);
  }

  return {
    addSample,
    showHistory(samples, index) {
      cancelAnimationFrame(request);
      const sample = samples[index];
      paint(sample, sample.receivedAt, windowEndingAt(samples, index + 1, sample.receivedAt));
    },
    stop() {
      cancelAnimationFrame(request);
    },
    start(samples = []) {
      history.length = 0;
      latest = samples.at(-1);
      history.push(...windowEndingAt(samples, samples.length, performance.now()));
      resume();
    }
  };
}
