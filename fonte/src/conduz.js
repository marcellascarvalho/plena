// Condução: escolhe um próximo passo por vez, sempre com o motivo. Só sugere; quem decide é a pessoa.
import { pagamento } from "./banco.js";
import { atencao, dia, soma, encerrado, noDia } from "./logic.js";
const pl = (n, a, b) => `${n} ${n === 1 ? a : b}`, PRI = { Urgente: 0, Alta: 1, "Média": 2, Baixa: 3 };
const dataFala = d => ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"][new Date(d + "T12:00Z").getUTCDay()] + `, ${d.slice(8)}/${d.slice(5, 7)}`;
const em = n => n === 0 ? "hoje" : n === 1 ? "amanhã" : `em ${n} dias`;
/** dia útil mais livre dos próximos dias, para propor uma data */
export function livre(D, hoje, max = 7) {
  let m = null; for (let i = 1; i <= max; i++) { const d = soma(hoje, i), w = new Date(d + "T12:00Z").getUTCDay(); if (w === 0 || w === 6) continue; const n = D.tarefas.filter(t => t.vencimento === d && !encerrado("tarefas", t)).length; if (!m || n < m.n) m = { d, n }; }
  return m ? m.d : soma(hoje, 3);
}
const TRILHA = {
  Renda: ["Definir para quem é e que problema resolve", "Montar a oferta: o que a pessoa recebe e por quanto", "Mostrar a oferta a 5 pessoas e anotar as respostas", "Publicar com link de pagamento", "Divulgar 3 vezes em uma semana", "Registrar quanto rendeu e escolher um ajuste"],
  "Dívidas": ["Conferir o saldo atual de cada dívida", "Escolher a dívida mais cara para tratar primeiro", "Pedir a proposta por escrito, com o valor total", "Revisar o plano do mês"]
};
/** próxima etapa sugerida: a primeira da trilha que o projeto ainda não teve */
export const etapa = (D, p) => (TRILHA[p.tipo] || ["Escolher a próxima ação e reservar 30 minutos"]).find(x => !D.tarefas.some(t => t.projeto_id === p.id && t.titulo === x)) || "";
export function planos(D, hoje) {
  return D.projetos.filter(p => !p.status || p.status === "Ativo").map(p => {
    const T = D.tarefas.filter(t => t.projeto_id === p.id && t.status !== "Cancelada"), ab = T.filter(t => !encerrado("tarefas", t)).sort((a, b) => (a.vencimento || "9").localeCompare(b.vencimento || "9")), R = D.lancamentos.filter(l => l.projeto_id === p.id && l.tipo === "Receita" && (l.situacao || "Realizado") === "Realizado");
    return { p, total: T.length, feitas: T.length - ab.length, prox: ab[0], mes: R.filter(l => l.data.startsWith(hoje.slice(0, 7))).reduce((s, l) => s + +l.valor, 0), renda: R.reduce((s, l) => s + +l.valor, 0), ultima: R.map(l => l.data).sort().pop() || "" };
  }).sort((a, b) => (a.prox?.vencimento || "9").localeCompare(b.prox?.vencimento || "9"));
}
/** adia = { id: data em que volta a aparecer } */
export function conducao(D, hoje, adia = {}, mudo = []) {
  const out = [], n = d => dia(d) - dia(hoje), parado = r => dia(hoje) - dia((r.atualizado_em || hoje).slice(0, 10));
  const add = (k, id, peso, tit, porque, acoes, x = {}) => out.push({ k, id, peso, titulo: tit, porque, acoes, ...x });
  for (const c of D.contas_pagar) {
    if (c.status === "Paga") continue; const d = n(c.vencimento), rec = c.tipo === "Receber", x = { t: "contas_pagar", r: c, m: "finance" };
    const pg = pagamento(D, c); if (pg) { add(rec ? "receber" : "conta", "c" + c.id, 1.5, rec ? `"${c.descricao}" já caiu?` : `${c.descricao} já foi paga?`, `No banco, ${rec ? "entrou" : "saiu"} o mesmo valor em ${pg.data.slice(8)}/${pg.data.slice(5, 7)}.`, [rec ? "recebi" : "paguei", "amanha"], x); continue; }
    if (rec ? d <= 0 : d <= 3) add(rec ? "receber" : "conta", "c" + c.id, d < 0 ? (rec ? 3 : 0) : d === 0 ? 1 : 4 + d / 10, rec ? `Já recebeu "${c.descricao}"?` : `Pagar ${c.descricao}`, rec ? (d < 0 ? `Estava previsto para ${pl(-d, "dia", "dias")} atrás.` : "Previsto para hoje.") : d < 0 ? `Venceu há ${pl(-d, "dia", "dias")}. Quanto antes, menor a multa.` : `Vence ${em(d)}.`, rec ? ["recebi", "amanha"] : ["paguei", "amanha"], x);
  }
  for (const t of D.tarefas) {
    if (encerrado("tarefas", t)) continue; const x = { t: "tarefas", r: t, m: "tasks" }, d = t.vencimento ? n(t.vencimento) : null, p = (PRI[t.prioridade] ?? 2) / 10, subs = D.subtarefas.filter(s => s.tarefa_id === t.id), ab = subs.filter(s => !s.feita), id = "t" + t.id;
    if (t.status === "Aguardando") { if (parado(t) >= 3 || (d != null && d <= 1)) add("retorno", id, 5 + p, `Cobrar retorno: ${t.titulo}`, d != null && d < 0 ? `Você espera alguém e o prazo passou há ${pl(-d, "dia", "dias")}.` : d != null && d <= 1 ? `Você espera alguém e o prazo é ${em(d)}.` : `Sem novidade há ${pl(parado(t), "dia", "dias")}.`, ["cobrar", "chegou", "tres"], x); continue; }
    const venc = d == null ? "" : d < 0 ? `O prazo passou há ${pl(-d, "dia", "dias")}.` : `O prazo é ${em(d)}.`;
    const peso = d == null ? (t.status === "Em andamento" ? (parado(t) >= 3 ? 6 : 7) : null) : d < 0 ? 2 : d === 0 ? 2.5 : d <= 3 ? 4.5 : t.status === "Em andamento" ? 6 : d <= 7 ? 8 : null;
    if (peso == null) { if (d == null) { const s = livre(D, hoje, p < .2 ? 3 : 7); add("prazo", "p" + t.id, 10 + p, `"${t.titulo}" pode ficar para ${dataFala(s)}?`, "Sem data, ela não entra nos avisos. Escolhi o dia útil mais livre.", ["aceita", "data", "cancela"], { ...x, prop: s }); } continue; }
    if (subs.length && ab.length) add("subtarefa", id, peso + p, ab[0].titulo, `Passo ${subs.length - ab.length + 1} de ${subs.length} de "${t.titulo}". ${venc}`.trim(), ["passo", "travou", "amanha"], { ...x, s: ab[0] });
    else if (subs.length) add("fechar", id, peso + p, `Concluir: ${t.titulo}`, "Todos os passos estão feitos.", ["concluir", "travou"], x);
    else if (d != null && d < 0) add("atrasada", id, peso + p, t.titulo, venc + " Dá para resolver agora ou algo travou?", ["concluir", "dividir", "travou"], x);
    else if (t.status === "Em andamento") add("andamento", id, peso + p, t.titulo, `Você já começou. ${venc}`.trim(), ["concluir", "dividir", "travou"], x);
    else add("tarefa", id, peso + p, t.titulo, venc + (t.primeiro_passo ? ` Comece por: ${t.primeiro_passo}.` : d > 3 ? " Adiantar um pouco hoje evita aperto." : ""), ["comecar", "dividir", "concluir", "amanha"], x);
  }
  for (const i of [0, 1, 2]) for (const x of noDia(D, soma(hoje, i))) if (x.t === "eventos" && x.r.participantes && !x.r.confirmado) add("confirmar", "e" + x.r.id + soma(hoje, i), 4 + i / 10, `Confirmar: ${x.titulo}`, `É ${em(i)}, com ${x.r.participantes}, e ainda está sem confirmação.`, ["confirmado", "pedir", "amanha"], { t: "eventos", r: x.r, m: "agenda" });
  for (const a of atencao(D, hoje)) if (!["tarefas", "contas_pagar", "eventos", "objetivos", "dividas", "assinaturas"].includes(a.t) && a.nivel !== "aviso") add("alerta", "a" + a.t + a.id, a.nivel === "critico" ? 3 : 4.8, a.titulo, a.texto + ".", ["abrir", "amanha"], { t: a.t, r: { id: a.id }, m: a.m });
  for (const o of D.objetivos) if ((o.status || "Em andamento") === "Em andamento" && !D.tarefas.some(t => t.objetivo_id === o.id && !encerrado("tarefas", t))) add("objetivo", "o" + o.id, 9, `Qual é o próximo passo de "${o.nome}"?`, "O objetivo está sem nenhuma tarefa aberta.", ["escreve", "semana"], { t: "objetivos", r: o, m: "goals" });
  const PL = planos(D, hoje); for (const { p, prox } of PL) if (!prox) { const s = etapa(D, p), x = { t: "projetos", r: p, m: "tasks", prop: s }; add("projeto", "j" + p.id, p.tipo === "Renda" || p.tipo === "Dívidas" ? 5.5 : 9, s ? `${p.nome}: ${s}` : `Qual é a próxima etapa de "${p.nome}"?`, "O plano está sem próxima etapa." + (s ? " Esta é a minha sugestão." : ""), [...(s ? ["aceita"] : []), "escreve", "semana"], x); }
  const novo = (p, n) => dia(hoje) - dia((p.criado_em || hoje).slice(0, 10)) >= n, rd = PL.filter(y => y.p.tipo === "Renda");
  const rq = rd.find(y => novo(y.p, 30) && !(y.ultima && dia(hoje) - dia(y.ultima) < 30) && !(adia["r" + y.p.id] > hoje)); if (rq) add("rendeu", "r" + rq.p.id, 8.5, `Quanto ${rq.p.nome} rendeu nos últimos 30 dias?`, "Com o valor, dá para ver qual projeto merece seu tempo.", ["escreve", "nada"], { t: "projetos", r: rq.p, m: "finance", q: 1 });
  const mt = rd.find(y => y.p.meta_mes == null && !(adia["m" + y.p.id] > hoje)); if (mt) add("meta", "m" + mt.p.id, 10.5, `Quanto você quer ganhar por mês com ${mt.p.nome}?`, "A meta ajuda a decidir preço e quantidade de vendas.", ["escreve", "semana"], { t: "projetos", r: mt.p, m: "finance", q: 1 });
  // perguntas: uma de cada tipo, para não virar formulário
  if (!D.contas.length && (D.contas_pagar.length || D.lancamentos.length || D.dividas.length)) add("saldo", "qsaldo", 7.5, "Quanto você tem hoje na conta que mais usa?", "Com o saldo, a PLENA avisa antes de faltar para as contas.", ["escreve", "semana"], { m: "finance", q: 1 });
  const dv = D.dividas.filter(d => d.situacao !== "Quitada" && +d.saldo > 0 && d.parcela == null).sort((a, b) => b.saldo - a.saldo).find(d => !(adia["d" + d.id] > hoje)); if (dv) add("parcela", "d" + dv.id, 11, `Qual é a parcela mensal de ${dv.credor}?`, "Sem ela, a projeção mostra sobra que não existe.", ["escreve", "semana"], { t: "dividas", r: dv, m: "finance", q: 1 });
  let prazo = 0; return out.filter(x => !(adia[x.id] > hoje) && !mudo.includes(x.m)).sort((a, b) => a.peso - b.peso).filter(x => x.k !== "prazo" || !prazo++);
}
export const ROT = { aceita: "Pode ser", nada: "Ainda nada", paguei: "Já paguei", recebi: "Recebi", comecar: "Começar agora", concluir: "Concluí", dividir: "Dividir em passos", passo: "Feito, próximo", travou: "Travou", cobrar: "Cobrar no WhatsApp", chegou: "Já responderam", confirmado: "Está confirmado", pedir: "Pedir confirmação", abrir: "Resolver", cancela: "Não vou fazer", amanha: "Amanhã", tres: "Esperar 3 dias", semana: "Perguntar depois" };
