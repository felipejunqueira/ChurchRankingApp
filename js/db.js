/**
 * ─────────────────────────────────────────────────────────────
 * BANCO DE DADOS HÍBRIDO (SUPABASE AO VIVO + CACHE LOCAL OFFLINE)
 * Temporadas 2027 (1ª e 2ª) + Arquivo 2026 (Somente Leitura) + Debates (portal_debate_*)
 * ─────────────────────────────────────────────────────────────
 */
const DB_KEY = 'church_ranking_db_v11';
const USER_KEY = 'church_ranking_last_user_v11';
const PENDING_SYNC_KEY = 'church_ranking_pending_sync_v11';
const DEBATES_DB_KEY = 'church_ranking_debates_v1';
const PENDING_DEBATES_KEY = 'church_ranking_debates_pending_v1';
const KEEPALIVE_MAX_BYTES = 60000;
const DEFAULT_SEASON_2027_START = '2027-02-06';
const DEFAULT_SEASON_2027_SECOND_START = '2027-07-24';

const SUPABASE_CONFIG = {
  url: 'https://akqckxynvvavroiwijxo.supabase.co',
  anonKey: 'sb_publishable_TKCbyuzHCtNvtgWzNXlnwQ_XgLegHFn'
};

let supabaseClient = null;
const pendingCloudWrites = new Map();
let pendingFlushPromise = null;
let pendingDebatesFlushPromise = null;
let realtimeScoreFetchTimer = null;
let realtimeDebateFetchTimer = null;

function getSeason2027StartDate() {
  if (typeof SEASON_CONFIG !== 'undefined' && SEASON_CONFIG && SEASON_CONFIG.season2027StartDate) {
    return SEASON_CONFIG.season2027StartDate;
  }
  return DEFAULT_SEASON_2027_START;
}

function getSeason2027SecondStartDate() {
  if (typeof SEASON_CONFIG !== 'undefined' && SEASON_CONFIG && SEASON_CONFIG.season2027SecondStartDate) {
    return SEASON_CONFIG.season2027SecondStartDate;
  }
  return DEFAULT_SEASON_2027_SECOND_START;
}

/**
 * Classifica um registro pela data nas 3 temporadas oficiais:
 * - >= 2027-07-24 -> '2027-2'
 * - >= 2027-02-06 -> '2027-1'
 * - anterior      -> '2026' (Arquivo somente leitura)
 */
function getSeasonForDate(dateStr) {
  const clean = String(dateStr || '').trim();
  if (!clean) {
    return typeof getDefaultActiveSeason === 'function' ? getDefaultActiveSeason() : '2027-1';
  }
  if (clean >= getSeason2027SecondStartDate()) return '2027-2';
  if (clean >= getSeason2027StartDate()) return '2027-1';
  return '2026';
}

function isSeasonReadOnly(seasonId) {
  if (seasonId === '2026') return true;
  if (typeof SEASON_CONFIG !== 'undefined' && SEASON_CONFIG && Array.isArray(SEASON_CONFIG.seasons)) {
    const meta = SEASON_CONFIG.seasons.find(s => s && s.id === seasonId);
    if (meta && meta.readOnly === true) return true;
  }
  return false;
}

function filterRecordsBySeason(records, season) {
  if (!Array.isArray(records)) return [];
  const nonPortal = records.filter(rec => rec && !isPortalRecord(rec));
  if (!season || season === 'all') return nonPortal;
  if (season === '2027') {
    return nonPortal.filter(rec => {
      const s = getSeasonForDate(rec.date);
      return s === '2027-1' || s === '2027-2';
    });
  }
  return nonPortal.filter(rec => getSeasonForDate(rec.date) === season);
}

function normalizeForMatch(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

/**
 * Normaliza nome para geração determinística de IDs por (data, adolescente).
 */
function slugifyName(name) {
  return String(name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'teen';
}

function normalizeChoiceToken(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toUpperCase();
}

function isYesAnswer(ans) {
  if (!ans || typeof ans !== 'object') return false;
  if (ans.choice === 'yes') return true;
  return normalizeChoiceToken(ans.escolha) === 'SIM';
}

function isNoAnswer(ans) {
  if (!ans || typeof ans !== 'object') return false;
  if (ans.choice === 'no') return true;
  return normalizeChoiceToken(ans.escolha) === 'NAO';
}

function isDetailedAnswer(ans) {
  return isYesAnswer(ans) || isNoAnswer(ans);
}

function isHistoricAnswer(ans) {
  if (!ans || typeof ans !== 'object') return false;
  if (ans.choice === 'historic') return true;
  return normalizeChoiceToken(ans.escolha) === 'HISTORICO';
}

function buildHistoricAnswers(total) {
  const pts = Number.isFinite(Number(total)) ? Number(total) : 0;
  return [{
    escolha: 'HISTORICO',
    item: 'Registro histórico consolidado',
    pontos: pts,
    choice: 'historic',
    text: 'Registro histórico consolidado',
    value: pts
  }];
}

function extractAuditCode(answers, fallbackAuditCode = '') {
  if (fallbackAuditCode) return String(fallbackAuditCode).trim();
  if (!Array.isArray(answers)) return '';
  const found = answers.find(a => a && (a.audit_code || a.auditCode));
  return found ? String(found.audit_code || found.auditCode).trim() : '';
}

function extractWhatsappConfirmed(answers, fallbackConfirmed) {
  if (typeof fallbackConfirmed === 'boolean') return fallbackConfirmed;
  if (!Array.isArray(answers)) return false;
  return answers.some(a => a && (a.whatsapp_confirmed === true || a.whatsappConfirmed === true));
}

function formatAnswersForStorage(answers, auditCode = '', whatsappConfirmed) {
  if (!Array.isArray(answers) || answers.length === 0) return [];

  const resolvedAuditCode = extractAuditCode(answers, auditCode);
  const resolvedWaConfirmed = typeof whatsappConfirmed === 'boolean'
    ? whatsappConfirmed
    : extractWhatsappConfirmed(answers);

  const hasDetailedChoice = answers.some(isDetailedAnswer);
  if (!hasDetailedChoice) {
    return answers.map(a => {
      const pts = Number((a && (a.pontos ?? a.value)) || 0);
      const label = (a && (a.item || a.text)) || 'Registro histórico consolidado';
      return {
        escolha: (a && a.escolha) || 'HISTORICO',
        item: label,
        pontos: pts,
        choice: (a && a.choice) || 'historic',
        text: (a && a.text) || label,
        value: Number((a && (a.value ?? a.pontos)) ?? pts),
        ...(resolvedAuditCode ? { audit_code: resolvedAuditCode } : {}),
        ...(resolvedWaConfirmed ? { whatsapp_confirmed: true } : {})
      };
    });
  }

  const normalized = answers.map((a, pos) => {
    const choice = isYesAnswer(a) ? 'yes' : 'no';
    const id = (a && a.id) ? String(a.id).trim() : '';
    const text = (a && (a.text || a.item)) || '';
    const value = Number((a && (a.value ?? a.pontos)) || 0);
    const noValue = Number((a && (a.noValue ?? (choice === 'no' ? a.pontos : 0))) || 0);
    const category = (a && (a.category || a.categoria)) || '';
    const note = (a && a.note) ? String(a.note) : '';
    const quantity = (a && a.quantity !== undefined && Number.isFinite(Number(a.quantity)))
      ? Number(a.quantity)
      : undefined;
    const index = (a && typeof a.index === 'number') ? a.index : pos;
    return { id, choice, text, value, noValue, category, note, quantity, index };
  });

  const yesItems = normalized
    .filter(a => a.choice === 'yes')
    .sort((a, b) => a.index - b.index);
  const noItems = normalized
    .filter(a => a.choice !== 'yes')
    .sort((a, b) => a.index - b.index);

  const formattedYes = yesItems.map(a => ({
    ...(a.id ? { id: a.id } : {}),
    escolha: 'SIM',
    item: a.text,
    pontos: a.value,
    categoria: a.category,
    index: a.index,
    choice: 'yes',
    text: a.text,
    value: a.value,
    noValue: Number(a.noValue || 0),
    category: a.category,
    ...(a.note ? { note: a.note } : {}),
    ...(a.quantity !== undefined ? { quantity: a.quantity } : {}),
    ...(resolvedAuditCode ? { audit_code: resolvedAuditCode } : {}),
    ...(resolvedWaConfirmed ? { whatsapp_confirmed: true } : {})
  }));

  const attachMetaToFirstNo = formattedYes.length === 0;
  const formattedNo = noItems.map((a, idx) => ({
    ...(a.id ? { id: a.id } : {}),
    escolha: 'NÃO',
    item: a.text,
    pontos: Number(a.noValue || 0),
    categoria: a.category,
    index: a.index,
    choice: 'no',
    text: a.text,
    value: a.value,
    noValue: Number(a.noValue || 0),
    category: a.category,
    ...(a.note ? { note: a.note } : {}),
    ...(attachMetaToFirstNo && idx === 0 && resolvedAuditCode ? { audit_code: resolvedAuditCode } : {}),
    ...(attachMetaToFirstNo && idx === 0 && resolvedWaConfirmed ? { whatsapp_confirmed: true } : {})
  }));

  return [...formattedYes, ...formattedNo];
}

function isPortalRecord(item) {
  return Boolean(item && String(item.id || '').trim().toLowerCase().startsWith('portal_'));
}

function isDebatePortalRecord(item) {
  return Boolean(item && String(item.id || '').trim().toLowerCase().startsWith('portal_debate_'));
}

function normalizeRecord(rec) {
  if (!rec || typeof rec !== 'object' || isPortalRecord(rec)) return null;
  const rawAnswers = Array.isArray(rec.answers) ? rec.answers : [];
  const auditCode = extractAuditCode(rawAnswers, rec.auditCode || rec.audit_code);
  const whatsappConfirmed = extractWhatsappConfirmed(rawAnswers, rec.whatsappConfirmed);
  const isHistoricEmpty = rawAnswers.length === 0 && /^(rec|base)_/i.test(String(rec.id || ''));

  const answers = isHistoricEmpty
    ? buildHistoricAnswers(rec.total)
    : (rawAnswers.length > 0 ? formatAnswersForStorage(rawAnswers, auditCode, whatsappConfirmed) : []);

  const submittedAt = rec.submittedAt || rec.submitted_at || (rec.date ? `${rec.date}T12:00:00.000Z` : '');
  const numericTotal = Number.isFinite(Number(rec.total)) ? Number(rec.total) : 0;

  const normalized = {
    ...rec,
    name: (rec.name || '').trim(),
    total: numericTotal,
    answers,
    ...(submittedAt ? { submittedAt, submitted_at: rec.submitted_at || submittedAt } : {}),
    ...(auditCode ? { auditCode } : {}),
    ...(whatsappConfirmed ? { whatsappConfirmed: true } : {})
  };
  if (!whatsappConfirmed) delete normalized.whatsappConfirmed;
  return normalized;
}

function getRecordRichnessRank(rec) {
  const answers = Array.isArray(rec && rec.answers) ? rec.answers : [];
  if (answers.some(isDetailedAnswer)) return 2;
  if (answers.length > 0) return 1;
  return 0;
}

function getRecordTimestamp(rec) {
  const raw = rec && (rec.submitted_at || rec.submittedAt || '');
  const ms = raw ? Date.parse(raw) : NaN;
  return Number.isFinite(ms) ? ms : 0;
}

function isBetterRecord(candidate, current) {
  const candRank = getRecordRichnessRank(candidate);
  const currRank = getRecordRichnessRank(current);
  if (candRank !== currRank) return candRank > currRank;

  const candTs = getRecordTimestamp(candidate);
  const currTs = getRecordTimestamp(current);
  if (candTs !== currTs) return candTs > currTs;

  const candWa = Boolean(candidate && candidate.whatsappConfirmed);
  const currWa = Boolean(current && current.whatsappConfirmed);
  if (candWa !== currWa) return candWa;

  const candAnsLen = Array.isArray(candidate && candidate.answers) ? candidate.answers.length : 0;
  const currAnsLen = Array.isArray(current && current.answers) ? current.answers.length : 0;
  return candAnsLen > currAnsLen;
}

function getDedupKey(rec, fallbackIdx = 0) {
  const cleanName = (rec && rec.name ? rec.name : '').trim().toLowerCase();
  return (cleanName && rec && rec.date)
    ? `${cleanName}|${rec.date}`
    : `id:${(rec && rec.id) || fallbackIdx}`;
}

function deduplicateRecords(records) {
  if (!Array.isArray(records)) return [];
  const byKey = new Map();

  records.forEach((raw, idx) => {
    if (!raw || isPortalRecord(raw)) return;
    const rec = normalizeRecord(raw);
    if (!rec) return;
    const key = getDedupKey(rec, idx);

    const existing = byKey.get(key);
    if (!existing || isBetterRecord(rec, existing)) {
      byKey.set(key, rec);
    }
  });

  return Array.from(byKey.values()).sort((a, b) => {
    const dateDiff = (b.date || '').localeCompare(a.date || '');
    if (dateDiff !== 0) return dateDiff;
    return getRecordTimestamp(b) - getRecordTimestamp(a);
  });
}

function getSafeStorage() {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

function safeStorageSet(key, value) {
  const storage = getSafeStorage();
  if (!storage) return false;
  try {
    storage.setItem(key, value);
    return true;
  } catch (e) {
    console.warn(`Falha ao gravar no armazenamento local (${key}):`, e);
    return false;
  }
}

function safeStorageRemove(key) {
  const storage = getSafeStorage();
  if (!storage) return false;
  try {
    storage.removeItem(key);
    return true;
  } catch (e) {
    console.warn(`Falha ao remover do armazenamento local (${key}):`, e);
    return false;
  }
}

function buildPendingSignature(rec) {
  if (!rec) return '';
  const answers = Array.isArray(rec.answers) ? rec.answers : [];
  const yesCount = answers.filter(isYesAnswer).length;
  return [
    String(rec.id || ''),
    String(rec.submitted_at || rec.submittedAt || ''),
    Number.isFinite(Number(rec.total)) ? Number(rec.total) : 0,
    yesCount,
    Boolean(extractWhatsappConfirmed(answers, rec.whatsappConfirmed)),
    String(extractAuditCode(answers, rec.auditCode || rec.audit_code) || '')
  ].join('|');
}

function readPendingQueue() {
  const storage = getSafeStorage();
  if (!storage) return {};
  try {
    const raw = storage.getItem(PENDING_SYNC_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : {};
  } catch {
    return {};
  }
}

function writePendingQueue(queueMap) {
  const keys = Object.keys(queueMap || {});
  if (keys.length === 0) {
    safeStorageRemove(PENDING_SYNC_KEY);
  } else {
    safeStorageSet(PENDING_SYNC_KEY, JSON.stringify(queueMap));
  }
}

function enqueuePendingRecord(record) {
  const normalized = normalizeRecord(record);
  if (!normalized || isPortalRecord(normalized)) return;
  const queue = readPendingQueue();
  const key = getDedupKey(normalized);
  queue[key] = normalized;
  writePendingQueue(queue);
}

function clearPendingRecordIfUnchanged(record) {
  if (!record) return;
  const normalized = normalizeRecord(record);
  if (!normalized) return;
  const queue = readPendingQueue();
  const key = getDedupKey(normalized);
  if (!queue[key]) return;
  if (buildPendingSignature(queue[key]) === buildPendingSignature(normalized)) {
    delete queue[key];
    writePendingQueue(queue);
  }
}

function getPendingRecords() {
  return Object.values(readPendingQueue())
    .map(normalizeRecord)
    .filter(Boolean);
}

const TeenDB = {
  _writeGeneration: 0,
  getAll() {
    const storage = getSafeStorage();
    try {
      const raw = storage ? storage.getItem(DB_KEY) : null;
      if (!raw) {
        const seedSource = typeof OFFICIAL_SEED_RECORDS !== 'undefined' ? OFFICIAL_SEED_RECORDS : [];
        const seeded = seedSource.map(normalizeRecord).filter(Boolean);
        safeStorageSet(DB_KEY, JSON.stringify(seeded));
        return seeded;
      }
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed)
        ? deduplicateRecords(parsed.filter(item => !isPortalRecord(item)))
        : (typeof OFFICIAL_SEED_RECORDS !== 'undefined' ? OFFICIAL_SEED_RECORDS.map(normalizeRecord).filter(Boolean) : []);
    } catch (e) {
      console.error(e);
      return typeof OFFICIAL_SEED_RECORDS !== 'undefined'
        ? OFFICIAL_SEED_RECORDS.map(normalizeRecord).filter(Boolean)
        : [];
    }
  },
  getAllBySeason(season) {
    const resolvedSeason = season || (typeof getDefaultActiveSeason === 'function' ? getDefaultActiveSeason() : '2027-1');
    return filterRecordsBySeason(this.getAll(), resolvedSeason);
  },
  findRecord(name, date) {
    const cleanName = (name || '').trim().toLowerCase();
    const targetDate = String(date || '').trim();
    if (!cleanName || !targetDate) return null;
    const all = this.getAll();
    return all.find(item =>
      item &&
      !isPortalRecord(item) &&
      item.date === targetDate &&
      (item.name || '').trim().toLowerCase() === cleanName
    ) || null;
  },
  getPendingCount() {
    return getPendingRecords().length;
  },
  save(entry, options = {}) {
    if (!entry || isPortalRecord(entry)) {
      return {
        blocked: true,
        reason: 'portal_record',
        list: this.getAll(),
        savedRecord: null,
        cloudPromise: Promise.resolve(false)
      };
    }

    const entryDate = entry.date
      || (typeof getActiveLaunchDateISO === 'function' ? getActiveLaunchDateISO() : (typeof getLocalDateISO === 'function' ? getLocalDateISO() : ''));

    if (isSeasonReadOnly(getSeasonForDate(entryDate))) {
      return {
        blocked: true,
        reason: 'read_only_2026',
        list: this.getAll(),
        savedRecord: null,
        cloudPromise: Promise.resolve(false)
      };
    }

    const list = this.getAll();
    const cleanName = (entry.name || '').trim();
    const entryNameLower = cleanName.toLowerCase();

    const existingIndex = list.findIndex(item =>
      item.date === entryDate && (item.name || '').trim().toLowerCase() === entryNameLower
    );

    const existingRecord = existingIndex >= 0 ? list[existingIndex] : null;
    const deterministicId = (entryDate && cleanName)
      ? `sub_${entryDate}_${slugifyName(cleanName)}`
      : (entry.id || `sub_${Date.now()}`);

    const resolvedId = (existingRecord && existingRecord.id)
      ? existingRecord.id
      : (entry.id && !/^sub_\d+$/.test(String(entry.id)) ? entry.id : deterministicId);

    const resolvedAuditCode = entry.auditCode || (existingRecord && existingRecord.auditCode) || '';
    const resolvedWaConfirmed = Boolean(entry.whatsappConfirmed);
    const formattedAnswers = formatAnswersForStorage(
      entry.answers || [],
      resolvedAuditCode,
      resolvedWaConfirmed
    );
    const submittedAt = entry.submittedAt || entry.submitted_at || new Date().toISOString();
    const numericTotal = Number.isFinite(Number(entry.total)) ? Number(entry.total) : 0;

    const finalRecord = {
      ...(existingRecord || {}),
      ...entry,
      id: resolvedId,
      name: cleanName || entry.name,
      date: entryDate,
      total: numericTotal,
      answers: formattedAnswers,
      submittedAt,
      submitted_at: submittedAt
    };

    if (resolvedAuditCode) {
      finalRecord.auditCode = resolvedAuditCode;
    } else {
      delete finalRecord.auditCode;
    }

    if (resolvedWaConfirmed) {
      finalRecord.whatsappConfirmed = true;
    } else {
      delete finalRecord.whatsappConfirmed;
    }

    if (existingIndex >= 0) {
      list[existingIndex] = finalRecord;
    } else {
      list.unshift(finalRecord);
    }

    const dedupedList = deduplicateRecords(list);
    this._writeGeneration = (this._writeGeneration || 0) + 1;
    safeStorageSet(DB_KEY, JSON.stringify(dedupedList));
    if (!options.preserveUserKey) {
      safeStorageSet(USER_KEY, JSON.stringify({ name: finalRecord.name }));
    }
    enqueuePendingRecord(finalRecord);

    const cloudPromise = this.saveToCloud(finalRecord).catch(err => {
      console.warn('Supabase sync background notice:', err);
      return false;
    });

    return {
      list: dedupedList,
      savedRecord: finalRecord,
      cloudPromise
    };
  },
  /**
   * Aplica uma penalidade (negativa) ou bônus de debate (positivo) diretamente
   * no registro da data alvo do adolescente, preservando outras marcações da data
   * e sem sobrescrever o usuário selecionado (USER_KEY).
   */
  applyDirectAdjustment({ name, date, id = '', category, text, value, note = '', clearIds = [], clearTexts = [] }) {
    const cleanName = String(name || '').trim();
    const targetDate = String(
      date || (typeof getActiveLaunchDateISO === 'function' ? getActiveLaunchDateISO() : (typeof getLocalDateISO === 'function' ? getLocalDateISO() : ''))
    ).trim();
    const numericValue = Number(value || 0);
    if (!cleanName || !targetDate || !text) return null;

    if (isSeasonReadOnly(getSeasonForDate(targetDate))) {
      return {
        blocked: true,
        reason: 'read_only_2026',
        savedRecord: null,
        cloudPromise: Promise.resolve(false)
      };
    }

    const existing = this.findRecord(cleanName, targetDate);
    const existingAnswers = existing && Array.isArray(existing.answers) ? existing.answers : [];
    const hasDetailed = existingAnswers.some(isDetailedAnswer);
    const hasHistoric = existingAnswers.some(isHistoricAnswer);

    if (existing && hasHistoric && !hasDetailed) {
      return {
        blocked: true,
        reason: 'historic_record',
        savedRecord: null,
        cloudPromise: Promise.resolve(false)
      };
    }

    const targetId = String(id || '').trim();
    const targetTextNorm = normalizeForMatch(text);
    const clearIdSet = new Set(
      [...(Array.isArray(clearIds) ? clearIds : []), targetId]
        .map(v => String(v || '').trim())
        .filter(Boolean)
    );
    const clearTextSet = new Set(
      [...(Array.isArray(clearTexts) ? clearTexts : []), text]
        .map(normalizeForMatch)
        .filter(Boolean)
    );

    let nextAnswers = [];
    if (hasDetailed) {
      nextAnswers = existingAnswers
        .map((ans, idx) => {
          const choice = isYesAnswer(ans) ? 'yes' : 'no';
          const ansId = String(ans.id || '').trim();
          const ansText = ans.text || ans.item || '';
          const ansNoValue = Number(ans.noValue ?? (isNoAnswer(ans) ? ans.pontos : 0));
          return {
            ...(ansId ? { id: ansId } : {}),
            index: typeof ans.index === 'number' ? ans.index : idx,
            category: ans.category || ans.categoria || '',
            text: ansText,
            value: Number(ans.value ?? ans.pontos ?? 0),
            noValue: Number.isFinite(ansNoValue) ? ansNoValue : 0,
            choice,
            ...(ans.note ? { note: ans.note } : {}),
            ...(ans.quantity !== undefined ? { quantity: ans.quantity } : {})
          };
        })
        .filter(ans => {
          const ansId = String(ans.id || '').trim();
          const ansTextNorm = normalizeForMatch(ans.text);
          if (ansId && clearIdSet.has(ansId)) return false;
          if (ansTextNorm && (ansTextNorm === targetTextNorm || clearTextSet.has(ansTextNorm))) return false;
          return true;
        });
    }

    nextAnswers.push({
      ...(targetId ? { id: targetId } : {}),
      index: nextAnswers.length,
      category: category || (numericValue < 0 ? 'Penalidade Grave' : 'Debate'),
      text,
      value: numericValue,
      noValue: 0,
      choice: 'yes',
      ...(note ? { note } : {})
    });

    const total = nextAnswers.reduce((acc, a) => {
      if (a.choice === 'yes') return acc + Number(a.value || 0);
      if (a.choice === 'no') return acc + Number(a.noValue || 0);
      return acc;
    }, 0);

    const auditCode = typeof generateAuditCode === 'function'
      ? generateAuditCode(cleanName, targetDate, total)
      : '';

    return this.save({
      id: (existing && existing.id) || `sub_${targetDate}_${slugifyName(cleanName)}`,
      name: cleanName,
      date: targetDate,
      total,
      answers: nextAnswers,
      auditCode,
      whatsappConfirmed: Boolean(existing && existing.whatsappConfirmed),
      submittedAt: new Date().toISOString()
    }, { preserveUserKey: true });
  },
  confirmWhatsapp(recordOrId) {
    const isObj = recordOrId && typeof recordOrId === 'object';
    const targetId = isObj ? recordOrId.id : recordOrId;
    const targetName = isObj && recordOrId.name ? String(recordOrId.name).trim().toLowerCase() : '';
    const targetDate = isObj && recordOrId.date ? String(recordOrId.date).trim() : '';

    if (targetDate && isSeasonReadOnly(getSeasonForDate(targetDate))) {
      return {
        blocked: true,
        reason: 'read_only_2026',
        savedRecord: null,
        cloudPromise: Promise.resolve(false)
      };
    }

    if (!targetId && !(targetName && targetDate)) return Promise.resolve(false);

    const list = this.getAll();
    let idx = targetId ? list.findIndex(item => item.id === targetId) : -1;
    if (idx < 0 && targetName && targetDate) {
      idx = list.findIndex(item =>
        item.date === targetDate && (item.name || '').trim().toLowerCase() === targetName
      );
    }

    let current = idx >= 0 ? list[idx] : null;
    if (!current) {
      const pending = getPendingRecords();
      current = pending.find(item =>
        (targetId && item.id === targetId) ||
        (targetName && targetDate && item.date === targetDate && (item.name || '').trim().toLowerCase() === targetName)
      ) || null;
    }
    if (!current) return Promise.resolve(false);

    if (isSeasonReadOnly(getSeasonForDate(current.date))) {
      return {
        blocked: true,
        reason: 'read_only_2026',
        savedRecord: null,
        cloudPromise: Promise.resolve(false)
      };
    }

    const auditCode = current.auditCode || extractAuditCode(current.answers);
    const updated = {
      ...current,
      whatsappConfirmed: true,
      answers: formatAnswersForStorage(current.answers || [], auditCode, true)
    };
    if (auditCode) updated.auditCode = auditCode;

    if (idx >= 0) {
      list[idx] = updated;
    } else {
      list.unshift(updated);
    }

    const dedupedList = deduplicateRecords(list);
    this._writeGeneration = (this._writeGeneration || 0) + 1;
    safeStorageSet(DB_KEY, JSON.stringify(dedupedList));
    enqueuePendingRecord(updated);

    return this.saveToCloud(updated).catch(err => {
      console.warn('Supabase WhatsApp confirm sync notice:', err);
      return false;
    });
  },
  async syncPending() {
    if (pendingFlushPromise) return pendingFlushPromise;

    pendingFlushPromise = (async () => {
      const pending = getPendingRecords();
      if (pending.length === 0) {
        return { total: 0, synced: 0, remaining: 0 };
      }

      let synced = 0;
      for (const rec of pending) {
        const ok = await this.saveToCloud(rec);
        if (ok) synced++;
      }

      const remaining = this.getPendingCount();
      if (remaining === 0) {
        this.updateSyncBadge('online');
      }
      return { total: pending.length, synced, remaining };
    })().finally(() => {
      pendingFlushPromise = null;
    });

    return pendingFlushPromise;
  },
  async fetchFromCloud() {
    try {
      if (this.getPendingCount() > 0) {
        await this.syncPending();
      }

      const startGen = this._writeGeneration || 0;
      const res = await fetch(`${SUPABASE_CONFIG.url}/rest/v1/teen_scores?select=*&id=not.ilike.portal_*&order=date.desc,submitted_at.desc`, {
        cache: 'no-store',
        headers: {
          'apikey': SUPABASE_CONFIG.anonKey,
          'Authorization': `Bearer ${SUPABASE_CONFIG.anonKey}`
        }
      });
      if (res.ok) {
        const cloudData = await res.json();
        const filteredCloud = Array.isArray(cloudData)
          ? cloudData.filter(item => !isPortalRecord(item))
          : [];
        const pendingRecords = getPendingRecords();
        const pendingKeys = new Set(pendingRecords.map(r => getDedupKey(r)));
        const localSnapshot = ((this._writeGeneration || 0) !== startGen) ? this.getAll() : [];

        if (filteredCloud.length > 0 || pendingRecords.length > 0 || localSnapshot.length > 0) {
          const cloudWithoutPending = filteredCloud.filter(raw => {
            const norm = normalizeRecord(raw);
            return norm && !pendingKeys.has(getDedupKey(norm));
          });
          const baseMerged = deduplicateRecords([...cloudWithoutPending, ...localSnapshot]);
          const byKey = new Map(baseMerged.map((r, idx) => [getDedupKey(r, idx), r]));
          pendingRecords.forEach((pRec, idx) => {
            byKey.set(getDedupKey(pRec, idx), pRec);
          });
          const merged = Array.from(byKey.values()).sort((a, b) => {
            const dateDiff = (b.date || '').localeCompare(a.date || '');
            if (dateDiff !== 0) return dateDiff;
            return getRecordTimestamp(b) - getRecordTimestamp(a);
          });

          safeStorageSet(DB_KEY, JSON.stringify(merged));
          this.updateSyncBadge(pendingRecords.length > 0 ? 'local' : 'online');
          return merged;
        }

        this.updateSyncBadge(pendingRecords.length > 0 ? 'local' : 'online');
        return this.getAll();
      }
    } catch (e) {
      console.warn('Supabase offline / fallback ativo:', e.message);
    }
    this.updateSyncBadge('local');
    return this.getAll();
  },
  saveToCloud(entry) {
    const id = entry && entry.id ? String(entry.id) : '';
    const prev = id ? (pendingCloudWrites.get(id) || Promise.resolve()) : Promise.resolve();
    const run = prev.catch(() => {}).then(() => this._postToCloud(entry));

    if (id) {
      pendingCloudWrites.set(id, run);
      run.finally(() => {
        if (pendingCloudWrites.get(id) === run) {
          pendingCloudWrites.delete(id);
        }
      });
    }

    return run;
  },
  async _postToCloud(entry) {
    if (!entry || isPortalRecord(entry)) return false;
    try {
      const cleanName = (entry.name || '').trim();
      const entryDate = entry.date || (typeof getLocalDateISO === 'function' ? getLocalDateISO() : '');
      const resolvedId = entry.id || (entryDate && cleanName ? `sub_${entryDate}_${slugifyName(cleanName)}` : `sub_${Date.now()}`);
      const rawAnswers = Array.isArray(entry.answers) ? entry.answers : [];
      const isHistoricEmpty = rawAnswers.length === 0 && /^(rec|base)_/i.test(String(resolvedId));
      const answers = isHistoricEmpty
        ? buildHistoricAnswers(entry.total)
        : formatAnswersForStorage(rawAnswers, entry.auditCode, entry.whatsappConfirmed);

      const payload = {
        id: resolvedId,
        name: cleanName,
        date: entryDate,
        total: Number.isFinite(Number(entry.total)) ? Number(entry.total) : 0,
        answers,
        submitted_at: entry.submittedAt || entry.submitted_at || new Date().toISOString()
      };

      const body = JSON.stringify(payload);
      const fetchOpts = {
        method: 'POST',
        headers: {
          'apikey': SUPABASE_CONFIG.anonKey,
          'Authorization': `Bearer ${SUPABASE_CONFIG.anonKey}`,
          'Content-Type': 'application/json',
          'Prefer': 'resolution=merge-duplicates,return=minimal'
        },
        body
      };

      if (body.length <= KEEPALIVE_MAX_BYTES) {
        fetchOpts.keepalive = true;
      }

      const res = await fetch(`${SUPABASE_CONFIG.url}/rest/v1/teen_scores`, fetchOpts);
      if (res.ok) {
        clearPendingRecordIfUnchanged({
          ...entry,
          id: resolvedId,
          name: cleanName,
          date: entryDate,
          total: payload.total,
          answers,
          submittedAt: payload.submitted_at,
          submitted_at: payload.submitted_at
        });
        this.updateSyncBadge(this.getPendingCount() > 0 ? 'local' : 'online');
        return true;
      }
      console.warn('Supabase saveToCloud HTTP error:', res.status, await res.text());
    } catch (e) {
      console.warn('Erro ao sincronizar com Supabase:', e);
    }
    this.updateSyncBadge('local');
    return false;
  },
  updateSyncBadge(status) {
    if (typeof document === 'undefined') return;
    const badge = document.getElementById('cloudSyncBadge');
    if (!badge) return;
    if (status === 'online') {
      badge.innerHTML = '<span class="cloud-dot online"></span> Nuvem Ao Vivo';
      badge.title = 'Conectado ao Supabase em tempo real';
    } else {
      const pendingCount = this.getPendingCount();
      badge.innerHTML = '<span class="cloud-dot local"></span> Sincronizado Local';
      badge.title = pendingCount > 0
        ? `${pendingCount} lançamento(s) aguardando conexão para sincronizar`
        : 'Armazenamento local ativo';
    }
  },
  initRealtime() {
    const setup = () => {
      if (typeof window !== 'undefined' && window.supabase && !supabaseClient) {
        try {
          supabaseClient = window.supabase.createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.anonKey);
          supabaseClient
            .channel('public:teen_scores')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'teen_scores' }, (payload) => {
              const touched = (payload && (payload.new || payload.old)) || null;
              if (isDebatePortalRecord(touched)) {
                if (realtimeDebateFetchTimer) clearTimeout(realtimeDebateFetchTimer);
                realtimeDebateFetchTimer = setTimeout(async () => {
                  realtimeDebateFetchTimer = null;
                  await DebateDB.fetchFromCloud();
                  if (typeof renderDebatesTab === 'function') renderDebatesTab();
                }, 500);
                return;
              }
              if (isPortalRecord(touched)) {
                return;
              }
              if (realtimeScoreFetchTimer) clearTimeout(realtimeScoreFetchTimer);
              realtimeScoreFetchTimer = setTimeout(async () => {
                realtimeScoreFetchTimer = null;
                await TeenDB.fetchFromCloud();
                if (typeof renderRanking === 'function') renderRanking();
              }, 500);
            })
            .subscribe((status) => {
              if (status === 'SUBSCRIBED') {
                TeenDB.updateSyncBadge(TeenDB.getPendingCount() > 0 ? 'local' : 'online');
              }
            });
        } catch (e) {
          console.warn('Realtime client init notice:', e);
        }
      }
    };

    if (typeof window === 'undefined') return;

    if (!window.__teenDbSyncListenersBound) {
      window.__teenDbSyncListenersBound = true;
      window.addEventListener('online', () => {
        TeenDB.syncPending().then((res) => {
          if (res && res.synced > 0 && typeof renderRanking === 'function') {
            renderRanking();
          }
        }).catch(() => {});
        DebateDB.syncPending().then((res) => {
          if (res && res.synced > 0 && typeof renderDebatesTab === 'function') {
            renderDebatesTab();
          }
        }).catch(() => {});
      });
      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') {
            if (TeenDB.getPendingCount() > 0) {
              TeenDB.syncPending().then((res) => {
                if (res && res.synced > 0 && typeof renderRanking === 'function') {
                  renderRanking();
                }
              }).catch(() => {});
            }
            if (DebateDB.getPendingCount() > 0) {
              DebateDB.syncPending().then((res) => {
                if (res && res.synced > 0 && typeof renderDebatesTab === 'function') {
                  renderDebatesTab();
                }
              }).catch(() => {});
            }
          }
        });
      }
    }

    if (window.supabase) {
      setup();
    } else {
      window.addEventListener('load', setup);
    }
  },
  getLastUser() {
    const storage = getSafeStorage();
    try {
      const raw = storage ? storage.getItem(USER_KEY) : null;
      return raw ? JSON.parse(raw) : { name: '' };
    } catch {
      return { name: '' };
    }
  },
  clear() {
    this._writeGeneration = (this._writeGeneration || 0) + 1;
    safeStorageRemove(DB_KEY);
    safeStorageRemove(PENDING_SYNC_KEY);
  },
  resetToOfficial() {
    const seedSource = typeof OFFICIAL_SEED_RECORDS !== 'undefined' ? OFFICIAL_SEED_RECORDS : [];
    const seeded = seedSource.map(normalizeRecord).filter(Boolean);
    this._writeGeneration = (this._writeGeneration || 0) + 1;
    safeStorageSet(DB_KEY, JSON.stringify(seeded));
    safeStorageRemove(PENDING_SYNC_KEY);
    return seeded;
  },
  getLeaderboard(seasonId) {
    const resolvedSeason = seasonId || (typeof getDefaultActiveSeason === 'function' ? getDefaultActiveSeason() : '2027-1');
    const seasonRecords = filterRecordsBySeason(
      deduplicateRecords(this.getAll().filter(item => !isPortalRecord(item))),
      resolvedSeason
    );
    const grouped = {};

    if (typeof REGISTERED_TEENS !== 'undefined' && Array.isArray(REGISTERED_TEENS)) {
      REGISTERED_TEENS.forEach(teen => {
        const clean = (teen.name || '').trim();
        if (clean) {
          grouped[clean.toLowerCase()] = {
            name: clean,
            totalPoints: 0,
            count: 0,
            nonAdventistVisits: 0,
            esDirections: 0,
            lastDate: ''
          };
        }
      });
    }

    seasonRecords.forEach(sub => {
      if (!sub || isPortalRecord(sub)) return;
      const cleanName = (sub.name || '').trim();
      if (!cleanName) return;
      const key = cleanName.toLowerCase();
      if (!grouped[key]) {
        grouped[key] = {
          name: cleanName,
          totalPoints: 0,
          count: 0,
          nonAdventistVisits: 0,
          esDirections: 0,
          lastDate: sub.date || ''
        };
      }
      grouped[key].totalPoints += Number(sub.total || 0);
      grouped[key].count += 1;

      const answers = Array.isArray(sub.answers) ? sub.answers : [];
      answers.forEach(a => {
        if (!isYesAnswer(a)) return;
        const aId = String(a.id || '').trim();
        const aTextNorm = normalizeForMatch(a.text || a.item || '');
        if (aId === 'visitas_nao_adventistas' || aTextNorm.includes('visitas nao adventistas')) {
          const qty = Number(a.quantity || 1);
          grouped[key].nonAdventistVisits += Number.isFinite(qty) && qty > 0 ? qty : 1;
        }
        if (aId === 'dirigir_es' || aTextNorm === 'dirigir a escola sabatina') {
          grouped[key].esDirections += 1;
        }
      });

      if (sub.date && sub.date > grouped[key].lastDate) {
        grouped[key].lastDate = sub.date;
      }
    });

    return Object.values(grouped).sort((a, b) => {
      if (b.totalPoints !== a.totalPoints) {
        return b.totalPoints - a.totalPoints;
      }
      if (b.nonAdventistVisits !== a.nonAdventistVisits) {
        return b.nonAdventistVisits - a.nonAdventistVisits;
      }
      if (b.esDirections !== a.esDirections) {
        return b.esDirections - a.esDirections;
      }
      if (b.count !== a.count) {
        return b.count - a.count;
      }
      return a.name.localeCompare(b.name, 'pt-BR');
    });
  }
};

/**
 * ─────────────────────────────────────────────────────────────
 * PERSISTÊNCIA DE SORTEIOS DE DEBATE (portal_debate_<YYYY-MM-DD>)
 * Reaproveita o isolamento nativo `portal_*` na tabela teen_scores
 * do Supabase — funciona ao vivo sem precisar criar novas tabelas.
 * ─────────────────────────────────────────────────────────────
 */
const DebateDB = {
  _readPendingQueue() {
    const storage = getSafeStorage();
    if (!storage) return {};
    try {
      const raw = storage.getItem(PENDING_DEBATES_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : {};
    } catch {
      return {};
    }
  },
  _writePendingQueue(queueMap) {
    const keys = Object.keys(queueMap || {});
    if (keys.length === 0) {
      safeStorageRemove(PENDING_DEBATES_KEY);
    } else {
      safeStorageSet(PENDING_DEBATES_KEY, JSON.stringify(queueMap));
    }
  },
  _enqueuePending(draw) {
    if (!draw || !draw.targetDate) return;
    const id = draw.id || `portal_debate_${draw.targetDate}`;
    const queue = this._readPendingQueue();
    queue[id] = { ...draw, id };
    this._writePendingQueue(queue);
  },
  _clearPendingIfUnchanged(draw) {
    if (!draw) return;
    const id = draw.id || (draw.targetDate ? `portal_debate_${draw.targetDate}` : '');
    if (!id) return;
    const queue = this._readPendingQueue();
    if (!queue[id]) return;
    if (String(queue[id].updatedAt || '') === String(draw.updatedAt || '')) {
      delete queue[id];
      this._writePendingQueue(queue);
    }
  },
  getPendingRecords() {
    return Object.values(this._readPendingQueue()).filter(d => d && d.targetDate);
  },
  getPendingCount() {
    return this.getPendingRecords().length;
  },
  getAll() {
    const storage = getSafeStorage();
    if (!storage) return [];
    try {
      const raw = storage.getItem(DEBATES_DB_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed)
        ? parsed.sort((a, b) => String(b.targetDate || '').localeCompare(String(a.targetDate || '')))
        : [];
    } catch {
      return [];
    }
  },
  _writeLocal(list) {
    const sorted = [...list].sort((a, b) => String(b.targetDate || '').localeCompare(String(a.targetDate || '')));
    safeStorageSet(DEBATES_DB_KEY, JSON.stringify(sorted));
  },
  save(draw) {
    if (!draw || !draw.targetDate) return null;
    const id = draw.id || `portal_debate_${draw.targetDate}`;
    const normalized = {
      ...draw,
      id,
      updatedAt: new Date().toISOString()
    };
    const list = this.getAll().filter(item => item.id !== id && item.targetDate !== draw.targetDate);
    list.unshift(normalized);
    this._writeLocal(list);
    this._enqueuePending(normalized);

    const cloudPromise = this.saveToCloud(normalized).catch(err => {
      console.warn('Supabase debate sync notice:', err);
      return false;
    });

    return { draw: normalized, list: this.getAll(), cloudPromise };
  },
  async syncPending() {
    if (pendingDebatesFlushPromise) return pendingDebatesFlushPromise;

    pendingDebatesFlushPromise = (async () => {
      const pending = this.getPendingRecords();
      if (pending.length === 0) {
        return { total: 0, synced: 0, remaining: 0 };
      }
      let synced = 0;
      for (const draw of pending) {
        const ok = await this.saveToCloud(draw);
        if (ok) synced++;
      }
      return { total: pending.length, synced, remaining: this.getPendingCount() };
    })().finally(() => {
      pendingDebatesFlushPromise = null;
    });

    return pendingDebatesFlushPromise;
  },
  async saveToCloud(draw) {
    if (!draw || !draw.targetDate) return false;
    const id = draw.id || `portal_debate_${draw.targetDate}`;
    const payload = {
      id,
      name: `Debate ${draw.targetDate}`,
      date: draw.targetDate,
      total: 0,
      answers: [draw],
      submitted_at: draw.updatedAt || new Date().toISOString()
    };
    try {
      const res = await fetch(`${SUPABASE_CONFIG.url}/rest/v1/teen_scores`, {
        method: 'POST',
        headers: {
          'apikey': SUPABASE_CONFIG.anonKey,
          'Authorization': `Bearer ${SUPABASE_CONFIG.anonKey}`,
          'Content-Type': 'application/json',
          'Prefer': 'resolution=merge-duplicates,return=minimal'
        },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        this._clearPendingIfUnchanged({ ...draw, id });
        return true;
      }
      this._enqueuePending({ ...draw, id });
      return false;
    } catch (e) {
      console.warn('Erro ao salvar sorteio de debate no Supabase:', e);
      this._enqueuePending({ ...draw, id });
      return false;
    }
  },
  async fetchFromCloud() {
    try {
      if (this.getPendingCount() > 0) {
        await this.syncPending();
      }

      const res = await fetch(`${SUPABASE_CONFIG.url}/rest/v1/teen_scores?select=*&id=ilike.portal_debate_*&order=date.desc`, {
        cache: 'no-store',
        headers: {
          'apikey': SUPABASE_CONFIG.anonKey,
          'Authorization': `Bearer ${SUPABASE_CONFIG.anonKey}`
        }
      });
      if (!res.ok) return this.getAll();
      const rows = await res.json();
      if (!Array.isArray(rows)) return this.getAll();

      const cloudDraws = rows
        .map(row => {
          const payload = Array.isArray(row.answers) && row.answers[0] && typeof row.answers[0] === 'object'
            ? row.answers[0]
            : null;
          if (!payload || !payload.targetDate) return null;
          return { ...payload, id: row.id };
        })
        .filter(Boolean);

      const pendingDraws = this.getPendingRecords();
      if (cloudDraws.length > 0 || pendingDraws.length > 0) {
        const local = this.getAll();
        const byId = new Map();
        [...local, ...cloudDraws].forEach(d => {
          const prev = byId.get(d.id);
          if (!prev || String(d.updatedAt || '') >= String(prev.updatedAt || '')) {
            byId.set(d.id, d);
          }
        });
        // Pending local draws always take priority over cloud copies
        pendingDraws.forEach(d => {
          byId.set(d.id, d);
        });
        const merged = Array.from(byId.values());
        this._writeLocal(merged);
        return this.getAll();
      }
    } catch (e) {
      console.warn('DebateDB offline / fallback local ativo:', e.message);
    }
    return this.getAll();
  }
};

function buildCSVContent(records, formatDateFn) {
  const fmtDate = formatDateFn || (typeof formatDateBR === 'function' ? formatDateBR : (d => d || ''));
  const fmtPts = typeof formatSignedPoints === 'function'
    ? formatSignedPoints
    : (v => (Number(v || 0) > 0 ? `+${Number(v)}` : String(Number(v || 0))));

  let csv = 'Temporada;Data;Nome;Pontuação;Qtd Itens;Código Auditoria;Itens / Penalidades\n';
  const sorted = deduplicateRecords(records);

  sorted.forEach(sub => {
    const season = getSeasonForDate(sub.date);
    const fDate = fmtDate(sub.date);
    const answers = Array.isArray(sub.answers) ? sub.answers : [];
    const yesItems = answers.filter(isYesAnswer);
    const deductedNoItems = answers.filter(a => isNoAnswer(a) && Number(a.noValue ?? a.pontos ?? 0) < 0);
    const isHistoric = yesItems.length === 0 && deductedNoItems.length === 0 && answers.some(isHistoricAnswer);

    const detailParts = [
      ...yesItems.map(a => `${a.text || a.item} (${fmtPts(Number(a.value ?? a.pontos ?? 0))})`),
      ...deductedNoItems.map(a => `Não cumpriu: ${a.text || a.item} (${fmtPts(Number(a.noValue ?? a.pontos ?? 0))})`)
    ];

    const cumpridos = detailParts.length > 0
      ? detailParts.join(' | ')
      : (isHistoric ? 'Registro histórico consolidado' : '');

    const auditCode = extractAuditCode(answers, sub.auditCode);
    const safeDate = String(fDate || '').replace(/"/g, '""');
    const safeName = String(sub.name || '').replace(/"/g, '""');
    const safeAudit = String(auditCode || '').replace(/"/g, '""');
    const safeCumpridos = String(cumpridos || '').replace(/"/g, '""');

    csv += `"${season}";"${safeDate}";"${safeName}";${Number(sub.total || 0)};${yesItems.length};"${safeAudit}";"${safeCumpridos}"\n`;
  });

  return csv;
}

function exportCSV(season) {
  const resolvedSeason = season || (typeof getDefaultActiveSeason === 'function' ? getDefaultActiveSeason() : '2027-1');
  const records = resolvedSeason === 'all'
    ? deduplicateRecords(TeenDB.getAll())
    : deduplicateRecords(TeenDB.getAllBySeason(resolvedSeason));
  if (!records.length) {
    alert('Nenhum dado registrado nesta temporada para exportar.');
    return;
  }

  const csv = buildCSVContent(records);
  const blob = new Blob(["\ufeff" + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ranking_escola_sabatina_${resolvedSeason}_${getLocalDateISO()}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    DB_KEY,
    USER_KEY,
    PENDING_SYNC_KEY,
    DEBATES_DB_KEY,
    PENDING_DEBATES_KEY,
    SUPABASE_CONFIG,
    TeenDB,
    DebateDB,
    getSeason2027StartDate,
    getSeason2027SecondStartDate,
    getSeasonForDate,
    isSeasonReadOnly,
    filterRecordsBySeason,
    safeStorageSet,
    safeStorageRemove,
    slugifyName,
    isYesAnswer,
    isNoAnswer,
    isDetailedAnswer,
    isHistoricAnswer,
    buildHistoricAnswers,
    extractAuditCode,
    extractWhatsappConfirmed,
    formatAnswersForStorage,
    isPortalRecord,
    isDebatePortalRecord,
    normalizeRecord,
    deduplicateRecords,
    buildCSVContent,
    exportCSV
  };
}
