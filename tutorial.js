// The first few minutes: a walled garden outside time where new players try each control once.
// It is not one of the events, so it lives outside LV and load(-1) / travel(-1) opens it.
const isTouch = () => document.body.classList.contains('touch');
const LESSONS = [
  { t: 'Look around', k: ['Mouse'], d: 'Move the mouse. If nothing turns, click the game first.', m: 'Drag your thumb on the right side of the screen.' },
  { t: 'Walk to the red marker', k: ['W', 'A', 'S', 'D'], d: 'The marker always shows where to go next. The bar at the top points to it too.', m: 'Slide your left thumb. The red marker always shows where to go next.' },
  { t: 'Sprint', k: ['W', 'R'], d: 'Hold R while you walk.', m: 'Push the stick all the way out.' },
  { t: 'Jump over the low wall', k: ['W', 'Space'], d: 'Walk at the wall and press Space just before it.', m: 'Walk at the wall and tap Jump just before it.', b: '#jump' },
  { t: 'Crouch under the beam', k: ['W', 'C'], d: 'Hold C until you are through.', m: 'Tap Crouch, walk through, then tap Stand.', b: '#duck' },
  { t: 'Talk to the keeper', k: ['E'], d: 'Walk up to him and press E. Space or E shows the next line.', m: 'Walk up to him and tap the red button.', b: '#act' },
  { t: 'Pick up the water jar', k: ['E'], d: 'E does whatever the red button says.', m: 'The red button changes to whatever you can do.', b: '#act' },
  { t: 'Give the jar to the keeper', k: ['E'], d: 'Follow the marker back to him.', m: 'Follow the marker back to him.', b: '#act' },
  { t: 'Open the map, then close it', k: ['M'], d: 'M opens it and M closes it.', m: 'Tap Map at the top. Tap Close when you are done.', b: '#bMap' },
  { t: 'Open Time, then close it', k: ['T'], d: 'From here you can jump to any event, whenever you like.', m: 'Tap Time at the top. From here you can jump to any event.', b: '#bTime' },
  { t: 'Turn the hourglass', k: ['E'], d: 'Your journey starts here.', m: 'Your journey starts here.', b: '#act' }
];
const CODES = { W: ['KeyW', 'ArrowUp'], A: ['KeyA', 'ArrowLeft'], S: ['KeyS', 'ArrowDown'], D: ['KeyD', 'ArrowRight'], R: ['KeyR', 'ShiftLeft', 'ShiftRight'], Space: ['Space'], C: ['KeyC'], E: ['KeyE', 'Enter'], M: ['KeyM'], T: ['KeyT'] };
let lesson = -1;
function coach(i) {
  lesson = i; const L = LESSONS[i], c = $('#coach'); document.querySelectorAll('.nudge').forEach(e => e.classList.remove('nudge')); document.body.classList.toggle('coached', !!L); c.hidden = !L; if (!L) return;
  $('#coach h2').textContent = L.t; $('#coach p').textContent = isTouch() ? L.m : L.d; $('#coach small').textContent = i + 1 + ' of ' + LESSONS.length;
  $('#coach .keys').innerHTML = isTouch() ? '' : L.k.map(k => `<kbd data-k="${k}">${k}</kbd>`).join(''); $('#skip').textContent = isTouch() ? 'Skip' : 'Skip (X)'; if (isTouch() && L.b) $(L.b).classList.add('nudge');
}
// start the practice and remember where to go afterwards
let after1 = 0;
function practise(to) { if (to >= 0) after1 = to; travel(-1); }
function leavePractice() { if (G.L === TUT && $('#warp').hidden) travel(after1, true); }

const TUT = { id: 'practice', map: 'eden', n: 2026, year: 'Practice', title: 'The keeper’s garden', place: 'A garden outside time', role: 'Before you travel, try your hands and feet.', start: [0, 32], face: 0, mood: 'dawn', ground: GREEN, amb: [.05, 520], shape: gardenLand, farH: gardenLand, marks: [['The hourglass', 0, -43]],
  verse: '', vref: '', note: 'This garden is only for practice, so it is not a real place. In every event after this, the map shows the real shape of the land.',
  build(k) {
    const P = G.player, W1 = '#b99a6c', W2 = '#cdb083', bar = (x, z, w, d, h, y = 0) => k.at(x, y, z).add('box', W1, 0, h / 2, 0, w, h, d).add('box', W2, 0, h + .06, 0, w + .16, .14, d + .16);
    for (const s of [-1, 1]) { bar(s * 11.4, -8, .8, 92, 2.3); solid(s * 11.4, -8, .8, 92); } for (const z of [38, -54]) { bar(0, z, 23.6, .8, 2.3); solid(0, z, 23.6, .8); }
    bar(0, -14, 22, .6, .72); solid(0, -14, 22, .6, 0, .95);
    for (const s of [-1, 1]) { bar(s * 6.4, -26, 9.2, .8, 2.9); solid(s * 6.4, -26, 9.2, .8); } k.at(0, 1.22, -26).add('box', '#7c5a38', 0, .22, 0, 4, .44, .7).add('box', W1, 0, 1.06, 0, 3.7, 1.24, .74).add('box', W2, 0, 1.74, 0, 3.8, .14, .96);
    G.fence = (x, z) => Math.abs(z + 26) > 1 || P.low > .55;
    for (let i = 0; i < 15; i++) for (const s of [-1, 1]) k.at(s * rnd(.2, 1.9), 0, 33 - i * 5.6).add('rock', '#cabb9a', 0, -.02, 0, rnd(.5, .85), .08, rnd(.4, .7));
    for (let i = 0; i < 260; i++) { const s = pick([-1, 1]), x = s * rnd(4.5, 10.6), z = rnd(-53, 37); if (Math.abs(z + 26) < 1 || Math.abs(z + 14) < 1) continue; k.at(x, 0, z).add('sph', pick(['#e0534a', '#f2e6d0', '#efc648', '#b77ad0']), 0, .34, 0, .1).add('cyl', '#5f8a40', 0, .17, 0, .02, .34, .02); }
    for (const [x, z] of [[-8, 24], [8, 12], [-8, -4], [8.4, -20], [-8.4, -48], [8.4, -50]]) { tree(k, x, z, 1, '#5f8f48'); } trees(k, 70, (x, z) => Math.abs(x) > 18 || z > 46 || z < -62, 190, '#6a9150'); pal(k, 16, (x, z) => Math.abs(x) > 18, 120);
    // the great hourglass
    const y0 = .5, hg = new T3.Group(), q = new Kit(); k.at(0, 0, -43).add('cyl', '#d8c8a0', 0, .25, 0, 3, .5, 3).add('cyl', '#c9b68a', 0, .1, 0, 3.8, .22, 3.8);
    for (const y of [-1.75, 1.75]) q.add('cyl', '#7b522f', 0, y, 0, 1.25, .26, 1.25).add('cyl', '#dfae3c', 0, y * .9, 0, 1.05, .1, 1.05); for (let i = 0; i < 3; i++) q.add('cyl', '#8a6038', Math.cos(i * 2.094) * 1.08, 0, Math.sin(i * 2.094) * 1.08, .08, 3.4, .08); q.add('cone', '#e6c27a', 0, -1.15, 0, .78, .8, .78).add('cone', '#e6c27a', 0, .55, 0, .5, .8, .5, Math.PI); q.mesh(hg);
    const glass = new T3.MeshBasicMaterial({ color: '#dff3f2', transparent: true, opacity: .2, side: T3.DoubleSide, depthWrite: false }); for (const s of [-1, 1]) { const m = new T3.Mesh(new T3.CylinderGeometry(s > 0 ? .95 : .1, s > 0 ? .1 : .95, 1.6, 20, 1, true), glass); m.position.y = s * .8; hg.add(m); }
    hg.position.set(0, y0 + 1.95, -43); root.add(hg); solid(0, -43, 3.4, 3.4); glow('#ffe2a0', 9, 0, 2.6, -43, .4);
    const keeper = npc('The keeper', 4.5, -37, { robe: '#3f6f78', cloth: '#efe6d2', old: true, ry: 0 });
    const jr = new T3.Group(), jk = new Kit(); jk.add('taper', '#b0673c', 0, .36, 0, .27, .72, .27, Math.PI).add('cyl', '#8c4e2c', 0, .78, 0, .15, .16, .15); jk.mesh(jr); jr.position.set(-6, 0, -34); root.add(jr);
    // what the player has managed so far
    let turned = 0, ran = 0, py = P.yaw, pp = P.pitch, px = P.x, pz = P.z, touch = isTouch();
    G.upd.push(dt => { turned += Math.min(.5, Math.abs(P.yaw - py) + Math.abs(P.pitch - pp)); py = P.yaw; pp = P.pitch; if (dt && Math.hypot(P.x - px, P.z - pz) / dt > 9) ran += dt; px = P.x; pz = P.z; if (touch !== isTouch()) { touch = isTouch(); coach(lesson); }
      for (const e of $('#coach .keys').children) e.classList.toggle('on', (CODES[e.dataset.k] || []).some(c => keys[c])); });
    const L = (i, s) => ({ o: LESSONS[i].t, ...s, begin() { coach(i); if (s.begin) s.begin(); } });
    return [
      L(0, { until: () => turned > 1.6 }), L(1, { at: [0, 19], until: () => P.z < 21.5 }), L(2, { at: [0, -9], begin: () => ran = 0, until: () => ran > .7 }),
      L(3, { at: [0, -18], until: () => P.z < -15.2 }), L(4, { at: [0, -30], until: () => P.z < -27.3 }),
      L(5, { at: [4.5, -37], r: 3.6, say: [['The keeper', 'There you are. I keep the hourglass. It can set you down on any day in the Bible.'], ['The keeper', 'You will be nobody famous. Just someone who was there: a brickmaker, a shepherd, a face in the crowd.'], ['The keeper', 'People will ask you to fetch and carry. Try it now. Bring me that jar of water.']] }),
      L(6, { at: [-6, -34], r: 2.8, label: 'Lift the jar', fn: () => jr.visible = false }),
      L(7, { at: [4.5, -37], r: 3.6, label: 'Give the jar', say: [['The keeper', 'Thank you. When an event is over, time moves on by itself. You need not do anything.'], ['The keeper', 'But you may go anywhere, any time. Let me show you the map and the ages.']], fn: () => { jr.position.set(5.7, 0, -37.4); jr.visible = true; } }),
      L(8, { begin: () => G.saw = {}, until: () => G.saw.map }), L(9, { begin: () => G.saw = {}, until: () => G.saw.time }),
      L(10, { at: [0, -39.6], r: 3.2, label: 'Turn the hourglass', hold: true, fn: () => { coach(-1); G.hold = true; chord(); const t0 = G.t; G.upd.push(() => hg.rotation.z = Math.PI * ss(0, 1.8, G.t - t0)); after(2, leavePractice); } })
    ];
  } };
function gardenLand(x, z) { const d = Math.max(Math.abs(x) - 30, Math.abs(z + 8) - 66, 0); return ss(0, 260, d) * (20 + 9 * Math.sin(x * .021) + 7 * Math.cos(z * .018 + x * .006)); }
