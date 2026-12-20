'use strict';
Object.assign(window, Object.fromEntries(Object.entries({
  cambiarPeriodo,
  login,
  salir,
  adminBtn,
  tab,
  buscar,
  pagina,
  detalle,
  registrarPago,
  quitarPago,
  marcarDebe,
  descargarPDF,
  waUnidad,
  abrirCola,
  colaModo,
  colaSiguiente,
  colaReiniciar,
  copiarGrupo,
  importarTelefonos,
  loginModo,
  loginTipo,
  loginRes,
  accesosAbrir,
  accesosCrear,
  accEnviar,
  accCopiar,
  accRegenerar,
  accesosCSV,
  renderAccesos,
  abrirQueja,
  enviarQueja,
  renderQuejas,
  quejaFiltro,
  quejaGuardar,
  quejaBorrar,
  quejasCSV,
  pendientesXLSX,
  sincronizarCopia,
  leerFacturaGasto,
  leerFacturaPDF,
  filtrar,
  completarCocheras,
  heroGo,
  heroSet,
  guardarAviso,
  guardarFondo,
  protegerDatos,
  generarPeriodo,
  renderBalance,
  cargarEvolucion,
  guardarCajaCfg,
  abrirGasto,
  conceptoElegido,
  guardarGasto,
  borrarGasto,
  abrirOtro,
  guardarOtro,
  borrarOtro,
  importarServicios,
  copiarMesAnterior,
  gastosCSV,
  balancePDF,
  poblarEdit,
  cargarEdit,
  guardarUnidad,
  agregarUnidad,
  borrarUnidad,
  eliminarPeriodo,
  closeModal,
  turMesIr,
  turCambiar,
  turValor,
  turCfgAbrir,
  turGuardarRot,
  turRotQuitar,
  turRotEditar,
  turInicioOpc,
  turAgregarNov,
  turGuardar,
  turnosPDF,
  turnosCSV,
  turnosWA
}).map(([k, f]) => [k, safe(f)])));
$("mg-rubro").innerHTML = Object.entries(RUBROS).map(([k, r]) => `<option value="${k}">${r[0]}</option>`).join("");
$("dl-conceptos").innerHTML = CONCEPTOS.map((c) => `<option value="${esc(c[0])}">`).join("");
shell("depto");
shell("cochera");
aplicarFondo();
tab("depto");
iniciarCarrusel();
document.addEventListener("DOMContentLoaded", () => {
});
setInterval(() => {
  if (!document.hidden) renderPorteria();
}, 6e4);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) renderPorteria();
});
P_CARGA = cargar();
