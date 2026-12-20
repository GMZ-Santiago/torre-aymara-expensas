'use strict';
const rng = (seed) => () => {
  seed |= 0;
  seed = seed + 1831565813 | 0;
  let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
};
function skylineSVG() {
  const R = rng(11), f = (n) => n.toFixed(1);
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 560">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#060a16"/><stop offset=".45" stop-color="#14224a"/><stop offset=".78" stop-color="#4a3f6b"/><stop offset="1" stop-color="#d9825f"/></linearGradient>
    <radialGradient id="glow" cx="1020" cy="560" r="640" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#ffb870" stop-opacity=".75"/><stop offset="1" stop-color="#ffb870" stop-opacity="0"/></radialGradient>
    <linearGradient id="glass" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2c3f6e"/><stop offset=".55" stop-color="#1a2a52"/><stop offset="1" stop-color="#0f1a38"/></linearGradient>
    <radialGradient id="moon" cx=".5" cy=".5" r=".5"><stop offset=".35" stop-color="#f7f0da" stop-opacity=".95"/><stop offset="1" stop-color="#f7f0da" stop-opacity="0"/></radialGradient>
  </defs>
  <rect width="1600" height="560" fill="url(#sky)"/><rect width="1600" height="560" fill="url(#glow)"/>
  <circle cx="330" cy="120" r="70" fill="url(#moon)"/><circle cx="330" cy="120" r="22" fill="#f7f0da"/>`;
  for (let i = 0; i < 110; i++) s += `<circle cx="${f(R() * 1600)}" cy="${f(R() * 300)}" r="${f(R() * 1.3 + 0.3)}" fill="#fff" opacity="${f(R() * 0.7 + 0.2)}"/>`;
  const cluster = (x0, x1, hmin, hmax, fill, op) => {
    for (let x = x0; x < x1; ) {
      const w = 40 + R() * 70, h = hmin + R() * (hmax - hmin);
      s += `<rect x="${f(x)}" y="${f(560 - h)}" width="${f(w)}" height="${f(h)}" fill="${fill}" opacity="${op}"/>`;
      for (let wy = 560 - h + 10; wy < 545; wy += 16) for (let wx = x + 6; wx < x + w - 8; wx += 12) if (R() < 0.18) s += `<rect x="${f(wx)}" y="${f(wy)}" width="5" height="7" fill="#ffd98a" opacity="${f(R() * 0.5 + 0.25)}"/>`;
      x += w + 4 + R() * 10;
    }
  };
  cluster(-20, 880, 110, 300, "#0d1631", 0.92);
  cluster(1180, 1640, 130, 330, "#0d1631", 0.92);
  const X = 925, W = 190, T = 100, B = 560, cols = 7, rows = 33, cw = W / cols, ch = (B - T) / rows;
  s += `<rect x="${X - 14}" y="${T + 36}" width="${W + 28}" height="${B - T - 36}" fill="#0b1430" opacity=".8"/>
  <rect x="${X}" y="${T}" width="${W}" height="${B - T}" fill="url(#glass)"/>
  <rect x="${X + 26}" y="${T - 34}" width="${W - 52}" height="36" fill="url(#glass)"/>
  <rect x="${X + 52}" y="${T - 58}" width="${W - 104}" height="26" fill="#1a2a52"/>
  <line x1="${X + W / 2}" y1="${T - 120}" x2="${X + W / 2}" y2="${T - 58}" stroke="#8fa0c8" stroke-width="2"/>
  <circle cx="${X + W / 2}" cy="${T - 122}" r="4" fill="#ff5a5a"><animate attributeName="opacity" values="1;.15;1" dur="2.4s" repeatCount="indefinite"/></circle>`;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const lit = R() < 0.42, x = X + c * cw + 6, y = T + r * ch + 3;
    s += `<rect x="${f(x)}" y="${f(y)}" width="${f(cw - 12)}" height="${f(ch - 6)}" rx="1" fill="${lit ? "#ffd98a" : "#1d2d57"}" opacity="${lit ? f(R() * 0.35 + 0.6) : ".85"}"/>`;
  }
  for (let r = 4; r < rows; r += 6) s += `<rect x="${X - 4}" y="${f(T + r * ch - 3)}" width="${W + 8}" height="3" fill="#0b1430"/>`;
  s += `<rect x="${X + W - 10}" y="${T}" width="10" height="${B - T}" fill="#fff" opacity=".05"/>`;
  for (let i = 0; i < 22; i++) {
    const cx = i * 78 + R() * 40 - 20, rr = 30 + R() * 34;
    s += `<ellipse cx="${f(cx)}" cy="${f(560 - rr * 0.35)}" rx="${f(rr * 1.2)}" ry="${f(rr)}" fill="#08101f"/>`;
  }
  s += `<rect y="540" width="1600" height="20" fill="#070d1b"/></svg>`;
  return s;
}
let fondoAplicado = null;
function aplicarFondo() {
  const url = /^https?:\/\//.test(S.gen.fondoUrl || "") ? S.gen.fondoUrl : "";
  if (fondoAplicado === url) return;
  fondoAplicado = url;
  const arts = document.querySelectorAll(".hero-art"), svg = `url("data:image/svg+xml;utf8,${encodeURIComponent(skylineSVG())}")`;
  arts.forEach((a) => a.style.backgroundImage = svg);
  if (url) {
    const im = new Image();
    im.onload = () => {
      if (fondoAplicado === url) arts.forEach((a) => a.style.backgroundImage = `url("${url.replace(/"/g, "%22")}")`);
    };
    im.src = url;
  }
}
async function guardarFondo() {
  const v = $("c-fondo").value.trim();
  if (v && !/^https?:\/\//.test(v)) return toast("El enlace de la foto debe empezar con https://", "error");
  await setDoc(doc(db, "config", "general"), { fondoUrl: v }, { merge: true });
  S.gen.fondoUrl = v;
  aplicarFondo();
  toast(v ? "Foto del edificio aplicada." : "Se volvió a la ilustración por defecto.");
}
