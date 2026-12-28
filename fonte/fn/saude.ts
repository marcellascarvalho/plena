// Recebe os dados do app Saúde enviados pelo Atalhos do iPhone. verify_jwt desligado: cada envio traz o código pessoal.
import { createClient } from "npm:@supabase/supabase-js@2";
import { resumo } from "./saude.js";
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const res = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json" } });
const sha = async (t: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)))].map(b => b.toString(16).padStart(2, "0")).join("");
const N: Record<string, string> = { passos: "passos", km: "distância", energia: "energia", exercicio: "exercício", empe: "horas em pé", luz: "luz do dia", agua: "água", atencao: "atenção plena", fc: "coração em repouso", vfc: "variabilidade cardíaca", oxi: "oxigênio", resp: "respiração", vo2: "condicionamento", peso: "peso", pas: "pressão", sono: "sono" };
Deno.serve(async req => {
  if (req.method !== "POST") return res({ mensagem: "Use o método POST." }, 405);
  const t = await req.text(); if (t.length > 900000) return res({ mensagem: "Dados demais. Busque só os de hoje." }, 413);
  let b: any; try { b = JSON.parse(t); } catch { return res({ mensagem: "O corpo precisa ser JSON." }, 400); }
  try {
    const c = String(b?.codigo ?? "").trim(); if (c.length < 40 || c.length > 100) return res({ mensagem: "Código ausente ou incompleto. Gere outro na PLENA." }, 401);
    const { data: p } = await db.from("pontes").select("user_id").eq("saude_hash", await sha(c)).maybeSingle(); if (!p) return res({ mensagem: "Código não reconhecido. Gere outro na PLENA." }, 401);
    const hoje = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date()), { m, fluxo, ignorados } = resumo(b), user_id = p.user_id, foi = Object.keys(m).map(k => N[k]).filter(Boolean);
    if (Object.keys(m).length) { const { data: a } = await db.from("saude_dias").select("m").eq("user_id", user_id).eq("data", hoje).maybeSingle(); const { error } = await db.from("saude_dias").upsert({ user_id, data: hoje, m: { ...(a?.m || {}), ...m } }, { onConflict: "user_id,data" }); if (error) throw error; }
    if (fluxo !== null) { const ant = new Date(Date.parse(hoje) - 4 * 864e5).toISOString().slice(0, 10), { data: u } = await db.from("ciclo").select("id, inicio, fim, fluxo").eq("user_id", user_id).order("inicio", { ascending: false }).limit(1).maybeSingle();
      const junto = u && ((u.fim && u.fim >= ant) || u.inicio >= ant || (!u.fim && Date.parse(hoje) - Date.parse(u.inicio) <= 9 * 864e5)), { error } = junto ? await db.from("ciclo").update({ ...(u.fim && u.fim < hoje ? { fim: hoje } : {}), fluxo: fluxo || u.fluxo }).eq("id", u.id) : await db.from("ciclo").insert({ user_id, inicio: hoje, fluxo: fluxo || null, observacoes: "App Saúde" }); if (error) throw error; foi.push("ciclo"); }
    return res({ mensagem: foi.length ? `PLENA recebeu: ${foi.join(", ")}.` : "Nada para guardar. Confira se o iPhone estava desbloqueado e se os campos têm valor.", ...(ignorados.length ? { fora_do_esperado: ignorados } : {}) });
  } catch (e) { console.error(String(e)); return res({ mensagem: "Não foi possível guardar. Tente de novo." }, 500); }
});
