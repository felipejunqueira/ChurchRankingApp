/**
 * ─────────────────────────────────────────────────────────────
 * SISTEMA DE DEBATE MENSAL (ÚLTIMO SÁBADO) — TEMPORADA 2027
 * Cronograma fixo automático · Divisão 50/50 de todos os presentes
 * Grupo A: Defesa Bíblica & IASD vs. Grupo B: Objeções Culturais
 * ─────────────────────────────────────────────────────────────
 */
const DebateUIState = {
  selectedDate: '',
  eligibleTeens: new Set()
};

const DEBATE_OUTCOME_DEFS = {
  present: {
    id: 'debate_mensal_bonus',
    category: 'Debate',
    text: 'Participou sério do Debate Mensal',
    legacyTexts: [
      'Apresentou o tema sorteado no Debate Mensal (Último Sábado) com base bíblica e fontes oficiais',
      'Apresentou o tema sorteado no Debate com base bíblica e fontes da igreja',
      'Apresentou o Debate Mensal preparado'
    ],
    value: 95,
    note: 'Participou sério no Debate Mensal (estudo prévio, argumentos e respeito)'
  },
  absent: {
    id: 'penalidade_debate',
    category: 'Penalidade Grave',
    text: 'Foi sorteado para o Debate Mensal (Último Sábado) e faltou ou veio sem estudo',
    legacyTexts: [
      'Foi sorteado para o Debate e faltou ou não trouxe o tema'
    ],
    value: -75
  }
};

function isSafeHttpUrl(url) {
  return typeof url === 'string' && /^https?:\/\//i.test(url.trim());
}

function getTodayISOForDebates() {
  if (typeof getLocalDateISO === 'function') {
    return getLocalDateISO();
  }
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatShortDateBR(dateISO) {
  if (!dateISO || typeof dateISO !== 'string') return '';
  const parts = dateISO.split('-');
  if (parts.length === 3) return `${parts[2]}/${parts[1]}`;
  return dateISO;
}

/**
 * Retorna o próximo debate oficial do calendário fixo (date >= hoje),
 * ou o último debate cadastrado caso todos já tenham passado.
 */
function getUpcomingDebateTopic(todayISO = getTodayISOForDebates()) {
  if (!Array.isArray(DEBATE_TOPICS) || DEBATE_TOPICS.length === 0) return null;
  const upcoming = DEBATE_TOPICS.find(t => t && t.date && t.date >= todayISO);
  return upcoming || DEBATE_TOPICS[DEBATE_TOPICS.length - 1];
}

function getDebateTopicByDate(dateISO) {
  if (!Array.isArray(DEBATE_TOPICS) || DEBATE_TOPICS.length === 0) return null;
  return DEBATE_TOPICS.find(t => t && t.date === dateISO) || getUpcomingDebateTopic();
}

function getDefaultDebateDateISO() {
  const upcoming = getUpcomingDebateTopic();
  if (upcoming && upcoming.date) return upcoming.date;
  return '2027-02-27';
}

function getDrawForDate(dateISO, draws) {
  const list = Array.isArray(draws) ? draws : DebateDB.getAll();
  return list.find(d => d && d.targetDate === dateISO) || null;
}

function getDrawButtonLabel(eligibleCount, hasExistingDraw) {
  if (eligibleCount < 2) {
    return 'Selecione ao menos 2 presentes';
  }
  const halfA = Math.ceil(eligibleCount / 2);
  const halfB = Math.floor(eligibleCount / 2);
  const prefix = hasExistingDraw ? 'Sortear Novamente' : 'Sortear Grupos';
  return `${prefix} (${halfA} vs ${halfB})`;
}

function countClickableSources(sources) {
  if (!sources || typeof sources !== 'object') return 0;
  const groups = [sources.bible, sources.egw, sources.church, sources.science, sources.videos];
  let count = 0;
  groups.forEach(list => {
    if (!Array.isArray(list)) return;
    list.forEach(item => {
      if (item && typeof item === 'object' && isSafeHttpUrl(item.url)) {
        count += 1;
      }
    });
  });
  return count;
}

function setupDebatesEventDelegation() {
  const tabEl = document.getElementById('tabDebates');
  if (!tabEl || tabEl.dataset.debateDelegated === '1') return;
  tabEl.dataset.debateDelegated = '1';

  tabEl.addEventListener('click', (event) => {
    const target = event.target instanceof Element
      ? event.target.closest('[data-debate-action]')
      : null;
    if (!target || !tabEl.contains(target)) return;

    const action = target.dataset.debateAction;
    if (action === 'select-date') {
      selectDebateDate(target.dataset.debateDate || '');
    } else if (action === 'run-draw') {
      runSaturdayDebateDraw();
    } else if (action === 'toggle-teen') {
      toggleEligibleTeen(target.dataset.teenName || '');
    } else if (action === 'select-all-teens') {
      selectAllEligibleTeens(true);
    } else if (action === 'clear-all-teens') {
      selectAllEligibleTeens(false);
    } else if (action === 'mark-outcome') {
      markDebateMemberOutcome(
        target.dataset.drawId || '',
        target.dataset.teenName || '',
        target.dataset.outcome || ''
      );
    } else if (action === 'copy-whatsapp') {
      copyDebateWhatsAppMessage(target.dataset.drawId || '');
    }
  });
}

function initDebateState() {
  if (!DebateUIState.selectedDate) {
    DebateUIState.selectedDate = getDefaultDebateDateISO();
  }
  if (DebateUIState.eligibleTeens.size === 0 && typeof REGISTERED_TEENS !== 'undefined') {
    REGISTERED_TEENS.forEach(t => DebateUIState.eligibleTeens.add(t.name));
  }
  setupDebatesEventDelegation();
}

function shuffleArrayCrypto(items) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    let rand = Math.random();
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      const buf = new Uint32Array(1);
      crypto.getRandomValues(buf);
      rand = buf[0] / 4294967296;
    }
    const j = Math.floor(rand * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Divide TODOS os adolescentes presentes em 2 grupos equilibrados (50/50),
 * alternando lados (Grupo A vs Grupo B) com base nos sorteios anteriores.
 */
function splitTeensBalancedFair(eligibleNames, pastDraws) {
  const sideStats = new Map();
  eligibleNames.forEach(name => {
    sideStats.set(name, { countA: 0, countB: 0 });
  });

  (pastDraws || []).forEach(draw => {
    (draw.defenseGroup || []).forEach(name => {
      if (sideStats.has(name)) sideStats.get(name).countA += 1;
    });
    (draw.oppositionGroup || []).forEach(name => {
      if (sideStats.has(name)) sideStats.get(name).countB += 1;
    });
  });

  const shuffled = shuffleArrayCrypto(eligibleNames);
  shuffled.sort((a, b) => {
    const statA = sideStats.get(a);
    const statB = sideStats.get(b);
    const diffA = statA.countA - statA.countB;
    const diffB = statB.countA - statB.countB;
    return diffA - diffB;
  });

  const halfA = Math.ceil(shuffled.length / 2);
  const defenseGroup = shuffleArrayCrypto(shuffled.slice(0, halfA));
  const oppositionGroup = shuffleArrayCrypto(shuffled.slice(halfA));
  return { defenseGroup, oppositionGroup };
}

function selectDebateDate(dateISO) {
  initDebateState();
  if (!dateISO) return;
  const topic = getDebateTopicByDate(dateISO);
  DebateUIState.selectedDate = (topic && topic.date) ? topic.date : dateISO;
  renderDebatesTab();
}

function runSaturdayDebateDraw() {
  initDebateState();
  const eligible = Array.from(DebateUIState.eligibleTeens);
  if (eligible.length < 2) {
    showActionToast('Selecione pelo menos 2 adolescentes presentes para sortear os grupos.');
    return;
  }

  const targetDate = DebateUIState.selectedDate || getDefaultDebateDateISO();
  if (typeof getSeasonForDate === 'function' && getSeasonForDate(targetDate) === '2026') {
    showActionToast('Arquivo 2026 é somente leitura. Escolha um debate de 2027.');
    return;
  }

  const topic = getDebateTopicByDate(targetDate);
  if (!topic) {
    showActionToast('Nenhum tema disponível no calendário.');
    return;
  }

  const allDraws = DebateDB.getAll();
  const existingDraw = getDrawForDate(targetDate, allDraws);
  if (existingDraw && existingDraw.attendance && Object.keys(existingDraw.attendance).length > 0) {
    const ok = confirm('Já existem pontuações marcadas neste debate. Deseja sortear novos grupos mesmo assim?');
    if (!ok) return;
  }

  const pastDraws = allDraws.filter(d => d && d.targetDate !== targetDate);
  const { defenseGroup, oppositionGroup } = splitTeensBalancedFair(eligible, pastDraws);

  const draw = {
    id: `portal_debate_${targetDate}`,
    targetDate,
    drawnAt: new Date().toISOString(),
    topicId: topic.id,
    topicTitle: topic.title,
    topicCategory: topic.category,
    defenseGroup,
    oppositionGroup,
    attendance: {}
  };

  const saved = DebateDB.save(draw);
  if (saved && saved.draw) {
    renderDebatesTab();
    showActionToast(`Grupos sorteados (${defenseGroup.length} vs ${oppositionGroup.length}) para ${formatDateBR(targetDate)}!`);
    if (saved.cloudPromise) {
      saved.cloudPromise.then(ok => {
        if (ok) renderDebatesTab();
      });
    }
  }
}

function updateEligibleControlsInPlace() {
  const listEl = document.getElementById('debateEligibleList');
  const summaryEl = document.getElementById('debateEligibleSummary');
  const totalRegistered = typeof REGISTERED_TEENS !== 'undefined' ? REGISTERED_TEENS.length : 0;
  const selectedCount = DebateUIState.eligibleTeens.size;

  if (summaryEl) {
    summaryEl.innerHTML = `
      <span>Presentes no sorteio: <strong>${selectedCount}/${totalRegistered}</strong></span>
      <span class="debate-eligible-hint">${selectedCount < totalRegistered ? 'Ajustado' : 'Alguém faltou?'}</span>
    `;
  }

  if (listEl && typeof REGISTERED_TEENS !== 'undefined') {
    listEl.innerHTML = REGISTERED_TEENS.map(teen => {
      const active = DebateUIState.eligibleTeens.has(teen.name);
      return `
        <button
          type="button"
          class="debate-teen-toggle${active ? ' active' : ''}"
          aria-pressed="${active ? 'true' : 'false'}"
          data-debate-action="toggle-teen"
          data-teen-name="${escapeHtml(teen.name)}"
        >
          <span>${active ? '✓' : '+'}</span>
          <span>${escapeHtml(teen.name)}</span>
        </button>
      `;
    }).join('');
  }

  const drawBtn = document.querySelector('#debateAutoHeader [data-debate-action="run-draw"]');
  if (drawBtn) {
    const existing = getDrawForDate(DebateUIState.selectedDate);
    drawBtn.textContent = getDrawButtonLabel(selectedCount, Boolean(existing));
    drawBtn.disabled = selectedCount < 2;
  }
}

function toggleEligibleTeen(name) {
  if (!name) return;
  if (DebateUIState.eligibleTeens.has(name)) {
    DebateUIState.eligibleTeens.delete(name);
  } else {
    DebateUIState.eligibleTeens.add(name);
  }
  updateEligibleControlsInPlace();
}

function selectAllEligibleTeens(selectAll) {
  DebateUIState.eligibleTeens.clear();
  if (selectAll && typeof REGISTERED_TEENS !== 'undefined') {
    REGISTERED_TEENS.forEach(t => DebateUIState.eligibleTeens.add(t.name));
  }
  updateEligibleControlsInPlace();
}

/**
 * Registra participação séria (+95 pts) ou falta/sem estudo (-75 pts) de um adolescente sorteado
 * de forma mutuamente exclusiva, integrando imediatamente ao Ranking & Auditoria + Supabase.
 */
function markDebateMemberOutcome(drawId, teenName, outcome) {
  if (!drawId || !teenName || (outcome !== 'present' && outcome !== 'absent')) return;

  const all = DebateDB.getAll();
  const draw = all.find(d => d.id === drawId);
  if (!draw) return;

  if (typeof getSeasonForDate === 'function' && getSeasonForDate(draw.targetDate) === '2026') {
    showActionToast('Arquivo 2026 é somente leitura. Não é possível alterar pontuações de 2026.');
    return;
  }

  const isPenalty = outcome === 'absent';
  const confirmMsg = isPenalty
    ? `Aplicar penalidade de -75 pts para ${teenName} no Debate Mensal (${formatDateBR(draw.targetDate)}) por falta ou sem estudo?`
    : `Registrar participação séria de ${teenName} (+95 pts) no Debate Mensal (${formatDateBR(draw.targetDate)})?`;

  if (!confirm(confirmMsg)) return;

  const currentDef = isPenalty ? DEBATE_OUTCOME_DEFS.absent : DEBATE_OUTCOME_DEFS.present;
  const oppositeDef = isPenalty ? DEBATE_OUTCOME_DEFS.present : DEBATE_OUTCOME_DEFS.absent;

  const adjustment = {
    name: teenName,
    date: draw.targetDate,
    id: currentDef.id,
    category: currentDef.category,
    text: currentDef.text,
    value: currentDef.value,
    note: currentDef.note
      ? `${currentDef.note} · ${formatDateBR(draw.targetDate)}: ${draw.topicTitle || draw.topicId}`
      : `Debate Mensal (${formatDateBR(draw.targetDate)}): ${draw.topicTitle || draw.topicId}`,
    clearIds: [oppositeDef.id],
    clearTexts: [oppositeDef.text, ...(oppositeDef.legacyTexts || [])]
  };

  const result = TeenDB.applyDirectAdjustment(adjustment);
  if (result && result.blocked) {
    showActionToast('Arquivo 2026 é somente leitura. Pontuação não alterada.');
    return;
  }

  const updatedDraw = {
    ...draw,
    attendance: {
      ...(draw.attendance || {}),
      [teenName]: outcome
    }
  };
  DebateDB.save(updatedDraw);

  if (typeof renderRanking === 'function') renderRanking();
  renderDebatesTab();

  showActionToast(
    isPenalty
      ? `Penalidade (-75 pts) aplicada a ${teenName} no ranking!`
      : `Bônus (+95 pts) aplicado a ${teenName} no ranking!`
  );
}

function formatWhatsAppSourceLines(items) {
  if (!Array.isArray(items) || items.length === 0) return [];
  return items
    .map(item => {
      if (item && typeof item === 'object') {
        const label = (item.label || '').trim();
        const url = isSafeHttpUrl(item.url) ? item.url.trim() : '';
        if (label && url) return `- ${label}\n${url}`;
        if (url) return url;
        if (label) return `- ${label}`;
        return '';
      }
      const text = typeof item === 'string' ? item.trim() : '';
      return text ? `- ${text}` : '';
    })
    .filter(Boolean);
}

function buildDebateWhatsAppMessage(draw) {
  const topic = (Array.isArray(DEBATE_TOPICS) && (
    DEBATE_TOPICS.find(t => t.id === draw.topicId) ||
    DEBATE_TOPICS.find(t => t.date === draw.targetDate)
  )) || {
    title: draw.topicTitle || 'Debate Mensal',
    category: draw.topicCategory || '',
    guidingQuestion: '',
    defenseBrief: '',
    oppositionBrief: '',
    sources: { bible: [], egw: [], church: [], science: [], videos: [] }
  };

  let msg = `*DEBATE MENSAL — ESCOLA SABATINA DOS ADOLESCENTES*\n`;
  msg += `📅 *Data:* ${formatDateBR(draw.targetDate)} (Último Sábado · 25 min)\n`;
  msg += `📌 *Tema:* ${topic.title}\n`;
  if (topic.guidingQuestion) {
    msg += `❓ ${topic.guidingQuestion}\n`;
  }
  msg += `\n`;
  msg += `*GRUPO A — DEFESA BÍBLICA / IASD (${(draw.defenseGroup || []).length}):*\n`;
  msg += `${(draw.defenseGroup || []).map(n => `• ${n}`).join('\n')}\n\n`;
  msg += `*GRUPO B — OBJEÇÕES CULTURAIS (${(draw.oppositionGroup || []).length}):*\n`;
  msg += `${(draw.oppositionGroup || []).map(n => `• ${n}`).join('\n')}\n\n`;
  msg += `*Ranking 2027:* Participação séria com estudo vale *+95 pts* · faltar ou vir sem estudo desconta *-75 pts*\n`;

  const sources = topic.sources || {};
  const sourceSections = [
    { title: 'Bíblia', items: sources.bible },
    { title: 'Ellen G. White', items: sources.egw },
    { title: 'Manual / IASD', items: sources.church },
    { title: 'Ciência', items: sources.science },
    { title: 'Vídeo', items: sources.videos }
  ];

  const hasAnySource = sourceSections.some(s => Array.isArray(s.items) && s.items.length > 0);
  if (hasAnySource) {
    msg += `\n*FONTES OFICIAIS PARA ESTUDO:*\n`;
    sourceSections.forEach(sec => {
      const lines = formatWhatsAppSourceLines(sec.items);
      if (lines.length > 0) {
        msg += `*${sec.title}:*\n${lines.join('\n')}\n`;
      }
    });
  }

  if (typeof APP_PUBLIC_URL !== 'undefined' && APP_PUBLIC_URL) {
    msg += `\nApp: ${APP_PUBLIC_URL}`;
  }
  return msg;
}

function copyDebateWhatsAppMessage(drawId) {
  const draw = DebateDB.getAll().find(d => d.id === drawId);
  if (!draw) return;
  const text = buildDebateWhatsAppMessage(draw);
  copyTextToClipboard(text).then(ok => {
    showActionToast(ok ? 'Sorteio copiado para o WhatsApp!' : 'Não foi possível copiar automaticamente.');
  });
}

function renderDebateSourceItem(item) {
  if (item && typeof item === 'object' && isSafeHttpUrl(item.url)) {
    const safeUrl = escapeHtml(item.url.trim());
    const safeLabel = escapeHtml(item.label || item.url.trim());
    return `<li><a href="${safeUrl}" target="_blank" rel="noopener noreferrer" class="debate-source-link"><span>${safeLabel}</span><span class="debate-ext-icon" aria-hidden="true">↗</span></a></li>`;
  }
  const fallbackText = typeof item === 'string' ? item : ((item && item.label) || '');
  if (!fallbackText) return '';
  return `<li class="debate-source-text">${escapeHtml(fallbackText)}</li>`;
}

function renderDebateSourcesAccordion(topic) {
  const sources = (topic && topic.sources) || {};
  const columns = [
    { title: 'Bíblia', items: sources.bible },
    { title: 'Ellen G. White', items: sources.egw },
    { title: 'Manual / IASD', items: sources.church },
    { title: 'Ciência', items: sources.science },
    { title: 'Vídeo', items: sources.videos }
  ].filter(col => Array.isArray(col.items) && col.items.length > 0);

  const linkCount = countClickableSources(sources);
  const linkBadge = linkCount === 1 ? '1 link' : `${linkCount} links`;

  const scriptSteps = (typeof DEBATE_SCRIPT_STEPS !== 'undefined' && Array.isArray(DEBATE_SCRIPT_STEPS))
    ? DEBATE_SCRIPT_STEPS
    : [];

  const scriptHtml = scriptSteps.length > 0 ? `
    <div class="debate-script-block">
      <h5 class="debate-sub-heading">Roteiro em Sala (25 min)</h5>
      <ol class="debate-script-list">
        ${scriptSteps.map((step, idx) => {
          const title = typeof step === 'string' ? step : (step.title || `Etapa ${idx + 1}`);
          const duration = typeof step === 'object' ? (step.duration || step.time || '') : '';
          const desc = typeof step === 'object' ? (step.description || step.detail || '') : '';
          return `
            <li class="debate-script-step">
              <div class="debate-script-step-head">
                <span class="debate-script-num">${idx + 1}</span>
                <strong>${escapeHtml(title)}</strong>
                ${duration ? `<span class="debate-script-time">${escapeHtml(String(duration))}</span>` : ''}
              </div>
              ${desc ? `<p class="debate-script-desc">${escapeHtml(desc)}</p>` : ''}
            </li>
          `;
        }).join('')}
      </ol>
    </div>
  ` : '';

  return `
    <details class="debate-sources-details">
      <summary>
        <span>Fontes oficiais &amp; Roteiro 25 min</span>
        <span class="debate-sources-badge">${escapeHtml(linkBadge)}</span>
      </summary>
      <div class="debate-sources-content">
        <div class="debate-sources-grid">
          ${columns.map(col => `
            <div class="debate-source-col">
              <h5>${escapeHtml(col.title)}</h5>
              <ul>
                ${col.items.map(renderDebateSourceItem).join('')}
              </ul>
            </div>
          `).join('')}
        </div>
        ${scriptHtml}
      </div>
    </details>
  `;
}

function renderDebateSchedulePills(draws) {
  const container = document.getElementById('debateSchedulePills');
  if (!container || !Array.isArray(DEBATE_TOPICS)) return;

  container.classList.add('debate-schedule-pills');
  const drawnDates = new Set((draws || []).map(d => d && d.targetDate).filter(Boolean));

  container.innerHTML = DEBATE_TOPICS.map(topic => {
    const isActive = topic.date === DebateUIState.selectedDate;
    const isDrawn = drawnDates.has(topic.date);
    const shortDate = formatShortDateBR(topic.date);
    return `
      <button
        type="button"
        class="debate-schedule-pill${isActive ? ' active' : ''}${isDrawn ? ' is-drawn' : ''}"
        aria-pressed="${isActive ? 'true' : 'false'}"
        title="${escapeHtml(`${topic.monthLabel || shortDate} — ${topic.title}`)}"
        data-debate-action="select-date"
        data-debate-date="${escapeHtml(topic.date)}"
      >
        <span class="debate-pill-date">${escapeHtml(shortDate)}</span>
        ${isDrawn ? '<span class="debate-pill-dot" aria-label="Sorteado"></span>' : ''}
      </button>
    `;
  }).join('');
}

function renderDebateAutoHeader(topic, activeDraw) {
  const headerEl = document.getElementById('debateAutoHeader');
  if (!headerEl || !topic) return;

  headerEl.classList.add('debate-hero-card');

  const existingDetails = headerEl.querySelector('.debate-eligible-details');
  const keepOpen = Boolean(existingDetails && existingDetails.open);

  const selectedCount = DebateUIState.eligibleTeens.size;
  const totalRegistered = typeof REGISTERED_TEENS !== 'undefined' ? REGISTERED_TEENS.length : 0;
  const drawBtnLabel = getDrawButtonLabel(selectedCount, Boolean(activeDraw));

  headerEl.innerHTML = `
    <div class="debate-hero-top">
      <span class="debate-date-pill">Último Sábado · ${escapeHtml(formatDateBR(topic.date))}</span>
      ${topic.category ? `<span class="debate-cat-pill">${escapeHtml(topic.category)}</span>` : ''}
    </div>

    <h2 class="debate-hero-title">${escapeHtml(topic.title)}</h2>
    ${topic.guidingQuestion ? `<p class="debate-guiding-q">“${escapeHtml(topic.guidingQuestion)}”</p>` : ''}

    <div class="debate-rule-strip">
      <span><strong>+95 pts</strong> participou sério</span>
      <span class="debate-rule-sep" aria-hidden="true">·</span>
      <span><strong>-75 pts</strong> faltou/sem estudo</span>
    </div>

    <button
      type="button"
      class="btn-run-draw"
      data-debate-action="run-draw"
      ${selectedCount < 2 ? 'disabled' : ''}
    >
      ${escapeHtml(drawBtnLabel)}
    </button>

    <details class="debate-eligible-details"${keepOpen ? ' open' : ''}>
      <summary id="debateEligibleSummary">
        <span>Presentes no sorteio: <strong>${selectedCount}/${totalRegistered}</strong></span>
        <span class="debate-eligible-hint">${selectedCount < totalRegistered ? 'Ajustado' : 'Alguém faltou?'}</span>
      </summary>
      <div class="debate-eligible-toolbar">
        <button type="button" class="btn-mini-link" data-debate-action="select-all-teens">Todos</button>
        <button type="button" class="btn-mini-link" data-debate-action="clear-all-teens">Limpar</button>
      </div>
      <div class="debate-eligible-chips" id="debateEligibleList"></div>
    </details>
  `;

  updateEligibleControlsInPlace();
}

function renderActiveDebateCard(topic, activeDraw) {
  const container = document.getElementById('activeDebateCardWrap');
  if (!container) return;

  if (!activeDraw) {
    container.innerHTML = `
      <div class="debate-empty-card">
        <p class="debate-empty-text">Toque em <strong>Sortear Grupos</strong> acima para dividir todos os presentes automaticamente em <strong>Grupo A</strong> e <strong>Grupo B</strong>.</p>
        ${topic ? renderDebateSourcesAccordion(topic) : ''}
      </div>
    `;
    return;
  }

  const resolvedTopic = topic || {
    title: activeDraw.topicTitle || 'Debate Mensal',
    category: activeDraw.topicCategory || '',
    guidingQuestion: '',
    defenseBrief: '',
    oppositionBrief: '',
    sources: { bible: [], egw: [], church: [], science: [], videos: [] }
  };

  const attendance = activeDraw.attendance || {};
  const renderMemberRow = (name) => {
    const status = attendance[name] || '';
    const statusBadge = status === 'present'
      ? '<span class="member-status-pill ok">✓ +95</span>'
      : (status === 'absent'
        ? '<span class="member-status-pill penalty">✕ -75</span>'
        : '');
    return `
      <li class="debate-member-item">
        <div class="debate-member-info">
          <span class="debate-member-avatar">${escapeHtml(getTeenInitials(name))}</span>
          <span class="debate-member-name">${escapeHtml(name)}</span>
          ${statusBadge}
        </div>
        <div class="debate-member-actions">
          <button
            type="button"
            class="btn-member-ok${status === 'present' ? ' active' : ''}"
            title="Registrar participação séria no Debate (+95 pts)"
            data-debate-action="mark-outcome"
            data-draw-id="${escapeHtml(activeDraw.id)}"
            data-teen-name="${escapeHtml(name)}"
            data-outcome="present"
          >✓ +95</button>
          <button
            type="button"
            class="btn-member-penalty${status === 'absent' ? ' active' : ''}"
            title="Aplicar penalidade por falta ou sem estudo (-75 pts)"
            data-debate-action="mark-outcome"
            data-draw-id="${escapeHtml(activeDraw.id)}"
            data-teen-name="${escapeHtml(name)}"
            data-outcome="absent"
          >✕ -75</button>
        </div>
      </li>
    `;
  };

  const waText = buildDebateWhatsAppMessage(activeDraw);
  const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(waText)}`;
  const groupA = activeDraw.defenseGroup || [];
  const groupB = activeDraw.oppositionGroup || [];

  container.innerHTML = `
    <article class="debate-result-card" id="debateActiveResult">
      <div class="debate-score-rule-bar" role="note">
        <strong>Pontuação no Ranking:</strong>
        <span class="rule-ok">✓ +95 pts participou sério</span>
        <span aria-hidden="true">·</span>
        <span class="rule-pen">✕ -75 pts faltou/sem estudo</span>
      </div>

      <div class="debate-groups-grid">
        <div class="debate-group-box defense">
          <div class="debate-group-head">
            <span class="debate-group-badge">Grupo A · ${groupA.length}</span>
            <h4>Defesa Bíblica &amp; IASD</h4>
          </div>
          ${resolvedTopic.defenseBrief ? `<p class="debate-group-brief">${escapeHtml(resolvedTopic.defenseBrief)}</p>` : ''}
          <ul class="debate-member-list">
            ${groupA.map(renderMemberRow).join('')}
          </ul>
        </div>

        <div class="debate-group-box opposition">
          <div class="debate-group-head">
            <span class="debate-group-badge">Grupo B · ${groupB.length}</span>
            <h4>Objeções Culturais</h4>
          </div>
          ${resolvedTopic.oppositionBrief ? `<p class="debate-group-brief">${escapeHtml(resolvedTopic.oppositionBrief)}</p>` : ''}
          <ul class="debate-member-list">
            ${groupB.map(renderMemberRow).join('')}
          </ul>
        </div>
      </div>

      <div class="debate-share-bar">
        <a href="${escapeHtml(waUrl)}" target="_blank" rel="noopener noreferrer" class="btn-debate-wa">
          Enviar Sorteio no WhatsApp
        </a>
        <button
          type="button"
          class="btn-debate-copy"
          data-debate-action="copy-whatsapp"
          data-draw-id="${escapeHtml(activeDraw.id)}"
        >
          Copiar
        </button>
      </div>

      ${renderDebateSourcesAccordion(resolvedTopic)}
    </article>
  `;
}

function renderDebatesTab() {
  initDebateState();

  const draws = DebateDB.getAll();
  const topic = getDebateTopicByDate(DebateUIState.selectedDate);
  if (topic && topic.date) {
    DebateUIState.selectedDate = topic.date;
  }
  const activeDraw = getDrawForDate(DebateUIState.selectedDate, draws);

  renderDebateSchedulePills(draws);
  renderDebateAutoHeader(topic, activeDraw);
  renderActiveDebateCard(topic, activeDraw);
}
