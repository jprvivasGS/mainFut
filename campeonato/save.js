/* mainFut · campeonato · save.js (3/7)
   Salvar e carregar (JSON e localStorage), baixar/abrir arquivo e a ponte com o hub (hub-data.js).
   Depende de: dados.js, competicao.js.
   Script comum: tudo fica no escopo global; carregue na ordem dados → competicao → save → questionario → temporada → eventos → inicio. */
/* ---------- Save ---------- */
function paraJSON() {                    // só os placares: as rodadas são refeitas a partir da ordem dos times
  return { versao: 2, po: S.po, ano: S.ano, cfg: S.cfg, divs: S.divs, deducoes: S.deducoes, ext: S.ext, historico: S.historico,
    placar: S.fix.map(rs => rs.flatMap(r => r.map(m => (m.gc == null || m.gf == null) ? null : m.ac == null ? [m.gc, m.gf] : [m.gc, m.gf, m.ac, m.af, m.vc, m.vf]))),   // gols e, se houver, cartões
    forcas: S.forcas, sorteio: S.sorteio,                    // só as forças que mudaram desde a base: { id: força }
    rng: RNG.salvar() };                 // { semente, estado }: ao carregar, os sorteios continuam de onde pararam
}
function deJSON(o) {
  if (!o || !Array.isArray(o.divs) || !o.cfg) throw new Error("Arquivo de save inválido.");
  const falta = o.divs.flat().filter(id => !T.has(id));
  if (falta.length) throw new Error("A base não tem mais estes times: " + falta.slice(0, 5).join(", "));
  S = { cfg: o.cfg, ano: o.ano, divs: o.divs, deducoes: o.deducoes || [], ext: o.ext || [], historico: o.historico || [], forcas: o.forcas || {}, sorteio: o.sorteio ?? (o.ano || 1) * 7919 };   // saves antigos: todos na força da base
  S.cfg.comps = S.cfg.comps || [];       // saves antigos não tinham competições
  S.cfg.modo = S.cfg.modo || "forca";    // saves antigos já eram jogados por força
  S.cfg.desempates = Regras.validos(S.cfg.desempates || ["vitorias", "saldo", "golspro"]);   // saves antigos: V > SG > GP, depois ordem alfabética
  S.cfg.fmt = S.cfg.fmt || S.divs.map(() => ({ g: 1, tn: S.cfg.turnos, po: false, k: 4, p: 1, pl: 2, fl: 1, dp: "penaltis" }));
  montarFix();
  S.fix.forEach((rs, d) => rs.flat().forEach((m, i) => { const p = o.placar?.[d]?.[i]; if (p) { m.gc = p[0]; m.gf = p[1]; if (p.length > 2) [m.ac, m.af, m.vc, m.vf] = p.slice(2); } }));
  if (Array.isArray(o.po) && o.po.length === S.divs.length) S.po = o.po;
  RNG.restaurar(o.rng);                  // saves antigos não têm "rng": seguem com a semente da página
  ui = { aba: "temporada", div: 0, rodada: 1 };
}
function salvarLocal() { try { localStorage.setItem(LOCAL, JSON.stringify(paraJSON())); } catch (e) { /* sem armazenamento */ } sincronizarHub(); }

/* ---------- Ponte com o hub (hub-data.js) ---------- */
// Grava no contrato do hub: campeonato:progresso { concluidas, total } e campeonato:campeao { id, nome, uf }.
// concluidas = temporadas encerradas; total = concluidas + a temporada em andamento.
// campeao = campeão da Série A assim que ela termina; antes disso, o da última temporada encerrada.
function sincronizarHub() {
  if (typeof HubData === "undefined" || !S) return;      // sem hub-data.js na página, o campeonato segue normal
  try {
    const feitas = S.historico.length;
    HubData.set("campeonato:progresso", { concluidas: feitas, total: feitas + 1 });
    const id = completa(0) ? ranking(0)[0] : (feitas ? S.historico[feitas - 1].divs[0][0][0] : null), t = id && T.get(id);
    if (t) HubData.set("campeonato:campeao", { id: t.id, nome: t.nome, uf: t.uf });
    else HubData.remove("campeonato:campeao");
  } catch (e) { /* o hub é opcional: nunca atrapalha o save */ }
}
function limparHub() {
  if (typeof HubData === "undefined") return;
  HubData.remove("campeonato:progresso"); HubData.remove("campeonato:campeao");
}
function baixar() {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(paraJSON())], { type: "application/json" }));
  a.download = `campeonato-temporada-${S.ano}.json`;
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  aviso("Save baixado.");
}
function abrirArquivo() {
  const i = document.createElement("input");
  i.type = "file"; i.accept = ".json,application/json";
  i.onchange = () => {
    const f = i.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = () => { try { deJSON(JSON.parse(r.result)); salvarLocal(); desenhar(); aviso("Save carregado."); } catch (e) { aviso(e.message || "Não consegui ler esse save.", true); } };
    r.readAsText(f);
  };
  i.click();
}

