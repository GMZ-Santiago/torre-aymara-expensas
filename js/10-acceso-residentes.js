'use strict';
const RES_DOM = "torre-aymara.app";
const mailRes = (acc) => `${acc}@${RES_DOM}`;
const claveUsuario = () => S.isAdmin ? "adm" : S.res || "";
function ufDeCochera(u) {
  const m = String(u.ufVinculada || "").match(/^(\d+)\s*([A-Za-z])/);
  return m ? S.units.find((x) => x.tipo === "depto" && String(x.piso) === m[1] && x.letra === m[2].toUpperCase()) : null;
}
function accOf(u) {
  if (u.sinEntregar) return "";
  if (u.tipo === "depto") return u.letra !== void 0 && u.piso !== "Amenities" ? "d" + soloAlfa(String(u.piso) + u.letra) : "";
  const uf = ufDeCochera(u);
  if (uf && !uf.sinEntregar) return accOf(uf);
  const k = soloAlfa(u.uc);
  return k ? "c" + k : "";
}
const PALABRAS = ["SOL", "LUNA", "MAR", "RIO", "CASA", "MESA", "PATO", "GATO", "PERRO", "LORO", "NUBE", "LAGO", "MONTE", "FLOR", "ROSA", "PINO", "ALAMO", "CEDRO", "PAN", "MIEL", "UVA", "PERA", "LIMON", "COCO", "MANGO", "TORO", "OSO", "ZORRO", "TIGRE", "LEON", "CISNE", "PAJARO", "ISLA", "PLAYA", "ARENA", "VIENTO", "LLUVIA", "NIEVE", "ESTRELLA", "CIELO", "TIERRA", "FUEGO", "ROCA", "CAMINO", "PUENTE", "TORRE", "BARCO", "TREN", "AUTO", "BICI", "RELOJ", "LLAVE", "LIBRO", "LAPIZ", "PLUMA", "GUITARRA", "PIANO", "TANGO", "MATE", "ASADO", "DULCE", "CAFE", "TE", "JUGO", "PAPEL", "COLOR", "AZUL", "VERDE", "ROJO", "BLANCO", "NEGRO", "DORADO", "PLATA", "ORO", "AMIGO", "FELIZ", "JUEGO", "RISA", "PAZ", "SUERTE", "GLOBO", "VELA", "TRIGO", "MAIZ", "PALMA", "SELVA", "RAMA", "HOJA", "BRISA", "ALBA", "TARDE", "NOCHE", "LUZ", "ECO", "ARCO", "PUMA", "YAGUA", "TUCAN", "SAPO"];
const genClave = (c) => {
  const r = new Uint32Array(2);
  crypto.getRandomValues(r);
  const m = c.main, u = m.tipo === "depto" ? soloAlfa(String(m.piso) + m.letra).toUpperCase() : "UC" + soloAlfa(m.uc).toUpperCase();
  return `${PALABRAS[r[0] % PALABRAS.length]}-${u}-${1e3 + r[1] % 9e3}`;
};
function loginPrellenar() {
  try {
    const g = JSON.parse(localStorage.getItem("ru") || "null");
    if (g) {
      $("r-tipo").value = g.t;
      $("r-unidad").value = g.u;
      loginTipo();
    }
  } catch (e) {
  }
}
function loginModo(m) {
  $("lg-res").classList.toggle("hidden", m !== "res");
  $("lg-adm").classList.toggle("hidden", m !== "adm");
  $("lg-ttl").textContent = m === "res" ? "Ingresá a tus expensas" : "Acceso de administración";
}
function loginTipo() {
  const c = $("r-tipo").value === "c";
  $("r-lbl").textContent = c ? "N° de UC (ej.: 12)" : "Piso y letra (ej.: 4 B)";
}
async function loginRes() {
  const t = $("r-tipo").value, v = soloAlfa($("r-unidad").value), clave = $("r-clave").value.trim();
  if (!v || !clave) return toast("Completá tu unidad y tu clave.", "error");
  try {
    await signInWithEmailAndPassword(auth, mailRes(t + v), clave);
    try {
      localStorage.setItem("ru", JSON.stringify({ t, u: $("r-unidad").value.trim() }));
    } catch (e) {
    }
    closeModal("m-login");
    $("r-clave").value = "";
  } catch (e) {
    toast(e.code === "auth/too-many-requests" ? "Demasiados intentos. Esperá unos minutos y probá de nuevo." : "Unidad o clave incorrecta.", "error");
  }
}
function cuentasRes() {
  const g = /* @__PURE__ */ new Map();
  S.units.forEach((u) => {
    const a = accOf(u);
    if (!a) return;
    if (!g.has(a)) g.set(a, { acc: a, us: [] });
    g.get(a).us.push(u);
  });
  return [...g.values()].map((c) => {
    c.us.sort(porNumero);
    const uf = c.us.find((u) => u.tipo === "depto");
    c.main = uf || c.us[0];
    c.ingreso = uf ? `Departamento · ${uf.piso} ${uf.letra}` : `Solo cochera · ${c.main.uc}`;
    c.nombre = [...c.us.filter((u) => u.tipo === "depto"), ...c.us.filter((u) => u.tipo !== "depto")].map(uname).join(" + ");
    c.tel = (tels(c.main)[0] || c.us.map((u) => tels(u)[0]).find(Boolean) || {}).tel || "";
    return c;
  }).sort((a, b) => porNumero(a.main, b.main));
}
const clavesMap = () => S.priv.claves && S.priv.claves.m || {};
let appSec = null;
const authSec = () => {
  appSec = appSec || initializeApp(FBCFG, "sec");
  return getAuth(appSec);
};
async function guardarClaves(m) {
  await setDoc(doc(db, "privado", "claves"), { m });
  S.priv.claves = { m };
}
function msgAcceso(c) {
  const e = clavesMap()[c.acc], url = location.origin + location.pathname, uc = c.us.filter((u) => u.tipo === "cochera");
  const como = c.main.tipo === "depto" ? `Elegí *Un departamento* y escribí *${c.main.piso} ${c.main.letra}*` : `Elegí *Solo cochera* y escribí *${c.main.uc}*`;
  return `🏢 *TORRE AYMARÁ (Posadas)*
Hola, te pasamos tu acceso personal al portal de expensas:

🔗 ${url}
👤 ${como}
🔑 Clave: *${e.c}*
(escribila tal cual, en mayúsculas y con los guiones)

Con esta clave ves únicamente tus expensas${uc.length && c.main.tipo === "depto" ? " (incluye tus cocheras)" : ""}. Por favor no la compartas.`;
}
function renderAccesos() {
  const C = cuentasRes(), m = clavesMap(), q = soloAlfa($("ac-q").value);
  const ok = C.filter((c) => m[c.acc] && m[c.acc].ok).length, falta = C.length - ok;
  $("ac-info").innerHTML = `${C.length} accesos · <b class="text-emerald-300">${ok} creados</b> · <b class="${falta ? "text-amber-300" : "text-slate-400"}">${falta} pendientes</b>`;
  $("ac-lista").innerHTML = C.filter((c) => !q || soloAlfa(c.nombre + " " + c.main.ocupante).includes(q)).map((c) => {
    const e = m[c.acc], st = !e ? ["Sin clave", "text-slate-400"] : e.conflicto ? ["Conflicto", "text-rose-300"] : e.ok ? ["Creado", "text-emerald-300"] : ["Pendiente", "text-amber-300"];
    return `<div class="flex flex-wrap items-center gap-2 py-2 border-b border-white/10 text-xs"><div class="flex-1 min-w-[150px]"><b class="text-white">${esc(c.nombre)}</b><div class="text-[10px] text-slate-400">${esc(ocup(c.main))}${c.tel ? "" : ' · <span class="text-amber-400">sin teléfono</span>'}${e && e.env ? " · enviada " + fdate(new Date(e.env).toISOString().slice(0, 10)) : ""}</div></div>
      <span class="font-mono text-slate-200 w-36">${e ? esc(e.c) : "—"}</span><span class="${st[1]} w-16">${st[0]}</span>
      <button ${e && e.ok ? "" : "disabled"} onclick="accEnviar('${c.acc}')" class="btn bg-emerald-600/20 text-emerald-300 !py-1" aria-label="WhatsApp"><i class="fa-brands fa-whatsapp"></i></button>
      <button ${e ? "" : "disabled"} onclick="accCopiar('${c.acc}')" class="btn bg-slate-800 text-slate-300 !py-1" aria-label="Copiar mensaje"><i class="fa-regular fa-copy"></i></button>
      <button ${e ? "" : "disabled"} onclick="accRegenerar('${c.acc}')" class="btn bg-slate-800 text-slate-300 !py-1" aria-label="Nueva clave" title="Nueva clave"><i class="fa-solid fa-arrows-rotate"></i></button></div>`;
  }).join("") || '<p class="text-slate-500 text-xs py-3">Sin resultados.</p>';
}
function accesosAbrir() {
  $("ac-q").value = "";
  $("ac-prog").textContent = "";
  openModal("m-accesos");
  renderAccesos();
}
async function accesosCrear() {
  if (!await confirmar("Se genera una clave para cada unidad que no tenga y se crean los accesos. Las claves ya creadas no cambian. Puede tardar unos minutos.", { titulo: "¿Crear accesos?", boton: "Crear" })) return;
  const btn = $("ac-crear");
  btn.disabled = true;
  const prog = (t) => {
    $("ac-prog").textContent = t;
  };
  try {
    prog("Preparando unidades…");
    const cambios = S.units.filter((u) => (u.acc ?? "") !== accOf(u));
    if (cambios.length) {
      await commit(cambios.map((u) => (b) => b.update(doc(db, "unidades", u.id), { acc: accOf(u) })));
      cambios.forEach((u) => {
        u.acc = accOf(u);
      });
      await publicarCopia();
    }
    const C = cuentasRes(), m = { ...clavesMap() };
    C.forEach((c) => {
      if (!m[c.acc]) m[c.acc] = { c: genClave(c), ok: false };
    });
    await guardarClaves(m);
    const sec = authSec();
    let n = 0, falla = "", i = 0;
    for (const c of C) {
      const e = m[c.acc];
      i++;
      if (e.ok) continue;
      prog(`Creando accesos… ${i} de ${C.length}`);
      try {
        await createUserWithEmailAndPassword(sec, mailRes(c.acc), e.c);
        e.ok = true;
        delete e.conflicto;
        n++;
      } catch (x) {
        if (x.code === "auth/email-already-in-use") {
          try {
            await signInWithEmailAndPassword(sec, mailRes(c.acc), e.c);
            e.ok = true;
            delete e.conflicto;
          } catch (y) {
            e.conflicto = true;
          }
        } else {
          falla = x.code || x.message;
          break;
        }
      }
      await signOut(sec).catch(() => {
      });
      if (n % 10 === 0) await guardarClaves(m);
    }
    await guardarClaves(m);
    renderAccesos();
    prog(falla ? `Se detuvo (${falla}). Esperá unos minutos y volvé a tocar “Crear accesos”: sigue donde quedó.` : `Listo: ${n} accesos nuevos.`);
  } catch (e) {
    console.error(e);
    prog("Error: " + (e.code || e.message));
  }
  btn.disabled = false;
}
async function accEnviar(acc) {
  const c = cuentasRes().find((x) => x.acc === acc), m = clavesMap();
  if (!c) return;
  const n = c.tel ? /^54/.test(c.tel) && c.tel.length >= 12 ? c.tel : "549" + c.tel : "";
  window.open(`https://wa.me/${n}?text=${encodeURIComponent(msgAcceso(c))}`, "_blank");
  m[acc].env = Date.now();
  await guardarClaves({ ...m });
  renderAccesos();
}
async function accCopiar(acc) {
  const c = cuentasRes().find((x) => x.acc === acc);
  if (!c) return;
  try {
    await navigator.clipboard.writeText(msgAcceso(c));
    toast("Mensaje copiado.");
  } catch (e) {
    toast("No se pudo copiar.", "error");
  }
}
async function accRegenerar(acc) {
  const m = { ...clavesMap() }, e = m[acc];
  if (!e) return;
  if (!await confirmar("La clave actual deja de funcionar y hay que enviarle la nueva.", { titulo: "¿Generar una clave nueva?", boton: "Generar" })) return;
  const nueva = genClave(cuentasRes().find((c) => c.acc === acc));
  if (e.ok) {
    const sec = authSec();
    try {
      const cr = await signInWithEmailAndPassword(sec, mailRes(acc), e.c);
      await updatePassword(cr.user, nueva);
      await signOut(sec);
    } catch (x) {
      return toast("No se pudo cambiar (" + (x.code || x.message) + "). Si la clave se cambió por otro medio, borrá ese usuario en Firebase → Authentication y tocá “Crear accesos”.", "error");
    }
  }
  m[acc] = { c: nueva, ok: e.ok };
  await guardarClaves(m);
  renderAccesos();
  toast("Clave nueva generada.");
}
function accesosCSV() {
  const m = clavesMap(), C = cuentasRes().filter((c) => m[c.acc]);
  if (!C.length) return toast("Primero creá los accesos.", "error");
  const cel = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`, F = [["Unidades", "Ingreso como", "Clave", "Teléfono", "Titular"]];
  C.forEach((c) => F.push([c.nombre, c.ingreso, m[c.acc].c, c.tel, ocup(c.main)]));
  descargar("Accesos_residentes_Torre_Aymara.csv", "text/csv;charset=utf-8", "\uFEFF" + F.map((f) => f.map(cel).join(";")).join("\r\n"));
  toast("CSV descargado. Guardalo en un lugar seguro.");
}
