// ============================================================================
// MÓDULO: Char - Pichador (integrado ao Popmundo Utils)
// Base original por Popper | Atualizado e integrado por Arcilio
// ============================================================================
import { tUtils, obterIdiomaUtils } from '../core/i18n.js';
import { fetchComFilaGlobal } from '../core/request-queue.js';

export function criarModuloCharPichador() {
  const SCRIPT_VERSION = '1.0.9';
  const ROOT_ID = 'pm-char-pichador-root';
  const STYLE_ID = 'pm-char-pichador-style';
  const FA_ID = 'pm-char-pichador-fa';

  const DEFAULT_COOLDOWN_SEC = 190; // 3 minutos e 10 segundos
  const FETCH_TIMEOUT_MS = 20000;
  const MIN_REQUEST_GAP_MS = 1300;
  const MAX_REQUEST_JITTER_MS = 350;
  const CHECK_DELAY_MS = 150;

  const SPRAY_CAN_NAMES = ['Lata de spray', 'Spray Can'];

  const TARGET_CATEGORIES = [
    { id: '1', pt: 'Clube', en: 'Club', common: true },
    { id: '50', pt: 'Restaurante', en: 'Restaurant', common: true },
    { id: '20', pt: 'Loja genérica', en: 'Generic Shop', common: true },
    { id: '11', pt: 'Academia', en: 'Gym', common: true },
    { id: '8', pt: 'Estúdio de ensaio', en: 'Rehearsal Studio', common: true },
    { id: '6', pt: 'Estúdio de gravação', en: 'Recording Studio', common: true },
    { id: '88', pt: 'Universidade', en: 'University', common: false },
    { id: '65', pt: 'Tribunal de Justiça', en: 'Courthouse', common: false },
    { id: '10', pt: 'Prefeitura', en: 'City Hall', common: false },
    { id: '5', pt: 'Hospital', en: 'Hospital', common: true },
    { id: '26', pt: 'Banco', en: 'Bank', common: true },
    { id: '37', pt: 'Delegacia', en: 'Police Station', common: false },
    { id: '100', pt: 'Achados e perdidos', en: 'Lost & Found', common: false },
    { id: '31', pt: 'Advocacia', en: 'Law Firm', common: false },
    { id: '2', pt: 'Aeroporto', en: 'Airport', common: false },
    { id: '23', pt: 'Cadeia', en: 'Prison', common: false },
    { id: '22', pt: 'Cemitério', en: 'Cemetery', common: false },
    { id: '61', pt: 'Centro de pesquisa', en: 'Research Center', common: false },
    { id: '47', pt: 'Clínica de cirurgia plástica', en: 'Plastic Surgery Clinic', common: false },
    { id: '86', pt: 'Clínica psicológica', en: 'Psychology Clinic', common: false },
    { id: '56', pt: 'Clube social', en: 'Social Club', common: false },
    { id: '39', pt: 'Concessionária', en: 'Car Dealership', common: false },
    { id: '63', pt: 'Corpo de bombeiros', en: 'Fire Station', common: false },
    { id: '114', pt: 'Correios', en: 'Post Office', common: false },
    { id: '59', pt: 'Creche', en: 'Kindergarten', common: false },
    { id: '110', pt: 'Depósito abandonado', en: 'Abandoned Warehouse', common: false },
    { id: '27', pt: 'Empreiteira', en: 'Construction Company', common: false },
    { id: '36', pt: 'Empresa de segurança', en: 'Security Company', common: false },
    { id: '25', pt: 'Escola', en: 'School', common: true },
    { id: '53', pt: 'Estação de TV', en: 'TV Station', common: false },
    { id: '85', pt: 'Estacionamento', en: 'Parking Lot', common: false },
    { id: '102', pt: 'Estádio', en: 'Stadium', common: false },
    { id: '99', pt: 'Estrada para fora da cidade', en: 'Road Out of Town', common: false },
    { id: '52', pt: 'Estúdio de tatuagem', en: 'Tattoo Parlor', common: false },
    { id: '29', pt: 'Fábrica', en: 'Factory', common: false },
    { id: '32', pt: 'Hotel', en: 'Hotel', common: false },
    { id: '98', pt: 'Imobiliária', en: 'Real Estate Agency', common: false },
    { id: '64', pt: 'Linha de metrô', en: 'Subway Line', common: false },
    { id: '67', pt: 'Lixão', en: 'Garbage Dump', common: false },
    { id: '89', pt: 'Local do Festival', en: 'Festival Area', common: false },
    { id: '124', pt: 'Loja', en: 'Shop', common: true },
    { id: '83', pt: 'Loja de armas', en: 'Gun Shop', common: false },
    { id: '41', pt: 'Loja de equipamentos', en: 'Equipment Store', common: false },
    { id: '28', pt: 'Mercado Clandestino', en: 'Black Market', common: false },
    { id: '111', pt: 'Museu', en: 'Museum', common: false },
    { id: '3', pt: 'Parque', en: 'Park', common: true },
    { id: '104', pt: 'Praia pública', en: 'Public Beach', common: false },
    { id: '84', pt: 'Quitanda', en: 'Grocery Store', common: false },
    { id: '58', pt: 'Reservatório de água', en: 'Water Reservoir', common: false },
    { id: '38', pt: 'Rodoviária', en: 'Bus Station', common: false },
    { id: '66', pt: 'Sede administrativa', en: 'Headquarters', common: false },
    { id: '60', pt: 'Templo', en: 'Temple', common: false },
    { id: '57', pt: 'Usina elétrica', en: 'Power Plant', common: false },
    { id: '49', pt: 'Zona rural', en: 'Countryside', common: false }
  ];

  const STORAGE_KEYS = {
    minimized: 'pm_pichador_minimized_v1',
    pos: 'pm_pichador_pos_v1',
    cooldownSec: 'pm_pichador_cooldown_sec_v1',
    renameOpen: 'pm_pichador_rename_open_v1',
    catsOpen: 'pm_pichador_cats_open_v1',
    charStatePrefix: 'pm_pichador_char_state_v1_',
    charIndex: 'pm_pichador_char_index_v1'
  };

  function storeGet(key, fallback = null) {
    try {
      if (typeof GM_getValue === 'function') {
        const val = GM_getValue(key, undefined);
        if (val !== undefined) return val;
      }
    } catch (_) {}
    try {
      const raw = localStorage.getItem(key);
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
      localStorage.setItem(key, JSON.stringify(value));
    } catch (_) {}
  }

  function t(pt, en) {
    return tUtils(pt, en);
  }

  function getLang() {
    return obterIdiomaUtils();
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
        throw new Error(t('Sessão desconectada. Faça login novamente.', 'Session expired. Please log in again.'));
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
      const mPath = (window.location.pathname || '').match(/\/Character\/(?:Items\/)?(\d+)(?:[/?#]|$)/i);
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

  function defaultCharState() {
    return {
      isRunning: false,
      selectedCategories: ['1'],
      categoryQueue: null,
      currentCategoryId: '',
      visitedLocaleIds: [],
      cityId: '',
      cityName: '',
      locations: null,
      currentIndex: 0,
      cooldownEnd: 0,
      sprayCount: null,
      sprayUses: null,
      customSprayNames: [],
      knownSprayIds: [],
      lastRenameText: '',
      lastBgActionAt: 0,
      pendingNotifCount: 0,
      stats: {
        checked: 0,
        alreadyTagged: 0,
        taggedNow: 0,
        skipped: 0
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
      selectedCategories: Array.isArray(raw.selectedCategories) && raw.selectedCategories.length
        ? raw.selectedCategories.map(String)
        : base.selectedCategories,
      categoryQueue: Array.isArray(raw.categoryQueue) ? raw.categoryQueue.map(String) : null,
      currentCategoryId: String(raw.currentCategoryId || ''),
      visitedLocaleIds: Array.isArray(raw.visitedLocaleIds) ? raw.visitedLocaleIds.map(String) : [],
      stats: { ...base.stats, ...(raw.stats || {}) },
      customSprayNames: Array.isArray(raw.customSprayNames) ? raw.customSprayNames.map(String) : [],
      knownSprayIds: Array.isArray(raw.knownSprayIds) ? raw.knownSprayIds.map(String) : [],
      lastRenameText: String(raw.lastRenameText || ''),
      lastBgActionAt: Number(raw.lastBgActionAt || 0),
      pendingNotifCount: Number(raw.pendingNotifCount || 0),
      logs: Array.isArray(raw.logs) ? raw.logs.slice(0, 120) : []
    };
  }

  function saveCharState(charId, state) {
    const cid = String(charId || 'default').trim() || 'default';
    const key = `${STORAGE_KEYS.charStatePrefix}${cid}`;
    storeSet(key, state);
    try {
      const rawIdx = storeGet(STORAGE_KEYS.charIndex, []);
      const idx = Array.isArray(rawIdx) ? rawIdx.map(String) : [];
      if (!idx.includes(cid)) {
        idx.push(cid);
        storeSet(STORAGE_KEYS.charIndex, idx);
      }
    } catch (_) {}
  }

  function getCooldownSeconds() {
    const raw = Number(storeGet(STORAGE_KEYS.cooldownSec, DEFAULT_COOLDOWN_SEC));
    return Number.isFinite(raw) && raw >= 10 ? Math.round(raw) : DEFAULT_COOLDOWN_SEC;
  }

  function setCooldownSeconds(sec) {
    const clean = Math.max(10, Math.min(3600, Math.round(Number(sec) || DEFAULT_COOLDOWN_SEC)));
    storeSet(STORAGE_KEYS.cooldownSec, clean);
    return clean;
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
      const name = submitEl.getAttribute('name') || submitEl.getAttribute('id');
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

  function extractNotificationsText(doc) {
    const selectors = [
      '#ppm-notifications',
      '.notification-error',
      '.notification-success',
      '.error',
      '.warning',
      '.alert-danger',
      '.validation-summary-errors',
      '.information-box',
      '[id$="_pnlMessage"]'
    ];
    const parts = [];
    selectors.forEach(sel => {
      doc.querySelectorAll(sel).forEach(el => {
        const txt = String(el.textContent || '').replace(/\s+/g, ' ').trim();
        if (txt && !/^(?:nenhuma\s+nova\s+informa[çc][ãa]o|no\s+new\s+information)/i.test(txt)) {
          parts.push(txt);
        }
      });
    });
    return [...new Set(parts)].join(' | ');
  }

  function countAndFindSprayInDoc(doc) {
    const allRows = Array.from(doc.querySelectorAll('tr'));
    const customNames = (charState?.customSprayNames || []).map(normalizeText).filter(Boolean);
    const knownIds = new Set((charState?.knownSprayIds || []).map(String));

    let totalCount = 0;
    let totalUses = 0;
    let hasUsesInfo = false;
    let inArtGroup = false;
    const sprayRows = [];
    const unnamedRows = [];

    for (const row of allRows) {
      const nameLink = row.querySelector('a[href*="/ItemDetails/"]');
      if (!nameLink) {
        const grpTxt = normalizeText(row.textContent || '');
        if (grpTxt) {
          inArtGroup = grpTxt.includes('material para artes') || grpTxt.includes('art supplies');
        }
        continue;
      }

      const href = nameLink.getAttribute('href') || '';
      const idMatch = href.match(/\/ItemDetails\/(\d+)(?:[/?#]|$)/i);
      const itemId = idMatch?.[1] ? String(idMatch[1]) : '';
      const itemName = String(nameLink?.textContent || '').replace(/[\s\u00a0]+/g, ' ').trim();
      const norm = normalizeText(itemName);

      const tdEl = nameLink?.closest?.('td') || row.querySelector?.('td.middle') || null;
      const tdText = String(tdEl?.textContent || '').replace(/[\s\u00a0]+/g, ' ').trim();
      const fullRowText = String(row.textContent || '').replace(/[\s\u00a0]+/g, ' ').trim();
      const searchText = fullRowText.length >= tdText.length ? fullRowText : tdText;

      const usesMatch = searchText.match(/(\d+)\s*(?:usos?\s+restantes?|uses?\s+(?:left|remaining))/i);
      const usesPerCan = usesMatch ? Number(usesMatch[1]) : 0;

      const isDefaultSpray = SPRAY_CAN_NAMES.some(target => norm.includes(normalizeText(target)));
      const isKnownId = Boolean(itemId && knownIds.has(itemId));
      const isCustomSpray = Boolean(
        customNames.length &&
        customNames.some(cn => norm === cn || norm.includes(cn)) &&
        (usesPerCan > 0 || inArtGroup)
      );

      if (!isDefaultSpray && !isKnownId && !isCustomSpray) continue;

      let rowQty = 0;
      const qtyNodes = Array.from(row.querySelectorAll?.('em, i, span') || []);
      for (const node of qtyNodes) {
        const emTxt = String(node.textContent || '').replace(/[\s\u00a0]+/g, ' ').trim();
        const mEm = emTxt.match(/^[x×]\s*(\d+)$/i);
        if (mEm?.[1]) {
          rowQty = Math.max(1, Number(mEm[1]));
          break;
        }
      }
      if (!rowQty) {
        const afterName = itemName && searchText.startsWith(itemName)
          ? searchText.slice(itemName.length)
          : searchText;
        const qtyMatch = afterName.match(/(?:^|[\s\u00a0])[x×]\s*(\d+)\b/i)
          || searchText.match(/[x×]\s*(\d+)\b/i);
        rowQty = qtyMatch ? Math.max(1, Number(qtyMatch[1])) : 1;
      }

      totalCount += rowQty;
      if (usesPerCan > 0) {
        hasUsesInfo = true;
        totalUses += rowQty * usesPerCan;
      }

      const btn = row.querySelector('input[title="Use"], input[title="Usar"], input[id$="_btnUse"], input[name$="$btnUse"]');
      const useBtn = btn && !btn.disabled ? btn : null;
      const itemHref = href ? new URL(href, window.location.origin).href : '';

      const entry = {
        row,
        itemId,
        itemHref,
        itemName,
        rowQty,
        usesPerCan,
        useBtn,
        isDefaultSpray
      };
      sprayRows.push(entry);
      if (isDefaultSpray && itemHref) {
        unnamedRows.push(entry);
      }
    }

    const usable = sprayRows
      .filter(entry => entry.useBtn)
      .sort((a, b) => (a.usesPerCan > 0 ? a.usesPerCan : 9999) - (b.usesPerCan > 0 ? b.usesPerCan : 9999));

    const chosen = usable[0] || null;

    return {
      totalCount,
      totalUses: hasUsesInfo ? totalUses : null,
      firstUseRow: chosen ? chosen.row : null,
      firstUseBtn: chosen ? chosen.useBtn : null,
      sprayRows,
      unnamedRows
    };
  }

  async function detectCurrentCityRemote() {
    const { doc } = await fetchDoc('/World/Popmundo.aspx/City');
    const dropdown = doc.querySelector('#ctl00_cphRightColumn_ctl01_ddlCities, select[id*="ddlCities"]');
    if (!dropdown || !dropdown.value) {
      throw new Error(t('Não foi possível detectar a cidade atual.', 'Could not detect the current city.'));
    }
    const cityId = String(dropdown.value).trim();
    const selectedOpt = dropdown.options[dropdown.selectedIndex];
    const cityName = String(selectedOpt?.textContent || '').replace(/\s+/g, ' ').trim() || `ID ${cityId}`;
    return { cityId, cityName };
  }

  function getCategoryLabel(id) {
    const cat = TARGET_CATEGORIES.find(c => c.id === String(id));
    if (!cat) return `#${id}`;
    return getLang() === 'en' ? cat.en : cat.pt;
  }

  function getSortedCategories() {
    const lang = getLang();
    const loc = lang === 'en' ? 'en' : 'pt-BR';
    return TARGET_CATEGORIES.slice().sort((a, b) => {
      const la = lang === 'en' ? a.en : a.pt;
      const lb = lang === 'en' ? b.en : b.pt;
      return la.localeCompare(lb, loc, { sensitivity: 'base' });
    });
  }

  function sortedSelectedCategoryIds(ids) {
    const selected = new Set((Array.isArray(ids) ? ids : []).map(String));
    return getSortedCategories()
      .filter(cat => selected.has(cat.id))
      .map(cat => cat.id);
  }

  async function fetchLocationsForSingleCategory(cityId, catId) {
    const searchPath = `/World/Popmundo.aspx/City/Locales/${cityId}`;
    const { doc } = await fetchDoc(searchPath);
    const form = doc.querySelector('form');
    const typeDropdown = doc.querySelector('#ctl00_cphLeftColumn_ctl00_ddlLocaleType, select[id*="ddlLocaleType"]');
    const findBtn = doc.querySelector('#ctl00_cphLeftColumn_ctl00_btnFind, input[id*="btnFind"]');
    if (!form || !typeDropdown || !findBtn) {
      throw new Error(t('Formulário de busca de locais não encontrado.', 'Locale search form not found.'));
    }

    typeDropdown.value = String(catId);
    const body = serializeAspNetForm(doc, form, findBtn);
    const actionAttr = form.getAttribute('action') || searchPath;
    const actionUrl = new URL(actionAttr, `${window.location.origin}${searchPath}`).href;

    const postRes = await fetchDoc(actionUrl, { method: 'POST', body });
    const links = Array.from(postRes.doc.querySelectorAll('#ppm-content table a[href*="/Locale/"], #ctl00_cphLeftColumn table a[href*="/Locale/"]'));

    const locations = [];
    const seenIds = new Set();
    const loc = getLang() === 'en' ? 'en' : 'pt-BR';

    for (const a of links) {
      const href = a.getAttribute('href') || '';
      const m = href.match(/\/Locale\/(\d+)(?:[/?#]|$)/i);
      if (!m?.[1]) continue;
      const localeId = m[1];
      if (seenIds.has(localeId)) continue;
      seenIds.add(localeId);
      const localeName = String(a.textContent || '').replace(/\s+/g, ' ').trim() || `Locale #${localeId}`;
      locations.push({
        id: localeId,
        url: new URL(href, window.location.origin).href,
        name: localeName,
        categoryId: String(catId)
      });
    }

    locations.sort((a, b) => a.name.localeCompare(b.name, loc, { sensitivity: 'base' }));
    return locations;
  }

  async function inspectLocalePage(localeUrl) {
    const { doc } = await fetchDoc(localeUrl);
    const isTagged = !!doc.querySelector('#ctl00_cphLeftColumn_ctl00_divGraffiti, [id$="_divGraffiti"]');

    let moveUrl = '';
    const moveTexts = ['mover-se para este local', 'move to this locale'];
    const moveLink = Array.from(doc.querySelectorAll('a')).find(a => {
      const txt = normalizeText(a.textContent);
      return moveTexts.includes(txt) || /\/Locale\/MoveToLocale\//i.test(a.getAttribute('href') || '');
    }) || doc.querySelector('img[src*="movetolocale"]')?.closest('a');

    if (moveLink) {
      const href = moveLink.getAttribute('href') || '';
      if (href && !/^javascript:/i.test(href)) {
        moveUrl = new URL(href, window.location.origin).href;
      }
    }

    const bodyText = normalizeText(doc.querySelector('#ppm-content, #ctl00_cphLeftColumn')?.textContent || '');
    const alreadyHere = !moveUrl && (
      bodyText.includes('voce ja esta aqui') ||
      bodyText.includes('you are already here')
    );

    const localeTitle = String(doc.querySelector('#ppm-content h1, #ctl00_cphLeftColumn h1')?.textContent || '')
      .replace(/\s+/g, ' ')
      .trim();

    return { isTagged, moveUrl, alreadyHere, localeTitle, doc };
  }

  async function moveToLocaleRemote(moveUrl) {
    const { doc } = await fetchDoc(moveUrl);
    const note = extractNotificationsText(doc);
    const errRx = /erro|error|n[ãa]o\s+(?:pode|é\s+poss[íi]vel|foi\s+poss[íi]vel)|imposs[íi]vel|ocupad|busy|preso|prison|jail|hospital|viaj|travel|fechad|closed|cannot|couldn't/i;
    if (note && errRx.test(note)) {
      return { ok: false, message: note.slice(0, 140) };
    }
    return { ok: true, message: note };
  }

  async function useSprayCanRemote(charId) {
    const itemsPath = charId ? `/World/Popmundo.aspx/Character/Items/${charId}` : '/World/Popmundo.aspx/Character/Items';
    const { doc, url: resolvedUrl } = await fetchDoc(itemsPath);
    const before = countAndFindSprayInDoc(doc);

    if (before.totalCount === 0) {
      return { ok: false, reason: 'no_spray', sprayCount: 0, totalUses: 0, message: t('Sem Lata de spray no inventário.', 'No Spray Can found in inventory.') };
    }
    if (!before.firstUseBtn) {
      return { ok: false, reason: 'no_button', sprayCount: before.totalCount, totalUses: before.totalUses, message: t('Botão Usar da Lata de spray indisponível.', 'Spray Can Use button unavailable.') };
    }

    const form = before.firstUseBtn.closest('form') || doc.querySelector('form');
    if (!form) {
      return { ok: false, reason: 'no_form', sprayCount: before.totalCount, totalUses: before.totalUses, message: t('Formulário de itens não encontrado.', 'Items form not found.') };
    }

    const body = serializeAspNetForm(doc, form, before.firstUseBtn);
    const actionAttr = form.getAttribute('action') || resolvedUrl;
    const postUrl = new URL(actionAttr, resolvedUrl).href;

    await sleep(CHECK_DELAY_MS);
    const postRes = await fetchDoc(postUrl, { method: 'POST', body });
    const after = countAndFindSprayInDoc(postRes.doc);
    const note = extractNotificationsText(postRes.doc);

    const cooldownRx = /esperar|aguardar|cooldown|recarga|recentemente|too\s+soon|wait|already\s+tagged|j[áa]\s+pich/i;
    const errorRx = /erro|error|n[ãa]o\s+(?:pode|é\s+poss[íi]vel|foi\s+poss[íi]vel|consigo)|imposs[íi]vel|cannot|couldn't|ocupad|busy|preso|jail|hospital|viaj|travel|proibid|not\s+allowed/i;

    if (note && (errorRx.test(note) || cooldownRx.test(note))) {
      return {
        ok: false,
        reason: cooldownRx.test(note) ? 'cooldown_or_tagged' : 'server_rejected',
        sprayCount: after.totalCount,
        totalUses: after.totalUses,
        message: note.slice(0, 160)
      };
    }

    return {
      ok: true,
      sprayCount: after.totalCount,
      totalUses: after.totalUses,
      message: note || t('Pichação realizada!', 'Graffiti tagged!')
    };
  }

  function findRenameButtonInDoc(doc) {
    const scope = doc.querySelector('#ctl00_cphLeftColumn, #ppm-content') || doc;
    const candidates = Array.from(scope.querySelectorAll('input[type="submit"], input[type="button"], button, a'));
    const labelOf = el => String(el.getAttribute('value') || el.value || el.textContent || el.getAttribute('title') || '').replace(/\s+/g, ' ').trim();

    const exact = candidates.find(el => /^(?:nomear|name)$/i.test(labelOf(el)));
    if (exact) return exact;

    return candidates.find(el => {
      const idOrName = `${el.getAttribute('id') || ''} ${el.getAttribute('name') || ''} ${labelOf(el)}`;
      if (/usar|\buse\b/i.test(idOrName)) return false;
      return /(?:nomear|btnName|btnRename|rename)/i.test(idOrName);
    }) || null;
  }

  function findRenameTextInputInDoc(doc) {
    const scope = doc.querySelector('#ctl00_cphLeftColumn, #ppm-content') || doc;
    const inputs = Array.from(scope.querySelectorAll('input[type="text"], input:not([type])'));
    return inputs.find(el => {
      if (el.disabled) return false;
      const meta = `${el.getAttribute('id') || ''} ${el.getAttribute('name') || ''}`;
      if (/search|filter/i.test(meta)) return false;
      return true;
    }) || null;
  }

  async function renameAllSpraysRemote(newName) {
    const cleanName = String(newName || '').replace(/\s+/g, ' ').trim();
    if (!cleanName) {
      setStatus(t('Digite o nome antes de clicar em Nomear.', 'Enter a name before clicking Name.'));
      return { renamed: 0 };
    }

    const itemsPath = activeChar.id ? `/World/Popmundo.aspx/Character/Items/${activeChar.id}` : '/World/Popmundo.aspx/Character/Items';
    const skippedItemIds = new Set();
    let renamed = 0;

    if (!charState.customSprayNames.some(n => normalizeText(n) === normalizeText(cleanName))) {
      charState.customSprayNames.push(cleanName);
    }
    charState.lastRenameText = cleanName;
    saveCharState(activeChar.id, charState);

    for (let step = 0; step < 50; step++) {
      const { doc: itemsDoc } = await fetchDoc(itemsPath);
      const info = countAndFindSprayInDoc(itemsDoc);
      const target = info.unnamedRows.find(entry => !skippedItemIds.has(entry.itemId || entry.itemHref));
      if (!target) break;

      if (target.itemId && !charState.knownSprayIds.includes(target.itemId)) {
        charState.knownSprayIds.push(target.itemId);
        saveCharState(activeChar.id, charState);
      }

      const skipKey = target.itemId || target.itemHref;
      const { doc: itemDoc, url: itemResolvedUrl } = await fetchDoc(target.itemHref);
      const openRenameBtn = findRenameButtonInDoc(itemDoc);

      if (!openRenameBtn) {
        skippedItemIds.add(skipKey);
        continue;
      }

      let renameStepRes;
      if (openRenameBtn.tagName === 'A') {
        const href = openRenameBtn.getAttribute('href') || '';
        if (!href || /^javascript:/i.test(href)) {
          skippedItemIds.add(skipKey);
          continue;
        }
        await sleep(CHECK_DELAY_MS);
        renameStepRes = await fetchDoc(new URL(href, itemResolvedUrl).href);
      } else {
        const form = openRenameBtn.closest('form') || itemDoc.querySelector('form');
        if (!form) {
          skippedItemIds.add(skipKey);
          continue;
        }
        const body = serializeAspNetForm(itemDoc, form, openRenameBtn);
        const postUrl = new URL(form.getAttribute('action') || itemResolvedUrl, itemResolvedUrl).href;
        await sleep(CHECK_DELAY_MS);
        renameStepRes = await fetchDoc(postUrl, { method: 'POST', body });
      }

      const nameInput = findRenameTextInputInDoc(renameStepRes.doc);
      const confirmBtn = findRenameButtonInDoc(renameStepRes.doc);
      if (!nameInput || !confirmBtn) {
        skippedItemIds.add(skipKey);
        continue;
      }

      const confirmForm = confirmBtn.closest('form') || nameInput.closest('form') || renameStepRes.doc.querySelector('form');
      if (!confirmForm) {
        skippedItemIds.add(skipKey);
        continue;
      }

      nameInput.value = cleanName;
      const confirmBody = serializeAspNetForm(renameStepRes.doc, confirmForm, confirmBtn);
      const confirmUrl = new URL(confirmForm.getAttribute('action') || renameStepRes.url, renameStepRes.url).href;

      await sleep(CHECK_DELAY_MS);
      const doneRes = await fetchDoc(confirmUrl, { method: 'POST', body: confirmBody });
      const note = extractNotificationsText(doneRes.doc);
      const errRx = /erro|error|n[ãa]o\s+(?:pode|é\s+poss[íi]vel|foi\s+poss[íi]vel)|imposs[íi]vel|inv[áa]lid|cannot|couldn't/i;

      if (note && errRx.test(note)) {
        addLog(`⚠️ ${target.itemName}: ${note.slice(0, 140)}`);
        skippedItemIds.add(skipKey);
        continue;
      }

      renamed += 1;
      setStatus(t(`Nomeando latas de spray... (${renamed})`, `Naming spray cans... (${renamed})`));
      await sleep(CHECK_DELAY_MS);
    }

    return { renamed };
  }

  function injectResources() {
    if (!document.getElementById(FA_ID)) {
      const link = document.createElement('link');
      link.id = FA_ID;
      link.rel = 'stylesheet';
      link.href = 'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css';
      document.head.appendChild(link);
    }

    if (!document.getElementById(STYLE_ID)) {
      const style = document.createElement('style');
      style.id = STYLE_ID;
      style.textContent = `
        #${ROOT_ID} {
          position: fixed;
          right: 16px;
          bottom: 16px;
          width: 348px;
          max-width: calc(100vw - 24px);
          background: #1a1d24;
          color: #e2e8f0;
          border: 1px solid #2e3442;
          border-radius: 12px;
          box-shadow: 0 14px 36px rgba(0, 0, 0, 0.55);
          font-family: 'Segoe UI', Roboto, Arial, sans-serif;
          font-size: 12px;
          z-index: 2147483647;
          overflow: hidden;
        }
        #${ROOT_ID} * { box-sizing: border-box; }
        #${ROOT_ID}.minimized .pmp-body { display: none; }
        #${ROOT_ID} .pmp-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          padding: 9px 11px;
          background: #14171d;
          border-bottom: 1px solid #2e3442;
          cursor: move;
          user-select: none;
        }
        #${ROOT_ID} .pmp-title-wrap {
          display: flex;
          align-items: center;
          gap: 8px;
          min-width: 0;
        }
        #${ROOT_ID} .pmp-title-icon {
          width: 24px;
          height: 24px;
          border-radius: 7px;
          background: rgba(56, 189, 248, 0.14);
          border: 1px solid rgba(56, 189, 248, 0.35);
          color: #38bdf8;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-size: 12px;
          flex-shrink: 0;
        }
        #${ROOT_ID} .pmp-title {
          font-weight: 700;
          font-size: 12.5px;
          color: #f8fafc;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        #${ROOT_ID} .pmp-ver {
          font-size: 10px;
          color: #94a3b8;
          margin-left: 4px;
          font-weight: 500;
        }
        #${ROOT_ID} .pmp-hdr-btns {
          display: flex;
          align-items: center;
          gap: 5px;
          flex-shrink: 0;
        }
        #${ROOT_ID} .pmp-icon-btn {
          background: #232834;
          border: 1px solid #333b4d;
          color: #cbd5e1;
          border-radius: 6px;
          height: 24px;
          padding: 0 7px;
          cursor: pointer;
          font-size: 10.5px;
          font-weight: 600;
          display: inline-flex;
          align-items: center;
          justify-content: center;
        }
        #${ROOT_ID} .pmp-icon-btn:hover { border-color: #38bdf8; color: #ffffff; }
        #${ROOT_ID} .pmp-close-btn {
          background: #3a1f24;
          border-color: #7c3541;
          color: #fecdd3;
        }
        #${ROOT_ID} .pmp-close-btn:hover {
          border-color: #fb7185;
          color: #ffffff;
        }
        #${ROOT_ID} .pmp-body {
          padding: 10px 11px;
          display: flex;
          flex-direction: column;
          gap: 8px;
          max-height: calc(100vh - 90px);
          overflow-y: auto;
        }
        #${ROOT_ID} .pmp-stats-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 6px;
        }
        #${ROOT_ID} .pmp-stat-card {
          background: #13161c;
          border: 1px solid #2a303d;
          border-radius: 8px;
          padding: 6px 8px;
          min-width: 0;
        }
        #${ROOT_ID} .pmp-stat-label {
          font-size: 9.5px;
          color: #94a3b8;
          text-transform: uppercase;
          letter-spacing: 0.3px;
        }
        #${ROOT_ID} .pmp-stat-val {
          font-size: 11.5px;
          font-weight: 700;
          color: #f1f5f9;
          margin-top: 2px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        #${ROOT_ID} .pmp-stat-val.is-warn { color: #fbbf24; }
        #${ROOT_ID} .pmp-stat-val.is-err { color: #f87171; }
        #${ROOT_ID} .pmp-stat-val.is-ok { color: #4ade80; }
        #${ROOT_ID} .pmp-stat-pills {
          display: flex;
          align-items: center;
          gap: 4px;
          margin-top: 3px;
          flex-wrap: wrap;
        }
        #${ROOT_ID} .pmp-pill {
          display: inline-flex;
          align-items: center;
          gap: 3px;
          padding: 1px 6px;
          border-radius: 999px;
          font-size: 10.5px;
          font-weight: 700;
          line-height: 1.35;
          border: 1px solid #334155;
          background: #1e293b;
          color: #cbd5e1;
        }
        #${ROOT_ID} .pmp-pill.is-ok {
          background: rgba(22, 163, 74, 0.18);
          border-color: rgba(74, 222, 128, 0.42);
          color: #4ade80;
        }
        #${ROOT_ID} .pmp-pill.is-already {
          background: rgba(56, 189, 248, 0.14);
          border-color: rgba(56, 189, 248, 0.35);
          color: #7dd3fc;
        }
        #${ROOT_ID} .pmp-pill.is-skip {
          background: rgba(148, 163, 184, 0.1);
          border-color: rgba(148, 163, 184, 0.28);
          color: #94a3b8;
        }
        #${ROOT_ID} .pmp-pill.is-skip.has-val {
          background: rgba(245, 158, 11, 0.18);
          border-color: rgba(251, 191, 36, 0.42);
          color: #fbbf24;
        }
        #${ROOT_ID} .pmp-card {
          background: #151820;
          border: 1px solid #2a303d;
          border-radius: 8px;
          padding: 8px;
          display: flex;
          flex-direction: column;
          gap: 6px;
        }
        #${ROOT_ID} details.pmp-collapsible {
          background: #151820;
          border: 1px solid #2a303d;
          border-radius: 8px;
          overflow: hidden;
        }
        #${ROOT_ID} details.pmp-collapsible > summary {
          list-style: none;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          padding: 7px 9px;
          cursor: pointer;
          user-select: none;
        }
        #${ROOT_ID} details.pmp-collapsible > summary::-webkit-details-marker {
          display: none;
        }
        #${ROOT_ID} details.pmp-collapsible > summary:hover {
          background: rgba(255, 255, 255, 0.03);
        }
        #${ROOT_ID} .pmp-summary-left {
          display: flex;
          align-items: center;
          gap: 6px;
          min-width: 0;
          flex: 1;
        }
        #${ROOT_ID} .pmp-summary-badge {
          font-size: 10px;
          color: #94a3b8;
          background: #11141b;
          border: 1px solid #2b3240;
          border-radius: 999px;
          padding: 1px 7px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          max-width: 148px;
        }
        #${ROOT_ID} .pmp-chevron {
          font-size: 10px;
          color: #94a3b8;
          transition: transform 0.16s ease;
          flex-shrink: 0;
        }
        #${ROOT_ID} details.pmp-collapsible[open] .pmp-chevron {
          transform: rotate(180deg);
          color: #38bdf8;
        }
        #${ROOT_ID} .pmp-details-body {
          padding: 7px 8px 8px 8px;
          border-top: 1px solid #232834;
          display: flex;
          flex-direction: column;
          gap: 6px;
        }
        #${ROOT_ID} .pmp-card-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 6px;
          flex-wrap: wrap;
        }
        #${ROOT_ID} .pmp-label {
          font-size: 11px;
          font-weight: 600;
          color: #cbd5e1;
        }
        #${ROOT_ID} .pmp-mini-actions {
          display: flex;
          gap: 4px;
        }
        #${ROOT_ID} .pmp-mini-btn {
          background: #232834;
          border: 1px solid #353d50;
          color: #cbd5e1;
          border-radius: 5px;
          padding: 2px 6px;
          font-size: 10px;
          cursor: pointer;
        }
        #${ROOT_ID} .pmp-mini-btn:hover:not(:disabled) { border-color: #38bdf8; color: #fff; }
        #${ROOT_ID} .pmp-mini-btn:disabled { opacity: 0.45; cursor: not-allowed; }
        #${ROOT_ID} .pmp-input {
          width: 100%;
          background: #101318;
          border: 1px solid #2f3746;
          border-radius: 6px;
          color: #e2e8f0;
          padding: 5px 8px;
          font-size: 11px;
          outline: none;
        }
        #${ROOT_ID} .pmp-input:focus { border-color: #38bdf8; }
        #${ROOT_ID} .pmp-cat-list {
          max-height: 122px;
          overflow-y: auto;
          background: #101318;
          border: 1px solid #272d3a;
          border-radius: 6px;
          padding: 4px;
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 3px;
        }
        #${ROOT_ID} .pmp-cat-item {
          display: flex;
          align-items: center;
          gap: 5px;
          padding: 3px 5px;
          border-radius: 4px;
          cursor: pointer;
          font-size: 10.5px;
          color: #cbd5e1;
          user-select: none;
        }
        #${ROOT_ID} .pmp-cat-item:hover { background: #1c222d; }
        #${ROOT_ID} .pmp-cat-item input { margin: 0; accent-color: #38bdf8; }
        #${ROOT_ID} .pmp-cat-item span {
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        #${ROOT_ID} .pmp-row {
          display: flex;
          align-items: center;
          gap: 6px;
        }
        #${ROOT_ID} .pmp-cooldown-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
        }
        #${ROOT_ID} .pmp-cooldown-row input {
          width: 72px;
          text-align: center;
        }
        #${ROOT_ID} .pmp-status-box {
          background: #11141b;
          border: 1px solid #2b3240;
          border-left: 3px solid #38bdf8;
          border-radius: 7px;
          padding: 7px 9px;
          font-size: 11px;
          color: #e2e8f0;
          line-height: 1.35;
        }
        #${ROOT_ID} .pmp-progress-line {
          font-size: 10.5px;
          color: #94a3b8;
          display: flex;
          justify-content: space-between;
          gap: 8px;
        }
        #${ROOT_ID} .pmp-btn-row {
          display: grid;
          grid-template-columns: 1fr auto;
          gap: 6px;
        }
        #${ROOT_ID} .pmp-btn-primary {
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
        #${ROOT_ID} .pmp-btn-primary.is-running { background: #dc2626; }
        #${ROOT_ID} .pmp-btn-primary:hover:not(:disabled) { filter: brightness(1.08); }
        #${ROOT_ID} .pmp-btn-sec {
          border: 1px solid #333b4d;
          border-radius: 7px;
          padding: 8px 10px;
          font-weight: 600;
          font-size: 11px;
          color: #cbd5e1;
          background: #232834;
          cursor: pointer;
        }
        #${ROOT_ID} .pmp-btn-sec:hover:not(:disabled) { border-color: #38bdf8; color: #fff; }
        #${ROOT_ID} .pmp-btn-sec:disabled { opacity: 0.45; cursor: not-allowed; }
        #${ROOT_ID} .pmp-log-box {
          height: 128px;
          overflow-y: auto;
          background: #101318;
          border: 1px solid #272d3a;
          border-radius: 6px;
          padding: 6px;
          font-size: 10px;
          color: #cbd5e1;
          line-height: 1.38;
        }
        #${ROOT_ID} .pmp-log-entry {
          padding: 2px 0;
          border-bottom: 1px dashed #232936;
          word-break: break-word;
        }
        #${ROOT_ID} .pmp-log-entry:last-child { border-bottom: none; }
        #${ROOT_ID} .pmp-footer {
          padding: 6px 10px;
          background: #14171d;
          border-top: 1px solid #2a303d;
          text-align: center;
          font-size: 10px;
          color: #94a3b8;
        }
      `;
      document.head.appendChild(style);
    }
  }

  let activeChar = { id: '', name: '' };
  let charState = defaultCharState();
  let isLogicRunning = false;
  let isRenamingSprays = false;
  let tickTimer = null;
  let categorySearchText = '';
  let onFecharCallback = null;
  let mountToken = 0;
  let instanciaAtiva = null;
  let lastShownNotifCount = null;

  function isMounted(expectedToken) {
    return mountToken === expectedToken && Boolean(document.getElementById(ROOT_ID));
  }

  function addLog(message) {
    const time = new Date().toLocaleTimeString(getLang() === 'en' ? 'en-US' : 'pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
    charState.logs.unshift({ time, message: String(message || '') });
    if (charState.logs.length > 120) charState.logs = charState.logs.slice(0, 120);
    saveCharState(activeChar.id, charState);
    renderLogs();
  }

  function renderLogs() {
    const el = document.getElementById('pmp-log-box');
    if (!el) return;
    if (!charState.logs.length) {
      el.innerHTML = `<div style="color:#64748b;">${escapeHtml(t('Nenhuma atividade registrada ainda.', 'No activity logged yet.'))}</div>`;
      return;
    }
    el.innerHTML = charState.logs
      .map(entry => `<div class="pmp-log-entry"><span style="color:#38bdf8;">[${escapeHtml(entry.time)}]</span> ${escapeHtml(entry.message)}</div>`)
      .join('');
  }

  function setStatus(message) {
    const el = document.getElementById('pmp-status');
    if (el) el.textContent = String(message || '');
  }

  function resetQueueProgressState() {
    charState.locations = null;
    charState.categoryQueue = null;
    charState.currentCategoryId = '';
    charState.visitedLocaleIds = [];
    charState.currentIndex = 0;
  }

  function renderCategories() {
    const listEl = document.getElementById('pmp-cat-list');
    if (!listEl) return;
    const lang = getLang();
    const q = normalizeText(categorySearchText);
    const selectedSet = new Set(charState.selectedCategories || []);
    const items = getSortedCategories().filter(cat => {
      if (!q) return true;
      return normalizeText(cat.pt).includes(q) || normalizeText(cat.en).includes(q);
    });

    listEl.innerHTML = items.map(cat => {
      const label = lang === 'en' ? cat.en : cat.pt;
      const checked = selectedSet.has(cat.id) ? 'checked' : '';
      const disabled = charState.isRunning ? 'disabled' : '';
      return `
        <label class="pmp-cat-item" title="${escapeHtml(label)}">
          <input type="checkbox" value="${escapeHtml(cat.id)}" ${checked} ${disabled}>
          <span>${escapeHtml(label)}</span>
        </label>
      `;
    }).join('');

    listEl.querySelectorAll('input[type="checkbox"]').forEach(cb => {
      cb.addEventListener('change', () => {
        const next = new Set(charState.selectedCategories || []);
        if (cb.checked) next.add(cb.value);
        else next.delete(cb.value);
        charState.selectedCategories = Array.from(next);
        resetQueueProgressState();
        saveCharState(activeChar.id, charState);
        renderHeaderStats();
      });
    });
  }

  function renderHeaderStats() {
    const charEl = document.getElementById('pmp-stat-char');
    const cityEl = document.getElementById('pmp-stat-city');
    const sprayEl = document.getElementById('pmp-stat-spray');
    const taggedEl = document.getElementById('pmp-stat-tagged');
    const progressLeft = document.getElementById('pmp-prog-left');
    const progressRight = document.getElementById('pmp-prog-right');
    const startBtn = document.getElementById('pmp-start-btn');
    const resetBtn = document.getElementById('pmp-reset-btn');
    const cooldownInput = document.getElementById('pmp-cooldown-input');

    if (charEl) {
      charEl.textContent = activeChar.name
        ? `${activeChar.name}`
        : (activeChar.id ? `#${activeChar.id}` : '—');
    }

    if (cityEl) {
      cityEl.textContent = charState.cityName || t('Não detectada', 'Not detected');
    }

    if (sprayEl) {
      const cnt = charState.sprayCount;
      const uses = charState.sprayUses;
      sprayEl.classList.remove('is-warn', 'is-err', 'is-ok');
      if (cnt === null || cnt === undefined) {
        sprayEl.textContent = t('Não verificado', 'Unchecked');
      } else if (cnt === 0) {
        sprayEl.textContent = `0 ${t('latas', 'cans')}`;
        sprayEl.classList.add('is-err');
      } else {
        const cansLabel = cnt === 1 ? `1 ${t('lata', 'can')}` : `${cnt} ${t('latas', 'cans')}`;
        const usesLabel = typeof uses === 'number' && uses > 0
          ? ` (${uses} ${t(uses === 1 ? 'uso' : 'usos', uses === 1 ? 'use' : 'uses')})`
          : '';
        sprayEl.textContent = `${cansLabel}${usesLabel}`;
        if ((typeof uses === 'number' && uses <= 3) || (cnt === 1 && uses === null)) {
          sprayEl.classList.add('is-warn');
        } else {
          sprayEl.classList.add('is-ok');
        }
      }
    }

    if (taggedEl) {
      const s = charState.stats || {};
      const okCount = Number(s.taggedNow || 0);
      const alreadyCount = Number(s.alreadyTagged || 0);
      const skipCount = Number(s.skipped || 0);
      const okTip = t(`Pichados agora: ${okCount}`, `Tagged now: ${okCount}`);
      const alreadyTip = t(`Já estavam pichados: ${alreadyCount}`, `Already tagged: ${alreadyCount}`);
      const skipTip = t(`Falhas / pulados: ${skipCount}`, `Skipped / errors: ${skipCount}`);
      taggedEl.innerHTML = `
        <span class="pmp-pill is-ok" title="${escapeHtml(okTip)}"><i class="fa-solid fa-check"></i>${okCount}</span>
        <span class="pmp-pill is-already" title="${escapeHtml(alreadyTip)}"><i class="fa-solid fa-forward-step"></i>${alreadyCount}</span>
        <span class="pmp-pill is-skip ${skipCount > 0 ? 'has-val' : ''}" title="${escapeHtml(skipTip)}"><i class="fa-solid fa-triangle-exclamation"></i>${skipCount}</span>
      `;
    }

    if (progressLeft && progressRight) {
      const total = Array.isArray(charState.locations) ? charState.locations.length : 0;
      const cur = Math.min(charState.currentIndex || 0, total);
      const pendingCats = Array.isArray(charState.categoryQueue) ? charState.categoryQueue.length : 0;
      if (total) {
        const catName = charState.currentCategoryId ? getCategoryLabel(charState.currentCategoryId) : t('Locais', 'Locales');
        const extra = pendingCats ? ` • ${pendingCats} ${t('cat. na fila', 'cat. queued')}` : '';
        progressLeft.textContent = `${catName}: ${cur}/${total}${extra}`;
        progressLeft.title = pendingCats
          ? t(`Categoria atual: ${catName} (${cur} de ${total} locais) | ${pendingCats} categoria(s) restante(s) na fila`, `Current category: ${catName} (${cur} of ${total} locales) | ${pendingCats} remaining category(ies) in queue`)
          : t(`Categoria atual: ${catName} (${cur} de ${total} locais)`, `Current category: ${catName} (${cur} of ${total} locales)`);
      } else {
        progressLeft.textContent = `${t('Categorias', 'Categories')}: ${(charState.selectedCategories || []).length}`;
        progressLeft.title = '';
      }
      const curLoc = total && charState.locations[cur] ? charState.locations[cur].name : '';
      progressRight.textContent = curLoc || (charState.stats?.skipped ? `${t('Pulados', 'Skipped')}: ${charState.stats.skipped}` : '');
    }

    if (startBtn) {
      startBtn.classList.toggle('is-running', !!charState.isRunning);
      startBtn.innerHTML = charState.isRunning
        ? `<i class="fa-solid fa-pause"></i><span>${escapeHtml(t('Pausar', 'Pause'))}</span>`
        : `<i class="fa-solid fa-play"></i><span>${escapeHtml(t('Iniciar', 'Start'))}</span>`;
    }

    if (resetBtn) {
      resetBtn.disabled = !!charState.isRunning;
    }

    ['pmp-cat-all', 'pmp-cat-common', 'pmp-cat-none', 'pmp-rename-btn'].forEach(id => {
      const b = document.getElementById(id);
      if (b) b.disabled = !!(charState.isRunning || isRenamingSprays);
    });
    if (cooldownInput) cooldownInput.disabled = !!(charState.isRunning || isRenamingSprays);
    const renameInput = document.getElementById('pmp-rename-input');
    if (renameInput) renameInput.disabled = !!(charState.isRunning || isRenamingSprays);
    if (startBtn) startBtn.disabled = !!isRenamingSprays;

    const renameSummary = document.getElementById('pmp-rename-summary');
    if (renameSummary) {
      const savedTag = String(renameInput?.value || charState.lastRenameText || (charState.customSprayNames || [])[0] || '').trim();
      renameSummary.textContent = savedTag || t('Opcional', 'Optional');
    }

    const catsSummary = document.getElementById('pmp-cats-summary');
    if (catsSummary) {
      const selCount = (charState.selectedCategories || []).length;
      const cdVal = getCooldownSeconds();
      catsSummary.textContent = `${selCount} ${t('sel.', 'sel.')} · ${cdVal}s`;
    }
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
    setText('.pmp-title-text', t('Char - Pichador', 'Char - Tagging'));
    setTitle('#pmp-min-btn', t('Minimizar / Expandir', 'Minimize / Expand'));
    setTitle('#pmp-close-btn', t('Fechar módulo', 'Close module'));
    setText('[data-i18n="lbl-char"]', t('Personagem', 'Character'));
    setText('[data-i18n="lbl-city"]', t('Cidade atual', 'Current city'));
    setText('[data-i18n="lbl-spray"]', t('Latas de spray', 'Spray cans'));
    setText('[data-i18n="lbl-count"]', t('Resumo', 'Summary'));
    setText('[data-i18n="lbl-rename"]', t('Nomear latas de spray:', 'Name spray cans:'));
    setText('#pmp-rename-btn span', t('Nomear', 'Name'));
    setText('[data-i18n="lbl-cats"]', t('Categorias alvo:', 'Target categories:'));
    setText('#pmp-cat-common', t('Comuns', 'Common'));
    setText('#pmp-cat-all', t('Todas', 'All'));
    setText('#pmp-cat-none', t('Limpar', 'Clear'));
    setText('[data-i18n="lbl-cd"]', t('Cooldown (seg):', 'Cooldown (sec):'));
    setText('#pmp-reset-btn', t('Reiniciar fila', 'Reset queue'));
    setText('[data-i18n="lbl-log"]', t('Log de atividades', 'Activity log'));
    setText('#pmp-clear-log', t('Limpar', 'Clear'));
    setText('.pmp-footer', t('Atualizado por Arcilio (Criado por Popper)', 'Updated by Arcilio (Created by Popper)'));

    const statusEl = root.querySelector('#pmp-status');
    if (statusEl && (statusEl.textContent === 'Pronto.' || statusEl.textContent === 'Ready.')) {
      statusEl.textContent = t('Pronto.', 'Ready.');
    }

    const renameInput = root.querySelector('#pmp-rename-input');
    if (renameInput) {
      renameInput.placeholder = t('Digite o nome para as latas...', 'Enter name for the cans...');
      if (!renameInput.value && charState.lastRenameText) {
        renameInput.value = charState.lastRenameText;
      }
    }

    const searchInput = root.querySelector('#pmp-cat-search');
    if (searchInput) searchInput.placeholder = t('Filtrar categoria...', 'Filter category...');

    renderCategories();
    renderHeaderStats();
    renderLogs();
  }

  async function refreshCharCityAndSprays({ logInfo = true } = {}) {
    const tokenAtStart = mountToken;
    setStatus(t('Verificando cidade e inventário...', 'Checking city and inventory...'));
    const [{ cityId, cityName }, itemsRes] = await Promise.all([
      detectCurrentCityRemote(),
      fetchDoc(activeChar.id ? `/World/Popmundo.aspx/Character/Items/${activeChar.id}` : '/World/Popmundo.aspx/Character/Items')
    ]);
    if (!isMounted(tokenAtStart)) return { cityId, cityName, sprayCount: 0, totalUses: 0 };

    const sprayInfo = countAndFindSprayInDoc(itemsRes.doc);

    if (charState.cityId && charState.cityId !== cityId) {
      resetQueueProgressState();
      addLog(t(`Cidade mudou para ${cityName}. Fila reiniciada.`, `City changed to ${cityName}. Queue reset.`));
    }

    charState.cityId = cityId;
    charState.cityName = cityName;
    charState.sprayCount = sprayInfo.totalCount;
    charState.sprayUses = sprayInfo.totalUses;
    saveCharState(activeChar.id, charState);
    renderHeaderStats();

    if (logInfo) {
      const usesSuffix = typeof sprayInfo.totalUses === 'number' && sprayInfo.totalUses > 0
        ? ` (${sprayInfo.totalUses} ${t(sprayInfo.totalUses === 1 ? 'uso' : 'usos', sprayInfo.totalUses === 1 ? 'use' : 'uses')})`
        : '';
      addLog(t(
        `Cidade: ${cityName} | Latas de spray: ${sprayInfo.totalCount}${usesSuffix}.`,
        `City: ${cityName} | Spray cans: ${sprayInfo.totalCount}${usesSuffix}.`
      ));
    }
    setStatus(t('Pronto.', 'Ready.'));
    return { cityId, cityName, sprayCount: sprayInfo.totalCount, totalUses: sprayInfo.totalUses };
  }

  async function runStep(expectedToken = mountToken) {
    if (isLogicRunning || !charState.isRunning || !isMounted(expectedToken)) return;
    if (Date.now() < (charState.cooldownEnd || 0)) return;

    isLogicRunning = true;
    try {
      const detectedChar = await resolveActiveCharacter();
      if (!isMounted(expectedToken) || !charState.isRunning) return;

      if (detectedChar.id !== activeChar.id) {
        activeChar = detectedChar;
        charState = loadCharState(activeChar.id);
        renderCategories();
        renderHeaderStats();
        renderLogs();
      }

      if (!charState.isRunning) return;

      const { cityId, cityName, sprayCount } = await refreshCharCityAndSprays({ logInfo: false });
      if (!isMounted(expectedToken) || !charState.isRunning) return;

      if (sprayCount <= 0) {
        charState.isRunning = false;
        saveCharState(activeChar.id, charState);
        renderHeaderStats();
        addLog(t('Nenhuma Lata de spray encontrada no inventário. Script pausado.', 'No Spray Can found in inventory. Script paused.'));
        setStatus(t('❌ Sem lata de spray no inventário.', '❌ No spray can in inventory.'));
        return;
      }

      while (charState.isRunning && isMounted(expectedToken)) {
        if (!Array.isArray(charState.locations) || charState.currentIndex >= charState.locations.length) {
          if (!Array.isArray(charState.categoryQueue)) {
            const orderedCats = sortedSelectedCategoryIds(charState.selectedCategories);
            if (!orderedCats.length) {
              charState.isRunning = false;
              saveCharState(activeChar.id, charState);
              renderCategories();
              renderHeaderStats();
              setStatus(t('Selecione ao menos uma categoria.', 'Select at least one category.'));
              return;
            }
            charState.categoryQueue = orderedCats;
            charState.visitedLocaleIds = [];
            charState.stats = { checked: 0, alreadyTagged: 0, taggedNow: 0, skipped: 0 };
            saveCharState(activeChar.id, charState);
          }

          if (!charState.categoryQueue.length) {
            charState.isRunning = false;
            resetQueueProgressState();
            saveCharState(activeChar.id, charState);
            renderCategories();
            renderHeaderStats();
            addLog(t('🎉 Fila concluída para todos os locais selecionados!', '🎉 Finished checking all selected locales!'));
            setStatus(t('🏁 Fila finalizada!', '🏁 Queue finished!'));
            return;
          }

          const nextCatId = String(charState.categoryQueue.shift());
          const catLabel = getCategoryLabel(nextCatId);
          charState.currentCategoryId = nextCatId;
          setStatus(t(`Buscando ${catLabel} em ${cityName}...`, `Searching ${catLabel} in ${cityName}...`));
          renderHeaderStats();

          const found = await fetchLocationsForSingleCategory(cityId, nextCatId);
          if (!isMounted(expectedToken) || !charState.isRunning) return;

          const visitedSet = new Set((charState.visitedLocaleIds || []).map(String));
          const uniqueFound = found.filter(item => !visitedSet.has(String(item.id)));

          charState.locations = uniqueFound;
          charState.currentIndex = 0;
          saveCharState(activeChar.id, charState);
          renderHeaderStats();
          addLog(t(
            `🔎 ${catLabel}: ${uniqueFound.length} local(is) encontrado(s).`,
            `🔎 ${catLabel}: ${uniqueFound.length} locale(s) found.`
          ));

          if (!uniqueFound.length) {
            continue;
          }
        }

        const loc = charState.locations[charState.currentIndex];
        if (loc?.id && !(charState.visitedLocaleIds || []).includes(String(loc.id))) {
          if (!Array.isArray(charState.visitedLocaleIds)) charState.visitedLocaleIds = [];
          charState.visitedLocaleIds.push(String(loc.id));
        }

        setStatus(t(`Verificando ${loc.name}...`, `Checking ${loc.name}...`));
        renderHeaderStats();

        let inspection;
        try {
          inspection = await inspectLocalePage(loc.url);
        } catch (err) {
          if (!isMounted(expectedToken)) return;
          charState.stats.skipped += 1;
          charState.currentIndex += 1;
          saveCharState(activeChar.id, charState);
          addLog(t(`⚠️ Erro ao abrir ${loc.name}: ${err.message}`, `⚠️ Error opening ${loc.name}: ${err.message}`));
          continue;
        }
        if (!isMounted(expectedToken) || !charState.isRunning) return;

        charState.stats.checked += 1;

        if (inspection.isTagged) {
          charState.stats.alreadyTagged += 1;
          charState.currentIndex += 1;
          saveCharState(activeChar.id, charState);
          renderHeaderStats();
          addLog(t(`⏭️ ${loc.name}: já está pichado.`, `⏭️ ${loc.name}: already tagged.`));
          continue;
        }

        if (!inspection.moveUrl && !inspection.alreadyHere) {
          charState.stats.skipped += 1;
          charState.currentIndex += 1;
          saveCharState(activeChar.id, charState);
          renderHeaderStats();
          addLog(t(`⏭️ ${loc.name}: sem link de movimento disponível.`, `⏭️ ${loc.name}: no move link available.`));
          continue;
        }

        if (inspection.moveUrl) {
          setStatus(t(`Movendo para ${loc.name}...`, `Moving to ${loc.name}...`));
          const moveRes = await moveToLocaleRemote(inspection.moveUrl);
          if (!isMounted(expectedToken)) return;
          if (!moveRes.ok) {
            charState.stats.skipped += 1;
            charState.currentIndex += 1;
            saveCharState(activeChar.id, charState);
            renderHeaderStats();
            addLog(t(`❌ Falha ao mover para ${loc.name}: ${moveRes.message}`, `❌ Failed moving to ${loc.name}: ${moveRes.message}`));
            continue;
          }
          charState.lastBgActionAt = Date.now();
          saveCharState(activeChar.id, charState);
        }

        if (!isMounted(expectedToken) || !charState.isRunning) return;

        setStatus(t(`Usando Lata de spray em ${loc.name}...`, `Using Spray Can at ${loc.name}...`));
        const sprayRes = await useSprayCanRemote(activeChar.id);
        if (!isMounted(expectedToken)) return;

        charState.sprayCount = sprayRes.sprayCount;
        charState.sprayUses = sprayRes.totalUses;

        if (!sprayRes.ok) {
          if (sprayRes.reason === 'no_spray') {
            charState.isRunning = false;
            saveCharState(activeChar.id, charState);
            renderHeaderStats();
            addLog(`❌ ${sprayRes.message}`);
            setStatus(`❌ ${sprayRes.message}`);
            return;
          }

          charState.stats.skipped += 1;
          charState.currentIndex += 1;
          saveCharState(activeChar.id, charState);
          renderHeaderStats();
          addLog(`⚠️ ${loc.name}: ${sprayRes.message}`);

          if (sprayRes.reason === 'cooldown_or_tagged') {
            const cdSec = getCooldownSeconds();
            charState.cooldownEnd = Date.now() + cdSec * 1000;
            saveCharState(activeChar.id, charState);
            return;
          }

          continue;
        }

        charState.stats.taggedNow += 1;
        charState.currentIndex += 1;
        charState.lastBgActionAt = Date.now();
        charState.pendingNotifCount = (Number(charState.pendingNotifCount) || 0) + 1;
        const cdSec = getCooldownSeconds();
        charState.cooldownEnd = Date.now() + cdSec * 1000;
        saveCharState(activeChar.id, charState);
        renderHeaderStats();
        const usesMsg = typeof sprayRes.totalUses === 'number' && sprayRes.totalUses > 0
          ? ` · ${sprayRes.totalUses} ${t(sprayRes.totalUses === 1 ? 'uso restante' : 'usos restantes', sprayRes.totalUses === 1 ? 'use left' : 'uses left')}`
          : '';
        addLog(t(
          `✅ Pichado: ${loc.name} (restam ${sprayRes.sprayCount} lata(s)${usesMsg}).`,
          `✅ Tagged: ${loc.name} (${sprayRes.sprayCount} can(s) left${usesMsg}).`
        ));
        return;
      }
    } catch (error) {
      if (!isMounted(expectedToken)) return;
      addLog(`❌ ${error.message || error}`);
      setStatus(`❌ ${error.message || error}`);
      charState.isRunning = false;
      saveCharState(activeChar.id, charState);
      renderCategories();
      renderHeaderStats();
    } finally {
      isLogicRunning = false;
    }
  }

  function tick(expectedToken = mountToken) {
    if (!isMounted(expectedToken) || !charState.isRunning) return;
    const now = Date.now();
    if (now < (charState.cooldownEnd || 0)) {
      const totalSec = Math.max(0, Math.ceil((charState.cooldownEnd - now) / 1000));
      const mins = Math.floor(totalSec / 60);
      const secs = totalSec % 60;
      setStatus(t(
        `⏳ Cooldown: ${mins}m ${String(secs).padStart(2, '0')}s`,
        `⏳ Cooldown: ${mins}m ${String(secs).padStart(2, '0')}s`
      ));
      return;
    }
    if (!isLogicRunning) {
      runStep(expectedToken);
    }
  }

  function buildUI(expectedToken) {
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

    root.innerHTML = `
      <div class="pmp-header" id="pmp-drag-handle">
        <div class="pmp-title-wrap">
          <span class="pmp-title-icon"><i class="fa-solid fa-spray-can-sparkles"></i></span>
          <div class="pmp-title">
            <span class="pmp-title-text">Char - Pichador</span>
          </div>
        </div>
        <div class="pmp-hdr-btns">
          <button id="pmp-min-btn" class="pmp-icon-btn" type="button" title="Minimizar / Expandir"><i class="fa-solid ${root.classList.contains('minimized') ? 'fa-plus' : 'fa-minus'}"></i></button>
          <button id="pmp-close-btn" class="pmp-icon-btn pmp-close-btn" type="button" title="Fechar módulo"><i class="fa-solid fa-xmark"></i></button>
        </div>
      </div>

      <div class="pmp-body">
        <div class="pmp-stats-grid">
          <div class="pmp-stat-card">
            <div class="pmp-stat-label" data-i18n="lbl-char">Personagem</div>
            <div class="pmp-stat-val" id="pmp-stat-char">—</div>
          </div>
          <div class="pmp-stat-card">
            <div class="pmp-stat-label" data-i18n="lbl-city">Cidade atual</div>
            <div class="pmp-stat-val" id="pmp-stat-city">—</div>
          </div>
          <div class="pmp-stat-card">
            <div class="pmp-stat-label" data-i18n="lbl-spray">Latas de spray</div>
            <div class="pmp-stat-val" id="pmp-stat-spray">—</div>
          </div>
          <div class="pmp-stat-card">
            <div class="pmp-stat-label" data-i18n="lbl-count">Resumo</div>
            <div class="pmp-stat-pills" id="pmp-stat-tagged"></div>
          </div>
        </div>

        <details id="pmp-rename-card" class="pmp-collapsible">
          <summary>
            <div class="pmp-summary-left">
              <span class="pmp-label" data-i18n="lbl-rename">Nomear latas de spray:</span>
              <span id="pmp-rename-summary" class="pmp-summary-badge"></span>
            </div>
            <i class="fa-solid fa-chevron-down pmp-chevron" aria-hidden="true"></i>
          </summary>
          <div class="pmp-details-body">
            <div class="pmp-row">
              <input id="pmp-rename-input" class="pmp-input" type="text" placeholder="Digite o nome para as latas..." style="flex:1;min-width:0;">
              <button id="pmp-rename-btn" class="pmp-btn-sec" type="button" style="padding:5px 10px;white-space:nowrap;flex-shrink:0;"><i class="fa-solid fa-tag"></i> <span>Nomear</span></button>
            </div>
          </div>
        </details>

        <details id="pmp-cats-card" class="pmp-collapsible">
          <summary>
            <div class="pmp-summary-left">
              <span class="pmp-label" data-i18n="lbl-cats">Categorias alvo:</span>
              <span id="pmp-cats-summary" class="pmp-summary-badge"></span>
            </div>
            <i class="fa-solid fa-chevron-down pmp-chevron" aria-hidden="true"></i>
          </summary>
          <div class="pmp-details-body">
            <div class="pmp-card-top">
              <div class="pmp-mini-actions">
                <button id="pmp-cat-common" class="pmp-mini-btn" type="button">Comuns</button>
                <button id="pmp-cat-all" class="pmp-mini-btn" type="button">Todas</button>
                <button id="pmp-cat-none" class="pmp-mini-btn" type="button">Limpar</button>
              </div>
            </div>
            <input id="pmp-cat-search" class="pmp-input" type="text" placeholder="Filtrar categoria...">
            <div id="pmp-cat-list" class="pmp-cat-list"></div>
            <div class="pmp-cooldown-row">
              <span class="pmp-label" data-i18n="lbl-cd">Cooldown (seg):</span>
              <input id="pmp-cooldown-input" class="pmp-input" type="number" min="10" max="3600" value="${getCooldownSeconds()}">
            </div>
          </div>
        </details>

        <div id="pmp-status" class="pmp-status-box">Pronto.</div>
        <div class="pmp-progress-line">
          <span id="pmp-prog-left"></span>
          <span id="pmp-prog-right" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:170px;"></span>
        </div>

        <div class="pmp-btn-row">
          <button id="pmp-start-btn" class="pmp-btn-primary" type="button"></button>
          <button id="pmp-reset-btn" class="pmp-btn-sec" type="button">Reiniciar fila</button>
        </div>

        <div class="pmp-card">
          <div class="pmp-card-top">
            <span class="pmp-label" data-i18n="lbl-log">Log de atividades</span>
            <button id="pmp-clear-log" class="pmp-mini-btn" type="button">Limpar</button>
          </div>
          <div id="pmp-log-box" class="pmp-log-box"></div>
        </div>
      </div>

      <div class="pmp-footer">Atualizado por Arcilio (Criado por Popper)</div>
    `;

    const alvo = document.body || document.documentElement;
    if (!alvo) return;
    alvo.appendChild(root);

    const renameCard = root.querySelector('#pmp-rename-card');
    const catsCard = root.querySelector('#pmp-cats-card');
    if (renameCard) {
      const savedRenameOpen = storeGet(STORAGE_KEYS.renameOpen, false);
      renameCard.open = Boolean(savedRenameOpen) && !charState.isRunning;
      renameCard.addEventListener('toggle', () => {
        storeSet(STORAGE_KEYS.renameOpen, Boolean(renameCard.open));
      });
    }
    if (catsCard) {
      const savedCatsOpen = storeGet(STORAGE_KEYS.catsOpen, null);
      catsCard.open = savedCatsOpen === null ? !charState.isRunning : Boolean(savedCatsOpen) && !charState.isRunning;
      catsCard.addEventListener('toggle', () => {
        storeSet(STORAGE_KEYS.catsOpen, Boolean(catsCard.open));
      });
    }

    root.querySelector('#pmp-min-btn').addEventListener('click', () => {
      const minimized = root.classList.toggle('minimized');
      storeSet(STORAGE_KEYS.minimized, minimized);
      const icon = root.querySelector('#pmp-min-btn i');
      if (icon) icon.className = `fa-solid ${minimized ? 'fa-plus' : 'fa-minus'}`;
    });

    root.querySelector('#pmp-close-btn').addEventListener('click', () => {
      const cb = onFecharCallback;
      desmontar();
      if (typeof cb === 'function') cb();
    });

    root.querySelector('#pmp-rename-input').addEventListener('input', e => {
      charState.lastRenameText = e.target.value || '';
      saveCharState(activeChar.id, charState);
      renderHeaderStats();
    });

    root.querySelector('#pmp-rename-btn').addEventListener('click', async () => {
      if (isLogicRunning || isRenamingSprays || charState.isRunning) return;
      const inputEl = root.querySelector('#pmp-rename-input');
      const targetName = String(inputEl?.value || '').replace(/\s+/g, ' ').trim();
      if (!targetName) {
        setStatus(t('Digite o nome antes de clicar em Nomear.', 'Enter a name before clicking Name.'));
        return;
      }

      isRenamingSprays = true;
      renderHeaderStats();
      setStatus(t('Verificando latas sem nome...', 'Checking unnamed spray cans...'));
      try {
        const { renamed } = await renameAllSpraysRemote(targetName);
        if (!isMounted(expectedToken)) return;
        await refreshCharCityAndSprays({ logInfo: false });
        if (!isMounted(expectedToken)) return;
        if (renamed > 0) {
          const msg = t(
            `✅ ${renamed} lata(s) de spray nomeada(s) como "${targetName}".`,
            `✅ ${renamed} spray can(s) named as "${targetName}".`
          );
          addLog(msg);
          setStatus(msg);
        } else {
          const msg = t(
            'ℹ️ Nenhuma lata sem nome disponível para nomear.',
            'ℹ️ No unnamed spray cans available to name.'
          );
          addLog(msg);
          setStatus(msg);
        }
      } catch (err) {
        if (!isMounted(expectedToken)) return;
        addLog(`❌ ${err.message || err}`);
        setStatus(`❌ ${err.message || err}`);
      } finally {
        isRenamingSprays = false;
        if (isMounted(expectedToken)) renderHeaderStats();
      }
    });

    root.querySelector('#pmp-cat-search').addEventListener('input', e => {
      categorySearchText = e.target.value || '';
      renderCategories();
    });

    root.querySelector('#pmp-cat-common').addEventListener('click', () => {
      charState.selectedCategories = TARGET_CATEGORIES.filter(c => c.common).map(c => c.id);
      resetQueueProgressState();
      saveCharState(activeChar.id, charState);
      renderCategories();
      renderHeaderStats();
    });

    root.querySelector('#pmp-cat-all').addEventListener('click', () => {
      charState.selectedCategories = TARGET_CATEGORIES.map(c => c.id);
      resetQueueProgressState();
      saveCharState(activeChar.id, charState);
      renderCategories();
      renderHeaderStats();
    });

    root.querySelector('#pmp-cat-none').addEventListener('click', () => {
      charState.selectedCategories = [];
      resetQueueProgressState();
      saveCharState(activeChar.id, charState);
      renderCategories();
      renderHeaderStats();
    });

    root.querySelector('#pmp-cooldown-input').addEventListener('change', e => {
      e.target.value = String(setCooldownSeconds(e.target.value));
      renderHeaderStats();
    });

    root.querySelector('#pmp-start-btn').addEventListener('click', () => {
      charState.isRunning = !charState.isRunning;
      saveCharState(activeChar.id, charState);
      if (charState.isRunning) {
        if (renameCard) renameCard.open = false;
        if (catsCard) catsCard.open = false;
        storeSet(STORAGE_KEYS.renameOpen, false);
        storeSet(STORAGE_KEYS.catsOpen, false);
        addLog(t('▶️ Iniciado pelo usuário.', '▶️ Started by user.'));
        renderCategories();
        renderHeaderStats();
        runStep(expectedToken);
      } else {
        addLog(t('⏸️ Pausado pelo usuário.', '⏸️ Paused by user.'));
        setStatus(t('Pausado.', 'Paused.'));
        renderCategories();
        renderHeaderStats();
      }
    });

    root.querySelector('#pmp-reset-btn').addEventListener('click', () => {
      if (charState.isRunning) return;
      resetQueueProgressState();
      charState.cooldownEnd = 0;
      charState.stats = { checked: 0, alreadyTagged: 0, taggedNow: 0, skipped: 0 };
      saveCharState(activeChar.id, charState);
      renderHeaderStats();
      addLog(t('🔄 Fila e contadores reiniciados.', '🔄 Queue and counters reset.'));
      setStatus(t('Pronto.', 'Ready.'));
    });

    root.querySelector('#pmp-clear-log').addEventListener('click', () => {
      charState.logs = [];
      saveCharState(activeChar.id, charState);
      renderLogs();
    });

    const handle = root.querySelector('#pmp-drag-handle');
    handle.addEventListener('mousedown', e => {
      if (e.target.closest('button')) return;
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

  const REGEX_SPRAY_NOTIF = /^(?:"?f+s+t+[!?.]*"?|você\s+pichou.*|graffiti\s+tagged.*)$/i;
  const REGEX_MOVE_NOTIF = /(?:essa foi de chamar a atenção!\s*você utilizou|that was quite an entrance!|você fez uma curta caminhada até|você pegou um táxi|você utilizou .* para ir até|you walked to|you took a .* to)/i;
  const NOTIF_COMPACT_ID = 'pm-pichador-resumo-topo';

  function isPichadorSprayNotifText(txt) {
    return REGEX_SPRAY_NOTIF.test(String(txt || '').replace(/\s+/g, ' ').trim());
  }

  function isPichadorRelatedNotifText(txt) {
    const clean = String(txt || '').replace(/\s+/g, ' ').trim();
    if (!clean || clean.length > 320) return false;
    return isPichadorSprayNotifText(clean) || REGEX_MOVE_NOTIF.test(clean);
  }

  function compactGreenNotificationsDOM(doc = document) {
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
      '.notification-success',
      '.notificationSuccess',
      '#ctl00_cphTopColumn_ctl00_divNotifications div',
      '#ctl00_cphTopColumn_ctl00_divNotifications p'
    ].join(', ');

    const excludedSel = `#${ROOT_ID}, .box, .boxcontent, #ppm-sidemenu, #ppm-footer, table`;
    const candidates = Array.from(doc.querySelectorAll(selectors)).filter(el => {
      if (!el || el.id === NOTIF_COMPACT_ID) return false;
      if (el.dataset?.pmPichadorCompacted === '1') return false;
      if (typeof el.matches === 'function' && el.matches('#ppm-notifications, #notifications, .notifications, #ctl00_cphTopColumn_ctl00_divNotifications, #ppm-content')) {
        return false;
      }
      if (typeof el.closest === 'function' && el.closest(excludedSel)) return false;
      if (!isPichadorRelatedNotifText(el.textContent)) return false;
      const children = typeof el.querySelectorAll === 'function'
        ? Array.from(el.querySelectorAll('div, p, li, span'))
        : [];
      const hasInnerMatch = children.some(ch => ch !== el && isPichadorRelatedNotifText(ch.textContent));
      return !hasInnerMatch;
    });

    const visibleBars = candidates.filter(el => el.style?.display !== 'none');
    if (!visibleBars.length) return;

    let sprayBarCount = 0;
    visibleBars.forEach(el => {
      if (isPichadorSprayNotifText(el.textContent)) sprayBarCount += 1;
    });

    const hasPendingBg = Boolean(
      (Number(charState.pendingNotifCount) || 0) > 0 ||
      (charState.lastBgActionAt && (Date.now() - charState.lastBgActionAt) < 15 * 60 * 1000)
    );
    const existingSummary = doc.getElementById(NOTIF_COMPACT_ID);

    // Só substitui notificações de movimento se houver pichação recente ou pendente.
    if (sprayBarCount === 0 && !hasPendingBg && !existingSummary) return;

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
    });

    const totalTagged = Math.max(sprayBarCount, Number(charState.pendingNotifCount) || 0);
    lastShownNotifCount = totalTagged;
    const summaryText = totalTagged > 0
      ? (totalTagged === 1
          ? t('Char - Pichador: 1 local pichado com sucesso!', 'Char - Tagging: 1 locale tagged successfully!')
          : t(`Char - Pichador: ${totalTagged} locais pichados com sucesso!`, `Char - Tagging: ${totalTagged} locales tagged successfully!`))
      : t('Char - Pichador: deslocamentos concluídos em segundo plano.', 'Char - Tagging: background movements completed.');

    if (existingSummary) {
      existingSummary.textContent = summaryText;
      if (existingSummary.style?.setProperty) existingSummary.style.setProperty('display', 'block', 'important');
      else if (existingSummary.style) existingSummary.style.display = 'block';
    } else {
      const bar = doc.createElement('div');
      bar.id = NOTIF_COMPACT_ID;
      bar.className = 'pm-pichador-notif-bar';
      bar.dataset.pmPichadorCompacted = '1';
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

    if (charState.pendingNotifCount || charState.lastBgActionAt) {
      charState.pendingNotifCount = 0;
      charState.lastBgActionAt = 0;
      saveCharState(activeChar.id, charState);
    }
  }

  let notifObserver = null;
  function setupNotificationCompactor() {
    compactGreenNotificationsDOM(document);
    if (notifObserver || typeof MutationObserver !== 'function' || !document.body) return;
    const target = document.querySelector('#ppm-notifications, #ppm-content') || document.body;
    let scheduled = false;
    notifObserver = new MutationObserver(() => {
      if (scheduled) return;
      scheduled = true;
      setTimeout(() => {
        scheduled = false;
        compactGreenNotificationsDOM(document);
      }, 60);
    });
    try {
      notifObserver.observe(target, { childList: true, subtree: true });
    } catch (_) {}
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
    isLogicRunning = false;
    isRenamingSprays = false;
    if (tickTimer) {
      clearInterval(tickTimer);
      tickTimer = null;
    }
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

    buildUI(myToken);
    applyTexts();
    setupNotificationCompactor();

    (async () => {
      if (!activeChar.id || activeChar.id === 'default') {
        try {
          const resolved = await resolveActiveCharacter();
          if (!isMounted(myToken)) return;
          activeChar = resolved;
          charState = loadCharState(activeChar.id);
          applyTexts();
        } catch (_) {}
      }
      if (!isMounted(myToken)) return;
      refreshCharCityAndSprays({ logInfo: false }).catch(() => {});
    })();

    if (tickTimer) clearInterval(tickTimer);
    tickTimer = setInterval(() => tick(myToken), 1000);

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
    }
    const bar = document.getElementById(NOTIF_COMPACT_ID);
    if (bar && bar.style?.display !== 'none' && lastShownNotifCount !== null) {
      bar.textContent = lastShownNotifCount > 0
        ? (lastShownNotifCount === 1
            ? t('Char - Pichador: 1 local pichado com sucesso!', 'Char - Tagging: 1 locale tagged successfully!')
            : t(`Char - Pichador: ${lastShownNotifCount} locais pichados com sucesso!`, `Char - Tagging: ${lastShownNotifCount} locales tagged successfully!`))
        : t('Char - Pichador: deslocamentos concluídos em segundo plano.', 'Char - Tagging: background movements completed.');
    }
  }

  return {
    id: 'char-pichador',
    get nome() {
      return tUtils('Char - Pichador', 'Char - Tagging');
    },
    get descricao() {
      return tUtils(
        'Picha locais em segundo plano por categoria com contagem de latas, renomeação de sprays, cooldown seguro e resumo compacto.',
        'Automatically tags locales by category in the background with spray counting, can renaming, safe cooldown, and compact summary.'
      );
    },
    corDestaque: '#38bdf8',
    iniciarSegundoPlano,
    setIdioma,
    montar,
    desmontar,
    exportBackup() {
      const idsSet = new Set(['default']);
      if (activeChar && activeChar.id) idsSet.add(String(activeChar.id));
      const idx = storeGet(STORAGE_KEYS.charIndex, []);
      if (Array.isArray(idx)) idx.forEach(c => { if (c) idsSet.add(String(c)); });
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && k.startsWith(STORAGE_KEYS.charStatePrefix)) {
            idsSet.add(k.slice(STORAGE_KEYS.charStatePrefix.length));
          }
        }
      } catch (_) {}
      const byChar = {};
      idsSet.forEach(cid => {
        const st = loadCharState(cid);
        const lastRenameText = String(st.lastRenameText || '');
        const customSprayNames = Array.isArray(st.customSprayNames) ? st.customSprayNames.filter(Boolean) : [];
        if (lastRenameText || customSprayNames.length > 0) {
          byChar[cid] = { lastRenameText, customSprayNames };
        }
      });
      return { byChar };
    },
    importBackup(data) {
      if (!data || !data.byChar || typeof data.byChar !== 'object') return false;
      Object.entries(data.byChar).forEach(([cid, entry]) => {
        if (!cid || !entry || typeof entry !== 'object') return;
        const st = loadCharState(cid);
        if (typeof entry.lastRenameText === 'string') {
          st.lastRenameText = entry.lastRenameText;
        }
        if (Array.isArray(entry.customSprayNames)) {
          st.customSprayNames = Array.from(new Set(entry.customSprayNames.map(String).filter(Boolean)));
        }
        saveCharState(cid, st);
        if (activeChar && String(activeChar.id) === String(cid) && charState) {
          charState.lastRenameText = st.lastRenameText;
          charState.customSprayNames = st.customSprayNames.slice();
        }
      });
      const renameInput = document.getElementById('pmp-rename-input');
      if (renameInput && charState) {
        renameInput.value = charState.lastRenameText || '';
      }
      if (document.getElementById(ROOT_ID) && typeof renderHeaderStats === 'function') {
        renderHeaderStats();
      }
      return true;
    }
  };
}
