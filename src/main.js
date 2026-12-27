import '@fontsource-variable/figtree';
import './style.css';
import list from './countries.json';
import { Globe } from './globe.js';
import { store } from './store.js';
import { Session, answer, buildRound, dayOf, level, matchCapital, shuffle, NEW_PER_DAY } from './learn.js';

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
let globe, screen = '', sess = null, q = null, run = 0;
const pool = r => list.filter(c => r === 'welt' || c.continent === r);
const cardsOf = (me = store.me) => me[me.mode];
const ctxDeg = g => Math.max(by.get(g.id).continent === 'ozeanien' ? 14 : 5.5, Math.min(40, g.r * 1.7));
const today = () => dayOf();

// ---------- Rahmen ----------
function show(name, html) {
  globe?.setStyle(mapStyle());
  ui.className = 's-' + name + (screen === name ? ' same' : ''); screen = name; globe && (globe.onSettle = null); ui.innerHTML = html;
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
  measure(); globe.flyTo(REGIONS.welt.c, { deg: 90 }).then(ok => { if (ok && screen === 'profiles') globe.spin = .004; });
}

// ---------- Start ----------
function stats(r, me = store.me) {
  const p = pool(r), c = me[me.mode], t = today();
  return { total: p.length, known: p.filter(x => level(c[x.id]) >= 2).length, seen: p.filter(x => c[x.id]).length, due: p.filter(x => c[x.id]?.due <= t).length };
}
// Tageslimit für Neues gilt je Bereich, damit ein anderer Bereich immer spielbar bleibt
const newToday = (c, r) => pool(r).filter(x => c[x.id]?.born === today()).length;
function week(me) { const t = today(), mon = t - ((t + 3) % 7); return [0, 1, 2, 3, 4, 5, 6].map(i => ({ on: !!me.days[mon + i], now: mon + i === t, l: 'MDMDFSS'[i] })); }
function startLine() {
  const me = store.me, c = cardsOf(), s = stats(me.region), fresh = Math.min(s.total - s.seen, Math.max(0, NEW_PER_DAY - newToday(c, me.region)));
  return s.due ? `${s.due} zu wiederholen` : fresh || !s.seen ? 'Neues entdecken' : 'Freie Übung';
}
// Knopf für Neues: immer da, solange es im Bereich Ungesehenes gibt
const newName = () => (store.me.mode === 'land' ? 'Neue Länder' : 'Neue Hauptstädte');
function newButton() { const s = stats(store.me.region), n = s.total - s.seen; return `<button class="btn fresh" data-act="more" ${n ? '' : 'hidden'}>${newName()}<small>noch ${n}</small></button>`; }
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
function home() {
  const me = store.me; if (!me) return profiles();
  run++; sess = null; q = null; globe.clearLabels();
  const w = week(me), n = w.filter(d => d.on).length;
  show('home', `<header class="top bar">
    <button class="pill glass" data-act="profiles" aria-label="Profil wechseln">${avatar(me)}<b>${esc(me.name)}</b></button>
    <div class="pill glass week" role="img" aria-label="${n} von 4 Lerntagen diese Woche"><span>Woche</span>${[0, 1, 2, 3].map(i => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</div>
    <button class="round glass" data-act="settings" aria-label="Einstellungen">${icon('gear')}</button></header><div class="side">${toggle()}</div>
  <section class="sheet glass">
    <div class="seg" role="group" aria-label="Was lernen?"><button data-act="mode" data-v="land" aria-pressed="${me.mode === 'land'}">Länder</button><button data-act="mode" data-v="stadt" aria-pressed="${me.mode === 'stadt'}">Hauptstädte</button></div>
    <div class="rail" role="group" aria-label="Region">${Object.entries(REGIONS).map(([k, r]) => { const t = stats(k); return `<button class="tile ${k}" data-act="region" data-v="${k}" aria-pressed="${me.region === k}"><span class="ring" style="--s:${(t.seen / t.total * 100).toFixed(1)}%;--k:${(t.known / t.total * 100).toFixed(1)}%"><em>${t.known}</em></span><b>${r.name}</b><small>von ${t.total}</small></button>`; }).join('')}</div>
    <button class="btn primary big" data-act="start"><b>Runde starten</b><small>${startLine()}</small></button>${newButton()}
  </section>`);
  measure(); globe.interactive = true; globe.onTap = homeTap; homeMap();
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
  reveal(id, { [id]: COL.right });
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
  document.activeElement?.blur(); d.remove(); const m = ui.querySelector('.memo'); if (!m) return;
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
  const ids = buildRound(pool(me.region), c, today(), newToday(c, me.region), { extraNew, prefer: id => me.mode === 'stadt' && land[id]?.days ? 1 : 0 });
  sess = new Session(ids, id => !c[id]); sess.extraNew = extraNew; next();
  for (const id of ids) if (by.get(id).photo) new Image().src = './fotos/' + by.get(id).photo.file; // Bilder der Runde vorladen, auch für offline
}
function playTop(prompt, small) {
  return `<header class="top play ${prompt ? 'glass' : ''}"><div class="bar"><button class="round glass" data-act="quit" aria-label="Runde beenden">${icon('x')}</button><div class="prog glass" role="progressbar" aria-label="Fortschritt der Runde" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(sess.progress() * 100)}"><i style="width:${sess.progress() * 100}%"></i></div>${toggle()}</div>
  ${prompt ? `<div class="prompt"><small>${small}</small><h1>${prompt}</h1></div>` : ''}</header>`;
}
function next() {
  run++; const id = sess.next(); if (!id) return summary();
  const me = store.me, c = by.get(id), R = REGIONS[me.region]; q = { id, done: false };
  globe.clearLabels(); globe.pulse = null; globe.interactive = true;
  if (me.mode === 'land') {
    globe.active = me.region === 'welt' ? null : new Set(pool(me.region).map(x => x.id)); globe.fill = () => COL.base;
    show('ask', playTop(esc(c.name), 'Finde auf dem Globus') + `<button class="skip glass" data-act="skip">Weiss ich nicht</button>`);
    globe.setInset($('.top').getBoundingClientRect().bottom, 70); globe.onTap = askTap;
    if (me.region === 'welt') globe.flyTo([globe.lon, Math.max(-30, Math.min(35, globe.lat))], { R: globe.worldR(), ms: 700 });
    else globe.flyTo(R.c, { deg: R.deg, ms: 800 });
    say(`Finde auf dem Globus: ${c.name}`);
  } else {
    const card = me.stadt[id], g = globe.byId.get(id); globe.onTap = null; globe.active = null; globe.focus = id;
    globe.fill = k => (k === id ? COL.ask : COL.rest);
    let body;
    if (!card?.days) {
      const others = shuffle(list.filter(x => x.id !== id && x.continent === c.continent)).sort((a, b) => (b.sub === c.sub) - (a.sub === c.sub));
      q.options = shuffle([c, ...others.slice(0, 3)]);
      body = `<div class="opts">${q.options.map(o => `<button class="btn" data-act="opt" data-id="${o.id}">${esc(o.capital)}</button>`).join('')}</div>`;
    } else body = `<form data-form="city"><div class="row"><input name="city" aria-label="Hauptstadt" placeholder="Hauptstadt eintippen" autocomplete="off" autocorrect="off" autocapitalize="words" spellcheck="false" enterkeyhint="done"><button class="btn primary">Prüfen</button></div></form>`;
    show('ask', playTop() + `<section class="sheet glass"><div class="who">${flag(c, 'lg')}<div><p><span>Welche Hauptstadt gehört zu</span></p><h2>${esc(c.name)}</h2></div></div>${body}<button class="link" data-act="skip">Weiss ich nicht</button></section>`);
    measure(); globe.flyTo(g.c, { deg: Math.max(4, Math.min(45, g.r * 2.4)), ms: 900 }); say(`Welche Hauptstadt gehört zu: ${c.name}`);
  }
}
function askTap(x, y) {
  if (q.done) return; const h = globe.hit(x, y);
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
  if (!ok) detail = me.mode === 'land' ? (tapped ? `Angetippt: ${by.get(tapped).name}` : 'Hier liegt es.') : typed ? `Deine Antwort: ${typed}` : tapped ? `${by.get(tapped).capital} gehört zu: ${by.get(tapped).name}` : 'So heisst sie.';
  const verdict = `<div class="verdict ${ok ? 'ok' : 'no'}" ><b>${ok ? icon('check') + 'Richtig' : 'Noch nicht'}</b><span>${esc(ok ? '' : detail)}</span></div>`;
  show('reveal', playTop() + sheet(c, verdict, `<button class="btn primary" data-act="next">Weiter${icon('next')}</button>`));
  globe.onTap = null;
  const colors = { [id]: COL.right }; if (!ok && tapped && me.mode === 'land') colors[tapped] = COL.wrong;
  reveal(id, colors); say(`${ok ? 'Richtig' : 'Noch nicht. ' + detail}. ${c.name}, Hauptstadt ${c.capital}.`);
}
function summary() {
  const r = sess.results(), me = store.me, c = cardsOf(); if (!r.length) return home();
  const good = r.filter(x => x.first).length, s = stats(me.region);
  const quota = !s.due && newToday(c, me.region) >= NEW_PER_DAY && s.seen < s.total;
  const rows = [...r].sort((a, b) => a.first - b.first);
  globe.clearLabels(); globe.active = new Set(r.map(x => x.id)); globe.onTap = null;
  globe.fill = id => (r.find(x => x.id === id)?.first ? COL.known : COL.learn);
  show('sum', `<header class="top bar"><button class="round glass" data-act="home" aria-label="Schliessen">${icon('x')}</button>${toggle()}</header><section class="sheet glass"><h2>${good === r.length ? 'Alles gewusst!' : `${good} von ${r.length} auf Anhieb`}</h2>
  <p class="soft">${good === r.length ? 'Die Abstände bis zur nächsten Wiederholung werden länger.' : 'Was noch nicht sass, kommt morgen wieder.'}</p>
  <ul class="res">${rows.map(x => `<li><button data-act="info" data-id="${x.id}">${flag(by.get(x.id))}<b>${esc(by.get(x.id).name)}</b><small>${esc(by.get(x.id).capital)}</small><em class="${x.first ? 'ok' : 'no'}">${x.first ? 'gewusst' : 'kommt wieder'}</em></button></li>`).join('')}</ul>
  ${quota ? `<p class="soft">Für heute hast du ${NEW_PER_DAY} neue gesehen. Wiederholen bringt jetzt am meisten.</p>` : ''}
  <div class="row acts">${s.seen < s.total ? `<button class="btn" data-act="more">${newName()}</button>` : '<button class="btn" data-act="home">Fertig</button>'}<button class="btn primary" data-act="start">Nächste Runde</button></div></section>`);
  measure(); const R = REGIONS[me.region]; globe.flyTo(R.c, { deg: R.deg }); say(`${good} von ${r.length} auf Anhieb gewusst`);
}

// ---------- Einstellungen ----------
let killArmed = false;
function settings() {
  killArmed = false; globe.onTap = null;
  show('settings', `<header class="top bar"><button class="round glass" data-act="home" aria-label="Schliessen">${icon('x')}</button></header><section class="sheet glass"><h2>Einstellungen</h2>
  <p class="soft">Lernstand und Eselsbrücken liegen nur auf diesem Gerät. Eine Sicherung schützt sie, falls Safari die Daten löscht.</p>
  <div class="stack"><button class="btn" data-act="export">Sicherung speichern</button><button class="btn" data-act="import">Sicherung einlesen</button><button class="btn danger" data-act="kill">Profil «${esc(store.me.name)}» löschen</button></div>
  <details><summary>So lernt die App</summary><p>Falsches kommt nach vier anderen Ländern wieder und am nächsten Tag nochmals. Was du weisst, kommt in wachsenden Abständen: 1, 3, 7, 16, 35, 80 und 180 Tage. Als gelernt gilt, was du an drei verschiedenen Tagen richtig hattest.</p></details>
  <details><summary>Daten und Lizenzen</summary><p>Karte: Natural Earth (gemeinfrei). Satellitenbild: NASA Blue Marble (gemeinfrei), eingefärbt. Flaggen: flag-icons (MIT). Fotos: Wikimedia Commons, zugeschnitten; Urheber und Lizenz stehen beim Bild. Funfacts: geprüft mit Wikipedia. Schrift: Figtree (OFL). Länderliste: world-countries (ODbL). Die Karte zeigt Grenzen vereinfacht; umstrittene Gebiete folgen der UNO-Sicht. Kosovo, Palästina, Taiwan und der Vatikan werden als eigene Länder abgefragt.</p></details></section>`);
  measure();
}
async function doExport() {
  const f = new File([store.export()], `weltkenner-${new Date().toISOString().slice(0, 10)}.json`, { type: 'application/json' });
  try { if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [f] })) return await navigator.share({ files: [f] }); } catch (e) { if (e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function doImport() {
  const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json';
  i.onchange = async () => { try { const n = store.import(await i.files[0].text()); toast(`${n} ${n === 1 ? 'Profil' : 'Profile'} eingelesen.`); home(); } catch { toast('Diese Datei ist keine gültige Sicherung.'); } };
  i.click();
}

// ---------- Ereignisse ----------
const acts = {
  pick: b => { store.select(b.dataset.id); home(); }, profiles, home, settings, import: doImport, export: doExport,
  mode: b => { store.me.mode = b.dataset.v; store.save(); home(); }, region: b => setRegion(b.dataset.v),
  style: b => { const me = store.me; me.map = mapStyle() === 'karte' ? 'satellit' : 'karte'; store.save(); globe.setStyle(me.map); b.outerHTML = toggle(); ui.querySelector('[data-act=style]').focus({ preventScroll: true }); },
  start: () => start(), more: () => start(true), next, skip: () => resolve(false), quit: () => (sess?.results().length ? summary() : home()),
  opt: b => resolve(b.dataset.id === q.id, b.dataset.id === q.id ? null : b.dataset.id),
  info: b => info(b.dataset.id, summary), back: () => (back || home)(),
  fact: b => { const f = $('#fact'); f.hidden = !f.hidden; b.setAttribute('aria-expanded', !f.hidden); f.parentElement.classList.toggle('open', !f.hidden); if (!f.hidden) f.parentElement.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); },
  memo: b => memo(b.dataset.id),
  kill: b => { if (!killArmed) { killArmed = true; b.textContent = 'Wirklich löschen? Nochmals tippen'; return; } store.remove(store.me.id); store.me ? home() : profiles(); },
};
ui.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) acts[b.dataset.act](b); else if (e.target.classList.contains('veil')) closeMemo(); });
ui.addEventListener('keydown', e => { if (e.key === 'Escape') closeMemo(); });
ui.addEventListener('error', e => { if (e.target.closest?.('.tease')) e.target.remove(); }, true); // ohne Netz: Funfact ohne Bild
ui.addEventListener('submit', e => {
  e.preventDefault(); const f = e.target;
  if (f.dataset.form === 'new') { const n = f.name.value.trim(); if (n) { document.activeElement?.blur(); store.create(n, store.profiles.length); home(); } }
  if (f.dataset.form === 'memo') closeMemo();
  if (f.dataset.form === 'city') {
    const v = f.city.value.trim(); if (!v) return; const c = by.get(q.id); document.activeElement?.blur();
    resolve(matchCapital(v, [c.capital, ...c.alias], list.filter(x => x.id !== c.id && !c.alias.includes(x.capital)).map(x => x.capital)), null, v);
  }
});
ui.addEventListener('input', e => { const t = e.target; if (!t.dataset.note) return; const n = store.me.notes; if (t.value.trim()) n[t.dataset.note] = t.value; else delete n[t.dataset.note]; store.save(); });
// Nach Grössenänderung der Karte unten: Land wieder in den sichtbaren Bereich rücken
function refit() { if (!globe.focus || ui.querySelector('.fact.open')) return; measure(); const g = globe.byId.get(globe.focus); const my = run; globe.flyTo(g.c, { deg: viewDeg(g), ms: 450 }).then(() => { if (my === run) globe.onSettle?.(); }); }
const vv = window.visualViewport;
// iOS verschiebt den sichtbaren Bereich erst nach dem Einblenden der Tastatur, darum auch auf «scroll» hören
function keyboard() {
  const kb = Math.max(0, innerHeight - vv.height - vv.offsetTop), st = document.documentElement.style;
  st.setProperty('--kb', (kb > 80 ? kb : 0) + 'px'); st.setProperty('--vt', Math.max(0, vv.offsetTop) + 'px');
}
vv?.addEventListener('resize', () => { keyboard(); scrollTo(0, 0); }); vv?.addEventListener('scroll', keyboard);
document.addEventListener('gesturestart', e => e.preventDefault());
store.onError = () => toast('Speichern nicht möglich. Ist der private Modus aktiv?');

// ---------- Start ----------
try {
  const r = await fetch('./geo.json'); if (!r.ok) throw new Error(r.status);
  globe = new Globe($('#globe'), await r.json());
  if (import.meta.env.DEV) window.__app = { globe, get sess() { return sess; }, get q() { return q; }, resolve, store, by, info, home };
  store.me ? home() : profiles();
} catch (e) { console.error(e); ui.innerHTML = '<section class="sheet glass"><h2>Die Karte konnte nicht geladen werden.</h2><p class="soft">Prüfe die Verbindung und öffne die App nochmals.</p></section>'; }
if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js');
navigator.storage?.persist?.();
