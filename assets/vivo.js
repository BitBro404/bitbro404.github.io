// Datos en vivo: foto y commits de GitHub, clima de Open-Meteo y ciudad de BigDataCloud.
// Cada bloque falla por separado; sin red queda el contenido del HTML.
(() => {
const RIOHACHA = {ciudad: 'Riohacha', lat: 11.54, lon: -72.91, zona: 'America/Bogota'};
const PROPIO = 'https://github.com/BitBro404/', SIN_CONTAR = ['bitbro404.github.io', 'BitBro404'], FORK = 'dinamic-island-android';

// Un decimal son unos 11 km: basta para el clima y no señala una casa
const redondear = n => Math.round(n * 10) / 10;

// Códigos WMO de Open-Meteo
function cielo(codigo, dia) {
  if (codigo === 0) return dia ? 'soleado' : 'despejado';
  if (codigo <= 2) return 'algo nublado';
  if (codigo === 3) return 'nublado';
  if (codigo === 45 || codigo === 48) return 'niebla';
  if (codigo >= 51 && codigo <= 57) return 'llovizna';
  if ((codigo >= 61 && codigo <= 67) || (codigo >= 80 && codigo <= 82)) return 'lluvia';
  if ((codigo >= 71 && codigo <= 77) || codigo === 85 || codigo === 86) return 'nieve';
  if (codigo >= 95) return 'tormenta';
  return '';
}

const diaDe = fecha => new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Bogota'}).format(fecha);

// La búsqueda de GitHub omite los forks: sus commits llegan aparte, mezclados con los del proyecto original
const juntar = (items, delFork) => [...items, ...delFork.filter(i => i.author?.login === 'BitBro404').map(i => ({...i, repository: {name: FORK}}))]
  .sort((a, b) => new Date(b.commit.author.date) - new Date(a.commit.author.date));

// Respuesta de GitHub → {commits, actual, dias}. Fuera quedan las fusiones y lo que no sea de BitBro404.
function resumir(items, ahora, nDias = 30) {
  const commits = items.filter(i => i.parents.length < 2 && i.html_url.startsWith(PROPIO)).map(i => ({
    sha: i.sha.slice(0, 7), url: i.html_url, repo: i.repository.name, fecha: i.commit.author.date, mensaje: i.commit.message.split('\n')[0],
  }));
  const cuenta = {};
  for (const c of commits) { const d = diaDe(new Date(c.fecha)); cuenta[d] = (cuenta[d] || 0) + 1; }
  const dias = Array.from({length: nDias}, (_, i) => { const d = diaDe(new Date(ahora - (nDias - 1 - i) * 864e5)); return {dia: d, n: cuenta[d] || 0}; });
  const actual = commits.find(c => !SIN_CONTAR.includes(c.repo));
  return {commits: commits.slice(0, 9), actual: actual ? actual.repo : null, dias};
}

function hace(fecha, ahora) {
  const s = (new Date(fecha) - ahora) / 1000, f = new Intl.RelativeTimeFormat('es', {numeric: 'auto'});
  for (const [u, t] of [['year', 31536e3], ['month', 2592e3], ['day', 86400], ['hour', 3600], ['minute', 60]]) if (Math.abs(s) >= t) return f.format(Math.trunc(s / t), u);
  return 'ahora mismo';
}

if (typeof module !== 'undefined') { module.exports = {redondear, cielo, juntar, resumir, hace}; return; }

const $ = s => document.querySelector(s);
const nodo = (tag, clase, texto = '') => { const e = document.createElement(tag); if (clase) e.className = clase; e.textContent = texto; return e; };
const enlace = (url, texto) => { const a = nodo('a', '', texto); a.href = url; return a; };
const pedir = async url => { const r = await fetch(url, {signal: AbortSignal.timeout(9000), referrerPolicy: 'no-referrer', credentials: 'omit'}); if (!r.ok) throw Error(r.status); return r.json(); };

/* Foto: la actual de GitHub; si no llega, sigue la copia local */
const foto = new Image();
foto.onload = () => { $('.foto img').src = $('.cv img').src = foto.src; };
foto.src = 'https://avatars.githubusercontent.com/u/209288003?s=460';

/* Open to work: la casilla «Available for hire» de GitHub (Settings, Public profile) */
pedir('https://api.github.com/users/BitBro404').then(u => { if (!u.hireable) throw 0; $('.dispo').classList.add('si'); }).catch(() => { $('.dispo').hidden = true; });

/* Ciudad, clima y hora */
const lugar = $('.lugar'), hora = $('.hora'), dialogo = $('#ubicacion'), aviso = $('.aviso'), volver = $('.volver');
let sitio = RIOHACHA;
function ponerHora() {
  hora.textContent = new Intl.DateTimeFormat('es-CO', {timeZone: sitio.zona, hour: '2-digit', minute: '2-digit', hourCycle: 'h23'}).format(new Date());
  hora.title = `Hora en ${sitio.ciudad}`;
}
(function tic() { ponerHora(); setTimeout(tic, 60000 - Date.now() % 60000); })();
async function ponerSitio(s) {
  let clima = '';
  try {
    const d = await pedir(`https://api.open-meteo.com/v1/forecast?latitude=${s.lat}&longitude=${s.lon}&current=temperature_2m,weather_code,is_day&timezone=auto`);
    clima = ` ${Math.round(d.current.temperature_2m)}° ${cielo(d.current.weather_code, d.current.is_day)}`.trimEnd();
    s = {...s, zona: d.timezone};
  } catch { /* sin clima: queda la ciudad */ }
  sitio = s; lugar.querySelector('.dato').textContent = s.ciudad + clima;
  volver.hidden = s.ciudad === RIOHACHA.ciudad; ponerHora();
}
ponerSitio(RIOHACHA);
lugar.addEventListener('click', () => { aviso.textContent = ''; dialogo.showModal(); });
volver.addEventListener('click', () => { ponerSitio(RIOHACHA); dialogo.close(); });
$('.usar').addEventListener('click', e => {
  const boton = e.currentTarget, fin = t => { aviso.textContent = t; boton.disabled = false; };
  if (!navigator.geolocation) return fin('Este navegador no comparte la ubicación.');
  boton.disabled = true; aviso.textContent = 'Esperando tu permiso…';
  navigator.geolocation.getCurrentPosition(async ({coords}) => {
    const lat = redondear(coords.latitude), lon = redondear(coords.longitude);
    aviso.textContent = 'Buscando tu ciudad…';
    try {
      const d = await pedir(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=es`);
      await ponerSitio({ciudad: d.city || d.locality || d.principalSubdivision || 'Tu zona', lat, lon, zona: Intl.DateTimeFormat().resolvedOptions().timeZone});
      fin(''); dialogo.close();
    } catch { fin('No pude averiguar tu ciudad. Sigue la de Riohacha.'); }
  }, err => fin(err.code === 1 ? 'Sin permiso no cambia nada: sigue Riohacha.' : 'No pude obtener tu ubicación. Sigue la de Riohacha.'), {maximumAge: 6e5, timeout: 15000});
});
if (!('closedBy' in HTMLDialogElement.prototype)) dialogo.addEventListener('click', e => {
  const r = dialogo.getBoundingClientRect();
  if (e.target === dialogo && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) dialogo.close();
});

/* Commits. Guardados 10 minutos en la pestaña: GitHub admite 10 consultas por minuto */
async function commits() {
  const CLAVE = 'commits-v2';
  try { const g = JSON.parse(sessionStorage.getItem(CLAVE)); if (g && Date.now() - g.t < 6e5) return g.r; } catch { /* sin caché */ }
  const [d, delFork] = await Promise.all([
    pedir('https://api.github.com/search/commits?q=user:BitBro404+author:BitBro404&sort=author-date&order=desc&per_page=100'),
    pedir(`https://api.github.com/repos/BitBro404/${FORK}/commits?per_page=100`).catch(() => []),
  ]);
  const r = resumir(juntar(d.items, delFork), Date.now());
  try { sessionStorage.setItem(CLAVE, JSON.stringify({t: Date.now(), r})); } catch { /* sin caché */ }
  return r;
}
commits().then(r => {
  if (!r.commits.length) throw Error('vacío');
  const ahora = Date.now(), ultimo = r.commits[0];
  // Nombre y descripción salen de la ventana del repositorio, si está en la página
  const url = PROPIO + (r.actual || ''), ficha = [...document.querySelectorAll('.repo')].find(e => e.querySelector('a').href === url);
  $('.en-curso').replaceChildren(enlace(url, ficha ? ficha.querySelector('h3').textContent : r.actual || 'BitBro404'));
  $('.en-curso-texto').textContent = ficha ? ficha.querySelector('p').textContent : '';
  $('.ultimo').replaceChildren(enlace(ultimo.url, ultimo.mensaje));
  $('.ultimo-texto').textContent = `${hace(ultimo.fecha, ahora)}, en ${ultimo.repo}`;

  const total = r.dias.reduce((a, d) => a + d.n, 0), max = Math.max(1, ...r.dias.map(d => d.n)), barras = $('.barras');
  const corto = d => new Intl.DateTimeFormat('es', {day: 'numeric', month: 'short', timeZone: 'UTC'}).format(new Date(d));
  barras.replaceChildren(...r.dias.map(d => { const b = nodo('i', d.n ? '' : 'cero'); b.style.setProperty('--n', d.n / max); b.title = `${corto(d.dia)}: ${d.n} ${d.n === 1 ? 'commit' : 'commits'}`; return b; }));
  barras.setAttribute('aria-label', `${total} commits en los últimos ${r.dias.length} días. Máximo en un día: ${Math.max(...r.dias.map(d => d.n))}.`);
  $('.actividad').textContent = `${total} commits en ${r.dias.length} días`;
  $('.eje').replaceChildren(nodo('span', '', corto(r.dias[0].dia)), nodo('span', '', 'hoy'));

  $('.historial').replaceChildren(...r.commits.map(c => {
    const li = nodo('li'), t = nodo('time', 'tenue', hace(c.fecha, ahora)); t.dateTime = c.fecha;
    li.append(enlace(c.url, c.sha), nodo('span', 'msj', c.mensaje), nodo('span', 'clave', c.repo), t); return li;
  }));
  $('.registro').classList.add('lleno');
}).catch(() => { $('.espera').textContent = 'GitHub no responde ahora mismo. '; $('.espera').append(enlace('https://github.com/BitBro404', 'Ver mi actividad en GitHub')); });
})();
