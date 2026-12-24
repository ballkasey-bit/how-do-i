// Turns config/approved.json into site/data/library.json using the YouTube Data API.
// Needs YT_API_KEY in the environment. Never writes the key anywhere.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { rejectReason, sameChannel, seconds, wordMatcher } from './filters.mjs';

const API = 'https://www.googleapis.com/youtube/v3/';
const PAGES = 10; // newest 500 uploads per channel

export async function build({ approved, blocks, key, fetchImpl = fetch, log = console.log }) {
  let calls = 0;
  const api = async (path, params) => {
    calls++;
    const r = await fetchImpl(API + path + '?' + new URLSearchParams(params), { headers: { 'X-Goog-Api-Key': key } });
    if (!r.ok) {
      const body = await r.json().catch(() => ({}));
      const e = new Error(`YouTube API ${path}: ${r.status} ${body.error?.message || ''}`.trim());
      e.status = r.status; throw e;
    }
    return r.json();
  };
  const matchWord = wordMatcher(blocks.words, blocks.allow);
  const blockedIds = new Set(blocks.videos);
  const blockedChannels = new Set(blocks.channels.map(c => c.toLowerCase()));
  const channels = [], videos = [], skipped = [], filtered = [], seen = new Set();

  for (const c of approved) {
    if (!c.handle) { skipped.push({ channel: c.name, why: 'no handle' }); continue; }
    if (blockedChannels.has(c.handle.toLowerCase())) { skipped.push({ channel: c.name, why: 'blocked by parent' }); continue; }
    const found = (await api('channels', { part: 'snippet,contentDetails', forHandle: c.handle })).items?.[0];
    if (!found) { skipped.push({ channel: c.name, why: `handle ${c.handle} not found` }); continue; }
    if (!sameChannel(c.name, found.snippet.title)) {
      skipped.push({ channel: c.name, why: `handle ${c.handle} belongs to "${found.snippet.title}"` }); continue;
    }
    const ids = []; let pageToken;
    try {
      for (let p = 0; p < PAGES; p++) {
        const page = await api('playlistItems', { part: 'contentDetails', maxResults: 50,
          playlistId: found.contentDetails.relatedPlaylists.uploads, ...(pageToken && { pageToken }) });
        ids.push(...page.items.map(i => i.contentDetails.videoId));
        if (!(pageToken = page.nextPageToken)) break;
      }
    } catch (e) {
      if (e.status !== 404) throw e;
      skipped.push({ channel: c.name, why: 'no uploads' }); continue;
    }
    const idx = channels.length; let kept = 0;
    channels.push({ n: found.snippet.title, s: c.subject, g: c.supervision ? 1 : 0, k: c.skills || [] });
    for (let i = 0; i < ids.length; i += 50) {
      const batch = await api('videos', { part: 'snippet,contentDetails,status,statistics', id: ids.slice(i, i + 50).join(','), maxResults: 50 });
      for (const v of batch.items) {
        if (seen.has(v.id)) continue;
        seen.add(v.id);
        const why = rejectReason(v, { blockedIds, matchWord });
        if (why) { filtered.push({ id: v.id, title: v.snippet?.title, channel: c.name, why }); continue; }
        videos.push([v.id, v.snippet.title, idx, seconds(v.contentDetails.duration), Number(v.statistics?.viewCount || 0)]);
        kept++;
      }
    }
    log(`${c.name}: kept ${kept} of ${ids.length}`);
  }
  return { library: { built: new Date().toISOString(), channels, videos }, report: { calls, skipped, filtered } };
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const key = process.env.YT_API_KEY;
  if (!key) { console.error('Set YT_API_KEY first.'); process.exit(1); }
  const json = async p => JSON.parse(await readFile(new URL('../' + p, import.meta.url)));
  const { library, report } = await build({ approved: await json('config/approved.json'), blocks: await json('config/blocks.json'), key });
  if (!library.videos.length) { console.error('Nothing passed; keeping the old library.', report.skipped); process.exit(1); }
  await mkdir(new URL('../site/data/', import.meta.url), { recursive: true });
  await mkdir(new URL('../reports/', import.meta.url), { recursive: true });
  await writeFile(new URL('../site/data/library.json', import.meta.url), JSON.stringify(library));
  await writeFile(new URL('../reports/latest.json', import.meta.url), JSON.stringify(report, null, 1));
  console.log(`${library.videos.length} videos from ${library.channels.length} channels; ${report.filtered.length} filtered; ${report.calls} API calls`);
  for (const s of report.skipped) console.log('SKIPPED', s.channel, '-', s.why);
}
