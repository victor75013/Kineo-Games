import { getLegSide, LEG_NAMES, onLegSideChange, setLegSide } from '../../features/imu/model/legSide.js';

// Ax points down when the thigh is vertical in the runner mounting.
export function createHold(imu, render) {
  const restore = imu.saveCalibration();
  let start, previous, passes = 0;
  let horizontalSince, standingUp = false;
  const verticalLimit = Math.cos(15 * Math.PI / 180);
  const horizontalLimit = Math.sin(20 * Math.PI / 180);
  function reset(reason) {
    if (passes) restore();
    start = undefined;
    if (reason !== 'horizontal' && reason !== 'checking') horizontalSince = undefined;
    if (reason !== 'rising' && reason !== 'horizontal') standingUp = false;
    if (reason === 'waiting') previous = undefined;
    passes = 0;
    render(reason, 0);
  }
  function sample(s) {
    const now = s.receivedAt;
    const gap = previous?.sensorTimestampMs != null && s.sensorTimestampMs != null
      ? (s.sensorTimestampMs - previous.sensorTimestampMs) | 0 : null;
    if (previous && (now - previous.receivedAt >= 500 || (gap !== null && (gap <= 0 || gap >= 500)))) {
      reset('waiting');
    }
    previous = s;
    if (![s.ax, s.ay, s.az, s.norm].every(Number.isFinite)) return reset('waiting');
    if (!s.isStationary || Math.abs(s.norm - 1) > .12) {
      return reset(standingUp ? 'rising' : 'moving');
    }
    // A horizontal thigh can also mean a raised knee. Wait for a sustained pose.
    const vertical = -s.ax / s.norm;
    if (Math.abs(vertical) <= horizontalLimit) {
      horizontalSince ??= now;
      if (!standingUp && now - horizontalSince < 450) return reset('checking');
      standingUp = true;
      return reset('horizontal');
    }
    if (vertical < -horizontalLimit) return reset('inverted');
    if (vertical < verticalLimit) return reset('upright');
    horizontalSince = undefined;
    standingUp = false;
    if (start && Math.hypot(s.ax-start.ax, s.ay-start.ay, s.az-start.az) > .045) return reset('moving');
    start ??= s;
    const elapsed = now - start.receivedAt;
    if (elapsed >= (passes + 1) * 1000) {
      imu.tareSample();
      passes++;
    }
    render(passes === 3 ? 'done' : 'hold', elapsed);
  }
  return { sample, reset };
}

export function setupDeviceGuide(screen, imu, monitor) {
  const get = id => screen.querySelector('#' + id);
  const primary = get('home-imu-calibrate');
  const toggle = get('home-imu-toggle');
  const legButton = get('home-imu-leg');
  const sensorLeg = screen.querySelector('#pose-sensor-leg');
  const more = get('device-more');
  const tools = get('device-tools');
  const count = get('device-count');
  const title = get('home-device-title');
  const details = get('home-imu-details');
  const digit = count.querySelector('b');
  const track = count.querySelector('.count-track');
  const bars = [...track.children];
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  function reveal(element, from, duration, delay = 0) {
    element.getAnimations().forEach(animation => animation.cancel());
    if (reducedMotion.matches) return;
    element.animate([
      { opacity: .35, transform: from },
      { opacity: 1, transform: 'none' }
    ], { duration, delay, easing: 'cubic-bezier(.2,.8,.25,1)', fill: 'backwards' });
  }
  function showInstructions(heading, message) {
    if (title.textContent !== heading) {
      title.textContent = heading;
      reveal(title, 'translateY(10px)', 320);
    }
    if (details.textContent !== message) {
      details.textContent = message;
      reveal(details, 'translateY(6px)', 280, 55);
    }
  }
  function showProgress(elapsed, done) {
    const progress = Math.min(1, elapsed / 3000);
    const value = done ? '✓' : String(Math.ceil((3000 - elapsed) / 1000));
    if (count.hidden) {
      count.hidden = false;
      reveal(count, 'translateY(8px)', 220);
    }
    if (digit.textContent !== value) {
      digit.textContent = value;
      reveal(digit, 'scale(1.45)', 300);
      if (!done) showInstructions(copy.hold[0], cues[Number(value) - 1]);
    }
    count.style.setProperty('--progress', progress);
    const percent = String(Math.floor(progress * 100));
    if (track.getAttribute('aria-valuenow') !== percent) track.setAttribute('aria-valuenow', percent);
    bars.forEach((bar, i) => {
      const fill = Math.max(0, Math.min(1, elapsed / 1000 - i));
      bar.style.setProperty('--fill', fill);
    });
  }
  const cues = ['Encore une seconde…', 'Très bien, garde la pose.', 'Garde la position pendant 3 secondes.'];
  const copy = {
    get off() {
      return ['Fixe Bibou !', `Sur le devant de la cuisse ${LEG_NAMES[getLegSide()]}, au-dessus du genou.`];
    },
    cancelled: ['Aucun capteur sélectionné', 'Si la liste était vide, vérifie que le capteur est allumé et à proximité, puis relance la recherche.'],
    connecting: ['Choisis ton capteur !', 'Sélectionne-le dans la liste Bluetooth.'],
    unsupported: ['Bluetooth indisponible', 'Ouvre le jeu dans Chrome sur localhost ou en HTTPS.'],
    ready: ['Tiens-toi droit !', 'Pieds à plat, jambes tendues, bras relâchés.'],
    waiting: ['On attend le signal !', 'Vérifie que le capteur est allumé.'],
    moving: ['Trouve ton équilibre !', 'Tiens-toi debout, les deux pieds à plat.'],
    checking: ['Trouve ta position !', 'Debout, les deux pieds au sol.'],
    horizontal: ['Lève-toi !', 'Ta cuisse est à l’horizontale. Si tu es déjà debout, repose le pied au sol.'],
    rising: ['Prends ton temps !', 'Tiens-toi debout, les deux pieds au sol.'],
    inverted: ['Vérifie le capteur !', 'Il semble à l’envers. Vérifie le sens de la sangle.'],
    upright: ['Redresse la jambe !', 'Ta cuisse est inclinée. Tiens-toi debout, les pieds à plat.'],
    hold: ['Ne bouge plus !', cues[2]],
    done: ['C’est prêt !', 'Position neutre enregistrée.']
  };
  let connected = false, phase, hold, unsubscribe, timer, lastError, calibrationCallbacks;
  function stop() {
    unsubscribe?.();
    clearInterval(timer);
    unsubscribe = hold = null;
  }
  function render(next, elapsed = 0, error = '') {
    const onComplete = next === 'done' && hold ? calibrationCallbacks?.onComplete : null;
    if (next === 'done' && hold) {
      calibrationCallbacks = null;
      stop();
    }
    more.disabled = legButton.disabled = Boolean(hold);
    if (next === phase && next !== 'hold' && error === lastError) return;
    if (next !== phase || error !== lastError) {
      phase = screen.dataset.phase = next;
      lastError = error;
      get('device-step').textContent = !connected ? '01 / 03   •   Installation' :
        next === 'ready' ? '02 / 03   •   Position neutre' : '03 / 03   •   Calibration';
      showInstructions(copy[next][0], error || copy[next][1]);
      toggle.hidden = next === 'unsupported';
      toggle.disabled = next === 'connecting';
      toggle.textContent = connected ? 'Déconnecter' : toggle.disabled ? 'Connexion…' :
        next === 'cancelled' ? 'Relancer la recherche' : 'Connecter en Bluetooth';
      primary.hidden = !connected;
      primary.textContent = hold ? 'Annuler' : next === 'done' ? 'Terminer' : 'Lancer la calibration';
      if (next !== 'hold' && next !== 'done') {
        count.hidden = true;
        digit.textContent = '';
        count.style.setProperty('--progress', 0);
        track.setAttribute('aria-valuenow', '0');
        bars.forEach(bar => bar.style.setProperty('--fill', 0));
      }
      if (next === 'done') {
        tools.close();
        screen.scrollTop = 0;
        primary.focus({ preventScroll: true });
      }
    }
    if (next === 'hold' || next === 'done') showProgress(elapsed, next === 'done');
    onComplete?.();
  }
  function cancel() {
    if (!hold) return false;
    const onCancel = calibrationCallbacks?.onCancel;
    calibrationCallbacks = null;
    hold.reset('ready');
    stop();
    render('ready');
    onCancel?.();
    return true;
  }
  function startCalibration(callbacks = null) {
    if (!connected || hold) return false;
    calibrationCallbacks = callbacks;
    hold = createHold(imu, render);
    render('waiting');
    let last = performance.now();
    unsubscribe = imu.onSample(s => {
      if (screen.hidden || document.hidden) return;
      last = s.receivedAt;
      hold?.sample(s);
    });
    timer = setInterval(() => {
      if (performance.now() - last >= 500) hold?.reset('waiting');
    }, 100);
    return true;
  }
  toggle.onclick = imu.toggleConnection;
  // The figure faces the player: the right thigh is on the left of the
  // picture, so the left leg mirrors the sensor around the body's axis.
  function showLeg(side) {
    if (side === 'left') sensorLeg.setAttribute('transform', 'translate(360) scale(-1 1)');
    else sensorLeg.removeAttribute('transform');
    legButton.textContent = `Passer à ${LEG_NAMES[side === 'left' ? 'right' : 'left']}`;
    if (phase === 'off') showInstructions(...copy.off);
  }
  legButton.onclick = () => setLegSide(getLegSide() === 'left' ? 'right' : 'left');
  onLegSideChange(showLeg);
  showLeg(getLegSide());
  primary.onclick = () => {
    if (phase === 'done') return get('home-device-back').click();
    if (hold) return cancel();
    startCalibration();
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hold?.reset('waiting');
  });
  more.onclick = () => {
    tools.showModal();
    monitor.start();
  };
  get('device-close').onclick = () => tools.close();
  tools.addEventListener('close', () => {
    monitor.stop();
  });
  screen.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.defaultPrevented || tools.open) return;
    event.preventDefault();
    if (hold) cancel();
    else get('home-device-back').click();
  });
  return {
    update(state) {
      if (state.connected && connected) return;
      connected = state.connected;
      if (!connected && hold) cancel();
      else if (!connected) stop();
      render(connected ? 'ready' : !state.isSupported ? 'unsupported' :
        state.connecting ? 'connecting' : state.cancelled ? 'cancelled' : 'off', 0, state.error);
    },
    open() {
      if (connected) render('ready');
      reveal(title, 'translateY(10px)', 320);
      reveal(details, 'translateY(6px)', 280, 55);
    },
    close() {
      screen.scrollTop = 0;
      cancel();
      tools.close();
    },
    startCalibration,
    cancelCalibration: cancel
  };
}
