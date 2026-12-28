// Traduz as respostas da Pluggy (Open Finance) para os cadastros da PLENA. Sem rede, para poder testar.
const REG = [[/salary|payroll|wage/, "Salário"], [/rent\b|housing|houseware|urban land|electric|water|\bgas\b|utilit|condomin/, "Moradia"], [/grocer|food|restaurant|delivery|eating/, "Alimentação"], [/transport|taxi|ride|parking|toll|fuel|gas station|automotive|bicycle|public/, "Transporte"], [/health|pharmac|dentist|hospital|clinic|optom|wellness|gym/, "Saúde"], [/education|school|university|course|kindergarten/, "Educação"], [/streaming|digital|gaming|subscription/, "Assinaturas"], [/leisure|entertain|cinema|theater|ticket|lotter|gambl|sport/, "Lazer"], [/\bpet/, "Pets"], [/travel|airport|accomodation|accommodation|mileage|bus ticket/, "Viagens"], [/tax/, "Impostos"], [/interest|dividend|proceeds/, "Rendimentos"], [/shopping|clothing|electronics|bookstore|kids|office/, "Compras"], [/service|telecom|internet|mobile|bank fee|account fee|fees|insurance/, "Serviços"]];
export const categoria = n => { const s = String(n || "").toLowerCase(); return REG.find(([r]) => r.test(s))?.[1] || ""; };
const num = x => x == null || !isFinite(+x) ? null : Math.round(+x * 100) / 100, txt = (x, n) => String(x ?? "").replace(/\s+/g, " ").trim().slice(0, n);
/** data no fuso de São Paulo; meia-noite UTC é só data e não muda de dia */
export const dataBR = s => { if (!s) return ""; const t = String(s); if (/^\d{4}-\d\d-\d\d(T00:00:00(\.000)?Z?)?$/.test(t)) return t.slice(0, 10); const d = new Date(t); return isNaN(d) ? "" : new Date(d - 3 * 36e5).toISOString().slice(0, 10); };
export function conta(a, banco) {
  const c = a.type === "CREDIT", k = a.creditData || {}, dd = s => { const d = dataBR(s); return d ? +d.slice(8) : null; };
  return { id: a.id, cartao: c, banco, nome: txt(a.marketingName || a.name || banco, 60) + (a.number && c ? ` final ${String(a.number).slice(-4)}` : ""), saldo: num(a.balance) ?? 0, ...(c ? { limite: num(k.creditLimit), vencimento: dd(k.balanceDueDate), fechamento: dd(k.balanceCloseDate) } : { poupanca: a.subtype === "SAVINGS_ACCOUNT" }) };
}
/** cats: id da categoria → nome. temCartao: há cartão conectado, então a fatura paga pela conta não vira despesa de novo */
export function lancamento(t, c, hoje, cats = {}, temCartao = false) {
  const data = dataBR(t.date), v = num(t.amount); if (!t.id || !data || !v || data > hoje) return null;
  if (!c.cartao && t.status === "PENDING") return null; // agendado ou bloqueado na conta
  const cat = t.category || cats[t.categoryId] || "", s = (cat + " " + (t.operationType || "")).toLowerCase(), d = txt(t.description || t.descriptionRaw, 200) || "Sem descrição";
  const fatura = /credit card payment|pagamento_fatura/.test(s) || (c.cartao && v < 0 && /pagamento (recebido|de fatura|efetuado)|pgto/i.test(d));
  if (fatura && (c.cartao || temCartao)) return { pular: "fatura" };
  if (/same person transfer|transfer - internal/.test(s)) return { pular: "propria" };
  const sai = c.cartao ? v > 0 : t.type ? t.type === "DEBIT" : v < 0, m = t.creditCardMetadata;
  return { id: t.id, conta: c.id, cartao: c.cartao, data, descricao: d + (m?.totalInstallments > 1 && m.installmentNumber ? ` (${m.installmentNumber}/${m.totalInstallments})` : ""), valor: Math.abs(v), tipo: sai ? "Despesa" : "Receita", categoria: categoria(cat) };
}
export function emprestimo(l, banco) {
  const i = l.installments || {}, mensal = (l.interestRates || []).find(x => x?.taxPeriodicity === "MONTHLY" && x.preFixedRate != null), total = i.totalNumberOfInstallments, pg = i.paidInstallments;
  return { id: l.id, banco, nome: txt(l.productName || "Empréstimo", 80), contrato: txt(l.contractNumber, 40).slice(-6), saldo: num(l.payments?.contractOutstandingBalance), restantes: num(i.dueInstallments) ?? (total != null && pg != null && i.typeNumberOfInstallments === "MONTH" ? Math.max(0, total - pg) : null), atrasadas: num(i.pastDueInstallments) || 0, juros: mensal ? Math.round(mensal.preFixedRate * 1e4) / 100 : null };
}
