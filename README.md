# Estrato · Catálogo web

Basada en el repo Figurama-catalogo, con la marca Estrato.

- `index.html`: la tienda. Comederos (tallas S/M/L, dos colores, nombre en relieve) y lámparas (color de pantalla). El pedido se arma y se envía por WhatsApp, y se anota en la pestaña "Pedidos Web" del mismo Excel con código `EST-...`.
- `fotos/`: recortes de los catálogos PDF, uno por modelo (`cumbre.webp`, `duna.webp`, ...) y la portada.
- `icono.png`: ícono de pestaña.

## Precios desde el Excel
La web lee el mismo script de Google que Figurama y solo toma las filas cuyo código empieza con `EST-`. Las `FIG-` quedan para Figurama.
- El nombre dice el modelo y, en los comederos con tallas, la talla al final: `Comedero Cumbre S` (o solo `Cumbre S`), `Comedero Cumbre M`, `Lampara Duna`.
- Modelos válidos: Cumbre, Pila, Base, Marea, Horizonte, Gamuza, Clasico, Duna, Oleaje, Remolino, Llama, Vela, Brisa, Calma, Pagoda, Panal, Coral, Nube.
- La fila necesita estar en las hojas Catalogo y Cotizador (con precio), igual que los productos de Figurama.
- Lo que no esté en el Excel aparece como "Precio a consultar" y se puede pedir igual.

## Publicar
1. Crear un repo nuevo en GitHub (ej. `estrato-tienda`) y subir esta carpeta.
2. Settings → Pages → main, / (root).
3. El número de WhatsApp está en `WSP` dentro de `index.html` (hoy 922 128 784).
