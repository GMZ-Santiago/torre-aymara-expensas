'use strict';
const QTIPOS = ["Queja", "Sugerencia", "Mantenimiento / reparaciones", "Ruidos y convivencia", "Limpieza", "Seguridad / portería", "Otro"];
const QEST = { nueva: ["Nueva", "bg-rose-500/20 text-rose-300"], revision: ["En revisión", "bg-amber-500/20 text-amber-300"], resuelta: ["Resuelta", "bg-emerald-500/20 text-emerald-300"] };
const t10 = (t) => String(t || "").replace(/\D/g, "").slice(-10);
const fQueja = (d) => d && !isNaN(new Date(d)) ? new Date(d).toLocaleString("es-AR", { timeZone: "America/Argentina/Buenos_Aires", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";
const unidadesRes = () => [...S.units.filter((u) => u.tipo === "depto"), ...S.units.filter((u) => u.tipo !== "depto")].map(uname).join(" + ");
function abrirQueja() {
  if (!S.res) return toast("Ingresá con tu clave para dejar una queja.", "error");
  ["q-nombre", "q-asunto", "q-texto"].forEach((i) => $(i).value = "");
  $("q-nombre").value = S.units.length ? ocup(S.units.find((u) => u.tipo === "depto") || S.units[0]) : "";
  $("q-quien").textContent = unidadesRes();
  $("q-msg").textContent = "";
  $("q-tipo").innerHTML = QTIPOS.map((t) => `<option>${t}</option>`).join("");
  openModal("m-queja");
}
async function enviarQueja() {
  const msg = (t) => {
    $("q-msg").textContent = t;
  };
  const nombre = $("q-nombre").value.trim(), tipo = $("q-tipo").value, asunto = $("q-asunto").value.trim(), texto = $("q-texto").value.trim();
  if (!S.res) return msg("Tu sesión se cerró. Ingresá de nuevo con tu clave.");
  if (nombre.length < 3) return msg("Escribí tu nombre.");
  if (asunto.length < 3) return msg("Escribí un asunto corto.");
  if (texto.length < 10) return msg("Contanos un poco más en el detalle.");
  let ult = 0;
  try {
    ult = +localStorage.getItem("qult") || 0;
  } catch (e) {
  }
  if (Date.now() - ult < 6e4) return msg("Esperá un minuto antes de enviar otra.");
  const btn = $("q-btn");
  btn.disabled = true;
  msg("");
  try {
    await setDoc(doc(db, "quejas", uid()), { acc: S.res, nombre: nombre.slice(0, 80), unidadTxt: unidadesRes().slice(0, 80), tipo, asunto: asunto.slice(0, 120), texto: texto.slice(0, 2e3), creada: serverTimestamp(), estado: "nueva" });
    try {
      localStorage.setItem("qult", String(Date.now()));
    } catch (e) {
    }
    closeModal("m-queja");
    toast("Tu mensaje fue enviado a la administración. ¡Gracias!");
  } catch (e) {
    msg(e && e.code === "permission-denied" ? "No se pudo enviar: tu sesión no tiene permiso. Salí y volvé a ingresar." : "No se pudo enviar. Revisá tu conexión e intentá de nuevo.");
  }
  btn.disabled = false;
}
async function cargarQuejas() {
  const sn = await getDocs(collection(db, "quejas"));
  S.quejas = sn.docs.map((d) => {
    const x = d.data(), c = x.creada;
    return { id: d.id, ...x, f: c && c.toDate ? c.toDate() : c ? new Date(c) : null };
  }).sort((a, b) => (b.f || 0) - (a.f || 0));
  badgeQuejas();
}
function badgeQuejas() {
  const n = (S.quejas || []).filter((q) => q.estado === "nueva").length, e = $("n-quejas");
  e.textContent = n;
  e.classList.toggle("hidden", !n);
}
const cuentaDe = (x) => x.acc ? cuentasRes().find((c) => c.acc === x.acc) : null;
async function renderQuejas(recargar) {
  const box = $("sec-quejas");
  if (!S.isAdmin) return;
  if (recargar || !S.quejas) {
    box.innerHTML = '<p class="text-sm text-slate-400 p-4"><i class="fa-solid fa-spinner fa-spin"></i> Cargando…</p>';
    try {
      await cargarQuejas();
    } catch (e) {
      box.innerHTML = '<p class="text-sm text-rose-300 p-4">No se pudieron leer las quejas. ¿Publicaste las reglas nuevas de Firestore?</p>';
      return;
    }
  }
  const f = S.qf, q = f.q.toLowerCase(), CT = new Map(cuentasRes().map((c) => [c.acc, c]));
  const L = S.quejas.filter((x) => (!f.estado || x.estado === f.estado) && (!q || [x.nombre, x.asunto, x.texto, x.tel, x.unidadTxt, x.tipo].join(" ").toLowerCase().includes(q)));
  const cnt = (k) => S.quejas.filter((x) => x.estado === k).length;
  box.innerHTML = `
  <div class="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
    <div><h2 class="font-display text-2xl font-bold text-white">Quejas y sugerencias</h2><p class="text-xs text-slate-400">${S.quejas.length} en total · ${cnt("nueva")} nuevas · ${cnt("revision")} en revisión · ${cnt("resuelta")} resueltas</p></div>
    <div class="flex flex-wrap gap-2">
      <input value="${esc(f.q)}" oninput="quejaFiltro('q', this.value)" class="inp w-48" placeholder="Buscar…" aria-label="Buscar quejas">
      <select onchange="quejaFiltro('estado', this.value)" class="inp w-40" aria-label="Filtrar por estado"><option value="">Todos los estados</option>${Object.entries(QEST).map(([k, v]) => `<option value="${k}" ${f.estado === k ? "selected" : ""}>${v[0]}</option>`).join("")}</select>
      <button onclick="renderQuejas(true)" class="btn glass-btn"><i class="fa-solid fa-rotate"></i> Actualizar</button>
      <button onclick="quejasCSV()" class="btn glass-btn"><i class="fa-solid fa-file-csv"></i> CSV</button>
    </div>
  </div>
  ${L.length ? L.map((x) => {
    const ct = CT.get(x.acc), tel = ct ? ct.tel : x.tel || "", est = QEST[x.estado] || QEST.nueva;
    return `<article class="card space-y-2">
      <div class="flex flex-wrap justify-between items-start gap-2"><div><b class="text-white">${esc(x.asunto)}</b> <span class="text-[10px] px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 ml-1">${esc(x.tipo)}</span></div><span class="text-[10px] px-2 py-0.5 rounded-full ${est[1]}">${est[0]}</span></div>
      <p class="text-[11px] text-slate-400"><i class="fa-regular fa-clock"></i> ${fQueja(x.f)} · <b class="text-slate-200">${esc(x.nombre)}</b> · Unidad: ${esc(ct ? ct.nombre : x.unidadTxt || "—")}${tel ? " · " + esc(tel) : ""}</p>
      <p class="text-sm text-slate-200 whitespace-pre-wrap">${esc(x.texto)}</p>
      <div class="flex flex-col sm:flex-row gap-2">
        <select id="qe-${x.id}" class="inp sm:w-40" aria-label="Estado">${Object.entries(QEST).map(([k, v]) => `<option value="${k}" ${x.estado === k ? "selected" : ""}>${v[0]}</option>`).join("")}</select>
        <input id="qn-${x.id}" value="${esc(x.nota || "")}" maxlength="300" class="inp flex-1" placeholder="Nota interna (opcional)">
        <button onclick="quejaGuardar('${x.id}')" class="btn bg-blue-600 hover:bg-blue-500 text-white">Guardar</button>
        ${tel ? `<a href="https://wa.me/${/^54/.test(tel) && tel.length >= 12 ? tel : "549" + tel}" target="_blank" rel="noopener" class="btn bg-emerald-600 hover:bg-emerald-500 text-white" aria-label="WhatsApp"><i class="fa-brands fa-whatsapp"></i></a>` : ""}
        <button onclick="quejaBorrar('${x.id}')" class="btn bg-slate-800 text-rose-300" aria-label="Eliminar"><i class="fa-solid fa-trash"></i></button>
      </div></article>`;
  }).join("") : '<p class="text-sm text-slate-400 p-4">No hay quejas para mostrar.</p>'}`;
}
function quejaFiltro(k, v) {
  S.qf[k] = v;
  clearTimeout(quejaFiltro.h);
  quejaFiltro.h = setTimeout(() => {
    renderQuejas();
    if (k === "q") {
      const i = document.querySelector('#sec-quejas input[aria-label="Buscar quejas"]');
      if (i) {
        i.focus();
        i.setSelectionRange(v.length, v.length);
      }
    }
  }, 200);
}
async function quejaGuardar(id) {
  const x = S.quejas.find((q) => q.id === id);
  if (!x) return;
  const estado = $("qe-" + id).value, nota = $("qn-" + id).value.trim();
  await updateDoc(doc(db, "quejas", id), { estado, nota });
  x.estado = estado;
  x.nota = nota;
  badgeQuejas();
  renderQuejas();
  toast("Guardado.");
}
async function quejaBorrar(id) {
  if (!await confirmar("Se elimina esta queja de forma definitiva.", { titulo: "¿Eliminar?", boton: "Eliminar", peligro: true })) return;
  await deleteDoc(doc(db, "quejas", id));
  S.quejas = S.quejas.filter((q) => q.id !== id);
  badgeQuejas();
  renderQuejas();
  toast("Queja eliminada.");
}
function quejasCSV() {
  if (!(S.quejas || []).length) return toast("Todavía no hay quejas.", "error");
  const CT = new Map(cuentasRes().map((c) => [c.acc, c])), cel = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const filas = [["Fecha", "Estado", "Tipo", "Nombre", "Teléfono", "Unidad", "Asunto", "Detalle", "Nota"]];
  S.quejas.forEach((x) => filas.push([fQueja(x.f), (QEST[x.estado] || QEST.nueva)[0], x.tipo, x.nombre, (CT.get(x.acc) || {}).tel || x.tel || "", (CT.get(x.acc) || {}).nombre || x.unidadTxt || "", x.asunto, x.texto, x.nota || ""]));
  descargar("Quejas_Torre_Aymara.csv", "text/csv;charset=utf-8", "\uFEFF" + filas.map((f) => f.map(cel).join(";")).join("\r\n"));
  toast("CSV descargado.");
}
