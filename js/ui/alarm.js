/* Rest alarm, countdown beeps and screen wake lock for practice mode.
   Browsers only allow sound after a tap, so unlockAudio() runs on every practice button press and keeps one
   AudioContext alive.
   Sounds are scheduled ahead on the audio clock (scheduleSounds), not played by the 250 ms ticker: a page in the
   background (another tab, another app, phone screen off) gets its timers slowed to once a second or even once a
   minute, but the audio clock keeps exact time, so the beeps and the alarm still sound on the second.
   While a practice runs, keepAlive() also plays a 30 Hz tone at -60 dB: far too low to hear, but it makes the
   browser treat the page as playing audio, so it is not frozen or throttled in the background.
   The wake lock keeps the screen (and so the timers) on while a practice runs, e.g. with the phone lying on the floor. */
let ctx = null, lock = null, pending = false;
let bus = null, busKey = null, busOffset = 0, hum = null;

export function unlockAudio() {
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      ctx.onstatechange = () => { if (ctx.state !== 'running') { cancelSounds(); stopHum(); } };
    }
    if (ctx.state === 'suspended') ctx.resume();
  } catch (e) { /* audio not available */ }
}
const running = () => !!ctx && ctx.state === 'running';
/** Wall clock minus audio clock (s): changes if the audio clock was paused (context suspended by the OS). */
const clockOffset = () => performance.now() / 1000 - ctx.currentTime;

/** One square-wave beep at audio time t (seconds), into dest. */
function blip(t, freq, len, peak, dest) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'square'; o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g); g.connect(dest);
  o.start(t); o.stop(t + len + 0.01);
}

/** alarm: two bursts of three loud beeps (~1.7 s) · go: one beep when a timed hold starts · tick: each of the last seconds. */
const SOUNDS = {
  alarm: (t, dest) => { for (let b = 0; b < 2; b++) for (let i = 0; i < 3; i++) blip(t + b * 0.9 + i * 0.2, 1046, 0.15, 0.35, dest); },
  go: (t, dest) => blip(t, 784, 0.25, 0.3, dest),
  tick: (t, dest) => blip(t, 1046, 0.08, 0.3, dest)
};
const VIBES = { alarm: [300, 150, 300, 150, 300], go: 200, tick: 60 };

/** Vibrate for a sound (phones, page visible only). */
export function vibrate(k) { try { navigator.vibrate && navigator.vibrate(VIBES[k]); } catch (e) { /* not supported */ } }

/** The alarm, now (Settings → Test alarm). */
export function alarm() {
  unlockAudio();
  try { if (ctx) SOUNDS.alarm(ctx.currentTime + 0.05, ctx.destination); } catch (e) { /* audio not available */ }
  vibrate('alarm');
}

function cancelSounds() {
  if (bus) { try { bus.disconnect(); } catch (e) { /* already gone */ } }
  bus = null; busKey = null;
}

/** Schedule the sounds of the running countdown: list = [{ in: seconds from now (<= 0: now), k: 'alarm'|'go'|'tick' }].
    key identifies the countdown: the same key is scheduled once; a new key (or null) drops what was scheduled
    before, so ending a rest early never leaves an alarm behind. Until a tap has unlocked the audio nothing is
    scheduled; the next call after that does it. */
export function scheduleSounds(key, list) {
  if (!running()) { if (bus) cancelSounds(); return; }
  /* Same countdown, and the audio clock never paused since it was scheduled: nothing to do. */
  if (key === busKey && (key == null || Math.abs(clockOffset() - busOffset) < 0.5)) return;
  cancelSounds();
  if (key == null || !list.length) { busKey = key; return; }
  try {
    bus = ctx.createGain(); bus.connect(ctx.destination);
    const t0 = ctx.currentTime + 0.03;
    list.forEach(e => SOUNDS[e.k](t0 + Math.max(0, e.in), bus));
    busKey = key; busOffset = clockOffset();
  } catch (e) { cancelSounds(); }
}

function stopHum() {
  if (!hum) return;
  try { hum.stop(); hum.disconnect(); } catch (e) { /* already stopped */ }
  hum = null;
}

/** While on: the inaudible tone that keeps the page "playing audio" so the browser does not freeze or throttle it. */
export function keepAlive(on) {
  if (!on || !running()) { stopHum(); return; }
  if (hum) return;
  try {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = 30; g.gain.value = 0.001;
    o.connect(g); g.connect(ctx.destination); o.start();
    hum = o;
  } catch (e) { hum = null; }
}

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
