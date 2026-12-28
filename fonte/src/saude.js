// Saúde do iPhone: lê a exportação do app Saúde e resume por dia. Tudo acontece no aparelho. Sem rede.
const Q = { StepCount: ["passos", "s"], DistanceWalkingRunning: ["km", "s"], ActiveEnergyBurned: ["energia", "s"], AppleExerciseTime: ["exercicio", "s"], TimeInDaylight: ["luz", "s"], DietaryWater: ["agua", "s"], RestingHeartRate: ["fc", "a"], HeartRateVariabilitySDNN: ["vfc", "a"], WalkingHeartRateAverage: ["fcand", "a"], OxygenSaturation: ["oxi", "a"], RespiratoryRate: ["resp", "a"], VO2Max: ["vo2", "u"], BodyMass: ["peso", "u"], BloodPressureSystolic: ["pas", "u"], BloodPressureDiastolic: ["pad", "u"] };
const SINT = { HotFlashes: "Onda de calor", NightSweats: "Suor noturno", SleepChanges: "Sono ruim", MoodChanges: "Irritação", Headache: "Dor de cabeça", AbdominalCramps: "Cólica", Bloating: "Inchaço", BreastPain: "Dor nas mamas", MemoryLapse: "Memória e foco", RapidPoundingOrFlutteringHeartbeat: "Palpitação", VaginalDryness: "Ressecamento", IntermenstrualBleeding: "Escape de sangue" };
const EVC = ["HighHeartRateEvent", "LowHeartRateEvent", "IrregularHeartRhythmEvent"], CAT = new Set(["MenstrualFlow", "MindfulSession", "SleepAnalysis", "AppleStandHour", ...EVC, ...Object.keys(SINT)]);
const at = (l, k) => { const i = l.indexOf(` ${k}="`); if (i < 0) return ""; const a = i + k.length + 3; return l.slice(a, l.indexOf('"', a)); }, ms = s => Date.parse(s.slice(0, 10) + "T" + s.slice(11, 19) + s.slice(20, 23) + ":" + s.slice(23, 25)), r = (n, c = 0) => +n.toFixed(c);
const mais = (d, n) => new Date(Date.parse(d + "T12:00Z") + n * 864e5).toISOString().slice(0, 10), dist = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const conv = (v, u) => u === "kJ" ? v / 4.184 : u === "Cal" || u === "kcal" ? v : u === "mi" ? v * 1.609344 : u === "m" ? v / 1000 : u === "lb" ? v * .45359237 : u === "L" ? v * 1000 : u === "fl_oz_us" ? v * 29.5735 : u === "hr" ? v * 60 : v;
/** desde = primeira data para os resumos; o ciclo vem inteiro */
export function leitor(desde) {
  const dias = {}, fluxo = {}, sint = new Map(), sono = [], calma = [], treinos = [], ev = []; let n = 0;
  const d = x => dias[x] ??= { s: {}, a: {}, u: {} };
  const linha = l => {
    let i = l.indexOf("<Record "); if (i >= 0) {
      const t = at(l, "type"), q = t.startsWith("HKQuantityTypeIdentifier") ? Q[t.slice(24)] : null, c = !q && t.startsWith("HKCategoryTypeIdentifier") ? t.slice(24) : ""; if (!q && !CAT.has(c)) return; const ini = at(l, "startDate"), dia = ini.slice(0, 10), v = at(l, "value"); if (!/^\d{4}-\d\d-\d\d$/.test(dia)) return; n++;
      if (c === "MenstrualFlow") { const f = v.match(/(Light|Medium|Heavy|Unspecified|None)$/)?.[1]; if (f !== "None") fluxo[dia] = { Light: "Leve", Medium: "Moderado", Heavy: "Intenso" }[f] || ""; return; }
      if (dia < desde) return;
      if (q) { let x = conv(+v, at(l, "unit")); if (!isFinite(x)) return; if (q[0] === "oxi" && x <= 1) x *= 100; const o = d(dia); if (q[1] === "s") { const f = at(l, "sourceName"); (o.s[q[0]] ??= {})[f] = (o.s[q[0]][f] || 0) + x; } else if (q[1] === "a") { const y = o.a[q[0]] ??= [0, 0]; y[0] += x; y[1]++; } else if (!o.u[q[0]] || ini >= o.u[q[0]][1]) o.u[q[0]] = [x, ini]; return; }
      const fim = at(l, "endDate"); if (c === "SleepAnalysis") { const e = v.match(/Asleep(\w*)$/); if (e) sono.push([ms(ini), ms(fim), e[1], fim.slice(0, 10), +fim.slice(11, 13), at(l, "sourceName")]); } else if (c === "MindfulSession") calma.push([ms(ini), ms(fim), dia]); else if (c === "AppleStandHour") { if (/Stood$/.test(v)) (d(dia).p ??= new Set()).add(ini.slice(11, 13)); } else if (EVC.includes(c)) ev.push({ d: dia, t: c }); else if (!/NotPresent$/.test(v)) sint.set(dia + c, { data: dia, sintoma: SINT[c], intensidade: /Mild$/.test(v) ? "Leve" : /Moderate$/.test(v) ? "Moderada" : /Severe$/.test(v) ? "Forte" : null }); return;
    }
    if ((i = l.indexOf("<Workout ")) >= 0) { const ini = at(l, "startDate"); if (ini.slice(0, 10) >= desde) { const u = at(l, "durationUnit"), m = +at(l, "duration") * (u === "hr" ? 60 : u === "s" ? 1 / 60 : 1); n++; if (m >= 1) treinos.push({ d: ini.slice(0, 10), t: at(l, "workoutActivityType").replace("HKWorkoutActivityType", ""), m: r(m) }); } }
  };
  // soma intervalos sem contar duas vezes o que relógio e telefone gravaram juntos
  const uniao = l => { let t = 0, f = -Infinity; for (const [a, b] of [...l].sort((x, y) => x[0] - y[0])) { if (b <= f) continue; t += b - Math.max(a, f); f = b; } return t / 6e4; };
  let resto = ""; return {
    texto(t) { const p = (resto + t).split("\n"); resto = p.pop(); for (const l of p) linha(l); }, get lidos() { return n; },
    fim() {
      if (resto) linha(resto); const out = {}, m = x => out[x] ??= {};
      for (const [x, o] of Object.entries(dias)) { const y = m(x); for (const [k, f] of Object.entries(o.s)) { const v = Math.max(...Object.values(f)); if (v > 0) y[k] = r(v, k === "km" ? 1 : 0); } for (const [k, [s, c]] of Object.entries(o.a)) y[k] = r(s / c, k === "resp" ? 1 : 0); for (const [k, [v]] of Object.entries(o.u)) y[k] = r(v, k === "peso" || k === "vo2" ? 1 : 0); if (o.p) y.empe = o.p.size; }
      const por = (l, f) => l.reduce((g, x) => ((g[f(x)] ??= []).push(x), g), {});
      for (const [x, l] of Object.entries(por(sono, x => x[4] >= 18 ? mais(x[3], 1) : x[3]))) { const y = m(x), t = uniao(l); if (t >= 30) y.sono = r(Math.min(t, 1080)); for (const [k, e] of [["prof", "Deep"], ["rem", "REM"]]) { const q = uniao(l.filter(z => z[2] === e)); if (q) y[k] = r(q); } }
      for (const [x, l] of Object.entries(por(calma, x => x[2]))) { const q = uniao(l); if (q >= .5) m(x).atencao = Math.max(1, r(q)); }
      for (const [x, l] of Object.entries(por(treinos, x => x.d))) m(x).treinos = l.slice(0, 6).map(({ t, m }) => [t, m]);
      for (const { d: x, t } of ev) (m(x).evc ??= []).includes(t) || m(x).evc.push(t);
      return { dias: out, ciclos: ciclos(fluxo), sintomas: [...sint.values()], lidos: n };
    }
  };
}
/** junta dias de fluxo em menstruações; até 2 dias sem registro no meio contam como a mesma */
export function ciclos(f) {
  const l = []; for (const x of Object.keys(f).sort()) { const u = l[l.length - 1]; if (u && dist(u.fim, x) <= 3) { u.fim = x; u.v.push(f[x]); } else l.push({ inicio: x, fim: x, v: [f[x]] }); }
  const O = ["Leve", "Moderado", "Intenso"]; return l.map(({ inicio, fim, v }) => { const c = O.map(o => v.filter(x => x === o).length), t = Math.max(...c); return { inicio, fim, fluxo: t ? O[c.lastIndexOf(t)] : null }; });
}
/** só o que ainda não está registrado, com 3 dias de tolerância */
export const novosCiclos = (novos, D) => novos.filter(c => !D.some(x => Math.abs(dist(x.inicio, c.inicio)) <= 3 || (x.fim && c.inicio >= x.inicio && c.inicio <= x.fim)));
const media = l => l.length ? l.reduce((a, b) => a + b, 0) / l.length : null;
export function serie(D, k, hoje, n = 14) { const g = Object.fromEntries(D.map(x => [x.data, x.m?.[k]])); return Array.from({ length: n }, (_, i) => { const x = mais(hoje, i - n + 1); return { d: x, v: typeof g[x] === "number" ? g[x] : null }; }); }
/** média dos últimos 7 dias completos contra os 28 anteriores */
export function compara(D, k, hoje) { const s = serie(D, k, hoje, 36).slice(0, 35).map(x => x.v), v = l => l.filter(x => x != null), b = v(s.slice(0, 28)), a = v(s.slice(28)); return { sem: a.length >= 3 ? media(a) : null, antes: b.length >= 7 ? media(b) : null, dif: a.length >= 3 && b.length >= 7 && media(b) ? (media(a) / media(b) - 1) * 100 : null }; }
export const hm = m => m == null ? "" : `${Math.floor(m / 60)}h${String(Math.round(m % 60)).padStart(2, "0")}`;
/** frases de cuidado, sempre comparando a pessoa com ela mesma; não é diagnóstico */
export function leituras(D, hoje) {
  const o = [], c = k => compara(D, k, hoje), so = c("sono"), fc = c("fc"), vf = c("vfc"), pa = c("passos"), at7 = serie(D, "atencao", hoje, 7).filter(x => x.v).length, ev = D.filter(x => x.data > mais(hoje, -30) && x.m?.evc?.length);
  if (ev.length) o.push({ k: "evc", t: "O relógio registrou aviso de ritmo ou frequência cardíaca nos últimos 30 dias.", a: "Mostre o registro do app Saúde a um médico, mesmo sem sentir nada." });
  if (so.sem != null && so.sem < 390) o.push({ k: "sono", t: `Você dormiu ${hm(so.sem)} por noite na última semana.`, a: "Tente deitar 30 minutos mais cedo hoje." }); else if (so.dif != null && so.dif < -10) o.push({ k: "sono", t: `Seu sono caiu para ${hm(so.sem)}, contra ${hm(so.antes)} antes.`, a: "Proteja o horário de deitar nesta semana." });
  if (fc.dif != null && fc.sem - fc.antes >= 5) o.push({ k: "fc", t: `Seu coração em repouso está ${Math.round(fc.sem - fc.antes)} batimentos acima do seu normal.`, a: "Cansaço, febre, estresse e álcool podem mexer nisso. Pegue leve e, se continuar ou vier com sintomas, procure atendimento." });
  else if (vf.dif != null && vf.dif <= -20) o.push({ k: "vfc", t: "Sua variabilidade cardíaca está abaixo do seu normal.", a: "Pode ser sinal de cansaço. Prefira um dia leve e durma mais cedo." });
  if (pa.dif != null && pa.dif <= -25) o.push({ k: "passos", t: `Você andou ${Math.round(-pa.dif)}% menos nesta semana.`, a: "Uma caminhada de 10 minutos já ajuda a retomar." });
  if (D.some(x => x.m?.atencao) && !at7) o.push({ k: "atencao", t: "Nenhum minuto de atenção plena em 7 dias.", a: "Respire por 2 minutos agora." }); return o;
}
export const TREINO = { Walking: "Caminhada", Running: "Corrida", Cycling: "Bicicleta", Yoga: "Ioga", Pilates: "Pilates", Swimming: "Natação", Dance: "Dança", CardioDance: "Dança", FunctionalStrengthTraining: "Treino funcional", TraditionalStrengthTraining: "Musculação", CoreTraining: "Abdômen", HighIntensityIntervalTraining: "Intervalado", Elliptical: "Elíptico", StairClimbing: "Escada", Hiking: "Trilha", MindAndBody: "Corpo e mente", Flexibility: "Alongamento", Cooldown: "Desaquecimento", Other: "Outro" };
