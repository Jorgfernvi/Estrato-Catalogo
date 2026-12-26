# Estrato · Catálogo web

Basada en el repo Figurama-catalogo, con la marca Estrato.

- `index.html`: la tienda. Comederos (tallas S/M/L, dos colores, nombre en relieve) y lámparas (color de pantalla). El pedido se arma y se envía por WhatsApp, y se anota en la pestaña "Pedidos Web" del mismo Excel con código `EST-...`.
- `fotos/`: una foto por modelo (`cumbre.webp`, `panal.webp`, ...), las fotos por código (`EST-001.webp`, ...) y la portada.
- `icono.png`: ícono de pestaña.

## Qué sale del Excel y qué está en la web
La web lee el mismo script de Google que Figurama y solo toma las filas cuyo código empieza con `EST-`.

Del Excel:
- **Precio**: hoja Cotizador, columna W (código en la columna D), como en Figurama.
- **Nombre** (hoja Catalogo, columna B): `Lampara Panal (18cm)` o `Comedero Pila S`. La segunda palabra es el modelo. En comederos con tallas, la última es la talla (S, M o L). En lámparas y modelos de talla única, lo que va después del modelo se muestra como la medida.
- **Descripción** (hoja Catalogo, columna R, "Notas"): si tiene texto, reemplaza la descripción de la web. Si está vacía, se usa la del catálogo PDF.

En la web (`index.html` y `fotos/`):
- La lista de modelos (Cumbre, Pila, Base, Marea, Horizonte, Gamuza, Clasico, Oleaje, Remolino, Llama, Vela, Brisa, Pagoda, Panal, Coral), su foto, las tallas de cada comedero y la guía de tallas.
- Los 14 colores.
- **Tamaños en modelos nuevos**: si el nombre termina en Pequeña, Chica, Mediana o Grande (ej. `Lampara Espiral Grande` y `Lampara Espiral Mediana`), las filas se juntan en un solo producto con esos tamaños.
- **Foto propia por código**: si existe `fotos/EST-xxx.webp` (el código en mayúsculas), la web la muestra completa, sin recortar, en lugar de la del modelo del catálogo.
- **Modelos nuevos**: si el nombre trae un modelo que no está en la lista (ej. `EST-001 Lampara Bruma 16 x 18 cm`), la web lo crea sola en esa colección, con la foto `fotos/EST-001.webp` (el código, en mayúsculas). Sin foto, se muestra el logo.

Lo que no esté en el Excel aparece como "Precio a consultar" y se puede pedir igual.

## Próximamente
En `index.html`, `PROXIMAMENTE=[]`: los comederos ya están a la venta y la web abre en Comederos. Para volver a ocultar una colección, pon su id en la lista (ej. `["comederos"]`).

## Precios de respaldo y modelos ocultos
- `PRECIOS_BASE`: precio que se muestra si el Excel no trae esa fila o si el script de Google no responde. Si el Excel trae precio, manda el del Excel.
- `OCULTOS=["base","marea","brisa"]`: modelos que no se muestran aunque estén en el Excel.

## Envío, plazo, Navidad, redes y opiniones
- `ENVIO={lima:10,provincias:20,dias:5}`: costo de envío (null = "por cotizar") y días hábiles. Se ven en las tarjetas, en el carrito, en el total y en el mensaje de WhatsApp.
- `NAVIDAD={activa:true,hasta:"2026-12-18"}`: aviso en la portada hasta esa fecha. Se apaga solo después.
- `REDES`: links de Instagram y TikTok de la sección "Compra con confianza".
- `OPINIONES`: opiniones reales de clientes, con foto opcional en `fotos/`. La sección aparece sola cuando hay al menos una.

## Promo de lanzamiento
En `index.html`, `PROMO={activa:true,pct:15,cupos:5}`: 15% de descuento en las primeras 5 lámparas. La franja de arriba muestra cuántas quedan, las tarjetas muestran el precio con descuento y el descuento se aplica en el carrito, en el mensaje de WhatsApp y en "Pedidos Web" (nota `[Promo 15% xN]`).
Las lámparas se cuentan con `script-promo.gs` (pegarlo en el Apps Script): cuentan los pedidos `EST-` de "Pedidos Web" con Estado **Pagado**, Imprimiendo, Enviado o Entregado. Al llegar a 5 la promo se apaga sola.

## Publicar
1. Crear un repo nuevo en GitHub (ej. `estrato-tienda`) y subir esta carpeta.
2. Settings → Pages → main, / (root).
3. El número de WhatsApp está en `WSP` dentro de `index.html` (hoy 922 128 784).

## Pinzas de playa (pack de 4)
- El precio (S/ 25 el pack) está en `PRECIOS_BASE`, como `"pinzas-Única"`. Si agregas al Excel una fila `EST-` cuyo nombre empiece con "Pinzas", manda el precio del Excel. El precio de esa fila es el del pack completo.
- `pack` es cuántas pinzas trae y `modelos` es la lista que ve el cliente. Para sumar un modelo, agrega `["archivo","Nombre"]` y su foto cuadrada en `fotos/pinzas/archivo.webp`.
- El cliente arma su mezcla (puede repetir) y los modelos elegidos salen en el carrito, en WhatsApp y en "Pedidos Web".

## Lámpara Color Cambiable (EST-014) y Filtro de color (EST-015)
- Los precios salen del Excel: EST-014 es la lámpara con 1 filtro y EST-015 es el filtro suelto. Estos dos códigos se reconocen por SKU, así que el nombre en el Excel puede ser cualquiera.
- En `index.html`, `FILTRO={extra:45,pack:3,packPrecio:219}`:
  - `extra` es el precio de cada filtro adicional comprado junto con la lámpara.
  - `packPrecio` es el precio del Pack 3 colores (lámpara + 3 filtros). La web muestra tachada la suma normal: lámpara + 2 filtros sueltos.
- El 15% de lanzamiento se aplica a la lámpara en cualquiera de las dos opciones; no se aplica a los filtros.
- Fotos: `fotos/EST-014.webp` y `fotos/EST-015.webp`.

## Precios automáticos (precios.json)
Una tarea de GitHub (`.github/workflows/precios.yml`) lee el script de Google cada 30 minutos y guarda las filas `EST-` en `precios.json`, solo si algún precio cambió. La web carga primero `precios.json` (mismo dominio, instantáneo) y luego confirma con el Excel en segundo plano.
- Para actualizar en el momento: pestaña **Actions → Actualizar precios → Run workflow**.
- Si el script de Google no responde, `precios.json` se queda como estaba.
- GitHub pausa las tareas programadas tras 60 días sin actividad en el repo; si pasa, se reactiva desde la misma pestaña Actions.

## Analítica (Google Analytics 4)
En `index.html`, `GA_ID="G-PSVQ3GQBHL"` envía las visitas y eventos directo a GA4 (no mide en localhost; vacío = nada).
`GTM_ID` está vacío a propósito: si algún día usas Tag Manager (`GTM-W739K7KJ`), ponlo ahí pero **no** agregues dentro de GTM otra etiqueta de GA4 con el mismo `G-`, o cada visita se contaría dos veces.
Eventos: `ver_coleccion`, `select_item`, `add_to_cart`, `view_cart`, `pedido_whatsapp` (con el total), `click_whatsapp`, `click_redes`. Nunca se envían nombre, celular ni dirección del cliente.

## Pagos con tarjeta (Mercado Pago Checkout Pro)
El botón azul del carrito lleva al cliente a la página de pago de Mercado Pago (tarjetas de crédito y débito). Al volver, la web le muestra si el pago salió y vacía el carrito.
- El **Access Token** vive solo en el Apps Script (Propiedades del script → `MP_TOKEN`). Nunca va en la web ni en el repo.
- Instalación del lado de Google: sigue los 4 pasos de `script-mercadopago.gs`.
- Luego cambia `const MP_ON=false;` a `true` en `index.html` para mostrar el botón.
- El botón solo aparece si todas las piezas tienen precio y el envío tiene costo (o es recojo).
- Cada pago queda en la hoja **Pagos MP** (monto, lo que recibes tras la comisión, email del cliente) y el pedido pasa a "pagado" en **Pedidos Web**.
- El script rechaza totales por debajo de los precios del Excel menos 15%, solo para las piezas que tienen SKU en el Excel. Antes de imprimir, compara el monto en **Pagos MP** con el pedido.
