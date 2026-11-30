# Estrato en Mercado Libre Perú

`mercadolibre.gs` publica las lámparas del Excel "Impresiones" en Mercado Libre y las mantiene al día, cada hora:

| En el Excel | En Mercado Libre |
|---|---|
| Fila nueva `EST-` de lámpara, con precio | Publicación nueva (14 colores de pantalla como opciones) |
| Cambias el precio (Cotizador, columna W) | Cambia el precio |
| Cambias la descripción (Catalogo, columna R) | Cambia la descripción |
| Borras el código | Pausa la publicación (no la borra) |

Todo queda anotado en una hoja nueva, **Mercado Libre**: precio web, precio ML, link, estado y mensaje de error si lo hay. Pon **NO** en la columna *Publicar* para dejar fuera un producto.

## Lo que tienes que hacer tú (una sola vez, ~15 min)

### 1. Crear la aplicación en Mercado Libre
1. Entra a https://developers.mercadolibre.com.pe/devcenter con la **cuenta de Mercado Libre de Estrato**.
2. **Crear una aplicación**. Nombre: `Estrato Sync`. Descripción corta cualquiera.
3. **URI de redirect**: `https://jorgfernvi.github.io/estrato-catalogo/ml.html`
4. **Scopes / permisos**: marca *read*, *write* y *offline_access*.
5. **Tópicos**: no hace falta ninguno (puedes dejar *Items*).
6. Guarda. Copia el **App ID (Client ID)** y la **Clave secreta (Client Secret)**.

### 2. Pegar el script en el Excel
1. En "Impresiones": **Extensiones → Apps Script** (el mismo proyecto de la web).
2. Botón **+** → *Secuencia de comandos* → nómbralo `mercadolibre`. Pega todo `mercadolibre.gs`. Guarda.
3. Arriba, elige la función **`ml_instalar`** y dale **Ejecutar**. Acepta los permisos (Google avisa "app no verificada": *Configuración avanzada → Ir a…*).
   Esto crea el menú **Mercado Libre**, la hoja **Mercado Libre** y la sincronización cada hora.
   No hace falta volver a implementar la web: este archivo no toca el link `/exec`.

### 3. Conectar la cuenta
En el Excel (recarga la página si no ves el menú):
1. **Mercado Libre → 1. Datos de la app**: pega Client ID y Client Secret.
2. **Mercado Libre → 2. Conectar mi cuenta**: abre el link, acepta. Te lleva a una página de Estrato con un código `TG-…`. Cópialo.
3. **Mercado Libre → 3. Pegar código**: pégalo. Listo.

### 4. Probar sin publicar
El script empieza en **modo `"prueba"`**: no publica nada.
1. **Mercado Libre → Sincronizar ahora**. Mira la hoja *Mercado Libre*: dice qué publicaría, con qué título y precio.
2. Cambia arriba en el script `MODO: "validar"` y sincroniza otra vez: Mercado Libre revisa cada publicación sin crearla. Si falta un dato obligatorio de la categoría, el mensaje dice cuál; escríbelo en *Atributos extra* como `ID=valor; ID=valor`.
3. Cuando todo diga *Validada*, cambia a `MODO: "publicar"`. Desde ahí es automático.

## Decisiones ya tomadas (cámbialas arriba en `ML = {…}`)
- **Precio**: `CUBRIR_COMISION: true` con `COMISION_PCT: 20` pone en ML el precio web ÷ 0,8, para que después del 20 % de comisión te quede lo mismo que en la web (ej. S/ 141 → S/ 176,90). Precios terminan en ,90. Si la comisión cambia, cambia ese número.
- **Tipo**: Clásica (`gold_special`). Premium (`gold_pro`) da cuotas sin interés pero cobra más.
- **Colores**: el color de pantalla es una opción de la publicación (14). La base va en Negro (`COLOR_BASE`); si el cliente quiere otra, lo dice por mensaje después de comprar. Las 14×14 combinaciones serían 196 opciones, demasiadas para ML.
- **Stock**: 5 por color, con "Disponible en 2 días" (son a pedido).
- **Comederos**: fuera mientras estén en Próximamente (`INCLUIR_COMEDEROS`).
- **Promo de lanzamiento (15 %)**: no se aplica en ML.
- **Envío**: el que tengas configurado en tu cuenta de ML.
- La descripción no lleva WhatsApp ni links: ML no lo permite.

## Fotos
ML usa las fotos JPG cuadradas de `fotos/ml/` (la del código `EST-xxx.jpg` y la del modelo). Si subes una foto nueva `fotos/EST-xxx.webp`, también hace falta su `fotos/ml/EST-xxx.jpg` (1200×1200). Sin ella, usa la del modelo o el logo.
