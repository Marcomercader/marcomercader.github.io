// Bicycle kick. On the cover, the little ball button under the personal links brings
// in a line-drawn stick figure (same drawing as kick.js) that meets the orange circle
// in the air with an overhead scissor kick and sends it off the page. The circle is
// then removed from the DOM until the page is reloaded (nothing is persisted).
// Esc finishes at once; reduced motion just fades the circle out.
(() => {
  'use strict';
  const btn = document.querySelector('.bike-btn');
  const sun = document.querySelector('.sun');
  if (!btn) return;
  if (!sun) { btn.disabled = true; return; }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  const clamp01 = t => (t < 0 ? 0 : t > 1 ? 1 : t);
  const seg = (t, a, b) => clamp01((t - a) / (b - a));
  const lerp = (a, b, t) => a + (b - a) * t;
  const inQuad = t => t * t;
  const outQuad = t => 1 - (1 - t) * (1 - t);
  const inOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const hop = (t, h) => h * 4 * t * (1 - t);
  const mix = (a, b, t) => { const o = {}; for (const k in a) o[k] = lerp(a[k], b[k], t); return o; };
  const gapPx = () => parseFloat(getComputedStyle(document.body).getPropertyValue('--gap')) || 16;
  const ballSize = s => Math.round(Math.max(48, Math.min(84, s * 0.24)));

  /* ---------- Stick figure (as in kick.js) ----------
     Units: hip at (0, 0), legs 22 + 22, torso 30, head r 8. Angles from straight down,
     positive swings forward (to the right). Here the hip stays at the origin and the
     whole figure is rotated around it, so it can flip onto its back. */
  const NS = 'http://www.w3.org/2000/svg';
  function makeFigure(height) {
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'kick-figure');
    svg.setAttribute('viewBox', '-50 -52 100 100');
    svg.setAttribute('width', height);
    svg.setAttribute('height', height);
    svg.setAttribute('aria-hidden', 'true');
    svg.style.strokeWidth = `${Math.max(1.5, Math.min(2.2, height / 80)).toFixed(2)}px`;
    svg.style.transformOrigin = `${height / 2}px ${height * 0.52}px`;
    const part = (tag, attrs) => {
      const el = document.createElementNS(NS, tag);
      for (const k in attrs) el.setAttribute(k, attrs[k]);
      el.setAttribute('vector-effect', 'non-scaling-stroke');
      svg.appendChild(el);
      return el;
    };
    return {
      svg,
      head: part('circle', { r: 8 }),
      torso: part('line', { x1: 0, y1: 0 }),
      legL: part('polyline', {}), legR: part('polyline', {}),
      armL: part('polyline', {}), armR: part('polyline', {}),
    };
  }
  const limb = (ox, oy, a1, l1, a2, l2) => {
    const kx = ox + Math.sin(a1) * l1, ky = oy + Math.cos(a1) * l1;
    return [[ox, oy], [kx, ky], [kx + Math.sin(a2) * l2, ky + Math.cos(a2) * l2]];
  };
  function joints(p) {
    const ls = Math.sin(p.lean), lc = Math.cos(p.lean);
    const sh = [ls * 26, -lc * 26];
    return {
      legL: limb(0, 0, p.thL, 22, p.thL - p.knL, 22),
      legR: limb(0, 0, p.thR, 22, p.thR - p.knR, 22),
      armL: limb(sh[0], sh[1], p.arL, 14, p.arL + p.elL, 13),
      armR: limb(sh[0], sh[1], p.arR, 14, p.arR + p.elR, 13),
      neck: [ls * 30, -lc * 30],
      head: [ls * 38.5, -lc * 38.5],
    };
  }
  function drawFigure(fig, j) {
    const str = list => list.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ');
    fig.legL.setAttribute('points', str(j.legL));
    fig.legR.setAttribute('points', str(j.legR));
    fig.armL.setAttribute('points', str(j.armL));
    fig.armR.setAttribute('points', str(j.armR));
    fig.torso.setAttribute('x2', j.neck[0].toFixed(2));
    fig.torso.setAttribute('y2', j.neck[1].toFixed(2));
    fig.head.setAttribute('cx', j.head[0].toFixed(2));
    fig.head.setAttribute('cy', j.head[1].toFixed(2));
  }
  // Rotate a body-frame point by a (CSS-style, clockwise-positive, y down).
  const rot = ([x, y], a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
  // How far below the hip the lowest point of the figure sits once rotated.
  const lowest = (j, a) => Math.max(
    0,
    ...[j.legL[1], j.legL[2], j.legR[1], j.legR[2], j.armL[2], j.armR[2]].map(q => rot(q, a)[1]),
    rot(j.head, a)[1] + 8,
  );

  const runPose = ph => {
    const s = Math.sin(ph), c = Math.cos(ph);
    return {
      lean: 0.2, thL: 0.6 * s, knL: 0.25 + 1.2 * Math.max(0, c),
      thR: -0.6 * s, knR: 0.25 + 1.2 * Math.max(0, -c),
      arL: -0.65 * s, elL: 1.4, arR: 0.65 * s, elR: 1.4,
    };
  };
  const CROUCH = { lean: 0.1, thL: 0.5, knL: 1.1, thR: 0.2, knR: 1.0, arL: -0.9, elL: 0.6, arR: -0.7, elR: 0.6 };
  const LIFT = { lean: -0.05, thL: 1.3, knL: 0.9, thR: -0.35, knR: 0.5, arL: 1.4, elL: 0.4, arR: -1.2, elR: -0.3 };
  const STRIKE = { lean: 0, thL: -0.25, knL: 0.7, thR: 1.4, knR: 0.04, arL: 1.75, elL: 0.2, arR: -1.75, elR: -0.2 };
  const FOLLOW = { lean: 0, thL: 0.1, knL: 0.9, thR: 2.05, knR: 0.1, arL: 2.2, elL: 0.3, arR: -2.2, elR: -0.3 };
  const LIE = { lean: 0, thL: 0.55, knL: 1.0, thR: 0.95, knR: 1.1, arL: 2.5, elL: 0.3, arR: -2.5, elR: -0.3 };
  const STAND = { lean: 0, thL: 0.12, knL: 0.08, thR: -0.12, knR: 0.08, arL: 0.25, elL: 0.3, arR: -0.25, elR: -0.3 };
  const CHEER = { lean: 0, thL: 0.12, knL: 0.05, thR: -0.12, knR: 0.05, arL: 2.6, elL: 0.15, arR: -2.6, elR: -0.15 };
  const deg = d => d * Math.PI / 180;
  const FLIP = deg(-100); // body angle at the strike: on its back, head low, foot up

  // Timeline (ms).
  const T_TAKEOFF = 880, T_STRIKE = 1080, T_LAND = 1320, T_UP = 1480, T_STOOD = 1780, T_END = 2700;

  let run = null;

  const gone = () => {
    sun.remove();
    btn.disabled = true;
  };

  const finish = () => {
    if (!run) return;
    cancelAnimationFrame(run.raf);
    removeEventListener('keydown', run.esc);
    run.stage.remove();
    run = null;
    gone();
  };

  function start() {
    const W = innerWidth, H = innerHeight, gap = gapPx();
    const r = sun.getBoundingClientRect();
    const S = r.width, cx = r.left + S / 2, cy = r.top + S / 2;
    const D = ballSize(S);
    const G = H - gap - Math.max(18, H * 0.05);           // the floor
    const FH = Math.round(D * 2.15), u = FH / 100;        // figure height, px per unit
    const hxS = Math.min(Math.max(W * 0.4, gap + 80 * u), W * 0.5); // hip x at the strike
    const X1 = hxS + 4 * u;                               // takeoff spot
    const startX = gap - 40 * u;

    // Work out where the kicking foot is at the strike, so the ball arrives right there.
    const jS = joints(STRIKE);
    const air = Math.max(0, 52 - lowest(jS, FLIP));      // jump height, units
    const hipS = [hxS, G - (lowest(jS, FLIP) + air) * u];
    const foot = rot(jS.legR[2], FLIP), knee = rot(jS.legR[1], FLIP);
    const len = Math.hypot(foot[0] - knee[0], foot[1] - knee[1]);
    const out = [(foot[0] - knee[0]) / len, (foot[1] - knee[1]) / len];
    const B = [hipS[0] + foot[0] * u + out[0] * (D / 2 + 1), hipS[1] + foot[1] * u + out[1] * (D / 2 + 1)];
    // Lob: shrink and pop up a little in place, then drop in an arc onto the foot.
    const P0 = [cx, cy - D * 0.5];
    // Away: back over the figure's head, up and off to the top left.
    const away = [B[0] - W * 1.3, B[1] - H * 1.1];

    const stage = document.createElement('div');
    stage.className = 'kick-stage';
    stage.setAttribute('aria-hidden', 'true');
    const fig = makeFigure(FH);
    stage.appendChild(fig.svg);
    document.body.appendChild(stage);

    // A tiny burst of three lines where foot meets ball.
    const burst = () => {
      const b = document.createElementNS(NS, 'svg');
      b.setAttribute('class', 'bike-burst');
      b.setAttribute('width', 2 * D); b.setAttribute('height', 2 * D);
      b.setAttribute('viewBox', '-1 -1 2 2');
      const base = Math.atan2(-out[1], -out[0]);
      for (const k of [-0.75, 0, 0.75]) {
        const a = base + k, l = document.createElementNS(NS, 'line');
        l.setAttribute('x1', (Math.cos(a) * 0.45).toFixed(3)); l.setAttribute('y1', (Math.sin(a) * 0.45).toFixed(3));
        l.setAttribute('x2', (Math.cos(a) * 0.8).toFixed(3)); l.setAttribute('y2', (Math.sin(a) * 0.8).toFixed(3));
        l.setAttribute('vector-effect', 'non-scaling-stroke');
        b.appendChild(l);
      }
      const c = [hipS[0] + foot[0] * u, hipS[1] + foot[1] * u];
      b.style.transform = `translate(${(c[0] - D).toFixed(1)}px, ${(c[1] - D).toFixed(1)}px)`;
      stage.appendChild(b);
      b.animate([{ opacity: 1, scale: 0.7 }, { opacity: 0, scale: 1.25 }], { duration: 260, easing: 'ease-out', fill: 'forwards' });
    };

    const esc = e => { if (e.key === 'Escape') finish(); };
    addEventListener('keydown', esc);
    run = { stage, esc, raf: 0, burst: false, out: false };
    sun.style.transformOrigin = '50% 50%';
    const place = (x, y, d, sx = 1, sy = 1) => {
      sun.style.transform = `translate(${(x - cx).toFixed(1)}px, ${(y - cy).toFixed(1)}px) scale(${(d / S * sx).toFixed(4)}, ${(d / S * sy).toFixed(4)})`;
    };

    const t0 = performance.now();
    const tick = now => {
      const t = now - t0;

      // Ball.
      if (t < 380) {
        const v = outQuad(seg(t, 0, 380));
        place(cx, lerp(cy, P0[1], v), lerp(S, D, v));
      } else if (t < T_STRIKE) {
        const v = seg(t, 380, T_STRIKE);
        place(lerp(P0[0], B[0], v), lerp(P0[1], B[1], v) - hop(v, D * 1.1), D);
      } else if (!run.out) {
        const v = seg(t, T_STRIKE, T_STRIKE + 650);
        const squash = t < T_STRIKE + 50;
        place(lerp(B[0], away[0], outQuad(v)), lerp(B[1], away[1], outQuad(v)), D, squash ? 0.88 : 1, squash ? 1.1 : 1);
        if (v >= 1) { run.out = true; sun.remove(); }
      }
      if (t >= T_STRIKE && !run.burst) { run.burst = true; burst(); }

      // Figure: run in, crouch, leap and flip back, scissor, strike, land, get up, cheer.
      let x, pose, a = 0, lift = 0;
      if (t < 820) {
        const v = seg(t, 100, 820), e = 1 - Math.pow(1 - v, 1.6);
        x = lerp(startX, X1, e);
        pose = runPose((x - startX) / (64 * u) * Math.PI * 2);
        if (t > 740) pose = mix(pose, CROUCH, seg(t, 740, 820));
      } else if (t < T_TAKEOFF) {
        x = X1; pose = CROUCH;
      } else if (t < T_STRIKE) {
        const v = seg(t, T_TAKEOFF, T_STRIKE);
        x = lerp(X1, hxS, v);
        a = FLIP * inOut(v);
        lift = air * outQuad(v);
        pose = t < 990 ? mix(CROUCH, LIFT, outQuad(seg(t, T_TAKEOFF, 990)))
                       : mix(LIFT, STRIKE, outQuad(seg(t, 990, T_STRIKE)));
      } else if (t < T_LAND) {
        const v = seg(t, T_STRIKE, T_LAND);
        x = lerp(hxS, hxS - 8 * u, outQuad(v));
        a = lerp(FLIP, deg(-92), v);
        lift = air * (1 - inQuad(v));
        pose = t < 1180 ? mix(STRIKE, FOLLOW, outQuad(seg(t, T_STRIKE, 1180)))
                        : mix(FOLLOW, LIE, outQuad(seg(t, 1180, T_LAND)));
      } else if (t < T_UP) {
        x = hxS - 8 * u; a = deg(-92); pose = LIE;
      } else if (t < T_STOOD) {
        // Kip up: snap forward onto the feet with a little hop.
        const v = seg(t, T_UP, T_STOOD), e = inOut(v);
        x = lerp(hxS - 8 * u, hxS - 2 * u, e);
        a = lerp(deg(-92), 0, e);
        lift = hop(v, 14);
        pose = mix(LIE, CROUCH, outQuad(seg(t, T_UP, 1640)));
        if (t > 1640) pose = mix(CROUCH, STAND, outQuad(seg(t, 1640, T_STOOD)));
      } else {
        x = hxS - 2 * u;
        pose = mix(STAND, CHEER, outQuad(seg(t, T_STOOD, 1960)));
        lift = hop(seg(t, 1880, 2140), 9);
        fig.svg.style.opacity = (1 - seg(t, 2300, T_END)).toFixed(3);
      }
      const j = joints(pose);
      drawFigure(fig, j);
      const hy = G - (lowest(j, a) + lift) * u;
      fig.svg.style.transform = `translate(${(x - FH / 2).toFixed(1)}px, ${(hy - FH * 0.52).toFixed(1)}px) rotate(${a.toFixed(4)}rad)`;

      if (t >= T_END) finish();
      else run.raf = requestAnimationFrame(tick);
    };
    run.raf = requestAnimationFrame(tick);
  }

  btn.addEventListener('click', () => {
    if (run || btn.disabled || !sun.isConnected) return;
    // Another transition (the Free time kick, the fishbowl) already has the ball.
    if (sun.style.transform || sun.style.opacity || sun.getAnimations().length || document.querySelector('.kick-stage')) return;
    sun.dataset.gone = '';
    btn.disabled = true;
    if (reduced.matches) {
      sun.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, easing: 'ease-out', fill: 'forwards' })
        .finished.then(gone, gone);
      return;
    }
    start();
  });
})();
