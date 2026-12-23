'use strict';
async function descargarPDF() {
  const u = S.units.find((x) => x.id === S.sel), l = S.liqs[S.sel], p = per();
  if (!u || !l) return;
  let J;
  try {
    J = await libPDF();
  } catch (e) {
    return toast(e.message, "error");
  }
  const { jsPDF } = J, d = new jsPDF(), t = totV(l);
  d.setFillColor(15, 23, 42);
  d.rect(0, 0, 210, 40, "F");
  d.setTextColor(255);
  d.addImage(LOGO, "JPEG", 160, 6, 36, 22);
  d.setFont("helvetica", "bold");
  d.setFontSize(18);
  d.text("EDIFICIO TORRE AYMARÁ", 14, 18);
  d.setFont("helvetica", "normal");
  d.setFontSize(10);
  d.text("Beethoven 1650 • Posadas, Misiones", 14, 25);
  d.text(`Período: ${plabel(S.pid)}   |   Vencimiento: ${fdate(p.vencimiento)}`, 14, 32);
  d.setTextColor(30, 41, 59);
  d.setFont("helvetica", "bold");
  d.setFontSize(12);
  d.text(d.splitTextToSize(`LIQUIDACIÓN DE EXPENSAS - ${ufull(u)}`, 182), 14, 52);
  d.setFont("helvetica", "normal");
  d.setFontSize(10);
  let y = 60;
  d.text(d.splitTextToSize(`Titular: ${ocup(u) || "-"}`, 182), 14, y);
  y += 6;
  d.text(`Superficie: ${u.m2} m²`, 14, y);
  y += 10;
  d.setFillColor(241, 245, 249);
  d.rect(14, y, 182, 8, "F");
  d.setFont("helvetica", "bold");
  d.text("Concepto", 18, y + 6);
  d.text("Importe", 165, y + 6);
  d.setFont("helvetica", "normal");
  y += 14;
  const items = [[u.tipo === "depto" ? "Expensas ordinarias (prorrateo por m²)" : "Expensas ordinarias cochera", l.ord]];
  if (u.tipo === "depto") items.push([`Servicios EMSA N° ${p.nroEmsa || "S/N"} y SAMSA N° ${p.nroSamsa || "S/N"} (prorrateo por m²)`, l.serv || 0]);
  else if (l.serv) items.push([`Servicio EMSA N° ${p.nroEmsa || "S/N"} (prorrateo por m² entre cocheras)`, l.serv]);
  items.push(["Expensas extraordinarias", l.ext], ["Tasa municipal", l.tasa]);
  if (S.isAdmin || l._c) items.push(["Saldo anterior", l.deudaAnterior || 0], ["Recargo por mora", l.recargo || 0]);
  items.forEach(([k, v]) => {
    const lines = d.splitTextToSize(k, 130);
    d.text(lines, 18, y);
    d.text($f(v), 165, y);
    y += 6 * lines.length + 2;
  });
  y += 2;
  d.setFillColor(239, 246, 255);
  d.rect(14, y, 182, 12, "F");
  d.setFont("helvetica", "bold");
  d.setFontSize(11);
  d.setTextColor(30, 58, 138);
  d.text(S.isAdmin || l._c ? "TOTAL A PAGAR:" : "EXPENSA DEL MES:", 18, y + 8);
  d.text($f(t.total), 160, y + 8);
  y += 20;
  d.setTextColor(30, 41, 59);
  d.setFontSize(10);
  if (u.sinEntregar) {
    d.text("Unidad sin entregar: expensas a cargo del fideicomiso.", 14, y);
    y += 10;
  } else if (S.isAdmin || l._c) {
    d.text(`Pagado: ${$f(t.pagado)}      Saldo: ${$f(t.saldo)}`, 14, y);
    y += 10;
  } else {
    d.text(d.splitTextToSize("El total incluye el saldo anterior y los recargos de tu unidad, si corresponden. Los pagos los informa la administración.", 182), 14, y);
    y += 10;
  }
  d.text(d.splitTextToSize(`Pago fuera de término: +${p.recargo1}% el mes siguiente (si se paga dentro del mes) / +${p.recargo2}% (si se paga el mes posterior).`, 182), 14, y);
  y += 14;
  d.text("DATOS BANCARIOS", 14, y);
  d.setFont("helvetica", "normal");
  d.setFontSize(9);
  [`Banco: ${BANCO.banco}`, `CBU: ${BANCO.cbu}`, `Alias: ${BANCO.alias}`, `CUIT: ${BANCO.cuit}`, "Enviar comprobante indicando UF o cochera."].forEach((s, i) => d.text(s, 14, y + 6 + i * 6));
  d.save(`Expensas_${uname(u).replace(/[^\w]+/g, "_")}_${plabel(S.pid)}.pdf`);
}
