// Filtro das notícias por tema: tira o que é de outra cidade ou estado, de fora do país, repetido, sensacionalista ou sem assunto.
const EST = "Acre|Alagoas|Amapá|Amazonas|Bahia|Ceará|Distrito Federal|Espírito Santo|Goiás|Maranhão|Mato Grosso do Sul|Mato Grosso|Pará|Paraíba|Paraná|Pernambuco|Piauí|Rio de Janeiro|Rio Grande do Norte|Rio Grande do Sul|Rondônia|Roraima|Santa Catarina|São Paulo|Sergipe|Tocantins".split("|");
const UF = "AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO", UFN = { "Minas Gerais": "MG" };
const CAP = "Aracaju|Belém|Boa Vista|Brasília|Campo Grande|Cuiabá|Curitiba|Florianópolis|Fortaleza|Goiânia|João Pessoa|Macapá|Maceió|Manaus|Palmas|Porto Alegre|Porto Velho|Recife|Rio Branco|Salvador|São Luís|Teresina".split("|");
const FORA = /\b(TVI|SIC Notícias|Expresso|Observador|Jornal de Notícias|PÚBLICO|Imagens de Marca|Angola|Moçambique|Lisboa|Portugal|rondonienses?|paulistas?|cariocas?|gaúch[oa]s?|baian[oa]s?|cearenses?|paranaenses?|catarinenses?|goian[oa]s?|capixabas?|pernambucan[oa]s?)\b/;
const RUIM = /viol[eê]n|estupr|assassin|feminic|esfaque|\bmort[oe]s?\b|cad[aá]ver|bumbum|ex-BBB|nudes?|polêmic|\bpres[oa]s?\b|pris[ãa]o|\bprende|mandados?\b|Quina \d|Mega-Sena|espionagem|vagas? .*aprendiz/i;
const tem = (t, l) => l.some(x => new RegExp(`(^|[^\\p{L}])${x}($|[^\\p{L}])`, "u").test(t));
/** aqui = [cidade, estado, cidades vizinhas...]; lugares = municípios de outros estados */
export function deFora(i, aqui, lugares) {
  const t = i.t, f = i.f || ""; if (t.length < 25 || RUIM.test(t)) return true;
  if (tem(t + " " + f, aqui)) return false;
  if (/^(Prefeitura|Câmara|Governo|Secretaria|Assembleia|Agência [A-ZÀ-Ý]\S+ de Not|Portal da Prefeitura)/.test(f) && !/Governo (Federal|do Brasil)/.test(f)) return true;
  if (tem(t, EST.filter(e => !aqui.includes(e))) || tem(t, CAP.filter(c => !aqui.includes(c))) || new RegExp(`(\\(|/|-|\\bno |\\bem )(${UF})\\b`).test(t) || FORA.test(t) || FORA.test(f)) return true;
  if (/\b(Prefeitura|Prefeito|Prefeita|Câmara|Procon Móvel|Hospital Municipal|vereador)/i.test(t)) return true;
  // "em Botucatu", "de Ribeirão Preto": nome próprio depois de preposição, conferido na lista de municípios
  for (const m of t.matchAll(/(?:^|[^\p{L}])(?:em|de|do|da|no|na|para|chega a|ao|à)\s+(\p{Lu}[\p{L}'’-]*(?:\s+(?:(?:d[aeo]s?|e)\s+)?\p{Lu}[\p{L}'’-]*)*)/gu)) { const p = m[1].split(/\s+/); for (let k = 0; k < p.length; k++) if (!k || /^d[aeo]s?$/.test(p[k - 1])) for (let n = p.length; n > k; n--) if (lugares.has(p.slice(k, n).join(" "))) return true; }
  return false;
}
export const vizinhas = (cidade, estado) => [cidade, estado, ...(UFN[estado] ? [UFN[estado], "mineir[oa]s?"] : []), ...(cidade === "Belo Horizonte" ? ["BH", "PBH", "Grande BH", "Contagem", "Betim", "Nova Lima", "Sabará", "UFMG"] : [])].filter(Boolean);
