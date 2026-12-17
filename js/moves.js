/* Grove exercise pictures: a small jointed figure that shows how each exercise is done (LD.moves).
   Original drawings, worked out from a few numbers per exercise, so nothing is downloaded and everything works offline.

   LD.moves.svg(id, { live: true })   the moving picture (redrawn about 30 times a second, only while it is on screen)
   LD.moves.svg(id)                   one still frame, for lists
   LD.moves.svg(id, { flip: true })   mirrored, for the other side
   LD.moves.thumb(id)                 a still that is only drawn when it scrolls into view, for long lists
   LD.moves.has(id)                   is there a picture?

   Units: the figure is about 102 tall standing, the floor is y = 0, up is positive, facing right.
   An exercise is { v: view, p: props, k: [pose, pose...], d: seconds for one round, q: no pauses (quick moves), h: a hold, s: which pose is the still }.
   A pose only needs what changes from the one before it.

   Side view (the default)
     h [x, y] hips        t  torso lean from upright, forward positive     b  back rounding (minus = arched)     n  extra head tilt     hd [x, y]  head shift
     l [x, y, foot]  near ankle placed on the spot, knee worked out        L [hip, knee, foot]  or by angles: 0 hangs straight down, forward positive
     a [x, y]        near hand placed on the spot, elbow worked out        A [shoulder, elbow]  or by angles, the same way
     l2 L2 a2 A2     the far side (left out: the same as the near side)    kf, ef  -1 bends the knee or elbow the other way
   Front view ('f') and back view ('b')
     p [x, y] hips   t sideways lean   sh shoulder lift   fs torso foreshortening (bent over)   hd head shift
     ar [elbow x, y, hand x, y]  measured from that shoulder, outwards positive      al  the other arm (left out: a mirror image)
     lr [knee x, y, ankle x, y]  measured from the middle of the floor, outwards positive      ll  the other leg
   Either view: rot [degrees, x, y] turns the whole figure and then shifts it. */
(function () {
  'use strict';
  var M = LD.moves = {}, R = Math.PI / 180;
  var T = 29, UL = 25, LL = 24, UA = 16, FA = 14.5;
  var SKIN = '#d8a47c', SKIN2 = '#a97a59', TOP = '#8fbf63', TOP2 = '#5f8746', SHORT = '#3d5f78', SHORT2 = '#2b4557', SHOE = '#efe9d8', SHOE2 = '#b3ad9b', HAIR = '#4a352a', IRON = '#c9d3cf', IRON2 = '#7c8b88', WOOD = '#4d4335', BAND = '#f0a35e';

  var f1 = function (n) { return Math.round(n * 10) / 10; };
  var pt = function (p) { return f1(p[0]) + ' ' + f1(-p[1]); };
  var add = function (a, b, k) { k = k == null ? 1 : k; return [a[0] + b[0] * k, a[1] + b[1] * k]; };
  var sub = function (a, b) { return [a[0] - b[0], a[1] - b[1]]; };
  var len = function (a) { return Math.sqrt(a[0] * a[0] + a[1] * a[1]); };
  var unit = function (a) { var l = len(a) || 1; return [a[0] / l, a[1] / l]; };
  var up = function (d) { return [Math.sin(d * R), Math.cos(d * R)]; };      /* degrees from straight up */
  var down = function (d) { return [Math.sin(d * R), -Math.cos(d * R)]; };   /* degrees from straight down */

  /* where the knee or elbow goes so the foot or hand lands on its spot */
  function bend(root, to, a, b, side) {
    var d = sub(to, root), D = len(d), u = unit(d);
    if (D > a + b - 0.05) { D = a + b - 0.05; to = add(root, u, D); }
    if (D < Math.abs(a - b) + 0.5) D = Math.abs(a - b) + 0.5;
    var x = (a * a - b * b + D * D) / (2 * D), h = Math.sqrt(Math.max(0, a * a - x * x));
    return [add(add(root, u, x), [-u[1], u[0]], h * side), to];
  }

  /* ---- shapes ---- */
  function limb(a, b, ra, rb, fill, f, k) {   /* a tapered limb; f and k swell the front and the back of it */
    var u = unit(sub(b, a)), n = [-u[1], u[0]], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], r = (ra + rb) / 2;
    return '<path fill="' + fill + '" d="M' + pt(add(a, n, ra)) + 'Q' + pt(add(add(m, n, r + (f || 0)), u, -len(sub(b, a)) * 0.12)) + ' ' + pt(add(b, n, rb)) + 'A' + f1(rb) + ' ' + f1(rb) + ' 0 0 1 ' + pt(add(b, n, -rb)) +
      'Q' + pt(add(add(m, n, -r - (k || 0)), u, -len(sub(b, a)) * 0.12)) + ' ' + pt(add(a, n, -ra)) + 'A' + f1(ra) + ' ' + f1(ra) + ' 0 0 1 ' + pt(add(a, n, ra)) + 'Z"/>';
  }
  function blob(ps, fill) {   /* a smooth closed shape through the points */
    var n = ps.length, d = 'M' + pt(ps[0]);
    for (var i = 0; i < n; i++) {
      var p0 = ps[(i + n - 1) % n], p1 = ps[i], p2 = ps[(i + 1) % n], p3 = ps[(i + 2) % n];
      d += 'C' + pt(add(p1, sub(p2, p0), 1 / 6)) + ' ' + pt(add(p2, sub(p3, p1), -1 / 6)) + ' ' + pt(p2);
    }
    return '<path fill="' + fill + '" d="' + d + 'Z"/>';
  }
  var dot = function (p, r, fill, more) { return '<circle cx="' + f1(p[0]) + '" cy="' + f1(-p[1]) + '" r="' + f1(r) + '" fill="' + fill + '"' + (more || '') + '/>'; };
  var line = function (a, b, w, c, more) { return '<path d="M' + pt(a) + 'L' + pt(b) + '" stroke="' + c + '" stroke-width="' + w + '" stroke-linecap="round" fill="none"' + (more || '') + '/>'; };
  var box = function (x, y, w, h, fill, r) { return '<rect x="' + f1(x) + '" y="' + f1(-y - h) + '" width="' + f1(w) + '" height="' + f1(h) + '" rx="' + (r == null ? 2 : r) + '" fill="' + fill + '"/>'; };
  var turned = function (p, deg, inner) { return '<g transform="translate(' + f1(p[0]) + ' ' + f1(-p[1]) + ') rotate(' + f1(deg) + ')">' + inner + '</g>'; };

  function shoe(a, deg, far) { return turned(a, -deg, '<path fill="' + (far ? SHOE2 : SHOE) + '" d="M-3.4-1.6C-4.6 1-4.6 3.4-3.2 3.4L8 3.4C10 3.4 9.6.8 7.4.3 5 0 3.9-1 3.2-2Z"/><path d="M-3.9 3.2H9" stroke="' + (far ? TOP2 : TOP) + '" stroke-width="1.1" stroke-linecap="round"/>'); }
  function head(c, deg) {
    return turned(c, deg, '<path fill="' + SKIN + '" d="M0-7.7C4-7.7 6.1-4.8 6.2-1.6L7.5 1.2C7.6 2 6.6 2 6.3 2.2 6.3 5.2 5 7.5 1.8 7.5-2.8 7.5-6.2 3.6-6.2-.8-6.2-5-3.6-7.7 0-7.7Z"/>' +
      '<path fill="' + HAIR + '" d="M5.9-3.4C6.4-7 3.6-9-.4-8.9-5-8.8-7.4-5.4-7.1-1.2-6.9 2-5.8 4.4-4.4 5-3.6 3.4-3.4 1.8-2.6.9-2.4-1.6-.6-1-.4-2.8 1.6-2.6 4-3 5.9-3.4Z"/><ellipse cx="-1.5" cy="1" rx="1.2" ry="1.7" fill="' + SKIN2 + '"/>');
  }
  function face(c, deg, back) {
    return turned(c, deg, '<ellipse cx="-6.3" cy=".6" rx="1.2" ry="1.8" fill="' + SKIN2 + '"/><ellipse cx="6.3" cy=".6" rx="1.2" ry="1.8" fill="' + SKIN2 + '"/><ellipse rx="6.2" ry="7.8" fill="' + SKIN + '"/>' +
      (back ? '<path fill="' + HAIR + '" d="M0-9C5-9 7-5.6 6.7-1.6 6.5 2.4 5 5 0 5.2-5 5-6.5 2.4-6.7-1.6-7-5.6-5-9 0-9Z"/>' : '<path fill="' + HAIR + '" d="M-6.4-1C-7.4-6.4-4.4-9 0-9 4.4-9 7.4-6.4 6.4-1 5.6-3.4 4.6-4.4 2.4-4.6-.6-4.6-3.6-4.8-5-3.4-5.8-2.6-6-2-6.4-1Z"/>'));
  }

  /* ---- things to lift and lean on ---- */
  function dumbbell(p, deg) { return turned(p, deg || 0, '<path d="M-6 0H6" stroke="' + IRON + '" stroke-width="1.8"/><rect x="-9.4" y="-4" width="4.2" height="8" rx="1.4" fill="' + IRON2 + '"/><rect x="5.2" y="-4" width="4.2" height="8" rx="1.4" fill="' + IRON2 + '"/><path d="M-8.3-3V3M6.3-3V3" stroke="' + IRON + '" stroke-width=".9"/>'); }
  function bell(p, deg) { return turned(p, deg || 0, '<path d="M-3.6 4.4C-4.6-1-3-2.2 0-2.2S4.6-1 3.6 4.4" fill="none" stroke="' + IRON + '" stroke-width="2"/><circle cy="9" r="6.8" fill="' + IRON2 + '"/><path d="M-4.2 6.4A5 5 0 0 1 .4 4.2" fill="none" stroke="' + IRON + '" stroke-width="1.1" stroke-linecap="round"/>'); }
  function plate(p) { return dot(p, 11, IRON2) + dot(p, 8.6, 'none', ' stroke="' + IRON + '" stroke-width=".8"') + dot(p, 2, IRON); }

  var keys = function (a, b, k) {   /* blend two poses */
    var o = {}, i;
    for (i in a) { var x = a[i], y = b[i] == null ? x : b[i]; o[i] = Array.isArray(x) ? x.map(function (v, j) { return v + ((y[j] == null ? v : y[j]) - v) * k; }) : typeof x === 'number' ? x + (y - x) * k : x; }
    return o;
  };

  function side(q, m, ph) {
    var H = q.h || [0, 52], t = q.t || 0, u = up(t), n = [u[1], -u[0]], S = add(H, u, T), b = q.b || 0, far = [1.6, 0.8], mid = [0, 0];
    function leg(far1) {
      var l = far1 && (q.l2 || q.L2) ? q.l2 : q.l, G = far1 && (q.l2 || q.L2) ? q.L2 : q.L, r = far1 ? add(H, far) : H, own = far1 && (q.l2 || q.L2);
      if (l || !G) { l = l || [0, 3.4, 0]; var k = bend(r, far1 && !own ? add(l, [2.6, 0.6]) : l, UL, LL, q.kf || 1); return { r: r, k: k[0], a: k[1], f: l[2] || 0 }; }
      var kn = add(r, down(G[0]), UL); return { r: r, k: kn, a: add(kn, down(G[0] - G[1]), LL), f: G[2] == null ? G[0] - G[1] : G[2] };
    }
    function arm(far1) {
      var a = far1 && (q.a2 || q.A2) ? q.a2 : q.a, G = far1 && (q.a2 || q.A2) ? q.A2 : q.A, r = add(far1 ? add(S, far) : S, u, -2.5);
      if (a) { var k = bend(r, a, UA, FA, -(q.ef || 1)); return { r: r, e: k[0], h: k[1] }; }
      G = G || [4, 8]; var e = add(r, down(G[0]), UA); return { r: r, e: e, h: add(e, down(G[0] + G[1]), FA) };
    }
    var g = [leg(false), leg(true)], w = [arm(false), arm(true)];
    var J = { H: H, S: S, u: u, n: n, near: w[0], far: w[1], g: g, w: w };
    var drawLeg = function (x, f) {
      return limb(x.r, x.k, 6.4, 4.4, f ? SKIN2 : SKIN, 0.8, 0.2) + limb(x.k, x.a, 4.3, 2.6, f ? SKIN2 : SKIN, -0.4, 2) + limb(x.r, add(x.r, sub(x.k, x.r), 0.56), 7, 6, f ? SHORT2 : SHORT, 0.5, 0.4) + shoe(x.a, x.f, f);
    };
    var drawArm = function (x, f) { return limb(x.r, x.e, 3.7, 2.9, f ? SKIN2 : SKIN, 0.7, 0.8) + limb(x.e, x.h, 2.9, 2, f ? SKIN2 : SKIN, 0.5, 0.4) + limb(x.r, add(x.r, sub(x.e, x.r), 0.5), 4.3, 3.9, f ? TOP2 : TOP, 0.4, 0.4) + dot(x.h, 2.6, f ? SKIN2 : SKIN); };
    var at = function (a, c) { return add(add(H, u, a), n, c); };
    var torso = blob([at(-2, -7), at(T * 0.22, -6.4 - b * 0.7), at(T * 0.5, -6.3 - b), at(T * 0.8, -7.4 - b * 0.6), at(T + 1, -5), at(T + 2.6, 0), at(T, 5), at(T * 0.72, 7.6 - b * 0.5), at(T * 0.42, 6.4 - b * 0.9), at(T * 0.12, 6.4 - b * 0.4), at(-2, 6)], TOP);
    var hd = q.hd || [0, 0], N = add(S, u, 2), C = add(add(S, up(t + (q.n || 0) * 0.6), 13), hd);
    var P = props(m, J, ph, false);
    return P.back + P.farHand + drawArm(w[1], true) + drawLeg(g[1], true) + P.mid + limb(N, C, 3.5, 3.1, SKIN2) + torso + limb(at(1, 0), at(-1, 0), 6.9, 6.9, SHORT) + head(C, t + (q.n || 0)) + drawLeg(g[0], false) + P.nearHand + drawArm(w[0], false) + P.front;
  }

  function front(q, m, ph, back) {
    var H = q.p || [0, 52], t = q.t || 0, u = up(t), n = [u[1], -u[0]], S = add(H, u, T * (q.fs || 1)), sh = q.sh || 0;
    var arm = function (a, s) { var r = add(add(S, n, 12.4 * s), u, sh - 3); return { r: r, e: add(r, [a[0] * s, a[1]]), h: add(r, [a[2] * s, a[3]]) }; };
    var leg = function (l, s) { var r = add(H, n, 6 * s); return { r: r, k: [l[0] * s, l[1]], a: [l[2] * s, l[3]], s: s, f: l[4] || 0 }; };
    var ar = q.ar || [3, -15, 5, -29], lr = q.lr || [H[0] + 7.4, H[1] - 25, 8, 3.4], w = [arm(ar, 1), arm(q.al || ar, -1)], g = [leg(lr, 1), leg(q.ll || lr, -1)];
    var J = { H: H, S: S, u: u, n: n, near: w[0], far: w[1], g: g, w: w };
    var drawLeg = function (x) {
      var d = len(sub(x.a, x.k)), th = len(sub(x.k, x.r));
      return limb(x.r, x.k, 6.6, 4.6, SKIN, 0.4, 0.4) + limb(x.k, x.a, 4.4, 2.7, SKIN, d > 10 ? 1.2 : 0, d > 10 ? 1.2 : 0) + limb(x.r, add(x.r, sub(x.k, x.r), th < 8 ? 1 : 0.58), 7.2, 6.4, SHORT, 0.3, 0.3) +
        turned(x.a, 0, '<path fill="' + SHOE + '" transform="scale(' + x.s + ' 1) rotate(' + f1(x.f) + ')" d="' + (back ? 'M-3-2C-3.6 1-3.6 3.4-2.6 3.4H3C4 3.4 4 1 3-2Z' : 'M-3-2C-3.8 1-4 3.4-2.8 3.6H5C7 3.6 6.6 1.4 3.2-2Z') + '"/>');
    };
    var drawArm = function (x) { return limb(x.r, x.e, 3.8, 3, SKIN, 0.6, 0.6) + limb(x.e, x.h, 3, 2.1, SKIN, 0.4, 0.4) + limb(x.r, add(x.r, sub(x.e, x.r), 0.5), 4.5, 4, TOP2, 0.3, 0.3) + dot(x.h, 2.7, SKIN); };
    var TT = T * (q.fs || 1), at = function (a, c) { return add(add(H, u, a * TT), n, c); };
    var torso = blob([at(-0.06, -8.6), at(0.3, -7.6), at(0.68, -10.4), at(0.95, -12.6), at(1.06, -7), at(1.1, 0), at(1.06, 7), at(0.95, 12.6), at(0.68, 10.4), at(0.3, 7.6), at(-0.06, 8.6)], TOP);
    var hd = q.hd || [0, 0], C = add(add(S, u, 14), hd), P = props(m, J, ph, true), arms = P.farHand + P.nearHand + drawArm(w[1]) + drawArm(w[0]), neck = limb(add(S, u, 1), C, 3.8, 3.4, SKIN2);
    var legs = drawLeg(g[1]) + drawLeg(g[0]), hips = limb(at(0, -3.6), at(0, 3.6), 6.8, 6.8, SHORT), hdd = face(C, t + (q.n || 0), back);
    return P.back + (m.armsBack ? arms : '') + (m.legsTop ? '' : legs) + P.mid + neck + torso + hips + (m.legsTop ? legs : '') + (q.fs ? (m.armsBack ? '' : arms) + hdd : hdd + (m.armsBack ? '' : arms)) + P.front;
  }

  /* the things around the figure, sorted into what is behind it, in each hand, and in front */
  function props(m, J, ph, fr) {
    var o = { back: '', mid: '', farHand: '', nearHand: '', front: '' }, h = J.near.h, h2 = J.far.h;
    (m.p || []).forEach(function (x) {
      var k = x[0] || x, a = x[1], b = x[2], c = x[3], d = x[4];
      if (typeof x === 'string') { k = x; a = b = c = d = undefined; }
      if (k === 'mat') o.back += box(-62, -2.2, 124, 2.4, '#4f7d68', 1.2);
      else if (k === 'topmat') o.back += box(-60, -22, 120, 84, '#33594a', 6) + box(-57, -19, 114, 78, '#3a6553', 5);
      else if (k === 'box') o.back += box(a, b, c, d, WOOD, 3) + box(a, b + d - 4, c, 4, '#6a5c48', 2);
      else if (k === 'seat') o.back += box(a, b, c, 4.5, '#2c3b36', 2) + box(a + c / 2 - 2, 0, 4, b, IRON2, 1);
      else if (k === 'pad') o.back += '<rect x="' + (a - 4) + '" y="' + (-b - c) + '" width="8" height="' + c + '" rx="3" fill="#2c3b36"/>';
      else if (k === 'wall') o.back += box(a, -2, 5, 118, '#31473b', 1);
      else if (k === 'panel') o.back += box(-46, 0, 92, 114, '#25392d', 3);
      else if (k === 'post') o.back += box(a, 0, 5, b || 112, '#3b5447', 1.5);
      else if (k === 'bar') o.back += fr ? line([-44, a], [44, a], 2.6, IRON) + line([-44, a], [-44, 118], 2, IRON2) + line([44, a], [44, 118], 2, IRON2) : line([0, a], [0, 120], 1.6, IRON2) + dot([b || 0, a], 2.4, IRON);
      else if (k === 'roll') o.back += dot([a, b], c, '#7a9a86') + dot([a, b], c * 0.45, '#4f7d68');
      else if (k === 'db') { o.nearHand += dumbbell(h, a || 0); if (!b) o.farHand += dumbbell(h2, a || 0); }
      else if (k === 'dbhip') o.front += dumbbell(add(J.H, J.n, 10), 0);
      else if (k === 'kb') { var two = fr || a === 'mid', q = a === 'one' ? h : [(h[0] + h2[0]) / 2, (h[1] + h2[1]) / 2], v = sub(J.near.h, J.near.e); o[fr ? 'front' : 'nearHand'] += bell(q, b === 'arm' ? Math.atan2(v[0], -v[1]) / R * -1 : 0); if (two) two = 0; }
      else if (k === 'bb') { if (fr) { o.nearHand += line([h2[0] - 22, h2[1]], [h[0] + 22, h[1]], 1.8, IRON) + box(h[0] + 12, h[1] - 9, 4, 18, IRON2, 1.5) + box(h2[0] - 16, h2[1] - 9, 4, 18, IRON2, 1.5); } else o.nearHand += plate(h); }
      else if (k === 'bbhip') o.front += plate(add(J.H, J.n, 9));
      else if (k === 'handbar') o.nearHand += line([h2[0] - 5, h2[1]], [h[0] + 5, h[1]], 2.4, IRON) + line([(h[0] + h2[0]) / 2, h[1]], [0, 118], 0.9, IRON);
      else if (k === 'cable') { o.back += box(a - 2, 0, 7, 114, '#31473b', 2) + dot([a, b], 2.6, IRON); o.nearHand += line([(h[0] + (c ? h2[0] : h[0])) / 2, (h[1] + (c ? h2[1] : h[1])) / 2], [a, b], 0.9, IRON) + (fr ? '' : line(add(h, [0, -3.4]), add(h, [0, 3.4]), 1.8, IRON)); }
      else if (k === 'bandh') o.nearHand += line(h2, h, 1.8, BAND);
      else if (k === 'bandto') o.nearHand += line(h, [a, b], 1.8, BAND) + (c ? '' : line(h2, [a, b], 1.4, BAND));
      else if (k === 'bandk') o.front += line(add(J.g[1].k, [-4.4, 2]), add(J.g[0].k, [4.4, 2]), 2.4, BAND);
      else if (k === 'bandf') o.mid += line(add(J.g[0].a, [5, -1]), add(J.g[1].a, [5, -1]), 1.8, BAND);
      else if (k === 'bandp') o.front += line(add(J.g[1].k, [-4, 6]), add(J.g[0].k, [4, 6]), 2.4, BAND);
      else if (k === 'ankle') o.front += dot(add(J.g[0].a, a ? [a, b] : [-4.5, 4]), 3.6, '#2c3b36') + line(add(J.g[0].a, a ? [a, b] : [-4.5, 4]), [c == null ? 8 : c, d == null ? 30 : d], 1.8, IRON2);
      else if (k === 'rope') {
        var r = ph * 2 * Math.PI, tip = add([0, 50], [Math.sin(r) * 34, -Math.cos(r) * 54]), s = [Math.cos(r) * 16, Math.sin(r) * 16];
        o[Math.sin(r) > 0 ? 'front' : 'back'] += '<path d="M' + pt(h) + 'Q' + pt(add(tip, s, 1.1)) + ' ' + pt(tip) + 'Q' + pt(add(tip, s, -1.1)) + ' ' + pt(h2) + '" fill="none" stroke="' + BAND + '" stroke-width="1.3"/>';
      }
      else if (k === 'bandback') o.nearHand += line(h, add(J.S, [-6, -10]), 1.8, BAND);
      else if (k === 'wheel') o.nearHand += dot(add(h, [0, -2.5]), 5.5, IRON2) + dot(add(h, [0, -2.5]), 1.6, IRON);
      else if (k === 'ring') o.back += dot([a, b], c, 'none', ' stroke="' + IRON2 + '" stroke-width="2"');
      else if (k === 'frame') o.back += '<path d="M-30-14L-12-40L20-40L34-14M-12-40L6-14L20-40L26-50M-30-14H6" fill="none" stroke="' + IRON + '" stroke-width="2" stroke-linejoin="round"/><path d="M-19-43H-6" stroke="' + IRON2 + '" stroke-width="4" stroke-linecap="round"/>';
      else if (k === 'water') o.front += box(-66, -24, 132, 42, 'rgba(58,124,140,.45)', 0) + box(-66, 17, 132, 1.4, 'rgba(190,230,235,.5)', 0);
      else if (k === 'ball') o.back += dot([a, b], c, '#6f8fa3');
      else if (k === 'arrow') o.front += '<path d="' + a + '" fill="none" stroke="#f0d48a" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" opacity=".9"/>';
    });
    return o;
  }

  /* ---- putting a frame together ---- */
  var ease = function (x) { return x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x); };
  function full(m) { if (m.full) return m.full; var last = {}, out = m.k.map(function (p) { var o = {}, k; for (k in last) o[k] = last[k]; for (k in p) o[k] = p[k]; last = o; return o; }); return (m.full = out); }
  /* ph 0..1 through the round. Two poses go there and back; more than two run in a circle. */
  function poseAt(m, ph) {
    var ks = full(m), n = ks.length;
    if (n === 1) { var o = keys(ks[0], ks[0], 0); o.b = (o.b || 0) + Math.sin(ph * 2 * Math.PI) * 0.5; return o; }
    if (n === 2) return keys(ks[0], ks[1], m.q ? (1 - Math.cos(ph * 2 * Math.PI)) / 2 : ph < 0.5 ? ease((ph - 0.08) / 0.34) : 1 - ease((ph - 0.58) / 0.34));
    var x = ph * n, i = Math.floor(x) % n; return keys(ks[i], ks[(i + 1) % n], m.q ? x - Math.floor(x) : ease((x - Math.floor(x)) * 1.25 - 0.1));
  }
  function inner(m, q, ph) {
    var g = m.v === 'f' || m.v === 'b' ? front(q, m, ph, m.v === 'b') : side(q, m, ph), r = q.rot || m.rot;
    return r ? '<g transform="translate(' + r[1] + ' ' + -r[2] + ') rotate(' + r[0] + ')">' + g + '</g>' : g;
  }
  function flipped(m, inside, yes) { var v = m.vb || [-66, 0, 132]; return yes ? '<g transform="translate(' + (2 * v[0] + v[2]) + ' 0) scale(-1 1)">' + inside + '</g>' : inside;
  }
  var find = function (id) { var m = M.list[id]; return typeof m === 'string' ? M.list[m] : m; };
  M.has = function (id) { return !!find(id); };
  function frame(m) { var v = m.vb || [-66, -8, 132, 126]; return v[0] + ' ' + -(v[1] + v[3]) + ' ' + v[2] + ' ' + v[3]; }
  M.still = function () { var s = LD.store.state; return !!(s && s.settings.ui.fx === false) || !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); };
  M.svg = function (id, o) {
    var m = find(id); if (!m) return ''; o = o || {};
    var ks = full(m), st = m.s == null ? ks.length - 1 : m.s, name = LD.gym && LD.gym.name ? LD.gym.name(id) : id, open = function (more) { return '<svg class="mvsvg" viewBox="' + frame(m) + '" ' + (more || 'aria-hidden="true"') + '>'; };
    var floor = m.p && m.p.some(function (x) { return x === 'topmat'; }) ? '' : '<ellipse cy="2" rx="58" ry="4" fill="#000" opacity=".16"/>';
    if (!o.live) return open() + flipped(m, floor + inner(m, ks[st], 0.2), o.flip) + '</svg>';
    var label = 'role="img" aria-label="How to do it: ' + String(name).replace(/"/g, '') + '"';
    if (M.still()) return '<div class="mvpair">' + (ks.length > 1 ? [0, st || 1] : [0]).map(function (i) { return open(label) + flipped(m, floor + inner(m, ks[i], 0.2), o.flip) + '</svg>'; }).join('') + '</div>';
    wake();
    return open(label + ' data-mv="' + id + '"') + flipped(m, floor + '<g data-mvg>' + inner(m, poseAt(m, phase(m)), phase(m)) + '</g>', o.flip) + '</svg>';
  };
  /* stills for long lists: an empty box now, the drawing when it comes into view */
  var eye = window.IntersectionObserver ? new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { eye.unobserve(e.target); fill(e.target); } }); }, { rootMargin: '200px' }) : null, due = false;
  function fill(el) { el.innerHTML = M.svg(el.getAttribute('data-mvt')); el.removeAttribute('data-mvt'); }
  M.thumb = function (id) {
    if (!due) { due = true; setTimeout(function () { due = false; Array.prototype.forEach.call(document.querySelectorAll('[data-mvt]'), function (el) { if (eye) eye.observe(el); else fill(el); }); }, 0); }
    return '<span class="mvt" aria-hidden="true"' + (M.has(id) ? ' data-mvt="' + String(id).replace(/"/g, '') + '"' : '') + '></span>';
  };
  var phase = function (m) { var d = (m.d || (m.k.length > 1 ? 3.6 : 5)) * 1000; return (Date.now() % d) / d; };

  /* one clock for every moving picture. It stops when there are none. */
  var on = false, last = 0, misses = 0;
  function wake() { misses = 0; if (!on) { on = true; requestAnimationFrame(step); } }
  function step(t) {
    if (t - last > 30) {
      last = t; var els = document.querySelectorAll('[data-mv]');
      if (!els.length && ++misses > 40) { on = false; return; }
      for (var i = 0; i < els.length; i++) {
        var r = els[i].getBoundingClientRect(), m = find(els[i].getAttribute('data-mv'));
        if (m && r.bottom > 0 && r.top < innerHeight && r.width) els[i].querySelector('[data-mvg]').innerHTML = inner(m, poseAt(m, phase(m)), phase(m));
      }
    }
    requestAnimationFrame(step);
  }

  /* ================= the exercises ================= */
  var STAND = { h: [0, 52], l: [0, 3.4, 0] };
  var s = function (o) { var r = { h: [0, 52], l: [0, 3.4, 0] }; for (var k in o) r[k] = o[k]; return r; };
  var WALK = [s({ h: [0, 51], l: null, L: [24, 6], L2: [-20, 14], A: [2, 4] }), { L: [-20, 14], L2: [24, 6] }];
  var SUP = { h: [2, 8], t: -90, l: [26, 3.4, 0], A: [90, 0] };   /* lying on the back, knees up */
  var sup = function (o) { var r = {}; for (var k in SUP) r[k] = SUP[k]; for (k in o) r[k] = o[k]; return r; };
  var HANG = { p: [0, 44], lr: [6, 20, 5, 13], ar: [6, 14, 8, 27], sh: 4 };
  void STAND;

  M.list = {
    /* ---- warm-ups, mobility and stretches ---- */
    'cat-cow': { p: ['mat'], s: 0, d: 5, k: [{ h: [-16, 28.5], t: 88, b: 7, n: 28, L: [0, 90, 180], a: [20, 2] }, { b: -5, n: -32 }] },
    'open-book': { p: ['topmat'], d: 6, s: 1, vb: [-66, -24, 132, 100], k: [{ h: [14, 14], t: -90, L: [165, 88], A: [178, 0], A2: [180, 0] }, { A: [350, 4] }] },
    'hip-flexor-stretch': { p: ['mat'], d: 5, k: [{ h: [0, 27.8], t: 0, L: [-15, 75, 180], l2: [21, 3.4, 0], A: [10, 20], A2: [20, 40] }, { h: [5, 26.4], t: -3, L: [-25, 65, 180], A: [176, 4] }] },
    'couch-stretch': { p: ['mat', ['box', -46, 0, 32, 21]], k: [{ h: [4, 28], t: -2, L: [-12, 150, 170], l2: [26, 3.4, 0], A: [14, 50] }] },
    'leg-swings': { d: 2.2, q: 1, k: [s({ l: null, L: [-28, 24], l2: [1, 3.4, 0], A: [38, 14], A2: [-30, 14], t: 6 }), { L: [52, 8], t: -5, A: [-18, 14], A2: [40, 14] }] },
    'ankle-rocks': { p: [['wall', 32]], d: 3, k: [{ h: [-6, 45], t: 6, l: [12, 3.4, 0], l2: [-24, 6, -30], a: [31, 66] }, { h: [1, 40], l: [12, 3.4, 0], l2: [-24, 7.5, -38] }] },
    'hip-switches': { v: 'f', p: ['mat'], armsBack: 1, legsTop: 1, d: 5, s: 0, vb: [-62, -8, 124, 92], k: [{ p: [0, 10], lr: [33, 8, 25, 4], ll: [-4, 9, 25, 4], ar: [8, -13, 13, -27] }, { lr: [15, 27, 25, 4], ll: [15, 27, 25, 4] }, { lr: [-4, 9, 25, 4], ll: [33, 8, 25, 4] }, { lr: [15, 27, 25, 4], ll: [15, 27, 25, 4] }] },
    'wall-angels': { v: 'f', p: ['panel'], d: 4.6, k: [{ ar: [13, -7, 17, 7] }, { ar: [8, 13, 5, 27] }] },
    'deep-squat-hold': { k: [{ h: [-12, 18], t: 20, l: [2, 3.4, 0], A: [38, 85], n: -14 }] },
    'chin-tucks': { vb: [-32, 48, 64, 61], d: 4, k: [s({ A: [2, 4], t: 2, hd: [5, -1] }), { hd: [-1.5, 0.6], n: 6 }], p: [['arrow', 'M26-80H15M18.5-83.5L15-80L18.5-76.5']] },
    'childs-pose': { p: ['mat'], k: [{ h: [-18, 14.5], t: 98, b: 5, n: 8, L: [66, 156, 180], a: [42, 2] }] },
    'hamstring-stretch': { p: [], k: [{ h: [-8, 50], t: 52, n: -14, l: [18, 5, 32], l2: [-8, 3.4, 0], a: [8, 40] }] },
    'doorway-stretch': { v: 'f', p: [['post', -36], ['post', 31]], k: [{ ar: [14, 0, 17, 14], p: [0, 51] }] },
    'figure-four-stretch': { p: ['mat'], kf: -1, k: [{ h: [2, 8], t: -90, L2: [196, 96], l: [0, 33, 100], kf: -1, a: [-7, 26], a2: [-9, 30] }] },
    'thoracic-extension': { p: ['mat', ['roll', -20, 5.6, 6]], d: 5, k: [{ h: [12, 8], t: -62, l: [36, 3.4, 0], A: [150, 138], n: -6 }, { t: -86, b: -4, n: -24, A: [175, 138] }] },
    'standing-twist': { v: 'f', d: 3.6, k: [{ ar: [-2, -9, -20, -5], al: [13, -5, 15, -2], t: -2 }, { ar: [13, -5, 15, -2], al: [-2, -9, -20, -5], t: 2 }] },
    'side-bend': { v: 'f', d: 5, k: [{ t: -13, ar: [4, 15, -6, 27], al: [5, -14, 4, -27], p: [3, 52] }, { t: 13, al: [4, 15, -6, 27], ar: [5, -14, 4, -27], p: [-3, 52] }] },
    'shoulder-rolls': { v: 'f', vb: [-34, 42, 68, 65], d: 3, k: [{ sh: -1, ar: [4, -15, 5, -29] }, { sh: 6 }] },
    'lying-breathing': { p: ['mat', ['box', 18, 0, 30, 26]], d: 7, k: [{ h: [2, 8], t: -90, L: [172, 84, 60], A: [78, 8], b: 0 }, { b: -2.5 }] },
    'balance': { k: [s({ l: null, l2: [0, 3.4, 0], L: [78, 92, 0], A: [50, 10], A2: [-45, 10] })] },
    'march': { d: 1.7, q: 1, k: [s({ l: null, L: [76, 82, 0], l2: [1, 3.4, 0], A: [-30, 60], A2: [35, 70] }), { L: [0, 2, 0], l2: [13, 30, 0], A: [35, 70], A2: [-30, 60] }] },
    'sit-to-stand': { p: [['seat', -34, 20, 26]], d: 3.6, s: 0, k: [{ h: [-17, 29], t: 22, l: [3, 3.4, 0], A: [70, 15] }, { h: [0, 52], t: 0, A: [12, 12] }] },
    'stretching': 'hamstring-stretch',
    'lunge-reach': { d: 4.6, k: [{ h: [-2, 30], t: 4, l: [20, 3.4, 0], l2: [-34, 7, -48], A: [20, 30], A2: [10, 20] }, { h: [0, 27], t: -8, A: [172, 4], A2: [184, 4] }] },
    'adductor-rock': { v: 'f', p: ['mat'], k: [{ p: [0, 42], lr: [12, 23, 26, 3.4], ar: [4, -13, -10, -12] }, { p: [13, 33], lr: [27, 24, 26, 3.4], ll: [9, 17, 26, 3.4] }] },

    /* ---- posture: upper back and shoulders ---- */
    'band-pull-apart': { v: 'f', p: ['bandh'], k: [{ ar: [2, -5, 1, -3] }, { ar: [15.5, -1, 30, 0] }] },
    'face-pull': { p: [['cable', 56, 90]], k: [s({ t: 0, a: [30, 83] }), { t: -4, a: [10, 92] }] },
    'one-arm-row': { p: [['box', 22, 0, 26, 25], ['db', 0, 1]], k: [{ h: [-16, 46], t: 76, n: -8, l: [-6, 3.4, 0], l2: [-24, 3.4, 0], A: [2, 0], a2: [30, 27] }, { A: [-68, 70] }] },
    'kettlebell-row': { p: [['box', 22, 0, 26, 25], ['kb', 'one']], k: [{ h: [-16, 46], t: 76, n: -8, l: [-6, 3.4, 0], l2: [-24, 3.4, 0], A: [2, 0], a2: [30, 27] }, { A: [-68, 70] }] },
    'seated-cable-row': { p: ['mat', ['cable', 58, 24]], k: [{ h: [-20, 8], t: 12, l: [22, 7, 62], a: [15, 33] }, { t: -4, a: [-10, 28] }] },
    'band-row': { p: [['post', 56], ['bandto', 56, 62]], k: [s({ a: [29, 70], t: 2, l: [4, 3.4, 0], l2: [-9, 3.4, 0] }), { a: [7, 62], t: -2 }] },
    'lat-pulldown': { v: 'b', p: [['seat', -12, 24, 24], 'handbar'], armsBack: 1, k: [{ p: [0, 35], lr: [9, 28, 10, 3.4], ar: [8, 14, 12, 28] }, { ar: [14, -8, 12, 5] }] },
    'band-pulldown': { v: 'b', p: [['bar', 112], ['bandto', 0, 112]], armsBack: 1, k: [{ p: [0, 32], lr: [8, 8, 8, 4], ar: [6, 14, 4, 28] }, { ar: [14, -9, 10, 3] }] },
    'pull-ups': { v: 'b', p: [['bar', 105]], k: [HANG, { p: [0, 66], sh: 0, lr: [6, 42, 5, 35], ar: [14, -5, 8, 13] }] },
    'chin-ups': { v: 'f', p: [['bar', 105]], k: [{ p: [0, 44], lr: [6, 20, 5, 13], ar: [2, 14, -3, 27], sh: 4 }, { p: [0, 66], sh: 0, lr: [6, 42, 5, 35], ar: [5, -7, -3, 13] }] },
    'scapular-pull-ups': { v: 'b', p: [['bar', 105]], d: 3, k: [HANG, { p: [0, 50], lr: [6, 26, 5, 19], sh: -2 }] },
    'dead-hang': { v: 'b', p: [['bar', 105]], k: [HANG] },
    'prone-y': { p: ['mat'], k: [{ h: [-9, 7.5], t: 90, n: -6, L: [-90, 0, 180], a: [50, 3] }, { b: -3, n: -14, a: [48, 17] }] },
    'rear-delt-fly': { v: 'f', p: ['db'], k: [{ p: [0, 47], fs: 0.36, hd: [0, -11], lr: [9, 25, 9, 3.4], ar: [0, -15, -1, -29] }, { ar: [15, 1, 29, 2] }] },
    'lateral-raise': { v: 'f', p: ['db'], k: [{ ar: [3, -15, 5, -29] }, { ar: [15, 0, 29, 1] }] },
    'farmers-carry': { d: 1.9, q: 1, p: ['db'], s: 0, k: WALK },
    'suitcase-carry': { d: 1.9, q: 1, p: [['kb', 'one']], s: 0, k: WALK },
    'walk': { d: 1.5, q: 1, s: 0, k: [s({ h: [0, 51], l: null, L: [24, 6], L2: [-20, 14], A: [-26, 22], A2: [24, 34] }), { L: [-20, 14], L2: [24, 6], A: [24, 34], A2: [-26, 22] }] },
    'plank-push-away': { p: ['mat'], d: 3, k: [{ h: [-6, 16], t: 82, l: [-53, 8, -62], A: [0, 90], b: -4 }, { b: 5, h: [-6, 18] }] },

    /* ---- legs and hips ---- */
    'goblet-squat': { p: [['kb', 'mid']], k: [s({ t: 2, A: [18, 122] }), { h: [-14, 25], t: 24, l: [2, 3.4, 0], n: -12 }] },
    'bodyweight-squat': { k: [s({ t: 2, A: [10, 20] }), { h: [-14, 26], t: 28, l: [2, 3.4, 0], n: -14, A: [86, 6] }] },
    'dumbbell-squat': { p: ['db'], k: [s({ t: 2, A: [2, 3] }), { h: [-14, 28], t: 30, l: [2, 3.4, 0], n: -14, A: [4, 3] }] },
    'romanian-deadlift': { p: ['bb'], k: [s({ a: [4, 50] }), { h: [-15, 47], t: 76, n: -10, l: [0, 3.4, 0], a: [8, 23] }] },
    'dumbbell-romanian-deadlift': { p: ['db'], k: [s({ a: [4, 50] }), { h: [-15, 47], t: 76, n: -10, l: [0, 3.4, 0], a: [8, 23] }] },
    'deadlift': { p: ['bb'], k: [{ h: [-17, 33], t: 58, n: -16, l: [0, 3.4, 0], a: [6, 11.5] }, { h: [0, 52], t: -1, n: 0, a: [4, 50] }], s: 0 },
    'kettlebell-deadlift': { p: [['kb', 'mid']], s: 0, k: [{ h: [-17, 34], t: 56, n: -16, l: [-1, 3.4, 0], a: [4, 17] }, { h: [0, 52], t: -1, n: 0, a: [4, 50] }] },
    'kettlebell-swing': { p: [['kb', 'mid', 'arm']], d: 1.9, q: 1, k: [{ h: [-15, 42], t: 62, n: -18, l: [1, 3.4, 0], A: [-34, 0] }, { h: [0, 52], t: -3, n: 0, A: [80, 2] }] },
    'reverse-lunge': { p: ['db'], k: [s({ A: [2, 3], l: [6, 3.4, 0], l2: [4, 3.4, 0] }), { h: [-6, 28], t: 4, l: [8, 3.4, 0], l2: [-31, 7, -55] }] },
    'split-squat': { p: [['box', -48, 0, 22, 19], 'db'], k: [{ h: [0, 48], t: 5, l: [10, 3.4, 0], l2: [-32, 23, 190], A: [2, 3] }, { h: [-6, 29], t: 12 }] },
    'lateral-lunge': { v: 'f', p: [['kb']], k: [{ p: [0, 47], lr: [14, 26, 24, 3.4], ar: [3, -14, -10, -12] }, { p: [14, 31], lr: [29, 25, 24, 3.4], ll: [8, 17, 24, 3.4], t: 4 }] },
    'cossack-squat': { v: 'f', k: [{ p: [0, 40], lr: [17, 23, 31, 3.4], ar: [3, -14, -10, -11] }, { p: [18, 25], lr: [36, 22, 28, 3.4], ll: [6, 13, 31, 4, -25], t: 6 }, { p: [0, 40], lr: [17, 23, 31, 3.4], ll: [17, 23, 31, 3.4, 0], t: 0 }, { p: [-18, 25], ll: [36, 22, 28, 3.4], lr: [6, 13, 31, 4, -25], t: -6 }], s: 1, d: 6 },
    'step-ups': { p: [['box', 4, 0, 34, 20], 'db'], k: [{ h: [-8, 49], t: 12, l: [14, 23.4, 0], l2: [-14, 3.4, 0], A: [2, 3] }, { h: [14, 71], t: 2, l2: [17, 23.4, 0] }] , vb: [-66, -8, 132, 134] },
    'single-leg-deadlift': { p: ['db'], k: [s({ l: null, L: [0, 3], l2: [0, 3.4, 0], A: [2, 2] }), { h: [-7, 50], t: 78, n: -8, L: [-80, 4], A: [2, 2] }] },
    'glute-bridge': { p: ['mat'], k: [sup({}), { h: [0, 21], t: -116, n: 24, A: [93, 0] }] },
    'dumbbell-glute-bridge': { p: ['mat', 'dbhip'], k: [sup({ a: [0, 18], A: null }), { h: [0, 21], t: -116, n: 24, a: [-2, 31] }] },
    'single-leg-bridge': { p: ['mat'], k: [sup({ l2: null, L2: [128, 4] }), { h: [0, 21], t: -116, n: 24, A: [93, 0], L2: [116, 2] }] },
    'hip-thrust': { p: [['box', -50, 0, 26, 24], 'bbhip'], k: [{ h: [-2, 12], t: -48, l: [22, 3.4, 0], a: [4, 20], n: 8 }, { h: [4, 30], t: -92, n: 30, a: [4, 38] }] },
    'band-side-steps': { v: 'f', p: ['bandk'], d: 2.4, k: [{ p: [-6, 45], lr: [5, 25, 5, 3.4], ll: [17, 25, 19, 3.4], ar: [4, -13, -8, -8] }, { p: [4, 45], lr: [19, 25, 22, 3.4], ll: [13, 25, 19, 3.4] }] },
    'band-march': { p: ['bandf'], d: 3, k: [s({ l: [0, 3.4, 0], l2: [2, 3.4, 0], A: [-12, 60] }), { l: [13, 31, 0] }] },
    'clamshell': { v: 'f', p: [['bandk']], k: [{ p: [0, 45], lr: [10, 26, 4, 8], ll: [2, 24, 4, 8], rot: [84, -44, 10] }, { ll: [18, 26, 4, 8] }] },
    'calf-raise': { d: 2.8, k: [s({ A: [2, 5] }), { h: [0.5, 57.5], l: [1, 9, -36] }] },
    'dumbbell-calf-raise': { p: ['db'], d: 2.8, k: [s({ A: [2, 5] }), { h: [0.5, 57.5], l: [1, 9, -36] }] },
    'leg-curl': { p: [['post', 24, 78], ['ankle', 0, 0, 6, 24]], k: [s({ l: null, L: [0, 4, 0], l2: [1, 3.4, 0], a: [23, 66], t: 8 }), { L: [-2, 96] }] },
    'leg-extension': { p: [['seat', -26, 23, 28], ['pad', -28, 28, 34], ['ankle', 5, 2, 2, 25]], k: [{ h: [-16, 33], t: -10, L: [84, 84], A: [-6, 14] }, { L: [84, 6] }] },
    'wall-sit': { p: [['wall', -27]], k: [{ h: [-14, 28], t: 0, l: [11, 3.4, 0], A: [20, 30] }] },

    /* ---- middle ---- */
    'dead-bug': { p: ['mat'], d: 4.4, k: [{ h: [2, 8], t: -90, L: [174, 86], L2: [174, 86], A: [180, 0], A2: [180, 0] }, { L: [102, 6], A2: [262, 0] }] },
    'plank': { p: ['mat'], k: [{ h: [-6, 18], t: 84, l: [-53, 8, -62], A: [0, 90] }] },
    'side-plank': { v: 'f', p: [], mat: 1, k: [{ p: [0, 52], lr: [6, 27, 4, 3.4], ll: [2, 27, 2, 4], ar: [16, 4, 18, 12], al: [12, -11, 3, -24], rot: [69, -42, 4] }] },
    'cable-twist': { v: 'f', p: [['cable', -60, 70, 1]], d: 4, k: [{ ar: [-15, -8, -31, -11], al: [6, -8, 5, -11], t: -2 }, { ar: [6, -8, 5, -11], al: [-15, -8, -31, -11], t: 2 }] },
    'hanging-knee-raise': { p: [['bar', 109]], k: [{ h: [0, 50], t: 0, L: [4, 12], a: [0, 108] }, { h: [1, 51], t: -10, L: [108, 100] }] },
    'bird-dog': { p: ['mat'], k: [{ h: [-16, 28.5], t: 86, L: [0, 90, 180], a: [20, 2] }, { L2: [-86, 4], a2: [46, 34], l2: null }] },

    /* ---- chest and arms ---- */
    'fly-machine': { v: 'f', p: [['seat', -12, 24, 24]], k: [{ p: [0, 35], lr: [9, 28, 10, 3.4], ar: [15, -2, 18, 12] }, { ar: [3, -5, -8, 8] }] },
    'cable-fly': { v: 'f', p: [['post', -60], ['post', 55]], k: [{ ar: [15, -3, 28, 0], lr: [7, 27, 8, 3.4] }, { ar: [5, -10, -9, -10] }] },
    'chest-fly': { v: 'f', p: ['db'], k: [{ ar: [15, -3, 28, 0] }, { ar: [5, -10, -9, -8] }] },
    'biceps-curl': { p: [['db', 0, 1]], k: [s({ A: [0, 6] }), { A: [8, 132] }] },
    'hammer-curl': { p: [['db', 70, 1]], k: [s({ A: [0, 6] }), { A: [8, 132] }] },

    /* ---- the rest of the library ---- */
    'floor-or-bench-press': { p: ['mat', 'db'], k: [sup({ A: null, a: [-24, 22] }), { a: [-27, 37] }] },
    'bench-press': { p: [['seat', -44, 20, 44], 'bb'], k: [{ h: [-6, 32], t: -90, l: [16, 3.4, 0], a: [-32, 46] }, { a: [-35, 61] }] },
    'close-grip-bench-press': 'bench-press', 'band-chest-press': { p: ['bandback'], k: [s({ a: [12, 70], l: [5, 3.4, 0], l2: [-9, 3.4, 0], t: 3 }), { a: [30, 74] }] },
    'incline-press': { p: [['box', -38, 0, 26, 22], 'db'], k: [{ h: [-4, 24], t: -48, l: [20, 3.4, 0], a: [-14, 54] }, { a: [-12, 71] }] },
    'incline-bench-press': { p: [['box', -38, 0, 26, 22], 'bb'], k: [{ h: [-4, 24], t: -48, l: [20, 3.4, 0], a: [-14, 54] }, { a: [-12, 71] }] },
    'chest-press-machine': { p: [['seat', -28, 20, 28], ['pad', -24, 26, 46]], k: [{ h: [-14, 31], t: -4, l: [10, 3.4, 0], a: [-2, 52] }, { a: [14, 55] }] },
    'push-ups': { p: ['mat'], k: [{ h: [-10, 22], t: 68, l: [-55, 8, -62], a: [18, 3] }, { h: [-8, 10], t: 84, a: [16, 3] }], s: 0 },
    'diamond-push-ups': 'push-ups',
    'incline-push-ups': { p: [['box', 12, 0, 30, 26]], k: [{ h: [-13, 37], t: 46, l: [-42, 6, -42], a: [18, 28.5] }, { h: [-9, 29], t: 60, a: [18, 28.5] }], s: 0 },
    'pike-push-ups': { p: ['mat'], k: [{ h: [-6, 48], t: 142, l: [-28, 6, -30], a: [24, 3], n: 10 }, { h: [-4, 43], t: 148, a: [24, 3] }], s: 0 },
    'dips': { v: 'f', p: [['post', -24, 58], ['post', 19, 58]], k: [{ p: [0, 58], lr: [6, 34, 5, 20], ar: [6, -14, 9, -28] }, { p: [0, 46], lr: [6, 22, 5, 8], ar: [11, -9, 9, -16] }] },
    'bench-dips': { p: [['box', -42, 0, 30, 26]], k: [{ h: [-4, 30], t: -4, l: [34, 4, 30], a: [-16, 28], ef: 1 }, { h: [-4, 15], t: -2 }] },
    'bent-over-row': { p: ['bb'], k: [{ h: [-15, 45], t: 70, n: -14, l: [0, 3.4, 0], a: [12, 25] }, { a: [4, 44] }] },
    'dumbbell-row': { p: ['db'], k: [{ h: [-15, 45], t: 70, n: -14, l: [0, 3.4, 0], a: [12, 25] }, { a: [2, 44] }] },
    'negative-pull-ups': { v: 'b', p: [['bar', 105]], d: 6, s: 1, k: [{ p: [0, 66], sh: 0, lr: [6, 42, 5, 35], ar: [14, -5, 8, 13] }, HANG] },
    'inverted-row': { p: [['bar', 46, 24]], k: [{ h: [-6, 16], t: 88, rot: null, n: 0, l: [-54, 5, 120], a: [24, 45], ef: -1 }, { h: [-8, 28], t: 70, a: [24, 45] }] },
    'good-morning': { p: ['bb'], k: [s({ a: [-5, 82], ef: 1 }), { h: [-15, 47], t: 66, n: -12, a: [8, 65] }] },
    'superman': { p: ['mat'], k: [{ h: [-9, 7.5], t: 90, n: -6, L: [-90, 0, 180], a: [50, 3] }, { b: -5, n: -20, a: [47, 18], L: [-99, 0, 190] }] },
    'back-extension': { p: ['mat'], k: [{ h: [-9, 7.5], t: 90, n: 0, L: [-90, 0, 180], A: [-84, 0] }, { b: -6, t: 80, n: -8 }] },
    'shrugs': { v: 'f', p: ['db'], d: 2.6, k: [{ sh: -1, ar: [4, -15, 5, -29] }, { sh: 6 }] },
    'barbell-shrugs': { v: 'f', p: ['bb'], d: 2.6, k: [{ sh: -1, ar: [2, -15, 1, -29] }, { sh: 6 }] },
    'overhead-press': { v: 'f', p: ['bb'], k: [{ ar: [7, -13, 5, 2] }, { ar: [8, 14, 5, 28] }] },
    'push-press': 'overhead-press',
    'dumbbell-shoulder-press': { v: 'f', p: ['db'], k: [{ ar: [11, -9, 11, 6] }, { ar: [7, 14, 1, 28] }] },
    'arnold-press': 'dumbbell-shoulder-press',
    'kettlebell-press': { p: [['kb', 'one']], k: [s({ A: [26, 138], A2: [8, 10] }), { A: [176, 4], A2: [8, 10] }] },
    'front-raise': { p: ['db'], k: [s({ A: [3, 6] }), { A: [88, 4] }] },
    'upright-row': { v: 'f', p: ['bb'], k: [{ ar: [2, -15, 0, -29] }, { ar: [15, -1, 4, -10] }] },
    'barbell-curl': { v: 'f', p: ['bb'], k: [{ ar: [2, -15, 3, -29] }, { ar: [2, -15, 3, -4] }] },
    'band-curl': { p: [['bandto', 2, 2]], k: [s({ A: [0, 6] }), { A: [6, 126] }] },
    'incline-curl': { p: [['box', -38, 0, 26, 22], ['db', 0, 1]], k: [{ h: [-4, 24], t: -40, l: [20, 3.4, 0], A: [0, 4] }, { A: [4, 130] }] },
    'concentration-curl': { p: [['seat', -32, 20, 26], ['db', 0, 1]], k: [{ h: [-16, 29], t: 42, l: [10, 3.4, 0], A: [20, 4], A2: [40, 40] }, { A: [22, 122] }] },
    'wrist-curl': { p: [['seat', -32, 20, 26], ['db', 0, 1]], k: [{ h: [-16, 29], t: 30, l: [8, 3.4, 0], a: [14, 32] }, { a: [13.4, 37] }] },
    'overhead-triceps-extension': { p: [['db', 90, 1]], k: [s({ A: [172, 132] }), { A: [176, 6] }] },
    'skull-crushers': { p: ['mat', 'bb'], k: [sup({ A: [186, 92] }), { A: [182, 2] }] },
    'triceps-kickback': { p: ['db'], k: [{ h: [-15, 46], t: 70, n: -10, l: [0, 3.4, 0], A: [-72, 78] }, { A: [-74, 4] }] },
    'triceps-pushdown': { p: [['cable', 26, 108, 1]], k: [s({ A: [6, 104], t: 5, h: [-2, 52] }), { A: [4, 8] }] },
    'band-pushdown': { p: [['bandto', 22, 112]], k: [s({ A: [6, 104], t: 5, h: [-2, 52] }), { A: [4, 8] }] },
    'crunches': { p: ['mat'], k: [sup({ A: [175, 138] }), { t: -66, b: 5, n: 18, A: [160, 138] }] },
    'sit-ups': { p: ['mat'], k: [sup({ A: [175, 138] }), { t: -8, b: 4, n: 8, A: [110, 130] }] },
    'bicycle-crunch': { p: ['mat'], d: 2.6, k: [{ h: [2, 8], t: -66, b: 5, n: 14, A: [160, 138], L: [160, 110], L2: [104, 6] }, { L: [104, 6], L2: [160, 110] }] },
    'russian-twist': { v: 'f', p: ['mat', ['kb']], legsTop: 1, d: 2.8, k: [{ p: [0, 10], lr: [9, 27, 8, 12], ar: [-6, -12, -22, -20], al: [12, -10, 12, -20] }, { ar: [12, -10, 12, -20], al: [-6, -12, -22, -20] }], s: 0 },
    'leg-raise': { p: ['mat'], k: [{ h: [2, 8], t: -90, L: [96, 4], A: [90, 0] }, { L: [172, 6] }] },
    'mountain-climbers': { p: ['mat'], d: 1.1, q: 1, k: [{ h: [-11, 24], t: 66, L: [64, 108, -20], l2: [-55, 8, -62], a: [18, 3] }, { L: [-66, 4, -62], l2: [-4, 9, -40] }], s: 0 },
    'hollow-hold': { p: ['mat'], k: [{ h: [0, 7], t: -78, b: 4, n: 10, L: [104, 2], A: [246, 0] }] },
    'ab-wheel': { p: ['mat', ['wheel']], k: [{ h: [-16, 27], t: 72, b: 3, L: [0, 90, 180], a: [22, 8] }, { h: [-4, 20], t: 86, L: [-42, 48, 180], a: [46, 8] }] },
    'pallof-press': { v: 'f', p: [['bandto', -60, 70]], k: [{ ar: [3, -13, -11, -10] }, { ar: [1, -9, -12, -8] }] },
    'cable-crunch': { p: ['mat', ['cable', 30, 104, 1]], k: [{ h: [-10, 28], t: 8, n: 6, L: [0, 90, 180], a: [8, 66] }, { t: 62, b: 8, n: 22, a: [20, 43] }] },
    'back-squat': { p: ['bb'], k: [s({ t: 4, a: [-4, 82], ef: 1 }), { h: [-14, 27], t: 34, n: -20, l: [2, 3.4, 0], a: [0, 53] }] },
    'front-squat': { p: ['bb'], k: [s({ t: 1, a: [8, 81] }), { h: [-13, 25], t: 18, n: -10, l: [2, 3.4, 0], a: [5, 54] }] },
    'walking-lunge': 'reverse-lunge',
    'leg-press': { p: [['box', -54, 0, 24, 14]], k: [{ h: [-20, 12], t: -50, l: [14, 34, 62], A: [40, 20] }, { l: [20, 44, 62] }, ] },
    'sliding-leg-curl': { p: ['mat'], k: [{ h: [4, 18], t: -108, n: 18, l: [28, 4, 40], A: [93, 0] }, { h: [6, 12], t: -98, n: 8, l: [51, 4, 70] }], s: 0 },
    'nordic-curl': { p: ['mat', ['box', -50, 8, 16, 12]], k: [{ h: [-10, 28.5], t: 0, L: [0, 90, 180], A: [30, 110] }, { h: [7, 22], t: 42, L: [-42, 48, 180], A: [60, 80] }] },
    'sumo-deadlift': { v: 'f', p: ['bb'], s: 0, k: [{ p: [0, 32], lr: [25, 26, 24, 3.4], fs: 0.75, ar: [-4, -15, -5, -30] }, { p: [0, 48], lr: [14, 26, 24, 3.4], fs: 1, ar: [-2, -15, -3, -29] }] },
    'copenhagen-plank': { v: 'f', p: [['box', -1, -14, 22, 26]], k: [{ p: [0, 52], lr: [5, 27, 4, 3.4], ll: [4, 27, 5, 4], ar: [16, 2, 18, 10], al: [12, -11, 3, -24], rot: [86, -42, 22] }] },
    'thruster': { p: ['db'], k: [{ h: [-14, 25], t: 18, n: -10, l: [2, 3.4, 0], A: [40, 112] }, { h: [0, 52], t: 0, n: 0, A: [176, 4] }] },
    'clean-and-press': { p: [['kb', 'one', 'arm']], k: [{ h: [-15, 40], t: 58, n: -16, l: [1, 3.4, 0], A: [0, 0], A2: [-20, 10] }, { h: [0, 52], t: 0, n: 0, A: [30, 136], A2: [8, 10] }, { A: [177, 4] }, { A: [30, 136] }], s: 0, d: 5 },
    'turkish-get-up': { p: ['mat', ['kb', 'one']], d: 7, k: [sup({ A: [180, 0], A2: [270, 0] }), { h: [-2, 9], t: -38, l: [24, 3.4, 0], A: [180, 0], A2: [-48, 4] }, { h: [0, 28], t: 0, l: [20, 3.4, 0], A: [180, 0], A2: [-12, 6], l2: [-24, 4, 180] }, { h: [0, 52], t: 0, l: [2, 3.4, 0], l2: [0, 3.4, 0], A: [180, 0], A2: [4, 6] }], s: 2 },
    'burpees': { d: 3.4, k: [{ h: [0, 52], t: 0, n: 0, l: [0, 3.4, 0], a: [6, 52] }, { h: [-10, 22], t: 62, n: -10, l: [0, 3.4, 0], a: [18, 4] }, { h: [-12, 22], t: 68, l: [-55, 8, -62], a: [18, 4] }, { h: [-10, 22], t: 62, n: -10, l: [0, 3.4, 0], a: [18, 4] }, { h: [0, 62], t: 0, n: 0, l: [0, 14, -40], a: [4, 121] }], s: 2, vb: [-66, -8, 132, 134] },
    'jumping-jacks': { v: 'f', d: 1.2, q: 1, k: [{ ar: [4, -15, 6, -29] }, { p: [0, 54], lr: [14, 29, 21, 5], ar: [11, 12, 4, 26] }] },
    'run': { d: 0.95, q: 1, s: 0, k: [{ h: [0, 52], t: 8, n: -4, L: [46, 66], L2: [-32, 58], A: [-50, 84], A2: [38, 88] }, { L: [-32, 58], L2: [46, 66], A: [38, 88], A2: [-50, 84] }] },
    'treadmill': { p: [['box', -44, -2, 84, 3], ['post', 36, 64]], d: 0.95, q: 1, s: 0, k: [{ h: [0, 52], t: 8, n: -4, L: [46, 66], L2: [-32, 58], A: [-50, 84], A2: [38, 88] }, { L: [-32, 58], L2: [46, 66], A: [38, 88], A2: [-50, 84] }] },
    'bike': { p: [['ring', -30, 14, 14], ['ring', 34, 14, 14], ['frame']], d: 1, q: 1, k: [{ h: [-12, 50], t: 38, n: -22, l: [6, 22, 0], l2: [6, 6, 0], a: [26, 50] }, { l: [14, 14, 0], l2: [-2, 14, 0] }, { l: [6, 6, 0], l2: [6, 22, 0] }, { l: [-2, 14, 0], l2: [14, 14, 0] }], s: 1 },
    'rowing-machine': { p: [['box', -52, 6, 100, 3], ['cable', 50, 26, 1]], d: 2.6, k: [{ h: [0, 16], t: 24, l: [30, 14, 40], a: [38, 32] }, { h: [-22, 16], t: -18, l: [30, 14, 40], a: [-20, 34] }] },
    'swim': { p: ['water'], d: 2.2, q: 1, vb: [-66, -24, 132, 100], k: [{ h: [-10, 20], t: 88, n: -4, L: [-84, 6, 190], L2: [-98, 10, 190], A: [92, 4], A2: [270, 10] }, { L: [-98, 10, 190], L2: [-84, 6, 190], A: [-90, 10], A2: [92, 4] }], s: 0 },

    /* ---- one thing at a time (js/targets.js) ---- */
    'neck-nod-lift': { p: ['mat'], vb: [-66, -8, 84, 80], d: 4, k: [sup({ A: [90, 0] }), { n: 24, hd: [1.6, 2.6] }] },
    'neck-press': { v: 'f', vb: [-34, 42, 68, 65], d: 4, k: [{ ar: [10, 6, -5, 16], al: [3, -15, 5, -29] }, { n: 4, ar: [10.6, 6.4, -4.2, 16.4] }] },
    'neck-side-stretch': { v: 'f', vb: [-34, 42, 68, 70], d: 5, k: [{ ar: [11, 8, -5, 21], al: [3, -15, 5, -29], n: 8, hd: [1.5, -0.2] }, { n: 25, hd: [5, -1.8], ar: [9, 10, -8, 20.5], sh: -1 }] },
    'band-external-rotation': { v: 'f', p: ['bandh'], vb: [-44, 26, 88, 84], k: [{ ar: [2.5, -15, -6, -11] }, { ar: [2.5, -15, 15.5, -12] }] },
    'side-leg-raise': { v: 'f', p: [], mat: 1, k: [{ p: [0, 52], lr: [5, 27, 3, 3.4], ll: [5, 27, 4, 3.4], ar: [9, 13, 4, 27], al: [10, -10, -2, -18], rot: [88, -46, 9] }, { ll: [17, 29, 24, 8] }] },
    'step-down': { p: [['box', -38, 0, 36, 20]], vb: [-66, -8, 132, 140], d: 4.4, k: [{ h: [-10, 71], t: 4, l: [-9, 23.4, 0], L2: [22, 12, 12], A: [14, 10] }, { h: [-19, 56], t: 26, n: -12, L2: [30, 4, 24], A: [66, 8] }] },
    'single-leg-calf-raise': { p: [['wall', 30]], d: 3, k: [s({ l: null, L: [8, 78, -44], l2: [0, 3.4, 0], a: [28, 72], A2: [2, 6] }), { h: [0.5, 57.5], l2: [1, 9, -36], a: [28, 76] }] },
    'bent-knee-calf-raise': { p: [['wall', 30]], d: 3, k: [{ h: [-7, 44], t: 10, n: -8, l: [2, 3.4, 0], a: [28, 64] }, { h: [-5, 49.5], l: [3, 9, -36], a: [28, 69] }] },
    'toe-raises': { p: [['wall', -27]], d: 3, k: [{ h: [-14, 50], t: -2, l: [5, 3.4, 0], A: [4, 10] }, { l: [5, 3.8, 30] }] },
    'short-foot': { p: [['arrow', 'M23-7H13M16.5-10.5L13-7L16.5-3.5']], vb: [-24, -6, 48, 46], d: 4, k: [s({ l2: [-9, 3.4, 0] }), { l: [-0.6, 4.4, -5] }] },
    'curl-up': { p: ['mat'], d: 4, k: [sup({ A: null, a: [-13, 3.5], l2: null, L2: [93, 2] }), { t: -78, b: 3, n: 14 }] },
    'broad-jump': { d: 3.6, s: 1, vb: [-70, -8, 140, 134], k: [{ h: [-44, 35], t: 42, n: -18, l: [-32, 3.4, 0], A: [-58, 10] }, { h: [-4, 64], t: 22, n: -6, l: [10, 26, 8], A: [142, 10] }, { h: [22, 33], t: 32, n: -14, l: [36, 3.4, 0], A: [58, 14] }, { h: [22, 33] }] },
    'pogo-hops': { d: 0.7, q: 1, k: [s({ A: [-8, 62] }), { h: [0, 60.5], l: [0, 11.5, -26] }] },
    'high-knees': { d: 0.85, q: 1, s: 0, k: [s({ h: [0, 53], t: 3, l: null, L: [88, 94, 0], l2: [0.5, 4.5, -14], A: [-42, 86], A2: [42, 90] }), { L: [0, 4, -14], l2: [13.5, 33, 0], A: [42, 90], A2: [-42, 86] }] },

    /* ---- athletic ---- */
    'skipping': { p: ['rope'], d: 0.9, q: 1, k: [s({ h: [0, 52], A: [-12, 78] }), { h: [0, 57], l: [0, 8, -18] }] },
    'squat-jump': { d: 2.6, s: 1, vb: [-66, -8, 132, 134], k: [{ h: [-13, 32], t: 38, n: -18, l: [1, 3.4, 0], A: [-48, 12] }, { h: [0, 70], t: 0, n: 0, l: [0, 22, -42], A: [160, 8] }, { h: [-8, 41], t: 24, n: -12, l: [1, 3.4, 0], A: [10, 40] }] },
    'skater-hops': { v: 'f', d: 2, s: 0, k: [{ p: [-17, 43], t: -7, ll: [25, 24, 22, 3.4], lr: [-11, 24, -30, 12], ar: [2, -15, -9, -24], al: [10, -11, 18, -20] }, { p: [17, 43], t: 7, lr: [25, 24, 22, 3.4], ll: [-11, 24, -30, 12], al: [2, -15, -9, -24], ar: [10, -11, 18, -20] }] }
  };
})();
