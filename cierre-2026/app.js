/* Cierre 2026
   Las fotos y los textos llegan sellados (AES-256-GCM). La llave viaja en el enlace, después del #,
   y el navegador nunca se la manda al servidor. */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
const editar = new URLSearchParams(location.search).has('editar');
const VIDEO = 'lY5V4hSLWY8';
const limitar = (v, a, b) => Math.min(b, Math.max(a, v)), suave = (a, b, x) => { x = limitar((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const el = (tag, clase, html) => { const e = document.createElement(tag); if (clase) e.className = clase; if (html != null) e.innerHTML = html; return e; };
let avisoT;
function avisar(t) { const a = $('#aviso'); a.textContent = t; a.classList.add('ver'); clearTimeout(avisoT); avisoT = setTimeout(() => a.classList.remove('ver'), 3200); }

/* ---------- sello ---------- */
let llave;
async function abrir(ruta) {
  const r = await fetch(ruta, ruta.includes('indice') ? { cache: 'no-cache' } : {}); if (!r.ok) throw new Error(ruta + ' ' + r.status);
  const b = new Uint8Array(await r.arrayBuffer());
  return crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12) }, llave, b.subarray(12));
}
const cache = new Map();
function fotoUrl(id) {
  if (!cache.has(id)) cache.set(id, abrir('f/' + id + '.bin').then(b => URL.createObjectURL(new Blob([b], { type: 'image/webp' }))).catch(e => { cache.delete(id); throw e; }));
  return cache.get(id);
}

/* ---------- estado del dedo ---------- */
const dedo = { x: innerWidth / 2, y: innerHeight * .4, t: -1e9, abajo: false };
const gotas = Array.from({ length: 8 }, () => ({ x: 0, y: 0, t: -1e4, a: 0 })); let gi = 0, ux = 0, uy = 0;
function gota(x, y, a) { const g = gotas[gi = (gi + 1) % 8]; g.x = x; g.y = y; g.a = a; g.t = performance.now(); }
const anillos = quieto ? [] : Array.from({ length: 5 }, () => { const o = el('i', 'onda'); $('#ondas').append(o); return o; }); let ai = 0;
function anillo(x, y, s = 1) {
  if (!anillos.length) return; const o = anillos[ai = (ai + 1) % 5]; o.style.left = x + 'px'; o.style.top = y + 'px';
  o.getAnimations().forEach(a => a.cancel());
  o.animate([{ transform: 'scale(.1)', opacity: 0 }, { opacity: .8, offset: .15 }, { transform: `scale(${1.9 * s})`, opacity: 0 }], { duration: 1300, easing: 'cubic-bezier(.16,.8,.3,1)' });
}
const solido = (x, y) => { const o = document.elementFromPoint(x, y); return !!(o && o.closest('.cierre')); }; /* el sobre y la carta son sólidos: ahí no hay ondas */
let calmar = false;
function tocar(x, y) {
  dedo.x = ux = x; dedo.y = uy = y; dedo.t = performance.now(); dedo.abajo = true; calmar = false;
  if (solido(x, y)) { chispear(x, y, 7); return; }
  gota(x, y, 1); anillo(x, y); chispear(x, y, 9); empujar(x, y);
}
function mover(x, y) {
  dedo.x = x; dedo.y = y; dedo.t = performance.now();
  if (Math.hypot(x - ux, y - uy) > 62) { ux = x; uy = y; if (!solido(x, y)) { gota(x, y, .55); chispear(x, y, 2); } }
  inclinar(x, y);
}
function soltar() { dedo.abajo = false; soltarFoto(); }
/* gesto: null = aún no se sabe, 'pulso' = pulsa o acaricia de lado, 'desliza' = recorre la página */
const G = { modo: null, x: 0, y: 0, ex: 0, ey: 0, id: null, reloj: 0 };
function recorrer(x, y) { dedo.x = x; dedo.y = y; dedo.t = performance.now(); if (Math.hypot(x - G.ex, y - G.ey) > 46) { G.ex = x; G.ey = y; chispear(x, y, 1, .6); } }
function aDeslizar() { clearTimeout(G.reloj); G.modo = 'desliza'; calmar = true; soltar(); }
const pasivo = { passive: true, capture: true };
addEventListener('touchstart', e => {
  if (e.touches.length > 1) { if (G.modo !== 'desliza') aDeslizar(); return; }
  const t = e.changedTouches[0]; clearTimeout(G.reloj); G.modo = null; G.id = t.identifier; G.x = G.ex = t.clientX; G.y = G.ey = t.clientY;
  G.reloj = setTimeout(() => { if (G.modo === null) { G.modo = 'pulso'; tocar(G.x, G.y); } }, 120);
}, pasivo);
addEventListener('touchmove', e => {
  const t = [...e.changedTouches].find(q => q.identifier === G.id); if (!t) return; const x = t.clientX, y = t.clientY, dx = Math.abs(x - G.x), dy = Math.abs(y - G.y);
  if (G.modo === 'desliza') return recorrer(x, y);
  if (dy > 7 && dy > dx * .6) { aDeslizar(); return recorrer(x, y); }
  if (G.modo === null) { if (dx < 9) return; clearTimeout(G.reloj); G.modo = 'pulso'; tocar(x, y); }
  mover(x, y);
}, pasivo);
addEventListener('touchend', () => { clearTimeout(G.reloj); if (G.modo === null) { G.modo = 'fin'; tocar(G.x, G.y); setTimeout(soltar, 150); } else soltar(); }, pasivo);
addEventListener('touchcancel', () => { if (G.modo !== 'desliza') aDeslizar(); else soltar(); }, pasivo);
addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') tocar(e.clientX, e.clientY); }, pasivo);
addEventListener('pointermove', e => { if (e.pointerType === 'mouse') mover(e.clientX, e.clientY); }, pasivo);
addEventListener('pointerup', e => { if (e.pointerType === 'mouse') soltar(); }, pasivo);

/* ---------- resortes: todo lo tocable cede y vuelve ---------- */
const resortes = new Set();
class Resorte {
  constructor(n, foto) { this.n = n; this.foto = foto; this.v = { x: 0, y: 0, rx: 0, ry: 0, rz: 0, s: 1, b: .2, gx: 30, gy: 0 }; this.d = { ...this.v }; this.u = {}; for (const k in this.v) this.u[k] = 0; }
  a(d) { Object.assign(this.d, d); resortes.add(this); }
  empuje(d) { for (const k in d) this.u[k] += d[k]; resortes.add(this); }
  paso(dt) {
    let vivo = 0; const K = 130, C = 10.5;
    for (const k in this.v) { this.u[k] += ((this.d[k] - this.v[k]) * K - this.u[k] * C) * dt; this.v[k] += this.u[k] * dt; const e = k === 's' || k === 'b' ? 1e-3 : .04; if (Math.abs(this.u[k]) > e * 4 || Math.abs(this.d[k] - this.v[k]) > e) vivo = 1; }
    const v = this.v, st = this.n.style;
    if (this.foto) { st.transform = `translate3d(${v.x.toFixed(2)}px,${v.y.toFixed(2)}px,0) rotateX(${v.rx.toFixed(2)}deg) rotateY(${v.ry.toFixed(2)}deg) rotate(${v.rz.toFixed(2)}deg) scale(${v.s.toFixed(4)})`; st.setProperty('--b', limitar(v.b, 0, 1)); st.setProperty('--gx', v.gx + '%'); st.setProperty('--gy', v.gy + '%'); }
    else st.transform = `translate(${v.x}px,${v.y}px) rotate(${v.rz}deg) scale(${v.s})`;
    if (!vivo) resortes.delete(this);
  }
}
let actual = null;
function empujar(x, y) {
  if (quieto) return;
  const o = document.elementFromPoint(x, y), f = o && o.closest('.foto'), v = o && o.closest('.vivo');
  if (f && f._r) { actual = f._r; inclinar(x, y); actual.empuje({ s: 1.1 }); }
  else if (v && v._r) { const b = v.getBoundingClientRect(); v._r.empuje({ x: (b.left + b.width / 2 - x) * 1.6, y: (b.top + b.height / 2 - y) * 2 - 60, rz: (x - b.left - b.width / 2) * .35, s: .9 }); }
}
function inclinar(x, y) {
  if (!actual) return; const b = actual.n.parentNode.getBoundingClientRect(), px = limitar((x - b.left) / b.width, 0, 1), py = limitar((y - b.top) / b.height, 0, 1);
  actual.a({ ry: (px - .5) * 24, rx: (.5 - py) * 20, x: (px - .5) * 14, y: (py - .5) * 14, s: 1.045, b: .85, gx: px * 100, gy: py * 100 });
}
function soltarFoto() { if (actual) { actual.a({ ry: 0, rx: 0, x: 0, y: 0, s: 1, b: .2, gx: 30, gy: 0 }); actual = null; } }

/* ---------- chispas de polen ---------- */
const cc = $('#chispas'), cx = cc.getContext('2d'); let pol = [];
const brillo = (() => { const c = el('canvas'); c.width = c.height = 32; const g = c.getContext('2d'), r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, 'rgba(255,250,225,1)'); r.addColorStop(.2, 'rgba(255,205,100,.85)'); r.addColorStop(1, 'rgba(255,150,30,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); return c; })();
function chispear(x, y, n, f = 1) { if (quieto) return; for (let i = 0; i < n && pol.length < 260; i++) { const a = Math.random() * 6.283, v = (30 + Math.random() * 130) * f; pol.push({ x, y, u: Math.cos(a) * v, w: Math.sin(a) * v - 40 * f, t: 0, d: .7 + Math.random() * 1.2 * f, r: 2 + Math.random() * 5 }); } }

/* ---------- petalos: caen detras de las fotos; el dedo y el scroll los empujan ---------- */
const pc = $('#petalos'), px2 = pc.getContext('2d'), hojaP = new Image(); hojaP.src = 'img/petalo.webp';
let pets = [], cuota = 0, sucioP = false;
function petalo(delante, x, y, vx = 0, vy = 0) {
  const z = Math.random();
  pets.push({ x: x ?? Math.random() * innerWidth, y: y ?? -50, vx, vy, a: Math.random() * 6.28, va: (Math.random() - .5) * 1.4, f: Math.random() * 16, vf: 5 + Math.random() * 7, z, t: delante ? 34 + z * 26 : 26 + z * 24, w: Math.random() * 6.28, d: delante });
}
function pasoPetalos(t, dt, vel) {
  if (quieto || !hojaP.naturalWidth) return;
  const W = innerWidth, H = pc.clientHeight, q = hojaP.naturalHeight, cerca = t - dedo.t < 260;
  if (sucioP) px2.clearRect(0, 0, W, H); sucioP = pets.length > 0;
  if (!visorAbierto && pets.filter(p => !p.d).length < cuota && Math.random() < dt * 1.6) petalo(false);
  pets = pets.filter(p => {
    p.w += dt * (1 + p.z); p.vx += (Math.sin(p.w) * 26 - p.vx) * dt * 1.5; p.vy += (34 + p.z * 34 - p.vy) * dt * 1.7;
    if (cerca) {
      const dx = p.x - dedo.x, dy = p.y - dedo.y, d = Math.hypot(dx, dy);
      if (d < 130 && d > 1) { const k = (1 - d / 130) * 2600 * dt; p.vx += dx / d * k; p.vy += dy / d * k; p.va += (Math.random() - .5) * 80 * dt; p.vf = Math.min(p.vf + 40 * dt, 26); }
    }
    p.vf += (7 - p.vf) * dt * .8; p.va *= 1 - dt * .6;
    p.x += p.vx * dt; p.y += p.vy * dt - (p.d ? 0 : vel * dt * (.25 + p.z * .35)); p.a += p.va * dt + p.vx * .004 * dt; p.f += p.vf * dt;
    if (p.y > H + 60 || p.y < -260 || p.x < -90 || p.x > W + 90) return false;
    const g = p.d ? cx : px2, n = Math.floor(p.f) % 16;
    g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.globalAlpha = p.d ? 1 : .55 + p.z * .45; g.drawImage(hojaP, n * q, 0, q, q, -p.t / 2, -p.t / 2, p.t, p.t); g.restore();
    return true;
  });
}

/* ---------- girasoles: 55 vistas renderizadas; se elige la que mira hacia el dedo ---------- */
const NX = 11, NY = 5, FW = 336, FH = 480, hoja = new Image(); let hojaB = null; hoja.src = 'img/girasol.webp';
hoja.decode().then(() => window.createImageBitmap ? createImageBitmap(hoja) : hoja).then(b => hojaB = b).catch(() => { hoja.complete ? hojaB = hoja : hoja.onload = () => hojaB = hoja; });
const flores = [];
function girasol(donde, estilo = '', o = {}) {
  const d = el('div', 'girasol'), c = el('canvas'); c.width = FW * (o.q || 1); c.height = FH * (o.q || 1); d.append(c); if (estilo) d.style.cssText = estilo; d.setAttribute('aria-hidden', 'true'); donde.append(d);
  const f = { d, c, g: c.getContext('2d'), x: 0, y: 0, vx: 0, vy: 0, id: '', f: Math.random() * 6, ver: false, lento: o.lento || 1, sombra: o.sombra || 0 }; flores.push(f);
  if (o.pie) { f.pie = f.g.createLinearGradient(0, c.height * o.pie[0], 0, c.height * o.pie[1]); f.pie.addColorStop(0, '#000'); f.pie.addColorStop(1, 'rgba(0,0,0,0)'); }
  veFlor.observe(d); d._f = f; return f;
}
const veFlor = new IntersectionObserver(es => es.forEach(e => e.target._f.ver = e.isIntersecting), { rootMargin: '80px' });
function pintarFlor(f, t, np, dp) {
  const b = f.d.getBoundingClientRect(), cxx = b.left + b.width / 2, cyy = b.top + b.height * .345;
  const reciente = t - dedo.t < 5200; let tx, ty;
  if (reciente) { tx = (dedo.x - cxx) / (innerWidth * .62); ty = (dedo.y - cyy) / (innerHeight * .42); }
  else { tx = (innerWidth / 2 - cxx) / innerWidth + Math.sin(t / 2600 + f.f) * .5; ty = Math.sin(t / 3400 + f.f * 2) * .4; }
  tx = limitar(tx, -1, 1); ty = limitar(ty, -1, 1); if (quieto) { tx *= .3; ty *= .3; }
  const K = 62 / f.lento, C = 11.5; for (let n = 0; n < np; n++) { f.vx += ((tx - f.x) * K - f.vx * C) * dp; f.vy += ((ty - f.y) * K - f.vy * C) * dp; f.x += f.vx * dp; f.y += f.vy * dp; }
  /* el tallo cede de forma continua; las vistas se mezclan entre sí para que el giro no salte */
  f.c.style.transform = `rotate(${(f.x * 2.6 + f.vx * 1.1 + Math.sin(t / 1900 + f.f) * .7).toFixed(3)}deg)`;
  const u = limitar((f.x + 1) / 2, 0, 1) * (NX - 1), v = limitar((f.y + 1) / 2, 0, 1) * (NY - 1), id = Math.round(u * 14) + ',' + Math.round(v * 14);
  if (id === f.id || !hojaB) return; f.id = id;
  const g = f.g, W = f.c.width, H = f.c.height, s = hoja.naturalWidth / NX, h = hoja.naturalHeight / NY, i = Math.min(Math.floor(u), NX - 2), j = Math.min(Math.floor(v), NY - 2), nit = q => limitar((q - .5) * 2.6 + .5, 0, 1), a = nit(u - i), b2 = nit(v - j);
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, W, H); g.globalCompositeOperation = 'lighter';
  for (const [p, q, w] of [[i, j, (1 - a) * (1 - b2)], [i + 1, j, a * (1 - b2)], [i, j + 1, (1 - a) * b2], [i + 1, j + 1, a * b2]]) if (w > .015) { g.globalAlpha = w; g.drawImage(hojaB, p * s, q * h, s, h, 0, 0, W, H); }
  g.globalAlpha = 1; if (f.sombra) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = `rgba(38,20,14,${f.sombra})`; g.fillRect(0, 0, W, H); }
  if (f.pie) { g.globalCompositeOperation = 'destination-in'; g.fillStyle = f.pie; g.fillRect(0, 0, W, H); }
}

/* ---------- cielo y agua (WebGL) ---------- */
const lienzo = $('#agua'); let gl, U = {}, escala = Math.min(devicePixelRatio || 1, 1.25), luz = { p: 0, dim: 1 }, texOk = 0;
const VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
const FS = `precision highp float;uniform vec2 R;uniform float T,P,D,S;uniform vec4 G[8];uniform sampler2D A,B,C;uniform float ia;uniform vec4 K[9];
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
void main(){vec2 px=gl_FragCoord.xy;vec2 q=px/R.y;vec2 d=vec2(0.);vec3 lz=vec3(0.);
 for(int i=0;i<8;i++){vec4 g=G[i];if(g.w<.001||g.z>4.)continue;vec2 v=q-g.xy;float r=length(v)+1e-4;float fr=g.z*.36;
  float en=exp(-abs(r-fr)*(13.-g.z*1.6))*exp(-g.z*1.05)*g.w*smoothstep(0.,.06,r);float w=sin((r-fr)*74.);
  d+=v/r*w*en*.017;vec3 ir=.5+.5*cos(6.2832*(r*1.7-g.z*.22+vec3(.02,.30,.62)));lz+=(ir*vec3(1.1,.85,.95)+vec3(.35,.2,.02))*pow(max(w,0.),3.)*en*.75;}
 float ra=R.x/R.y;vec2 uv=vec2((q.x-ra*.5)/ia/1.07+.5,q.y/1.07+.035-S*.025);uv+=d;
 float br=smoothstep(.34,0.,uv.y);uv.x+=sin(T*.7+uv.y*9.+uv.x*4.)*.0016*br;uv.x=1.-abs(mod(uv.x,2.)-1.);uv=clamp(uv,.001,.999);
 float na=smoothstep(.02,.5,P),ao=smoothstep(.5,.95,P);
 vec3 c=mix(mix(texture2D(A,uv).rgb,texture2D(B,uv).rgb,na),texture2D(C,uv).rgb,ao);
 float cielo=smoothstep(.34,.5,uv.y);
 if(P<.45){vec2 s=(q+d)*46.;vec2 id=floor(s);float n=h2(id);if(n>.90){vec2 o=vec2(h2(id+3.1),h2(id+7.7))*.7+.15;float r=length(fract(s)-o);float tw=.55+.45*sin(T*(1.+n*9.)*.7+n*90.);
   c+=vec3(.85,.92,1.)*smoothstep(.10*(n-.88)*9.,0.,r)*tw*cielo*(1.-na)*.9;}}
 float fl=0.;for(int i=0;i<9;i++){vec4 k=K[i];fl+=smoothstep(k.z,k.z*.45,length(q-k.xy))*k.w;}
 c+=vec3(1.,.72,.3)*max(fl,0.)*(.5+.5*P);
 c*=D;c+=lz*(.42+.3*(1.-P));
 c+=(h2(px+fract(T))-.5)/200.;gl_FragColor=vec4(c,1.);}`;
function iniciarAgua() {
  gl = lienzo.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' }); if (!gl) return;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
  const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p); gl.useProgram(p);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(p, 0, 'a'); gl.vertexAttribPointer(gl.getAttribLocation(p, 'a'), 2, gl.FLOAT, false, 0, 0);
  ['R', 'T', 'P', 'D', 'S', 'G', 'A', 'B', 'C', 'ia', 'K'].forEach(n => U[n] = gl.getUniformLocation(p, n));
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  ['noche', 'alba', 'oro'].forEach((n, i) => {
    const t = gl.createTexture(), im = new Image(); gl.uniform1i(U['ABC'[i]], i);
    im.onload = () => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
      for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.uniform1f(U.ia, im.naturalWidth / im.naturalHeight); texOk++; }; im.src = `img/${n}.jpg`; });
  lienzo.addEventListener('webglcontextlost', e => { e.preventDefault(); gl = null; lienzo.style.display = 'none'; });
}
function medirCielo() {
  lienzo.width = Math.round(lienzo.clientWidth * escala); lienzo.height = Math.round(lienzo.clientHeight * escala); if (gl) gl.viewport(0, 0, lienzo.width, lienzo.height);
}
function medir() {
  medirCielo(); medirOla();
  const s = Math.min(devicePixelRatio || 1, 2); cc.width = cc.clientWidth * s; cc.height = cc.clientHeight * s; cx.setTransform(s, 0, 0, s, 0, 0);
  const s2 = Math.min(s, 1.5); pc.width = pc.clientWidth * s2; pc.height = pc.clientHeight * s2; px2.setTransform(s2, 0, 0, s2, 0, 0);
}
const arr = new Float32Array(32), bok = new Float32Array(36);
function agua(t) {
  if (!gl) return; const H = lienzo.clientHeight, ancho = lienzo.clientWidth / H;
  gotas.forEach((g, i) => { arr[i * 4] = g.x / H; arr[i * 4 + 1] = 1 - g.y / H; arr[i * 4 + 2] = Math.min((t - g.t) / 1000, 9); arr[i * 4 + 3] = quieto ? 0 : g.a; });
  gl.uniform2f(U.R, lienzo.width, lienzo.height); gl.uniform1f(U.T, (t / 1000) % 1000); gl.uniform1f(U.P, luz.p); gl.uniform1f(U.D, texOk < 1 ? 0 : luz.dim); gl.uniform1f(U.S, luz.s || 0); const T = (t / 1000) % 1000, fr = n => n - Math.floor(n); for (let f = 0; f < 9; f++) { bok[f * 4] = fr(Math.sin(f * 12.98) * 43.7 + T * .006 * (1 + f % 3)) * ancho * 1.2 - .1 * ancho; bok[f * 4 + 1] = fr(Math.cos(f * 7.23) * 91.3 + T * .011 * (1 + f % 4 * .5) + (luz.s || 0) * .35); bok[f * 4 + 2] = .004 + .013 * fr(f * .377); bok[f * 4 + 3] = .10 + .12 * Math.sin(T * .8 + f * 2); }
  gl.uniform4fv(U.K, bok); gl.uniform4fv(U.G, arr); gl.drawArrays(gl.TRIANGLES, 0, 3);
}
let zonas = [];
function mirarScroll() {
  const max = document.documentElement.scrollHeight - innerHeight, y = scrollY, m = innerHeight / 2; luz.s = max > 0 ? y / max : 0;
  luz.pd = suave(.04, .9, luz.s); let d = .56;
  for (const [z, v] of zonas) { const b = z.getBoundingClientRect(), c = suave(-innerHeight * .15, innerHeight * .3, Math.min(m - b.top, b.bottom - m) + innerHeight * .12); d += (v - .56) * c; }
  luz.dd = limitar(d, .3, 1.05);
  const vd = $('.disco'); if (vd) { const r = vd.getBoundingClientRect(); document.body.classList.toggle('libre', r.bottom < innerHeight - 96 || r.top > innerHeight); }
  if (!document.body.classList.contains('cerrado')) cuota = (d > .9 ? 11 : 5) * (innerWidth < 700 ? 1 : 1.8);
}

/* ---------- ciclo ---------- */
let par = false, ta = performance.now(), lentos = 0, cuadros = 0, ys = 0;
function ciclo(t) {
  requestAnimationFrame(ciclo); const dt = Math.min((t - ta) / 1000, .1), real = t - ta, np = Math.max(1, Math.ceil(dt / .017)), dp = dt / np; /* tiempo real aunque el equipo se atrase: nunca cámara lenta */ ta = t; if (document.hidden) return;
  cuadros++; par = !par; if (real > 21) lentos++; if (cuadros === 45) { if (lentos > 16 && escala > .5) { escala = Math.max(.5, escala * .72); medirCielo(); } cuadros = lentos = 0; } const viva = t - gotas[gi].t < 3200 && !calmar;
  mirarScroll(); const k = 1 - Math.pow(.02, dt); luz.p += ((luz.pd || 0) - luz.p) * k; luz.dim += (luz.dd - luz.dim) * k;
  const vel = limitar((scrollY - ys) / Math.max(dt, .008), -3000, 3000); ys = scrollY;
  ola(t, dt, vel); if (calmar) { const m = Math.pow(.004, dt); for (const g of gotas) g.a *= m; }
  if (!visorAbierto && (viva || par)) agua(t); for (let n = 0; n < np; n++) for (const r of resortes) r.paso(dp);
  for (const f of flores) if (f.ver && !visorAbierto) pintarFlor(f, t, np, dp);
  if (visorAbierto) for (let n = 0; n < np; n++) pasoVisor(dp);
  const delante = pets.some(p => p.d) || cc._sucio; if (delante) cx.clearRect(0, 0, cc.clientWidth, cc.clientHeight);
  cx.globalCompositeOperation = 'source-over'; pasoPetalos(t, dt, vel); cc._sucio = pol.length > 0 || pets.some(p => p.d);
  if (pol.length) { cx.globalCompositeOperation = 'lighter'; pol = pol.filter(p => (p.t += dt) < p.d); for (const p of pol) { p.w += 70 * dt; p.u *= .985; p.w *= .985; p.x += p.u * dt; p.y += p.w * dt; const v = 1 - p.t / p.d, r = p.r * (.6 + v); cx.globalAlpha = v * (.65 + .35 * Math.sin(p.t * 22 + p.r)); cx.drawImage(brillo, p.x - r, p.y - r, r * 2, r * 2); } cx.globalAlpha = 1; }
}

/* ---------- textos (modo edición: ?editar antes del #) ---------- */
let D, cambios = {}; const CLAVE = 'cierre2026.textos';
const texto = k => cambios[k] ?? D.textos[k] ?? '';
function poner(n, k) {
  n.dataset.k = k; n.textContent = texto(k); if (k.endsWith('.corta')) n.classList.toggle('larguita', texto(k).length > 44);
  if (!editar && (k.endsWith('.corta') || k === 'campo')) {
    n.textContent = '';
    const ps = texto(k).split(/\s+/).filter(Boolean), pasoP = Math.min(1, 9 / ps.length); ps.forEach((w, i) => { const s = el('span', 'pal'); s.textContent = w; s.style.setProperty('--i', (i * pasoP).toFixed(2)); n.append(s, ' '); });
  }
  if (editar) { n.setAttribute('contenteditable', 'plaintext-only'); if (n.contentEditable !== 'plaintext-only') n.contentEditable = 'true'; n.addEventListener('input', () => { const v = n.innerText.trim(); if (v === D.textos[k]) delete cambios[k]; else cambios[k] = v; try { localStorage.setItem(CLAVE, JSON.stringify(cambios)); } catch (_) { } }); } return n; }
function barraEdicion() {
  document.body.classList.add('editando'); const b = el('div'); b.id = 'barra'; const c = el('button', 'si', 'Copiar mis cambios'), r = el('button', '', 'Deshacer todo'); b.append(c, r); document.body.append(b);
  c.onclick = async () => { const ks = Object.keys(cambios); if (!ks.length) return avisar('Todavía no cambias ningún texto.'); const t = 'Cambios de textos:\n' + ks.map(k => `[${k}] ${cambios[k]}`).join('\n'); try { await navigator.clipboard.writeText(t); avisar('Copiado. Pégalo en el chat del proyecto.'); } catch (_) { const a = el('textarea'); a.value = t; document.body.append(a); a.select(); document.execCommand('copy'); a.remove(); avisar('Copiado. Pégalo en el chat del proyecto.'); } };
  let seguro = 0; r.onclick = () => { if (!seguro) { seguro = 1; r.textContent = 'Toca otra vez para deshacer'; setTimeout(() => { seguro = 0; r.textContent = 'Deshacer todo'; }, 3000); return; } cambios = {}; localStorage.removeItem(CLAVE); location.reload(); };
}

/* ---------- armar el camino ---------- */
const fotosVer = new Set(), orden = [];
const veFoto = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { cargar(e.target); veFoto.unobserve(e.target); } }), { rootMargin: '1200px 0px' });
const veMom = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting && (e.intersectionRatio > .12 || e.intersectionRect.height > innerHeight * .4)) e.target.classList.add('ver'); const r = $('.foto', e.target)?._r; if (r) e.isIntersecting ? fotosVer.add(r) : fotosVer.delete(r); }), { threshold: [0, .15] });
async function cargar(im, vez = 0) { try { im.src = await fotoUrl(im.dataset.id); await im.decode().catch(() => { }); im.classList.add('lista'); } catch (e) { if (vez < 3) setTimeout(() => cargar(im, vez + 1), 1500 * (vez + 1)); } }
const viva = n => { n.classList.add('vivo'); n._r = new Resorte(n); return n; };
function marco(f, i) {
  const m = el('div', 'marco'), b = el('button', 'foto'), im = el('img'); b.setAttribute('aria-label', 'Ampliar: ' + texto(f.n + '.corta')); im.alt = ''; im.draggable = false; im.dataset.id = f.chica; im.style.objectPosition = f.foco || '50% 40%'; if (f.ap) b.style.aspectRatio = f.ap;
  b.append(im); m.append(b); b._r = new Resorte(b, true); b._r.lado = i % 2 ? 1 : -1; b.onclick = () => abrirVisor(orden.indexOf(f)); veFoto.observe(im); orden.push(f); return m;
}
function momento(f, i) { const s = el('section', 'momento' + (i % 2 ? ' der' : '')); const l = viva(el('div', 'lado')); l.append(el('p', 'fecha', f.fecha), poner(el('p', 'corta'), f.n + '.corta')); s.append(marco(f, i), l); veMom.observe(s); return s; }
function armar() {
  const C = $('#camino'), por = $('.portada'); let i = 0;
  zonas.push([por, .92]);
  D.meses.forEach((m, mi) => {
    const h = el('section', 'mes'); h.append(viva(el('h2', '', m.nombre))); girasol(h, '', { pie: [.74, .99] }); C.append(h); zonas.push([h, .8]);
    m.fotos.forEach(f => C.append(momento(f, i++)));
    if (mi === D.meses.length - 2) {
      const c = el('section', 'campo'), j = el('div', 'fijo'); j.append(viva(poner(el('p'), 'campo')));
      girasol(j, 'left:27%;bottom:15svh;width:25%', { q: .3, lento: 1.25, sombra: .3 }); girasol(j, 'left:57%;bottom:17svh;width:22%', { q: .26, lento: 1.4, sombra: .34 });
      girasol(j, 'left:-13%;bottom:-3svh;width:54%', { lento: 1.1 }); girasol(j, 'right:-12%;bottom:-5svh;width:58%', { lento: 1.2 }); girasol(j, 'left:21%;bottom:-13svh;width:62%'); c.append(j); C.append(c); veMom.observe(c); zonas.push([c, 1]);
    }
  });
  const f = D.mejor, h = el('section', 'mejor'), l = viva(el('div', 'lado')); l.append(el('p', 'fecha', f.fecha), poner(el('p', 'corta'), f.n + '.corta')); h.append(marco(f, i), l); C.append(h); veMom.observe(h); zonas.push([h, .75]);
  const z = el('section', 'cierre'), b = el('button', 'sobre'), im = el('img'), ca = el('div', 'carta'); im.src = 'img/sobre.jpg'; im.loading = 'lazy'; im.alt = 'Un sobre con sello de lacre rojo, entre girasoles'; b.append(im); poner(ca, 'carta'); z.append(viva(poner(el('p'), 'sobre')), b, ca); C.append(z);
  const NA = 19, cuadros3d = [], c3 = el('canvas'), fr = el('img', 'frente'); c3.width = 720; c3.height = 960; fr.alt = ''; b.append(c3); const g3 = c3.getContext('2d');
  new IntersectionObserver((es, o) => {
    if (!es[0].isIntersecting) return; o.disconnect(); fr.src = 'img/frente.webp?v=6';
    for (let k = 0; k < NA; k++) { const m = new Image(); m.src = `img/ap/${String(k).padStart(2, '0')}.webp?v=3`; m.decode().then(() => { cuadros3d[k] = m; }).catch(() => { }); }
  }, { rootMargin: '4500px' }).observe(b);
  const cuadro = u => {
    const f = limitar(u, 0, 1) * (NA - 1), k = Math.min(Math.floor(f), NA - 2), m = limitar((f - k - .5) * 2.2 + .5, 0, 1); if (!cuadros3d[k] || !cuadros3d[k + 1]) return;
    g3.globalAlpha = 1; g3.drawImage(cuadros3d[k], 0, 0, 720, 960); if (m > .02) { g3.globalAlpha = m; g3.drawImage(cuadros3d[k + 1], 0, 0, 720, 960); }
  };
  const lluvia = () => { for (let k = 0; k < 30; k++) setTimeout(() => petalo(true, Math.random() * innerWidth, -40, (Math.random() - .5) * 80, 40 + Math.random() * 90), k * 85); };
  const espera = ms => new Promise(r => setTimeout(r, ms));
  const abrirCarta = async () => {
    if (z.classList.contains('abriendo')) return; z.classList.add('abriendo');
    const q = b.getBoundingClientRect(), alto0 = b.offsetTop + b.offsetHeight * .165;
    chispear(q.left + q.width * .505, q.top + q.height * .54, 90, 2.2); if (navigator.vibrate) navigator.vibrate(18);
    ca.style.top = alto0 + 'px'; const crecer = () => { z.style.setProperty('--alto', alto0 + ca.offsetHeight + innerHeight * .22 + 'px'); z.classList.add('abierta'); };
    const centrar = () => scrollBy({ top: z.getBoundingClientRect().top + alto0 - Math.max(24, (innerHeight - ca.offsetHeight) / 2), behavior: quieto ? 'auto' : 'smooth' });
    if (quieto || !Element.prototype.animate) { crecer(); z.classList.add('leida'); centrar(); return; }
    for (let n = 0; n < 12 && cuadros3d.filter(Boolean).length < NA; n++) await espera(200);
    /* 1. la solapa se levanta */
    cuadro(0); c3.classList.add('ver'); const t0 = performance.now(), dura = 1700;
    await new Promise(r => { const paso = () => { const u = (performance.now() - t0 - 120) / dura; cuadro(u); u < 1 ? requestAnimationFrame(paso) : r(); }; paso(); });
    /* 2. el papel, doblado en tres, sale de adentro del sobre */
    const A = ca.offsetWidth, H = ca.offsetHeight, h1 = Math.round(H / 3), h3 = H - 2 * h1, W = b.offsetWidth, px = W / 720, esc = 520 * px / A;
    const pl = el('div', 'pliego'), ho = el('div', 'hojas'), so = el('div', 'sombra'); pl.style.cssText = `left:${ca.offsetLeft}px;top:${alto0}px;width:${A}px;height:${H}px`;
    const cara = (cl, y, al) => { const f = el('div', 'cara ' + cl), co = el('div', 'copia'); co.textContent = texto('carta'); co.style.cssText = `top:${-y}px;height:${H}px`; const l = el('i'); f.append(co, l); f._l = l; f.style.height = al + 'px'; return f; };
    const panel = (y, al, eje) => { const p = el('div', 'panel'), fa = cara('frente1', y, al), r = el('div', 'cara reves'), l = el('i'); r.append(l); r._l = l; p.style.cssText = `top:${y}px;height:${al}px;transform-origin:50% ${eje}`; p.append(fa, r); p._a = fa._l; p._r = r._l; return p; };
    const med = panel(h1, h1, '50%'), aba = panel(2 * h1, h3, '0%'), arr1 = panel(0, h1, '100%');
    so.style.cssText = `top:${h1}px;height:${h1}px`; ho.append(so, med, aba, arr1); pl.append(ho); pl.style.transformOrigin = pl.style.perspectiveOrigin = `50% ${h1 * 1.5}px`;
    const F = { fill: 'both' }, S = 'cubic-bezier(.45,.05,.3,1)';
    aba.style.transform = 'translateZ(.6px) rotateX(179deg)'; arr1.style.transform = 'translateZ(1.2px) rotateX(-178.6deg)';
    const cx0 = b.offsetLeft + 346 * px - (ca.offsetLeft + A / 2), alP = h1 * esc, cy0 = b.offsetTop + 344 * px + alP / 2 - (alto0 + h1 * 1.5), sube = alP + 12 * px;
    const T = (x, y, e, r) => `translate(${x}px,${y}px) scale(${e}) rotate(${r}deg)`;
    z.insertBefore(pl, ca); z.append(fr); fr.style.cssText = `left:${b.offsetLeft}px;top:${b.offsetTop}px;width:${W}px;height:${b.offsetHeight}px`; fr.classList.add('ver');
    [med, aba, arr1].forEach(p => { p._r.style.opacity = .3; p._a.style.opacity = .3;  });
    await pl.animate([{ transform: T(cx0, cy0, esc, -3) }, { transform: T(cx0 - sube * .05, cy0 - sube, esc, -3) }], { duration: 950, easing: 'cubic-bezier(.4,0,.35,1)', ...F }).finished;
    /* 3. se acerca y se desdobla: primero la hoja de arriba, después la de abajo */
    crecer(); fr.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, ...F }); pl.classList.add('sobre-todo'); centrar();
    pl.animate([{ transform: T(cx0 - sube * .05, cy0 - sube, esc, -3) }, { transform: 'translate(0px,0px) scale(1) rotate(0deg)' }], { duration: 1150, easing: S, ...F });
    so.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700, ...F });
    const luces = (p, d, o) => { p._r.animate([{ opacity: .3 }, { opacity: 0, offset: .3 }, { opacity: .45, offset: .5 }, { opacity: .45 }], o); p._a.animate([{ opacity: .62, offset: 0 }, { opacity: .62, offset: .48 }, { opacity: .12, offset: .85 }, { opacity: 0 }], o); };
    const o1 = { duration: 1250, delay: 620, easing: S, ...F }, o2 = { duration: 1300, delay: 1450, easing: S, ...F };
    med._a.animate([{ opacity: .3 }, { opacity: .42, offset: .5 }, { opacity: 0 }], { duration: 2100, delay: 620, ...F });
    arr1.animate([{ transform: 'translateZ(1.2px) rotateX(-178.6deg)' }, { transform: 'translateZ(.01px) rotateX(-4deg)', offset: .86 }, { transform: 'translateZ(0px) rotateX(0deg)' }], o1); luces(arr1, 0, o1);
    luces(aba, 0, o2); so.animate([{ top: h1 + 'px', height: h1 + 'px' }, { top: 0, height: 2 * h1 + 'px' }], o1); setTimeout(() => so.animate([{ top: 0, height: 2 * h1 + 'px' }, { top: 0, height: H + 'px' }], { duration: 1300, easing: S, ...F }), 1450);
    setTimeout(lluvia, 1500); setTimeout(() => chispear(innerWidth * .5, innerHeight * .3, 60, 2.2), 1300);
    await aba.animate([{ transform: 'translateZ(.6px) rotateX(179deg)' }, { transform: 'translateZ(.01px) rotateX(5deg)', offset: .86 }, { transform: 'translateZ(0px) rotateX(0deg)' }], o2).finished;
    z.classList.add('leida'); requestAnimationFrame(() => requestAnimationFrame(() => { pl.remove(); fr.remove(); }));
  };
  b.onclick = abrirCarta; if (editar) { z.classList.add('abriendo', 'abierta', 'leida'); ca.style.top = '16svh'; z.style.setProperty('--alto', '150svh'); }
}

/* ---------- visor ---------- */
const visor = $('#visor'), vF = $('#vFoto'); let visorAbierto = false, vi = 0, foco; const V = {}, W = {}, X = {};
function reposo() { Object.assign(W, { x: 0, y: 0, z: 1, r: 0, rx: 0, ry: 0 }); }
function mostrar(i, desde = 0) {
  vF.style.transform = 'none';
  vi = (i + orden.length) % orden.length; const f = orden[vi]; reposo(); Object.assign(V, W, { x: desde, z: desde ? 1 : .8 }); Object.assign(X, { x: 0, y: 0, z: 0, r: 0, rx: 0, ry: 0 });
  vF.removeAttribute('src'); const mio = vi; const po = (id, fin) => fotoUrl(id).then(u => { if (vi === mio && visorAbierto && (fin || !vF.dataset.fin || vF.dataset.fin != mio)) { vF.src = u; if (fin) vF.dataset.fin = mio; } }).catch(() => { }); vF.dataset.fin = ''; po(f.chica); po(f.grande, 1);
  vF.width = f.w; vF.height = f.h; vF.style.aspectRatio = f.w + '/' + f.h; vF.style.width = 'auto'; vF.style.height = 'auto'; vF.alt = texto(f.n + '.corta'); $('#vFecha').textContent = f.fecha;
  const vl = $('#vLargo'), n = vl.cloneNode(false); vl.replaceWith(n); poner(n, f.n + '.larga'); fotoUrl(orden[(vi + 1) % orden.length].grande).catch(() => { });
}
function desdeMiniatura(i) {
  const m = $$('.foto')[i]; if (!m || quieto) return;
  const a = m.getBoundingClientRect(), b = vF.getBoundingClientRect(); if (!b.width) return;
  Object.assign(V, { x: a.left + a.width / 2 - (b.left + b.width / 2), y: a.top + a.height / 2 - (b.top + b.height / 2), z: Math.max(a.width / b.width, a.height / b.height), r: m._r ? m._r.v.rz : 0 });
  X.ry = 90;
}
function abrirVisor(i) { if (visorAbierto) return; foco = document.activeElement; visorAbierto = true; visor.hidden = false; document.body.classList.add('viendo'); document.documentElement.style.overflow = 'hidden'; history.pushState({ visor: 1 }, ''); mostrar(i); desdeMiniatura(i); $('#vCerrar').focus({ preventScroll: true }); }
function cerrarVisor(atras) { if (!visorAbierto) return; visorAbierto = false; visor.hidden = true; document.body.classList.remove('viendo'); document.documentElement.style.overflow = ''; if (!atras) history.back(); foco && foco.focus({ preventScroll: true }); }
addEventListener('popstate', () => cerrarVisor(true)); $('#vCerrar').onclick = () => cerrarVisor();
addEventListener('keydown', e => { if (!visorAbierto || e.target.isContentEditable) return; if (e.key === 'Escape') cerrarVisor(); if (e.key === 'ArrowRight') mostrar(vi + 1, 260); if (e.key === 'ArrowLeft') mostrar(vi - 1, -260); if (e.key === 'Tab') { e.preventDefault(); $('#vCerrar').focus(); } });
const P = new Map(); let g0 = null, ultTap = 0;
const est = () => { const a = [...P.values()]; return a.length > 1 ? { x: (a[0].x + a[1].x) / 2, y: (a[0].y + a[1].y) / 2, d: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y), a: Math.atan2(a[1].y - a[0].y, a[1].x - a[0].x) } : { x: a[0].x, y: a[0].y, d: 0, a: 0 }; };
const Lz = $('.lienzo');
Lz.addEventListener('pointerdown', e => { Lz.setPointerCapture(e.pointerId); P.set(e.pointerId, { x: e.clientX, y: e.clientY }); g0 = { ...est(), W: { ...W }, t: performance.now(), n: P.size, max: Math.max(P.size, g0 && P.size > 1 ? g0.max : 1) }; });
Lz.addEventListener('pointermove', e => { if (!P.has(e.pointerId) || !g0) return; P.set(e.pointerId, { x: e.clientX, y: e.clientY }); const s = est(); if (P.size > 1) { const z = limitar(g0.W.z * s.d / Math.max(g0.d, 1), .6, 5); W.z = z; W.r = (s.a - g0.a) * 57.3 + g0.W.r; if (W.r > 180) W.r -= 360; if (W.r < -180) W.r += 360; } W.x = g0.W.x + s.x - g0.x; W.y = g0.W.y + s.y - g0.y; if (W.z <= 1.05 && P.size === 1) { W.ry = limitar((s.x - g0.x) * .12, -26, 26); W.rx = limitar((g0.y - s.y) * .12, -22, 22); } });
function finP(e) {
  if (!P.has(e.pointerId)) return; const s = est(); P.delete(e.pointerId); if (P.size) { g0 = { ...est(), W: { ...W }, t: 0, n: 1, max: 2 }; return; }
  const dx = s.x - g0.x, dy = s.y - g0.y, corto = Math.hypot(dx, dy) < 9; W.r = 0; W.rx = W.ry = 0;
  if (g0.max === 1 && corto) { const t = performance.now(); if (t - ultTap < 320) { if (W.z > 1.1) reposo(); else { const b = Lz.getBoundingClientRect(); W.z = 2.4; W.x = (b.left + b.width / 2 - s.x) * 1.4; W.y = (b.top + b.height / 2 - s.y) * 1.4; } ultTap = 0; } else { ultTap = t; const b = Lz.getBoundingClientRect(); X.ry += (s.x - b.left - b.width / 2) * .9; X.rx -= (s.y - b.top - b.height / 2) * .7; X.z += .9; } return; }
  if (W.z <= 1.08) { if (g0.max === 1 && e.type !== 'pointercancel') { if (Math.abs(dx) > 64 && Math.abs(dx) > Math.abs(dy)) return mostrar(vi + (dx < 0 ? 1 : -1), dx < 0 ? 280 : -280); if (Math.abs(dy) > 110) return cerrarVisor(); } reposo(); }
  else { const mx = vF.offsetWidth * (W.z - 1) / 2 + 30, my = vF.offsetHeight * (W.z - 1) / 2 + 30; W.x = limitar(W.x, -mx, mx); W.y = limitar(W.y, -my, my); }
}
Lz.addEventListener('pointerup', finP); Lz.addEventListener('pointercancel', finP);
Lz.addEventListener('wheel', e => { W.z = limitar(W.z * Math.exp(-e.deltaY * .0015), 1, 5); if (W.z === 1) reposo(); }, { passive: true });
function pasoVisor(dt) { const K = P.size ? 700 : 190, C = P.size ? 48 : 19; for (const k in W) { X[k] = (X[k] || 0) + ((W[k] - V[k]) * K - (X[k] || 0) * C) * dt; V[k] += X[k] * dt; } vF.style.transform = `translate3d(${V.x}px,${V.y}px,0) rotateX(${V.rx}deg) rotateY(${V.ry}deg) rotate(${V.r}deg) scale(${V.z})`; }

/* ---------- música: el reproductor oficial de YouTube vive en su propia sección, sin nada encima ---------- */
let yt, ytListo = false, quiere = false, sonaba = false; const son = $('#son');
const reloj = { s: 0, t: 0 }; /* posición de la canción: la ola sigue su tempo */
function marcar() { son.classList.toggle('suena', sonaba); son.setAttribute('aria-label', sonaba ? 'Pausar la música' : 'Tocar la música'); }
function prepararMusica(donde) {
  if (editar) return; const c = el('section', 'cancion'), m = el('div', 'disco'); m.append(el('div')); m.firstChild.id = 'yt'; c.append(m); donde.append(c);
  window.onYouTubeIframeAPIReady = () => { yt = new YT.Player('yt', { width: '100%', height: '100%', videoId: VIDEO, host: 'https://www.youtube.com', playerVars: { playsinline: 1, rel: 0, loop: 1, playlist: VIDEO, origin: location.origin }, events: { onReady: () => { ytListo = true; document.body.classList.add('con-musica'); yt.setVolume(80); if (quiere) yt.playVideo(); }, onStateChange: e => { sonaba = e.data === 1 || e.data === 3; marcar(); }, onError: sinMusica } }); };
  const s = el('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = sinMusica; document.head.append(s);
  setInterval(() => { if (ytListo && sonaba && yt.getCurrentTime) { reloj.s = yt.getCurrentTime(); reloj.t = performance.now(); } }, 500);
}
function sinMusica() { document.body.classList.remove('con-musica'); const c = $('.cancion'); if (c) c.hidden = true; if (!document.body.classList.contains('cerrado')) avisar('La música no pudo cargar. El recorrido sigue igual.'); }
function sonar() { quiere = true; if (ytListo) yt.playVideo(); }
son.onclick = () => { if (ytListo) sonaba ? yt.pauseVideo() : yt.playVideo(); };
let volver = false; document.addEventListener('visibilitychange', () => { if (!ytListo) return; if (document.hidden) { volver = sonaba; yt.pauseVideo(); } else if (volver) yt.playVideo(); });

/* ---------- la ola: un hilo de luz a lo ancho; cada pulso nace en el botón y lo recorre ---------- */
const PULSO = 60 / 75, oc = $('#ola'), ox = oc.getContext('2d'); let nivel = 0, brisa = 0, hiloC = null, OW = 0, OH = 0;
function medirOla() { const s = Math.min(devicePixelRatio || 1, 2); OW = oc.clientWidth; OH = oc.clientHeight; oc.width = OW * s; oc.height = OH * s; ox.setTransform(s, 0, 0, s, 0, 0); hiloC = ox.createLinearGradient(0, 0, OW, 0); [[0, '#6f9bff'], [.3, '#b48cff'], [.55, '#ff9fb0'], [.78, '#ffc964'], [1, '#fff0c4']].forEach(([p, q]) => hiloC.addColorStop(p, q)); }
function ola(t, dt, vel) {
  if (!OW || !document.body.classList.contains('con-musica') || visorAbierto || document.body.classList.contains('cerrado')) return;
  nivel += ((sonaba ? 1 : .12) - nivel) * (1 - Math.pow(.05, dt)); brisa += (Math.min(Math.abs(vel) / 1600, 1) - brisa) * (1 - Math.pow(.02, dt));
  const seg = quieto ? 0 : t / 1000, b = (sonaba ? reloj.s + (t - reloj.t) / 1000 : 0) / PULSO, fase = b - Math.floor(b), golpe = sonaba ? Math.exp(-fase * 3.6) + .45 * Math.exp(-((fase + .5) % 1) * 5) : 0;
  const base = OH - 42, bx = OW - 40, amp = 3 + nivel * (5 + golpe * 7) + brisa * 9, frentes = sonaba && !quieto ? [fase, fase + 1, fase + 2].map(e => ({ x: bx - e * OW * .42, k: Math.exp(-e * .75) })) : [];
  const alto = (x, d) => { let y = Math.sin(x * .013 + seg * 1.7 + d) * .5 + Math.sin(x * .029 - seg * 2.3 + d * 1.7) * .32 + Math.sin(x * .0061 + seg * .9 - d) * .4; y *= amp; for (const f of frentes) { const r = (x - f.x) / 34; if (r > -3 && r < 3) y -= Math.exp(-r * r) * Math.cos(r * 2.4 + d * .5) * 23 * f.k * nivel; } return base + y; };
  ox.globalCompositeOperation = 'source-over'; ox.globalAlpha = 1; ox.clearRect(0, 0, OW, OH); ox.globalCompositeOperation = 'lighter'; ox.strokeStyle = hiloC; ox.lineJoin = 'round';
  for (const [d, w, o] of [[0, 9, .10], [0, 4, .2], [0, 1.5, .95], [1.1, 1, .42], [2.3, .8, .28]]) { ox.beginPath(); for (let x = 0; x <= OW + 5; x += 5) { const y = alto(x, d); x ? ox.lineTo(x, y) : ox.moveTo(x, y); } ox.lineWidth = w; ox.globalAlpha = o * (.45 + .55 * nivel) * (.8 + .2 * golpe); ox.stroke(); }
  for (const f of frentes) if (f.x > -20) { const r = 17 * f.k + 4; ox.globalAlpha = .75 * f.k * nivel; ox.drawImage(brillo, f.x - r, alto(f.x, 0) - r, r * 2, r * 2); }
}

/* ---------- inicio ---------- */
async function inicio() {
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  const C = $('#camino'), p = el('section', 'portada'); girasol(p, '', { pie: [.66, .96] }); const h = viva(el('h1', '', 'Cierre 2026')), s = el('p', 'bajada'), b = el('button', 'boton', 'Abriendo'); b.disabled = true; p.append(h, s, b); C.append(p);
  try { iniciarAgua(); } catch (e) { console.error(e); gl = null; } medir(); addEventListener('resize', medir); requestAnimationFrame(ciclo);
  try {
    const k = location.hash.slice(1), raw = Uint8Array.from(atob(k.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)); if (raw.length !== 32) throw 0;
    llave = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
    D = JSON.parse(new TextDecoder().decode(await abrir('f/indice.bin')));
  } catch (e) { s.textContent = navigator.onLine === false ? 'No hay conexión. Prueba de nuevo en un momento.' : 'Este enlace está incompleto. Pídeme el enlace completo y ábrelo otra vez.'; b.remove(); return; }
  if (editar) { try { cambios = JSON.parse(localStorage.getItem(CLAVE) || '{}'); const pelar = s => (s || '').normalize('NFD').replace(/[^a-zA-Z0-9]/g, '').toLowerCase(); /* lo ya publicado deja de contar como cambio */ Object.keys(cambios).forEach(k => { if (k in D.textos && pelar(cambios[k]) === pelar(D.textos[k])) delete cambios[k]; }); } catch (_) { } }
  poner(s, 'bajada'); D.meses[0].fotos.slice(0, 2).forEach(f => fotoUrl(f.chica).catch(() => { }));
  prepararMusica(C); b.disabled = false; b.textContent = 'Toca y suena';
  let hecho = false; const entrar = () => { if (hecho) return; hecho = true; sonar(); armar(); document.body.classList.remove('cerrado'); const r = b.getBoundingClientRect(); chispear(r.left + r.width / 2, r.top, 70, 2.4); b.textContent = 'Baja despacio'; const bajar = () => scrollTo({ top: p.offsetHeight - innerHeight * .2, behavior: quieto ? 'auto' : 'smooth' }); setTimeout(bajar, 500); b.onclick = bajar; };
  b.onclick = entrar; if (editar) { barraEdicion(); entrar(); }
}
inicio();
})();
