// Profile, Lernstand und Eselsbrücken. Alles bleibt auf dem Gerät (localStorage).
const KEY = 'weltkenner.v1';
const fresh = () => ({ v: 1, active: null, profiles: [] });
const obj = o => o && typeof o === 'object' && !Array.isArray(o); // muss vor dem Laden stehen, upgrade() braucht es
let db = null, raw = null;
try { raw = localStorage.getItem(KEY); const x = JSON.parse(raw); if (valid(x)) db = upgrade(x); } catch { /* unten */ }
if (!db) { // Unlesbares nie stillschweigend überschreiben, sondern als Kopie behalten
  if (raw) try { localStorage.setItem(KEY + '.kopie', raw); } catch { /* kein Platz */ }
  db = fresh();
}
// Seit Version 1 dazugekommene Felder in alten Profilen und Sicherungen ergänzen
function upgrade(x) {
  for (const p of x.profiles) {
    if (!obj(p.nenn)) p.nenn = {};
    if (!['land', 'nenn', 'stadt'].includes(p.mode)) p.mode = 'land';
    if (!['welt', 'europa', 'afrika', 'asien', 'nordamerika', 'suedamerika', 'ozeanien'].includes(p.region)) p.region = 'europa';
    if (!obj(p.tests)) p.tests = {}; if (!obj(p.best)) p.best = {};
    for (const [k, t] of Object.entries(p.tests)) if (!obj(t) || !Array.isArray(t.left) || !obj(t.res)) delete p.tests[k];
    for (const [k, n] of Object.entries(p.best)) if (!Number.isFinite(n)) delete p.best[k];
  }
  return x;
}
function valid(x) {
  return x && x.v === 1 && Array.isArray(x.profiles) && x.profiles.every(p => p && typeof p.id === 'string' && typeof p.name === 'string' && typeof p.color === 'number'
    && ['land', 'stadt', 'notes', 'days'].every(k => p[k] && typeof p[k] === 'object')
    && [p.land, p.stadt, p.nenn ?? {}].every(m => Object.values(m).every(c => c && ['s', 'due', 'lapses', 'days', 'last'].every(k => Number.isFinite(c[k]))))
    && Object.values(p.notes).every(n => typeof n === 'string'));
}
// raw ist immer der Text, der zuletzt gelesen oder geschrieben wurde
function write() { try { const t = JSON.stringify(db); localStorage.setItem(KEY, t); raw = t; return true; } catch { return false; } }
export const store = {
  onError: null,
  get profiles() { return db.profiles; },
  get me() { return db.profiles.find(p => p.id === db.active) || null; },
  save() { if (write()) return true; this.onError?.(); return false; },
  // Hat ein anderes Fenster gespeichert, dessen Stand übernehmen, statt ihn beim nächsten Speichern zu überschreiben.
  // Das hier gewählte Profil bleibt gewählt. Liefert true, wenn sich etwas geändert hat.
  sync() {
    try {
      const now = localStorage.getItem(KEY); if (!now || now === raw) return false;
      const x = JSON.parse(now); if (!valid(x)) return false;
      const id = db.active; db = upgrade(x); raw = now; if (db.profiles.some(p => p.id === id)) db.active = id; return true;
    } catch { return false; }
  },
  create(name, color) {
    const p = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name, color, land: {}, stadt: {}, nenn: {}, tests: {}, best: {}, notes: {}, days: {}, mode: 'land', region: 'europa' };
    db.profiles.push(p); db.active = p.id; this.save(); return p;
  },
  select(id) { db.active = id; this.save(); },
  remove(id) { db.profiles = db.profiles.filter(p => p.id !== id); if (db.active === id) db.active = db.profiles[0]?.id ?? null; this.save(); },
  export() { return JSON.stringify(db); },
  // Bestehende Profile bleiben erhalten; gleiche Profile werden durch die Sicherung ersetzt.
  // Danach ist ein Profil aus der Sicherung gewählt. Lässt sich nichts speichern, bleibt alles beim Alten.
  import(text) {
    const x = JSON.parse(text); if (!valid(x) || !x.profiles.length) throw new Error('ungültig'); upgrade(x);
    this.sync(); const old = db, has = id => x.profiles.some(p => p.id === id), profiles = [...db.profiles];
    for (const p of x.profiles) { const i = profiles.findIndex(q => q.id === p.id); if (i < 0) profiles.push(p); else profiles[i] = p; }
    db = { ...db, profiles, active: has(db.active) ? db.active : has(x.active) ? x.active : x.profiles[0].id };
    if (!write()) { db = old; throw new Error('speichern'); }
    return x.profiles.length;
  },
};
