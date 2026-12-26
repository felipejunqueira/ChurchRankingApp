/**
 * ─────────────────────────────────────────────────────────────
 * SISTEMA DE DEBATE MENSAL (ÚLTIMO SÁBADO) — TEMPORADA 2027
 * Grupo A: Defesa Bíblica & IASD vs. Grupo B: Objeções Culturais
 * Sorteio realizado com 2 semanas de antecedência · Roteiro 25 min
 * ─────────────────────────────────────────────────────────────
 */
const DebateUIState = {
  targetDate: '',
  groupSizeMode: '3', // '2' | '3' | '4' | 'half'
  selectedTopicMode: 'auto', // 'auto' | topic.id
  eligibleTeens: new Set(),
  activeDrawId: '',
  showCatalog: false
};

const DEBATE_OUTCOME_DEFS = {
  present: {
    id: 'debate_mensal_bonus',
    category: 'Debate',
    text: 'Apresentou o tema sorteado no Debate Mensal (Último Sábado) com base bíblica e fontes oficiais',
    legacyText: 'Apresentou o tema sorteado no Debate com base bíblica e fontes da igreja',
    value: 80
  },
  absent: {
    id: 'penalidade_debate',
    category: 'Penalidade Grave',
    text: 'Foi sorteado para o Debate Mensal (Último Sábado) e faltou ou veio sem estudo',
    legacyText: 'Foi sorteado para o Debate e faltou ou não trouxe o tema',
    value: -75
  }
};

function getDefaultDebateDateISO() {
  if (typeof getNextLastSaturdayOfMonthISO === 'function') {
    return getNextLastSaturdayOfMonthISO();
  }
  if (typeof getNextSaturdayISO === 'function') {
    return getNextSaturdayISO();
  }
  return typeof getLocalDateISO === 'function' ? getLocalDateISO() : '2027-02-27';
}

function isSafeHttpUrl(url) {
  return typeof url === 'string' && /^https?:\/\//i.test(url.trim());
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
    if (action === 'toggle-teen') {
      toggleEligibleTeen(target.dataset.teenName || '');
    } else if (action === 'mark-outcome') {
      markDebateMemberOutcome(
        target.dataset.drawId || '',
        target.dataset.teenName || '',
        target.dataset.outcome || ''
      );
    } else if (action === 'copy-whatsapp') {
      copyDebateWhatsAppMessage(target.dataset.drawId || '');
    } else if (action === 'select-history') {
      selectHistoryDraw(target.dataset.drawId || '');
    } else if (action === 'toggle-catalog') {
      toggleDebateCatalog();
    } else if (action === 'select-topic') {
      selectTopicFromCatalog(target.dataset.topicId || '');
    }
  });
}

function initDebateState() {
  if (!DebateUIState.targetDate) {
    DebateUIState.targetDate = getDefaultDebateDateISO();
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
 * Seleciona adolescentes com rotação justa (quem foi sorteado menos vezes
 * ou há mais tempo tem prioridade antes de repetir nomes).
 */
function pickFairTeensForDebate(eligibleNames, totalNeeded, pastDraws) {
  const stats = new Map();
  eligibleNames.forEach(name => {
    stats.set(name, { name, count: 0, lastDate: '' });
  });

  (pastDraws || []).forEach(draw => {
    const members = [...(draw.defenseGroup || []), ...(draw.oppositionGroup || [])];
    members.forEach(name => {
      if (stats.has(name)) {
        const entry = stats.get(name);
        entry.count += 1;
        if (draw.targetDate && draw.targetDate > entry.lastDate) {
          entry.lastDate = draw.targetDate;
        }
      }
    });
  });

  const shuffled = shuffleArrayCrypto(Array.from(stats.values()));
  shuffled.sort((a, b) => {
    if (a.count !== b.count) return a.count - b.count;
    return a.lastDate.localeCompare(b.lastDate);
  });

  return shuffled.slice(0, Math.min(totalNeeded, shuffled.length)).map(s => s.name);
}

/**
 * Escolhe o tema oficial da data (auto-matching pelo último sábado do mês)
 * ou o primeiro tema ainda não debatido na temporada da data alvo.
 */
function pickTopicForDebate(topicMode, pastDraws, targetDate) {
  if (!Array.isArray(DEBATE_TOPICS) || DEBATE_TOPICS.length === 0) return null;

  const isAuto = !topicMode || topicMode === 'auto' || topicMode === 'random';
  if (!isAuto) {
    const manual = DEBATE_TOPICS.find(t => t.id === topicMode);
    if (manual) return manual;
  }

  if (targetDate) {
    const exactDateTopic = DEBATE_TOPICS.find(t => t.date && t.date === targetDate);
    if (exactDateTopic) return exactDateTopic;
  }

  const targetSeason = typeof getSeasonForDate === 'function'
    ? getSeasonForDate(targetDate || DebateUIState.targetDate)
    : '2027-1';

  const usedIds = new Set(
    (pastDraws || [])
      .filter(d => typeof getSeasonForDate === 'function'
        ? getSeasonForDate(d.targetDate) === targetSeason
        : true)
      .map(d => d.topicId)
  );

  const unused = DEBATE_TOPICS.filter(t => !usedIds.has(t.id));
  return unused.length > 0 ? unused[0] : DEBATE_TOPICS[0];
}

function runSaturdayDebateDraw() {
  initDebateState();
  const eligible = Array.from(DebateUIState.eligibleTeens);
  if (eligible.length < 2) {
    showActionToast('Selecione pelo menos 2 adolescentes para sortear os dois grupos.');
    return;
  }

  const targetDateInput = document.getElementById('debateTargetDate');
  const targetDate = (targetDateInput && targetDateInput.value)
    || DebateUIState.targetDate
    || getDefaultDebateDateISO();

  if (typeof getSeasonForDate === 'function' && getSeasonForDate(targetDate) === '2026') {
    showActionToast('Arquivo 2026 é somente leitura. Escolha um sábado de 2027.');
    return;
  }

  DebateUIState.targetDate = targetDate;

  const pastDraws = DebateDB.getAll().filter(d => d.targetDate !== targetDate);

  let perGroup;
  if (DebateUIState.groupSizeMode === 'half') {
    perGroup = Math.floor(eligible.length / 2);
  } else {
    perGroup = Math.min(Number(DebateUIState.groupSizeMode) || 3, Math.floor(eligible.length / 2));
  }
  perGroup = Math.max(1, perGroup);

  const totalNeeded = DebateUIState.groupSizeMode === 'half' ? eligible.length : perGroup * 2;
  const picked = shuffleArrayCrypto(pickFairTeensForDebate(eligible, totalNeeded, pastDraws));
  const splitPoint = Math.ceil(picked.length / 2);
  const defenseGroup = picked.slice(0, splitPoint);
  const oppositionGroup = picked.slice(splitPoint);

  const topic = pickTopicForDebate(DebateUIState.selectedTopicMode, pastDraws, targetDate);
  if (!topic) {
    showActionToast('Nenhum tema disponível no catálogo.');
    return;
  }

  const draw = {
    id: `portal_debate_${targetDate}`,
    targetDate,
    drawnAt: new Date().toISOString(),
    topicId: topic.id,
    topicTitle: topic.title,
    topicCategory: topic.category,
    defenseGroup,
    oppositionGroup,
    attendance: {} // { [name]: 'present' | 'absent' }
  };

  const saved = DebateDB.save(draw);
  if (saved && saved.draw) {
    DebateUIState.activeDrawId = saved.draw.id;
    renderDebatesTab();
    showActionToast(`Sorteio do Debate Mensal salvo para ${formatDateBR(targetDate)}!`);
    if (saved.cloudPromise) {
      saved.cloudPromise.then(ok => {
        if (ok) renderDebatesTab();
      });
    }
  }
}

function toggleEligibleTeen(name) {
  if (!name) return;
  if (DebateUIState.eligibleTeens.has(name)) {
    DebateUIState.eligibleTeens.delete(name);
  } else {
    DebateUIState.eligibleTeens.add(name);
  }
  renderEligibleTeenToggles();
}

function selectAllEligibleTeens(selectAll) {
  DebateUIState.eligibleTeens.clear();
  if (selectAll && typeof REGISTERED_TEENS !== 'undefined') {
    REGISTERED_TEENS.forEach(t => DebateUIState.eligibleTeens.add(t.name));
  }
  renderEligibleTeenToggles();
}

function onDebateDateChange(val) {
  if (val) {
    DebateUIState.targetDate = val;
  }
}

function onDebateGroupSizeChange(val) {
  if (val) DebateUIState.groupSizeMode = val;
}

function onDebateTopicModeChange(val) {
  DebateUIState.selectedTopicMode = (!val || val === 'random') ? 'auto' : val;
}

function selectHistoryDraw(drawId) {
  if (!drawId) return;
  DebateUIState.activeDrawId = drawId;
  renderDebatesTab();
}

function selectSavedDebate(drawId) {
  selectHistoryDraw(drawId);
}

function toggleDebateCatalog() {
  DebateUIState.showCatalog = !DebateUIState.showCatalog;
  renderDebateCatalog();
}

function selectTopicFromCatalog(topicId) {
  if (!topicId || !Array.isArray(DEBATE_TOPICS)) return;
  const topic = DEBATE_TOPICS.find(t => t.id === topicId);
  if (!topic) return;

  DebateUIState.selectedTopicMode = topic.id;
  if (topic.date) {
    DebateUIState.targetDate = topic.date;
    const dateInput = document.getElementById('debateTargetDate');
    if (dateInput) dateInput.value = topic.date;
  }

  renderDebateTopicSelect();
  const setupCard = document.querySelector('.debate-setup-card');
  if (setupCard) {
    setupCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  showActionToast(
    topic.date
      ? `Tema selecionado para ${formatDateBR(topic.date)}: ${topic.title}`
      : `Tema selecionado: ${topic.title}`
  );
}

/**
 * Registra presença (+80 pts) ou falta/sem estudo (-75 pts) de um adolescente sorteado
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
    ? `Aplicar penalidade de -75 pts para ${teenName} no Debate Mensal (Último Sábado) de ${formatDateBR(draw.targetDate)} (faltou ou veio sem estudo)?`
    : `Registrar apresentação de ${teenName} (+80 pts) no Debate Mensal (Último Sábado) de ${formatDateBR(draw.targetDate)}?`;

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
    note: `Debate Mensal (${formatDateBR(draw.targetDate)}): ${draw.topicTitle || draw.topicId}`,
    clearIds: [oppositeDef.id],
    clearTexts: [oppositeDef.text, oppositeDef.legacyText]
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
      : `Bônus (+80 pts) registrado para ${teenName} no ranking!`
  );
}

function formatWhatsAppSourceLines(items) {
  if (!Array.isArray(items) || items.length === 0) return [];
  return items
    .map(item => {
      if (item && typeof item === 'object') {
        const label = (item.label || '').trim();
        const url = isSafeHttpUrl(item.url) ? item.url.trim() : '';
        if (label && url) return `- ${label}: ${url}`;
        if (url) return `- ${url}`;
        if (label) return `- ${label}`;
        return '';
      }
      const text = typeof item === 'string' ? item.trim() : '';
      return text ? `- ${text}` : '';
    })
    .filter(Boolean);
}

function buildDebateWhatsAppMessage(draw) {
  const topic = (Array.isArray(DEBATE_TOPICS) && DEBATE_TOPICS.find(t => t.id === draw.topicId)) || {
    title: draw.topicTitle,
    category: draw.topicCategory,
    guidingQuestion: '',
    defenseBrief: '',
    oppositionBrief: '',
    sources: { bible: [], egw: [], church: [], science: [], videos: [] }
  };

  let msg = `*ESCOLA SABATINA DOS ADOLESCENTES — DEBATE MENSAL (ÚLTIMO SÁBADO)*\n`;
  msg += `📅 Data: ${formatDateBR(draw.targetDate)} (sorteio com 2 semanas de antecedência · roteiro 25 min)\n`;
  msg += `*Tema:* ${topic.title}\n`;
  if (topic.guidingQuestion) {
    msg += `*Pergunta Central:* ${topic.guidingQuestion}\n`;
  }
  msg += `\n`;
  msg += `*GRUPO A — DEFESA BÍBLICA / IASD:*\n`;
  msg += `${(draw.defenseGroup || []).map(n => `• ${n}`).join('\n')}\n`;
  if (topic.defenseBrief) msg += `_Missão: ${topic.defenseBrief}_\n`;
  msg += `\n`;
  msg += `*GRUPO B — OBJEÇÕES CULTURAIS:*\n`;
  msg += `${(draw.oppositionGroup || []).map(n => `• ${n}`).join('\n')}\n`;
  if (topic.oppositionBrief) msg += `_Missão: ${topic.oppositionBrief}_\n`;
  msg += `\n`;

  const sources = topic.sources || {};
  const sourceSections = [
    { title: 'Bíblia', items: sources.bible },
    { title: 'Ellen G. White', items: sources.egw },
    { title: 'Manual / IASD', items: sources.church },
    { title: 'Ciência', items: sources.science },
    { title: 'Vídeo Verificado', items: sources.videos }
  ];

  const hasAnySource = sourceSections.some(s => Array.isArray(s.items) && s.items.length > 0);
  if (hasAnySource) {
    msg += `*FONTES OFICIAIS PARA ESTUDO:*\n`;
    sourceSections.forEach(sec => {
      const lines = formatWhatsAppSourceLines(sec.items);
      if (lines.length > 0) {
        msg += `*${sec.title}:*\n${lines.join('\n')}\n`;
      }
    });
    msg += `\n`;
  }

  msg += `*Regra do Ranking 2027:* Apresentação fundamentada = *+80 pts* | Falta ou sem estudo = *-75 pts*.\n`;
  if (typeof APP_PUBLIC_URL !== 'undefined' && APP_PUBLIC_URL) {
    msg += `Acompanhe no app: ${APP_PUBLIC_URL}`;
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

function copyActiveDebateWhatsApp(drawId) {
  copyDebateWhatsAppMessage(drawId);
}

function renderDebateSourceItem(item) {
  if (item && typeof item === 'object' && isSafeHttpUrl(item.url)) {
    const safeUrl = escapeHtml(item.url.trim());
    const safeLabel = escapeHtml(item.label || item.url.trim());
    return `<li><a href="${safeUrl}" target="_blank" rel="noopener noreferrer" class="debate-source-link"><span>${safeLabel}</span><span class="debate-ext-icon" aria-hidden="true">↗</span></a></li>`;
  }
  const fallbackText = typeof item === 'string' ? item : ((item && item.label) || '');
  if (!fallbackText) return '';
  return `<li>${escapeHtml(fallbackText)}</li>`;
}

function renderDebateSourcesSection(sources) {
  const s = sources || {};
  const columns = [
    { title: 'Bíblia', items: s.bible, alwaysShow: true },
    { title: 'Ellen G. White', items: s.egw, alwaysShow: true },
    { title: 'Manual / IASD', items: s.church, alwaysShow: true },
    { title: 'Ciência', items: s.science, alwaysShow: false },
    { title: 'Vídeo Verificado', items: s.videos, alwaysShow: false }
  ].filter(col => (Array.isArray(col.items) && col.items.length > 0) || col.alwaysShow);

  return `
    <div class="debate-sources-box">
      <h4 class="debate-sources-title">Fontes Oficiais para Estudo e Leitura</h4>
      <div class="debate-sources-grid">
        ${columns.map(col => `
          <div class="debate-source-col">
            <h5>${escapeHtml(col.title)}</h5>
            <ul>
              ${(col.items || []).map(renderDebateSourceItem).join('')}
            </ul>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

function renderDebateScriptDetails() {
  if (typeof DEBATE_SCRIPT_STEPS === 'undefined' || !Array.isArray(DEBATE_SCRIPT_STEPS) || DEBATE_SCRIPT_STEPS.length === 0) {
    return '';
  }

  const stepsHtml = DEBATE_SCRIPT_STEPS.map((step, idx) => {
    if (typeof step === 'string') {
      return `
        <li class="debate-script-step">
          <span class="debate-script-num">${idx + 1}</span>
          <div class="debate-script-body">${escapeHtml(step)}</div>
        </li>
      `;
    }
    const timeLabel = step.time || step.duration || step.minutes || '';
    const title = step.title || step.phase || step.name || `Etapa ${idx + 1}`;
    const detail = step.description || step.detail || step.guide || step.notes || '';
    return `
      <li class="debate-script-step">
        <div class="debate-script-step-head">
          <span class="debate-script-num">${idx + 1}</span>
          <strong>${escapeHtml(title)}</strong>
          ${timeLabel ? `<span class="debate-script-time">${escapeHtml(String(timeLabel))}</span>` : ''}
        </div>
        ${detail ? `<p class="debate-script-desc">${escapeHtml(detail)}</p>` : ''}
      </li>
    `;
  }).join('');

  return `
    <details class="debate-script-details">
      <summary>
        <span>Roteiro de 25 Minutos na Sala</span>
        <span class="debate-script-meta">${DEBATE_SCRIPT_STEPS.length} etapas</span>
      </summary>
      <ol class="debate-script-list">
        ${stepsHtml}
      </ol>
    </details>
  `;
}

function renderEligibleTeenToggles() {
  const wrap = document.getElementById('debateEligibleChips');
  const countEl = document.getElementById('debateEligibleCount');
  if (!wrap || typeof REGISTERED_TEENS === 'undefined') return;

  if (countEl) {
    countEl.textContent = `${DebateUIState.eligibleTeens.size} de ${REGISTERED_TEENS.length} selecionados`;
  }

  wrap.innerHTML = REGISTERED_TEENS.map(teen => {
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

function renderDebateEligibleChips() {
  renderEligibleTeenToggles();
}

function renderDebateTopicSelect() {
  const select = document.getElementById('debateTopicSelect');
  if (!select || typeof DEBATE_TOPICS === 'undefined') return;
  const currentVal = (!DebateUIState.selectedTopicMode || DebateUIState.selectedTopicMode === 'random')
    ? 'auto'
    : DebateUIState.selectedTopicMode;

  select.innerHTML = `<option value="auto">Automático (tema oficial da data / próximo inédito)</option>` +
    DEBATE_TOPICS.map(t => {
      const datePrefix = t.date ? `${formatDateBR(t.date)} · ` : '';
      return `<option value="${escapeHtml(t.id)}">${escapeHtml(datePrefix + t.title)}</option>`;
    }).join('');
  select.value = currentVal;
}

function renderActiveDebateCard(activeDraw) {
  const activeContainer = document.getElementById('activeDebateCardWrap')
    || document.getElementById('debateActiveResult');
  if (!activeContainer) return;

  if (!activeDraw) {
    activeContainer.innerHTML = `
      <div class="debate-empty-card">
        <h4>Nenhum Debate Mensal (Último Sábado) sorteado ainda para 2027</h4>
        <p>Faça o <strong>sorteio com 2 semanas de antecedência</strong> clicando em <strong>Sortear Grupos &amp; Tema</strong> acima para definir os dois grupos (Defesa Bíblica/IASD vs. Objeções Culturais), o tema oficial do mês e as fontes verificadas.</p>
      </div>
    `;
    return;
  }

  const topic = (Array.isArray(DEBATE_TOPICS) && DEBATE_TOPICS.find(t => t.id === activeDraw.topicId)) || {
    title: activeDraw.topicTitle || 'Tema Sorteado',
    category: activeDraw.topicCategory || 'Debate Mensal',
    guidingQuestion: '',
    defenseBrief: '',
    oppositionBrief: '',
    sources: { bible: [], egw: [], church: [], science: [], videos: [] }
  };

  const attendance = activeDraw.attendance || {};
  const renderMemberRow = (name) => {
    const status = attendance[name] || '';
    const statusBadge = status === 'present'
      ? '<span class="member-status-pill ok">✓ +80 pts</span>'
      : (status === 'absent'
        ? '<span class="member-status-pill penalty">✕ -75 pts</span>'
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
            title="Registrar apresentação no Debate Mensal (+80 pts)"
            data-debate-action="mark-outcome"
            data-draw-id="${escapeHtml(activeDraw.id)}"
            data-teen-name="${escapeHtml(name)}"
            data-outcome="present"
          >✓ +80</button>
          <button
            type="button"
            class="btn-member-penalty${status === 'absent' ? ' active' : ''}"
            title="Aplicar penalidade de ausência/sem estudo (-75 pts)"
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

  const articleIdAttr = activeContainer.id === 'debateActiveResult' ? '' : ' id="debateActiveResult"';

  activeContainer.innerHTML = `
    <article class="debate-result-card"${articleIdAttr}>
      <div class="debate-result-header">
        <div>
          <span class="debate-date-pill">Último Sábado · ${escapeHtml(formatDateBR(activeDraw.targetDate))}</span>
          <span class="debate-cat-pill">${escapeHtml(topic.category)}</span>
        </div>
        <span class="debate-rule-pill">+80 pts / -75 pts falta</span>
      </div>

      <h3 class="debate-topic-title">${escapeHtml(topic.title)}</h3>
      ${topic.guidingQuestion ? `<p class="debate-guiding-q">“${escapeHtml(topic.guidingQuestion)}”</p>` : ''}

      <div class="debate-groups-grid">
        <div class="debate-group-box defense">
          <div class="debate-group-head">
            <span class="debate-group-badge">Grupo A · A Favor</span>
            <h4>Defesa Bíblica &amp; IASD</h4>
          </div>
          ${topic.defenseBrief ? `<p class="debate-group-brief">${escapeHtml(topic.defenseBrief)}</p>` : ''}
          <ul class="debate-member-list">
            ${(activeDraw.defenseGroup || []).map(renderMemberRow).join('')}
          </ul>
        </div>

        <div class="debate-group-box opposition">
          <div class="debate-group-head">
            <span class="debate-group-badge">Grupo B · Oposição</span>
            <h4>Objeções &amp; Desafios Culturais</h4>
          </div>
          ${topic.oppositionBrief ? `<p class="debate-group-brief">${escapeHtml(topic.oppositionBrief)}</p>` : ''}
          <ul class="debate-member-list">
            ${(activeDraw.oppositionGroup || []).map(renderMemberRow).join('')}
          </ul>
        </div>
      </div>

      ${renderDebateScriptDetails()}
      ${renderDebateSourcesSection(topic.sources)}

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
          Copiar Texto do Sorteio
        </button>
      </div>
    </article>
  `;
}

function renderDebateHistory(draws, activeDraw) {
  const historyContainer = document.getElementById('debateHistoryList');
  if (!historyContainer) return;

  if (!Array.isArray(draws) || draws.length <= 1) {
    historyContainer.innerHTML = '';
    return;
  }

  historyContainer.innerHTML = `
    <div class="debate-history-section">
      <h4 class="debate-section-heading">Sorteios do Debate Mensal Registrados (${draws.length})</h4>
      <div class="debate-history-pills">
        ${draws.map(d => `
          <button
            type="button"
            class="debate-history-pill${activeDraw && d.id === activeDraw.id ? ' active' : ''}"
            data-debate-action="select-history"
            data-draw-id="${escapeHtml(d.id)}"
          >
            <strong>${escapeHtml(formatDateBR(d.targetDate))}</strong>
            <span>${escapeHtml(d.topicTitle || d.topicId)}</span>
          </button>
        `).join('')}
      </div>
    </div>
  `;
}

function renderCatalogSourceGroup(label, items) {
  if (!Array.isArray(items) || items.length === 0) return '';
  return `
    <div class="catalog-source-group">
      <strong>${escapeHtml(label)}:</strong>
      <ul class="catalog-source-list">
        ${items.map(renderDebateSourceItem).join('')}
      </ul>
    </div>
  `;
}

function renderDebateCatalog() {
  const catalogContainer = document.getElementById('debateCatalogWrap');
  if (!catalogContainer || typeof DEBATE_TOPICS === 'undefined') return;

  const totalTopics = DEBATE_TOPICS.length;
  const catalogLabel = `Catálogo Oficial (${totalTopics} Debates — 1º Semestre 2027)`;

  catalogContainer.innerHTML = `
    <div class="debate-catalog-section">
      <button
        type="button"
        class="btn-toggle-catalog"
        data-debate-action="toggle-catalog"
      >
        ${DebateUIState.showCatalog ? `▴ Ocultar ${escapeHtml(catalogLabel)}` : `▾ Ver ${escapeHtml(catalogLabel)}`}
      </button>
      ${DebateUIState.showCatalog ? `
        <div class="debate-catalog-grid">
          ${DEBATE_TOPICS.map((t, idx) => {
            const dateBadge = t.date ? formatDateBR(t.date) : '';
            const monthText = t.monthLabel ? `${t.monthLabel} · ` : '';
            const sources = t.sources || {};
            return `
              <div class="catalog-topic-card">
                <div class="catalog-topic-top">
                  <span class="catalog-num">#${idx + 1}</span>
                  ${dateBadge ? `<span class="debate-date-pill">${escapeHtml(monthText + dateBadge)}</span>` : ''}
                  <span class="debate-cat-pill">${escapeHtml(t.category)}</span>
                </div>
                <h5>${escapeHtml(t.title)}</h5>
                <p class="catalog-q">${escapeHtml(t.guidingQuestion)}</p>
                <div class="catalog-sources-mini">
                  ${renderCatalogSourceGroup('Bíblia', sources.bible)}
                  ${renderCatalogSourceGroup('Ellen G. White', sources.egw)}
                  ${renderCatalogSourceGroup('Manual / IASD', sources.church)}
                  ${renderCatalogSourceGroup('Ciência', sources.science)}
                  ${renderCatalogSourceGroup('Vídeo Verificado', sources.videos)}
                </div>
                <button
                  type="button"
                  class="btn-mini-link catalog-use-topic-btn"
                  data-debate-action="select-topic"
                  data-topic-id="${escapeHtml(t.id)}"
                >
                  Selecionar este tema no sorteio
                </button>
              </div>
            `;
          }).join('')}
        </div>
      ` : ''}
    </div>
  `;
}

function renderDebatesTab() {
  initDebateState();

  const dateInput = document.getElementById('debateTargetDate');
  const sizeSelect = document.getElementById('debateGroupSize');
  if (dateInput && !dateInput.value) dateInput.value = DebateUIState.targetDate;
  if (sizeSelect) sizeSelect.value = DebateUIState.groupSizeMode;

  renderDebateTopicSelect();
  renderEligibleTeenToggles();

  const draws = DebateDB.getAll();
  const activeDraw = draws.find(d => d.id === DebateUIState.activeDrawId) || draws[0] || null;
  if (activeDraw && !DebateUIState.activeDrawId) {
    DebateUIState.activeDrawId = activeDraw.id;
  }

  renderActiveDebateCard(activeDraw);
  renderDebateHistory(draws, activeDraw);
  renderDebateCatalog();
}
