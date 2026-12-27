import test from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => void mem.set(k, String(v)) };
let n = 0;
const load = async raw => { mem.clear(); if (raw) mem.set('weltkenner.v1', raw); return (await import('../src/store.js?' + n++)).store; };
const card = { s: 3, due: 9, lapses: 1, days: 2, last: 4 };
const old = { v: 1, active: 'a', profiles: [{ id: 'a', name: 'Alt', color: 1, land: { FRA: card }, stadt: { ITA: card }, notes: { FRA: 'Sechseck' }, days: { 5: 1 }, mode: 'land', region: 'europa' }] };

test('alter Spielstand bleibt beim Laden erhalten und bekommt die neuen Felder', async () => {
  const s = await load(JSON.stringify(old));
  assert.equal(s.me.name, 'Alt'); assert.deepEqual(s.me.land.FRA, card); assert.deepEqual(s.me.stadt.ITA, card); assert.equal(s.me.notes.FRA, 'Sechseck');
  assert.deepEqual([s.me.nenn, s.me.tests, s.me.best], [{}, {}, {}]);
});
test('alte Sicherung lässt sich einlesen', async () => {
  const s = await load(); assert.equal(s.import(JSON.stringify(old)), 1); assert.deepEqual(s.me.land.FRA, card); assert.deepEqual(s.me.nenn, {});
});
test('angefangener Test und Bestwert überstehen Speichern und Laden', async () => {
  let s = await load(JSON.stringify(old)); s.me.tests['land.europa'] = { left: ['FRA'], res: { ITA: 1 } }; s.me.best['land.asien'] = 40; s.save();
  s = await load(mem.get('weltkenner.v1')); assert.deepEqual(s.me.tests['land.europa'], { left: ['FRA'], res: { ITA: 1 } }); assert.equal(s.me.best['land.asien'], 40);
});
test('Unlesbares wird als Kopie behalten', async () => { const s = await load('{kaputt'); assert.equal(s.me, null); assert.equal(mem.get('weltkenner.v1.kopie'), '{kaputt'); });
