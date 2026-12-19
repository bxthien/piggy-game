// Synthesized locally, initialized only after a player gesture.
let context: AudioContext | undefined;
export function sound(notes: number[] = [620, 830], length = 0.11) {
  try {
    context ??= new AudioContext();
    if (context.state === 'suspended') void context.resume();
    const ctx = context;
    notes.forEach((freq, i) => {
      const start = ctx.currentTime + i * length;
      const osc = ctx.createOscillator();
      const volume = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.06, start + length);
      volume.gain.setValueAtTime(0.001, start);
      volume.gain.exponentialRampToValueAtTime(0.075, start + 0.015);
      volume.gain.exponentialRampToValueAtTime(0.001, start + length * 1.7);
      osc.connect(volume).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + length * 1.7);
    });
  } catch {
    /* Audio is optional. */
  }
}
