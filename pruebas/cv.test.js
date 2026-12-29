const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs');
const {ponerFoto} = require('../assets/cv.js');

test('ponerFoto añade la foto sin tocar el PDF original y con índices correctos', () => {
  const base = new Uint8Array(fs.readFileSync(`${__dirname}/../assets/cv.pdf`)), jpg = new Uint8Array([255, 216, 1, 2, 255, 217]);
  const pdf = Buffer.from(ponerFoto(base, jpg, 460, 460)), t = pdf.toString('latin1');
  assert.ok(pdf.subarray(0, base.length).equals(Buffer.from(base)));
  const inicio = +t.match(/startxref\s+(\d+)\s+%%EOF\s*$/)[1];
  assert.ok(t.startsWith('xref', inicio));
  const [, num, pos] = t.slice(inicio).match(/^xref\n(\d+) 1\n(\d{10}) 00000 n \n/);
  assert.ok(t.startsWith(`${num} 0 obj`, +pos));
  assert.match(t.slice(0, base.length), new RegExp(`\\n${num} 0 obj\\s*<<[^>]*/Subtype\\s*/Image`));
  assert.ok(t.startsWith('xref', +t.slice(inicio).match(/\/Prev (\d+)/)[1]));
});

test('el CV incluye todas las tecnologías y repositorios de la página', () => {
  const html = fs.readFileSync(`${__dirname}/../index.html`, 'utf8'), corte = html.indexOf('<article class="cv"');
  const pagina = html.slice(0, corte), cv = html.slice(corte, html.indexOf('</article>', corte));
  const texto = cv.replace(/<[^>]+>/g, ' ');
  const tecnologias = [...pagina.matchAll(/<h3>([^<]+)<\/h3><a class="ir"/g)].map(m => m[1]);
  const repos = [...new Set(pagina.match(/https:\/\/github\.com\/BitBro404\/[\w-]+/g))];
  assert.ok(tecnologias.length >= 15 && repos.length >= 6);
  assert.deepEqual(tecnologias.filter(t => !new RegExp(`(^|[^\\w])${t}([^\\w]|$)`).test(texto)), []);
  assert.deepEqual(repos.filter(r => !cv.includes(`${r}"`)), []);
});
