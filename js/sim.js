// War simulator. Pure functions, no DOM, so it can be tested in Node.
// It compares published numbers; it cannot see morale, training, leadership, terrain or luck.
export function rng(seed) { return () => { seed |= 0; seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export function distanceKm([a, b], [c, d]) {
  const r = Math.PI / 180, h = Math.sin((d - b) * r / 2) ** 2 + Math.cos(b * r) * Math.cos(d * r) * Math.sin((c - a) * r / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
export function spending(c) { return c.spend ?? Math.max(0.05, (c.active ?? 5000) * 8000 / 1e9); } // rough floor when SIPRI's top 40 has no figure
export function strength(c) {
  const active = c.active ?? 5000, spend = spending(c), tech = clamp(Math.log10(spend * 1e9 / active) - 3.5, 0, 2.5) / 2.5;
  return 100 * (0.38 * (spend / 954) ** 0.55 + 0.2 * ((active + 0.2 * (c.reserve ?? 0)) / 2.2e6) ** 0.7 + 0.12 * ((c.tanks ?? 0) / 5870) ** 0.6
    + 0.16 * ((c.fighters ?? 0) / 1791) ** 0.7 + 0.06 * ((c.subs ?? 0) / 66) ** 0.7 + 0.08 * tech);
}
// Share of a country's strength that can act far from home.
export function reach(c, km) { return 1 / (1 + Math.max(0, km - 800) / (1200 + 9000 * (spending(c) / 954) ** 0.5)); }
export function defenders(target, attacker, pacts) {
  const out = new Map(), refused = new Map();
  for (const p of pacts) {
    if (!p.members.includes(target)) continue;
    for (const m of p.members) {
      if (m === target || m === attacker) continue;
      if (p.members.includes(attacker) || pacts.some(q => q.members.includes(m) && q.members.includes(attacker))) refused.set(m, p.name);
      else out.set(m, p.name);
    }
  }
  for (const m of out.keys()) refused.delete(m);
  return { join: out, torn: refused };
}
const ISLANDS = new Set(['Taiwan','Japan','United Kingdom','Ireland','Iceland','Australia','New Zealand','Philippines','Indonesia','Sri Lanka','Cuba','Madagascar','Cyprus','Singapore','Bahrain']);
const COMMIT = 0.55; // allies rarely send everything
export function sides({ attacker, defender, helpA = [], helpD = [], data, busy = {} }) {
  const at = data[defender].at, both = new Set([attacker, defender]);
  const ready = n => both.has(n) ? 1 : 1 - (busy[n] ?? 0);
  const sea = ISLANDS.has(defender) || ISLANDS.has(attacker) ? 0.65 : 1; // landing by sea is far harder
  const eff = (n, f) => strength(data[n]) * f * ready(n);
  const A = eff(attacker, sea * reach(data[attacker], distanceKm(data[attacker].at, at))) + helpA.reduce((s, n) => s + eff(n, COMMIT * reach(data[n], distanceKm(data[n].at, at))), 0);
  const D = eff(defender, 1.35) + helpD.reduce((s, n) => s + eff(n, COMMIT * reach(data[n], distanceKm(data[n].at, at))), 0);
  const eco = (h, l) => [h, ...l].reduce((s, n) => s + spending(data[n]), 0);
  return { A, D, ecoA: eco(attacker, helpA), ecoD: eco(defender, helpD) };
}
const MAX = 60;
// Training, morale and leadership are unknown, so each run draws them at random. The spread is wide on purpose.
const quality = r => Math.exp(0.42 * Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r()));
function one(s, nukeA, nukeD, risk, r) {
  let a = 1, d = 1; const path = [[1, 1]], qa = quality(r), qd = quality(r);
  for (let m = 1; m <= MAX; m++) {
    const dug = 0.05 / (1 + m / 6), x = s.A * Math.sqrt(a) * qa, y = s.D * Math.sqrt(d) * qd, share = s.ecoA / (s.ecoA + s.ecoD);
    a = clamp(a - dug * clamp((y / x) ** 0.8, 0.1, 6) * (0.6 + 0.8 * r()) + 0.021 * share * a, 0, 1);
    d = clamp(d - dug * clamp((x / y) ** 0.8, 0.1, 6) * (0.6 + 0.8 * r()) + 0.021 * (1 - share) * d, 0, 1);
    path.push([a, d]);
    if (risk && ((nukeA && a < 0.55 && r() < risk) || (nukeD && d < 0.6 && r() < risk * 1.5))) return { end: 'nuclear', months: m, path };
    if (d < 0.35 && d <= a) return { end: 'attacker', months: m, path };
    if (a < 0.4) return { end: 'defender', months: m, path };
  }
  return { end: 'stalemate', months: MAX, path };
}
export function simulate(o) {
  const { runs = 800, seed = 7, nuclearRisk = 0.03, data } = o, r = rng(seed), s = sides(o);
  const nuke = (h, l = []) => [h, ...l].some(n => data[n].nukes > 0), nA = nuke(o.attacker, o.helpA), nD = nuke(o.defender, o.helpD);
  const all = Array.from({ length: runs }, () => one(s, nA, nD, nuclearRisk, r)), odds = { attacker: 0, defender: 0, stalemate: 0, nuclear: 0 };
  for (const x of all) odds[x.end] += 1 / runs;
  const top = Object.keys(odds).sort((a, b) => odds[b] - odds[a])[0], same = all.filter(x => x.end === top).sort((a, b) => a.months - b.months);
  const q = p => same[Math.floor(p * (same.length - 1))].months;
  return { ...s, odds, likely: top, months: { low: q(0.1), mid: q(0.5), high: q(0.9) }, path: same[Math.floor(same.length / 2)].path, nuclearArmed: nA || nD };
}
// Human cost, as ranges. Displacement range follows recent wars; mental health uses WHO's one in five.
export function humanCost({ pop, students, beds, doctors }, months, isTarget) {
  if (!pop) return null;
  const t = clamp(months / 12, 0.15, 2), lo = isTarget ? 0.06 : 0.002, hi = isTarget ? 0.22 : 0.02, k = Math.sqrt(t);
  const range = (n, a, b) => [n * Math.min(a * k, 0.6), n * Math.min(b * k, 0.6)];
  const displaced = range(pop, lo, hi);
  return { displaced, students: students ? range(students, isTarget ? 0.15 : 0.01, isTarget ? 0.5 : 0.05) : null, mental: isTarget ? pop * 0.22 : displaced[1] * 0.22,
    beds: beds ? pop * beds / 1000 : null, doctors: doctors ? pop * doctors / 1000 : null };
}
