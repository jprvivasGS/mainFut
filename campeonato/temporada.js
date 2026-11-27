/* mainFut · campeonato · temporada.js (5/7)
   Telas da competição: temporada (tabela, rodadas, mata-mata, vagas, punições) e histórico.
   Depende de: dados.js, competicao.js, save.js, questionario.js.
   Script comum: tudo fica no escopo global; carregue na ordem dados → competicao → save → questionario → temporada → eventos → inicio. */
/* ---------- Telas da competição ---------- */
function desenhar() {
  $("ano").hidden = false; $("ano").textContent = `Temporada ${S.ano}`;
  $("app").innerHTML = `<div class="barra">
    ${[["temporada", "Temporada"], ["historico", "Histórico"]].map(([k, t]) => `<button class="tab ${ui.aba === k ? "on" : ""}" data-a="aba" data-v="${k}">${t}</button>`).join("")}
    <span class="esp"></span><button class="b" data-a="salvar">💾 Salvar</button><button class="b" data-a="carregar">📂 Carregar</button><button class="b" data-a="nova">Nova competição</button></div>
    <div id="conteudo"></div>`;
  ui.aba === "temporada" ? vTemporada() : vHistorico();
}
const abasGrupo = () => { const G = grupos(ui.div).length; return G < 2 ? "" : Array.from({ length: G }, (_, g) => `<button class="tab ${g === (ui.grupo || 0) ? "on" : ""}" data-a="grp" data-v="${g}">Grupo ${LETRAS[g]}</button>`).join(""); };
const abasDiv = () => S.divs.map((_, d) => `<button class="tab ${d === ui.div ? "on" : ""}" data-a="div" data-v="${d}">Série ${LETRAS[d]}${completa(d) ? " ✓" : ""}</button>`).join("");
function vTemporada() {
  $("conteudo").innerHTML = `<div class="tabs" id="abas-div">${abasDiv()}</div><div class="tabs" id="abas-g">${abasGrupo()}</div>
   <div class="acoes">
    <button class="b sim" data-a="rodada">🎲 Simular rodada</button><button class="b sim" data-a="divisao">🎲 Simular série</button><button class="b sim" data-a="temporada">🎲 Simular temporada</button>
    <button class="b verde" id="btn-enc" data-a="encerrar" ${completaTudo() ? "" : "disabled"}>Encerrar temporada ▸</button>
    <span class="anos"><input id="nAnos" type="number" min="1" max="100" value="5" aria-label="Quantidade de anos"><button class="b" data-a="anos">Simular anos</button></span></div>
   <div class="grid">
    <section class="card"><div class="ctit"><span id="titulo"></span><button class="b peq" data-a="limpar">Limpar série</button></div>
     <div class="rolagem"><table><thead><tr><th>Clube</th><th>P</th><th>J</th><th>V</th><th>E</th><th>D</th><th>GP</th><th>GC</th><th>SG</th><th title="Cartões amarelos">CA</th><th title="Cartões vermelhos">CV</th>${(S.cfg.comps || []).length ? "<th><span class=\"so-leitor\">Vaga externa</span></th>" : ""}</tr></thead><tbody id="tabela"></tbody></table></div>
     <div class="legenda" id="legenda"></div></section>
    <section class="card"><div class="ctit">Confrontos</div>
     <div class="rod"><button class="b peq" data-a="prev" id="bp">❮</button><span id="rod-label"></span><button class="b peq" data-a="next" id="bn">❯</button></div>
     <div id="jogos"></div></section></div>
   <section class="card" id="po" hidden></section>
   ${(S.cfg.comps || []).length ? `<section class="card" id="classif"></section>` : ""}
   <section class="card">${htmlPunicoes()}</section>
   ${(S.cfg.comps || []).length ? `<section class="card">${htmlExterno()}</section>` : ""}`;
  desenharTabela(); desenharPO(); desenharRodada();
}
function desenharTabela() {
  const d = ui.div, G = grupos(d).length, g = Math.min(ui.grupo || 0, G - 1), L = tabela(d, g), K = classificar(), f = FM(d), Z = zonas(d);
  const COR = { top: "var(--gold)", up: "#3fb950", po: "#a371f7", down: "var(--red)" };
  const ac = d > 0 ? S.cfg.acc[d - 1] : 0, desce = d < S.divs.length - 1 ? S.cfg.acc[d] : 0, dir = f.po ? nDir(d) : ac;
  $("titulo").textContent = `Série ${LETRAS[d]}` + (G > 1 ? ` · Grupo ${LETRAS[g]}` : "");
  $("tabela").innerHTML = L.map((x, i) => {
    const q = K && K.por.get(x.t.id), zona = COR[Z.get(x.t.id)] || "";
    const vaga = q ? COR_COMP[q.c % COR_COMP.length] : "";
    const barra = zona && vaga ? `inset 3px 0 0 ${zona}, inset 6px 0 0 ${vaga}` : zona || vaga ? `inset 3px 0 0 ${zona || vaga}` : "";
    return `<tr><td style="box-shadow:${barra || "none"}" title="${q ? h(descVaga(q)) : ""}"><div class="cl"><span class="pos">${i + 1}</span>${esc(x.t)}<span>${h(x.t.nome)}</span><span class="uf">${h(x.t.uf)}</span></div></td>
      <td><strong>${x.P}</strong>${x.ded ? `<span class="ded" title="Pontos deduzidos">−${x.ded}</span>` : ""}</td><td>${x.J}</td><td>${x.V}</td><td>${x.E}</td><td>${x.D}</td><td>${x.GP}</td><td>${x.GC}</td><td>${x.SG}</td><td>${x.AM}</td><td>${x.VM}</td>${K ? `<td><button class="mini" data-a="ext-sel" data-v="${h(x.t.id)}" title="Marcar vaga externa" aria-label="Marcar vaga externa para ${h(x.t.nome)}">🏆</button></td>` : ""}</tr>`;
  }).join("");
  $("legenda").innerHTML = [d === 0 && !f.po && ["z-top", "Campeão"], dir && ["z-up", `Acesso${f.po ? " direto" : ""} (${dir})`], f.po && ["z-po", `Mata-mata (${nK(d)})`], desce && ["z-down", `Rebaixamento (${desce})`]]
    .filter(Boolean).map(([c, t]) => `<span><i class="${c}"></i>${t}</span>`).join("")
    + (K ? S.cfg.comps.map((c, i) => `<span><i style="background:${COR_COMP[i % COR_COMP.length]}"></i>${h(c.nome)}</span>`).join("") : "");
  desenharClassif(K);
}
function htmlPO() {
  const d = ui.div, f = FM(d), b = S.po[d], p = pp(d);
  const cab = `<h3>Mata-mata – Série ${LETRAS[d]}</h3><p class="dica">${d === 0 ? "Decide o campeão." : `${p} ${p > 1 ? "vagas de acesso saem" : "vaga de acesso sai"} daqui${nDir(d) ? `; os ${nDir(d)} melhores da tabela sobem direto` : ""}.`}</p>`;
  if (!b) return `${cab}<p class="vazio">Termine a fase de pontos para definir os ${nK(d)} classificados.</p>`;
  const nm = x => x ? h(T.get(x).nome) : "A definir", ord = poOrdem(d);
  const rod = ri => Matamata.nomeRodada(b, ri);
  const tie = (t, ri, ti) => {
    if (t.bye) return `<div class="tie"><small>${nm(t.a)} avança direto</small></div>`;
    if (!t.a || !t.b) return `<div class="tie"><div class="jogo"><span class="eq casa">${nm(t.a)}</span><span class="placar">x</span><span class="eq">${nm(t.b)}</span></div></div>`;
    const n = t.l.length, w = poVenc(t);
    const inp = (s, li) => `<input type="number" min="0" max="20" data-po="${ri},${ti},${li},${s}" value="${t.l[li][s === "a" ? 0 : 1] ?? ""}" aria-label="Gols ${h(T.get(t[s]).nome)}">`;
    const legs = t.l.map((_, li) => { const H = Matamata.casaDaPerna(t, li), A = H === "a" ? "b" : "a", th = T.get(t[H]), ta = T.get(t[A]);
      return `<div class="jogo"><span class="eq casa" title="${h(th.nome)}">${h(sigla(th))}${esc(th)}</span><span class="placar">${inp(H, li)}x${inp(A, li)}</span><span class="eq">${esc(ta)}${h(sigla(ta))}</span></div>`; }).join("");
    const cheio = t.l.every(x => x[0] != null && x[1] != null), [A, B] = cheio ? agg(t) : [0, 1];
    const pend = Matamata.pendencia(t), por = Matamata.decididoPor(t);
    const neu = t.desempate === "neutro" && cheio && A === B ? `<div class="pen">Jogo extra (campo neutro): ${h(sigla(T.get(t.a)))} <input type="number" min="0" max="20" data-neu="${ri},${ti},0,a" value="${t.n?.[0] ?? ""}" aria-label="Gols no jogo extra ${h(T.get(t.a).nome)}"> x <input type="number" min="0" max="20" data-neu="${ri},${ti},0,b" value="${t.n?.[1] ?? ""}" aria-label="Gols no jogo extra ${h(T.get(t.b).nome)}"> ${h(sigla(T.get(t.b)))}</div>` : "";
    const pen = pend === "penaltis" ? `<div class="pen">Pênaltis: ${h(sigla(T.get(t.a)))} <input type="number" min="0" data-pen="${ri},${ti},0,a" value="${t.pen?.[0] ?? ""}" aria-label="Pênaltis ${h(T.get(t.a).nome)}"> x <input type="number" min="0" data-pen="${ri},${ti},0,b" value="${t.pen?.[1] ?? ""}" aria-label="Pênaltis ${h(T.get(t.b).nome)}"> ${h(sigla(T.get(t.b)))}</div>` : "";
    return `<div class="tie">${legs}${n === 2 && cheio ? `<small>Agregado ${A} x ${B}</small>` : ""}${neu}${pen}${w ? `<small>✓ ${nm(w)} avança${({ golfora: " (gol fora)", neutro: " (jogo extra)", penaltis: " (pênaltis)" })[por] || ""}</small>` : ""}</div>`;
  };
  return `${cab}<div class="acoes"><button class="b sim" data-a="po-fase">🎲 Simular próxima fase</button></div>
   <div class="comps">${b.r.map((rd, ri) => `<div class="comp-col"><h4>${rod(ri)}</h4>${rd.map((t, ti) => tie(t, ri, ti)).join("")}</div>`).join("")}</div>
   ${ord ? `<p class="dica"><b>Campeão: ${nm(ord[0])}</b>${d > 0 ? ` · Sobem pelo mata-mata: ${ord.slice(0, p).map(nm).join(", ")}` : ""}</p>` : ""}`;
}
function desenharPO() { const el = $("po"); if (!el) return; el.hidden = !FM(ui.div).po; el.innerHTML = FM(ui.div).po ? htmlPO() : ""; }
const COR_COMP = ["#58a6ff", "#f0883e", "#bc8cff", "#3fb950", "#d29922", "#f778ba"];
function descVaga(q) {                   // texto da dica ao passar o mouse na barra colorida
  const c = S.cfg.comps[q.c];
  return c.nome + " – " + (q.tipo === "externa" ? "vaga externa" + (q.motivo ? ": " + q.motivo : "") : q.herdou ? `herdou a vaga (${q.pos}º colocado)` : `${q.pos}º colocado`);
}
function desenharClassif(K) {
  const el = $("classif"); if (!el || !K) return;
  el.innerHTML = `<h3>Competições internacionais</h3><p class="dica">Vagas pela tabela da Série A. Quem ganha vaga por fora (★) libera a posição na tabela e o próximo da fila herda a vaga.</p>
   <div class="comps">${S.cfg.comps.map((c, i) => `<div class="comp-col"><h4><i style="background:${COR_COMP[i % COR_COMP.length]}"></i>${h(c.nome)} <small>${K.comps[i].length} ${K.comps[i].length === 1 ? "vaga" : "vagas"}</small></h4><ol>${
     K.comps[i].map(q => { const t = T.get(q.id); return `<li>${esc(t)}<span>${h(t.nome)} <small>${h(t.uf)}</small></span>${q.tipo === "externa" ? `<small>★ externa${q.motivo ? " · " + h(q.motivo) : ""}</small>` : `<small>${q.pos}º${q.herdou ? " · herdou" : ""}</small>`}</li>`; }).join("") || `<li class="vazio">Sem times.</li>`}</ol></div>`).join("")}</div>`;
}
function htmlExterno() {
  const comps = S.cfg.comps;
  const grupos = S.divs.map((l, d) => `<optgroup label="Série ${LETRAS[d]}">${[...l].map(id => T.get(id)).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"))
    .map(t => `<option value="${h(t.id)}"${t.id === ui.extSel ? " selected" : ""}>${h(t.nome)} (${h(t.uf)})</option>`).join("")}</optgroup>`).join("");
  return `<h3>Vagas externas</h3><p class="dica">Marque quem ganha vaga fora da tabela (campeão de copa, da competição de baixo…). Se o time já estiver numa vaga melhor, ela passa para o próximo da fila.</p>
   <div class="pun"><select id="ext-time" aria-label="Time">${grupos}</select><select id="ext-comp" aria-label="Competição">${comps.map((c, i) => `<option value="${i}">${h(c.nome)}</option>`).join("")}</select>
    <input id="ext-mot" placeholder="Como ganhou (opcional)" maxlength="60"><button class="b" data-a="ext-add">Marcar</button></div>
   <ul class="lista-pun">${S.ext.map((x, i) => `<li>${esc(T.get(x.id))}<span><b>${h(T.get(x.id).nome)}</b> → ${h(comps[x.comp] ? comps[x.comp].nome : "?")}${x.motivo ? " · " + h(x.motivo) : ""}</span><button class="b peq" data-a="ext-del" data-v="${i}" aria-label="Remover vaga externa">×</button></li>`).join("") || `<li class="vazio">Nenhuma vaga externa marcada.</li>`}</ul>`;
}
function marcarExterno() {
  const id = $("ext-time").value, comp = +$("ext-comp").value, motivo = $("ext-mot").value.trim();
  if (S.ext.some(x => x.id === id && x.comp === comp)) return aviso("Esse time já tem vaga externa nessa competição.", true);
  S.ext.push({ id, comp, motivo }); salvarLocal(); desenhar(); aviso("Vaga externa marcada.");
}
function desenharRodada() {
  const R = S.fix[ui.div], r = Math.min(ui.rodada, R.length); ui.rodada = r;
  $("rod-label").textContent = `${r}ª RODADA de ${R.length}`;
  $("bp").disabled = r === 1; $("bn").disabled = r === R.length;
  const G = grupos(ui.div).length, gs = Math.min(ui.grupo || 0, G - 1);
  $("jogos").innerHTML = R[r - 1].map((m, i) => {
    if (G > 1 && m.g !== gs) return "";
    const c = T.get(m.c), f = T.get(m.f), v = x => x ?? "";
    return `<div class="jogo"><span class="eq casa" title="${h(c.nome)} (${h(c.uf)})">${h(sigla(c))}${esc(c)}</span>
      <span class="placar"><input type="number" min="0" max="20" data-j="${i}" data-l="c" value="${v(m.gc)}" aria-label="Gols ${h(c.nome)}">x<input type="number" min="0" max="20" data-j="${i}" data-l="f" value="${v(m.gf)}" aria-label="Gols ${h(f.nome)}"></span>
      <span class="eq" title="${h(f.nome)} (${h(f.uf)})">${esc(f)}${h(sigla(f))}</span></div>`;
  }).join("");
}
function htmlPunicoes() {
  const ids = new Set(S.divs[ui.div]);
  const lista = S.deducoes.map((x, i) => ({ ...x, i })).filter(x => ids.has(x.id));
  const opcoes = [...ids].map(id => T.get(id)).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"))
    .map(t => `<option value="${h(t.id)}">${h(t.nome)} (${h(t.uf)})</option>`).join("");
  return `<h3>Dedução de pontos – Série ${LETRAS[ui.div]}</h3>
   <p class="dica">Simule punições esportivas: os pontos saem da tabela da temporada atual e voltam ao zero na próxima.</p>
   <div class="pun"><select id="pun-time" aria-label="Time">${opcoes}</select><input id="pun-pts" type="number" min="1" value="3" aria-label="Pontos a deduzir">
    <input id="pun-mot" placeholder="Motivo (opcional)" maxlength="60"><button class="b" data-a="pun-add">Aplicar</button></div>
   <ul class="lista-pun">${lista.map(x => `<li>${esc(T.get(x.id))}<span><b>${h(T.get(x.id).nome)}</b> −${x.pts} pts${x.motivo ? " · " + h(x.motivo) : ""}</span><button class="b peq" data-a="pun-del" data-v="${x.i}" aria-label="Remover punição">×</button></li>`).join("") || `<li class="vazio">Nenhuma punição nesta série.</li>`}</ul>`;
}
const histComps = a => (S.cfg.comps || []).map((c, ci) => a.classif && a.classif[ci] && a.classif[ci].length
  ? `<p><b>${h(c.nome)}</b> · ${a.classif[ci].map(([id, t]) => (T.get(id) ? h(T.get(id).nome) : h(id)) + (t === "externa" ? " ★" : "")).join(", ")}</p>` : "").join("");
function vHistorico() {
  const H = S.historico, nome = id => T.get(id) ? h(T.get(id).nome) : h(id);
  if (!H.length) { $("conteudo").innerHTML = `<section class="card"><p class="vazio">Nenhuma temporada encerrada ainda. Simule uma temporada e clique em “Encerrar temporada”.</p></section>`; return; }
  const tit = new Map(); H.forEach(a => { const id = a.divs[0][0][0]; tit.set(id, (tit.get(id) || 0) + 1); });
  const crest = id => T.get(id) ? esc(T.get(id)) : "";
  $("conteudo").innerHTML = `<section class="card"><h3>Títulos da Série A</h3><ol class="tit">${[...tit].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, q]) => `<li>${crest(id)}${nome(id)}<b>${q}</b></li>`).join("")}</ol></section>` +
   [...H].reverse().map(a => `<details class="card"><summary>Temporada ${a.ano} — campeão: ${nome(a.divs[0][0][0])}</summary>${a.divs.map((l, d) =>
     `<p><b>Série ${LETRAS[d]}</b> · ${l.slice(0, 3).map(([id, p], i) => `${i + 1}º ${nome(id)} (${p})`).join(" · ")}` +
     `${d < a.descem.length && a.descem[d].length ? `<br><small>Descem: ${a.descem[d].map(nome).join(", ")}</small>` : ""}` +
     `${d > 0 && a.sobem[d - 1].length ? `<br><small>Sobem: ${a.sobem[d - 1].map(nome).join(", ")}</small>` : ""}</p>`).join("")}${histComps(a)}</details>`).join("");
}
function punir() {
  const id = $("pun-time").value, pts = parseInt($("pun-pts").value), motivo = $("pun-mot").value.trim();
  if (!id || !(pts > 0)) return aviso("Escolha o time e informe quantos pontos deduzir.", true);
  S.deducoes.push({ id, pts, motivo }); salvarLocal(); desenhar();
  aviso("Punição aplicada.");
}

