import { ajustes, bolsos } from './datos.js';
import { pesos, total, mensajePedido, mensajeConsulta, enlaceWhatsApp } from './pedido.js';

const raiz = document.documentElement.dataset.raiz;
const $ = (selector, dentro = document) => dentro.querySelector(selector);
const $$ = (selector, dentro = document) => [...dentro.querySelectorAll(selector)];

// ---------- Bolsa de compras: guarda solo id, color y cantidad; el precio sale siempre del catálogo ----------
const CLAVE = 'ame-bolsa';
const buscar = (id, color) => {
  const bolso = bolsos.find(b => b.id === id);
  const tono = bolso?.colores.find(c => c.nombre === color && !c.agotado);
  return tono && { bolso, tono };
};
function leer() {
  try {
    const guardado = JSON.parse(localStorage.getItem(CLAVE)) ?? [];
    return guardado.filter(l => buscar(l.id, l.color) && Number.isInteger(l.cantidad) && l.cantidad > 0);
  } catch { return []; }
}
let bolsa = leer();
const lineas = () => bolsa.map(l => {
  const { bolso, tono } = buscar(l.id, l.color);
  return { ...l, nombre: bolso.nombre, precio: bolso.precio, foto: tono.fotos[0] };
});

const panel = $('#bolsa');
let giros = 0;

function cambiar(id, color, suma) {
  const linea = bolsa.find(l => l.id === id && l.color === color);
  if (linea) linea.cantidad += suma; else bolsa.push({ id, color, cantidad: suma });
  bolsa = bolsa.filter(l => l.cantidad > 0);
  try { localStorage.setItem(CLAVE, JSON.stringify(bolsa)); } catch { /* navegación privada: la bolsa dura lo que dure la página */ }
  pintarBolsa();
}

function crear(etiqueta, atributos = {}, ...hijos) {
  const nodo = Object.assign(document.createElement(etiqueta), atributos);
  nodo.append(...hijos);
  return nodo;
}

function pintarBolsa() {
  const ls = lineas(), unidades = ls.reduce((n, l) => n + l.cantidad, 0);
  $('#conteo').textContent = unidades;
  $('#abrir-bolsa').setAttribute('aria-label', `Abrir la bolsa, ${unidades} ${unidades === 1 ? 'bolso' : 'bolsos'}`);
  panel.classList.toggle('vacia', !ls.length);
  $('#lineas').replaceChildren(...ls.map(l => {
    const boton = (texto, suma, rotulo) => crear('button', { type: 'button', textContent: texto, ariaLabel: rotulo, onclick: () => {
      cambiar(l.id, l.color, suma);
      // al redibujar se pierde el foco: lo devuelve al mismo botón o, si la línea salió, al de cerrar
      (panel.querySelector(`[data-linea="${CSS.escape(l.id + l.color)}"] button:${suma < 0 ? 'first' : 'last'}-of-type`) ?? $('#cerrar-bolsa')).focus();
    } });
    const fila = crear('li', { className: 'linea' },
      crear('img', { src: `${raiz}fotos/${l.foto}`, alt: '', width: 80, height: 100 }),
      crear('div', {},
        crear('strong', { textContent: l.nombre }), crear('span', { textContent: l.color }),
        crear('div', { className: 'cantidad' },
          boton('−', -1, l.cantidad === 1 ? `Quitar ${l.nombre}` : `Quitar una unidad de ${l.nombre}`),
          crear('output', { textContent: l.cantidad }),
          boton('+', 1, `Agregar otra unidad de ${l.nombre}`))),
      crear('span', { className: 'linea-precio', textContent: pesos(l.precio * l.cantidad) }));
    fila.dataset.linea = l.id + l.color;
    return fila;
  }));
  $('#total').textContent = pesos(total(ls));
  $('#pedir').href = enlaceWhatsApp(ajustes.whatsapp, mensajePedido(ls));
}

$('#abrir-bolsa').addEventListener('click', () => panel.showModal());
$('#cerrar-bolsa').addEventListener('click', () => panel.close());
panel.addEventListener('click', e => { if (e.target === panel || e.target.closest('[data-cierra]')) panel.close(); });
// otra pestaña cambió la bolsa, o el navegador restauró esta página al volver atrás
addEventListener('storage', e => { if (e.key === CLAVE) { bolsa = leer(); pintarBolsa(); } });
addEventListener('pageshow', e => { if (e.persisted) { bolsa = leer(); pintarBolsa(); } });
pintarBolsa();

// ---------- Inicio: filtro por tipo y orden ----------
const rejilla = $('#rejilla');
if (rejilla) {
  const tarjetas = $$('.bolso', rejilla);
  const aplicar = () => {
    const tipo = $('.filtros [aria-pressed="true"]').dataset.tipo, orden = $('#orden').value;
    const visibles = tarjetas.filter(t => !tipo || t.dataset.tipo === tipo);
    if (orden) visibles.sort((a, b) => (a.dataset.precio - b.dataset.precio) * (orden === 'menor' ? 1 : -1));
    rejilla.classList.toggle('pareja', Boolean(tipo || orden)); // sin tarjeta grande cuando se filtra u ordena
    rejilla.replaceChildren(...visibles);
    $('#resultado').textContent = `${visibles.length} ${visibles.length === 1 ? 'modelo' : 'modelos'}`;
  };
  $$('.filtros button').forEach(b => b.addEventListener('click', () => {
    $$('.filtros button').forEach(o => o.setAttribute('aria-pressed', o === b));
    aplicar();
  }));
  $('#orden').addEventListener('change', aplicar);
  if ($('#orden').value) aplicar(); // el navegador puede recordar el orden al volver
}

// ---------- Ficha: color, fotos y botones ----------
const ficha = $('.ficha');
if (ficha) {
  const bolso = bolsos.find(b => b.id === ficha.dataset.id);
  const elegido = () => bolso.colores.find(c => c.nombre === $('[name="color"]:checked', ficha)?.value) ?? bolso.colores[0];
  const pintar = () => {
    const tono = elegido();
    $('#color-elegido').textContent = tono.nombre;
    $('#consultar').href = enlaceWhatsApp(ajustes.whatsapp, mensajeConsulta(bolso.nombre, tono.nombre));
    $('.fotos', ficha).replaceChildren(...tono.fotos.map((foto, i) => crear('img', {
      src: `${raiz}fotos/${foto}`, width: 800, height: 1000,
      alt: `${bolso.nombre} en ${tono.nombre.toLowerCase()}${i ? `, foto ${i + 1}` : ''}`,
    })));
    $('.fotos', ficha).scrollLeft = 0;
  };
  $$('[name="color"]', ficha).forEach(r => r.addEventListener('change', pintar));
  pintar();
  $('#agregar').addEventListener('click', () => {
    cambiar(bolso.id, elegido().nombre, 1);
    $('#abrir-bolsa img').style.rotate = `${++giros * 72}deg`; // la flor avanza un pétalo por bolso
    panel.showModal();
  });
}
