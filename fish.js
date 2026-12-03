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

    const finish = () => {
      if (!run) return;
      const f = run.fish;
      try { sessionStorage.setItem(KEY, JSON.stringify({ x: f.x / innerWidth, y: f.y / innerHeight, ang: f.ang, s: f.s, w: run.FW, at: Date.now() })); } catch (e) {}
      cancelAnimationFrame(run.raf);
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
        finish();
      };
      addEventListener('keydown', skip);
      addEventListener('click', skip, true);
      const off = () => { removeEventListener('keydown', skip); removeEventListener('click', skip, true); };

      // Jump, in page ("world") coordinates: up out of the bowl, then a long fall into the
      // page below. The camera follows the fish once it drops past L.
      const px = (u, v) => [cx + u * k, cy + v * k];
      const home = px(6, 14);
      const P0 = px(-4, LEVEL + 3);
      const L = H * 0.42, soft = H * 0.16;
      const narrow = W <= 520;
      // Fall just left of the bowl: the Design page's bowl sits in the same spot, so the
      // fish can keep falling nearly straight into it.
      const E = [Math.max(W * (narrow ? 0.3 : 0.25), cx - S * (narrow ? 0.75 : 0.6)), H + L + soft / 2];
      const h = Math.max(H * 0.06, Math.min(H * 0.2, P0[1] - Math.max(gapPx() + FW * 0.4, H * 0.05)));
      const D = E[1] - P0[1];
      const A = 2 * h + 2 * Math.sqrt(h * h + h * D), Bq = D + A;   // y(u) = P0y - A u + Bq u^2
      const jumpY = u => P0[1] - A * u + Bq * u * u;
      const jumpX = u => lerp(P0[0], E[0], outQuad(u) * 0.35 + u * 0.65);
      const camOf = y => { const d = y - L; return d <= 0 ? 0 : d < soft ? d * d / (2 * soft) : d - soft / 2; };

      run = { stage, off, sun, sunOpacity, FW, raf: 0, fish: { x: P0[0], y: P0[1], ang: 270, s: 1 } };
      const t0 = performance.now();
      let splashed = false;

      const tick = now => {
        const t = now - t0;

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
        } else if (t >= 1820 && run.last) {
          // 3. The camera stops; the fish keeps falling until it leaves the screen.
          const dt = t - 1820, L0 = run.last;
          cam = L0.cam; fx = L0.x; ang = L0.ang; s = L0.s;
          fy = L0.y + 1.2 * dt + 0.004 * dt * dt;
        } else {
          const u = seg(t, 860, 1820);
          fx = jumpX(u);
          const wy = jumpY(u);
          cam = camOf(wy);
          fy = wy - cam;
          const dx = (jumpX(Math.min(1, u + 0.01)) - jumpX(Math.max(0, u - 0.01))) / 0.02;
          ang = Math.atan2(-A + 2 * Bq * u, dx) * 180 / Math.PI;
          s = lerp(0.82, 1, outQuad(seg(u, 0, 0.3)));
          if (!splashed) { splashed = true; ring(world, P0[0], P0[1] - 2 * k, S * 0.5, 0, 560, 0.5, 0.3); }
        }
        placeFish(fish, FW, fx, fy, ang, s);
        run.fish = { x: fx, y: fy, ang, s };
        if (t < 1820 && t >= 860) run.last = { x: fx, y: fy, ang, s, cam };

        // 3. Camera: the cover slides up and away while the frame warms to Design's rose.
        const pan = `translateY(${(-cam).toFixed(1)}px)`;
        main.style.transform = pan;
        world.style.transform = pan;
        body.style.setProperty('--frame', mixRGB(from, DESIGN_FRAME, clamp01(cam / H)));

        if (t >= 1820 && (!run.last || fy > innerHeight + FW)) finish();
        else run.raf = requestAnimationFrame(tick);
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

  /* ---------- Design: the page rises, the fish drops into its bowl ---------- */
  if (!document.body.classList.contains('page-design')) return;
  const root = document.documentElement;
  const pond = document.querySelector('.pond');
  let state = null;
  try { state = JSON.parse(sessionStorage.getItem(KEY)); sessionStorage.removeItem(KEY); } catch (e) {}
  const arriving = root.classList.contains('fish-arrive');
  if (!pond || !arriving || !state || Date.now() - state.at > 15000 || reduced.matches) {
    root.classList.remove('fish-arrive');
    return;
  }

  const W = innerWidth, H = innerHeight;
  const movers = [...document.querySelectorAll('.runhead, .chapter, .pond')];
  const RISE = H * 0.6;                                     // the page starts this far below
  const slideAt = t => RISE * (1 - outCubic(seg(t, 0, 820)));
  for (const m of movers) m.style.transform = `translateY(${RISE}px)`;
  root.classList.remove('fish-arrive');
  pond.style.transform = 'none';
  const pr = pond.getBoundingClientRect();
  pond.style.transform = `translateY(${RISE}px)`;
  const k = pr.width / 100;
  // Target: just under the water line, inside the bowl.
  const T = [pr.left + pr.width / 2 + 2 * k, pr.top + pr.height / 2 + (LEVEL + 14) * k];
  const FW = state.w || 110;
  const stage = document.createElement('div');
  stage.className = 'fish-stage';
  stage.setAttribute('aria-hidden', 'true');
  const fish = sprite(FW);
  stage.appendChild(fish);
  document.body.appendChild(stage);

  // Fish path in page coordinates (screen = page + slide), a cubic that keeps heading down.
  const S0 = [state.x * W, state.y * H - RISE];
  const drop = Math.max(T[1] - S0[1], H * 0.2);
  const C1 = [S0[0], S0[1] + drop * 0.35];
  const C2 = [T[0], T[1] - drop * 0.4];
  const cubic = (i, u) => {
    const v = 1 - u;
    return v * v * v * S0[i] + 3 * v * v * u * C1[i] + 3 * v * u * u * C2[i] + u * u * u * T[i];
  };
  const dcubic = (i, u) => {
    const v = 1 - u;
    return 3 * v * v * (C1[i] - S0[i]) + 6 * v * u * (C2[i] - C1[i]) + 3 * u * u * (T[i] - C2[i]);
  };
  const s0 = state.s || 1, sEnd = Math.min(1, (pr.width * 0.32) / FW);
  const FALL = 760, SINK = 420;

  const t0 = performance.now();
  let landed = false;
  const tick = now => {
    const t = now - t0;
    const slide = slideAt(t);
    for (const m of movers) m.style.transform = `translateY(${slide.toFixed(1)}px)`;

    if (t < FALL) {
      const u = lerp(seg(t, 0, FALL), outQuad(seg(t, 0, FALL)), 0.35);
      placeFish(fish, FW, cubic(0, u), cubic(1, u) + slide, Math.atan2(dcubic(1, u), dcubic(0, u)) * 180 / Math.PI, lerp(s0, sEnd, inOut(u)));
    } else {
      // In the water: drift down a little, level off and fade out.
      if (!landed) {
        landed = true;
        ring(pond, pr.width / 2 + 2 * k, pr.height / 2 + LEVEL * k, pr.width * 0.62, 0, 650, 0.6, 0.28);
        ring(pond, pr.width / 2 + 2 * k, pr.height / 2 + LEVEL * k, pr.width * 0.84, 110, 760, 0.35, 0.28);
      }
      const v = seg(t, FALL, FALL + SINK);
      placeFish(fish, FW, T[0] - 6 * k * outQuad(v), T[1] + 12 * k * outQuad(v) + slide, lerp(90, 160, outQuad(v)), sEnd * lerp(1, 0.9, v));
      fish.style.opacity = String(1 - inQuad(v));
    }

    if (t < Math.max(FALL + SINK, 820)) { requestAnimationFrame(tick); return; }
    for (const m of movers) m.style.transform = '';
    stage.remove();
  };
  requestAnimationFrame(tick);
})();
