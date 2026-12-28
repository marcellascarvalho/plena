// PLENA Open Finance: lê as contas da própria pessoa pela Pluggy (uso pessoal). Só leitura: não grava nada e não movimenta dinheiro.
// Chaves nos segredos do servidor: PLUGGY_ID, PLUGGY_SECRET e PLUGGY_ITENS (os Item IDs, separados por vírgula).
import { createClient } from "npm:@supabase/supabase-js@2";
import { conta, lancamento, emprestimo, dataBR } from "./pluggy.js";
const H = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-api-version", "Content-Type": "application/json" };
const res = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: H });
const API = "https://api.pluggy.ai", ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: H });
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { auth: { persistSession: false } });
  const { data: { user } } = await db.auth.getUser((req.headers.get("Authorization") ?? "").replace(/^Bearer /, "")); if (!user) return res({ error: "entre na conta" }, 401);
  let b: any; try { const t = await req.text(); if (t.length > 2000) throw 0; b = JSON.parse(t); } catch { return res({ error: "json" }, 400); }
  const id = Deno.env.get("PLUGGY_ID")?.trim(), secret = Deno.env.get("PLUGGY_SECRET")?.trim(), itens = [...new Set((Deno.env.get("PLUGGY_ITENS") || "").split(/[\s,;]+/).filter(x => ID.test(x)))].slice(0, 10);
  if (b.acao === "estado") return res({ chaves: !!(id && secret), itens: itens.length });
  if (b.acao !== "buscar") return res({ error: "acao" }, 400);
  if (!id || !secret || !itens.length) return res({ error: "falta configurar" }, 503);
  try {
    const a = await fetch(API + "/auth", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clientId: id, clientSecret: secret }), signal: AbortSignal.timeout(20000) });
    if (!a.ok) { console.error("auth", a.status); return res({ error: "chaves" }, 502); }
    const { apiKey } = await a.json(), get = async (p: string) => { const r = await fetch(API + p, { headers: { "X-API-KEY": apiKey }, signal: AbortSignal.timeout(25000) }); if (!r.ok) { console.error("pluggy", p.split("?")[0], r.status, (await r.text()).slice(0, 200)); throw new Error("pluggy " + r.status); } return r.json(); };
    const hoje = dataBR(new Date().toISOString()), min = new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 10), desde = /^\d{4}-\d\d-\d\d$/.test(b.desde) && b.desde > min ? b.desde : new Date(Date.now() - 90 * 864e5).toISOString().slice(0, 10);
    let cats: Record<string, string> = {}; try { cats = Object.fromEntries((await get("/categories")).results.map((c: any) => [c.id, c.description])); } catch { /* sem categorias, a PLENA deduz pela descrição */ }
    const lidos = await Promise.all(itens.map(async (i, n) => {
      const o: any = { banco: `Banco ${n + 1}`, erro: "", expira: "", contas: [], brutos: [], emprestimos: [] };
      try {
        const it = await get("/items/" + i); o.expira = dataBR(it.consentExpiresAt); o.atualizado = it.lastUpdatedAt || it.updatedAt || "";
        if (it.error?.code === "USER_AUTHORIZATION_EXPIRED") o.erro = "expirou"; else if (["LOGIN_ERROR", "WAITING_USER_INPUT"].includes(it.status)) o.erro = "reconectar"; else if (it.status === "UPDATING") o.erro = "";
        const cs = (await get("/accounts?itemId=" + i)).results || []; o.banco = [it.connector?.name].find(x => x && !/meu ?pluggy/i.test(x)) || cs[0]?.marketingName || cs[0]?.name || o.banco; o.banco = String(o.banco).slice(0, 60);
        for (const c of cs) { const x = conta(c, o.banco); o.contas.push(x); let q = `?accountId=${encodeURIComponent(c.id)}&dateFrom=${desde}`; for (let p = 0; p < 8 && q; p++) { const j = await get("/v2/transactions" + q); for (const t of j.results || []) o.brutos.push([t, x]); q = typeof j.next === "string" && j.next.startsWith("?") ? j.next : ""; } }
        try { o.emprestimos = ((await get("/loans?itemId=" + i)).results || []).map((l: any) => emprestimo(l, o.banco)); } catch { /* nem todo banco informa */ }
      } catch (e) { console.error("item", n, String(e)); o.erro ||= "falhou"; }
      return o;
    }));
    const temCartao = lidos.some(o => o.contas.some((c: any) => c.cartao)), lanc: any[] = [], pulados = { fatura: 0, propria: 0 };
    for (const o of lidos) for (const [t, c] of o.brutos) { const l: any = lancamento(t, c, hoje, cats, temCartao); if (l?.pular) pulados[l.pular as "fatura"]++; else if (l) lanc.push(l); }
    return res({ hoje, desde, bancos: lidos.map(({ banco, erro, expira, atualizado }) => ({ banco, erro, expira, atualizado })), contas: lidos.flatMap(o => o.contas), lancamentos: lanc, emprestimos: lidos.flatMap(o => o.emprestimos), pulados });
  } catch (e) { console.error(String(e)); return res({ error: "falha" }, 502); }
});
