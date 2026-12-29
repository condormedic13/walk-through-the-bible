// Engine: renderer, real-elevation terrain, water, sky, weather, collision helpers.
const T3 = THREE, W = 800, HALF = 400;
const V = (x, y, z) => new T3.Vector3(x, y, z), C = c => new T3.Color(c);
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ss = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
let seed = 7;
const rnd = (a = 1, b) => { seed = (seed * 16807) % 2147483647; const r = seed / 2147483647; return b === undefined ? r * a : a + r * (b - a); };
const pick = a => a[Math.floor(rnd(a.length))];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

const G = { t: 0, solids: [], floors: [], npcs: [], upd: [], acts: [], player: { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, vy: 0 } };
const renderer = new T3.WebGLRenderer({ canvas: document.getElementById('view'), antialias: !window.WebGL2RenderingContext, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, innerWidth < 800 ? 1.5 : 1.75));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T3.PCFSoftShadowMap;
renderer.outputEncoding = T3.sRGBEncoding;
const scene = new T3.Scene(), cam = new T3.PerspectiveCamera(70, 1, .08, 6000);
cam.rotation.order = 'YXZ'; scene.add(cam);
scene.fog = new T3.Fog(0xcccccc, 50, 1500);
const sun = new T3.DirectionalLight(0xffffff, 1.2), hemi = new T3.HemisphereLight(0xffffff, 0x887755, .6);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .06;
Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 1, far: 400 });
scene.add(sun, sun.target, hemi);
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 82 : 70; cam.updateProjectionMatrix(); if (G.onResize) G.onResize(); }
addEventListener('resize', resize); resize();

// ---- surface grain, so flat colours read as mud, plaster, wool and stone
const HH = 'float hh(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}\n', GL2 = renderer.capabilities.isWebGL2;
const noiseU = { value: null }; // a 64-cube of random numbers: one lookup in place of eight sums, so grain and fog stay cheap
if (GL2) { const n = 64, d = new Uint8Array(n * n * n); let s = 9; for (let i = 0; i < d.length; i++) d[i] = (s = s * 16807 % 2147483647) / 2147483647 * 255.99; const t = new T3.DataTexture3D(d, n, n, n); t.format = T3.RedFormat; t.type = T3.UnsignedByteType; t.minFilter = t.magFilter = T3.LinearFilter; t.wrapS = t.wrapT = t.wrapR = T3.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; noiseU.value = t; }
const NOISE = HH + (GL2 ? 'uniform highp sampler3D nz;float vn(vec3 x){vec3 i=floor(x),f=x-i;return texture(nz,(i+f*f*(3.-2.*f)+.5)/64.).r;}\n' : `float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z);}\n`);

// Physically based surfaces. Each vertex of a Kit carries how smooth and how metallic it is and what it is made of
// (earth or stone, wood, cloth, leaf, skin); the shader adds grain, fine relief and rain-wet shine from that.
const WET = { value: 0 }, SHORE = { value: -999 };
function grainy(m, code, kit = true) {
  if (!renderer.capabilities.isWebGL2) m.extensions = { derivatives: true };
  m.onBeforeCompile = s => {
    s.uniforms.nz = noiseU; s.uniforms.wet = WET; s.uniforms.shoreY = SHORE; const V1 = kit ? 'varying vec3 vP,vMr;\n' : 'varying vec3 vP;\n';
    s.vertexShader = (kit ? 'attribute vec3 mr;\n' : '') + V1 + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;' + (kit ? 'vMr=mr;' : ''));
    s.fragmentShader = V1 + 'uniform float wet,shoreY;\n' + NOISE + '\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nfloat pH=0.,pR=0.,pD=length(vViewPosition),pF=smoothstep(45.,4.,pD);\n' + code + (kit ? `
    float mk=floor(vMr.z*8.+.5);if(mk<.5)pH+=(vn(vP*11.)*.022+vn(vP*37.)*.007)*pF;
    else if(mk<1.5){float w=vn(vec3(vP.x*5.,vP.y*21.,vP.z*5.))*.6+vn(vP*vec3(31.,6.,31.))*.4;diffuseColor.rgb*=.8+.36*w;pH+=w*.016*pF;pR=.12*(w-.5);}
    else if(mk<2.5){pH+=(vn(vP*vec3(13.,2.2,13.))*.03+vn(vP*vec3(90.,90.,90.))*.0015)*pF;}
    else if(mk<3.5){float w=vn(vP*8.);diffuseColor.rgb*=.74+.5*w;pH+=w*.03*pF;}` : 'float sw=smoothstep(.75,.05,vP.y-shoreY);pR-=sw*.55;diffuseColor.rgb*=1.-.3*sw;') + '\ndiffuseColor.rgb*=1.-.3*wet;')
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(' + (kit ? 'mix(.95,.14,vMr.x)' : '.96') + '+pR+.14*(vn(vP*5.)-.5),.08,1.)*mix(1.,.45,wet);')
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=' + (kit ? 'vMr.y' : '0.') + ';')
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
    {vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),qA=cross(sy,normal),qB=cross(normal,sx);float dt=dot(sx,qA);vec3 gd=sign(dt)*(dFdx(pH)*qA+dFdy(pH)*qB);normal=normalize(abs(dt)*normal-gd+normal*1e-9);}`)
    .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n#if defined( RE_IndirectSpecular )\nradiance*=1.+2.4*metalnessFactor;\n#endif\n');
  };
  m.customProgramCacheKey = () => code + kit; return m;
}
const PBR = () => new T3.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, envMapIntensity: .36 });
const MAT = grainy(PBR(), 'diffuseColor.rgb*=.8+.24*vn(vP*1.7)+.2*vn(vP*9.);');
const GROUND = grainy(PBR(), 'float g1=vn(vP*.11),g2=vn(vP*.9),g3=vn(vP*6.),g4=pF>0.?vn(vP*27.):.5;diffuseColor.rgb*=.62+.3*g1+.22*g2+.2*g3+.1*g4;pH=(g3*.05+g4*.009)*pF;pR=.1*(g2-.6);', false);
// what a colour is made of: [smoothness, metal, kind / 8]
const METALS = { '#b98a3e': 1, '#e2b13c': 1, '#c9963c': 1, '#e0b04a': 1, '#dfae3c': 1, '#cfcdc6': 2, '#c6c4ba': 2, '#b9b6ac': 2, '#5f5a55': 3, '#6f6a64': 3, '#4a4744': 3 }, MADE = {};
function madeOf(col, dflt) {
  const id = col + dflt; if (MADE[id]) return MADE[id]; const h = {}; C(col).getHSL(h); const H = h.h * 360, m = METALS[col];
  let r = m ? [[.72, .85], [.66, .8], [.45, .7]][m - 1].concat(.5) : dflt === undefined && H > 36 && H < 49 && h.s > .62 && h.l > .4 && h.l < .6 ? [.66, .8, .5] : H > 62 && H < 165 && h.s > .12 ? [.24, 0, .375] : dflt === 2 ? [.08, 0, .25] : dflt === 4 ? [.42, 0, .5] : H > 12 && H < 40 && h.s > .24 && h.l < .4 ? [.2, 0, .125] : H > 200 && H < 235 && h.s > .5 && h.l < .5 ? [.62, 0, .5] : [.06, 0, 0];
  return MADE[id] = r;
}

// ---- merged-geometry builder
const BG = (() => { const c = (a, b, s) => new T3.CylinderGeometry(a, b, 1, s); return {
  box: new T3.BoxGeometry(1, 1, 1), cyl: c(1, 1, 12), taper: c(.72, 1, 10), cone: c(0, 1, 10), hex: c(1, 1, 6), pyr: new T3.CylinderGeometry(.7071 * .84, .7071, 1, 4).rotateY(Math.PI / 4),
  sph: new T3.SphereGeometry(1, 12, 9), rock: new T3.IcosahedronGeometry(1, 0), half: new T3.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2),
  tent: new T3.CylinderGeometry(0, .7071, 1, 4).rotateY(Math.PI / 4), leaf: new T3.SphereGeometry(1, 6, 3), tor: new T3.TorusGeometry(1, .12, 6, 16)
}; })();
for (const k in BG) if (BG[k].index) BG[k] = BG[k].toNonIndexed();
{ BG.rock.computeVertexNormals(); BG.tent.computeVertexNormals(); BG.pyr.computeVertexNormals(); }
const _m = new T3.Matrix4(), _q = new T3.Quaternion(), _e = new T3.Euler(), _n = new T3.Matrix3(), _v = V();
class Kit {
  constructor() { this.p = []; this.n = []; this.c = []; this.m = []; this.kind = undefined; this.base = new T3.Matrix4(); }
  at(x = 0, y = 0, z = 0, ry = 0) { this.base.makeRotationY(ry).setPosition(x, y, z); return this; }
  add(g, col, x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) {
    const s = BG[g], P = s.attributes.position, N = s.attributes.normal, c = C(col).convertSRGBToLinear();
    _m.compose(V(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), V(sx, sy, sz)).premultiply(this.base); _n.getNormalMatrix(_m);
    const j = .94 + rnd(.12), mr = madeOf(col, this.kind);
    for (let i = 0; i < P.count; i++) {
      _v.fromBufferAttribute(P, i).applyMatrix4(_m); this.p.push(_v.x, _v.y, _v.z);
      _v.fromBufferAttribute(N, i).applyMatrix3(_n).normalize(); this.n.push(_v.x, _v.y, _v.z);
      this.c.push(c.r * j, c.g * j, c.b * j); this.m.push(mr[0], mr[1], mr[2]);
    }
    return this;
  }
  geo() { const g = new T3.BufferGeometry(), f = (k, a) => g.setAttribute(k, new T3.Float32BufferAttribute(a, 3)); f('position', this.p); f('normal', this.n); f('color', this.c); g.setAttribute('mr', new T3.Float32BufferAttribute(this.m, 3)); return g; }
  leafTri(t, n, c) { for (const v of t) { this.p.push(v.x, v.y, v.z); this.n.push(n.x, n.y, n.z); this.c.push(...c); this.m.push(.3, 0, .375); } }
  leafQuad(t, n, c) { this.leafTri([t[0], t[1], t[2]], n, c); this.leafTri([t[0], t[2], t[3]], n, c); }
  flat(from) { const a = V(), b = V(), c = V(); for (let i = from; i < this.p.length; i += 9) { a.fromArray(this.p, i); b.fromArray(this.p, i + 3).sub(a); c.fromArray(this.p, i + 6).sub(a); b.cross(c).normalize(); for (let j = 0; j < 9; j += 3) b.toArray(this.n, i + j); } }
  tiles(parent, mat = MAT) {
    if (this.p.length < 90000) return this.mesh(parent, mat); const T = {}, p = this.p; for (let i = 0; i < p.length; i += 9) { const id = Math.floor(p[i] / 100) + ',' + Math.floor(p[i + 2] / 100); (T[id] = T[id] || []).push(i); }
    const g = new T3.Group(); parent.add(g); for (const l of Object.values(T)) { const b = new T3.BufferGeometry(); for (const [n, a] of [['position', this.p], ['normal', this.n], ['color', this.c], ['mr', this.m]]) { const o = new Float32Array(l.length * 9); l.forEach((s, j) => { for (let q = 0; q < 9; q++) o[j * 9 + q] = a[s + q]; }); b.setAttribute(n, new T3.BufferAttribute(o, 3)); } const m = new T3.Mesh(b, mat); m.castShadow = m.receiveShadow = true; g.add(m); }
    if (this.inst) makeInst(this, g, mat); return g;
  }
  mesh(parent, mat = MAT) { const m = new T3.Mesh(this.geo(), mat); m.castShadow = m.receiveShadow = true; if (parent) parent.add(m); if (this.inst) makeInst(this, m, mat); return m; }
}

// ---- sky
const skyU = { top: { value: C(0) }, hor: { value: C(0) }, sunC: { value: C(0) }, dir: { value: V(0, 1, 0) }, cloud: { value: 0 }, star: { value: 0 }, t: { value: 0 }, flash: { value: 0 }, nz: noiseU };
const sky = new T3.Mesh(new T3.SphereGeometry(5000, 32, 20), new T3.ShaderMaterial({ side: T3.BackSide, depthWrite: false, fog: false, uniforms: skyU,
  vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'uniform vec3 top,hor,sunC,dir;uniform float cloud,star,t,flash;varying vec3 d;' + NOISE + `
  void main(){vec3 n=normalize(d);float h=max(n.y,0.);vec3 c=mix(hor,top,pow(h,.55));float s=max(dot(n,normalize(dir)),0.);
  c+=sunC*(pow(s,900.)*3.+pow(s,60.)*.35+pow(s,6.)*.16);
  if(star>0.){vec3 q=n*190.;float k=hh(floor(q));vec2 f=fract(q.xy)-.5;c+=star*step(.9945,k)*smoothstep(.35,.0,length(fract(q)-.5))*(.6+.4*sin(t*2.+k*900.))*smoothstep(0.,.15,n.y);}
  if(cloud>0.&&n.y>.01){vec2 u=n.xz/(n.y+.12);vec3 q=vec3(u*1.3+t*.012,t*.01);float f=vn(q)*.5+vn(q*2.1)*.27+vn(q*4.3)*.15+vn(q*9.)*.08;
   float a=smoothstep(1.-cloud,1.35-cloud,f+.12)*smoothstep(.0,.14,n.y);c=mix(c,mix(hor*1.12,top*.55+hor*.3,f*cloud),a*.88);}
  c+=flash*vec3(.6,.65,.8);gl_FragColor=vec4(max(c,0.),1.);
#include <encodings_fragment>
}` }));
sky.frustumCulled = false; scene.add(sky);
const MOODS = {
  light: { top: '#dfe3e6', hor: '#f3efe6', sun: '#000000', dir: [.42, -.16, -.86], i: 0, amb: 1.05, near: 60, far: 1500, cloud: 0, star: 0 },
  firmament: { top: '#4a90cf', hor: '#dbe6e6', sun: '#000000', dir: [.42, -.16, -.86], i: 0, amb: 1.05, near: 120, far: 3600, cloud: .36, star: 0 },
  sunrise: { top: '#5b7fae', hor: '#f4c79a', sun: '#ffcf98', dir: [.42, .2, -.86], i: 1.1, amb: .6, near: 80, far: 3000, cloud: .3, star: 0 },
  sunset: { top: '#2b3a68', hor: '#c9704e', sun: '#4a2008', dir: [-.7, -.14, -.7], i: .15, amb: .5, near: 80, far: 2800, cloud: .2, star: .4 },
  moonrise: { top: '#0a1433', hor: '#26406b', sun: '#a9c2f2', dir: [-.26, .3, -.9], i: .5, amb: .5, near: 60, far: 1800, cloud: .06, star: 1 },
  void: { top: '#000000', hor: '#000000', sun: '#000000', dir: [.85, .24, .2], i: 0, amb: 0, near: 20, far: 260, cloud: 0, star: 0 },
  day: { top: '#3f86c4', hor: '#d9e2dc', sun: '#fff1d2', dir: [.45, .8, .35], i: 1.25, amb: .62, near: 120, far: 3600, cloud: .34, star: 0 },
  dawn: { top: '#5b7fae', hor: '#f4c79a', sun: '#ffcf98', dir: [.85, .24, .2], i: 1.15, amb: .55, near: 80, far: 3000, cloud: .4, star: 0 },
  dusk: { top: '#3c4d80', hor: '#ef9d6a', sun: '#ffb070', dir: [-.8, .28, .3], i: 1.05, amb: .5, near: 80, far: 2800, cloud: .42, star: .15 },
  night: { top: '#0a1433', hor: '#26406b', sun: '#a9c2f2', dir: [-.4, .7, .4], i: .5, amb: .5, near: 60, far: 1800, cloud: .2, star: 1 },
  storm: { top: '#2c3a44', hor: '#76868a', sun: '#aebcc2', dir: [.3, .8, .4], i: .45, amb: .62, near: 15, far: 420, cloud: .85, star: 0 },
  dark: { top: '#15131f', hor: '#4b3d42', sun: '#8d7f8a', dir: [.1, .9, .3], i: .3, amb: .42, near: 30, far: 1200, cloud: .9, star: .1 },
  haze: { top: '#6b96b4', hor: '#ead7ae', sun: '#ffeabf', dir: [.5, .7, -.3], i: 1.25, amb: .62, near: 60, far: 2200, cloud: .22, star: 0 }
};
const cur = {}, tgt = {}; let moodK = 1;
function setMood(name, secs = 4) {
  const m = { ...MOODS[name] };
  for (const k in m) tgt[k] = typeof m[k] === 'string' ? C(m[k]).convertSRGBToLinear() : Array.isArray(m[k]) ? V(...m[k]).normalize() : m[k];
  if (!secs || !cur.top) for (const k in tgt) cur[k] = tgt[k].clone ? tgt[k].clone() : tgt[k];
  moodK = secs || 1;
}
function stepMood(dt) {
  const k = 1 - Math.exp(-dt * 3 / moodK);
  for (const n in tgt) if (cur[n].lerp) cur[n].lerp(tgt[n], k); else cur[n] = lerp(cur[n], tgt[n], k);
  skyU.top.value.copy(cur.top); skyU.hor.value.copy(cur.hor); skyU.sunC.value.copy(cur.sun); skyU.dir.value.copy(cur.dir);
  skyU.cloud.value = cur.cloud; skyU.star.value = cur.star; skyU.t.value = G.t;
  skyU.flash.value *= Math.exp(-dt * 5);
  scene.fog.color.copy(cur.hor); scene.fog.near = cur.near; scene.fog.far = cur.far;
  sun.color.copy(cur.sun); sun.intensity = cur.i; hemi.color.copy(cur.top).lerp(C('#ffffff'), .6); hemi.groundColor.set('#8a7350'); hemi.intensity = cur.amb * .8 + skyU.flash.value * 1.5;
  sun.target.position.set(cam.position.x, cam.position.y - 1.5, cam.position.z); sun.position.copy(sun.target.position).addScaledVector(cur.dir, 180);
  sky.position.copy(cam.position); WET.value = G.indoors ? 0 : waterU.dull.value * .8; SHORE.value = G.waterY;
}

// ---- water; the same wave sum runs on the CPU so boats sit on it
const waterU = { t: { value: 0 }, amp: { value: .1 }, lvl: { value: 0 }, deep: { value: C('#0e4a5c').convertSRGBToLinear() }, shal: { value: C('#3f98a0').convertSRGBToLinear() }, cen: { value: V() }, hor: skyU.hor, top: skyU.top, sunC: skyU.sunC, dir: skyU.dir, fog: { value: V(0, 1, 0) }, gap: { value: V(0, 0, 0) }, drift: { value: 0 } };
// Six swells of different length and heading, each with a sharp crest and a wide trough. The same sum runs here
// (so boats ride the waves you see) and in the shader. Rows: heading, wavelength in metres, height share.
const SWELL = [[.15, 62, .95], [.8, 37, .55], [-.5, 23, .36], [1.35, 13.5, .19], [.4, 8.1, .11], [-1.05, 5.3, .065]].map(([d, L, a]) => { const k = 6.2832 / L; return [Math.cos(d) * k, Math.sin(d) * k, Math.sqrt(9.8 * k) * .92, a]; });
const waveAt = (x, z, t = G.t, a = waterU.amp.value) => { x += waterU.drift.value; let h = 0; for (const [kx, kz, w, s] of SWELL) h += s * (Math.exp(Math.sin(x * kx + z * kz - t * w) - 1) - .466) * 1.85; return a * h; };
const WAVE = `uniform float t,amp,lvl,drift;uniform sampler2D bed;uniform float bedo;
float bedY(vec2 p){vec2 q=abs(p);if(max(q.x,q.y)>398.)return -60.;return texture2D(bed,(p/800.+.5)*(256./257.)+.5/257.).r+bedo;}
vec3 wv(vec2 p){p.x+=drift;vec3 r=vec3(0.);float s,e;${SWELL.map(([a, b, w, s]) => `s=p.x*${a.toFixed(5)}+p.y*${b.toFixed(5)}-t*${w.toFixed(4)};e=exp(sin(s)-1.);r+=${(s * 1.85).toFixed(4)}*vec3(e-.466,e*cos(s)*vec2(${a.toFixed(5)},${b.toFixed(5)}));`).join('')}return r*amp;}
`;
// a tiling patch of small wind ripples: slope in red and green, height in blue
const rippleTex = (() => {
  const n = 256, h = new Float32Array(n * n), w = [], R = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })(), T = 6.28318; for (let i = 0; i < 46; i++) { const f = 2 + Math.floor(R() * R() * 26), a = (R() - .5) * 2.6 + .3, x = Math.round(Math.cos(a) * f), y = Math.round(Math.sin(a) * f), m = Math.hypot(x, y) || 1; w.push([x, y, R() * T, 1 / Math.pow(m, 1.15)]); }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let s = 0; for (const [x, y, p, a] of w) s += a * (Math.exp(Math.sin((i * x + j * y) / n * T + p) - 1) - .466); h[j * n + i] = s; }
  let lo = 1e9, hi = -1e9; for (const v of h) { lo = Math.min(lo, v); hi = Math.max(hi, v); } const d = new Uint8Array(n * n * 4), q = (i, j) => h[((j + n) % n) * n + (i + n) % n], c = v => clamp(Math.round(127.5 + v * 620), 0, 255);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = (j * n + i) * 4; d[o] = c((q(i + 1, j) - q(i - 1, j)) / 2); d[o + 1] = c((q(i, j + 1) - q(i, j - 1)) / 2); d[o + 2] = (q(i, j) - lo) / (hi - lo) * 255; d[o + 3] = 255; }
  const x = new T3.DataTexture(d, n, n, T3.RGBAFormat); x.wrapS = x.wrapT = T3.RepeatWrapping; x.magFilter = T3.LinearFilter; x.minFilter = T3.LinearMipmapLinearFilter; x.generateMipmaps = true; x.anisotropy = 8; x.needsUpdate = true; return x;
})();
const bedTex = (() => { const x = new T3.DataTexture(new Uint16Array(257 * 257 * 4), 257, 257, T3.RGBAFormat, T3.HalfFloatType); x.magFilter = x.minFilter = T3.LinearFilter; return x; })();
function setBed(H) { waterU.bedo.value = 0; waterU.froth.value = 1; const d = bedTex.image.data; for (let i = 0; i < H.length; i++) d[i * 4] = T3.DataUtils.toHalfFloat(clamp(H[i], -2000, 2000)); bedTex.needsUpdate = true; }
Object.assign(waterU, { bed: { value: bedTex }, bedo: { value: 0 }, froth: { value: 1 }, dull: { value: 0 }, rip: { value: rippleTex } });
const water = (() => {
  const g = new T3.PlaneGeometry(2, 2, 210, 210).rotateX(-Math.PI / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const f = u => u * 130 + Math.sign(u) * Math.pow(Math.abs(u), 6) * 5200; p.setX(i, f(p.getX(i))); p.setZ(i, f(p.getZ(i))); }
  const m = new T3.Mesh(g, new T3.ShaderMaterial({ uniforms: waterU, transparent: true,
    vertexShader: WAVE + `uniform vec3 cen;varying vec3 w;varying float at;void main(){vec2 q=position.xz+cen.xz;float r=length(position.xz);at=mix(.22,1.,smoothstep(.1,3.5,lvl-bedY(q)));w=vec3(q.x,lvl+wv(q).x*at*smoothstep(1100.,220.,r),q.y);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: WAVE + `uniform sampler2D rip;uniform float dull,froth;uniform vec3 deep,shal,hor,top,sunC,dir,fog,gap;varying vec3 w;varying float at;
    void main(){if(gap.x>0.&&w.x>gap.y&&w.x<gap.z&&abs(w.z)<gap.x)discard;
    vec3 v=cameraPosition-w;float D=length(v);v/=D;vec2 p=w.xz;vec2 pd=p+vec2(drift,0.);vec3 W=wv(p)*at;float far1=smoothstep(1100.,220.,length(p-cameraPosition.xz)),st=smoothstep(.12,.75,amp);
    float d=w.y-bedY(p);vec2 wd=vec2(.93,.37);
    vec4 r1=texture2D(rip,pd*.021+wd*t*.012),r2=texture2D(rip,pd*.083-vec2(.31,-.95)*t*.021),r3=texture2D(rip,vec2(pd.y,-pd.x)*.29+wd.yx*t*.05),r4=texture2D(rip,pd*.0043+wd*t*.003),r5=texture2D(rip,pd*.93+vec2(.6,.8)*t*.11);
    vec2 s1=r1.rg-.5,s2=r2.rg-.5,s3=vec2(-r3.g+.5,r3.r-.5);
    float gust=.55+.9*r4.b,rk=(.13+.32*st)*gust*mix(.45,1.,smoothstep(0.,2.5,d));
    vec2 sl=W.yz*far1*1.05+(s1*1.3+s2*1.7+(s3*1.5+(r5.rg-.5)*1.1*smoothstep(22.,3.,D))*smoothstep(110.,10.,D))*rk;
    vec3 n=normalize(vec3(-sl.x,1.,-sl.y));float nv=max(dot(n,v),0.);if(dot(n,v)<.02)n=normalize(n+v*(.04-dot(n,v)));
    float fr=.02+.98*pow(1.-nv,5.);fr=mix(fr,fr*.62,smoothstep(60.,700.,D));
    vec3 rf=reflect(-v,n);rf.y=abs(rf.y);vec3 sky=mix(hor,top,pow(clamp(rf.y,0.,1.),.55));
    vec3 L=normalize(dir);float lum=dot(hor,vec3(.33))+.1,crest=W.x/(amp*1.5+.02);
    float ab=1.-exp(-max(d,0.)*.42);vec3 body=mix(shal*1.15,deep,ab)*(.34+lum*.95);
    float thr=pow(max(dot(-v,normalize(vec3(L.x,0.,L.z)+1e-4)),0.),3.);
    body+=shal*(.2+.75*thr)*lum*smoothstep(.05,1.1,crest)*(.3+.7*st)*(1.-nv*.6);
    vec3 c=mix(body,sky,clamp(fr,0.,.92));
    vec3 hv=normalize(L+v);float nh=max(dot(n,hv),0.),up=step(0.,L.y);c+=up*(1.-.93*dull)*sunC*(pow(nh,420.)*3.2+pow(nh,70.)*.22);
    float nr=smoothstep(110.,12.,D),pat=r2.b*.45+r1.b*.25+mix(.24,r3.b*.42+(r5.b-.4)*.25,nr);pat+=(pat-.5)*.7*nr;
    float cap=smoothstep(.42,1.05,crest+(r1.b-.5)*.7)*st,trail=smoothstep(.62,.8,texture2D(rip,vec2(dot(pd,wd)*.008,dot(pd,vec2(-wd.y,wd.x))*.05)).b)*st*.42;
    float sw=.5+.5*sin(d*(2.6+amp*2.)+t*1.15+r1.b*5.),shore=smoothstep(1.7+amp,.0,d)*(.38+.55*sw)+smoothstep(.28,.02,d)*.5;shore*=clamp(.22+amp*3.,0.,1.);
    float cv=clamp(max(max(cap*.86,trail),shore),0.,1.),foam=smoothstep(1.0-cv,1.2-cv*.7,pat+.12)*smoothstep(1100.,240.,D)*froth;
    vec3 fc=vec3(.86,.9,.92)*(lum*.95+.06)*(.62+.2*dot(n,L)+.38*pat)+sunC*.12*up;c=mix(c,fc,foam*.93);
    float al=mix(.18,.975,1.-exp(-max(d,0.)*1.5));al=max(max(al,fr),foam*.95);al*=smoothstep(-.04,.06,d);
    float fg=smoothstep(fog.x,fog.y,D);c=mix(c,hor,fg);gl_FragColor=vec4(max(c,0.),mix(al,1.,fg));
#include <encodings_fragment>
}` }));
  m.frustumCulled = false; m.visible = false; scene.add(m); return m;
})();
G.waterY = -999;
function setWater(y, amp = .05) { G.waterY = y; water.visible = y > -900; waterU.lvl.value = y; waterU.amp.value = amp; }

// ---- terrain from real elevation
let DATA = {}, near, far, terr;
const b64 = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new Int16Array(u.buffer); };
function bil(a, n, u, v) { u = clamp(u, 0, n - 1.001); v = clamp(v, 0, n - 1.001); const i = u | 0, j = v | 0, f = u - i, g = v - j, k = j * n + i; return (a[k] * (1 - f) + a[k + 1] * f) * (1 - g) + (a[k + n] * (1 - f) + a[k + n + 1] * f) * g; }
const FN = 257;
function buildTerrain(L) {
  const D = DATA[L.map], s = D.s; if (L.prep) L.prep(); near = D.nearA || (D.nearA = b64(D.near)); far = D.farA || (D.farA = b64(D.far));
  G.D = D; G.real = (x, z) => bil(near, 129, (x + HALF) / W * 128, (z + HALF) / W * 128) / 4;
  const [cx, cz] = L.start, base = G.base = L.base !== undefined ? L.base : G.real(cx, cz), ex = L.relief || 1;
  const raw = (x, z) => (G.real(x, z) - base) / s * ex, farH0 = (x, z) => (bil(far, 65, (x / W / 8 + .5) * 64, (z / W / 8 + .5) * 64) / 4 - base) / s * ex, farH = L.farH ? L.farH : L.minFar ? (x, z) => Math.max(0, farH0(x, z)) : L.waterM !== undefined ? (x, z) => { const h = farH0(x, z); return h < L.water[0] + .12 ? L.water[0] - 5 : h; } : farH0;
  const pads = (L.pads || []).map(p => [p[0], p[1], p[2], undefined, p[3] !== undefined ? p[3] : L.waterM !== undefined ? Math.max(raw(p[0], p[1]), L.water[0] + 1.3) : raw(p[0], p[1])]);
  const H = new Float32Array(FN * FN), st = W / (FN - 1), q = (x, z) => Math.sin(x * .13 + 1) * Math.cos(z * .11) * .25 + Math.sin(x * .05 - z * .07) * .4;
  for (let j = 0; j < FN; j++) for (let i = 0; i < FN; i++) {
    const x = -HALF + i * st, z = -HALF + j * st; let h = raw(x, z) + q(x, z) * (L.rough === undefined ? 1 : L.rough);
    if (L.waterM !== undefined && G.real(x, z) > L.waterM + .4) h = Math.max(h, L.water[0] + .5); if (L.waterM !== undefined) h = lerp(Math.min(h, L.water[0] - 5), h, ss(.05, .5, G.real(x, z) - L.waterM)); if (L.shape && !L.late) h = L.shape(x, z, h);
    for (const p of pads) h = lerp(p[4] === undefined ? p[3] : p[4], h, ss(p[2] * .8, p[2] * 1.5, Math.hypot(x - p[0], z - p[1])));
    if (L.shape && L.late) h = L.shape(x, z, h);
    for (const r of L.rivers || []) { let d = 1e9; for (let k = 1; k < r.pts.length; k++) d = Math.min(d, segD(x, z, r.pts[k - 1], r.pts[k])); const y = L.water[0]; h = lerp(y - 3, Math.max(h, y + 1), ss(r.w * .45, r.w * .62, d)); }
    const e = ss(HALF - 45, HALF, Math.max(Math.abs(x), Math.abs(z))); if (e) h = lerp(h, farH(x, z), e);
    H[j * FN + i] = h;
  }
  setBed(H);
  G.H = (x, z) => bil(H, FN, (x + HALF) / st, (z + HALF) / st);
  const pal = (L.ground || ['#a8895a', '#c9ad78', '#8f7a5e']).map(c => C(c).convertSRGBToLinear());
  const mk = (n, size, hf, skip) => {
    const g = new T3.PlaneGeometry(size, size, n, n).rotateX(-Math.PI / 2), p = g.attributes.position, col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) p.setY(i, hf(p.getX(i), p.getZ(i)));
    g.computeVertexNormals(); const N = g.attributes.normal, c = C(0);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), f = .5 + .5 * Math.sin(x * .021 + Math.sin(z * .017) * 2) * Math.cos(z * .013); c.copy(pal[0]).lerp(pal[1], f).lerp(pal[2], ss(.93, .72, N.getY(i))); if (G.waterY > -900 && p.getY(i) < G.waterY + 1.2) c.multiplyScalar(.62); c.toArray(col, i * 3); }
    g.setAttribute('color', new T3.BufferAttribute(col, 3));
    if (skip) { const id = g.index.array, o = []; for (let k = 0; k < id.length; k += 3) { const X = (p.getX(id[k]) + p.getX(id[k + 1]) + p.getX(id[k + 2])) / 3, Z = (p.getZ(id[k]) + p.getZ(id[k + 1]) + p.getZ(id[k + 2])) / 3; if (Math.max(Math.abs(X), Math.abs(Z)) > HALF) o.push(id[k], id[k + 1], id[k + 2]); } g.setIndex(o); }
    const m = new T3.Mesh(g, GROUND); m.receiveShadow = true; return m;
  };
  terr = new T3.Group(); terr.add(mk(FN - 1, W, G.H), mk(64, W * 8, farH, true)); root.add(terr); G.terr = terr;
  litter(L, pal);
}
function litter(L, pal) {
  // the old hand-scattered grass drew these random numbers; keep drawing them so every town stays where it was
  for (let i = 0; i < 4900; i++) { const a = rnd(6.3), r = Math.pow(rnd(), .8) * 95, x = clamp(L.start[0] + Math.cos(a) * r, -385, 385), z = clamp(L.start[1] + Math.sin(a) * r, -385, 385), y = G.H(x, z); if (y < G.waterY + .3 || L.bare && Math.hypot(x - L.st[0], z - L.st[1]) < L.bare) continue; rnd(); rnd(); rnd(); }
  fields(L, pal);
}
const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
const inPoly = (x, z, p) => { let r = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) r = !r; return r; };
// real latitude/longitude <-> game position
const LL = (la, lo) => { const D = G.D || DATA[G.L.map]; return [(lo - D.lon) * 111320 * Math.cos(D.lat * Math.PI / 180) / D.s, -(la - D.lat) * 110900 / D.s]; };
const toLL = (x, z) => { const D = G.D; return [D.lat - z * D.s / 110900, D.lon + x * D.s / (111320 * Math.cos(D.lat * Math.PI / 180))]; };

// ---- collision
const solid = (x, z, w, d, ry = 0, top = 1e9) => { const s = { x, z, w: w / 2, d: d / 2, c: Math.cos(ry), s: Math.sin(ry), top }; G.solids.push(s); return s; };
const floor = (x, z, w, d, y, ry = 0) => { const f = { x, z, w: w / 2, d: d / 2, c: Math.cos(ry), s: Math.sin(ry), y }; G.floors.push(f); return f; };
const local = (s, x, z) => { const dx = x - s.x, dz = z - s.z; return [dx * s.c - dz * s.s, dx * s.s + dz * s.c]; };
function groundY(x, z, y = 1e9) { let h = G.H(x, z); for (const f of G.floors) { const [a, b] = local(f, x, z); if (Math.abs(a) < f.w && Math.abs(b) < f.d) { const v = typeof f.y === 'function' ? f.y(a, b) : f.y; if (v <= y + .9 && v > h) h = v; } } return h; }
function collide(p, r = .4) { for (const s of G.solids) { if (p.y > s.top - .3) continue; let [a, b] = local(s, p.x, p.z); const ox = s.w + r - Math.abs(a), oz = s.d + r - Math.abs(b); if (ox > 0 && oz > 0) { if (ox < oz) a += Math.sign(a || 1) * ox; else b += Math.sign(b || 1) * oz; p.x = s.x + a * s.c + b * s.s; p.z = s.z - a * s.s + b * s.c; } } }

// ---- effects
const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(.35, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new T3.CanvasTexture(c); })();
function puffs({ n = 40, col = '#ffb347', col2 = col, size = 1, area = [1, 1], rise = 3, life = 1.2, add = true, op = .8, spread = 0 }, x, y, z) {
  const g = new T3.BufferGeometry(), pos = new Float32Array(n * 3), cl = new Float32Array(n * 3), sd = [...Array(n)].map(() => [rnd(-1, 1), rnd(), rnd(-1, 1), rnd(.7, 1.3)]), a = C(col), b = C(col2), c = C(0);
  g.setAttribute('position', new T3.BufferAttribute(pos, 3)); g.setAttribute('color', new T3.BufferAttribute(cl, 3));
  const m = new T3.Points(g, new T3.PointsMaterial({ size, map: glowTex, transparent: true, depthWrite: false, vertexColors: true, opacity: op, blending: add ? T3.AdditiveBlending : T3.NormalBlending }));
  m.position.set(x, y, z); m.frustumCulled = false; root.add(m);
  G.upd.push(() => { if (!m.visible) return; for (let i = 0; i < n; i++) { const s = sd[i], k = (G.t / life * s[3] + s[1]) % 1, w = 1 - k * (add ? .8 : -spread); pos[i * 3] = s[0] * area[0] * w + Math.sin(G.t * 3 + i) * .06 * size; pos[i * 3 + 1] = k * rise * s[3]; pos[i * 3 + 2] = s[2] * area[1] * w; c.copy(a).lerp(b, k); if (add) c.multiplyScalar(1 - k); c.toArray(cl, i * 3); } g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true; });
  return m;
}
function fire(x, y, z, s = 1, light = true) {
  const f = puffs({ n: 46, col: '#ffc46a', col2: '#e2340a', size: 1.1 * s, area: [.45 * s, .45 * s], rise: 2.2 * s, life: .9 }, x, y, z);
  if (light) { const l = new T3.PointLight('#ff9a4a', 1.4, 22 * s, 1.6); l.position.set(0, 1.2 * s, 0); f.add(l); G.upd.push(() => l.intensity = 1.3 + .3 * Math.sin(G.t * 13) + .2 * Math.sin(G.t * 23)); }
  return f;
}
const smoke = (x, y, z, s = 1, col = '#57504c') => puffs({ n: 50, col, col2: '#a39a92', size: 5 * s, area: [1.2 * s, 1.2 * s], rise: 22 * s, life: 7, add: false, op: .3, spread: 2.2 }, x, y, z);
function glow(col, size, x, y, z, op = 1) { const m = new T3.Sprite(new T3.SpriteMaterial({ map: glowTex, color: col, transparent: true, opacity: op, depthWrite: false, blending: T3.AdditiveBlending, fog: false })); m.scale.set(size, size, 1); m.position.set(x, y, z); root.add(m); return m; }
const rain = (() => { const n = 1400, p = new Float32Array(n * 6), g = new T3.BufferGeometry(); for (let i = 0; i < n; i++) { const x = Math.random() * 50 - 25, y = Math.random() * 30, z = Math.random() * 50 - 25; p.set([x, y, z, x + .06, y + .8, z], i * 6); } g.setAttribute('position', new T3.BufferAttribute(p, 3)); const m = new T3.LineSegments(g, new T3.LineBasicMaterial({ color: '#c4d6da', transparent: true, opacity: .42, fog: false })); m.frustumCulled = false; m.visible = false; scene.add(m); return m; })();
G.rain = 0;
function stepRain(dt) { rain.visible = G.rain > .02 && !G.indoors; if (!rain.visible) return; rain.material.opacity = .42 * G.rain; const p = rain.geometry.attributes.position, a = p.array; for (let i = 0; i < a.length; i += 6) { a[i + 1] -= 32 * dt; if (a[i + 1] < 0) a[i + 1] += 30; a[i + 4] = a[i + 1] + .8; } p.needsUpdate = true; rain.position.set(cam.position.x, cam.position.y - 12, cam.position.z); }

// ---- sound, all synthesised
let AC, noiseG, noiseF, master, muted = false;
function audioOn() {
  if (AC) { AC.resume(); return; } try {
    AC = new (window.AudioContext || webkitAudioContext)(); master = AC.createGain(); master.gain.value = muted ? 0 : .7; master.connect(AC.destination);
    const b = AC.createBuffer(1, AC.sampleRate * 3, AC.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = l * .96 + (Math.random() * 2 - 1) * .2; d[i] = l; }
    const s = AC.createBufferSource(); s.buffer = b; s.loop = true; G.nbuf = b; noiseF = AC.createBiquadFilter(); noiseF.type = 'lowpass'; noiseF.frequency.value = 500; noiseG = AC.createGain(); noiseG.gain.value = .05; s.connect(noiseF).connect(noiseG).connect(master); s.start();
  } catch (e) { AC = null; }
}
const amb = (v, f) => { if (AC) { noiseG.gain.setTargetAtTime(v, AC.currentTime, .8); noiseF.frequency.setTargetAtTime(f, AC.currentTime, .8); } };
function tone(f, d = .5, v = .1, type = 'sine', when = 0, f2) { if (!AC) return; const t = AC.currentTime + when, o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .03); g.gain.exponentialRampToValueAtTime(.0005, t + d); o.connect(g).connect(master); o.start(t); o.stop(t + d + .05); }
function boom(v = .9, d = 2.5, f = 240) { if (!AC) return; const s = AC.createBufferSource(), g = AC.createGain(), q = AC.createBiquadFilter(), t = AC.currentTime; s.buffer = G.nbuf; q.type = 'lowpass'; q.frequency.setValueAtTime(f * 3, t); q.frequency.exponentialRampToValueAtTime(f * .3, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(q).connect(g).connect(master); s.start(t, Math.random()); s.stop(t + d); }
const chord = () => [220, 277.2, 329.6, 440, 554.4].forEach((f, i) => tone(f, 2.6, .05, 'triangle', i * .12));
const horn = (w = 0) => { for (const f of [146, 147.5, 220]) tone(f, 2.2, .07, 'sawtooth', w, f * 1.03); };
function lightning() { if (!calm) skyU.flash.value = 1; setTimeout(() => boom(), 500 + Math.random() * 900); }
let root = new T3.Group(); scene.add(root);
