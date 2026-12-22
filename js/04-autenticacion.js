'use strict';
addEventListener("DOMContentLoaded", () => onAuthStateChanged(auth, async (user) => {
  S.user = user;
  S.isAdmin = false;
  S.res = null;
  S.turPriv = null;
  S.solic = null;
  if (user) {
    try {
      S.isAdmin = (await getDoc(doc(db, "admins", user.uid))).exists();
    } catch (e) {
    }
    if (!S.isAdmin) {
      S.res = user.uid;
      await cargarSolic();
    }
  }
  if (P_CARGA) await P_CARGA.catch(() => {
  });
  if (cargadoAdm !== claveUsuario()) {
    S.cache = {};
    S.liqs = {};
    try {
      S.units = (await leerUnidades()).lista.sort(porNumero);
      await Promise.all([cargarPrivados(), cargarPeriodo()]);
    } catch (e) {
      console.error(e);
      toast("No se pudieron leer tus datos (" + (e.code || e.message) + ").", "error");
    }
    cargadoAdm = claveUsuario();
  }
  renderAll();
  if (S.isAdmin) {
    S.quejas = null;
    cargarQuejas().catch(() => {
    });
    S.solics = null;
    cargarSolics(true).catch(() => {
    });
  } else {
    S.quejas = null;
    S.solics = null;
  }
}));
async function login() {
  try {
    await signInWithEmailAndPassword(auth, $("l-mail").value.trim(), $("l-pass").value);
    closeModal("m-login");
    $("l-pass").value = "";
    if (S.isAdmin) adminBtn();
  } catch (e) {
    toast("Email o contraseña incorrectos.", "error");
  }
}
const salir = () => signOut(auth);
function adminBtn() {
  if (!S.user) {
    loginModo("in");
    openModal("m-login");
    setTimeout(() => $("l-mail").focus(), 50);
    return;
  }
  if (!S.isAdmin) {
    toast("Sin permisos de administrador.", "error");
    return;
  }
  prefillAdmin();
  openModal("m-admin");
}
