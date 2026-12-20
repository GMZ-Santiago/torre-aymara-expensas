'use strict';
const quieto = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
const H = { i: 0, to: 0, t: null, pausa: false, busy: false, f: null };
const trk = $("htrack"), paneles = [...trk.children];
const mover = (i, anim) => {
  trk.style.transition = anim ? "" : "none";
  trk.style.transform = `translateX(${-i * 100 / 3}%)`;
  if (!anim) void trk.offsetWidth;
};
const preparar = (p) => {
  if (quieto) return;
  p.classList.remove("play");
  p.classList.add("pre");
};
const actuar = (p) => {
  p.classList.remove("pre");
  void p.offsetWidth;
  p.classList.add("play");
};
const estatico = (p) => p.classList.remove("pre", "play");
function puntos() {
  document.querySelectorAll(".hdot").forEach((d, n) => d.classList.toggle("on", n === (H.i === 1 ? 1 : 0)));
}
function barra(ms) {
  const b = $("hprog");
  b.classList.remove("run");
  void b.offsetWidth;
  if (ms) {
    b.style.setProperty("--dur", ms + "ms");
    b.classList.add("run");
  }
}
function agendar() {
  clearTimeout(H.t);
  barra(0);
  if (quieto || H.pausa || H.fuera || document.hidden || document.body.classList.contains("modal-open")) return;
  const ms = H.i === 1 ? 5800 : 4500;
  barra(ms);
  H.t = setTimeout(() => heroGo(1), ms);
}
function llegar() {
  if (!H.busy) return;
  clearTimeout(H.f);
  H.busy = false;
  H.i = H.to;
  actuar(paneles[H.i]);
  puntos();
  agendar();
}
function irA(t) {
  if (H.busy || t === H.i) return;
  H.busy = true;
  H.to = t;
  clearTimeout(H.t);
  barra(0);
  preparar(paneles[t]);
  requestAnimationFrame(() => {
    mover(t, true);
    H.f = setTimeout(llegar, 1400);
  });
}
function heroGo(d) {
  if (H.busy) return;
  if (d > 0 && H.i === 2) {
    mover(0, false);
    H.i = 0;
    estatico(paneles[0]);
  }
  if (d < 0 && H.i === 0) {
    mover(2, false);
    H.i = 2;
    estatico(paneles[2]);
  }
  irA(H.i + (d > 0 ? 1 : -1));
}
function heroSet(k) {
  if (H.busy) return;
  if (k === 1) return H.i === 1 ? void 0 : heroGo(H.i === 0 ? 1 : -1);
  if (H.i === 1) return heroGo(-1);
  preparar(paneles[H.i]);
  requestAnimationFrame(() => {
    actuar(paneles[H.i]);
    agendar();
  });
}
trk.addEventListener("transitionend", (e) => {
  if (e.target === trk && e.propertyName === "transform") llegar();
});
$("hero").addEventListener("mouseenter", () => {
  H.pausa = true;
  clearTimeout(H.t);
  barra(0);
});
$("hero").addEventListener("mouseleave", () => {
  H.pausa = false;
  if (!H.busy) agendar();
});
document.addEventListener("visibilitychange", () => {
  $("hero").classList.toggle("off", document.hidden || !!H.fuera);
  if (!H.busy) agendar();
});
if ("IntersectionObserver" in window) new IntersectionObserver(([e]) => {
  H.fuera = !e.isIntersecting;
  $("hero").classList.toggle("off", H.fuera || document.hidden);
  if (!H.busy) agendar();
}).observe($("hero"));
window.requestIdleCallback ? requestIdleCallback(() => libPDF().catch(() => {
}), { timeout: 8e3 }) : setTimeout(() => libPDF().catch(() => {
}), 5e3);
function iniciarCarrusel() {
  paneles.forEach(preparar);
  mover(0, false);
  setTimeout(() => {
    actuar(paneles[0]);
    agendar();
  }, 250);
}
