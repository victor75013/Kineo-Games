import { createImuMonitor } from './ImuMonitor.js';

const number = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });
const messages = {
  idle: 'Branche l’Arduino en USB pour recevoir le signal.',
  connecting: 'Sélectionne le port de l’Arduino.',
  connected: 'Arduino connecté',
  disconnecting: 'Déconnexion…',
  disconnected: 'Arduino déconnecté.',
  cancelled: 'Aucun port sélectionné.',
  interrupted: 'Connexion à l’Arduino interrompue.',
  unavailable: 'Port série indisponible. Ferme le moniteur série de l’IDE Arduino puis réessaie.'
};

export function setupEmgMonitor(dialog, trigger, connection) {
  const bluetooth = connection.transport === 'bluetooth';
  const bluetoothMessages = {
    idle: 'Connecte la Nano KINEO_SENSOR pour recevoir l’IMU et l’EMG.',
    connecting: 'Sélectionne KINEO_SENSOR dans la fenêtre Bluetooth.',
    connected: 'Nano connectée en Bluetooth. IMU et EMG actifs.',
    disconnected: 'Nano déconnectée.',
    cancelled: 'Sélection Bluetooth annulée.',
    unavailable: 'Connexion Bluetooth impossible. Vérifie que la Nano est allumée.',
    'emg-unavailable': 'Nano connectée, mais le flux EMG est indisponible. Vérifie que le sketch combiné est chargé.'
  };
  let canDisconnect = false;
  const signal = { keys: ['emg'], labels: ['Signal EMG'], unit: 'ADC', range: [0, 4095] };
  const chart = createImuMonitor(dialog, null, signal);
  const measurements = dialog.querySelector('#emg-measurements');
  const muscles = [
    { button: dialog.querySelector('#emg-ischios'), label: 'Ischio-jambiers', samples: [], smooth: true },
    { button: dialog.querySelector('#emg-quadriceps'), label: 'Quadriceps', samples: [] }
  ];
  const toggle = dialog.querySelector('#emg-serial-toggle');
  const pause = dialog.querySelector('#emg-pause');
  const smoothing = dialog.querySelector('#emg-smoothing');
  const status = dialog.querySelector('#emg-serial-status');
  const historyPanel = dialog.querySelector('#emg-history');
  const position = dialog.querySelector('#emg-history-position');
  const historyTime = dialog.querySelector('#emg-history-time');
  const plotEnd = dialog.querySelector('#emg-time-end');
  let selectedMuscle;
  let previousFilteredSample;

  function updatePlotStyle() {
    const { smooth } = selectedMuscle;
    signal.plotKeys = smooth ? ['smoothedEmg'] : signal.keys;
    smoothing.hidden = smooth === undefined;
    smoothing.setAttribute('aria-pressed', String(Boolean(smooth)));
  }

  function showLive() {
    const { samples } = selectedMuscle;
    historyPanel.hidden = true;
    pause.disabled = samples.length === 0;
    pause.textContent = 'Mettre en pause';
    plotEnd.textContent = 'Maintenant';
    chart.start(samples);
  }

  function showSelectedSample() {
    const { samples } = selectedMuscle;
    const index = Number(position.value);
    const sample = samples[index];
    const time = `${number.format((sample.receivedAt - samples[0].receivedAt) / 1000)} s`;
    historyTime.textContent = time;
    plotEnd.textContent = time;
    position.setAttribute('aria-valuetext', `${time} depuis le début, ${number.format(sample.emg)} ADC`);
    chart.showHistory(samples, index);
  }

  connection.subscribe(state => {
    status.textContent = connection.isSupported ? (bluetooth ? bluetoothMessages : messages)[state]
      : 'Ouvre le jeu dans Chrome ou Edge depuis localhost pour connecter la Nano.';
    toggle.disabled = !connection.isSupported || state === 'connecting' || state === 'disconnecting';
    canDisconnect = ['connected', 'disconnecting', 'emg-unavailable'].includes(state);
    toggle.textContent = canDisconnect ? 'Déconnecter' : bluetooth ? 'Connecter la Nano' : 'Connecter par USB';
    if (state === 'connected') {
      for (const muscle of muscles) muscle.samples.length = 0;
      previousFilteredSample = undefined;
      if (dialog.open && selectedMuscle) showLive();
    }
  });
  connection.onSample(sample => {
    if (!selectedMuscle) return;
    if (selectedMuscle.smooth !== undefined) {
      const previous = previousFilteredSample;
      const gap = previous ? sample.receivedAt - previous.receivedAt : Infinity;
      // Frames can arrive together in one serial read. Allow at least 2 ms per sample.
      const blend = gap >= 150 ? 1 : 1 - Math.exp(-Math.max(gap, 2) / 30);
      const baseline = previous?.smoothedEmg ?? sample.emg;
      sample = { ...sample, smoothedEmg: baseline + blend * (sample.emg - baseline) };
      previousFilteredSample = sample;
    }
    selectedMuscle.samples.push(sample);
    if (!dialog.open) return;
    if (historyPanel.hidden) chart.addSample(sample);
    if (pause.disabled) pause.disabled = false;
  });

  for (const muscle of muscles) {
    muscle.button.onclick = () => {
      if (selectedMuscle === muscle) return;
      selectedMuscle = muscle;
      previousFilteredSample = undefined;
      for (const option of muscles) option.button.setAttribute('aria-pressed', String(option === muscle));
      signal.labels[0] = muscle.label;
      updatePlotStyle();
      measurements.hidden = false;
      showLive();
    };
  }

  trigger.onclick = () => {
    dialog.showModal();
    if (selectedMuscle) showLive();
  };
  dialog.querySelector('#emg-close').onclick = () => dialog.close();
  dialog.addEventListener('close', () => {
    if (!dialog.open) chart.stop();
  });
  toggle.onclick = () => canDisconnect ? connection.disconnect() : connection.connect();
  smoothing.onclick = () => {
    selectedMuscle.smooth = !selectedMuscle.smooth;
    updatePlotStyle();
    if (historyPanel.hidden) showLive();
    else showSelectedSample();
  };
  position.oninput = showSelectedSample;
  pause.onclick = () => {
    if (!historyPanel.hidden) {
      showLive();
      return;
    }
    position.max = String(selectedMuscle.samples.length - 1);
    position.value = position.max;
    historyPanel.hidden = false;
    pause.textContent = 'Reprendre le direct';
    showSelectedSample();
  };
  return dialog;
}
