/* Weather for a place the owner chooses: temperature, humidity and wind, now and over the next day.

   Source: Open-Meteo (free, no account or key). It is asked for one thing only, the weather at a rounded position
   (about a kilometre), and nothing from Grove is sent. The place is kept in settings.weather = { name, lat, lon }, so it
   syncs privately with everything else and is never written in this code. The last answer is kept on the device
   (localStorage 'grove.wx') so the page opens instantly and still shows something offline.

   Pages use: LD.weather.line() on the dashboard header, LD.weather.card() in Settings, and the page '#/weather'. */
(function () {
  'use strict';
  var S = LD.store, CH = LD.charts, esc = CH.esc, W = LD.weather = {};
  var U = function () { return LD.ui; }, KEY = 'grove.wx', FRESH = 15 * 60 * 1000, OLD = 60 * 60 * 1000;
  var API = 'https://api.open-meteo.com/v1/forecast', FIND = 'https://geocoding-api.open-meteo.com/v1/search';
  var FIELDS = 'temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m';
  var busy = false, failed = false, msg = '', found = null;

  W.place = function () { var p = S.state.settings.weather; return p && isFinite(p.lat) && isFinite(p.lon) ? p : null; };
  function idOf(p) { return p.lat + ',' + p.lon; }
  function read() {
    var p = W.place(), x = null;
    try { x = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
    return p && x && x.id === idOf(p) && x.cur && x.hr && x.hr.time ? x : null;
  }

  /* ---------------- words ---------------- */
  var PTS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'], LONG = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
  function pt(deg) { return ((Math.round(deg / 45) % 8) + 8) % 8; }
  function n0(v) { return v == null ? '–' : String(Math.round(v)); }
  function from(deg, speed) { return deg == null ? '–' : speed != null && speed < 1 ? 'Still' : 'From the ' + LONG[pt(deg)]; }
  /* an arrow pointing the way the air is moving: a northerly comes from the north, so it points down the page */
  function arrow(deg) { return '<svg class="wxarrow" viewBox="0 0 24 24" aria-hidden="true" style="transform:rotate(' + (Math.round(deg) + 180) + 'deg)"><path d="M12 20V5M6.5 10.5L12 4.5l5.5 6"/></svg>'; }
  function clockOf(ms) { var d = new Date(ms); return CH.clock(d.getHours() * 60 + d.getMinutes()); }
  function hourName(t) { return CH.clock(+t.slice(11, 13) * 60); }

  /* ---------------- fetching ---------------- */
  W.refresh = function (force) {
    var p = W.place(), x = read();
    if (!p || busy || (!force && x && Date.now() - x.at < FRESH)) return Promise.resolve();
    busy = true;
    return fetch(API + '?latitude=' + p.lat + '&longitude=' + p.lon + '&current=' + FIELDS + ',apparent_temperature&hourly=' + FIELDS + '&forecast_days=3&timezone=auto')
      .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .then(function (j) {
        if (!j.current || !j.hourly || !j.hourly.time) throw new Error('shape');
        failed = false;
        try { localStorage.setItem(KEY, JSON.stringify({ id: idOf(p), at: Date.now(), off: j.utc_offset_seconds || 0, cur: j.current, hr: j.hourly })); } catch (e) {}
      })
      .catch(function () { failed = true; })
      .then(function () { busy = false; show(); });
  };
  /* put new numbers on screen without redrawing the page, unless the weather page itself is open */
  function show() {
    if (location.hash === '#/weather') return U().render();
    var el = document.querySelector('[data-wx]');
    if (el) el.outerHTML = W.line();
  }

  /* ---------------- the line on the dashboard header ---------------- */
  W.line = function () {
    var p = W.place(), x = read();
    if (!p) return S.state.demo ? '' : '<a class="wxline" data-wx href="#/settings/weather">' + U().icon('thermo') + ' Add the weather</a>';
    if (!x) return '<a class="wxline" data-wx href="#/weather">' + U().icon('thermo') + (failed ? ' Weather is not available right now' : ' Getting the weather') + '</a>';
    var c = x.cur, calm = c.wind_speed_10m < 1;
    return '<a class="wxline" data-wx href="#/weather" aria-label="Weather in ' + esc(p.name) + ': ' + n0(c.temperature_2m) + ' degrees, ' + n0(c.relative_humidity_2m) + ' percent humidity, wind ' + from(c.wind_direction_10m, c.wind_speed_10m).toLowerCase() + '. Open details">' +
      '<span>' + U().icon('thermo') + '<b>' + n0(c.temperature_2m) + '°</b></span><span>' + U().icon('drop') + n0(c.relative_humidity_2m) + '% humidity</span>' +
      '<span>' + (calm ? U().icon('wind') + 'No wind' : arrow(c.wind_direction_10m) + PTS[pt(c.wind_direction_10m)] + ' wind, ' + n0(c.wind_speed_10m) + ' km/h') + '</span>' +
      (Date.now() - x.at > OLD ? '<span class="old">as of ' + clockOf(x.at) + '</span>' : '') + '</a>';
  };

  /* ---------------- the weather page ---------------- */
  function hours(x) {
    var now = new Date(Date.now() + x.off * 1000).toISOString().slice(0, 13), h = x.hr, i = 0, out = [];
    while (i < h.time.length && h.time[i].slice(0, 13) < now) i++;
    for (; i < h.time.length && out.length < 24; i++) out.push({ t: h.time[i], temp: h.temperature_2m[i], hum: h.relative_humidity_2m[i], ws: h.wind_speed_10m[i], wd: h.wind_direction_10m[i] });
    /* the first point is the live reading, so 'Now' always matches the numbers at the top */
    var c = x.cur;
    if (out.length && Date.now() - x.at < OLD) out[0] = { t: out[0].t, temp: c.temperature_2m, hum: c.relative_humidity_2m, ws: c.wind_speed_10m, wd: c.wind_direction_10m };
    return out;
  }
  function windChart(w, hs) {
    var step = [1, 2, 3, 4, 6].filter(function (k) { return w / Math.ceil(hs.length / k) >= 44; })[0] || 8, show = hs.filter(function (_, i) { return i % step === 0; }), cw = w / show.length;
    var s = '<svg viewBox="0 0 ' + w + ' 104" width="' + w + '" height="104" role="img" aria-label="Wind direction and speed over the next day">';
    show.forEach(function (h, i) {
      var x = Math.round((i + 0.5) * cw * 10) / 10, has = h.wd != null;
      s += '<g class="col" tabindex="0" data-tip="' + CH.tip(hourName(h.t), [[n0(h.ws) + ' km/h', from(h.wd, h.ws)]]) + '"><rect class="hit" x="' + (i * cw).toFixed(1) + '" y="0" width="' + cw.toFixed(1) + '" height="104"/>' +
        '<text class="ax" x="' + x + '" y="12" text-anchor="middle">' + (i ? hourName(h.t) : 'Now') + '</text>' +
        (has ? '<g transform="translate(' + x + ' 40) rotate(' + (Math.round(h.wd) + 180) + ')"><path class="wxa" d="M0 12V-11M-6.5 -4.5L0 -11.5L6.5 -4.5"/></g>' : '') +
        '<text class="rowl" x="' + x + '" y="76" text-anchor="middle">' + (has ? PTS[pt(h.wd)] : '–') + '</text><text class="ax" x="' + x + '" y="94" text-anchor="middle">' + n0(h.ws) + '</text></g>';
    });
    return s + '</svg>';
  }
  LD.pages.weather = function () {
    var ui = U(), p = W.place(), x = read();
    if (!p) return '<h2 class="section-title" style="margin-top:4px">Weather</h2><div class="cards">' + W.card() + '</div>';
    var head = '<h2 class="section-title" style="margin-top:4px">Weather in ' + esc(p.name) + '</h2>';
    if (!x) return head + '<section class="card"><p class="empty">' + (failed ? 'The weather is not available right now. Check your connection, then try again.' : 'Getting the weather.') + '</p><div class="btnrow"><button class="btn" data-act="wx-now">Try again</button></div></section>';
    var c = x.cur, hs = hours(x), day = new Date(Date.now() + x.off * 1000).toISOString().slice(0, 10);
    var td = x.hr.temperature_2m.filter(function (v, i) { return v != null && x.hr.time[i].slice(0, 10) === day; });
    if (td.length && c.temperature_2m != null && Date.now() - x.at < OLD) td.push(c.temperature_2m);
    var tiles = '<div class="tiles">' +
      ui.tile('Temperature', n0(c.temperature_2m) + '°C', 'feels like ' + n0(c.apparent_temperature) + '°' + (td.length ? ' · today ' + n0(Math.min.apply(null, td)) + '° to ' + n0(Math.max.apply(null, td)) + '°' : '')) +
      ui.tile('Humidity', n0(c.relative_humidity_2m) + '%', 'moisture in the air') +
      ui.tile('Wind direction', c.wind_speed_10m < 1 || c.wind_direction_10m == null ? 'Still' : arrow(c.wind_direction_10m) + ' ' + PTS[pt(c.wind_direction_10m)], c.wind_speed_10m < 1 ? 'hardly any wind' : from(c.wind_direction_10m).toLowerCase()) +
      ui.tile('Wind speed', n0(c.wind_speed_10m) + ' <small>km/h</small>', '') + '</div>';
    var cards = '';
    if (hs.length > 1) {
      var lab = hs.map(function (h, i) { return i ? hourName(h.t) : 'Now'; }), temps = hs.map(function (h) { return h.temp; }), ok = temps.filter(function (v) { return v != null; });
      var lo = Math.floor((Math.min.apply(null, ok) - 1) / 5) * 5, hi = Math.ceil((Math.max.apply(null, ok) + 1) / 5) * 5;
      cards = ui.chartCard(ui.icon('thermo') + ' Temperature, next 24 hours', 'Hour by hour, in °C.', function (w) {
        return CH.line(w, { name: 'Temperature', values: temps, labels: lab, color: '#d95926', min: lo, max: hi, tickN: Math.max(1, (hi - lo) / 5), mark: 0, fmt: function (v) { return n0(v) + '°'; }, axisFmt: function (v) { return n0(v) + '°'; } });
      }) + ui.chartCard(ui.icon('drop') + ' Humidity, next 24 hours', 'How damp the air is. Higher feels stickier.', function (w) {
        return CH.line(w, { name: 'Humidity', values: hs.map(function (h) { return h.hum; }), labels: lab, color: '#3987e5', max: 100, mark: 0, fmt: function (v) { return n0(v) + '%'; } });
      }) + ui.chartCard(ui.icon('wind') + ' Wind, next 24 hours', 'Arrows point the way the air is moving. The letters say where it comes from, and the number is km/h.', function (w) { return windChart(w, hs); },
        { head: ['Time', 'Temperature', 'Humidity', 'Wind'], rows: hs.map(function (h, i) { return [lab[i], n0(h.temp) + '°C', n0(h.hum) + '%', from(h.wd, h.ws) + ', ' + n0(h.ws) + ' km/h']; }) }, null, 'span2');
    }
    return head + tiles + '<div class="cards">' + cards + '</div><p class="hint">' + (failed ? 'Could not update just now. ' : '') + 'Updated at ' + clockOf(x.at) + '. A forecast estimate for the area, not a reading from your street. Weather data by <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo.com</a>. <a href="#/settings/weather">Change the place</a></p>';
  };

  /* ---------------- choosing the place, in Settings ---------------- */
  W.card = function () {
    var ui = U(), p = W.place();
    return '<section class="card" id="weather"><header><h3>' + ui.icon('thermo') + ' Weather</h3></header><p class="sub">' +
      (p ? 'Showing <b>' + esc(p.name) + '</b> at the top of the dashboard.' : 'Temperature, humidity and wind at the top of the dashboard. Type your suburb to switch it on.') + '</p>' +
      (found ? '<p class="sub">Which one?</p><div class="chips wrap">' + found.map(function (r, i) { return '<button class="chip" data-act="wx-pick" data-i="' + i + '" data-key="wx-' + i + '">' + esc(r.full) + '</button>'; }).join('') + '</div>' : '') +
      '<form class="addrow" data-form="wx-place"><input type="text" name="t" maxlength="60" placeholder="Suburb or town" aria-label="Suburb or town for the weather" autocomplete="off" required data-key="wx-in"><button class="btn sm primary">' + (p ? 'Change place' : 'Show weather') + '</button>' +
      (p ? '<button type="button" class="btn sm ghost" data-act="wx-off">Turn off</button>' : '') + '</form>' + (msg ? '<p class="hint" role="status">' + esc(msg) + '</p>' : '') +
      '<p class="hint">Only a rough position is sent to the weather service, nothing else from Grove.</p></section>';
  };
  function choose(r) {
    S.state.settings.weather = { name: r.name, lat: r.lat, lon: r.lon };
    found = null; msg = ''; failed = false;
    S.save(); U().render(); U().toast('Weather set to ' + r.name);
    W.refresh(true);
  }
  function search(text) {
    var q = text.split(',')[0].trim().replace(/^mt\.?\s+/i, 'Mount ');
    msg = 'Looking for it.'; found = null;
    fetch(FIND + '?name=' + encodeURIComponent(q) + '&count=6&language=en&format=json').then(function (r) { if (!r.ok) throw new Error('http'); return r.json(); }).then(function (j) {
      var rs = (j.results || []).filter(function (r) { return isFinite(r.latitude) && isFinite(r.longitude); }).map(function (r) {
        return { name: r.name, full: [r.name, r.admin1, r.country].filter(Boolean).join(', '), lat: Math.round(r.latitude * 100) / 100, lon: Math.round(r.longitude * 100) / 100 };
      });
      if (rs.length === 1) return choose(rs[0]);
      found = rs.length ? rs : null; msg = rs.length ? '' : 'No place found with that name. Check the spelling, or try the next suburb over.';
      U().render();
    }).catch(function () { msg = 'Could not look that up. Check your connection and try again.'; U().render(); });
  }
  LD.actions['wx-pick'] = function (d) { if (found && found[+d.i]) choose(found[+d.i]); };
  LD.actions['wx-off'] = function () { S.state.settings.weather = null; found = null; msg = ''; S.save(); U().render(); };
  LD.actions['wx-now'] = function () { failed = false; U().render(); W.refresh(true); };
  var earlier = LD.onSubmit;
  LD.onSubmit = function (kind, form, text) {
    if (kind === 'wx-place') { search(text); return true; }
    return earlier ? earlier(kind, form, text) : false;
  };

  /* keep it current while Grove is open and when it is opened again */
  document.addEventListener('visibilitychange', function () { if (!document.hidden) W.refresh(); });
  window.addEventListener('online', function () { W.refresh(); });
  setInterval(function () { if (!document.hidden) W.refresh(); }, 5 * 60 * 1000);
})();
