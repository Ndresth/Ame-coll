// Calcula el precio de venta a partir del costo al por mayor y lo guarda en productos.json.
// Uso: node precios.mjs [archivo.csv]   (por defecto catalogo/costos.csv, que git ignora)
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

export const GANANCIA_MIN = 44000;
export const GANANCIA_MAX = 49000;

// El precio terminado en 9.000 que deja entre 44.000 y 49.000 de ganancia.
// Los costos múltiplos de 5.000 siempre tienen uno; si no lo hay, suma la ganancia máxima.
export function precioVenta(costo) {
  if (!Number.isInteger(costo) || costo < 10000) throw new Error(`Costo inválido: ${costo}. Escríbelo completo, en pesos (155000)`);
  const redondo = Math.floor((costo + GANANCIA_MAX - 9000) / 10000) * 10000 + 9000;
  return redondo >= costo + GANANCIA_MIN ? redondo : costo + GANANCIA_MAX;
}

// Acepta "id;costo" o "id,costo", con o sin puntos y signo de pesos.
export function leerCostos(texto) {
  const costos = new Map();
  for (const fila of texto.split(/\r?\n/)) {
    const [id, valor] = fila.split(/[;,\t]/).map(c => c.trim());
    if (!id || id.toLowerCase() === 'id') continue;
    costos.set(id, Number((valor ?? '').replace(/[$.\s]/g, '')));
  }
  return costos;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const archivo = process.argv[2] ?? fileURLToPath(new URL('catalogo/costos.csv', import.meta.url));
  const ruta = new URL('catalogo/productos.json', import.meta.url);
  if (!fs.existsSync(archivo)) {
    console.error(`No encuentro ${archivo}. Copia catalogo/costos.ejemplo.csv como catalogo/costos.csv y escribe tus costos.`);
    process.exit(1);
  }
  const costos = leerCostos(fs.readFileSync(archivo, 'utf8'));
  const productos = JSON.parse(fs.readFileSync(ruta, 'utf8'));
  const tabla = {};
  for (const bolso of productos) {
    if (!costos.has(bolso.id)) { tabla[bolso.id] = { precio: bolso.precio, nota: 'sin costo: no cambia' }; continue; }
    const costo = costos.get(bolso.id);
    try { bolso.precio = precioVenta(costo); } catch (error) { console.error(`${bolso.id}: ${error.message}. No se cambió ningún precio.`); process.exit(1); }
    tabla[bolso.id] = { costo, precio: bolso.precio, ganancia: bolso.precio - costo };
    costos.delete(bolso.id);
  }
  fs.writeFileSync(ruta, JSON.stringify(productos, null, 2) + '\n');
  console.table(tabla);
  if (costos.size) console.warn('Estos costos no corresponden a ningún producto:', [...costos.keys()].join(', '));
}
