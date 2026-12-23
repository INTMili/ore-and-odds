// Adds to a page that already works without it: film that plays only while it's in view, a depth gauge, a picture viewer.
(function () {
  'use strict';
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches, held = still;
  var loops = [].slice.call(document.querySelectorAll('video.loop')), seen = new Set();

  function run() {
    loops.forEach(function (v) {
      if (seen.has(v) && !held && !document.hidden) { var p = v.play(); if (p) p.catch(function () {}); }
      else v.pause();
    });
  }
  var watch = new IntersectionObserver(function (list) {
    list.forEach(function (e) { if (e.isIntersecting) seen.add(e.target); else seen.delete(e.target); });
    run();
  }, { rootMargin: '120px' });
  loops.forEach(function (v) { v.muted = true; watch.observe(v); });
  document.addEventListener('visibilitychange', run);

  var hold = document.createElement('button');
  hold.type = 'button'; hold.className = 'hold';
  function label() { hold.textContent = held ? 'Play the film' : 'Pause the film'; }
  hold.onclick = function () { held = !held; label(); run(); };
  label();
  document.querySelector('.surface').appendChild(hold);

  // the gauge follows the middle of the window down the cut-away mine
  var cut = document.querySelector('.cut-in'), gauge = document.createElement('div'), mark = document.createElement('b'), due = false;
  if (cut.offsetWidth > innerWidth) cut.parentNode.scrollLeft = cut.offsetWidth * 0.66 - innerWidth / 2;   // a phone sees part of it: start at the stairs
  gauge.className = 'gauge'; gauge.setAttribute('aria-hidden', 'true');
  for (var m = 0; m <= 25; m++) { var t = document.createElement('i'); t.style.top = m * 4 + '%'; gauge.appendChild(t); }
  gauge.appendChild(mark);
  document.body.appendChild(gauge);
  function measure() {
    due = false;
    var r = cut.getBoundingClientRect(), d = Math.max(0, Math.min(25, ((innerHeight / 2 - r.top) / r.height - 0.2056) / 0.02778));
    mark.style.top = d * 4 + '%';
    mark.textContent = Math.round(d) + ' m';
    gauge.classList.toggle('on', scrollY > innerHeight * 0.6);
  }
  function ask() { if (!due) { due = true; requestAnimationFrame(measure); } }
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', ask);
  measure();

  // pictures open over the page; without this script they open as plain links
  if (!window.HTMLDialogElement) return;
  var box = document.createElement('dialog'), big = document.createElement('img'), text = document.createElement('p'), shut = document.createElement('button');
  shut.textContent = 'Close'; shut.type = 'button';
  box.setAttribute('aria-label', 'Picture');
  box.append(shut, big, text);
  document.body.appendChild(box);
  shut.onclick = function () { box.close(); };
  box.onclick = function (e) { if (e.target !== shut) box.close(); };
  document.querySelectorAll('.games a, .crew a').forEach(function (a) {
    a.addEventListener('click', function (e) {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
      e.preventDefault();
      big.src = a.href; big.alt = text.textContent = a.querySelector('img').alt;
      box.showModal();
    });
  });
})();
