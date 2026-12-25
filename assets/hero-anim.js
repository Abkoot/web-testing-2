/* Koot hero animation: one continuous film drawn on a canvas. A scene per category, then a carousel of
   category cards that glides past and stops on the final frame.
   Everything is a function of time (render(t)), so it can be paused, replayed or jumped to any moment.
   Markup: <canvas class="hv-canvas"> inside .film. */
(function () {
  var cv = document.querySelector('.hv-canvas'); if (!cv) return;
  var c = cv.getContext('2d');
  var CATS = ['fries', 'vegetables', 'fruits', 'seafood', 'sauces', 'pickles'];
  var D = 2.1, FILM = CATS.length * D;                    /* seconds per category, length of the scenes */
  var ZOOM = .8, STEP = .76, TURNS = 7, END = FILM + ZOOM + .1 + TURNS * STEP + .9;   /* carousel: zoom out, time per card, cards passed */
  /* group shots: rows from back to front, file names in assets/img/hero. h = pack height, step = height of each tier (shares of L.U),
     w = pack width / height, gap = spacing in pack widths, front = how much bigger the front row is, tilt = lean of the row ends */
  var TEAM = [
    { hero: 'french-fries-9-mm-printed-2-5-kg', h: .6, step: .05, gap: 1.56, front: 1.27, tilt: .1, rows: [['french-fries-9-mm-transparent-2-5-kg', 'coated-french-fries-2-5-kg'], ['french-fries-9-mm-printed-2-5-kg']] },
    { hero: 'mixed-vegetables-4-way-2-5-kg', h: .6, step: .4, rows: [['broccoli-2-5-kg', 'sweetcorn-2-5-kg'], ['green-peas-2-5-kg', 'mixed-vegetables-4-way-2-5-kg', 'okra-zero-2-5-kg']] },
    { hero: 'strawberries-printed-2-5-kg', h: .6, step: .05, gap: 1.56, front: 1.27, tilt: .1, rows: [['mango-slices-2-5-kg', 'guava-pulp-1-kg'], ['strawberries-printed-2-5-kg']] },
    { hero: 'raw-peeled-shrimp-tail-on-jumbo-1-kg', h: .6, step: .05, gap: 1.56, front: 1.27, tilt: .1, rows: [['white-fish-fillets', 'cooking-shrimp-1-kg'], ['raw-peeled-shrimp-tail-on-jumbo-1-kg']] },
    { hero: 'ketchup-5-kg', h: .555, step: .435, w: .55, gap: 1.3, rows: [['mayo-5-kg', 'mustard-5-kg'], ['ketchup-5-kg', 'big-tasty-sauce-5-kg']] },
    { hero: 'dill-pickles-5-kg', h: .88, step: 0, w: .62, rows: [['dill-pickles-5-kg', 'arabic-mix-mokhallil-5-kg']] }
  ];
  var SKY = ['#F4AE34', '#86C765', '#EC6476', '#AEE0E6', '#FBD7AC', '#DDE596'];
  var FLOOR = ['#E3962A', '#6DB04A', '#D94A5E', '#AEE0E6', '#F5BF83', '#C6D170'];
  var INK = ['#1F3F2E', '#1F3F2E', '#FFF4E2', '#12505F', '#B0151B', '#3F5A14'];
  var WATER = '#2E92AB', KETCHUP = '#C5171E';
  var hot = -1, lift = [0, 0, 0, 0, 0, 0], easing = 0;    /* hovered category, and how far each card is lifted (0 to 1) */
  var small = {}, img = {}, W = 0, H = 0, dpr = 1, L = {}, sprites = {};
  var PI = Math.PI, sin = Math.sin, cos = Math.cos, exp = Math.exp, max = Math.max, min = Math.min;

  function clamp(x) { return max(0, min(1, x)); }
  function seg(u, a, b) { return clamp((u - a) / (b - a)); }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function out(x) { return 1 - Math.pow(1 - x, 3); }
  function inOut(x) { return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
  function back(x) { return 1 + 2.7 * Math.pow(x - 1, 3) + 1.7 * Math.pow(x - 1, 2); }
  function squash(t, k) { return t < 0 ? 1 : 1 - (k || .22) * exp(-6.5 * t) * cos(17 * t); }
  function rnd(n) { var x = sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); }

  /* ---------- food pieces, each drawn in a 100 x 100 box around 0,0 ---------- */
  function blob(g, fill, fn) { g.fillStyle = fill; g.beginPath(); fn(g); g.fill(); }
  function poly(g, fill, pts, r) {
    g.fillStyle = g.strokeStyle = fill; g.lineJoin = 'round'; g.lineWidth = r || 3; g.beginPath();
    pts.forEach(function (p, i) { g[i ? 'lineTo' : 'moveTo'](p[0], p[1]); }); g.closePath(); g.fill(); g.stroke();
  }
  function grad(g, x0, y0, x1, y1, a, b) { var q = g.createLinearGradient(x0, y0, x1, y1); q.addColorStop(0, a); q.addColorStop(1, b); return q; }
  function slice(g) {                                      /* crinkle-cut pickle, also used giant as the wipe */
    function edge(r, d) { return function () { for (var i = 0; i <= 132; i++) { var a = i / 132 * 2 * PI, q = r + d * cos(a * 22); g.lineTo(cos(a) * q, sin(a) * q); } }; }
    blob(g, '#56751A', edge(46, 2)); blob(g, '#A9BC45', edge(41, 1.6)); blob(g, '#D3DC7C', edge(36, 1));
    g.save(); g.beginPath(); g.arc(0, 0, 36, 0, 7); g.clip(); g.lineWidth = 2.6; g.strokeStyle = 'rgba(150,170,60,.5)';
    for (var y = -32; y <= 32; y += 8) { g.beginPath(); g.moveTo(-40, y); g.lineTo(40, y); g.stroke(); }
    g.restore();
    for (var i = 0; i < 9; i++) { g.save(); g.rotate(i / 9 * 2 * PI); blob(g, '#F1F2BE', function () { g.ellipse(18, 0, 6, 2.6, 0, 0, 7); }); g.restore(); }
  }
  var FOOD = {
    fry: function (g) {
      poly(g, '#D98E12', [[-44, 2], [40, 2], [40, 10], [-44, 10]]);
      poly(g, grad(g, -44, 0, 44, 0, '#FFD766', '#F8BE36'), [[-44, 1], [-37, -8], [46, -8], [40, 1]]);
      poly(g, '#F3AE27', [[-44, 2], [40, 2], [40, 7], [-44, 7]], 1);
      poly(g, '#FBE7AC', [[41, 2], [46, -6], [46, 2], [41, 9]], 2);
    },
    pea: function (g) {
      blob(g, '#3F8E33', function () { g.arc(0, 0, 21, 0, 7); }); blob(g, '#66B64C', function () { g.arc(-1.5, -2.5, 18, 0, 7); });
      blob(g, '#B6E398', function () { g.ellipse(-7, -9, 6, 4, -.6, 0, 7); });
    },
    carrot: function (g) {
      poly(g, '#D9620F', [[2, 2], [26, -10], [26, 14], [2, 28]], 5); poly(g, '#F17F22', [[-24, -10], [2, 2], [2, 28], [-24, 14]], 5);
      poly(g, '#FFAA5C', [[-24, -10], [2, -22], [26, -10], [2, 2]], 5);
    },
    bean: function (g) {
      g.lineCap = 'round'; g.lineWidth = 21; g.strokeStyle = '#3B7F31'; g.beginPath(); g.moveTo(-28, 5); g.quadraticCurveTo(0, -7, 28, 5); g.stroke();
      g.lineWidth = 14; g.strokeStyle = '#5BA746'; g.beginPath(); g.moveTo(-28, 3); g.quadraticCurveTo(0, -9, 28, 3); g.stroke();
      blob(g, '#C6E5A2', function () { g.ellipse(32, 6, 5.5, 9, .35, 0, 7); });
    },
    corn: function (g) {
      blob(g, '#E9A60F', function () { g.moveTo(0, 21); g.bezierCurveTo(-30, 8, -20, -20, 0, -19); g.bezierCurveTo(20, -20, 30, 8, 0, 21); });
      blob(g, '#FFD34A', function () { g.moveTo(-1, 14); g.bezierCurveTo(-22, 4, -15, -16, -1, -15); g.bezierCurveTo(13, -16, 20, 4, -1, 14); });
      blob(g, '#FFF0B0', function () { g.ellipse(-6, -6, 4, 6, .4, 0, 7); });
    },
    berry: function (g) {
      function body() { g.moveTo(0, 44); g.bezierCurveTo(-16, 40, -46, 4, -34, -18); g.bezierCurveTo(-26, -32, -8, -28, 0, -24); g.bezierCurveTo(8, -28, 26, -32, 34, -18); g.bezierCurveTo(46, 4, 16, 40, 0, 44); }
      blob(g, grad(g, -30, -30, 26, 40, '#F23B4C', '#B80F2B'), body);
      blob(g, 'rgba(255,255,255,.28)', function () { g.ellipse(-20, -9, 6, 12, .35, 0, 7); });
      [[-12, -10], [4, -12], [20, -10], [-22, 5], [-4, 4], [13, 5], [27, 3], [-12, 19], [5, 20], [18, 18], [-2, 33]].forEach(function (p) { blob(g, '#FFD98A', function () { g.ellipse(p[0], p[1], 1.7, 2.8, 0, 0, 7); }); });
      for (var i = 0; i < 5; i++) { g.save(); g.translate(0, -25); g.rotate((i - 2) * .62); blob(g, i % 2 ? '#2E7D3A' : '#46A04C', function () { g.moveTo(-6, 0); g.quadraticCurveTo(-8, 14, 0, 24); g.quadraticCurveTo(8, 14, 6, 0); }); g.restore(); g.save(); g.translate(0, -25); g.rotate((i - 2) * .5 + PI); g.restore(); }
      g.strokeStyle = '#2E7D3A'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, -24); g.quadraticCurveTo(1, -36, 8, -41); g.stroke();
    },
    shrimp: function (g) {
      var a0 = -2.75, a1 = 1.45, n = 40, i, a, w, o = [], q = [];
      function at(k, side) { a = lerp(a0, a1, k); w = lerp(15, 6.5, Math.pow(k, 1.3)) * min(1, Math.sqrt(k * 9 + .12)); return [cos(a) * (27 + side * w), sin(a) * (27 + side * w)]; }
      for (i = 0; i <= n; i++) { o.push(at(i / n, 1)); q.unshift(at(i / n, -1)); }
      var e = at(1, 0);                                    /* tail fan */
      [-.55, 0, .55].forEach(function (r, k) { g.save(); g.translate(e[0], e[1]); g.rotate(a1 + PI / 2 + r); blob(g, k === 1 ? '#F0763F' : '#DD5427', function () { g.moveTo(-2, 0); g.quadraticCurveTo(10, -11, 25, -2); g.quadraticCurveTo(14, 9, -2, 0); }); g.restore(); });
      poly(g, grad(g, -30, -40, 30, 36, '#FFD9C6', '#F79A78'), o.concat(q), 2);
      g.strokeStyle = 'rgba(222,96,58,.6)'; g.lineWidth = 2.6; g.lineCap = 'round';
      for (i = 1; i < 7; i++) { var p = at(i / 7.2, .92), s = at(i / 7.2 + .035, -.55); g.beginPath(); g.moveTo(p[0], p[1]); g.quadraticCurveTo((p[0] + s[0]) / 2 + 2, (p[1] + s[1]) / 2 + 2, s[0], s[1]); g.stroke(); }
      g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 4; g.beginPath(); g.arc(0, 0, 34, -2.45, -1.2); g.stroke();
    },
    drop: function (g) {
      blob(g, KETCHUP, function () { g.moveTo(0, -34); g.bezierCurveTo(6, -14, 24, -2, 22, 14); g.bezierCurveTo(20, 34, -20, 34, -22, 14); g.bezierCurveTo(-24, -2, -6, -14, 0, -34); });
      blob(g, 'rgba(255,255,255,.45)', function () { g.ellipse(-10, 10, 4, 8, .3, 0, 7); });
    },
    water: function (g) { blob(g, '#E9FAFC', function () { g.arc(0, 0, 20, 0, 7); }); blob(g, '#7CC9D8', function () { g.arc(3, 4, 14, 0, 7); }); },
    pickle: slice,
    dill: function (g) {
      g.strokeStyle = '#3E7A2C'; g.lineCap = 'round'; g.lineWidth = 3.4; g.beginPath(); g.moveTo(0, 44); g.quadraticCurveTo(5, 0, 0, -42); g.stroke(); g.lineWidth = 2.2;
      for (var i = 0; i < 9; i++) [-1, 1].forEach(function (s) { var y = 26 - i * 8, l = 27 - i * 2.2; g.beginPath(); g.moveTo(2, y); g.lineTo(2 + s * l, y - 13); g.moveTo(2 + s * l * .5, y - 6.5); g.lineTo(2 + s * l * .62, y - 19); g.stroke(); });
    }
  };
  /* size of each piece as a share of the pack height */
  var SIZE = { fry: .3, pea: .19, carrot: .2, bean: .23, corn: .18, berry: .23, shrimp: .3, drop: .13, water: .09, pickle: .21, dill: .26 };

  function piece(kind, x, y, rot, k) {
    if (k < .02) return;
    var s = SIZE[kind] * L.U, px = Math.ceil(s * 1.25 * dpr), sp = sprites[kind];
    if (!sp) {
      sp = sprites[kind] = document.createElement('canvas'); sp.width = sp.height = px;
      var g = sp.getContext('2d'); g.translate(px / 2, px / 2); g.scale(px / 125, px / 125); FOOD[kind](g);
    }
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(k, k); c.drawImage(sp, -s * .625, -s * .625, s * 1.25, s * 1.25); c.restore();
  }

  /* ---------- stage ---------- */
  function layout() {
    var r = cv.getBoundingClientRect(); W = r.width; H = r.height; dpr = min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); sprites = {}; small = {}; c.imageSmoothingQuality = 'high';
    var phone = matchMedia('(max-width:720px)').matches, top = 14, A = H - top;
    L = { small: phone, X: W * (phone ? .5 : .637), top: top, A: A, U: min(A * .64, W * (phone ? .62 : .6)), cx: W * (phone ? .5 : .61), floor: top + A * (phone ? .85 : .87) };
    if (phone) { L.fr = W * 1.5; L.fx = W / 2; L.fy = H * .985 - L.fr; }
    else { L.fx = W * .72; L.fy = H * .5; L.fr = max(Math.hypot(W * .28, H * .5) + 12, W * .57); }
  }
  function field(k) { c.beginPath(); c.arc(L.fx + (L.small ? 0 : (1 - k) * W * .5), L.fy, L.fr * k, 0, 7); }
  function ground(i) {
    c.fillStyle = SKY[i]; c.fillRect(0, 0, W, H);
    c.fillStyle = 'rgba(255,255,255,.16)'; c.beginPath(); c.arc(L.cx, L.floor - L.U * .5, L.U * (i === 6 ? 0 : .72), 0, 7); c.fill();
    if (i !== 3) { c.fillStyle = FLOOR[i]; c.fillRect(0, L.floor - L.U * .1, W, H); }
  }
  function shadow(x, y, w, lift) {
    var k = clamp(1 - lift); if (k <= 0) return;
    c.fillStyle = 'rgba(30,40,20,' + (.26 * k).toFixed(3) + ')'; c.beginPath(); c.ellipse(x, y, w * .56 * (1.25 - .25 * k), w * .06, 0, 0, 7); c.fill();
  }
  /* group-size copy of a pack with its soft shadow baked in: sharper than scaling the big image down, and cheap to draw */
  function mini(id) {
    if (small[id]) return small[id];
    var m = img[id], t = TEAM.filter(function (t) { return t.rows.join().indexOf(id) > -1; })[0], h = Math.round(t.h * (t.front || 1) * L.U * dpr), p = Math.ceil(h * .08);
    var k = small[id] = document.createElement('canvas'), g; k.width = Math.round(h * m.width / m.height) + 2 * p; k.height = h + 2 * p; k.pad = p / h;
    g = k.getContext('2d'); g.imageSmoothingQuality = 'high'; g.shadowColor = 'rgba(15,30,15,.38)'; g.shadowBlur = p * .8; g.shadowOffsetY = p * .12;
    g.drawImage(m, p, p, k.width - 2 * p, h); return k;
  }
  function pack(id, x, y, h, o) {
    o = o || {}; var m = img[id]; if (!m || !m.width || h < 1) return;
    var w = h * m.width / m.height, sy = o.sy || 1, sx = (o.sx === undefined ? 1 : o.sx) * (2 - sy), s = h < L.U * .9 && mini(id), p = s ? s.pad * h : 0;
    if (!o.noShadow) shadow(x, y + h * .005, w, (o.lift || 0) / h);
    c.save(); c.translate(x, y - (o.lift || 0)); c.rotate(o.rot || 0); c.scale(sx, sy); c.drawImage(s || m, -w / 2 - p, -h - p, w + 2 * p, h + 2 * p); c.restore();
  }
  function slots(t) {                                      /* where each pack of a group stands, back row first */
    var o = [], h = t.h * L.U, w = h * (t.w || .77), wide = W * (L.small ? .95 : .695);
    t.rows.forEach(function (row, r) {
      var n = row.length, d = t.rows.length - 1 - r, gap = n > 1 ? min((wide - w) / (n - 1), w * (t.gap || 1.03)) : 0;
      row.forEach(function (id, j) { o.push({ id: id, x: L.X + (j - (n - 1) / 2) * gap, y: L.floor + L.U * (.03 - d * t.step), h: h * (d ? 1 : t.front || 1), rot: n > 1 ? (j / (n - 1) * 2 - 1) * (t.tilt || 0) : 0, d: d, j: j, n: n, i: o.length }); });
    });
    return o;
  }
  function tier(y, d, tone) {                              /* one step of the display */
    c.fillStyle = tone; c.fillRect(0, y - L.U * .05, W, L.floor - L.U * .1 - y + L.U * .05);
    c.fillStyle = 'rgba(0,0,0,' + (.05 + .035 * d) + ')'; c.fillRect(0, y - L.U * .05, W, L.floor - L.U * .1 - y + L.U * .05);
    c.fillStyle = 'rgba(255,255,255,.16)'; c.fillRect(0, y - L.U * .05, W, L.U * .05);
  }
  /* the big pack steps back into line while the rest of its range pops out from behind it.
     fold (0..1) tucks everyone back in; pose(slot) can add lift, sy, rot or sx */
  function team(n, u, a, hero, fold, pose) {
    var t = TEAM[n], list = slots(t), k = inOut(seg(u, a, a + .38)) * (1 - fold), last = -1, lead;
    list.forEach(function (s) {
      if (s.d !== last) { last = s.d; if (s.d && k && t.step > .2) tier(lerp(L.floor + L.U * .05, s.y, k), s.d, FLOOR[n]); }
      if (s.id === t.hero) { lead = s; return; }
      var p = back(seg(u, a + .06 + s.i * .022, a + .46 + s.i * .022)) * (1 - fold); if (p <= 0 || u < a) return;
      var o = pose ? pose(s) : {}; o.lift = (o.lift || 0) + sin(min(1, p) * PI) * L.U * .16; o.rot = (o.rot || 0) + s.rot * p + (1 - min(1, p)) * (s.x < L.cx ? -.5 : .5);
      pack(s.id, lerp(L.cx, s.x, p), lerp(L.floor, s.y, p), s.h * p, o);
    });
    var q = pose ? pose(lead) : {}; for (var m in q) hero[m] = m === 'lift' ? (hero.lift || 0) + q.lift : q[m];
    hero.rot = (hero.rot || 0) + lead.rot * k;
    pack(t.hero, lerp(L.cx, lead.x, k), lerp(L.floor, lead.y, k), lerp(L.U, lead.h, k), hero);
  }
  function word(i, u) {
    var s = KOOT.cat(CATS[i]).en, fs = L.U * .29, y = L.floor - L.U * 1.07;
    c.font = '600 100px Fraunces, Georgia, serif';
    fs = min(fs, 100 * W * (L.small ? .8 : .66) / c.measureText(s).width);
    c.font = '600 ' + fs + 'px Fraunces, Georgia, serif'; c.fillStyle = INK[i]; c.textBaseline = 'alphabetic';
    var x0 = L.cx - c.measureText(s).width / 2;
    for (var k = 0; k < s.length; k++) {
      var p = seg(u, k * .022, k * .022 + .34); if (!p) continue;
      c.save(); c.translate(x0 + c.measureText(s.slice(0, k)).width, y + (1 - back(p)) * fs * 1.3); c.rotate((1 - p) * .3); c.globalAlpha = min(1, p * 3); c.fillText(s[k], 0, 0); c.restore();
    }
  }
  /* pieces thrown out of the pack; they fall, bounce once or twice and come to rest on the floor.
     Pieces in front of the packs, or all of them with o.gone, shrink away so the group shot stays clean */
  function burst(kinds, n, t, seed, o) {
    if (t <= 0) return; o = o || {};
    for (var i = 0; i < n; i++) {
      var a = rnd(seed + i), b = rnd(seed + i + 50), d = rnd(seed + i + 90), kind = kinds[i % kinds.length], G = 4.6 * L.U;
      var side = i % 2 ? 1 : -1, vx = side * lerp(.3, 1.02, a) * L.U * (L.small ? 1 : .92), vy = -lerp(1.35, 2.35, b) * L.U;
      var y0 = L.floor - L.U * .45, rest = L.floor + L.U * lerp(-.05, .1, d) - SIZE[kind] * L.U * .16, y = y0, tt = t, travel = 0, spin = 1, v = vy, hit = 0;
      for (var b2 = 0; b2 < 3; b2++) {
        var land = (-v + Math.sqrt(max(0, v * v + 2 * G * (rest - y)))) / G;
        if (tt < land) { y += v * tt + G * tt * tt / 2; travel += tt * spin; hit = 0; break; }
        tt -= land; travel += land * spin; y = rest; v = -(v + G * land) * .34; spin *= .45; hit = 1;
      }
      if (o.front !== undefined && (d > .55) !== o.front) continue;
      var x = L.cx + side * L.U * .12 + vx * travel, r0 = a * 6 + side * travel * lerp(3, 8, b);
      if ((!(o.front || o.gone) || t < .85) && (hit || y > L.floor - L.U * .3)) shadow(x, rest + SIZE[kind] * L.U * .2, SIZE[kind] * L.U * .8, (rest - y) / (L.U * .4));
      piece(kind, x, y, r0, min(1, t * 9) * (o.front || o.gone ? 1 - seg(t, .7, .95) : 1) * lerp(.8, 1.15, d));
    }
  }
  function sway(u, a) { return u < a ? 0 : .05 * sin((u - a) * 6.5) * exp(-(u - a) * 1.1); }
  function wave(level, amp, t, k) {
    c.beginPath(); c.moveTo(0, H + 10);
    for (var x = 0; x <= W + 12; x += 12) c.lineTo(x, level + amp * (sin(x / L.U * 5 * k + t * 4.2) + .45 * sin(x / L.U * 9 - t * 3.1)));
    c.lineTo(W + 12, H + 10); c.closePath();
  }
  function drips(level, len, clear) {                             /* ketchup edge: rounded runs of different lengths */
    var n = L.small ? 6 : 8, w = W / n, g = w * .19; c.beginPath(); c.moveTo(-g, -10);
    for (var i = 0; i < n; i++) {                          /* down one side, round the tip, up, then arch over the gap */
      var x = i * w, r = w / 2 - g, k = clear ? seg(Math.abs(x + w / 2 - L.cx), W * .22, W * .32) : 1;   /* keep off the word */
      var y = level + g + len * k * lerp(.12, 1, rnd(i + 4));
      c.lineTo(x + g, y); c.arc(x + w / 2, y, r, PI, 0, true); c.lineTo(x + w - g, level + g); c.arc(x + w, level + g, g, PI, 0);
    }
    c.lineTo(W + g, -10); c.closePath();
  }
  function spin(t) { return inOut(seg(t, 2 * D - .36, 2 * D + .42)) * 3 * PI; }   /* the vegetables pack spins into strawberries */
  function dropIn(u, a, b) { var k = seg(u, a, b); return { lift: (L.floor + L.U * .3) * (1 - k * k), sy: k < 1 ? 1.1 : squash(u - b) }; }
  /* colour floods out of the point where the pack lands */
  function flood(u, a, fn) {
    var k = out(seg(u, a, a + .5)); if (!k) return;
    c.save(); c.beginPath(); c.arc(L.cx, L.floor - L.U * .3, k * Math.hypot(W, H), 0, 7); c.clip(); fn(); c.restore();
  }

  /* ---------- the six scenes; u is time since the scene began ---------- */
  var SCENES = [
    function fries(u, t) {
      ground(0); word(0, u - .72);
      var o = dropIn(u, .38, .7); o.rot = sway(u, .75);
      burst(['fry'], 20, u - .7, 10, { front: false });
      if (u > .38) team(0, u, 1.12, o, 0, u < D - .27 ? null : function (s) {     /* crouch, then all leap out of frame */
        var w = u - (s.id === TEAM[0].hero ? .06 : s.i * .012), x = seg(w, D - .27, D - .1), up = seg(w, D - .1, D + .14);
        return { sy: 1 - .16 * sin(x * PI / 2) + .32 * min(1, up * 4), lift: up * up * (H + L.U * .6) };
      });
      burst(['fry'], 20, u - .7, 10, { front: true });
    },
    function vegetables(u, t) {
      var o = dropIn(u, .06, .38), th = spin(t), kinds = ['pea', 'carrot', 'bean', 'corn', 'pea'];
      flood(u, .38, function () { ground(1); word(1, u - .42); });
      burst(kinds, 30, u - .38, 200, { front: false, gone: true });
      o.rot = sway(u, .45); o.sx = Math.abs(cos(th)); if (th) o.lift = sin(th / 3) * L.U * .16;
      if (u > .06 && th < 1.5 * PI) team(1, u, .74, o, inOut(clamp(th / (1.25 * PI))));
      burst(kinds, 30, u - .38, 200, { front: true });
    },
    function fruits(u, t) {
      var th = spin(t); if (th < 1.5 * PI) return;
      flood(u, .07, function () { ground(2); word(2, u - .2); });
      burst(['berry'], 15, u - .1, 330, { front: false });
      team(2, u, .8, { sx: Math.abs(cos(th)), lift: sin(th / 3) * L.U * .16, sy: squash(u - .42, .16), rot: sway(u, .5) }, 0);
      burst(['berry'], 15, u - .1, 330, { front: true });
    },
    function seafood(u, t) {
      /* a wave swallows the last scene, then drops back and the pack bobs up through it */
      var rise = inOut(seg(u, 0, .42)), rest = L.floor - L.U * .1, i;
      if (u < .42) { wave(lerp(H + 40, -50, rise), L.U * .05, t, 1); c.fillStyle = WATER; c.fill(); return; }
      ground(3); word(3, u - .62);
      var lv = lerp(-60, rest, back(seg(u, .42, .85))), v = u - .55, bob = sin(u * 4.4) * L.U * .014;
      wave(lv - L.U * .07, L.U * .02, -t * .8, .8); c.fillStyle = '#5DB4C6'; c.fill();
      for (i = 0; i < 6; i++) {                            /* shrimp leap out of the water on arcs */
        var q = (u - .72 - i * .13) / .85; if (q <= 0 || q >= 1) continue;
        var s = i % 2 ? 1 : -1, x0 = L.cx + s * L.U * (.42 + .1 * (i % 3)), x = x0 + s * q * L.U * .34;
        piece('shrimp', x, rest + L.U * .16 - sin(q * PI) * L.U * (.62 + .22 * rnd(i + 7)), s * (q * 3.4 - 1.5), 1);
      }
      var p = back(seg(u, .5, .95)), k = inOut(seg(u, 1.02, 1.42)), lead, row = -1, list = slots(TEAM[3]);
      function crest(d) {                                  /* every row floats behind its own wave */
        var y = lerp(rest, L.floor + L.U * (.03 - d * TEAM[3].step) - L.U * .1, k); wave(y, L.U * .014, t + d * 1.7, 1 + d * .2);
        c.fillStyle = ['#2E92AB', '#4AA6BC', '#6BBBCC'][d]; c.fill(); c.lineWidth = L.U * .008; c.strokeStyle = 'rgba(255,255,255,.4)'; c.stroke();
      }
      list.forEach(function (s) {
        if (row > 0 && s.d !== row && k) crest(row); row = s.d;
        if (s.id === TEAM[3].hero) { lead = s; return; }
        var q = back(seg(u, 1.06 + s.i * .03, 1.5 + s.i * .03));
        if (q > 0) pack(s.id, s.x, s.y + (1 - q) * s.h * 1.1 + sin(u * 4 + s.i * 1.9) * L.U * .012, s.h, { rot: s.rot + .03 * sin(u * 3 + s.i * 2.3), noShadow: true });
      });
      pack(TEAM[3].hero, lerp(L.cx, lead.x, k), lerp(lerp(L.floor + L.U * 1.15, L.floor + L.U * .035, p), lead.y, k) + bob, lerp(L.U * .97, lead.h, k), { rot: .035 * sin(u * 3.4), noShadow: true });
      for (i = 0; i < 22; i++) {                           /* splash */
        var a = rnd(i + 400), b = rnd(i + 440), tt = v - .1; if (tt <= 0) break;
        var y = rest - (lerp(1.1, 2.4, b) * tt - 2.6 * tt * tt) * L.U; if (y > rest + 20) continue;
        piece('water', L.cx + (a - .5) * L.U * (.7 + 2.2 * tt), y, 0, lerp(.35, 1, b));
      }
      wave(lv + L.U * .03 * k, L.U * .018, t, 1); c.fillStyle = 'rgba(46,146,171,.9)'; c.fill();
      c.lineWidth = L.U * .012; c.strokeStyle = 'rgba(255,255,255,.55)'; c.stroke();
    },
    function sauces(u, t) {
      /* ketchup pours over everything, then the jar lands and clears it */
      var k = seg(u, 0, .48), hit = .74;
      if (u < hit + .5) { drips(lerp(-H * .5, H * 1.05, k * k * (3 - 2 * k)), H * .3); c.fillStyle = KETCHUP; c.fill(); }
      flood(u, hit, function () {
        ground(4); drips(L.top * .5 + L.A * .01 * back(seg(u, hit, hit + .5)), L.A * .075 * (1 + .25 * (u - hit)), true); c.fillStyle = KETCHUP; c.fill();
        word(4, u - hit - .06);
      });
      var o = dropIn(u, .44, hit); o.rot = sway(u, hit + .05);
      burst(['drop'], 18, u - hit, 500, { front: false, gone: true });
      if (u > .44) team(4, u, 1.1, o, 0);
      burst(['drop'], 18, u - hit, 500, { front: true });
    },
    function pickles(u, t) {
      /* a giant slice rolls across and wipes in the next colour */
      var R = H * .56, x = lerp(W + R, -R * 1.2, inOut(seg(u, 0, .78))), i;
      c.save(); c.beginPath(); c.rect(x, 0, W * 3, H); c.clip();
      ground(5); word(5, u - .5);
      for (i = 0; i < 7; i++) {                            /* small slices roll in after it and settle */
        var a = rnd(i + 600), q = out(seg(u, .5 + i * .07, 1.25 + i * .07)), left = i % 2, tx = L.cx + (left ? -1 : 1) * L.U * lerp(.46, .74, a), sx = lerp(W + L.U, tx, q);
        if (left || !q) continue; if (u < D - .3) shadow(sx, L.floor + L.U * .05, L.U * .16, 0); piece('pickle', sx, L.floor - L.U * .055, (sx - tx) / (L.U * .1), 1.05 * (1 - seg(u, D - .4, D - .1)));
      }
      burst(['pickle', 'dill', 'pickle'], 12, u - .62, 640, { front: false, gone: true });
      if (u < D) team(5, u, 1, { rot: u < .4 ? -.12 : -.12 * exp(-(u - .4) * 4.5) * cos((u - .4) * 13), sy: squash(u - .62, .1) }, 0);
      burst(['pickle', 'dill', 'pickle'], 12, u - .62, 640, { front: true });
      c.restore();
      if (x > -R * 1.1) { c.save(); c.translate(x, H - R * .98); c.rotate((x - W) / R); c.scale(R / 48, R / 48); slice(c); c.restore(); }
    }
  ];

  function render(t) {
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    var open = back(seg(t, 0, .5)), i = min(SCENES.length - 1, Math.floor(t / D)), u = t - i * D;
    if (open <= 0) return;
    if (t >= FILM) { c.save(); field(1); c.clip(); finale(t - FILM); c.restore(); return; }
    /* colour stays inside the big circle; the first scene is still drawn under a new one until it is covered */
    c.save(); field(open); c.clip();
    if (i && u < 1.3) SCENES[i - 1](u + D, t);
    SCENES[i](u, t);
    c.restore();
  }

  /* ---------- the ending: category cards on a carousel ---------- */
  var FOODS = [['fry', 'fry', 'fry', 'fry'], ['carrot', 'pea', 'bean', 'corn'], ['berry', 'berry', 'berry', 'berry'], ['shrimp', 'shrimp', 'shrimp', 'shrimp'], ['drop', 'drop', 'drop', 'drop'], ['pickle', 'dill', 'pickle', 'pickle']];
  /* off = distance from the centre in cards; full = 1 fills the stage (the pickles scene), 0 is a card; t = time since it reached the centre */
  function card(i, off, full, t) {
    var U = L.U, a = Math.abs(off), up = lift[i], k = (a < 1 ? 1 - .22 * a : .78 - .14 * (a - 1)) * (1 + .035 * up), near = max(clamp(1 - a * 1.7), up * .9), n;
    var x = L.X + (off < 0 ? -1 : 1) * U * (a < 1 ? .61 * a : .61 + .5 * (a - 1)), h = 1.2 * U * k, w = .755 * U * k, base = L.floor + U * (.06 - .13 * min(a, 2) - .012 * up);     /* side cards stay level with the middle of the centre one */
    var f = function (v, whole) { return lerp(v, whole, full); }, x0 = f(x - w / 2, -9), y0 = f(base - h, -9), w0 = f(w, W + 18), h0 = f(h, H + 18), rad = f(U * .06 * k, 0);
    c.save();
    c.fillStyle = 'rgba(8,30,18,.2)'; c.beginPath(); c.roundRect(x0 + U * .012, y0 + U * (.03 + .025 * up), w0, h0, rad); c.fill();
    c.save(); c.beginPath(); c.roundRect(x0, y0, w0, h0, rad); c.clip();
    c.fillStyle = SKY[i]; c.fillRect(x0, y0, w0, h0);
    c.fillStyle = 'rgba(255,255,255,.18)'; c.beginPath(); c.arc(f(x, L.cx), f(base - h * .42, L.floor - U * .5), f(U * .32 * k, U * .72), 0, 7); c.fill();
    c.fillStyle = i === 3 ? '#5DB4C6' : FLOOR[i]; c.fillRect(x0, f(base - h * .15, L.floor - U * .1), w0, H); c.restore();
    var s = KOOT.cat(CATS[i]).en; c.font = '600 100px Fraunces, Georgia, serif';
    var tw = c.measureText(s).width, fs = f(min(.15 * U * k, 78 * w / tw), min(U * .29, 100 * W * (L.small ? .8 : .66) / tw));
    c.font = '600 ' + fs + 'px Fraunces, Georgia, serif'; c.fillStyle = INK[i]; c.textAlign = 'center'; c.fillText(s, f(x, L.cx), f(base - h * .845, L.floor - U * 1.07)); c.textAlign = 'start';
    var from = slots(TEAM[5]), ph = h * (.655 + .035 * near + .03 * up);
    if (full) pack(from[1].id, from[1].x, from[1].y, from[1].h * clamp((full - .3) / .7), {});
    pack(TEAM[i].hero, f(x, from[0].x), f(base - h * .065, from[0].y), f(ph, from[0].h), { sy: full ? 1 : squash(t, .09), rot: full ? 0 : off * .05 * (1 - up) - .03 * up + (t > 0 ? .035 * sin(t * 9) * exp(-t * 3.5) : 0) });
    if (a > .02) { c.fillStyle = 'rgba(12,42,26,' + (.14 * min(1, a) * (1 - up)).toFixed(3) + ')'; c.beginPath(); c.roundRect(x0, y0, w0, h0, rad); c.fill(); }
    if (!full) for (n = 0; n < 4; n++) {                   /* food pops out around the centre card */
      var p = back(seg(near, .15 + n * .1, .6 + n * .1)), side = n % 2 ? 1 : -1;
      if (near > .15) piece(FOODS[i][n], x + side * U * (.2 + .2 * p) * (a < 1 ? 1 - .22 * a : .78) + side * U * .03 * up, base - h * [.8, .62, .2, .1][n] - sin(p * PI) * U * .05, side * (.5 + n * .35) + (1 - p) * 2 * side, p * (i === 4 ? 1.1 : .78));
    }
    c.restore();
    return { i: i, off: off, x: x0, y: y0, w: w0, h: h0, r: rad };
  }
  function finale(u) {
    var q = c.createRadialGradient(L.X, L.floor - L.U * .55, 0, L.X, L.floor - L.U * .55, L.U * 1.2);
    q.addColorStop(0, '#5E9B74'); q.addColorStop(1, '#2F6B4D'); c.fillStyle = q; c.fillRect(0, 0, W, H);
    /* the pickles scene shrinks into its card, then the carousel steps through every category and stops on the fries */
    var z = inOut(seg(u, 0, ZOOM)), v = clamp((u - ZOOM - .1) / (STEP * TURNS)) * TURNS, n = min(TURNS - 1, Math.floor(v)), g = seg(v - n, 0, .66);
    var pos = 5 + n + inOut(g) + turn, since = u - ZOOM - .1 - (n + .66) * STEP, list = [], j;
    for (j = Math.floor(pos) - 3; j <= Math.floor(pos) + 4; j++) if (Math.abs(j - pos) < 3.6) list.push(j);
    list.sort(function (a, b) { return Math.abs(b - pos) - Math.abs(a - pos); });
    L.cards = list.map(function (j) { var off = j - pos; return card((j % 6 + 6) % 6, off * (1 + (1 - z) * .9), j === 5 && z < 1 ? 1 - z : 0, Math.abs(off) < .01 ? since : -1); });
  }

  /* the final cards are clickable: an invisible button sits over each one, and studio.js opens its category */
  var hits = document.createElement('div'); hits.className = 'hv-hits'; hits.hidden = true; hits.setAttribute('role', 'group'); hits.setAttribute('aria-label', 'Open a product category');
  cv.after(hits);
  /* the card under the mouse (or keyboard focus) lifts, leans its pack and pops its food out; the buttons stay put so the hover never flickers */
  function hover(i) { hot = i; if (!easing) easing = requestAnimationFrame(ease); }
  function ease() {
    var still = matchMedia('(prefers-reduced-motion: reduce)').matches, busy = false; easing = 0;
    lift = lift.map(function (v, i) { var to = i === hot ? 1 : 0; v += (to - v) * (still ? 1 : .16); if (Math.abs(to - v) < .004) return to; busy = true; return v; });
    if (T >= END && !glide && !moved) render(T);           /* while dragging or gliding, draw() already runs */
    if (busy) easing = requestAnimationFrame(ease);
  }
  hits.addEventListener('pointerover', function (e) { var b = e.target.closest('button'); if (e.pointerType === 'mouse' && !e.buttons) hover(b ? CATS.indexOf(b.dataset.cat) : -1); });
  hits.addEventListener('pointerleave', function () { hover(-1); });
  hits.addEventListener('focusin', function (e) { if (e.target.matches(':focus-visible')) hover(CATS.indexOf(e.target.dataset.cat)); });
  hits.addEventListener('focusout', function () { hover(-1); });
  var film = cv.parentNode, turn = 0, grip = null, glide = 0, moved = false;   /* turn = how far the finished carousel has been dragged, in cards */
  function draw() {
    render(T); hits.hidden = T < END || moved || !!glide; film.classList.toggle('hv-done', T >= END); if (hits.hidden) return;
    hits.style.clipPath = 'circle(' + L.fr + 'px at ' + L.fx + 'px ' + L.fy + 'px)';
    hits.innerHTML = L.cards.map(function (k, z) {          /* back to front, so z keeps the overlaps right */
      if (Math.abs(k.off) > 2.5 || min(W, k.x + k.w) - max(0, k.x) < 24) return '';
      return '<button type="button" data-cat="' + CATS[k.i] + '" aria-label="' + KOOT.cat(CATS[k.i]).en.replace('&', '&amp;') + '" style="z-index:' + z + ';left:' + k.x + 'px;top:' + k.y + 'px;width:' + k.w + 'px;height:' + k.h + 'px;border-radius:' + k.r + 'px"></button>';
    }).join('');
  }

  /* drag the finished carousel sideways: it follows the pointer, then glides to the nearest card. It loops both ways. */
  function settle(to) {
    var from = turn, t0 = performance.now(), ms = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 420;
    (function step(now) {
      var k = clamp((now - t0) / ms); turn = lerp(from, to, out(k)); glide = k < 1 ? requestAnimationFrame(step) : 0;
      if (!glide) turn = to % 6; draw();
    })(t0);
  }
  film.addEventListener('pointerdown', function (e) {
    if (T < END || e.button || !e.isPrimary) return;
    grip = { id: e.pointerId, x: e.clientX, turn: turn, last: e.clientX, at: e.timeStamp, v: 0 };
  });
  film.addEventListener('pointermove', function (e) {
    if (!grip || e.pointerId !== grip.id) return;
    var dx = e.clientX - grip.x, dt = e.timeStamp - grip.at;
    if (!moved) { if (Math.abs(dx) < 6) return; moved = true; cancelAnimationFrame(glide); glide = 0; grip.turn = turn; grip.x = e.clientX; dx = 0; film.setPointerCapture(e.pointerId); film.classList.add('hv-drag'); hover(-1); }
    if (dt > 0) { grip.v = lerp(grip.v, (e.clientX - grip.last) / dt, .5); grip.last = e.clientX; grip.at = e.timeStamp; }
    turn = grip.turn - dx / (L.U * .61); draw();
  });
  function drop(e) {
    if (!grip || e.pointerId !== grip.id) return;
    var g = grip, v = e.timeStamp - g.at > 80 ? 0 : g.v; grip = null; if (!moved) return;
    film.classList.remove('hv-drag');
    var by = turn - g.turn, to = Math.round(turn - max(-.8, min(.8, v * 160 / (L.U * .61))));   /* a flick carries on in its direction, by one card at most */
    if (to === Math.round(g.turn) && Math.abs(by) > .15) to += by > 0 ? 1 : -1;
    settle(to); setTimeout(function () { moved = false; if (!glide) draw(); });
  }
  film.addEventListener('pointerup', drop); film.addEventListener('pointercancel', drop);
  film.addEventListener('click', function (e) { if (moved) e.stopImmediatePropagation(); }, true);   /* a drag is not a click */

  /* ---------- playback ---------- */
  var T = 0, last = 0, raf = 0, wanted = false, seen = true;
  function tick(now) {
    raf = 0; var next = min(END, T + min(.05, (now - last) / 1000)); last = now; if (ready(next)) T = next;   /* wait for packs still loading */
    draw();
    if (T >= END) { wanted = false; } else run();
  }
  function run() { if (wanted && seen && !raf) { raf = requestAnimationFrame(tick); } }
  function play() { if (T >= END) { T = turn = 0; hover(-1); } wanted = true; last = performance.now(); run(); }
  function pause() { wanted = false; cancelAnimationFrame(raf); raf = 0; }

  function load(id) { return new Promise(function (ok) { var m = new Image(); m.onload = function () { m.decode().catch(function () {}).then(function () { img[id] = m; if (L.U) mini(id); ok(); }); };   /* decode and scale early, so no scene stutters on first draw */
    m.onerror = function () { console.error('Hero pack image missing: ' + id); img[id] = {}; ok(); }; m.src = 'assets/img/hero/' + id + '.webp'; }); }
  function ids(n) { return [].concat.apply([], TEAM[n].rows); }
  function ready(t) { for (var n = 0; n <= min(5, Math.floor(t / D)); n++) if (!ids(n).every(function (id) { return img[id]; })) return false; return true; }
  var font = document.fonts ? Promise.race([document.fonts.load('600 80px Fraunces'), new Promise(function (r) { setTimeout(r, 1500); })]).catch(function () {}) : 0;
  var packs = TEAM.map(function (t, n) { return Promise.all(ids(n).map(load)); });
  Promise.all([packs[0], font]).then(function () {
    layout(); Object.keys(img).forEach(function (id) { if (img[id].width) mini(id); });
    new ResizeObserver(function () { layout(); draw(); }).observe(cv);
    new IntersectionObserver(function (e) { seen = e[0].isIntersecting; last = performance.now(); run(); }).observe(cv);
    KOOT.heroAnim = { play: play, pause: pause, length: END, seek: function (t) { pause(); T = max(0, min(END, t)); draw(); } };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || (navigator.connection && navigator.connection.saveData)) Promise.all(packs).then(function () { KOOT.heroAnim.seek(END); }); else play();
  });
})();
