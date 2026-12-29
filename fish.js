// Design fish. On the cover, clicking "Design" turns the orange circle into an orange
// fishbowl: the top drains to a water line and a thin glass outline and rim draw in. The
// goldfish jumps out and falls, and the camera follows it down into the Design page, where
// it drops into that page's bowl and sinks out of sight. Esc or a click skips it; reduced
// motion skips it entirely.
(() => {
  'use strict';
  const KEY = 'fish';
  const SRC = new URL('assets/fish-cutout.png?v=1', document.currentScript?.src || location.href).href;
  const RATIO = 337 / 420;                 // cutout height / width
  const HEAD = 26;                         // the cutout's fish points right and 26deg down
  const LEVEL = -26;                       // water line, in bowl units (bowl radius 50)
  const DESIGN_FRAME = [0xee, 0xe2, 0xe6];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  const clamp01 = t => (t < 0 ? 0 : t > 1 ? 1 : t);
  const seg = (t, a, b) => clamp01((t - a) / (b - a));
  const lerp = (a, b, t) => a + (b - a) * t;
  const inQuad = t => t * t;
  const outQuad = t => 1 - (1 - t) * (1 - t);
  const outCubic = t => 1 - Math.pow(1 - t, 3);
  const inOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const mixRGB = (a, b, t) => `rgb(${a.map((v, i) => Math.round(lerp(v, b[i], t)))})`;
  const norm = a => ((a + 540) % 360) - 180;
  // Once the fish is falling free it keeps one gravity, on the cover and on into Design, so the
  // page swap never shows as a pause. Speeds are px/ms; sideways drift dies away.
  const DRIFT = 400;
  const fall = (f, t) => {
    const e = Math.exp(-t / DRIFT);
    return { ...f, x: f.x + f.vx * DRIFT * (1 - e), y: f.y + f.vy * t + f.g * t * t / 2, vx: f.vx * e, vy: f.vy + f.g * t };
  };
  const gapPx = () => parseFloat(getComputedStyle(document.body).getPropertyValue('--gap')) || 16;

  const sprite = w => {
    const img = document.createElement('img');
    img.className = 'fish-sprite';
    img.src = SRC; img.alt = ''; img.decoding = 'async'; img.draggable = false;
    img.width = Math.round(w); img.height = Math.round(w * RATIO);
    return img;
  };
  // The fish faces left (mirrored) throughout; ang is the screen heading it points along.
  const placeFish = (img, w, x, y, ang, s) => {
    const rot = norm(ang - (180 - HEAD));
    img.style.transform = `translate(${(x - w / 2).toFixed(1)}px, ${(y - w * RATIO / 2).toFixed(1)}px) rotate(${rot.toFixed(1)}deg) scale(${(-s).toFixed(3)}, ${s.toFixed(3)})`;
  };
  const ring = (parent, x, y, size, delay, dur, opacity = 0.55, squash = 1) => {
    const r = document.createElement('span');
    r.className = 'fish-ring';
    r.style.width = `${size}px`; r.style.height = `${size * squash}px`;
    r.style.left = `${x - size / 2}px`; r.style.top = `${y - size * squash / 2}px`;
    parent.appendChild(r);
    r.animate([
      { transform: 'scale(.15)', opacity },
      { transform: 'scale(1)', opacity: 0 },
    ], { duration: dur, delay, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'both' });
    setTimeout(() => r.remove(), delay + dur + 50);
    return r;
  };

  /* ---------- Cover: bowl, jump, fall ---------- */
  const link = document.querySelector('.toc a[href="design/"]');
  if (link && document.querySelector('.cover')) {
    const main = document.querySelector('main');
    const body = document.body;
    let run = null;
    let warmed = false;
    const warm = () => { if (warmed) return; warmed = true; new Image().src = SRC; };
    link.addEventListener('pointerenter', warm);
    link.addEventListener('focus', warm);

    // Where the sun is, or where it would be if something (the bicycle kick) moved or removed it.
    const sunGeometry = () => {
      const sun = document.querySelector('.sun');
      const W = innerWidth, H = innerHeight;
      if (sun) {
        const r = sun.getBoundingClientRect(), cs = getComputedStyle(sun);
        const onScreen = r.width > 20 && r.right > 0 && r.bottom > 0 && r.left < W && r.top < H;
        if (onScreen && cs.visibility !== 'hidden' && parseFloat(cs.opacity) > 0.5 && !sun.style.transform) {
          return { sun, S: r.width, cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
        }
      }
      const probe = document.createElement('div');
      probe.className = 'sun';
      probe.style.cssText = 'visibility:hidden;transform:none;transition:none;animation:none';
      body.appendChild(probe);
      const r = probe.getBoundingClientRect();
      probe.remove();
      if (r.width > 20) return { sun: null, S: r.width, cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
      const S = W <= 520 ? 170 : Math.max(180, Math.min(380, W * 0.3));
      const right = W <= 520 ? -40 : Math.max(gapPx() + W * 0.06, W / 2 - 470);
      return { sun: null, S, cx: W - right - S / 2, cy: (W <= 520 ? 64 : H * 0.18) + S / 2 };
    };

    const reset = () => {
      if (run) { cancelAnimationFrame(run.raf); run.stage.remove(); run.off(); if (run.sun) run.sun.style.opacity = run.sunOpacity; }
      run = null;
      main.style.transform = '';
      body.style.removeProperty('--frame');
    };

    const save = () => {
      const f = run.fish;
      try { sessionStorage.setItem(KEY, JSON.stringify({ ...f, x: f.x / innerWidth, y: f.y / innerHeight, w: run.FW, at: Date.now() })); } catch (e) {}
    };

    const finish = landed => {
      if (!run) return;
      save();
      if (!landed) cancelAnimationFrame(run.raf);
      run.off();
      location.href = link.href;
    };

    const start = () => {
      const W = innerWidth, H = innerHeight;
      const { sun, S, cx, cy } = sunGeometry();
      const k = S / 100;                                   // px per bowl unit
      const FW = Math.round(Math.max(64, Math.min(150, S * 0.38)));
      const frame = getComputedStyle(body).getPropertyValue('--frame').trim();
      const from = frame.startsWith('#') && frame.length === 7
        ? [1, 3, 5].map(i => parseInt(frame.slice(i, i + 2), 16)) : [0xe4, 0xe4, 0xe1];

      const stage = document.createElement('div');
      stage.className = 'fish-stage';
      stage.setAttribute('aria-hidden', 'true');
      const B = S * 1.3;
      stage.innerHTML = `<div class="fish-world"><svg class="fish-bowl" viewBox="-65 -65 130 130" width="${B}" height="${B}" style="transform:translate(${cx - B / 2}px,${cy - B / 2}px)">
        <defs><clipPath id="fish-clip"><circle r="50"/></clipPath></defs>
        <g clip-path="url(#fish-clip)"><path class="water"/><path class="surface"/></g>
        <path class="glass" d="M -31.22 -39 A 50 50 0 0 0 -21.79 45 L 21.79 45 A 50 50 0 0 0 31.22 -39"/>
        <ellipse class="rim" cx="0" cy="-39" rx="31.22" ry="3.4"/>
        <path class="shine" d="M -43 -4 A 44 44 0 0 1 -36 -20"/>
      </svg></div>`;
      const world = stage.firstElementChild, svg = world.firstElementChild;
      const water = svg.querySelector('.water'), surface = svg.querySelector('.surface');
      const glass = svg.querySelector('.glass'), rim = svg.querySelector('.rim'), shine = svg.querySelector('.shine');
      const gLen = glass.getTotalLength();
      glass.style.strokeDasharray = `${gLen} ${gLen}`;
      const fish = sprite(FW);
      fish.style.opacity = '0';
      stage.appendChild(fish);
      body.appendChild(stage);
      const pre = document.createElement('link');
      pre.rel = 'prefetch'; pre.href = link.href;
      stage.appendChild(pre);

      const sunOpacity = sun ? sun.style.opacity : '';
      if (sun) sun.style.opacity = '0';                   // the SVG's orange disk takes its place

      const skip = e => {
        if (e.type === 'keydown' && e.key !== 'Escape') return;
        e.preventDefault();
        e.stopPropagation();
        finish(false);
      };
      addEventListener('keydown', skip);
      addEventListener('click', skip, true);
      const off = () => { removeEventListener('keydown', skip); removeEventListener('click', skip, true); };

      // Jump, in page ("world") coordinates: up out of the bowl, then a long fall into the
      // page below. From the top of the jump the camera falls faster than the fish, so the
      // cover is gone by the end while the fish itself is still speeding up on screen.
      const px = (u, v) => [cx + u * k, cy + v * k];
      const home = px(6, 14);
      const P0 = px(-4, LEVEL + 3);
      const Y1 = H * 0.38;                                 // where on screen the pages swap
      const narrow = W <= 520;
      // Fall just left of the bowl.
      const E = [Math.max(W * (narrow ? 0.3 : 0.25), cx - S * (narrow ? 0.75 : 0.6)), H + Y1];
      const h = Math.max(H * 0.06, Math.min(H * 0.2, P0[1] - Math.max(gapPx() + FW * 0.4, H * 0.05)));
      const D = E[1] - P0[1];
      const A = 2 * h + 2 * Math.sqrt(h * h + h * D), Bq = D + A;   // y(u) = P0y - A u + Bq u^2
      const jumpY = u => P0[1] - A * u + Bq * u * u;
      const jumpX = u => lerp(P0[0], E[0], outQuad(u) * 0.35 + u * 0.65);
      const JUMP = 960, top = A / (2 * Bq), topY = jumpY(top), downMs = (1 - top) * JUMP;
      const g = 2 * (Y1 - topY) / (downMs * downMs);
      const landing = { x: E[0], y: Y1, vx: 0.65 * (E[0] - P0[0]) / JUMP, vy: g * downMs, g, s: 1, ang: 90 };

      run = { stage, off, sun, sunOpacity, FW, raf: 0, fish: { x: P0[0], y: P0[1], ang: 270, s: 1, vx: 0, vy: 0, g } };
      let landed = false;
      const t0 = performance.now();
      let splashed = false;

      const tick = now => {
        const t = now - t0;

        // The next page is loading: keep falling for a moment, so there is no freeze.
        if (landed) {
          const f = run.fish = { ...fall(landing, Math.min(150, t - 860 - JUMP)), ang: landing.ang };
          placeFish(fish, FW, f.x, f.y, f.ang, f.s);
          save();
          run.raf = requestAnimationFrame(tick);
          return;
        }

        // 1. The orange disk drains down to the water line while the glass draws in.
        const m = sun ? outCubic(seg(t, 40, 620)) : 1;
        const lvl = lerp(-50, LEVEL, m), foot = lerp(50, 45, m);
        const amp = 1.4 * seg(t, 300, 620) + (t > 860 && t < 1400 ? 2 * (1 - seg(t, 860, 1400)) : 0);
        let d = '';
        for (let x = -50; x <= 50; x += 10) d += `${d ? ' L' : 'M'} ${x} ${(lvl + amp * Math.sin(x / 9 + t / 180)).toFixed(2)}`;
        surface.setAttribute('d', d);
        water.setAttribute('d', `${d} L 50 ${foot} L -50 ${foot} Z`);
        surface.style.opacity = String(seg(t, 300, 600));
        glass.style.strokeDashoffset = String(gLen * (1 - outQuad(seg(t, sun ? 120 : 0, sun ? 640 : 420))));
        rim.style.opacity = shine.style.opacity = String(seg(t, 420, 640));
        if (!sun) svg.style.opacity = String(seg(t, 0, 200));

        // 2. Fish: fade in under the water, idle, rise, jump, fall.
        let cam = 0, fx, fy, ang, s;
        if (t < 860) {
          const appear = outQuad(seg(t, 420, 640));
          const rise = inOut(seg(t, 720, 860));
          fx = lerp(home[0] + Math.sin(t / 160) * 2.5 * k, P0[0], rise);
          fy = lerp(home[1] + Math.cos(t / 200) * 1.2 * k, P0[1], rise);
          ang = lerp(180 + 8 * Math.sin(t / 220), 250, rise);
          s = lerp(0.7, 1, appear) * 0.82;
          fish.style.opacity = String(appear);
        } else {
          const u = seg(t, 860, 1820);
          fx = jumpX(u);
          const wy = jumpY(u);
          const down = Math.max(0, u - top) * JUMP;
          fy = down ? topY + g * down * down / 2 : wy;
          cam = wy - fy;
          const dx = (jumpX(Math.min(1, u + 0.01)) - jumpX(Math.max(0, u - 0.01))) / 0.02;
          ang = Math.atan2(-A + 2 * Bq * u, dx) * 180 / Math.PI;
          s = lerp(0.82, 1, outQuad(seg(u, 0, 0.3)));
          if (!splashed) { splashed = true; ring(world, P0[0], P0[1] - 2 * k, S * 0.5, 0, 560, 0.5, 0.3); }
        }
        placeFish(fish, FW, fx, fy, ang, s);
        run.fish = { x: fx, y: fy, ang, s, vx: 0, vy: Math.max(0, t - 860 - top * JUMP) * g, g };

        // 3. Camera: the cover slides up and away while the frame warms to Design's rose.
        const pan = `translateY(${(-cam).toFixed(1)}px)`;
        main.style.transform = pan;
        world.style.transform = pan;
        body.style.setProperty('--frame', mixRGB(from, DESIGN_FRAME, clamp01(cam / H)));

        if (t >= 860 + JUMP) { landed = true; landing.ang = ang; run.fish = { ...landing }; finish(true); }
        run.raf = requestAnimationFrame(tick);
      };
      run.raf = requestAnimationFrame(tick);
    };

    link.addEventListener('click', e => {
      if (reduced.matches || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      if (!run) start();
    });
    // Coming back (back button / bfcache) shows the cover as it was.
    addEventListener('pageshow', e => { if (e.persisted) reset(); });
    return;
  }

  /* ---------- Design: the page is already here; the fish keeps falling over it ---------- */
  if (!document.body.classList.contains('page-design')) return;
  let state = null;
  try { state = JSON.parse(sessionStorage.getItem(KEY)); sessionStorage.removeItem(KEY); } catch (e) {}
  if (!state || Date.now() - state.at > 15000 || reduced.matches) return;

  const W = innerWidth, H = innerHeight;
  const FW = state.w || 110, s0 = state.s || 1;
  const stage = document.createElement('div');
  stage.className = 'fish-stage fish-stage--over';
  stage.setAttribute('aria-hidden', 'true');
  const fish = sprite(FW);
  stage.appendChild(fish);
  document.body.appendChild(stage);

  // Same speed and gravity the cover left off with. The clock starts on the first frame with
  // the picture ready, so no part of the fall is skipped.
  const from = { x: state.x * W, y: state.y * H, vx: state.vx || 0, vy: state.vy || 0, g: state.g || 0.0013 };
  const a0 = state.ang ?? 90;
  placeFish(fish, FW, from.x, from.y, a0, s0);
  let t0 = null;
  const tick = now => {
    if (t0 === null) t0 = now;
    const t = now - t0;
    const { x, y } = fall(from, t);
    const ang = lerp(a0, 92, outQuad(seg(t, 0, 350)));
    placeFish(fish, FW, x, y, ang, s0);
    if (y - FW > H) { stage.remove(); return; }
    requestAnimationFrame(tick);
  };
  const go = () => requestAnimationFrame(tick);
  fish.decode().then(go, go);
})();
