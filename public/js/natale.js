// Modalità natalizia: si accende e si spegne dal pannello (Altro → Aspetto del sito).
// L'impostazione arriva da /api/public (campo "theme"); qui si aggiunge la classe "xmas" alla pagina
// e si mettono le decorazioni: neve sulle parti verdi, lucine, cappello sul logo, fiocchi e auguri.
// Tutto è solo decorativo (aria-hidden, pointer-events: none): menù, prezzi e bottoni restano uguali.
import { loadPublic } from "./common.js";

const root = document.documentElement;
const KEY = "rf-xmas";
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");

// ---------------------------------------------------------------- disegni
const HAT = `<svg viewBox="0 0 120 92" aria-hidden="true">
  <path d="M14 70C18 40 42 14 76 9c17-2.5 30 6 33 20-7-6-16-6-22 0-8 9-2 25 4 41z" fill="#e10814"/>
  <path d="M60 70c4-22 14-40 30-50-6 12-6 30 1 50z" fill="#b30c12" opacity=".55"/>
  <circle cx="108" cy="31" r="11" fill="#fff"/>
  <circle cx="104" cy="28" r="4" fill="#fff" opacity=".9"/>
  <path d="M108 42a11 11 0 0 1-10.6-8" fill="none" stroke="#dcd8d0" stroke-width="2"/>
  <rect x="4" y="62" width="100" height="24" rx="12" fill="#fff"/>
  <path d="M10 80c20 4 64 4 90 0" fill="none" stroke="#dcd8d0" stroke-width="3" stroke-linecap="round"/>
</svg>`;

const BOW = `<svg viewBox="0 0 120 84" aria-hidden="true">
  <path d="M57 44 44 82l9-5 6 7 5-38z" fill="#b30c12"/>
  <path d="M63 44l14 37-9-4-6 7-4-38z" fill="#c8101a"/>
  <path d="M60 40C42 8 6 6 6 30c0 22 34 20 54 12z" fill="#e10814"/>
  <path d="M60 40c18-32 54-34 54-10 0 22-34 20-54 12z" fill="#e10814"/>
  <path d="M58 39C44 20 22 16 18 28c-3 10 20 14 40 11z" fill="#a01915" opacity=".55"/>
  <path d="M62 39c14-19 36-23 40-11 3 10-20 14-40 11z" fill="#a01915" opacity=".55"/>
  <rect x="49" y="29" width="22" height="20" rx="7" fill="#c8101a"/>
  <rect x="53" y="32" width="8" height="5" rx="2.5" fill="#fff" opacity=".35"/>
</svg>`;

const BAUBLES = `<svg viewBox="0 0 150 92" aria-hidden="true">
  <path d="M0 4Q75 22 150 4" fill="none" stroke="#155634" stroke-width="2"/>
  <path d="M34 11v26M75 15v44M116 11v20" stroke="#8b8580" stroke-width="1.3"/>
  <rect x="29" y="35" width="10" height="6" rx="1.5" fill="#d9a520"/><circle cx="34" cy="53" r="13" fill="#e10814"/>
  <path d="M23 50q11 6 22 0" fill="none" stroke="#fff" stroke-width="2" opacity=".7"/><circle cx="29" cy="48" r="3" fill="#fff" opacity=".5"/>
  <rect x="70" y="57" width="10" height="6" rx="1.5" fill="#d9a520"/><circle cx="75" cy="76" r="14" fill="#155634"/>
  <path d="M62 72q13 7 26 0M62 80q13 7 26 0" fill="none" stroke="#f6c453" stroke-width="2"/><circle cx="70" cy="70" r="3" fill="#fff" opacity=".45"/>
  <rect x="111" y="29" width="10" height="6" rx="1.5" fill="#d9a520"/><circle cx="116" cy="46" r="12" fill="#f2a23a"/>
  <path d="m116 39 2 5h5l-4 3 1.5 5-4.5-3-4.5 3 1.5-5-4-3h5z" fill="#fff" opacity=".8"/>
</svg>`;

const SPARK = `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 0c1 6 4 9 10 10-6 1-9 4-10 10-1-6-4-9-10-10 6-1 9-4 10-10z" fill="currentColor"/></svg>`;

// ---------------------------------------------------------------- neve
// Un solo ciclo di animazione per tutte le aree con la neve; si ferma se la scheda non è visibile
// e salta le aree fuori dallo schermo. Con "riduci movimento" i fiocchi restano fermi.
const snows = new Set();
let raf = 0;
let last = 0;

class Snow {
  constructor(host, { fixed = false, density = 5200, max = 80, min = 10, cut = "" } = {}) {
    this.host = host;
    this.opts = { density, max, min };
    this.canvas = document.createElement("canvas");
    this.canvas.className = "xmas-snow xmas-deco" + (fixed ? " xmas-snow--fixed" : "");
    this.canvas.setAttribute("aria-hidden", "true");
    if (cut) this.canvas.style.height = `calc(100% - ${cut})`; // es. la testata senza la fila di scacchi
    host.prepend(this.canvas);
    this.ctx = this.canvas.getContext("2d");
    this.flakes = [];
    this.w = this.h = 0;
    this.visible = true;
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(this.canvas);
    this.io = new IntersectionObserver(([e]) => (this.visible = e.isIntersecting));
    this.io.observe(this.canvas);
    snows.add(this);
    this.resize();
  }
  flake(randomY) {
    const big = Math.random() < 0.12;
    return {
      x: Math.random() * this.w,
      y: randomY ? Math.random() * this.h : -6,
      r: big ? 2.6 + Math.random() * 1.6 : 0.9 + Math.random() * 1.6,
      a: big ? 0.55 + Math.random() * 0.25 : 0.65 + Math.random() * 0.35,
      vy: 0.35 + Math.random() * 0.75,
      sway: 0.4 + Math.random() * 0.9,
      phase: Math.random() * Math.PI * 2,
      speed: 0.01 + Math.random() * 0.02,
    };
  }
  resize() {
    const r = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = r.width;
    this.h = r.height;
    if (!this.w || !this.h) return;
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.max(this.opts.min, Math.min(this.opts.max, Math.round((this.w * this.h) / this.opts.density)));
    while (this.flakes.length < n) this.flakes.push(this.flake(true));
    this.flakes.length = n;
    for (const f of this.flakes) if (f.x > this.w) f.x = Math.random() * this.w;
    this.draw();
    if (!reduceMotion.matches) start();
  }
  step(dt) {
    for (const f of this.flakes) {
      f.phase += f.speed * dt;
      f.y += f.vy * dt;
      f.x += Math.sin(f.phase) * f.sway * 0.35 * dt;
      if (f.y - f.r > this.h) Object.assign(f, this.flake(false));
      if (f.x < -5) f.x = this.w + 4;
      else if (f.x > this.w + 5) f.x = -4;
    }
  }
  draw() {
    const { ctx } = this;
    ctx.clearRect(0, 0, this.w, this.h);
    for (const f of this.flakes) {
      ctx.globalAlpha = f.a;
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  destroy() {
    this.ro.disconnect();
    this.io.disconnect();
    this.canvas.remove();
    snows.delete(this);
  }
}

function loop(t) {
  const dt = last ? Math.min(3, (t - last) / 16.67) : 1;
  last = t;
  for (const s of snows) {
    if (!s.canvas.isConnected) {
      s.destroy(); // es. l'intro, che si toglie da sola dopo l'animazione
      continue;
    }
    if (!s.visible || !s.w || !s.h) continue;
    s.step(dt);
    s.draw();
  }
  raf = snows.size ? requestAnimationFrame(loop) : 0;
}
function start() {
  if (raf || document.hidden || reduceMotion.matches) return;
  last = 0;
  raf = requestAnimationFrame(loop);
}
function stop() {
  cancelAnimationFrame(raf);
  raf = 0;
}
document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));
reduceMotion.addEventListener?.("change", () => (reduceMotion.matches ? stop() : start()));

function snowOn(host, opts) {
  if (!host || host.querySelector(":scope > .xmas-snow")) return;
  new Snow(host, opts);
}

// ---------------------------------------------------------------- decorazioni
function deco(parent, cls, html, where = "beforeend") {
  if (!parent || parent.querySelector(`:scope > .${cls}`)) return;
  parent.insertAdjacentHTML(where, `<span class="${cls} xmas-deco" aria-hidden="true">${html}</span>`);
}

function decorate() {
  const $ = (s) => document.querySelector(s);
  const headStrip = "calc(var(--cell) + 3px)";

  // Testata delle pagine interne: lucine in alto e neve sul verde.
  const head = $(".sitehead");
  if (head && head.firstElementChild) {
    snowOn(head, { density: 2600, min: 14, max: 40, cut: headStrip });
    deco(head, "xmas-lights", "", "afterbegin");
  }

  // Pagina iniziale: logo col cappello, auguri, neve sul verde, fiocco sul panino del mese.
  const logo = $(".home__logo");
  if (logo) {
    snowOn(logo, { min: 16, max: 50 });
    snowOn($(".home__brand"), { min: 30, max: 90 });
    deco(logo, "xmas-lights", "", "afterbegin");
    deco($(".home__brand"), "xmas-lights", "", "afterbegin");
    deco(logo.querySelector("h1"), "xmas-hat", HAT);
    deco(logo, "xmas-greet", `${SPARK}<span>Buone Feste</span>${SPARK}`);
  }
  deco($(".potm"), "xmas-bow", BOW);

  // Panino del mese: neve sul fondo rosso e fiocco sul biglietto.
  if (document.body.classList.contains("dm")) {
    snowOn(document.body, { fixed: true, density: 9000, min: 24, max: 70 });
    deco($(".dm__card"), "xmas-bow", BOW);
  }

  // Menù su PC: palline appese sotto l'elenco delle categorie (su telefono la colonna non c'è).
  deco($(".catnav"), "xmas-catnote", `${BAUBLES}<span>Buone Feste</span>`);

  // Componi tu: neve sul banco verde.
  snowOn($(".stage"), { density: 4200, min: 18, max: 60 });

  // Gratta e vinci: neve sul fondo verde, lucine, cappello sul logo.
  if (document.body.classList.contains("gv")) {
    snowOn(document.body, { fixed: true, density: 7000, min: 30, max: 80 });
    deco(document.body, "xmas-lights", "", "afterbegin");
    deco($(".gv__logo"), "xmas-hat", HAT);
  }

  // Intro animata della home.
  if (root.classList.contains("intro")) snowOn($(".splash"), { density: 4000, min: 40, max: 90 });

  // Piè di pagina: auguri.
  deco($(".sitefoot__legal .wrap"), "xmas-foot", `${SPARK}<span>Buone Feste da Rock and Feller</span>`);
}

function undecorate() {
  for (const s of [...snows]) s.destroy();
  stop();
  document.querySelectorAll(".xmas-deco").forEach((el) => el.remove());
}

// Le pagine disegnano testata, panino del mese e piè di pagina dopo aver caricato i dati:
// un osservatore rimette le decorazioni quando compaiono.
let mo = null;
let pending = 0;
function watch(on) {
  if (on && !mo) {
    mo = new MutationObserver(() => {
      if (pending) return;
      pending = requestAnimationFrame(() => {
        pending = 0;
        if (root.classList.contains("xmas")) decorate();
      });
    });
    mo.observe(document.body, { childList: true, subtree: true });
  } else if (!on && mo) {
    mo.disconnect();
    mo = null;
  }
}

function apply(on) {
  root.classList.toggle("xmas", on);
  try {
    on ? localStorage.setItem(KEY, "1") : localStorage.removeItem(KEY);
  } catch {}
  if (on) {
    decorate();
    watch(true);
  } else {
    watch(false);
    undecorate();
  }
}

// Prima applichiamo l'ultima scelta nota (niente "salto" all'apertura), poi quella vera dal server.
if (root.classList.contains("xmas")) apply(true);
loadPublic().then(
  (data) => apply(!!(data && data.theme && data.theme.christmas)),
  () => {}
);
