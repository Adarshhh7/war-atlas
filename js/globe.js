// Realistic 3D Earth with an illustrated battle. Positions of weapons are drawn for the story; they are not real locations.
import { THREE, ThreeGlobe, OrbitControls } from '../vendor/globe3d.js';
const V = THREE.Vector3, rand = (a, b) => a + Math.random() * (b - a);
export function createGlobe(host, { shapes, nameOf, isLand, onPick, onHover }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); host.append(renderer.domElement);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(42, 1, 1, 3000), ctl = new OrbitControls(cam, renderer.domElement);
  Object.assign(ctl, { enablePan: false, enableDamping: true, dampingFactor: 0.08, minDistance: 135, maxDistance: 480, rotateSpeed: 0.5 });
  const globe = new ThreeGlobe({ animateIn: false }).globeImageUrl('tex/earth-blue-marble.jpg').bumpImageUrl('tex/earth-topology.png').showAtmosphere(true).atmosphereColor('#8fc7ff').atmosphereAltitude(0.17)
    .polygonsData(shapes).polygonCapColor(() => 'rgba(0,0,0,0)').polygonSideColor(() => 'rgba(0,0,0,0)').polygonStrokeColor(() => 'rgba(255,255,255,.35)').polygonAltitude(0.004).polygonsTransitionDuration(0);
  const mat = globe.globeMaterial(); mat.bumpScale = 8; new THREE.TextureLoader().load('tex/earth-water.png', t => { mat.specularMap = t; mat.specular = new THREE.Color('#5a6b78'); mat.shininess = 18; mat.needsUpdate = true; });
  scene.add(globe, new THREE.AmbientLight('#b9c6d6', 1.5)); const sun = new THREE.DirectionalLight('#fff3dc', 2.6); scene.add(sun);
  new THREE.TextureLoader().load('tex/night-sky.png', t => { t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; scene.background = t; });
  const pos = ([lng, lat], alt = 0) => { const p = globe.getCoords(lat, lng, alt); return new V(p.x, p.y, p.z); };
  const fx = new THREE.Group(); scene.add(fx); let live = [], war = null, clock = 0, next = 0;

  // Soft round sprite used for flames, flashes and smoke
  const cvs = document.createElement('canvas'); cvs.width = cvs.height = 64; const g = cvs.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const soft = new THREE.CanvasTexture(cvs);
  const puff = (p, color, size, life, { grow = 1, glow = true, rise = 0 } = {}) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, color, transparent: true, depthWrite: false, blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending })); s.position.copy(p); s.scale.setScalar(size); add(s, life, k => { s.scale.setScalar(size * (1 + grow * k)); s.material.opacity = (1 - k) ** 1.5; if (rise) s.position.multiplyScalar(1 + rise); }); };
  const add = (obj, life, step, end) => { fx.add(obj); live.push({ obj, life, t: 0, step, end }); };
  const blast = (p, big) => { puff(p, '#fff6d8', big ? 26 : 5, 0.5, { grow: 1.2 }); puff(p, '#ff7a2a', big ? 34 : 7, big ? 2.4 : 1.1, { grow: 1.6 }); for (let i = 0; i < (big ? 9 : 4); i++) puff(p.clone().add(new V(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(big ? 4 : 1)), '#4b4540', big ? 16 : 3.4, rand(2, 4.5), { grow: 2.2, glow: false, rise: 0.0005 }); ring(p, big ? 30 : 7, big ? 2.6 : 1.2); };
  const ring = (p, size, life) => { const m = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 48), new THREE.MeshBasicMaterial({ color: '#ffd9a8', transparent: true, side: THREE.DoubleSide, depthWrite: false })); m.position.copy(p); m.lookAt(p.clone().multiplyScalar(2)); add(m, life, k => { m.scale.setScalar(0.1 + size * k); m.material.opacity = (1 - k) * 0.8; }); };
  const path = (a, b, h) => { const mid = a.clone().add(b); if (mid.length() < 20) mid.set(0, 1, 0); mid.setLength(100 * (1 + h)); const u = a.clone().lerp(mid, 0.5).setLength(100 * (1 + h * 0.85)), w = b.clone().lerp(mid, 0.5).setLength(100 * (1 + h * 0.85)); return new THREE.CatmullRomCurve3([a, u, mid, w, b]); };
  const Z = new V(0, 0, 1), body = new THREE.MeshStandardMaterial({ color: '#d9dde0', metalness: 0.5, roughness: 0.45 });
  const rocket = tint => { const o = new THREE.Group(), b = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 2.2, 10), body), n = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.8, 10), new THREE.MeshStandardMaterial({ color: tint, roughness: 0.5 })); n.position.y = 1.5; o.add(b, n); for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.05), n.material); f.position.set(Math.cos(i * Math.PI / 2) * 0.4, -0.95, Math.sin(i * Math.PI / 2) * 0.4); f.rotation.y = -i * Math.PI / 2; o.add(f); } o.children.forEach(c => { c.geometry.rotateX(0); }); const w = new THREE.Group(); o.rotation.x = Math.PI / 2; w.add(o); return w; };
  const jetShape = new THREE.Shape([[0, 2], [0.25, 0.9], [0.35, 0.3], [1.7, -0.7], [1.7, -1], [0.4, -0.8], [0.35, -1.3], [0.9, -1.8], [0.9, -2], [0, -1.8], [-0.9, -2], [-0.9, -1.8], [-0.35, -1.3], [-0.4, -0.8], [-1.7, -1], [-1.7, -0.7], [-0.35, 0.3], [-0.25, 0.9]].map(p => new THREE.Vector2(...p)));
  const jet = tint => { const w = new THREE.Group(), m = new THREE.Mesh(new THREE.ExtrudeGeometry(jetShape, { depth: 0.22, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.08, bevelSegments: 2 }), new THREE.MeshStandardMaterial({ color: tint, metalness: 0.35, roughness: 0.55 })); m.rotation.x = Math.PI / 2; w.add(m); return w; };
  const fly = (obj, curve, life, { flame = '#ffb45c', every = 0.03, stop = 1, size = 1, end } = {}) => { obj.scale.setScalar(size); let acc = 0; const m = new THREE.Matrix4(); add(obj, life, (k, dt) => { const t = Math.min(k * stop, 0.999), p = curve.getPointAt(t), d = curve.getTangentAt(t); obj.position.copy(p); m.lookAt(p.clone().add(d), p, p.clone().normalize()); obj.quaternion.setFromRotationMatrix(m); acc += dt; if (acc > every) { acc = 0; puff(p.clone().addScaledVector(d, -1.6 * size), flame, 1.5 * size, 0.35, { grow: 0.3 }); puff(p.clone().addScaledVector(d, -1.8 * size), '#cfd3d6', 0.9 * size, 1.6, { grow: 1.6, glow: false }); } }, () => end?.(curve.getPointAt(stop * 0.999))); };
  const near = (c, r) => [c[0] + rand(-r, r) / Math.max(0.35, Math.cos(c[1] * Math.PI / 180)), Math.max(-80, Math.min(80, c[1] + rand(-r, r)))], sea = c => { for (let i = 0; i < 60; i++) { const q = near(c, 8 + i * 0.4); if (!isLand(q)) return q; } return near(c, 4); };
  const span = (a, b) => a.angleTo(b);
  function strike(from, to, stopped, sub, nuclear) {
    const start = sub ? sea(from.at) : near(from.at, from.r), a = pos(start), b = pos(near(to.at, to.r)), s = span(a, b), c = path(a, b, 0.05 + s * 0.16), life = 2.2 + s * 1.9, size = 0.7 + Math.min(s, 1);
    if (sub) { ring(a, 4, 1); puff(a, '#e8f6ff', 4, 1.2, { grow: 1.2, glow: false }); } else puff(a, '#ffd08a', 3, 0.6);
    fly(rocket(from.tint), c, life, { size, stop: stopped ? 0.8 : 1, end: p => stopped ? blast(p) : blast(p, nuclear) });
    if (stopped) { const hit = c.getPointAt(0.8), base = b.clone(); setTimeout(() => { if (war) fly(rocket(to.tint), new THREE.CatmullRomCurve3([base, base.clone().lerp(hit, 0.5).multiplyScalar(1.01), hit]), life * 0.32, { size: size * 0.7, flame: '#9fd0ff' }); }, life * 680); }
  }
  function patrol(from, to) { const a = pos(near(from.at, from.r), 0.01), b = pos(near(to.at, to.r), 0.02), s = span(a, b), life = 5 + s * 3.4; for (const o of [0, 1.7]) { const side = new V().crossVectors(a, b).normalize().multiplyScalar(o), c = path(a.clone().add(side), b.clone().add(side), 0.035 + s * 0.05); fly(jet(from.tint), c, life, { size: 0.55 + Math.min(s, 0.8) * 0.8, every: 0.05, flame: '#ffc98a', stop: 0.96, end: p => Math.random() < 0.5 && blast(p) }); } }
  const clear = () => { for (const x of live) fx.remove(x.obj); live = []; };
  const resize = new ResizeObserver(() => { const w = host.clientWidth, h = host.clientHeight; renderer.setSize(w, h); cam.aspect = w / h; cam.fov = w < h ? 58 : 42; cam.updateProjectionMatrix(); }); resize.observe(host);
  let fromCam = null, toCam = null, swing = 1; const look = (at, dist = 300) => { fromCam = cam.position.clone(); toCam = pos(at).setLength(dist); swing = 0; };
  cam.position.copy(pos([20, 25]).setLength(320));
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches; let last = performance.now();
  renderer.setAnimationLoop(now => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; clock += dt;
    if (swing < 1) { swing = still ? 1 : Math.min(1, swing + dt / 1.3); const k = swing * swing * (3 - 2 * swing), d = fromCam.length() * (1 - k) + toCam.length() * k; cam.position.copy(fromCam.clone().normalize().lerp(toCam.clone().normalize(), k).setLength(d)); }
    ctl.update(); sun.position.copy(cam.position).applyAxisAngle(new V(0, 1, 0), -0.7).add(new V(0, 90, 0));
    if (war && !still && clock > next && live.length < 420) { next = clock + rand(0.35, 0.95); const w = war, first = Math.random() < w.share, [f, t] = first ? [w.a, w.b] : [w.b, w.a], r = Math.random(), src = r < 0.25 && f.friends.length ? { ...f, ...f.friends[Math.floor(Math.random() * f.friends.length)] } : f;
      if (Math.random() < 0.3) patrol(src, t); else strike(src, t, Math.random() < (first ? w.stopB : w.stopA), src === f && f.subs && Math.random() < 0.3, false); }
    for (const x of [...live]) { x.t += dt; const k = Math.min(1, x.t / x.life); x.step(k, dt); if (k >= 1) { fx.remove(x.obj); live.splice(live.indexOf(x), 1); x.obj.material?.dispose?.(); x.end?.(); } }
    renderer.render(scene, cam);
  });
  const ray = new THREE.Raycaster(), ball = new THREE.Sphere(new V(), 100), pick = e => { const b = renderer.domElement.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), cam); const h = ray.ray.intersectSphere(ball, new V()); if (!h) return null; const q = globe.toGeoCoords(h); return [q.lng, q.lat]; };
  let d0 = null; const el = renderer.domElement; el.addEventListener('pointerdown', e => { d0 = [e.clientX, e.clientY]; swing = 1; }); el.addEventListener('pointerup', e => { if (d0 && Math.hypot(e.clientX - d0[0], e.clientY - d0[1]) < 7) { const q = pick(e); if (q) onPick(q); } d0 = null; }); el.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !d0) onHover(pick(e), e); }); el.addEventListener('pointerleave', () => onHover(null));
  return { el,
    paint(color) { globe.polygonCapColor(f => color(nameOf(f)) ?? 'rgba(0,0,0,0)').polygonAltitude(f => color(nameOf(f)) ? 0.008 : 0.004); },
    look, zoom(k) { const d = Math.max(140, Math.min(470, cam.position.length() * k)); fromCam = cam.position.clone(); toCam = cam.position.clone().setLength(d); swing = 0.4; },
    battle(w) { clear(); war = w; next = clock + 0.8; }, nuke(a, b) { if (war) { strike(war.a, war.b, false, false, true); strike(war.b, war.a, false, false, true); } },
    stop() { war = null; clear(); }, show(v) { host.hidden = !v; } };
}
