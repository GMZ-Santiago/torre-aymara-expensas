'use strict';
const numAR = (t) => parseFloat(t.replace(/\./g, "").replace(",", "."));
function parseFactura(txt) {
  let m;
  if (/Liquidaci[oó]n de servicios p[uú]blicos/i.test(txt)) {
    const nro = (m = txt.match(/\b([A-C])\s*[-.]?\s*(\d{3,4})-(\d{8})\b/)) ? `${m[1]}${m[2]}-${m[3]}` : "";
    const cuenta = {};
    for (const x of txt.matchAll(/\$\s*([\d.]+,\d{2})/g)) cuenta[x[1]] = (cuenta[x[1]] || 0) + 1;
    const top = Object.entries(cuenta).sort((p, q) => q[1] - p[1] || numAR(q[0]) - numAR(p[0]))[0];
    const tot = (m = txt.match(/Total\s*\$\s*([\d.]+,\d{2})/)) ? numAR(m[1]) : top && top[1] >= 2 ? numAR(top[0]) : null;
    return { tipo: "samsa", nro, total: tot };
  }
  m = txt.match(/\b([A-C])\s*[.\-\s]\s*(\d{4})\s*[.\-\s]\s*(\d{8})\b/);
  if (m) {
    const t = txt.match(/(?:^|\n)\s*TOTAL\s+\$?\s*([\d.]+,\d{2})/);
    return { tipo: "emsa", nro: `${m[1]} ${m[2]}-${m[3]}`, total: t ? numAR(t[1]) : null };
  }
  return null;
}
async function textoPDF(file) {
  if (!window.pdfjsLib) await cargarJS("https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js");
  const lib = window.pdfjsLib;
  if (!lib) throw new Error("No se pudo cargar el lector de PDF. Revisá la conexión y recargá la página.");
  lib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
  const pdf = await lib.getDocument({ data: await file.arrayBuffer() }).promise;
  let out = "";
  for (let i = 1; i <= pdf.numPages; i++) {
    const items = (await (await pdf.getPage(i)).getTextContent()).items;
    let y = null;
    for (const it of items) {
      const yy = Math.round(it.transform[5]);
      if (y !== null && Math.abs(yy - y) > 2) out += "\n";
      else if (y !== null) out += " ";
      out += it.str;
      y = yy;
    }
    out += "\n";
  }
  return out;
}
const urlSegura = (u) => {
  u = String(u || "").trim();
  return /^https?:\/\//i.test(u) ? u : "";
};
function parseFacturaGasto(txt) {
  let m;
  const t = txt.replace(/\u00a0/g, " ");
  let comp = "";
  if (m = t.match(/Punto\s+de\s+Venta\s*:?\s*(\d{1,5})[\s\S]{0,160}?Comp\.?\s*(?:Nro|N[°º]|N[úu]mero)\.?\s*:?\s*(\d{1,8})/i)) comp = `${String(+m[1]).padStart(4, "0")}-${m[2].padStart(8, "0")}`;
  else if (m = t.match(/Punto\s+de\s+Venta\s*:?\s*Comp\.?\s*(?:Nro|N[°º]|N[úu]mero)\.?\s*:?\s*(\d{1,5})\s+(\d{1,8})\b/i)) comp = `${String(+m[1]).padStart(4, "0")}-${m[2].padStart(8, "0")}`;
  else if (m = t.match(/\b(\d{4,5})\s*-\s*(\d{8})\b/)) comp = `${m[1]}-${m[2]}`;
  let total = null;
  if (m = t.match(/Importe\s+Total\s*:?\s*\$?\s*([\d.]+,\d{2})/i)) total = numAR(m[1]);
  else {
    const L = [...t.matchAll(/\bTOTAL\b[^\d\n]{0,14}([\d.]+,\d{2})/gi)];
    if (L.length) total = numAR(L[L.length - 1][1]);
  }
  let aprox = false;
  if (total == null) {
    const L = [...t.matchAll(/(?<![\d.,])(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2}(?!\d)/g)].map((x) => numAR(x[0]));
    if (L.length) {
      total = Math.max(...L);
      aprox = true;
    }
  }
  const dm = t.match(/(?:^|\n)\s*(?:[A-Z0-9]{2,12}\s{2,})?([^\n]{4,80}?)\s{2,}\d+,\d{2}\s+(?:unid|unidades|u\.?\b|kg|lt|lts|mts?|horas?|servicios?)/i);
  const desc = dm ? dm[1].replace(/\s+/g, " ").trim() : "";
  const claves = [
    [/ascensor|elevador/i, "mant", "Mantenimiento de ascensores"],
    [/limpieza/i, "ins", ""],
    [/seguro|aseguradora/i, "seg", "Seguro del edificio"],
    [/honorarios|administraci[oó]n/i, "adm", ""],
    [/matafuego|extintor|bomba|port[oó]n|cerrajer|plomer|electricist|pintura|reparaci[oó]n|mantenimiento/i, "mant", ""],
    [/internet|telefon|telecom|fibra/i, "tel", ""],
    [/vigilancia|alarma|monitoreo|c[aá]maras/i, "seg", ""]
  ];
  const k = claves.find((c) => c[0].test(t));
  return { comp, total, aprox, rubro: k ? k[1] : "", concepto: desc || (k ? k[2] : "") };
}
async function leerFacturaGasto(input) {
  const f = input.files[0];
  input.value = "";
  if (!f) return;
  const msg = $("mg-pdf-msg");
  try {
    const d = parseFacturaGasto(await textoPDF(f));
    if (!d.comp && d.total == null) {
      msg.textContent = "✗ No pude reconocer el número ni el importe de esta factura: cargalos a mano.";
      return toast("No se pudo leer la factura", "error");
    }
    if (d.total != null) $("mg-monto").value = d.total.toFixed(2);
    if (d.comp) $("mg-comp").value = d.comp;
    if (d.rubro && $("mg-rubro").value === "otro") $("mg-rubro").value = d.rubro;
    if (d.concepto && !$("mg-concepto").value.trim()) $("mg-concepto").value = d.concepto.charAt(0).toUpperCase() + d.concepto.slice(1);
    msg.textContent = `✓ ${d.comp || "Sin número"} · ${d.total != null ? $f(d.total) : "importe no encontrado"}${d.rubro ? " · rubro: " + RUBROS[d.rubro][0] : ""}${d.aprox ? " · (tomé el mayor importe del PDF)" : ""} — Verificá que coincida con la factura.`;
    toast("Factura leída: revisá los datos", "success");
  } catch (e) {
    console.error(e);
    msg.textContent = "✗ " + e.message;
    toast("No se pudo leer la factura", "error");
  }
}
async function leerFacturaPDF(input) {
  const files = [...input.files];
  input.value = "";
  const msg = $("g-pdf-msg"), res = [];
  for (const f of files) {
    try {
      const d = parseFactura(await textoPDF(f));
      if (!d || !d.nro || d.total == null) {
        res.push(`✗ ${f.name}: no pude reconocer el número o el total, cargalo a mano.`);
        continue;
      }
      const put = (i, v) => $(i).value = v;
      if (d.tipo === "emsa") {
        put("g-nroemsa", d.nro);
        put("g-emsa", d.total.toFixed(2));
      } else {
        put("g-nrosamsa", d.nro);
        put("g-samsa", d.total.toFixed(2));
      }
      res.push(`✓ ${d.tipo.toUpperCase()} ${d.nro} · ${$f(d.total)}`);
    } catch (e) {
      console.error(e);
      res.push(`✗ ${f.name}: ${e.message}`);
    }
  }
  msg.textContent = res.join("  |  ") + "  — Verificá que coincida con la factura.";
  toast(res.some((r) => r[0] === "✓") ? "Factura leída: revisá los datos" : "No se pudo leer la factura", res.some((r) => r[0] === "✓") ? "success" : "error");
}
