"use strict";

const byId = (id) => document.getElementById(id);
const storageKey = "mass-inventario-demo-v1";
const locations = { almacen: "Almacén", sala: "Sala" };
const dateFormat = new Intl.DateTimeFormat("es-PE", { dateStyle: "medium" });
const numberFormat = new Intl.NumberFormat("es-PE");
const alertDays = 15;

function dateFromToday(days) {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + days);
  return date.getTime();
}

function createDemo() {
  return {
    lots: [
      { code: "L-1042", product: "Yogurt de fresa", expiration: dateFromToday(3), almacen: 24, sala: 12 },
      { code: "L-1043", product: "Leche evaporada", expiration: dateFromToday(90), almacen: 48, sala: 18 },
      { code: "L-1044", product: "Pan integral", expiration: dateFromToday(-1), almacen: 4, sala: 6 },
      { code: "L-1045", product: "Queso fresco", expiration: dateFromToday(12), almacen: 15, sala: 8 },
      { code: "L-1046", product: "Arroz extra", expiration: dateFromToday(180), almacen: 60, sala: 22 },
    ],
    movements: [],
  };
}

function loadDemo() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (Array.isArray(saved?.lots) && Array.isArray(saved?.movements)) return saved;
  } catch {
    // The demo can start even when stored data is unavailable.
  }
  return createDemo();
}

let state = loadDemo();
let view = "inventario";
const dialog = byId("movement-dialog");
const submitButton = byId("movement-form").querySelector('button[type="submit"]');
const statusClasses = { Vigente: "vigente", "Por vencer": "por-vencer", Vencido: "vencido" };
const total = (lot) => lot.almacen + lot.sala;

function status(lot) {
  if (!total(lot)) return "Sin stock";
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
    summary: "Consulta los traslados a sala y los retiros registrados.",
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
  byId("new-movement").disabled = !state.lots.some((lot) => total(lot) > 0);

  const head = byId("table-head");
  const body = byId("table-body");
  head.replaceChildren();
  body.replaceChildren();
  let rows;

  if (view === "movimientos") {
    appendRow(head, ["Producto", "Lote", "Operación", "Origen", "Cantidad", "Motivo", "Fecha"], "th");
    rows = state.movements.map((move) => [
      move.product, move.code, move.type === "traslado" ? "Traslado a sala" : "Retiro",
      locations[move.origin], move.quantity, move.reason || "—", dateFormat.format(move.date),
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
      return [lot.product, lot.code, dateFormat.format(lot.expiration), lot.almacen, lot.sala, badge];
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
  const isRetirement = byId("movement-type").value === "retiro";
  const origin = byId("movement-origin");
  if (!isRetirement) origin.value = "almacen";
  origin.disabled = !isRetirement;
  byId("reason-label").hidden = !isRetirement;
  byId("movement-reason").required = isRetirement;
  const lot = state.lots.find((item) => item.code === byId("movement-lot").value);
  const available = lot?.[origin.value] ?? 0;
  const quantityInput = byId("movement-quantity");
  quantityInput.max = available;
  quantityInput.placeholder = "Disponible: " + available;
  submitButton.disabled = available === 0;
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
    new Option(lot.product + " · " + lot.code, lot.code)));
  const withStockInWarehouse = lots.find((lot) => lot.almacen > 0);
  if (withStockInWarehouse) byId("movement-lot").value = withStockInWarehouse.code;
  else {
    byId("movement-type").value = "retiro";
    byId("movement-origin").value = "sala";
  }
  updateMovementForm();
  dialog.showModal();
});
byId("close-dialog").addEventListener("click", () => dialog.close());
["movement-type", "movement-lot", "movement-origin"].forEach((id) =>
  byId(id).addEventListener("change", updateMovementForm));

byId("movement-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const type = byId("movement-type").value;
  const origin = type === "traslado" ? "almacen" : byId("movement-origin").value;
  const quantity = byId("movement-quantity").valueAsNumber;
  const reason = type === "retiro" ? byId("movement-reason").value.trim() : "";
  const error = byId("movement-error");
  const current = loadDemo();
  const lot = current.lots.find((item) => item.code === byId("movement-lot").value);

  if (!lot || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > lot[origin]) {
    error.textContent = "La cantidad debe ser mayor que cero y no superar el stock disponible.";
    return;
  }
  if (type === "retiro" && !reason) {
    error.textContent = "Indica el motivo del retiro.";
    return;
  }

  lot[origin] -= quantity;
  if (type === "traslado") lot.sala += quantity;
  current.movements.unshift({ code: lot.code, product: lot.product, type, origin, quantity, reason, date: Date.now() });
  try {
    localStorage.setItem(storageKey, JSON.stringify(current));
  } catch {
    error.textContent = "El navegador no pudo guardar el movimiento.";
    return;
  }
  state = current;
  dialog.close();
  byId("feedback").textContent = (type === "traslado" ? "Traslado" : "Retiro") + " registrado para el lote " + lot.code + ".";
  render();
});

window.addEventListener("storage", (event) => {
  if (event.key !== storageKey && event.key !== null) return;
  state = loadDemo();
  if (dialog.open) updateMovementForm();
  render();
});

render();
