/**
 * PAGOS CON TARJETA · MERCADO PAGO (Checkout Pro)
 * La web nunca ve tu Access Token: vive solo aquí, en las Propiedades del script.
 *
 * Paso 1: Apps Script → ⚙️ Configuración del proyecto → Propiedades del script → Agregar propiedad
 *         Nombre: MP_TOKEN    Valor: tu Access Token de PRODUCCIÓN (empieza con APP_USR-)
 *         (Para probar primero, usa el Access Token de prueba de tu cuenta de prueba vendedora.)
 * Paso 2: pega todo este archivo al final de tu Apps Script (o en un archivo nuevo del mismo proyecto).
 * Paso 3: en tu función doGet(e), como PRIMERA línea dentro de la función, agrega:
 *           var mp = mpRuta_(e); if (mp) return mp;
 *         y en tu función doPost(e), también como PRIMERA línea:
 *           var mp = mpRuta_(e); if (mp) return mp;
 * Paso 4: Implementar → Gestionar implementaciones → lápiz → Versión: Nueva versión → Implementar.
 *         (Mismo link /exec, no crees una implementación nueva.)
 *
 * Qué hace:
 *  - La web le pide un cobro con el código del pedido (EST-...). Este script revisa que el total
 *    no esté por debajo de tus precios del Excel y crea el cobro en Mercado Pago.
 *  - Cuando el cliente paga, Mercado Pago avisa aquí. El script le pregunta a Mercado Pago si el
 *    pago es real y lo anota en la hoja "Pagos MP"; si está aprobado, marca el pedido como "pagado"
 *    en "Pedidos Web".
 */
var MP_WEB = "https://estratoperu.com/";
var MP_PROMO_MAX = 0.15; // descuento máximo que puede traer un pedido (lanzamiento 15%)

function mpRuta_(e) {
  try {
    var p = (e && e.parameter) || {};
    if (p.mp_pago) return mpJson_(mpRevisar_(p.mp_pago));
    if (e && e.postData && e.postData.contents) {
      var body = {};
      try { body = JSON.parse(e.postData.contents); } catch (x) { return null; }
      if (body.action === "pagar") return mpJson_(mpPagar_(body));
      // aviso (webhook) de Mercado Pago
      if (p.mp === "1" || body.type === "payment" || body.topic === "payment") {
        var id = (body.data && body.data.id) || p["data.id"] || p.id;
        if (id) mpRevisar_(id);
        return mpJson_({ ok: true });
      }
    }
  } catch (err) {
    return mpJson_({ error: String(err) });
  }
  return null;
}

function mpPagar_(d) {
  var token = PropertiesService.getScriptProperties().getProperty("MP_TOKEN");
  if (!token) return { error: "Falta MP_TOKEN" };
  var code = String(d.code || "");
  var total = Math.round(Number(d.total) * 100) / 100;
  if (!/^EST-[0-9A-Z-]{6,20}$/.test(code) || !(total > 0)) return { error: "Pedido inválido" };

  // Revisión: el total no puede ser menor que tus precios del Excel menos el descuento máximo.
  var minimo = 0;
  try {
    var precios = {};
    (catalogo_().items || []).forEach(function (it) { if (it.sku) precios[String(it.sku).trim().toUpperCase()] = Number(it.price); });
    (d.items || []).forEach(function (it) {
      var pr = precios[String(it.sku || "").trim().toUpperCase()];
      if (pr > 0) minimo += pr * Math.max(1, parseInt(it.q, 10) || 1);
    });
  } catch (x) { /* si no se puede leer el catálogo, se cobra igual y lo revisas tú */ }
  if (minimo && total + 0.5 < minimo * (1 - MP_PROMO_MAX)) return { error: "El total no coincide con los precios" };

  var pref = {
    items: [{ id: code, title: "Pedido Estrato " + code, quantity: 1, unit_price: total, currency_id: "PEN" }],
    external_reference: code,
    statement_descriptor: "ESTRATO",
    back_urls: { success: MP_WEB + "?pago=ok", pending: MP_WEB + "?pago=pendiente", failure: MP_WEB + "?pago=error" },
    auto_return: "approved",
    notification_url: ScriptApp.getService().getUrl() + "?mp=1"
  };
  var r = UrlFetchApp.fetch("https://api.mercadopago.com/checkout/preferences", {
    method: "post", contentType: "application/json", muteHttpExceptions: true,
    headers: { Authorization: "Bearer " + token, "X-Idempotency-Key": code + "-" + total },
    payload: JSON.stringify(pref)
  });
  var j = JSON.parse(r.getContentText() || "{}");
  if (r.getResponseCode() >= 300 || !j.init_point) return { error: "Mercado Pago no respondió" };
  return { url: j.init_point };
}

function mpRevisar_(id) {
  id = String(id).replace(/\D/g, "");
  if (!id) return { ok: false };
  var token = PropertiesService.getScriptProperties().getProperty("MP_TOKEN");
  if (!token) return { ok: false };
  var r = UrlFetchApp.fetch("https://api.mercadopago.com/v1/payments/" + id, {
    headers: { Authorization: "Bearer " + token }, muteHttpExceptions: true
  });
  if (r.getResponseCode() !== 200) return { ok: false };
  var pay = JSON.parse(r.getContentText());
  var code = String(pay.external_reference || ""), estado = String(pay.status || "");

  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var log = ss.getSheetByName("Pagos MP") || ss.insertSheet("Pagos MP");
    if (log.getLastRow() === 0) log.appendRow(["Fecha", "Pedido", "Pago MP", "Estado", "Monto", "Recibes", "Email cliente"]);
    var filas = log.getDataRange().getValues(), fila = -1;
    for (var i = 1; i < filas.length; i++) if (String(filas[i][2]) === id) fila = i + 1;
    var neto = pay.transaction_details && pay.transaction_details.net_received_amount;
    var datos = [new Date(), code, id, estado, pay.transaction_amount, neto || "", (pay.payer && pay.payer.email) || ""];
    if (fila > 0) log.getRange(fila, 1, 1, datos.length).setValues([datos]); else log.appendRow(datos);

    if (estado === "approved" && code) {
      var sh = ss.getSheetByName("Pedidos Web");
      if (sh) {
        var v = sh.getDataRange().getValues();
        for (var k = 1; k < v.length; k++) {
          if (String(v[k][1]) === code) {
            var actual = String(v[k][11] || "").trim().toLowerCase();
            if (!actual || actual === "pendiente" || actual === "nuevo" || actual === "recibido") sh.getRange(k + 1, 12).setValue("pagado");
          }
        }
      }
    }
  } finally { lock.releaseLock(); }
  return { ok: true, estado: estado };
}

function mpJson_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
