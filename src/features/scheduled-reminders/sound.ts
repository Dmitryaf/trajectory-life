let audio: AudioContext | undefined;

export async function playReminderSound() {
  try {
    audio ??= new AudioContext();
    if (audio.state !== 'running') {
      await audio.resume();
    }
    if (audio.state !== 'running') {
      return false;
    }
    const note = audio.createOscillator();
    const volume = audio.createGain();
    const start = audio.currentTime;
    note.type = 'sine';
    note.frequency.value = 587.33;
    volume.gain.setValueAtTime(0.001, start);
    volume.gain.exponentialRampToValueAtTime(0.11, start + 0.045);
    volume.gain.exponentialRampToValueAtTime(0.001, start + 0.64);
    note.connect(volume).connect(audio.destination);
    note.addEventListener('ended', () => {
      note.disconnect();
      volume.disconnect();
    });
    note.start(start);
    note.stop(start + 0.65);
    return true;
  } catch {
    return false;
  }
}

export function unlockReminderSound() {
  try {
    audio ??= new AudioContext();
    void audio.resume().catch(() => undefined);
  } catch {
    // The browser does not support Web Audio on this device.
  }
}

export function reminderSoundReady() {
  return audio?.state === 'running';
}
