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
  const r = await fetch(ruta); if (!r.ok) throw new Error(ruta + ' ' + r.status);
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
function tocar(x, y) { dedo.x = ux = x; dedo.y = uy = y; dedo.t = performance.now(); dedo.abajo = true; gota(x, y, 1); anillo(x, y); chispear(x, y, 9); empujar(x, y); }
function mover(x, y) { dedo.x = x; dedo.y = y; dedo.t = performance.now(); if (Math.hypot(x - ux, y - uy) > 62) { gota(x, y, .55); chispear(x, y, 2); ux = x; uy = y; } inclinar(x, y); }
function soltar() { dedo.abajo = false; soltarFoto(); }
const pasivo = { passive: true, capture: true };
addEventListener('touchstart', e => { const t = e.changedTouches[0]; tocar(t.clientX, t.clientY); }, pasivo);
addEventListener('touchmove', e => { const t = e.changedTouches[0]; mover(t.clientX, t.clientY); }, pasivo);
addEventListener('touchend', soltar, pasivo); addEventListener('touchcancel', soltar, pasivo);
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
    if (this.foto) { st.setProperty('--x', v.x + 'px'); st.setProperty('--y', v.y + 'px'); st.setProperty('--rx', v.rx + 'deg'); st.setProperty('--ry', v.ry + 'deg'); st.setProperty('--rz', v.rz + 'deg'); st.setProperty('--s', v.s); st.setProperty('--b', limitar(v.b, 0, 1)); st.setProperty('--gx', v.gx + '%'); st.setProperty('--gy', v.gy + '%'); }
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
const NX = 11, NY = 5, FW = 336, FH = 480, hoja = new Image(); hoja.src = 'img/girasol.webp';
const flores = [];
function girasol(donde, estilo = '', o = {}) {
  const d = el('div', 'girasol'), c = el('canvas'); c.width = FW * (o.q || 1); c.height = FH * (o.q || 1); d.append(c); if (estilo) d.style.cssText = estilo; d.setAttribute('aria-hidden', 'true'); donde.append(d);
  const f = { d, c, g: c.getContext('2d'), x: 0, y: 0, vx: 0, vy: 0, id: '', f: Math.random() * 6, ver: false, lento: o.lento || 1 }; flores.push(f); veFlor.observe(d); d._f = f; return f;
}
const veFlor = new IntersectionObserver(es => es.forEach(e => e.target._f.ver = e.isIntersecting), { rootMargin: '80px' });
function pintarFlor(f, t, dt) {
  const b = f.d.getBoundingClientRect(), cxx = b.left + b.width / 2, cyy = b.top + b.height * .345;
  const reciente = t - dedo.t < 5200; let tx, ty;
  if (reciente) { tx = (dedo.x - cxx) / (innerWidth * .62); ty = (dedo.y - cyy) / (innerHeight * .42); }
  else { tx = (innerWidth / 2 - cxx) / innerWidth + Math.sin(t / 2600 + f.f) * .5; ty = Math.sin(t / 3400 + f.f * 2) * .4; }
  tx = limitar(tx, -1, 1); ty = limitar(ty, -1, 1); if (quieto) { tx *= .3; ty *= .3; }
  const K = 26 / f.lento, C = 7.5; f.vx += ((tx - f.x) * K - f.vx * C) * dt; f.vy += ((ty - f.y) * K - f.vy * C) * dt; f.x += f.vx * dt; f.y += f.vy * dt;
  const u = limitar((f.x + 1) / 2, 0, 1) * (NX - 1), v = limitar((f.y + 1) / 2, 0, 1) * (NY - 1);
  const i = Math.floor(u), k = Math.min(5, Math.round((u - i) * 5)) / 5, j = Math.round(v), id = i + ',' + j + ',' + k;
  if (id === f.id || !hoja.complete || !hoja.naturalWidth) return; f.id = id;
  const g = f.g, W = f.c.width, H = f.c.height, s = hoja.naturalWidth / NX, h = hoja.naturalHeight / NY; g.globalAlpha = 1; g.clearRect(0, 0, W, H);
  g.drawImage(hoja, (k > .5 ? i + 1 : i) * s, j * h, s, h, 0, 0, W, H);
  const m = k > .5 ? 1 - k : k; if (m > .05) { g.globalAlpha = m; g.globalCompositeOperation = 'source-atop'; g.drawImage(hoja, (k > .5 ? i : i + 1) * s, j * h, s, h, 0, 0, W, H); g.globalCompositeOperation = 'source-over'; }
}

/* ---------- cielo y agua (WebGL) ---------- */
const lienzo = $('#agua'); let gl, U = {}, escala = Math.min(devicePixelRatio || 1, 1.5), luz = { p: 0, dim: 1 }, texOk = 0;
const VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
const FS = `precision highp float;uniform vec2 R;uniform float T,P,D,S;uniform vec4 G[8];uniform sampler2D A,B,C;uniform float ia;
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
 float fl=0.;for(int i=0;i<9;i++){float f=float(i);vec2 o=vec2(fract(sin(f*12.98)*43.7+T*.006*(1.+mod(f,3.)))*ra*1.2-.1*ra,fract(cos(f*7.23)*91.3+T*.011*(1.+mod(f,4.)*.5)+S*.35));float z=.004+.013*fract(f*.377);float r=length(q-o);fl+=smoothstep(z,z*.45,r)*(.10+.12*sin(T*.8+f*2.));}
 c+=vec3(1.,.72,.3)*max(fl,0.)*(.5+.5*P);
 c*=D;c+=lz*(.42+.3*(1.-P));
 c+=(h2(px+fract(T))-.5)/200.;gl_FragColor=vec4(c,1.);}`;
function iniciarAgua() {
  gl = lienzo.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' }); if (!gl) return;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
  const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p); gl.useProgram(p);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(p, 0, 'a'); gl.vertexAttribPointer(gl.getAttribLocation(p, 'a'), 2, gl.FLOAT, false, 0, 0);
  ['R', 'T', 'P', 'D', 'S', 'G', 'A', 'B', 'C', 'ia'].forEach(n => U[n] = gl.getUniformLocation(p, n));
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  ['noche', 'alba', 'oro'].forEach((n, i) => {
    const t = gl.createTexture(), im = new Image(); gl.uniform1i(U['ABC'[i]], i);
    im.onload = () => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
      for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.uniform1f(U.ia, im.naturalWidth / im.naturalHeight); texOk++; }; im.src = `img/${n}.jpg`; });
  lienzo.addEventListener('webglcontextlost', e => { e.preventDefault(); gl = null; lienzo.style.display = 'none'; });
}
function medir() {
  lienzo.width = Math.round(lienzo.clientWidth * escala); lienzo.height = Math.round(lienzo.clientHeight * escala); if (gl) gl.viewport(0, 0, lienzo.width, lienzo.height);
  const s = Math.min(devicePixelRatio || 1, 2); cc.width = cc.clientWidth * s; cc.height = cc.clientHeight * s; cx.setTransform(s, 0, 0, s, 0, 0);
  const s2 = Math.min(s, 1.5); pc.width = pc.clientWidth * s2; pc.height = pc.clientHeight * s2; px2.setTransform(s2, 0, 0, s2, 0, 0);
}
const arr = new Float32Array(32);
function agua(t) {
  if (!gl) return; const H = lienzo.clientHeight, ancho = lienzo.clientWidth / H;
  gotas.forEach((g, i) => { arr[i * 4] = g.x / H; arr[i * 4 + 1] = 1 - g.y / H; arr[i * 4 + 2] = Math.min((t - g.t) / 1000, 9); arr[i * 4 + 3] = quieto ? 0 : g.a; });
  gl.uniform2f(U.R, lienzo.width, lienzo.height); gl.uniform1f(U.T, (t / 1000) % 1000); gl.uniform1f(U.P, luz.p); gl.uniform1f(U.D, texOk < 1 ? 0 : luz.dim); gl.uniform1f(U.S, luz.s || 0); gl.uniform4fv(U.G, arr); gl.drawArrays(gl.TRIANGLES, 0, 3);
}
let zonas = [];
function mirarScroll() {
  const max = document.documentElement.scrollHeight - innerHeight, y = scrollY, m = innerHeight / 2; luz.s = max > 0 ? y / max : 0;
  luz.pd = suave(.04, .9, luz.s); let d = .56;
  for (const [z, v] of zonas) { const b = z.getBoundingClientRect(), c = suave(-innerHeight * .15, innerHeight * .3, Math.min(m - b.top, b.bottom - m) + innerHeight * .12); d += (v - .56) * c; }
  luz.dd = limitar(d, .3, 1.05);
  if (!document.body.classList.contains('cerrado')) cuota = (d > .9 ? 11 : 5) * (innerWidth < 700 ? 1 : 1.8);
}

/* ---------- ciclo ---------- */
let par = false, mitad = false, ta = performance.now(), lentos = 0, cuadros = 0, ys = 0;
function ciclo(t) {
  requestAnimationFrame(ciclo); const dt = Math.min((t - ta) / 1000, .034), real = t - ta; ta = t; if (document.hidden) return;
  cuadros++; par = !par; if (real > 21) lentos++; if (cuadros === 60) { if (lentos > 24) { if (escala > .7) { escala *= .75; medir(); } else mitad = true; } cuadros = lentos = 0; }
  mirarScroll(); const k = 1 - Math.pow(.02, dt); luz.p += ((luz.pd || 0) - luz.p) * k; luz.dim += (luz.dd - luz.dim) * k;
  const vel = limitar((scrollY - ys) / Math.max(dt, .008), -3000, 3000); ys = scrollY;
  if (!quieto && Math.abs(vel) > 500) for (const f of fotosVer) if (f !== actual) f.empuje({ rz: vel * .066 * f.lado * dt, y: vel * .72 * dt, rx: -vel * .21 * dt });
  if (!visorAbierto && !(mitad && par)) agua(t); for (const r of resortes) r.paso(dt);
  for (const f of flores) if (f.ver && !visorAbierto) pintarFlor(f, t, dt);
  if (visorAbierto) pasoVisor(dt);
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
    const h = el('section', 'mes'); h.append(viva(el('h2', '', m.nombre))); girasol(h); C.append(h); zonas.push([h, .8]);
    m.fotos.forEach(f => C.append(momento(f, i++)));
    if (mi === D.meses.length - 2) {
      const c = el('section', 'campo'), j = el('div', 'fijo'); j.append(viva(poner(el('p'), 'campo')));
      girasol(j, 'left:27%;bottom:15svh;width:25%;filter:blur(1.6px) brightness(.72)', { q: .5, lento: 1.8 }); girasol(j, 'left:57%;bottom:17svh;width:22%;filter:blur(2px) brightness(.68)', { q: .5, lento: 2.2 });
      girasol(j, 'left:-13%;bottom:-3svh;width:54%', { lento: 1.2 }); girasol(j, 'right:-12%;bottom:-5svh;width:58%', { lento: 1.4 }); girasol(j, 'left:21%;bottom:-13svh;width:62%'); c.append(j); C.append(c); veMom.observe(c); zonas.push([c, 1]);
    }
  });
  const f = D.mejor, h = el('section', 'mejor'), l = viva(el('div', 'lado')); l.append(el('p', 'fecha', f.fecha), poner(el('p', 'corta'), f.n + '.corta')); h.append(marco(f, i), l); C.append(h); veMom.observe(h); zonas.push([h, .75]);
  const z = el('section', 'cierre'), b = el('button', 'sobre'), im = el('img'), ca = el('div', 'carta'); im.src = 'img/sobre.jpg'; im.loading = 'lazy'; im.alt = 'Un sobre con sello de lacre rojo, entre girasoles'; b.append(im); poner(ca, 'carta'); z.append(viva(poner(el('p'), 'sobre')), b, ca); C.append(z);
  const NA = 35, cuadros3d = [], c3 = el('canvas'); c3.width = 720; c3.height = 960; b.append(c3); const g3 = c3.getContext('2d');
  new IntersectionObserver((es, o) => {
    if (!es[0].isIntersecting) return; o.disconnect();
    for (let k = 0; k < NA; k++) { const m = new Image(); m.src = `img/ap/${String(k).padStart(2, '0')}.webp?v=3`; m.decode().then(() => { cuadros3d[k] = m; }).catch(() => { }); }
  }, { rootMargin: '4500px' }).observe(b);
  const cuadro = u => {
    const f = limitar(u, 0, 1) * (NA - 1), k = Math.min(Math.floor(f), NA - 2), m = limitar((f - k - .5) * 2.2 + .5, 0, 1); if (!cuadros3d[k] || !cuadros3d[k + 1]) return;
    g3.globalAlpha = 1; g3.drawImage(cuadros3d[k], 0, 0, 720, 960); if (m > .02) { g3.globalAlpha = m; g3.drawImage(cuadros3d[k + 1], 0, 0, 720, 960); }
  };
  const lluvia = () => { for (let k = 0; k < 30; k++) setTimeout(() => petalo(true, Math.random() * innerWidth, -40, (Math.random() - .5) * 80, 40 + Math.random() * 90), k * 85); };
  const abrirCarta = () => {
    if (z.classList.contains('abriendo')) return; z.classList.add('abriendo');
    const q = b.getBoundingClientRect(), x = q.left + q.width * .505, y = q.top + q.height * .575, alto0 = b.offsetTop + b.offsetHeight * .165;
    chispear(x, y, 90, 2.4); gota(x, y, 1.4); anillo(x, y, 1.6); if (navigator.vibrate) navigator.vibrate(18);
    ca.style.top = alto0 + 'px';
    const listo = !quieto && cuadros3d.filter(Boolean).length === NA, dura = 2900, t0 = performance.now(); let fin = false;
    const sacar = () => {
      if (fin) return; fin = true;
      z.style.setProperty('--alto', alto0 + ca.offsetHeight + innerHeight * .22 + 'px'); z.classList.add('abierta'); lluvia();
      chispear(innerWidth * .25, innerHeight * .3, 50, 2.2); setTimeout(() => chispear(innerWidth * .78, innerHeight * .24, 50, 2.2), 350);
      setTimeout(() => { const top = z.getBoundingClientRect().top + alto0; scrollBy({ top: top - Math.max(24, (innerHeight - ca.offsetHeight) / 2), behavior: quieto ? 'auto' : 'smooth' }); }, 500);
    };
    if (!listo) return sacar();
    cuadro(0); c3.classList.add('ver');
    const paso = () => { const u = (performance.now() - t0 - 180) / dura; cuadro(u); if (u >= .97) sacar(); if (u < 1) requestAnimationFrame(paso); }; paso();
  };
  b.onclick = abrirCarta; if (editar) { z.classList.add('abriendo', 'abierta'); ca.style.top = '16svh'; z.style.setProperty('--alto', '150svh'); }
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

/* ---------- música: reproductor oficial de YouTube, siempre a la vista ---------- */
let yt, ytListo = false, quiere = false, sonaba = false; const cj = $('#musica');
function prepararMusica() {
  if (editar) return; cj.hidden = false;
  window.onYouTubeIframeAPIReady = () => { yt = new YT.Player('yt', { width: 200, height: 200, videoId: VIDEO, host: 'https://www.youtube.com', playerVars: { playsinline: 1, rel: 0, loop: 1, playlist: VIDEO, origin: location.origin }, events: { onReady: () => { ytListo = true; yt.setVolume(80); if (quiere) yt.playVideo(); }, onStateChange: e => { sonaba = e.data === 1 || e.data === 3; $('#mPausa').textContent = sonaba ? 'Pausar' : 'Tocar'; }, onError: sinMusica } }); };
  const s = el('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = sinMusica; document.head.append(s);
}
function sinMusica() { cj.hidden = true; if (!$('#enYoutube') && !document.body.classList.contains('cerrado')) avisar('La música no pudo cargar. El recorrido sigue igual.'); }
function sonar() { quiere = true; if (ytListo) yt.playVideo(); }
$('#mPausa').onclick = () => { if (ytListo) sonaba ? yt.pauseVideo() : yt.playVideo(); };
let volver = false; document.addEventListener('visibilitychange', () => { if (!ytListo) return; if (document.hidden) { volver = sonaba; yt.pauseVideo(); } else if (volver) yt.playVideo(); });
{ const m = $('#mMover'); let a = null, px = 0, py = 0; m.addEventListener('pointerdown', e => { m.setPointerCapture(e.pointerId); a = { x: e.clientX - px, y: e.clientY - py }; }); m.addEventListener('pointermove', e => { if (!a) return; px = limitar(e.clientX - a.x, -(innerWidth - 144), 0); py = limitar(e.clientY - a.y, -(innerHeight - 200), 0); cj.style.transform = `translate(${px}px,${py}px)`; }); m.addEventListener('pointerup', () => a = null); m.addEventListener('pointercancel', () => a = null); }

/* ---------- inicio ---------- */
async function inicio() {
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  const C = $('#camino'), p = el('section', 'portada'); girasol(p); const h = viva(el('h1', '', 'Cierre 2026')), s = el('p', 'bajada'), b = el('button', 'boton', 'Abriendo'); b.disabled = true; p.append(h, s, b); C.append(p);
  try { iniciarAgua(); } catch (e) { console.error(e); gl = null; } medir(); addEventListener('resize', medir); requestAnimationFrame(ciclo);
  try {
    const k = location.hash.slice(1), raw = Uint8Array.from(atob(k.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)); if (raw.length !== 32) throw 0;
    llave = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
    D = JSON.parse(new TextDecoder().decode(await abrir('f/indice.bin')));
  } catch (e) { s.textContent = navigator.onLine === false ? 'No hay conexión. Prueba de nuevo en un momento.' : 'Este enlace está incompleto. Pídeme el enlace completo y ábrelo otra vez.'; b.remove(); return; }
  if (editar) { try { cambios = JSON.parse(localStorage.getItem(CLAVE) || '{}'); const pelar = s => (s || '').normalize('NFD').replace(/[^a-zA-Z0-9]/g, '').toLowerCase(); /* lo ya publicado deja de contar como cambio */ Object.keys(cambios).forEach(k => { if (k in D.textos && pelar(cambios[k]) === pelar(D.textos[k])) delete cambios[k]; }); } catch (_) { } }
  poner(s, 'bajada'); D.meses[0].fotos.slice(0, 2).forEach(f => fotoUrl(f.chica).catch(() => { }));
  prepararMusica(); b.disabled = false; b.textContent = 'Toca y suena';
  let hecho = false; const entrar = () => { if (hecho) return; hecho = true; sonar(); armar(); document.body.classList.remove('cerrado'); const r = b.getBoundingClientRect(); chispear(r.left + r.width / 2, r.top, 70, 2.4); b.textContent = 'Baja despacio'; setTimeout(() => scrollTo({ top: innerHeight * .92, behavior: quieto ? 'auto' : 'smooth' }), 900); b.onclick = () => scrollTo({ top: innerHeight * .92, behavior: 'smooth' }); };
  b.onclick = entrar; if (editar) { barraEdicion(); entrar(); }
}
inicio();
})();
