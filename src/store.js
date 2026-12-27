// Profile, Lernstand und Eselsbrücken. Alles bleibt auf dem Gerät (localStorage).
const KEY = 'weltkenner.v1';
const fresh = () => ({ v: 1, active: null, profiles: [] });
let db;
try { const x = JSON.parse(localStorage.getItem(KEY)); db = valid(x) ? x : fresh(); } catch { db = fresh(); }
function valid(x) {
  return x && x.v === 1 && Array.isArray(x.profiles) && x.profiles.every(p => p && typeof p.id === 'string' && typeof p.name === 'string' && typeof p.color === 'number'
    && ['land', 'stadt', 'notes', 'days'].every(k => p[k] && typeof p[k] === 'object')
    && [p.land, p.stadt].every(m => Object.values(m).every(c => c && ['s', 'due', 'lapses', 'days', 'last'].every(k => Number.isFinite(c[k]))))
    && Object.values(p.notes).every(n => typeof n === 'string'));
}
export const store = {
  onError: null,
  get profiles() { return db.profiles; },
  get me() { return db.profiles.find(p => p.id === db.active) || null; },
  save() { try { localStorage.setItem(KEY, JSON.stringify(db)); return true; } catch { this.onError?.(); return false; } },
  create(name, color) {
    const p = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name, color, land: {}, stadt: {}, notes: {}, days: {}, mode: 'land', region: 'europa' };
    db.profiles.push(p); db.active = p.id; this.save(); return p;
  },
  select(id) { db.active = id; this.save(); },
  remove(id) { db.profiles = db.profiles.filter(p => p.id !== id); if (db.active === id) db.active = db.profiles[0]?.id ?? null; this.save(); },
  export() { return JSON.stringify(db); },
  // Bestehende Profile bleiben erhalten; gleiche Profile werden durch die Sicherung ersetzt.
  import(text) {
    const x = JSON.parse(text); if (!valid(x) || !x.profiles.length) throw new Error('ungültig');
    for (const p of x.profiles) { const i = db.profiles.findIndex(q => q.id === p.id); if (i < 0) db.profiles.push(p); else db.profiles[i] = p; }
    if (!this.me) db.active = x.profiles[0].id; this.save(); return x.profiles.length;
  },
};
