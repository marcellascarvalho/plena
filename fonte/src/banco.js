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
