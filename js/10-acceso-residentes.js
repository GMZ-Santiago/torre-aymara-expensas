'use strict';
const claveUsuario = () => S.isAdmin ? "adm" : S.res || "";
function ufDeCochera(u) {
  const m = String(u.ufVinculada || "").match(/^(\d+)\s*([A-Za-z])/);
  return m ? S.units.find((x) => x.tipo === "depto" && String(x.piso) === m[1] && x.letra === m[2].toUpperCase()) : null;
}
const palabras = (t) => new Set(String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/[^a-z]+/).filter((w) => w.length >= 4));
const comparten = (a, b) => {
  const A = palabras(a);
  return [...palabras(b)].some((w) => A.has(w));
};
const num8 = (t) => String(t || "").replace(/\D/g, "").slice(-8);
async function cargarSolic() {
  S.solic = null;
  if (!S.res) return;
  try {
    const d = await getDoc(doc(db, "solicitudes", S.res));
    S.solic = d.exists() ? d.data() : null;
  } catch (e) {
  }
}
async function refrescarAcceso() {
  if (!S.res) return;
  try {
    S.cache = {};
    S.liqs = {};
    await cargarSolic();
    S.units = (await leerUnidades()).lista.sort(porNumero);
    await Promise.all([cargarPrivados(), cargarPeriodo()]);
    cargadoAdm = claveUsuario();
    toast(S.units.length ? "Listo, ya tenés acceso." : "Todavía no hay novedades.");
  } catch (e) {
    toast("No se pudo actualizar (" + (e.code || e.message) + ").", "error");
  }
  renderAll();
}
function loginModo(m) {
  $("lg-in").classList.toggle("hidden", m !== "in");
  $("lg-reg").classList.toggle("hidden", m !== "reg");
  $("lg-ttl").textContent = m === "in" ? "Ingresá a tus expensas" : S.user ? "Pedir acceso a una unidad" : "Registrate";
  $("rg-cuenta").classList.toggle("hidden", !!S.user);
  $("rg-volver").classList.toggle("hidden", !!S.user);
  $("rg-msg").textContent = "";
}
function regFila(k, u, r) {
  const box = $("rg-items");
  if (box.children.length >= 6) return;
  const d = document.createElement("div");
  d.className = "rg-it grid grid-cols-[5.5rem_1fr_6.5rem] gap-2";
  d.innerHTML = `<select class="inp rg-k" aria-label="Tipo" onchange="this.parentNode.querySelector('.rg-u').placeholder = this.value === 'd' ? '4 B' : '28'"><option value="d">Depto</option><option value="c">Cochera</option></select><input class="inp rg-u" maxlength="12" aria-label="Unidad" placeholder="4 B"><select class="inp rg-r" aria-label="Sos"><option value="propietario">Propietario</option><option value="inquilino">Inquilino</option></select>`;
  if (k) {
    d.querySelector(".rg-k").value = k;
    d.querySelector(".rg-u").value = u || "";
    d.querySelector(".rg-r").value = r || "propietario";
  }
  box.appendChild(d);
}
function abrirRegistro() {
  loginModo("reg");
  $("rg-items").innerHTML = "";
  regFila();
  ["rg-mail", "rg-pass", "rg-pass2"].forEach((i) => $(i).value = "");
  $("rg-nombre").value = S.solic && S.solic.nombre || "";
  $("rg-tel").value = S.solic && S.solic.tel || "";
  openModal("m-login");
  setTimeout(() => $("rg-nombre").focus(), 50);
}
const abrirSolicitud = () => S.res ? abrirRegistro() : abrirRegistro();
async function registrar() {
  const msg = (t) => {
    $("rg-msg").textContent = t;
  };
  const nombre = $("rg-nombre").value.trim(), tel = $("rg-tel").value.trim(), mail = $("rg-mail").value.trim().toLowerCase(), p1 = $("rg-pass").value, p2 = $("rg-pass2").value;
  const items = [...document.querySelectorAll(".rg-it")].map((r) => ({ k: r.querySelector(".rg-k").value, u: r.querySelector(".rg-u").value.trim(), r: r.querySelector(".rg-r").value })).filter((x) => x.u);
  if (nombre.length < 3) return msg("Escribí tu nombre y apellido.");
  if (tel.replace(/\D/g, "").length < 8) return msg("Escribí un teléfono válido.");
  if (!S.user) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) return msg("Escribí un email válido.");
    if (p1.length < 8) return msg("La contraseña debe tener al menos 8 caracteres.");
    if (p1 !== p2) return msg("Las contraseñas no coinciden.");
  }
  if (!items.length) return msg("Indicá al menos una unidad.");
  for (const x of items) {
    if (x.k === "d" && !/^\d{1,2}\s*[A-Za-z]$/.test(x.u)) return msg(`“${x.u}” no es un departamento válido. Escribí piso y letra, por ejemplo 4 B.`);
    if (x.k === "c" && !/^\d{1,3}\s*[Cc]?$/.test(x.u)) return msg(`“${x.u}” no es una cochera válida. Escribí solo el número, por ejemplo 12.`);
  }
  const btn = $("rg-btn");
  btn.disabled = true;
  msg("");
  try {
    let u = S.user, reingreso = false;
    if (!u) {
      try {
        u = (await createUserWithEmailAndPassword(auth, mail, p1)).user;
      } catch (e0) {
        if (e0.code !== "auth/email-already-in-use") throw e0;
        try {
          u = (await signInWithEmailAndPassword(auth, mail, p1)).user;
          reingreso = true;
        } catch (e1) {
          throw e0;
        }
        let adm = false;
        try {
          adm = (await getDoc(doc(db, "admins", u.uid))).exists();
        } catch (e2) {
        }
        if (adm) {
          await signOut(auth);
          btn.disabled = false;
          return msg("Ese mail es de la administración. Usá otro mail para registrarte como vecino.");
        }
      }
    }
    const base = { nombre: nombre.slice(0, 80), tel: tel.slice(0, 30), items, estado: "pendiente" };
    const ya = (await getDoc(doc(db, "solicitudes", u.uid))).exists();
    if (reingreso && ya) {
      S.res = S.res || u.uid;
      await cargarSolic();
      closeModal("m-login");
      renderAll();
      return toast("Ya tenías una cuenta: ingresaste. Si necesitás otra unidad, usá “Pedir otra unidad”.");
    }
    if (ya) await updateDoc(doc(db, "solicitudes", u.uid), base);
    else await setDoc(doc(db, "solicitudes", u.uid), { ...base, email: String(u.email || mail).slice(0, 120), creada: serverTimestamp() });
    S.res = S.res || u.uid;
    await cargarSolic();
    closeModal("m-login");
    renderAll();
    toast("Pedido enviado. La administración lo revisa y te habilita.");
  } catch (e) {
    const c = e && e.code;
    console.error("registro", e);
    msg(c === "auth/network-request-failed" ? "Sin conexión con el servidor. Revisá tu internet e intentá de nuevo." : c === "auth/admin-restricted-operation" || c === "auth/operation-not-allowed" ? "El registro está deshabilitado en Firebase (" + c + "). Avisale a la administración." : c === "auth/email-already-in-use" ? "Ese mail ya está registrado. Ingresá con tu contraseña o usá “Olvidé mi contraseña”." : c === "auth/invalid-email" ? "El email no es válido." : c === "auth/weak-password" ? "La contraseña es muy débil." : c === "auth/too-many-requests" ? "Demasiados intentos. Esperá unos minutos." : c === "permission-denied" ? "No se pudo enviar el pedido (permisos). Avisale a la administración." : "No se pudo completar (" + (c || e && e.message || "error") + "). Sacale una captura a este mensaje y mandásela a la administración.");
  }
  btn.disabled = false;
}
async function recuperarClave() {
  const mail = $("l-mail").value.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) return toast("Escribí tu email arriba y volvé a tocar “Olvidé mi contraseña”.", "error");
  try {
    await sendPasswordResetEmail(auth, mail);
  } catch (e) {
    if (e.code === "auth/too-many-requests") return toast("Demasiados intentos. Esperá unos minutos.", "error");
  }
  toast("Si ese mail está registrado, te enviamos un enlace para crear una contraseña nueva. Revisá también el spam.");
}
