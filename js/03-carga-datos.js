'use strict';
async function leerPrivados(adm = S.isAdmin) {
  const m = {};
  if (!adm) return m;
  (await getDocs(collection(db, "privado"))).forEach((d) => m[d.id] = d.data());
  return m;
}
async function cargarPrivados() {
  S.priv = await leerPrivados();
}
const PRIV_KEYS = ["deudaAnterior", "recargo", "pagos", "debe"];
const splitLiq = (l) => {
  const pub = {}, pri = {};
  for (const k in l) (PRIV_KEYS.includes(k) ? pri : pub)[k] = l[k];
  pub.total = tot(l).total;
  return [pub, pri];
};
function totV(l) {
  const t = tot(l);
  if (!S.isAdmin && !l._c && l.total != null) {
    t.total = l.total;
    t.saldo = r2(t.total - t.pagado);
  }
  return t;
}
const opsLiq = (pid, id, l) => {
  const [pub, pri] = splitLiq(l);
  return [(b) => b.set(doc(db, "periodos", pid, "liq", id), clean(pub)), (b) => b.set(doc(db, "periodos", pid, "cuenta", id), clean(pri))];
};
const copiaDe = (o) => ({ j: JSON.stringify(o), t: Date.now() });
async function publicarCopia(pid, pubMap) {
  try {
    const ops = [(b) => b.set(doc(db, "publico", "unidades"), copiaDe(S.units))];
    if (pid) {
      const m = pubMap || Object.fromEntries(Object.entries(S.cache[pid] && S.cache[pid].m || (pid === S.pid ? S.liqs : {})).map(([k, l]) => [k, splitLiq(l)[0]]));
      ops.push((b) => b.set(doc(db, "publico", "liq_" + pid), copiaDe(m)));
    }
    await commit(ops);
  } catch (e) {
    console.error(e);
    if (!publicarCopia.avisado) {
      publicarCopia.avisado = true;
      toast('No se pudo actualizar la copia pública. Revisá que las reglas de Firestore incluyan la colección "publico".', "error");
    }
  }
}
async function leerUnidades() {
  if (!S.isAdmin) {
    if (!S.res) return { lista: [], copia: true };
    return { lista: (await getDocs(query(collection(db, "unidades"), where("uids", "array-contains", S.res)))).docs.map((d) => ({ ...d.data(), id: d.id })), copia: true };
  }
  try {
    const s = await getDoc(doc(db, "publico", "unidades"));
    if (s.exists()) return { lista: JSON.parse(s.data().j), copia: true };
  } catch (e) {
  }
  return { lista: (await getDocs(collection(db, "unidades"))).docs.map((d) => ({ ...d.data(), id: d.id })), copia: false };
}
async function leerLiqs(pid, adm = S.isAdmin, directo = false) {
  const c = S.cache[pid];
  if (!directo && c && c.adm === adm) return c.m;
  if (!adm) {
    const m2 = {};
    await Promise.all(S.units.map(async (u) => {
      try {
        const [sn2, cu] = await Promise.all([getDoc(doc(db, "periodos", pid, "liq", u.id)), getDoc(doc(db, "periodos", pid, "cuenta", u.id)).catch(() => null)]);
        if (sn2.exists()) {
          m2[u.id] = { ...sn2.data() };
          if (cu && cu.exists()) Object.assign(m2[u.id], cu.data(), { _c: 1 });
        }
      } catch (e) {
      }
    }));
    S.cache[pid] = { adm, m: m2 };
    return m2;
  }
  const pSnap = directo ? Promise.resolve(null) : getDoc(doc(db, "publico", "liq_" + pid)).catch(() => null);
  const pCta = adm ? getDocs(collection(db, "periodos", pid, "cuenta")) : null;
  const sn = await pSnap, m = {};
  let hayCopia = false;
  if (sn && sn.exists()) {
    Object.assign(m, JSON.parse(sn.data().j));
    hayCopia = true;
  } else (await getDocs(collection(db, "periodos", pid, "liq"))).forEach((d) => m[d.id] = d.data());
  if (pCta) (await pCta).forEach((d) => {
    m[d.id] = { ...m[d.id] || {}, ...d.data() };
  });
  if (!directo) S.cache[pid] = { adm, m };
  const desactualizada = adm && hayCopia && Object.values(m).some((l) => l.ord != null && r2(l.total) !== tot(l).total);
  if (adm && (!hayCopia || desactualizada) && !directo) publicarCopia(pid, Object.fromEntries(Object.entries(m).map(([k, l]) => [k, splitLiq(l)[0]])));
  return m;
}
async function sincronizarCopia() {
  if (!await confirmar("Se lee todo de nuevo desde la base (unas 800 lecturas) y se regenera la copia que ven los vecinos.", { titulo: "¿Actualizar la copia pública?", boton: "Actualizar" })) return;
  S.units = (await getDocs(collection(db, "unidades"))).docs.map((d) => ({ ...d.data(), id: d.id })).sort(porNumero);
  S.cache = {};
  S.liqs = S.pid ? await leerLiqs(S.pid, S.isAdmin, true) : {};
  await publicarCopia(S.pid);
  renderAll();
  toast("Copia pública actualizada.");
}
async function cargarPeriodo() {
  S.liqs = S.pid ? await leerLiqs(S.pid) : {};
}
let cargadoAdm = null, P_CARGA = null;
async function cargar() {
  try {
    $("err").classList.add("hidden");
    const adm = S.isAdmin;
    const [u, g, p, pv, tu] = await Promise.all([leerUnidades(), getDoc(doc(db, "config", "general")), getDocs(collection(db, "periodos")), leerPrivados(adm), getDoc(doc(db, "config", "turnos")).catch(() => null)]);
    S.tur = tu && tu.exists() ? turNorm(tu.data()) : null;
    S.units = u.lista.sort(porNumero);
    S.cache = {};
    S.gen = g.exists() ? g.data() : { aviso: "" };
    S.periodos = p.docs.map((d) => ({ ...d.data(), id: d.id })).sort((a, b) => b.id.localeCompare(a.id));
    if (!S.periodos.some((x) => x.id === S.pid)) S.pid = S.gen.periodoActual && S.periodos.some((x) => x.id === S.gen.periodoActual) ? S.gen.periodoActual : S.periodos[0]?.id || null;
    S.priv = pv;
    S.liqs = S.pid ? await leerLiqs(S.pid, adm) : {};
    cargadoAdm = claveUsuario();
    if (adm && !u.copia) publicarCopia(S.pid);
  } catch (e) {
    console.error(e);
    $("err").textContent = "No se pudieron cargar los datos desde la nube (" + (e.code || e.message) + "). No se muestran datos de respaldo para evitar confusiones.";
    $("err").classList.remove("hidden");
  }
  renderAll();
}
async function cambiarPeriodo(v) {
  if (S.pid) S.hist[S.pid] = ingresosDe(S.liqs);
  S.pid = v;
  await cargarPeriodo();
  renderAll();
}
