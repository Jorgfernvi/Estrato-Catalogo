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
En `index.html`, `PROXIMAMENTE=["comederos"]` muestra los comederos como "Próximamente" (sin precios ni pedidos) y la web abre en Lámparas. Para activarlos, cambia a `PROXIMAMENTE=[]`.

## Publicar
1. Crear un repo nuevo en GitHub (ej. `estrato-tienda`) y subir esta carpeta.
2. Settings → Pages → main, / (root).
3. El número de WhatsApp está en `WSP` dentro de `index.html` (hoy 922 128 784).
