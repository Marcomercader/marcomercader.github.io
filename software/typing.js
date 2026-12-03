// Software: the corner hand types a quick burst when the page opens, then fades away.
(function () {
  var svg = document.querySelector('.typist');
  if (!svg) return;

  // A 1s burst from .2s to 1.2s, a short rest, then a .4s fade starting at 1.4s.
  setTimeout(function () { svg.classList.add('is-gone'); }, 1400);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var fingers = svg.querySelectorAll('.finger');
  var keys = svg.querySelectorAll('.key');
  var last = -1;

  function tap(hold) {
    var i;
    do { i = Math.floor(Math.random() * fingers.length); } while (i === last);
    last = i;
    var f = fingers[i], k = keys[i + 1];
    f.classList.add('is-down');
    k.classList.add('is-down');
    setTimeout(function () { f.classList.remove('is-down'); k.classList.remove('is-down'); }, hold);
  }

  function burst(until) {
    if (performance.now() > until) return;
    tap(38);
    setTimeout(function () { burst(until); }, 55 + Math.random() * 35);
  }

  setTimeout(function () { burst(performance.now() + 1000); }, 200);
})();
