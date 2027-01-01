// node --test pruebas/
const test = require('node:test'), assert = require('node:assert/strict');
const {ejecutar, completar} = require('../assets/terminal.js');
const G = 'https://github.com/BitBro404/';
const datos = {log: [], clima: 'Riohacha 31° soleado', nombre: 'Luis', bio: 'Bio', sobreMi: [{t: 'Soy Luis'}, {t: 'programo', d: 'de noche'}], herramientas: ['Python', 'Rust'], contacto: [{nombre: 'GitHub', url: G}],
  repos: [{nombre: 'Isla Dinámica', texto: 'a', url: G + 'dinamic-island'}, {nombre: 'Flujo Dev TDD', texto: 'b', url: G + 'TDD-skill'}, {nombre: 'Krystal', texto: 'c', url: G + 'Krystal'}]};

test('abrir encuentra por nombre, sin tildes, por slug y por prefijo', () => {
  for (const [q, slug] of [['abrir Isla Dinámica', 'dinamic-island'], ['abrir isla dinamica', 'dinamic-island'], ['ABRIR dinamic-island', 'dinamic-island'], ['abrir kry', 'Krystal'], ['abrir tdd-skill', 'TDD-skill']])
    assert.equal(ejecutar(q, datos).abrir, G + slug, q);
});
test('abrir sin repo, o con uno que no existe, no abre nada', () => {
  for (const q of ['abrir', 'abrir ///', 'abrir nada', 'abrir https://malo.example']) { const r = ejecutar(q, datos); assert.equal(r.abrir, undefined, q); assert.equal(r.lineas.length, 1); }
});
test('órdenes', () => {
  assert.equal(ejecutar('repos', datos).lineas.length, 3);
  assert.equal(ejecutar('  whoami ', datos).lineas[0].t, 'Luis');
  assert.ok(ejecutar('clear', datos).limpiar);
  assert.deepEqual(ejecutar('   ', datos).lineas, []);
  assert.match(ejecutar('constructor', datos).lineas[0].t, /no encontrada/);
});
test('sobre-mi cuenta quién soy y se completa con Tab', () => {
  assert.deepEqual(ejecutar('sobre-mi', datos).lineas, datos.sobreMi);
  assert.equal(completar('so', datos), 'sobre-mi');
});
test('log y clima', () => {
  assert.match(ejecutar('log', datos).lineas[0].t, /no ha respondido/);
  assert.equal(ejecutar('log', {...datos, log: [{t: 'abc', d: 'x', url: G}]}).lineas[0].t, 'abc');
  assert.equal(ejecutar('clima', datos).lineas[0].t, 'Riohacha 31° soleado');
});
test('Tab completa órdenes y repos', () => {
  assert.equal(completar('he', datos), 'help'); // antes que «herramientas»
  assert.equal(completar('her', datos), 'herramientas');
  assert.equal(completar('ab', datos), 'abrir ');
  assert.equal(completar('abrir isla', datos), 'abrir Isla Dinámica');
  assert.equal(completar('', datos), null); assert.equal(completar('zz', datos), null);
});

test('cv pide el documento y se completa con Tab', () => {
  assert.equal(ejecutar('cv', datos).cv, true);
  assert.equal(completar('cv', datos), 'cv');
  assert.ok(ejecutar('help', datos).lineas.some(l => l.t === 'cv'));
});
