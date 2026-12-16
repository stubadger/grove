/* Grove 2: the dashboard pieces, time-of-day pages, trackers, Easy day, focus sessions and the bank and shop.
   Loads after stats.js and before app.js. Helpers from app.js (LD.ui) are only read when a function here runs.

   Data it uses (all inside the synced day and settings records, so the Google script never changes):
     day.vals[trackerId]  a tracker's number for the day (time trackers: minutes after midnight)
     day.at[habitId]      when a habit was ticked, minutes after midnight (past 24:00 after midnight)
     day.easy             1 on an Easy day
     day.focus[]          focus sessions { s: start, m: minutes, ok: 1 harvested / 0 wilted, l: label, p: plant }
     day.buys[]           purchases { id, c: cost, k: decor | plant | treat, n: name }
     settings.minimum, owned, cost, chart, focus, custom.trackers, custom.treats
   The focus session that is running lives on this device only (localStorage 'grove.focus'). */
(function () {
  'use strict';
  var C = LD.config, S = LD.store, G = LD.game, D = LD.date, CH = LD.charts, P = LD.plants;
  var esc = CH.esc, num = CH.num, L = LD.life = {};
  var U = function () { return LD.ui; };
  var pct = function (v) { return v == null ? '–' : Math.round(v * 100) + '%'; };
  var avg = function (a) { return a.length ? a.reduce(function (x, y) { return x + y; }, 0) / a.length : null; };
  var short = { day: 'numeric', month: 'short' };
  var GROUP_SKY = { morning: 'dawn', day: 'day', evening: 'dusk' };
  var GROUP_SPAN = { morning: [300, 780], day: [660, 1140], evening: [1020, 1620] };
  var FREE_PLANTS = ['fern', 'pine', 'berry', 'mushroom', 'bluebell', 'foxglove', 'reed'];
  var FOCUS_PLANTS = ['sunflower', 'bluebell', 'foxglove', 'berry', 'mushroom', 'fern'];
  var groupById = {}; C.groups.forEach(function (g) { groupById[g.id] = g; });

  function firstDay() {
    var keys = Object.keys(S.state.days).sort(), s = S.state.startDate;
    return keys.length && keys[0] < s ? keys[0] : s;
  }
  function daysSoFar(maxN) {
    var t = D.today(), n = Math.max(1, Math.min(maxN || 400, D.diff(t, firstDay()) + 1));
    return D.range(t, n);
  }
  /* a chart wider than the screen, scrolled to today; swipe or scroll sideways for older days */
  function wide(minW, fn) {
    return '<div class="scrollx">' + U().chart(fn).replace('class="chart"', 'class="chart" style="min-width:' + Math.round(minW) + 'px"') + '</div>';
  }
  L.wide = wide;

  /* ================= things already earned stay yours when the shop opens ================= */
  L.migrate = function (st) {
    var s = S.state.settings;
    if (s.shopFrom != null) return;
    P.decor.forEach(function (d) { if (d.level && d.level <= st.level) s.owned[d.id] = true; });
    for (var a in s.plants) s.owned[s.plants[a]] = true;
    s.shopFrom = st.level;
    S.save();
  };
  L.plantOK = function (id) { return FREE_PLANTS.indexOf(id) >= 0 || S.owns(id); };

  /* ================= a time of day: how much of its list was done ================= */
  L.groupDay = function (gid, date) {
    if (G.dayPct(date) == null) return { done: 0, of: 0, pct: null };
    var day = S.day(date), hs = S.habitsFor(date).filter(function (h) { return h.group === gid; });
    var done = hs.filter(function (h) { return day.checks[h.id]; }).length;
    return { done: done, of: hs.length, pct: hs.length ? done / hs.length : null };
  };

  /* how many things were ticked, including habits since switched off or removed, so history never shrinks. null = nothing logged */
  L.groupCount = function (gid, date) {
    var day = S.state.days[date], st = S.state.settings, ck = (day && day.checks) || {};
    var n = C.habits.concat(st.custom.habits).filter(function (h) { return ck[h.id] && (st.group[h.id] || h.group) === gid; }).length;
    return n || (G.dayPct(date) == null ? null : 0);
  };
  var tasks = function (n) { n = Math.round(n * 10) / 10; return n.toLocaleString() + (n === 1 ? ' task' : ' tasks'); };
  var sum = function (a) { return a.reduce(function (x, y) { return x + (y || 0); }, 0); };
  var some = function (v) { return v != null; };
  L.tasks = tasks;

  /* The charts about how much got done, the same for a time of day, a section and everything together.
     o: word ('morning'; '' for everything), color, count(date) -> number or null, most (list size, optional), what (a line on what counts) */
  L.taskCharts = function (o) {
    var ui = U(), today = D.today(), days = daysSoFar(), perDay = days.map(o.count), kind = (o.word ? o.word + ' ' : ''), out = {};
    var name = o.word ? o.word.charAt(0).toUpperCase() + o.word.slice(1) : 'Everything', lab = days.map(function (d) { return D.fmt(d, short); }), full = days.map(function (d) { return D.fmt(d); });

    /* every day so far, scrolling sideways */
    var dax = CH.countAxis(Math.max.apply(null, perDay.concat([o.most || 1])));
    out.timeline = '<section class="card span2"><header><h3>' + ui.icon('clock') + ' Every day so far</h3></header><p class="sub">How many ' + kind + 'tasks you did each day. ' + (o.what ? o.what + ' ' : '') + 'Swipe sideways for older days. Blank days are simply blank.</p>' +
      wide(days.length * 18, function (w) {
        return CH.bars(w, { name: name, values: perDay, labels: lab, tips: full, color: o.color, max: dax.max, tickN: dax.n, fmt: tasks, axisRight: true });
      }) + ui.tableView({ head: ['Day', 'Tasks done'], rows: days.map(function (d, i) { return [full[i], perDay[i] == null ? 'Nothing logged' : String(perDay[i])]; }).reverse() }) + '</section>';

    /* the running total: it only ever climbs */
    var run = 0, totals = perDay.map(function (v) { run += v || 0; return run; }), tax = CH.countAxis(run * 1.15);   /* headroom, so the label sits above the line */
    out.total = ui.chartCard(ui.icon('sprout') + ' All your tasks added up', 'Every ' + kind + 'task since you started. It only goes up; steeper means a busier stretch.', function (w) {
      return CH.line(w, { name: name + ', tasks in total', values: totals, labels: lab, tips: full, color: o.color, max: tax.max, tickN: tax.n, fmt: tasks });
    }, { head: ['Day', 'Total so far'], rows: days.map(function (d, i) { return [full[i], totals[i].toLocaleString()]; }).reverse() });

    /* week by week */
    var weeks = []; for (var k = 11; k >= 0; k--) weeks.push(D.add(D.weekStart(today), -7 * k));
    var wc = weeks.map(function (ws) { return D.range(D.add(ws, 6), 7).filter(function (d) { return d <= today; }).map(o.count).filter(some); });
    var wv = wc.map(function (vs) { return vs.length ? sum(vs) : null; }), wax = CH.countAxis(Math.max.apply(null, wv.concat([1])));
    var wname = function (x, i) { return i === weeks.length - 1 ? 'This week so far' : 'Week of ' + D.fmt(x, short); };
    out.weekly = ui.chartCard(ui.icon('peak') + ' Week by week', 'All the ' + kind + 'tasks you did each week. The last bar is this week, still growing.', function (w) {
      return CH.bars(w, { name: name, values: wv, labels: weeks.map(function (x) { return D.fmt(x, short); }), tips: weeks.map(wname), color: o.color, max: wax.max, tickN: wax.n, fmt: tasks,
        extra: wc.map(function (vs) { return vs.length ? [vs.length + (vs.length === 1 ? ' day' : ' days'), 'logged'] : null; }) });
    }, { head: ['Week', 'Tasks done', 'Days logged'], rows: weeks.map(function (x, i) { return [wname(x, i), wv[i] == null ? 'Nothing logged' : String(wv[i]), String(wc[i].length)]; }).reverse() });

    /* by day of the week */
    var d84 = D.range(D.add(today, -1), 84);   /* today is still going, so it would pull its weekday down */
    if (!d84.some(function (d) { return o.count(d) != null; })) d84 = [today];
    var wd = [0, 1, 2, 3, 4, 5, 6].map(function (k) {
      var vs = d84.filter(function (d) { return D.dow(d) === k; }).map(o.count).filter(some);
      return { name: D.dayNames[k].slice(0, 3), v: avg(vs) || 0, n: vs.length };
    });
    var rim = Math.max(2, 2 * Math.ceil(Math.max.apply(null, wd.map(function (x) { return x.v; })) / 2));
    out.weekday = ui.chartCard(ui.icon('star') + ' By day of the week', 'Tasks on a typical day, from the days you logged in the last twelve weeks. Further out means more.', function (w) {
      return CH.radar(w, { name: name + ', tasks by weekday', color: o.color, axes: wd, max: rim, fmt: function (v) { return String(Math.round(v * 10) / 10); }, note: 'tasks on a typical day' });
    }, { head: ['Day', 'Tasks on a typical day', 'Days logged'], rows: wd.map(function (x) { return [x.name, x.n ? String(Math.round(x.v * 10) / 10) : '–', String(x.n)]; }) });
    return out;
  };
  /* the same set for a section's page */
  L.areaTasks = function (a) {
    var what = { move: 'Each habit, workout, movement break and step goal you reach counts as one.', upkeep: 'Each habit and chore counts as one.', food: 'Each habit and chore counts as one.', study: 'Each habit and harvested focus session counts as one.' }[a.id];
    return L.taskCharts({ word: a.kind === 'tasks' ? '' : a.name.toLowerCase(), color: a.color, what: what, count: function (d) { return G.tasks(a.id, d); } });
  };
  /* tasks over the last n days next to the n days before. up is null until the earlier stretch has something in it. */
  L.taskSpan = function (areaId, n) {
    var t = D.today(), get = function (end) { return D.range(end, n).map(function (d) { return G.tasks(areaId, d); }).filter(some); }, now = get(t), was = get(D.add(t, -n));
    return { n: sum(now), logged: now.length, up: now.length && was.length ? sum(now) - sum(was) : null };
  };
  L.upText = function (up, span, none) { return up == null ? none : up > 0 ? '▲ ' + up + ' on the ' + span : up < 0 ? '▼ ' + (-up) + ' on the ' + span + ', today still open' : 'Level with the ' + span; };

  /* ================= trackers: the controls on a card ================= */
  function hhmm(m) { m = ((Math.round(m) % 1440) + 1440) % 1440; var h = Math.floor(m / 60), x = m % 60; return (h < 10 ? '0' : '') + h + ':' + (x < 10 ? '0' : '') + x; }
  function unitOf(t) { return t.unit ? (t.unit === '$' ? '$' : ' ' + t.unit) : ''; }
  function showVal(t, v) {
    if (v == null) return '–';
    if (t.kind === 'time') return CH.clock(v);
    if (t.kind === 'scale') return v + ' of 5';
    var n = Math.round(v * 10) / 10;
    return t.unit === '$' ? '$' + n.toLocaleString() : n.toLocaleString() + unitOf(t);
  }
  L.showVal = showVal;
  L.trackerRow = function (t, date) {
    var v = S.val(date, t.id), a = LD.areaById[t.area], id = t.id, ctl = '', base = ' data-id="' + id + '" data-date="' + date + '"';
    if (t.kind === 'scale') {
      for (var k = 1; k <= 5; k++) ctl += '<button class="sv' + (v === k ? ' on' : '') + '" data-act="val"' + base + ' data-v="' + k + '" aria-pressed="' + (v === k) + '" aria-label="' + esc(S.text(t)) + ': ' + k + ' of 5" data-key="tv-' + id + '-' + k + '">' + k + '</button>';
      ctl = '<span class="scl">' + ctl + '</span>';
    } else if (t.kind === 'count') {
      ctl = '<span class="cnt"><button data-act="valstep"' + base + ' data-d="-1" aria-label="One less" data-key="tv-' + id + '-m"' + (v ? '' : ' disabled') + '>−</button><b>' + (v || 0) + (t.goal ? '<small>/' + t.goal + '</small>' : '') + '</b>' +
        '<button data-act="valstep"' + base + ' data-d="1" aria-label="One more: ' + esc(S.text(t)) + '" data-key="tv-' + id + '-p">+</button></span>';
    } else if (t.kind === 'time') {
      ctl = '<span class="tin"><input type="time" value="' + (v != null ? hhmm(v) : '') + '" data-val="' + id + '" data-date="' + date + '" data-kind="time" aria-label="' + esc(S.text(t)) + '" data-key="tv-' + id + '">' +
        (v == null ? '<button class="btn sm ghost" data-act="valnow"' + base + ' data-key="tv-' + id + '-now">Now</button>' : '') + '</span>';
    } else {
      ctl = '<span class="tin">' + (t.unit === '$' ? '<i>$</i>' : '') + '<input type="number" inputmode="decimal" min="0" max="' + (t.max || 100000) + '" step="' + (t.step || 1) + '" value="' + (v != null ? v : '') + '" placeholder="–" data-val="' + id + '" data-date="' + date + '" aria-label="' + esc(S.text(t)) + '" data-key="tv-' + id + '">' +
        (t.unit && t.unit !== '$' ? '<i>' + esc(t.unit) + '</i>' : '') + '</span>';
    }
    return '<div class="trk' + (v != null ? ' set' : '') + '"><span class="tn">' + esc(S.text(t)) + (t.kind === 'scale' && t.lo ? '<small>1 ' + esc(t.lo) + ' · 5 ' + esc(t.hi) + '</small>' : '') + '</span>' + ctl +
      (a ? '<span class="dot" style="background:' + a.color + '" title="' + a.name + '"></span>' : '') + LD.options.dots('trackers', id, S.text(t)) + '</div>';
  };
  L.trackersFor = function (gid, date) {
    var ts = S.trackers(gid);
    return ts.length ? '<div class="trks">' + ts.map(function (t) { return L.trackerRow(t, date); }).join('') + '</div>' : '';
  };
  function clampVal(t, v) {
    if (v == null) return null;
    if (t.kind === 'time') return v < S.state.settings.dayStartsHour * 60 ? v + 1440 : v;   /* just after midnight belongs to the night before */
    return Math.max(0, Math.min(t.max || 100000, v));
  }
  LD.actions.val = function (d, e) {
    var t = S.tracker(d.id), v = +d.v;
    U().view.pop = 'tv-' + d.id + '-' + d.v;
    U().act(function () { S.setVal(d.date, d.id, S.val(d.date, d.id) === v ? null : clampVal(t, v)); }, e);
  };
  LD.actions.valstep = function (d, e) {
    var t = S.tracker(d.id), v = (S.val(d.date, d.id) || 0) + (+d.d);
    U().act(function () { S.setVal(d.date, d.id, v > 0 ? clampVal(t, v) : null); }, e);
  };
  LD.actions.valnow = function (d, e) {
    var n = new Date(), t = S.tracker(d.id);
    U().act(function () { S.setVal(d.date, d.id, clampVal(t, n.getHours() * 60 + n.getMinutes())); }, e);
  };

  /* changes from inputs on these pages; anything else goes on to the earlier handlers */
  var earlier = LD.onChange;
  LD.onChange = function (el, d) {
    if (d.val !== undefined) {
      var t = S.tracker(d.val), raw = el.value, v = null;
      if (!t) return true;
      if (d.kind === 'time') { if (/^\d\d:\d\d$/.test(raw)) { var p = raw.split(':'); v = +p[0] * 60 + +p[1]; } }
      else if (raw !== '') { v = parseFloat(raw); if (isNaN(v) || v < 0) { U().render(); return true; } }
      U().act(function () { S.setVal(d.date, d.val, clampVal(t, v)); }, { target: el });
      return true;
    }
    if (d.chartType !== undefined) { S.state.settings.chart[d.chartType] = el.value; S.save(); U().render(); return true; }
    if (d.minimum !== undefined) { S.toggleMinimum(d.minimum); U().render(); return true; }
    if (d.tgroup !== undefined) { S.state.settings.group[d.tgroup] = el.value; S.save(); U().render(); return true; }
    if (d.cost !== undefined) {
      var c = parseInt(el.value, 10);
      if (c >= 0 && c <= 100000) { S.state.settings.cost[d.cost] = c; S.save(); }
      U().render(); return true;
    }
    if (d.focusSet !== undefined) {
      S.state.settings.focus[d.focusSet] = el.type === 'checkbox' ? el.checked : el.type === 'number' || /^\d+$/.test(el.value) ? +el.value : el.value;
      S.save(); U().render(); return true;
    }
    return earlier ? earlier(el, d) : false;
  };

  /* ================= Easy day ================= */
  L.easySwitch = function (date) {
    var on = S.isEasy(date);
    return '<button class="easysw' + (on ? ' on' : '') + '" data-act="easy" data-date="' + date + '" aria-pressed="' + on + '" title="Show only the bare minimum today">' +
      '<span class="knob"></span><span>Easy day</span></button>';
  };
  LD.actions.easy = function (d) {
    var date = d.date || D.today(), on = !S.isEasy(date);
    S.setEasy(date, on); U().view.showAll = false;
    U().render(); window.scrollTo(0, 0);
    U().toast(on ? 'Easy day. Just the basics, and they count as a full day.' : 'Back to the full list.');
  };
  L.easyBoard = function (date, st) {
    var hs = S.minimum(), day = S.day(date), done = hs.filter(function (h) { return day.checks[h.id]; }).length, all = hs.length && done === hs.length;
    return '<section class="card easycard' + (all ? ' complete' : '') + '"><header><h3>' + U().icon('leaf') + ' Just the basics</h3><span class="count">' + (all ? 'All done' : done + '/' + hs.length) + '</span></header>' +
      '<p class="sub">' + (all ? 'That is the day looked after. Anything more is a bonus, not a debt.' : 'An easy day still counts. Finish these and it is a full day, with +' + S.xp('easyDone') + ' XP on top.') + '</p>' +
      (hs.length ? '<div class="ticks big">' + hs.map(function (h) { return U().tickRow(h, date, 'e-'); }).join('') + '</div>' : '<p class="empty">Nothing is in the basics yet. Choose them in Settings.</p>') +
      '<div class="btnrow"><button class="btn ghost sm" data-act="easy" data-date="' + date + '">Back to the full list</button><a class="btn ghost sm" href="#/settings/easy">Change the basics</a>' +
      '<button class="btn ghost sm" data-act="showall">Show everything anyway</button></div></section>';
  };
  LD.actions.showall = function () { U().view.showAll = true; U().render(); };

  /* ================= dashboard tiles for each part of life ================= */
  function spark(vals, color) {
    var w = 112, h = 26, n = vals.length, bw = w / n, s = '';
    vals.forEach(function (v, i) {
      var bh = v == null ? 2 : Math.max(2, v * (h - 2));
      s += '<rect x="' + (i * bw + 1).toFixed(1) + '" y="' + (h - bh).toFixed(1) + '" width="' + Math.max(1, bw - 2).toFixed(1) + '" height="' + bh.toFixed(1) + '" rx="1.2" fill="' + (v == null ? 'var(--grid)' : color) + '"' + (v == null ? '' : ' opacity="' + (0.45 + 0.55 * v).toFixed(2) + '"') + '/>';
    });
    return '<svg class="spark" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '" aria-hidden="true">' + s + '</svg>';
  }
  L.lifeTiles = function (st) {
    var days = D.range(D.today(), 14), wk = D.range(D.today(), 7), out = '';
    S.areas().forEach(function (a) {
      var Lv = G.level(st.areaXP[a.id] || 0, C.xp.areaBase), vals, sub;
      var raw = days.map(function (d) { return G.tasks(a.id, d); }), top = Math.max.apply(null, raw.concat([1])), n7 = sum(raw.slice(-7)), any7 = raw.slice(-7).some(some);
      vals = raw.map(function (v) { return v == null ? null : v / top; });   /* bars are tasks, scaled to this section's busiest day */
      sub = a.id === 'study' ? (function () { var m = 0; wk.forEach(function (d) { S.focusOn(d).forEach(function (f) { if (f.ok) m += f.m; }); }); return m ? m + ' focus min this week' : 'No focus yet this week'; })()
        : any7 ? tasks(n7) + ' in 7 days' : 'Nothing logged this week';
      out += '<div class="ltw"><a class="lifetile" href="#/' + a.id + '" style="--c:' + a.color + '"><span class="lp">' + P.single(S.plantOf(a), G.stage(Lv), 54) + '</span>' +
        '<span class="lt"><b>' + a.name + '</b><small>Level ' + Lv + ' · ' + sub + '</small>' + spark(vals, a.color) + '</span></a>' + LD.options.dots('areas', a.id, a.name) + '</div>';
    });
    out += '<a class="lifetile shop" href="#/shop"><span class="lp coin">' + U().icon('coin') + '</span><span class="lt"><b>Bank</b><small>' + num(st.bank) + ' XP to spend</small><span class="tl2">Treats, decorations and plants</span></span></a>';
    var off = C.areas.filter(function (a) { return !a.removed && !S.isOn('areas', a); });
    if (off.length) out += '<a class="lifetile add" href="#/settings/sections"><span class="lp">+</span><span class="lt"><b>More of life</b><small>' + off.map(function (a) { return a.name; }).join(', ') + '</small><span class="tl2">Switch one on in Settings</span></span></a>';
    return '<div class="lifegrid">' + out + '</div>';
  };

  /* ================= a time-of-day page: Morning, Through the day, Evening ================= */
  function groupPage(gid, st) {
    var g = groupById[gid], ui = U(), today = D.today(), all = S.allHabits().filter(function (h) { return h.group === gid && S.isOn('habits', h) && S.isOn('areas', LD.areaById[h.area]); });
    var last28 = D.range(today, 28), color = gid === 'morning' ? '#c98500' : gid === 'day' ? '#199e70' : '#3987e5';
    var head = '<section class="hero pagebanner"><div class="scene" data-scene="' + GROUP_SKY[gid] + '" data-mode="banner" data-area="-"></div>' +
      '<div class="herotop"><div class="ph-main"><p class="eyebrow">Time of day</p><h1 class="withdots"><span>' + g.name + '</span>' + LD.options.dots('groups', gid, g.name) + '</h1><p class="blurb">' + all.length + ' habits and ' + S.trackers(gid).length + ' trackers. Tick them here or on the dashboard; the charts below are their history.</p></div></div></section>';
    var gd = last28.map(function (d) { return L.groupDay(gid, d).pct; }).filter(function (v) { return v != null; });
    var count = function (d) { return L.groupCount(gid, d); }, wk = D.range(today, 7).map(count).filter(some), c28 = last28.map(count).filter(some);
    var rates = all.map(function (h) {
      var sched = last28.filter(function (d) { return S.scheduled(h, d) && G.dayPct(d) != null; }), done = sched.filter(function (d) { return S.day(d).checks[h.id]; }).length;
      return { h: h, v: sched.length ? done / sched.length : 0, n: done, of: sched.length };
    }).sort(function (a, b) { return b.v - a.v; });
    var full = last28.filter(function (d) { var r = L.groupDay(gid, d); return r.of && r.done === r.of; }).length;
    var tiles = '<div class="tiles">' + ui.tile('Last 7 days', String(sum(wk)), wk.length ? 'tasks done, about ' + Math.round(avg(wk) * 10) / 10 + ' a day' : 'tasks done') + ui.tile('Last 28 days', String(sum(c28)), gd.length ? 'tasks done, ' + pct(avg(gd)) + ' of the list' : 'tasks done') +
      ui.tile('Whole list done', String(full), 'days in the last 28') + ui.tile('Most steady', rates.length ? pct(rates[0].v) : '–', rates.length ? esc(U().txt(rates[0].h)) : '') + '</div>';

    var todayCard = '<section class="card"><header><h3>' + ui.icon(g.icon) + ' Today</h3></header><div class="ticks">' + S.habitsFor(today).filter(function (h) { return h.group === gid; }).map(function (h) { return ui.tickRow(h, today, 'gp-'); }).join('') + '</div>' +
      L.trackersFor(gid, today) + '</section>';

    /* 1. how much got done: every day, the running total, week by week and by weekday */
    var tc = L.taskCharts({ word: gid === 'day' ? 'daytime' : g.name.toLowerCase(), color: color, count: count, most: all.length });

    /* 2. calendar */
    var heat = ui.chartCard(ui.icon('leaf') + ' Calendar', 'Each square is a day; brighter means more of the list.', function (w) {
      return CH.heat(w, { name: g.name + ' calendar', end: today, weeks: Math.max(8, Math.min(26, Math.floor((w - 24) / 23))), get: function (d) {
        var r = L.groupDay(gid, d);
        return { v: r.pct, t: D.fmt(d), r: r.pct == null ? [['Nothing logged', '']] : [[r.done + ' of ' + r.of, 'done', CH.ramp[3]]] };
      } });
    }, null, '<div class="legend scale"><span>Less</span><span>' + CH.ramp.map(function (c) { return '<i style="background:' + c + '"></i>'; }).join('') + '</span><span>More</span></div>');

    /* 3. each habit, each day */
    var grid = all.length ? ui.chartCard(ui.icon('check') + ' Each habit, each day', 'The last four weeks. Outlined squares are days a habit is not set for.', function (w) {
      var dts = D.range(today, w < 520 ? 14 : 28);
      return CH.grid(w, { name: g.name + ' habit grid', dates: dts, color: color, rows: all.map(function (h) {
        return { label: U().txt(h), cells: dts.map(function (d) { return !S.scheduled(h, d) ? null : !!S.day(d).checks[h.id]; }) };
      }) });
    }, { head: ['Habit', 'Days done (28)'], rows: rates.map(function (r) { return [U().txt(r.h), r.n + ' of ' + r.of]; }) }) : '';

    /* 4. what time things really happen */
    var rows = all.map(function (h) {
      var pts = [];
      D.range(today, 60).forEach(function (d) { var x = S.state.days[d]; if (x && x.at && x.at[h.id] != null) pts.push({ m: x.at[h.id], d: d }); });
      return { label: U().txt(h), pts: pts };
    }).filter(function (r) { return r.pts.length; });
    var span = GROUP_SPAN[gid].slice();
    rows.forEach(function (r) { r.pts.forEach(function (p) { span[0] = Math.min(span[0], Math.floor(p.m / 60) * 60); span[1] = Math.max(span[1], Math.ceil(p.m / 60) * 60); }); });
    var times = rows.length ? ui.chartCard(ui.icon('clock') + ' When you tick them', 'Each dot is a day, at the time you ticked it. The white mark is the usual time.', function (w) {
      return CH.times(w, { name: 'Times habits were ticked', rows: rows, from: span[0], to: span[1], color: color });
    }, { head: ['Habit', 'Times'], rows: rows.map(function (r) { return [r.label, r.pts.map(function (p) { return CH.clock(p.m); }).join(', ')]; }) }) :
      '<section class="card"><header><h3>' + ui.icon('clock') + ' When you tick them</h3></header><p class="empty">From today, Grove notes the time you tick each habit. After a few days this shows when things really happen.</p></section>';

    /* 5. the steadiest habits: one habit against its own days, so a share is the fair measure */
    var hb = rates.length ? ui.chartCard(ui.icon('list') + ' Habit by habit', 'Share of logged days each one was done, last 28 days.', function (w) {
      return CH.hbars(w, { name: 'Habit rates', color: color, max: 1, fmt: pct, rows: rates.map(function (r) { return { label: U().txt(r.h), v: r.v, note: r.n + ' of ' + r.of + ' days' }; }) });
    }) : '';

    var trk = S.trackers(gid).map(function (t) { return L.trackerCard(t); }).join('');
    return head + tiles + '<div class="cards">' + todayCard + heat + tc.timeline + tc.total + tc.weekly + grid + times + tc.weekday + hb + trk + '</div>';
  }
  C.groups.forEach(function (g) { LD.pages['g/' + g.id] = function (st) { return groupPage(g.id, st); }; });

  /* ================= one tracker's chart, in the form the owner chose ================= */
  var FORMS = {
    time:   [['clock', 'Time each day'], ['week', 'Weekly average'], ['heat', 'Calendar']],
    scale:  [['scale', 'Squares'], ['line', 'Line'], ['heat', 'Calendar'], ['week', 'Weekly average']],
    count:  [['bars', 'Bars'], ['line', 'Line'], ['heat', 'Calendar'], ['week', 'Weekly average']],
    number: [['line', 'Line'], ['bars', 'Bars'], ['heat', 'Calendar'], ['week', 'Weekly average']]
  };
  L.trackerCard = function (t) {
    var ui = U(), forms = FORMS[t.kind] || FORMS.number, form = S.state.settings.chart[t.id], a = LD.areaById[t.area], color = a ? a.color : '#c98500', today = D.today();
    if (!forms.some(function (f) { return f[0] === form; })) form = forms[0][0];
    var dts = D.range(today, 42), vals = dts.map(function (d) { return S.val(d, t.id); }), got = vals.filter(function (v) { return v != null; });
    var pick = '<label class="chartpick">Show as <select data-chart-type="' + t.id + '" data-key="ct-' + t.id + '">' + forms.map(function (f) { return '<option value="' + f[0] + '"' + (f[0] === form ? ' selected' : '') + '>' + f[1] + '</option>'; }).join('') + '</select></label>';
    var last7 = D.range(today, 7).map(function (d) { return S.val(d, t.id); }).filter(function (v) { return v != null; });
    var sub = got.length ? 'Last 7 days: ' + (last7.length ? 'average ' + showVal(t, Math.round(avg(last7) * 10) / 10) : 'nothing logged') + '. Logged on ' + got.length + ' of the last 42 days.' : 'Nothing logged yet. Fill it in on the dashboard and this fills in.';
    var name = S.text(t), lab = dts.map(function (d) { return D.fmt(d, short); }), tips = dts.map(function (d) { return D.fmt(d); });
    var fn = function (w) {
      if (form === 'clock') return CH.clockline(w, { name: name, values: vals, labels: lab, tips: tips, color: color, goal: t.id === 'wake' ? toMin(S.state.settings.wake) : null, goalLabel: 'Wake target' });
      if (form === 'scale') { var n = w < 520 ? 21 : 42; return CH.scale(w, { name: name, values: vals.slice(-n), labels: lab.slice(-n), tips: tips.slice(-n), lo: t.lo, hi: t.hi }); }
      if (form === 'heat') {
        var mx = t.kind === 'scale' ? 5 : t.goal || Math.max.apply(null, got.concat([1])), mn = t.kind === 'time' ? Math.min.apply(null, got.concat([1440])) : 0;
        return CH.heat(w, { name: name + ' calendar', end: today, weeks: Math.max(8, Math.min(26, Math.floor((w - 24) / 23))), get: function (d) {
          var v = S.val(d, t.id);
          return { c: t.kind === 'scale' && v != null ? CH.levels[v - 1] : null, v: v == null ? null : t.kind === 'time' ? Math.max(0.15, 1 - (v - mn) / 240) : Math.min(1, v / mx), t: D.fmt(d), r: [[showVal(t, v), name, t.kind === 'scale' && v != null ? CH.levels[v - 1] : color]] };
        } });
      }
      if (form === 'week') {
        var weeks = []; for (var k = 11; k >= 0; k--) weeks.push(D.add(D.weekStart(today), -7 * k));
        var wv = weeks.map(function (ws) { var vs = D.range(D.add(ws, 6), 7).map(function (d) { return S.val(d, t.id); }).filter(function (v) { return v != null; }); return vs.length ? Math.round(avg(vs) * 10) / 10 : null; });
        if (t.kind === 'time') return CH.clockline(w, { name: name + ' weekly', values: wv, labels: weeks.map(function (x) { return D.fmt(x, short); }), color: color });
        return CH.bars(w, { name: name + ' weekly average', values: wv, labels: weeks.map(function (x) { return D.fmt(x, short); }), tips: weeks.map(function (x) { return 'Week of ' + D.fmt(x, short); }), color: color, goal: t.goal, goalLabel: 'Goal', unit: unitOf(t), max: t.kind === 'scale' ? 5 : null });
      }
      var n2 = w < 520 ? 21 : 42, o = { name: name, values: vals.slice(-n2), labels: lab.slice(-n2), tips: tips.slice(-n2), color: color, goal: t.goal, goalLabel: 'Goal', unit: unitOf(t), max: t.kind === 'scale' ? 5 : null, fmt: function (v) { return showVal(t, v); } };
      return form === 'bars' ? CH.bars(w, o) : CH.line(w, o);
    };
    return ui.chartCard(ui.icon('pulse') + ' ' + esc(name), sub, fn, { head: ['Day', name], rows: dts.slice().reverse().filter(function (d) { return S.val(d, t.id) != null; }).map(function (d) { return [D.fmt(d), showVal(t, S.val(d, t.id))]; }) }, pick).replace('<section class="card', '<section data-card="t-' + t.id + '" data-item="trackers:' + t.id + '" class="card');
  };
  L.forms = FORMS;
  function toMin(hm) { var p = String(hm || '').split(':'); return p.length === 2 ? +p[0] * 60 + +p[1] : null; }

  /* extra cards for a section page: its trackers, and focus for Study */
  L.areaExtras = function (a) {
    var out = S.trackers().filter(function (t) { return t.area === a.id; }).map(L.trackerCard).join('');
    if (a.id === 'study') out = L.focusPanel(true) + out;
    return out;
  };

  /* ================= focus sessions ================= */
  var FK = 'grove.focus', ticker = null, armStop = false;
  function fget() { try { return JSON.parse(localStorage.getItem(FK)); } catch (e) { return null; } }
  function fset(o) { try { if (o) localStorage.setItem(FK, JSON.stringify(o)); else localStorage.removeItem(FK); } catch (e) {} }
  L.focus = function () {
    var f = fget();
    if (!f || !f.t0) return null;
    var el = Math.max(0, (Date.now() - f.t0) / 1000), tot = f.mins * 60, p = Math.min(1, el / tot);
    return { f: f, el: el, p: p, done: el >= tot, left: Math.max(0, tot - el), stage: el >= tot ? 5 : Math.min(4, Math.floor(p * 5)) };
  };
  function mmss(s) { s = Math.ceil(s); var m = Math.floor(s / 60), x = s % 60; return (m >= 60 ? Math.floor(m / 60) + ':' + ((m % 60) < 10 ? '0' : '') + (m % 60) : m) + ':' + (x < 10 ? '0' : '') + x; }
  var STAGE_WORD = ['Seed in the soil', 'Sprouting', 'Leafing out', 'Growing tall', 'Budding', 'Ready to harvest'];
  function plantBox(fs, size) {
    return '<div class="fplant" data-fplant="' + fs.stage + '" data-size="' + size + '">' + P.single(fs.f.plant, fs.stage, size) + '</div>';
  }
  /* the focus card: on the dashboard, on the Study page, and at the top of the Focus page */
  L.focusPanel = function (onArea, big) {
    var ui = U(), fs = L.focus(), set = S.state.settings.focus, today = D.today(), todays = S.focusOn(today);
    var got = todays.filter(function (x) { return x.ok; }), mins = got.reduce(function (a, x) { return a + x.m; }, 0);
    var head = '<header><h3>' + ui.icon('sprout') + ' Focus</h3>' + (big ? '' : '<a class="more" href="#/focus">Open</a>') + '</header>';
    if (fs && fs.done) {
      return '<section class="card focuscard ready" data-fdone="1">' + head + '<div class="fwrap">' + plantBox(fs, big ? 200 : 110) + '<div class="fmeta"><b class="fbig">Ready to harvest</b>' +
        '<p class="sub">' + fs.f.mins + ' minutes of ' + esc(fs.f.label) + '. Well grown.</p><button class="btn primary" data-act="focus-harvest" data-key="f-harvest">Harvest ' + esc(P.names[fs.f.plant] || 'it') + ' · +' + Math.round(fs.f.mins * S.xp('focusPerMin')) + ' XP</button></div></div></section>';
    }
    if (fs) {
      return '<section class="card focuscard running" data-fdone="0">' + head + '<div class="fwrap">' + plantBox(fs, big ? 200 : 110) + '<div class="fmeta"><b class="fbig" data-fleft>' + mmss(fs.left) + '</b>' +
        '<p class="sub"><span data-fstage>' + STAGE_WORD[fs.stage] + '</span> · ' + esc(fs.f.label) + ', ' + fs.f.mins + ' minutes</p><div class="meter"><i data-fbar style="width:' + (fs.p * 100).toFixed(1) + '%"></i></div>' +
        '<button class="btn ghost sm" data-act="focus-stop" data-key="f-stop">' + (armStop ? 'Tap again: stop, and the plant wilts' : 'Stop early') + '</button>' +
        (set.strict ? '<p class="hint">Strict mode: leaving Grove for more than a minute wilts the plant.</p>' : '<p class="hint">You can leave Grove and come back; it keeps growing.</p>') + '</div></div></section>';
    }
    var lens = C.focus.lengths.map(function (m) { return '<button class="chip' + (m === set.mins ? ' on' : '') + '" data-act="focus-len" data-m="' + m + '" aria-pressed="' + (m === set.mins) + '">' + m + ' min</button>'; }).join('');
    var labels = (set.labels || C.focus.labels).map(function (l) { return '<button class="chip' + (l === set.label ? ' on' : '') + '" data-act="focus-label" data-l="' + esc(l) + '" aria-pressed="' + (l === set.label) + '">' + esc(l) + '</button>'; }).join('');
    if (big || onArea) { labels += '<button class="chip edit" data-act="opt-list" data-kind="labels">Edit names</button>'; lens += '<button class="chip edit" data-act="opt-list" data-kind="lengths">Edit times</button>'; }
    var plants = FOCUS_PLANTS.map(function (p) { return '<button class="chip pl' + (p === set.plant ? ' on' : '') + '" data-act="focus-plant" data-p="' + p + '" aria-pressed="' + (p === set.plant) + '" title="' + esc(P.names[p]) + '">' + P.single(p, 4, 34) + '</button>'; }).join('');
    return '<section class="card focuscard">' + head + '<p class="sub">Plant a seed and work. It grows while you do, and you harvest it at the end. Stop early and it wilts; nothing else is lost.</p>' +
      '<div class="chips">' + lens + '</div>' + (big || onArea ? '<div class="chips">' + labels + '</div><div class="chips plants">' + plants + '</div>' : '') +
      '<div class="btnrow"><button class="btn primary" data-act="focus-start" data-key="f-start">Plant and start · ' + set.mins + ' min</button></div>' +
      (got.length ? '<p class="hint">Today: ' + got.length + ' harvested, ' + mins + ' minutes.</p>' : '') + '</section>';
  };
  LD.actions['focus-len'] = function (d) { S.state.settings.focus.mins = +d.m; S.save(); U().render(); };
  LD.actions['focus-label'] = function (d) { S.state.settings.focus.label = d.l; S.save(); U().render(); };
  LD.actions['focus-plant'] = function (d) { S.state.settings.focus.plant = d.p; S.save(); U().render(); };
  LD.actions['focus-start'] = function () {
    var s = S.state.settings.focus, n = new Date();
    fset({ t0: Date.now(), mins: s.mins, label: s.label, plant: s.plant, date: D.today(), sm: D.hour() * 60 + n.getMinutes() });
    armStop = false; U().render(); startTicker();
    U().toast('Planted. ' + s.mins + ' minutes, starting now.');
  };
  function wilt(minutes, why) {
    var fs = L.focus(); if (!fs) return;
    if (minutes < 1) { fset(null); armStop = false; U().render(); U().toast('Stopped before it began. Nothing planted, nothing lost.'); return; }   /* a mis-tap */
    S.addFocus(fs.f.date, { s: fs.f.sm, m: Math.floor(minutes), ok: 0, l: fs.f.label, p: fs.f.plant });
    fset(null); armStop = false; U().render();
    U().toast(why || 'Stopped after ' + Math.floor(minutes) + ' minutes. The plant wilted, and that is all. A shorter one next time is fine too.');
  }
  LD.actions['focus-stop'] = function () {
    if (!armStop) { armStop = true; U().render(); setTimeout(function () { if (armStop) { armStop = false; U().render(); } }, 5000); return; }
    var fs = L.focus(); if (fs) wilt(fs.el / 60);
  };
  LD.actions['focus-harvest'] = function (d, e) {
    var fs = L.focus(); if (!fs || !fs.done) return;
    U().act(function () { S.addFocus(fs.f.date, { s: fs.f.sm, m: fs.f.mins, ok: 1, l: fs.f.label, p: fs.f.plant }); fset(null); }, e);
    U().toast('Harvested: ' + (P.names[fs.f.plant] || 'your plant') + '. ' + fs.f.mins + ' minutes of ' + fs.f.label + '.');
  };
  function startTicker() {
    if (ticker) return;
    ticker = setInterval(function () {
      var fs = L.focus();
      if (!fs) { clearInterval(ticker); ticker = null; return; }
      if (document.hidden) return;
      if (fs.done && document.querySelector('[data-fdone="0"]')) { U().render(); return; }
      Array.prototype.forEach.call(document.querySelectorAll('[data-fleft]'), function (el) { el.textContent = mmss(fs.left); });
      Array.prototype.forEach.call(document.querySelectorAll('[data-fbar]'), function (el) { el.style.width = (fs.p * 100).toFixed(1) + '%'; });
      Array.prototype.forEach.call(document.querySelectorAll('[data-fstage]'), function (el) { el.textContent = STAGE_WORD[fs.stage]; });
      Array.prototype.forEach.call(document.querySelectorAll('[data-fplant]'), function (el) {
        if (+el.dataset.fplant !== fs.stage) { el.dataset.fplant = fs.stage; el.innerHTML = P.single(fs.f.plant, fs.stage, +el.dataset.size); el.classList.remove('grow'); void el.offsetWidth; el.classList.add('grow'); }
      });
      if (location.hash === '#/focus') document.title = mmss(fs.left) + ' · Focus';
    }, 1000);
  }
  /* strict mode: away for more than a minute wilts the plant */
  document.addEventListener('visibilitychange', function () {
    var fs = L.focus(); if (!fs || fs.done) return;
    var f = fs.f;
    if (document.hidden) { f.away = Date.now(); fset(f); return; }
    if (f.away && S.state.settings.focus.strict && Date.now() - f.away > 60000 && (f.away - f.t0) / 60000 < f.mins) {
      wilt((f.away - f.t0) / 60000, 'You were away for a while, so this plant wilted (strict mode). Plant another whenever you are ready.');
      return;
    }
    delete f.away; fset(f);
  });
  if (fget()) startTicker();

  /* the Focus page: the timer, the harvest shelf, and charts */
  LD.pages.focus = function (st) {
    var ui = U(), today = D.today(), all = [];
    for (var d in S.state.days) (S.state.days[d].focus || []).forEach(function (x) { all.push({ d: d, x: x }); });
    all.sort(function (a, b) { return a.d < b.d ? -1 : 1; });
    var ok = all.filter(function (r) { return r.x.ok; }), minsAll = ok.reduce(function (a, r) { return a + r.x.m; }, 0);
    var wk = D.range(today, 7), wkMin = ok.filter(function (r) { return wk.indexOf(r.d) >= 0; }).reduce(function (a, r) { return a + r.x.m; }, 0);
    var tiles = '<div class="tiles">' + ui.tile('Harvested', String(ok.length), 'plants so far') + ui.tile('Focus time', minsAll >= 120 ? (Math.round(minsAll / 6) / 10) + ' h' : minsAll + ' min', 'all harvested sessions') +
      ui.tile('This week', wkMin + ' min', wkMin ? 'nicely done' : 'plant one when you are ready') + ui.tile('Finished', all.length ? pct(ok.length / all.length) : '–', 'of sessions started') + '</div>';
    /* the shelf: one of each harvested plant, with how many */
    var counts = {}; ok.forEach(function (r) { counts[r.x.p] = (counts[r.x.p] || 0) + 1; });
    var shelf = '<section class="card"><header><h3>' + ui.icon('star') + ' Harvest shelf</h3></header>' + (ok.length ? '<div class="shelf">' + Object.keys(counts).map(function (p) {
      return '<div class="jar">' + P.single(p, 5, 74) + '<b>' + counts[p] + '</b><small>' + esc(P.names[p] || p) + '</small></div>';
    }).join('') + '</div>' : '<p class="empty">Your first harvest goes here.</p>') + '</section>';
    var recent = all.slice().reverse().slice(0, 12), log = recent.length ? '<section class="card"><header><h3>' + ui.icon('list') + ' Recent focus sessions</h3></header><div class="loglist">' + recent.map(function (r) {
      var i = S.state.days[r.d].focus.indexOf(r.x);
      return '<div><b>' + esc(r.x.l) + ' <small>' + r.x.m + ' min, ' + (r.x.ok ? 'harvested' : 'wilted') + '</small></b><span>' + D.fmt(r.d) + '</span>' + LD.options.dots('focuslog', r.d + '|' + i, r.x.l + ' on ' + D.fmt(r.d)) + '</div>';
    }).join('') + '</div></section>' : '';
    var days = daysSoFar(), byDay = {}, wiltDay = {};
    all.forEach(function (r) { if (r.x.ok) byDay[r.d] = (byDay[r.d] || 0) + r.x.m; else wiltDay[r.d] = (wiltDay[r.d] || 0) + 1; });
    var color = LD.areaById.study.color;
    var timeline = '<section class="card span2"><header><h3>' + ui.icon('clock') + ' Minutes, every day so far</h3></header><p class="sub">Harvested focus minutes. Swipe sideways for older days.</p>' +
      wide(days.length * 18, function (w) { return CH.bars(w, { name: 'Focus minutes each day', values: days.map(function (x) { return byDay[x] || null; }), labels: days.map(function (x) { return D.fmt(x, short); }), tips: days.map(function (x) { return D.fmt(x); }), color: color, unit: ' min' }); }) +
      ui.tableView({ head: ['Day', 'Minutes', 'Wilted'], rows: days.slice().reverse().filter(function (x) { return byDay[x] || wiltDay[x]; }).map(function (x) { return [D.fmt(x), String(byDay[x] || 0), String(wiltDay[x] || 0)]; }) }) + '</section>';
    var labs = {}; ok.forEach(function (r) { labs[r.x.l] = (labs[r.x.l] || 0) + r.x.m; });
    var pal = ['#d55181', '#3987e5', '#c98500', '#199e70', '#9085e9', '#d95926'], slices = Object.keys(labs).sort(function (a, b) { return labs[b] - labs[a]; }).map(function (l, i) { return { name: l, v: labs[l], color: pal[i % pal.length] }; });
    var donut = slices.length ? ui.chartCard(ui.icon('book') + ' What the time went on', 'Harvested minutes by label.', function (w) { return CH.donut(w, { name: 'Focus by label', slices: slices, unit: ' min', total: 'minutes' }); },
      { head: ['Label', 'Minutes'], rows: slices.map(function (x) { return [x.name, String(x.v)]; }) }, ui.legend(slices.map(function (x) { return [x.name, x.color]; }))) : '';
    var trows = Object.keys(labs).map(function (l) { return { label: l, pts: all.filter(function (r) { return r.x.l === l && r.x.s != null; }).map(function (r) { return { m: r.x.s, d: r.d }; }) }; }).filter(function (r) { return r.pts.length; });
    var times = trows.length ? ui.chartCard(ui.icon('clock') + ' When you focus', 'Each dot is a session, at the time it started.', function (w) { return CH.times(w, { name: 'Focus start times', rows: trows, from: 360, to: 1560, color: color }); }) : '';
    var weeks = []; for (var k = 7; k >= 0; k--) weeks.push(D.add(D.weekStart(today), -7 * k));
    var inWk = function (ws, okv) { var e = D.add(ws, 6); return all.filter(function (r) { return r.d >= ws && r.d <= e && !!r.x.ok === okv; }).length; };
    var stack = all.length ? ui.chartCard(ui.icon('leaf') + ' Harvested and wilted', 'Sessions each week.', function (w) {
      return CH.stacked(w, { name: 'Sessions per week', labels: weeks.map(function (x) { return D.fmt(x, short); }), tips: weeks.map(function (x) { return 'Week of ' + D.fmt(x, short); }), series: [{ name: 'Harvested', values: weeks.map(function (x) { return inWk(x, true); }), color: '#3987e5' }, { name: 'Wilted', values: weeks.map(function (x) { return inWk(x, false); }), color: '#c98500' }] });
    }, { head: ['Week of', 'Harvested', 'Wilted'], rows: weeks.map(function (x) { return [D.fmt(x, short), String(inWk(x, true)), String(inWk(x, false))]; }) }, ui.legend([['Harvested', '#3987e5'], ['Wilted', '#c98500']])) : '';
    return '<h2 class="section-title" style="margin-top:4px">Focus</h2><div class="cards">' + L.focusPanel(false, true).replace('class="card focuscard', 'class="card span2 focuscard') + shelf + '</div>' + tiles + '<div class="cards">' + timeline + donut + times + stack + log + '</div>';
  };

  /* ================= the bank and shop ================= */
  function price(id) { var own = S.state.settings.cost[id]; if (own != null) return own; return C.prices[id] != null ? C.prices[id] : 900; }
  L.shopItems = function () {
    return {
      decor: P.decor.map(function (d) { return { id: d.id, name: d.name, kind: 'decor', cost: price(d.id) }; }).sort(function (a, b) { return a.cost - b.cost; }),
      plant: P.list.filter(function (p) { return FREE_PLANTS.indexOf(p[0]) < 0; }).map(function (p) { return { id: p[0], name: p[1], kind: 'plant', cost: price(p[0]) }; }),
      treat: S.treats().map(function (t) { return { id: t.id, name: t.text, kind: 'treat', cost: t.cost }; })
    };
  };
  var arm = null;
  function buyBtn(it, bank) {
    if (it.kind !== 'treat' && S.owns(it.id)) return '<span class="owned">' + U().icon('check') + ' Yours</span>';
    var short2 = it.cost - bank, key = it.kind + ':' + it.id;
    if (short2 > 0) return '<span class="need">' + num(short2) + ' more XP</span>';
    return '<button class="btn sm' + (arm === key ? ' primary' : '') + '" data-act="buy" data-id="' + it.id + '" data-kind="' + it.kind + '" data-key="buy-' + key + '">' + (arm === key ? 'Tap again to buy' : it.kind === 'treat' ? 'Buy' : 'Buy · ' + num(it.cost)) + '</button>';
  }
  LD.actions.buy = function (d) {
    var key = d.kind + ':' + d.id, items = L.shopItems()[d.kind], it = items.filter(function (x) { return x.id === d.id; })[0];
    if (!it) return;
    if (arm !== key) { arm = key; U().render(); setTimeout(function () { if (arm === key) { arm = null; U().render(); } }, 5000); return; }
    arm = null;
    if (G.compute().bank < it.cost) { U().toast('Not quite enough XP yet.'); U().render(); return; }
    S.buy(it);
    if (it.kind === 'decor') delete S.state.settings.decor[it.id];
    U().render();
    U().toast(it.kind === 'treat' ? 'Enjoy it: ' + it.name + '. You earned it.' : it.kind === 'decor' ? it.name + ' is now in your grove.' : it.name + ' can now be chosen for any section.');
  };
  LD.actions.unbuy = function (d) { S.unbuy(d.date, +d.i); U().render(); U().toast('Purchase undone. The XP is back in the bank.'); };
  LD.pages.shop = function (st) {
    var ui = U(), it = L.shopItems(), bank = st.bank, today = D.today();
    var top = '<section class="card bankcard"><div class="bankfig">' + ui.icon('coin') + '<div><b>' + num(bank) + '</b><span>XP in the bank</span></div></div>' +
      '<p class="sub">Every XP you earn also lands here. Spend it on treats in real life or things for your grove. Spending never lowers your level or your plants.</p>' +
      '<div class="tiles in">' + ui.tile('Earned', num(st.total), 'all time') + ui.tile('Spent', num(st.spent), S.buys().length + ' purchases') + '</div></section>';
    var treats = '<section class="card"><header><h3>' + ui.icon('star') + ' Treats</h3></header><p class="sub">Real rewards. Buy it here, then go and enjoy it.</p><div class="shoplist">' +
      it.treat.map(function (x) { return '<div class="shoprow"><span class="nm">' + esc(x.name) + '</span><span class="pr">' + num(x.cost) + '</span>' + buyBtn(x, bank) + LD.options.dots('treats', x.id, x.name) + '</div>'; }).join('') + '</div><button class="addlink" data-act="opt-add" data-kind="treats">+ Add a treat</button></section>';
    var decor = '<section class="card span2"><header><h3>' + ui.icon('tree') + ' For your grove</h3><a class="more" href="#/grove">See the grove</a></header><div class="decorgrid shopgrid">' +
      it.decor.map(function (x) { return '<div class="decor' + (S.owns(x.id) ? ' on' : '') + '">' + P.decorIcon(x.id, 76) + '<b>' + esc(x.name) + '</b>' + buyBtn(x, bank) + LD.options.dots('decor', x.id, x.name) + '</div>'; }).join('') + '</div></section>';
    var plants = '<section class="card"><header><h3>' + ui.icon('sprout') + ' Plants</h3></header><p class="sub">New kinds to grow for any section. Choose them on the Grove page.</p><div class="decorgrid shopgrid">' +
      it.plant.map(function (x) { return '<div class="decor' + (S.owns(x.id) ? ' on' : '') + '">' + P.single(x.id, 4, 76) + '<b>' + esc(x.name) + '</b>' + buyBtn(x, bank) + LD.options.dots('plantkinds', x.id, x.name) + '</div>'; }).join('') + '</div></section>';
    var hist = S.buys().slice(0, 12);
    var history = '<section class="card"><header><h3>' + ui.icon('list') + ' Recent</h3></header>' + (hist.length ? '<div class="shoplist">' + hist.map(function (b) {
      var idx = (S.state.days[b.date].buys || []).map(function (x) { return x.id + x.c; }).lastIndexOf(b.id + b.c);
      return '<div class="shoprow"><span class="nm">' + esc(b.n || b.id) + '<small>' + D.fmt(b.date) + '</small></span><span class="pr">−' + num(b.c) + '</span>' +
        (b.date === today ? '<button class="btn sm ghost" data-act="unbuy" data-date="' + b.date + '" data-i="' + idx + '">Undo</button>' : '<span></span>') + LD.options.dots('buys', b.date + '|' + idx, b.n || b.id) + '</div>';
    }).join('') + '</div>' : '<p class="empty">Nothing bought yet.</p>') + '</section>';
    /* bank over time: earned and spent, week by week */
    var weeks = []; for (var k = 11; k >= 0; k--) weeks.push(D.add(D.weekStart(today), -7 * k));
    var earned = 0, spent = 0, buys = S.buys(), ev = [], sv = [];
    var dates = Object.keys(st.perDay).sort();
    weeks.forEach(function (ws) {
      var e = D.add(ws, 6);
      earned = dates.filter(function (d) { return d <= e; }).reduce(function (a, d) { return a + st.perDay[d].total; }, 0);
      spent = buys.filter(function (b) { return b.date <= e; }).reduce(function (a, b) { return a + b.c; }, 0);
      ev.push(earned); sv.push(spent);
    });
    var chart = ui.chartCard(ui.icon('peak') + ' Earned and spent', 'Running totals at the end of each week.', function (w) {
      return CH.lines(w, { name: 'Earned and spent', labels: weeks.map(function (x) { return D.fmt(x, short); }), series: [{ name: 'Earned', values: ev, color: '#3987e5' }, { name: 'Spent', values: sv, color: '#c98500' }] });
    }, { head: ['Week of', 'Earned', 'Spent'], rows: weeks.map(function (x, i) { return [D.fmt(x, short), num(ev[i]), num(sv[i])]; }) }, ui.legend([['Earned', '#3987e5'], ['Spent', '#c98500']]));
    var kinds = { treat: 0, decor: 0, plant: 0 }; buys.forEach(function (b) { kinds[b.k] = (kinds[b.k] || 0) + b.c; });
    var donut = buys.length ? ui.chartCard(ui.icon('coin') + ' Where it went', 'XP spent by kind.', function (w) {
      return CH.donut(w, { name: 'Spending by kind', unit: ' XP', total: 'XP spent', slices: [{ name: 'Treats', v: kinds.treat, color: '#d95926' }, { name: 'Grove', v: kinds.decor, color: '#199e70' }, { name: 'Plants', v: kinds.plant, color: '#9085e9' }] });
    }, null, ui.legend([['Treats', '#d95926'], ['Grove', '#199e70'], ['Plants', '#9085e9']])) : '';
    return '<h2 class="section-title" style="margin-top:4px">Bank and shop</h2><div class="cards flow">' + top + treats + '</div><div class="cards">' + decor + plants + history + chart + donut + '</div>';
  };

  /* ================= Settings cards ================= */
  var KIND_NAME = { scale: '1 to 5', count: 'Count', number: 'Number', time: 'Time' };
  L.settingsCards = function () {
    var ui = U(), s = S.state.settings, icon = ui.icon;
    var gopts = function (sel) { return C.groups.map(function (g) { return '<option value="' + g.id + '"' + (g.id === sel ? ' selected' : '') + '>' + g.name + '</option>'; }).join(''); };
    var mins = (s.minimum || C.minimum).slice();
    var easy = '<section class="card" id="easy"><header><h3>' + icon('leaf') + ' Easy day</h3></header><p class="sub">The bare minimum. On an Easy day the dashboard shows only these, and finishing them counts as a full day.</p><div class="chips wrap">' +
      S.habits().map(function (h) { var on = mins.indexOf(h.id) >= 0; return '<label class="chip' + (on ? ' on' : '') + '"><input type="checkbox" data-minimum="' + h.id + '"' + (on ? ' checked' : '') + ' data-key="min-' + h.id + '">' + esc(U().txt(h)) + '</label>'; }).join('') + '</div></section>';
    var trackers = '<section class="card" id="trackers"><header><h3>' + icon('pulse') + ' Trackers</h3></header><p class="sub">Numbers to note beside your habits: one tap or one number. Each gets charts on its page. A tracker for a section that is off stays hidden.</p>' +
      S.allTrackers().map(function (t) {
        var a = LD.areaById[t.area], hidden = a && !S.isOn('areas', a);
        return '<div class="row"><span class="nm">' + esc(S.text(t)) + '<small>' + KIND_NAME[t.kind] + (t.unit ? ', ' + esc(t.unit) : '') + (a ? ' · ' + a.name + (hidden ? ' (section off)' : '') : '') + '</small></span>' +
          '<select data-tgroup="' + t.id + '" aria-label="Card for ' + esc(S.text(t)) + '" data-key="tg-' + t.id + '">' + gopts(S.groupOf(t)) + '</select>' +
          LD.options.dots('trackers', t.id, S.text(t), true) +
          '<input type="checkbox" class="tg" data-on="trackers" data-id="' + t.id + '"' + (S.isOn('trackers', t) ? ' checked' : '') + ' aria-label="Show ' + esc(S.text(t)) + '" data-key="on-tr-' + t.id + '"></div>';
      }).join('') +
      '<form class="addrow" data-form="add-tracker"><p class="grp" style="flex-basis:100%;margin:0">Add a tracker</p><input type="text" name="t" maxlength="60" placeholder="For example: Pages read" aria-label="New tracker" required>' +
      '<label class="mini">Kind<select name="kind"><option value="count">Count (+ and −)</option><option value="number">Number</option><option value="scale">1 to 5</option><option value="time">Time</option></select></label>' +
      '<label class="mini">Unit<input type="text" name="unit" maxlength="10" placeholder="optional" style="width:90px"></label>' +
      '<label class="mini">Shows in<select name="group">' + gopts('day') + '</select></label>' +
      '<label class="mini">Counts towards<select name="area">' + S.areas().filter(function (a) { return a.kind !== 'tasks'; }).map(function (a) { return '<option value="' + a.id + '"' + (a.id === 'upkeep' ? ' selected' : '') + '>' + a.name + '</option>'; }).join('') + '</select></label>' +
      '<button class="btn sm primary">Add tracker</button></form></section>';
    var treats = '<section class="card" id="treats"><header><h3>' + icon('coin') + ' Treats and prices</h3></header><p class="sub">What a real-life reward costs in XP. A good day earns roughly 100 to 150 XP.</p>' +
      S.treats().map(function (t) {
        return '<div class="row"><span class="nm">' + esc(t.text) + '</span><input type="number" min="0" max="100000" step="10" value="' + t.cost + '" data-cost="' + t.id + '" aria-label="Price of ' + esc(t.text) + '" data-key="cost-' + t.id + '">' +
          LD.options.dots('treats', t.id, t.text, true) + '</div>';
      }).join('') +
      '<form class="addrow" data-form="add-treat"><input type="text" name="t" maxlength="60" placeholder="For example: New book" aria-label="New treat" required>' +
      '<label class="every">costs <input type="number" name="cost" min="0" max="100000" step="10" value="600" aria-label="Price"> XP</label><button class="btn sm primary">Add treat</button></form></section>';
    var f = s.focus;
    var focus = '<section class="card"><header><h3>' + icon('sprout') + ' Focus sessions</h3></header><div class="fields"><div class="fld"><label for="f-len">Usual length</label><select id="f-len" data-focus-set="mins" data-key="f-len">' +
      C.focus.lengths.map(function (m) { return '<option value="' + m + '"' + (m === f.mins ? ' selected' : '') + '>' + m + ' minutes</option>'; }).join('') + '</select></div></div>' +
      '<label class="sw"><span class="nm">Strict mode<small>Leaving Grove for more than a minute during a session wilts the plant. Off means you can switch apps freely.</small></span><input type="checkbox" data-focus-set="strict"' + (f.strict ? ' checked' : '') + ' data-key="f-strict"></label><div class="btnrow" style="margin-top:10px"><button class="btn sm" data-act="opt-list" data-kind="lengths">Edit the times on offer</button><button class="btn sm" data-act="opt-list" data-kind="labels">Edit what you focus on</button></div></section>';
    return easy + trackers + treats + focus;
  };
  var earlierSubmit = LD.onSubmit;
  LD.onSubmit = function (kind, form, text) {
    if (kind === 'add-tracker') {
      S.addTracker({ text: text, kind: form.elements.kind.value, unit: form.elements.unit.value.trim().slice(0, 10), group: form.elements.group.value, area: form.elements.area.value });
      U().toast('Tracker added'); return true;
    }
    if (kind === 'add-treat') {
      var c = parseInt(form.elements.cost.value, 10);
      S.addTreat(text, c >= 0 ? c : 600); U().toast('Treat added'); return true;
    }
    return earlierSubmit ? earlierSubmit(kind, form, text) : false;
  };
})();
