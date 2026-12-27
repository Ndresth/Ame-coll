# AMÉ Bags & Accessories

- `marca/`: identidad de marca. Dos propuestas de logo con manual y archivos AI, PDF, PNG, JPG y SVG.
- `tienda/`: tienda en línea con catálogo, fichas y pedido por WhatsApp.

## Tienda

Sitio estático sin dependencias. Necesita Node 20 o superior.

```bash
cd tienda
npm run ver        # construye el sitio y lo abre en un servidor local
npm run probar     # corre las pruebas
```

### Agregar bolsos

El catálogo está vacío. La tienda solo muestra fotos reales de los bolsos que se venden.

1. Pon las fotos en `tienda/catalogo/fotos/`: JPG, PNG o WebP, verticales (4:5) y de menos de 500 KB.
2. Agrega el bolso en `tienda/catalogo/productos.json`.
3. Escribe el costo en `tienda/catalogo/costos.csv` y corre `npm run precios`.
4. Corre `npm run construir`. Si falta un dato o una foto, te dice cuál.

```json
{
  "id": "tote-clasico",
  "nombre": "Tote clásico",
  "tipo": "Tote",
  "descripcion": "Amplio, con dos asas y cierre de cremallera.",
  "medidas": "32 x 28 x 14 cm",
  "colores": [
    { "nombre": "Café", "hex": "#401E12", "fotos": ["tote-cafe-1.jpg", "tote-cafe-2.jpg"] },
    { "nombre": "Rosa", "hex": "#F4BCC5", "fotos": ["tote-rosa.jpg"], "agotado": true }
  ]
}
```

Son opcionales `medidas`, `material`, `incluye`, `agotado` (por color) y `destacado` (su foto va en la portada; si ninguno lo tiene, va la del primer bolso disponible).

### Precios

Precio de venta = costo al por mayor + entre $44.000 y $49.000, terminado en 9.000. Un costo de $155.000 queda en $199.000.

`costos.csv` no se sube a git, porque el repositorio es público. Lleva una línea por bolso con el formato `id;costo`, por ejemplo `tote-clasico;155000`. La construcción se detiene si encuentra un costo dentro de `productos.json`.

### Ajustes

En `tienda/ajustes.json`:

| Campo | Contenido |
|---|---|
| `logo` | `A` o `B`. Cambia el logo en todo el sitio. La elección final está pendiente; por ahora usa la A. |
| `whatsapp` | Número con indicativo, solo dígitos: `573001234567` |
| `instagram` | Usuario sin arroba |
| `url` | Dirección pública del sitio. Con ella, los enlaces compartidos muestran la foto del bolso. |

### Publicar

En cualquier hosting estático conectado al repositorio:

- Comando de construcción: `node tienda/construir.mjs`
- Carpeta pública: `tienda/dist`

## Logo

Nombre de archivo: `AME-<propuesta>_<versión>_<color>`. Los JPG añaden el fondo: `rosa-sobre-cafe`.

Los `.ai` son archivos vectoriales compatibles con PDF; Illustrator los abre directamente.
