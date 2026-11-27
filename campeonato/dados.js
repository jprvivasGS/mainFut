/* mainFut · campeonato · dados.js (1/7)
   Constantes, base de times, estado da competição (S, Q, ui) e utilidades de tela (escudo, aviso, logo).
   Depende de: nada: é o primeiro; usa só ../core/rng.js, sim.js, regras.js e matamata.js.
   Script comum: tudo fica no escopo global; carregue na ordem dados → competicao → save → questionario → temporada → eventos → inicio. */
/* Campeonato Nacional – mainFut
   Fluxo: questionário → temporada (rodadas + tabela) → encerrar (acesso/descenso) → próxima temporada.
   Rodadas, tabela e critérios de desempate vêm de ../core/regras.js. */
const RAIZ = "../";                     // times.json e imagens ficam na pasta do hub
const REG = { norte: "Norte", nordeste: "Nordeste", centro_oeste: "Centro-Oeste", sudeste: "Sudeste", sul: "Sul" };
const LETRAS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const LOCAL = "mainfut:campeonato:save";
const $ = id => document.getElementById(id);
const h = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const semModulo = [typeof RNG === "undefined" && "rng", typeof Sim === "undefined" && "sim", typeof Regras === "undefined" && "regras"].filter(Boolean);
if (semModulo.length) {                  // sem os módulos a página ficaria parada em "Carregando times…"
  $("app").innerHTML = `<p class="erros">Não carreguei ${semModulo.map(m => `../core/${m}.js`).join(" e ")}. Confira se o index.html tem as tags ${semModulo.map(m => `<code>&lt;script src="../core/${m}.js"&gt;&lt;/script&gt;</code>`).join(" ")} antes do campeonato.js (na ordem rng.js, sim.js, regras.js) e se os arquivos foram publicados em /mainFut/core/.</p>`;
  throw new Error("Módulo não carregado: " + semModulo.join(", "));
}
const rnd = RNG.rnd, embaralhar = RNG.embaralhar;   // sorteios vêm de ../core/rng.js (com semente, gravada no save)
const sigla = t => t.sigla || t.nome.slice(0, 3).toUpperCase();
const sem = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

let TIMES = [], T = new Map();          // base de times e busca por id
let S = null;                            // competição em andamento (null = ainda no questionário)
let Q = null;                            // respostas do questionário
let ui = { aba: "temporada", div: 0, rodada: 1 };

/* ---------- Utilidades de tela ---------- */
function esc(t) {                        // escudo; sem imagem, mostra a sigla
  if (!t.escudo) return `<span class="esc"><b>${h(sigla(t))}</b></span>`;
  return `<span class="esc"><img src="${RAIZ}${h(t.escudo)}" alt="" data-s="${h(sigla(t))}" onerror="this.replaceWith(Object.assign(document.createElement('b'),{textContent:this.dataset.s}))"></span>`;
}
let tAviso;
function aviso(txt, erro) {
  const a = $("aviso");
  a.textContent = txt; a.className = "aviso on" + (erro ? " erro" : "");
  clearTimeout(tAviso); tAviso = setTimeout(() => a.className = "aviso", 4500);
}
function logo() {                        // tenta os endereços possíveis do logo
  const img = $("logo"), alvos = ["logo.png", "../campenato/logo.png", "../campeonato/logo.png"]; let i = 0;
  img.onerror = () => { if (++i < alvos.length) img.src = alvos[i]; else img.remove(); };
  img.src = alvos[0];
}

