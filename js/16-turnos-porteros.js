'use strict';
const TURNOS = { 0: [[10, 20], [20, 6]], 1: [[8, 22]], 2: [[8, 22]], 3: [[8, 22]], 4: [[8, 22]], 5: [[8, 22], [22, 6]], 6: [[8, 22], [22, 6]] };
const DIAS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const MESES_L = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const DIA_MS = 864e5;
const TUR_DEF = { rotaciones: [{ desde: "2026-11-01", porteros: ["Daniel", "Alberto", "Antonio"], inicio: 2 }], cambios: {} };
S.res = null;
S.solic = null;
S.solics = null;
S.tur = null;
S.turPriv = null;
S.quejas = null;
S.qf = { estado: "", q: "" };
S.turMes = hoy().slice(0, 7);
const tUTC = (s) => {
  const [y, m, d] = s.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
};
const fUTC = (t) => new Date(t).toISOString().slice(0, 10);
const hh = (n) => String(n % 24).padStart(2, "0");
const horasTurno = ([a, b]) => b > a ? b - a : b + 24 - a;
const mesTxt = (ym) => {
  const t = MESES_L[+ym.slice(5, 7) - 1];
  return t[0].toUpperCase() + t.slice(1) + " " + ym.slice(0, 4);
};
const turNorm = (d) => ({
  rotaciones: (Array.isArray(d?.rotaciones) ? d.rotaciones : []).filter((r) => r && r.desde && Array.isArray(r.porteros) && r.porteros.length).map((r) => ({ desde: r.desde, porteros: r.porteros.map(String), inicio: +r.inicio || 0 })).sort((a, b) => a.desde.localeCompare(b.desde)),
  cambios: d?.cambios && typeof d.cambios === "object" ? d.cambios : {}
});
const turCfg = () => S.tur && S.tur.rotaciones.length ? S.tur : TUR_DEF;
const turEdit = () => S.tur = S.tur && S.tur.rotaciones.length ? S.tur : clean(TUR_DEF);
const rotDe = (cfg, ds) => cfg.rotaciones.reduce((r, x) => x.desde <= ds && (!r || x.desde > r.desde) ? x : r, null);
function turnosRango(cfg, d1, d2) {
  const out = [];
  let rot = null, n = 0;
  for (let t = tUTC(d1), fin = tUTC(d2); t <= fin; t += DIA_MS) {
    const ds = fUTC(t), r = rotDe(cfg, ds);
    if (!r) {
      rot = null;
      continue;
    }
    if (r !== rot) {
      rot = r;
      n = 0;
      for (let x = tUTC(r.desde); x < t; x += DIA_MS) n += TURNOS[new Date(x).getUTCDay()].length;
    }
    const dow = new Date(t).getUTCDay(), P = r.porteros;
    TURNOS[dow].forEach((s, i) => {
      const base = P[(((r.inicio || 0) + n) % P.length + P.length) % P.length], key = ds + "_" + i, cam = cfg.cambios[key];
      out.push({ fecha: ds, i, dow, ini: s[0], fin: s[1], hs: horasTurno(s), noct: s[1] <= s[0], base, portero: cam || base, cambio: !!cam && cam !== base, key });
      n++;
    });
  }
  return out;
}
const turMesRango = (ym) => {
  const [y, m] = ym.split("-").map(Number);
  return [ym + "-01", ym + "-" + String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, "0")];
};
const turnosMes = (ym, cfg = turCfg()) => turnosRango(cfg, ...turMesRango(ym));
const DEF_PAGO = { vh: 6150, seg: { Daniel: 17115, Antonio: 17115, Alberto: 16132 } };
function valorDe(campo, nombre, ym) {
  const T = S.turPriv?.[campo] || {};
  let v = null, k = "";
  for (const m in T) if (m <= ym && m >= k && T[m] && T[m][nombre] != null) {
    k = m;
    v = +T[m][nombre] || 0;
  }
  return v;
}
const tarifaDe = (n, ym) => valorDe("tarifas", n, ym) ?? DEF_PAGO.vh;
const seguroDe = (n, ym) => valorDe("seguros", n, ym) ?? (DEF_PAGO.seg[n] || 0);
const nd = (n) => (+n || 0).toLocaleString("es-AR", { maximumFractionDigits: 2 });
function resumenTurnos(L, ym) {
  const R = {};
  L.forEach((x) => {
    const o = R[x.portero] ||= { n: 0, hs: 0, noct: 0, fin: 0 };
    o.n++;
    o.hs += x.hs;
    if (x.noct) o.noct += x.hs;
    if (x.dow === 0 || x.dow === 6) o.fin += x.hs;
  });
  const orden = [.../* @__PURE__ */ new Set([...turCfg().rotaciones.flatMap((r) => r.porteros), ...Object.keys(R)])].filter((n) => R[n]);
  return orden.map((n) => {
    const vh = tarifaDe(n, ym), seg = seguroDe(n, ym), pago = r2(R[n].hs * vh);
    return { nombre: n, ...R[n], vh, seg, pago, dias: R[n].hs / 8, trans: r2(pago + seg) };
  });
}
function ahoraAR() {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(/* @__PURE__ */ new Date()).map((x) => [x.type, x.value]));
  return { f: `${p.year}-${p.month}-${p.day}`, m: +p.hour * 60 + +p.minute };
}
function estadoPorteria(cfg) {
  const a = ahoraAR(), t0 = tUTC(a.f);
  const it = turnosRango(cfg, fUTC(t0 - DIA_MS), fUTC(t0 + 3 * DIA_MS)).map((x) => {
    const ini = (tUTC(x.fecha) - t0) / 6e4 + x.ini * 60;
    return { ...x, a: ini, b: ini + x.hs * 60 };
  });
  return { a, actual: it.find((x) => x.a <= a.m && a.m < x.b) || null, prox: it.filter((x) => x.a > a.m).sort((p, q) => p.a - q.a)[0] || null, hoy: it.filter((x) => x.fecha === a.f) };
}
function renderPorteria() {
  const box = $("porteria"), chip = $("hero-port-w");
  if (!S.tur || !S.tur.rotaciones.length) {
    box.classList.add("hidden");
    chip.classList.add("hidden");
    return;
  }
  const e = estadoPorteria(S.tur), A = e.a, t0 = tUTC(A.f);
  const cuando = (x) => {
    const d = (tUTC(x.fecha) - t0) / DIA_MS;
    return (d === 0 ? "hoy" : d === 1 ? "mañana" : DIAS[x.dow].toLowerCase()) + " " + hh(x.ini) + ":00";
  };
  const rango = (x) => `${hh(x.ini)}:00 a ${hh(x.fin)}:00`;
  box.classList.remove("hidden");
  chip.classList.remove("hidden");
  $("hero-port").textContent = e.actual ? e.actual.portero : "Fuera de horario";
  const punto = e.actual ? "bg-emerald-400" : "bg-slate-500";
  $("porteria").innerHTML = `
    <div class="flex items-center gap-3">
      <span class="w-11 h-11 rounded-full bg-blue-500/15 text-blue-400 flex items-center justify-center text-lg shrink-0"><i class="fa-solid fa-user-shield"></i></span>
      <div><h2 class="text-[11px] uppercase tracking-wider text-slate-400 flex items-center gap-2"><span class="w-2 h-2 rounded-full ${punto}"></span>${e.actual ? "Portero de turno ahora" : "Portería"}</h2>
        <div class="text-xl font-black text-white leading-tight">${e.actual ? esc(e.actual.portero) : "Fuera del horario de portería"}</div>
        <div class="text-xs text-slate-400">${e.actual ? `Turno de ${rango(e.actual)}` : "No hay portero en este momento"}</div></div>
    </div>
    <div class="text-xs text-slate-300 space-y-1 sm:text-right">
      ${e.prox ? `<div><span class="text-slate-400">Próximo turno:</span> <b class="text-white">${esc(e.prox.portero)}</b> · ${cuando(e.prox)}</div>` : ""}
      ${e.hoy.length ? `<div class="text-slate-400">Hoy: ${e.hoy.map((x) => `<span class="text-slate-200">${esc(x.portero)}</span> ${hh(x.ini)}–${hh(x.fin)}`).join(" · ")}</div>` : ""}
    </div>`;
}
async function turGuardar(fn) {
  const ant = S.tur ? clean(S.tur) : null;
  fn(turEdit());
  try {
    await setDoc(doc(db, "config", "turnos"), clean(S.tur));
  } catch (e) {
    S.tur = ant;
    renderTurnos();
    renderPorteria();
    throw e;
  }
  renderTurnos();
  renderPorteria();
}
async function cargarTurPriv() {
  if (S.turPriv) return;
  let d = {};
  try {
    const s = await getDoc(doc(db, "privado", "tarifas_porteros"));
    if (s.exists()) d = s.data();
  } catch (e) {
    console.error(e);
  }
  S.turPriv = { tarifas: d.tarifas && typeof d.tarifas === "object" ? d.tarifas : {}, seguros: d.seguros && typeof d.seguros === "object" ? d.seguros : {} };
}
function renderTurnos() {
  const box = $("sec-turnos");
  if (!S.isAdmin) {
    box.innerHTML = "";
    return;
  }
  if (S.tab !== "turnos") return;
  if (!S.turPriv) {
    box.innerHTML = '<p class="text-slate-400 text-sm">Cargando…</p>';
    cargarTurPriv().then(renderTurnos);
    return;
  }
  const cfg = turCfg(), ym = S.turMes, L = turnosMes(ym, cfg), R = resumenTurnos(L, ym), publicado = !!(S.tur && S.tur.rotaciones.length);
  const horas = L.reduce((a, x) => a + x.hs, 0), sum = (k) => r2(R.reduce((a, x) => a + x[k], 0));
  const nombres = (x) => {
    const r = rotDe(cfg, x.fecha);
    return [.../* @__PURE__ */ new Set([...r ? r.porteros : [], x.portero])];
  };
  const fila = (x) => `<tr class="${x.dow === 0 || x.dow === 6 ? "bg-emerald-500/10" : ""}">
      <td class="px-3 py-1.5">${fdate(x.fecha)}</td><td class="px-3 py-1.5 text-slate-300">${hh(x.ini)} a ${hh(x.fin)}</td><td class="px-3 py-1.5 text-slate-300">${DIAS[x.dow]}</td>
      <td class="px-3 py-1"><select aria-label="Portero del ${fdate(x.fecha)} ${hh(x.ini)} a ${hh(x.fin)}" data-k="${x.key}" onchange="turCambiar(this.dataset.k,this.value)" class="inp !py-1 !px-2 !w-36 text-xs ${x.cambio ? "!border-amber-400/60" : ""}">${nombres(x).map((n) => `<option value="${esc(n)}" ${n === x.portero ? "selected" : ""}>${esc(n)}</option>`).join("")}</select>
        ${x.cambio ? `<button data-k="${x.key}" onclick="turCambiar(this.dataset.k,'')" title="Volver al turno que corresponde (${esc(x.base)})" aria-label="Volver al turno original" class="ml-1 text-amber-400 hover:text-amber-300 cursor-pointer text-[11px]"><i class="fa-solid fa-rotate-left"></i> cambiado</button>` : ""}</td>
      <td class="px-3 py-1.5 text-right font-semibold">${x.hs}</td></tr>`;
  box.innerHTML = `
  <div class="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
    <div><h2 class="font-display text-2xl font-bold text-white">Turnos de porteros</h2><p class="text-xs text-slate-400">La rotación sigue sola de un mes al otro. Para un cambio puntual, elegí otro portero en la fila.</p></div>
    <div class="flex flex-wrap gap-2">
      <button onclick="turCfgAbrir()" class="btn bg-blue-600 hover:bg-blue-500 text-white"><i class="fa-solid fa-gear"></i> Rotación</button>
      <button onclick="turnosPDF()" class="btn glass-btn"><i class="fa-solid fa-file-pdf"></i> PDF</button>
      <button onclick="turnosCSV()" class="btn glass-btn"><i class="fa-solid fa-file-csv"></i> CSV</button>
      <button onclick="turnosWA()" class="btn bg-emerald-600 hover:bg-emerald-500 text-white"><i class="fa-brands fa-whatsapp"></i> Compartir</button>
    </div>
  </div>
  ${S.tur && S.tur.rotaciones.length && S.tur.rotaciones[0].desde === "2026-12-01" ? `<div class="bg-sky-950/40 border border-sky-400/40 text-sky-200 rounded-xl p-3 text-xs flex flex-wrap items-center justify-between gap-2"><span>Noviembre 2026 todavía no está cargado en la rotación.</span><button onclick="turAgregarNov()" class="btn bg-sky-500 hover:bg-sky-400 text-slate-900">Cargar noviembre</button></div>` : ""}
  ${publicado ? "" : `<div class="bg-amber-950/40 border border-amber-400/40 text-amber-200 rounded-xl p-3 text-xs flex flex-wrap items-center justify-between gap-2"><span>Esta rotación todavía no está guardada: los vecinos no ven al portero de turno hasta que la publiques.</span><button onclick="turGuardar(()=>{})" class="btn bg-amber-500 hover:bg-amber-400 text-slate-900">Publicar rotación</button></div>`}
  <div class="flex items-center justify-center gap-3">
    <button onclick="turMesIr(-1)" aria-label="Mes anterior" class="btn glass-btn !px-3"><i class="fa-solid fa-chevron-left"></i></button>
    <b class="font-display text-lg text-white min-w-[11rem] text-center">${mesTxt(ym)}</b>
    <button onclick="turMesIr(1)" aria-label="Mes siguiente" class="btn glass-btn !px-3"><i class="fa-solid fa-chevron-right"></i></button>
  </div>
  ${L.length ? `
  <div class="glass overflow-hidden">
    <div class="px-4 py-3 border-b border-white/10 flex flex-wrap justify-between gap-2"><h3 class="text-sm font-bold text-blue-400"><i class="fa-solid fa-clock"></i> Liquidación de honorarios · ${mesTxt(ym)}</h3><span class="text-xs text-slate-400">${L.length} turnos · ${horas} horas en el mes</span></div>
    <div class="overflow-x-auto"><table class="w-full text-left text-[13px] whitespace-nowrap"><thead class="bg-slate-950/45 text-slate-300"><tr><th class="px-3 py-2">Portero</th><th class="px-3 py-2 text-right">Horas</th><th class="px-3 py-2 text-right">Días trabajados</th><th class="px-3 py-2 text-right">Valor hora</th><th class="px-3 py-2 text-right">Total</th><th class="px-3 py-2 text-right">Seguros</th><th class="px-3 py-2 text-right">A transferir</th><th class="px-3 py-2"></th></tr></thead>
    <tbody class="divide-y divide-white/10">${R.map((x) => `<tr><td class="px-3 py-2 font-semibold text-white">${esc(x.nombre)}</td><td class="px-3 py-2 text-right font-bold text-blue-300">${x.hs}</td><td class="px-3 py-2 text-right text-slate-300">${nd(x.dias)}</td>
      <td class="px-3 py-1 text-right"><input type="number" min="0" step="0.01" value="${x.vh}" aria-label="Valor por hora de ${esc(x.nombre)}" data-n="${esc(x.nombre)}" onchange="turValor('tarifas',this.dataset.n,this.value)" class="inp !py-1 !px-2 !w-28 text-right text-xs"></td>
      <td class="px-3 py-2 text-right">${$f(x.pago)}</td>
      <td class="px-3 py-1 text-right"><input type="number" min="0" step="0.01" value="${x.seg}" aria-label="Seguro de ${esc(x.nombre)}" data-n="${esc(x.nombre)}" onchange="turValor('seguros',this.dataset.n,this.value)" class="inp !py-1 !px-2 !w-28 text-right text-xs"></td>
      <td class="px-3 py-2 text-right font-bold text-emerald-400">${$f(x.trans)}</td>
      <td class="px-3 py-2 text-right"><button data-n="${esc(x.nombre)}" onclick="turnosPDF(this.dataset.n)" class="btn glass-btn !py-1" title="Detalle de horas para liquidar"><i class="fa-solid fa-file-pdf"></i> Liquidación</button></td></tr>`).join("")}</tbody>
    <tfoot class="bg-slate-950/30 font-bold"><tr><td class="px-3 py-2">Total</td><td class="px-3 py-2 text-right text-blue-300">${horas}</td><td class="px-3 py-2 text-right">${nd(horas / 8)}</td><td></td><td class="px-3 py-2 text-right">${$f(sum("pago"))}</td><td class="px-3 py-2 text-right">${$f(sum("seg"))}</td><td class="px-3 py-2 text-right text-emerald-400">${$f(sum("trans"))}</td><td></td></tr></tfoot></table></div>
    <p class="px-4 py-2 text-[11px] text-slate-400 border-t border-white/10">Días trabajados = horas ÷ 8. Total = horas × valor hora. A transferir = total + seguros. El valor hora y el seguro de un mes rigen también para los siguientes hasta que los cambies. Solo los ve la administración.</p>
  </div>
  <div class="glass overflow-hidden"><div class="overflow-x-auto"><table class="w-full text-left text-[13px] whitespace-nowrap"><thead class="bg-slate-950/45 text-slate-300"><tr><th class="px-3 py-2">Fecha</th><th class="px-3 py-2">Horario</th><th class="px-3 py-2">Día</th><th class="px-3 py-2">Portero</th><th class="px-3 py-2 text-right">Horas</th></tr></thead><tbody class="divide-y divide-white/10">${L.map(fila).join("")}</tbody></table></div></div>` : `<div class="glass p-6 text-center text-sm text-slate-400">No hay una rotación definida para ${mesTxt(ym)}. Tocá “Rotación” y elegí desde qué fecha rige.</div>`}`;
}
async function turAgregarNov() {
  await turGuardar((c) => {
    if (!c.rotaciones.some((r) => r.desde === "2026-11-01")) c.rotaciones.unshift({ desde: "2026-11-01", porteros: ["Daniel", "Alberto", "Antonio"], inicio: 2 });
  });
  S.turMes = "2026-11";
  renderTurnos();
  toast("Noviembre cargado.");
}
const turMesIr = (d) => {
  let [y, m] = S.turMes.split("-").map(Number);
  m += d;
  if (m > 12) {
    m = 1;
    y++;
  }
  if (m < 1) {
    m = 12;
    y--;
  }
  S.turMes = `${y}-${String(m).padStart(2, "0")}`;
  renderTurnos();
};
async function turCambiar(key, nombre) {
  const x = turnosMes(S.turMes).find((y) => y.key === key);
  if (!x) return;
  await turGuardar((c) => {
    if (!nombre || nombre === x.base) delete c.cambios[key];
    else c.cambios[key] = nombre;
  });
  toast(nombre && nombre !== x.base ? `Turno del ${fdate(x.fecha)} (${hh(x.ini)} a ${hh(x.fin)}) pasó a ${nombre}.` : "Volvió el turno que corresponde por rotación.");
}
async function turValor(campo, nombre, v) {
  await cargarTurPriv();
  const T = S.turPriv[campo] ||= {};
  (T[S.turMes] ||= {})[nombre] = Math.max(0, +v || 0);
  await setDoc(doc(db, "privado", "tarifas_porteros"), clean(S.turPriv));
  renderTurnos();
  toast("Guardado.");
}
function turListaRot() {
  const cfg = turCfg();
  $("t-lista").innerHTML = cfg.rotaciones.map((r) => `<div class="flex items-center justify-between gap-2 bg-slate-950/60 border border-white/10 rounded-xl px-3 py-2"><span><b class="text-white">Desde ${fdate(r.desde)}</b> · ${r.porteros.map(esc).join(" → ")} <span class="text-slate-400">(empieza ${esc(r.porteros[r.inicio] || r.porteros[0])})</span></span>
    <span class="shrink-0 flex gap-2"><button data-d="${r.desde}" onclick="turRotEditar(this.dataset.d)" aria-label="Editar" class="text-slate-400 hover:text-blue-400 cursor-pointer"><i class="fa-solid fa-pen"></i></button>${cfg.rotaciones.length > 1 ? `<button data-d="${r.desde}" onclick="turRotQuitar(this.dataset.d)" aria-label="Quitar" class="text-slate-400 hover:text-rose-400 cursor-pointer"><i class="fa-solid fa-trash"></i></button>` : ""}</span></div>`).join("");
}
function turInicioOpc(sel) {
  const P = [...new Set($("t-porteros").value.split(",").map((s) => s.trim()).filter(Boolean))], act = sel ?? $("t-inicio").value;
  $("t-inicio").innerHTML = P.map((n) => `<option value="${esc(n)}" ${n === act ? "selected" : ""}>${esc(n)}</option>`).join("");
}
function turRotEditar(desde) {
  const r = turCfg().rotaciones.find((x) => x.desde === desde);
  if (!r) return;
  $("t-ttl").textContent = "Editar rotación";
  $("t-desde").value = r.desde;
  $("t-porteros").value = r.porteros.join(", ");
  turInicioOpc(r.porteros[r.inicio] || r.porteros[0]);
}
function turCfgAbrir() {
  const r = turCfg().rotaciones[turCfg().rotaciones.length - 1];
  turListaRot();
  $("t-ttl").textContent = "Nueva rotación o cambio de porteros";
  $("t-desde").value = "";
  $("t-porteros").value = r.porteros.join(", ");
  turInicioOpc(r.porteros[0]);
  openModal("m-turnos");
}
async function turGuardarRot() {
  const desde = $("t-desde").value, P = [...new Set($("t-porteros").value.split(",").map((s) => s.trim()).filter(Boolean))], inicio = Math.max(0, P.indexOf($("t-inicio").value));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(desde)) return toast("Elegí desde qué fecha rige.", "error");
  if (!P.length) return toast("Cargá al menos un portero.", "error");
  await turGuardar((c) => {
    c.rotaciones = c.rotaciones.filter((r) => r.desde !== desde).concat({ desde, porteros: P, inicio }).sort((a, b) => a.desde.localeCompare(b.desde));
  });
  turCfgAbrir();
  toast("Rotación guardada.");
}
async function turRotQuitar(desde) {
  if (!await confirmar(`Se quita la rotación que rige desde ${fdate(desde)}. Los meses desde esa fecha se calculan con la rotación anterior.`, { titulo: "¿Quitar rotación?", boton: "Quitar", peligro: true })) return;
  await turGuardar((c) => {
    c.rotaciones = c.rotaciones.filter((r) => r.desde !== desde);
  });
  turListaRot();
  toast("Rotación quitada.");
}
function turnosTexto() {
  const por = {};
  turnosMes(S.turMes).forEach((x) => (por[x.fecha] ||= []).push(x));
  const lin = Object.entries(por).map(([f, a]) => `*${DIAS[a[0].dow].slice(0, 3)} ${f.slice(8)}/${f.slice(5, 7)}*: ` + a.map((x) => `${hh(x.ini)} a ${hh(x.fin)} ${x.portero}`).join(" · "));
  return `🏢 *TORRE AYMARÁ · Turnos de portería*
📅 ${mesTxt(S.turMes)}

${lin.join("\n")}`;
}
function turnosWA() {
  if (!turnosMes(S.turMes).length) return toast("No hay turnos en este mes.", "error");
  window.open("https://wa.me/?text=" + encodeURIComponent(turnosTexto()), "_blank");
}
function turnosCSV() {
  const L = turnosMes(S.turMes);
  if (!L.length) return toast("No hay turnos en este mes.", "error");
  const cel = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`, R = resumenTurnos(L, S.turMes);
  const filas = [["Fecha", "Horario", "Día", "Portero", "Horas"].map(cel).join(";")];
  L.forEach((x) => filas.push([fdate(x.fecha), `${hh(x.ini)} a ${hh(x.fin)}`, DIAS[x.dow], x.portero, x.hs].map((v, i) => i === 4 ? v : cel(v)).join(";")));
  const c = (n) => String(n).replace(".", ",");
  filas.push("", ["Portero", "Horas", "Días trabajados", "Valor hora", "Total", "Seguros", "A transferir"].map(cel).join(";"));
  R.forEach((x) => filas.push([cel(x.nombre), x.hs, c(x.dias), c(x.vh), c(x.pago), c(x.seg), c(x.trans)].join(";")));
  filas.push([cel("Total"), L.reduce((a, x) => a + x.hs, 0), c(L.reduce((a, x) => a + x.hs, 0) / 8), "", c(r2(R.reduce((a, x) => a + x.pago, 0))), c(r2(R.reduce((a, x) => a + x.seg, 0))), c(r2(R.reduce((a, x) => a + x.trans, 0)))].join(";"));
  descargar(`Turnos_Porteria_${S.turMes}.csv`, "text/csv;charset=utf-8", "\uFEFF" + filas.join("\r\n"));
  toast("CSV descargado (abre directo en Excel).");
}
async function turnosPDF(nombre) {
  const ym = S.turMes, L = turnosMes(ym);
  if (!L.length) return toast("No hay turnos en este mes.", "error");
  let J;
  try {
    J = await libPDF();
  } catch (e) {
    return toast(e.message, "error");
  }
  const { jsPDF } = J, d = new jsPDF(), R = resumenTurnos(L, ym), tt = (k) => r2(R.reduce((a, x) => a + x[k], 0));
  let y = 52;
  const nueva = () => {
    if (y + 7 > 284) {
      d.addPage();
      y = 18;
    }
  };
  const fila = (vals, xs2, al2, o = {}) => {
    nueva();
    if (o.fill) {
      d.setFillColor(...o.fill);
      d.rect(14, y - 4.4, 182, 6.2, "F");
    }
    d.setFont("helvetica", o.b ? "bold" : "normal");
    d.setFontSize(o.s || 9);
    d.setTextColor(...o.c || [30, 41, 59]);
    vals.forEach((v, i) => d.text(String(v), xs2[i], y, { align: al2[i] }));
    y += 6;
  };
  const titulo = (t) => {
    nueva();
    y += 3;
    d.setFillColor(241, 245, 249);
    d.rect(14, y - 5, 182, 8, "F");
    d.setFont("helvetica", "bold");
    d.setFontSize(10);
    d.setTextColor(15, 23, 42);
    d.text(t, 18, y + 0.6);
    y += 10;
  };
  d.setFillColor(11, 17, 33);
  d.rect(0, 0, 210, 40, "F");
  d.setTextColor(255);
  d.addImage(LOGO, "JPEG", 160, 6, 36, 22);
  d.setFont("helvetica", "bold");
  d.setFontSize(18);
  d.text("EDIFICIO TORRE AYMARÁ", 14, 17);
  d.setFont("helvetica", "normal");
  d.setFontSize(10);
  d.text("Beethoven 1650 • Posadas, Misiones", 14, 24);
  d.text(nombre ? "LIQUIDACIÓN DE HORAS DE PORTERÍA" : "TURNOS DE PORTERÍA", 14, 31);
  d.text(mesTxt(ym).toUpperCase(), 14, 36.5);
  const verde = [226, 239, 218], gris = [241, 245, 249];
  if (nombre) {
    const mis = L.filter((x) => x.portero === nombre), r = R.find((x) => x.nombre === nombre) || { n: 0, hs: 0, noct: 0, fin: 0, vh: 0, pago: 0, seg: 0, trans: 0, dias: 0 };
    d.setTextColor(30, 41, 59);
    d.setFont("helvetica", "bold");
    d.setFontSize(13);
    d.text(`Portero: ${nombre}`, 14, y);
    y += 10;
    const xs2 = [18, 50, 90, 130, 194], al2 = ["left", "left", "left", "left", "right"];
    fila(["Fecha", "Día", "Horario", "Tipo", "Horas"], xs2, al2, { b: 1, fill: gris });
    mis.forEach((x) => fila([fdate(x.fecha), DIAS[x.dow], `${hh(x.ini)} a ${hh(x.fin)}`, x.noct ? "Nocturno" : "Diurno", x.hs], xs2, al2, { fill: x.dow === 0 || x.dow === 6 ? verde : null }));
    y += 3;
    titulo("RESUMEN DEL MES");
    [["Turnos cumplidos", r.n], ["Horas totales", r.hs], ["Días trabajados (horas ÷ 8)", nd(r.dias)], ["Horas nocturnas", r.noct], ["Horas en sábado y domingo", r.fin], ["Valor por hora", $f(r.vh)], ["Total (horas × valor hora)", $f(r.pago)], ["Seguros", $f(r.seg)]].forEach(([k, v]) => fila([k, v], [18, 194], ["left", "right"]));
    fila(["A TRANSFERIR", $f(r.trans)], [18, 194], ["left", "right"], { b: 1, s: 11, c: [6, 95, 70], fill: [236, 253, 245] });
    y = Math.max(y + 22, 250);
    nueva();
    d.setDrawColor(100, 116, 139);
    d.line(20, y, 90, y);
    d.line(120, y, 190, y);
    d.setFontSize(8.5);
    d.setTextColor(100, 116, 139);
    d.text("Firma y aclaración del portero", 55, y + 5, { align: "center" });
    d.text("Administración", 155, y + 5, { align: "center" });
    d.save(`Horas_${nombre.replace(/[^\w]+/g, "_")}_${ym}.pdf`);
    return;
  }
  titulo("LIQUIDACIÓN DE HONORARIOS");
  const xs1 = [18, 74, 94, 118, 146, 170, 196], al1 = ["left", "right", "right", "right", "right", "right", "right"];
  fila(["Portero", "Horas", "Días", "Valor hora", "Total", "Seguros", "A transferir"], xs1, al1, { b: 1, fill: gris, s: 8.3 });
  R.forEach((x) => fila([x.nombre, x.hs, nd(x.dias), $f(x.vh), $f(x.pago), $f(x.seg), $f(x.trans)], xs1, al1, { s: 8.3 }));
  fila(["Total", R.reduce((a, x) => a + x.hs, 0), nd(R.reduce((a, x) => a + x.hs, 0) / 8), "", $f(tt("pago")), $f(tt("seg")), $f(tt("trans"))], xs1, al1, { b: 1, fill: gris, s: 8.3 });
  titulo("CRONOGRAMA DEL MES");
  const xs = [18, 50, 90, 120, 194], al = ["left", "left", "left", "left", "right"];
  fila(["Fecha", "Día", "Horario", "Portero", "Horas"], xs, al, { b: 1, fill: gris });
  L.forEach((x) => fila([fdate(x.fecha), DIAS[x.dow], `${hh(x.ini)} a ${hh(x.fin)}`, x.portero + (x.cambio ? " *" : ""), x.hs], xs, al, { fill: x.dow === 0 || x.dow === 6 ? verde : null, s: 8.8 }));
  if (L.some((x) => x.cambio)) {
    y += 2;
    d.setFont("helvetica", "italic");
    d.setFontSize(8);
    d.setTextColor(100, 116, 139);
    d.text("* Turno modificado respecto de la rotación.", 18, y);
  }
  d.save(`Turnos_Porteria_${ym}.pdf`);
}
