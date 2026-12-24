import test from 'node:test';
import assert from 'node:assert/strict';
import { IDEAS, ideasFor } from '../site/ideas.js';
const day = n => new Date(2026, 0, 1 + n, 9), yes = () => true;
test('80 unique ideas in equal groups', () => { assert.equal(new Set(IDEAS.flat()).size, 80); assert.ok(IDEAS.every(g => g.length === 8)); });
test('same all day, different tomorrow, all six from different subjects', () => {
  assert.deepEqual(ideasFor(new Date(2026, 0, 5, 0, 1), yes), ideasFor(new Date(2026, 0, 5, 23, 59), yes));
  for (let n = 0; n < 60; n++) { const a = ideasFor(day(n), yes), b = ideasFor(day(n + 1), yes); assert.equal(a.length, 6); assert.ok(!a.some(x => b.includes(x)));
    assert.equal(new Set(a.map(x => IDEAS.findIndex(g => g.includes(x)))).size, 6); }
});
test('every idea gets a turn, and dead ends are skipped', () => {
  const seen = new Set(); for (let n = 0; n < 40; n++) ideasFor(day(n), yes).forEach(x => seen.add(x)); assert.equal(seen.size, 80);
  assert.ok(!ideasFor(day(0), x => x !== ideasFor(day(0), yes)[0]).includes(ideasFor(day(0), yes)[0])); assert.deepEqual(ideasFor(day(0), () => false), []);
});
