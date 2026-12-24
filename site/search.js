// Small typo-tolerant search over titles, channel names and channel skill words.
const STOP = new Set('a an the to of for in on and or how do does i you your my me is it can with make learn want what from at about work works get some this that be are use using good better best'.split(' '));
// Helpful but not required: "bake cookies" should find a cookie recipe that never says bake.
const SOFT = new Set('bake cook play build fix train grow fold solve win set start care take read sing do teach code put'.split(' '));
const TEACHES = /\b(how to|tutorial|beginners?|easy|step[- ]by[- ]step|lessons?|for kids|guide|basics|learn|explained|recipe|all about|what (is|are))\b/i;
const CHATTER = /\b(attempting|challenge|versus|vs|reviews?|live|podcast|reacts?|vlog|q&a|giveaway|unboxing|trailer|announcement|interview|members)\b/i;
const SAME = { cube: ['rubiks'], rubix: ['rubiks'], rubik: ['rubiks'], bicycle: ['bike'], bike: ['bicycle'], fix: ['repair'], repair: ['fix'],
  colouring: ['coloring'], colour: ['color'], cookie: ['cookies'], sketch: ['draw'], draw: ['sketch'], car: ['auto'], sew: ['sewing'], code: ['coding', 'programming'], coding: ['programming'] };
export const stem = w => {
  if (w.length > 5 && w.endsWith('ing')) { w = w.slice(0, -3); return /(.)\1$/.test(w) && !/(ll|ss)$/.test(w) ? w.slice(0, -1) : w; }
  if (w.length > 4 && w.endsWith('ies')) return w.slice(0, -3) + 'y';
  if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) return w.slice(0, -1);
  return w;
};
export const words = t => t.toLowerCase().normalize('NFKD').replace(/\byo[- ]yo/g, 'yoyo').replace(/\bpop[- ]up/g, 'popup').replace(/[\u0300-\u036f'’]/g, '').match(/[\p{L}\p{N}]+/gu) || [];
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
  const title = new Map(), chan = new Map(), byChan = lib.channels.map(() => []);
  const add = (m, w, i) => { let x = m.get(w); if (!x) m.set(w, x = new Set()); x.add(i); };
  const tone = lib.videos.map((v, i) => {
    byChan[v[2]].push(i); for (const w of words(v[1])) add(title, key(w), i);
    return (TEACHES.test(v[1]) ? 1.3 : 1) * (CHATTER.test(v[1]) ? .7 : 1);
  });
  lib.channels.forEach((c, i) => { for (const w of words([c.n, c.s, ...c.k].join(' '))) add(chan, key(w), i); });
  const vocab = [...new Set([...title.keys(), ...chan.keys()])], N = lib.videos.length;
  const rare = n => Math.log(1 + N / (1 + n)); // unusual words say more about what they want

  return function search(q, limit = 60, every = false) {
    const terms = [...new Set(words(q))].filter(w => !STOP.has(w));
    if (!terms.length) return [];
    const hard = terms.filter(t => !SOFT.has(t)), must = new Set(hard.length ? hard : terms);
    const total = new Map(), hits = new Map();
    for (const t of terms) {
      const best = new Map(), k = key(t), part = must.has(t) ? 1 : .5;
      const up = (i, s) => { if (s > (best.get(i) || 0)) best.set(i, s); };
      const use = (w, weight) => {
        const inTitle = title.get(w), cs = chan.get(w);
        if (inTitle) { const s = weight * rare(inTitle.size); for (const i of inTitle) up(i, s); }
        if (cs) { let n = 0; for (const c of cs) n += byChan[c].length; const s = weight * .35 * rare(n); for (const c of cs) for (const i of byChan[c]) up(i, s); }
      };
      use(k, 10);
      for (const s of SAME[t] || SAME[stem(t)] || []) use(key(s), 8);
      const exact = best.size;
      if (k.length >= 3) for (const w of vocab) if (w !== k && w.startsWith(k) && w.length <= k.length + (exact ? 3 : 6)) use(w, exact ? 4 : 6);
      if (!best.size && k.length >= 4) for (const w of vocab) if (near(k, w, k.length > 6 ? 2 : 1)) use(w, 4);
      for (const [i, s] of best) { total.set(i, (total.get(i) || 0) + s * part); if (must.has(t)) hits.set(i, (hits.get(i) || 0) + 1); }
    }
    const need = every ? must.size : Math.ceil(must.size / 2);
    return [...total].filter(([i]) => (hits.get(i) || 0) >= need)
      .map(([i, s]) => [i, s * tone[i] * hits.get(i) / must.size + Math.log10(lib.videos[i][4] + 1)])
      .sort((a, b) => b[1] - a[1]).slice(0, limit).map(([i]) => i);
  };
}
