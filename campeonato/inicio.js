/* mainFut · campeonato · inicio.js (7/7)
   Início: carrega o times.json e abre o save local ou o questionário.
   Depende de: todos os anteriores.
   Script comum: tudo fica no escopo global; carregue na ordem dados → competicao → save → questionario → temporada → eventos → inicio. */
/* ---------- Início ---------- */
(async function () {
  logo();
  try {
    const r = await fetch(RAIZ + "times.json", { cache: "no-cache" });
    if (!r.ok) throw new Error("HTTP " + r.status);
    const dados = await r.json();
    TIMES = (Array.isArray(dados) ? dados : dados.times).slice().sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR") || a.uf.localeCompare(b.uf));
    TIMES.forEach(t => T.set(t.id, t));
  } catch (e) {
    $("app").innerHTML = `<p class="erros">Não consegui carregar ../times.json. Abra pelo GitHub Pages ou por um servidor local (python -m http.server).</p>`;
    return;
  }
  try { const salvo = localStorage.getItem(LOCAL); if (salvo) { deJSON(JSON.parse(salvo)); sincronizarHub(); return desenhar(); } } catch (e) { /* save local inválido: recomeça */ }
  questionario();
})();
