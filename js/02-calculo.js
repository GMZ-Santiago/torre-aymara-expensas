'use strict';
function prorratear(m2s, monto) {
  const tc = Math.round(monto * 100), w = m2s.map((m) => Math.round(m * 100)), sum = w.reduce((a, b) => a + b, 0);
  if (!sum) return m2s.map(() => 0);
  const out = w.map((x) => Math.floor(tc * x / sum));
  let resto = tc - out.reduce((a, b) => a + b, 0);
  for (let i = 0; resto > 0; i = (i + 1) % out.length, resto--) out[i]++;
  return out.map((c) => c / 100);
}
function tot(l) {
  const total = r2(l.ord + (l.serv || 0) + l.ext + l.tasa + (l.deudaAnterior || 0) + (l.recargo || 0));
  const pagado = r2((l.pagos || []).reduce((a, p) => a + p.monto, 0));
  return { total, pagado, saldo: r2(total - pagado) };
}
function tasaMora(f, c) {
  if (!c || !c.vencimiento || f <= c.vencimiento) return 0;
  return (f.slice(0, 7) === c.vencimiento.slice(0, 7) ? c.recargo1 : c.recargo2) / 100;
}
function calcMora(prev, pc) {
  pc = pc || {};
  let resto = tot(prev).total, rec = 0;
  [...prev.pagos || []].sort((a, b) => a.fecha.localeCompare(b.fecha)).forEach((p) => {
    const b = Math.min(Math.max(resto, 0), p.monto);
    rec += b * tasaMora(p.fecha, pc);
    resto -= p.monto;
  });
  if (resto > 5e-3) rec += resto * (pc.recargo2 || 0) / 100;
  return r2(rec);
}
function estado(u, l) {
  if (u.sinEntregar) return ["Fideicomiso", "bg-indigo-500/10 text-indigo-300 border-indigo-500/20"];
  if (!l) return ["—", "bg-slate-800 text-slate-400 border-slate-700"];
  const t = tot(l), venc = per().vencimiento && hoy() > per().vencimiento;
  if (t.saldo <= 5e-3) return ["Pagado", "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"];
  return t.pagado > 0 ? ["Parcial" + (venc ? " ⚠" : ""), "bg-amber-500/15 text-amber-300 border-amber-400/40"] : ["Debe" + (venc ? " ⚠" : ""), "bg-rose-600 text-white border-rose-400"];
}
