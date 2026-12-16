/* Grove charts: small SVG chart builders. Each takes the pixel width it will be drawn at
   and returns an SVG string. Hover/focus details come from a data-tip attribute (JSON)
   that app.js turns into a tooltip. */
(function () {
  'use strict';
  var CH = LD.charts = {}, D = LD.date;

  var esc = CH.esc = function (s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  };
  var f = function (n) { return Math.round(n * 10) / 10; };
  var num = CH.num = function (n) { return n == null ? '–' : Math.round(n).toLocaleString(); };
  var tip = CH.tip = function (title, rows) { return esc(JSON.stringify({ t: title, r: rows || [] })); };

  CH.ramp = ['#203528', '#2f5a36', '#4a8243', '#76ad4d', '#b5d56a'];

  /* the five steps of a 1 to 5 answer: a different colour each. Passed the colour-blind check on the card surface; position carries the order too */
  CH.levels = ['#ad4c9f', '#3f86d8', '#1fa08f', '#86bf4a', '#f0d04e'];

  /* an axis for counting things: whole numbers only. Returns { max, n } for max and tickN. */
  CH.countAxis = function (v) {
    v = Math.max(1, Math.ceil(v));
    if (v <= 5) return { max: v, n: v };
    var raw = v / 4, p = Math.pow(10, Math.floor(Math.log10(raw))), st = [1, 2, 2.5, 5, 10].map(function (k) { return k * p; }).filter(function (k) { return k >= raw && k % 1 === 0; })[0] || Math.ceil(raw);
    var n = Math.ceil(v / st);
    return { max: st * n, n: n };
  };

  function niceMax(v) {
    if (v <= 0) return 4;
    var p = Math.pow(10, Math.floor(Math.log10(v))), m = v / p;
    return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 4 ? 4 : m <= 5 ? 5 : m <= 8 ? 8 : 10) * p;
  }
  function open(w, h, label) {
    return '<svg viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '" role="img" aria-label="' + esc(label || 'Chart') + '">';
  }
  function yAxis(m, pw, ph, max, n, fmt) {
    var s = '';
    for (var i = 0; i <= n; i++) {
      var v = max * i / n, y = f(m.t + ph - ph * i / n);
      s += '<line class="' + (i ? 'gl' : 'bl') + '" x1="' + m.l + '" x2="' + (m.l + pw) + '" y1="' + y + '" y2="' + y + '"/>' +
           '<text class="ax" x="' + (m.l - 6) + '" y="' + (y + 3.5) + '" text-anchor="end">' + fmt(v) + '</text>';
    }
    return s;
  }
  function axisFmt(max) {
    return function (v) { return max >= 10000 ? (v === 0 ? '0' : f(v / 1000) + 'K') : num(v); };
  }
  function xLabels(m, ph, labels, xOf, pw) {
    var n = labels.length, step = Math.max(1, Math.ceil(n * 50 / pw)), s = '';
    for (var i = 0; i < n; i++) {
      if ((n - 1 - i) % step) continue;
      var x = xOf(i), edge = m.l + pw + m.r - 2, end = x + 20 > edge;   /* keep the last label inside the chart */
      s += '<text class="ax" x="' + f(end ? edge : x) + '" y="' + (m.t + ph + 16) + '" text-anchor="' + (end ? 'end' : 'middle') + '">' + esc(labels[i]) + '</text>';
    }
    return s;
  }
  function roundTop(x, yTop, w, yBase, r) {
    r = Math.max(0, Math.min(r, w / 2, yBase - yTop));
    return 'M' + f(x) + ' ' + f(yBase) + 'V' + f(yTop + r) + 'Q' + f(x) + ' ' + f(yTop) + ' ' + f(x + r) + ' ' + f(yTop) +
           'H' + f(x + w - r) + 'Q' + f(x + w) + ' ' + f(yTop) + ' ' + f(x + w) + ' ' + f(yTop + r) + 'V' + f(yBase) + 'Z';
  }
  function goalLine(m, pw, y, label) {
    return '<line class="goal" x1="' + m.l + '" x2="' + (m.l + pw) + '" y1="' + f(y) + '" y2="' + f(y) + '"/>' +
           '<text class="goalt" x="' + (m.l + pw) + '" y="' + f(y - 5) + '" text-anchor="end">' + esc(label) + '</text>';
  }

  /* Single-series bars. o: values[], labels[], tips[] (titles), name, color, goal, goalLabel, max, tickN, unit, height,
     axisRight (repeat the scale on the right, for a wide chart that opens scrolled to today) */
  CH.bars = function (w, o) {
    var h = o.height || 190, m = { l: 40, r: o.axisRight ? 34 : 10, t: 16, b: 24 }, pw = w - m.l - m.r, ph = h - m.t - m.b, n = o.values.length;
    var dm = Math.max.apply(null, o.values.map(function (v) { return v || 0; }).concat([o.goal || 0]));
    var max = o.max || niceMax(dm * 1.08 || 1), tn = o.tickN || 4, y0 = m.t + ph;
    var band = pw / n, bw = Math.max(1, Math.min(24, band - 2));
    var fmt = o.fmt || num;
    var s = open(w, h, o.name) + yAxis(m, pw, ph, max, tn, axisFmt(max));
    if (o.axisRight) for (var q = 0; q <= tn; q++) s += '<text class="ax" x="' + (m.l + pw + 8) + '" y="' + (f(y0 - ph * q / tn) + 3.5) + '">' + axisFmt(max)(max * q / tn) + '</text>';
    for (var i = 0; i < n; i++) {
      var v = o.values[i], x = m.l + i * band + (band - bw) / 2;
      var row = v == null ? ['No entry', o.name] : [fmt(v) + (o.unit || ''), o.name, o.color];
      s += '<g class="col" tabindex="0" data-tip="' + tip(o.tips ? o.tips[i] : o.labels[i], [row].concat(o.extra ? [o.extra[i]] : []).filter(Boolean)) + '">' +
           '<rect class="hit" x="' + f(m.l + i * band) + '" y="' + m.t + '" width="' + f(band) + '" height="' + ph + '"/>';
      if (v > 0) s += '<path class="mark" fill="' + o.color + '" d="' + roundTop(x, y0 - (v / max) * ph, bw, y0, 4) + '"/>';
      s += '</g>';
    }
    if (o.goal) s += goalLine(m, pw, y0 - (o.goal / max) * ph, o.goalLabel || 'Goal');
    s += xLabels(m, ph, o.labels, function (i) { return m.l + i * band + band / 2; }, pw);
    return s + '</svg>';
  };

  /* Stacked bars. o: series[{name,color,values[]}], labels[], tips[], unit, height */
  CH.stacked = function (w, o) {
    var h = o.height || 210, m = { l: 40, r: 10, t: 16, b: 24 }, pw = w - m.l - m.r, ph = h - m.t - m.b, n = o.labels.length;
    var tot = o.labels.map(function (_, i) { return o.series.reduce(function (a, sr) { return a + (sr.values[i] || 0); }, 0); });
    var max = niceMax(Math.max.apply(null, tot.concat([1])) * 1.05), y0 = m.t + ph;
    var band = pw / n, bw = Math.max(1, Math.min(24, band - 2));
    var s = open(w, h, o.name) + yAxis(m, pw, ph, max, 4, axisFmt(max));
    for (var i = 0; i < n; i++) {
      var x = m.l + i * band + (band - bw) / 2;
      var live = o.series.filter(function (sr) { return sr.values[i] > 0; });
      var rows = live.map(function (sr) { return [num(sr.values[i]) + (o.unit || ''), sr.name, sr.color]; });
      rows.push([num(tot[i]) + (o.unit || ''), 'Total']);
      s += '<g class="col" tabindex="0" data-tip="' + tip((o.tips || o.labels)[i], tot[i] ? rows : [['Nothing logged', '']]) + '">' +
           '<rect class="hit" x="' + f(m.l + i * band) + '" y="' + m.t + '" width="' + f(band) + '" height="' + ph + '"/>';
      var acc = 0;
      live.forEach(function (sr, j) {
        var yb = y0 - (acc / max) * ph; acc += sr.values[i];
        var yt = y0 - (acc / max) * ph, last = j === live.length - 1;
        if (!last) yt += 2;
        if (yb - yt < 1) yt = yb - 1;
        s += last ? '<path class="mark" fill="' + sr.color + '" d="' + roundTop(x, yt, bw, yb, 4) + '"/>'
                  : '<rect class="mark" fill="' + sr.color + '" x="' + f(x) + '" y="' + f(yt) + '" width="' + f(bw) + '" height="' + f(yb - yt) + '"/>';
      });
      s += '</g>';
    }
    s += xLabels(m, ph, o.labels, function (i) { return m.l + i * band + band / 2; }, pw);
    return s + '</svg>';
  };

  /* Line with a soft area. o: values[] (null = gap), labels[], tips[], name, color, max, fmt, goal, goalLabel, height,
     min (where the axis starts, for things like temperature), mark (which point to label; the last one if not given) */
  CH.line = function (w, o) {
    var h = o.height || 190, m = { l: 40, r: 18, t: 18, b: 24 }, pw = w - m.l - m.r, ph = h - m.t - m.b, n = o.values.length;
    var dm = Math.max.apply(null, o.values.map(function (v) { return v || 0; }).concat([o.goal || 0]));
    var max = o.max || niceMax(dm * 1.1 || 1), y0 = m.t + ph, fmt = o.fmt || num, min = o.min || 0, axf = o.axisFmt || axisFmt(max);
    var X = function (i) { return m.l + (n === 1 ? pw / 2 : pw * i / (n - 1)); };
    var Y = function (v) { return y0 - ((v - min) / (max - min)) * ph; };
    var s = open(w, h, o.name) + yAxis(m, pw, ph, max - min, o.tickN || 4, function (v) { return axf(v + min); });
    var d = '', area = '', runStart = -1, lastI = -1, i;
    for (i = 0; i <= n; i++) {
      var v = i < n ? o.values[i] : null;
      if (v != null) {
        d += (runStart < 0 ? 'M' : 'L') + f(X(i)) + ' ' + f(Y(v));
        if (runStart < 0) { runStart = i; area += 'M' + f(X(i)) + ' ' + f(y0) + 'L' + f(X(i)) + ' ' + f(Y(v)); }
        else area += 'L' + f(X(i)) + ' ' + f(Y(v));
        lastI = i;
      } else if (runStart >= 0) {
        area += 'L' + f(X(i - 1)) + ' ' + f(y0) + 'Z'; runStart = -1;
      }
    }
    if (area) s += '<path d="' + area + '" fill="' + o.color + '" opacity=".1"/>';
    if (o.goal) s += goalLine(m, pw, Y(o.goal), o.goalLabel || 'Goal');
    if (d) s += '<path d="' + d + '" fill="none" stroke="' + o.color + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>';
    var band = n > 1 ? pw / (n - 1) : pw;
    for (i = 0; i < n; i++) {
      var val = o.values[i], hx = Math.max(m.l, X(i) - band / 2), hw = Math.min(m.l + pw, X(i) + band / 2) - hx;
      s += '<g class="col" tabindex="0" data-tip="' + tip(o.tips ? o.tips[i] : o.labels[i], [val == null ? ['No entry', o.name] : [fmt(val), o.name, o.color]]) + '">' +
           '<rect class="hit" x="' + f(hx) + '" y="' + m.t + '" width="' + f(hw) + '" height="' + ph + '"/>' +
           '<line class="xh" x1="' + f(X(i)) + '" x2="' + f(X(i)) + '" y1="' + m.t + '" y2="' + y0 + '"/>';
      if (val != null) s += '<circle class="xh dot" cx="' + f(X(i)) + '" cy="' + f(Y(val)) + '" r="4" fill="' + o.color + '"/>';
      s += '</g>';
    }
    if (o.mark != null && o.values[o.mark] != null) lastI = o.mark;
    if (lastI >= 0) {
      var lv = o.values[lastI], ly = Y(lv), ty = ly - 10 < m.t + 2 ? ly + 18 : ly - 10;
      s += '<circle class="dot" cx="' + f(X(lastI)) + '" cy="' + f(ly) + '" r="4" fill="' + o.color + '"/>' +
           '<text class="endl" x="' + f(X(lastI) + (lastI > n / 2 ? 4 : 5)) + '" y="' + f(ty) + '" text-anchor="' + (lastI > n / 2 ? 'end' : 'start') + '">' + esc(fmt(lv)) + '</text>';
    }
    s += xLabels(m, ph, o.labels, X, pw);
    return s + '</svg>';
  };

  /* Calendar heatmap, weeks as columns. o: end, weeks, get(date) -> {v: 0..1|null, t: title, r: rows, c: own colour} */
  CH.heat = function (w, o) {
    var left = 24, top = 18, cell = Math.max(8, Math.min(20, Math.floor((w - left) / o.weeks) - 3)), step = cell + 3;
    var h = top + 7 * step + 2, start = D.add(D.weekStart(o.end), -7 * (o.weeks - 1));
    var s = open(left + o.weeks * step, h, o.name), lastMonth = -1;
    ['M', '', 'W', '', 'F', '', ''].forEach(function (t, i) {
      if (t) s += '<text class="ax" x="0" y="' + (top + i * step + cell - 2) + '">' + t + '</text>';
    });
    for (var wk = 0; wk < o.weeks; wk++) {
      var mon = D.add(start, wk * 7), mo = D.parse(mon).getMonth();
      if (mo !== lastMonth && wk < o.weeks - 1) {
        s += '<text class="ax" x="' + (left + wk * step) + '" y="10">' + D.fmt(mon, { month: 'short' }) + '</text>';
        lastMonth = mo;
      }
      for (var dw = 0; dw < 7; dw++) {
        var date = D.add(mon, dw);
        if (date > o.end) continue;
        var g = o.get(date), idx = g.v == null ? 0 : g.v <= 0 ? 0 : Math.min(4, 1 + Math.floor(g.v * 4 - 1e-9));
        s += '<rect class="cell" data-tip="' + tip(g.t, g.r) + '" x="' + (left + wk * step) + '" y="' + (top + dw * step) +
             '" width="' + cell + '" height="' + cell + '" rx="3" fill="' + (g.c || CH.ramp[idx]) + '"/>';
      }
    }
    return s + '</svg>';
  };

  /* Habit grid: one row per habit, one cell per day. o: rows[{label, cells[bool]}], dates[], color, name */
  CH.grid = function (w, o) {
    var n = o.dates.length, labW = Math.round(Math.min(190, Math.max(96, w * 0.34)));
    var cell = Math.max(5, Math.min(28, Math.floor((w - labW) / n) - 2)), step = cell + 2, rowH = Math.max(step, 24), top = 18;
    var h = top + o.rows.length * rowH + 2, maxCh = Math.floor(labW / 6.3);
    var s = open(w, h, o.name);
    o.dates.forEach(function (d, i) {
      if ((n - 1 - i) % 7 === 0) s += '<text class="ax" x="' + (i === n - 1 ? labW + i * step + cell : labW + i * step + cell / 2) + '" y="10" text-anchor="' + (i === n - 1 ? 'end' : 'middle') + '">' + D.fmt(d, { day: 'numeric', month: 'short' }) + '</text>';
    });
    o.rows.forEach(function (r, ri) {
      var y = top + ri * rowH, lab = r.label.length > maxCh ? r.label.slice(0, maxCh - 1) + '…' : r.label;
      s += '<text class="rowl" x="0" y="' + (y + rowH / 2 + 4) + '"><title>' + esc(r.label) + '</title>' + esc(lab) + '</text>';
      r.cells.forEach(function (c, i) {
        /* null = the habit does not apply that day: drawn as an empty outline */
        s += '<rect class="cell" data-tip="' + tip(D.fmt(o.dates[i]), [[c == null ? 'Not a day for this' : c ? 'Done' : 'Not ticked', r.label, c ? o.color : null]]) +
             '" x="' + (labW + i * step) + '" y="' + f(y + (rowH - cell) / 2) + '" width="' + cell + '" height="' + cell + '" rx="3" ' +
             (c == null ? 'fill="transparent" stroke="' + CH.ramp[0] + '" stroke-width="1"' : 'fill="' + (c ? o.color : CH.ramp[0]) + '"') + '/>';
      });
    });
    return s + '</svg>';
  };

  /* Dot strip: one row per item, a dot on each date it happened. o: rows[{label, dates[]}], start, end, color, name */
  CH.strip = function (w, o) {
    var labW = Math.round(Math.min(190, Math.max(96, w * 0.34))), rowH = 28, top = 20, span = Math.max(1, D.diff(o.end, o.start));
    var pw = w - labW - 10, h = top + o.rows.length * rowH + 4, maxCh = Math.floor(labW / 6.3);
    var X = function (d) { return labW + (D.diff(d, o.start) / span) * pw; };
    var s = open(w, h, o.name), d = D.weekStart(o.end), k = 0, every = Math.max(1, Math.ceil((span / 7) * 52 / pw));
    while (d >= o.start) {
      if (k % every === 0) {
        s += '<line class="gl" x1="' + f(X(d)) + '" x2="' + f(X(d)) + '" y1="' + (top - 4) + '" y2="' + (h - 4) + '"/>' +
             '<text class="ax" x="' + f(X(d)) + '" y="10" text-anchor="middle">' + D.fmt(d, { day: 'numeric', month: 'short' }) + '</text>';
      }
      d = D.add(d, -7); k++;
    }
    o.rows.forEach(function (r, ri) {
      var y = top + ri * rowH + rowH / 2, lab = r.label.length > maxCh ? r.label.slice(0, maxCh - 1) + '…' : r.label;
      s += '<text class="rowl" x="0" y="' + (y + 4) + '"><title>' + esc(r.label) + '</title>' + esc(lab) + '</text>' +
           '<line class="bl" x1="' + labW + '" x2="' + (labW + pw) + '" y1="' + y + '" y2="' + y + '"/>';
      r.dates.forEach(function (dt) {
        if (dt < o.start || dt > o.end) return;
        s += '<g class="pt" tabindex="0" data-tip="' + tip(D.fmt(dt), [['Done', r.label, o.color]]) + '"><circle class="hit" cx="' + f(X(dt)) + '" cy="' + y + '" r="12"/>' +
             '<circle class="dot mark" cx="' + f(X(dt)) + '" cy="' + y + '" r="4.5" fill="' + o.color + '"/></g>';
      });
    });
    return s + '</svg>';
  };

  /* Progress ring with a centred figure */
  CH.ring = function (size, pct, color, big, small) {
    var sw = 9, r = (size - sw) / 2, c = 2 * Math.PI * r, cx = size / 2;
    return '<svg class="ring" viewBox="0 0 ' + size + ' ' + size + '" width="' + size + '" height="' + size + '" role="img" aria-label="' + esc(big + ' ' + small) + '">' +
      '<circle cx="' + cx + '" cy="' + cx + '" r="' + r + '" fill="none" stroke="' + color + '" stroke-opacity=".22" stroke-width="' + sw + '"/>' +
      (pct > 0 ? '<circle cx="' + cx + '" cy="' + cx + '" r="' + r + '" fill="none" stroke="' + color + '" stroke-width="' + sw + '" stroke-linecap="round" stroke-dasharray="' +
        f(c * Math.min(1, pct)) + ' ' + f(c) + '" transform="rotate(-90 ' + cx + ' ' + cx + ')"/>' : '') +
      '<text class="ringb" x="' + cx + '" y="' + (cx + 2) + '" text-anchor="middle">' + esc(big) + '</text>' +
      '<text class="rings" x="' + cx + '" y="' + (cx + 18) + '" text-anchor="middle">' + esc(small) + '</text></svg>';
  };

  /* The night plan: 8pm to noon with wind-down, sleep and daylight bands. bands: [{from,to,color,name}] in minutes after 8pm */
  CH.night = function (w, bands) {
    var h = 58, m = { l: 4, r: 4 }, pw = w - m.l - m.r, span = 16 * 60, y = 8, bh = 18;
    var X = function (min) { return m.l + pw * Math.max(0, Math.min(span, min)) / span; };
    var s = open(w, h, 'Night plan from 8pm to noon') + '<rect x="' + m.l + '" y="' + y + '" width="' + pw + '" height="' + bh + '" rx="9" fill="' + CH.ramp[0] + '"/>';
    bands.forEach(function (b) {
      var x1 = X(b.from), x2 = X(b.to);
      if (x2 - x1 < 1) return;
      s += '<rect class="cell" data-tip="' + tip(b.name, [[b.label, '', b.color]]) + '" x="' + f(x1 + 1) + '" y="' + y + '" width="' + f(Math.max(1, x2 - x1 - 2)) + '" height="' + bh + '" rx="4" fill="' + b.color + '"/>';
    });
    [['8 pm', 0], ['12 am', 240], ['4 am', 480], ['8 am', 720], ['12 pm', 960]].forEach(function (t, i, a) {
      s += '<line class="bl" x1="' + f(X(t[1])) + '" x2="' + f(X(t[1])) + '" y1="' + (y + bh + 3) + '" y2="' + (y + bh + 8) + '"/>' +
           '<text class="ax" x="' + f(X(t[1])) + '" y="' + (y + bh + 22) + '" text-anchor="' + (i === 0 ? 'start' : i === a.length - 1 ? 'end' : 'middle') + '">' + t[0] + '</text>';
    });
    return s + '</svg>';
  };

  /* Several lines on one axis. o: series[{name,color,values[] (null = gap)}], labels[], tips[], max, tickN, fmt, axisFmt, height */
  CH.lines = function (w, o) {
    var h = o.height || 200, m = { l: 40, r: 18, t: 18, b: 24 }, pw = w - m.l - m.r, ph = h - m.t - m.b, n = o.labels.length, dm = 0;
    o.series.forEach(function (sr) { sr.values.forEach(function (v) { if (v > dm) dm = v; }); });
    var max = o.max || niceMax(dm * 1.1 || 1), y0 = m.t + ph, fmt = o.fmt || num;
    var X = function (i) { return m.l + (n === 1 ? pw / 2 : pw * i / (n - 1)); }, Y = function (v) { return y0 - (v / max) * ph; };
    var s = open(w, h, o.name) + yAxis(m, pw, ph, max, o.tickN || 4, o.axisFmt || axisFmt(max)), i;
    o.series.forEach(function (sr) {
      var d = '', run = false, last = -1, dots = '', count = 0;
      sr.values.forEach(function (v, k) {
        if (v == null) { run = false; return; }
        d += (run ? 'L' : 'M') + f(X(k)) + ' ' + f(Y(v)); run = true; last = k; count++;
        dots += '<circle cx="' + f(X(k)) + '" cy="' + f(Y(v)) + '" r="2.4" fill="' + sr.color + '"/>';
      });
      if (d) s += '<path d="' + d + '" fill="none" stroke="' + sr.color + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>';
      if (count <= 45) s += dots;   /* with few points, mark each one so single days still show */
      if (last >= 0) s += '<circle class="dot" cx="' + f(X(last)) + '" cy="' + f(Y(sr.values[last])) + '" r="4" fill="' + sr.color + '"/>';
    });
    var band = n > 1 ? pw / (n - 1) : pw;
    for (i = 0; i < n; i++) {
      var hx = Math.max(m.l, X(i) - band / 2), hw = Math.min(m.l + pw, X(i) + band / 2) - hx, marks = '';
      var rows = o.series.map(function (sr) {
        var v = sr.values[i];
        if (v != null) marks += '<circle class="xh dot" cx="' + f(X(i)) + '" cy="' + f(Y(v)) + '" r="4" fill="' + sr.color + '"/>';
        return [v == null ? 'No entry' : fmt(v), sr.name, sr.color];
      });
      s += '<g class="col" tabindex="0" data-tip="' + tip(o.tips ? o.tips[i] : o.labels[i], rows) + '"><rect class="hit" x="' + f(hx) + '" y="' + m.t + '" width="' + f(hw) + '" height="' + ph + '"/>' +
           '<line class="xh" x1="' + f(X(i)) + '" x2="' + f(X(i)) + '" y1="' + m.t + '" y2="' + y0 + '"/>' + marks + '</g>';
    }
    return s + xLabels(m, ph, o.labels, X, pw) + '</svg>';
  };

  /* Bars side by side for two or three series. o: series[{name,color,values[]}], labels[], tips[], max, tickN, unit, height */
  CH.groups = function (w, o) {
    var h = o.height || 200, m = { l: 40, r: 10, t: 16, b: 24 }, pw = w - m.l - m.r, ph = h - m.t - m.b, n = o.labels.length, ns = o.series.length, dm = 0;
    o.series.forEach(function (sr) { sr.values.forEach(function (v) { if (v > dm) dm = v; }); });
    var max = o.max || niceMax(dm * 1.08 || 1), y0 = m.t + ph, band = pw / n, bw = Math.max(2, Math.min(13, (band - 4) / ns - 2)), gw = ns * bw + (ns - 1) * 2;
    var s = open(w, h, o.name) + yAxis(m, pw, ph, max, o.tickN || 4, axisFmt(max));
    for (var i = 0; i < n; i++) {
      var x0 = m.l + i * band + (band - gw) / 2, bars = '';
      var rows = o.series.map(function (sr, k) {
        var v = sr.values[i];
        if (v > 0) bars += '<path class="mark" fill="' + sr.color + '" d="' + roundTop(x0 + k * (bw + 2), y0 - (v / max) * ph, bw, y0, 3) + '"/>';
        return [v == null ? 'No entry' : num(v) + (o.unit || ''), sr.name, sr.color];
      });
      s += '<g class="col" tabindex="0" data-tip="' + tip(o.tips ? o.tips[i] : o.labels[i], rows) + '"><rect class="hit" x="' + f(m.l + i * band) + '" y="' + m.t + '" width="' + f(band) + '" height="' + ph + '"/>' + bars + '</g>';
    }
    return s + xLabels(m, ph, o.labels, function (k) { return m.l + k * band + band / 2; }, pw) + '</svg>';
  };

  /* Radar: one shape over spokes, each spoke running from 0 at the centre to 100% at the rim.
     o: axes[{name, v (0..1)}], color, name. For counts pass max (the rim), fmt(v) and note (words in the tooltip). */
  CH.radar = function (w, o) {
    var top = o.max || 1, say = o.fmt || function (v) { return Math.round(v * 100) + '%'; };
    var size = Math.min(w, 320), h = size, cx = w / 2, cy = h / 2 + 2, R = size / 2 - 46, n = o.axes.length, i, s = open(w, h, o.name), shape = '';
    /* leave room at the sides for the longest name */
    o.axes.forEach(function (a, k) { var c = Math.abs(Math.cos(-Math.PI / 2 + k * 2 * Math.PI / n)); if (c >= 0.3) R = Math.max(50, Math.min(R, (w / 2 - a.name.length * 6.9 - 4) / (1.2 * c))); });
    h = Math.min(size, 2 * R + 92); cy = h / 2 + 2; s = open(w, h, o.name);
    var pt = function (k, v) { var a = -Math.PI / 2 + k * 2 * Math.PI / n; return [cx + Math.cos(a) * R * v, cy + Math.sin(a) * R * v]; };
    [0.25, 0.5, 0.75, 1].forEach(function (ring) {
      var d = '';
      for (i = 0; i < n; i++) { var p = pt(i, ring); d += (i ? 'L' : 'M') + f(p[0]) + ' ' + f(p[1]); }
      s += '<path d="' + d + 'Z" fill="none" class="' + (ring === 1 ? 'bl' : 'gl') + '"/>';
    });
    s += '<text class="ax" x="' + f(cx + 4) + '" y="' + f(cy - R * 0.5 + 3) + '">' + esc(say(top / 2)) + '</text><text class="ax" x="' + f(cx + 4) + '" y="' + f(cy - R + 12) + '">' + esc(say(top)) + '</text>';
    for (i = 0; i < n; i++) {
      var e = pt(i, 1), l = pt(i, 1.2), v = Math.max(0, Math.min(1, (o.axes[i].v || 0) / top)), q = pt(i, v), cs = Math.cos(-Math.PI / 2 + i * 2 * Math.PI / n);
      s += '<line class="gl" x1="' + f(cx) + '" y1="' + f(cy) + '" x2="' + f(e[0]) + '" y2="' + f(e[1]) + '"/>' +
           '<text class="rowl" x="' + f(l[0]) + '" y="' + f(l[1] + 4) + '" text-anchor="' + (Math.abs(cs) < 0.3 ? 'middle' : cs > 0 ? 'start' : 'end') + '">' + esc(o.axes[i].name) + '</text>';
      shape += (i ? 'L' : 'M') + f(q[0]) + ' ' + f(q[1]);
    }
    /* o.prev: the same axes for an earlier period, as a dashed outline behind */
    if (o.prev) s += '<path d="' + o.prev.map(function (v, k) { var q2 = pt(k, Math.min(1, (v || 0) / top)); return (k ? 'L' : 'M') + f(q2[0]) + ' ' + f(q2[1]); }).join('') + 'Z" fill="none" stroke="' + o.prevColor + '" stroke-width="1.6" stroke-dasharray="4 4" stroke-linejoin="round"/>';
    s += '<path d="' + shape + 'Z" fill="' + o.color + '" fill-opacity=".2" stroke="' + o.color + '" stroke-width="2" stroke-linejoin="round"/>';
    for (i = 0; i < n; i++) {
      var d2 = pt(i, Math.max(0, Math.min(1, (o.axes[i].v || 0) / top)));
      s += '<g class="pt" tabindex="0" data-tip="' + tip(o.axes[i].name, [[say(o.axes[i].v || 0), o.note || 'of its list done', o.color]].concat(o.prev ? [[say(o.prev[i] || 0), o.prevNote, o.prevColor]] : [])) + '"><circle class="hit" cx="' + f(d2[0]) + '" cy="' + f(d2[1]) + '" r="13"/>' +
           '<circle class="dot mark" cx="' + f(d2[0]) + '" cy="' + f(d2[1]) + '" r="4.5" fill="' + o.color + '"/></g>';
    }
    return s + '</svg>';
  };

  /* ---------------- more chart forms (Grove 2) ---------------- */
  /* a clock time from minutes after midnight (values past 1440 are after midnight) */
  var clock = CH.clock = function (m) {
    if (m == null) return '–';
    m = ((Math.round(m) % 1440) + 1440) % 1440;
    var h = Math.floor(m / 60), mm = m % 60;
    return (((h + 11) % 12) + 1) + (mm ? ':' + (mm < 10 ? '0' : '') + mm : '') + (h < 12 ? ' am' : ' pm');
  };

  /* Time of day: one row per item, a dot for each day at the time it happened, and a tick at the typical time.
     o: rows[{label, pts[{m, d}]}], from, to (minutes), color, name */
  CH.times = function (w, o) {
    var labW = Math.round(Math.min(170, Math.max(90, w * 0.3))), rowH = 30, top = 22, pw = w - labW - 12, h = top + o.rows.length * rowH + 6;
    var span = o.to - o.from, X = function (m) { return labW + (Math.max(o.from, Math.min(o.to, m)) - o.from) / span * pw; };
    var s = open(w, h, o.name), maxCh = Math.floor(labW / 6.3), stepH = [60, 120, 180, 240, 360].filter(function (st) { return pw * st / span >= 46; })[0] || 360;   /* labels at least 46px apart */
    for (var t = Math.ceil(o.from / stepH) * stepH; t <= o.to; t += stepH) {
      s += '<line class="gl" x1="' + f(X(t)) + '" x2="' + f(X(t)) + '" y1="' + (top - 6) + '" y2="' + (h - 4) + '"/>' +
           '<text class="ax" x="' + f(X(t)) + '" y="12" text-anchor="middle">' + clock(t) + '</text>';
    }
    o.rows.forEach(function (r, ri) {
      var y = top + ri * rowH + rowH / 2, lab = r.label.length > maxCh ? r.label.slice(0, maxCh - 1) + '…' : r.label;
      s += '<text class="rowl" x="0" y="' + (y + 4) + '"><title>' + esc(r.label) + '</title>' + esc(lab) + '</text>' +
           '<line class="bl" x1="' + labW + '" x2="' + (labW + pw) + '" y1="' + y + '" y2="' + y + '"/>';
      r.pts.forEach(function (p) {
        s += '<g class="pt" tabindex="0" data-tip="' + tip(D.fmt(p.d), [[clock(p.m), r.label, o.color]]) + '"><circle class="hit" cx="' + f(X(p.m)) + '" cy="' + y + '" r="9"/>' +
             '<circle class="mark" cx="' + f(X(p.m)) + '" cy="' + y + '" r="4" fill="' + o.color + '" fill-opacity=".45"/></g>';
      });
      if (r.pts.length >= 3) {   /* the middle time: half the days were earlier, half later */
        var ms = r.pts.map(function (p) { return p.m; }).sort(function (a, b) { return a - b; }), med = ms[Math.floor(ms.length / 2)];
        s += '<line x1="' + f(X(med)) + '" x2="' + f(X(med)) + '" y1="' + (y - 9) + '" y2="' + (y + 9) + '" stroke="var(--text)" stroke-width="2" stroke-linecap="round"><title>Usually about ' + clock(med) + '</title></line>';
      }
    });
    return s + '</svg>';
  };

  /* Horizontal bars, one per row, value at the end. o: rows[{label, v, note}], max, color, fmt, name */
  CH.hbars = function (w, o) {
    var labW = Math.round(Math.min(190, Math.max(96, w * 0.36))), rowH = 26, top = 4, valW = 54, pw = w - labW - valW;
    var max = o.max || Math.max.apply(null, o.rows.map(function (r) { return r.v || 0; }).concat([1])), fmt = o.fmt || num, maxCh = Math.floor(labW / 6.3);
    var h = top + o.rows.length * rowH + 4, s = open(w, h, o.name);
    o.rows.forEach(function (r, i) {
      var y = top + i * rowH, bw = Math.max(r.v ? 2 : 0, (r.v || 0) / max * pw), lab = r.label.length > maxCh ? r.label.slice(0, maxCh - 1) + '…' : r.label;
      s += '<g class="col" tabindex="0" data-tip="' + tip(r.label, [[fmt(r.v || 0), r.note || o.name, r.color || o.color]]) + '"><rect class="hit" x="0" y="' + y + '" width="' + w + '" height="' + rowH + '"/>' +
           '<text class="rowl" x="0" y="' + (y + rowH / 2 + 4) + '"><title>' + esc(r.label) + '</title>' + esc(lab) + '</text>' +
           '<rect x="' + labW + '" y="' + (y + 6) + '" width="' + f(pw) + '" height="' + (rowH - 12) + '" rx="3" fill="' + CH.ramp[0] + '"/>' +
           '<rect x="' + labW + '" y="' + (y + 6) + '" width="' + f(bw) + '" height="' + (rowH - 12) + '" rx="3" fill="' + (r.color || o.color) + '"/>' +
           '<text class="endl" x="' + (w - 2) + '" y="' + (y + rowH / 2 + 4) + '" text-anchor="end">' + esc(fmt(r.v || 0)) + '</text></g>';
    });
    return s + '</svg>';
  };

  /* Ring of shares with the total in the middle. Legend is added by the caller. o: slices[{name, v, color}], unit, name */
  CH.donut = function (w, o) {
    var size = Math.min(w, 220), cx = w / 2, cy = size / 2, R = size / 2 - 6, r0 = R * 0.62, tot = 0, a = -Math.PI / 2, s = open(w, size, o.name);
    o.slices.forEach(function (x) { tot += x.v || 0; });
    if (!tot) return s + '<circle cx="' + cx + '" cy="' + cy + '" r="' + f((R + r0) / 2) + '" fill="none" stroke="' + CH.ramp[0] + '" stroke-width="' + f(R - r0) + '"/></svg>';
    o.slices.forEach(function (x) {
      if (!x.v) return;
      var da = x.v / tot * Math.PI * 2, a2 = a + da - (o.slices.length > 1 ? 0.025 : 0), big = da > Math.PI ? 1 : 0;
      if (da >= Math.PI * 2 - 0.001) a2 = a + Math.PI * 2 - 0.0001;
      var p = function (ang, rr) { return f(cx + Math.cos(ang) * rr) + ' ' + f(cy + Math.sin(ang) * rr); };
      s += '<path class="mark" tabindex="0" data-tip="' + tip(x.name, [[num(x.v) + (o.unit || ''), Math.round(x.v / tot * 100) + '% of the total', x.color]]) + '" d="M' + p(a, R) + 'A' + R + ' ' + R + ' 0 ' + big + ' 1 ' + p(a2, R) +
           'L' + p(a2, r0) + 'A' + f(r0) + ' ' + f(r0) + ' 0 ' + big + ' 0 ' + p(a, r0) + 'Z" fill="' + x.color + '"/>';
      a += da;
    });
    return s + '<text class="ringb" x="' + cx + '" y="' + (cy + 4) + '" text-anchor="middle">' + esc(num(tot)) + '</text>' +
      '<text class="rings" x="' + cx + '" y="' + (cy + 20) + '" text-anchor="middle">' + esc(o.total || 'in all') + '</text></svg>';
  };

  /* Values that are clock times (wake-up, bedtime): a dot per day and a line through the 7-day average.
     The axis spans the times used, rounded out to the hour. o: values[] (minutes or null), labels[], tips[], color, goal (minutes), name */
  CH.clockline = function (w, o) {
    var h = o.height || 200, m = { l: 58, r: 14, t: 16, b: 24 }, pw = w - m.l - m.r, ph = h - m.t - m.b, n = o.values.length;
    var vs = o.values.filter(function (v) { return v != null; }).concat(o.goal != null ? [o.goal] : []);
    var lo = vs.length ? Math.floor(Math.min.apply(null, vs) / 60) * 60 : 360, hi = vs.length ? Math.ceil(Math.max.apply(null, vs) / 60) * 60 : 600;
    if (hi - lo < 120) { lo -= 60; hi += 60; }
    var X = function (i) { return m.l + (n === 1 ? pw / 2 : pw * i / (n - 1)); }, Y = function (v) { return m.t + (v - lo) / (hi - lo) * ph; };   /* earlier is higher */
    var s = open(w, h, o.name), stepM = (hi - lo) > 360 ? 120 : 60, i;
    for (var t = lo; t <= hi; t += stepM) s += '<line class="' + (t === hi ? 'bl' : 'gl') + '" x1="' + m.l + '" x2="' + (m.l + pw) + '" y1="' + f(Y(t)) + '" y2="' + f(Y(t)) + '"/><text class="ax" x="' + (m.l - 6) + '" y="' + f(Y(t) + 3.5) + '" text-anchor="end">' + clock(t) + '</text>';
    if (o.goal != null) s += goalLine(m, pw, Y(o.goal), o.goalLabel || 'Aim');
    var d = '';
    for (i = 0; i < n; i++) {
      var win = o.values.slice(Math.max(0, i - 6), i + 1).filter(function (v) { return v != null; });
      if (win.length >= 2) d += (d ? 'L' : 'M') + f(X(i)) + ' ' + f(Y(win.reduce(function (a, b) { return a + b; }, 0) / win.length));
    }
    if (d) s += '<path d="' + d + '" fill="none" stroke="' + o.color + '" stroke-width="2" stroke-opacity=".8" stroke-linejoin="round"/>';
    var band = n > 1 ? pw / (n - 1) : pw;
    for (i = 0; i < n; i++) {
      var v = o.values[i], hx = Math.max(m.l, X(i) - band / 2), hw = Math.min(m.l + pw, X(i) + band / 2) - hx;
      s += '<g class="col" tabindex="0" data-tip="' + tip(o.tips ? o.tips[i] : o.labels[i], [v == null ? ['No entry', o.name] : [clock(v), o.name, o.color]]) + '"><rect class="hit" x="' + f(hx) + '" y="' + m.t + '" width="' + f(Math.max(1, hw)) + '" height="' + ph + '"/>' +
           (v != null ? '<circle class="mark" cx="' + f(X(i)) + '" cy="' + f(Y(v)) + '" r="3.6" fill="' + o.color + '" fill-opacity=".55"/>' : '') + '</g>';
    }
    return s + xLabels(m, ph, o.labels, X, pw) + '</svg>';
  };

  /* Scale answers (1 to 5) as a column of small squares per day, in the colour of the answer. Empty squares keep a hint of their row's colour.
     o: values[], labels[], tips[], lo, hi, name */
  CH.scale = function (w, o) {
    var n = o.values.length, m = { l: 46, r: 8, t: 8, b: 24 }, pw = w - m.l - m.r, cw = Math.max(3, Math.min(22, pw / n - 2)), step = pw / n, ch = 14, h = m.t + 5 * (ch + 3) + m.b, s = open(w, h, o.name), i, k;
    for (k = 1; k <= 5; k++) s += '<text class="ax" x="' + (m.l - 6) + '" y="' + (m.t + (5 - k) * (ch + 3) + ch - 3) + '" text-anchor="end">' + (k === 5 ? esc(o.hi || '5') : k === 1 ? esc(o.lo || '1') : k) + '</text>';
    for (i = 0; i < n; i++) {
      var v = o.values[i], x = m.l + i * step + (step - cw) / 2;
      s += '<g class="col" tabindex="0" data-tip="' + tip(o.tips ? o.tips[i] : o.labels[i], [v == null ? ['No entry', o.name] : [v + ' of 5', o.name, CH.levels[v - 1]]]) + '"><rect class="hit" x="' + f(m.l + i * step) + '" y="0" width="' + f(step) + '" height="' + h + '"/>';
      for (k = 1; k <= 5; k++) s += '<rect x="' + f(x) + '" y="' + (m.t + (5 - k) * (ch + 3)) + '" width="' + f(cw) + '" height="' + ch + '" rx="2" fill="' + CH.levels[(v != null && k <= v ? v : k) - 1] + '"' + (v != null && k <= v ? '' : ' fill-opacity=".14"') + '/>';
      s += '</g>';
    }
    return s + xLabels(m, 5 * (ch + 3), o.labels, function (j) { return m.l + j * step + step / 2; }, pw) + '</svg>';
  };
})();
