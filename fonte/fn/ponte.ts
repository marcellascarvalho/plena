// Pontes da PLENA: notícias, Google (via Apps Script da própria pessoa), webhook e Atalhos do iPhone.
// verify_jwt desligado: cada pedido traz a sessão da conta ou o código pessoal dos Atalhos.
import { createClient } from "npm:@supabase/supabase-js@2";
import { noticias } from "./noticias.js";
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const H = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-api-version", "Content-Type": "application/json" };
const res = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: H });
const sha = async (t: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)))].map(b => b.toString(16).padStart(2, "0")).join("");
const GOOGLE = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]{20,200}\/exec$/;
const publico = (s: string) => { try { const u = new URL(s), h = u.hostname; return u.protocol === "https:" && !u.port && !u.username && s.length < 500 && /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(h) && !/(^|\.)(localhost|local|internal|supabase\.co)$/i.test(h); } catch { return false; } };
const TIPOS = ["Passos", "Sono (horas)", "Exercício (min)", "Peso (kg)", "Água (copos)", "Frequência cardíaca"];
Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: H });
  if (req.method !== "POST") return res({ error: "metodo" }, 405);
  const t = await req.text(); if (t.length > 6e6) return res({ error: "grande" }, 413);
  let b: any; try { b = JSON.parse(t); } catch { return res({ error: "json" }, 400); }
  try {
    if (typeof b.codigo === "string") {
      if (b.codigo.length < 40 || b.codigo.length > 100) return res({ error: "codigo" }, 401);
      const { data: p } = await db.from("pontes").select("user_id").eq("saude_hash", await sha(b.codigo)).maybeSingle(); if (!p) return res({ error: "codigo" }, 401);
      const valor = String(b.valor ?? "").replace(/[^\d.,]/g, "").slice(0, 12), data = /^\d{4}-\d\d-\d\d$/.test(b.data) ? b.data : new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
      if (!TIPOS.includes(b.tipo) || !valor) return res({ error: "Use um destes tipos: " + TIPOS.join(", ") }, 400);
      const { data: ja } = await db.from("registros_saude").select("id").eq("user_id", p.user_id).eq("tipo", b.tipo).eq("data", data).eq("observacoes", "Atalhos do iPhone").limit(1);
      const { error } = ja?.length ? await db.from("registros_saude").update({ valor }).eq("id", ja[0].id) : await db.from("registros_saude").insert({ user_id: p.user_id, tipo: b.tipo, valor, data, observacoes: "Atalhos do iPhone" });
      if (error) throw error; return res({ ok: 1 });
    }
    const { data: { user } } = await db.auth.getUser((req.headers.get("Authorization") ?? "").replace(/^Bearer /, "")); if (!user) return res({ error: "entre na conta" }, 401);
    if (b.acao === "noticias") return res({ grupos: await noticias(db, b.cidade, b.estado, b.temas) });
    const { data: p } = await db.from("pontes").select("*").eq("user_id", user.id).maybeSingle(), grava = async (v: object) => { const { error } = await db.from("pontes").upsert({ user_id: user.id, ...v }); if (error) throw error; };
    if (b.acao === "estado") return res({ google: !!p?.google_url, webhook: !!p?.webhook, saude: !!p?.saude_hash });
    if (b.acao === "saude") { if (b.remover) { await grava({ saude_hash: null }); return res({ ok: 1 }); } const c = crypto.randomUUID() + crypto.randomUUID().slice(0, 12); await grava({ saude_hash: await sha(c) }); return res({ codigo: c }); }
    if (b.acao === "webhook") { if (b.remover) { await grava({ webhook: null }); return res({ ok: 1 }); } if ("url" in b) { if (!publico(b.url)) return res({ error: "endereco" }, 400); await grava({ webhook: b.url }); return res({ ok: 1 }); }
      if (!p?.webhook || !publico(p.webhook)) return res({ error: "sem webhook" }, 404); const r = await fetch(p.webhook, { method: "POST", redirect: "manual", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ origem: "PLENA", evento: String(b.evento || "teste").slice(0, 60), resultado: String(b.resultado || "").slice(0, 500), em: new Date().toISOString() }), signal: AbortSignal.timeout(10000) }); return res({ status: r.status }, r.ok ? 200 : 502); }
    if (b.acao === "google") {
      if (b.remover) { await grava({ google_url: null, google_token: null }); return res({ ok: 1 }); }
      const url = b.url ?? p?.google_url, token = b.url ? b.token : p?.google_token; if (!url) return res({ error: "sem google" }, 404);
      if (!GOOGLE.test(url) || typeof token !== "string" || token.length < 30 || token.length > 100) return res({ error: "endereco" }, 400);
      const op = b.url ? "teste" : ["eventos", "emails", "salvar", "vagas"].includes(b.op) ? b.op : "teste";
      const r = await fetch(url, { method: "POST", body: JSON.stringify({ token, op, ...(op === "salvar" ? { nome: String(b.nome).slice(0, 80), conteudo: String(b.conteudo).slice(0, 5e6) } : {}) }), signal: AbortSignal.timeout(30000) });
      let j: any = null; try { j = JSON.parse(await r.text()); } catch {} if (!r.ok || !j || j.erro) return res({ error: "google" }, 502);
      if (b.url) await grava({ google_url: url, google_token: token }); return res(j);
    }
    return res({ error: "acao" }, 400);
  } catch (e) { console.error(String(e)); return res({ error: "interno" }, 500); }
});
