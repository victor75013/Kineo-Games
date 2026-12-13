import { getAudioManager } from '../../core/audio.js';

export function setupAudioSettings(runnerAudio) {
  const audio = getAudioManager();
  const dialog = document.getElementById('home-audio-dialog');
  const openButton = document.getElementById('home-audio-btn');
  const closeButton = document.getElementById('home-audio-close');
  const muteButton = document.getElementById('home-audio-mute');
  const musicSlider = document.getElementById('home-music-volume');
  const sfxSlider = document.getElementById('home-sfx-volume');
  const musicValue = document.getElementById('home-music-volume-value');
  const sfxValue = document.getElementById('home-sfx-volume-value');

  function showValue(output, value) {
    output.value = `${Math.round(value * 100)} %`;
  }

  function setMuted(muted) {
    audio.setMuted(muted);
    runnerAudio.setMuted(muted);
    muteButton.setAttribute('aria-pressed', String(muted));
    muteButton.textContent = muted ? 'Rétablir le son' : 'Couper le son';
  }

  const preferences = audio.getPrefs();
  musicSlider.value = preferences.musicVolume;
  sfxSlider.value = preferences.sfxVolume;
  showValue(musicValue, preferences.musicVolume);
  showValue(sfxValue, preferences.sfxVolume);
  runnerAudio.setMusicVolume(preferences.musicVolume);
  runnerAudio.setSfxVolume(preferences.sfxVolume);
  setMuted(preferences.muted);

  musicSlider.addEventListener('input', () => {
    const value = Number(musicSlider.value);
    showValue(musicValue, value);
    audio.setMusicVolume(value);
    runnerAudio.setMusicVolume(value);
  });
  sfxSlider.addEventListener('input', () => {
    const value = Number(sfxSlider.value);
    showValue(sfxValue, value);
    audio.setSFXVolume(value);
    runnerAudio.setSfxVolume(value);
  });
  muteButton.addEventListener('click', () => setMuted(muteButton.getAttribute('aria-pressed') !== 'true'));
  openButton.addEventListener('click', () => {
    if (!dialog.open) dialog.showModal();
  });
  closeButton.addEventListener('click', () => {
    dialog.close();
    openButton.focus({ preventScroll: true });
  });
  dialog.addEventListener('close', () => openButton.focus({ preventScroll: true }));
}
