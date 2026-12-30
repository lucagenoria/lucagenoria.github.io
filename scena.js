// Regia: luci, pavimento, camera, testi. I modelli stanno in modelli.js.
import * as T from 'three';
import { cl, ss, mix, MAT, LEGGERO, fotovoltaico, batterie, trasformatore, contatore, cavo } from './modelli.js?v=2';
const $ = i => document.getElementById(i), root = document.documentElement, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const piccolo = LEGGERO, SFONDO = '#0c0e11', PASSO = 30;

/* ---------- lingua, menu ---------- */
const lingua = l => { root.dataset.l = l; root.lang = l; for (const k of ['it', 'en']) $(k).setAttribute('aria-pressed', k === l); try { localStorage.setItem('lang', l); } catch {} sporco = true; ETI.forEach(q => q.w = 0); };
const ETI = []; let sporco = true, salvata; try { salvata = localStorage.getItem('lang'); } catch {}
lingua(salvata || ((navigator.language || 'it').startsWith('it') ? 'it' : 'en')); $('it').onclick = () => lingua('it'); $('en').onclick = () => lingua('en');
const menu = o => { $('testa').classList.toggle('open', o); $('mb').setAttribute('aria-expanded', o); };
$('mb').onclick = () => menu($('mb').getAttribute('aria-expanded') !== 'true');
addEventListener('pointerdown', e => { if (!e.target.closest?.('header')) menu(false); }); addEventListener('keydown', e => { if (e.key === 'Escape') menu(false); });

/* ---------- scorrimento ---------- */
const secs = [...document.querySelectorAll('section')], TX = secs.map(s => s.firstElementChild), FINE = [.34, .36, .52, .36, .36, .36, 9]; let tops = [];
const prog = () => { let i = 0; while (i < 5 && scrollY >= tops[i + 1]) i++; return cl(i + (scrollY - tops[i]) / (tops[i + 1] - tops[i]), 0, 6); };
const vai = k => { if (!root.classList.contains('on')) return secs[k].scrollIntoView(); scrollTo({ top: k === 6 ? 1e7 : tops[k] + (k ? (tops[k + 1] - tops[k]) * .06 : 0), behavior: calm ? 'auto' : 'smooth' }); };
document.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) { e.preventDefault(); menu(false); vai(+b.dataset.k); } });

try { avvia(); } catch (e) { console.warn(e); root.classList.remove('on'); root.classList.add('flat'); }

function avvia() {
const R = new T.WebGLRenderer({ canvas: $('gl'), antialias: true, powerPreference: 'high-performance' });
R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.12; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
const S = new T.Scene(), cam = new T.PerspectiveCamera(28, 1, .1, 400); S.background = new T.Color(SFONDO); S.fog = new T.Fog(SFONDO, 20, 60);

/* ---------- studio fotografico: pannelli di luce sfumati, visibili nei riflessi ---------- */
{ const e = new T.Scene(); e.background = new T.Color('#07080a');
  const sf = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); const d = x.createImageData(128, 128); for (let i = 0; i < 128 * 128; i++) { const u = Math.abs((i % 128) / 63.5 - 1), v = Math.abs((i / 128 | 0) / 63.5 - 1), k = 255 * (1 - ss(.55, 1, u)) * (1 - ss(.55, 1, v)); d.data.set([k, k, k, 255], i * 4); } x.putImageData(d, 0, 0); return new T.CanvasTexture(c); })();
  const p = (x, y, z, w, h, i, c = '#fff') => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: sf, color: new T.Color(c).multiplyScalar(i), side: 2, blending: T.AdditiveBlending, depthWrite: false })); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m); };
  p(0, 10, 1, 15, 7, 7); p(-11, 3, 4, 3.2, 13, 9, '#dbe8ff'); p(11, 3.5, 2, 3, 12, 6, '#ffe6d0'); p(0, 4, 13, 18, 2.4, 2.4); p(5, 2.5, -12, 12, 2, 5, '#cfe0ff'); p(-6, 1.5, -11, 5, 5, 2.5, '#ffd9bd');
  const g = new T.PMREMGenerator(R); S.environment = g.fromScene(e, .012).texture; S.environmentIntensity = .62; }
const luce = new T.DirectionalLight('#fff1e2', 2.7); luce.castShadow = true; luce.shadow.mapSize.setScalar(piccolo ? 1024 : 2048); R.shadowMap.autoUpdate = false; luce.shadow.radius = 5; luce.shadow.bias = -.0003; luce.shadow.normalBias = .025; const om = luce.shadow.camera; om.near = 1; om.far = 50; S.add(luce, luce.target);
const contro = new T.DirectionalLight('#a9c6ff', 1.5); S.add(contro, contro.target);
const punto = new T.PointLight('#dff2ff', 0, 9, 1.6); S.add(punto); // sempre presente: se il numero di luci cambia, la scheda grafica deve ricompilare tutto

/* ---------- pavimento lucido: riflesso vero, ombra di contatto ---------- */
const specchio = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 0 }), camS = new T.PerspectiveCamera(), UP = { tS: { value: specchio.texture }, mS: { value: new T.Matrix4() }, uF: { value: 1 }, uB: { value: new T.Vector4(0, 0, 1, 1) }, uN: { value: 0 }, uG: { value: new T.Vector3() }, uGp: { value: new T.Vector2() }, uL: { value: new T.Vector2() } };
const mp = new T.MeshStandardMaterial({ color: '#14171b', roughness: .86, metalness: 0, dithering: true, envMapIntensity: .2, transparent: true, fog: false });
mp.onBeforeCompile = s => { Object.assign(s.uniforms, UP); s.vertexShader = 'uniform mat4 mS;varying vec4 vS;varying vec3 vP;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wS=modelMatrix*vec4(transformed,1.);vP=wS.xyz;vS=mS*wS;');
  s.fragmentShader = `uniform sampler2D tS;uniform float uF,uN;uniform vec4 uB;uniform vec3 uG;uniform vec2 uGp,uL;varying vec4 vS;varying vec3 vP;
  float h1(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
  ` + s.fragmentShader.replace('#include <opaque_fragment>', `
  vec2 dB=abs(vP.xz-uB.xy)-uB.zw;float sd=length(max(dB,0.))+min(max(dB.x,dB.y),0.);outgoingLight*=mix(.18,1.,smoothstep(-.5,1.5,sd));
  outgoingLight+=uG*exp(-dot(vP.xz-uGp,vP.xz-uGp)*.012);
  float nv=0.;if(uN>.001){float n=ns(vP.xz*.35)*.6+ns(vP.xz*1.3)*.28+ns(vP.xz*6.)*.12;nv=uN*smoothstep(.28,.62,n+.22);float gr=.9+.2*ns(vP.xz*18.);outgoingLight=mix(outgoingLight,(outgoingLight*6.+vec3(.10,.125,.17))*gr*mix(.55,1.,smoothstep(-.3,1.2,sd)),nv);}
  if(uF>.01){vec2 q=vS.xy/vS.w;vec3 r=vec3(0.);float j=h1(gl_FragCoord.xy)*6.283;for(int i=0;i<6;i++){float a=float(i)*2.4+j,d=sqrt((float(i)+.5)/6.)*.0075;r+=texture2D(tS,q+vec2(cos(a),sin(a)*1.6)*d).rgb;}r/=6.;
  vec3 V=normalize(cameraPosition-vP);float fr=.10+.75*pow(1.-V.y,4.);outgoingLight+=min(r,vec3(3.))*fr*uF*(1.-nv);}
  diffuseColor.a=1.-smoothstep(uL.x,uL.y,distance(vP,cameraPosition));
  #include <opaque_fragment>`); };
const pav = new T.Mesh(new T.PlaneGeometry(900, 400), mp); pav.rotation.x = -Math.PI / 2; pav.position.x = 90; pav.receiveShadow = true; pav.renderOrder = -1; S.add(pav);
const n1 = new T.Vector3(), n2 = new T.Vector3(), n3 = new T.Vector3();
function rifletti() {
  camS.position.set(cam.position.x, -cam.position.y, cam.position.z); cam.getWorldDirection(n1); n2.set(cam.position.x + n1.x, -(cam.position.y + n1.y), cam.position.z + n1.z); n3.set(0, 1, 0).applyQuaternion(cam.quaternion); camS.up.set(n3.x, -n3.y, n3.z).negate(); camS.up.set(n3.x, -n3.y, n3.z); camS.lookAt(n2);
  camS.projectionMatrix.copy(cam.projectionMatrix); camS.projectionMatrix.elements[8] *= -1; camS.projectionMatrixInverse.copy(camS.projectionMatrix).invert(); camS.updateMatrixWorld();
  UP.mS.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(camS.projectionMatrix).multiply(camS.matrixWorldInverse);
  pav.visible = false; R.setRenderTarget(specchio); R.clear(); R.render(S, camS); R.setRenderTarget(null); pav.visible = true;
}

/* ---------- alone di luce dietro gli oggetti ---------- */
const alone = new T.Mesh(new T.PlaneGeometry(46, 30), new T.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: { c: { value: new T.Color() } }, vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform vec3 c;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}void main(){float d=length(u);float a=pow(max(0.,1.-d),2.2);gl_FragColor=vec4(c*a+(h(gl_FragCoord.xy)-.5)/255.,a);gl_FragColor.rgb*=1.;}', blending: T.AdditiveBlending })); alone.renderOrder = -2; S.add(alone);
const TINTA = [[.10, .15, .24], [.10, .15, .24], [.12, .16, .19], [.22, .12, .08], [.12, .16, .2], [.2, .13, .1], [.03, .045, .08]];

/* ---------- oggetti ---------- */
const O = [null, fotovoltaico(), batterie(), trasformatore(), contatore(), cavo()], XK = [0, 0, 1, 2, 3, 4, 5].map(v => v * PASSO);
O.forEach((o, k) => { if (o) { o.g.position.x = XK[k]; S.add(o.g); (o.punti || []).forEach(p => { const e = document.createElement('div'); e.className = 'l' + (p.s < 0 ? ' sx' : ''); e.innerHTML = `<span class="it">${p.it}</span><span class="en">${p.en}</span>`; $('eti').append(e); ETI.push({ e, k, ...p, v: new T.Vector3(...p.p), w: 0 }); }); } });
// linea di rame che accompagna gli spostamenti, con impulsi di luce
const lm = MAT.rame.clone(); lm.transparent = true; const linea = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({ length: 22 }, (_, i) => new T.Vector3(-6 + i * 8, .07, 2.4 + Math.sin(i * 1.9) * .5))), 700, .06, 12), lm); linea.castShadow = true; S.add(linea);
const imp = new T.InstancedMesh(new T.SphereGeometry(.11, 16, 12), new T.MeshBasicMaterial({ color: new T.Color('#ffd2ae').multiplyScalar(2), transparent: true }), 34); imp.frustumCulled = false; S.add(imp); const m4 = new T.Matrix4();
// finale: profilo di montagne e neve che scende
const monti = new T.Group(); monti.position.x = XK[6]; S.add(monti); { let sd = 9; const rd = () => (sd = sd * 16807 % 2147483647) / 2147483647;
  const cime = (amp, seme, punti) => { let a = punti.slice(); sd = seme; for (let k = 0, d = amp * .3; k < 6; k++, d *= .54) { const b = []; for (let i = 0; i < a.length - 1; i++) { b.push(a[i], [(a[i][0] + a[i + 1][0]) / 2, (a[i][1] + a[i + 1][1]) / 2 + (rd() - .42) * d]); } b.push(a.at(-1)); a = b; } return a; };
  { const c = new T.Mesh(new T.PlaneGeometry(260, 60), new T.ShaderMaterial({ fog: false, vertexShader: 'varying float y;void main(){y=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float y;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}void main(){vec3 c=mix(vec3(.225,.33,.49),vec3(.045,.06,.09),smoothstep(0.,.62,y));gl_FragColor=vec4(c+(h(gl_FragCoord.xy)-.5)/128.,1.);}' })); c.position.set(0, 29, -75); monti.add(c); }
  [[-62, '#0d1727', 15, 31, [[-70, 5], [-48, 10], [-34, 8], [-22, 15], [-14, 11], [-4, 18.5], [2, 17], [8, 21], [15, 12], [26, 14.5], [36, 9], [52, 12], [72, 6]]], [-46, '#070b13', 8, 77, [[-60, 3], [-40, 6.5], [-24, 4.5], [-8, 7.5], [6, 5], [20, 8.5], [34, 5], [60, 4]]]].forEach(([z, c, amp, seme, p]) => { const s = new T.Shape(); const a = cime(amp, seme, p); s.moveTo(a[0][0], -1); a.forEach(q => s.lineTo(...q)); s.lineTo(a.at(-1)[0], -1); const o = new T.Mesh(new T.ShapeGeometry(s), new T.MeshBasicMaterial({ color: c, fog: false })); o.position.z = z; monti.add(o); }); }
const NF = piccolo ? 700 : 1600, fp = new Float32Array(NF * 3).map(Math.random), fg = new T.BufferGeometry(); fg.setAttribute('position', new T.BufferAttribute(fp, 3));
const fiocchi = new T.Points(fg, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, a: { value: 0 }, s: { value: 1 }, o: { value: XK[6] } }, vertexShader: 'uniform float t,s,o;varying float v;void main(){vec3 p=position;p.y=fract(p.y-t*(.035+.03*p.x));p.x=fract(p.x+sin(t*.35+p.z*30.)*.012);vec3 w=vec3((p.x-.5)*34.+o,p.y*13.,(p.z-.62)*30.);vec4 q=viewMatrix*vec4(w,1.);gl_Position=projectionMatrix*q;float z=-q.z;gl_PointSize=s*(.5+position.z)*46./z;v=smoothstep(2.,6.,z)*smoothstep(0.,.08,p.y)*smoothstep(1.,.85,p.y);}', fragmentShader: 'uniform float a;varying float v;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(.92,.96,1.,smoothstep(.5,.05,d)*v*a*.8);}' })); fiocchi.frustumCulled = false; S.add(fiocchi);

/* ---------- camera: [avanzamento, x, y, z guardati, distanza, angolo, altezza, spostamento laterale] ---------- */
const PC = [[0, 6.6, 2.35, .4, 11.6, -1.0, .13, .0], [.34, 6, 2.6, .2, 12.4, -.92, .2, .03], [.72, 1.1, 2.7, 0, 18, -.62, .2, .2], [1, 1.05, 3.05, 0, 17.4, -.5, .17, .2], [1.36, 1.05, 3.1, 0, 16.6, -.36, .16, .2],
  [1.65, 30, 1.65, 0, 17.5, .16, .12, .2], [2, 30, 1.9, .3, 17.6, .46, .2, .19], [2.1, 30.05, 1.9, .4, 17.3, .5, .21, .19], [2.38, 31.75, 1.95, 2.75, 8.8, .6, .4, .17], [2.52, 31.75, 1.95, 2.75, 8.4, .7, .43, .17],
  [2.73, 60, 2.0, 0, 14, -.62, .1, .2], [3, 60.1, 2.42, 0, 15.2, -.46, .16, .19], [3.36, 60.1, 2.45, 0, 14.8, -.3, .19, .19], [3.65, 91, 2.2, 0, 13.4, .1, .08, .2], [4, 91.6, 2.2, .4, 14.4, .46, .13, .2], [4.36, 91.6, 2.2, .5, 13.8, .62, .15, .2],
  [4.65, 119, 2.1, 0, 10, -1.0, .1, .2], [5, 120, 2.05, 0, 11.4, -.72, .16, .2], [5.36, 120.2, 2.05, 0, 11.6, -.6, .2, .2], [5.67, 150, 2.4, 0, 20.5, -.5, .06, .19], [6, 150, 2.75, 0, 17.6, -.42, .055, .19]];
const TEL = PC.map(k => { const q = k.slice(); q[4] *= 1.72; q[7] = 0; return q; }); Object.assign(TEL[0], { 1: 5, 4: 15, 5: -1.05 }); Object.assign(TEL[1], { 1: 4.6, 4: 16, 5: -.95 }); for (const i of [2, 3, 4]) { TEL[i][1] = .75; TEL[i][4] *= .82; } for (const i of [8, 9]) TEL[i][4] *= .82; for (const i of [13, 14, 15]) { TEL[i][1] = 90.6; } for (const i of [16, 17, 18]) { TEL[i][4] *= .98; TEL[i][1] += .5; } for (const i of [19, 20]) TEL[i][4] *= 1.12;
const pchip = (K, c, p) => { let i = 0; while (i < K.length - 2 && p > K[i + 1][0]) i++; const d = j => (K[j + 1][c] - K[j][c]) / (K[j + 1][0] - K[j][0]), m = j => { if (j === 0 || j === K.length - 1) return 0; const a = d(j - 1), b = d(j); return a * b <= 0 ? 0 : 2 * a * b / (a + b); }; const h = K[i + 1][0] - K[i][0], t = cl((p - K[i][0]) / h), t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * K[i][c] + (t3 - 2 * t2 + t) * h * m(i) + (-2 * t3 + 3 * t2) * K[i + 1][c] + (t3 - t2) * h * m(i + 1); };

let W, H, por, basso, q = 2, pr = 1, P = 0; const tgt = new T.Vector3(), pv = new T.Vector3(); let mx = 0, my = 0, sx = 0, sy = 0;
const RP = piccolo ? [1.5, 1.25, 1.1] : [1.6, 1.25, 1]; // risoluzione per livello di qualità: 2 piena, 1 media, 0 leggera
function misura(forza) {
  const w = innerWidth, h = $('gl').clientHeight || innerHeight; if (forza !== true && w === W && h === H) return; // su telefono la barra degli indirizzi fa scattare "resize" mentre si scorre
  W = w; H = h; por = W / H < .85; basso = H < 500; pr = Math.min(devicePixelRatio, RP[2 - q]); R.setPixelRatio(pr); R.setSize(W, H, false); const sp = q > 1 ? .5 : .4; specchio.setSize(W * pr * sp | 0, H * pr * sp | 0);
  fiocchi.material.uniforms.s.value = pr * H / 800; cam.aspect = W / H; tops = secs.map(s => s.offsetTop); ETI.forEach(q => q.w = 0); sporco = true; if (pronto) disegna(performance.now()); // cambiare misura svuota la scena: si ridisegna subito
}
let pronto = false; addEventListener('resize', misura); addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mx = e.clientX / W - .5; my = e.clientY / H - .5; } }, { passive: true });

let vecchia = ''; const VOCI = [...document.querySelectorAll('#nav [data-k]')], TAPPE = [...document.querySelectorAll('#filo button')], stato = new Map(); const metti = (n, k, v) => { const c = stato.get(n) || stato.set(n, {}).get(n); if (c[k] !== v) { c[k] = v; k[0] === '-' ? n.style.setProperty(k, v) : k === 'cur' ? n.setAttribute('aria-current', v) : n.style[k] = v; } }; // tocca la pagina solo se qualcosa cambia
function disegna(ms) {
  const t = calm ? 2 : ms / 1000, K = por ? TEL : PC, v = [1, 2, 3, 4, 5, 6, 7].map(c => pchip(K, c, P)), qui = Math.round(P);
  const largo = por ? 1 : cl(1.72 / (W / H), 1, 1.35), d = v[3] * largo, a = v[4] + sx * .16 + (calm ? 0 : Math.sin(t * .23) * .018), el = Math.max(.03, v[5] - sy * .05);
  tgt.set(v[0], v[1], v[2]); cam.position.set(tgt.x + Math.sin(a) * Math.cos(el) * d, Math.max(.35, tgt.y + Math.sin(el) * d), tgt.z + Math.cos(a) * Math.cos(el) * d); cam.lookAt(tgt);
  const vy = por ? -H * (P < .5 ? mix(.02, .17, ss(.3, .7, P)) : .17 + (H < 720 ? .19 : .13) * ss(4.5, 4.8, P) * (1 - ss(5.4, 5.6, P))) : 0; cam.setViewOffset(W, H, -W * v[6], vy, W, H); cam.updateMatrixWorld();
  { const c = ss(.5, .85, P) * (1 - ss(1.45, 1.6, P)); S.fog.near = d + mix(9, 3.5, c); S.fog.far = d + mix(46, 17, c); } UP.uL.value.set(d * .95, d + 34);
  // quale scena si vede
  let firma = ''; const vis = O.map((o, k) => k && P > k - .56 && P < k + (k === 1 ? .56 : k === 2 ? .72 : .56) || k === 1 && P < .6); const finale = P > 5.5;
  O.forEach((o, k) => { if (!o) return; const on = k === 2 ? vis[2] || finale : vis[k]; o.g.visible = on; if (!on) return; if (k === 2) { o.g.position.x = finale ? XK[6] : XK[2]; o.neve.visible = o.lampada.visible = finale; } const u = P - k, e = k === 2 && finale ? 0 : ss(-.29, .03, u), e2 = k === 2 && !finale ? ss(.1, .4, u) : 0; o.set(e, e2, t); o.g.updateMatrixWorld(true); firma += k + '|' + e.toFixed(3) + e2.toFixed(3); });
  monti.visible = finale; const nev = finale ? ss(5.5, 5.8, P) : 0; fiocchi.visible = finale; fiocchi.material.uniforms.t.value = t; fiocchi.material.uniforms.a.value = nev; UP.uN.value = nev;
  // luci
  const ks = finale ? 6 : cl(Math.round(P), 1, 5), xo = XK[ks], b = finale ? [3.05, 0, 1.22, 0] : O[ks].base; const spot = [0, 1.05, 30, 60.1, 91.4, 120.2, 150][ks]; luce.target.position.set(spot, 1.2, 0); luce.position.set(spot - 6.5, 13, 9); contro.target.position.set(spot, 1, 0); contro.position.set(spot + 7, 6, -11);
  luce.intensity = finale ? 1.15 : 2.7; luce.color.set(finale ? '#c6d8ff' : '#fff1e2'); contro.intensity = finale ? 2.4 : 1.6; S.environmentIntensity = finale ? .4 : P < .6 ? (por ? 1.15 : .8) : .62; S.environmentRotation.y = P < .75 ? ((por ? .45 : .34) + (calm ? 0 : Math.sin(t * .3) * .19)) * (1 - ss(.4, .75, P)) : 0;
  const mezzo = ks === 1 ? 10 : 6.4; if (om.right !== mezzo) { om.left = -mezzo; om.right = mezzo; om.top = mezzo; om.bottom = -mezzo; om.updateProjectionMatrix(); }
  { const o = O[2], pp = finale ? o.pLamp : o.pInt; punto.position.set(o.g.position.x + pp[0], pp[1], pp[2]); punto.color.set(finale ? '#ffb46b' : '#dff2ff'); punto.intensity = finale ? 16 : o.g.visible ? o.luceInterna() : 0; }
  UP.uB.value.set(xo + (ks === 1 ? 4.6 : ks === 4 ? 1.2 : ks === 5 ? 2.6 : 0), ks === 4 ? -.5 : 0, b[0] - (ks === 1 ? 0 : .2), Math.max(.1, b[2] - .2)); if (ks === 1 || ks === 5) UP.uB.value.w = .3;
  const i = Math.min(5, P | 0), f = P - i, c = TINTA[i].map((q, j) => mix(q, TINTA[i + 1][j], f)); alone.material.uniforms.c.value.setRGB(...c); alone.position.set(tgt.x + (por ? 0 : 2), 5.5, -15); alone.quaternion.copy(cam.quaternion); alone.position.copy(tgt).addScaledVector(n1.copy(tgt).sub(cam.position).normalize(), 20); UP.uG.value.set(c[0] * .05, c[1] * .05, c[2] * .05); UP.uGp.value.set(tgt.x, -2);
  // linea di rame solo durante i passaggi
  const u = P - Math.floor(P), via = P > 1 && P < 5.6 ? ss(P < 3 && P > 2 ? .55 : .41, P < 3 && P > 2 ? .62 : .5, u) * (1 - ss(.66, .76, u)) : 0; linea.visible = imp.visible = via > .01; lm.opacity = via; imp.material.opacity = via; if (via > .01) { for (let k = 0; k < 34; k++) { const x = ((k * 5 + t * 5) % 168) - 6, y = (x + 6) / 8; const g = linea.geometry.parameters.path.getPoint(cl(y / 21)); imp.setMatrixAt(k, m4.makeScale(2.6, .8, .8).setPosition(g)); } imp.instanceMatrix.needsUpdate = true; }
  UP.uF.value = q > 0 && !piccolo ? (finale ? .5 : 1) : 0; firma += ks + finale + mezzo; if (firma !== vecchia) { vecchia = firma; R.shadowMap.needsUpdate = true; } if (UP.uF.value) rifletti(); R.render(S, cam);
  if (!pronto) return;
  // testi
  TX.forEach((n, k) => { const u = P - k, o = k === 6 ? ss(-.24, -.1, u) : (k ? ss(-.32, -.2, u) : 1) * (1 - ss(FINE[k], FINE[k] + .07, u)); metti(n, 'opacity', o.toFixed(3)); metti(n, 'visibility', o < .01 ? 'hidden' : ''); if (o > .01) metti(n, '--y', ((k && u < 0 ? 1 : -1) * (1 - o) * 26).toFixed(1) + 'px'); });
  metti($('velo0'), 'opacity', (1 - ss(.36, .6, P)).toFixed(3)); metti($('velo'), 'opacity', ss(.36, .6, P).toFixed(3));
  metti($('nome'), 'opacity', ss(.3, .44, P).toFixed(3)); metti($('nome'), 'visibility', P < .3 ? 'hidden' : '');
  VOCI.forEach(n => { const k = +n.dataset.k; metti(n, 'cur', k === 1 ? P > .5 && P < 4.5 : Math.abs(P - k) < .5); });
  const fl = $('filo'); metti(fl, 'opacity', (1 - ss(4.42, 4.6, P)).toFixed(3)); metti(fl, 'visibility', P > 4.6 ? 'hidden' : ''); metti(fl, '--p', cl((P - 1) / 3, 0, 1.334).toFixed(3)); TAPPE.forEach((n, k) => metti(n, 'cur', qui === k + 1));
  // etichette
  const occ = []; for (const l of ETI) { const u = P - l.k; let o = l.min ? ss(.33, .42, u) * (1 - ss(.52, .58, u)) : ss(-.03, .06, u) * (1 - ss(l.max ? .12 : .34, l.max ? .18 : .4, u)); if (basso || por && l.pc || o < .01) { metti(l.e, 'opacity', '0'); metti(l.e, 'visibility', 'hidden'); continue; } pv.copy(l.v); l.o.localToWorld(pv).project(cam); const x = (pv.x * .5 + .5) * W, y = (.5 - pv.y * .5) * H; l.w ||= l.e.offsetWidth; const sin = l.s < 0, sin2 = !sin && x + l.w > W - 8; let xx = sin || sin2 ? x - l.w : x; l.e.classList.toggle('sx', sin || sin2); if (xx < 8) o = 0; let yy = y; for (const [a, b, c] of occ) if (Math.abs(yy - c) < 34 && xx < b && xx + l.w > a) yy = c + 34; if (o) occ.push([xx, xx + l.w, yy]); metti(l.e, 'visibility', 'visible'); metti(l.e, 'opacity', o.toFixed(3)); l.e.style.transform = `translate(${xx.toFixed(1)}px,${(yy - 17).toFixed(1)}px)`; }
}
let lenti = 0, bene = 0, risalite = 0, salta = 0, prima = 0; function giro(ms) {
  requestAnimationFrame(giro); const dt = ms - prima; prima = ms; if (document.hidden) return; const g = prog();
  if (Math.abs(g - P) > .0002) { P = calm ? g : P + (g - P) * (1 - Math.exp(-Math.min(80, dt) / 1000 * 9)); sporco = true; }
  sx += (mx - sx) * .05; sy += (my - sy) * .05; if (Math.abs(mx - sx) > .002) sporco = true;
  if (!sporco && (calm || (salta = !salta))) return; const mosso = sporco; sporco = false; disegna(ms);
  if (mosso && dt < 110) { if (dt > 24) { lenti++; bene = 0; } else { lenti = Math.max(0, lenti - .5); bene++; } if (lenti > 14 && q > 0) { q--; lenti = bene = 0; misura(true); } else if (bene > 200 && q < 2 && risalite < 2) { q++; risalite++; bene = 0; misura(true); } } // se fatica abbassa la qualità, se poi va bene la rialza (al massimo due volte)
}
{ const c = document.createElement('canvas'); c.width = c.height = 160; const x = c.getContext('2d'), d = x.createImageData(160, 160); for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = Math.random() * 255; d.data[i + 3] = 7; } x.putImageData(d, 0, 0); $('velo2').style.setProperty('--g', `url(${c.toDataURL()})`); }
// preparazione: ogni scena viene disegnata una volta in piccolo, così scorrendo non ci sono scatti
root.classList.add('on'); misura();
{ let k = 0; const vero = prog, giri = [0, 1.1, 1.56, 2.1, 2.45, 2.62, 3.1, 3.56, 4.1, 4.56, 5.1, 5.56, 6]; const passo = () => { if (k < giri.length) { P = giri[k]; R.setPixelRatio(.2); R.setSize(W, H, false); disegna(0); k++; requestAnimationFrame(passo); return; }
    P = vero(); pronto = true; misura(true); root.classList.add('luce'); requestAnimationFrame(giro); };
  tops = secs.map(s => s.offsetTop); requestAnimationFrame(passo); }
$('gl').addEventListener('webglcontextlost', e => { e.preventDefault(); root.classList.remove('on'); root.classList.add('flat'); });
}
