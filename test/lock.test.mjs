import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../site/lock.js';
const T = new Date(2026, 0, 5, 12).getTime(), MIN = 60000;
test('once started, nothing else can start', () => { const s = L.fresh(); assert.ok(L.start(s, 'a', T)); assert.ok(!L.start(s, 'b', T)); assert.ok(L.start(s, 'a', T)); });
test('rewind is fine, skipping ahead bounces back', () => {
  const s = L.fresh(); L.start(s, 'a', T); for (let i = 1; i <= 60; i++) assert.equal(L.progress(s, i), null);
  assert.equal(L.progress(s, 10), null); assert.equal(L.progress(s, 55), null); assert.equal(L.progress(s, 300), 60); assert.equal(s.spots.a.far, 60);
});
test('finishing unlocks with no wait', () => { const s = L.fresh(); L.start(s, 'a', T); for (let i = 0; i < 95; i++) L.progress(s, i); assert.ok(L.finished(s, 100, .92)); L.finish(s); assert.ok(L.canStart(s, 'b', T)); });
test('quitting costs a break, but the same video stays open and keeps its place', () => {
  const s = L.fresh(); L.start(s, 'a', T); L.progress(s, 3); L.quit(s, T, 10);
  assert.ok(!L.canStart(s, 'b', T + 9 * MIN)); assert.ok(L.canStart(s, 'a', T + MIN)); assert.ok(L.canStart(s, 'b', T + 10 * MIN)); assert.equal(s.spots.a.at, 3);
});
test('returning then quitting again restarts the break', () => { const s = L.fresh(); L.start(s, 'a', T); L.progress(s, 3); L.quit(s, T, 10); L.start(s, 'a', T + 9 * MIN); L.quit(s, T + 9 * MIN, 10); assert.ok(!L.canStart(s, 'b', T + 11 * MIN)); });
test('seems off: free once a day, then it costs a break; video stays hidden', () => {
  const s = L.fresh(); L.start(s, 'a', T); L.seemsOff(s, T, 10); assert.ok(L.start(s, 'b', T)); L.seemsOff(s, T + MIN, 10);
  assert.ok(!L.canStart(s, 'c', T + 2 * MIN)); assert.ok(!L.canStart(s, 'a', T + 99 * MIN)); assert.equal(s.asks.length, 2);
  L.start(s, 'c', T + 24 * 60 * MIN); L.seemsOff(s, T + 24 * 60 * MIN, 10); assert.ok(L.canStart(s, 'd', T + 24 * 60 * MIN));
});
test('state survives a reload', () => { const s = L.fresh(); L.start(s, 'a', T); const r = JSON.parse(JSON.stringify(s)); assert.ok(!L.canStart(r, 'b', T)); });
const cfg = { dailyMinutes: 60, graceMinutes: 5 };
test('daily budget runs out, allows a short finish, and resets tomorrow', () => {
  const s = L.fresh(); L.start(s, 'a', T); L.addTime(s, T, 3599); assert.ok(!L.mustStop(s, T, 5000, cfg)); L.addTime(s, T, 1);
  assert.ok(L.mustStop(s, T, 5000, cfg)); s.spots.a.far = 4800; assert.ok(!L.mustStop(s, T, 5000, cfg));
  assert.equal(L.left(s, T + 24 * 60 * MIN, 60), 3600); assert.equal(s.now, 'a');
});
test('a video that never played is free to leave', () => { const s = L.fresh(); L.start(s, 'a', T); L.quit(s, T, 10); assert.ok(L.canStart(s, 'b', T)); });
test('a daily limit of 0 means no limit', () => { const s = L.fresh(); L.start(s, 'a', T); L.addTime(s, T, 99999); assert.equal(L.left(s, T, 0), Infinity); assert.ok(!L.mustStop(s, T, 5000, { dailyMinutes: 0, graceMinutes: 5 })); });
