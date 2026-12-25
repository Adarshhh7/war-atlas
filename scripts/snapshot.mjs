// Saves the live sources so the site opens fast and still works if a source is down.
import { writeFileSync, readFileSync, existsSync } from 'node:fs'; import { parseHTML } from 'linkedom'; import * as live from '../js/live.js';
live.configure({ parse: h => parseHTML(h).document });
const file = new URL('../data/snapshot.json', import.meta.url), old = existsSync(file) ? JSON.parse(readFileSync(file)) : {}, out = { ...old, at: new Date().toISOString() };
const need = { personnel: v => Object.keys(v).length > 100, conflicts: v => v.length > 10, news: v => v.length > 0, people: v => Object.keys(v).length > 150 };
let bad = 0;
for (const k of Object.keys(need)) try { const v = await live[k](); const n = v.length ?? Object.keys(v).length; if (!need[k](v)) throw new Error('only ' + n + ' rows'); out[k] = v; console.log('ok', k, n); } catch (e) { bad++; console.log('FAILED', k, e.message); }
const read = f => JSON.parse(readFileSync(new URL('../data/' + f, import.meta.url))), gear = read('gear.json'), art = new URL('../data/articles.json', import.meta.url), had = existsSync(art) ? JSON.parse(readFileSync(art)) : {};
const titles = [...new Set([...Object.values(gear).flatMap(g => [g.force, ...g.air, ...g.land, ...g.sea, ...g.special]), ...read('groups.json').groups.map(g => g.name)])];
const saved = {}, wait = ms => new Promise(r => setTimeout(r, ms));
for (let i = 0; i < titles.length; i += 20) for (let t = 1; ; t++) try { await wait(4000); Object.assign(saved, await live.articles(titles.slice(i, i + 20))); break; } catch (e) { if (t === 5) { bad++; console.log('FAILED articles', i, e.message.slice(0, 60)); break; } await wait(15000 * t); }
const keep = {}; for (const t of titles) if (saved[t] ?? had[t]) keep[t] = saved[t] ?? had[t];
console.log('articles', Object.keys(keep).length, 'of', titles.length, '; missing:', titles.filter(t => !keep[t]).join(' | ') || 'none', '; no photo:', titles.filter(t => keep[t] && !keep[t].img).join(' | ') || 'none');
writeFileSync(art, JSON.stringify(keep, null, 0)); writeFileSync(file, JSON.stringify(out)); if (bad) process.exitCode = 1;
