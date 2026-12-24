// Small typo-tolerant search over titles, channel names and channel skill words.
const STOP = new Set('a an the to of for in on and or how do does i you your my me is it can with make learn want what from at'.split(' '));
const SAME = { cube: ['rubiks'], rubix: ['rubiks'], rubik: ['rubiks'], bicycle: ['bike'], bike: ['bicycle'], fix: ['repair'], repair: ['fix'],
  colouring: ['coloring'], colour: ['color'], cookie: ['cookies'], sketch: ['draw'], draw: ['sketch'], car: ['auto'], sew: ['sewing'], code: ['coding', 'programming'], coding: ['programming'] };
export const stem = w => {
  if (w.length > 5 && w.endsWith('ing')) { w = w.slice(0, -3); return /(.)\1$/.test(w) && !/(ll|ss)$/.test(w) ? w.slice(0, -1) : w; }
  if (w.length > 4 && w.endsWith('ies')) return w.slice(0, -3) + 'y';
  if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) return w.slice(0, -1);
  return w;
};
export const words = t => t.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f'’]/g, '').match(/[\p{L}\p{N}]+/gu) || [];
const drop = w => w.length > 4 && w.endsWith('e') ? w.slice(0, -1) : w; // bake / baking
const key = w => drop(stem(w));

export function near(a, b, max) { // edit distance with swaps, stops early
  if (Math.abs(a.length - b.length) > max) return false;
  let p2 = [], p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const c = [i]; let low = i;
    for (let j = 1; j <= b.length; j++) {
      c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], p2[j - 2] + 1);
      if (c[j] < low) low = c[j];
    }
    if (low > max) return false;
    p2 = p; p = c;
  }
  return p[b.length] <= max;
}

export function makeIndex(lib) {
  const title = new Map(), chan = new Map();
  const add = (m, w, i) => { let s = m.get(w); if (!s) m.set(w, s = new Set()); s.add(i); };
  lib.videos.forEach((v, i) => { for (const w of words(v[1])) add(title, key(w), i); });
  lib.channels.forEach((c, i) => { for (const w of words([c.n, c.s, ...c.k].join(' '))) add(chan, key(w), i); });
  const vocab = [...new Set([...title.keys(), ...chan.keys()])];

  return function search(q, limit = 60) {
    const terms = [...new Set(words(q))].filter(w => !STOP.has(w));
    if (!terms.length) return [];
    const total = new Map(), hits = new Map();
    for (const t of terms) {
      const best = new Map(), k = key(t);
      const use = (w, weight) => {
        for (const i of title.get(w) || []) best.set(i, Math.max(best.get(i) || 0, weight));
        const cs = chan.get(w);
        if (cs) lib.videos.forEach((v, i) => { if (cs.has(v[2])) best.set(i, Math.max(best.get(i) || 0, weight * .35)); });
      };
      use(k, 10);
      for (const s of SAME[t] || SAME[stem(t)] || []) use(key(s), 8);
      if (k.length >= 3) for (const w of vocab) if (w !== k && w.startsWith(k)) use(w, 6);
      if (!best.size && k.length >= 4) for (const w of vocab) if (near(k, w, k.length > 6 ? 2 : 1)) use(w, 4);
      for (const [i, s] of best) { total.set(i, (total.get(i) || 0) + s); hits.set(i, (hits.get(i) || 0) + 1); }
    }
    const need = Math.ceil(terms.length / 2);
    return [...total].filter(([i]) => hits.get(i) >= need)
      .map(([i, s]) => [i, s * hits.get(i) / terms.length + Math.log10(lib.videos[i][4] + 1) * .4])
      .sort((a, b) => b[1] - a[1]).slice(0, limit).map(([i]) => i);
  };
}
