// Prompt de la página. Los datos salen del propio HTML; aquí no se repite nada.
const limpio = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const ORDENES = {
  help: 'muestra esta ayuda',
  whoami: 'quién soy',
  herramientas: 'lenguajes y herramientas',
  repos: 'lista los repositorios',
  abrir: 'abrir <repo>: abre su código en GitHub',
  log: 'mis últimos commits',
  clima: 'ciudad y clima de la barra',
  contacto: 'GitHub, LinkedIn y correo',
  cv: 'descarga mi CV en PDF',
  clear: 'limpia la pantalla',
};

// Devuelve {lineas: [{t, d?, url?}], abrir?, cv?, limpiar?}
function ejecutar(entrada, datos) {
  const [orden = '', ...resto] = entrada.trim().split(/\s+/), arg = limpio(resto.join(''));
  switch (orden.toLowerCase()) {
    case '': return {lineas: []};
    case 'help': return {lineas: Object.entries(ORDENES).map(([t, d]) => ({t, d}))};
    case 'whoami': return {lineas: [{t: datos.nombre}, {t: datos.bio}]};
    case 'herramientas': return {lineas: [{t: datos.herramientas.join('  ')}]};
    case 'repos': return {lineas: datos.repos.map(r => ({t: r.nombre, d: r.texto, url: r.url}))};
    case 'contacto': return {lineas: datos.contacto.map(c => ({t: c.nombre, url: c.url}))};
    case 'log': return {lineas: datos.log.length ? datos.log : [{t: 'log: GitHub no ha respondido todavía.'}]};
    case 'clima': return {lineas: [{t: datos.clima}]};
    case 'cv': return {lineas: [{t: 'Elige «Guardar como PDF» en la ventana de impresión.'}], cv: true};
    case 'clear': return {lineas: [], limpiar: true};
    case 'abrir': {
      if (!arg) return {lineas: [{t: 'abrir: falta el repositorio. Prueba «abrir krystal».'}]};
      const claves = r => [limpio(r.nombre), limpio(r.url.split('/').pop())];
      const r = datos.repos.find(r => claves(r).includes(arg)) || datos.repos.find(r => claves(r).some(c => c.startsWith(arg)));
      return r ? {lineas: [{t: `Abriendo ${r.nombre}`, url: r.url}], abrir: r.url}
        : {lineas: [{t: `abrir: no existe «${resto.join(' ')}». Escribe «repos» para ver la lista.`}]};
    }
    default: return {lineas: [{t: `${orden}: orden no encontrada. Escribe «help».`}]};
  }
}

// Completa la orden o el repositorio; null si no hay nada que completar
function completar(texto, datos) {
  const m = texto.match(/^\s*abrir\s+(.+)$/i);
  if (m) { const r = datos.repos.find(r => limpio(r.nombre).startsWith(limpio(m[1]))); return r && limpio(m[1]) ? `abrir ${r.nombre}` : null; }
  const o = texto.trim() && Object.keys(ORDENES).find(o => o.startsWith(texto.trim().toLowerCase()));
  return o ? (o === 'abrir' ? 'abrir ' : o) : null;
}

if (typeof module !== 'undefined') module.exports = {ejecutar, completar};
else {
  const $ = s => document.querySelector(s), todos = s => [...document.querySelectorAll(s)];
  const datos = {
    nombre: $('h1').textContent, bio: $('.bio').textContent,
    herramientas: todos('#herramientas .pan h3').map(e => e.textContent),
    contacto: todos('.links a').map(a => ({nombre: a.textContent.trim(), url: a.href})),
    repos: todos('.repo').map(r => ({nombre: r.querySelector('h3').textContent, texto: r.querySelector('p').textContent, url: r.querySelector('a').href})),
    // Llegan más tarde: se leen al pedirlos
    get log() { return todos('.historial li').map(l => ({t: l.querySelector('a').textContent, d: `${l.querySelector('.msj').textContent} (${l.querySelector('time').textContent})`, url: l.querySelector('a').href})); },
    get clima() { return $('.lugar .dato').textContent; },
  };
  const forma = $('.prompt'), campo = forma.querySelector('input'), salida = $('.salida');
  const historial = []; let pos = 0;
  const nodo = (tag, clase, texto) => { const e = document.createElement(tag); e.className = clase; e.textContent = texto; return e; };

  // El CV es la hoja de impresión de la página (.cv). Espera la foto de GitHub 3 s como mucho.
  async function descargarCV() {
    await Promise.race([window.fotoLista, new Promise(r => setTimeout(r, 3000))]);
    const titulo = document.title;
    addEventListener('afterprint', () => { document.title = titulo; }, {once: true});
    document.title = 'CV Luis José Pichón Gómez'; // nombre que propone el navegador para el archivo
    print();
  }
  $('.bajar').addEventListener('click', descargarCV);

  function lanzar(entrada) {
    const r = ejecutar(entrada, datos);
    if (entrada.trim()) { historial.push(entrada); }
    pos = historial.length;
    if (r.limpiar) return salida.replaceChildren();
    const bloque = nodo('div', 'eco', '');
    const orden = nodo('p', 'orden', ''); orden.append(nodo('span', 'ps', '~$ '), entrada); bloque.append(orden);
    for (const l of r.lineas) {
      const p = nodo('p', l.d ? 'fila' : '', '');
      if (l.url) { const a = nodo('a', '', l.t); a.href = l.url; p.append(a); } else p.append(nodo('span', l.d ? 'clave' : '', l.t));
      if (l.d) p.append(nodo('span', 'tenue', l.d));
      bloque.append(p);
    }
    salida.append(bloque);
    if (r.abrir) window.open(r.abrir, '_blank', 'noopener');
    if (r.cv) descargarCV();
    forma.scrollIntoView({block: 'nearest'});
  }
  forma.addEventListener('submit', e => { e.preventDefault(); lanzar(campo.value); campo.value = ''; });
  campo.addEventListener('keydown', e => {
    if (e.key === 'Tab' && !e.shiftKey) {
      // Sin nada nuevo que completar, Tab sigue moviendo el foco
      const c = completar(campo.value, datos);
      if (c && c !== campo.value) { e.preventDefault(); campo.value = c; }
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault(); pos = Math.max(0, Math.min(historial.length, pos + (e.key === 'ArrowUp' ? -1 : 1))); campo.value = historial[pos] ?? '';
    }
  });
  todos('.atajos button').forEach(b => b.addEventListener('click', () => lanzar(b.textContent)));
  $('.sesion').addEventListener('click', e => { if (!e.target.closest('a,button') && !String(getSelection())) campo.focus({preventScroll: true}); });
  todos('.solo-js').forEach(e => { e.hidden = false; });

  const foto = $('.foto');
  foto.addEventListener('click', () => foto.setAttribute('aria-pressed', foto.getAttribute('aria-pressed') !== 'true'));
}
