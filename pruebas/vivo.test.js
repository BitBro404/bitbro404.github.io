// node --test pruebas/
const test = require('node:test'), assert = require('node:assert/strict');
const {redondear, cielo, juntar, resumir, hace} = require('../assets/vivo.js');
const c = (repo, date, o = {}) => ({sha: 'abcdef0123456', parents: [1], html_url: `https://github.com/BitBro404/${repo}/commit/abc`, repository: {name: repo}, commit: {message: 'Título\n\ncuerpo', author: {date}}, ...o});
const AHORA = Date.parse('2026-12-28T20:00:00Z');

test('las coordenadas pierden precisión antes de salir', () => { assert.equal(redondear(11.54444), 11.5); assert.equal(redondear(-72.90722), -72.9); });
test('clima en palabras', () => {
  for (const [q, r] of [[[0, 1], 'soleado'], [[0, 0], 'despejado'], [[3, 1], 'nublado'], [[53, 1], 'llovizna'], [[65, 1], 'lluvia'], [[81, 0], 'lluvia'], [[86, 1], 'nieve'], [[95, 1], 'tormenta'], [[9, 1], '']]) assert.equal(cielo(...q), r, q);
});
test('proyecto actual: ni portafolio, ni perfil, ni fusiones, ni repos ajenos', () => {
  const r = resumir([
    c('bitbro404.github.io', '2026-12-28T18:00:00Z'), c('BitBro404', '2026-12-28T17:00:00Z'),
    c('otro', '2026-12-28T16:30:00Z', {parents: [1, 2]}), c('ajeno', '2026-12-28T16:00:00Z', {html_url: 'https://github.com/Otra/ajeno/commit/a'}),
    c('dinamic-island', '2026-12-28T15:00:00Z')], AHORA);
  assert.equal(r.actual, 'dinamic-island');
  assert.deepEqual(r.commits.map(x => x.repo), ['bitbro404.github.io', 'BitBro404', 'dinamic-island']);
  assert.equal(r.commits[0].mensaje, 'Título'); assert.equal(r.commits[0].sha, 'abcdef0');
});
test('los commits del fork: solo los míos y en su sitio por fecha', () => {
  const delFork = (date, author) => ({...c('dinamic-island-android', date), repository: undefined, author});
  const r = resumir(juntar([c('a', '2026-12-28T12:00:00-05:00'), c('b', '2026-12-28T10:00:00-05:00')],
    [delFork('2026-12-28T16:00:00Z', {login: 'BitBro404'}), delFork('2026-12-28T18:00:00Z', {login: 'D4vidDf'}), delFork('2026-12-28T18:30:00Z', null)]), AHORA);
  assert.deepEqual(r.commits.map(x => x.repo), ['a', 'dinamic-island-android', 'b']);
});
test('días según la hora de Colombia', () => {
  const r = resumir([c('a', '2026-12-28T03:00:00Z'), c('a', '2026-12-28T06:00:00Z'), c('a', '2026-10-01T06:00:00Z')], AHORA, 3);
  assert.deepEqual(r.dias, [{dia: '2026-12-26', n: 0}, {dia: '2026-12-27', n: 1}, {dia: '2026-12-28', n: 1}]);
});
test('sin commits no se rompe', () => { const r = resumir([], AHORA); assert.equal(r.actual, null); assert.equal(r.dias.length, 30); });
test('tiempo relativo', () => {
  assert.equal(hace('2026-12-28T19:59:40Z', AHORA), 'ahora mismo'); assert.equal(hace('2026-12-28T18:00:00Z', AHORA), 'hace 2 horas'); assert.equal(hace('2026-12-27T19:00:00Z', AHORA), 'ayer');
});
