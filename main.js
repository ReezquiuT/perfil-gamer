(() => {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Aparición al hacer scroll ---------- */
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          e.target.classList.add("is-visible");
          io.unobserve(e.target);
        }
      }
    },
    { threshold: 0.15 }
  );
  document.querySelectorAll(".reveal").forEach((el) => io.observe(el));

  /* ---------- Contadores ---------- */
  const fmt = new Intl.NumberFormat("en-US");
  const startCounters = () => document.querySelectorAll("[data-count]").forEach((el) => {
    const target = Number(el.dataset.count);
    if (reduceMotion) return;
    el.textContent = "0";
    const obs = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      obs.disconnect();
      const start = performance.now();
      const dur = 1400;
      const tick = (t) => {
        const p = Math.min(1, (t - start) / dur);
        el.textContent = fmt.format(Math.round(target * (1 - Math.pow(1 - p, 3))));
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    obs.observe(el);
  });

  /* ---------- Música ----------
     Si existe assets/musica.mp3 (tu propio audio), se usa ese archivo.
     Si no, se genera en el navegador una pista oscura original con Web Audio. */
  const player = document.getElementById("player");
  const playBtn = document.getElementById("play");
  const volume = document.getElementById("volume");
  const gate = document.getElementById("gate");

  let ctx, master, playing = false, fileAudio = null, scheduler = null;

  const vol = () => Number(volume.value) / 100;

  async function hasOwnTrack() {
    try {
      const r = await fetch("assets/musica.mp3", { method: "HEAD" });
      return r.ok && (r.headers.get("content-type") || "").includes("audio");
    } catch {
      return false;
    }
  }

  // --- Sintetizador generativo ---
  const BPM = 92;
  const STEP = 60 / BPM / 4; // semicorcheas
  // Progresión en La menor: Am - F - C - G (raíces en Hz)
  const ROOTS = [110, 87.31, 130.81, 98];
  const ARP = [0, 3, 7, 12, 7, 3, 10, 7]; // semitonos
  let step = 0, nextTime = 0;

  function initSynth() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor();
    // eco sencillo
    const delay = ctx.createDelay();
    delay.delayTime.value = STEP * 3;
    const fb = ctx.createGain();
    fb.gain.value = 0.32;
    const wet = ctx.createGain();
    wet.gain.value = 0.35;
    delay.connect(fb).connect(delay);
    delay.connect(wet).connect(comp);
    master.connect(comp);
    master.connect(delay);
    comp.connect(ctx.destination);
  }

  const st = (f, s) => f * Math.pow(2, s / 12);

  function voice(type, freq, t, dur, gain, cutoff) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const f = ctx.createBiquadFilter();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    f.type = "lowpass";
    f.frequency.setValueAtTime(cutoff, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f).connect(g).connect(master);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  function kick(t) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.setValueAtTime(140, t);
    o.frequency.exponentialRampToValueAtTime(40, t + 0.18);
    g.gain.setValueAtTime(0.9, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + 0.4);
  }

  function hat(t, accent) {
    const len = 0.05;
    const buf = ctx.createBuffer(1, ctx.sampleRate * len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = ctx.createBufferSource();
    s.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = "highpass";
    f.frequency.value = 7000;
    const g = ctx.createGain();
    g.gain.setValueAtTime(accent ? 0.12 : 0.05, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + len);
    s.connect(f).connect(g).connect(master);
    s.start(t);
  }

  function scheduleStep(n, t) {
    const bar = Math.floor(n / 16) % ROOTS.length;
    const root = ROOTS[bar];
    const s = n % 16;
    // bajo pulsante
    if (s % 2 === 0) voice("sawtooth", root / 2, t, STEP * 1.8, 0.16, 420);
    // arpegio
    voice("square", st(root * 2, ARP[s % 8]), t, STEP * 0.9, 0.05, 1800 + 900 * Math.sin(n / 24));
    // pad al inicio de compás
    if (s === 0) {
      [0, 3, 7].forEach((iv) => voice("triangle", st(root * 2, iv), t, STEP * 16, 0.05, 900));
    }
    // ritmo
    if (s % 4 === 0) kick(t);
    if (s % 2 === 1) hat(t, s % 4 === 3);
  }

  function runScheduler() {
    while (nextTime < ctx.currentTime + 0.12) {
      scheduleStep(step, nextTime);
      step++;
      nextTime += STEP;
    }
  }

  async function start() {
    if (playing) return;
    if (fileAudio === null && (await hasOwnTrack())) {
      fileAudio = new Audio("assets/musica.mp3");
      fileAudio.loop = true;
    } else if (fileAudio === null) {
      fileAudio = false;
    }
    if (fileAudio) {
      fileAudio.volume = vol();
      await fileAudio.play();
    } else {
      if (!ctx) initSynth();
      await ctx.resume();
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(vol() * 0.6, ctx.currentTime, 0.4);
      nextTime = ctx.currentTime + 0.05;
      scheduler = setInterval(runScheduler, 25);
    }
    playing = true;
    render();
  }

  function stop() {
    if (!playing) return;
    if (fileAudio) fileAudio.pause();
    else if (ctx) {
      master.gain.setTargetAtTime(0, ctx.currentTime, 0.15);
      clearInterval(scheduler);
    }
    playing = false;
    render();
  }

  function render() {
    player.classList.toggle("is-playing", playing);
    playBtn.setAttribute("aria-pressed", String(playing));
    playBtn.setAttribute("aria-label", playing ? "Pausar música" : "Reproducir música");
  }

  playBtn.addEventListener("click", () => (playing ? stop() : start()));
  volume.addEventListener("input", () => {
    if (fileAudio) fileAudio.volume = vol();
    else if (ctx && playing) master.gain.setTargetAtTime(vol() * 0.6, ctx.currentTime, 0.05);
  });

  /* ---------- Pantalla de entrada ---------- */
  const closeGate = () => {
    if (gate.classList.contains("is-hidden")) return;
    gate.classList.add("is-hidden");
    startCounters();
    document.querySelectorAll(".hero.reveal").forEach((el) => el.classList.add("is-visible"));
  };
  document.getElementById("enter").addEventListener("click", () => {
    closeGate();
    start().catch(() => {});
  });
  document.getElementById("enter-silent").addEventListener("click", closeGate);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !gate.classList.contains("is-hidden")) closeGate();
  });
})();
