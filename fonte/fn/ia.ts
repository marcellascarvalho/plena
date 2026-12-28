// PLENA IA: usa o Google Gemini por padrão ou outro provedor compatível com a API da OpenAI (IA_URL e IA_MODELO). A chave fica só aqui, nos segredos do servidor.
// O modelo consulta apenas os módulos autorizados, com as permissões da própria conta (RLS), e nunca grava:
// devolve propostas que a pessoa revisa e salva na tela.
import { createClient } from "npm:@supabase/supabase-js@2";
import { MODULOS, ENT } from "./schema.js";
import { responder, pedido, interpreta } from "./nucleo.js";
const H = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-api-version", "Content-Type": "application/json" };
const res = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: H });
Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: H });
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } }, auth: { persistSession: false } });
  const { data: { user } } = await db.auth.getUser((req.headers.get("Authorization") ?? "").replace(/^Bearer /, "")); if (!user) return res({ error: "entre na conta" }, 401);
  const chave = Deno.env.get("IA_CHAVE"), url = (Deno.env.get("IA_URL") || "https://generativelanguage.googleapis.com/v1beta/openai").replace(/\/$/, ""), google = url.includes("generativelanguage.googleapis.com"), modelos = Deno.env.get("IA_MODELO") ? [Deno.env.get("IA_MODELO")!] : google ? ["gemini-3.1-flash-lite", "gemini-3.5-flash", "gemini-2.5-flash", "gemini-2.5-flash-lite"] : [];
  let b: any; try { const t = await req.text(); if (t.length > (t.startsWith('{"visao"') ? 14e6 : 60000)) return res({ error: "grande" }, 413); b = JSON.parse(t); } catch { return res({ error: "json" }, 400); }
  if (b.status) return res({ configurada: !!(chave && modelos.length), google });
  if (!chave || !modelos.length) return res({ error: "nao configurada" }, 503);
  // tenta o próximo modelo quando um deles demora, não existe mais ou está sem cota. Fotos começam pelo mais preciso
  const chama = async (faz: (m: string) => Promise<Response>, lista = modelos) => { let st: number | string = 0; const fim = Date.now() + 75000; for (const [i, m] of [...lista, ...lista].entries()) { if (Date.now() > fim) break; if (i === lista.length) await new Promise(k => setTimeout(k, 3000)); try { const r = await faz(m); if (r.ok) return await r.json(); st = r.status; console.error("ia", m, st, (await r.text()).slice(0, 300)); if (![404, 429, 500, 502, 503, 504].includes(r.status)) break; } catch (e) { st = "tempo"; console.error("ia", m, String(e)); } } throw new Error("provedor " + st); };
  const llm = (corpo: object) => chama(m => fetch(url + "/chat/completions", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + chave }, body: JSON.stringify({ model: m, ...corpo }), signal: AbortSignal.timeout(25000) }));
  try {
    if (b.visao) {
      const arq = (Array.isArray(b.visao.arquivos) ? b.visao.arquivos : []).slice(0, 6).filter((a: any) => /^(image\/(jpeg|png|webp)|application\/pdf)$/.test(a?.mime) && typeof a.b64 === "string" && /^[A-Za-z0-9+/=]+$/.test(a.b64)); if (!arq.length) return res({ error: "arquivo" }, 400);
      const texto = pedido(b.visao.alvo, ENT); if (!texto) return res({ error: "alvo" }, 400); let saida = "";
      if (google) { const j = await chama(m => fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": chave }, body: JSON.stringify({ contents: [{ role: "user", parts: [...arq.map((a: any) => ({ inline_data: { mime_type: a.mime, data: a.b64 } })), { text: texto }] }], generationConfig: { responseMimeType: "application/json" } }), signal: AbortSignal.timeout(35000) }), modelos.length > 1 ? [modelos[1], modelos[0], ...modelos.slice(2)] : modelos); saida = (j.candidates?.[0]?.content?.parts || []).filter((p: any) => !p.thought).map((p: any) => p.text || "").join(""); }
      else { if (arq.some((a: any) => a.mime === "application/pdf")) return res({ error: "pdf" }, 415); saida = (await llm({ messages: [{ role: "user", content: [{ type: "text", text: texto }, ...arq.map((a: any) => ({ type: "image_url", image_url: { url: `data:${a.mime};base64,${a.b64}` } }))] }] })).choices?.[0]?.message?.content || ""; }
      return res(interpreta(b.visao.alvo, saida, ENT));
    }
    return res(await responder(b, { MODULOS, ENT, llm,
      ler: async (t: string) => { const { data, error } = await db.from(t).select("*").order("atualizado_em", { ascending: false }).limit(200); if (error) throw error; return data; } }));
  } catch (e) { console.error(String(e)); return res({ error: /429/.test(String(e)) ? "cota" : /50\d|tempo/.test(String(e)) ? "ocupada" : "falha" }, 502); }
});
