/* Menu sounds, synthesised with Web Audio, over an original synth loop (audio/loop.mp3).
   Heard only on the boot and Keeper screens. On by default, starting at the first click, tap or key press; the off switch is remembered. All notes are A minor pentatonic so overlaps stay in key. */
(function () {
  const A2 = 110, C3 = 130.8, D3 = 146.8, E3 = 164.8, A3 = 220, A4 = 440, C5 = 523.3, E5 = 659.3, G5 = 784, A5 = 880;

  // [frequency, start, length, volume, attack, waveform]
  const SOUNDS = {
    move: [[E5, 0, 0.09, 0.1, 0.004, "triangle"]],
    select: [[A4, 0, 0.22, 0.13], [C5, 0.06, 0.22, 0.13], [E5, 0.12, 0.26, 0.13], [A5, 0.18, 0.55, 0.12]],
    open: [[A2, 0, 1.9, 0.2, 0.25, "sine"], [E3, 0.08, 1.8, 0.12, 0.3, "sine"], [A3, 0.16, 1.7, 0.08, 0.35, "sine"], [E5, 0.5, 0.9, 0.05, 0.02, "sine"], [G5, 0.68, 1, 0.04, 0.02, "sine"]],
    close: [[E5, 0, 0.18, 0.1], [A4, 0.08, 0.35, 0.11]],
  };
  const VOICE = [A2, C3, D3, E3];

  // Everything runs through a gentle low-pass and a quiet echo, which takes the harsh edge off.
  function createOutput(ctx) {
    const input = ctx.createGain();
    const soften = ctx.createBiquadFilter();
    soften.type = "lowpass";
    soften.frequency.value = 2600;
    const echo = ctx.createDelay(1);
    echo.delayTime.value = 0.19;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.24;
    input.connect(soften).connect(ctx.destination);
    soften.connect(echo).connect(feedback).connect(echo);
    feedback.connect(ctx.destination);
    return input;
  }

  function note(ctx, out, at, [freq, start, length, volume, attack = 0.006, wave = "triangle"]) {
    const t = at + start;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = wave;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(volume, t + attack);
    gain.gain.setTargetAtTime(0, t + attack, (length - attack) / 5);
    osc.connect(gain).connect(out);
    osc.start(t);
    osc.stop(t + length + 0.15);
  }

  const schedule = (ctx, out, at, name) => SOUNDS[name].forEach((n) => note(ctx, out, at, n));
  const scheduleVoice = (ctx, out, at, char) => note(ctx, out, at, [VOICE[char.charCodeAt(0) % VOICE.length], 0, 0.08, 0.11]);

  const supported = "AudioContext" in window;
  let on = supported;
  try {
    if (localStorage.getItem("sound") === "off") on = false;
  } catch { /* storage unavailable; keep the default */ }
  let ctx;
  let out;
  let music;
  // True while the boot screen or the Keeper is showing; the page itself is silent.
  let active = document.documentElement.classList.contains("intro-pending");
  let sleepTimer;
  let queued;

  // The file has a quarter second of extra loop at each end, so looping inside it hides MP3 padding.
  const LOOP_START = 0.2;
  const LOOP_LENGTH = 38.4;
  const MUSIC_LEVEL = 0.5;

  async function startMusic() {
    music = ctx.createGain();
    music.gain.value = 0;
    music.connect(ctx.destination);
    try {
      const res = await fetch("audio/loop.mp3?v=1");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const source = ctx.createBufferSource();
      source.buffer = await ctx.decodeAudioData(await res.arrayBuffer());
      source.loop = true;
      source.loopStart = LOOP_START;
      source.loopEnd = LOOP_START + LOOP_LENGTH;
      source.connect(music);
      source.start(0, LOOP_START);
      fadeMusic(active ? MUSIC_LEVEL : 0);
    } catch (error) {
      console.warn("Music could not load; menu sounds still work.", error);
    }
  }

  function fadeMusic(level) {
    music?.gain.setTargetAtTime(level, ctx.currentTime, 0.25);
  }

  // Entering starts the audio again; leaving fades it out, then puts it to sleep.
  function setActive(next) {
    active = next;
    clearTimeout(sleepTimer);
    // Only create the audio if the visitor has already pressed something.
    if (active && navigator.userActivation?.hasBeenActive) unlock();
    if (!ctx) return;
    fadeMusic(active ? MUSIC_LEVEL : 0);
    if (!active) sleepTimer = setTimeout(() => ctx.suspend(), 1300);
  }

  // Browsers only start audio from a click, tap or key press.
  let starting;
  function unlock() {
    if (!on || !active) return;
    if (!ctx) {
      ctx = new AudioContext();
      ctx.onstatechange = () => window.sound.onChange?.();
      out = createOutput(ctx);
      startMusic();
    }
    starting = ctx.resume().catch((error) => console.warn("Audio could not start.", error));
    return starting;
  }
  // The switch and the M key handle themselves in toggle(), so a first press starts the music.
  const isSwitch = (event) => event.key?.toLowerCase() === "m" || event.target.closest?.("[data-sound-toggle]");
  ["pointerdown", "pointerup", "keydown"].forEach((type) =>
    window.addEventListener(type, (event) => {
      if (!isSwitch(event)) unlock();
    })
  );

  // Go quiet while the tab is in the background.
  document.addEventListener("visibilitychange", () => {
    if (!ctx || !on) return;
    if (document.hidden) ctx.suspend();
    else if (active) ctx.resume();
  });

  const ready = () => on && ctx?.state === "running";

  window.sound = {
    supported,
    isOn: () => on,
    isPlaying: ready,
    play(name) {
      if (ready()) return schedule(ctx, out, ctx.currentTime, name);
      if (!on || !ctx) return;
      // Audio is still waking up: keep only the latest sound, so they never pile up.
      const waiting = Boolean(queued);
      queued = name;
      if (waiting) return;
      starting.then(() => {
        if (ready()) schedule(ctx, out, ctx.currentTime, queued);
        queued = null;
      });
    },
    speak(char) {
      if (ready()) scheduleVoice(ctx, out, ctx.currentTime, char);
    },
    setActive,
    async toggle() {
      if (on && !ready()) {
        await unlock();
        return on;
      }
      on = !on;
      try {
        localStorage.setItem("sound", on ? "on" : "off");
      } catch { /* storage unavailable; lasts for this page only */ }
      if (on) await unlock();
      else await ctx?.suspend();
      return on;
    },
    // For rendering to a file with an OfflineAudioContext.
    render: { createOutput, schedule, scheduleVoice },
  };
})();
