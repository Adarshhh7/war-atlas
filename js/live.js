// Live public sources: Wikipedia (CC BY-SA) and the World Bank (CC BY). Works in the browser and in Node.
const WIKI = 'https://en.wikipedia.org/w/api.php?origin=*&format=json&formatversion=2&';
let get = async url => { const r = await fetch(url, { headers: globalThis.window ? {} : { 'User-Agent': 'war-atlas snapshot (github.com/Adarshhh7/war-atlas)' } }); if (!r.ok) throw new Error(r.status + ' ' + url); return r.json(); };
let parse = html => new DOMParser().parseFromString(html, 'text/html');
export function configure(o) { get = o.get ?? get; parse = o.parse ?? parse; }
const wiki = p => get(WIKI + new URLSearchParams(p));
const pageDoc = async page => { const j = await wiki({ action: 'parse', page, prop: 'text', redirects: 1, disabletoc: 1 }); if (j.error) throw new Error(j.error.info); return parse(`<!doctype html><body>${j.parse.text}</body>`); };
const clean = s => s.replace(/\[[^\]]*\]/g, '').replace(/\s+/g, ' ').trim();
const num = s => { const m = clean(s).replace(/,/g, '').match(/\d+/); return m ? +m[0] : 0; };
const ALIAS = { 'Czech Republic': 'Czechia', 'Democratic Republic of the Congo': 'DR Congo', 'Türkiye': 'Turkey', "Côte d'Ivoire": 'Ivory Coast' };

export async function articles(titles) {
  const out = {};
  for (let i = 0; i < titles.length; i += 20) {
    const j = await wiki({ action: 'query', prop: 'pageimages|extracts|info', inprop: 'url', exintro: 1, explaintext: 1, exsentences: 2, exlimit: 20, piprop: 'thumbnail|name', pithumbsize: 500, pilimit: 20, redirects: 1, titles: titles.slice(i, i + 20).join('|') });
    const back = {}; for (const r of [...(j.query.normalized ?? []), ...(j.query.redirects ?? [])]) (back[r.to] ??= []).push(r.from);
    for (const p of j.query.pages) { if (p.missing) continue; const v = { title: p.title, text: p.extract ?? '', img: p.thumbnail?.source ?? null, file: p.pageimage ?? null, url: p.fullurl }; const names = [p.title]; for (let k = 0; k < names.length; k++) { out[names[k]] = v; names.push(...(back[names[k]] ?? []).filter(x => !names.includes(x))); } }
  }
  return out;
}
export async function personnel() {
  const doc = await pageDoc('List of countries by number of military and paramilitary personnel'), out = {};
  for (const t of doc.querySelectorAll('table.wikitable')) {
    const head = [...t.querySelectorAll('tr')].slice(0, 2).flatMap(r => [...r.querySelectorAll('th')]).map(h => clean(h.textContent).toLowerCase());
    if (!head.some(h => h.startsWith('active')) || !head.some(h => h.startsWith('reserve'))) continue;
    for (const r of t.querySelectorAll('tr')) {
      const link = r.querySelector('a[title]'), n = [...r.querySelectorAll('td')].filter(c => !c.querySelector('a[title]') || /^\d/.test(clean(c.textContent))).map(c => num(c.textContent));
      const raw = clean(r.querySelector('th,td')?.textContent ?? ''), name = ALIAS[raw] ?? raw;
      if (link && n.length >= 3 && n[0] > 0) out[name] = { active: n[0], reserve: n[1], para: n[2] };
    }
  }
  return out;
}
export async function conflicts() {
  const doc = await pageDoc('List of ongoing armed conflicts'), out = [];
  for (const t of doc.querySelectorAll('table.wikitable')) {
    const head = [...(t.querySelector('tr')?.querySelectorAll('th') ?? [])].map(h => clean(h.textContent).toLowerCase()), c = head.findIndex(h => h.startsWith('conflict')), l = head.findIndex(h => h.startsWith('location'));
    if (c < 0 || l < 0) continue;
    for (const r of [...t.querySelectorAll('tr')].slice(1)) { const d = [...r.children]; if (d.length <= l) continue; const places = [...d[l].querySelectorAll('a[title]')].map(a => clean(a.textContent)).filter(Boolean); out.push({ since: num(d[0].textContent), name: clean(d[c].querySelector('a')?.textContent ?? d[c].textContent).slice(0, 90), places: [...new Set(places.map(p => ALIAS[p] ?? p))], level: out.level }); }
  }
  return out;
}
const MONTHS = 'January February March April May June July August September October November December'.split(' ');
export async function news(days = 5, now = new Date()) {
  const jobs = Array.from({ length: days }, async (_, i) => {
    const d = new Date(now - i * 864e5), page = `Portal:Current events/${d.getUTCFullYear()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
    try {
      const doc = await pageDoc(page), out = [];
      const head = [...doc.querySelectorAll('p,b,h2,h3,h4,div')].filter(e => /^Armed conflicts and attacks$/i.test(clean(e.textContent))).pop();
      let n = head; while (n && !n.nextElementSibling) n = n.parentElement; n = n?.nextElementSibling;
      while (n && n.tagName !== 'UL') n = n.nextElementSibling;
      if (!n) return out;
      for (const li of n.querySelectorAll('li')) { if (li.querySelector('ul')) continue; const a = li.querySelector('a.external'); const text = clean(li.textContent).replace(/\s*\([^()]*\)\s*$/, ''); if (text) out.push({ date: d.toISOString().slice(0, 10), text, url: a?.getAttribute('href') ?? null, src: a ? clean(a.textContent).replace(/[()]/g, '') : 'Wikipedia' }); }
      return out;
    } catch { return []; }
  });
  return (await Promise.all(jobs)).flat();
}
export const INDICATORS = { pop: 'SP.POP.TOTL', beds: 'SH.MED.BEDS.ZS', doctors: 'SH.MED.PHYS.ZS', primary: 'SE.PRM.ENRL', secondary: 'SE.SEC.ENRL', tertiary: 'SE.TER.ENRL', refugees: 'SM.POP.REFG.OR', water: 'SH.H2O.SMDW.ZS', gdp: 'NY.GDP.MKTP.CD' };
export async function people(iso = 'all') {
  const out = {};
  await Promise.all(Object.entries(INDICATORS).map(async ([k, id]) => {
    const j = await get(`https://api.worldbank.org/v2/country/${iso}/indicator/${id}?format=json&mrnev=1&per_page=400`);
    for (const r of j[1] ?? []) if (r.value != null) (out[r.countryiso3code] ??= {})[k] = [r.value, r.date];
  }));
  return out;
}
export function mentions(items, country) { const extra = { 'United States': /\b(United States|U\.S\.|US|American)\b/, 'United Kingdom': /\b(United Kingdom|UK|British)\b/, Russia: /\bRussian?\b/, Ukraine: /\bUkrain/, Israel: /\bIsraeli?\b/, Iran: /\bIran/, Pakistan: /\bPakistan/, China: /\b(China|Chinese)\b/ }; const re = extra[country] ?? new RegExp('\\b' + country.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')); return items.filter(i => re.test(i.text)); }
// Countries already in the war news have less to send elsewhere: 4% per report, at most 30%.
export function busy(items, names) { const o = {}; for (const n of names) { const k = mentions(items, n).length; if (k) o[n] = Math.min(0.3, 0.04 * k); } return o; }
// The same story as told by news outlets in different countries. Source: the GDELT Project.
export const STORIES = [['Russia and Ukraine', 'russia ukraine ceasefire', /russia|ukrain|putin|zelensk|kyiv|moscow/i], ['Iran and Israel', 'iran israel war', /iran|tehran|hormuz/i], ['Yemen and the Red Sea', 'houthi yemen', /houthi|yemen|red sea/i], ['China and Taiwan', 'china taiwan military', /taiwan|taipei/i], ['Sudan', 'sudan war', /sudan|darfur|khartoum/i]];
export const about = (story, title) => STORIES.find(s => s[0] === story)?.[2].test(title);
export async function headlines([story, query]) {
  const j = await get('https://api.gdeltproject.org/api/v2/doc/doc?' + new URLSearchParams({ query: query + ' sourcelang:english', mode: 'artlist', format: 'json', maxrecords: 100, timespan: '3d', sort: 'hybridrel' })), seen = new Set(), out = [];
  for (const a of j.articles ?? []) { const c = a.sourcecountry; if (!c || seen.has(c) || !a.title || !about(story, a.title)) continue; seen.add(c); out.push({ country: c, title: a.title.replace(/\s+([,.:;!?'’%])/g, '$1').replace(/\s*[|]\s.*$/, ''), site: a.domain, url: a.url, date: (a.seendate ?? '').replace(/^(\d{4})(\d\d)(\d\d).*/, '$1-$2-$3') }); }
  return out;
}
