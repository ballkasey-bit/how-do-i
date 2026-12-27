import { makeIndex } from './search.js';
import * as L from './lock.js';
import { mount } from './player.js';
import { ideasFor } from './ideas.js';
import * as memory from './memory.js';

const app = document.getElementById('app'), say = t => { document.getElementById('say').textContent = t; };
const KEY = 'how-do-i';
let S = L.fresh(), kept = [], ready = false;
const save = () => { if (ready) memory.save(S); };
const get = async p => { const r = await fetch(p); if (!r.ok) throw Error(p); return r.json(); };
let lastList, lib, cfg, search, player, tick, byId = new Map();

const el = (tag, props = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) k.startsWith('on') ? n.addEventListener(k.slice(2), v) : k in n && k !== 'list' ? n[k] = v : n.setAttribute(k, v);
  n.append(...kids.flat().filter(x => x != null && x !== false)); return n;
};
const clock = s => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; };
const mins = s => `${Math.max(1, Math.round(s / 60))} min`;
const info = id => { const v = byId.get(id); return v && { id, title: v[1], ch: lib.channels[v[2]], len: v[3] }; };
const show = (...n) => { clearInterval(tick); player?.remove(); player = null; app.className = ''; app.replaceChildren(...n.flat().filter(Boolean)); scrollTo(0, 0); };
const pic = (v, n) => { // mq1-3 are frames from the video, not the creator's cover image
  const box = el('div', { className: 'pic' });
  box.append(el('img', { src: `https://i.ytimg.com/vi/${v.id}/mq${n}.jpg`, alt: '', loading: 'lazy', onerror: () => box.replaceChildren(v.ch.s[0]) })); return box;
};
const adult = v => v.ch.g ? el('span', { className: 'adult' }, 'Get a grown-up') : null;

function nav() {
  return el('nav', {}, el('button', { className: 'quiet home', onclick: () => home() }, 'Search'),
    el('button', { className: 'quiet', onclick: () => shelf('Saved', S.saved, 'Nothing saved yet. Open a video and tap Save for later.') }, 'Saved'),
    el('button', { className: 'quiet', onclick: () => shelf('Finished', S.done, 'Videos you finish show up here.') }, 'Finished'),
    el('button', { className: 'quiet', onclick: asks }, 'Ask list'));
}
function breakNote(refresh) {
  if (!L.onBreak(S, Date.now())) return null;
  const left = el('b'), v = S.last && info(S.last);
  const set = () => { const ms = S.breakUntil - Date.now(); if (ms <= 0) { clearInterval(tick); say('You can pick a new video now.'); return refresh(); } left.textContent = `New video in ${clock(Math.ceil(ms / 1000))}`; };
  setTimeout(() => { clearInterval(tick); tick = setInterval(set, 1000); }); set();
  return el('div', { className: 'break' }, el('div', {}, left, v ? 'Or go back to the one you started.' : 'Look around and choose your next one while you wait.'),
    v && el('button', { onclick: () => watch(v.id) }, 'Go back to it'));
}
function box(q, small) {
  const input = el('input', { id: 'q', type: 'search', value: q, autocomplete: 'off', enterKeyHint: 'search', maxLength: 100, placeholder: 'solve a Rubik’s cube' });
  return el('form', { className: 'ask' + (small ? ' small' : ''), role: 'search', onsubmit: e => { e.preventDefault(); if (input.value.trim()) results(input.value.trim()); else input.focus(); } },
    el('label', { htmlFor: 'q' }, 'How do I…'), el('div', { className: 'box' }, input, el('button', { className: 'go' }, 'Find it')));
}
function home() {
  if (S.now) return watch(S.now);
  if (!lib.videos.length) return show(el('div', { className: 'end' }, el('h1', {}, 'Almost ready'), el('p', {}, 'The video library hasn’t been filled yet. Ask a grown-up to finish setup.')));
  const ideas = ideasFor(new Date(), i => search(i, 3, true).length === 3);
  show(nav(), breakNote(home), box('', false), el('div', { className: 'try' }, ideas.map(i => el('button', { onclick: () => results(i) }, i))), budget() || '');
}
const timeLeft = () => L.left(S, Date.now(), cfg.dailyMinutes);
function budget() {
  if (!cfg.dailyMinutes) return null;
  const m = Math.ceil(timeLeft() / 60);
  return el('p', { className: 'meta' }, m ? `${m} min of video left today. Pausing doesn’t use it up.` : 'That’s all the video time for today. You can still search and save for tomorrow.');
}
function timeUp(v) {
  say('Video time is done for today');
  show(el('div', { className: 'end' }, el('h1', {}, 'That’s your video time for today'), el('p', {}, `Your place in “${v.title}” is saved. It’ll be ready tomorrow.`),
    el('p', {}, 'Good time to go try what you’ve seen so far.')));
  tick = setInterval(() => { if (timeLeft() > 0) home(); }, 30000);
}
const row = id => { const v = info(id); return el('li', {}, el('button', { className: 'row', onclick: () => pick(id) }, pic(v, 2),
  el('span', {}, el('strong', {}, v.title), el('small', {}, `${v.ch.n}, ${mins(v.len)}`), ' ', adult(v)))); };
function results(q, n = 8) {
  lastList = () => results(q, n);
  const ids = search(q, 40).map(i => lib.videos[i][0]).filter(id => !S.hidden.includes(id));
  say(ids.length ? `${ids.length} videos found` : 'No videos found');
  show(nav(), breakNote(() => results(q, n)), box(q, true),
    ids.length ? el('ul', { className: 'list' }, ids.slice(0, n).map(row))
      : el('div', { className: 'pick' }, el('h1', {}, 'Nothing on that yet'), el('p', {}, 'Try different words, or put it on your ask list and show a grown-up.')),
    el('div', { className: 'acts' }, ids.length > n && el('button', { onclick: () => { const y = scrollY; results(q, n + 16); scrollTo(0, y); } }, 'Show more'),
      el('button', { onclick: e => { S.asks.unshift({ kind: 'want', q, t: Date.now() }); save(); e.target.disabled = true; e.target.textContent = 'On your ask list'; } }, 'Ask for more on this')));
}
function shelf(name, ids, empty) {
  const ok = ids.filter(id => byId.has(id) && !S.hidden.includes(id));
  show(nav(), breakNote(() => shelf(name, ids, empty)), el('h1', {}, name), ok.length ? el('ul', { className: 'list' }, ok.map(row)) : el('p', { className: 'meta' }, empty));
}
function asks() {
  const text = a => a.kind === 'want' ? `Wants videos about: ${a.q}` : `${a.kind === 'off' ? 'Said this seemed off' : 'Wouldn’t play'}: ${info(a.id)?.title || a.id} (${a.id})`;
  show(nav(), el('h1', {}, 'Ask list'), el('p', { className: 'meta' }, 'Show this to a grown-up.'),
    S.asks.length ? el('ul', {}, S.asks.map(a => el('li', {}, `${new Date(a.t).toLocaleDateString()}: ${text(a)}`))) : el('p', {}, 'Nothing here yet.'),
    el('p', { className: 'meta' }, `Tablet memory: opened ${S.opens} time${S.opens === 1 ? '' : 's'}, kept by ${kept.join(', ') || 'nothing'}.`));
}
function pick(id) {
  if (S.now) return watch(S.now);
  const v = info(id), can = L.canStart(S, id, Date.now()) && timeLeft() > 0, saved = S.saved.includes(id);
  show(nav(), breakNote(() => pick(id)), el('div', { className: 'pick' }, el('h1', {}, v.title),
    el('p', { className: 'meta' }, `${v.ch.n}, ${mins(v.len)} `, adult(v)),
    el('div', { className: 'stills' }, [1, 2, 3].map(n => pic(v, n))),
    el('p', { className: 'deal' }, `Once you start, you stick with it for the whole ${mins(v.len)}. You can pause and rewind as much as you want.`),
    timeLeft() > 0 && timeLeft() + cfg.graceMinutes * 60 < v.len ? el('p', {}, `You have ${Math.ceil(timeLeft() / 60)} min left today, so you’d finish this one tomorrow.`) : budget(),
    el('div', { className: 'acts' }, el('button', { className: 'go', disabled: !can, onclick: () => watch(id) }, 'Start it'),
      el('button', { onclick: () => { S.saved = saved ? S.saved.filter(x => x !== id) : [id, ...S.saved]; save(); pick(id); } }, saved ? 'Remove from saved' : 'Save for later'),
      el('button', { className: 'quiet', onclick: () => lastList ? lastList() : home() }, 'Keep looking'))));
}

function ask(title, body, yes, act) {
  player?.pause();
  const d = el('dialog', { onclose: () => d.remove() }, el('h2', {}, title), el('p', {}, body),
    el('div', { className: 'acts' }, el('button', { className: 'go', autofocus: true, onclick: () => { d.close(); player?.play(); } }, 'Keep watching'),
      el('button', { className: 'quiet', onclick: () => { d.close(); act(); } }, yes)));
  document.body.append(d); d.showModal();
}
function watch(id) {
  const v = info(id);
  if (!v) { S.now = null; save(); return home(); }
  if (S.now !== id && timeLeft() <= 0) return pick(id);
  if (!L.start(S, id, Date.now())) return pick(id);
  save();
  if (L.mustStop(S, Date.now(), v.len, cfg)) return timeUp(v);
  const spot = () => S.spots[id], stage = el('div', { className: 'stage' });
  const far = el('i'), at = el('i'), time = el('span', { className: 'time' }), toggle = el('button', { className: 'go' }, 'Play');
  const leave = (fn, after) => { if (document.fullscreenElement) document.exitFullscreen(); fn(); save(); after(); };
  show(stage, el('div', { className: 'bar' }, far, at), el('div', { className: 'controls' }, toggle,
    el('button', { onclick: () => player.seek(Math.max(0, spot().at - 10)) }, 'Back 10 seconds'),
    el('button', { onclick: () => { spot().at = 0; player.seek(0); player.play(); } }, 'Start over'),
    el('button', { onclick: () => stage.requestFullscreen?.() }, 'Full screen'), time,
    el('button', { className: 'quiet', onclick: () => ask('This seems off?', 'We’ll stop it, hide it and put it on your ask list for a grown-up.', 'Yes, stop and hide it', () => leave(() => L.seemsOff(S, Date.now(), cfg.breakMinutes), home)) }, 'This seems off'),
    el('button', { className: 'quiet', onclick: () => ask('Stop early?', L.neverPlayed(S) ? 'It hasn’t started playing, so there’s no wait.' : `Your place is saved, but you can’t start a different video for ${cfg.breakMinutes} minutes.`, 'Stop anyway', () => leave(() => L.quit(S, Date.now(), cfg.breakMinutes), home)) }, 'Stop early')),
    el('p', { className: 'meta' }, v.title));
  app.className = 'watch';
  let length = v.len, saidAt = 0, closed = false, beat = Date.now();
  const paint = () => { const p = spot(); if (!p) return; at.style.width = 100 * p.at / length + '%'; far.style.width = 100 * p.far / length + '%'; time.textContent = `${clock(p.at)} of ${clock(length)}`; };
  const done = () => { if (closed) return; closed = true; leave(() => L.finish(S), () => end(v)); };
  const trouble = hide => { if (closed) return; closed = true;
    leave(() => { if (hide) L.broken(S); else { S.now = null; S.last = id; } }, () => show(nav(), el('div', { className: 'end' }, el('h1', {}, 'This video won’t play'),
      el('p', {}, hide ? 'It’s hidden now, and it’s on your ask list. Pick another one.' : 'Check the Wi-Fi, then try again.'), el('div', { className: 'acts' }, el('button', { className: 'go', onclick: () => hide ? home() : watch(id) }, hide ? 'Find another' : 'Try again'))))); };
  toggle.onclick = () => player.isPlaying() ? player.pause() : player.play();
  player = mount(stage, id, spot().at, {
    state(s) {
      toggle.textContent = s === 1 || s === 3 ? 'Pause' : 'Play';
      if (s === 0) L.finished(S, length, cfg.finishedAt) ? done() : (player.seek(spot().far), player.play());
    },
    time(t, len) {
      if (closed) return; if (len) length = len;
      const now = Date.now(); if (player.isPlaying()) L.addTime(S, now, Math.min(2, (now - beat) / 1000)); beat = now;
      const back = L.progress(S, t); if (back != null) return player.seek(back);
      paint(); if (Date.now() - saidAt > 2000) { saidAt = Date.now(); save(); }
      if (length - t < 1 && L.finished(S, length, cfg.finishedAt)) return done(); // before suggestions appear
      if (L.mustStop(S, now, length, cfg)) { closed = true; leave(() => {}, () => timeUp(v)); }
    },
    error: () => trouble(true), silent: () => trouble(false), drift: () => trouble(false),
  });
  paint();
}
function end(v) {
  say('Finished');
  show(el('div', { className: 'end' }, el('h1', {}, 'You finished it. Now go try it.'), el('p', {}, v.title),
    el('div', { className: 'acts' }, el('button', { className: 'go', onclick: () => home() }, 'Find something new'), el('button', { onclick: () => watch(v.id) }, 'Watch it again'))));
}
addEventListener('pagehide', save);
addEventListener('storage', e => { if (e.key === KEY && e.newValue) { const was = S.now; S = JSON.parse(e.newValue); if (S.now !== was) home(); } });
try {
  let mem;
  [lib, cfg, mem] = await Promise.all([get('data/library.json'), get('data/settings.json'), memory.load()]);
  kept = mem.kept; S = { ...L.fresh(), ...mem.state };
  if (!mem.state && cfg.waitWhenForgotten && memory.forgetful(navigator.userAgent)) S.breakUntil = Date.now() + cfg.breakMinutes * 60000;
  S.opens = (S.opens || 0) + 1; ready = true; save();
  for (const v of lib.videos) byId.set(v[0], v);
  search = makeIndex(lib); home();
} catch (e) { console.error(e); show(el('div', { className: 'end' }, el('h1', {}, 'Couldn’t load'), el('button', { className: 'go', onclick: () => location.reload() }, 'Try again'))); }
