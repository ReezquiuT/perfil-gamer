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

  /* ---------- Despliegue de juegos (reversible) ---------- */
  const unfolds = [...document.querySelectorAll(".unfold")];
  unfolds.forEach((el, i) => el.style.setProperty("--d", String(i % 3)));
  const io2 = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        // Se despliega al entrar; se recoge solo si sale por abajo (al volver hacia arriba)
        if (e.isIntersecting) e.target.classList.add("is-visible");
        else if (e.boundingClientRect.top > 0) e.target.classList.remove("is-visible");
      }
    },
    { threshold: 0.12 }
  );
  unfolds.forEach((el) => io2.observe(el));

  /* ---------- Cráneo 3D + mordida ---------- */
  const skull = document.getElementById("skull");
  const bg = document.querySelector(".bg");
  const bite = document.getElementById("mordida");
  const root = document.documentElement;
  const main = skull.querySelector(".stack--main");

  // Capas de glitch: copias de la capa principal (comparten la variable --jaw)
  ["stack--r", "stack--c", "stack--slice"].forEach((cls) => {
    const c = main.cloneNode(true);
    c.className = "stack " + cls;
    skull.appendChild(c);
  });

  // Grosor falso: siluetas oscuras apiladas en Z, se notan al girar de canto
  const depth = document.getElementById("skull-depth");
  for (let i = 1; i <= 7; i++) {
    const img = document.createElement("img");
    img.src = "assets/craneo.webp";
    img.alt = "";
    img.style.transform = `translateZ(${-i * 2.5}px)`;
    depth.appendChild(img);
  }

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, v) => {
    const t = clamp((v - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
  const easeIn = (t) => t * t * t;

  let ticking = false;
  let wasClosed = false;

  function update() {
    ticking = false;
    const y = window.scrollY;
    const vh = window.innerHeight;
    const biteTop = bite.offsetTop;
    const biteLen = Math.max(1, bite.offsetHeight - vh);

    // Fase 1: giro mientras recorres el perfil
    const r = clamp(y / Math.max(1, biteTop));
    const re = smooth(0, 1, r);
    let ry = 360 * re;
    let rx = Math.sin(r * Math.PI) * 14;
    let rz = Math.sin(r * Math.PI * 2) * 4;
    let s = 1 + 0.12 * re;

    // Fase 2: la mordida
    const b = clamp((y - biteTop) / biteLen);
    const zoom = smooth(0, 0.42, b);
    s += 1.3 * zoom;
    // La boca está en ~(33%, 56%) del cráneo: la llevamos al centro de la pantalla
    const tx = 17 * s * zoom;
    const ty = -6 * s * zoom;

    const open = -12 * smooth(0.26, 0.42, b);
    const close = 50 * easeIn(clamp((b - 0.42) / 0.1));
    const jaw = open + close;

    const black = smooth(0.5, 0.6, b) * (1 - 0.65 * smooth(0.72, 1, b));
    const fade = 1 - smooth(0.58, 0.66, b);
    const gullet = smooth(0.62, 0.9, b);

    skull.style.setProperty("--ry", ry.toFixed(2) + "deg");
    skull.style.setProperty("--rx", rx.toFixed(2) + "deg");
    skull.style.setProperty("--rz", rz.toFixed(2) + "deg");
    skull.style.setProperty("--s", s.toFixed(3));
    skull.style.setProperty("--tx", tx.toFixed(2) + "%");
    skull.style.setProperty("--ty", ty.toFixed(2) + "%");
    skull.style.setProperty("--jaw", jaw.toFixed(2) + "deg");
    skull.style.setProperty("--fade", fade.toFixed(3));
    depth.style.opacity = (1 - smooth(0.2, 0.3, b)).toFixed(3);
    root.style.setProperty("--black", black.toFixed(3));
    root.style.setProperty("--gullet", gullet.toFixed(3));

    // Golpe de glitch al cerrar (y al abrir de nuevo si regresas)
    const closed = b > 0.5;
    if (closed !== wasClosed) {
      wasClosed = closed;
      bg.classList.remove("is-hit");
      void bg.offsetWidth;
      bg.classList.add("is-hit");
      setTimeout(() => bg.classList.remove("is-hit"), 450);
    }
  }

  if (!reduceMotion) {
    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    update();
  }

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

  /* ---------- Música por sección (reproductor oficial de Spotify) ----------
     Cada .zone trae su canción en data-track; si no trae, sigue la anterior.
     Sin sesión en Spotify suena una muestra de ~30 s. Spotify no permite
     controlar el volumen, así que el cambio entre canciones es un corte. */
  const TRACKS = {
    "spotify:track:3xd4GVGAuzJGdVZLEKvWea": ["Lost", "CRIM3S"],
    "spotify:track:25taNuVk3salxGK8Odlxzl": ["The Mark", "Olivier Deriviere"],
    "spotify:track:3RrLvcqEb2Ke9J8SLPpdNk": ["Concrete Halls", "C418"],
  };
  const FIRST_URI = "spotify:track:3xd4GVGAuzJGdVZLEKvWea";

  const player = document.getElementById("player");
  const playBtn = document.getElementById("play");
  const gate = document.getElementById("gate");
  const trackName = player.querySelector(".player__track b");
  const trackArtist = player.querySelector(".player__track span");
  const songNote = document.querySelector(".song__note");

  let spotify = null;
  let playing = false;
  let wantPlay = false; // se pidió reproducir antes de que cargara el reproductor
  let started = false;
  let currentUri = FIRST_URI;

  const startOrResume = (ctrl) => {
    if (started) ctrl.resume();
    else { started = true; ctrl.play(); }
  };

  function render() {
    player.classList.toggle("is-playing", playing);
    playBtn.setAttribute("aria-pressed", String(playing));
    playBtn.setAttribute("aria-label", playing ? "Pausar música" : "Reproducir música");
  }

  function renderTrack() {
    const [name, artist] = TRACKS[currentUri] || ["", ""];
    trackName.textContent = name;
    trackArtist.textContent = artist;
    if (songNote) songNote.textContent = `${artist} · ${name}`;
  }

  function play() {
    if (!spotify) { wantPlay = true; return; }
    startOrResume(spotify);
  }

  function switchTrack(uri) {
    if (uri === currentUri) return;
    currentUri = uri;
    renderTrack();
    if (!spotify) return;
    const wasPlaying = playing;
    started = false;
    spotify.loadUri(uri);
    // Solo seguimos sonando si ya estaba sonando: si la pausaron, se respeta
    if (wasPlaying) setTimeout(() => startOrResume(spotify), 350);
  }

  window.onSpotifyIframeApiReady = (IFrameAPI) => {
    const el = document.getElementById("spotify-embed");
    el.innerHTML = "<div></div>";
    IFrameAPI.createController(el.firstChild, { uri: currentUri, width: "100%", height: 152 }, (ctrl) => {
      spotify = ctrl;
      // Spotify crea el iframe con loading="lazy": fuera de pantalla el navegador
      // no carga la canción nueva y sigue sonando la anterior. Lo forzamos a cargar.
      const frame = el.querySelector("iframe");
      if (frame) frame.loading = "eager";
      ctrl.addListener("ready", () => {
        if (wantPlay) { wantPlay = false; startOrResume(ctrl); }
      });
      ctrl.addListener("playback_update", (e) => {
        const d = e.data || {};
        const ended = d.isPaused && d.duration > 0 && d.position >= d.duration - 800;
        if (ended) {
          // Repetir en bucle
          ctrl.seek(0);
          ctrl.resume();
          return;
        }
        if (!d.isPaused) started = true;
        playing = !d.isPaused;
        render();
      });
    });
  };

  playBtn.addEventListener("click", () => {
    if (!spotify) { wantPlay = !wantPlay; return; }
    if (!started) startOrResume(spotify);
    else spotify.togglePlay();
  });

  /* ---------- Tema de cada sección ---------- */
  const zones = [...document.querySelectorAll(".zone")];
  let zoneTicking = false;

  function interference() {
    bg.classList.remove("is-switch");
    void bg.offsetWidth;
    bg.classList.add("is-switch");
    setTimeout(() => bg.classList.remove("is-switch"), 500);
  }

  function checkZone() {
    zoneTicking = false;
    let theme = "combate";
    let uri = FIRST_URI;
    const line = window.innerHeight * 0.55;
    for (const z of zones) {
      if (z.getBoundingClientRect().top < line) {
        theme = z.dataset.theme;
        if (z.dataset.track) uri = z.dataset.track;
      }
    }
    if (root.dataset.theme !== theme) {
      root.dataset.theme = theme;
      interference();
    }
    switchTrack(uri);
  }

  window.addEventListener("scroll", () => {
    if (!zoneTicking) { zoneTicking = true; requestAnimationFrame(checkZone); }
  }, { passive: true });
  renderTrack();
  checkZone();

  /* ---------- Pantalla de entrada ---------- */
  const closeGate = () => {
    if (gate.classList.contains("is-hidden")) return;
    gate.classList.add("is-hidden");
    startCounters();
    document.querySelectorAll(".hero.reveal").forEach((el) => el.classList.add("is-visible"));
  };
  document.getElementById("enter").addEventListener("click", () => {
    closeGate();
    play();
  });
  document.getElementById("enter-silent").addEventListener("click", closeGate);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !gate.classList.contains("is-hidden")) closeGate();
  });
})();
