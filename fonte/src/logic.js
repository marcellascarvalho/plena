// Regras de negócio da PLENA, sem tela: atenção, finanças, indicadores, projeções e comandos.
import { ENT } from "./schema.js";
export const pad = n => String(n).padStart(2, "0");
export const iso = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const dia = s => { const [y, m, d] = s.split("-").map(Number); return Math.round(Date.UTC(y, m - 1, d) / 864e5); };
export const soma = (s, n) => new Date((dia(s) + n) * 864e5).toISOString().slice(0, 10);
export const somaMes = (s, n) => { const [y, m, d] = s.split("-").map(Number), u = new Date(Date.UTC(y, m - 1 + n + 1, 0)).getUTCDate(), b = new Date(Date.UTC(y, m - 1 + n, Math.min(d, u))); return b.toISOString().slice(0, 10); };
export const proxima = (s, r) => r === "Semanal" ? soma(s, 7) : r === "Mensal" ? somaMes(s, 1) : r === "Anual" ? somaMes(s, 12) : null;
export const brl = v => (+v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const pl = (n, a, b) => `${n} ${n === 1 ? a : b}`;
export const titulo = (D, t, r) => { const e = ENT[t], f = e.f.find(x => x.k === e.titulo), v = r?.[e.titulo]; return f.t === "ref" ? titulo(D, f.o, D[f.o].find(x => x.id === v)) : v ? (f.t === "date" ? v.split("-").reverse().join("/") : v) : "Sem título"; };
export const encerrado = (t, r) => { const d = ENT[t].done; return !!d && d[1].includes(r[d[0]]); };
export const ocorre = (e, d) => { if (d < e.data) return false; if (d === e.data) return true; const n = dia(d) - dia(e.data); return e.recorrencia === "Semanal" ? n % 7 === 0 : e.recorrencia === "Mensal" ? somaMes(e.data, (+d.slice(0, 4) - +e.data.slice(0, 4)) * 12 + +d.slice(5, 7) - +e.data.slice(5, 7)) === d : e.recorrencia === "Anual" ? d.slice(5) === e.data.slice(5) : false; };
const SEM_PASSADO = new Set(["eventos", "encontros", "consultas", "medicamentos", "viagens", "inventario", "alugueis"]);
const VERBO = { contas_pagar: "vence", documentos: "vence", despensa: "vence", estoque_casa: "vence", produtos_pessoais: "vence", inventario: "garantia termina", medicamentos: "termina", viagens: "embarque", alugueis: "contrato termina", dividas: "vence", assinaturas: "cobrança", tarefas: "prazo", objetivos: "prazo", projetos: "prazo" };
const quando = n => n < 0 ? `há ${pl(-n, "dia", "dias")}` : n === 0 ? "hoje" : n === 1 ? "amanhã" : `em ${n} dias`;

/** Tudo o que tem data, de todos os módulos, num dia */
export function noDia(D, d) {
  const out = [];
  for (const t in ENT) { const e = ENT[t]; if (!e.due) continue; for (const r of D[t]) if (t === "eventos" ? ocorre(r, d) : r[e.due] === d) out.push({ t, r, m: e.m, hora: r.hora || "", titulo: titulo(D, t, r), fim: encerrado(t, r) }); }
  for (const c of D.contatos) if (c.aniversario && c.aniversario.slice(5) === d.slice(5)) out.push({ t: "contatos", r: c, m: "social", hora: "", titulo: "Aniversário de " + c.nome });
  return out.sort((a, b) => (a.hora || "99").localeCompare(b.hora || "99"));
}
/** Central de atenção */
export function atencao(D, hoje, mudo = []) {
  const out = [], add = (t, r, nivel, texto, ordem, tit) => out.push({ t, id: r.id, m: ENT[t].m, nivel, texto, ordem, titulo: tit || titulo(D, t, r) });
  for (const t in ENT) {
    const e = ENT[t]; if (!e.due) continue;
    for (const r of D[t]) {
      let d = r[e.due]; if (!d || encerrado(t, r)) continue;
      if (t === "eventos") { d = [0, 1].map(i => soma(hoje, i)).find(x => ocorre(r, x)); if (!d) continue; }
      const n = dia(d) - dia(hoje); if (n > e.lead || (n < 0 && SEM_PASSADO.has(t))) continue;
      const v = VERBO[t]; add(t, r, n < 0 ? "critico" : n <= 1 ? "atencao" : "aviso", n < 0 ? (v === "vence" ? "Venceu " : "Atrasado ") + quando(n) : (v ? v[0].toUpperCase() + v.slice(1) + " " : "") + (v ? quando(n) : quando(n)[0].toUpperCase() + quando(n).slice(1)) + (r.hora ? ` às ${r.hora.slice(0, 5)}` : ""), n);
      if (t === "eventos" && !r.confirmado && r.participantes) out.at(-1).texto += ", sem confirmação";
    }
  }
  for (const c of D.contatos) {
    if (c.aniversario) { const a = hoje.slice(0, 4) + c.aniversario.slice(4); let n = dia(a) - dia(hoje); if (n < 0) n = dia(somaMes(a, 12)) - dia(hoje); if (n <= 7) add("contatos", c, n <= 1 ? "atencao" : "aviso", "Aniversário " + quando(n), n); }
    if (c.falar_a_cada && c.ultimo_contato) { const n = dia(hoje) - dia(c.ultimo_contato); if (n >= c.falar_a_cada) add("contatos", c, "aviso", `Última conversa há ${pl(n, "dia", "dias")}`, 5); }
  }
  for (const t of ["despensa", "estoque_casa"]) for (const p of D[t]) if (p.minimo != null && p.quantidade != null && p.quantidade <= p.minimo) add(t, p, "aviso", "Hora de repor", 6);
  for (const o of D.objetivos) if ((o.status || "Em andamento") === "Em andamento" && o.atualizado_em && dia(hoje) - dia(o.atualizado_em.slice(0, 10)) > 30) add("objetivos", o, "aviso", "Sem evolução há mais de 30 dias", 8);
  for (const c of financas(D, hoje.slice(0, 7), hoje).orc) if (c.gasto > c.limite) add("orcamentos", c.r, "critico", `Passou ${brl(c.gasto - c.limite)} do limite do mês`, 0, "Orçamento de " + c.categoria);
  const L = { critico: 0, atencao: 1, aviso: 2 };
  return out.filter(x => !mudo.includes(x.m)).sort((a, b) => L[a.nivel] - L[b.nivel] || a.ordem - b.ordem);
}
const S = (l, f) => l.reduce((s, x) => s + (+f(x) || 0), 0);
export function financas(D, mes, hoje = iso()) {
  const L = D.lancamentos.filter(x => x.data.startsWith(mes)), sit = x => x.situacao || "Realizado", tot = (tipo, s) => S(L.filter(x => x.tipo === tipo && sit(x) === s), x => x.valor);
  const bills = D.contas_pagar.filter(x => x.vencimento.startsWith(mes) && x.status !== "Paga");
  const cat = {}; for (const x of L) if (x.tipo === "Despesa" && sit(x) === "Realizado") cat[x.categoria || "Outros"] = (cat[x.categoria || "Outros"] || 0) + +x.valor;
  const saldo = S(D.contas, c => +c.saldo + S(D.lancamentos.filter(x => x.conta_id === c.id && sit(x) === "Realizado" && x.data > c.saldo_em && x.data <= hoje), x => x.tipo === "Receita" ? +x.valor : -x.valor));
  const orc = D.orcamentos.map(r => ({ r, categoria: r.categoria, limite: +r.limite, gasto: cat[r.categoria] || 0 }));
  return { receitas: tot("Receita", "Realizado"), despesas: tot("Despesa", "Realizado"), previstoR: tot("Receita", "Previsto"), previstoD: tot("Despesa", "Previsto"), pendente: tot("Despesa", "Pendente") + S(bills.filter(b => b.tipo !== "Receber"), b => b.valor), aReceber: tot("Receita", "Pendente") + S(bills.filter(b => b.tipo === "Receber"), b => b.valor), cat: Object.entries(cat).sort((a, b) => b[1] - a[1]), saldo, temSaldo: D.contas.length > 0, orc, bens: S(D.patrimonio, x => x.valor), dividas: S(D.dividas.filter(d => d.situacao !== "Quitada"), d => d.saldo) };
}
const mensal = a => a.periodicidade === "Anual" ? a.valor / 12 : a.periodicidade === "Semanal" ? a.valor * 52 / 12 : +a.valor;
export const custoAssinaturas = D => S(D.assinaturas.filter(a => !a.status || a.status === "Ativa"), mensal);
/** Projeção de saldo mês a mês, com as premissas usadas */
export function projecao(D, hoje, n = 6, corte = 0) {
  const f = financas(D, hoje.slice(0, 7), hoje), mes = i => somaMes(hoje.slice(0, 8) + "01", i).slice(0, 7), ass = custoAssinaturas(D);
  const passados = [1, 2, 3].map(i => financas(D, mes(-i), hoje)).filter(x => x.receitas || x.despesas), usaMedia = passados.length > 0;
  const m = { r: usaMedia ? S(passados, x => x.receitas) / passados.length : 0, d: usaMedia ? S(passados, x => x.despesas) / passados.length : 0 };
  const rec = tipo => mm => S(D.contas_pagar.filter(b => (b.tipo === "Receber") === tipo && b.status !== "Paga"), b => { let s = 0, d = b.vencimento, k = 0; const max = b.parcelas ? b.parcelas - (b.parcela || 1) + 1 : 999; while (d && d.slice(0, 7) <= mm && k < max && k < 400) { if (d.slice(0, 7) === mm || (mm === mes(0) && d < mm)) s += +b.valor; d = proxima(d, b.recorrencia); k++; } return s; });
  const entra = rec(true), sai = rec(false); let s = f.saldo; const pts = [];
  for (let i = 0; i < n; i++) {
    const mm = mes(i), R = i ? Math.max(m.r, entra(mm)) : entra(mm) + f.previstoR, d = i ? Math.max(m.d, sai(mm) + ass) * (1 - corte / 100) : sai(mm) + f.previstoD;
    s += R - d; pts.push({ mes: mm, entra: R, sai: d, saldo: s });
  }
  return { pts, premissas: [f.temSaldo ? `Parte do saldo atual de ${brl(f.saldo)}.` : "Sem contas cadastradas: o saldo parte de zero.", "Neste mês entram só as contas em aberto e os lançamentos previstos.", usaMedia ? `Nos próximos, vale o maior valor entre a média dos últimos ${pl(passados.length, "mês", "meses")} e o que já está agendado com as assinaturas.` : "Sem histórico de meses anteriores, valem só as contas agendadas e as assinaturas.", ...(corte ? [`Cenário com ${corte}% a menos de despesas a partir do próximo mês.`] : [])] };
}
/** Quitação de dívidas: avalanche (maior juro) ou bola de neve (menor saldo) */
export function quitar(dividas, extra, modo) {
  const L = dividas.filter(d => d.situacao !== "Quitada" && d.saldo > 0).map(d => ({ n: d.credor, s: +d.saldo, j: (+d.juros_mes || 0) / 100, p: +d.parcela || 0 }));
  if (!L.length) return null; const total = S(L, d => d.p) + extra; let juros = 0, mes = 0; const ordem = [];
  while (L.some(d => d.s > 0.005) && mes < 600) {
    mes++; let caixa = total; for (const d of L) if (d.s > 0) { const j = d.s * d.j; juros += j; d.s += j; }
    for (const d of L) if (d.s > 0) { const p = Math.min(d.p, d.s, caixa); d.s -= p; caixa -= p; }
    for (const d of [...L].sort((a, b) => modo === "avalanche" ? b.j - a.j : a.s - b.s)) if (d.s > 0 && caixa > 0) { const p = Math.min(caixa, d.s); d.s -= p; caixa -= p; }
    for (const d of L) if (d.s <= 0.005 && !ordem.some(o => o.n === d.n)) ordem.push({ n: d.n, mes });
  }
  return { meses: mes < 600 ? mes : null, juros, ordem, total };
}
export function indicadores(D, hoje) {
  const de = soma(hoje, -30), v = (a, b) => b ? Math.round(a / b * 100) : null, media = l => { const x = l.filter(y => y != null); return x.length ? Math.round(S(x, y => y) / x.length) : null; };
  const T = D.tarefas.filter(t => t.status !== "Cancelada" && ((t.concluida_em && t.concluida_em >= de) || (t.vencimento && t.vencimento >= de && t.vencimento < hoje && t.status !== "Concluída")));
  const B = D.contas_pagar.filter(b => b.tipo !== "Receber" && b.vencimento >= de && b.vencimento < hoje), O = financas(D, hoje.slice(0, 7), hoje).orc;
  const H = D.habitos.filter(h => h.ativo !== "Não"), dias = new Set(D.registros_habitos.filter(r => r.data >= de).map(r => r.data)), feitos = D.registros_habitos.filter(r => r.data >= de && H.some(h => h.id === r.habito_id)).length;
  const E = [...D.livros.filter(l => l.status && l.status !== "Quero ler").map(l => l.status === "Lido" ? 1 : l.status === "Lendo" ? .5 : 0), ...D.cursos.filter(c => c.status && c.status !== "Interesse").map(c => c.status === "Concluído" ? 1 : c.status === "Em andamento" ? .5 : 0)];
  const G = D.objetivos.filter(o => !["Sonho", "Pausado"].includes(o.status) && (o.status === "Alcançado" || +o.progresso > 0 || (o.criado_em || hoje).slice(0, 10) < soma(hoje, -30))), M = D.manutencoes, X = [...D.encontros.filter(e => e.data >= soma(hoje, -60) && e.data <= hoje && e.situacao !== "Recusado").map(e => e.situacao === "Realizado"), ...D.cultura.filter(c => c.status).map(c => c.status === "Visto"), ...D.viagens.filter(x => x.status === "Realizada" || (x.status !== "Desejo" && (x.volta || x.ida || "9") < hoje)).map(x => x.status === "Realizada")];
  const dims = [
    ["Organização", v(T.filter(t => t.status === "Concluída").length, T.length), "Tarefas concluídas entre as que venceram ou terminaram em 30 dias"],
    ["Finanças", media([v(B.filter(b => b.status === "Paga").length, B.length), v(O.filter(o => o.gasto <= o.limite).length, O.length)]), "Contas pagas em 30 dias e categorias dentro do orçamento"],
    ["Saúde e bem-estar", v(feitos, dias.size * H.length), "Hábitos cumpridos nos dias em que houve registro"],
    ["Desenvolvimento", v(S(E, x => x), E.length), "Livros e cursos iniciados que avançaram ou terminaram"],
    ["Objetivos", G.length ? Math.round(S(G, o => o.status === "Alcançado" ? 100 : Math.min(100, +o.progresso || 0)) / G.length) : null, "Progresso médio dos objetivos, contando os novos só depois de 30 dias ou do primeiro avanço"],
    ["Vida doméstica", v(M.filter(m => m.status === "Concluída" || !m.data || m.data >= hoje).length, M.length), "Manutenções em dia ou concluídas"],
    ["Experiências", v(X.filter(Boolean).length, X.length), "Encontros, viagens e programas realizados entre os planejados"]
  ].map(([n, valor, como]) => ({ n, valor, como }));
  return { dims, geral: media(dims.map(d => d.valor)) };
}
export function recomendacoes(D, hoje) {
  const out = [], a = atencao(D, hoje), f = financas(D, hoje.slice(0, 7), hoje), add = (texto, porque, ir) => out.push({ texto, porque, ir });
  const atras = D.tarefas.filter(t => t.vencimento && t.vencimento < hoje && !encerrado("tarefas", t)); if (atras.length > 2) add("Remarque ou cancele as tarefas atrasadas", `${atras.length} tarefas passaram do prazo. Uma lista realista ajuda a decidir.`, "tasks");
  for (let i = 0; i < 7; i++) { const d = soma(hoje, i), min = S(D.tarefas.filter(t => t.vencimento === d && !encerrado("tarefas", t)), t => t.minutos_previstos || 30), n = noDia(D, d).filter(x => !x.fim).length; if (min > 360 || n > 8) { add(`Alivie ${i ? "o dia " + d.slice(8) + "/" + d.slice(5, 7) : "o dia de hoje"}`, `${n} itens marcados e cerca de ${Math.round(min / 60)} h de tarefas.`, "agenda"); break; } }
  const ass = custoAssinaturas(D); if (ass > 0 && f.receitas > 0 && ass / f.receitas > .05) add("Revise suas assinaturas", `Elas somam ${brl(ass)} por mês, ${Math.round(ass / f.receitas * 100)}% do que entrou neste mês.`, "finance");
  if (f.despesas > f.receitas && f.receitas > 0) add("As despesas passaram das receitas neste mês", `Diferença de ${brl(f.despesas - f.receitas)}. Veja para onde foi antes do próximo gasto.`, "finance");
  if (f.temSaldo && f.pendente > f.saldo + f.aReceber) add("O saldo não cobre as contas em aberto deste mês", `Faltam ${brl(f.pendente - f.saldo - f.aReceber)}, contando o que há para receber.`, "finance");
  const semPasso = D.objetivos.filter(o => (o.status || "Em andamento") === "Em andamento" && !D.tarefas.some(t => t.objetivo_id === o.id) && !D.marcos.some(m => m.objetivo_id === o.id)); if (semPasso.length) add(`Dê um primeiro passo para "${semPasso[0].nome}"`, "O objetivo ainda não tem tarefa nem marco ligado a ele.", "goals");
  const sem = D.documentos.filter(d => !d.validade && ["CNH", "Passaporte", "Seguro"].includes(d.categoria)); if (sem.length) add(`Informe a validade de "${sem[0].nome}"`, "Sem a data, a PLENA não consegue avisar antes do vencimento.", "vault");
  return { out, atencao: a };
}
/* ---------- comandos por texto, sem IA externa ---------- */
const semAcento = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const DIAS = ["domingo", "segunda", "terca", "quarta", "quinta", "sexta", "sabado"];
export function achaData(txt, hoje) {
  const s = semAcento(txt); let m;
  if (/\bdepois de amanha\b/.test(s)) return soma(hoje, 2); if (/\bamanha\b/.test(s)) return soma(hoje, 1); if (/\bontem\b/.test(s)) return soma(hoje, -1); if (/\bhoje\b/.test(s)) return hoje;
  if (m = s.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/)) { const y = m[3] ? (m[3].length === 2 ? "20" + m[3] : m[3]) : hoje.slice(0, 4), d = `${y}-${pad(m[2])}-${pad(m[1])}`; if (isNaN(Date.parse(d)) || new Date(d).toISOString().slice(0, 10) !== d) return null; return !m[3] && d < soma(hoje, -60) ? somaMes(d, 12) : d; }
  if (m = s.match(/\bdia (\d{1,2})\b/)) { if (+m[1] < 1 || +m[1] > 31) return null; let d = hoje.slice(0, 8) + pad(m[1]); if (+m[1] < +hoje.slice(8)) d = somaMes(hoje.slice(0, 8) + "01", 1).slice(0, 8) + pad(m[1]); return isNaN(Date.parse(d)) || new Date(d).toISOString().slice(0, 10) !== d ? null : d; }
  const i = DIAS.findIndex(d => new RegExp(`\\b${d}\\b`).test(s)); if (i >= 0) { const w = new Date(hoje + "T12:00Z").getUTCDay(); return soma(hoje, (i - w + 7) % 7 || 7); }
  return null;
}
const PAL = { "Alimentação": /mercado|almoco|jantar|lanche|ifood|padaria|restaurante|comida|cafe|feira/, Transporte: /uber|99|gasolina|onibus|metro|estacionamento|combustivel|taxi/, "Saúde": /farmacia|remedio|medic|consulta|dentista|exame/, Moradia: /aluguel|condominio|\bluz\b|energia|\bagua\b|internet|iptu|gas\b/, Pets: /racao|veterinari|pet|banho e tosa/, Lazer: /cinema|show|bar\b|streaming|teatro/, "Educação": /curso|livro|faculdade|escola/, Compras: /roupa|sapato|shopping|presente/ };
export const achaCategoria = s => Object.keys(PAL).find(k => PAL[k].test(semAcento(s)));
const limpa = s => { s = s.replace(/(?<![\p{L}\d])(depois de amanhã|amanhã|hoje|ontem|(?:n[ao]\s+)?(?:próxim[ao]\s+)?(?:segunda|terça|quarta|quinta|sexta)(?:-feira)?|(?:no\s+)?(?:sábado|domingo)|(?:(?:no|até o|até)\s+)?dia \d{1,2}(?:\/\d{1,2}(?:\/\d{2,4})?)?|\d{1,2}\/\d{1,2}(?:\/\d{2,4})?|[àa]s \d{1,2}(?:[:h]\d{0,2})?)(?![\p{L}\d])/giu, " ").replace(/\s+/g, " ").replace(/^[\s,.:-]+|[\s,.:-]+$/g, "").replace(/(\s+(em|no|na|para|até|de|reais))+$/i, ""); return s[0] ? s[0].toUpperCase() + s.slice(1) : s; };
export const valorBR = v => { let s = String(v).replace(/[^\d,.]/g, ""); s = s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : /^\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, "") : s; const n = parseFloat(s); return isFinite(n) ? Math.round(n * 100) / 100 : null; };
/** Devolve {texto, itens?, propostas?, ir?} ou null quando não entende */
export function comando(txt, D, hoje) {
  const s = semAcento(txt), mes = hoje.slice(0, 7), f = financas(D, mes, hoje), dt = achaData(txt, hoje), h = txt.match(/(?:às|as)\s+(\d{1,2})(?:[:h](\d{2})?)?/i), hora = h && +h[1] < 24 ? `${pad(h[1])}:${h[2] || "00"}` : null;
  const q = /\?|^(quanto|qual|quais|onde|como|o que|quando)\b/.test(s), dinheiro = txt.match(/(?:r\$\s*)?(\d[\d.]*(?:,\d{1,2})?)\s*(?:reais|conto)?/i);
  if (!q && /^(gastei|paguei|comprei|recebi|ganhei)\b/.test(s)) {
    const vm = txt.match(/^\S+\s+(?:R\$\s*)?(\d[\d.,]*)(?:\s*reais)?\s*/i) || txt.match(/(?:R\$\s*)(\d[\d.,]*)|(\d[\d.,]*)\s*reais/i); const v = vm && valorBR(vm[1] || vm[2]);
    if (v > 0) { const rec = /^(recebi|ganhei)/.test(s), d = limpa(txt.replace(/^\S+\s*/, "").replace(vm[1] || vm[2], "").replace(/R\$|reais/gi, "").trim().replace(/^(com|em|no|na|de|do|da|pelo|pela)\s+/i, "")); return { texto: "Confira antes de salvar:", propostas: [{ t: "lancamentos", v: { tipo: rec ? "Receita" : "Despesa", descricao: d || (rec ? "Receita" : "Despesa"), valor: v, data: dt ? (dt > hoje ? somaMes(dt, -1) : dt) : hoje, categoria: rec ? (/salario/.test(s) ? "Salário" : "Renda extra") : achaCategoria(s) || "Outros", situacao: "Realizado" } }] }; }
  }
  if (!q && /^(anot\w*|guard\w*|ideia|memoria|lembr\w* que decidi)\b/.test(s)) { const c = txt.replace(/^\S+\s*(que|a ideia|:)?\s*/i, "").trim(); if (c) return { texto: "Posso guardar assim:", propostas: [{ t: "memorias", v: { titulo: c.slice(0, 60), conteudo: c, tipo: /ideia/.test(s) ? "Ideia" : /decidi/.test(s) ? "Decisão" : "Informação", data: hoje } }] }; }
  if (!q && /\b(conta|boleto|fatura)\b/.test(s) && dt && dinheiro) { const vm = txt.match(/R\$\s*([\d.,]+)|([\d.,]+)\s*reais|\bde\s+(\d[\d.,]*)/i), v = vm && valorBR(vm[1] || vm[2] || vm[3]); if (v) return { texto: "Confira a conta antes de salvar:", propostas: [{ t: "contas_pagar", v: { descricao: limpa(txt.replace(vm[0], "").replace(/^(cadastr\w*|adicion\w*|pagar)\s+(a\s+|uma\s+)?/i, "").replace(/\b(vence|vencendo|com vencimento)\b/gi, "")), tipo: "Pagar", valor: v, vencimento: dt, status: "Pendente", categoria: achaCategoria(s) || "Outros" } }] }; }
  if (!q && /^(marc\w*|agend\w*|compromisso|reuniao|consulta)\b/.test(s) && dt) return { texto: "Confira o compromisso antes de salvar:", propostas: [{ t: "eventos", v: { titulo: limpa(txt.replace(/^(marcar?|marque|agendar?|agende|compromisso)\s+/i, "")), data: dt, hora } }] };
  if (!q && /^(cri\w* (uma )?tarefa|tarefa|lembr\w*|preciso|tenho que|fazer|me lembr\w*|pagar|enviar|ligar|entregar|comprar|resolver)\b/.test(s)) return { texto: "Confira a tarefa antes de salvar:", propostas: [{ t: "tarefas", v: { titulo: limpa(txt.replace(/^(cri\w*\s+(uma\s+)?tarefa|tarefa|me\s+lembr\w*|lembr\w*(-me)?|preciso|tenho que)\s*(de|para|:)?\s*/i, "")), vencimento: dt, hora, status: "Não iniciada", prioridade: /urgente/.test(s) ? "Urgente" : "Média" } }] };
  const at = atencao(D, hoje), lista = l => l.slice(0, 8);
  if (/resolver|prioridade|atencao|importante hoje|organize meu dia|fazer hoje/.test(s)) return at.length ? { texto: `${pl(at.length, "item pede", "itens pedem")} atenção. Por ordem de urgência:`, itens: lista(at) } : { texto: "Nada pede atenção agora. Não há prazos vencidos nem próximos do fim." };
  if (/organize minha semana|minha semana|semana/.test(s) && !/gast/.test(s)) { const l = [0, 1, 2, 3, 4, 5, 6].flatMap(i => noDia(D, soma(hoje, i)).filter(x => !x.fim).map(x => ({ t: x.t, id: x.r.id, titulo: x.titulo, texto: (i ? soma(hoje, i).slice(8) + "/" + soma(hoje, i).slice(5, 7) : "Hoje") + (x.hora ? ", " + x.hora.slice(0, 5) : "") }))); return { texto: l.length ? `${pl(l.length, "item marcado", "itens marcados")} nos próximos sete dias:` : "Sua semana está livre.", itens: l.slice(0, 14), ir: "agenda" }; }
  if (/atrasad/.test(s)) { const l = at.filter(x => x.nivel === "critico"); return { texto: l.length ? `${pl(l.length, "item passou", "itens passaram")} do prazo:` : "Nada atrasado.", itens: lista(l) }; }
  if (/documento/.test(s)) { const l = at.filter(x => x.t === "documentos"); return { texto: l.length ? "Documentos vencidos ou que vencem nos próximos 60 dias:" : "Nenhum documento vence nos próximos 60 dias, entre os que têm validade informada.", itens: l }; }
  if (/meta|objetivo/.test(s)) { const l = D.objetivos.filter(o => (o.status || "Em andamento") === "Em andamento").map(o => ({ t: "objetivos", id: o.id, titulo: o.nome, texto: `${+o.progresso || 0}%` + (dia(hoje) - dia((o.atualizado_em || hoje).slice(0, 10)) > 30 ? ", sem evolução há mais de 30 dias" : "") })); return { texto: l.length ? "Seus objetivos em andamento:" : "Você ainda não tem objetivos em andamento.", itens: l }; }
  if (/assinatura/.test(s)) { const l = D.assinaturas.filter(a => !a.status || a.status === "Ativa"); return { texto: l.length ? `${pl(l.length, "assinatura ativa", "assinaturas ativas")}, ${brl(custoAssinaturas(D))} por mês:` : "Nenhuma assinatura ativa cadastrada.", itens: l.map(a => ({ t: "assinaturas", id: a.id, titulo: a.nome, texto: brl(a.valor) })) }; }
  if (/quanto (eu )?gastei|gastando mais|meus gastos|para onde foi/.test(s)) { const c = f.cat.find(([n]) => s.includes(semAcento(n))) || (/\b(com|em)\b/.test(s) && achaCategoria(s) && [achaCategoria(s), f.cat.find(x => x[0] === achaCategoria(s))?.[1] || 0]); return c ? { texto: `Neste mês, ${brl(c[1])} em ${c[0]}, contando só o que está como realizado.` } : { texto: f.despesas ? `Neste mês saíram ${brl(f.despesas)}. As maiores categorias: ${f.cat.slice(0, 3).map(([n, v]) => `${n} (${brl(v)})`).join(", ")}.` : "Não há despesas realizadas neste mês.", ir: "finance" }; }
  if (/posso gastar|disponivel|sobra/.test(s)) { if (!f.temSaldo) return { texto: "Para responder, preciso do saldo de pelo menos uma conta. Cadastre em Finanças, na aba Contas e carteiras.", ir: "finance" }; const livre = f.saldo - f.pendente - f.previstoD, rest = new Date(Date.UTC(+mes.slice(0, 4), +mes.slice(5), 0)).getUTCDate() - +hoje.slice(8) + 1; return { texto: livre > 0 ? `Até o fim do mês restam ${brl(livre)}: saldo de ${brl(f.saldo)} menos ${brl(f.pendente + f.previstoD)} em contas abertas e previstas. Isso dá cerca de ${brl(livre / rest * Math.min(7, rest))} para os próximos ${pl(Math.min(7, rest), "dia", "dias")}. O que ainda vai entrar não está na conta.` : `Não há folga: as contas abertas e previstas passam do saldo em ${brl(-livre)}.` }; }
  if (/divida|quitar/.test(s)) { const r = quitar(D.dividas, 0, "avalanche"); return r ? { texto: r.meses ? `Pagando as parcelas atuais (${brl(r.total)} por mês), a quitação leva cerca de ${pl(r.meses, "mês", "meses")}. É uma estimativa com os juros informados.` : "Com as parcelas atuais, o saldo não chega a zero. Confira os juros e as parcelas cadastradas ou simule um valor extra.", ir: "forecast" } : { texto: "Não há dívidas cadastradas.", ir: "finance" }; }
  if (/saldo/.test(s)) return { texto: f.temSaldo ? `Saldo de ${brl(f.saldo)}, a partir do que você informou e dos lançamentos ligados às contas.` : "Nenhuma conta cadastrada ainda.", ir: "forecast" };
  if (/cozinhar|receita|preparar/.test(s)) { const tem = D.despensa.filter(p => p.quantidade !== 0).map(p => semAcento(p.produto)); const l = D.receitas.map(r => { const ing = (r.ingredientes || "").split("\n").filter(Boolean), ok = ing.filter(i => tem.some(p => semAcento(i).includes(p))).length; return { r, ok, n: ing.length }; }).filter(x => x.ok).sort((a, b) => b.ok / b.n - a.ok / a.n); return { texto: l.length ? "Receitas suas que combinam com a despensa:" : "Não encontrei combinação entre suas receitas e a despensa. Cadastre os dois para eu cruzar.", itens: l.slice(0, 5).map(x => ({ t: "receitas", id: x.r.id, titulo: x.r.nome, texto: `${x.ok} de ${x.n} ingredientes em casa` })) }; }
  return null;
}
/** Reúne os resultados da Open Library por autoria, só de títulos iguais, com os mais editados primeiro */
const tit = s => semAcento(s).replace(/\s*[:(\[].*$/, "").replace(/[^a-z0-9]+/g, " ").trim(), pes = s => semAcento(s).replace(/[^a-z ]/g, "").split(" ").filter(x => x.length > 2);
export function autorias(titulo, docs) {
  const alvo = tit(titulo), g = []; if (!alvo) return [];
  for (const d of docs || []) {
    if (tit(d.title || "") !== alvo || !d.author_name?.length) continue;
    const nomes = d.author_name.map(n => /^(various|various authors|v[aá]rios|varios autores|anthology)$/i.test(n.trim()) ? "Vários autores" : n).filter((n, i, l) => l.findIndex(x => pes(x).join() === pes(n).join()) === i).slice(0, 3), k = pes(nomes[0]), ed = +d.edition_count || 1;
    const j = g.find(x => { const c = pes(x.nomes[0]), [a, b] = c.length < k.length ? [c, k] : [k, c]; return a[0] === b[0] && a.every(p => b.includes(p)); });
    if (j) { j.ed += ed; if (d.first_publish_year) j.ano = Math.min(j.ano || 9999, d.first_publish_year); j.v.push([nomes, ed]); } else g.push({ nomes, v: [[nomes, ed]], ed, ano: d.first_publish_year || null });
  }
  // entre as grafias da mesma pessoa, fica a mais curta das que são realmente usadas
  for (const x of g) { const q = {}; for (const [n, e] of x.v) (q[n[0]] ??= [n, 0])[1] += e; const l = Object.values(q), mx = Math.max(...l.map(y => y[1])); x.nomes = l.filter(y => y[1] >= mx * .2).sort((a, b) => a[0][0].length - b[0][0].length)[0][0]; }
  g.sort((a, b) => b.ed - a.ed); return g.slice(0, 5).map((x, i) => ({ autor: x.nomes.join(", "), ano: x.ano, certo: i === 0 && (g.length === 1 || x.ed >= 3 * g[1].ed) }));
}
export function buscar(D, termo) {
  const p = semAcento(termo).split(/\s+/).filter(x => x.length > 2 && !/^(encontre|procure|onde|qual|quais|quero|aquela|aquele|daquela|daquele|sobre|para|com|que|dos|das|meu|minha)$/.test(x)); if (!p.length) return [];
  const out = []; for (const t in ENT) for (const r of D[t]) { const a = semAcento(titulo(D, t, r)), b = semAcento(ENT[t].f.map(f => f.t === "ref" ? "" : f.t === "file" ? (r[f.k] || "").split("/").pop() : r[f.k] ?? "").join(" ") + " " + ENT[t].s); const pts = p.reduce((s, w) => s + (a.includes(w) ? 3 : b.includes(w) ? 1 : 0), 0), hit = p.filter(w => a.includes(w) || b.includes(w)).length; if (hit >= Math.ceil(p.length / 2)) out.push({ t, id: r.id, titulo: titulo(D, t, r), pts: pts + hit }); }
  return out.sort((a, b) => b.pts - a.pts).slice(0, 40);
}
