// Saves the live sources so the site opens fast and still works if a source is down.
import { writeFileSync, readFileSync, existsSync, mkdirSync } from 'node:fs'; import { createHash } from 'node:crypto'; import { parseHTML } from 'linkedom'; import * as live from '../js/live.js';
live.configure({ parse: h => parseHTML(h).document });
const file = new URL('../data/snapshot.json', import.meta.url), old = existsSync(file) ? JSON.parse(readFileSync(file)) : {}, out = { ...old, at: new Date().toISOString() };
out.stories ??= {};
for (const story of live.STORIES) for (let t = 1; t < 5; t++) try { await new Promise(r => setTimeout(r, 6500 * t)); const h = await live.headlines(story); if (h.length > 2) out.stories[story[0]] = h; console.log('ok headlines', story[0], h.length); break; } catch (e) { console.log('FAILED headlines', story[0], e.message.slice(0, 80)); }
const need = { personnel: v => Object.keys(v).length > 100, conflicts: v => v.length > 10, news: v => v.length > 0, people: v => Object.keys(v).length > 150 };
let bad = 0;
for (const k of Object.keys(need)) try { const v = await live[k](); const n = v.length ?? Object.keys(v).length; if (!need[k](v)) throw new Error('only ' + n + ' rows'); out[k] = v; console.log('ok', k, n); } catch (e) { bad++; console.log('FAILED', k, e.message); }
const read = f => JSON.parse(readFileSync(new URL('../data/' + f, import.meta.url))), gear = read('gear.json'), art = new URL('../data/articles.json', import.meta.url), had = existsSync(art) ? JSON.parse(readFileSync(art)) : {};
const titles = [...new Set([...Object.values(gear).flatMap(g => [g.force, ...g.air, ...g.land, ...g.sea, ...g.special]), ...read('groups.json').groups.map(g => g.name)])];
const saved = {}, wait = ms => new Promise(r => setTimeout(r, ms));
for (let i = 0; i < titles.length; i += 20) for (let t = 1; ; t++) try { await wait(4000); Object.assign(saved, await live.articles(titles.slice(i, i + 20))); break; } catch (e) { if (t === 5) { bad++; console.log('FAILED articles', i, e.message.slice(0, 60)); break; } await wait(15000 * t); }
const keep = {}; for (const t of titles) if (saved[t] ?? had[t]) keep[t] = saved[t] ?? had[t];
console.log('articles', Object.keys(keep).length, 'of', titles.length, '; missing:', titles.filter(t => !keep[t]).join(' | ') || 'none', '; no photo:', titles.filter(t => keep[t] && !keep[t].img).join(' | ') || 'none');
// Photos are saved in the project, each with a link to its author and licence on Wikimedia.
mkdirSync(new URL('../img/', import.meta.url), { recursive: true }); let got = 0, lost = 0;
for (const [t, a] of Object.entries(keep)) { if (!a.img) continue; const name = createHash('sha1').update(a.file ?? a.img).digest('hex').slice(0, 12) + (/\.png$/i.test(a.img) ? '.png' : '.jpg'), path = new URL('../img/' + name, import.meta.url); if (!existsSync(path)) { try { await wait(700); const r = await fetch(a.img, { headers: { 'User-Agent': 'war-atlas snapshot (github.com/Adarshhh7/war-atlas)' } }); if (!r.ok) throw new Error(r.status); writeFileSync(path, Buffer.from(await r.arrayBuffer())); got++; } catch (e) { lost++; if (lost < 4) console.log('FAILED photo', t, e.message); if (e.message === '429') await wait(20000); continue; } } a.local = 'img/' + name; }
console.log('photos saved', got, 'lost', lost, 'usable', Object.values(keep).filter(a => a.local).length); writeFileSync(art, JSON.stringify(keep, null, 0)); writeFileSync(file, JSON.stringify(out)); if (bad) process.exitCode = 1;
