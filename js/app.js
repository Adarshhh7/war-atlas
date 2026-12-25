import { simulate, defenders, strength, humanCost } from './sim.js';
import * as live from './live.js';
import { createGlobe } from './globe.js';
const $ = id => document.getElementById(id), panel = $('panel');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), link = (u, t) => /^https?:\/\//.test(u ?? '') ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>` : esc(t);
const F = d3.format(','), big = n => n == null ? 'No figure' : n >= 1e9 ? (n / 1e9).toFixed(2) + ' billion' : n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + ' million' : n >= 1e4 ? F(Math.round(n / 1000) * 1000) : F(Math.round(n));
const pct = p => p > 0.95 ? 'over 95%' : p > 0 && p < 0.01 ? 'under 1%' : Math.round(p * 100) + '%', when = d => new Date(d).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const load = f => fetch('data/' + f).then(r => r.ok ? r.json() : null).catch(() => null);

const [world, forces, alliances, gear, groups, extra, snap, saved] = await Promise.all(['world.json', 'forces.json', 'alliances.json', 'gear.json', 'groups.json', 'people.json', 'snapshot.json', 'articles.json'].map(load));
const C = forces.countries, names = Object.keys(C).filter(n => !['Antarctica', 'French Southern and Antarctic Lands', 'Falkland Islands', 'New Caledonia', 'Puerto Rico', 'Greenland', 'Western Sahara'].includes(n)).sort();
const byId = Object.fromEntries(Object.entries(C).map(([n, c]) => [c.id, n])), shapes = topojson.feature(world, world.objects.countries).features;
const nameOf = f => byId[f.id] ?? f.properties.name;
let S = { news: snap?.news ?? [], conflicts: snap?.conflicts ?? [], people: snap?.people ?? {}, stories: snap?.stories ?? {}, at: snap?.at, live: false }, art = saved ?? {}, busy = {};
const applyForces = p => { for (const [n, v] of Object.entries(p ?? {})) if (C[n]) Object.assign(C[n], v); };
const refreshBusy = () => { busy = live.busy(S.news, names); };
applyForces(snap?.personnel); refreshBusy();
$('names').innerHTML = names.map(n => `<option value="${esc(n)}">`).join('');

// State
let sel = 'United States', foe = null, picking = false, view = 'map', helpA = new Set(), helpD = new Set(), result = null;

// Map
const cv = $('map'), ctx = cv.getContext('2d'); let earth = null, W, H, zoom = 1, flat = false, rot = [95, -30], shift = [0, 0], proj, shade;
const setShade = () => { const v = names.map(n => strength(C[n])).sort((a, b) => a - b); shade = d3.scaleQuantile(v, ['#6d7257', '#80805f', '#969069', '#b0a577', '#cbbd89', '#e8daa2']); };
setShade();
function draw(t = 0) {
  proj = flat ? d3.geoNaturalEarth1().fitExtent([[10, 60], [W - 10, H - 70]], { type: 'Sphere' }) : d3.geoOrthographic().translate([W / 2, H / 2 + 8]).scale(Math.min(W, H - 90) / 2.1).rotate(rot);
  proj.scale(proj.scale() * zoom); if (flat) { const [x, y] = proj.translate(); proj.translate([W / 2 + (x - W / 2) * zoom + shift[0], H / 2 + (y - H / 2) * zoom + shift[1]]); }
  const p = d3.geoPath(proj, ctx), fill = (g, c) => { ctx.beginPath(); p(g); ctx.fillStyle = c; ctx.fill(); };
  ctx.clearRect(0, 0, W, H); fill({ type: 'Sphere' }, '#1b4a51'); ctx.beginPath(); p(d3.geoGraticule10()); ctx.strokeStyle = '#2b5d63'; ctx.lineWidth = 0.6; ctx.stroke();
  for (const f of shapes) { const n = nameOf(f); fill(f, n === sel ? '#c5321f' : n === foe ? '#1f5fa8' : foe && helpA.has(n) ? '#dd8a72' : foe && helpD.has(n) ? '#7fa9d3' : C[n]?.active || C[n]?.tanks != null ? shade(strength(C[n])) : '#5b6655'); ctx.strokeStyle = '#1b4a51'; ctx.lineWidth = 0.7; ctx.stroke(); }
  const dot = (n, c) => { const q = proj(C[n].at); if (!flat && d3.geoDistance(C[n].at, [-rot[0], -rot[1]]) > 1.5) return; ctx.beginPath(); ctx.arc(...q, 4, 0, 7); ctx.fillStyle = c; ctx.fill(); };
  for (const n of ['Singapore', 'Bahrain']) dot(n, n === sel ? '#c5321f' : n === foe ? '#1f5fa8' : '#e8daa2');
  if (foe) { const line = (a, b, c, w, dash) => { ctx.beginPath(); p({ type: 'LineString', coordinates: [C[a].at, C[b].at] }); ctx.strokeStyle = c; ctx.lineWidth = w; ctx.setLineDash(dash); ctx.lineDashOffset = -t / 45; ctx.stroke(); ctx.setLineDash([]); };
    for (const n of helpD) line(n, foe, '#cfe2f5', 1.3, [3, 6]); for (const n of helpA) line(n, foe, '#f3b8a6', 1.3, [3, 6]); line(sel, foe, '#ffffff', 5, []); line(sel, foe, '#c5321f', 3, [12, 7]); }
}
const still = matchMedia('(prefers-reduced-motion:reduce)').matches; let raf = 0;
const loop = t => { if (earth && !flat) { raf = 0; return; } draw(t); raf = foe && !still ? requestAnimationFrame(loop) : 0; };
const tintOf = n => n === sel ? 'rgba(214,52,30,.42)' : n === foe ? 'rgba(38,112,200,.46)' : foe && helpA.has(n) ? 'rgba(230,120,90,.32)' : foe && helpD.has(n) ? 'rgba(110,170,230,.34)' : null;
const paint = () => { earth?.paint(tintOf); if ((!earth || flat) && !raf) raf = requestAnimationFrame(loop); };
const landAt = q => shapes.some(f => d3.geoContains(f, q)), sizeOf = n => { const f = shapes.find(x => nameOf(x) === n); return f ? Math.max(0.4, Math.min(9, Math.sqrt(d3.geoArea(f)) * 57 * 0.24)) : 0.4; };
const small = ['Singapore', 'Bahrain'], nameAt = q => small.find(n => d3.geoDistance(C[n].at, q) < 0.008) ?? (f => f && nameOf(f))(shapes.find(f => d3.geoContains(f, q)));
try { earth = createGlobe($('earth'), { shapes, nameOf, isLand: landAt, onPick: q => { const n = nameAt(q); if (n) choose(n); }, onHover: (q, e) => { const n = q && nameAt(q), tip = $('tip'); tip.hidden = !n; if (n) { tip.textContent = n; const b = $('stage').getBoundingClientRect(); tip.style.left = Math.min(e.clientX - b.left + 14, b.width - tip.offsetWidth - 8) + 'px'; tip.style.top = e.clientY - b.top + 16 + 'px'; } } }); cv.hidden = true; } catch (e) { console.warn('3D is unavailable, using the drawn globe', e); $('earth').hidden = true; }
const force = n => ({ at: C[n].at, r: sizeOf(n), subs: C[n].subs > 0 });
function battle() { if (!earth) return; if (!foe) { earth.stop(); return; } const good = n => Math.min(0.8, 0.25 + strength(C[n]) / 130), side = (n, l, tint) => ({ ...force(n), tint, friends: [...l].slice(0, 8).map(x => ({ at: C[x].at, r: sizeOf(x) })) }); earth.battle({ a: side(sel, helpA, '#d6341e'), b: side(foe, helpD, '#2a72cc'), share: Math.max(0.3, Math.min(0.7, result.A / (result.A + result.D))), stopA: good(sel), stopB: good(foe) }); }
const sizer = new ResizeObserver(() => { const d = Math.min(devicePixelRatio || 1, 2); W = cv.parentElement.clientWidth; H = cv.parentElement.clientHeight; cv.width = W * d; cv.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0); if (proj === undefined) draw(); paint(); }); sizer.observe(cv.parentElement);
const at = e => { const b = cv.getBoundingClientRect(), xy = [e.clientX - b.left, e.clientY - b.top]; for (const n of ['Singapore', 'Bahrain']) { const q = proj(C[n].at); if (Math.hypot(q[0] - xy[0], q[1] - xy[1]) < 8 && (flat || d3.geoDistance(C[n].at, [-rot[0], -rot[1]]) < 1.5)) return n; }
  if (!flat && Math.hypot(xy[0] - W / 2, xy[1] - H / 2 - 8) > proj.scale()) return null; const g = proj.invert(xy), f = g && shapes.find(s => d3.geoContains(s, g)); return f ? nameOf(f) : null; };
let down = null, moved = 0;
cv.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; moved = 0; cv.setPointerCapture(e.pointerId); });
cv.addEventListener('pointermove', e => { const tip = $('tip'); if (down) { const dx = e.clientX - down[0], dy = e.clientY - down[1]; moved += Math.abs(dx) + Math.abs(dy); down = [e.clientX, e.clientY]; if (flat) shift = [shift[0] + dx, shift[1] + dy]; else { const k = 60 / proj.scale(); rot = [rot[0] + dx * k, Math.max(-80, Math.min(80, rot[1] - dy * k))]; } tip.hidden = true; paint(); return; }
  if (e.pointerType !== 'mouse') return; const n = at(e); tip.hidden = !n; if (n) { tip.textContent = n; const b = cv.getBoundingClientRect(); tip.style.left = Math.min(e.clientX - b.left + 14, W - tip.offsetWidth - 8) + 'px'; tip.style.top = e.clientY - b.top + 16 + 'px'; } });
cv.addEventListener('pointerup', e => { down = null; if (moved < 8) { const n = at(e); if (n) choose(n); } }); cv.addEventListener('pointerleave', () => { $('tip').hidden = true; });
const zoomBy = k => { if (earth && !flat) { earth.zoom(1 / k); return; } zoom = Math.max(1, Math.min(8, zoom * k)); if (zoom === 1) shift = [0, 0]; paint(); };
cv.addEventListener('wheel', e => { e.preventDefault(); zoomBy(e.deltaY < 0 ? 1.15 : 0.87); }, { passive: false });
$('in').onclick = () => zoomBy(1.5); $('out').onclick = () => zoomBy(0.66);
for (const b of ['globe', 'flat']) $(b).onclick = () => { flat = b === 'flat'; zoom = 1; shift = [0, 0]; $('globe').ariaPressed = String(!flat); $('flat').ariaPressed = String(flat); if (earth) { earth.show(!flat); cv.hidden = !flat; } paint(); };
const face = (...ns) => { const m = d3.geoCentroid({ type: 'MultiPoint', coordinates: ns.map(n => C[n].at) }); rot = [-m[0], Math.max(-60, Math.min(60, -m[1]))]; if (earth) { const s = ns.length > 1 ? d3.geoDistance(C[ns[0]].at, C[ns[1]].at) : sizeOf(ns[0]) / 14; earth.look(m, 185 + Math.min(170, s * 150)); } };

// Choosing countries
function choose(n) {
  if (!C[n]) { $('hint').textContent = `No published military figures for ${n}`; return; }
  if (picking && n !== sel) { if (!C[n].active || !C[sel].active) { $('hint').textContent = `No published soldier count for ${C[n].active ? sel : n}, so this war can't be simulated`; return; } startWar(n); return; }
  sel = n; foe = null; picking = false; view = 'map'; helpA.clear(); helpD.clear(); face(n); battle(); render();
}
function startWar(n) { foe = n; picking = false; view = 'war'; const d = defenders(foe, sel, alliances.pacts); helpD = new Set(d.join.keys()); helpA = new Set(); face(sel, foe); run(); battle(); render(); }
function run() { result = simulate({ attacker: sel, defender: foe, helpA: [...helpA], helpD: [...helpD], data: C, busy }); result.dash = 0; }
const who = n => live.mentions(S.news, n);

// Panel views
const fact = (k, v, est) => `<div><dt>${k}</dt><dd>${v == null ? '<span class="soft">No figure</span>' : typeof v === 'number' ? F(v) : v}</dd></div>`;
const newsList = (l, max = 12) => l.length ? `<ul class="list">${l.slice(0, max).map(i => `<li>${esc(i.text)} <span class="soft">${esc(i.date)}, ${link(i.url, i.src)}</span></li>`).join('')}</ul>` : '<p class="soft">Nothing in the war news of the last few days.</p>';
const pic = t => { const a = art[t]; return `<figure>${a?.local || a?.img ? `<img loading="lazy" src="${esc(a.local ?? a.img)}" alt="${esc(a.title)}">` : `<div class="no">${a ? 'No free photo' : 'Photo not loaded yet'}</div>`}<figcaption><b>${link(a?.url ?? 'https://en.wikipedia.org/wiki/' + encodeURIComponent(t), t)}</b>${a?.file ? ` <span class="soft">${link('https://en.wikipedia.org/wiki/File:' + encodeURIComponent(a.file), 'Photo credit')}</span>` : ''}</figcaption></figure>`; };
function peopleOf(n) { const p = S.people[C[n].iso] ?? {}, g = k => p[k]?.[0]; return { p, pop: g('pop'), beds: g('beds'), doctors: g('doctors'), students: (g('primary') ?? 0) + (g('secondary') ?? 0) + (g('tertiary') ?? 0) || null, refugees: g('refugees'), water: g('water') }; }
const shot = t => art[t]?.local ?? art[t]?.img;
const credit = t => art[t]?.file ? link('https://en.wikipedia.org/wiki/File:' + encodeURIComponent(art[t].file), 'Photo credit') : '';
const tile = (t, n, label) => `<figure class="tile">${t && shot(t) ? `<img src="${esc(shot(t))}" alt="${esc(t)}">` : ''}<figcaption><strong>${n == null ? 'Not published' : F(n)}</strong>${label}${t ? `<small>${link(art[t]?.url ?? 'https://en.wikipedia.org/wiki/' + encodeURIComponent(t), t)} ${credit(t)}</small>` : ''}</figcaption></figure>`;
const fold = (h, body, open) => body ? `<details${open ? ' open' : ''}><summary>${h}</summary>${body}</details>` : '';
function country() {
  const c = C[sel], g = gear[sel], q = peopleOf(sel), sh = extra.shelters[sel], pacts = alliances.pacts.filter(p => p.members.includes(sel)), wars = S.conflicts.filter(x => x.places.includes(sel)), gr = groups.groups.filter(x => x.base.includes(sel)), yr = k => q.p[k] ? q.p[k][1] : 'no year';
  const all = g ? [...g.air, ...g.land, ...g.sea, ...g.special] : [], fresh = who(sel), best = l => l?.find(shot) ?? l?.[0];
  panel.innerHTML = `<h2>${esc(sel)}</h2>
  <button class="go" id="war"${c.active ? '' : ' disabled'}>${c.active ? 'Start a simulated war' : 'No soldier count, so no simulation'}</button>
  <div class="tiles">${tile(best([...(g?.special ?? []), ...(g ? [g.force] : [])]), c.active, 'soldiers')}${tile(best(g?.air), c.fighters, 'fighter jets')}${tile(best(g?.land), c.tanks, 'tanks')}${tile(c.subs ? best(g?.sea.filter(x => /submarine|Hai Kun/i.test(x))) : null, c.subs, 'submarines')}</div>
  <p class="line">${c.nukes ? `<b class="r">${F(c.nukes)} nuclear warheads.</b> ` : 'No nuclear weapons of its own. '}${c.spend ? `Spends $${c.spend} billion a year.` : ''}</p>
  ${fold('More weapons and special forces', all.length ? `<div class="gear">${all.map(pic).join('')}</div>` : '')}
  ${fold('The people', `<dl class="facts">${fact('People', q.pop ? big(q.pop) : null)}${fact('Pupils and students', q.students ? big(q.students) : null)}${fact('Hospital beds per 1,000', q.beds ? q.beds.toFixed(1) : null)}${fact('Doctors per 1,000', q.doctors ? q.doctors.toFixed(1) : null)}${fact('Refugees from here', q.refugees != null ? big(q.refugees) : null)}${fact('Shelter places', sh ? big(sh.places) : null)}</dl><p class="soft">World Bank: people ${yr('pop')}, beds ${yr('beds')}, doctors ${yr('doctors')}.${sh ? ` ${F(sh.n)} shelters: ${esc(sh.src)}.` : ' Few countries publish shelter numbers.'}</p>`, true)}
  ${fold('If war came here', `<ul class="list"><li><b>Listen.</b> Follow your government's alerts, not rumours. Keep a battery radio.</li><li><b>Shelter.</b> Know the nearest one. If there is none, use a basement or an inner room away from windows.</li><li><b>Store.</b> Water, food, medicine, warm clothes and copies of papers for a week.</li></ul>${sel === 'Sweden' ? `<p>${link('https://www.mcf.se/en/advice-for-individuals/civil-defence-shelters-evacuation-and-warning-systems/good-to-know-about-civil-defence-shelters/', 'Official Swedish shelter advice')}</p>` : ''}`)}
  ${fold(`War news (${fresh.length})`, fresh.length ? newsList(fresh, 8) : '')}
  ${fold(`Treaties (${pacts.length})`, pacts.length ? `<ul class="list">${pacts.map(p => `<li>${esc(p.name)}</li>`).join('')}</ul>` : '')}
  ${fold(`Conflicts touching this country (${wars.length})`, wars.length ? `<ul class="list">${wars.map(w => `<li>${esc(w.name)} <span class="soft">${w.since ? 'since ' + w.since : ''}</span></li>`).join('')}</ul>` : '')}
  ${fold(`Armed groups here (${gr.length})`, gr.length ? `<ul class="list">${gr.map(x => `<li><b>${esc(x.name)}</b> <span class="soft">${esc(x.kind)}</span></li>`).join('')}</ul>` : '')}
  ${fold('Where the numbers come from', '<p class="soft">Published estimates. Soldiers: IISS via Wikipedia. Jets, tanks and submarines: GlobalFirepower 2026, which appears to count some jets, such as the F-35, outside "fighters". Spending: SIPRI 2025, top 40 only. Warheads: FAS 2026, including retired ones. Photos: Wikimedia Commons.</p>')}`;
  const want = g ? [g.force, ...all].filter(t => !(t in art)) : [], here = sel;
  if (want.length) live.articles(want).then(a => { for (const t of want) art[t] = a[t] ?? null; if (view === 'map' && sel === here) { const y = panel.scrollTop; country(); panel.scrollTop = y; } }).catch(() => {});
  $('war').onclick = () => { picking = true; $('hint').textContent = `Who does ${sel} attack?`; if (innerWidth < 821) $('stage').scrollIntoView(); };
}
const END = { attacker: () => [`${sel} wins`, 'r'], defender: () => [`${foe} holds out`, 'b'], stalemate: () => ['No winner after five years', ''], nuclear: () => ['Nuclear war, no winner', 'r'] };
const COL = { attacker: '#c5321f', defender: '#1f5fa8', stalemate: '#77796a', nuclear: '#1c2420' };
function story() {
  const e = [`Month 0: ${sel} attacks ${foe}.`], p = result.path, hit = (i, v) => p.findIndex(x => x[i] < v);
  if (helpD.size) e.push(`Month 1: ${[...helpD].slice(0, 4).join(', ')}${helpD.size > 4 ? ` and ${helpD.size - 4} more` : ''} join${helpD.size === 1 ? 's' : ''} ${foe}.`); if (helpA.size) e.push(`Month 1: ${[...helpA].join(', ')} join${helpA.size === 1 ? 's' : ''} ${sel}.`);
  const m = []; for (const [i, n] of [[0, sel], [1, foe]]) for (const v of [0.75, 0.5]) { const k = hit(i, v); if (k > 0) m.push([k, `Month ${k}: ${n}'s side is down to ${v === 0.5 ? 'half' : 'three quarters'} of its fighting strength.`]); }
  const last = p.length - 1; return [...e, ...m.filter(x => x[0] < last).sort((a, b) => a[0] - b[0]).map(x => x[1]), `Month ${last}: ${{ attacker: `${foe}'s defence breaks.`, defender: `${sel} can't continue and stops.`, stalemate: 'the front is still frozen.', nuclear: 'a losing side uses nuclear weapons.' }[result.likely]}`];
}
function war() {
  const r = result, d = defenders(foe, sel, alliances.pacts), maybe = [...new Set([...(alliances.possible[foe] ?? [])])].filter(n => n !== sel && n !== foe && !d.join.has(n) && !d.torn.has(n)), top = END[r.likely](), sure = r.odds[r.likely] > 0.6;
  const chips = (l, set, side) => l.map(n => `<label><input type="checkbox" data-side="${side}" value="${esc(n)}"${set.has(n) ? ' checked' : ''}>${esc(n)}</label>`).join('');
  const cost = (n, target) => { const q = peopleOf(n), h = humanCost(q, r.months.mid, target); if (!h) return `<p class="soft">No population figure loaded for ${esc(n)}.</p>`; const R = x => `${big(x[0])} to ${big(x[1])}`; return `<h4>${esc(n)}</h4><ul class="list"><li><b>${R(h.displaced)}</b> people forced from home</li>${h.students ? `<li><b>${R(h.students)}</b> pupils and students with disrupted schooling</li>` : ''}<li><b>about ${big(h.mental)}</b> people living with a mental health condition</li>${h.beds ? `<li><b>${big(h.beds)}</b> hospital beds${h.doctors ? ` and <b>${big(h.doctors)}</b> doctors` : ''} for ${big(q.pop)} people, before any damage</li>` : ''}${extra.shelters[n] ? `<li><b>${big(extra.shelters[n].places)}</b> shelter places</li>` : ''}</ul>`; };
  const others = names.filter(n => C[n].active && n !== sel && n !== foe && !helpA.has(n) && !helpD.has(n)), pickBox = (id, t) => `<label class="vh" for="${id}">${t}</label><select class="pick" id="${id}"><option value="">${t}</option>${others.map(n => `<option>${esc(n)}</option>`).join('')}</select>`;
  panel.innerHTML = `<h2 class="vs"><span class="r">${esc(sel)}</span> attacks <span class="b">${esc(foe)}</span></h2>
  <p><b class="${top[1]}">${sure ? 'Most likely' : 'Too close to call, but most often'}: ${top[0]}.</b> ${r.likely === 'stalemate' ? 'The war drags on.' : `In those runs it takes about ${r.months.mid} months (${r.months.low} to ${r.months.high}).`}</p>
  <p class="soft">800 simulated wars. A model, not a prediction. The battle on the globe is an illustration.</p>
  ${Object.entries(r.odds).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div class="bar" style="--c:${COL[k]};--w:${v * 100}%"><span>${END[k]()[0]}</span><i></i><em>${pct(v)}</em></div>`).join('')}
  ${r.nuclearArmed ? '<p class="warn"><b>A nuclear-armed country is involved.</b> The model assumes a 3% to 4.5% chance each month that a badly losing nuclear power uses them. Nobody knows the true figure.</p>' : ''}
  <h3>How it unfolds</h3><svg id="chart" role="img" aria-label="Fighting strength left on each side over time"></svg><ul class="list">${story().map(x => `<li>${esc(x)}</li>`).join('')}</ul>
  <h3>Who helps ${esc(foe)}</h3><div class="join">${chips([...d.join.keys(), ...maybe, ...[...helpD].filter(n => !d.join.has(n) && !maybe.includes(n))], helpD, 'D') || '<p class="soft">No defence treaty in this atlas.</p>'}</div>
  <p class="soft">Ticked by default: countries with a public defence treaty.${maybe.length ? ` Without a treaty, but plausible: ${esc(maybe.join(', '))}.` : ''}${d.torn.size ? ` Allied with both sides, so left out: ${esc([...d.torn.keys()].slice(0, 6).join(', '))}${d.torn.size > 6 ? ' and others' : ''}.` : ''}</p>${pickBox('addD', 'Add another helper')}
  <h3>Who helps ${esc(sel)}</h3><div class="join red">${chips([...helpA], helpA, 'A')}</div><p class="soft">Defence treaties don't cover starting a war, so nobody joins the attacker automatically.</p>${pickBox('addA', 'Add a helper')}
  <h3>What it would do to people</h3>${cost(foe, true)}${cost(sel, false)}<p class="soft">Rough ranges scaled from recent wars, not forecasts. Deaths are not estimated, because no honest figure can come from equipment counts. ${esc(extra.mental)}</p>
  <h3>Air, water and land</h3><ul class="list"><li><b>Air:</b> smoke from burning fuel depots, factories and forests.</li><li><b>Lakes and rivers:</b> fuel, sewage and firefighting chemicals wash in when plants and pipes are hit.</li><li><b>Fields:</b> mines and craters can keep farmland closed for years.</li>${r.nuclearArmed ? `<li><b>If it went nuclear:</b> soot would block sunlight and ruin harvests worldwide. For a full US-Russia nuclear war, researchers estimate more than 5 billion deaths. ${link('https://ntrs.nasa.gov/citations/20220012708', 'Nature Food study, 2022')}</li>` : ''}</ul>${r.nuclearArmed ? '<button class="go alt" id="nuke">Show a nuclear exchange on the globe</button>' : ''}
  ${fold('News on these countries', newsList([...new Set([...who(foe), ...who(sel)])], 6) + '<p class="soft">Helpers already busy in the news send less: 4% less per report, 30% at most.</p>')}
  <button class="go" id="swap">Swap sides</button><button class="go alt" id="back">Back to ${esc(sel)}</button>`;
  chart(); panel.querySelectorAll('.join input').forEach(i => i.onchange = () => { const s = i.dataset.side === 'A' ? helpA : helpD; i.checked ? s.add(i.value) : s.delete(i.value); again(); });
  $('addD').onchange = e => { helpD.add(e.target.value); again(); }; $('addA').onchange = e => { helpA.add(e.target.value); again(); };
  if ($('nuke')) $('nuke').onclick = () => { if (innerWidth < 821) $('stage').scrollIntoView(); earth?.nuke(); };
  $('swap').onclick = () => { const a = sel; sel = foe; startWar(a); panel.scrollTop = 0; }; $('back').onclick = () => choose(sel);
}
const again = () => { const y = panel.scrollTop; run(); battle(); war(); paint(); panel.scrollTop = y; };
function chart() {
  const svg = d3.select('#chart'), w = svg.node().clientWidth, h = 190, p = result.path, x = d3.scaleLinear([0, p.length - 1], [38, w - 8]), y = d3.scaleLinear([0, 1], [h - 28, 12]); svg.selectAll('*').remove(); svg.attr('viewBox', `0 0 ${w} ${h}`);
  for (const v of [0, 0.5, 1]) { svg.append('line').attr('x1', 38).attr('x2', w - 8).attr('y1', y(v)).attr('y2', y(v)).attr('stroke', '#cfcab6'); svg.append('text').attr('x', 32).attr('y', y(v) + 4).attr('text-anchor', 'end').text(v * 100 + '%'); }
  svg.append('text').attr('x', 38).attr('y', h - 8).text('Start'); svg.append('text').attr('x', w - 8).attr('y', h - 8).attr('text-anchor', 'end').text(`Month ${p.length - 1}`);
  [[0, '#c5321f'], [1, '#1f5fa8']].forEach(([i, c]) => svg.append('path').attr('d', d3.line((_, k) => x(k), v => y(v[i]))(p)).attr('fill', 'none').attr('stroke', c).attr('stroke-width', 3));
}
let topic = ''; const asked = new Set();
const pages = {
  map: country, war,
  news: () => {
    const st = S.stories, keys = live.STORIES.map(x => x[0]); if (!topic) topic = keys.find(k => st[k]) ?? keys[0];
    if (!asked.has(topic)) { const t = topic; asked.add(t); live.headlines(live.STORIES.find(x => x[0] === t)).then(h => { if (h.length > 2) { st[t] = h; if (view === 'news' && topic === t) pages.news(); } else if (!st[t]) throw 0; }).catch(() => { if (!st[t] && view === 'news' && topic === t) { const e = panel.querySelector('.papers'); if (e) e.innerHTML = '<p class="soft">The headline service is busy. Try this story again in a minute.</p>'; asked.delete(t); } }); }
    panel.innerHTML = `<h2>Same war, different headlines</h2>${keys.length ? `<div class="topics">${keys.map(k => `<button data-k="${esc(k)}" aria-pressed="${k === topic}">${esc(k)}</button>`).join('')}</div>
    <div class="papers">${!st[topic] ? '<p class="soft">Loading headlines</p>' : st[topic].filter(h => live.about(topic, h.title)).slice(0, 14).map(h => `<article><small>${esc(h.country)}</small><h4>${link(h.url, h.title)}</h4><small>${esc(h.site)}, ${esc(h.date)}</small></article>`).join('')}</div>
    <p><b>Compare them.</b> Who is named as acting? Who is only "killed"? Whose officials are quoted? What is missing?</p><p class="soft">One English-language headline per country, picked automatically by the GDELT Project. One outlet does not speak for a whole country.</p>` : '<p class="soft">No headlines could be loaded.</p>'}
    <h3>What happened, day by day</h3>${newsList(S.news, 25)}<p class="soft">Collected by Wikipedia's Current events editors.</p>`;
    panel.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { topic = b.dataset.k; pages.news(); });
  },
  groups: () => { panel.innerHTML = `<h2>Armed groups</h2><p>${esc(groups.note)}</p><ul class="list">${groups.groups.map(g => { const a = art[g.name]; return `<li><b>${link(a?.url ?? 'https://en.wikipedia.org/wiki/' + encodeURIComponent(g.name), g.name.replace(/ \(.*\)/, ''))}</b><br><span class="soft">${esc(g.kind)}. Mainly ${esc(g.base.join(', '))}. Listed by ${g.n} governments and bodies.</span>${a?.text ? fold('What it is', `<p>${esc(a.text)}</p>`) : ''}</li>`; }).join('')}</ul><p class="soft">Sleeper cells aren't shown. No reliable public data exists, and guesses would put innocent people at risk.</p>`; },
  about: () => { panel.innerHTML = `<h2>How it works</h2><p>War Atlas uses public sources only. Governments keep real readiness secret, so every figure is an estimate.</p>
  <h3>What is live</h3><ul class="list"><li><b>On every visit:</b> war news, conflict list, soldier counts and population data, straight from Wikipedia and the World Bank.</li><li><b>Every six hours:</b> a saved copy, used if a source is down.</li><li><b>Never live:</b> submarines and combat jets. Real ones hide their positions, so the battle you see is an illustration.</li><li><b>About once a year:</b> tanks, jets, submarines, spending and warheads, because that is how often they are published.</li></ul>
  <h3>The simulator</h3><p>Each side's strength combines spending (38%), soldiers (20%), fighter jets (16%), tanks (12%), spending per soldier (8%) and submarines (6%). Defending adds 35%. Distance and landing by sea cut the attacker's strength. Allies send about half. Fronts harden over time, so quick wins get rarer.</p><p>Fighting quality is unknown, so each of the 800 runs draws it at random. The settings were checked against one real long war, Russia and Ukraine, so treat every result as a rough guide.</p>
  <h3>Borders</h3><p>Shapes come from Natural Earth, which draws who controls land in practice. They are not a statement about who should.</p><p class="soft">Earth images: NASA. Globe engine: three.js and three-globe. Headlines: GDELT Project.</p>`; }
};
function render() { for (const [b, v] of [['nav-map', ['map', 'war']], ['nav-news', ['news']], ['nav-groups', ['groups']], ['nav-about', ['about']]]) $(b).ariaPressed = String(v.includes(view)); if (!picking) $('hint').textContent = foe ? `${sel} attacks ${foe}` : sel; pages[view](); paint(); }
for (const [b, v] of [['nav-news', 'news'], ['nav-groups', 'groups'], ['nav-about', 'about']]) $(b).onclick = () => { view = v; render(); panel.scrollTop = 0; }; $('nav-map').onclick = () => { view = foe ? 'war' : 'map'; render(); };
const find = () => { const n = names.find(x => x.toLowerCase() === $('q').value.trim().toLowerCase()); if (n) { choose(n); $('q').value = ''; } }; $('find').onsubmit = e => { e.preventDefault(); find(); }; $('q').oninput = find;
render(); panel.scrollTop = 0; face(sel);
const stamp = () => { $('fresh').textContent = S.live ? `Live data, loaded ${when(S.at)}` : S.at ? `Saved data from ${when(S.at)}` : 'Live sources unavailable'; }; stamp();

// Refresh from the sources on every visit; keep the saved copy for anything that fails.
const jobs = await Promise.allSettled([live.news(), live.conflicts(), live.personnel(), live.people()]), [n, k, f, p] = jobs.map(j => j.status === 'fulfilled' ? j.value : null);
if (n?.length) S.news = n; if (k?.length > 10) S.conflicts = k; if (f && Object.keys(f).length > 100) applyForces(f); if (p && Object.keys(p).length > 150) S.people = p;
if (n?.length) { S.live = true; S.at = Date.now(); refreshBusy(); setShade(); if (foe) run(); const y = panel.scrollTop; render(); panel.scrollTop = y; } stamp();
