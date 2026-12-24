// The Motherlode on the page. Reels, paytable and odds are the game's own (Assets/Scripts/Sim/Casino/Slots.cs), and
// Tools/check_page_slot.js proves it. As in the game, the rules decide a spin first; then the reels run to where it stopped.
(function () {
  'use strict';

  // ---------- the rules ----------
  var ROCK = 0, COPPER = 3, GEM = 6, DYNAMITE = 7;
  var NAMES = ['rock', 'pickaxe', 'lantern', 'copper', 'silver', 'gold', 'gem', 'dynamite'];
  var THREE = [0, 6, 12, 20, 40, 100, 300, 50];
  var BETS = [5, 10, 25, 50], START = 100;
  var reels = [0, 1, 2].map(function (r) {
    var strip = [], i = 0;
    [5, 4, 3, 3, 2, 1, 1, 1].forEach(function (n, s) { while (n--) strip[(i++ * 7 + r * 3) % 20] = s; });
    return strip;
  });

  // what three symbols pay, in bets, what that is called, and which symbol did it (-1: all three)
  function pays(a, b, c) {
    function count(s) { return (a === s) + (b === s) + (c === s); }
    function ore(s) { return s >= COPPER && s <= GEM; }
    if (a === b && b === c && a !== ROCK)
      return [THREE[a], a === GEM ? 'Motherlode! Three gems' : a === DYNAMITE ? 'Blast! Three dynamite' : 'Three ' + NAMES[a] + (a < COPPER ? 's' : ''), -1];
    if (count(GEM) === 2) return [15, 'Two gems', GEM];
    if (ore(a) && ore(b) && ore(c)) return [3, 'Mixed ore', -1];
    if (count(DYNAMITE) === 2) return [3, 'Two dynamite', DYNAMITE];
    if (count(GEM)) return [2, 'A gem', GEM];
    if (a === b && a !== ROCK || a === c && a !== ROCK || b === c && b !== ROCK) return [1, 'A pair', -1];
    return [0, '', -1];
  }

  // one of the twenty stops, each as likely as the next (the last few numbers would favour the first stops, so they are drawn again)
  function stop() {
    var n = new Uint32Array(1);
    do crypto.getRandomValues(n); while (n[0] >= 4294967280);
    return n[0] % 20;
  }

  if (typeof module === 'object') { module.exports = { reels: reels, pays: pays, stop: stop }; return; }

  // ---------- the machine ----------
  var play = document.getElementById('play');
  if (!play || !window.crypto || !window.ResizeObserver) return;
  function $(q) { return play.querySelector(q); }
  var face = $('canvas'), pen = face.getContext('2d'), till = $('.cash'), said = $('.said'), sum = $('.sum'), go = $('.spin'), more = $('.more-cash');
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var cash = START, put = 0, got = 0, spins = 0, busy = false, broke = false, asked = false;
  play.hidden = false;

  // The picture is 1080 x 1350, taken 4.2 m in front of the machine and 1.41 m up. A drum is 0.30 m across the radius with its
  // middle at 1.17 m, twenty stops round. Angles count up from the middle of its front.
  var W = 1080, FOCAL = 675 / Math.tan(8.6 * Math.PI / 180), STEP = Math.PI / 10, TOP = 769, END = 1079;
  function scale(a) { return FOCAL / (4.624 - 0.3 * Math.cos(a)); }                      // picture dots a metre, that far away
  function height(a) { return 675 + scale(a) * (0.24 - 0.3 * Math.sin(a)); }
  // how the saloon lights the reels: what each row of the window leaves of red, green and blue (printed by make_site_media.py)
  var LIGHT = [[0, 207, 193, 185], [30, 202, 192, 185], [58, 199, 190, 185], [63, 203, 193, 187], [67, 213, 201, 191], [71, 226, 212, 198],
    [76, 239, 223, 209], [110, 240, 224, 210], [180, 228, 211, 197], [240, 211, 195, 180], [285, 191, 179, 168], [309, 193, 172, 161]];
  var LAMPS = [];
  (function () {
    var i, m = FOCAL / 4.312;
    function lamp(x, y) { LAMPS.push([540 + m * x, 675 - m * (y - 1.41)]); }
    for (i = 0; i < 13; i++) lamp(-0.3 + i * 0.05, 1.952);
    for (i = 0; i < 3; i++) lamp(0.318, 1.91 - i * 0.06);
    for (i = 0; i < 13; i++) lamp(0.3 - i * 0.05, 1.748);
    for (i = 0; i < 3; i++) lamp(-0.318, 1.79 + i * 0.06);
  })();

  var art = new Image(), dark = new Image(), k = 0, rows = [], sharp = [], blurred = [];
  function sheet(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

  // for this size of picture: which part of a drum each row of dots shows, and the three drums unrolled, as they are and as a blur
  function fit() {
    var w = Math.min(W, Math.round(face.clientWidth * 2));                             // finer than most screens, so the symbols stay sharp on all of them
    if (!w || !art.naturalWidth || w / W === k) return;
    k = w / W;
    face.width = w; face.height = Math.round(1350 * k);
    var y, lo, hi, mid, n, tw = Math.ceil(0.13 * scale(0) * k), th = Math.round(0.3 * STEP * scale(0) * k);
    rows = [];
    for (y = Math.floor(TOP * k); y < END * k; y++) {
      for (lo = -0.7, hi = 0.7, n = 0; n < 24; n++) { mid = (lo + hi) / 2; if (height(mid) > (y + 0.5) / k) lo = mid; else hi = mid; }
      rows.push({ y: y, off: lo / STEP, m: scale(lo) * k });
    }
    sharp = reels.map(function (strip) {
      var c = sheet(tw, th * 22), p = c.getContext('2d');
      p.imageSmoothingQuality = 'high';
      for (var i = -1; i <= 20; i++) p.drawImage(art, strip[(i + 20) % 20] * 160, 0, 160, 116, 0, (20 - i) * th, tw, th);
      return c;
    });
    blurred = sharp.map(function (from) {
      var c = sheet(tw, th * 22), p = c.getContext('2d'), n = 14;
      for (var i = 0; i < n; i++) { p.globalAlpha = 1 / (i + 1); p.drawImage(from, 0, (i / (n - 1) - 0.5) * th * 0.32); }
      return c;
    });
    draw();
    if (asked) { asked = false; spin(); }
  }

  var pos = [0, 0, 0], fast = [false, false, false], won = null, off = null;
  function draw() {
    if (!k) return;
    pen.clearRect(0, 0, face.width, face.height);
    for (var r = 0; r < 3; r++) reel(r);
    if (won) won.forEach(frame);
    if (off) LAMPS.forEach(function (at, n) {
      if (off(n) && dark.naturalWidth) pen.drawImage(dark, n % 8 * 44, Math.floor(n / 8) * 44, 44, 44, (at[0] - 22) * k, (at[1] - 22) * k, 44 * k, 44 * k);
    });
  }
  function reel(r) {
    var tape = (fast[r] ? blurred : sharp)[r], th = tape.height / 22, at = (r - 1) * 0.15, i, q, s, h, g, x0, x1;
    for (i = 0; i < rows.length; i++) {
      q = rows[i]; h = i ? rows[i - 1].off - q.off : q.off - rows[1].off;             // the stops this row covers: more where the drum curves away
      s = ((pos[r] + q.off) % 20 + 20) % 20; if (s >= 19.5) s -= 20;
      pen.drawImage(tape, 0, (20.5 - s - h / 2) * th, tape.width, h * th, 540 * k + (at - 0.065) * q.m, q.y, 0.13 * q.m, 1);
    }
    x0 = 540 * k + (at - 0.065) * scale(0) * k; x1 = 540 * k + (at + 0.065) * scale(0) * k;
    pen.save();
    pen.beginPath();                                                                  // the drum's outline, a touch narrower at the ends
    rows.forEach(function (q) { pen.lineTo(540 * k + (at - 0.065) * q.m, q.y + 0.5); });
    rows.slice().reverse().forEach(function (q) { pen.lineTo(540 * k + (at + 0.065) * q.m, q.y + 0.5); });
    pen.clip();
    g = pen.createLinearGradient(0, TOP * k, 0, END * k);
    LIGHT.forEach(function (l) { g.addColorStop(l[0] / 310, 'rgb(' + l.slice(1) + ')'); });
    pen.globalCompositeOperation = 'multiply';
    pen.fillStyle = g; pen.fillRect(x0 - 2, rows[0].y, x1 - x0 + 4, rows.length);
    pen.restore();
    pen.fillStyle = won ? 'rgb(255, 214, 120)' : 'rgb(251, 161, 117)';                // the pay line
    pen.globalAlpha = 0.25; pen.fillRect(x0, 918 * k, x1 - x0, 9.5 * k);
    pen.globalAlpha = 1; pen.fillRect(x0, 920.4 * k, x1 - x0, 4.7 * k);
  }
  function frame(on, r) {
    if (!on) return;
    var x = 540 + (r - 1) * 0.15 * scale(0), t = height(STEP / 2), b = height(-STEP / 2), w = 0.065 * scale(0);
    pen.save();
    pen.strokeStyle = '#ffd97f'; pen.lineWidth = 6 * k; pen.shadowColor = 'rgba(255, 190, 70, .9)'; pen.shadowBlur = 16 * k;
    pen.strokeRect((x - w + 3) * k, (t + 3) * k, (2 * w - 6) * k, (b - t - 6) * k);
    pen.restore();
  }

  // ---------- a spin ----------
  var STOPS = [0.95, 1.35, 1.75], SETTLE = 0.3, SPEED = 16, KICK = 4.70158;             // the game's own timing (SlotMachineView.cs)
  function whole(x) { return (x % 20 + 20) % 20; }
  function money(n) { return n.toLocaleString('en-US'); }
  function bet() { return +$('input:checked').value; }

  function spin() {
    if (busy || broke) return;
    if (!k) { asked = true; said.textContent = 'Loading the reels.'; return; }          // pressed before its pictures came: spin when they do
    var b = bet(), to = [stop(), stop(), stop()];
    var line = to.map(function (n, r) { return reels[r][n]; }), pay = pays(line[0], line[1], line[2]);
    busy = true; won = null;
    cash -= b; put += b; spins++;
    till.textContent = money(cash);
    said.textContent = ''; said.className = 'said';
    ready();
    var began = 0, runs = to.map(function (n, r) {
      var t1 = STOPS[r] - SETTLE, need = whole(n - pos[r]), travel = need + 20 * Math.round((SPEED * (t1 + SETTLE / KICK) - need) / 20);
      if (travel < 20) travel += 20;
      return { from: pos[r], travel: travel, t1: t1, v: travel / (t1 + SETTLE / KICK) };
    });
    off = null;
    requestAnimationFrame(function step(now) {
      began = began || now;
      var t = (now - began) / 1000;
      if (calm) {                                                                      // less motion was asked for: the last three stops roll by, slowing down
        to.forEach(function (n, r) { var left = 1 - Math.min(1, t / (0.6 + r * 0.2)); pos[r] = whole(n - 3 * left * left); });
        draw();
        if (t < 1.1) requestAnimationFrame(step); else land(b, line, pay);
        return;
      }
      runs.forEach(function (a, r) {
        var x = (t - a.t1) / SETTLE, e = x - 1;
        if (x < 0) { pos[r] = whole(a.from + a.v * t); fast[r] = true; return; }
        if (x > 1) { pos[r] = to[r]; fast[r] = false; return; }
        pos[r] = whole(a.from + a.v * a.t1 + (a.travel - a.v * a.t1) * (1 + 2.70158 * e * e * e + 1.70158 * e * e));
        fast[r] = a.v * (1 - x) * (1 - x) > 7;
      });
      off = function (n) { return (n + Math.floor(t * 18)) % 4 !== 0; };
      if (t < STOPS[2] + 0.12) { draw(); requestAnimationFrame(step); return; }
      off = null;
      land(b, line, pay);
    });
  }

  function land(b, line, pay) {
    var win = b * pay[0];
    cash += win; got += win; busy = false;
    till.textContent = money(cash);
    won = pay[0] > 1 ? line.map(function (s) { return pay[2] < 0 || s === pay[2]; }) : null;
    said.className = 'said' + (pay[0] > 1 ? ' won' : '');
    said.innerHTML = '<span class="hide"></span>';
    said.firstChild.textContent = line.map(function (s) { return NAMES[s]; }).join(', ') + '. ';
    said.append(pay[0] > 1 ? pay[1] + '. You win ' + money(win) + '.' : pay[0] ? 'A pair. You get your ' + money(b) + ' back.' : 'No win.');
    sum.textContent = spins + (spins === 1 ? ' spin' : ' spins') + ' so far: you bet ' + money(put) + ' and got ' + (got ? money(got) : 'nothing') + ' back.';
    broke = cash < BETS[0];
    if (broke) said.textContent = 'Out of cash. The mine is hiring.';
    more.hidden = !broke;
    ready();
    draw();
    if (won && !calm) flash(pay[0] >= 50 ? 6 : 2.6, pay[0] >= 50);
  }

  function flash(seconds, big) {                                                       // the lamps, as in the game: every other one, or all of them for a big win
    var began = 0;
    requestAnimationFrame(function step(now) {
      if (busy) return;
      began = began || now;
      var t = (now - began) / 1000;
      off = t > seconds ? null : big ? function (n) { return Math.floor(t * 6) % 2 && (n + Math.floor(t * 20)) % 3; }
        : function (n) { return (n + Math.floor(t * 9)) % 2; };
      draw();
      if (off) requestAnimationFrame(step);
    });
  }

  // what can be pressed now: a bet you can't pay for can't be chosen (during a spin the bets stay as they are: it may still pay)
  function ready() {
    if (!busy) {
      play.querySelectorAll('input').forEach(function (i) { i.disabled = +i.value > cash; });
      if (!broke && bet() > cash) $('input[value="' + BETS.filter(function (b) { return b <= cash; }).pop() + '"]').checked = true;
    }
    go.setAttribute('aria-disabled', busy || broke);
    go.textContent = 'Spin for ' + money(bet());
  }

  go.addEventListener('click', spin);
  $('.cab').addEventListener('click', spin);
  $('.bets').addEventListener('change', ready);
  $('.again').addEventListener('click', function () {
    cash = START; broke = false; put = got = spins = 0;
    till.textContent = money(cash); said.textContent = 'Another ' + money(START) + '. Good luck.'; said.className = 'said'; sum.textContent = '';
    more.hidden = true; won = null; ready(); draw(); go.focus();
  });
  ready();

  // its pictures are fetched when the machine is about to come into view
  new IntersectionObserver(function (seen, watch) {
    if (!seen.some(function (e) { return e.isIntersecting; })) return;
    watch.disconnect();
    art.onload = fit; art.onerror = function () { play.hidden = true; };                // no reels, no machine
    art.src = 'img/machine-symbols.webp'; dark.src = 'img/machine-lamps.webp';
    new ResizeObserver(fit).observe(face);
  }, { rootMargin: '800px' }).observe(play);
})();
