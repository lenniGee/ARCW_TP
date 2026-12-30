/* ARCW Training – Web-App (Vanilla JS, keine Abhängigkeiten) */
(function () {
  'use strict';

  // ------------------------------------------------------------ Hilfsfunktionen
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem('arcw_' + k)); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem('arcw_' + k, JSON.stringify(v)); } catch (e) { /* egal */ } },
    del(k) { try { localStorage.removeItem('arcw_' + k); } catch (e) { /* egal */ } }
  };
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const parseISO = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
  const addDays = (s, n) => { const d = parseISO(s); d.setDate(d.getDate() + n); return iso(d); };
  const todayISO = () => iso(new Date());
  const mondayOf = (s) => { const d = parseISO(s); const wd = (d.getDay() + 6) % 7; d.setDate(d.getDate() - wd); return iso(d); };
  const DOW = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
  const DOWL = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
  const fmtShort = (s) => { const d = parseISO(s); return DOW[d.getDay()] + ', ' + pad(d.getDate()) + '.' + pad(d.getMonth() + 1) + '.'; };
  const fmtLong = (s) => { const d = parseISO(s); return DOWL[d.getDay()] + ', ' + d.getDate() + '.' + (d.getMonth() + 1) + '.' + d.getFullYear(); };
  const fmtNum = (n, digits) => n == null ? '–' : Number(n).toLocaleString('de-DE', { maximumFractionDigits: digits == null ? 0 : digits });
  const fmtMin = (m) => { m = Math.round(m || 0); if (m < 60) return m + ' min'; return Math.floor(m / 60) + ' h ' + pad(m % 60) + ' min'; };
  const firstName = (n) => String(n).split(' ')[0];

  const ICON = {
    today: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="17" rx="2"/><path d="M8 2v4M16 2v4M3 10h18"/><circle cx="12" cy="15" r="1.5" fill="currentColor"/></svg>',
    plan: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>',
    stats: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><path d="M7 16v-5M12 16V8M17 16v-8"/></svg>',
    hall: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/></svg>',
    team: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-3.5 3-6 7-6s7 2.5 7 6"/><circle cx="17.5" cy="9" r="2.5"/><path d="M17 14c2.8 0 5 1.8 5 5"/></svg>',
    zones: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19a8 8 0 0 1 16 0"/><path d="M12 19l4.5-6.5"/><path d="M3 19h18"/></svg>',
    left: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
    right: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>',
    camera: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>'
  };

  // ------------------------------------------------------------ Zustand
  const S = {
    auth: store.get('auth'),     // {name, pin}
    user: null,                  // {name, role, ...}
    data: null,                  // Sportler-Daten
    coach: null,                 // Trainer-Daten
    hall: null,
    view: 'today',
    date: todayISO(),
    planWeekStart: null,
    coachAthlete: null,          // Name des Sportlers in der Trainer-Detailansicht
    coachTab: 'stats',
    hallMode: 'week',
    expanded: {}
  };

  // ------------------------------------------------------------ API
  async function api(action, payload) {
    if (!window.CONFIG || !CONFIG.API_URL || /PLACEHOLDER/.test(CONFIG.API_URL)) throw new Error('API-URL fehlt in config.js');
    const body = Object.assign({ action }, S.auth || {}, payload || {});
    const res = await fetch(CONFIG.API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body),
      redirect: 'follow'
    });
    let j;
    try { j = await res.json(); } catch (e) { throw new Error('Server nicht erreichbar'); }
    if (!j.ok) throw new Error(j.error || 'Fehler');
    return j;
  }

  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove('show'), 2600);
  }

  // ------------------------------------------------------------ Kontext (Sportler-Sicht)
  function athleteCtx(name) {
    if (S.user && S.user.role === 'coach') {
      const C = S.coach;
      const a = C.athletes.find((x) => x.name === name);
      if (!a) return null;
      return {
        athlete: a,
        plan: C.plans[a.plan] || { units: [], weeks: [] },
        kraft: a.kraft ? C.kraft[a.kraft] : null,
        logs: C.logs.filter((l) => l.athlete === a.name),
        settings: C.settings,
        zones: C.zones ? C.zones[a.name] || null : null,
        zoneTable: C.zoneTables ? C.zoneTables[a.name] || null : null,
        ergotest: C.ergotests ? C.ergotests[a.name] || null : null,
        isCoach: true
      };
    }
    const D = S.data;
    return { athlete: D.athlete, plan: D.plan, kraft: D.kraft, logs: D.logs, settings: D.settings, zones: D.zones || null, zoneTable: D.zoneTable || null, ergotest: D.ergotest || null, isCoach: false };
  }

  function logsForUnit(ctx, unit) { return ctx.logs.filter((l) => l.unitKey === unit.key); }
  function logMinutes(l) { if (l.sick || l.missed) return 0; return l.minutes != null ? l.minutes : (l.planMinutes || 0); }

  // ------------------------------------------------------------ Laden
  async function loadAll(silent) {
    if (!silent) render('loading');
    const res = await api('login');
    S.user = res.user;
    if (S.user.role === 'coach') {
      S.coach = await api('coach');
      store.set('cache_coach', S.coach);
      if (!['ctoday', 'cplan', 'team', 'hall', 'athlete'].includes(S.view)) S.view = 'ctoday';
    } else {
      S.data = await api('athlete');
      store.set('cache_athlete', S.data);
      if (!['today', 'plan', 'stats', 'zones', 'hall'].includes(S.view)) S.view = 'today';
    }
  }

  async function reloadData() {
    try {
      if (S.user.role === 'coach') S.coach = await api('coach');
      else S.data = await api('athlete');
      S.hall = null;
      render();
    } catch (e) { toast(e.message); }
  }

  // ------------------------------------------------------------ Login
  async function showLogin(errMsg) {
    $('#tabbar').hidden = true;
    $('#who').innerHTML = '';
    const app = $('#app');
    app.innerHTML = `
      <div class="login card">
        <h1>Willkommen</h1>
        <p class="muted">Melde dich mit deinem Namen und deiner PIN an.</p>
        <label class="f" for="ln">Name</label>
        <select class="in" id="ln"><option value="">Lädt …</option></select>
        <label class="f" for="lp">PIN</label>
        <input class="in pin" id="lp" type="password" inputmode="numeric" autocomplete="current-password" maxlength="8" placeholder="••••">
        <button class="btn block mt" id="lb">Anmelden</button>
        <div class="err" id="le">${esc(errMsg || '')}</div>
        <p class="faint mt">PIN vergessen? Kurz beim Trainer melden.</p>
      </div>`;
    try {
      const r = await api('names');
      const sel = $('#ln');
      const athletes = r.names.filter((n) => n.role !== 'coach').sort((a, b) => a.name.localeCompare(b.name, 'de'));
      const coaches = r.names.filter((n) => n.role === 'coach');
      sel.innerHTML = '<option value="">Name wählen …</option>' +
        athletes.map((n) => `<option>${esc(n.name)}</option>`).join('') +
        (coaches.length ? '<optgroup label="Trainer">' + coaches.map((n) => `<option>${esc(n.name)}</option>`).join('') + '</optgroup>' : '');
      const last = store.get('lastName');
      if (last) sel.value = last;
    } catch (e) { $('#le').textContent = e.message; }
    const go = async () => {
      const name = $('#ln').value, pin = $('#lp').value.trim();
      if (!name || !pin) { $('#le').textContent = 'Bitte Name und PIN eingeben'; return; }
      $('#lb').disabled = true; $('#le').textContent = '';
      S.auth = { name, pin };
      try {
        await loadAll(true);
        store.set('auth', S.auth);
        store.set('lastName', name);
        render();
        if (store.get('c2code')) { await c2Finish(); render(); }
      } catch (e) {
        S.auth = null;
        $('#le').textContent = e.message;
        $('#lb').disabled = false;
      }
    };
    $('#lb').onclick = go;
    $('#lp').addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
  }

  function logout() {
    S.auth = null; S.user = null; S.data = null; S.coach = null; S.cplanGroup = null; S.c2 = null; S.st = null; S.hall = null; S.view = null; S.date = todayISO(); S.planWeekStart = null;
    store.del('auth'); store.del('cache_athlete'); store.del('cache_coach');
    showLogin();
  }

  // ------------------------------------------------------------ Rahmen
  function renderChrome() {
    const u = S.user;
    $('#who').innerHTML = `${u.role === 'coach' ? `<button id="prof" class="profbtn" aria-label="Profil">${esc(u.name)}</button>` : `<span>${esc(firstName(u.name))}</span>`}<button id="lo">Abmelden</button>`;
    $('#lo').onclick = logout;
    if ($('#prof')) $('#prof').onclick = openProfile;
    const tabs = u.role === 'coach'
      ? [['ctoday', 'Heute', ICON.today], ['cplan', 'Plan', ICON.plan], ['team', 'Sportler', ICON.team], ['hall', 'Hall of Fame', ICON.hall]]
      : [['today', 'Heute', ICON.today], ['plan', 'Plan', ICON.plan], ['stats', 'Auswertung', ICON.stats], ['zones', 'Zonen', ICON.zones], ['hall', 'Hall of Fame', ICON.hall]];
    const tb = $('#tabbar');
    tb.hidden = false;
    const activeView = S.view === 'athlete' ? 'team' : S.view;
    tb.innerHTML = tabs.map(([k, l, i]) => `<button data-v="${k}" class="${activeView === k ? 'active' : ''}">${i}<span>${l}</span></button>`).join('');
    $$('button', tb).forEach((b) => b.onclick = () => { S.view = b.dataset.v; if (S.view === 'today' || S.view === 'ctoday') S.date = todayISO(); if (S.view === 'cplan') S.planWeekStart = null; render(); window.scrollTo(0, 0); });
  }

  function openProfile() {
    const root = $('#modal-root');
    const info = (S.coach && S.coach.loginInfo) || null;
    const ago = (iso) => {
      const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
      if (m < 2) return 'gerade eben';
      if (m < 60) return 'vor ' + m + ' Minuten';
      const h = Math.round(m / 60); if (h < 24) return 'vor ' + h + (h === 1 ? ' Stunde' : ' Stunden');
      const d = Math.round(h / 24); return 'vor ' + d + (d === 1 ? ' Tag' : ' Tagen');
    };
    const fmtTs = (iso) => { const d = new Date(iso); return d.toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' }) + ', ' + d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) + ' Uhr'; };
    const rows = info ? info.map((x) => `<div class="card" style="margin:12px 0 0"><div class="faint">Letzter Login von</div><div style="font-size:18px;font-weight:700">${esc(x.name)}</div>
      <div class="mt">${x.last ? `<b>${esc(fmtTs(x.last))}</b><div class="faint">${esc(ago(x.last))}</div>` : '<span class="faint">Noch kein Login erfasst (Aufzeichnung seit 14.12.2026)</span>'}</div></div>`).join('') : '';
    root.innerHTML = `<div class="modal-back"><div class="modal" role="dialog" aria-modal="true" aria-label="Profil">
      <div class="modal-head"><div><h2>${esc(S.user.name)}</h2><div class="faint">Trainer</div></div><button class="iconbtn" id="pclose" aria-label="Schließen">✕</button></div>
      ${rows}<div class="row mt"><button class="btn secondary" id="pok">Schließen</button></div></div></div>`;
    document.body.style.overflow = 'hidden';
    const close = () => { root.innerHTML = ''; document.body.style.overflow = ''; };
    $('#pclose').onclick = close; $('#pok').onclick = close;
    $('.modal-back', root).onclick = (e) => { if (e.target.classList.contains('modal-back')) close(); };
  }

  // ------------------------------------------------------------ Bild-Ansicht (Fotos aus dem Protokoll)
  const IMG_CACHE = {};
  async function openFileView(logId, idx) {
    const root = $('#modal-root');
    const key = logId + '|' + idx;
    root.innerHTML = `<div class="modal-back"><div class="modal imgview" role="dialog" aria-modal="true" aria-label="Bild">
      <div class="modal-head"><div><h2 id="ivt">Bild</h2><div class="faint" id="ivs"></div></div><button class="iconbtn" id="ivclose" aria-label="Schließen">✕</button></div>
      <div id="ivbody"><div class="loading">Lädt …</div></div></div></div>`;
    document.body.style.overflow = 'hidden';
    const close = () => { root.innerHTML = ''; document.body.style.overflow = ''; };
    $('#ivclose').onclick = close;
    $('.modal-back', root).onclick = (e) => { if (e.target.classList.contains('modal-back')) close(); };
    try {
      const r = IMG_CACHE[key] || (IMG_CACHE[key] = await api('file', { id: logId, idx: Number(idx) }));
      if (!$('#ivbody')) return;
      $('#ivt').textContent = r.part ? r.part : 'Foto';
      $('#ivs').textContent = (r.name || '').replace(/\.[a-z]+$/i, '').replace(/_/g, ' ');
      $('#ivbody').innerHTML = `<img src="data:${esc(r.mime)};base64,${r.data}" alt="${esc(r.part || 'Foto')}" style="width:100%;height:auto;border-radius:10px;display:block">
        <div class="row mt"><a class="btn secondary" download="${esc(r.name || 'bild.jpg')}" href="data:${esc(r.mime)};base64,${r.data}">Bild speichern</a><button class="btn secondary" id="ivok">Schließen</button></div>`;
      $('#ivok').onclick = close;
    } catch (e) { delete IMG_CACHE[key]; if ($('#ivbody')) $('#ivbody').innerHTML = `<div class="note">${esc(e.message || 'Bild konnte nicht geladen werden.')}</div>`; }
  }
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-fview]'); if (!b) return; e.preventDefault(); const [id, i] = b.dataset.fview.split('|'); openFileView(id, i); });

  function render(state) {
    const app = $('#app');
    if (state === 'loading') { app.innerHTML = '<div class="loading">Lädt …</div>'; return; }
    if (!S.user) return showLogin();
    renderChrome();
    switch (S.view) {
      case 'today': return renderToday(app, athleteCtx());
      case 'plan': return renderPlan(app, athleteCtx());
      case 'stats': return renderStats(app, athleteCtx());
      case 'zones': return renderZones(app, athleteCtx());
      case 'hall': return renderHall(app);
      case 'ctoday': return renderCoachToday(app);
      case 'cplan': return renderCoachPlan(app);
      case 'team': return renderTeam(app);
      case 'athlete': return renderCoachAthlete(app);
    }
  }

  // ------------------------------------------------------------ Einheiten-Karte
  function sectionsHTML(sec, fallback) {
    const parts = [['warmup', 'Warm-up'], ['main', 'Hauptteil'], ['cooldown', 'Cool-down'], ['other', '']];
    let html = '';
    // neues Format ohne Warm-up/Cool-down: jede Zeile "90' Rudern Z2, ..." = ein Bestandteil
    if (sec && !sec.warmup && !sec.main && !sec.cooldown && sec.other && /^\d+\s*['’]/m.test(sec.other)) {
      sec.other.split('\n').forEach((line) => {
        const l = line.trim(); if (!l) return;
        const m = l.match(/^(\d+)\s*['’]\s*(.*)$/);
        html += m ? `<div class="lbl">${esc(m[1])} min</div><div class="txt">${esc(m[2])}</div>` : `<div class="lbl"></div><div class="txt"><b>${esc(l)}</b></div>`;
      });
      return `<div class="sec">${html}</div>`;
    }
    parts.forEach(([k, l]) => {
      if (!sec || !sec[k]) return;
      const m = sec[k].match(/^(warm[\s-]?up|hauptteil|cool[\s-]?down)\s*(?:\(([^)]*)\))?\s*:?\s*/i);
      const dur = m && m[2] ? ' · ' + m[2] : '';
      const t = m ? sec[k].slice(m[0].length) : sec[k];
      html += `<div class="lbl">${esc((l || 'Info') + dur)}</div><div class="txt">${esc(t)}</div>`;
    });
    if (!html && fallback) html = `<div class="lbl">Info</div><div class="txt">${esc(fallback)}</div>`;
    return html ? `<div class="sec">${html}</div>` : '';
  }

  function kraftExercises(ctx, unit) {
    if (unit.type !== 'kraft') return { list: [], source: '' };
    const k = ctx.kraft;
    // Übungen mit Jahrgang („Nur 1./2. Jahr“): Sportler sehen nur ihre Variante (ohne Eintrag = 1. Jahr), die Gruppenansicht zeigt beide
    const yr = ctx.groupView ? 0 : (Number(ctx.athlete && ctx.athlete.jahr) || 1);
    const byYear = (list) => list.filter((e) => !e.year || !yr || e.year === yr);
    if (k && k.blocks && k.order && k.order.length) {
      const want = unit.kraftBlock;
      // Kraft-Blatt mit nur einem Plan (z. B. B-Junioren): „Plan B/C/D“ im Trainingsplan meint die Progressionsstufe, nicht einen eigenen Block
      if (k.order.length === 1) return { list: byYear(k.blocks[k.order[0]].exercises), source: 'sheet', block: want || k.order[0] };
      if (want && k.blocks[want]) return { list: byYear(k.blocks[want].exercises), source: 'sheet', block: want };
      if (want) return { list: [], source: '', missing: want };
    }
    if (unit.exercises && unit.exercises.length) return { list: unit.exercises.map((e) => ({ name: e.name, reps: e.sets, weighted: true })), source: 'text' };
    return { list: [], source: '' };
  }

  function exerciseTable(ctx, unit) {
    const ex = kraftExercises(ctx, unit);
    if (ex.missing) return `<div class="note">Kraftplan „Plan ${esc(ex.missing)}“ ist im Kraft-Blatt noch nicht hinterlegt.</div>`;
    if (ex.source !== 'sheet' || !ex.list.length) return '';
    const rows = ex.list.map((e) => `<tr><td>${esc(e.nr)}</td><td><b>${esc(e.name)}</b>${e.year ? ` <span class="chip">${e.year}. Jahr</span>` : ''}${e.material ? `<div class="faint">${esc(e.material)}</div>` : ''}${e.hint ? `<div class="faint">${esc(e.hint)}</div>` : ''}${e.video ? `<div><a href="${esc(e.video)}" target="_blank" rel="noopener">Video ansehen</a></div>` : ''}</td><td class="num">${esc(e.sets)}×${esc(e.reps)}</td><td class="num">${e.pause !== '' && e.pause != null ? esc(e.pause) + ' s' : ''}</td></tr>`).join('');
    return `<details class="ersatz" ${S.expanded['kx' + unit.key] ? 'open' : ''} data-x="kx${esc(unit.key)}"><summary>Kraftplan ${esc(ex.block)} anzeigen (${ex.list.length} Übungen)</summary>
      <div class="tablewrap exlist"><table><thead><tr><th>Nr.</th><th>Übung</th><th class="num">Sätze×Wdh.</th><th class="num">Pause</th></tr></thead><tbody>${rows}</tbody></table></div></details>`;
  }

  function logSummary(l) {
    if (l.sick) return 'Krank · 0 min';
    if (l.missed) return 'Verhindert · 0 min';
    const bits = [];
    bits.push(fmtMin(logMinutes(l)));
    if (l.km) bits.push(fmtNum(l.km, 1) + ' km');
    if (l.hr) bits.push('HF ' + l.hr);
    if (l.rpe) bits.push('RPE ' + l.rpe);
    if (l.hints && l.hints.length) bits.push('Vorgaben ' + l.hints.filter((h) => h.done).length + '/' + l.hints.length);
    return bits.join(' · ');
  }

  // ------------------------------------------------------------ Concept2
  const fmtSplit = (sec) => { if (!sec) return '–'; const m = Math.floor(sec / 60), r = sec - m * 60; return m + ':' + (r < 10 ? '0' : '') + r.toFixed(1).replace('.', ','); };
  function c2Summary(c) {
    const iv = c.iv || [];
    const ivTxt = c.isInterval && iv.length ? iv.length + ' Intervalle · ' + iv.map((x) => fmtSplit(x[1] ? x[0] * 500 / x[1] : 0)).join(' / ') : '';
    return [(c.dist ? fmtNum(c.dist / 1000, 2) + ' km' : ''), (c.time ? fmtMin((c.time + (c.rest || 0)) / 60) + (c.rest ? ' inkl. ' + fmtMin(c.rest / 60) + ' Pause' + (c.restDist ? ' (' + fmtNum(c.restDist) + ' m)' : '') : '') : ''), (c.split ? 'Ø ' + fmtSplit(c.split) + ' /500 m' : ''), (c.watt ? c.watt + ' W' : ''), (c.spm ? 'SF ' + c.spm : ''), (c.hr ? 'HF ' + c.hr : ''), ivTxt].filter(Boolean).join(' · ');
  }
  // Zeit in Zonen aus den verdichteten Schlagdaten (gleich lange Abschnitte der Arbeitszeit)
  function c2ZoneTimes(c, Z) {
    if (!Z || !Z.sp || Z.sp.length < 5) return null;
    const pc = c.pc || [], hc = c.hc || [], n = Math.max(pc.length, hc.length); if (!n || !c.time) return null;
    const dt = c.time / n, zw = [0, 0, 0, 0, 0, 0], zh = [0, 0, 0, 0, 0, 0];
    pc.forEach((v) => { if (!(v > 60 && v < 300)) return; let k = 0; while (k < 5 && v < Z.sp[k]) k++; zw[k] += dt; });
    if (Z.hr && Z.hr.length >= 5) hc.forEach((v) => { if (!(v > 40)) return; let k = 0; while (k < 5 && v >= Z.hr[k]) k++; zh[k] += dt; });
    return { zw, zh };
  }
  // Bild aus Concept2-Daten (wird beim Speichern wie ein Foto mit abgelegt)
  function c2Image(c, meta) {
    const W = 1080, cv = document.createElement('canvas');
    const iv = c.iv || [];
    const mmss = (t) => { t = Math.round(t || 0); const h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), x = t % 60; return (h ? h + ':' + pad(m) : m) + ':' + pad(x); };
    const zt = c2ZoneTimes(c, meta.zones), ztH = zt ? stZoneSec(zt.zh) : 0, ztW = zt ? stZoneSec(zt.zw) : 0;
    const H = 490 + (iv.length > 1 ? 80 + 46 * iv.length : 0) + 40 + 2 * 250 + (ztH ? 184 : 0) + (ztW ? 184 : 0) + 40;
    cv.width = W; cv.height = H;
    const g = cv.getContext('2d');
    const F = (sz, wt) => (wt || 400) + ' ' + sz + 'px -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#1d5c3f'; g.fillRect(0, 0, W, 150);
    g.fillStyle = '#fff'; g.font = F(46, 700); g.fillText('Concept2 · ' + (meta.sport || 'Ergo'), 48, 72);
    g.font = F(28); g.fillText([meta.name, meta.date, String(c.date || '').slice(11, 16) + ' Uhr', c.wt].filter(Boolean).join(' · '), 48, 118);
    // Kennzahlen
    const kp = [['Zeit', mmss(c.time)], ['Distanz', c.dist ? fmtNum(c.dist) + ' m' : '–'], ['Ø Split', fmtSplit(c.split) + ' /500'], ['Ø Watt', c.watt ? c.watt + ' W' : '–'], ['Ø SF', c.spm || '–'], ['Ø HF', c.hr || '–'], ['Pause', c.rest ? mmss(c.rest) : '–'], ['gesamt', mmss(c.time + (c.rest || 0))]];
    kp.forEach(([l, v], i) => {
      const x = 48 + (i % 4) * 250, y = 200 + Math.floor(i / 4) * 110;
      g.fillStyle = '#6b737c'; g.font = F(24); g.fillText(l, x, y);
      g.fillStyle = '#1d232b'; g.font = F(40, 700); g.fillText(String(v), x, y + 48);
    });
    // Intervalle
    let y = 450;
    if (iv.length > 1) {
      g.fillStyle = '#6b737c'; g.font = F(22, 700);
      const cols = [['#', 48], ['Zeit', 110], ['Meter', 290], ['Split', 450], ['SF', 640], ['HF', 730], ['Pause', 840]];
      cols.forEach(([t, x]) => g.fillText(t.toUpperCase(), x, y));
      g.strokeStyle = '#cfd4da'; g.lineWidth = 2; g.beginPath(); g.moveTo(48, y + 14); g.lineTo(W - 48, y + 14); g.stroke();
      iv.forEach((r, k) => {
        y += 46; g.fillStyle = '#1d232b'; g.font = F(28);
        const vals = [k + 1, mmss(r[0]), fmtNum(r[1]), r[1] ? fmtSplit(r[0] * 500 / r[1]) : '–', r[2] || '–', r[3] || '–', r[4] ? mmss(r[4]) + (r[5] ? ' / ' + r[5] + ' m' : '') : '–'];
        vals.forEach((v, j) => g.fillText(String(v), cols[j][1], y));
      });
      y += 40;
    }
    // Kurven
    const pc = (c.pc || []).map((v) => (v > 60 && v < 300 ? v : 0)), hc = (c.hc || []).map((v) => (v > 40 ? v : 0));
    const ZC = ['#9cc3f0', '#3f8ee0', '#0d3a7a', '#eda100', '#eb6834', '#b0272a'];
    const Z = meta.zones && meta.zones.sp && meta.zones.sp.length >= 5 ? meta.zones : null;
    const zSp = Z ? (v) => { for (let k = 0; k < 5; k++) if (v >= Z.sp[k]) return k; return 5; } : null;
    const zHr = Z && Z.hr && Z.hr.length >= 5 ? (v) => { for (let k = 0; k < 5; k++) if (v < Z.hr[k]) return k; return 5; } : null;
    const spBands = zSp ? [0, 1, 2, 3, 4, 5].map((k) => [k === 5 ? 0 : Z.sp[k], k === 0 ? 999 : Z.sp[k - 1]]) : null;
    const hrBands = zHr ? [0, 1, 2, 3, 4, 5].map((k) => [k === 0 ? 0 : Z.hr[k - 1], k === 5 ? 999 : Z.hr[k]]) : null;
    // Intervallgrenzen (Schlagdaten laufen ohne Pausen durch → Anteil an der Arbeitszeit)
    const ivT = iv.map((r) => Number(r[0]) || 0), ivSum = ivT.reduce((x, y) => x + y, 0);
    const marks = iv.length > 1 && ivSum ? ivT.slice(0, -1).map((t, k) => ivT.slice(0, k + 1).reduce((x, y) => x + y, 0) / ivSum) : [];
    const chart = (arr, top, h, color, label, fmt, invert, zf, bands) => {
      const ok = arr.filter(Boolean); if (!ok.length) return top;
      const lo = Math.min(...ok), hi = Math.max(...ok), pad = (hi - lo) * 0.1 || 2, a = lo - pad, b = hi + pad;
      const x0 = 130, x1 = W - 48, n = arr.length;
      const yy = (v) => invert ? top + h * (v - a) / (b - a) : top + h - h * (v - a) / (b - a);
      g.fillStyle = '#6b737c'; g.font = F(22, 700); g.fillText(label, 48, top - 14);
      g.strokeStyle = '#eceef1'; g.lineWidth = 2; g.strokeRect(x0, top, x1 - x0, h);
      g.fillStyle = '#6b737c'; g.font = F(22); g.textAlign = 'right';
      g.fillText(fmt(invert ? lo : hi), x0 - 10, top + 20); g.fillText(fmt(invert ? hi : lo), x0 - 10, top + h);
      g.textAlign = 'left';
      const px = (i) => x0 + (x1 - x0) * (i + 0.5) / n;
      if (marks.length) {
        g.save(); g.strokeStyle = '#6b737c'; g.lineWidth = 1.5; g.setLineDash([8, 6]);
        marks.forEach((f) => { const x = x0 + (x1 - x0) * f; g.beginPath(); g.moveTo(x, top); g.lineTo(x, top + h); g.stroke(); });
        g.restore();
        g.fillStyle = '#6b737c'; g.font = F(18, 700); g.textAlign = 'center';
        [0].concat(marks).forEach((f, k) => { const f2 = k < marks.length ? marks[k] : 1, cx = x0 + (x1 - x0) * (f + f2) / 2; g.fillStyle = 'rgba(255,255,255,0.85)'; g.fillRect(cx - 14, top + h - 28, 28, 24); g.fillStyle = '#6b737c'; g.fillText(String(k + 1), cx, top + h - 9); });
        g.textAlign = 'left';
      }
      if (bands) bands.forEach(([v0, v1], k) => {
        const lo2 = Math.max(Math.min(v0, v1), a), hi2 = Math.min(Math.max(v0, v1), b); if (hi2 <= lo2) return;
        const ya = yy(lo2), yb = yy(hi2); g.globalAlpha = 0.16; g.fillStyle = ZC[k]; g.fillRect(x0, Math.min(ya, yb), x1 - x0, Math.abs(ya - yb)); g.globalAlpha = 1;
      });
      g.lineWidth = zf ? 6 : 4; g.lineCap = 'round';
      if (zf) {
        for (let i = 1; i < n; i++) { const a0 = arr[i - 1], a1 = arr[i]; if (!a0 || !a1) continue; g.strokeStyle = ZC[zf((a0 + a1) / 2)]; g.beginPath(); g.moveTo(px(i - 1), yy(a0)); g.lineTo(px(i), yy(a1)); g.stroke(); }
        // Legende
        let lx = W - 48; g.font = F(20, 700); g.textAlign = 'right';
        for (let k = 5; k >= 0; k--) { g.fillStyle = '#6b737c'; g.fillText('Z' + (k + 1), lx, top - 14); lx -= g.measureText('Z' + (k + 1)).width + 6; g.fillStyle = ZC[k]; g.fillRect(lx - 16, top - 30, 16, 16); lx -= 30; }
        g.textAlign = 'left';
      } else {
        g.strokeStyle = color; g.beginPath(); let pen = false;
        arr.forEach((v, i) => { if (!v) { pen = false; return; } if (pen) g.lineTo(px(i), yy(v)); else g.moveTo(px(i), yy(v)); pen = true; });
        g.stroke();
      }
      return top + h + 60;
    };
    y = Math.max(y, 470) + 40;
    y = chart(pc, y, 190, '#1c5cab', zSp ? 'SPLIT /500 M · WATT-ZONEN' : 'SPLIT /500 M (schneller = oben)', fmtSplit, true, zSp, spBands);
    y = chart(hc, y, 190, '#c62828', zHr ? 'PULS (BPM) · PULS-ZONEN' : 'PULS (BPM)', (v) => String(Math.round(v)), false, zHr, hrBands);
    const zbar = (z, tot, label) => {
      g.fillStyle = '#6b737c'; g.font = F(22, 700); g.fillText(label, 48, y);
      let x = 48; const bw = W - 96;
      z.forEach((sec, k) => { if (!sec) return; const w = bw * sec / tot; g.fillStyle = ZC[k]; g.fillRect(x, y + 14, w, 34); x += w; });
      let lx = 48, ly = y + 82; g.font = F(22);
      z.forEach((sec, k) => { if (!sec) return; const t = 'Z' + (k + 1) + ' ' + Math.round(sec / tot * 100) + ' % (' + Math.round(sec / 60) + ' min)'; const tw = g.measureText(t).width; if (lx + tw + 22 > W - 48) { lx = 48; ly += 34; } g.fillStyle = ZC[k]; g.fillRect(lx, ly - 16, 16, 16); g.fillStyle = '#1d232b'; g.fillText(t, lx + 22, ly); lx += tw + 48; });
      y = ly + 68;
    };
    if (ztH) zbar(zt.zh, ztH, 'ZEIT IN PULS-ZONEN');
    if (ztW) zbar(zt.zw, ztW, 'ZEIT IN WATT-ZONEN');
    g.fillStyle = '#8b939c'; g.font = F(20); g.fillText('Aus dem Concept2-Logbook geladen · ARCW Training', 48, H - 24);
    return { data: cv.toDataURL('image/jpeg', 0.85), mime: 'image/jpeg' };
  }
  function c2Chart(c, w) {
    w = w || chartW(); const h = 120, pad = { l: 34, r: 30, t: 8, b: 16 };
    const pc = (c.pc || []).map((v) => (v > 60 && v < 300 ? v : 0)), hc = (c.hc || []).map((v) => (v > 40 ? v : 0));
    if (!pc.some(Boolean) && !hc.some(Boolean)) return '';
    const iw = w - pad.l - pad.r, ih = h - pad.t - pad.b, n = Math.max(pc.length, hc.length) || 1;
    const x = (i) => pad.l + iw * (i + 0.5) / n;
    const ok = pc.filter(Boolean); const plo = ok.length ? Math.min(...ok) - 3 : 100, phi = ok.length ? Math.max(...ok) + 3 : 150;
    const yp = (v) => pad.t + ih * (v - plo) / (phi - plo || 1);
    const okh = hc.filter(Boolean); const hlo = okh.length ? Math.min(...okh) - 5 : 80, hhi = okh.length ? Math.max(...okh) + 5 : 200;
    const yh = (v) => pad.t + ih - ih * (v - hlo) / (hhi - hlo || 1);
    const path = (arr, y) => { let d = '', pen = false; arr.forEach((v, i) => { if (!v) { pen = false; return; } d += (pen ? 'L' : 'M') + x(i).toFixed(1) + ',' + y(v).toFixed(1); pen = true; }); return d; };
    let g = '';
    if (ok.length) g += `<text x="${pad.l - 4}" y="${yp(plo + 3) + 3}" text-anchor="end" class="ax">${fmtSplit(plo + 3)}</text><text x="${pad.l - 4}" y="${yp(phi - 3) + 3}" text-anchor="end" class="ax">${fmtSplit(phi - 3)}</text><path d="${path(pc, yp)}" fill="none" stroke="var(--accent)" stroke-width="2"/>`;
    if (okh.length) g += `<text x="${w - pad.r + 4}" y="${yh(hhi - 5) + 3}" class="ax">${hhi - 5}</text><text x="${w - pad.r + 4}" y="${yh(hlo + 5) + 3}" class="ax">${hlo + 5}</text><path d="${path(hc, yh)}" fill="none" stroke="var(--bad)" stroke-width="1.6"/>`;
    g += `<text x="${pad.l}" y="${h - 3}" class="ax">0</text><text x="${w - pad.r}" y="${h - 3}" text-anchor="end" class="ax">${fmtMin((c.time || 0) / 60)}</text>`;
    return `<div class="legend"><span><i style="background:var(--accent)"></i>Split /500 m (schneller = oben)</span>${okh.length ? '<span><i style="background:var(--bad)"></i>Puls</span>' : ''}</div><svg width="${w}" height="${h}" class="c2chart">${g}</svg>`;
  }
  function c2Blocks(l, Z) {
    const ps = (l.parts || []).filter((p) => p.c2 && p.c2.id);
    return ps.map((p) => { const zt = c2ZoneTimes(p.c2, Z); return `<div class="c2box"><div class="c2head"><span class="chip c2">Concept2</span> <b>${esc(p.sport)}</b> <span class="faint">${esc(c2Summary(p.c2))}</span></div>${c2Chart(p.c2, chartW() - 40)}${zt ? stZoneBar(zt.zh, 'Zeit in Puls-Zonen') + stZoneBar(zt.zw, 'Zeit in Watt-Zonen') : ''}</div>`; }).join('');
  }
  // ------------------------------------------------------------ Strava-Verlauf (Tempo + Puls nach Zonen)
  const ST_ZC = ['#9cc3f0', '#3f8ee0', '#0d3a7a', '#eda100', '#eb6834', '#b0272a'];
  // Darstellung des Tempos je Sportart: Rudern = Split /500 m, Laufen/Wandern = min/km, Schwimmen = /100 m, sonst km/h
  function stMode(s, sport) {
    const t = String((s && s.type) || ''), sp = String(sport || '');
    if (/Row/.test(t) || /^(Rudern|Ergo|Ruderbecken)$/.test(sp)) return 'split';
    if (/Swim/.test(t) || sp === 'Schwimmen') return 'swim';
    if (/Run|Walk|Hike/.test(t) || /^(Laufen|Wandern)$/.test(sp)) return 'pace';
    return 'speed';
  }
  const stPaceVal = (mode, v) => !v ? 0 : mode === 'split' ? 500 / v : mode === 'pace' ? 1000 / v : mode === 'swim' ? 100 / v : v * 3.6;
  const fmtMmss = (sec) => { if (!sec) return '–'; sec = Math.round(sec); return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); };
  const stPaceFmt = (mode, x) => !x ? '–' : mode === 'split' ? fmtSplit(x) : mode === 'speed' ? fmtNum(x, 1) : fmtMmss(x);
  const stPaceUnit = (mode) => mode === 'split' ? '/500 m' : mode === 'pace' ? '/km' : mode === 'swim' ? '/100 m' : 'km/h';
  const stPaceLabel = (mode) => mode === 'split' ? 'Split' : mode === 'speed' ? 'Tempo' : 'Pace';
  const stCadLabel = (mode, sport) => mode === 'split' ? 'SF' : mode === 'pace' ? 'Schritte/min' : /Rad|Spinning/.test(sport || '') ? 'Trittfrequenz' : 'Kadenz';
  const stCad = (mode, c) => !c ? 0 : mode === 'pace' ? c * 2 : c;
  const hasSt = (l) => (l.parts || []).some((p) => p.st && p.st.id && ((p.st.hc && p.st.hc.some(Boolean)) || (p.st.vc && p.st.vc.some(Boolean))));
  function stSummary(s, sport) {
    const m = stMode(s, sport), avg = s.moving && s.dist ? s.dist / s.moving : 0;
    return [s.dist ? fmtNum(s.dist / 1000, 2) + ' km' : '', s.moving ? fmtMin(s.moving / 60) : '', avg ? 'Ø ' + stPaceFmt(m, stPaceVal(m, avg)) + ' ' + stPaceUnit(m) : '', s.hr ? 'HF ' + s.hr + (s.hrMax ? ' (max ' + Math.round(s.hrMax) + ')' : '') : '', s.watt && m === 'split' ? s.watt + ' W' : ''].filter(Boolean).join(' · ');
  }
  const stZoneSec = (arr) => (arr || []).reduce((a, b) => a + (Number(b) || 0), 0);
  function stZoneBar(z, title) {
    const tot = stZoneSec(z); if (!tot) return '';
    return `<div class="stzone"><div class="faint" style="font-size:12px;margin:6px 0 3px">${esc(title)}</div><div class="zbar">${z.map((s, k) => s ? `<i style="width:${(s / tot * 100).toFixed(1)}%;background:${ST_ZC[k]}" title="Z${k + 1}: ${fmtMin(s / 60)}"></i>` : '').join('')}</div>
      <div class="zleg">${z.map((s, k) => s ? `<span><b style="background:${ST_ZC[k]}"></b>Z${k + 1} ${Math.round(s / tot * 100)} %</span>` : '').join('')}</div></div>`;
  }
  function stChart(s, sport, w) {
    w = w || chartW(); const h = 120, pad = { l: 38, r: 34, t: 8, b: 16 }, m = stMode(s, sport);
    const pc = (s.vc || []).map((v) => stPaceVal(m, v / 100)).map((x) => (m === 'speed' ? (x > 1 && x < 90 ? x : 0) : (x > 30 && x < (m === 'split' ? 300 : 1200) ? x : 0)));
    const hc = (s.hc || []).map((v) => (v > 40 ? v : 0));
    if (!pc.some(Boolean) && !hc.some(Boolean)) return '';
    const inv = m !== 'speed';
    const iw = w - pad.l - pad.r, ih = h - pad.t - pad.b, n = Math.max(pc.length, hc.length) || 1;
    const x = (i) => pad.l + iw * (i + 0.5) / n;
    const ok = pc.filter(Boolean); const plo = ok.length ? Math.min(...ok) : 0, phi = ok.length ? Math.max(...ok) : 1, pp = (phi - plo) * 0.08 || 1;
    const yp = (v) => inv ? pad.t + ih * (v - plo + pp) / (phi - plo + 2 * pp) : pad.t + ih - ih * (v - plo + pp) / (phi - plo + 2 * pp);
    const okh = hc.filter(Boolean); const hlo = okh.length ? Math.min(...okh) - 5 : 80, hhi = okh.length ? Math.max(...okh) + 5 : 200;
    const yh = (v) => pad.t + ih - ih * (v - hlo) / (hhi - hlo || 1);
    const path = (arr, y) => { let d = '', pen = false; arr.forEach((v, i) => { if (!v) { pen = false; return; } d += (pen ? 'L' : 'M') + x(i).toFixed(1) + ',' + y(v).toFixed(1); pen = true; }); return d; };
    let g = '';
    if (ok.length) g += `<text x="${pad.l - 4}" y="${(yp(inv ? plo : phi) + 4).toFixed(1)}" text-anchor="end" class="ax">${stPaceFmt(m, inv ? plo : phi)}</text><text x="${pad.l - 4}" y="${(yp(inv ? phi : plo)).toFixed(1)}" text-anchor="end" class="ax">${stPaceFmt(m, inv ? phi : plo)}</text><path d="${path(pc, yp)}" fill="none" stroke="var(--accent)" stroke-width="2"/>`;
    if (okh.length) g += `<text x="${w - pad.r + 4}" y="${yh(hhi - 5) + 3}" class="ax">${hhi - 5}</text><text x="${w - pad.r + 4}" y="${yh(hlo + 5) + 3}" class="ax">${hlo + 5}</text><path d="${path(hc, yh)}" fill="none" stroke="var(--bad)" stroke-width="1.6"/>`;
    g += `<text x="${pad.l}" y="${h - 3}" class="ax">0</text><text x="${w - pad.r}" y="${h - 3}" text-anchor="end" class="ax">${fmtMin((s.tot || s.elapsed || 0) / 60)}</text>`;
    return `<div class="legend">${ok.length ? `<span><i style="background:var(--accent)"></i>${stPaceLabel(m)} ${stPaceUnit(m)}${inv ? ' (schneller = oben)' : ''}</span>` : ''}${okh.length ? '<span><i style="background:var(--bad)"></i>Puls</span>' : ''}</div><svg width="${w}" height="${h}" class="c2chart">${g}</svg>`;
  }
  function stBlocks(l) {
    const ps = (l.parts || []).filter((p) => p.st && p.st.id && (p.st.hc || p.st.vc));
    return ps.map((p) => `<div class="c2box"><div class="c2head"><span class="chip strava">Strava</span> <b>${esc(p.sport)}</b> <span class="faint">${esc(stSummary(p.st, p.sport))}</span></div>${stChart(p.st, p.sport, chartW() - 40)}${stZoneBar(p.st.zh, 'Zeit in Puls-Zonen')}</div>`).join('');
  }
  // Bild aus Strava-Daten (wie beim Concept2-Bild; wird beim Speichern wie ein Foto mit abgelegt)
  function stImage(s, meta) {
    const W = 1080, cv = document.createElement('canvas'), m = stMode(s, meta.sport), row = m === 'split';
    const zhT = stZoneSec(s.zh); // außer beim Ergo zählt nur der Puls – Split-Zonen sind im Boot/draußen nicht vergleichbar
    const H = 450 + 2 * 250 + (zhT ? 184 : 0) + 60;
    cv.width = W; cv.height = H;
    const g = cv.getContext('2d');
    const F = (sz, wt) => (wt || 400) + ' ' + sz + 'px -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#1d5c3f'; g.fillRect(0, 0, W, 150); g.fillStyle = '#fc4c02'; g.fillRect(0, 150, W, 6);
    g.fillStyle = '#fff'; g.font = F(46, 700); g.fillText('Strava · ' + (meta.sport || 'Ausdauer'), 48, 72);
    g.font = F(28); g.fillText([meta.name, meta.date, String(s.start || '').slice(11, 16) ? String(s.start).slice(11, 16) + ' Uhr' : '', s.name].filter(Boolean).join(' · ').slice(0, 70), 48, 118);
    const mmss = (t) => { t = Math.round(t || 0); const hh = Math.floor(t / 3600), mm = Math.floor(t % 3600 / 60), x = t % 60; return (hh ? hh + ':' + pad(mm) : mm) + ':' + pad(x); };
    const avg = s.moving && s.dist ? s.dist / s.moving : 0;
    const kp = [['Zeit (Bewegung)', mmss(s.moving)], ['Gesamtzeit', mmss(s.elapsed)], ['Distanz', s.dist ? fmtNum(s.dist / 1000, 2) + ' km' : '–'], ['Ø ' + stPaceLabel(m), avg ? stPaceFmt(m, stPaceVal(m, avg)) + ' ' + stPaceUnit(m) : '–'],
      ['Ø HF', s.hr || '–'], ['max HF', s.hrMax ? Math.round(s.hrMax) : '–'], ['Ø ' + stCadLabel(m, meta.sport).replace('Trittfrequenz', 'TF'), s.cad ? Math.round(stCad(m, s.cad)) : '–'], row ? ['Ø Watt', s.watt ? s.watt + ' W' : '–'] : ['Höhenmeter', s.elev ? s.elev + ' m' : '–']];
    kp.forEach(([l, v], i) => {
      const x = 48 + (i % 4) * 250, y = 210 + Math.floor(i / 4) * 110;
      g.fillStyle = '#6b737c'; g.font = F(24); g.fillText(l, x, y);
      g.fillStyle = '#1d232b'; g.font = F(40, 700); g.fillText(String(v), x, y + 48);
    });
    const Z = meta.zones;
    const zHr = Z && Z.hr && Z.hr.length >= 5 ? (v) => { for (let k = 0; k < 5; k++) if (v < Z.hr[k]) return k; return 5; } : null;
    const hrBands = zHr ? [0, 1, 2, 3, 4, 5].map((k) => [k === 0 ? 0 : Z.hr[k - 1], k === 5 ? 999 : Z.hr[k]]) : null;
    const inv = m !== 'speed';
    const pc = (s.vc || []).map((v) => stPaceVal(m, v / 100)).map((x) => (m === 'speed' ? (x > 1 && x < 90 ? x : 0) : (x > 30 && x < (row ? 300 : 1200) ? x : 0)));
    const hc = (s.hc || []).map((v) => (v > 40 ? v : 0));
    const chart = (arr, top, h, color, label, fmt, invert, zf, bands) => {
      const ok = arr.filter(Boolean);
      g.fillStyle = '#6b737c'; g.font = F(22, 700); g.fillText(label, 48, top - 14);
      const x0 = 130, x1 = W - 48, n = arr.length || 1;
      g.strokeStyle = '#eceef1'; g.lineWidth = 2; g.strokeRect(x0, top, x1 - x0, h);
      if (!ok.length) { g.fillStyle = '#8b939c'; g.font = F(24); g.fillText('Keine Daten in Strava', x0 + 24, top + h / 2); return top + h + 60; }
      const lo = Math.min(...ok), hi = Math.max(...ok), pd = (hi - lo) * 0.1 || 2, a = lo - pd, b = hi + pd;
      const yy = (v) => invert ? top + h * (v - a) / (b - a) : top + h - h * (v - a) / (b - a);
      g.fillStyle = '#6b737c'; g.font = F(22); g.textAlign = 'right';
      g.fillText(fmt(invert ? lo : hi), x0 - 10, top + 20); g.fillText(fmt(invert ? hi : lo), x0 - 10, top + h); g.textAlign = 'left';
      const px = (i) => x0 + (x1 - x0) * (i + 0.5) / n;
      if (bands) bands.forEach(([v0, v1], k) => { const lo2 = Math.max(Math.min(v0, v1), a), hi2 = Math.min(Math.max(v0, v1), b); if (hi2 <= lo2) return; const ya = yy(lo2), yb = yy(hi2); g.globalAlpha = 0.16; g.fillStyle = ST_ZC[k]; g.fillRect(x0, Math.min(ya, yb), x1 - x0, Math.abs(ya - yb)); g.globalAlpha = 1; });
      g.lineWidth = zf ? 6 : 4; g.lineCap = 'round';
      if (zf) {
        for (let i = 1; i < n; i++) { const a0 = arr[i - 1], a1 = arr[i]; if (!a0 || !a1) continue; g.strokeStyle = ST_ZC[zf((a0 + a1) / 2)]; g.beginPath(); g.moveTo(px(i - 1), yy(a0)); g.lineTo(px(i), yy(a1)); g.stroke(); }
        let lx = W - 48; g.font = F(20, 700); g.textAlign = 'right';
        for (let k = 5; k >= 0; k--) { g.fillStyle = '#6b737c'; g.fillText('Z' + (k + 1), lx, top - 14); lx -= g.measureText('Z' + (k + 1)).width + 6; g.fillStyle = ST_ZC[k]; g.fillRect(lx - 16, top - 30, 16, 16); lx -= 30; }
        g.textAlign = 'left';
      } else {
        g.strokeStyle = color; g.beginPath(); let pen = false;
        arr.forEach((v, i) => { if (!v) { pen = false; return; } if (pen) g.lineTo(px(i), yy(v)); else g.moveTo(px(i), yy(v)); pen = true; });
        g.stroke();
      }
      g.fillStyle = '#8b939c'; g.font = F(20); g.fillText('0', x0, top + h + 26); g.textAlign = 'right'; g.fillText(mmss(s.tot || s.elapsed), x1, top + h + 26); g.textAlign = 'left';
      return top + h + 70;
    };
    let y = 470;
    y = chart(pc, y, 190, '#1c5cab', (stPaceLabel(m) + ' ' + stPaceUnit(m)).toUpperCase() + (inv ? ' (SCHNELLER = OBEN)' : ''), (v) => stPaceFmt(m, v), inv, null, null);
    y = chart(hc, y, 190, '#c62828', zHr ? 'PULS (BPM) · PULS-ZONEN' : 'PULS (BPM)', (v) => String(Math.round(v)), false, zHr, hrBands);
    const zbar = (z, tot, label) => {
      g.fillStyle = '#6b737c'; g.font = F(22, 700); g.fillText(label, 48, y);
      let x = 48; const bw = W - 96;
      z.forEach((sec, k) => { if (!sec) return; const w = bw * sec / tot; g.fillStyle = ST_ZC[k]; g.fillRect(x, y + 14, w, 34); x += w; });
      let lx = 48, ly = y + 82; g.font = F(22);
      z.forEach((sec, k) => { if (!sec) return; const t = 'Z' + (k + 1) + ' ' + Math.round(sec / tot * 100) + ' % (' + Math.round(sec / 60) + ' min)'; const tw = g.measureText(t).width; if (lx + tw + 22 > W - 48) { lx = 48; ly += 34; } g.fillStyle = ST_ZC[k]; g.fillRect(lx, ly - 16, 16, 16); g.fillStyle = '#1d232b'; g.fillText(t, lx + 22, ly); lx += tw + 48; });
      y = ly + 68;
    };
    if (zhT) zbar(s.zh, zhT, 'ZEIT IN PULS-ZONEN');
    g.fillStyle = '#8b939c'; g.font = F(20); g.fillText('Aus Strava geladen · ARCW Training', 48, H - 24);
    return { data: cv.toDataURL('image/jpeg', 0.85), mime: 'image/jpeg' };
  }
  const hasC2 = (l) => (l.parts || []).some((p) => p.c2 && p.c2.id);
  async function c2Status(force) {
    if (S.c2 && !force) return S.c2;
    try { const r = await api('c2Status', {}); S.c2 = r.c2; } catch (e) { S.c2 = { configured: false, connected: false, error: e.message }; }
    return S.c2;
  }
  async function c2Finish() {
    const code = store.get('c2code');
    if (!code || !S.user || S.user.role === 'coach') return;
    store.del('c2code');
    try { const r = await api('c2Connect', { code }); S.c2 = r.c2; toast('Concept2 verbunden ✓'); } catch (e) { toast(e.message); }
  }
  function c2CardHTML() { return '<div id="c2card"></div><div id="stcard"></div>'; }
  // ------------------------------------------------------------ Strava (nur freigeschaltete Sportler)
  async function stStatus(force) {
    if (S.st && !force) return S.st;
    try { const r = await api('stStatus', {}); S.st = r.strava; } catch (e) { S.st = { configured: false, allowed: false, connected: false, error: e.message }; }
    return S.st;
  }
  async function stFinish() {
    const code = store.get('stcode');
    if (!code || !S.user || S.user.role === 'coach') return;
    store.del('stcode');
    try { const r = await api('stConnect', { code }); S.st = r.strava; toast('Strava verbunden ✓'); } catch (e) { toast(e.message); }
  }
  async function fillStCard(ctx) {
    const el = $('#stcard'); if (!el || ctx.isCoach || !(S.user && S.user.strava)) return;
    const c = await stStatus();
    if (!c.configured || !c.allowed) { el.innerHTML = ''; return; }
    el.innerHTML = `<div class="card mt2 stcard"><div class="row between"><b>Strava</b>${c.connected ? '<span class="chip good">verbunden ✓</span>' : '<span class="chip">freigeschaltet</span>'}</div>
      ${c.connected ? `<div class="faint">${c.stuser ? esc(c.stuser) + ' · ' : ''}seit ${esc(c.since)}. Beim Protokollieren im Bestandteil auf „Strava“ tippen – Minuten, km, Puls und Link werden übernommen.</div>
        <div class="row mt"><button class="btn small ghost" id="stoff">Trennen</button></div>`
      : `<div class="faint">Verbinde dein Strava-Konto, dann lassen sich deine Aktivitäten direkt ins Protokoll übernehmen.</div><a class="btn small mt stbtn" href="${esc(c.authUrl)}">Mit Strava verbinden</a>`}</div>`;
    const off = $('#stoff'); if (off) off.onclick = async () => { if (!confirm('Strava-Verbindung trennen?')) return; try { const r = await api('stDisconnect', {}); S.st = r.strava; fillStCard(ctx); } catch (e) { toast(e.message); } };
  }
  const ST_SPORT = (a) => { const t = a.type || ''; if (t === 'VirtualRow' || (t === 'Rowing' && a.trainer)) return 'Ergo'; if (t === 'Rowing') return 'Rudern'; if (/Ride/.test(t)) return a.trainer || t === 'VirtualRide' ? 'Spinning' : 'Rad'; if (/Run/.test(t)) return 'Laufen'; if (/Hike|Walk/.test(t)) return 'Wandern'; if (t === 'AlpineSki' || t === 'Snowboard') return 'Ski (Abfahrt)'; if (t === 'NordicSki' || t === 'BackcountrySki') return 'Ski (Langlauf)'; if (t === 'Swim') return 'Schwimmen'; if (t === 'InlineSkate') return 'Inliner'; if (t === 'Yoga') return 'Yoga'; return 'Sonstiges'; };
  async function fillC2Card(ctx) {
    const el = $('#c2card'); if (!el || ctx.isCoach) return;
    const c = await c2Status();
    if (!c.configured) { el.innerHTML = ''; return; }
    el.innerHTML = `<div class="card mt2 c2card"><div class="row between"><b>Concept2 / ErgData</b>${c.connected ? '<span class="chip good">verbunden ✓</span>' : '<span class="chip">freiwillig</span>'}</div>
      ${c.connected ? `<div class="faint">${c.c2user ? esc(c.c2user) + ' · ' : ''}seit ${esc(c.since)}. Beim Protokollieren im Ergo-Bestandteil auf „Concept2“ tippen – Minuten, km, Puls und Verlauf werden übernommen.</div>
        <div class="row mt"><a class="btn small secondary" href="https://log.concept2.com/profile" target="_blank" rel="noopener">Logbook → Strava einrichten</a><button class="btn small ghost" id="c2off">Trennen</button></div>
        <details class="mt"><summary class="faint">Strava-Weiterleitung einrichten</summary><div class="faint">Im Logbook: Profil → „Edit Profile“ → „Applications“ → Strava verbinden und einmal in Strava bestätigen. Danach landet jedes Ergo-Workout automatisch auch in Strava.</div></details>`
      : `<div class="faint">Wer mit der ErgData-App rudert, kann seine Ergo-Daten (Split, Intervalle, Puls) direkt ins Protokoll laden.</div><a class="btn small mt" href="${esc(c.authUrl)}">Concept2 verbinden</a>`}</div>`;
    const off = $('#c2off'); if (off) off.onclick = async () => { if (!confirm('Concept2-Verbindung trennen?')) return; try { const r = await api('c2Disconnect', {}); S.c2 = r.c2; fillC2Card(ctx); } catch (e) { toast(e.message); } };
  }

  function unitCard(ctx, unit, opts) {
    opts = opts || {};
    if (unit.type === 'rest') {
      return `<div class="card rest"><div class="unit-head"><div><div class="unit-title">${esc(unit.title || 'Frei')}</div><div class="unit-meta">${esc(unit.text)}</div></div></div></div>`;
    }
    const logs = logsForUnit(ctx, unit);
    const zone = unit.zone ? `<span class="chip zone">${esc(unit.zone)}</span>` : '';
    const opt = unit.optional ? '<span class="chip opt">optional</span>' : '';
    const meta = [unit.time].filter(Boolean).join(' · ');
    let status;
    if (logs.length) {
      const l = logs[0];
      status = `<div class="status"><div class="row">${l.sick ? '<span class="chip warn">Krank</span><span class="faint">0 min – gilt als protokolliert</span>' : l.missed ? `<span class="chip bad">Verhindert</span><span class="faint">0 min – zählt als nicht protokolliert${l.comment ? ' · ' + esc(l.comment) : ''}</span>` : `<span class="chip good">✓ ${l.alt ? 'Alternativ' : 'Protokolliert'}${l.date !== unit.date ? ' am ' + fmtShort(l.date) : ''}</span>${l.alt && l.sport ? `<span class="chip">${esc(l.sport)}</span>` : ''}<span class="faint">${esc(logSummary(l))}</span>${hasC2(l) ? '<span class="chip c2">Concept2 ✓</span>' : ''}${hasSt(l) ? '<span class="chip strava">Strava ✓</span>' : ''}${l.screenshot ? '<span class="chip">Screenshot ✓</span>' : (unit.type === 'ausdauer' && !hasC2(l) && !hasSt(l) ? '<span class="chip warn">kein Screenshot</span>' : '')}`}</div>
        ${opts.noLog || !canLog(ctx, l.date) ? '' : `<button class="btn small secondary" data-log="${esc(unit.key)}" data-id="${esc(l.id)}">Bearbeiten</button>`}</div>${c2Blocks(l, ctx.zones)}${stBlocks(l)}`;
    } else {
      const past = unit.date < todayISO();
      const locked = !canLog(ctx, unit.date) && unit.date < todayISO();
      status = opts.noLog ? '' : locked
        ? `<div class="status"><span class="chip bad">nicht protokolliert</span><span class="faint">Nachtragen nur ${BACKDAYS} Tage rückwirkend</span></div>`
        : `<div class="status"><span class="${past ? 'chip warn' : 'faint'}">${past ? 'noch nicht protokolliert' : 'offen'}</span><div class="row"><button class="btn small secondary" data-log="${esc(unit.key)}" data-alt="1">Alternativ</button><button class="btn small" data-log="${esc(unit.key)}">Protokollieren</button></div></div>`;
    }
    return `<div class="card">
      <div class="unit-head"><div class="grow"><div class="unit-title">${esc(unit.title)}</div><div class="unit-meta row">${meta ? esc(meta) : ''} ${zone} ${opt}</div></div>
      <div class="mins">${unit.minutes ? unit.minutes + '<small> min</small>' : ''}</div></div>
      ${sectionsHTML(unit.sections, unit.text)}
      ${unit.note ? `<div class="note">${esc(unit.note)}</div>` : ''}
      ${unit.ergdata ? `<a class="btn small secondary ergdata" href="${esc(unit.ergdata)}" target="_blank" rel="noopener">▶ Workout in ErgData öffnen</a>` : ''}
      ${exerciseTable(ctx, unit)}
      ${unit.ersatz ? `<details class="ersatz"><summary>Ersatz, wenn Wasser ausfällt</summary>${sectionsHTML(unit.ersatzSections, unit.ersatz)}</details>` : ''}
      ${status}
    </div>`;
  }

  function bindUnitButtons(root, ctx) {
    $$('[data-log]', root).forEach((b) => b.onclick = () => {
      const unit = ctx.plan.units.find((u) => u.key === b.dataset.log);
      const log = b.dataset.id ? ctx.logs.find((l) => l.id === b.dataset.id) : null;
      openLogForm(ctx, unit, log, null, { alt: b.dataset.alt === '1' });
    });
    $$('[data-editlog]', root).forEach((b) => b.onclick = () => {
      const log = ctx.logs.find((l) => l.id === b.dataset.editlog);
      const unit = ctx.plan.units.find((u) => u.key === log.unitKey) || null;
      openLogForm(ctx, unit, log);
    });
    $$('details[data-x]', root).forEach((d) => d.addEventListener('toggle', () => { S.expanded[d.dataset.x] = d.open; }));
  }

  // ------------------------------------------------------------ Heute (Sportler)
  function dayNav(label, sub) {
    return `<div class="daynav"><button class="iconbtn" id="dprev" aria-label="Vorheriger Tag">${ICON.left}</button>
      <div class="title"><h1>${esc(label)}</h1><small>${esc(sub)}</small></div>
      <button class="iconbtn" id="dnext" aria-label="Nächster Tag">${ICON.right}</button></div>`;
  }
  function bindDayNav() {
    $('#dprev').onclick = () => { S.date = addDays(S.date, -1); render(); };
    $('#dnext').onclick = () => { S.date = addDays(S.date, 1); render(); };
    const t = $('#dtoday'); if (t) t.onclick = () => { S.date = todayISO(); render(); };
  }
  function dayLabel(date) {
    const t = todayISO();
    if (date === t) return 'Heute';
    if (date === addDays(t, 1)) return 'Morgen';
    if (date === addDays(t, -1)) return 'Gestern';
    return fmtShort(date);
  }

  function weekInfo(ctx, date) {
    const u = ctx.plan.units.find((x) => x.date === date) || ctx.plan.units.find((x) => mondayOf(x.date) === mondayOf(date));
    if (!u || u.week == null) return null;
    return ctx.plan.weeks.find((w) => w.week === u.week) || null;
  }


  // ------------------------------------------------------------ Pegel Würzburg (HND Bayern)
  const PEGEL_LINES = [
    { cm: 150, col: '#2e9e3a', label: 'normal' },
    { cm: 185, col: '#e0a800', label: 'kein 1x / 2-' },
    { cm: 200, col: '#d23b2f', label: 'Ruderverbot ungesteuert' },
    { cm: 215, col: '#d23b2f', label: 'komplettes Ruderverbot' }
  ];
  const pegelCol = (v) => v >= 200 ? '#d23b2f' : v >= 185 ? '#e0a800' : v >= 150 ? '#2e9e3a' : 'var(--ink-3)';
  const pegelStatus = (v) => v >= 215 ? 'Komplettes Ruderverbot' : v >= 200 ? 'Ruderverbot – nur gesteuerte Boote erlaubt' : v >= 185 ? 'Kein 1x und 2-' : 'Rudern erlaubt';
  // 2-Tage-Trend aus der HND-Grafik auslesen (die Zahlen gibt es nur im Bild): Achsen werden an den Messwerten kalibriert
  async function pegelTrend(p) {
    if (!p || !p.png || !p.meas || p.meas.length < 10) return null;
    const img = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = 'data:image/png;base64,' + p.png; });
    const W = img.naturalWidth, H = img.naturalHeight;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d'); g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, W, H).data;
    const P = (x, y) => { const k = (y * W + x) * 4; return [d[k], d[k + 1], d[k + 2]]; };
    const near = (a, b, t) => Math.abs(a[0] - b[0]) <= t && Math.abs(a[1] - b[1]) <= t && Math.abs(a[2] - b[2]) <= t;
    const FILL = [42, 170, 255], LINE = [0, 0, 255], GRIDB = [26, 107, 160], GRIDG = [114, 114, 114], CYAN = [184, 255, 255], MED = [19, 107, 109], GREY = [181, 181, 181], BLACK = [0, 0, 0];
    // x-Achse = Zeile mit der längsten schwarzen Linie
    let axisY = -1;
    for (let y = H - 1; y > H / 3; y--) { let n = 0; for (let x = 0; x < W; x++) if (near(P(x, y), BLACK, 10)) n++; if (n > W * 0.6) { axisY = y; break; } }
    if (axisY < 0) return null;
    const r = axisY - 6;
    let xL = -1, xR = -1, xEdge = -1; const grid = [];
    for (let x = 0; x < W; x++) {
      const c = P(x, r);
      if (near(c, BLACK, 10)) { if (xL < 0) xL = x; else if (x > xL + 20) xR = x; }
      if (near(c, FILL, 12)) xEdge = x + 1;
      if (xL >= 0 && (near(c, GRIDB, 12) || near(c, GRIDG, 12))) grid.push(x);
    }
    if (xL < 0 || xR < 0 || xEdge < 0 || grid.length < 2) return null;
    const diffs = grid.slice(1).map((v, i) => v - grid[i]).sort((a, b) => a - b);
    const pxh = diffs[Math.floor(diffs.length / 2)] / 48; // Gitterlinien alle 2 Tage
    const gx0 = Math.max(...grid.filter((v) => v <= xEdge));
    if (!isFinite(gx0) || !(pxh > 0)) return null;
    const HR = 3600e3;
    const mt = p.meas.map((m) => [new Date(m[0] + ':00').getTime(), m[1]]).sort((a, b) => a[0] - b[0]);
    const tLast = mt[mt.length - 1][0];
    const tg = new Date(tLast - (xEdge - gx0) / pxh * HR);
    if (tg.getHours() >= 12) tg.setDate(tg.getDate() + 1);
    tg.setHours(0, 0, 0, 0);
    const tGrid = tg.getTime();
    const xOf = (t) => gx0 + (t - tGrid) / HR * pxh, tOf = (x) => tGrid + (x - gx0) / pxh * HR;
    // y-Achse an den Messwerten kalibrieren (lineare Regression Pixel → cm)
    const pairs = [];
    mt.forEach(([t, v]) => {
      const x = Math.round(xOf(t));
      if (x <= xL + 1 || x >= xEdge - 2) return;
      for (let y = 0; y < axisY; y++) if (near(P(x, y), LINE, 40)) { pairs.push([y, v]); break; }
    });
    if (pairs.length < 10) return null;
    const n = pairs.length, sx = pairs.reduce((s, q) => s + q[0], 0), sy = pairs.reduce((s, q) => s + q[1], 0);
    const sxx = pairs.reduce((s, q) => s + q[0] * q[0], 0), sxy = pairs.reduce((s, q) => s + q[0] * q[1], 0);
    const a = (n * sxy - sx * sy) / (n * sxx - sx * sx), b = (sy - a * sx) / n;
    if (!(a < 0)) return null;
    const cm = (y) => Math.round(a * y + b);
    const out = [];
    for (let x = xEdge + 1; x < xR - 1; x += 2) {
      if (grid.some((gx) => Math.abs(gx - x) <= 1)) continue;
      let yUp = null, yMed = null, yLo = null;
      for (let y = 0; y < axisY; y++) {
        const c = P(x, y);
        if (yUp == null && near(c, CYAN, 24)) yUp = y;
        if (yMed == null && near(c, MED, 30)) yMed = y + 0.5;
        if (yLo == null && near(c, GREY, 10)) { yLo = y; break; }
      }
      if (yMed == null) continue;
      const v = cm(yMed);
      out.push({ t: tOf(x), v, hi: Math.max(v, cm(yUp != null ? yUp : yMed)), lo: Math.min(v, cm(yLo != null ? yLo : yMed)) });
    }
    return out.length > 5 ? out : null;
  }
  function pegelCardHTML() { return '<div class="card pegel" id="pegelcard"><div class="row between"><h2>Pegel Würzburg</h2></div><div class="faint mt">Lädt …</div></div>'; }
  async function fillPegelCard() {
    const el = $('#pegelcard');
    if (!el) return;
    try {
      if (!S.pegel || Date.now() - S.pegel.t > 10 * 60 * 1000) {
        const d = (await api('pegel')).pegel;
        let trend = null;
        try { trend = await pegelTrend(d); } catch (e) { trend = null; }
        S.pegel = { t: Date.now(), d, trend };
      }
      const box = $('#pegelcard');
      if (box) box.innerHTML = pegelHTML(S.pegel.d, S.pegel.trend);
    } catch (e) {
      const box = $('#pegelcard');
      if (box) box.innerHTML = `<div class="row between"><h2>Pegel Würzburg</h2></div><div class="faint mt">Pegel gerade nicht abrufbar (${esc(e.message)}).</div>`;
    }
  }
  function pegelHTML(p, trend) {
    const ts = (s) => new Date(s + ':00').getTime();
    const meas = (p.meas || []).map((x) => ({ t: ts(x[0]), v: x[1] })).filter((x) => !isNaN(x.t) && x.v != null).sort((a, b) => a.t - b.t);
    const fc = trend && trend.length ? trend.slice() : (p.fc || []).map((x) => ({ t: ts(x[0]), lo: x[1], hi: x[2], v: (x[1] + x[2]) / 2 })).filter((x) => !isNaN(x.t)).sort((a, b) => a.t - b.t);
    if (!meas.length) return '<div class="row between"><h2>Pegel Würzburg</h2></div><div class="faint mt">Keine Messwerte verfügbar.</div>';
    const last = meas[meas.length - 1];
    const H = 3600 * 1000;
    const t0 = last.t - 48 * H;
    const t1 = Math.max(fc.length ? fc[fc.length - 1].t : 0, last.t + 6 * H);
    const vis = meas.filter((x) => x.t >= t0);
    const allV = vis.map((x) => x.v).concat(fc.map((x) => x.hi), fc.map((x) => x.lo));
    const lo = Math.floor((Math.min(140, ...allV) - 5) / 10) * 10, hi = Math.ceil((Math.max(225, ...allV) + 5) / 10) * 10;
    const W = 340, Ht = 210, pl = 30, pr = 8, pt = 10, pb = 24;
    const x = (t) => pl + (t - t0) / (t1 - t0) * (W - pl - pr);
    const y = (v) => pt + (hi - v) / (hi - lo) * (Ht - pt - pb);
    let g = '';
    // Raster + Tage
    for (let v = Math.ceil(lo / 25) * 25; v <= hi; v += 25) g += `<line x1="${pl}" x2="${W - pr}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" stroke="var(--line)" stroke-width=".6"/><text x="${pl - 4}" y="${(y(v) + 3).toFixed(1)}" text-anchor="end" class="ax">${v}</text>`;
    const d0 = new Date(t0); d0.setHours(24, 0, 0, 0);
    const WDS = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
    for (let t = d0.getTime(); t < t1; t += 24 * H) {
      const d = new Date(t);
      g += `<line x1="${x(t).toFixed(1)}" x2="${x(t).toFixed(1)}" y1="${pt}" y2="${Ht - pb}" stroke="var(--line)" stroke-width=".6"/>`;
      if (t + 12 * H < t1) g += `<text x="${x(t + 12 * H).toFixed(1)}" y="${Ht - pb + 14}" text-anchor="middle" class="ax">${WDS[d.getDay()]} ${d.getDate()}.${d.getMonth() + 1}.</text>`;
    }
    for (let t = d0.getTime() - 24 * H; t < t1; t += 6 * H) { if (t <= t0) continue; const hh = new Date(t).getHours(); g += `<line x1="${x(t).toFixed(1)}" x2="${x(t).toFixed(1)}" y1="${Ht - pb}" y2="${Ht - pb + (hh === 0 ? 6 : hh === 12 ? 4.5 : 3)}" stroke="var(--ink-3)" stroke-width="${hh === 0 ? 1.2 : .9}"/>`; }
    // Grenzlinien
    PEGEL_LINES.forEach((l) => { if (l.cm < lo || l.cm > hi) return; g += `<line x1="${pl}" x2="${W - pr}" y1="${y(l.cm).toFixed(1)}" y2="${y(l.cm).toFixed(1)}" stroke="${l.col}" stroke-width="${l.cm === 215 ? 1.6 : 1.2}" ${l.cm === 215 ? 'stroke-dasharray="6 3"' : ''}/><text x="${pl + 3}" y="${(y(l.cm) - 3).toFixed(1)}" text-anchor="start" style="font-size:9px;font-weight:700;fill:${l.col}">${l.cm}</text>`; });
    // farbige Linie (an den Grenzen geteilt)
    const seg = (pts, dash, wid) => {
      let s = '';
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i];
        const cuts = [0, 1];
        PEGEL_LINES.forEach((l) => { if ((a.v - l.cm) * (b.v - l.cm) < 0) cuts.push((l.cm - a.v) / (b.v - a.v)); });
        cuts.sort((m, n) => m - n);
        for (let k = 1; k < cuts.length; k++) {
          const f0 = cuts[k - 1], f1 = cuts[k], fm = (f0 + f1) / 2;
          const P = (f) => [x(a.t + (b.t - a.t) * f).toFixed(1), y(a.v + (b.v - a.v) * f).toFixed(1)];
          const p0 = P(f0), p1 = P(f1);
          s += `<line x1="${p0[0]}" y1="${p0[1]}" x2="${p1[0]}" y2="${p1[1]}" stroke="${pegelCol(a.v + (b.v - a.v) * fm)}" stroke-width="${wid}" stroke-linecap="round" ${dash ? 'stroke-dasharray="5 4"' : ''}/>`;
        }
      }
      return s;
    };
    if (fc.length) {
      const band = fc.map((f) => `${x(f.t).toFixed(1)},${y(f.hi).toFixed(1)}`).concat(fc.slice().reverse().map((f) => `${x(f.t).toFixed(1)},${y(f.lo).toFixed(1)}`));
      g += `<polygon points="${band.join(' ')}" fill="var(--ink-3)" opacity=".14"/>`;
      g += seg([{ t: last.t, v: last.v }].concat(fc), true, 2.4);
    }
    g += seg(vis, false, 2.6);
    g += `<line x1="${x(last.t).toFixed(1)}" x2="${x(last.t).toFixed(1)}" y1="${pt}" y2="${Ht - pb}" stroke="var(--ink-2)" stroke-width="1" stroke-dasharray="2 3"/><circle cx="${x(last.t).toFixed(1)}" cy="${y(last.v).toFixed(1)}" r="4" fill="${pegelCol(last.v)}" stroke="var(--surface)" stroke-width="1.5"/>`;
    if (fc.length) g += `<text x="${(x(last.t) + 4).toFixed(1)}" y="${pt + 9}" class="ax">Trend</text>`;
    const dt = new Date(last.t);
    const stamp = `${dt.getDate()}.${dt.getMonth() + 1}. ${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
    const fmax = fc.length ? Math.max(...fc.map((f) => f.hi)) : null, fend = fc.length ? fc[fc.length - 1] : null;
    const col = pegelCol(last.v);
    return `<div class="row between"><h2>Pegel Würzburg</h2><span class="faint">${esc(stamp)} Uhr</span></div>
      <div class="pegelnow"><span class="pv" style="color:${col}">${Math.round(last.v)}<small> cm</small></span><span class="ps" style="border-color:${col};color:${col}">${esc(pegelStatus(last.v))}</span></div>
      ${fend ? `<div class="faint" style="margin:2px 0 4px">${trend && trend.length ? '2-Tage-Trend' : 'Vorhersage'} bis ${new Date(fend.t).getDate()}.${new Date(fend.t).getMonth() + 1}. ${String(new Date(fend.t).getHours()).padStart(2, '0')} Uhr: ca. ${Math.round(fend.v)} cm (${fend.lo}–${fend.hi})${fmax != null && fmax >= 200 ? ' · obere Grenze ' + fmax + ' cm' : ''}</div>` : ''}
      <svg class="chart pegelchart" viewBox="0 0 ${W} ${Ht}" role="img" aria-label="Pegelverlauf Würzburg mit Trend">${g}</svg>
      <div class="legend pegellegend">${PEGEL_LINES.map((l) => `<span><i style="background:${l.col}"></i>${l.cm} ${esc(l.label)}</span>`).join('')}</div>
      <div class="faint" style="font-size:12px;margin-top:4px">Quelle: <a href="https://www.hnd.bayern.de/pegel/unterer_main/wuerzburg-24042000?vhs_type=trend" target="_blank" rel="noopener">Hochwassernachrichtendienst Bayern</a></div>`;
  }

  function renderToday(app, ctx) {
    const units = ctx.plan.units.filter((u) => u.date === S.date);
    const extra = ctx.logs.filter((l) => l.date === S.date && !units.some((u) => u.key === l.unitKey));
    const wk = weekInfo(ctx, S.date);
    const total = units.reduce((s, u) => s + (u.minutes || 0), 0);
    let html = dayNav(dayLabel(S.date), fmtLong(S.date) + (wk ? ' · Woche ' + wk.week + (wk.label ? ' · ' + wk.label : '') : ''));
    if (S.date !== todayISO()) html += `<div class="row" style="justify-content:center;margin:-6px 0 12px"><button class="btn ghost small" id="dtoday">Zurück zu heute</button></div>`;
    if (wk && wk.note && S.date === mondayOf(S.date)) html += `<div class="card note" style="margin-top:0">${esc(wk.note)}</div>`;
    if (!units.length) html += '<div class="card empty">Für diesen Tag ist nichts geplant.</div>';
    if (total) html += `<div class="faint" style="margin:0 2px 8px">Geplant: ${fmtMin(total)}</div>`;
    html += units.map((u) => unitCard(ctx, u)).join('');
    if (extra.length) {
      html += '<div class="sectiontitle"><h2>Weitere Einträge an diesem Tag</h2></div>';
      html += extra.map((l) => logCard(ctx, l, true)).join('');
    }
    const openToday = units.filter((u) => u.type !== 'rest' && !logsForUnit(ctx, u).length);
    if (canLog(ctx, S.date) && S.date <= todayISO() && openToday.length) html += `<button class="btn warnbtn block mt" id="sickday">Krank melden (${openToday.length === 1 ? 'Einheit' : 'alle ' + openToday.length + ' Einheiten'} an diesem Tag)</button>`;
    if (canLog(ctx, S.date) && S.date <= todayISO() && openToday.length) html += `<button class="btn danger block mt" id="missday">Verhindert (${openToday.length === 1 ? 'Einheit' : 'alle ' + openToday.length + ' Einheiten'} an diesem Tag)</button>`;
    if (canLog(ctx, S.date) && S.date <= todayISO()) html += `<button class="btn secondary block mt" id="addextra">+ Zusatzeinheit eintragen</button>`;
    if (!ctx.isCoach) html += c2CardHTML();
    html += installHint();
    html += pegelCardHTML();
    app.innerHTML = html;
    fillC2Card(ctx);
    fillStCard(ctx);
    fillPegelCard();
    bindDayNav();
    bindUnitButtons(app, ctx);
    const ax = $('#addextra'); if (ax) ax.onclick = () => openLogForm(ctx, null, null, S.date);
    async function markDay(btn, kind) {
      let comment = '';
      if (kind === 'sick') {
        if (!confirm('Für ' + fmtLong(S.date) + ' krank melden? ' + openToday.length + ' Einheit(en) werden mit 0 Minuten als protokolliert eingetragen.')) return;
      } else {
        comment = prompt('Verhindert am ' + fmtLong(S.date) + ' – Grund (optional). ' + openToday.length + ' Einheit(en) zählen als nicht protokolliert.', '');
        if (comment === null) return;
      }
      btn.disabled = true; btn.textContent = 'Speichert …';
      try {
        for (const u of openToday) {
          await api('saveLog', { log: {
            athlete: ctx.isCoach ? ctx.athlete.name : undefined, date: S.date, planDate: u.date, unitKey: u.key, title: u.title,
            type: u.type, sport: '', ersatz: false, planMinutes: u.minutes, minutes: 0, km: '', hr: '', parts: [], rpe: null,
            hints: [], weights: [], ergo: '', split: '', comment: comment.trim(), sick: kind === 'sick', missed: kind === 'missed'
          }, files: [] });
        }
        toast(kind === 'sick' ? 'Krank gemeldet – gute Besserung!' : 'Als verhindert eingetragen');
        await reloadData();
      } catch (e) { toast(e.message); btn.disabled = false; }
    }
    const sd = $('#sickday'); if (sd) sd.onclick = () => markDay(sd, 'sick');
    const md = $('#missday'); if (md) md.onclick = () => markDay(md, 'missed');
    bindInstall();
  }

  // ------------------------------------------------------------ Plan (Wochen)
  function renderPlan(app, ctx, container) {
    const target = container || app;
    if (!S.planWeekStart) S.planWeekStart = mondayOf(todayISO());
    const ws = S.planWeekStart, we = addDays(ws, 6);
    const units = ctx.plan.units.filter((u) => u.date >= ws && u.date <= we);
    const wk = units.length && units[0].week != null ? ctx.plan.weeks.find((w) => w.week === units[0].week) : null;
    const planned = units.filter((u) => u.type !== 'rest' && !u.optional).reduce((s, u) => s + (u.minutes || 0), 0);
    const done = ctx.logs.filter((l) => l.date >= ws && l.date <= we).reduce((s, l) => s + logMinutes(l), 0);
    let html = `<div class="daynav"><button class="iconbtn" id="wprev" aria-label="Vorherige Woche">${ICON.left}</button>
      <div class="title"><h1>${wk ? 'Woche ' + wk.week : 'Woche'}</h1><small>${fmtShort(ws)} – ${fmtShort(we)}${wk && wk.label ? ' · ' + esc(wk.label) : ''}</small></div>
      <button class="iconbtn" id="wnext" aria-label="Nächste Woche">${ICON.right}</button></div>`;
    if (ws !== mondayOf(todayISO())) html += `<div class="row" style="justify-content:center;margin:-6px 0 12px"><button class="btn ghost small" id="wnow">Zur aktuellen Woche</button></div>`;
    if (wk && wk.note) html += `<div class="note" style="margin:0 0 12px">${esc(wk.note)}</div>`;
    if (ctx.groupView) html += `<div class="faint" style="margin:0 2px 10px">Geplant: <b>${fmtMin(planned)}</b> (ohne optionale Einheiten)</div>`;
    else html += `<div class="kpis"><div class="kpi"><div class="v">${fmtMin(planned)}</div><div class="l">geplant</div></div><div class="kpi"><div class="v">${fmtMin(done)}</div><div class="l">protokolliert</div><div class="meter"><i style="width:${planned ? Math.min(100, done / planned * 100) : 0}%"></i></div></div></div>`;
    if (!units.length) html += '<div class="card empty">Für diese Woche gibt es keinen Plan.</div>';
    for (let i = 0; i < 7; i++) {
      const d = addDays(ws, i);
      const du = units.filter((u) => u.date === d);
      if (!du.length) continue;
      html += `<div class="day-label ${d === todayISO() ? 'today' : ''}">${fmtShort(d)}${d === todayISO() ? ' · heute' : ''}</div>`;
      du.forEach((u) => {
        const open = S.expanded['u' + u.key];
        if (open) {
          html += `<div data-collapse="${esc(u.key)}">${unitCard(ctx, u, ctx.groupView ? { noLog: true } : undefined)}</div>`;
        } else {
          const logged = !ctx.groupView && logsForUnit(ctx, u).some((l) => !l.missed);
          html += `<div class="card compact" data-expand="${esc(u.key)}"><span class="dot ${u.type === 'rest' ? 'rest' : logged ? 'done' : ''}"></span>
            <div class="t"><b>${esc(u.title)}</b><span class="faint">${esc([u.time, u.zone].filter(Boolean).join(' · '))}</span></div>
            <span class="mins">${u.minutes ? u.minutes + '<small> min</small>' : ''}</span></div>`;
        }
      });
    }
    target.innerHTML = html;
    $('#wprev', target).onclick = () => { S.planWeekStart = addDays(ws, -7); rerender(); };
    $('#wnext', target).onclick = () => { S.planWeekStart = addDays(ws, 7); rerender(); };
    const now = $('#wnow', target); if (now) now.onclick = () => { S.planWeekStart = mondayOf(todayISO()); rerender(); };
    $$('[data-expand]', target).forEach((el) => el.onclick = () => { S.expanded['u' + el.dataset.expand] = true; rerender(); });
    $$('[data-collapse] .unit-head', target).forEach((el) => { el.style.cursor = 'pointer'; el.onclick = () => { S.expanded['u' + el.closest('[data-collapse]').dataset.collapse] = false; rerender(); }; });
    bindUnitButtons(target, ctx);
    function rerender() { if (container) renderPlan(app, ctx, container); else render(); }
  }

  // ------------------------------------------------------------ Auswertung
  // Nachtragen nur bis zu 3 Tage rückwirkend (Trainer ausgenommen)
  const BACKDAYS = 3;
  function minLogDate() { return addDays(todayISO(), -BACKDAYS); }
  function canLog(ctx, date) { return !!ctx.isCoach || date >= minLogDate(); }
  function computeStats(ctx) {
    const start = ctx.settings.startDate;
    const today = todayISO();
    const units = ctx.plan.units.filter((u) => u.type !== 'rest' && u.date >= start);
    const logs = ctx.logs.filter((l) => l.date >= start && l.date <= today).sort((a, b) => a.date.localeCompare(b.date));
    // Verhindert: zählt wie nicht protokolliert (aber nicht mehr als „offen“)
    const missedKeys = new Set(logs.filter((l) => l.missed).map((l) => l.unitKey));
    const logged = new Set(logs.filter((l) => !l.missed).map((l) => l.unitKey));
    // Krank gemeldete Einheiten: gelten als protokolliert (0 min), bleiben aber im Minuten-Soll
    const sickDays = new Set(logs.filter((l) => l.sick).map((l) => l.date)).size;
    const due = units.filter((u) => u.date <= today && !u.optional);
    const plannedMin = due.reduce((s, u) => s + (u.minutes || 0), 0);
    const doneMin = logs.reduce((s, l) => s + logMinutes(l), 0);
    const open = due.filter((u) => u.date < today && !logged.has(u.key) && !missedKeys.has(u.key));
    const missed = due.filter((u) => missedKeys.has(u.key)).length;
    const dueLogged = due.filter((u) => logged.has(u.key)).length;
    // Anteile am Minuten-Soll: krank gemeldet, verhindert, ohne Eintrag (vergangene Tage)
    const sickKeys = new Set(logs.filter((l) => l.sick).map((l) => l.unitKey));
    const minOf = (arr) => arr.reduce((s, u) => s + (u.minutes || 0), 0);
    const sickMin = minOf(due.filter((u) => sickKeys.has(u.key)));
    const missedMin = minOf(due.filter((u) => missedKeys.has(u.key)));
    const openMin = minOf(open);
    // Serie: Trainingstage in Folge, an denen alle geplanten Einheiten erledigt wurden (Ruhetage zählen nicht, heute erst wenn erledigt)
    const byDay = {};
    units.filter((u) => !u.optional && u.date <= today).forEach((u) => { (byDay[u.date] = byDay[u.date] || []).push(u); });
    let streak = 0, bestStreak = 0;
    Object.keys(byDay).sort().forEach((day) => {
      const done = byDay[day].every((u) => logged.has(u.key));
      if (done) { streak++; bestStreak = Math.max(bestStreak, streak); }
      else if (day < today || byDay[day].some((u) => missedKeys.has(u.key))) streak = 0;
    });
    const rpeLogs = logs.filter((l) => l.rpe);
    const ausd = logs.filter((l) => l.type === 'ausdauer' && !l.sick && !l.missed);
    const shots = ausd.filter((l) => l.screenshot || hasC2(l) || hasSt(l)).length;
    let hintsTotal = 0, hintsDone = 0;
    logs.forEach((l) => (l.hints || []).forEach((h) => { hintsTotal++; if (h.done) hintsDone++; }));
    // Wochen
    const weeks = [];
    let w = mondayOf(start);
    const lastW = mondayOf(today);
    while (w <= lastW) {
      const we = addDays(w, 6);
      const p = units.filter((u) => u.date >= w && u.date <= we && !u.optional && u.date >= start).reduce((s, u) => s + (u.minutes || 0), 0);
      const d = logs.filter((l) => l.date >= w && l.date <= we).reduce((s, l) => s + logMinutes(l), 0);
      const r = logs.filter((l) => l.date >= w && l.date <= we && l.rpe);
      weeks.push({ start: w, planned: p, done: d, rpe: r.length ? r.reduce((s, l) => s + l.rpe, 0) / r.length : null });
      w = addDays(w, 7);
    }
    const sports = {};
    logs.forEach((l) => {
      if (l.sick || l.missed) return;
      const ps = logParts(l);
      if (!ps.length) { const k = l.type === 'kraft' ? 'Kraft' : (l.sport || 'Sonstiges'); sports[k] = sports[k] || { min: 0, km: 0, n: 0 }; sports[k].min += logMinutes(l); sports[k].n++; return; }
      ps.forEach((p) => { const k = p.sport || 'Sonstiges'; sports[k] = sports[k] || { min: 0, km: 0, n: 0 }; sports[k].min += Number(String(p.minutes).replace(',', '.')) || 0; sports[k].km += Number(String(p.km).replace(',', '.')) || 0; sports[k].n++; });
    });
    const weights = {};
    ctx.logs.slice().sort((a, b) => a.date.localeCompare(b.date)).forEach((l) => (l.weights || []).forEach((x) => {
      if (x.kg == null) return;
      (weights[x.name] = weights[x.name] || []).push({ date: l.date, kg: x.kg });
    }));
    const weekStart = mondayOf(today);
    const thisWeekPlanned = due.filter((u) => u.date >= weekStart).reduce((s, u) => s + (u.minutes || 0), 0);
    const thisWeekDone = logs.filter((l) => l.date >= weekStart).reduce((s, l) => s + logMinutes(l), 0);
    const last7 = logs.filter((l) => l.date >= addDays(today, -6) && l.rpe);
    return {
      start, plannedMin, doneMin, pct: plannedMin ? doneMin / plannedMin : null, open, due: due.length, dueLogged,
      rpeAvg: rpeLogs.length ? rpeLogs.reduce((s, l) => s + l.rpe, 0) / rpeLogs.length : null,
      rpe7: last7.length ? last7.reduce((s, l) => s + l.rpe, 0) / last7.length : null,
      shots, ausd: ausd.length, hintsTotal, hintsDone, weeks, sports, weights, logs,
      streak, bestStreak, sickDays, missed,
      sickPct: plannedMin ? sickMin / plannedMin : 0, missedPct: plannedMin ? missedMin / plannedMin : 0, openPct: plannedMin ? openMin / plannedMin : 0,
      thisWeekPlanned, thisWeekDone, lastLog: logs.length ? logs[logs.length - 1].date : null,
      km: logs.reduce((s, l) => s + (l.km || 0), 0)
    };
  }

  const pctTxt = (p) => p == null ? '–' : Math.round(p * 100) + ' %';
  function pctChip(p) {
    if (p == null) return '<span class="chip">–</span>';
    const cls = p >= 0.98 ? 'good' : p >= 0.875 ? 'warn' : 'bad';
    return `<span class="chip ${cls}">${pctTxt(p)}</span>`;
  }

  function weeklyChart(weeks) {
    if (!weeks.length) return '';
    const W = chartW(), H = 200, padL = 40, padB = 26, padT = 10;
    const max = Math.max(60, ...weeks.map((w) => Math.max(w.planned, w.done)));
    const step = niceStep(max);
    const top = Math.ceil(max / step) * step;
    const n = weeks.length;
    const slot = (W - padL - 6) / n;
    const bw = Math.min(26, slot * 0.36);
    const y = (v) => padT + (H - padT - padB) * (1 - v / top);
    let g = '';
    for (let v = 0; v <= top; v += step) g += `<line x1="${padL}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)" stroke-width="1"/><text x="${padL - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
    let bars = '';
    weeks.forEach((w, i) => {
      const cx = padL + slot * i + slot / 2;
      const lbl = fmtShort(w.start).slice(4);
      const tip = `Woche ab ${fmtShort(w.start)}\nGeplant: ${fmtMin(w.planned)}\nProtokolliert: ${fmtMin(w.done)}${w.planned ? '\nErreicht: ' + pctTxt(w.done / w.planned) : ''}${w.rpe ? '\nØ RPE: ' + fmtNum(w.rpe, 1) : ''}`;
      bars += `<g class="hov" data-tip="${esc(tip)}"><rect x="${cx - slot / 2}" y="${padT}" width="${slot}" height="${H - padT - padB}" fill="transparent"/>
        ${roundedBar(cx - bw - 1, y(w.planned), bw, y(0) - y(w.planned), 'var(--plan)')}
        ${roundedBar(cx + 1, y(w.done), bw, y(0) - y(w.done), 'var(--accent)')}
        <text x="${cx}" y="${H - 8}" text-anchor="middle">${lbl}</text></g>`;
    });
    return `<div class="legend"><span><i style="background:var(--plan)"></i>Geplant (min)</span><span><i style="background:var(--accent)"></i>Protokolliert (min)</span></div>
      <svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Minuten pro Woche, geplant und protokolliert">${g}${bars}</svg>`;
  }
  function chartW() { const el = document.getElementById('app'); return Math.max(300, Math.min(820, (el ? el.clientWidth : 360) - 66)); }
  function roundedBar(x, y, w, h, fill) {
    if (h <= 0) return '';
    const r = Math.min(4, h, w / 2);
    return `<path d="M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + h} Z" fill="${fill}"/>`;
  }
  function niceStep(max) {
    const raw = max / 4;
    const mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const n = raw / mag;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * mag;
  }

  function rpeChart(logs) {
    // Krank (gelb) und Verhindert (rot) als Punkt bei 1 – fließen nicht in Durchschnitte ein
    const pts = [], seen = {};
    logs.forEach((l) => {
      const kind = l.sick ? 'sick' : l.missed ? 'missed' : null;
      if (kind) { const k = kind + l.date; if (!seen[k]) { seen[k] = true; pts.push({ date: l.date, title: kind === 'sick' ? 'Krank' : 'Verhindert', rpe: 1, kind }); } }
      else if (l.rpe) pts.push(l);
    });
    const anySick = pts.some((p) => p.kind === 'sick'), anyMissed = pts.some((p) => p.kind === 'missed');
    const dotColor = (p) => p.kind === 'sick' ? 'var(--warn)' : p.kind === 'missed' ? 'var(--bad)' : 'var(--accent)';
    if (pts.length < 2) return '<div class="faint">Sobald mehrere Einheiten mit RPE eingetragen sind, erscheint hier der Verlauf.</div>';
    const W = chartW(), H = 150, padL = 28, padB = 22, padT = 10;
    const n = pts.length;
    const x = (i) => padL + (W - padL - 10) * (n === 1 ? 0.5 : i / (n - 1));
    const y = (v) => padT + (H - padT - padB) * (1 - (v - 1) / 9);
    let g = '';
    [1, 4, 7, 10].forEach((v) => g += `<line x1="${padL}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${padL - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`);
    const path = pts.map((p, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ',' + y(p.rpe).toFixed(1)).join(' ');
    const dots = pts.map((p, i) => `<g class="hov" data-tip="${esc(fmtShort(p.date) + '\n' + (p.kind ? p.title + ' (1)' : p.title + '\nRPE ' + p.rpe))}"><circle cx="${x(i)}" cy="${y(p.rpe)}" r="10" fill="transparent"/><circle cx="${x(i)}" cy="${y(p.rpe)}" r="${p.kind ? 5 : 4}" fill="${dotColor(p)}" stroke="var(--surface)" stroke-width="2"/></g>`).join('');
    const first = pts[0].date, last = pts[n - 1].date;
    return `${anySick || anyMissed ? `<div class="legend"><span><i style="background:var(--accent)"></i>RPE</span>${anySick ? '<span><i style="background:var(--warn)"></i>Krank (1)</span>' : ''}${anyMissed ? '<span><i style="background:var(--bad)"></i>Verhindert (1)</span>' : ''}</div>` : ''}<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="RPE-Verlauf">${g}<path d="${path}" fill="none" stroke="var(--accent)" stroke-width="2"/>${dots}
      <text x="${padL}" y="${H - 5}">${fmtShort(first)}</text><text x="${W - 4}" y="${H - 5}" text-anchor="end">${fmtShort(last)}</text></svg>`;
  }

  function bindTips(root) {
    let tip = $('.tip');
    if (!tip) { tip = document.createElement('div'); tip.className = 'tip'; document.body.appendChild(tip); }
    $$('.hov', root).forEach((g) => {
      const show = (e) => {
        tip.textContent = g.dataset.tip;
        tip.style.opacity = 1;
        const pt = e.touches ? e.touches[0] : e;
        const tw = tip.offsetWidth;
        tip.style.left = Math.max(8, Math.min(window.innerWidth - tw - 8, pt.clientX - tw / 2)) + 'px';
        tip.style.top = (pt.clientY - tip.offsetHeight - 14) + 'px';
      };
      g.addEventListener('mousemove', show);
      g.addEventListener('touchstart', show, { passive: true });
      g.addEventListener('mouseleave', () => tip.style.opacity = 0);
    });
    document.addEventListener('touchstart', (e) => { if (!e.target.closest('.hov')) tip.style.opacity = 0; }, { passive: true });
  }

  function statsHTML(ctx) {
    const st = computeStats(ctx);
    let html = '';
    // Balken: erreicht (grün) · krank (orange) · verhindert (rot) · kein Eintrag (grau)
    const seg = (() => { let left = 100; return [['done', st.pct || 0], ['sick', st.sickPct], ['missed', st.missedPct], ['open', st.openPct]].map(([k, v]) => { const w = Math.max(0, Math.min(left, (v || 0) * 100)); left -= w; return w ? `<i class="m-${k}" style="width:${w}%"></i>` : ''; }).join(''); })();
    html += `<div class="kpitop">
      <div class="kpi kpimain"><div class="l">Trainingsminuten erreicht</div><div class="v">${pctTxt(st.pct)}</div><div class="s">${fmtMin(st.doneMin)} von ${fmtMin(st.plannedMin)}</div><div class="meter segbar">${seg}</div>
        <div class="kpimini"><span class="chip warn" title="Anteil der geplanten Minuten, die krank gemeldet wurden">Krank ${Math.round(st.sickPct * 100)} %</span><span class="chip bad" title="Anteil der geplanten Minuten, die als verhindert eingetragen wurden">Verhindert ${Math.round(st.missedPct * 100)} %</span><span class="chip" title="Anteil der geplanten Minuten vergangener Tage ohne Eintrag">kein Eintrag ${Math.round(st.openPct * 100)} %</span></div></div>
      <div class="kpistack">
        <div class="kpi"><div class="l">Diese Woche</div><div class="v">${fmtMin(st.thisWeekDone)}</div><div class="s">von ${fmtMin(st.thisWeekPlanned)} bis heute geplant</div></div>
        <div class="kpi"><div class="l">Ø RPE</div><div class="v">${st.rpeAvg ? fmtNum(st.rpeAvg, 1) : '–'}</div><div class="s">letzte 7 Tage: ${st.rpe7 ? fmtNum(st.rpe7, 1) : '–'}</div></div>
      </div></div>
    <div class="kpis">
      <div class="kpi"><div class="l">Einheiten protokolliert</div><div class="v">${st.dueLogged}/${st.due}</div><div class="s">${[st.open.length ? st.open.length + ' offen' : '', st.missed ? st.missed + ' verhindert' : ''].filter(Boolean).join(' · ') || 'alles eingetragen'}</div></div>
      <div class="kpi"><div class="l">Vorgaben umgesetzt</div><div class="v">${st.hintsTotal ? st.hintsDone + '/' + st.hintsTotal : '–'}</div><div class="s">Intervalle & Tests</div></div>
      <div class="kpi"><div class="l">Serie</div><div class="v">${st.streak} ${st.streak === 1 ? 'Tag' : 'Tage'}</div><div class="s">alles erledigt in Folge · Rekord ${st.bestStreak}</div></div>
      ${ctx.isCoach ? `<div class="kpi"><div class="l">Screenshots</div><div class="v">${st.ausd ? st.shots + '/' + st.ausd : '–'}</div><div class="s">bei Ausdauer-Einheiten</div></div>` : ''}
    </div>`;
    html += `<div class="card"><h2>Minuten pro Woche</h2><div class="faint">seit ${fmtShort(st.start)}</div>${weeklyChart(st.weeks)}</div>`;
    html += `<div class="card"><h2>Belastungsempfinden (RPE)</h2>${rpeChart(st.logs)}</div>`;
    const sp = Object.entries(st.sports).sort((a, b) => b[1].min - a[1].min);
    if (sp.length) {
      const mx = sp[0][1].min || 1;
      html += `<div class="card"><h2>Nach Sportart</h2>${sp.map(([k, v]) => `<div class="hbar"><span>${esc(k)}</span><span class="bar"><i style="width:${v.min / mx * 100}%"></i></span><span class="n">${fmtMin(v.min)}${v.km ? '<br><small>' + fmtNum(v.km, 1) + ' km</small>' : ''}</span></div>`).join('')}</div>`;
    }
    const wk = Object.entries(st.weights);
    if (wk.length) {
      html += `<div class="card"><h2>Kraft-Entwicklung</h2><div class="tablewrap"><table><thead><tr><th>Übung</th><th class="num">Erstes</th><th class="num">Aktuell</th><th class="num">Δ</th><th>Verlauf</th></tr></thead><tbody>
        ${wk.map(([n, arr]) => { const f = arr[0].kg, l = arr[arr.length - 1].kg, d = l - f; return `<tr><td>${esc(n)}</td><td class="num">${fmtNum(f, 1)} kg</td><td class="num"><b>${fmtNum(l, 1)} kg</b></td><td class="num">${d > 0 ? '+' : ''}${fmtNum(d, 1)}</td><td class="faint">${arr.slice(-6).map((x) => fmtNum(x.kg, 1)).join(' → ')}</td></tr>`; }).join('')}
      </tbody></table></div></div>`;
    }
    // Sportler: nur Einheiten, die noch eingetragen werden dürfen (letzte BACKDAYS Tage)
    const openList = st.open.filter((u) => u.date >= minLogDate());
    if (openList.length) {
      html += `<div class="card"><h2>Noch nicht protokolliert</h2><div class="faint">Einheiten der letzten ${BACKDAYS} Tage ohne Eintrag${ctx.isCoach ? '' : ' – bitte nachtragen'}</div>
        <div class="tablewrap"><table><tbody>${openList.slice().reverse().map((u) => `<tr><td>${fmtShort(u.date)}</td><td>${esc(u.title)}</td><td class="num">${u.minutes} min</td><td class="num">${canLog(ctx, u.date) ? `<button class="btn small secondary" data-log="${esc(u.key)}">Eintragen</button>` : '<span class="faint">verpasst</span>'}</td></tr>`).join('')}</tbody></table></div></div>`;
    }
    return html;
  }

  function logParts(l) {
    if (l.parts && l.parts.length) return l.parts;
    if (l.type === 'kraft') return [];
    return [{ sport: l.sport || 'Sonstiges', minutes: l.minutes != null ? l.minutes : l.planMinutes, km: l.km, hr: l.hr }];
  }
  function partsLine(l) {
    const ps = l.parts || [];
    if (ps.length < 2) return '';
    const n = (v) => { if (v === '' || v == null) return null; const x = Number(String(v).replace(',', '.')); return isNaN(x) ? null : x; };
    return ps.map((p) => { const m = n(p.minutes), k = n(p.km), hr = n(p.hr); return [p.sport, m != null ? m + ' min' : '', k != null ? fmtNum(k, 2) + ' km' : '', hr != null ? 'HF ' + hr : ''].filter(Boolean).join(' '); }).join(' · ');
  }
  function logCard(ctx, l, withTitleDate) {
    const lines = [];
    const pl = partsLine(l);
    if (pl) lines.push(pl);
    if (l.ersatz) lines.push('Ersatz-Programm');
    if (l.hints && l.hints.length) lines.push(l.hints.map((h) => (h.done ? '✓ ' : '✗ ') + h.text).join('\n'));
    if (l.weights && l.weights.length) lines.push(l.weights.filter((w) => w.kg != null).map((w) => w.name + ': ' + fmtNum(w.kg, 1) + ' kg').join(' · '));
    if (l.ergo) lines.push('Ergo: ' + l.ergo + (l.split ? ' · Split ' + l.split : ''));
    else if (l.split) lines.push('Split: ' + l.split);
    if (l.comment) lines.push('„' + l.comment + '“');
    // Bilder (Concept2-/Strava-Auswertungen, Screenshots, Fotos): in der App ansehen – für Sportler (eigene Einträge) und Trainer
    const fLabel = (f, i) => /Concept2/.test(f.part || f.name || '') ? 'Concept2-Bild' : /Strava/.test(f.part || f.name || '') ? 'Strava-Bild' : 'Foto ' + (i + 1);
    const files = l.files && l.files.length && l.id ? `<div class="row mt">${l.files.map((f, i) => `<button type="button" class="chip zone" data-fview="${esc(l.id)}|${i}">📷 ${esc(fLabel(f, i))}${f.part && !/Concept2|Strava/.test(f.part) ? ' · ' + esc(f.part) : f.part ? ' · ' + esc(f.part.split(' · ')[0]) : ''}</button>`).join('')}</div>` : '';
    return `<div class="card"><div class="row between"><div><b>${esc(l.title || 'Einheit')}</b> <span class="faint">${withTitleDate ? '' : fmtShort(l.date)}${l.planDate && l.planDate !== l.date ? ' · geplant ' + fmtShort(l.planDate) : ''}</span></div>
      <div class="row">${l.alt ? '<span class="chip">Alternativ</span>' : ''}${l.sick ? '<span class="chip warn">Krank</span>' : l.missed ? '<span class="chip bad">Verhindert</span>' : (hasC2(l) ? '<span class="chip c2">Concept2 ✓</span>' : '') + (hasSt(l) ? '<span class="chip strava">Strava ✓</span>' : '') + (l.screenshot ? '<span class="chip good">Screenshot ✓</span>' : (l.type === 'ausdauer' && !hasC2(l) && !hasSt(l) ? '<span class="chip warn">kein Screenshot</span>' : ''))}${canLog(ctx, l.date) ? `<button class="btn small secondary" data-editlog="${esc(l.id)}">Bearbeiten</button>` : ''}</div></div>
      <div class="logline">${esc(logSummary(l))}${l.planMinutes ? ' (geplant ' + l.planMinutes + ' min)' : ''}${l.sport && !pl ? ' · ' + esc(l.sport) : ''}</div>
      ${lines.length ? `<div class="logline">${esc(lines.join('\n'))}</div>` : ''}${c2Blocks(l, ctx.zones)}${stBlocks(l)}${files}${(l.stravaLinks && l.stravaLinks.length) || l.strava ? `<div class="row mt">${(l.stravaLinks && l.stravaLinks.length ? l.stravaLinks : [l.strava]).map((u, i, all) => `<a class="chip strava" href="${esc(u)}" target="_blank" rel="noopener">Strava${all.length > 1 ? ' ' + (i + 1) : ''} ↗</a>`).join('')}</div>` : ''}</div>`;
  }

  function logsHTML(ctx) {
    const logs = ctx.logs.slice().sort((a, b) => b.date.localeCompare(a.date) || String(b.ts).localeCompare(String(a.ts)));
    if (!logs.length) return '<div class="card empty">Noch keine Einträge.</div>';
    return `<div class="loglist">${logs.map((l) => logCard(ctx, l)).join('')}</div>`;
  }

  function renderStats(app, ctx) {
    app.innerHTML = `<h1 style="margin-bottom:12px">Meine Auswertung</h1>${statsHTML(ctx)}<div class="sectiontitle"><h2>Mein Trainingsprotokoll</h2></div>${logsHTML(ctx)}`;
    bindUnitButtons(app, ctx);
    bindTips(app);
  }

  // Auswählbare Kachel mit Ring (Strava-/Concept2-Auswahl)
  function pickCard(attr, title, meta, used) {
    return `<button type="button" class="pickcard${used ? ' used' : ''}" ${attr} ${used ? 'disabled' : ''}><span class="ring">${used ? '✓' : ''}</span><span class="pc-txt"><b>${esc(title)}</b><small>${esc(meta)}</small></span></button>`;
  }

  // ------------------------------------------------------------ Zonen & Ergo-Rechner
  const ZONE_COL = ['#9cc3f0', '#3f8ee0', '#0d3a7a', '#eda100', '#eb6834', '#b0272a'];
  // Concept2: Watt = 2,80 / (Sekunden pro Meter)³
  const wattFromSplit = (sec500) => sec500 > 0 ? 2.8 / Math.pow(sec500 / 500, 3) : null;
  const splitFromWatt = (w) => w > 0 ? 500 * Math.cbrt(2.8 / w) : null;
  function parseTime(t) {
    const m = String(t || '').trim().replace(',', '.').match(/^(?:(\d+):)?(\d{1,2}(?:\.\d+)?)$/);
    if (!m) return null;
    const v = (m[1] ? Number(m[1]) * 60 : 0) + Number(m[2]);
    return v > 0 ? v : null;
  }
  function fmtTime(sec, digits) {
    if (sec == null || !isFinite(sec)) return '–';
    const d = digits == null ? 1 : digits;
    let m = Math.floor(sec / 60), r = sec - m * 60;
    let rs = r.toFixed(d);
    if (Number(rs) >= 60) { m += 1; rs = (0).toFixed(d); }
    const [a, b] = rs.split('.');
    return m + ':' + a.padStart(2, '0') + (b ? ',' + b : '');
  }
  function ergoBase(ctx) {
    const e = ctx.ergotest;
    if (e && e.watt) return { dist: e.dist, watt: Number(e.watt), split: e.split, time: e.time, date: e.date, own: true };
    const t = ctx.zoneTable && ctx.zoneTable.test;
    if (t && t.watt) return { dist: /1[.\s]?500/.test(t.name) ? 1500 : 2000, watt: Number(String(t.watt).replace(',', '.')), split: t.split, date: t.stand, own: false };
    return null;
  }
  function zoneOfWatt(ctx, w) {
    const rows = (ctx.zoneTable && ctx.zoneTable.rows) || [];
    let hit = null;
    rows.forEach((r) => { const lo = r.wattVon === '' ? 0 : Number(r.wattVon), hi = r.wattBis === '' ? Infinity : Number(r.wattBis); if (w >= lo && w < hi) hit = r.zone; });
    if (!hit && rows.length && w >= Number(rows[rows.length - 1].wattVon || 0)) hit = rows[rows.length - 1].zone;
    return hit;
  }

  function renderZones(app, ctx) {
    const zt = ctx.zoneTable;
    let html = ctx.isCoach ? '' : '<h1 style="margin-bottom:12px">Meine Zonen</h1>';
    if (zt && zt.rows && zt.rows.length) {
      html += `<div class="card"><div class="tablewrap"><table class="zt"><thead><tr><th>Zone</th><th class="num">Watt<br><small>SF</small></th><th class="num">Split /500 m<br><small>HF</small></th></tr></thead><tbody>
        ${zt.rows.map((r, i) => `<tr><td><span class="zdot" style="background:${ZONE_COL[i] || '#999'}"></span><b>${esc(r.zone)}</b><br><small class="faint">${esc(r.bereich)}</small></td>
          <td class="num"><b>${r.wattVon === '' ? '< ' + esc(r.wattBis) : r.wattBis === '' ? '> ' + esc(r.wattVon) : esc(r.wattVon) + '–' + esc(r.wattBis)}</b><br><small class="faint">SF ${esc(r.sf)}</small></td>
          <td class="num"><b>${r.splitLangsam ? esc(r.splitLangsam) + '–' : 'ab '}${esc(r.splitSchnell)}</b><br><small class="faint">HF ${esc(r.hf)}</small></td></tr>`).join('')}
      </tbody></table></div>
      <div class="faint mt">${zt.test && zt.test.name ? 'Grundlage: ' + esc(zt.test.name) + (zt.test.watt ? ' · ' + esc(zt.test.watt) + ' W' : '') + (zt.test.split ? ' · ' + esc(zt.test.split) + ' /500 m' : '') : ''}${zt.test && zt.test.stand ? ' · Stand ' + esc(zt.test.stand) : ''}${zt.hfmax ? ' · HFmax ' + esc(zt.hfmax) : ''}</div></div>`;
    } else {
      html += '<div class="card empty">Für dich sind noch keine Zonen hinterlegt.</div>';
    }

    const e = ctx.ergotest;
    const tm = e && String(e.time || '').match(/^(\d+):(\d{1,2})(?:,(\d))?/);
    const tp = tm ? [tm[1], tm[2], tm[3] || '0'] : null;
    html += `<div class="card"><h2>${ctx.isCoach ? 'Ergotest' : 'Mein Ergotest'}</h2>
      ${e ? `<div class="faint">Gespeichert: ${e.dist === 1500 ? '1.500' : '2.000'} m in <b>${esc(e.time)}</b> · ${esc(e.split)} /500 m · <b>${fmtNum(e.watt, 0)} W</b>${e.date ? ' · ' + fmtShort(e.date) : ''}</div>` : '<div class="faint">Trag hier dein Ergebnis ein – es bleibt gespeichert und ist die Grundlage für den Rechner.</div>'}
      <div class="row mt" style="gap:8px;flex-wrap:wrap">
        <div class="seg" id="edist"><button data-d="1500" class="${(e ? e.dist : 1500) === 1500 ? 'active' : ''}">1.500 m</button><button data-d="2000" class="${(e ? e.dist : 1500) === 2000 ? 'active' : ''}">2.000 m</button></div>
      </div>
      <div class="ergoform">
        <div><label class="f" for="emin">Zeit</label><div class="timein">
          <input class="in" id="emin" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="2" placeholder="6" aria-label="Minuten" value="${tp ? tp[0] : ''}"><span>:</span>
          <input class="in" id="esec" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="2" placeholder="48" aria-label="Sekunden" value="${tp ? tp[1] : ''}"><span>,</span>
          <input class="in" id="eten" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="1" placeholder="8" aria-label="Zehntel" value="${tp ? tp[2] : ''}"></div>
          <div class="faint" style="font-size:12px;margin-top:3px">Minuten : Sekunden , Zehntel</div></div>
        <div><label class="f" for="edate">Datum</label><input class="in" id="edate" type="date" value="${e && e.date ? esc(e.date) : todayISO()}"></div>
      </div>
      <div class="faint mt" id="eprev"></div>
      <div class="row mt"><button class="btn" id="esave">Speichern</button></div></div>`;

    html += `<div class="card"><h2>Rechner</h2><div class="faint" id="cbase"></div>
      <div class="ergoform"><div><label class="f" for="cpct">${ctx.isCoach ? 'Prozent der Test-Watt' : 'Prozent deiner Test-Watt'}</label><input class="in" id="cpct" type="number" inputmode="decimal" min="30" max="130" step="1" value="90"></div></div>
      <div class="row mt" style="gap:6px;flex-wrap:wrap">${[50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100, 105, 110, 115, 120].map((p) => `<button class="chip pctchip" data-p="${p}">${p} %</button>`).join('')}</div>
      <div class="calcout" id="cout"></div></div>`;
    app.innerHTML = html;

    let dist = e ? e.dist : 1500;
    $$('#edist button', app).forEach((b) => b.onclick = () => { dist = Number(b.dataset.d); $$('#edist button', app).forEach((x) => x.classList.toggle('active', x === b)); prev(); });
    const readTime = () => {
      const mi = $('#emin').value.replace(/\D/g, ''), se = $('#esec').value.replace(/\D/g, ''), te = $('#eten').value.replace(/\D/g, '');
      if (!mi || !se || Number(se) > 59) return null;
      return Number(mi) * 60 + Number(se) + (te ? Number(te) / 10 : 0);
    };
    function prev() {
      const t = readTime();
      $('#eprev').textContent = t ? `→ Split ${fmtTime(t / (dist / 500))} /500 m · ${fmtNum(wattFromSplit(t / (dist / 500)), 0)} W` : '';
    }
    // nach 2 Ziffern automatisch ins nächste Feld springen
    $('#emin').oninput = prev;
    $('#esec').oninput = () => { prev(); if ($('#esec').value.replace(/\D/g, '').length >= 2) $('#eten').focus(); };
    $('#eten').oninput = prev; prev();
    $('#esave').onclick = async () => {
      const t = readTime();
      if (!t || t < 200 || t > 900) { toast('Bitte Minuten, Sekunden und Zehntel eingeben, z. B. 6 : 48 , 8'); return; }
      const btn = $('#esave'); btn.disabled = true; btn.textContent = 'Speichert …';
      try {
        const r = await api('saveErgotest', { test: { dist, time: fmtTime(t), date: $('#edate').value || todayISO(), athlete: ctx.isCoach ? ctx.athlete.name : undefined } });
        if (ctx.isCoach) { S.coach.ergotests = S.coach.ergotests || {}; S.coach.ergotests[ctx.athlete.name] = r.ergotest; } else S.data.ergotest = r.ergotest;
        toast('Ergotest gespeichert');
        renderZones(app, ctx.isCoach ? athleteCtx(ctx.athlete.name) : athleteCtx());
      } catch (err) { toast(err.message); btn.disabled = false; btn.textContent = 'Speichern'; }
    };

    function calc() {
      const base = ergoBase(ctx);
      const pct = Number(String($('#cpct').value).replace(',', '.'));
      $$('.pctchip', app).forEach((c) => c.classList.toggle('zone', Number(c.dataset.p) === pct));
      if (!base) { $('#cbase').textContent = 'Trag zuerst deinen Ergotest ein.'; $('#cout').innerHTML = ''; return; }
      // 1.500-m-Test wird mit 105 % gefahren → erst auf 100 % zurückrechnen, dann den Prozentwert anwenden
      const ref = base.dist === 1500 ? base.watt / 1.05 : base.watt;
      $('#cbase').textContent = `Basis: ${base.own ? (ctx.isCoach ? 'eingetragener' : 'dein') : 'Trainer-Wert:'} ${base.dist === 1500 ? '1.500' : '2.000'}-m-Test · ${fmtNum(base.watt, 0)} W${base.split ? ' · ' + base.split + ' /500 m' : ''}${base.dist === 1500 ? ` → 100 % = ${fmtNum(ref, 0)} W (${fmtTime(splitFromWatt(ref))} /500 m), da der 1.500-m-Test als 105 % zählt` : ''}`;
      if (!pct || pct < 30 || pct > 130) { $('#cout').innerHTML = ''; return; }
      const w = ref * pct / 100, sp = splitFromWatt(w), z = zoneOfWatt(ctx, w);
      const zi = z ? Number(String(z).replace(/\D/g, '')) - 1 : -1;
      $('#cout').innerHTML = `<div class="calcbig"><div><div class="l">Watt</div><div class="v">${fmtNum(w, 0)}</div></div><div><div class="l">Split /500 m</div><div class="v">${fmtTime(sp)}</div></div>${z ? `<div><div class="l">Zone</div><div class="v" style="color:${ZONE_COL[zi] || 'inherit'}">${esc(z)}</div></div>` : ''}</div>
        <div class="faint mt">${pct} % von ${fmtNum(ref, 0)} W. Zielbereich ±2 %: ${fmtNum(w * 0.98, 0)}–${fmtNum(w * 1.02, 0)} W (${fmtTime(splitFromWatt(w * 1.02))}–${fmtTime(splitFromWatt(w * 0.98))})</div>`;
    }
    $('#cpct').oninput = calc;
    $$('.pctchip', app).forEach((c) => c.onclick = () => { $('#cpct').value = c.dataset.p; calc(); });
    calc();
  }

  // ------------------------------------------------------------ Hall of Fame
  async function renderHall(app) {
    app.innerHTML = '<h1>Hall of Fame</h1><div class="loading">Lädt …</div>';
    if (!S.hall) {
      try { S.hall = (await api('hall')).hall; } catch (e) { app.innerHTML = `<div class="card empty">${esc(e.message)}</div>`; return; }
    }
    const mode = S.hallMode;
    const list = S.hall.slice().sort((a, b) => (mode === 'week' ? b.week - a.week : b.minutes - a.minutes) || a.name.localeCompare(b.name, 'de'));
    // Balken = Anteil des geplanten Trainings, das absolviert wurde (relativ zum Besten); Rang weiter nach Minuten
    const quota = (x) => { const v = mode === 'week' ? x.week : x.minutes, p = mode === 'week' ? x.plannedWeek : x.planned; return p ? v / p : (v > 0 ? 1 : 0); };
    const maxQ = Math.max(0.0001, ...list.map(quota));
    const start = (S.coach || S.data).settings.startDate;
    let rank = 0, prev = null;
    const rows = list.map((x, i) => {
      const v = mode === 'week' ? x.week : x.minutes;
      if (v !== prev) rank = i + 1;
      prev = v;
      const me = S.user && x.name === S.user.name;
      return `<div class="hof-row ${me ? 'me' : ''}"><div class="rank ${rank <= 3 && v > 0 ? 'r' + rank : ''}">${rank}</div>
        <div><b>${esc(x.name)}</b> <span class="faint">${esc(x.group ? 'Junioren ' + x.group : '')}</span><div class="bar"><i style="width:${Math.min(100, quota(x) / maxQ * 100)}%"></i></div></div>
        <div class="v">${fmtNum(v)} min<small>${mode === 'week' ? (x.weekSessions != null ? x.weekSessions : '') : x.sessions} Einheit${(mode === 'week' ? x.weekSessions : x.sessions) === 1 ? '' : 'en'}</small></div></div>`;
    }).join('');
    const total = list.reduce((s, x) => s + (mode === 'week' ? x.week : x.minutes), 0);
    app.innerHTML = `<div class="sectiontitle" style="margin-top:0"><h1>Hall of Fame</h1>
      <div class="seg"><button data-m="week" class="${mode === 'week' ? 'active' : ''}">Diese Woche</button><button data-m="total" class="${mode === 'total' ? 'active' : ''}">Gesamt</button></div></div>
      <p class="faint" style="margin-top:-4px">${mode === 'week' ? 'Protokollierte Minuten seit Montag' : 'Protokollierte Minuten seit ' + fmtShort(start)} · Team gesamt: ${fmtMin(total)}</p>
      <div class="card">${rows || '<div class="empty">Noch keine Einträge</div>'}</div>`;
    $$('.seg button', app).forEach((b) => b.onclick = () => { S.hallMode = b.dataset.m; renderHall(app); });
  }

  // ------------------------------------------------------------ Trainer: Heute
  function renderCoachToday(app) {
    const C = S.coach;
    const groups = {};
    C.athletes.forEach((a) => { (groups[a.plan] = groups[a.plan] || []).push(a); });
    let html = dayNav(dayLabel(S.date), fmtLong(S.date));
    if (S.date !== todayISO()) html += `<div class="row" style="justify-content:center;margin:-6px 0 12px"><button class="btn ghost small" id="dtoday">Zurück zu heute</button></div>`;
    const order = ['Junioren A', 'Junioren B'].concat(Object.keys(groups).filter((k) => !['Junioren A', 'Junioren B'].includes(k)));
    order.forEach((planName) => {
      const ath = groups[planName];
      if (!ath) return;
      const plan = C.plans[planName] || { units: [] };
      const units = plan.units.filter((u) => u.date === S.date);
      const real = units.filter((u) => u.type !== 'rest');
      const total = real.reduce((s, u) => s + (u.minutes || 0), 0);
      html += `<div class="card"><div class="row between"><h2>${esc(planName)}</h2><span class="faint">${total ? fmtMin(total) : 'frei'}</span></div>`;
      if (!units.length) html += '<div class="faint mt">Nichts geplant.</div>';
      units.forEach((u) => {
        const key = 'c' + u.key;
        html += `<div class="compact" style="padding:8px 0;margin:0;border-bottom:1px solid var(--line)" data-cexp="${esc(key)}"><span class="dot ${u.type === 'rest' ? 'rest' : ''}"></span><div class="t"><b>${esc(u.title)}</b><span class="faint">${esc([u.time, u.zone].filter(Boolean).join(' · '))}</span></div><span class="mins">${u.minutes ? u.minutes + '<small> min</small>' : ''}</span></div>`;
        if (S.expanded[key]) {
          const ctx = { plan, kraft: ath[0].kraft ? C.kraft[ath[0].kraft] : null, logs: [], settings: C.settings, isCoach: true, groupView: true };
          html += `<div style="margin-top:8px">${unitCard(ctx, u, { noLog: true }).replace('class="card"', 'class="card" style="box-shadow:none;background:var(--surface-2)"')}</div>`;
        }
      });
      html += '<div class="chips">' + ath.map((a) => {
        const done = real.filter((u) => C.logs.some((l) => l.athlete === a.name && l.unitKey === u.key && !l.missed)).length;
        const sick = real.some((u) => C.logs.some((l) => l.athlete === a.name && l.unitKey === u.key && l.sick));
        const miss = real.some((u) => C.logs.some((l) => l.athlete === a.name && l.unitKey === u.key && l.missed));
        const extraMin = C.logs.filter((l) => l.athlete === a.name && l.date === S.date && !l.sick && !l.missed && !real.some((u) => u.key === l.unitKey)).reduce((x, l) => x + logMinutes(l), 0);
        const hasExtra = C.logs.some((l) => l.athlete === a.name && l.date === S.date && !l.sick && !l.missed && !real.some((u) => u.key === l.unitKey));
        const cls = !real.length ? (hasExtra ? 'good extra' : '') : sick ? 'warn' : miss ? 'bad' : done === real.length ? 'good' : done ? 'warn' : '';
        const xl = hasExtra ? (real.length ? ' +' : ' ★ Zusatz ') + (extraMin ? extraMin + '′' : '') : '';
        const label = (sick ? ' krank' : miss ? ' verhindert' : real.length ? ` ${done}/${real.length}` : '') + xl;
        return `<span class="chip ${cls}" data-ath="${esc(a.name)}">${esc(a.name)}${label}</span>`;
      }).join('') + '</div></div>';
    });
    html += pegelCardHTML();
    app.innerHTML = html;
    fillPegelCard();
    bindDayNav();
    $$('[data-cexp]', app).forEach((el) => el.onclick = () => { S.expanded[el.dataset.cexp] = !S.expanded[el.dataset.cexp]; render(); });
    $$('[data-ath]', app).forEach((el) => el.onclick = () => openAthlete(el.dataset.ath));
  }

  // ------------------------------------------------------------ Trainer: Wochenplan je Gruppe
  const CPLAN_GROUPS = [['Junioren B', 'B'], ['Junioren A', 'A'], ['Marie', 'Marie'], ['Alex', 'Alex']];
  function defaultCoachGroup() {
    const n = firstName(S.user.name || '').toLowerCase();
    if (n === 'hannes') return 'Junioren B';
    if (n === 'lisa' || n === 'lenni') return 'Junioren A';
    return 'Junioren B';
  }
  function renderCoachPlan(app) {
    const C = S.coach;
    const groups = CPLAN_GROUPS.filter(([p]) => C.plans[p]).concat(Object.keys(C.plans).filter((p) => !CPLAN_GROUPS.some(([g]) => g === p)).map((p) => [p, p]));
    if (!S.cplanGroup || !C.plans[S.cplanGroup]) S.cplanGroup = defaultCoachGroup();
    if (!C.plans[S.cplanGroup] && groups.length) S.cplanGroup = groups[0][0];
    const g = S.cplanGroup;
    const ath = C.athletes.filter((a) => a.plan === g);
    const kraftName = (ath.find((a) => a.kraft) || {}).kraft;
    app.innerHTML = `<div class="row" style="justify-content:center;margin:0 0 12px"><div class="seg">${groups.map(([p, l]) => `<button data-g="${esc(p)}" class="${p === g ? 'active' : ''}">${esc(l)}</button>`).join('')}</div></div>
      <div class="faint" style="text-align:center;margin:-4px 0 8px">${esc(g)}${ath.length ? ' · ' + ath.length + ' Sportler' : ''}</div><div id="cpbody"></div>`;
    $$('[data-g]', app).forEach((b) => b.onclick = () => { S.cplanGroup = b.dataset.g; render(); });
    const ctx = { athlete: { name: g, plan: g }, plan: C.plans[g] || { units: [], weeks: [] }, kraft: kraftName ? C.kraft[kraftName] : null, logs: [], settings: C.settings, isCoach: true, groupView: true };
    renderPlan(app, ctx, $('#cpbody'));
  }

  function openAthlete(name) { S.coachAthlete = name; S.view = 'athlete'; S.coachTab = 'stats'; S.planWeekStart = null; render(); window.scrollTo(0, 0); }

  // ------------------------------------------------------------ Trainer: Sportler-Übersicht
  function renderTeam(app) {
    const C = S.coach;
    const rows = C.athletes.map((a) => ({ a, st: computeStats(athleteCtx(a.name)) }));
    const sortKey = S.teamSort || 'group';
    rows.sort((x, y) => {
      if (sortKey === 'pct') return (x.st.pct || 0) - (y.st.pct || 0);
      if (sortKey === 'name') return x.a.name.localeCompare(y.a.name, 'de');
      return x.a.plan.localeCompare(y.a.plan, 'de') || x.a.name.localeCompare(y.a.name, 'de');
    });
    const sum = rows.reduce((s, r) => { s.p += r.st.plannedMin; s.d += r.st.doneMin; return s; }, { p: 0, d: 0 });
    app.innerHTML = `<div class="sectiontitle" style="margin-top:0"><h1>Sportler</h1>
      <div class="seg"><button data-s="group" class="${sortKey === 'group' ? 'active' : ''}">Gruppe</button><button data-s="name" class="${sortKey === 'name' ? 'active' : ''}">Name</button><button data-s="pct" class="${sortKey === 'pct' ? 'active' : ''}">Erreicht</button></div></div>
      <p class="faint" style="margin-top:-4px">Seit ${fmtShort(C.settings.startDate)} bis heute · Team: ${fmtMin(sum.d)} von ${fmtMin(sum.p)} (${pctTxt(sum.p ? sum.d / sum.p : null)})</p>
      <div class="card" style="padding:6px 10px"><div class="tablewrap"><table>
      <thead><tr><th>Sportler</th><th class="num">Erreicht</th><th class="num">Ist / Soll</th><th class="num">Woche</th><th class="num">Offen</th><th class="num">Ø RPE 7T</th><th class="num">Krank</th><th class="num">Verh.</th><th class="num">Screens</th><th>Letzter Eintrag</th></tr></thead>
      <tbody>${rows.map(({ a, st }) => `<tr class="click" data-ath="${esc(a.name)}"><td><b>${esc(a.name)}</b><div class="faint">${esc(a.plan)}</div></td>
        <td class="num">${pctChip(st.pct)}</td><td class="num">${fmtNum(st.doneMin)} / ${fmtNum(st.plannedMin)}</td>
        <td class="num">${fmtNum(st.thisWeekDone)} / ${fmtNum(st.thisWeekPlanned)}</td>
        <td class="num">${st.open.length ? `<span class="chip warn">${st.open.length}</span>` : '0'}</td>
        <td class="num">${st.rpe7 ? fmtNum(st.rpe7, 1) : '–'}</td>
        <td class="num">${st.sickDays ? `<span class="chip warn">${st.sickDays} T</span>` : '–'}</td>
        <td class="num">${st.missed ? `<span class="chip bad">${st.missed}</span>` : '–'}</td>
        <td class="num">${st.ausd ? st.shots + '/' + st.ausd : '–'}</td>
        <td>${st.lastLog ? fmtShort(st.lastLog) : '<span class="faint">–</span>'}</td></tr>`).join('')}</tbody></table></div></div>
      <button class="btn secondary block mt" id="reload">Plan & Daten neu laden</button>`;
    $$('.seg button', app).forEach((b) => b.onclick = () => { S.teamSort = b.dataset.s; render(); });
    $$('[data-ath]', app).forEach((el) => el.onclick = () => openAthlete(el.dataset.ath));
    $('#reload').onclick = async () => { $('#reload').disabled = true; await reloadData(); toast('Aktualisiert'); };
  }

  function renderCoachAthlete(app) {
    const ctx = athleteCtx(S.coachAthlete);
    if (!ctx) { S.view = 'team'; return render(); }
    const tab = S.coachTab;
    app.innerHTML = `<button class="btn ghost back" id="back">${ICON.left} Alle Sportler</button>
      <div class="sectiontitle" style="margin-top:0"><div><h1>${esc(ctx.athlete.name)}</h1><div class="faint">${esc(ctx.athlete.plan)}${ctx.athlete.kraft ? ' · ' + esc(ctx.athlete.kraft) : ''}</div></div>
      <div class="seg"><button data-t="stats" class="${tab === 'stats' ? 'active' : ''}">Auswertung</button><button data-t="logs" class="${tab === 'logs' ? 'active' : ''}">Protokoll</button><button data-t="plan" class="${tab === 'plan' ? 'active' : ''}">Plan</button><button data-t="zones" class="${tab === 'zones' ? 'active' : ''}">Zonen</button></div></div>
      <div id="cbody"></div>`;
    $('#back').onclick = () => { S.view = 'team'; render(); };
    $$('.seg button', app).forEach((b) => b.onclick = () => { S.coachTab = b.dataset.t; render(); });
    const body = $('#cbody');
    if (tab === 'stats') { body.innerHTML = statsHTML(ctx); bindUnitButtons(body, ctx); bindTips(body); }
    else if (tab === 'logs') { body.innerHTML = logsHTML(ctx); bindUnitButtons(body, ctx); }
    else if (tab === 'zones') renderZones(body, ctx);
    else renderPlan(app, ctx, body);
  }

  // ------------------------------------------------------------ Bestandteile aus dem Ablauf erkennen
  const SPORTS = ['Rudern', 'Ruderbecken', 'Ergo', 'Rad', 'Spinning', 'Inliner', 'Laufen', 'Wandern', 'Ski (Abfahrt)', 'Ski (Langlauf)', 'Schwimmen', 'Hallensport', 'Rumpfkraft', 'Athletik', 'Athletiklehrgang', 'Mobilisation', 'Yoga', 'Dehnen', 'Sonstiges'];
  // alte Sammel-Sportarten (aus dem Plan-Parser) auf die neuen Einzel-Sportarten abbilden
  const LEGACY_SPORT = { 'Rad/Spinning': 'Rad', 'Rumpf/Athletik': 'Athletik', 'Mobilität/Yoga': 'Yoga' };
  const SPORT_KEYS = [
    ['Ruderbecken', /ruderbecken/i],
    ['Mobilisation', /mobilisation|mobi\b|mobi-|mobilisier/i],
    ['Dehnen', /dehnen|stretch|faszienrolle/i],
    ['Athletiklehrgang', /athletiklehrgang|athletik-lehrgang|lehrgang/i],
    ['Rumpfkraft', /rumpf|core|stabi|plank/i],
    ['Athletik', /athletik/i],
    ['Ergo', /ergo/i],
    ['Spinning', /spinning/i],
    ['Rad', /bike|\brad\b|rad\/|einrollen|radfahren/i],
    ['Inliner', /inliner|inline|skaten|skating/i],
    ['Wandern', /wander|hike|hiking|bergtour/i],
    ['Ski (Langlauf)', /langlauf|nordic ?ski|skating-ski|skitour/i],
    ['Ski (Abfahrt)', /ski ?\(abfahrt\)|skifahren|ski alpin|alpinski|alpine ?ski|abfahrtsski|\bski\b/i],
    ['Laufen', /lauf|traben|jogg/i],
    ['Schwimmen', /schwimm/i],
    ['Hallensport', /halle|hallensport|spiele/i],
    ['Yoga', /yoga/i],
    ['Mobilisation', /mobilität/i],
    ['Rudern', /rudern|einrudern|ausrudern|boot|kleinboot/i]
  ];
  function sportOf(text, fallback) {
    let best = null, pos = Infinity;
    SPORT_KEYS.forEach(([s, re]) => { const m = re.exec(text); if (m && m.index < pos) { pos = m.index; best = s; } });
    // "einrudern/ausrudern" in einer Ergo-Einheit = Ergo
    if (best === 'Rudern' && fallback === 'Ergo' && !/boot|wasser/i.test(text)) best = 'Ergo';
    return best || fallback || 'Sonstiges';
  }
  function sportOrNull(text) {
    let best = null, pos = Infinity;
    SPORT_KEYS.forEach(([s, re]) => { const m = re.exec(text); if (m && m.index < pos) { pos = m.index; best = s; } });
    return best;
  }
  function partsFromUnit(unit, ersatz) {
    const sec = ersatz ? unit.ersatzSections : unit.sections;
    let base = unit.sport;
    if (!base || base === 'Sonstiges') base = sportOrNull(ersatz ? unit.ersatz : unit.text + ' ' + unit.title) || base;
    if (ersatz) base = 'Ergo';
    let parts = partsFromSections(sec, base);
    if (!parts.length && unit.minutes) parts = [{ sport: ersatz ? 'Ergo' : (unit.sport || 'Sonstiges'), minutes: unit.minutes, km: '', hr: '' }];
    return parts;
  }
  function partsFromSections(sec, unitSport) {
    if (!sec) return [];
    const fb = unitSport && unitSport !== 'Kraft' ? (LEGACY_SPORT[unitSport] || unitSport) : 'Sonstiges';
    // neues Format: jede Zeile beginnt mit Minuten und Sportart ("90' Rudern Z2, darin ...")
    if (!sec.warmup && !sec.main && !sec.cooldown && sec.other && /^\d+\s*['’]/m.test(sec.other)) {
      const out = [];
      sec.other.split('\n').forEach((line) => {
        const m = line.trim().match(/^(\d+)\s*['’]\s*(.*)$/);
        if (!m) return;
        const sp = sportOrNull(m[2].slice(0, 40)) || fb;
        const ex = out.find((o) => o.sport === sp);
        if (ex) ex.minutes += Number(m[1]); else out.push({ sport: sp, minutes: Number(m[1]), km: '', hr: '' });
      });
      return out;
    }
    const raw = [];
    ['warmup', 'main', 'cooldown', 'other'].forEach((k) => {
      const t = sec[k];
      if (!t) return;
      const hm = t.match(/^(?:warm[\s-]?up|hauptteil|cool[\s-]?down)\s*\((\d+)\s*['’]?\s*\)\s*:?\s*/i);
      const total = hm ? Number(hm[1]) : null;
      let body = hm ? t.slice(hm[0].length) : t;
      const secSport = sportOrNull(body.slice(0, 30)) || sportOf(body, fb);
      const restSport = sportOrNull(body.slice(0, 30)) || fb;
      // Intervall-Details entfernen: "darin 3×10' Z3 ... dazwischen", "3×15'", "dazwischen 3' locker", Klammern
      let clean = body
        .replace(/\([^)]*\)/g, ' ')
        .replace(/,?\s*darin\b[^+]*?(?=\s\+\s|$)/gi, ' ')
        .replace(/\bmit\s+(?:je\s+)?\d+\s*(?:['’]|min\b)[^,+]*?dazwischen/gi, ' ')
        .replace(/\bdazwischen\s+\d+\s*(?:['’]|min\b)[^,.+]*/gi, ' ')
        .replace(/\d+\s*[×x]\s*\d+(?:[.,]\d+)?\s*(?:['’]|min\b|s\b|m\b|km\b)?/g, ' ');
      const segs = [];
      const re = /(\d+)\s*(?:['’]|min\b)\s*([^,;+\n]*)/g;
      let m;
      while ((m = re.exec(clean)) !== null) {
        const before = clean.slice(Math.max(0, m.index - 16), m.index);
        let sp = sportOrNull(m[2]) || sportOrNull(before) || secSport;
        if (sp === 'Rudern' && fb === 'Ergo' && !/boot|wasser/i.test(m[2])) sp = 'Ergo';
        segs.push({ min: Number(m[1]), sport: sp });
      }
      const sum = segs.reduce((s, x) => s + x.min, 0);
      if (segs.length && (total == null || sum === total)) segs.forEach((x) => raw.push(x));
      else if (segs.length && total && sum < total) { raw.push({ min: total - sum, sport: restSport }); segs.forEach((x) => raw.push(x)); }
      else if (total) raw.push({ min: total, sport: secSport });
    });
    // gleiche Sportarten zusammenfassen (Reihenfolge des ersten Auftretens)
    const out = [];
    const water = /boot|wasser|kleinboot/i.test(Object.values(sec).join(' '));
    raw.forEach((x) => {
      if (x.sport === 'Rudern' && fb === 'Ergo' && !water) x.sport = 'Ergo';
      const ex = out.find((o) => o.sport === x.sport);
      if (ex) ex.minutes += x.min; else out.push({ sport: x.sport, minutes: x.min, km: '', hr: '' });
    });
    return out;
  }

  // ------------------------------------------------------------ Protokoll-Formular

  function lastWeight(ctx, name, beforeDate) {
    const logs = ctx.logs.filter((l) => l.date <= beforeDate && (l.weights || []).some((w) => w.name === name && w.kg != null))
      .sort((a, b) => b.date.localeCompare(a.date));
    if (!logs.length) return null;
    const w = logs[0].weights.find((x) => x.name === name && x.kg != null);
    return { kg: w.kg, date: logs[0].date };
  }

  function openLogForm(ctx, unit, log, date, opts) {
    opts = opts || {};
    const isExtra = !unit;
    const d = log ? log.date : unit ? (unit.date > todayISO() ? todayISO() : unit.date) : date;
    const type = log ? log.type : unit ? unit.type : 'ausdauer';
    const st = {
      stLinks: log ? (log.stravaLinks && log.stravaLinks.length ? log.stravaLinks.slice() : (log.strava ? [log.strava] : [])) : [],
      type: type === 'rest' ? 'ausdauer' : type,
      ersatz: log ? log.ersatz : false,
      sick: log ? !!log.sick : false,
      missed: log ? !!log.missed : false,
      alt: log ? !!log.alt : !!opts.alt,
      rpe: log ? log.rpe : null,
      files: [],
      hints: null,
      parts: null,
      extraEx: []
    };
    const emptyPart = () => ({ sport: '', minutes: '', km: '', hr: '' });
    const clonePart = (p) => ({ sport: p.sport || '', minutes: p.minutes == null ? '' : p.minutes, km: p.km == null ? '' : p.km, hr: p.hr == null ? '' : p.hr, c2: p.c2 || null, st: p.st || null });
    // Strava bei allen Bestandteilen außer Ergo (dort Concept2) und Kraft (beides wird separat ausgewertet)
    const ST_NO_SPORTS = ['Ergo', 'Kraft'];
    const stOK = ctx.isCoach ? !!(ctx.athlete && ctx.athlete.strava) : !!(S.user && S.user.strava);
    if (log && log.parts && log.parts.length) st.parts = log.parts.map(clonePart);
    else if (log && log.type !== 'kraft') st.parts = [clonePart({ sport: log.sport, minutes: log.minutes, km: log.km, hr: log.hr })];
    else if (unit && unit.type !== 'kraft' && !st.alt) st.parts = partsFromUnit(unit, false).map(clonePart);
    else st.parts = [];
    if (st.alt && log && !st.parts.length && log.type === 'kraft') st.parts = [clonePart({ sport: 'Kraft', minutes: log.minutes, km: '', hr: '' })];
    if (st.alt && !log) st.type = 'ausdauer';
    // Zusatzeinheit: keine Art-Abfrage – Kraft ist ein Bestandteil wie jede andere Sportart
    if (isExtra) { if (log && log.type === 'kraft' && !st.parts.length) st.parts = [clonePart({ sport: 'Kraft', minutes: log.minutes, km: '', hr: '' })]; st.type = 'ausdauer'; }
    if ((st.type !== 'kraft' || st.alt) && !st.parts.length) st.parts = [emptyPart()];
    const prevHints = log && log.hints ? log.hints : [];
    const hintList = () => {
      if (st.alt) return [];
      const src = unit ? (st.ersatz && unit.hintsErsatz && unit.hintsErsatz.length ? unit.hintsErsatz : unit.hints) : [];
      const extraPrev = prevHints.filter((h) => !src.includes(h.text)).map((h) => h.text);
      return src.concat(log && !st.ersatzChanged ? extraPrev : []);
    };
    const exList = () => {
      const ex = unit && !st.alt ? kraftExercises(ctx, unit) : { list: [] };
      let names = ex.list.filter((e) => e.weighted !== false && !/^ergo/i.test(e.block || '')).map((e) => ({ name: e.name, info: [e.sets && e.reps ? e.sets + '×' + e.reps : e.reps, e.material].filter(Boolean).join(' · ') }));
      if (log && log.weights) log.weights.forEach((w) => { if (!names.some((n) => n.name === w.name)) names.push({ name: w.name, info: '' }); });
      st.extraEx.forEach((n) => { if (!names.some((x) => x.name === n)) names.push({ name: n, info: '' }); });
      return names;
    };

    const root = $('#modal-root');
    const title = unit ? unit.title : (log ? log.title : 'Zusatzeinheit');
    root.innerHTML = `<div class="modal-back"><div class="modal" role="dialog" aria-modal="true" aria-label="Einheit protokollieren">
      <div class="modal-head"><div><h2>${esc(title)}</h2><div class="faint">${unit ? 'Plan: ' + fmtLong(unit.date) : fmtLong(d)}${unit && unit.minutes ? ' · ' + unit.minutes + ' min' : ''}${ctx.isCoach ? ' · für ' + esc(ctx.athlete.name) : ''}</div></div>
      <button class="iconbtn" id="mclose" aria-label="Schließen">✕</button></div>
      <p class="faint" style="margin:4px 0 0">Alle Felder sind optional.</p>
      <div id="mbody"></div>
      <div class="err" id="merr"></div>
      <div class="sticky-actions">${log ? '<button class="btn danger" id="mdel">Löschen</button>' : ''}<button class="btn secondary" id="mcancel">Abbrechen</button><button class="btn grow" id="msave">Speichern</button></div>
    </div></div>`;

    const body = $('#mbody');
    function draw() {
      const isKraft = st.type === 'kraft' && !st.alt;
      // Kraft-Bestandteil (auch in Ausdauer-Einheiten möglich) → Übungen/Gewichte eintragen
      const altKraft = !isKraft && st.parts.some((p) => p.sport === 'Kraft');
      let h = '';
      if (isExtra) {
        h += `<div class="formsec"><h3>Einheit</h3>
          <label class="f">Bezeichnung</label><input class="in" id="ftitle" value="${esc(log ? log.title : '')}" placeholder="z. B. Lauf, Schwimmen, Kraft">
          <label class="f">Datum</label><input class="in" type="date" id="fdate" value="${esc(d)}" max="${todayISO()}" ${ctx.isCoach ? '' : `min="${minLogDate()}"`}></div>`;
      }
      if (!isExtra) {
        const moved = unit && snapDate() !== unit.date;
        h += `<div class="formsec"><h3>Wann trainiert?</h3><label class="f">Durchgeführt am</label><input class="in" type="date" id="fdate" value="${esc(d)}" max="${todayISO()}" ${ctx.isCoach ? '' : `min="${minLogDate()}"`}>
          ${ctx.isCoach ? '' : `<div class="faint" style="margin-top:6px">Nachtragen ist bis ${fmtShort(minLogDate())} möglich (${BACKDAYS} Tage rückwirkend).</div>`}
          <div class="faint" style="margin-top:6px">Geplant für ${unit ? fmtLong(unit.date) : '–'}${moved ? ' – verschoben' : ''}</div></div>`;
      }
      if (unit) {
        h += `<label class="check mt sickbox"><input type="checkbox" id="fsick" ${st.sick ? 'checked' : ''}><span><b>Krank</b> – konnte wegen Krankheit nicht trainieren. Zählt als protokolliert, mit 0 Minuten.</span></label>`;
        h += `<label class="check missbox"><input type="checkbox" id="fmissed" ${st.missed ? 'checked' : ''}><span><b>Verhindert</b> – kann die Einheit nicht machen und auch nicht nachholen. Zählt als nicht protokolliert.</span></label>`;
      }
      if (st.sick || st.missed) {
        h += st.sick
          ? `<div class="formsec"><h3>Krankheitsverlauf</h3><div class="faint" style="margin:2px 0 8px">Optional – hilft beim Wiedereinstieg.</div><textarea class="in" id="fcomment" placeholder="Wie geht's dir? Symptome, Fieber, Arztbesuch …">${esc(log ? log.comment : '')}</textarea></div>`
          : `<div class="formsec"><h3>Grund</h3><div class="faint" style="margin:2px 0 8px">Optional – z. B. Schule, Familie, Wettkampf.</div><textarea class="in" id="fcomment" placeholder="Warum konntest du nicht?">${esc(log ? log.comment : '')}</textarea></div>`;
        body.innerHTML = h;
        const fdt2 = $('#fdate');
        if (fdt2 && !isExtra) fdt2.onchange = () => { snapshot(); draw(); };
        $('#fsick').onchange = () => { snapshot(); st.sick = $('#fsick').checked; if (st.sick) st.missed = false; draw(); };
        $('#fmissed').onchange = () => { snapshot(); st.missed = $('#fmissed').checked; if (st.missed) st.sick = false; draw(); };
        restore();
        return;
      }
      if (unit) {
        h += `<label class="check altbox"><input type="checkbox" id="falt" ${st.alt ? 'checked' : ''}><span><b>Alternatives Programm</b> – statt der geplanten Einheit etwas anderes gemacht (z. B. Laufen statt Rudern).</span></label>`;
      }
      if (unit && unit.ersatz && !st.alt) {
        h += `<label class="check mt"><input type="checkbox" id="fersatz" ${st.ersatz ? 'checked' : ''}><span>Ersatz-Programm gemacht (Wasser ist ausgefallen)</span></label>`;
      }
      const hl = hintList();
      if (hl.length) {
        h += `<div class="formsec"><h3>Vorgaben umgesetzt?</h3>${hl.map((t, i) => {
          const prev = prevHints.find((p) => p.text === t);
          return `<label class="check"><input type="checkbox" data-hint="${i}" ${prev && prev.done ? 'checked' : ''}><span>${esc(t)}</span></label>`;
        }).join('')}</div>`;
      }
      h += `<div class="formsec"><h3>${st.alt ? 'Was hast du stattdessen gemacht?' : isExtra ? 'Was hast du gemacht?' : isKraft ? 'Kraft' : 'Ausdauer'}</h3>`;
      const minVal = log ? (log.minutes != null ? log.minutes : '') : (unit && unit.minutes ? unit.minutes : '');
      const weightBlock = () => {
        const ex = exList();
        let w = `<label class="f">Gewichte (kg)</label><div id="wlist">`;
        ex.forEach((e, i) => {
          const prev = log && log.weights ? log.weights.find((w) => w.name === e.name) : null;
          const lw = lastWeight(ctx, e.name, log ? addDays(d, -1) : d);
          w += `<div class="wrow"><div class="nm">${esc(e.name)}<small>${esc(e.info)}${lw ? (e.info ? ' · ' : '') + 'zuletzt ' + fmtNum(lw.kg, 1) + ' kg' : ''}</small></div>
            <input class="in" data-w="${i}" data-wname="${esc(e.name)}" inputmode="decimal" placeholder="kg" value="${esc(prev && prev.kg != null ? prev.kg : '')}"></div>`;
        });
        w += `</div><button class="btn ghost small" id="addex">+ Übung hinzufügen</button>
          <div class="grid2"><div><label class="f">Ergo-Belastung</label><input class="in" id="fergo" placeholder="z. B. 3× 250 m" value="${esc(log ? log.ergo : '')}"></div>
          <div><label class="f">Split</label><input class="in" id="fsplit" placeholder="z. B. 1:45" value="${esc(log ? log.split : '')}"></div></div>`;
        return w;
      };
      if (!isKraft) {
        h += `<div class="faint" style="margin:2px 0 8px">${st.alt || isExtra ? 'Sportart wählen – mehrere Bestandteile möglich. Bei „Kraft“ kannst du unten Übungen und Gewichte eintragen.' : 'Bestandteile der Einheit – aus dem Plan vorausgefüllt. Anpassen, löschen oder ergänzen.'}</div>
          <div id="plist"></div>
          <button type="button" class="btn ghost small" id="addpart">+ Bestandteil hinzufügen</button>
          <div class="ptotal" id="ptotal"></div>`;
        if (altKraft) h += `<div class="altkraft" style="margin-top:12px"><h3 style="margin:0 0 4px">Kraft</h3>${weightBlock()}</div>`;
      } else {
        h += `<label class="f">Minuten</label><input class="in" id="fmin" inputmode="numeric" value="${esc(minVal)}">`;
        h += weightBlock();
      }
      h += `</div>`;
      h += `<div class="formsec"><h3>Belastungsempfinden (RPE)</h3><div class="faint" style="margin-bottom:8px">1 = sehr leicht · 10 = maximal</div>
        <div class="rpe">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => `<button type="button" data-rpe="${n}" class="${st.rpe === n ? 'on' : ''}">${n}</button>`).join('')}</div></div>`;
      const existingFiles = log ? (log.fileCount || (log.files || []).length || (log.screenshot ? 1 : 0)) : 0;
      h += `<div class="formsec"><h3>Screenshots / Fotos</h3>
        <div class="faint" style="margin:2px 0 8px">Beliebig viele – z. B. eins pro Bestandteil (Ergo, Rad, Lauf …). ${!isKraft ? 'Über das Kamera-Symbol am Bestandteil wird das Foto direkt zugeordnet.' : ''}</div>
        ${existingFiles ? `<div class="chip good" style="margin:0 0 8px">${existingFiles} bereits hochgeladen</div>` : ''}
        <label class="upload">${ICON.camera}<span>Foto hinzufügen</span><input type="file" id="ffile" accept="image/*" multiple></label>
        <div class="files" id="fprev"></div></div>`;
      h += `<div class="formsec"><h3>Kommentar</h3><textarea class="in" id="fcomment" placeholder="Wie lief's? Technik, Wetter, Gefühl …">${esc(log ? log.comment : '')}</textarea></div>`;
      if (!isKraft && !(st.parts.length && st.parts.every((p) => p.sport === 'Kraft'))) h += `<div class="formsec"><h3>Strava-Link</h3><div class="faint" style="margin:2px 0 8px">Optional – in Strava bei der Aktivität „Teilen“ → „Link kopieren“ und hier einfügen. Ist ein Feld befüllt, erscheint ein weiteres.</div><div id="fstlinks"></div></div>`;
      body.innerHTML = h;

      // Events
      const fdt = $('#fdate');
      if (fdt && !isExtra) fdt.onchange = () => { snapshot(); draw(); };
      const fs = $('#fsick');
      if (fs) fs.onchange = () => { snapshot(); st.sick = fs.checked; if (st.sick) st.missed = false; draw(); };
      const fm = $('#fmissed');
      if (fm) fm.onchange = () => { snapshot(); st.missed = fm.checked; if (st.missed) st.sick = false; draw(); };
      const fa = $('#falt');
      if (fa) fa.onchange = () => {
        snapshot(); st.alt = fa.checked;
        if (st.alt) { st.ersatz = false; st.type = 'ausdauer'; st.parts = [emptyPart()]; }
        else { st.type = unit.type === 'rest' ? 'ausdauer' : unit.type; st.parts = unit.type !== 'kraft' ? partsFromUnit(unit, false).map(clonePart) : []; }
        draw();
      };
      const fe = $('#fersatz');
      if (fe) fe.onchange = () => { snapshot(); st.ersatz = fe.checked; st.ersatzChanged = true; if (unit && st.type !== 'kraft') st.parts = partsFromUnit(unit, st.ersatz).map(clonePart); draw(); };
      const ft = $('#ftype');
      if (ft) ft.onchange = () => { snapshot(); st.type = ft.value; if (st.type !== 'kraft' && !st.parts.length) st.parts = [emptyPart()]; draw(); };
      $$('[data-rpe]', body).forEach((b) => b.onclick = () => { st.rpe = st.rpe === Number(b.dataset.rpe) ? null : Number(b.dataset.rpe); $$('[data-rpe]', body).forEach((x) => x.classList.toggle('on', Number(x.dataset.rpe) === st.rpe)); });
      $('#ffile').onchange = (e) => addFiles(e.target, '');
      renderFiles();
      if (!isKraft) {
        renderParts();
        $('#addpart').onclick = () => { st.parts.push(emptyPart()); renderParts(); const sels = $$('[data-pf="sport"]', body); if (sels.length) sels[sels.length - 1].focus(); };
      }
      const ax = $('#addex');
      if (ax) ax.onclick = () => {
        const name = prompt('Name der Übung');
        if (!name) return;
        const wl = $('#wlist');
        const i = $$('[data-w]', wl).length;
        st.extraEx.push(name);
        wl.insertAdjacentHTML('beforeend', `<div class="wrow"><div class="nm">${esc(name)}</div><input class="in" data-w="${i}" data-wname="${esc(name)}" inputmode="decimal" placeholder="kg"></div>`);
      };
      renderLinks();
      restore();
    }
    // Strava-Links: ein Feld pro Link, sobald eines befüllt ist, erscheint ein weiteres
    function renderLinks() {
      const el = $('#fstlinks');
      if (!el) return;
      const arr = st.stLinks.map((l) => String(l)).filter((l) => l.trim());
      arr.push('');
      st.stLinks = arr;
      const field = (l, i) => `<input class="in stlink${i ? ' mt' : ''}" data-sl="${i}" type="url" inputmode="url" autocomplete="off" aria-label="Strava-Link ${i + 1}" placeholder="${i ? 'Weiterer Strava-Link (optional)' : 'https://www.strava.com/activities/…'}" value="${esc(l)}">`;
      el.innerHTML = arr.map(field).join('');
      const onIn = (ev) => {
        const inp = ev.target, i = Number(inp.dataset.sl);
        st.stLinks[i] = inp.value;
        if (i === st.stLinks.length - 1 && inp.value.trim()) {
          st.stLinks.push('');
          el.insertAdjacentHTML('beforeend', field('', i + 1));
          $(`[data-sl="${i + 1}"]`, el).oninput = onIn;
        }
      };
      $$('[data-sl]', el).forEach((inp) => inp.oninput = onIn);
    }
    async function addFiles(input, part) {
      const files = Array.from(input.files || []);
      input.value = '';
      for (const f of files) {
        try { const img = await compressImage(f); img.part = part || ''; st.files.push(img); } catch (err) { toast('Bild konnte nicht gelesen werden'); }
      }
      renderFiles();
      if (files.length) toast(files.length === 1 ? 'Foto hinzugefügt' : files.length + ' Fotos hinzugefügt');
    }
    function renderFiles() {
      const el = $('#fprev');
      if (!el) return;
      el.innerHTML = st.files.map((f, i) => `<div class="thumb"><img src="${f.data}" alt="">${f.part ? `<span class="tlbl">${esc(f.part)}</span>` : ''}<button type="button" data-fdel="${i}" aria-label="Foto entfernen">✕</button></div>`).join('')
        + (st.files.length ? `<div class="faint" style="align-self:center">${st.files.length} neu</div>` : '');
      $$('[data-fdel]', el).forEach((b) => b.onclick = () => { st.files.splice(Number(b.dataset.fdel), 1); renderFiles(); renderParts(); });
    }
    function partsTotal() {
      let min = 0, km = 0, hasMin = false, hasKm = false, hrW = 0, hrSum = 0;
      st.parts.forEach((p) => {
        const m = parseFloat(String(p.minutes).replace(',', '.')), k = parseFloat(String(p.km).replace(',', '.')), hr = parseFloat(p.hr);
        if (!isNaN(m)) { min += m; hasMin = true; }
        if (!isNaN(k)) { km += k; hasKm = true; }
        if (!isNaN(hr)) { const w = isNaN(m) || !m ? 1 : m; hrW += w; hrSum += hr * w; }
      });
      return { minutes: hasMin ? Math.round(min) : '', km: hasKm ? Math.round(km * 100) / 100 : '', hr: hrW ? Math.round(hrSum / hrW) : '' };
    }
    function updateTotal() {
      const t = partsTotal(), el = $('#ptotal');
      if (!el) return;
      const plan = unit && unit.minutes ? ' · geplant ' + unit.minutes + ' min' : '';
      el.innerHTML = `Gesamt: <b>${t.minutes !== '' ? t.minutes + ' min' : '–'}</b>${t.km !== '' ? ' · ' + fmtNum(t.km, 2) + ' km' : ''}${t.hr !== '' ? ' · HF Ø ' + t.hr : ''}<span class="faint">${plan}</span>`;
    }
    function renderParts() {
      const list = $('#plist');
      if (!list) return;
      list.innerHTML = st.parts.map((p, i) => {
        const base = SPORTS.slice(0, SPORTS.indexOf('Rumpfkraft')).concat(['Kraft'], SPORTS.slice(SPORTS.indexOf('Rumpfkraft')));
        const opts = base.concat(p.sport && !base.includes(p.sport) ? [p.sport] : []);
        return `<div class="part" data-p="${i}">
          <div class="part-top"><select class="in" data-pf="sport" aria-label="Sportart"><option value="">Sportart wählen …</option>${opts.map((x) => `<option ${x === p.sport ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>
          ${/ergo/i.test(p.sport) ? `<button type="button" class="btn small secondary c2btn" data-pc2="${i}" title="Daten aus dem Concept2-Logbook laden">Concept2</button>` : ''}
          ${stOK && p.sport && !ST_NO_SPORTS.includes(p.sport) ? `<button type="button" class="btn small secondary stpbtn" data-pst="${i}" title="Aktivität aus Strava übernehmen">Strava</button>` : ''}
          <label class="iconbtn pcam" aria-label="Foto zu diesem Bestandteil">${ICON.camera}<input type="file" accept="image/*" multiple data-pcam="${i}"></label>
          <button type="button" class="iconbtn" data-pdel="${i}" aria-label="Bestandteil entfernen">✕</button></div>
          ${(() => { const n = st.files.filter((f) => f.part && f.part === (p.sport || 'Bestandteil ' + (i + 1))).length; return n ? `<div class="pphoto">✓ ${n} Foto${n > 1 ? 's' : ''} zugeordnet</div>` : ''; })()}
          <div class="grid3"><label><span class="pl">Minuten</span><input class="in" data-pf="minutes" inputmode="numeric" value="${esc(p.minutes)}"></label>
          <label><span class="pl">km</span><input class="in" data-pf="km" inputmode="decimal" value="${esc(p.km)}"></label>
          <label><span class="pl">Puls Ø</span><input class="in" data-pf="hr" inputmode="numeric" value="${esc(p.hr)}"></label></div>
          <div class="c2pick" data-pick="${i}"></div>
          ${p.st ? `<div class="c2head mt"><span class="chip strava">Strava ✓</span> <span class="faint">${esc(p.st.name || '')}</span>${p.st.hc || p.st.vc ? ' <span class="chip good">Verlauf ✓</span>' : ' <span class="faint">Verlauf lädt …</span>'} <button type="button" class="btn small ghost" data-pstx="${i}">entfernen</button></div>` : ''}
          ${p.c2 ? `<div class="c2box"><div class="c2head"><span class="chip c2">Concept2 ✓</span> <span class="faint">${esc(c2Summary(p.c2))}</span> <button type="button" class="btn small ghost" data-pc2x="${i}">entfernen</button></div>${c2Chart(p.c2, Math.min(chartW() - 40, 330))}</div>` : ''}</div>`;
      }).join('') || '<div class="faint">Noch kein Bestandteil.</div>';
      $$('.part', list).forEach((row) => {
        const i = Number(row.dataset.p);
        $$('[data-pf]', row).forEach((el) => {
          const f = el.dataset.pf;
          const upd = () => {
            const wasK = st.parts.some((q) => q.sport === 'Kraft');
            st.parts[i][f] = el.value; updateTotal();
            if (f === 'sport' && el.tagName === 'SELECT') { if (wasK !== st.parts.some((q) => q.sport === 'Kraft')) { snapshot(); draw(); } else renderParts(); }
          };
          el.addEventListener('input', upd); el.addEventListener('change', upd);
        });
      });
      $$('[data-pdel]', list).forEach((b) => b.onclick = () => { const wasK = st.parts.some((q) => q.sport === 'Kraft'); st.parts.splice(Number(b.dataset.pdel), 1); if (wasK !== st.parts.some((q) => q.sport === 'Kraft')) { snapshot(); draw(); } else renderParts(); });
      $$('[data-pc2x]', list).forEach((b) => b.onclick = () => { st.parts[Number(b.dataset.pc2x)].c2 = null; renderParts(); });
      // Strava pro Bestandteil (nur freigeschaltete Sportler): Aktivitäten der letzten BACKDAYS Tage
      const stUrl = (id) => 'https://www.strava.com/activities/' + id;
      $$('[data-pstx]', list).forEach((b) => b.onclick = () => {
        const p = st.parts[Number(b.dataset.pstx)];
        if (p.st) st.stLinks = st.stLinks.filter((l) => String(l).indexOf('/activities/' + p.st.id) < 0);
        p.st = null; renderParts(); renderLinks();
      });
      $$('[data-pst]', list).forEach((b) => b.onclick = async () => {
        const i = Number(b.dataset.pst);
        const box = $(`[data-pick="${i}"]`, list);
        if (box.innerHTML) { box.innerHTML = ''; return; }
        if (!st.stActs) {
          b.disabled = true; b.textContent = 'Lädt …';
          try { st.stActs = (await api('stActivities', { athlete: ctx.isCoach ? ctx.athlete.name : undefined })).activities || []; }
          catch (e) { toast(e.message); b.disabled = false; b.textContent = 'Strava'; return; }
          b.disabled = false; b.textContent = 'Strava';
        }
        const acts = st.stActs;
        if (!acts.length) { box.innerHTML = `<div class="faint mt">Keine Strava-Aktivität in den letzten ${BACKDAYS} Tagen – ${ctx.isCoach ? 'Konto verbunden?' : 'ist dein Konto unter „Heute“ verbunden?'}</div>`; return; }
        const usedBy = (a) => st.parts.findIndex((q, k) => k !== i && q.st && String(q.st.id) === String(a.id));
        const meta = (a) => `${fmtShort(a.start.slice(0, 10))} · ${a.start.slice(11, 16)} Uhr · ${Math.round(a.elapsed / 60)} min${a.dist ? ' · ' + fmtNum(a.dist / 1000, 2) + ' km' : ''}${a.hr ? ' · HF ' + a.hr : ''}`;
        box.innerHTML = `<div class="faint mt">Welche Aktivität gehört zu diesem Bestandteil?</div>` + acts.map((a, k) => { const u = usedBy(a); return pickCard(`data-sta="${k}"`, a.name || 'Aktivität', meta(a) + (u >= 0 ? ' · bereits bei Bestandteil ' + (u + 1) : ''), u >= 0); }).join('');
        $$('[data-sta]', box).forEach((x) => x.onclick = () => {
          const a = acts[Number(x.dataset.sta)];
          const p = st.parts[i];
          if (p.st) st.stLinks = st.stLinks.filter((l) => String(l).indexOf('/activities/' + p.st.id) < 0);
          if (!p.sport || p.sport === 'Sonstiges') p.sport = ST_SPORT(a);
          p.minutes = String(Math.round(a.elapsed / 60));
          p.km = a.dist ? String(Math.round(a.dist / 10) / 100).replace('.', ',') : p.km;
          if (a.hr) p.hr = String(a.hr);
          p.st = { id: a.id, name: a.name };
          if (!st.stLinks.some((l) => String(l).indexOf('/activities/' + a.id) >= 0)) st.stLinks = st.stLinks.map((l) => String(l).trim()).filter(Boolean).concat([stUrl(a.id)]);
          renderParts(); renderLinks();
          toast('Strava übernommen: ' + a.name);
          api('stStreams', { id: a.id, athlete: ctx.isCoach ? ctx.athlete.name : undefined })
            .then((r) => { if (p.st && String(p.st.id) === String(a.id)) { p.st = Object.assign({ id: a.id, name: a.name }, r.stream || {}); renderParts(); } })
            .catch((e) => { if (p.st && String(p.st.id) === String(a.id)) { p.st.hc = []; p.st.vc = []; renderParts(); } toast('Strava-Verlauf nicht geladen: ' + e.message); });
        });
      });
      $$('[data-pc2]', list).forEach((b) => b.onclick = async () => {
        const i = Number(b.dataset.pc2);
        if (!ctx.isCoach) { const c = await c2Status(); if (!c.connected) { toast('Bitte zuerst unter „Heute“ Concept2 verbinden'); return; } }
        b.disabled = true; b.textContent = 'Lädt …';
        try {
          const r = await api('c2Results', { date: snapDate(), athlete: ctx.isCoach ? ctx.athlete.name : undefined });
          const ws = (r.workouts || []).filter((w) => w.type !== 'bike' || /rad|spin/i.test(st.parts[i].sport));
          const fill = (p, w) => { p.minutes = String(Math.round((w.time + (w.rest || 0)) / 60)); p.km = w.dist ? String(Math.round(w.dist) / 1000).replace('.', ',') : p.km; if (w.hr) p.hr = String(w.hr); p.c2 = w; };
          const apply = (w) => { fill(st.parts[i], w); renderParts(); toast('Concept2-Daten übernommen'); };
          // Workouts, die schon in einem anderen Eintrag (oder Bestandteil) stecken, nicht nochmal vorschlagen
          const usedBy = {};
          ctx.logs.forEach((l) => { if (log && l.id === log.id) return; (l.parts || []).forEach((q) => { if (q.c2 && q.c2.id) usedBy[String(q.c2.id)] = '„' + (l.title || 'Einheit') + '“'; }); });
          st.parts.forEach((q, k) => { if (k !== i && q.c2 && q.c2.id) usedBy[String(q.c2.id)] = 'Bestandteil ' + (k + 1) + ' hier'; });
          const all = ws.slice().sort((x, y) => String(x.date).localeCompare(String(y.date)));
          const free = all.filter((w) => !usedBy[String(w.id)]);
          const tm = (w) => String(w.date).slice(11, 16);
          const box = $(`[data-pick="${i}"]`, list);
          b.disabled = false; b.textContent = 'Concept2';
          if (!all.length) { toast('Kein Concept2-Workout am ' + fmtShort(snapDate()) + ' gefunden'); box.innerHTML = '<div class="faint">Kein Workout im Concept2-Logbook. ErgData lädt ein Workout erst nach dem Beenden hoch – kurz warten (Handy online), dann nochmal tippen.</div>'; return; }
          if (!free.length) {
            box.innerHTML = `<div class="faint">Alle Workouts vom ${esc(fmtShort(snapDate()))} sind schon eingetragen: ${all.map((w) => esc(tm(w)) + ' bei ' + esc(usedBy[String(w.id)])).join(', ')}.<br>Fehlt eins? ErgData lädt ein Workout erst nach dem Beenden hoch – kurz warten (Handy online), dann nochmal tippen.</div>`;
            return;
          }
          // Reihenfolge: Workouts nach Uhrzeit passend zur Position des Bestandteils wählen
          const isErgo = (q) => /ergo/i.test(q.sport || '');
          const hasC = (q) => q.c2 && q.c2.id;
          const dts = (arr) => arr.filter(hasC).map((q) => String(q.c2.date)).sort();
          const lo = dts(st.parts.slice(0, i)).pop() || '', hi = dts(st.parts.slice(i + 1))[0] || '\uffff';
          const cand = free.filter((w) => String(w.date) > lo && String(w.date) < hi);
          const emptyBefore = st.parts.slice(0, i).filter((q) => isErgo(q) && !hasC(q)).length;
          const pick = cand.length ? cand[Math.min(emptyBefore, cand.length - 1)] : free[0];
          fill(st.parts[i], pick);
          const fillAll = () => {
            const targets = st.parts.map((q, k) => k).filter((k) => k === i || (isErgo(st.parts[k]) && !hasC(st.parts[k])));
            const sport = st.parts[i].sport || 'Ergo';
            free.forEach((w, k) => {
              if (k < targets.length) fill(st.parts[targets[k]], w);
              else { const np = emptyPart(); np.sport = sport; fill(np, w); st.parts.splice(targets[targets.length - 1] + 1 + (k - targets.length), 0, np); }
            });
            renderParts(); toast(free.length + ' Workouts in zeitlicher Reihenfolge übernommen');
          };
          const others = free.filter((w) => w !== pick);
          const openErgo = st.parts.filter((q, k) => k !== i && isErgo(q) && !hasC(q)).length;
          renderParts();
          const box2 = $(`[data-pick="${i}"]`, list);
          if (!others.length) { toast('Workout von ' + tm(pick) + ' übernommen' + (all.length > 1 ? ' (die anderen sind schon eingetragen)' : '')); return; }
          toast('Workout von ' + tm(pick) + ' übernommen');
          box2.innerHTML = `<div class="faint">Übernommen: <b>${esc(tm(pick))}</b> (nach Uhrzeit passend zur Position). Anderes Workout?</div>`
            + others.map((w) => pickCard(`data-w2="${esc(String(w.id))}"`, tm(w) + ' Uhr', c2Summary(w), false)).join('')
            + `<button type="button" class="btn small block mt" data-wall="1">Alle ${free.length} Workouts der Reihe nach verteilen${openErgo ? '' : ' (je ein Bestandteil)'}</button>`;
          $$('[data-w2]', box2).forEach((x) => x.onclick = () => apply(free.find((w) => String(w.id) === x.dataset.w2)));
          $('[data-wall]', box2).onclick = fillAll;
        } catch (e) { toast(e.message); b.disabled = false; b.textContent = 'Concept2'; }
      });
      $$('[data-pcam]', list).forEach((inp) => inp.onchange = async () => { const i = Number(inp.dataset.pcam); const p = st.parts[i]; await addFiles(inp, p.sport || 'Bestandteil ' + (i + 1)); renderParts(); });
      updateTotal();
    }
    // Werte beim Neuzeichnen erhalten
    let snap = null;
    function snapDate() { const el = document.getElementById('fdate'); return el ? el.value : d; }
    function snapshot() {
      snap = {};
      $$('input.in, select.in, textarea.in', body).forEach((el) => { if (el.id) snap[el.id] = el.value; });
      snap._w = $$('[data-w]', body).map((el) => ({ name: el.dataset.wname, v: el.value }));
      snap._h = $$('[data-hint]', body).map((el) => el.checked);
    }
    function restore() {
      if (!snap) return;
      Object.entries(snap).forEach(([k, v]) => { if (k[0] !== '_') { const el = document.getElementById(k); if (el && el.type !== 'file') el.value = v; } });
      (snap._w || []).forEach((w) => { const el = $$('[data-w]', body).find((x) => x.dataset.wname === w.name); if (el) el.value = w.v; });
      snap = null;
    }

    draw();
    const close = () => { root.innerHTML = ''; document.body.style.overflow = ''; };
    document.body.style.overflow = 'hidden';
    $('#mclose').onclick = close;
    $('#mcancel').onclick = close;
    $('.modal-back').addEventListener('click', (e) => { if (e.target.classList.contains('modal-back')) close(); });
    const del = $('#mdel');
    if (del) del.onclick = async () => {
      if (!confirm('Diesen Eintrag wirklich löschen?')) return;
      del.disabled = true;
      try { await api('deleteLog', { id: log.id }); close(); toast('Eintrag gelöscht'); await reloadData(); }
      catch (e) { $('#merr').textContent = e.message; del.disabled = false; }
    };
    $('#msave').onclick = async () => {
      const btn = $('#msave');
      const val = (id) => { const el = document.getElementById(id); return el ? el.value.trim() : ''; };
      const hl = hintList();
      const hints = hl.map((t, i) => ({ text: t, done: !!($(`[data-hint="${i}"]`, body) || {}).checked }));
      const weights = $$('[data-w]', body).map((el) => ({ name: el.dataset.wname, kg: el.value.trim() })).filter((w) => w.kg !== '');
      const isK = st.type === 'kraft' && !st.alt;
      const parts = isK ? [] : st.parts.filter((p) => p.sport || String(p.minutes).trim() || String(p.km).trim() || String(p.hr).trim())
        .map((p) => ({ sport: p.sport || 'Sonstiges', minutes: String(p.minutes).trim(), km: String(p.km).trim(), hr: String(p.hr).trim(), c2: p.c2 || undefined, st: p.st || undefined }));
      const tot = partsTotal();
      const sportList = [...new Set(parts.map((p) => p.sport))];
      const payload = {
        id: log ? log.id : undefined,
        athlete: ctx.isCoach ? ctx.athlete.name : undefined,
        date: val('fdate') || d,
        planDate: unit ? unit.date : '',
        unitKey: unit ? unit.key : (log ? log.unitKey : 'extra|' + Date.now()),
        title: isExtra ? (val('ftitle') || 'Zusatzeinheit') : title,
        type: st.alt || isExtra ? (parts.length && parts.every((p) => p.sport === 'Kraft') ? 'kraft' : 'ausdauer') : st.type,
        sport: isK ? 'Kraft' : sportList.join(' + '),
        ersatz: st.alt ? false : st.ersatz,
        alt: st.alt,
        planMinutes: unit ? unit.minutes : (log ? log.planMinutes : ''),
        minutes: isK ? val('fmin') : tot.minutes,
        km: isK ? '' : tot.km,
        hr: isK ? '' : tot.hr,
        parts,
        rpe: st.rpe,
        hints, weights,
        ergo: val('fergo'), split: val('fsplit'),
        comment: val('fcomment'),
        strava: st.stLinks.map((l) => String(l).trim()).filter(Boolean)
      };
      if (isExtra) payload.planMinutes = '';
      if (st.sick || st.missed) {
        Object.assign(payload, { sick: st.sick, missed: st.missed, sport: '', ersatz: false, minutes: 0, km: '', hr: '', parts: [], rpe: null, hints: [], weights: [], ergo: '', split: '' });
        st.files = [];
      }
      if (!st.sick && !st.missed) {
        const hadImg = (log && (log.files || []).some((f) => /Concept2/.test(f.part || ''))) || st.files.some((f) => /Concept2/.test(f.part || ''));
        if (!hadImg) parts.filter((p) => p.c2 && p.c2.id).forEach((p) => {
          try { const img = c2Image(p.c2, { sport: p.sport, name: ctx.athlete && ctx.athlete.name, date: fmtShort(payload.date), zones: ctx.zones }); img.part = p.sport + ' · Concept2'; st.files.push(img); } catch (e) { /* Bild optional */ }
        });
        const hadSt = (log && (log.files || []).some((f) => /Strava/.test(f.part || ''))) || st.files.some((f) => /Strava/.test(f.part || ''));
        if (!hadSt) parts.filter((p) => p.st && p.st.id && ((p.st.hc && p.st.hc.some(Boolean)) || (p.st.vc && p.st.vc.some(Boolean)))).forEach((p) => {
          try { const img = stImage(p.st, { sport: p.sport, name: ctx.athlete && ctx.athlete.name, date: fmtShort(payload.date), zones: ctx.zones }); img.part = p.sport + ' · Strava'; st.files.push(img); } catch (e) { /* Bild optional */ }
        });
      }
      if (!ctx.isCoach && payload.date < minLogDate()) { $('#merr').textContent = 'Einheiten können nur bis zu ' + BACKDAYS + ' Tage rückwirkend eingetragen werden (ab ' + fmtShort(minLogDate()) + ').'; return; }
      if (payload.date > todayISO()) { $('#merr').textContent = 'Das Datum liegt in der Zukunft.'; return; }
      btn.disabled = true; btn.textContent = st.files.length ? (st.files.length > 1 ? 'Lädt ' + st.files.length + ' Bilder hoch …' : 'Lädt Bild hoch …') : 'Speichert …';
      try {
        await api('saveLog', { log: payload, files: st.files.map((f) => ({ data: f.data, mime: f.mime, part: f.part || '' })) });
        close();
        toast('Gespeichert');
        await reloadData();
      } catch (e) {
        $('#merr').textContent = e.message;
        btn.disabled = false; btn.textContent = 'Speichern';
      }
    };
  }

  function compressImage(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = reject;
      reader.onload = () => {
        const img = new Image();
        img.onerror = reject;
        img.onload = () => {
          const max = 1600;
          let { width: w, height: h } = img;
          if (w > max || h > max) { const s = max / Math.max(w, h); w = Math.round(w * s); h = Math.round(h * s); }
          const c = document.createElement('canvas');
          c.width = w; c.height = h;
          c.getContext('2d').drawImage(img, 0, 0, w, h);
          resolve({ data: c.toDataURL('image/jpeg', 0.82), mime: 'image/jpeg' });
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  // ------------------------------------------------------------ Installation (PWA)
  let deferredPrompt = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredPrompt = e; });
  function isStandalone() { return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone; }
  function installHint() {
    if (isStandalone() || store.get('hideInstall')) return '';
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    return `<div class="card install mt2" id="inst"><div class="row between"><b>App auf den Homescreen</b><button class="btn ghost small" id="insthide">Ausblenden</button></div>
      <div class="faint">${ios ? 'In Safari auf „Teilen“ tippen und „Zum Home-Bildschirm“ wählen.' : 'Im Browser-Menü „App installieren“ bzw. „Zum Startbildschirm hinzufügen“ wählen.'}</div>
      ${!ios ? '<button class="btn small mt" id="instbtn" hidden>Jetzt installieren</button>' : ''}</div>`;
  }
  function bindInstall() {
    const h = $('#insthide'); if (h) h.onclick = () => { store.set('hideInstall', true); $('#inst').remove(); };
    const b = $('#instbtn');
    if (b && deferredPrompt) { b.hidden = false; b.onclick = async () => { deferredPrompt.prompt(); deferredPrompt = null; b.hidden = true; }; }
  }

  // ------------------------------------------------------------ Start
  async function boot() {
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
    try { const q = new URLSearchParams(location.search); if (q.get('code')) { store.set(q.get('state') === 'strava' ? 'stcode' : 'c2code', q.get('code')); history.replaceState(null, '', location.pathname); } else if (q.get('state') === 'strava' && q.get('error')) { history.replaceState(null, '', location.pathname); setTimeout(() => toast('Strava-Verbindung abgebrochen'), 800); } } catch (e) {}
    if (!S.auth) return showLogin();
    // Sofort aus dem Cache zeigen, dann aktualisieren
    const cached = store.get('cache_athlete'), cachedC = store.get('cache_coach');
    if (cachedC && cachedC.user && cachedC.user.name === S.auth.name) { S.user = cachedC.user; S.coach = cachedC; S.view = 'ctoday'; render(); }
    else if (cached && cached.user && cached.user.name === S.auth.name) { S.user = cached.user; S.data = cached; render(); }
    try {
      await loadAll(!!S.user);
      render();
      if (store.get('c2code')) { await c2Finish(); render(); }
      if (store.get('stcode')) { await stFinish(); render(); }
    } catch (e) {
      if (/PIN|Name/.test(e.message)) { S.user = null; store.del('auth'); S.auth = null; return showLogin(e.message); }
      if (S.user) toast('Offline – zeige gespeicherte Daten'); else showLogin(e.message);
    }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && S.user && Date.now() - (boot._last || 0) > 5 * 60 * 1000) { boot._last = Date.now(); reloadData(); }
  });
  boot._last = Date.now();
  boot();
})();
