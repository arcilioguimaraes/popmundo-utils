// ============================================================================
// MÓDULO: Char - Convidador de Casamentos (integrado ao Popmundo Utils)
// Criado por Arcilio
// ============================================================================
import { tUtils, obterIdiomaUtils } from '../core/i18n.js';
import { fetchComFilaGlobal } from '../core/request-queue.js';

export function criarModuloCharCasamentos() {
  const ROOT_ID = 'pm-char-casamentos-root';
  const STYLE_ID = 'pm-char-casamentos-style';
  const FA_ID = 'pm-char-casamentos-fa';
  const NOTIF_COMPACT_ID = 'pmw-notif-compact';

  const FETCH_TIMEOUT_MS = 20000;
  const MIN_REQUEST_GAP_MS = 1050;
  const MAX_REQUEST_JITTER_MS = 350;
  const DEFAULT_MARRIAGE_PATH = '/World/Popmundo.aspx/Locale/MarriagePartners';

  const STORAGE_KEYS = {
    minimized: 'pm_casamentos_min_v1',
    pos: 'pm_casamentos_pos_v1',
    venueOpen: 'pm_casamentos_venue_open_v1',
    relsOpen: 'pm_casamentos_rels_open_v1',
    charStatePrefix: 'pm_casamentos_char_state_v1_'
  };

  function storeGet(key, fallback = null) {
    try {
      if (typeof GM_getValue === 'function') {
        const val = GM_getValue(key, undefined);
        if (val !== undefined) return val;
      }
    } catch (_) {}
    try {
      const raw = window.localStorage.getItem(key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch (_) {
      return fallback;
    }
  }

  function storeSet(key, value) {
    try {
      if (typeof GM_setValue === 'function') {
        GM_setValue(key, value);
      }
    } catch (_) {}
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch (_) {}
  }

  function getLang() {
    return obterIdiomaUtils();
  }
  function t(pt, en) {
    return tUtils(pt, en);
  }

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normalizeText(value) {
    return String(value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  let lastRequestAt = 0;
  let requestGatePromise = Promise.resolve();

  function waitForRequestSlot() {
    const slotPromise = requestGatePromise.then(async () => {
      const now = Date.now();
      const targetGap = MIN_REQUEST_GAP_MS + Math.floor(Math.random() * (MAX_REQUEST_JITTER_MS + 1));
      const waitMs = Math.max(0, lastRequestAt + targetGap - now);
      if (waitMs > 0) {
        await sleep(waitMs);
      }
      lastRequestAt = Date.now();
    });
    requestGatePromise = slotPromise.catch(() => {});
    return slotPromise;
  }

  function parseHtml(html) {
    return new DOMParser().parseFromString(String(html || ''), 'text/html');
  }

  function isLoginDoc(doc) {
    if (!doc) return false;
    const hasPass = !!doc.querySelector('input[type="password"], input[id*="txtPassword"], input[name*="txtPassword"]');
    const hasGameContent = !!doc.querySelector('#ppm-sidemenu, #ppm-content, #ctl00_cphLeftColumn');
    return hasPass && !hasGameContent;
  }

  async function fetchDoc(url, { method = 'GET', body = null } = {}) {
    await waitForRequestSlot();
    const absUrl = new URL(url, window.location.origin).href;
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS) : null;

    try {
      const options = {
        method,
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { 'Cache-Control': 'no-cache' },
        signal: controller ? controller.signal : undefined
      };
      if (method === 'POST') {
        options.headers['Content-Type'] = 'application/x-www-form-urlencoded';
        options.body = body instanceof URLSearchParams ? body.toString() : String(body || '');
      }
      const res = await fetchComFilaGlobal(absUrl, options, { minGapMs: 850, retryOnRateLimit: method === 'GET' });
      if (res.status === 429 || res.status === 503) {
        throw new Error(t(`Servidor limitou requisições (HTTP ${res.status}). Pausado com segurança.`, `Server rate-limited requests (HTTP ${res.status}). Paused safely.`));
      }
      if (!res.ok) {
        throw new Error(t(`Erro HTTP ${res.status} ao carregar página.`, `HTTP ${res.status} error loading page.`));
      }
      const html = await res.text();
      const doc = parseHtml(html);
      if (isLoginDoc(doc)) {
        throw new Error(t('Sessão expirada. Faça login novamente.', 'Session expired. Please log in again.'));
      }
      return { doc, html, url: res.url || absUrl };
    } catch (err) {
      if (err && err.name === 'AbortError') {
        throw new Error(t('Tempo esgotado ao aguardar resposta do Popmundo.', 'Timed out waiting for Popmundo response.'));
      }
      throw err;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  function parsePostBack(href) {
    const m = /__doPostBack\(\s*'([^']*)'\s*,\s*'([^']*)'\s*\)/.exec(String(href || ''));
    return m ? { target: m[1], arg: m[2] } : null;
  }

  function serializeAspNetForm(doc, form, submitEl) {
    const body = new URLSearchParams();
    form.querySelectorAll('input, select, textarea').forEach(el => {
      const name = el.getAttribute('name');
      if (!name || el.disabled) return;
      const type = String(el.getAttribute('type') || '').toLowerCase();
      if ((type === 'checkbox' || type === 'radio') && !el.checked) return;
      if (type === 'submit' || type === 'button' || type === 'image' || type === 'reset') return;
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
      const pb = parsePostBack(submitEl.getAttribute('href') || submitEl.getAttribute('onclick') || '');
      if (pb) {
        body.set('__EVENTTARGET', pb.target);
        body.set('__EVENTARGUMENT', pb.arg);
      } else {
        const name = submitEl.getAttribute('name') || submitEl.getAttribute('id');
        const type = String(submitEl.getAttribute('type') || '').toLowerCase();
        if (name) {
          if (type === 'image') {
            body.set(`${name}.x`, '1');
            body.set(`${name}.y`, '1');
          } else {
            body.set(name, submitEl.getAttribute('value') ?? submitEl.value ?? '');
          }
        }
      }
    }

    return body;
  }

  function formActionUrl(form, baseUrl) {
    const attr = form ? (form.getAttribute('action') || '') : '';
    return new URL(attr || baseUrl, new URL(baseUrl, window.location.origin).href).href;
  }

  function extractCharacterFromDoc(doc = document) {
    const sidemenu = doc.querySelector('#ppm-sidemenu');
    const scope = sidemenu || doc.body;
    let charId = '';
    if (scope) {
      const itemsLink = scope.querySelector('a[href*="/Character/Items/"]');
      const mItems = itemsLink?.getAttribute('href')?.match(/\/Character\/Items\/(\d+)(?:[/?#]|$)/i);
      if (mItems?.[1]) charId = mItems[1];

      if (!charId && sidemenu) {
        const charLinks = Array.from(sidemenu.querySelectorAll('a[href*="/Character/"]'));
        for (const a of charLinks) {
          const m = (a.getAttribute('href') || '').match(/\/Character\/(?:Items\/)?(\d+)(?:[/?#]|$)/i);
          if (m?.[1]) {
            charId = m[1];
            break;
          }
        }
      }
    }

    if (!charId && doc === document) {
      const mPath = (window.location.pathname || '').match(/\/Character\/(?:Items\/|Relations\/)?(\d+)(?:[/?#]|$)/i);
      if (mPath?.[1]) charId = mPath[1];
    }

    let charName = '';
    const dropdown = doc.querySelector('select[id*="ddlCurrentCharacter"]');
    if (dropdown && dropdown.selectedIndex >= 0) {
      charName = String(dropdown.options[dropdown.selectedIndex]?.text || '').replace(/\s+/g, ' ').trim();
    }
    if (!charName && sidemenu) {
      const h2 = sidemenu.querySelector('.box > h2');
      if (h2) charName = String(h2.textContent || '').replace(/\s+/g, ' ').trim();
    }

    return { id: charId, name: charName };
  }

  async function resolveActiveCharacter() {
    const localInfo = extractCharacterFromDoc(document);
    if (localInfo.id) return localInfo;

    const { doc } = await fetchDoc('/World/Popmundo.aspx/Character');
    const remoteInfo = extractCharacterFromDoc(doc);
    if (!remoteInfo.id) {
      throw new Error(t('Não foi possível identificar o personagem atual.', 'Could not detect the active character.'));
    }
    return {
      id: remoteInfo.id,
      name: remoteInfo.name || localInfo.name || `#${remoteInfo.id}`
    };
  }

  function normalizeMarriageUrl(input) {
    const raw = String(input || '').trim();
    if (!raw) return DEFAULT_MARRIAGE_PATH;
    if (/^\d+$/.test(raw)) {
      return `${DEFAULT_MARRIAGE_PATH}/${raw}`;
    }
    try {
      const u = new URL(raw, window.location.origin);
      if (/\/Locale\/MarriagePartners/i.test(u.pathname)) {
        return `${u.pathname}${u.search || ''}`;
      }
      const mLoc = u.pathname.match(/\/Locale\/(\d+)(?:[/?#]|$)/i);
      if (mLoc?.[1]) {
        return `${DEFAULT_MARRIAGE_PATH}/${mLoc[1]}`;
      }
      return `${u.pathname}${u.search || ''}`;
    } catch (_) {
      return DEFAULT_MARRIAGE_PATH;
    }
  }

  function detectMarriageUrlInCurrentPage() {
    const loc = window.location;
    if (/\/Locale\/MarriagePartners/i.test(loc.pathname || '')) {
      return `${loc.pathname}${loc.search || ''}`;
    }
    const sideLink = document.querySelector('#ppm-sidemenu a[href*="/Locale/MarriagePartners"], #ppm-content a[href*="/Locale/MarriagePartners"]');
    if (sideLink) {
      const href = sideLink.getAttribute('href') || '';
      if (href && !/^javascript:/i.test(href)) {
        return normalizeMarriageUrl(href);
      }
    }
    return '';
  }

  function extractNotifications(doc) {
    if (!doc) return { error: '', success: '' };
    const errSel = [
      '#ppm-main #notifications .notification-error',
      '#ppm-notifications .notification-error',
      '#notifications .notification-error',
      '.notification-error',
      '.notificationError',
      '.notification-warning',
      '.alert-danger',
      '.validation-summary-errors',
      '[id$="_lblError"]'
    ].join(', ');
    for (const el of doc.querySelectorAll(errSel)) {
      if (el.closest && el.closest(`#${ROOT_ID}, #ctl00_ucMenu, .toolbar, a[href*="Notifications"]`)) continue;
      const txt = String(el.textContent || '').replace(/\s+/g, ' ').trim();
      if (txt && !/^\d+$/.test(txt) && txt.length >= 4) {
        return { error: txt, success: '' };
      }
    }

    const okSel = [
      '#ppm-main #notifications div.notification-real',
      '#notifications div.notification-real',
      '#ppm-notifications .notification-success',
      '.notification-success'
    ].join(', ');
    const emptyRe = /^(?:nenhuma\s+nova\s+informa[çc][ãa]o|no\s+new\s+information)\b/i;
    const errRe = /\b(?:erro|error|j[áa]\s+(?:foi\s+)?convidad|already\s+invited|n[ãa]o\s+(?:pode|[ée]\s+poss[ií]vel|encontrad)|not\s+found|cannot|imposs[ií]vel|falhou|failed)\b/i;
    for (const el of doc.querySelectorAll(okSel)) {
      if (el.closest && el.closest(`#${ROOT_ID}, #ctl00_ucMenu, .toolbar`)) continue;
      const cls = String(el.className || '');
      const txt = String(el.textContent || '').replace(/\s+/g, ' ').trim();
      if (!txt || /^\d+$/.test(txt) || emptyRe.test(txt)) continue;
      if (/error|warn|danger/i.test(cls) || errRe.test(txt)) {
        return { error: txt, success: '' };
      }
      return { error: '', success: txt };
    }
    return { error: '', success: '' };
  }

  const INVITE_NOTIF_RE = /^(?:convite\s+enviado\.?|convite\s+enviado\s+com\s+sucesso!?|invite\s+sent\.?|invitation\s+sent\.?)$/i;

  function isInviteSuccessNotifText(txt) {
    const clean = String(txt || '').replace(/\s+/g, ' ').trim();
    if (!clean || clean.length > 160) return false;
    return INVITE_NOTIF_RE.test(clean);
  }

  function formatCompactInviteNotifText(count) {
    const n = Math.max(1, Number(count) || 1);
    if (n === 1) {
      return t(
        'Char - Convidador de Casamentos: 1 convite enviado com sucesso!',
        'Char - Wedding Inviter: 1 wedding invite sent successfully!'
      );
    }
    return t(
      `Char - Convidador de Casamentos: ${n} convites enviados com sucesso!`,
      `Char - Wedding Inviter: ${n} wedding invites sent successfully!`
    );
  }

  function compactInviteNotificationsDOM(doc = document) {
    if (!doc || typeof doc.querySelectorAll !== 'function') return;
    const rootBody = doc.body || doc.documentElement;
    if (!rootBody) return;

    const selectors = [
      '#ppm-notifications .notification',
      '#ppm-notifications [class*="notification"]',
      '#ppm-notifications div',
      '#ppm-notifications p',
      '#ppm-notifications li',
      '#notifications .notification',
      '#notifications div',
      '.notifications .notification',
      '.notifications div',
      '.notification-real',
      '.notification-success',
      '.notificationSuccess',
      '#ctl00_cphTopColumn_ctl00_divNotifications div',
      '#ctl00_cphTopColumn_ctl00_divNotifications p'
    ].join(', ');

    const excludedSel = `#${ROOT_ID}, .box, .boxcontent, #ppm-sidemenu, #ppm-footer, table`;
    const candidates = Array.from(doc.querySelectorAll(selectors)).filter(el => {
      if (!el || el.id === NOTIF_COMPACT_ID) return false;
      if (el.dataset?.pmwCompacted === '1') return false;
      if (typeof el.matches === 'function' && el.matches('#ppm-notifications, #notifications, .notifications, #ctl00_cphTopColumn_ctl00_divNotifications, #ppm-content')) {
        return false;
      }
      if (typeof el.closest === 'function' && el.closest(excludedSel)) return false;
      if (!isInviteSuccessNotifText(el.textContent)) return false;
      const children = typeof el.querySelectorAll === 'function'
        ? Array.from(el.querySelectorAll('div, p, li, span'))
        : [];
      const hasInnerMatch = children.some(ch => ch !== el && isInviteSuccessNotifText(ch.textContent));
      return !hasInnerMatch;
    });

    const visibleBars = candidates.filter(el => el.style?.display !== 'none');
    if (!visibleBars.length) return;

    const existingSummary = doc.getElementById(NOTIF_COMPACT_ID);
    if (!existingSummary && visibleBars.length < 2) return;

    const firstVisible = visibleBars[0];
    let targetContainer = null;
    let measuredMaxWidth = 0;
    if (firstVisible) {
      if (typeof firstVisible.closest === 'function') {
        targetContainer = firstVisible.closest('#notifications, #ppm-notifications, .notifications, #ctl00_cphTopColumn_ctl00_divNotifications');
      }
      if (!targetContainer) targetContainer = firstVisible.parentNode || null;
      if (targetContainer === doc.body || targetContainer === doc.documentElement) {
        targetContainer = doc.querySelector('#notifications, #ppm-notifications, .notifications, #ctl00_cphTopColumn_ctl00_divNotifications') || targetContainer;
      }
      try {
        const rect = typeof firstVisible.getBoundingClientRect === 'function' ? firstVisible.getBoundingClientRect() : null;
        if (rect && rect.width > 40) measuredMaxWidth = Math.round(rect.width);
      } catch (_) {}
    }

    visibleBars.forEach(el => {
      if (el.style?.setProperty) el.style.setProperty('display', 'none', 'important');
      else if (el.style) el.style.display = 'none';
      if (el.dataset) el.dataset.pmwCompacted = '1';
    });

    const prevCount = existingSummary ? (Number(existingSummary.getAttribute('data-count') || '0') || 0) : 0;
    const totalCount = prevCount + visibleBars.length;
    const summaryText = formatCompactInviteNotifText(totalCount);

    if (existingSummary) {
      existingSummary.setAttribute('data-count', String(totalCount));
      existingSummary.textContent = summaryText;
      if (existingSummary.style?.setProperty) existingSummary.style.setProperty('display', 'block', 'important');
      else if (existingSummary.style) existingSummary.style.display = 'block';
    } else {
      const bar = doc.createElement('div');
      bar.id = NOTIF_COMPACT_ID;
      bar.className = 'pmw-notif-bar';
      bar.setAttribute('data-count', String(totalCount));
      if (bar.dataset) bar.dataset.pmwCompacted = '1';
      bar.textContent = summaryText;
      const css = [
        'display:block',
        'width:100%',
        measuredMaxWidth > 0 ? `max-width:${measuredMaxWidth}px` : 'max-width:100%',
        'box-sizing:border-box',
        'background:linear-gradient(to bottom, #6bbf36 0%, #489d19 100%)',
        'background-color:#56ab26',
        'border:1px solid #3f8a16',
        'border-radius:3px',
        'color:#ffffff',
        'text-align:center',
        'padding:4px 12px',
        'margin:2px auto 6px auto',
        'font-size:11.5px',
        'font-weight:400',
        'line-height:1.35',
        'font-family:Arial, Helvetica, sans-serif'
      ].join(';');
      if (bar.style) bar.style.cssText = css;

      const host = targetContainer || doc.querySelector('#notifications, #ppm-notifications, .notifications, #ctl00_cphTopColumn_ctl00_divNotifications');
      if (host && typeof host.insertBefore === 'function') {
        host.insertBefore(bar, host.firstChild || null);
      } else {
        const ppmContent = doc.querySelector('#ppm-content, #content, main');
        if (ppmContent && typeof ppmContent.prepend === 'function') {
          ppmContent.prepend(bar);
        }
      }
    }
  }

  let notifObserver = null;
  function setupNotificationCompactor() {
    compactInviteNotificationsDOM(document);
    if (notifObserver || typeof MutationObserver !== 'function' || !document.body) return;
    const target = document.querySelector('#ppm-notifications, #notifications, #ppm-content') || document.body;
    let scheduled = false;
    notifObserver = new MutationObserver(() => {
      if (scheduled) return;
      scheduled = true;
      setTimeout(() => {
        scheduled = false;
        compactInviteNotificationsDOM(document);
      }, 60);
    });
    notifObserver.observe(target, { childList: true, subtree: true });
  }

  function defaultCharState() {
    return {
      isRunning: false,
      marriageUrl: DEFAULT_MARRIAGE_PATH,
      courthouseUrl: '',
      partnerId: '',
      partnerName: '',
      partnerEngaged: false,
      hasUnarrangedEngagement: false,
      weddings: [],
      selectedWeddingKey: '',
      relations: [],
      selectedRelIds: [],
      sentIds: [],
      skippedIds: [],
      alreadyInvitedIds: [],
      stats: {
        sent: 0,
        skipped: 0,
        errors: 0
      },
      logs: []
    };
  }

  function loadCharState(charId) {
    const key = `${STORAGE_KEYS.charStatePrefix}${charId || 'default'}`;
    const raw = storeGet(key, null);
    const base = defaultCharState();
    if (!raw || typeof raw !== 'object') return base;
    return {
      ...base,
      ...raw,
      isRunning: false,
      marriageUrl: normalizeMarriageUrl(raw.marriageUrl || base.marriageUrl),
      courthouseUrl: String(raw.courthouseUrl || ''),
      partnerId: String(raw.partnerId || ''),
      partnerName: String(raw.partnerName || ''),
      partnerEngaged: Boolean(raw.partnerEngaged),
      hasUnarrangedEngagement: Boolean(raw.hasUnarrangedEngagement),
      weddings: Array.isArray(raw.weddings) ? raw.weddings : [],
      selectedWeddingKey: String(raw.selectedWeddingKey || ''),
      relations: Array.isArray(raw.relations) ? raw.relations : [],
      selectedRelIds: Array.isArray(raw.selectedRelIds) ? raw.selectedRelIds.map(String) : [],
      sentIds: Array.isArray(raw.sentIds) ? raw.sentIds.map(String) : [],
      skippedIds: Array.isArray(raw.skippedIds) ? raw.skippedIds.map(String) : [],
      alreadyInvitedIds: Array.isArray(raw.alreadyInvitedIds) ? raw.alreadyInvitedIds.map(String) : [],
      stats: { ...base.stats, ...(raw.stats || {}) },
      logs: Array.isArray(raw.logs) ? raw.logs.slice(0, 150) : []
    };
  }

  function saveCharState(charId, st) {
    const key = `${STORAGE_KEYS.charStatePrefix}${charId || 'default'}`;
    storeSet(key, st);
  }

  function injectResources() {
    if (!document.getElementById(FA_ID)) {
      const link = document.createElement('link');
      link.id = FA_ID;
      link.rel = 'stylesheet';
      link.href = 'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css';
      (document.head || document.documentElement).appendChild(link);
    }

    if (!document.getElementById(STYLE_ID)) {
      const st = document.createElement('style');
      st.id = STYLE_ID;
      st.textContent = `
        #${ROOT_ID} {
          position: fixed;
          bottom: 16px;
          right: 16px;
          width: 356px;
          max-width: calc(100vw - 24px);
          max-height: calc(100vh - 32px);
          z-index: 2147483008;
          background: #181b22;
          color: #ffffff;
          border: 1px solid #3c4459;
          border-radius: 12px;
          font-family: "Segoe UI", system-ui, -apple-system, Arial, sans-serif;
          font-size: 12px;
          box-shadow: 0 12px 28px rgba(0,0,0,0.55);
          display: flex;
          flex-direction: column;
          overflow: hidden;
          box-sizing: border-box;
        }
        #${ROOT_ID} * { box-sizing: border-box; }
        #${ROOT_ID}.minimized .pmw-body { display: none; }
        #${ROOT_ID} .pmw-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          padding: 9px 11px;
          background: #232732;
          border-bottom: 1px solid #2e3442;
          cursor: move;
          user-select: none;
        }
        #${ROOT_ID} .pmw-title-wrap {
          display: flex;
          align-items: center;
          gap: 7px;
          min-width: 0;
        }
        #${ROOT_ID} .pmw-title-icon {
          width: 24px;
          height: 24px;
          border-radius: 7px;
          background: rgba(244, 114, 182, 0.16);
          border: 1px solid rgba(244, 114, 182, 0.38);
          color: #f472b6;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-size: 12px;
          flex-shrink: 0;
        }
        #${ROOT_ID} .pmw-title {
          font-size: 12.5px;
          font-weight: 700;
          color: #ffffff;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          display: flex;
          align-items: baseline;
          gap: 5px;
        }
        #${ROOT_ID} .pmw-hdr-btns {
          display: flex;
          align-items: center;
          gap: 4px;
          flex-shrink: 0;
        }
        #${ROOT_ID} .pmw-icon-btn {
          min-width: 26px;
          height: 24px;
          padding: 0 6px;
          border-radius: 6px;
          border: 1px solid #3c4354;
          background: #2b303d;
          color: #cbd5e1;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-size: 10.5px;
          font-weight: 700;
        }
        #${ROOT_ID} .pmw-icon-btn:hover:not(:disabled) { border-color: #f472b6; color: #ffffff; }
        #${ROOT_ID} .pmw-icon-btn:disabled { opacity: 0.45; cursor: not-allowed; }
        #${ROOT_ID} .pmw-close-btn:hover:not(:disabled) { border-color: #ef4444; color: #fca5a5; }
        #${ROOT_ID} .pmw-body {
          padding: 10px 11px;
          display: flex;
          flex-direction: column;
          gap: 8px;
          overflow-y: auto;
        }
        #${ROOT_ID} .pmw-stats-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 6px;
        }
        #${ROOT_ID} .pmw-stat-card {
          background: #1e2330;
          border: 1px solid #2f364a;
          border-radius: 8px;
          padding: 6px 8px;
          min-width: 0;
        }
        #${ROOT_ID} .pmw-stat-card.is-partner {
          border-color: rgba(244, 114, 182, 0.35);
          background: rgba(244, 114, 182, 0.06);
        }
        #${ROOT_ID} .pmw-stat-lbl {
          font-size: 9.5px;
          color: #94a3b8;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        #${ROOT_ID} .pmw-stat-val {
          font-size: 11.5px;
          font-weight: 700;
          color: #f8fafc;
          margin-top: 2px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        #${ROOT_ID} .pmw-sel-bar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          background: #1e2330;
          border: 1px solid #2f364a;
          border-radius: 7px;
          padding: 5px 9px;
          font-size: 11px;
        }
        #${ROOT_ID} .pmw-sel-bar .pmw-sel-lbl {
          color: #94a3b8;
          font-weight: 600;
        }
        #${ROOT_ID} .pmw-sel-bar .pmw-sel-val {
          color: #f8fafc;
          font-weight: 700;
        }
        #${ROOT_ID} .pmw-pills-row {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 5px;
        }
        #${ROOT_ID} .pmw-pill {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 4px;
          padding: 4px 6px;
          border-radius: 7px;
          font-size: 10.5px;
          font-weight: 700;
          border: 1px solid transparent;
          white-space: nowrap;
        }
        #${ROOT_ID} .pmw-pill.is-sent {
          background: rgba(34, 197, 94, 0.14);
          border-color: rgba(74, 222, 128, 0.35);
          color: #4ade80;
        }
        #${ROOT_ID} .pmw-pill.is-skip {
          background: rgba(245, 158, 11, 0.14);
          border-color: rgba(251, 191, 36, 0.35);
          color: #fbbf24;
        }
        #${ROOT_ID} .pmw-pill.is-err {
          background: rgba(239, 68, 68, 0.14);
          border-color: rgba(248, 113, 113, 0.35);
          color: #fca5a5;
        }
        #${ROOT_ID} .pmw-card {
          background: #1e2330;
          border: 1px solid #2f364a;
          border-radius: 8px;
          padding: 8px 9px;
          display: flex;
          flex-direction: column;
          gap: 6px;
        }
        #${ROOT_ID} .pmw-acc > summary {
          list-style: none;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 6px;
          font-size: 11px;
          font-weight: 700;
          color: #cbd5e1;
          user-select: none;
        }
        #${ROOT_ID} .pmw-acc > summary::-webkit-details-marker { display: none; }
        #${ROOT_ID} .pmw-acc-right {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          font-size: 10px;
          color: #94a3b8;
          font-weight: 600;
        }
        #${ROOT_ID} .pmw-acc[open] .pmw-acc-arrow { transform: rotate(180deg); }
        #${ROOT_ID} .pmw-acc-arrow { transition: transform 0.15s ease; }
        #${ROOT_ID} .pmw-acc-body {
          display: flex;
          flex-direction: column;
          gap: 6px;
          padding-top: 6px;
          border-top: 1px solid #293042;
        }
        #${ROOT_ID} .pmw-row {
          display: flex;
          align-items: center;
          gap: 5px;
        }
        #${ROOT_ID} input[type="text"],
        #${ROOT_ID} select,
        #${ROOT_ID} textarea {
          width: 100%;
          background: #131720;
          border: 1px solid #333b4d;
          color: #f8fafc;
          border-radius: 6px;
          padding: 5px 7px;
          font-size: 11px;
          font-family: inherit;
        }
        #${ROOT_ID} textarea {
          min-height: 74px;
          resize: vertical;
          line-height: 1.35;
        }
        #${ROOT_ID} input[type="text"]:focus,
        #${ROOT_ID} select:focus,
        #${ROOT_ID} textarea:focus { outline: none; border-color: #f472b6; }
        #${ROOT_ID} .pmw-import-box {
          display: none;
          flex-direction: column;
          gap: 6px;
          padding: 6px;
          border: 1px dashed #3c4459;
          border-radius: 6px;
          background: #141822;
        }
        #${ROOT_ID} .pmw-import-box.pmw-show { display: flex; }
        #${ROOT_ID} .pmw-btn-sec {
          border: 1px solid #333b4d;
          border-radius: 6px;
          padding: 5px 8px;
          font-weight: 600;
          font-size: 10.5px;
          color: #cbd5e1;
          background: #232834;
          cursor: pointer;
          white-space: nowrap;
        }
        #${ROOT_ID} .pmw-btn-sec:hover:not(:disabled) { border-color: #f472b6; color: #ffffff; }
        #${ROOT_ID} .pmw-btn-sec:disabled { opacity: 0.45; cursor: not-allowed; }
        #${ROOT_ID} .pmw-rel-list {
          max-height: 148px;
          overflow-y: auto;
          background: #12161f;
          border: 1px solid #293042;
          border-radius: 6px;
          padding: 4px;
          display: flex;
          flex-direction: column;
          gap: 2px;
        }
        #${ROOT_ID} .pmw-rel-item {
          display: flex;
          align-items: center;
          gap: 6px;
          padding: 3px 5px;
          border-radius: 5px;
          cursor: pointer;
          font-size: 11px;
          color: #e2e8f0;
        }
        #${ROOT_ID} .pmw-rel-item:hover { background: rgba(244, 114, 182, 0.1); }
        #${ROOT_ID} .pmw-rel-item input { accent-color: #f472b6; cursor: pointer; flex-shrink: 0; }
        #${ROOT_ID} .pmw-rel-name {
          flex: 1;
          min-width: 0;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        #${ROOT_ID} .pmw-rel-tag {
          font-size: 9.5px;
          padding: 1px 5px;
          border-radius: 999px;
          font-weight: 700;
          flex-shrink: 0;
        }
        #${ROOT_ID} .pmw-rel-tag.is-sent { background: rgba(34, 197, 94, 0.18); color: #86efac; }
        #${ROOT_ID} .pmw-rel-tag.is-skip { background: rgba(251, 191, 36, 0.18); color: #fde68a; }
        #${ROOT_ID} .pmw-rel-tag.is-partner { background: rgba(244, 114, 182, 0.18); color: #fbcfe8; }
        #${ROOT_ID} .pmw-unscheduled-box {
          display: none;
          background: rgba(245, 158, 11, 0.14);
          border: 1px solid rgba(251, 191, 36, 0.45);
          border-left: 3px solid #f59e0b;
          border-radius: 7px;
          padding: 7px 9px;
          font-size: 11px;
          color: #fde68a;
          line-height: 1.38;
          flex-direction: column;
          gap: 4px;
        }
        #${ROOT_ID} .pmw-unscheduled-box a {
          color: #fbcfe8;
          font-weight: 700;
          text-decoration: underline;
          align-self: flex-start;
        }
        #${ROOT_ID} .pmw-status-box {
          background: #11141b;
          border: 1px solid #2b3240;
          border-left: 3px solid #f472b6;
          border-radius: 7px;
          padding: 7px 9px;
          font-size: 11px;
          color: #e2e8f0;
          line-height: 1.35;
        }
        #${ROOT_ID} .pmw-progress-bar {
          width: 100%;
          height: 6px;
          border-radius: 999px;
          background: #11141b;
          border: 1px solid #2a3142;
          overflow: hidden;
        }
        #${ROOT_ID} .pmw-progress-fill {
          height: 100%;
          width: 0%;
          background: linear-gradient(90deg, #ec4899, #22c55e);
          transition: width 0.2s ease;
        }
        #${ROOT_ID} .pmw-btn-row {
          display: grid;
          grid-template-columns: 1fr auto;
          gap: 6px;
        }
        #${ROOT_ID} .pmw-btn-primary {
          border: none;
          border-radius: 7px;
          padding: 8px 12px;
          font-weight: 700;
          font-size: 12px;
          color: #ffffff;
          background: #16a34a;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
        }
        #${ROOT_ID} .pmw-btn-primary.is-running { background: #dc2626; }
        #${ROOT_ID} .pmw-btn-primary:hover:not(:disabled) { filter: brightness(1.08); }
        #${ROOT_ID} .pmw-btn-primary:disabled { opacity: 0.45; cursor: not-allowed; }
        #${ROOT_ID} .pmw-log-box {
          height: 118px;
          overflow-y: auto;
          background: #101318;
          border: 1px solid #272d3a;
          border-radius: 6px;
          padding: 6px;
          font-size: 10px;
          color: #cbd5e1;
          line-height: 1.38;
        }
        #${ROOT_ID} .pmw-log-entry {
          padding: 2px 0;
          border-bottom: 1px dashed #232936;
          word-break: break-word;
        }
        #${ROOT_ID} .pmw-log-entry:last-child { border-bottom: none; }
        #${ROOT_ID} .pmw-footer {
          padding: 6px 10px;
          background: #14171d;
          border-top: 1px solid #2a303d;
          text-align: center;
          font-size: 10px;
          color: #94a3b8;
        }
      `;
      (document.head || document.documentElement).appendChild(st);
    }
  }

  let activeChar = { id: '', name: '' };
  let charState = defaultCharState();
  let isBusyAction = false;
  let relSearchText = '';
  let instanciaAtiva = null;
  let onFecharCallback = null;
  let mountToken = 0;
  let runToken = 0;

  function isMounted(expectedToken = mountToken) {
    return expectedToken === mountToken && Boolean(document.getElementById(ROOT_ID));
  }

  function addLog(message) {
    const time = new Date().toLocaleTimeString(getLang() === 'en' ? 'en-US' : 'pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
    charState.logs.unshift({ time, message: String(message || '') });
    if (charState.logs.length > 150) charState.logs = charState.logs.slice(0, 150);
    saveCharState(activeChar.id, charState);
    renderLogs();
  }

  function renderLogs() {
    const el = document.getElementById('pmw-log-box');
    if (!el) return;
    if (!charState.logs.length) {
      el.innerHTML = `<div style="color:#64748b;">${escapeHtml(t('Nenhuma atividade registrada ainda.', 'No activity logged yet.'))}</div>`;
      return;
    }
    el.innerHTML = charState.logs
      .map(entry => `<div class="pmw-log-entry"><span style="color:#f472b6;">[${escapeHtml(entry.time)}]</span> ${escapeHtml(entry.message)}</div>`)
      .join('');
  }

  function setStatus(message) {
    const el = document.getElementById('pmw-status');
    if (el) el.textContent = String(message || '');
  }

  function scrapeWeddingsFromDoc(doc, meta = {}) {
    if (!doc) return [];
    const candidates = Array.from(doc.querySelectorAll(
      'input[name*="btnWeddingDetails"], input[id*="btnWeddingDetails"], button[id*="btnWeddingDetails"], ' +
      'a[id*="btnWeddingDetails"], a[href*="btnWeddingDetails"], a[onclick*="btnWeddingDetails"]'
    ));
    const list = [];
    const selfId = activeChar.id && activeChar.id !== 'default' ? String(activeChar.id) : '';
    const selfNameNorm = normalizeText(activeChar.name || '');
    const pId = charState.partnerId ? String(charState.partnerId) : '';
    const pNameNorm = normalizeText(charState.partnerName || '');

    candidates.forEach((btn, idx) => {
      const key = btn.getAttribute('name') || btn.getAttribute('id') || btn.getAttribute('href') || `ctl${String(idx + 1).padStart(2, '0')}`;
      const row = btn.closest('tr');
      let label = '';
      let partnerId = '';
      let partnerName = '';
      let matchesSelf = false;
      if (row) {
        const cells = Array.from(row.querySelectorAll('td, th'))
          .map(c => String(c.textContent || '').replace(/\s+/g, ' ').trim())
          .filter(Boolean);
        label = cells.join(' — ');
        const rowNorm = normalizeText(label);
        if ((selfNameNorm && rowNorm.includes(selfNameNorm)) || (pNameNorm && rowNorm.includes(pNameNorm))) {
          matchesSelf = true;
        }
        for (const a of (row.querySelectorAll('a[href*="/Character/"]') || [])) {
          const href = a.getAttribute('href') || '';
          const m = href.match(/\/Character\/(\d+)(?:[/?#]|$)/i);
          const cid = m?.[1] ? String(m[1]) : '';
          if (!cid) continue;
          if (selfId && cid === selfId) {
            matchesSelf = true;
            continue;
          }
          if (pId && cid === pId) matchesSelf = true;
          if (!partnerId) {
            partnerId = cid;
            partnerName = String(a.textContent || '').replace(/\s+/g, ' ').trim();
          }
        }
      }
      if (!label) label = `${t('Casamento', 'Wedding')} #${idx + 1}`;
      if (meta.venueName) label = `${label} (${meta.venueName})`;
      list.push({
        key,
        label: label.slice(0, 110),
        partnerId,
        partnerName,
        venueUrl: meta.venueUrl || '',
        venueName: meta.venueName || '',
        matchesSelf
      });
    });

    if (!list.length) {
      const txtFind = doc.querySelector('input[name*="txtDetailsFindCharacterID"], input[id*="txtDetailsFindCharacterID"]');
      const btnFind = doc.querySelector('input[name*="btnDetailsFind"], input[id*="btnDetailsFind"], button[id*="btnDetailsFind"]');
      if (txtFind && btnFind) {
        list.push({
          key: '__DIRECT__',
          label: meta.venueName ? `${t('Casamento aberto', 'Open wedding')} (${meta.venueName})` : t('Casamento aberto (detalhes)', 'Open wedding (details)'),
          partnerId: '',
          partnerName: '',
          venueUrl: meta.venueUrl || '',
          venueName: meta.venueName || '',
          matchesSelf: true
        });
      }
    }
    return list;
  }

  function scrapeEngagedArrangementsFromDoc(doc, meta = {}) {
    if (!doc) return [];
    const results = [];
    const seenIds = new Set();
    const excludeId = activeChar.id && activeChar.id !== 'default' ? String(activeChar.id) : '';

    const arrangeBtns = Array.from(doc.querySelectorAll(
      'input[name*="btnArrangeWedding"], input[id*="btnArrangeWedding"], button[id*="btnArrangeWedding"], ' +
      'input[value*="Organizar cerim"], input[value*="Arrange wedding"], input[value*="Arrange ceremony"]'
    ));

    arrangeBtns.forEach(btn => {
      const container = btn.closest ? (btn.closest('tr, .box, li, p') || btn.parentElement) : btn.parentElement;
      if (!container || !container.querySelectorAll) return;
      for (const a of container.querySelectorAll('a[href*="/Character/"]')) {
        const href = a.getAttribute('href') || '';
        const m = href.match(/\/Character\/(\d+)(?:[/?#]|$)/i);
        const cid = m?.[1] ? String(m[1]) : '';
        if (!cid || (excludeId && cid === excludeId) || seenIds.has(cid)) continue;
        const name = String(a.textContent || '').replace(/\s+/g, ' ').trim();
        if (!name) continue;
        seenIds.add(cid);
        results.push({
          partnerId: cid,
          partnerName: name,
          venueUrl: meta.venueUrl || '',
          venueName: meta.venueName || ''
        });
      }
    });

    if (results.length) return results;

    const scope = doc.querySelector('#ctl00_cphLeftColumn, #ppm-content') || doc.body;
    if (!scope || !scope.querySelectorAll) return results;

    const boxTitleRe = /^(?:pessoas com quem voc[êe] pode se casar|people you can marry|marry)\b/i;
    for (const box of scope.querySelectorAll('.box, div')) {
      const h2 = box.querySelector ? box.querySelector('h2, h3') : null;
      if (!h2 || !boxTitleRe.test(String(h2.textContent || '').replace(/\s+/g, ' ').trim())) continue;
      for (const a of box.querySelectorAll('a[href*="/Character/"]')) {
        const href = a.getAttribute('href') || '';
        const m = href.match(/\/Character\/(\d+)(?:[/?#]|$)/i);
        const cid = m?.[1] ? String(m[1]) : '';
        if (!cid || (excludeId && cid === excludeId) || seenIds.has(cid)) continue;
        const name = String(a.textContent || '').replace(/\s+/g, ' ').trim();
        if (!name) continue;
        seenIds.add(cid);
        results.push({
          partnerId: cid,
          partnerName: name,
          venueUrl: meta.venueUrl || '',
          venueName: meta.venueName || ''
        });
      }
    }

    return results;
  }

  function isGenericMarriageUrl(url) {
    return /^\/World\/Popmundo\.aspx\/Locale\/MarriagePartners\/?$/i.test(String(url || '').trim());
  }

  function scrapePartnerFromFamilyDoc(doc, excludeCharId) {
    if (!doc) return { id: '', name: '', isEngaged: false };
    const scope = doc.querySelector('#ctl00_cphLeftColumn, #ppm-content') || doc.body;
    if (!scope || !scope.querySelectorAll) return { id: '', name: '', isEngaged: false };

    const sectionTitleRe = /^(?:c[ôo]njuges?|spouses?|partners?|noiv[oa]s?(?:\(as\))?|noivado|engaged|fianc[ée]e?s?)(?:\s*[:(]?\s*\d+\)?\s*)?:?$/i;
    const nextSectionRe = /^(?:pais|parents|irm[ãa]os|siblings|brothers\s+and\s+sisters|filhos?\(?as?\)?|children)(?:\s*[:(]?\s*\d+\)?\s*)?:?$/i;
    const boxes = Array.from(scope.querySelectorAll('.box, div, section'));
    let engagedMatch = null;
    let spouseFallback = null;

    for (const box of boxes) {
      const headers = Array.from(box.querySelectorAll('h2, h3, h4, h5, strong, b, th, dt, span')).filter(h => !h.closest?.('button, .pm-fam-tabs'));
      const spouseHdr = headers.find(h => sectionTitleRe.test(String(h.textContent || '').replace(/\s+/g, ' ').trim()));
      if (!spouseHdr) continue;

      const links = Array.from(box.querySelectorAll('a[href*="/Character/"]'));
      for (const a of links) {
        if (a.closest && a.closest('#ppm-sidemenu, nav, header, footer, h2')) continue;
        const href = a.getAttribute('href') || '';
        const m = href.match(/\/Character\/(\d+)(?:[/?#]|$)/i);
        const cid = m?.[1] ? String(m[1]) : '';
        if (!cid || (excludeCharId && cid === String(excludeCharId))) continue;
        const name = String(a.textContent || '').replace(/\s+/g, ' ').trim();
        if (!name) continue;

        // Confirma que este link pertence à seção Cônjuges/Spouses e não a Filhos/Pais abaixo
        if (typeof spouseHdr.compareDocumentPosition === 'function') {
          const afterSpouse = Boolean(spouseHdr.compareDocumentPosition(a) & 4);
          if (!afterSpouse) continue;
          const nextHdr = headers.find(h => h !== spouseHdr && nextSectionRe.test(String(h.textContent || '').replace(/\s+/g, ' ').trim()));
          if (nextHdr && (nextHdr.compareDocumentPosition(a) & 4)) continue;
        }

        const cardText = String((a.closest('tr, li, div, p') || a.parentElement || a).textContent || '').replace(/\s+/g, ' ').trim();
        const isEngaged = /\b(?:noiv[oa]s?(?:\(as\))?|engaged|fianc[ée]e?)\b/i.test(cardText);
        const info = { id: cid, name, isEngaged };
        if (isEngaged && !engagedMatch) engagedMatch = info;
        if (!spouseFallback) spouseFallback = info;
      }
      if (engagedMatch) return engagedMatch;
      if (spouseFallback) return spouseFallback;
    }

    return engagedMatch || spouseFallback || { id: '', name: '', isEngaged: false };
  }

  function scrapePartnerFromRelationsDoc(doc, excludeCharId) {
    if (!doc) return { id: '', name: '', isEngaged: false };
    const scope = doc.querySelector('#ctl00_cphLeftColumn, #ppm-content') || doc.body;
    if (!scope || !scope.querySelectorAll) return { id: '', name: '', isEngaged: false };
    for (const tr of scope.querySelectorAll('table tr, .box li')) {
      if (tr.querySelector && tr.querySelector('table')) continue;
      const txt = normalizeText(tr.textContent || '');
      if (!/\b(?:noiv[oa]|noivado|engaged|fianc[ée]e?|vai\s+(?:se\s+)?casar|wedding)\b/i.test(txt)) continue;
      const a = tr.querySelector ? tr.querySelector('a[href*="/Character/"]') : null;
      if (!a) continue;
      if (a.closest && a.closest('#ppm-sidemenu, nav, header, footer')) continue;
      const href = a.getAttribute('href') || '';
      const m = href.match(/\/Character\/(\d+)(?:[/?#]|$)/i);
      const cid = m?.[1] ? String(m[1]) : '';
      if (!cid || (excludeCharId && cid === String(excludeCharId))) continue;
      const name = String(a.textContent || '').replace(/\s+/g, ' ').trim();
      if (name) return { id: cid, name, isEngaged: /\b(?:noiv[oa]|noivado|engaged|fianc[ée]e?)\b/i.test(txt) };
    }
    return { id: '', name: '', isEngaged: false };
  }

  async function refreshPartnerFromFamily() {
    const arrOnDoc = scrapeEngagedArrangementsFromDoc(document, { venueUrl: detectMarriageUrlInCurrentPage() || '' });
    if (arrOnDoc.length) {
      charState.partnerId = arrOnDoc[0].partnerId;
      charState.partnerName = arrOnDoc[0].partnerName;
      charState.partnerEngaged = true;
      charState.hasUnarrangedEngagement = charState.weddings.length === 0;
      if (arrOnDoc[0].venueUrl) charState.courthouseUrl = arrOnDoc[0].venueUrl;
      saveCharState(activeChar.id, charState);
      renderStats();
      return;
    }

    const famOnDoc = scrapePartnerFromFamilyDoc(document, activeChar.id);
    if (famOnDoc && famOnDoc.name) {
      charState.partnerId = famOnDoc.id;
      charState.partnerName = famOnDoc.name;
      charState.partnerEngaged = Boolean(famOnDoc.isEngaged);
      saveCharState(activeChar.id, charState);
      renderStats();
      return;
    }

    if (!activeChar.id || activeChar.id === 'default') return;
    try {
      const { doc } = await fetchDoc(`/World/Popmundo.aspx/Character/Family/${activeChar.id}`);
      let partner = scrapePartnerFromFamilyDoc(doc, activeChar.id);
      if ((!partner || !partner.name)) {
        try {
          const { doc: relDoc } = await fetchDoc(`/World/Popmundo.aspx/Character/Relations/${activeChar.id}`);
          const relPartner = scrapePartnerFromRelationsDoc(relDoc, activeChar.id);
          if (relPartner && relPartner.name) partner = relPartner;
        } catch (_) {}
      }
      if (partner && partner.name) {
        charState.partnerId = partner.id;
        charState.partnerName = partner.name;
        charState.partnerEngaged = Boolean(partner.isEngaged);
        saveCharState(activeChar.id, charState);
        renderStats();
      }
    } catch (_) {}
  }

  function scrapeRelationsFromDoc(doc, excludeCharId) {
    if (!doc) return [];
    const scope = doc.querySelector('#ctl00_cphLeftColumn, #ppm-content') || doc.body;
    if (!scope) return [];

    const tableLinks = Array.from(scope.querySelectorAll('table a[href*="/Character/"]'));
    const allLinks = tableLinks.length ? tableLinks : Array.from(scope.querySelectorAll('a[href*="/Character/"]'));
    const map = new Map();
    const loc = getLang() === 'en' ? 'en' : 'pt-BR';

    for (const a of allLinks) {
      if (a.closest && a.closest('#ppm-sidemenu, #ctl00_cphRightColumn, .rightColumn, nav, header, footer')) continue;
      const href = a.getAttribute('href') || '';
      const m = href.match(/\/World\/Popmundo\.aspx\/Character\/(\d+)(?:[/?#]|$)/i) || href.match(/^\/?World\/Popmundo\.aspx\/Character\/(\d+)(?:[/?#]|$)/i);
      if (!m?.[1]) continue;
      const id = String(m[1]);
      if (excludeCharId && id === String(excludeCharId)) continue;
      const name = String(a.textContent || '').replace(/\s+/g, ' ').trim() || `ID ${id}`;
      if (!map.has(id)) {
        map.set(id, { id, name });
      }
    }

    const out = Array.from(map.values());
    out.sort((a, b) => a.name.localeCompare(b.name, loc, { sensitivity: 'base' }));
    return out;
  }

  function scrapeAlreadyListedCharacterIds(doc) {
    const ids = new Set();
    if (!doc) return ids;
    const scope = doc.querySelector('#ctl00_cphLeftColumn, #ppm-content');
    if (!scope) return ids;
    for (const a of scope.querySelectorAll('table a[href*="/Character/"]')) {
      if (a.closest && a.closest('[id*="repDetailsFindGuest"]')) continue;
      const href = a.getAttribute('href') || '';
      const m = href.match(/\/Character\/(\d+)(?:[/?#]|$)/i);
      if (m?.[1]) ids.add(String(m[1]));
    }
    return ids;
  }

  function findWeddingButtonInDoc(doc, weddingKey) {
    if (!doc) return null;
    const btns = Array.from(doc.querySelectorAll(
      'input[name*="btnWeddingDetails"], input[id*="btnWeddingDetails"], button[id*="btnWeddingDetails"], ' +
      'a[id*="btnWeddingDetails"], a[href*="btnWeddingDetails"], a[onclick*="btnWeddingDetails"]'
    ));
    if (!btns.length) return null;
    if (weddingKey) {
      const exact = btns.find(b =>
        b.getAttribute('name') === weddingKey ||
        b.getAttribute('id') === weddingKey ||
        b.getAttribute('href') === weddingKey
      );
      if (exact) return exact;
    }
    return btns[0];
  }

  function extractWeddingCandidatesAndPartnerFromDoc(doc) {
    const urls = [];
    let partner = null;
    if (!doc) return { urls, partner };
    const scope = doc.querySelector('#ctl00_cphLeftColumn, #ppm-content') || doc.body;
    if (!scope || !scope.querySelectorAll) return { urls, partner };

    const weddingCtxRe = /\b(?:casament|noiv|matrim|templo|prefeitura|tribunal|igreja|capela|wedding|marriage|marry|temple|courthouse|city hall|chapel)\b/i;

    for (const a of scope.querySelectorAll('a[href*="/Locale/"]')) {
      if (a.closest && a.closest('#ppm-sidemenu, nav, header, footer')) continue;
      const href = a.getAttribute('href') || '';
      const mMar = href.match(/\/Locale\/MarriagePartners\/(\d+)(?:[/?#]|$)/i);
      const ctxEl = a.closest ? (a.closest('tr, li, div, p') || a) : a;
      const ctxTxt = normalizeText(ctxEl.textContent || '');

      if (mMar?.[1]) {
        urls.push({ id: mMar[1], name: String(a.textContent || '').trim(), url: `${DEFAULT_MARRIAGE_PATH}/${mMar[1]}` });
      } else {
        const mLoc = href.match(/\/Locale\/(\d+)(?:[/?#]|$)/i);
        if (mLoc?.[1] && weddingCtxRe.test(ctxTxt)) {
          urls.push({ id: mLoc[1], name: String(a.textContent || '').trim(), url: `${DEFAULT_MARRIAGE_PATH}/${mLoc[1]}` });
        } else {
          continue;
        }
      }

      if (!partner && ctxEl.querySelectorAll) {
        for (const ca of ctxEl.querySelectorAll('a[href*="/Character/"]')) {
          const chref = ca.getAttribute('href') || '';
          const cm = chref.match(/\/Character\/(\d+)(?:[/?#]|$)/i);
          const cid = cm?.[1] ? String(cm[1]) : '';
          if (!cid || (activeChar.id && cid === String(activeChar.id))) continue;
          const cname = String(ca.textContent || '').replace(/\s+/g, ' ').trim();
          if (cname) {
            partner = { id: cid, name: cname };
            break;
          }
        }
      }
    }

    if (!partner) {
      const pFam = scrapePartnerFromFamilyDoc(doc, activeChar.id);
      if (pFam && pFam.name) partner = pFam;
    }
    return { urls, partner };
  }

  async function detectWeddingLocalesFromProfileAndCalendar(myToken = null) {
    const urls = [];
    const curLocM = (window.location.pathname || '').match(/\/Locale\/(\d+)(?:[/?#]|$)/i);
    if (curLocM?.[1]) {
      urls.push({ id: curLocM[1], name: '', url: `${DEFAULT_MARRIAGE_PATH}/${curLocM[1]}` });
    }

    // Verifica primeiro na página atual já carregada (ex: Perfil / Diário / Eventos)
    const curScan = extractWeddingCandidatesAndPartnerFromDoc(document);
    curScan.urls.forEach(u => urls.push(u));
    if (curScan.partner && curScan.partner.name && !charState.partnerName) {
      charState.partnerId = curScan.partner.id;
      charState.partnerName = curScan.partner.name;
      saveCharState(activeChar.id, charState);
      renderStats();
    }
    if (urls.length > 0 && curScan.urls.some(u => u.url)) {
      return urls;
    }

    const pagesToCheck = [];
    if (activeChar.id && activeChar.id !== 'default') {
      pagesToCheck.push(`/World/Popmundo.aspx/Character/Family/${activeChar.id}`);
    }
    pagesToCheck.push('/World/Popmundo.aspx/Character/Calendar');
    pagesToCheck.push('/World/Popmundo.aspx/Character/Events');
    pagesToCheck.push('/World/Popmundo.aspx/Character/Diary');

    for (const p of pagesToCheck) {
      if (myToken !== null && !isMounted(myToken)) break;
      try {
        const { doc } = await fetchDoc(p);
        const scan = extractWeddingCandidatesAndPartnerFromDoc(doc);
        if (scan.partner && scan.partner.name && !charState.partnerName) {
          charState.partnerId = scan.partner.id;
          charState.partnerName = scan.partner.name;
          saveCharState(activeChar.id, charState);
          renderStats();
        }
        if (scan.urls.length) {
          scan.urls.forEach(u => urls.push(u));
          break;
        }
      } catch (_) {}
    }
    return urls;
  }

  async function detectWeddingLocalesInCurrentCity(myToken = null) {
    const out = [];
    const seen = new Set();
    try {
      const { doc: cityDoc } = await fetchDoc('/World/Popmundo.aspx/City');
      if (myToken !== null && !isMounted(myToken)) return out;
      const ddl = cityDoc.querySelector('#ctl00_cphRightColumn_ctl01_ddlCities, select[id*="ddlCities"]');
      let cityId = ddl && ddl.value ? String(ddl.value).trim() : '';
      if (!cityId) {
        const cityLink = cityDoc.querySelector('#ppm-content a[href*="/World/Popmundo.aspx/City/"], #ctl00_cphLeftColumn a[href*="/World/Popmundo.aspx/City/"]');
        const cm = (cityLink?.getAttribute('href') || '').match(/\/City\/(?:Locales\/)?(\d+)(?:[/?#]|$)/i);
        if (cm?.[1]) cityId = cm[1];
      }
      if (!cityId) return out;

      const searchPath = `/World/Popmundo.aspx/City/Locales/${cityId}`;
      const { doc: firstCatDoc } = await fetchDoc(searchPath);
      if (myToken !== null && !isMounted(myToken)) return out;

      const courthouseCats = [];
      const otherCats = [];
      const firstTypeDropdown = firstCatDoc.querySelector('#ctl00_cphLeftColumn_ctl00_ddlLocaleType, select[id*="ddlLocaleType"]');
      if (firstTypeDropdown && firstTypeDropdown.options) {
        Array.from(firstTypeDropdown.options).forEach(opt => {
          const val = String(opt.value || '').trim();
          const txt = String(opt.textContent || opt.text || '');
          if (!val) return;
          if (/\b(?:tribunal|courthouse)\b/i.test(txt)) {
            if (!courthouseCats.includes(val)) courthouseCats.push(val);
          } else if (/\b(?:templo|igreja|capela|catedral|santu[áa]rio|prefeitura|temple|church|chapel|cathedral|city\s*hall|wedding)\b/i.test(txt)) {
            if (!otherCats.includes(val)) otherCats.push(val);
          }
        });
      }
      if (!courthouseCats.length && !otherCats.length) {
        otherCats.push('60', '10');
      }
      const cats = [
        ...courthouseCats.map(id => ({ id, isCourthouse: true })),
        ...otherCats.map(id => ({ id, isCourthouse: false }))
      ];

      for (let i = 0; i < cats.length; i++) {
        if (myToken !== null && !isMounted(myToken)) break;
        const catObj = cats[i];
        try {
          const doc = i === 0 ? firstCatDoc : (await fetchDoc(searchPath)).doc;
          const form = doc.querySelector('form');
          const typeDropdown = doc.querySelector('#ctl00_cphLeftColumn_ctl00_ddlLocaleType, select[id*="ddlLocaleType"]');
          const findBtn = doc.querySelector('#ctl00_cphLeftColumn_ctl00_btnFind, input[id*="btnFind"], button[id*="btnFind"]');
          if (!form || !typeDropdown || !findBtn) continue;

          typeDropdown.value = String(catObj.id);
          const body = serializeAspNetForm(doc, form, findBtn);
          const postRes = await fetchDoc(formActionUrl(form, searchPath), { method: 'POST', body });
          const links = Array.from(postRes.doc.querySelectorAll('#ppm-content table a[href*="/Locale/"], #ctl00_cphLeftColumn table a[href*="/Locale/"]'));
          for (const a of links) {
            const href = a.getAttribute('href') || '';
            const m = href.match(/\/Locale\/(\d+)(?:[/?#]|$)/i);
            if (!m?.[1]) continue;
            const locId = String(m[1]);
            if (seen.has(locId)) continue;
            seen.add(locId);
            const locName = String(a.textContent || '').replace(/\s+/g, ' ').trim() || `Locale #${locId}`;
            out.push({
              id: locId,
              name: locName,
              isCourthouse: catObj.isCourthouse,
              localeUrl: `/World/Popmundo.aspx/Locale/${locId}`,
              url: `${DEFAULT_MARRIAGE_PATH}/${locId}`
            });
          }
        } catch (_) {}
      }
    } catch (_) {}
    return out;
  }

  async function resolverMarriageUrlSeguraDoCandidato(c) {
    if (!c) return '';
    if (c.isCourthouse) return c.url;
    if (!c.localeUrl) return c.url;
    try {
      const { doc } = await fetchDoc(c.localeUrl);
      const linkMar = doc.querySelector('#ppm-sidemenu a[href*="/Locale/MarriagePartners/"], a[href*="/Locale/MarriagePartners/"]');
      const href = linkMar?.getAttribute('href') || '';
      if (href) {
        return new URL(href, window.location.origin).pathname;
      }
    } catch (_) {}
    return '';
  }

  async function fetchWeddingsList({ allowAutoDiscoveryFallback = false, myToken = null } = {}) {
    const rawIn = document.getElementById('pmw-url-input')?.value || charState.marriageUrl;
    let targetUrl = normalizeMarriageUrl(rawIn);
    charState.marriageUrl = targetUrl;

    const isGenericUrl = isGenericMarriageUrl(targetUrl);
    let weddings = [];
    let arrangements = [];
    let lastDoc = null;
    let lastUrl = targetUrl;

    const absorverArranjos = (listaArr) => {
      if (Array.isArray(listaArr) && listaArr.length) {
        arrangements.push(...listaArr);
      }
    };

    if (!isGenericUrl) {
      try {
        const firstRes = await fetchDoc(targetUrl);
        weddings = scrapeWeddingsFromDoc(firstRes.doc, { venueUrl: targetUrl });
        absorverArranjos(scrapeEngagedArrangementsFromDoc(firstRes.doc, { venueUrl: targetUrl }));
        lastDoc = firstRes.doc;
        lastUrl = firstRes.url;
      } catch (err) {
        if (!allowAutoDiscoveryFallback) throw err;
      }
    }

    if (!weddings.length && (isGenericUrl || allowAutoDiscoveryFallback)) {
      if (myToken !== null && !isMounted(myToken)) return { weddings: [], doc: null, url: targetUrl };
      setStatus(t('Procurando local de casamento...', 'Searching for marriage venue...'));
      const candidates = [];
      const seenVenue = new Set();
      const pushCand = (c) => {
        if (!c || !c.url || seenVenue.has(c.url)) return;
        seenVenue.add(c.url);
        candidates.push(c);
      };

      const curSideMar = document.querySelector('#ppm-sidemenu a[href*="/Locale/MarriagePartners/"]');
      if (curSideMar) {
        const mSide = String(curSideMar.getAttribute('href') || '').match(/\/Locale\/MarriagePartners\/(\d+)/i);
        if (mSide?.[1]) {
          pushCand({
            id: mSide[1],
            name: '',
            isCourthouse: true,
            url: `${DEFAULT_MARRIAGE_PATH}/${mSide[1]}`
          });
        }
      }

      const profCands = await detectWeddingLocalesFromProfileAndCalendar(myToken);
      profCands.forEach(c => pushCand({ ...c, isCourthouse: false }));

      // Só consulta os locais da cidade se ainda não achou pelos atalhos diretos
      let discovered = [];
      for (let i = 0; i < candidates.length; i++) {
        if (myToken !== null && !isMounted(myToken)) break;
        const c = candidates[i];
        setStatus(t(`Verificando local (${i + 1}/${candidates.length})...`, `Checking venue (${i + 1}/${candidates.length})...`));
        try {
          const urlSegura = c.isCourthouse ? c.url : await resolverMarriageUrlSeguraDoCandidato(c);
          if (!urlSegura) continue;
          const r = await fetchDoc(urlSegura);
          const found = scrapeWeddingsFromDoc(r.doc, { venueUrl: urlSegura, venueName: c.name });
          absorverArranjos(scrapeEngagedArrangementsFromDoc(r.doc, { venueUrl: urlSegura, venueName: c.name }));
          if (found.length) {
            discovered.push(...found);
            lastDoc = r.doc;
            lastUrl = r.url;
            if (found.some(w => w.matchesSelf)) break;
          }
        } catch (_) {}
      }

      if (!discovered.length && !arrangements.length && (myToken === null || isMounted(myToken))) {
        setStatus(t('Buscando Tribunal de Justiça na cidade...', 'Scanning Courthouses in city...'));
        const cityCands = await detectWeddingLocalesInCurrentCity(myToken);
        const freshCands = cityCands.filter(c => !seenVenue.has(c.url));
        for (let i = 0; i < freshCands.length; i++) {
          if (myToken !== null && !isMounted(myToken)) break;
          const c = freshCands[i];
          setStatus(t(`Verificando locais (${i + 1}/${freshCands.length}): ${c.name}...`, `Checking locales (${i + 1}/${freshCands.length}): ${c.name}...`));
          try {
            const urlSegura = await resolverMarriageUrlSeguraDoCandidato(c);
            if (!urlSegura) continue;
            const r = await fetchDoc(urlSegura);
            const found = scrapeWeddingsFromDoc(r.doc, { venueUrl: urlSegura, venueName: c.name });
            absorverArranjos(scrapeEngagedArrangementsFromDoc(r.doc, { venueUrl: urlSegura, venueName: c.name }));
            if (found.length) {
              discovered.push(...found);
              lastDoc = r.doc;
              lastUrl = r.url;
              if (found.some(w => w.matchesSelf)) break;
            } else if (arrangements.length > 0 && c.isCourthouse) {
              break;
            }
          } catch (_) {}
        }
      }

      if (discovered.length) {
        discovered.sort((a, b) => (b.matchesSelf ? 1 : 0) - (a.matchesSelf ? 1 : 0));
        weddings = discovered;
      }
    }

    if (myToken !== null && !isMounted(myToken)) return { weddings, arrangements, doc: lastDoc, url: lastUrl };

    charState.weddings = weddings;
    if (weddings.length) {
      charState.hasUnarrangedEngagement = false;
      if (!weddings.some(w => w.key === charState.selectedWeddingKey && (!w.venueUrl || w.venueUrl === charState.marriageUrl))) {
        const preferred = weddings.find(w => w.matchesSelf) || weddings[0];
        charState.selectedWeddingKey = preferred.key;
        if (preferred.venueUrl) charState.marriageUrl = preferred.venueUrl;
      }
    } else {
      charState.selectedWeddingKey = '';
      if (arrangements.length) {
        charState.hasUnarrangedEngagement = true;
        charState.partnerEngaged = true;
        charState.partnerId = arrangements[0].partnerId || charState.partnerId;
        charState.partnerName = arrangements[0].partnerName || charState.partnerName;
        if (arrangements[0].venueUrl) {
          charState.courthouseUrl = arrangements[0].venueUrl;
          charState.marriageUrl = arrangements[0].venueUrl;
        }
      } else {
        charState.hasUnarrangedEngagement = false;
      }
    }
    const chosenW = weddings.find(w => w.key === charState.selectedWeddingKey) || weddings[0];
    if (chosenW) {
      if (chosenW.venueUrl) charState.marriageUrl = chosenW.venueUrl;
      if (chosenW.partnerName) {
        charState.partnerId = chosenW.partnerId || '';
        charState.partnerName = chosenW.partnerName;
      }
    }
    saveCharState(activeChar.id, charState);
    renderWeddings();
    renderStats();
    return { weddings, arrangements, doc: lastDoc, url: lastUrl };
  }

  async function openWeddingDetails(marriageUrl, weddingKey) {
    const { doc: pageDoc, url: pageUrl } = await fetchDoc(marriageUrl);
    if (weddingKey === '__DIRECT__') {
      const txtDirect = pageDoc.querySelector('input[name*="txtDetailsFindCharacterID"], input[id*="txtDetailsFindCharacterID"]');
      const btnDirect = pageDoc.querySelector('input[name*="btnDetailsFind"], input[id*="btnDetailsFind"], button[id*="btnDetailsFind"]');
      if (txtDirect && btnDirect) {
        return { doc: pageDoc, url: pageUrl, listedIds: scrapeAlreadyListedCharacterIds(pageDoc) };
      }
    }
    const form = pageDoc.querySelector('form');
    const btn = findWeddingButtonInDoc(pageDoc, weddingKey);
    if (!form || !btn) {
      throw new Error(t(
        'Nenhum casamento encontrado nesta tela/URL. Abra o local do casamento no Popmundo ou informe o link/ID do local.',
        'No wedding found at this URL. Open the marriage venue in Popmundo or enter the venue link/ID.'
      ));
    }
    const body = serializeAspNetForm(pageDoc, form, btn);
    const actionUrl = formActionUrl(form, pageUrl);
    const res = await fetchDoc(actionUrl, { method: 'POST', body });
    const txtFind = res.doc.querySelector('input[name*="txtDetailsFindCharacterID"], input[id*="txtDetailsFindCharacterID"]');
    const btnFind = res.doc.querySelector('input[name*="btnDetailsFind"], input[id*="btnDetailsFind"], button[id*="btnDetailsFind"]');
    if (!txtFind || !btnFind) {
      const notif = extractNotifications(res.doc);
      throw new Error(notif.error || t(
        'Tela de detalhes do casamento não abriu o campo de convite.',
        'Wedding details did not show the guest invite form.'
      ));
    }
    const listedIds = scrapeAlreadyListedCharacterIds(res.doc);
    return { doc: res.doc, url: res.url, listedIds };
  }

  function mergeRelationsIntoState(newRels, { source = 'self', selectAdded = true } = {}) {
    const loc = getLang() === 'en' ? 'en' : 'pt-BR';
    const existingById = new Map();
    const hadAnyBefore = charState.relations.length > 0;
    const prevSelected = new Set(charState.selectedRelIds || []);

    if (source === 'self') {
      // Preserva contatos da(o) noiva(o)/importados e atualiza os do próprio personagem
      for (const r of (charState.relations || [])) {
        if (r && r.source && r.source !== 'self') {
          existingById.set(String(r.id), { ...r });
        }
      }
    } else {
      for (const r of (charState.relations || [])) {
        if (r && r.id) existingById.set(String(r.id), { ...r });
      }
    }

    let addedCount = 0;
    for (const r of (newRels || [])) {
      if (!r || !r.id) continue;
      const id = String(r.id);
      if (activeChar.id && id === String(activeChar.id)) continue;
      if (charState.partnerId && id === String(charState.partnerId)) continue;
      if (!existingById.has(id)) {
        addedCount += 1;
        existingById.set(id, { id, name: String(r.name || `ID ${id}`), source });
        if (selectAdded) prevSelected.add(id);
      } else {
        const cur = existingById.get(id);
        if (r.name && /^ID\s+\d+$/.test(cur.name)) cur.name = String(r.name);
        if (!cur.source) cur.source = source;
      }
    }

    const merged = Array.from(existingById.values());
    merged.sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), loc, { sensitivity: 'base' }));
    charState.relations = merged;

    if (!hadAnyBefore && source === 'self') {
      charState.selectedRelIds = merged.map(r => r.id);
    } else {
      const validSet = new Set(merged.map(r => r.id));
      charState.selectedRelIds = Array.from(prevSelected).filter(id => validSet.has(id));
    }
    saveCharState(activeChar.id, charState);
    renderRelations();
    renderStats();
    return { total: merged.length, added: addedCount };
  }

  async function loadRelationsFromAccount() {
    const relPath = activeChar.id && activeChar.id !== 'default'
      ? `/World/Popmundo.aspx/Character/Relations/${activeChar.id}`
      : '/World/Popmundo.aspx/Character/Relations/';
    const { doc } = await fetchDoc(relPath);
    const rels = scrapeRelationsFromDoc(doc, activeChar.id).map(r => ({ ...r, source: 'self' }));
    mergeRelationsIntoState(rels, { source: 'self', selectAdded: true });
    return rels;
  }

  function findCharacterSwitchControls(doc) {
    if (!doc) return null;
    const ddl = doc.querySelector("select[id$='_ucCharacterBar_ddlCurrentCharacter'], select[id*='ddlCurrentCharacter']");
    if (!ddl) return null;
    const btn = doc.querySelector("input[id*='btnChangeCharacter'], button[id*='btnChangeCharacter'], input[name*='btnChangeCharacter']") ||
      (ddl.name ? doc.querySelector(`input[name="${ddl.name.replace(/ddlCurrentCharacter$/, 'btnChangeCharacter')}"]`) : null);
    return { ddl, btn, form: doc.querySelector('form') };
  }

  async function postCharacterSwitch(doc, pageUrl, targetGuid) {
    const ctrl = findCharacterSwitchControls(doc);
    if (!ctrl || !ctrl.form || !ctrl.ddl) {
      throw new Error(t('Caixa de troca de personagem não encontrada.', 'Character switch dropdown not found.'));
    }
    ctrl.ddl.value = String(targetGuid);
    const btnOrName = ctrl.btn || {
      getAttribute: (k) => (k === 'name' && ctrl.ddl.name ? ctrl.ddl.name.replace(/ddlCurrentCharacter$/, 'btnChangeCharacter') : null),
      value: 'Change'
    };
    const body = serializeAspNetForm(doc, ctrl.form, btnOrName);
    return fetchDoc(formActionUrl(ctrl.form, pageUrl), { method: 'POST', body });
  }

  async function loadPartnerRelations() {
    if (!charState.partnerId && !charState.partnerName) {
      await refreshPartnerFromFamily();
    }
    const partnerName = charState.partnerName || '';
    const partnerId = charState.partnerId || '';
    if (!partnerId && !partnerName) {
      throw new Error(t(
        'Noivo(a) não detectado(a). Busque o casamento primeiro ou use "Importar IDs".',
        'Fiancé(e) not detected yet. Fetch the wedding first or use "Import IDs".'
      ));
    }

    // 1. Verifica se a(o) noiva(o) pertence à MESMA conta via dropdown de personagens
    try {
      const charPageRes = await fetchDoc('/World/Popmundo.aspx/Character');
      const ctrl = findCharacterSwitchControls(charPageRes.doc);
      if (ctrl && ctrl.ddl && ctrl.ddl.options) {
        const opts = Array.from(ctrl.ddl.options || []);
        const origGuid = String(ctrl.ddl.value || '');
        const pNorm = normalizeText(partnerName);
        const targetOpt = opts.find(o => pNorm && normalizeText(o.text || o.textContent || '') === pNorm);
        if (targetOpt && targetOpt.value && String(targetOpt.value) !== origGuid) {
          const targetGuid = String(targetOpt.value);
          setStatus(t(
            `Trocando temporariamente para ${partnerName} (aguarde sem navegar)...`,
            `Temporarily switching to ${partnerName} (please wait)...`
          ));
          let rels = [];
          try {
            await postCharacterSwitch(charPageRes.doc, charPageRes.url, targetGuid);
            const relUrl = partnerId ? `/World/Popmundo.aspx/Character/Relations/${partnerId}` : '/World/Popmundo.aspx/Character/Relations/';
            const relRes = await fetchDoc(relUrl);
            rels = scrapeRelationsFromDoc(relRes.doc, partnerId || activeChar.id).map(r => ({ ...r, source: 'partner' }));
          } finally {
            setStatus(t(`Voltando para ${activeChar.name || 'seu personagem'}...`, `Returning to ${activeChar.name || 'your character'}...`));
            const curDocRes = await fetchDoc('/World/Popmundo.aspx/Character');
            const backCtrl = findCharacterSwitchControls(curDocRes.doc);
            if (backCtrl && backCtrl.ddl && String(backCtrl.ddl.value || '') !== origGuid) {
              await postCharacterSwitch(curDocRes.doc, curDocRes.url, origGuid);
            }
          }
          const mergedInfo = mergeRelationsIntoState(rels, { source: 'partner', selectAdded: true });
          return { count: rels.length, added: mergedInfo.added, mode: 'same-account' };
        }
      }
    } catch (_) {}

    // 2. Se for de outra conta, tenta leitura direta se o Popmundo permitir; senão orienta uso de Copiar/Importar IDs
    if (partnerId) {
      const directRes = await fetchDoc(`/World/Popmundo.aspx/Character/Relations/${partnerId}`);
      const detectedOwner = extractCharacterFromDoc(directRes.doc);
      const h2Title = normalizeText(directRes.doc.querySelector('#ctl00_cphLeftColumn h1, #ppm-content h1, #ppm-content h2')?.textContent || '');
      const sameAccountRedirect = detectedOwner.id && String(detectedOwner.id) === String(activeChar.id) &&
        (!partnerName || !h2Title.includes(normalizeText(partnerName)));
      const directNotif = extractNotifications(directRes.doc);
      const rawRels = (!sameAccountRedirect && !directNotif.error)
        ? scrapeRelationsFromDoc(directRes.doc, partnerId)
        : [];
      if (rawRels.length) {
        const rels = rawRels.map(r => ({ ...r, source: 'partner' }));
        const mergedInfo = mergeRelationsIntoState(rels, { source: 'partner', selectAdded: true });
        return { count: rels.length, added: mergedInfo.added, mode: 'direct' };
      }
    }

    throw new Error(t(
      `A lista de ${partnerName || 'noiva(o)'} é privada (outra conta). Peça para ela(e) clicar em "Copiar lista" e cole em "Importar IDs".`,
      `${partnerName || 'Partner'}'s relations list is private (another account). Have them click "Copy list" and paste it in "Import IDs".`
    ));
  }

  function parseImportedRelationsText(rawText) {
    const lines = String(rawText || '').split(/\r?\n/);
    const out = [];
    const seen = new Set();

    for (const line of lines) {
      const clean = String(line || '').trim();
      if (!clean) continue;

      // Suporta "Nome | 12345" ou "Nome - 12345" ou URL "/Character/12345" ou vários IDs separados por vírgula/espaço
      const pipeM = clean.match(/^(.+?)\s*[|\t]\s*(\d+)\s*$/);
      if (pipeM) {
        const id = pipeM[2];
        if (!seen.has(id)) {
          seen.add(id);
          out.push({ id, name: pipeM[1].trim() || `ID ${id}`, source: 'partner' });
        }
        continue;
      }
      const dashM = clean.match(/^(.+?)\s+[-–]\s+(\d+)\s*$/);
      if (dashM && !/^\d+$/.test(dashM[1].trim())) {
        const id = dashM[2];
        if (!seen.has(id)) {
          seen.add(id);
          out.push({ id, name: dashM[1].trim() || `ID ${id}`, source: 'partner' });
        }
        continue;
      }
      const urlM = clean.match(/\/Character\/(\d+)(?:[/?#]|$)/i);
      if (urlM) {
        const id = urlM[1];
        if (!seen.has(id)) {
          seen.add(id);
          out.push({ id, name: `${t('Convidado', 'Guest')} #${id}`, source: 'partner' });
        }
        continue;
      }
      const idsInLine = clean.match(/\b\d{4,10}\b/g);
      if (idsInLine) {
        for (const id of idsInLine) {
          if (!seen.has(id)) {
            seen.add(id);
            out.push({ id, name: `${t('Convidado', 'Guest')} #${id}`, source: 'partner' });
          }
        }
      }
    }
    return out;
  }

  function renderWeddings() {
    const urlInput = document.getElementById('pmw-url-input');
    const sel = document.getElementById('pmw-wedding-select');
    const summary = document.getElementById('pmw-venue-summary');
    if (urlInput && urlInput.value !== charState.marriageUrl && document.activeElement !== urlInput) {
      urlInput.value = charState.marriageUrl;
    }
    if (sel) {
      sel.innerHTML = '';
      if (!charState.weddings.length) {
        const opt = document.createElement('option');
        opt.value = '';
        opt.textContent = t('— Clique em Buscar para listar —', '— Click Fetch to list —');
        sel.appendChild(opt);
      } else {
        for (const w of charState.weddings) {
          const opt = document.createElement('option');
          opt.value = w.key;
          opt.textContent = w.label;
          sel.appendChild(opt);
        }
        sel.value = charState.selectedWeddingKey || charState.weddings[0].key;
      }
      sel.disabled = Boolean(charState.isRunning || isBusyAction || !charState.weddings.length);
    }
    if (summary) {
      summary.textContent = charState.weddings.length
        ? `${charState.weddings.length} ${t(charState.weddings.length === 1 ? 'casamento' : 'casamentos', charState.weddings.length === 1 ? 'wedding' : 'weddings')}`
        : t('Configurar', 'Configure');
    }
  }

  function renderRelations() {
    const listEl = document.getElementById('pmw-rel-list');
    const summaryEl = document.getElementById('pmw-rels-summary');
    const total = charState.relations.length;
    const selectedSet = new Set(charState.selectedRelIds || []);
    const sentSet = new Set(charState.sentIds || []);
    const skipSet = new Set(charState.skippedIds || []);

    if (summaryEl) {
      summaryEl.textContent = `${selectedSet.size}/${total}`;
    }
    if (!listEl) return;

    if (!total) {
      listEl.innerHTML = `<div style="color:#64748b;padding:6px;text-align:center;font-size:10.5px;">${escapeHtml(t('Clique em "Carregar lista" para buscar seus relacionamentos.', 'Click "Load list" to fetch your relations.'))}</div>`;
      return;
    }

    const q = normalizeText(relSearchText);
    const filtered = charState.relations.filter(r => {
      if (!q) return true;
      return normalizeText(r.name).includes(q) || String(r.id).includes(q);
    });

    if (!filtered.length) {
      listEl.innerHTML = `<div style="color:#64748b;padding:6px;text-align:center;font-size:10.5px;">${escapeHtml(t('Nenhum resultado para o filtro.', 'No matches for filter.'))}</div>`;
      return;
    }

    listEl.innerHTML = filtered.map(r => {
      const checked = selectedSet.has(r.id) ? 'checked' : '';
      const disabled = (charState.isRunning || isBusyAction) ? 'disabled' : '';
      let tag = '';
      if (sentSet.has(r.id)) {
        tag = `<span class="pmw-rel-tag is-sent">${escapeHtml(t('Enviado', 'Sent'))}</span>`;
      } else if (skipSet.has(r.id)) {
        tag = `<span class="pmw-rel-tag is-skip">${escapeHtml(t('Pulado', 'Skipped'))}</span>`;
      } else if (r.source === 'partner') {
        tag = `<span class="pmw-rel-tag is-partner" title="${escapeHtml(t('Da lista da(o) noiva(o)', 'From fiancé(e) list'))}">💍</span>`;
      }
      return `
        <label class="pmw-rel-item" title="${escapeHtml(`${r.name} (#${r.id})`)}">
          <input type="checkbox" value="${escapeHtml(r.id)}" ${checked} ${disabled}>
          <span class="pmw-rel-name">${escapeHtml(r.name)} <small style="color:#64748b;">#${escapeHtml(r.id)}</small></span>
          ${tag}
        </label>
      `;
    }).join('');

    listEl.querySelectorAll('input[type="checkbox"]').forEach(cb => {
      cb.addEventListener('change', () => {
        const next = new Set(charState.selectedRelIds || []);
        if (cb.checked) next.add(cb.value);
        else next.delete(cb.value);
        charState.selectedRelIds = Array.from(next);
        saveCharState(activeChar.id, charState);
        renderStats();
        const sEl = document.getElementById('pmw-rels-summary');
        if (sEl) sEl.textContent = `${charState.selectedRelIds.length}/${charState.relations.length}`;
      });
    });
  }

  function renderStats() {
    const charEl = document.getElementById('pmw-stat-char');
    const partnerEl = document.getElementById('pmw-stat-partner');
    const relsEl = document.getElementById('pmw-stat-rels');
    const sentEl = document.getElementById('pmw-stat-sent');
    const progFill = document.getElementById('pmw-progress-fill');
    const startBtn = document.getElementById('pmw-start-btn');

    const charDisplay = activeChar.name || (activeChar.id ? `#${activeChar.id}` : '—');
    if (charEl) {
      charEl.textContent = charDisplay;
      charEl.title = charDisplay;
    }
    const partnerDisplay = charState.partnerName || t('Não detectado', 'Not detected');
    if (partnerEl) {
      partnerEl.textContent = partnerDisplay;
      partnerEl.title = partnerDisplay;
      partnerEl.style.color = charState.partnerName ? '#fbcfe8' : '#94a3b8';
    }
    if (relsEl) relsEl.textContent = `${(charState.selectedRelIds || []).length} / ${(charState.relations || []).length}`;
    if (sentEl) {
      const s = charState.stats || {};
      const sentN = Number(s.sent || 0);
      const skipN = Number(s.skipped || 0);
      const errN = Number(s.errors || 0);
      sentEl.innerHTML = `
        <span class="pmw-pill is-sent" title="${escapeHtml(t('Convites enviados com sucesso', 'Invites sent successfully'))}"><i class="fa-solid fa-check"></i><span>${escapeHtml(t('Enviados', 'Sent'))}: ${sentN}</span></span>
        <span class="pmw-pill is-skip" title="${escapeHtml(t('Já convidados ou indisponíveis', 'Already invited or unavailable'))}"><i class="fa-solid fa-forward-step"></i><span>${escapeHtml(t('Pulados', 'Skipped'))}: ${skipN}</span></span>
        <span class="pmw-pill is-err" title="${escapeHtml(t('Erros ao convidar', 'Invite errors'))}"><i class="fa-solid fa-triangle-exclamation"></i><span>${escapeHtml(t('Erros', 'Errors'))}: ${errN}</span></span>
      `;
    }

    const selected = (charState.selectedRelIds || []).length;
    const processed = new Set([...(charState.sentIds || []), ...(charState.skippedIds || [])]);
    const doneSelected = (charState.selectedRelIds || []).filter(id => processed.has(id)).length;
    if (progFill) {
      const pct = selected > 0 ? Math.min(100, Math.round((doneSelected / selected) * 100)) : 0;
      progFill.style.width = `${pct}%`;
    }

    if (startBtn) {
      startBtn.classList.toggle('is-running', !!charState.isRunning);
      startBtn.disabled = Boolean(isBusyAction && !charState.isRunning);
      startBtn.innerHTML = charState.isRunning
        ? `<i class="fa-solid fa-stop"></i><span>${escapeHtml(t('Parar', 'Stop'))}</span>`
        : `<i class="fa-solid fa-paper-plane"></i><span>${escapeHtml(t('Iniciar envios', 'Start invites'))}</span>`;
    }

    const unscheduledBanner = document.getElementById('pmw-unscheduled-banner');
    if (unscheduledBanner) {
      const hasScheduled = Array.isArray(charState.weddings) && charState.weddings.length > 0;
      const showUnscheduled = !hasScheduled && (charState.hasUnarrangedEngagement || charState.partnerEngaged) && Boolean(charState.partnerName);
      if (showUnscheduled) {
        const linkOpen = charState.courthouseUrl
          ? `<a href="${escapeHtml(charState.courthouseUrl)}">${escapeHtml(t('Abrir Questões de casamento ↗', 'Open Marriage matters ↗'))}</a>`
          : '';
        unscheduledBanner.innerHTML = `
          <div>💍 ${escapeHtml(t(
            `O casamento com ${charState.partnerName} ainda não está marcado! Organize a cerimônia com data e local no Tribunal de Justiça antes de enviar convites.`,
            `Your wedding with ${charState.partnerName} is not scheduled yet! Arrange the ceremony date & venue at the Courthouse before sending invites.`
          ))}</div>
          ${linkOpen}
        `;
        unscheduledBanner.style.display = 'flex';
      } else {
        unscheduledBanner.style.display = 'none';
        unscheduledBanner.innerHTML = '';
      }
    }

    ['pmw-url-input', 'pmw-fetch-weddings', 'pmw-load-rels', 'pmw-load-partner', 'pmw-copy-rels', 'pmw-import-toggle', 'pmw-import-add', 'pmw-rel-all', 'pmw-rel-pending', 'pmw-rel-none', 'pmw-reset-btn'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.disabled = Boolean(charState.isRunning || isBusyAction);
    });
  }

  function applyTexts() {
    const root = document.getElementById(ROOT_ID);
    if (!root) return;
    const setText = (sel, txt) => {
      const el = root.querySelector(sel);
      if (el) el.textContent = txt;
    };
    const setTitle = (sel, txt) => {
      const el = root.querySelector(sel);
      if (el) el.title = txt;
    };

    setText('.pmw-title-text', t('Char - Convidador de Casamentos', 'Char - Wedding Inviter'));
    setTitle('#pmw-close-btn', t('Fechar módulo', 'Close module'));
    setTitle('#pmw-min-btn', t('Minimizar / Expandir', 'Minimize / Expand'));
    setText('[data-i18n="lbl-char"]', t('Personagem', 'Character'));
    setText('[data-i18n="lbl-partner"]', t('Vai casar com', 'Marrying'));
    setText('[data-i18n="lbl-rels"]', t('Selecionados', 'Selected'));
    setText('[data-i18n="lbl-venue"]', t('Local e Casamento', 'Venue & Wedding'));
    setText('[data-i18n="lbl-url"]', t('URL ou ID do local:', 'Venue URL or ID:'));
    setText('#pmw-fetch-weddings', t('Buscar', 'Fetch'));
    setText('[data-i18n="lbl-wedding"]', t('Casamento:', 'Wedding:'));
    setText('[data-i18n="lbl-rel-list"]', t('Lista de Relacionamentos', 'Relations List'));
    setText('#pmw-load-rels', t('Carregar lista', 'Load list'));
    setText('#pmw-load-partner', t('💍 Da(o) noiva(o)', '💍 Fiancé(e) list'));
    setText('#pmw-copy-rels', t('📋 Copiar', '📋 Copy'));
    setText('#pmw-import-toggle', t('📥 Importar IDs', '📥 Import IDs'));
    setText('#pmw-import-add', t('Adicionar à lista', 'Add to list'));
    setText('#pmw-import-cancel', t('Fechar', 'Close'));
    setTitle('#pmw-load-partner', t('Carregar lista de relacionamentos da(o) noiva(o)', 'Load fiancé(e) relations list'));
    setTitle('#pmw-copy-rels', t('Copiar relacionamentos como "Nome | ID" para enviar a outra conta', 'Copy relations as "Name | ID" to share with another account'));
    setTitle('#pmw-import-toggle', t('Colar Nomes | IDs para convidar', 'Paste Names | IDs to invite'));
    const compactNotifEl = document.getElementById(NOTIF_COMPACT_ID);
    if (compactNotifEl) {
      const cnt = Number(compactNotifEl.getAttribute('data-count') || '1') || 1;
      compactNotifEl.textContent = formatCompactInviteNotifText(cnt);
    }
    const importIn = document.getElementById('pmw-import-text');
    if (importIn) {
      importIn.placeholder = t(
        'Cole aqui: "Nome | ID", links ou IDs (um por linha)...',
        'Paste here: "Name | ID", links or IDs (one per line)...'
      );
    }
    setText('#pmw-rel-all', t('Todos', 'All'));
    setText('#pmw-rel-pending', t('Pendentes', 'Pending'));
    setText('#pmw-rel-none', t('Nenhum', 'None'));
    setText('#pmw-reset-btn', t('Limpar status', 'Reset status'));
    setText('[data-i18n="lbl-log"]', t('Registro de envios', 'Invite log'));
    setText('#pmw-clear-log', t('Limpar', 'Clear'));
    setText('.pmw-footer', t('Criado por Arcilio', 'Created by Arcilio'));

    const searchIn = document.getElementById('pmw-rel-search');
    if (searchIn) searchIn.placeholder = t('Filtrar por nome ou ID...', 'Filter by name or ID...');
    const urlIn = document.getElementById('pmw-url-input');
    if (urlIn) urlIn.placeholder = DEFAULT_MARRIAGE_PATH;

    const statusEl = document.getElementById('pmw-status');
    if (statusEl && (!statusEl.textContent || statusEl.textContent === 'Pronto.' || statusEl.textContent === 'Ready.')) {
      statusEl.textContent = t('Pronto.', 'Ready.');
    }

    renderWeddings();
    renderRelations();
    renderStats();
    renderLogs();
  }

  async function runInviteLoop(myRunToken) {
    try {
      const marriageUrl = normalizeMarriageUrl(document.getElementById('pmw-url-input')?.value || charState.marriageUrl);
      charState.marriageUrl = marriageUrl;

      if (!charState.relations.length) {
        setStatus(t('Carregando lista de relacionamentos...', 'Loading relations list...'));
        await loadRelationsFromAccount();
        if (!charState.isRunning || myRunToken !== runToken) return;
      }

      const selectedSet = new Set(charState.selectedRelIds || []);
      const doneSet = new Set([...(charState.sentIds || []), ...(charState.skippedIds || [])]);
      const queue = charState.relations.filter(r => selectedSet.has(r.id) && !doneSet.has(r.id));

      if (!queue.length) {
        addLog(t('ℹ️ Nenhum relacionamento pendente para convidar.', 'ℹ️ No pending relations to invite.'));
        setStatus(t('Nenhum convidado pendente.', 'No pending guests.'));
        charState.isRunning = false;
        saveCharState(activeChar.id, charState);
        renderStats();
        return;
      }

      setStatus(t('Abrindo detalhes do casamento...', 'Opening wedding details...'));
      let details = await openWeddingDetails(marriageUrl, charState.selectedWeddingKey);
      if (!charState.isRunning || myRunToken !== runToken) return;

      for (let i = 0; i < queue.length; i++) {
        if (!charState.isRunning || myRunToken !== runToken) break;
        const guest = queue[i];
        const stepTag = `(${i + 1}/${queue.length})`;

        if (details && details.listedIds && details.listedIds.has(guest.id)) {
          charState.stats.skipped += 1;
          if (!charState.skippedIds.includes(guest.id)) charState.skippedIds.push(guest.id);
          saveCharState(activeChar.id, charState);
          addLog(`⏭️ ${t('Já na lista', 'Already listed')}: ${guest.name} (#${guest.id})`);
          renderRelations();
          renderStats();
          continue;
        }

        setStatus(`${t('Buscando', 'Searching')} ${guest.name} ${stepTag}...`);

        if (!details || !details.doc) {
          details = await openWeddingDetails(marriageUrl, charState.selectedWeddingKey);
          if (!charState.isRunning || myRunToken !== runToken) break;
        }

        const formFind = details.doc.querySelector('form');
        const txtFind = details.doc.querySelector('input[name*="txtDetailsFindCharacterID"], input[id*="txtDetailsFindCharacterID"]');
        const btnFind = details.doc.querySelector('input[name*="btnDetailsFind"], input[id*="btnDetailsFind"], button[id*="btnDetailsFind"]');

        if (!formFind || !txtFind || !btnFind) {
          details = await openWeddingDetails(marriageUrl, charState.selectedWeddingKey);
          if (!charState.isRunning || myRunToken !== runToken) break;
        }

        const f1 = details.doc.querySelector('form');
        const t1 = details.doc.querySelector('input[name*="txtDetailsFindCharacterID"], input[id*="txtDetailsFindCharacterID"]');
        const b1 = details.doc.querySelector('input[name*="btnDetailsFind"], input[id*="btnDetailsFind"], button[id*="btnDetailsFind"]');
        t1.value = guest.id;
        const findBody = serializeAspNetForm(details.doc, f1, b1);
        const findRes = await fetchDoc(formActionUrl(f1, details.url), { method: 'POST', body: findBody });
        if (!charState.isRunning || myRunToken !== runToken) break;

        const searchNotif = extractNotifications(findRes.doc);
        const btnInvite = findRes.doc.querySelector(
          '#ctl00_cphLeftColumn_ctl00_repDetailsFindGuest_ctl01_btnInvite, ' +
          'input[id*="repDetailsFindGuest"][id*="btnInvite"], ' +
          'input[name*="repDetailsFindGuest"][name*="btnInvite"], ' +
          'button[id*="repDetailsFindGuest"][id*="btnInvite"], ' +
          'a[id*="repDetailsFindGuest"][id*="btnInvite"]'
        );

        const searchHasForm = Boolean(findRes.doc.querySelector('input[name*="txtDetailsFindCharacterID"], input[id*="txtDetailsFindCharacterID"]'));
        details = searchHasForm ? { doc: findRes.doc, url: findRes.url, listedIds: details.listedIds } : null;

        if (!btnInvite || btnInvite.disabled) {
          charState.stats.skipped += 1;
          if (!charState.skippedIds.includes(guest.id)) charState.skippedIds.push(guest.id);
          saveCharState(activeChar.id, charState);
          const reason = searchNotif.error || t('já convidado ou indisponível', 'already invited or unavailable');
          addLog(`⏭️ ${t('Pulado', 'Skipped')}: ${guest.name} (#${guest.id}) — ${reason}`);
          renderRelations();
          renderStats();
          continue;
        }

        const fInv = findRes.doc.querySelector('form');
        if (!fInv) {
          charState.stats.errors += 1;
          saveCharState(activeChar.id, charState);
          addLog(`❌ ${t('Formulário de convite ausente', 'Missing invite form')}: ${guest.name} (#${guest.id})`);
          renderStats();
          continue;
        }

        setStatus(`${t('Convidando', 'Inviting')} ${guest.name} ${stepTag}...`);
        const invBody = serializeAspNetForm(findRes.doc, fInv, btnInvite);
        const invRes = await fetchDoc(formActionUrl(fInv, findRes.url), { method: 'POST', body: invBody });
        const invNotif = extractNotifications(invRes.doc);

        const invHasForm = Boolean(invRes.doc.querySelector('input[name*="txtDetailsFindCharacterID"], input[id*="txtDetailsFindCharacterID"]'));
        details = invHasForm ? { doc: invRes.doc, url: invRes.url, listedIds: details?.listedIds } : null;

        if (invNotif.error) {
          charState.stats.errors += 1;
          saveCharState(activeChar.id, charState);
          addLog(`❌ ${guest.name} (#${guest.id}): ${invNotif.error}`);
        } else {
          charState.stats.sent += 1;
          if (!charState.sentIds.includes(guest.id)) charState.sentIds.push(guest.id);
          saveCharState(activeChar.id, charState);
          addLog(`✅ ${t('Convite enviado', 'Invite sent')}: ${guest.name} (#${guest.id})`);
        }
        renderRelations();
        renderStats();
      }

      if (charState.isRunning && myRunToken === runToken) {
        charState.isRunning = false;
        saveCharState(activeChar.id, charState);
        const summary = t(
          `Concluído! Enviados: ${charState.stats.sent}, Pulados: ${charState.stats.skipped}, Erros: ${charState.stats.errors}.`,
          `Finished! Sent: ${charState.stats.sent}, Skipped: ${charState.stats.skipped}, Errors: ${charState.stats.errors}.`
        );
        setStatus(summary);
        addLog(`🎉 ${summary}`);
        renderStats();
        renderRelations();
        renderWeddings();
        compactInviteNotificationsDOM(document);
      }
    } catch (err) {
      if (myRunToken === runToken) {
        charState.isRunning = false;
        saveCharState(activeChar.id, charState);
        const msg = err?.message || String(err);
        setStatus(`❌ ${msg}`);
        addLog(`❌ ${msg}`);
        renderStats();
        renderRelations();
        renderWeddings();
      }
    }
  }

  function buildUI() {
    const prev = document.getElementById(ROOT_ID);
    if (prev && prev.parentNode) prev.parentNode.removeChild(prev);

    const root = document.createElement('div');
    root.id = ROOT_ID;
    if (storeGet(STORAGE_KEYS.minimized, false)) {
      root.classList.add('minimized');
    }

    const savedPos = storeGet(STORAGE_KEYS.pos, null);
    if (savedPos?.top && savedPos?.left) {
      root.style.top = savedPos.top;
      root.style.left = savedPos.left;
      root.style.right = 'auto';
      root.style.bottom = 'auto';
    }

    const venueOpen = storeGet(STORAGE_KEYS.venueOpen, true) !== false;
    const relsOpen = storeGet(STORAGE_KEYS.relsOpen, false) === true;

    root.innerHTML = `
      <div class="pmw-header" id="pmw-drag-handle">
        <div class="pmw-title-wrap">
          <span class="pmw-title-icon"><i class="fa-solid fa-heart"></i></span>
          <div class="pmw-title">
            <span class="pmw-title-text">Char - Convidador de Casamentos</span>
          </div>
        </div>
        <div class="pmw-hdr-btns">
          <button id="pmw-min-btn" class="pmw-icon-btn" type="button" title="Minimizar / Expandir"><i class="fa-solid ${root.classList.contains('minimized') ? 'fa-plus' : 'fa-minus'}"></i></button>
          <button id="pmw-close-btn" class="pmw-icon-btn pmw-close-btn" type="button" title="Fechar módulo"><i class="fa-solid fa-xmark"></i></button>
        </div>
      </div>

      <div class="pmw-body">
        <div class="pmw-stats-grid">
          <div class="pmw-stat-card">
            <div class="pmw-stat-lbl" data-i18n="lbl-char">Personagem</div>
            <div class="pmw-stat-val" id="pmw-stat-char">—</div>
          </div>
          <div class="pmw-stat-card is-partner">
            <div class="pmw-stat-lbl" data-i18n="lbl-partner">Vai casar com</div>
            <div class="pmw-stat-val" id="pmw-stat-partner">—</div>
          </div>
        </div>
        <div class="pmw-sel-bar">
          <span class="pmw-sel-lbl" data-i18n="lbl-rels">Selecionados</span>
          <span class="pmw-sel-val" id="pmw-stat-rels">0 / 0</span>
        </div>
        <div class="pmw-pills-row" id="pmw-stat-sent"></div>
        <div class="pmw-unscheduled-box" id="pmw-unscheduled-banner"></div>

        <details class="pmw-card pmw-acc" id="pmw-venue-card" ${venueOpen ? 'open' : ''}>
          <summary>
            <span data-i18n="lbl-venue">Local e Casamento</span>
            <span class="pmw-acc-right"><span id="pmw-venue-summary"></span><i class="fa-solid fa-chevron-down pmw-acc-arrow"></i></span>
          </summary>
          <div class="pmw-acc-body">
            <div style="font-size:10px;color:#94a3b8;" data-i18n="lbl-url">URL ou ID do local:</div>
            <div class="pmw-row">
              <input id="pmw-url-input" type="text" />
              <button id="pmw-fetch-weddings" class="pmw-btn-sec" type="button">Buscar</button>
            </div>
            <div style="font-size:10px;color:#94a3b8;" data-i18n="lbl-wedding">Casamento:</div>
            <select id="pmw-wedding-select"></select>
          </div>
        </details>

        <details class="pmw-card pmw-acc" id="pmw-rels-card" ${relsOpen ? 'open' : ''}>
          <summary>
            <span data-i18n="lbl-rel-list">Lista de Relacionamentos</span>
            <span class="pmw-acc-right"><span id="pmw-rels-summary">0/0</span><i class="fa-solid fa-chevron-down pmw-acc-arrow"></i></span>
          </summary>
          <div class="pmw-acc-body">
            <div class="pmw-row">
              <input id="pmw-rel-search" type="text" />
              <button id="pmw-load-rels" class="pmw-btn-sec" type="button">Carregar lista</button>
            </div>
            <div class="pmw-row">
              <button id="pmw-load-partner" class="pmw-btn-sec" type="button" style="flex:1;">💍 Da(o) noiva(o)</button>
              <button id="pmw-copy-rels" class="pmw-btn-sec" type="button">📋 Copiar</button>
              <button id="pmw-import-toggle" class="pmw-btn-sec" type="button">📥 Importar IDs</button>
            </div>
            <div class="pmw-import-box" id="pmw-import-box">
              <textarea id="pmw-import-text"></textarea>
              <div class="pmw-row">
                <button id="pmw-import-add" class="pmw-btn-sec" type="button" style="flex:1;">Adicionar à lista</button>
                <button id="pmw-import-cancel" class="pmw-btn-sec" type="button">Fechar</button>
              </div>
            </div>
            <div class="pmw-row">
              <button id="pmw-rel-all" class="pmw-btn-sec" type="button" style="flex:1;">Todos</button>
              <button id="pmw-rel-pending" class="pmw-btn-sec" type="button" style="flex:1;">Pendentes</button>
              <button id="pmw-rel-none" class="pmw-btn-sec" type="button" style="flex:1;">Nenhum</button>
            </div>
            <div class="pmw-rel-list" id="pmw-rel-list"></div>
          </div>
        </details>

        <div class="pmw-status-box" id="pmw-status">Pronto.</div>
        <div class="pmw-progress-bar"><div class="pmw-progress-fill" id="pmw-progress-fill"></div></div>

        <div class="pmw-btn-row">
          <button id="pmw-start-btn" class="pmw-btn-primary" type="button"><i class="fa-solid fa-paper-plane"></i><span>Iniciar envios</span></button>
          <button id="pmw-reset-btn" class="pmw-btn-sec" type="button">Limpar status</button>
        </div>

        <div class="pmw-card" style="padding:6px 8px;">
          <div class="pmw-row" style="justify-content:space-between;">
            <span style="font-size:10.5px;font-weight:700;color:#cbd5e1;" data-i18n="lbl-log">Registro de envios</span>
            <button id="pmw-clear-log" class="pmw-btn-sec" type="button" style="padding:2px 6px;font-size:10px;">Limpar</button>
          </div>
          <div class="pmw-log-box" id="pmw-log-box"></div>
        </div>
      </div>

      <div class="pmw-footer">Criado por Arcilio</div>
    `;

    (document.body || document.documentElement).appendChild(root);

    document.getElementById('pmw-close-btn').addEventListener('click', () => {
      const cb = onFecharCallback;
      desmontar();
      if (typeof cb === 'function') cb();
    });

    document.getElementById('pmw-min-btn').addEventListener('click', () => {
      const min = root.classList.toggle('minimized');
      storeSet(STORAGE_KEYS.minimized, min);
      const ic = root.querySelector('#pmw-min-btn i');
      if (ic) ic.className = `fa-solid ${min ? 'fa-plus' : 'fa-minus'}`;
    });

    document.getElementById('pmw-venue-card').addEventListener('toggle', e => {
      storeSet(STORAGE_KEYS.venueOpen, Boolean(e.currentTarget.open));
    });
    document.getElementById('pmw-rels-card').addEventListener('toggle', e => {
      storeSet(STORAGE_KEYS.relsOpen, Boolean(e.currentTarget.open));
    });

    document.getElementById('pmw-url-input').addEventListener('change', e => {
      charState.marriageUrl = normalizeMarriageUrl(e.currentTarget.value);
      e.currentTarget.value = charState.marriageUrl;
      saveCharState(activeChar.id, charState);
    });

    document.getElementById('pmw-wedding-select').addEventListener('change', e => {
      charState.selectedWeddingKey = e.currentTarget.value || '';
      const chosen = (charState.weddings || []).find(w => w.key === charState.selectedWeddingKey);
      if (chosen) {
        if (chosen.venueUrl) {
          charState.marriageUrl = chosen.venueUrl;
          const urlIn = document.getElementById('pmw-url-input');
          if (urlIn) urlIn.value = chosen.venueUrl;
        }
        if (chosen.partnerName) {
          charState.partnerId = chosen.partnerId || '';
          charState.partnerName = chosen.partnerName;
        }
      }
      saveCharState(activeChar.id, charState);
      renderStats();
    });

    document.getElementById('pmw-fetch-weddings').addEventListener('click', async () => {
      if (charState.isRunning || isBusyAction) return;
      isBusyAction = true;
      renderStats();
      setStatus(t('Buscando casamentos...', 'Fetching weddings...'));
      try {
        const { weddings, arrangements } = await fetchWeddingsList();
        const msg = weddings.length
          ? t(`✅ ${weddings.length} casamento(s) encontrado(s).`, `✅ ${weddings.length} wedding(s) found.`)
          : (arrangements?.length || charState.hasUnarrangedEngagement || charState.partnerEngaged) && charState.partnerName
            ? t(
              `💍 Noivo(a) de ${charState.partnerName}, mas o casamento ainda não está marcado.`,
              `💍 Engaged to ${charState.partnerName}, but the wedding is not scheduled yet.`
            )
            : t('Nenhum casamento encontrado nesta URL.', 'No weddings found at this URL.');
        setStatus(msg);
        addLog(msg);
      } catch (err) {
        const msg = err?.message || String(err);
        setStatus(`❌ ${msg}`);
        addLog(`❌ ${msg}`);
      } finally {
        isBusyAction = false;
        renderWeddings();
        renderStats();
      }
    });

    document.getElementById('pmw-load-rels').addEventListener('click', async () => {
      if (charState.isRunning || isBusyAction) return;
      isBusyAction = true;
      renderStats();
      setStatus(t('Carregando relacionamentos...', 'Loading relations...'));
      try {
        const rels = await loadRelationsFromAccount();
        const msg = t(`👥 ${rels.length} relacionamento(s) carregado(s).`, `👥 ${rels.length} relation(s) loaded.`);
        setStatus(msg);
        addLog(msg);
      } catch (err) {
        const msg = err?.message || String(err);
        setStatus(`❌ ${msg}`);
        addLog(`❌ ${msg}`);
      } finally {
        isBusyAction = false;
        renderRelations();
        renderStats();
      }
    });

    document.getElementById('pmw-load-partner').addEventListener('click', async () => {
      if (charState.isRunning || isBusyAction) return;
      isBusyAction = true;
      renderStats();
      setStatus(t('Verificando lista da(o) noiva(o)...', 'Checking fiancé(e) relations...'));
      try {
        const res = await loadPartnerRelations();
        const msg = t(
          `💍 ${res.count} contato(s) da(o) noiva(o) lidos (${res.added} novos adicionados).`,
          `💍 ${res.count} fiancé(e) contact(s) loaded (${res.added} new added).`
        );
        setStatus(msg);
        addLog(msg);
      } catch (err) {
        const msg = err?.message || String(err);
        setStatus(`⚠️ ${msg}`);
        addLog(`⚠️ ${msg}`);
      } finally {
        isBusyAction = false;
        renderRelations();
        renderStats();
      }
    });

    document.getElementById('pmw-copy-rels').addEventListener('click', async () => {
      if (charState.isRunning || isBusyAction) return;
      if (!charState.relations.length) {
        isBusyAction = true;
        renderStats();
        setStatus(t('Carregando lista para copiar...', 'Loading list to copy...'));
        try {
          await loadRelationsFromAccount();
        } catch (err) {
          const msg = err?.message || String(err);
          setStatus(`❌ ${msg}`);
          addLog(`❌ ${msg}`);
          isBusyAction = false;
          renderStats();
          return;
        }
        isBusyAction = false;
        renderStats();
      }
      if (!charState.relations.length) {
        setStatus(t('Nenhum relacionamento para copiar.', 'No relations to copy.'));
        return;
      }
      const text = charState.relations.map(r => `${r.name} | ${r.id}`).join('\n');
      let copied = false;
      try {
        if (navigator?.clipboard?.writeText) {
          await navigator.clipboard.writeText(text);
          copied = true;
        }
      } catch (_) {}
      if (!copied) {
        const box = document.getElementById('pmw-import-box');
        const txtEl = document.getElementById('pmw-import-text');
        if (box) box.classList.add('pmw-show');
        if (txtEl) { txtEl.value = text; txtEl.focus?.(); txtEl.select?.(); }
        setStatus(t('Lista exibida na caixa abaixo — copie com Ctrl+C.', 'List shown in box below — copy with Ctrl+C.'));
      } else {
        const msg = t(
          `📋 ${charState.relations.length} contato(s) copiados para a área de transferência!`,
          `📋 ${charState.relations.length} contact(s) copied to clipboard!`
        );
        setStatus(msg);
        addLog(msg);
      }
    });

    document.getElementById('pmw-import-toggle').addEventListener('click', () => {
      const box = document.getElementById('pmw-import-box');
      const txtEl = document.getElementById('pmw-import-text');
      if (box) {
        const open = box.classList.toggle('pmw-show');
        if (open && txtEl) txtEl.focus?.();
      }
    });

    document.getElementById('pmw-import-cancel').addEventListener('click', () => {
      document.getElementById('pmw-import-box')?.classList.remove('pmw-show');
    });

    document.getElementById('pmw-import-add').addEventListener('click', () => {
      if (charState.isRunning || isBusyAction) return;
      const txtEl = document.getElementById('pmw-import-text');
      const parsed = parseImportedRelationsText(txtEl ? txtEl.value : '');
      if (!parsed.length) {
        setStatus(t('Nenhum ID válido encontrado no texto colado.', 'No valid IDs found in pasted text.'));
        return;
      }
      const res = mergeRelationsIntoState(parsed, { source: 'partner', selectAdded: true });
      if (txtEl) txtEl.value = '';
      document.getElementById('pmw-import-box')?.classList.remove('pmw-show');
      const msg = t(
        `📥 ${res.added} novo(s) convidado(s) adicionado(s) (${res.total} no total).`,
        `📥 ${res.added} new guest(s) added (${res.total} total).`
      );
      setStatus(msg);
      addLog(msg);
    });

    document.getElementById('pmw-rel-search').addEventListener('input', e => {
      relSearchText = e.target.value || '';
      renderRelations();
    });

    document.getElementById('pmw-rel-all').addEventListener('click', () => {
      charState.selectedRelIds = charState.relations.map(r => r.id);
      saveCharState(activeChar.id, charState);
      renderRelations();
      renderStats();
    });

    document.getElementById('pmw-rel-pending').addEventListener('click', () => {
      const done = new Set([...(charState.sentIds || []), ...(charState.skippedIds || [])]);
      charState.selectedRelIds = charState.relations.filter(r => !done.has(r.id)).map(r => r.id);
      saveCharState(activeChar.id, charState);
      renderRelations();
      renderStats();
    });

    document.getElementById('pmw-rel-none').addEventListener('click', () => {
      charState.selectedRelIds = [];
      saveCharState(activeChar.id, charState);
      renderRelations();
      renderStats();
    });

    document.getElementById('pmw-start-btn').addEventListener('click', () => {
      if (charState.isRunning) {
        runToken += 1;
        charState.isRunning = false;
        saveCharState(activeChar.id, charState);
        setStatus(t('⏸️ Envios interrompidos pelo usuário.', '⏸️ Invites stopped by user.'));
        addLog(t('⏹️ Processo interrompido pelo usuário.', '⏹️ Process stopped by user.'));
        renderStats();
        renderRelations();
        renderWeddings();
        return;
      }
      runToken += 1;
      charState.isRunning = true;
      saveCharState(activeChar.id, charState);
      addLog(t('▶️ Iniciando envio de convites em segundo plano...', '▶️ Starting background wedding invites...'));
      renderStats();
      renderRelations();
      renderWeddings();
      runInviteLoop(runToken);
    });

    document.getElementById('pmw-reset-btn').addEventListener('click', () => {
      if (charState.isRunning || isBusyAction) return;
      charState.sentIds = [];
      charState.skippedIds = [];
      charState.alreadyInvitedIds = [];
      charState.stats = { sent: 0, skipped: 0, errors: 0 };
      saveCharState(activeChar.id, charState);
      renderRelations();
      renderStats();
      setStatus(t('Contadores e marcações limpos.', 'Counters and badges reset.'));
      addLog(t('↺ Status de envios limpo.', '↺ Invite statuses reset.'));
    });

    document.getElementById('pmw-clear-log').addEventListener('click', () => {
      charState.logs = [];
      saveCharState(activeChar.id, charState);
      renderLogs();
    });

    const handle = document.getElementById('pmw-drag-handle');
    handle.addEventListener('mousedown', e => {
      if (e.target && e.target.closest && e.target.closest('button')) return;
      const startX = e.clientX;
      const startY = e.clientY;
      const rect = root.getBoundingClientRect();
      const origLeft = rect.left;
      const origTop = rect.top;
      root.style.right = 'auto';
      root.style.bottom = 'auto';

      function onMove(ev) {
        const nextLeft = Math.max(4, Math.min(window.innerWidth - rect.width - 4, origLeft + ev.clientX - startX));
        const nextTop = Math.max(4, Math.min(window.innerHeight - 40, origTop + ev.clientY - startY));
        root.style.left = `${nextLeft}px`;
        root.style.top = `${nextTop}px`;
      }
      function onUp() {
        document.removeEventListener('mousemove', onMove);
        document.removeEventListener('mouseup', onUp);
        storeSet(STORAGE_KEYS.pos, { top: root.style.top, left: root.style.left });
      }
      document.addEventListener('mousemove', onMove);
      document.addEventListener('mouseup', onUp);
    });
  }

  function syncLocalCharContext() {
    const localChar = extractCharacterFromDoc(document);
    if (localChar.id) {
      if (localChar.id !== activeChar.id) {
        activeChar = localChar;
        charState = loadCharState(activeChar.id);
      } else if (localChar.name && !activeChar.name) {
        activeChar.name = localChar.name;
      }
    } else if (!activeChar.id) {
      activeChar = { id: 'default', name: '' };
      charState = loadCharState(activeChar.id);
    }
  }

  function iniciarSegundoPlano() {
    syncLocalCharContext();
    setupNotificationCompactor();
  }

  function desmontar() {
    mountToken += 1;
    runToken += 1;
    isBusyAction = false;
    if (charState.isRunning) {
      charState.isRunning = false;
      saveCharState(activeChar.id, charState);
    }
    const el = document.getElementById(ROOT_ID);
    if (el && el.parentNode) {
      el.parentNode.removeChild(el);
    }
    onFecharCallback = null;
    instanciaAtiva = null;
  }

  function montar(opcoes = {}) {
    if (instanciaAtiva) {
      desmontar();
    }
    mountToken += 1;
    const myToken = mountToken;
    onFecharCallback = typeof opcoes.onFechar === 'function' ? opcoes.onFechar : null;

    if (!document.body && !document.documentElement) return null;
    injectResources();
    syncLocalCharContext();

    const detectedUrl = detectMarriageUrlInCurrentPage();
    if (detectedUrl) {
      charState.marriageUrl = detectedUrl;
      if (/\/Locale\/MarriagePartners/i.test(window.location.pathname || '')) {
        const curWeddings = scrapeWeddingsFromDoc(document);
        if (curWeddings.length) {
          charState.weddings = curWeddings;
          if (!curWeddings.some(w => w.key === charState.selectedWeddingKey)) {
            charState.selectedWeddingKey = curWeddings[0].key;
          }
        }
      }
      saveCharState(activeChar.id, charState);
    }

    buildUI();
    applyTexts();
    setupNotificationCompactor();

    (async () => {
      if (!activeChar.id || activeChar.id === 'default') {
        try {
          const resolved = await resolveActiveCharacter();
          if (!isMounted(myToken)) return;
          const prevMarriageUrl = charState.marriageUrl;
          const prevWeddings = charState.weddings;
          activeChar = resolved;
          charState = loadCharState(activeChar.id);
          if (detectedUrl) {
            charState.marriageUrl = prevMarriageUrl;
            if (prevWeddings.length) charState.weddings = prevWeddings;
            saveCharState(activeChar.id, charState);
          }
          applyTexts();
        } catch (_) {}
      }
      if (!isMounted(myToken)) return;
      await refreshPartnerFromFamily();
      if (!isMounted(myToken) || charState.isRunning || isBusyAction) return;

      const precisaDetectarCasamento = !charState.weddings.length || isGenericMarriageUrl(charState.marriageUrl);
      if (precisaDetectarCasamento) {
        isBusyAction = true;
        renderStats();
        setStatus(t('Identificando casamento em segundo plano...', 'Detecting wedding in background...'));
        try {
          const { weddings, arrangements } = await fetchWeddingsList({ allowAutoDiscoveryFallback: true, myToken });
          if (!isMounted(myToken)) return;
          if (weddings.length) {
            const msg = t(
              `✅ ${weddings.length} casamento(s) identificado(s) automaticamente.`,
              `✅ ${weddings.length} wedding(s) detected automatically.`
            );
            setStatus(msg);
            addLog(msg);
          } else if ((arrangements?.length || charState.hasUnarrangedEngagement || charState.partnerEngaged) && charState.partnerName) {
            const msg = t(
              `💍 Noivo(a) de ${charState.partnerName}, mas o casamento ainda não foi marcado.`,
              `💍 Engaged to ${charState.partnerName}, but the wedding is not scheduled yet.`
            );
            setStatus(msg);
            addLog(msg);
          } else {
            setStatus(t(
              'Nenhum casamento ativo encontrado automaticamente. Informe o local ou clique em Buscar.',
              'No active wedding found automatically. Enter the venue or click Fetch.'
            ));
          }
        } catch (err) {
          if (isMounted(myToken)) {
            setStatus(err?.message ? `⚠️ ${err.message}` : t('Pronto.', 'Ready.'));
          }
        } finally {
          if (isMounted(myToken)) {
            isBusyAction = false;
            renderWeddings();
            renderStats();
          }
        }
      }
    })();

    const controlador = {
      desmontar() {
        desmontar();
      }
    };
    instanciaAtiva = controlador;
    return controlador;
  }

  function setIdioma() {
    if (document.getElementById(ROOT_ID)) {
      applyTexts();
    } else {
      const compactNotifEl = document.getElementById(NOTIF_COMPACT_ID);
      if (compactNotifEl) {
        const cnt = Number(compactNotifEl.getAttribute('data-count') || '1') || 1;
        compactNotifEl.textContent = formatCompactInviteNotifText(cnt);
      }
    }
  }

  return {
    id: 'char-casamentos',
    get nome() {
      return tUtils('Char - Convidador de Casamentos', 'Char - Wedding Inviter');
    },
    get descricao() {
      return tUtils(
        'Convida relacionamentos (e contatos da(o) noiva(o)) para casamentos em segundo plano de qualquer tela do jogo, com detecção automática do local.',
        'Invites relations (and fiancé(e) contacts) to weddings in the background from any game screen, with automatic venue discovery.'
      );
    },
    corDestaque: '#f472b6',
    iniciarSegundoPlano,
    setIdioma,
    montar,
    desmontar
  };
}
