// Encaixa o que veio do banco nos registros da pessoa, sem repetir o que já existe. Não grava: devolve o que fazer.
import { dia, achaCategoria } from "./logic.js";
const perto = (a, b, n) => Math.abs(dia(a) - dia(b)) <= n, igual = (a, b) => Math.abs(+a - +b) < .005;
/** mapa: conta do banco → id do cadastro já existente. fora: contas que a pessoa não quer trazer */
export function encaixa(D, r, mapa = {}, fora = []) {
  const contas = [], novas = [], onde = {};
  for (const c of r.contas) {
    if (fora.includes(c.id)) continue; const t = c.cartao ? "cartoes" : "contas", ja = D[t].find(x => x.externo === c.id) || (mapa[c.id] && mapa[c.id] !== "novo" && D[t].find(x => x.id === mapa[c.id]));
    const v = c.cartao ? { fatura_atual: c.saldo, ...(c.limite != null ? { limite: c.limite } : {}), ...(c.vencimento ? { vencimento: c.vencimento } : {}), ...(c.fechamento ? { fechamento: c.fechamento } : {}) } : { saldo: c.saldo, saldo_em: r.hoje };
    if (ja) { contas.push({ t, id: ja.id, ext: c.id, v: { ...v, externo: c.id } }); onde[c.id] = 1; }
    else if (mapa[c.id] === "novo") { contas.push({ t, id: null, ext: c.id, v: { ...v, externo: c.id, nome: c.nome === c.banco ? c.nome : `${c.banco} ${c.nome}`.slice(0, 80), ...(c.cartao ? {} : { tipo: "Conta bancária", instituicao: c.banco }) } }); onde[c.id] = 1; }
    else novas.push(c);
  }
  const tem = new Set(D.lancamentos.map(l => l.externo).filter(Boolean)), veio = new Set(r.lancamentos.map(l => l.id)), usado = new Set(), inserir = [], ligar = []; let repetidos = 0;
  for (const l of r.lancamentos) {
    if (!onde[l.conta]) continue; if (tem.has(l.id)) { repetidos++; continue; }
    const livre = D.lancamentos.filter(x => !usado.has(x.id) && x.tipo === l.tipo && igual(x.valor, l.valor)), m = livre.filter(x => !x.externo && (x.situacao || "Realizado") === "Realizado" && !String(x.observacoes || "").startsWith("Extrato ") && perto(x.data, l.data, 3)).sort((a, b) => Math.abs(dia(a.data) - dia(l.data)) - Math.abs(dia(b.data) - dia(l.data)))[0]
      || livre.find(x => !x.externo && String(x.observacoes || "").startsWith("Extrato ") && x.data === l.data) || livre.find(x => x.externo && !veio.has(x.externo) && x.data === l.data && x.descricao === l.descricao);
    if (m) { usado.add(m.id); ligar.push({ id: m.id, ext: l.id, conta: l.conta }); } else inserir.push({ l, v: { tipo: l.tipo, descricao: l.descricao, valor: l.valor, data: l.data, categoria: l.categoria || achaCategoria(l.descricao) || (l.tipo === "Receita" ? "Renda extra" : "Outros"), situacao: "Realizado", externo: l.id } });
  }
  const dividas = r.emprestimos.filter(e => e.saldo != null).map(e => ({ e, d: D.dividas.find(d => d.externo === e.id) }));
  return { contas, novas, inserir, ligar, repetidos, dividas };
}
export const daDivida = e => ({ saldo: e.saldo, externo: e.id, ...(e.restantes != null ? { parcelas_restantes: e.restantes } : {}), ...(e.juros != null ? { juros_mes: e.juros } : {}), ...(e.atrasadas ? { situacao: "Em atraso" } : {}) });
/** lançamento do banco que parece ser o pagamento desta conta */
export const pagamento = (D, c) => D.lancamentos.find(l => l.externo && l.tipo === (c.tipo === "Receber" ? "Receita" : "Despesa") && igual(l.valor, c.valor) && perto(l.data, c.vencimento, 10));
const BANCOS = [[/^nu (pagamentos|financeira|invest)|nubank/i, "Nubank"], [/sicoob|bancoob/i, "Sicoob"], [/banco inter\b|^inter\b/i, "Banco Inter"], [/bradesco/i, "Bradesco"], [/digio/i, "Banco Digio"], [/mercado ?pago/i, "Mercado Pago"], [/picpay/i, "PicPay"], [/ita[uú]/i, "Itaú"], [/santander/i, "Santander"], [/caixa econ/i, "Caixa"], [/banco do brasil/i, "Banco do Brasil"], [/\bc6\b/i, "C6 Bank"]];
/** "Nu Pagamentos S.A. - Instituição de Pagamento (Conta Pré-pag" → "Nubank" */
export const nomeBanco = s => { const t = String(s || "").trim(); return BANCOS.find(([r]) => r.test(t))?.[1] || t.replace(/\s*[(].*$/, "").replace(/\s+S[./]?A\.?(\s.*)?$/i, "").replace(/\s+-\s+.*$/, "").trim() || t; };
/** nomes curtos e sem os empréstimos já quitados */
export const arruma = r => ({ ...r, ...semAcertos(r), bancos: r.bancos.map(b => ({ ...b, banco: nomeBanco(b.banco) })), emprestimos: r.emprestimos.filter(e => e.saldo > 0).map(e => ({ ...e, banco: nomeBanco(e.banco) })),
  contas: r.contas.map(c => { const banco = nomeBanco(c.banco), fim = c.nome.match(/ final \d+$/)?.[0] || "", b = c.nome.slice(0, c.nome.length - fim.length), n = b === c.banco || nomeBanco(b) === banco ? (c.cartao ? "Cartão" : c.poupanca ? "Poupança" : "Conta") : b.replace(/^./, x => x.toUpperCase()); return { ...c, banco, nome: (c.cartao && !/cart[aã]o/i.test(n) ? "Cartão " : "") + n + fim }; }) });
/** Acertos internos do cartão (atraso, parcelamento, renegociação) não são renda nem gasto novo: no dia da renegociação fica só a parcela nova */
export function semAcertos(r) {
  const L = r.lancamentos || [], cart = new Set(r.contas.filter(c => c.cartao).map(c => c.id)), reneg = new Set(L.filter(l => cart.has(l.conta) && /^cr[eé]dito de parcelamento/i.test(l.descricao)).map(l => l.conta + l.data)), dias = new Set([...reneg].map(x => x.slice(-10))); let acertos = 0, fatura = r.pulados?.fatura || 0;
  const lancamentos = L.filter(l => {
    if (!cart.has(l.conta)) { if (cart.size && l.tipo === "Despesa" && /^pagamento de fatura/i.test(l.descricao) && !dias.has(l.data)) { fatura++; return false; } return true; }
    if (/^renegocia[cç][aã]o de pend/i.test(l.descricao)) return true;
    if (reneg.has(l.conta + l.data) || /^(saldo em atraso|cr[eé]dito de (atraso|parcelamento)|encerramento de d[ií]vida)/i.test(l.descricao)) { acertos++; return false; } return true;
  }).map(l => l.tipo === "Despesa" && /^(juros|multa)\b/i.test(l.descricao) ? { ...l, categoria: "Serviços" } : l);
  return { lancamentos, pulados: { ...r.pulados, fatura, acertos } };
}
