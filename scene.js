// genoria.it: un impianto fotovoltaico con batterie. Lo scroll muove la camera, il cursore in basso muove l'ora.
const $ = id => document.getElementById(id), root = document.documentElement;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const calm = matchMedia('(prefers-reduced-motion:reduce)');
const IT = () => root.dataset.l === 'it';

function lang(l) {
  root.dataset.l = l; root.lang = l;
  for (const k of ['it', 'en']) $(k).setAttribute('aria-pressed', k === l);
  try { localStorage.setItem('lang', l); } catch {}
}
let saved; try { saved = localStorage.getItem('lang'); } catch {}
lang(saved || ((navigator.language || 'it').startsWith('it') ? 'it' : 'en'));
$('it').onclick = () => { lang('it'); talk(); perf(); }; $('en').onclick = () => { lang('en'); talk(); perf(); };

/* ---------- colori per ora del giorno ---------- */
const HK = [0, 5, 6.4, 8.6, 12.5, 16.5, 19.1, 20.4, 21.6, 24];
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const C = {
  s1: ['#061530', '#0a2348', '#2a68ac', '#2f80d2', '#1f74cf', '#2b7cce', '#2d6fae', '#143e74', '#061530', '#061530'],
  s2: ['#0c2750', '#164272', '#93c3d8', '#8dc5ee', '#79baea', '#8ec4e8', '#a5cbd2', '#3f7896', '#0c2750', '#0c2750'],
  s3: ['#1c426e', '#46768f', '#fdebb9', '#e6f3fa', '#dff0f9', '#eaf3f3', '#ffdf96', '#c9b98a', '#1c426e', '#1c426e'],
  sun: ['#7fa6e0', '#7fa6e0', '#ffd79a', '#fff1d2', '#fffaf0', '#ffedc4', '#ffc067', '#d9a566', '#7fa6e0', '#7fa6e0'],
  amb: ['#1d3a66', '#2a4c78', '#6c93b4', '#86aed2', '#92b8da', '#8bb0cf', '#7797ae', '#3d6287', '#1d3a66', '#1d3a66'],
  fog: ['#19395f', '#3a627f', '#cfdcd4', '#c6e0f0', '#c4e0f2', '#cfe3ea', '#e6d3a6', '#6f8c93', '#19395f', '#19395f'],
  veil: ['#081c3c', '#0b2a4f', '#dbeaf0', '#e3f1fa', '#e1f0fa', '#e6f2f6', '#f8e8bf', '#123a63', '#081c3c', '#081c3c'],
  pow: [.34, .34, .7, .84, .8, .84, .95, .5, .34, .34], night: [1, .85, .1, 0, 0, 0, .15, .75, 1, 1]
};
for (const k in C) if (typeof C[k][0] === 'string') C[k] = C[k].map(hex);
const at = (A, h) => { h = (h % 24 + 24) % 24; let i = 0; while (h >= HK[i + 1]) i++; const t = (h - HK[i]) / (HK[i + 1] - HK[i]); return typeof A[0] === 'number' ? mix(A[i], A[i + 1], t) : A[i].map((v, k) => mix(v, A[i + 1][k], t)); };
const css = c => `rgb(${c.map(v => Math.round(v * 255)).join()})`;

/* ---------- impianto: 10 MWp di pannelli, batteria 5 MW / 20 MWh ---------- */
const PRICE = [92, 85, 88, 113, 100, 53, 34, 47, 100, 152, 141, 109], CAP = 20, EFF = .9; // un valore ogni due ore
const pvEx = (h, w = 0) => { h = (h % 24 + 24) % 24; const f = (a, b, p, e) => h <= a || h >= b ? 0 : p * Math.sin(Math.PI * (h - a) / (b - a)) ** e; return mix(f(5.6, 20.4, 8.9, .62), f(7.9, 16.5, 5.4, .75), w); };
/* nove inverter; tre hanno un'anomalia (simulata). pvEx = produzione attesa, pvAt = reale */
const LOCK = .7, NI = 9;
function sunTilt(h) { const t = clamp((h - 5.6) / 14.8), az = (60 + 240 * t) * Math.PI / 180, el = Math.max(6, 60 * Math.sin(Math.PI * t)) * Math.PI / 180; return Math.atan(Math.sin(az) * Math.cos(el) / Math.sin(el)); }
function fac(k, h, w = 0) {
  const ok = .985 - (k * 7 % 5) * .003;
  if (k === 4) return ok * (1 - .8 * (1 - ss(-.3, 1, Math.cos(LOCK - sunTilt(h)))) / 3 * (1 - w)); // una fila di inseguitori su tre ferma verso est
  if (k === 5) return Math.min(ok, 6.6 / Math.max(.01, pvEx(h, w)));                              // potenza limitata nelle ore centrali
  if (k === 7) return ok * .875;                                                                 // una stringa su otto scollegata
  return ok;
}
const pvAt = (h, w = 0) => { h = (h % 24 + 24) % 24; const e = pvEx(h, w); if (!e) return 0; let s = 0; for (let k = 0; k < NI; k++) s += fac(k, h, w); return e * s / NI; };
function run(plan) { // piano: 0 fermo, 1 carica, 2 scarica
  let e = 0, eur = 0; const soc = [], pow = [], cash = [];
  for (let i = 0; i < 480; i++) {
    const b = i / 40 | 0, q = plan[b]; let p = 0;
    if (q === 1) p = Math.min(5, (CAP - e) / .05); if (q === 2) p = -Math.min(5, e / .05);
    e = clamp(e + p * .05, 0, CAP); eur += p > 0 ? -p * .05 * PRICE[b] / EFF : -p * .05 * PRICE[b];
    soc.push(e / CAP); pow.push(p); cash.push(eur);
  }
  return { soc, pow, cash, eur };
}
const BEST = (() => { let m = [{ v: 0, p: [] }, null, null]; for (let b = 0; b < 12; b++) { const n = [null, null, null], put = (i, v, p) => { if (!n[i] || v > n[i].v + 1e-9) n[i] = { v, p }; }; m.forEach((c, i) => { if (!c) return; put(i, c.v, [...c.p, 0]); if (i < 2) put(i + 1, c.v - 10 * PRICE[b] / EFF, [...c.p, 1]); if (i > 0) put(i - 1, c.v + 10 * PRICE[b], [...c.p, 2]); }); m = n; } return m[0].p; })();
let plan = new Array(12).fill(0), touched = false, sim = run(BEST); const bestEur = run(BEST).eur;
const ix = h => clamp(((h % 24 + 24) % 24) / .05 | 0, 0, 479);

/* ---------- analisi delle prestazioni ---------- */
let sel = 4;
const dayE = (k, real) => { let e = 0; for (let h = 0; h < 24; h += .1) e += pvEx(h) / NI * (real ? fac(k, h) : 1) * .1; return e; };
const EXP = dayE(0, false), ACT = Array.from({ length: NI }, (_, k) => dayE(k, true));
$('inv').innerHTML = ACT.map((a, k) => `<button data-k="${k}" data-low="${a / EXP < .96}"><b>${Math.round(a / EXP * 100)}%</b>0${k + 1}</button>`).join('');
const DIAG = {
  4: [['Al mattino la curva segue l’attesa, nel pomeriggio cala prima. È compatibile con una fila di inseguitori ferma verso est.', 'Prima verifica: angolo degli inseguitori e allarmi dei motori.'], ['The curve tracks expectations in the morning, then falls away in the afternoon. This is consistent with a tracker row stuck facing east.', 'First check: tracker angles and motor alarms.']],
  5: [['Nelle ore centrali la curva si appiattisce. È compatibile con una limitazione di potenza dell’inverter, per esempio per temperatura.', 'Prima verifica: temperature e registro eventi dell’inverter.'], ['The curve flattens around midday. This is consistent with inverter derating, for example due to temperature.', 'First check: inverter temperatures and event log.']],
  7: [['La perdita è proporzionale per tutto il giorno. È compatibile con stringhe scollegate.', 'Prima verifica: correnti di stringa e fusibili.'], ['The loss is proportional all day long. This is consistent with disconnected strings.', 'First check: string currents and fuses.']]
};
function perf() {
  const it = IT(), gap = ACT[sel] - EXP, n = v => v.toFixed(1).replace('-', '−').replace('.', it ? ',' : '.'), d = DIAG[sel], y = v => (98 - v * 92).toFixed(1), top = pvEx(13);
  let e = '', m = 'M0 98';
  for (let i = 0; i <= 120; i++) { const h = 4 + i * .15, v = pvEx(h) / top; e += `${i ? 'L' : 'M'}${i * 4} ${y(v)}`; m += `L${i * 4} ${y(v * fac(sel, h))}`; }
  $('pe').setAttribute('d', e); $('pm').setAttribute('d', m + 'L480 98');
  [...$('inv').children].forEach((b, k) => { b.setAttribute('aria-pressed', k === sel); b.setAttribute('aria-label', `Inverter ${k + 1}, ${Math.round(ACT[k] / EXP * 100)}%`); });
  const t = d ? d[it ? 0 : 1] : it ? ['Produzione in linea con l’attesa.', 'Nessuna verifica necessaria.'] : ['Output in line with expectations.', 'No check needed.'];
  $('diag').innerHTML = `<b>Inverter 0${sel + 1}: ${n(gap)} MWh ${it ? 'al giorno' : 'per day'}</b><p>${t[0]}</p><p>${t[1]}</p>`;
}
$('inv').onclick = e => { const b = e.target.closest('button'); if (b) { sel = +b.dataset.k; perf(); wake(); } };

/* ---------- programma della batteria ---------- */
$('bars').innerHTML = PRICE.map((p, i) => `<button data-b="${i}" data-s="0"><i style="height:${p / 1.6}%"></i></button>`).join('');
const bars = [...$('bars').children], num = v => Math.round(v).toLocaleString(IT() ? 'it-IT' : 'en-GB', { useGrouping: 'always' }) + ' €';
let playing = 0;
function talk() {
  const it = IT(), names = it ? ['ferma', 'carica', 'scarica'] : ['idle', 'charge', 'discharge'];
  bars.forEach((b, i) => { b.dataset.s = plan[i]; b.firstChild.textContent = ['', '+', '−'][plan[i]]; b.setAttribute('aria-label', `${i * 2}:00, ${PRICE[i]} €/MWh, ${names[plan[i]]}`); });
  const e = run(plan).eur, k = Math.round(clamp(e / bestEur, -9, 1) * 100);
  if (!playing) $('money').textContent = num(e);
  $('msg').textContent = !plan.some(Boolean) ? (it ? 'Carica nelle ore a prezzo basso, scarica in quelle a prezzo alto.' : 'Charge when prices are low, discharge when they are high.')
    : e < 0 ? (it ? 'Piano in perdita: la carica costa più di quanto rende la scarica.' : 'This plan loses money: charging costs more than discharging earns.')
    : k >= 100 ? (it ? 'Piano ottimale per questi prezzi.' : 'Optimal plan for these prices.')
    : it ? `Ricavo pari al ${k}% del piano ottimale.` : `Revenue at ${k}% of the optimal plan.`;
}
function setPlan() { touched = true; sim = run(plan); talk(); curve(); wake(); }
$('bars').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; plan[b.dataset.b] = (plan[b.dataset.b] + 1) % 3; setPlan(); });
$('best').onclick = () => { plan = [...BEST]; setPlan(); };
$('clear').onclick = () => { plan.fill(0); setPlan(); };
$('play').onclick = () => { if (!plan.some(Boolean)) plan = [...BEST]; setPlan(); playing = performance.now(); wake(); };

/* ---------- curva in basso ---------- */
let win = 0, curveW = -1;
function curve() {
  let a = 'M0 50', b = '';
  for (let i = 0; i <= 240; i++) { const h = Math.min(23.99, i / 10); a += `L${i * 4} ${(50 - pvAt(h, win) * 4.9).toFixed(1)}`; b += `${i ? 'L' : 'M'}${i * 4} ${(48.5 - sim.soc[ix(h)] * 46).toFixed(1)}`; }
  $('a0').setAttribute('d', a + 'L960 50Z'); $('b1').setAttribute('d', b);
}

/* ---------- scroll e ora ---------- */
const HOURS = [9, 12.4, 14.4, 17.4, 21.8, 34.2];
const secs = [...document.querySelectorAll('section')], cards = secs.map(s => s.firstElementChild);
let tops = [];
const maxY = () => Math.max(1, root.scrollHeight - innerHeight);
const measure = () => { tops = secs.map(s => s.offsetTop); tops[5] = maxY(); };
const progress = () => { let i = 0; while (i < 4 && scrollY >= tops[i + 1]) i++; return clamp(i + (scrollY - tops[i]) / (tops[i + 1] - tops[i]), 0, 5); };
const baseHour = f => { const i = Math.min(4, f | 0); return mix(HOURS[i], HOURS[i + 1], i === 4 ? ss(.02, .55, f - i) : ss(.12, .88, f - i)); };
let off = 0, hour = 9, auto = 0, dirty = true;
const wake = () => { dirty = true; };
for (const e of ['wheel', 'touchstart', 'keydown', 'pointerdown']) addEventListener(e, () => { auto = 0; }, { passive: true });
const goto = i => scrollTo({ top: tops[i], behavior: calm.matches ? 'auto' : 'smooth' });
const menu = o => { $('mb').parentNode.classList.toggle('open', o); $('mb').setAttribute('aria-expanded', o); };
$('mb').onclick = () => menu($('mb').getAttribute('aria-expanded') !== 'true');
addEventListener('pointerdown', e => { if (!e.target.closest?.('header')) menu(false); });
addEventListener('keydown', e => { if (e.key === 'Escape' && $('mb').getAttribute('aria-expanded') === 'true') { menu(false); $('mb').focus(); } });
$('nav').onclick = e => { const b = e.target.closest('button'); if (b) { menu(false); goto(+b.dataset.i); } };
$('go').onclick = () => { if (calm.matches) goto(1); else auto = { t: performance.now(), y: scrollY }; };
$('t').addEventListener('input', e => { playing = 0; const b = baseHour(P0), m = (b % 24 + 24) % 24; off = +e.target.value - m; wake(); });

const stars = $('stars');
function drawStars() {
  const d = Math.min(devicePixelRatio, 2), w = stars.width = innerWidth * d, h = stars.height = innerHeight * d, x = stars.getContext('2d');
  let r = 7; const R = () => (r = r * 16807 % 2147483647) / 2147483647; x.fillStyle = '#fff';
  for (let i = 0; i < 420; i++) { x.globalAlpha = .25 + R() * .75; const s = (R() ** 4 * 1.7 + .5) * d; x.beginPath(); x.arc(R() * w, R() * h * .7, s, 0, 7); x.fill(); }
}
let P0 = 0;
const mw = v => (Math.abs(v) < .05 ? '0' : v.toFixed(1).replace('-', '−').replace('.', IT() ? ',' : '.')) + ' MW';
function page(f) {
  const st = root.style, set = (k, a) => st.setProperty(k, css(at(a, hour))), n = at(C.night, hour), dark = n > .5, m = (hour % 24 + 24) % 24;
  set('--s1', C.s1); set('--s2', C.s2); set('--s3', C.s3); set('--veil', C.veil);
  st.setProperty('--ink', dark ? '#ffffff' : '#0a2540'); st.setProperty('--band', dark ? 'rgba(9,36,67,.992)' : 'rgba(255,255,255,.992)'); st.setProperty('--bink', dark ? '#ffffff' : '#0a2540');
  stars.style.opacity = ss(.55, 1, n); const near = Math.round(f);
  cards.forEach((c, i) => { const o = i === 5 ? ss(4.78, 4.93, f) : 1 - ss(.24, .42, Math.abs(f - i)); c.style.opacity = o; c.style.visibility = o < .01 ? 'hidden' : ''; });
  for (const b of $('nav').children) b.setAttribute('aria-current', +b.dataset.i === near);
  if (Math.abs(win - curveW) > .02 || (win === 1 && curveW !== 1) || (win === 0 && curveW !== 0)) { curveW = win; curve(); }
  const i = ix(m), pv = pvAt(m, win), p = sim.pow[i], mm = Math.round(m * 60) % 1440;
  $('clock').textContent = String(mm / 60 | 0).padStart(2, '0') + ':' + String(mm % 60).padStart(2, '0');
  $('pv').textContent = mw(pv); $('bt').textContent = Math.round(sim.soc[i] * 100) + '%'; $('gr').textContent = mw(pv - p);
  $('dot').style.left = m / .24 + '%'; $('dot').style.top = 100 - pv * 9.8 + '%'; if (document.activeElement !== $('t') || playing) $('t').value = m;
  bars.forEach((b, k) => { b.dataset.now = !!playing && k === (m / 2 | 0); }); if (playing) $('money').textContent = num(sim.cash[i]);
}
talk(); perf(); curve(); measure();

/* ====================================================================== */
let T; try { T = await import('./three.module.min.js'); start(); } catch (e) { console.warn(e); root.classList.add('flat'); }

function start() {
T.ColorManagement.enabled = false;
const small = Math.min(innerWidth, innerHeight) < 600;
const R = new T.WebGLRenderer({ canvas: $('gl'), alpha: true, antialias: true, powerPreference: 'high-performance' });
R.outputColorSpace = T.LinearSRGBColorSpace; R.setClearColor(0, 0);
const scene = new T.Scene(), cam = new T.PerspectiveCamera(45, 1, .3, 5000);

/* ---------- rumore ---------- */
const H = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967295; };
const N = (x, y) => { const i = Math.floor(x), j = Math.floor(y); x -= i; y -= j; x = x * x * (3 - 2 * x); y = y * y * (3 - 2 * y); return mix(mix(H(i, j), H(i + 1, j), x), mix(H(i, j + 1), H(i + 1, j + 1), x), y); };
const fbm = (x, y, o = 4) => { let s = 0, a = .5; while (o--) { s += a * N(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 9.2; a *= .5; } return s; };
const ridge = (x, y, o = 4) => { let s = 0, a = .5; while (o--) { s += a * (1 - Math.abs(2 * N(x, y) - 1)); x = x * 2.1 + 5.3; y = y * 2.1 + 1.7; a *= .5; } return s; };

/* ---------- terreno: s = distanza verso nord (z = -s). Pista 0-640, piana 640-1250, massiccio oltre ---------- */
const L = 640, END = 588;
const F = { x0: -196, x1: 40, s0: 690, s1: 1080, pitch: 9 }; // campo fotovoltaico
const mid = s => 26 * Math.sin(s / 95) * ss(0, 120, s) * (1 - ss(560, 700, s));
const TOW = [[-60, 1920, 74, 120], [92, 1880, 86, 168], [232, 1930, 62, 110], [300, 1960, 34, 70]]; // tre cime
function height(x, s) {
  const p = clamp(s / L), d = Math.abs(x - mid(s));
  let h = s < 0 ? 165 - s * s * .012 : 165 * (1 - p) ** 1.28;
  if (s < 760) {
    h -= ss(9, 110, d) * (1 - ss(30, 190, s)) * (58 + 50 * N(x * .03, s * .03));
    const A = ss(70, 260, s) * (1 - ss(400, 600, s));
    h += ss(15, 165, d) * A * (30 + 62 * ridge(x * .009, s * .009)) * .8;
    h += (fbm(x * .05, s * .05, 3) - .44) * 8 * ss(11, 41, d) * (1 - ss(540, 660, s));
  }
  const far = ss(215 + s * .06, 640 + s * .25, Math.abs(x)) * ss(380, 760, s) * (1 - ss(1250, 1500, s));
  if (far > 0) h += far * 230 * ridge(x * .0035 + 3, s * .0035);
  if (s > 1200) {
    const w = ss(1200, 1750, s), r = ridge(x * .0021 + 8.2, s * .0021 + 1.3, 5), q = fbm(x * .012, s * .012, 4);
    h += w * 190 * r;
    const wall = r + (q - .47) * .34;
    h += w * (125 * ss(.6, .66, wall) + 80 * ss(.70, .74, wall)) * (.55 + .7 * N(x * .02, s * .01));
    for (const [tx, tz, tr, th] of TOW) {
      const dd = Math.hypot((x - tx) * (1 + .25 * (q - .5)), (s - tz) * .8) + (q - .47) * 60 + (N(x * .06, s * .03) - .5) * 16;
      h += th * (.34 * (1 - ss(tr * .7, tr * 2.6, dd)) + .66 * (1 - ss(tr * .62, tr * .8, dd)) * (.8 + .32 * N(x * .045 + tx, s * .045)));
    }
  }
  return h;
}
const nx = small ? 270 : 400, ns = small ? 380 : 560, near = small ? 240 : 360;
const rowS = j => j <= near ? -44 + 764 * j / near : 720 + 1780 * ((j - near) / (ns - near)) ** 1.12;
const halfW = s => 260 + Math.max(0, s + 44) * .98;
const cnt = (nx + 1) * (ns + 1), P = new Float32Array(cnt * 3), D = new Float32Array(cnt);
for (let j = 0, k = 0; j <= ns; j++) {
  const s = rowS(j), w = halfW(s), warp = clamp(1 - s / 1100) * .72;
  for (let i = 0; i <= nx; i++, k++) { const u = i / nx * 2 - 1, x = w * (u * (1 - warp) + u * u * u * warp) + (s < 700 ? mid(s) : 0); P[k * 3] = x; P[k * 3 + 1] = height(x, s); P[k * 3 + 2] = -s; D[k] = x - mid(s); }
}
const I = new Uint32Array(nx * ns * 6);
for (let j = 0, q = 0; j < ns; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, c = a + nx + 1; I.set([a, a + 1, c, a + 1, c + 1, c], q); q += 6; }
const G = new T.BufferGeometry();
G.setAttribute('position', new T.BufferAttribute(P, 3)); G.setAttribute('aD', new T.BufferAttribute(D, 1)); G.setIndex(new T.BufferAttribute(I, 1)); G.computeVertexNormals();

/* il sole vero: nasce a nord-est (destra), a mezzogiorno è alle spalle di chi guarda, tramonta a nord-ovest */
const rad = Math.PI / 180;
function sunDir(h, w) {
  h = (h % 24 + 24) % 24; const f = (a, b, az0, m) => { const t = clamp((h - a) / (b - a)); return [az0 + (360 - 2 * az0) * t, m * Math.sin(Math.PI * t)]; };
  const A = f(5.6, 20.4, 60, 60), B = f(7.9, 16.5, 122, 21), az = mix(A[0], B[0], w) * rad, el = Math.max(6, mix(A[1], B[1], w)) * rad;
  return new T.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
}
const SH = [6.6, 9.4, 13, 16.6, 19.4], MOON = new T.Vector3(.5, .6, .62).normalize();
const gw = 420, gh = 420, Hm = new Float32Array(gw * gh), X0 = -1500, XS = 3000, S0 = -60, SS = 2600;
for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) Hm[j * gw + i] = height(X0 + XS * i / (gw - 1), S0 + SS * j / (gh - 1));
const look = (x, z) => { const i = (x - X0) / XS * (gw - 1) | 0, j = (-z - S0) / SS * (gh - 1) | 0; return i < 0 || j < 0 || i >= gw || j >= gh ? -1e3 : Hm[j * gw + i]; };
const Sh = [new Float32Array(cnt * 4), new Float32Array(cnt)];
SH.forEach((h, m) => {
  const d = sunDir(h, 0);
  for (let k = 0; k < cnt; k++) {
    const x = P[k * 3], y = P[k * 3 + 1], z = P[k * 3 + 2]; let v = 1;
    for (let q = 1, t = 14; q < 17; q++, t *= 1.27) { const c = (y + d.y * t + 2.5 - look(x + d.x * t, z + d.z * t)) / (t * .07 + 2); if (c < v) { v = c; if (v <= 0) break; } }
    v = clamp(v); if (m < 4) Sh[0][k * 4 + m] = v; else Sh[1][k] = v;
  }
});
G.setAttribute('aS', new T.BufferAttribute(Sh[0], 4)); G.setAttribute('aS5', new T.BufferAttribute(Sh[1], 1));

const V3 = () => ({ value: new T.Vector3() });
const U = { uSun: V3(), uSunC: V3(), uAmb: V3(), uFog: V3(), uW: { value: new T.Vector4() }, uW5: { value: 0 }, uNight: { value: 0 }, uWin: { value: 0 }, uTilt: { value: 0 }, uTime: { value: 0 } };
const NOISE = `float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return s/.9375;}`;
const FOG = `float dd=length(vW-cameraPosition);float fg=1.-exp(-pow(dd/2500.,1.5));fg=clamp(fg+(1.-exp(-dd/1700.))*.45*exp(-max(vW.y,0.)/70.),0.,.9);c=mix(c,uFog,fg);c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,.8);`;
const HEAD = `precision highp float;uniform vec3 uSun,uSunC,uAmb,uFog;uniform float uNight,uWin,uTilt,uTime;varying vec3 vW,vN;`;
const terr = new T.ShaderMaterial({ uniforms: U,
  vertexShader: `attribute vec4 aS;attribute float aS5,aD;uniform vec4 uW;uniform float uW5;varying vec3 vW,vN;varying float vS,vD;
  void main(){vW=position;vN=normal;vD=aD;vS=dot(aS,uW)+aS5*uW5;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
  fragmentShader: HEAD + `varying float vS,vD;` + NOISE + `
  void main(){vec3 n=normalize(vN);float dc=length(vW-cameraPosition);
    float s=-vW.z,far=smoothstep(900.,1500.,s);
    float a=vn(vW.xz*.35+vW.y*.2),b=vn(vW.xz*mix(1.6,.09,far)),k=fb(vec2(vW.x*.8+vW.z*.6,vW.y*.55)*mix(.22,.055,far)),big=fb(vW.xz*.018);
    float st=n.y+(k-.5)*mix(.30,.24,far)+(a-.5)*.06;
    float soft=smoothstep(mix(.62,.55,far),mix(.67,.63,far),st);
    float line=mix(300.,-130.,uWin)+(big-.5)*150.;
    float cover=smoothstep(line,line+26.,vW.y);
    float snow=soft*cover;
    float band=vn(vec2(vW.y*mix(.8,.085,far)+vn(vW.xz*.01)*mix(.6,3.,far),s*.002));
    vec3 rock=mix(vec3(.43,.43,.44),vec3(.84,.81,.75),band*mix(.42,.75,far)+k*mix(.5,.3,far));
    float k2=fb(vec2(vW.x*.7-vW.z*.8,vW.y*.35)*mix(1.1,.12,far));rock*=.45+1.05*k2;
    float gfine=vn(vW.xz*3.1)*.6+vn(vW.xz*9.3)*.4;
    vec3 grass=mix(vec3(.27,.39,.19),vec3(.47,.55,.28),big*.9+(a-.5)*.35);
    grass*=mix(1.,.72+.56*gfine,smoothstep(150.,10.,dc));
    grass=mix(grass,vec3(.56,.55,.40),smoothstep(110.,230.,vW.y+(k-.5)*60.));
    // piana: strade in ghiaia e piazzole
    float inF=step(${F.x0 - 4}.,vW.x)*step(vW.x,${F.x1 + 4}.)*smoothstep(${F.s0 - 6}.,${F.s0 - 3}.,s)*smoothstep(${F.s1 + 6}.,${F.s1 + 3}.,s);
    float road=smoothstep(4.2,3.2,abs(vW.x-56.))*step(640.,s)*step(s,1110.);
    road=max(road,smoothstep(4.2,3.2,abs(s-678.))*step(-200.,vW.x)*step(vW.x,190.));
    float pad=smoothstep(1.,0.,max(abs(vW.x-108.)-44.,abs(s-733.)-33.));
    vec3 gravel=vec3(.66,.64,.59)*(.86+.28*gfine);
    vec3 ground=mix(grass,gravel,max(road*.9,pad));
    vec3 alb=mix(rock,ground,soft*(1.-smoothstep(1250.,1650.,s)*.55));
    alb=mix(alb,vec3(.95,.965,1.)*mix(1.,.9,max(road,pad)*.8),snow);
    vec3 bump=vec3(a-.5,0.,b-.5)*mix(.14,.55,1.-soft)*smoothstep(260.,20.,dc);
    bump.xz+=vec2(k-.5,b-.5)*far*mix(.25,.8,1.-soft);
    n=normalize(n+bump);
    float piste=smoothstep(13.,10.5,abs(vD))*step(0.,s)*(1.-smoothstep(590.,625.,s))*snow;
    float fw=fwidth(vD*4.);n=normalize(n+vec3(sin(vD*12.566)*clamp(1.-fw*2.2,0.,1.)*piste*.10,0.,0.));
    float sh=vS;
    // ombra delle file di pannelli, calcolata dal sole e dall'inclinazione
    float sr=uSun.x/max(uSun.y,.12),sz=uSun.z/max(uSun.y,.12);float hw=min(2.1*abs(cos(uTilt)+sin(uTilt)*sr),4.4);
    float px=mod(vW.x+sr*2.8-(${F.x0}.)+4.5,9.)-4.5;float row=smoothstep(hw+.25,hw-.25,abs(px));
    float ps=mod(s-sz*2.8-(${F.s0}.),44.);row*=step(ps,40.);
    float mx=mix(row,min(1.,hw/4.5),smoothstep(260.,900.,dc));
    sh*=1.-inF*mx*.72;
    float cl=smoothstep(.56,.74,fb(vW.xz*.0021+vec2(uTime*.006,uTime*.002)));sh*=1.-cl*.38*(1.-uNight);
    float df=max(dot(n,uSun),0.);
    vec3 c=alb*(uAmb*(.62+.38*n.y)+uSunC*(df*sh*1.02+snow*.04));
    vec2 v=(vW.xz-vec2(-20.,-1185.))/vec2(125.,75.),y=(vW.xz-vec2(108.,-733.))/vec2(52.,40.);
    c+=uNight*uNight*alb*(vec3(1.,.66,.3)*exp(-dot(v,v)*1.5)+vec3(.75,.9,1.)*.75*exp(-dot(y,y)*1.7));
    ${FOG} gl_FragColor=vec4(c,1.);}` });
const land = new T.Mesh(G, terr); land.frustumCulled = false; scene.add(land);

/* ---------- materiale per gli oggetti ---------- */
const obj = (color, o = {}) => new T.ShaderMaterial({ uniforms: { ...U, uC: { value: new T.Vector3(...hex(color)) }, uE: { value: o.glow || 0 } }, side: o.two ? 2 : 0, transparent: !!o.fade, defines: o.defs || {},
  vertexShader: `uniform float uTilt;varying vec3 vW,vN,vC;varying vec2 vU;
  #ifdef PANEL
  attribute float aK;uniform float uWin;
  #endif
  void main(){mat4 m=modelMatrix;vC=vec3(1.);
  #ifdef USE_INSTANCING
  m=m*instanceMatrix;
  #endif
  #ifdef USE_INSTANCING_COLOR
  vC=instanceColor;
  #endif
  vU=uv;vec3 sc=vec3(length(m[0].xyz),length(m[1].xyz),length(m[2].xyz));vec4 w=m*vec4(position,1.);vN=mat3(m)*(normal/(sc*sc));
  #ifdef PANEL
  vec3 l=position*sc;float tl=mix(uTilt,.7,aK*(1.-uWin)),ca=cos(tl),sa=sin(tl);mat3 r=mat3(ca,-sa,0.,sa,ca,0.,0.,0.,1.);w=vec4(m[3].xyz+r*l,1.);vN=r*normal;
  #endif
  vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader: HEAD + `uniform vec3 uC;uniform float uE;varying vec3 vC;varying vec2 vU;` + NOISE + `void main(){vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;vec3 al=uC*vC;float extra=0.;
  #ifdef TREE
  al=mix(al,vec3(.93,.96,1.),uWin*smoothstep(.30,.60,vn(vW.xz*1.3+vW.y*.9)*.42+n.y*.62));
  #endif
  #ifdef PANEL
  float dq=length(vW-cameraPosition);vec2 g2=vU*vec2(12.,216.);vec2 q=abs(fract(g2)-.5);float ln=smoothstep(.44,.48,max(q.x,q.y));vec2 q2=abs(fract(vU*vec2(2.,36.))-.5);float fr=smoothstep(.47,.485,max(q2.x,q2.y));
  float up=step(0.,n.y);al=mix(vec3(.62,.66,.70),al,up);al=mix(al,vec3(.42,.52,.72),ln*.38*up*smoothstep(45.,8.,dq));al=mix(al,vec3(.82,.86,.9),fr*up*smoothstep(420.,40.,dq));
  vec3 rf=reflect(normalize(vW-cameraPosition),n);extra=up*(pow(max(dot(rf,uSun),0.),60.)*1.3);al=mix(al,uFog,up*.30*pow(1.-max(dot(n,normalize(cameraPosition-vW)),0.),3.));
  #endif
  vec3 c=al*(uAmb*(.66+.34*n.y)+uSunC*(max(dot(n,uSun),0.)*.85+.12))+extra*uSunC;c=mix(c,uC*vC,uE);
  #ifdef ROOF
  c=mix(c,vec3(.93,.96,1.)*(uAmb*.95+uSunC*(max(dot(n,uSun),0.)*.8+.1)),uWin*step(.1,n.y));
  #endif
  #ifdef COOL
  c+=uNight*uNight*al*vec3(.75,.9,1.)*.5;
  #endif
  #ifdef WARM
  c+=uNight*uNight*al*vec3(1.,.6,.3)*.5;
  #endif
  ${FOG} gl_FragColor=vec4(c,1.);}` });
const M4 = new T.Matrix4(), Q = new T.Quaternion(), Eu = new T.Euler(), VP = new T.Vector3(), VS = new T.Vector3();
const place = (list, geo, mat, cols) => { const m = new T.InstancedMesh(geo, mat, list.length); list.forEach((o, i) => { m.setMatrixAt(i, M4.compose(VP.set(o[0], o[1], o[2]), Q.setFromEuler(Eu.set(o[6] || 0, o[7] || 0, 0, 'YXZ')), VS.set(o[3], o[4], o[5]))); if (cols) m.setColorAt(i, new T.Color().fromArray(cols[i])); }); m.frustumCulled = false; scene.add(m); return m; };
let sd = 11; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647;
const box = new T.BoxGeometry(1, 1, 1);

/* alberi */
{
  const one = [[0, 1, 1], [.28, .78, .78], [.52, .52, .55]], pos = [], nor = [], uv = [];
  for (const [y, r, h] of one) { const c = new T.ConeGeometry(r * .3, h * .5, 7, 1, true).toNonIndexed(); c.translate(0, y + h * .25, 0); pos.push(...c.attributes.position.array); nor.push(...c.attributes.normal.array); uv.push(...c.attributes.uv.array); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  const t = [], c = [], want = small ? 2200 : 5200;
  for (let i = 0; i < want * 9 && t.length < want; i++) {
    const s = 150 + rnd() ** .7 * 1350, x = (rnd() * 2 - 1) * (80 + s * .62) + mid(Math.min(s, 700)), d = Math.abs(x - mid(s));
    if (s < 660 && d < 17 + rnd() * 12) continue;
    if (s > 560 && s < 1290 && x > -216 && x < 212) continue;
    if (fbm(x * .018, s * .018, 2) < .34 + .16 * (1 - ss(170, 330, s))) continue;
    const y = height(x, s); if (Math.abs(height(x + 3, s) - y) > 4.6 || y > 170) continue;
    const h = 6 + rnd() * 8; t.push([x, y - .4, -s, h, h, h, 0, rnd() * 6]); const v = .75 + rnd() * .6; c.push([v, v, v * .9]);
  }
  place(t, g, obj('#24502f', { defs: { TREE: 1 } }), c);
}
let panMesh, panInv, hot = -1;
/* inseguitori: ruotano nello shader seguendo il sole */
{
  const pan = [], tube = [], leg = [];
  for (let x = F.x0; x <= F.x1; x += F.pitch) for (let s = F.s0; s + 40 <= F.s1 + 6; s += 44) { pan.push([x, 2.8, -s - 20, 4.2, .1, 40]); tube.push([x, 2.68, -s - 20, .2, .2, 40.6]); for (let k = 0; k < 5; k++) leg.push([x, 1.3, -s - 2 - k * 9, .2, 2.8, .26]); }
  const pb = box.clone(); pb.setAttribute('aK', new T.InstancedBufferAttribute(new Float32Array(pan.map(p => Math.round((p[0] - F.x0) / F.pitch) === 13 ? 1 : 0)), 1)); // fila ferma dell'inverter 05
  panMesh = place(pan, pb, obj('#102a63', { defs: { PANEL: 1 } }), pan.map(() => [1, 1, 1])); panInv = pan.map(p => Math.round((p[0] - F.x0) / F.pitch) / 3 | 0); place(tube, box, obj('#a9b4bf')); place(leg, box, obj('#a9b4bf'));
  // recinzione
  const po = [], ra = [], fx0 = -206, fx1 = 50, fs0 = 684, fs1 = 1092;
  for (let x = fx0; x <= fx1; x += 8) for (const s of [fs0, fs1]) po.push([x, 1.1, -s, .12, 2.2, .12]);
  for (let s = fs0; s <= fs1; s += 8) for (const x of [fx0, fx1]) po.push([x, 1.1, -s, .12, 2.2, .12]);
  for (const y of [.7, 1.4, 2.1]) { for (const s of [fs0, fs1]) ra.push([(fx0 + fx1) / 2, y, -s, fx1 - fx0, .05, .05]); for (const x of [fx0, fx1]) ra.push([x, y, -(fs0 + fs1) / 2, .05, .05, fs1 - fs0]); }
  place(po, box, obj('#7f8d92')); place(ra, box, obj('#7f8d92'));
}
/* batterie: otto container, il primo si apre */
const HB = { x: 92, z: -718 }, mods = [], doors = []; let modMesh;
const led = obj('#25d07f', { glow: 1 }), leds = [];
{
  const b = [], tr = [];
  for (let r = 0; r < 4; r++) for (let q = 0; q < 2; q++) {
    const x = 92 + q * 29, s = 718 + r * 12.5; if (!r && !q) continue;
    b.push([x, 3, -s, 20, 5, 6]); tr.push([x, .35, -s, 20.4, .6, 6.4], [x, 5.7, -s, 20.3, .35, 6.3]);
    for (let k = 0; k < 9; k++) tr.push([x - 8.8 + k * 2.2, 2.9, -s + 3.02, .12, 4.4, .08]);
    if (q) { const l = new T.Mesh(box, led); l.userData = [x - 9, 4.9, -s + 3.12]; scene.add(l); leds.push(l); }
  }
  // container aperto: guscio, rack, moduli
  const { x, z } = HB, shell = [[x, 3, z - 2.85, 20, 5, .3], [x - 9.85, 3, z, .3, 5, 6], [x + 9.85, 3, z, .3, 5, 6], [x, 5.6, z, 20, .3, 6], [x, .55, z, 20, .3, 6]];
  place(shell, box, obj('#f3f6f8')); tr.push([x, .2, z, 20.4, .5, 6.4], [x, 5.85, z, 20.3, .25, 6.3]);
  const rack = []; for (let r = 0; r <= 8; r++) rack.push([x - 9.2 + r * 2.3, 3, z + .2, .14, 4.7, 3.4]); rack.push([x, 3, z - 1.4, 18.6, 4.8, .2]);
  place(rack, box, obj('#26364a'));
  for (let r = 0; r < 8; r++) for (let m = 0; m < 9; m++) mods.push([x - 8.05 + r * 2.3, .98 + m * .5, z + .3, 2, .4, 3]);
  modMesh = place(mods, box, obj('#ffffff', { glow: .72 }), mods.map(() => [.2, .3, .4]));
  const bolt = []; for (const [a, h, v] of mods) for (const q of [-.7, .7]) bolt.push([a + q, h, z + 1.84, .14, .14, .1]); place(bolt, box, obj('#0e1a2a'));
  const dm = obj('#f3f6f8'), dk = obj('#8d9aa8'), hg = obj('#ffc629', { glow: .5 });
  for (let i = 0; i < 8; i++) { const L = i % 2 === 0, g = new T.Group(), d = new T.Mesh(box, dm), h = new T.Mesh(box, dk); g.position.set(x - 10 + (L ? i : i + 1) * 2.5, 3, z + 3.0); d.scale.set(2.42, 4.7, .14); d.position.x = L ? 1.25 : -1.25; h.scale.set(.1, 1.5, .12); h.position.set(L ? 2.2 : -2.2, -.2, .12); g.add(d, h); if (i === 0) { const w = new T.Mesh(box, hg); w.scale.set(.8, .8, .04); w.position.set(1.25, 1.3, .09); w.rotation.z = Math.PI / 4; g.add(w); } scene.add(g); doors.push([g, L ? 1 : -1]); }
  place(b, box, obj('#f3f6f8', { defs: { COOL: 1 } })); place(tr, box, obj('#93a1ae'));
  // inverter, trasformatore, cabina
  const wb = [[72, 2, -760, 5, 4, 8], [72, 2, -748, 5, 4, 8], [150, 2.6, -752, 9, 5.2, 7]], gr = [[150, 2.4, -722, 7, 4.2, 5]]; for (let k = 0; k < 7; k++) gr.push([146.8 + k * 1.07, 2.3, -718.9, .3, 3.6, 1.4]);
  for (const q of [-2, 0, 2]) gr.push([150 + q, 5.3, -722, .5, 2, .5]);
  place(wb, box, obj('#e8ecea', { defs: { COOL: 1 } })); place(gr, box, obj('#6f8a80'));
}
/* flussi di energia a terra */
const flows = [];
{
  const line = (pts, col, w = 1) => {
    const v = [], u = [], ix = []; let L = 0, n = 0; const q = pts.map(p => new T.Vector2(...p));
    for (let i = 0; i < q.length - 1; i++) { const d = q[i + 1].clone().sub(q[i]), l = d.length(); d.normalize(); const nx = d.y * w, ny = -d.x * w, e = w; for (const [p, k, a] of [[q[i], -e, L], [q[i + 1], e, L + l]]) { const X = p.x + d.x * k, S = p.y + d.y * k; v.push(X + nx, .5, -(S + ny), X - nx, .5, -(S - ny)); u.push(a, 1, a, -1); } ix.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); n += 4; L += l; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setIndex(ix);
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: 2, uniforms: { uT: { value: 0 }, uP: { value: 1 }, uK: { value: new T.Vector3(...hex(col)) } },
      vertexShader: `varying vec2 vU;varying float vD;void main(){vU=uv;vec4 p=viewMatrix*vec4(position,1.);vD=-p.z;gl_Position=projectionMatrix*p;}`,
      fragmentShader: `varying vec2 vU;varying float vD;uniform float uT,uP;uniform vec3 uK;void main(){float e=1.-abs(vU.y);float f=fract(vU.x/14.-uT);float d=smoothstep(0.,.55,f)*smoothstep(1.,.86,f);float a=smoothstep(0.,.35,e)*(.28+.72*d)*uP;gl_FragColor=vec4(mix(uK,vec3(1.),d*smoothstep(.45,1.,e)*.35),a*.8);}` });
    const o = new T.Mesh(g, m); o.renderOrder = 2; o.frustumCulled = false; scene.add(o); flows.push(m); return m;
  };
  line([[-196, 686.6], [66, 686.6], [66, 700]], '#ffc629', .95);   // dai pannelli al nodo
  line([[-79, 1086], [-79, 688]], '#ffc629', .01);
  line([[66, 700], [66, 709], [106.5, 709], [106.5, 762]], '#25d07f', .95); // nodo e batterie
  line([[66, 700], [138, 700], [138, 737], [150, 737], [150, 746]], '#39b6ff', .95); // verso la rete
}
/* tralicci e cavi fino al paese */
{
  const bars = [], pts = [[168, 752], [186, 880], [178, 1010], [120, 1120]].map(([x, s]) => [x, height(x, s), -s]);
  const seg = (a, b, w = .22) => { const v = new T.Vector3().subVectors(b, a), l = v.length(); bars.push(new T.Matrix4().compose(a.clone().addScaledVector(v, .5), new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize()), new T.Vector3(w, l, w))); };
  const p3 = (o, x, y, z = 0) => new T.Vector3(o[0] + x, o[1] + y, o[2] + z), wires = [];
  for (const o of pts) {
    for (const a of [-1, 1]) for (const b of [-1, 1]) { seg(p3(o, a * 1.9, -1, b * 1.9), p3(o, a * .5, 17, b * .5)); seg(p3(o, a * .5, 17, b * .5), p3(o, 0, 23)); }
    for (let k = 0; k < 4; k++) { const y0 = k * 4.4, y1 = y0 + 4.4, w0 = 1.8 - y0 * .08, w1 = 1.8 - y1 * .08; for (const b of [-1, 1]) { seg(p3(o, -w0, y0, b * w0), p3(o, w1, y1, b * w1), .13); seg(p3(o, w0, y0, b * w0), p3(o, -w1, y1, b * w1), .13); } }
    for (const y of [15.5, 19]) seg(p3(o, -4.4, y), p3(o, 4.4, y), .24);
  }
  const m = new T.InstancedMesh(box, obj('#64727f'), bars.length); bars.forEach((b, i) => m.setMatrixAt(i, b)); m.frustumCulled = false; scene.add(m);
  for (let i = 0; i < 3; i++) for (const y of [15, 18.5]) for (const x of [-4.2, 4.2]) for (let q = 0; q < 14; q++) { const f = t => { const a = pts[i], b = pts[i + 1]; return [mix(a[0], b[0], t) + x, mix(a[1], b[1], t) + y - 22 * t * (1 - t), mix(a[2], b[2], t)]; }; wires.push(...f(q / 14), ...f((q + 1) / 14)); }
  const wg = new T.BufferGeometry(); wg.setAttribute('position', new T.Float32BufferAttribute(wires, 3)); wg.setAttribute('normal', new T.Float32BufferAttribute(wires.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); wg.setAttribute('uv', new T.Float32BufferAttribute(new Array(wires.length / 3 * 2).fill(0), 2));
  scene.add(new T.LineSegments(wg, obj('#4b5666')));
}
/* paese */
const winMat = obj('#ffcf7d', { glow: 0 });
{
  const roof = new T.BufferGeometry(); { const v = [[-.5, 0, .5], [.5, 0, .5], [.5, 0, -.5], [-.5, 0, -.5], [0, 1, .5], [0, 1, -.5]], f = [[0, 1, 4], [2, 3, 5], [1, 2, 5], [1, 5, 4], [3, 0, 4], [3, 4, 5]]; const a = []; f.forEach(t => t.forEach(i => a.push(...v[i]))); roof.setAttribute('position', new T.Float32BufferAttribute(a, 3)); roof.computeVertexNormals(); roof.setAttribute('uv', new T.Float32BufferAttribute(new Array(36).fill(0), 2)); }
  const w = [], wo = [], ro = [], win = [], wc = [], put = [];
  for (let i = 0; i < 1400 && w.length < 58; i++) {
    const s = 1118 + rnd() * 165, x = -150 + rnd() * 250, a = 7 + rnd() * 5, h = 4 + rnd() * 4, dz = 8 + rnd() * 5;
    if (Math.abs(x + 12) < 12 && Math.abs(s - 1172) < 14) continue;
    if (put.some(o => Math.hypot(o[0] - x, (o[1] - s) * .9) < 14.5)) continue; put.push([x, s]);
    const y = height(x, s) - .5, r = (rnd() - .5) * .5; w.push([x, y + h / 2, -s, a, h, dz, 0, r]); wo.push([x, y + h + .9, -s, a + .3, 2, dz + .3, 0, r]); ro.push([x, y + h + 1.6, -s, a + 2.4, 3.6, dz + 2.6, 0, r]); const c = .88 + rnd() * .14; wc.push([c, c * .97, c * .91]);
    for (let fl = 0; fl < (h > 5.5 ? 2 : 1); fl++) for (let k = -1; k < 2; k++) if (rnd() > .16) { const px = k * a * .3, pz = dz / 2 + .08; win.push([x + px * Math.cos(r) + pz * Math.sin(r), y + 2.1 + fl * 3, -s - px * Math.sin(r) + pz * Math.cos(r), 1.1, 1.35, .1, 0, r]); }
  }
  const cx = -12, cs = 1172, cy = height(cx, cs); w.push([cx, cy + 13, -cs, 5, 26, 5], [cx - 9, cy + 4.5, -cs - 3, 11, 9, 18]); wc.push([.96, .94, .9], [.96, .94, .9]); ro.push([cx - 9, cy + 9, -cs - 3, 13, 6, 20]);
  for (const y of [21, 22.6]) win.push([cx, cy + y, -cs + 2.55, 1.7, 1.7, .1]);
  place(w, box, obj('#f1ece2', { defs: { WARM: 1 } }), wc); place(wo, box, obj('#7a5236', { defs: { WARM: 1 } })); place(ro, roof, obj('#7d5a45', { defs: { ROOF: 1 } })); place(win, box, winMat);
  const sp = new T.Mesh(new T.ConeGeometry(3.9, 13, 4), obj('#5f7a72')); sp.position.set(cx, cy + 32.5, -cs); sp.rotation.y = Math.PI / 4; scene.add(sp);
}

/* ---------- sciatore ---------- */
const WL = 54, amp = s => 6.6 * ss(4, 50, s) * (1 - ss(END - 50, END, s) * .9);
const pathX = s => mid(s) + amp(s) * Math.sin(s * 2 * Math.PI / WL);
const sk = new T.Group(), body = new T.Group(); sk.add(body); scene.add(sk);
{
  const red = obj('#1f5688'), dark = obj('#16234d'), white = obj('#f7f9fc'), skin = obj('#1b2036');
  const limb = (a, b, r, m, par = body, r2 = r) => { const A = new T.Vector3(...a), B = new T.Vector3(...b), v = B.clone().sub(A), l = v.length(); const g = new T.CylinderGeometry(r2, r, l, 10); const o = new T.Mesh(g, m); o.position.copy(A).addScaledVector(v, .5); o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize()); par.add(o); for (const [p, q] of [[A, r], [B, r2]]) { const e = new T.Mesh(new T.SphereGeometry(q, 10, 8), m); e.position.copy(p); par.add(e); } };
  for (const x of [-.2, .2]) {
    const s1 = new T.Mesh(box, red); s1.scale.set(.11, .035, 1.75); s1.position.set(x, .03, -.1); body.add(s1);
    const tip = new T.Mesh(box, dark); tip.scale.set(.11, .035, .26); tip.position.set(x, .075, -1.07); tip.rotation.x = .38; body.add(tip);
    limb([x, .1, .05], [x, .34, -.02], .1, white); limb([x, .32, -.02], [x * .95, .62, -.26], .1, dark); limb([x * .95, .62, -.26], [x * .6, .92, .12], .13, dark);
  }
  limb([0, .95, .12], [0, 1.42, -.16], .2, red, body, .24);
  for (const x of [-1, 1]) { limb([x * .24, 1.44, -.14], [x * .42, 1.16, -.3], .085, red); limb([x * .42, 1.16, -.3], [x * .4, 1.1, -.62], .075, red); limb([x * .4, 1.1, -.62], [x * .4, 1.12, -.7], .075, skin); limb([x * .4, 1.12, -.68], [x * .62, .22, .5], .016, skin); }
  const he = new T.Mesh(new T.SphereGeometry(.17, 18, 14), white); he.position.set(0, 1.74, -.28); he.scale.set(1, 1.04, 1.12); body.add(he);
  limb([0, 1.5, -.18], [0, 1.62, -.24], .09, skin);
  const go = new T.Mesh(new T.TorusGeometry(.17, .028, 6, 20), dark); go.position.copy(he.position); go.rotation.x = Math.PI / 2 - .1; go.scale.set(1.02, 1.14, 1); body.add(go);
}
sk.scale.setScalar(1.35);
const shMat = new T.MeshBasicMaterial({ color: 0x1a2c66, transparent: true, opacity: .33, depthWrite: false }), shadow = new T.Mesh(new T.CircleGeometry(1, 24), shMat); scene.add(shadow);

/* tracce sulla neve: quella dello sciatore e qualche curva già fatta */
const SK0 = 296;
const ribbon = (fx, s0, s1, n) => { const v = [], ix = []; for (let i = 0; i <= n; i++) { const s = s0 + i / n * (s1 - s0), dx = (fx(s + .1) - fx(s - .1)) / .2, il = 1 / Math.hypot(1, dx); for (const o of [-.36, -.18, .18, .36]) { const x = fx(s) + o * il, z = s + o * dx * il; v.push(x, height(x, z) + .07, -z); } if (i < n) { const a = i * 4; ix.push(a, a + 1, a + 4, a + 1, a + 5, a + 4, a + 2, a + 3, a + 6, a + 3, a + 7, a + 6); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setIndex(ix); return g; };
const TN = 900, trMat = new T.MeshBasicMaterial({ color: 0x5b7fc0, transparent: true, opacity: .55, side: 2, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
const track = new T.Mesh(ribbon(pathX, SK0 - 40, END, TN), trMat); track.frustumCulled = false; scene.add(track);

/* spruzzi e fiocchi */
const PN = 150, pp = new Float32Array(PN * 3).fill(-999), pv3 = new Float32Array(PN * 3), pl = new Float32Array(PN); let pi = 0;
const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(pp, 3)); const pcv = document.createElement('canvas'); pcv.width = pcv.height = 32; { const x = pcv.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); }
const pm = new T.PointsMaterial({ map: new T.CanvasTexture(pcv), color: 0xffffff, size: .3, transparent: true, opacity: .85, depthWrite: false }), spray = new T.Points(pg, pm); spray.frustumCulled = false; scene.add(spray);
const FN = small ? 700 : 1500, fp = new Float32Array(FN * 3); for (let i = 0; i < FN * 3; i++) fp[i] = rnd();
const fg = new T.BufferGeometry(); fg.setAttribute('position', new T.BufferAttribute(fp, 3));
const flake = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: U.uTime, uA: { value: 0 }, uPx: { value: 1 } },
  vertexShader: `uniform float uTime,uPx;varying float vA;void main(){vec3 b=vec3(90.,60.,90.);vec3 p=position*b+vec3(sin(uTime*.6+position.z*40.)*1.5,-uTime*(4.+position.x*3.),uTime*.8);p=mod(p-cameraPosition+b*.5,b)-b*.5;vA=smoothstep(45.,20.,length(p))*smoothstep(1.5,5.,length(p));vec4 v=viewMatrix*vec4(p+cameraPosition,1.);gl_Position=projectionMatrix*v;gl_PointSize=uPx*(2.2+position.y*2.6)*14./max(4.,-v.z);}`,
  fragmentShader: `uniform float uA;varying float vA;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(1.,1.,1.,smoothstep(.5,.15,d)*vA*uA);}` });
const flakes = new T.Points(fg, flake); flakes.frustumCulled = false; scene.add(flakes);

/* ---------- fotogramma ---------- */
let W = 0, HH = 0, portrait = false;
function size() {
  const w = innerWidth, h = $('gl').clientHeight || innerHeight; if (w === W && h === HH) return;
  W = w; HH = h; portrait = w / h < .8; R.setPixelRatio(Math.min(devicePixelRatio, small ? 1.6 : 1.75)); R.setSize(w, h, false); flake.uniforms.uPx.value = R.getPixelRatio() * (portrait ? 1 : 1.3);
  cam.aspect = w / h; cam.fov = portrait ? 58 : 45; cam.updateProjectionMatrix(); measure(); drawStars(); wake();
}
let ptr = 0, px = 0, lastS = SK0, lastSoc = -1, ft = [0, 0, 0, 0];
addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { ptr = e.clientX / innerWidth - .5; wake(); } }, { passive: true });
addEventListener('resize', size);
const v1 = new T.Vector3(), v2 = new T.Vector3(), va = new T.Vector3(), vb = new T.Vector3();
// posizioni della camera [x, y, s] e punto guardato, per orizzontale e verticale
const POSE = [
  { p: [-8, 60, 540], t: [4, 100, 1540] }, { p: [-70, 8.2, 672], t: [-52, 9, 1000] }, { p: [80, 6.2, 690], t: [86, 5.4, 718] },
  { p: [-52, 165, 560], t: [-36, 0, 792] }, { p: [-52, 27, 1030], t: [-70, 27, 1190] }];
const POSEV = [
  { p: [6, 58, 540], t: [8, 62, 1540] }, { p: [-65.5, 8.2, 672], t: [-65.5, 5, 1000] }, { p: [92, 9, 680], t: [92, 7.4, 718] },
  { p: [10, 230, 560], t: [0, 0, 760] }, { p: [-14, 27, 1022], t: [-14, 27, 1190] }];
function frame(f, dt, now) {
  const win5 = win, dirS = sunDir(hour, win5), night = at(C.night, hour), m = (hour % 24 + 24) % 24;
  // luce
  let i = 0; while (i < 3 && m > SH[i + 1]) i++; const t = ss(SH[i], SH[i + 1], m), w = [0, 0, 0, 0, 0]; w[i] = 1 - t; w[i + 1] += t;
  const nn = ss(.35, .8, night); for (let k = 0; k < 5; k++) w[k] = mix(w[k], k === 2 ? 1 : 0, Math.max(nn, win5 * .8));
  U.uW.value.set(w[0], w[1], w[2], w[3]); U.uW5.value = w[4];
  U.uSun.value.copy(dirS).lerp(MOON, nn).normalize(); U.uSunC.value.set(...at(C.sun, hour)).multiplyScalar(at(C.pow, hour) * mix(1, 1.16, win5)); U.uAmb.value.set(...at(C.amb, hour)).multiplyScalar(.8); U.uFog.value.set(...at(C.fog, hour));
  U.uNight.value = night; U.uWin.value = win5; U.uTilt.value = clamp(Math.atan(dirS.x / Math.max(.05, dirS.y)), -.96, .96) * (1 - nn); U.uTime.value = calm.matches ? 3 : now / 1000;
  winMat.uniforms.uE.value = ss(.2, .8, night);
  // batterie e flussi
  const q = ix(hour), soc = sim.soc[q], pw = sim.pow[q], pvp = pvAt(hour, win5);
  if (Math.abs(soc - lastSoc) > .002) { lastSoc = soc; const c = new T.Color(); mods.forEach((_, k) => { const r = k / 9 | 0, l = clamp(soc * 9 - k % 9 + (r % 3 - 1) * .12); modMesh.setColorAt(k, c.setRGB(mix(.17, .15, l), mix(.25, .82, l), mix(.34, .50, l))); }); modMesh.instanceColor.needsUpdate = true; }
  for (const l of leds) { const n = Math.max(.01, 18 * soc); l.scale.set(n, .34, .1); l.position.set(l.userData[0] + n / 2, l.userData[1], l.userData[2]); }
  const FP = [pvp / 9, 0, Math.abs(pw) / 5, Math.abs(pvp - pw) / 9], sg = [1, 1, Math.sign(pw) || 1, Math.sign(pvp - pw) || 1];
  flows.forEach((o, k) => { ft[k] += dt * sg[k] * (.25 + .9 * FP[k]); o.uniforms.uT.value = ft[k]; o.uniforms.uP.value = k === 1 ? 0 : ss(.01, .2, FP[k]) * (1 - win5 * .5); });
  const op = ss(1.45, 1.95, f) * (1 - ss(2.45, 2.8, f)); doors.forEach(([g, d], k) => { g.rotation.y = -d * 1.62 * ss(k * .05, .6 + k * .05, op); });
  // inverter scelto nell'analisi: i suoi pannelli si schiariscono
  const hn = f > .5 && f < 1.5 ? sel : -1;
  if (hn !== hot) { hot = hn; const c = new T.Color(); panInv.forEach((k, j) => panMesh.setColorAt(j, k === hot ? c.setRGB(3.2, 2.5, 1.75) : c.setRGB(1, 1, 1))); panMesh.instanceColor.needsUpdate = true; }
  // sciatore
  const go = clamp((f - 4.6) / .4), s = mix(SK0, END, go), x = pathX(s), y = height(x, s), slope = (height(pathX(s + 1), s + 1) - height(pathX(s - 1), s - 1)) / 2;
  const dx = pathX(s + .5) - pathX(s - .5), curv = pathX(s + 2) - 2 * x + pathX(s - 2), on = win5 > .35;
  sk.visible = shadow.visible = track.visible = on;
  sk.position.set(x, y + .04, -s); sk.rotation.set(Math.atan(slope), -Math.atan(dx), 0, 'YXZ'); body.rotation.z = clamp(-curv * 1.5, -.62, .62);
  shadow.position.set(x + .25, y + .06, -s + .2); shadow.rotation.set(-Math.PI / 2 + Math.atan(slope), 0, 0); shadow.scale.set(.75, 1.35, 1);
  track.geometry.setDrawRange(0, Math.floor((s - SK0 + 40) / (END - SK0 + 40) * TN) * 12); trMat.color.setRGB(...at(C.amb, hour));
  flake.uniforms.uA.value = win5 * .95 * (1 - .55 * ss(4.75, 5, f)); flakes.visible = win5 > .02;
  // camera
  const PO = portrait ? POSEV : POSE, a = Math.min(3, f | 0), e = f >= 4 ? 1 : ss(.1, .9, f - a), A = PO[a], B = PO[a + 1];
  va.set(...A.p); vb.set(...B.p); v1.lerpVectors(va, vb, e); v1.y += Math.sin(Math.PI * e) * (a === 3 ? 0 : a === 1 ? 5 : 0);
  va.set(...A.t).sub(vb.set(...A.p)).normalize(); v2.set(...B.t).sub(vb.set(...B.p)).normalize(); v2.lerpVectors(va.clone(), v2.clone(), e).normalize();
  const k5 = ss(4.06, 4.6, f);
  if (k5 > 0) {
    const back = portrait ? 19 : 16, cs = s - back, cx = mix(mid(s), x, portrait ? .78 : .4), cy = Math.max(height(cx, cs) + 1.9, y + 4.4), pitch = -Math.atan((cy - y) / back) + (portrait ? .15 : .185), hd = (mid(s + 60) - cx) / (60 + back) * .75;
    va.set(cx, cy, cs); v1.lerp(va, k5); v1.y += Math.sin(Math.PI * k5) * 62; vb.set(hd, Math.tan(pitch), 1).normalize(); v2.lerp(vb, k5).normalize();
  }
  cam.position.set(v1.x + px * mix(5, 1.5, ss(.6, 1, f) * (1 - ss(2.4, 3, f))), v1.y, -v1.z); va.set(cam.position.x + v2.x * 100 + px * 5, cam.position.y + v2.y * 100, cam.position.z - v2.z * 100); cam.lookAt(va); cam.updateMatrixWorld();
  const v = Math.abs(s - lastS); lastS = s;
  if (dt && !calm.matches && on) {
    const c = Math.min(6, v * 5 | 0); for (let k = 0; k < c; k++) { const z = pi = (pi + 1) % PN; pp[z * 3] = x + (Math.random() - .5) * .7; pp[z * 3 + 1] = y + .1; pp[z * 3 + 2] = -s + .8; const g = -Math.sign(curv || 1); pv3[z * 3] = g * (1 + Math.random() * 3); pv3[z * 3 + 1] = 1.2 + Math.random() * 2.4; pv3[z * 3 + 2] = 1 + Math.random() * 2; pl[z] = .9; }
    let live = false; for (let z = 0; z < PN; z++) if (pl[z] > 0) { live = true; pl[z] -= dt; pv3[z * 3 + 1] -= 6 * dt; for (let b = 0; b < 3; b++) pp[z * 3 + b] += pv3[z * 3 + b] * dt; if (pl[z] <= 0) pp[z * 3 + 1] = -999; } if (live) pg.attributes.position.needsUpdate = true;
  }
  R.render(scene, cam);
}
const state = f => { hour = baseHour(f) + off; win = ss(4.08, 4.56, f); };
size(); P0 = progress(); let last = 0, slow = 0, skip = 0;
function tick(now) {
  requestAnimationFrame(tick); const raw = (now - last) / 1000 || 0;
  if (auto) { const k = (now - auto.t) / 75000; const y = auto.y + (maxY() - auto.y) * clamp(k); scrollTo(0, y); if (k >= 1) auto = 0; }
  size(); const g = progress(), d = g - P0; px += (ptr - px) * .06; if (Math.abs(ptr - px) > .002) dirty = true;
  if (Math.abs(d) > .00004) { const st = calm.matches ? d : d * (1 - Math.exp(-Math.min(.05, raw) * 7)); P0 += st; if (!playing) off *= Math.exp(-Math.abs(st) * 14); dirty = true; }
  if (playing) { const k = (now - playing) / (calm.matches ? 1 : 11000), b = (baseHour(P0) % 24 + 24) % 24; if (k >= 1) { playing = 0; off = 0; talk(); } else off = k * 23.95 - b; dirty = true; }
  if (!dirty && (calm.matches || (skip = !skip))) return; // da fermo basta metà dei fotogrammi: scorrono solo energia, nuvole e neve
  const busy = dirty; dirty = false; const dt = Math.min(.06, raw); last = now; state(P0); page(P0); frame(P0, dt, now);
  // cambiare misura svuota la scena: dopo setSize va ridisegnata subito
  if (busy) { slow = raw > .034 ? slow + 1 : Math.max(0, slow - 1); if (slow > 14 && R.getPixelRatio() > .8) { R.setPixelRatio(R.getPixelRatio() * .8); R.setSize(W, HH, false); frame(P0, 0, now); slow = 0; } }
}
state(P0); page(P0); frame(P0, 0, 0); root.classList.add('live'); requestAnimationFrame(tick);
$('gl').addEventListener('webglcontextlost', e => { e.preventDefault(); root.classList.remove('live'); root.classList.add('flat'); });
}
