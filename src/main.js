import '@fontsource-variable/figtree';
import './style.css';
import list from './countries.json';
import { Globe } from './globe.js';
import { store } from './store.js';
import { Exam, Session, answer, buildRound, dayOf, level, matchCapital, shuffle, NEW_PER_DAY } from './learn.js';

const REGIONS = {
  welt: { name: 'Ganze Welt', c: [14, 24], deg: 90 },
  europa: { name: 'Europa', c: [15, 53], deg: 24 }, afrika: { name: 'Afrika', c: [18, 2], deg: 41 },
  asien: { name: 'Asien', c: [85, 28], deg: 52 }, nordamerika: { name: 'Nordamerika', c: [-88, 34], deg: 44 },
  suedamerika: { name: 'Südamerika', c: [-62, -22], deg: 38 }, ozeanien: { name: 'Ozeanien', c: [162, -14], deg: 42 },
};
const COL = { base: null, learn: 'learn', known: 'known', firm: 'firm', right: 'right', wrong: 'wrong', near: 'near', rest: 'rest', ask: 'ask' }; // Farben je Stil: globe.js
const by = new Map(list.map(c => [c.id, c]));
const $ = s => document.querySelector(s), ui = $('#ui');
const esc = s => String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
const flag = (c, cls = '') => `<img class="flag ${cls}" src="./flags/${c.iso2}.svg" alt="Flagge ${esc(c.name)}">`;
const say = t => { $('#live').textContent = ''; setTimeout(() => { $('#live').textContent = t; }, 30); };
const ico = {
  x: '<path d="M6 6l12 12M18 6L6 18"/>', bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.8 10.6c.7.6 1 1.2 1 2.4h5.600c0-1.200.3-1.800 1-2.400A6 6 0 0 0 12 3z"/>',
  gear: '<circle cx="12" cy="12" r="3.200"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.100 2.100M16.300 16.300l2.100 2.100M18.400 5.600l-2.100 2.100M7.700 16.300l-2.100 2.100"/>',
  map: '<path d="M9 4L3.500 6.500v13L9 17l6 3 5.500-2.500v-13L15 7z"/><path d="M9 4v13M15 7v13"/>', sat: '<circle cx="12" cy="12" r="8.500"/><path d="M3.500 12h17M12 3.500c5 5 5 12 0 17M12 3.500c-5 5-5 12 0 17"/>',
  book: '<path d="M4 5.500c3-1.300 5.500-1 8 .8 2.500-1.800 5-2.100 8-.8v13c-3-1.300-5.500-1-8 .8-2.500-1.800-5-2.100-8-.8zM12 6.300v13"/>', pen: '<path d="M4 20l1-4L16 5l3 3L8 19z"/>', next: '<path d="M9 5l7 7-7 7"/>', check: '<path d="M5 12.500l4.500 4.500L19 7.500"/>',
};
const icon = n => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${ico[n]}</svg>`;

const mapStyle = () => (store.me?.map === 'satellit' ? 'satellit' : 'karte');
const toggle = () => { const k = mapStyle() === 'karte'; return `<button class="round glass" data-act="style" aria-label="${k ? 'Zum Satellitenbild wechseln' : 'Zur Kartenansicht wechseln'}">${icon(k ? 'sat' : 'map')}</button>`; };
const vv = window.visualViewport;
let globe, screen = '', sess = null, q = null, run = 0;
const pool = r => list.filter(c => r === 'welt' || c.continent === r);
const cardsOf = (me = store.me) => me[me.mode];
const ctxDeg = g => Math.max(by.get(g.id).continent === 'ozeanien' ? 14 : 5.5, Math.min(40, g.r * 1.7));
const today = () => dayOf();

// ---------- Rahmen ----------
// Doppeltipps und Tipps genau im Moment des Wechsels gehören noch zum alten Bild und dürfen im neuen nichts auslösen
let quiet = 0, down = 0;
const hush = ms => { quiet = performance.now() + ms; }, early = () => down < quiet && performance.now() < quiet + 700;
addEventListener('pointerdown', () => { down = performance.now(); }, true);
let view = null; // Ausschnitt des aktuellen Bildes, wird nach dem Drehen des Geräts neu berechnet
function show(name, html) {
  globe?.setStyle(mapStyle()); if (screen !== name || name === 'ask') hush(350); view = null;
  ui.className = 's-' + name + (screen === name ? ' same' : ''); screen = name; globe && (globe.onSettle = null); ui.innerHTML = html; keyboard();
}
function measure() {
  const top = ui.querySelector('.top')?.getBoundingClientRect().bottom ?? 60, s = ui.querySelector('.sheet');
  globe.setInset(top + 6, s ? Math.max(0, window.innerHeight - s.offsetTop) : 24);
}
let toastT;
function toast(t) {
  let el = $('.toast'); if (!el) { el = document.createElement('div'); el.className = 'toast glass'; document.body.append(el); }
  el.textContent = t; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 2200); say(t);
}

// ---------- Profile ----------
function avatar(p) { return `<span class="ava c${p.color % 6}">${esc([...p.name][0]?.toUpperCase() || '?')}</span>`; }
function profiles() {
  globe.clearLabels(); globe.active = null; globe.fill = () => COL.base;
  const has = store.profiles.length;
  show('profiles', `<header class="top hero"><h1>Welt<b>kenner</b></h1><p>Lerne alle Länder und Hauptstädte der Welt.</p></header>
  <section class="sheet glass">
    ${has ? `<h2>Wer spielt?</h2><div class="people">${store.profiles.map(p => `<button class="person" data-act="pick" data-id="${esc(p.id)}">${avatar(p)}<b>${esc(p.name)}</b></button>`).join('')}</div>` : ''}
    <form data-form="new"><label for="pname">${has ? 'Neues Profil' : 'Wie heisst du?'}</label>
    <div class="row"><input id="pname" name="name" maxlength="20" autocomplete="off" placeholder="Name" required><button class="btn primary">${has ? 'Anlegen' : 'Los gehts'}</button></div></form>
    ${has ? '' : '<button class="link" data-act="import">Sicherung einlesen</button>'}
  </section>`);
  (view = () => { measure(); globe.flyTo(REGIONS.welt.c, { deg: 90 }).then(ok => { if (ok && screen === 'profiles') globe.spin = .004; }); })();
}

// ---------- Start ----------
function stats(r, me = store.me) {
  const p = pool(r), c = me[me.mode], t = today();
  return { total: p.length, known: p.filter(x => level(c[x.id]) >= 2).length, seen: p.filter(x => c[x.id]).length, due: p.filter(x => c[x.id]?.due <= t).length };
}
// Zahlen im Ring, gleich gefärbt wie Ring und Karte: gelb am Lernen, grün an drei Tagen gewusst
function tally(t) {
  const y = t.seen - t.known, g = t.known;
  return `<span class="tally">${y ? `<em class="y">${y}</em>` : ''}${g ? `<em class="g">${g}</em>` : ''}${y || g ? '' : '<em>0</em>'}</span>`;
}
// Tageslimit für Neues gilt je Bereich, damit ein anderer Bereich immer spielbar bleibt
const newToday = (c, r) => pool(r).filter(x => c[x.id]?.born === today()).length;
function week(me) { const t = today(), mon = t - ((t + 3) % 7); return [0, 1, 2, 3, 4, 5, 6].map(i => ({ on: !!me.days[mon + i], now: mon + i === t, l: 'MDMDFSS'[i] })); }
function startLine() {
  const me = store.me, c = cardsOf(), s = stats(me.region), fresh = Math.min(s.total - s.seen, Math.max(0, NEW_PER_DAY - newToday(c, me.region)));
  return s.due ? `${s.due} zu wiederholen` : fresh || !s.seen ? 'Neues entdecken' : 'Freie Übung';
}
// Knopf für Neues: immer da, solange es im Bereich Ungesehenes gibt
const what = () => (store.me.mode === 'stadt' ? 'Hauptstädte' : 'Länder'), newName = () => 'Neue ' + what();
const examKey = me => me.mode + '.' + me.region;
function newButton() {
  const me = store.me, s = stats(me.region), n = s.total - s.seen, t = me.tests[examKey(me)], best = me.best[examKey(me)];
  if (n && !t) return `<button class="btn fresh" data-act="more">${newName()}<small>noch ${n}</small></button>`;
  if (t) { const e = new Exam(t); return `<button class="btn fresh" data-act="exam">${t.left.length ? 'Test fortsetzen' : 'Testergebnis ansehen'}<small>${e.done} von ${e.total}</small></button>`; }
  return `<button class="btn fresh" data-act="exam">Test: alle ${s.total}<small>${best === undefined ? 'Alles gesehen' : `Bestwert ${best}`}</small></button>`;
}
function homeMap() {
  const me = store.me, c = cardsOf(); globe.active = me.region === 'welt' ? null : new Set(pool(me.region).map(x => x.id));
  globe.fill = id => [COL.base, COL.learn, COL.known, COL.firm][level(c[id])]; globe.invalidate();
  globe.flyTo(REGIONS[me.region].c, REGIONS[me.region]).then(ok => { if (ok && screen === 'home' && me.region === 'welt') globe.spin = .004; });
}
// Bereich wechseln, ohne die Karte unten neu aufzubauen: So geht kein Tippen verloren
function setRegion(r) {
  store.me.region = r; store.save();
  for (const b of ui.querySelectorAll('.tile')) b.setAttribute('aria-pressed', b.dataset.v === r);
  ui.querySelector('[data-act=start] small').textContent = startLine(); ui.querySelector('.fresh').outerHTML = newButton(); measure(); homeMap();
}
let shownDay = 0;
function home() {
  const me = store.me; if (!me) return profiles();
  run++; sess = null; q = null; globe.clearLabels();
  shownDay = today(); const w = week(me), n = w.filter(d => d.on).length;
  show('home', `<header class="top bar">
    <button class="pill glass" data-act="profiles" aria-label="Profil wechseln">${avatar(me)}<b>${esc(me.name)}</b></button>
    <div class="pill glass week" role="img" aria-label="${n} von 4 Lerntagen diese Woche"><span>Woche</span>${[0, 1, 2, 3].map(i => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</div>
    <button class="round glass" data-act="settings" aria-label="Einstellungen">${icon('gear')}</button></header><div class="side">${toggle()}</div>
  <section class="sheet glass">
    <div class="seg" role="group" aria-label="Was lernen?"><button data-act="mode" data-v="land" aria-pressed="${me.mode === 'land'}">Finden</button><button data-act="mode" data-v="nenn" aria-pressed="${me.mode === 'nenn'}">Benennen</button><button data-act="mode" data-v="stadt" aria-pressed="${me.mode === 'stadt'}">Hauptstädte</button></div>
    <div class="rail" role="group" aria-label="Region">${Object.entries(REGIONS).map(([k, r]) => { const t = stats(k); return `<button class="tile ${k}" data-act="region" data-v="${k}" aria-label="${r.name}: ${t.seen - t.known} am Lernen, ${t.known} gelernt, von ${t.total}" aria-pressed="${me.region === k}"><span class="ring" style="--s:${(t.seen / t.total * 100).toFixed(1)}%;--k:${(t.known / t.total * 100).toFixed(1)}%">${tally(t)}</span><b>${r.name}</b><small>von ${t.total}</small></button>`; }).join('')}</div>
    <button class="btn primary big" data-act="start"><b>Runde starten</b><small>${startLine()}</small></button>${newButton()}
  </section>`);
  globe.interactive = true; globe.onTap = homeTap; (view = () => { measure(); homeMap(); })();
}
function homeTap(x, y) {
  const h = globe.hit(x, y); if (!h.id) return;
  if (h.ambiguous) return void globe.loupe(x, y, h.small);
  info(h.id, home);
}
let back = null;
function info(id, from) {
  back = from; globe.focus = id; const c = by.get(id);
  show('info', `<header class="top bar"><button class="round glass" data-act="back" aria-label="Schliessen">${icon('x')}</button>${toggle()}</header>${sheet(c, '', `<button class="btn primary" data-act="back">Zurück</button>`)}`);
  globe.onTap = (x, y) => { const h = globe.hit(x, y); if (h.id && !h.ambiguous) info(h.id, from); else if (h.ambiguous) globe.loupe(x, y, h.small); };
  reveal(id, { [id]: COL.right }); view = () => refit(true);
}

// ---------- Länderkarte ----------
function sheet(c, verdict, button) {
  const me = store.me, card = cardsOf()[c.id], note = me.notes[c.id] || '', ask = !note && card?.lapses >= 2;
  return `<section class="sheet glass card"><div class="scroll">${verdict}
    <div class="who">${flag(c, 'lg')}<div><h2>${esc(c.name)}</h2><p class="cap"><span>Hauptstadt</span> ${esc(c.capital)}</p></div></div>
    ${c.note ? `<p class="note">${esc(c.note)}</p>` : ''}
    <div class="fact"><button class="tease" data-act="fact" aria-expanded="false" aria-controls="fact">${c.photo ? `<img src="./fotos/${c.photo.file}" alt="" width="640" height="360">` : ''}<span><small>${icon('bulb')}Funfact</small><b>${esc(c.q)}</b></span></button>
      <div id="fact" hidden><p>${esc(c.fact)}</p>${c.photo ? `<p class="credit">Bild: <a href="${esc(c.photo.page)}" target="_blank" rel="noopener noreferrer">${esc(c.photo.by)}, ${esc(c.photo.lic)}</a></p>` : ''}</div></div>
    ${memoRow(c.id, note, ask)}</div>
    <div class="row acts"><a class="btn" href="${esc(c.wiki)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(c.name)} auf Wikipedia">${icon('book')}Wikipedia</a>${button}</div></section>`;
}
const memoRow = (id, note, ask) => `<button class="memo ${note ? 'has' : ''} ${ask ? 'ask' : ''}" data-act="memo" data-id="${id}">${icon('pen')}<span>${note ? esc(note) : ask ? 'Schon mehrmals verpasst. Welches Bild hilft dir?' : 'Eselsbrücke notieren'}</span></button>`;
// Eigenes Fenster ganz oben am Bildschirm: Die iPhone-Tastatur kann es dort nie verdecken
function memo(id) {
  const c = by.get(id), d = document.createElement('div'); d.className = 'veil';
  d.innerHTML = `<form class="dlg glass" data-form="memo" role="dialog" aria-modal="true" aria-labelledby="memo-t"><h2 id="memo-t">Eselsbrücke für ${esc(c.name)}</h2>
    <textarea rows="3" maxlength="400" data-note="${id}" enterkeyhint="enter" aria-label="Meine Eselsbrücke" placeholder="Welches Bild, Wort oder welche Form hilft dir?">${esc(store.me.notes[id] || '')}</textarea>
    <div class="row"><button class="btn primary">Speichern</button></div></form>`;
  ui.append(d); const t = d.querySelector('textarea'); t.focus({ preventScroll: true }); t.setSelectionRange(t.value.length, t.value.length);
}
function closeMemo() {
  const d = ui.querySelector('.veil'); if (!d) return; const id = d.querySelector('textarea').dataset.note, note = store.me.notes[id] || '';
  document.activeElement?.blur(); d.remove(); keyboard(); const m = ui.querySelector('.memo'); if (!m) return;
  m.outerHTML = memoRow(id, note, false); ui.querySelector('.memo').focus({ preventScroll: true }); refit(); if (note) toast('Eselsbrücke gespeichert.');
}
async function reveal(id, colors) {
  const my = ++run, c = by.get(id), g = globe.byId.get(id), near = new Set(c.borders);
  globe.labels = []; globe.capital = null; globe.focus = id; globe.active = null; globe.spin = 0;
  globe.fill = k => colors[k] || (near.has(k) ? COL.near : COL.rest);
  globe.pulse = { id, t0: performance.now() }; measure(); globe.invalidate();
  const extra = Object.keys(colors).find(k => k !== id);
  const done = await globe.flyTo(g.c, { deg: viewDeg(g) }); if (my !== run) return;
  label(id, extra, !done); globe.onSettle = () => { if (my === run) label(id, extra, true); };
}
const viewDeg = g => globe.fitDeg(g, by.get(g.id).borders, ctxDeg(g));
// Alle Nachbarn werden angeschrieben, dazu jedes weitere Land, dessen Name Platz hat
function label(id, extra, soft) {
  const c = by.get(id), g = globe.byId.get(id), near = new Set(c.borders);
  const spots = globe.spots(), me = spots.get(id), small = globe.pxSize(g) < 34;
  const lab = (k, kind) => { const s = spots.get(k), o = globe.byId.get(k); return s?.k > 1 ? [{ id: k, text: by.get(k).name, ll: s.ll, kind }] : globe.inView(o.u) && (kind === 'neighbor' || globe.pxSize(o) > 9 || globe.R > 700) ? [{ id: k, text: by.get(k).name, ll: o.l, kind, small: true }] : []; };
  globe.setLabels([
    { id, text: c.name, ll: small ? g.l : me?.ll || g.l, kind: 'target', small },
    ...(extra ? lab(extra, 'neighbor') : []), ...c.borders.filter(k => k !== extra).flatMap(k => lab(k, 'neighbor')),
    ...g.water.map(([text, lake, ...ll]) => ({ text, ll, kind: lake ? 'lake' : 'water' })),
    ...globe.countries.map(x => x.id).filter(k => k !== id && k !== extra && !near.has(k)).sort((a, b) => (spots.get(b)?.k || 0) - (spots.get(a)?.k || 0)).flatMap(k => lab(k, 'other')),
  ], { ll: g.cap, text: c.capital === c.name ? '' : c.capital }, id, soft);
}

// ---------- Runde ----------
function start(extraNew = false) {
  const me = store.me, c = cardsOf(), land = me.land;
  const ids = buildRound(pool(me.region), c, today(), newToday(c, me.region), { extraNew, prefer: id => me.mode !== 'land' && land[id]?.days ? 1 : 0 });
  sess = new Session(ids, id => !c[id]); sess.extraNew = extraNew; next();
  for (const id of ids) if (by.get(id).photo) new Image().src = './fotos/' + by.get(id).photo.file; // Bilder der Runde vorladen, auch für offline
}
// Alle Karten des Bereichs einmal abfragen; ein angefangener Test geht dort weiter
function startExam() {
  const me = store.me, k = examKey(me), ids = pool(me.region).map(c => c.id), old = me.tests[k];
  if (old) { old.left = [...new Set(old.left)].filter(id => ids.includes(id) && !(id in old.res)); for (const id in old.res) if (!ids.includes(id)) delete old.res[id]; }
  // Alles beantwortet, aber vor dem Ergebnis geschlossen: next() zeigt dann das Ergebnis, statt es zu verwerfen
  me.tests[k] = old && (old.left.length || Object.keys(old.res).length) ? old : Exam.fresh(ids); store.save(); sess = new Exam(me.tests[k]); sess.key = k; next();
}
function finishExam() {
  const me = store.me, good = sess.results().filter(r => r.first).length; sess.old = me.best[sess.key];
  me.best[sess.key] = Math.max(good, sess.old ?? 0); delete me.tests[sess.key]; store.save(); summary();
}
function drill() { const ids = sess.results().filter(r => !r.first).map(r => r.id); sess = new Session(shuffle(ids), () => false); next(); }
function playTop(prompt, small, form) {
  return `<header class="top play ${prompt || form ? 'glass' : ''} ${form ? 'typing' : ''}"><div class="bar"><button class="round glass" data-act="quit" aria-label="Runde beenden">${icon('x')}</button><div class="prog glass" role="progressbar" aria-label="Fortschritt der Runde" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(sess.progress() * 100)}"><i style="width:${sess.progress() * 100}%"></i></div>${sess.exam ? `<span class="cnt glass">${sess.done} / ${sess.total}</span>` : ''}${toggle()}</div>
  ${prompt ? `<div class="prompt"><small>${small}</small><h1>${prompt}</h1></div>` : ''}${form || ''}</header>`;
}
function next() {
  run++; const id = sess.next(); if (!id) return sess.exam ? finishExam() : summary();
  const me = store.me, c = by.get(id), R = REGIONS[me.region]; q = { id, done: false };
  globe.clearLabels(); globe.pulse = null; globe.interactive = true;
  if (me.mode === 'land') {
    globe.active = me.region === 'welt' ? null : new Set(pool(me.region).map(x => x.id)); globe.fill = () => COL.base;
    show('ask', playTop(esc(c.name), 'Finde auf dem Globus') + `<button class="skip glass" data-act="skip">Weiss ich nicht</button>`);
    globe.onTap = askTap;
    (view = () => {
    globe.setInset($('.top').getBoundingClientRect().bottom, 70);
    if (me.region === 'welt') globe.flyTo([globe.lon, Math.max(-30, Math.min(35, globe.lat))], { R: globe.worldR(), ms: 700 });
    else globe.flyTo(R.c, { deg: R.deg, ms: 800 });
    })();
    say(`Finde auf dem Globus: ${c.name}`);
  } else {
    const card = cardsOf()[id], city = me.mode === 'stadt', g = globe.byId.get(id); globe.onTap = null; globe.active = null; globe.focus = id;
    globe.fill = k => (k === id ? COL.ask : COL.rest);
    let body, typed = false;
    if (!sess.exam && !card?.days) {
      const others = shuffle(list.filter(x => x.id !== id && x.continent === c.continent)).sort((a, b) => (b.sub === c.sub) - (a.sub === c.sub));
      q.options = shuffle([c, ...others.slice(0, 3)]);
      body = `<div class="opts">${q.options.map(o => `<button class="btn" data-act="opt" data-id="${o.id}">${esc(city ? o.capital : o.name)}</button>`).join('')}</div>`;
    } else typed = true, body = `<form data-form="city"><div class="row"><input name="city" aria-label="${city ? 'Hauptstadt' : 'Name des Landes'}" placeholder="${city ? 'Hauptstadt eintippen' : 'Land eintippen'}" autocomplete="off" autocorrect="off" autocapitalize="words" spellcheck="false" enterkeyhint="done"><button class="btn primary">Prüfen</button></div></form>`;
    const inner = `${city ? `<div class="who">${flag(c, 'lg')}<div><p><span>Welche Hauptstadt gehört zu</span></p><h2>${esc(c.name)}</h2></div></div>` : '<h2>Wie heisst dieses Land?</h2>'}${body}<button class="link" data-act="skip">Weiss ich nicht</button>`;
    // Getippt wird oben, wo die Tastatur nie hinkommt: Feld und Karte bleiben dadurch stehen
    show('ask', typed ? playTop('', '', `<div class="typebox">${inner}</div>`) : playTop() + `<section class="sheet glass">${inner}</section>`);
    globe.pulse = city ? null : { id, t0: performance.now() + 700 };
    (view = () => { typed ? globe.setInset($('.top').getBoundingClientRect().bottom + 6, innerWidth > innerHeight ? 10 : innerHeight * .43) : measure(); globe.flyTo(g.c, { deg: city ? Math.max(4, Math.min(45, g.r * 2.4)) : Math.max(9, Math.min(48, g.r * 2.8)), ms: 900 }); })(); say(city ? `Welche Hauptstadt gehört zu: ${c.name}` : 'Wie heisst das markierte Land?');
  }
}
function askTap(x, y) {
  if (q.done || early()) return; const h = globe.hit(x, y);
  if (h.ambiguous) { toast('Etwas näher. Tippe jetzt genau.'); return void globe.loupe(x, y, h.small); }
  if (!h.id) return toast('Tippe auf ein Land.');
  resolve(h.id === q.id, h.id);
}
function resolve(ok, tapped, typed) {
  if (q.done) return; q.done = true;
  const me = store.me, cards = cardsOf(), t = today(), id = q.id, c = by.get(id), multi = !!q.options, isNew = !cards[id];
  if (sess.submit(ok)) { cards[id] = answer(cards[id], ok, t, { easy: !multi }); if (isNew) cards[id].born = t; }
  me.days[t] = 1; store.save();
  let detail = '';
  if (!ok) detail = me.mode === 'land' ? (tapped ? `Angetippt: ${by.get(tapped).name}` : 'Hier liegt es.') : typed ? `Deine Antwort: ${typed}` : me.mode === 'nenn' ? (tapped ? `Deine Antwort: ${by.get(tapped).name}` : 'So heisst es.') : tapped ? `${by.get(tapped).capital} gehört zu: ${by.get(tapped).name}` : 'So heisst sie.';
  if (sess.exam && ok) { // im Test geht es nach einer richtigen Antwort von selbst weiter
    const my = ++run, go = () => { if (my !== run || screen !== 'reveal') return; next(); hush(600); };
    globe.onTap = () => early() || go(); globe.focus = id; globe.fill = k => (k === id ? COL.right : me.mode === 'land' ? COL.base : COL.rest); globe.invalidate(); say('Richtig');
    show('reveal', playTop() + `<section class="sheet glass" data-act="next"><div class="who">${flag(c)}<div><h2>${esc(me.mode === 'stadt' ? c.capital : c.name)}</h2></div><div class="verdict ok"><b>${icon('check')}Richtig</b></div></div></section>`);
    return void setTimeout(go, 850);
  }
  const verdict = `<div class="verdict ${ok ? 'ok' : 'no'}" ><b>${ok ? icon('check') + 'Richtig' : 'Noch nicht'}</b><span>${esc(ok ? '' : detail)}</span></div>`;
  show('reveal', playTop() + sheet(c, verdict, `<button class="btn primary" data-act="next">Weiter${icon('next')}</button>`));
  globe.onTap = null;
  const colors = { [id]: COL.right }; if (!ok && tapped && me.mode === 'land') colors[tapped] = COL.wrong;
  reveal(id, colors); view = () => refit(true); say(`${ok ? 'Richtig' : 'Noch nicht. ' + detail}. ${c.name}, Hauptstadt ${c.capital}.`);
}
const resList = r => `<ul class="res">${[...r].sort((a, b) => a.first - b.first).map(x => `<li><button data-act="info" data-id="${x.id}">${flag(by.get(x.id))}<b>${esc(by.get(x.id).name)}</b><small>${esc(by.get(x.id).capital)}</small><em class="${x.first ? 'ok' : 'no'}">${x.first ? 'gewusst' : 'kommt wieder'}</em></button></li>`).join('')}</ul>`;
const sumView = () => (view = () => { measure(); const R = REGIONS[store.me.region]; globe.flyTo(R.c, { deg: R.deg }); })();
function examSummary() {
  const r = sess.results(), me = store.me, good = r.filter(x => x.first).length, all = good === r.length, up = sess.old !== undefined && good > sess.old;
  globe.clearLabels(); globe.active = new Set(r.map(x => x.id)); globe.onTap = null; const ok = new Set(r.filter(x => x.first).map(x => x.id));
  globe.fill = id => (ok.has(id) ? COL.known : COL.wrong);
  show('sum', `<header class="top bar"><button class="round glass" data-act="home" aria-label="Schliessen">${icon('x')}</button>${toggle()}</header><section class="sheet glass"><h2>${all ? `Perfekt! Alle ${r.length} richtig` : `${good} von ${r.length} richtig`}</h2>
  <p class="soft">Test ${REGIONS[me.region].name}: ${Math.floor(good / r.length * 100)} Prozent.${up ? ` Neuer Bestwert, vorher ${sess.old}.` : ''}${all ? '' : ' Was gefehlt hat, kommt morgen wieder.'}</p>
  ${resList(r)}
  <div class="row acts"><button class="btn" data-act="exam">Nochmals</button>${all ? '<button class="btn primary" data-act="home">Fertig</button>' : '<button class="btn primary" data-act="drill">Fehler üben</button>'}</div></section>`);
  sumView(); say(`${good} von ${r.length} richtig`);
}
function summary() {
  if (sess.exam) return examSummary();
  const r = sess.results(), me = store.me, c = cardsOf(); if (!r.length) return home();
  const good = r.filter(x => x.first).length, s = stats(me.region);
  const quota = !s.due && newToday(c, me.region) >= NEW_PER_DAY && s.seen < s.total;
  globe.clearLabels(); globe.active = new Set(r.map(x => x.id)); globe.onTap = null;
  globe.fill = id => (r.find(x => x.id === id)?.first ? COL.known : COL.learn);
  show('sum', `<header class="top bar"><button class="round glass" data-act="home" aria-label="Schliessen">${icon('x')}</button>${toggle()}</header><section class="sheet glass"><h2>${good === r.length ? 'Alles gewusst!' : `${good} von ${r.length} auf Anhieb`}</h2>
  <p class="soft">${good === r.length ? 'Die Abstände bis zur nächsten Wiederholung werden länger.' : 'Was noch nicht sass, kommt morgen wieder.'}</p>
  ${resList(r)}
  ${quota ? `<p class="soft">Für heute hast du ${NEW_PER_DAY} neue gesehen. Wiederholen bringt jetzt am meisten.</p>` : ''}
  <div class="row acts">${s.seen < s.total ? `<button class="btn" data-act="more">${newName()}</button>` : '<button class="btn" data-act="exam">Test starten</button>'}<button class="btn primary" data-act="start">Nächste Runde</button></div></section>`);
  sumView(); say(`${good} von ${r.length} auf Anhieb gewusst`);
}

// ---------- Einstellungen ----------
let killArmed = false;
function settings() {
  killArmed = false; globe.onTap = null;
  show('settings', `<header class="top bar"><button class="round glass" data-act="home" aria-label="Schliessen">${icon('x')}</button></header><section class="sheet glass"><h2>Einstellungen</h2>
  <p class="soft">Lernstand und Eselsbrücken liegen nur auf diesem Gerät. Eine Sicherung schützt sie, falls Safari die Daten löscht.</p>
  <div class="stack"><button class="btn" data-act="export">Sicherung speichern</button><button class="btn" data-act="import">Sicherung einlesen</button><button class="btn danger" data-act="kill">Profil «${esc(store.me.name)}» löschen</button></div>
  <details><summary>So lernt die App</summary><p>Falsches kommt nach vier anderen Ländern wieder und am nächsten Tag nochmals. Was du weisst, kommt in wachsenden Abständen: 1, 3, 7, 16, 35, 80 und 180 Tage. <b>Gelb</b> ist, was schon drankam. <b>Grün</b> wird es, sobald du es an drei verschiedenen Tagen richtig hattest. Finden, Benennen und Hauptstädte haben je einen eigenen Lernstand.</p></details>
  <details><summary>So geht der Test</summary><p>Hast du in einem Bereich alles gesehen, kannst du den Test starten. Jedes Land kommt genau einmal, ohne Auswahl zum Antippen. Du kannst jederzeit schliessen und später weitermachen.</p></details>
  <details><summary>Daten und Lizenzen</summary><p>Karte: Natural Earth (gemeinfrei). Satellitenbild: NASA Blue Marble (gemeinfrei), eingefärbt. Flaggen: flag-icons (MIT). Fotos: Wikimedia Commons, zugeschnitten; Urheber und Lizenz stehen beim Bild. Funfacts: geprüft mit Wikipedia. Schrift: Figtree (OFL). Länderliste: world-countries (ODbL). Die Karte zeigt Grenzen vereinfacht; umstrittene Gebiete folgen der UNO-Sicht. Kosovo, Palästina, Taiwan und der Vatikan werden als eigene Länder abgefragt.</p></details></section>`);
  (view = measure)();
}
async function doExport() {
  const f = new File([store.export()], `weltkenner-${new Date().toISOString().slice(0, 10)}.json`, { type: 'application/json' });
  try { if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [f] })) return await navigator.share({ files: [f] }); } catch (e) { if (e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function doImport() {
  const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json';
  i.hidden = true; document.body.append(i); // muss im Dokument hängen, sonst kann Safari das Feld vor der Auswahl wegräumen
  i.oncancel = () => i.remove();
  i.onchange = async () => {
    const f = i.files[0]; i.remove(); if (!f) return; let n;
    try { n = store.import(await f.text()); } catch (e) { return toast(e.message === 'speichern' ? 'Speichern nicht möglich. Es wurde nichts eingelesen.' : 'Diese Datei ist keine gültige Sicherung.'); }
    home(); toast(`${n} ${n === 1 ? 'Profil' : 'Profile'} eingelesen.`);
  };
  i.click();
}

// ---------- Ereignisse ----------
const acts = {
  pick: b => { store.select(b.dataset.id); home(); }, profiles, home, settings, import: doImport, export: doExport,
  mode: b => { store.me.mode = b.dataset.v; store.save(); home(); }, region: b => setRegion(b.dataset.v),
  style: b => { const me = store.me; me.map = mapStyle() === 'karte' ? 'satellit' : 'karte'; store.save(); globe.setStyle(me.map); b.outerHTML = toggle(); ui.querySelector('[data-act=style]').focus({ preventScroll: true }); },
  start: () => start(), more: () => start(true), next, skip: () => resolve(false), exam: startExam, drill, quit: () => (sess?.exam ? home() : sess?.results().length ? summary() : home()),
  opt: b => resolve(b.dataset.id === q.id, b.dataset.id === q.id ? null : b.dataset.id),
  info: b => info(b.dataset.id, summary), back: () => (back || home)(),
  fact: b => { const f = $('#fact'); f.hidden = !f.hidden; b.setAttribute('aria-expanded', !f.hidden); f.parentElement.classList.toggle('open', !f.hidden); if (!f.hidden) f.parentElement.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); },
  memo: b => memo(b.dataset.id),
  kill: b => { if (!killArmed) { killArmed = true; hush(700); b.textContent = 'Wirklich löschen? Nochmals tippen'; return; } store.remove(store.me.id); store.me ? home() : profiles(); },
};
ui.addEventListener('click', e => { if (e.detail && early()) { e.preventDefault(); e.stopPropagation(); } }, true); // detail 0: Tastatur und Screenreader
ui.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) acts[b.dataset.act](b); else if (e.target.classList.contains('veil')) closeMemo(); });
ui.addEventListener('keydown', e => { if (e.key === 'Escape') closeMemo(); });
ui.addEventListener('error', e => { if (e.target.closest?.('.tease')) e.target.remove(); }, true); // ohne Netz: Funfact ohne Bild
ui.addEventListener('submit', e => {
  e.preventDefault(); const f = e.target;
  if (f.dataset.form === 'new') { const n = f.name.value.trim(); if (n) { document.activeElement?.blur(); store.create(n, store.profiles.length); home(); } }
  if (f.dataset.form === 'memo') closeMemo();
  if (f.dataset.form === 'city') {
    const v = f.city.value.trim(); if (!v) return; const c = by.get(q.id); document.activeElement?.blur();
    const rest = list.filter(x => x.id !== c.id);
    resolve(store.me.mode === 'nenn' ? matchCapital(v, [c.name, ...c.names], rest.flatMap(x => [x.name, ...x.names]))
      : matchCapital(v, [c.capital, ...c.alias], rest.filter(x => !c.alias.includes(x.capital)).map(x => x.capital)), null, v);
  }
});
ui.addEventListener('input', e => { const t = e.target; if (!t.dataset.note) return; const n = store.me.notes; if (t.value.trim()) n[t.dataset.note] = t.value; else delete n[t.dataset.note]; store.save(); });
// Nach Grössenänderung der Karte unten: Land wieder in den sichtbaren Bereich rücken
function refit(always) { if (!globe.focus || (!always && ui.querySelector('.fact.open'))) return; measure(); const g = globe.byId.get(globe.focus); const my = run; globe.flyTo(g.c, { deg: viewDeg(g), ms: 450 }).then(() => { if (my === run) globe.onSettle?.(); }); }
// iOS verschiebt den sichtbaren Bereich erst nach dem Einblenden der Tastatur, darum auch auf «scroll» hören
// Nur solange wirklich getippt wird: iOS meldet den alten Wert nach dem Schliessen noch eine Weile weiter.
// Die Weltkarte reagiert bewusst nie auf die Tastatur, denn iOS verschiebt den Bereich beim Tippen ständig.
const typing = () => !!vv && ui.contains(document.activeElement) && document.activeElement.matches('input,textarea');
function keyboard() {
  const on = typing(), shift = on ? Math.max(0, vv.offsetTop) : 0, st = document.documentElement.style;
  const open = on && innerHeight - vv.height > 80 && !document.activeElement.closest('.veil,.typing'); // nur für Felder in der Karte unten
  st.setProperty('--vt', shift + 'px'); st.setProperty('--kb', (open ? Math.max(0, innerHeight - vv.height - shift) : 0) + 'px');
}
// Kurz warten, bis das Drehen abgeschlossen ist
let layT;
function relayout() { clearTimeout(layT); const my = run; layT = setTimeout(() => { if (my === run) view?.(); }, 300); }
let size = [innerWidth, innerHeight];
addEventListener('resize', () => { const [w, h] = size; if (innerWidth === w && (typing() || Math.abs(innerHeight - h) < 60)) return; size = [innerWidth, innerHeight]; relayout(); });
vv?.addEventListener('resize', () => { keyboard(); scrollTo(0, 0); }); vv?.addEventListener('scroll', keyboard);
for (const t of ['focusin', 'focusout']) ui.addEventListener(t, () => setTimeout(keyboard));
document.addEventListener('gesturestart', e => e.preventDefault());
store.onError = () => toast('Speichern nicht möglich. Ist der private Modus aktiv?');

// Ein anderes Fenster hat gespeichert: Stand übernehmen. Ein laufender Test geht nur weiter, wenn er dort unverändert blieb.
function sync() {
  const id = store.me?.id; if (!globe || !store.sync()) return;
  if (store.me?.id !== id) return home();
  if (sess?.exam && sess.key && screen !== 'sum') { const t = store.me.tests[sess.key]; if (JSON.stringify(t) !== JSON.stringify(sess.state)) return home(); sess.state = t; }
  if (screen === 'home') home();
}
addEventListener('storage', sync); addEventListener('pageshow', sync); document.addEventListener('visibilitychange', () => { if (document.hidden) return; sync(); if (screen === 'home' && shownDay !== today()) home(); }); // neuer Tag: Fälliges neu zählen

// ---------- Start ----------
try {
  const r = await fetch('./geo.json'); if (!r.ok) throw new Error(r.status);
  globe = new Globe($('#globe'), await r.json());
  if (import.meta.env.DEV) window.__app = { globe, get sess() { return sess; }, get q() { return q; }, resolve, store, by, info, home };
  store.me ? home() : profiles();
} catch (e) { console.error(e); ui.innerHTML = '<section class="sheet glass"><h2>Die Karte konnte nicht geladen werden.</h2><p class="soft">Prüfe die Verbindung und öffne die App nochmals.</p></section>'; }
if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js');
navigator.storage?.persist?.();
