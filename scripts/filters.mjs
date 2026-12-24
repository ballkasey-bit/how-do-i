// Pure rules that decide whether a video may enter the library.
export const MIN_SECONDS = 181;        // Shorts can run to 3 minutes
export const MAX_SECONDS = 90 * 60;

export function seconds(iso) {
  const m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(iso || '');
  if (!m) return 0;
  const [d, h, min, s] = m.slice(1).map(x => Number(x || 0));
  return d * 86400 + h * 3600 + min * 60 + s;
}

const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export function wordMatcher(words, allow = []) {
  if (!words.length) return () => null;
  const ok = allow.length ? new RegExp(`(?<![\\p{L}\\p{N}])(${allow.map(esc).join('|')})(?![\\p{L}\\p{N}])`, 'giu') : null;
  const re = new RegExp(`(?<![\\p{L}\\p{N}])(${words.map(esc).join('|')})(?![\\p{L}\\p{N}])`, 'iu');
  return text => { const m = re.exec(ok ? (text || '').replace(ok, ' ') : text || ''); return m ? m[1].toLowerCase() : null; };
}

// Returns null when the video is allowed, otherwise the reason it is not.
export function rejectReason(v, { blockedIds, matchWord, region = 'US' }) {
  if (blockedIds.has(v.id)) return 'blocked by parent';
  if (v.contentDetails?.contentRating?.ytRating === 'ytAgeRestricted') return 'age-restricted';
  if (v.status?.privacyStatus !== 'public') return 'not public';
  if (!v.status?.embeddable) return 'cannot be embedded';
  if ((v.snippet?.liveBroadcastContent || 'none') !== 'none') return 'live';
  const rr = v.contentDetails?.regionRestriction;
  if (rr?.blocked?.includes(region) || (rr?.allowed && !rr.allowed.includes(region))) return 'not available here';
  const len = seconds(v.contentDetails?.duration);
  if (len < MIN_SECONDS) return 'Short or too short';
  if (len > MAX_SECONDS) return 'too long';
  // Titles and tags only: descriptions are full of sponsor and link text.
  const hit = matchWord([v.snippet?.title, ...(v.snippet?.tags || [])].join(' \n '));
  if (hit) return `topic filter: ${hit}`;
  return null;
}

const norm = s => (s || '').toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]/gu, '');
// Guards against a wrong or look-alike handle.
export function sameChannel(expected, actual) {
  const a = norm(expected), b = norm(actual);
  return !!a && !!b && (a === b || (Math.min(a.length, b.length) >= 4 && (a.includes(b) || b.includes(a))));
}
