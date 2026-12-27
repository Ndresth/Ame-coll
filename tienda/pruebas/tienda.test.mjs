import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { precioVenta, leerCostos } from '../precios.mjs';
import { construir } from '../construir.mjs';
import { pesos, total, mensajePedido, enlaceWhatsApp } from '../sitio/pedido.js';

const temporal = t => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'ame-')); t.after(() => fs.rmSync(d, { recursive: true })); return d; };
const archivos = dir => fs.readdirSync(dir, { recursive: true }).map(f => path.join(dir, f)).filter(f => fs.statSync(f).isFile());
const ajustes = { logo: 'A', whatsapp: '573005550123', instagram: 'cuenta.prueba', url: 'https://tienda.example' };
const bolso = cambios => ({ id: 'prueba', nombre: 'Prueba', tipo: 'Hombro', precio: 199000, descripcion: 'Un bolso.', colores: [{ nombre: 'Café', hex: '#401E12', fotos: ['foto.jpg'] }], ...cambios });
const conFoto = dir => { fs.writeFileSync(path.join(dir, 'foto.jpg'), 'x'); return dir; };

test('el precio deja entre 44.000 y 49.000 sobre el costo al por mayor', () => {
  for (let costo = 10000; costo <= 400000; costo += 500) {
    const ganancia = precioVenta(costo) - costo;
    assert.ok(ganancia >= 44000 && ganancia <= 49000, `costo ${costo}: ganancia ${ganancia}`);
  }
});

test('los costos múltiplos de 5.000 dan un precio terminado en 9.000', () => {
  for (let costo = 10000; costo <= 400000; costo += 5000) assert.equal(precioVenta(costo) % 10000, 9000, `costo ${costo}`);
  assert.equal(precioVenta(155000), 199000);
  assert.equal(precioVenta(150000), 199000);
});

test('rechaza costos mal escritos', () => {
  for (const malo of [155, 0, -5000, NaN, 155000.5]) assert.throws(() => precioVenta(malo), /Costo inválido/);
});

test('lee costos con punto y coma o coma, puntos y signo de pesos', () => {
  const costos = leerCostos('id;costo\r\ntote;$155.000\r\n\r\nsobre,150000\n');
  assert.deepEqual([...costos], [['tote', 155000], ['sobre', 150000]]);
});

test('arma el mensaje del pedido con el total', () => {
  const lineas = [{ cantidad: 2, nombre: 'Tote', color: 'Café', precio: 199000 }, { cantidad: 1, nombre: 'Sobre', color: 'Rosa', precio: 139000 }];
  assert.equal(total(lineas), 537000);
  assert.equal(mensajePedido(lineas), 'Hola AMÉ, quiero hacer este pedido:\n2 x Tote, café: $398.000\n1 x Sobre, rosa: $139.000\nTotal: $537.000');
  assert.equal(new URL(enlaceWhatsApp('573005550123', 'café & más')).searchParams.get('text'), 'café & más');
  assert.equal(pesos(1250000), '$1.250.000');
});

function sinEnlacesRotosNiCostos(salida) {
  for (const archivo of archivos(salida)) {
    if (/\.(html|js|css)$/.test(archivo)) assert.doesNotMatch(fs.readFileSync(archivo, 'utf8'), /"costo"|costos\.csv/, archivo);
    if (!archivo.endsWith('.html')) continue;
    const html = fs.readFileSync(archivo, 'utf8');
    for (const [, ruta] of html.matchAll(/(?:href|src)="([^"#]+)[^"]*"/g)) {
      if (/^https?:/.test(ruta)) continue;
      assert.ok(fs.existsSync(path.resolve(path.dirname(archivo), decodeURIComponent(ruta))), `${path.basename(archivo)} apunta a ${ruta}`);
    }
  }
}

test('construye el catálogo del repositorio sin enlaces rotos ni costos', t => {
  const salida = path.join(temporal(t), 'dist');
  construir({ ajustes, salida });
  const productos = JSON.parse(fs.readFileSync(new URL('../catalogo/productos.json', import.meta.url), 'utf8'));
  assert.equal(archivos(path.join(salida, 'bolsos')).length, productos.length);
  sinEnlacesRotosNiCostos(salida);
});

test('con el catálogo vacío avisa y no muestra filtros ni un pedido inventado', t => {
  const salida = path.join(temporal(t), 'dist');
  assert.ok(construir({ ajustes, salida, productos: [] }).some(a => /vacío/.test(a)));
  const html = fs.readFileSync(path.join(salida, 'index.html'), 'utf8');
  assert.match(html, /Estamos preparando el catálogo/);
  assert.match(html, /wa\.me\/573005550123\?text=/);
  assert.doesNotMatch(html, /class="filtros"|class="burbuja"|Ver bolsos<\/a>\s*<\/div>\s*<div class="dije"/);
  sinEnlacesRotosNiCostos(salida);
});

test('la portada usa la foto del bolso destacado que esté disponible', t => {
  const dir = conFoto(temporal(t)), salida = path.join(dir, 'dist');
  const agotado = [{ nombre: 'Café', hex: '#401E12', fotos: ['foto.jpg'], agotado: true }];
  const portada = productos => { construir({ ajustes, salida, carpetaFotos: dir, productos }); sinEnlacesRotosNiCostos(salida); return fs.readFileSync(path.join(salida, 'index.html'), 'utf8').match(/class="portada-foto" href="bolsos\/([^.]+)\.html"/)?.[1]; };
  assert.equal(portada([bolso({ id: 'uno' }), bolso({ id: 'dos', destacado: true })]), 'dos');
  assert.equal(portada([bolso({ id: 'uno', colores: agotado }), bolso({ id: 'dos' })]), 'dos');
  assert.equal(portada([bolso({ id: 'uno', colores: agotado })]), undefined);
});

test('la ficha compartida lleva la foto real del bolso y escapa el texto', t => {
  const dir = temporal(t), salida = path.join(dir, 'dist');
  construir({ ajustes, salida, carpetaFotos: conFoto(dir), productos: [bolso({ nombre: 'Uno <b>"dos"</b>' })] });
  const html = fs.readFileSync(path.join(salida, 'bolsos/prueba.html'), 'utf8');
  assert.match(html, /og:image" content="https:\/\/tienda\.example\/fotos\/foto\.jpg"/);
  assert.doesNotMatch(html, /<b>/);
});

test('frena la construcción si el catálogo tiene errores', t => {
  const dir = conFoto(temporal(t)), salida = path.join(dir, 'dist');
  const falla = (cambios, patron) => assert.throws(() => construir({ ajustes, salida, carpetaFotos: dir, productos: [bolso(cambios)] }), patron);
  falla({ costo: 155000 }, /repositorio es público/);
  falla({ precio: '199.000' }, /número entero/);
  falla({ id: 'Con Espacio' }, /"id"/);
  falla({ colores: [{ nombre: 'Café', hex: '#401E12', fotos: ['no-esta.jpg'] }] }, /no existe catalogo\/fotos\/no-esta\.jpg/);
  falla({ colores: [{ nombre: 'Café', hex: '#401E12', fotos: ['iphone.HEIC'] }] }, /usa JPG, PNG o WebP/);
  assert.throws(() => construir({ ajustes: { ...ajustes, whatsapp: '+57 300' }, salida }), /whatsapp/);
  assert.ok(!fs.existsSync(salida), 'no debe escribir nada si falla');
});
