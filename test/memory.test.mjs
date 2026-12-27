import test from 'node:test';
import assert from 'node:assert/strict';
import { newest, forgetful } from '../site/memory.js';
test('newest copy wins, cookie keeps the lock without losing lists', () => {
  assert.equal(newest(null, null, null), null);
  assert.equal(newest({ savedAt: 5, x: 1 }, { savedAt: 9, x: 2 }, null).x, 2);
  assert.equal(newest({ savedAt: 9, x: 1 }, { savedAt: 9, x: 2 }, { savedAt: 9, x: 3 }).x, 1);
  const s = newest(null, { savedAt: 1, saved: ['a'], spots: {}, now: null }, { savedAt: 2, now: 'v', breakUntil: 7, spot: { at: 3, far: 4 } });
  assert.deepEqual([s.saved, s.now, s.breakUntil, s.spots.v.far, 'spot' in s], [['a'], 'v', 7, 4, false]);
  const c = newest(null, null, { savedAt: 2, now: 'v', spot: { at: 3, far: 4 } }); assert.equal(c.spots.v.at, 3);
});
test('only tablets and phones that may forget get the starting wait', () => {
  assert.ok(forgetful('Mozilla/5.0 (Linux; Android 11; KFTRWI) Silk/120 like Chrome')); assert.ok(forgetful('Mozilla/5.0 (X11; Linux x86_64) Silk/120 Safari')); assert.ok(!forgetful('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Edg/140'));
});
