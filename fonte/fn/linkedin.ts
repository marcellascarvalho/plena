// LinkedIn da PLENA: autorização oficial (OAuth) e publicação só do que a pessoa aprovou.
// verify_jwt desligado: o retorno do LinkedIn chega sem sessão e é conferido pelo código de estado; o resto pede a sessão ou o x-cron.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corpo, naHora, recado } from "./linkedin.js";
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const APP = "https://marcellascarvalho.github.io/plena/", VOLTA = Deno.env.get("SUPABASE_URL") + "/functions/v1/linkedin";
const H = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-api-version", "Content-Type": "application/json" };
const res = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: H }), vai = (r: string) => new Response(null, { status: 302, headers: { Location: `${APP}?li=${r}#carreira` } });
const sha = async (t: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)))].map(b => b.toString(16).padStart(2, "0")).join("");
const id = () => Deno.env.get("LINKEDIN_ID"), seg = () => Deno.env.get("LINKEDIN_SECRET");
async function publica(p: any, c: any) {
  // marca antes de enviar: se duas rodadas se cruzarem, só uma publica
  const { data: m } = await db.from("posts").update({ situacao: "Publicando" }).eq("id", p.id).eq("user_id", c.user_id).eq("situacao", "Aprovado").select("id"); if (!m?.length) return null;
  let st = 0, urn = ""; try { const r = await fetch("https://api.linkedin.com/v2/ugcPosts", { method: "POST", headers: { Authorization: "Bearer " + c.li_token, "Content-Type": "application/json", "X-Restli-Protocol-Version": "2.0.0" }, body: JSON.stringify(corpo(c.li_autor, p)), signal: AbortSignal.timeout(20000) }); st = r.status; urn = r.headers.get("x-restli-id") || ""; if (!r.ok) console.error("linkedin", st, (await r.text()).slice(0, 300)); } catch (e) { console.error(String(e)); }
  const ok = st === 201, v = ok ? { situacao: "Publicado", resultado: /^urn:li:\w+:\d+$/.test(urn) ? `https://www.linkedin.com/feed/update/${urn}` : "Publicado" } : { situacao: "Falhou", resultado: st ? recado(st) : "Sem resposta. Confira no LinkedIn se o post saiu antes de tentar de novo." };
  await db.from("posts").update(v).eq("id", p.id); return v;
}
Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: H });
  try {
    if (req.method === "GET") {
      const q = new URL(req.url).searchParams, e = q.get("state") || "", code = q.get("code") || ""; if (!code || e.length < 40 || !id() || !seg()) return vai("nao");
      const { data: p } = await db.from("pontes").select("user_id, li_estado_em").eq("li_estado", await sha(e)).maybeSingle(); if (!p || Date.now() - Date.parse(p.li_estado_em) > 9e5) return vai("venceu");
      await db.from("pontes").update({ li_estado: null }).eq("user_id", p.user_id);
      const r = await fetch("https://www.linkedin.com/oauth/v2/accessToken", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "authorization_code", code, client_id: id()!, client_secret: seg()!, redirect_uri: VOLTA }) }); if (!r.ok) { console.error("troca", r.status); return vai("nao"); }
      const t = await r.json(), u = await (await fetch("https://api.linkedin.com/v2/userinfo", { headers: { Authorization: "Bearer " + t.access_token } })).json(); if (!u.sub) return vai("nao");
      const { error } = await db.from("pontes").update({ li_token: t.access_token, li_autor: "urn:li:person:" + u.sub, li_nome: String(u.name || "").slice(0, 80), li_ate: new Date(Date.now() + (+t.expires_in || 0) * 1000).toISOString() }).eq("user_id", p.user_id); if (error) throw error; return vai("ok");
    }
    const b = await req.json().catch(() => ({}));
    if (b.acao === "cron") {
      const { data: k } = await db.from("config").select("v").eq("k", "cron").maybeSingle(); if (!k?.v || req.headers.get("x-cron") !== k.v) return res({ error: "nao" }, 401);
      const { data: P } = await db.from("posts").select("*").eq("situacao", "Aprovado").limit(50); let n = 0;
      for (const p of (P || []).filter((p: any) => naHora(p, new Date()))) { const { data: c } = await db.from("pontes").select("user_id, li_token, li_autor, li_ate").eq("user_id", p.user_id).maybeSingle(); if (c?.li_token && Date.parse(c.li_ate) > Date.now() && (await publica(p, c))?.situacao === "Publicado") n++; }
      return res({ publicados: n });
    }
    const { data: { user } } = await db.auth.getUser((req.headers.get("Authorization") ?? "").replace(/^Bearer /, "")); if (!user) return res({ error: "entre na conta" }, 401);
    const { data: c } = await db.from("pontes").select("user_id, li_token, li_autor, li_nome, li_ate").eq("user_id", user.id).maybeSingle(), vale = !!c?.li_token && Date.parse(c.li_ate) > Date.now();
    if (b.acao === "estado") return res({ chaves: !!(id() && seg()), ligado: vale, nome: c?.li_nome || "", ate: c?.li_ate || "", volta: VOLTA });
    if (b.acao === "ligar") { if (!id() || !seg()) return res({ error: "chaves" }, 503); const e = crypto.randomUUID() + crypto.randomUUID(); const { error } = await db.from("pontes").upsert({ user_id: user.id, li_estado: await sha(e), li_estado_em: new Date().toISOString() }); if (error) throw error; return res({ url: "https://www.linkedin.com/oauth/v2/authorization?" + new URLSearchParams({ response_type: "code", client_id: id()!, redirect_uri: VOLTA, state: e, scope: "openid profile w_member_social" }) }); }
    if (b.acao === "desligar") { await db.from("pontes").update({ li_token: null, li_autor: null, li_nome: null, li_ate: null }).eq("user_id", user.id); return res({ ok: 1 }); }
    if (b.acao === "publicar") { if (!vale) return res({ error: "desligado" }, 409); const { data: p } = await db.from("posts").select("*").eq("id", String(b.id)).eq("user_id", user.id).maybeSingle(); if (!p || p.situacao !== "Aprovado") return res({ error: "aprove" }, 409); return res(await publica(p, c) || { error: "aprove" }); }
    return res({ error: "acao" }, 400);
  } catch (e) { console.error(String(e)); return res({ error: "interno" }, 500); }
});
