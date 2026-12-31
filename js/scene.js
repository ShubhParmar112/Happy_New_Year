/*
 * scene.js: draws one frame of the film.
 * Every frame depends only on the state object and the time t, never on the clock or
 * Math.random, so the website and the exported video are identical.
 *
 * World units are the characters' own SVG units (each stands in a 100 x 120 box).
 * The ground is y = 0 and up is negative.
 */
(() => {
  const TAU = Math.PI * 2;
  const RAD = Math.PI / 180;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const smooth = (k) => k * k * (3 - 2 * k);
  // the one expression Cosytales doesn't have: small lips at the front of the face, for the kiss
  const LIPS = new Path2D('M73 56.2C77.4 54.6 80 57.4 77.4 59.4C80 60.8 78 64.4 73.2 63C74.4 60.8 74.4 58.4 73 56.2Z');
  const HEART = new Path2D('M12 21s-7.5-4.6-9.6-9.2C.9 8.5 2.8 4.5 6.6 4.5c2.2 0 3.6 1.2 4.4 2.6.8-1.4 2.2-2.6 4.4-2.6 3.8 0 5.7 4 4.2 7.3C19.5 16.4 12 21 12 21z');

  /** Seeded random numbers: the same sky every time. */
  function seeded(seed) {
    return () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
      return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ── characters ────────────────────────────────────────────────────────────

  function parseTransform(str) {
    const m = new DOMMatrix();
    for (const [, fn, args] of (str || '').matchAll(/(\w+)\(([^)]*)\)/g)) {
      const n = args.trim().split(/[\s,]+/).map(Number);
      if (fn === 'translate') m.translateSelf(n[0], n[1] || 0);
      else if (fn === 'scale') m.scaleSelf(n[0], n[1] ?? n[0]);
      else if (fn === 'rotate') m.translateSelf(n[1] || 0, n[2] || 0).rotateSelf(n[0]).translateSelf(-(n[1] || 0), -(n[2] || 0));
    }
    return m;
  }

  function shapePath(el) {
    const n = (k) => Number(el.getAttribute(k) || 0);
    const p = new Path2D();
    if (el.tagName === 'path') return new Path2D(el.getAttribute('d'));
    if (el.tagName === 'circle') p.arc(n('cx'), n('cy'), n('r'), 0, TAU);
    else if (el.tagName === 'ellipse') p.ellipse(n('cx'), n('cy'), n('rx'), n('ry'), 0, 0, TAU);
    else if (el.tagName === 'rect') {
      const [x, y, w, h, r] = ['x', 'y', 'width', 'height', 'rx'].map(n);
      p.moveTo(x + r, y);
      p.arcTo(x + w, y, x + w, y + h, r);
      p.arcTo(x + w, y + h, x, y + h, r);
      p.arcTo(x, y + h, x, y, r);
      p.arcTo(x, y, x + w, y, r);
      p.closePath();
    }
    return p;
  }

  /** Turns the original SVG into a list the canvas can draw. Geometry and colours are untouched. */
  function parseCharacter(svgText) {
    const walk = (el) => {
      const node = {
        part: [...el.classList].map((c) => c.replace('char__', '')),
        m: el.hasAttribute('transform') ? parseTransform(el.getAttribute('transform')) : null,
        opacity: Number(el.getAttribute('opacity') ?? 1),
      };
      if (el.tagName === 'g' || el.tagName === 'svg') node.kids = [...el.children].map(walk);
      else {
        const a = (k) => el.getAttribute(k);
        node.path = shapePath(el);
        node.fill = a('fill') === 'none' ? null : a('fill');
        node.fillOpacity = Number(a('fill-opacity') ?? 1);
        node.stroke = a('stroke');
        node.width = Number(a('stroke-width') ?? 1);
        node.cap = a('stroke-linecap') || 'butt';
        node.join = a('stroke-linejoin') || 'miter';
        node.dash = (a('stroke-dasharray') || '').split(/[\s,]+/).filter(Boolean).map(Number);
      }
      return node;
    };
    return walk(new DOMParser().parseFromString(svgText, 'image/svg+xml').documentElement);
  }

  const about = (c, x, y, deg, sx = 1, sy = 1) => {
    c.translate(x, y);
    if (deg) c.rotate(deg * RAD);
    if (sx !== 1 || sy !== 1) c.scale(sx, sy);
    c.translate(-x, -y);
  };

  /** How open the eyes are at time t: two deterministic blinks per cycle. */
  function blinkAt(t, seed) {
    const p = (t + seed) % 4.3;
    const near = Math.min(Math.abs(p - 1.2), Math.abs(p - 3.7));
    return clamp(near / 0.09, 0.1, 1);
  }

  const REST = { x: 0, y: 0, lean: 0, head: 0, lookX: 0, lookY: 0, armF: 0, armB: 0, closed: 0, joy: 0, pucker: 0, walk: 0, grip: 0, gaze: 0, flip: 1, seed: 0 };

  function drawCharacter(c, node, pose, t) {
    const parts = {
      shadow: () => false,
      claw: () => false,
      lean: () => about(c, 50, 116, pose.lean),
      'body-wrap': () => body(),
      'hair-back': () => { body(); about(c, 51, 70, pose.head); },
      'head-group': () => about(c, 51, 70, pose.head),
      face: () => c.translate(pose.lookX, pose.lookY),
      'arm-front': () => {
        c.translate(78, 84);
        c.rotate(pose.armF * RAD + 0.165);
        c.scale(pose.stretch || 1, 1);
        c.rotate(-0.165);
        c.translate(-78, -84);
      },
      'arm-back': () => about(c, 22, 80, pose.armB),
      'foot--a': () => foot(0),
      'foot--b': () => foot(Math.PI),
      'eyes-open': () => { c.globalAlpha *= 1 - pose.closed; about(c, 64, 50, 0, 1, blinkAt(t, pose.seed)); },
      'eyes-closed': () => { c.globalAlpha *= pose.closed; },
      'mouth--smile': () => { c.globalAlpha *= (1 - pose.joy) * (1 - pose.pucker); },
      'mouth-open': () => { c.globalAlpha *= pose.joy * (1 - pose.pucker); },
    };
    const phase = (t * TAU) / 0.46;
    const breath = Math.sin(((t + pose.seed) * TAU) / 3.4) * 0.007;
    const body = () => {
      about(c, 50, 114, Math.sin(phase) * 2 * pose.walk, 1 + breath, 1 - breath);
      c.translate(0, -Math.abs(Math.sin(phase)) * 1.6 * pose.walk);
    };
    const foot = (o) => c.translate(0, -Math.max(0, Math.sin(phase + o)) * 3 * pose.walk);

    const visit = (n) => {
      c.save();
      let show = true;
      const animated = n.part.find((p) => parts[p]);
      if (n.m) c.transform(n.m.a, n.m.b, n.m.c, n.m.d, n.m.e, n.m.f);
      if (animated) show = parts[animated]() !== false;
      // the original hides closed eyes and the open mouth with opacity 0; the pose decides here instead
      if (!(animated && n.opacity === 0)) c.globalAlpha *= n.opacity;
      if (show && c.globalAlpha > 0.004) {
        if (n.kids) {
          n.kids.forEach(visit);
          if (n.part.includes('face') && pose.pucker > 0) {
            c.globalAlpha *= pose.pucker;
            c.fillStyle = '#d4636f';
            c.fill(LIPS);
          }
        }
        else {
          if (n.fill) {
            const a = c.globalAlpha;
            c.globalAlpha = a * n.fillOpacity;
            c.fillStyle = n.fill;
            c.fill(n.path);
            c.globalAlpha = a;
          }
          if (n.stroke) {
            c.strokeStyle = n.stroke;
            c.lineWidth = n.width;
            c.lineCap = n.cap;
            c.lineJoin = n.join;
            c.setLineDash(n.dash);
            c.stroke(n.path);
          }
        }
      }
      c.restore();
    };
    visit(node);
  }

  // ── sprites ───────────────────────────────────────────────────────────────

  function sprite(w, h, paint) {
    const el = document.createElement('canvas');
    el.width = w;
    el.height = h;
    paint(el.getContext('2d'), w, h);
    return el;
  }

  const glowSprite = (rgb, stops = [[0, 1], [0.18, 0.55], [0.45, 0.17], [0.75, 0.04], [1, 0]]) =>
    sprite(256, 256, (c) => {
      const g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
      stops.forEach(([o, a]) => g.addColorStop(o, `rgba(${rgb},${a})`));
      c.fillStyle = g;
      c.fillRect(0, 0, 256, 256);
    });

  const cloudSprite = (seed) =>
    sprite(640, 260, (c) => {
      const r = seeded(seed);
      for (let i = 0; i < 46; i++) {
        const k = r();
        const x = 320 + (k - 0.5) * 460;
        const lift = 1 - Math.abs(k - 0.5) * 1.8;
        const rad = 26 + r() * 62 * lift;
        const y = 172 - r() * 78 * lift;
        const g = c.createRadialGradient(x, y - rad * 0.2, 0, x, y, rad);
        g.addColorStop(0, 'rgba(158,174,226,0.13)');
        g.addColorStop(0.6, 'rgba(120,138,204,0.06)');
        g.addColorStop(1, 'rgba(96,114,190,0)');
        c.fillStyle = g;
        c.fillRect(0, 0, 640, 260);
      }
    });

  // ── the world ─────────────────────────────────────────────────────────────

  const WIDE = 1100; // landscape half-width in world units, enough for an ultrawide screen
  function ridge(fn, step = 6) {
    const p = new Path2D();
    p.moveTo(-WIDE, 1600);
    for (let x = -WIDE; x <= WIDE; x += step) p.lineTo(x, fn(x));
    p.lineTo(WIDE, 1600);
    p.closePath();
    return p;
  }
  const farY = (x) => -34 - 22 * Math.sin(x * 0.011 + 1) - 13 * Math.sin(x * 0.027 + 0.4) - 5 * Math.sin(x * 0.071);
  const midY = (x) => {
    const side = smooth(clamp((Math.abs(x + 14) - 50) / 190));
    return 9 - side * 44 - 5 * Math.sin(x * 0.024 + 2) * side;
  };
  const nearY = (x) => Math.max(0, Math.abs(x) - 96) ** 2 * 0.0011;

  function createScene(canvas, sources) {
    const ctx = canvas.getContext('2d', { alpha: false });
    const buf = document.createElement('canvas');
    const btx = buf.getContext('2d');
    const mask = document.createElement('canvas'); // a character's silhouette, so light never spills past the edge
    const mtx = mask.getContext('2d');
    const people = { shubh: parseCharacter(sources.shubh), mannat: parseCharacter(sources.mannat) };

    const gold = glowSprite('255,196,104');
    const cream = glowSprite('255,240,206');
    const cool = glowSprite('168,188,255');
    const amber = glowSprite('255,142,48');
    const ember = glowSprite('255,196,104', [[0, 1], [0.12, 0.9], [0.3, 0.28], [1, 0]]);
    const clouds = [11, 23, 37].map(cloudSprite);

    const farPath = ridge(farY);
    const midPath = ridge(midY);
    const nearPath = ridge(nearY, 4);

    // stars, listed in the order they appear
    const rs = seeded(2027);
    const stars = Array.from({ length: 620 }, () => ({ x: rs(), y: rs(), r: 0.45 + rs() ** 5 * 1.5, w: 0.7 + rs() * 1.9, p: rs() * TAU, warm: rs() < 0.22 }));
    const milky = sprite(900, 900, (c) => {
      const r = seeded(7);
      c.translate(450, 450);
      c.rotate(-0.95);
      const bell = () => (r() + r() + r() - 1.5) / 1.5;
      for (let i = 0; i < 70; i++) {
        const x = (r() - 0.5) * 1100, y = bell() * 95, rad = 60 + r() * 90;
        const g = c.createRadialGradient(x, y, 0, x, y, rad);
        g.addColorStop(0, `rgba(${r() < 0.3 ? '190,160,210' : '130,152,226'},0.05)`);
        g.addColorStop(1, 'rgba(120,140,220,0)');
        c.fillStyle = g;
        c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      }
      for (let i = 0; i < 2100; i++) {
        c.fillStyle = `rgba(226,232,255,${0.08 + r() ** 3 * 0.5})`;
        const d = 0.6 + r() * 0.9;
        c.fillRect((r() - 0.5) * 1200, bell() * 130, d, d);
      }
    });

    const rt = seeded(5);
    const pines = [];
    for (let i = 0; i < 150; i++) {
      const side = i % 2 ? 1 : -1;
      const x = -14 + side * (105 + rt() ** 1.3 * 560);
      const h = 9 + rt() * 15;
      const p = new Path2D();
      for (let k = 0; k < 3; k++) {
        const top = -h + k * h * 0.27, w = h * (0.15 + k * 0.075);
        p.moveTo(0, top);
        p.lineTo(w, top + h * 0.46);
        p.lineTo(-w, top + h * 0.46);
        p.closePath();
      }
      pines.push({ x, y: midY(x) + 1.5, p });
    }
    const village = Array.from({ length: 17 }, () => ({ x: -78 + rt() * 128, y: -1.2 - rt() * 4.2, r: 0.45 + rt() * 0.5, p: rt() * TAU }));
    const grass = Array.from({ length: 1000 }, () => {
      const x = (rt() - 0.5) * 760;
      const depth = rt() ** 1.6;
      return { x, y: nearY(x) + depth * 88, h: (3.2 + rt() * 5.5) * (1 + depth * 1.5), lean: (rt() - 0.5) * 3, p: rt() * TAU, tone: rt(), depth };
    }).sort((a, b) => a.y - b.y);
    const flowers = Array.from({ length: 74 }, () => {
      const x = (rt() - 0.5) * 520;
      return { x, y: nearY(x) + 5 + rt() * 78, r: 0.7 + rt() * 0.75, p: rt() * TAU, gold: rt() < 0.35 };
    });
    const motes = Array.from({ length: 46 }, () => ({ x: (rt() - 0.5) * 300, y: -8 - rt() * 150, r: 1 + rt() * 1.7, a: 5 + rt() * 13, w: 0.25 + rt() * 0.5, p: rt() * TAU, q: rt() * TAU }));
    // {x, y} in world units, d = depth (more than 1 is nearer than the pair), w = width
    const sky = [
      { x: -190, y: -98, d: 0.3, w: 300, i: 0, v: 1.6, a: 0.75 }, { x: 130, y: -124, d: 0.34, w: 350, i: 1, v: 1.2, a: 0.8 }, { x: -20, y: -190, d: 0.4, w: 260, i: 2, v: 1.9, a: 0.55 },
      { x: -120, y: -330, d: 0.75, w: 330, i: 1, v: 2.4, a: 0.9 }, { x: 140, y: -440, d: 0.85, w: 370, i: 0, v: -2, a: 0.95 },
      { x: -110, y: -560, d: 0.9, w: 360, i: 2, v: 2.2, a: 0.95 }, { x: 80, y: -650, d: 1.25, w: 440, i: 1, v: -3, a: 0.8 },
      { x: -90, y: -760, d: 0.95, w: 380, i: 0, v: 2, a: 0.95 }, { x: 150, y: -850, d: 0.85, w: 340, i: 2, v: -2, a: 0.85 }, { x: -40, y: -960, d: 1.2, w: 440, i: 1, v: 2, a: 0.6 },
    ];

    // golden sparks shed by the lantern; each remembers when it was born
    const rp = seeded(99);
    const sparks = Array.from({ length: 250 }, (_, i) => {
      const lighting = i < 44;
      return { born: lighting ? 12 + rp() * 0.8 : 13 + rp() * 16.2, life: 1.6 + rp() * 2.4, vx: (rp() - 0.5) * (lighting ? 34 : 17), vy: lighting ? -8 - rp() * 24 : 3 + rp() * 13, ox: (rp() - 0.5) * 24, oy: -rp() * 34, r: 1 + rp() * 1.7, p: rp() * TAU };
    });

    // the heart in the sky, one unit in radius, as evenly spaced points and as a shape
    const curve = Array.from({ length: 2000 }, (_, i) => {
      const a = (i / 2000) * TAU;
      return [Math.sin(a) ** 3 * 0.96, -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 17 - 0.06];
    });
    const heartEdge = curve.filter((p, i) => {
      const q = curve[(i || 1) - 1];
      curve.walked = (curve.walked || 0) + Math.hypot(p[0] - q[0], p[1] - q[1]);
      return curve.walked > 0.012 ? !(curve.walked = 0) : false;
    });
    const heartShape = new Path2D();
    curve.forEach(([x, y]) => heartShape.lineTo(x, y));
    heartShape.closePath();

    // the thousand wishes: a point, then a heart, then 2027 and a sky of stars, then a small heart
    const rw = seeded(1000);
    const inHeart = (edge) => {
      const [x, y] = heartEdge[Math.floor(rw() * heartEdge.length)];
      const k = edge ? 0.97 + rw() * 0.06 : Math.sqrt(rw()) * 0.93;
      return [x * k, y * k];
    };
    const wishes = Array.from({ length: 1000 }, (_, i) => ({
      star: i % 7 < 2, a: inHeart(i % 2 === 0), b: inHeart(i % 3 !== 0), year: [0, 0],
      sx: rw(), sy: rw(), d: rw(), r: 0.6 + rw() ** 2 * 1.1, w: 1 + rw() * 2.4, p: rw() * TAU, swirl: (rw() - 0.5) * 2,
    }));
    /** Lets "2027" be written in stars, using the display font once it has loaded. */
    let yearFont = 'serif';
    const YEAR_SIZE = 270 / 720; // font size as a share of the width of the spot it fills
    function writeYear(font) {
      yearFont = font;
      const W = 720, H = 300;
      const c = sprite(W, H, (g) => {
        g.font = `${YEAR_SIZE * W}px ${font}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('2027', W / 2, H / 2);
      }).getContext('2d').getImageData(0, 0, W, H).data;
      const on = [];
      for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (c[(y * W + x) * 4 + 3] > 128) on.push([(x - W / 2) / W, (y - H / 2) / W]);
      const r = seeded(3);
      wishes.forEach((w) => { if (on.length) w.year = on[Math.floor(r() * on.length)]; });
    }

    const rk = seeded(14);
    const kisses = Array.from({ length: 11 }, (_, i) => ({
      born: 41.5 + i * 0.3, x: (i % 2 ? 1 : -1) * (26 + rk() * 56), rise: 34 + rk() * 34, r: 0.3 + rk() * 0.26, p: rk() * TAU, tone: ['#ee6a63', '#f6cb7d', '#efc9d3'][i % 3],
    }));

    let vw = 1, vh = 1, dpr = 1;
    function resize(w, h, ratio) {
      vw = w; vh = h; dpr = ratio;
      for (const el of [canvas, buf, mask]) {
        el.width = Math.round(w * ratio);
        el.height = Math.round(h * ratio);
      }
    }

    // ── camera ──
    let cam = null;
    /** Screen mapping for a layer at depth d (0 = infinitely far, 1 = with the pair). */
    function layer(d) {
      const base = Math.min(vw / 300, vh / 360);
      const s = Math.min(vw / cam.span, vh / (cam.span * 1.2));
      const k = base * (s / base) ** d;
      return { k, x: vw / 2 - cam.x * d * k, y: vh * cam.ay - cam.y * d * k };
    }
    const use = (c, l) => c.setTransform(dpr * l.k, 0, 0, dpr * l.k, dpr * l.x, dpr * l.y);
    const flat = (c = ctx) => c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const stamp = (img, x, y, r, a) => {
      if (a <= 0.003 || r <= 0) return;
      ctx.globalAlpha = Math.min(1, a);
      ctx.drawImage(img, x - r, y - r, r * 2, r * 2);
    };

    const flickerAt = (t) => 1 + 0.045 * Math.sin(t * 11.3) + 0.03 * Math.sin(t * 17.9 + 1) + 0.025 * Math.sin(t * 5.1 + 2);

    // ── parts of the picture ──

    function drawSky(S, t) {
      const L = layer(0.34);
      const horizon = L.y;
      const g = ctx.createLinearGradient(0, horizon - vh * 1.15, 0, horizon + vh * 0.04);
      g.addColorStop(0, '#040819');
      g.addColorStop(0.42, '#081033');
      g.addColorStop(0.74, '#111e55');
      g.addColorStop(0.92, '#27346f');
      g.addColorStop(1, '#4a4a80');
      flat();
      ctx.globalAlpha = 1;
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, vw, vh);

      const up = -cam.y * 0.42; // stars slide down gently as the camera climbs
      const m = Math.max(vw, vh) * 1.05;
      ctx.globalAlpha = 0.85 * S.stars;
      ctx.drawImage(milky, vw / 2 - m / 2, vh * 0.32 - m / 2 + up * 0.35, m, m);

      const count = Math.round(clamp((vw * vh) / 1500, 300, stars.length));
      const tall = vh * 1.1;
      const shown = S.stars * (count + 14);
      ctx.fillStyle = '#eef1ff';
      for (let i = 0; i < count && i < shown; i++) {
        const s = stars[i];
        const born = clamp((shown - i) / 14);
        const a = born * (0.62 + 0.38 * Math.sin(t * s.w + s.p)) * (0.45 + s.r * 0.35);
        const x = s.x * vw, y = (s.y * tall + up) % tall;
        if (s.r > 1.05) stamp(s.warm ? cream : cool, x, y, s.r * 6.5 * (1 + (1 - born) * 1.6), a * 0.75);
        ctx.globalAlpha = Math.min(1, a);
        ctx.beginPath();
        ctx.arc(x, y, s.r, 0, TAU);
        ctx.fill();
      }

      if (S.moon > 0) {
        const r = Math.min(vw, vh) * 0.048;
        const x = vw * 0.8, y = vh * 0.115 + up * 0.5;
        stamp(cream, x, y, r * 6, 0.2 * S.moon);
        ctx.globalAlpha = S.moon * 0.95;
        ctx.fillStyle = '#fbf1d8';
        ctx.beginPath();
        ctx.arc(x, y, r, 0.35 * Math.PI, 1.65 * Math.PI, false);
        ctx.bezierCurveTo(x - r * 0.42, y - r * 0.62, x - r * 0.42, y + r * 0.62, x + r * Math.cos(0.35 * Math.PI), y + r * Math.sin(0.35 * Math.PI));
        ctx.fill();
      }
    }

    function drawClouds(S, t, near) {
      for (const c of sky) {
        if (c.d > 1 !== near) continue;
        const l = layer(c.d);
        const w = c.w * l.k, h = w * 0.406;
        const x = l.x + (c.x + t * c.v) * l.k, y = l.y + c.y * l.k;
        if (y > vh + h || y < -h) continue;
        flat();
        ctx.globalAlpha = c.a * S.clouds;
        ctx.drawImage(clouds[c.i], x - w / 2, y - h / 2, w, h);
      }
    }

    function fillLayer(d, path, top, bottom, c0, c1) {
      const l = layer(d);
      if (l.y - 140 * l.k > vh) return null;
      use(ctx, l);
      const g = ctx.createLinearGradient(0, top, 0, bottom);
      g.addColorStop(0, c0);
      g.addColorStop(1, c1);
      ctx.globalAlpha = 1;
      ctx.fillStyle = g;
      ctx.fill(path);
      return l;
    }

    function drawLand(S, t, light) {
      fillLayer(0.34, farPath, -76, 4, '#17235a', '#333f7c');
      // the lake, with the village and the lantern reflected in it
      const l = layer(0.4);
      if (l.y - 20 < vh) {
        use(ctx, l);
        const g = ctx.createLinearGradient(0, 0, 0, 60);
        g.addColorStop(0, '#3d4a86');
        g.addColorStop(0.3, '#1c2a64');
        g.addColorStop(1, '#0b1438');
        ctx.globalAlpha = 1;
        ctx.fillStyle = g;
        ctx.fillRect(-WIDE, 0, WIDE * 2, 900);
        ctx.globalCompositeOperation = 'lighter';
        for (const v of village) {
          const a = 0.7 + 0.3 * Math.sin(t * 1.7 + v.p);
          stamp(gold, v.x, v.y, v.r * 5, a * 0.75);
          stamp(cream, v.x, v.y, v.r * 1.6, a);
          for (let k = 0; k < 4; k++) stamp(gold, v.x + Math.sin(t * 1.4 + v.p + k * 2) * 0.7, 2 - v.y * 0.5 + k * 2.3, 1.5, (0.34 - k * 0.07) * a);
        }
        if (light.power > 0.02) {
          for (let k = 0; k < 16; k++) {
            const w = 2.6 + k * 0.5;
            ctx.globalAlpha = light.power * 0.3 * (1 - k / 17) * (0.7 + 0.3 * Math.sin(t * 3 + k * 1.9));
            ctx.drawImage(gold, light.x * 0.4 - w + Math.sin(t * 1.8 + k) * 1.3, 1 + k * 2.5, w * 2, 2.6);
          }
        }
        ctx.globalCompositeOperation = 'source-over';
      }
      const mid = fillLayer(0.6, midPath, -45, 40, '#0f1945', '#0a1233');
      if (mid) {
        ctx.fillStyle = '#0c153c';
        for (const p of pines) {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.fill(p.p);
          ctx.restore();
        }
      }
    }

    function drawHill(S, t, light) {
      const l = fillLayer(1, nearPath, 0, 130, '#182553', '#070c24');
      if (!l) return;
      const reach = (x, y) => light.power * clamp(1 - Math.hypot(x - light.x, (y - light.y) * 0.8) / 150) ** 1.6;
      if (light.power > 0.01) {
        const spread = clamp(1 + light.y / 260) * light.power;
        ctx.globalCompositeOperation = 'lighter';
        ctx.save();
        ctx.clip(nearPath);
        ctx.globalAlpha = 0.34 * spread;
        ctx.drawImage(gold, light.x - 150, -40, 300, 92);
        ctx.restore();
        ctx.globalCompositeOperation = 'source-over';
      }
      const edge = vw / 2 / l.k + 12;
      ctx.lineCap = 'round';
      for (const b of grass) {
        if (Math.abs(b.x - cam.x) > edge) continue;
        const warm = reach(b.x, b.y);
        const v = b.tone * 16 + (1 - b.depth) * 12;
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = `rgb(${(20 + v + warm * 160) | 0},${(32 + v * 1.2 + warm * 104) | 0},${(74 + v * 1.4 + warm * 8) | 0})`;
        ctx.lineWidth = 0.55 + b.depth * 0.5;
        const sway = b.lean + Math.sin(t * 1.1 + b.p * 0.4 + b.x * 0.03) * 1.1;
        ctx.beginPath();
        ctx.moveTo(b.x, b.y + 1);
        ctx.quadraticCurveTo(b.x + sway * 0.2, b.y - b.h * 0.6, b.x + sway, b.y - b.h);
        ctx.stroke();
      }
      for (const f of flowers) {
        if (Math.abs(f.x - cam.x) > edge) continue;
        const warm = reach(f.x, f.y);
        const x = f.x + Math.sin(t * 1.1 + f.x * 0.03) * 0.9;
        ctx.globalAlpha = 0.5 + warm * 0.5;
        ctx.fillStyle = f.gold ? '#e9cf94' : '#c3cdf3';
        for (let k = 0; k < 5; k++) {
          const a = f.p + (k * TAU) / 5;
          ctx.beginPath();
          ctx.arc(x + Math.cos(a) * f.r, f.y - 4 + Math.sin(a) * f.r * 0.8, f.r * 0.62, 0, TAU);
          ctx.fill();
        }
      }
    }

    const LANTERN = new Path2D('M-13 0C-17 -12 -22.5 -25 -21.5 -36C-20.5 -46 -12 -51.5 0 -51.5C12 -51.5 20.5 -46 21.5 -36C22.5 -25 17 -12 13 0Z');
    const RIBS = new Path2D('M-6.5 1.6C-9 -14 -11.5 -28 -10.5 -38C-9.6 -46 -5 -50.6 0 -51.5M6.5 1.6C9 -14 11.5 -28 10.5 -38C9.6 -46 5 -50.6 0 -51.5M0 2.4L0 -51.5');
    const FLAME = new Path2D('M0 0C-4.4 -1.6 -4.2 -6.4 -1.6 -9.4C-0.6 -10.8 0 -12.4 0.2 -14.4C2.4 -11.6 4.6 -8.4 4 -4.4C3.6 -1.6 2 -0.4 0 0Z');

    function drawLantern(S, t) {
      const n = S.lantern;
      if (n.alpha <= 0) return;
      const l = layer(1);
      const f = flickerAt(t);
      use(ctx, l);
      ctx.save();
      ctx.translate(n.x, n.y);
      ctx.rotate(n.tilt * RAD);
      ctx.scale(n.size, n.size);

      ctx.globalAlpha = n.alpha;
      let g = ctx.createLinearGradient(-22, 0, 22, 0);
      g.addColorStop(0, '#76799f');
      g.addColorStop(0.45, '#b3b1c6');
      g.addColorStop(1, '#6e7199');
      ctx.fillStyle = g;
      ctx.fill(LANTERN);

      if (n.lit > 0) {
        g = ctx.createRadialGradient(0, -9, 1, 0, -17, 45);
        g.addColorStop(0, '#fffbe8');
        g.addColorStop(0.2, '#ffe9ae');
        g.addColorStop(0.5, '#fdc163');
        g.addColorStop(0.8, '#ee9038');
        g.addColorStop(1, '#c4602a');
        ctx.globalAlpha = n.alpha * clamp(n.lit * (0.94 + (f - 1)));
        ctx.fillStyle = g;
        ctx.fill(LANTERN);
      }
      ctx.globalAlpha = n.alpha * 0.32;
      ctx.strokeStyle = n.lit > 0.5 ? '#a8511f' : '#5b5e88';
      ctx.lineWidth = 0.6;
      ctx.stroke(RIBS);
      ctx.globalAlpha = n.alpha * 0.55;
      ctx.stroke(LANTERN);

      // one small heart painted on the paper
      ctx.save();
      ctx.translate(-6, -39);
      ctx.scale(0.5, 0.5);
      ctx.globalAlpha = n.alpha * lerp(0.6, 0.78, n.lit);
      ctx.fillStyle = n.lit > 0.5 ? '#b23a2e' : '#7c4660';
      ctx.fill(HEART);
      ctx.restore();

      // bamboo ring and the flame it carries
      ctx.globalAlpha = n.alpha;
      ctx.fillStyle = n.lit > 0.5 ? '#ffdf9a' : '#3f4270';
      ctx.beginPath();
      ctx.ellipse(0, 0, 13, 2.9, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#8c6440';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#5b4030';
      ctx.fillRect(-3, -1.6, 6, 2.4);
      if (n.flame > 0) {
        ctx.save();
        ctx.translate(0, -1.4);
        ctx.scale(n.flame * (0.95 + 0.07 * Math.sin(t * 9)), n.flame * (f * 1.02));
        ctx.transform(1, 0, Math.sin(t * 6.3) * 0.07, 1, 0, 0);
        ctx.fillStyle = '#ff9a3a';
        ctx.fill(FLAME);
        ctx.scale(0.58, 0.62);
        ctx.fillStyle = '#fffbe6';
        ctx.fill(FLAME);
        ctx.restore();
      }
      ctx.restore();
    }

    function drawGlow(S, t, behind) {
      const n = S.lantern;
      if (n.alpha <= 0 || n.flame <= 0) return;
      const l = layer(1);
      use(ctx, l);
      const f = flickerAt(t);
      const y = n.y - 20 * n.size;
      const far = 1 - n.size; // a small distant lantern still needs to shine
      ctx.globalCompositeOperation = 'lighter';
      if (behind) stamp(amber, n.x, y, (165 * n.lit + 14) * lerp(n.size, 0.42, far) * f, n.alpha * lerp(0.24, 0.6, n.lit));
      else {
        stamp(gold, n.x, y, (62 * n.lit + 10) * lerp(n.size, 0.42, far) * f, n.alpha * lerp(0.2, 0.26, n.lit));
        stamp(cream, n.x, n.y - 9 * n.size, (24 * n.flame) * lerp(n.size, 0.34, far) * f, n.alpha * lerp(0.36, 0.85, far));
      }
      ctx.globalCompositeOperation = 'source-over';
    }

    /** Fills in what the pose leaves open: hands that follow the lantern, eyes that follow the light. */
    function solvePose(who, S) {
      const p = { ...REST, ...S[who] };
      const n = S.lantern;
      const toLocal = (x, y) => [(x - p.x) * p.flip + 50, y - p.y + 117];
      const lean = p.lean * RAD;

      const [gx, gy] = toLocal(n.x - 16.5 * p.flip, n.y - 12);
      const dx = gx - 50, dy = gy - 116; // undo the body's lean
      const lx = dx * Math.cos(lean) + dy * Math.sin(lean) + 50 - 78;
      const ly = -dx * Math.sin(lean) + dy * Math.cos(lean) + 116 - 84;
      const angle = Math.atan2(ly, lx) / RAD - 9.46;
      p.armF = lerp(p.armF, angle, p.grip);
      p.stretch = lerp(1, clamp(Math.hypot(lx, ly) / 18.25, 0.8, 1.35), p.grip);

      const [hx, hy] = toLocal(n.x, n.y - 22 * n.size);
      const sight = Math.atan2(hy - 48, Math.max(12, hx - 52));
      p.head = lerp(p.head, clamp((sight / RAD) * 0.26, -17, 8) - p.lean * 0.5, p.gaze);
      p.lookX = lerp(p.lookX, Math.cos(sight) * 1.3, p.gaze);
      p.lookY = lerp(p.lookY, Math.sin(sight) * 2.7, p.gaze);
      return p;
    }

    function drawPerson(who, S, t, light) {
      const p = solvePose(who, S);
      const l = layer(1);
      if (l.y - 160 * l.k > vh) return;
      // the shadow they cast
      use(ctx, l);
      ctx.globalAlpha = 0.4;
      ctx.fillStyle = '#030612';
      ctx.beginPath();
      ctx.ellipse(p.x + (p.x - light.x) * 0.06 * light.power, 0.4, 27, 3.2, 0, 0, TAU);
      ctx.fill();

      // draw on a clean sheet, light it there, then place it in the scene
      const x0 = Math.max(0, Math.floor((l.x + (p.x - 86) * l.k) * dpr)), x1 = Math.min(buf.width, Math.ceil((l.x + (p.x + 86) * l.k) * dpr));
      const y0 = Math.max(0, Math.floor((l.y + (p.y - 165) * l.k) * dpr)), y1 = Math.min(buf.height, Math.ceil((l.y + (p.y + 9) * l.k) * dpr));
      if (x1 <= x0 || y1 <= y0) return;
      btx.setTransform(1, 0, 0, 1, 0, 0);
      btx.globalCompositeOperation = 'source-over';
      btx.clearRect(x0, y0, x1 - x0, y1 - y0);
      use(btx, l);
      btx.translate(p.x, p.y);
      btx.scale(p.flip, 1);
      btx.translate(-50, -117);
      btx.globalAlpha = 1;
      drawCharacter(btx, people[who], p, t);

      mtx.clearRect(x0, y0, x1 - x0, y1 - y0);
      mtx.drawImage(buf, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0);

      const near = light.power;
      const wash = (mode, g) => {
        btx.globalCompositeOperation = mode;
        btx.fillStyle = g;
        btx.fillRect(p.x - 90, p.y - 170, 180, 185);
      };
      const radial = (r, stops) => {
        const g = btx.createRadialGradient(light.x, light.y, 4, light.x, light.y, r);
        stops.forEach(([o, c]) => g.addColorStop(o, c));
        return g;
      };
      use(btx, l);
      btx.globalAlpha = 1;
      // night multiplies the original colours; lantern light gives them back, a little warmer
      const shade = (warm) => {
        const k = clamp(warm * near);
        const c = [[104, 255], [120, 238], [196, 214]].map(([n, w]) => lerp(lerp(255, n, S.night), w, k) | 0);
        return `rgb(${c})`;
      };
      wash('multiply', radial(175, [[0, shade(1)], [0.3, shade(0.94)], [0.6, shade(0.62)], [1, shade(0.12)]]));
      if (near > 0.01) wash('soft-light', radial(120, [[0, `rgba(255,206,120,${0.46 * near})`], [0.5, `rgba(255,176,84,${0.3 * near})`], [1, 'rgba(255,160,70,0)']]));
      // light from above: the moon, then later the heart in the sky
      const top = btx.createLinearGradient(0, p.y - 140, 0, p.y - 30);
      top.addColorStop(0, S.above > 0.5 ? 'rgba(255,206,128,0.34)' : 'rgba(150,176,255,0.3)');
      top.addColorStop(1, 'rgba(150,176,255,0)');
      wash('screen', top);
      btx.setTransform(1, 0, 0, 1, 0, 0);
      btx.globalCompositeOperation = 'destination-in';
      btx.drawImage(mask, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0);
      btx.globalCompositeOperation = 'source-over';

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.drawImage(buf, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0);
    }

    function drawMotes(S, t, light) {
      if (S.motes <= 0) return;
      const l = layer(1);
      use(ctx, l);
      ctx.globalCompositeOperation = 'lighter';
      for (const m of motes) {
        const x = m.x + Math.sin(t * m.w + m.p) * m.a, y = m.y + Math.cos(t * m.w * 0.8 + m.q) * m.a * 0.7;
        stamp(ember, x, y, m.r, S.motes * (0.35 + 0.65 * Math.sin(t * m.w * 3 + m.q) ** 2) * lerp(0.35, 0.9, light.power));
      }
      ctx.globalCompositeOperation = 'source-over';
    }

    /** The lantern's sparks and trail. `track(t)` says where the lantern was at any moment. */
    function drawSparks(S, t, track) {
      if (t < 12 || S.lantern.alpha <= 0) return;
      const l = layer(1);
      use(ctx, l);
      ctx.globalCompositeOperation = 'lighter';
      if (t > 18.6) {
        for (let k = 1; k < 34; k++) {
          const at = t - k * 0.055;
          if (at < 18.3) break;
          const q = track(at);
          stamp(gold, q.x + Math.sin(at * 5) * 1.4, q.y + 5 * q.size, (9.5 - k * 0.2) * lerp(q.size, 0.5, 0.4), 0.24 * (1 - k / 34) * S.lantern.alpha);
        }
      }
      for (const s of sparks) {
        const age = t - s.born;
        if (age < 0 || age > s.life) continue;
        const q = track(s.born);
        const k = age / s.life;
        const slow = 1 - (1 - k) ** 2;
        const x = q.x + s.ox * q.size + s.vx * slow * lerp(0.5, 1, q.size) + Math.sin(age * 2.4 + s.p) * 2.6;
        const y = q.y + s.oy * q.size + s.vy * slow;
        stamp(ember, x, y, s.r * lerp(0.7, 1, q.size) * 1.5, Math.sin(Math.PI * Math.min(1, k * 1.02)) * (0.6 + 0.4 * Math.sin(t * 9 + s.p)) * S.lantern.alpha);
      }
      ctx.globalCompositeOperation = 'source-over';
    }

    /** spots: where the heart, the year and the small heart sit on screen: {x, y, r}. */
    function drawWishes(S, t, spots) {
      const w = S.wish;
      if (w.show <= 0) return;
      flat();
      const l = layer(1);
      const from = { x: l.x + S.lantern.x * l.k, y: l.y + (S.lantern.y - 20 * S.lantern.size) * l.k };
      const { heart, year, small } = spots;
      const cx = lerp(from.x, heart.x, smooth(w.travel)), cy = lerp(from.y, heart.y, smooth(w.travel));
      const beat = 1 + 0.05 * w.beat;
      const unit = clamp(Math.min(vw, vh) / 540, 0.72, 1.5);
      ctx.globalCompositeOperation = 'lighter';

      const settled = smooth(w.small);
      const big = w.heart * (1 - w.year) ** 2.5;
      stamp(amber, cx, cy, heart.r * (0.5 + 2.1 * w.heart) * beat, w.show * (1 - w.year) * 0.6);
      stamp(cream, cx, cy, heart.r * 0.45 * (1 - w.heart * 0.4), w.show * (1 - w.heart) * 0.95);
      stamp(amber, year.x, year.y, year.r * 1.5, 0.2 * w.year * (1 - w.small));
      stamp(amber, small.x, small.y, small.r * 4.2 * beat, 0.5 * settled);
      ctx.globalCompositeOperation = 'source-over';

      const solid = (x, y, r, a) => {
        if (a <= 0.01) return;
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(r, r);
        const g = ctx.createRadialGradient(-0.2, -0.3, 0, 0, 0, 1.15);
        g.addColorStop(0, '#ffe2a0');
        g.addColorStop(0.45, '#ffb04a');
        g.addColorStop(1, '#e07a30');
        ctx.globalAlpha = a;
        ctx.fillStyle = g;
        ctx.fill(heartShape);
        ctx.restore();
      };
      solid(cx, cy, heart.r * beat * w.heart, 0.94 * w.show * big);
      solid(small.x, small.y, small.r * beat, 0.95 * settled);

      // the sparks land, and the numbers they were drawing come up clear and solid
      const clear = smooth(clamp((w.year - 0.62) / 0.38)) * (1 - smooth(clamp(w.small * 2.5)));
      if (clear > 0) {
        const size = YEAR_SIZE * year.r * 2;
        const g = ctx.createLinearGradient(0, year.y - size * 0.4, 0, year.y + size * 0.4);
        g.addColorStop(0, '#fff3cf');
        g.addColorStop(1, '#f6c365');
        ctx.globalAlpha = clear;
        ctx.fillStyle = g;
        ctx.font = `${size}px ${yearFont}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('2027', year.x, year.y);
      }

      ctx.globalCompositeOperation = 'lighter';
      const stag = (k, d) => smooth(clamp(k * 1.5 - d * 0.5));
      for (const p of wishes) {
        const h = stag(w.heart, p.d), y = stag(w.year, p.d), z = stag(w.small, p.d);
        let x0 = cx + p.a[0] * heart.r * beat * h, y0 = cy + p.a[1] * heart.r * beat * h;
        const arc = Math.sin(Math.PI * y) * p.swirl * vw * 0.13;
        let size = p.r, alpha = 0.55 + 0.45 * Math.sin(t * p.w + p.p);
        if (p.star) {
          x0 = lerp(x0, p.sx * vw, y) + arc;
          y0 = lerp(y0, p.sy * vh * 0.86, y) - Math.abs(arc) * 0.6;
          alpha *= lerp(1, 0.62, y);
          size *= lerp(1, 0.8, y);
        } else {
          x0 = lerp(x0, year.x + p.year[0] * year.r * 2, y) + arc;
          y0 = lerp(y0, year.y + p.year[1] * year.r * 2, y) - Math.abs(arc) * 0.6;
          const arc2 = Math.sin(Math.PI * z) * p.swirl * vw * 0.09;
          x0 = lerp(x0, small.x + p.b[0] * small.r * 1.12 * beat, z) + arc2;
          y0 = lerp(y0, small.y + p.b[1] * small.r * 1.12 * beat, z) + arc2 * 0.5;
          alpha *= lerp(1, 0.5, Math.max(z, clear));
          size *= lerp(1, 0.62, Math.max(z, clear));
        }
        stamp(ember, x0, y0, size * 3.1 * unit, w.show * clamp(h * 1.6) * (0.25 + 0.75 * alpha));
      }
      ctx.globalCompositeOperation = 'source-over';
    }

    /** A few small hearts that float up from the kiss. */
    function drawKiss(t) {
      if (t < kisses[0].born) return;
      use(ctx, layer(1));
      for (const h of kisses) {
        const k = (t - h.born) / 3.2;
        if (k <= 0 || k >= 1) continue;
        ctx.save();
        ctx.translate(h.x * (0.35 + 0.65 * Math.sqrt(k)) + Math.sin(t * 1.6 + h.p) * 2, -88 - k * h.rise);
        ctx.rotate(Math.sin(t * 1.3 + h.p) * 0.2);
        ctx.scale(h.r * clamp(k * 6), h.r * clamp(k * 6));
        ctx.translate(-11, -12.5);
        ctx.globalAlpha = clamp(k * 6) * clamp((1 - k) * 2.4);
        ctx.fillStyle = h.tone;
        ctx.fill(HEART);
        ctx.restore();
      }
    }

    function drawVeil(S) {
      flat();
      const r = Math.hypot(vw, vh) / 2;
      const g = ctx.createRadialGradient(vw / 2, vh / 2, r * lerp(0.55, 0.42, S.vignette), vw / 2, vh / 2, r * 1.04);
      g.addColorStop(0, 'rgba(2,4,16,0)');
      g.addColorStop(1, `rgba(2,4,16,${lerp(0.5, 0.8, S.vignette)})`);
      ctx.globalAlpha = 1;
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, vw, vh);
      if (S.black > 0) {
        ctx.globalAlpha = S.black;
        ctx.fillStyle = '#02040f';
        ctx.fillRect(0, 0, vw, vh);
      }
    }

    function render(S, t, { track, spots }) {
      const n = S.lantern;
      cam = { ...S.cam };
      cam.y = lerp(cam.y, n.y - 26 * n.size, S.follow);
      cam.x = lerp(cam.x, n.x, S.follow) + Math.sin(t * 0.33) * 1.3 * clamp(cam.span / 250);
      const light = { x: n.x, y: n.y - 18 * n.size, power: n.lit * n.alpha * flickerAt(t) * clamp(1.15 + n.y / 520) };
      drawSky(S, t);
      drawClouds(S, t, false);
      drawLand(S, t, { ...light, power: n.lit * n.alpha * clamp(1.3 + n.y / 700) });
      drawHill(S, t, light);
      drawGlow(S, t, true);
      drawLantern(S, t);
      drawKiss(t); // behind them, so no heart covers a face
      for (const who of S.heInFront ? ['mannat', 'shubh'] : ['shubh', 'mannat']) drawPerson(who, S, t, light);
      drawGlow(S, t, false);
      drawMotes(S, t, light);
      drawSparks(S, t, track);
      drawClouds(S, t, true);
      drawWishes(S, t, spots);
      drawVeil(S);
    }

    return { render, resize, writeYear };
  }

  window.Scene = { createScene, parseCharacter, drawCharacter, REST };
})();
