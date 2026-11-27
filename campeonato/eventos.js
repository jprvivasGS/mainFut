/* mainFut · campeonato · eventos.js (6/7)
   Ações dos botões (acao) e os ouvintes de clique, mudança e arrasto da página inteira.
   Depende de: todos os anteriores.
   Script comum: tudo fica no escopo global; carregue na ordem dados → competicao → save → questionario → temporada → eventos → inicio. */
/* ---------- Eventos ---------- */
function acao(a, v) {
  const d = ui.div;
  switch (a) {
    case "q-go": return comecar();
    case "q-sortear": return qSortearFaltantes();
    case "q-esvaziar": Q.alloc = Q.alloc.map(() => []); Q.sel.clear(); qBoard(); return qRes();
    case "q-mover": return qMover([...Q.sel], v);
    case "q-selvis": qLivres().forEach(id => Q.sel.add(id)); return qBoard();
    case "crit-sobe": return qCritMover(v, -1);
    case "crit-desce": return qCritMover(v, 1);
    case "aba": ui.aba = v; return desenhar();
    case "div": ui.div = +v; ui.rodada = 1; ui.grupo = 0; return desenhar();
    case "grp": ui.grupo = +v; return desenhar();
    case "po-fase": if (!poFase(d)) return; break;
    case "prev": case "next": ui.rodada = Math.min(Math.max(ui.rodada + (a === "next" ? 1 : -1), 1), S.fix[d].length); return desenharRodada();
    case "rodada": simular(d, ui.rodada); break;
    case "divisao": simular(d); break;
    case "temporada": S.divs.forEach((_, i) => simular(i)); break;
    case "encerrar": encerrar(); ui.rodada = 1; aviso(`Temporada ${S.ano - 1} encerrada. Times promovidos e rebaixados.`); break;
    case "anos": return simularAnos();
    case "limpar": if (!confirm(`Limpar todos os resultados da Série ${LETRAS[d]}?`)) return; S.fix[d].forEach(r => r.forEach(m => { m.gc = null; m.gf = null; m.ac = m.af = m.vc = m.vf = null; })); break;
    case "ext-sel": ui.extSel = v; desenhar(); { const el = $("ext-comp"); if (el) { el.scrollIntoView({ block: "center" }); el.focus(); } } ui.extSel = null; return;
    case "ext-add": return marcarExterno();
    case "ext-del": S.ext.splice(+v, 1); break;
    case "pun-add": return punir();
    case "pun-del": S.deducoes.splice(+v, 1); break;
    case "salvar": return baixar();
    case "carregar": return abrirArquivo();
    case "nova":
      if (!confirm("Começar uma nova competição? A atual será substituída (salve antes se quiser guardá-la).")) return;
      try { localStorage.removeItem(LOCAL); } catch (e) { /* ignora */ }
      limparHub(); S = null; Q = null; return questionario();
  }
  salvarLocal(); desenhar();
}
$("app").addEventListener("click", e => {
  const c = e.target.closest(".tchip"); if (c) return qPick(c);
  const b = e.target.closest("[data-a]"); if (b && !b.disabled) acao(b.dataset.a, b.dataset.v);
});
$("app").addEventListener("input", e => { if (e.target.id === "q-busca") { Q.busca = e.target.value; qForaLista(); } });
$("app").addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && e.target.classList && e.target.classList.contains("tchip")) { e.preventDefault(); qPick(e.target); } });
$("app").addEventListener("dragstart", e => {                 // arrastar um time (ou todos os selecionados)
  const c = e.target.closest && e.target.closest(".tchip"); if (!c) return;
  e.dataTransfer.setData("text/plain", JSON.stringify(Q.sel.has(c.dataset.id) ? [...Q.sel] : [c.dataset.id]));
  e.dataTransfer.effectAllowed = "move";
});
$("app").addEventListener("dragover", e => {
  const col = e.target.closest && e.target.closest(".col"); if (!col) return;
  e.preventDefault();
  document.querySelectorAll(".col.over").forEach(x => x !== col && x.classList.remove("over")); col.classList.add("over");
});
$("app").addEventListener("drop", e => {
  const col = e.target.closest && e.target.closest(".col"); if (!col) return;
  e.preventDefault(); document.querySelectorAll(".col.over").forEach(x => x.classList.remove("over"));
  try { qMover(JSON.parse(e.dataTransfer.getData("text/plain")), col.dataset.col); } catch (x) { /* arrasto de outra coisa: ignora */ }
});
$("app").addEventListener("dragend", () => document.querySelectorAll(".col.over").forEach(x => x.classList.remove("over")));
$("app").addEventListener("change", e => {
  const el = e.target, d = el.dataset, v = +el.value;
  if (d.reg) { Q.reg = el.checked ? [...Q.reg, d.reg] : Q.reg.filter(r => r !== d.reg); qRecalcular(); $("q-nd").value = Q.nd; setTimeout(qParciais, 0); }
  else if (el.id === "q-nd") { if ((v || 1) !== Q.nd) { Q.nd = v || 1; qRecalcular(); setTimeout(qParciais, 0); } el.value = Q.nd; }
  else if (d.tam) { Q.tam[d.tam] = v; Q.alloc[d.tam] = (Q.alloc[d.tam] || []).slice(0, v || 0); if (Q.dist === "manual") qColunas(); qFmt(); qRes(); }
  else if (d.acc) { Q.acc[d.acc] = v; qFmt(); qRes(); }
  else if (el.id === "q-nc") {           // muda a quantidade de competições
    const n = Math.min(Math.max(v || 0, 0), 6); el.value = n;
    if (n === Q.comps.length) return;
    while (Q.comps.length > n) Q.comps.pop();
    while (Q.comps.length < n) Q.comps.push({ nome: `Competição ${Q.comps.length + 1}`, vagas: 2 });
    setTimeout(qParciais, 0);
  }
  else if (d.cn) { Q.comps[d.cn].nome = el.value; qRes(); }
  else if (d.cv) { Q.comps[d.cv].vagas = parseInt(el.value); qHints(); qRes(); }
  else if (el.id === "q-pv") { Q.pv = v; qRes(); }
  else if (el.id === "q-pe") { Q.pe = v; qRes(); }
  else if (el.id === "q-tn") { const n = Math.min(Math.max(Math.round(v) || 1, 1), 10); Q.turnos = n; Q.fmt.forEach(f => f.tn = n); qFmt(); }
  else if (d.crit) { const c = Q.crit.find(x => x.id === d.crit); if (c) c.on = el.checked; qCrit(); }
  else if (el.id === "q-modo") Q.modo = el.value === "forca" ? "forca" : "equilibrada";
  else if (el.id === "q-ds") { Q.dist = el.value; $("q-c5").hidden = Q.dist !== "manual"; if (Q.dist === "manual") qBoard(); qRes(); }
  else if (d.f) {                        // formato da divisão
    const i = +d.i; Q.fmt[i][d.f] = d.f === "po" ? el.checked : d.f === "g" ? (v || 1) : d.f === "tn" ? Math.min(Math.max(Math.round(v) || 1, 1), 10) : d.f === "dp" ? el.value : v;
    if (d.f === "tn") el.value = Q.fmt[i].tn;                 // mostra o valor já ajustado (1 a 10)
    if (d.f === "po" || d.f === "g") { qFmt(); const n = document.querySelector(`[data-f="${d.f}"][data-i="${i}"]`); if (n) n.focus(); } else qFmtDica(i);
    qRes();
  }
  else if (d.pre !== undefined) aplicarPreset(+d.pre, el.value);
  else if (d.po || d.pen || d.neu) {     // placar do mata-mata (pernas, jogo extra em campo neutro e pênaltis)
    const [ri, ti, x, s] = (d.po || d.pen || d.neu).split(","), t = S.po[ui.div].r[+ri][+ti], val = el.value === "" ? null : Math.max(0, parseInt(el.value));
    if (d.po) t.l[+x][s === "a" ? 0 : 1] = val;
    else if (d.neu) { t.n = t.n || [null, null]; t.n[s === "a" ? 0 : 1] = val; }
    else { t.pen = t.pen || [null, null]; t.pen[s === "a" ? 0 : 1] = val; }
    poSync(ui.div); salvarLocal(); desenharPO(); desenharTabela(); $("abas-div").innerHTML = abasDiv(); $("btn-enc").disabled = !completaTudo();
  }
  else if (d.j) {                        // placar digitado à mão
    const m = S.fix[ui.div][ui.rodada - 1][+d.j];
    m[d.l === "c" ? "gc" : "gf"] = el.value === "" ? null : Math.max(0, parseInt(el.value));
    salvarLocal(); desenharTabela(); desenharPO(); $("abas-div").innerHTML = abasDiv(); $("btn-enc").disabled = !completaTudo();
  }
});

