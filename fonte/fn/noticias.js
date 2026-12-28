// Manchetes do Google Notícias, em RSS, para leitura pessoal e não comercial. Guarda por uma hora.
const FIM = "hl=pt-BR&gl=BR&ceid=BR:pt-419", B = "https://news.google.com/rss/";
const limpo = s => s.replace(/<!\[CDATA\[|\]\]>/g, "").replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
export function lerRss(x) {
  const out = [], tag = (i, t) => limpo((i.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`)) || [])[1] || "");
  for (const [i] of x.matchAll(/<item>[\s\S]*?<\/item>/g)) { const fonte = tag(i, "source"), link = tag(i, "link"); let t = tag(i, "title"); if (fonte && t.endsWith(" - " + fonte)) t = t.slice(0, -fonte.length - 3); if (t && /^https:\/\/news\.google\.com\//.test(link)) out.push({ t: t.slice(0, 220), f: fonte.slice(0, 60), l: link, d: tag(i, "pubDate") }); if (out.length >= 12) break; }
  return out;
}
async function um(db, chave, urls) {
  const { data: c } = await db.from("noticias_cache").select("*").eq("chave", chave).maybeSingle(); if (c && Date.now() - Date.parse(c.em) < 36e5) return c.itens;
  for (const u of urls) try { const r = await fetch(u, { signal: AbortSignal.timeout(9000) }); if (!r.ok) continue; const itens = lerRss(await r.text()).filter(i => !i.d || Date.now() - Date.parse(i.d) < 3 * 864e5).slice(0, 6); if (!itens.length) continue; await db.from("noticias_cache").upsert({ chave, itens, em: new Date().toISOString() }); return itens; } catch (e) { console.error("noticias", chave, String(e)); }
  return c && Date.now() - Date.parse(c.em) < 864e5 ? c.itens : [];
}
export async function noticias(db, cidade, estado) {
  const c = String(cidade || "").slice(0, 60).trim(), e = String(estado || "").slice(0, 60).trim(), q = encodeURIComponent, busca = x => `${B}search?q=${q(`"${x}" when:1d`)}&${FIM}`;
  const [a, b, br, mu] = await Promise.all([c ? um(db, "c:" + c.toLowerCase(), [`${B}headlines/section/geo/${q(c)}?${FIM}`, busca(c)]) : [], e ? um(db, "e:" + e.toLowerCase(), [`${B}headlines/section/geo/${q(e)}?${FIM}`, busca(e)]) : [], um(db, "brasil", [`${B}headlines/section/topic/NATION?${FIM}`]), um(db, "mundo", [`${B}headlines/section/topic/WORLD?${FIM}`])]);
  const vistos = new Set(), so = l => l.filter(i => !vistos.has(i.t) && vistos.add(i.t));
  return [[c || "Cidade", so(a)], [e || "Estado", so(b)], ["Brasil", so(br)], ["Mundo", so(mu)]].map(([n, itens]) => ({ n, itens }));
}
