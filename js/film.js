/*
 * film.js: the central timeline. Everything that moves is tweened here, in one GSAP
 * timeline of exactly 45 seconds. The website plays it; the video export steps through it.
 *
 *  0  Scene 1  The midnight meeting        18  the lantern leaves their hands
 *  8  Scene 2  Lighting our little wish    29  Scene 4  The New Year reveal
 * 12  the flame catches                    36  Scene 5  A message from Shubh
 * 17  Scene 3  Letting our wishes fly      45  end
 *
 * The music has one bar every 3 seconds, so 12, 18, 30 and 36 all land on a downbeat.
 */
(() => {
  const DURATION = 45;
  const SCENES = [0, 8, 17, 29, 36];
  const FADE = 0.7; // the film stays black this long, which is when the opening screen fades away

  function initialState() {
    return {
      black: 1, vignette: 0, stars: 0, moon: 0, clouds: 0, motes: 0,
      night: 0.85, // how strongly the night colours the pair
      above: 0, // 0 = moonlight from above, 1 = golden light from the heart
      heInFront: 0, // 1 = Shubh is drawn over Mannat, as in the Cosytales hug
      follow: 0, // 1 = the camera follows the lantern
      cam: { x: 0, y: -600, span: 380, ay: 0.5 },
      shubh: { x: -80, flip: 1, head: 6, lookX: 0.3, lookY: 1.6, seed: 0.3 },
      mannat: { x: 80, flip: -1, head: 7, lookX: 0.3, lookY: 1.6, seed: 2.1 },
      lantern: { x: 0, y: -1.5, tilt: 0, size: 1, lit: 0, flame: 0, alpha: 1 },
      wish: { show: 0, travel: 0, heart: 0, year: 0, small: 0, beat: 0 },
    };
  }

  function createFilm(canvas, stage) {
    const { gsap } = window;
    const scene = window.Scene.createScene(canvas, window.CHARACTERS);
    const S = initialState();
    // give both the full set of pose values so every one can be tweened
    S.shubh = { ...window.Scene.REST, ...S.shubh };
    S.mannat = { ...window.Scene.REST, ...S.mannat };
    const both = [S.shubh, S.mannat];
    const $ = (q) => stage.querySelector(q);
    const $$ = (q) => [...stage.querySelectorAll(q)];

    const tl = gsap.timeline({ paused: true, defaults: { ease: 'sine.inOut' } });
    const to = (target, at, end, vars) => tl.to(target, { duration: end - at, ...vars }, at);

    // ── Scene 1 · The midnight meeting (0 to 8) ─────────────────────────────
    to(S, FADE, 2.9, { black: 0, ease: 'sine.out' });
    to(S, 0.9, 6.5, { stars: 1, ease: 'power1.in' });
    to(S, 1.4, 4.5, { moon: 1, clouds: 1 });
    to(S.cam, 1.2, 6, { y: -66, ay: 0.64, ease: 'power2.inOut' });
    to(S.cam, 1.2, 8, { span: 284, ease: 'sine.inOut' });
    to(S, 4, 7, { motes: 0.55 });
    tl.fromTo($('.line'), { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 1.3, ease: 'power2.out' }, 3.9);
    to($('.line'), 6.9, 7.8, { autoAlpha: 0, y: -8, ease: 'power1.in' });
    // they look up from the lantern, at each other
    to(S.shubh, 6.3, 7.1, { head: -1, lookX: 1, lookY: -0.2 });
    to(S.mannat, 6.6, 7.4, { head: -1, lookX: 1, lookY: -0.2 });

    // ── Scene 2 · Lighting our little wish (8 to 17) ────────────────────────
    to(both, 7.9, 8.2, { walk: 1 });
    to(S.shubh, 8, 9.2, { x: -63 });
    to(S.mannat, 8, 9.2, { x: 63 });
    to(both, 9, 9.35, { walk: 0 });
    to(both, 8.7, 9.7, { head: 5, lookX: 0.4, lookY: 1.6 });
    to(both, 9.1, 9.9, { lean: 11, armF: 34, ease: 'power2.inOut' });
    to(both, 9.5, 10, { grip: 1 });
    to(S.lantern, 10.1, 11.5, { y: -26, ease: 'power2.inOut' });
    to(both, 10.1, 11.4, { lean: 1.5, ease: 'power2.inOut' });
    to(both, 10.3, 11.5, { head: 2, lookX: 0.8, lookY: 0.9 });
    to(S.cam, 8, 10.4, { span: 232, y: -58, ay: 0.6 });
    // close on the lantern
    to(S.cam, 10.4, 12.2, { span: 104, y: -50, ay: 0.52, ease: 'power2.inOut' });
    tl.to(S.lantern, { flame: 1, duration: 0.9, ease: 'back.out(2.2)' }, 12);
    to(S.lantern, 12.25, 14.6, { lit: 1, ease: 'power1.inOut' });
    to(S, 12.3, 14.5, { motes: 1 });
    // close on their faces while they wish
    to(S.cam, 13, 14.7, { span: 184, y: -64, ay: 0.52, ease: 'power2.inOut' });
    to(both, 12.5, 13.3, { head: 0, lookX: 1.1, lookY: 0.4 });
    to(S.mannat, 14.1, 14.35, { closed: 1 });
    to(S.shubh, 14.35, 14.6, { closed: 1 });
    to(both, 14.1, 14.9, { head: 4 });
    to(both, 15.7, 15.95, { closed: 0 });
    to(S.mannat, 15.8, 16.1, { joy: 1 });
    to(both, 15.6, 16.3, { head: -2, lookX: 1.2, lookY: -0.5 });
    to(S.cam, 15.9, 18.2, { span: 250, y: -72, ay: 0.58, ease: 'power2.inOut' });

    // ── Scene 3 · Letting our wishes fly (17 to 29) ─────────────────────────
    to(S.lantern, 16.9, 17.4, { y: -23 });
    to(S.lantern, 17.4, 18.1, { y: -37, ease: 'power1.in' });
    to(both, 17.3, 18.1, { gaze: 1, lean: -1 });
    to(both, 17.95, 18.25, { grip: 0, armF: -48, ease: 'none' });
    tl.to(S.lantern, { y: -960, duration: 10.9, ease: 'power1.in' }, 18.1);
    tl.to(S.lantern, { keyframes: { x: [0, 5, -7, 6, -4, 0], tilt: [0, 3, -4, 3, -2, 0], easeEach: 'sine.inOut' }, duration: 10.9, ease: 'none' }, 18.1);
    to(both, 18.7, 20.2, { armF: 0 });
    // closer, and hand in hand
    to(both, 20.1, 20.3, { walk: 0.6 });
    to(S.shubh, 20.2, 21.3, { x: -46 });
    to(S.mannat, 20.2, 21.3, { x: 46 });
    to(both, 21.1, 21.4, { walk: 0 });
    to(both, 21.4, 22.4, { lean: 3 });
    to(S.cam, 18.2, 21.6, { span: 292, y: -112, ay: 0.55 });
    to(S, 21.2, 24.2, { follow: 1, ease: 'power1.inOut' });
    to(S.cam, 21.6, 26.5, { span: 206, ay: 0.46 });
    to(S, 22, 25, { moon: 0 });
    to(S.lantern, 24.6, 29.2, { size: 0.09, ease: 'power1.inOut' });

    // ── Scene 4 · The New Year reveal (29 to 36) ────────────────────────────
    to(S.wish, 28.7, 29.4, { show: 1 });
    to(S.lantern, 28.9, 29.5, { alpha: 0 });
    to(S.wish, 28.9, 30, { travel: 1 });
    to(S.wish, 29.2, 30.5, { heart: 1, ease: 'power2.out' });
    // the camera comes back down to the two of them, small under the sky
    tl.set(S.cam, { x: 0 }, 29);
    to(S, 29, 31.8, { follow: 0, ease: 'power2.inOut' });
    to(S.cam, 29, 32, { y: 0, ay: 0.925, span: 476, ease: 'power2.inOut' });
    to(S, 29.5, 31.5, { above: 1, night: 0.38 });
    for (const beat of [30.35, 31.1]) tl.to(S.wish, { keyframes: { beat: [0, 1, 0.25, 0.7, 0] }, duration: 0.7, ease: 'none' }, beat);
    to(S.wish, 31.5, 33.1, { year: 1, ease: 'power1.inOut' });
    tl.fromTo($('.card__title'), { autoAlpha: 0, scale: 0.95 }, { autoAlpha: 1, scale: 1, duration: 1.5, ease: 'power2.out' }, 32.5);
    tl.fromTo($('.card__name'), { autoAlpha: 0, scale: 0.95 }, { autoAlpha: 1, scale: 1, duration: 1.4, ease: 'power2.out' }, 33.1);
    to([$('.card__title'), $('.card__name')], 35.3, 36, { autoAlpha: 0, ease: 'power1.in' });

    // ── Scene 5 · A message from Shubh (36 to 45) ───────────────────────────
    to(S.wish, 35.4, 36.9, { small: 1, ease: 'power1.inOut' });
    $$('.letter [data-in]').forEach((el, i) => {
      tl.fromTo(el, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.9, ease: 'power2.out' }, 36 + i * 0.4);
    });
    tl.fromTo($('.letter__sign'), { clipPath: 'inset(-40% 100% -40% -10%)' }, { clipPath: 'inset(-40% -10% -40% -10%)', duration: 1.3, ease: 'power1.inOut' }, 38.7);
    // under it, they step in, hug and kiss: the same poses as the end of Cosytales
    to(both, 38, 39.2, { gaze: 0, head: 0, lookX: 1, lookY: 0 });
    to(both, 38.5, 38.7, { walk: 0.5 });
    to(S.shubh, 38.6, 39.6, { x: -42 });
    to(S.mannat, 38.6, 39.6, { x: 42 });
    to(both, 39.4, 39.6, { walk: 0 });
    to(both, 39.3, 40.5, { lean: 9, armF: -50, armB: -14, ease: 'power2.inOut' });
    tl.set(S, { heInFront: 1 }, 39.6);
    to(both, 40.2, 40.6, { closed: 1 });
    // then they tip their heads up and kiss
    to(S.shubh, 40.8, 41.5, { x: -31.5, lean: 9, head: -20, lookX: 1, lookY: 0, ease: 'power2.inOut' });
    to(S.mannat, 40.8, 41.5, { x: 31.5, lean: 9, head: -20, lookX: 1, lookY: 0, ease: 'power2.inOut' });
    to(both, 40.9, 41.3, { pucker: 1 });
    for (const beat of [37.5, 39, 40.5, 42, 43.5]) tl.to(S.wish, { keyframes: { beat: [0, 1, 0.25, 0.7, 0] }, duration: 0.8, ease: 'none' }, beat);
    // the edges fade into the night; her letter stays lit
    to(S, 42.6, DURATION, { vignette: 1 });

    if (Math.abs(tl.duration() - DURATION) > 0.001) throw new Error(`The film is ${tl.duration()}s, expected ${DURATION}s`);

    // Walk the timeline once so sparks know where the lantern was when they left it.
    const RATE = 30;
    const path = [];
    for (let i = 0; i <= DURATION * RATE; i++) {
      tl.time(i / RATE, true);
      path.push({ x: S.lantern.x, y: S.lantern.y, size: S.lantern.size });
    }
    const track = (t) => {
      const f = Math.min(path.length - 1.001, Math.max(0, t * RATE));
      const a = path[f | 0], b = path[(f | 0) + 1], k = f % 1;
      return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, size: a.size + (b.size - a.size) * k };
    };

    let spots = null;
    let now = 0;
    function resize(ratio = Math.min(window.devicePixelRatio || 1, 2)) {
      const w = stage.clientWidth, h = stage.clientHeight;
      scene.resize(w, h, ratio);
      const at = (el) => {
        // offsets, not getBoundingClientRect, so tweened transforms don't shift the target
        let x = 0, y = 0, e = el;
        while (e && e !== stage) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; }
        return { x: x + el.offsetWidth / 2, y: y + el.offsetHeight / 2, r: el.offsetWidth / 2 };
      };
      spots = { heart: { x: w / 2, y: h * 0.4, r: Math.min(w * 0.3, h * 0.2) }, year: at($('.card__year')), small: at($('.letter__heart')) };
      draw();
    }
    function draw() { scene.render(S, now, { track, spots }); }
    function seek(t) {
      now = Math.min(DURATION, Math.max(0, t));
      tl.time(now);
      draw();
    }
    /** The quiet sky behind the opening button; `fade` takes it to black. */
    function idle(t, fade = 0) {
      const O = initialState();
      Object.assign(O, { black: 0.15 + 0.85 * fade, stars: 0.75, clouds: 0.8 });
      O.cam = { x: 0, y: -430, span: 300, ay: 0.5 };
      O.lantern.alpha = 0;
      O.shubh.x = -9999; // out of shot, so tall phones don't give the surprise away
      O.mannat.x = 9999;
      scene.render(O, t, { track, spots });
    }
    tl.time(0, true);
    return { DURATION, SCENES, FADE, seek, idle, resize, state: S, ready: () => scene.writeYear(getComputedStyle($('.card__title')).fontFamily), get time() { return now; } };
  }

  window.createFilm = createFilm;
})();
