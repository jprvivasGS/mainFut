/* mainFut · campeonato · competicao.js (2/7)
   Regras e cálculo da competição: rodadas, simulação, tabela, classificação geral, ligação com o mata-mata, vagas internacionais, encerrar a temporada e simular anos.
   Depende de: dados.js.
   Script comum: tudo fica no escopo global; carregue na ordem dados → competicao → save → questionario → temporada → eventos → inicio. */
/* ---------- Rodadas (método do círculo) ---------- */
const gerarRodadas = Regras.gerarRodadas;   // ../core/regras.js
const FM = d => S.cfg.fmt[d];            // formato da divisão: {g grupos, tn vezes que os times se enfrentam (1, 2, 3…), po mata-mata, k classificados, p vagas via mata-mata, pl jogos/confronto, fl jogos da final}
const grupos = d => { const n = S.divs[d].length / FM(d).g; return Array.from({ length: FM(d).g }, (_, g) => S.divs[d].slice(g * n, (g + 1) * n)); };
const montarFix = () => {
  S.fix = S.divs.map((_, d) => {
    const gs = grupos(d).map((ids, g) => gerarRodadas(ids, FM(d).tn).map(r => r.map(m => ({ ...m, g }))));
    return gs[0].map((_, r) => gs.flatMap(x => x[r]));      // a rodada n junta os jogos de todos os grupos
  });
  S.po = S.divs.map(() => null);
};
/* Placares vêm de ../core/sim.js (Poisson): a força de cada time pesa nos gols e o mandante leva uma pequena vantagem. */
const forca = id => S.forcas[id] ?? T.get(id)?.forca ?? 500;   // força atual: a da base ou a evoluída entre temporadas (vai no save)
const modoPartida = () => S.cfg.modo === "forca" ? "forca" : "equilibrada";   // regra da competição (S.cfg.modo)
const golsNeutro = (a, b) => modoPartida() === "forca"      // jogo extra em campo neutro: ninguém tem o mando
  ? Sim.golsPartida(forca(a), forca(b), { mando: 1 }) : Sim.golsPartida(1, 1, { mando: 1 });
const golsJogo = (casa, fora) => modoPartida() === "forca"
  ? Sim.golsPartida(forca(casa), forca(fora))   // por força: a força de cada time pesa nos gols
  : Sim.golsPartida(1, 1);                      // equilibrada: forças iguais, só o mando de campo pesa. Retorna [gols da casa, gols do visitante]
function simular(d, rodada) {            // preenche só o que ainda não tem placar
  (rodada ? [S.fix[d][rodada - 1]] : S.fix[d]).forEach(r => r.forEach(m => {
    if (m.ac == null) Object.assign(m, Regras.cartoes());   // cartões da partida (para os desempates)
    if (m.gc != null && m.gf != null) return;
    const [gc, gf] = golsJogo(m.c, m.f);
    if (m.gc == null) m.gc = gc;         // mantém o lado que a pessoa já digitou
    if (m.gf == null) m.gf = gf;
  }));
  if (!rodada) poSim(d);                 // simular a série inclui o mata-mata
}
const ligaOk = d => S.fix[d].every(r => r.every(m => m.gc != null && m.gf != null));
const completa = d => ligaOk(d) && (!FM(d).po || !!poOrdem(d));
const completaTudo = () => S.divs.every((_, d) => completa(d));

/* ---------- Tabela ---------- */
// O cálculo e os desempates ficam em ../core/regras.js; aqui só se monta a entrada. Critérios e semente do sorteio vêm do save.
const nomeTime = id => T.get(id)?.nome ?? String(id);
const opcRegras = () => ({ pv: S.cfg.pv, pe: S.cfg.pe, deducoes: S.deducoes, criterios: S.cfg.desempates, semente: S.sorteio, nome: nomeTime });
function tabela(d, g = 0) {
  const jogos = S.fix[d].flat().filter(m => m.g === g);
  return Regras.tabela(grupos(d)[g], jogos, opcRegras()).map(x => ({ ...x, t: T.get(x.id) }));
}

/* ---------- Classificação geral, mata-mata e ranking final ---------- */
const pp = d => d === 0 ? 1 : FM(d).g > 1 ? S.cfg.acc[d - 1] : FM(d).p;            // vagas de acesso decididas no mata-mata
const nDir = d => d > 0 && FM(d).po && FM(d).g === 1 ? S.cfg.acc[d - 1] - pp(d) : 0; // sobem direto pela tabela
const nK = d => FM(d).g === 1 ? FM(d).k : FM(d).k * FM(d).g;                         // classificados ao mata-mata
function base(d) {                       // tabela geral: 1 grupo = a própria tabela; vários = posição no grupo, depois pontos e os desempates da competição (sem confronto direto)
  if (FM(d).g === 1) return tabela(d, 0);
  const cmp = Regras.comparador(S.cfg.desempates, S.sorteio, nomeTime);
  return grupos(d).flatMap((_, g) => tabela(d, g).map((x, i) => ({ ...x, pos: i })))
    .sort((a, b) => a.pos - b.pos || b.P - a.P || cmp(a, b));
}
function qualificados(d) {               // ids na ordem de cabeça de chave
  const f = FM(d); if (!f.po) return [];
  return (f.g === 1 ? base(d).slice(nDir(d), nDir(d) + f.k) : base(d).filter(x => x.pos < f.k)).map(x => x.t.id);
}
/* ---------- Mata-mata: o motor está em ../core/matamata.js; aqui só se liga à competição ---------- */
const poVenc = Matamata.vencedor, agg = Matamata.agregado;
const regrasPO = f => ({ pernas: f.pl, final: f.fl, desempate: f.dp });   // jogos por confronto, jogos da final e desempate (questionário)
const opcoesPO = () => ({ gols: golsJogo, golsNeutro, penaltis: () => RNG.rnd(2) ? [5, 4] : [4, 5] });
function poSync(d) {                     // cria a chave quando a fase de pontos termina e repassa os vencedores
  const f = FM(d); if (!f.po || !ligaOk(d)) { S.po[d] = null; return; }
  S.po[d] = Matamata.sincronizar(S.po[d], qualificados(d), regrasPO(f));
}
function poOrdem(d) { poSync(d); return Matamata.ordem(S.po[d]); }   // campeão, vice, semifinalistas… (null enquanto não termina)
function poSim(d) { poSync(d); if (S.po[d]) Matamata.simular(S.po[d], opcoesPO()); }
function poFase(d) {
  poSync(d); const b = S.po[d];
  if (!b) { aviso("Termine a fase de pontos antes.", true); return false; }
  const ri = Matamata.proximaRodada(b);
  if (ri < 0) { aviso("O mata-mata já terminou.", true); return false; }
  Matamata.jogarRodada(b, ri, opcoesPO()); return true;
}
function ranking(d) {                    // ordem final: sobe direto, resultado do mata-mata, resto da tabela
  const B = base(d).map(x => x.t.id); if (!FM(d).po) return B;
  const dr = B.slice(0, nDir(d)), Qs = qualificados(d), usados = new Set([...dr, ...Qs]);
  return [...dr, ...(poOrdem(d) || Qs), ...B.filter(id => !usados.has(id))];
}
function zonas(d) {
  const f = FM(d), B = base(d).map(x => x.t.id), a = S.cfg.acc, Qs = new Set(qualificados(d)), z = new Map();
  const sobe = d > 0 ? a[d - 1] : 0, desce = d < S.divs.length - 1 ? a[d] : 0, dir = f.po ? nDir(d) : sobe;
  B.forEach((id, i) => z.set(id, d === 0 && !f.po && i === 0 ? "top" : i < dir ? "up" : Qs.has(id) ? "po" : desce && i >= B.length - desce ? "down" : ""));
  return z;
}

/* ---------- Vagas internacionais (recalculadas a cada mudança) ---------- */
function classificar() {
  const comps = S.cfg.comps || [];
  if (!comps.length) return null;
  const rank = ranking(0), ja = new Map(), lista = comps.map(() => []);
  let ini = 0;                           // posições já "reservadas" pelas competições anteriores
  comps.forEach((c, ci) => {
    let vagas = c.vagas;
    S.ext.filter(x => x.comp === ci && T.has(x.id)).forEach(x => {
      if (ja.has(x.id)) { vagas++; return; }                           // já tem vaga melhor: esta passa para o próximo da fila
      const q = { c: ci, id: x.id, tipo: "externa", motivo: x.motivo };
      ja.set(x.id, q); lista[ci].push(q);
    });
    rank.forEach((id, i) => {            // o time externo não ocupa vaga da tabela, então o próximo colocado herda
      if (vagas <= 0 || ja.has(id)) return;
      const q = { c: ci, id, tipo: "liga", pos: i + 1, herdou: i + 1 > ini + c.vagas };
      ja.set(id, q); lista[ci].push(q); vagas--;
    });
    lista[ci].sort((a, b) => (a.tipo === "externa") - (b.tipo === "externa") || (a.pos || 0) - (b.pos || 0));
    ini += c.vagas;
  });
  return { comps: lista, por: ja };
}

/* ---------- Fim de temporada: acesso e descenso ---------- */
function encerrar() {
  const K = classificar(), ids = S.divs.map((_, d) => ranking(d)), pts = S.divs.map((_, d) => new Map(base(d).map(x => [x.t.id, x.P]))), n = S.cfg.acc;
  const reg = {
    ano: S.ano,
    classif: K ? K.comps.map(l => l.map(q => [q.id, q.tipo])) : [],
    divs: ids.map((l, d) => l.map(id => [id, pts[d].get(id)])),
    sobem: n.map((q, k) => ids[k + 1].slice(0, q)),                     // topo da divisão k+1 sobe
    descem: n.map((q, k) => ids[k].slice(ids[k].length - q))            // fim da divisão k desce
  };
  S.historico.push(reg);
  S.divs = ids.map((l, d) => {
    const sobe = d > 0 ? n[d - 1] : 0, desce = d < ids.length - 1 ? n[d] : 0;
    return embaralhar([...l.slice(sobe, l.length - desce), ...(d > 0 ? reg.descem[d - 1] : []), ...(d < ids.length - 1 ? reg.sobem[d] : [])]);
  });
  reg.sobem.flat().forEach(id => S.forcas[id] = Sim.evoluirForca(forca(id), "sobe"));    // quem subiu ganha um pouco de força
  reg.descem.flat().forEach(id => S.forcas[id] = Sim.evoluirForca(forca(id), "desce"));  // quem caiu perde um pouco (limite 1 a 1000)
  S.ano++; S.sorteio = RNG.rnd(2147483648); S.deducoes = []; S.ext = []; montarFix();   // sorteio de desempate novo a cada temporada
}
function simularAnos() {
  const k = Math.min(Math.max(parseInt($("nAnos").value) || 1, 1), 100);
  for (let i = 0; i < k; i++) { S.divs.forEach((_, d) => simular(d)); encerrar(); }
  ui.rodada = 1; salvarLocal(); desenhar();
  aviso(k > 1 ? `${k} temporadas simuladas. Veja o histórico.` : "1 temporada simulada. Veja o histórico.");
}

