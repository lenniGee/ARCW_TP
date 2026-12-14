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
  var rows = [], per = {};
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
    });
  });
  if (rows.length) stravaUpsert_(rows);
  return { activities: rows.length, perAthlete: per };
}

function stSportGuess_(c) {
  var t = String(c.type || '');
  if (t === 'VirtualRow' || (t === 'Rowing' && c.trainer)) return 'Ergo';
  if (t === 'Rowing') return 'Rudern';
  if (/Ride/.test(t)) return c.trainer || t === 'VirtualRide' ? 'Spinning' : 'Rad';
  if (/Run/.test(t)) return 'Laufen';
  if (t === 'Swim') return 'Schwimmen';
  if (t === 'InlineSkate') return 'Inliner';
  if (t === 'Yoga') return 'Yoga';
  return 'Sonstiges';
}
