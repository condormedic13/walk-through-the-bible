// Graphics: instanced plants and stones, image-based light, volumetric fog, motion blur and colour grading.

// ---- procedural instancing. tree(), palm() and rock() only note where a plant stands; when the Kit becomes a mesh,
// a few shapes are generated and each is drawn many times, in 160 m chunks with a light far version.
const LODS = [];
const wob = (x, y, z, s) => Math.sin(x * 5.1 + s) * Math.cos(y * 4.3 + s * 2.1) + .6 * Math.sin(z * 9.7 + x * 6.1 + s * 3.7) + .4 * Math.cos(y * 13.1 - z * 11.3 + s);
function dent(k, from, cx, cy, cz, amt, s) { for (let i = from; i < k.p.length; i += 3) { const x = k.p[i] - cx, y = k.p[i + 1] - cy, z = k.p[i + 2] - cz, f = 1 + amt * wob(x, y, z, s); k.p[i] = cx + x * f; k.p[i + 1] = cy + y * f; k.p[i + 2] = cz + z * f; } }
const SHAPES = {
  tree(k, R, col, tr) {
    k.at(); const c = C(col).convertSRGBToLinear(), clumps = [];
    k.add('taper', tr, 0, .9, 0, .22, 1.9, .22).add('taper', tr, .35, 1.9, 0, .11, 1.2, .11, 0, 0, -.6).add('taper', tr, -.3, 1.9, .1, .11, 1.1, .11, 0, 0, .55).add('taper', tr, 0, 1.95, -.3, .1, 1.1, .1, -.6).add('cone', tr, 0, .12, 0, .42, .5, .42);
    for (let i = 0; i < 9; i++) { const a = i * 2.4 + R(), r = i ? .55 + R() * .55 : 0; clumps.push([Math.cos(a) * r, 2.45 + R() * .85 + (i ? 0 : .35), Math.sin(a) * r, .5 + R() * .32]); }
    clumps.forEach(([x, y, z, r], i) => { const n = k.p.length; k.add('sph', col, x, y, z, r * .86, r * .68, r * .86); for (let j = k.c.length - (k.p.length - n); j < k.c.length; j++) k.c[j] *= .62; dent(k, n, x, y, z, .12, i + R() * 9); });
    for (const [x, y, z, r] of clumps) for (let i = 0; i < 64; i++) { // loose leaves round every clump
      const u = R() * 2 - 1, a = R() * 6.283, q = Math.sqrt(1 - u * u), d = V(q * Math.cos(a), u, q * Math.sin(a)), o = V(x + d.x * r * .95, y + d.y * r * .78, z + d.z * r * .95), s = .075 + R() * .07, e = V(R() - .5, R() - .5, R() - .5).normalize().multiplyScalar(s), f = V().crossVectors(e, d).normalize().multiplyScalar(s * .5), b = (.72 + R() * .6) * (.82 + .3 * d.y), t = [o.clone().sub(e), o.clone().add(f), o.clone().add(e), o.clone().sub(f)];
      k.leafQuad(t, d, [c.r * b, c.g * b * 1.03, c.b * b]); }
  },
  tree_far(k, R, col, tr) { k.at().add('box', tr, 0, 1, 0, .3, 2, .3); for (let i = 0; i < 4; i++) { const a = i * 2.1 + R(); k.add('rock', col, Math.cos(a) * .6 * (i ? 1 : 0), 2.6 + R() * .5, Math.sin(a) * .6 * (i ? 1 : 0), 1.05, .8, 1.05, R() * 3, R() * 3); } },
  palm(k, R, col) {
    k.at(); const h = 5.4 + R() * 2.2, lx = R() * 1.1 - .55; for (let i = 0; i < 9; i++) k.add('taper', '#7c5d3d', lx * (i / 8) ** 2, h * (i + .5) / 9, 0, .19 - i * .006, h / 9 + .07, .19 - i * .006); k.add('sph', '#8c4a22', lx, h - .25, .2, .22).add('sph', '#7a5a34', lx, h, 0, .24, .3, .24);
    for (let i = 0; i < 15; i++) { const a = i / 15 * 6.283 + R() * .2, up = R() * .9 + .15, L = 2.3 + R() * .7, dx = Math.cos(a), dz = Math.sin(a), b0 = .75 + R() * .5, c = C(R() < .5 ? '#6f8f42' : '#5f7f38').convertSRGBToLinear(), at = u => V(lx + dx * L * u, h + .15 + up * 1.7 * u - 2.3 * u * u, dz * L * u); let p = at(0);
      for (let j = 1; j <= 9; j++) { const u = j / 9, q = at(u), w = .62 * Math.sin(Math.min(1, u * 1.25 + .12) * 2.6) + .1; for (const s of [-1, 1]) { const o = V(-dz * s * w + dx * .28, -.26 * w, dx * s * w + dz * .28), t = [p, q, q.clone().add(o)]; k.leafTri(s > 0 ? t : [t[1], t[0], t[2]], V(dx * .25, 1, dz * .25).normalize(), [c.r * b0, c.g * b0, c.b * b0]); } p = q; } }
  },
  palm_far(k, R) { k.at().add('box', '#7c5d3d', 0, 3.1, 0, .3, 6.2, .3); for (let i = 0; i < 6; i++) { const a = i * 1.047; k.add('leaf', '#66863d', Math.cos(a) * 1.2, 6.1, Math.sin(a) * 1.2, 1.35, .12, .4, 0, -a, -.35); } },
  rock(k, R, col) { k.at(); const n = k.p.length; k.add('stone', col, 0, 0, 0, 1); dent(k, n, 0, 0, 0, .13, R() * 20); k.flat(n); },
  rock_far(k, R, col) { k.at().add('rock', col, 0, 0, 0, 1); }
};
BG.stone = new T3.IcosahedronGeometry(1, 2); if (BG.stone.index) BG.stone = BG.stone.toNonIndexed();
const burn = n => { while (n--) rnd(); }; // keeps the shared random sequence, and so every layout, as it always was
function plantInst(k, kind, x, z, y, s, ry, cols, sc = [s, s, s], rx = 0) { (k.inst = k.inst || []).push({ kind, x, y, z, ry, rx, sc, cols }); }
function makeInst(k, parent, mat) {
  const sets = {}, D = new T3.Object3D(), VN = { tree: 3, palm: 3, rock: 4 };
  k.inst.forEach((o, i) => { const v = i % VN[o.kind], id = [o.kind, o.cols, Math.floor(o.x / 160), Math.floor(o.z / 160), v].join(); (sets[id] = sets[id] || { v, o, a: [] }).a.push(o); });
  const geos = {}, geoOf = (o, v, far) => { const id = [o.kind, o.cols, v, far]; if (!geos[id]) { let s = 11 + v * 977; const R = () => (s = s * 16807 % 2147483647) / 2147483647, q = new Kit(), keep = seed; for (let i = 0; i < 4; i++) R(); SHAPES[o.kind + (far ? '_far' : '')](q, R, ...o.cols); seed = keep; geos[id] = q.geo(); } return geos[id]; };
  for (const { v, o, a } of Object.values(sets)) {
    const b = new T3.Box3(); for (const p of a) b.expandByPoint(D.position.set(p.x, p.y, p.z)); const sp = b.getBoundingSphere(new T3.Sphere()), top = o.kind === 'rock' ? 0 : 8; sp.radius += (top || 1) * 1.5 * Math.max(...a.map(p => Math.max(...p.sc)));
    const mk = far => { const src = geoOf(o, v, far), g = new T3.BufferGeometry(); for (const n in src.attributes) g.setAttribute(n, src.attributes[n]); g.boundingSphere = sp; const m = new T3.InstancedMesh(g, mat, a.length); a.forEach((p, i) => { D.position.set(p.x, p.y, p.z); D.rotation.set(p.rx, p.ry, 0, 'YXZ'); D.scale.set(...p.sc); D.updateMatrix(); m.setMatrixAt(i, D.matrix); }); m.castShadow = !far; m.receiveShadow = true; parent.add(m); return m; };
    const n = mk(false), f = mk(true); f.visible = false; LODS.push({ n, f, sp, reach: o.kind === 'rock' ? 70 : 105 });
  }
}
const _w = V();
function stepLod() { const q = GFX.q === 2 ? 1 : GFX.q ? .7 : .45; for (const l of LODS) { const d = _w.copy(l.sp.center).applyMatrix4(l.n.parent.matrixWorld).distanceTo(cam.position) - l.sp.radius, near = d < l.reach * q; l.n.visible = near; l.f.visible = !near; } }

// ---- grass and pebbles that exist only around the player. Every blade is placed by the graphics card: a random
// point in a square that wraps round the camera, set on the terrain height map and thinned by noise, slope and water.
const FIELD = { uCam: { value: new T3.Vector2() }, uLush: { value: 1 }, uBare: { value: V(0, 0, 0) }, uA: { value: C(0) }, uB: { value: C(0) }, uC: { value: C(0) }, mask: { value: null }, lvl: waterU.lvl, bed: waterU.bed, bedo: waterU.bedo, t: waterU.t, nz: noiseU };
const maskC = document.createElement('canvas'); maskC.width = maskC.height = 1024; const maskT = FIELD.mask.value = new T3.CanvasTexture(maskC); maskT.flipY = false; maskT.generateMipmaps = false; maskT.minFilter = T3.LinearFilter;
function fieldMat(stone) {
  const R = stone ? '60.' : '37.', m = new T3.MeshStandardMaterial({ roughness: stone ? .9 : .72, side: stone ? T3.FrontSide : T3.DoubleSide, flatShading: stone });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, FIELD); s.vertexShader = `attribute vec4 off;uniform vec2 uCam;uniform float uLush,lvl,bedo,t;uniform vec3 uBare,uA,uB,uC;uniform sampler2D bed,mask;varying vec3 vG;${NOISE}
    float hy(vec2 p){return texture2D(bed,(p/800.+.5)*(256./257.)+.5/257.).r;}
    ` + s.vertexShader.replace('#include <beginnormal_vertex>', `
    vec2 q=uCam+mod(off.xy*2.*${R}-uCam+${R},2.*${R})-${R};float h0=hy(q),far=length(q-uCam)/${R};vec2 sl=vec2(hy(q+vec2(1.5,0.))-h0,hy(q+vec2(0.,1.5))-h0)/1.5;
    float n1=vn(vec3(q*.045,3.)),n2=vn(vec3(q*.31,7.)),keep=1.;
    ${stone ? 'keep=step(off.z,.35+.6*n1);' : 'keep=step(off.z,mix(.05+.16*smoothstep(.55,.8,n1),1.1*smoothstep(.18,.62,n1*.65+n2*.45)+.12,uLush));'}
    keep*=step(length(sl),.75)*step(lvl+.35,h0+bedo)*step(max(abs(q.x),abs(q.y)),392.)*step(.5,texture2D(mask,q/800.+.5).r)*step(uBare.z,length(q-uBare.xy));
    float sz=keep*(.6+.8*off.w)*smoothstep(1.,.82,far)*${stone ? '1.' : 'mix(.62,1.,uLush)*(.7+.6*n2)'};float ca=cos(off.w*63.),sa=sin(off.w*63.);mat2 rt=mat2(ca,-sa,sa,ca);
    vec3 up=normalize(vec3(-sl.x,1.,-sl.y)),objectNormal=${stone ? 'vec3(rt*normal.xz,normal.y).xzy' : 'normalize(up+vec3(rt*position.xz,0.).xzy*.9)'};
    ${stone ? 'vG=mix(mix(uA,uB,off.w),vec3(.3,.26,.2),.35)*(.7+.5*n2);' : 'vec3 gr=mix(mix(uC,uB*vec3(.95,.92,.6),.55),mix(vec3(.085,.17,.03),vec3(.23,.27,.07),n1*.8+off.w*.3),mix(.22,.86,uLush));vG=gr*(.42+.95*smoothstep(0.,.42,position.y))*(.8+.4*n2);'}`)
    .replace('#include <begin_vertex>', `vec3 pp=position*sz;pp.xz=rt*pp.xz;${stone ? 'pp.y*=.62;' : `float bend=position.y*position.y*sz*(.5*sin(t*1.7+q.x*.23+q.y*.17)+.35*sin(t*3.9+q.x*.9)+.4);pp.x+=bend*.75;pp.z+=bend*.3;`}vec3 transformed=vec3(q.x,h0,q.y)+pp;`);
    s.fragmentShader = 'varying vec3 vG;\n' + s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb=vG;').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n' + (stone ? '' : 'normal=normalize(vNormal);'));
  }; m.customProgramCacheKey = () => 'field' + stone; return m;
}
const FM = [fieldMat(false), fieldMat(true)];
const fieldGeo = (() => {
  const inst = (src, n) => { const g = new T3.InstancedBufferGeometry(), o = new Float32Array(n * 4); let s = 77; const R = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < o.length; i++) o[i] = R(); for (const k in src.attributes) g.setAttribute(k, src.attributes[k]); g.setAttribute('off', new T3.InstancedBufferAttribute(o, 4)); g.userData.n = n; return g; };
  const p = [], N = []; let s = 5; const R = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + R(), r = .05 + R() * .13, x = Math.cos(a) * r, z = Math.sin(a) * r, h = .26 + R() * .24, l = .1 + R() * .16, dx = Math.cos(a) * l, dz = Math.sin(a) * l, w = .014, wx = -Math.sin(a) * w, wz = Math.cos(a) * w, A = [x - wx, 0, z - wz], B = [x + wx, 0, z + wz], c = [x + dx * .35 - wx * .8, h * .58, z + dz * .35 - wz * .8], d = [x + dx * .35 + wx * .8, h * .58, z + dz * .35 + wz * .8], e = [x + dx, h, z + dz]; p.push(...A, ...B, ...d, ...A, ...d, ...c, ...c, ...d, ...e); }
  for (let i = 0; i < p.length; i += 3) N.push(0, 1, 0); const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T3.Float32BufferAttribute(N, 3));
  const st = new T3.IcosahedronGeometry(.1, 0); return [inst(g, 17000), inst(st, 1100)];
})();
function fields(L, pal) {
  const g = pal[0]; FIELD.uA.value.copy(pal[0]); FIELD.uB.value.copy(pal[1]); FIELD.uC.value.copy(pal[2]); FIELD.uLush.value = L.lush !== undefined ? L.lush : ss(.62, 1.12, g.g / g.r); FIELD.uBare.value.set(...(L.bare ? [L.st[0], L.st[1], L.bare] : [0, 0, 0]));
  G.grass = new T3.Mesh(fieldGeo[0], FM[0]); G.stones = new T3.Mesh(fieldGeo[1], FM[1]); for (const m of [G.grass, G.stones]) { m.frustumCulled = false; m.receiveShadow = true; G.terr.add(m); } fieldCount();
}
const fieldCount = () => fieldGeo.forEach((g, i) => g.instanceCount = Math.round(g.userData.n * (i ? [.4, .7, 1] : [.18, .5, 1])[GFX.q]));
// nothing grows through walls or floors
function maskField() { const x = maskC.getContext('2d'), s = 1024 / 800; x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#fff'; x.fillRect(0, 0, 1024, 1024); x.fillStyle = '#000'; for (const [list, e] of [[G.solids, .35], [G.floors, .1]]) for (const f of list) { if (f.w > 200 && f.d > 200) continue; x.setTransform(f.c * s, -f.s * s, f.s * s, f.c * s, (f.x + 400) * s, (f.z + 400) * s); x.fillRect(-f.w - e, -f.d - e, (f.w + e) * 2, (f.d + e) * 2); } maskT.needsUpdate = true; }

// ---- quality. Auto starts high (medium on phones) and steps down if frames come slowly
const GFX = { q: 2, auto: true, blur: !calm, post: false, scale: 1, names: ['Low', 'Medium', 'High'] };
{ const s = (() => { try { return JSON.parse(localStorage.getItem('walkgfx') || '{}'); } catch (e) { return {}; } })(); if (s.q !== undefined) { GFX.auto = false; GFX.q = clamp(s.q | 0, 0, 2); } else if (matchMedia('(pointer: coarse)').matches) GFX.q = 1; if (GFX.auto && s.r) GFX.r0 = clamp(s.r | 0, 0, 5); if (s.blur !== undefined) GFX.blur = !!s.blur; }
const gfxStore = () => { try { localStorage.setItem('walkgfx', JSON.stringify({ q: GFX.auto ? undefined : GFX.q, r: GFX.auto && !gov.off ? gov.r : undefined, blur: GFX.blur })); } catch (e) {} };
// Frame governor. Each rung is [quality, share of full resolution, most pixels in millions]. It only ever needs to
// lower the resolution a little on most machines; detail goes next. Where it settles is remembered for the next visit.
const RUNGS = [[2, 1, 3.4], [2, .8, 2.4], [1, .8, 1.7], [1, .62, 1.1], [0, .7, .9], [0, .5, .55]], gov = { r: 0, n: 0, ms: 0, was: 0, dud: 0, good: 0, off: false };
function setQ(q, r) {
  GFX.q = q; gov.r = r === undefined ? [4, 2, 0][q] : r; gov.n = gov.ms = 0; const s = [1024, 1536, 2048][q]; if (sun.shadow.mapSize.x !== s) { sun.shadow.mapSize.set(s, s); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } } fieldCount();
  const [, k, mp] = RUNGS[gov.r], full = GFX.post ? Math.min(devicePixelRatio, innerWidth < 800 ? 1.5 : 1.75) : Math.min(devicePixelRatio, 1.5) * k; GFX.scale = GFX.post ? Math.min(k, Math.sqrt(mp * 1e6 / (innerWidth * innerHeight * full * full))) : 1; renderer.setPixelRatio(full); renderer.shadowMap.needsUpdate = true; resize();
}
function watchSpeed(ms) {
  if (!GFX.auto || gov.off || !(ms > 0) || ms > 500 || document.hidden) return; gov.n++; if (gov.n < 12) return; gov.ms += (ms - gov.ms) / Math.min(gov.n - 11, 40); if (gov.n < 50 || gov.ms < 19.5) return;
  // two rungs in a row that did not help mean the graphics card is not the limit (a 30 Hz screen, say): put the quality back
  if (gov.was && gov.ms > gov.was * .94) { if (++gov.dud > 1) { gov.off = true; const r = gov.good; setQ(RUNGS[r][0], r); gfxStore(); return; } } else gov.dud = 0;
  if (gov.r === RUNGS.length - 1) return; if (!gov.dud) gov.good = gov.was && gov.ms > gov.was * .94 ? gov.good : gov.r; gov.was = gov.ms; const r = Math.min(RUNGS.length - 1, gov.r + (gov.ms > 45 ? 2 : 1)); setQ(RUNGS[r][0], r); gfxStore();
}

// ---- light from the sky itself, for reflections on metal, wet ground and glazed brick
const envS = new T3.Scene(), pmrem = new T3.PMREMGenerator(renderer); let envRT = null, envKey = null, envT = 0;
{ const m = new T3.Mesh(sky.geometry, sky.material); m.frustumCulled = false; envS.add(m); const g = new T3.Mesh(new T3.SphereGeometry(40, 16, 8, 0, 6.2832, Math.PI * .5, Math.PI * .5), new T3.MeshBasicMaterial({ side: T3.BackSide, fog: false })); envS.add(g); envS.userData.g = g; }
function stepEnv(now) {
  const k = [cur.top, cur.hor, cur.sun].flatMap(c => [c.r, c.g, c.b]).concat(cur.dir.x, cur.dir.y, cur.dir.z, cur.i); if (envKey && (now - envT < 400 || k.every((v, i) => Math.abs(v - envKey[i]) < .015))) return;
  envKey = k; envT = now; envS.userData.g.material.color.copy(cur.hor).multiplyScalar(.35).multiply(C('#e8cfa4')); const f = skyU.flash.value; skyU.flash.value = 0; const rt = pmrem.fromScene(envS, 0, .1, 6000); skyU.flash.value = f; scene.environment = rt.texture; if (envRT) envRT.dispose(); envRT = rt;
}

// ---- the picture: scene in high dynamic range, then fog marched through the air, then blur, grade and film curve
const quad = (() => { const s = new T3.Scene(), c = new T3.OrthographicCamera(-1, 1, 1, -1, 0, 1), m = new T3.Mesh(new T3.PlaneGeometry(2, 2)); m.frustumCulled = false; s.add(m); return (mat, rt) => { m.material = mat; renderer.setRenderTarget(rt); renderer.render(s, c); }; })();
const FSQ = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', pU = {
  tC: { value: null }, tD: { value: null }, tF: { value: null }, sh: { value: null }, shM: { value: new T3.Matrix4() }, inv: { value: new T3.Matrix4() }, prev: { value: new T3.Matrix4() }, eye: { value: V() }, res: { value: new T3.Vector2() }, fres: { value: new T3.Vector2() }, dir: skyU.dir, hor: skyU.hor, sunC: skyU.sunC, t: waterU.t, lvl: waterU.lvl, bed: waterU.bed, bedo: waterU.bedo,
  sunI: { value: 1 }, vol: { value: 0 }, base: { value: 0 }, thick: { value: 9 }, blur: { value: 0 }, expo: { value: 1 }, sat: { value: 1 }, con: { value: 1 }, sha: { value: C('#fff') }, hig: { value: C('#fff') }, fogOn: { value: 0 }, seed: { value: 0 }, cut: { value: 1.1 }, nz: noiseU };
const FOGM = new T3.ShaderMaterial({ uniforms: pU, defines: { N: 16 }, depthTest: false, depthWrite: false, vertexShader: FSQ, fragmentShader: `#include <packing>
varying vec2 u;uniform sampler2D tD,sh,bed;uniform mat4 inv,shM;uniform vec3 eye,dir,hor,sunC;uniform float t,sunI,vol,base,thick,lvl,bedo;` + NOISE + `
float land(vec2 p){vec2 q=abs(p);return max(lvl,mix(texture2D(bed,(p/800.+.5)*(256./257.)+.5/257.).r+bedo,base,smoothstep(330.,398.,max(q.x,q.y))));}
float lit(vec3 p){vec4 s=shM*vec4(p,1.);vec3 q=s.xyz/s.w;if(q.x<.01||q.x>.99||q.y<.01||q.y>.99||q.z>1.)return 1.;return step(q.z-.002,unpackRGBAToDepth(texture2D(sh,q.xy)));}
void main(){float z=texture2D(tD,u).r;vec4 w=inv*vec4(u*2.-1.,z*2.-1.,1.);vec3 r=w.xyz/w.w-eye;float D=length(r);r/=D;float T=min(D,420.),j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 float m=dot(r,normalize(dir)),g=.62,ph=(1.-g*g)/pow(1.+g*g-2.*g*m,1.5)*.42+.16;vec3 amb=hor*.62,sunL=sunC*sunI*ph*.55;vec3 S=vec3(0.);float tr=1.,a=0.;
 for(int i=0;i<N;i++){float b=(float(i)+1.)/float(N);b=T*b*b;float dt=b-a;vec3 p=eye+r*(a+dt*j);a=b;float h=p.y-land(p.xz);float d=exp(-max(h,0.)/thick);if(d>.004){d*=.35+1.3*smoothstep(.25,.8,vn(vec3(p.x*.035+t*.05,p.y*.09,p.z*.035+t*.02)));}
  float e=exp(-vol*d*dt);float l=p.y<eye.y+80.?lit(p):1.;S+=tr*(1.-e)*(amb+sunL*l);tr*=e;}
 gl_FragColor=vec4(S,tr);}` });
const POSTM = new T3.ShaderMaterial({ uniforms: pU, defines: { TAPS: 9 }, depthTest: false, depthWrite: false, vertexShader: FSQ, fragmentShader: `
varying vec2 u;uniform sampler2D tC,tD,tF;uniform mat4 inv,prev;uniform vec2 res,fres;uniform vec3 sha,hig;uniform float blur,expo,sat,con,fogOn,seed,cut;
float lin(float z){return .16/(6000.08-(z*2.-1.)*5999.92)*6000.;}
vec4 mist(vec2 p,float D){if(fogOn<.5)return vec4(0.,0.,0.,1.);vec4 s=vec4(0.);float w=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 q=p+vec2(x,y)*1.34/fres;float e=lin(texture2D(tD,q).r),k=1./(.02+abs(e-D)/(D+.5));s+=texture2D(tF,q)*k;w+=k;}return s/w;}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){float z=texture2D(tD,u).r,D=lin(z);vec3 c=texture2D(tC,u).rgb;
 if(blur>0.&&D>cut){vec4 w=inv*vec4(u*2.-1.,z*2.-1.,1.);vec4 o=prev*vec4(w.xyz/w.w,1.);vec2 v=(u-(o.xy/o.w*.5+.5))*blur;float l=length(v*vec2(res.x/res.y,1.));v*=min(1.,.035/max(l,1e-5));
  if(l*res.y>.7){float j=ign(gl_FragCoord.xy)-.5,n=1.;for(int i=0;i<TAPS;i++){vec2 q=u+v*((float(i)+.5+j)/float(TAPS)-.5);if(q.x<0.||q.x>1.||q.y<0.||q.y>1.||lin(texture2D(tD,q).r)<cut)continue;c+=min(texture2D(tC,q).rgb,vec3(6.));n+=1.;}c/=n;}}
 vec4 f=mist(u,D);c=c*f.a+f.rgb;
 c=max(c*expo,0.);float L=dot(c,vec3(.2126,.7152,.0722));c=max(mix(vec3(L),c,sat),0.);
 float k=smoothstep(.0,.65,L);c*=mix(sha,hig,k);c=.18*pow(c/.18+1e-5,vec3(con));
 vec3 e=max(c-.55,0.);c=min(c,.55)+.45*(1.-exp(-e/.45));
 vec2 q=u-.5;c*=1.-.42*smoothstep(.28,.95,dot(q,q)*2.);
 c=mix(1.055*pow(max(c,0.),vec3(1./2.4))-.055,c*12.92,step(c,vec3(.0031308)));
 c+=(ign(gl_FragCoord.xy+seed)-.5)*.012;gl_FragColor=vec4(c,1.);}` });
renderer.shadowMap.autoUpdate = false; let shT = 0, RT = null, FRT = null, prevOK = false; const _vp = new T3.Matrix4(), _last = V();
function targets() {
  if (!GFX.post) return; const s = renderer.getDrawingBufferSize(new T3.Vector2()), w = Math.max(1, Math.round(s.x * GFX.scale)), h = Math.max(1, Math.round(s.y * GFX.scale)), ms = GFX.q === 2; if (RT && RT.width === w && RT.height === h && RT.ms === ms) return; if (RT) { RT.depthTexture.dispose(); RT.dispose(); FRT.dispose(); }
  const o = { type: T3.HalfFloatType, minFilter: T3.LinearFilter, magFilter: T3.LinearFilter, generateMipmaps: false }; RT = new (ms ? T3.WebGLMultisampleRenderTarget : T3.WebGLRenderTarget)(w, h, { ...o, stencilBuffer: false }); RT.ms = ms; if (ms) RT.samples = 4; RT.depthTexture = new T3.DepthTexture(w, h, T3.UnsignedIntType); RT.depthTexture.minFilter = RT.depthTexture.magFilter = T3.NearestFilter;
  const d = GFX.q === 2 ? 2 : 3; FRT = new T3.WebGLRenderTarget(Math.ceil(w / d), Math.ceil(h / d), { ...o, depthBuffer: false, stencilBuffer: false }); pU.res.value.set(w, h); pU.fres.value.set(FRT.width, FRT.height); prevOK = false;
}
{ const gl = renderer.getContext(); if (renderer.capabilities.isWebGL2 && gl.getExtension('EXT_color_buffer_float') | 0 || renderer.capabilities.isWebGL2 && (gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) {
  const t = new T3.WebGLRenderTarget(4, 4, { type: T3.HalfFloatType }); renderer.setRenderTarget(t); GFX.post = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; renderer.setRenderTarget(null); t.dispose(); }
  if (GFX.post) renderer.outputEncoding = T3.LinearEncoding; }
G.onResize = targets; let airBase = 0;
function draw(dt, now) {
  FIELD.uCam.value.set(cam.position.x, cam.position.z); stepLod(); stepEnv(now); if (!(shT++ % 2) || !prevOK) renderer.shadowMap.needsUpdate = true;
  if (!GFX.post) { renderer.render(scene, cam); return; }
  targets(); renderer.setRenderTarget(RT); renderer.render(scene, cam); const map = sun.shadow.map;
  _vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); pU.inv.value.copy(_vp).invert(); pU.eye.value.copy(cam.position); pU.tC.value = RT.texture; pU.tD.value = RT.depthTexture; pU.tF.value = FRT.texture;
  if (_last.distanceTo(cam.position) > 3) prevOK = false; _last.copy(cam.position); if (!prevOK) pU.prev.value.copy(_vp); prevOK = true;
  pU.blur.value = GFX.blur && GFX.q && playing && dt > 0 ? .55 * clamp((1 / 60) / dt, .2, 1.4) : 0; for (const [n, k] of [['expo', 'exp'], ['sat', 'sat'], ['con', 'con']]) pU[n].value = cur[k]; pU.sha.value.copy(cur.sh); pU.hig.value.copy(cur.hi); pU.sunI.value = cur.i; pU.cut.value = G.mode === 'boat' || G.boat ? 7 : 1.1; pU.seed.value = Math.random() * 64;
  const v = cur.vol * (G.indoors ? .3 : 1), on = GFX.q > 0 && map && v > 1e-5; pU.fogOn.value = on ? 1 : 0;
  if (on) { const y = G.H ? Math.max(G.H(clamp(cam.position.x, -395, 395), clamp(cam.position.z, -395, 395)), G.waterY) : 0; airBase += (y - airBase) * Math.min(1, dt * .5); if (Math.abs(y - airBase) > 30) airBase = y; pU.base.value = airBase; pU.vol.value = v; pU.thick.value = cur.thick; pU.sh.value = map.texture; pU.shM.value.copy(sun.shadow.matrix); if (FOGM.defines.N !== (GFX.q === 2 ? 16 : 9)) { FOGM.defines.N = GFX.q === 2 ? 16 : 9; FOGM.needsUpdate = true; } quad(FOGM, FRT); }
  quad(POSTM, null); pU.prev.value.copy(_vp);
}
// air and grade for each kind of light: vol = haze per metre, thick = depth of the ground mist, sh/hi = tint of shadows and highlights
const AIR = { exp: 1.04, sat: 1.06, con: 1.05, sh: '#f6faff', hi: '#fffdf6', vol: .0011, thick: 14 };
const LOOK = { light: { vol: .0016, con: 1, sat: .9 }, firmament: {}, void: { vol: 0 }, sunrise: { vol: .0065, thick: 7, sh: '#eef0ff', hi: '#fff6e4', con: 1.08 }, sunset: { vol: .005, thick: 9, sh: '#e6e6ff', hi: '#ffeedd' }, moonrise: { vol: .0045, thick: 7, sh: '#e2ebff', hi: '#f2f7ff', sat: .92, exp: 1.12 }, day: { con: 1.08, sat: 1.1 }, dawn: { vol: .0058, thick: 7, sh: '#eceeff', hi: '#fff5e2', con: 1.08 }, dusk: { vol: .0048, thick: 8, sh: '#e8e6ff', hi: '#fff0dc', con: 1.1 }, night: { vol: .0042, thick: 6, sh: '#dfe9ff', hi: '#f0f6ff', sat: .88, exp: 1.12 }, storm: { vol: .0055, thick: 16, sat: .8, con: 1.1, sh: '#eaf4f8', hi: '#f6fbff' }, dark: { vol: .005, thick: 12, sat: .72, con: 1.12, sh: '#efeafb' }, haze: { vol: .0032, thick: 18, hi: '#fff6e2', con: 1.06 } };
for (const k in MOODS) Object.assign(MOODS[k], AIR, LOOK[k]);
if (GFX.r0) setQ(RUNGS[GFX.r0][0], GFX.r0); else setQ(GFX.q);
