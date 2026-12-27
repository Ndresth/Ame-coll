// Construye el sitio: lee ajustes.json y catalogo/, y escribe las páginas en dist/.
// Uso: node construir.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pesos, mensajePedido, mensajeConsulta, enlaceWhatsApp } from './sitio/pedido.js';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const esc = texto => String(texto).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const leerJSON = ruta => JSON.parse(fs.readFileSync(path.join(AQUI, ruta), 'utf8'));
const NOMBRE = 'AMÉ Bags & Accessories';
const agotado = bolso => bolso.colores.every(c => c.agotado);
const colorInicial = bolso => bolso.colores.find(c => !c.agotado) ?? bolso.colores[0];

// ---------- Revisión del catálogo ----------
export function revisar(productos, carpetaFotos) {
  const fallas = [], vistos = new Set();
  productos.forEach((b, i) => {
    const falla = texto => fallas.push(`${b.id ?? `producto ${i + 1}`}: ${texto}`);
    if (!/^[a-z0-9-]+$/.test(b.id ?? '')) falla('"id" solo admite minúsculas sin tilde, números y guiones');
    if (vistos.has(b.id)) falla('"id" repetido');
    vistos.add(b.id);
    if ('costo' in b) falla('quita "costo": el repositorio es público. Los costos van en catalogo/costos.csv');
    for (const campo of ['nombre', 'tipo', 'descripcion']) if (!b[campo]?.trim?.()) falla(`falta "${campo}"`);
    if (!Number.isInteger(b.precio) || b.precio < 1000) falla('"precio" debe ser un número entero en pesos, por ejemplo 199000');
    if (!b.colores?.length) falla('falta al menos un color');
    for (const c of b.colores ?? []) {
      if (!c.nombre || !/^#[0-9a-f]{6}$/i.test(c.hex ?? '')) falla('cada color lleva "nombre" y "hex", por ejemplo #401E12');
      if (!c.fotos?.length) falla(`el color ${c.nombre} no tiene fotos`);
      for (const foto of c.fotos ?? []) {
        if (!/\.(jpe?g|png|webp)$/i.test(foto)) falla(`${foto} no abre en todos los navegadores: usa JPG, PNG o WebP`);
        else if (!fs.existsSync(path.join(carpetaFotos, foto))) falla(`no existe catalogo/fotos/${foto}`);
      }
    }
  });
  if (fallas.length) throw new Error(`El catálogo tiene ${fallas.length} problema(s):\n- ${fallas.join('\n- ')}`);
}

// ---------- Piezas de página ----------
function pagina({ titulo, descripcion, raiz, ajustes, ruta, imagen, cuerpo }) {
  const url = ajustes.url && ajustes.url.replace(/\/?$/, '/');
  const contacto = [
    ajustes.whatsapp && `<li><a href="https://wa.me/${esc(ajustes.whatsapp)}">WhatsApp</a></li>`,
    ajustes.instagram && `<li><a href="https://www.instagram.com/${esc(ajustes.instagram)}/">Instagram</a></li>`,
  ].filter(Boolean).join('');
  return `<!DOCTYPE html>
<html lang="es-CO" data-raiz="${raiz}">
<head>
<meta charset="utf-8">
<title>${esc(titulo)}</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="${esc(descripcion)}">
<meta name="theme-color" content="#401E12">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(NOMBRE)}">
<meta property="og:title" content="${esc(titulo)}">
<meta property="og:description" content="${esc(descripcion)}">
${url ? `<meta property="og:url" content="${esc(url + ruta)}">\n<meta property="og:image" content="${esc(url + imagen)}">\n<link rel="canonical" href="${esc(url + ruta)}">\n` : ''}<link rel="icon" href="${raiz}marca/icono.svg" type="image/svg+xml">
<link rel="preload" href="${raiz}fuentes/cormorant-garamond-500.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${raiz}estilos.css">
<script type="module" src="${raiz}tienda.js"></script>
</head>
<body>
<a class="saltar" href="#contenido">Ir al contenido</a>
<header class="cabeza">
  <a class="logo" href="${raiz}index.html"><img src="${raiz}marca/logotipo.svg" alt="AMÉ, inicio" width="118" height="47"></a>
  <nav aria-label="Principal"><a href="${raiz}index.html#bolsos">Bolsos</a><a href="${raiz}index.html#como-comprar">Cómo comprar</a></nav>
  <button type="button" id="abrir-bolsa" aria-haspopup="dialog"><img src="${raiz}marca/isotipo.svg" alt="" width="24" height="22">Bolsa <span id="conteo">0</span></button>
</header>
<main id="contenido">
${cuerpo}
</main>
<footer class="pie">
  <img src="${raiz}marca/vertical.svg" alt="${esc(NOMBRE)}" width="240" height="180" loading="lazy">
  <ul><li><a href="${raiz}index.html#bolsos">Bolsos</a></li><li><a href="${raiz}index.html#como-comprar">Cómo comprar</a></li>${contacto}</ul>
</footer>
<dialog id="bolsa" aria-labelledby="titulo-bolsa">
  <div class="bolsa-cabeza"><h2 id="titulo-bolsa">Tu bolsa</h2><button type="button" id="cerrar-bolsa">Cerrar</button></div>
  <ul id="lineas"></ul>
  <div class="bolsa-vacia"><p>Aún no has agregado bolsos.</p><a class="boton" data-cierra href="${raiz}index.html#bolsos">Ver bolsos</a></div>
  <div class="bolsa-pie">
    <p class="bolsa-total">Total <strong id="total"></strong></p>
    <a class="boton" id="pedir" href="https://wa.me/" target="_blank" rel="noopener">Pedir por WhatsApp</a>
    <p>El envío y la forma de pago se acuerdan por el chat.</p>
  </div>
</dialog>
</body>
</html>
`;
}

const tarjeta = (b, raiz) => {
  const principal = colorInicial(b);
  return `<li class="bolso" data-tipo="${esc(b.tipo)}" data-precio="${b.precio}"><a href="${raiz}bolsos/${b.id}.html">
  <img src="${raiz}fotos/${esc(principal.fotos[0])}" alt="${esc(`${b.nombre} en ${principal.nombre.toLowerCase()}`)}" width="800" height="1000" loading="lazy">
  <h3>${esc(b.nombre)}</h3><span class="precio">${agotado(b) ? 'Agotado' : pesos(b.precio)}</span>
  <span class="tipo">${esc(b.tipo)}</span><span class="tonos" role="img" aria-label="Colores: ${esc(b.colores.map(c => c.nombre).join(', '))}">${b.colores.map(c => `<i style="background:${c.hex}"></i>`).join('')}</span>
</a></li>`;
};

function inicio(productos, ajustes) {
  const tipos = [...new Set(productos.map(b => b.tipo))];
  // La portada muestra la foto real de un bolso a la venta: el "destacado" o, si no hay, el primero disponible
  const disponibles = productos.filter(b => !agotado(b));
  const b = disponibles.find(d => d.destacado) ?? disponibles[0], color = b && colorInicial(b);
  const pedido = b && mensajePedido([{ cantidad: 1, nombre: b.nombre, color: color.nombre, precio: b.precio }]);
  return pagina({
    titulo: 'AMÉ Bags & Accessories: bolsos de mujer', raiz: '', ruta: '', imagen: 'marca/compartir.jpg', ajustes,
    descripcion: 'Bolsos de mujer femeninos, atemporales y chic. Elige el tuyo, escoge el color y pídelo por WhatsApp.',
    cuerpo: `<section class="portada">
  <div class="portada-texto">
    <h1>Bolsos femeninos, atemporales y chic sin esfuerzo</h1>
    <p>Elige el tuyo, escoge el color y pídelo por WhatsApp.</p>
    ${b ? '<a class="boton" href="#bolsos">Ver bolsos</a>' : ''}
  </div>
  ${b ? `<a class="portada-foto" href="bolsos/${b.id}.html"><img src="fotos/${esc(color.fotos[0])}" alt="${esc(`${b.nombre} en ${color.nombre.toLowerCase()}`)}" width="800" height="1000" fetchpriority="high"><span>${esc(b.nombre)} <strong>${pesos(b.precio)}</strong></span></a>` : '<div class="dije"><img src="marca/isotipo.svg" alt="" width="360" height="330"></div>'}
</section>
<section class="catalogo" id="bolsos">
${productos.length ? `  <div class="catalogo-cabeza">
    <h2>Bolsos</h2>
    <p id="resultado" role="status">${productos.length} ${productos.length === 1 ? 'modelo' : 'modelos'}</p>
    <label for="orden"><span>Ordenar </span><select id="orden"><option value="">Destacados</option><option value="menor">Menor precio</option><option value="mayor">Mayor precio</option></select></label>
  </div>
  <div class="filtros" role="group" aria-label="Filtrar por tipo"><button type="button" data-tipo="" aria-pressed="true">Todos</button>${tipos.map(t => `<button type="button" data-tipo="${esc(t)}" aria-pressed="false">${esc(t)}</button>`).join('')}</div>
  <ul class="rejilla" id="rejilla">
${productos.map(p => tarjeta(p, '')).join('\n')}
  </ul>` : `  <h2>Bolsos</h2>
  <p class="vacio">Estamos preparando el catálogo. Muy pronto verás aquí cada bolso con sus fotos, colores y precio.</p>
  ${ajustes.whatsapp ? `<a class="boton" href="${esc(enlaceWhatsApp(ajustes.whatsapp, 'Hola AMÉ, ¿qué bolsos tienen disponibles?'))}" target="_blank" rel="noopener">Preguntar por WhatsApp</a>` : ''}`}
</section>
<section class="compra" id="como-comprar">
  <div>
    <h2>Cómo comprar</h2>
    <ol>
      <li><strong>Elige tu bolso.</strong> Abre el que te gusta, escoge el color y agrégalo a la bolsa.</li>
      <li><strong>Envía el pedido.</strong> El mensaje de WhatsApp sale listo, con cada bolso, su color y el total.</li>
      <li><strong>Acuerda la entrega.</strong> En el chat confirmamos disponibilidad, envío y forma de pago.</li>
    </ol>
  </div>
  ${b ? `<figure>
    <figcaption>Así llega tu pedido</figcaption>
    <div class="chat"><p class="chat-nombre"><img src="marca/isotipo.svg" alt="" width="30" height="27" loading="lazy">AMÉ</p><p class="burbuja">${esc(pedido).replace(/\n/g, '<br>')}</p><p class="burbuja respuesta">¡Hola! Ya reviso si está disponible y te confirmo.</p></div>
  </figure>` : ''}
</section>`,
  });
}

function fichaBolso(b, productos, ajustes) {
  const inicial = colorInicial(b), raiz = '../';
  const otros = [...productos.filter(o => o !== b && o.tipo === b.tipo), ...productos.filter(o => o.tipo !== b.tipo)].slice(0, 4);
  const datos = [['Medidas', b.medidas], ['Material', b.material], ['Incluye', b.incluye]].filter(([, v]) => v);
  return pagina({
    titulo: `${b.nombre}, ${pesos(b.precio)} | AMÉ`, raiz, ruta: `bolsos/${b.id}.html`, ajustes,
    imagen: `fotos/${encodeURIComponent(inicial.fotos[0])}`,
    descripcion: `${b.descripcion} Colores: ${b.colores.map(c => c.nombre.toLowerCase()).join(', ')}.`,
    cuerpo: `<article class="ficha" data-id="${b.id}">
  <div class="fotos">${inicial.fotos.map((f, i) => `<img src="../fotos/${esc(f)}" alt="${esc(`${b.nombre} en ${inicial.nombre.toLowerCase()}${i ? `, foto ${i + 1}` : ''}`)}" width="800" height="1000">`).join('')}</div>
  <div class="ficha-datos">
    <p class="miga"><a href="../index.html#bolsos">Bolsos</a> / ${esc(b.tipo)}</p>
    <h1>${esc(b.nombre)}</h1>
    <p class="precio">${pesos(b.precio)}</p>
    <p>${esc(b.descripcion)}</p>
    <fieldset class="colores">
      <legend>Color: <span id="color-elegido">${esc(inicial.nombre)}</span></legend>
      ${b.colores.map(c => `<label${c.agotado ? ' class="agotado"' : ''}><input type="radio" name="color" value="${esc(c.nombre)}"${c === inicial ? ' checked' : ''}${c.agotado ? ' disabled' : ''}><i style="background:${c.hex}"></i>${esc(c.nombre)}${c.agotado ? ', agotado' : ''}</label>`).join('\n      ')}
    </fieldset>
    <button type="button" class="boton" id="agregar"${agotado(b) ? ' disabled' : ''}>${agotado(b) ? 'Agotado' : 'Agregar a la bolsa'}</button>
    <a class="consultar" id="consultar" href="${esc(enlaceWhatsApp(ajustes.whatsapp, mensajeConsulta(b.nombre, inicial.nombre)))}" target="_blank" rel="noopener">Preguntar por este bolso</a>
    ${datos.length ? `<dl>${datos.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : ''}
  </div>
</article>
${otros.length ? `<section class="catalogo otros"><h2>También te puede gustar</h2><ul class="rejilla">
${otros.map(o => tarjeta(o, raiz)).join('\n')}
</ul></section>` : ''}`,
  });
}

// ---------- Construcción ----------
export function construir({
  productos = leerJSON('catalogo/productos.json'), ajustes = leerJSON('ajustes.json'),
  carpetaFotos = path.join(AQUI, 'catalogo/fotos'), salida = path.join(AQUI, 'dist'),
} = {}) {
  revisar(productos, carpetaFotos);
  if (ajustes.whatsapp && !/^\d{10,15}$/.test(ajustes.whatsapp)) throw new Error('ajustes.json: "whatsapp" va solo con números e indicativo, por ejemplo 573001234567');
  const avisos = [];
  if (!ajustes.whatsapp) avisos.push('Falta "whatsapp" en ajustes.json: el pedido se abre sin destinatario.');
  if (!ajustes.url) avisos.push('Falta "url" en ajustes.json: los enlaces compartidos no mostrarán foto.');
  if (!productos.length) avisos.push('El catálogo está vacío: agrega los bolsos en catalogo/productos.json.');

  fs.rmSync(salida, { recursive: true, force: true });
  fs.cpSync(path.join(AQUI, 'sitio'), salida, { recursive: true });
  for (const carpeta of ['bolsos', 'fotos', 'marca']) fs.mkdirSync(path.join(salida, carpeta));

  // Logo: cambia "logo" en ajustes.json (A o B) y todo el sitio usa esa propuesta
  const marca = path.join(AQUI, '../marca', `propuesta-${ajustes.logo}`), archivo = (tipo, version) => path.join(marca, tipo, `AME-${ajustes.logo}_${version}.${tipo.toLowerCase()}`);
  if (!fs.existsSync(marca)) throw new Error(`ajustes.json: no existe la propuesta de logo "${ajustes.logo}"`);
  for (const [version, destino] of [['5-logotipo_rosa', 'logotipo'], ['2-vertical_cafe', 'vertical'], ['6-isotipo_cafe', 'isotipo']]) fs.copyFileSync(archivo('SVG', version), path.join(salida, 'marca', `${destino}.svg`));
  fs.copyFileSync(archivo('JPG', '2-vertical_rosa-sobre-cafe'), path.join(salida, 'marca/compartir.jpg'));
  const flor = fs.readFileSync(archivo('SVG', '6-isotipo_rosa'), 'utf8'), [, ancho, alto] = flor.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/).map(Number), escala = 46 / ancho;
  fs.writeFileSync(path.join(salida, 'marca/icono.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#401E12"/><g transform="translate(9 ${(32 - alto * escala / 2).toFixed(2)}) scale(${escala.toFixed(5)})">${flor.match(/<path[^>]*>/)[0]}</g></svg>\n`);

  for (const foto of new Set(productos.flatMap(b => b.colores.flatMap(c => c.fotos)))) {
    fs.copyFileSync(path.join(carpetaFotos, foto), path.join(salida, 'fotos', foto));
    const kb = Math.round(fs.statSync(path.join(carpetaFotos, foto)).size / 1024);
    if (kb > 500) avisos.push(`${foto} pesa ${kb} KB: redúcela a menos de 500 KB para que cargue rápido en el celular.`);
  }

  // Al navegador solo llegan estos campos
  const publico = productos.map(({ id, nombre, precio, colores }) => ({ id, nombre, precio, colores: colores.map(({ nombre, fotos, agotado }) => ({ nombre, fotos, ...(agotado && { agotado }) })) }));
  fs.writeFileSync(path.join(salida, 'datos.js'), `export const ajustes = ${JSON.stringify({ whatsapp: ajustes.whatsapp })};\nexport const bolsos = ${JSON.stringify(publico)};\n`);
  fs.writeFileSync(path.join(salida, 'index.html'), inicio(productos, ajustes));
  for (const b of productos) fs.writeFileSync(path.join(salida, 'bolsos', `${b.id}.html`), fichaBolso(b, productos, ajustes));
  return avisos;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const avisos = construir();
    console.log('Sitio construido en tienda/dist');
    avisos.forEach(a => console.warn('Aviso:', a));
  } catch (error) { console.error(error.message); process.exit(1); }
}
