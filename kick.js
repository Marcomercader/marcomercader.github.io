// Free time kick. On the cover, clicking "Free time" drops the orange circle to the
// floor, a line-drawn stick figure runs in and kicks it, and the camera pans after
// the ball into the Free time page, where it bounces, rolls into a mini goal in the
// bottom-right corner and rests against the net.
// Esc or a click skips it; reduced motion skips it entirely.
(() => {
  'use strict';
  const KEY = 'kick';
  const FREE_FRAME = [0xee, 0xe8, 0xd6];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  // Skipping a transition rejects its promises; swallow that so the console stays clean.
  const skip = vt => { for (const p of [vt.ready, vt.finished, vt.updateCallbackDone]) p?.catch(() => {}); vt.skipTransition(); };

  const clamp01 = t => (t < 0 ? 0 : t > 1 ? 1 : t);
  const seg = (t, a, b) => clamp01((t - a) / (b - a));
  const lerp = (a, b, t) => a + (b - a) * t;
  const inQuad = t => t * t;
  const outQuad = t => 1 - (1 - t) * (1 - t);
  const outCubic = t => 1 - Math.pow(1 - t, 3);
  const inOutSine = t => (1 - Math.cos(Math.PI * t)) / 2;
  const hop = (t, h) => h * 4 * t * (1 - t);
  const gapPx = () => parseFloat(getComputedStyle(document.body).getPropertyValue('--gap')) || 16;
  const ballSize = s => Math.round(Math.max(48, Math.min(84, s * 0.24)));

  /* ---------- Stick figure ----------
     Units: hip at (0, 0), legs 22 + 22 long, torso 30, feet on the ground at y = 44.
     Angles are measured from straight down; positive swings forward (to the right). */
  const NS = 'http://www.w3.org/2000/svg';
  function makeFigure(height) {
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'kick-figure');
    svg.setAttribute('viewBox', '-50 -52 100 100');
    svg.setAttribute('width', height);
    svg.setAttribute('height', height);
    svg.setAttribute('aria-hidden', 'true');
    svg.style.strokeWidth = `${Math.max(1.5, Math.min(2.2, height / 80)).toFixed(2)}px`;
    const part = (tag, attrs) => {
      const el = document.createElementNS(NS, tag);
      for (const k in attrs) el.setAttribute(k, attrs[k]);
      el.setAttribute('vector-effect', 'non-scaling-stroke');
      svg.appendChild(el);
      return el;
    };
    const parts = {
      head: part('circle', { r: 8 }),
      torso: part('line', {}),
      legL: part('polyline', {}), legR: part('polyline', {}),
      armL: part('polyline', {}), armR: part('polyline', {}),
    };
    return { svg, parts };
  }
  const dir = a => [Math.sin(a), Math.cos(a)];
  function drawFigure(fig, p) {
    const pts = (ox, oy, a1, l1, a2, l2) => {
      const [s1, c1] = dir(a1), [s2, c2] = dir(a2);
      const kx = ox + s1 * l1, ky = oy + c1 * l1;
      return [[ox, oy], [kx, ky], [kx + s2 * l2, ky + c2 * l2]];
    };
    const legL = pts(0, 0, p.thL, 22, p.thL - p.knL, 22);
    const legR = pts(0, 0, p.thR, 22, p.thR - p.knR, 22);
    // Keep the lowest foot on the ground, then add any hop.
    const lift = 44 - Math.max(legL[2][1], legR[2][1]) - (p.hop || 0);
    const [ls, lc] = [Math.sin(p.lean), Math.cos(p.lean)];
    const neck = [ls * 30, -lc * 30];
    const sh = [ls * 26, -lc * 26];
    const armL = pts(sh[0], sh[1], p.arL, 14, p.arL + p.elL, 13);
    const armR = pts(sh[0], sh[1], p.arR, 14, p.arR + p.elR, 13);
    const str = list => list.map(([x, y]) => `${x.toFixed(2)},${(y + lift).toFixed(2)}`).join(' ');
    fig.parts.legL.setAttribute('points', str(legL));
    fig.parts.legR.setAttribute('points', str(legR));
    fig.parts.armL.setAttribute('points', str(armL));
    fig.parts.armR.setAttribute('points', str(armR));
    fig.parts.torso.setAttribute('x1', 0); fig.parts.torso.setAttribute('y1', lift.toFixed(2));
    fig.parts.torso.setAttribute('x2', neck[0].toFixed(2)); fig.parts.torso.setAttribute('y2', (neck[1] + lift).toFixed(2));
    fig.parts.head.setAttribute('cx', (ls * 38.5).toFixed(2));
    fig.parts.head.setAttribute('cy', (-lc * 38.5 + lift).toFixed(2));
  }
  const runPose = ph => {
    const s = Math.sin(ph), c = Math.cos(ph);
    return {
      lean: 0.2, hop: 2.5 * Math.abs(s),
      thL: 0.6 * s, knL: 0.25 + 1.2 * Math.max(0, c),
      thR: -0.6 * s, knR: 0.25 + 1.2 * Math.max(0, -c),
      arL: -0.65 * s, elL: 1.4, arR: 0.65 * s, elR: 1.4,
    };
  };
  const WINDUP = { lean: 0.06, hop: 0, thL: 0.12, knL: 0.2, thR: -0.8, knR: 1.7, arL: 0.9, elL: 0.6, arR: -0.7, elR: 0.5 };
  const STRIKE = { lean: -0.14, hop: 0, thL: 0.05, knL: 0.1, thR: 1.15, knR: 0.04, arL: -0.9, elL: 0.3, arR: 0.9, elR: 0.3 };
  const FOLLOW = { lean: -0.2, hop: 0, thL: 0, knL: 0.1, thR: 1.45, knR: 0.1, arL: -1.2, elL: 0.2, arR: 1.3, elR: 0.2 };
  const CHEER = { lean: 0, hop: 0, thL: 0.12, knL: 0.05, thR: -0.12, knR: 0.05, arL: 2.6, elL: 0.15, arR: -2.6, elR: -0.15 };
  const mix = (a, b, t) => { const o = {}; for (const k in a) o[k] = lerp(a[k], b[k], t); return o; };

  // The kick as keyframes. Monotone cubic in between: limbs never stop dead or overshoot a pose.
  const CONTACT = 985;
  const SWING = [[860, WINDUP], [CONTACT, STRIKE], [1110, FOLLOW], [1370, CHEER]];
  const track = (keys, t) => {
    const n = keys.length;
    if (t <= keys[0][0]) return { ...keys[0][1] };
    if (t >= keys[n - 1][0]) return { ...keys[n - 1][1] };
    let i = 0;
    while (t > keys[i + 1][0]) i++;
    const h = keys[i + 1][0] - keys[i][0], u = (t - keys[i][0]) / h, o = {};
    for (const k in keys[i][1]) {
      const slope = j => (keys[j + 1][1][k] - keys[j][1][k]) / (keys[j + 1][0] - keys[j][0]);
      const tangent = j => {
        if (j === 0 || j === n - 1) return 0;
        const a = slope(j - 1), b = slope(j);
        return a * b <= 0 ? 0 : 2 * a * b / (a + b);
      };
      const a = keys[i][1][k], b = keys[i + 1][1][k];
      o[k] = a + (b - a) * u * u * (3 - 2 * u) + h * u * (1 - u) * (tangent(i) * (1 - u) - tangent(i + 1) * u);
    }
    return o;
  };

  /* ---------- Cover: the kick ---------- */
  const link = document.querySelector('.toc a[href="free-time/"]');
  const sun = document.querySelector('.sun');
  if (link && sun) {
    const main = document.querySelector('main');
    const body = document.body;
    let run = null;

    const reset = () => {
      if (run) { cancelAnimationFrame(run.raf); run.stage.remove(); run.off(); }
      run = null;
      sun.style.transform = main.style.transform = main.style.willChange = body.style.cssText = '';
    };

    const finish = kicked => {
      if (!run) return;
      if (kicked) {
        try { sessionStorage.setItem(KEY, JSON.stringify({ x: run.P[0] / innerWidth, y: run.P[1] / innerHeight, d: run.D, at: Date.now() })); } catch (e) {}
      }
      run.kicked = kicked;
      cancelAnimationFrame(run.raf);
      run.off();
      location.href = link.href;
    };

    const start = () => {
      const W = innerWidth, H = innerHeight, gap = gapPx();
      const r = sun.getBoundingClientRect();
      const S = r.width, cx = r.left + S / 2, cy = r.top + S / 2;
      const D = ballSize(S);
      const G = H - gap - Math.max(18, H * 0.05);              // the floor
      // The apex, where the pages swap, stays left of the goal so the ball can roll in through its mouth.
      const goalW = W <= 520 ? 76 : 112;
      const apexX = Math.min(Math.min(Math.max(cx, W * 0.4), W * 0.62) + W * 0.2, W - gap - goalW * 2.2);
      const K = [Math.min(Math.max(cx, W * 0.4), W * 0.62, apexX - W * 0.1), G - D / 2];
      const P = [apexX, H * 0.24];
      const FH = Math.round(D * 2.15), unit = FH / 100;        // figure height, px per unit
      const plantX = K[0] - D / 2 + 2 - Math.sin(STRIKE.thR) * 44 * unit;
      const startX = gap - 40 * unit;
      const frame = getComputedStyle(body).getPropertyValue('--frame').trim();
      const from = frame.startsWith('#') && frame.length === 7
        ? [1, 3, 5].map(i => parseInt(frame.slice(i, i + 2), 16)) : [0xe4, 0xe4, 0xe1];

      const stage = document.createElement('div');
      stage.className = 'kick-stage';
      stage.setAttribute('aria-hidden', 'true');
      const fig = makeFigure(FH);
      stage.appendChild(fig.svg);
      body.appendChild(stage);
      const pre = document.createElement('link');
      pre.rel = 'prefetch'; pre.href = link.href;
      stage.appendChild(pre);

      const skip = e => {
        if (e.type === 'keydown' && e.key !== 'Escape') return;
        e.preventDefault();
        finish(false);
      };
      addEventListener('keydown', skip);
      addEventListener('click', skip, true);
      const off = () => { removeEventListener('keydown', skip); removeEventListener('click', skip, true); };

      run = { stage, off, P, D, raf: 0 };
      main.style.willChange = 'transform';
      let t0 = null;
      const place = (x, d, sx, sy, y) => {
        sun.style.transform = `translate(${(x - cx).toFixed(1)}px, ${(y - cy).toFixed(1)}px) scale(${(d / S * sx).toFixed(4)}, ${(d / S * sy).toFixed(4)})`;
      };

      const tick = now => {
        if (t0 === null) t0 = now;
        const t = now - t0;
        // Ball: drop to the floor with two dying bounces, wait, then fly up to the apex.
        let bx = K[0], by = K[1], d = D, sx = 1, sy = 1;
        if (t < CONTACT) {
          const u = seg(t, 0, 320);
          d = lerp(S, D, outQuad(u));
          bx = lerp(cx, K[0], outQuad(u));
          by = t < 320 ? lerp(cy, G - d / 2, inQuad(u))
            : K[1] - hop(seg(t, 320, 510), D * 0.28) - hop(seg(t, 510, 610), D * 0.07);
          const q = 0.05 * Math.sin(Math.PI * seg(t, 290, 390));
          sx = 1 + q; sy = 1 - q;
        } else {
          const v = seg(t, CONTACT, 1720);
          bx = lerp(K[0], P[0], outQuad(v));
          by = lerp(K[1], P[1], outQuad(v));
          const q = 0.07 * Math.sin(Math.PI * seg(t, CONTACT, CONTACT + 170));
          sx = 1 - q; sy = 1 + q;
        }
        sun.style.transformOrigin = '50% 50%';
        place(bx, d, sx, sy, by);

        // Figure: one continuous run-up that melts into the swing, then follow through and cheer.
        const x = lerp(startX, plantX, 1 - Math.pow(1 - seg(t, 100, CONTACT), 1.9));
        const pose = mix(runPose((x - startX) / (64 * unit) * Math.PI * 2), track(SWING, t), inOutSine(seg(t, 660, 860)));
        pose.hop += hop(seg(t, 1240, 1540), 8);
        drawFigure(fig, pose);
        fig.svg.style.transform = `translate(${(x - FH / 2).toFixed(1)}px, ${(G - FH * 0.96).toFixed(1)}px)`;

        // Camera: the sheet pans left with the ball while the frame warms to butter.
        const c = inQuad(seg(t, CONTACT + 15, 1740)); // still moving at the swap; the next page picks it up
        const pan = `translateX(${(-W * c).toFixed(1)}px)`;
        main.style.transform = pan;
        stage.style.transform = pan;
        const rgb = from.map((v, i) => Math.round(lerp(v, FREE_FRAME[i], c)));
        body.style.setProperty('--frame', `rgb(${rgb})`);

        if (t >= 1740) finish(true);
        else run.raf = requestAnimationFrame(tick);
      };
      run.raf = requestAnimationFrame(tick);
    };

    link.addEventListener('click', e => {
      if (reduced.matches || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      // No ball left (bike.js kicked it away): plain navigation.
      if (!sun.isConnected || 'gone' in sun.dataset) return;
      e.preventDefault();
      if (!run) start();
    });
    // Coming back (back button / bfcache) shows the cover as it was.
    addEventListener('pageshow', e => { if (e.persisted) reset(); });
    // Only the kick gets a cross-document view transition; every other link stays a plain navigation.
    addEventListener('pageswap', e => { if (e.viewTransition && !(run && run.kicked)) skip(e.viewTransition); });
    return;
  }

  /* ---------- Mini goal ----------
     A flat side view, line-drawn like the figure, with its mouth to the left, in an
     86 x 58 box. The ball rests at x = 56, y = 50 (kick.css uses the same numbers).
     `b` pushes the back net out, in the same units. */
  function makeGoal() {
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'kick-goal');
    svg.setAttribute('viewBox', '0 0 86 58');
    svg.setAttribute('aria-hidden', 'true');
    const path = cls => { const el = document.createElementNS(NS, 'path'); el.setAttribute('class', cls); svg.appendChild(el); return el; };
    const net = path('kick-goal__net'), frame = path('kick-goal__frame');
    const draw = b => {
      const back = s => `${(48 + 30 * s + b * Math.sin(Math.PI * Math.pow(s, 1.5))).toFixed(2)} ${(10 + 40 * s).toFixed(2)}`;
      const curve = [...Array(13).keys()].map(i => back(i / 12)).join('L');
      frame.setAttribute('d', `M25 50V10H48L${curve}Z`);
      net.setAttribute('d', `M25 20L${back(0.25)}M25 30L${back(0.5)}M25 40L${back(0.75)}M36 10V50M47 10V50M${back(0.33)}V50M${back(0.67)}V50`);
    };
    draw(0);
    return { svg, draw };
  }

  /* ---------- Free time: the ball lands and rolls into the goal ---------- */
  if (!document.body.classList.contains('page-free-time')) return;
  addEventListener('pageswap', e => { if (e.viewTransition) skip(e.viewTransition); });
  const root = document.documentElement;
  let state = null;
  try { state = JSON.parse(sessionStorage.getItem(KEY)); sessionStorage.removeItem(KEY); } catch (e) {}
  const arriving = root.classList.contains('kick-arrive');
  if (!arriving || !state || Date.now() - state.at > 15000 || reduced.matches) {
    root.classList.remove('kick-arrive');
    return;
  }

  const W = innerWidth, H = innerHeight, gap = gapPx();
  const goal = makeGoal();
  document.body.appendChild(goal.svg);
  const unit = goal.svg.getBoundingClientRect().width / 86;
  const ball = document.createElement('div');
  ball.className = 'kick-ball';
  ball.setAttribute('aria-hidden', 'true');
  document.body.appendChild(ball);
  // Measure the resting spot from the CSS, so the landing and the rest agree.
  ball.classList.add('kick-ball--rest');
  const rest = ball.getBoundingClientRect();
  ball.classList.remove('kick-ball--rest');
  const small = rest.width;
  const D = state.d, P = [state.x * W, state.y * H];
  const R = [rest.left + small / 2, rest.top + small / 2];
  const movers = [...document.querySelectorAll('.runhead, .chapter'), goal.svg];
  const painting = document.querySelector('.painting');
  ball.style.width = ball.style.height = `${D}px`;

  // The ball reaches the net still moving; a damped spring takes over at that same speed.
  const HIT = 1400, END = 2500, PAN = 900, CARRY = 0.7;
  const dist = R[0] - P[0], w = 2 * Math.PI / 560;
  const roll = u => u * u * (3 - 2 * u) + CARRY * u * u * (u - 1);
  let t0 = null, panned = false;
  // The clock starts on the first painted frame, so nothing is skipped while the page swaps in.
  const tick = now => {
    if (t0 === null) t0 = now;
    const t = now - t0;
    // Height: fall from the apex, two dying bounces, then roll along the floor.
    const d = lerp(D, small, outQuad(seg(t, 0, 580)));
    const floor = R[1] + small / 2 - d / 2;
    const drop = floor - P[1];
    const y = t < 580 ? lerp(P[1], floor, inQuad(seg(t, 0, 580)))
      : floor - hop(seg(t, 580, 830), Math.min(44, drop * 0.12)) - hop(seg(t, 830, 960), Math.min(10, drop * 0.03));
    let x;
    if (t < HIT) x = P[0] + dist * roll(t / HIT);
    else {
      const s = t - HIT, fade = 1 - seg(t, END - 300, END);
      const give = CARRY * dist / HIT / w * Math.exp(-0.005 * s) * Math.sin(w * s) * fade;
      x = R[0] + give;
      goal.draw(Math.max(-1.5, give / unit));
    }
    ball.style.transform = `translate(${(x - D / 2).toFixed(2)}px, ${(y - D / 2).toFixed(2)}px) scale(${(d / D).toFixed(4)})`;

    // Camera: the page and goal slide in from the right, carrying on the pan and easing to a stop.
    if (t < PAN) {
      const c = Math.pow(1 - seg(t, 0, PAN), 3);
      for (const m of movers) m.style.transform = `translateX(${(W * c).toFixed(1)}px)`;
    } else if (!panned) {
      panned = true;
      for (const m of movers) m.style.transform = '';
      root.classList.remove('kick-arrive');
      painting?.animate([{ opacity: 0 }, { opacity: 0.2 }], { duration: 600, easing: 'ease-out' });
    }

    if (t < END) { requestAnimationFrame(tick); return; }
    goal.draw(0);
    ball.style.cssText = '';
    ball.classList.add('kick-ball--rest');
  };
  requestAnimationFrame(tick);

  // Where the text column reaches the corner, clear out of the way once the reader scrolls.
  addEventListener('scroll', () => root.classList.toggle('kick-away', scrollY > 40), { passive: true });
})();
