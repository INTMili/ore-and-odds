// Adds to a page that already works without it: film that plays only while it's in view, a depth gauge, a viewer for the
// trailer and the pictures.
(function () {
  'use strict';
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches, held = still, busy = false;
  var loops = [].slice.call(document.querySelectorAll('video.loop')), seen = new Set();

  function run() {
    loops.forEach(function (v) {
      if (seen.has(v) && !held && !busy && !document.hidden) { var p = v.play(); if (p) p.catch(function () {}); }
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

  // the trailer and the pictures open over the page; without this script they open as plain links
  if (!window.HTMLDialogElement) return;
  function viewer(name, thing, after) {
    var box = document.createElement('dialog'), text = document.createElement('p'), shut = document.createElement('button'), on = false;
    shut.textContent = 'Close'; shut.type = 'button';
    box.setAttribute('aria-label', name);
    box.append(shut, thing, text);
    document.body.appendChild(box);
    function gone() { if (on) { on = busy = false; if (after) after(); run(); } }
    box.onclick = function (e) { if (e.target !== thing || thing.tagName === 'IMG') { gone(); box.close(); } };
    box.addEventListener('cancel', gone);                       // the Escape key; "close" alone can come most of a second late
    box.addEventListener('close', function () { if (!box.open) gone(); });
    return function (words) { text.textContent = words; on = busy = true; run(); box.showModal(); };
  }
  function plain(e) { return e.ctrlKey || e.metaKey || e.shiftKey || e.button; }

  var link = document.getElementById('trailer');
  if (link) {
    var tape = document.createElement('video'), cinema = viewer('The trailer', tape, function () { tape.pause(); tape.currentTime = 0; });
    tape.controls = true; tape.playsInline = true; tape.preload = 'none'; tape.src = link.href;
    tape.setAttribute('aria-label', 'The trailer: down the mine, a cave-in, then the saloon and its games');
    link.addEventListener('click', function (e) {
      if (plain(e)) return;
      e.preventDefault();
      cinema('Filmed in the full game, which is still in development. Slot sounds: elevenlabs.io');
      var p = tape.play(); if (p) p.catch(function () {});        // asked for with a click, so it may have its sound
    });
  }

  var big = document.createElement('img'), show = viewer('Picture', big);
  document.querySelectorAll('.games a, .crew a').forEach(function (a) {
    a.addEventListener('click', function (e) {
      if (plain(e)) return;
      e.preventDefault();
      big.src = a.href; big.alt = a.querySelector('img').alt;
      show(big.alt);
    });
  });
})();
