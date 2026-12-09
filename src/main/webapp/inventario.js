"use strict";

const byId = (id) => document.getElementById(id);
const locations = { almacen: "Almacén", sala: "Sala" };
const movementLabels = { traslado: "Traslado a sala", devolucion: "Devolución al almacén", retiro: "Retiro" };
const destinationLabels = { ALMACEN: locations.almacen, SALA: locations.sala, MERMA: "Merma" };
const dateFormat = new Intl.DateTimeFormat("es-PE", { dateStyle: "medium", timeZone: "America/Lima" });
const numberFormat = new Intl.NumberFormat("es-PE");
const alertDays = 15;

const apiUrl = "api/inventario";
const dayMs = 86_400_000;
const limaOffset = 5 * 60 * 60 * 1000;
let state = { lots: [], movements: [], editable: false };
let saving = false;

function dateFromToday(days) {
  return (Math.floor((Date.now() - limaOffset) / dayMs) + days) * dayMs + limaOffset;
}

async function loadInventory() {
  const response = await fetch(apiUrl);
  if (!response.ok) throw new Error("No se pudo consultar MySQL. Revisa la configuración y el esquema.");
  state = await response.json();
  render();
}

let view = "inventario";
const dialog = byId("movement-dialog");
const submitButton = byId("movement-form").querySelector('button[type="submit"]');
const statusClasses = { Vigente: "vigente", "Por vencer": "por-vencer", Vencido: "vencido" };
const total = (lot) => lot.almacen + lot.sala;

function status(lot) {
  if (!total(lot)) return "Sin stock";
  if (lot.expiration == null) return "Sin fecha";
  if (lot.expiration < dateFromToday(0)) return "Vencido";
  return lot.expiration <= dateFromToday(alertDays) ? "Por vencer" : "Vigente";
}

function needsReview(lot) {
  return ["Vencido", "Por vencer"].includes(status(lot));
}

const screens = {
  inventario: {
    title: "Inventario",
    summary: "Controla los lotes y el stock de almacén y sala.",
    heading: "Stock por lote",
    detail: "Encuentra un producto y revisa su disponibilidad.",
  },
  alertas: {
    title: "Alertas de vencimiento",
    summary: "Revisa la mercadería que requiere atención.",
    heading: "Lotes por revisar",
    detail: "Incluye lotes vencidos y lotes que vencen dentro de 15 días.",
  },
  movimientos: {
    title: "Movimientos",
    summary: "Consulta los traslados, las devoluciones al almacén y los retiros registrados.",
    heading: "Historial de movimientos",
    detail: "Los movimientos más recientes aparecen primero.",
  },
};

function appendRow(section, values, cellTag) {
  const row = section.insertRow();
  for (const value of values) {
    const cell = document.createElement(cellTag);
    if (cellTag === "th") cell.scope = "col";
    if (value instanceof Node) cell.append(value);
    else cell.textContent = value;
    row.append(cell);
  }
}

function render() {
  const screen = screens[view];
  byId("page-title").textContent = screen.title;
  byId("page-description").textContent = screen.summary;
  byId("table-title").textContent = screen.heading;
  byId("table-description").textContent = screen.detail;
  byId("filters").hidden = view !== "inventario";
  document.querySelectorAll("nav [data-view]").forEach((button) => {
    if (button.dataset.view === view) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });

  byId("lot-count").textContent = state.lots.filter((lot) => total(lot) > 0).length;
  byId("unit-count").textContent = numberFormat.format(state.lots.reduce((sum, lot) => sum + total(lot), 0));
  byId("alert-count").textContent = state.lots.filter(needsReview).length;
  byId("new-movement").disabled = !state.editable || !state.lots.some((lot) => total(lot) > 0);

  const head = byId("table-head");
  const body = byId("table-body");
  head.replaceChildren();
  body.replaceChildren();
  let rows;

  if (view === "movimientos") {
    appendRow(head, ["Producto", "Lote", "Operación", "Origen", "Destino", "Cantidad", "Motivo", "Fecha"], "th");
    rows = state.movements.map((move) => [
      move.product, move.code, movementLabels[move.type],
      locations[move.origin], destinationLabels[move.destination] ?? "-", move.quantity, move.reason || "—", dateFormat.format(move.date),
    ]);
  } else {
    appendRow(head, ["Producto", "Lote", "Vencimiento", "Almacén", "Sala", "Estado"], "th");
    const query = byId("search").value.trim().toLocaleLowerCase("es-PE");
    const filter = byId("status-filter").value;
    const lots = view === "alertas"
      ? state.lots.filter(needsReview).sort((a, b) => a.expiration - b.expiration)
      : state.lots.filter((lot) =>
        [lot.product, lot.code].some((value) => value.toLocaleLowerCase("es-PE").includes(query))
        && (!filter || status(lot) === filter));
    rows = lots.map((lot) => {
      const label = status(lot);
      const badge = document.createElement("span");
      badge.className = ["pill", statusClasses[label]].filter(Boolean).join(" ");
      badge.textContent = label;
      return [lot.product, lot.code, lot.expiration == null ? "—" : dateFormat.format(lot.expiration), lot.almacen, lot.sala, badge];
    });
  }

  rows.forEach((row) => appendRow(body, row, "td"));
  if (!rows.length) {
    const cell = body.insertRow().insertCell();
    cell.colSpan = head.rows[0].cells.length;
    cell.textContent = view === "movimientos" ? "Aún no hay movimientos." : "No hay lotes para mostrar.";
  }
  byId("row-count").textContent = rows.length === 1 ? "1 resultado" : rows.length + " resultados";
}

function updateMovementForm() {
  const type = byId("movement-type").value;
  const isRetirement = type === "retiro";
  const origin = byId("movement-origin");
  if (!isRetirement) origin.value = type === "devolucion" ? "sala" : "almacen";
  origin.disabled = !isRetirement;
  byId("reason-label").hidden = !isRetirement;
  byId("movement-reason").required = isRetirement;
  const lot = state.lots.find((item) => String(item.id) === byId("movement-lot").value);
  const available = lot?.[origin.value] ?? 0;
  const quantityInput = byId("movement-quantity");
  quantityInput.max = available;
  quantityInput.placeholder = "Disponible: " + available;
  submitButton.disabled = saving || available === 0;
  byId("movement-error").textContent = available ? "" : "Este lote no tiene stock en la ubicación elegida.";
}

document.querySelectorAll("nav [data-view]").forEach((button) => button.addEventListener("click", () => {
  view = button.dataset.view;
  byId("feedback").textContent = "";
  render();
}));
byId("search").addEventListener("input", render);
byId("status-filter").addEventListener("change", render);

byId("new-movement").addEventListener("click", () => {
  byId("movement-form").reset();
  const lots = state.lots.filter((lot) => total(lot) > 0);
  byId("movement-lot").replaceChildren(...lots.map((lot) =>
    new Option(lot.product + " · " + lot.code, String(lot.id))));
  const withStockInWarehouse = lots.find((lot) => lot.almacen > 0);
  if (withStockInWarehouse) byId("movement-lot").value = String(withStockInWarehouse.id);
  else byId("movement-type").value = "devolucion";
  updateMovementForm();
  dialog.showModal();
});
byId("close-dialog").addEventListener("click", () => dialog.close());
["movement-type", "movement-lot", "movement-origin"].forEach((id) =>
  byId(id).addEventListener("change", updateMovementForm));

byId("movement-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (saving) return;

  const type = byId("movement-type").value;
  const error = byId("movement-error");
  saving = true;
  submitButton.disabled = true;
  error.textContent = "";

  try {
    const response = await fetch(apiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        lotId: Number(byId("movement-lot").value),
        type,
        origin: byId("movement-origin").value,
        quantity: byId("movement-quantity").valueAsNumber,
        reason: byId("movement-reason").value,
      }),
    });
    if (!response.ok) {
      if (response.status === 409) {
        await loadInventory();
        updateMovementForm();
      }
      const result = await response.json();
      error.textContent = result.message;
      return;
    }
    dialog.close();
    try {
      await loadInventory();
      byId("feedback").textContent = "Movimiento registrado en MySQL.";
    } catch {
      byId("feedback").textContent = "Movimiento registrado. Recarga la página para actualizar el saldo.";
    }
  } catch {
    error.textContent = "No se pudo confirmar el movimiento. Revisa el historial antes de reintentar.";
  } finally {
    saving = false;
    submitButton.disabled = Number(byId("movement-quantity").max) <= 0;
  }
});

render();
loadInventory().catch((error) => {
  byId("feedback").textContent = error.message;
});
