// Cada sección se escribe al llegar a ella: primero la orden, después su salida.
// El texto siempre está en el HTML; aquí solo se destapa. La clase «teclea» la pone el <head>
// si el visitante admite movimiento; sin ella no se oculta nada.
(() => {
const root = document.documentElement;
if (!root.classList.contains('teclea')) return;
window.tecleoListo = true;
const activos = new Set(), secciones = [];
let previo = 0, pedido = 0;

function escribir(el, porSegundo, fin = () => {}) {
  const trozos = [], w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const n = w.currentNode, p = n.parentElement;
    // Un bloque dentro de otro escribe lo suyo: si lo hicieran los dos, el texto quedaría cortado
    const b = p.closest('.bloque');
    if (b && b !== el && el.contains(b)) continue;
    // Dentro de flex o grid, partir el texto crearía otra columna
    if (/\S/.test(n.data) && !p.closest('.sr,svg,.ps') && !/flex|grid/.test(getComputedStyle(p).display)) trozos.push({n, t: n.data});
  }
  for (const z of trozos) { z.resto = document.createElement('span'); z.resto.className = 'oculto'; z.resto.textContent = z.t; z.n.data = ''; z.n.after(z.resto); }
  // Lo largo acelera para no pasar de 2,5 s
  porSegundo = Math.max(porSegundo, trozos.reduce((a, z) => a + z.t.length, 0) / 2.5);
  const cursor = document.createElement('span'); cursor.className = 'tc'; cursor.setAttribute('aria-hidden', 'true');
  const tarea = {el, trozos, cursor, porSegundo, i: 0, pos: 0, deuda: 0, fin};
  activos.add(tarea); pedir();
}
function avanzar(t, letras) {
  while (letras > 0 && t.i < t.trozos.length) {
    const z = t.trozos[t.i], c = Math.min(letras, z.t.length - t.pos);
    t.pos += c; letras -= c;
    z.n.data = z.t.slice(0, t.pos); z.resto.textContent = z.t.slice(t.pos); z.n.after(t.cursor);
    if (t.pos === z.t.length) { z.resto.remove(); t.i++; t.pos = 0; }
  }
  if (t.i >= t.trozos.length) { t.cursor.remove(); activos.delete(t); t.fin(); }
}
function cuadro(ahora) {
  pedido = 0;
  const dt = Math.min(ahora - (previo || ahora - 16), 60) / 1000; previo = ahora;
  for (const t of [...activos]) { t.deuda += dt * t.porSegundo; const n = Math.floor(t.deuda); if (n) { t.deuda -= n; avanzar(t, n); } }
  if (activos.size) pedir(); else previo = 0;
}
const pedir = () => { if (!pedido) pedido = requestAnimationFrame(cuadro); };

function mostrar(b, porSegundo) { if (b.classList.contains('ya')) return; b.classList.add('ya'); if (porSegundo) escribir(b, porSegundo); }
function soltar(s) {
  if (!s.lista) return;
  for (const b of s.bloques) if (b.visto && !b.turno) {
    b.turno = true; s.reloj = Math.max(performance.now(), s.reloj) + 110;
    setTimeout(() => mostrar(b.el, b.el.matches('.titular') ? 26 : 130), s.reloj - performance.now());
  }
}
function empezar(s) {
  if (s.iniciada) return;
  s.iniciada = true; s.orden.classList.add('ya');
  escribir(s.orden, 20, () => { s.lista = true; soltar(s); });
}
function completar(s) {
  s.iniciada = s.lista = true; s.orden.classList.add('ya');
  for (const b of s.bloques) { b.turno = true; mostrar(b.el); }
  for (const t of [...activos]) if (s.el.contains(t.el)) avanzar(t, Infinity);
}

const ojo = new IntersectionObserver(entradas => {
  for (const e of entradas) if (e.isIntersecting) {
    ojo.unobserve(e.target);
    const s = secciones.find(s => s.el.contains(e.target)), b = s.bloques.find(b => b.el === e.target);
    if (!b) { empezar(s); continue; }
    b.visto = true;
    // Se llegó por abajo o de un salto: la orden ya quedó arriba y no hay que esperarla
    if (!s.iniciada && s.orden.getBoundingClientRect().bottom < 0) { empezar(s); for (const t of [...activos]) if (t.el === s.orden) avanzar(t, Infinity); }
    soltar(s);
  }
}, {rootMargin: '0px 0px -10% 0px'});
for (const el of document.querySelectorAll('[data-teclea]')) {
  const s = {el, orden: el.querySelector('.orden1,h2'), bloques: [...el.querySelectorAll('.bloque')].map(el => ({el})), reloj: 0};
  secciones.push(s); ojo.observe(s.orden); s.bloques.forEach(b => ojo.observe(b.el));
  // Quien ya interactúa no espera a la animación
  for (const ev of ['focusin', 'pointerdown']) el.addEventListener(ev, () => completar(s), {once: true});
}
function todo() { ojo.disconnect(); secciones.forEach(completar); root.classList.remove('teclea'); }
addEventListener('pausa', todo);
matchMedia('(prefers-reduced-motion:reduce)').addEventListener('change', e => { if (e.matches) todo(); });
})();
