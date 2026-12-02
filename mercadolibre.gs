/**
 * ESTRATO → MERCADO LIBRE PERÚ
 * Publica las lámparas del Excel en Mercado Libre y mantiene los precios al día.
 *
 * Cómo funciona
 *  - Lee los mismos productos que la web (filas EST- con precio). Si tu script tiene
 *    catalogo_(), usa exactamente esos datos; si no, lee Catalogo (A, B, R) y Cotizador (D, W).
 *  - Crea la hoja "Mercado Libre" con una fila por código EST-. Ahí ves el precio web,
 *    el precio en ML, el link de la publicación y cualquier error.
 *  - Código nuevo en el Excel  → publicación nueva.
 *  - Cambia el precio          → actualiza el precio en ML.
 *  - Cambia la descripción (R) → actualiza la descripción en ML.
 *  - El código sale del Excel  → pausa la publicación (no la borra).
 *  - Pon "NO" en la columna "Publicar" para dejar fuera un producto.
 *
 * Modos (ML.MODO, abajo)
 *  - "prueba":   no llama a Mercado Libre para publicar; solo llena la hoja con lo que haría.
 *  - "validar":  Mercado Libre revisa cada publicación (/items/validate) sin crearla.
 *  - "publicar": publica y actualiza de verdad.
 *
 * Instalación: ver LEEME-mercadolibre.md
 */

var ML = {
  MODO: "prueba",              // "prueba" | "validar" | "publicar"
  TIPO: "gold_special",        // gold_special = Clásica · gold_pro = Premium (cuotas sin interés, comisión mayor)
  CUBRIR_COMISION: true,       // true: sube el precio para que te quede lo mismo que en la web después de la comisión
  COMISION_PCT: 30,            // lo que te cobra ML por venta, en %. Precio ML = precio web / (1 - 30 %). Pon 0 para que el script le pregunte la comisión a ML
  REDONDEO: 0.9,               // los precios terminan en ,90 (pon 0 para redondear a soles enteros)
  STOCK: 5,                    // unidades disponibles por color (son a pedido)
  DIAS_FABRICACION: 2,         // "Disponible en N días" en la publicación
  COLOR_BASE: "Negro",         // color de base por defecto; el cliente puede pedir otro por mensaje
  INCLUIR_COMEDEROS: false,    // los comederos están en "Próximamente"
  PAUSAR_SI_SALE_DEL_EXCEL: true,
  FOTOS: "https://jorgfernvi.github.io/estrato-catalogo/fotos/ml/",
  REDIRECT_URI: "https://jorgfernvi.github.io/estrato-catalogo/ml.html",
  HOJA: "Mercado Libre"
};

/* Los 14 colores de la web. En ML cada color de pantalla es una variante. */
var ML_COLORES = ["Blanco Pure", "Beige", "Arena", "Gris", "Negro", "Marrón cacao", "Marrón",
  "Verde oscuro", "Oro", "Naranja", "Rosado", "Azul bebé", "Violeta", "Turquesa"];

/* Igual que en la web (index.html). La columna R del Excel reemplaza este texto. */
var ML_MODELOS = {
  oleaje: "Pantalla ondulada sobre trípode, ideal en tonos translúcidos.",
  remolino: "Volúmenes que se tuercen como seda.",
  llama: "Columna alta en espiral que brilla de arriba abajo.",
  vela: "Pantalla en espiral sobre cuatro patas de color.",
  brisa: "Esfera en espiral, en dos tamaños para combinar.",
  pagoda: "Farol de inspiración japonesa con celosía.",
  panal: "Capas apiladas con textura de cesta.",
  coral: "Anillos texturizados que filtran la luz en puntos."
};

var ML_COLS = ["Código", "Producto (Excel)", "Precio web S/", "Precio ML S/", "Categoría ML",
  "Atributos extra", "Publicar", "ID publicación", "Link", "Estado", "Última sync", "Mensaje"];
var C = { cod: 0, prod: 1, web: 2, ml: 3, cat: 4, attrs: 5, pub: 6, id: 7, link: 8, estado: 9, sync: 10, msg: 11 };

/* ============================ MENÚ E INSTALACIÓN ============================ */

/** Ejecuta esta función una vez: crea el menú y la sincronización cada hora. */
function ml_instalar() {
  var ss = SpreadsheetApp.getActive();
  ScriptApp.getProjectTriggers().forEach(function (t) {
    var f = t.getHandlerFunction();
    if (f === "ml_menu" || f === "ml_sincronizar") ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger("ml_menu").forSpreadsheet(ss).onOpen().create();
  ScriptApp.newTrigger("ml_sincronizar").timeBased().everyHours(1).create();
  ml_hoja_();
  ml_menu();
  ss.toast("Listo. Abre el menú Mercado Libre → 1. Datos de la app.", "Mercado Libre", 8);
}

function ml_menu() {
  SpreadsheetApp.getUi().createMenu("Mercado Libre")
    .addItem("1. Datos de la app (Client ID y Secret)", "ml_configurarApp")
    .addItem("2. Conectar mi cuenta", "ml_conectar")
    .addItem("3. Pegar código de autorización", "ml_pegarCodigo")
    .addSeparator()
    .addItem("Sincronizar ahora", "ml_sincronizar")
    .addItem("Ver modo y cuenta conectada", "ml_estado")
    .addToUi();
}

function ml_configurarApp() {
  var ui = SpreadsheetApp.getUi(), p = PropertiesService.getScriptProperties();
  var id = ui.prompt("Mercado Libre", "Client ID (App ID) de tu aplicación:", ui.ButtonSet.OK_CANCEL);
  if (id.getSelectedButton() !== ui.Button.OK) return;
  var sec = ui.prompt("Mercado Libre", "Client Secret (Clave secreta):", ui.ButtonSet.OK_CANCEL);
  if (sec.getSelectedButton() !== ui.Button.OK) return;
  p.setProperty("ML_CLIENT_ID", id.getResponseText().trim());
  p.setProperty("ML_CLIENT_SECRET", sec.getResponseText().trim());
  ui.alert("Guardado. Ahora: Mercado Libre → 2. Conectar mi cuenta.");
}

function ml_conectar() {
  var id = PropertiesService.getScriptProperties().getProperty("ML_CLIENT_ID");
  if (!id) return SpreadsheetApp.getUi().alert("Primero: Mercado Libre → 1. Datos de la app.");
  var url = "https://auth.mercadolibre.com.pe/authorization?response_type=code&client_id=" +
    encodeURIComponent(id) + "&redirect_uri=" + encodeURIComponent(ML.REDIRECT_URI);
  var html = HtmlService.createHtmlOutput(
    '<div style="font-family:sans-serif;font-size:14px;line-height:1.5">' +
    '<p>1. Abre este link e inicia sesión con la cuenta de Mercado Libre de Estrato:</p>' +
    '<p><a href="' + url + '" target="_blank" style="font-weight:bold">Autorizar a Estrato en Mercado Libre</a></p>' +
    '<p>2. Al aceptar, verás una página de Estrato con un código <b>TG-…</b>. Cópialo.</p>' +
    '<p>3. Vuelve aquí: Mercado Libre → 3. Pegar código de autorización.</p>' +
    '<p style="color:#888">El código vence en 10 minutos.</p></div>').setWidth(420).setHeight(240);
  SpreadsheetApp.getUi().showModalDialog(html, "Conectar Mercado Libre");
}

function ml_pegarCodigo() {
  var ui = SpreadsheetApp.getUi();
  var r = ui.prompt("Mercado Libre", "Pega el código TG-… (o el link completo):", ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  var t = r.getResponseText().trim(), m = t.match(/code=([^&\s]+)/);
  var code = m ? decodeURIComponent(m[1]) : t;
  var p = PropertiesService.getScriptProperties();
  var tok = ml_token_({
    grant_type: "authorization_code", code: code, redirect_uri: ML.REDIRECT_URI,
    client_id: p.getProperty("ML_CLIENT_ID"), client_secret: p.getProperty("ML_CLIENT_SECRET")
  });
  var yo = ml_api_("get", "/users/me");
  p.setProperty("ML_NICK", yo.nickname || "");
  ui.alert("Conectado a la cuenta " + (yo.nickname || tok.user_id) + ". Modo actual: " + ML.MODO +
    ".\nYa puedes usar Mercado Libre → Sincronizar ahora.");
}

function ml_estado() {
  var p = PropertiesService.getScriptProperties();
  SpreadsheetApp.getUi().alert("Modo: " + ML.MODO + "\nCuenta: " + (p.getProperty("ML_NICK") || "sin conectar") +
    "\nTipo de publicación: " + (ML.TIPO === "gold_pro" ? "Premium" : "Clásica") +
    "\nCubrir comisión: " + (ML.CUBRIR_COMISION ? "sí, " + (ML.COMISION_PCT > 0 ? ML.COMISION_PCT + " %" : "la que diga ML") : "no"));
}

/* ================================ SINCRONIZAR =============================== */

function ml_sincronizar() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return;
  try {
    var sh = ml_hoja_(), filas = ml_filas_(sh), prods = ml_productos_(), vistos = {};
    var conectado = !!PropertiesService.getScriptProperties().getProperty("ML_REFRESH");
    if (ML.MODO !== "prueba" && !conectado) throw new Error("Falta conectar la cuenta (menú Mercado Libre → 2 y 3).");

    prods.forEach(function (pr) {
      vistos[pr.sku] = true;
      var f = filas[pr.sku];
      if (!f) { f = ml_nuevaFila_(sh, pr); filas[pr.sku] = f; }
      var v = f.v;
      v[C.prod] = pr.name; v[C.web] = pr.price;
      if (String(v[C.pub]).trim().toUpperCase() === "NO") { v[C.estado] = "Excluido"; return ml_guardar_(sh, f); }
      try {
        if (v[C.id]) ml_actualizar_(pr, v); else ml_crear_(pr, v);
      } catch (e) {
        v[C.estado] = "Error"; v[C.msg] = String(e.message || e).slice(0, 500);
      }
      v[C.sync] = new Date();
      ml_guardar_(sh, f);
    });

    if (ML.PAUSAR_SI_SALE_DEL_EXCEL) Object.keys(filas).forEach(function (sku) {
      var f = filas[sku], v = f.v;
      if (vistos[sku] || !v[C.id] || v[C.estado] === "Pausada") return;
      try {
        if (ML.MODO === "publicar") ml_api_("put", "/items/" + v[C.id], { status: "paused" });
        v[C.estado] = ML.MODO === "publicar" ? "Pausada" : "Se pausaría";
        v[C.msg] = "Ya no está en el Excel.";
      } catch (e) { v[C.msg] = String(e.message || e).slice(0, 500); }
      v[C.sync] = new Date();
      ml_guardar_(sh, f);
    });
  } finally { lock.releaseLock(); }
}

function ml_crear_(pr, v) {
  var cat = String(v[C.cat] || "").trim() || ml_categoria_(pr);
  v[C.cat] = cat;
  var precio = ml_precio_(pr.price, cat);
  var item = ml_armarItem_(pr, cat, precio, ml_attrsExtra_(v[C.attrs]));
  v[C.ml] = precio;

  if (ML.MODO === "prueba") {
    v[C.estado] = "Prueba";
    v[C.msg] = "Se publicaría: \"" + item.title + "\" a S/ " + precio + " con " +
      (item.variations ? item.variations.length + " colores" : "sin variantes") + ".";
    return;
  }
  if (ML.MODO === "validar") {
    ml_api_("post", "/items/validate", item);
    v[C.estado] = "Validada";
    v[C.msg] = "Mercado Libre la acepta: \"" + item.title + "\" a S/ " + precio + ".";
    return;
  }
  var res = ml_api_("post", "/items", item);
  v[C.id] = res.id; v[C.link] = res.permalink || ""; v[C.estado] = "Publicada"; v[C.msg] = "";
  try {
    ml_api_("post", "/items/" + res.id + "/description", { plain_text: ml_descripcion_(pr) });
    ml_guardarHash_(pr);
  } catch (e) { v[C.msg] = "Publicada sin descripción: " + e.message; }
}

function ml_actualizar_(pr, v) {
  var precio = ml_precio_(pr.price, v[C.cat]), cambios = [];
  if (Number(v[C.ml]) !== precio) {
    if (ML.MODO === "publicar") {
      var it = ml_api_("get", "/items/" + v[C.id]);
      var body = (it.variations && it.variations.length)
        ? { variations: it.variations.map(function (x) { return { id: x.id, price: precio }; }) }
        : { price: precio };
      ml_api_("put", "/items/" + v[C.id], body);
    }
    cambios.push("precio S/ " + v[C.ml] + " → S/ " + precio);
    v[C.ml] = precio;
  }
  if (ml_hash_(pr) !== PropertiesService.getScriptProperties().getProperty("ML_H_" + pr.sku)) {
    if (ML.MODO === "publicar") {
      ml_api_("put", "/items/" + v[C.id] + "/description", { plain_text: ml_descripcion_(pr) });
      ml_guardarHash_(pr);
    }
    cambios.push("descripción");
  }
  if (v[C.estado] === "Pausada" && ML.MODO === "publicar") {
    ml_api_("put", "/items/" + v[C.id], { status: "active" });
    cambios.push("reactivada");
  }
  if (cambios.length) {
    v[C.estado] = ML.MODO === "publicar" ? "Publicada" : v[C.estado];
    v[C.msg] = (ML.MODO === "publicar" ? "Actualizado: " : "Se actualizaría: ") + cambios.join(", ") + ".";
  }
}

/* ============================ ARMAR LA PUBLICACIÓN ========================== */

function ml_armarItem_(pr, cat, precio, extra) {
  var attrsCat = ml_attrsCategoria_(cat);
  var porId = {}; attrsCat.forEach(function (a) { porId[a.id] = a; });
  var attrs = [{ id: "BRAND", value_name: "Estrato" }, { id: "MODEL", value_name: pr.modelo }];
  if (porId.MATERIAL) attrs.push({ id: "MATERIAL", value_name: "PLA" });
  if (porId.BASE_COLOR) attrs.push({ id: "BASE_COLOR", value_name: ML.COLOR_BASE });
  if (porId.INCLUDES_BULB) attrs.push({ id: "INCLUDES_BULB", value_name: "Sí" });
  if (porId.LIGHT_COLOR) attrs.push({ id: "LIGHT_COLOR", value_name: "Cálida" });
  Object.keys(extra).forEach(function (id) {
    attrs = attrs.filter(function (a) { return a.id !== id; });
    attrs.push({ id: id, value_name: extra[id] });
  });

  var fotos = ml_fotos_(pr);
  var item = {
    title: ml_titulo_(pr),
    category_id: cat,
    price: precio,
    currency_id: "PEN",
    available_quantity: ML.STOCK,
    buying_mode: "buy_it_now",
    condition: "new",
    listing_type_id: ML.TIPO,
    pictures: fotos.map(function (u) { return { source: u }; }),
    attributes: attrs,
    sale_terms: [{ id: "MANUFACTURING_TIME", value_name: ML.DIAS_FABRICACION + " días" },
                 { id: "WARRANTY_TYPE", value_name: "Garantía del vendedor" },
                 { id: "WARRANTY_TIME", value_name: "30 días" }]
  };

  /* Variantes por color de pantalla, si la categoría lo permite */
  var colorVar = ["COLOR", "MAIN_COLOR"].filter(function (id) {
    var a = porId[id]; return a && a.tags && (a.tags.allow_variations || a.tags.variation_attribute);
  })[0];
  if (colorVar) {
    item.variations = ML_COLORES.map(function (c) {
      return { attribute_combinations: [{ id: colorVar, value_name: c }], price: precio,
        available_quantity: ML.STOCK, picture_ids: fotos };
    });
    delete item.available_quantity;
  } else if (porId.COLOR) {
    attrs.push({ id: "COLOR", value_name: "A elección (14 colores)" });
  }

  /* Avisar qué atributos obligatorios faltan, para llenarlos en "Atributos extra" */
  var tengo = {}; attrs.forEach(function (a) { tengo[a.id] = true; }); if (colorVar) tengo[colorVar] = true;
  var faltan = attrsCat.filter(function (a) {
    return a.tags && (a.tags.required || a.tags.catalog_required) && !tengo[a.id] && !a.tags.read_only;
  }).map(function (a) { return a.id + " (" + a.name + ")"; });
  if (faltan.length) throw new Error("Faltan atributos obligatorios de ML. Escríbelos en \"Atributos extra\" como ID=valor; ID=valor: " + faltan.join(", "));
  return item;
}

function ml_titulo_(pr) {
  var base = "Lámpara De Mesa " + pr.modelo, cola = [" Impresa En 3D", " Luz Led Cálida"];
  var t = base + (pr.medida ? " " + pr.medida : "");
  cola.forEach(function (c) { if ((t + c).length <= 60) t += c; });
  return t.slice(0, 60);
}

function ml_descripcion_(pr) {
  var desc = pr.note || ML_MODELOS[ml_norm_(pr.modelo)] || "Pantalla impresa en capas, con foco LED cálido.";
  return [
    "LÁMPARA " + pr.modelo.toUpperCase() + " · ESTRATO",
    "",
    desc,
    "",
    "Cada pantalla se imprime en 3D en una sola línea continua. Apagada es una escultura; encendida, la textura dibuja la luz sobre tu pared.",
    "",
    "INCLUYE",
    "- Pantalla y base impresas en 3D (PLA)",
    "- Foco LED de luz cálida",
    "- Cable con interruptor, listo para enchufar",
    pr.medida ? "\nMEDIDA\n" + pr.medida : "",
    "",
    "COLORES",
    "Elige el color de la pantalla en las opciones de la publicación (14 colores).",
    "La base va en " + ML.COLOR_BASE + ". Si la quieres en otro de los 14 colores, indícalo por mensaje después de tu compra.",
    "Colores: " + ML_COLORES.join(", ") + ".",
    "",
    "HECHA A PEDIDO",
    "Se imprime en Lima cuando haces tu pedido. Lista en " + ML.DIAS_FABRICACION + " días.",
    "",
    "Las piezas impresas en 3D muestran las líneas de capa: es parte del diseño."
  ].filter(function (x) { return x !== null; }).join("\n");
}

/* Fotos en fotos/ml/ (JPG cuadrado): primero la del código (EST-xxx.jpg), luego la del modelo. */
function ml_fotos_(pr) {
  var urls = [ML.FOTOS + pr.sku.toUpperCase() + ".jpg"], m = ml_norm_(pr.modelo);
  if (ML_MODELOS.hasOwnProperty(m)) urls.push(ML.FOTOS + m + ".jpg");
  var ok = urls.filter(function (u) {
    try { return UrlFetchApp.fetch(u, { muteHttpExceptions: true }).getResponseCode() === 200; } catch (e) { return false; }
  });
  return ok.length ? ok : [ML.FOTOS + "estrato.jpg"];
}

/* ================================== PRECIO ================================== */

/** Precio ML: el de la web, más lo que cobra ML si CUBRIR_COMISION. Pregunta la comisión real a ML. */
function ml_precio_(web, cat) {
  web = Number(web);
  if (!ML.CUBRIR_COMISION) return ml_redondear_(web);
  if (ML.COMISION_PCT > 0) return ml_redondear_(web / (1 - ML.COMISION_PCT / 100));
  var p = web / 0.86;   // estimado inicial (~14 %)
  for (var i = 0; i < 4; i++) {
    var fee = ml_comision_(p, cat);
    if (fee == null) break;
    var neto = p - fee;
    if (neto >= web - 0.01) break;
    p += (web - neto) * 1.05;
  }
  return ml_redondear_(p);
}

function ml_comision_(precio, cat) {
  var q = "/sites/MPE/listing_prices?price=" + precio.toFixed(2) + "&listing_type_id=" + ML.TIPO +
    (cat ? "&category_id=" + cat : "");
  var r;
  try { r = ml_api_("get", q, null, true); } catch (e) { return null; }
  var o = Array.isArray(r) ? r[0] : r;
  return o && typeof o.sale_fee_amount === "number" ? o.sale_fee_amount : null;
}

function ml_redondear_(p) {
  if (!ML.REDONDEO) return Math.ceil(p);
  var n = Math.floor(p) + ML.REDONDEO;
  return Math.round((n < p ? n + 1 : n) * 100) / 100;
}

/* ================================ CATEGORÍA ================================= */

function ml_categoria_(pr) {
  var r = ml_api_("get", "/sites/MPE/domain_discovery/search?limit=1&q=" +
    encodeURIComponent("lampara de mesa " + pr.modelo), null, true);
  if (!r || !r.length || !r[0].category_id) throw new Error("ML no sugirió una categoría. Escribe una en \"Categoría ML\" (ej. MPE…).");
  return r[0].category_id;
}

function ml_attrsCategoria_(cat) {
  var cache = CacheService.getScriptCache(), k = "ml_attrs_" + cat, c = cache.get(k);
  if (c) return JSON.parse(c);
  var r = ml_api_("get", "/categories/" + cat + "/attributes", null, true) || [];
  var corto = r.map(function (a) { return { id: a.id, name: a.name, tags: a.tags || {} }; });
  try { cache.put(k, JSON.stringify(corto), 21600); } catch (e) {}
  return corto;
}

function ml_attrsExtra_(txt) {
  var o = {};
  String(txt || "").split(";").forEach(function (par) {
    var i = par.indexOf("="); if (i < 1) return;
    o[par.slice(0, i).trim().toUpperCase()] = par.slice(i + 1).trim();
  });
  return o;
}

/* ============================ PRODUCTOS DEL EXCEL =========================== */

function ml_productos_() {
  var items;
  if (typeof catalogo_ === "function") {
    try { items = catalogo_().items; } catch (e) { items = null; }
  }
  if (!items) items = ml_leerExcel_();
  var out = [], vistos = {};
  items.forEach(function (it) {
    var sku = String(it.sku || "").trim().toUpperCase();
    if (!/^EST-/.test(sku) || vistos[sku]) return;
    var price = Number(it.price);
    if (!(price > 0)) return;
    var P = ml_parseName_(it.name);
    if (P.kind !== "lamparas" && !(ML.INCLUIR_COMEDEROS && P.kind === "comederos")) return;
    if (!P.w.length) return;
    vistos[sku] = true;
    var modelo = P.w.join(" "); modelo = modelo.charAt(0).toUpperCase() + modelo.slice(1);
    out.push({ sku: sku, name: String(it.name).trim(), price: price, note: String(it.note || "").trim(),
      modelo: modelo.slice(0, 30), medida: P.med, kind: P.kind });
  });
  return out;
}

/* Si no hay catalogo_(): Catalogo A=código, B=nombre, R=notas; Cotizador D=código, W=precio */
function ml_leerExcel_() {
  var ss = SpreadsheetApp.getActive(), precios = {};
  ss.getSheetByName("Cotizador").getDataRange().getValues().slice(1).forEach(function (r) {
    var s = String(r[3] || "").trim().toUpperCase(), p = ml_num_(r[22]);
    if (s && p > 0) precios[s] = p;
  });
  return ss.getSheetByName("Catalogo").getDataRange().getValues().slice(1).map(function (r) {
    var s = String(r[0] || "").trim().toUpperCase();
    return { sku: s, name: r[1], note: r[17], price: precios[s] };
  });
}

/* Igual que parseName() de la web: "Lampara Panal (18cm)" → lamparas, ["Panal"], "18cm" */
function ml_parseName_(name) {
  var t = String(name || "").replace(/\(/g, " (").replace(/\s+/g, " ").trim(), med = "";
  var p = t.indexOf("(");
  if (p >= 0) { med = t.slice(p).replace(/[()]/g, "").trim(); t = t.slice(0, p).trim(); }
  var w = t.split(" ").filter(Boolean), f = ml_norm_(w[0] || "");
  var kind = f === "comedero" ? "comederos" : f === "lampara" ? "lamparas" : "";
  if (kind) w.shift();
  var i = -1; for (var j = 0; j < w.length; j++) if (/^\d/.test(w[j])) { i = j; break; }
  if (i >= 0) { med = (w.slice(i).join(" ") + " " + med).trim(); w = w.slice(0, i); }
  return { kind: kind, w: w, med: med.slice(0, 40) };
}

/* ================================ API Y TOKEN =============================== */

function ml_api_(metodo, ruta, cuerpo, publico) {
  var opt = { method: metodo, muteHttpExceptions: true, headers: {} };
  var tok = ml_accessToken_(publico);
  if (tok) opt.headers.Authorization = "Bearer " + tok;
  if (cuerpo) { opt.contentType = "application/json"; opt.payload = JSON.stringify(cuerpo); }
  var r = UrlFetchApp.fetch("https://api.mercadolibre.com" + ruta, opt);
  var code = r.getResponseCode(), txt = r.getContentText();
  if (code === 401 && tok && !opt._retry) {
    PropertiesService.getScriptProperties().deleteProperty("ML_ACCESS_EXP");
    opt._retry = true;
    opt.headers.Authorization = "Bearer " + ml_accessToken_(publico);
    r = UrlFetchApp.fetch("https://api.mercadolibre.com" + ruta, opt);
    code = r.getResponseCode(); txt = r.getContentText();
  }
  if (code >= 300) throw new Error("ML " + code + ": " + ml_error_(txt));
  return txt ? JSON.parse(txt) : {};
}

function ml_error_(txt) {
  try {
    var j = JSON.parse(txt), causas = (j.cause || []).map(function (c) { return c.message || c.code; });
    return (j.message || j.error || "") + (causas.length ? " · " + causas.join(" · ") : "");
  } catch (e) { return String(txt).slice(0, 300); }
}

function ml_accessToken_(opcional) {
  var p = PropertiesService.getScriptProperties();
  if (!p.getProperty("ML_REFRESH")) {
    if (opcional) return null;
    throw new Error("Falta conectar la cuenta (menú Mercado Libre → 2 y 3).");
  }
  if (Number(p.getProperty("ML_ACCESS_EXP") || 0) > Date.now() + 60000) return p.getProperty("ML_ACCESS");
  return ml_token_({
    grant_type: "refresh_token", refresh_token: p.getProperty("ML_REFRESH"),
    client_id: p.getProperty("ML_CLIENT_ID"), client_secret: p.getProperty("ML_CLIENT_SECRET")
  }).access_token;
}

/* El refresh token de ML sirve una sola vez: siempre se guarda el nuevo. */
function ml_token_(form) {
  var r = UrlFetchApp.fetch("https://api.mercadolibre.com/oauth/token", {
    method: "post", payload: form, muteHttpExceptions: true, headers: { accept: "application/json" }
  });
  var j = JSON.parse(r.getContentText() || "{}");
  if (r.getResponseCode() >= 300 || !j.access_token) throw new Error("No se pudo conectar con ML: " + ml_error_(r.getContentText()));
  var p = PropertiesService.getScriptProperties();
  p.setProperties({
    ML_ACCESS: j.access_token, ML_REFRESH: j.refresh_token,
    ML_ACCESS_EXP: String(Date.now() + (j.expires_in || 21600) * 1000), ML_USER: String(j.user_id || "")
  });
  return j;
}

/* ================================== HOJA ==================================== */

function ml_hoja_() {
  var ss = SpreadsheetApp.getActive(), sh = ss.getSheetByName(ML.HOJA);
  if (!sh) {
    sh = ss.insertSheet(ML.HOJA);
    sh.getRange(1, 1, 1, ML_COLS.length).setValues([ML_COLS]).setFontWeight("bold");
    sh.setFrozenRows(1);
    sh.getRange("C:D").setNumberFormat("0.00");
    sh.getRange("K:K").setNumberFormat("dd/mm/yyyy hh:mm");
    sh.setColumnWidth(2, 220); sh.setColumnWidth(12, 420);
  }
  return sh;
}

function ml_filas_(sh) {
  var o = {}, vals = sh.getDataRange().getValues();
  for (var i = 1; i < vals.length; i++) {
    var s = String(vals[i][C.cod] || "").trim().toUpperCase();
    if (s) { while (vals[i].length < ML_COLS.length) vals[i].push(""); o[s] = { row: i + 1, v: vals[i] }; }
  }
  return o;
}

function ml_nuevaFila_(sh, pr) {
  var v = ML_COLS.map(function () { return ""; });
  v[C.cod] = pr.sku; v[C.pub] = "SI";
  sh.appendRow(v);
  return { row: sh.getLastRow(), v: v };
}

function ml_guardar_(sh, f) { sh.getRange(f.row, 1, 1, ML_COLS.length).setValues([f.v.slice(0, ML_COLS.length)]); }

/* ================================= UTILIDADES =============================== */

function ml_norm_(s) { return String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim(); }
function ml_num_(x) { return typeof x === "number" ? x : Number(String(x || "").replace(/\s/g, "").replace(",", ".")) || 0; }
function ml_hash_(pr) {
  return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, ml_titulo_(pr) + "|" + ml_descripcion_(pr)));
}
function ml_guardarHash_(pr) { PropertiesService.getScriptProperties().setProperty("ML_H_" + pr.sku, ml_hash_(pr)); }
