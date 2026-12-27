/**
 * ─────────────────────────────────────────────────────────────
 * ESTADO CENTRALIZADO & UTILITÁRIOS DE AUDITORIA / WHATSAPP
 * Temporada 2027 (1ª e 2ª Semestres) + Arquivo 2026
 * ─────────────────────────────────────────────────────────────
 */
const APP_PUBLIC_URL = 'https://felipejunqueira.github.io/ChurchRankingApp/';
const MIN_LAUNCH_DATE_2027 = '2027-02-06';

function getInitialActiveSeason() {
  if (typeof getDefaultActiveSeason === 'function') {
    return getDefaultActiveSeason();
  }
  if (typeof SEASON_CONFIG !== 'undefined' && SEASON_CONFIG.activeSeason) {
    return SEASON_CONFIG.activeSeason;
  }
  return '2027-1';
}

function getInitialLaunchDate() {
  let candidate = '';
  if (typeof getActiveLaunchDateISO === 'function') {
    candidate = getActiveLaunchDateISO();
  } else if (typeof getLocalDateISO === 'function') {
    candidate = getLocalDateISO();
  }
  if (!candidate || candidate < MIN_LAUNCH_DATE_2027) {
    return MIN_LAUNCH_DATE_2027;
  }
  return candidate;
}

const AppState = {
  answers: new Array(questions.length).fill(null),
  activeCategory: 'all',
  activeSeason: getInitialActiveSeason(),
  launchDate: getInitialLaunchDate(),
  selectedTeenName: '',
  isSubmitting: false,
  showAllHistory: false,
  auditSearch: '',
  auditDate: 'all',
  auditQuickFilter: 'all', // 'all' | 'latest' | 'detailed'
  expandedAuditKeys: new Set(),
  recentSavedRecordId: '',

  setAnswer(index, choice) {
    this.answers[index] = choice;
  },
  getAnswer(index) {
    return this.answers[index];
  },
  calculateTotal() {
    return this.answers.reduce((acc, choice, idx) => {
      const q = questions[idx];
      if (!q) return acc;
      if (choice === 'yes') return acc + Number(q.value || 0);
      if (choice === 'no') return acc + Number(q.noValue || 0);
      return acc;
    }, 0);
  },
  getYesCount() {
    return this.answers.filter(a => a === 'yes').length;
  },
  getPositiveYesCount() {
    return this.answers.reduce((acc, choice, idx) => {
      const q = questions[idx];
      if (choice === 'yes' && q && !q.isPenalty && Number(q.value || 0) >= 0) {
        return acc + 1;
      }
      return acc;
    }, 0);
  },
  getPenaltyYesCount() {
    return this.answers.reduce((acc, choice, idx) => {
      const q = questions[idx];
      if (choice === 'yes' && q && (q.isPenalty || Number(q.value || 0) < 0)) {
        return acc + 1;
      }
      return acc;
    }, 0);
  },
  getPendingMandatoryCount() {
    return questions.reduce((acc, q, idx) => {
      if (q && Number(q.noValue || 0) < 0 && !q.optionalBlank && this.answers[idx] === null) {
        return acc + 1;
      }
      return acc;
    }, 0);
  },
  getPendingMandatoryPenalty() {
    return questions.reduce((acc, q, idx) => {
      if (q && Number(q.noValue || 0) < 0 && !q.optionalBlank && this.answers[idx] === null) {
        return acc + Number(q.noValue || 0);
      }
      return acc;
    }, 0);
  },
  getNoCount() {
    return this.answers.filter(a => a === 'no').length;
  },
  getAnsweredCount() {
    return this.answers.filter(a => a !== null).length;
  },
  hasAnyAnswer() {
    return this.answers.some(a => a !== null);
  },
  reset() {
    this.answers.fill(null);
  }
};

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeText(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

function getSignClass(num) {
  const n = Number(num || 0);
  if (n > 0) return ' is-positive';
  if (n < 0) return ' is-negative';
  return '';
}

function getTeenInitials(name) {
  const cleanName = String(name || '').trim();
  const matched = typeof REGISTERED_TEENS !== 'undefined' && Array.isArray(REGISTERED_TEENS)
    ? REGISTERED_TEENS.find(t => normalizeText(t.name) === normalizeText(cleanName))
    : null;

  if (matched && matched.initial) return matched.initial.toUpperCase();

  const asciiLetters = cleanName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z]/g, '')
    .toUpperCase();
  return (asciiLetters.slice(0, 2) || 'VS').padEnd(2, 'X');
}

function generateAuditCode(name, dateISO, total) {
  const parts = String(dateISO || '').split('-');
  const ddmm = parts.length === 3 ? `${parts[2]}${parts[1]}` : '0000';
  const initials = getTeenInitials(name);
  const rawNum = Math.round(Number(total || 0));
  const token = rawNum < 0 ? `N${Math.abs(rawNum)}` : String(rawNum);
  return `#AUD-${ddmm}-${initials}-${token}`;
}

function getRecordAuditCode(sub) {
  if (!sub) return '';
  if (sub.auditCode) return String(sub.auditCode);
  if (sub.audit_code) return String(sub.audit_code);
  if (typeof extractAuditCode === 'function') {
    return extractAuditCode(sub.answers, '');
  }
  const answers = Array.isArray(sub.answers) ? sub.answers : [];
  for (const ans of answers) {
    if (ans && (ans.audit_code || ans.auditCode)) {
      return String(ans.audit_code || ans.auditCode);
    }
  }
  return '';
}

function isRecordWhatsappConfirmed(sub) {
  if (!sub) return false;
  if (sub.whatsappConfirmed === true) return true;
  if (typeof extractWhatsappConfirmed === 'function') {
    return extractWhatsappConfirmed(sub.answers);
  }
  return Array.isArray(sub.answers) && sub.answers.some(
    a => a && (a.whatsapp_confirmed === true || a.whatsappConfirmed === true)
  );
}

function getYesItems(sub) {
  const answers = Array.isArray(sub && sub.answers) ? sub.answers : [];
  return answers
    .filter(a => a && (a.choice === 'yes' || a.escolha === 'SIM'))
    .map(a => ({
      index: typeof a.index === 'number' ? a.index : 999,
      id: a.id || '',
      text: a.text || a.item || '',
      value: Number(a.value ?? a.pontos ?? 0),
      noValue: Number(a.noValue ?? 0),
      category: a.category || a.categoria || ''
    }))
    .sort((a, b) => a.index - b.index);
}

function getNoItems(sub) {
  const answers = Array.isArray(sub && sub.answers) ? sub.answers : [];
  return answers
    .filter(a => {
      if (!a) return false;
      const esc = String(a.escolha || '').toUpperCase();
      return a.choice === 'no' || esc === 'NÃO' || esc === 'NAO';
    })
    .map(a => {
      const resolvedNoValue = Number(a.noValue ?? (Number(a.pontos || 0) < 0 ? a.pontos : 0));
      return {
        index: typeof a.index === 'number' ? a.index : 999,
        id: a.id || '',
        text: a.text || a.item || '',
        value: Number(a.value ?? a.pontos ?? 0),
        noValue: resolvedNoValue,
        category: a.category || a.categoria || ''
      };
    })
    .sort((a, b) => a.index - b.index);
}

function isHistoricRecord(sub) {
  const answers = Array.isArray(sub && sub.answers) ? sub.answers : [];
  if (answers.length === 0) return true;
  const hasDetailedChoice = answers.some(a => {
    if (!a) return false;
    const esc = String(a.escolha || '').toUpperCase();
    return a.choice === 'yes' || a.choice === 'no' || esc === 'SIM' || esc === 'NÃO' || esc === 'NAO';
  });
  if (hasDetailedChoice) return false;
  return answers.some(a => a && (a.choice === 'historic' || a.escolha === 'HISTORICO'));
}

function formatDateWeekdayBR(dateISO) {
  if (!dateISO) return '';
  const parts = String(dateISO).split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return formatDateBR(dateISO);
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  const weekday = dt.toLocaleDateString('pt-BR', { weekday: 'long' });
  const capWeekday = weekday.charAt(0).toUpperCase() + weekday.slice(1);
  return `${capWeekday}, ${formatDateBR(dateISO)}`;
}

function formatSubmittedTimeBR(sub) {
  if (!sub || isHistoricRecord(sub)) return '';
  const raw = sub.submitted_at || sub.submittedAt || '';
  if (!raw) return '';
  const ms = Date.parse(raw);
  if (!Number.isFinite(ms)) return '';
  return new Date(ms).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

function buildWhatsAppMessage({
  name,
  date,
  total,
  yesItems = [],
  penaltyItems = null,
  deductedNoItems = [],
  auditCode = '',
  isHistoric = false
}) {
  const dateFormatted = formatDateBR(date);
  const totalNum = Number(total || 0);

  const safeYes = Array.isArray(yesItems) ? yesItems : [];
  const positiveItems = safeYes.filter(item => Number(item.value || 0) >= 0);
  const resolvedPenalties = Array.isArray(penaltyItems)
    ? penaltyItems
    : safeYes.filter(item => Number(item.value || 0) < 0);
  const resolvedDeductedNo = Array.isArray(deductedNoItems) ? deductedNoItems : [];

  let msg = `*ESCOLA SABATINA DOS ADOLESCENTES*\n`;
  msg += `*Adolescente:* ${name}\n`;
  msg += `*Data:* ${dateFormatted}\n`;
  msg += `*Pontuação da semana:* ${formatSignedPoints(totalNum)} pontos\n`;
  if (auditCode) {
    msg += `*Código de Auditoria:* ${auditCode}\n`;
  }
  msg += `\n`;

  if (isHistoric) {
    msg += `Registro histórico consolidado (anterior ao detalhamento por item).\n`;
  } else {
    if (positiveItems.length > 0) {
      msg += `*Atividades cumpridas (${positiveItems.length}):*\n`;
      positiveItems.forEach((item, idx) => {
        msg += `${idx + 1}. ${item.text} (${formatSignedPoints(item.value)} pts)\n`;
      });
    } else {
      msg += `*Atividades cumpridas:* Nenhuma marcada.\n`;
    }

    if (resolvedDeductedNo.length > 0) {
      msg += `\n*Obrigatórios não cumpridos (descontos):*\n`;
      resolvedDeductedNo.forEach((item, idx) => {
        const val = Number(item.noValue ?? item.value ?? 0);
        msg += `${idx + 1}. ${item.text} (${formatSignedPoints(val)} pts)\n`;
      });
    }

    if (resolvedPenalties.length > 0) {
      msg += `\n*Penalidades aplicadas:*\n`;
      resolvedPenalties.forEach((item, idx) => {
        msg += `${idx + 1}. ${item.text} (${formatSignedPoints(item.value)} pts)\n`;
      });
    }
  }

  msg += `\nConferência e auditoria no Ranking:\n${APP_PUBLIC_URL}`;
  return msg;
}

function buildWhatsAppShareUrl(params) {
  const msg = buildWhatsAppMessage(params);
  return `https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`;
}

function findTeenRecordForDate(name, dateISO) {
  if (!name || !dateISO) return null;
  if (typeof TeenDB.findRecord === 'function') {
    return TeenDB.findRecord(name, dateISO);
  }
  const targetName = normalizeText(name);
  return TeenDB.getAll().find(
    r => r && r.date === dateISO && normalizeText(r.name) === targetName
  ) || null;
}

function copyTextToClipboard(text) {
  if (!text) return Promise.resolve(false);
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    return navigator.clipboard.writeText(text).then(() => true).catch(() => fallbackCopyText(text));
  }
  return Promise.resolve(fallbackCopyText(text));
}

function fallbackCopyText(text) {
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return Boolean(ok);
  } catch {
    return false;
  }
}

/**
 * ─────────────────────────────────────────────────────────────
 * DATA DE LANÇAMENTO & TEMPORADA ATIVA (2027)
 * ─────────────────────────────────────────────────────────────
 */

function getSelectedLaunchDateISO() {
  const input = document.getElementById('scoreDateInput');
  const raw = (input && input.value) ? input.value : AppState.launchDate;
  if (!raw || raw < MIN_LAUNCH_DATE_2027) {
    return getInitialLaunchDate();
  }
  return raw;
}

function getSeasonShortLabel(seasonId) {
  if (typeof getSeasonMeta === 'function') {
    const meta = getSeasonMeta(seasonId);
    if (meta && (meta.shortLabel || meta.label)) {
      return meta.shortLabel || meta.label;
    }
  }
  if (seasonId === '2027-2') return '2ª Temp 2027';
  if (seasonId === '2026') return 'Arquivo 2026';
  return '1ª Temp 2027';
}

function updateScoreSeasonBadge(dateISO) {
  const badge = document.getElementById('scoreSeasonBadge');
  if (!badge) return;
  const seasonId = typeof getSeasonForDate === 'function'
    ? getSeasonForDate(dateISO)
    : (dateISO >= '2027-07-24' ? '2027-2' : '2027-1');
  badge.textContent = getSeasonShortLabel(seasonId);
  badge.dataset.season = seasonId;
}

function initScoreDateControl() {
  const input = document.getElementById('scoreDateInput');
  const defaultDate = getInitialLaunchDate();
  AppState.launchDate = defaultDate;

  if (input) {
    input.min = MIN_LAUNCH_DATE_2027;
    if (!input.value || input.value < MIN_LAUNCH_DATE_2027) {
      input.value = defaultDate;
    } else {
      AppState.launchDate = input.value;
    }
  }

  updateScoreSeasonBadge(AppState.launchDate);
  updateTodaySubmissionBanner();
}

function onScoreDateChange(val) {
  const input = document.getElementById('scoreDateInput');
  let nextDate = String(val || '').trim();

  if (!nextDate || nextDate < MIN_LAUNCH_DATE_2027) {
    nextDate = MIN_LAUNCH_DATE_2027;
    if (input) input.value = nextDate;
    showActionToast('Lançamentos permitidos apenas a partir de 06/02/2027 (Arquivo 2026 é somente leitura).');
  }

  AppState.launchDate = nextDate;
  if (input && input.value !== nextDate) input.value = nextDate;
  updateScoreSeasonBadge(nextDate);
  updateTodaySubmissionBanner();
}

/**
 * ─────────────────────────────────────────────────────────────
 * INTERFACE DO USUÁRIO & COMPONENTES VISUAIS
 * ─────────────────────────────────────────────────────────────
 */

function setupAutoDate() {
  initScoreDateControl();
}

function setupTeenSelector() {
  const grid = document.getElementById('teenGrid');
  const select = document.getElementById('teenSelect');

  if (!grid || !select) return;

  grid.innerHTML = '';
  select.innerHTML = '<option value="">-- Escolher na lista --</option>';

  const lastUser = TeenDB.getLastUser();
  const initialChoice = (lastUser && lastUser.name) ? String(lastUser.name).trim() : '';

  REGISTERED_TEENS.forEach(teen => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'teen-chip';
    chip.id = `teen-chip-${teen.name.replace(/\s+/g, '_')}`;
    chip.setAttribute('aria-pressed', 'false');
    chip.addEventListener('click', () => selectTeen(teen.name));

    chip.innerHTML = `
      <div class="teen-avatar">${escapeHtml(teen.initial)}</div>
      <div class="teen-name-text">${escapeHtml(teen.name)}</div>
      <span class="teen-chip-check" aria-hidden="true">✓</span>
    `;
    grid.appendChild(chip);

    const opt = document.createElement('option');
    opt.value = teen.name;
    opt.textContent = teen.name;
    select.appendChild(opt);
  });

  const visitorChip = document.createElement('button');
  visitorChip.type = 'button';
  visitorChip.className = 'teen-chip teen-chip-visitor';
  visitorChip.id = 'teen-chip-visitor';
  visitorChip.setAttribute('aria-pressed', 'false');
  visitorChip.addEventListener('click', () => promptCustomVisitor());
  visitorChip.innerHTML = `
    <div class="teen-avatar">+</div>
    <div class="teen-name-text">Visitante</div>
    <span class="teen-chip-check" aria-hidden="true">✓</span>
  `;
  grid.appendChild(visitorChip);

  const visitorOpt = document.createElement('option');
  visitorOpt.value = '__custom__';
  visitorOpt.textContent = '+ Adicionar Visitante';
  select.appendChild(visitorOpt);

  const visitorInput = document.getElementById('visitorNameInput');
  if (visitorInput && !visitorInput.dataset.bound) {
    visitorInput.dataset.bound = 'true';
    visitorInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        confirmVisitorInline();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        cancelVisitorInline();
      }
    });
  }

  if (initialChoice) {
    const isRegistered = REGISTERED_TEENS.some(t => normalizeText(t.name) === normalizeText(initialChoice));
    if (!isRegistered) {
      ensureVisitorOption(initialChoice);
    }
    selectTeen(initialChoice, !isRegistered);
  } else {
    updateStickyTeenBadge();
    updateTodaySubmissionBanner();
  }
}

function ensureVisitorOption(cleanName) {
  const select = document.getElementById('teenSelect');
  if (!select || !cleanName) return;
  const optionsArr = Array.from(select.options || []);
  const exists = optionsArr.some(o => normalizeText(o.value) === normalizeText(cleanName));
  if (!exists) {
    const newOpt = document.createElement('option');
    newOpt.value = cleanName;
    newOpt.textContent = `${cleanName} (Visitante)`;
    const customOpt = select.querySelector('option[value="__custom__"]');
    if (customOpt) select.insertBefore(newOpt, customOpt);
    else select.appendChild(newOpt);
  }
}

function promptCustomVisitor() {
  const wrap = document.getElementById('visitorInputWrap');
  const input = document.getElementById('visitorNameInput');
  if (wrap && input) {
    wrap.hidden = false;
    input.value = '';
    input.focus();
    return;
  }

  const custom = prompt('Digite o nome do visitante ou novo adolescente:');
  if (custom && custom.trim()) {
    const clean = custom.trim().replace(/["<>]/g, '').slice(0, 30);
    if (!clean) return;
    ensureVisitorOption(clean);
    selectTeen(clean, true);
  }
}

function confirmVisitorInline() {
  const wrap = document.getElementById('visitorInputWrap');
  const input = document.getElementById('visitorNameInput');
  if (!input) return;

  const clean = (input.value || '').trim().replace(/["<>]/g, '').slice(0, 30);
  if (!clean) {
    input.focus();
    showActionToast('Digite o nome do visitante para continuar.');
    return;
  }

  const existing = REGISTERED_TEENS.find(t => normalizeText(t.name) === normalizeText(clean));
  if (existing) {
    if (wrap) wrap.hidden = true;
    selectTeen(existing.name, false);
    return;
  }

  ensureVisitorOption(clean);
  if (wrap) wrap.hidden = true;
  selectTeen(clean, true);
}

function cancelVisitorInline() {
  const wrap = document.getElementById('visitorInputWrap');
  if (wrap) wrap.hidden = true;
  const select = document.getElementById('teenSelect');
  if (select) select.value = AppState.selectedTeenName || '';
}

function selectTeen(name, isVisitor = false) {
  if (AppState.selectedTeenName && normalizeText(AppState.selectedTeenName) !== normalizeText(name) && AppState.hasAnyAnswer()) {
    AppState.reset();
    buildQuestionsUI();
    updateTotal();
    updateProgress();
  }

  AppState.selectedTeenName = name;

  const visitorWrap = document.getElementById('visitorInputWrap');
  if (visitorWrap) visitorWrap.hidden = true;

  document.querySelectorAll('.teen-chip').forEach(chip => {
    chip.classList.remove('selected');
    chip.setAttribute('aria-pressed', 'false');
  });

  const safeId = `teen-chip-${name.replace(/\s+/g, '_')}`;
  let activeChip = document.getElementById(safeId);

  if (!activeChip && isVisitor) {
    activeChip = document.getElementById('teen-chip-visitor');
    if (activeChip) {
      const nameText = activeChip.querySelector('.teen-name-text');
      if (nameText) nameText.textContent = name;
    }
  } else if (activeChip) {
    const visitorChip = document.getElementById('teen-chip-visitor');
    if (visitorChip) {
      const nameText = visitorChip.querySelector('.teen-name-text');
      if (nameText) nameText.textContent = 'Visitante';
    }
  }

  if (activeChip) {
    activeChip.classList.add('selected');
    activeChip.setAttribute('aria-pressed', 'true');
  }

  const select = document.getElementById('teenSelect');
  if (select) {
    const optionsArr = Array.from(select.options || []);
    const match = optionsArr.some(o => o.value === name);
    select.value = match ? name : '';
  }

  const preview = document.getElementById('selectedNamePreview');
  if (preview) {
    preview.textContent = name ? (isVisitor ? `${name} (Visitante)` : name) : 'Nenhum nome selecionado';
  }

  updateStickyTeenBadge();
  updateTodaySubmissionBanner();
}

function updateStickyTeenBadge() {
  const pill = document.getElementById('selectedTeenStickyBadge');
  const label = document.getElementById('selectedTeenStickyName');
  if (!pill || !label) return;

  if (AppState.selectedTeenName) {
    pill.classList.remove('is-missing');
    label.textContent = AppState.selectedTeenName;
  } else {
    pill.classList.add('is-missing');
    label.textContent = 'Escolha seu nome';
  }
}

function updateTodaySubmissionBanner() {
  const banner = document.getElementById('todaySubmissionBanner');
  if (!banner) return;

  if (!AppState.selectedTeenName) {
    banner.hidden = true;
    return;
  }

  const targetDateISO = getSelectedLaunchDateISO();
  const todayRec = findTeenRecordForDate(AppState.selectedTeenName, targetDateISO);
  if (!todayRec || isHistoricRecord(todayRec)) {
    banner.hidden = true;
    return;
  }

  const yesItems = getYesItems(todayRec);
  const positiveCount = yesItems.filter(a => Number(a.value || 0) >= 0).length;
  const auditCode = getRecordAuditCode(todayRec);
  const waConfirmed = isRecordWhatsappConfirmed(todayRec);

  const titleEl = document.getElementById('todaySavedTitle');
  const metaEl = document.getElementById('todaySavedMeta');
  const ptsEl = document.getElementById('todaySavedPts');

  if (titleEl) {
    titleEl.textContent = `Lançamento de ${formatDateBR(targetDateISO)} salvo (${AppState.selectedTeenName})`;
  }
  if (metaEl) {
    const parts = [
      `${positiveCount} ${positiveCount === 1 ? 'atividade' : 'atividades'}`,
      auditCode || null,
      waConfirmed ? '✓ WhatsApp confirmado' : 'Aguardando confirmação WhatsApp'
    ].filter(Boolean);
    metaEl.textContent = parts.join(' · ');
  }
  if (ptsEl) {
    const tVal = Number(todayRec.total || 0);
    ptsEl.textContent = `${formatSignedPoints(tVal)} pts`;
    ptsEl.classList.toggle('is-positive', tVal > 0);
    ptsEl.classList.toggle('is-negative', tVal < 0);
  }

  banner.hidden = false;
}

const updateTodayStatusBanner = updateTodaySubmissionBanner;

function loadTodaySubmissionIntoForm() {
  if (!AppState.selectedTeenName) return;
  const targetDateISO = getSelectedLaunchDateISO();
  const todayRec = findTeenRecordForDate(AppState.selectedTeenName, targetDateISO);
  if (!todayRec || isHistoricRecord(todayRec)) {
    showActionToast(`Nenhum lançamento detalhado encontrado para ${formatDateBR(targetDateISO)}.`);
    return;
  }

  AppState.reset();
  const answers = Array.isArray(todayRec.answers) ? todayRec.answers : [];
  const usedExclusiveGroups = new Set();

  questions.forEach((q, idx) => {
    const targetText = normalizeText(q.text);
    const match = answers.find(a =>
      a && ((q.id && a.id && a.id === q.id) || normalizeText(a.text || a.item) === targetText)
    ) || answers.find(a =>
      a && !(a.text || a.item) && typeof a.index === 'number' && a.index === idx
    );

    if (q.id === 'debate_mensal_bonus') {
      const legacyPenalty = answers.find(a =>
        a && (a.id === 'penalidade_debate' || normalizeText(a.text || a.item) === normalizeText('Debate Mensal: faltou ou veio sem estudo'))
        && (a.choice === 'yes' || a.escolha === 'SIM')
      );
      if (legacyPenalty && (!match || !(match.choice === 'yes' || match.escolha === 'SIM'))) {
        AppState.setAnswer(idx, 'no');
        return;
      }
    }

    if (!match) {
      AppState.setAnswer(idx, null);
      return;
    }

    const isYes = match.choice === 'yes' || match.escolha === 'SIM';
    if (isYes) {
      if (q.exclusiveGroup) {
        if (usedExclusiveGroups.has(q.exclusiveGroup)) {
          AppState.setAnswer(idx, null);
          return;
        }
        usedExclusiveGroups.add(q.exclusiveGroup);
      }
      AppState.setAnswer(idx, 'yes');
    } else if (q.optionalBlank && Number(match.noValue ?? match.pontos ?? 0) === 0) {
      AppState.setAnswer(idx, null);
    } else {
      AppState.setAnswer(idx, 'no');
    }
  });

  buildQuestionsUI();
  updateTotal();
  updateProgress();
  showActionToast(`Respostas de ${formatDateBR(targetDateISO)} de ${AppState.selectedTeenName} carregadas!`);
}

function viewSelectedTeenTodayInAudit() {
  if (!AppState.selectedTeenName) return;
  const targetName = AppState.selectedTeenName;
  const targetDateISO = getSelectedLaunchDateISO();
  const todayRec = findTeenRecordForDate(targetName, targetDateISO);

  if (typeof getSeasonForDate === 'function') {
    AppState.activeSeason = getSeasonForDate(targetDateISO);
  }

  switchTab('rank', { skipScrollTop: true });
  if (todayRec) {
    const recKey = getRecordKey(todayRec);
    AppState.recentSavedRecordId = recKey;
  }
  filterAuditByTeen(targetName);
}

function onSelectChange(val) {
  if (!val) return;
  if (val === '__custom__') {
    promptCustomVisitor();
    return;
  }
  const isRegistered = REGISTERED_TEENS.some(t => normalizeText(t.name) === normalizeText(val));
  selectTeen(val, !isRegistered);
}

const DEFAULT_QUESTION_SECTIONS = [
  { id: 'obrigatorios', label: 'Obrigatórios', subtitle: 'Compromissos semanais que descontam pontos se não cumpridos', tone: 'mandatory' },
  { id: 'lideranca', label: 'Liderança & Missão', subtitle: 'Atuação na classe, visitas, estudos bíblicos e debates', tone: 'highlight' },
  { id: 'rotina', label: 'Rotina', subtitle: 'Zelo, ofertas, apontamentos e participação da semana', tone: 'routine' },
  { id: 'penalidades', label: 'Penalidades', subtitle: 'Descontos por ausência, atraso ou falta no debate', tone: 'penalty' }
];

const SECTION_TONE_FALLBACKS = {
  obrigatorios: 'mandatory',
  lideranca: 'highlight',
  rotina: 'routine',
  penalidades: 'penalty'
};

function getQuestionSections() {
  if (typeof QUESTION_SECTIONS !== 'undefined' && Array.isArray(QUESTION_SECTIONS) && QUESTION_SECTIONS.length > 0) {
    return QUESTION_SECTIONS.map(sec => ({
      id: sec.id,
      label: sec.label || sec.title || sec.id,
      subtitle: sec.subtitle || sec.description || '',
      tone: sec.tone || SECTION_TONE_FALLBACKS[sec.id] || 'routine'
    }));
  }
  return DEFAULT_QUESTION_SECTIONS;
}

function getQuestionSectionId(q) {
  if (q && q.section) return q.section;
  if (q && (q.isPenalty || Number(q.value || 0) < 0)) return 'penalidades';
  if (q && Number(q.noValue || 0) < 0 && !q.optionalBlank) return 'obrigatorios';
  if (q && (q.group === 'Liderança' || q.group === 'Missão')) return 'lideranca';
  return 'rotina';
}

function updateCategoryPillsCounts() {
  const pills = document.querySelectorAll('#filterPills .pill-btn');
  if (!pills.length) return;

  const labelMap = {
    all: 'Todos',
    obrigatorios: 'Obrigatórios',
    lideranca: 'Liderança & Missão',
    rotina: 'Rotina',
    penalidades: 'Penalidades'
  };

  pills.forEach(btn => {
    const secId = btn.dataset.section || btn.dataset.category || 'all';
    const matchingIndices = [];
    questions.forEach((q, idx) => {
      if (secId === 'all' || getQuestionSectionId(q) === secId) matchingIndices.push(idx);
    });
    const yesInSec = matchingIndices.filter(idx => AppState.getAnswer(idx) === 'yes').length;
    const baseLabel = labelMap[secId] || secId;

    if (yesInSec > 0) {
      const symbol = secId === 'penalidades' ? '⚠' : '✓';
      btn.textContent = `${baseLabel} (${matchingIndices.length} · ${symbol}${yesInSec})`;
    } else {
      btn.textContent = `${baseLabel} (${matchingIndices.length})`;
    }
  });
}

function buildQuestionsUI() {
  const list = document.getElementById('questionsList');
  if (!list) return;
  list.innerHTML = '';

  const sections = getQuestionSections();
  const grouped = new Map();
  sections.forEach(sec => grouped.set(sec.id, []));

  questions.forEach((q, i) => {
    const secId = getQuestionSectionId(q);
    if (!grouped.has(secId)) grouped.set(secId, []);
    grouped.get(secId).push({ q, i });
  });

  sections.forEach(sec => {
    const items = grouped.get(sec.id) || [];
    if (items.length === 0) return;

    const isSectionVisible = AppState.activeCategory === 'all' || AppState.activeCategory === sec.id;
    const groupEl = document.createElement('div');
    groupEl.className = `q-section-group tone-${sec.tone}`;
    groupEl.dataset.section = sec.id;
    groupEl.hidden = !isSectionVisible;

    groupEl.innerHTML = `
      <div class="q-section-header">
        <div class="q-section-title-row">
          <span class="q-section-title">${escapeHtml(sec.label)}</span>
          <span class="q-section-count">${items.length} ${items.length === 1 ? 'item' : 'itens'}</span>
        </div>
        ${sec.subtitle ? `<p class="q-section-subtitle">${escapeHtml(sec.subtitle)}</p>` : ''}
      </div>
      <div class="q-section-cards"></div>
    `;

    const cardsWrap = groupEl.querySelector('.q-section-cards');

    items.forEach(({ q, i }) => {
      const currentChoice = AppState.getAnswer(i);
      const isPenalty = Boolean(q.isPenalty || Number(q.value || 0) < 0);
      const hasNegativeNo = Number(q.noValue || 0) < 0;
      const isOptionalBlank = Boolean(q.optionalBlank);
      const isMandatory = hasNegativeNo && !isOptionalBlank;
      const badgeSignClass = getSignClass(q.value);

      const card = document.createElement('div');
      const cardClasses = ['question-card'];
      if (isPenalty) cardClasses.push('is-penalty');
      if (isMandatory) cardClasses.push('is-mandatory');
      if (currentChoice === 'yes') cardClasses.push('answered-yes');
      if (currentChoice === 'no') cardClasses.push('answered-no');
      card.className = cardClasses.join(' ');
      card.id = `card-${i}`;

      const mandatoryPillHtml = isMandatory
        ? `<span class="q-mandatory-pill">Obrigatório (${formatSignedPoints(q.noValue)} se não)</span>`
        : (hasNegativeNo && isOptionalBlank
          ? `<span class="q-mandatory-pill">Último Sábado (${formatSignedPoints(q.value)} / ${formatSignedPoints(q.noValue)})</span>`
          : '');

      const yesBtnLabel = isPenalty
        ? `Aplicar (${formatSignedPoints(q.value)})`
        : `Sim (${formatSignedPoints(q.value)})`;
      const noBtnLabel = isPenalty
        ? 'Não (0)'
        : (hasNegativeNo ? `Não (${formatSignedPoints(q.noValue)})` : 'Não');

      card.innerHTML = `
        <div class="q-top-row">
          <div class="q-body">
            <div class="q-tags-row">
              <span class="q-cat-tag">${escapeHtml(q.category)}</span>
              ${mandatoryPillHtml}
            </div>
            <div class="q-text">${escapeHtml(q.text)}</div>
            ${q.note ? `<div class="q-note">${escapeHtml(q.note)}</div>` : ''}
          </div>
          <span class="q-points-badge${badgeSignClass}">${formatSignedPoints(q.value)} pts</span>
        </div>
        <div class="btn-group">
          <button
            type="button"
            class="btn-choice btn-yes${currentChoice === 'yes' ? ' selected' : ''}"
            id="yes-${i}"
            aria-pressed="${currentChoice === 'yes' ? 'true' : 'false'}"
            onclick="answer(${i}, 'yes')"
          >
            ${yesBtnLabel}
          </button>
          <button
            type="button"
            class="btn-choice btn-no${currentChoice === 'no' ? ' selected' : ''}"
            id="no-${i}"
            aria-pressed="${currentChoice === 'no' ? 'true' : 'false'}"
            onclick="answer(${i}, 'no')"
          >
            ${noBtnLabel}
          </button>
        </div>
      `;
      cardsWrap.appendChild(card);
    });

    list.appendChild(groupEl);
  });

  updateCategoryPillsCounts();
  updateStickySummary();
}

function checkCategoryMatch(question, filter) {
  return filter === 'all' || getQuestionSectionId(question) === filter;
}

function filterCategory(sectionId, btn) {
  AppState.activeCategory = sectionId || 'all';
  document.querySelectorAll('#filterPills .pill-btn').forEach(b => {
    const bSec = b.dataset.section || b.dataset.category || 'all';
    const isActive = btn ? b === btn : bSec === AppState.activeCategory;
    b.classList.toggle('active', isActive);
    b.setAttribute('aria-pressed', String(isActive));
  });

  document.querySelectorAll('#questionsList .q-section-group').forEach(groupEl => {
    const secId = groupEl.dataset.section || '';
    groupEl.hidden = !(AppState.activeCategory === 'all' || secId === AppState.activeCategory);
  });
}

function answer(index, choice) {
  const currentQ = questions[index];
  const nextChoice = (currentQ && currentQ.optionalBlank && AppState.getAnswer(index) === choice)
    ? null
    : choice;
  AppState.setAnswer(index, nextChoice);

  if (nextChoice === 'yes' && currentQ && currentQ.exclusiveGroup) {
    questions.forEach((otherQ, otherIdx) => {
      if (otherIdx !== index && otherQ.exclusiveGroup === currentQ.exclusiveGroup && AppState.getAnswer(otherIdx) === 'yes') {
        AppState.setAnswer(otherIdx, null);
        const otherCard = document.getElementById(`card-${otherIdx}`);
        const otherYes = document.getElementById(`yes-${otherIdx}`);
        const otherNo = document.getElementById(`no-${otherIdx}`);
        if (otherYes) {
          otherYes.classList.remove('selected');
          otherYes.setAttribute('aria-pressed', 'false');
        }
        if (otherNo) {
          otherNo.classList.remove('selected');
          otherNo.setAttribute('aria-pressed', 'false');
        }
        if (otherCard) {
          otherCard.classList.remove('answered-yes', 'answered-no');
        }
      }
    });
  }

  if (navigator.vibrate) navigator.vibrate(20);

  const card = document.getElementById(`card-${index}`);
  const yesBtn = document.getElementById(`yes-${index}`);
  const noBtn = document.getElementById(`no-${index}`);

  if (yesBtn) {
    yesBtn.classList.toggle('selected', nextChoice === 'yes');
    yesBtn.setAttribute('aria-pressed', String(nextChoice === 'yes'));
  }
  if (noBtn) {
    noBtn.classList.toggle('selected', nextChoice === 'no');
    noBtn.setAttribute('aria-pressed', String(nextChoice === 'no'));
  }

  if (card) {
    card.classList.toggle('answered-yes', nextChoice === 'yes');
    card.classList.toggle('answered-no', nextChoice === 'no');
  }

  updateCategoryPillsCounts();
  updateTotal();
  updateProgress();
}

function updateStickySummary() {
  const badge = document.getElementById('selectedItemsBadge');
  const textEl = document.getElementById('selectedItemsText');
  if (!badge || !textEl) return;

  const posYes = AppState.getPositiveYesCount();
  const penYes = AppState.getPenaltyYesCount();
  const pendingMand = AppState.getPendingMandatoryCount();
  const pendingMandPts = AppState.getPendingMandatoryPenalty();

  badge.classList.toggle('has-items', posYes > 0 && penYes === 0 && pendingMand === 0);
  badge.classList.toggle('has-pending', pendingMand > 0 && penYes === 0);
  badge.classList.toggle('has-penalties', penYes > 0);

  if (posYes === 0 && penYes === 0) {
    if (pendingMand > 0) {
      textEl.textContent = `${pendingMand} ${pendingMand === 1 ? 'obrigatório pendente' : 'obrigatórios pendentes'}`;
    } else {
      textEl.textContent = '0 atividades marcadas';
    }
    return;
  }

  const parts = [
    `${posYes} ${posYes === 1 ? 'atividade' : 'atividades'}`
  ];
  if (penYes > 0) {
    parts.push(`${penYes} ${penYes === 1 ? 'penalidade' : 'penalidades'}`);
  }
  if (pendingMand > 0) {
    parts.push(`${pendingMand} obrig. em branco (${formatSignedPoints(pendingMandPts)} pts)`);
  }

  textEl.textContent = parts.join(' · ');
}

function updateTotal() {
  const total = AppState.calculateTotal();
  const el = document.getElementById('totalScore');
  if (el) {
    el.textContent = `${formatSignedPoints(total)} pts`;
    el.classList.toggle('is-positive', total > 0);
    el.classList.toggle('is-negative', total < 0);
    if (typeof el.animate === 'function') {
      el.animate([
        { transform: 'scale(1)' },
        { transform: 'scale(1.12)' },
        { transform: 'scale(1)' }
      ], {
        duration: 210,
        easing: 'cubic-bezier(0.175, 0.885, 0.32, 1.275)'
      });
    }
  }
  updateStickySummary();
}

function updateProgress() {
  const answered = AppState.getAnsweredCount();
  const posYes = AppState.getPositiveYesCount();
  const penYes = AppState.getPenaltyYesCount();
  const noCount = AppState.getNoCount();
  const pendingMand = AppState.getPendingMandatoryCount();
  const pendingMandPts = AppState.getPendingMandatoryPenalty();
  const blankCount = Math.max(0, questions.length - answered);
  const total = questions.length;
  const pct = total > 0 ? Math.round((answered / total) * 100) : 0;

  const label = document.getElementById('progressText');
  const fill = document.getElementById('progressFill');
  const track = document.querySelector('.progress-track');
  const breakdown = document.getElementById('progressBreakdown');

  if (label) label.textContent = `${answered} de ${total} (${pct}%)`;
  if (fill) fill.style.width = `${pct}%`;
  if (track) track.setAttribute('aria-valuenow', String(pct));

  if (breakdown) {
    const chips = [
      `<span class="breakdown-chip yes">${posYes} Sim</span>`
    ];
    if (penYes > 0) {
      chips.push(`<span class="breakdown-chip penalty">${penYes} ${penYes === 1 ? 'Penalidade' : 'Penalidades'}</span>`);
    }
    chips.push(`<span class="breakdown-chip no">${noCount} Não</span>`);
    if (pendingMand > 0) {
      chips.push(
        `<span class="breakdown-chip mandatory-pending">${pendingMand} ${pendingMand === 1 ? 'obrigatório em branco' : 'obrigatórios em branco'} (${formatSignedPoints(pendingMandPts)} pts se não marcados)</span>`
      );
    }
    chips.push(`<span class="breakdown-chip blank">${blankCount} em branco</span>`);
    breakdown.innerHTML = chips.join('');
  }

  updateStickySummary();
}

function resetForm() {
  AppState.reset();
  buildQuestionsUI();
  updateTotal();
  updateProgress();
}

function resetAll() {
  if (AppState.hasAnyAnswer()) {
    if (!confirm('Deseja zerar as respostas da pontuação atual?')) return;
  }
  resetForm();
}

function normalizeSeasonId(season) {
  if (season === '2027-1' || season === '2027-2') {
    return season;
  }
  const fallback = getInitialActiveSeason();
  return (fallback === '2027-2') ? '2027-2' : '2027-1';
}

function setRankingSeason(season) {
  const resolved = normalizeSeasonId(season);
  AppState.activeSeason = resolved;
  AppState.auditDate = 'all';
  AppState.auditQuickFilter = 'all';
  AppState.expandedAuditKeys.clear();
  const dateSelect = document.getElementById('auditDateFilter');
  if (dateSelect) dateSelect.value = 'all';
  renderRanking();
}

function switchTab(tab, options = {}) {
  const isScore = tab === 'score';
  const isDebates = tab === 'debates';
  const isRank = tab === 'rank';

  const tabScore = document.getElementById('tabScore');
  const tabDebates = document.getElementById('tabDebates');
  const tabRank = document.getElementById('tabRank');
  const tabScoreBtn = document.getElementById('tabScoreBtn');
  const tabDebatesBtn = document.getElementById('tabDebatesBtn');
  const tabRankBtn = document.getElementById('tabRankBtn');
  const stickyBar = document.getElementById('stickyBar');

  document.body.classList.toggle('tab-rank-active', isRank);
  document.body.classList.toggle('tab-debates-active', isDebates);

  if (tabScore) {
    tabScore.classList.toggle('active', isScore);
    tabScore.hidden = !isScore;
  }
  if (tabDebates) {
    tabDebates.classList.toggle('active', isDebates);
    tabDebates.hidden = !isDebates;
  }
  if (tabRank) {
    tabRank.classList.toggle('active', isRank);
    tabRank.hidden = !isRank;
  }

  if (tabScoreBtn) {
    tabScoreBtn.classList.toggle('active', isScore);
    tabScoreBtn.setAttribute('aria-selected', String(isScore));
    tabScoreBtn.tabIndex = isScore ? 0 : -1;
  }
  if (tabDebatesBtn) {
    tabDebatesBtn.classList.toggle('active', isDebates);
    tabDebatesBtn.setAttribute('aria-selected', String(isDebates));
    tabDebatesBtn.tabIndex = isDebates ? 0 : -1;
  }
  if (tabRankBtn) {
    tabRankBtn.classList.toggle('active', isRank);
    tabRankBtn.setAttribute('aria-selected', String(isRank));
    tabRankBtn.tabIndex = isRank ? 0 : -1;
  }

  if (stickyBar) {
    stickyBar.hidden = !isScore;
  }

  if (isRank) {
    AppState.expandedAuditKeys.clear();
    renderRanking();
    if (!options.skipScrollTop) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  } else if (isDebates) {
    if (typeof renderDebatesTab === 'function') renderDebatesTab();
    if (!options.skipScrollTop) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  } else {
    updateTodaySubmissionBanner();
  }
}

function setupTabKeyboardNavigation() {
  const tablist = document.querySelector('[role="tablist"]');
  if (!tablist || tablist.dataset.kbBound) return;
  tablist.dataset.kbBound = 'true';

  const tabMap = [
    { id: 'tabScoreBtn', name: 'score' },
    { id: 'tabDebatesBtn', name: 'debates' },
    { id: 'tabRankBtn', name: 'rank' }
  ];

  tablist.addEventListener('keydown', (e) => {
    const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End'];
    if (!keys.includes(e.key)) return;

    const currentIdx = tabMap.findIndex(t => document.getElementById(t.id) === document.activeElement);
    if (currentIdx === -1) return;

    e.preventDefault();
    let nextIdx = currentIdx;
    if (e.key === 'ArrowRight') nextIdx = (currentIdx + 1) % tabMap.length;
    else if (e.key === 'ArrowLeft') nextIdx = (currentIdx - 1 + tabMap.length) % tabMap.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = tabMap.length - 1;

    const target = tabMap[nextIdx];
    const targetBtn = document.getElementById(target.id);
    switchTab(target.name, { skipScrollTop: true });
    if (targetBtn) targetBtn.focus();
  });
}

document.addEventListener('DOMContentLoaded', setupTabKeyboardNavigation);

function scrollToRankSection(sectionId, btnEl) {
  document.querySelectorAll('.rank-quick-btn').forEach(b => b.classList.remove('active'));
  if (btnEl) btnEl.classList.add('active');
  const el = document.getElementById(sectionId);
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

function getRecordKey(sub) {
  if (!sub) return '';
  if (sub.id) return String(sub.id);
  return [
    normalizeText(sub.name),
    sub.date || '',
    sub.submittedAt || sub.submitted_at || '',
    Number(sub.total || 0)
  ].join('|');
}

function getSortedAllRecords(season = AppState.activeSeason) {
  const base = typeof TeenDB.getAllBySeason === 'function' ? TeenDB.getAllBySeason(season) : TeenDB.getAll();
  return [...base].sort((a, b) => {
    const dCmp = (b.date || '').localeCompare(a.date || '');
    if (dCmp !== 0) return dCmp;
    const msA = Date.parse(a.submittedAt || a.submitted_at || a.date || 0) || 0;
    const msB = Date.parse(b.submittedAt || b.submitted_at || b.date || 0) || 0;
    if (msB !== msA) return msB - msA;
    return (a.name || '').localeCompare(b.name || '', 'pt-BR');
  });
}

function getSeasonHeadingText(season) {
  if (season === '2027-2') {
    return '2ª Temporada 2027';
  }
  return '1ª Temporada 2027';
}

function buildGoalProgressHtml(totalPoints) {
  const prizeMin = (typeof RANKING_GOALS !== 'undefined' && Number(RANKING_GOALS.prizeMin)) ? Number(RANKING_GOALS.prizeMin) : 5000;
  const specialMin = (typeof RANKING_GOALS !== 'undefined' && Number(RANKING_GOALS.specialEventMin)) ? Number(RANKING_GOALS.specialEventMin) : 10000;
  const pts = Number(totalPoints || 0);
  const pct = Math.max(0, Math.min(100, Math.round((pts / specialMin) * 100)));
  const milestonePct = Math.round((prizeMin / specialMin) * 100);

  let statusText = '';
  let statusClass = '';
  if (pts >= specialMin) {
    statusText = 'Meta 10k atingida!';
    statusClass = ' is-special';
  } else if (pts >= prizeMin) {
    statusText = `Meta 5k atingida · Faltam ${(specialMin - pts).toLocaleString('pt-BR')} p/ 10k`;
    statusClass = ' is-prize';
  } else {
    statusText = `Faltam ${(prizeMin - pts).toLocaleString('pt-BR')} pts p/ 5k (Prêmio)`;
  }

  return `
    <div class="goal-progress-wrap">
      <div class="goal-track" aria-hidden="true">
        <div class="goal-fill${statusClass}" style="width: ${pct}%"></div>
        <div class="goal-milestone-marker" style="left: ${milestonePct}%" title="Meta Top 3: ${prizeMin.toLocaleString('pt-BR')} pts"></div>
      </div>
      <div class="goal-meta-row">
        <span class="goal-status-badge${statusClass}">${escapeHtml(statusText)}</span>
        <span class="goal-scale-label">5k / 10k pts</span>
      </div>
    </div>
  `;
}

function renderRanking() {
  const season = normalizeSeasonId(AppState.activeSeason);
  AppState.activeSeason = season;

  document.querySelectorAll('.season-btn[data-season]').forEach(btn => {
    const isActive = btn.dataset.season === season;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-pressed', String(isActive));
  });

  const goalsCard = document.getElementById('rankingGoalsCard');
  if (goalsCard) {
    goalsCard.hidden = (season === '2026');
  }

  const headingEl = document.getElementById('rankingHeadingTitle');
  if (headingEl) {
    headingEl.textContent = getSeasonHeadingText(season);
  }

  const leaderboard = TeenDB.getLeaderboard(season);
  const allRecords = getSortedAllRecords(season);
  const podium = document.getElementById('podiumArea');
  const list = document.getElementById('leaderboardList');
  const tabCountPill = document.getElementById('tabAuditCountPill');

  if (tabCountPill) {
    const detailedCount = allRecords.filter(sub => !isHistoricRecord(sub)).length;
    if (detailedCount > 0) {
      tabCountPill.textContent = String(detailedCount);
      tabCountPill.hidden = false;
    } else {
      tabCountPill.hidden = true;
    }
  }

  if (!leaderboard.length) {
    if (podium) podium.innerHTML = '';
    if (list) {
      list.innerHTML = `
        <div class="empty-ranking">
          <h4 class="empty-ranking-title">Nenhum ponto registrado ainda</h4>
          <p class="empty-ranking-desc">Preencha sua pontuação na aba anterior e salve para inaugurar o ranking desta temporada!</p>
        </div>
      `;
    }
    renderAuditHistory(allRecords);
    return;
  }

  const latestByTeen = new Map();
  allRecords.forEach(sub => {
    const key = normalizeText(sub.name);
    if (key && !latestByTeen.has(key)) {
      latestByTeen.set(key, sub);
    }
  });

  const top1 = leaderboard[0];
  const top2 = leaderboard[1];
  const top3 = leaderboard[2];

  if (podium) {
    const buildPodiumSpot = (spotClass, rankNum, medal, user) => {
      if (!user) {
        return `<div class="podium-spot ${spotClass} empty-spot" aria-hidden="true"></div>`;
      }
      const pts = Number(user.totalPoints || 0);
      return `
        <button type="button" class="podium-spot ${spotClass}" data-teen-name="${escapeHtml(user.name)}" title="Ver lançamentos de ${escapeHtml(user.name)} na auditoria">
          <div class="podium-avatar">
            ${medal}
          </div>
          <div class="podium-name">${escapeHtml(user.name)}</div>
          <div class="podium-pts${getSignClass(pts)}">${formatSignedPoints(pts)} pts</div>
          <div class="podium-sub">${user.count} ${user.count === 1 ? 'envio' : 'envios'}</div>
          <div class="podium-pillar">${rankNum}</div>
        </button>
      `;
    };

    podium.innerHTML = `
      ${buildPodiumSpot('second', 2, '🥈', top2)}
      ${buildPodiumSpot('first', 1, '🥇', top1)}
      ${buildPodiumSpot('third', 3, '🥉', top3)}
    `;
  }

  if (list) {
    list.innerHTML = '';
    leaderboard.forEach((user, index) => {
      const pos = index + 1;
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'leader-row';
      row.dataset.teenName = user.name;
      row.title = `Ver respostas de ${user.name} na auditoria`;

      let rankClass = '';
      let medal = `#${pos}`;
      if (pos === 1) { rankClass = 'top-1'; medal = '🥇'; }
      else if (pos === 2) { rankClass = 'top-2'; medal = '🥈'; }
      else if (pos === 3) { rankClass = 'top-3'; medal = '🥉'; }

      const latestRec = latestByTeen.get(normalizeText(user.name));
      let latestBadgeHtml = '';
      if (latestRec) {
        const latestPos = getYesItems(latestRec).filter(a => Number(a.value || 0) >= 0).length;
        const latestTag = isHistoricRecord(latestRec)
          ? `Último: ${formatDateBR(latestRec.date)} (${formatSignedPoints(latestRec.total)})`
          : `Último: ${formatDateBR(latestRec.date)} (${formatSignedPoints(latestRec.total)} · ${latestPos} ${latestPos === 1 ? 'item' : 'itens'})`;
        latestBadgeHtml = `<span class="leader-latest-pill">${escapeHtml(latestTag)}</span>`;
      }

      const visits = Number(user.nonAdventistVisits || 0);
      const directions = Number(user.esDirections || 0);
      const tieTags = [];
      if (visits > 0) tieTags.push(`<span class="leader-tiebreaker-tag">Visitas: ${visits}</span>`);
      if (directions > 0) tieTags.push(`<span class="leader-tiebreaker-tag">Direções ES: ${directions}</span>`);
      const tieBreakerHtml = tieTags.length > 0
        ? `<div class="leader-tiebreakers">${tieTags.join('')}</div>`
        : '';

      const pts = Number(user.totalPoints || 0);
      const goalBarHtml = season !== '2026' ? buildGoalProgressHtml(pts) : '';

      row.innerHTML = `
        <div class="leader-rank ${rankClass}">${medal}</div>
        <div class="leader-avatar" aria-hidden="true">${escapeHtml(getTeenInitials(user.name))}</div>
        <div class="leader-info">
          <div class="leader-name">${escapeHtml(user.name)}</div>
          <div class="leader-sub">
            <span>${user.count} ${user.count === 1 ? 'lançamento' : 'lançamentos'}</span>
            ${latestBadgeHtml}
          </div>
          ${tieBreakerHtml}
          ${goalBarHtml}
        </div>
        <div class="leader-right">
          <span class="leader-score${getSignClass(pts)}">${formatSignedPoints(pts)} pts</span>
          <span class="leader-audit-hint">Respostas</span>
        </div>
      `;
      list.appendChild(row);
    });
  }

  renderAuditHistory(allRecords);
  updateTodaySubmissionBanner();
}

function populateAuditDateOptions(allRecords) {
  const dateSelect = document.getElementById('auditDateFilter');
  if (!dateSelect) return;

  const dateCounts = {};
  allRecords.forEach(sub => {
    if (sub && sub.date) {
      dateCounts[sub.date] = (dateCounts[sub.date] || 0) + 1;
    }
  });

  const sortedDates = Object.keys(dateCounts).sort((a, b) => b.localeCompare(a));
  if (AppState.auditDate !== 'all' && !dateCounts[AppState.auditDate]) {
    AppState.auditDate = 'all';
  }

  const todayISO = getLocalDateISO();
  dateSelect.innerHTML = `<option value="all">Todas as datas (${allRecords.length})</option>`;
  sortedDates.forEach(dateISO => {
    const opt = document.createElement('option');
    opt.value = dateISO;
    const todaySuffix = dateISO === todayISO ? ' · Hoje' : '';
    opt.textContent = `${formatDateBR(dateISO)}${todaySuffix} (${dateCounts[dateISO]})`;
    dateSelect.appendChild(opt);
  });

  dateSelect.value = AppState.auditDate;
}

function syncQuickFilterChipsUI() {
  document.querySelectorAll('#auditQuickChips .audit-qchip[data-qfilter]').forEach(btn => {
    const isActive = btn.dataset.qfilter === AppState.auditQuickFilter;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-pressed', String(isActive));
  });
}

function setAuditQuickFilter(mode) {
  AppState.auditQuickFilter = mode || 'all';
  if (mode === 'latest') {
    const all = getSortedAllRecords();
    const firstDetailed = all.find(sub => !isHistoricRecord(sub)) || all[0];
    if (firstDetailed && firstDetailed.date) {
      AppState.auditDate = firstDetailed.date;
    }
  } else if (mode === 'all') {
    AppState.auditDate = 'all';
  }
  syncQuickFilterChipsUI();
  renderAuditHistory();
}

function getFilteredAuditRecords(all) {
  const queryNorm = normalizeText(AppState.auditSearch);
  const selectedDate = AppState.auditDate;
  const quickMode = AppState.auditQuickFilter;
  const latestDetailed = all.find(sub => !isHistoricRecord(sub)) || all[0];
  const latestDate = latestDetailed ? latestDetailed.date : '';

  return all.filter(sub => {
    if (selectedDate !== 'all' && sub.date !== selectedDate) return false;
    if (quickMode === 'latest' && latestDate && sub.date !== latestDate) return false;
    if (quickMode === 'detailed' && isHistoricRecord(sub)) return false;

    if (queryNorm) {
      const nameNorm = normalizeText(sub.name);
      const codeNorm = normalizeText(getRecordAuditCode(sub));
      const yesMatch = getYesItems(sub).some(it => normalizeText(it.text).includes(queryNorm));
      if (!nameNorm.includes(queryNorm) && !codeNorm.includes(queryNorm) && !yesMatch) {
        return false;
      }
    }
    return true;
  });
}

function toggleExpandAllAudit() {
  const all = getSortedAllRecords();
  const filtered = getFilteredAuditRecords(all);
  const isFiltered = Boolean(normalizeText(AppState.auditSearch)) || AppState.auditDate !== 'all' || AppState.auditQuickFilter !== 'all';
  const limit = (AppState.showAllHistory || isFiltered) ? filtered.length : 25;
  const visible = filtered.slice(0, limit);
  const visibleKeys = visible.map(sub => getRecordKey(sub));
  const allExpanded = visibleKeys.length > 0 && visibleKeys.every(k => AppState.expandedAuditKeys.has(k));

  if (allExpanded) {
    visibleKeys.forEach(k => AppState.expandedAuditKeys.delete(k));
  } else {
    visibleKeys.forEach(k => AppState.expandedAuditKeys.add(k));
  }
  renderAuditHistory(all);
}

function renderAuditHistory(preloadedAll) {
  const recent = document.getElementById('recentHistoryList');
  const totalBadge = document.getElementById('auditTotalBadge');
  const activeFilterBar = document.getElementById('auditActiveFilterBar');
  const toggleWrap = document.getElementById('historyToggleWrap');
  const expandAllBtn = document.getElementById('btnToggleExpandAll');
  if (!recent) return;

  const all = Array.isArray(preloadedAll) ? preloadedAll : getSortedAllRecords();

  populateAuditDateOptions(all);
  syncQuickFilterChipsUI();

  if (totalBadge) {
    totalBadge.textContent = `${all.length} registro${all.length === 1 ? '' : 's'}`;
  }

  const queryRaw = AppState.auditSearch.trim();
  const queryNorm = normalizeText(queryRaw);
  const selectedDate = AppState.auditDate;
  const quickMode = AppState.auditQuickFilter;
  const isFiltered = Boolean(queryNorm) || selectedDate !== 'all' || quickMode !== 'all';

  const filtered = getFilteredAuditRecords(all);

  if (activeFilterBar) {
    if (isFiltered) {
      activeFilterBar.hidden = false;
      const parts = [];
      if (queryRaw) parts.push(`"${escapeHtml(queryRaw)}"`);
      if (selectedDate !== 'all') parts.push(escapeHtml(formatDateBR(selectedDate)));
      if (quickMode === 'detailed') parts.push('Só com respostas');
      else if (quickMode === 'latest' && selectedDate === 'all') parts.push('Última data');
      activeFilterBar.innerHTML = `
        <span>Filtro ativo (${parts.join(' · ')}): ${filtered.length} de ${all.length}</span>
        <button type="button" class="btn-clear-audit-filter" onclick="clearAuditFilters()">Limpar filtro ✕</button>
      `;
    } else {
      activeFilterBar.hidden = true;
      activeFilterBar.innerHTML = '';
    }
  }

  recent.innerHTML = '';

  if (filtered.length === 0) {
    recent.innerHTML = `
      <div class="audit-empty-state">
        <p>Nenhum lançamento encontrado para os filtros aplicados.</p>
        ${isFiltered ? '<button type="button" class="btn-clear-audit-filter" style="margin-top:8px;" onclick="clearAuditFilters()">Mostrar todos os lançamentos</button>' : ''}
      </div>
    `;
    if (toggleWrap) toggleWrap.hidden = true;
    if (expandAllBtn) {
      expandAllBtn.disabled = true;
      expandAllBtn.setAttribute('aria-pressed', 'false');
    }
    return;
  }

  const limit = (AppState.showAllHistory || isFiltered) ? filtered.length : 25;
  const itemsToShow = filtered.slice(0, limit);

  if (expandAllBtn) {
    expandAllBtn.disabled = false;
    const allExpanded = itemsToShow.every(sub => AppState.expandedAuditKeys.has(getRecordKey(sub)));
    expandAllBtn.textContent = allExpanded ? '▴ Recolher visíveis' : '▾ Expandir visíveis';
    expandAllBtn.setAttribute('aria-pressed', String(allExpanded));
  }

  const dateGroupCounts = {};
  itemsToShow.forEach(s => {
    const d = s.date || 'sem-data';
    dateGroupCounts[d] = (dateGroupCounts[d] || 0) + 1;
  });

  let lastGroupDate = '';
  const todayISO = getLocalDateISO();

  itemsToShow.forEach((sub, idx) => {
    const recKey = getRecordKey(sub);
    const bodyId = `audit-card-body-${idx}`;
    const isExpanded = AppState.expandedAuditKeys.has(recKey);
    const isNew = Boolean(AppState.recentSavedRecordId && AppState.recentSavedRecordId === recKey);
    const yesItems = getYesItems(sub);
    const noItems = getNoItems(sub);
    const positiveYesItems = yesItems.filter(a => Number(a.value || 0) >= 0);
    const penaltyItems = yesItems.filter(a => Number(a.value || 0) < 0);
    const deductedNoItems = noItems.filter(a => Number(a.noValue || 0) < 0);
    const zeroNoItems = noItems.filter(a => Number(a.noValue || 0) === 0);

    const historic = isHistoricRecord(sub);
    const auditCode = getRecordAuditCode(sub);
    const waConfirmed = isRecordWhatsappConfirmed(sub);
    const fDate = formatDateBR(sub.date);
    const timeStr = formatSubmittedTimeBR(sub);

    if (sub.date && sub.date !== lastGroupDate) {
      lastGroupDate = sub.date;
      const groupHeader = document.createElement('div');
      groupHeader.className = 'audit-date-group-header';
      const todayBadge = sub.date === todayISO ? ' · Hoje' : '';
      const grpCount = dateGroupCounts[sub.date] || 1;
      groupHeader.innerHTML = `
        <span>${escapeHtml(formatDateWeekdayBR(sub.date))}${escapeHtml(todayBadge)}</span>
        <span class="audit-date-group-count">${grpCount} ${grpCount === 1 ? 'lançamento' : 'lançamentos'}</span>
      `;
      recent.appendChild(groupHeader);
    }

    const totalNum = Number(sub.total || 0);

    const shareAuditCode = auditCode || (!historic ? generateAuditCode(sub.name, sub.date, sub.total) : '');
    const waUrl = buildWhatsAppShareUrl({
      name: sub.name,
      date: sub.date,
      total: sub.total,
      yesItems: positiveYesItems,
      penaltyItems,
      deductedNoItems,
      auditCode: shareAuditCode,
      isHistoric: historic
    });

    const badgesHtml = historic
      ? `<span class="audit-pill historic">Histórico consolidado</span>`
      : `
        <span class="audit-pill items-count">${positiveYesItems.length} Sim</span>
        ${deductedNoItems.length > 0 ? `<span class="audit-pill integrity-warn is-negative">${deductedNoItems.length} obrig. não cumprido${deductedNoItems.length === 1 ? '' : 's'}</span>` : ''}
        ${penaltyItems.length > 0 ? `<span class="audit-pill integrity-warn is-negative">${penaltyItems.length} penalidade${penaltyItems.length === 1 ? '' : 's'}</span>` : ''}
        <span class="audit-pill ${waConfirmed ? 'wa-ok' : 'wa-pending'}">
          ${waConfirmed ? '✓ WhatsApp confirmado' : 'Aguardando WhatsApp'}
        </span>
      `;

    let previewHtml = '';
    if (!historic) {
      const previewChips = [
        ...positiveYesItems.map(it => ({ icon: '✓', text: it.text, pts: Number(it.value || 0), cls: 'is-positive' })),
        ...deductedNoItems.map(it => ({ icon: '!', text: it.text, pts: Number(it.noValue || 0), cls: 'is-negative' })),
        ...penaltyItems.map(it => ({ icon: '✕', text: it.text, pts: Number(it.value || 0), cls: 'is-negative' }))
      ];
      if (previewChips.length > 0) {
        const topPreview = previewChips.slice(0, 3).map(it =>
          `<span class="audit-preview-chip ${it.cls}">${it.icon} ${escapeHtml(it.text)} (${formatSignedPoints(it.pts)})</span>`
        ).join('');
        const rem = previewChips.length - 3;
        const moreChip = rem > 0 ? `<span class="audit-preview-chip more">+${rem} mais</span>` : '';
        previewHtml = `<div class="audit-preview-strip">${topPreview}${moreChip}</div>`;
      }
    }

    let bodyContent = '';
    if (historic) {
      bodyContent = `<p class="audit-historic-note">Registro histórico consolidado (anterior ao detalhamento item a item).</p>`;
    } else {
      const metaParts = [
        `${positiveYesItems.length} cumpridas`,
        deductedNoItems.length > 0 ? `${deductedNoItems.length} obrig. pendentes` : null,
        penaltyItems.length > 0 ? `${penaltyItems.length} penalidades` : null,
        timeStr ? `Enviado às ${timeStr}` : null
      ].filter(Boolean);
      const metaSummaryText = metaParts.join(' · ');

      const integrityHtml = `<span class="audit-integrity-ok">✓ Total registrado: ${formatSignedPoints(totalNum)} pts</span>`;

      const yesListHtml = positiveYesItems.length > 0
        ? `
          <div class="audit-section-title">Atividades Cumpridas (${positiveYesItems.length})</div>
          <ul class="audit-answers-list">
            ${positiveYesItems.map(item => `
              <li>
                <span class="audit-ans-left">
                  <span class="audit-ans-check is-positive" aria-hidden="true">✓</span>
                  <span class="audit-ans-text-wrap">
                    ${item.category ? `<span class="audit-ans-cat">${escapeHtml(item.category)}</span>` : ''}
                    <span>${escapeHtml(item.text)}</span>
                  </span>
                </span>
                <span class="audit-ans-pts${getSignClass(item.value)}">${formatSignedPoints(item.value)} pts</span>
              </li>
            `).join('')}
          </ul>
        `
        : `<p class="audit-historic-note">Nenhuma atividade positiva marcada nesta rodada.</p>`;

      const deductedNoListHtml = deductedNoItems.length > 0
        ? `
          <div class="audit-section-title is-negative">Obrigatórios não cumpridos — Descontos (${deductedNoItems.length})</div>
          <ul class="audit-answers-list audit-deductions-list">
            ${deductedNoItems.map(item => `
              <li class="is-negative">
                <span class="audit-ans-left">
                  <span class="audit-ans-check is-negative" aria-hidden="true">!</span>
                  <span class="audit-ans-text-wrap">
                    ${item.category ? `<span class="audit-ans-cat">${escapeHtml(item.category)}</span>` : ''}
                    <span>${escapeHtml(item.text)}</span>
                  </span>
                </span>
                <span class="audit-ans-pts is-negative">${formatSignedPoints(item.noValue)} pts</span>
              </li>
            `).join('')}
          </ul>
        `
        : '';

      const penaltyListHtml = penaltyItems.length > 0
        ? `
          <div class="audit-section-title is-negative">Penalidades Aplicadas (${penaltyItems.length})</div>
          <ul class="audit-answers-list audit-penalties-list">
            ${penaltyItems.map(item => `
              <li class="is-negative">
                <span class="audit-ans-left">
                  <span class="audit-ans-check is-negative" aria-hidden="true">✕</span>
                  <span class="audit-ans-text-wrap">
                    ${item.category ? `<span class="audit-ans-cat">${escapeHtml(item.category)}</span>` : ''}
                    <span>${escapeHtml(item.text)}</span>
                  </span>
                </span>
                <span class="audit-ans-pts is-negative">${formatSignedPoints(item.value)} pts</span>
              </li>
            `).join('')}
          </ul>
        `
        : '';

      const noDetailsHtml = zeroNoItems.length > 0
        ? `
          <details class="audit-no-details">
            <summary class="audit-no-summary">
              <span>Ver outros itens não marcados (${zeroNoItems.length} itens sem desconto)</span>
              <span>▾</span>
            </summary>
            <ul class="audit-no-list">
              ${zeroNoItems.map(item => `
                <li>
                  <span>${item.category ? `<strong>[${escapeHtml(item.category)}]</strong> ` : ''}${escapeHtml(item.text)}</span>
                  <span class="audit-no-pts">Não (${formatSignedPoints(0)} pts)</span>
                </li>
              `).join('')}
            </ul>
          </details>
        `
        : '';

      bodyContent = `
        <div class="audit-meta-strip">
          <span class="audit-meta-summary">${escapeHtml(metaSummaryText)}</span>
          ${integrityHtml}
        </div>
        ${yesListHtml}
        ${deductedNoListHtml}
        ${penaltyListHtml}
        ${noDetailsHtml}
      `;
    }

    const card = document.createElement('div');
    card.className = `history-card${isExpanded ? ' expanded' : ''}${isNew ? ' newly-saved' : ''}`;
    card.dataset.recordKey = recKey;
    card.innerHTML = `
      <button
        type="button"
        class="history-card-header"
        data-audit-key="${escapeHtml(recKey)}"
        aria-expanded="${isExpanded ? 'true' : 'false'}"
        aria-controls="${bodyId}"
      >
        <div class="history-card-left">
          <div class="history-card-avatar" aria-hidden="true">${escapeHtml(getTeenInitials(sub.name))}</div>
          <div class="history-card-main">
            <div class="history-card-top">
              <span class="history-card-name">${escapeHtml(sub.name)}</span>
              <span class="history-card-date">${escapeHtml(fDate)}${timeStr ? ` · ${escapeHtml(timeStr)}` : ''}</span>
              ${isNew ? '<span class="history-new-pill">Recém salvo</span>' : ''}
            </div>
            <div class="history-card-badges">${badgesHtml}</div>
            ${!isExpanded ? previewHtml : ''}
          </div>
        </div>
        <div class="history-card-right">
          <span class="history-card-score${getSignClass(totalNum)}">${formatSignedPoints(totalNum)} pts</span>
          <span class="history-card-toggle">${isExpanded ? 'Ocultar ▴' : 'Ver tudo ▾'}</span>
        </div>
      </button>
      <div class="history-card-body" id="${bodyId}" ${isExpanded ? '' : 'hidden'}>
        ${bodyContent}
        <div class="audit-card-actions">
          ${auditCode ? `<code class="audit-code-chip">${escapeHtml(auditCode)}</code>` : ''}
          <div class="audit-action-btns">
            <button type="button" class="btn-audit-copy" data-copy-key="${escapeHtml(recKey)}">
              Copiar resumo
            </button>
            <a class="btn-audit-wa" href="${escapeHtml(waUrl)}" target="_blank" rel="noopener">
              Enviar / Conferir no WhatsApp
            </a>
          </div>
        </div>
      </div>
    `;
    recent.appendChild(card);
  });

  if (toggleWrap) {
    if (!isFiltered && filtered.length > 25) {
      toggleWrap.hidden = false;
      toggleWrap.innerHTML = `
        <button type="button" class="btn-toggle-history" onclick="toggleHistoryView()">
          ${AppState.showAllHistory ? '▲ Mostrar apenas os 25 mais recentes' : `▼ Ver todos os lançamentos (${filtered.length})`}
        </button>
      `;
    } else {
      toggleWrap.hidden = true;
    }
  }
}

function toggleAuditCard(recordKey) {
  if (!recordKey) return;
  if (AppState.expandedAuditKeys.has(recordKey)) {
    AppState.expandedAuditKeys.delete(recordKey);
  } else {
    AppState.expandedAuditKeys.add(recordKey);
  }
  renderAuditHistory();
}

function filterAuditByTeen(name) {
  if (!name) return;
  AppState.auditSearch = name;
  AppState.auditDate = 'all';
  AppState.auditQuickFilter = 'all';
  AppState.expandedAuditKeys.clear();

  const searchInput = document.getElementById('auditSearchInput');
  const dateSelect = document.getElementById('auditDateFilter');
  if (searchInput) searchInput.value = name;
  if (dateSelect) dateSelect.value = 'all';

  renderAuditHistory();

  const section = document.getElementById('peerAuditSection');
  if (section) {
    section.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

function clearAuditFilters() {
  AppState.auditSearch = '';
  AppState.auditDate = 'all';
  AppState.auditQuickFilter = 'all';

  const searchInput = document.getElementById('auditSearchInput');
  const dateSelect = document.getElementById('auditDateFilter');
  if (searchInput) searchInput.value = '';
  if (dateSelect) dateSelect.value = 'all';

  renderAuditHistory();
}

function setupAuditControls() {
  const searchInput = document.getElementById('auditSearchInput');
  const dateSelect = document.getElementById('auditDateFilter');
  const historyList = document.getElementById('recentHistoryList');
  const leaderboardList = document.getElementById('leaderboardList');
  const podiumArea = document.getElementById('podiumArea');

  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      AppState.auditSearch = e.target.value || '';
      renderAuditHistory();
    });
  }

  if (dateSelect) {
    dateSelect.addEventListener('change', (e) => {
      AppState.auditDate = e.target.value || 'all';
      if (AppState.auditDate !== 'all' && AppState.auditQuickFilter === 'latest') {
        AppState.auditQuickFilter = 'all';
      }
      renderAuditHistory();
    });
  }

  if (historyList) {
    historyList.addEventListener('click', (e) => {
      const copyBtn = e.target.closest('.btn-audit-copy');
      if (copyBtn && copyBtn.dataset.copyKey) {
        const key = copyBtn.dataset.copyKey;
        const all = getSortedAllRecords();
        const found = all.find(sub => getRecordKey(sub) === key);
        if (found) {
          const yesItems = getYesItems(found);
          const noItems = getNoItems(found);
          const positiveYesItems = yesItems.filter(a => Number(a.value || 0) >= 0);
          const penaltyItems = yesItems.filter(a => Number(a.value || 0) < 0);
          const deductedNoItems = noItems.filter(a => Number(a.noValue || 0) < 0);
          const historic = isHistoricRecord(found);
          const auditCode = getRecordAuditCode(found) || (!historic ? generateAuditCode(found.name, found.date, found.total) : '');
          const text = buildWhatsAppMessage({
            name: found.name,
            date: found.date,
            total: found.total,
            yesItems: positiveYesItems,
            penaltyItems,
            deductedNoItems,
            auditCode,
            isHistoric: historic
          });
          copyTextToClipboard(text).then(ok => {
            showActionToast(ok ? 'Resumo copiado para a área de transferência!' : 'Não foi possível copiar automaticamente.');
          });
        }
        return;
      }

      const headerBtn = e.target.closest('.history-card-header');
      if (headerBtn && headerBtn.dataset.auditKey) {
        toggleAuditCard(headerBtn.dataset.auditKey);
      }
    });
  }

  const handleTeenJump = (e) => {
    const trigger = e.target.closest('[data-teen-name]');
    if (trigger && trigger.dataset.teenName) {
      filterAuditByTeen(trigger.dataset.teenName);
    }
  };

  if (leaderboardList) leaderboardList.addEventListener('click', handleTeenJump);
  if (podiumArea) podiumArea.addEventListener('click', handleTeenJump);
}

function toggleHistoryView() {
  AppState.showAllHistory = !AppState.showAllHistory;
  renderAuditHistory();
}

let toastTimer = null;
function showActionToast(message) {
  const toast = document.getElementById('appToast');
  if (!toast) return;
  toast.textContent = message;
  toast.hidden = false;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.hidden = true;
  }, 3800);
}
