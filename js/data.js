/**
 * ─────────────────────────────────────────────────────────────
 * 0. CONFIGURAÇÃO DE TEMPORADAS (2027: 1ª & 2ª TEMP NA UI)
 *    (Arquivo 2026 preservado apenas no código/GitHub e Supabase)
 * ─────────────────────────────────────────────────────────────
 */
const SEASON_CONFIG = {
  activeSeason: '2027-1',
  season2027StartDate: '2027-02-06',
  season2027SecondStartDate: '2027-07-24',
  seasons: [
    { id: '2027-1', label: '1ª Temp 2027', period: '06/02 a 17/07', fullLabel: '1ª Temporada 2027 (06/02 a 17/07)', startDate: '2027-02-06', endDate: '2027-07-17', readOnly: false },
    { id: '2027-2', label: '2ª Temp 2027', period: '24/07 a 04/12', fullLabel: '2ª Temporada 2027 (24/07 a 04/12)', startDate: '2027-07-24', endDate: '2027-12-04', readOnly: false }
  ]
};

const RANKING_GOALS = {
  prizeMin: 5000,
  specialEventMin: 10000,
  tieBreakers: [
    '1º Mais visitas não adventistas',
    '2º Mais direções de Escola Sabatina'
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
 * 1. SEÇÕES DO CHECKLIST & BANCO DE PERGUNTAS / PENALIDADES (2027)
 * ─────────────────────────────────────────────────────────────
 */
const QUESTION_SECTIONS = [
  { id: 'obrigatorios', title: '1. Obrigatórios do Sábado', subtitle: 'Cumpriu = ganha pontos · Não cumpriu = desconta automaticamente', tone: 'mandatory' },
  { id: 'lideranca',    title: '2. Liderança, Missão & Debate', subtitle: 'Atividades de maior peso (não fazer = 0 pts)', tone: 'highlight' },
  { id: 'rotina',       title: '3. Rotina Semanal & Sala', subtitle: 'Atividades do dia a dia (não fazer = 0 pts)', tone: 'routine' },
  { id: 'penalidades',  title: '4. Penalidades Diretas', subtitle: 'Marque "Aplicar" somente se ocorreu hoje', tone: 'penalty' }
];

const questions = [
  // ─── 1. OBRIGATÓRIOS DO SÁBADO ───
  { id: "livro_ano",               section: "obrigatorios", group: "Estudo",      category: "Estudo Profundo",  text: "Resumo do Livro do Ano (O Grande Conflito)",         value: 100, noValue: -15, note: "Restrição: resumo manuscrito (40–50 linhas) + explicação oral a Felipe/Fernanda. Digitado ou copiado não vale." },
  { id: "estudo_diario",           section: "obrigatorios", group: "Estudo",      category: "Devoção Diária",   text: "Estudo Diário (Lição + Bíblia os 7 dias)",           value: 50,  noValue: -15, note: "Restrição: Lição + Bíblia todos os 7 dias da semana. Ler tudo correndo na sexta à noite ou sábado de manhã não vale." },
  { id: "pontualidade",            section: "obrigatorios", group: "Zelo",        category: "Pontualidade",     text: "Pontualidade (dentro da sala até 08h59)",            value: 55,  noValue: -10, note: "Restrição: estar sentado dentro da sala até 08h59. Entre 09h00 e 09h10 (até 10 min) não aplica a penalidade de -25 pts; após 09h10 aplica -25 pts." },
  { id: "assinatura_licao",        section: "obrigatorios", group: "Zelo",        category: "Compromisso",      text: "Assinatura ativa da Lição Teen",                     value: 5,   noValue: -5,  note: "Restrição: ter assinatura ativa (física ou digital própria) da Lição Teen. Usar emprestada no sábado não conta." },

  // ─── 2. LIDERANÇA, MISSÃO & DEBATE ───
  { id: "dirigir_es",              section: "lideranca",    group: "Liderança",   category: "Liderança",        text: "Dirigir a Escola Sabatina",                          value: 150, note: "Restrição: planejar antes e conduzir toda a programação da classe. Improvisar na hora ou só anunciar hino não vale." },
  { id: "visitas_nao_adventistas", section: "lideranca",    group: "Missão",      category: "Missão Especial",  text: "Trazer visita NÃO adventista",                       value: 110, note: "Restrição: amigo NÃO adventista trazido por você e presente na sala. Visita já adventista ou de outra IASD não conta." },
  { id: "passar_licao",            section: "lideranca",    group: "Estudo",      category: "Estudo Diário",    text: "Passar a Lição da Escola Sabatina",                  value: 105, note: "Restrição: estudar a lição antes e conduzir a discussão bíblica na classe. Apenas ler perguntas sem preparo não vale." },
  { id: "inovacao_sala",           section: "lideranca",    group: "Liderança",   category: "Iniciativa",       text: "Inovação aplicada na sala",                          value: 100, note: "Restrição: ideia aprovada pela liderança e colocada em prática na sala. Apenas sugerir sem executar não conta." },
  { id: "instrutor_biblico",       section: "lideranca",    group: "Missão",      category: "Missão",           text: "Ser Instrutor Bíblico",                              value: 90,  note: "Restrição: dar estudo bíblico regular e estruturado a um interessado na semana. Conversa informal solta não conta." },
  { id: "debate_mensal_bonus",     section: "lideranca",    group: "Estudo",      category: "Debate",           text: "Debate Mensal (Último Sábado)",                      value: 95,  noValue: -75, optionalBlank: true, note: "Restrição: participação preparada com estudo prévio das fontes oficiais, argumentação bíblica e postura respeitosa. Deixe em branco nos sábados sem debate; no último sábado, marcar Não desconta -75 pts." },
  { id: "quiz_1",                  section: "lideranca",    group: "Missão",      category: "Competição",       text: "1º lugar no Quiz / Kahoot",                          value: 75,  exclusiveGroup: "quiz-podium", note: "Restrição: 1º lugar oficial no Quiz/Kahoot do sábado, sem cola nem ajuda externa. Apenas uma posição no pódio." },
  { id: "quiz_2",                  section: "lideranca",    group: "Missão",      category: "Competição",       text: "2º lugar no Quiz / Kahoot",                          value: 50,  exclusiveGroup: "quiz-podium", note: "Restrição: 2º lugar oficial no Quiz/Kahoot do sábado, sem cola nem ajuda externa. Apenas uma posição no pódio." },
  { id: "quiz_3",                  section: "lideranca",    group: "Missão",      category: "Competição",       text: "3º lugar no Quiz / Kahoot",                          value: 30,  exclusiveGroup: "quiz-podium", note: "Restrição: 3º lugar oficial no Quiz/Kahoot do sábado, sem cola nem ajuda externa. Apenas uma posição no pódio." },

  // ─── 3. ROTINA SEMANAL & SALA ───
  { id: "redes_sociais",           section: "rotina",       group: "Missão",      category: "Engajamento",      text: "Participação nas Redes Sociais da ES",               value: 65,  note: "Restrição: participar de verdade (aparecer/falar em vídeo ou curtir, comentar e compartilhar). Só curtir sem engajar não vale." },
  { id: "trabalho_missionario",    section: "rotina",       group: "Comunidade",  category: "Serviço",          text: "Trabalho Missionário na semana",                     value: 65,  note: "Restrição: ação missionária prática e intencional na semana (entregar folheto/livro, visita, ação social). Não vale só ir ao culto." },
  { id: "pequenos_grupos",         section: "rotina",       group: "Comunidade",  category: "Comunidade",       text: "Participar de Pequeno Grupo (PG)",                   value: 65,  note: "Restrição: participar efetivamente do Pequeno Grupo na semana (presencial ou online). Passar só no final não conta." },
  { id: "apontamentos_7me",        section: "rotina",       group: "Zelo",        category: "Assiduidade",      text: "Apontamentos no app 7me",                            value: 60,  note: "Restrição: preencher o apontamento semanal real no aplicativo 7me antes do fim do sábado. Deixar em branco não vale." },
  { id: "oferta_caixa_teen",       section: "rotina",       group: "Zelo",        category: "Generosidade",     text: "Oferta Caixa Teen (R$ 5)",                           value: 60,  note: "Restrição: contribuir com R$ 5 reais (ou mais) no caixa da sala dos adolescentes neste sábado." },
  { id: "oferta_es",               section: "rotina",       group: "Zelo",        category: "Mordomia",         text: "Oferta da Escola Sabatina",                          value: 60,  note: "Restrição: entregar oferta voluntária da Escola Sabatina neste sábado (no envelope, 7me ou oferta da classe)." },
  { id: "arrumar_sala",            section: "rotina",       group: "Zelo",        category: "Zelo",             text: "Arrumar a sala",                                     value: 45,  note: "Restrição: ajudar de verdade no final (cadeiras organizadas e lixo recolhido). Empurrar 1 cadeira e ir embora não conta." },
  { id: "carta_missionaria",       section: "rotina",       group: "Zelo",        category: "Espiritualidade",  text: "Passar a Carta Missionária",                         value: 40,  note: "Restrição: ler/apresentar o Informativo Mundial das Missões com clareza e preparo prévio na sala." },
  { id: "auditoria_colegas",       section: "rotina",       group: "Comunidade",  category: "Auditoria",        text: "Auditoria no App dos colegas",                       value: 25,  note: "Restrição: conferir com honestidade os lançamentos dos colegas no app e avisar a liderança se houver erro." },
  { id: "orar_publico",            section: "rotina",       group: "Missão",      category: "Missão real",      text: "Orar em público",                                    value: 20,  note: "Restrição: fazer oração em voz alta em qualquer lugar ou momento (sala, culto, PG, lar ou evento). Apenas acompanhar em silêncio não conta." },

  // ─── 4. PENALIDADES DIRETAS (PONTOS NEGATIVOS — TEMPORADA 2027) ───
  { id: "penalidade_falta_es",     section: "penalidades",  group: "Penalidades", category: "Penalidade",       text: "Faltou à Escola Sabatina sem justificativa",         value: -50, isPenalty: true, note: "Quando aplicar: faltou à Escola Sabatina sem aviso/justificativa válida enviada previamente aos líderes." },
  { id: "penalidade_atraso",       section: "penalidades",  group: "Penalidades", category: "Penalidade",       text: "Atraso após 09h10 (acima de 10 min) ou não participação na aula", value: -25, isPenalty: true, note: "Quando aplicar: entrar na sala após 09h10 (mais de 10 min de atraso), usar celular/conversa paralela ou recusar participar da aula. Quem chega entre 09h00 e 09h10 (até 10 min) não ganha nem perde." }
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
    guidingQuestion: 'A Bíblia realmente condena a homossexualidade ou isso é uma interpretação cultural antiga? O que define a sexualidade: o que a pessoa sente ou um padrão bíblico?',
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
    guidingQuestion: 'Se a pornografia é gratuita, privada e aparentemente não machuca ninguém, ela é um hábito inofensivo ou traz consequências reais para a mente e os relacionamentos?',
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
    guidingQuestion: '"Só uma tragada no vape" ou "beber socialmente" faz mal de verdade? Faz sentido defender abstinência total hoje ou moderação é suficiente?',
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
    guidingQuestion: 'Deus realmente se importa com o que se come e bebe hoje, ou as leis alimentares da Bíblia eram apenas para o povo de Israel? Cuidar do corpo é questão espiritual ou apenas escolha pessoal?',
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
 * Retorna automaticamente o próximo Debate Mensal com base na data local.
 * Se todas as 5 datas do semestre já passaram, retorna o último tema.
 */
function getUpcomingDebateTopic(todayISO = getLocalDateISO()) {
  return DEBATE_TOPICS.find(t => t.date >= todayISO) || DEBATE_TOPICS[DEBATE_TOPICS.length - 1];
}

/**
 * Roteiro Oficial em Sala — Debate Mensal (30 minutos · 09h30 às 10h00)
 */
const DEBATE_SCRIPT_STEPS = [
  {
    step: 1,
    title: 'Introdução e Regras',
    duration: '09h30–09h32 · 2 min',
    description: 'Apresentação rápida do tema, da pergunta norteadora e das regras de respeito.'
  },
  {
    step: 2,
    title: '1ª Fala · Grupo A (Defesa Bíblica / IASD)',
    duration: '09h32–09h37 · 5 min',
    description: 'Grupo A inicia expondo seus argumentos principais com base nas fontes oficiais.'
  },
  {
    step: 3,
    title: '1ª Fala · Grupo B (Objeções Culturais)',
    duration: '09h37–09h42 · 5 min',
    description: 'Grupo B apresenta seus contrapontos e argumentos da oposição.'
  },
  {
    step: 4,
    title: 'Réplica · Grupo A',
    duration: '09h42–09h47 · 5 min',
    description: 'Grupo A responde diretamente aos pontos levantados pelo Grupo B.'
  },
  {
    step: 5,
    title: 'Réplica · Grupo B',
    duration: '09h47–09h52 · 5 min',
    description: 'Grupo B responde à réplica e consolida seus argumentos finais.'
  },
  {
    step: 6,
    title: 'Perguntas Abertas, Discussão & Avaliadores',
    duration: '09h52–10h00 · 8 min',
    description: 'Perguntas livres da sala, participação de convidados/avaliadores de fora e fechamento.'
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
