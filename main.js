(() => {
  const VIDEO_ID = "rksuIKZm2U4"; // Prey · Hensonn (canal oficial Hensonn - Topic)

  const gate = document.getElementById("gate");
  const music = document.querySelector(".music");
  const playBtn = document.getElementById("play");
  const volume = document.getElementById("volume");
  const toast = document.getElementById("toast");

  /* ---------- Música: reproductor oficial de YouTube ----------
     El reproductor se ve (200×200, como pide YouTube) y lo controlamos con su API. */
  let yt = null;
  let ready = false;
  let wantPlay = false;
  let playing = false;

  function render() {
    music.classList.toggle("is-playing", playing);
    playBtn.setAttribute("aria-pressed", String(playing));
    playBtn.setAttribute("aria-label", playing ? "Pausar música" : "Reproducir música");
  }

  function play() {
    if (!ready) { wantPlay = true; return; }
    yt.setVolume(Number(volume.value));
    yt.playVideo();
  }

  window.onYouTubeIframeAPIReady = () => {
    yt = new YT.Player("yt", {
      width: 200,
      height: 200,
      videoId: VIDEO_ID,
      playerVars: { loop: 1, playlist: VIDEO_ID, playsinline: 1, rel: 0, controls: 1 },
      events: {
        onReady: () => {
          ready = true;
          yt.setVolume(Number(volume.value));
          if (wantPlay) { wantPlay = false; yt.playVideo(); }
        },
        onStateChange: (e) => {
          playing = e.data === YT.PlayerState.PLAYING || e.data === YT.PlayerState.BUFFERING;
          render();
        },
      },
    });
  };
  const s = document.createElement("script");
  s.src = "https://www.youtube.com/iframe_api";
  document.head.appendChild(s);

  playBtn.addEventListener("click", () => {
    if (playing && ready) yt.pauseVideo();
    else play();
  });
  volume.addEventListener("input", () => {
    if (ready) yt.setVolume(Number(volume.value));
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
