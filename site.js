// Piano da abertura: notas que dá para arrastar, ouvir e corrigir
const NOMES = ["Dó", "Dó♯", "Ré", "Ré♯", "Mi", "Fá", "Fá♯", "Sol", "Sol♯", "Lá", "Lá♯", "Si"];
// [nota MIDI certa, desvio inicial em semitons, início, duração (em tempos), vibrato]
const MELODIA = [
  [57, -0.42, 0.0, 1.0, 0], [60, 0.36, 1.0, 0.75, 0], [62, -0.3, 1.75, 1.75, 0.22],
  [67, 0.45, 4.0, 1.0, 0.05], [65, -0.46, 5.0, 0.75, 0], [64, 0.32, 5.75, 0.75, 0], [60, -0.38, 6.5, 2.2, 0.26],
];
const TEMPO = 0.42, TOPO = 70.5, BASE = 53.5, TOTAL = 9;
const notas = MELODIA.map(([certa, desvio, inicio, dur, vib]) => ({ certa, desvio, p: certa + desvio, inicio, dur, vib }));
const svg = document.getElementById("rolo"), visor = document.getElementById("visor"), btTocar = document.getElementById("tocar"), luz = document.getElementById("luz");
const calmo = matchMedia("(prefers-reduced-motion: reduce)").matches;
const NS = "http://www.w3.org/2000/svg";
let W = 0, H = 0, teclaW = 48, cursor = null;

const el = (nome, attrs, pai) => { const e = document.createElementNS(NS, nome); for (const k in attrs) e.setAttribute(k, attrs[k]); pai && pai.append(e); return e; };
const Y = p => (TOPO - p) / (TOPO - BASE) * H;
const X = t => teclaW + 14 + t / TOTAL * (W - teclaW - 28);
const preta = m => [1, 3, 6, 8, 10].includes(((m % 12) + 12) % 12);
const cents = n => Math.round((n.p - Math.round(n.p)) * 100);
const nome = p => { const m = Math.round(p); return NOMES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1); };

// mesma ideia do programa: azul afinada, vermelha desafinada
function cor(n) {
  const k = Math.min(1, Math.abs(cents(n)) / 45), a = [47, 150, 176], b = [196, 50, 66];
  return a.map((v, i) => Math.round(v + (b[i] - v) * k));
}
function curva(n, i) {
  const ant = notas[i - 1], ligada = ant && Math.abs(ant.inicio + ant.dur - n.inicio) < 0.01;
  let d = "";
  for (let k = 0; k <= 60; k++) {
    const u = k / 60, t = u * n.dur * TEMPO;
    const entrada = (ligada ? ant.p - n.p : -0.7) * Math.exp(-t / 0.035);
    const vib = n.vib * Math.min(1, Math.max(0, (t - 0.12) / 0.2)) * Math.sin(t * 2 * Math.PI * 5.5);
    d += (k ? "L" : "M") + X(n.inicio + u * n.dur).toFixed(1) + " " + Y(n.p + entrada + vib).toFixed(1);
  }
  return d;
}
function pintar() {
  notas.forEach((n, i) => {
    const c = cor(n), h = H / (TOPO - BASE) * 1.12;
    for (const [k, v] of Object.entries({ x: X(n.inicio) + 1, y: Y(n.p) - h / 2, width: X(n.inicio + n.dur) - X(n.inicio) - 2, height: h, rx: 4, fill: `rgb(${c})`, "fill-opacity": .62, stroke: `rgb(${c.map(v => Math.min(255, v + 70))})` })) n.rect.setAttribute(k, v);
    n.path.setAttribute("d", curva(n, i));
    n.g.setAttribute("aria-valuenow", n.p.toFixed(2));
    n.g.setAttribute("aria-valuetext", `${nome(n.p)}, ${cents(n)} cents`);
  });
}
function montar() {
  const r = svg.getBoundingClientRect(); W = r.width; H = r.height; teclaW = W < 600 ? 34 : 52;
  const focada = notas.findIndex(n => n.g === document.activeElement);
  svg.replaceChildren(); svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  const passo = H / (TOPO - BASE);
  for (let m = Math.ceil(BASE); m <= TOPO; m++) {
    el("rect", { x: teclaW, y: Y(m + .5), width: W, height: passo, fill: preta(m) ? "#0a1120" : "#0e1728" }, svg);
    el("rect", { x: 0, y: Y(m + .5), width: teclaW, height: passo - 1, fill: "#e9e5dc" }, svg);
    if (preta(m)) el("rect", { x: 0, y: Y(m + .5) + 1, width: teclaW * .62, height: passo - 3, rx: 2, fill: "#1b1d22" }, svg);
  }
  for (let t = 0; t <= TOTAL; t++) el("line", { x1: X(t), x2: X(t), y1: 0, y2: H, stroke: "#22314d", "stroke-width": 1 }, svg);
  notas.forEach((n, i) => {
    n.g = el("g", { class: "nota", tabindex: 0, role: "slider", "aria-label": `Nota ${i + 1}`, "aria-orientation": "vertical", "aria-valuemin": 54, "aria-valuemax": 70 }, svg);
    n.rect = el("rect", {}, n.g); n.path = el("path", {}, n.g);
    ligar(n);
  });
  cursor = el("line", { y1: 0, y2: H, stroke: "#ff5d5d", "stroke-width": 2, visibility: "hidden" }, svg);
  pintar();
  if (focada >= 0) notas[focada].g.focus();
}
const limitar = p => Math.max(54.2, Math.min(69.8, p));
const mostrar = n => { const c = cents(n); visor.textContent = `${nome(n.p)}  ${c > 0 ? "+" : ""}${c} cents${Math.abs(c) <= 5 ? ", afinada" : ""}`; };
function ligar(n) {
  let y0 = 0, p0 = 0;
  n.g.addEventListener("pointerdown", e => {
    if (e.button) return;
    parar(); y0 = e.clientY; p0 = n.p; n.g.setPointerCapture(e.pointerId); n.arrasta = true; segurar(n); mostrar(n);
  });
  n.g.addEventListener("pointermove", e => {
    if (!n.arrasta) return;
    n.p = limitar(p0 - (e.clientY - y0) / H * (TOPO - BASE));
    if (Math.abs(cents(n)) < 7) n.p = Math.round(n.p);          // encaixa de leve
    pintar(); mostrar(n); voz && voz.altura(n.p);
  });
  for (const ev of ["pointerup", "pointercancel", "lostpointercapture"]) n.g.addEventListener(ev, () => { if (n.arrasta) { n.arrasta = false; soltar(); } });
  n.g.addEventListener("keydown", e => {
    const d = { ArrowUp: 1, ArrowDown: -1 }[e.key]; if (!d) return;
    e.preventDefault(); parar(); animacao++;
    n.p = limitar(n.p + d * (e.shiftKey ? 1 : .1)); pintar(); mostrar(n); segurar(n); clearTimeout(n.fim); n.fim = setTimeout(soltar, 250);
  });
}

// voz: dente de serra passando por três formantes de "a"
let ctx, voz, tocando = null, animacao = 0;
const hz = p => 440 * 2 ** ((p - 69) / 12);
function criarVoz() {
  ctx ||= new (window.AudioContext || window.webkitAudioContext)(); ctx.resume();
  const osc = ctx.createOscillator(), saida = ctx.createGain(); osc.type = "sawtooth"; saida.gain.value = 0;
  for (const [f, q, g] of [[720, 7, 1], [1180, 9, .55], [2600, 10, .22]]) {
    const b = ctx.createBiquadFilter(), v = ctx.createGain(); b.type = "bandpass"; b.frequency.value = f; b.Q.value = q; v.gain.value = g;
    osc.connect(b).connect(v).connect(saida);
  }
  saida.connect(ctx.destination); osc.start();
  return { osc, saida, altura: p => osc.frequency.setTargetAtTime(hz(p), ctx.currentTime, .015),
    fim() { saida.gain.cancelScheduledValues(ctx.currentTime); saida.gain.setTargetAtTime(0, ctx.currentTime, .03); osc.stop(ctx.currentTime + .25); } };
}
function segurar(n) { if (!voz) { voz = criarVoz(); voz.osc.frequency.value = hz(n.p); voz.saida.gain.setTargetAtTime(.5, ctx.currentTime, .02); } else voz.altura(n.p); }
function soltar() { voz && voz.fim(); voz = null; }
function parar() {
  if (!tocando) return;
  cancelAnimationFrame(tocando.quadro); tocando.voz.fim(); tocando = null;
  btTocar.textContent = "Tocar"; btTocar.setAttribute("aria-pressed", "false"); luz.classList.remove("acesa"); cursor.setAttribute("visibility", "hidden");
}
function tocar() {
  if (tocando) return parar();
  soltar();
  const v = criarVoz(), t0 = ctx.currentTime + .08;
  for (const n of notas) {
    const a = t0 + n.inicio * TEMPO, b = a + n.dur * TEMPO;
    v.osc.frequency.setTargetAtTime(hz(n.p), a, .025);
    if (n.vib) for (let t = a + .15; t < b; t += .02) v.osc.frequency.setTargetAtTime(hz(n.p + n.vib * Math.min(1, (t - a - .12) / .2) * Math.sin((t - a) * 2 * Math.PI * 5.5)), t, .01);
    v.saida.gain.setTargetAtTime(.5, a, .02); v.saida.gain.setTargetAtTime(0, b - .05, .02);
  }
  btTocar.textContent = "Parar"; btTocar.setAttribute("aria-pressed", "true"); luz.classList.add("acesa"); cursor.setAttribute("visibility", "visible");
  tocando = { voz: v, quadro: 0 };
  const andar = () => {
    const t = (ctx.currentTime - t0) / TEMPO; if (t > TOTAL) return parar();
    const x = X(Math.max(0, t)); cursor.setAttribute("x1", x); cursor.setAttribute("x2", x);
    tocando.quadro = requestAnimationFrame(andar);
  };
  andar();
}
function levar(alvos, texto) {
  parar(); const vez = ++animacao, de = notas.map(n => n.p), ini = performance.now(); visor.textContent = texto;
  const passo = agora => {
    if (vez !== animacao) return;
    const u = calmo ? 1 : Math.min(1, (agora - ini) / 450), s = 1 - (1 - u) ** 3;
    notas.forEach((n, i) => n.p = de[i] + (alvos[i] - de[i]) * s); pintar();
    if (u < 1) requestAnimationFrame(passo);
  };
  requestAnimationFrame(passo);
}
btTocar.addEventListener("click", tocar);
document.getElementById("corrigir").addEventListener("click", () => levar(notas.map(n => Math.round(n.p)), "Cada nota foi para a mais próxima. Toque para ouvir"));
document.getElementById("desafinar").addEventListener("click", () => levar(notas.map(n => n.certa + n.desvio), "Notas como foram cantadas"));
new ResizeObserver(montar).observe(svg);

// copiar o comando
const copiar = document.getElementById("copiar"), comando = document.getElementById("comando");
copiar.addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(comando.textContent); copiar.textContent = "Copiado"; }
  catch { getSelection().selectAllChildren(comando); copiar.textContent = "Aperte ⌘C"; }
  setTimeout(() => copiar.textContent = "Copiar", 2500);
});

// topo ganha fundo quando sai da foto
new IntersectionObserver(([e]) => document.querySelector(".topo").classList.toggle("solto", !e.isIntersecting), { rootMargin: "-90px 0px 0px" }).observe(document.querySelector(".abertura h1"));

// modos do programa, em abas
const abas = [...document.querySelectorAll("[role=tab]")];
function abrir(aba, foco) {
  for (const a of abas) {
    const sim = a === aba; a.setAttribute("aria-selected", sim); a.tabIndex = sim ? 0 : -1;
    document.getElementById(a.getAttribute("aria-controls")).hidden = !sim;
  }
  if (foco) aba.focus();
}
abas.forEach((a, i) => {
  a.addEventListener("click", () => abrir(a));
  a.addEventListener("keydown", e => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return;
    e.preventDefault(); abrir(abas[(i + d + abas.length) % abas.length], true);
  });
});

// versão atual e novidades, lidas das versões do GitHub
fetch("https://api.github.com/repos/movemontes/samatune/releases?per_page=3").then(r => r.ok ? r.json() : []).then(vs => {
  if (!vs.length) return;
  const data = d => new Date(d).toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" });
  const numero = v => v.tag_name.replace(/^v/, "");
  document.getElementById("versao").textContent = `A versão atual é a ${numero(vs[0])}, de ${data(vs[0].published_at)}.`;
  const lista = document.getElementById("lista"), novo = (tag, texto, pai) => { const e = document.createElement(tag); e.textContent = texto; pai.append(e); return e; };
  for (const v of vs) {
    const bloco = document.createElement("article"); let ul = null;
    novo("h3", `Versão ${numero(v)}`, bloco); novo("time", data(v.published_at), bloco);
    const corpo = document.createElement("div"); bloco.append(corpo);
    for (const l of (v.body || "").split(/\r?\n/).map(x => x.trim()).filter(Boolean)) {
      if (l.startsWith("- ")) novo("li", l.slice(2), ul ||= corpo.appendChild(document.createElement("ul")));
      else { ul = null; novo("p", l, corpo); }
    }
    lista.append(bloco);
  }
  document.getElementById("novidades").hidden = false;
}).catch(() => {});
