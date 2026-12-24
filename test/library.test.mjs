import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { rejectReason, sameChannel, seconds, wordMatcher } from '../scripts/filters.mjs';
import { build } from '../scripts/build-library.mjs';
import { makeIndex } from '../site/search.js';
const blocks = JSON.parse(readFileSync(new URL('../config/blocks.json', import.meta.url)));
const vid = (id, title, o = {}) => ({ id, snippet: { title, tags: o.tags, liveBroadcastContent: o.live || 'none' },
  contentDetails: { duration: o.dur || 'PT10M', contentRating: o.adult ? { ytRating: 'ytAgeRestricted' } : {}, regionRestriction: o.region },
  status: { privacyStatus: o.privacy || 'public', embeddable: o.embed ?? true }, statistics: { viewCount: '1000' } });
const ctx = { blockedIds: new Set(['bad']), matchWord: wordMatcher(blocks.words, blocks.allow) };

test('durations', () => { assert.equal(seconds('PT1H2M3S'), 3723); assert.equal(seconds('P0D'), 0); });
test('filters reject what they should', () => {
  for (const [v, re] of [[vid('bad', 'x'), /parent/], [vid('a', 'x', { adult: 1 }), /age/], [vid('a', 'x', { embed: false }), /embed/],
    [vid('a', 'x', { privacy: 'unlisted' }), /public/], [vid('a', 'x', { live: 'live' }), /live/], [vid('a', 'x', { dur: 'PT2M59S' }), /Short/],
    [vid('a', 'x', { dur: 'PT3H' }), /long/], [vid('a', 'The Serial Killer next door'), /serial killer/], [vid('a', 'x', { tags: ['Vodka'] }), /vodka/], [vid('a', 'Glue gun vs real gun'), /gun/],
    [vid('a', 'x', { region: { blocked: ['US'] } }), /available/]]) assert.match(rejectReason(v, ctx) || '', re);
});
test('filters keep innocent look-alikes', () => {
  for (const t of ['Essex village sketch', 'How to use a glue-stick', 'Swine and cattle facts', 'Begun: a new quilt', 'Shiitake soup', 'Hot glue gun crafts', 'Cigar box juggling'])
    assert.equal(rejectReason(vid('a', t), ctx), null, t);
});
test('channel identity', () => { assert.ok(sameChannel('J Perm', 'JPerm')); assert.ok(!sameChannel('J Perm', 'Totally Other')); });

const api = data => async url => {
  const u = new URL(url), p = u.searchParams, end = u.pathname.split('/').pop();
  const ok = b => ({ ok: true, json: async () => b });
  if (end === 'channels') { const c = data[p.get('forHandle')]; return ok({ items: c ? [{ snippet: { title: c.title }, contentDetails: { relatedPlaylists: { uploads: p.get('forHandle') } } }] : [] }); }
  if (end === 'playlistItems') { const all = data[p.get('playlistId')].videos, s = Number(p.get('pageToken') || 0);
    return ok({ items: all.slice(s, s + 50).map(v => ({ contentDetails: { videoId: v.id } })), nextPageToken: s + 50 < all.length ? String(s + 50) : undefined }); }
  const all = Object.values(data).flatMap(c => c.videos); return ok({ items: p.get('id').split(',').map(i => all.find(v => v.id === i)) });
};
test('build pages through uploads, filters, and skips impostors', async () => {
  const many = Array.from({ length: 120 }, (_, i) => vid('v' + i, 'Cube lesson ' + i));
  const { library, report } = await build({ key: 'k', blocks, log() {}, fetchImpl: api({ '@good': { title: 'Good Cubes', videos: [...many, vid('x', 'Prank war')] }, '@fake': { title: 'Somebody', videos: [] } }),
    approved: [{ name: 'Good Cubes', handle: '@good', subject: 'Puzzles' }, { name: 'Real One', handle: '@fake' }, { name: 'Gone', handle: '@gone' }, { name: 'None', handle: null }] });
  assert.equal(library.videos.length, 120); assert.equal(report.filtered.length, 1); assert.equal(report.skipped.length, 3);
});
test('API failure stops the build', async () => {
  await assert.rejects(build({ key: 'k', blocks, log() {}, approved: [{ name: 'A', handle: '@a' }], fetchImpl: async () => ({ ok: false, status: 403, json: async () => ({ error: { message: 'quota' } }) }) }), /403 quota/);
});
const lib = { channels: [{ n: 'Cube Club', s: 'Puzzles', k: ['rubiks cube'] }, { n: 'Pencil Pals', s: 'Drawing', k: ['draw', 'sketch'] }, { n: 'Kitchen Kids', s: 'Cooking', k: ['baking'] }],
  videos: [['a', "Solve a Rubik's Cube: Beginner Method", 0, 600, 9e6], ['b', 'How to Draw a Horse', 1, 600, 1e5], ['c', 'Drawing Realistic Eyes', 1, 600, 1e5], ['d', 'Chocolate Chip Cookies', 2, 600, 1e6], ['e', 'Baking Bread', 2, 600, 1e4]] };
const find = q => makeIndex(lib)(q).map(i => lib.videos[i][0]);
test('search handles how kids type', () => {
  assert.equal(find('how do i solve a rubix cube')[0], 'a'); assert.equal(find('rubiks')[0], 'a'); assert.equal(find('drawing a hores')[0], 'b');
  assert.equal(find('choclate cookies')[0], 'd'); assert.equal(find('bake bread')[0], 'e'); assert.ok(find('draw').includes('c'));
  assert.deepEqual(find('how do i'), []); assert.deepEqual(find('zzzzqqq'), []);
});
test('search is fast at full size', () => {
  const big = { channels: lib.channels, videos: Array.from({ length: 40000 }, (_, i) => ['v' + i, `Lesson ${i} draw cube bread ${i % 977} thing${i % 5000}`, i % 3, 600, i]) };
  const s = makeIndex(big), t = performance.now(); s('how to draw a hores'); const ms = performance.now() - t;
  console.log('40k search ms', Math.round(ms)); assert.ok(ms < 1500);
});
test('lessons beat chatter, filler words do not steer, yo-yo is one word', () => {
  const L2 = { channels: [{ n: 'Cubes', s: 'Puzzles', k: ['cube'] }, { n: 'Space', s: 'Science', k: ['rockets'] }, { n: 'Yo', s: 'Puzzles', k: ['yoyo'] }],
    videos: [['stunt', "Attempting to Solve a Rubik's Cube Blindfolded", 0, 600, 9e6], ['lesson', "How to Solve a Rubik's Cube for Beginners", 0, 600, 1e5], ['r', 'How a Rocket Engine Works', 1, 600, 10], ['w', 'Work it: how to work at work', 1, 600, 9e6], ['y', 'Easy Yoyo Trick', 2, 600, 10], ['c', 'Card Trick', 0, 600, 9e6]] };
  const f = q => makeIndex(L2)(q).map(i => L2.videos[i][0]);
  assert.equal(f('solve a rubiks cube')[0], 'lesson'); assert.equal(f('how do rockets work')[0], 'r'); assert.equal(f('do a yo-yo trick')[0], 'y');
});
