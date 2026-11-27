// Teste automático do campeonato (tarefa 0.10)
// Uso:  node teste_campeonato.js [pasta do projeto] [campeonato.js]        (padrão: pasta atual; carrega os scripts listados em campeonato/index.html)
//       node teste_campeonato.js [pasta] --hash                            (só imprime a "impressão digital" das temporadas)
// Simula 30 temporadas em 2 cenários e nos 2 modos de partida (equilibrada e por força) e confere, a cada temporada:
//   total de times constante e sem repetidos · tamanho de cada divisão igual · subidas = descidas = vagas de acesso
//   quem sobe/desce está na divisão certa · campeão definido (e igual ao do mata-mata) · classificação do mata-mata completa
//   forças entre 1 e 1000 · save e carga devolvem a mesma tabela e a mesma chave.
// Sai com código 1 se algo falhar.
const fs = require("fs"), vm = require("vm"), path = require("path"), crypto = require("crypto");
const args = process.argv.slice(2), soHash = args.includes("--hash"), pos = args.filter(a => !a.startsWith("--"));
const raiz = path.resolve(pos[0] || ".");
// scripts do campeonato, na ordem em que o campeonato/index.html os carrega (ou só o arquivo informado como 2º argumento)
const paginas = pos[1] ? [path.resolve(pos[1])]
  : [...fs.readFileSync(path.join(raiz, "campeonato/index.html"), "utf8").matchAll(/<script src="([^"]+)"/g)].map(m => m[1])
      .filter(s => !s.startsWith("../core/")).map(s => path.join(raiz, "campeonato", s.split("?")[0]));
const TJ = fs.readFileSync(path.join(raiz, "times.json"), "utf8");

function ambiente() {
  const mem = {}, el = () => ({ addEventListener() {}, classList: { add() {}, remove() {}, toggle() {} }, style: {}, dataset: {}, set innerHTML(v) {}, set textContent(v) {}, set hidden(v) {}, set disabled(v) {}, get value() { return "1"; } });
  const ctx = { document: { getElementById: () => el(), querySelector: () => null, querySelectorAll: () => [], activeElement: null, createElement: () => el() }, fetch: () => Promise.reject(new Error("sem rede")),
    localStorage: { getItem: k => k in mem ? mem[k] : null, setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } },
    console, Math, setTimeout, clearTimeout, confirm: () => true, URL, crypto: require("crypto").webcrypto, performance, __TJ: TJ };
  vm.createContext(ctx);
  for (const f of ["hub-data", "rng", "sim", "regras", "matamata"]) {      // o matamata.js só existe depois da tarefa 1.6
    const p = path.join(raiz, "core", f + ".js");
    if (fs.existsSync(p)) vm.runInContext(fs.readFileSync(p, "utf8").replace(/^const (HubData|RNG|Sim|Regras|Matamata)\b/m, "var $1"), ctx);
  }
  for (const f of paginas) vm.runInContext(fs.readFileSync(f, "utf8"), ctx, { filename: f });   // um script por vez, como no navegador
  vm.runInContext(`;globalThis.__api = {
  montar(modo, fmt, tam, acc, semente) {
    const all = JSON.parse(__TJ).times; TIMES = all; T.clear(); TIMES.forEach(t => T.set(t.id, t));
    const br = all.filter(t => t.pais === "Brasil").sort((a, b) => b.forca - a.forca).map(t => t.id); RNG.semear(semente);
    let p = 0; S = { cfg: { pv: 3, pe: 1, turnos: 2, modo, desempates: ["vitorias", "saldo", "golspro"], acc, comps: [], fmt }, ano: 1, deducoes: [], ext: [], historico: [], forcas: {}, sorteio: RNG.rnd(2147483648), divs: tam.map(n => br.slice(p, p += n)) };
    montarFix();
  },
  simularTudo() { S.divs.forEach((_, d) => simular(d)); },
  parcial() { S.divs.forEach((_, d) => { simular(d, 1); simular(d, 2); }); },
  estado() { return { completo: completaTudo(), n: S.divs.length, acc: S.cfg.acc, fmt: S.cfg.fmt, divs: S.divs.map(l => [...l]), ano: S.ano }; },
  campeao() { return ranking(0)[0]; },
  ordemPO(d) { return FM(d).po ? poOrdem(d) : null; },
  qtdClassificados(d) { return nK(d); },
  nDiretos(d) { return nDir(d); },
  pp(d) { return pp(d); },
  rankingDe(d) { return ranking(d); },
  encerrar() { encerrar(); return S.historico[S.historico.length - 1]; },
  novasDivs() { return S.divs.map(l => [...l]); },
  forcas() { return Object.values(S.forcas); },
  tabelas() { return JSON.stringify(S.divs.map((_, d) => S.fix[d].length && grupos(d).map((_, g) => tabela(d, g).map(x => [x.id, x.P, x.SG])))); },
  chaves() { S.divs.forEach((_, d) => poSync(d)); return JSON.stringify(S.po); },
  ciclo() { const j = JSON.parse(JSON.stringify(paraJSON())); deJSON(j); },
  historico() { return JSON.stringify(S.historico); },
  auditar() {                                   // como cada confronto do mata-mata foi decidido
    const r = { sem: 0, placar: 0, golfora: 0, neutro: 0, penaltis: 0, folga: 0, incoerente: [] };
    S.divs.forEach((_, d) => poSync(d));
    S.po.forEach(b => b && b.r.forEach(rd => rd.forEach(t => {
      if (t.bye) { r.folga++; return; }
      const por = Matamata.decididoPor(t); if (!por) { r.sem++; return; } r[por]++;
      const [A, B] = Matamata.agregado(t), dp = t.desempate || "penaltis";
      if (t.n && (A !== B) && t.n.some(x => x != null)) r.incoerente.push("jogo extra com o agregado já decidido");
      if (t.n && dp !== "neutro") r.incoerente.push("jogo extra fora da regra");
      if (t.pen && por !== "penaltis") r.incoerente.push("pênaltis sorteados sem precisar");
      if (por === "golfora" && (dp !== "golfora" || t.l.length !== 2)) r.incoerente.push("gol fora usado onde não vale");
      if (por === "neutro" && dp !== "neutro") r.incoerente.push("jogo extra usado fora da regra");
    })));
    return r;
  },
  existeTime(id) { return T.has(id); }
};`, ctx);
  return ctx.__api;
}

const F = (g, tn, po, k, p, pl, fl, dp = "penaltis") => ({ g, tn, po, k, p, pl, fl, dp });
const CENARIOS = [
  { nome: "grupos e mata-mata (A 12 com mata-mata, B 16 com mata-mata, C 24 em 4 grupos)", tam: [12, 16, 24], acc: [4, 4],
    fmt: [F(1, 2, true, 4, 1, 2, 1), F(1, 2, true, 6, 2, 1, 1), F(4, 1, true, 2, 4, 2, 2)] },
  { nome: "várias voltas, sem mata-mata em A e B (A 12 x3, B 14 x1, C 16 em 2 grupos x2)", tam: [12, 14, 16], acc: [3, 3],
    fmt: [F(1, 3, false, 4, 1, 2, 1), F(1, 1, false, 4, 1, 2, 1), F(2, 2, true, 3, 4, 1, 1)] },
  { nome: "desempate por jogo extra em campo neutro (A 12, B 16, C 24 em 4 grupos)", tam: [12, 16, 24], acc: [4, 4], regra: "neutro",
    fmt: [F(1, 2, true, 4, 1, 2, 2, "neutro"), F(1, 2, true, 6, 2, 2, 1, "neutro"), F(4, 1, true, 2, 4, 1, 1, "neutro")] },
  { nome: "desempate por gol fora (A 12, B 16, C 24 em 4 grupos)", tam: [12, 16, 24], acc: [4, 4], regra: "golfora",
    fmt: [F(1, 2, true, 4, 1, 2, 2, "golfora"), F(1, 2, true, 6, 2, 2, 2, "golfora"), F(4, 1, true, 2, 4, 2, 1, "golfora")] }
];

const falhas = []; let conferencias = 0;
const ok = (cond, msg) => { conferencias++; if (!cond) falhas.push(msg); };
const hashes = [];

CENARIOS.forEach((c, ci) => { for (const modo of ["equilibrada", "forca"]) {
  const totais = { sem: 0, placar: 0, golfora: 0, neutro: 0, penaltis: 0, folga: 0 };
  const A = ambiente(), tag = `[${modo}] ${c.nome.split(" (")[0]}`; A.montar(modo, c.fmt, c.tam, c.acc, 12345);
  const total = c.tam.reduce((s, x) => s + x, 0);
  for (let t = 1; t <= 30; t++) {
    const T0 = `${tag} temporada ${t}`;
    try {
    if (t % 10 === 1) {                                          // save e carga no meio da temporada
      A.parcial(); const antes = [A.tabelas(), A.chaves()]; A.ciclo(); ok(A.tabelas() === antes[0], `${T0}: a tabela mudou depois de salvar e carregar`);
    }
    A.simularTudo(); const e = A.estado(); ok(e.completo, `${T0}: a temporada não ficou completa`);
    if (!soHash && (ci > 1 || c.fmt.some(f => f.po))) { const au = A.auditar(); Object.keys(totais).forEach(k => totais[k] += au[k]);
      ok(au.sem === 0, `${T0}: ${au.sem} confronto(s) do mata-mata sem vencedor`); ok(au.incoerente.length === 0, `${T0}: ${[...new Set(au.incoerente)].join("; ")}`); }
    const antesChaves = A.chaves(); A.ciclo(); ok(A.chaves() === antesChaves, `${T0}: a chave do mata-mata mudou depois de salvar e carregar`);
    const camp = A.campeao(); ok(camp && A.existeTime(camp), `${T0}: campeão indefinido`);
    const ords = c.fmt.map((f, d) => A.ordemPO(d));
    c.fmt.forEach((f, d) => {
      if (!f.po) return; const o = ords[d], K = A.qtdClassificados(d);
      ok(o && o.length === K && new Set(o).size === K, `${T0}: classificação do mata-mata da divisão ${d} incompleta (${o && o.length} de ${K})`);
    });
    if (c.fmt[0].po) ok(ords[0] && ords[0][0] === camp, `${T0}: o campeão não é o vencedor do mata-mata da Série A`);
    const rk = e.divs.map((_, d) => A.rankingDe(d));
    const reg = A.encerrar(), novas = A.novasDivs(), todos = novas.flat();
    ok(todos.length === total && new Set(todos).size === total, `${T0}: total de times mudou ou há time repetido (${todos.length}, únicos ${new Set(todos).size})`);
    novas.forEach((l, d) => ok(l.length === c.tam[d], `${T0}: a divisão ${d} passou de ${c.tam[d]} para ${l.length} times`));
    ok(reg.divs[0][0][0] === camp, `${T0}: o campeão do histórico difere do campeão da tabela`);
    c.acc.forEach((q, k) => {
      ok(reg.sobem[k].length === q && reg.descem[k].length === q, `${T0}: subidas (${reg.sobem[k].length}) e descidas (${reg.descem[k].length}) diferem das ${q} vagas entre ${k} e ${k + 1}`);
      ok(reg.sobem[k].every(id => novas[k].includes(id)), `${T0}: nem todo time que subiu está na divisão ${k}`);
      ok(reg.descem[k].every(id => novas[k + 1].includes(id)), `${T0}: nem todo time que caiu está na divisão ${k + 1}`);
      ok(JSON.stringify(reg.sobem[k]) === JSON.stringify(rk[k + 1].slice(0, q)), `${T0}: quem subiu não é o topo da classificação final da divisão ${k + 1}`);
      const f = c.fmt[k + 1];
      if (f.po && ords[k + 1]) { const p = A.pp(k + 1), dir = A.nDiretos(k + 1); ok(JSON.stringify(reg.sobem[k].slice(dir)) === JSON.stringify(ords[k + 1].slice(0, p)), `${T0}: quem subiu pelo mata-mata não é o topo da chave da divisão ${k + 1}`); }
    });
    A.forcas().forEach(v => ok(v >= 1 && v <= 1000, `${T0}: força fora de 1 a 1000 (${v})`));
    } catch (e) { ok(false, `${T0}: erro durante a simulação: ${e.message}`); break; }
  }
  if (ci < 2) hashes.push(A.historico());                       // a impressão digital só usa os cenários com o desempate padrão (compara com versões antigas)
  if (soHash) { /* só a impressão digital */ }
  else if (c.regra) ok(totais[c.regra] > 0, `[${modo}] ${c.nome.split(" (")[0]}: a regra nunca foi usada em 30 temporadas (${JSON.stringify(totais)})`);
  else if (c.fmt.some(f => f.po)) ok(totais.penaltis > 0 && totais.neutro === 0 && totais.golfora === 0, `[${modo}] ${c.nome.split(" (")[0]}: no desempate padrão só deveria haver pênaltis (${JSON.stringify(totais)})`);
} });
const digital = crypto.createHash("sha256").update(hashes.join("|")).digest("hex").slice(0, 16);
if (soHash) { console.log("HASH " + digital); process.exit(0); }
console.log(`${CENARIOS.length * 2} simulações de 30 temporadas, ${conferencias} conferências`);
if (falhas.length) { console.log(`FALHOU (${falhas.length}):`); [...new Set(falhas)].slice(0, 25).forEach(f => console.log("  - " + f)); process.exit(1); }
console.log("TUDO CERTO · impressão digital das temporadas: " + digital);
