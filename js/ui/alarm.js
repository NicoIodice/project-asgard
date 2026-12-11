/* Rest alarm and screen wake lock for practice mode.
   Browsers only allow sound after a tap, so unlockAudio() runs on every practice button press and keeps one
   AudioContext alive; the alarm itself is then played by the ticker. The wake lock keeps the screen (and so
   the timers) on while a practice runs, e.g. with the phone lying on the floor. */
let ctx = null, lock = null, pending = false;

export function unlockAudio() {
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
  } catch (e) { /* audio not available */ }
}

/** Two bursts of three loud beeps (~1.7 s) plus a vibration on phones. */
export function alarm() {
  try {
    unlockAudio();
    if (ctx) {
      const t0 = ctx.currentTime + 0.05;
      for (let b = 0; b < 2; b++) for (let i = 0; i < 3; i++) {
        const t = t0 + b * 0.9 + i * 0.2, o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'square'; o.frequency.value = 1046;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.35, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
        o.connect(g); g.connect(ctx.destination);
        o.start(t); o.stop(t + 0.16);
      }
    }
  } catch (e) { /* audio not available */ }
  try { navigator.vibrate && navigator.vibrate([300, 150, 300, 150, 300]); } catch (e) { /* not supported */ }
}

function tone(freq, len, vib) {
  try {
    unlockAudio();
    if (ctx) {
      const t = ctx.currentTime + 0.02, o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'square'; o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.3, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(g); g.connect(ctx.destination);
      o.start(t); o.stop(t + len + 0.01);
    }
  } catch (e) { /* audio not available */ }
  try { navigator.vibrate && navigator.vibrate(vib); } catch (e) { /* not supported */ }
}

/** One beep: "go" when a timed hold starts (after the get-ready or switch-sides seconds). */
export const beep = () => tone(784, 0.25, 200);

/** Short tick for each of the last seconds of a countdown (Settings: beepLead). */
export const tickBeep = () => tone(1046, 0.08, 60);

/** Keep the screen on while `on` (and the page is visible); released when off. Silently does nothing if unsupported. */
export async function keepAwake(on) {
  try {
    if (on && !lock && !pending && 'wakeLock' in navigator && document.visibilityState === 'visible') {
      pending = true;
      try { lock = await navigator.wakeLock.request('screen'); } finally { pending = false; }
      lock.addEventListener('release', () => { lock = null; });
    } else if (!on && lock) {
      const l = lock; lock = null; await l.release();
    }
  } catch (e) { /* refused (battery saver, not visible) */ }
}
