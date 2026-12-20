'use strict';
const BANCO = { banco: "Galicia (Fideicomiso Aymara)", cbu: "0070070220000012166808", alias: "EDI.TORRE.AYMARA", cuit: "30-71253281-1" };
const PS = 10;
{
  const a = document.getElementById("anio");
  if (a) a.textContent = (/* @__PURE__ */ new Date()).getFullYear();
}
document.querySelectorAll("img[data-logo]").forEach((i) => i.src = LOGO);
document.querySelectorAll("img[data-p]").forEach((i) => i.src = PIEZAS[i.dataset.p]);
const MES = ["ENE", "FEB", "MAR", "ABR", "MAY", "JUN", "JUL", "AGO", "SEP", "OCT", "NOV", "DIC"];
const S = {
  cache: {},
  f: { depto: "", cochera: "" },
  user: null,
  isAdmin: false,
  units: [],
  priv: {},
  periodos: [],
  pid: null,
  liqs: {},
  gen: { aviso: "" },
  tab: "depto",
  q: { depto: "", cochera: "" },
  page: { depto: 1, cochera: 1 },
  sel: null,
  cola: [],
  ci: 0,
  hist: {},
  bf: { rubro: "", q: "", orden: "carga" },
  kpi: {},
  gedit: null,
  oedit: null
};
window.S = S;
const $ = (id) => document.getElementById(id);
window.$ = $;
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
const $f = (n) => "$ " + (+n || 0).toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const hoy = () => (/* @__PURE__ */ new Date()).toLocaleDateString("sv-SE");
const fdate = (s) => s ? s.split("-").reverse().join("/") : "—";
const plabel = (id) => id ? `${MES[+id.slice(5, 7) - 1]}-${id.slice(2, 4)}` : "—";
const nextMonth = (id) => {
  if (!id) return hoy().slice(0, 7);
  let [y, m] = id.split("-").map(Number);
  if (++m > 12) {
    m = 1;
    y++;
  }
  return `${y}-${String(m).padStart(2, "0")}`;
};
const uname = (u) => u.tipo === "depto" ? u.piso === "Amenities" ? "Amenities" : u.letra !== void 0 ? `${u.piso}° ${u.letra}` : String(u.nombre || u.uf || "") : typeof u.uc === "number" ? `UC ${u.uc}` : String(u.nombre || u.uc || "");
const usub = (u) => u.tipo === "depto" ? typeof u.uf === "number" ? `UF ${u.uf}` : "" : u.nro ? `Cochera ${u.nro} · ${u.piso}${u.ufVinculada ? " · depto " + String(u.ufVinculada).replace(/^(\d+)\s+/, "$1° ") : ""}` : "";
const ufull = (u) => [uname(u), usub(u)].filter(Boolean).join(" · ");
const numOrden = (u) => u.tipo === "depto" ? typeof u.uf === "number" ? u.uf : 1e6 : typeof u.uc === "number" ? u.uc : 1e6;
const claveOrden = (u) => {
  if (u.tipo === "depto") return [u.piso === "Amenities" ? 1e6 : parseInt(u.piso) || 1e5, String(u.letra || "").toUpperCase(), numOrden(u)];
  const n = parseInt(u.nro), uc = parseInt(u.uc);
  return [!isNaN(n) ? n : !isNaN(uc) ? uc + 1e3 : 1e5, "", uc || 0];
};
const porNumero = (a, b) => {
  const x = claveOrden(a), y = claveOrden(b);
  return x[0] - y[0] || x[1].localeCompare(y[1]) || x[2] - y[2] || (a.orden || 0) - (b.orden || 0);
};
function confirmar(msg, o = {}) {
  return new Promise((res) => {
    const ok = $("cf-ok"), peligro = !!o.peligro;
    $("cf-title").textContent = o.titulo || "¿Confirmar?";
    $("cf-msg").textContent = msg;
    ok.textContent = o.boton || "Aceptar";
    ok.className = "btn w-1/2 text-white " + (peligro ? "bg-rose-600 hover:bg-rose-500" : "bg-blue-600 hover:bg-blue-500");
    $("cf-icon").className = "mx-auto w-12 h-12 rounded-full flex items-center justify-center text-xl " + (peligro ? "bg-rose-500/15 text-rose-400" : "bg-blue-500/15 text-blue-400");
    $("cf-icon").innerHTML = `<i class="fa-solid ${peligro ? "fa-triangle-exclamation" : "fa-circle-question"}"></i>`;
    const key = (e) => {
      if (e.key === "Escape") done(false);
    };
    const done = (v) => {
      document.removeEventListener("keydown", key);
      closeModal("m-confirm");
      res(v);
    };
    ok.onclick = () => done(true);
    $("cf-cancel").onclick = () => done(false);
    document.addEventListener("keydown", key);
    openModal("m-confirm");
    (peligro ? $("cf-cancel") : ok).focus();
  });
}
const clean = (o) => JSON.parse(JSON.stringify(o));
const cargarJS = (src) => new Promise((ok, ko) => {
  const el = document.createElement("script");
  el.src = src;
  el.onload = ok;
  el.onerror = () => ko(new Error("No se pudo descargar el componente de PDF. Revisá la conexión."));
  document.head.appendChild(el);
});
let _pj;
const libPDF = () => window.jspdf ? Promise.resolve(window.jspdf) : _pj ||= cargarJS("https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js").then(() => window.jspdf).catch((e) => {
  _pj = null;
  throw e;
});
const pct = (n) => (+n || 0).toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + "%";
const per = () => S.periodos.find((p) => p.id === S.pid) || {};
const ocup = (u) => u.ocupante ?? S.priv[u.id]?.ocupante ?? "";
const telOk = (t) => {
  const d = String(t || "").replace(/\D/g, "");
  return d.length >= 10 && d !== "3764000000" ? d : "";
};
const parseTels = (txt) => [...String(txt || "").matchAll(/(\d{10,13})\s*(?:\(([^)]*)\))?/g)].map((m) => ({ tel: m[1], nombre: (m[2] || "").trim() }));
const fmtTels = (L) => (L || []).map((x) => x.tel + (x.nombre ? ` (${x.nombre})` : "")).join(", ");
function telsPropios(u) {
  const o = S.priv[u.id];
  if (Array.isArray(o?.telefonos)) return o.telefonos.map((x) => ({ ...x, tel: telOk(x.tel) })).filter((x) => x.tel);
  const t = telOk(o?.telefono || u.telefono);
  return t ? [{ tel: t }] : [];
}
function tels(u) {
  const L = telsPropios(u);
  if (L.length || u.tipo !== "cochera" || !u.ufVinculada) return L;
  const m = String(u.ufVinculada).match(/^(\d+)\s*([A-Za-z])/);
  const uf = m && S.units.find((x) => x.tipo === "depto" && String(x.piso) === m[1] && x.letra === m[2].toUpperCase());
  return uf ? telsPropios(uf) : [];
}
function toast(msg, type = "success") {
  const t = document.createElement("div");
  t.className = `flex items-center gap-2 px-4 py-3 rounded-xl border shadow-2xl text-xs bg-slate-900 ${type === "success" ? "border-emerald-500/30 text-emerald-300" : "border-rose-500/30 text-rose-300"}`;
  const s = document.createElement("span");
  s.textContent = msg;
  t.appendChild(s);
  $("toasts").appendChild(t);
  setTimeout(() => t.remove(), 4e3);
}
const modalAbiertos = () => document.querySelectorAll(".modal.flex").length;
const estadoModal = () => {
  document.body.classList.toggle("modal-open", modalAbiertos() > 0);
};
const openModal = (id) => {
  $(id).classList.remove("hidden");
  $(id).classList.add("flex");
  estadoModal();
};
const closeModal = (id) => {
  $(id).classList.add("hidden");
  $(id).classList.remove("flex");
  estadoModal();
  if (typeof H !== "undefined" && !H.busy) agendar();
};
const safe = (fn) => async (...a) => {
  try {
    return await fn(...a);
  } catch (e) {
    console.error(e);
    toast("Error: " + (e.code || e.message), "error");
  }
};
async function commit(ops) {
  for (let i = 0; i < ops.length; i += 450) {
    const b = writeBatch(db);
    ops.slice(i, i + 450).forEach((f) => f(b));
    await b.commit();
  }
}
