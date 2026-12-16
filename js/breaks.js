/* Grove movement breaks: short guided routines for getting out of the chair (LD.breaks).
   The routines are content in js/program.js (C.breaks) and can be edited, copied, reordered and deleted like everything else.

   Saved with the day:  day.breaks = [{ s: minutes after midnight, id: break id or 'own', m: seconds }]
   Each one earns xp.breakDone, up to C.breakMax a day, and counts as a task.
   The player runs on timestamps, so it stays right if the phone dims. Nothing about it is saved until it ends.
   The nudge (settings.gym.nudge, off by default) only works while the page is open: a web page cannot wake a phone. */
(function () {
  'use strict';
  var C = LD.config, S = LD.store, G = LD.game, D = LD.date, CH = LD.charts, O = LD.options, K = O.kit, Y = LD.gym, MV = LD.moves;
  var esc = CH.esc, X = LD.breaks = {}, U = function () { return LD.ui; }, F = K.F, Btn = K.B, gym = function () { return S.state.settings.gym; };
  var READY = 4;   /* seconds to get into place before each move */
  var sum = function (a) { return a.reduce(function (x, y) { return x + y; }, 0); };
  var all = function () { return C.breaks.filter(function (b) { return !b.removed; }); };
  var of = function (id) { return C.breaks.filter(function (b) { return b.id === id; })[0]; };
  var secs = function (b) { return sum(b.moves.map(function (m) { return m[1]; })); };
  var mins = function (s) { return Math.max(1, Math.round(s / 60)) + ' min'; };
  var log = function (date) { return S.day(date).breaks || []; };
  var nowMin = function () { var n = new Date(); return D.hour() * 60 + n.getMinutes(); };
  X.count = function (date) { return log(date).length; };

  /* the one done longest ago comes next, so they rotate by themselves. Wind down waits for the evening, outside for daylight. */
  X.next = function () {
    var seen = {}, n = 0, list = all(), h = D.hour();
    Object.keys(S.state.days).sort().forEach(function (d) { (S.state.days[d].breaks || []).forEach(function (b) { seen[b.id] = ++n; }); });
    var fit = list.filter(function (b) { return b.id === 'unwind' ? h >= 20 || h < 4 : b.id === 'air' ? h >= 6 && h < 18 : true; });
    if (h >= 21 && fit.some(function (b) { return b.id === 'unwind'; })) return of('unwind');
    return (fit.length ? fit : list).slice().sort(function (a, b) { return (seen[a.id] || 0) - (seen[b.id] || 0); })[0];
  };
  function save(id, s, ev) {
    U().act(function () { var d = S.day(D.today(), true); (d.breaks = d.breaks || []).push({ s: nowMin(), id: id, m: Math.round(s) }); S.save(); }, ev);
    still = Date.now(); hush();
  }

  /* ================= the player ================= */
  var run = null, timer = null, box = null, awake = null, from = null;
  X.start = function (id) {
    var b = of(id); if (!b || !b.moves.length) return;
    Y.kit.sound(); O.close(true); hush();
    run = { b: b, i: 0, ready: true, end: Date.now() + READY * 1000, did: 0 };
    from = document.activeElement;
    if (!box) { box = document.createElement('div'); box.id = 'player'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', b.name); document.body.appendChild(box); }
    document.body.classList.add('playing');
    if (gym().awake && navigator.wakeLock) navigator.wakeLock.request('screen').then(function (x) { awake = x; if (!run) x.release(); }).catch(function () {});
    clearInterval(timer); timer = setInterval(tick, 200); draw(); box.querySelector('button.primary').focus();
  };
  LD.actions['break-start'] = function (d) { X.start(d.id || X.next().id); };
  var left = function () { return run.paused != null ? run.paused : Math.max(0, (run.end - Date.now()) / 1000); };
  function stage(i, ready) {   /* go to a move, with or without the few seconds to get into place */
    run.i = i; run.ready = ready; run.paused = null; run.end = Date.now() + (ready ? READY : run.b.moves[i][1]) * 1000; draw();
  }
  function tick() {
    if (!run || run.done || run.paused != null) return;
    var l = left(), m = run.b.moves[run.i];
    if (l <= 0) {
      if (run.ready) { Y.kit.chime(); run.ready = false; run.end = Date.now() + m[1] * 1000; draw(); return; }
      run.did += m[1];
      if (run.i + 1 < run.b.moves.length) { Y.kit.chime(); stage(run.i + 1, true); } else finish();
      return;
    }
    var t = box.querySelector('[data-pt]'), r = box.querySelector('[data-pr]'), tot = run.ready ? READY : m[1];
    if (t) t.textContent = run.ready ? Math.ceil(l) : CH.clock && l >= 60 ? Math.floor(l / 60) + ':' + ('0' + Math.floor(l % 60)).slice(-2) : Math.ceil(l);
    if (r) r.style.strokeDashoffset = (2 * Math.PI * 44 * (1 - l / tot)).toFixed(1);
  }
  function done() { var m = run.b.moves[run.i]; return run.did + (run.ready ? 0 : Math.max(0, m[1] - left())); }
  function finish(ev) {
    var s = run.done ? 0 : Math.max(run.did, 1), b = run.b; run.done = true; run.said = s; Y.kit.chime();
    save(b.id, s, ev); draw();
  }
  function close() {
    clearInterval(timer); run = null; document.body.classList.remove('playing'); if (box) box.remove(); box = null;
    if (awake) try { awake.release(); } catch (e) {} awake = null;
    if (from && from.focus && document.contains(from)) from.focus({ preventScroll: true });
  }
  var ic = function (d) { return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>'; };
  function draw() {
    var b = run.b, ui = U();
    if (run.done) {
      var n = X.count(D.today());
      box.innerHTML = '<div class="pbox pdone"><div class="pleaf">' + ui.icon('sprout') + '</div><h2>Nice. That is ' + mins(run.said) + ' out of the chair.</h2><p class="sub">' + (n === 1 ? 'Your first break today.' : n + ' breaks today.') + '</p><div class="btnrow"><button class="btn primary" data-act="break-close">Back to it</button><button class="btn ghost" data-act="break-start" data-id="' + esc(X.next().id) + '">Another: ' + esc(X.next().name) + '</button></div></div>';
      box.querySelector('button').focus(); return;
    }
    var m = b.moves[run.i], l = Y.lift(m[0]), nx = b.moves[run.i + 1], how = C.how[Y.pic(m[0])], key = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.key;
    box.innerHTML = '<div class="pbox"><header><div><p class="eyebrow">' + esc(b.name) + '</p><p class="sub">' + (run.i + 1) + ' of ' + b.moves.length + '</p></div><button class="iconbtn" data-act="break-close" data-key="pl-x" aria-label="Stop this break">' + ic('M6 6l12 12M18 6L6 18') + '</button></header>' +
      '<div class="segs">' + b.moves.map(function (x, i) { return '<span class="seg' + (i === run.i ? ' on' : '') + '"><i style="width:' + (i < run.i ? 100 : 0) + '%"></i></span>'; }).join('') + '</div>' +
      '<div class="onepic">' + MV.svg(Y.pic(m[0]), { live: true, flip: m[2] === 'right' }) + (m[2] ? '<span class="ps">' + (m[2] === 'left' ? 'Left side' : 'Right side') + '</span>' : '') + '</div>' +
      '<div class="prow"><div class="pring' + (run.ready ? ' ready' : '') + '"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44"/><circle class="go" data-pr cx="50" cy="50" r="44" stroke-dasharray="' + (2 * Math.PI * 44).toFixed(1) + '"/></svg><b data-pt role="timer">' + Math.ceil(left()) + '</b></div>' +
      '<div><p class="pready">' + (run.ready ? 'Get ready' : run.paused != null ? 'Paused' : 'Go') + '</p><h2>' + esc(Y.name(m[0])) + '</h2><p class="sub">' + esc(l.tip || (how ? how.steps[0] : '')) + '</p></div></div>' +
      (how ? '<ol class="psteps">' + how.steps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol>' : '') +
      '<div class="pctl"><button class="btn ghost" data-act="break-go" data-v="-1" data-key="pl-b"' + (run.i ? '' : ' disabled') + '>Back</button><button class="btn primary big" data-act="break-pause" data-key="pl-p">' + (run.paused != null ? 'Carry on' : 'Pause') + '</button><button class="btn ghost" data-act="break-go" data-v="1" data-key="pl-n">' + (nx ? 'Skip' : 'Finish') + '</button></div>' +
      '<p class="pnext">' + (nx ? 'Next: ' + esc(Y.name(nx[0])) + (nx[2] ? ', ' + nx[2] + ' side' : '') : 'Last one') + '</p></div>';
    var k = key && box.querySelector('[data-key="' + key + '"]'); if (k && !k.disabled) k.focus(); else if (key) box.querySelector('[data-key="pl-p"]').focus();
    tick();
  }
  LD.actions['break-pause'] = function () { if (!run) return; Y.kit.sound(); if (run.paused != null) { run.end = Date.now() + run.paused * 1000; run.paused = null; } else run.paused = left(); draw(); };
  LD.actions['break-go'] = function (d, ev) {
    if (!run) return; var to = run.i + +d.v; run.did = done();
    if (to < 0) return; if (to >= run.b.moves.length) { if (run.did >= 20) finish(ev); else close(); return; }
    stage(to, true);
  };
  /* stopping early still counts once it has been a minute */
  LD.actions['break-close'] = function (d, ev) {
    var s = run && !run.done ? done() : 0, id = run && run.b.id; close();
    if (s >= 60) { save(id, s, ev); U().toast('Logged ' + mins(s) + '. Part of one counts.'); }
  };
  document.addEventListener('keydown', function (e) {
    if (!run || !box) return;
    if (e.key === 'Escape') { e.preventDefault(); LD.actions['break-close']({}); }
    if (e.key === 'Tab') { var f = Array.prototype.filter.call(box.querySelectorAll('button'), function (x) { return !x.disabled; }), i = f.indexOf(document.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus(); }
  });

  /* ================= the card ================= */
  X.card = function (date, isToday) {
    var ui = U(), n = X.count(date), b = X.next(), goal = 3, pips = '', t = sum(log(date).map(function (x) { return x.m || 0; })); if (!b) return '';
    for (var i = 0; i < Math.max(goal, n); i++) pips += '<i' + (i < n ? ' class="on"' : '') + '></i>';
    return '<section class="card" data-card="breaks"><header><h3>' + ui.icon('pulse') + ' Movement breaks</h3></header>' +
      '<div class="worow"><span class="pips">' + pips + '</span><span class="hg1">' + (n ? n + (n === 1 ? ' break' : ' breaks') + (t ? ', ' + mins(t) : '') : isToday ? 'A few minutes out of the chair' : 'None logged') + '</span></div>' +
      (isToday ? '<div class="bnext">' + MV.thumb(Y.pic(b.moves[0] ? b.moves[0][0] : '')) + '<div><b>' + esc(b.name) + '</b><small>' + mins(secs(b) + READY * b.moves.length) + '. ' + esc(b.blurb || '') + '</small></div>' + O.dots('breaks', b.id, b.name) + '</div>' +
        '<div class="btnrow"><button class="btn primary" data-act="break-start" data-id="' + esc(b.id) + '" data-key="br-go">' + ui.icon('play') + ' Start</button><button class="btn ghost sm" data-act="break-own" data-key="br-own">I already moved</button></div>' +
        '<div class="orstart"><span>Or</span><div class="chips">' + all().filter(function (x) { return x !== b; }).map(function (x) { return '<button class="chip" data-act="break-start" data-id="' + esc(x.id) + '">' + esc(x.name) + '</button>'; }).join('') + '</div></div>' : '') +
      (n ? '<button class="addlink" data-act="break-undo" data-date="' + date + '">Take the last one off</button>' : '') + '</section>';
  };
  LD.actions['break-own'] = function (d, ev) { save('own', 120, ev); U().toast('Counted. Any movement is movement.'); };
  LD.actions['break-undo'] = function (d) { K.change('Took one off', function () { var x = S.day(d.date), b = x.breaks; b.pop(); if (!b.length) delete x.breaks; }); U().render(); };

  /* ================= graphs ================= */
  X.charts = function () {
    var ui = U(), today = D.today(), days = D.range(today, 30), v = days.map(function (d) { return X.count(d); }), col = LD.areaById.move.color;
    if (!sum(v)) return '';
    var lab = days.map(function (d) { return D.fmt(d, { day: 'numeric', month: 'short' }); }), ax = CH.countAxis(Math.max.apply(null, v.concat([2])));
    var hours = []; for (var h = 6; h < 24; h++) hours.push(0);
    D.range(today, 84).forEach(function (d) { log(d).forEach(function (b) { var k = Math.floor(b.s / 60) % 24; if (k >= 6) hours[k - 6]++; }); });
    var hl = hours.map(function (_, i) { var k = i + 6; return (k % 12 || 12) + (k < 12 ? ' am' : ' pm'); }), hx = CH.countAxis(Math.max.apply(null, hours.concat([2])));
    return Y.kit.card('break-days', ui.chartCard(ui.icon('pulse') + ' Movement breaks', 'How many times you got up, each day.', function (w) {
      return CH.bars(w, { name: 'Breaks', values: v, labels: lab, tips: days.map(function (d) { return D.fmt(d); }), color: col, max: ax.max, tickN: ax.n, extra: days.map(function (d) { var m = sum(log(d).map(function (b) { return b.m || 0; })); return [[m ? mins(m) + ' of moving' : 'None', '']][0]; }) });
    }, { head: ['Day', 'Breaks'], rows: days.map(function (d, i) { return [D.fmt(d), String(v[i])]; }).reverse() })) +
      Y.kit.card('break-hours', ui.chartCard(ui.icon('clock') + ' When you get up', 'Movement breaks by time of day, last 12 weeks. The gaps show where a long sit usually is.', function (w) {
        return CH.bars(w, { name: 'Breaks', values: hours, labels: hl, tips: hl, color: col, max: hx.max, tickN: hx.n });
      }, { head: ['Hour', 'Breaks'], rows: hours.map(function (x, i) { return [hl[i], String(x)]; }) }));
  };

  /* ================= options ================= */
  var nudges = [['0', 'Off'], ['30', 'Every 30 minutes'], ['45', 'Every 45 minutes'], ['60', 'Every hour'], ['90', 'Every hour and a half']];
  K.EXTRA.breaks = function () {
    return K.fields(F({ label: 'Nudge me to move', type: 'select', full: true, value: String(gym().nudge || 0), opts: nudges, set: function (v) { gym().nudge = +v; still = Date.now(); }, note: 'Only while Grove is open on the screen, between 8 am and 9 pm. A gentle note and a chime.' })) +
      K.group('The breaks', all().map(function (b) { return K.link('breaks', b.id, b.name, mins(secs(b))); }).join('') + K.btns(Btn('+ Make a break', function () { K.ADD.breaks(); })));
  };
  K.ADD.breaks = function () { var id = K.newId('b'); S.state.settings.custom.breaks.push({ id: id, name: 'New break', blurb: '', icon: 'pulse', moves: [['march', 40]] }); S.save(); K.start('breaks', id); };
  var moves = function (b) { return b.moves.map(function (m) { return m.slice(); }); };
  K.KIND.breaks = function (id) {
    var b = of(id); if (!b || b.removed) return null;
    var put = function (m) { S.edit('breaks', id, { moves: m }); };
    return { title: b.name, sub: mins(secs(b) + READY * b.moves.length) + ', ' + b.moves.length + ' moves.', html:
      K.btns(Btn('Start it', function () { X.start(id); }, 'primary')) +
      K.fields(F({ label: 'Name', type: 'text', full: true, len: 40, value: b.name, set: function (v) { S.edit('breaks', id, { name: v }); } }), F({ label: 'What it is for', type: 'text', full: true, blank: true, len: 90, value: b.blurb, set: function (v) { S.edit('breaks', id, { blurb: v }); } })) +
      K.group('Moves', b.moves.map(function (m, i) { return K.link('breakmove', id + '|' + i, Y.name(m[0]), m[1] + ' seconds' + (m[2] ? ', ' + m[2] : '')); }).join('') + K.btns(Btn('+ Move', function () {
        Y.picker({ title: 'Add to ' + b.name, have: [], done: function (list) { put(moves(b).concat(list.map(function (k) { return [k, 30]; }))); U().render(); K.open(function () { return K.KIND.breaks(id); }); } });
      }))) +
      K.place(all().map(function (x) { return { id: x.id, name: x.name }; }), id, 'breaks', function (how, other) { S.setOrder('breaks', K.shuffle(K.ids(C.breaks), K.ids(all()), id, how, other)); }) +
      K.group('More', K.btns(Btn('Make a copy', function () { var n = K.newId('b'); S.state.settings.custom.breaks.push({ id: n, name: b.name + ' (copy)', blurb: b.blurb, icon: b.icon, moves: moves(b) }); S.save(); K.go('breaks', n); }), K.edited('breaks', id),
        all().length > 1 ? Btn('Delete', function () { K.change('Deleted: ' + b.name, function () { S.remove('breaks', id); }); K.pop(); }, 'danger') : '') + K.hint('Deleting keeps the ones you have done.')) };
  };
  K.KIND.breakmove = function (key) {
    var p = key.split('|'), id = p[0], i = +p[1], b = of(id), m = b && b.moves[i]; if (!m) return null;
    var ed = function (fn) { var a = moves(b); fn(a); S.edit('breaks', id, { moves: a }); b = of(id); };
    return { title: Y.name(m[0]), sub: 'A move in ' + esc(b.name) + '.', html: '<div class="onepic small">' + MV.svg(Y.pic(m[0]), { live: true, flip: m[2] === 'right' }) + '</div>' +
      K.fields(F({ label: 'Seconds', type: 'number', min: 5, max: 1800, value: m[1], set: function (v) { ed(function (a) { a[i][1] = Math.round(v); }); } }), F({ label: 'Side', type: 'select', value: m[2] || '', opts: [['', 'Both'], ['left', 'Left'], ['right', 'Right']], set: function (v) { ed(function (a) { a[i] = v ? [a[i][0], a[i][1], v] : [a[i][0], a[i][1]]; }); } })) +
      K.place(b.moves.map(function (x, n) { return { id: String(n), name: Y.name(x[0]) + (x[2] ? ', ' + x[2] : '') }; }), String(i), 'moves', function (how, other) { var keys = b.moves.map(function (_, n) { return String(n); }), o = K.shuffle(keys, keys, String(i), how, other), was = i; ed(function (a) { var c = a.slice(); o.forEach(function (k, n) { a[n] = c[+k]; }); }); i = o.indexOf(String(was)); }) +
      K.group('More', K.btns(Btn('Swap for another', function () { Y.picker({ title: 'Swap ' + Y.name(m[0]) + ' for', one: true, like: Y.lift(m[0]), have: [m[0]], done: function (list) { ed(function (a) { a[i][0] = list[0]; }); U().render(); O.close(true); K.open(function () { return K.KIND.breaks(id); }); } }); }),
        Btn('Make a copy', function () { ed(function (a) { a.splice(i + 1, 0, a[i].slice()); }); K.pop(); }), b.moves.length > 1 ? Btn('Take it out', function () { K.change('Taken out: ' + Y.name(m[0]), function () { ed(function (a) { a.splice(i, 1); }); }); K.pop(); }, 'danger') : '')) };
  };

  /* ================= the nudge ================= */
  var still = Date.now(), shown = null;   /* when the owner last moved, as far as this page knows */
  function hush() { if (shown) { shown.remove(); shown = null; } }
  function watch() {
    var every = +gym().nudge, h = new Date().getHours(), lift = Y.live();
    if (lift && !lift.edit) { still = Date.now(); hush(); }
    if (!every || run || shown || O.isOpen() || h < 8 || h >= 21 || Date.now() - still < every * 60000) return;
    var b = X.next(); if (!b) return;
    shown = document.createElement('div'); shown.id = 'nudge'; shown.setAttribute('role', 'status');
    shown.innerHTML = '<span><b>Stretch your legs?</b> ' + esc(b.name) + ', ' + mins(secs(b)) + '.</span><button class="btn sm primary" data-act="break-start" data-id="' + esc(b.id) + '">Start</button><button class="btn sm ghost" data-act="nudge-later">Later</button>';
    document.body.appendChild(shown); Y.kit.chime();
  }
  LD.actions['nudge-later'] = function () { hush(); still = Date.now() - Math.max(0, gym().nudge - 20) * 60000; };
  X.watch = watch; X.sat = function (m) { still = Date.now() - m * 60000; };   /* sat() is for testing */
  setInterval(watch, 20000);
})();
