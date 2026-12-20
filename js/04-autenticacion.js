'use strict';
onAuthStateChanged(auth, async (user) => {
  S.user = user;
  S.isAdmin = false;
  S.res = null;
  S.turPriv = null;
  if (user) {
    const em = user.email || "";
    if (em.endsWith("@" + RES_DOM)) S.res = em.split("@")[0];
    else {
      try {
        S.isAdmin = (await getDoc(doc(db, "admins", user.uid))).exists();
      } catch (e) {
      }
      if (!S.isAdmin) toast("Este usuario no tiene permisos de administrador.", "error");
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
  } else {
    S.quejas = null;
  }
});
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
    loginModo("res");
    loginPrellenar();
    openModal("m-login");
    setTimeout(() => $($("r-unidad").value ? "r-clave" : "r-unidad").focus(), 50);
    return;
  }
  if (!S.isAdmin) {
    toast("Sin permisos de administrador.", "error");
    return;
  }
  prefillAdmin();
  openModal("m-admin");
}
