'use strict';
function shell(t) {
  $("sec-" + t).innerHTML = `
    <div class="flex flex-col sm:flex-row justify-between gap-3">
      <p class="text-xs text-slate-400">Tocá una fila para ver el detalle y descargar el PDF.</p>
      <div class="flex gap-2 w-full sm:w-auto">
      <select id="f-${t}" aria-label="Filtrar por estado" onchange="filtrar('${t}',this.value)" class="hidden bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-blue-500"><option value="">Todos los estados</option><option value="pagado">Pagados</option><option value="parcial">Pago parcial</option><option value="debe">Impagos (Debe)</option><option value="fid">Fideicomiso</option></select>
      <div class="relative w-full sm:w-72"><i class="fa-solid fa-magnifying-glass absolute left-3.5 top-2.5 text-slate-500 text-xs"></i>
        <input id="q-${t}" aria-label="Buscar" placeholder="Buscar unidad..." oninput="buscar('${t}',this.value)" class="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-4 py-2 text-xs focus:outline-none focus:border-blue-500"></div></div>
    </div>
    <div class="glass overflow-hidden">
      <div class="overflow-x-auto"><table class="w-full text-left text-[13px] whitespace-nowrap"><thead id="th-${t}" class="bg-slate-950/45 text-slate-300"></thead><tbody id="tb-${t}" class="divide-y divide-white/10"></tbody></table></div>
      <div class="p-3 bg-slate-950/30 border-t border-white/10 flex justify-between items-center text-xs">
        <span id="pg-${t}" class="text-slate-400"></span>
        <div class="flex gap-2"><button onclick="pagina('${t}',-1)" class="btn bg-slate-800 text-slate-200 !py-1.5">Anterior</button><button onclick="pagina('${t}',1)" class="btn bg-blue-600 text-white !py-1.5">Siguiente</button></div>
      </div>
    </div>`;
}
const norm = (t) => String(t ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const soloAlfa = (t) => norm(t).replace(/[^a-z0-9]/g, "");
function coincide(u, q) {
  const qn = norm(q).trim();
  if (!qn) return true;
  if (norm(ufull(u) + " " + ocup(u)).includes(qn)) return true;
  const qc = soloAlfa(q);
  if (!qc) return false;
  return soloAlfa(uname(u)).startsWith(qc) || soloAlfa(usub(u)).replace(/^cochera/, "").startsWith(qc) || soloAlfa(ufull(u)).startsWith(qc);
}
const claveEstado = (u) => {
  const l = S.liqs[u.id];
  if (u.sinEntregar) return "fid";
  if (!l) return "sin";
  const t = tot(l);
  return t.saldo <= 5e-3 ? "pagado" : t.pagado > 0 ? "parcial" : "debe";
};
function lista(t) {
  const q = S.q[t].toLowerCase(), f = S.isAdmin ? S.f[t] : "";
  return S.units.filter((u) => u.tipo === t && coincide(u, q) && (!f || claveEstado(u) === f));
}
function filtrar(t, v) {
  S.f[t] = v;
  S.page[t] = 1;
  renderTabla(t);
}
function renderTabla(t) {
  const L = lista(t), pages = Math.max(1, Math.ceil(L.length / PS)), A = S.isAdmin, R = A || !!S.res;
  $("f-" + t).classList.toggle("hidden", !A);
  if (!A) S.f[t] = "";
  S.page[t] = Math.min(S.page[t], pages);
  const s = (S.page[t] - 1) * PS, rows = L.slice(s, s + PS);
  const cols = A ? ["Unidad", "m²", "Titular", "Ordinarias", "EMSA/SAMSA", "Extra", "Tasa", "Saldo ant.", "Mora", "Total", "Pagado", "Estado", "WA"] : ["Unidad", "m²", "Titular", "Ordinarias", "EMSA/SAMSA", "Extra", "Tasa", "Total del mes", "Pagado", "Estado"];
  $("th-" + t).innerHTML = `<tr>${cols.map((h) => `<th class="p-3 font-semibold">${h}</th>`).join("")}</tr>`;
  $("tb-" + t).innerHTML = rows.map((u) => {
    const l = S.liqs[u.id], [lb, cl] = A || R && (!l || l._c || u.sinEntregar) ? estado(u, l) : ["—", "bg-slate-800 text-slate-400 border-slate-700"], c = (v) => `<td class="p-3 text-slate-300">${v}</td>`, x = l ? totV(l) : null;
    return `<tr onclick="detalle('${esc(u.id)}')" class="hover:bg-white/10 cursor-pointer">
      <td class="p-3"><div class="font-bold ${t === "depto" ? "text-blue-400" : "text-indigo-400"}">${esc(uname(u))}</div><div class="text-[10px] text-slate-500">${esc(usub(u))}</div></td>${c(u.m2 + " m²")}
      <td class="p-3 text-slate-200 max-w-[200px] truncate">${esc(ocup(u))}</td>
      ${l ? c($f(l.ord)) + c($f(l.serv || 0)) + c($f(l.ext)) + c($f(l.tasa)) + (A ? c($f(l.deudaAnterior || 0)) + c($f(l.recargo || 0)) : "") + `<td class="p-3 font-bold text-white">${$f(x.total)}</td>` + (R ? u.sinEntregar ? c($f(x.total) + ' <span class="text-[10px] text-indigo-300">fideic.</span>') : x.pagado > 0 ? `<td class="p-3 font-semibold text-emerald-400">${$f(x.pagado)}</td>` : c("—") : "") : `<td class="p-3 text-slate-500" colspan="${A ? 8 : 6}">Sin liquidación en este período</td>`}
      ${R ? `<td class="p-3"><span class="px-2.5 py-1 rounded-full text-[10px] font-semibold border ${cl}">${lb}</span></td>` : ""}
      ${A ? `<td class="p-3"><button onclick="event.stopPropagation();waUnidad('${esc(u.id)}')" aria-label="WhatsApp" class="px-2.5 py-1 bg-emerald-600/20 hover:bg-emerald-600 text-emerald-300 hover:text-white rounded-lg cursor-pointer"><i class="fa-brands fa-whatsapp"></i></button></td>` : ""}
    </tr>`;
  }).join("") || `<tr><td class="p-6 text-center text-slate-500" colspan="13">Sin resultados</td></tr>`;
  $("pg-" + t).textContent = L.length ? `Mostrando ${s + 1}-${Math.min(s + PS, L.length)} de ${L.length}` : "";
}
function renderResumen() {
  const p = per(), A = S.isAdmin, box = $("sec-resumen");
  if (!p.id) {
    box.innerHTML = '<p class="text-slate-400 text-sm">Todavía no hay períodos cargados.</p>';
    return;
  }
  const fcard = (n, ico, tone, monto, nro, url) => `<div class="glass p-5 flex flex-col gap-4">
    <div class="flex items-center gap-3"><span class="w-12 h-12 rounded-xl flex items-center justify-center text-xl ${tone}"><i class="fa-solid ${ico}"></i></span>
      <div><div class="text-xs text-slate-400">${n} · ${plabel(p.id)}</div><div class="text-3xl font-black text-white tracking-tight">${$f(monto)}</div></div></div>
    <div class="flex items-center justify-between gap-2 text-xs text-slate-400"><span>Factura N° ${esc(nro || "S/N")}</span>
      ${/^https?:\/\//.test(url || "") ? `<a class="btn bg-blue-600 hover:bg-blue-500 text-white !py-1.5" target="_blank" rel="noopener" href="${esc(url)}"><i class="fa-solid fa-file-invoice"></i> Ver factura</a>` : '<span class="text-slate-500">Factura sin enlace</span>'}</div></div>`;
  const facturas = `<div class="grid grid-cols-1 md:grid-cols-2 gap-4">${fcard("EMSA · energía eléctrica", "fa-bolt", "bg-amber-400/15 text-amber-300", p.emsa, p.nroEmsa, p.urlEmsa)}${fcard("SAMSA · agua", "fa-droplet", "bg-sky-400/15 text-sky-300", p.samsa, p.nroSamsa, p.urlSamsa)}</div>`;
  if (!A) {
    box.innerHTML = facturas;
    return;
  }
  const L = S.units.map((u) => ({ u, l: S.liqs[u.id] })).filter((x) => x.l);
  const sum = (a, f) => r2(a.reduce((n, x) => n + f(x), 0));
  const cobr = L.filter((x) => !x.u.sinEntregar), fidL = L.filter((x) => x.u.sinEntregar);
  const total = sum(cobr, (x) => tot(x.l).total), pagado = sum(cobr, (x) => tot(x.l).pagado);
  const ufs = S.units.filter((u) => u.tipo === "depto"), m2t = ufs.reduce((a, u) => a + u.m2, 0), m2e = ufs.filter((u) => !u.sinEntregar).reduce((a, u) => a + u.m2, 0);
  const pPre = m2t ? m2e / m2t * 100 : 0, pFid = m2t ? 100 - pPre : 0, serv = r2((p.emsa || 0) + (p.samsa || 0)), pe = p.pctEmsaUF ?? 100, servUF = r2((p.emsa || 0) * pe / 100 + (p.samsa || 0)), servUC = r2(serv - servUF);
  const fidCosto = sum(fidL.filter((x) => x.u.tipo === "depto"), (x) => x.l.ord + (x.l.serv || 0) + x.l.ext + x.l.tasa);
  const card = (t, v, sub, cl = "text-white") => `<div class="glass p-5"><span class="text-xs text-slate-400">${t}</span><div class="text-xl font-black ${cl} mt-1">${v}</div><span class="text-xs text-slate-400">${sub}</span></div>`;
  box.innerHTML = facturas + `
    <div class="flex items-center gap-2 text-[11px] text-amber-300/90"><i class="fa-solid fa-eye-slash"></i> Lo que sigue lo ve solo la administración.</div>
    <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
      ${card("Gastos ordinarios del mes", $f(p.presupuestoOrd), "Se reparte por m² totales entre todas las UF", "text-emerald-400")}
      ${card("EMSA + SAMSA", $f(serv), `UF ${$f(servUF)} (${pct(pe)} de EMSA + SAMSA) · cocheras ${$f(servUC)}`)}
      ${card("Tasa municipal", $f((p.tasaUF || 0) + (p.tasaCoch || 0)), `UF ${$f(p.tasaUF || 0)} · cocheras ${$f(p.tasaCoch || 0)}`)}
    </div>
    <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
      ${card("A cobrar (unidades entregadas)", $f(total), "Incluye saldo anterior y mora")}
      ${card("Cobrado", $f(pagado), total ? (pagado / total * 100).toFixed(1) + "% del total" : "", "text-emerald-400")}
      ${card("Saldo pendiente", $f(r2(total - pagado)), "", "text-amber-400")}
    </div>
    <div class="bg-indigo-950/40 border border-indigo-500/30 rounded-2xl p-5 text-sm space-y-2">
      <div><b class="text-indigo-300">Reparto entre pre-consorcio y fideicomiso</b> <span class="text-xs text-slate-400">(se calcula solo, por m² totales de las UF)</span></div>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        <div class="bg-slate-950/50 border border-white/10 rounded-xl p-3">Pre-consorcio: propietarios de ${ufs.filter((u) => !u.sinEntregar).length} unidades entregadas<br><b class="text-base text-white">${pct(pPre)}</b> · ${m2e.toLocaleString("es-AR", { maximumFractionDigits: 2 })} de ${m2t.toLocaleString("es-AR", { maximumFractionDigits: 2 })} m²<br>EMSA + SAMSA: <b>${$f(servUF * pPre / 100)}</b></div>
        <div class="bg-slate-950/50 border border-white/10 rounded-xl p-3">Fideicomiso: ${ufs.filter((u) => u.sinEntregar).length} unidades sin entregar y Amenities<br><b class="text-base text-white">${pct(pFid)}</b> · ${(m2t - m2e).toLocaleString("es-AR", { maximumFractionDigits: 2 })} m²<br>EMSA + SAMSA: <b>${$f(servUF * pFid / 100)}</b> · Total del período a su cargo: <b>${$f(fidCosto)}</b></div>
      </div>
    </div>`;
}
function renderAll() {
  const p = per(), A = S.isAdmin;
  $("aviso").textContent = S.gen.aviso || "Sin avisos.";
  $("b-banco").textContent = BANCO.banco;
  $("b-cbu").textContent = BANCO.cbu;
  $("b-alias").textContent = BANCO.alias;
  $("b-cuit").textContent = BANCO.cuit;
  $("h-venc").textContent = fdate(p.vencimiento);
  $("hero-venc").textContent = fdate(p.vencimiento);
  $("hero-per").textContent = plabel(S.pid);
  aplicarFondo();
  $("sel-periodo").innerHTML = S.periodos.map((x) => `<option value="${esc(x.id)}" ${x.id === S.pid ? "selected" : ""}>${plabel(x.id)}</option>`).join("") || "<option>—</option>";
  $("mora-info").textContent = p.id ? `Pagos después del vencimiento: +${p.recargo1}% el mes siguiente si se paga dentro del mes del vencimiento, +${p.recargo2}% si se paga en el mes posterior.` : "";
  $("lbl-resumen").textContent = A ? "Resumen y facturas" : "Facturas EMSA / SAMSA";
  $("n-depto").textContent = S.units.filter((u) => u.tipo === "depto").length;
  $("n-cochera").textContent = S.units.filter((u) => u.tipo === "cochera").length;
  $("role").textContent = A ? "Administrador" : S.res && S.units.length ? "Residente · " + uname(S.units.find((u) => u.tipo === "depto") || S.units[0]) : "Residente";
  $("role").className = "px-3 py-1.5 rounded-full text-xs " + (A ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" : "bg-slate-800 text-slate-300");
  $("btn-admin").innerHTML = S.user ? '<i class="fa-solid fa-gear"></i> Gestión' : '<i class="fa-solid fa-lock"></i> Ingresar';
  $("btn-out").classList.toggle("hidden", !S.user);
  const pedir = !A && !S.res, sinVer = !A && (!S.res || !S.units.length), sol = S.solic, ap = !!S.res && S.units.length > 0;
  $("btn-admin").classList.toggle("hidden", !!S.res);
  $("acceso-card").classList.toggle("hidden", !pedir);
  $("quejas-card").classList.toggle("hidden", !ap);
  $("tabs").classList.toggle("hidden", sinVer);
  const pend = !!S.res && !S.units.length;
  $("pend-card").classList.toggle("hidden", !pend);
  if (pend) {
    const e = sol && sol.estado;
    $("pend-ttl").innerHTML = '<i class="fa-solid fa-hourglass-half"></i> ' + (!sol ? "Falta pedir acceso a tus unidades" : e === "rechazada" ? "Tu pedido no fue aprobado" : "Tu pedido está en revisión");
    $("pend-txt").textContent = !sol ? "Ya tenés tu cuenta. Indicá qué unidades te corresponden para que la administración te habilite." : e === "rechazada" ? "Hablá con la administración o volvé a pedirlo corrigiendo los datos." : "La administración lo revisa. Cuando te aprueben, tocá “Actualizar” o volvé a entrar: vas a ver solo tus unidades.";
    $("pend-btn").classList.toggle("hidden", !!sol && e === "pendiente");
  }
  if ((S.tab === "balance" || S.tab === "turnos") && !A) S.tab = "depto";
  renderPorteria();
  renderTabla("depto");
  renderTabla("cochera");
  renderResumen();
  renderBalance();
  tab(S.tab);
}
function tab(t) {
  if ((t === "balance" || t === "turnos" || t === "quejas") && !S.isAdmin) t = "depto";
  S.tab = t;
  ["depto", "cochera", "resumen", "balance", "turnos", "quejas"].forEach((x) => $("sec-" + x).classList.toggle("hidden", x !== t));
  if (!S.isAdmin && (!S.res || !S.units.length)) ["depto", "cochera", "resumen", "balance", "turnos", "quejas"].forEach((x) => $("sec-" + x).classList.add("hidden"));
  $("tab-balance").classList.toggle("hidden", !S.isAdmin);
  $("tab-turnos").classList.toggle("hidden", !S.isAdmin);
  $("tab-quejas").classList.toggle("hidden", !S.isAdmin);
  document.querySelectorAll("#tabs button").forEach((b) => {
    b.classList.toggle("on", b.dataset.t === t);
    b.setAttribute("aria-current", b.dataset.t === t ? "page" : "false");
  });
  if (t === "turnos") renderTurnos();
  if (t === "quejas") renderQuejas();
}
function buscar(t, v) {
  S.q[t] = v;
  clearTimeout(buscar.h);
  buscar.h = setTimeout(() => {
    S.page[t] = 1;
    renderTabla(t);
  }, 140);
}
function pagina(t, d) {
  S.page[t] = Math.max(1, S.page[t] + d);
  renderTabla(t);
}
