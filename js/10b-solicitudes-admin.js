'use strict';
const fSol = (d) => d && !isNaN(new Date(d)) ? new Date(d).toLocaleString("es-AR", { timeZone: "America/Argentina/Buenos_Aires", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";
async function cargarSolics(avisar) {
  if (!S.isAdmin) return;
  try {
    S.solics = (await getDocs(collection(db, "solicitudes"))).docs.map((d) => {
      const x = d.data(), c = x.creada;
      return { uid: d.id, ...x, f: c && c.toDate ? c.toDate() : c ? new Date(c) : null };
    }).sort((a, b) => (b.f || 0) - (a.f || 0));
  } catch (e) {
    S.solics = [];
    toast('No se pudieron leer las solicitudes. Revisá las reglas de Firestore (colección "solicitudes").', "error");
  }
  const n = S.solics.filter((x) => x.estado === "pendiente").length, el = $("n-solic");
  el.textContent = n;
  el.classList.toggle("hidden", !n);
  if (avisar && n) toast(`Hay ${n} solicitud${n > 1 ? "es" : ""} de acceso pendiente${n > 1 ? "s" : ""}.`);
  if (!$("m-solic").classList.contains("hidden")) renderSolics();
}
async function solicAbrir() {
  closeModal("m-admin");
  openModal("m-solic");
  if (!S.solics) await cargarSolics();
  renderSolics();
}
function unidadesDeItem(it) {
  const k = soloAlfa(it.u);
  if (it.k === "d") return S.units.filter((u) => u.tipo === "depto" && soloAlfa(String(u.piso) + u.letra) === k);
  const n = k.replace(/c$/, "").replace(/^0+(?=\d)/, "");
  return S.units.filter((u) => u.tipo === "cochera" && (String(parseInt(u.nro)) === n || String(u.num) === n || String(u.uc) === n || soloAlfa(u.nro) === k));
}
const concedidas = (uidv) => S.units.filter((u) => (u.uids || []).includes(uidv));
function renderSolics() {
  const box = $("so-lista");
  if (!box) return;
  if (!S.solics) {
    box.innerHTML = '<p class="text-sm text-slate-400 p-3">Cargando…</p>';
    return;
  }
  const est = $("so-est").value, q = soloAlfa($("so-q").value);
  const L = S.solics.filter((x) => (!est || x.estado === est) && (!q || soloAlfa([x.nombre, x.email, x.tel, ...(x.items || []).map((i) => i.u)].join(" ")).includes(q)));
  box.innerHTML = L.length ? L.map((x) => {
    const ckN = /* @__PURE__ */ new Set(), extra = /* @__PURE__ */ new Set(), filas = (x.items || []).map((it) => {
      const us2 = unidadesDeItem(it), rol = it.r === "inquilino" ? "inquilino" : "propietario", etq = it.k === "d" ? "Depto " : "Cochera ";
      if (!us2.length) return `<li class="text-xs text-rose-300">${etq}${esc(it.u)} (${rol}): esa unidad no existe en el padrón.</li>`;
      return us2.map((u) => {
        ckN.add(u.id);
        const t = tels(u), coincide = t.some((z) => num8(z.tel) && num8(z.tel) === num8(x.tel));
        let ex = "";
        if (it.k === "d" && rol === "propietario") S.units.filter((c) => c.tipo === "cochera" && ufDeCochera(c) === u).forEach((c) => (comparten(c.ocupante, u.ocupante) ? ckN : extra).add(c.id));
        return `<li class="text-xs text-slate-300">${etq}<b>${esc(uname(u))}</b> como <b>${rol}</b> · en el padrón figura: <span class="text-white">${esc(ocup(u) || "—")}</span>${u.rol ? ` (${esc(String(u.rol).toLowerCase())})` : ""} · <span class="${coincide ? "text-emerald-300" : "text-amber-300"}">${coincide ? "✓ el teléfono coincide" : "teléfono distinto o sin cargar"}</span></li>`;
      }).join("");
    }).join("");
    const ya = new Set(concedidas(x.uid).map((u) => u.id));
    const ids = [.../* @__PURE__ */ new Set([...ckN, ...extra, ...ya])], us = ids.map((id) => S.units.find((u) => u.id === id)).filter(Boolean);
    const cks = us.map((u) => `<label class="flex items-center gap-1.5 text-xs bg-slate-900 border border-slate-800 rounded-lg px-2 py-1"><input type="checkbox" class="sol-ck" value="${u.id}" ${ya.has(u.id) || x.estado !== "aprobada" && ckN.has(u.id) ? "checked" : ""} ${x.estado === "aprobada" ? "disabled" : ""}> ${esc(uname(u))}${u.tipo === "cochera" && !(x.items || []).some((i) => unidadesDeItem(i).includes(u)) ? extra.has(u.id) && !ckN.has(u.id) ? ' <span class="text-amber-300">(vinculada, otro titular: tildala solo si es suya)</span>' : ' <span class="text-slate-500">(vinculada)</span>' : ""}</label>`).join("");
    const col = { pendiente: "bg-amber-500/20 text-amber-300", aprobada: "bg-emerald-500/20 text-emerald-300", rechazada: "bg-rose-500/20 text-rose-300" }[x.estado] || "bg-slate-700 text-slate-300";
    const wa = x.tel ? `https://wa.me/${/^54/.test(num10(x.tel)) ? num10(x.tel) : "549" + num10(x.tel)}` : "";
    return `<div class="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-2" data-sol="${esc(x.uid)}">
      <div class="flex flex-wrap justify-between gap-2"><div><b class="text-white">${esc(x.nombre)}</b> <span class="px-2 py-0.5 rounded-full text-[10px] ${col}">${esc(x.estado)}</span><div class="text-xs text-slate-400">${esc(x.email || "")} · ${esc(x.tel || "")} · ${fSol(x.f)}</div></div>
      ${wa ? `<a href="${wa}" target="_blank" rel="noopener" class="btn bg-emerald-600 hover:bg-emerald-500 text-white self-start" aria-label="WhatsApp"><i class="fa-brands fa-whatsapp"></i></a>` : ""}</div>
      <ul class="space-y-1">${filas}</ul>
      ${x.estado === "aprobada" ? `<div class="text-[11px] text-slate-400">Unidades habilitadas (tocá × para quitar una):</div><div class="flex flex-wrap gap-2">${concedidas(x.uid).map((u) => `<span class="text-xs bg-slate-900 border border-slate-800 rounded-lg px-2 py-1">${esc(uname(u))} <button onclick="solicQuitar('${esc(x.uid)}','${u.id}')" class="text-rose-300 hover:text-rose-200 cursor-pointer" aria-label="Quitar"><i class="fa-solid fa-xmark"></i></button></span>`).join("") || '<span class="text-xs text-slate-500">Ninguna</span>'}</div>` : `<div class="text-[11px] text-slate-400">Unidades que se le van a habilitar:</div><div class="flex flex-wrap gap-2">${cks || '<span class="text-xs text-slate-500">Ninguna coincide</span>'}</div>`}
      <div class="flex flex-wrap gap-2">
        ${x.estado !== "aprobada" ? `<button onclick="solicAprobar('${esc(x.uid)}')" class="btn bg-blue-600 hover:bg-blue-500 text-white"><i class="fa-solid fa-check"></i> Aprobar</button>` : ""}
        ${x.estado === "pendiente" ? `<button onclick="solicRechazar('${esc(x.uid)}')" class="btn bg-slate-800 text-rose-300"><i class="fa-solid fa-ban"></i> Rechazar</button>` : ""}
        ${x.estado === "aprobada" ? `<button onclick="solicRechazar('${esc(x.uid)}')" class="btn bg-slate-800 text-rose-300"><i class="fa-solid fa-user-slash"></i> Quitar todo el acceso</button>` : ""}
        ${x.estado === "rechazada" ? `<button onclick="solicBorrar('${esc(x.uid)}')" class="btn bg-slate-800 text-slate-300"><i class="fa-solid fa-trash"></i> Eliminar</button>` : ""}
      </div></div>`;
  }).join("") : '<p class="text-sm text-slate-400 p-3">No hay solicitudes para mostrar.</p>';
}
const num10 = (t) => String(t || "").replace(/\D/g, "").replace(/^0+/, "").replace(/^549?(?=\d{10}$)/, "").slice(-10);
function setUids(id, f) {
  const u = S.units.find((x) => x.id === id);
  if (u) u.uids = f(u.uids || []);
}
async function solicAprobar(uidv) {
  const card = document.querySelector(`[data-sol="${CSS.escape(uidv)}"]`), ids = [...card.querySelectorAll(".sol-ck:checked")].map((i) => i.value);
  if (!ids.length) return toast("Tildá al menos una unidad.", "error");
  try {
    await commit([...ids.map((id) => (b) => b.update(doc(db, "unidades", id), { uids: arrayUnion(uidv) })), (b) => b.update(doc(db, "solicitudes", uidv), { estado: "aprobada", ok: true, resuelta: serverTimestamp() })]);
    ids.forEach((id) => setUids(id, (a) => a.includes(uidv) ? a : [...a, uidv]));
    const x = S.solics.find((z) => z.uid === uidv);
    if (x) {
      x.estado = "aprobada";
      x.ok = true;
    }
    await publicarCopia();
    cargarSolics();
    renderSolics();
    toast("Aprobado. Ya puede ingresar y ver solo esas unidades.");
  } catch (e) {
    toast("No se pudo aprobar (" + (e.code || e.message) + ").", "error");
  }
}
async function solicQuitar(uidv, id) {
  if (!await confirmar("Esa persona deja de ver esta unidad.", { titulo: "¿Quitar acceso?", boton: "Quitar", peligro: true })) return;
  try {
    await updateDoc(doc(db, "unidades", id), { uids: arrayRemove(uidv) });
    setUids(id, (a) => a.filter((z) => z !== uidv));
    await publicarCopia();
    renderSolics();
    toast("Acceso quitado.");
  } catch (e) {
    toast("No se pudo quitar (" + (e.code || e.message) + ").", "error");
  }
}
async function solicRechazar(uidv) {
  const us = concedidas(uidv), x = S.solics.find((z) => z.uid === uidv);
  if (!x) return;
  if (!await confirmar(us.length ? "Se le quita el acceso a todas sus unidades." : "Se rechaza el pedido.", { titulo: "¿Seguro?", boton: "Confirmar", peligro: true })) return;
  try {
    await commit([...us.map((u) => (b) => b.update(doc(db, "unidades", u.id), { uids: arrayRemove(uidv) })), (b) => b.update(doc(db, "solicitudes", uidv), { estado: "rechazada", ok: false, resuelta: serverTimestamp() })]);
    us.forEach((u) => setUids(u.id, (a) => a.filter((z) => z !== uidv)));
    x.estado = "rechazada";
    x.ok = false;
    await publicarCopia();
    cargarSolics();
    renderSolics();
  } catch (e) {
    toast("No se pudo completar (" + (e.code || e.message) + ").", "error");
  }
}
async function solicBorrar(uidv) {
  if (!await confirmar("Se elimina la solicitud. Si esa persona vuelve a entrar, puede pedir acceso de nuevo.", { titulo: "¿Eliminar?", boton: "Eliminar", peligro: true })) return;
  try {
    await deleteDoc(doc(db, "solicitudes", uidv));
    S.solics = S.solics.filter((z) => z.uid !== uidv);
    renderSolics();
  } catch (e) {
    toast("No se pudo eliminar.", "error");
  }
}
