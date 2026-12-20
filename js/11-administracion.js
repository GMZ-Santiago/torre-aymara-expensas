'use strict';
function prefillAdmin() {
  const p = S.periodos[0] || {}, m = nextMonth(p.id), set = (id, v) => $(id).value = v ?? "";
  $("c-aviso").value = S.gen.aviso || "";
  $("c-fondo").value = S.gen.fondoUrl || "";
  set("g-mes", m);
  set("g-venc", m + "-10");
  ["g-nroemsa", "g-emsa", "g-nrosamsa", "g-samsa", "g-urlemsa", "g-urlsamsa"].forEach((i) => set(i, ""));
  const cs = S.units.filter((u) => u.tipo === "cochera"), m2c = cs.reduce((a, u) => a + u.m2, 0), vis = S.pid === p.id;
  const totC = (campo) => vis && cs.some((u) => S.liqs[u.id]) ? r2(cs.reduce((a, u) => a + (S.liqs[u.id]?.[campo] || 0), 0)) : "";
  set("g-pres", p.presupuestoOrd ?? 1e7);
  set("g-tasa", p.tasaUF ?? "");
  set("g-tasam2", p.tasaCoch ?? (p.tasaM2Coch != null ? r2(m2c * p.tasaM2Coch) : totC("tasa")));
  set("g-m2c", p.ordCoch ?? (p.valorM2Coch != null ? r2(m2c * p.valorM2Coch) : totC("ord")));
  set("g-extuf", p.extUF ?? 25e3);
  set("g-extuc", p.extUC ?? 6e3);
  set("g-pemsa", p.pctEmsaUF ?? 87.68);
  set("g-r1", p.recargo1 ?? 5);
  set("g-r2", p.recargo2 ?? 10);
  poblarEdit();
}
async function guardarAviso() {
  await setDoc(doc(db, "config", "general"), { aviso: $("c-aviso").value.trim() }, { merge: true });
  S.gen.aviso = $("c-aviso").value.trim();
  renderAll();
  toast("Aviso guardado.");
}
async function generarPeriodo() {
  const n = (id) => $(id).value === "" ? null : parseFloat($(id).value), mes = $("g-mes").value, venc = $("g-venc").value;
  const c = {
    vencimiento: venc,
    emsa: n("g-emsa"),
    samsa: n("g-samsa"),
    presupuestoOrd: n("g-pres"),
    tasaUF: n("g-tasa"),
    tasaCoch: n("g-tasam2"),
    extUF: n("g-extuf"),
    extUC: n("g-extuc"),
    ordCoch: n("g-m2c"),
    recargo1: n("g-r1"),
    recargo2: n("g-r2"),
    pctEmsaUF: n("g-pemsa"),
    nroEmsa: $("g-nroemsa").value.trim(),
    nroSamsa: $("g-nrosamsa").value.trim(),
    urlEmsa: $("g-urlemsa").value.trim(),
    urlSamsa: $("g-urlsamsa").value.trim()
  };
  const req = ["emsa", "samsa", "presupuestoOrd", "tasaUF", "tasaCoch", "extUF", "extUC", "ordCoch", "recargo1", "recargo2", "pctEmsaUF"];
  if (!mes || !venc || req.some((k) => c[k] === null || isNaN(c[k]) || c[k] < 0)) return toast("Completá el mes, el vencimiento y todos los importes.", "error");
  if (c.pctEmsaUF > 100) return toast("El porcentaje de EMSA para las UF no puede superar 100.", "error");
  if (!S.units.length) return toast("No hay unidades cargadas.", "error");
  const existe = S.periodos.some((x) => x.id === mes);
  if (!await confirmar(existe ? `El período ${plabel(mes)} ya existe. Se recalculan los importes: se conservan los pagos, pero se pierden los ajustes manuales.` : `Se va a generar la liquidación de ${plabel(mes)} para todas las unidades.`, { titulo: existe ? "¿Recalcular el período?" : "¿Generar el período?", boton: existe ? "Recalcular" : "Generar", peligro: existe })) return;
  const prevId = S.periodos.map((x) => x.id).filter((i) => i < mes).sort().pop(), pc = S.periodos.find((x) => x.id === prevId);
  const prevL = prevId ? await leerLiqs(prevId, true, true) : {}, curL = existe ? await leerLiqs(mes, true, true) : {};
  const porUF = (a, b) => numOrden(a) - numOrden(b) || (a.orden || 0) - (b.orden || 0);
  const ufs = S.units.filter((u) => u.tipo === "depto").sort(porUF), w = ufs.map((u) => u.m2), idx = {};
  ufs.forEach((u, i) => idx[u.id] = i);
  const cos = S.units.filter((u) => u.tipo === "cochera").sort(porUF), wc = cos.map((u) => u.m2), idc = {};
  cos.forEach((u, i) => idc[u.id] = i);
  const ordC = prorratear(wc, c.ordCoch), tasC = prorratear(wc, c.tasaCoch);
  const ordUF = prorratear(w, c.presupuestoOrd), emsaUF = r2(c.emsa * c.pctEmsaUF / 100), emsaUC = r2(c.emsa - emsaUF), srvC = prorratear(wc, emsaUC), srvUF = prorratear(w, r2(emsaUF + c.samsa)), tasUF = prorratear(w, c.tasaUF), ops = [], pubMap = {};
  S.units.forEach((u) => {
    const i = idx[u.id];
    const l = u.tipo === "depto" ? { ord: ordUF[i], serv: srvUF[i], ext: c.extUF, tasa: tasUF[i] } : { ord: ordC[idc[u.id]], serv: srvC[idc[u.id]], ext: c.extUC, tasa: tasC[idc[u.id]] };
    Object.assign(l, { deudaAnterior: 0, recargo: 0, pagos: curL[u.id]?.pagos || [] });
    const pv = prevL[u.id];
    if (u.sinEntregar) {
      l.fid = true;
      l.pagos = [];
    } else if (pv && !pv.fid) {
      l.deudaAnterior = tot(pv).saldo;
      l.recargo = calcMora(pv, pc);
    }
    ops.push(...opsLiq(mes, u.id, l));
    pubMap[u.id] = splitLiq(l)[0];
  });
  ops.push((b) => b.set(doc(db, "periodos", mes), c));
  ops.push((b) => b.set(doc(db, "config", "general"), { periodoActual: mes }, { merge: true }));
  await commit(ops);
  await publicarCopia(mes, pubMap);
  S.pid = mes;
  await cargar();
  closeModal("m-admin");
  toast(`Período ${plabel(mes)} ${existe ? "recalculado" : "generado"}.`);
  if (!existe && await confirmar(`Se generó la liquidación de ${plabel(mes)}. ¿Querés enviar ahora las expensas por WhatsApp?`, { titulo: "Período generado", boton: "Ir a enviar" })) abrirCola();
}
function poblarEdit() {
  const t = $("e-tipo").value;
  $("e-unit").innerHTML = S.units.filter((u) => u.tipo === t).map((u) => `<option value="${esc(u.id)}">${esc(ufull(u))} - ${esc(ocup(u))}</option>`).join("");
  cargarEdit();
}
function cargarEdit() {
  const u = S.units.find((x) => x.id === $("e-unit").value), set = (i, v) => $(i).value = v ?? "";
  if (!u) return;
  const l = S.liqs[u.id], pv = S.priv[u.id] || {}, dep = u.tipo === "depto";
  set("e-piso", u.piso);
  set("e-letra", dep ? u.letra : "");
  set("e-num", dep ? u.uf : u.uc);
  set("e-nro", dep ? "" : u.nro);
  set("e-m2", u.m2);
  set("e-ocup", ocup(u));
  set("e-tel", fmtTels(telsPropios(u)));
  $("e-sin").checked = !!u.sinEntregar;
  set("e-ord", l?.ord);
  set("e-serv", l?.serv);
  set("e-ext", l?.ext);
  set("e-tasa", l?.tasa);
  set("e-deuda", l?.deudaAnterior);
  set("e-rec", l?.recargo);
}
const PADRON_UC = [[1, "P.B.", 130, "1 C", "17 B"], [2, "P.B.", 131, "2 C", "5 B"], [3, "P.B.", 132, "3 C", "10 G"], [4, "P.B.", 133, "4 C", "17 A"], [5, "P.B.", 134, "5 C", "9 E"], [6, "P.B.", 135, "6 C", "15 E"], [7, "P.B.", 136, "7 C", "15 I"], [8, "P.B.", 137, "8 C", "16 C"], [9, "P.B.", 138, "9 C", "4 E"], [10, "P.B.", 139, "10 C", "10 C"], [11, "P.B.", 140, "11 C", ""], [12, "P.B.", 141, "12 C", ""], [13, "Piso 1", 142, "13 C", ""], [14, "Piso 1", 143, "14 C", "13 G"], [15, "Piso 1", 144, "15 C", "15 C"], [16, "Piso 1", 145, "16 C", ""], [17, "Piso 1", 146, "17 C", "13 D"], [18, "Piso 1", 147, "18 C", "10 D"], [19, "Piso 1", 148, "19 C", "12 E"], [20, "Piso 1", 149, "20 C", "9 A"], [21, "Piso 1", 150, "21 C", "9 D"], [22, "Piso 1", 151, "22 C", "15 C"], [23, "Piso 1", 152, "23 C", "16 G"], [24, "Piso 1", 153, "24 C", ""], [25, "Piso 1", 154, "25 C", "16 H"], [26, "Piso 1", 155, "26 C", "8 C"], [27, "Piso 1", 156, "27 C", "8 C"], [28, "Piso 1", 157, "28 C", "6 E"], [29, "Piso 1", 158, "29 C", ""], [30, "Piso 1", 159, "30 C", ""], [31, "Piso 1", 160, "31 C", "8 G"], [32, "Piso 1", 161, "32 C", ""], [33, "Piso 2", 162, "33 C", ""], [34, "Piso 2", 163, "34 C", "10 A"], [35, "Piso 2", 164, "35 C", "17 E"], [36, "Piso 2", 165, "36 C", ""], [37, "Piso 2", 166, "37 C", "6 I"], [38, "Piso 2", 167, "38 C", ""], [39, "Piso 2", 168, "39 C", "14 C"], [40, "Piso 2", 169, "40 C", "11 A"], [41, "Piso 2", 170, "41 C", ""], [42, "Piso 2", 171, "42 C", "15 A"], [43, "Piso 2", 172, "43 C", "11 C"], [44, "Piso 2", 173, "44 C", "11 H"], [45, "Piso 2", 174, "45 C", "7 E"], [46, "Piso 2", 175, "46 C", "10 E"], [47, "Piso 2", 176, "47 C", "7 G"], [48, "Piso 2", 177, "48 C", "16 E"], [49, "Piso 2", 178, "49 C", ""], [50, "Piso 2", 179, "50 C", "18 E"], [51, "Piso 2", 180, "51 C", "17 D"], [52, "Piso 2", 181, "52 C", ""], [53, "Piso 3", 182, "53 C", ""], [54, "Piso 3", 183, "54 C", "13 A"], [55, "Piso 3", 184, "55 C", ""], [56, "Piso 3", 185, "56 C", "5 A"], [57, "Piso 3", 186, "57 C", ""], [58, "Piso 3", 187, "58 C", "16 F"], [59, "Piso 3", 188, "59 C", ""], [60, "Piso 3", 189, "60 C", ""], [61, "Piso 3", 190, "61 C", ""], [62, "Piso 3", 191, "62 C", ""], [63, "Piso 3", 192, "63 C", ""], [64, "Piso 3", 193, "64 C", ""], [65, "Piso 3", 194, "65 C", ""], [66, "Piso 3", 195, "66 C", "13 B"], [67, "Piso 3", 196, "67 C", "14 E"], [68, "Piso 3", 197, "68 C", "14 G"], [69, "Piso 3", 198, "69 C", "11 G"], [70, "Piso 3", 199, "70 C", "7 D / 17 E"], [71, "Piso 3", 200, "71 C", ""], [72, "Piso 3", 201, "72 C", "6 F"]];
async function completarCocheras() {
  const mapa = Object.fromEntries(PADRON_UC.map((r) => [r[0], r]));
  const numDe = (u) => {
    for (const v of [u.nro, u.nombre, u.uc, u.num]) {
      const m = String(v ?? "").match(/\d+/);
      if (m && (v === u.nro || v === u.nombre || mapa[+m[0]])) return +m[0];
    }
    return NaN;
  };
  const falta = S.units.filter((u) => u.tipo === "cochera" && (!u.nro || !u.piso || typeof u.uc !== "number"));
  const lista = falta.map((u) => [u, mapa[numDe(u)]]).filter((x) => x[1]);
  if (!falta.length) return toast("Todas las cocheras ya tienen sus datos completos.");
  if (!lista.length) return toast("No pude identificar el número de las cocheras incompletas.", "error");
  if (!await confirmar(`Se completan piso, N° de UC, N° de cochera y depto vinculado de ${lista.length} cocheras (los pagos, saldos y titulares no se tocan).`, { titulo: "¿Completar cocheras?", boton: "Completar" })) return;
  const ops = lista.map(([u, r]) => {
    Object.assign(u, { piso: u.piso || r[1], uc: r[2], nro: r[3] });
    if (r[4] && !u.ufVinculada) u.ufVinculada = r[4];
    const { id, ...resto } = u;
    return (b) => b.set(doc(db, "unidades", id), clean(resto));
  });
  await commit(ops);
  S.units.sort(porNumero);
  await publicarCopia();
  renderAll();
  poblarEdit();
  toast(`${lista.length} cocheras completadas.` + (falta.length > lista.length ? ` ${falta.length - lista.length} no se pudieron identificar.` : ""));
}
async function guardarUnidad() {
  const u = S.units.find((x) => x.id === $("e-unit").value);
  if (!u) return;
  const dep = u.tipo === "depto", m2 = parseFloat($("e-m2").value), piso = $("e-piso").value.trim(), numero = parseInt($("e-num").value);
  if (!(m2 > 0)) return toast("Completá la superficie (m²).", "error");
  Object.assign(u, { m2, sinEntregar: $("e-sin").checked, ocupante: $("e-ocup").value.trim() });
  if (piso) u.piso = dep && !isNaN(+piso) ? +piso : piso;
  if (dep) {
    if ($("e-letra").value.trim()) u.letra = $("e-letra").value.trim().toUpperCase();
    if (!isNaN(numero)) u.uf = numero;
  } else {
    if (!isNaN(numero)) u.uc = numero;
    if ($("e-nro").value.trim()) u.nro = $("e-nro").value.trim();
  }
  u.acc = accOf(u);
  S.priv[u.id] = { telefonos: parseTels($("e-tel").value) };
  const num = (i) => parseFloat($(i).value) || 0, { id, ...resto } = u, ops = [
    (b) => b.set(doc(db, "unidades", u.id), clean(resto)),
    (b) => b.set(doc(db, "privado", u.id), S.priv[u.id])
  ];
  const l = S.liqs[u.id];
  if (l && $("e-ord").value !== "") {
    Object.assign(l, { ord: num("e-ord"), serv: num("e-serv"), ext: num("e-ext"), tasa: num("e-tasa"), deudaAnterior: num("e-deuda"), recargo: num("e-rec") });
    if (u.sinEntregar) {
      l.fid = true;
      l.pagos = [];
    } else delete l.fid;
    ops.push(...opsLiq(S.pid, u.id, l));
  }
  await commit(ops);
  if (l && $("e-ord").value !== "") await propagarSiguiente(S.pid, u.id, l);
  await publicarCopia(S.pid);
  renderAll();
  poblarEdit();
  $("e-unit").value = u.id;
  cargarEdit();
  toast("Cambios guardados. Si cambiaste m² o el estado de entrega, recalculá el período.");
}
async function agregarUnidad() {
  const tipo = $("n-tipo").value, dep = tipo === "depto", piso = $("n-piso").value.trim(), letra = $("n-letra").value.trim().toUpperCase();
  const m2 = parseFloat($("n-m2").value), numero = parseInt($("n-num").value);
  if (!piso || !(m2 > 0) || isNaN(numero) || dep && !letra) return toast("Completá piso, letra (UF), número y superficie.", "error");
  const id = `${tipo}_${Date.now().toString(36)}`, orden = Math.max(0, ...S.units.filter((x) => x.tipo === tipo).map((x) => x.orden || 0)) + 1;
  const base = { tipo, m2, orden, sinEntregar: $("n-sin").checked, ocupante: $("n-ocup").value.trim() };
  const u = dep ? { ...base, piso: isNaN(+piso) ? piso : +piso, letra, uf: numero } : { ...base, piso, uc: numero, nro: $("n-nro").value.trim() };
  u.acc = accOf({ ...u, id });
  const pv = { telefonos: parseTels($("n-tel").value) };
  await commit([(b) => b.set(doc(db, "unidades", id), clean(u)), (b) => b.set(doc(db, "privado", id), pv)]);
  S.units.push({ id, ...u });
  S.units.sort(porNumero);
  S.priv[id] = pv;
  await publicarCopia();
  renderAll();
  poblarEdit();
  ["n-piso", "n-letra", "n-num", "n-nro", "n-m2", "n-ocup", "n-tel"].forEach((i) => $(i).value = "");
  toast(`${uname(u)} agregada. Recalculá el período para incluirla en la liquidación.`);
}
async function borrarUnidad() {
  const u = S.units.find((x) => x.id === $("e-unit").value);
  if (!u) return;
  if (!await confirmar(`Se elimina ${ufull(u)} del padrón. Los períodos ya liquidados conservan su historial.`, { titulo: "¿Eliminar la unidad?", boton: "Eliminar", peligro: true })) return;
  await commit([(b) => b.delete(doc(db, "unidades", u.id)), (b) => b.delete(doc(db, "privado", u.id))]);
  S.units = S.units.filter((x) => x.id !== u.id);
  delete S.priv[u.id];
  await publicarCopia();
  renderAll();
  poblarEdit();
  toast("Unidad eliminada.");
}
async function protegerDatos() {
  if (!await confirmar("Se mueven los pagos, saldos anteriores y recargos de todos los períodos a una zona que solo lee el administrador. No se pierde ningún dato.", { titulo: "¿Proteger los datos de cobranza?", boton: "Proteger ahora" })) return;
  const ops = [];
  let n = 0;
  for (const p of S.periodos) {
    const docs = (await getDocs(collection(db, "periodos", p.id, "liq"))).docs;
    for (const d of docs) {
      const l = d.data();
      if (!PRIV_KEYS.some((k) => k in l)) continue;
      const [pub, pri] = splitLiq(l);
      n++;
      ops.push((b) => b.set(doc(db, "periodos", p.id, "cuenta", d.id), clean(pri), { merge: true }), (b) => b.set(doc(db, "periodos", p.id, "liq", d.id), clean(pub)));
    }
  }
  if (!ops.length) return toast("Todo ya estaba protegido.");
  await commit(ops);
  S.cache = {};
  await cargar();
  toast(`${n} liquidaciones protegidas.`);
}
async function eliminarPeriodo() {
  const id = S.pid;
  if (!id) return toast("No hay período seleccionado.", "error");
  if (!await confirmar(`Se borran todas las liquidaciones y pagos de ${plabel(id)}. Esta acción no se puede deshacer.`, { titulo: `¿Eliminar el período ${plabel(id)}?`, boton: "Eliminar período", peligro: true })) return;
  const liq = await leerLiqs(id, true, true), ops = Object.keys(liq).flatMap((k) => [(b) => b.delete(doc(db, "periodos", id, "liq", k)), (b) => b.delete(doc(db, "periodos", id, "cuenta", k))]);
  const resto = S.periodos.map((x) => x.id).filter((x) => x !== id).sort().pop() || null;
  ops.push((b) => b.delete(doc(db, "periodos", id)), (b) => b.delete(doc(db, "privado", "envios_" + id)), (b) => b.delete(doc(db, "publico", "liq_" + id)), (b) => b.set(doc(db, "config", "general"), { periodoActual: resto }, { merge: true }));
  await commit(ops);
  S.pid = resto;
  await cargar();
  closeModal("m-admin");
  toast(`Período ${plabel(id)} eliminado.`);
}
