(() => {
  const TRACK = "spotify:track:4gGZs8hhwQERYcwLCn7OF7"; // Prey · Hensonn

  const gate = document.getElementById("gate");
  const player = document.getElementById("player");
  const playBtn = document.getElementById("play");
  const foldBtn = document.getElementById("fold");
  const toast = document.getElementById("toast");

  /* ---------- Música: reproductor oficial de Spotify ----------
     Spotify no permite cambiar el volumen desde la página: solo reproducir y pausar.
     Sin sesión de Spotify, el visitante oye una muestra de unos 30 s. */
  let spotify = null;
  let started = false;
  let wantPlay = false;
  let playing = false;

  /* ---------- Fondo: el video sigue a la música ----------
     Con música: velocidad normal, más brillo y golpes glitch.
     En pausa: cámara lenta, oscuro y desenfocado. */
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const bg = document.getElementById("bg");
  const video = document.getElementById("bgvideo");
  let hitTimer = null;

  if (reduceMotion) video.pause();
  else video.playbackRate = 0.5;

  function hit() {
    bg.classList.remove("is-hit");
    void bg.offsetWidth; // reinicia la animación
    bg.classList.add("is-hit");
  }
  function scheduleHits() {
    clearTimeout(hitTimer);
    if (!playing || reduceMotion) return;
    // Ráfagas irregulares: a veces un golpe, a veces dos seguidos
    hitTimer = setTimeout(() => {
      hit();
      if (Math.random() < 0.35) setTimeout(hit, 180);
      scheduleHits();
    }, 1400 + Math.random() * 2200);
  }
  function syncBackground() {
    bg.classList.toggle("is-idle", !playing);
    if (reduceMotion) return;
    video.playbackRate = playing ? 1 : 0.5;
    if (video.paused) video.play().catch(() => {});
    scheduleHits();
  }

  function render() {
    const was = player.classList.contains("is-playing");
    if (was !== playing) syncBackground();
    player.classList.toggle("is-playing", playing);
    playBtn.setAttribute("aria-pressed", String(playing));
    playBtn.setAttribute("aria-label", playing ? "Pausar música" : "Reproducir música");
  }

  function play() {
    if (!spotify) { wantPlay = true; return; }
    if (started) spotify.resume();
    else { started = true; spotify.play(); }
  }

  window.onSpotifyIframeApiReady = (api) => {
    const el = document.getElementById("spotify-embed");
    el.textContent = "";
    const target = document.createElement("div");
    el.appendChild(target);
    api.createController(target, { uri: TRACK, width: "100%", height: 80, theme: "dark" }, (ctrl) => {
      spotify = ctrl;
      // Spotify crea el iframe con loading="lazy": lo forzamos a cargar siempre.
      const frame = el.querySelector("iframe");
      if (frame) frame.loading = "eager";
      ctrl.addListener("ready", () => {
        if (wantPlay) { wantPlay = false; play(); }
      });
      ctrl.addListener("playback_update", (e) => {
        const d = e.data;
        playing = !d.isPaused;
        if (!d.isPaused || d.position > 0) started = true;
        // Al terminar, vuelve a empezar
        if (d.isPaused && d.duration && d.position >= d.duration - 500) {
          ctrl.seek(0);
          ctrl.resume();
        }
        render();
      });
    });
  };

  playBtn.addEventListener("click", () => {
    if (playing && spotify) spotify.pause();
    else play();
  });

  foldBtn.addEventListener("click", () => {
    const folded = player.classList.toggle("is-folded");
    foldBtn.setAttribute("aria-expanded", String(!folded));
    foldBtn.setAttribute("aria-label", folded ? "Mostrar reproductor de Spotify" : "Ocultar reproductor de Spotify");
  });

  /* ---------- Copiar usuario de Discord ---------- */
  let toastTimer;
  const showToast = (msg) => {
    toast.textContent = msg;
    toast.classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("is-on"), 1800);
  };
  document.getElementById("copy-discord").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText("ReeZquiuT");
      showToast("Usuario de Discord copiado");
    } catch {
      showToast("Mi Discord: ReeZquiuT");
    }
  });

  /* ---------- Entrada ---------- */
  const closeGate = () => gate.classList.add("is-hidden");
  document.getElementById("enter").addEventListener("click", () => {
    closeGate();
    play();
  });
  document.getElementById("enter-silent").addEventListener("click", closeGate);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !gate.classList.contains("is-hidden")) closeGate();
  });
})();
