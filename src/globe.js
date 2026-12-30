// Eigener Globus auf Canvas: orthografische Projektion, drei Detailstufen, Antippen, Beschriftung.
import { Earth } from './earth.js';
const RAD = Math.PI / 180, TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const unit = (lon, lat) => {
  const c = Math.cos(lat * RAD);
  return [c * Math.cos(lon * RAD), c * Math.sin(lon * RAD), Math.sin(lat * RAD)];
};
const wrap = l => ((l + 180) % 360 + 360) % 360 - 180;
export const angle = (a, b) => {
  const u = unit(...a), v = unit(...b);
  return Math.acos(clamp(u[0] * v[0] + u[1] * v[1] + u[2] * v[2], -1, 1)) / RAD;
};
// Zwei Kartenstile. tint: Bedeutung -> Farbe über der Landfläche
// Palette: Gelb #ffd702, Türkis #13a7a8, Nebel #e0e9e4, Orange #fe6539, Pfirsich #ffdecc
const THEMES = {
  satellit: {
    sea: ['#3cbcbb', '#0b6b70'], land: '#8c9a7c', lake: '#2a9c9e', coast: 'rgba(190,245,240,.16)', dim: 'rgba(8,44,48,.56)',
    off: 'rgba(255,255,255,.2)', seam: 'rgba(6,36,40,.2)', line: a => `rgba(255,255,255,${a ? .42 : .6})`, focus: '255,255,255', dot: '#fff', shade: 'rgba(255,255,255,.26)',
    tint: { learn: 'rgba(255,215,2,.62)', known: 'rgba(46,170,96,.7)', firm: 'rgba(46,170,96,.92)', right: 'rgba(255,215,2,.86)', wrong: 'rgba(254,101,57,.84)', near: 'rgba(255,222,204,.36)', rest: 'rgba(8,44,48,.46)', ask: 'rgba(255,215,2,.86)' },
    ink: { target: '#0d3236', neighbor: '#fff', neighborS: '#fff', other: 'rgba(255,255,255,.7)', city: '#0d3236', water: '#c4f3ef', lake: '#d2f7f4' },
    glow: [['rgba(3,28,32,.55)', 12, 0], ['rgba(3,28,32,.5)', 4, 1]],
  },
  karte: {
    sea: ['#5cc4c3', '#13a7a8'], land: '#e0e9e4', lake: '#4fbfbf', coast: 'rgba(255,255,255,.3)', dim: 'rgba(96,190,189,.6)',
    off: 'rgba(255,255,255,.55)', seam: 'rgba(255,255,255,.45)', line: a => `rgba(13,50,54,${a ? .42 : .55})`, focus: '13,50,54', dot: '#0d3236', shade: 'rgba(13,50,54,.18)',
    tint: { learn: 'rgba(255,215,2,.9)', known: 'rgba(26,128,69,.72)', firm: 'rgba(26,128,69,.96)', right: '#ffd702', wrong: '#fe6539', near: '#ffdecc', rest: 'rgba(150,208,205,.45)', ask: '#ffd702' },
    ink: { target: '#0d3236', neighbor: '#0d3236', neighborS: '#0d3236', other: 'rgba(13,50,54,.68)', city: '#0d3236', water: '#07464b', lake: '#0b6a70' },
    glow: [['rgba(255,255,255,.5)', 9, 0]],
  },
};
// Proxima Nova liegt nur lokal vor (nicht im Repo). Ohne sie: Figtree, Versalien kleiner, da kein schmaler Schnitt
const PRO = Object.keys(import.meta.glob('./proxima.css', { eager: true })).length > 0, CAP = PRO ? 1 : .84;
const FACE = PRO ? '"Proxima Nova", system-ui, sans-serif' : '"Figtree Variable", system-ui, sans-serif', COND = PRO ? '"Proxima Nova Condensed", system-ui, sans-serif' : FACE;
const COND_KINDS = new Set(['target', 'neighbor', 'neighborS', 'other']);
const MAX_R = 40000, LOUPE_R = 9000;

// Ausweichplätze in Pixeln rund um ein Land, von nah nach fern
const LEAD = [26, 40, 56, 74, 94, 118, 145].flatMap(r => Array.from({ length: 16 }, (_, i) => [Math.cos(i * TAU / 16) * r, Math.sin(i * TAU / 16) * r]));

function makeRing(flat, stride) {
  const lods = [];
  let seam = false;
  for (let level = 0; level < 3; level++) {
    const out = [];
    for (let i = 0; i < flat.length; i += stride) {
      if (stride === 3 && flat[i + 2] > level) continue;
      out.push(...unit(flat[i], flat[i + 1]));
      if (Math.abs(flat[i]) > 179.98) seam = true;
    }
    lods.push(out.length >= 12 ? new Float32Array(out) : null);
  }
  return { lods, seam };
}
function makePoly(rings, stride) {
  const r = rings.map(f => makeRing(f, stride));
  const pts = r[0].lods[2];
  if (!pts) return null;
  let x = 0, y = 0, z = 0;
  for (let i = 0; i < pts.length; i += 3) { x += pts[i]; y += pts[i + 1]; z += pts[i + 2]; }
  const n = Math.hypot(x, y, z) || 1, c = [x / n, y / n, z / n];
  let min = 1;
  for (let i = 0; i < pts.length; i += 3) min = Math.min(min, pts[i] * c[0] + pts[i + 1] * c[1] + pts[i + 2] * c[2]);
  return { rings: r, c, ang: Math.acos(clamp(min, -1, 1)) };
}

export class Globe {
  constructor(canvas, geo) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.countries = geo.countries.map((c, i) => ({
      ...c, i, polys: c.shape.map(p => makePoly(p, 3)).filter(Boolean),
      km: Math.sqrt(c.area), u: unit(...c.l),
    }));
    this.byId = new Map(this.countries.map(c => [c.id, c]));
    this.others = geo.others.map(o => ({ name: o.name, polys: o.shape.map(p => makePoly(p, 3)).filter(Boolean) }));
    this.lakes = geo.lakes.map(l => makePoly(l, 2)).filter(Boolean);
    this.lon = 12; this.lat = 25; this.R = 160;
    this.inset = { top: 0, bottom: 0 };
    this.style = 'karte'; this.sprites = new Map();
    // Beschriftung erst mit geladener Schrift zeichnen und zwischenspeichern
    Promise.all([`400 15px ${FACE}`, `700 15px ${FACE}`, `700 15px ${COND}`].map(f => document.fonts.load(f, 'Aäő'))).catch(() => {}).then(() => { this.sprites.clear(); this.dirty = true; });
    this.fill = () => null;      // Name eines Farbtons (THEMES.tint) oder null
    this.earth = new Earth(() => { this.dirty = true; });
    this.active = null;          // Set der spielbaren Länder oder null (alle)
    this.markers = true;
    this.labels = []; this.labelAlpha = 0;
    this.capital = null; this.pulse = null;
    this.spin = 0; this.interactive = true;
    this.onTap = null; this.onSettle = null; this.placed = new Set();
    this.dirty = true; this.dpr = Math.min(window.devicePixelRatio || 1, 3);
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)');
    this.#gestures();
    new ResizeObserver(() => this.resize()).observe(canvas);
    this.resize();
    const loop = t => { this.#tick(t); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }

  resize() {
    const r = this.canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const first = !this.W;
    this.W = r.width; this.H = r.height;
    this.canvas.width = Math.round(this.W * this.dpr);
    this.canvas.height = Math.round(this.H * this.dpr);
    if (first) { this.cy = this.H / 2; this.R = this.worldR(); }
    this.dirty = true;
  }
  // Freier Platz für den Globus. Nie unter 140: Bei offener Tastatur bliebe sonst nichts übrig und der Radius würde ungültig
  get room() { return Math.max(140, Math.min(this.W, this.H - this.inset.top - this.inset.bottom)); }
  worldR() { return this.room * .46; }
  targetCy() { return (this.inset.top + this.H - this.inset.bottom) / 2; }
  setInset(top, bottom) { this.inset = { top, bottom }; }
  setStyle(s) { this.style = THEMES[s] ? s : 'satellit'; this.dirty = true; }
  get theme() { return THEMES[this.style]; }
  invalidate() { this.dirty = true; }

  // ---------- Kamera ----------
  radiusFor(deg) {
    const half = this.room / 2;
    return clamp(half * .94 / Math.sin(Math.min(deg, 85) * RAD), this.worldR() * .9, MAX_R);
  }
  flyTo([lon, lat], { deg, R, ms = 1100 } = {}) {
    if (![this.lon, this.lat, this.R, this.cy].every(Number.isFinite)) { this.lon = lon; this.lat = 0; this.R = this.worldR(); this.cy = this.targetCy(); } // nie in einem kaputten Zustand hängen bleiben
    this.lon = wrap(this.lon); // nach langem Drehen von selbst sonst eine Extrarunde
    const to = { lon, lat: clamp(lat, -78, 78), R: R ?? this.radiusFor(deg ?? 90), cy: this.targetCy() };
    const from = { lon: this.lon, lat: this.lat, R: this.R, cy: this.cy };
    const dl = wrap(to.lon - from.lon);
    this.vel = null; this.spin = 0;
    const dist = angle([from.lon, from.lat], [to.lon, to.lat]);
    // Bei weiten Flügen kurz herauszoomen, damit man die Orientierung behält
    const dip = clamp(dist / 60, 0, 1) * Math.max(0, Math.log(Math.min(from.R, to.R) / this.worldR())) * .9;
    if (this.reduced.matches) ms = 0;
    return new Promise(res => {
      this.anim?.res(false);
      this.anim = { t0: performance.now(), ms, res, step: k => {
        const e = ease(k);
        this.lon = from.lon + dl * e; this.lat = from.lat + (to.lat - from.lat) * e;
        this.R = Math.exp(Math.log(from.R) + (Math.log(to.R) - Math.log(from.R)) * e - dip * Math.sin(Math.PI * e));
        this.cy = from.cy + (to.cy - from.cy) * e;
      } };
    });
  }
  #tick(now) {
    const raw = now - (this.last || now), dt = Math.min(50, raw); this.last = now;
    // Auf langsamen Geräten feiner Schärfeverlust statt Ruckeln
    if ((this.anim || this.vel) && this.dpr > 2 && raw > 0 && raw < 100) {
      this.slow = (this.slow ?? 16) * .92 + raw * .08; this.slowN = (this.slowN || 0) + 1;
      if (this.slowN > 30 && this.slow > 27) { this.dpr = 2; this.resize(); }
    }
    if (this.anim) {
      const a = this.anim, k = a.ms ? clamp((now - a.t0) / a.ms, 0, 1) : 1;
      a.step(k); this.dirty = true;
      if (k === 1) { this.anim = null; a.res(true); }
    } else if (this.vel) {
      this.#pan(this.vel[0] * dt, this.vel[1] * dt);
      const f = Math.pow(.994, dt); this.vel[0] *= f; this.vel[1] *= f;
      if (Math.hypot(...this.vel) < .01) this.vel = null;
    } else if (this.spin && !this.reduced.matches) { this.lon += this.spin * dt; this.dirty = true; }
    if (this.fade) {
      const k = clamp((now - this.fade) / 380, 0, 1); this.labelAlpha = k; this.dirty = true;
      if (k === 1) this.fade = 0;
    }
    if (this.moved && !this.anim && !this.vel && !this.held && now - this.moved > 90) { this.moved = 0; this.onSettle?.(); }
    if (this.pulse) this.dirty = true;
    if (this.dirty && this.W) { this.dirty = false; this.draw(now); }
  }
  #pan(dx, dy) {
    this.moved = performance.now();
    this.lon -= dx / (this.R * Math.max(.25, Math.cos(this.lat * RAD))) / RAD;
    this.lat = clamp(this.lat + dy / this.R / RAD, -85, 85);
    this.dirty = true;
  }
  zoomBy(f, x = this.W / 2, y = this.cy) {
    this.moved = performance.now();
    const R = clamp(this.R * f, this.worldR() * .8, MAX_R);
    const before = this.invert(x, y); this.R = R;
    if (before) { const p = this.invert(x, y); if (p) {
      this.lon += wrap(before[0] - p[0]); this.lat = clamp(this.lat + before[1] - p[1], -85, 85);
    } }
    this.dirty = true;
  }
  #gestures() {
    const el = this.canvas, ps = new Map(); let start, moved, lastT, multi;
    const pos = e => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    el.addEventListener('pointerdown', e => {
      if (!this.interactive) return;
      try { el.setPointerCapture(e.pointerId); } catch { /* synthetisches Ereignis */ }
      ps.set(e.pointerId, pos(e)); this.vel = null; this.spin = 0; this.held = true;
      if (this.anim) { this.anim.res(false); this.anim = null; }
      if (ps.size === 1) { start = pos(e); moved = false; multi = false; } else multi = true;
      lastT = performance.now();
    });
    el.addEventListener('pointermove', e => {
      const o = ps.get(e.pointerId); if (!o) return;
      const p = pos(e), now = performance.now();
      if (ps.size === 1) {
        if (!moved && Math.hypot(p[0] - start[0], p[1] - start[1]) < 8) return;
        if (!moved) { moved = true; ps.set(e.pointerId, p); lastT = now; return; }
        const dx = p[0] - o[0], dy = p[1] - o[1]; this.#pan(dx, dy);
        const dt = Math.max(1, now - lastT), v = this.vel_ || [0, 0];
        this.vel_ = [v[0] * .6 + dx / dt * .4, v[1] * .6 + dy / dt * .4]; lastT = now;
      } else {
        const q = [...ps.entries()].find(([id]) => id !== e.pointerId)[1];
        const d0 = Math.hypot(o[0] - q[0], o[1] - q[1]), d1 = Math.hypot(p[0] - q[0], p[1] - q[1]);
        this.#pan((p[0] - o[0]) / 2, (p[1] - o[1]) / 2);
        if (d0 > 10) this.zoomBy(d1 / d0, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
      }
      ps.set(e.pointerId, p);
    });
    const up = e => {
      if (!ps.delete(e.pointerId) || ps.size) return; this.held = false;
      if (e.type === 'pointerup' && !moved && !multi) this.onTap?.(...pos(e));
      else if (moved && !multi && performance.now() - lastT < 60 && this.vel_) this.vel = this.vel_.map(v => clamp(v, -2.5, 2.5));
      this.vel_ = null;
    };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', e => { if (!this.interactive) return; e.preventDefault(); this.anim?.res(false); this.anim = null; this.zoomBy(Math.exp(-e.deltaY * .0022), ...pos(e)); }, { passive: false });
  }

  // ---------- Projektion ----------
  #matrix() {
    const l = this.lon * RAD, f = this.lat * RAD, sl = Math.sin(l), cl = Math.cos(l), sf = Math.sin(f), cf = Math.cos(f);
    this.m = [-sl, cl, 0, -sf * cl, -sf * sl, cf, cf * cl, cf * sl, sf];
  }
  project(u) {
    const m = this.m;
    return [this.W / 2 + this.R * (m[0] * u[0] + m[1] * u[1]), this.cy - this.R * (m[3] * u[0] + m[4] * u[1] + m[5] * u[2]), m[6] * u[0] + m[7] * u[1] + m[8] * u[2]];
  }
  invert(x, y) {
    this.#matrix();
    const a = (x - this.W / 2) / this.R, b = (this.cy - y) / this.R, r = a * a + b * b;
    if (r > 1) return null;
    const c = Math.sqrt(1 - r), m = this.m;
    const X = m[0] * a + m[3] * b + m[6] * c, Y = m[1] * a + m[4] * b + m[7] * c, Z = m[5] * b + m[8] * c;
    return [Math.atan2(Y, X) / RAD, Math.asin(clamp(Z, -1, 1)) / RAD];
  }
  lod() { return this.R < 420 ? 0 : this.R < 1900 ? 1 : 2; }
  #visible(p, pad = 0) {
    const [x, y, z] = this.project(p.c), s = Math.sin(Math.min(p.ang, Math.PI / 2)) * this.R + 4 + pad;
    if (z < -Math.sin(Math.min(p.ang, Math.PI / 2))) return false;
    if (p.ang > 1) return true;
    return x + s > 0 && x - s < this.W && y + s > 0 && y - s < this.H;
  }
  // Punkte hinter dem Horizont werden auf den Rand gezogen
  #trace(ctx, pts, close = true, skipSeam = false) {
    const m = this.m, R = this.R, cx = this.W / 2, cy = this.cy;
    let pen = false, prevSeam = false;
    for (let i = 0; i < pts.length; i += 3) {
      const X = pts[i], Y = pts[i + 1], Z = pts[i + 2];
      let a = m[0] * X + m[1] * Y, b = m[3] * X + m[4] * Y + m[5] * Z;
      const c = m[6] * X + m[7] * Y + m[8] * Z;
      if (c < 0) { const h = Math.hypot(a, b) || 1; a /= h; b /= h; }
      const seam = skipSeam && Math.abs(Y) < 4e-4 && X < 0;
      if (!pen || (seam && prevSeam)) ctx.moveTo(cx + a * R, cy - b * R); else ctx.lineTo(cx + a * R, cy - b * R);
      pen = true; prevSeam = seam;
    }
    if (close) ctx.closePath();
  }
  #path(ctx, polys, l) {
    const seams = [];
    for (const p of polys) {
      if (!this.#visible(p)) continue;
      for (const r of p.rings) { const pts = r.lods[l]; if (pts) { this.#trace(ctx, pts); if (r.seam) seams.push(pts); } }
    }
    return seams;
  }

  // ---------- Zeichnen ----------
  isActive(c) { return !this.active || this.active.has(c.id); }
  pxSize(c) { return c.km / 6371 * this.R; }
  needsMarker(c) { return this.markers && this.pxSize(c) < (this.R < 420 ? 3.4 : 9); }
  draw(now = 0) {
    const { ctx, W, H, R, cy } = this, cx = W / 2, sat = this.earth.ready, T = this.theme;
    this.#matrix();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const corner = Math.hypot(cx, Math.max(cy, H - cy));
    if (R < corner) { this.#halo(ctx, cx, cy); }
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.clip();
    if (sat) { this.earth.render(W, H, cy, R, this.m, Math.min(this.dpr, 1.5), this.style === 'karte'); ctx.imageSmoothingQuality = 'high'; this.earth.blit(ctx, 0, W, H); }
    else {
      const o = ctx.createRadialGradient(cx - R * .35, cy - R * .45, R * .05, cx, cy, R);
      o.addColorStop(0, T.sea[0]); o.addColorStop(1, T.sea[1]); ctx.fillStyle = o; ctx.fillRect(0, 0, W, H);
    }

    // Pfade: aktiv, inaktiv; Datumsgrenze wird gefüllt, aber nicht als Grenze gezeichnet
    const l = this.lod(), line = [new Path2D(), new Path2D()], area = new Path2D(), dim = new Path2D(), tint = new Map();
    const add = (c, polys, on, color) => {
      for (const p of polys) {
        if (!this.#visible(p, 6)) continue;
        for (const r of p.rings) {
          const pts = r.lods[l]; if (!pts) continue;
          this.#trace(area, pts); this.#trace(line[on], pts, !r.seam, r.seam);
          if (!on) this.#trace(dim, pts);
          if (color) { if (!tint.has(color)) tint.set(color, new Path2D()); this.#trace(tint.get(color), pts); }
        }
      }
    };
    for (const t of this.others) add(null, t.polys, 0);
    for (const c of this.countries) { const on = this.isActive(c); add(c, c.polys, on ? 1 : 0, on && T.tint[this.fill(c.id)]); }
    ctx.lineJoin = 'round';
    // weicher Küstenschimmer
    ctx.strokeStyle = T.coast;
    for (const w of R < 420 ? [3] : [9, 4]) { ctx.lineWidth = w; ctx.stroke(line[0]); ctx.stroke(line[1]); }
    if (sat) { ctx.save(); ctx.clip(area, 'evenodd'); this.earth.blit(ctx, 1, W, H); ctx.restore(); }
    else { ctx.fillStyle = T.land; ctx.fill(area, 'evenodd'); }
    if (R > 260) {
      const lk = new Path2D(); this.#path(lk, this.lakes, l);
      ctx.fillStyle = T.lake; ctx.fill(lk, 'evenodd');
    }
    if (this.active) { ctx.fillStyle = T.dim; ctx.fill(dim, 'evenodd'); }
    for (const [color, p] of tint) { ctx.fillStyle = color; ctx.fill(p, 'evenodd'); }
    const far = R < 420;
    ctx.strokeStyle = T.off; ctx.lineWidth = far ? .5 : .8; ctx.stroke(line[0]);
    // dunkler Saum unter heller Linie: auf Wüste wie auf Wald gut sichtbar
    ctx.strokeStyle = T.seam; ctx.lineWidth = far ? 1.5 : 2.8; ctx.stroke(line[1]);
    ctx.strokeStyle = T.line(far); ctx.lineWidth = this.style === 'karte' ? (far ? .45 : .8) : far ? .5 : .85; ctx.stroke(line[1]);
    if (this.focus) {
      const f = new Path2D();
      for (const p of this.byId.get(this.focus).polys) if (this.#visible(p, 12)) for (const r of p.rings) { const pts = r.lods[l]; if (pts) this.#trace(f, pts, !r.seam, r.seam); }
      for (const [w, a] of [[16, .08], [9, .14], [4, .22], [1.5, 1]]) { ctx.strokeStyle = `rgba(${a < 1 ? '255,255,255' : T.focus},${a})`; ctx.lineWidth = w; ctx.stroke(f); }
    }
    ctx.restore();
    if (R < corner) { // feiner Lichtrand der Atmosphäre
      const g = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
      g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(.45, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,.15)');
      ctx.strokeStyle = g; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.stroke();
    }

    for (const c of this.countries) {
      if (!this.isActive(c) || !this.needsMarker(c)) continue;
      const [x, y, z] = this.project(c.u);
      if (z < .05 || x < -20 || x > W + 20 || y < -20 || y > H + 20) continue;
      const big = this.focus === c.id, color = T.tint[this.fill(c.id)];
      const tone = color && this.fill(c.id) !== 'near' && this.fill(c.id) !== 'rest' ? color.replace(/,[\d.]+\)$/, ',1)') : T.dot, r = big ? 7 : far ? 2.1 : 3.4;
      ctx.beginPath(); ctx.arc(x, y, big ? 14 : far ? 4.6 : 8.5, 0, TAU); ctx.fillStyle = T.shade; ctx.fill();
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = tone; ctx.fill();
    }
    if (this.pulse) this.#pulse(ctx, now);
    if (this.labels.length || this.capital) this.#labels(ctx);
  }
  #halo(ctx, cx, cy) {
    // weicher Schatten unter der Kugel, sie schwebt über hellem Grund
    const R = this.R, y = cy + R * .07, g = ctx.createRadialGradient(cx, y, R * .9, cx, y, R * 1.2);
    g.addColorStop(0, 'rgba(9,92,96,.42)'); g.addColorStop(.35, 'rgba(9,92,96,.17)'); g.addColorStop(1, 'rgba(9,92,96,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, y, R * 1.2, 0, TAU); ctx.fill();
  }
  #pulse(ctx, now) {
    const c = this.byId.get(this.pulse.id), [x, y, z] = this.project(c.u), t = (now - this.pulse.t0) / 900;
    if (t > 2 || z < 0) { if (t > 2) this.pulse = null; return; }
    const k = Math.max(0, t) % 1, r0 = clamp(this.pxSize(c) / 2, 10, 90);
    ctx.beginPath(); ctx.arc(x, y, r0 + k * 46, 0, TAU); ctx.strokeStyle = `rgba(${this.theme.focus},${(1 - k) * .8})`; ctx.lineWidth = 3; ctx.stroke();
  }

  // ---------- Beschriftung ----------
  clearLabels() { this.labels = []; this.capital = null; this.focus = null; this.fade = 0; this.labelAlpha = 0; this.dirty = true; }
  // Sichtbarste Stelle jedes Landes im aktuellen Ausschnitt, über ein kleines Farb-Kodierbild
  spots() {
    this.#matrix();
    const s = 6, w = Math.ceil(this.W / s), h = Math.ceil(this.H / s), cv = document.createElement('canvas');
    cv.width = w; cv.height = h; const x = cv.getContext('2d', { willReadFrequently: true });
    x.setTransform(1 / s, 0, 0, 1 / s, 0, 0);
    for (const c of this.countries) { x.beginPath(); this.#path(x, c.polys, Math.min(1, this.lod())); x.fillStyle = `rgb(${c.i + 1},${(c.i * 7) % 251},${(c.i * 13) % 241})`; x.fill('evenodd'); }
    const d = x.getImageData(0, 0, w, h).data, id = new Int16Array(w * h).fill(-1), dist = new Uint8Array(w * h);
    const y0 = this.inset.top / s + 1, y1 = (this.H - this.inset.bottom) / s - 2;
    for (let i = 0; i < w * h; i++) { const n = d[i * 4] - 1; if (n >= 0 && d[i * 4 + 3] === 255 && d[i * 4 + 1] === (n * 7) % 251 && d[i * 4 + 2] === (n * 13) % 241) id[i] = n; }
    const at = (a, b) => (a < 0 || a >= w || b < y0 || b >= y1 ? -2 : id[b * w + a]);
    const best = new Map();
    for (let b = Math.ceil(y0); b < y1; b++) for (let a = 1; a < w - 1; a++) {
      const n = id[b * w + a]; if (n < 0) continue; let k = 1;
      for (; k < 14; k++) if (at(a - k * 1.6 | 0, b) !== n || at(a + k * 1.6 | 0, b) !== n || at(a, b - k) !== n || at(a, b + k) !== n) break;
      const o = best.get(n); if (!o || k > o.k) best.set(n, { k, x: a * s + s / 2, y: b * s + s / 2, n: 1, sx: a, sy: b });
      else if (k === o.k) { o.sx += a; o.sy += b; o.n++; }
    }
    const out = new Map();
    for (const [n, o] of best) {
      const ma = Math.round(o.sx / o.n), mb = Math.round(o.sy / o.n); // Mitte gleich guter Stellen, falls sie im Land liegt
      const p = id[mb * w + ma] === n ? [ma * s + s / 2, mb * s + s / 2] : [o.x, o.y];
      const ll = this.invert(...p); if (ll) out.set(this.countries[n].id, { ll, k: o.k });
    }
    return out;
  }
  // Kleinster Ausschnitt (Grad), in dem auch alle Nachbarländer sichtbar sind
  fitDeg(c, ids, deg, max = 48) {
    const keep = [this.lon, this.lat, this.R, this.cy]; [this.lon, this.lat] = [c.c[0], clamp(c.c[1], -78, 78)]; this.cy = this.targetCy();
    for (let i = 0; i < 5; i++) {
      this.R = this.radiusFor(deg); const s = this.spots();
      if (deg >= max || ids.every(id => (s.get(id)?.k ?? 0) > 1 || this.inView(this.byId.get(id).u))) break;
      deg = Math.min(max, deg * 1.22);
    }
    [this.lon, this.lat, this.R, this.cy] = keep; this.#matrix(); return deg;
  }
  inView(u) { const [x, y, z] = this.project(u); return z > .1 && x > 12 && x < this.W - 12 && y > this.inset.top + 8 && y < this.H - this.inset.bottom - 8; }
  // items: [{text, ll, kind}] nach Priorität sortiert
  setLabels(items, capital, focus, soft = false) {
    this.labels = items.map(i => ({ ...i, u: unit(...i.ll) }));
    this.capital = capital && { ...capital, u: unit(...capital.ll) };
    this.focus = focus; this.dirty = true; if (!soft) { this.labelAlpha = 0; this.fade = performance.now(); }
  }
  // Jede Beschriftung wird einmal mit weichem Schatten gezeichnet und danach als Bild wiederverwendet.
  #sprite(text, kind) {
    const key = `${this.style}|${this.dpr}|${kind}|${text}`, hit = this.sprites.get(key);
    if (hit) return hit;
    if (this.sprites.size > 400) this.sprites.clear();
    const { ink, glow } = this.theme;
    // Eine Familie, drei klare Rollen. Staaten: schmal, fett, Versalien. Städte: fett in normaler Breite. Gewässer: Normalschnitt, weit gesperrt.
    const [font, size, gap] = { target: [`700 ${16 * CAP}px ${COND}`, 16 * CAP, .9], neighbor: [`700 ${14 * CAP}px ${COND}`, 14 * CAP, .9], neighborS: [`700 ${12 * CAP}px ${COND}`, 12 * CAP, .6], other: [`700 ${11.5 * CAP}px ${COND}`, 11.5 * CAP, .8], city: [`700 15.5px ${FACE}`, 15.5, 0], water: [`400 14.5px ${FACE}`, 14.5, 1.7], lake: [`400 12.5px ${FACE}`, 12.5, 1.1] }[kind], caps = COND_KINDS.has(kind);
    const chip = kind === 'city' && this.style === 'satellit', pill = kind === 'target' || chip, lines = (text.length > (caps ? 14 : 16) && / |-/.test(text) ? split(text) : [text]).map(t => (caps ? t.toLocaleUpperCase('de') : t));
    const cv = document.createElement('canvas'), c = cv.getContext('2d'), D = this.dpr; c.font = font; c.letterSpacing = `${gap}px`;
    const lh = size * 1.18, w = Math.max(...lines.map(t => c.measureText(t).width)) + (chip ? 18 : pill ? 26 : 4), h = lh * lines.length + (chip ? 7 : pill ? 13 : 2), pad = 22;
    cv.width = Math.ceil((w + pad * 2) * D); cv.height = Math.ceil((h + pad * 2) * D);
    c.scale(D, D); c.translate(pad, pad); c.font = font; c.letterSpacing = `${gap}px`; c.textAlign = 'center'; c.textBaseline = 'middle';
    const shadow = (col, blur, y) => { c.shadowColor = col; c.shadowBlur = blur * D; c.shadowOffsetY = y * D; };
    if (pill) {
      shadow('rgba(5,40,44,.3)', chip ? 8 : 14, chip ? 2 : 5); c.fillStyle = chip ? '#ffdecc' : '#fff'; c.beginPath(); c.roundRect(0, 0, w, h, Math.min(h / 2, 17)); c.fill();
    }
    const write = () => lines.forEach((t, i) => c.fillText(t, w / 2 + gap / 2, h / 2 + (i - (lines.length - 1) / 2) * lh + .5));
    c.fillStyle = ink[kind];
    if (!pill) for (const [col, blur, y] of glow) { shadow(col, blur, y); write(); }
    shadow('transparent', 0, 0); write();
    const s = { cv, w, h, pad }; this.sprites.set(key, s); return s;
  }
  #labels(ctx) {
    const boxes = [], hit = b => boxes.some(o => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]);
    ctx.save(); ctx.globalAlpha = this.labelAlpha;
    const bottom = this.H - this.inset.bottom, top = this.inset.top;
    let capBox = null;
    if (this.capital) {
      const [x, y, z] = this.project(this.capital.u);
      if (z > 0) capBox = [x, y];
    }
    if (capBox) boxes.push([capBox[0] - 7, capBox[1] - 7, capBox[0] + 7, capBox[1] + 7]);
    const cuts = (x, y, X, Y) => { for (let t = 0; t < 1; t += .1) { const a = x + (X - x) * t, b = y + (Y - y) * t; if (boxes.some(o => a > o[0] && a < o[2] && b > o[1] && b < o[3])) return true; } return false; };
    const place = (text, x, y, kind, offs, lead = false) => {
      const { cv, w, h, pad } = this.#sprite(text, kind);
      for (const [ox, oy] of offs) {
        let X = x + (lead ? ox + Math.sign(Math.round(ox)) * w / 2 : ox * (w / 2 + 11)), Y = y + (lead ? oy : oy * (h / 2 + 11));
        X = !lead && (kind === 'target' || Math.abs(X - x) < 60) ? clamp(X, w / 2 + 6, this.W - w / 2 - 6) : X;
        const b = [X - w / 2 - 3, Y - h / 2 - 1, X + w / 2 + 3, Y + h / 2 + 1];
        if (b[0] < 2 || b[2] > this.W - 2 || b[1] < top || b[3] > bottom || hit(b)) continue;
        if (lead === 'frei' && cuts(x, y, X, Y)) continue; // Linie soll keinen anderen Namen durchstreichen
        boxes.push(b);
        if (lead) this.#leader(ctx, x, y, clamp(x, X - w / 2, X + w / 2), clamp(y, Y - h / 2, Y + h / 2));
        ctx.drawImage(cv, X - w / 2 - pad, Y - h / 2 - pad, w + pad * 2, h + pad * 2);
        return true;
      }
      return false;
    };
    const around = [[0, 0], [0, -.7], [0, .7], [0, -1.2], [0, 1.2], [.9, 0], [-.9, 0]], near = around.slice(0, 3);
    const sea = [[0, 0], [0, -.45], [0, .45]];
    const side = [[0, -1.25], [0, 1.25], [1, 0], [-1, 0], [1, -1], [-1, -1], [1, 1], [-1, 1], [0, -2.2], [0, 2.2]];
    this.placed = new Set();
    for (const [idx, l] of this.labels.entries()) {
      const [x, y, z] = this.project(l.u); if (z < .1) continue;
      if (x < -10 || x > this.W + 10 || y < top - 10 || y > bottom + 10) continue;
      let ok = place(l.text, x, y, l.kind, l.kind === 'water' ? sea : l.small ? side : l.kind === 'neighbor' ? near.slice(0, 1) : l.kind === 'other' ? near : around);
      // Nachbarländer bekommen immer ihren Namen: erst kleiner, dann daneben mit Hinweislinie
      if (!ok && l.kind === 'neighbor') ok = place(l.text, x, y, 'neighborS', l.small ? side : near.slice(0, 1)) || place(l.text, x, y, 'neighborS', LEAD, 'frei') || place(l.text, x, y, 'neighborS', near) || place(l.text, x, y, 'neighborS', LEAD, true);
      if (ok && l.id) this.placed.add(l.id);
      if (idx === 0 && capBox) this.#capital(ctx, capBox, place);
    }
    ctx.restore();
  }
  #leader(ctx, x, y, X, Y) {
    const c = this.theme.ink.neighbor; ctx.strokeStyle = c; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(X, Y); ctx.stroke();
    ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, 2.4, 0, TAU); ctx.fill();
  }
  #capital(ctx, [x, y], place) {
    ctx.beginPath(); ctx.arc(x, y, 8, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,.34)'; ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, 4.6, 0, TAU); ctx.fillStyle = '#fff'; ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, 2.5, 0, TAU); ctx.fillStyle = '#fe6539'; ctx.fill();
    if (this.capital.text) place(this.capital.text, x, y, 'city', [[1, 0], [-1, 0], [0, 1.1], [0, -1.1], [1, 1], [-1, 1], [1, -1], [-1, -1]]);
  }

  // ---------- Treffer ----------
  #inside(c, x, y) {
    for (const p of c.polys) {
      if (!this.#visible(p)) continue;
      let inP = false;
      for (const r of p.rings) {
        const q = r.lods[2]; let px, py, first = true;
        const n = q.length;
        for (let i = 0; i <= n; i += 3) {
          const j = i % n; let [a, b, z] = this.project([q[j], q[j + 1], q[j + 2]]);
          if (z < 0) { const dx = a - this.W / 2, dy = b - this.cy, h = Math.hypot(dx, dy) || 1; a = this.W / 2 + dx / h * this.R; b = this.cy + dy / h * this.R; }
          if (!first && (py > y) !== (b > y) && x < (a - px) * (y - py) / (b - py) + px) inP = !inP;
          px = a; py = b; first = false;
        }
      }
      if (inP) return true;
    }
    return false;
  }
  hit(x, y) {
    this.#matrix();
    if (Math.hypot(x - this.W / 2, y - this.cy) > this.R + 6) return { id: null, near: [] };
    const act = this.countries.filter(c => this.isActive(c)), near = new Map();
    let id = null, best = 99;
    const mk = this.R < 420 ? 12 : 17;
    for (const c of act) if (this.needsMarker(c)) {
      const [a, b, z] = this.project(c.u), d = Math.hypot(a - x, b - y);
      if (z > .05 && d < mk) { near.set(c.id, c); if (d < mk && d < best) { best = d; id = c.id; } }
    }
    const cand = act.filter(c => c.polys.some(p => { const [a, b, z] = this.project(p.c), s = Math.sin(Math.min(p.ang, Math.PI / 2)) * this.R + 22; return z > -Math.sin(Math.min(p.ang, 1.57)) && (p.ang > 1 || Math.hypot(a - x, b - y) < s * 1.05); }));
    let edge = null, eBest = 20;
    for (const c of cand) {
      if (this.#inside(c, x, y)) { near.set(c.id, c); id ??= c.id; continue; }
      let m = 1e9;
      for (const p of c.polys) for (const r of p.rings) { const q = r.lods[2]; for (let i = 0; i < q.length; i += 3) { const [a, b, z] = this.project([q[i], q[i + 1], q[i + 2]]); if (z > 0) m = Math.min(m, Math.hypot(a - x, b - y)); } }
      if (m < 7) near.set(c.id, c);
      if (m < eBest) { eBest = m; edge = c.id; }
    }
    id ??= edge;
    const list = [...near.values()], small = Math.min(...list.map(c => this.pxSize(c)), 1e9);
    return { id, near: list.map(c => c.id), ambiguous: list.length > 1 && small < 40 && this.R < LOUPE_R, small };
  }
  loupe(x, y, small) {
    const ll = this.invert(x, y); if (!ll) return;
    return this.flyTo(ll, { R: Math.min(LOUPE_R * 1.1, this.R * clamp(56 / Math.max(small, 1), 2, 6)), ms: 550 });
  }
}
function split(t) {
  const w = t.split(/(?<=[ -])/), n = t.length; let a = '', i = 0;
  while (i < w.length - 1 && (a + w[i]).length <= n / 2 + 3) a += w[i++];
  if (!a) a = w[i++];
  const b = w.slice(i).join(''); return b ? [a.trim(), b.trim()] : [a.trim()];
}
