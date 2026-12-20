'use strict';
function waUrl(tel, items) {
  const p = per(), total = r2(items.reduce((a, i) => a + Math.max(0, i.t.saldo), 0));
  const lin = items.map((i) => {
    const x = i.t.saldo > 5e-3 ? `*${$f(i.t.saldo)}*` : "*al día* ✅";
    const det = [i.l.deudaAnterior > 5e-3 ? `saldo anterior ${$f(i.l.deudaAnterior)}` : "", i.l.recargo > 5e-3 ? `mora ${$f(i.l.recargo)}` : ""].filter(Boolean).join(" y ");
    return `• *${ufull(i.u)}*: ${x}` + (det && i.t.saldo > 5e-3 ? ` (incluye ${det})` : "");
  }).join("\n");
  const msg = `🏢 *TORRE AYMARÁ (Posadas)*
Hola, te informamos el detalle de expensas del período *${plabel(S.pid)}*:

${lin}

` + (total > 0 ? `💰 *TOTAL A PAGAR: ${$f(total)}*
` : "") + `📅 *Vencimiento:* ${fdate(p.vencimiento)}
ℹ️ Pagos posteriores al vencimiento: +${p.recargo1}% el mes siguiente (dentro del mes) o +${p.recargo2}% (mes posterior).` + [p.urlEmsa && `🔗 Factura EMSA: ${p.urlEmsa}`, p.urlSamsa && `🔗 Factura SAMSA: ${p.urlSamsa}`].filter(Boolean).map((x) => "\n" + x).join("") + `

🏦 *Datos bancarios*
- Banco: ${BANCO.banco}
- CBU: ${BANCO.cbu}
- Alias: ${BANCO.alias}
- CUIT: ${BANCO.cuit}

Por favor enviar el comprobante indicando la unidad. ¡Gracias!`;
  const n = tel ? /^54/.test(tel) && tel.length >= 12 ? tel : "549" + tel : "";
  return `https://wa.me/${n}?text=${encodeURIComponent(msg)}`;
}
function waUnidad(uid = S.sel) {
  const u = S.units.find((x) => x.id === uid), l = S.liqs[uid];
  if (!u || !l) return toast("Sin liquidación.", "error");
  window.open(waUrl(tels(u)[0]?.tel || "", [{ u, l, t: tot(l) }]), "_blank");
}
const envios = () => S.priv["envios_" + S.pid] || {};
function armarCola() {
  const solo = document.querySelector('input[name="cola-modo"]:checked')?.value === "deudores";
  const g = /* @__PURE__ */ new Map(), sinTel = [];
  S.units.forEach((u) => {
    const l = S.liqs[u.id];
    if (u.sinEntregar || !l) return;
    const t = tot(l);
    if (solo && t.saldo <= 5e-3) return;
    const L = tels(u);
    if (!L.length) {
      sinTel.push(uname(u));
      return;
    }
    L.forEach((x) => {
      if (!g.has(x.tel)) g.set(x.tel, []);
      g.get(x.tel).push({ u, l, t });
    });
  });
  S.colaAll = [...g.entries()];
  S.cola = S.colaAll.filter(([tel]) => !envios()[tel]);
  const fin = !S.cola.length;
  $("cola-btn").classList.toggle("hidden", fin);
  $("cola-info").innerHTML = !S.colaAll.length ? "No hay contactos con teléfono para enviar." : fin ? "Listo: todos los contactos ya recibieron el mensaje de este período." : `<b>Pendientes: ${S.cola.length} de ${S.colaAll.length}</b><br><span class="text-xs text-slate-400">Siguiente: ${S.cola[0][1].map((i) => esc(uname(i.u))).join(", ")}</span>`;
  $("cola-sin").textContent = sinTel.length ? `Sin teléfono (${sinTel.length}): ${sinTel.slice(0, 15).join(", ")}${sinTel.length > 15 ? "…" : ""}` : "";
}
function abrirCola() {
  if (!S.pid) return toast("No hay período seleccionado.", "error");
  openModal("m-cola");
  armarCola();
}
function colaModo() {
  armarCola();
}
async function colaSiguiente() {
  if (!S.cola.length) return;
  const [tel, it] = S.cola[0];
  window.open(waUrl(tel, it), "_blank");
  const map = { ...envios(), [tel]: hoy() };
  S.priv["envios_" + S.pid] = map;
  armarCola();
  await setDoc(doc(db, "privado", "envios_" + S.pid), map);
}
async function colaReiniciar() {
  if (!await confirmar("Se vuelven a mostrar todos los contactos como pendientes, para enviar de nuevo.", { titulo: "¿Reiniciar los envíos?", boton: "Reiniciar", peligro: true })) return;
  S.priv["envios_" + S.pid] = {};
  armarCola();
  await setDoc(doc(db, "privado", "envios_" + S.pid), {});
}
function mensajeGrupo() {
  const p = per(), url = /^https?:$/.test(location.protocol) ? location.origin + location.pathname : "";
  return `🏢 *TORRE AYMARÁ (Posadas)*
Ya están cargadas las expensas del período *${plabel(S.pid)}*.

📅 *Vencimiento:* ${fdate(p.vencimiento)}
` + (url ? `🔎 Consultá el importe de tu unidad (UF o cochera) y descargá tu liquidación en: ${url}
` : "") + `ℹ️ Pagos posteriores al vencimiento: +${p.recargo1}% el mes siguiente (dentro del mes) o +${p.recargo2}% (mes posterior).` + [p.urlEmsa && `🔗 Factura EMSA: ${p.urlEmsa}`, p.urlSamsa && `🔗 Factura SAMSA: ${p.urlSamsa}`].filter(Boolean).map((x) => "\n" + x).join("") + `

🏦 *Datos bancarios*
- Banco: ${BANCO.banco}
- CBU: ${BANCO.cbu}
- Alias: ${BANCO.alias}
- CUIT: ${BANCO.cuit}

Por favor enviar el comprobante indicando UF o cochera. ¡Gracias!`;
}
async function copiarGrupo() {
  if (!S.pid) return toast("No hay período seleccionado.", "error");
  const t = mensajeGrupo();
  try {
    await navigator.clipboard.writeText(t);
  } catch (e) {
    const a = document.createElement("textarea");
    a.value = t;
    document.body.appendChild(a);
    a.select();
    document.execCommand("copy");
    a.remove();
  }
  toast("Mensaje copiado. Pegalo en el grupo de WhatsApp.");
}
async function importarTelefonos(input) {
  const file = input.files[0];
  if (!file) return;
  let P;
  try {
    P = JSON.parse(await file.text());
  } catch (e) {
    input.value = "";
    return toast("El archivo no es un JSON válido.", "error");
  }
  if (!Array.isArray(P.deptos)) {
    input.value = "";
    return toast("Formato no reconocido. Usá telefonos.json.", "error");
  }
  const lote = [], sin = [];
  let c = 0;
  P.deptos.forEach((e) => {
    const u = S.units.find((x) => x.tipo === "depto" && String(x.piso) === String(e.piso) && x.letra === e.letra);
    if (!u) return sin.push(`${e.piso}° ${e.letra}`);
    const L = (e.telefonos || []).map((x) => ({ tel: telOk(x.tel), nombre: x.nombre || "", rol: x.rol || "" })).filter((x) => x.tel);
    if (L.length) {
      lote.push({ id: u.id, L });
      c += L.length;
    }
  });
  if (!lote.length) {
    input.value = "";
    return toast("No se encontró ninguna unidad para cargar.", "error");
  }
  if (!await confirmar(`Se cargan ${c} contactos de ${lote.length} unidades. Reemplaza los teléfonos que esas unidades tengan hoy. Las demás unidades no se tocan.` + (sin.length ? `

No están en el padrón: ${sin.join(", ")}.` : ""), { titulo: "¿Cargar los teléfonos?", boton: "Cargar teléfonos" })) {
    input.value = "";
    return;
  }
  await commit(lote.map((o) => (b) => b.set(doc(db, "privado", o.id), { telefonos: o.L })));
  input.value = "";
  await cargarPrivados();
  renderAll();
  poblarEdit();
  toast(`Teléfonos cargados: ${c} contactos en ${lote.length} unidades.`);
}
