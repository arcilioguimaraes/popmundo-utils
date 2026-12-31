// ============================================================================
// MÓDULO ISOLADO: Char - Skate (integrado ao Popmundo Utils)
// Criado por Arcilio
// ============================================================================
import { obterIdiomaUtils } from '../core/i18n.js';
import { fetchComFilaGlobal } from '../core/request-queue.js';

export function criarModuloCharSkate() {

  const SCRIPT_VERSION = '1.0.6';
  const MODULE_ID = 'char-skate';
  const ROOT_ID = 'pm-char-skate-root';
  const STYLE_ID = 'pm-char-skate-style';

  const STORAGE_KEYS = {
    cooldownPrefix: 'pm_char_skate_cd_v1_',
    parkCachePrefix: 'pm_char_skate_park_v1_',
    statsPrefix: 'pm_char_skate_stats_v1_',
    autoEnabledPrefix: 'pm_char_skate_auto_v1_',
    preferHoverboard: 'pm_char_skate_pref_hover_v1'
  };

  // Cooldown oficial do skate: 4 horas e 2 minutos
  const SKATE_COOLDOWN_MS = (4 * 60 + 2) * 60 * 1000;
  const AUTO_SAFETY_JITTER_MS = 8000;
  const TOTAL_TRICKS = 32;
  const PARK_CATEGORY_ID = '3';
  const REQUEST_DELAY_MS = 950;
  const REQUEST_JITTER_MS = 250;
  const FETCH_TIMEOUT_MS = 22000;
  const MAX_LOG_ENTRIES = 80;

  let instanciaAtiva = null;
  let onFecharCallback = null;
  let hostManaged = false;
  let hostLangOverride = '';
  let hostThemeOverride = null;

  let isRunning = false;
  let stopRequested = false;
  let isMinimized = false;
  let isRefreshingStats = false;
  let inFlightRefreshPromise = null;
  let autoLoopActive = false;
  let autoTargetChar = null; // { id, name } fixado ao ativar modo automático
  let autoTimerId = null;
  let countdownTickerId = null;
  let lastRequestAt = 0;

  let currentChar = null; // { id, name }
  let currentCity = null; // { id, name }
  let skateStats = null;  // { tricksLanded, tricksMastered, skillStars, skillFound, updatedAtMs }
  let detectedBoards = []; // [{ kind: 'hoverboard'|'normal', name, itemDetailsUrl }]
  let statusKind = 'idle'; // 'idle' | 'running' | 'ok' | 'wait' | 'error'
  let statusText = '';
  let logs = [];

  function getSharedHost() {
    if (typeof unsafeWindow !== 'undefined' && unsafeWindow) return unsafeWindow;
    return window;
  }

  function storeGet(key, defVal) {
    try {
      if (typeof GM_getValue === 'function') {
        const val = GM_getValue(key, defVal);
        return val === undefined ? defVal : val;
      }
      const raw = localStorage.getItem(key);
      return raw !== null ? JSON.parse(raw) : defVal;
    } catch (_) {
      return defVal;
    }
  }

  function storeSet(key, val) {
    try {
      if (typeof GM_setValue === 'function') {
        GM_setValue(key, val);
      } else {
        localStorage.setItem(key, JSON.stringify(val));
      }
    } catch (_) { /* ignore */ }
  }

  function getLang() {
    if (hostLangOverride === 'en' || hostLangOverride === 'pt') return hostLangOverride;
    const utilLang = typeof obterIdiomaUtils === 'function' ? obterIdiomaUtils() : '';
    if (utilLang === 'en' || utilLang === 'pt') return utilLang;
    const saved = String(storeGet('pm_utils_idioma_v1', '') || '').toLowerCase();
    if (saved === 'en' || saved === 'pt') return saved;
    return /^en/i.test(navigator.language || '') ? 'en' : 'pt';
  }

  function currentLocaleCode() {
    return getLang() === 'en' ? 'en' : 'pt-BR';
  }

  function t(pt, en) {
    return getLang() === 'en' ? en : pt;
  }

  function fmt(pt, en, vars = {}) {
    let out = t(pt, en);
    Object.entries(vars).forEach(([k, v]) => {
      out = out.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v ?? ''));
    });
    return out;
  }

  function cleanText(str) {
    return String(str || '').replace(/\s+/g, ' ').trim();
  }

  function normalizeText(str) {
    let txt = cleanText(str).toLowerCase();
    try {
      txt = txt.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    } catch (_) { /* ignore */ }
    return txt;
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  async function waitRequestSlot() {
    if (lastRequestAt > 0) {
      const targetGap = REQUEST_DELAY_MS + Math.floor(Math.random() * (REQUEST_JITTER_MS + 1));
      const elapsed = Date.now() - lastRequestAt;
      if (elapsed < targetGap) {
        await sleep(targetGap - elapsed);
      }
    }
    lastRequestAt = Date.now();
  }

  function addLog(msg, tone = '') {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');
    logs.unshift({ time: `${hh}:${mm}:${ss}`, msg: String(msg || ''), tone });
    if (logs.length > MAX_LOG_ENTRIES) logs.length = MAX_LOG_ENTRIES;
    renderUI();
  }

  function setStatus(kind, txt) {
    statusKind = kind || 'idle';
    statusText = String(txt || '');
    renderUI();
  }

  async function fetchDoc(url, options = {}) {
    await waitRequestSlot();
    const absUrl = new URL(url, window.location.origin).href;
    const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS) : null;

    try {
      const res = await fetchComFilaGlobal(absUrl, {
        credentials: 'include',
        headers: options.headers || {},
        method: options.method || 'GET',
        body: options.body || undefined,
        signal: ctrl ? ctrl.signal : undefined
      }, { minGapMs: 850, retryOnRateLimit: !options.method || options.method === 'GET' });
      const html = await res.text();
      lastRequestAt = Date.now();

      if (res.status === 429 || res.status === 503) {
        throw new Error(fmt(
          'Servidor limitou requisições (HTTP {status}). Pausado com segurança.',
          'Server rate-limited requests (HTTP {status}). Paused safely.',
          { status: res.status }
        ));
      }
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      if (/\/Login\.aspx/i.test(res.url || '')) {
        throw new Error(t('Sessão expirada no Popmundo. Faça login novamente.', 'Popmundo session expired. Please log in again.'));
      }
      const doc = new DOMParser().parseFromString(html, 'text/html');
      if (doc.querySelector('#ctl00_cphLeftColumn input[type="password"]')) {
        throw new Error(t('Sessão expirada no Popmundo. Faça login novamente.', 'Popmundo session expired. Please log in again.'));
      }
      return { url: res.url || absUrl, doc };
    } catch (err) {
      if (err && err.name === 'AbortError') {
        throw new Error(t('Tempo esgotado ao aguardar resposta do Popmundo.', 'Timed out waiting for Popmundo response.'));
      }
      throw err;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  const EMPTY_NOTICE_RE = /^(?:nenhuma\s+nova\s+informacao\s+para\s+exibir\.?|no\s+new\s+information\s+to\s+display\.?|carregando\s+o?\s*status\.{0,3}|loading\s+status\.{0,3}|carregando\.{0,3}|loading\.{0,3})$/i;

  function cleanNotificationText(raw) {
    let str = String(raw || '');
    if (/<[^>]+>/.test(str)) {
      try {
        const parsed = new DOMParser().parseFromString(str, 'text/html');
        str = parsed?.body?.textContent || str;
      } catch (_) {
        str = str.replace(/<[^>]*>/g, ' ');
      }
    }
    return cleanText(str);
  }

  function parsePageNotificationsPayload(rawPayload) {
    try {
      const outer = typeof rawPayload === 'string' ? JSON.parse(rawPayload) : rawPayload;
      if (!outer || typeof outer !== 'object') return [];
      const rawList = typeof outer.d === 'string' ? JSON.parse(outer.d) : outer.d;
      if (!Array.isArray(rawList)) return [];
      const seen = new Set();
      const out = [];
      for (const m of rawList) {
        if (!m || typeof m.Text !== 'string') continue;
        const text = cleanNotificationText(m.Text);
        if (!text || text.length > 400 || EMPTY_NOTICE_RE.test(normalizeText(text))) continue;
        const status = Number(m.Status ?? 0);
        const key = `${status}|${text}`;
        if (!seen.has(key)) {
          seen.add(key);
          out.push({ status, text, fromWs: true });
        }
      }
      return out;
    } catch (_) {
      return [];
    }
  }

  async function readPageNotifications(originUrl = window.location.origin) {
    await waitRequestSlot();
    const wsUrl = new URL('/WebServices/A/Open.asmx/GetPageNotifications', originUrl).href;
    const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS) : null;

    try {
      const res = await fetchComFilaGlobal(wsUrl, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Accept': 'application/json, text/javascript, */*; q=0.01'
        },
        body: JSON.stringify({ ts: String(Date.now()) }),
        signal: ctrl ? ctrl.signal : undefined
      }, { minGapMs: 500, retryOnRateLimit: false });
      lastRequestAt = Date.now();

      if (res.status === 429 || res.status === 503) {
        throw new Error(fmt(
          'Servidor limitou requisições (HTTP {status}). Pausado com segurança.',
          'Server rate-limited requests (HTTP {status}). Paused safely.',
          { status: res.status }
        ));
      }
      if (!res.ok) {
        return { ok: false, items: [] };
      }
      const jsonText = await res.text();
      return { ok: true, items: parsePageNotificationsPayload(jsonText) };
    } catch (err) {
      if (err && /HTTP 429|HTTP 503|rate-limited/i.test(String(err.message || ''))) {
        throw err;
      }
      return { ok: false, items: [] };
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  function extractNotificationMessages(doc) {
    if (!doc) return [];
    const selectors = [
      '#ppm-notifications div',
      '#ppm-notifications p',
      '#ppm-notifications li',
      '#notifications .notification',
      '#notifications div',
      '.notifications .notification',
      '.notifications div',
      '.notification-real',
      '.notification-error',
      '.notificationError',
      '.notification-success',
      '.notificationSuccess',
      '#ctl00_cphTopColumn_ctl00_divNotifications div',
      '#ctl00_cphTopColumn_ctl00_divNotifications p',
      '#ppm-notifications',
      '#notifications',
      '.notifications',
      '#ctl00_cphTopColumn_ctl00_divNotifications',
      '.error',
      '.warning',
      '.validation-summary-errors',
      '[id*="Notification"]'
    ].join(', ');

    const seen = new Set();
    const msgs = [];

    Array.from(doc.querySelectorAll(selectors)).forEach(el => {
      const children = typeof el.querySelectorAll === 'function' ? Array.from(el.querySelectorAll('div, p, li')) : [];
      if (children.some(ch => ch !== el)) return;
      const txt = cleanText(el.textContent || '');
      if (!txt || txt.length > 400) return;
      if (EMPTY_NOTICE_RE.test(normalizeText(txt))) return;
      if (!seen.has(txt)) {
        seen.add(txt);
        msgs.push(txt);
      }
    });

    if (doc.body) {
      const bodyTxt = cleanText(doc.body.textContent || '');
      const mWait = /(?:Voc[êe]\s+n[ãa]o\s+pode\s+fazer\s+isso\s+ainda[^.!]*[.!]?(?:\s*Precisa\s+esperar[^.!]*[.!]?)?|You\s+can(?:not|'t)\s+do\s+(?:that|this)\s+yet[^.!]*[.!]?(?:\s*You\s+need\s+to\s+wait[^.!]*[.!]?)?)/i.exec(bodyTxt);
      if (mWait && mWait[0]) {
        const cleanWait = cleanText(mWait[0]);
        if (cleanWait && !seen.has(cleanWait)) {
          seen.add(cleanWait);
          msgs.push(cleanWait);
        }
      }
    }

    return msgs;
  }

  function extractNotificationsText(doc) {
    return extractNotificationMessages(doc).join(' | ');
  }

  function parseWaitDurationMs(rawMsg) {
    const norm = normalizeText(rawMsg);
    if (!norm) return 0;
    const hM = /(\d+)\s*(?:hora\(s\)|horas?|h(?:ours?)?)\b/i.exec(norm);
    const mM = /(\d+)\s*(?:minuto\(s\)|minutos?|mins?|m(?:inutes?)?)\b/i.exec(norm);
    const sM = /(\d+)\s*(?:segundo\(s\)|segundos?|secs?|s(?:econds?)?)\b/i.exec(norm);
    const h = hM ? (parseInt(hM[1], 10) || 0) : 0;
    const m = mM ? (parseInt(mM[1], 10) || 0) : 0;
    const s = sM ? (parseInt(sM[1], 10) || 0) : 0;
    if (h === 0 && m === 0 && s === 0 && /(?:menos\s+de\s+(?:1|um)\s+minuto|less\s+than\s+(?:a|1|one)\s+minute)/i.test(norm)) {
      return 60 * 1000;
    }
    return ((h * 3600) + (m * 60) + s) * 1000;
  }

  function serializeAspNetForm(doc, form, submitEl) {
    const body = new URLSearchParams();
    Array.from(form.querySelectorAll('input, select, textarea')).forEach(el => {
      const name = el.getAttribute('name') || el.name;
      if (!name || el.disabled) return;
      const type = String(el.getAttribute('type') || '').toLowerCase();
      if ((type === 'checkbox' || type === 'radio') && !el.checked) return;
      if (['submit', 'button', 'image', 'reset'].includes(type)) return;
      if (el.tagName === 'SELECT' && el.multiple) {
        Array.from(el.selectedOptions || []).forEach(opt => body.append(name, opt.value ?? ''));
        return;
      }
      body.set(name, el.value ?? '');
    });

    ['__EVENTTARGET', '__EVENTARGUMENT', '__VIEWSTATE', '__VIEWSTATEGENERATOR', '__EVENTVALIDATION', '__PREVIOUSPAGE'].forEach(name => {
      const el = doc.querySelector(`input[name="${name}"]`);
      if (el && !body.has(name)) {
        body.set(name, el.value ?? '');
      }
    });

    if (submitEl) {
      const name = submitEl.getAttribute('name') || submitEl.getAttribute('id') || submitEl.name || submitEl.id;
      const type = String(submitEl.getAttribute('type') || '').toLowerCase();
      if (name) {
        if (type === 'image') {
          body.set(`${name}.x`, '1');
          body.set(`${name}.y`, '1');
        } else {
          body.set(name, submitEl.getAttribute('value') || submitEl.value || 'Submit');
        }
      }
    }

    return body;
  }

  // =========================================================================
  // PERSISTÊNCIA POR PERSONAGEM & CIDADE (COOLDOWN 4H02M, CACHE DE PISTA)
  // =========================================================================

  function activeCharKey() {
    return currentChar?.id ? String(currentChar.id) : 'default';
  }

  function getLastSkateUsedAt(charId = activeCharKey()) {
    const raw = Number(storeGet(`${STORAGE_KEYS.cooldownPrefix}${charId}`, 0));
    return Number.isFinite(raw) && raw > 0 ? raw : 0;
  }

  function setLastSkateUsedAt(ts = Date.now(), charId = activeCharKey()) {
    const clean = Number.isFinite(Number(ts)) && Number(ts) > 0 ? Math.round(Number(ts)) : 0;
    storeSet(`${STORAGE_KEYS.cooldownPrefix}${charId}`, clean);
    return clean;
  }

  function getSkateCooldownState(nowMs = Date.now(), charId = activeCharKey()) {
    const lastUsedAt = getLastSkateUsedAt(charId);
    if (!lastUsedAt) {
      return { lastUsedAt: 0, elapsedMs: 0, remainingMs: 0, readyAtMs: 0, status: 'ready' };
    }
    const elapsedMs = Math.max(0, nowMs - lastUsedAt);
    const readyAtMs = lastUsedAt + SKATE_COOLDOWN_MS;
    const remainingMs = Math.max(0, readyAtMs - nowMs);
    return {
      lastUsedAt,
      elapsedMs,
      remainingMs,
      readyAtMs,
      status: remainingMs > 0 ? 'waiting' : 'ready'
    };
  }

  function formatHms(ms) {
    const totalSec = Math.max(0, Math.ceil(Number(ms || 0) / 1000));
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    return [h, m, s].map(n => String(n).padStart(2, '0')).join(':');
  }

  function formatClockTime(ms) {
    const ts = Number(ms);
    if (!Number.isFinite(ts) || ts <= 0) return '—';
    const d = new Date(ts);
    return [d.getHours(), d.getMinutes(), d.getSeconds()].map(n => String(n).padStart(2, '0')).join(':');
  }

  function getCachedSkatePark(cityId) {
    const id = String(cityId || '').trim();
    if (!id) return null;
    const cached = storeGet(`${STORAGE_KEYS.parkCachePrefix}${id}`, null);
    if (!cached || typeof cached !== 'object' || !cached.localeId || !cached.localeUrl) return null;
    return cached;
  }

  function setCachedSkatePark(cityId, parkInfo) {
    const id = String(cityId || '').trim();
    if (!id) return;
    if (!parkInfo || !parkInfo.localeId) {
      storeSet(`${STORAGE_KEYS.parkCachePrefix}${id}`, null);
      return;
    }
    storeSet(`${STORAGE_KEYS.parkCachePrefix}${id}`, {
      cityId: id,
      localeId: String(parkInfo.localeId),
      localeName: String(parkInfo.localeName || ''),
      localeUrl: String(parkInfo.localeUrl || ''),
      itemsUrl: String(parkInfo.itemsUrl || ''),
      savedAtMs: Date.now()
    });
  }

  function getSavedStats(charId = activeCharKey()) {
    const raw = storeGet(`${STORAGE_KEYS.statsPrefix}${charId}`, null);
    if (!raw || typeof raw !== 'object') return null;
    return raw;
  }

  function saveStats(stats, charId = activeCharKey()) {
    if (!stats || typeof stats !== 'object') return;
    storeSet(`${STORAGE_KEYS.statsPrefix}${charId}`, { ...stats, updatedAtMs: Date.now() });
  }

  function getPreferHoverboard() {
    const val = storeGet(STORAGE_KEYS.preferHoverboard, true);
    return val !== false;
  }

  function setPreferHoverboard(flag) {
    storeSet(STORAGE_KEYS.preferHoverboard, Boolean(flag));
  }

  // =========================================================================
  // PARSERS DE PERSONAGEM, HABILIDADES, ESTATÍSTICAS VIP, ITENS E PISTA
  // =========================================================================

  /**
   * Extrai ID/nome do personagem ativo e cidade atual a partir da página /Character ou DOM atual.
   */
  function extractActiveCharacterFromDoc(doc, baseUrl = window.location.origin) {
    if (!doc) return null;
    let id = '';
    let name = '';

    const ddl = doc.querySelector('select[id*="ddlCurrentCharacter"]');
    if (ddl && ddl.value && /^\d+$/.test(String(ddl.value).trim())) {
      id = String(ddl.value).trim();
      const opt = ddl.options && ddl.selectedIndex >= 0 ? ddl.options[ddl.selectedIndex] : null;
      name = cleanText(opt ? (opt.textContent || opt.text) : '');
    }

    if (!id) {
      const mPath = /\/Character\/(?:Offers|Items|Relationships|Skills|Diary|Economy|Agenda|Attributes|Statistics|VIPStatistics|Blog|Bookmarks)?\/?(\d+)(?:$|[?#/])/i.exec(baseUrl);
      if (mPath && mPath[1]) id = String(mPath[1]);
    }

    if (!id) {
      const links = Array.from(doc.querySelectorAll('#ppm-sidemenu a[href*="/Character/"], #ppm-content a[href*="/Character/"]'));
      for (const a of links) {
        const m = /\/Character\/(?:Skills|Items|Statistics|VIPStatistics)?\/?(\d+)(?:$|[?#])/i.exec(a.getAttribute('href') || '');
        if (m && m[1]) {
          id = String(m[1]);
          break;
        }
      }
    }

    if (!name) {
      const h2 = doc.querySelector('#ppm-sidemenu .box > h2, #ppm-content h1, #ppm-content h2');
      if (h2) name = cleanText(h2.textContent);
    }

    return id || name ? { id, name } : null;
  }

  function extractCurrentCityFromCharDoc(doc, baseUrl = window.location.origin) {
    if (!doc) return null;
    const scope = doc.querySelector('#ppm-content, #ctl00_cphLeftColumn') || doc.body || doc;
    if (!scope) return null;

    const presBox = scope.querySelector('.charPresBox, .characterPresentation') || scope;
    const cityLinks = Array.from(presBox.querySelectorAll('a[href*="/World/Popmundo.aspx/City/"], a[href*="/City/"]'));
    for (const a of cityLinks) {
      const href = String(a.getAttribute('href') || '');
      const m = /\/City\/(\d+)(?:[/?#]|$)/i.exec(href);
      if (!m || !m[1]) continue;
      return {
        id: String(m[1]),
        name: cleanText(a.textContent),
        url: new URL(href, baseUrl).href
      };
    }
    return null;
  }

  function extractCityInfoFromCityDoc(doc, baseUrl = window.location.origin) {
    if (!doc) return null;
    const dropdown = doc.querySelector('#ctl00_cphRightColumn_ctl01_ddlCities, select[id*="ddlCities"]');
    if (dropdown && dropdown.value && /^\d+$/.test(String(dropdown.value).trim())) {
      const id = String(dropdown.value).trim();
      const opt = dropdown.options && dropdown.selectedIndex >= 0 ? dropdown.options[dropdown.selectedIndex] : null;
      const name = cleanText(opt ? (opt.textContent || opt.text) : '') || `ID ${id}`;
      return { id, name, url: new URL(`/World/Popmundo.aspx/City/${id}`, baseUrl).href };
    }
    return null;
  }

  function extractCharRightMenuUrls(doc, charId, baseUrl = window.location.origin) {
    const sidemenuLinks = Array.from(doc?.querySelectorAll('#ppm-sidemenu a[href], #ctl00_cphRightColumn a[href]') || []);
    const allLinks = sidemenuLinks.length ? sidemenuLinks : Array.from(doc?.querySelectorAll('a[href]') || []);
    const findBy = (hrefRx, txtRx) => {
      const a = allLinks.find(el => hrefRx.test(String(el.getAttribute('href') || '').toLowerCase()))
        || (txtRx ? allLinks.find(el => txtRx.test(normalizeText(el.textContent))) : null);
      return a && a.getAttribute('href') && !/^javascript:/i.test(a.getAttribute('href'))
        ? new URL(a.getAttribute('href'), baseUrl).href
        : '';
    };

    const cidSuffix = charId ? `/${charId}` : '';
    const vipUrl = findBy(/\/character\/(?:vip)?statistics/i, /^(?:estatisticas\s+vip|vip\s+statistics)$/);
    const skillsUrl = findBy(/\/character\/skills\b/i, /^(?:habilidades|skills)$/);
    const itemsUrl = findBy(/\/character\/items\b/i, /^(?:itens|items)$/);

    return {
      vipCandidates: Array.from(new Set([
        vipUrl,
        new URL(`/World/Popmundo.aspx/Character/VIPStatistics${cidSuffix}`, baseUrl).href,
        new URL(`/World/Popmundo.aspx/Character/Statistics${cidSuffix}`, baseUrl).href,
        new URL('/World/Popmundo.aspx/Character/Statistics', baseUrl).href
      ].filter(Boolean))),
      skillsUrl: skillsUrl || new URL(`/World/Popmundo.aspx/Character/Skills${cidSuffix}`, baseUrl).href,
      itemsUrl: itemsUrl || new URL(`/World/Popmundo.aspx/Character/Items${cidSuffix}`, baseUrl).href
    };
  }

  /**
   * Lê em Estatísticas VIP ("Contadores associados a conquistas"):
   * - "Manobras de skate"
   * - "Manobras de skate dominadas"
   */
  function extractSkateStatsFromVipDoc(doc) {
    if (!doc) return { tricksLanded: null, tricksMastered: null, isVipPage: false };
    const scope = doc.querySelector('#ppm-content, #ctl00_cphLeftColumn') || doc.body || doc;
    const rows = Array.from(scope.querySelectorAll('table tr'));
    const txtScope = normalizeText(scope.textContent || '');
    const isVipPage = /estatisticas\s+vip|vip\s+statistics|contadores\s+associados\s+a\s+conquistas|achievement\s+counters/.test(txtScope);

    let tricksLanded = null;
    let tricksMastered = null;

    const landedRe = /^(?:manobras\s+de\s+skate|skate(?:board(?:ing)?)?\s+tricks(?:\s+(?:performed|landed))?)$/;
    const masteredRe = /^(?:manobras\s+de\s+skate\s+dominadas|(?:mastered\s+)?skate(?:board(?:ing)?)?\s+tricks\s+mastered)$/;

    for (const tr of rows) {
      const cols = Array.from(tr.querySelectorAll('td, th'));
      if (cols.length < 2) continue;
      const lbl = normalizeText(cols[0].textContent || '');
      const rawNum = cleanText(cols[1].textContent || '').replace(/[^\d]/g, '');
      const num = rawNum ? parseInt(rawNum, 10) : NaN;
      if (!Number.isFinite(num)) continue;

      if (landedRe.test(lbl)) tricksLanded = num;
      else if (masteredRe.test(lbl)) tricksMastered = num;
    }

    return { tricksLanded, tricksMastered, isVipPage };
  }

  function parseStarLevelFromCell(cell) {
    if (!cell) return null;

    // 1. Padrão drawStarCount(cheias, meias, vazias) em <script>
    const scripts = Array.from(cell.querySelectorAll('script'));
    const scriptText = scripts.map(s => s.textContent || '').join('\n') || (cell.textContent || '');
    const mDraw = /drawStarCount\s*\(\s*([^)]+)\)/.exec(scriptText);
    if (mDraw && mDraw[1]) {
      const args = mDraw[1].split(',').map(p => p.trim()).filter(p => /^-?\d+$/.test(p)).map(Number);
      if (args.length >= 2) {
        return (args[0] || 0) + (args[1] || 0) * 0.5;
      }
    }

    // 2. title / alt / text tipo "3/5" ou "3 estrelas"
    const titled = cell.querySelector('[title]');
    const titleVal = titled ? cleanText(titled.getAttribute('title') || '') : cleanText(cell.getAttribute?.('title') || '');
    const mFrac = /^(\d+(?:[.,]\d+)?)\s*\/\s*\d+/.exec(titleVal);
    if (mFrac) {
      return Number(mFrac[1].replace(',', '.'));
    }

    // 3. Imagens de estrela no DOM do Popmundo
    const imgs = Array.from(cell.querySelectorAll('img'));
    if (imgs.length) {
      let stars = 0;
      let countedAny = false;
      for (const img of imgs) {
        const src = String(img.getAttribute('src') || '').toLowerCase();
        const alt = String(img.getAttribute('alt') || '').toLowerCase();
        if (!src.includes('star') && !alt.includes('star') && !alt.includes('estrela')) continue;
        countedAny = true;
        if (src.includes('half') || alt.includes('half') || alt.includes('meia')) stars += 0.5;
        else if (!src.includes('empty') && !src.includes('grey') && !src.includes('gray') && !src.includes('off') && !src.includes('0')) stars += 1;
      }
      if (countedAny) return stars;
    }

    // 4. Número explícito no texto da célula
    const mNum = /^(\d+(?:[.,]\d+)?)(?:\s*\/\s*5)?$/.exec(cleanText(cell.textContent || ''));
    if (mNum) return Number(mNum[1].replace(',', '.'));

    return null;
  }

  /**
   * Lê na página Habilidades (/Character/Skills) o nível da habilidade "Básico de Skate".
   * Se não aparecer na tabela, retorna { skillFound: false, skillStars: 0 }.
   */
  function extractSkateSkillFromSkillsDoc(doc) {
    if (!doc) return { skillFound: false, skillStars: 0 };
    const scope = doc.querySelector('#ppm-content, #ctl00_cphLeftColumn') || doc.body || doc;
    const rows = Array.from(scope.querySelectorAll('table tr'));
    const skillRe = /^basico\s+de\s+skate$|^basic\s+skate(?:boarding)?$|^skateboarding\s+basics$/;

    for (const tr of rows) {
      if (tr.querySelector('th') && !tr.querySelector('td')) continue;
      const cols = Array.from(tr.querySelectorAll('td'));
      if (cols.length < 2) continue;

      const labelLink = cols[0].querySelector('a') || cols[0];
      const nameNorm = normalizeText(labelLink.textContent || '');
      if (!skillRe.test(nameNorm)) continue;

      for (let i = 1; i < cols.length; i++) {
        const stars = parseStarLevelFromCell(cols[i]);
        if (stars !== null) {
          return { skillFound: true, skillStars: stars };
        }
      }
      return { skillFound: true, skillStars: 0 };
    }

    return { skillFound: false, skillStars: 0 };
  }

  /**
   * Localiza Skate Voador e/ou Skate na página /Character/Items do personagem
   * e retorna os botões de uso disponíveis.
   */
  function extractSkateboardsFromItemsDoc(doc, baseUrl = window.location.origin) {
    if (!doc) return [];
    const scope = doc.querySelector('#ppm-content, #ctl00_cphLeftColumn') || doc.body || doc;
    const hoverRe = /\bskate\s+voador\b|\bhover\s*board\b|\bflying\s+skate(?:board)?\b/i;
    const normalRe = /^skate(?:board)?(?:\s|$)/i;

    const boards = [];
    const rows = Array.from(scope.querySelectorAll('table tr'));
    for (const tr of rows) {
      if (tr.querySelector('th')) continue;
      if (tr.querySelector('table')) continue;
      const link = tr.querySelector('a[href*="/ItemDetails/"], a[href*="/Item/"], a');
      if (!link) continue;
      const rawName = cleanText(link.textContent || '');
      const normName = normalizeText(rawName);

      let kind = '';
      if (hoverRe.test(normName)) kind = 'hoverboard';
      else if (normalRe.test(normName)) kind = 'normal';
      else continue;

      const href = String(link.getAttribute('href') || '');
      const itemDetailsUrl = href && !/^javascript:/i.test(href) ? new URL(href, baseUrl).href : '';
      const useBtn = tr.querySelector(
        'input[id$="_btnUse"], input[name$="$btnUse"], input[id*="btnUse"], input[title="Use"], input[title="Usar"], button[title="Use"], button[title="Usar"], a[id$="_btnUse"], a[id$="_lnkUse"], input[type="image"]:not([src*="edit"]):not([src*="pencil"])'
      );

      boards.push({
        kind,
        name: rawName,
        itemDetailsUrl,
        useBtn: useBtn && !useBtn.disabled ? useBtn : null,
        form: tr.closest('form') || doc.querySelector('form')
      });
    }
    return boards;
  }

  function pickPreferredSkateboard(boards, preferHoverboard = true) {
    if (!Array.isArray(boards) || !boards.length) return null;
    if (preferHoverboard) {
      return boards.find(b => b.kind === 'hoverboard') || boards.find(b => b.kind === 'normal') || boards[0];
    }
    return boards.find(b => b.kind === 'normal') || boards.find(b => b.kind === 'hoverboard') || boards[0];
  }

  /**
   * Verifica na página Itens & Equipamentos do parque se há "Pista de Skate" em Aspectos Geográficos.
   */
  function inspectLocaleItemsForSkatePark(doc) {
    if (!doc) return { requiresPresence: false, hasSkatePark: false, featureName: '' };
    const scope = doc.querySelector('#ppm-content, #ctl00_cphLeftColumn') || doc.body || doc;
    const textNorm = normalizeText(scope.textContent || '');

    if (
      textNorm.includes('voce deve estar no mesmo local para ver se ha algum item aqui') ||
      textNorm.includes('you must be in the same locale to see if there are any items here')
    ) {
      return { requiresPresence: true, hasSkatePark: false, featureName: '' };
    }

    const skateParkRe = /\bpista\s+de\s+skate\b|\bskate\s*(?:park|ramp)\b/i;
    const rows = Array.from(scope.querySelectorAll('table tr'));
    for (const tr of rows) {
      if (tr.querySelector('th') || tr.querySelector('table')) continue;
      const link = tr.querySelector('a');
      const candTxt = cleanText(link ? link.textContent : tr.textContent);
      if (skateParkRe.test(normalizeText(candTxt))) {
        return { requiresPresence: false, hasSkatePark: true, featureName: candTxt };
      }
    }

    return { requiresPresence: false, hasSkatePark: false, featureName: '' };
  }

  function extractLocaleNavigation(doc, localeId, baseUrl = window.location.origin) {
    if (!doc) return { moveUrl: '', itemsUrl: '', localeName: '', alreadyHere: false };
    const allLinks = Array.from(doc.querySelectorAll('a[href]'));
    const scope = doc.querySelector('#ppm-content, #ctl00_cphLeftColumn') || doc.body || doc;
    const h = scope.querySelector('h1, h2');
    const localeName = h ? cleanText(h.textContent) : '';

    const moveTexts = ['mover-se para este local', 'move to this locale'];
    const moveLink = allLinks.find(a => {
      const txt = normalizeText(a.textContent);
      const href = String(a.getAttribute('href') || '');
      return moveTexts.includes(txt) || /\/Locale\/MoveToLocale\//i.test(href);
    }) || doc.querySelector('img[src*="movetolocale"]')?.closest('a');

    let moveUrl = '';
    if (moveLink) {
      const href = String(moveLink.getAttribute('href') || '');
      if (href && !/^javascript:/i.test(href)) {
        moveUrl = new URL(href, baseUrl).href;
      }
    }

    const itemTexts = ['itens & equipamentos', 'items & equipment'];
    const itemsLink = allLinks.find(a => {
      const txt = normalizeText(a.textContent);
      const href = String(a.getAttribute('href') || '');
      return itemTexts.includes(txt) || /\/Locale\/Items\/\d+/i.test(href);
    });

    const itemsUrl = itemsLink
      ? new URL(itemsLink.getAttribute('href'), baseUrl).href
      : new URL(`/World/Popmundo.aspx/Locale/Items/${localeId}`, baseUrl).href;

    return { moveUrl, itemsUrl, localeName, alreadyHere: !moveUrl };
  }

  function extractParksFromSearchDoc(doc, baseUrl = window.location.origin) {
    if (!doc) return [];
    const scope = doc.querySelector('#ppm-content, #ctl00_cphLeftColumn') || doc.body || doc;
    const links = Array.from(scope.querySelectorAll('table a[href*="/Locale/"]'));
    const parks = [];
    const seen = new Set();

    for (const a of links) {
      const href = String(a.getAttribute('href') || '');
      if (!href || href.startsWith('#') || /^javascript:/i.test(href)) continue;
      if (/\/Locale\/(?:MoveToLocale|Items|Employment|Events|People)\//i.test(href)) continue;
      const m = /\/Locale\/(?:[a-z]+\/)?(\d+)(?:[/?#]|$)/i.exec(href);
      if (!m || !m[1]) continue;
      const id = String(m[1]);
      if (seen.has(id)) continue;
      seen.add(id);
      parks.push({
        id,
        name: cleanText(a.textContent) || `Parque #${id}`,
        url: new URL(`/World/Popmundo.aspx/Locale/${id}`, baseUrl).href
      });
    }

    const loc = currentLocaleCode();
    parks.sort((a, b) => a.name.localeCompare(b.name, loc, { sensitivity: 'base' }));
    return parks;
  }

  // =========================================================================
  // EXECUÇÃO: ATUALIZAR STATUS (3 CAMPOS), GARANTIR PISTA E USAR SKATE
  // =========================================================================

  async function refreshSkateContextAndStats({ silent = false } = {}) {
    if (inFlightRefreshPromise) {
      return await inFlightRefreshPromise;
    }

    inFlightRefreshPromise = (async () => {
      isRefreshingStats = true;
      renderUI();

      try {
        const charPage = await fetchDoc('/World/Popmundo.aspx/Character');
        const charParsed = extractActiveCharacterFromDoc(charPage.doc, charPage.url);
        if (charParsed && (charParsed.id || charParsed.name)) {
          currentChar = charParsed;
        }

        const cityParsed = extractCurrentCityFromCharDoc(charPage.doc, charPage.url);
        if (cityParsed && cityParsed.id) {
          currentCity = cityParsed;
        } else {
          const cityPage = await fetchDoc('/World/Popmundo.aspx/City');
          const cFallback = extractCityInfoFromCityDoc(cityPage.doc, cityPage.url);
          if (cFallback) currentCity = cFallback;
        }

        const urls = extractCharRightMenuUrls(charPage.doc, currentChar?.id || '', charPage.url);

        // 1. Estatísticas VIP (Manobras de skate + Manobras de skate dominadas)
        let landed = null;
        let mastered = null;
        for (const vipUrl of urls.vipCandidates) {
          try {
            const vipPage = await fetchDoc(vipUrl);
            const parsedVip = extractSkateStatsFromVipDoc(vipPage.doc);
            if (parsedVip.isVipPage || parsedVip.tricksLanded !== null || parsedVip.tricksMastered !== null) {
              landed = parsedVip.tricksLanded !== null ? parsedVip.tricksLanded : 0;
              mastered = parsedVip.tricksMastered !== null ? parsedVip.tricksMastered : 0;
              break;
            }
          } catch (_) { /* tenta próximo fallback */ }
        }

        // 2. Habilidade Básico de Skate (/Character/Skills)
        let skillFound = false;
        let skillStars = 0;
        try {
          const skillsPage = await fetchDoc(urls.skillsUrl);
          const parsedSkill = extractSkateSkillFromSkillsDoc(skillsPage.doc);
          skillFound = parsedSkill.skillFound;
          skillStars = parsedSkill.skillStars;
        } catch (_) {}

        // 3. Itens (confere se carrega Skate Voador ou Skate)
        try {
          const itemsPage = await fetchDoc(urls.itemsUrl);
          detectedBoards = extractSkateboardsFromItemsDoc(itemsPage.doc, itemsPage.url);
        } catch (_) {}

        skateStats = {
          tricksLanded: landed,
          tricksMastered: mastered,
          skillFound,
          skillStars,
          updatedAtMs: Date.now()
        };
        saveStats(skateStats);

        if (!silent) {
          addLog(fmt('Status atualizado: {l}/32 manobras, {m}/32 dominadas, Básico de Skate: {s}★.', 'Status updated: {l}/32 tricks, {m}/32 mastered, Basic Skateboarding: {s}★.', {
            l: landed === null ? '?' : landed,
            m: mastered === null ? '?' : mastered,
            s: skillStars
          }), 'ok');
        }
        return { charPage, urls };
      } finally {
        isRefreshingStats = false;
        inFlightRefreshPromise = null;
        renderUI();
      }
    })();

    return await inFlightRefreshPromise;
  }

  async function moveAndVerifySkatePark(park, hardBlockRx) {
    const locPage = await fetchDoc(park.url);
    if (stopRequested) throw new Error('STOPPED');
    const nav = extractLocaleNavigation(locPage.doc, park.id, locPage.url);

    if (nav.moveUrl) {
      const moveRes = await fetchDoc(nav.moveUrl);
      if (stopRequested) throw new Error('STOPPED');
      const note = extractNotificationsText(moveRes.doc);
      if (note && hardBlockRx.test(note)) throw new Error(note);
      if (note && /erro|error|imposs[íi]vel|n[ãa]o\s+(?:pode|foi\s+poss[íi]vel)|fechad|closed/i.test(note)) {
        return { ok: false, reason: note };
      }
    }

    const itemsPage = await fetchDoc(nav.itemsUrl);
    if (stopRequested) throw new Error('STOPPED');
    const check = inspectLocaleItemsForSkatePark(itemsPage.doc);
    if (check.requiresPresence) return { ok: false, reason: 'presence' };
    if (!check.hasSkatePark) return { ok: false, reason: 'no_park' };

    return {
      ok: true,
      park: {
        localeId: park.id,
        localeName: nav.localeName || park.name,
        localeUrl: park.url,
        itemsUrl: nav.itemsUrl
      },
      featureName: check.featureName
    };
  }

  async function ensureCharacterAtSkatePark(cityId, hardBlockRx) {
    // 1. Tenta cache da pista da cidade atual primeiro
    const cached = getCachedSkatePark(cityId);
    if (cached) {
      setStatus('running', fmt('Indo para pista em cache: {name}...', 'Moving to cached skate park: {name}...', { name: cached.localeName }));
      const checkCached = await moveAndVerifySkatePark({
        id: cached.localeId,
        name: cached.localeName,
        url: cached.localeUrl
      }, hardBlockRx);
      if (checkCached.ok) {
        addLog(fmt('Pista confirmada em {name} ({feat}).', 'Skate park confirmed at {name} ({feat}).', {
          name: checkCached.park.localeName,
          feat: checkCached.featureName
        }), 'ok');
        return checkCached.park;
      }
      setCachedSkatePark(cityId, null);
    }

    // 2. Busca categoria Parque (id: 3) na cidade atual
    const searchPath = `/World/Popmundo.aspx/City/Locales/${cityId}`;
    setStatus('running', t('Buscando parques na cidade atual...', 'Searching parks in current city...'));
    const searchPage = await fetchDoc(searchPath);
    if (stopRequested) throw new Error('STOPPED');

    const form = searchPage.doc.querySelector('form');
    const ddlType = searchPage.doc.querySelector('#ctl00_cphLeftColumn_ctl00_ddlLocaleType, select[id*="ddlLocaleType"]');
    const btnFind = searchPage.doc.querySelector('#ctl00_cphLeftColumn_ctl00_btnFind, input[id*="btnFind"]');
    if (!form || !ddlType || !btnFind) {
      throw new Error(t('Formulário de parques da cidade não encontrado.', 'City park search form not found.'));
    }

    // Seleciona "Parque" (id 3 ou pelo texto se diferente)
    let parkCatId = PARK_CATEGORY_ID;
    const opts = Array.from(ddlType.options || []);
    const byId = opts.find(o => String(o.value || '').trim() === PARK_CATEGORY_ID);
    if (!byId) {
      const byName = opts.find(o => /^(?:parques?|parks?)$/i.test(normalizeText(o.textContent || o.text || '')));
      if (byName) parkCatId = String(byName.value).trim();
    }
    ddlType.value = parkCatId;

    const body = serializeAspNetForm(searchPage.doc, form, btnFind);
    const actionUrl = new URL(form.getAttribute('action') || searchPath, searchPage.url).href;
    const postRes = await fetchDoc(actionUrl, { method: 'POST', body });
    if (stopRequested) throw new Error('STOPPED');

    const parks = extractParksFromSearchDoc(postRes.doc, postRes.url);
    if (!parks.length) {
      throw new Error(t('Nenhum parque encontrado nesta cidade.', 'No parks found in this city.'));
    }

    addLog(fmt('{n} parque(s) encontrados na cidade. Procurando Pista de Skate...', '{n} park(s) found in city. Looking for Skate Park...', { n: parks.length }));

    for (let i = 0; i < parks.length; i++) {
      if (stopRequested) throw new Error('STOPPED');
      const park = parks[i];
      setStatus('running', fmt('Verificando parque ({cur}/{tot}): {name}...', 'Checking park ({cur}/{tot}): {name}...', {
        cur: i + 1,
        tot: parks.length,
        name: park.name
      }));

      const res = await moveAndVerifySkatePark(park, hardBlockRx);
      if (res.ok) {
        setCachedSkatePark(cityId, res.park);
        addLog(fmt('🛹 Pista de Skate encontrada em {name}! Cache salvo.', '🛹 Skate Park found at {name}! Cached.', {
          name: res.park.localeName
        }), 'ok');
        return res.park;
      }
      addLog(fmt('({cur}/{tot}) {name}: sem pista de skate.', '({cur}/{tot}) {name}: no skate park.', {
        cur: i + 1,
        tot: parks.length,
        name: park.name
      }));
    }

    throw new Error(t('Nenhum parque com Pista de Skate foi encontrado nesta cidade.', 'No park with a Skate Park was found in this city.'));
  }

  async function useSelectedSkateboard(itemsUrl) {
    const itemsPage = await fetchDoc(itemsUrl);
    if (stopRequested) throw new Error('STOPPED');

    const boards = extractSkateboardsFromItemsDoc(itemsPage.doc, itemsPage.url);
    detectedBoards = boards;
    const chosen = pickPreferredSkateboard(boards, getPreferHoverboard());
    if (!chosen) {
      throw new Error(t('Você não está carregando nenhum Skate ou Skate Voador nos Itens.', 'You are not carrying any Skateboard or Hoverboard in Items.'));
    }
    if (!chosen.useBtn) {
      throw new Error(fmt('Botão Usar não encontrado para "{item}".', 'Use button not found for "{item}".', { item: chosen.name }));
    }

    // Drena avisos anteriores (ex.: corrida de taxi ate a pista) antes de clicar no skate
    try {
      await readPageNotifications(itemsPage.url);
    } catch (err) {
      if (err && /429|503|rate-limited/i.test(String(err.message || ''))) throw err;
    }
    if (stopRequested) throw new Error('STOPPED');

    setStatus('running', fmt('Usando {item}...', 'Using {item}...', { item: chosen.name }));
    let useRes = null;

    if (chosen.useBtn.tagName === 'A') {
      const href = String((typeof chosen.useBtn.getAttribute === 'function' ? chosen.useBtn.getAttribute('href') : '') || '');
      const pbM = /__doPostBack\s*\(\s*['"]([^'"]+)['"]\s*,\s*['"]([^'"]*)['"]\s*\)/i.exec(href);
      if (pbM) {
        const form = chosen.form || itemsPage.doc.querySelector('form');
        if (!form) throw new Error(t('Formulário de itens não encontrado.', 'Items form not found.'));
        const body = serializeAspNetForm(itemsPage.doc, form, null);
        body.set('__EVENTTARGET', pbM[1]);
        body.set('__EVENTARGUMENT', pbM[2] || '');
        const postUrl = new URL(form.getAttribute('action') || itemsPage.url, itemsPage.url).href;
        useRes = await fetchDoc(postUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: body.toString()
        });
      } else if (href && !/^javascript:/i.test(href) && !href.startsWith('#')) {
        useRes = await fetchDoc(new URL(href, itemsPage.url).href);
      }
    }

    if (!useRes) {
      const form = chosen.form || itemsPage.doc.querySelector('form');
      if (!form) {
        throw new Error(t('Formulário de itens não encontrado.', 'Items form not found.'));
      }
      const body = serializeAspNetForm(itemsPage.doc, form, chosen.useBtn);
      const postUrl = new URL(form.getAttribute('action') || itemsPage.url, itemsPage.url).href;
      useRes = await fetchDoc(postUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString()
      });
    }

    const allNotifs = [];
    const seenNotifKeys = new Set();
    const pushDocTexts = (doc) => {
      extractNotificationMessages(doc).forEach(text => {
        const key = `doc|${text}`;
        if (!seenNotifKeys.has(key)) {
          seenNotifKeys.add(key);
          allNotifs.push({ status: 0, text, fromWs: false });
        }
      });
    };
    const pushWsItems = (items) => {
      (Array.isArray(items) ? items : []).forEach(it => {
        const key = `ws|${it.status}|${it.text}`;
        if (!seenNotifKeys.has(key)) {
          seenNotifKeys.add(key);
          allNotifs.push(it);
        }
      });
    };

    const cooldownErrRe = /esperar|aguardar|precisa\s+esperar|cooldown|recarga|muito\s+recentemente|mais\s+tarde|ainda\s+n[ãa]o|nao\s+pode\s+fazer\s+isso\s+ainda|can(?:not|'t)\s+do\s+(?:that|this)\s+yet|need\s+to\s+wait|too\s+recently|wait|try\s+again\s+later/i;
    const genericErrRe = /erro|error|imposs[íi]vel|n[ãa]o\s+(?:pode|[eé]\s+poss[íi]vel|foi\s+poss[íi]vel)|pista\s+de\s+skate|skate\s*park|precisa\s+estar|cannot|couldn'?t/i;
    const successTrickRe = /\b(?:manobra|trick|skate|dominou|aprendeu|habilidade|skill|mastered|learned|performed|landed)\b/i;

    const inspectNotifs = (items) => {
      const cdItem = items.find(it => cooldownErrRe.test(normalizeText(it.text)));
      if (cdItem) {
        return { kind: 'cooldown', message: cdItem.text, remainingMs: parseWaitDurationMs(cdItem.text) };
      }
      const errItem = items.find(it => {
        const norm = normalizeText(it.text);
        if (genericErrRe.test(norm) && !successTrickRe.test(norm)) return true;
        return Boolean(it.fromWs && (it.status === 2 || it.status < 0) && !successTrickRe.test(norm));
      });
      if (errItem) {
        return { kind: 'error', message: errItem.text, remainingMs: parseWaitDurationMs(errItem.text) };
      }
      const okItem = items.find(it => {
        const norm = normalizeText(it.text);
        if (successTrickRe.test(norm)) return true;
        return Boolean(it.fromWs && it.status >= 0 && !cooldownErrRe.test(norm) && !genericErrRe.test(norm));
      });
      if (okItem) {
        return { kind: 'ok', message: okItem.text, remainingMs: 0 };
      }
      return null;
    };

    pushDocTexts(useRes.doc);

    let wsVerified = false;
    const wsFirst = await readPageNotifications(useRes.url || itemsPage.url);
    if (wsFirst.ok) {
      wsVerified = true;
      pushWsItems(wsFirst.items);
    }

    let verdict = inspectNotifs(allNotifs);
    if (!verdict) {
      // Atualiza página em segundo plano e consulta GetPageNotifications após o carregamento (Popmundo carrega avisos por AJAX)
      setStatus('running', t('Atualizando página em segundo plano para confirmar manobra...', 'Refreshing page in background to confirm trick...'));
      const checkUrls = [itemsUrl, '/World/Popmundo.aspx/Character'];
      for (const chkUrl of checkUrls) {
        if (stopRequested) throw new Error('STOPPED');
        await sleep(750);
        if (stopRequested) throw new Error('STOPPED');
        try {
          const refreshRes = await fetchDoc(chkUrl);
          pushDocTexts(refreshRes.doc);
          const wsNext = await readPageNotifications(refreshRes.url || chkUrl);
          if (wsNext.ok) {
            wsVerified = true;
            pushWsItems(wsNext.items);
          }
          verdict = inspectNotifs(allNotifs);
          if (verdict) break;
        } catch (err) {
          if (err && /429|503|rate-limited|sess[aã]o\s+expirada|session\s+expired/i.test(String(err.message || ''))) {
            throw err;
          }
        }
      }
    }

    if (verdict && verdict.kind === 'cooldown') {
      return { ok: false, cooldownBlocked: true, remainingMs: verdict.remainingMs, boardName: chosen.name, message: verdict.message };
    }
    if (verdict && verdict.kind === 'error') {
      return { ok: false, cooldownBlocked: false, remainingMs: verdict.remainingMs || 0, boardName: chosen.name, message: verdict.message };
    }
    if (!verdict && !wsVerified) {
      return {
        ok: false,
        cooldownBlocked: false,
        remainingMs: 0,
        boardName: chosen.name,
        message: t('Não foi possível confirmar as notificações do jogo após usar o skate.', 'Could not verify game notifications after using the skateboard.')
      };
    }

    return { ok: true, boardName: chosen.name, message: verdict ? verdict.message : allNotifs.map(n => n.text).join(' | ') };
  }

  function clearAutoTimer() {
    if (autoTimerId) {
      clearTimeout(autoTimerId);
      autoTimerId = null;
    }
  }

  function checkAutoCharacterMismatch(targetChar, activeChar) {
    if (!targetChar || !targetChar.id || !activeChar || !activeChar.id) return false;
    return String(targetChar.id) !== String(activeChar.id);
  }

  function isAutoEnabledForChar(charId = activeCharKey()) {
    return Boolean(charId && charId !== 'default' && storeGet(`${STORAGE_KEYS.autoEnabledPrefix}${charId}`, false));
  }

  function setAutoEnabledForChar(charId, flag) {
    if (!charId || charId === 'default') return;
    storeSet(`${STORAGE_KEYS.autoEnabledPrefix}${charId}`, Boolean(flag));
  }

  function pauseAutoOnCharacterMismatch(activeChar) {
    if (!autoLoopActive || !checkAutoCharacterMismatch(autoTargetChar, activeChar)) return false;
    const msg = fmt(
      '⚠️ Personagem mudou para {newName} (Auto fixado em {targetName}). Modo automático pausado por segurança.',
      '⚠️ Character changed to {newName} (Auto locked on {targetName}). Auto mode paused for safety.',
      {
        newName: activeChar?.name || `#${activeChar?.id || '?'}`,
        targetName: autoTargetChar?.name || `#${autoTargetChar?.id || '?'}`
      }
    );
    addLog(msg, 'warn');
    stopAutoLoop({ keepStatus: true, persistDisable: false });
    setStatus('wait', msg);
    return true;
  }

  function stopAutoLoop({ keepStatus = false, persistDisable = true } = {}) {
    autoLoopActive = false;
    const lockedCharId = autoTargetChar?.id || currentChar?.id;
    autoTargetChar = null;
    clearAutoTimer();
    if (persistDisable && lockedCharId) {
      setAutoEnabledForChar(lockedCharId, false);
    }
    if (isRunning) stopRequested = true;
    if (!keepStatus && statusKind !== 'error') {
      setStatus('idle', t('Modo automático desativado.', 'Auto mode stopped.'));
    } else {
      renderUI();
    }
  }

  function scheduleNextAutoCycle() {
    clearAutoTimer();
    if (!autoLoopActive) return;

    const cd = getSkateCooldownState();
    const waitMs = cd.remainingMs > 0 ? cd.remainingMs + AUTO_SAFETY_JITTER_MS : 1200;

    if (cd.remainingMs > 0) {
      const targetSuffix = autoTargetChar?.name ? ` (${autoTargetChar.name})` : '';
      setStatus('wait', fmt('Auto ativo{target}: aguardando cooldown ({rem}) até {hora}.', 'Auto active{target}: waiting cooldown ({rem}) until {hora}.', {
        target: targetSuffix,
        rem: formatHms(cd.remainingMs),
        hora: formatClockTime(cd.readyAtMs + AUTO_SAFETY_JITTER_MS)
      }));
    }

    autoTimerId = setTimeout(async () => {
      autoTimerId = null;
      if (!autoLoopActive) return;
      const inlineActive = extractActiveCharacterFromDoc(document, window.location?.href || '');
      if (pauseAutoOnCharacterMismatch(inlineActive)) return;
      await runSkateSession({ fromAuto: true });
      if (autoLoopActive) {
        scheduleNextAutoCycle();
      }
    }, waitMs);
  }

  async function runSkateSession({ fromAuto = false } = {}) {
    if (isRunning) return;
    isRunning = true;
    stopRequested = false;

    const hardBlockRx = /viaj|travel|preso|prison|jail|hospital|morto|dead/i;

    try {
      setStatus('running', t('Carregando informações do personagem...', 'Loading character info...'));
      const ctx = await refreshSkateContextAndStats({ silent: true });
      if (stopRequested) throw new Error('STOPPED');

      if (fromAuto && autoLoopActive && pauseAutoOnCharacterMismatch(currentChar)) {
        return;
      }

      if (!currentCity || !currentCity.id) {
        throw new Error(t('Não foi possível identificar a cidade atual do personagem.', 'Could not detect the character current city.'));
      }

      const boardsNow = pickPreferredSkateboard(detectedBoards, getPreferHoverboard());
      if (!boardsNow) {
        throw new Error(t('Você não está carregando nenhum Skate ou Skate Voador nos Itens.', 'You are not carrying any Skateboard or Hoverboard in Items.'));
      }

      const park = await ensureCharacterAtSkatePark(currentCity.id, hardBlockRx);
      if (stopRequested) throw new Error('STOPPED');

      const itemsUrl = ctx?.urls?.itemsUrl || `/World/Popmundo.aspx/Character/Items${currentChar?.id ? `/${currentChar.id}` : ''}`;
      const res = await useSelectedSkateboard(itemsUrl);

      if (!res.ok) {
        if (res.cooldownBlocked) {
          if (res.remainingMs > 0) {
            const clampedRem = Math.min(res.remainingMs, SKATE_COOLDOWN_MS);
            const inferredLastUse = Math.max(1, Date.now() - (SKATE_COOLDOWN_MS - clampedRem));
            setLastSkateUsedAt(inferredLastUse);
            updateCooldownCardInPlace();
          }
          addLog(`⏳ ${res.message}`, 'err');
          setStatus(fromAuto && autoLoopActive ? 'wait' : 'error', res.message);
          if (!fromAuto && autoLoopActive) scheduleNextAutoCycle();
          return;
        }
        throw new Error(res.message || t('Não foi possível usar o skate.', 'Could not use skateboard.'));
      }

      const nowMs = Date.now();
      setLastSkateUsedAt(nowMs);
      addLog(fmt('🛹 {item} usado em {park}!{note}', '🛹 {item} used at {park}!{note}', {
        item: res.boardName,
        park: park.localeName,
        note: res.message ? ` ${res.message}` : ''
      }), 'ok');

      // Atualiza habilidade/estatísticas após usar (lembrando que Estatísticas VIP pode levar até 1h no jogo)
      await refreshSkateContextAndStats({ silent: true });

      setStatus('ok', fmt('Manobra realizada com {item}! Próximo uso em 4h 02min ({hora}).', 'Trick done with {item}! Next use in 4h 02min ({hora}).', {
        item: res.boardName,
        hora: formatClockTime(nowMs + SKATE_COOLDOWN_MS)
      }));
    } catch (err) {
      if (err && err.message === 'STOPPED') {
        addLog(t('Execução interrompida pelo usuário.', 'Execution stopped by user.'), 'warn');
        setStatus('idle', t('Execução interrompida.', 'Execution stopped.'));
      } else {
        const msg = err?.message || t('Erro ao executar manobra de skate.', 'Error running skate trick.');
        addLog(msg, 'err');
        setStatus('error', msg);
        if (autoLoopActive) {
          // Desliga o auto em caso de erro duro (sem skate, viajando, sessão expirada, 429)
          stopAutoLoop({ keepStatus: true });
        }
      }
    } finally {
      isRunning = false;
      stopRequested = false;
      renderUI();
    }
  }

  function startAutoLoop({ restored = false } = {}) {
    if (autoLoopActive) return;
    autoLoopActive = true;
    autoTargetChar = currentChar?.id ? { id: String(currentChar.id), name: currentChar.name || '' } : null;
    if (autoTargetChar?.id) {
      setAutoEnabledForChar(autoTargetChar.id, true);
    }
    if (restored) {
      addLog(fmt('🔁 Modo automático (4h02m) retomado para {name}.', '🔁 Auto mode (4h02m) resumed for {name}.', {
        name: autoTargetChar?.name || t('o personagem atual', 'current character')
      }), 'ok');
    } else {
      addLog(fmt('🔁 Modo automático (4h02m) ativado para {name} enquanto o jogo estiver aberto.', '🔁 Auto mode (4h02m) enabled for {name} while game stays open.', {
        name: autoTargetChar?.name || t('o personagem atual', 'current character')
      }), 'ok');
    }

    const cd = getSkateCooldownState();
    if (cd.remainingMs === 0 && !isRunning) {
      runSkateSession({ fromAuto: true }).then(() => {
        if (autoLoopActive) scheduleNextAutoCycle();
      });
    } else {
      scheduleNextAutoCycle();
    }
    renderUI();
  }

  // =========================================================================
  // TEMA & INTERFACE (compatível com Popmundo Utils e standalone)
  // =========================================================================

  const THEME_VAR_NAMES = [
    '--pms-bg', '--pms-surface', '--pms-header-bg', '--pms-header-text',
    '--pms-card', '--pms-input-bg', '--pms-border', '--pms-card-border',
    '--pms-text', '--pms-muted', '--pms-accent', '--pms-accent-soft',
    '--pms-primary-bg', '--pms-primary-text', '--pms-footer-bg',
    '--pms-btn-bg', '--pms-btn-border',
    '--pms-ok-bg', '--pms-ok-border', '--pms-ok-text',
    '--pms-warn-bg', '--pms-warn-border', '--pms-warn-text',
    '--pms-err-bg', '--pms-err-border', '--pms-err-text'
  ];

  function applyThemeVarsToEl(el, tema) {
    if (!el || !el.style) return;
    const isPadrao = !tema || typeof tema !== 'object' || tema.isPadrao || tema.id === 'padrao';
    if (isPadrao) {
      THEME_VAR_NAMES.forEach(k => {
        if (typeof el.style.removeProperty === 'function') {
          el.style.removeProperty(k);
        } else {
          delete el.style[k];
        }
      });
      return;
    }

    const isLight = Boolean(tema.isLight);
    const vars = {
      '--pms-bg': tema.bg || '#181b22',
      '--pms-surface': tema.surface || '#232732',
      '--pms-header-bg': tema.headerBg || tema.surface || '#232732',
      '--pms-header-text': tema.headerText || tema.text || '#ffffff',
      '--pms-card': tema.card || '#1e2330',
      '--pms-input-bg': tema.inputBg || '#131720',
      '--pms-border': tema.border || '#3c4459',
      '--pms-card-border': tema.cardBorder || '#2f364a',
      '--pms-text': tema.text || '#ffffff',
      '--pms-muted': tema.muted || '#9ca3af',
      '--pms-accent': tema.accent || '#38bdf8',
      '--pms-accent-soft': tema.accentSoft || 'rgba(56, 189, 248, 0.16)',
      '--pms-primary-bg': tema.primaryBtn || tema.accent || '#2563eb',
      '--pms-primary-text': tema.primaryBtnText || '#ffffff',
      '--pms-footer-bg': tema.surface || '#181b22',
      '--pms-btn-bg': tema.card || tema.surface || '#2b303d',
      '--pms-btn-border': tema.border || '#3c4354',
      '--pms-ok-bg': isLight ? '#dcfce7' : 'rgba(34, 197, 94, 0.16)',
      '--pms-ok-border': isLight ? '#22c55e' : 'rgba(74, 222, 128, 0.45)',
      '--pms-ok-text': isLight ? '#15803d' : '#86efac',
      '--pms-warn-bg': isLight ? '#fef3c7' : 'rgba(245, 158, 11, 0.15)',
      '--pms-warn-border': isLight ? '#f59e0b' : 'rgba(251, 191, 36, 0.45)',
      '--pms-warn-text': isLight ? '#b45309' : '#fde68a',
      '--pms-err-bg': isLight ? '#fee2e2' : 'rgba(239, 68, 68, 0.16)',
      '--pms-err-border': isLight ? '#ef4444' : 'rgba(248, 113, 113, 0.48)',
      '--pms-err-text': isLight ? '#b91c1c' : '#fecaca'
    };

    Object.entries(vars).forEach(([k, v]) => {
      if (typeof el.style.setProperty === 'function') {
        el.style.setProperty(k, v);
      } else {
        el.style[k] = v;
      }
    });
  }

  function applyThemeToPanel() {
    const host = getSharedHost();
    const tema = hostThemeOverride || host.__pmUtilsCurrentTema || null;
    applyThemeVarsToEl(document.getElementById(ROOT_ID), tema);
  }

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      #${ROOT_ID} {
        position: fixed;
        bottom: 16px;
        right: 16px;
        z-index: 2147483647;
        width: 345px;
        max-width: calc(100vw - 32px);
        max-height: calc(100vh - 32px);
        background: var(--pms-bg, #181b22);
        color: var(--pms-text, #ffffff);
        border: 1px solid var(--pms-border, #3c4459);
        border-radius: 12px;
        font-family: "Segoe UI", system-ui, -apple-system, Arial, sans-serif;
        font-size: 12px;
        box-shadow: 0 12px 28px rgba(0, 0, 0, 0.55);
        overflow: hidden;
        display: flex;
        flex-direction: column;
        box-sizing: border-box;
      }
      #${ROOT_ID} * { box-sizing: border-box; }
      #${ROOT_ID} .pms-hdr {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 9px 11px;
        background: var(--pms-header-bg, #232732);
        border-bottom: 1px solid var(--pms-card-border, #2e3442);
        cursor: move;
        user-select: none;
        flex-shrink: 0;
      }
      #${ROOT_ID} .pms-hdr-left {
        display: flex;
        align-items: center;
        gap: 7px;
        min-width: 0;
      }
      #${ROOT_ID} .pms-icon-badge {
        width: 24px;
        height: 24px;
        border-radius: 7px;
        background: var(--pms-accent-soft, rgba(56, 189, 248, 0.16));
        border: 1px solid var(--pms-accent, #38bdf8);
        color: var(--pms-accent, #38bdf8);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-size: 13px;
        flex-shrink: 0;
      }
      #${ROOT_ID} .pms-title {
        font-size: 13px;
        font-weight: 700;
        color: var(--pms-header-text, #ffffff);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      #${ROOT_ID} .pms-hdr-btns {
        display: flex;
        align-items: center;
        gap: 5px;
        flex-shrink: 0;
      }
      #${ROOT_ID} .pms-hdr-btn {
        width: 26px;
        height: 24px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        background: var(--pms-btn-bg, #2b303d);
        color: var(--pms-text, #ffffff);
        border: 1px solid var(--pms-btn-border, #3c4354);
        border-radius: 6px;
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;
      }
      #${ROOT_ID} .pms-hdr-close {
        background: #3a1f24;
        color: #fecdd3;
        border-color: #7c3541;
      }
      #${ROOT_ID} .pms-body {
        padding: 10px 11px;
        display: flex;
        flex-direction: column;
        gap: 8px;
        overflow-y: auto;
      }
      #${ROOT_ID} .pms-card {
        padding: 8px 10px;
        border-radius: 8px;
        background: var(--pms-card, #1e2330);
        border: 1px solid var(--pms-card-border, #2f364a);
        display: flex;
        flex-direction: column;
        gap: 5px;
      }
      #${ROOT_ID} .pms-stats-grid {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 6px;
      }
      #${ROOT_ID} .pms-stat-box {
        padding: 7px 6px;
        border-radius: 8px;
        background: var(--pms-card, #1e2330);
        border: 1px solid var(--pms-card-border, #2f364a);
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
        gap: 3px;
      }
      #${ROOT_ID} .pms-stat-lbl {
        font-size: 10px;
        line-height: 1.2;
        color: var(--pms-muted, #9ca3af);
      }
      #${ROOT_ID} .pms-stat-val {
        font-size: 12.5px;
        font-weight: 800;
        color: var(--pms-text, #ffffff);
      }
      #${ROOT_ID} .pms-ach-done {
        padding: 8px 10px;
        border-radius: 8px;
        background: var(--pms-ok-bg, rgba(34, 197, 94, 0.16));
        border: 1px solid var(--pms-ok-border, rgba(74, 222, 128, 0.5));
        color: var(--pms-ok-text, #86efac);
        font-size: 11px;
        font-weight: 700;
        line-height: 1.35;
      }
      #${ROOT_ID} .pms-warn-banner {
        padding: 8px 10px;
        border-radius: 8px;
        background: var(--pms-warn-bg, rgba(245, 158, 11, 0.15));
        border: 1px solid var(--pms-warn-border, rgba(251, 191, 36, 0.45));
        color: var(--pms-warn-text, #fde68a);
        font-size: 11px;
        font-weight: 600;
        line-height: 1.35;
      }
      #${ROOT_ID} .pms-row-between {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      #${ROOT_ID} .pms-lbl {
        font-size: 11px;
        color: var(--pms-muted, #9ca3af);
      }
      #${ROOT_ID} .pms-val {
        font-size: 11.5px;
        font-weight: 700;
        color: var(--pms-text, #ffffff);
        text-align: right;
      }
      #${ROOT_ID} .pms-badge {
        padding: 2px 7px;
        border-radius: 999px;
        font-size: 10px;
        font-weight: 700;
        border: 1px solid transparent;
      }
      #${ROOT_ID} .pms-badge.is-ready {
        background: var(--pms-ok-bg, rgba(34, 197, 94, 0.16));
        border-color: var(--pms-ok-border, rgba(74, 222, 128, 0.45));
        color: var(--pms-ok-text, #86efac);
      }
      #${ROOT_ID} .pms-badge.is-wait {
        background: var(--pms-warn-bg, rgba(245, 158, 11, 0.15));
        border-color: var(--pms-warn-border, rgba(251, 191, 36, 0.45));
        color: var(--pms-warn-text, #fde68a);
      }
      #${ROOT_ID} .pms-status-pill {
        padding: 6px 8px;
        border-radius: 7px;
        font-size: 11px;
        font-weight: 600;
        line-height: 1.35;
        background: var(--pms-surface, #232732);
        border: 1px solid var(--pms-card-border, #2f364a);
        color: var(--pms-text, #e5e7eb);
      }
      #${ROOT_ID} .pms-status-pill.is-ok {
        background: var(--pms-ok-bg, rgba(34, 197, 94, 0.16));
        border-color: var(--pms-ok-border, rgba(74, 222, 128, 0.45));
        color: var(--pms-ok-text, #86efac);
      }
      #${ROOT_ID} .pms-status-pill.is-wait {
        background: var(--pms-warn-bg, rgba(245, 158, 11, 0.15));
        border-color: var(--pms-warn-border, rgba(251, 191, 36, 0.45));
        color: var(--pms-warn-text, #fde68a);
      }
      #${ROOT_ID} .pms-status-pill.is-err {
        background: var(--pms-err-bg, rgba(239, 68, 68, 0.16));
        border-color: var(--pms-err-border, rgba(248, 113, 113, 0.48));
        color: var(--pms-err-text, #fecaca);
      }
      #${ROOT_ID} .pms-actions-row {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 6px;
      }
      #${ROOT_ID} .pms-btn-primary {
        padding: 8px 8px;
        border-radius: 7px;
        border: 1px solid var(--pms-primary-bg, #2563eb);
        background: var(--pms-primary-bg, #2563eb);
        color: var(--pms-primary-text, #ffffff);
        font-size: 11.5px;
        font-weight: 700;
        cursor: pointer;
      }
      #${ROOT_ID} .pms-btn-primary:disabled {
        opacity: 0.6;
        cursor: not-allowed;
      }
      #${ROOT_ID} .pms-btn-sec {
        padding: 8px 8px;
        border-radius: 7px;
        border: 1px solid var(--pms-btn-border, #3c4354);
        background: var(--pms-btn-bg, #2b303d);
        color: var(--pms-text, #ffffff);
        font-size: 11.5px;
        font-weight: 700;
        cursor: pointer;
      }
      #${ROOT_ID} .pms-btn-mini {
        background: transparent;
        border: 1px solid var(--pms-border, #3c4459);
        border-radius: 5px;
        padding: 2px 6px;
        color: var(--pms-muted, #9ca3af);
        font-size: 10px;
        cursor: pointer;
      }
      #${ROOT_ID} .pms-btn-mini:hover {
        color: var(--pms-text, #ffffff);
      }
      #${ROOT_ID} .pms-btn-stop {
        padding: 8px 8px;
        border-radius: 7px;
        border: 1px solid #ef4444;
        background: #7f1d1d;
        color: #fecaca;
        font-size: 11.5px;
        font-weight: 700;
        cursor: pointer;
      }
      #${ROOT_ID} .pms-log {
        max-height: 115px;
        overflow-y: auto;
        font-size: 10.5px;
        line-height: 1.4;
        color: var(--pms-muted, #9ca3af);
        display: flex;
        flex-direction: column;
        gap: 3px;
      }
      #${ROOT_ID} .pms-log-row.ok { color: var(--pms-ok-text, #86efac); }
      #${ROOT_ID} .pms-log-row.warn { color: var(--pms-warn-text, #fde68a); }
      #${ROOT_ID} .pms-log-row.err { color: var(--pms-err-text, #fecaca); }
      #${ROOT_ID} .pms-footer {
        padding: 6px 12px;
        border-top: 1px solid var(--pms-card-border, #262c3a);
        background: var(--pms-footer-bg, #14171f);
        color: var(--pms-muted, #9ca3af);
        font-size: 10.5px;
        text-align: center;
        flex-shrink: 0;
      }
    `;
    (document.head || document.documentElement).appendChild(style);
  }

  function formatStarsDisplay(stars, skillFound) {
    if (!skillFound && (!stars || stars <= 0)) return '0 ★';
    const num = Number(stars) || 0;
    return `${Number.isInteger(num) ? num : num.toFixed(1)} ★`;
  }

  function buildCooldownCardInnerHtml() {
    const cd = getSkateCooldownState();
    const isWait = cd.status === 'waiting';
    const badgeHtml = isWait
      ? `<span class="pms-badge is-wait">⏳ ${escapeHtml(formatHms(cd.remainingMs))}</span>`
      : `<span class="pms-badge is-ready">✓ ${escapeHtml(t('Pronto', 'Ready'))}</span>`;

    return `
      <div class="pms-row-between">
        <span class="pms-lbl" style="font-weight:700;">⏱ ${escapeHtml(t('Cooldown (4h 02m)', 'Cooldown (4h 02m)'))}</span>
        ${badgeHtml}
      </div>
      ${cd.lastUsedAt ? `
        <div class="pms-row-between">
          <span class="pms-lbl">${escapeHtml(t('Último uso:', 'Last used:'))}</span>
          <span class="pms-val">${escapeHtml(formatClockTime(cd.lastUsedAt))}</span>
        </div>
        ${isWait ? `<div class="pms-row-between">
          <span class="pms-lbl">${escapeHtml(t('Liberado às:', 'Ready at:'))}</span>
          <span class="pms-val">${escapeHtml(formatClockTime(cd.readyAtMs))}</span>
        </div>` : ''}
      ` : `<div class="pms-lbl" style="font-size:10.5px;">${escapeHtml(t('Nenhum uso registrado ainda.', 'No skate use recorded yet.'))}</div>`}
    `;
  }

  function updateCooldownCardInPlace() {
    const root = document.getElementById(ROOT_ID);
    const card = root && typeof root.querySelector === 'function' ? root.querySelector('#pms-cooldown-card') : null;
    if (!card) return;
    card.innerHTML = buildCooldownCardInnerHtml();
  }

  function stopCountdownTicker() {
    if (countdownTickerId && typeof clearInterval === 'function') {
      clearInterval(countdownTickerId);
    }
    countdownTickerId = null;
  }

  function startCountdownTicker() {
    if (countdownTickerId || typeof setInterval !== 'function') return;
    countdownTickerId = setInterval(() => {
      if (!document.getElementById(ROOT_ID) || isMinimized) {
        stopCountdownTicker();
        return;
      }
      if (getLastSkateUsedAt() > 0) {
        updateCooldownCardInPlace();
      }
    }, 1000);
  }

  function buildUI() {
    const existing = document.getElementById(ROOT_ID);
    if (existing) existing.remove();
    const target = document.body || document.documentElement;
    if (!target) return;

    injectStyles();

    const parsedInlineChar = extractActiveCharacterFromDoc(document, window.location?.href || '');
    if (parsedInlineChar && parsedInlineChar.id) {
      currentChar = parsedInlineChar;
    }
    if (!skateStats) {
      skateStats = getSavedStats();
    }

    const root = document.createElement('div');
    root.id = ROOT_ID;
    root.innerHTML = `
      <div class="pms-hdr" id="pms-drag-handle">
        <div class="pms-hdr-left">
          <span class="pms-icon-badge" aria-hidden="true">🛹</span>
          <span class="pms-title" id="pms-title-text"></span>
        </div>
        <div class="pms-hdr-btns">
          <button type="button" class="pms-hdr-btn" id="pms-btn-min">−</button>
          <button type="button" class="pms-hdr-btn pms-hdr-close" id="pms-btn-close">×</button>
        </div>
      </div>
      <div class="pms-body" id="pms-body"></div>
      <div class="pms-footer" id="pms-footer"></div>
    `;
    target.appendChild(root);

    const hdr = root.querySelector('#pms-drag-handle');
    if (hdr) {
      hdr.onmousedown = (ev) => {
        if (ev.target && ev.target.closest && ev.target.closest('button')) return;
        const rect = root.getBoundingClientRect();
        const startX = ev.clientX;
        const startY = ev.clientY;
        const origLeft = rect.left;
        const origTop = rect.top;
        root.style.right = 'auto';
        root.style.bottom = 'auto';
        root.style.left = `${origLeft}px`;
        root.style.top = `${origTop}px`;

        function onMove(mv) {
          const nl = Math.max(4, Math.min(window.innerWidth - rect.width - 4, origLeft + mv.clientX - startX));
          const nt = Math.max(4, Math.min(window.innerHeight - 40, origTop + mv.clientY - startY));
          root.style.left = `${Math.round(nl)}px`;
          root.style.top = `${Math.round(nt)}px`;
        }
        function onUp() {
          document.removeEventListener('mousemove', onMove);
          document.removeEventListener('mouseup', onUp);
        }
        document.addEventListener('mousemove', onMove);
        document.addEventListener('mouseup', onUp);
      };
    }

    root.querySelector('#pms-btn-min').onclick = (e) => {
      e.stopPropagation();
      isMinimized = !isMinimized;
      renderUI();
    };
    root.querySelector('#pms-btn-close').onclick = (e) => {
      e.stopPropagation();
      if (typeof onFecharCallback === 'function') {
        onFecharCallback();
      } else {
        desmontar();
      }
    };

    applyThemeToPanel();
    renderUI();
    refreshSkateContextAndStats({ silent: true })
      .then(() => {
        if (!autoLoopActive && !isRunning && currentChar?.id && isAutoEnabledForChar(currentChar.id)) {
          startAutoLoop({ restored: true });
        }
      })
      .catch(() => {});
  }

  function getHoverboardExclusiveWarning(stats, boards, preferHoverboard) {
    const landed = stats?.tricksLanded;
    if (typeof landed !== 'number' || landed !== TOTAL_TRICKS - 1) return '';

    const list = Array.isArray(boards) ? boards : [];
    const hasHover = list.some(b => b && b.kind === 'hoverboard');
    const hasNormal = list.some(b => b && b.kind === 'normal');

    if (hasHover && !preferHoverboard) {
      return t(
        '⚠️ Falta 1 manobra (31/32): existe uma manobra exclusiva do Skate Voador. Marque "Priorizar Skate Voador" abaixo.',
        '⚠️ 1 trick left (31/32): one trick is exclusive to the Hoverboard. Check "Prefer Hoverboard" below.'
      );
    }
    if (!hasHover && (hasNormal || list.length === 0)) {
      return t(
        '⚠️ 31/32 manobras: 1 das 32 manobras só pode ser feita com o Skate Voador. Se as do Skate comum acabaram, use um Skate Voador.',
        '⚠️ 31/32 tricks: 1 of the 32 tricks requires a Hoverboard. If normal Skateboard tricks are done, you will need a Hoverboard.'
      );
    }
    return '';
  }

  function renderUI() {
    const root = document.getElementById(ROOT_ID);
    if (!root) return;

    const titleEl = root.querySelector('#pms-title-text');
    const bodyEl = root.querySelector('#pms-body');
    const footerEl = root.querySelector('#pms-footer');
    const minBtn = root.querySelector('#pms-btn-min');

    if (titleEl) titleEl.textContent = t('Char - Skate', 'Char - Skate');
    if (footerEl) {
      footerEl.textContent = t('Criado por Arcilio', 'Created by Arcilio');
      footerEl.style.display = isMinimized ? 'none' : 'block';
    }
    if (minBtn) minBtn.textContent = isMinimized ? '+' : '−';
    if (!bodyEl) return;

    bodyEl.style.display = isMinimized ? 'none' : 'flex';
    if (isMinimized) {
      stopCountdownTicker();
      return;
    }

    const landed = skateStats?.tricksLanded;
    const mastered = skateStats?.tricksMastered;
    const hasSkill = Boolean(skateStats?.skillFound);
    const skillStars = skateStats ? skateStats.skillStars : 0;

    const all32Done = typeof landed === 'number' && typeof mastered === 'number' && landed >= TOTAL_TRICKS && mastered >= TOTAL_TRICKS;
    const only32Landed = !all32Done && typeof landed === 'number' && landed >= TOTAL_TRICKS;

    let achievementBannerHtml = '';
    if (all32Done) {
      achievementBannerHtml = `<div class="pms-ach-done">🏆 ${escapeHtml(t('Todas as conquistas de skate já obtidas! (32/32 realizadas e dominadas)', 'All skate achievements already earned! (32/32 landed and mastered)'))}</div>`;
    } else if (only32Landed) {
      const remMaster = Math.max(0, TOTAL_TRICKS - (Number(mastered) || 0));
      achievementBannerHtml = `<div class="pms-ach-done">🎉 ${escapeHtml(fmt('32/32 manobras realizadas! Faltam dominar {rem} para todas as conquistas.', '32/32 tricks landed! {rem} left to master for all achievements.', { rem: remMaster }))}</div>`;
    }

    const preferHover = getPreferHoverboard();
    const chosenBoard = pickPreferredSkateboard(detectedBoards, preferHover);
    const boardDisplay = chosenBoard
      ? chosenBoard.name
      : (detectedBoards.length === 0 && skateStats ? t('Nenhum nos itens', 'None in items') : '—');
    const hoverWarnMsg = getHoverboardExclusiveWarning(skateStats, detectedBoards, preferHover);
    const cachedPark = currentCity?.id ? getCachedSkatePark(currentCity.id) : null;

    const statusClass = statusKind === 'error' ? 'is-err' : (statusKind === 'wait' ? 'is-wait' : (statusKind === 'ok' ? 'is-ok' : ''));
    const defaultIdle = t('Pronto para usar Skate / Skate Voador na Pista de Skate.', 'Ready to use Skateboard / Hoverboard at the Skate Park.');
    const logRows = logs.map(l =>
      `<div class="pms-log-row ${escapeHtml(l.tone || '')}">[${escapeHtml(l.time)}] ${escapeHtml(l.msg)}</div>`
    ).join('');

    bodyEl.innerHTML = `
      <div class="pms-card">
        <div class="pms-row-between">
          <span class="pms-lbl">${escapeHtml(t('Personagem:', 'Character:'))}</span>
          <span class="pms-val">${escapeHtml(currentChar?.name || '—')}</span>
        </div>
        <div class="pms-row-between">
          <span class="pms-lbl">${escapeHtml(t('Cidade:', 'City:'))}</span>
          <span class="pms-val">${escapeHtml(currentCity?.name || '—')}</span>
        </div>
        <div class="pms-row-between">
          <span class="pms-lbl">${escapeHtml(t('Skate nos itens:', 'Skate in items:'))}</span>
          <span class="pms-val">${escapeHtml(boardDisplay)}</span>
        </div>
        <div class="pms-row-between">
          <span class="pms-lbl">${escapeHtml(t('Pista em cache:', 'Cached park:'))}</span>
          <span class="pms-val" style="display:inline-flex;align-items:center;gap:5px;">
            <span>${escapeHtml(cachedPark ? cachedPark.localeName : '—')}</span>
            ${cachedPark && !isRunning ? `<button type="button" class="pms-btn-mini" id="pms-btn-clear-park" title="${escapeHtml(t('Buscar pista novamente', 'Re-search park'))}">↻</button>` : ''}
          </span>
        </div>
      </div>

      <div class="pms-stats-grid">
        <div class="pms-stat-box">
          <span class="pms-stat-lbl">${escapeHtml(t('Manobras realizadas', 'Tricks landed'))}</span>
          <span class="pms-stat-val">${landed === null || landed === undefined ? '—' : `${landed}/${TOTAL_TRICKS}`}</span>
        </div>
        <div class="pms-stat-box">
          <span class="pms-stat-lbl">${escapeHtml(t('Manobras dominadas', 'Tricks mastered'))}</span>
          <span class="pms-stat-val">${mastered === null || mastered === undefined ? '—' : `${mastered}/${TOTAL_TRICKS}`}</span>
        </div>
        <div class="pms-stat-box">
          <span class="pms-stat-lbl">${escapeHtml(t('Básico de Skate', 'Basic Skateboarding'))}</span>
          <span class="pms-stat-val">${skateStats ? escapeHtml(formatStarsDisplay(skillStars, hasSkill)) : '—'}</span>
        </div>
      </div>

      ${achievementBannerHtml}
      ${hoverWarnMsg ? `<div class="pms-warn-banner">${escapeHtml(hoverWarnMsg)}</div>` : ''}

      <div class="pms-card" id="pms-cooldown-card">
        ${buildCooldownCardInnerHtml()}
      </div>

      <div class="pms-status-pill ${statusClass}">
        ${escapeHtml(statusText || defaultIdle)}
      </div>

      <div class="pms-actions-row">
        <button type="button" class="pms-btn-primary" id="pms-btn-once" ${isRunning ? 'disabled' : ''}>🛹 ${escapeHtml(t('Usar 1x', 'Use 1x'))}</button>
        ${autoLoopActive
          ? `<button type="button" class="pms-btn-stop" id="pms-btn-auto-stop">⏹ ${escapeHtml(t('Parar Auto', 'Stop Auto'))}</button>`
          : `<button type="button" class="pms-btn-sec" id="pms-btn-auto-start">🔁 ${escapeHtml(t('Auto (4h02m)', 'Auto (4h02m)'))}</button>`
        }
      </div>

      <div class="pms-row-between">
        <label class="pms-lbl" style="display:inline-flex;align-items:center;gap:5px;cursor:pointer;">
          <input type="checkbox" id="pms-chk-hover" ${getPreferHoverboard() ? 'checked' : ''} ${isRunning ? 'disabled' : ''}>
          <span>${escapeHtml(t('Priorizar Skate Voador', 'Prefer Hoverboard'))}</span>
        </label>
        <button type="button" class="pms-btn-mini" id="pms-btn-refresh" ${isRefreshingStats || isRunning ? 'disabled' : ''}>
          ↻ ${escapeHtml(isRefreshingStats ? t('Lendo...', 'Reading...') : t('Atualizar dados', 'Refresh stats'))}
        </button>
      </div>

      ${logs.length ? `<div class="pms-card">
        <div class="pms-lbl" style="font-weight:700;">${escapeHtml(t('Registro', 'Log'))}</div>
        <div class="pms-log">${logRows}</div>
      </div>` : ''}
    `;

    startCountdownTicker();

    const onceBtn = bodyEl.querySelector('#pms-btn-once');
    if (onceBtn) {
      onceBtn.onclick = () => runSkateSession({ fromAuto: false });
    }

    const autoStartBtn = bodyEl.querySelector('#pms-btn-auto-start');
    if (autoStartBtn) {
      autoStartBtn.onclick = () => startAutoLoop();
    }

    const autoStopBtn = bodyEl.querySelector('#pms-btn-auto-stop');
    if (autoStopBtn) {
      autoStopBtn.onclick = () => stopAutoLoop();
    }

    const refreshBtn = bodyEl.querySelector('#pms-btn-refresh');
    if (refreshBtn) {
      refreshBtn.onclick = () => refreshSkateContextAndStats({ silent: false })
        .then(() => {
          if (autoLoopActive) pauseAutoOnCharacterMismatch(currentChar);
        })
        .catch(err => {
          const msg = err?.message || t('Erro ao atualizar dados.', 'Error updating stats.');
          addLog(msg, 'err');
          setStatus('error', msg);
        });
    }

    const clearParkBtn = bodyEl.querySelector('#pms-btn-clear-park');
    if (clearParkBtn && currentCity?.id) {
      clearParkBtn.onclick = () => {
        setCachedSkatePark(currentCity.id, null);
        renderUI();
      };
    }

    const chkHover = bodyEl.querySelector('#pms-chk-hover');
    if (chkHover) {
      chkHover.onchange = () => {
        setPreferHoverboard(chkHover.checked);
        renderUI();
      };
    }
  }

  // =========================================================================
  // INTEGRAÇÃO COM POPMUNDO UTILS + FALLBACK STANDALONE
  // =========================================================================

  function montar(opcoes = {}) {
    if (instanciaAtiva) desmontar();
    onFecharCallback = typeof opcoes.onFechar === 'function' ? opcoes.onFechar : null;
    if (onFecharCallback) hostManaged = true;
    if (opcoes.idioma === 'pt' || opcoes.idioma === 'en') {
      hostLangOverride = opcoes.idioma;
    }
    if (opcoes.tema && typeof opcoes.tema === 'object') {
      hostThemeOverride = opcoes.tema;
    }

    if (!document.body && !document.documentElement) return null;
    buildUI();

    const ctrl = { desmontar };
    instanciaAtiva = ctrl;
    return ctrl;
  }

  function desmontar() {
    if (isRunning) stopRequested = true;
    stopAutoLoop({ keepStatus: true });
    stopCountdownTicker();
    const el = document.getElementById(ROOT_ID);
    if (el && el.parentNode) el.parentNode.removeChild(el);
    onFecharCallback = null;
    instanciaAtiva = null;
  }

  function setTema(novoTema) {
    hostThemeOverride = novoTema && typeof novoTema === 'object' ? novoTema : null;
    applyThemeToPanel();
  }

  function setIdioma(novoIdioma) {
    if (novoIdioma === 'pt' || novoIdioma === 'en') {
      hostLangOverride = novoIdioma;
    }
    if (document.getElementById(ROOT_ID)) {
      renderUI();
    }
  }

  function setHostManaged(flag, meta = {}) {
    hostManaged = Boolean(flag);
    if (meta && (meta.idioma === 'pt' || meta.idioma === 'en')) {
      hostLangOverride = meta.idioma;
    }
    if (meta && meta.tema && typeof meta.tema === 'object') {
      hostThemeOverride = meta.tema;
    }
    if (hostManaged && instanciaAtiva && !onFecharCallback) {
      desmontar();
    } else if (document.getElementById(ROOT_ID)) {
      renderUI();
      applyThemeToPanel();
    }
  }

  const moduleApi = {
    id: MODULE_ID,
    get nome() {
      return 'Char - Skate';
    },
    get descricao() {
      return getLang() === 'en'
        ? 'Finds a Skate Park, uses Skateboard/Hoverboard, and shows the tricks count and skill level.'
        : 'Vai até um parque com Pista de Skate, usa Skate/Skate Voador e mostra a contagem de manobras e nível da habilidade.';
    },
    corDestaque: '#38bdf8',
    setIdioma,
    setTema,
    setHostManaged,
    montar,
    desmontar
  };

  return moduleApi;
}
