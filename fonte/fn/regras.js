import { PHRASES, AREAS } from "./content.js";
import { ALARMES, CURIOSIDADES, horarios, dicaLeitura } from "./extras.js";
const mins = s => +s.slice(0, 2) * 60 + +s.slice(3, 5);
const dayNo = s => { const [y, m, d] = s.split("-").map(Number); return Math.round(Date.UTC(y, m - 1, d) / 864e5); };
export function local(now, tz) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now).map(x => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, min: +p.hour * 60 + +p.minute };
}
const W = 20; // minutos de tolerância depois da hora marcada
/** Avisos que devem sair agora para um aparelho: [{key,title,body}] */
export function due(dev, now) {
  const { date, min } = local(now, dev.tz), t = dayNo(date), at = m => min >= m && min < m + W, out = [];
  const D = dev.deadlines, vence = D.filter(d => d.due === date), late = D.filter(d => d.due < date);
  const day = dev.day?.date === date ? dev.day : { n: 0, area: "" };
  const ph = i => PHRASES[(t * 3 + i) % PHRASES.length][1];
  const dica = dev.extras?.leitura?.on ? dicaLeitura(dev.extras.livros || [], t) : null;
  const pt = x => /[?!.]$/.test(x) ? x : x + ".", passo = (dev.day?.passos || [])[0], de = dev.day?.date || date, velho = dayNo(date) - dayNo(de) > 3;
  const pl = (n, a, b) => n === 1 ? a : b;
  const fr = dev.extras?.frases?.on !== 0; // frases do dia: ficam no widget quando desligadas
  if (fr && at(mins(dev.times[0]))) {
    const x = passo && !velho ? [`Comece por: ${pt(passo)}`] : []; x.push(ph(0));
    if (new Date(date + "T12:00Z").getUTCDay() === 1) { const s = D.filter(d => d.due >= date && dayNo(d.due) - t < 7).length; if (s > 1) x.push(`Nesta semana há ${s} prazos. Abra a PLENA para organizar.`); }
    if (vence.length) x.push(`Vence hoje: ${vence[0].title}${vence.length > 1 ? ` e mais ${vence.length - 1}` : ""}.`);
    if (late.length) x.push(`${late.length} ${pl(late.length, "prazo atrasado", "prazos atrasados")}. Resolva ou remarque.`);
    out.push({ key: date + "#0", title: `Bom dia${dev.name ? ", " + dev.name : ""}`, body: x.join("\n") });
  }
  if (fr && at(mins(dev.times[1]))) {
    const keys = Object.keys(AREAS), k = AREAS[day.area] ? day.area : keys[t % 7], a = AREAS[k];
    out.push(day.n >= 7 ? { key: date + "#1", title: "Sete de sete", body: ph(1) } : { key: date + "#1", title: `Sua parte de agora: ${a.n}`, body: `${passo && !velho && day.date === date ? `Ainda em aberto: ${pt(passo)}\n` : ""}${a.acts[t % a.acts.length]}.${passo && !velho ? "" : "\n" + ph(1)}` });
  }
  if (fr && at(mins(dev.times[2]))) out.push({ key: date + "#2", title: day.n >= 7 ? "Você cuidou de tudo hoje" : day.n ? `${day.n} de 7 partes cuidadas hoje` : "O dia ainda não acabou", body: (passo && !velho ? `Antes de fechar o dia: ${pt(passo)} Abra para concluir ou remarcar.\n` : day.n ? "" : "Escolha uma parte da sua vida e faça uma coisa pequena.\n") + ph(2) + (dica ? "\nLeitura: " + dica.texto : "") });
  const x = dev.extras || {}, util = ![0, 6].includes(new Date(date + "T12:00Z").getUTCDay());
  if (dev.extras && x.pausa !== date) {
    const toca = []; for (const k in ALARMES) if (!x[k]?.uteis || util) { const h = horarios(x[k]).find(h => min >= h && min < h + 10); if (h != null) toca.push([k, h]); }
    if (toca.length) out.push({ key: `${date}#al${toca.map(([k, h]) => k + h).join("")}`, title: toca.map(([k], i) => i ? ALARMES[k][0].toLowerCase() : ALARMES[k][0]).join(" e "), body: toca.map(([k, h]) => { const l = ALARMES[k][1], n = horarios(x[k]).indexOf(h), ex = k === "mover" ? ((dev.agenda || []).find(a => a.id === "tre" && a.d === date)?.b || "").split("\n").filter(Boolean) : []; return n % 2 && ex.length ? ex[(n - 1) / 2 % ex.length] : l[(t + n) % l.length]; }).join("\n"), url: "./#home" });
  }
  if (x.noticias?.on && at(mins(x.noticias.hora))) out.push({ key: date + "#not", title: "Notícias de hoje", noticias: x.noticias, body: "", url: "./#noticias" });
  if (x.curiosidade?.on && at(mins(x.curiosidade.hora))) out.push({ key: date + "#cur", title: "Curiosidade do dia", body: CURIOSIDADES[t % CURIOSIDADES.length], url: "./#home" });
  for (const a of dev.agenda || []) if (a.d === date && !a.w && at(mins(a.h))) out.push({ key: `${date}#ag${a.id}`, title: a.t, body: a.b, url: "./#" + a.u });
  // prazos: um aviso só para o dia e um só para a véspera; com hora marcada, mais um lembrete 1 hora antes
  const lista = l => l.slice(0, 3).map(d => d.title + (d.time ? `, às ${d.time}` : "")).join("\n") + (l.length > 3 ? `\nE mais ${l.length - 3}.` : ""), junto = (l, h, k, t1, tn) => { if (l.length && at(h)) out.push({ key: `${date}#${k}`, title: l.length === 1 ? t1 : `${l.length} ${tn}`, body: lista(l) }); };
  junto(vence, 8 * 60 + 30, "hoje", "Vence hoje", "prazos hoje"); junto(D.filter(d => dayNo(d.due) - t === 1 && !d.s), 18 * 60 + 30, "amanha", "Vence amanhã", "prazos amanhã");
  for (const d of vence) if (d.time && at(Math.max(0, mins(d.time) - 60))) out.push({ key: `${d.id}#h${d.due}${d.time}`, title: `Prazo às ${d.time}`, body: d.title });
  return out;
}
