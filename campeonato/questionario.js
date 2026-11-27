/* mainFut · campeonato · questionario.js (4/7)
   Questionário de criação, escolha manual dos times (arrastar/selecionar) e começar a competição.
   Depende de: dados.js, competicao.js, save.js.
   Script comum: tudo fica no escopo global; carregue na ordem dados → competicao → save → questionario → temporada → eventos → inicio. */
/* ---------- Questionário (adapta-se às respostas) ---------- */
const pool = () => TIMES.filter(t => Q.reg.includes(t.regiao));
function tamPadrao(n, nd) {              // divide igualmente, em números pares; a sobra vai para a última
  const base = Math.max(4, Math.floor(n / nd / 2) * 2), t = Array(nd).fill(base);
  t[nd - 1] += Math.max(0, Math.floor((n - base * nd) / 2) * 2);
  return t;
}
const accPadrao = tam => tam.slice(1).map((t, k) => Math.max(1, Math.min(4, Math.floor(Math.min(t, tam[k]) / 4))));
function qRecalcular() {
  const n = pool().length, max = Math.max(1, Math.floor(n / 4));
  Q.nd = Math.min(Math.max(Q.nd || 1, 1), max);
  Q.tam = tamPadrao(n, Q.nd); Q.acc = accPadrao(Q.tam);
  Q.fmt = Q.tam.map((_, i) => Q.fmt[i] || fmtPadrao());
  const livres = new Set(pool().map(t => t.id));
  Q.alloc = Q.tam.map((t, i) => (Q.alloc[i] || []).filter(id => livres.has(id)).slice(0, t));
  Q.sel.clear();
  let resto = Q.tam[0] || 0;             // as vagas internacionais não podem passar do tamanho da Série A
  Q.comps.forEach(c => { c.vagas = Math.min(c.vagas, resto); resto -= c.vagas; });
}
function qErros() {
  const e = [], n = pool().length, max = Math.floor(n / 4), soma = Q.tam.reduce((a, b) => a + b, 0);
  if (n < 4) e.push("Escolha regiões que somem pelo menos 4 times.");
  if (Q.nd > max) e.push(`Com ${n} times o máximo é ${max} divisões (mínimo de 4 times por divisão).`);
  Q.tam.forEach((t, i) => { if (!(t >= 4) || t % 2) e.push(`Série ${LETRAS[i]}: use um número par de times, a partir de 4.`); });
  if (soma > n) e.push(`As divisões somam ${soma} times, mas só há ${n} disponíveis.`);
  if (Q.pe > Q.pv) e.push("O empate não pode valer mais pontos que a vitória.");
  Q.comps.forEach((c, i) => {
    if (!c.nome.trim()) e.push(`Competição ${i + 1}: informe o nome.`);
    if (!Number.isInteger(c.vagas) || c.vagas < 0) e.push(`${c.nome || "Competição " + (i + 1)}: informe um número de vagas válido.`);
  });
  const pedidas = Q.comps.reduce((a, c) => a + (c.vagas || 0), 0);
  if (pedidas > (Q.tam[0] || 0)) e.push(`As competições pedem ${pedidas} vagas, mas a Série A só tem ${Q.tam[0] || 0} times.`);
  if (Q.dist === "manual") {
    const falta = Q.tam.map((t, i) => [i, (Q.alloc[i] || []).length]).filter(([i, q]) => q !== Q.tam[i]);
    if (falta.length) e.push("Complete as séries: " + falta.slice(0, 4).map(([i, q]) => `Série ${LETRAS[i]} (${q}/${Q.tam[i]})`).join(", ") + (falta.length > 4 ? ` e mais ${falta.length - 4}` : "") + ".");
  }
  Q.acc.forEach((a, k) => { if (!(a >= 0)) e.push(`Acesso entre as séries ${LETRAS[k]} e ${LETRAS[k + 1]}: informe um número válido.`); });
  Q.tam.forEach((t, i) => {              // quem sobe e quem desce na mesma série não pode passar do tamanho dela
    const mov = (i > 0 ? Q.acc[i - 1] : 0) + (i < Q.nd - 1 ? Q.acc[i] : 0);
    if (mov > t) e.push(`Série ${LETRAS[i]}: ${mov} times trocariam de divisão, mais do que o tamanho da série (${t}).`);
  });
  Q.tam.forEach((n, i) => {              // formato de cada divisão
    const f = Q.fmt[i]; if (!f) return; const g = f.g, L = `Série ${LETRAS[i]}`;
    if (!Number.isInteger(g) || g < 1 || n % g || (g > 1 && n / g < 3)) return e.push(`${L}: ${g} grupo(s) não dividem ${n} times em grupos de pelo menos 3.`);
    if (!f.po) return;
    const ac = i > 0 ? Q.acc[i - 1] : 0, desce = i < Q.nd - 1 ? Q.acc[i] : 0, p = i === 0 ? 1 : g > 1 ? ac : f.p, K = g === 1 ? f.k : f.k * g, dir = i > 0 && g === 1 ? ac - p : 0;
    if (!(f.k >= 1) || K < 2 || f.k > n / g) return e.push(`${L} (mata-mata): informe classificados válidos (mínimo 2 no total, no máximo o tamanho do grupo).`);
    if (i > 0 && ac < 1) return e.push(`${L}: sem vagas de acesso, o mata-mata não tem o que decidir.`);
    if (i > 0 && (!(p >= 1) || (p & (p - 1)) || p > ac)) e.push(`${L}: as vagas decididas no mata-mata devem ser 1, 2, 4… e não passar das vagas de acesso (${ac}).`);
    else if (p >= K) e.push(`${L}: o mata-mata precisa de mais classificados do que vagas de acesso.`);
    else if (dir + K + desce > n) e.push(`${L}: acesso direto + mata-mata + rebaixados passam de ${n} times.`);
  });
  return e;
}
function questionario() {
  $("ano").hidden = true;
  if (!Q) { Q = { reg: [...new Set(TIMES.map(t => t.regiao))], nd: 0, tam: [], acc: [], pv: 3, pe: 1, turnos: 2, dist: "sorteio", modo: "equilibrada", crit: Regras.PADRAO.map(id => ({ id, on: true })), alloc: [], sel: new Set(), busca: "", fmt: [],
    comps: [{ nome: "Libertadores", vagas: 4 }, { nome: "Sul-Americana", vagas: 6 }] }; Q.nd = Math.max(1, Math.round(pool().length / 20)); qRecalcular(); }
  const regs = [...new Set(TIMES.map(t => t.regiao))];
  $("app").innerHTML = `<div class="quest">
   <section class="card"><h2><span class="n">1</span>De onde vêm os times</h2>
    <div class="opts">${regs.map(r => `<label class="opt"><input type="checkbox" data-reg="${h(r)}" ${Q.reg.includes(r) ? "checked" : ""}> ${h(REG[r] || r)} <small>(${TIMES.filter(t => t.regiao === r).length})</small></label>`).join("")}</div>
    <p class="dica" id="q-pool"></p></section>
   <section class="card"><h2><span class="n">2</span>Quantas divisões?</h2>
    <div class="campos"><label>Número de divisões<input type="number" id="q-nd" min="1" value="${Q.nd}"></label></div>
    <p class="dica" id="q-max"></p><div class="campos" id="q-tam"></div></section>
   <section class="card" id="q-c3"><h2><span class="n">3</span>Acesso e descenso</h2>
    <p class="dica">O mesmo número sobe da divisão de baixo e desce da de cima, para as duas sempre manterem o tamanho.</p><div class="campos" id="q-acc"></div></section>
   <section class="card"><h2><span class="n">4</span>Competições internacionais</h2>
    <p class="dica">As vagas saem da tabela da Série A, em ordem: a primeira competição fica com os melhores colocados. Na temporada você marca quem ganha vaga por fora e o próximo da fila herda a vaga.</p>
    <div class="campos"><label>Quantas competições<input type="number" id="q-nc" min="0" max="6" value="${Q.comps.length}"></label></div>
    <div class="campos" id="q-comps"></div></section>
   <section class="card"><h2><span class="n">5</span>Regras da tabela</h2><div class="campos">
    <label>Pontos por vitória<input type="number" id="q-pv" min="1" max="5" value="${Q.pv}"></label>
    <label>Pontos por empate<input type="number" id="q-pe" min="0" max="3" value="${Q.pe}"></label>
    <label>Vezes que os times se enfrentam<input type="number" id="q-tn" min="1" max="10" value="2" title="1 = turno único, 2 = turno e returno, 3 ou mais = mais voltas. O mando alterna a cada volta."></label>
    <label>Distribuição dos times<select id="q-ds"><option value="sorteio">Sorteio aleatório</option><option value="base">Ordem da base</option><option value="manual">Escolher manualmente</option></select></label>
    <label>Placares das partidas<select id="q-modo"><option value="equilibrada">Equilibrada (força não importa)</option><option value="forca">Por força dos times</option></select></label></div>
    <div id="q-crit"></div></section>
   <section class="card"><h2><span class="n">6</span>Formato de cada divisão</h2>
    <p class="dica">Pontos corridos ou grupos (zonas) e, se quiser, um mata-mata: pelo título ou pelas vagas de acesso. Use um modelo pronto ou ajuste à mão.</p><div id="q-fmt"></div></section>
   <section class="card" id="q-c5" hidden><h2><span class="n">7</span>Monte as séries</h2><div id="q-board"></div></section>
   <section class="card"><div id="q-res"></div><button class="b verde" id="q-go" data-a="q-go">Começar competição</button></section></div>`;
  $("q-tn").value = Q.turnos; $("q-ds").value = Q.dist; $("q-modo").value = Q.modo; $("q-c5").hidden = Q.dist !== "manual";
  qParciais(); qCrit();
}
function qCrit() {                     // lista ordenada de critérios de desempate: marcar liga/desliga, ▲ ▼ muda a ordem
  const el = $("q-crit"); if (!el) return;
  const fim = Q.crit.findIndex(c => c.on && c.id === "sorteio");
  el.innerHTML = `<h3>Critérios de desempate</h3><p class="dica">Valem depois dos pontos, na ordem da lista. Desmarque para não usar e mude a ordem com ▲ ▼. O sorteio sempre decide, então o que vier depois dele nunca é usado.</p>
   <ol class="crit" style="list-style:none;padding:0;margin:8px 0;display:grid;gap:6px">${Q.crit.map((c, i) => `<li style="display:flex;align-items:center;gap:8px"><span>${i + 1}.</span><label class="opt" style="flex:1"><input type="checkbox" data-crit="${c.id}" ${c.on ? "checked" : ""}> ${h(Regras.CRITERIOS[c.id].nome)}</label>${fim >= 0 && i > fim && c.on ? `<small class="dica">nunca usado</small>` : ""}
     <button class="b peq" data-a="crit-sobe" data-v="${c.id}" aria-label="Subir" ${i === 0 ? "disabled" : ""}>▲</button><button class="b peq" data-a="crit-desce" data-v="${c.id}" aria-label="Descer" ${i === Q.crit.length - 1 ? "disabled" : ""}>▼</button></li>`).join("")}</ol>
   <p class="dica">Confronto direto: vale só o que aconteceu entre os empatados (minitabela), para dois ou mais times.</p>`;
}
function qCritMover(id, dir) {
  const i = Q.crit.findIndex(c => c.id === id), j = i + dir;
  if (i < 0 || j < 0 || j >= Q.crit.length) return;
  [Q.crit[i], Q.crit[j]] = [Q.crit[j], Q.crit[i]]; qCrit();
}
function qParciais() {                   // redesenha só o que depende das respostas anteriores
  if (!$("q-pool")) return;               // o questionário já saiu da tela (ex.: clicou em Começar logo depois de editar)
  const f = document.activeElement, chave = f && f.dataset && ["tam", "acc", "cn", "cv"].find(k => f.dataset[k] != null);
  const n = pool().length;
  $("q-pool").textContent = `${n} times selecionados.`;
  $("q-max").textContent = `Com ${n} times dá para ter até ${Math.floor(n / 4)} divisões (cada uma precisa de pelo menos 4 times).`;
  $("q-tam").innerHTML = Q.tam.map((t, i) => `<label>Times na Série ${LETRAS[i]}<input type="number" data-tam="${i}" min="4" step="2" value="${t}"></label>`).join("");
  $("q-c3").hidden = Q.nd < 2;
  $("q-acc").innerHTML = Q.acc.map((a, k) => `<label>Série ${LETRAS[k]} ↔ ${LETRAS[k + 1]}<input type="number" data-acc="${k}" min="0" value="${a}"></label>`).join("");
  qComps();
  qFmt();
  qRes();
  if (Q.dist === "manual") qBoard();
  const novo = chave && document.querySelector(`[data-${chave}="${f.dataset[chave]}"]`);
  if (novo) novo.focus();                // devolve o foco ao mesmo campo depois de refeito
}
const fmtPadrao = () => ({ g: 1, tn: Q.turnos, po: false, k: 4, p: 1, pl: 2, fl: 1, dp: "penaltis" });
const PRE = [["pc", "Pontos corridos"], ["acc", "Pontos corridos + mata-mata (Série B/C)"], ["red", "Campeão direto + reducido (Primera B/C/D)"],
  ["zon", "2 zonas + mata-mata (Primera Nacional)"], ["grp", "Vários grupos + mata-mata (Série D)"]];
function aplicarPreset(i, k) {
  if (!k) return;
  const f = Q.fmt[i], n = Q.tam[i], ac = i > 0 ? Q.acc[i - 1] : 1, desce = i < Q.nd - 1 ? Q.acc[i] : 0;
  const perto = alvo => { let b = 1; for (let g = 2; g <= n / 3; g++) if (n % g === 0 && (b === 1 || Math.abs(g - alvo) < Math.abs(b - alvo))) b = g; return b; };
  const pot = x => { let p = 1; while (p * 2 <= x) p *= 2; return p; };
  Object.assign(f, { g: 1, po: k !== "pc", pl: 2, fl: 1 });
  if (k === "acc") { f.p = pot(Math.max(ac, 1)); f.k = Math.min(8, n - desce - (ac - f.p)); }
  if (k === "red") { f.p = 1; f.k = Math.min(8, n - desce - (ac - 1)); f.pl = 1; }
  if (k === "zon" || k === "grp") { f.g = perto(k === "zon" ? 2 : Math.round(n / 8)); f.k = Math.max(1, Math.min(k === "zon" ? 8 : 4, Math.floor(n / f.g / 2))); }
  qFmt(); qRes();
}
function qFmtDica(i) {
  const el = document.querySelector(`[data-fh="${i}"]`); if (!el) return;
  const f = Q.fmt[i], n = Q.tam[i], g = f.g || 1, ac = i > 0 ? Q.acc[i - 1] : 0, p = i === 0 ? 1 : g > 1 ? ac : f.p, dir = i > 0 && g === 1 && f.po ? ac - p : 0;
  el.textContent = (g > 1 ? `${g} grupos de ${n / g} times` : "Pontos corridos") + ` · cada par se enfrenta ${f.tn} ${f.tn === 1 ? "vez" : "vezes"}` + (f.po ? ` · mata-mata com ${f.k} ${g > 1 ? "por grupo" : "classificados"}${i > 0 ? `, ${p} ${p > 1 ? "vagas" : "vaga"} de acesso` : ", decide o título"}${dir > 0 ? `; ${dir} ${dir > 1 ? "sobem" : "sobe"} direto pela tabela` : ""}, empate no confronto: ${({ neutro: "jogo extra em campo neutro", golfora: f.pl === 1 && f.fl === 1 ? "gol fora (com jogo único, decidem os pênaltis)" : "gol fora" })[f.dp] || "pênaltis"}` : "");
}
function qFmt() {
  const sel = (a, b) => a == b ? " selected" : "";
  $("q-fmt").innerHTML = Q.tam.map((n, i) => {
    const f = Q.fmt[i], g = f.g || 1, ac = i > 0 ? Q.acc[i - 1] : 0, id = `data-i="${i}"`;
    return `<div class="fmt"><h3>Série ${LETRAS[i]} · ${n} times</h3><div class="campos">
     <label>Modelo pronto<select data-pre="${i}"><option value="">Escolher…</option>${PRE.map(([k, t]) => `<option value="${k}">${t}</option>`).join("")}</select></label>
     <label>Grupos<input type="number" data-f="g" ${id} min="1" value="${g}"></label>
     <label>Vezes que os times se enfrentam<input type="number" data-f="tn" ${id} min="1" max="10" value="${f.tn}" title="1 = turno único, 2 = turno e returno, 3 ou mais = mais voltas. O mando alterna a cada volta."></label>
     <label class="opt"><input type="checkbox" data-f="po" ${id} ${f.po ? "checked" : ""}> Mata-mata ${i > 0 ? "pelas vagas de acesso" : "pelo título"}</label></div>
     ${f.po ? `<div class="campos"><label>Classificados ${g > 1 ? "por grupo" : "no total"}<input type="number" data-f="k" ${id} min="1" value="${f.k}"></label>
      ${i > 0 ? `<label>Vagas de acesso no mata-mata<input type="number" data-f="p" ${id} min="1" value="${g > 1 ? ac : f.p}" ${g > 1 ? "disabled" : ""}></label>` : ""}
      <label>Confrontos<select data-f="pl" ${id}><option value="1"${sel(f.pl, 1)}>Jogo único</option><option value="2"${sel(f.pl, 2)}>Ida e volta</option></select></label>
      <label>Final<select data-f="fl" ${id}><option value="1"${sel(f.fl, 1)}>Jogo único</option><option value="2"${sel(f.fl, 2)}>Ida e volta</option></select></label>
      <label>Se o confronto empatar<select data-f="dp" ${id} title="Vale quando o placar somado das pernas termina empatado. Gol fora só vale com ida e volta; em jogo único decidem os pênaltis."><option value="penaltis"${sel(f.dp || "penaltis", "penaltis")}>Pênaltis</option><option value="neutro"${sel(f.dp, "neutro")}>Terceiro jogo em campo neutro</option><option value="golfora"${sel(f.dp, "golfora")}>Gol fora</option></select></label></div>` : ""}
     <p class="dica" data-fh="${i}"></p></div>`;
  }).join("");
  Q.fmt.forEach((_, i) => qFmtDica(i));
}
function qHints() {                      // mostra quais posições da tabela cada competição pega
  let ini = 0;
  Q.comps.forEach((c, i) => {
    const el = document.querySelector(`[data-h="${i}"]`), v = c.vagas || 0;
    if (el) el.textContent = v ? `Posições ${ini + 1}º ao ${ini + v}º da Série A` : "Sem vagas pela tabela";
    ini += v;
  });
}
function qComps() {
  $("q-comps").innerHTML = Q.comps.map((c, i) => `<div class="comp-q"><label>Competição ${i + 1}<input data-cn="${i}" maxlength="30" value="${h(c.nome)}"></label>
    <label>Vagas pela tabela<input type="number" data-cv="${i}" min="0" value="${c.vagas}"></label><small class="dica" data-h="${i}"></small></div>`).join("");
  qHints();
}
function qRes() {
  const e = qErros(), soma = Q.tam.reduce((a, b) => a + b, 0), fora = pool().length - soma;
  $("q-res").innerHTML = e.length ? `<ul class="erros">${e.map(x => `<li>${h(x)}</li>`).join("")}</ul>`
    : `<p>Tudo certo: ${Q.nd} ${Q.nd > 1 ? "divisões" : "divisão"} (${Q.tam.join(" + ")} times)${fora > 0 ? `, ${fora} ${fora > 1 ? "times ficam" : "time fica"} de fora` : ""}.</p>`;
  $("q-go").disabled = e.length > 0;
}
/* ---------- Escolha manual: arrastar ou selecionar times para cada série ---------- */
const nomeOrd = (a, b) => T.get(a).nome.localeCompare(T.get(b).nome, "pt-BR") || T.get(a).uf.localeCompare(T.get(b).uf);
const tchip = id => {
  const t = T.get(id), s = Q.sel.has(id);
  return `<div class="tchip${s ? " sel" : ""}" draggable="true" tabindex="0" role="button" aria-pressed="${s}" data-id="${h(id)}">${esc(t)}<span>${h(t.nome)}</span><small>${h(t.uf)}</small></div>`;
};
function qLivres() {                     // times ainda sem série, filtrados pela busca
  const usados = new Set(Q.alloc.flat()), termo = sem(Q.busca.trim());
  return pool().map(t => t.id).filter(id => !usados.has(id) && (!termo || sem(`${T.get(id).nome} ${T.get(id).uf} ${sigla(T.get(id))}`).includes(termo)));
}
function qForaLista() {
  const total = pool().length - Q.alloc.flat().length, l = qLivres();
  $("fora-n").textContent = l.length === total ? total : `${l.length} de ${total}`;
  $("fora-lista").innerHTML = l.map(tchip).join("") || `<p class="dica">Nenhum time aqui.</p>`;
}
function qSelInfo() {
  const n = Q.sel.size;
  $("q-selinfo").textContent = n ? `${n} selecionado${n > 1 ? "s" : ""}` : "Clique nos times para selecionar e use “Mover selecionados”, ou arraste.";
  document.querySelectorAll("#q-board [data-a=q-mover]").forEach(b => b.disabled = !n);
}
function qBoard() {
  const st = $("fora-lista") ? $("fora-lista").scrollTop : 0;
  $("q-board").innerHTML = `<div class="acoes"><button class="b sim" data-a="q-sortear">🎲 Sortear os que faltam</button><button class="b" data-a="q-esvaziar">Esvaziar séries</button><span class="dica" id="q-selinfo"></span></div>
   <div class="board"><div class="col" data-col="fora"><div class="col-h"><b>Fora da competição (<span id="fora-n"></span>)</b>
     <input id="q-busca" type="search" placeholder="Buscar time" aria-label="Buscar time" value="${h(Q.busca)}">
     <div class="linha"><button class="b peq" data-a="q-selvis">Selecionar listados</button><button class="b peq" data-a="q-mover" data-v="fora">Devolver</button></div></div><div class="col-l" id="fora-lista"></div></div>
    ${Q.alloc.map((l, i) => `<div class="col${l.length === Q.tam[i] ? " cheia" : ""}" data-col="${i}"><div class="col-h"><b>Série ${LETRAS[i]} <small>${l.length}/${Q.tam[i]}</small></b>
     <button class="b peq" data-a="q-mover" data-v="${i}">Mover selecionados</button></div><div class="col-l">${[...l].sort(nomeOrd).map(tchip).join("")}</div></div>`).join("")}</div>`;
  qForaLista(); $("fora-lista").scrollTop = st; qSelInfo();
}
function qColunas() {                   // atualiza contagens e times das séries sem trocar os botões (não perde cliques)
  document.querySelectorAll("#q-board .col").forEach(col => {
    const i = col.dataset.col; if (i === "fora") return;
    const l = Q.alloc[i] || [];
    col.classList.toggle("cheia", l.length === Q.tam[i]);
    col.querySelector(".col-h small").textContent = `${l.length}/${Q.tam[i]}`;
    col.querySelector(".col-l").innerHTML = [...l].sort(nomeOrd).map(tchip).join("");
  });
  qForaLista(); qSelInfo();
}
function qMover(ids, col) {              // col = "fora" ou o índice da série
  const dest = col === "fora" ? -1 : +col;
  let mover = ids.filter(id => !(dest >= 0 && Q.alloc[dest].includes(id)));
  if (dest >= 0) {
    const livre = Q.tam[dest] - Q.alloc[dest].length;
    if (mover.length > livre) { aviso(`A Série ${LETRAS[dest]} só tem ${livre} vaga${livre === 1 ? "" : "s"} livre${livre === 1 ? "" : "s"}.`, true); mover = mover.slice(0, Math.max(livre, 0)); }
  }
  Q.alloc.forEach(l => mover.forEach(id => { const i = l.indexOf(id); if (i >= 0) l.splice(i, 1); }));
  if (dest >= 0) Q.alloc[dest].push(...mover);
  Q.sel.clear(); qBoard(); qRes();
}
function qSortearFaltantes() {           // completa as vagas abertas com times que estão fora
  const livres = embaralhar(pool().map(t => t.id).filter(id => !Q.alloc.some(l => l.includes(id))));
  Q.alloc.forEach((l, i) => { while (l.length < Q.tam[i] && livres.length) l.push(livres.pop()); });
  Q.sel.clear(); qBoard(); qRes();
}
function qPick(c) {
  const id = c.dataset.id, marcar = !Q.sel.has(id);
  marcar ? Q.sel.add(id) : Q.sel.delete(id);
  c.classList.toggle("sel", marcar); c.setAttribute("aria-pressed", marcar); qSelInfo();
}

function comecar() {
  RNG.semear();                          // semente própria desta competição (vai para o save)
  const ids = (Q.dist === "sorteio" ? embaralhar : x => x)(pool().map(t => t.id)); let p = 0;
  S = { cfg: { pv: Q.pv, pe: Q.pe, turnos: Q.turnos, modo: Q.modo, desempates: Q.crit.filter(c => c.on).map(c => c.id), acc: Q.acc.slice(0, Q.nd - 1), fmt: Q.fmt.slice(0, Q.nd).map(f => ({ ...f })),
          comps: Q.comps.map(c => ({ nome: c.nome.trim(), sigla: c.nome.trim().slice(0, 3).toUpperCase(), vagas: c.vagas })) },
        ano: 1, deducoes: [], ext: [], historico: [], forcas: {}, sorteio: RNG.rnd(2147483648),
        divs: Q.dist === "manual" ? Q.alloc.map(l => embaralhar(l)) : Q.tam.map(t => ids.slice(p, p += t)) };
  montarFix(); ui = { aba: "temporada", div: 0, rodada: 1 }; salvarLocal(); desenhar();
}

