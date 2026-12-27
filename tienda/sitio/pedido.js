// Funciones del pedido. Las usan el navegador (tienda.js) y el constructor (construir.mjs).
export const pesos = valor => '$' + String(valor).replace(/\B(?=(\d{3})+$)/g, '.');

export const total = lineas => lineas.reduce((suma, l) => suma + l.precio * l.cantidad, 0);

export function mensajePedido(lineas) {
  return [
    'Hola AMÉ, quiero hacer este pedido:',
    ...lineas.map(l => `${l.cantidad} x ${l.nombre}, ${l.color.toLowerCase()}: ${pesos(l.precio * l.cantidad)}`),
    `Total: ${pesos(total(lineas))}`,
  ].join('\n');
}

export const mensajeConsulta = (nombre, color) => `Hola AMÉ, ¿tienen disponible el bolso ${nombre} en ${color.toLowerCase()}?`;

// Sin número, WhatsApp abre la lista de contactos con el mensaje ya escrito.
export const enlaceWhatsApp = (numero, texto) => `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
