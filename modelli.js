// Modelli 3D: modulo fotovoltaico, container batterie, trasformatore, contatore, cavo.
// Ogni modello restituisce { g, set(e, e2, t), punti } dove e = quanto è aperto (0 chiuso, 1 esploso).
import * as T from 'three';
import { RoundedBoxGeometry } from './RoundedBoxGeometry.js';
import { mergeGeometries } from './BufferGeometryUtils.js';

export const cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const ss = (a, b, v) => { v = cl((v - a) / (b - a)); return v * v * (3 - 2 * v); };
export const mix = (a, b, t) => a + (b - a) * t;
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;

/* ---------- attrezzi ---------- */
const rb = (w, h, d, r = .02, s = 2) => new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
const bx = (w, h, d) => new T.BoxGeometry(w, h, d);
const cy = (r, h, n = 32, r2 = r) => new T.CylinderGeometry(r2, r, h, n);
const Z = Math.PI / 2;
const mtx = (p, r = [0, 0, 0], s = [1, 1, 1]) => new T.Matrix4().compose(new T.Vector3(...p), new T.Quaternion().setFromEuler(new T.Euler(...r)), new T.Vector3(...s));
class Pezzo { // raccoglie forme per materiale e le fonde in poche mesh
  constructor(padre) { this.g = new T.Group(); this.m = new Map(); padre?.add(this.g); }
  add(mat, geo, p = [0, 0, 0], r) { geo = geo.index ? geo.toNonIndexed() : geo.clone(); for (const k in geo.attributes) if (!['position', 'normal', 'uv'].includes(k)) geo.deleteAttribute(k); geo.applyMatrix4(mtx(p, r)); this.m.has(mat) || this.m.set(mat, []); this.m.get(mat).push(geo); return this; }
  fine() { for (const [mat, l] of this.m) { const o = new T.Mesh(mergeGeometries(l), mat); o.castShadow = !mat.transparent; o.receiveShadow = true; this.g.add(o); l.forEach(q => q.dispose()); } this.m.clear(); return this; }
}
const molti = (padre, mat, geo, lista, colori) => { const o = new T.InstancedMesh(geo, mat, lista.length); lista.forEach((q, i) => { o.setMatrixAt(i, q); if (colori) o.setColorAt(i, colori[i]); }); o.castShadow = !mat.transparent; o.receiveShadow = true; o.frustumCulled = false; padre.add(o); return o; };
const tela = (w, h, f, o = {}) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); f(x, w, h); const t = new T.CanvasTexture(c); t.anisotropy = LEGGERO ? 4 : 8; if (!o.dati) t.colorSpace = T.SRGBColorSpace; if (o.rip) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...o.rip); } t.x2d = x; return t; };
const tubo = (pt, r, n = 60, k = 10) => new T.TubeGeometry(new T.CatmullRomCurve3(pt.map(p => new T.Vector3(...p))), n, r, k);
const lamiera = (w, h, n, d) => { const g = new T.PlaneGeometry(w, h, n * 4, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, [0, 0, 1, 1][(i % (n * 4 + 1)) % 4] * d); const q = g.toNonIndexed(); q.computeVertexNormals(); return q; };

/* ---------- materiali ---------- */
const S = (color, metalness = 0, roughness = .5, o = {}) => new T.MeshStandardMaterial({ color, metalness, roughness, dithering: true, ...o });
export const LEGGERO = Math.min(innerWidth, innerHeight) < 600 || matchMedia('(pointer:coarse)').matches; // telefoni e tablet
// vernici e vetri: due strati lucidi su PC, uno solo (molto più rapido) su telefono
const P = (color, metalness, roughness, o) => { if (!LEGGERO) return new T.MeshPhysicalMaterial({ color, metalness, roughness, dithering: true, ...o }); const { clearcoat, clearcoatRoughness, bumpMap, bumpScale, ...k } = o; return new T.MeshStandardMaterial({ color, metalness, roughness: clearcoat ? Math.min(roughness, .5 * roughness + .5 * (clearcoatRoughness ?? roughness)) : roughness, dithering: true, ...k }); };
const spazzolato = tela(256, 256, (x, w, h) => { x.fillStyle = '#808080'; x.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { const v = 90 + rnd() * 90 | 0; x.fillStyle = `rgba(${v},${v},${v},.35)`; x.fillRect(0, rnd() * h, w, 1); } }, { dati: 1, rip: [1, 2] });
const goccia = tela(256, 256, (x, w, h) => { const d = x.createImageData(w, h); for (let i = 0; i < d.data.length; i += 4) { const v = 118 + rnd() * 20; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } x.putImageData(d, 0, 0); }, { dati: 1, rip: [3, 3] });
export const MAT = {
  trave: S('#5c636b', .75, .44, { envMapIntensity: 1.5 }), alu: S('#d4d7db', 1, .34, { roughnessMap: spazzolato }), acciaio: S('#8f959c', 1, .4), zinco: S('#a9afb6', .9, .48), scuro: S('#1b1e22', .55, .46), nero: S('#0c0d0f', .1, .55), gomma: S('#08090a', 0, .8),
  vernice: P('#e9eaea', 0, .42, { clearcoat: .35, clearcoatRoughness: .3, bumpMap: goccia, bumpScale: .25 }), grigio: S('#9da3a9', .1, .5), rame: S('#f6a97f', 1, .27, { envMapIntensity: 2.1 }), rameOp: S('#e39a72', 1, .4, { envMapIntensity: 1.9 }), ottone: S('#e6bf6b', 1, .3),
  bianco: S('#f1f1ee', 0, .55), arancio: S('#f26a1b', 0, .42), rosso: S('#c9241c', 0, .4), blu: S('#1f4f86', .1, .45), giallo: S('#f5bd17', 0, .5), verde: S('#12573a', .15, .42),
  resina: P('#62291f', 0, .46, { clearcoat: .35, clearcoatRoughness: .3, bumpMap: goccia, bumpScale: .3 }), led: new T.MeshBasicMaterial({ color: new T.Color('#5dffb0').multiplyScalar(1.6), toneMapped: false }), ledR: new T.MeshBasicMaterial({ color: '#ff4a36', toneMapped: false })
};
const vetro = P('#0c1518', 0, .03, { transparent: true, opacity: .2, side: 2, depthWrite: false, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 2.6 });
const bordoVetro = P('#7fd0c4', 0, .1, { transparent: true, opacity: .55, depthWrite: false });
const adesivo = (txt, col = '#101214') => tela(256, 128, x => { x.clearRect(0, 0, 256, 128); x.fillStyle = col; x.font = '600 26px Ar,Arial,sans-serif'; txt.forEach((s, i) => x.fillText(s, 10, 34 + i * 32)); });
const triangolo = tela(256, 256, x => { x.fillStyle = '#f7c21a'; x.strokeStyle = '#111'; x.lineWidth = 14; x.lineJoin = 'round'; x.beginPath(); x.moveTo(128, 24); x.lineTo(238, 220); x.lineTo(18, 220); x.closePath(); x.fill(); x.stroke(); x.fillStyle = '#111'; x.beginPath(); x.moveTo(140, 74); x.lineTo(100, 146); x.lineTo(127, 146); x.lineTo(112, 200); x.lineTo(160, 126); x.lineTo(132, 126); x.lineTo(152, 74); x.closePath(); x.fill(); });
const decal = (padre, t, w, h, p, r = [0, 0, 0]) => { const o = new T.Mesh(new T.PlaneGeometry(w, h), S('#fff', 0, .5, { map: t, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 })); o.position.set(...p); o.rotation.set(...r); padre.add(o); return o; };

/* ================= 1. modulo fotovoltaico su inseguitore ================= */
export function fotovoltaico() {
  const g = new T.Group(), W = 2.3, D = 4.56, NM = 5, passo = W + .05, H0 = 2.75;
  const cella = tela(512, 256, (x, w, h) => { // mezza cella: angoli smussati, dita sottili, dieci fili
    x.fillStyle = '#4b5462'; x.fillRect(0, 0, w, h); const q = x.createLinearGradient(0, 0, w, h); q.addColorStop(0, '#101c3c'); q.addColorStop(.5, '#0b1430'); q.addColorStop(1, '#0f1a38');
    x.fillStyle = q; x.beginPath(); const m = 5, s = 20; x.moveTo(m + s, m); x.lineTo(w - m - s, m); x.lineTo(w - m, m + s); x.lineTo(w - m, h - m); x.lineTo(m, h - m); x.lineTo(m, m + s); x.closePath(); x.fill();
    x.fillStyle = 'rgba(150,170,205,.09)'; for (let i = 0; i < 52; i++) x.fillRect(m, 9 + i * 4.7, w - 2 * m, 1); x.fillStyle = '#c4ccd6'; for (let i = 0; i < 10; i++) x.fillRect(26 + i * 50.6, m, 1.8, h - m);
  });
  const mCella = P('#ffffff', .25, .32, { map: cella, clearcoat: 1, clearcoatRoughness: .06, envMapIntensity: 1.25 });
  const strato = new T.Group(); strato.position.y = H0; g.add(strato);
  const cg = new T.BoxGeometry(W / 6 - .012, .012, D / 24 - .008), nCol = 6, nR = 24;
  const cornice = (pz, x) => { for (const s of [-1, 1]) { pz.add(MAT.alu, rb(.05, .15, D, .012), [x + s * (W / 2 - .02), 0, 0]); pz.add(MAT.alu, rb(W, .15, .05, .012), [x, 0, s * (D / 2 - .02)]); pz.add(MAT.alu, bx(.09, .012, D - .1), [x + s * (W / 2 - .06), -.07, 0]); } };
  const celle = (padre, x, y) => { const l = [], c = []; for (let i = 0; i < nCol; i++) for (let j = 0; j < nR; j++) { l.push(mtx([x + (i - 2.5) * (W - .12) / 6, y, (j - 11.5) * (D - .16) / 24 + (j < 12 ? -.012 : .012)])); const v = .86 + rnd() * .28; c.push(new T.Color(v, v, v * 1.03)); } const k = molti(padre, mCella, cg, l, c); k.scale.set((W - .12) / W, 1, 1); k.position.x = x * (1 - (W - .12) / W); return k; };
  // moduli interi lungo la fila
  const fissi = new Pezzo(strato); for (let k = 1; k < NM; k++) { cornice(fissi, k * passo); fissi.add(MAT.bianco, bx(W - .06, .012, D - .06), [k * passo, -.012, 0]); celle(strato, k * passo, .012); } fissi.fine();
  { const o = new T.Mesh(new T.BoxGeometry(W - .06, .02, D - .06), vetro); for (let k = 1; k < NM; k++) { const q = o.clone(); q.position.set(k * passo, .045, 0); strato.add(q); } }
  // modulo che si apre
  const L = [0, 1, 2, 3, 4].map(() => new Pezzo(strato));
  L[0].add(MAT.bianco, rb(W - .06, .016, D - .06, .006), [0, -.012, 0]); for (const x of [-.62, 0, .62]) { L[0].add(MAT.nero, rb(.26, .06, .2, .02), [x, -.05, 0]); } L[0].add(MAT.gomma, tubo([[-.62, -.06, .1], [-.72, -.16, .5], [-.5, -.22, 1.1], [-.62, -.2, 1.6]], .018)).add(MAT.gomma, tubo([[.62, -.06, .1], [.74, -.15, .45], [.52, -.24, .9], [.6, -.2, 1.5]], .018)).add(MAT.nero, cy(.035, .2, 16), [-.63, -.2, 1.7], [Z, 0, 0]).add(MAT.nero, cy(.035, .2, 16), [.61, -.2, 1.6], [Z, 0, 0]).fine();
  const eva = P('#dfe8ec', 0, .35, { transparent: true, opacity: .2, side: 2, depthWrite: false });
  L[1].add(eva, bx(W - .08, .008, D - .08)).fine();
  celle(L[2].g, 0, .012); { const r = []; for (const z of [-D / 2 + .05, 0, D / 2 - .05]) r.push([z]); for (const [z] of r) L[2].add(MAT.alu, bx(W - .2, .006, .02), [0, .014, z]); L[2].fine(); }
  L[3].add(vetro, bx(W - .06, .02, D - .06), [0, .045, 0]); for (const s of [-1, 1]) { L[3].add(bordoVetro, bx(W - .06, .022, .012), [0, .045, s * (D / 2 - .03)]); L[3].add(bordoVetro, bx(.012, .022, D - .06), [s * (W / 2 - .03), .045, 0]); } L[3].fine();
  cornice(L[4], 0); L[4].fine();
  // struttura dell'inseguitore
  const st = new Pezzo(g), lun = NM * passo + .6, xc = (NM - 1) * passo / 2; st.add(MAT.zinco, cy(.13, lun, 8), [xc, H0 - .32, 0], [0, 0, Z]);
  for (const x of [-.95, xc + .4, lun - 1.6]) { st.add(MAT.zinco, bx(.2, H0 - .3, .022), [x, (H0 - .3) / 2, .1]).add(MAT.zinco, bx(.2, H0 - .3, .022), [x, (H0 - .3) / 2, -.1]).add(MAT.zinco, bx(.022, H0 - .3, .2), [x, (H0 - .3) / 2, 0]); st.add(MAT.acciaio, new T.TorusGeometry(.19, .045, 12, 40), [x, H0 - .32, 0], [0, Z, 0]); st.add(MAT.acciaio, rb(.26, .06, .5, .02), [x, H0 - .53, 0]); for (const z of [-.18, .18]) st.add(MAT.zinco, cy(.028, .1, 6), [x, H0 - .47, z]); }
  st.add(MAT.scuro, rb(.34, .42, .42, .05), [-.95, H0 - .62, .3]).add(MAT.scuro, cy(.1, .5, 24), [-.95, H0 - .72, .7], [Z, 0, 0]).fine();
  const tr = new Pezzo(strato); for (let k = 0; k < NM; k++) for (const s of [-.78, .78]) tr.add(MAT.zinco, rb(.07, .13, 1.7, .012), [k * passo + s, -.17, 0]); tr.fine();
  // il resto dell'impianto: altri inseguitori, alleggeriti
  const cam2 = cella.clone(); cam2.wrapS = cam2.wrapT = T.RepeatWrapping; cam2.repeat.set(6, 24); cam2.needsUpdate = true; const mLont = P('#ffffff', .25, .32, { map: cam2, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: 1.25 });
  const campo = new T.Group(); g.add(campo); { const un = new Pezzo(null), in2 = new T.Matrix4().makeRotationX(.46).setPosition(0, H0, 0), pz = (mat, geo, p) => { const c = geo.index ? geo.toNonIndexed() : geo.clone(); c.applyMatrix4(mtx(p)).applyMatrix4(in2); un.add(mat, c); };
    for (let k = 0; k < NM; k++) { const x = k * passo; for (const s of [-1, 1]) { pz(MAT.alu, bx(.05, .15, D), [x + s * (W / 2 - .02), 0, 0]); pz(MAT.alu, bx(W, .15, .05), [x, 0, s * (D / 2 - .02)]); } const pl = new T.PlaneGeometry(W - .08, D - .08); pl.rotateX(-Z); pz(mLont, pl, [x, .05, 0]); pz(MAT.scuro, bx(W - .06, .02, D - .06), [x, -.02, 0]); }
    un.add(MAT.zinco, cy(.13, lun, 8), [xc, H0 - .32, 0], [0, 0, Z]); for (const x of [-.95, xc + .4, lun - 1.6]) un.add(MAT.zinco, bx(.2, H0 - .3, .2), [x, (H0 - .3) / 2, 0]);
    const lp = []; for (let f = 0; f < 6; f++) for (let c = 0; c < 5; c++) if (f || c > 0) lp.push(mtx([c * 12.6 + f * 4.4, 0, -f * 8.6])); for (const [mat, l] of un.m) molti(campo, mat, mergeGeometries(l), lp); }
  const alt = [-.62, .28, .78, 1.42, 2.05];
  return { g, base: [4.6, 0, 6, 2], campo, set(e, _, t) { const tilt = .46; strato.rotation.x = tilt; L.forEach((l, i) => { l.g.position.y = alt[i] * ss(i * .06, .72 + i * .07, e) + (i === 0 ? 0 : 0); }); L[0].g.position.y = 0; tr.g.position.y = -.0; fissi.g.position.y = 0; },
    punti: [{ o: L[4].g, p: [-W / 2, .05, D / 2 - .3], it: 'Cornice in alluminio', en: 'Aluminium frame', s: -1 }, { o: L[3].g, p: [-W / 2, .05, D / 2 - .3], it: 'Vetro temperato', en: 'Tempered glass', s: -1 }, { o: L[2].g, p: [-W / 2 + .1, 0, D / 2 - .3], it: 'Celle in silicio', en: 'Silicon cells', s: -1 }, { o: L[0].g, p: [-W / 2 + .05, 0, D / 2 - .3], it: 'Supporto posteriore', en: 'Backsheet', s: -1 }] };
}

/* ================= 2. container batterie ================= */
export function batterie() {
  const g = new T.Group(), W = 6.1, H = 2.75, D = 2.45, y0 = .16, N = 6, pw = (W - .36) / N;
  const f = new Pezzo(g); // telaio, blocchi d'angolo, fondo, retro
  for (const x of [-1, 1]) for (const z of [-1, 1]) { f.add(MAT.vernice, rb(.17, H, .17, .015), [x * (W / 2 - .085), y0 + H / 2, z * (D / 2 - .085)]); for (const y of [0, H - .13]) { f.add(MAT.grigio, rb(.2, .16, .2, .02), [x * (W / 2 - .09), y0 + y + .065, z * (D / 2 - .09)]); f.add(MAT.nero, rb(.09, .06, .012, .005), [x * (W / 2 - .09), y0 + y + .065, z * (D / 2 + .006)]); f.add(MAT.nero, rb(.012, .06, .09, .005), [x * (W / 2 + .006), y0 + y + .065, z * (D / 2 - .09)]); } }
  for (const z of [-1, 1]) f.add(MAT.vernice, rb(W - .3, .17, .12, .015), [0, y0 + .08, z * (D / 2 - .06)]).add(MAT.vernice, rb(W - .3, .13, .12, .015), [0, y0 + H - .065, z * (D / 2 - .06)]);
  for (const x of [-1, 1]) f.add(MAT.vernice, rb(.12, .17, D - .3, .015), [x * (W / 2 - .06), y0 + .08, 0]).add(MAT.vernice, rb(.12, .15, D - .3, .015), [x * (W / 2 - .06), y0 + H - .06, 0]);
  f.add(MAT.vernice, rb(W - .3, .1, .05, .01), [0, y0 + H - .13, D / 2 - .1]).add(MAT.scuro, bx(W - .2, .06, D - .2), [0, y0 + .14, 0]).add(MAT.vernice, lamiera(W - .3, H - .28, 26, .05), [0, y0 + H / 2, -D / 2 + .05]).add(MAT.scuro, lamiera(W - .3, H - .28, 26, .03), [0, y0 + H / 2, -D / 2 + .07]).fine();
  const tetto = new Pezzo(g); tetto.add(MAT.vernice, rb(W - .1, .06, D - .06, .02), [0, y0 + H + .01, 0]).add(MAT.vernice, lamiera(W - .4, D - .3, 24, .035), [0, y0 + H + .042, 0], [-Z, 0, 0]); for (const x of [-1.9, 1.9]) tetto.add(MAT.grigio, rb(.46, .1, .46, .02), [x, y0 + H + .1, 0]).add(MAT.scuro, rb(.36, .02, .36, .01), [x, y0 + H + .155, 0]); tetto.fine();
  const testa = [-1, 1].map(s => { const q = new Pezzo(g), x = s * (W / 2 - .05), r = [0, s * Z, 0]; q.add(MAT.vernice, lamiera(D - .32, H - .28, 9, .05), [x, y0 + H / 2, 0], r);
    if (s > 0) { q.add(MAT.grigio, rb(.24, 1.72, 1.36, .04), [x + .1, y0 + 1.42, 0]); const rg = []; for (const y of [.42, -.42]) { q.add(MAT.nero, cy(.36, .02, 48), [x + .225, y0 + 1.42 + y, 0], [0, 0, Z]); for (let k = 1; k < 7; k++) q.add(MAT.acciaio, new T.TorusGeometry(.055 * k, .006, 6, 40), [x + .245, y0 + 1.42 + y, 0], [0, Z, 0]); for (let k = 0; k < 4; k++) q.add(MAT.acciaio, bx(.008, .7, .012), [x + .247, y0 + 1.42 + y, 0], [k * Math.PI / 4, 0, 0]); } } else { q.add(MAT.scuro, rb(.1, .9, .7, .03), [x - .03, y0 + 1.1, .4]); } return q.fine(); });
  // porte con cerniere vere
  const pg = new RoundedBoxGeometry(pw - .025, H - .34, .06, 2, .015), porte = [];
  for (let i = 0; i < N; i++) { const sx = i % 2 === 0, perno = new T.Group(); perno.position.set(-W / 2 + .18 + (sx ? i : i + 1) * pw, y0 + H / 2 + .02, D / 2 - .02); g.add(perno); const q = new Pezzo(perno), c = (sx ? 1 : -1) * pw / 2, m = sx ? 1 : -1;
    q.add(MAT.vernice, pg, [c, 0, 0]).add(MAT.gomma, rb(pw - .08, H - .42, .02, .008), [c, 0, -.036]);
    for (const y of [.62, -.62]) { q.add(MAT.grigio, rb(pw * .66, .62, .02, .008), [c - m * .06, y, .034]); for (let k = 0; k < 11; k++) q.add(MAT.scuro, bx(pw * .58, .022, .03), [c - m * .06, y - .25 + k * .05, .044], [.55, 0, 0]); }
    for (const y of [.95, 0, -.95]) q.add(MAT.acciaio, cy(.022, .17, 16), [m * .012, y, .035]);
    q.add(MAT.acciaio, cy(.014, H - .5, 12), [c + m * (pw / 2 - .09), 0, .055]).add(MAT.scuro, rb(.05, .24, .035, .012), [c + m * (pw / 2 - .09), -.05, .07]).add(MAT.acciaio, rb(.035, .16, .03, .012), [c + m * (pw / 2 - .09), -.07, .1]); q.fine();
    if (i === 1 || i === 4) decal(perno, triangolo, .17, .17, [c + m * .02, .1, .033]); porte.push([perno, m]); }
  // rack: sei colonne da otto moduli
  const NR = 8, ph = .262, py = y0 + .32, px = i => -W / 2 + .18 + (i + .5) * pw, pd = 1.86, scelto = [4, 4];
  const rk = new Pezzo(g); for (let i = 0; i <= N; i++) for (const z of [-.82, .84]) rk.add(MAT.zinco, rb(.045, H - .42, .05, .006), [-W / 2 + .18 + i * pw, y0 + H / 2, z]); for (let i = 0; i < N; i++) for (let j = 0; j <= NR; j++) rk.add(MAT.zinco, bx(pw - .04, .014, .05), [px(i), py - .125 + j * ph, .84]);
  for (let i = 0; i < N; i++) { rk.add(MAT.blu, cy(.022, H - .5, 14), [px(i) - pw / 2 + .08, y0 + H / 2, .93]).add(MAT.nero, cy(.022, H - .5, 14), [px(i) - pw / 2 + .135, y0 + H / 2, .93]); } rk.add(MAT.acciaio, cy(.05, W - .5, 20), [0, y0 + .25, .95], [0, 0, Z]).fine();
  const parti = new Pezzo(null), corpo = rb(pw - .1, ph - .035, pd, .015); // un modulo, poi ripetuto
  const fr = [[MAT.scuro, corpo, [0, 0, 0]], [MAT.alu, rb(pw - .11, ph - .05, .03, .008), [0, 0, pd / 2 + .01]], [MAT.nero, rb(pw * .3, ph * .42, .012, .005), [.02, 0, pd / 2 + .03]], [MAT.arancio, rb(.075, .06, .07, .014), [pw / 2 - .13, .045, pd / 2 + .05]], [MAT.arancio, rb(.075, .06, .07, .014), [pw / 2 - .13, -.045, pd / 2 + .05]], [MAT.acciaio, tubo([[-.2, -.06, pd / 2 + .02], [-.2, -.06, pd / 2 + .08], [-.2, .06, pd / 2 + .08], [-.2, .06, pd / 2 + .02]], .009, 24, 8), [0, 0, 0]], [MAT.acciaio, cy(.018, .06, 14), [-pw / 2 + .12, .0, pd / 2 + .04], [Z, 0, 0]]];
  const pos = []; for (let i = 0; i < N; i++) for (let j = 0; j < NR; j++) if (!(i === scelto[0] && j === scelto[1])) pos.push([px(i), py + j * ph, 0]);
  const perMat = new Map(); for (const [m, a, p, r] of fr) { const q = new Pezzo(null); q.add(m, a, p, r); perMat.set(m, [...(perMat.get(m) || []), ...q.m.get(m)]); }
  const rg = new T.Group(); g.add(rg); for (const [m, l] of perMat) molti(rg, m, mergeGeometries(l), pos.map(p => mtx(p)));
  const led = molti(rg, MAT.led, bx(.05, .008, .006), pos.map(p => mtx([p[0] + .02, p[1] + .03, pd / 2 + .04])));
  const cavi = new Pezzo(rg); for (let i = 0; i < N; i++) for (let j = 0; j < NR - 1; j++) { if (i === scelto[0] && (j === scelto[1] || j === scelto[1] - 1)) continue; const x = px(i) + pw / 2 - .13, y = py + j * ph; cavi.add(MAT.arancio, tubo([[x, y + .045, pd / 2 + .08], [x + .012, y + .09, pd / 2 + .13], [x + .012, y + .17, pd / 2 + .13], [x, y + ph - .045, pd / 2 + .08]], .012, 18, 8)); } cavi.fine();
  // il modulo scelto: esce, si scoperchia, mostra le celle
  const md = new T.Group(), m0 = new T.Vector3(px(scelto[0]), py + scelto[1] * ph, 0); md.position.copy(m0); g.add(md);
  const mb = new Pezzo(md), hh = ph - .035, ww = pw - .1; mb.add(MAT.alu, rb(ww, .02, pd, .006), [0, -hh / 2 + .01, 0]); for (const s of [-1, 1]) mb.add(MAT.alu, rb(.02, hh, pd, .006), [s * (ww / 2 - .01), 0, 0]); mb.add(MAT.alu, rb(ww, hh, .02, .006), [0, 0, -pd / 2]); fr.slice(1).forEach(q => mb.add(...q)); mb.fine();
  const cop = new Pezzo(md); cop.add(MAT.scuro, rb(ww, .018, pd, .006), [0, hh / 2, 0]); for (let i = 0; i < 9; i++) for (const s of [-1, 1]) cop.add(MAT.acciaio, cy(.011, .012, 6), [s * (ww / 2 - .025), hh / 2 + .012, (i - 4) * .215]); for (let i = 0; i < 5; i++) cop.add(MAT.scuro, rb(ww * .74, .012, .05, .005), [0, hh / 2 + .01, (i - 2) * .32]); cop.fine();
  const cb = new Pezzo(md), cz = 13, cx = 4, dz = (pd - .14) / cz, dx = (ww - .07) / cx, lc = [], lt = [], lb = [], la = []; for (let i = 0; i < cx; i++) for (let j = 0; j < cz; j++) { const x = (i - 1.5) * dx, z = (j - 6) * dz; lc.push(mtx([x, -.005, z])); for (const s of [-1, 1]) lt.push(mtx([x + s * dx * .3, hh / 2 - .03, z])); la.push(mtx([x, hh / 2 - .031, z])); if (j < cz - 1) lb.push(mtx([x + (j % 2 ? 1 : -1) * dx * .3, hh / 2 - .02, z + dz / 2])); }
  molti(cb.g, P('#2b62a8', .1, .34, { clearcoat: .7, clearcoatRoughness: .2 }), rb(dx - .008, hh - .06, dz - .01, .01), lc); molti(cb.g, MAT.acciaio, cy(.017, .02, 18), lt); molti(cb.g, MAT.scuro, cy(.014, .006, 18), la); molti(cb.g, MAT.alu, rb(.05, .008, dz * 1.35, .004), lb);
  let interno = 0; // intensità della luce interna: la lampada vera è una sola, in scena.js
  // neve (solo nel finale)
  const ng = new T.PlaneGeometry(W + .04, D + .02, 90, 36), np = ng.attributes.position; for (let i = 0; i < np.count; i++) { const x = np.getX(i), y = np.getY(i), bordo = Math.min(1, (W / 2 + .02 - Math.abs(x)) * 5, (D / 2 + .01 - Math.abs(y)) * 5); np.setZ(i, Math.sqrt(cl(bordo)) * (.15 + .035 * Math.sin(x * 1.7 + 1) + .03 * Math.sin(y * 3 + x) + .008 * Math.sin(x * 9 + y * 7))); } ng.computeVertexNormals();
  const neve = new T.Mesh(ng, S('#f3f7ff', 0, .85)); neve.rotation.x = -Z; neve.position.y = y0 + H + .03; neve.castShadow = neve.receiveShadow = true; neve.visible = false; g.add(neve);
  const lampada = new T.Group(); g.add(lampada); lampada.visible = false; { const b = new T.Mesh(rb(.34, .1, .12, .04), new T.MeshBasicMaterial({ color: new T.Color('#ffd7a6').multiplyScalar(1.7) })); b.position.set(-1.02, y0 + H - .1, D / 2 + .07); lampada.add(b); const c = new T.Mesh(rb(.4, .05, .17, .02), MAT.scuro); c.position.set(-1.02, y0 + H - .035, D / 2 + .08); lampada.add(c); }
  return { g, base: [W / 2, 0, D / 2, 0], neve, lampada, luceInterna: () => interno, pInt: [0, y0 + H - .35, .9], pLamp: [-1.02, y0 + H - .12, D / 2 + .62], set(e, e2) {
      porte.forEach(([p, m], i) => { p.rotation.y = -m * (i === 0 || i === N - 1 ? 1.95 : 1.5) * ss(i * .05, .55 + i * .05, e); }); tetto.g.position.y = 1.15 * ss(.35, 1, e); tetto.g.position.z = 0; testa.forEach((q, i) => q.g.position.x = (i ? 1 : -1) * .5 * ss(.4, 1, e)); interno = 9 * ss(.05, .6, e);
      const a = ss(0, .5, e2), b = ss(.42, .8, e2), c = ss(.55, 1, e2); md.position.set(m0.x + .25 * a, m0.y + .15 * a, 2.95 * a); cop.g.position.y = .62 * b; cb.g.position.y = .24 * c; },
    punti: [{ o: tetto.g, p: [W / 2 - .7, y0 + H + .05, D / 2], it: 'Copertura', en: 'Roof', max: .25 }, { o: rg, p: [px(5) + .1, py + 5 * ph, pd / 2 + .03], it: 'Rack di moduli', en: 'Module racks', max: .25 }, { o: testa[1].g, p: [W / 2 + .2, y0 + .9, .5], it: 'Raffreddamento', en: 'Cooling', max: .25, pc: 1 },
      { o: cop.g, p: [ww / 2, hh / 2, .4], it: 'Coperchio', en: 'Cover', min: .75 }, { o: cb.g, p: [ww / 2 - .03, 0, .55], it: 'Celle', en: 'Cells', min: .75 }, { o: mb.g, p: [ww / 2 - .1, -.045, pd / 2 + .08], it: 'Connettori di potenza', en: 'Power connectors', min: .75 }] };
}

/* ================= 3. trasformatore in resina ================= */
export function trasformatore() {
  const g = new T.Group(), X = [-1.5, 0, 1.5], y0 = .62, hg = 2.0;
  const lamT = tela(64, 256, (x, w, h) => { x.fillStyle = '#7d8188'; x.fillRect(0, 0, w, h); for (let i = 0; i < 128; i++) { const v = 70 + rnd() * 80 | 0; x.fillStyle = `rgb(${v},${v + 2},${v + 6})`; x.fillRect(0, i * 2, w, 1); } }, { rip: [1, 2] });
  const lam = S('#8e949c', .85, .42, { map: lamT, bumpMap: lamT, bumpScale: .6 }), colonna = (pz, x) => { for (const [a, b] of [[.56, .16], [.5, .3], [.4, .42], [.26, .5]]) pz.add(lam, bx(a, hg + .3, b), [x, y0 + hg / 2 + .1, 0]); };
  const gioco = (pz, y) => { for (const [a, b] of [[.5, .18], [.42, .34], [.28, .46]]) pz.add(lam, rb(3.62, a, b, .008), [0, y, 0]); for (const z of [-1, 1]) { pz.add(MAT.trave, rb(3.9, .3, .05, .01), [0, y, z * .3]).add(MAT.trave, rb(3.9, .04, .14, .01), [0, y + .13, z * .35]).add(MAT.trave, rb(3.9, .04, .14, .01), [0, y - .13, z * .35]); for (const x of [-1.8, -.75, .75, 1.8]) pz.add(MAT.zinco, cy(.045, .07, 6), [x, y, z * .36], [Z, 0, 0]).add(MAT.zinco, cy(.07, .02, 24), [x, y, z * .335], [Z, 0, 0]); } };
  const nu = new Pezzo(g); X.forEach(x => colonna(nu, x)); gioco(nu, y0 - .14); for (const x of [-1.45, 1.45]) { nu.add(MAT.trave, rb(.2, .14, 1.7, .015), [x, .25, 0]); for (const z of [-.66, .66]) nu.add(MAT.acciaio, cy(.12, .09, 32), [x, .12, z], [0, 0, Z]).add(MAT.scuro, rb(.16, .16, .22, .02), [x, .22, z]); } nu.add(MAT.trave, rb(3.9, .12, .12, .015), [0, .3, .55]).add(MAT.trave, rb(3.9, .12, .12, .015), [0, .3, -.55]).fine();
  const su = new Pezzo(g); gioco(su, y0 + hg + .36); for (const x of [-1.75, 1.75]) su.add(MAT.acciaio, new T.TorusGeometry(.09, .025, 12, 28), [x, y0 + hg + .72, .3]); su.fine();
  const giro = (r1, r2, h, r) => { const p = [], q = 7; const arco = (cx, cz, a0) => { for (let i = 0; i <= q; i++) { const a = a0 + i / q * Z; p.push(new T.Vector2(cx + Math.cos(a) * r, cz + Math.sin(a) * r)); } }; arco(r2 - r, -h / 2 + r, -Z); arco(r2 - r, h / 2 - r, 0); arco(r1 + r, h / 2 - r, Z); arco(r1 + r, -h / 2 + r, Math.PI); p.push(p[0].clone()); return new T.LatheGeometry(p, 72); };
  const yc = y0 + hg / 2 + .1, bt = new Pezzo(g); // avvolgimenti interni in lamina di rame
  for (const x of X) { for (let k = 0; k < 7; k++) bt.add(k % 2 ? MAT.rame : MAT.rameOp, new T.CylinderGeometry(.335 + k * .018, .335 + k * .018, hg - .14 - (k % 2) * .02, 72, 1, true), [x, yc, 0]); bt.add(MAT.rame, new T.RingGeometry(.33, .445, 72, 1), [x, yc + hg / 2 - .08, 0], [-Z, 0, 0]); bt.add(MAT.bianco, cy(.45, .05, 72), [x, yc - hg / 2 + .02, 0]); for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; bt.add(MAT.bianco, bx(.03, hg - .2, .02), [x + Math.sin(a) * .465, yc, Math.cos(a) * .465], [0, a, 0]); } } bt.fine();
  const sb = new Pezzo(g); X.forEach((x, i) => { sb.add(MAT.rame, rb(.16, .75, .03, .006), [x + .1, yc + hg / 2 + .26, -.42]).add(MAT.rame, rb(.16, .03, .34, .006), [x + .1, yc + hg / 2 + .63, -.57]); for (const y of [.5, .58]) for (const q of [-.04, .04]) sb.add(MAT.zinco, cy(.016, .05, 6), [x + .1 + q, yc + hg / 2 + y - .12, -.4], [Z, 0, 0]); sb.add(MAT.rame, rb(3.9 - i * .0, .15, .03, .006), [.55, yc + hg / 2 + .72 + (i - 1) * 0, -.62 - i * .16]); sb.add(MAT.rame, rb(.16, .1, .5, .006), [x + .1, yc + hg / 2 + .68, -.78]); }); for (const x of [-.7, 1]) sb.add(MAT.resina, cy(.06, .24, 28, .05), [x, yc + hg / 2 + .52, -.78]).add(MAT.scuro, rb(.1, .04, .6, .01), [x, yc + hg / 2 + .39, -.78]); sb.fine();
  const at = new Pezzo(g), gc = giro(.52, .7, hg - .16, .06); // avvolgimenti esterni in resina
  X.forEach((x, i) => { at.add(MAT.resina, gc, [x, yc, 0]).add(MAT.resina, rb(.42, 1.15, .16, .05), [x, yc, .68]); for (let k = 0; k < 6; k++) { at.add(MAT.ottone, cy(.026, .06, 18), [x + (k % 2 ? .1 : -.1), yc - .32 + k * .125, .78], [Z, 0, 0]).add(MAT.ottone, cy(.036, .02, 6), [x + (k % 2 ? .1 : -.1), yc - .32 + k * .125, .77], [Z, 0, 0]); } at.add(MAT.rame, rb(.26, .045, .012, .005), [x, yc + .0, .81], [0, 0, .55]); for (const y of [.82, -.82]) at.add(MAT.resina, cy(.055, .16, 24, .045), [x, yc + y, .76], [Z, 0, 0]).add(MAT.ottone, cy(.03, .05, 18), [x, yc + y, .86], [Z, 0, 0]); });
  for (let i = 0; i < 2; i++) at.add(MAT.rameOp, tubo([[X[i], yc + .82, .88], [X[i] + .2, yc + .72, .92], [X[i + 1] - .2, yc - .72, .92], [X[i + 1], yc - .82, .88]], .024, 50, 12)); at.add(MAT.rameOp, tubo([[X[2], yc + .82, .88], [X[2], yc + 1.02, .95], [X[1], yc + 1.06, .97], [X[0], yc + 1.02, .95], [X[0] - .55, yc + .7, .92], [X[0] - .55, yc - .7, .92], [X[0], yc - .82, .88]], .024, 90, 12)); at.fine();
  const ds = new Pezzo(g); for (const x of X) for (let k = 0; k < 4; k++) { const a = Math.PI / 4 + k * Z; ds.add(MAT.nero, rb(.14, .1, .2, .02), [x + Math.sin(a) * .58, yc - hg / 2 + .02, Math.cos(a) * .58], [0, a, 0]); } ds.fine();
  const d2 = new Pezzo(g); for (const x of X) for (let k = 0; k < 4; k++) { const a = Math.PI / 4 + k * Z; d2.add(MAT.nero, rb(.14, .1, .2, .02), [x + Math.sin(a) * .58, yc + hg / 2 - .02, Math.cos(a) * .58], [0, a, 0]); } d2.fine();
  decal(su.g, adesivo(['TRASFORMATORE', 'IN RESINA', 'MT / BT'], '#d9dde2'), .52, .26, [0, y0 + hg + .36, .328]);
  return { g, base: [2.1, 0, .9, 0], set(e) { su.g.position.y = 1.75 * ss(.1, .8, e); d2.g.position.y = 1.45 * ss(.1, .85, e); at.g.position.y = 1.0 * ss(.25, 1, e); sb.g.position.y = 1.75 * ss(.1, .8, e); sb.g.position.z = -.25 * ss(.1, .7, e); },
    punti: [{ o: su.g, p: [1.9, y0 + hg + .36, .33], it: 'Nucleo magnetico', en: 'Magnetic core' }, { o: at.g, p: [2.18, yc + .1, .1], it: 'Media tensione', en: 'Medium voltage' }, { o: bt.g, p: [1.95, yc - .55, .1], it: 'Bassa tensione', en: 'Low voltage' }] };
}

/* ================= 4. contatore ================= */
export function contatore() {
  const g = new T.Group(), q = new T.Group(); q.position.set(0, 2.35, 0); g.add(q);
  const forma = (w, h, r) => { const s = new T.Shape(); s.moveTo(-w / 2 + r, -h / 2); s.lineTo(w / 2 - r, -h / 2); s.absarc(w / 2 - r, -h / 2 + r, r, -Z, 0); s.lineTo(w / 2, h / 2 - r); s.absarc(w / 2 - r, h / 2 - r, r, 0, Z); s.lineTo(-w / 2 + r, h / 2); s.absarc(-w / 2 + r, h / 2 - r, r, Z, Math.PI); s.lineTo(-w / 2, -h / 2 + r); s.absarc(-w / 2 + r, -h / 2 + r, r, Math.PI, Z * 3); return s; };
  const ex = (s, d, b = .03) => new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 4, curveSegments: 12 });
  const foro = (s, w, h, r, x, y) => { const f = forma(w, h, r), p = new T.Path(f.getPoints(12).map(v => new T.Vector2(v.x + x, v.y + y))); s.holes.push(p); return s; };
  const plast = P('#dfe2e4', 0, .4, { bumpMap: goccia, bumpScale: .3, clearcoat: .2, clearcoatRoughness: .4 });
  const ba = new Pezzo(q); ba.add(MAT.grigio, ex(forma(2.42, 3.62, .16), .12), [0, 0, -.42]); for (const [x, y] of [[-1, 1.6], [1, 1.6], [-1, -1.6], [1, -1.6]]) ba.add(MAT.zinco, cy(.05, .06, 24), [x, y, -.24], [Z, 0, 0]); ba.add(MAT.grigio, rb(.6, .22, .12, .05), [0, 1.93, -.36]);
  for (let k = 0; k < 11; k++) { const x = -.95 + k * .19; ba.add(MAT.nero, rb(.165, .62, .34, .012), [x, -1.42, -.12]).add(k % 3 === 2 ? MAT.rame : MAT.ottone, cy(.052, .05, 24), [x, -1.28, .06], [Z, 0, 0]).add(MAT.nero, bx(.075, .012, .01), [x, -1.28, .088], [0, 0, .5 + k]).add(k % 3 === 2 ? MAT.rame : MAT.ottone, cy(.052, .05, 24), [x, -1.52, .06], [Z, 0, 0]).add(MAT.nero, bx(.075, .012, .01), [x, -1.52, .088], [0, 0, 1.2 + k * .7]); } ba.fine();
  // scheda elettronica
  const pcbT = tela(512, 640, (x, w, h) => { x.fillStyle = '#0d4a31'; x.fillRect(0, 0, w, h); x.strokeStyle = '#1b7a52'; x.lineWidth = 2; for (let i = 0; i < 150; i++) { let a = Math.round(rnd() * w / 12) * 12, b = Math.round(rnd() * h / 12) * 12; x.beginPath(); x.moveTo(a, b); for (let k = 0; k < 4; k++) { const d = (1 + rnd() * 6 | 0) * 12; k % 2 ? a += rnd() > .5 ? d : -d : b += rnd() > .5 ? d : -d; x.lineTo(a, b); } x.stroke(); x.fillStyle = '#d9b36a'; x.beginPath(); x.arc(a, b, 3.4, 0, 7); x.fill(); } });
  const sc = new Pezzo(q), ps = new T.Mesh(new T.BoxGeometry(2.1, 2.62, .04), [0, 0, 0, 0, 1, 1].map(k => k ? S('#fff', .1, .42, { map: pcbT }) : MAT.verde)); ps.position.set(0, .36, -.1); ps.castShadow = true; sc.g.add(ps);
  const chip = (x, y, w, h, n) => { sc.add(MAT.nero, rb(w, h, .07, .012), [x, y, -.04]); for (let i = 0; i < n; i++) for (const s of [-1, 1]) sc.add(MAT.alu, bx(.05, h / n * .45, .012), [x + s * (w / 2 + .015), y - h / 2 + (i + .5) * h / n, -.07]); };
  chip(-.25, .2, .46, .46, 12); chip(.55, .42, .3, .5, 8); chip(-.78, -.08, .24, .36, 6); chip(.3, -.35, .26, .3, 5); for (let k = 0; k < 3; k++) sc.add(MAT.blu, cy(.12, .3, 32), [-.72 + k * .3, -.62, .06], [Z, 0, 0]).add(MAT.alu, cy(.105, .01, 32), [-.72 + k * .3, -.62, .212], [Z, 0, 0]); for (let k = 0; k < 2; k++) sc.add(MAT.bianco, rb(.36, .28, .26, .02), [.42 + k * .42, -.72, .05]); sc.add(MAT.ottone, cy(.17, .06, 40), [.75, -.12, -.04], [Z, 0, 0]);
  for (let i = 0; i < 46; i++) sc.add([MAT.scuro, MAT.bianco, MAT.rameOp][i % 3], rb(.07, .035, .03, .005), [-.95 + rnd() * 1.9, -.4 + rnd() * 1.4, -.065], [0, 0, rnd() > .5 ? Z : 0]); sc.fine();
  // display a cristalli liquidi
  const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
  const cifra = (x, ox, oy, w, h, d) => { const t = w * .17, sg = { a: [t * .6, 0, w - 1.2 * t, t], d: [t * .6, h - t, w - 1.2 * t, t], g: [t * .6, h / 2 - t / 2, w - 1.2 * t, t], f: [0, t * .6, t, h / 2 - t * .8], b: [w - t, t * .6, t, h / 2 - t * .8], e: [0, h / 2 + t * .2, t, h / 2 - t * .8], c: [w - t, h / 2 + t * .2, t, h / 2 - t * .8] }; for (const k in sg) { x.fillStyle = d !== undefined && SEG[d].includes(k) ? '#141b16' : 'rgba(20,27,22,.055)'; x.fillRect(ox + sg[k][0], oy + sg[k][1], sg[k][2], sg[k][3]); } };
  let val = 0; const disegna = x => { const q = x.createLinearGradient(0, 0, 0, 360); q.addColorStop(0, '#c3d0bd'); q.addColorStop(1, '#aebda8'); x.fillStyle = q; x.fillRect(0, 0, 800, 360); x.fillStyle = '#141b16'; x.font = '600 38px Ar,Arial,sans-serif'; x.fillText('2.8.0', 40, 62); x.font = '700 66px Ar,Arial,sans-serif'; x.fillText('DEMO', 300, 74); x.font = '600 46px Ar,Arial,sans-serif'; x.fillText('kWh', 676, 318); const s = String(Math.floor(val) % 1e6).padStart(6, '0'); for (let i = 0; i < 6; i++) cifra(x, 40 + i * 104, 100, 78, 158, s[i]); x.font = '600 32px Ar,Arial,sans-serif'; x.fillText('L1   L2   L3', 40, 318); };
  const lcd = tela(800, 360, disegna), nm = (lcd.generateMipmaps = false, lcd.minFilter = T.LinearFilter), dp = new Pezzo(q); dp.add(MAT.nero, rb(2.0, 1.02, .1, .03), [0, .92, .08]).fine(); { const o = new T.Mesh(new T.PlaneGeometry(1.84, .83), P('#fff', 0, .2, { map: lcd, emissive: '#fff', emissiveMap: lcd, emissiveIntensity: .32, clearcoat: 1, clearcoatRoughness: .05 })); o.position.set(0, .92, .134); dp.g.add(o); }
  // guscio frontale
  const gu = new Pezzo(q), fs = foro(forma(2.42, 2.9, .16), 1.9, .9, .05, 0, .56); gu.add(plast, ex(fs, .42), [0, .36, -.16]);
  gu.add(MAT.scuro, new T.TorusGeometry(.17, .03, 16, 48), [-.72, -.12, .3]).add(MAT.nero, cy(.14, .03, 40), [-.72, -.12, .29], [Z, 0, 0]).add(MAT.nero, cy(.12, .06, 36), [.72, -.12, .3], [Z, 0, 0]).add(MAT.grigio, cy(.1, .07, 36), [.72, -.12, .315], [Z, 0, 0]).add(MAT.nero, cy(.12, .06, 36), [.36, -.12, .3], [Z, 0, 0]).add(MAT.grigio, cy(.1, .07, 36), [.36, -.12, .315], [Z, 0, 0]); gu.fine();
  decal(gu.g, adesivo(['3×230/400 V', '50 Hz', 'cl. 0,5 S'], '#30353a'), .8, .4, [-.62, -.62, .295]); const ledR = new T.Mesh(cy(.03, .02, 20), MAT.ledR.clone()); ledR.rotation.x = Z; ledR.position.set(-.02, -.12, .3); gu.g.add(ledR);
  const cm = P('#dfe9ee', 0, .06, { transparent: true, opacity: .2, side: 2, depthWrite: false, clearcoat: 1 }), cp = new Pezzo(q); cp.add(cm, ex(forma(2.42, .74, .1), .34, .02), [0, -1.47, -.1]); cp.add(MAT.zinco, cy(.05, .04, 24), [-1.02, -1.47, .28], [Z, 0, 0]).add(MAT.rosso, rb(.12, .2, .04, .02), [1.0, -1.5, .3]).fine();
  // piedistallo, sbarre e trasformatori di corrente
  const pd = new Pezzo(g); pd.add(MAT.scuro, rb(2.6, .1, 1.5, .03), [0, .05, -.5]).add(MAT.zinco, rb(.3, 3.6, .1, .02), [0, 1.9, -.56]).add(MAT.zinco, rb(1.5, .1, .06, .01), [0, 2.9, -.52]);
  [[1.75], [2.45], [3.15]].forEach(([x], i) => { pd.add(MAT.rame, rb(.3, 4.1, .07, .012), [x, 2.05, -.75]); const t = new T.TorusGeometry(.34, .13, 20, 56); pd.add(MAT.nero, t, [x, 2.5 - i * .5, -.75], [Z, 0, 0]).add(MAT.nero, rb(.3, .26, .24, .03), [x, 2.5 - i * .5, -.32]).add(MAT.ottone, cy(.035, .05, 18), [x - .07, 2.5 - i * .5, -.18], [Z, 0, 0]).add(MAT.ottone, cy(.035, .05, 18), [x + .07, 2.5 - i * .5, -.18], [Z, 0, 0]); for (const y of [.5, 3.75]) for (const s of [-.07, .07]) pd.add(MAT.zinco, cy(.028, .05, 6), [x + s, y, -.7], [Z, 0, 0]); pd.add([MAT.nero, MAT.blu, MAT.rosso][i], tubo([[x - .07, 2.5 - i * .5, -.15], [x - .3, 2.2 - i * .4, .0], [1.35, .72 - i * .06, -.1 - i * .05], [.7 - i * .55, .42, -.15], [.66 - i * .57, .62, -.12]], .024, 60, 10)); }); pd.add(MAT.scuro, rb(2.1, .16, .5, .02), [2.45, .12, -.75]).fine();
  let ult = 0;
  return { g, base: [2.7, .7, 1.1, -.3], set(e, _, t) { ba.g.position.z = -.3 * ss(0, .6, e); sc.g.position.z = .42 * ss(.1, .75, e); dp.g.position.z = 1.24 * ss(.15, .85, e); gu.g.position.z = 1.55 * ss(.2, .95, e); cp.g.position.z = 1.05 * ss(.1, .8, e); cp.g.position.y = -.1 * ss(.1, .8, e);
      if (Math.abs(t - ult) > .5) { ult = t; val += 1 + (Math.sin(t) > 0); disegna(lcd.x2d); lcd.needsUpdate = true; ledR.material.color.set((t * 3 | 0) % 2 ? '#ff4a36' : '#3a0d0a'); } },
    punti: [{ o: gu.g, p: [1.2, 1.6, .1], it: 'Involucro sigillato', en: 'Sealed housing' }, { o: dp.g, p: [1.0, .75, .1], it: 'Display, valori dimostrativi', en: 'Display, demo values' }, { o: sc.g, p: [1.05, -.2, -.08], it: 'Scheda di misura', en: 'Metering board' }, { o: pd.g, p: [3.45, 1.5, -.7], it: 'Trasformatori di corrente', en: 'Current transformers', pc: 1 }] };
}

/* ================= 5. cavo di media tensione, a strati ================= */
export function cavo() {
  const g = new T.Group(), a = new T.Group(); a.position.y = 2.1; g.add(a);
  class Elica extends T.Curve { constructor(r, L, giri, f) { super(); Object.assign(this, { r, L, giri, f }); } getPoint(t, o = new T.Vector3()) { const k = this.f + t * this.giri * 6.2832; return o.set((t - .5) * this.L, Math.sin(k) * this.r, Math.cos(k) * this.r); } }
  const cond = new Pezzo(a), rs = .072, L0 = 8.4; let giri = 1; cond.add(MAT.rame, cy(rs, L0, 14), [0, 0, 0], [0, 0, Z]);
  [[6, .145], [12, .287], [18, .43]].forEach(([n, r], k) => { for (let i = 0; i < n; i++) { const f = i / n * 6.2832, c = new Elica(r, L0, (k % 2 ? 1 : -1) * giri, f); cond.add(MAT.rame, new T.TubeGeometry(c, 90, rs, 9)); for (const t of [0, 1]) { const p = c.getPoint(t); cond.add(MAT.rame, new T.CircleGeometry(rs, 12), p.toArray(), [0, t ? Z : -Z, 0]); } } }); cond.fine();
  const guaina = (r1, r2, L, m) => { const p = new Pezzo(a), b = .012; const pr = [[r1, -L / 2], [r2 - b, -L / 2], [r2, -L / 2 + b], [r2, L / 2 - b], [r2 - b, L / 2], [r1, L / 2], [r1, -L / 2]].map(v => new T.Vector2(...v)); const l = new T.LatheGeometry(pr, 96).toNonIndexed(); l.computeVertexNormals(); const nr = new T.LatheGeometry([[r2, -L / 2 + b], [r2, L / 2 - b]].map(v => new T.Vector2(...v)), 96); p.add(m, l, [0, 0, 0], [0, 0, Z]).add(m, nr, [0, 0, 0], [0, 0, Z]); return p.fine(); };
  const semi = S('#111316', .1, .62), xlpe = P('#efeee8', 0, .32, { clearcoat: .6, clearcoatRoughness: .2 }), pvc = P('#a81f18', 0, .42, { clearcoat: .35, clearcoatRoughness: .35, bumpMap: goccia, bumpScale: .25 });
  const iso = [guaina(.505, .56, L0, semi), guaina(.56, .86, L0, xlpe), guaina(.86, .9, L0, semi)];
  const sch = new Pezzo(a); for (let i = 0; i < 44; i++) sch.add(MAT.rameOp, new T.TubeGeometry(new Elica(.93, L0, 1.1, i / 44 * 6.2832), 60, .03, 7)); sch.fine();
  const est = guaina(.965, 1.09, L0, pvc);
  return { g, base: [4, 0, .6, 0], set(e, _, t) { const v = [0, 1.0, 1.35, 2.75, 3.1, 4.35]; [cond, ...iso, sch, est].forEach((p, i) => { p.g.position.x = 1.6 + v[i] * ss(.04 * i, .8 + .04 * i, e); }); a.rotation.x = t * .1; },
    punti: [] };
}
