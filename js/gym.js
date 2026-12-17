/* Grove workouts: the Workouts pages, the running workout with its two timers, the muscle picture and the lifting graphs.
   Content is in js/exercises.js, the body drawing in js/body.js. Loads after options.js and before app.js.

   Saved with the day:  day.workout = { kind: 'full' | 'min', plan, name, at (minutes after midnight), secs, note, log: [{ k: exercise, n: note, s: [set] }] }
   A set is { w: kg, r: reps, t: seconds, m: km, y: 'w' warm-up | 'd' drop | 'f' to failure }, empty parts left out.
   Sessions from before this page have day.workout.sets (one weight per exercise) or nothing at all; entries() reads all three.
   The workout in progress lives on this device only ('grove.lift'), so it survives a reload. Records, totals and muscle counts are always worked out, never stored.

   The program itself (sessions, how-to notes) is js/program.js and the pictures are js/moves.js. A session's exercise can carry a part (warm, main, end),
   ss (go straight to the next one) and a target range like '3 × 8 to 12', which is what the "go up a little" hint reads.

   How a workout flows (settings.gym.flow): a set is timed (lv.sw), ticking it starts the rest (lv.rest), the end of the rest sounds and waits for Start set (or, with the switch on, starts it).
   lv.rest.go marks a short "get ready" instead of a rest, lv.hold is the moment it was paused, due() says which set comes next. The bar at the foot drives it.

   Pages: #/gym, #/gym/exercises, #/gym/history, #/gym/x/<exercise id> */
(function () {
  'use strict';
  var C = LD.config, S = LD.store, G = LD.game, D = LD.date, CH = LD.charts, B = LD.body, O = LD.options, K = O.kit, MV = LD.moves;
  var esc = CH.esc, num = CH.num, Y = LD.gym = {}, U = function () { return LD.ui; }, gym = function () { return S.state.settings.gym; };
  var short = { day: 'numeric', month: 'short' }, F = K.F, Btn = K.B, fields = K.fields;
  var copy = function (o) { return JSON.parse(JSON.stringify(o)); };
  var r1 = function (v) { return Math.round(v * 10) / 10; };
  var color = function () { return LD.areaById.move.color; };
  var sum = function (a) { return a.reduce(function (x, y) { return x + y; }, 0); };

  /* pages with a changing last part share one entry: gym/x/plank is drawn by 'gym/x' */
  LD.pageKey = function (r) { return !LD.pages[r] && r.indexOf('gym/x/') === 0 ? 'gym/x' : r; };

  /* ================= exercises ================= */
  function planEx(k) {
    var hit = null;
    C.workouts.allPlans.forEach(function (p) { p.exercises.forEach(function (e) { if (e.k === k && (!hit || (hit.removed && !e.removed))) hit = e; }); });
    return hit;
  }
  /* any exercise by id. One typed in by hand borrows the muscles of the library exercise with the same name. */
  function lift(k) {
    if (LD.liftById[k]) return LD.liftById[k];
    var p = planEx(k), key = p && LD.exKey(p.name), same = key && C.lifts.filter(function (x) { return LD.exKey(x.name) === key; })[0];
    return { id: k, name: p ? p.name : k, eq: same ? same.eq : '', type: same ? same.type : 'w', m: same ? same.m : [], h: same ? same.h : [], tip: same ? same.tip : '', pic: same ? same.id : null, loose: true };
  }
  function name(k) { var p = planEx(k), l = LD.liftById[k]; return p ? p.name : l ? l.name : k; }
  Y.name = name;
  Y.lift = lift;
  /* what an exercise is for: its muscles, or what it loosens */
  var what = Y.what = function (l) { return l.m.length ? muscleNames(l.m) : l.area || ''; };
  var pic = Y.pic = function (k) { return lift(k).pic || k; };
  /* the muscles the owner is going easy on that this exercise loads */
  function loads(l) { return (gym().easy || []).filter(function (m) { return l.m.indexOf(m) >= 0 || l.h.indexOf(m) >= 0 || ((C.loads || {})[m] || []).indexOf(l.id) >= 0; }); }
  var loadTag = function (l) { var x = loads(l); return x.length ? ' <em class="easytag">loads ' + x.map(function (m) { return C.muscles[m].toLowerCase(); }).join(', ') + '</em>' : ''; };
  var video = function (k) { return 'https://www.youtube.com/results?search_query=' + encodeURIComponent('how to do ' + name(k).replace(/[’']/g, '') + ' exercise form'); };
  /* steps, easier and harder, and a way to see a real person do it */
  function howTo(k, open) {
    var h = C.how[pic(k)], l = lift(k); if (!h && !l.tip) return '';
    return '<details class="how"' + (open ? ' open' : '') + '><summary>How to do it</summary>' + (h ? '<ol>' + h.steps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol>' + (h.easier ? '<p><b>Easier:</b> ' + esc(h.easier) + '</p>' : '') + (h.harder ? '<p><b>Harder:</b> ' + esc(h.harder) + '</p>' : '') : '<p>' + esc(l.tip) + '</p>') +
      '<a class="vid" href="' + esc(video(k)) + '" target="_blank" rel="noopener noreferrer">' + U().icon('play') + ' Watch a real person do it (YouTube)</a></details>';
  }
  var eqName = function (l) { return C.equipment[l.eq] || ''; };
  var muscleNames = function (list) { return list.map(function (m) { return C.muscles[m]; }).join(', '); };
  var weighted = function (l) { return /dumbbell|barbell|kettlebell|machine|cable/.test(l.eq); };
  /* the fields a set has, by kind of exercise */
  function cols(l) { return l.type === 'w' ? ['w', 'r'] : l.type === 'b' ? (l.area ? ['r'] : ['w', 'r']) : l.type === 'c' ? ['m', 't'] : weighted(l) ? ['w', 't'] : ['t']; }
  var HEAD = { w: 'kg', r: 'Reps', t: 'Time', m: 'km' };
  function clock(s) { s = Math.max(0, Math.round(s)); var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + (m < 10 ? '0' : '') : '') + m + ':' + (x < 10 ? '0' : '') + x; }
  function mins(s) { var m = Math.round(s / 60); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + (m % 60 ? m % 60 + ' min' : ''); }
  function readTime(v) {   /* 90, 1:30 or 1.30 */
    var p = String(v).trim().split(/[:.]/); if (!p[0] && !p[1]) return null;
    var s = p.length > 2 ? (+p[0]) * 3600 + (+p[1]) * 60 + (+p[2]) : p.length > 1 ? (+p[0]) * 60 + (+p[1]) : +p[0];
    return s > 0 && s < 86400 ? Math.round(s) : null;
  }
  function setText(l, s) {
    if (!s) return '–';
    var kg = s.w ? r1(s.w) + ' kg' : '';
    if (l.type === 'c') return [s.m ? s.m + ' km' : '', s.t ? mins(s.t) : ''].filter(Boolean).join(', ') || 'done';
    if (s.t) return (kg ? kg + ', ' : '') + clock(s.t);
    if (l.type === 'b') return (kg ? '+' + kg + ' × ' : '') + (s.r || '?') + (kg ? '' : s.r === 1 ? ' rep' : ' reps');
    return kg ? kg + (s.r ? ' × ' + s.r : '') : s.r ? s.r + (s.r === 1 ? ' rep' : ' reps') : 'done';
  }
  /* '3 × 10 each side', '3 × 30 seconds', '3 × 1 minute' */
  function scheme(text, l) {
    var m = /(\d+)\s*[×x*]\s*(\d+)?\s*(.*)/i.exec(text || '') || [], n = Math.min(12, Math.max(1, +m[1] || 3)), v = +m[2] || null, out = { n: n, r: null, t: null, hi: null }, up = /^(?:to|-|–)\s*(\d+)/.exec(m[3] || '');
    if (/^min/i.test(m[3] || '')) out.t = v * 60; else if (/^(s\b|sec)/i.test(m[3] || '') || l.type === 't') out.t = v; else if (l.type !== 'c') out.r = v;
    if (up && +up[1] > v) out.hi = +up[1];
    return out;
  }
  var schemeText = function (l, n, v) { return n + (v ? ' × ' + (l.type === 't' ? v + ' seconds' : v) : l.type === 'c' ? ' × any distance' : ' × as many as you can'); };
  /* rename everywhere at once: in the sessions and in the library */
  function rename(k, v) {
    if (LD.liftById[k]) S.edit('lifts', k, { name: v });
    if (planEx(k)) K.plansEdit(function (ps) { ps.forEach(function (p) { p.exercises.forEach(function (e) { if (e.k === k) e.name = v; }); }); });
  }

  /* ================= reading the log ================= */
  function entries(w) {
    if (w.log) return w.log;
    var out = [];
    for (var k in (w.sets || {})) {   /* the older one-weight log: count the sets the plan asked for */
      var e = w.sets[k]; if (!e.d && !e.kg) continue;
      var l = lift(k), p = planEx(k), sc = scheme(p && p.sets, l), one = {}, s = [];
      if (e.kg) one.w = e.kg; if (sc.r) one.r = sc.r; if (sc.t) one.t = sc.t;
      for (var i = 0; i < sc.n; i++) s.push(copy(one));
      out.push({ k: k, s: s });
    }
    return out;
  }
  function title(w) {
    if (w.name) return w.name;
    if (w.kind === 'min') return C.workouts.minimum.name;
    var p = C.workouts.allPlans.filter(function (q) { return q.id === w.plan; })[0];
    return p ? p.name : 'Workout';
  }
  var working = function (s) { return s.y !== 'w'; };   /* warm-ups are kept but never counted */
  /* how close to failure a set went. s.f: 5 = failure, 4 = one rep left, 3 = two, 2 = three, 1 = four or more; absent = not said */
  var effort = function (s) { return s.f || (s.y === 'f' ? 5 : 0); };
  var LEFT = ['', '4 or more reps left', '3 reps left', '2 reps left', '1 rep left', 'To failure'], LEFTS = ['', '4+', '3', '2', '1', 'Failure'];
  var canFail = function (k, l, s) { return working(s) && !l.area && (l.type === 'w' || l.type === 'b') && C.noFail.indexOf(k) < 0; };
  var ratedOf = function (list) { return list.filter(function (s) { return working(s) && effort(s); }); };
  var meanLeft = function (list) { var a = ratedOf(list); return a.length ? sum(a.map(function (s) { return 5 - effort(s); })) / a.length : null; };
  var leftSay = function (v) { return r1(v) + (r1(v) === 1 ? ' rep' : ' reps'); };
  function leftLine(list) {   /* one short line for a few sets: Reps left: 2, 1, 0 */
    var a = list.filter(working), r = ratedOf(a), f = r.length && effort(r[0]); if (!r.length) return '';
    if (r.length === a.length && a.length > 1 && r.every(function (s) { return effort(s) === f; })) return f === 5 ? 'To failure on every set' : LEFT[f] + ' on every set';
    return a.length === 1 ? LEFT[f] : 'Reps left: ' + a.map(function (s) { var x = effort(s); return x ? x === 1 ? '4+' : 5 - x : '–'; }).join(', ');
  }
  var oneRep = function (s) { return s.w && s.r && s.r <= 12 ? (s.r === 1 ? s.w : s.w * (1 + s.r / 30)) : 0; };   /* Epley's estimate; it stops being useful past about 12 reps */
  /* the best of each measure in a list of sets */
  function best(l, list) {
    var b = { w: 0, one: 0, r: 0, t: 0, m: 0, set: null };
    list.filter(working).forEach(function (s) {
      if (s.w && (s.w > b.w || (s.w === b.w && (s.r || 0) > (b.set ? b.set.r || 0 : 0)))) { b.w = s.w; b.set = s; }
      b.one = Math.max(b.one, oneRep(s)); if (!s.w) b.r = Math.max(b.r, s.r || 0); b.t = Math.max(b.t, s.t || 0); b.m = Math.max(b.m, s.m || 0);
    });
    return b;
  }
  /* which records one set beats, given the best so far. A first time is a starting point, not a record. */
  function beats(l, s, b) {
    var out = [];
    if (!b || !working(s)) return out;
    if (s.w && b.w && s.w > b.w) out.push(['w', 'Heaviest', r1(s.w) + ' kg']);
    else if (b.one && oneRep(s) > b.one + 0.05) out.push(['one', 'Best one-rep estimate', r1(oneRep(s)) + ' kg']);
    if (!s.w && b.r && s.r > b.r) out.push(['r', 'Most reps', String(s.r)]);
    if (b.t && s.t > b.t && l.type === 't') out.push(['t', 'Longest', clock(s.t)]);
    if (b.m && s.m > b.m) out.push(['m', 'Furthest', s.m + ' km']);
    return out;
  }
  function merge(a, b) { if (!a) return copy(b); return { w: Math.max(a.w, b.w), one: Math.max(a.one, b.one), r: Math.max(a.r, b.r), t: Math.max(a.t, b.t), m: Math.max(a.m, b.m), set: b.w > a.w ? b.set : a.set }; }

  /* Every workout, oldest first, with its totals and records. Worked out once per draw. */
  var memo = null;
  function hist() {
    if (memo) return memo;
    var bests = {};
    memo = Object.keys(S.state.days).filter(function (d) { return S.state.days[d].workout; }).sort().map(function (d) {
      var w = S.state.days[d].workout, h = { d: d, w: w, name: title(w), secs: w.secs || 0, vol: 0, sets: 0, reps: 0, prs: [] };
      h.ex = entries(w).map(function (e) {
        var l = lift(e.k), good = e.s.filter(working), x = { k: e.k, l: l, s: e.s, n: good.length, note: e.n, vol: sum(good.map(function (s) { return (s.w || 0) * (s.r || 0); })), best: best(l, e.s) };
        h.vol += x.vol; h.sets += x.n; h.reps += sum(good.map(function (s) { return s.r || 0; }));
        if (bests[e.k]) ['w', 'one', 'r', 't', 'm'].forEach(function (f) {
          var v = x.best[f], was = bests[e.k][f]; if (!v || !was || v <= was + (f === 'one' ? 0.05 : 0)) return;
          if (f === 'one' && x.best.w > bests[e.k].w) return;   /* already a heaviest lift */
          if (f === 't' && l.type !== 't') return;
          h.prs.push({ k: e.k, f: f, say: { w: 'Heaviest', one: 'Best one-rep estimate', r: 'Most reps', t: 'Longest', m: 'Furthest' }[f], v: f === 't' ? clock(v) : f === 'r' ? String(v) : f === 'm' ? v + ' km' : r1(v) + ' kg' });
        });
        bests[e.k] = merge(bests[e.k], x.best);
        return x;
      });
      return h;
    });
    memo.bests = bests;
    setTimeout(function () { memo = null; }, 0);
    return memo;
  }
  Y.hist = hist;
  function lastTime(k, before) {
    var a = hist();
    for (var i = a.length - 1; i >= 0; i--) if (a[i].d < before) for (var j = 0; j < a[i].ex.length; j++) if (a[i].ex[j].k === k) return a[i].ex[j];
    return null;
  }
  /* What to compare a running workout with: everything saved so far, an earlier session today included. Filling in an old day looks only at what came before it. */
  var cut = function () { return lv.edit ? lv.date : '9999'; };
  /* the matching set last time, warm-ups with warm-ups. near: fall back on the last one when there were fewer sets */
  function prevSet(e, j, p, near) {
    if (!p || !e.s[j]) return null;
    var w = working(e.s[j]), n = e.s.slice(0, j).filter(function (s) { return working(s) === w; }).length, list = p.s.filter(function (s) { return working(s) === w; });
    return list[n] || near && list[list.length - 1] || null;
  }
  /* the last weight used, even if the latest time was logged without one */
  function lastWeight(k, before) {
    var a = hist();
    for (var i = a.length - 1; i >= 0; i--) if (a[i].d < before) for (var j = 0; j < a[i].ex.length; j++) if (a[i].ex[j].k === k) { var s = a[i].ex[j].s.filter(function (x) { return x.w && working(x); }).pop(); if (s) return s.w; }
    return 0;
  }
  /* all the sets of one time in one short line: 20 kg × 10, 10, 9 */
  function setsText(l, list) {
    var a = list.filter(working), w = a[0] && a[0].w || 0; if (!a.length) a = list;
    if (l.type === 'w' || l.type === 'b') if (a.every(function (s) { return (s.w || 0) === w && s.r; })) return (w ? (l.type === 'b' ? '+' : '') + r1(w) + ' kg × ' : '') + a.map(function (s) { return s.r; }).join(', ') + (w ? '' : ' reps');
    return a.map(function (s) { return setText(l, s); }).join(', ');
  }
  function bestBefore(k, before) { var b = null; hist().forEach(function (h) { if (h.d < before) h.ex.forEach(function (x) { if (x.k === k) b = merge(b, x.best); }); }); return b; }

  /* sets per muscle: a main muscle gets one for each working set, a helping muscle half */
  function muscles(exs) {
    var o = {};
    exs.forEach(function (x) { x.l.m.forEach(function (m) { o[m] = (o[m] || 0) + x.n; }); x.l.h.forEach(function (m) { o[m] = (o[m] || 0) + x.n / 2; }); });
    return o;
  }
  /* sets per body part. An exercise counts once for a part, however many of its muscles it uses. */
  function parts(exs) {
    return C.bodyParts.map(function (p) {
      return sum(exs.map(function (x) { return x.n * (x.l.m.some(function (m) { return p.m.indexOf(m) >= 0; }) ? 1 : x.l.h.some(function (m) { return p.m.indexOf(m) >= 0; }) ? 0.5 : 0); }));
    });
  }
  /* Once today's session is in, the next one is already up: there is always a next workout, even on the same day. */
  var loggedToday = function () { var w = S.day(D.today()).workout; return !!(w && w.log && w.kind === 'full'); };
  var upNext = function () { return G.nextPlan(loggedToday() ? D.add(D.today(), 1) : D.today()); };
  var exOf = function (list) { return list.reduce(function (a, h) { return a.concat(h.ex); }, []); };
  var since = function (n) { var from = D.add(D.today(), 1 - n); return hist().filter(function (h) { return h.d >= from && h.d <= D.today(); }); };

  /* ================= the workout in progress ================= */
  var KEY = 'grove.lift', lv = null, arm = null, ctx = null, awake = null;
  try { lv = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
  if (!lv || !lv.ex) lv = null;
  function keep() { try { if (lv) localStorage.setItem(KEY, JSON.stringify(lv)); else localStorage.removeItem(KEY); } catch (e) {} }
  Y.live = function () { return lv; };
  var elapsed = function () { return lv.edit ? lv.secs || 0 : ((lv.hold || Date.now()) - lv.t0) / 1000; };
  var liveEx = function () { return lv.ex.map(function (e) { var l = lift(e.k), d = e.s.filter(function (s) { return s.d && working(s); }); return { k: e.k, l: l, s: d, n: d.length, vol: sum(d.map(function (s) { return (s.w || 0) * (s.r || 0); })) }; }); };
  var blankSets = function (n) { var a = []; while (n-- > 0) a.push({}); return a; };
  function entryFor(k, n, v) { var l = lift(k), e = { k: k, s: blankSets(n || 3) }; if (v) e.g = l.type === 't' ? { t: v } : l.type === 'c' ? {} : { r: v }; return e; }
  function fromPlan(p) { return p.exercises.map(function (e) { var sc = scheme(e.sets, lift(e.k)), x = entryFor(e.k, sc.n, sc.r || sc.t); if (e.rest != null) x.rest = e.rest; if (e.ss) x.ss = 1; if (e.part) x.part = e.part; x.tg = String(e.sets || ''); return x; }); }
  function begin(o) {
    if (lv) { U().toast(lv.edit ? 'Finish the changes you are making first.' : 'A workout is already running.'); show(); return; }
    var n = new Date();
    lv = { t0: Date.now(), date: D.today(), at: D.hour() * 60 + n.getMinutes(), plan: o.plan || '', kind: o.kind || 'full', name: o.name || 'Workout', ex: o.ex || [] };
    for (var k in (o.more || {})) lv[k] = o.more[k];
    if (!lv.edit) lv.ex.forEach(function (e) { var v = lift(e.k).type === 't' && byK('secsBy', e.k); if (v) setSecs(e, v); });
    arm = null; keep(); if (!lv.edit) { sound(); stayAwake(); tickOn(); if (flows()) first(); }
    O.close(true); show();
  }
  function toTop() { var el = document.getElementById('live'); if (el) window.scrollTo(0, Math.max(0, el.getBoundingClientRect().top + window.pageYOffset - document.getElementById('nav').offsetHeight - 6)); }
  function show() {   /* open the workout with its heading just under the top bar */
    if (location.hash === '#/gym') { U().render(); toTop(); } else { location.hash = '#/gym'; setTimeout(toTop, 60); }
  }
  var readyRows = function (list) { return list.map(function (x) { return { k: x[0], name: name(x[0]), sets: x[1], kit: eqName(lift(x[0])).toLowerCase(), rest: x[2] }; }); };
  LD.actions['gym-start'] = function (d) {
    if (d.kind === 'ready') { var r = K.one(C.readyMade, d.id); return begin({ name: d.one ? name(r.ex[0][0]) : r.name, plan: 'ready:' + r.id, kind: 'min', ex: fromPlan({ exercises: readyRows(d.one ? r.ex.slice(0, 1) : r.ex) }) }); }
    if (d.kind === 'min') return begin({ name: C.workouts.minimum.name, plan: 'min', kind: 'min', ex: C.quickEx.map(function (x) { return entryFor(x[0], x[1], x[2]); }) });
    if (d.kind === 'empty') return begin({ name: partOfDay() + ' workout' });
    if (d.kind === 'again') { var w = S.day(d.id).workout; return begin({ name: title(w), plan: w.plan, kind: w.kind, ex: entries(w).map(function (e) { return { k: e.k, s: e.s.map(function (s) { return s.y ? { y: s.y } : {}; }) }; }) }); }
    var p = K.one(C.workouts.plans, d.id || upNext());
    if (p) begin({ name: p.name, plan: p.id, ex: fromPlan(p) });
  };
  var partOfDay = function () { var h = D.hour(); return h < 12 ? 'Morning' : h < 18 ? 'Afternoon' : 'Evening'; };
  /* change or fill in a workout that is already in the log */
  function edit(date) {
    var w = S.day(date).workout, log = w && entries(w), p = w && K.one(C.workouts.plans, w.plan);
    var ex = log && log.length ? log.map(function (e) { return { k: e.k, note: e.n, s: e.s.map(function (s) { var c = copy(s); c.d = 1; return c; }) }; }) : p ? fromPlan(p) : w && w.kind === 'min' ? C.quickEx.map(function (x) { return entryFor(x[0], x[1], x[2]); }) : [];
    begin({ name: w ? title(w) : 'Workout', plan: w ? w.plan : '', kind: w ? w.kind : 'full', ex: ex, more: { edit: date, date: date, secs: w ? w.secs || 0 : 1800, at: w ? w.at : undefined, note: w && w.note || '', fresh: !w } });
  }
  LD.actions['gym-edit'] = function (d) { edit(d.id); };

  /* sound and screen. A phone only allows sound after a tap, so it is prepared when the workout starts. */
  function sound() { if (!gym().sound) return; try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); } catch (e) {} }
  /* [pitch, when, how long, wave] */
  var SOUNDS = {
    chime: ['Chime', [[660, 0, 0.4], [880, 0.18, 0.4], [1100, 0.36, 0.5]]],
    bell: ['Bell', [[880, 0, 1.4], [1760, 0, 0.9], [2637, 0, 0.5], [880, 0.5, 1.4], [1760, 0.5, 0.9]]],
    beeps: ['Gym beeps', [[1000, 0, 0.14, 'square'], [1000, 0.22, 0.14, 'square'], [1000, 0.44, 0.14, 'square'], [1400, 0.66, 0.4, 'square']]],
    gong: ['Low gong', [[196, 0, 1.6], [294, 0, 1.2], [392, 0.02, 0.8, 'triangle']]]
  }, LOUD = { quiet: 0.1, normal: 0.3, loud: 0.8 };
  function play(list) {
    if (!gym().sound || !ctx) return;
    var v = LOUD[gym().vol] || LOUD.normal;
    try {
      list.forEach(function (n) {
        var o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + n[1];
        o.frequency.value = n[0]; o.type = n[3] || 'sine'; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v * (n[3] === 'square' ? 0.4 : 1), t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + n[2]);
        o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + n[2] + 0.05);
      });
    } catch (e) {}
  }
  function buzz(p) { if (navigator.vibrate) try { navigator.vibrate(p); } catch (e) {} }
  function chime() { buzz([180, 90, 180]); play((SOUNDS[gym().snd] || SOUNDS.chime)[1]); }
  var pip = function () { if (gym().count) play([[784, 0, 0.12]]); };                     /* three, two, one */
  var down = function () { buzz(120); play([[880, 0, 0.25], [587, 0.16, 0.4]]); };       /* a timed set is over */
  function stayAwake() {
    if (!lv || lv.edit || !gym().awake || !navigator.wakeLock || awake || document.hidden) return;
    navigator.wakeLock.request('screen').then(function (x) { awake = x; x.addEventListener('release', function () { awake = null; }); if (!lv) x.release(); }).catch(function () {});
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { stayAwake(); beat(); } });

  /* rest after a set */
  var light = function (e) { return e.part === 'warm' || !!lift(e.k).area; };   /* warm-ups and stretches: a short gap, never a long rest */
  var paired = function (e) { return !!(e.ss && gym().turns); };
  var byK = function (what, k) { var o = gym()[what]; return o && o[k] != null ? o[k] : null; };
  function setBy(what, k, v) { var o = copy(gym()[what] || {}); if (v == null) delete o[k]; else o[k] = v; gym()[what] = o; S.save(); }
  var restFor = function (e) { var p = planEx(e.k), l = lift(e.k), all = gym().restAll, own = byK('restBy', e.k); return e.mine && e.rest != null ? e.rest : own != null ? own : light(e) ? +gym().warmRest || 0 : all !== '' && all != null ? +all : e.rest != null ? e.rest : l.rest != null ? l.rest : p && p.rest != null ? p.rest : gym().rest; };
  /* the rest after set j of e, when the next set belongs to exercise number nx */
  function gapFor(e, i, j, nx) {
    var r = restFor(e), w = +gym().warmRest || 0;
    if (nx !== i ? light(lv.ex[nx]) : /one each side/.test(e.tg || '') && j % 2 === 0) return Math.min(r, w);   /* into a stretch, or only changing sides */
    return r;
  }
  /* the owner's own length for a timed set, kept for next time */
  function setSecs(e, v) { e.g = { t: v, mine: 1 }; if (e.tg) e.tg = e.tg.replace(/(×\s*)\d+(?:\s*(?:to|-|–)\s*\d+)?\s*(?:seconds|sec\b|minutes?|min\b|s\b)/i, '$1' + v + ' seconds'); }
  /* about how long a session takes with the rests as they are set now, in minutes */
  function est(rows) {
    var t = 0; rows.forEach(function (e) { var l = lift(e.k), sc = scheme(e.sets, l), own = l.type === 't' && byK('secsBy', e.k), two = /each side/.test(e.sets || '') && !/one each side/.test(e.sets || ''); t += sc.n * ((own || sc.t || 35) * (two ? sc.t ? 2 : 1.6 : 1) + (paired(e) ? +gym().gap || 0 : restFor(e))); });
    var m = t / 60; return m < 20 ? Math.max(1, Math.round(m)) : Math.round(m / 5) * 5;
  }
  var estReady = function (r) { return est(r.ex.map(function (x) { return { k: x[0], sets: x[1], rest: x[2] }; })); };
  LD.actions['gym-adj'] = function (d) {
    var e = lv && lv.ex[+d.i], now; if (!e) return; now = d.what === 'rest' ? restFor(e) : e.g && e.g.t || 30;
    adjust(+d.i, d.what, d.what === 'rest' ? now + +d.v * (now + +d.v * 5 < 30 ? 5 : 15) : now + +d.v * 5); paint();
  };
  function adjust(i, what, v) {
    var e = lv.ex[i]; v = Math.round(v);
    if (what === 'rest') { delete e.mine; setBy('restBy', e.k, Math.max(0, Math.min(900, v))); }
    else { v = Math.max(5, Math.min(3600, v)); setBy('secsBy', e.k, v); setSecs(e, v); e.s.forEach(function (s) { if (!s.d) delete s.t; }); if (lv.sw && lv.sw.i === i) lv.sw.beep = 0; }
    keep();
  }
  function adjRow(e, i) {
    if (lv.edit) return '';
    var one = function (what, label, v, unit) { return '<div><label for="adj-' + what + i + '">' + label + '</label><span><button type="button" data-act="gym-adj" data-what="' + what + '" data-i="' + i + '" data-v="-1" data-key="adj-' + what + i + 'm" aria-label="' + label + ', less">−</button><input id="adj-' + what + i + '" type="text" inputmode="decimal" autocomplete="off" data-gadj="' + what + '|' + i + '" data-key="adj-' + what + i + '" value="' + clock(v) + '"><button type="button" data-act="gym-adj" data-what="' + what + '" data-i="' + i + '" data-v="1" data-key="adj-' + what + i + 'p" aria-label="' + label + ', more">+</button></span></div>'; };
    return '<div class="adj">' + (lift(e.k).type === 't' && e.g && e.g.t ? one('secs', 'Each set', e.g.t) : '') + one('rest', 'Rest after', restFor(e)) + '</div>';
  }
  function moveOn() { var n = lv && due(); if (n && view() === 'one' && lv.cur !== n[0]) { lv.cur = n[0]; lv.hop = 1; keep(); } }   /* the rest is over: show the exercise that comes next */
  function rest(secs) { delete lv.over; lv.rest = secs > 0 ? { end: Date.now() + secs * 1000, tot: secs } : null; keep(); bar(); }
  LD.actions['gym-rest'] = function (d) {
    sound(); if (!lv || !lv.rest) return;
    unhold();
    var n = +d.v ? Math.round((lv.rest.end - Date.now()) / 1000 + +d.v) : 0;
    if (n <= 0) {   /* Start was tapped, or −15 ran it out */
      var set = lv.rest.go; rest(0);
      if (set || autos()) go(); else { moveOn(); if (+d.v) { lv.over = 1; keep(); bar(); } else first(); }
      soft(); return;
    }
    lv.rest.end = Date.now() + n * 1000; lv.rest.tot = Math.max(lv.rest.tot, n); lv.rest.beep = 0; keep(); bar();
  };

  /* ---- the flow: the set is timed, ticking it starts the rest, the end of the rest starts the next set ---- */
  var flows = function () { return !!lv && !lv.edit; };
  var autos = function () { return flows() && !!gym().flow; };   /* off by default: the next set waits for a tap, so its time is only the set */
  function unhold() { if (!lv.hold) return; var d = Date.now() - lv.hold; lv.t0 += d; if (lv.rest) lv.rest.end += d; if (lv.sw) lv.sw.t0 += d; delete lv.hold; }
  function firstOpen(i) { var s = lv.ex[i] ? lv.ex[i].s : []; for (var j = 0; j < s.length; j++) if (!s[j].d) return j; return -1; }
  /* the set that comes next: on the exercise being shown, or else the next one in order. Null when everything is ticked. */
  function due() {
    if (!lv.ex.length) return null;
    var i = view() === 'one' ? Math.max(0, Math.min(lv.ex.length - 1, lv.cur || 0)) : lv.last && lv.ex[lv.last[0]] ? nextUp(lv.last[0], lv.last[1]) : nextUp(-1, -1);
    if (firstOpen(i) < 0) i = nextUp(i, lv.ex[i].s.length - 1);
    var j = firstOpen(i); return j < 0 ? null : [i, j];
  }
  function startSet(i, j) { lv.rest = null; delete lv.over; lv.sw = { i: i, j: j, t0: Date.now() }; if (view() === 'one' && lv.cur !== i) { lv.cur = i; lv.hop = 1; } keep(); bar(); }
  function go() { var n = due(); if (n) startSet(n[0], n[1]); else { lv.rest = null; lv.sw = null; keep(); bar(); } }
  function ready() { var g = +gym().gap || 0; if (!g) return go(); lv.sw = null; delete lv.over; lv.rest = { end: Date.now() + g * 1000, tot: g, go: 1 }; keep(); bar(); }
  function first() { var n = due(); if (!n) return; if (lift(lv.ex[n[0]].k).type === 't') ready(); else go(); }   /* a hold needs a moment to get into place */
  /* how long a timed set is for, and whether one set is done on both sides */
  function aimOf(i, j) { var e = lv.ex[i], s = e && e.s[j]; return !s || lift(e.k).type !== 't' ? 0 : s.t || e.g && e.g.t || 0; }
  var bothSides = function (e) { return /each side/.test(e.tg || '') && !/one each side/.test(e.tg || ''); };
  LD.actions['gym-go-set'] = function () { if (!lv) return; sound(); unhold(); if (autos()) go(); else first(); soft(); };
  LD.actions['gym-done-set'] = function () { if (!lv || !lv.sw) return; sound(); tickSet(lv.sw.i, lv.sw.j); soft(); };
  LD.actions['gym-pause'] = function () { if (!lv) return; sound(); if (lv.hold) unhold(); else lv.hold = Date.now(); keep(); bar(); };
  LD.actions['gym-setrest'] = function (d) { if (!lv) return; sound(); unhold(); lv.sw = null; rest(+d.v); O.close(true); soft(); };
  /* redraw the workout without taking the keyboard away from someone typing a weight, and only when it is on the page */
  var pend = 0;
  function soft() { var a = document.activeElement; if (!document.getElementById('live')) return; if (a && a.dataset && a.dataset.gs) { pend = 1; return; } pend = 0; paint(); }
  /* once they leave the box, wait a moment: the tap that took them out of it must land on the button that is there */
  function settle() { var a = document.activeElement; if (!pend || a && a.dataset && a.dataset.gs) return; if (++pend > 3) soft(); }

  /* one clock for everything that counts */
  var ticker = null;
  function tickOn() { if (!ticker) ticker = setInterval(beat, 250); }
  function beat() {
    if (!lv || lv.edit) { clearInterval(ticker); ticker = null; bar(); return; }
    settle();
    if (lv.hold || lv.end) return;
    if (lv.rest) {
      var ms = lv.rest.end - Date.now(), sec = Math.ceil(ms / 1000);
      if (ms <= 0) {
        var late = ms < -4000, on = (autos() || lv.rest.go) && ms > -600000; lv.rest = null; if (!on) lv.over = 1; keep();
        if (!late) chime();
        if (on) go(); else { moveOn(); bar(); }
        if (late) U().toast('Your rest finished a while ago.' + (on ? ' The next set is running.' : ' Start when you are ready.'));
        soft();
      } else if (sec <= 3 && lv.rest.beep !== sec) { lv.rest.beep = sec; pip(); }
    }
    if (lv.sw && !lv.sw.rang) {   /* a timed set has reached its target */
      var si = lv.sw.i, sj = lv.sw.j, se = lv.ex[si], aim = aimOf(si, sj), to = aim - (Date.now() - lv.sw.t0) / 1000;
      if (aim && to <= 0) {
        down();
        if (bothSides(se) && !lv.sw.side) { lv.sw.side = 1; lv.sw.beep = 0; lv.sw.t0 = Date.now() + (+gym().gap ? 5000 : 0); keep(); bar(); soft(); }
        else if (gym().hold || se.part === 'warm' || se.part === 'end') { se.s[sj].t = aim; tickSet(si, sj); soft(); }
        else { lv.sw.rang = 1; keep(); bar(); U().toast('That is your target. Stop when you like.'); }
      } else if (aim && to <= 3 && lv.sw.beep !== Math.ceil(to)) { lv.sw.beep = Math.ceil(to); pip(); }
    }
    if (document.hidden) return;
    var t = clock(elapsed()), each = function (q, f) { Array.prototype.forEach.call(document.querySelectorAll(q), f); };
    each('[data-gel]', function (el) { el.textContent = t; });
    if (lv.rest) {
      var left = Math.max(0, (lv.rest.end - Date.now()) / 1000);
      each('[data-grest]', function (el) { el.textContent = clock(Math.ceil(left)); });
      each('[data-grbar]', function (el) { el.style.width = (left / lv.rest.tot * 100).toFixed(1) + '%'; });
    }
    if (lv.sw) {
      var say = swClock(), sx = lv.ex[lv.sw.i] && lv.ex[lv.sw.i].s[lv.sw.j];
      each('[data-gsc]', function (el) { el.textContent = say[0]; }); each('[data-gswbar]', function (el) { el.style.width = say[1] + '%'; });
      if (sx && !sx.t) each('[data-gs="' + lv.sw.i + '|' + lv.sw.j + '|t"]', function (el) { if (el !== document.activeElement) el.value = clock((Date.now() - lv.sw.t0) / 1000); });
    }
  }
  /* what the running set shows: time left for a hold with a target, time so far for everything else */
  function swClock() { var n = ((lv.hold || Date.now()) - lv.sw.t0) / 1000, aim = lv.sw.rang ? 0 : aimOf(lv.sw.i, lv.sw.j); return n < 0 ? [clock(Math.ceil(-n)), 0] : aim ? [clock(Math.ceil(Math.max(0, aim - n))), Math.min(100, n / aim * 100).toFixed(1)] : [clock(Math.floor(n)), 0]; }
  function setName(i, j) { var e = lv.ex[i]; return esc(name(e.k)) + (e.s.length < 2 ? '' : ', ' + (/one each side/.test(e.tg || '') ? j % 2 ? 'other side' : 'first side' : 'set ' + (j + 1) + ' of ' + e.s.length)); }
  /* the bar at the foot of the screen runs the workout: the set being timed, the rest, what is next, or the way back from another page */
  /* the set just ticked asks once how close to failure it was. It waits, and goes away at the next tick. */
  function asked() { var o = null; if (lv && !lv.edit && !lv.end) lv.ex.forEach(function (e, i) { e.s.forEach(function (s, j) { if (s.ask && s.d) o = [i, j, s]; }); }); return o; }
  function unask() { lv.ex.forEach(function (e) { e.s.forEach(function (s) { delete s.ask; }); }); }
  function leftBtns(i, j, s, panel) {
    return '<div class="leftrow" role="group" aria-label="How many more reps you could have done">' + [5, 4, 3, 2, 1].map(function (v) { var on = effort(s) === v; return '<button type="button" class="chip' + (on ? ' on' : '') + '" data-act="gym-left" data-i="' + i + '" data-j="' + j + '" data-v="' + v + '"' + (panel ? ' data-panel="1"' : '') + ' aria-pressed="' + on + '" aria-label="' + LEFT[v] + '"><i style="background:' + CH.levels[v - 1] + '"></i>' + LEFTS[v] + '</button>'; }).join('') + '</div>';
  }
  LD.actions['gym-left'] = function (d) {
    var s = lv && at(d).s, v = +d.v; if (!s) return;
    if (d.panel && effort(s) === v) { delete s.f; if (s.y === 'f') delete s.y; } else { s.f = v; if (s.y === 'f' && v !== 5) delete s.y; }
    delete s.ask; keep(); if (d.panel) { O.close(true); paint(); } else { bar(); soft(); }
  };
  function bar() {
    var el = document.getElementById('liftbar'), onPage = /^#\/gym$/.test(location.hash), st = !lv || lv.edit || lv.end ? '' : lv.hold ? 'hold' : lv.rest ? 'rest' : lv.sw ? 'set' : flows() && lv.ex.length ? 'idle' : '', ask = asked(), want = lv && !lv.edit && (st || !onPage || ask), h = '', was = document.activeElement, key = was && was.dataset && was.dataset.key;
    document.body.classList.toggle('haslift', !!want); document.body.classList.toggle('hasask', !!(want && ask));
    if (!want) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'liftbar'; document.body.appendChild(el); }
    var b = function (act, label, cls, more) { return '<button class="btn sm' + (cls ? ' ' + cls : '') + '" data-act="' + act + '"' + (more || '') + '>' + label + '</button>'; }, main = ' data-key="lb-main"', n, left, say;
    var tools = b('opt', U().icon('clock'), 'ic1', ' data-kind="timers" data-id="now" aria-label="Change the timers"'), open = onPage ? '' : '<a class="btn sm" href="#/gym">Open</a>';
    var top = function (x, w, hook) { return (w == null ? '' : '<div class="lbtrack"><i ' + hook + ' style="width:' + w + '%"></i></div>') + '<p class="lbtop">' + x + '</p>'; };
    if (st === 'hold') h = top('Paused') + '<div class="lbin"><b>' + (lv.sw ? swClock()[0] : clock(lv.rest ? Math.ceil((lv.rest.end - lv.hold) / 1000) : elapsed())) + '</b><span class="sp"></span>' + open + b('gym-pause', U().icon('play') + ' Carry on', 'primary', main) + '</div>';
    else if (st === 'rest') {
      left = Math.max(0, (lv.rest.end - Date.now()) / 1000); n = due();
      h = top((lv.rest.go ? 'Get ready' : 'Rest') + (n ? '. Next: <span>' + setName(n[0], n[1]) + '</span>' : ''), (left / lv.rest.tot * 100).toFixed(1), 'data-grbar') + '<div class="lbin"><b data-grest role="timer">' + clock(Math.ceil(left)) + '</b><span class="sp"></span>' +
        b('gym-rest', '−15', '', ' data-v="-15" aria-label="15 seconds less"') + b('gym-rest', '+15', '', ' data-v="15" aria-label="15 seconds more"') + tools + open + b('gym-rest', lv.rest.go || n && !autos() ? 'Start' : 'Skip', 'primary', ' data-v="0"' + main) + '</div>';
    } else if (st === 'set') {
      var away = onPage && view() === 'one' && lv.cur !== lv.sw.i && firstOpen(lv.cur) >= 0, aim = aimOf(lv.sw.i, lv.sw.j), sides = aim && bothSides(lv.ex[lv.sw.i]); say = swClock();
      h = top('<span>' + setName(lv.sw.i, lv.sw.j) + '</span>' + (sides ? lv.sw.side ? ', other side' : ', first side' : ''), aim ? say[1] : null, 'data-gswbar') + '<div class="lbin"><b data-gsc role="timer">' + say[0] + '</b><span class="sp"></span>' +
        (away ? b('gym-go-set', 'Start this one instead') : tools + b('gym-pause', U().icon('pause'), 'ic1', ' aria-label="Pause the workout"')) + open + b('gym-done-set', U().icon('check') + ' Done', 'primary', main) + '</div>';
    } else if (st === 'idle') {
      n = due();
      h = top(n ? (lv.over ? 'Rest done. ' : '') + 'Next: <span>' + setName(n[0], n[1]) + '</span>' : 'Every set is done') + '<div class="lbin">' + (n ? '<b>' + clock(aimOf(n[0], n[1])) : '<b data-gel>' + clock(elapsed())) + '</b><span class="sp"></span>' + (n ? tools : '') + open + (n ? b('gym-go-set', U().icon('play') + ' Start set', 'primary', main) : onPage ? b('gym-finish', 'Finish', 'primary', main) : '') + '</div>';
    } else if (!onPage) h = '<div class="lbin"><span class="lbl">' + esc(lv.name) + '</span><b data-gel>' + clock(elapsed()) + '</b><span class="sp"></span><a class="btn sm primary" href="#/gym">Back to it</a></div>';
    if (ask) h = '<div class="lbask"><p><span>' + setName(ask[0], ask[1]) + '.</span> Reps you had left?</p>' + leftBtns(ask[0], ask[1], ask[2]) + '</div>' + h;
    el.innerHTML = h;
    if (key === 'lb-main') { var f = el.querySelector('[data-key="lb-main"]'); if (f) f.focus({ preventScroll: true }); }
  }
  Y.after = function () { bar(); if (lv && !lv.edit) { tickOn(); stayAwake(); } };

  /* ---- sets ---- */
  var at = function (d) { return { e: lv.ex[+d.i], s: lv.ex[+d.i] && lv.ex[+d.i].s[+d.j] }; };
  /* what an empty box stands for: the set above, the same set last time, or the target */
  function ghost(e, j) {
    var l = lift(e.k), from = prevSet(e, j, lastTime(e.k, cut()), true), o = {}, up = null, i;
    for (i = j - 1; i >= 0 && !up; i--) if (e.s[i].d && working(e.s[i]) && working(e.s[j])) up = e.s[i];
    cols(l).forEach(function (c) { var v = c === 't' && e.g && e.g.mine && e.g.t || up && up[c] || from && from[c] || e.g && e.g[c] || c === 'w' && l.type === 'w' && working(e.s[j]) && lastWeight(e.k, cut()); if (v) o[c] = v; });
    return o;
  }
  function tickSet(i, j) {
    unhold();
    var e = lv.ex[i], s = e.s[j], l = lift(e.k), g = ghost(e, j), mine = lv.sw && lv.sw.i === i && lv.sw.j === j, ran = mine ? Math.round((Date.now() - lv.sw.t0) / 1000) : 0;
    if (s.d) { delete s.d; delete s.p; delete s.ask; delete s.f; if (lv.last && lv.last[0] === i && lv.last[1] === j) { lv.rest = null; bar(); } keep(); return; }
    if (mine && cols(l).indexOf('t') >= 0) { if (lv.sw.side) s.t = aimOf(i, j); else if (ran >= 3) s.t = s.t ? Math.min(s.t, ran) : ran; }   /* ticked within a moment: it was done before the clock started */
    if (!lv.edit) lv.sw = null;
    cols(l).forEach(function (c) { if (s[c] == null && g[c]) s[c] = g[c]; });
    s.d = lv.edit ? 1 : Math.max(1, Math.round(elapsed()));
    if (lv.edit) { keep(); return; }
    unask(); if (gym().fail && canFail(e.k, l, s) && e.part !== 'warm' && !effort(s)) s.ask = 1;
    var b = bestBefore(e.k, cut()), now = b && merge(b, best(l, e.s.filter(function (x) { return x.d && x !== s; }))), got = beats(l, s, now);
    if (got.length) { s.p = 1; U().toast('New record. ' + name(e.k) + ', ' + got[0][1].toLowerCase() + ': ' + got[0][2]); }
    var left = lv.ex.some(function (x) { return x.s.some(function (y) { return !y.d; }); });
    lv.last = [i, j];
    /* Stay on this exercise until its sets are done, and through the long rest after them. Only a short gap shows the next one early, to get set up. */
    var nx = !left ? i : !paired(e) && !(i && paired(lv.ex[i - 1])) && firstOpen(i) >= 0 ? i : nextUp(i, j), secs = left && gym().auto && !(paired(e) && nx !== i) ? gapFor(e, i, j, nx) : 0;
    if (view() === 'one') { var was = lv.cur; lv.cur = firstOpen(i) < 0 && secs > 30 ? i : nx; if (lv.cur !== was) lv.hop = 1; }
    if (left && !secs && autos()) ready(); else rest(secs);
    keep();
  }
  LD.actions['gym-tick'] = function (d) { sound(); tickSet(+d.i, +d.j); paint(); };
  LD.actions['gym-sw'] = function (d) {   /* the little stopwatch on a timed set */
    sound(); unhold();
    if (lv.sw && lv.sw.i === +d.i && lv.sw.j === +d.j) tickSet(+d.i, +d.j);
    else { var x = at(d); delete x.s.d; if (!(x.e.g && x.e.g.t)) delete x.s.t; startSet(+d.i, +d.j); }
    paint();
  };
  LD.actions['gym-prev'] = function (d) { var x = at(d), from = prevSet(x.e, +d.j, lastTime(x.e.k, cut()), true); if (from) cols(lift(x.e.k)).forEach(function (c) { if (from[c]) x.s[c] = from[c]; }); keep(); paint(); };
  LD.actions['gym-addset'] = function (d) { lv.ex[+d.i].s.push({}); keep(); paint(); };
  LD.actions['gym-addex'] = function () { picker({ title: 'Add exercises', have: lv.ex.map(function (e) { return e.k; }), done: function (list) { var was = lv.ex.length; list.forEach(function (k) { var p = lastTime(k, cut()); lv.ex.push(entryFor(k, p ? p.s.length : 3)); }); if (list.length) lv.cur = was; keep(); U().render(); } }); };
  function twice(key, fn) { if (arm === key) { arm = null; fn(); return; } arm = key; paint(); setTimeout(function () { if (arm === key) { arm = null; if (lv) paint(); } }, 5000); }
  LD.actions['gym-discard'] = function () { if (lv) twice('discard', function () { var e = lv.edit; end(); U().render(); U().toast(e ? 'Left as it was' : 'Workout thrown away. Nothing was logged.'); }); };
  function end() { lv = null; keep(); if (awake) try { awake.release(); } catch (e) {} bar(); }
  /* typing in a set: kept as you type, tidied when you leave the box, and nothing on the page moves */
  document.addEventListener('input', function (e) {
    var d = e.target.dataset;
    if (d.gs && lv) { var p = d.gs.split('|'), s = lv.ex[+p[0]] && lv.ex[+p[0]].s[+p[1]], v = p[2] === 't' ? readTime(e.target.value) : parseFloat(String(e.target.value).replace(',', '.')); if (!s) return; if (v > 0 && v < 100000) s[p[2]] = p[2] === 'r' ? Math.round(v) : Math.round(v * 100) / 100; else delete s[p[2]]; keep(); }
    if (d.gq !== undefined) { V.q = e.target.value; filter(); }
  });
  var earlier = LD.onChange;
  LD.onChange = function (el, d) {
    if (d.gadj) { var aj = d.gadj.split('|'), av = /^\s*0+\s*$/.test(el.value) ? 0 : readTime(el.value), ae = lv && lv.ex[+aj[1]]; if (!ae) return true; if (av != null) adjust(+aj[1], aj[0], av); el.value = clock(aj[0] === 'rest' ? restFor(ae) : ae.g.t); pend = 1; return true; }
    if (d.gs) { var p = d.gs.split('|'), s = lv && lv.ex[+p[0]] && lv.ex[+p[0]].s[+p[1]]; if (s && p[2] === 't') el.value = s.t ? clock(s.t) : ''; if (s && s.d) totals(); return true; }
    if (d.gq !== undefined) return true;
    if (d.gf) {
      if (!lv) return true;
      if (d.gf === 'mins') { var m = parseInt(el.value, 10); if (m >= 1 && m <= 600) lv.len = m * 60; else el.value = Math.round((lv.len || 60) / 60); }
      else if (d.gf === 'upd') lv.upd = el.checked;
      else if (d.gf === 'name') { lv.name = el.value.trim().slice(0, 50) || lv.name; el.value = lv.name; }
      else lv[d.gf] = el.value.trim().slice(0, 400);
      keep(); return true;
    }
    if (d.gsel) { V[d.gsel] = el.value; filter(); return true; }
    return earlier ? earlier(el, d) : false;
  };
  document.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.dataset && e.target.dataset.gs) e.target.blur(); });

  /* ---- one exercise at a time ----
     The order sets are done in: exercises joined by ss take turns, set by set. */
  var view = function () { return lv && lv.edit ? 'list' : gym().view === 'list' ? 'list' : 'one'; };
  function order() {
    var out = [], i = 0, j, k, g, most;
    while (i < lv.ex.length) {
      g = [i]; while (paired(lv.ex[i]) && i < lv.ex.length - 1) g.push(++i); i++;
      most = Math.max.apply(null, g.map(function (x) { return lv.ex[x].s.length; }));
      for (j = 0; j < most; j++) for (k = 0; k < g.length; k++) if (lv.ex[g[k]].s[j]) out.push([g[k], j]);
    }
    return out;
  }
  function nextUp(i, j) {   /* the next set still to do after this one, or the first one that was skipped */
    var o = order(), at = -1; o.forEach(function (x, n) { if (x[0] === i && x[1] === j) at = n; });
    var open = function (x) { return !lv.ex[x[0]].s[x[1]].d; }, hit = o.slice(at + 1).filter(open)[0] || o.filter(open)[0];
    return hit ? hit[0] : i;
  }
  LD.actions['gym-go'] = function (d) { lv.cur = Math.max(0, Math.min(lv.ex.length - 1, +d.i)); lv.hop = 1; keep(); paint(); };   /* looking around never stops a running set */
  LD.actions['gym-view'] = function (d) { gym().view = d.v; S.save(); if (lv && d.v === 'one') lv.cur = nextUp(-1, -1); keep(); paint(); };
  var PART = { warm: 'Warm-up', main: 'Main work', end: 'To finish' };
  var partOf = function (i) { var e = lv.ex[i], same = lv.ex.filter(function (x) { return x.part === e.part; }); return PART[e.part] && same.length < lv.ex.length ? PART[e.part] + ', ' + (same.indexOf(e) + 1) + ' of ' + same.length : 'Exercise ' + (i + 1) + ' of ' + lv.ex.length; };
  function oneView() {
    var i = Math.max(0, Math.min(lv.ex.length - 1, lv.cur || 0)), e = lv.ex[i], l = lift(e.k), p = pic(e.k), open = -1, hop = lv.hop; lv.cur = i; delete lv.hop;
    e.s.forEach(function (s, j) { if (open < 0 && !s.d) open = j; });
    var turns = lv.sw && lv.sw.i === i && aimOf(i, lv.sw.j) && bothSides(e), other = turns ? !!lv.sw.side : /one each side/.test(e.tg || '') && open % 2 === 1, t = liveTotals(), next = nextUp(i, open < 0 ? e.s.length - 1 : open), after = next !== i ? next : i < lv.ex.length - 1 ? i + 1 : -1, all = t.done >= t.n;
    if (paired(e) && open >= 0) after = i + 1;
    return '<div class="one' + (hop ? ' hop' : '') + '"><div class="segs" role="group" aria-label="Exercises in this workout">' + lv.ex.map(function (x, n) {
      var d = x.s.filter(function (s) { return s.d; }).length; return '<button class="seg' + (n === i ? ' on' : '') + (paired(x) ? ' ss' : '') + '" data-act="gym-go" data-i="' + n + '" aria-label="' + esc(name(x.k)) + ', ' + d + ' of ' + x.s.length + ' sets done"' + (n === i ? ' aria-current="step"' : '') + '><i style="width:' + Math.round(d / Math.max(1, x.s.length) * 100) + '%"></i></button>';
    }).join('') + '</div><div class="onegrid"><div class="onepic">' + (MV.has(p) ? MV.svg(p, { live: true, flip: other }) : '<div class="nopic">' + B.svg('front', { fill: function (m) { return B.ramp[l.m.indexOf(m) >= 0 ? 4 : l.h.indexOf(m) >= 0 ? 2 : 0]; } }) + B.svg('back', { fill: function (m) { return B.ramp[l.m.indexOf(m) >= 0 ? 4 : l.h.indexOf(m) >= 0 ? 2 : 0]; } }) + '</div>') + '<span class="pt">' + partOf(i) + '</span>' + (turns || /one each side/.test(e.tg || '') && open >= 0 ? '<span class="ps">' + (other ? 'Other side' : 'First side') + '</span>' : '') + '</div>' +
      '<div class="oneside">' + exCard(e, i, true) + '</div></div>' +
      (all ? '<div class="btnrow onedone"><button class="btn primary big" data-act="gym-finish">All done. Finish the workout</button></div>' : '') +
      '<div class="onenav"><button class="btn ghost" data-act="gym-go" data-i="' + (i - 1) + '"' + (i ? '' : ' disabled') + ' aria-label="Previous exercise">‹</button>' +
      (after >= 0 && !all ? '<button class="upnext" data-act="gym-go" data-i="' + after + '">' + MV.thumb(pic(lv.ex[after].k)) + '<span><small>' + (paired(e) && after === i + 1 ? 'Then straight to' : 'Up next') + '</small><b>' + esc(name(lv.ex[after].k)) + '</b></span></button>' : '<span class="sp"></span>') +
      '<button class="btn ghost" data-act="gym-go" data-i="' + (i + 1) + '"' + (i < lv.ex.length - 1 ? '' : ' disabled') + ' aria-label="Next exercise">›</button></div></div>';
  }
  /* Every working set reached the top of the range last time? Then it is time for a little more. */
  function goUp(e, l, prev) {
    if (!prev || !e.tg) return '';
    var sc = scheme(e.tg, l), top = sc.hi || sc.r, w = prev.s.filter(working); if (!top || l.type === 't' || l.area || w.length < sc.n) return '';
    var all = function (fn) { return w.every(fn); }, fail = all(function (s) { return effort(s) === 5; });
    if (!all(function (s) { return (s.r || 0) >= top; })) return fail ? 'Every set went to failure last time. Stopping one or two reps short works well too.' :
      w[0].w && all(function (s) { var f = effort(s); return f && f <= 2 && (s.r || 0) >= (sc.r || 0); }) ? 'You had 3 or more reps left on every set last time. Try a little heavier today.' : '';
    if (fail) return 'You hit ' + top + ' on every set last time, all to failure. The same again today is plenty.';
    return l.type === 'w' && w[0].w ? 'You hit ' + top + ' on every set last time. Try a little heavier today.' : 'You hit ' + top + ' on every set last time. Try the harder version, or add a little weight.';
  }

  /* ---- drawing it ---- */
  var TYPE = { w: 'W', d: 'D', f: 'F' }, TYPES = [['', 'Normal set'], ['w', 'Warm-up (not counted)'], ['d', 'Drop set'], ['f', 'To failure']];
  function liveTotals() { var x = liveEx(), n = sum(lv.ex.map(function (e) { return e.s.length; })), done = sum(lv.ex.map(function (e) { return e.s.filter(function (s) { return s.d; }).length; })); return { vol: sum(x.map(function (e) { return e.vol; })), done: done, n: n }; }
  function totals() { var t = liveTotals(); Array.prototype.forEach.call(document.querySelectorAll('[data-gvol]'), function (el) { el.textContent = num(t.vol); }); }
  /* last time in full, and the times before it one tap away */
  function pastLine(e, l, prev) {
    if (l.area) return '';
    if (!prev) return l.type === 'w' ? '<p class="lastt">First time. Put in your weight and reps, and they will be here next time.</p>' : '<p class="lastt">First time.</p>';
    var all = series(e.k).filter(function (p) { return p.d < cut() && p.x.s.length; }).reverse(), say = function (p) { return '<b>' + esc(setsText(l, p.x.s)) + '</b>'; }, day = function (p) { return p.d === D.today() ? 'earlier today' : D.fmt(p.d, short); };
    if (!all.length) return '';
    return '<p class="lastt">Last time, ' + day(all[0]) + ': ' + say(all[0]) + (leftLine(all[0].x.s) ? '<small>' + leftLine(all[0].x.s) + '</small>' : '') + (all[0].x.note ? '<small>' + esc(all[0].x.note) + '</small>' : '') + '</p>' +
      (all.length > 1 ? '<details class="how past"><summary>Times before that</summary><ul>' + all.slice(1, 8).map(function (p) { return '<li><span>' + day(p) + '</span> <span class="pw">' + say(p) + (leftLine(p.x.s) ? '<small>' + leftLine(p.x.s) + '</small>' : '') + '</span></li>'; }).join('') + '</ul>' + (all.length > 8 ? '<a href="#/gym/x/' + esc(e.k) + '">All ' + all.length + ' times, with graphs</a>' : '') + '</details>' : '');
  }
  function exCard(e, i, big) {
    var l = lift(e.k), c = cols(l), prev = lastTime(e.k, cut()), n = 0, run = lv.sw && lv.sw.i === i, timed = l.type === 't', nm = name(e.k), all = e.s.length && e.s.every(function (s) { return s.d; });
    var sides = /one each side/.test(e.tg || ''), up = goUp(e, l, prev);
    return '<div class="lex' + (all ? ' complete' : '') + (paired(e) ? ' ss' : '') + '"><header>' + (big === true ? '' : '<a class="lpic" href="#/gym/x/' + esc(e.k) + '" tabindex="-1">' + MV.thumb(pic(e.k)) + '</a>') + '<a href="#/gym/x/' + esc(e.k) + '">' + esc(nm) + '</a>' + O.dots('liveex', i, nm, true) + '</header>' + (e.tg ? '<p class="ltg">' + esc(e.tg) + (big === true && l.tip ? ' <span>' + esc(l.tip) + '</span>' : '') + '</p>' : '') +
      '<p class="sub">' + [what(l), paired(e) ? 'No rest before the next one' : ''].filter(Boolean).join(' · ') + '</p>' + pastLine(e, l, prev) + (up ? '<p class="goup">' + U().icon('peak') + ' ' + up + '</p>' : '') + (e.note ? '<p class="lnote">' + esc(e.note) + '</p>' : '') +
      '<div class="sets c' + c.length + (timed ? ' timed' : '') + '"><div class="srow head"><span>Set</span><span>Last time</span>' + c.map(function (x) { return '<span>' + (x === 'w' && l.type === 'b' ? '+kg' : HEAD[x]) + '</span>'; }).join('') + (timed ? '<span></span>' : '') + '<span>Done</span></div>' +
      e.s.map(function (s, j) {
        var g = ghost(e, j), p = prevSet(e, j, prev), lab = TYPE[s.y] || (sides ? ++n % 2 ? 'L' : 'R' : ++n), id = i + '|' + j, go = run && lv.sw.j === j;
        return '<div class="srow' + (s.d ? ' done' : '') + (go ? ' now' : '') + (s.y === 'w' ? ' warm' : '') + '"><button class="sno" data-act="opt" data-kind="liveset" data-id="' + id + '" aria-label="Set ' + (j + 1) + ' options">' + lab + '</button>' +
          (p ? '<button class="sprev" data-act="gym-prev" data-i="' + i + '" data-j="' + j + '" aria-label="Use last time: ' + esc(setText(l, p)) + '">' + esc(setText(l, p)) + '</button>' : '<span class="sprev">–</span>') +
          c.map(function (x) {
            var v = s[x], gh = g[x], t = x === 't';
            return '<input ' + 'type="text" inputmode="' + (x === 'r' ? 'numeric' : 'decimal') + '"' + ' data-gs="' + id + '|' + x + '" data-key="gs-' + id + x + '" value="' + (v ? t ? clock(v) : v : '') + '" placeholder="' + (gh ? t ? clock(gh) : gh : t ? '0:00' : x === 'w' && l.type === 'b' ? '0' : '–') + '" aria-label="' + esc(nm) + ', set ' + (j + 1) + ', ' + { w: 'kilograms', r: 'reps', t: 'time', m: 'kilometres' }[x] + '" autocomplete="off">';
          }).join('') + (timed ? '<button class="ssw' + (go ? ' on' : '') + '" data-act="gym-sw" data-i="' + i + '" data-j="' + j + '" data-key="sw-' + id + '" aria-label="' + (go ? 'Stop the stopwatch' : 'Start the stopwatch') + '">' + U().icon(go ? 'stop' : 'play') + '</button>' : '') +
          '<button class="stick" role="checkbox" aria-checked="' + !!s.d + '" data-act="gym-tick" data-i="' + i + '" data-j="' + j + '" data-key="gt-' + id + '" aria-label="Set ' + (j + 1) + ' done">' + (s.p ? U().icon('star') : U().icon('check')) + '</button>' +
          (s.d && canFail(e.k, l, s) && (effort(s) || gym().fail && e.part !== 'warm') ? '<button class="sleft" data-act="opt" data-kind="liveset" data-id="' + id + '">' + (effort(s) ? '<i style="background:' + CH.levels[effort(s) - 1] + '"></i>' + LEFT[effort(s)] : '+ Reps left') + '</button>' : '') + '</div>';
      }).join('') + '</div>' + adjRow(e, i) + '<button class="addlink" data-act="gym-addset" data-i="' + i + '">+ Add a set</button>' + howTo(e.k, false) + '</div>';
  }
  function livePanel() {
    var t = liveTotals(), ui = U();
    if (lv.end) return review();
    return '<section class="live" id="live"><div class="livehead"><div class="lt1"><h2>' + esc(lv.name) + '</h2><p class="sub">' + (lv.edit ? 'Filling in ' + D.fmt(lv.edit) + '. Tick the sets you did.' : autos() ? 'Tick a set to end it. The rest and the next set start by themselves.' : 'Tick a set to end it and rest. Tap Start when you are ready for the next one.') + '</p></div>' +
      '<div class="lstats">' + (lv.edit ? '' : '<div><b data-gel role="timer">' + clock(elapsed()) + '</b><span>Time</span></div>') + '<div><b><span data-gvol>' + num(t.vol) + '</span> <small>kg</small></b><span>Lifted</span></div><div><b>' + t.done + '<small>/' + t.n + '</small></b><span>Sets</span></div>' +
      '<button class="btn primary" data-act="gym-finish" data-key="g-fin">' + (lv.edit ? 'Next' : 'Finish') + '</button></div></div>' +
      (lv.edit || lv.ex.length < 2 ? '' : '<div class="chips lview">' + [['one', 'One at a time'], ['list', 'Whole list']].map(function (x) { return '<button class="chip' + (view() === x[0] ? ' on' : '') + '" data-act="gym-view" data-v="' + x[0] + '" aria-pressed="' + (view() === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>') +
      (lv.ex.length ? view() === 'one' ? oneView() : '<div class="lexs">' + lv.ex.map(function (e, i) { return (e.part && (!i || lv.ex[i - 1].part !== e.part) && PART[e.part] ? '<p class="grp lpart">' + PART[e.part] + '</p>' : '') + exCard(e, i); }).join('') + '</div>' : '<p class="empty">Nothing here yet. Add your first exercise.</p>') +
      '<div class="btnrow lfoot"><button class="btn" data-act="gym-addex">' + ui.icon('gym') + ' Add exercise</button>' + (lv.edit || lv.rest ? '' : '<button class="btn ghost" data-act="gym-restnow">Start a rest</button>') + '<button class="btn ghost" data-act="gym-discard" data-key="g-dis">' + (arm === 'discard' ? 'Tap again to ' + (lv.edit ? 'leave it as it was' : 'throw it away') : lv.edit ? 'Cancel' : 'Discard') + '</button></div></section>';
  }
  LD.actions['gym-restnow'] = function () { sound(); unhold(); lv.sw = null; rest(gym().rest || 90); paint(); };
  /* redraw just the workout, so ticking a set never redraws the charts below */
  function paint() {
    var el = document.getElementById('live'); if (!el) { U().render(); return; }
    var a = document.activeElement, key = a && a.dataset && a.dataset.key;
    var how = lv.hop ? [] : Array.prototype.filter.call(el.querySelectorAll('.oneside .how'), function (x) { return x.open; }).map(function (x) { return x.className; });   /* keep open what was being read */
    var hop = lv.hop && view() === 'one' && el.getBoundingClientRect().top < 0;   /* moved on to another exercise while scrolled past its picture */
    el.outerHTML = livePanel(); if (hop) toTop();
    Array.prototype.forEach.call(document.querySelectorAll('#live .oneside .how'), function (x) { if (how.indexOf(x.className) >= 0) x.open = true; });
    bar();
    var b = key && document.querySelector('#live [data-key="' + key + '"]'); if (b) b.focus({ preventScroll: true });
    if (V.range === 'now') { var m = document.querySelector('[data-card="body"] .bodywrap'); if (m) m.outerHTML = bodyWrap(); }
  }
  Y.paint = paint;

  /* ---- finishing ---- */
  LD.actions['gym-finish'] = function () {
    var last = Math.max.apply(null, [0].concat(lv.ex.map(function (e) { return Math.max.apply(null, [0].concat(e.s.map(function (s) { return s.d || 0; }))); }))), el = elapsed();
    unhold(); lv.rest = null; lv.sw = null; lv.forgot = !lv.edit && last > 0 && el - last > 1200;   /* finished long after the last set: it was probably left running */
    lv.len = lv.edit ? lv.secs || 1800 : Math.max(60, Math.round(lv.forgot ? last + 60 : el)); lv.end = 1; lv.upd = false; keep(); bar(); paint(); window.scrollTo(0, 0);
  };
  LD.actions['gym-back'] = function () { delete lv.end; keep(); paint(); };
  LD.actions['gym-tickall'] = function () { lv.ex.forEach(function (e) { e.s.forEach(function (s, j) { if (!s.d) { var g = ghost(e, j); cols(lift(e.k)).forEach(function (c) { if (s[c] == null && g[c]) s[c] = g[c]; }); s.d = 1; } }); }); keep(); paint(); };
  function doneLog() {
    return lv.ex.map(function (e) {
      var x = { k: e.k, s: e.s.filter(function (s) { return s.d; }).map(function (s) { var c = {}; ['w', 'r', 't', 'm', 'y', 'f'].forEach(function (f) { if (s[f]) c[f] = s[f]; }); return c; }) };
      if (e.note) x.n = e.note; return x;
    }).filter(function (x) { return x.s.length; });
  }
  /* does the session differ from the saved plan it came from? */
  function changed() {
    var p = K.one(C.workouts.plans, lv.plan); if (!p) return false;
    var a = p.exercises.map(function (e) { return e.k + scheme(e.sets, lift(e.k)).n; }).join(), b = lv.ex.map(function (e) { return e.k + e.s.filter(working).length; }).join();
    return a !== b;
  }
  function review() {
    var x = liveEx().filter(function (e) { return e.n; }), t = liveTotals(), log = doneLog(), p = K.one(C.workouts.plans, lv.plan), had = S.day(lv.date).workout, prs = sum(lv.ex.map(function (e) { return e.s.filter(function (s) { return s.p && s.d; }).length; }));
    var miss = t.n - t.done, mus = muscles(x), xp = had && !lv.edit ? 0 : had ? 0 : S.xp(lv.kind === 'min' ? 'workoutMin' : 'workoutFull');
    return '<section class="live rev" id="live"><div class="livehead"><div class="lt1"><h2>' + (log.length ? lv.edit ? 'Check and save' : 'Good work' : 'Nothing is ticked yet') + '</h2><p class="sub">' +
      (log.length ? miss ? miss + (miss === 1 ? ' set was' : ' sets were') + ' not ticked, so ' + (miss === 1 ? 'it is' : 'they are') + ' left out.' : 'Every set ticked.' : 'Go back and tick a set, or tick them all here.') + '</p></div></div>' +
      '<div class="revgrid"><div><div class="tiles in">' + U().tile('Lifted', num(t.vol) + ' <small>kg</small>') + U().tile('Sets', String(sum(x.map(function (e) { return e.n; })))) + U().tile('Records', String(prs)) + '</div>' +
      '<div class="fields"><div class="fld full"><label for="gf-name">Name</label><input id="gf-name" type="text" maxlength="50" data-gf="name" value="' + esc(lv.name) + '"></div>' +
      '<div class="fld"><label for="gf-mins">Minutes</label><input id="gf-mins" type="number" inputmode="numeric" min="1" max="600" data-gf="mins" value="' + Math.round(lv.len / 60) + '">' + (lv.forgot ? '<small>Looks like it was left running, so this stops at your last set. Change it if that is wrong.</small>' : '') + '</div>' +
      '<div class="fld full"><label for="gf-note">Note (optional)</label><textarea id="gf-note" rows="2" data-gf="note">' + esc(lv.note || '') + '</textarea></div></div>' +
      (!lv.edit && log.length && (p ? changed() : !lv.plan || lv.plan.indexOf('ready:') === 0) ? '<label class="sw"><span class="nm">' + (p ? 'Save these changes to ' + esc(p.name) : 'Keep this as one of my workouts') + '<small>' + (p ? 'Next time starts with the same exercises and number of sets.' : 'It joins your list, ready to start again.') + '</small></span><input type="checkbox" data-gf="upd"' + (lv.upd ? ' checked' : '') + '></label>' : '') +
      '</div><div class="revbody">' + B.svg('front', { fill: function (m) { return B.ramp[lvl(mus[m] || 0, 'now')]; } }) + B.svg('back', { fill: function (m) { return B.ramp[lvl(mus[m] || 0, 'now')]; } }) + '</div></div>' +
      '<div class="btnrow lfoot">' + (log.length ? '<button class="btn primary" data-act="gym-save" data-key="g-save">Save workout' + (xp ? ' · +' + xp + ' XP' : '') + '</button>' : '') + (miss ? '<button class="btn" data-act="gym-tickall">' + (log.length ? 'Tick the rest too' : 'Tick them all') + '</button>' : '') + '<button class="btn ghost" data-act="gym-back">' + (lv.edit ? 'Back' : 'Keep going') + '</button></div></section>';
  }
  LD.actions['gym-save'] = function (d, ev) {
    var log = doneLog(), me = lv, p = K.one(C.workouts.plans, me.plan); if (!log.length) return;
    U().act(function () {
      var day = S.day(me.date, true), had = day.workout, w = { kind: me.kind, plan: me.plan || 'own', name: me.name, secs: me.len, log: log };
      if (me.at != null) w.at = me.at; if (me.note) w.note = me.note;
      if (had && !me.edit) {   /* a second session on one day joins the first */
        var old = entries(had), by = {};
        old = copy(old); old.forEach(function (e) { by[e.k] = e; });
        log.forEach(function (e) { if (by[e.k]) by[e.k].s = by[e.k].s.concat(e.s); else old.push(e); });
        w.log = old; w.secs = (had.secs || 0) + me.len; var turn = p && p.turn !== false && me.kind === 'full';   /* a program session counts as done whatever it joined, so the program moves on */
        if (had.log) { if (!turn) { w.name = title(had); w.plan = had.plan; } if (had.at != null) w.at = had.at; } if (had.kind === 'full') w.kind = 'full'; if (had.note) w.note = had.note + (me.note ? '\n' + me.note : '');
      }
      day.workout = w;
      if (me.upd && p) K.plansEdit(function (ps) {
        var q = K.one(ps, p.id), was = {}; q.exercises.forEach(function (e) { was[e.k] = e; e.removed = true; });
        var rest0 = q.exercises.filter(function (e) { return !me.ex.some(function (x) { return x.k === e.k; }); });
        q.exercises = me.ex.map(function (x) { return planRow(x, was[x.k]); }).concat(rest0);
      });
      else if (me.upd) K.plansEdit(function (ps) { ps.push({ id: K.newId('p'), name: me.name, turn: false, exercises: me.ex.map(function (x) { return planRow(x); }) }); });
      S.save(); memo = null; end();
    }, ev);
    window.scrollTo(0, 0);
    U().toast(me.edit ? 'Saved' : 'Workout saved: ' + mins(me.len) + ', ' + sum(log.map(function (e) { return e.s.length; })) + ' sets');
  };
  function planRow(x, was) {
    var l = lift(x.k), n = x.s.filter(working).length || 1, o = was ? copy(was) : { k: x.k, name: name(x.k), kit: eqName(l).toLowerCase() }, f = x.s.filter(working)[0] || {};
    delete o.removed; if (!was || scheme(was.sets, l).n !== n) o.sets = was ? String(was.sets).replace(/^\s*\d+/, n) : schemeText(l, n, l.type === 't' ? f.t : f.r); if (x.rest != null) o.rest = x.rest; if (x.ss) o.ss = 1; else delete o.ss; if (x.part) o.part = x.part;
    return o;
  }

  /* ---- panels for the running workout ---- */
  function redo(fn) { return function (v) { fn(v); keep(); }; }
  K.KIND.liveset = function (id) {
    if (!lv) return null; var p = id.split('|'), e = lv.ex[+p[0]], s = e && e.s[+p[1]]; if (!s) return null;
    return { title: 'Set ' + (+p[1] + 1) + ', ' + name(e.k), html: fields(F({ label: 'Kind of set', type: 'select', full: true, value: s.y || '', opts: TYPES.filter(function (t) { return t[0] !== 'f' || s.y === 'f'; }), set: redo(function (v) { if (v) s.y = v; else delete s.y; }) })) +
      (canFail(e.k, lift(e.k), s) ? K.group('How many more reps could you have done?', leftBtns(+p[0], +p[1], s, true)) : '') +
      K.btns(Btn('Copy this set', function () { var c = copy(s); delete c.d; delete c.p; delete c.f; delete c.ask; e.s.splice(+p[1] + 1, 0, c); if (lv.sw && lv.sw.i === +p[0] && lv.sw.j > +p[1]) lv.sw.j++; keep(); O.close(true); paint(); }), Btn('Remove this set', function () { e.s.splice(+p[1], 1); lv.sw = null; keep(); O.close(true); paint(); }, 'danger')) };
  };
  var restOpts = [['', 'Usual'], ['0', 'No rest timer'], ['30', '30 seconds'], ['45', '45 seconds'], ['60', '1 minute'], ['75', '1:15'], ['90', '1:30'], ['120', '2 minutes'], ['150', '2:30'], ['180', '3 minutes'], ['240', '4 minutes'], ['300', '5 minutes']];
  var pickOne = function (key, label, opts, full) { var v = gym()[key]; return '<div class="fld' + (full ? ' full' : '') + '"><label for="gs-' + key + '">' + label + '</label><select id="gs-' + key + '" data-gset="' + key + '" data-key="gset-' + key + '">' + opts.map(function (o) { return '<option value="' + o[0] + '"' + (String(o[0]) === String(v == null ? '' : v) ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div>'; };
  var switchOne = function (key, label, note) { var g = gym(); return '<label class="sw"><span class="nm">' + label + (note ? '<small>' + note + '</small>' : '') + '</span><input type="checkbox" data-gset="' + key + '"' + ((key === 'one' ? g.view !== 'list' : g[key]) ? ' checked' : '') + ' data-key="gset-' + key + '"></label>'; };
  /* the timer settings, shared by the Timers panel and the Settings page */
  function timerFields() {
    return fields(pickOne('restAll', 'Rest between sets', [['', 'As each exercise says']].concat(restOpts.slice(1)), true), pickOne('warmRest', 'After warm-ups and stretches', [[0, 'None'], [10, '10 seconds'], [15, '15 seconds'], [20, '20 seconds'], [30, '30 seconds'], [45, '45 seconds']], true), pickOne('gap', 'Time to get set up', [[0, 'None'], [5, '5 seconds'], [10, '10 seconds'], [15, '15 seconds'], [20, '20 seconds'], [30, '30 seconds']], true)) +
      K.hint('Getting set up is a short countdown before a timed hold, so you can put the phone down.') +
      (Object.keys(gym().restBy || {}).length ? '<div class="btnrow"><button type="button" class="btn sm" data-act="gym-samerest">Use these rests for every exercise again</button></div>' : '') +
      switchOne('turns', 'Take turns between paired exercises', 'Two exercises back to back, then one rest. Shorter workouts. Off finishes all the sets of one first.') + switchOne('auto', 'Start the rest when I tick a set') + switchOne('flow', 'Start the next set by itself', 'Off waits for you to tap Start, so only the set is timed.') + switchOne('hold', 'End timed sets at their target', 'Off lets you hold for longer.') +
      switchOne('fail', 'Ask how many reps I had left', 'One tap after a set, for the close-to-failure graphs. You can always ignore it.') +
      '<p class="grp">Sound</p>' + switchOne('sound', 'Play a sound when a timer ends', 'A phone stays quiet while it is locked or on silent.') + switchOne('count', 'Beep for the last three seconds') +
      fields(pickOne('snd', 'Sound', Object.keys(SOUNDS).map(function (k) { return [k, SOUNDS[k][0]]; })), pickOne('vol', 'How loud', [['quiet', 'Quiet'], ['normal', 'Normal'], ['loud', 'Loud']])) + '<div class="btnrow"><button type="button" class="btn sm" data-act="gym-hear">' + U().icon('play') + ' Hear it</button></div>';
  }
  LD.actions['gym-samerest'] = function () { gym().restBy = {}; S.save(); U().toast('Every exercise follows these rests again.'); U().render(); if (document.querySelector('.sheet')) K.draw(); };
  /* this exercise's own rest, kept for next time */
  function restPick(e, label) {
    var v = byK('restBy', e.k), o = [['', 'Same as the others']].concat(restOpts.slice(1)); if (v != null && !o.some(function (x) { return x[0] === String(v); })) o.push([String(v), clock(v)]);
    return F({ label: label, type: 'select', full: true, value: v == null ? '' : String(v), opts: o, set: redo(function (x) { delete e.mine; setBy('restBy', e.k, x === '' ? null : +x); }) });
  }
  LD.actions['gym-hear'] = function () { sound(); if (!gym().sound) U().toast('The sound is switched off.'); chime(); };
  K.KIND.timers = function () {
    var e = lv && !lv.edit && lv.ex[lv.cur || 0];
    return { title: 'Timers', sub: 'Changes count straight away.', html:
      (lv && lv.rest ? K.group('Make this rest', '<div class="chips wrap">' + [30, 45, 60, 90, 120, 180].map(function (v) { return '<button type="button" class="chip" data-act="gym-setrest" data-v="' + v + '">' + clock(v) + '</button>'; }).join('') + '</div>') : '') +
      (e ? fields(restPick(e, 'Rest after ' + name(e.k))) : '') + timerFields() };
  };
  K.KIND.liveex = function (id) {
    if (!lv) return null; var i = +id, e = lv.ex[i], l = e && lift(e.k); if (!e) return null;
    var move = function (how, other) { var a = lv.ex.map(function (_, k) { return String(k); }), o = K.shuffle(a, a, String(i), how, other); lv.ex = o.map(function (k) { return lv.ex[+k]; }); lv.sw = null; i = lv.ex.indexOf(e); keep(); };
    return { title: name(e.k), sub: 'In this workout. ' + (l.tip ? esc(l.tip) : ''), html:
      K.btns(Btn('Swap for another', function () { picker({ title: 'Swap ' + name(e.k) + ' for', one: true, like: l, have: lv.ex.map(function (x) { return x.k; }), done: function (list) { var left = e.s.filter(function (s) { return s.d; }); if (left.length) { lv.ex.splice(i + 1, 0, entryFor(list[0], Math.max(1, e.s.length - left.length))); e.s = left; } else { var ne = entryFor(list[0], e.s.length), nl = lift(list[0]); if (e.g && nl.type === l.type) { ne.g = e.g; ne.tg = e.tg; } ['part', 'ss', 'rest'].forEach(function (x) { if (e[x] != null) ne[x] = e[x]; }); lv.ex[i] = ne; } lv.sw = null; keep(); O.close(true); U().render(); } }); }),
        Btn('Add a warm-up set', function () { e.s.unshift({ y: 'w' }); if (lv.sw && lv.sw.i === i) lv.sw.j++; keep(); O.close(true); paint(); }), Btn('Tick every set', function () { e.s.forEach(function (s, j) { if (!s.d) tickSet(i, j); }); unask(); lv.sw = null; rest(0); O.close(true); paint(); })) +
      fields(F({ label: 'Note', type: 'text', full: true, blank: true, len: 140, value: e.note, hold: 'Seat height, grip, how it felt', set: redo(function (v) { if (v) e.note = v; else delete e.note; }) }),
        restPick(e, 'Rest after a set')) +
      (gym().turns && i < lv.ex.length - 1 ? F({ label: 'Take turns with the next one', type: 'switch', value: !!e.ss, set: redo(function (v) { if (v) e.ss = 1; else delete e.ss; }), note: 'Go straight to the next exercise, with no rest in between.' }) : '') +
      K.place(lv.ex.map(function (x, k) { return { id: String(k), name: name(x.k) }; }), String(i), 'exercises', move) +
      K.group('More', K.btns(Btn('Everything about this exercise', function () { O.close(true); location.hash = '#/gym/x/' + e.k; }), Btn('Take it out', function () { lv.ex.splice(i, 1); lv.sw = null; keep(); O.close(true); U().render(); }, 'danger'))) };
  };

  /* ================= choosing exercises ================= */
  var V = { q: '', mus: '', eq: '', range: '7', m: null };
  var haveIt = function (l) { return !l.eq || gym().have.indexOf(l.eq) >= 0; };
  function library() { return C.lifts.filter(function (x) { return !x.removed; }).sort(function (a, b) { return a.name < b.name ? -1 : 1; }); }
  function finder(id) {
    return '<div class="finder"><input type="search" id="' + id + '" data-gq data-key="' + id + '" placeholder="Search exercises" aria-label="Search exercises" value="' + esc(V.q) + '" autocomplete="off">' +
      '<select data-gsel="mus" aria-label="Muscle"><option value="">Any muscle</option>' + Object.keys(C.muscles).map(function (m) { return '<option value="' + m + '"' + (V.mus === m ? ' selected' : '') + '>' + C.muscles[m] + '</option>'; }).join('') + '</select>' +
      '<select data-gsel="eq" aria-label="Equipment"><option value="">Any equipment</option><option value="mine"' + (V.eq === 'mine' ? ' selected' : '') + '>What I have</option>' + Object.keys(C.equipment).map(function (m) { return '<option value="' + m + '"' + (V.eq === m ? ' selected' : '') + '>' + C.equipment[m] + '</option>'; }).join('') + '</select></div>';
  }
  function fits(l) {
    var words = V.q.toLowerCase().split(/\s+/).filter(Boolean), text = (l.name + ' ' + muscleNames(l.m) + ' ' + (l.area || '') + ' ' + eqName(l)).toLowerCase().replace(/[-’']/g, ' ');
    return words.every(function (w) { return text.indexOf(w.replace(/[-’']/g, ' ')) >= 0; }) && (!V.mus || l.m.indexOf(V.mus) >= 0 || l.h.indexOf(V.mus) >= 0) && (!V.eq || (V.eq === 'mine' ? haveIt(l) : l.eq === V.eq));
  }
  function filter() {   /* hide rows rather than redraw, so typing is never interrupted */
    Array.prototype.forEach.call(document.querySelectorAll('[data-glist]'), function (box) {
      var n = 0;
      Array.prototype.forEach.call(box.querySelectorAll('[data-lift]'), function (el) { var ok = fits(LD.liftById[el.dataset.lift]); el.hidden = !ok; if (ok) n++; });
      var none = box.querySelector('.none'); if (none) none.hidden = n > 0;
    });
  }
  var pick = null;
  /* o: title, one (choose a single one), like (suggest the same muscles first), have (already in the list), done(ids) */
  function picker(o) {
    pick = { o: o, sel: [] }; V.q = ''; V.mus = ''; V.eq = '';
    K.open(function () {
      var used = {}, all = library(), shares = function (l) { return l.m.filter(function (m) { return o.like.m.indexOf(m) >= 0; }).length * 2 + (o.like.area && l.area && l.area.split(' ')[0] === o.like.area.split(' ')[0] ? 2 : 0); }, score = function (l) { return o.like ? shares(l) && !loads(l).length ? shares(l) + (haveIt(l) ? 1 : 0) : 0 : used[l.id] ? 1 : 0; };
      exOf(hist()).forEach(function (x) { used[x.k] = 1; });
      all = all.filter(function (l) { return o.have.indexOf(l.id) < 0; });
      var top = all.filter(function (l) { return o.like ? score(l) >= 2 : score(l); }).sort(function (a, b) { return score(b) - score(a); }).slice(0, o.like ? 12 : 99);
      var rest = all.filter(function (l) { return top.indexOf(l) < 0; });
      var row = function (l) { var on = pick.sel.indexOf(l.id) >= 0; return '<button type="button" class="optlink lrow' + (on ? ' on' : '') + '" data-act="gym-pick" data-v="' + esc(l.id) + '" data-lift="' + esc(l.id) + '" aria-pressed="' + on + '"' + (fits(l) ? '' : ' hidden') + '>' + MV.thumb(pic(l.id)) + '<span>' + esc(l.name) + '<small>' + [what(l), eqName(l)].filter(Boolean).join(' · ') + loadTag(l) + '</small></span><b>' + (o.one ? '›' : on ? '✓' : '+') + '</b></button>'; };
      return { title: o.title, html: finder('pickq') + '<div data-glist class="plist">' + (top.length ? '<p class="grp">' + (o.like ? 'Works the same muscles' : 'Done before') + '</p>' + top.map(row).join('') + '<p class="grp">Everything else</p>' : '') + rest.map(row).join('') + '<p class="empty none" hidden>No match. You can make your own below.</p></div>' +
        '<div class="pickfoot">' + Btn('Make a new exercise', function () { make(V.q, function (k) { if (o.one) { pick = null; o.done([k]); } else { pick.sel.push(k); K.draw(); } }); }, 'ghost') + (o.one ? '' : '<button type="button" class="btn primary" data-act="gym-picked"' + (pick.sel.length ? '' : ' disabled') + '>Add' + (pick.sel.length ? ' ' + pick.sel.length : '') + '</button>') + '</div>' };
    });
  }
  LD.actions['gym-pick'] = function (d, e) {
    if (!pick) return;
    if (pick.o.one) { var o = pick.o; pick = null; return o.done([d.v]); }
    var i = pick.sel.indexOf(d.v), el = e.target.closest('.lrow'), on = i < 0, b = document.querySelector('[data-act="gym-picked"]');
    if (on) pick.sel.push(d.v); else pick.sel.splice(i, 1);
    el.classList.toggle('on', on); el.setAttribute('aria-pressed', on); el.querySelector('b').textContent = on ? '✓' : '+';
    b.disabled = !pick.sel.length; b.textContent = 'Add' + (pick.sel.length ? ' ' + pick.sel.length : '');
  };
  LD.actions['gym-picked'] = function () { var p = pick; pick = null; if (p && p.sel.length) { O.close(true); p.o.done(p.sel); } };
  /* Done at the top of the picker keeps what was ticked; tapping outside drops it */
  var shut = LD.actions['opt-close'];
  LD.actions['opt-close'] = function (d, e) {
    var open = document.querySelector('.sheet [data-act="gym-picked"]'), btn = e && e.target && e.target.closest && e.target.closest('.btn');
    if (pick && open && btn && pick.sel.length) return LD.actions['gym-picked']();
    pick = null; shut(d, e);
  };
  Y.picker = picker;
  function make(text, then) {
    var id = K.newId('l'), nm = (text || '').trim().slice(0, 50);
    S.state.settings.custom.lifts.push({ id: id, name: nm ? nm[0].toUpperCase() + nm.slice(1) : 'New exercise', eq: 'bodyweight', type: 'w', m: [], h: [], tip: '' }); S.save();
    V.q = ''; if (then) then(id); K.open(function () { return K.KIND.lifts(id); });
  }
  K.ADD.lifts = function () { make(''); U().render(); };

  /* everything about one exercise in the library */
  K.KIND.lifts = function (id) {
    var l = LD.liftById[id]; if (!l || l.removed) return null;
    var used = exOf(hist()).some(function (x) { return x.k === id; }), mine = S.own('lifts', id), ed = function (k) { return function (v) { var o = {}; o[k] = v; S.edit('lifts', id, o); }; };
    var chips = function (key, other) {
      return '<div class="chips wrap">' + Object.keys(C.muscles).map(function (m) {
        var on = l[key].indexOf(m) >= 0;
        return Btn(C.muscles[m], function () { var o = {}; o[key] = on ? l[key].filter(function (x) { return x !== m; }) : l[key].concat([m]); if (!on) o[other] = l[other].filter(function (x) { return x !== m; }); S.edit('lifts', id, o); K.refresh(); }, on ? 'on' : 'ghost');
      }).join('') + '</div>';
    };
    return { title: name(id), sub: 'An exercise in your library.', html:
      fields(F({ label: 'Name', type: 'text', full: true, len: 50, value: name(id), set: function (v) { rename(id, v); }, note: 'Renaming keeps its history.' }),
        F({ label: 'Equipment', type: 'select', value: l.eq, opts: Object.keys(C.equipment).map(function (k) { return [k, C.equipment[k]]; }), set: ed('eq') }),
        mine && !used ? F({ label: 'What to log', type: 'select', value: l.type, opts: [['w', 'Weight and reps'], ['b', 'Reps'], ['t', 'Time'], ['c', 'Distance and time']], set: ed('type'), note: 'Fixed once you have logged it.' }) : '',
        F({ label: 'Rest after a set', type: 'select', value: l.rest == null ? '' : String(l.rest), opts: restOpts, set: function (v) { S.edit('lifts', id, { rest: v === '' ? null : +v }); } }),
        F({ label: 'A cue to remember', type: 'text', full: true, blank: true, len: 140, value: l.tip, set: ed('tip') }),
        F({ label: 'Picture', type: 'select', value: l.pic || (MV.has(id) ? id : ''), opts: (MV.has(id) ? [] : [['', 'None']]).concat(C.lifts.filter(function (x) { return MV.has(x.id); }).map(function (x) { return [x.id, x.name]; }).sort(function (a, b) { return a[1] < b[1] ? -1 : 1; })), set: function (v) { S.edit('lifts', id, { pic: v && v !== id ? v : null }); }, note: 'Borrow the picture of another exercise.' })) +
      K.group('Main muscles', chips('m', 'h')) + K.group('Helping muscles (count half)', chips('h', 'm')) +
      K.group('More', K.btns(Btn('See its history', function () { O.close(true); location.hash = '#/gym/x/' + id; }), K.edited('lifts', id), Btn('Delete', function () { K.change('Deleted: ' + name(id), function () { S.remove('lifts', id); }); K.pop(); }, 'danger')) + K.hint('Deleting hides it from the library. Workouts that used it keep it.')) };
  };

  /* ================= your workouts and their panels ================= */
  function addTo(pid) {
    var p = K.one(C.workouts.plans, pid);
    picker({ title: 'Add to ' + p.name, have: p.exercises.map(function (e) { return e.k; }), done: function (list) {
      K.plansEdit(function (ps) { var q = K.one(ps, pid); list.forEach(function (k) { var l = lift(k); q.exercises = q.exercises.filter(function (e) { return e.k !== k; }); q.exercises.push({ k: k, name: name(k), sets: schemeText(l, 3, l.type === 't' ? 30 : l.type === 'c' ? 0 : 10), kit: eqName(l).toLowerCase() }); }); });
      U().render(); K.open(function () { return K.KIND.plans(pid); });
    } });
  }
  K.ADD.exercises = addTo;
  K.ADD.plans = function () { var id = K.newId('p'); K.plansEdit(function (ps) { ps.push({ id: id, name: 'New workout', turn: false, exercises: [] }); }); K.start('plans', id); };
  K.KIND.plans = function (id) {
    var p = K.one(C.workouts.plans, id), today = D.today(), next = p && upNext() === id; if (!p) return null;
    return { title: p.name, sub: (p.focus ? esc(p.focus) + '. ' : '') + (next ? 'Next up.' : p.turn === false ? 'One of your workouts. Start it whenever you like.' : 'It takes turns with your other sessions. This one is not next.'), html:
      fields(F({ label: 'Name', type: 'text', full: true, len: 50, value: p.name, set: function (v) { K.plansEdit(function (ps) { K.one(ps, id).name = v; }); } })) +
      F({ label: 'Takes turns', type: 'switch', value: p.turn !== false, set: function (v) { K.plansEdit(function (ps) { var q = K.one(ps, id); if (v) delete q.turn; else q.turn = false; }); }, note: 'On: Grove suggests it when its turn comes round. Off: it waits in your list.' }) +
      K.group('Exercises', p.exercises.map(function (e) { return K.link('exercises', id + '|' + e.k, e.name, esc(e.sets || '')); }).join('') + K.btns(Btn('+ Exercise', function () { addTo(id); }))) +
      K.place(C.workouts.plans.map(function (x) { return { id: x.id, name: x.name }; }), id, 'workouts', function (how, other) { K.plansEdit(function (ps) { var by = {}, all = ps.map(function (x) { by[x.id] = x; return x.id; }), o = K.shuffle(all, K.ids(C.workouts.plans), id, how, other); ps.length = 0; o.forEach(function (x) { ps.push(by[x]); }); }); }) +
      K.group('More', K.btns(Btn('Start it', function () { LD.actions['gym-start']({ id: id }); }, 'primary'), next ? '' : Btn('Do this one next', function () { S.state.settings.planNext = { id: id, from: loggedToday() ? D.add(today, 1) : today }; S.save(); K.refresh(); }),
        Btn('Make a copy', function () { var nid = K.newId('p'); K.plansEdit(function (ps) { var c = copy(K.one(ps, id)); c.id = nid; c.name += ' (copy)'; c.turn = false; delete c.program; ps.push(c); }); K.go('plans', nid); }),
        S.state.settings.lists.plans ? Btn('All workouts back to the original', function () { K.change('Workouts back to the original', function () { delete S.state.settings.lists.plans; }); O.close(true); }, 'ghost') : '',
        C.workouts.plans.length > 1 ? Btn('Delete', function () { K.change('Deleted: ' + p.name, function () { K.plansEdit(function (ps) { K.one(ps, id).removed = true; }); }); K.pop(); }, 'danger') : '')) };
  };
  /* an exercise inside one of your workouts; id is 'workout|exercise' */
  K.KIND.exercises = function (id) {
    var cut = id.indexOf('|'), pid = id.slice(0, cut), k = id.slice(cut + 1), p = K.one(C.workouts.plans, pid), e = p && p.exercises.filter(function (x) { return x.k === k; })[0]; if (!e) return null;
    var row = function (ps, q) { return K.one(ps, q || pid).exercises.filter(function (x) { return x.k === k; })[0]; }, ed = function (key) { return function (v) { K.plansEdit(function (ps) { row(ps)[key] = v; }); }; };
    return { title: e.name, sub: 'An exercise in ' + esc(p.name) + '.', html:
      (LD.liftById[k] && !LD.liftById[k].removed ? K.link('lifts', k, 'Muscles, equipment and rest') : '') +
      fields(F({ label: 'Name', type: 'text', full: true, len: 50, value: e.name, set: function (v) { rename(k, v); }, note: 'Renaming keeps its weights and chart.' }),
        F({ label: 'Sets and reps', type: 'text', blank: true, len: 50, value: e.sets, set: ed('sets'), note: 'Like 3 × 10, or 3 × 8 to 12. The first number is how many sets are laid out for you.' }), F({ label: 'Equipment', type: 'text', blank: true, len: 50, value: e.kit, set: ed('kit') }),
        F({ label: 'Part of the workout', type: 'select', value: e.part || '', opts: [['', 'Not set'], ['warm', PART.warm], ['main', PART.main], ['end', PART.end]], set: function (v) { ed('part')(v || undefined); } }), F({ label: 'Rest after a set', type: 'select', value: e.rest == null ? '' : String(e.rest), opts: restOpts, set: function (v) { ed('rest')(v === '' ? undefined : +v); } }),
        F({ label: 'In which workout', type: 'select', value: pid, opts: C.workouts.plans.filter(function (x) { return x.id === pid || !x.exercises.some(function (y) { return y.k === k; }); }).map(function (x) { return [x.id, x.name]; }), set: function (v) { if (v === pid) return; K.plansEdit(function (ps) { var r = row(ps), a = K.one(ps, pid).exercises, b = K.one(ps, v); a.splice(a.indexOf(r), 1); b.exercises = b.exercises.filter(function (x) { return x.k !== k; }); b.exercises.push(r); }); pid = v; } })) +
      (gym().turns ? F({ label: 'Take turns with the next one', type: 'switch', value: !!e.ss, set: function (v) { ed('ss')(v ? 1 : undefined); }, note: 'Go straight to the next exercise and rest after both.' }) : '') +
      K.place(p.exercises.map(function (x) { return { id: x.k, name: x.name }; }), k, 'in this workout', function (how, other) {
        K.plansEdit(function (ps) { var q = K.one(ps, pid), by = {}, all = q.exercises.map(function (x) { by[x.k] = x; return x.k; }), peers = q.exercises.filter(function (x) { return !x.removed; }).map(function (x) { return x.k; }); q.exercises = K.shuffle(all, peers, k, how, other).map(function (x) { return by[x]; }); });
      }) + K.group('More', K.btns(Btn('Swap for another', function () {
        picker({ title: 'Swap ' + e.name + ' for', one: true, like: lift(k), have: p.exercises.map(function (x) { return x.k; }), done: function (list) {
          var nk = list[0], l = lift(nk), was = scheme(e.sets, lift(k));
          K.change(e.name + ' swapped for ' + name(nk), function () { K.plansEdit(function (ps) { var q = K.one(ps, pid), r = row(ps), i; q.exercises = q.exercises.filter(function (x) { return x.k !== nk; }); i = q.exercises.indexOf(r); r.removed = true; var nr = { k: nk, name: name(nk), sets: (l.type === 't') === (lift(k).type === 't') && l.type !== 'c' ? e.sets : schemeText(l, was.n, l.type === 't' ? was.t || 30 : l.type === 'c' ? 0 : was.r || 10), kit: eqName(l).toLowerCase() }; ['part', 'ss', 'rest'].forEach(function (f) { if (e[f] != null) nr[f] = e[f]; }); q.exercises.splice(i + 1, 0, nr); }); });
          O.close(true);
        } });
      }), Btn('Take it out', function () { K.change('Taken out: ' + e.name, function () { K.plansEdit(function (ps) { row(ps).removed = true; }); }); K.pop(); }, 'danger'))) };
  };
  /* a workout in the log */
  K.KIND.workoutlog = function (date) {
    var w = S.day(date).workout; if (!w) return null;
    return { title: title(w) + ', ' + D.fmt(date), sub: 'A workout you logged.', html:
      K.btns(Btn(entries(w).length ? 'Change the sets' : 'Fill in the sets', function () { edit(date); }, 'primary'), Btn('Do it again now', function () { LD.actions['gym-start']({ kind: 'again', id: date }); })) +
      fields(F({ label: 'Name', type: 'text', full: true, len: 50, value: title(w), set: function (v) { w.name = v; } }),
        F({ label: 'Counts as', type: 'select', value: w.kind, opts: [['full', 'Full session'], ['min', 'Short one']], set: function (v) { w.kind = v; } }),
        F({ label: 'Minutes', type: 'number', blank: true, min: 1, max: 600, value: w.secs ? Math.round(w.secs / 60) : null, set: function (v) { if (v) w.secs = v * 60; else delete w.secs; } }),
        F({ label: 'Move to another day', type: 'date', value: date, set: function (v) {
          if (v === date) return;
          if (S.day(v).workout) { U().toast('That day already has a workout.'); return K.draw(); }
          K.change('Moved to ' + D.fmt(v), function () { S.day(v, true).workout = w; delete S.state.days[date].workout; }); O.close(true);
        } }), F({ label: 'Note', type: 'area', full: true, blank: true, rows: 2, value: w.note, set: function (v) { if (v) w.note = v; else delete w.note; } })) +
      K.btns(Btn('Delete', function () { K.change('Workout deleted', function () { delete S.state.days[date].workout; }); O.close(true); }, 'danger')) };
  };
  K.EXTRA.workouts = function () { var s = S.state.settings; return fields(F({ label: 'Workouts per week', type: 'number', min: 1, max: 7, value: s.workoutsPerWeek, set: function (v) { s.workoutsPerWeek = Math.round(v); } })) + K.btns(Btn('Edit my workouts', function () { K.open(function () { return { title: 'My workouts', html: C.workouts.plans.map(function (p) { return K.link('plans', p.id, p.name); }).join('') + K.link('minimum', 'min', C.workouts.minimum.name) + K.btns(Btn('+ Make a workout', function () { K.ADD.plans(); })) }; }); })); };
  K.EXTRA.body = function () { return K.hint('A main muscle counts a full set and a helping muscle counts half. Warm-ups are left out. The shading is for a week: 1 to 2 sets is the first colour, 10 or more is the brightest.'); };

  /* ================= the muscle picture ================= */
  var RANGES = [['7', '7 days', 1], ['30', '30 days', 30 / 7], ['84', '12 weeks', 12]];
  /* 0 to 4: sets a week, or sets in one workout */
  function lvl(v, range) { var c = range === 'now' ? [0, 2, 4, 6] : [0, 3, 6, 10]; return v <= 0 ? 0 : v < c[1] ? 1 : v < c[2] ? 2 : v < c[3] ? 3 : 4; }
  function bodyData() {
    if (V.range === 'now' && (!lv || lv.edit)) V.range = '7';
    var now = V.range === 'now', exs = now ? liveEx() : exOf(since(+V.range)), w = now ? 1 : RANGES.filter(function (r) { return r[0] === V.range; })[0][2];
    return { exs: exs, m: muscles(exs), w: w, now: now };
  }
  function bodyWrap() {
    var x = bodyData(), side = gym().side || 'both', say = function (v) { return r1(v) + (r1(v) === 1 ? ' set' : ' sets'); }, o = {
      fill: function (m) { return B.ramp[lvl((x.m[m] || 0) / x.w, V.range)]; }, act: 'gym-muscle', sel: V.m,
      tip: function (m) { var v = x.m[m] || 0; return CH.tip(C.muscles[m], [[say(v), x.now ? 'this workout' : V.range === '7' ? 'in 7 days' : 'in all, ' + r1(v / x.w) + ' a week', B.ramp[Math.max(1, lvl(v / x.w, V.range))]]]); }
    };
    var chip = function (act, v, label, on) { return '<button class="chip' + (on ? ' on' : '') + '" data-act="' + act + '" data-v="' + v + '" aria-pressed="' + on + '">' + label + '</button>'; };
    var quiet = Object.keys(C.muscles).filter(function (m) { return !x.m[m]; }), line;
    if (V.m) {
      var by = {}; x.exs.forEach(function (e) { var c = e.l.m.indexOf(V.m) >= 0 ? e.n : e.l.h.indexOf(V.m) >= 0 ? e.n / 2 : 0; if (c) by[e.k] = (by[e.k] || 0) + c; });
      var list = Object.keys(by).sort(function (a, b) { return by[b] - by[a]; });
      line = '<div class="mline"><b>' + C.muscles[V.m] + ': ' + say(x.m[V.m] || 0) + '</b><span>' + (list.length ? list.slice(0, 5).map(function (k) { return esc(name(k)) + ' ' + r1(by[k]); }).join(', ') : 'Nothing in this time.') + '</span><button class="btn sm" data-act="gym-find" data-v="' + V.m + '">Exercises for it</button></div>';
    } else line = '<p class="hint">' + (x.exs.length ? 'Tap a muscle to see what worked it.' + (quiet.length && quiet.length < 8 && !x.now ? ' Resting lately: ' + quiet.map(function (m) { return C.muscles[m].toLowerCase(); }).join(', ') + '.' : '') : x.now ? 'Tick a set and the muscles it works light up.' : 'Log a workout and the muscles you used light up here.') + '</p>';
    return '<div class="bodywrap"><div class="bctl"><div class="chips">' + (lv && !lv.edit ? chip('gym-range', 'now', 'This workout', V.range === 'now') : '') + RANGES.map(function (r) { return chip('gym-range', r[0], r[1], V.range === r[0]); }).join('') + '</div>' +
      '<div class="chips">' + [['both', 'Both'], ['front', 'Front'], ['back', 'Back']].map(function (s) { return chip('gym-side', s[0], s[1], side === s[0]); }).join('') + '</div></div>' +
      '<div class="bodies ' + side + '">' + (side !== 'back' ? '<figure>' + B.svg('front', o) + '<figcaption>Front</figcaption></figure>' : '') + (side !== 'front' ? '<figure>' + B.svg('back', o) + '<figcaption>Back</figcaption></figure>' : '') + '</div>' +
      '<div class="legend scale"><span>Not worked</span><span>' + B.ramp.map(function (c) { return '<i style="background:' + c + '"></i>'; }).join('') + '</span><span>Worked a lot</span></div>' + line +
      U().tableView({ head: ['Muscle', 'Sets', 'Sets a week'], rows: Object.keys(C.muscles).map(function (m) { return [C.muscles[m], r1(x.m[m] || 0), x.now ? '–' : r1((x.m[m] || 0) / x.w)]; }).sort(function (a, b) { return b[1] - a[1]; }).map(function (r) { return r.map(String); }) }) + '</div>';
  }
  function redrawBody() { var el = document.querySelector('[data-card="body"] .bodywrap'); if (el) el.outerHTML = bodyWrap(); else U().render(); }
  LD.actions['gym-range'] = function (d) { V.range = d.v; redrawBody(); };
  LD.actions['gym-side'] = function (d) { gym().side = d.v; S.save(); redrawBody(); };
  LD.actions['gym-muscle'] = function (d) { V.m = V.m === d.m ? null : d.m; redrawBody(); };
  LD.actions['gym-find'] = function (d) { V.mus = d.v; V.q = ''; V.eq = ''; location.hash = '#/gym/exercises'; };
  document.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('mus')) { e.preventDefault(); LD.actions['gym-muscle'](e.target.dataset); } });

  /* ================= graphs ================= */
  function weeks12() { var ws = D.weekStart(D.today()), o = []; for (var k = 11; k >= 0; k--) o.push(D.add(ws, -7 * k)); return o; }
  var empty = function (key, t, text) { return '<section class="card insight" data-card="' + key + '"><header><h3>' + t + '</h3></header><p class="empty">' + text + '</p></section>'; };
  var card = function (key, html) { return html.replace('<section class="', '<section data-card="' + key + '" class="'); };
  function graphs(lists) {   /* lists: cards that go between the body pictures and the graphs */
    var ui = U(), all = hist(), today = D.today(), ws = weeks12(), wl = ws.map(function (w) { return D.fmt(w, short); }), tips = wl.map(function (l, i) { return i === 11 ? 'This week so far' : 'Week of ' + l; }), col = color(), out = '';
    var per = ws.map(function (w) { var e = D.add(w, 6); return all.filter(function (h) { return h.d >= w && h.d <= e; }); });
    /* the spider chart: the last 30 days against the 30 before */
    var a = parts(exOf(since(30))), from = D.add(today, -59), to = D.add(today, -30), b = parts(exOf(all.filter(function (h) { return h.d >= from && h.d <= to; }))), ax = CH.countAxis(Math.max.apply(null, a.concat(b, [2]))), PREV = '#a9bba8';
    var set1 = function (v) { return r1(v) + (r1(v) === 1 ? ' set' : ' sets'); };
    out += card('parts', ui.chartCard(ui.icon('star') + ' Body parts', 'Sets for each part of you in the last 30 days. Further out means more. The dashed line is the 30 days before.', function (w) {
      return CH.radar(w, { name: 'Sets by body part', axes: C.bodyParts.map(function (p, i) { return { name: p.name, v: a[i] }; }), prev: b, prevColor: PREV, prevNote: '30 days before', note: 'last 30 days', max: ax.max, fmt: function (v) { return String(r1(v)); }, color: col });
    }, { head: ['Body part', 'Last 30 days', '30 days before'], rows: C.bodyParts.map(function (p, i) { return [p.name, set1(a[i]), set1(b[i])]; }) }, ui.legend([['Last 30 days', col], ['30 days before', PREV]]))) + lists;
    if (!all.length) return out + empty('gym-weight', 'Weight lifted', 'Every set you tick adds to a graph here.') + empty('gym-time', 'Workout time', 'The workout timer fills this in by itself.');
    /* weight and time, week by week */
    var bars = function (key, ic, t, sub, vals, unit, extra, fmt) {
      return card(key, ui.chartCard(ui.icon(ic) + ' ' + t, sub, function (w) { return CH.bars(w, { name: t, values: vals, labels: wl, tips: tips, color: col, unit: unit, fmt: fmt, extra: extra }); }, { head: ['Week of', t], rows: ws.map(function (_, i) { return [wl[i], fmt ? fmt(vals[i]) : num(vals[i]) + unit]; }).reverse() }));
    };
    var sess = per.map(function (p) { return [[p.length + (p.length === 1 ? ' workout' : ' workouts'), '']][0]; });
    out += bars('gym-weight', 'gym', 'Weight lifted', 'Weight × reps for every set, added up each week. Warm-ups and body weight are left out.', per.map(function (p) { return Math.round(sum(p.map(function (h) { return h.vol; }))); }), ' kg', sess);
    out += bars('gym-time', 'clock', 'Workout time', 'Minutes on the workout timer each week.', per.map(function (p) { return Math.round(sum(p.map(function (h) { return h.secs; })) / 60); }), ' min', sess);
    /* sets a week, by body part */
    var pw = per.map(function (p) { return parts(exOf(p)); });
    var ser = C.bodyParts.map(function (p, i) { return { id: p.id, name: p.name, color: p.color, values: pw.map(function (x) { return r1(x[i]); }) }; });
    out += card('gym-sets', ui.chartCard(ui.icon('chart') + ' Sets by body part', 'What each week was made of. One exercise can count for two parts, so the total is higher than the sets you did.', function (w) { return CH.stacked(w, { name: 'Sets by body part', series: ser, labels: wl, tips: tips, height: 220 }); },
      { head: ['Week of'].concat(C.bodyParts.map(function (p) { return p.name; })), rows: ws.map(function (_, i) { return [wl[i]].concat(pw[i].map(function (v) { return String(r1(v)); })); }).reverse() }, ui.legend(C.bodyParts.map(function (p) { return [p.name, p.color]; }))));
    out += failCards(per, wl, tips, ws);
    /* each workout on its own */
    var ten = all.filter(function (h) { return h.secs || h.vol; }).slice(-20);
    if (ten.length > 1) {
      out += card('gym-each-weight', ui.chartCard(ui.icon('peak') + ' Weight, workout by workout', 'Your last ' + ten.length + ' workouts, oldest first.', function (w) { return CH.line(w, { name: 'Weight lifted', values: ten.map(function (h) { return Math.round(h.vol); }), labels: ten.map(function (h) { return D.fmt(h.d, short); }), tips: ten.map(function (h) { return D.fmt(h.d) + ': ' + h.name; }), color: col, unit: ' kg' }); }, { head: ['Day', 'Workout', 'Weight'], rows: ten.map(function (h) { return [D.fmt(h.d), h.name, num(h.vol) + ' kg']; }).reverse() }));
      var tt = ten.filter(function (h) { return h.secs; });
      if (tt.length > 1) out += card('gym-each-time', ui.chartCard(ui.icon('clock') + ' Time, workout by workout', 'How long each of your last ' + tt.length + ' timed workouts took.', function (w) { return CH.line(w, { name: 'Minutes', values: tt.map(function (h) { return Math.round(h.secs / 60); }), labels: tt.map(function (h) { return D.fmt(h.d, short); }), tips: tt.map(function (h) { return D.fmt(h.d) + ': ' + h.name; }), color: col, unit: ' min' }); }, { head: ['Day', 'Workout', 'Time'], rows: tt.map(function (h) { return [D.fmt(h.d), h.name, mins(h.secs)]; }).reverse() }));
    }
    /* sets for every muscle */
    var mu = muscles(exOf(since(30))), rows = Object.keys(C.muscles).map(function (m) { return { label: C.muscles[m], v: r1(mu[m] || 0), note: r1((mu[m] || 0) / (30 / 7)) + ' a week' }; }).sort(function (x, y) { return y.v - x.v; });
    out += card('gym-muscles', ui.chartCard(ui.icon('list') + ' Every muscle', 'Sets in the last 30 days, most to least.', function (w) { return CH.hbars(w, { name: 'Sets', color: col, rows: rows, fmt: function (v) { return String(v); } }); }, { head: ['Muscle', 'Sets', 'A week'], rows: rows.map(function (r) { return [r.label, String(r.v), r.note]; }) }));
    out += card('gym-calendar', ui.chartCard(ui.icon('tree') + ' Workout days', 'Every square is a day. Brighter means more sets.', function (w) {
      var by = {}; all.forEach(function (h) { by[h.d] = h; });
      return CH.heat(w, { name: 'Workout calendar', end: today, weeks: Math.max(8, Math.min(26, Math.floor((w - 24) / 15))), get: function (d) { var h = by[d]; return { v: h ? Math.max(0.2, Math.min(1, h.sets / 20)) : null, t: D.fmt(d), r: h ? [[h.name, ''], [h.sets ? set1(h.sets) : 'No sets noted', h.secs ? mins(h.secs) : '']] : [['No workout', '']] }; } });
    }, { head: ['Day', 'Workout', 'Sets'], rows: all.slice(-40).map(function (h) { return [D.fmt(h.d), h.name, String(h.sets)]; }).reverse() }));
    var wd = [0, 0, 0, 0, 0, 0, 0]; since(84).forEach(function (h) { wd[D.dow(h.d)]++; });
    var dx = CH.countAxis(Math.max.apply(null, wd.concat([1])));
    out += card('gym-weekday', ui.chartCard(ui.icon('sun') + ' Your workout days', 'Workouts on each day of the week, over the last 12 weeks.', function (w) { return CH.bars(w, { name: 'Workouts', values: wd, labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], tips: D.dayNames, color: col, max: dx.max, tickN: dx.n }); }, { head: ['Day', 'Workouts'], rows: D.dayNames.map(function (n, i) { return [n, String(wd[i])]; }) }));
    return out + strength() + records();
  }
  /* how close to failure: by week, by workout, by body part and by exercise */
  function failCards(per, wl, tips, ws) {
    var ui = U(), col = color(), all = hist(), setsOf = function (hs) { return ratedOf(exOf(hs).reduce(function (a, x) { return a.concat(x.s); }, [])); };
    if (!setsOf(all).length) return empty('gym-fail', 'How close to failure', gym().fail ? 'After a set, tap how many more reps you could have done. Your graphs start here.' : 'This is switched off. Turn on “Ask how many reps I had left” in the workout settings to start it.');
    var N = ['4 or more left', '3 left', '2 left', '1 left', 'Failure'], wk = per.map(setsOf), count = function (list, f) { return list.filter(function (s) { return effort(s) === f; }).length; };
    var ser = N.map(function (n, i) { return { id: 'f' + i, name: n, color: CH.levels[i], values: wk.map(function (a) { return count(a, i + 1); }) }; });
    var m30 = setsOf(since(30)), f30 = count(m30, 5), out = card('gym-fail', ui.chartCard(ui.icon('pulse') + ' How close to failure', 'Sets you rated each week, by how many more reps you could have done.' + (m30.length ? ' In the last 30 days ' + f30 + ' of ' + m30.length + ' went to failure.' : ''), function (w) { return CH.stacked(w, { name: 'Sets by reps left', series: ser, labels: wl, tips: tips, height: 220 }); },
      { head: ['Week of'].concat(N), rows: ws.map(function (_, i) { return [wl[i]].concat(ser.map(function (s) { return String(s.values[i]); })); }).reverse() }, ui.legend(N.map(function (n, i) { return [n, CH.levels[i]]; }))));
    var ses = all.map(function (h) { return { h: h, a: setsOf([h]) }; }).filter(function (x) { return x.a.length; }).slice(-20);
    if (ses.length > 1) out += card('gym-left', ui.chartCard(ui.icon('chart') + ' Reps left, workout by workout', 'The average for each of your last ' + ses.length + ' rated workouts. Lower is closer to failure.', function (w) { return CH.line(w, { name: 'Average reps left', values: ses.map(function (x) { return r1(meanLeft(x.a)); }), labels: ses.map(function (x) { return D.fmt(x.h.d, short); }), tips: ses.map(function (x) { return D.fmt(x.h.d) + ': ' + x.h.name; }), color: col, max: 4, fmt: leftSay }); },
      { head: ['Day', 'Workout', 'Sets rated', 'To failure', 'Average left'], rows: ses.map(function (x) { return [D.fmt(x.h.d), x.h.name, String(x.a.length), String(count(x.a, 5)), leftSay(meanLeft(x.a))]; }).reverse() }));
    /* hard sets: three reps left or closer */
    var ex30 = exOf(since(30)), only = function (min) { return ex30.map(function (x) { return { l: x.l, n: ratedOf(x.s).filter(function (s) { return effort(s) >= min; }).length }; }); };
    var hard = parts(only(2)), rated = parts(only(1)), fails = parts(only(5)), rows = C.bodyParts.map(function (p, i) { return { label: p.name, v: r1(hard[i]), note: 'of ' + r1(rated[i]) + ' rated, ' + r1(fails[i]) + ' to failure' }; });
    if (m30.length) out += card('gym-hard', ui.chartCard(ui.icon('star') + ' Hard sets by body part', 'Sets that got to 3 reps left or closer in the last 30 days. These are the ones that build the most.', function (w) { return CH.hbars(w, { name: 'Hard sets', color: col, rows: rows, fmt: function (v) { return String(v); } }); },
      { head: ['Body part', 'Hard sets', 'Rated', 'To failure'], rows: rows.map(function (r, i) { return [r.label, String(r.v), String(r1(rated[i])), String(r1(fails[i]))]; }) }));
    var by = {}; ex30.forEach(function (x) { var a = ratedOf(x.s); if (a.length) by[x.k] = (by[x.k] || []).concat(a); });
    var er = Object.keys(by).sort(function (a, b) { return by[b].length - by[a].length; }).slice(0, 10).map(function (k) { return { label: name(k), v: r1(meanLeft(by[k])), note: 'left on average, ' + by[k].length + (by[k].length === 1 ? ' set' : ' sets'), n: by[k].length, f: count(by[k], 5) }; }).sort(function (a, b) { return a.v - b.v; });
    if (er.length) out += card('gym-left-ex', ui.chartCard(ui.icon('list') + ' Reps left by exercise', 'Your most rated exercises in the last 30 days, closest to failure first. A short bar means little left.', function (w) { return CH.hbars(w, { name: 'Reps left', color: col, max: 4, rows: er, fmt: function (v) { return String(v); } }); },
      { head: ['Exercise', 'Average left', 'Sets rated', 'To failure'], rows: er.map(function (r) { return [r.label, leftSay(r.v), String(r.n), String(r.f)]; }) }));
    return out;
  }
  /* a small chart per exercise: weight if it has one, else reps, time or distance */
  function measure(l, b) { return b.w ? ['w', ' kg', 'Heaviest set'] : b.r ? ['r', ' reps', 'Most reps'] : b.m ? ['m', ' km', 'Distance'] : ['t', '', 'Longest']; }
  function series(k) { var o = []; hist().forEach(function (h) { h.ex.forEach(function (x) { if (x.k === k) o.push({ d: h.d, x: x, h: h }); }); }); return o; }
  function strength() {
    var n = {}; exOf(hist()).forEach(function (x) { n[x.k] = (n[x.k] || 0) + 1; });
    var ks = Object.keys(n).filter(function (k) { return n[k] > 1; }).sort(function (a, b) { return n[b] - n[a]; }).slice(0, 9), ui = U(), col = color();
    if (!ks.length) return empty('strength', 'Strength', 'Do an exercise twice and its line starts here, so you can watch it climb.');
    return '<section class="card span2" data-card="strength"><header><h3>' + ui.icon('peak') + ' Strength</h3></header><p class="sub">Your best set each time, for the exercises you do most. Open one for everything about it.</p><div class="minis">' + ks.map(function (k) {
      var pts = series(k), l = lift(k), b = hist().bests[k], me = measure(l, b), v = pts.map(function (p) { return p.x.best[me[0]] || null; }), say = function (x) { return me[0] === 't' ? clock(x) : r1(x) + me[1]; }, got = v.filter(Boolean);
      return '<div class="mini"><div class="minihead"><a href="#/gym/x/' + esc(k) + '"><b>' + esc(name(k)) + '</b></a><span class="count">' + (got.length ? say(got[got.length - 1]) : '') + '</span></div>' + ui.chart(function (w) { return CH.line(w, { name: name(k), values: v, labels: pts.map(function (p) { return D.fmt(p.d, short); }), tips: pts.map(function (p) { return D.fmt(p.d); }), color: col, height: 132, fmt: say }); }) + '</div>';
    }).join('') + '</div></section>';
  }
  function records() {
    var rec = [], ui = U(); hist().forEach(function (h) { h.prs.forEach(function (p) { rec.push({ d: h.d, p: p }); }); }); rec.reverse();
    if (!rec.length) return empty('records', 'Records', 'Beat your best weight, reps or time and it is listed here.');
    return '<section class="card" data-card="records"><header><h3>' + ui.icon('star') + ' Records</h3><span class="count">' + rec.length + ' so far</span></header><div class="loglist">' + rec.slice(0, 30).map(function (r) { return '<div><b><a href="#/gym/x/' + esc(r.p.k) + '">' + esc(name(r.p.k)) + '</a> <small>' + r.p.say.toLowerCase() + ' ' + r.p.v + '</small></b><span>' + D.fmt(r.d, short) + '</span></div>'; }).join('') + '</div></section>';
  }

  /* ================= pages ================= */
  function sub(on) { return '<nav class="subnav" aria-label="Workout pages">' + [['gym', 'Workout'], ['gym/exercises', 'Exercises'], ['gym/history', 'History']].map(function (x) { return '<a href="#/' + x[0] + '"' + (x[0] === on ? ' class="on" aria-current="page"' : '') + '>' + x[1] + '</a>'; }).join('') + '</nav>'; }
  function summary(h) { return h.ex.length ? h.ex.map(function (x) { return x.n + ' × ' + esc(name(x.k)); }).join(', ') : 'No sets noted.'; }
  function facts(h) { return [h.secs ? mins(h.secs) : '', h.vol ? num(h.vol) + ' kg' : '', h.sets ? h.sets + (h.sets === 1 ? ' set' : ' sets') : '', h.prs.length ? h.prs.length + (h.prs.length === 1 ? ' record' : ' records') : ''].filter(Boolean).join(' · '); }
  function startPanel() {
    var id = upNext(), p = K.one(C.workouts.plans, id), done = S.day(D.today()).workout, all = hist(), last = all.filter(function (h) { return h.w.plan === id; }).pop();
    return '<section class="live start" id="live"><div class="livehead"><div class="lt1"><p class="eyebrow">' + (done ? 'Today’s is logged. Next up' : 'Next up') + '</p><h2 class="withdots"><span>' + esc(p.name) + '</span>' + O.dots('plans', id, p.name, true) + '</h2><p class="sub">' + (p.focus ? esc(p.focus) + '. ' : p.exercises.length ? '' : 'No exercises in it yet.') + (p.exercises.length ? 'About ' + est(p.exercises) + ' minutes.' : '') + (last ? ' Last done ' + D.fmt(last.d) + (last.secs ? ' in ' + mins(last.secs) : '') + '.' : '') + '</p></div></div>' +
      '<div class="btnrow"><button class="btn primary big" data-act="gym-start" data-id="' + id + '" data-key="g-start">' + U().icon('play') + ' Start workout</button><button class="btn" data-act="gym-start" data-kind="min">10-minute one</button><button class="btn" data-act="gym-start" data-kind="empty">Empty workout</button><button class="btn ghost" data-act="gym-past">Log an earlier one</button></div>' + strip(p) +
      '<div class="orstart"><span>Or start</span><div class="chips">' + C.workouts.plans.filter(function (x) { return x.id !== id; }).map(function (x) { return '<button class="chip" data-act="gym-start" data-id="' + x.id + '">' + esc(x.name) + '</button>'; }).join('') + '</div></div><div class="orstart"><span>Work on</span><div class="chips">' + C.readyMade.map(function (x) { return '<button class="chip dim" data-act="gym-start" data-kind="ready" data-id="' + x.id + '">' + esc(x.name) + '</button>'; }).join('') + '</div></div></section>';
  }
  /* the exercises of a session as a row of small pictures, in their parts */
  function strip(p) {
    var h = '', on = null, was = function (k) { var l = lift(k), x = !l.area && lastTime(k, '9999'); return x && x.s.length ? '<small class="was">Last: ' + esc(setsText(l, x.s)) + '</small>' : ''; };
    p.exercises.forEach(function (e) { if (e.part && e.part !== on) { h += (on === null ? '' : '</div>') + '<p class="grp">' + PART[e.part] + '</p><div class="strip">'; on = e.part; } else if (on === null) { h += '<div class="strip">'; on = ''; }
      h += '<a href="#/gym/x/' + esc(e.k) + '">' + MV.thumb(pic(e.k)) + '<span><b>' + esc(e.name) + '</b><small>' + esc(e.sets || '') + (paired(e) ? ' · with the next' : '') + '</small>' + was(e.k) + '</span></a>'; });
    return h ? '<div class="strips">' + h + '</div></div>' : '';
  }
  LD.actions['gym-past'] = function () {
    var on = D.add(D.today(), -1);
    K.open(function () {
      var w = S.day(on).workout;
      return { title: 'Log an earlier workout', html: fields(F({ label: 'Which day', type: 'date', full: true, value: on, set: function (v) { on = v; } })) + (w ? K.hint('That day has one already: ' + esc(title(w)) + '. Opening it lets you add to it.') + K.btns(Btn('Open it', function () { edit(on); }, 'primary')) :
        K.group('What did you do?', C.workouts.plans.map(function (p) { return Btn(esc(p.name), function () { go(p); }); }).join(' ') + ' ' + Btn('Something else', function () { go(null); }, 'ghost'))) };
    });
    function go(p) { begin({ name: p ? p.name : 'Workout', plan: p ? p.id : '', ex: p ? fromPlan(p) : [], more: { edit: on, date: on, secs: 1800, fresh: 1 } }); }
  };
  function plansCard() {
    var next = upNext(), all = hist(), P = C.program, turn = C.workouts.plans.filter(function (p) { return p.turn !== false; }), off = C.workouts.plans.filter(function (p) { return p.turn === false; });
    var row = function (p, n) {
      var last = all.filter(function (h) { return h.w.plan === p.id; }).pop(), hard = {}; p.exercises.forEach(function (e) { loads(lift(e.k)).forEach(function (m) { hard[m] = 1; }); });
      return '<div class="plan' + (p.id === next ? ' next' : '') + '"><details><summary><span class="pn">' + (n == null ? '' : n + 1) + '</span><span class="pt1"><b>' + esc(p.name) + '</b>' + (p.id === next ? ' <span class="tag">Next up</span>' : '') + '<small>' + [p.focus ? esc(p.focus) : p.exercises.length + ' exercises', last ? 'last done ' + D.fmt(last.d, short) : ''].filter(Boolean).join(' · ') + (Object.keys(hard).length ? ' <em class="easytag">loads ' + Object.keys(hard).map(function (m) { return C.muscles[m].toLowerCase(); }).join(', ') + '</em>' : '') + '</small></span></summary><ol>' +
        p.exercises.map(function (e) { return '<li><b>' + esc(e.name) + '</b> ' + esc(e.sets) + ' <span>' + (e.kit ? '· ' + esc(e.kit) : '') + '</span>' + O.dots('exercises', p.id + '|' + e.k, e.name) + '</li>'; }).join('') + '</ol></details><button class="btn sm' + (p.id === next ? ' primary' : '') + '" data-act="gym-start" data-id="' + p.id + '">Start</button>' + O.dots('plans', p.id, p.name, true) + '</div>';
    };
    return '<section class="card span2" data-card="training-plan"><header><h3>' + U().icon('list') + ' My workouts</h3><span class="count">' + C.workouts.plans.length + '</span></header>' +
      (turn.some(function (p) { return p.program; }) ? '<p class="sub">' + esc(P.blurb) + '</p><details class="how about"><summary>About the ' + esc(P.name) + ' program</summary><dl>' + P.about.map(function (x) { return '<dt>' + esc(x[0]) + '</dt><dd>' + esc(x[1]) + '</dd>'; }).join('') + '</dl></details>' : '') +
      '<div class="plans">' + (turn.length ? '<p class="grp">These take turns</p>' : '') + turn.map(row).join('') + '<p class="grp">Whenever you like</p>' +
      '<div class="plan"><details><summary><span class="pn"></span><span class="pt1"><b>' + esc(C.workouts.minimum.name) + '</b><small>For the days when that is all there is. It counts.</small></span></summary><p class="ptext">' + esc(C.workouts.minimum.text) + '</p></details><button class="btn sm" data-act="gym-start" data-kind="min">Start</button>' + O.dots('minimum', 'min', C.workouts.minimum.name, true) + '</div>' + off.map(function (p) { return row(p); }).join('') + '</div>' +
      '<button class="addlink" data-act="opt-add" data-kind="plans">+ Make a workout</button></section>';
  }
  /* one short workout per thing to work on, built around the exercise that matters most for it */
  function readyCard() {
    var tabs = C.targetGroups, on = V.grp || tabs[0].id;
    return '<section class="card span2" data-card="ready-made"><header><h3>' + U().icon('book') + ' Work on one thing</h3></header><p class="sub">Short workouts for one part of you. The first exercise is the one that matters most.</p>' +
      '<div class="chips wrap" role="group" aria-label="What to work on">' + tabs.map(function (x) { return '<button class="chip' + (x.id === on ? ' on' : '') + '" data-act="gym-grp" data-v="' + x.id + '" aria-pressed="' + (x.id === on) + '" data-key="grp-' + x.id + '">' + esc(x.name) + '</button>'; }).join('') + '</div><div class="rgrid">' + C.readyMade.filter(function (r) { return r.group === on; }).map(function (r) {
      var k = r.ex[0][0], tag = r.ex.reduce(function (a, x) { return a || loadTag(lift(x[0])); }, '');
      return '<div class="ready"><div class="rtop"><a href="#/gym/x/' + k + '" tabindex="-1" aria-hidden="true">' + MV.thumb(pic(k)) + '</a><div><b>' + esc(r.name) + '</b><small>' + esc(r.blurb) + '</small></div></div>' +
        '<p class="rkey"><small>If you only do one</small><a href="#/gym/x/' + k + '">' + esc(name(k)) + '</a> <span>' + esc(r.ex[0][1]) + '</span><br>' + esc(r.why) + '</p><p>Then: ' + r.ex.slice(1).map(function (x) { return esc(name(x[0])); }).join(', ') + '.</p>' + (tag ? '<small>' + tag + '</small>' : '') +
        '<div class="btnrow"><button class="btn sm primary" data-act="gym-start" data-kind="ready" data-id="' + r.id + '">Start, ' + estReady(r) + ' min</button><button class="btn sm" data-act="gym-start" data-kind="ready" data-one="1" data-id="' + r.id + '">Just the one</button><button class="btn sm ghost" data-act="gym-copy" data-id="' + r.id + '">Copy to mine</button></div></div>';
    }).join('') + '</div></section>';
  }
  LD.actions['gym-grp'] = function (d) { V.grp = d.v; var y = window.pageYOffset; U().render(); window.scrollTo(0, y); };
  LD.actions['gym-copy'] = function (d) {
    var r = K.one(C.readyMade, d.id), id = K.newId('p');
    K.plansEdit(function (ps) { ps.push({ id: id, name: r.name, turn: false, exercises: readyRows(r.ex) }); });
    U().render(); K.open(function () { return K.KIND.plans(id); });
  };
  Y.recentCard = function (n) {
    var all = hist().slice().reverse().slice(0, n);
    return '<section class="card" data-card="recent-sessions"><header><h3>' + U().icon('book') + ' Recent workouts</h3><a class="more" href="#/gym/history">All</a></header>' + (all.length ? '<div class="loglist">' + all.map(function (h) { return '<div><b>' + esc(h.name) + ' <small>' + facts(h) + '</small></b><span>' + D.fmt(h.d, short) + '</span>' + O.dots('workoutlog', h.d, h.name + ' on ' + D.fmt(h.d)) + '</div>'; }).join('') + '</div>' : '<p class="empty">Nothing logged yet. The first one is the hard one.</p>') + '</section>';
  };
  LD.pages.gym = function () {
    var ui = U(), s = S.state.settings, ws = D.weekStart(D.today()), wk = hist().filter(function (h) { return h.d >= ws; }), pr = sum(since(30).map(function (h) { return h.prs.length; })), all = hist();
    var tiles = '<div class="tiles">' + ui.tile('This week', wk.length + ' <small>of ' + s.workoutsPerWeek + '</small>', all.length + ' workouts all time') + ui.tile('Lifted this week', num(sum(wk.map(function (h) { return h.vol; }))) + ' <small>kg</small>', num(sum(all.map(function (h) { return h.vol; }))) + ' kg all time') +
      ui.tile('Time this week', String(Math.round(sum(wk.map(function (h) { return h.secs; })) / 60)) + ' <small>min</small>', mins(sum(all.map(function (h) { return h.secs; }))) + ' all time') + ui.tile('Records', String(pr), 'in the last 30 days') + '</div>';
    return sub('gym') + (lv ? livePanel() : startPanel()) + '<div class="gymrest">' + tiles + '<div class="cards">' +
      '<section class="card" data-card="body"><header><h3>' + ui.icon('people') + ' Muscles worked</h3></header>' + bodyWrap() + '</section>' + graphs(plansCard() + readyCard()) + Y.recentCard(6) + '</div></div>';
  };
  LD.pages['gym/exercises'] = function () {
    var by = {}, last = {}; exOf(hist()).forEach(function (x) { by[x.k] = (by[x.k] || 0) + 1; if (x.s.length) last[x.k] = x; });
    return sub('gym/exercises') + '<section class="card lib" data-card="library"><div class="libhead"><h2 class="section-title" style="margin:0">Exercises</h2><button class="btn sm" data-act="opt-add" data-kind="lifts">+ New exercise</button></div>' + finder('libq') + '<div data-glist class="llist">' + library().map(function (l) {
      var b = last[l.id];
      return '<div class="lrow" data-lift="' + esc(l.id) + '"' + (fits(l) ? '' : ' hidden') + '><a href="#/gym/x/' + esc(l.id) + '">' + MV.thumb(pic(l.id)) + '<span>' + esc(name(l.id)) + '<small>' + [what(l), eqName(l)].filter(Boolean).join(' · ') + loadTag(l) + '</small></span>' + (b ? '<em>' + esc(setText(l, b.s.filter(working).pop() || b.s[0])) + '<small>last of ' + by[l.id] + (by[l.id] === 1 ? ' time' : ' times') + '</small></em>' : '') + '</a>' + O.dots('lifts', l.id, name(l.id)) + '</div>';
    }).join('') + '<p class="empty none" hidden>No match. Try fewer words, or make a new exercise.</p></div></section>';
  };
  LD.pages['gym/history'] = function () {
    var all = hist().slice().reverse(), month = '';
    return sub('gym/history') + '<div class="libhead"><h2 class="section-title" style="margin:0">History</h2><button class="btn sm" data-act="gym-past">+ Log an earlier one</button></div>' + (all.length ? all.slice(0, V.more || 30).map(function (h) {
      var m = D.fmt(h.d, { month: 'long', year: 'numeric' }), mus = muscles(h.ex), head = m !== month ? '<p class="grp hmonth">' + m + '</p>' : ''; month = m;
      var fill = function (k) { return B.ramp[lvl(mus[k] || 0, 'now')]; };
      return head + '<article class="hcard"><div class="hmain"><header><div><b>' + esc(h.name) + '</b><small>' + D.fmt(h.d) + (h.w.at != null ? ', ' + CH.clock(h.w.at) : '') + '</small></div>' + O.dots('workoutlog', h.d, h.name + ' on ' + D.fmt(h.d), true) + '</header><p class="hfacts">' + (facts(h) || 'Logged with one tap') + '</p>' +
        (h.ex.length ? '<table class="hsets">' + h.ex.map(function (x) { return '<tr><th><a href="#/gym/x/' + esc(x.k) + '">' + esc(name(x.k)) + '</a></th><td>' + x.s.map(function (s) { return '<span' + (s.y === 'w' ? ' class="warm"' : '') + '>' + esc(setText(x.l, s)) + '</span>'; }).join(' ') + (leftLine(x.s) ? '<em>' + leftLine(x.s) + '</em>' : '') + (x.note ? '<em>' + esc(x.note) + '</em>' : '') + '</td></tr>'; }).join('') + '</table>' : '') + (h.w.note ? '<p class="lnote">' + esc(h.w.note) + '</p>' : '') +
        (h.prs.length ? '<p class="hprs">' + U().icon('star') + ' ' + h.prs.map(function (p) { return esc(name(p.k)) + ': ' + p.say.toLowerCase() + ' ' + p.v; }).join('; ') + '</p>' : '') + '<div class="btnrow">' + (h.ex.length ? '<button class="btn sm" data-act="gym-start" data-kind="again" data-id="' + h.d + '">Do it again</button>' : '') + '<button class="btn sm ghost" data-act="gym-edit" data-id="' + h.d + '">' + (h.ex.length ? 'Change' : 'Fill in the sets') + '</button></div></div>' +
        (h.ex.length ? '<div class="hbody" aria-hidden="true">' + B.svg('front', { fill: fill }) + B.svg('back', { fill: fill }) + '</div>' : '') + '</article>';
    }).join('') + (all.length > (V.more || 30) ? '<button class="addlink" data-act="gym-more">Show older ones</button>' : '') : '<section class="card"><p class="empty">Your workouts will be listed here, newest first.</p></section>');
  };
  LD.actions['gym-more'] = function () { V.more = (V.more || 30) + 30; U().render(); };
  LD.pages['gym/x'] = function (st, path) {
    var k = decodeURIComponent((path || []).slice(2).join('/')), known = LD.liftById[k] || planEx(k), l = lift(k), ui = U(), col = color(), pts = series(k), b = hist().bests[k];
    if (!known && !pts.length) return sub('gym/exercises') + '<section class="card"><p class="empty">That exercise is not in the library. <a href="#/gym/exercises">See all exercises</a></p></section>';
    var fill = function (m) { return l.m.indexOf(m) >= 0 ? B.ramp[4] : l.h.indexOf(m) >= 0 ? B.ramp[2] : B.ramp[0]; };
    var lab = pts.map(function (p) { return D.fmt(p.d, short); }), tip = pts.map(function (p) { return D.fmt(p.d); });
    var line = function (key, ic, t, sb, f, say) {
      var v = pts.map(f); if (!v.some(Boolean)) return '';
      return card(key, ui.chartCard(ui.icon(ic) + ' ' + t, sb, function (w) { return CH.line(w, { name: t, values: v.map(function (x) { return x ? r1(x) : null; }), labels: lab, tips: tip, color: col, fmt: say }); }, { head: ['Day', t], rows: pts.map(function (p, i) { return [tip[i], v[i] ? say(r1(v[i])) : '–']; }).reverse() }));
    };
    var leftCard = function () {
      var v = pts.map(function (p) { var m = meanLeft(p.x.s); return m == null ? null : r1(m); }); if (v.every(function (x) { return x == null; })) return '';
      return card('x-left', ui.chartCard(ui.icon('pulse') + ' Reps left', 'How many more you could have done, on average, each time. 0 is failure, and 4 means four or more.', function (w) { return CH.line(w, { name: 'Reps left', values: v, labels: lab, tips: tip, color: col, max: 4, fmt: leftSay }); },
        { head: ['Day', 'Sets', 'Average left'], rows: pts.map(function (p, i) { return [tip[i], leftLine(p.x.s) || '–', v[i] == null ? '–' : leftSay(v[i])]; }).reverse() }));
    };
    var kg = function (v) { return num(v) === String(v) || v % 1 === 0 ? num(v) + ' kg' : v + ' kg'; }, cnt = function (w) { return function (v) { return num(v) + w; }; };
    var tiles = b ? '<div class="tiles">' + (b.w ? ui.tile('Heaviest', r1(b.w) + ' <small>kg</small>', b.set && b.set.r ? 'for ' + b.set.r + ' reps' : '') : '') + (b.one ? ui.tile('One-rep estimate', r1(b.one) + ' <small>kg</small>', 'worked out from your sets') : '') + (b.r ? ui.tile('Most reps', String(b.r), 'in one set') : '') + (b.t && l.type !== 'w' ? ui.tile('Longest', l.type === 'c' ? mins(b.t) : clock(b.t)) : '') + (b.m ? ui.tile('Furthest', b.m + ' <small>km</small>') : '') +
      ui.tile('Done', pts.length + ' <small>' + (pts.length === 1 ? 'time' : 'times') + '</small>', 'Last on ' + D.fmt(pts[pts.length - 1].d, short)) + '</div>' : '';
    return sub('gym/exercises') + '<section class="exhero' + (MV.has(pic(k)) ? ' haspic' : '') + '">' + (MV.has(pic(k)) ? '<div class="onepic">' + MV.svg(pic(k), { live: true }) + '</div>' : '') + '<div><p class="eyebrow">' + esc(eqName(l) || 'Exercise') + '</p><h1 class="withdots"><span>' + esc(name(k)) + '</span>' + (LD.liftById[k] && !LD.liftById[k].removed ? O.dots('lifts', k, name(k), true) : '') + '</h1>' + (l.tip ? '<p class="blurb">' + esc(l.tip) + '</p>' : '') + (loads(l).length ? '<p class="hint">This one loads your ' + loads(l).map(function (m) { return C.muscles[m].toLowerCase(); }).join(' and ') + ', which you are going easy on.</p>' : '') +
      '<dl class="mlist">' + (l.m.length ? '<div><dt><i style="background:' + B.ramp[4] + '"></i>Main</dt><dd>' + muscleNames(l.m) + '</dd></div>' : '') + (l.h.length ? '<div><dt><i style="background:' + B.ramp[2] + '"></i>Helping</dt><dd>' + muscleNames(l.h) + '</dd></div>' : '') + (l.area ? '<div><dt>For</dt><dd>' + esc(l.area) + '</dd></div>' : '') + '</dl>' + howTo(k, !!C.how[pic(k)]) +
      (lv && !lv.edit && !lv.ex.some(function (e) { return e.k === k; }) ? '<button class="btn primary" data-act="gym-addthis" data-id="' + esc(k) + '">Add to this workout</button>' : '') + '</div><div class="exbody">' + B.svg('front', { fill: fill }) + B.svg('back', { fill: fill }) + '</div></section>' + tiles + '<div class="cards">' +
      (pts.length ? line('x-weight', 'peak', 'Heaviest set', 'The most weight in a set, each time.', function (p) { return p.x.best.w; }, kg) + line('x-one', 'star', 'One-rep estimate', 'The weight you could probably lift once, judged from sets of 12 or fewer.', function (p) { return p.x.best.one; }, kg) +
        line('x-volume', 'gym', 'Total weight', 'Weight × reps, added up for each workout.', function (p) { return p.x.vol; }, kg) + line('x-reps', 'chart', 'Total reps', 'All your reps in each workout.', function (p) { return sum(p.x.s.filter(working).map(function (s) { return s.r || 0; })); }, cnt(' reps')) +
        line('x-time', 'clock', 'Longest time', 'Your longest set each time.', function (p) { return p.x.best.t; }, clock) + line('x-dist', 'pulse', 'Distance', 'The furthest each time.', function (p) { return p.x.best.m; }, function (v) { return v + ' km'; }) +
        leftCard() + '<section class="card" data-card="x-log"><header><h3>' + ui.icon('book') + ' Every time</h3></header><div class="loglist tall">' + pts.slice().reverse().map(function (p) { return '<div><b>' + D.fmt(p.d) + ' <small>' + p.x.s.map(function (s) { return esc(setText(l, s)) + (s.y === 'w' ? ' (warm-up)' : ''); }).join(', ') + (leftLine(p.x.s) ? '. ' + leftLine(p.x.s) : '') + '</small></b>' + O.dots('workoutlog', p.d, p.h.name + ' on ' + D.fmt(p.d)) + '</div>'; }).join('') + '</div></section>' :
        '<section class="card insight" data-card="x-none"><header><h3>No history yet</h3></header><p class="empty">Add it to a workout and its graphs start here.</p></section>') + '</div>';
  };
  LD.actions['gym-addthis'] = function (d) { lv.ex.push(entryFor(d.id, 3)); keep(); show(); U().toast(name(d.id) + ' added'); };

  /* ================= on other pages ================= */
  Y.startRow = function () {
    if (lv && !lv.edit) return '<div class="btnrow"><a class="btn primary" href="#/gym">' + U().icon('gym') + ' Back to your workout</a></div>';
    var id = upNext(), p = K.one(C.workouts.plans, id);
    return '<div class="btnrow"><button class="btn primary" data-act="gym-start" data-id="' + id + '" data-key="wo-start">' + U().icon('play') + ' Start ' + esc(p.name) + '</button></div>';
  };
  Y.doneLine = function (date) {
    var h = hist().filter(function (x) { return x.d === date; })[0];
    return '<div class="wodone"><span class="box">' + U().icon('check') + '</span><div><b>' + esc(h.name) + '</b><small>' + facts(h) + '</small></div><a class="btn sm ghost" href="#/gym/history">See it</a></div>';
  };
  /* the Workouts card on the dashboard: start one, see the week, or log one with a tap */
  Y.homeCard = function (date, isToday, week) {
    var s = S.state.settings, w = S.day(date).workout, kind = w ? w.kind : null, n = week.filter(function (d) { return S.day(d).workout; }).length, pips = '', running = lv && !lv.edit;
    for (var i = 0; i < Math.max(s.workoutsPerWeek, n); i++) pips += '<i' + (i < n ? ' class="on"' : '') + '></i>';
    var mus = muscles(exOf(since(7))), fill = function (m) { return B.ramp[lvl(mus[m] || 0, '7')]; };
    var one = function (k, yes, no) { return '<button class="btn ghost sm' + (kind === k ? ' on' : '') + '" aria-pressed="' + (kind === k) + '" data-act="workout" data-kind="' + k + '" data-date="' + date + '" data-key="wo-' + k + '">' + (kind === k ? yes : no) + '</button>'; };
    var p = K.one(C.workouts.plans, G.nextPlan(date));
    return '<section class="card" data-card="workouts"><header><h3><a class="hlink" href="#/gym">' + U().icon('gym') + ' Workouts<span class="chev">›</span></a></h3></header>' +
      '<div class="homegym"><div><div class="worow"><span class="pips">' + pips + '</span></div><p class="hg1">' + n + ' of ' + s.workoutsPerWeek + ' this week</p>' +
      '<p class="sub">' + (running ? 'You have one running now.' : w && w.log ? 'Done for ' + (isToday ? 'today' : 'this day') + '. Nice work.' : p.focus ? 'Next up: <b>' + esc(p.name) + '</b>. ' + esc(p.focus) + (p.exercises.length ? ', about ' + est(p.exercises) + ' minutes.' : '.') : p.exercises.length ? (isToday ? 'Next up: ' : '') + p.exercises.slice(0, 5).map(function (e) { return esc(e.name); }).join(', ') + '.' : 'Next up: ' + esc(p.name) + '.') + '</p></div>' +
      '<a class="exbody" href="#/gym" aria-label="Muscles worked in the last 7 days">' + B.svg('front', { fill: fill }) + B.svg('back', { fill: fill }) + '</a></div>' +
      (w && w.log ? (running ? Y.startRow() : '') + Y.doneLine(date) : (isToday ? Y.startRow() : '') + '<div class="btnrow">' + one('full', 'Full session logged', 'Log a full one') + one('min', '10 minutes logged', 'Log 10 minutes') + '</div>' +
        '<p class="hint">' + (kind ? 'Tap again to undo.' : 'Already done one? Log it with one tap. A short one still counts.') + '</p>') + '</section>';
  };
  Y.moveCard = function () {
    var x = exOf(since(7)), mus = muscles(x), fill = function (m) { return B.ramp[lvl(mus[m] || 0, '7')]; }, done = S.day(D.today()).workout;
    return '<section class="card span2" data-card="session"><header><h3><a class="hlink" href="#/gym">' + U().icon('gym') + ' Workouts<span class="chev">›</span></a></h3></header><div class="mvgym"><div><p class="sub">Sets, weights, timers, muscles and graphs have their own page.</p>' + (done && done.log ? Y.doneLine(D.today()) : Y.startRow()) + '<div class="btnrow"><a class="btn ghost" href="#/gym">Open Workouts</a></div></div><div class="exbody" role="img" aria-label="Muscles worked in the last 7 days">' + B.svg('front', { fill: fill }) + B.svg('back', { fill: fill }) + '</div></div></section>';
  };
  Y.settingsCard = function () {
    var g = gym(), sw = switchOne;
    return '<section class="card" id="gymset"><header><h3>' + U().icon('gym') + ' Workouts</h3></header>' +
      sw('one', 'Show one exercise at a time', 'A big picture and one set to think about. Off shows the whole list.') + '<p class="grp">Timers</p>' + timerFields() + fields(pickOne('rest', 'Rest for exercises that do not say', restOpts.slice(1), true)) + sw('awake', 'Keep the screen on during a workout', 'On phones that allow it.') +
      '<p class="grp">Equipment I have</p><div class="chips wrap">' + Object.keys(C.equipment).filter(function (k) { return k !== 'bodyweight'; }).map(function (k) { var on = g.have.indexOf(k) >= 0; return '<button class="chip' + (on ? ' on' : '') + '" data-act="gym-have" data-v="' + k + '" aria-pressed="' + on + '">' + C.equipment[k] + '</button>'; }).join('') + '</div><p class="hint">Used for “What I have” and for swap suggestions.</p>' +
      '<p class="grp">Go easy on</p><div class="chips wrap">' + Object.keys(C.muscles).map(function (k) { var on = (g.easy || []).indexOf(k) >= 0; return '<button class="chip' + (on ? ' on' : '') + '" data-act="gym-easy" data-v="' + k + '" aria-pressed="' + on + '">' + C.muscles[k] + '</button>'; }).join('') + '</div><p class="hint">Exercises that load these get a small note and are left out of swap suggestions. Nothing is blocked.</p></section>';
  };
  LD.actions['gym-have'] = function (d) { var h = gym().have, i = h.indexOf(d.v); gym().have = i < 0 ? h.concat([d.v]) : h.filter(function (x) { return x !== d.v; }); S.save(); U().render(); };
  LD.actions['gym-easy'] = function (d) { var h = gym().easy || [], i = h.indexOf(d.v); gym().easy = i < 0 ? h.concat([d.v]) : h.filter(function (x) { return x !== d.v; }); S.save(); U().render(); };
  Y.kit = { sound: sound, chime: chime, howTo: howTo, card: card, hist: hist };
  var earlier2 = LD.onChange;
  LD.onChange = function (el, d) { if (!d.gset) return earlier2(el, d); if (d.gset === 'one') gym().view = el.checked ? 'one' : 'list'; else gym()[d.gset] = el.type === 'checkbox' ? el.checked : d.gset === 'snd' || d.gset === 'vol' || el.value === '' ? el.value : +el.value; S.save(); U().render(); return true; };
})();
