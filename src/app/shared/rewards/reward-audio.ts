/** A short, original bell arpeggio. No downloads, autoplay or audio assets. */
export class RewardAudio {
  private context?: AudioContext;
  private voices = new Set<{ oscillator: OscillatorNode; gain: GainNode }>();

  unlock(): void {
    try {
      this.context ??= new AudioContext();
      if (this.context.state !== 'running') void this.context.resume().catch(() => {});
    } catch { /* Visual feedback still works when audio is unavailable. */ }
  }

  play(theme: string): void {
    this.stop();
    const context = this.context;
    if (!context || context.state !== 'running') return;
    const base = theme === 'monstrocity' ? 392 : theme === 'power' ? 440 : 523.25;
    const notes = [1, 1.25, 1.5, 2];
    try {
      notes.forEach((ratio, index) => {
        const start = context.currentTime + .025 + index * .095;
        this.note(base * ratio, start, .44, .055, 'sine');
        this.note(base * ratio * 2, start, .19, .009, 'sine');
      });
      this.note(base / 2, context.currentTime + .025, .48, .035, 'triangle');
    } catch { this.stop(); }
  }

  private note(frequency: number, start: number, duration: number, volume: number, type: OscillatorType): void {
    const context = this.context!;
    const oscillator = context.createOscillator(), gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + .012);
    gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
    oscillator.connect(gain); gain.connect(context.destination);
    const voice = { oscillator, gain };
    this.voices.add(voice);
    oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); this.voices.delete(voice); };
    oscillator.start(start); oscillator.stop(start + duration + .02);
  }

  stop(): void {
    for (const { oscillator, gain } of this.voices) {
      try { oscillator.stop(); } catch { /* Already ended. */ }
      oscillator.disconnect(); gain.disconnect();
    }
    this.voices.clear();
  }

  destroy(): void { this.stop(); void this.context?.close().catch(() => {}); this.context = undefined; }
}
