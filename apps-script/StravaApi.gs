/**
 * Strava-Anbindung über die offizielle API (nur für freigeschaltete Sportler).
 *
 * Einrichtung (einmalig, Trainer):
 *  - Strava-App unter https://www.strava.com/settings/api (Callback-Domain: lennigee.github.io)
 *  - Skripteigenschaften: STRAVA_CLIENT_ID, STRAVA_CLIENT_SECRET (optional STRAVA_REDIRECT_URI)
 *  - Freischaltung pro Sportler im Blatt "Zugang", Spalte "Strava" = Ja
 *
 * Ablauf: Sportler tippt "Mit Strava verbinden" → Strava-Login → Rücksprung in die App mit
 * ?code=…&state=strava → Aktion stConnect → Token pro Sportler in den Skripteigenschaften.
 * Zugriff nur lesend (activity:read_all).
 */
var ST_API = 'https://www.strava.com/api/v3';
var ST_SCOPE = 'read,activity:read_all';

function stConf_() {
  var p = PropertiesService.getScriptProperties();
  return {
    id: String(p.getProperty('STRAVA_CLIENT_ID') || '').trim(),
    secret: String(p.getProperty('STRAVA_CLIENT_SECRET') || '').trim(),
    redirect: String(p.getProperty('STRAVA_REDIRECT_URI') || 'https://lennigee.github.io/ARCW_TP/').trim()
  };
}
function stKey_(name) { return 'sttok_' + String(name).replace(/[^A-Za-z0-9äöüÄÖÜß]/g, '_'); }
function stGetTok_(name) { var v = PropertiesService.getScriptProperties().getProperty(stKey_(name)); return v ? JSON.parse(v) : null; }
function stSetTok_(name, t) { PropertiesService.getScriptProperties().setProperty(stKey_(name), JSON.stringify(t)); }

function stAuthUrl_() {
  var c = stConf_();
  if (!c.id) return '';
  return 'https://www.strava.com/oauth/authorize?client_id=' + encodeURIComponent(c.id) + '&response_type=code' +
    '&redirect_uri=' + encodeURIComponent(c.redirect) + '&approval_prompt=auto&scope=' + encodeURIComponent(ST_SCOPE) + '&state=strava';
}

function stToken_(params) {
  var c = stConf_();
  if (!c.id || !c.secret) throw new Error('Strava ist noch nicht eingerichtet (Trainer).');
  params.client_id = c.id; params.client_secret = c.secret;
  var res = UrlFetchApp.fetch('https://www.strava.com/oauth/token', { method: 'post', payload: params, muteHttpExceptions: true });
  var code = res.getResponseCode();
  if (code !== 200) throw new Error('Strava-Anmeldung fehlgeschlagen (' + code + ')');
  var j = JSON.parse(res.getContentText());
  return { access: j.access_token, refresh: j.refresh_token, exp: Number(j.expires_at || 0) * 1000 - 300000, athlete: j.athlete || null };
}

function stAccess_(name) {
  var t = stGetTok_(name);
  if (!t) throw new Error('Strava ist für ' + name + ' nicht verbunden.');
  if (Date.now() > t.exp) {
    var n = stToken_({ grant_type: 'refresh_token', refresh_token: t.refresh });
    t.access = n.access; t.refresh = n.refresh || t.refresh; t.exp = n.exp;
    stSetTok_(name, t);
  }
  return t.access;
}

function stGet_(name, path) {
  var res = UrlFetchApp.fetch(ST_API + path, { headers: { Authorization: 'Bearer ' + stAccess_(name) }, muteHttpExceptions: true });
  var code = res.getResponseCode();
  if (code === 401) throw new Error('Strava-Verbindung abgelaufen – bitte neu verbinden.');
  if (code === 429) throw new Error('Strava-Limit erreicht – bitte in 15 Minuten erneut versuchen.');
  if (code !== 200) throw new Error('Strava antwortet nicht (' + code + ')');
  return JSON.parse(res.getContentText());
}

function stAllowed_(a) { return !!(a && a.strava); }

// ---------------------------------------------------------------- Aktionen für die App
function stStatus_(user, athleteName) {
  var a = resolveAthlete_(user, athleteName);
  var t = stGetTok_(a.name);
  var allowed = stAllowed_(a);
  return { strava: { configured: !!stConf_().id, allowed: allowed, connected: !!t, stuser: t ? t.stuser || '' : '', since: t ? t.since || '' : '', authUrl: allowed ? stAuthUrl_() : '' } };
}

function stConnect_(user, code) {
  if (!stAllowed_(user)) throw new Error('Strava ist für dich noch nicht freigeschaltet.');
  if (!code) throw new Error('Kein Code von Strava erhalten.');
  var t = stToken_({ grant_type: 'authorization_code', code: code });
  t.since = Utilities.formatDate(new Date(), 'Europe/Berlin', 'dd.MM.yyyy');
  t.athleteId = t.athlete ? String(t.athlete.id) : '';
  t.stuser = t.athlete ? [t.athlete.firstname, t.athlete.lastname].filter(String).join(' ') : '';
  delete t.athlete;
  stSetTok_(user.name, t);
  return stStatus_(user, user.name);
}

function stDisconnect_(user) {
  var t = stGetTok_(user.name);
  if (t) {
    try { UrlFetchApp.fetch('https://www.strava.com/oauth/deauthorize', { method: 'post', payload: { access_token: stAccess_(user.name) }, muteHttpExceptions: true }); } catch (e) { /* trotzdem lokal trennen */ }
  }
  PropertiesService.getScriptProperties().deleteProperty(stKey_(user.name));
  return stStatus_(user, user.name);
}

// Aktivitäten der letzten BACKDAYS Tage bis heute (für das Protokoll-Formular, wie das Nachtrage-Limit)
function stActivities_(user, athleteName) {
  var a = resolveAthlete_(user, athleteName);
  var tz = 'Europe/Berlin';
  var start = Utilities.parseDate(minLogDate_() + ' 00:00', tz, 'yyyy-MM-dd HH:mm').getTime() / 1000;
  var list = stGet_(a.name, '/athlete/activities?after=' + (start - 1) + '&per_page=50') || [];
  return { activities: list.map(stCompact_).sort(function (x, y) { return y.start < x.start ? -1 : y.start > x.start ? 1 : 0; }) };
}

function stCompact_(x) {
  return {
    id: String(x.id), name: x.name || '', type: x.sport_type || x.type || '', trainer: !!x.trainer,
    start: String(x.start_date_local || '').slice(0, 16), elapsed: x.elapsed_time || 0, moving: x.moving_time || 0,
    dist: x.distance || 0, hr: x.average_heartrate ? Math.round(x.average_heartrate) : null,
    hrMax: x.max_heartrate || null, cad: x.average_cadence || null, watt: x.average_watts ? Math.round(x.average_watts) : null
  };
}

// ---------------------------------------------------------------- Wochenimport (Trainer, im Editor ausführen)
/** Holt für alle verbundenen Sportler die Aktivitäten der Vorwoche (Mo–So) ins Blatt "Strava". */
function stravaVorwocheImportieren() {
  var now = new Date(), tz = 'Europe/Berlin';
  var dow = Number(Utilities.formatDate(now, tz, 'u'));
  var mon = new Date(now.getTime() - (dow - 1 + 7) * 86400000), sun = new Date(mon.getTime() + 6 * 86400000);
  var res = stravaApiImport_(Utilities.formatDate(mon, tz, 'yyyy-MM-dd'), Utilities.formatDate(sun, tz, 'yyyy-MM-dd'));
  Logger.log(JSON.stringify(res));
  return res;
}

function stravaApiImport_(from, to) {
  var tz = 'Europe/Berlin';
  var a0 = Utilities.parseDate(from + ' 00:00', tz, 'yyyy-MM-dd HH:mm').getTime() / 1000;
  var a1 = Utilities.parseDate(to + ' 23:59', tz, 'yyyy-MM-dd HH:mm').getTime() / 1000 + 60;
  var rows = [], per = {}, verl = [];
  var zones = typeof c2ZonesFromSheet_ === 'function' ? c2ZonesFromSheet_() : {};
  readAccess_().forEach(function (a) {
    if (!stGetTok_(a.name)) return;
    var t = stGetTok_(a.name);
    var list = stGet_(a.name, '/athlete/activities?after=' + (a0 - 1) + '&before=' + a1 + '&per_page=100') || [];
    per[a.name] = list.length;
    list.forEach(function (x) {
      var c = stCompact_(x);
      var dt = c.start ? Utilities.parseDate(c.start.replace('T', ' '), tz, 'yyyy-MM-dd HH:mm') : null;
      rows.push({
        id: c.id, athlete: a.name, athleteId: t.athleteId || '', date: dt ? Utilities.formatDate(dt, tz, 'dd.MM.yyyy') : '',
        time: c.start.slice(11, 16), type: c.type, sport: stSportGuess_(c), title: c.name, desc: x.description || '',
        elapsed: Math.round(c.elapsed / 6) / 10, moving: Math.round(c.moving / 6) / 10, km: c.dist ? Math.round(c.dist / 10) / 100 : '',
        pace: '', hrAvg: c.hr || '', hrMax: c.hrMax || '', cad: c.cad || '', watt: c.watt || '', kcal: x.kilojoules ? Math.round(x.kilojoules) : '',
        sets: '', volume: '', device: x.device_name || '', group: x.athlete_count > 1 ? (x.athlete_count - 1) + ' weitere' : '', photos: x.total_photo_count || 0
      });
      // Herzfrequenz-Verlauf (und Split bei Rudern) für die große Auswertung
      if (x.has_heartrate || /Row/.test(c.type)) {
        try { var v = stVerlauf_(a.name, c, zones[a.name]); if (v) verl.push(v); } catch (e) { /* Verlauf optional */ }
      }
    });
  });
  if (rows.length) stravaUpsert_(rows);
  if (verl.length) stVerlaufUpsert_(verl);
  return { activities: rows.length, verlaeufe: verl.length, perAthlete: per };
}

/**
 * Verlauf einer Aktivität im Format des Blatts "Strava-Verläufe":
 * B = "Sekunden;Puls×40;Split×40;SF×40;"  C = "Puls-Sekunden je Zone (6);Split-Sekunden je Zone (6)"
 */
function stVerlauf_(name, c, z) {
  var j = stGet_(name, '/activities/' + c.id + '/streams?keys=time,heartrate,velocity_smooth,cadence&key_by_type=true');
  if (!j || !j.time || !j.time.data || !j.time.data.length) return null;
  var t = j.time.data, hr = j.heartrate ? j.heartrate.data : null, vel = j.velocity_smooth ? j.velocity_smooth.data : null, cad = j.cadence ? j.cadence.data : null;
  var row = /Row/.test(c.type);
  var tot = t[t.length - 1] || 1, B = 40;
  var bins = function (arr, conv) {
    if (!arr) return '';
    var out = [];
    for (var b = 0; b < B; b++) {
      var t0 = tot * b / B, t1 = tot * (b + 1) / B, sum = 0, n = 0;
      for (var i = 0; i < t.length; i++) { if (t[i] >= t0 && t[i] < t1) { var v = conv ? conv(arr[i]) : arr[i]; if (v) { sum += v; n++; } } }
      out.push(n ? Math.round(sum / n) : 0);
    }
    return out.join(',');
  };
  var split = function (v) { return v > 0.5 ? Math.min(600, 500 / v) : 0; };
  var zh = [0, 0, 0, 0, 0, 0], zs = [0, 0, 0, 0, 0, 0];
  for (var i = 1; i < t.length; i++) {
    var dt = Math.min(10, t[i] - t[i - 1]);
    if (z && hr && hr[i] > 40) { var k = 0; while (k < 5 && hr[i] >= (z.hr[k] || 999)) k++; zh[k] += dt; }
    if (z && row && vel && vel[i] > 0.5) { var sp = 500 / vel[i], m = 0; while (m < 5 && sp <= (z.sp[m] || 0)) m++; zs[m] += dt; }
  }
  var sum = function (a) { return a.reduce(function (x, y) { return x + y; }, 0); };
  return {
    id: c.id,
    b: Math.round(tot) + ';' + bins(hr) + ';' + (row ? bins(vel, split) : '') + ';' + bins(cad) + ';',
    c: (sum(zh) ? zh.map(Math.round).join(',') : '') + ';' + (sum(zs) ? zs.map(Math.round).join(',') : '')
  };
}

function stVerlaufUpsert_(list) {
  var ss = SpreadsheetApp.getActive();
  var sh = ss.getSheetByName('Strava-Verläufe');
  if (!sh) { sh = ss.insertSheet('Strava-Verläufe'); sh.getRange(1, 1, 1, 3).setValues([['Aktivitäts-ID', 'Verlauf (Sekunden;Puls;Split;SF;-)', 'Zonen (Puls s;Split s)']]).setFontWeight('bold'); }
  sh.getRange('A:C').setNumberFormat('@');
  var last = sh.getLastRow(), idx = {};
  if (last > 1) sh.getRange(2, 1, last - 1, 1).getValues().forEach(function (r, i) { idx[String(r[0])] = i + 2; });
  var add = [];
  list.forEach(function (v) {
    var r = idx[String(v.id)];
    if (r) sh.getRange(r, 1, 1, 3).setValues([[String(v.id), v.b, v.c]]);
    else add.push([String(v.id), v.b, v.c]);
  });
  if (add.length) sh.getRange(sh.getLastRow() + 1, 1, add.length, 3).setValues(add);
}

function stSportGuess_(c) {
  var t = String(c.type || '');
  if (t === 'VirtualRow' || (t === 'Rowing' && c.trainer)) return 'Ergo';
  if (t === 'Rowing') return 'Rudern';
  if (/Ride/.test(t)) return c.trainer || t === 'VirtualRide' ? 'Spinning' : 'Rad';
  if (/Run/.test(t)) return 'Laufen';
  if (/Hike|Walk/.test(t)) return 'Wandern';
  if (t === 'AlpineSki' || t === 'Snowboard') return 'Ski (Abfahrt)';
  if (t === 'NordicSki' || t === 'BackcountrySki') return 'Ski (Langlauf)';
  if (t === 'Swim') return 'Schwimmen';
  if (t === 'InlineSkate') return 'Inliner';
  if (t === 'Yoga') return 'Yoga';
  return 'Sonstiges';
}

// Verlauf einer Aktivität für das Protokoll (Bild + Zonen): Tempo, Puls, Kadenz in 60 Abschnitten, Zeit in Zonen
function stStreams_(user, athleteName, id) {
  var a = resolveAthlete_(user, athleteName);
  if (!/^\d+$/.test(String(id || ''))) throw new Error('Ungültige Strava-Aktivität');
  var x = stGet_(a.name, '/activities/' + id);
  var j = stGet_(a.name, '/activities/' + id + '/streams?keys=time,heartrate,velocity_smooth,cadence&key_by_type=true') || {};
  var c = stCompact_(x);
  var t = j.time ? j.time.data : [], hr = j.heartrate ? j.heartrate.data : null, vel = j.velocity_smooth ? j.velocity_smooth.data : null, cad = j.cadence ? j.cadence.data : null;
  var tot = t.length ? t[t.length - 1] : 0, B = 60;
  var bins = function (arr, scale, ok) {
    if (!arr || !tot) return [];
    var s = [], n = [];
    for (var b = 0; b < B; b++) { s.push(0); n.push(0); }
    for (var i = 0; i < t.length; i++) { var v = arr[i]; if (!ok(v)) continue; var k = Math.min(B - 1, Math.floor(t[i] / tot * B)); s[k] += v; n[k]++; }
    return s.map(function (v, k) { return n[k] ? Math.round(v / n[k] * scale) : 0; });
  };
  var z = (typeof c2ZonesFromSheet_ === 'function' ? c2ZonesFromSheet_() : {})[a.name] || null;
  var row = /Row/.test(c.type);
  var zh = [0, 0, 0, 0, 0, 0], zs = [0, 0, 0, 0, 0, 0];
  for (var i = 1; i < t.length; i++) {
    var dt = Math.min(10, t[i] - t[i - 1]);
    if (z && hr && hr[i] > 40) { var k = 0; while (k < 5 && hr[i] >= (z.hr[k] || 999)) k++; zh[k] += dt; }
    if (z && row && vel && vel[i] > 0.5) { var sp = 500 / vel[i], m = 0; while (m < 5 && sp <= (z.sp[m] || 0)) m++; zs[m] += dt; }
  }
  return { stream: stClean_({
    id: c.id, name: c.name, type: c.type, trainer: c.trainer, start: c.start, elapsed: c.elapsed, moving: c.moving,
    dist: Math.round(c.dist || 0), elev: Math.round(x.total_elevation_gain || 0), hr: c.hr, hrMax: c.hrMax, cad: c.cad ? Math.round(c.cad) : null,
    watt: c.watt, kcal: x.calories ? Math.round(x.calories) : null, tot: Math.round(tot),
    hc: bins(hr, 1, function (v) { return v > 40; }), vc: bins(vel, 100, function (v) { return v > 0.3; }), cc: bins(cad, 1, function (v) { return v > 0; }),
    zh: zh.map(Math.round), zs: row ? zs.map(Math.round) : []
  }) };
}
function stClean_(s) {
  if (!s || !s.id) return null;
  var nums = function (a, max) { return Array.isArray(a) ? a.slice(0, max || 80).map(function (v) { return Math.round(Number(v) || 0); }) : []; };
  var n = function (v) { return v == null || v === '' || isNaN(Number(v)) ? null : Number(v); };
  return {
    id: String(s.id), name: String(s.name || '').slice(0, 80), type: String(s.type || '').slice(0, 30), trainer: !!s.trainer, start: String(s.start || '').slice(0, 16),
    elapsed: n(s.elapsed), moving: n(s.moving), dist: n(s.dist), elev: n(s.elev), hr: n(s.hr), hrMax: n(s.hrMax), cad: n(s.cad), watt: n(s.watt), kcal: n(s.kcal), tot: n(s.tot),
    hc: nums(s.hc), vc: nums(s.vc), cc: nums(s.cc), zh: nums(s.zh, 6), zs: nums(s.zs, 6)
  };
}
