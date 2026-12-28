// Carreira: lê os alertas de vaga do LinkedIn que chegam por e-mail e ordena pelo perfil. Sem rede.
const nz = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const LIXO = /^(Esta empresa est|Candidate-se|\d+ (conex|ex-)|Visualizar vaga|Ver todas|Gerenciar|Novas vagas|Vagas de |Olá|.*Essa informação se refere|https?:|-{5,}|This company|Apply with|View job)/i;
/** mails = [{ d: "2026-12-28", b: corpo em texto }] → vagas sem repetição */
export function lerAlertas(mails) {
  const v = new Map(); for (const { d, b } of mails) { let bl = []; for (const x of String(b).split("\n").map(x => x.trim())) { const m = x.match(/linkedin\.com\/(?:comm\/)?jobs\/view\/(\d{6,})/); if (m) { const l = bl.filter(y => !LIXO.test(y)); if (l.length >= 3 && !v.has(m[1])) { const [cargo, empresa, local] = l.slice(-3); v.set(m[1], { id: m[1], cargo: cargo.slice(0, 160), empresa: empresa.slice(0, 80), local: local.slice(0, 60), dia: d, link: `https://www.linkedin.com/jobs/view/${m[1]}/` }); } bl = []; } else if (/^-{5,}$/.test(x) || /^(Ver todas|Vagas de )/.test(x)) bl = []; else if (x) bl.push(x); } }
  return [...v.values()];
}
export const PERFIL = { cargos: ["eventos", "comunicação interna", "endomarketing", "comunicação", "cerimonial", "assessoria de imprensa", "marketing"], locais: ["Belo Horizonte", "Nova Lima", "Contagem", "Betim", "Minas Gerais"], remoto: 1, fora: 0, evitar: ["estágio", "estagiário", "aprendiz", "auxiliar", "assistente", "júnior", "jr"], pcd: 0 };
/** nota de 0 a 100 com o motivo; null quando não serve */
export function nota(v, p) {
  const c = nz(v.cargo), l = nz(v.local), pal = (t, w) => new RegExp(`(^|[^a-z])${nz(w).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).test(t); if (!p.pcd && /pcd|pessoas? com deficiencia/.test(c)) return null; if (p.evitar.some(w => new RegExp(`(^|[^a-z])${nz(w)}([^a-z]|$)`).test(c))) return null;
  const k = p.cargos.findIndex(w => pal(c, w)); if (k < 0) return null; const perto = p.locais.some(w => l.includes(nz(w))), rem = /^(brasil|brazil|america latina)$|remot|home office/.test(l) || /remot|home office/.test(c); if (!perto && !(rem && p.remoto) && !p.fora) return null;
  let n = 60 - k * 4; const pq = [`cargo com "${p.cargos[k]}"`]; if (perto) { n += 25; pq.push("perto de você"); } else if (rem) { n += 18; pq.push("anunciada para todo o Brasil"); } if (/senior|\bsr\b|coordena|especialista|lider|supervis|pleno|\bpl\b|\biii?\b/.test(c)) { n += 12; pq.push("nível pleno ou acima"); } return { n: Math.min(100, n), pq: pq.join(", ") };
}
export const escolhe = (l, p) => l.map(v => ({ ...v, s: nota(v, p) })).filter(v => v.s).sort((a, b) => b.s.n - a.s.n || b.dia.localeCompare(a.dia));
export const BUSCAS = (cargo, cidade) => { const q = encodeURIComponent(cargo), c = encodeURIComponent(cidade); return [["LinkedIn", `https://www.linkedin.com/jobs/search/?keywords=${q}&location=${c}&f_TPR=r604800`], ["Gupy", `https://portal.gupy.io/job-search/term=${q}`], ["Indeed", `https://br.indeed.com/jobs?q=${q}&l=${c}&fromage=7`], ["Google", `https://www.google.com/search?q=${encodeURIComponent(`vaga ${cargo} ${cidade}`)}`]]; };
