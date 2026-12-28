// Alarmes, dicas de leitura e curiosidades. Usado na tela e no servidor de avisos.
export const EXTRAS = {
  agua: { on: 1, ini: "08:00", fim: "20:00", cada: 120, uteis: 0 },
  levantar: { on: 1, ini: "09:00", fim: "18:00", cada: 60, uteis: 1 },
  alongar: { on: 1, ini: "10:30", fim: "17:30", cada: 180, uteis: 1 },
  noticias: { on: 1, hora: "08:00", cidade: "Belo Horizonte", estado: "Minas Gerais" },
  curiosidade: { on: 1, hora: "16:00" }, leitura: { on: 1 }, pausa: ""
};
export const ALARMES = {
  agua: ["Beber água", ["Um copo de água agora.", "Pausa para beber água.", "Encha o copo e beba com calma."]],
  levantar: ["Levantar da estação", ["Levante e caminhe por dois minutos.", "Saia da cadeira: vá até a janela e volte.", "Fique de pé e dê uma volta curta."]],
  alongar: ["Alongar", ["Solte os ombros e gire o pescoço devagar.", "Estique os braços acima da cabeça por 20 segundos.", "Abra e feche as mãos e alongue os punhos.", "Alongue as costas: mãos na cintura e peito aberto."]]
};
const m = s => +s.slice(0, 2) * 60 + +s.slice(3, 5);
/** Horários de um alarme no dia, em minutos */
export const horarios = a => { const l = []; if (!a?.on || !(a.cada >= 15)) return l; for (let x = m(a.ini); x <= m(a.fim); x += +a.cada) l.push(x); return l; };
export function dicaLeitura(livros, n) {
  const lendo = livros.filter(l => l.s === "Lendo"), tenho = livros.filter(l => l.s !== "Pausado"); if (!tenho.length) return null;
  const L = lendo.length && n % 2 === 0 ? lendo : tenho, l = L[Math.floor(n / (L === lendo ? 2 : 1)) % L.length], de = l.a ? `, de ${l.a}` : "";
  if (l.n && n % 3 === 0) return { livro: l.t, texto: `Você anotou em "${l.t}": ${l.n}` };
  return { livro: l.t, texto: l.s === "Lendo" ? `Continue "${l.t}"${de}: dez páginas bastam hoje.` : l.s === "Lido" ? `Reabra "${l.t}"${de} e procure um trecho que vale reler.` : `Que tal começar "${l.t}"${de}? Leia só as cinco primeiras páginas.` };
}
export const CURIOSIDADES = [
"O coração de um polvo bombeia sangue azul: a cor vem do cobre que transporta o oxigênio. E ele tem três corações.",
"Mel bem fechado pode durar anos sem estragar, porque tem pouca água e é ácido.",
"Um dia em Vênus dura mais do que um ano em Vênus: o planeta gira muito devagar sobre si mesmo.",
"Do ponto de vista da botânica, a banana é uma baga, e o morango não é.",
"A Torre Eiffel fica alguns centímetros mais alta no verão, porque o metal se dilata com o calor.",
"O Brasil faz fronteira com quase todos os países da América do Sul. As exceções são Chile e Equador.",
"Belo Horizonte foi uma das primeiras capitais planejadas do Brasil, inaugurada em 12 de dezembro de 1897.",
"O Conjunto Moderno da Pampulha, em Belo Horizonte, é Patrimônio Mundial da Unesco desde 2016.",
"A luz do Sol leva cerca de oito minutos para chegar à Terra.",
"Os golfinhos dormem com metade do cérebro de cada vez, para continuar subindo para respirar.",
"O osso mais longo do corpo humano é o fêmur, e o menor fica dentro do ouvido.",
"A Grande Muralha da China não é visível a olho nu da Lua.",
"Tubarões existem há mais tempo do que as árvores.",
"O nome Brasil é ligado ao pau-brasil, árvore de onde se tirava um corante vermelho.",
"O Aleijadinho, mestre do barroco mineiro, esculpiu os doze profetas de Congonhas já doente e com idade avançada.",
"Bebês nascem com perto de 300 ossos. Vários se unem, e o adulto fica com 206.",
"O ponto de exclamação chegou às máquinas de escrever comuns só na segunda metade do século XX.",
"A biblioteca do Congresso, em Washington, está entre as maiores do mundo, com mais de 170 milhões de itens.",
"As impressões digitais dos coalas são tão parecidas com as humanas que podem confundir até especialistas.",
"Um raio pode aquecer o ar a cerca de 30 mil graus, mais do que a superfície do Sol.",
"Machado de Assis foi o primeiro presidente da Academia Brasileira de Letras, fundada em 1897.",
"O café é uma fruta: o grão que torramos é a semente.",
"As vacas têm um único estômago, dividido em quatro partes.",
"O Rio Amazonas despeja no oceano cerca de um quinto de toda a água doce que os rios levam ao mar.",
"Corujas não movem os olhos nas órbitas, por isso giram tanto o pescoço.",
"O xadrez tem mais partidas possíveis do que átomos no universo observável, segundo a estimativa de Claude Shannon.",
"Santos Dumont usou relógio de pulso para voar com as mãos livres e ajudou a popularizar a peça.",
"A Antártida é o maior deserto do planeta, porque quase não chove nem neva lá.",
"Formigas não têm pulmões: respiram por pequenas aberturas no corpo.",
"O pão de queijo ganhou força em Minas com o polvilho de mandioca, já que o trigo era raro na região.",
"O som não se propaga no vácuo, então as explosões no espaço são silenciosas.",
"A palavra saudade vem do latim solitate, que quer dizer solidão.",
"O papel moeda surgiu na China, séculos antes de chegar à Europa.",
"Camelos guardam gordura nas corcovas, e não água.",
"Carolina Maria de Jesus escreveu Quarto de Despejo em cadernos que encontrava no lixo. O livro foi traduzido para mais de dez línguas.",
"O Monte Everest continua crescendo alguns milímetros por ano.",
"A lua se afasta da Terra cerca de 3,8 centímetros por ano.",
"Girafas e humanos têm o mesmo número de vértebras no pescoço: sete.",
"O primeiro filme exibido ao público pelos irmãos Lumière em Paris foi em 28 de dezembro de 1895.",
"O cheiro de terra molhada tem nome: petricor.",
"A Inconfidência Mineira escolheu como lema uma frase adaptada de Virgílio: Libertas quae sera tamen.",
"Abelhas comunicam a direção e a distância das flores por meio de uma dança.",
"O teclado QWERTY nasceu no século XIX, nas primeiras máquinas de escrever comerciais.",
"Plutão foi reclassificado como planeta anão em 2006.",
"O nome da cor laranja veio da fruta, e não o contrário.",
"O sangue representa cerca de 7% do peso do corpo humano.",
"Guimarães Rosa era médico e diplomata, e falava vários idiomas.",
"O maior ser vivo conhecido em área é um fungo, em uma floresta do Oregon, nos Estados Unidos.",
"A invenção do cinto de três pontos, em 1959, teve a patente liberada pela Volvo para todos os fabricantes.",
"Flamingos nascem cinzentos. O rosa vem dos pigmentos do que eles comem."
];
