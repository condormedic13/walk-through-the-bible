// Animation: every person has joints (shoulders, elbows, hips, waist, neck) bent in the vertex shader,
// so one person or a crowd of hundreds can each be doing something different.
const RIG = `attribute float limb;attribute vec4 aA,aB,aC,aD;
vec3 rgx(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(p.x,c*p.y-s*p.z,s*p.y+c*p.z);}
vec3 rgy(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(c*p.x+s*p.z,p.y,c*p.z-s*p.x);}
vec3 rgz(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(c*p.x-s*p.y,s*p.x+c*p.y,p.z);}
void rig(inout vec3 p,inout vec3 n){
 float D=max(aD.y,0.);int L=int(limb+.5);
 if(L==1){float w=1.-clamp(p.y/.97,0.,1.),g=mix(aC.x,aC.y,smoothstep(-.2,.2,p.x));p.z+=sin(g)*w*.8;p.y+=(1.-cos(g))*w*.5;p.y*=1.-D/1.06;p.xz*=1.+D*.7*(.4+w);p.z+=aD.z*D*(.15+w*.5);}
 else if(L==7||L==8){vec3 h=vec3(L==7?-.11:.11,.92,0.);float g=L==7?aC.x:aC.y;p=h+rgx(p-h,-g);n=rgx(n,-g);p.y*=1.-D*1.15;p.z+=aD.z*D*.8;}
 else{
  if(L==2){vec3 h=vec3(0.,1.5,0.);p=h+rgy(rgx(p-h,aC.z),aC.w);n=rgy(rgx(n,aC.z),aC.w);}
  else if(L>=3&&L<=6||L==9){bool l=L<5;float d=l?-1.:1.,r=l?aA.x:aA.w,s=l?aA.y:aB.x,e=l?aA.z:aB.y;vec3 S=vec3(d*.29,1.36,0.),E=vec3(d*.29,1.08,0.),v=vec3(0.);
   if(L==9){v=rgx(p-vec3(.29,.8,0.),aD.x);n=rgx(n,aD.x);p=vec3(.29,.8,0.);}
   if(L==4||L==6||L==9){p=E+rgx(p-E,-e);if(L!=9)n=rgx(n,-e);}
   p=S+rgx(rgz(p-S,d*s),-r);if(L!=9)n=rgx(rgz(n,d*s),-r);p+=v;}
  vec3 H=vec3(0.,.92,0.);p=H+rgy(rgx(p-H,aB.z),aB.w);n=rgy(rgx(n,aB.z),aB.w);p.y-=D;}
 p.y+=max(-aD.y,0.);
 if(aD.w!=0.){p=rgx(p,-aD.w*1.5708);n=rgx(n,-aD.w*1.5708);p.y+=abs(aD.w)*.2;}
}
`, BRIG = `attribute float limb;attribute vec3 pv;uniform float uT,uW;
void rig(inout vec3 p,inout vec3 n){float k=modelMatrix[3].x*1.7+modelMatrix[3].z*2.3,a=0.,b=0.;vec3 h=vec3(0.,pv.x,pv.y);
 if(limb>.5&&limb<4.5)a=uW*.5*sin(uT*7.+k+(limb<1.5||limb>3.5?0.:3.14));
 else if(limb>4.5&&limb<5.5){a=mix(pv.z*smoothstep(-.1,.5,sin(uT*.35+k))+.05*sin(uT*1.7+k),.06*sin(uT*7.+k),uW);}
 else if(limb>5.5)b=.4*sin(uT*2.3+k);
 float c=cos(a),s=sin(a);vec3 q=p-h;q=vec3(q.x,c*q.y-s*q.z,s*q.y+c*q.z);n=vec3(n.x,c*n.y-s*n.z,s*n.y+c*n.z);c=cos(b);s=sin(b);if(limb>5.5)q=vec3(c*q.x-s*q.y,s*q.x+c*q.y,q.z);p=h+q;}
`;
function rigged(m, src, key, uni) {
  const old = m.onBeforeCompile; m.onBeforeCompile = s => {
    if (old) old(s); if (uni) Object.assign(s.uniforms, uni);
    s.vertexShader = src + s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normal;{vec3 rp=position;rig(rp,objectNormal);}').replace('#include <begin_vertex>', 'vec3 transformed=position;{vec3 rn=vec3(0.,1.,0.);rig(transformed,rn);}');
  }; m.customProgramCacheKey = () => key; return m;
}
const depthM = () => new T3.MeshDepthMaterial({ depthPacking: T3.RGBADepthPacking }), GRAIN = 'diffuseColor.rgb*=.8+.24*vn(vP*1.7)+.2*vn(vP*9.);', lam = () => grainy(new T3.MeshLambertMaterial({ vertexColors: true }), GRAIN);
const PMAT = rigged(lam(), RIG, 'person'), PDEP = rigged(depthM(), RIG, 'personD'), GLOWMAT = () => rigged(new T3.MeshBasicMaterial({ vertexColors: true, color: '#fffbe8', fog: false }), RIG, 'personB');
const uT = waterU.t, BM = [0, 1].map(w => rigged(lam(), BRIG, 'beast', { uT, uW: { value: w } })), BD = [0, 1].map(w => rigged(depthM(), BRIG, 'beastD', { uT, uW: { value: w } }));
const KEEPM = [MAT, GROUND, PMAT, PDEP, ...BM, ...BD];

// ---- poses. a: [L raise, L spread, L elbow, R raise, R spread, R elbow, lean, twist, L leg, R leg, nod, turn, tool angle, drop, sit(1)/kneel(-1), lie]
const sin = Math.sin, wave1 = (t, f) => .5 + .5 * sin(t * f), swing = (t, f) => { const u = (t * f / 6.283) % 1; return u < .62 ? ss(0, .62, u) : 1 - ss(.62, .82, u); }; // slow lift, quick strike
const S6 = (a, b, c, d, e, f, g) => { a[0] = b; a[1] = c; a[2] = d; a[3] = e; a[4] = f; a[5] = g; }, both = (a, r, s, e) => S6(a, r, s, e, r, s, e);
// name: [tool (0 = empty hands, 1 = keep what is held), pose(a, t, holding)]
const ACT = {
  stand: [1, (a, t, h) => { S6(a, .05 + .03 * sin(t), .12, .2, .05, .12, .2); a[6] = .015 * sin(t * 1.1); a[7] = .06 * sin(t * .37); a[8] = .04; a[9] = -.04; a[10] = .05 * sin(t * .5); a[11] = .35 * sin(t * .31) * wave1(t, .17); if (h) S6(a, .05, .12, .2, .55, .16, 1.05); }],
  talk: [1, (a, t, h) => { const g = wave1(t, 2.1), k = wave1(t, 1.3); S6(a, .35 + .5 * g, .15 + .25 * k, 1.2 - .4 * g, .4 + .55 * k, .15 + .2 * g, 1.2 - .5 * k); a[7] = .12 * sin(t * .9); a[10] = .08 * sin(t * 3.1); if (h) { a[3] = .55; a[4] = .16; a[5] = 1.05; } }],
  teach: [1, (a, t, h) => { ACT.talk[1](a, t * .7, h); a[0] = 1 + .35 * sin(t * .8); a[1] = .5 + .2 * sin(t * .6); a[2] = .5; a[11] = .5 * sin(t * .4); }],
  argue: [1, (a, t, h) => { const g = wave1(t, 5); S6(a, .9 + .5 * g, .2, .9 - .5 * g, .6 + .5 * wave1(t, 4), .3, 1.1); a[6] = .14 + .06 * g; a[10] = .1 * sin(t * 6); a[7] = .2 * sin(t * 1.7); }],
  listen: [1, (a, t, h) => { ACT.stand[1](a, t, h); a[10] = .1 + .07 * sin(t * 1.9) * wave1(t, .4); a[11] = 0; a[7] = 0; }],
  think: [0, (a, t) => { S6(a, .5, -.25, 1.5, .75, -.12, 2.15); a[10] = .15 + .05 * sin(t * .8); a[11] = .15 * sin(t * .5); }],
  up: [0, (a, t) => { S6(a, .1, .15, .2, 1.5, .1, 1.45); a[6] = -.1; a[10] = -.5 + .04 * sin(t); a[11] = .15 * sin(t * .5); }],
  awe: [0, (a, t) => { both(a, 1.1 + .1 * sin(t * 1.4), .45, .9); a[6] = -.14; a[10] = -.45; }],
  point: [1, (a, t) => { S6(a, .1, .15, .3, 1.5 + .06 * sin(t * 2.4), .1, .05); a[7] = .1; a[11] = .05; a[6] = .05; }],
  wave: [0, (a, t) => { S6(a, .1, .15, .2, 2.6, .3 + .22 * sin(t * 6), .3); a[7] = .05 * sin(t * 3); }],
  beckon: [0, (a, t) => { S6(a, .1, .12, .2, 1.1, .1, .5 + .9 * wave1(t, 4)); a[6] = .08; }],
  dig: ['pick', (a, t) => { const u = swing(t, 3.4); both(a, .55 + 1.9 * u, -.12, .35 + .5 * u); a[6] = .6 - .62 * u; a[12] = 1.75 - 2.2 * u; a[8] = .3; a[9] = -.25; }],
  hammer: ['hammer', (a, t) => { const u = swing(t, 5); S6(a, .8, -.05, .7, .7 + 1.3 * u, 0, .5 + .6 * u); a[6] = .35 - .1 * u; a[10] = .3; a[12] = 1.4 - 1.5 * u; }],
  build: ['stone', (a, t) => { const u = wave1(t, 1.6); both(a, .45 + .9 * u, -.12, .45 + .2 * u); a[6] = .95 - .9 * u; a[7] = .5 * sin(t * .8); a[10] = .2; a[13] = .12 * (1 - u); a[14] = 1; }],
  carry: ['sack', (a, t) => { both(a, .75, -.1, 1.15); a[6] = -.05 + .02 * sin(t * 2); a[7] = .06 * sin(t * .8); }],
  give: ['bowl', (a, t) => { both(a, 1.05 + .22 * sin(t * 1.1), -.15, .45); a[6] = .14 + .08 * sin(t * 1.1); a[10] = .1; }],
  eat: ['bread', (a, t) => { const u = ss(.3, .8, wave1(t, 1.9)); S6(a, .55, -.1, 1.2, .55 + .5 * u, -.1, 1.1 + 1.1 * u); a[10] = .1 + .1 * u; }],
  drink: ['cup', (a, t) => { const u = ss(.35, .75, wave1(t, 1.1)); S6(a, .2, .1, .6, .6 + .6 * u, -.08, 1.2 + .85 * u); a[10] = .05 - .25 * u; a[12] = -.7 * u; }],
  pour: ['jar', (a, t) => { const u = wave1(t, 1.2); both(a, 1 + .2 * u, -.13, .7); a[6] = .2; a[12] = .2 + 1.3 * u; a[10] = .25; }],
  draw: ['bucket', (a, t) => { const u = sin(t * 2.2); S6(a, 1 + .5 * u, -.05, .8 - .4 * u, 1 - .5 * u, -.05, .8 + .4 * u); a[6] = .3 + .1 * u; a[10] = .3; }],
  sow: ['basket', (a, t) => { const u = wave1(t, 2.3); S6(a, 1, .3 + 1.1 * u, .9 - .7 * u, .5, -.1, 1.45); a[7] = .5 * (.5 - u); a[8] = .2 * sin(t * 1.15); a[9] = -a[8]; }],
  reap: ['sickle', (a, t) => { const u = wave1(t, 2.8); S6(a, .7, 0, .3, .8, .7 - .9 * u, .3); a[6] = .8; a[7] = .55 * (u - .5); a[12] = 1.4; a[8] = .2; a[9] = -.2; }],
  gather: ['basket', (a, t) => { const u = wave1(t, 1.7); S6(a, 1.1 - .2 * u, .05, .1 + 1.2 * u, .5, -.1, 1.35); a[6] = 1.05 - .75 * u; a[10] = .2; a[7] = .3 * sin(t * .6); a[8] = .15; a[9] = -.15; }],
  stir: ['ladle', (a, t) => { S6(a, .5, .1, .9, .85 + .13 * sin(t * 3), .05 + .14 * sin(t * 3 + 1.57), .6); a[6] = .32; a[10] = .3; a[12] = 2.8; }],
  weep: [0, (a, t) => { both(a, 1.0, -.26, 2.05); a[6] = .28 + .025 * sin(t * 7) * wave1(t, 1.1); a[10] = .5 + .05 * sin(t * 7); }],
  sad: [1, (a, t, h) => { ACT.stand[1](a, t, h); a[6] = .13; a[10] = .5 + .03 * sin(t); a[11] = 0; }],
  pray: [0, (a, t) => { both(a, .85, -.24, 1.55); a[10] = .4 + .03 * sin(t * .9); a[6] = .08; }],
  lift: [1, (a, t, h) => { both(a, 2.45 + .1 * sin(t * 1.1), .35, .25); a[10] = -.35; a[6] = -.06; if (h) a[3] = 2.7; }],
  bless: [0, (a, t) => { both(a, 1 + .08 * sin(t * .9), .5, .35); a[10] = .08; }],
  bow: [0, (a, t) => { const u = ss(.15, .75, wave1(t, .8)); both(a, 1.2 + 1.3 * u, .1, .3); a[13] = .45; a[14] = -1; a[6] = .35 + 1 * u; a[10] = .2; }],
  nodbow: [0, (a, t) => { const u = ss(.4, .9, wave1(t, .9)); both(a, .7, -.2, 1.2); a[6] = .1 + .7 * u; a[10] = .3 * u; }],
  kneel: [0, (a, t) => { both(a, .3, .1, .6); a[13] = .45; a[14] = -1; a[6] = .06 + .02 * sin(t); a[10] = .1; }],
  sit: [0, (a, t) => { both(a, .5, .02, .75); a[13] = .62; a[14] = 1; a[6] = .05 + .02 * sin(t * .9); a[11] = .2 * sin(t * .3); }],
  dance: [0, (a, t) => { const u = sin(t * 4.4); S6(a, 2.2 + .5 * u, .5, .5, 2.2 - .5 * u, .5, .5); a[7] = .5 * sin(t * 2.2); a[8] = .4 * Math.max(0, u); a[9] = .4 * Math.max(0, -u); a[13] = -.16 * Math.abs(u); a[10] = -.12; a[11] = .3 * u; }],
  cheer: [0, (a, t) => { const u = Math.abs(sin(t * 4)); S6(a, 2.5 + .35 * u, .3, .4 - .3 * u, 2.5 + .35 * wave1(t, 7), .3, .4); a[13] = -.14 * u; a[10] = -.15; }],
  clap: [0, (a, t) => { const u = Math.abs(sin(t * 5)); both(a, .95, -.27 + .3 * u, 1); a[10] = -.05; a[7] = .06 * sin(t * 2.5); }],
  sing: [0, (a, t) => { both(a, 1 + .25 * sin(t * 1.3), .4, .8); a[10] = -.2 + .06 * sin(t * 2.6); a[7] = .15 * sin(t * 1.3); a[11] = .1 * sin(t * 1.3); }],
  harp: ['harp', (a, t) => { S6(a, .85, -.18 + .06 * sin(t * 5), 1.15 + .25 * sin(t * 6.3), .75, .02, 1.2); a[10] = .22 + .05 * sin(t * 1.6); a[7] = .08 * sin(t * 1.6); }],
  trumpet: ['trumpet', (a, t) => { both(a, 1.25, -.17, 1.15); a[6] = -.12 + .03 * sin(t * 2); a[10] = -.15; a[12] = 0; }],
  fight: ['sword', (a, t) => { const u = swing(t, 4.6); S6(a, 1, .1, 1.1, .9 + 1.8 * u, .15, .3 + .8 * u); a[6] = .2 - .2 * u; a[7] = -.35 + .7 * u; a[8] = .35; a[9] = -.35; a[12] = 1.1 - 1.4 * u; }],
  guard: [1, (a, t) => { S6(a, .35, .12, .9, .55, .16, 1.05); a[11] = .5 * sin(t * .4) * wave1(t, .23); a[6] = -.02; }],
  salute: [1, (a, t) => { S6(a, .9, -.2, 1.8, .55, .16, 1.05); a[10] = .15; }],
  fear: [0, (a, t) => { both(a, 1.9 + .06 * sin(t * 9), .12, 1.55); a[6] = .4 + .03 * sin(t * 11); a[13] = .16; a[14] = 1; a[10] = .3; a[7] = .2 * sin(t * 1.1); }],
  back: [0, (a, t) => { both(a, 1.3, .25, .7); a[6] = -.25 + .02 * sin(t * 8); a[8] = .35; a[9] = -.3; a[10] = .05; }],
  hide: [0, (a, t) => { S6(a, .5, .05, 1.2, 1, -.1, 1.7); a[13] = .35; a[14] = 1; a[6] = .45; a[11] = .5 * sin(t * .8); }],
  lie: [0, (a, t) => { both(a, .05, .14, .1); a[15] = 1; a[10] = 0; }],
  sick: [0, (a, t) => { S6(a, .4, -.1, 1.3, .1, .2 + .05 * sin(t), .2); a[15] = .93; a[10] = .15 + .1 * sin(t * 1.1); a[11] = .4 * sin(t * .7); }],
  beg: [0, (a, t) => { ACT.kneel[1](a, t); both(a, 1.15 + .1 * sin(t * 2.4), .02, .4); a[6] = .2; a[10] = -.25; }],
  pull: ['rope', (a, t) => { const u = sin(t * 2.6); S6(a, 1.15 + .3 * u, -.12, .6 - .45 * u, 1.15 - .3 * u, -.12, .6 + .45 * u); a[6] = -.18 - .12 * u; a[8] = .4; a[9] = -.25; }],
  push: [0, (a, t) => { const u = wave1(t, 1.8); both(a, 1.45, 0, .5 - .4 * u); a[6] = .35 + .12 * u; a[8] = .15; a[9] = -.5; }],
  row: ['oar', (a, t) => { const u = sin(t * 2.1); both(a, 1 + .2 * u, -.1, .7 - .5 * u); a[6] = .1 + .4 * u; a[13] = .5; a[14] = 1; a[12] = 1.1 + .3 * u; }],
  net: ['net', (a, t) => { const u = swing(t, 1.7); S6(a, .6 + 1.2 * u, .2 + .4 * u, .5, .6 + 1.2 * u, .2 + .4 * u, .5); a[7] = .8 * (.5 - u); a[6] = .3 - .2 * u; }],
  mend: ['net', (a, t) => { S6(a, .7, -.1, 1.3 + .15 * sin(t * 4), .7, -.1, 1.3 - .15 * sin(t * 4)); a[10] = .45; a[6] = .12; }],
  sew: ['cloth', (a, t) => { S6(a, .75 + .25 * Math.max(0, sin(t * 3)), .12 * wave1(t, 3), 1.25, .7, -.1, 1.2); a[10] = .42; a[6] = .15; }],
  write: ['scroll', (a, t) => { S6(a, .8 + .04 * sin(t * 9), -.16 + .08 * sin(t * 1.4), 1.2, .7, -.02, 1.15); a[10] = .5; a[6] = .15; a[12] = -.6; }],
  read: ['scroll', (a, t) => { both(a, .95, -.1, .95); a[10] = .3; a[11] = .2 * sin(t * 1.3); a[12] = -.35; }],
  count: ['coin', (a, t) => { const u = wave1(t, 3); S6(a, .75, -.12, 1.1, .75 + .25 * u, -.1, 1.2 - .35 * u); a[10] = .45; }],
  wash: ['cloth', (a, t) => { const u = sin(t * 5); S6(a, .65 + .2 * u, -.05, .3, .65 - .2 * u, -.05, .3); a[13] = .42; a[14] = -1; a[6] = .75; a[10] = .1; }],
  touch: [0, (a, t) => { S6(a, .15, .12, .3, 1.35 + .06 * sin(t), .02, .25); a[6] = .16; a[10] = .2; }],
  heal: [0, (a, t) => { both(a, 1.2 + .07 * sin(t * 1.2), .02, .4); a[6] = .14; a[10] = .25; }],
  hug: [0, (a, t) => { both(a, 1.3 + .05 * sin(t * 1.4), -.05 + .1 * wave1(t, .8), .9); a[6] = .16; a[10] = .1; a[7] = .08 * sin(t * 1.1); }],
  anoint: ['horn', (a, t) => { S6(a, .3, .1, .5, 1.75, -.02, .4); a[12] = 1.6 + .3 * sin(t * 1.4); a[10] = .1; a[6] = .06; }],
  throw: ['stone', (a, t) => { const u = swing(t, 3); S6(a, 1.1 * u, .2, .3, .5 + 2.4 * u, .15, 1.3 * u + .1); a[7] = -.4 + .8 * u; a[6] = .25 - .35 * u; a[8] = .4; a[9] = -.3; }],
  sling: ['sling', (a, t) => { S6(a, 1.1, .1, .3, 2.5, .3 + .1 * sin(t * 11), .4); a[12] = t * 11; a[7] = -.2; a[8] = .3; a[9] = -.25; }],
  wrestle: [0, (a, t) => { const u = sin(t * 2.4); both(a, 1.35 + .15 * u, -.02, .55 + .2 * u); a[6] = .5 + .15 * u; a[7] = .3 * sin(t * 1.3); a[8] = .4 + .15 * u; a[9] = -.45; a[13] = .08; }],
  climb: [0, (a, t) => { const u = sin(t * 2.6); S6(a, 2.4 + .5 * u, .1, .6 - .4 * u, 2.4 - .5 * u, .1, .6 + .4 * u); a[8] = .5 + .5 * u; a[9] = .5 - .5 * u; a[10] = -.4; }],
  rock: ['baby', (a, t) => { S6(a, .72, -.18, 1.5, .72, -.18, 1.5); a[7] = .22 * sin(t * 1.4); a[10] = .4; }],
  strike: ['staff', (a, t) => { const u = swing(t, 1.8); both(a, .9 + 1.7 * u, -.1, .3); a[12] = 1.5 - 1.7 * u; a[6] = .3 - .35 * u; }],
  rod: ['staff', (a, t) => { S6(a, .2, .15, .3, 2.2 + .06 * sin(t), .15, .1); a[12] = .3; a[10] = -.2; }],
  crawl: [0, (a, t) => { const u = sin(t * 1.6); S6(a, 1.45 + .25 * u, .1, .15, 1.45 - .25 * u, .1, .15); a[13] = .45; a[14] = -1; a[6] = 1.15; a[10] = -.2 + .3 * wave1(t, 1.1); }],
  chain: ['chain', (a, t) => { both(a, .55 + .05 * sin(t * 1.4), -.2, .85); a[10] = .35; a[6] = .1; }],
  drunk: ['cup', (a, t) => { S6(a, .5, .5 + .2 * sin(t), .4, 1.1 + .3 * sin(t * 1.2), .2, 1); a[6] = .15 * sin(t * .9); a[7] = .3 * sin(t * .7); a[10] = .2 * sin(t); }],
  whip: ['whip', (a, t) => { const u = swing(t, 3.2); S6(a, .3, .2, .4, .9 + 1.7 * u, .2, .2 + 1.1 * u); a[12] = 1.6 - 2 * u; a[7] = -.3 + .5 * u; a[6] = .15; }],
  torch: ['torch', (a, t) => { S6(a, .1, .12, .3, 1.5, .15, .7 + .05 * sin(t * 2)); a[12] = -.1; a[11] = .3 * sin(t * .6); }],
  lead: ['rope', (a, t) => { S6(a, .1, .12, .3, .9 + .15 * sin(t * 1.4), .1, .5); a[11] = .3 * sin(t * .7); a[6] = -.03; }],
  baptise: [0, (a, t) => { const u = wave1(t, .8); S6(a, 1.1, -.1, .4 + .3 * u, 1.3 + .9 * u, -.05, .5); a[6] = .3 - .2 * u; a[10] = .1; }],
  dig2: ['spade', (a, t) => { const u = wave1(t, 2.2); S6(a, .5 + .3 * u, -.15, .3, .9 + .2 * u, -.05, .7); a[6] = .6 - .35 * u; a[12] = .6 - .3 * u; a[8] = .35; a[9] = -.2; a[7] = .4 * u; }],
  bear: [0, (a, t) => { S6(a, 2, .1, 2, .1, .12, .2); a[6] = .05; }], hang: [0, (a, t) => { both(a, 1.57, 1.57, 0); a[10] = .5; }]
};
const HANDSFUL = /carry|rock|guard|trumpet|bless|harp|chain|torch|lead|bear|weep|give|fear|rod|lift|sing|clap|cheer|salute/;
function setPose(a, acts, t, h) { a.fill(0); for (const k of acts) ACT[k][1](a, t, h); return a; }
const stridePose = (a, ph, v, hands, h) => { const s = sin(ph), A = .32 + Math.min(v, 7) * .065, r = v > 3.6; a[8] = s * A; a[9] = -s * A; a[13] = -Math.abs(Math.cos(ph)) * (r ? .09 : .025); a[14] = a[15] = 0; if (!hands) { S6(a, -s * A * 1.1, .1, r ? 1.4 : .25, s * A * 1.1, .1, r ? 1.4 : .25); a[6] = r ? .2 : .05; a[7] = s * .1; a[10] = 0; a[11] = 0; a[12] = 0; if (h) { a[3] = .6 + s * .2; a[4] = .16; a[5] = 1; } } };
const parseActs = s => { const m = {}; for (const p of (s || '').split(';')) { const i = p.indexOf('='); if (i < 0) continue; const [ac, pos] = p.slice(i + 1).trim().split('@'); m[p.slice(0, i).trim()] = { acts: ac.split('+').map(k => ACT[k] ? k : (console.warn('no act', k), 'stand')), pos: pos && pos.split(',').map(Number) }; } return m; };
const toolOf = (acts, o) => { let t = o.arms === 'staff' ? 'staff' : o.spear ? 'spear' : o.trumpet ? 'trumpet' : ''; for (const k of acts) { const w = ACT[k][0]; if (w !== 1) t = w || ''; } return t; };
const baseActs = o => [...(o.pose === 'sit' ? ['sit'] : o.pose === 'kneel' ? ['kneel'] : []), ...(o.trumpet ? ['trumpet'] : o.carry ? ['carry'] : o.arms === 'up' ? ['lift'] : o.arms === 'fwd' ? ['bless'] : o.spear ? ['guard'] : o.pose ? [] : ['stand'])];
function setActs(n, acts) { n.acts = acts; const o = n.o, t = toolOf(acts, o); if (o && (t !== (n.m.geometry.userData.tool || ''))) { n.m.geometry.dispose(); n.m.geometry = personGeo({ ...o, pose: undefined, arms: undefined, tool: t }); n.m.geometry.userData.fixed = 1; } }
// change what people are doing once the event has happened
function applyActs(m) { for (const k in m) { if (k[0] === '#') { const c = (G.crowds || []).find(c => c.key === k); if (c) c.acts = m[k].acts; } else for (const n of G.npcs) if (n.name === k && !(n.m.geometry.userData.o || {}).swap) setActs(n, m[k].acts); } }
const _p = new Float32Array(16);
function putPose(g, i, a) { const A = g.attributes; for (let j = 0; j < 4; j++) { const q = A[j === 0 ? 'aA' : j === 1 ? 'aB' : j === 2 ? 'aC' : 'aD'], w = q.array; for (let k = 0; k < 4; k++) w[i * 4 + k] = a[j * 4 + k]; q.needsUpdate = true; } }
const speaking = n => G.talk && (G.talk === n.name || G.talk.startsWith(n.name + ','));
function animNpc(n, dt, d) {
  const g = n.m.geometry, u = g.userData; if (!g.attributes.aA) return; const v0 = dt > 0 && n.lx !== undefined ? Math.hypot(n.x - n.lx, n.z - n.lz) / dt : 0; n.lx = n.x; n.lz = n.z; n.v = lerp(n.v || 0, v0 > 14 ? 0 : v0, Math.min(1, dt * 8)); n.gait = (n.gait || n.ph) + dt * (3 + n.v * 1.9);
  if (d > 170 && n.pz) return; if (n.oldGeo !== g) { if (n.oldGeo && !u.fixed) n.acts = baseActs(u.o); n.oldGeo = g; } const acts = n.acts, held = /staff|spear/.test(u.tool), t = G.t + n.ph, a = _p, sp = speaking(n);
  if (n.v > .35) { const hs = acts.some(k => HANDSFUL.test(k)); if (hs) setPose(a, acts, t, held); else a.fill(0); stridePose(a, n.gait, n.v, hs, held); }
  else { setPose(a, acts, t, held); if (sp && !acts.some(k => /lie|hang/.test(k))) { const low = [a[13], a[14], a[8], a[9]]; ACT.talk[1](a, t, held || !!u.tool); if (u.tool && !held) { setPose(a, acts, t, held); a[10] = .1 * sin(t * 3); a[6] *= .4; } a[13] = low[0]; a[14] = low[1]; a[8] = low[2]; a[9] = low[3]; } }
  if (!a[15] && d < 11 && (sp || /^(stand|listen|sit|guard|talk|teach)$/.test(acts[acts.length - 1]))) { const w = Math.atan2(G.player.x - n.x, G.player.z - n.z) - n.ry, e = ((w + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; if (Math.abs(e) < 1.9) a[11] = clamp(e - a[7], -.95, .95); }
  if (!n.pz) n.pz = Float32Array.from(a); else { const k = 1 - Math.exp(-dt * 11), sl = u.tool === 'sling'; for (let i = 0; i < 16; i++) n.pz[i] = sl && i === 12 ? a[12] : lerp(n.pz[i], a[i], k); } putPose(g, 0, n.pz);
}
let cf = 0;
function animCrowds(dt) {
  const P = G.player; cf++; (G.crowds || []).forEach((c, ci) => {
    if (!c.sets.length || !c.sets[0][0].visible || (c.posed && (cf + ci) % 2)) return; const f = c.list[0], x = f[0] + c.off[0], z = f[1] + c.off[1], T = G.t, d = Math.hypot(x - P.x, z - P.z); if (d > 260 && c.posed) return;
    const v0 = c.lt !== undefined && T > c.lt ? Math.hypot(x - c.lx, z - c.lz) / (T - c.lt) : 0; if (T > c.lt || c.lt === undefined) { c.v = lerp(c.v || 0, v0 > 25 ? 0 : v0, .4); c.lx = x; c.lz = z; c.lt = T; } c.posed = 1;
    const mv = c.v > .3, hot = c.bobT > T - .25 && !mv, acts = hot ? (c.bob === 7 ? ['cheer'] : c.bob === 12 ? ['fear'] : c.acts) : c.acts;
    for (const [im, a] of c.sets) { const g = im.geometry, h = /staff|spear/.test(g.userData.tool), hs = acts.some(k => HANDSFUL.test(k)); for (let i = 0; i < a.length; i++) { const t = T * (.88 + (i * 29 % 13) / 50) + i * 2.39, ac = acts.length > 1 && c.mix ? [acts[i * 7 % acts.length]] : acts; if (mv) { if (hs) setPose(_p, ac, t, h); else _p.fill(0); stridePose(_p, T * (3 + c.v * 1.9) + i * 1.7, c.v, hs, h); } else setPose(_p, ac, t, h); if (c.low) { _p[13] = .62; _p[14] = 1; } putPose(g, i, _p); } }
  });
}
function animBeasts(dt) { for (const m of G.beasts || []) { const p = m.position, u = m.userData, v = dt > 0 && u.x !== undefined ? Math.hypot(p.x - u.x, p.z - u.z) / dt : 0; u.x = p.x; u.z = p.z; u.v = lerp(u.v || 0, v, .2); const w = u.v > .15 ? 1 : 0; if (m.material !== BM[w]) { m.material = BM[w]; m.customDepthMaterial = BD[w]; } } }

// ---- your own hands: they reach into view when you do something
const HANDS = (() => {
  const g = new T3.Group(), arms = [-1, 1].map(s => { const k = new Kit(); k.add('taper', '#8a6a48', 0, 0, .26, .075, .36, .07, 1.57).add('cyl', '#9a6b48', 0, 0, .04, .038, .16, .032, 1.57).add('sph', '#9a6b48', 0, 0, -.07, .05, .032, .065); for (let i = 0; i < 4; i++) k.add('sph', '#9a6b48', -.033 + i * .022, -.004, -.15 + Math.abs(i - 1.5) * .008, .0125, .013, .042); k.add('sph', '#9a6b48', -s * .052, .005, -.08, .015, .015, .036, 0, s * .5); const m = new T3.Mesh(k.geo(), MAT); g.add(m); return m; });
  g.scale.setScalar(.85); g.visible = false; cam.add(g); return { g, arms, k: null, t: 0, d: 1.5 };
})();
const VERB = [[/bread|eat|wine|supper|taste|food|crumb/i, 'give'], [/pull|rope|net|lower|untie|curtain|hold the|tie|climb|boost/i, 'pull'], [/roll|push|open|bar the|push|door|gate|break|stone in|raft/i, 'push'], [/pray|kneel|wash|listen|stand|answer|promise|say|sing|quiet|stay|sit|look|watch|wait|count|see|hear|read|smell/i, 'look'], [/blow|trumpet/i, 'mouth'], [/seed|scatter|throw|drop|barley/i, 'throw'], [/water|jar|fill|draw|rinse|touch|flee|well/i, 'dip']];
function hands(txt) { const h = HANDS, f = VERB.find(v => v[0].test(txt)); h.k = f ? f[1] : 'lift'; h.t = 0; h.d = h.k === 'look' ? 1.7 : 1.5; }
function animHands(dt) {
  const h = HANDS, on = h.k && playing && G.mode === 'walk'; h.g.visible = !!on; if (!on) return; h.t += dt; const u = h.t / h.d; if (u >= 1) { h.k = null; h.g.visible = false; return; }
  const e = ss(0, .28, u) * ss(1, .74, u), s = sin(u * Math.PI * 4); h.arms.forEach((m, i) => { const d = i ? 1 : -1; let x = d * .17, y = -.24, z = -.5, rx = .25, ry = d * .15, rz = 0;
    if (h.k === 'lift') { y = -.34 + .16 * ss(.3, .7, u); x = d * .13; rx = .45; rz = d * 1.1; } else if (h.k === 'give') { z = -.42 - .16 * ss(.3, .6, u); rz = d * 1.4; x = d * .1; } else if (h.k === 'pull') { z = -.5 + .1 * s * d; y = -.2; rz = d * .8; x = d * .06; } else if (h.k === 'push') { z = -.4 - .16 * ss(.3, .7, u); y = -.13; rx = 1; } else if (h.k === 'mouth') { x = d * .05; y = -.12; z = -.3; rz = d * 1.2; } else if (h.k === 'throw') { if (!i) y = -.7; else { x = .2 - .3 * ss(.35, .7, u); z = -.45 - .1 * ss(.3, .6, u); rz = -.6; } } else if (h.k === 'dip') { y = -.24 - .1 * s; z = -.52; rx = -.2; rz = d * .7; } else if (h.k === 'talk') { if (!i) y = -.8; else { x = .2; y = -.2; rx = .7 + .1 * s; rz = .5; } } else { x = d * .045; y = -.27; rz = d * 1.35; rx = .7; }
    m.position.set(x, lerp(-.75, y, e), z); m.rotation.set(rx, ry, rz); });
}
function stepAnim(dt) { animCrowds(dt); animBeasts(dt); animHands(dt); }
