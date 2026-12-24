// "Pick one, stick with it" rules. Pure functions over a plain state object, so they can be tested.
export const fresh = () => ({ now: null, breakUntil: 0, last: null, offDay: '', hidden: [], done: [], saved: [], asks: [], spots: {}, used: { day: '', sec: 0 } });
const day = t => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; };

export const onBreak = (s, t) => t < s.breakUntil;
export function canStart(s, id, t) {
  if (s.now) return s.now === id;
  return !s.hidden.includes(id) && (!onBreak(s, t) || id === s.last);
}
export function start(s, id, t) {
  if (!canStart(s, id, t)) return false;
  s.now = id; s.last = id; s.breakUntil = 0;
  s.spots[id] ||= { at: 0, far: 0 };
  return true;
}
// Called as the video plays. Returns a time to jump back to when they skipped ahead, else null.
export function progress(s, at, slack = 4) {
  const p = s.spots[s.now];
  if (!p) return null;
  if (at > p.far + slack) return p.far;
  p.at = at; p.far = Math.max(p.far, at);
  return null;
}
export const finished = (s, length, share) => !!s.now && length > 0 && s.spots[s.now].far >= length * share;
export function finish(s) {
  const id = s.now; if (!id) return;
  s.done = [id, ...s.done.filter(x => x !== id)].slice(0, 200);
  delete s.spots[id]; s.now = null; s.last = null; s.breakUntil = 0;
}
export const neverPlayed = s => (s.spots[s.now]?.far || 0) < 1;
// Leaving a video that never started playing costs nothing.
export function quit(s, t, minutes) { const free = neverPlayed(s); s.now = null; s.breakUntil = free ? 0 : t + minutes * 60000; }
export function seemsOff(s, t, minutes) {
  const id = s.now, first = s.offDay !== day(t);
  s.hidden.push(id); s.asks.unshift({ kind: 'off', id, t }); delete s.spots[id];
  s.offDay = day(t); s.now = null; s.last = null; s.breakUntil = first ? 0 : t + minutes * 60000;
}
export function broken(s) { const id = s.now; s.hidden.push(id); s.asks.unshift({ kind: 'broken', id, t: Date.now() }); delete s.spots[id]; s.now = null; s.last = null; }

// Daily budget: only time spent actually playing counts. dailyMinutes 0 means no limit.
export function addTime(s, t, sec) { if (s.used.day !== day(t)) s.used = { day: day(t), sec: 0 }; s.used.sec += sec; }
export const left = (s, t, minutes) => !minutes ? Infinity : Math.max(0, minutes * 60 - (s.used.day === day(t) ? s.used.sec : 0));
export const mustStop = (s, t, length, cfg) => left(s, t, cfg.dailyMinutes) <= 0 && length - (s.spots[s.now]?.far || 0) > cfg.graceMinutes * 60;
