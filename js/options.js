/* Grove options: the ⋯ button on every item and card, the panel it opens, card arranging, Undo and Restore.
   Loads after weather.js and before app.js. The changes themselves are stored by core.js (S.edit, S.remove, S.setOrder).

   LD.options.dots(kind, id, label, keep)  the ⋯ button. keep = shown even when the owner hides the small buttons
   KIND[kind](id)                          builds one thing's panel. To give something new its options, add a KIND and put dots() beside it.
   LD.options.layout(root, route)          after a page is drawn: the owner's card order, hidden, folded and resized cards
   LD.options.chartFor(el)                 while a chart is drawn: that card's own colour, height and form

   Inside a panel, F({...}) makes a field that saves as soon as it changes, and B(label, fn) makes a button. */
(function () {
  'use strict';
  var C = LD.config, S = LD.store, G = LD.game, D = LD.date, CH = LD.charts, P = LD.plants, Q = LD.quests, M = LD.meals, L = LD.life;
  var esc = CH.esc, num = CH.num, O = LD.options = {}, KIND = {}, ADD = {};
  var U = function () { return LD.ui; }, set = function () { return S.state.settings; };
  var ids = function (a) { return a.map(function (x) { return x.id; }); };
  var newId = function (p) { return p + Date.now().toString(36) + Math.floor(Math.random() * 36).toString(36); };
  var short = { day: 'numeric', month: 'short' };
  var SWATCH = ['#3987e5', '#d95926', '#199e70', '#c98500', '#d55181', '#008300', '#9085e9', '#2aa9bc', '#e5606f', '#b88ce8', '#8fb339', '#7f9cc6'];
  var ICONS = ['moon', 'sun', 'leaf', 'sprout', 'tree', 'peak', 'pulse', 'heart', 'apple', 'drop', 'home', 'book', 'star', 'list', 'check', 'clock', 'cloud', 'people', 'coin', 'brief'];

  O.dots = function (kind, id, label, keep) {
    return '<button type="button" class="dots' + (keep ? ' keep' : '') + '" data-act="opt" data-kind="' + esc(kind) + '" data-id="' + esc(id) + '" data-label="' + esc(label) + '" aria-label="Options for ' + esc(label) + '" title="Options">' + U().icon('dots') + '</button>';
  };

  /* ================= the panel ================= */
  var box = null, stack = [], reg = [], opener = null;
  O.isOpen = function () { return !!box; };
  function F(d) {   /* k is only for reading */
    var i = reg.push(d) - 1, id = 'of-' + i, a = ' data-oi="' + i + '"', v = d.value, h;
    var lab = function (inner) { return '<div class="fld' + (d.full ? ' full' : '') + '"><label for="' + id + '">' + d.label + '</label>' + inner + (d.note ? '<small>' + d.note + '</small>' : '') + '</div>'; };
    if (d.type === 'switch') return '<label class="sw"><span class="nm">' + d.label + (d.note ? '<small>' + d.note + '</small>' : '') + '</span><input type="checkbox"' + a + (v ? ' checked' : '') + '></label>';
    if (d.type === 'select') return lab('<select id="' + id + '"' + a + '>' + d.opts.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(v) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>');
    if (d.type === 'area') return lab('<textarea id="' + id + '" rows="' + (d.rows || 3) + '"' + a + '>' + esc(v || '') + '</textarea>');
    if (d.type === 'days') return '<div class="fld full"><span class="flab">' + d.label + '</span><div class="daysrow">' + ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(function (x, k) {
      return '<button type="button" class="pickday' + (v.indexOf(k) >= 0 ? ' on' : '') + '" data-act="opt-set" data-i="' + i + '" data-v="' + k + '" aria-pressed="' + (v.indexOf(k) >= 0) + '" aria-label="' + D.dayNames[k] + '">' + x + '</button>';
    }).join('') + '</div></div>';
    if (d.type === 'colour' || d.type === 'icon') {
      h = d.opts.map(function (o) {
        return '<button type="button" class="pick ' + d.type + (o === v ? ' on' : '') + '" data-act="opt-set" data-i="' + i + '" data-v="' + o + '" aria-pressed="' + (o === v) + '" aria-label="' + (d.type === 'icon' ? 'Icon: ' + o : 'Colour ' + (d.opts.indexOf(o) + 1)) + '"' + (d.type === 'colour' ? ' style="background:' + o + '"' : '') + '>' + (d.type === 'icon' ? U().icon(o) : '') + '</button>';
      }).join('');
      return '<div class="fld full"><span class="flab">' + d.label + '</span><div class="picks">' + h + '</div>' + (d.note ? '<small>' + d.note + '</small>' : '') + '</div>';
    }
    return lab('<input id="' + id + '" type="' + d.type + '"' + a + ' value="' + esc(v == null ? '' : v) + '"' + (d.type === 'number' ? ' inputmode="decimal" min="' + (d.min || 0) + '" max="' + (d.max || 100000) + '" step="' + (d.step || 1) + '"' : d.type === 'date' ? ' max="' + D.today() + '"' : ' maxlength="' + (d.len || 80) + '"') + (d.hold ? ' placeholder="' + esc(d.hold) + '"' : '') + '>');
  }
  function B(label, fn, cls) { return '<button type="button" class="btn sm ' + (cls || '') + '" data-act="opt-do" data-i="' + (reg.push({ fn: fn }) - 1) + '">' + label + '</button>'; }
  var fields = function () { return '<div class="fields">' + Array.prototype.join.call(arguments, '') + '</div>'; };
  var group = function (title, inner) { return inner ? '<p class="grp">' + title + '</p>' + inner : ''; };
  var btns = function () { return '<div class="btnrow">' + Array.prototype.join.call(arguments, '') + '</div>'; };
  var hint = function (t) { return '<p class="hint">' + t + '</p>'; };

  function open(build) {   /* build() -> { title, sub, html } */
    if (!box) {
      opener = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.act ? document.activeElement.dataset : null;
      box = document.createElement('div'); box.id = 'sheet';
      document.body.appendChild(box); document.body.classList.add('sheeton');
    }
    stack.push(build); draw(true);
  }
  function draw(fresh) {
    if (!box) return;
    reg = [];
    var p = stack[stack.length - 1]();
    if (!p) { if (stack.length > 1) { stack.pop(); return draw(true); } return O.close(); }   /* it was deleted */
    var ae = document.activeElement, held = !fresh && ae && box.contains(ae) ? ae.dataset.oi ? '[data-oi="' + ae.dataset.oi + '"]' : ae.dataset.act ? '[data-act="' + ae.dataset.act + '"]' + (ae.dataset.i ? '[data-i="' + ae.dataset.i + '"]' : '') + (ae.dataset.v ? '[data-v="' + ae.dataset.v + '"]' : '') : '' : '';
    var old = box.querySelector('.sheetbody'), y = !fresh && old ? old.scrollTop : 0;
    box.innerHTML = '<div class="sheetback" data-act="opt-close"></div><section class="sheet" role="dialog" aria-modal="true" aria-label="' + esc(p.title) + '" tabindex="-1"><header>' +
      (stack.length > 1 ? '<button type="button" class="btn sm ghost" data-act="opt-back">‹ Back</button>' : '') + '<h3>' + esc(p.title) + '</h3><button type="button" class="btn sm primary" data-act="opt-close">Done</button></header><div class="sheetbody">' +
      (p.sub ? '<p class="hint first">' + p.sub + '</p>' : '') + p.html + '</div></section>';
    box.querySelector('.sheetbody').scrollTop = y;
    var back = held && box.querySelector(held);
    if (back && !back.disabled) back.focus({ preventScroll: true }); else if (fresh || held) box.querySelector('.sheet').focus({ preventScroll: true });
  }
  function settle() { var a = document.activeElement; if (box && a && box.contains(a) && a.blur) a.blur(); }   /* so a half-typed field is saved first */
  O.close = function (quiet) {
    if (!box) return;
    settle();
    box.remove(); box = null; stack = []; reg = [];
    document.body.classList.remove('sheeton');
    if (!quiet && opener) { var o = opener, el = Array.prototype.filter.call(document.querySelectorAll('[data-act="' + o.act + '"]'), function (x) { return x.dataset.kind === o.kind && x.dataset.id === o.id; })[0]; if (el) el.focus({ preventScroll: true }); }
    opener = null;
  };
  /* Leaving a field by pressing a button saves the field first. The redraw waits for that press to finish, or the button would vanish under it. */
  var down = false, waiting = false;
  function later() { if (down) waiting = true; else draw(); }
  document.addEventListener('pointerdown', function (e) { down = !!box && box.contains(e.target) && !!e.target.closest('button, .sheetback'); }, true);
  function lifted() { down = false; if (waiting) { waiting = false; setTimeout(function () { draw(); }, 0); } }
  document.addEventListener('click', lifted, true);   /* the click comes last, after the finger lifts */
  document.addEventListener('pointerup', function () { if (down) setTimeout(function () { if (down) lifted(); }, 400); }, true);
  document.addEventListener('pointercancel', lifted, true);
  var refresh = function () { U().render(); draw(); };

  LD.actions['opt-close'] = function () { O.close(); };
  LD.actions['opt-back'] = function () { settle(); stack.pop(); draw(true); };
  LD.actions['opt-do'] = function (d) { settle(); var r = reg[+d.i]; if (r && r.fn) r.fn(); };
  LD.actions['opt-set'] = function (d) {
    var f = reg[+d.i], v = d.v; if (!f) return;
    if (f.type === 'days') { v = f.value.slice(); var k = +d.v, at = v.indexOf(k); if (at >= 0) v.splice(at, 1); else v.push(k); if (!v.length) { U().toast('Keep at least one day, or switch it off instead.'); return; } v.sort(); }
    f.set(v); S.save(); refresh();
  };
  LD.actions.opt = function (d) {
    var kind = d.kind, id = d.id;
    if (kind.indexOf('list:') === 0) return open(function () { return entry(kind.slice(5), +id); });
    if (kind === 'card') return open(function () { return cardPanel(id); });
    if (KIND[kind]) open(function () { return KIND[kind](id); });
  };
  LD.actions['opt-page'] = function () { open(pagePanel); };
  LD.actions['opt-list'] = function (d) { open(function () { return listPanel(d.kind); }); };
  LD.actions['opt-add'] = function (d) { settle(); if (d.kind.indexOf('list:') === 0) return addEntry(d.kind.slice(5)); ADD[d.kind](d.id); };

  var earlier = LD.onChange;
  LD.onChange = function (el, d) {
    if (d.oi === undefined) return earlier ? earlier(el, d) : false;
    var f = reg[+d.oi], v = el.value;
    if (!f) return true;
    if (f.type === 'switch') v = el.checked;
    else if (f.type === 'number') {
      if (v === '' && f.blank) v = null;
      else { v = Math.round(parseFloat(v) * 100) / 100; if (isNaN(v) || v < (f.min || 0) || v > (f.max || 100000)) { U().toast('That needs a number from ' + num(f.min || 0) + ' to ' + num(f.max || 100000) + '.'); draw(); return true; } }
    }
    else if (f.type === 'time' || f.type === 'date') { if (!v || (f.type === 'date' && v > D.today())) { draw(); return true; } }
    else if (f.type !== 'select') { v = v.trim(); if (!v && !f.blank) { draw(); return true; } }
    f.set(v); S.save(); U().render();
    later();
    return true;
  };
  document.addEventListener('keydown', function (e) {
    if (!box) return;
    if (e.key === 'Escape') { e.preventDefault(); O.close(); }
    else if (e.key === 'Enter' && e.target.tagName === 'INPUT' && box.contains(e.target)) e.target.blur();
    else if (e.key === 'Tab') {   /* keep the keyboard inside the panel */
      var f = Array.prototype.filter.call(box.querySelectorAll('button, input, select, textarea, a[href]'), function (x) { return !x.disabled && x.offsetParent; });
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1], cur = document.activeElement;
      if (e.shiftKey && (cur === first || !box.contains(cur) || cur.classList.contains('sheet'))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (cur === last || !box.contains(cur))) { e.preventDefault(); first.focus(); }
    }
  });

  /* ================= undo: puts back exactly the records the last change touched ================= */
  var undo = null;
  function snapAll() { var r = S.records(), o = {}; for (var k in r) o[k] = JSON.stringify(r[k]); return o; }
  function change(say, fn) {
    var was = snapAll(); fn(); S.save();
    O.forget(); U().render();
    offer(say, was);
  }
  function offer(say, was) {   /* the message with Undo, for whatever is different from `was` */
    var now = snapAll(), diff = {}, k, any = false;
    for (k in now) if (now[k] !== was[k]) { diff[k] = was[k] || null; any = true; }
    O.forget();
    if (!any) return;
    undo = diff;
    var el = document.createElement('div'); el.className = 'toast undo'; el.id = 'undo';
    el.innerHTML = '<span>' + esc(say) + '</span><button type="button" class="btn sm" data-act="opt-undo">Undo</button>';
    document.getElementById('fx').appendChild(el);
    var mine = diff; setTimeout(function () { if (undo === mine) O.forget(); }, 9000);
  }
  O.forget = function () { undo = null; var el = document.getElementById('undo'); if (el) el.remove(); };
  LD.actions['opt-undo'] = function () {
    if (!undo) return;
    var st = S.state, d = undo;
    for (var k in d) {
      var v = d[k] ? JSON.parse(d[k]) : null, at = k.indexOf(':'), kind = at < 0 ? k : k.slice(0, at), id = k.slice(at + 1);
      if (kind === 'settings') st.settings = v;
      else if (kind === 'day') st.days[id] = v || { checks: {} };
      else if (kind === 'chore') st.chores[id] = v || [];
      else if (kind === 'week') st.weeks[id] = v || {};
    }
    O.forget(); S.save(); U().render(); draw();
    U().toast('Put back as it was');
  };

  /* ================= order: move up, down, to either end, or swap two ================= */
  var ALL = {
    habits: function () { return S.allHabits(); }, chores: function () { return S.allChores(); }, trackers: function () { return S.allTrackers(); },
    treats: function () { return S.treats(); }, meals: function () { return M.all(); }, areas: function () { return C.areas.filter(function (a) { return !a.removed; }); }
  };
  function shuffle(all, peers, id, how, other) {   /* returns `all` with the peers rearranged in the places peers already had */
    var p = peers.indexOf(id), np = peers.slice(), q;
    if (p < 0) return all;
    if (how === 'swap') { q = peers.indexOf(other); if (q < 0) return all; np[p] = other; np[q] = id; }
    else { np.splice(p, 1); q = how === 'top' ? 0 : how === 'end' ? np.length : Math.max(0, Math.min(np.length, p + how)); np.splice(q, 0, id); }
    var i = 0;
    return all.map(function (x) { return peers.indexOf(x) >= 0 ? np[i++] : x; });
  }
  /* the Place block of a panel. peers = [{id, name}] in their present order; save(how, other) applies a move */
  function place(peers, id, where, save) {
    var p = ids(peers).indexOf(id), n = peers.length;
    if (p < 0 || n < 2) return '';
    var go = function (label, how, off, say) { var b = B(label, function () { save(how); refresh(); }, 'ghost'); return b.replace('<button', '<button aria-label="' + say + '" title="' + say + '"' + (off ? ' disabled' : '')); };
    return group('Place', '<div class="placerow"><span>' + (p + 1) + ' of ' + n + (where ? ' ' + where : '') + '</span>' + go('⤒', 'top', !p, 'Move to the top') + go('▲', -1, !p, 'Move up') + go('▼', 1, p === n - 1, 'Move down') + go('⤓', 'end', p === n - 1, 'Move to the bottom') + '</div>' +
      fields(F({ label: 'Swap places with', type: 'select', value: '', opts: [['', 'Choose one']].concat(peers.filter(function (x) { return x.id !== id; }).map(function (x) { return [x.id, x.name]; })), set: function (v) { if (v) save('swap', v); } })));
  }
  function placeIn(kind, id, peers, name, where) {
    return place(peers.map(function (x) { return { id: x.id, name: name(x) }; }), id, where, function (how, other) { S.setOrder(kind, shuffle(ids(ALL[kind]()), ids(peers), id, how, other)); });
  }
  function bin(kind, id, name, note) {
    return B('Delete', function () { change('Deleted: ' + name, function () { S.remove(kind, id); }); pop(); }, 'danger') + (note || '');
  }
  function pop() { if (!box) return; if (stack.length > 1) { stack.pop(); draw(true); } else O.close(true); }
  var kept = hint('Deleting takes it off your lists. Everything you logged, and its XP, is kept, and you can bring it back from Settings.');
  var areaOpts = function (cur) { return C.areas.filter(function (a) { return !a.removed && a.kind !== 'tasks' && (S.isOn('areas', a) || a.id === cur); }).map(function (a) { return [a.id, a.name + (S.isOn('areas', a) ? '' : ' (off)')]; }); };
  var groupOpts = function () { return C.groups.map(function (g) { return [g.id, g.name]; }); };
  var groupName = function (id) { return (C.groups.filter(function (g) { return g.id === id; })[0] || {}).name; };
  var rename = function (kind, id) { return function (v) { var mine = S.own(kind, id); if (mine) { mine.text = v; delete set().text[id]; } else set().text[id] = v; }; };
  function edited(kind, id, more) {   /* for things that came with Grove: one button back to the original */
    if (S.own(kind, id)) return '';
    var s = set(), key = kind + ':' + id;
    if (!s.edit[key] && s.text[id] === undefined && !(more && more())) return '';
    return B('Back to the original', function () {
      change('Back to the original', function () { delete s.edit[key]; delete s.text[id]; if (kind === 'habits' || kind === 'trackers') delete s.group[id]; if (kind === 'habits') delete s.days[id]; if (kind === 'chores') { delete s.every[id]; delete s.later[id]; } if (kind === 'treats' || kind === 'decor') delete s.cost[id]; if (kind === 'trackers') delete s.chart[id]; });
      draw();
    }, 'ghost');
  }
  function one(list, id) { return list.filter(function (x) { return x.id === id; })[0]; }

  /* ================= habits, chores, trackers ================= */
  KIND.habits = function (id) {
    var h = one(S.allHabits(), id), s = set(); if (!h) return null;
    var on = S.isOn('habits', h), name = U().txt(h), peers = S.allHabits().filter(function (x) { return x.group === h.group && (x.id === id || (S.isOn('habits', x) && S.isOn('areas', LD.areaById[x.area]))); });
    return { title: name, sub: 'A daily habit. Changes save as you make them.', html:
      fields(F({ label: 'Name', type: 'text', full: true, value: S.text(h), set: rename('habits', id), note: S.text(h).indexOf('{') >= 0 ? '{wake}, {bed} and {screens} fill in from your target times.' : '' }),
        F({ label: 'Shows in', type: 'select', value: h.group, opts: groupOpts(), set: function (v) { S.setGroup(id, v); } }),
        F({ label: 'Counts towards', type: 'select', value: h.area, opts: areaOpts(h.area), set: function (v) { S.edit('habits', id, { area: v }); }, note: 'Moves its past ticks too.' }),
        F({ label: 'XP for a tick', type: 'number', blank: true, max: 200, value: h.xp, hold: String(S.xp('tick')), set: function (v) { S.edit('habits', id, { xp: v }); }, note: 'Empty means the usual. Re-scores past ticks.' }),
        F({ label: 'On these days', type: 'days', value: s.days[id] || [0, 1, 2, 3, 4, 5, 6], set: function (v) { S.setDays(id, v); } })) +
      F({ label: 'Switched on', type: 'switch', value: on, set: function (v) { S.setOn('habits', id, v); }, note: 'Off pauses it without deleting anything.' }) +
      F({ label: 'Part of an Easy day', type: 'switch', value: (s.minimum || C.minimum).indexOf(id) >= 0, set: function () { S.toggleMinimum(id); }, note: 'One of the basics that make a full day when things are hard.' }) +
      F({ label: 'Ask again the next morning', type: 'switch', value: !!h.late, set: function (v) { S.edit('habits', id, { late: v ? true : null }); }, note: 'Shows it in the Last night card, for things you do just before sleep.' }) +
      placeIn('habits', id, peers, function (x) { return U().txt(x); }, 'in ' + groupName(h.group)) +
      group('More', btns(B('Make a copy', function () {
        var nid = newId('u'); s.custom.habits.push({ id: nid, area: h.area, group: h.group, text: S.text(h) + ' (copy)', custom: true });
        if (s.days[id]) s.days[nid] = s.days[id].slice();
        S.save(); var all = ids(S.allHabits()).filter(function (x) { return x !== nid; }); all.splice(all.indexOf(id) + 1, 0, nid); S.setOrder('habits', all); go('habits', nid);
      }), edited('habits', id, function () { return s.group[id] || s.days[id]; }), bin('habits', id, name)) + kept) };
  };
  function go(kind, id) { U().render(); stack.pop(); stack.push(function () { return KIND[kind](id); }); if (!box) open(stack.pop()); else draw(true); }
  function start(kind, id) { U().render(); open(function () { return KIND[kind](id); }); var i = box && box.querySelector('.sheetbody input[type=text]'); if (i) { i.focus(); i.select(); } }
  ADD.habits = function (areaId, gid) { var id = newId('u'); set().custom.habits.push({ id: id, area: areaId || 'upkeep', group: gid || 'day', text: 'New habit', custom: true }); S.save(); start('habits', id); };

  KIND.chores = function (id) {
    var c = one(S.allChores(), id), s = set(), today = D.today(); if (!c) return null;
    var name = S.text(c), x = S.choreStatus(c, today), log = (S.state.chores[id] || []).slice().reverse(), off = function (n) { return function () { s.later[id] = D.add(today, n); S.save(); refresh(); }; };
    return { title: name, sub: 'A chore. ' + (x.doneToday ? 'Done today.' : x.wait ? 'Put off until ' + D.fmt(s.later[id]) + '.' : x.due ? 'Ready now.' : 'Comes up ' + U().dueText(x.dueIn) + '.'), html:
      (x.doneToday ? '' : btns(B('Tomorrow', off(1)), B('In 3 days', off(3)), B('Next week', off(7)), x.wait ? B('Ready now', function () { delete s.later[id]; S.save(); refresh(); }, 'primary') : '') + hint('Put it off for a bit. Nothing is ever marked late.')) +
      group('Details', fields(F({ label: 'Name', type: 'text', full: true, value: name, set: rename('chores', id) }),
        F({ label: 'Comes up', type: 'select', value: c.weekday === undefined ? 'n' : String(c.weekday), opts: [['n', 'Every few days']].concat(D.dayNames.map(function (d, i) { return [String(i), 'Every ' + d]; })),
          set: function (v) { if (v === 'n') S.edit('chores', id, { weekday: null, every: c.every || 7 }); else S.edit('chores', id, { weekday: +v }); } }),
        c.weekday !== undefined ? '' : F({ label: 'Days between', type: 'number', min: 1, max: 365, value: S.every(c), set: function (v) { s.every[id] = Math.round(v); } }),
        F({ label: 'Counts towards', type: 'select', value: c.area || 'upkeep', opts: areaOpts(c.area || 'upkeep'), set: function (v) { S.edit('chores', id, { area: v }); }, note: 'Moves its past too.' }),
        F({ label: 'XP each time', type: 'number', max: 500, value: c.xp, set: function (v) { S.edit('chores', id, { xp: v }); }, note: 'Re-scores past ones.' }))) +
      F({ label: 'Switched on', type: 'switch', value: S.isOn('chores', c), set: function (v) { S.setOn('chores', id, v); }, note: 'Off pauses it without deleting anything.' }) +
      placeIn('chores', id, S.allChores().filter(function (y) { return y.id === id || S.isOn('chores', y); }), S.text, 'chores') +
      group('When it was done', fields(F({ label: 'Add a day you did it', type: 'date', value: '', set: function (v) { var a = S.state.chores[id] || (S.state.chores[id] = []); if (a.indexOf(v) < 0) { a.push(v); a.sort(); U().toast('Added ' + D.fmt(v)); } } })) +
        (log.length ? '<div class="optrows">' + log.slice(0, 8).map(function (d) { return '<div><span>' + D.fmt(d) + '</span>' + B('Remove', function () { change('Removed ' + D.fmt(d), function () { var a = S.state.chores[id]; a.splice(a.indexOf(d), 1); }); draw(); }, 'ghost') + '</div>'; }).join('') + '</div>' : '')) +
      group('More', btns(edited('chores', id, function () { return s.every[id] !== undefined; }), bin('chores', id, name)) + kept) };
  };

  KIND.trackers = function (id) {
    var t = one(S.allTrackers(), id), s = set(); if (!t) return null;
    var name = S.text(t), used = Object.keys(S.state.days).some(function (d) { return S.val(d, id) != null; }), mine = S.own('trackers', id), g = S.groupOf(t);
    var forms = L.forms[t.kind], nm = t.kind === 'number' || t.kind === 'count', ed = function (k, empty) { return function (v) { var o = {}; o[k] = v === '' || v == null ? (empty === undefined ? null : empty) : v; S.edit('trackers', id, o); }; };
    return { title: name, sub: 'A tracker: ' + { scale: 'a score from 1 to 5', count: 'a count you tap up and down', number: 'a number you type', time: 'a time of day' }[t.kind] + '.', html:
      fields(F({ label: 'Name', type: 'text', full: true, value: name, set: rename('trackers', id) }),
        mine && !used ? F({ label: 'Kind', type: 'select', value: t.kind, opts: [['count', 'Count (+ and −)'], ['number', 'Number'], ['scale', '1 to 5'], ['time', 'Time']], set: ed('kind'), note: 'Fixed once you have logged something.' }) : '',
        F({ label: 'Shows in', type: 'select', value: g, opts: groupOpts(), set: function (v) { S.setGroup(id, v); } }),
        F({ label: 'Counts towards', type: 'select', value: t.area, opts: areaOpts(t.area), set: ed('area') }),
        nm ? F({ label: 'Daily goal', type: 'number', blank: true, value: t.goal, hold: 'None', step: t.step || 1, set: ed('goal') }) : '',
        nm ? F({ label: 'Unit', type: 'text', blank: true, len: 10, value: t.unit, hold: 'None', set: ed('unit', '') }) : '',
        nm ? F({ label: 'Highest it can go', type: 'number', min: 1, max: 1000000, value: t.max || 100000, set: ed('max') }) : '',
        t.kind === 'scale' ? F({ label: 'What 1 means', type: 'text', blank: true, len: 16, value: t.lo, set: ed('lo') }) + F({ label: 'What 5 means', type: 'text', blank: true, len: 16, value: t.hi, set: ed('hi') }) : '',
        F({ label: 'Draw its chart as', type: 'select', value: s.chart[id] || forms[0][0], opts: forms, set: function (v) { s.chart[id] = v; } })) +
      F({ label: 'Switched on', type: 'switch', value: S.isOn('trackers', t), set: function (v) { S.setOn('trackers', id, v); }, note: 'Off pauses it without deleting anything.' }) +
      placeIn('trackers', id, S.allTrackers().filter(function (x) { return S.groupOf(x) === g && (x.id === id || (S.isOn('trackers', x) && (!LD.areaById[x.area] || S.isOn('areas', LD.areaById[x.area])))); }), S.text, 'in ' + groupName(g)) +
      group('More', btns(edited('trackers', id, function () { return s.group[id]; }), bin('trackers', id, name)) + kept) };
  };
  ADD.trackers = function (areaId, gid) { S.addTracker({ text: 'New tracker', area: areaId, group: gid }); var c = set().custom.trackers; start('trackers', c[c.length - 1].id); };
  ADD.chores = function (areaId) { S.addChore('New chore', 7, areaId); var c = set().custom.chores; start('chores', c[c.length - 1].id); };

  /* ================= treats, decorations, plant kinds, purchases ================= */
  KIND.treats = function (id) {
    var t = one(S.treats(), id); if (!t) return null;
    return { title: t.text, sub: 'A real-life treat you can buy with banked XP.', html:
      fields(F({ label: 'Name', type: 'text', full: true, value: t.text, len: 60, set: rename('treats', id) }), F({ label: 'Price in XP', type: 'number', value: t.cost, set: function (v) { set().cost[id] = Math.round(v); }, note: 'A good day earns roughly 100 to 150.' })) +
      placeIn('treats', id, S.treats(), function (x) { return x.text; }, 'treats') + group('More', btns(edited('treats', id, function () { return set().cost[id] !== undefined; }), bin('treats', id, t.text)) + hint('Past purchases stay in your history.')) };
  };
  ADD.treats = function () { S.addTreat('New treat', 600); var c = set().custom.treats; start('treats', c[c.length - 1].id); };
  function bought(kind, id) { return S.buys().filter(function (b) { return b.k === kind && b.id === id; })[0]; }
  function refund(kind, id, name, also) {
    var b = bought(kind, id);
    return b ? btns(B('Give it back for ' + num(b.c) + ' XP', function () {
      change(name + ' went back to the shop', function () { var list = S.state.days[b.date].buys, i = list.length; while (i-- && !(list[i].id === id && list[i].k === kind)); S.unbuy(b.date, i); if (also) also(); }); draw();
    })) : '';
  }
  KIND.decor = function (id) {
    var d = one(P.decor, id), s = set(), own = S.owns(id); if (!d) return null;
    return { title: d.name, sub: own ? 'Something in your grove.' : 'In the shop. Not in your grove yet.', html:
      (own ? F({ label: 'Show it in the picture', type: 'switch', value: s.decor[id] !== false, set: function (v) { if (v) delete s.decor[id]; else s.decor[id] = false; } }) : '') +
      fields(F({ label: 'Name', type: 'text', value: d.name, len: 30, set: function (v) { S.edit('decor', id, { name: v }); } }),
        own && d.at !== undefined ? F({ label: 'Where it stands', type: 'select', value: String(d.at), opts: [['0', 'Far left'], ['0.25', 'Left'], ['0.5', 'Middle'], ['0.75', 'Right'], ['1', 'Far right']], set: function (v) { S.edit('decor', id, { at: +v, dx: 0 }); }, note: 'It steps aside if something else is already there.' }) : '',
        own ? '' : F({ label: 'Price in XP', type: 'number', value: s.cost[id] != null ? s.cost[id] : C.prices[id], set: function (v) { s.cost[id] = Math.round(v); } })) + group('More', refund('decor', id, d.name) + btns(edited('decor', id, function () { return s.cost[id] !== undefined; }))) };
  };
  KIND.plantkinds = function (id) {
    var p = P.list.filter(function (x) { return x[0] === id; })[0], s = set(), own = S.owns(id); if (!p) return null;
    return { title: p[1], sub: own ? 'A plant you own. Choose where it grows below.' : 'A plant in the shop.', html: own ?
      S.areas().map(function (a) { return F({ label: 'Grow it for ' + a.name, type: 'switch', value: S.plantOf(a) === id, set: function (v) { if (v) s.plants[a.id] = id; else delete s.plants[a.id]; } }); }).join('') +
      group('More', refund('plant', id, p[1], function () { for (var k in s.plants) if (s.plants[k] === id) delete s.plants[k]; })) :
      fields(F({ label: 'Price in XP', type: 'number', value: s.cost[id] != null ? s.cost[id] : C.prices[id] || 900, set: function (v) { s.cost[id] = Math.round(v); } })) };
  };
  var split = function (id) { var i = id.lastIndexOf('|'); return [id.slice(0, i), +id.slice(i + 1)]; };
  KIND.buys = function (id) {
    var k = split(id), b = ((S.state.days[k[0]] || {}).buys || [])[k[1]]; if (!b) return null;
    return { title: b.n || b.id, sub: 'Bought on ' + D.fmt(k[0]) + ' for ' + num(b.c) + ' XP.', html: btns(B('Undo this purchase', function () { change('Purchase undone', function () { S.unbuy(k[0], k[1]); }); O.close(true); }, 'danger')) + hint('The XP goes back in the bank.' + (b.k === 'treat' ? '' : ' It also leaves your grove.')) };
  };

  /* ================= sections and times of day ================= */
  KIND.areas = function (id) {
    var a = LD.areaById[id], s = set(); if (!a || a.removed) return null;
    var inIt = function (kind) { return ALL[kind]().filter(function (x) { return (x.area || 'upkeep') === id; }); }, name = a.name;
    var rows = function (kind) { return inIt(kind).map(function (x) { return link(kind, x.id, kind === 'habits' ? U().txt(x) : S.text(x), S.isOn(kind, x) ? '' : 'off'); }).join(''); };
    var things = a.kind === 'tasks' ? '' : group('Habits', rows('habits') + btns(B('+ Habit', function () { ADD.habits(id); }))) + group('Trackers', rows('trackers') + btns(B('+ Tracker', function () { ADD.trackers(id); }))) + group('Chores', rows('chores') + btns(B('+ Chore', function () { ADD.chores(id); })));
    var plant = S.plantOf(a);
    return { title: name, sub: 'A section: its look, its place and everything in it.', html:
      F({ label: 'Switched on', type: 'switch', value: S.isOn('areas', a), set: function (v) { S.setOn('areas', id, v); }, note: 'Off hides the section and keeps its history.' }) +
      F({ label: 'Show its plant in the picture', type: 'switch', value: S.inGarden(a), set: function (v) { S.setGarden(id, v); }, note: 'Only changes the picture. The section stays as it is.' }) +
      fields(F({ label: 'Name', type: 'text', value: name, len: 24, set: function (v) { S.edit('areas', id, { name: v }); } }),
        F({ label: 'Plant', type: 'select', value: plant, opts: P.list.filter(function (p) { return p[0] === plant || L.plantOK(p[0]); }).map(function (p) { return [p[0], p[1]]; }), set: function (v) { s.plants[id] = v; } }),
        F({ label: 'A line about it', type: 'text', full: true, blank: true, len: 140, value: a.blurb, set: function (v) { S.edit('areas', id, { blurb: v }); } }),
        F({ label: 'Colour', type: 'colour', opts: SWATCH, value: a.color, note: 'If another section uses the colour, the two swap.', set: function (v) {
          var other = C.areas.filter(function (x) { return x.id !== id && x.color === v && !x.removed; })[0], mine = a.color;
          S.edit('areas', id, { color: v }); if (other) S.edit('areas', other.id, { color: mine });
        } }),
        F({ label: 'Icon', type: 'icon', opts: ICONS, value: a.icon, set: function (v) { S.edit('areas', id, { icon: v }); } })) +
      placeIn('areas', id, S.isOn('areas', a) ? S.areas() : ALL.areas(), function (x) { return x.name; }, 'sections') + things +
      (a.kind === 'tasks' ? '' : group('Move everything in it', fields(F({ label: 'Habits, trackers and chores go to', type: 'select', value: '', opts: [['', 'Choose a section']].concat(areaOpts('').filter(function (o) { return o[0] !== id; })), set: function (v) {
        if (!v) return;
        change('Moved to ' + LD.areaById[v].name, function () { ['habits', 'trackers', 'chores'].forEach(function (k) { inIt(k).forEach(function (x) { S.edit(k, x.id, { area: v }); }); }); });
      } })))) +
      group('More', btns(edited('areas', id), bin('areas', id, name)) + hint('Deleting a section hides what is in it too, so move those first if you want to keep using them. History and XP are kept, and Settings can bring it back.')) };
  };
  ADD.areas = function () {
    var used = C.areas.filter(function (a) { return !a.removed; }).map(function (a) { return a.color; }), id = newId('a');
    set().custom.areas.push({ id: id, name: 'New section', icon: 'star', plant: 'fern', color: SWATCH.filter(function (c) { return used.indexOf(c) < 0; })[0] || SWATCH[set().custom.areas.length % SWATCH.length], on: true, blurb: '' });
    S.save(); start('areas', id);
  };
  KIND.groups = function (id) {
    var g = one(C.groups, id), i = C.groups.indexOf(g); if (!g) return null;
    var hs = S.allHabits().filter(function (h) { return h.group === id && S.isOn('areas', LD.areaById[h.area]); }), ts = S.allTrackers().filter(function (t) { var a = LD.areaById[t.area]; return S.groupOf(t) === id && (!a || S.isOn('areas', a)); });
    var lo = i ? C.groups[i - 1].until + 1 : 5, hi = i < C.groups.length - 1 ? C.groups[i + 1].until - 1 : 28;
    return { title: g.name, sub: 'A part of the day.', html:
      fields(F({ label: 'Name', type: 'text', len: 24, value: g.name, set: function (v) { S.edit('groups', id, { name: v }); } }),
        i < C.groups.length - 1 ? F({ label: 'Ends at', type: 'select', value: String(g.until), opts: hours(lo, Math.min(hi, 23)), set: function (v) { S.edit('groups', id, { until: +v }); }, note: 'When the Now marker moves on.' }) : '',
        F({ label: 'Icon', type: 'icon', opts: ICONS, value: g.icon, set: function (v) { S.edit('groups', id, { icon: v }); } })) +
      group('Habits here', hs.map(function (h) { return link('habits', h.id, U().txt(h), S.isOn('habits', h) ? '' : 'off'); }).join('') + btns(B('+ Habit', function () { ADD.habits('', id); }))) +
      group('Trackers here', ts.map(function (t) { return link('trackers', t.id, S.text(t), S.isOn('trackers', t) ? '' : 'off'); }).join('') + btns(B('+ Tracker', function () { ADD.trackers('', id); }))) +
      btns(edited('groups', id)) };
  };
  function hours(a, b) { var o = []; for (var h = a; h <= b; h++) o.push([String(h), CH.clock(h * 60)]); return o; }
  function link(kind, id, label, note) {   /* a row that opens another panel on top of this one */
    var i = reg.push({ fn: function () { open(function () { return KIND[kind](id); }); } }) - 1;
    return '<button type="button" class="optlink" data-act="opt-do" data-i="' + i + '"><span>' + esc(label) + (note ? ' <small>' + note + '</small>' : '') + '</span><b>›</b></button>';
  }

  /* ================= meals, quests ================= */
  KIND.meals = function (id) {
    var m = M.get(id), ws = D.weekStart(D.today()); if (!m) return null;
    var ed = function (k) { return function (v) { var o = {}; o[k] = v; S.edit('meals', id, o); }; };
    return { title: m.name, sub: 'A meal for the planner.', html:
      F({ label: 'On this week’s plan', type: 'switch', value: M.planned(ws, id), set: function () { M.toggle(ws, id); } }) +
      fields(F({ label: 'Name', type: 'text', full: true, len: 60, value: m.name, set: ed('name') }),
        F({ label: 'Ingredients, one per line', type: 'area', rows: 6, full: true, value: (m.items || []).join('\n'), set: function (v) { M.setItems(id, v.split('\n').map(function (x) { return x.trim(); }).filter(Boolean)); } }),
        F({ label: 'Method', type: 'area', rows: 4, full: true, blank: true, value: m.steps, set: ed('steps') }), F({ label: 'Why you like it', type: 'text', full: true, blank: true, len: 120, value: m.why, set: ed('why') }),
        F({ label: 'Serves', type: 'number', blank: true, min: 1, max: 20, value: m.serves, set: ed('serves') }), F({ label: 'Calories a serve (rough)', type: 'number', blank: true, max: 5000, value: m.kcal, set: ed('kcal') })) +
      placeIn('meals', id, M.all(), function (x) { return x.name; }, 'meals') +
      group('More', btns(B('Make a copy', function () { var c = JSON.parse(JSON.stringify(m)); c.id = newId('m'); c.name += ' (copy)'; c.custom = true; delete c.removed; set().custom.meals.push(c); S.save(); go('meals', c.id); }), edited('meals', id), bin('meals', id, m.name))) };
  };
  var QK = function () {
    return [['workouts', 'Workouts'], ['breaks', 'Movement breaks'], ['stepgoal', 'Days the step goal is reached'], ['chores', 'Any chores']].concat(S.habits().map(function (h) { return ['habit:' + h.id, 'Days of: ' + U().txt(h)]; })).concat(S.chores().map(function (c) { return ['chore:' + c.id, 'Times: ' + S.text(c)]; }));
  };
  KIND.quests = function (id) {
    var q = Q.def(id), ws = D.weekStart(D.today()), now = Q.state(ws).filter(function (x) { return x.q.id === id; })[0], wk = S.week(ws).quests || []; if (!q || (q.removed && !now)) return null;
    var others = C.quests.filter(function (x) { return Q.eligible(x) && !wk.some(function (y) { return y.id === x.id; }); }), mine = S.own('quests', id);
    var plainText = function (x) { return x.text.replace('{n}', 'a few'); };
    return { title: now ? now.text : plainText(q), sub: 'A weekly quest, worth ' + C.questXP + ' XP.', html:
      (!now ? '' : now.done ? hint('Finished this week, so it stays as it is. Well done.') : group('This week', fields(
        F({ label: 'How many', type: 'number', min: 1, max: 50, value: now.target, set: function (v) { one(wk, id).target = Math.round(v); } }),
        others.length ? F({ label: 'Swap it for', type: 'select', value: '', opts: [['', 'Choose another']].concat(others.map(function (x) { return [x.id, plainText(x)]; })), set: function (v) {
          if (!v) return;
          change('Quest swapped', function () { var x = one(wk, id); x.id = v; x.target = Q.fresh(Q.def(v), ws); }); O.close(true);
        } }) : '') + btns(B('Drop it this week', function () { change('Quest dropped', function () { wk.splice(ids(wk).indexOf(id), 1); }); O.close(true); })))) +
      group('The quest itself', F({ label: 'Can be picked on Mondays', type: 'switch', value: S.isOn('quests', q), set: function (v) { S.setOn('quests', id, v); } }) +
        fields(F({ label: 'Wording', type: 'text', full: true, value: q.text, set: function (v) { S.edit('quests', id, { text: v }); }, note: '{n} is replaced by the number.' }),
          mine ? F({ label: 'What it counts', type: 'select', full: true, value: q.ref ? q.kind + ':' + q.ref : q.kind, opts: QK(), set: function (v) {
            var p = v.split(':'), ref = p[1] || null, src = p[0] === 'habit' ? S.habit(ref) : p[0] === 'chore' ? one(S.allChores(), ref) : null;
            S.edit('quests', id, { kind: p[0], ref: ref, area: src ? src.area || 'upkeep' : p[0] === 'chores' ? 'upkeep' : 'move' });
          } }) : '',
          q.fixed ? '' : F({ label: 'Fewest', type: 'number', min: 1, max: q.max, value: q.min, set: function (v) { S.edit('quests', id, { min: Math.round(v) }); } }) + F({ label: 'Most', type: 'number', min: q.min, max: 50, value: q.max, set: function (v) { S.edit('quests', id, { max: Math.round(v) }); } }))) +
      group('More', btns(B('All quests', function () { open(questPanel); }), edited('quests', id), now && now.done ? '' : B('Delete', function () { change('Quest deleted', function () { if (now) wk.splice(ids(wk).indexOf(id), 1); S.remove('quests', id); }); O.close(true); }, 'danger'))) };
  };
  function questPanel() {
    return { title: 'Weekly quests', sub: 'Grove picks from the ones that are switched on, every Monday.', html:
      fields(F({ label: 'How many each week', type: 'select', value: String(set().ui.questCount), opts: [['0', 'None'], ['1', '1'], ['2', '2'], ['3', '3'], ['4', '4']], set: function (v) { set().ui.questCount = +v; Q.fit(D.weekStart(D.today())); } })) +
      C.quests.filter(function (q) { return !q.removed; }).map(function (q) { return link('quests', q.id, q.text.replace('{n}', 'a few'), S.isOn('quests', q) ? '' : 'off'); }).join('') + btns(B('+ Quest', function () { ADD.quests(); })) };
  }
  ADD.quests = function () { var id = newId('q'); set().custom.quests.push({ id: id, area: 'upkeep', kind: 'chores', text: 'Finish {n} chores', min: 2, max: 6 }); S.save(); start('quests', id); };

  /* ================= workouts ================= */
  function plansEdit(fn) { var s = set(); var have = s.lists.plans ? ids(s.lists.plans) : [];
    /* start from what is on screen: it also has sessions that came with Grove after the owner made a list of their own */
    if (!s.lists.plans || C.workouts.allPlans.some(function (p) { return have.indexOf(p.id) < 0; })) s.lists.plans = JSON.parse(JSON.stringify(C.workouts.allPlans));
    fn(s.lists.plans); S.save(); }
  function findEx(list, k) { var r = null; list.forEach(function (p) { p.exercises.forEach(function (e, i) { if (!r && e.k === k && !e.removed && !p.removed) r = { p: p, e: e, i: i }; }); }); return r; }
  KIND.minimum = function () {
    var m = C.workouts.minimum, ed = function (k) { return function (v) { var o = { name: C.workouts.minimum.name, text: C.workouts.minimum.text }; o[k] = v; set().lists.minimum = o; }; };
    return { title: m.name, sub: 'The short version that always counts.', html: fields(F({ label: 'Name', type: 'text', full: true, len: 50, value: m.name, set: ed('name') }), F({ label: 'What to do', type: 'area', rows: 4, full: true, value: m.text, set: ed('text') })) +
      (set().lists.minimum ? btns(B('Back to the original', function () { change('Back to the original', function () { delete set().lists.minimum; }); draw(); }, 'ghost')) : '') };
  };
  /* sessions, exercises and logged workouts have their panels in js/gym.js */

  /* ================= focus log, top-three tasks, reminders, ranks, milestones ================= */
  KIND.focuslog = function (id) {
    var k = split(id), f = S.focusOn(k[0])[k[1]]; if (!f) return null;
    var labs = C.focus.labels.slice(); if (labs.indexOf(f.l) < 0) labs.push(f.l);
    return { title: f.l + ', ' + D.fmt(k[0]), sub: 'A focus session you logged.', html:
      fields(F({ label: 'What it was for', type: 'select', value: f.l, opts: labs.map(function (l) { return [l, l]; }), set: function (v) { f.l = v; } }), F({ label: 'Minutes', type: 'number', min: 1, max: 600, value: f.m, set: function (v) { f.m = Math.round(v); } }),
        F({ label: 'How it ended', type: 'select', value: f.ok ? '1' : '0', opts: [['1', 'Harvested'], ['0', 'Wilted']], set: function (v) { f.ok = +v; } })) +
      btns(B('Delete', function () { change('Focus session deleted', function () { S.focusOn(k[0]).splice(k[1], 1); }); O.close(true); }, 'danger')) };
  };
  KIND.toptasks = function (id) {
    var k = split(id), ts = S.day(k[0]).tasks || [], t = ts[k[1]], next = D.add(k[0], 1); if (!t) return null;
    var swap = function (j) { var x = ts[j]; ts[j] = t; ts[k[1]] = x; S.save(); stack[stack.length - 1] = function () { return KIND.toptasks(k[0] + '|' + j); }; refresh(); };
    return { title: t.t, sub: 'One of your top three.', html: fields(F({ label: 'Task', type: 'text', full: true, value: t.t, set: function (v) { t.t = v; } })) +
      btns(k[1] > 0 ? B('▲ Up', function () { swap(k[1] - 1); }) : '', k[1] < ts.length - 1 ? B('▼ Down', function () { swap(k[1] + 1); }) : '',
        t.d ? '' : B('Move to tomorrow', function () {
          var n = S.day(next).tasks || []; if (n.length >= 3) { U().toast('Tomorrow already has three.'); return; }
          change('Moved to tomorrow', function () { var d = S.day(next, true); d.tasks = (d.tasks || []).concat([t]); ts.splice(k[1], 1); }); O.close(true);
        }), B('Delete', function () { change('Task deleted', function () { S.removeTask(k[0], k[1]); }); O.close(true); }, 'danger')) };
  };
  KIND.reminders = function (id) {
    var list = set().remind.extra || [], r = one(list, id); if (!r) return null;
    return { title: r.title, sub: 'Your own reminder. It goes in the reminders file, so download that again after a change.', html: fields(F({ label: 'What it says', type: 'text', full: true, len: 60, value: r.title, set: function (v) { r.title = v; } }), F({ label: 'Time, every day', type: 'time', value: r.at, set: function (v) { r.at = v; } })) +
      F({ label: 'Include it', type: 'switch', value: r.on !== false, set: function (v) { r.on = v; } }) + btns(B('Delete', function () { change('Reminder deleted', function () { list.splice(list.indexOf(r), 1); }); pop(); }, 'danger')) };
  };
  ADD.reminders = function () { var r = set().remind, id = newId('r'); r.extra = (r.extra || []).concat([{ id: id, title: 'Reminder', at: '12:00' }]); S.save(); start('reminders', id); };
  KIND.ranks = function (id) {
    var r = one(C.ranks, id); if (!r) return null;
    return { title: r.name, sub: 'The rank you get at level ' + r.level + '.', html: fields(F({ label: 'Name', type: 'text', len: 30, value: r.name, set: function (v) { S.edit('ranks', id, { name: v }); } })) + btns(edited('ranks', id)) };
  };
  KIND.milestones = function (id) {
    var m = one(C.milestones, id); if (!m || m.removed) return null;
    return { title: m.name, sub: esc(m.text) + '.', html: fields(F({ label: 'Name', type: 'text', len: 40, value: m.name, set: function (v) { S.edit('milestones', id, { name: v }); } })) + btns(edited('milestones', id), bin('milestones', id, m.name)) };
  };

  /* ================= plain lists: swaps, field notes, focus names and times ================= */
  var LISTS = {
    swaps: { title: 'Swaps', one: 'Swap', get: function () { return C.swaps; }, put: function (v) { set().lists.swaps = v; }, reset: function () { delete set().lists.swaps; }, own: function () { return set().lists.swaps; },
      blank: { from: 'Instead of this', to: 'Try this' }, f: [['from', 'Instead of', 'text'], ['to', 'Try', 'text']], name: function (x) { return x.from; } },
    labels: { title: 'What you focus on', one: 'Name', get: function () { return C.focus.labels; }, put: function (v) { set().lists.labels = v; var f = set().focus; if (v.indexOf(f.label) < 0) f.label = v[0]; }, reset: function () { delete set().lists.labels; }, own: function () { return set().lists.labels; }, min: 1,
      blank: 'New name', type: 'text', name: function (x) { return x; }, renamed: function (a, b) {   /* past sessions follow the new name */
        for (var d in S.state.days) (S.state.days[d].focus || []).forEach(function (f) { if (f.l === a) f.l = b; });
        if (set().focus.label === a) set().focus.label = b;
      } },
    lengths: { title: 'Focus times on offer', one: 'Minutes', get: function () { return C.focus.lengths; }, put: function (v) { set().lists.lengths = v; var f = set().focus; if (v.indexOf(f.mins) < 0) f.mins = v[0]; }, reset: function () { delete set().lists.lengths; }, own: function () { return set().lists.lengths; }, min: 1,
      blank: 30, type: 'number', name: function (x) { return x + ' minutes'; } }
  };
  function listDef(name) {
    if (name.indexOf('notes:') !== 0) return LISTS[name];
    var a = name.slice(6), l = set().lists;
    return { title: 'Field notes', one: 'Note', get: function () { return C.notes[a] || []; }, put: function (v) { (l.notes || (l.notes = {}))[a] = v; }, reset: function () { delete l.notes[a]; }, own: function () { return l.notes && l.notes[a]; },
      blank: { title: 'New note', body: 'Write something worth remembering.' }, f: [['title', 'Title', 'text'], ['body', 'Note', 'area']], name: function (x) { return x.title; } };
  }
  function listCopy(d) { return JSON.parse(JSON.stringify(d.get())); }
  function entry(name, i) {
    var d = listDef(name), list = d.get(), x = list[i]; if (x === undefined) return null;
    var put = function (v) { var c = listCopy(d); c[i] = v; d.put(c); };
    var fs = d.f ? d.f.map(function (f) { return F({ label: f[1], type: f[2], full: true, len: 120, value: x[f[0]], set: function (v) { var c = JSON.parse(JSON.stringify(d.get()[i])); c[f[0]] = v; put(c); } }); }).join('') :
      F({ label: d.one, type: d.type, min: 1, max: 600, len: 24, value: x, set: function (v) {
        if (d.type === 'number') v = Math.round(v);
        if (list.indexOf(v) >= 0 && list[i] !== v) { U().toast('That one is already there.'); return; }
        var was = d.get()[i]; if (d.renamed) d.renamed(was, v); put(v); if (d.type === 'number' && set().focus.mins === was) set().focus.mins = v;
      } });
    return { title: d.name(x), sub: 'From ' + d.title.toLowerCase() + '.', html: fields(fs) +
      place(list.map(function (y, k) { return { id: String(k), name: d.name(y) }; }), String(i), '', function (how, other) {
        var c = listCopy(d), o = shuffle(c.map(function (_, k) { return String(k); }), c.map(function (_, k) { return String(k); }), String(i), how, other); d.put(o.map(function (k) { return c[+k]; })); S.save();
        var at = o.indexOf(String(i)); stack[stack.length - 1] = function () { return entry(name, at); };
      }) + (list.length > (d.min || 0) ? btns(B('Delete', function () { change('Deleted: ' + d.name(x), function () { var c = listCopy(d); c.splice(i, 1); d.put(c); }); pop(); }, 'danger')) : '') };
  }
  function addEntry(name) { var d = listDef(name), c = listCopy(d), v = d.blank; while (c.indexOf(v) >= 0) v = typeof v === 'number' ? v + 5 : v + ' 2'; c.push(typeof v === 'object' ? JSON.parse(JSON.stringify(v)) : v); d.put(c); S.save(); U().render(); open(function () { return entry(name, c.length - 1); }); }
  function listPanel(name) {
    var d = listDef(name);
    return { title: d.title, html: d.get().map(function (x, i) { var k = reg.push({ fn: function () { open(function () { return entry(name, i); }); } }) - 1; return '<button type="button" class="optlink" data-act="opt-do" data-i="' + k + '"><span>' + esc(d.name(x)) + '</span><b>›</b></button>'; }).join('') +
      btns(B('+ Add one', function () { addEntry(name); }), d.own() ? B('Back to the originals', function () { change('Back to the originals', function () { d.reset(); }); draw(); }, 'ghost') : '') };
  }

  /* ================= cards: order, hide, fold, size, name, chart look ================= */
  var page = 'home', info = { blocks: [] }, seen = {};
  var slug = function (t) { return t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); };
  function conf(make) { var all = set().cards, c = all[page]; if (!c && make) c = all[page] = {}; return c || {}; }
  function put(part, key, v) { var c = conf(true), o = c[part] || (c[part] = {}); if (v == null || v === false) delete o[key]; else o[key] = v; }
  var is = function (part, key) { var o = conf()[part]; return o ? o[key] : undefined; };
  /* keys in `main` order, with any from `other` that main does not know slotted in after their neighbour in `other` */
  function merge(main, other) {
    var out = main.slice();
    other.forEach(function (k, i) { if (out.indexOf(k) >= 0) return; var at = -1, j = i; while (at < 0 && j--) at = out.indexOf(other[j]); out.splice(at + 1, 0, k); });
    return out;
  }
  var EXTRA = {
    movement: function () { return fields(F({ label: 'Daily step goal', type: 'number', min: 1000, max: 30000, step: 100, value: set().stepGoal, set: function (v) { set().stepGoal = Math.round(v); } })); },
    'your-night': function () { var s = set(); return fields(F({ label: 'Wake time', type: 'time', value: s.wake, set: function (v) { s.wake = v; } }), F({ label: 'Bedtime', type: 'time', value: s.bed, set: function (v) { s.bed = v; } }), F({ label: 'Screens down, minutes before bed', type: 'number', max: 180, value: s.screensDownMin, set: function (v) { s.screensDownMin = Math.round(v); } })); },
    'last-night': function () { return fields(F({ label: 'Shows until', type: 'select', value: String(set().ui.lastNightUntil), opts: hours(6, 23), set: function (v) { set().ui.lastNightUntil = +v; } })) + hint('It goes away for the day once everything on it has a tick or a No. To choose which habits it asks about, open a habit and use “Ask again the next morning”.'); },
    focus: function () { var f = set().focus; return F({ label: 'Strict mode', type: 'switch', value: f.strict, set: function (v) { f.strict = v; }, note: 'Leaving Grove for more than a minute wilts the plant.' }) + btns(B('Edit the times', function () { open(function () { return listPanel('lengths'); }); }), B('Edit what you focus on', function () { open(function () { return listPanel('labels'); }); })); },
    quests: function () { return btns(B('Choose which quests can come up', function () { open(questPanel); })); },
    chores: function () { return btns(B('+ Chore', function () { ADD.chores(); })); },
    'steps-last-30-days': function () { return EXTRA.movement(); }
  };

  O.layout = function (root, route) {
    route = LD.pageKey(route);
    page = route.split('/')[0] === 'settings' ? 'settings' : route === '' || !(LD.pages[route] || LD.areaById[route] || route === 'journey') ? 'home' : route;
    info = { blocks: [] }; root.classList.toggle('moving', O.moving);
    var c = conf(), used = {}, hidden = 0, keyOf = function (k) { used[k] = (used[k] || 0) + 1; return used[k] > 1 ? k + '-' + used[k] : k; };
    var act = function (box2, kids, kind) {   /* kids: [{el, key, title}] in the order the page drew them */
      var natural = kids.map(function (x) { return x.key; }), by = {}; kids.forEach(function (x) { by[x.key] = x; });
      var order = c.order ? merge(c.order.filter(function (k) { return by[k]; }), natural) : natural;
      if (order.join() !== natural.join()) { var anchor = document.createComment(''); box2.insertBefore(anchor, kids[0].el); order.forEach(function (k) { box2.insertBefore(by[k].el, anchor); }); anchor.remove(); }
      var left = 0;
      order.forEach(function (k) { if (is('hide', k) && page !== 'settings') { by[k].el.remove(); hidden++; } else left++; });
      info.blocks.push({ kind: kind, items: order.map(function (k) { return { id: k, name: by[k].title }; }) });
      return left;
    };
    Array.prototype.forEach.call(root.querySelectorAll('.cards'), function (bx) {
      if (bx.parentElement.closest('.card')) return;
      var kids = [];
      Array.prototype.forEach.call(bx.children, function (el) {
        var h = el.querySelector(':scope > header h3'); if (!el.classList.contains('card') || !h) return;
        var chev = h.querySelector('.chev'), title = h.textContent.replace(chev ? chev.textContent : '', '').trim(), key = keyOf(el.dataset.card || slug(title));
        var own = is('title', key);
        if (own) { var at = h.querySelector('a') || h, t = Array.prototype.filter.call(at.childNodes, function (n) { return n.nodeType === 3 && n.textContent.trim(); })[0]; if (t) t.textContent = ' ' + own; title = own; }
        el.dataset.ck = key; kids.push({ el: el, key: key, title: title });
        if (O.moving) {   /* its contents sleep while cards are being moved */
          Array.prototype.forEach.call(el.children, function (x) { x.inert = true; }); el.classList.toggle('picked', sel === key); el.classList.remove('now');
          el.insertAdjacentHTML('beforeend', '<button type="button" class="grab" data-key="grab-' + esc(key) + '" aria-pressed="' + (sel === key) + '" aria-label="Move ' + esc(title) + '. Arrow keys move it, Enter picks it to swap.">' + U().icon('grip') + '</button>');
        }
        var size = is('size', key); if (size) el.classList.toggle('span2', size === 'wide');
        var folded = is('fold', key); if (folded) el.classList.add('folded');
        h.parentNode.insertAdjacentHTML('beforeend', (folded ? '<button type="button" class="btn sm ghost unfold" data-act="opt-unfold" data-id="' + esc(key) + '" aria-expanded="false">Open</button>' : '') + O.dots('card', key, title + ' card'));
      });
      if (!kids.length) return;
      if (!act(bx, kids, 'cards') && !bx.children.length) {   /* everything in this block is hidden: its heading goes too */
        var pr = bx.previousElementSibling; bx.remove();
        if (pr && pr.classList.contains('lede')) { var lp = pr.previousElementSibling; pr.remove(); pr = lp; }
        if (pr && pr.classList.contains('section-title') && !pr.style.marginTop) pr.remove();
      }
    });
    Array.prototype.forEach.call(root.querySelectorAll('.tiles:not(.in)'), function (bx) {
      var kids = Array.prototype.filter.call(bx.children, function (el) { return el.querySelector('.tl'); }).map(function (el) { var t = el.querySelector('.tl').textContent; return { el: el, key: keyOf('tile-' + slug(t).replace(/level-\d+/, 'next-level')), title: t }; });
      if (kids.length && !act(bx, kids, 'tiles')) bx.remove();
    });
    var life = root.querySelector('.lifegrid');
    if (life) { info.life = true; if (is('hide', 'life-tiles')) { hidden++; var lt = life.previousElementSibling; life.remove(); if (lt && lt.classList.contains('section-title')) lt.remove(); } }
    var can = info.blocks.some(function (b) { return b.kind === 'cards' && b.items.filter(function (x) { return page === 'settings' || !is('hide', x.id); }).length > 1; });
    var mv = '<button type="button" class="btn sm ghost" data-act="opt-move">' + U().icon('move') + ' Move cards</button>', first = root.querySelector('.cards');
    if (O.moving && can) {
      root.insertAdjacentHTML('afterbegin', '<div class="movebar" role="region" aria-label="Moving cards"><p><b>' + (sel && title(sel) ? 'Now tap a card to swap with ' + esc(title(sel)) : 'Move your cards') + '</b><span>' + (sel ? 'Or tap it again to let go.' : 'Drag a card by its handle, or tap two to swap them.') + '</span></p><button type="button" class="btn sm" data-act="opt-page">Show or hide</button><button type="button" class="btn sm primary" data-act="opt-moved">Done</button></div>');
    } else if (page === 'home' && can && first) first.insertAdjacentHTML('beforebegin', '<div class="movetop">' + mv + '</div>');
    if (info.blocks.length && !O.moving) root.insertAdjacentHTML('beforeend', '<div class="pagefoot">' + (can ? mv : '') + '<button type="button" class="btn sm ghost" data-act="opt-page" data-kind="page">' + U().icon('sliders') + ' Arrange this page</button>' + (hidden ? '<span class="count">' + hidden + ' hidden</span>' : '') + '</div>');

  };
  LD.actions['opt-unfold'] = function (d) { put('fold', d.id, null); S.save(); U().render(); };
  function saveOrder(block, id, how, other) {
    var list = ids(block.items), all = [];
    info.blocks.forEach(function (b) { all = all.concat(b === block ? shuffle(list, list, id, how, other) : ids(b.items)); });
    conf(true).order = merge(all, conf().order || []); S.save();
  }
  function blockOf(key) { return info.blocks.filter(function (b) { return ids(b.items).indexOf(key) >= 0; })[0]; }

  /* ---- Move cards: drag one by its handle, tap two to swap, or use the arrow keys on a handle ---- */
  var sel = null, drag = null, eat = false;
  O.moving = false;
  var title = function (key) { var b = blockOf(key), x = b && one(b.items, key); return x ? x.name : ''; };
  O.stopMoving = function () { O.moving = false; sel = null; if (drag) drop(); };
  LD.actions['opt-move'] = function () {
    O.forget(); O.moving = true; sel = null; U().render();
    var bar = document.querySelector('.movebar'), c = document.querySelector('.moving .cards'); if (!bar) return O.stopMoving();
    window.scrollTo(0, Math.max(0, c.getBoundingClientRect().top + window.pageYOffset - bar.offsetHeight - 70));
  };
  LD.actions['opt-moved'] = function () { O.stopMoving(); U().render(); window.scrollTo(0, 0); };
  /* put the visible cards of one group in a new order; hidden ones keep their places */
  function reorder(b, make, say) {
    var vis = ids(b.items).filter(function (k) { return page === 'settings' || !is('hide', k); }), want = make(vis.slice()), i = 0;
    if (want.join() === vis.join()) return false;
    var all = info.blocks.reduce(function (a, x) { return a.concat(ids(x.items).map(function (k) { return x === b && vis.indexOf(k) >= 0 ? want[i++] : k; })); }, []);
    change(say, function () { conf(true).order = merge(all, conf().order || []); });
    return true;
  }
  function choose(key) {
    var was = sel, b = blockOf(key); sel = null;
    if (!was) sel = key;
    else if (was !== key) {
      if (blockOf(was) !== b) { U().toast('Those two are in different parts of the page, so they cannot swap.'); sel = was; }
      else if (reorder(b, function (v) { var i = v.indexOf(was), j = v.indexOf(key); v[i] = key; v[j] = was; return v; }, title(was) + ' and ' + title(key) + ' swapped')) return;
    }
    U().render();
  }
  function over2(x, y) {   /* the card under the pointer, and which half */
    var el = document.elementFromPoint(x, y), c = el && el.closest('.moving [data-ck]'); if (!c || c.dataset.ck === drag.key || blockOf(c.dataset.ck) !== drag.b) return null;
    var q = c.getBoundingClientRect(); return { el: c, key: c.dataset.ck, after: y > q.top + q.height / 2 };
  }
  function mark(t) {
    if (drag.t) drag.t.el.classList.remove('before', 'after');
    drag.t = t; if (t) t.el.classList.add(t.after ? 'after' : 'before');
  }
  function drop() { var d = drag; drag = null; if (!d) return; if (d.t) d.t.el.classList.remove('before', 'after'); if (d.el) d.el.classList.remove('lifted'); if (d.chip) d.chip.remove(); document.body.classList.remove('dragging'); }
  document.addEventListener('pointerdown', function (e) {
    eat = false;
    if (!O.moving || e.button || drag || !e.target.closest) return;
    var c = e.target.closest('.moving [data-ck]'); if (!c || (e.pointerType !== 'mouse' && !e.target.closest('.grab'))) return;   /* a finger anywhere else scrolls */
    drag = { id: e.pointerId, key: c.dataset.ck, el: c, b: blockOf(c.dataset.ck), x: e.clientX, y: e.clientY, on: false };
    if (e.pointerType === 'mouse') e.preventDefault();
  });
  document.addEventListener('pointermove', function (e) {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.el.isConnected) return drop();   /* the page was redrawn underneath */
    if (!drag.on) {
      if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) < 7) return;
      drag.on = true; sel = null; drag.el.classList.remove('picked'); drag.el.classList.add('lifted'); document.body.classList.add('dragging');
      drag.chip = document.createElement('div'); drag.chip.className = 'dragchip'; drag.chip.textContent = title(drag.key); document.body.appendChild(drag.chip);
      requestAnimationFrame(roll);
    }
    drag.x = e.clientX; drag.y = e.clientY;
    drag.chip.style.transform = 'translate(' + Math.min(window.innerWidth - drag.chip.offsetWidth - 8, Math.max(8, drag.x - drag.chip.offsetWidth / 2)) + 'px,' + (drag.y - 52) + 'px)';
    mark(over2(drag.x, drag.y));
  });
  function roll() {   /* near the top or bottom of the screen the page scrolls along */
    if (!drag || !drag.on) return;
    var h = window.innerHeight, v = drag.y < 130 ? drag.y - 130 : drag.y > h - 90 ? drag.y - h + 90 : 0;
    if (v) { window.scrollBy(0, Math.max(-14, Math.min(14, v / 5))); mark(over2(drag.x, drag.y)); }
    requestAnimationFrame(roll);
  }
  document.addEventListener('pointerup', function (e) {
    if (!drag || e.pointerId !== drag.id) return;
    var d = drag, t = d.t; drop(); if (!d.on) return;
    eat = true; setTimeout(function () { eat = false; }, 60);   /* the click that follows a drag is not a tap */
    if (t) reorder(d.b, function (v) { v.splice(v.indexOf(d.key), 1); v.splice(v.indexOf(t.key) + (t.after ? 1 : 0), 0, d.key); return v; }, title(d.key) + ' moved');
  });
  document.addEventListener('pointercancel', drop);
  document.addEventListener('click', function (e) {
    if (!O.moving) return;
    var c = e.target.closest('.moving [data-ck]'); if (!c) return;
    e.preventDefault(); e.stopPropagation(); if (eat) { eat = false; return; }
    choose(c.dataset.ck);
  }, true);
  document.addEventListener('keydown', function (e) {
    if (!O.moving || box) return;
    if (e.key === 'Escape') { e.preventDefault(); if (drag) return drop(); if (sel) { sel = null; return U().render(); } return LD.actions['opt-moved'](); }
    var g = e.target.closest && e.target.closest('.grab'), by = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[e.key]; if (!g || !by) return;
    e.preventDefault(); var key = g.closest('[data-ck]').dataset.ck;
    reorder(blockOf(key), function (v) { var i = v.indexOf(key), j = Math.max(0, Math.min(v.length - 1, i + by)); v.splice(i, 1); v.splice(j, 0, key); return v; }, title(key) + ' moved');
  });

  function cardPanel(key) {

    var b = blockOf(key), el = document.querySelector('.card[data-ck="' + key + '"]'), it = b && one(b.items, key), hid = is('hide', key); if (!b) return null;
    var item = el && el.dataset.item ? el.dataset.item.split(':') : null, look = is('chart', key) || {}, ch = seen[page + '/' + key], inside = [], had = {};
    if (el) Array.prototype.forEach.call(el.querySelectorAll('.dots'), function (x) { var d = x.dataset, k = d.kind + d.id; if (d.kind !== 'card' && d.kind !== 'list' && !had[k]) { had[k] = 1; inside.push(d); } });
    var setLook = function (k) { return function (v) { var o = JSON.parse(JSON.stringify(look)); if (v) o[k] = v; else delete o[k]; look = o; put('chart', key, Object.keys(o).length ? o : null); }; };
    var ex = EXTRA[key], about = item && KIND[item[0]] ? KIND[item[0]](item[1]) : null;
    return { title: it.name, sub: 'This card on ' + (page === 'home' ? 'the dashboard' : 'this page') + '.', html:
      (about ? link(item[0], item[1], 'Everything about ' + about.title) : '') + (ex ? ex() : '') +
      group('The card', fields(item ? '' : F({ label: 'Title', type: 'text', full: true, len: 40, value: it.name, set: function (v) { put('title', key, v); }, note: is('title', key) ? 'Renamed.' : '' }),
        F({ label: 'Width', type: 'select', value: is('size', key) || '', opts: [['', 'As it came'], ['half', 'Normal'], ['wide', 'Full width']], set: function (v) { put('size', key, v); }, note: 'Shows on a computer. A phone is always full width.' })) +
        (page === 'settings' ? '' : F({ label: 'Show this card', type: 'switch', value: !hid, set: function (v) { put('hide', key, v ? null : 1); }, note: 'Bring it back any time with “Arrange this page”.' })) +
        F({ label: 'Keep it folded', type: 'switch', value: !!is('fold', key), set: function (v) { put('fold', key, v ? 1 : null); }, note: 'Only the title shows until you open it.' })) +
      (ch ? group('The chart', fields(F({ label: 'Height', type: 'select', value: look.h || '', opts: [['', 'Normal'], ['s', 'Short'], ['l', 'Tall']], set: setLook('h') }),
        ch.form && !(item && item[0] === 'trackers') ? F({ label: 'Draw it as', type: 'select', value: look.form || '', opts: [['', 'As it came'], ['bars', 'Bars'], ['line', 'Line']], set: setLook('form') }) : '',
        ch.color ? F({ label: 'Colour', type: 'colour', opts: SWATCH.concat(['#a7c957']), value: look.color, set: setLook('color'), note: look.color ? '' : 'Uses its usual colour now.' }) : '') + (look.h || look.form || look.color ? btns(B('Chart back to normal', function () { look = {}; put('chart', key, null); S.save(); refresh(); }, 'ghost')) : '')) : '') +
      place(b.items.filter(function (x) { return !is('hide', x.id); }), key, 'in this group', function (how, other) {
        var vis = b.items.filter(function (x) { return !is('hide', x.id); }), want = shuffle(ids(b.items), ids(vis), key, how, other); conf(true).order = merge(info.blocks.reduce(function (a, x) { return a.concat(x === b ? want : ids(x.items)); }, []), conf().order || []); S.save();
      }) +
      (inside.length ? group('In this card', inside.map(function (d) { var i = reg.push({ fn: function () { LD.actions.opt(d); } }) - 1; return '<button type="button" class="optlink" data-act="opt-do" data-i="' + i + '"><span>' + esc(d.label) + '</span><b>›</b></button>'; }).join('')) : '') };
  }

  function pagePanel() {
    var row = function (b, x, i, n) {
      var hid = is('hide', x.id), t = b.kind === 'tiles';
      return '<div class="arr' + (hid ? ' off' : '') + '"><span class="nm">' + esc(x.name) + '</span>' +
        B('▲', function () { saveOrder(b, x.id, -1); refresh(); }, 'ghost').replace('<button', '<button aria-label="Move ' + esc(x.name) + ' up"' + (i ? '' : ' disabled')) + B('▼', function () { saveOrder(b, x.id, 1); refresh(); }, 'ghost').replace('<button', '<button aria-label="Move ' + esc(x.name) + ' down"' + (i < n - 1 ? '' : ' disabled')) +
        (t ? '' : B('⋯', function () { open(function () { return cardPanel(x.id); }); }, 'ghost').replace('<button', '<button aria-label="Options for ' + esc(x.name) + '"')) +
        (page === 'settings' ? '' : '<input type="checkbox" data-oi="' + (reg.push({ type: 'switch', set: function (v) { put('hide', x.id, v ? null : 1); } }) - 1) + '"' + (hid ? '' : ' checked') + ' aria-label="Show ' + esc(x.name) + '">') + '</div>';
    };
    var cards = 0;
    return { title: 'Arrange this page', sub: page === 'settings' ? 'Move cards with the arrows.' : 'Move cards with the arrows. The switch shows or hides one.', html:
      info.blocks.slice().sort(function (a, b) { return (a.kind === 'cards') - (b.kind === 'cards'); }).map(function (b) { return group(b.kind === 'tiles' ? 'Numbers at the top' : cards++ ? 'Cards, next group' : 'Cards', b.items.map(function (x, i) { return row(b, x, i, b.items.length); }).join('')); }).join('') +
      (info.life ? group('Your life', F({ label: 'Show the section tiles', type: 'switch', value: !is('hide', 'life-tiles'), set: function (v) { put('hide', 'life-tiles', v ? null : 1); } }) + S.areas().map(function (a) { return link('areas', a.id, a.name); }).join('')) : '') +
      (set().cards[page] ? btns(B('Put this page back to how it came', function () { change('Page put back', function () { delete set().cards[page]; }); draw(); }, 'ghost')) : '') };
  }

  /* ---- chart look: wraps the chart builders so a card's own choices apply to whatever it draws ---- */
  var over = null, TALL = { bars: 190, line: 190, stacked: 210, lines: 200, groups: 200, clockline: 200 };
  O.chartFor = function (el) {
    over = null; if (!el) return;
    var card = el.closest('[data-ck]'); if (!card) return;
    over = { id: page + '/' + card.dataset.ck, look: is('chart', card.dataset.ck) || {} };
  };
  ['bars', 'line', 'stacked', 'lines', 'groups', 'clockline', 'grid', 'strip', 'radar', 'times', 'hbars'].forEach(function (n) {
    var was = CH[n];
    CH[n] = function (w, o) {
      if (!over) return was(w, o);
      var k = over.look, c = {}, x, s = seen[over.id] || (seen[over.id] = {}), flat = (n === 'bars' || n === 'line') && !o.min;
      if (flat) s.form = 1;
      if (o.color) s.color = 1;
      for (x in o) c[x] = o[x];
      if (k.color && o.color) c.color = k.color;
      if (k.h && TALL[n]) c.height = Math.round((o.height || TALL[n]) * (k.h === 'l' ? 1.6 : 0.68));
      return flat && k.form && k.form !== n ? (k.form === 'bars' ? BARS : LINE)(w, c) : was(w, c);
    };
    if (n === 'bars') BARS = was; if (n === 'line') LINE = was;
  });
  var BARS, LINE;

  /* ================= Settings cards ================= */
  O.settingsCard = function () {
    var ui = set().ui, sw = function (key, label) { return '<label class="sw"><span class="nm">' + label + '</span><input type="checkbox" data-ui="' + key + '"' + (ui[key] ? ' checked' : '') + ' data-key="ui-' + key + '"></label>'; };
    return '<section class="card" id="yours"><header><h3>' + U().icon('sliders') + ' Make it yours</h3></header><p class="sub">Press ⋯ on anything to rename, move, swap, copy, hide or delete it. “Arrange this page” is at the bottom of every page.</p>' +
      '<div class="fields"><div class="fld"><label for="u-dots">Show the ⋯ buttons</label><select id="u-dots" data-ui="dots" data-key="u-dots">' + [['all', 'On everything'], ['cards', 'On cards only'], ['off', 'Only in Settings']].map(function (o) { return '<option value="' + o[0] + '"' + (ui.dots === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div></div>' +
      '<p class="grp">Top bar</p>' + sw('navEasy', 'Easy day switch') + sw('navBank', 'XP in the bank') + sw('navLevel', 'Level') + sw('navGym', 'Workouts') + sw('navGrove', 'Grove') + sw('navStats', 'Stats') +
      '<p class="grp">Start over</p><div class="btnrow"><button class="btn sm ghost" data-act="opt-reset" data-kind="cards">Put every page back</button><button class="btn sm ghost" data-act="opt-reset" data-kind="all">Put every option back</button></div><p class="hint">Neither touches anything you have logged.</p></section>';
  };
  LD.actions['opt-reset'] = function (d) {
    if (d.kind === 'cards') return change('Every page is back to how it came', function () { set().cards = {}; });
    change('Options are back to how they came', function () {
      var s = set(); ['edit', 'gone', 'orders', 'lists', 'cards', 'later', 'group', 'days', 'text', 'every', 'cost', 'chart', 'xp'].forEach(function (k) { s[k] = {}; });
      s.order = []; s.minimum = null; s.planNext = null; s.ui.dots = 'all'; s.ui.questCount = 2; ['navEasy', 'navBank', 'navLevel', 'navGrove', 'navStats', 'navGym'].forEach(function (k) { s.ui[k] = true; });
      s.focus.label = S.baseList('labels')[0]; s.focus.mins = C.focus.mins;
    });
  };
  var NAMES = { areas: 'Section', habits: 'Habit', chores: 'Chore', trackers: 'Tracker', treats: 'Treat', meals: 'Meal', quests: 'Quest', milestones: 'Milestone', lifts: 'Library exercise', breaks: 'Movement break' };
  O.deletedCard = function () {
    var s = set(), out = [], nameOf = function (x) { return String(x.name || (x.id && s.text[x.id]) || x.text || x.id).replace('{n}', 'a few'); };
    for (var kind in NAMES) (C[kind] || []).concat(kind === 'areas' || kind === 'quests' || kind === 'lifts' || kind === 'breaks' ? [] : s.custom[kind] || []).forEach(function (x) { if (x.removed) out.push({ kind: kind, id: x.id, name: kind === 'habits' ? U().txt(x) : nameOf(x) }); });
    C.workouts.allPlans.forEach(function (p) { if (p.removed) out.push({ kind: 'plans', id: p.id, name: p.name }); else p.exercises.forEach(function (e) { if (e.removed) out.push({ kind: 'exercises', id: e.k, name: e.name }); }); });
    return '<section class="card" id="deleted"><header><h3>' + U().icon('list') + ' Deleted things</h3></header>' + (out.length ? '<p class="sub">Their history and XP were kept. Restore puts one back where it was.</p>' + out.map(function (x) {
      return '<div class="sw"><span class="nm">' + esc(x.name) + '<small>' + (NAMES[x.kind] || (x.kind === 'plans' ? 'Session' : 'Exercise')) + '</small></span><button class="btn sm" data-act="opt-restore" data-kind="' + x.kind + '" data-id="' + esc(x.id) + '">Restore</button></div>';
    }).join('') : '<p class="empty">Nothing deleted. Anything you delete waits here.</p>') + '</section>';
  };
  LD.actions['opt-restore'] = function (d) {
    if (d.kind === 'plans') plansEdit(function (ps) { delete one(ps, d.id).removed; });
    else if (d.kind === 'exercises') plansEdit(function (ps) { ps.forEach(function (p) { p.exercises.forEach(function (e) { if (e.k === d.id) delete e.removed; }); }); });
    else S.restore(d.kind, d.id);
    U().render(); U().toast('Restored');
  };
  /* for other files that add panels of their own (js/gym.js) */
  O.kit = { KIND: KIND, ADD: ADD, EXTRA: EXTRA, F: F, B: B, fields: fields, group: group, btns: btns, hint: hint, link: link, place: place, shuffle: shuffle, edited: edited,
            open: open, draw: draw, refresh: refresh, pop: pop, go: go, start: start, change: change, offer: offer, snapAll: snapAll, plansEdit: plansEdit, newId: newId, one: one, ids: ids };
})();
