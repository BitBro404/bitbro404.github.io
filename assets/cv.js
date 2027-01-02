// CV en PDF: assets/cv.pdf con la foto actual de GitHub.
// Actualización incremental de PDF: el original queda intacto y al final se añade la imagen nueva con el mismo número de objeto.
function ponerFoto(base, jpg, ancho, alto) {
  const t = new TextDecoder('latin1').decode(base), bytes = s => new TextEncoder().encode(s);
  const num = t.match(/(\d+) 0 obj\s*<<[^>]*\/Subtype\s*\/Image/)[1], refs = t.match(/\/(Root|Info)\s+\d+ \d+ R/g).join(' ');
  const total = t.match(/\/Size\s+(\d+)/)[1], previo = t.match(/startxref\s+(\d+)\s+%%EOF\s*$/)[1];
  const cabeza = bytes(`${num} 0 obj\n<</Type /XObject /Subtype /Image /Width ${ancho} /Height ${alto} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length}>>\nstream\n`);
  const pos = base.length + 1, xref = pos + cabeza.length + jpg.length + '\nendstream\nendobj\n'.length;
  const cola = bytes(`\nendstream\nendobj\nxref\n${num} 1\n${String(pos).padStart(10, '0')} 00000 n \ntrailer\n<</Size ${total} ${refs} /Prev ${previo}>>\nstartxref\n${xref}\n%%EOF\n`);
  const pdf = new Uint8Array(pos + cabeza.length + jpg.length + cola.length);
  let i = 0;
  for (const p of [base, bytes('\n'), cabeza, jpg, cola]) { pdf.set(p, i); i += p.length; }
  return pdf;
}

if (typeof module !== 'undefined') module.exports = {ponerFoto};
else {
  const boton = document.querySelector('.bajar'), LADO = 460;
  const traer = async (url, cache = 'default') => { const r = await fetch(url, {cache, signal: AbortSignal.timeout(8000), referrerPolicy: 'no-referrer', credentials: 'omit'}); if (!r.ok) throw Error(r.status); return r; };
  async function conFoto() {
    const [base, foto] = await Promise.all([
      // Pregunta al servidor si hay un CV más nuevo que el guardado en caché
      traer(boton.href, 'no-cache').then(r => r.arrayBuffer()),
      traer('https://avatars.githubusercontent.com/u/209288003?s=460').then(r => r.blob()).then(createImageBitmap)]);
    const c = document.createElement('canvas'); c.width = c.height = LADO;
    c.getContext('2d').drawImage(foto, 0, 0, LADO, LADO);
    const jpg = await new Promise(r => c.toBlob(r, 'image/jpeg', .92));
    return ponerFoto(new Uint8Array(base), new Uint8Array(await jpg.arrayBuffer()), LADO, LADO);
  }
  // Sin JavaScript, o si algo falla, el enlace baja el PDF con la foto que ya trae
  boton.addEventListener('click', async e => {
    e.preventDefault();
    if (boton.ariaBusy === 'true') return;
    boton.ariaBusy = 'true';
    const a = document.createElement('a'); a.download = boton.download; a.href = boton.href;
    try { a.href = URL.createObjectURL(new Blob([await conFoto()], {type: 'application/pdf'})); } catch {}
    a.click(); boton.ariaBusy = 'false';
    if (a.href.startsWith('blob:')) setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  });
}
