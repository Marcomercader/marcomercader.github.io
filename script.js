(() => {
  'use strict';

  // Hobby photos open larger in a dialog.
  const dialog = document.getElementById('hobby-modal');
  if (!dialog) return;
  const photo = document.getElementById('hobby-photo');
  const fallback = document.getElementById('hobby-fallback');
  let lastTrigger;
  photo.addEventListener('load', () => { photo.hidden = false; fallback.hidden = true; });
  photo.addEventListener('error', () => { photo.hidden = true; fallback.hidden = false; });
  document.querySelectorAll('[data-hobby]').forEach(button => {
    button.addEventListener('click', () => {
      lastTrigger = button;
      const label = button.textContent.trim();
      document.getElementById('hobby-title').textContent = label;
      photo.hidden = true;
      fallback.hidden = true;
      photo.alt = `${label} photo`;
      // Reuse the thumbnail's resolved URL so this works from any page depth.
      photo.src = button.querySelector('img')?.src || `../assets/hobbies/${button.dataset.hobby}.jpg`;
      dialog.showModal();
    });
  });
  document.getElementById('close-hobby').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    const box = dialog.getBoundingClientRect();
    if (event.target === dialog && (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom)) dialog.close();
  });
  dialog.addEventListener('close', () => lastTrigger?.focus());
})();


// Light-leak transition from an earlier version. Inactive unless <body> has class="light-leak-page".
(() => {
  'use strict';
  const page = document.querySelector('.light-leak-page');
  if (!page) return;
  const projects = document.getElementById('projects');
  const experience = document.getElementById('experience');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const pointer = matchMedia('(pointer: fine)');
  let seam = 0;
  let frame = 0;
  let pointerX = 0;
  let pointerY = 0;

  function paint() {
    frame = 0;
    const progress = Math.max(-1, Math.min(1,
      (seam - window.scrollY - innerHeight / 2) / innerHeight));
    const x = reduced.matches ? 0 : pointerX * 14;
    const y = reduced.matches ? 0 : progress * 24 + pointerY * 10;
    page.style.setProperty('--leak-x', `${x.toFixed(2)}px`);
    page.style.setProperty('--leak-y', `${y.toFixed(2)}px`);

  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(paint);
  }
  function measure() {
    const pageTop = page.getBoundingClientRect().top;
    const top = projects.getBoundingClientRect().bottom - pageTop + 12;
    const bottom = experience.getBoundingClientRect().top - pageTop - 18;
    seam = (top + bottom) / 2;
    page.style.setProperty('--transition-top', `${top}px`);
    page.style.setProperty('--transition-height', `${bottom - top}px`);
    page.style.setProperty('--seam', `${seam}px`);
    schedule();
  }
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', measure, { passive: true });
  window.addEventListener('pointermove', event => {
    if (reduced.matches || !pointer.matches) return;
    pointerX = event.clientX / innerWidth * 2 - 1;
    pointerY = event.clientY / innerHeight * 2 - 1;
    schedule();
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => {
    pointerX = pointerY = 0;
    schedule();
  });
  reduced.addEventListener('change', schedule);
  new ResizeObserver(measure).observe(document.querySelector('main'));
  document.fonts.ready.then(measure);
  measure();
})();


(() => {
  'use strict';
  // Free time: "Hobbies" opens the photo gallery in a pop-up.
  const toggle = document.querySelector('.reveal[aria-controls="hobbies-dialog"]');
  const box = document.getElementById('hobbies-dialog');
  if (!toggle || !box) return;
  toggle.addEventListener('click', () => box.showModal());
  box.querySelector('[data-close]').addEventListener('click', () => box.close());
  box.addEventListener('click', e => { if (e.target === box) box.close(); });
})();

// Free time: hovering an activity sketches its photo in below the list.
(() => {
  const triggers = document.querySelectorAll('.sketch-trigger');
  if (!triggers.length) return;
  const show = name => document.querySelectorAll('.sketch').forEach(img => img.classList.toggle('is-on', img.dataset.sketch === name));
  triggers.forEach(t => {
    t.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') show(t.dataset.sketch); });
    t.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') show(null); });
    t.addEventListener('focus', () => show(t.dataset.sketch));
    t.addEventListener('blur', () => show(null));
    t.addEventListener('click', () => {
      const on = document.querySelector(`.sketch[data-sketch="${t.dataset.sketch}"]`)?.classList.contains('is-on');
      show(on && matchMedia('(hover: none)').matches ? null : t.dataset.sketch);
    });
  });
})();
