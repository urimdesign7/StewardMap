let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new AudioCtx();
  }
  return sharedAudioCtx;
}

function playTone(
  ctx: AudioContext,
  masterGain: GainNode,
  freq: number,
  startOffsetSec: number,
  durationSec: number,
  peakGain: number,
  wave: OscillatorType = 'triangle'
) {
  const now = ctx.currentTime + startOffsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = wave;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.018);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(masterGain);

  osc.start(now);
  osc.stop(now + durationSec + 0.03);
}

/**
 * Plays a warm, uplifting brass/chime celebration fanfare using Web Audio API.
 */
export async function playCelebrationFanfare(): Promise<void> {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.28, ctx.currentTime);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(3400, ctx.currentTime);

    masterGain.connect(filter);
    filter.connect(ctx.destination);

    // Classic triumphant fanfare arpeggio: C5 -> E5 -> G5 -> C6 chord
    playTone(ctx, masterGain, 523.25, 0.0, 0.16, 0.45, 'triangle'); // C5
    playTone(ctx, masterGain, 659.25, 0.11, 0.16, 0.45, 'triangle'); // E5
    playTone(ctx, masterGain, 783.99, 0.22, 0.18, 0.5, 'triangle'); // G5

    // Final triumphant C-major chord with octave shimmer
    playTone(ctx, masterGain, 523.25, 0.34, 0.85, 0.3, 'triangle'); // C5
    playTone(ctx, masterGain, 659.25, 0.34, 0.85, 0.28, 'triangle'); // E5
    playTone(ctx, masterGain, 783.99, 0.34, 0.88, 0.3, 'triangle'); // G5
    playTone(ctx, masterGain, 1046.5, 0.34, 0.95, 0.52, 'sine'); // C6 chime
    playTone(ctx, masterGain, 1046.5, 0.34, 0.65, 0.24, 'triangle'); // C6 body
  } catch {
    // Gracefully ignore if browser blocks audio playback
  }
}
