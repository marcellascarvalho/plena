// PLENA: guarda a inscrição de cada aparelho e envia os avisos.
// verify_jwt fica desligado porque cada chamada traz o próprio segredo (token do aparelho ou x-cron).
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";
import { due } from "./regras.js";
import { EXTRAS } from "./extras.js";
import { noticias, temasOk } from "./noticias.js";
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const H = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type", "Content-Type": "application/json" };
const res = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: H });
const sha = async (t: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)))].map(b => b.toString(16).padStart(2, "0")).join("");
const conf = async (k: string) => (await db.from("config").select("v").eq("k", k).maybeSingle()).data?.v as string | undefined;

let ready: { publicKey: string; privateKey: string } | null = null;
async function vapid() {
  if (ready) return ready;
  let v = await conf("vapid");
  if (!v) {
    await db.from("config").upsert({ k: "vapid", v: JSON.stringify(webpush.generateVAPIDKeys()) }, { onConflict: "k", ignoreDuplicates: true });
    v = await conf("vapid");
  }
  const keys = JSON.parse(v!);
  webpush.setVapidDetails("https://marcellascarvalho.github.io/plena/", keys.publicKey, keys.privateKey);
  return ready = keys;
}
const HOSTS = [/^[a-z0-9-]+\.push\.apple\.com$/, /^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^[a-z0-9.-]+\.notify\.windows\.com$/];
const okSub = (s: any) => { try { const u = new URL(s.endpoint); return u.protocol === "https:" && !u.port && HOSTS.some(h => h.test(u.hostname)) && s.endpoint.length < 1500 && typeof s.keys.p256dh === "string" && s.keys.p256dh.length < 200 && typeof s.keys.auth === "string" && s.keys.auth.length < 100; } catch { return false; } };
async function push(dev: any, m: { key: string; title: string; body: string; url?: string }) {
  await vapid();
  try {
    const r = await webpush.sendNotification(dev.sub, JSON.stringify({ title: m.title, body: m.body, tag: m.key, url: m.url }), { TTL: 7200, urgency: "high" });
    return r.statusCode;
  } catch (e: any) {
    if (e.statusCode === 404 || e.statusCode === 410) await db.from("devices").update({ sub: null }).eq("id", dev.id);
    console.error("push", e.statusCode ?? e.message, e.body ?? "");
    return e.statusCode ?? 0;
  }
}
const HMe = /^([01]\d|2[0-3]):[0-5]\d$/;
function extras(e: any) {
  if (!e || typeof e !== "object") return {}; const o: any = { pausa: typeof e.pausa === "string" ? e.pausa.slice(0, 10) : "", leitura: { on: e.leitura?.on ? 1 : 0 } }, h = (v: unknown, d: string) => typeof v === "string" && HMe.test(v) ? v : d;
  for (const k of ["agua", "mover"] as const) { const d = (EXTRAS as any)[k], a = e[k] || d; o[k] = { on: a.on ? 1 : 0, ini: h(a.ini, d.ini), fim: h(a.fim, d.fim), cada: Math.min(480, Math.max(15, +a.cada || d.cada)), uteis: a.uteis ? 1 : 0 }; }
  o.frases = { on: e.frases?.on ? 1 : 0 }; o.noticias = { on: e.noticias?.on ? 1 : 0, hora: h(e.noticias?.hora, "08:00"), cidade: String(e.noticias?.cidade || "").slice(0, 60), estado: String(e.noticias?.estado || "").slice(0, 60), temas: temasOk(e.noticias?.temas) }; o.curiosidade = { on: e.curiosidade?.on ? 1 : 0, hora: h(e.curiosidade?.hora, "16:00") };
  o.livros = (Array.isArray(e.livros) ? e.livros : []).slice(0, 80).map((l: any) => ({ t: String(l?.t || "").slice(0, 120), a: String(l?.a || "").slice(0, 80), s: String(l?.s || "").slice(0, 20), n: String(l?.n || "").slice(0, 160) })).filter((l: any) => l.t); return o;
}
const str = (x: unknown, n: number) => typeof x === "string" ? x.slice(0, n) : "";
const HM = /^([01]\d|2[0-3]):[0-5]\d$/, DT = /^\d{4}-\d\d-\d\d$/, ID = /^[0-9a-f-]{36}$/;

Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: H });
  if (req.method !== "POST") return res({ error: "metodo" }, 405);
  const raw = await req.text(); if (raw.length > 120000) return res({ error: "grande" }, 413);
  let b: any; try { b = JSON.parse(raw); } catch { return res({ error: "json" }, 400); }
  try {
    if (b.action === "key") return res({ key: (await vapid()).publicKey });
    if (b.action === "cron") {
      if (!req.headers.get("x-cron") || req.headers.get("x-cron") !== await conf("cron")) return res({ error: "nao" }, 401);
      const { data, error } = await db.from("devices").select("*").not("sub", "is", null); if (error) throw error;
      let n = 0;
      for (const dev of data!) for (const m of due(dev, new Date()) as any[]) {
        const { error: dup } = await db.from("sent").insert({ device_id: dev.id, key: m.key }); if (dup) continue;
        if (m.noticias) { const T = m.noticias.temas || [], v = Math.floor(Date.now() / 864e5), hj = T.length ? [...new Set([T[v % T.length], T[(v + 1) % T.length]])] : [], g = await noticias(db, m.noticias.cidade, m.noticias.estado, hj); m.body = g.filter((x: any) => x.itens.length).map((x: any) => `${x.n}: ${x.itens[0].t.length > 90 ? x.itens[0].t.slice(0, 87).trimEnd() + "…" : x.itens[0].t}`).join("\n"); if (!m.body) continue; }
        const s = await push(dev, m);
        if (s >= 200 && s < 300) n++; else if (s === 0 || s === 429 || s >= 500) await db.from("sent").delete().eq("device_id", dev.id).eq("key", m.key);
      }
      return res({ devices: data!.length, sent: n });
    }
    if (!ID.test(b.id) || typeof b.token !== "string" || b.token.length < 40 || b.token.length > 200) return res({ error: "aparelho" }, 400);
    const hash = await sha(b.token), { data: dev, error } = await db.from("devices").select("*").eq("id", b.id).maybeSingle(); if (error) throw error;
    if (dev && dev.token_hash !== hash) return res({ error: "nao" }, 401);
    if (b.action === "remove") { if (dev) { const { error } = await db.from("devices").delete().eq("id", b.id); if (error) throw error; } return res({ ok: 1 }); }
    if (b.action === "test") { if (!dev?.sub) return res({ error: "sem inscricao" }, 404); const s = await push(dev, { key: "teste", title: "Está funcionando", body: "É assim que o PLENA vai falar com você." }); return res({ status: s }, s >= 200 && s < 300 ? 200 : 502); }
    if (b.action === "sync") {
      if (!okSub(b.sub) || !Array.isArray(b.times) || b.times.length !== 3 || !b.times.every((t: string) => HM.test(t))) return res({ error: "dados" }, 400);
      try { new Intl.DateTimeFormat("en", { timeZone: b.tz }); } catch { return res({ error: "fuso" }, 400); }
      if (!dev) { const { count } = await db.from("devices").select("id", { count: "exact", head: true }); if ((count ?? 0) >= 25) return res({ error: "limite" }, 403); }
      const deadlines = (Array.isArray(b.deadlines) ? b.deadlines : []).slice(0, 100).filter((d: any) => DT.test(d?.due)).map((d: any) => ({ id: str(d.id, 40), title: str(d.title, 120), due: d.due, time: HM.test(d.time) ? d.time : "", k: d.k === "t" ? "t" : "", ...(d.s ? { s: 1 } : {}) }));
      const agenda = (Array.isArray(b.agenda) ? b.agenda : []).slice(0, 120).filter((a: any) => DT.test(a?.d) && HM.test(a?.h)).map((a: any) => ({ id: str(a.id, 20), d: a.d, h: a.h, t: str(a.t, 80), b: str(a.b, 700), u: /^[a-z]{1,20}$/.test(a.u) ? a.u : "home", ...(a.w ? { w: 1 } : {}) }));
      const { error } = await db.from("devices").upsert({ id: b.id, token_hash: hash, sub: { endpoint: b.sub.endpoint, keys: { p256dh: b.sub.keys.p256dh, auth: b.sub.keys.auth } }, name: str(b.name, 30), tz: str(b.tz, 60), times: b.times, day: { date: str(b.day?.date, 10), n: Math.min(7, Math.max(0, +b.day?.n || 0)), area: str(b.day?.area, 12), passos: (Array.isArray(b.day?.passos) ? b.day.passos : []).slice(0, 3).map((x: unknown) => str(x, 120)).filter(Boolean) }, extras: extras(b.extras), deadlines, ...(Array.isArray(b.agenda) ? { agenda } : {}), updated_at: new Date().toISOString() });
      if (error) throw error; return res({ ok: 1 });
    }
    return res({ error: "acao" }, 400);
  } catch (e) { console.error(e); return res({ error: "interno" }, 500); }
});
