// Saves the live sources so the site opens fast and still works if a source is down.
import { writeFileSync, readFileSync, existsSync } from 'node:fs'; import { parseHTML } from 'linkedom'; import * as live from '../js/live.js';
live.configure({ parse: h => parseHTML(h).document });
const file = new URL('../data/snapshot.json', import.meta.url), old = existsSync(file) ? JSON.parse(readFileSync(file)) : {}, out = { ...old, at: new Date().toISOString() };
const need = { personnel: v => Object.keys(v).length > 100, conflicts: v => v.length > 10, news: v => v.length > 0, people: v => Object.keys(v).length > 150 };
let bad = 0;
for (const k of Object.keys(need)) try { const v = await live[k](); const n = v.length ?? Object.keys(v).length; if (!need[k](v)) throw new Error('only ' + n + ' rows'); out[k] = v; console.log('ok', k, n); } catch (e) { bad++; console.log('FAILED', k, e.message); }
const gear = JSON.parse(readFileSync(new URL('../data/gear.json', import.meta.url))), titles = [...new Set(Object.values(gear).flatMap(g => [g.force, ...g.air, ...g.land, ...g.sea, ...g.special]))];
try { const a = await live.articles(titles); console.log('gear', titles.length, 'missing:', titles.filter(t => !a[t]).join(' | ') || 'none', '; no photo:', titles.filter(t => a[t] && !a[t].img).join(' | ') || 'none'); } catch (e) { bad++; console.log('FAILED gear', e.message); }
writeFileSync(file, JSON.stringify(out)); if (bad) process.exitCode = 1;
