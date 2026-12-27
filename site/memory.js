// Remembers the lock in three places, because some kids' browsers drop one or more of them on exit.
const KEY = 'how-do-i', CORE = ['now', 'last', 'breakUntil', 'offDay', 'savedAt', 'opens'];
const parse = t => { try { const v = JSON.parse(t); return v && typeof v === 'object' ? v : null; } catch { return null; } };
const quick = (p, ms) => Promise.race([p, new Promise(r => setTimeout(r, ms, null))]).catch(() => null);
let db = null;
const open = () => new Promise((ok, no) => { const r = indexedDB.open(KEY, 1); r.onupgradeneeded = () => r.result.createObjectStore('s'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });

// Newest copy wins. The cookie only holds the essentials, so it is laid over the fullest copy.
export function newest(local, base, cookie) {
  const at = x => x?.savedAt || 0, full = local && (!base || at(local) >= at(base)) ? local : base;
  if (cookie && at(cookie) > at(full)) {
    const s = { ...full, ...cookie }; delete s.spot;
    if (cookie.now && cookie.spot) s.spots = { ...full?.spots, [cookie.now]: cookie.spot };
    return s;
  }
  return full || null;
}
export async function load() {
  let local = null, cookie = null, base = null;
  try { local = parse(localStorage.getItem(KEY)); } catch {}
  try { const m = document.cookie.match(/(?:^|; )how-do-i=([^;]*)/); cookie = m && parse(decodeURIComponent(m[1])); } catch {}
  try { db = await quick(open(), 2000); if (db) base = await quick(new Promise((ok, no) => { const r = db.transaction('s').objectStore('s').get(KEY); r.onsuccess = () => ok(r.result || null); r.onerror = no; }), 2000); } catch {}
  return { state: newest(local, base, cookie), kept: [local && 'local', cookie && 'cookie', base && 'database'].filter(Boolean) };
}
export function save(s) {
  s.savedAt = Date.now();
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {}
  try {
    const core = Object.fromEntries(CORE.map(k => [k, s[k]])); if (s.now) core.spot = s.spots[s.now];
    document.cookie = `${KEY}=${encodeURIComponent(JSON.stringify(core))}; Max-Age=34560000; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
  } catch {}
  try { db?.transaction('s', 'readwrite', { durability: 'strict' }).objectStore('s').put(JSON.parse(JSON.stringify(s)), KEY); } catch {}
}
// Tablets that forget everything start with the wait, so closing and reopening is never a shortcut.
export const forgetful = ua => /Android|Silk|\bKF[A-Z]{2,}/.test(ua);
