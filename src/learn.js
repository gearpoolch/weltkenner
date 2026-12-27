// Lernlogik (siehe docs/LERNMETHODEN.md). Reine Funktionen, ohne DOM, damit testbar.
export const L = [1, 3, 7, 16, 35, 80, 180];       // Abstände in Tagen
export const ROUND = 10, NEW_MISSES = 5, NEW_PER_DAY = 15, DUE_STOP = 40, GAP_WRONG = 4, GAP_RIGHT = 8, MAX_SHOWS = 5;

export const dayOf = (d = new Date()) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
export const shuffle = (a, rnd = Math.random) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// Karte: s Stufe, due Tag, lapses Fehler, days Tage mit richtiger Antwort, last letzter Tag, ok je richtig
export function answer(card, correct, today, { easy = true, rnd = Math.random } = {}) {
  const isNew = !card, c = card ? { ...card } : { s: 0, due: today, lapses: 0, days: 0, last: -1, okDay: -1 };
  if (correct) {
    if (c.okDay !== today) { c.days++; c.okDay = today; }
    if (isNew || c.due <= today) {
      if (isNew && easy) c.s = 2; // auf Anhieb gewusst: grösserer erster Abstand
      const d = L[c.s];
      c.due = today + (d >= 7 ? Math.round(d * (.9 + rnd() * .2)) : d);
      c.iv = d; c.s = Math.min(c.s + 1, L.length - 1);
    }
  } else { c.s = isNew ? 0 : Math.floor(c.s / 2); c.due = today + 1; c.iv = 1; c.lapses++; }
  c.last = today;
  return c;
}
export const level = c => !c ? 0 : c.days >= 3 && c.iv >= 35 ? 3 : c.days >= 3 ? 2 : 1; // neu, am Lernen, gelernt, gefestigt

// Runde zusammenstellen. pool: [{id, sub}], cards: Map-artiges Objekt
export function buildRound(pool, cards, today, newToday, { rnd = Math.random, prefer = () => 0, extraNew = false } = {}) {
  const due = pool.filter(p => cards[p.id] && cards[p.id].due <= today).sort((a, b) => cards[a.id].due - cards[b.id].due);
  const list = extraNew ? [] : due.slice(0, ROUND); // ausdrücklich Neues gewünscht: Fälliges füllt nur auf
  let quota = extraNew ? ROUND : due.length > DUE_STOP ? 0 : Math.max(0, NEW_PER_DAY - newToday);
  // Neues aus einer Teilregion: möglichst dort weitermachen, wo schon begonnen wurde
  const fresh = pool.filter(p => !cards[p.id]), subs = [...new Set(fresh.map(p => p.sub))];
  const started = s => pool.some(p => p.sub === s && cards[p.id]);
  const order = shuffle(subs, rnd).sort((a, b) => started(b) - started(a));
  const neu = order.flatMap(s => shuffle(fresh.filter(p => p.sub === s), rnd).sort((a, b) => prefer(b.id) - prefer(a.id)));
  while (list.length < ROUND && quota > 0 && neu.length) { list.push(neu.shift()); quota--; }
  if (extraNew) list.push(...due.slice(0, ROUND - list.length));
  if (list.length < ROUND) {
    const weak = pool.filter(p => cards[p.id] && !list.includes(p)).sort((a, b) => cards[a.id].s - cards[b.id].s || cards[b.id].lapses - cards[a.id].lapses || cards[a.id].last - cards[b.id].last);
    list.push(...weak.slice(0, ROUND - list.length));
  }
  // Das Tageslimit darf nie eine leere Runde ergeben: Ein noch unbespielter Bereich startet immer
  if (!list.length) list.push(...neu.slice(0, ROUND));
  return shuffle(list.map(p => p.id), rnd);
}

// Ablauf innerhalb einer Runde: Falsches kommt nach 4 Karten, danach nochmals nach 8 wieder.
export class Session {
  constructor(ids, isNew) {
    this.queue = ids.map(id => ({ id, at: 0 })); this.isNew = new Set(ids.filter(isNew));
    this.step = 0; this.state = new Map(ids.map(id => [id, { shows: 0, need: 1, first: null }]));
    this.newMisses = 0; this.current = null; this.lastId = null;
  }
  next() {
    if (!this.queue.length) return (this.current = null);
    // fällige Rückkehrer zuerst, dann noch nie Gezeigtes, sonst das am längsten Wartende
    let i = this.queue.findIndex(q => q.at && q.at <= this.step);
    if (i < 0) i = this.queue.findIndex(q => !q.at);
    if (i < 0) i = this.queue.reduce((b, q, k) => (q.at < this.queue[b].at ? k : b), 0);
    if (this.queue[i].id === this.lastId && this.queue.length > 1) i = (i + 1) % this.queue.length;
    const [q] = this.queue.splice(i, 1); this.lastId = q.id;
    this.state.get(q.id).shows++; this.current = q.id;
    return q.id;
  }
  // Liefert true, wenn es die erste Antwort dieser Karte in der Runde war (nur die zählt für den Plan)
  submit(correct) {
    const id = this.current, s = this.state.get(id), first = s.first === null; this.step++;
    if (first) {
      s.first = correct; if (!correct) s.need = 2;
      if (!correct && this.isNew.has(id) && ++this.newMisses >= NEW_MISSES) // genug Neues: Ungesehenes auf später
        this.queue = this.queue.filter(q => { const drop = !q.at && this.isNew.has(q.id); if (drop) this.state.delete(q.id); return !drop; });
      if (correct) s.need = 0;
    } else if (correct) s.need--; else s.need = 2;
    if (s.need > 0 && s.shows < MAX_SHOWS) this.queue.push({ id, at: this.step + (correct ? GAP_RIGHT : GAP_WRONG) });
    this.queue.sort((a, b) => a.at - b.at);
    return first;
  }
  progress() { const all = [...this.state.values()], total = all.length; const done = all.reduce((t, s) => t + (s.first === null ? 0 : s.need === 0 || s.shows >= MAX_SHOWS ? 1 : s.need === 1 ? .6 : .25), 0); return total ? done / total : 1; }
  results() { return [...this.state].filter(([, s]) => s.first !== null).map(([id, s]) => ({ id, first: s.first, open: s.need > 0 })); }
}

// Test: jede Karte genau einmal, ohne Wiederholung. state wird gespeichert, damit man später weitermachen kann.
export class Exam {
  constructor(state) { this.exam = true; this.state = state; }
  static fresh(ids, rnd = Math.random) { return { left: shuffle(ids, rnd), res: {} }; }
  get done() { return Object.keys(this.state.res).length; }
  get total() { return this.done + this.state.left.length; }
  next() { return this.state.left[0] ?? null; }
  submit(correct) { this.state.res[this.state.left.shift()] = correct ? 1 : 0; return true; }
  progress() { return this.total ? this.done / this.total : 1; }
  results() { return Object.entries(this.state.res).map(([id, ok]) => ({ id, first: !!ok })); }
}

const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ø/g, 'o').replace(/ß/g, 'ss').replace(/ı/g, 'i').replace(/\bsankt\b|\bsaint\b/g, 'st').replace(/[^a-z0-9]/g, '');
const dist = (a, b) => { // Damerau-Levenshtein (Buchstabendreher zählt als ein Fehler)
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] !== b[j - 1]));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
};
// others: alle anderen Hauptstädte, damit ein Tippfehler nicht eine fremde Stadt gelten lässt
export function matchCapital(input, accepted, others = []) {
  const n = norm(input); if (!n) return false;
  const best = Math.min(...accepted.map(a => { const t = norm(a), k = dist(n, t); return k <= (t.length <= 4 ? 0 : t.length <= 7 ? 1 : 2) ? k : 99; }));
  return best < 99 && (best === 0 || !others.some(o => dist(n, norm(o)) < best));
}
