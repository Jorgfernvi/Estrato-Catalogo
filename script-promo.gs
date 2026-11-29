/**
 * PROMO DE LANZAMIENTO ESTRATO
 * Cuenta las lámparas ya pagadas en "Pedidos Web" para que la web sepa cuántos cupos quedan.
 *
 * Paso 1: pega esta función al final de tu Apps Script (debajo de todo lo demás).
 * Paso 2: en la función catalogo_(), en la línea del "return { items: items, colors: ..."
 *         agrega  promo: promo_(),  justo después de  items: items,
 *         Queda así:   return { items: items, promo: promo_(), colors: order.map(...
 * Paso 3: Implementar → Gestionar implementaciones → lápiz (editar) → Versión: Nueva versión → Implementar.
 *         (Así se mantiene el mismo link /exec; no crees una implementación nueva.)
 */
function promo_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName("Pedidos Web");
  if (!sh) return { vendidas: 0 };
  var cuentan = ["pagado", "imprimiendo", "enviado", "entregado"];
  var vendidas = 0;
  sh.getDataRange().getValues().slice(1).forEach(function (r) {
    var pedido = String(r[1] || ""), productos = String(r[9] || ""), estado = String(r[11] || "").trim().toLowerCase();
    if (pedido.indexOf("EST-") !== 0 || cuentan.indexOf(estado) < 0) return;
    productos.split("\n").forEach(function (linea) {
      var m = linea.match(/^\s*(\d+)\s*x\s*L[aá]mpara/i);
      if (m) vendidas += parseInt(m[1], 10);
    });
  });
  return { vendidas: vendidas };
}
