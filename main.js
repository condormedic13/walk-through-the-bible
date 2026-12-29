// Game loop, controls, quest steps, dialogue, maps and time travel.
const $ = q => document.querySelector(q), esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const keys = {}, mv = { x: 0, y: 0 }; let LV = [], idx = -1, steps = [], step = null, playing = false, busy = 0, timers = [], bubble = null;
let save = { seen: [], last: 0 }; try { save = { ...save, ...JSON.parse(localStorage.getItem('walkbible') || '{}') }; } catch (e) {}
const store = () => { try { localStorage.setItem('walkbible', JSON.stringify(save)); } catch (e) {} };
const after = (s, f) => timers.push([G.t + s, f]);            // game-time timers, cleared on travel
const toast = (s, d = 5) => { const e = $('#toast'); e.textContent = s; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), d * 1000); };
const count = s => { const e = $('#count'); if (e.textContent !== s) e.textContent = s; };
const paused = () => !$('#panel').hidden || !$('#choice').hidden || !$('#warp').hidden || !$('#title').hidden;

// ---- dialogue
let lines = null, lineDone = null;
function talk(ls, done) { lines = ls.slice(); lineDone = done; nextLine(); }
function nextLine() { if (!lines) return; const l = lines.shift(); G.talk = l ? l[0] : null; if (!l) { lines = null; $('#talk').hidden = true; const d = lineDone; lineDone = null; busy = .25; if (d) d(); return; } $('#talk').hidden = false; $('#talk b').textContent = l[0]; $('#talk p').textContent = l[1]; tone(300 + (l[0].length * 37) % 160, .12, .04, 'triangle'); }
$('#talk button').onclick = nextLine;
function choose(h, p, opts) { free(); $('#choice h2').textContent = h; $('#choice p').textContent = p; const box = $('#choice .opts'); box.replaceChildren(...opts.map(o => { const b = document.createElement('button'), t = document.createElement('b'); t.textContent = o[0]; b.append(t, o[1]); b.onclick = () => { $('#choice').hidden = true; lock(); o[2](); }; return b; })); $('#choice').hidden = false; box.firstChild.focus(); }

// ---- quest steps: {o objective, at [x,z] or fn, r radius, label, say lines, fn on done, until fn, auto}
function setSteps(a) { steps = a; nextStep(); }
function nextStep() { step = steps.shift() || null; count(''); $('#obj').textContent = step ? step.o : ''; $('#task').hidden = !step; if (step && step.begin) step.begin(); if (!step && G.L) finish(); }
function doneStep() { const s = step; if (!s || s.busy) return; s.busy = true; const end = () => { if (step !== s) return; tone(523, .25, .05); tone(659, .3, .05, 'sine', .1); if (s.fn) s.fn(); if (!G.L.visit && steps.length <= 1 && !G.A.done) { G.A.done = 1; applyActs(G.A.after); } if (step === s && !s.hold) nextStep(); }; s.say ? talk(typeof s.say === 'function' ? s.say() : s.say, end) : end(); }
function finish() {
  const L = G.L; if (L === TUT) return; if (!save.seen.includes(L.id)) save.seen.push(L.id); store(); chord();
  // the verse shows for a few seconds, then time moves on by itself; only the very last event asks anything
  const n = LV[idx + 1], go = f => { if (G.L === L && !step) f(); }; if (L.id === 'flood') { go(() => flow(idx + 1)); return; }
  after(1.6, () => go(() => { if (!n) { choose(L.title, '“' + L.verse + '”\n' + L.vref + ' (KJV)', [['Begin again', 'You have walked the whole road.', () => travel(0)], ['Stay and look around', 'Open Time whenever you want to leave.', () => { $('#task').hidden = false; $('#obj').textContent = 'Explore freely. Press Time to travel on.'; }]]); return; }
    const secs = clamp(2.5 + L.verse.length / 24, 4.5, 11); toast('“' + L.verse + '” ' + L.vref, secs); after(secs, () => go(() => travel(idx + 1, true))); }));
}

// ---- travel
function clearLevel() {
  document.querySelectorAll('#burst').forEach(e => e.remove()); coach(-1);
  timers = []; LODS.length = 0; G.solids = []; G.floors = []; G.npcs = []; G.crowds = []; G.beasts = []; G.talk = null; G.seated = 0; HANDS.k = null; G.upd = []; G.acts = []; G.mode = 'walk'; G.indoors = false; G.rain = 0; G.roll = 0; G.boat = null; G.shake = 0; G.fence = null; G.hold = false; G.kneel = false; G.nod = 0; step = null; steps = []; lines = null; $('#talk').hidden = true; waterU.gap.value.set(0, 0, 0); waterU.drift.value = 0; water.visible = false; G.waterY = -999; $('#toast').classList.remove('on');
  scene.remove(root); root.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.geometry && !fieldGeo.includes(o.geometry) && !Object.values(beasts).includes(o.geometry)) o.geometry.dispose(); if (o.material && !KEEPM.includes(o.material) && o.material.dispose) o.material.dispose(); }); root = new T3.Group(); scene.add(root);
}
function load(i) {
  clearLevel(); const L = LV[i] || TUT; idx = i; G.L = L; seed = 1000 + i * 77; if (L.id === 'flood') ensure('ararat').catch(() => {}); { const [x, y] = (ACTS[L.visit ? i : L.id] || '').split('|'); G.A = { now: parseActs(x), after: parseActs(y) }; } G.D = DATA[L.map]; G.keep = L.keep || []; if (L.prep) { L.prep(); G.keep = L.keep; }
  waterU.deep.value.set('#0e4a5c').convertSRGBToLinear(); waterU.shal.value.set('#3f98a0').convertSRGBToLinear();
  if (L.waterM !== undefined) L.water = [(L.waterM - G.real0(L)) / DATA[L.map].s * (L.relief || 1), L.water ? L.water[1] : .08]; G.waterY = L.water ? L.water[0] : -999;
  buildTerrain(L); if (L.water) setWater(...L.water); else setWater(-999); setMood(L.mood || 'day', 0);
  const P = G.player; [P.x, P.z] = L.start; P.yaw = L.face || 0; P.pitch = 0; P.vy = 0; P.air = false;
  const k = new Kit(), st = L.build(k); G.main = k.p.length || k.inst ? k.tiles(root) : null; maskField(); prevOK = false; if (G.mode === 'walk') P.y = groundY(P.x, P.z);
  $('#place').textContent = L.title; $('#year').textContent = L.year; setSteps(st); mapCache = null;
}
G.real0 = L => { if (L.base !== undefined) return L.base; const D = DATA[L.map]; near = D.nearA || (D.nearA = b64(D.near)); return bil(near, 129, (L.start[0] + HALF) / W * 128, (L.start[1] + HALF) / W * 128) / 4; };
// carry straight on into the next event, with no time travel
function flow(i) { ensure(LV[i].map).then(() => { load(i); save.last = LV[i].id; store(); lock(); }, () => travel(i)); }
function travel(i, auto) {
  G.carry = null; if (G.L === TUT && i >= 0) { save.tut = 1; store(); }
  if (!auto) free(); closeP(); $('#choice').hidden = true; $('#title').hidden = true; audioOn(); const L = LV[i] || TUT, w = $('#warp'), a = idx >= 0 ? LV[idx].n : 2026, b = L.n, y = v => v < 0 ? Math.abs(Math.round(v)) + ' BC' : 'AD ' + Math.max(1, Math.round(v));
  w.hidden = false; $('#warp span').textContent = L.title + '. ' + L.role; const t0 = performance.now(), from = playing ? a : 2026; playing = true; tone(180, 2.4, .08, 'sine', 0, 720); tone(182, 2.4, .06, 'triangle', 0, 540);
  let loaded = false, ready = false; ensure(L.map).then(() => ready = true, () => { $('#warp span').textContent = 'This place could not load. Check your connection and try again.'; setTimeout(() => { w.hidden = true; if (!G.L || !$('#hud').hidden === false) $('#title').hidden = false; }, 2500); }); const f = () => { const u = Math.min(ready ? 1 : .3, (performance.now() - t0) / 1900); $('#warp b').textContent = u < 1 ? y(lerp(from, b, 1 - (1 - u) ** 3)) : L.year; if (ready && u > .3 && !loaded) { loaded = true; load(i); renderer.compile(scene, cam); stepMood(0); draw(0, performance.now()); } if (u < 1) requestAnimationFrame(f); else setTimeout(() => { w.hidden = true; $('#hud').hidden = false; if (L !== TUT) save.last = L.id; store(); amb(...(L.amb || [.05, 420])); lock(); toast(L.role, 7); }, 700); }; f();
}

// ---- controls
const view = $('#view'); let drag = null, joy = null;
const lock = () => { if (!document.body.classList.contains('touch')) { view.focus(); try { const p = view.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) {} } };
const free = () => { try { if (document.pointerLockElement) document.exitPointerLock(); } catch (e) {} for (const k in keys) keys[k] = false; };
const look = (dx, dy, s = .0023) => { const P = G.player; P.yaw -= dx * s; P.pitch = clamp(P.pitch - dy * s, -1.45, 1.45); };
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.target.tagName === 'INPUT' && e.code !== 'Escape') return; const c = e.code;
  if (c === 'Escape') { closeP(); return; } if (!playing || !$('#warp').hidden || !$('#choice').hidden) return;
  if (c === 'KeyM') return $('#panel').hidden ? openMap() : closeP(); if (c === 'KeyT') return $('#panel').hidden ? openTime() : closeP();
  if (paused()) return; if (c === 'KeyX' && G.L === TUT) return leavePractice(); if (/^Arrow|^Space/.test(c)) e.preventDefault(); if ((c === 'KeyE' || c === 'Enter' || c === 'Space') && !e.repeat) { if (lines) { e.preventDefault(); return nextLine(); } if (c !== 'Space') { e.preventDefault(); return act(); } jump(); } keys[c] = true;
});
addEventListener('keyup', e => keys[e.code] = false); addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
addEventListener('mousemove', e => { if (document.pointerLockElement === view && !paused()) look(clamp(e.movementX, -120, 120), clamp(e.movementY, -120, 120)); });
view.addEventListener('pointerdown', e => {
  if (paused()) return; if (e.pointerType === 'touch') { document.body.classList.add('touch'); if (e.clientX < innerWidth * .42 && e.clientY > innerHeight * .4 && !joy) { joy = { id: e.pointerId, x: e.clientX, y: e.clientY }; return; } drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; return; }
  if (lines) return nextLine(); if (!document.pointerLockElement) { drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; lock(); }
});
addEventListener('pointermove', e => { if (joy && e.pointerId === joy.id) { const dx = e.clientX - joy.x, dy = e.clientY - joy.y, d = Math.max(50, Math.hypot(dx, dy)); mv.x = dx / d; mv.y = dy / d; $('#stick i').style.transform = `translate(${mv.x * 36}px,${mv.y * 36}px)`; } else if (drag && e.pointerId === drag.id && document.pointerLockElement !== view) { look(e.clientX - drag.x, e.clientY - drag.y, .0052); drag.x = e.clientX; drag.y = e.clientY; } });
const up = e => { if (joy && e.pointerId === joy.id) { joy = null; mv.x = mv.y = 0; $('#stick i').style.transform = ''; } if (drag && e.pointerId === drag.id) drag = null; }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
if (matchMedia('(pointer: coarse)').matches) { document.body.classList.add('touch'); $('#keys').textContent = 'Walk with your left thumb, look around by dragging on the right, and tap the red button to act.'; }

// ---- act: the current step, or a free action nearby
let curAct = null; const goalAt = () => step && step.at ? (typeof step.at === 'function' ? step.at() : step.at) : null;
function findAct() {
  curAct = null; if (lines || busy > 0 || !step && !G.acts.length) return; const P = G.player, p = goalAt(), d = p ? Math.hypot(P.x - p[0], P.z - p[1]) : 1e9;
  if (step && !step.busy) { if (step.until) { if (step.until()) doneStep(); } else if (p && d < (step.r || 4)) { if (step.auto) return doneStep(); curAct = [step.label || (step.say ? 'Talk' : 'Do it'), doneStep]; return; } }
  let best = 1e9; for (const a of G.acts) { if (a.when && !a.when()) continue; const q = a.at ? Math.hypot(P.x - a.at[0], P.z - a.at[1]) : 0; if (q < (a.r || 3) && q < best) { best = q; curAct = [a.label, a.fn]; } }
}
const act = () => { if (curAct && !paused()) { const [l, f] = curAct; if (/^(Talk|Listen)$/.test(l) || /^(Speak|Listen to|Go to)/.test(step ? step.o : '')) { hands('x'); HANDS.k = 'talk'; } else hands(l); curAct = null; f(); } }; $('#act').onclick = act; $('#jump').onclick = jump; let duck = false; $('#duck').onclick = () => { duck = !duck; $('#duck').setAttribute('aria-pressed', duck); $('#duck').textContent = duck ? 'Stand' : 'Crouch'; };

// ---- goal marker and compass
const mark = (() => { const g = new T3.Group(), m = new T3.MeshBasicMaterial({ color: '#ff5a6a', fog: false, depthTest: false, transparent: true, opacity: .95 }), a = new T3.Mesh(new T3.OctahedronGeometry(.32), m); a.scale.y = 1.5; a.renderOrder = 9; g.add(a); const b = new T3.Mesh(new T3.CylinderGeometry(.5, .5, 60, 12, 1, true), new T3.MeshBasicMaterial({ color: '#ff7a80', transparent: true, opacity: .16, side: T3.DoubleSide, depthWrite: false, fog: false })); b.position.y = 30; g.add(b); g.visible = false; scene.add(g); return g; })();
function hud() {
  const P = G.player, p = goalAt(), w = $('#compass').clientWidth || 300, deg = P.yaw * 180 / Math.PI, h = [], put = (b, t, c) => { let d = ((b + deg) % 360 + 540) % 360 - 180; if (c) d = clamp(d, -62, 62); if (Math.abs(d) < 80) h.push(`<span${c ? ' class="g"' : ''} style="left:${w / 2 + d / 75 * w / 2}px">${t}</span>`); };
  ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'].forEach((t, i) => put(i * 45, t)); mark.visible = !!p && !(step && step.quiet);
  if (p) { const dx = p[0] - P.x, dz = p[1] - P.z, D = Math.hypot(dx, dz), y = step.y !== undefined ? step.y : groundY(p[0], p[1], step.top ? 1e9 : P.y + 3); put(Math.atan2(dx, -dz) * 180 / Math.PI, Math.round(D) + ' m', 1); mark.position.set(p[0], Math.max(y, G.waterY), p[1]); mark.children[0].position.y = 2.7 + Math.sin(G.t * 3) * .15; mark.children[0].rotation.y = G.t * 2; mark.children[0].scale.setScalar(clamp(D / 26, 1, 5)); mark.children[1].visible = D > 7; }
  $('#strip').innerHTML = h.join(''); const a = $('#act'); a.hidden = !curAct; if (curAct) { const t = document.body.classList.contains('touch') ? curAct[0] : 'E   ' + curAct[0]; if (a.textContent !== t) a.textContent = t; }
}

// ---- movement
let stride = 0;
function jump() { const P = G.player; if (!playing || paused() || lines || G.hold || G.kneel || G.mode !== 'walk' || P.air || P.y - groundY(P.x, P.z, P.y) > .15) return; P.vy = 6.6; P.air = true; P.y += .06; boom(.05, .1, 700); }
function move(dt) {
  const P = G.player, f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - mv.y, s = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + mv.x, run = keys.KeyR || keys.ShiftLeft || keys.ShiftRight || Math.hypot(mv.x, mv.y) > .92;
  const len = Math.max(1, Math.hypot(f, s)), sn = Math.sin(P.yaw), cs = Math.cos(P.yaw), dx = (-sn * f + cs * s) / len, dz = (-cs * f - sn * s) / len, go = !lines && !G.hold && (f || s);
  if (G.mode === 'boat') return G.boat.move(go ? dx : 0, go ? dz : 0, dt);
  const low = keys.KeyC || duck, sp = low ? 2.4 : run ? (G.L.run || 13) * 1.35 : 5.2; P.low = lerp(P.low || 0, low ? 1 : 0, 1 - Math.exp(-dt * 11)); if (go) { const n = Math.ceil(sp * dt / .3); for (let i = 0; i < n; i++) { const ox = P.x, oz = P.z; P.x += dx * sp * dt / n; P.z += dz * sp * dt / n; collide(P); P.x = clamp(P.x, -388, 388); P.z = clamp(P.z, -388, 388); const h = groundY(P.x, P.z, P.y); if (h < G.waterY - 1.1 && !(G.L.dry && G.L.dry(P.x, P.z)) || G.fence && !G.fence(P.x, P.z)) { P.x = ox; P.z = oz; break; } } stride += dt * (low ? 5 : run ? 13 : 8); if (!P.air && Math.sin(stride) > 0 !== move.b) { move.b = !move.b; if (move.b) boom(.05, .12, 500); } }
  const h = groundY(P.x, P.z, P.y); if (P.air) { P.vy -= 18 * dt; P.y += P.vy * dt; if (P.vy < 0 && P.y <= h) { P.y = h; P.vy = 0; P.air = false; boom(.08, .14, 420); } else if (P.y < h) P.y = h; } else if (P.y - h > .05) { P.vy -= 18 * dt; P.y = Math.max(h, P.y + P.vy * dt); if (P.y - h < 1.2 && P.vy > -4) P.y = lerp(P.y, h, Math.min(1, dt * 14)); } else { P.y = lerp(P.y, h, Math.min(1, dt * 16)); P.vy = 0; }
  cam.position.set(P.x, P.y + (G.kneel ? 1 : 1.68 - .85 * P.low) + (go && !calm && !P.air ? Math.sin(stride) * .045 : 0), P.z);
}
let last = 0;
function frame(now) {
  requestAnimationFrame(frame); const raw = now - last, dt = clamp(raw / 1000 || 0, 0, .05); last = now; if (!G.L) return; const stop = playing && paused(); if (stop && $('#warp').hidden === false) return;
  if (!stop) { G.t += dt; busy -= dt; waterU.t.value = G.t; waterU.dull.value += (Math.min(1, G.rain) - waterU.dull.value) * Math.min(1, dt); for (let i = timers.length; i--;) if (timers[i] && timers[i][0] <= G.t) { const f = timers.splice(i, 1)[0][1]; f(); } const u = G.upd; for (const f of u) { f(dt); if (u !== G.upd) break; } stepNpcs(dt); stepAnim(dt); if (playing) move(dt); }
  const P = G.player; if (playing) { const q = calm ? 0 : G.shake || 0; cam.rotation.set(P.pitch + (calm ? 0 : (G.nod || 0)) + (Math.random() - .5) * q, P.yaw + (Math.random() - .5) * q, calm ? 0 : (G.roll || 0)); }
  waterU.cen.value.set(cam.position.x, 0, cam.position.z); stepMood(stop ? 0 : dt); waterU.fog.value.set(cur.near, cur.far, 0); stepRain(stop ? 0 : dt); if (playing && !stop) { findAct(); hud(); } draw(stop ? 0 : dt, now); if (!stop) watchSpeed(raw);
}

// ---- panels
function openP(h, html) { free(); $('#panel h2').textContent = h; $('#body').innerHTML = html; $('#panel').hidden = false; $('#shut').focus(); }
function closeP() { if ($('#panel').hidden) return; $('#panel').hidden = true; if (playing) lock(); }
$('#shut').onclick = closeP; $('#panel').onclick = e => { if (e.target.id === 'panel') closeP(); };
const newcomer = () => !save.tut && !save.seen.length;
const evBtn = (L, i) => `<button data-go="${i}"${i === idx && playing ? ' class="here"' : ''}><b>${esc(L.title)}</b><i>${save.seen.includes(L.id) ? 'Seen' : ''}</i><span>${esc(L.year)}, ${esc(L.place)}</span></button>`;
$('#body').addEventListener('click', e => { const g = e.target.closest('[data-go]'); if (g) { const i = +g.dataset.go; if (!playing && newcomer()) { closeP(); practise(i); } else travel(i); } const gq = e.target.closest('[data-gfx]'); if (gq) { const q = +gq.dataset.gfx; GFX.auto = q < 0; gov.off = false; gov.was = gov.dud = 0; setQ(q < 0 ? (document.body.classList.contains('touch') ? 1 : 2) : q); gfxStore(); $('#bHelp').onclick(); return; } if (e.target.closest('[data-blur]')) { GFX.blur = !GFX.blur; gfxStore(); $('#bHelp').onclick(); return; } if (e.target.closest('[data-practise]')) { const i = idx; closeP(); practise(i); return; } const t = e.target.closest('[data-tab]'); if (t) openMap(t.dataset.tab); const s = e.target.closest('[data-site]'); if (s) { for (const b of $('#body').querySelectorAll('[data-site]')) b.classList.toggle('on', b === s); $('#sites').innerHTML = LV.map((L, i) => s.dataset.site.split(',').includes(L.map) ? evBtn(L, i) : '').join(''); $('#sites').classList.add('ev'); } });
const ERAS = [['Beginnings', 'eden'], ['The patriarchs', 'ur'], ['Out of Egypt', 'exodus'], ['Judges', 'judges'], ['Kings and prophets', 'kings'], ['Exile and return', 'exile'], ['The life of Jesus', 'jesus'], ['The first Christians', 'acts'], ['The end of the story', 'rev']];
const eraOf = L => { const n = L.n, b = L.vref; return /^Rev/.test(b) ? 8 : /^(Acts|2 Tim)/.test(b) && L.id !== 'the-ascension' ? 7 : n > -7 ? 6 : n <= -603 ? (n <= -2100 ? 0 : n <= -1531 ? 1 : n <= -1300 ? 2 : n < -1043 ? 3 : 4) : 5; };
const openTime = () => { (G.saw = G.saw || {}).time = 1; openP('Turn the hourglass', `<div class="find"><input id="find" type="search" placeholder="Find a person, place or event" aria-label="Find an event" autocomplete="off"><span>${save.seen.length} of ${LV.length} seen</span></div><div id="evs"></div>`); const draw = () => { const q = $('#find').value.trim().toLowerCase(), hit = L => !q || (L.title + ' ' + L.place + ' ' + L.vref + ' ' + L.role + ' ' + (L.who || '')).toLowerCase().includes(q); $('#evs').innerHTML = ERAS.map(([t], e) => { const h = LV.map((L, i) => eraOf(L) === e && hit(L) ? evBtn(L, i) : '').join(''); return h && `<h3>${t}</h3><div class="ev">${h}</div>`; }).join('') || '<p>Nothing matches that. Try a name such as Ruth, Paul or Jericho.</p>'; }; $('#find').oninput = draw; draw(); const c = $('#evs .here'); if (c) c.scrollIntoView({ block: 'center' }); };
const SW2 = 2600, mxy = D => { const f = a => Math.asinh(Math.tan(a * Math.PI / 180)); return [(D.lon - 9) / 43 * 100, (f(44) - f(D.lat)) / (f(44) - f(26)) * 100]; }; let SITES = null;
function sites() { // group places that would sit on top of each other
  if (SITES) return SITES; const n = {}; for (const L of LV) n[L.map] = (n[L.map] || 0) + 1; SITES = []; for (const m of Object.keys(n).sort((a, b) => n[b] - n[a])) { const D = DATA[m], [x, y] = mxy(D), s = SITES.find(s => Math.hypot((s.x - x) * 26, (s.y - y) * 13.4) < 40); if (s) s.maps.push(m); else SITES.push({ x, y, maps: [m], name: { redsea: 'Red Sea', elah: 'Elah' }[m] || D.name.split(/,| and | near |,/)[0] }); } return SITES; }
function openMap(tab = 'here') {
  (G.saw = G.saw || {}).map = 1;
  const L = G.L, t = `<div class="tabs"><button data-tab="here" aria-pressed="${tab === 'here'}">This place</button><button data-tab="world" aria-pressed="${tab !== 'here'}">Bible world</button></div>`;
  if (tab === 'here') { const [a, b] = toLL(G.player.x, G.player.z); openP('Map', t + `<div class="mapw"><canvas id="mc" width="900" height="900"></canvas><div><h3>${esc(L.place)}</h3><p>${esc(L.note)}</p><p>You are at ${Math.abs(a).toFixed(4)}° N, ${b.toFixed(4)}° E.<br>Ground height ${Math.round(G.real(G.player.x, G.player.z))} m from sea level.</p><small>Hills and valleys are real satellite elevation. ${DATA[L.map].osm ? 'Blue and white lines are real rivers, walls and ruins from OpenStreetMap contributors. ' : ''}Red outlines and pins are placed from ancient sites and tradition; houses are imagined. Distances in the game are shortened ${DATA[L.map].s} times.</small></div></div>`); drawMap($('#mc')); }
  else { openP('Map', t + `<div class="world"><div><img src="world.jpg" alt="Relief map of the Bible world with real rivers and coasts" draggable="false">${sites().map((s, i) => `<button data-site="${s.maps}" class="${s.maps.includes(L.map) ? 'on' : ''}" style="left:${s.x}%;top:${s.y}%"><span>${esc(s.name)}${s.maps.length > 1 ? ' area' : ''}</span></button>`).join('')}</div></div><div id="sites"><p style="margin:0">Drag to look around. Pick a place to see its events. Coasts and rivers are today’s, from Natural Earth; the Persian Gulf reached further inland in ancient times.</p></div>`); const w = $('.world'), [x, y] = mxy(DATA[L.map]), go = () => { w.scrollLeft = x / 100 * SW2 - w.clientWidth / 2; w.scrollTop = y / 100 * w.firstChild.clientHeight - w.clientHeight / 2; }; go(); $('.world img').onload = go; let d = null; w.onpointerdown = e => { if (e.pointerType === 'mouse') d = [e.clientX, e.clientY]; }; w.onpointermove = e => { if (d && e.buttons) { w.scrollLeft -= e.clientX - d[0]; w.scrollTop -= e.clientY - d[1]; d = [e.clientX, e.clientY]; } else d = null; }; }
}
let mapCache = null;
function drawMap(c) {
  const L = G.L, D = G.D, n = 900, x = c.getContext('2d'), tp = (X, Z) => [(X + HALF) / W * n, (Z + HALF) / W * n], q = v => [v / n * W - HALF];
  if (!mapCache) {
    mapCache = document.createElement('canvas'); mapCache.width = mapCache.height = n; const m = mapCache.getContext('2d'), im = m.createImageData(n, n), g = new Float32Array(n * n); let lo = 1e9, hi = -1e9;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const v = bil(near, 129, i / n * 128, j / n * 128) / 4; g[j * n + i] = v; lo = Math.min(lo, v); hi = Math.max(hi, v); }
    const span = Math.max(80, hi - lo), cell = W * D.s / n, wl = L.waterM, iv = [2, 5, 10, 20, 50, 100, 200, 500].find(v => span / v < 14) || 500;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i, v = g[k], dx = (g[k + (i < n - 1 ? 1 : 0)] - g[k - (i ? 1 : 0)]) / 2 / cell, dy = (g[j < n - 1 ? k + n : k] - g[j ? k - n : k]) / 2 / cell, s = clamp(1 - (dx + dy) * Math.min(3, 900 * D.s / span / 8 + .8) * clamp((hi - lo) / 70, .2, 1), .5, 1.35), f = (v - lo) / span; let r = lerp(205, 226, f), gg = lerp(188, 196, f), b = lerp(136, 150, f); if (Math.floor(v / iv) !== Math.floor(g[i ? k - 1 : k] / iv) || Math.floor(v / iv) !== Math.floor(g[j ? k - n : k] / iv)) { r *= .86; gg *= .84; b *= .8; } if (wl !== undefined && v < wl + .6) { r = 36; gg = 112; b = 130; im.data.set([r, gg, b, 255], k * 4); } else im.data.set([r * s, gg * s, b * s, 255], k * 4); }
    m.putImageData(im, 0, 0); m.lineJoin = m.lineCap = 'round';
    const path = (a, col, w, close, dash) => { m.beginPath(); a.forEach((p, i) => m[i ? 'lineTo' : 'moveTo'](...tp(...p))); if (close) m.closePath(); m.strokeStyle = col; m.lineWidth = w; m.setLineDash(dash || []); m.stroke(); m.setLineDash([]); };
    for (const r of L.rivers || []) path(r.pts, '#24707f', r.w / W * n * .8);
    const O = D.osm || {}, ll = a => a.map(p => LL(p[1], p[0])); m.save(); for (const [k, col, w] of [['water', '#24707f', 4], ['ruin', '#8a5a3c', 2], ['wall', '#ffffff', 4]]) for (const a of O[k] || []) path(ll(a), col, w); m.restore();
    if (L.walls) path(L.walls, '#b5303f', 5, false, [12, 7]);
  }
  x.drawImage(mapCache, 0, 0); const big = c.clientWidth < 420; x.font = (big ? '500 34px' : '500 25px') + ' "Alegreya Sans",sans-serif'; x.textBaseline = 'middle'; const used = [];
  for (const [t, X, Z] of L.marks || []) { const [a, b] = tp(X, Z), w = x.measureText(t).width; let lx = a + 14, ly = b; if (lx + w > n - 8) lx = a - 14 - w; while (used.some(u => Math.abs(u[1] - ly) < 28 && lx < u[0] + u[2] + 8 && u[0] < lx + w + 8)) ly += 29; used.push([lx, ly, w]); x.fillStyle = '#072c34e0'; x.fillRect(lx - 6, ly - 14, w + 12, 28); x.fillStyle = '#fff'; x.fillText(t, lx, ly + 1); x.beginPath(); x.arc(a, b, 7, 0, 7); x.fillStyle = '#b5303f'; x.fill(); x.lineWidth = 2.5; x.strokeStyle = '#fff'; x.stroke(); }
  const P = G.player, [a, b] = tp(P.x, P.z), gp = goalAt(); if (gp) { const [u, v] = tp(...gp); x.beginPath(); x.arc(u, v, 15, 0, 7); x.lineWidth = 5; x.strokeStyle = '#ff5a6a'; x.stroke(); }
  x.save(); x.translate(a, b); x.rotate(-P.yaw); x.beginPath(); x.moveTo(0, -20); x.lineTo(13, 14); x.lineTo(0, 7); x.lineTo(-13, 14); x.closePath(); x.fillStyle = '#fff'; x.fill(); x.lineWidth = 3; x.strokeStyle = '#072c34'; x.stroke(); x.restore();
  const m = [50, 100, 200, 500, 1000, 2000, 5000].find(v => v / D.s / W * n > 110) || 5000, w = m / D.s / W * n; x.fillStyle = '#072c34e0'; x.fillRect(18, n - 62, w + 24, 46); x.fillStyle = '#fff'; x.fillRect(30, n - 28, w, 4); x.fillText(m >= 1000 ? m / 1000 + ' km' : m + ' m', 30, n - 43); x.fillStyle = '#072c34e0'; x.fillRect(n - 54, 16, 38, 56); x.fillStyle = '#fff'; x.fillText('N', n - 43, 56); x.beginPath(); x.moveTo(n - 35, 22); x.lineTo(n - 26, 40); x.lineTo(n - 44, 40); x.fill();
}
$('#bMap').onclick = () => openMap(); $('#bTime').onclick = openTime; $('#go2').onclick = openTime;
$('#bSnd').onclick = e => { muted = !muted; e.target.setAttribute('aria-pressed', !muted); if (master) master.gain.value = muted ? 0 : .7; lock(); };
$('#bHelp').onclick = () => openP('How to play', '<dl><dt>W A S D</dt><dd>Walk, or row the boat</dd><dt>Mouse</dt><dd>Look around. Click the game first, or drag.</dd><dt>R</dt><dd>Sprint while you hold it (Shift works too)</dd><dt>Space</dt><dd>Jump, or go to the next line when someone is talking</dd><dt>C</dt><dd>Crouch while you hold it</dd><dt>E</dt><dd>Talk, pick up, act</dd><dt>M</dt><dd>Map of where you are and the Bible world</dd><dt>T</dt><dd>Travel to any time</dd><dt>Esc</dt><dd>Free the mouse</dd></dl><p>Follow the red marker. Everything in quotation marks at the end of an event is the King James Version; other lines are written for the game.</p><h3>Graphics</h3><div class="tabs gfx">' + ['Auto', ...GFX.names].map((n, i) => `<button data-gfx="${i - 1}" aria-pressed="${GFX.auto ? !i : GFX.q === i - 1}">${n}</button>`).join('') + `<button data-blur aria-pressed="${GFX.blur}">Motion blur</button></div><button data-practise>Practise the controls</button>`);
$('#skip').onclick = leavePractice; $('#go3').onclick = () => practise(Math.max(0, LV.findIndex(l => l.id === save.last)));
$('#panel').addEventListener('keydown', e => { if (e.code === 'KeyE') e.stopPropagation(); });

const packs = {}, pack = n => packs[n] = packs[n] || fetch('land' + n + '.json').then(r => { if (!r.ok) throw Error('land' + n + ' ' + r.status); return r.json(); }).then(j => { for (const m in j) DATA[m] = Object.assign(DATA[m] || {}, j[m]); }).catch(e => { delete packs[n]; throw e; }), ensure = m => DATA[m].near ? Promise.resolve() : pack(DATA[m].pack);
(async () => {
  const hot = window.claude && claude.hot;
  try {
    const get = async f => { const r = await fetch(f); if (!r.ok) throw Error(f + ' ' + r.status); return r.json(); };
    const [pl, ev] = await Promise.all([get('places.json'), get('events.json'), pack(0)]); for (const d of pl) DATA[d.id] = Object.assign(d, DATA[d.id]);
    const full = Object.fromEntries(levels().map(l => [l.id, l])); LV = ev.map(e => e.full ? full[e.full] : visit(e));
    load(LV.findIndex(l => l.id === 'flood')); titleScene(); requestAnimationFrame(frame); $('#go').disabled = $('#go2').disabled = $('#go3').disabled = false; const i = Math.max(0, LV.findIndex(l => l.id === save.last)); $('#go').textContent = i ? 'Continue: ' + LV[i].title : 'Begin at the beginning'; $('#go').onclick = () => newcomer() ? practise(i) : travel(i); $('#go3').hidden = newcomer();
    if (hot) { const put = d => { if (d && d.i !== undefined && !playing) travel(d.i); }; if (hot.snapshot) hot.snapshot(() => playing ? { i: idx } : {}); hot.ready ? hot.ready(put) : put(hot.data); }
  } catch (e) { console.error(e); $('#go').textContent = 'The land could not load. Reload the page.'; }
})();
