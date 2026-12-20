'use strict';
const RUBROS = {
  emsa: ["Servicio EMSA (energía)", "fa-bolt", "#e3c27a"],
  samsa: ["Servicio SAMSA (agua)", "fa-droplet", "#5fd0e0"],
  pers: ["Personal: portería y limpieza", "fa-user-gear", "#7cc4ff"],
  mant: ["Mantenimiento y reparaciones", "fa-screwdriver-wrench", "#6ee7b7"],
  adm: ["Administración y gestión", "fa-briefcase", "#c4b5fd"],
  banc: ["Bancarios e impuestos", "fa-landmark", "#fda4af"],
  tasa: ["Tasa municipal (TGI)", "fa-city", "#fdba74"],
  ins: ["Insumos y limpieza", "fa-spray-can-sparkles", "#5eead4"],
  tel: ["Telefonía e internet", "fa-phone", "#93c5fd"],
  seg: ["Seguridad y seguros", "fa-shield-halved", "#f9a8d4"],
  otro: ["Otros", "fa-ellipsis", "#94a3b8"]
};
const CONCEPTOS = [
  ["Pago servicios SAMSA", "samsa"],
  ["Pago servicios EMSA", "emsa"],
  ["Débitos del banco por comisiones (incluye IVA)", "banc"],
  ["Servicios de portería / limpieza / mantenimiento - Antonio", "pers"],
  ["Servicios de portería / limpieza / mantenimiento - Daniel", "pers"],
  ["Servicios de portería / limpieza / mantenimiento - Alberto", "pers"],
  ["Mantenimiento de ascensores - Gómez Itatí Argentino", "mant"],
  ["Logística, gestiones y administración", "adm"],
  ["Impuesto s/ créditos Ley 25.413", "banc"],
  ["Impuesto s/ débitos Ley 25.413", "banc"],
  ["Impuesto sobre los ingresos brutos", "banc"],
  ["Pago tasa general de inmuebles - Municipalidad de Posadas", "tasa"],
  ["Perfumantes, desodorantes e insumos de limpieza para portería", "ins"],
  ["Línea telefónica: portero / internet", "tel"],
  ["Elementos para fumigación", "ins"],
  ["Cinta de peligro para demarcar obras en fachada", "ins"],
  ["Mantenimiento de bombas de agua (mano de obra y materiales)", "mant"],
  ["Artefactos de luminaria y luces de emergencia (pasillos y escaleras)", "mant"],
  ["Pilas para perfumantes de portería", "ins"],
  ["Cinta aisladora para portería", "ins"],
  ["Nuevos controles para cocheras PA y PB", "mant"],
  ["Trabajos en sala de tanques", "mant"]
];
const rubroDe = (g) => {
  const r = g.rubro || "otro";
  return r === "serv" ? /samsa/i.test(g.concepto || "") ? "samsa" : "emsa" : r;
};
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const balDoc = (pid) => {
  const b = S.priv["balance_" + pid];
  return { gastos: b?.gastos || [], otros: b?.otros || [] };
};
const balCfg = () => ({ saldoInicial: 0, desde: "", ...S.priv.balance_config || {} });
const sumM = (a) => r2(a.reduce((n, x) => n + (+x.monto || 0), 0));
const compacto = (n) => Math.abs(n) >= 1e6 ? (n / 1e6).toLocaleString("es-AR", { maximumFractionDigits: 2 }) + " M" : Math.abs(n) >= 1e3 ? (n / 1e3).toLocaleString("es-AR", { maximumFractionDigits: 0 }) + " mil" : String(Math.round(n));
async function saveBal(pid, b) {
  await setDoc(doc(db, "privado", "balance_" + pid), clean(b));
  S.priv["balance_" + pid] = clean(b);
}
function ingresosDe(liqs) {
  const r = { ordUF: 0, ordUC: 0, tasaUF: 0, tasaUC: 0, serv: 0, servUF: 0, servUC: 0, extUF: 0, extUC: 0, cobUF: 0, cobUC: 0, pend: 0, fidFact: 0, nPagan: 0 };
  S.units.forEach((u) => {
    const l = liqs[u.id];
    if (!l) return;
    const d = u.tipo === "depto";
    if (u.sinEntregar) {
      r.fidFact += l.ord + (l.serv || 0) + l.ext + l.tasa;
      return;
    }
    const t = tot(l);
    r.pend += Math.max(0, t.saldo);
    if (!(l.pagos || []).length) return;
    r.nPagan++;
    r[d ? "cobUF" : "cobUC"] += t.pagado;
    if (l.debe) return;
    r[d ? "ordUF" : "ordUC"] += l.ord;
    r[d ? "tasaUF" : "tasaUC"] += l.tasa;
    r.serv += l.serv || 0;
    r[d ? "servUF" : "servUC"] += l.serv || 0;
    r[d ? "extUF" : "extUC"] += l.ext;
  });
  Object.keys(r).forEach((k) => r[k] = r2(r[k]));
  r.fact = r2(r.ordUF + r.ordUC + r.tasaUF + r.tasaUC + r.serv + r.extUF + r.extUC);
  r.moraUF = r2(r.cobUF - (r.ordUF + r.tasaUF + r.servUF + r.extUF));
  r.moraUC = r2(r.cobUC - (r.ordUC + r.tasaUC + r.servUC + r.extUC));
  r.cobrado = r2(r.cobUF + r.cobUC);
  r.gastosComunes = r2(r.ordUF + r.ordUC + r.tasaUF + r.tasaUC + r.serv);
  r.extra = r2(r.extUF + r.extUC);
  return r;
}
const ingFor = (pid) => pid === S.pid ? ingresosDe(S.liqs) : S.hist[pid] || null;
function balanceDe(pid) {
  const ing = ingFor(pid), b = balDoc(pid);
  const gOrd = sumM(b.gastos.filter((g) => g.tipo !== "ext")), gExt = sumM(b.gastos.filter((g) => g.tipo === "ext")), otros = sumM(b.otros), gast = r2(gOrd + gExt);
  const ingTot = ing ? r2(ing.cobrado + otros) : null;
  return { ing, b, gOrd, gExt, gast, otros, ingTot, res: ing ? r2(ingTot - gast) : null };
}
function saldoCaja(pid) {
  const c = balCfg();
  let s = +c.saldoInicial || 0;
  for (const id of S.periodos.map((p) => p.id).filter((id2) => id2 <= pid && (!c.desde || id2 >= c.desde)).sort()) {
    const x = balanceDe(id);
    if (x.res == null) return null;
    s += x.res;
  }
  return r2(s);
}
function donut(items, total, centro) {
  let off = 25;
  const arcs = items.filter((i) => i.v > 0).map((i) => {
    const p = i.v / total * 100, a = `<circle r="15.9155" cx="21" cy="21" fill="none" stroke="${i.c}" stroke-width="5" stroke-dasharray="${p.toFixed(3)} ${(100 - p).toFixed(3)}" stroke-dashoffset="${off.toFixed(3)}"><title>${esc(i.n)}: ${$f(i.v)} (${p.toFixed(1)}%)</title></circle>`;
    off -= p;
    return a;
  }).join("");
  return `<svg viewBox="0 0 42 42" class="w-44 h-44 shrink-0" role="img" aria-label="Distribución de gastos por rubro"><circle r="15.9155" cx="21" cy="21" fill="none" stroke="rgba(255,255,255,.07)" stroke-width="5"/>${arcs}
    <text x="21" y="20" text-anchor="middle" fill="#8693b0" font-size="2.6">Gastos</text><text x="21" y="24.4" text-anchor="middle" fill="#fff" font-size="4" font-weight="800">${centro}</text></svg>`;
}
function barras(rows) {
  const W = 760, H = 230, pb = 28, pt = 16, max = Math.max(1, ...rows.flatMap((r) => [r.a, r.b])), bw = Math.min(W / rows.length, 110), x0 = (W - bw * rows.length) / 2, hh = H - pb - pt;
  const g = rows.map((r, i) => {
    const x = x0 + i * bw, h1 = Math.max(0, r.a / max * hh), h2 = Math.max(0, r.b / max * hh);
    return `<rect x="${x + bw * 0.14}" y="${H - pb - h1}" width="${bw * 0.33}" height="${h1}" rx="3" fill="#34d399"><title>${r.l} · Ingresos: ${$f(r.a)}</title></rect>
      <rect x="${x + bw * 0.53}" y="${H - pb - h2}" width="${bw * 0.33}" height="${h2}" rx="3" fill="#fb7185"><title>${r.l} · Gastos: ${$f(r.b)}</title></rect>
      <text x="${x + bw / 2}" y="${H - 9}" text-anchor="middle" font-size="10" fill="#8693b0">${r.l}</text>`;
  }).join("");
  return `<svg viewBox="0 0 ${W} ${H}" class="w-full" role="img" aria-label="Ingresos y gastos por período"><line x1="0" x2="${W}" y1="${H - pb}" y2="${H - pb}" stroke="rgba(255,255,255,.12)"/>${g}</svg>`;
}
function animarKPIs(root) {
  const quieto = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  root.querySelectorAll("[data-count]").forEach((el) => {
    const to = +el.dataset.count, key = el.dataset.k;
    if (quieto || S.kpi[key] === to) {
      el.textContent = $f(to);
      S.kpi[key] = to;
      return;
    }
    S.kpi[key] = to;
    const t0 = performance.now();
    const step = (t) => {
      const k = Math.min(1, (t - t0) / 700);
      el.textContent = $f(to * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}
function renderBalance() {
  const box = $("sec-balance");
  if (!S.isAdmin) {
    box.innerHTML = "";
    return;
  }
  if (!S.pid) {
    box.innerHTML = '<p class="text-slate-400 text-sm">Primero generá un período para poder llevar su balance.</p>';
    return;
  }
  const x = balanceDe(S.pid), ing = x.ing, b = x.b, cfg = balCfg(), saldo = saldoCaja(S.pid);
  const kpi = (k, t, v, sub, tone, ico) => `<div class="glass p-4 relative overflow-hidden"><i class="fa-solid ${ico} absolute -right-2 -bottom-3 text-6xl opacity-[.07]"></i><span class="text-[11px] uppercase tracking-wider text-slate-400">${t}</span>
    <div class="text-[17px] sm:text-2xl whitespace-nowrap font-black mt-1 ${tone}" data-k="${k}" data-count="${v}">${$f(v)}</div><span class="text-[11px] text-slate-400">${sub}</span></div>`;
  const tono = (v) => v >= 0 ? "text-emerald-400" : "text-rose-400";
  const filas = [["Expensas comunes · unidades funcionales", ing.ordUF], ["Expensas comunes · cocheras", ing.ordUC], ["Tasa municipal · unidades funcionales", ing.tasaUF], ["Tasa municipal · cocheras", ing.tasaUC], ["EMSA + SAMSA · unidades funcionales", ing.servUF], ["EMSA · cocheras", ing.servUC], ["Extraordinarias · unidades funcionales", ing.extUF], ["Extraordinarias · cocheras", ing.extUC]];
  const porRubro = Object.keys(RUBROS).map((k) => ({ k, n: RUBROS[k][0], c: RUBROS[k][2], v: sumM(b.gastos.filter((g) => rubroDe(g) === k)) })).filter((r) => r.v > 0).sort((a, c) => c.v - a.v);
  const ejec = (real, rec) => rec > 0 ? Math.round(real / rec * 100) : 0;
  const barra = (t, real, rec) => {
    const p = ejec(real, rec), cl = p > 100 ? "bg-rose-500" : p > 85 ? "bg-amber-400" : "bg-emerald-500";
    return `<div class="space-y-1.5"><div class="flex justify-between text-xs"><span class="text-slate-300">${t}</span><b class="${p > 100 ? "text-rose-400" : "text-slate-200"}">${p}%</b></div>
    <div class="h-2.5 rounded-full bg-white/5 overflow-hidden"><div class="h-full rounded-full ${cl}" style="width:${Math.min(100, p)}%"></div></div>
    <div class="flex justify-between text-[11px] text-slate-400"><span>Gastado ${$f(real)}</span><span>Cobrado ${$f(rec)}</span></div></div>`;
  };
  const q = S.bf.q.toLowerCase();
  const G = b.gastos.filter((g) => (!S.bf.rubro || rubroDe(g) === S.bf.rubro) && (!q || (g.concepto + " " + (g.comp || "")).toLowerCase().includes(q)));
  if (S.bf.orden === "fecha") G.sort((a, c) => (c.fecha || "").localeCompare(a.fecha || ""));
  else G.reverse();
  const hist = S.periodos.every((p) => ingFor(p.id));
  const evo = [...S.periodos].sort((a, c) => a.id.localeCompare(c.id)).map((p) => ({ id: p.id, x: balanceDe(p.id), s: saldoCaja(p.id) }));
  box.innerHTML = `
  <div class="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
    <div><h2 class="font-display text-2xl font-bold text-white">Balance y control de gastos</h2><p class="text-xs text-slate-400">Período <b class="text-blue-400">${plabel(S.pid)}</b> · Solo visible para la administración</p></div>
    <div class="flex flex-wrap gap-2">
      <button onclick="abrirGasto()" class="btn bg-blue-600 hover:bg-blue-500 text-white"><i class="fa-solid fa-plus"></i> Registrar gasto</button>
      <button onclick="abrirOtro()" class="btn bg-emerald-600 hover:bg-emerald-500 text-white"><i class="fa-solid fa-coins"></i> Otro ingreso</button>
      <button onclick="importarServicios()" class="btn glass-btn"><i class="fa-solid fa-bolt"></i> Traer EMSA/SAMSA</button>
      <button onclick="copiarMesAnterior()" class="btn glass-btn"><i class="fa-solid fa-copy"></i> Copiar mes anterior</button>
      <button onclick="balancePDF()" class="btn glass-btn"><i class="fa-solid fa-file-pdf"></i> PDF</button>
      <button onclick="gastosCSV()" class="btn glass-btn"><i class="fa-solid fa-file-csv"></i> CSV</button>
    </div>
  </div>

  <div class="grid grid-cols-2 xl:grid-cols-5 gap-3">
    ${kpi("i1", "Total ingresos", x.ingTot, "Expensas cobradas + otros ingresos", "text-emerald-400", "fa-arrow-trend-up")}
    ${kpi("i3", "Gastos", x.gast, `${b.gastos.length} movimientos`, "text-rose-400", "fa-receipt")}
    ${kpi("i4", "Ingresos menos egresos", x.res, "Resultado del mes, como el libro", tono(x.res), "fa-scale-balanced")}
    ${saldo == null ? `<div class="glass p-4 flex flex-col justify-between"><span class="text-[11px] uppercase tracking-wider text-slate-400">Saldo en caja</span><button onclick="cargarEvolucion()" class="btn bg-blue-600 hover:bg-blue-500 text-white mt-2">Calcular</button><span class="text-[11px] text-slate-400 mt-1">Necesita leer todos los períodos</span></div>` : kpi("i5", "Saldo en caja", saldo, cfg.desde ? `Acumulado desde ${plabel(cfg.desde)}` : "Acumulado de todos los períodos", saldo >= 0 ? "text-blue-400" : "text-rose-400", "fa-vault")}
    ${kpi("i6", "Pendiente de cobro", ing.pend, `${ing.nPagan} unidades con pago registrado`, "text-amber-300", "fa-hourglass-half")}
  </div>

  <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
    <div class="glass p-5 space-y-3">
      <h3 class="text-sm font-bold text-blue-400"><i class="fa-solid fa-arrow-down-long"></i> Ingresos por expensas</h3>
      <div class="text-xs divide-y divide-white/5">
        ${filas.map(([n, v]) => `<div class="flex justify-between py-1.5"><span class="text-slate-300">${n}</span><b class="text-slate-100">${$f(v)}</b></div>`).join("")}
        <div class="flex justify-between py-2"><span class="font-bold text-white">Ingreso por expensas UF y UC</span><b class="text-white">${$f(ing.fact)}</b></div>
        <div class="flex justify-between py-1.5"><span class="text-slate-300">Intereses por mora UF + expensa vencida del mes en curso</span><b>${$f(ing.moraUF)}</b></div>
        <div class="flex justify-between py-1.5"><span class="text-slate-300">Intereses por mora UC + expensa vencida del mes en curso</span><b>${$f(ing.moraUC)}</b></div>
        ${b.otros.map((o) => `<div class="flex justify-between items-center py-1.5 gap-2"><span class="text-slate-300 truncate">${esc(o.concepto)}</span><span class="flex items-center gap-2 shrink-0"><b>${$f(o.monto)}</b><button onclick="abrirOtro('${o.id}')" aria-label="Editar" class="text-slate-500 hover:text-blue-400 cursor-pointer"><i class="fa-solid fa-pen"></i></button><button onclick="borrarOtro('${o.id}')" aria-label="Quitar" class="text-slate-500 hover:text-rose-400 cursor-pointer"><i class="fa-solid fa-trash"></i></button></span></div>`).join("")}
        <div class="flex justify-between py-2"><span class="font-bold text-white">Total expensas + otros ingresos</span><b class="text-emerald-400">${$f(x.ingTot)}</b></div>
      </div>
      <p class="text-[11px] text-slate-400">Como en el libro, solo se cuentan las unidades que ya registraron un pago. Unidades sin entregar (a cargo del fideicomiso): <span class="text-indigo-300">${$f(ing.fidFact)}</span>, no se cuentan como ingreso.</p>
    </div>

    <div class="glass p-5 space-y-3">
      <h3 class="text-sm font-bold text-blue-400"><i class="fa-solid fa-chart-pie"></i> Gastos por rubro</h3>
      ${porRubro.length ? `<div class="flex flex-col sm:flex-row items-center gap-5">${donut(porRubro, x.gast, compacto(x.gast))}
        <div class="w-full text-xs space-y-1.5">${porRubro.map((r) => `<div class="flex items-center gap-2"><span class="w-2.5 h-2.5 rounded-sm shrink-0" style="background:${r.c}"></span><span class="flex-1 text-slate-300 truncate">${r.n}</span><b class="text-slate-100">${$f(r.v)}</b><span class="w-10 text-right text-slate-500">${(r.v / x.gast * 100).toFixed(0)}%</span></div>`).join("")}</div></div>` : '<p class="text-xs text-slate-400 py-8 text-center">Todavía no hay gastos cargados en este período.<br>Usá “Traer EMSA/SAMSA” o “Registrar gasto”.</p>'}
    </div>
  </div>

  <div class="glass p-5 space-y-4">
    <h3 class="text-sm font-bold text-blue-400"><i class="fa-solid fa-gauge-high"></i> Control presupuestario del período</h3>
    <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
      ${barra("Gastos comunes vs. expensas comunes cobradas (ordinarias, tasa y servicios)", x.gOrd, ing.gastosComunes)}
      ${barra("Gastos extraordinarios vs. extraordinarias cobradas", x.gExt, ing.extra)}
    </div>
  </div>

  <div class="glass overflow-hidden">
    <div class="p-4 flex flex-col md:flex-row gap-3 justify-between md:items-center border-b border-white/5">
      <h3 class="text-sm font-bold text-blue-400"><i class="fa-solid fa-list-check"></i> Detalle de gastos <span class="text-slate-500 font-normal">(${G.length}${G.length !== b.gastos.length ? " de " + b.gastos.length : ""})</span></h3>
      <div class="flex gap-2">
        <select aria-label="Filtrar por rubro" onchange="S.bf.rubro=this.value;renderBalance()" class="inp !w-auto"><option value="">Todos los rubros</option>${Object.entries(RUBROS).map(([k, r]) => `<option value="${k}" ${S.bf.rubro === k ? "selected" : ""}>${r[0]}</option>`).join("")}</select>
        <select aria-label="Ordenar gastos" onchange="S.bf.orden=this.value;renderBalance()" class="inp !w-auto"><option value="carga" ${S.bf.orden !== "fecha" ? "selected" : ""}>Último cargado primero</option><option value="fecha" ${S.bf.orden === "fecha" ? "selected" : ""}>Por fecha (nuevos primero)</option></select>
        <input aria-label="Buscar gasto" placeholder="Buscar…" value="${esc(S.bf.q)}" oninput="S.bf.q=this.value;clearTimeout(S.bt);S.bt=setTimeout(()=>{renderBalance();const e=$('bq');e&&(e.focus(),e.setSelectionRange(1e3,1e3))},250)" id="bq" class="inp !w-40">
      </div>
    </div>
    <div class="overflow-x-auto"><table class="w-full text-left text-xs">
      <thead class="bg-white/[.03] text-slate-400"><tr><th class="p-3">Fecha</th><th class="p-3">Rubro</th><th class="p-3">Concepto</th><th class="p-3">Comprobante</th><th class="p-3">Tipo</th><th class="p-3 text-right">Importe</th><th class="p-3"></th></tr></thead>
      <tbody class="divide-y divide-white/5">${G.map((g) => {
    const r = RUBROS[rubroDe(g)] || RUBROS.otro;
    return `<tr class="hover:bg-white/[.03]">
        <td class="p-3 text-slate-400 whitespace-nowrap">${fdate(g.fecha)}</td>
        <td class="p-3 whitespace-nowrap"><span class="inline-flex items-center gap-1.5 px-2 py-1 rounded-full border border-white/10 text-[10px]" style="color:${r[2]}"><i class="fa-solid ${r[1]}"></i>${r[0]}</span></td>
        <td class="p-3 text-slate-200 min-w-[220px]">${esc(g.concepto)}</td><td class="p-3 text-slate-400">${esc(g.comp || "—")}${g.url ? ` <a href="${esc(g.url)}" target="_blank" rel="noopener" aria-label="Ver factura" class="text-blue-400 hover:text-blue-300"><i class="fa-solid fa-file-invoice"></i></a>` : ""}</td>
        <td class="p-3"><span class="text-[10px] ${g.tipo === "ext" ? "text-amber-300" : "text-slate-400"}">${g.tipo === "ext" ? "Extraordinario" : "Común"}</span></td>
        <td class="p-3 text-right font-bold text-white whitespace-nowrap">${$f(g.monto)}</td>
        <td class="p-3 whitespace-nowrap text-right"><button onclick="abrirGasto('${g.id}')" aria-label="Editar gasto" class="px-2 text-slate-500 hover:text-blue-400 cursor-pointer"><i class="fa-solid fa-pen"></i></button><button onclick="borrarGasto('${g.id}')" aria-label="Eliminar gasto" class="px-2 text-slate-500 hover:text-rose-400 cursor-pointer"><i class="fa-solid fa-trash"></i></button></td></tr>`;
  }).join("") || '<tr><td colspan="7" class="p-8 text-center text-slate-500">Sin gastos para mostrar.</td></tr>'}</tbody>
      ${G.length ? `<tfoot><tr class="bg-white/[.03]"><td colspan="5" class="p-3 font-bold text-slate-300">Total ${G.length !== b.gastos.length ? "filtrado" : "del período"}</td><td class="p-3 text-right font-black text-white">${$f(sumM(G))}</td><td></td></tr></tfoot>` : ""}
    </table></div>
  </div>

  <div class="glass p-5 space-y-4">
    <div class="flex flex-col md:flex-row justify-between gap-3 md:items-center">
      <h3 class="text-sm font-bold text-blue-400"><i class="fa-solid fa-chart-column"></i> Evolución y saldo en caja</h3>
      ${hist ? "" : `<button onclick="cargarEvolucion()" class="btn bg-blue-600 hover:bg-blue-500 text-white"><i class="fa-solid fa-rotate"></i> Cargar todos los períodos</button>`}
    </div>
    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end text-xs">
      <div><label class="lbl" for="bc-saldo">Saldo inicial de caja ($)</label><input id="bc-saldo" type="number" step="0.01" value="${cfg.saldoInicial || ""}" class="inp" placeholder="Ej.: 6749203.70"></div>
      <div><label class="lbl" for="bc-desde">Se cuenta desde el mes</label><input id="bc-desde" type="month" value="${esc(cfg.desde || "")}" class="inp"></div>
      <button onclick="guardarCajaCfg()" class="btn glass-btn">Guardar saldo inicial</button>
    </div>
    ${hist ? `${barras(evo.map((e) => ({ l: plabel(e.id), a: e.x.ingTot, b: e.x.gast })))}
      <div class="flex gap-4 text-[11px] text-slate-400"><span><i class="fa-solid fa-square text-emerald-400"></i> Ingresos en caja</span><span><i class="fa-solid fa-square text-rose-400"></i> Gastos</span></div>
      <div class="overflow-x-auto"><table class="w-full text-xs text-left whitespace-nowrap"><thead class="text-slate-400"><tr><th class="py-2 pr-3">Período</th><th class="pr-3 text-right">Ingreso por expensas</th><th class="pr-3 text-right">Mora y vencidas</th><th class="pr-3 text-right">Otros ingresos</th><th class="pr-3 text-right">Total ingresos</th><th class="pr-3 text-right">Gastos</th><th class="pr-3 text-right">Ingresos − egresos</th><th class="text-right">Saldo en caja</th></tr></thead>
      <tbody class="divide-y divide-white/5">${[...evo].reverse().map((e) => `<tr><td class="py-2 pr-3 font-bold text-slate-200">${plabel(e.id)}</td><td class="pr-3 text-right">${$f(e.x.ing.fact)}</td><td class="pr-3 text-right">${$f(r2(e.x.ing.moraUF + e.x.ing.moraUC))}</td><td class="pr-3 text-right">${$f(e.x.otros)}</td><td class="pr-3 text-right font-semibold text-slate-100">${$f(e.x.ingTot)}</td><td class="pr-3 text-right">${$f(e.x.gast)}</td><td class="pr-3 text-right ${tono(e.x.res)}">${$f(e.x.res)}</td><td class="text-right font-bold ${e.s != null && e.s < 0 ? "text-rose-400" : "text-blue-400"}">${e.s == null ? "—" : $f(e.s)}</td></tr>`).join("")}</tbody></table></div>` : '<p class="text-xs text-slate-400">Cargá todos los períodos para ver la evolución mensual y el saldo en caja acumulado (lee las liquidaciones una sola vez por sesión).</p>'}
  </div>`;
  animarKPIs(box);
}
async function cargarEvolucion() {
  await Promise.all(S.periodos.filter((p) => p.id !== S.pid).map(async (p) => {
    S.hist[p.id] = ingresosDe(await leerLiqs(p.id));
  }));
  renderBalance();
  toast("Períodos cargados.");
}
async function guardarCajaCfg() {
  const c = { saldoInicial: r2(parseFloat($("bc-saldo").value) || 0), desde: $("bc-desde").value || "" };
  await setDoc(doc(db, "privado", "balance_config"), c);
  S.priv.balance_config = c;
  renderBalance();
  toast("Saldo inicial guardado.");
}
function abrirGasto(id) {
  if (!S.pid) return toast("Primero generá un período.", "error");
  const g = id ? balDoc(S.pid).gastos.find((x) => x.id === id) : null;
  S.gedit = g ? g.id : null;
  $("mg-title").textContent = g ? "Editar gasto" : "Registrar gasto";
  $("mg-fecha").value = g?.fecha || (hoy().slice(0, 7) === S.pid ? hoy() : S.pid + "-01");
  $("mg-tipo").value = g?.tipo || "ord";
  $("mg-rubro").value = g ? rubroDe(g) : "otro";
  $("mg-concepto").value = g?.concepto || "";
  $("mg-comp").value = g?.comp || "";
  $("mg-url").value = g?.url || "";
  $("mg-monto").value = g?.monto ?? "";
  $("mg-pdf-msg").textContent = $("mg-pdf-msg").dataset.t || ($("mg-pdf-msg").dataset.t = $("mg-pdf-msg").textContent);
  openModal("m-gasto");
  $("mg-concepto").focus();
}
function conceptoElegido() {
  const c = CONCEPTOS.find((x) => x[0] === $("mg-concepto").value);
  if (c) $("mg-rubro").value = c[1];
}
async function guardarGasto() {
  const g = { id: S.gedit || uid(), fecha: $("mg-fecha").value || hoy(), tipo: $("mg-tipo").value, rubro: $("mg-rubro").value, concepto: $("mg-concepto").value.trim(), comp: $("mg-comp").value.trim(), url: urlSegura($("mg-url").value), monto: r2(parseFloat($("mg-monto").value)) };
  if (!g.concepto) return toast("Falta el concepto del gasto.", "error");
  if (!(g.monto > 0)) return toast("El importe debe ser mayor a cero.", "error");
  const b = balDoc(S.pid), i = b.gastos.findIndex((x) => x.id === g.id);
  if (i >= 0) {
    g.src = b.gastos[i].src;
    b.gastos[i] = g;
  } else b.gastos.push(g);
  await saveBal(S.pid, b);
  closeModal("m-gasto");
  renderBalance();
  toast(i >= 0 ? "Gasto actualizado." : "Gasto registrado.");
}
async function borrarGasto(id) {
  const b = balDoc(S.pid), g = b.gastos.find((x) => x.id === id);
  if (!g) return;
  if (!await confirmar(`${g.concepto}
${$f(g.monto)}`, { titulo: "¿Eliminar este gasto?", boton: "Eliminar", peligro: true })) return;
  b.gastos = b.gastos.filter((x) => x.id !== id);
  await saveBal(S.pid, b);
  renderBalance();
  toast("Gasto eliminado.");
}
function abrirOtro(id) {
  const o = id ? balDoc(S.pid).otros.find((x) => x.id === id) : null;
  S.oedit = o ? o.id : null;
  $("mo-title").textContent = o ? "Editar ingreso" : "Registrar otro ingreso";
  $("mo-concepto").value = o?.concepto || "";
  $("mo-monto").value = o?.monto ?? "";
  openModal("m-otro");
  $("mo-concepto").focus();
}
async function guardarOtro() {
  const o = { id: S.oedit || uid(), concepto: $("mo-concepto").value.trim(), monto: r2(parseFloat($("mo-monto").value)) };
  if (!o.concepto) return toast("Falta el concepto.", "error");
  if (!(o.monto > 0)) return toast("El importe debe ser mayor a cero.", "error");
  const b = balDoc(S.pid), i = b.otros.findIndex((x) => x.id === o.id);
  if (i >= 0) b.otros[i] = o;
  else b.otros.push(o);
  await saveBal(S.pid, b);
  closeModal("m-otro");
  renderBalance();
  toast("Ingreso guardado.");
}
async function borrarOtro(id) {
  const b = balDoc(S.pid), o = b.otros.find((x) => x.id === id);
  if (!o) return;
  if (!await confirmar(`${o.concepto}
${$f(o.monto)}`, { titulo: "¿Quitar este ingreso?", boton: "Quitar", peligro: true })) return;
  b.otros = b.otros.filter((x) => x.id !== id);
  await saveBal(S.pid, b);
  renderBalance();
  toast("Ingreso quitado.");
}
async function importarServicios() {
  const p = per(), b = balDoc(S.pid);
  let n = 0;
  [["samsa", "Pago servicios SAMSA", p.samsa, p.nroSamsa], ["emsa", "Pago servicios EMSA", p.emsa, p.nroEmsa]].forEach(([src, c, m, nro]) => {
    if (!(m > 0) || b.gastos.some((g) => g.src === src)) return;
    b.gastos.push({ id: uid(), fecha: S.pid + "-01", tipo: "ord", rubro: src, concepto: c, comp: nro ? "Fc. " + nro : "", monto: r2(m), src });
    n++;
  });
  if (!n) return toast("EMSA y SAMSA ya están cargados, o el período no tiene importes.", "error");
  await saveBal(S.pid, b);
  renderBalance();
  toast(`${n} gasto${n > 1 ? "s" : ""} de servicios cargado${n > 1 ? "s" : ""}.`);
}
async function copiarMesAnterior() {
  const prev = S.periodos.map((p) => p.id).filter((id) => id < S.pid).sort().pop();
  if (!prev) return toast("No hay un mes anterior.", "error");
  const pb = balDoc(prev).gastos.filter((g) => g.tipo !== "ext" && !g.src);
  if (!pb.length) return toast(`${plabel(prev)} no tiene gastos para copiar.`, "error");
  const b = balDoc(S.pid), nuevos = pb.filter((g) => !b.gastos.some((x) => x.concepto === g.concepto));
  if (!nuevos.length) return toast("Esos gastos ya están cargados en este período.", "error");
  if (!await confirmar(`Se copian ${nuevos.length} gastos comunes de ${plabel(prev)} a ${plabel(S.pid)} con los mismos importes. Después editás los que cambien.`, { titulo: "¿Copiar gastos del mes anterior?", boton: "Copiar gastos" })) return;
  nuevos.forEach((g) => b.gastos.push({ ...g, id: uid(), fecha: S.pid + "-" + String(Math.min(28, +(g.fecha || "").slice(8, 10) || 1)).padStart(2, "0") }));
  await saveBal(S.pid, b);
  renderBalance();
  toast(`${nuevos.length} gastos copiados.`);
}
const XL = (() => {
  const enc = new TextEncoder(), TAB = (() => {
    const t = [];
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 3988292384 ^ c >>> 1 : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();
  const crc = (b) => {
    let c = 4294967295;
    for (let i = 0; i < b.length; i++) c = TAB[(c ^ b[i]) & 255] ^ c >>> 8;
    return (c ^ 4294967295) >>> 0;
  };
  const x = (s) => String(s).replace(/[&<>"]/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[m]).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");
  const col = (i) => {
    let s = "";
    for (i++; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + (i - 1) % 26) + s;
    return s;
  };
  function zip(files) {
    const parts = [], cen = [];
    let off = 0;
    const u16 = (n2) => [n2 & 255, n2 >>> 8 & 255], u32 = (n2) => [n2 & 255, n2 >>> 8 & 255, n2 >>> 16 & 255, n2 >>> 24 & 255];
    files.forEach(([name, text]) => {
      const nb = enc.encode(name), db2 = enc.encode(text), c = crc(db2);
      const h = new Uint8Array([80, 75, 3, 4, 20, 0, 0, 8, 0, 0, 0, 0, 33, 0, ...u32(c), ...u32(db2.length), ...u32(db2.length), ...u16(nb.length), 0, 0]);
      parts.push(h, nb, db2);
      cen.push(new Uint8Array([80, 75, 1, 2, 20, 0, 20, 0, 0, 8, 0, 0, 0, 0, 33, 0, ...u32(c), ...u32(db2.length), ...u32(db2.length), ...u16(nb.length), 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, ...u32(off)]), nb);
      off += h.length + nb.length + db2.length;
    });
    const csz = cen.reduce((a, b) => a + b.length, 0), n = files.length;
    return new Blob([...parts, ...cen, new Uint8Array([80, 75, 5, 6, 0, 0, 0, 0, ...u16(n), ...u16(n), ...u32(csz), ...u32(off), 0, 0])], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  }
  const bd = '<border><left style="thin"><color rgb="FF8A94A6"/></left><right style="thin"><color rgb="FF8A94A6"/></right><top style="thin"><color rgb="FF8A94A6"/></top><bottom style="thin"><color rgb="FF8A94A6"/></bottom><diagonal/></border>';
  const xf = (f, fi, b, nf, al) => `<xf numFmtId="${nf || 0}" fontId="${f}" fillId="${fi}" borderId="${b}" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyNumberFormat="1" applyAlignment="1"><alignment ${al || 'vertical="center"'}/></xf>`;
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="3"><numFmt numFmtId="164" formatCode="&quot;$&quot;\\ #,##0.00"/><numFmt numFmtId="165" formatCode="0.00%"/><numFmt numFmtId="166" formatCode="0.00"/></numFmts><fonts count="7"><font><sz val="10"/><name val="Calibri"/></font><font><b/><sz val="14"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="10"/><name val="Calibri"/></font><font><b/><sz val="10"/><color rgb="FFC00000"/><name val="Calibri"/></font><font><i/><sz val="9"/><name val="Calibri"/></font><font><sz val="10"/><color rgb="FF1F2937"/><name val="Calibri"/></font><font><b/><sz val="10"/><color rgb="FF1B7F3B"/><name val="Calibri"/></font></fonts><fills count="5"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1E3A5F"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFD9D9D9"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF8CBAD"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border>${bd}</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="15">` + xf(0, 0, 0) + xf(1, 2, 0, 0, 'horizontal="left" vertical="center"') + xf(2, 0, 0) + xf(2, 3, 1, 0, 'horizontal="center" vertical="center" wrapText="1"') + xf(5, 0, 1, 0, 'vertical="center" wrapText="1"') + xf(5, 0, 1, 164, 'horizontal="right" vertical="center"') + xf(5, 0, 1, 165, 'horizontal="center" vertical="center"') + xf(3, 0, 1, 0, 'horizontal="center" vertical="center"') + xf(5, 4, 1, 0, 'vertical="center" wrapText="1"') + xf(2, 3, 1, 164, 'horizontal="right" vertical="center"') + xf(5, 0, 1, 0, 'horizontal="center" vertical="center"') + xf(5, 0, 1, 166, 'horizontal="center" vertical="center"') + xf(2, 3, 1, 0, 'horizontal="right" vertical="center"') + xf(4, 0, 0, 0, 'vertical="top" wrapText="1"') + xf(6, 0, 1, 0, 'horizontal="center" vertical="center"') + `</cellXfs></styleSheet>`;
  const S2 = { n: 0, ban: 1, b: 2, h: 3, t: 4, $: 5, pc: 6, debe: 7, fid: 8, tot$: 9, c: 10, m2: 11, totL: 12, nota: 13, ok: 14 };
  function hoja(sh) {
    const ncol = sh.cols.length;
    const rows = sh.rows.map((r, i) => {
      const h = sh.alt && sh.alt[i] ? ` ht="${sh.alt[i]}" customHeight="1"` : "";
      return `<row r="${i + 1}"${h}>` + r.map((c, j) => {
        if (c == null) return "";
        const o = typeof c === "object" ? c : { v: c, s: 0 }, ref = col(j) + (i + 1);
        if (o.v == null || o.v === "") return `<c r="${ref}" s="${o.s || 0}"/>`;
        return typeof o.v === "number" ? `<c r="${ref}" s="${o.s || 0}"><v>${o.v}</v></c>` : `<c r="${ref}" s="${o.s || 0}" t="inlineStr"><is><t xml:space="preserve">${x(o.v)}</t></is></c>`;
      }).join("") + "</row>";
    }).join("");
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane ySplit="${sh.congelar || 0}" topLeftCell="A${(sh.congelar || 0) + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols>${sh.cols.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("")}</cols><sheetData>${rows}</sheetData>` + (sh.filtro ? `<autoFilter ref="${sh.filtro}"/>` : "") + (sh.merges.length ? `<mergeCells count="${sh.merges.length}">${sh.merges.map((m) => `<mergeCell ref="${m}"/>`).join("")}</mergeCells>` : "") + `<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>`;
  }
  function libro(hojas) {
    const ns = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"', rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
    return zip([
      ["[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${hojas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`],
      ["_rels/.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
      ["xl/workbook.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook ${ns} xmlns:r="${rel}"><sheets>${hojas.map((h, i) => `<sheet name="${x(h.nombre)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets>${hojas.some((h) => h.filtro) ? "<definedNames>" + hojas.map((h, i) => h.filtro ? `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${x(h.nombre)}'!${h.filtro.replace(/([A-Z]+)(\d+)/g, "$$$1$$$2")}</definedName>` : "").join("") + "</definedNames>" : ""}</workbook>`],
      ["xl/_rels/workbook.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${hojas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${rel}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${hojas.length + 1}" Type="${rel}/styles" Target="styles.xml"/></Relationships>`],
      ["xl/styles.xml", styles],
      ...hojas.map((h, i) => [`xl/worksheets/sheet${i + 1}.xml`, hoja(h)])
    ]);
  }
  return { libro, S: S2, col };
})();
function pendientesXLSX(tipo) {
  if (!S.isAdmin) return toast("Solo para administradores.", "error");
  if (!S.pid) return toast("No hay período seleccionado.", "error");
  const p = per(), s = XL.S, hd = hoy(), pl = plabel(S.pid).toUpperCase();
  const venc = p.vencimiento ? p.vencimiento.split("-").reverse().map((v, i) => i === 2 ? v.slice(2) : v).join("/") : "—";
  const fh = fdate(hd);
  const pend = (t) => S.units.filter((u) => u.tipo === t && ["debe", "parcial", "pagado", "fid"].includes(claveEstado(u)) && S.liqs[u.id]).sort(porNumero);
  const esUF = tipo !== "cochera", LST = pend(esUF ? "depto" : "cochera");
  if (!LST.length) return toast(`No hay ${esUF ? "UF" : "cocheras"} con liquidación en este período.`, "error");
  const m2UF = S.units.filter((u) => u.tipo === "depto").reduce((a, u) => a + (+u.m2 || 0), 0);
  const base = (u) => {
    const l = S.liqs[u.id], t = tot(l), ps = [...l.pagos || []].sort((a, b) => a.fecha.localeCompare(b.fecha));
    return { l, t, mes: r2(l.ord + (l.serv || 0) + l.ext + l.tasa), sal: r2((l.deudaAnterior || 0) + (l.recargo || 0)), fp: ps.length ? fdate(ps[ps.length - 1].fecha) : "" };
  };
  const EST = (c) => c === "pagado" ? { v: "Pagado", s: s.ok } : c === "parcial" ? { v: "Pago parcial", s: s.debe } : c === "fid" ? { v: "Sin entregar", s: s.c } : { v: "Debe", s: s.debe };
  const arma = (nombre, titulo, cab, anchos, cuerpo, filas, nTot) => {
    const n = cab.length, rows = [], merges = [];
    const vac = (k) => Array(k).fill(null);
    rows.push([{ v: titulo, s: s.ban }, ...vac(n - 1)]);
    merges.push(`A1:${XL.col(n - 1)}1`);
    rows.push([{ v: `Edificio Torre Aymará · Calle Beethoven 1650, Posadas, Misiones · Estado de pagos al ${fh}`, s: s.b }, ...vac(n - 1)]);
    merges.push(`A2:${XL.col(n - 1)}2`);
    rows.push([{ v: `CBU ${BANCO.cbu} · ${BANCO.banco} · Alias ${BANCO.alias} · CUIT ${BANCO.cuit}`, s: s.b }, ...vac(n - 1)]);
    merges.push(`A3:${XL.col(n - 1)}3`);
    const adeuda = r2(filas.reduce((a, f) => a + Math.max(f.pend, 0), 0)), cnt = (k) => filas.filter((f) => f.est === k).length;
    rows.push([{ v: `${filas.length} unidades · ${cnt("Pagado")} pagadas · ${cnt("Pago parcial")} con pago parcial · ${cnt("Debe")} deben${cnt("Sin entregar") ? " · " + cnt("Sin entregar") + " sin entregar" : ""} · Total adeudado: ${$f(adeuda)}`, s: s.b }, ...vac(n - 1)]);
    merges.push(`A4:${XL.col(n - 1)}4`);
    rows.push(vac(n));
    rows.push(cab.map((c) => ({ v: c, s: s.h })));
    const ini = rows.length;
    if (!filas.length) {
      rows.push([{ v: "Sin unidades pendientes", s: s.t }, ...vac(n - 1)]);
      merges.push(`A${rows.length}:${XL.col(n - 1)}${rows.length}`);
    }
    filas.forEach((f) => rows.push(f.celdas));
    if (filas.length) {
      const tr = Array(n).fill(null).map(() => ({ v: "", s: s.totL }));
      tr[0] = { v: "TOTAL", s: s.totL };
      nTot.forEach((j) => {
        tr[j] = { v: r2(filas.reduce((a, f) => a + (f.celdas[j].v || 0), 0)), s: s.tot$ };
      });
      rows.push(tr);
    }
    rows.push(vac(n));
    rows.push([{ v: "(*) El monto de deuda corresponde al capital más los recargos por mora calculados hasta el inicio del presente período.", s: s.nota }, ...vac(n - 1)]);
    merges.push(`A${rows.length}:${XL.col(n - 1)}${rows.length}`);
    return { nombre, rows, merges, cols: anchos, congelar: 6, alt: { 0: 26, 5: 42 }, filtro: filas.length ? `A6:${XL.col(n - 1)}${5 + filas.length}` : "" };
  };
  const T = (v, st) => ({ v, s: st ?? s.t }), M = (v) => ({ v: r2(v), s: s.$ });
  const fUF = (esUF ? LST : []).map((u) => {
    const { l, t, mes, sal, fp } = base(u), fid = /fideicomiso/i.test(ocup(u)), ce = claveEstado(u), est = EST(ce);
    return { pend: ce === "fid" ? 0 : t.saldo, est: est.v, celdas: [
      T(String(u.piso), s.c),
      T(typeof u.uf === "number" ? u.uf : "", s.c),
      T(`${u.letra ?? ""}${u.ubicacion ? " (" + u.ubicacion + ")" : ""}`, s.c),
      { v: u.m2Propios != null ? +u.m2Propios : "", s: s.m2 },
      { v: u.m2Comunes != null ? +u.m2Comunes : "", s: s.m2 },
      { v: +u.m2 || 0, s: s.m2 },
      T(ocup(u), fid ? s.fid : s.t),
      { v: m2UF ? (+u.m2 || 0) / m2UF : "", s: s.pc },
      M(l.ord),
      M(l.ext),
      M(l.tasa),
      M(l.serv || 0),
      M(mes),
      M(sal),
      M(t.total),
      M(t.pagado),
      T(fp, s.c),
      M(ce === "fid" ? 0 : Math.max(t.saldo, 0)),
      est
    ] };
  });
  const cabUF = ["PISO", "U.F.", "LETRA (UBICACIÓN)", "M2 DPTO", "M2 ESPACIOS COMUNES", "M2 TOTALES", "PROPIETARIO / INQUILINO", "% DE C/DPTO", "EXPENSAS ORDINARIAS", "EXPENSAS EXTRAORDINARIAS", "TASA BARRIDO Y LIMPIEZA - MUN.", "EMSA / SAMSA", "TOTAL A PAGAR DEL MES", "SALDO ACUMULADO (*)", "TOTAL GENERAL A PAGAR", "IMPORTE PAGADO", "FECHA DE PAGO", "SALDO PENDIENTE", "ESTADO"];
  const fUC = (esUF ? [] : LST).map((u) => {
    const { l, t, mes, sal, fp } = base(u), fid = /fideicomiso/i.test(ocup(u)), ce = claveEstado(u), est = EST(ce);
    return { pend: ce === "fid" ? 0 : t.saldo, est: est.v, celdas: [
      T(String(u.piso ?? ""), s.c),
      T(typeof u.uc === "number" ? u.uc : String(u.uc ?? ""), s.c),
      T(String(u.nro ?? ""), s.c),
      { v: +u.m2 || 0, s: s.m2 },
      T(ocup(u), fid ? s.fid : s.t),
      M(l.ord),
      M(l.ext),
      M(l.tasa),
      M(l.serv || 0),
      M(mes),
      M(sal),
      M(t.total),
      M(t.pagado),
      T(fp, s.c),
      M(ce === "fid" ? 0 : Math.max(t.saldo, 0)),
      est
    ] };
  });
  const cabUC = ["PISO", "UC", "N° COCHERA", "M2", "PROPIETARIO", "EXPENSAS ORDINARIAS", "EXPENSAS EXTRAORDINARIAS", "TASA BARRIDO Y LIMPIEZA - MUN.", "EMSA / SAMSA", "TOTAL A PAGAR DEL MES", "DEUDA ACUMULADA (*)", "TOTAL GENERAL A PAGAR", "IMPORTE PAGADO", "FECHA DE PAGO", "SALDO PENDIENTE", "ESTADO"];
  const hoja = esUF ? arma("UF estado de pagos", `DETALLE EXPENSAS ${pl} · VTO.: ${venc} · UNIDADES FUNCIONALES · ESTADO DE PAGOS`, cabUF, [7, 6, 14, 9, 11, 10, 34, 9, 15, 15, 15, 14, 16, 16, 17, 15, 13, 16, 13], null, fUF, [8, 9, 10, 11, 12, 13, 14, 15, 17]) : arma("UC estado de pagos", `DETALLE EXPENSAS COCHERAS ${pl} · VTO.: ${venc} · UNIDADES COMPLEMENTARIAS · ESTADO DE PAGOS`, cabUC, [8, 7, 10, 8, 34, 15, 15, 15, 14, 16, 16, 17, 15, 13, 16, 13], null, fUC, [5, 6, 7, 8, 9, 10, 11, 12, 14]);
  descargar(`EXP_${esUF ? "UF" : "UC"}_ESTADO_DE_PAGOS_AL_${hd.slice(8, 10)}${hd.slice(5, 7)}${hd.slice(2, 4)}.xlsx`, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", XL.libro([hoja]));
  toast(`Excel descargado: ${LST.length} ${esUF ? "UF" : "cocheras"} en el listado.`);
}
function descargar(nombre, tipo, contenido) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2e3);
}
function gastosCSV() {
  const num = (n) => String(n).replace(".", ","), cel = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const filas = [["Período", "Fecha", "Tipo", "Rubro", "Concepto", "Comprobante", "Importe"]];
  [...S.periodos].sort((a, c) => a.id.localeCompare(c.id)).forEach((p) => balDoc(p.id).gastos.forEach((g) => filas.push([plabel(p.id), fdate(g.fecha), g.tipo === "ext" ? "Extraordinario" : "Común", (RUBROS[rubroDe(g)] || RUBROS.otro)[0], g.concepto, g.comp || "", num(g.monto)])));
  if (filas.length === 1) return toast("Todavía no hay gastos cargados.", "error");
  descargar("Gastos_Torre_Aymara.csv", "text/csv;charset=utf-8", "\uFEFF" + filas.map((f) => f.map((v, i) => i === 6 ? v : cel(v)).join(";")).join("\r\n"));
  toast("CSV descargado (abre directo en Excel).");
}
async function balancePDF() {
  if (!S.pid) return;
  let J;
  try {
    J = await libPDF();
  } catch (e) {
    return toast(e.message, "error");
  }
  const x = balanceDe(S.pid), ing = x.ing, { jsPDF } = J, d = new jsPDF();
  let y = 0;
  const nueva = (h) => {
    if (y + h > 282) {
      d.addPage();
      y = 18;
    }
  };
  const linea = (t, v, o = {}) => {
    nueva(7);
    d.setFont("helvetica", o.b ? "bold" : "normal");
    d.setFontSize(o.s || 9.5);
    d.setTextColor(...o.c || [30, 41, 59]);
    const L = d.splitTextToSize(String(t), 130);
    d.text(L, 18 + (o.i || 0), y);
    if (v != null) d.text($f(v), 196, y, { align: "right" });
    y += 5.2 * L.length + 1.2;
  };
  const titulo = (t) => {
    nueva(14);
    y += 3;
    d.setFillColor(241, 245, 249);
    d.rect(14, y - 5, 182, 8, "F");
    d.setFont("helvetica", "bold");
    d.setFontSize(10);
    d.setTextColor(15, 23, 42);
    d.text(t, 18, y + 0.6);
    y += 9;
  };
  d.setFillColor(11, 17, 33);
  d.rect(0, 0, 210, 38, "F");
  d.setTextColor(255);
  d.addImage(LOGO, "JPEG", 160, 6, 36, 22);
  d.setFont("helvetica", "bold");
  d.setFontSize(18);
  d.text("EDIFICIO TORRE AYMARÁ", 14, 16);
  d.setFont("helvetica", "normal");
  d.setFontSize(10);
  d.text("Beethoven 1650 • Posadas, Misiones", 14, 23);
  d.text(`BALANCE DEL PERÍODO ${plabel(S.pid)}`, 14, 31);
  y = 50;
  titulo("INGRESO POR EXPENSAS");
  [["Expensas comunes · unidades funcionales", ing.ordUF], ["Expensas comunes · cocheras", ing.ordUC], ["Tasa municipal · unidades funcionales", ing.tasaUF], ["Tasa municipal · cocheras", ing.tasaUC], ["EMSA y SAMSA · unidades funcionales", ing.servUF], ["EMSA · cocheras", ing.servUC], ["Extraordinarias · unidades funcionales", ing.extUF], ["Extraordinarias · cocheras", ing.extUC]].forEach(([k, v]) => linea(k, v, { i: 3 }));
  linea("Ingreso por expensas UF y UC", ing.fact, { b: 1 });
  titulo("OTROS INGRESOS");
  linea("Intereses por mora UF + expensa vencida del mes en curso", ing.moraUF, { i: 3 });
  linea("Intereses por mora UC + expensa vencida del mes en curso", ing.moraUC, { i: 3 });
  x.b.otros.forEach((o) => linea(o.concepto, o.monto, { i: 3 }));
  linea("Total otros ingresos", r2(ing.moraUF + ing.moraUC + x.otros), { b: 1 });
  linea("TOTAL EXPENSAS + OTROS INGRESOS", x.ingTot, { b: 1, s: 11, c: [6, 95, 70] });
  [["ord", "GASTOS DE EXPENSAS COMUNES"], ["ext", "GASTOS DE EXPENSAS EXTRAORDINARIAS"]].forEach(([t, tt]) => {
    const G = x.b.gastos.filter((g) => g.tipo === "ext" === (t === "ext"));
    if (!G.length) return;
    titulo(tt);
    Object.keys(RUBROS).forEach((k) => {
      const R = G.filter((g) => rubroDe(g) === k);
      if (!R.length) return;
      linea(RUBROS[k][0], sumM(R), { b: 1, i: 3, c: [71, 85, 105] });
      R.forEach((g) => linea(g.concepto + (g.comp ? ` (${g.comp})` : ""), g.monto, { i: 8, s: 8.8 }));
    });
    linea("Total " + tt.toLowerCase().replace("gastos de ", ""), sumM(G), { b: 1 });
  });
  titulo("RESULTADO");
  linea("TOTAL GASTOS", x.gast, { b: 1, s: 11, c: [159, 18, 57] });
  linea("TOTAL INGRESOS MENOS EGRESOS", x.res, { b: 1, s: 11, c: x.res >= 0 ? [6, 95, 70] : [159, 18, 57] });
  const sc = saldoCaja(S.pid);
  if (sc != null) linea("Saldo en caja al cierre", sc, { b: 1, c: [30, 58, 138] });
  d.save(`Balance_Torre_Aymara_${plabel(S.pid)}.pdf`);
}
