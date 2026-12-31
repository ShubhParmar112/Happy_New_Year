/* app.js: the opening, the sound, replay, and keeping picture and music together. */
(() => {
  const $ = (id) => document.getElementById(id);
  const stage = $('stage'), opening = $('opening'), begin = $('begin'), mute = $('mute'), replay = $('replay'), audio = $('score');
  const film = window.createFilm($('sky'), stage);
  const exporting = new URLSearchParams(location.search).has('export');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const ready = Promise.all([document.fonts.load('40px Gloock', '2027'), document.fonts.load('20px Newsreader'), document.fonts.load('40px Caveat')])
    .catch(() => {}) // without the web fonts the system serif is used
    .then(() => { film.ready(); film.resize(); });

  // the video export drives the film itself, one frame at a time
  if (exporting) {
    document.documentElement.classList.add('is-exporting');
    window.film = film;
    window.filmReady = ready;
    return;
  }
  window.film = film; // handy for tests

  let mode = 'opening'; // opening, waiting (for the sound), playing, ended
  let first = true;
  let idleTime = 0;
  let t = 0;
  let last = 0;

  function tick(ms) {
    requestAnimationFrame(tick);
    const dt = Math.min(0.1, (ms - last) / 1000 || 0);
    last = ms;
    if (document.hidden) return;
    if (mode === 'opening') {
      if (!still || !idleTime) film.idle((idleTime += dt));
      return;
    }
    if (mode !== 'playing') return;
    t += dt;
    // The music is the master clock. Small drifts are eased out, large ones are corrected at once.
    if (!audio.paused && !audio.ended && audio.readyState > 2) {
      const off = audio.currentTime - t;
      if (off > 0.35) t = audio.currentTime;
      else if (off < -0.35) audio.currentTime = t;
      else t += Math.max(-dt * 0.5, off * 0.06);
    }
    if (first && t < film.FADE) film.idle(idleTime, t / film.FADE);
    else film.seek(t);
    if (t >= film.DURATION) end();
  }

  async function play() {
    mode = 'waiting';
    t = 0;
    if (!first) film.seek(0);
    replay.hidden = true;
    audio.currentTime = 0;
    // If the sound is missing or blocked, the film carries on in silence.
    await Promise.race([audio.play().catch(() => {}), new Promise((r) => gsap.delayedCall(1.2, r))]);
    mode = 'playing';
  }

  function end() {
    mode = 'ended';
    first = false;
    replay.hidden = false;
  }

  begin.addEventListener('click', () => {
    begin.disabled = true;
    mute.hidden = audio.error !== null;
    gsap.to(opening, {
      autoAlpha: 0, duration: film.FADE, ease: 'sine.inOut',
      onComplete: () => { opening.remove(); stage.focus({ preventScroll: true }); },
    });
    play();
  });

  replay.addEventListener('click', () => { play(); stage.focus({ preventScroll: true }); });

  mute.addEventListener('click', () => {
    audio.muted = !audio.muted;
    mute.setAttribute('aria-pressed', String(audio.muted));
    mute.setAttribute('aria-label', audio.muted ? 'Turn sound on' : 'Turn sound off');
  });
  audio.addEventListener('error', () => { mute.hidden = true; });

  // If she switches apps, everything waits for her.
  document.addEventListener('visibilitychange', () => {
    if (mode !== 'playing') return;
    if (document.hidden) audio.pause();
    else audio.play().catch(() => {});
  });

  addEventListener('resize', () => film.resize());
  ready.then(() => requestAnimationFrame(tick));
})();
