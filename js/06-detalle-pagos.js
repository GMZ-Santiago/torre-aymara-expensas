'use strict';
function detalle(uid) {
  const u = S.units.find((x) => x.id === uid);
  if (!u) return;
  S.sel = uid;
  const l = S.liqs[uid], A = S.isAdmin;
  $("m-sub").textContent = u.tipo === "depto" ? "Unidad funcional" + (typeof u.uf === "number" ? " N° " + u.uf : "") : "Unidad complementaria" + (u.nro ? " · cochera " + u.nro + " · " + u.piso : "");
  $("m-title").textContent = uname(u);
  const row = (k, v, cl = "") => `<div class="flex justify-between py-1 ${cl}"><span class="text-slate-400">${k}</span><strong>${$f(v)}</strong></div>`;
  const mm = u.m2Propios != null ? `<span class="text-[10px] text-slate-400 block">${u.m2Propios} propios + ${u.m2Comunes} comunes</span>` : "";
  let h = `<div class="bg-slate-950 p-3 rounded-xl border border-slate-800 flex justify-between gap-3"><div><span class="text-[10px] text-slate-400 block">Titular${u.rol ? " (" + esc(u.rol.toLowerCase()) + ")" : ""}</span><b>${esc(ocup(u) || "—")}</b></div><div class="text-right shrink-0"><span class="text-[10px] text-slate-400 block">Superficie</span><b class="text-blue-400">${u.m2} m²</b>${mm}</div></div>`;
  if (!l) h += '<p class="text-slate-400">Sin liquidación para este período.</p>';
  else {
    const t = totV(l);
    h += `<div class="bg-slate-950 p-3 rounded-xl border border-slate-800">${row("Ordinarias", l.ord)}${row(u.tipo === "depto" ? "EMSA / SAMSA" : "EMSA (energía)", l.serv || 0)}${row("Extraordinarias", l.ext)}${row("Tasa municipal", l.tasa)}${A || l._c ? row("Saldo anterior", l.deudaAnterior || 0) + row("Recargo por mora", l.recargo || 0) : ""}</div>
      <div class="bg-blue-950/40 border border-blue-500/30 p-3 rounded-xl flex justify-between"><b class="text-blue-200">${A || l._c ? "Total" : "Expensa"} ${plabel(S.pid)}</b><b class="text-base">${$f(t.total)}</b></div>`;
    if (u.sinEntregar) h += `<div class="bg-indigo-950/30 border border-indigo-500/30 p-3 rounded-xl">Unidad sin entregar: estas expensas están a cargo del fideicomiso.<br>Importe a cargo del fideicomiso: <b>${$f(t.total)}</b></div>`;
    else if (!A && !l._c) h += '<p class="text-[11px] text-slate-400">El total incluye el saldo anterior y los recargos de tu unidad, si corresponden. Los pagos te los informa la administración.</p>';
    else {
      h += `<div class="bg-slate-950 p-3 rounded-xl border border-slate-800">${row("Pagado", t.pagado, "text-emerald-400")}${row(t.saldo < -5e-3 ? "Saldo a favor (se descuenta el mes siguiente)" : t.saldo > 5e-3 ? "Saldo pendiente (pasa al mes siguiente)" : "Saldo", t.saldo, t.saldo > 5e-3 ? "text-amber-400" : t.saldo < -5e-3 ? "text-emerald-400" : "")}`;
      (l.pagos || []).forEach((g, i) => h += `<div class="flex justify-between text-[11px] text-slate-400 border-t border-slate-800 pt-1 mt-1"><span>${fdate(g.fecha)} ${esc(g.nota || "")}</span><span>${$f(g.monto)} ${A ? `<button onclick="quitarPago(${i})" aria-label="Quitar pago" class="text-rose-400 ml-2 cursor-pointer"><i class="fa-solid fa-trash"></i></button>` : ""}</span></div>`);
      h += "</div>";
      if (A) h += `<div class="sec"><h4 class="text-xs font-bold text-emerald-400">Registrar pago</h4><div class="grid grid-cols-3 gap-2"><div><label class="lbl" for="p-monto">Monto</label><input id="p-monto" type="number" step="0.01" value="${Math.max(0, t.saldo)}" class="inp"></div><div><label class="lbl" for="p-fecha">Fecha</label><input id="p-fecha" type="date" value="${hoy()}" class="inp"></div><div><label class="lbl" for="p-nota">Nota</label><input id="p-nota" class="inp"></div></div><button onclick="registrarPago()" class="btn bg-emerald-600 text-white w-full">Registrar pago</button><label class="flex items-start gap-2 text-[11px] text-slate-400 cursor-pointer"><input type="checkbox" ${l.debe ? "checked" : ""} onchange="marcarDebe(this.checked)" class="mt-0.5"> <span>Contar como “Debe” en el balance aunque tenga pagos (igual que cuando en el libro se escribe “Debe” a mano). Lo cobrado se suma igual, pero como mora y vencidas.</span></label></div>`;
    }
  }
  $("m-body").innerHTML = h;
  $("m-wa").classList.toggle("hidden", !A);
  openModal("m-detail");
}
async function propagarSiguiente(pid, uid, l) {
  const sig = S.periodos.filter((p) => p.id > pid).sort((a, b) => a.id.localeCompare(b.id));
  let cur = l, n = 0;
  const cambios = [];
  for (const pc of sig) {
    const [a, b] = await Promise.all([getDoc(doc(db, "periodos", pc.id, "liq", uid)), getDoc(doc(db, "periodos", pc.id, "cuenta", uid))]);
    if (!a.exists() || cur.fid) break;
    const nl = { ...a.data(), ...b.exists() ? b.data() : {} };
    if (nl.fid) break;
    await setDoc(doc(db, "periodos", pc.id, "cuenta", uid), { deudaAnterior: tot(cur).saldo, recargo: calcMora(cur, pc) }, { merge: true });
    nl.deudaAnterior = tot(cur).saldo;
    nl.recargo = calcMora(cur, pc);
    cur = nl;
    n++;
    const tn = tot(nl).total;
    cambios.push([pc.id, tn]);
    await setDoc(doc(db, "periodos", pc.id, "liq", uid), { total: tn }, { merge: true });
    const cm = S.cache[pc.id] && S.cache[pc.id].m[uid];
    if (cm) {
      cm.deudaAnterior = nl.deudaAnterior;
      cm.recargo = nl.recargo;
      cm.total = tn;
    }
  }
  for (const [pid2, tn] of cambios) {
    try {
      const ref = doc(db, "publico", "liq_" + pid2), sn = await getDoc(ref);
      if (sn.exists()) {
        const o = JSON.parse(sn.data().j);
        if (o[uid]) {
          o[uid].total = tn;
          await setDoc(ref, copiaDe(o));
        }
      }
    } catch (e) {
      console.error(e);
    }
  }
  return n;
}
async function registrarPago() {
  const l = S.liqs[S.sel], monto = parseFloat($("p-monto").value), fecha = $("p-fecha").value;
  if (!l || !(monto > 0) || !fecha) return toast("Completá monto y fecha.", "error");
  const pagos = [...l.pagos || [], { fecha, monto: r2(monto), nota: $("p-nota").value.trim() }];
  await setDoc(doc(db, "periodos", S.pid, "cuenta", S.sel), { pagos }, { merge: true });
  l.pagos = pagos;
  renderAll();
  detalle(S.sel);
  const n = await propagarSiguiente(S.pid, S.sel, l);
  toast("Pago registrado." + (n ? " El saldo se actualizó en el mes siguiente." : ""));
}
async function marcarDebe(v) {
  const l = S.liqs[S.sel];
  if (!l) return;
  await setDoc(doc(db, "periodos", S.pid, "cuenta", S.sel), { debe: !!v }, { merge: true });
  l.debe = !!v;
  renderAll();
  toast(v ? "Marcada como “Debe” en el balance." : "Vuelve a contarse como pagada.");
}
async function quitarPago(i) {
  const l = S.liqs[S.sel];
  if (!l || !await confirmar("Se saca este pago del registro de la unidad.", { titulo: "¿Quitar este pago?", boton: "Quitar pago", peligro: true })) return;
  const pagos = l.pagos.filter((_, k) => k !== i);
  await setDoc(doc(db, "periodos", S.pid, "cuenta", S.sel), { pagos }, { merge: true });
  l.pagos = pagos;
  renderAll();
  detalle(S.sel);
  const n = await propagarSiguiente(S.pid, S.sel, l);
  if (n) toast("El saldo se actualizó en el mes siguiente.");
}
