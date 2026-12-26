/**
 * ─────────────────────────────────────────────────────────────
 * 0. CONFIGURAÇÃO DE TEMPORADAS (2027: 1ª & 2ª TEMP + ARQUIVO 2026)
 * ─────────────────────────────────────────────────────────────
 */
const SEASON_CONFIG = {
  activeSeason: '2027-1',
  season2027StartDate: '2027-02-06',
  season2027SecondStartDate: '2027-07-24',
  seasons: [
    { id: '2027-1', label: '1ª Temp 2027', fullLabel: '1ª Temporada 2027 (06/02 a 17/07)', startDate: '2027-02-06', endDate: '2027-07-17', readOnly: false },
    { id: '2027-2', label: '2ª Temp 2027', fullLabel: '2ª Temporada 2027 (24/07 a 04/12)', startDate: '2027-07-24', endDate: '2027-12-04', readOnly: false },
    { id: '2026',   label: 'Arquivo 2026', fullLabel: 'Arquivo 2026 (Somente Leitura)',    startDate: '2026-01-01', endDate: '2027-02-05', readOnly: true }
  ]
};

const RANKING_GOALS = {
  prizeMin: 2000,
  specialEventMin: 5000,
  tieBreakers: [
    '1º Maior quantidade de visitas não adventistas',
    '2º Maior quantidade de direções de Escola Sabatina'
  ]
};

function getDefaultActiveSeason(todayISO = getLocalDateISO()) {
  return todayISO >= SEASON_CONFIG.season2027SecondStartDate ? '2027-2' : '2027-1';
}

function getSeasonMeta(seasonId) {
  return SEASON_CONFIG.seasons.find(s => s.id === seasonId) || SEASON_CONFIG.seasons[0];
}

function getActiveLaunchDateISO(todayISO = getLocalDateISO()) {
  return todayISO >= SEASON_CONFIG.season2027StartDate ? todayISO : SEASON_CONFIG.season2027StartDate;
}

/**
 * Formata pontuação com sinal explícito (+120, -75, 0).
 */
function formatSignedPoints(value) {
  const num = Number(value || 0);
  if (num > 0) return `+${num.toLocaleString('pt-BR')}`;
  if (num < 0) return `-${Math.abs(num).toLocaleString('pt-BR')}`;
  return '0';
}

/**
 * ─────────────────────────────────────────────────────────────
 * 1. BANCO DE PERGUNTAS, BÔNUS DE DEBATE E PENALIDADES (2027)
 * ─────────────────────────────────────────────────────────────
 */
const questions = [
  { id: "dirigir_es",              group: "Liderança",   category: "Liderança",        text: "Dirigir a Escola Sabatina",                                        value: 150 },
  { id: "visitas_nao_adventistas", group: "Missão",      category: "Missão Especial",  text: "Levar Visitas NÃO ADVENTISTAS (por pessoa)",                       value: 110 },
  { id: "passar_licao",            group: "Estudo",      category: "Estudo Diário",    text: "Passar a Lição da Escola Sabatina",                                value: 105 },
  { id: "livro_ano",               group: "Estudo",      category: "Estudo Profundo",  text: "Resumo Manuscrito do Livro do Ano (O Grande Conflito) + Explicação Oral para os professores", value: 100, noValue: -15, note: "Obrigatório em 2027: +100 pts se entregue para Felipe ou Fernanda · -15 pts se não entregar" },
  { id: "estudo_diario",           group: "Estudo",      category: "Devoção Diária",   text: "Estudou a Lição da Escola Sabatina e a Bíblia todos os dias da semana", value: 50, noValue: -15, note: "Compromisso básico: +50 pts se cumpriu · -15 pts se não estudou diariamente" },
  { id: "inovacao_sala",           group: "Liderança",   category: "Iniciativa",       text: "Trazer Inovações para a sala",                                     value: 100 },
  { id: "instrutor_biblico",       group: "Missão",      category: "Missão",           text: "Ser instrutor bíblico",                                            value: 90  },
  { id: "debate_mensal_bonus",     group: "Estudo",      category: "Debate",           text: "Apresentou o tema sorteado no Debate Mensal (Último Sábado) com base bíblica e fontes oficiais", value: 80, note: "Debate Mensal (último sábado do mês): leitura prévia da bibliografia e argumentos fundamentados" },
  { id: "quiz_1",                  group: "Missão",      category: "Competição",       text: "Ter ficado em primeiro lugar no quiz",                             value: 75,  exclusiveGroup: "quiz-podium" },
  { id: "redes_sociais",           group: "Missão",      category: "Engajamento",      text: "Participação Ativa nas Redes Sociais da Escola Sabatina (aparecer, falar, curtir, comentar, compartilhar)", value: 65 },
  { id: "trabalho_missionario",    group: "Comunidade",  category: "Serviço",          text: "Trabalho Missionário na semana",                                   value: 65  },
  { id: "pequenos_grupos",         group: "Comunidade",  category: "Comunidade",       text: "Participar de Pequenos Grupos",                                    value: 65, note: "por semana" },
  { id: "apontamentos_7me",        group: "Zelo",        category: "Assiduidade",      text: "Preencher os apontamentos no app 7me",                             value: 60, note: "por semana" },
  { id: "oferta_caixa_teen",       group: "Zelo",        category: "Generosidade",     text: "Oferta Caixa dos Adolescentes (5 reais por sábado)",               value: 60  },
  { id: "oferta_es",               group: "Zelo",        category: "Mordomia",         text: "Oferta Escola Sabatina",                                           value: 60  },
  { id: "pontualidade",            group: "Zelo",        category: "Pontualidade",     text: "Chegar no horário (até as 08:59h)",                                value: 55, noValue: -10, note: "ter entrado na sala dos adolescentes nesse horário (-10 pts se atrasar)" },
  { id: "quiz_2",                  group: "Missão",      category: "Competição",       text: "Ter ficado em segundo lugar no quiz",                              value: 50,  exclusiveGroup: "quiz-podium" },
  { id: "arrumar_sala",            group: "Zelo",        category: "Zelo",             text: "Arrumar a sala / cuidar da lousa",                                 value: 45  },
  { id: "carta_missionaria",       group: "Zelo",        category: "Espiritualidade",  text: "Passar a Carta Missionária",                                       value: 40  },
  { id: "quiz_3",                  group: "Missão",      category: "Competição",       text: "Ter ficado em terceiro lugar no quiz",                             value: 30,  exclusiveGroup: "quiz-podium" },
  { id: "auditoria_colegas",       group: "Comunidade",  category: "Auditoria",        text: "Conferiu as respostas dos colegas",                                value: 25, note: "fazer auditoria para ver se está tudo correto" },
  { id: "orar_publico",            group: "Missão",      category: "Missão real",      text: "Orar em Público",                                                  value: 20  },
  { id: "assinatura_licao",        group: "Zelo",        category: "Compromisso",      text: "Assinatura ativa da Lição Teen",                                   value: 5, noValue: -5, note: "Obrigatório todo sábado: +5 pts se tiver · -5 pts se não tiver" },

  // ─── PENALIDADES (PONTOS NEGATIVOS — TEMPORADA 2027) ───
  { id: "penalidade_debate",       group: "Penalidades", category: "Penalidade Grave", text: "Foi sorteado para o Debate Mensal (Último Sábado) e faltou ou veio sem estudo", value: -75, isPenalty: true, note: "Penalização por ausência ou falta de preparo no Debate Mensal" },
  { id: "penalidade_falta_es",     group: "Penalidades", category: "Penalidade",       text: "Faltou à Escola Sabatina sem justificativa",                       value: -50, isPenalty: true, note: "Desconto por ausência na classe no sábado" },
  { id: "penalidade_atraso",       group: "Penalidades", category: "Penalidade",       text: "Chegou atrasado ou não participou da discussão da sala",           value: -25, isPenalty: true, note: "Desconto por atraso relevante ou descompromisso na dinâmica" }
];

/**
 * Utilitários Oficiais de Data (Sem fuso UTC / sem gambiarra de timezone)
 */
function getLocalDateISO(d = new Date()) {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatDateBR(dateStr) {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
  return dateStr;
}

/**
 * Calcula o próximo sábado (ou sábado seguinte se hoje já for sábado,
 * pois o sorteio é feito no sábado anterior para o próximo encontro).
 */
function getNextSaturdayISO(fromDate = new Date()) {
  const base = new Date(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate());
  const dayOfWeek = base.getDay(); // 0 = Dom ... 6 = Sáb
  const daysUntilNextSat = dayOfWeek === 6 ? 7 : (6 - dayOfWeek);
  base.setDate(base.getDate() + daysUntilNextSat);
  return getLocalDateISO(base);
}

/**
 * Calcula o próximo "Último Sábado do Mês" (Debate Mensal 2027).
 * Antes de fevereiro/2027, aponta para o 1º Debate Mensal oficial: 2027-02-27.
 */
function getNextLastSaturdayOfMonthISO(fromDate = new Date()) {
  const base = new Date(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate());
  const getLastSat = (y, m) => {
    const lastDay = new Date(y, m + 1, 0);
    const offset = (lastDay.getDay() + 1) % 7;
    return new Date(y, m, lastDay.getDate() - offset);
  };

  let lastSat = getLastSat(base.getFullYear(), base.getMonth());
  if (getLocalDateISO(lastSat) < '2027-02-01') {
    return '2027-02-27';
  }
  if (base > lastSat) {
    lastSat = getLastSat(base.getFullYear(), base.getMonth() + 1);
  }
  return getLocalDateISO(lastSat);
}

/**
 * ─────────────────────────────────────────────────────────────
 * 2. CATÁLOGO OFICIAL DE DEBATES MENSAIS — 1º SEMESTRE 2027
 *    (Último Sábado do Mês · Grupo A: Defesa Bíblica & IASD
 *     vs. Grupo B: Oposição Cultural)
 * ─────────────────────────────────────────────────────────────
 */
const DEBATE_TOPICS = [
  {
    id: 'debate-2027-02-sexualidade',
    date: '2027-02-27',
    monthLabel: 'Fevereiro 2027',
    title: 'Sexualidade, Identidade e Homossexualidade',
    category: 'Identidade & Graça',
    guidingQuestion: 'Como manter firmeza nos princípios bíblicos sobre sexualidade e, ao mesmo tempo, amar e respeitar pessoas homossexuais como Jesus faria?',
    defenseBrief: 'Mostrar que a Bíblia define a sexualidade como dom divino no casamento entre homem e mulher, mas afirma o valor infinito de cada ser humano e condena o ódio ou a exclusão.',
    oppositionBrief: 'Trazer argumentos comuns entre jovens: "amor é amor", "a Bíblia é antiga", "quem discorda tem preconceito" ou "não dá para mudar o que a pessoa sente".',
    sources: {
      bible: [
        'Gn 1:27; 2:24 (plano original da criação)',
        'Rm 1:26-27',
        '1Co 6:9-11 (transformação em Cristo)',
        'Jo 8:1-11 (graça e verdade)',
        'Ef 4:15 (falar a verdade em amor)'
      ],
      egw: [
        { label: 'O Lar Adventista, Cap. 18 — "Deveres e privilégios dos cônjuges" (Centro White PDF)', url: 'https://cdn.centrowhite.org.br/home/uploads/2022/11/O-Lar-Adventista.pdf' }
      ],
      church: [
        { label: 'Manual da Igreja (2025), Cap. 13 — Casamento, Divórcio e Novo Casamento (PDF)', url: 'https://escolasabatinaonline.com.br/assets/docs/manual_da_igreja2025.pdf' },
        { label: 'IASD — Declaração Oficial sobre Sexualidade', url: 'https://www.adventistas.org/pt/comunicacao/sexualidade/' },
        { label: 'IASD — Documentos e Declarações Oficiais', url: 'https://institucional.adventistas.org/pt/documentos-e-declaracoes-oficiais/' }
      ],
      science: [],
      videos: [
        { label: 'Leandro Quadros / Rede Novo Tempo (5m56s) — O que a Bíblia ensina sobre homossexualidade?', url: 'https://www.youtube.com/watch?v=X1NU2Cysu04' }
      ]
    }
  },
  {
    id: 'debate-2027-03-pornografia',
    date: '2027-03-27',
    monthLabel: 'Março 2027',
    title: 'Pornografia, Dopamina e Pureza da Mente',
    category: 'Pureza & Neurociência',
    guidingQuestion: 'Se a pornografia é gratuita, privada e "não machuca ninguém", por que a Bíblia e a neurociência alertam que ela destrói a mente e os relacionamentos?',
    defenseBrief: 'Provar pela Bíblia e pela neurociência que a pornografia sequestra o circuito de dopamina, gera tolerância e vergonha tóxica, distorce o amor real e fere a pureza mental.',
    oppositionBrief: 'Trazer argumentos comuns: "todo adolescente vê", "alivia o estresse", "é só na tela, não traí ninguém" ou "eu paro quando quiser".',
    sources: {
      bible: [
        'Jó 31:1 (aliança com os olhos)',
        'Sl 101:3',
        'Mt 5:27-28 (pureza nos pensamentos)',
        'Rm 12:2 (renovação da mente)',
        'Fp 4:8',
        '2Tm 2:22 (fugir das paixões)'
      ],
      egw: [
        { label: 'Mensagens aos Jovens, Cap. 20 — "Resistindo à tentação" (Centro White PDF)', url: 'https://cdn.centrowhite.org.br/home/uploads/2022/11/Mensagens-aos-Jovens.pdf' }
      ],
      church: [
        { label: 'Manual da Igreja (2025), Cap. 12 — Normas de Vida Cristã (PDF)', url: 'https://escolasabatinaonline.com.br/assets/docs/manual_da_igreja2025.pdf' },
        { label: 'Protegendo nossas mentes — Notícias Adventistas / Quebrando o Silêncio', url: 'https://noticias.adventistas.org/pt/protegendo-nossas-mentes/' }
      ],
      science: [
        { label: 'Revista Saúde Coletiva — Impacto da pornografia na formação neurológica dos adolescentes', url: 'https://revistasaudecoletiva.com.br/index.php/saudecoletiva/article/view/3888/5461' }
      ],
      videos: [
        { label: 'Diego Falco (15m57s) — Vício em Pornografia: Como Vencer?', url: 'https://www.youtube.com/watch?v=nAHCRT74scc' }
      ]
    }
  },
  {
    id: 'debate-2027-04-namoro',
    date: '2027-04-24',
    monthLabel: 'Abril 2027',
    title: 'Namoro Cristão e Sexo Fora do Casamento',
    category: 'Relacionamentos',
    guidingQuestion: 'Esperar até o casamento é atraso ou proteção? Onde começam e onde terminam os limites de um namoro cristão saudável?',
    defenseBrief: 'Mostrar que o namoro cristão tem propósito (conhecer para casar), protege o coração de vínculos precoces, evita riscos físicos/emocionais e honra a Deus no corpo.',
    oppositionBrief: 'Trazer argumentos comuns: "precisa testar antes de casar", "se os dois se amam, não tem problema", "ficar sem compromisso é mais livre" ou "ninguém espera hoje".',
    sources: {
      bible: [
        '1Co 6:18-20 (templo do Espírito)',
        '2Co 6:14 (jugo desigual)',
        '1Ts 4:3-7 (santificação)',
        'Hb 13:4 (honra ao casamento)',
        'Pv 4:23',
        'Ct 8:4'
      ],
      egw: [
        { label: 'Mensagens aos Jovens, Cap. 149 — "O que evitar no namoro" (Centro White PDF)', url: 'https://cdn.centrowhite.org.br/home/uploads/2022/11/Mensagens-aos-Jovens.pdf' }
      ],
      church: [
        { label: 'Manual da Igreja (2025), Cap. 13 — Casamento, Divórcio e Novo Casamento (PDF)', url: 'https://escolasabatinaonline.com.br/assets/docs/manual_da_igreja2025.pdf' },
        { label: 'IASD — Declaração Oficial sobre Sexualidade', url: 'https://www.adventistas.org/pt/comunicacao/sexualidade/' }
      ],
      science: [
        { label: 'Guia SBP — Prevenção da Gravidez na Adolescência (PDF)', url: 'https://www.sbp.com.br/fileadmin/user_upload/Adolescencia_-_21621c-GPA_-_Prevencao_Gravidez_Adolescencia.pdf' }
      ],
      videos: [
        { label: 'Pr. Arilton Oliveira (20m38s) — Namoro Cristão', url: 'https://www.youtube.com/watch?v=xQ1_cwz7afk' }
      ]
    }
  },
  {
    id: 'debate-2027-05-drogas-vape',
    date: '2027-05-29',
    monthLabel: 'Maio 2027',
    title: 'Drogas, Álcool e Cigarro Eletrônico (Vape)',
    category: 'Temperança & Saúde',
    guidingQuestion: '"Só uma tragada no vape" ou "um gole na festa" faz mal de verdade? Por que a temperança adventista defende abstinência total?',
    defenseBrief: 'Mostrar que o corpo é templo de Deus, que o cérebro adolescente é muito mais vulnerável à dependência química e que a verdadeira liberdade é não ser escravo de substâncias.',
    oppositionBrief: 'Trazer argumentos comuns: "vape é só vapor com sabor", "Jesus transformou água em vinho", "beber socialmente não vicia" ou "não quero ficar de fora da turma".',
    sources: {
      bible: [
        'Dn 1:8 (propósito firme)',
        'Pv 20:1; 23:29-35 (efeitos do álcool)',
        '1Co 3:16-17; 6:19-20',
        'Ef 5:18 (encher-se do Espírito)',
        '1Pe 5:8 (sobriedade)'
      ],
      egw: [
        { label: 'A Ciência do Bom Viver, Cap. 26 — "Estimulantes e narcóticos" (Centro White PDF)', url: 'https://cdn.centrowhite.org.br/home/uploads/2022/11/A-Ciencia-do-Bom-Viver.pdf' }
      ],
      church: [
        { label: 'Manual da Igreja (2025), Cap. 12 — Normas de Vida Cristã (PDF)', url: 'https://escolasabatinaonline.com.br/assets/docs/manual_da_igreja2025.pdf' },
        { label: 'IASD — Estilo de Vida e Conduta Cristã', url: 'https://institucional.adventistas.org/pt/documentos/estilo-de-vida-e-conduta-crista/' }
      ],
      science: [
        { label: 'SMS-SP / INCA / Anvisa — 5 malefícios do cigarro eletrônico', url: 'https://prefeitura.sp.gov.br/web/saude/w/noticias/324412' }
      ],
      videos: [
        { label: 'Dr. Drauzio Varella (6m13s) — Como surge uma dependência química?', url: 'https://www.youtube.com/watch?v=95-fX_4L6iU' }
      ]
    }
  },
  {
    id: 'debate-2027-06-temperanca',
    date: '2027-06-26',
    monthLabel: 'Junho 2027',
    title: 'Temperança, Alimentação e Estilo de Vida',
    category: 'Reforma de Saúde',
    guidingQuestion: 'Deus realmente se importa com o que eu como e bebo? Como equilibrar a reforma de saúde adventista sem cair no fanatismo nem no descuido?',
    defenseBrief: 'Mostrar que a alimentação afeta diretamente a clareza mental, a disposição e a vida espiritual; defender escolhas limpas, redução de ultraprocessados e equilíbrio diário.',
    oppositionBrief: 'Trazer argumentos comuns: "Levítico 11 era só para judeus", "o que contamina é o que sai da boca", "fast-food e energético todo dia não dá nada enquanto sou jovem".',
    sources: {
      bible: [
        'Gn 1:29 (dieta original)',
        'Lv 11:1-47 (animais limpos e imundos)',
        'Dn 1:8-20 (teste alimentar)',
        '1Co 9:25-27; 10:31 (fazer tudo para glória de Deus)',
        '3Jo 1:2'
      ],
      egw: [
        { label: 'A Ciência do Bom Viver, Cap. 24 — "A carne como alimento" (Centro White PDF)', url: 'https://cdn.centrowhite.org.br/home/uploads/2022/11/A-Ciencia-do-Bom-Viver.pdf' }
      ],
      church: [
        { label: 'Manual da Igreja (2025), Cap. 12 — Normas de Vida Cristã (PDF)', url: 'https://escolasabatinaonline.com.br/assets/docs/manual_da_igreja2025.pdf' },
        { label: 'IASD — Crença Fundamental nº 22: Conduta Cristã', url: 'https://institucional.adventistas.org/pt/nossas-crencas/22-conduta-crista/' }
      ],
      science: [
        { label: 'Secretaria de Saúde DF / Guia Alimentar MS — Alimentos ultraprocessados', url: 'https://www.saude.df.gov.br/w/alimentos-ultraprocessados-est%C3%A3o-entre-os-mais-consumidos-pelos-brasileiros' }
      ],
      videos: [
        { label: 'Dr. Drauzio Varella (8m05s) — Quais alimentos são inflamatórios e anti-inflamatórios?', url: 'https://www.youtube.com/watch?v=PBiL9_S2g9k' }
      ]
    }
  }
];

/**
 * Roteiro Oficial em Sala — Debate Mensal (25 minutos totais)
 */
const DEBATE_SCRIPT_STEPS = [
  {
    step: 1,
    title: 'Abertura',
    duration: '3 min',
    description: 'Oração inicial, leitura da pergunta norteadora e revisão dos combinados de respeito e escuta ativa.'
  },
  {
    step: 2,
    title: 'Exposição Inicial',
    duration: '8 min',
    description: 'Grupo B apresenta os desafios/argumentos culturais (4 min) e Grupo A responde com base bíblica, EGW, IASD e ciência (4 min).'
  },
  {
    step: 3,
    title: 'Tréplica e Perguntas da Sala',
    duration: '9 min',
    description: 'Rodada de tréplicas entre os grupos e perguntas abertas dos demais adolescentes com mediação dos professores.'
  },
  {
    step: 4,
    title: 'Fechamento Pastoral',
    duration: '5 min',
    description: 'Síntese bíblica final dos professores, apelo prático para a semana e oração de encerramento.'
  }
];

/**
 * ─────────────────────────────────────────────────────────────
 * 3. LISTA OFICIAL DE ADOLESCENTES PRÉ-CADASTRADOS (SEM DIGITAÇÃO)
 * ─────────────────────────────────────────────────────────────
 */
const REGISTERED_TEENS = [
  { name: "Alex",     initial: "AL" },
  { name: "Arthur",   initial: "AR" },
  { name: "Gabriel",  initial: "GA" },
  { name: "Isaías",   initial: "IA" },
  { name: "Izaque",   initial: "IZ" },
  { name: "Jonas",    initial: "JO" },
  { name: "Josué",    initial: "JS" },
  { name: "Luiza",    initial: "LU" },
  { name: "Moisés",   initial: "MO" },
  { name: "Nicholas", initial: "NI" },
  { name: "Nycolas",  initial: "NY" },
  { name: "Victor",   initial: "VI" }
];

/**
 * ─────────────────────────────────────────────────────────────
 * 4. ARQUIVO HISTÓRICO OFICIAL — TEMPORADA 2026
 *    (Preservado para consulta somente leitura na aba "Arquivo 2026";
 *     a 1ª Temporada 2027 começa zerada em 06/02/2027 e a 2ª em 24/07/2027)
 * ─────────────────────────────────────────────────────────────
 */
const ARCHIVE_2026_SEED_RECORDS = [
  // ─── SÁBADO 26/09/2026 ───
  { id: 'rec_2609_jonas',   name: 'Jonas',    date: '2026-09-26', total: 390, answers: [] },
  { id: 'rec_2609_isac',    name: 'Isac',     date: '2026-09-26', total: 160, answers: [] },

  // ─── SÁBADO 19/09/2026 ───
  { id: 'rec_1909_jonas',   name: 'Jonas',    date: '2026-09-19', total: 465, answers: [] },

  // ─── SÁBADO 29/08/2026 ───
  { id: 'rec_2908_jonas',   name: 'Jonas',    date: '2026-08-29', total: 355, answers: [] },

  // ─── SÁBADO 22/08/2026 ───
  { id: 'rec_2208_jonas',   name: 'Jonas',    date: '2026-08-22', total: 290, answers: [] },

  // ─── SÁBADO 27/06/2026 ───
  { id: 'rec_2706_jonas',   name: 'Jonas',    date: '2026-06-27', total: 225, answers: [] },
  { id: 'rec_2706_luiza',   name: 'Luiza',    date: '2026-06-27', total: 135, answers: [] },

  // ─── SÁBADO 13/06/2026 ───
  { id: 'rec_1306_luiza',   name: 'Luiza',    date: '2026-06-13', total: 135, answers: [] },

  // ─── SÁBADO 06/06/2026 ───
  { id: 'rec_0606_luiza',   name: 'Luiza',    date: '2026-06-06', total: 135, answers: [] },

  // ─── SÁBADO 30/05/2026 ───
  { id: 'rec_3005_jonas',   name: 'Jonas',    date: '2026-05-30', total: 330, answers: [] },
  { id: 'rec_3005_luiza',   name: 'Luiza',    date: '2026-05-30', total: 295, answers: [] },
  { id: 'rec_3005_isac',    name: 'Isac',     date: '2026-05-30', total: 225, answers: [] },

  // ─── SÁBADO 16/05/2026 ───
  { id: 'rec_1605_jonas',   name: 'Jonas',    date: '2026-05-16', total: 330, answers: [] },
  { id: 'rec_1605_vitor',   name: 'Victor',   date: '2026-05-16', total: 130, answers: [] },

  // ─── SÁBADO 09/05/2026 ───
  { id: 'rec_0905_isac',    name: 'Isac',     date: '2026-05-09', total: 185, answers: [] },

  // ─── SÁBADO 02/05/2026 ───
  { id: 'rec_0205_jonas',   name: 'Jonas',    date: '2026-05-02', total: 350, answers: [] },
  { id: 'rec_0205_luiza',   name: 'Luiza',    date: '2026-05-02', total: 305, answers: [] },
  { id: 'rec_0205_vitor',   name: 'Victor',   date: '2026-05-02', total: 200, answers: [] },
  { id: 'rec_0205_isac',    name: 'Isac',     date: '2026-05-02', total: 110, answers: [] },

  // ─── SÁBADO 25/04/2026 ───
  { id: 'rec_2504_jonas',   name: 'Jonas',    date: '2026-04-25', total: 330, answers: [] },
  { id: 'rec_2504_vitor',   name: 'Victor',   date: '2026-04-25', total: 245, answers: [] },
  { id: 'rec_2504_luiza',   name: 'Luiza',    date: '2026-04-25', total: 155, answers: [] },
  { id: 'rec_2504_isac',    name: 'Isac',     date: '2026-04-25', total: 105, answers: [] },

  // ─── SÁBADO 18/04/2026 ───
  { id: 'rec_1804_isac',    name: 'Isac',     date: '2026-04-18', total: 110, answers: [] },

  // ─── SÁBADO 11/04/2026 ───
  { id: 'rec_1104_luiza',   name: 'Luiza',    date: '2026-04-11', total: 285, answers: [] },

  // ─── SÁBADO 04/04/2026 ───
  { id: 'rec_0404_luiza',   name: 'Luiza',    date: '2026-04-04', total: 270, answers: [] },

  // ─── SÁBADO 28/03/2026 ───
  { id: 'rec_2803_isac',    name: 'Isac',     date: '2026-03-28', total: 310, answers: [] },
  { id: 'rec_2803_vitor',   name: 'Victor',   date: '2026-03-28', total: 175, answers: [] },

  // ─── SÁBADO 21/03/2026 ───
  { id: 'rec_2103_luiza',   name: 'Luiza',    date: '2026-03-21', total: 85,  answers: [] },

  // ─── SÁBADO 14/03/2026 ───
  { id: 'rec_1403_gabriel', name: 'Gabriel',  date: '2026-03-14', total: 255, answers: [] },
  { id: 'rec_1403_vitor',   name: 'Victor',   date: '2026-03-14', total: 200, answers: [] },
  { id: 'rec_1403_jonas',   name: 'Jonas',    date: '2026-03-14', total: 185, answers: [] },
  { id: 'rec_1403_josue',   name: 'Josué',    date: '2026-03-14', total: 180, answers: [] },
  { id: 'rec_1403_luiza',   name: 'Luiza',    date: '2026-03-14', total: 115, answers: [] },
  { id: 'rec_1403_isac',    name: 'Isac',     date: '2026-03-14', total: 110, answers: [] },

  // ─── SÁBADO 07/03/2026 ───
  { id: 'rec_0703_vitor',   name: 'Victor',   date: '2026-03-07', total: 335, answers: [] },
  { id: 'rec_0703_isaias',  name: 'Isaías',   date: '2026-03-07', total: 285, answers: [] },
  { id: 'rec_0703_luiza',   name: 'Luiza',    date: '2026-03-07', total: 270, answers: [] },
  { id: 'rec_0703_gabriel', name: 'Gabriel',  date: '2026-03-07', total: 160, answers: [] },
  { id: 'rec_0703_isac',    name: 'Isac',     date: '2026-03-07', total: 130, answers: [] },
  { id: 'rec_0703_moises',  name: 'Moisés',   date: '2026-03-07', total: 115, answers: [] },

  // ─── SÁBADO 28/02/2026 ───
  { id: 'rec_2802_luiza',   name: 'Luiza',    date: '2026-02-28', total: 470, answers: [] },
  { id: 'rec_2802_vitor',   name: 'Victor',   date: '2026-02-28', total: 335, answers: [] },
  { id: 'rec_2802_josue',   name: 'Josué',    date: '2026-02-28', total: 290, answers: [] },
  { id: 'rec_2802_jonas',   name: 'Jonas',    date: '2026-02-28', total: 240, answers: [] },
  { id: 'rec_2802_isac',    name: 'Isac',     date: '2026-02-28', total: 130, answers: [] },

  // ─── SÁBADO 21/02/2026 ───
  { id: 'rec_2102_vitor',   name: 'Victor',   date: '2026-02-21', total: 280, answers: [] },
  { id: 'rec_2102_alex',    name: 'Alex',     date: '2026-02-21', total: 200, answers: [] },
  { id: 'rec_2102_izaque',  name: 'Izaque',   date: '2026-02-21', total: 180, answers: [] },
  { id: 'rec_2102_jonas',   name: 'Jonas',    date: '2026-02-21', total: 135, answers: [] },
  { id: 'rec_2102_isac',    name: 'Isac',     date: '2026-02-21', total: 130, answers: [] },
  { id: 'rec_2102_gabriel', name: 'Gabriel',  date: '2026-02-21', total: 115, answers: [] },
  { id: 'rec_2102_moises',  name: 'Moisés',   date: '2026-02-21', total: 70,  answers: [] },
  { id: 'rec_2102_nycolas', name: 'Nycolas',  date: '2026-02-21', total: 65,  answers: [] },
  { id: 'rec_2102_luiza',   name: 'Luiza',    date: '2026-02-21', total: 60,  answers: [] },
  { id: 'rec_2102_josue',   name: 'Josué',    date: '2026-02-21', total: 28,  answers: [] },

  // ─── SÁBADO 07/02/2026 ───
  { id: 'rec_0702_isac',    name: 'Isac',     date: '2026-02-07', total: 130, answers: [] },

  // ─── SÁBADO 31/01/2026 ───
  { id: 'rec_3101_izaque',  name: 'Izaque',   date: '2026-01-31', total: 175, answers: [] },
  { id: 'rec_3101_isac',    name: 'Isac',     date: '2026-01-31', total: 150, answers: [] },
  { id: 'rec_3101_moises',  name: 'Moisés',   date: '2026-01-31', total: 100, answers: [] },
  { id: 'rec_3101_vitor',   name: 'Victor',   date: '2026-01-31', total: 70,  answers: [] },
  { id: 'rec_3101_arthur',  name: 'Arthur',   date: '2026-01-31', total: 45,  answers: [] },
  { id: 'rec_3101_juan',    name: 'Juan',     date: '2026-01-31', total: 20,  answers: [] },

  // ─── SÁBADO 17/01/2026 ───
  { id: 'rec_1701_vitor',   name: 'Victor',   date: '2026-01-17', total: 115, answers: [] },
  { id: 'rec_1701_isac',    name: 'Isac',     date: '2026-01-17', total: 105, answers: [] },
  { id: 'rec_1701_alex',    name: 'Alex',     date: '2026-01-17', total: 70,  answers: [] },

  // ─── PONTUAÇÕES ANTERIORES ACUMULADAS (BASE DO DRIVE) ───
  { id: 'base_luiza',       name: 'Luiza',    date: '2026-02-14', total: 325,  answers: [] },
  { id: 'base_isac',        name: 'Isac',     date: '2026-02-14', total: 710,  answers: [] },
  { id: 'base_vitor',       name: 'Victor',   date: '2026-02-14', total: 585,  answers: [] },
  { id: 'base_jonas',       name: 'Jonas',    date: '2026-02-14', total: 240,  answers: [] }
];

// Alias mantido por compatibilidade com scripts/sync_supabase.js
const OFFICIAL_SEED_RECORDS = ARCHIVE_2026_SEED_RECORDS;
