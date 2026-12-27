import test from 'node:test'; import assert from 'node:assert/strict';
import { answer, buildRound, Session, matchCapital, level, L, dayOf } from '../src/learn.js';
const mid = () => .5;
test('neu und richtig: 7 Tage, neu und falsch: morgen', () => {
  assert.equal(answer(null, true, 100, { rnd: mid }).due, 107);
  const w = answer(null, false, 100); assert.equal(w.due, 101); assert.equal(w.lapses, 1); assert.equal(w.s, 0);
});
test('Abstände wachsen bis gefestigt, Fehler wirft zurück', () => {
  let c = answer(null, false, 0), days = []; for (let i = 0; i < 7; i++) { const t = c.due; c = answer(c, true, t, { rnd: mid }); days.push(c.due - t); }
  assert.deepEqual(days, L); assert.equal(level(c), 3);
  const f = answer(c, false, c.due); assert.equal(f.s, 3); assert.equal(f.due, c.due + 1); assert.ok(level(f) < 3);
});
test('nicht fällig und richtig ändert den Plan nicht', () => {
  const c = answer(null, true, 10, { rnd: mid }), d = answer(c, true, 11); assert.equal(d.due, c.due); assert.equal(d.s, c.s);
});
test('Falsches kommt nach vier anderen wieder und wird zweimal verlangt', () => {
  const ids = 'abcdefghij'.split(''), s = new Session(ids, () => false), seen = []; let n = 0, id;
  while ((id = s.next())) { seen.push(id); s.submit(!(id === seen[0] && n === 0)); n++; assert.ok(n < 50); }
  const at = seen.map((x, i) => x === seen[0] ? i : -1).filter(i => i >= 0);
  assert.equal(at.length, 3); assert.equal(at[1] - at[0], 5); assert.equal(s.progress(), 1);
});
test('immer falsch endet trotzdem und nie zweimal hintereinander', () => {
  for (const k of [1, 2, 3, 10]) {
    const s = new Session([...Array(k)].map((_, i) => 'x' + i), () => true); let n = 0, id, prev;
    while ((id = s.next())) { if (k > 1 && s.queue.length) assert.notEqual(id, prev); prev = id; s.submit(false); assert.ok(++n <= 60); }
  }
});
test('nach fünf neuen Fehlern kommt nichts Neues mehr', () => {
  const s = new Session([...Array(10)].map((_, i) => 'x' + i), () => true), seen = new Set(); let id; const miss = new Set();
  while ((id = s.next())) { seen.add(id); const f = !miss.has(id); miss.add(id); s.submit(!f); }
  assert.equal(seen.size, 5);
});
test('Runde: Fällige zuerst, Tageslimit für Neues, keine Dubletten', () => {
  const pool = [...Array(40)].map((_, i) => ({ id: 'c' + i, sub: i < 20 ? 'n' : 's' })), cards = {};
  for (let i = 0; i < 4; i++) cards['c' + i] = { s: 1, due: 5, lapses: 1, days: 0, last: 4 };
  cards.c5 = { s: 3, due: 50, lapses: 0, days: 1, last: 4 };
  const r = buildRound(pool, cards, 10, 0); assert.equal(r.length, 10); assert.equal(new Set(r).size, 10);
  for (let i = 0; i < 4; i++) assert.ok(r.includes('c' + i)); assert.ok(r.every(x => +x.slice(1) < 20));
  assert.equal(buildRound(pool, cards, 10, 15).length, 5); assert.equal(buildRound(pool, cards, 10, 15, { extraNew: true }).length, 10);
});
test('ausgeschöpftes Tageslimit sperrt keinen Bereich', () => {
  const pool = [...Array(12)].map((_, i) => ({ id: 'n' + i, sub: 's' }));
  assert.equal(buildRound(pool, {}, 10, 15).length, 10); assert.equal(buildRound(pool, {}, 10, 99).length, 10);
  assert.equal(buildRound(pool.slice(0, 3), {}, 10, 15).length, 3);
});
test('Knopf für Neues: nur Ungesehenes, auch wenn viel fällig ist; Rest wird aufgefüllt', () => {
  const pool = [...Array(60)].map((_, i) => ({ id: 'c' + i, sub: 's' })), cards = {};
  for (let i = 0; i < 45; i++) cards['c' + i] = { s: 1, due: 5, lapses: 1, days: 0, last: 4 };
  assert.ok(buildRound(pool, cards, 10, 15, { extraNew: true }).every(id => !cards[id]));
  const r = buildRound(pool.slice(0, 48), cards, 10, 15, { extraNew: true });
  assert.equal(r.length, 10); assert.equal(new Set(r).size, 10); assert.equal(r.filter(id => !cards[id]).length, 3);
});
test('Hauptstädte tippen', () => {
  assert.ok(matchCapital('bogota', ['Bogotá'])); assert.ok(matchCapital('St Georges', ["Saint George's"])); assert.ok(matchCapital('Kopenhaagn', ['Kopenhagen']));
  assert.ok(!matchCapital('Rim', ['Rom'])); assert.ok(!matchCapital('', ['Rom'])); assert.ok(!matchCapital('Budapest', ['Bukarest'], ['Budapest']));
  assert.ok(!matchCapital('Kingston', ['Kingstown'], ['Kingston']));
});
test('Tageswechsel folgt der Ortszeit', () => assert.equal(dayOf(new Date(2026, 0, 2, 0, 5)) - dayOf(new Date(2026, 0, 1, 23, 55)), 1));
