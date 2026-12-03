/**
 * CORREO DE PEDIDO ESTRATO
 * Cuando alguien envía un pedido desde la web con su correo, le llega un resumen
 * con el código EST-..., los productos, los colores, el nombre, el total y cómo pagar.
 *
 * Solo actúa con pedidos cuyo código empieza con "EST-" y que traen correo.
 * Los pedidos de Figurama (y los de Estrato sin correo) siguen exactamente igual.
 *
 * Instalación (5 minutos):
 *  Paso 1: en el Apps Script, + → Script → nómbralo "correo-pedido" y pega todo este archivo.
 *  Paso 2: en la función doPost(e) (el archivo donde está), agrega esta línea
 *          como PRIMERA línea dentro de la función:
 *              try { correoPedido_(e); } catch (err) {}
 *          Queda así:
 *              function doPost(e) {
 *                try { correoPedido_(e); } catch (err) {}
 *                ... (todo lo que ya tenías, sin cambios)
 *  Paso 3: arriba, elige la función correo_probar y dale Ejecutar. Google te pide permiso
 *          para "enviar correo como tú": acéptalo. Te llega un correo de muestra.
 *  Paso 4: Implementar → Gestionar implementaciones → lápiz (editar) → Versión: Nueva versión → Implementar.
 *          (Así se mantiene el mismo link /exec; no crees una implementación nueva.)
 */

var CORREO = {
  REMITENTE: "Estrato",                 // nombre que ve el cliente como remitente
  RESPONDER_A: "",                      // correo al que llegan las respuestas del cliente ("" = el tuyo)
  COPIA_A: "",                          // tu correo, si quieres recibir copia de cada uno ("" = sin copia)
  WSP: "51922128784",                   // igual que en index.html
  WEB: "https://jorgfernvi.github.io/estrato-catalogo/",
  PLAZO: "Cada pieza se imprime a pedido. Te confirmamos la fecha de entrega por WhatsApp.",
  PAGO: "Yape, Plin o transferencia",
  MAX_DIA: 60                           // tope de correos por día, por seguridad
};

/** Se llama desde doPost(e). No lanza errores hacia doPost. */
function correoPedido_(e) {
  if (!e || !e.postData || !e.postData.contents) return;
  var d;
  try { d = JSON.parse(e.postData.contents); } catch (err) { return; }
  if (!d || !/^EST-\d{6}-[A-Z0-9]{4}$/.test(String(d.code || ""))) return;
  var to = String(d.email || "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(to) || to.length > 80) return;

  // Un solo correo por código, y un tope diario (evita abusos del link público).
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return;
  try {
    var cache = CacheService.getScriptCache();
    if (cache.get("correo:" + d.code)) return;
    var props = PropertiesService.getScriptProperties();
    var hoy = Utilities.formatDate(new Date(), "America/Lima", "yyyy-MM-dd");
    var n = props.getProperty("correo:" + hoy) === null ? 0 : parseInt(props.getProperty("correo:" + hoy), 10);
    if (n >= CORREO.MAX_DIA || MailApp.getRemainingDailyQuota() < 5) return;
    cache.put("correo:" + d.code, "1", 21600);
    props.setProperty("correo:" + hoy, String(n + 1));
  } finally {
    lock.releaseLock();
  }

  var opts = {
    to: to,
    subject: "Recibimos tu pedido " + d.code + " · Estrato",
    htmlBody: correoHtml_(d),
    body: correoTexto_(d),
    name: CORREO.REMITENTE
  };
  if (CORREO.RESPONDER_A) opts.replyTo = CORREO.RESPONDER_A;
  if (CORREO.COPIA_A) opts.bcc = CORREO.COPIA_A;
  MailApp.sendEmail(opts);
}

/** Ejecuta esta función para dar permisos y recibir un correo de muestra. */
function correo_probar() {
  var yo = Session.getEffectiveUser().getEmail();
  var d = {
    code: "EST-" + Utilities.formatDate(new Date(), "America/Lima", "yyMMdd") + "-PRUE",
    name: "Cliente de prueba", phone: "987 654 321", email: yo,
    del: "Delivery", addr: "Av. Ejemplo 123, dpto. 4", dist: "Surco, Lima", ref: "Frente al parque", date: "",
    items: [
      { name: "Lámpara Panal", q: 1, col: "Pantalla: Arena · Base: Marrón cacao", txt: "", sub: 129 },
      { name: "Comedero Cumbre talla M", q: 1, col: "Color: Beige + Naranja", txt: "KURI", sub: null }
    ],
    dsc: 19.35, total: 109.65, note: "[Estrato] Es para regalo"
  };
  MailApp.sendEmail({ to: yo, subject: "[Muestra] Recibimos tu pedido " + d.code + " · Estrato",
    htmlBody: correoHtml_(d), body: correoTexto_(d), name: CORREO.REMITENTE });
  Logger.log("Correo de muestra enviado a " + yo + ". Te quedan " + MailApp.getRemainingDailyQuota() + " correos hoy.");
}

/* ============================ PLANTILLA ============================ */

function correoEsc_(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
  });
}
function correoSoles_(n) { return "S/ " + Number(n).toFixed(2).replace(/\.00$/, ""); }
function correoNota_(d) { return String(d.note || "").replace(/\[[^\]]*\]/g, "").trim(); }
function correoPend_(d) { return (d.items || []).filter(function (x) { return x.sub == null; }).length; }
function correoWsp_(d) {
  return "https://wa.me/" + CORREO.WSP + "?text=" + encodeURIComponent("Hola, consulto por mi pedido " + d.code);
}
function correoExtra_(d) {
  var pend = correoPend_(d), del = d.del === "Delivery";
  return (pend ? "+ " + pend + (pend === 1 ? " pieza" : " piezas") + " por cotizar " : "") + (del ? "+ envío" : "");
}
function correoTotal_(d) { return (correoSoles_(Number(d.total) || 0) + " " + correoExtra_(d)).trim(); }
function correoFecha_(s) { var m = String(s || "").match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? m[3] + "/" + m[2] + "/" + m[1] : String(s || ""); }

function correoHtml_(d) {
  var e = correoEsc_, cacao = "#3a2b21", crema = "#f1ece4", naranja = "#e0703a", mute = "#7b6c60", line = "#ddd3c4";
  var font = "font-family:Outfit,'Helvetica Neue',Arial,sans-serif;";
  var del = d.del === "Delivery";
  var filas = (d.items || []).map(function (x) {
    var det = [x.col, x.txt ? 'Nombre: "' + x.txt + '"' : ""].filter(Boolean).join(" · ");
    return '<tr><td style="padding:12px 0;border-bottom:1px solid ' + line + ';' + font + 'font-size:15px;color:' + cacao + '">' +
      '<b>' + e(x.q) + ' × ' + e(x.name) + '</b>' + (det ? '<br><span style="font-size:13px;color:' + mute + '">' + e(det) + '</span>' : '') +
      '</td><td align="right" valign="top" style="padding:12px 0 12px 12px;border-bottom:1px solid ' + line + ';' + font + 'font-size:15px;color:' + cacao + ';white-space:nowrap">' +
      (x.sub != null ? e(correoSoles_(x.sub)) : '<span style="color:' + mute + '">por cotizar</span>') + '</td></tr>';
  }).join("");
  if (Number(d.dsc) > 0) filas += '<tr><td style="padding:12px 0;border-bottom:1px solid ' + line + ';' + font + 'font-size:15px;color:' + naranja + '">Descuento de lanzamiento</td>' +
    '<td align="right" style="padding:12px 0;border-bottom:1px solid ' + line + ';' + font + 'font-size:15px;color:' + naranja + ';white-space:nowrap">−' + e(correoSoles_(d.dsc)) + '</td></tr>';

  var entrega = del
    ? "Envío a domicilio<br>" + e(d.addr) + (d.dist ? ", " + e(d.dist) : "") + (d.ref ? "<br>Ref.: " + e(d.ref) : "")
    : "Recojo en taller (te enviamos la dirección por WhatsApp)";
  var nota = correoNota_(d);
  var dato = function (k, val) {
    return '<tr><td valign="top" style="padding:4px 12px 4px 0;' + font + 'font-size:13px;color:' + mute + ';white-space:nowrap">' + k + '</td>' +
      '<td style="padding:4px 0;' + font + 'font-size:14px;color:' + cacao + '">' + val + '</td></tr>';
  };
  var paso = function (n, t) {
    return '<tr><td valign="top" style="padding:6px 12px 6px 0"><div style="width:26px;height:26px;line-height:26px;border-radius:13px;background:' + naranja + ';color:#fff;text-align:center;' + font + 'font-size:13px;font-weight:700">' + n + '</div></td>' +
      '<td style="padding:8px 0;' + font + 'font-size:14px;color:' + cacao + '">' + t + '</td></tr>';
  };

  return '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>' +
    '<body style="margin:0;padding:0;background:' + crema + '">' +
    '<div style="display:none;max-height:0;overflow:hidden">Tu pedido ' + e(d.code) + ' llegó. Te escribimos por WhatsApp para confirmar precio, envío y fecha.</div>' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:' + crema + '"><tr><td align="center" style="padding:24px 12px">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#faf7f2;border-radius:16px;overflow:hidden">' +
    // Cabecera con el logo (las tres capas) en HTML, sin imágenes
    '<tr><td style="background:' + cacao + ';padding:24px 28px">' +
      '<table role="presentation" cellpadding="0" cellspacing="0"><tr><td valign="middle" style="padding-right:12px">' +
        '<div style="width:30px;height:7px;border-radius:9px;background:' + crema + '"></div>' +
        '<div style="width:24px;height:7px;border-radius:9px;background:' + naranja + ';margin-top:4px"></div>' +
        '<div style="width:30px;height:7px;border-radius:9px;background:' + crema + ';margin-top:4px"></div>' +
      '</td><td valign="middle" style="' + font + 'color:' + crema + '"><div style="font-size:26px;font-weight:700;letter-spacing:-.5px;line-height:1">estrato</div>' +
        '<div style="font-size:10px;letter-spacing:3px;color:#cbbba6;margin-top:4px">OBJETOS EN CAPAS</div></td></tr></table>' +
    '</td></tr>' +
    '<tr><td style="padding:28px 28px 8px">' +
      '<div style="' + font + 'font-size:24px;font-weight:700;color:' + cacao + ';line-height:1.2">¡Gracias, ' + e(String(d.name || "").split(" ")[0]) + '! Recibimos tu pedido.</div>' +
      '<div style="' + font + 'font-size:15px;color:' + mute + ';margin-top:10px;line-height:1.5">Te escribimos por WhatsApp para confirmar el precio final, el envío y la fecha. Guarda este código para cualquier consulta:</div>' +
      '<div style="display:inline-block;margin-top:14px;padding:8px 14px;border:1px dashed ' + naranja + ';border-radius:10px;' + font + 'font-size:18px;font-weight:700;letter-spacing:1px;color:' + naranja + '">' + e(d.code) + '</div>' +
    '</td></tr>' +
    '<tr><td style="padding:16px 28px 0"><div style="' + font + 'font-size:12px;letter-spacing:2px;color:' + mute + '">TU PEDIDO</div>' +
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0">' + filas +
      '<tr><td valign="top" style="padding:14px 0;' + font + 'font-size:16px;font-weight:700;color:' + cacao + '">Total referencial</td>' +
      '<td align="right" style="padding:14px 0;' + font + 'color:' + cacao + '"><div style="font-size:18px;font-weight:700;white-space:nowrap">' + e(correoSoles_(Number(d.total) || 0)) + '</div>' +
      (correoExtra_(d) ? '<div style="font-size:12px;color:' + mute + '">' + e(correoExtra_(d)) + '</div>' : '') + '</td></tr></table>' +
      (del ? '<div style="' + font + 'font-size:12px;color:' + mute + '">El costo de envío depende del distrito y te lo confirmamos por WhatsApp.</div>' : '') +
    '</td></tr>' +
    '<tr><td style="padding:20px 28px 0"><div style="' + font + 'font-size:12px;letter-spacing:2px;color:' + mute + ';margin-bottom:6px">ENTREGA</div>' +
      '<table role="presentation" cellpadding="0" cellspacing="0">' +
      dato("Nombre", e(d.name)) + dato("Celular", e(d.phone)) + dato("Entrega", entrega) +
      (d.date ? dato("Para el", e(correoFecha_(d.date))) : "") + (nota ? dato("Comentarios", e(nota)) : "") +
      '</table></td></tr>' +
    '<tr><td style="padding:20px 28px 0"><div style="' + font + 'font-size:12px;letter-spacing:2px;color:' + mute + ';margin-bottom:4px">LO QUE SIGUE</div>' +
      '<table role="presentation" cellpadding="0" cellspacing="0">' +
      paso(1, "Te escribimos por WhatsApp para confirmar precio, envío y fecha.") +
      paso(2, "Pagas con " + e(CORREO.PAGO) + ".") +
      paso(3, e(CORREO.PLAZO)) +
      '</table></td></tr>' +
    '<tr><td align="center" style="padding:24px 28px 28px">' +
      '<a href="' + correoWsp_(d) + '" style="display:inline-block;background:#1fa855;color:#fff;text-decoration:none;' + font + 'font-size:15px;font-weight:700;padding:13px 22px;border-radius:999px">Escribirnos por WhatsApp</a>' +
      '<div style="' + font + 'font-size:12px;color:' + mute + ';margin-top:12px">¿Aún no nos enviaste el mensaje? Usa este botón y menciona tu código.</div>' +
    '</td></tr>' +
    '<tr><td style="background:' + cacao + ';padding:16px 28px;' + font + 'font-size:12px;color:#cbbba6">' +
      'Estrato · Objetos en capas · Lima, Perú · <a href="' + CORREO.WEB + '" style="color:' + crema + '">Ver la tienda</a></td></tr>' +
    '</table></td></tr></table></body></html>';
}

function correoTexto_(d) {
  var del = d.del === "Delivery", nota = correoNota_(d);
  var L = (d.items || []).map(function (x, i) {
    return (i + 1) + ". " + x.q + " × " + x.name + (x.col ? " | " + x.col : "") + (x.txt ? ' | Nombre: "' + x.txt + '"' : "") +
      " | " + (x.sub != null ? correoSoles_(x.sub) : "por cotizar");
  });
  if (Number(d.dsc) > 0) L.push("Descuento de lanzamiento: −" + correoSoles_(d.dsc));
  return ["¡Gracias, " + String(d.name || "").split(" ")[0] + "! Recibimos tu pedido " + d.code + ".",
    "Te escribimos por WhatsApp para confirmar el precio final, el envío y la fecha.", "",
    "TU PEDIDO", L.join("\n"), "Total referencial: " + correoTotal_(d), "",
    "ENTREGA", "Nombre: " + d.name, "Celular: " + d.phone,
    del ? "Envío a: " + d.addr + (d.dist ? ", " + d.dist : "") + (d.ref ? " (Ref.: " + d.ref + ")" : "") : "Recojo en taller",
    d.date ? "Para el: " + correoFecha_(d.date) : "", nota ? "Comentarios: " + nota : "", "",
    "LO QUE SIGUE", "1. Te escribimos por WhatsApp para confirmar precio, envío y fecha.",
    "2. Pagas con " + CORREO.PAGO + ".", "3. " + CORREO.PLAZO, "",
    "WhatsApp: " + correoWsp_(d), "Estrato · Objetos en capas · Lima, Perú · " + CORREO.WEB
  ].filter(function (s, i, a) { return s !== "" || a[i - 1] !== ""; }).join("\n");
}
