// ============================================================================
// MÓDULO: Char - Joystick de Mapas (integrado ao Popmundo Utils)
// Base original por Popmundian | Atualizado e integrado por Arcilio Guimarães
// ============================================================================
import { tUtils, obterIdiomaUtils } from '../core/i18n.js';

export function criarModuloCharJoystickMapas() {
  let mountToken = 0;
  let instanciaAtiva = null;
  let onFecharCallback = null;
  let onToggleIdiomaCallback = null;
  let compassObserver = null;
  let compassDebounceTimer = null;
  let activeKeydownListener = null;
  let activeDocClickListener = null;
  let activeResizeListener = null;
  const dragCleanups = [];
  function isMounted(token = mountToken) {
    return Boolean(instanciaAtiva) && token === mountToken;
  }

  const SCRIPT_VERSION = '1.2.14';
  const STYLE_ID = 'pm-jmap-style';
  const FA_ID = 'pm-jmap-fa';
  const HUD_ID = 'jmap-hud';
  const MINI_ID = 'jmap-mini';
  const MAPS_ID = 'jmap-maps-modal';
  const EDITOR_ID = 'jmap-editor-modal';
  const TOAST_ID = 'jmap-toast';
  const PROGRESS_ID = 'jmap-progress';

  const STORAGE_KEYS = {
    lang: 'pm_jmap_lang_v1',
    enabled: 'pm_jmap_enabled_v1',
    ajaxMode: 'pm_jmap_ajax_v2',
    hudPos: 'pm_jmap_hud_pos_v1',
    miniPos: 'pm_jmap_mini_pos_v1',
    hudMin: 'pm_jmap_hud_min_v1',
    miniMin: 'pm_jmap_mini_min_v1',
    zoom: 'pm_jmap_zoom_v1',
    savedMaps: 'pm_jmap_library_v1',
    charMapPrefix: 'pm_jmap_map_v1_',
    charLocatePrefix: 'pm_jmap_loc_v1_',
    charPendingPrefix: 'pm_jmap_pending_v1_',
    charPendingItemPrefix: 'pm_jmap_pitem_v1_',
    charPendingLocatePrefix: 'pm_jmap_ploc_v1_',
    charPendingTravelPrefix: 'pm_jmap_ptravel_v1_',
    charUsedPrefix: 'pm_jmap_used_v1_'
  };

  function storeDelete(key) {
    try {
      if (typeof GM_deleteValue === 'function') {
        GM_deleteValue(key);
      }
    } catch (_) {}
    try {
      window.localStorage.removeItem(key);
    } catch (_) {}
  }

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

  const DIRS = {
    NW: { dx: -1, dy: -1, glyph: '↖', pt: 'NO', en: 'NW', btn: 'btnMoveNW', keyLabel: 'q', keyShort: 'q' },
    N:  { dx:  0, dy: -1, glyph: '↑', pt: 'N',  en: 'N',  btn: 'btnMoveN',  keyLabel: 'w / ↑', keyShort: 'w/↑' },
    NE: { dx:  1, dy: -1, glyph: '↗', pt: 'NE', en: 'NE', btn: 'btnMoveNE', keyLabel: 'e', keyShort: 'e' },
    W:  { dx: -1, dy:  0, glyph: '←', pt: 'O',  en: 'W',  btn: 'btnMoveW',  keyLabel: 'a / ←', keyShort: 'a/←' },
    E:  { dx:  1, dy:  0, glyph: '→', pt: 'L',  en: 'E',  btn: 'btnMoveE',  keyLabel: 'd / →', keyShort: 'd/→' },
    SW: { dx: -1, dy:  1, glyph: '↙', pt: 'SO', en: 'SW', btn: 'btnMoveSW', keyLabel: 'z', keyShort: 'z' },
    S:  { dx:  0, dy:  1, glyph: '↓', pt: 'S',  en: 'S',  btn: 'btnMoveS',  keyLabel: 'x / ↓', keyShort: 'x/↓' },
    SE: { dx:  1, dy:  1, glyph: '↘', pt: 'SE', en: 'SE', btn: 'btnMoveSE', keyLabel: 'c', keyShort: 'c' }
  };

  function dirLabel(dir) {
    const D = DIRS[dir];
    if (!D) return String(dir || '');
    return getLang() === 'en' ? D.en : D.pt;
  }

  const KEYMAP = {
    q: 'NW', w: 'N', arrowup: 'N', e: 'NE',
    a: 'W', arrowleft: 'W', d: 'E', arrowright: 'E',
    z: 'SW', x: 'S', arrowdown: 'S', c: 'SE'
  };

  const NUMPAD = {
    Numpad7: 'NW', Numpad8: 'N', Numpad9: 'NE',
    Numpad4: 'W', Numpad6: 'E',
    Numpad1: 'SW', Numpad2: 'S', Numpad3: 'SE'
  };

  const OPP = { NW: 'SE', N: 'S', NE: 'SW', W: 'E', E: 'W', SW: 'NE', S: 'N', SE: 'NW' };

  const SLOTS = {
    NW: [0, 1], N: [0, 2], NE: [0, 3],
    W: [1, 1], E: [1, 3],
    SW: [2, 1], S: [2, 2], SE: [2, 3],
    UP: [0, 4], DOWN: [2, 4]
  };

  const SVG_NAMES = {
    NW: ['northwest', 'nw'], N: ['north', 'n'], NE: ['northeast', 'ne'],
    W: ['west', 'w'], E: ['east', 'e'],
    SW: ['southwest', 'sw'], S: ['south', 's'], SE: ['southeast', 'se'],
    UP: ['up', 'moveup', 'stairup', 'stairsup', 'floorup', 'upstairs', 'festairsup', 'paracima'],
    DOWN: ['down', 'movedown', 'stairdown', 'stairsdown', 'floordown', 'downstairs', 'festairsdown', 'parabaixo']
  };

  function deltaDir(dx, dy) {
    if (!dx && !dy) return null;
    const ns = dy < 0 ? 'N' : dy > 0 ? 'S' : '';
    const ew = dx < 0 ? 'W' : dx > 0 ? 'E' : '';
    if (ns && ew) return ns + ew;
    return ns || ew || null;
  }

  function svgKeyOfId(id) {
    const n = String(id || '').toLowerCase().replace(/[^a-z]/g, '');
    if (!n) return null;
    for (const k in SVG_NAMES) {
      if (SVG_NAMES[k].indexOf(n) >= 0) return k;
    }
    return null;
  }

  function suffixKey(suffix) {
    if (suffix === 'btnMoveUp') return 'UP';
    if (suffix === 'btnMoveDown') return 'DOWN';
    for (const d in DIRS) {
      if (DIRS[d].btn === suffix) return d;
    }
    return null;
  }

  /* ---------------- Detecção de Personagem (isolamento de mapa) ---------------- */
  let activeChar = { id: 'default', name: '' };

  function extractCharacterFromDoc(doc = document) {
    const sidemenu = doc.querySelector('#ppm-sidemenu');
    const scope = sidemenu || doc.body;
    let charId = '';
    if (scope) {
      const itemsLink = scope.querySelector('a[href*="/Character/Items/"]');
      const mItems = itemsLink?.getAttribute('href')?.match(/\/Character\/Items\/(\d+)(?:[/?#]|$)/i);
      if (mItems?.[1]) charId = mItems[1];

      if (!charId && sidemenu) {
        const links = Array.from(sidemenu.querySelectorAll('a[href*="/Character/"]'));
        for (const a of links) {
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
      const selOpt = dropdown.options[dropdown.selectedIndex];
      charName = String((selOpt && selOpt.text) || '').replace(/\s+/g, ' ').trim();
      const optVal = String((selOpt && selOpt.value) || dropdown.value || '').trim();
      if (!charId && optVal && optVal !== '0') charId = optVal;
    }
    if (!charName && sidemenu) {
      const h2 = sidemenu.querySelector('.box > h2');
      if (h2) charName = String(h2.textContent || '').replace(/\s+/g, ' ').trim();
    }

    if (!charId && charName) {
      const slug = charName.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
      if (slug) charId = `name_${slug}`;
    }

    return { id: charId || 'default', name: charName };
  }

  /* ---------------- Estado do mapa por personagem (multi-áreas por quest) ---------------- */
  function defaultMapState() {
    return { moves: [], path: [{ x: 0, y: 0, z: 0 }], nodes: {} };
  }

  function sanitizeZoneData(raw) {
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.path) || !raw.path.length) {
      return defaultMapState();
    }
    const moves = Array.isArray(raw.moves) ? JSON.parse(JSON.stringify(raw.moves)) : [];
    const path = JSON.parse(JSON.stringify(raw.path));
    const nodes = (raw.nodes && typeof raw.nodes === 'object') ? JSON.parse(JSON.stringify(raw.nodes)) : {};
    for (const nk in nodes) {
      const nd = nodes[nk];
      if (!nd) continue;
      if (nd.travel && nd.travelName && /^(?:caixa|box|crate|chest|ba[uú]|partes?\s+de|building\s+parts|item)\b/i.test(nd.travelName)) {
        delete nd.travel;
        delete nd.travelName;
      }
      if (!nd.travel || !nd.item || nd.itemManual || nd.itemUsed) continue;
      const nm = String(nd.itemName || '').trim();
      if (!nm || nm === nd.travelName || /^(?:usar|use|item|caminho|long\s+and\s+winding|viajar|travel)/i.test(nm)) {
        delete nd.item;
        delete nd.itemName;
      }
    }
    return { moves, path, nodes };
  }

  let questMap = { activeZone: 'Principal', randomStart: false, libraryMapId: 'local', zones: { Principal: defaultMapState() } };
  let state = questMap.zones[questMap.activeZone];
  let viewZone = null;

  function activeDrawZoneName() {
    if (viewZone && questMap.zones[viewZone]) return viewZone;
    return questMap.activeZone;
  }

  function activeDrawState() {
    const zn = activeDrawZoneName();
    return questMap.zones[zn] || state;
  }

  function extractZoneName(doc = document) {
    if (!doc) return '';
    const scope = doc.querySelector('#ctl00_cphLeftColumn, #ppm-content');
    if (!scope || !scope.querySelectorAll) return '';
    const skipRe = /^(?:item|itens|items|sua condi[cç][aã]o atual|your current condition|local|location|personagem|character|personagens presentes|characters present|aspectos geogr[aá]ficos|geographical (?:aspects|features)|itens especiais|quest items|aviso|notice)$/i;
    const cleanTxt = el => String((el && el.textContent) || '').replace(/\s+/g, ' ').trim();

    const exact = scope.querySelectorAll('[id*="lblLocaleName"], [id*="lblAreaName"], [id*="lblLocationName"], .locale-name, .area-name');
    for (let i = 0; i < exact.length; i++) {
      const txt = cleanTxt(exact[i]);
      if (txt && txt.length <= 80 && !skipRe.test(txt)) return txt;
    }

    const headings = scope.querySelectorAll('h1, h2, h3');
    for (let i = 0; i < headings.length; i++) {
      const h = headings[i];
      if (h.closest && h.closest('#ctl00_cphRightColumn, #ppm-sidemenu')) continue;
      const box = h.closest && h.closest('.box');
      if (box && !box.querySelector('[id$="divCompass"], #cdlx-compass, svg#compass')) {
        if (box.querySelector('h2') === h) continue;
      }
      const txt = cleanTxt(h);
      if (txt && txt.length >= 2 && txt.length <= 80 && !skipRe.test(txt)) return txt;
    }
    return '';
  }

  function pos() {
    return state.path[state.path.length - 1] || { x: 0, y: 0, z: 0 };
  }

  function nodeKey(p) {
    return `${p.x},${p.y},${p.z}`;
  }

  function nodeAt(p, create = false) {
    const k = nodeKey(p);
    let n = state.nodes[k];
    if (!n && create) {
      n = state.nodes[k] = {};
    }
    return n || null;
  }

  function mapStorageKey(charId) {
    return `${STORAGE_KEYS.charMapPrefix}${charId || 'default'}`;
  }

  function saveState() {
    if (questMap && questMap.zones && questMap.activeZone) {
      questMap.zones[questMap.activeZone] = state;
    }
    const payload = {
      v: 3,
      charId: activeChar.id,
      activeZone: questMap.activeZone,
      randomStart: Boolean(questMap.randomStart),
      libraryMapId: questMap.libraryMapId || 'local',
      zones: questMap.zones,
      moves: state.moves,
      path: state.path,
      nodes: state.nodes
    };
    storeSet(mapStorageKey(activeChar.id), payload);
  }

  function loadQuestContainer(raw, opts = {}) {
    const stripUsed = Boolean(opts && opts.stripUsed);
    if (raw && typeof raw === 'object' && raw.zones && typeof raw.zones === 'object') {
      const zones = {};
      for (const zk in raw.zones) {
        const cleanKey = String(zk || '').trim() || 'Principal';
        const zData = sanitizeZoneData(raw.zones[zk]);
        if (stripUsed && zData.nodes) {
          for (const nk in zData.nodes) delete zData.nodes[nk].itemUsed;
        }
        zones[cleanKey] = zData;
      }
      const zNames = Object.keys(zones);
      if (zNames.length) {
        const az = (raw.activeZone && zones[raw.activeZone]) ? raw.activeZone : zNames[0];
        return {
          activeZone: az,
          randomStart: Boolean(raw.randomStart),
          libraryMapId: String(raw.libraryMapId || 'local'),
          zones
        };
      }
    }
    if (raw && typeof raw === 'object' && Array.isArray(raw.path) && raw.path.length) {
      const az = String(raw.activeZone || 'Principal').trim() || 'Principal';
      const zData = sanitizeZoneData(raw);
      if (stripUsed && zData.nodes) {
        for (const nk in zData.nodes) delete zData.nodes[nk].itemUsed;
      }
      return {
        activeZone: az,
        randomStart: Boolean(raw.randomStart),
        libraryMapId: String(raw.libraryMapId || 'local'),
        zones: { [az]: zData }
      };
    }
    return null;
  }

  function usedStorageKey(charId) {
    return `${STORAGE_KEYS.charUsedPrefix}${charId || 'default'}`;
  }

  function loadCharAllUsed(charId) {
    const raw = storeGet(usedStorageKey(charId), {});
    return (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
  }

  function loadCharMapUsed(charId, mapId) {
    const all = loadCharAllUsed(charId);
    const key = String(mapId || 'local');
    const entry = all[key];
    return (entry && typeof entry === 'object') ? entry : {};
  }

  function setCharNodeUsed(charId, mapId, zoneName, nKey, used) {
    const all = loadCharAllUsed(charId);
    const mKey = String(mapId || 'local');
    const zKey = String(zoneName || 'Principal');
    if (used) {
      if (!all[mKey] || typeof all[mKey] !== 'object') all[mKey] = {};
      if (!all[mKey][zKey] || typeof all[mKey][zKey] !== 'object') all[mKey][zKey] = {};
      all[mKey][zKey][nKey] = true;
    } else if (all[mKey] && all[mKey][zKey]) {
      delete all[mKey][zKey][nKey];
    }
    storeSet(usedStorageKey(charId), all);
  }

  function clearCharMapUsed(charId, mapId) {
    const all = loadCharAllUsed(charId);
    const mKey = String(mapId || 'local');
    if (all[mKey]) {
      delete all[mKey];
      storeSet(usedStorageKey(charId), all);
    }
  }

  function applyCharUsedProgress(zonesObj, charId, mapId) {
    const usedByZone = loadCharMapUsed(charId, mapId);
    for (const zk in zonesObj) {
      const z = zonesObj[zk];
      if (!z || !z.nodes) continue;
      const zUsed = (usedByZone[zk] && typeof usedByZone[zk] === 'object') ? usedByZone[zk] : {};
      for (const nk in z.nodes) {
        const nd = z.nodes[nk];
        if (!nd) continue;
        if (zUsed[nk]) {
          nd.item = true;
          nd.itemUsed = true;
        } else {
          delete nd.itemUsed;
        }
      }
    }
  }

  function loadState(charId) {
    const raw = storeGet(mapStorageKey(charId), null);
    const parsed = loadQuestContainer(raw);
    if (parsed) {
      for (const zk of Object.keys(parsed.zones)) {
        if (zk === parsed.activeZone || zk === 'Principal') continue;
        const z = parsed.zones[zk];
        const hasMoves = z && Array.isArray(z.moves) && z.moves.length > 0;
        const hasMultiPath = z && Array.isArray(z.path) && z.path.length > 1;
        const hasMarker = z && z.nodes && Object.keys(z.nodes).some(k => {
          const nd = z.nodes[k];
          return nd && (nd.travel || nd.item);
        });
        if (!hasMoves && !hasMultiPath && !hasMarker) {
          delete parsed.zones[zk];
        }
      }
      questMap = parsed;
      applyCharUsedProgress(questMap.zones, charId, questMap.libraryMapId);
      state = questMap.zones[questMap.activeZone];
      viewZone = questMap.activeZone;
      return true;
    }
    questMap = { activeZone: 'Principal', randomStart: false, libraryMapId: 'local', zones: { Principal: defaultMapState() } };
    state = questMap.zones.Principal;
    viewZone = 'Principal';
    return false;
  }

  function pendingTravelStorageKey(charId) {
    return `${STORAGE_KEYS.charPendingTravelPrefix}${charId || 'default'}`;
  }

  function savePendingTravel(pt) {
    if (!pt) {
      storeDelete(pendingTravelStorageKey(activeChar.id));
      return;
    }
    storeSet(pendingTravelStorageKey(activeChar.id), pt);
  }

  function switchToZone(targetZone) {
    const clean = String(targetZone || '').trim();
    if (!clean) return false;
    const prevZone = questMap.activeZone;
    questMap.zones[prevZone] = state;
    if (!questMap.zones[clean]) {
      questMap.zones[clean] = defaultMapState();
    }
    questMap.activeZone = clean;
    state = questMap.zones[clean];
    viewZone = clean;
    cancelLocator(true);
    panX = 0;
    panY = 0;
    saveState();
    return true;
  }

  function isExploringCondition(doc = document) {
    if (!doc) return false;
    const scope = doc.querySelector('#ppm-content, #ctl00_cphLeftColumn');
    if (!scope || !scope.querySelectorAll) return false;
    const rows = scope.querySelectorAll('tr');
    for (let i = 0; i < rows.length; i++) {
      const txt = String(rows[i].textContent || '').replace(/\s+/g, ' ').trim();
      if (/^(?:estado|state)\s*:?\s*(?:explorando|exploring|viajando|traveling)\b/i.test(txt)) return true;
    }
    return false;
  }

  function consumePendingTravel(doc = document) {
    const pt = storeGet(pendingTravelStorageKey(activeChar.id), null);
    if (!pt || typeof pt !== 'object') return false;
    if (!pt.ts || (Date.now() - Number(pt.ts)) > 15 * 60000) {
      storeDelete(pendingTravelStorageKey(activeChar.id));
      return false;
    }
    if (extractAjaxErrorMsg(doc)) {
      storeDelete(pendingTravelStorageKey(activeChar.id));
      return false;
    }

    const detected = extractZoneName(doc);
    const curTravel = scanTravelAspects();
    const stillSameTravelBtn = Boolean(pt.name && curTravel.hasTravel && curTravel.names.includes(pt.name));
    const stillOnPrincipalAlias = Boolean(pt.fromZone === 'Principal' && questMap.zones.Principal && !questMap.zones[detected] && /winter\s+wonderland/i.test(detected));

    // Ainda em viagem ("Estado: Explorando") ou ainda na tela de origem aguardando chegar no destino: mantém pendência
    if (isExploringCondition(doc) || stillSameTravelBtn || stillOnPrincipalAlias) {
      return false;
    }

    storeDelete(pendingTravelStorageKey(activeChar.id));
    let target = detected || String(pt.name || '').trim() || t('Área 2', 'Area 2');
    if (target === pt.fromZone) return false;

    // Se voltando de outra área para a área inicial salva como "Principal"
    if (!questMap.zones[target] && pt.fromZone !== 'Principal' && questMap.zones.Principal) {
      const pNodes = questMap.zones.Principal.nodes || {};
      const hasReturnTravel = Object.keys(pNodes).some(nk => pNodes[nk] && pNodes[nk].travel);
      if (hasReturnTravel && !Object.keys(questMap.zones).some(zk => zk !== 'Principal' && zk === target)) {
        target = 'Principal';
      }
    }

    const switched = switchToZone(target);
    if (switched) {
      // Áreas secundárias (ex.: Santa's Office) começam em posição fixa (0,0,0), sem autolocalização aleatória
      const firstKey = Object.keys(questMap.zones)[0];
      if (target !== 'Principal' && target !== firstKey) {
        const curPos = pos();
        if (curPos.x !== 0 || curPos.y !== 0 || curPos.z !== 0) {
          state.path.push({ x: 0, y: 0, z: 0, c: true });
          saveState();
        }
      } else if (questMap.randomStart && Object.keys(state.nodes || {}).length > 1) {
        storeSet(pendingLocateStorageKey(activeChar.id), true);
      }
      showToast(`✈️ ${t('Área', 'Area')}: ${target}`);
    }
    return switched;
  }

  function syncZoneFromDoc(doc = document) {
    if (!compass) return false;
    const detected = extractZoneName(doc);
    if (!detected) return false;
    if (questMap.activeZone === detected && questMap.zones[detected]) return false;

    // Só renomeia automaticamente "Principal" na primeira captura enquanto ainda estiver vazio;
    // trocar de sala caminhando pela bússola NÃO cria novo submapa (apenas viagem via Caminho ✈ troca de área).
    const prevZone = questMap.activeZone;
    const prevState = questMap.zones[prevZone] || state;
    const prevEmpty = prevZone === 'Principal' &&
      (!prevState.moves || !prevState.moves.length) &&
      (!prevState.path || prevState.path.length <= 1) &&
      Object.keys(prevState.nodes || {}).length <= 1 &&
      !Object.keys(questMap.zones).some(k => k !== 'Principal');

    if (prevEmpty && !questMap.zones[detected]) {
      questMap.zones[detected] = prevState;
      delete questMap.zones.Principal;
      questMap.activeZone = detected;
      state = questMap.zones[detected];
      viewZone = detected;
      saveState();
      return true;
    }
    return false;
  }

  function deleteViewedZone() {
    const zNames = Object.keys(questMap.zones || {});
    if (zNames.length <= 1) return false;
    const target = activeDrawZoneName();
    delete questMap.zones[target];
    const remaining = Object.keys(questMap.zones);
    if (questMap.activeZone === target || !questMap.zones[questMap.activeZone]) {
      questMap.activeZone = remaining[0];
    }
    state = questMap.zones[questMap.activeZone];
    viewZone = questMap.activeZone;
    saveState();
    renderAll();
    drawMini();
    showToast(`🗑️ ${t('Área removida', 'Area removed')}: ${target}`);
    return true;
  }

  /* ---------------- Autolocalização & Pendência de Movimento ---------------- */
  let locator = null; // { active: true, candidates: [{x,y,z,key}], pendingDelta: null }

  function locateStorageKey(charId) {
    return `${STORAGE_KEYS.charLocatePrefix}${charId || 'default'}`;
  }

  function pendingStorageKey(charId) {
    return `${STORAGE_KEYS.charPendingPrefix}${charId || 'default'}`;
  }

  let pendingMoveWatch = null;

  function savePendingMove(pm, btnEl = null) {
    if (!pm) {
      pendingMoveWatch = null;
      storeDelete(pendingStorageKey(activeChar.id));
      return;
    }
    pendingMoveWatch = {
      compassEl: compass || null,
      btnEl: btnEl || null,
      armedAt: Date.now()
    };
    storeSet(pendingStorageKey(activeChar.id), pm);
  }

  function consumePendingMove(doc = document) {
    pendingMoveWatch = null;
    const pm = storeGet(pendingStorageKey(activeChar.id), null);
    if (!pm || typeof pm !== 'object') return false;
    storeDelete(pendingStorageKey(activeChar.id));
    if (!pm.ts || (Date.now() - Number(pm.ts)) > 60000) return false;
    const errMsg = extractAjaxErrorMsg(doc);
    if (errMsg) {
      showToast(errMsg.slice(0, 140), true, 3200);
      shakeCompass();
      return false;
    }
    if (pm.zone && pm.zone !== questMap.activeZone) return false;
    if (pm.kind === 'm' && pm.dir && DIRS[pm.dir]) {
      recordDirection(pm.dir);
      return true;
    }
    if (pm.kind === 'f' && Number.isFinite(Number(pm.delta))) {
      recordFloor(Number(pm.delta));
      return true;
    }
    return false;
  }

  function pendingItemStorageKey(charId) {
    return `${STORAGE_KEYS.charPendingItemPrefix}${charId || 'default'}`;
  }

  let pendingItemWatch = null;

  function savePendingItemUse(pi, btnEl = null) {
    if (!pi) {
      pendingItemWatch = null;
      storeDelete(pendingItemStorageKey(activeChar.id));
      return;
    }
    pendingItemWatch = {
      btnEl: btnEl || null,
      armedAt: Date.now()
    };
    storeSet(pendingItemStorageKey(activeChar.id), pi);
  }

  function isOwnUiNode(el) {
    return Boolean(el && el.closest && el.closest(`#${HUD_ID}, #${MINI_ID}, #${MAPS_ID}, #${EDITOR_ID}, #${TOAST_ID}, #${PROGRESS_ID}`));
  }

  function isCooldownOrErrNotifText(txt) {
    if (!txt) return false;
    return /\b(?:erro|error|faltam?|restam?|tente\s+novamente|try\s+again|j[áa]\s+(?:usad|utiliz)|already\s+used|precisa\s+(?:de\s+mais|esperar|aguardar)|esperar|aguardar|espere|ainda\s+n[ãa]o|n[ãa]o\s+(?:pode|[ée]\s+poss[ií]vel|foi\s+poss[ií]vel|consigo)|imposs[ií]vel|cooldown|recarga|minutos?|segundos?|hours?|minutes?|seconds?|must\s+wait|need\s+to\s+wait|wait\s+(?:another|more)|cannot|can't|couldn't|tired|cansad|ocupad|busy|falhou|failed)\b/i.test(txt);
  }

  function isRedNotifBg(el) {
    if (!el || typeof window.getComputedStyle !== 'function') return false;
    try {
      const bg = window.getComputedStyle(el).backgroundColor || '';
      const m = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(bg);
      if (m) {
        const r = Number(m[1]), g = Number(m[2]), b = Number(m[3]);
        if (r >= 140 && r > g + 30 && r > b + 30) return true;
      }
    } catch (_) {}
    return false;
  }

  function extractSuccessNotif(doc) {
    if (!doc) return '';
    const emptyNotifRe = /^(?:nenhuma\s+nova\s+informa[çc][ãa]o|no\s+new\s+information)\b/i;
    const successNodes = doc.querySelectorAll(
      '#ppm-notifications .notification-success, #notifications .notification-success, #ppm-main #notifications .notification-success, ' +
      '.notification-success, .notificationSuccess, [id*="notif"] [class*="success"]'
    );
    const realNodes = doc.querySelectorAll(
      '#ppm-main #notifications div.notification-real, #notifications div.notification-real, #ppm-notifications div.notification-real'
    );
    const all = [...Array.from(successNodes || []), ...Array.from(realNodes || [])];
    for (const el of all) {
      if (isOwnUiNode(el)) continue;
      const cls = String((el.className && typeof el.className === 'string' ? el.className : '') || '');
      if (/error|warn|danger|negative|alert/i.test(cls)) continue;
      if (el.classList && (el.classList.contains('notification-error') || el.classList.contains('notificationError') || el.classList.contains('notification-warning'))) continue;
      if (doc === document && isRedNotifBg(el)) continue;
      const txt = String(el.textContent || '').replace(/\s+/g, ' ').trim();
      if (!txt || /^\d+$/.test(txt) || emptyNotifRe.test(txt)) continue;
      const explicitSuccess = /notification-success|notificationsuccess|\bsuccess\b/i.test(cls) ||
        Boolean(el.classList && (el.classList.contains('notification-success') || el.classList.contains('notificationSuccess')));
      if (!explicitSuccess && isCooldownOrErrNotifText(txt)) continue;
      return txt;
    }
    return '';
  }

  let itemRecheckTimer = null;

  function consumePendingItemUse(doc = document, retryCount = 0) {
    pendingItemWatch = null;
    clearTimeout(itemRecheckTimer);
    itemRecheckTimer = null;
    const pi = storeGet(pendingItemStorageKey(activeChar.id), null);
    if (!pi || typeof pi !== 'object') return false;
    if (!pi.ts || (Date.now() - Number(pi.ts)) > 60000) {
      storeDelete(pendingItemStorageKey(activeChar.id));
      return false;
    }
    const errMsg = extractAjaxErrorMsg(doc);
    if (errMsg) {
      storeDelete(pendingItemStorageKey(activeChar.id));
      const isCooldown = /\b(?:esperar|aguardar|espere|faltam?|restam?|minuto|segundo|cooldown|recarga|n[ãa]o\s+pode\s+fazer|ainda\s+n[ãa]o|must\s+wait|need\s+to\s+wait|wait\s+(?:another|more))\b/i.test(errMsg);
      const displayMsg = isCooldown
        ? `⏳ ${t('Tempo de cooldown ainda não cumprido. Aguarde e use novamente.', 'Cooldown time not yet met. Wait and use again.')}`
        : errMsg.slice(0, 140);
      showToast(displayMsg, true, 3800);
      return false;
    }

    const okMsg = extractSuccessNotif(doc);
    const stillHasItemBtns = useButtons().length > 0;
    if (!okMsg) {
      if (stillHasItemBtns) {
        if (retryCount < 2) {
          itemRecheckTimer = setTimeout(() => {
            if (!isMounted()) return;
            if (consumePendingItemUse(document, retryCount + 1)) {
              renderAll();
              drawMini();
            }
          }, retryCount === 0 ? 420 : 600);
          return false;
        }
        storeDelete(pendingItemStorageKey(activeChar.id));
        const pendingName = (pi.name && !/^item$/i.test(pi.name)) ? pi.name : 'Item';
        showToast(`⚠️ ${t(`Uso não confirmado (${pendingName}) — marcador mantido em amarelo.`, `Use not confirmed (${pendingName}) — marker kept yellow.`)}`, true, 3200);
        return false;
      }
      if (retryCount < 1) {
        itemRecheckTimer = setTimeout(() => {
          if (!isMounted()) return;
          if (consumePendingItemUse(document, retryCount + 1)) {
            renderAll();
            drawMini();
          }
        }, 420);
        return false;
      }
      if (!compass) {
        storeDelete(pendingItemStorageKey(activeChar.id));
        return false;
      }
    }

    storeDelete(pendingItemStorageKey(activeChar.id));
    const targetKey = pi.key || nodeKey(pos());
    const targetZone = pi.zone || questMap.activeZone;
    const targetZoneObj = questMap.zones[targetZone] || state;
    const n = targetZoneObj.nodes[targetKey] || (targetZoneObj.nodes[targetKey] = {});
    n.item = true;
    n.itemUsed = true;
    delete n.itemDismissed;
    if (pi.name && !n.itemName) n.itemName = pi.name;
    setCharNodeUsed(activeChar.id, questMap.libraryMapId || 'local', targetZone, targetKey, true);
    saveState();
    const itemName = (pi.name && !/^item$/i.test(pi.name)) ? pi.name : (n.itemName || 'Item');
    showToast(`✅ ${itemName}: ${t('uso concluído com sucesso!', 'used successfully!')}`);
    return true;
  }

  function saveLocator() {
    if (!locator || !locator.active) {
      storeDelete(locateStorageKey(activeChar.id));
      return;
    }
    storeSet(locateStorageKey(activeChar.id), locator);
  }

  function loadLocator(charId) {
    const saved = storeGet(locateStorageKey(charId), null);
    if (saved && saved.active && Array.isArray(saved.candidates) && saved.candidates.length) {
      locator = {
        active: true,
        candidates: saved.candidates,
        pendingDelta: saved.pendingDelta || null
      };
    } else {
      locator = null;
    }
  }

  function syncActiveCharacter(doc = document) {
    const info = extractCharacterFromDoc(doc);
    if (info.id && info.id !== activeChar.id) {
      activeChar = info;
      loadState(activeChar.id);
      loadLocator(activeChar.id);
      panX = 0;
      panY = 0;
      return true;
    }
    if (info.name && !activeChar.name) {
      activeChar.name = info.name;
    }
    return false;
  }

  /* ---------------- Preferências e Zoom ---------------- */
  let enabled = storeGet(STORAGE_KEYS.enabled, true) !== false;
  let ajaxMode = storeGet(STORAGE_KEYS.ajaxMode, false) === true;
  let hudMinimized = Boolean(storeGet(STORAGE_KEYS.hudMin, false));
  let miniMinimized = Boolean(storeGet(STORAGE_KEYS.miniMin, false));

  const ZOOM_MIN = 0.4;
  const ZOOM_MAX = 8;
  const ZOOM_STEP = 1.25;
  let zoom = (() => {
    const z = parseFloat(storeGet(STORAGE_KEYS.zoom, 1));
    return Number.isFinite(z) && z >= ZOOM_MIN && z <= ZOOM_MAX ? z : 1;
  })();
  let panX = 0;
  let panY = 0;
  let renderedNodes = [];

  function resetView() {
    panX = 0;
    panY = 0;
    setZoom(1);
  }

  function updateZoomLabel() {
    const l = document.getElementById('jmap-zlabel');
    if (l) l.textContent = `${Math.round(zoom * 100)}%`;
  }

  function setZoom(z) {
    z = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z));
    if (Math.abs(z - 1) < 0.04) z = 1;
    const r = z / zoom;
    panX *= r;
    panY *= r;
    zoom = z;
    storeSet(STORAGE_KEYS.zoom, zoom);
    updateZoomLabel();
    drawMini();
  }

  function zoomBy(f) {
    const before = zoom;
    setZoom(zoom * f);
    if (zoom === before) {
      showToast(f > 1 ? t('Zoom máximo', 'Max zoom') : t('Zoom mínimo', 'Min zoom'));
    }
  }

  /* ---------------- Referências DOM ---------------- */
  let hud, mini, mapsModal, editorModal, toast, strip, hist, lglyph, ldir, lsub,
      stepsEl, hfloorEl, mfloorEl, mstepsEl, canvas, youDot, progress, hoverTip,
      compass = null, arrow = null, btnCache = null,
      miniXf = null, picking = false, importInput = null, libraryImportInput = null, libraryUpdateInput = null,
      moving = false, synthClick = false;

  /* ---------------- Recursos & CSS ---------------- */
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
        #${HUD_ID}, #${HUD_ID} *, #${MINI_ID}, #${MINI_ID} *, #${MAPS_ID}, #${MAPS_ID} *, #${EDITOR_ID}, #${EDITOR_ID} * {
          box-sizing: border-box;
          color-scheme: dark;
        }
        #${HUD_ID} {
          position: fixed;
          left: 16px;
          bottom: 72px;
          width: 378px;
          max-width: calc(100vw - 32px);
          max-height: calc(100vh - 88px);
          z-index: 2147483009;
          border: 1px solid #2e3442;
          border-radius: 12px;
          background: #1a1d24;
          color: #e2e8f0;
          box-shadow: 0 14px 36px rgba(0, 0, 0, 0.55);
          font-family: 'Segoe UI', Roboto, Arial, sans-serif;
          font-size: 12px;
          display: flex;
          flex-direction: column;
          overflow: hidden;
        }
        #${HUD_ID}.jmap-min .jmap-hud-body {
          display: none;
        }
        .jmap-hhead {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 6px;
          padding: 8px 10px;
          background: #14171d;
          border-bottom: 1px solid #2e3442;
          cursor: move;
          user-select: none;
          -webkit-user-select: none;
          flex-shrink: 0;
        }
        .jmap-htitle-wrap {
          display: flex;
          align-items: center;
          gap: 7px;
          min-width: 0;
        }
        .jmap-hicon {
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
        .jmap-htitle-txt {
          font-weight: 700;
          font-size: 12px;
          color: #f8fafc;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .jmap-ver {
          font-size: 10px;
          font-weight: 500;
          color: #94a3b8;
          margin-left: 3px;
        }
        .jmap-hdr-btns {
          display: flex;
          align-items: center;
          gap: 4px;
          flex-shrink: 0;
        }
        .jmap-hbtn {
          background: #232834;
          border: 1px solid #333b4d;
          color: #cbd5e1;
          border-radius: 6px;
          height: 23px;
          padding: 0 6px;
          cursor: pointer;
          font-size: 10px;
          font-weight: 700;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 4px;
        }
        .jmap-hbtn:hover { border-color: #38bdf8; color: #ffffff; }
        .jmap-hbtn.jmap-hclose { background: #3a1f24; border-color: #5b2b34; color: #fecdd3; }
        .jmap-hbtn.jmap-hclose:hover { background: #7f1d1d; border-color: #ef4444; color: #ffffff; }
        .jmap-hbtn.is-on {
          background: rgba(22, 163, 74, 0.22);
          border-color: rgba(74, 222, 128, 0.5);
          color: #4ade80;
        }
        .jmap-hbtn.is-off {
          background: rgba(148, 163, 184, 0.12);
          border-color: rgba(148, 163, 184, 0.3);
          color: #94a3b8;
        }
        .jmap-hbtn.is-ajax {
          background: rgba(56, 189, 248, 0.16);
          border-color: rgba(56, 189, 248, 0.42);
          color: #7dd3fc;
        }
        .jmap-hud-body {
          display: flex;
          flex-direction: column;
          overflow-y: auto;
        }
        .jmap-charbar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          padding: 6px 10px;
          background: #13161c;
          border-bottom: 1px solid #262c38;
          font-size: 10.5px;
          color: #94a3b8;
        }
        .jmap-charbar b {
          color: #f1f5f9;
          font-weight: 600;
        }
        .jmap-compass-badge {
          font-size: 10px;
          padding: 1px 7px;
          border-radius: 999px;
          border: 1px solid #334155;
          background: #1e293b;
          color: #94a3b8;
          white-space: nowrap;
        }
        .jmap-compass-badge.is-ok {
          background: rgba(22, 163, 74, 0.16);
          border-color: rgba(74, 222, 128, 0.4);
          color: #4ade80;
        }
        .jmap-last {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 9px 10px 8px;
        }
        .jmap-last-glyph {
          width: 44px;
          height: 44px;
          flex: none;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 24px;
          border-radius: 10px;
          background: rgba(56, 189, 248, 0.12);
          border: 1px solid rgba(56, 189, 248, 0.35);
          color: #7dd3fc;
        }
        .jmap-last-glyph.jmap-fl {
          background: rgba(245, 158, 11, 0.14);
          border-color: rgba(251, 191, 36, 0.4);
          color: #fbbf24;
        }
        .jmap-last-glyph.jmap-pop {
          animation: jmapPop .32s cubic-bezier(.2, 1.5, .4, 1);
        }
        @keyframes jmapPop {
          0% { transform: scale(.6); opacity: .2; }
          100% { transform: scale(1); opacity: 1; }
        }
        .jmap-last-main {
          display: flex;
          flex-direction: column;
          gap: 2px;
          min-width: 0;
          flex: 1;
        }
        .jmap-last-dir {
          font-size: 14px;
          font-weight: 700;
          color: #f8fafc;
        }
        .jmap-last-sub {
          font-size: 10.5px;
          color: #94a3b8;
        }
        .jmap-steps {
          flex: none;
          text-align: right;
          display: flex;
          flex-direction: column;
          gap: 1px;
        }
        .jmap-steps b { font-size: 16px; color: #f8fafc; line-height: 1.1; }
        .jmap-steps span { font-size: 9.5px; color: #94a3b8; }
        .jmap-steps small { font-size: 10px; color: #fbbf24; font-weight: 700; }

        .jmap-keys {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 4px;
          padding: 0 10px 5px;
        }
        .jmap-key {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 5px;
          padding: 5px 4px;
          border-radius: 7px;
          background: #151820;
          border: 1px solid #2a303d;
          color: #cbd5e1;
          cursor: pointer;
          font-family: inherit;
          transition: background .12s ease, border-color .12s ease, transform .08s ease;
        }
        .jmap-key:hover:not(:disabled) {
          background: #1f2532;
          border-color: #38bdf8;
        }
        .jmap-key:active:not(:disabled) {
          transform: scale(0.97);
        }
        .jmap-key.is-unavail {
          opacity: 0.45;
        }
        .jmap-key kbd {
          min-width: 18px;
          text-align: center;
          font: 700 10.5px/1 ui-monospace, Menlo, Consolas, monospace;
          padding: 3px 4px;
          border-radius: 4px;
          background: #232834;
          border: 1px solid #353d50;
          border-bottom-width: 2px;
          color: #f1f5f9;
        }
        .jmap-key span {
          font-size: 10px;
          font-weight: 700;
          color: #94a3b8;
        }
        .jmap-key.jmap-center {
          color: #38bdf8;
          font-size: 14px;
          background: rgba(56, 189, 248, 0.08);
          border-color: rgba(56, 189, 248, 0.25);
        }
        .jmap-floorkeys {
          display: flex;
          gap: 5px;
          padding: 0 10px 6px;
        }
        .jmap-floorkeys .jmap-key { flex: 1; }
        .jmap-npad {
          padding: 0 10px 7px;
          font-size: 9.5px;
          color: #fbbf24;
          text-align: center;
        }
        .jmap-tools, .jmap-foot {
          display: flex;
          gap: 5px;
          padding: 7px 10px;
          border-top: 1px solid #262c38;
          background: #151820;
        }
        .jmap-tools {
          flex-wrap: wrap;
          gap: 4px;
        }
        .jmap-foot {
          gap: 4px;
          padding: 7px 9px;
        }
        .jmap-btn {
          flex: 1;
          min-width: 0;
          padding: 6px 5px;
          border-radius: 6px;
          border: 1px solid #333b4d;
          background: #232834;
          color: #cbd5e1;
          font: 600 10.5px/1.1 inherit;
          cursor: pointer;
          transition: background .12s ease, border-color .12s ease, color .12s ease;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .jmap-tools .jmap-btn {
          flex: 1 1 30%;
          padding: 6px 4px;
          font-size: 10px;
        }
        .jmap-foot .jmap-btn {
          padding: 6px 3px;
          font-size: 9.5px;
        }
        .jmap-btn:hover { background: #2b3140; border-color: #38bdf8; color: #ffffff; }
        .jmap-btn.jmap-warn {
          border-color: rgba(248, 113, 113, 0.55);
          background: rgba(220, 38, 38, 0.2);
          color: #fca5a5;
        }
        .jmap-posform {
          display: none;
          align-items: flex-end;
          gap: 6px;
          padding: 7px 10px;
          border-top: 1px dashed #2e3442;
          background: #13161c;
        }
        .jmap-posform.jmap-show { display: flex; }
        .jmap-posform label {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 2px;
          font-size: 9.5px;
          font-weight: 700;
          color: #94a3b8;
        }
        .jmap-posform input {
          width: 54px;
          padding: 4px 5px;
          border-radius: 5px;
          background: #101318;
          border: 1px solid #2f3746;
          color: #f1f5f9;
          font: 700 11.5px/1 ui-monospace, Menlo, Consolas, monospace;
          text-align: center;
        }
        .jmap-posform .jmap-btn { flex: none; padding: 6px 10px; margin-left: auto; }

        .jmap-strip {
          display: flex;
          gap: 4px;
          align-items: center;
          padding: 6px 10px;
          min-height: 30px;
          overflow-x: auto;
          border-top: 1px dashed #262c38;
          background: #13161c;
          scrollbar-width: thin;
        }
        .jmap-chip {
          flex: none;
          display: inline-flex;
          align-items: center;
          gap: 3px;
          padding: 2px 6px;
          border-radius: 5px;
          background: rgba(56, 189, 248, 0.14);
          border: 1px solid rgba(56, 189, 248, 0.28);
          font-size: 10.5px;
          font-weight: 700;
          color: #7dd3fc;
        }
        .jmap-chip small { font-weight: 600; font-size: 9px; opacity: 0.85; }
        .jmap-chip.jmap-fl {
          background: rgba(245, 158, 11, 0.15);
          border-color: rgba(251, 191, 36, 0.35);
          color: #fbbf24;
        }
        .jmap-hempty { font-size: 10.5px; color: #64748b; font-style: italic; }

        .jmap-hist {
          display: none;
          max-height: 150px;
          overflow-y: auto;
          padding: 5px 8px;
          border-top: 1px dashed #262c38;
          background: #101318;
          scrollbar-width: thin;
        }
        .jmap-hist.jmap-show { display: block; }
        .jmap-hrow {
          display: flex;
          align-items: center;
          gap: 7px;
          padding: 3px 5px;
          border-radius: 5px;
          font-size: 11px;
        }
        .jmap-hrow:nth-child(odd) { background: rgba(255, 255, 255, 0.03); }
        .jmap-hrow time {
          font: 500 9.5px/1 ui-monospace, Menlo, Consolas, monospace;
          color: #64748b;
          width: 52px;
          flex: none;
        }
        .jmap-hrow .jmap-hg { width: 16px; text-align: center; color: #7dd3fc; font-weight: 900; flex: none; }
        .jmap-hrow b { color: #e2e8f0; font-weight: 600; flex: 1; }
        .jmap-hrow kbd {
          font: 700 9px/1 ui-monospace, Menlo, Consolas, monospace;
          padding: 2px 4px;
          border-radius: 4px;
          background: #232834;
          border: 1px solid #353d50;
          color: #94a3b8;
          flex: none;
        }
        .jmap-hrow.jmap-fl .jmap-hg, .jmap-hrow.jmap-fl b { color: #fbbf24; }
        .jmap-hint {
          padding: 6px 10px;
          font-size: 10px;
          color: #fbbf24;
          border-top: 1px solid #262c38;
          background: #14171d;
          text-align: center;
        }
        .jmap-help-wrap {
          border-top: 1px solid #242a36;
          background: #12151b;
        }
        .jmap-help-toggle {
          width: 100%;
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 5px 10px;
          border: 0;
          background: transparent;
          color: #94a3b8;
          font: 600 10px/1.2 inherit;
          cursor: pointer;
          text-align: left;
        }
        .jmap-help-toggle:hover {
          color: #e2e8f0;
          background: rgba(255, 255, 255, 0.03);
        }
        .jmap-help-body {
          display: none;
          max-height: 150px;
          overflow-y: auto;
          padding: 6px 10px 8px;
          border-top: 1px dashed #262c38;
          background: #0f1217;
          font-size: 10px;
          line-height: 1.45;
          color: #cbd5e1;
          scrollbar-width: thin;
        }
        .jmap-help-wrap.jmap-open .jmap-help-body {
          display: block;
        }
        .jmap-help-item {
          margin-bottom: 4px;
        }
        .jmap-help-item:last-child {
          margin-bottom: 0;
        }
        .jmap-help-item b {
          color: #7dd3fc;
        }
        .jmap-footer-credit {
          padding: 5px 10px;
          font-size: 9.5px;
          color: #94a3b8;
          background: #14171d;
          border-top: 1px solid #242a36;
          text-align: center;
        }

        /* ---------- Minimapa (janela separada à direita) ---------- */
        #${MINI_ID} {
          position: fixed;
          right: 16px;
          bottom: 16px;
          width: 296px;
          max-width: calc(100vw - 32px);
          z-index: 2147483008;
          border: 1px solid #2e3442;
          border-radius: 12px;
          background: rgba(20, 23, 29, 0.94);
          box-shadow: 0 14px 36px rgba(0, 0, 0, 0.55);
          overflow: hidden;
          font-family: 'Segoe UI', Roboto, Arial, sans-serif;
          font-size: 12px;
          color: #e2e8f0;
          transition: opacity 0.2s ease;
        }
        #${MINI_ID}.jmap-min .jmap-mwrap,
        #${MINI_ID}.jmap-min .jmap-legend2,
        #${MINI_ID}.jmap-min .jmap-locbar {
          display: none !important;
        }
        .jmap-locbar {
          display: none;
          align-items: center;
          justify-content: space-between;
          gap: 6px;
          padding: 6px 9px;
          background: rgba(245, 158, 11, 0.14);
          border-bottom: 1px solid rgba(251, 191, 36, 0.35);
          color: #fde68a;
          font-size: 10.5px;
          line-height: 1.3;
        }
        .jmap-locbar.jmap-show { display: flex; }
        .jmap-locbar-cancel {
          flex: none;
          padding: 3px 7px;
          border-radius: 5px;
          border: 1px solid rgba(251, 191, 36, 0.45);
          background: rgba(15, 23, 42, 0.75);
          color: #fde68a;
          font-size: 10px;
          font-weight: 700;
          cursor: pointer;
        }
        .jmap-locbar-cancel:hover { border-color: #fbbf24; color: #ffffff; }
        .jmap-mreset.is-on {
          border-color: #38bdf8;
          background: rgba(56, 189, 248, 0.2);
          color: #7dd3fc;
        }
        .jmap-zonebar {
          display: none;
          align-items: center;
          gap: 6px;
          padding: 5px 9px;
          background: #13161c;
          border-bottom: 1px solid #262c38;
          font-size: 10px;
          color: #94a3b8;
        }
        .jmap-zonebar.jmap-show { display: flex; }
        .jmap-zonebar select {
          flex: 1;
          min-width: 0;
          padding: 3px 6px;
          border-radius: 5px;
          border: 1px solid #333b4d;
          background: #14171d;
          color: #f1f5f9;
          font-size: 10.5px;
          font-family: inherit;
          font-weight: 600;
        }
        .jmap-zonebar select option,
        .jmap-mcard select option {
          background: #14171d;
          color: #f1f5f9;
        }
        .jmap-zonedel {
          flex: none;
          min-width: 20px;
          height: 20px;
          padding: 0 5px;
          border-radius: 5px;
          border: 1px solid rgba(248, 113, 113, 0.4);
          background: rgba(220, 38, 38, 0.14);
          color: #fca5a5;
          font-size: 10px;
          font-weight: 700;
          cursor: pointer;
          display: none;
        }
        .jmap-zonedel.jmap-show { display: inline-flex; align-items: center; justify-content: center; }
        .jmap-zonedel.jmap-warn { background: rgba(220, 38, 38, 0.35); border-color: #f87171; color: #ffffff; }
        .jmap-zonecnt {
          flex: none;
          font-size: 9.5px;
          font-weight: 700;
          color: #7dd3fc;
          padding: 1px 6px;
          border-radius: 999px;
          background: rgba(56, 189, 248, 0.14);
          border: 1px solid rgba(56, 189, 248, 0.3);
        }
        .jmap-mhead {
          display: flex;
          align-items: center;
          gap: 5px;
          padding: 7px 9px;
          background: #14171d;
          border-bottom: 1px solid #2e3442;
          cursor: move;
          user-select: none;
          -webkit-user-select: none;
          font-size: 11px;
          font-weight: 700;
          color: #f8fafc;
        }
        #jmap-mini-title {
          white-space: nowrap;
        }
        .jmap-floor {
          font-size: 9.5px;
          font-weight: 700;
          padding: 1px 6px;
          border-radius: 999px;
          background: rgba(245, 158, 11, 0.16);
          border: 1px solid rgba(251, 191, 36, 0.35);
          color: #fbbf24;
          display: none;
          white-space: nowrap;
        }
        .jmap-floor.jmap-show { display: inline-block; }
        .jmap-msteps {
          margin-left: auto;
          font-weight: 600;
          font-size: 10px;
          color: #94a3b8;
          white-space: nowrap;
        }
        .jmap-mreset {
          flex: none;
          min-width: 23px;
          height: 23px;
          padding: 0 5px;
          border-radius: 6px;
          border: 1px solid #333b4d;
          background: #232834;
          color: #cbd5e1;
          font-size: 11.5px;
          line-height: 1;
          cursor: pointer;
        }
        .jmap-mreset:hover { border-color: #38bdf8; color: #ffffff; }
        .jmap-mreset.jmap-warn {
          border-color: rgba(248, 113, 113, 0.55);
          background: rgba(220, 38, 38, 0.2);
          color: #fca5a5;
          font-size: 10px;
          font-weight: 700;
        }
        .jmap-mwrap {
          position: relative;
          width: 100%;
          height: 214px;
          overflow: hidden;
          background: #101318;
        }
        #jmap-canvas {
          position: absolute;
          left: 0;
          top: 0;
          width: 100%;
          height: 214px;
          display: block;
          cursor: grab;
          touch-action: none;
        }
        #${MINI_ID}.jmap-pick #jmap-canvas { cursor: crosshair; }
        #${MINI_ID}.jmap-panning #jmap-canvas { cursor: grabbing !important; }
        #jmap-you {
          position: absolute;
          left: 50%;
          top: 50%;
          width: 9px;
          height: 9px;
          border-radius: 50%;
          background: #22c55e;
          border: 1.5px solid #0f172a;
          transform: translate(-50%, -50%);
          pointer-events: none;
          animation: jmapYou 1.7s ease-out infinite;
        }
        @keyframes jmapYou {
          0% { box-shadow: 0 0 0 0 rgba(34, 197, 94, .6); }
          70% { box-shadow: 0 0 0 9px rgba(34, 197, 94, 0); }
          100% { box-shadow: 0 0 0 0 rgba(34, 197, 94, 0); }
        }
        .jmap-hover-tip {
          position: absolute;
          left: 6px;
          bottom: 6px;
          z-index: 4;
          padding: 3px 7px;
          border-radius: 5px;
          background: rgba(15, 23, 42, 0.92);
          border: 1px solid #334155;
          color: #e2e8f0;
          font-size: 9.5px;
          pointer-events: none;
          display: none;
          max-width: calc(100% - 48px);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .jmap-hover-tip.jmap-show { display: block; }
        .jmap-zoom {
          position: absolute;
          right: 6px;
          top: 6px;
          z-index: 3;
          display: flex;
          flex-direction: column;
          gap: 3px;
        }
        .jmap-zbtn {
          width: 30px;
          height: 22px;
          padding: 0;
          border-radius: 5px;
          border: 1px solid #333b4d;
          background: rgba(20, 23, 29, 0.9);
          color: #e2e8f0;
          font: 700 13px/1 system-ui, sans-serif;
          cursor: pointer;
        }
        .jmap-zbtn:hover { border-color: #38bdf8; color: #ffffff; }
        .jmap-zbtn.jmap-zlab { font-size: 9px; color: #94a3b8; }
        .jmap-legend2 {
          display: flex;
          gap: 9px;
          padding: 6px 10px 7px;
          font-size: 9.5px;
          color: #94a3b8;
          border-top: 1px solid #262c38;
          background: #14171d;
          flex-wrap: wrap;
        }
        .jmap-legend2 i {
          display: inline-block;
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: #22c55e;
          margin-right: 4px;
          vertical-align: -1px;
        }
        .jmap-legend2 .jmap-lg-start { background: transparent; border: 2px solid #38bdf8; }
        .jmap-legend2 .jmap-lg-shadow { background: transparent; border-radius: 0; width: 11px; height: 0; border-top: 2px dashed rgba(255,255,255,.55); }
        .jmap-legend2 .jmap-lg-final { background: transparent; border: 2px solid #f87171; }
        .jmap-legend2 .jmap-lg-item { background: #fbbf24; border-radius: 2px; transform: rotate(45deg); }
        .jmap-legend2 .jmap-lg-item-used { background: #22c55e; border-radius: 2px; transform: rotate(45deg); border: 1px solid #064e3b; }
        .jmap-legend2 .jmap-lg-travel {
          width: auto;
          height: auto;
          border-radius: 0;
          background: transparent;
          color: #c084fc;
          font-size: 11px;
          line-height: 1;
          font-style: normal;
          vertical-align: 0;
        }
        .jmap-legend2 .jmap-lg-up,
        .jmap-legend2 .jmap-lg-dn {
          width: 0;
          height: 0;
          border-radius: 0;
          background: transparent;
          border-left: 4px solid transparent;
          border-right: 4px solid transparent;
          vertical-align: 0;
        }
        .jmap-legend2 .jmap-lg-up { border-bottom: 7px solid #fb923c; }
        .jmap-legend2 .jmap-lg-dn { border-top: 7px solid #fb923c; }
        .jmap-legend2 .jmap-lg-old { background: rgba(255, 255, 255, 0.25); }

        #jmap-arrow {
          position: absolute;
          left: 50%;
          top: 50%;
          font-size: 42px;
          font-weight: 900;
          color: rgba(255, 255, 255, 0.92);
          text-shadow: 0 2px 14px rgba(0, 0, 0, 0.7), 0 0 22px rgba(56, 189, 248, 0.7);
          pointer-events: none;
          z-index: 6;
          opacity: 0;
          transform: translate(-50%, -50%) scale(0.5);
        }
        #jmap-arrow.jmap-go {
          animation: jmapArrow 0.7s cubic-bezier(.16, .84, .44, 1) forwards;
        }
        @keyframes jmapArrow {
          0% { opacity: 0; transform: translate(-50%, -50%) scale(0.5); }
          22% { opacity: 1; }
          100% {
            opacity: 0;
            transform: translate(calc(-50% + var(--jx, 0px)), calc(-50% + var(--jy, 0px))) scale(1.3);
          }
        }
        .jmap-flash { animation: jmapFlash .62s ease-out; }
        @keyframes jmapFlash {
          0% { box-shadow: 0 0 0 0 rgba(34, 197, 94, .95); background: rgba(34, 197, 94, .45); border-radius: 6px; }
          100% { box-shadow: 0 0 0 13px rgba(34, 197, 94, 0); background: transparent; }
        }
        .jmap-flash-bad { animation: jmapFlashBad .6s ease-out; }
        @keyframes jmapFlashBad {
          0%, 100% { box-shadow: none; background: transparent; }
          25%, 62% { box-shadow: 0 0 0 4px rgba(248, 113, 113, .6); background: rgba(248, 113, 113, .35); border-radius: 6px; }
        }
        .fe-move.jmap-flash { animation: jmapSvgOk .62s ease-out; }
        @keyframes jmapSvgOk {
          0% { filter: drop-shadow(0 0 0 rgba(34, 197, 94, 1)) brightness(1.6); }
          100% { filter: drop-shadow(0 0 10px rgba(34, 197, 94, 0)) brightness(1); }
        }
        #${MAPS_ID} {
          position: fixed;
          inset: 0;
          z-index: 2147483020;
          display: none;
          align-items: center;
          justify-content: center;
          padding: 16px;
          background: rgba(6, 8, 13, 0.72);
          backdrop-filter: blur(2px);
          font-family: 'Segoe UI', Roboto, Arial, sans-serif;
          color: #e2e8f0;
        }
        #${MAPS_ID}.jmap-show { display: flex; }
        .jmap-mcard {
          width: 440px;
          max-width: 100%;
          border-radius: 12px;
          border: 1px solid #333b4d;
          background: #1a1d24;
          box-shadow: 0 20px 50px rgba(0, 0, 0, 0.72);
          overflow: hidden;
        }
        .jmap-mcard-hdr {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 10px 14px;
          background: #14171d;
          border-bottom: 1px solid #2e3442;
          font-size: 13px;
          font-weight: 700;
          color: #f8fafc;
        }
        .jmap-mcard-close {
          width: 24px;
          height: 24px;
          border-radius: 6px;
          border: 1px solid #333b4d;
          background: #232834;
          color: #cbd5e1;
          cursor: pointer;
          font-size: 12px;
          font-weight: 700;
          line-height: 1;
        }
        .jmap-mcard-close:hover { border-color: #f87171; color: #fca5a5; }
        .jmap-mcard-body {
          display: flex;
          flex-direction: column;
          gap: 10px;
          padding: 13px 14px;
          font-size: 11.5px;
        }
        .jmap-mfield {
          display: flex;
          flex-direction: column;
          gap: 5px;
        }
        .jmap-mfield label {
          font-size: 10.5px;
          font-weight: 700;
          color: #94a3b8;
        }
        .jmap-mcard select,
        .jmap-mcard input[type="text"] {
          width: 100%;
          padding: 7px 9px;
          border-radius: 7px;
          border: 1px solid #333b4d;
          background: #0f131a;
          color: #f1f5f9;
          font-size: 11.5px;
          font-family: inherit;
        }
        .jmap-mcard select:focus,
        .jmap-mcard input[type="text"]:focus {
          outline: none;
          border-color: #38bdf8;
        }
        .jmap-mnamerow {
          display: flex;
          gap: 6px;
          align-items: center;
        }
        .jmap-mnamerow input { flex: 1; min-width: 0; }
        .jmap-minfo {
          padding: 7px 9px;
          border-radius: 7px;
          background: #13161c;
          border: 1px solid #262c38;
          color: #cbd5e1;
          font-size: 10.5px;
          line-height: 1.4;
        }
        .jmap-mchk {
          display: flex;
          align-items: flex-start;
          gap: 8px;
          padding: 8px 10px;
          border-radius: 8px;
          border: 1px solid rgba(56, 189, 248, 0.25);
          background: rgba(56, 189, 248, 0.08);
          cursor: pointer;
          user-select: none;
        }
        .jmap-mchk input {
          margin-top: 2px;
          flex: none;
          accent-color: #38bdf8;
          cursor: pointer;
        }
        .jmap-mchk span {
          font-size: 11px;
          line-height: 1.35;
          color: #e2e8f0;
        }
        .jmap-mdirty {
          display: none;
          font-size: 10.5px;
          font-weight: 600;
          color: #fbbf24;
          background: rgba(245, 158, 11, 0.14);
          border: 1px solid rgba(251, 191, 36, 0.35);
          border-radius: 6px;
          padding: 5px 8px;
        }
        .jmap-mdirty.jmap-show { display: block; }
        .jmap-mcard-actions {
          display: flex;
          gap: 6px;
          padding: 10px 14px 6px;
          border-top: 1px solid #262c38;
          background: #151820;
        }
        .jmap-mcard-apply {
          display: flex;
          padding: 4px 14px 12px;
          background: #151820;
        }
        .jmap-btn.jmap-primary {
          border-color: rgba(56, 189, 248, 0.55);
          background: rgba(56, 189, 248, 0.18);
          color: #7dd3fc;
          font-weight: 700;
          padding: 8px 10px;
          font-size: 11.5px;
        }
        .jmap-btn.jmap-primary:hover {
          background: rgba(56, 189, 248, 0.28);
          color: #ffffff;
        }
        .jmap-btn.jmap-save-ok {
          border-color: rgba(34, 197, 94, 0.55);
          background: rgba(34, 197, 94, 0.18);
          color: #86efac;
        }
        .jmap-btn.jmap-del {
          border-color: rgba(248, 113, 113, 0.45);
          background: rgba(220, 38, 38, 0.14);
          color: #fca5a5;
        }
        .jmap-btn:disabled {
          opacity: 0.42;
          cursor: not-allowed;
        }
        .jmap-mcard-actions {
          flex-wrap: wrap;
        }
        .jmap-mcard-actions .jmap-btn {
          flex: 1 1 auto;
        }
        #${EDITOR_ID} {
          position: fixed;
          inset: 0;
          z-index: 2147483025;
          display: none;
          align-items: center;
          justify-content: center;
          padding: 14px;
          background: rgba(6, 8, 13, 0.8);
          backdrop-filter: blur(2px);
          font-family: 'Segoe UI', Roboto, Arial, sans-serif;
          color: #e2e8f0;
        }
        #${EDITOR_ID}.jmap-show { display: flex; }
        .jmap-edcard {
          width: 720px;
          max-width: 100%;
          max-height: 94vh;
          display: flex;
          flex-direction: column;
          border-radius: 12px;
          border: 1px solid #333b4d;
          background: #1a1d24;
          box-shadow: 0 22px 54px rgba(0, 0, 0, 0.78);
          overflow: hidden;
        }
        .jmap-ed-top {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          align-items: center;
          padding: 9px 12px;
          border-bottom: 1px solid #262c38;
          background: #151820;
          font-size: 11px;
        }
        .jmap-ed-top label {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          color: #94a3b8;
          font-weight: 700;
        }
        .jmap-edcard input[type="text"],
        .jmap-edcard select {
          padding: 5px 8px;
          border-radius: 6px;
          border: 1px solid #333b4d;
          background: #0f131a;
          color: #f1f5f9;
          font-size: 11px;
          font-family: inherit;
        }
        .jmap-edcard input[type="text"]:focus,
        .jmap-edcard select:focus {
          outline: none;
          border-color: #38bdf8;
        }
        .jmap-ed-floor {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          margin-left: auto;
        }
        .jmap-ed-floor span {
          font-size: 10.5px;
          font-weight: 700;
          color: #fbbf24;
          min-width: 52px;
          text-align: center;
        }
        .jmap-ed-newzone {
          display: none;
          gap: 5px;
          align-items: center;
          padding: 6px 12px;
          background: #13161c;
          border-bottom: 1px solid #262c38;
        }
        .jmap-ed-newzone.jmap-show { display: flex; }
        .jmap-ed-tools {
          display: flex;
          flex-wrap: wrap;
          gap: 5px;
          padding: 8px 12px;
          background: #14171d;
          border-bottom: 1px solid #262c38;
        }
        .jmap-ed-tbtn {
          padding: 5px 8px;
          border-radius: 6px;
          border: 1px solid #2e3442;
          background: #202531;
          color: #cbd5e1;
          font-size: 10.5px;
          font-weight: 700;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 4px;
        }
        .jmap-ed-tbtn:hover { border-color: #38bdf8; color: #ffffff; }
        .jmap-ed-tbtn.is-active {
          border-color: #38bdf8;
          background: rgba(56, 189, 248, 0.2);
          color: #e0f2fe;
        }
        .jmap-ed-tbtn:disabled { opacity: 0.4; cursor: not-allowed; }
        .jmap-ed-sub {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 8px;
          padding: 6px 12px;
          background: #12151b;
          border-bottom: 1px solid #262c38;
          font-size: 10.5px;
          color: #94a3b8;
        }
        .jmap-ed-sub b { color: #e2e8f0; }
        .jmap-ed-wrap {
          position: relative;
          width: 100%;
          height: 330px;
          background: #0d1016;
          overflow: hidden;
        }
        #jmap-ed-canvas {
          width: 100%;
          height: 330px;
          display: block;
          cursor: crosshair;
          touch-action: none;
        }
        #jmap-ed-canvas.is-pan { cursor: grab; }
        #jmap-ed-canvas.is-panning { cursor: grabbing; }
        .jmap-ed-hudtip {
          position: absolute;
          left: 8px;
          bottom: 8px;
          padding: 3px 8px;
          border-radius: 6px;
          background: rgba(15, 23, 42, 0.9);
          border: 1px solid #334155;
          font-size: 10px;
          color: #cbd5e1;
          pointer-events: none;
        }
        .jmap-ed-foot {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 8px;
          padding: 9px 12px;
          border-top: 1px solid #262c38;
          background: #151820;
          font-size: 10.5px;
        }
        .jmap-ed-foot .jmap-ed-stats {
          color: #94a3b8;
          margin-right: auto;
        }
        .jmap-ed-helpbar {
          padding: 5px 12px;
          background: #11141a;
          border-top: 1px solid #222834;
          font-size: 10px;
          color: #94a3b8;
        }
        .fe-move.jmap-flash-bad { animation: jmapSvgBad .6s ease-out; }
        @keyframes jmapSvgBad {
          0%, 100% { filter: none; }
          25%, 62% { filter: drop-shadow(0 0 6px rgba(248, 113, 113, 1)) saturate(2); }
        }
        .jmap-shake { animation: jmapShake .45s ease-in-out; }
        @keyframes jmapShake {
          10%, 90% { transform: translateX(-2px); }
          20%, 80% { transform: translateX(3px); }
          30%, 50%, 70% { transform: translateX(-4px); }
          40%, 60% { transform: translateX(4px); }
        }
        #${TOAST_ID} {
          position: fixed;
          top: 16px;
          left: 50%;
          transform: translate(-50%, -14px);
          z-index: 2147483011;
          padding: 9px 15px;
          border-radius: 9px;
          background: rgba(20, 23, 29, 0.96);
          border: 1px solid #334155;
          color: #f8fafc;
          font: 600 12px/1.35 'Segoe UI', Roboto, Arial, sans-serif;
          box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5);
          opacity: 0;
          pointer-events: none;
          transition: opacity 0.18s ease, transform 0.18s ease;
          max-width: 86vw;
          text-align: center;
        }
        #${TOAST_ID}.jmap-show { opacity: 1; transform: translate(-50%, 0); }
        #${TOAST_ID}.jmap-err { border-color: rgba(248, 113, 113, 0.6); color: #fca5a5; }
        #${PROGRESS_ID} {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          height: 3px;
          z-index: 2147483012;
          background: rgba(56, 189, 248, 0.14);
          display: none;
          overflow: hidden;
        }
        #${PROGRESS_ID}.jmap-show { display: block; }
        #${PROGRESS_ID} i {
          position: absolute;
          top: 0;
          bottom: 0;
          width: 35%;
          background: linear-gradient(90deg, transparent, #38bdf8, transparent);
          animation: jmapProg 1s linear infinite;
        }
        @keyframes jmapProg {
          from { left: -35%; }
          to { left: 100%; }
        }
      `;
      (document.head || document.documentElement).appendChild(st);
    }
  }

  /* ---------------- Helpers ---------------- */
  function fmtFloor(z) {
    return getLang() === 'en'
      ? (z > 0 ? `Floor +${z}` : `Floor ${z}`)
      : (z > 0 ? `Piso +${z}` : `Piso ${z}`);
  }

  function fmtTime(ts) {
    const d = new Date(ts);
    const p = n => (n < 10 ? `0${n}` : `${n}`);
    return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
  }

  let toastTimer = null;
  function showToast(msg, isErr = false, ms = 2300) {
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.toggle('jmap-err', !!isErr);
    toast.classList.add('jmap-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove('jmap-show');
    }, ms);
  }

  function flash(elm, kind = 'ok') {
    if (!elm) return;
    const cls = kind === 'bad' ? 'jmap-flash-bad' : 'jmap-flash';
    elm.classList.remove(cls);
    try { void elm.getBoundingClientRect(); } catch (_) {}
    elm.classList.add(cls);
    setTimeout(() => { elm.classList.remove(cls); }, 720);
  }

  function shakeCompass() {
    if (!compass) return;
    compass.classList.remove('jmap-shake');
    try { void compass.offsetWidth; } catch (_) {}
    compass.classList.add('jmap-shake');
    setTimeout(() => { compass.classList.remove('jmap-shake'); }, 520);
  }

  function bigArrow(dir) {
    if (!arrow || !DIRS[dir]) return;
    const D = DIRS[dir];
    arrow.textContent = D.glyph;
    arrow.style.setProperty('--jx', `${D.dx * 32}px`);
    arrow.style.setProperty('--jy', `${D.dy * 32}px`);
    arrow.classList.remove('jmap-go');
    try { void arrow.offsetWidth; } catch (_) {}
    arrow.classList.add('jmap-go');
  }

  function setGlyph(glyph, dirText, subText, isFloor, pop) {
    if (!lglyph) return;
    lglyph.textContent = glyph;
    lglyph.classList.toggle('jmap-fl', !!isFloor);
    ldir.textContent = dirText;
    lsub.textContent = subText;
    if (pop) {
      lglyph.classList.remove('jmap-pop');
      try { void lglyph.offsetWidth; } catch (_) {}
      lglyph.classList.add('jmap-pop');
    }
  }

  /* ---------------- Bússola ---------------- */
  function allMoveBtns() {
    if (!btnCache || !btnCache.length || !btnCache[0].isConnected) {
      btnCache = Array.from(document.querySelectorAll('a[id*="btnMove"], input[id*="btnMove"], area[id*="btnMove"], button[id*="btnMove"]'));
    }
    return btnCache;
  }

  function svgFind(key) {
    if (!key) return null;
    const l = document.querySelectorAll('.fe-move');
    for (let i = 0; i < l.length; i++) {
      if (svgKeyOfId(l[i].id) === key) return l[i];
    }
    return null;
  }

  function findBtn(suffix) {
    const l = allMoveBtns();
    for (let i = 0; i < l.length; i++) {
      const id = l[i].id || '';
      const j = id.indexOf('btnMove');
      if (j >= 0 && id.slice(j) === suffix) return l[i];
    }
    return svgFind(suffixKey(suffix));
  }

  function slotCell(dir) {
    if (!compass) return null;
    const table = compass.querySelector('table');
    if (!table) return null;
    const rows = table.querySelectorAll('tr');
    const s = SLOTS[dir];
    if (!s || !rows[s[0]]) return null;
    return rows[s[0]].cells[s[1]] || null;
  }

  function dispatchSyntheticPointerClick(elm) {
    const pageWin = (typeof unsafeWindow !== 'undefined' && unsafeWindow) ? unsafeWindow : window;
    let cx = 0;
    let cy = 0;
    try {
      const rect = typeof elm.getBoundingClientRect === 'function' ? elm.getBoundingClientRect() : null;
      if (rect && (rect.width || rect.height)) {
        cx = Math.round(rect.left + rect.width / 2);
        cy = Math.round(rect.top + rect.height / 2);
      }
    } catch (_) {}

    const baseOpts = { bubbles: true, cancelable: true, button: 0, buttons: 1, clientX: cx, clientY: cy };
    const dispatch = (Ctor, type) => {
      if (typeof Ctor !== 'function') return;
      try {
        elm.dispatchEvent(new Ctor(type, { ...baseOpts, view: pageWin }));
      } catch (_) {
        try {
          elm.dispatchEvent(new Ctor(type, baseOpts));
        } catch (__) {}
      }
    };

    if (typeof PointerEvent === 'function') {
      dispatch(PointerEvent, 'pointerdown');
      dispatch(PointerEvent, 'pointerup');
    }
    dispatch(MouseEvent, 'mousedown');
    dispatch(MouseEvent, 'mouseup');
    dispatch(MouseEvent, 'click');
  }

  function fire(elm) {
    if (!elm) return;
    const pageWin = (typeof unsafeWindow !== 'undefined' && unsafeWindow) ? unsafeWindow : window;
    const parentA = elm.closest ? elm.closest('a') : null;
    if (parentA) {
      if (typeof parentA.click === 'function') {
        parentA.click();
        return;
      }
      const aHref = (parentA.getAttribute && (parentA.getAttribute('href') || parentA.getAttribute('xlink:href'))) ||
        (parentA.href && parentA.href.baseVal) || '';
      const pb = parsePostBack(aHref);
      if (pb && typeof pageWin.__doPostBack === 'function') {
        pageWin.__doPostBack(pb.t, pb.a);
        return;
      }
    }
    if (typeof elm.click === 'function') {
      elm.click();
      return;
    }
    const ownHref = (elm.getAttribute && (elm.getAttribute('href') || elm.getAttribute('xlink:href'))) || '';
    const ownPb = parsePostBack(ownHref);
    if (ownPb && typeof pageWin.__doPostBack === 'function') {
      pageWin.__doPostBack(ownPb.t, ownPb.a);
      return;
    }
    dispatchSyntheticPointerClick(elm);
  }

  function setupCompass() {
    compass = document.querySelector('[id$="divCompass"]') || document.getElementById('cdlx-compass') || document.querySelector('svg#compass')?.parentElement || null;
    if (compass) {
      if (!compass.style.position) compass.style.position = 'relative';
      const existing = document.getElementById('jmap-arrow');
      if (existing && compass.contains(existing)) {
        arrow = existing;
      } else {
        arrow = document.createElement('div');
        arrow.id = 'jmap-arrow';
        compass.appendChild(arrow);
      }
    } else {
      compass = null;
      arrow = null;
    }
  }

  function scanExits() {
    if (!compass || (locator && locator.active)) return false;
    const ex = [];
    for (const d in DIRS) {
      if (findBtn(DIRS[d].btn)) ex.push(d);
    }
    const up = !!findBtn('btnMoveUp');
    const dn = !!findBtn('btnMoveDown');
    if (!ex.length && !up && !dn) return false;
    const n = nodeAt(pos(), true);
    const prevEx = Array.isArray(n.e) ? n.e.join(',') : '';
    const prevUp = !!n.up;
    const prevDn = !!n.dn;
    const prevItem = !!n.item;
    const prevItemUsed = !!n.itemUsed;
    const prevItemName = n.itemName || '';
    const prevTravel = !!n.travel;
    const prevTravelName = n.travelName || '';

    n.e = ex;
    n.up = up;
    n.dn = dn;

    const travelInfo = scanTravelAspects();
    if (travelInfo.hasTravel) {
      n.travel = true;
      if (travelInfo.names.length) n.travelName = travelInfo.names.slice(0, 2).join(', ');
    } else if (n.travel) {
      delete n.travel;
      delete n.travelName;
    }

    const roomUseBtns = useButtons();
    if (!n.item && !n.itemDismissed) {
      if (roomUseBtns.length) {
        n.item = true;
        n.itemName = roomUseBtns.map(itemLabel).filter(Boolean).slice(0, 2).join(', ');
      }
    } else if (n.item && !n.itemManual && !n.itemUsed && !roomUseBtns.length) {
      delete n.item;
      delete n.itemName;
    }
    saveState();
    return (
      prevEx !== ex.join(',') ||
      prevUp !== up ||
      prevDn !== dn ||
      prevItem !== !!n.item ||
      prevItemUsed !== !!n.itemUsed ||
      prevItemName !== (n.itemName || '') ||
      prevTravel !== !!n.travel ||
      prevTravelName !== (n.travelName || '')
    );
  }

  /* ---------------- Autolocalização topológica em 1-2+ passos ---------------- */
  function readCurrentCompassSig() {
    if (!compass) return null;
    const exits = [];
    for (const d in DIRS) {
      if (findBtn(DIRS[d].btn)) exits.push(d);
    }
    const up = !!findBtn('btnMoveUp');
    const dn = !!findBtn('btnMoveDown');
    if (!exits.length && !up && !dn) return null;
    return { exits, exitsSet: new Set(exits), up, dn };
  }

  function nodeMatchesSig(nd, sig) {
    if (!nd || !Array.isArray(nd.e) || !sig) return false;
    if (Boolean(nd.up) !== Boolean(sig.up)) return false;
    if (Boolean(nd.dn) !== Boolean(sig.dn)) return false;
    if (nd.e.length !== sig.exits.length) return false;
    for (let i = 0; i < nd.e.length; i++) {
      if (!sig.exitsSet.has(nd.e[i])) return false;
    }
    return true;
  }

  function sigFingerprint(nd) {
    if (!nd || !Array.isArray(nd.e)) return 'none';
    const sorted = nd.e.slice().sort().join(',');
    return `${sorted}|${nd.up ? 1 : 0}|${nd.dn ? 1 : 0}`;
  }

  function suggestBestDirections(candidates, sig) {
    if (!sig) return '';
    const options = sig.exits.map(d => ({ label: dirLabel(d), dx: DIRS[d].dx, dy: DIRS[d].dy, dz: 0 }));
    if (sig.up) options.push({ label: t('Subir', 'Up'), dx: 0, dy: 0, dz: 1 });
    if (sig.dn) options.push({ label: t('Descer', 'Down'), dx: 0, dy: 0, dz: -1 });
    if (!options.length) return '';

    const scored = options.map(opt => {
      const buckets = new Set();
      for (let i = 0; i < candidates.length; i++) {
        const c = candidates[i];
        const nk = `${c.x + opt.dx},${c.y + opt.dy},${c.z + opt.dz}`;
        buckets.add(sigFingerprint(state.nodes[nk]));
      }
      return { label: opt.label, score: buckets.size };
    }).sort((a, b) => b.score - a.score);

    return scored.slice(0, 2).map(s => s.label).join(' / ');
  }

  function updateLocateBanner() {
    const banner = document.getElementById('jmap-locbar');
    const msgEl = document.getElementById('jmap-locbar-msg');
    const btnHud = document.getElementById('jmap-blocate');
    const btnMini = document.getElementById('jmap-mlocate');
    const isAct = Boolean(locator && locator.active && Array.isArray(locator.candidates) && locator.candidates.length);

    if (btnHud) btnHud.classList.toggle('jmap-warn', isAct);
    if (btnMini) btnMini.classList.toggle('is-on', isAct);
    if (!banner || !msgEl) return;

    if (!isAct) {
      banner.classList.remove('jmap-show');
      return;
    }

    const curZ = pos().z;
    const otherFloorCount = locator.candidates.filter(c => c.z !== curZ).length;
    const sig = readCurrentCompassSig();
    const hintDir = suggestBestDirections(locator.candidates, sig);
    const dirPart = hintDir
      ? t(` · Mova para: ${hintDir}`, ` · Move: ${hintDir}`)
      : t(' · Mova 1 passo', ' · Move 1 step');
    const floorNote = otherFloorCount > 0
      ? t(` (${otherFloorCount} em outro piso)`, ` (${otherFloorCount} on other floor)`)
      : '';

    msgEl.textContent = t(
      `🎯 ${locator.candidates.length} locais possíveis${floorNote}${dirPart}`,
      `🎯 ${locator.candidates.length} possible spots${floorNote}${dirPart}`
    );
    banner.classList.add('jmap-show');
  }

  function lockLocatedPosition(winner) {
    locator = null;
    saveLocator();
    panX = 0;
    panY = 0;
    state.path.push({ x: winner.x, y: winner.y, z: winner.z, c: true });
    state.moves.push({ t: Date.now(), k: 'pos', mode: 'set', before: { ...pos() }, x: winner.x, y: winner.y, z: winner.z });
    saveState();
    scanExits();
    updateLocateBanner();
    renderAll();
    drawMini();
    showToast(`🎯 ${t('Localizado em', 'Located at')} (${winner.x}, ${winner.y}) · ${fmtFloor(winner.z)}!`, false, 3200);
  }

  function cancelLocator(silent = false) {
    if (!locator) return;
    locator = null;
    saveLocator();
    updateLocateBanner();
    drawMini();
    if (!silent) showToast(t('Autolocalização cancelada', 'Autolocation cancelled'));
  }

  function startLocate() {
    if (locator && locator.active) {
      cancelLocator();
      return;
    }

    const nodeKeys = Object.keys(state.nodes || {});
    if (!nodeKeys.length) {
      showToast(t('Carregue ou explore um mapa primeiro.', 'Load or explore a map first.'), true);
      return;
    }

    const sig = readCurrentCompassSig();
    if (!sig) {
      showToast(t('Sem bússola visível nesta tela.', 'No compass visible on this screen.'), true);
      return;
    }

    const matches = [];
    for (let i = 0; i < nodeKeys.length; i++) {
      const nk = nodeKeys[i];
      if (nodeMatchesSig(state.nodes[nk], sig)) {
        const [x, y, z] = nk.split(',').map(Number);
        matches.push({ x, y, z, key: nk });
      }
    }

    if (!matches.length) {
      showToast(t('Nenhum ponto do mapa tem essas saídas exatas.', 'No node in the map matches these exact exits.'), true, 3000);
      return;
    }

    if (matches.length === 1) {
      lockLocatedPosition(matches[0]);
      return;
    }

    locator = { active: true, candidates: matches, pendingDelta: null };
    saveLocator();
    panX = 0;
    panY = 0;
    updateLocateBanner();
    drawMini();
    const sug = suggestBestDirections(matches, sig);
    showToast(
      sug
        ? t(`🎯 ${matches.length} locais compatíveis! Mova para (${sug}) para confirmar.`, `🎯 ${matches.length} matching spots! Move (${sug}) to confirm.`)
        : t(`🎯 ${matches.length} locais compatíveis! Dê 1 passo para confirmar.`, `🎯 ${matches.length} matching spots! Take 1 step to confirm.`),
      false,
      3600
    );
  }

  function advanceLocator(dx, dy, dz) {
    if (!locator || !locator.active) return false;
    locator.pendingDelta = null;
    const sig = readCurrentCompassSig();
    if (!sig) {
      saveLocator();
      updateLocateBanner();
      return false;
    }

    const filtered = [];
    const seen = new Set();
    for (let i = 0; i < locator.candidates.length; i++) {
      const c = locator.candidates[i];
      const nx = c.x + dx;
      const ny = c.y + dy;
      const nz = c.z + dz;
      const nk = `${nx},${ny},${nz}`;
      if (seen.has(nk)) continue;
      seen.add(nk);
      if (nodeMatchesSig(state.nodes[nk], sig)) {
        filtered.push({ x: nx, y: ny, z: nz, key: nk });
      }
    }

    if (!filtered.length) {
      cancelLocator(true);
      showToast(t('Nenhum ponto do mapa combinou após esse movimento — localização cancelada.', 'No map spot matched after that move — location cancelled.'), true, 3400);
      return false;
    }

    if (filtered.length === 1) {
      lockLocatedPosition(filtered[0]);
      return true;
    }

    locator.candidates = filtered;
    saveLocator();
    updateLocateBanner();
    drawMini();
    const sug = suggestBestDirections(filtered, sig);
    showToast(
      sug
        ? t(`🎯 Restam ${filtered.length} opções. Mova (${sug}) novamente.`, `🎯 ${filtered.length} options left. Move (${sug}) again.`)
        : t(`🎯 Restam ${filtered.length} opções. Dê mais 1 passo.`, `🎯 ${filtered.length} options left. Move 1 more step.`),
      false,
      3200
    );
    return true;
  }

  function isLocalUiMutationNode(node) {
    if (!node) return false;
    if (node === arrow || node === hud || node === mini || node === mapsModal || node === editorModal || node === toast || node === progress) return true;
    if (typeof node.closest === 'function') {
      return Boolean(node.closest(`#${HUD_ID}, #${MINI_ID}, #${MAPS_ID}, #${EDITOR_ID}, #${TOAST_ID}, #${PROGRESS_ID}, #jmap-arrow`));
    }
    return false;
  }

  function hasMeaningfulCompassMutation(mutations) {
    if (!Array.isArray(mutations) || !mutations.length) return true;
    for (let i = 0; i < mutations.length; i++) {
      const m = mutations[i];
      if (isLocalUiMutationNode(m.target)) continue;
      let localOnly = true;
      const checkList = list => {
        if (!list) return;
        for (let j = 0; j < list.length; j++) {
          if (!isLocalUiMutationNode(list[j])) {
            localOnly = false;
            return;
          }
        }
      };
      checkList(m.addedNodes);
      if (localOnly) checkList(m.removedNodes);
      if (!localOnly) return true;
    }
    return false;
  }

  function watchCompass(expectedToken = mountToken) {
    if (compassObserver) {
      try { compassObserver.disconnect(); } catch (_) {}
      compassObserver = null;
    }
    clearTimeout(compassDebounceTimer);
    compassDebounceTimer = null;
    const root = document.getElementById('ppm-main') || document.getElementById('ppm-content') || document.body;
    if (!root || typeof MutationObserver !== 'function') return;
    const obs = new MutationObserver(mutations => {
      if (!isMounted(expectedToken)) return;
      if (!hasMeaningfulCompassMutation(mutations)) return;
      clearTimeout(compassDebounceTimer);
      compassDebounceTimer = setTimeout(() => {
        if (!isMounted(expectedToken)) return;
        btnCache = null;
        setupCompass();
        const charChanged = syncActiveCharacter(document);
        const travelSwitched = consumePendingTravel(document);
        const zoneChanged = syncZoneFromDoc(document) || travelSwitched;
        let committed = false;
        const canCommitPending = !pendingMoveWatch ||
          !pendingMoveWatch.btnEl ||
          !pendingMoveWatch.btnEl.isConnected ||
          !pendingMoveWatch.compassEl ||
          !pendingMoveWatch.compassEl.isConnected;
        if (canCommitPending) {
          if (locator && locator.active && locator.pendingDelta) {
            const pd = locator.pendingDelta;
            if (advanceLocator(pd.dx || 0, pd.dy || 0, pd.dz || 0)) committed = true;
          } else {
            committed = consumePendingMove(document);
          }
        }
        const hasNotifOutcome = Boolean(extractAjaxErrorMsg(document) || extractSuccessNotif(document));
        const itemRemovedFromRoom = Boolean(pendingItemWatch && pendingItemWatch.btnEl && !pendingItemWatch.btnEl.isConnected && useButtons().length === 0);
        const canCommitItem = Boolean(pendingItemWatch && (hasNotifOutcome || itemRemovedFromRoom));
        if (canCommitItem && consumePendingItemUse(document)) {
          committed = true;
        }
        maybeTriggerPendingAutoLocate();
        const scanned = scanExits();
        if (charChanged || zoneChanged || committed || scanned) {
          renderAll();
        } else {
          updateCompassAvailabilityUI();
        }
      }, 250);
    });
    obs.observe(root, { childList: true, subtree: true });
    const notifSel = '#ppm-notifications, #notifications, .notifications, #ctl00_cphTopColumn_ctl00_divNotifications, [id*="Notif"], [id*="notif"]';
    document.querySelectorAll?.(notifSel).forEach(nr => {
      if (nr && nr !== root && !isOwnUiNode(nr) && (!root.contains || !root.contains(nr))) {
        obs.observe(nr, { childList: true, subtree: true });
      }
    });
    compassObserver = obs;
  }

  /* ---------------- AJAX Seguro + Escopo de document.write ---------------- */
  function parsePostBack(href) {
    const m = /__doPostBack\(\s*'([^']*)'\s*,\s*'([^']*)'\s*\)/.exec(href || '');
    return m ? { t: m[1], a: m[2] } : null;
  }

  function canAjax(anchor) {
    return typeof window.fetch === 'function' &&
      Boolean(document.getElementById('aspnetForm')) &&
      Boolean(parsePostBack(anchor && anchor.getAttribute('href')));
  }

  function reexecScriptsWithWriteGuard(root) {
    const origWrite = document.write;
    const origWriteln = document.writeln;
    const insertInline = (html) => {
      try {
        const d = document.createElement('div');
        d.innerHTML = html == null ? '' : String(html);
        const cur = document.currentScript;
        const parent = (cur && cur.parentNode) || root || document.body;
        const ref = cur ? cur.nextSibling : null;
        while (d.firstChild) parent.insertBefore(d.firstChild, ref);
      } catch (_) {}
    };
    try {
      document.write = html => insertInline(html);
      document.writeln = html => insertInline(html == null ? '' : `${html}\n`);
    } catch (_) {}

    try {
      const scripts = root.querySelectorAll('script');
      for (let i = 0; i < scripts.length; i++) {
        const old = scripts[i];
        const s = document.createElement('script');
        for (let j = 0; j < old.attributes.length; j++) {
          s.setAttribute(old.attributes[j].name, old.attributes[j].value);
        }
        if (!old.src) s.text = old.text || old.textContent || '';
        if (old.parentNode) old.parentNode.replaceChild(s, old);
      }
    } finally {
      try {
        document.write = origWrite;
        document.writeln = origWriteln;
      } catch (_) {}
    }
  }

  function extractAjaxErrorMsg(doc) {
    if (!doc) return '';
    const errNodes = doc.querySelectorAll(
      '#ppm-main #notifications .notification-error, #ppm-notifications .notification-error, #ppm-notifications .notificationError, ' +
      '#ppm-notifications .notification-warning, #ppm-notifications .error, #notifications .notification-error, #notifications .notificationError, ' +
      '.notifications .notification-error, div.notification-real.notification-error, .notification-error, .notificationError, ' +
      '.notification-warning, .notificationWarning, .alert-danger, .validation-summary-errors, [id$="_lblError"]'
    );
    for (const el of errNodes) {
      if (isOwnUiNode(el)) continue;
      if (el.closest && el.closest('#ctl00_ucMenu, .toolbar, .badge, a[href*="Notifications"]')) continue;
      const txt = String(el.textContent || '').replace(/\s+/g, ' ').trim();
      if (txt && !/^\d+$/.test(txt) && txt.length >= 6) return txt;
    }

    const notifHosts = doc.querySelectorAll(
      '#ppm-main #notifications, #ppm-notifications, #notifications, .notifications, ' +
      '#ctl00_cphTopColumn_ctl00_divNotifications, div.notification-real, .notification-real, [id*="pnlMessage"]'
    );
    const emptyNotifRe = /^(?:nenhuma\s+nova\s+informa[çc][ãa]o|no\s+new\s+information)\b/i;

    for (const host of notifHosts) {
      if (isOwnUiNode(host)) continue;
      const candidates = host.querySelectorAll ? Array.from(host.querySelectorAll('div, p, li, span, .notification, .notification-real')) : [];
      candidates.unshift(host);
      for (const el of candidates) {
        if (isOwnUiNode(el)) continue;
        if (el.closest && el.closest('.toolbar, #ctl00_ucMenu, a[href*="Notifications"], .badge, [id*="NotificationCount"]')) continue;
        const cls = String((el.className && typeof el.className === 'string' ? el.className : '') || '');
        if (/notification-success|notificationsuccess/i.test(cls)) continue;
        if (el.classList && (el.classList.contains('notification-success') || el.classList.contains('notificationSuccess'))) continue;
        const txt = String(el.textContent || '').replace(/\s+/g, ' ').trim();
        if (!txt || /^\d+$/.test(txt) || txt.length < 6 || emptyNotifRe.test(txt)) continue;

        if (/error|warn|danger|negative|alert/i.test(cls)) {
          return txt;
        }

        if ((doc === document && isRedNotifBg(el)) || isCooldownOrErrNotifText(txt)) {
          return txt;
        }
      }
    }
    return '';
  }

  function isLoginDoc(doc) {
    if (!doc) return false;
    const hasPass = !!doc.querySelector('input[type="password"], input[id*="txtPassword"], input[name*="txtPassword"]');
    const hasGame = !!doc.querySelector('#ppm-sidemenu, #ppm-content, #ctl00_cphLeftColumn');
    return hasPass && !hasGame;
  }

  function progressShow() { if (progress) progress.classList.add('jmap-show'); }
  function progressHide() { if (progress) progress.classList.remove('jmap-show'); }

  function recordDirection(dir) {
    panX = 0;
    panY = 0;
    if (locator && locator.active) {
      advanceLocator(DIRS[dir].dx, DIRS[dir].dy, 0);
      return;
    }
    const p = pos();
    state.path.push({ x: p.x + DIRS[dir].dx, y: p.y + DIRS[dir].dy, z: p.z });
    state.moves.push({ t: Date.now(), k: 'm', d: dir, z: p.z });
    saveState();
  }

  function recordFloor(delta) {
    panX = 0;
    panY = 0;
    if (locator && locator.active) {
      advanceLocator(0, 0, delta);
      return;
    }
    const p = pos();
    const nextZ = p.z + delta;
    state.path.push({ x: p.x, y: p.y, z: nextZ });
    state.moves.push({ t: Date.now(), k: delta > 0 ? 'u' : 'd', z: nextZ });
    saveState();
  }

  function setPendingLocatorDelta(dx, dy, dz, btnEl = null) {
    if (locator && locator.active) {
      locator.pendingDelta = { dx, dy, dz };
      pendingMoveWatch = {
        compassEl: compass || null,
        btnEl: btnEl || null,
        armedAt: Date.now()
      };
      saveLocator();
    }
  }

  function serializeAspNetForm(doc, form, pb) {
    const body = new URLSearchParams();
    if (form && typeof form.querySelectorAll === 'function') {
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
    }
    ['__VIEWSTATE', '__VIEWSTATEGENERATOR', '__EVENTVALIDATION', '__PREVIOUSPAGE'].forEach(name => {
      const el = doc.querySelector(`input[name="${name}"]`);
      if (el && !body.has(name)) {
        body.set(name, el.value ?? '');
      }
    });
    if (pb) {
      body.set('__EVENTTARGET', pb.t || '');
      body.set('__EVENTARGUMENT', pb.a || '');
    }
    return body;
  }

  function ajaxMove(anchor, onConfirmed) {
    const form = document.getElementById('aspnetForm');
    const pb = parsePostBack(anchor && anchor.getAttribute('href'));
    if (!form || !pb || typeof window.fetch !== 'function' || moving) return false;

    const body = serializeAspNetForm(document, form, pb);
    const actionUrl = new URL(form.getAttribute('action') || window.location.href, window.location.href).href;

    moving = true;
    progressShow();

    const release = () => {
      moving = false;
      progressHide();
    };

    fetch(actionUrl, {
      method: 'POST',
      body: body.toString(),
      headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
      credentials: 'same-origin'
    })
      .then(async r => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return { html: await r.text(), finalUrl: r.url || actionUrl };
      })
      .then(({ html, finalUrl }) => {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        if (isLoginDoc(doc)) {
          throw new Error(t('Sessão expirada', 'Session expired'));
        }
        const nf = doc.getElementById('aspnetForm');
        const cf = document.getElementById('aspnetForm');
        if (!nf || !cf || (!nf.querySelector('[id*="btnMove"]') && !nf.querySelector('.fe-move'))) {
          throw new Error('no_compass');
        }

        const errMsg = extractAjaxErrorMsg(doc);
        const prevVs = document.querySelector('input[name="__VIEWSTATE"]')?.value || '';
        const nextVs = doc.querySelector('input[name="__VIEWSTATE"]')?.value || '';
        if (!errMsg && nf.innerHTML === cf.innerHTML && nextVs === prevVs) {
          throw new Error('ajax_no_change');
        }

        const nfAction = nf.getAttribute && nf.getAttribute('action');
        if (nfAction && cf.setAttribute) {
          cf.setAttribute('action', nfAction);
        }
        try {
          if (finalUrl && finalUrl !== window.location.href && window.history && typeof window.history.replaceState === 'function') {
            window.history.replaceState(null, '', finalUrl);
          }
        } catch (_) {}

        cf.innerHTML = nf.innerHTML;
        reexecScriptsWithWriteGuard(cf);
        btnCache = null;
        setupCompass();
        syncActiveCharacter(document);

        if (errMsg) {
          showToast(errMsg.slice(0, 140), true, 3200);
          shakeCompass();
          renderAll();
          release();
          return;
        }

        if (typeof onConfirmed === 'function') {
          onConfirmed();
        }
        scanExits();
        window.scrollTo(0, 0);
        renderAll();
        drawMini();
        release();
      })
      .catch(() => {
        release();
        if (anchor && typeof anchor.getAttribute === 'function') {
          const id = anchor.id || '';
          const matchDir = (() => {
            const j = id.indexOf('btnMove');
            if (j >= 0) {
              const sfx = id.slice(j);
              for (const k in DIRS) if (DIRS[k].btn === sfx) return k;
            }
            return null;
          })();
          if (matchDir) savePendingMove({ kind: 'm', dir: matchDir, ts: Date.now() }, anchor);
          else if (/btnMoveUp$/.test(id)) savePendingMove({ kind: 'f', delta: 1, ts: Date.now() }, anchor);
          else if (/btnMoveDown$/.test(id)) savePendingMove({ kind: 'f', delta: -1, ts: Date.now() }, anchor);
        }
        synthClick = true;
        try { fire(anchor); } finally { synthClick = false; }
      });

    return true;
  }

  /* ---------------- Movimentação ---------------- */
  let lastAt = 0;
  function throttled() {
    const now = Date.now();
    if (now - lastAt < 110) return true;
    lastAt = now;
    return false;
  }

  function doMove(dir, forceReal = false) {
    if (!DIRS[dir] || moving || throttled()) return;
    viewZone = questMap.activeZone;
    const btn = findBtn(DIRS[dir].btn);
    if (!btn) {
      flash(slotCell(dir), 'bad');
      shakeCompass();
      showToast(`${dirLabel(dir)}: ${t('saída indisponível neste local', 'exit unavailable here')}`, true);
      return;
    }

    const useAjax = ajaxMode && !forceReal && canAjax(btn);
    if (useAjax) {
      ajaxMove(btn, () => {
        recordDirection(dir);
        flash(findBtn(DIRS[dir].btn), 'ok');
        bigArrow(dir);
      });
      return;
    }

    if (locator && locator.active) {
      setPendingLocatorDelta(DIRS[dir].dx, DIRS[dir].dy, 0, btn);
    } else {
      savePendingMove({ kind: 'm', dir, zone: questMap.activeZone, ts: Date.now() }, btn);
    }
    flash(btn, 'ok');
    bigArrow(dir);
    synthClick = true;
    try { fire(btn); } finally { synthClick = false; }
  }

  function doFloor(delta, forceReal = false) {
    if (moving || throttled()) return;
    viewZone = questMap.activeZone;
    const up = delta > 0;
    const btn = findBtn(up ? 'btnMoveUp' : 'btnMoveDown');
    if (!btn) {
      flash(slotCell(up ? 'UP' : 'DOWN'), 'bad');
      shakeCompass();
      showToast(
        `${up ? t('Para cima', 'Up') : t('Para baixo', 'Down')}: ${t('saída indisponível neste local', 'exit unavailable here')}`,
        true
      );
      return;
    }

    const useAjax = ajaxMode && !forceReal && canAjax(btn);
    if (useAjax) {
      ajaxMove(btn, () => {
        recordFloor(delta);
        const curZ = pos().z;
        showToast(`${up ? '▲' : '▼'} ${up ? t('Subiu', 'Went up') : t('Desceu', 'Went down')} — ${fmtFloor(curZ)}`);
      });
      return;
    }

    if (locator && locator.active) {
      setPendingLocatorDelta(0, 0, delta, btn);
    } else {
      savePendingMove({ kind: 'f', delta, zone: questMap.activeZone, ts: Date.now() }, btn);
    }
    flash(btn, 'ok');
    synthClick = true;
    try { fire(btn); } finally { synthClick = false; }
  }

  /* ---------------- Desfazer / Corrigir Posição / Itens ---------------- */
  function undoLast() {
    if (!state.moves.length) {
      showToast(t('Nada para desfazer', 'Nothing to undo'));
      return;
    }
    const m = state.moves.pop();
    let desc = '';
    if (m.k === 'm') {
      if (state.path.length > 1) state.path.pop();
      desc = DIRS[m.d] ? dirLabel(m.d) : t('passo', 'step');
    } else if (m.k === 'u' || m.k === 'd') {
      if (state.path.length > 1) state.path.pop();
      desc = t('piso', 'floor');
    } else if (m.k === 'pos') {
      if (m.mode === 'pop') {
        state.path.push(m.point);
      } else {
        const L = state.path[state.path.length - 1];
        if (L && m.before) {
          L.x = m.before.x;
          L.y = m.before.y;
          L.z = m.before.z;
          if (m.before.c) L.c = true;
          else delete L.c;
        }
      }
      desc = t('posição', 'position');
    } else if (m.k === 'item') {
      const n = state.nodes[m.key];
      if (n) {
        n.item = m.prev;
        if (!n.item) delete n.itemUsed;
      }
      desc = 'item';
    }
    saveState();
    renderAll();
    showToast(`${t('Desfeito', 'Undone')}: ${desc} ↶`);
  }

  function correctPos(x, y, z) {
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
      showToast(t('Coordenadas inválidas', 'Invalid coordinates'), true);
      return;
    }
    x = Math.round(x);
    y = Math.round(y);
    z = Math.round(z);
    const last = pos();
    if (last.x === x && last.y === y && last.z === z) {
      showToast(t('Já estamos aqui ✓', 'Already here ✓'));
      setPick(false);
      return;
    }
    const prev = state.path.length > 1 ? state.path[state.path.length - 2] : null;
    if (prev && prev.x === x && prev.y === y && prev.z === z) {
      const popped = state.path.pop();
      state.moves.push({ t: Date.now(), k: 'pos', mode: 'pop', point: popped, x: popped.x, y: popped.y, z: popped.z });
    } else {
      const before = { x: last.x, y: last.y, z: last.z, c: last.c };
      state.path[state.path.length - 1] = { x, y, z, c: true };
      state.moves.push({ t: Date.now(), k: 'pos', mode: 'set', before, x, y, z });
    }
    saveState();
    renderAll();
    showToast(`📍 ${t('Estamos em', 'At')} ${x},${y} · ${fmtFloor(z)}`);
    setPick(false);
  }

  function markItemOnCurrentNode(lbl = '', recordHistory = false) {
    const p = pos();
    const k = nodeKey(p);
    const n = nodeAt(p, true);
    const wasMarked = !!n.item;
    n.item = true;
    delete n.itemDismissed;
    if (lbl) n.itemName = lbl;
    if (recordHistory && !wasMarked) {
      state.moves.push({ t: Date.now(), k: 'item', key: k, prev: false });
    }
    saveState();
    renderAll();
  }

  function toggleItem() {
    const p = pos();
    const k = nodeKey(p);
    const n = nodeAt(p, true);
    const prev = !!n.item;
    n.item = !prev;
    if (n.item) {
      n.itemManual = true;
      delete n.itemDismissed;
    } else {
      n.itemDismissed = true;
      delete n.itemManual;
      delete n.itemName;
      delete n.itemUsed;
      setCharNodeUsed(activeChar.id, questMap.libraryMapId || 'local', questMap.activeZone, k, false);
    }
    state.moves.push({ t: Date.now(), k: 'item', key: k, prev });
    saveState();
    renderAll();
    showToast(n.item
      ? `🔶 ${t('Item marcado em', 'Item marked at')} ${p.x},${p.y} · ${fmtFloor(p.z)}`
      : `${t('Item removido de', 'Item removed from')} ${p.x},${p.y}`);
  }

  function showPos() {
    const p = pos();
    showToast(`📍 ${t('Estamos em', 'At')} ${p.x},${p.y} · ${fmtFloor(p.z)}`);
  }

  function centerOnCurrentPos() {
    viewZone = questMap.activeZone;
    if (miniMinimized && mini) {
      miniMinimized = false;
      storeSet(STORAGE_KEYS.miniMin, false);
      mini.classList.remove('jmap-min');
      const mMinBtn = document.getElementById('jmap-mini-min');
      if (mMinBtn) mMinBtn.textContent = '−';
    }
    panX = 0;
    panY = 0;
    syncZoneBarUI();
    drawMini();
    const p = pos();
    showToast(`🎯 ${t('Centralizado em', 'Centered at')} ${p.x},${p.y} · ${fmtFloor(p.z)}`);
  }

  /* ---------------- Espaço: usar item visível no jogo ---------------- */
  let itemPick = null;

  function cancelItemPick(msg) {
    if (!itemPick) return;
    clearTimeout(itemPick.timer);
    itemPick = null;
    if (msg) showToast(msg);
  }

  function isTravelHeadingText(txt) {
    return /aspectos?\s+geogr|geographical\s+(?:aspects|features)/i.test(String(txt || ''));
  }

  function isItemHeadingText(txt) {
    return /itens?\s+especiais|quest\s+items|partes\s+de\s+constru|building\s+parts|furnishings|equipamentos?|consum/i.test(String(txt || ''));
  }

  function isTravelSectionRow(row) {
    if (!row) return false;
    const rowTxt = String(row.textContent || '').replace(/\s+/g, ' ').trim();
    if (/(?:caminho\s+longo|long\s+and\s+winding|travel\s+to\b)/i.test(rowTxt)) return true;

    let cur = row.previousElementSibling;
    while (cur) {
      const th = cur.querySelector && cur.querySelector('th, .subtitle, h3, h4, strong, b');
      const hasAction = Boolean(cur.querySelector && cur.querySelector('a, input, button'));
      const txt = String((th ? th.textContent : cur.textContent) || '').replace(/\s+/g, ' ').trim();
      if (th || (!hasAction && txt)) {
        if (isTravelHeadingText(txt)) return true;
        if (isItemHeadingText(txt)) return false;
      }
      cur = cur.previousElementSibling;
    }

    const table = row.closest ? row.closest('table') : null;
    if (table) {
      let sib = table.previousElementSibling;
      while (sib) {
        const txt = String(sib.textContent || '').replace(/\s+/g, ' ').trim();
        if (txt) {
          if (isTravelHeadingText(txt)) return true;
          if (isItemHeadingText(txt)) return false;
        }
        sib = sib.previousElementSibling;
      }
    }
    return false;
  }

  function isTravelButton(btn) {
    if (!btn) return false;
    const id = String(btn.id || '');
    if (/(?:btnTravel|btnAspect|btnFeature|btnGoTo)/i.test(id)) return true;
    const attrTxt = `${btn.getAttribute ? (btn.getAttribute('title') || '') : ''} ${btn.getAttribute ? (btn.getAttribute('alt') || '') : ''}`;
    if (/aspectos?\s+geogr|geographical|caminho|viajar|travel/i.test(attrTxt)) return true;
    const container = btn.closest ? btn.closest('tr, li, p, div.item') : null;
    return isTravelSectionRow(container);
  }

  function travelRowLabel(row, fallbackEl = null) {
    if (row) {
      const link = row.querySelector && row.querySelector('a[href]');
      const linkTxt = link && String(link.textContent || '').replace(/\s+/g, ' ').trim();
      if (linkTxt && !/^usar$|^use$/i.test(linkTxt)) {
        const fullTxt = String(row.textContent || '').replace(/\s+/g, ' ').trim();
        return fullTxt.length > linkTxt.length && fullTxt.length <= 80 ? fullTxt : linkTxt;
      }
      const cleanTxt = String(row.textContent || '').replace(/\s+/g, ' ').trim();
      if (cleanTxt) return cleanTxt.slice(0, 80);
    }
    if (fallbackEl && fallbackEl.getAttribute) {
      const attr = fallbackEl.getAttribute('title') || fallbackEl.getAttribute('alt') || '';
      if (attr) return String(attr).replace(/\s+/g, ' ').trim();
    }
    return t('Caminho', 'Travel');
  }

  function scanTravelAspects() {
    const scope = document.querySelector('#ppm-content, #ctl00_cphLeftColumn');
    if (!scope || !scope.querySelectorAll) return { hasTravel: false, names: [] };
    const names = [];
    const seen = new Set();
    const pushName = nm => {
      const clean = String(nm || '').replace(/\s+/g, ' ').trim();
      if (clean && !seen.has(clean)) {
        seen.add(clean);
        names.push(clean);
      }
    };

    const rows = scope.querySelectorAll('tr');
    for (let i = 0; i < rows.length; i++) {
      const tr = rows[i];
      const action = tr.querySelector && tr.querySelector('[id$="btnUse"], [id*="btnTravel"], [id*="btnAspect"], [id*="btnFeature"], [id*="btnGoTo"], a[href], input[type="image"], button');
      if (!action) continue;
      if (action.closest && action.closest('#ctl00_cphRightColumn')) continue;
      const isTravel = isTravelButton(action) || isTravelSectionRow(tr);
      if (!isTravel) continue;
      pushName(travelRowLabel(tr, action));
    }
    return { hasTravel: names.length > 0, names };
  }

  function useButtons() {
    const scope = document.querySelector('#ppm-content, #ctl00_cphLeftColumn') || document;
    const all = scope.querySelectorAll('[id$="btnUse"], [id*="btnUseItem"], [id*="btnUsePart"]');
    const out = [];
    for (let i = 0; i < all.length; i++) {
      const b = all[i];
      if (b.disabled) continue;
      if (!b.getClientRects || !b.getClientRects().length) continue;
      if (isTravelButton(b)) continue;
      out.push(b);
    }
    return out;
  }

  function itemLabel(b) {
    try {
      const row = b.closest('tr');
      const link = row && row.querySelector('a[id$="_lnkItem"], a[href*="/ItemDetails/"], a[href]');
      const name = link && String(link.textContent || '').replace(/\s+/g, ' ').trim();
      if (name) return name;
    } catch (_) {}
    return String(b.getAttribute('title') || b.getAttribute('alt') || 'item').replace(/\s+/g, ' ').trim();
  }

  function clickUse(b) {
    if (!b || !b.isConnected) {
      cancelItemPick(t('A lista de itens mudou — pressione Espaço novamente', 'Item list changed — press Space again'));
      return;
    }
    const lbl = itemLabel(b);
    cancelItemPick();
    if (compass) {
      markItemOnCurrentNode(lbl, true);
      savePendingItemUse({ key: nodeKey(pos()), zone: questMap.activeZone, name: lbl, ts: Date.now() }, b);
    }
    showToast(`🔶 ${t('Usando', 'Using')}: ${lbl}`);
    b.click();
  }

  function pickItem(idx) {
    if (!itemPick) return;
    const b = itemPick.btns[idx];
    if (!b) {
      showToast(t('Opção inválida', 'Invalid option'), true);
      return;
    }
    clickUse(b);
  }

  function spaceItem() {
    const btns = useButtons();
    if (!btns.length) {
      cancelItemPick();
      showToast(t('Não há itens para uso no local.', 'No usable items found on this page.'));
      return;
    }
    if (btns.length === 1) {
      cancelItemPick();
      clickUse(btns[0]);
      return;
    }
    const n = Math.min(btns.length, 9);
    const parts = [];
    for (let i = 0; i < n; i++) parts.push(`${i + 1}) ${itemLabel(btns[i])}`);
    cancelItemPick();
    itemPick = { btns: btns.slice(0, n), timer: null };
    itemPick.timer = setTimeout(() => { itemPick = null; }, 8000);
    showToast(`${t('Usar item (tecle 1–9)', 'Use item (press 1–9)')}: ${parts.join(' · ')}`, false, 8000);
  }

  function setPick(on) {
    picking = !!on;
    if (mini) mini.classList.toggle('jmap-pick', picking);
    const form = document.getElementById('jmap-posform');
    if (form) {
      form.classList.toggle('jmap-show', picking);
      if (picking) {
        const p = pos();
        const ix = document.getElementById('jmap-px');
        const iy = document.getElementById('jmap-py');
        const iz = document.getElementById('jmap-pz');
        if (ix) ix.value = p.x;
        if (iy) iy.value = p.y;
        if (iz) iz.value = p.z;
        showToast(t('Clique no mapa ou digite X/Y/Z · Esc cancela', 'Click map or enter X/Y/Z · Esc cancels'));
      }
    }
  }

  function readPosForm() {
    const ix = document.getElementById('jmap-px');
    const iy = document.getElementById('jmap-py');
    const iz = document.getElementById('jmap-pz');
    correctPos(parseInt(ix && ix.value, 10), parseInt(iy && iy.value, 10), parseInt(iz && iz.value, 10));
  }

  /* ---------------- Biblioteca de Mapas & Exportar / Importar ---------------- */
  let savedMapsDraft = [];
  let selectedLibraryMapId = '';
  let mapsDraftDirty = false;

  function pendingLocateStorageKey(charId) {
    return `${STORAGE_KEYS.charPendingLocatePrefix}${charId || 'default'}`;
  }

  function cloneMapPayload(src, opts = {}) {
    const container = loadQuestContainer(src, opts);
    if (container) {
      const curZone = container.zones[container.activeZone] || defaultMapState();
      return {
        activeZone: container.activeZone,
        zones: container.zones,
        moves: curZone.moves,
        path: curZone.path,
        nodes: curZone.nodes
      };
    }
    const single = defaultMapState();
    return {
      activeZone: 'Principal',
      zones: { Principal: single },
      moves: single.moves,
      path: single.path,
      nodes: single.nodes
    };
  }

  function normalizeSavedMapEntry(raw, fallbackIdx = 0) {
    if (!raw || typeof raw !== 'object') return null;
    const payload = cloneMapPayload(raw, { stripUsed: true });
    const id = String(raw.id || `map_${Date.now()}_${fallbackIdx}_${Math.random().toString(36).slice(2, 6)}`);
    const name = String(raw.name || raw.title || `${t('Mapa', 'Map')} ${fallbackIdx + 1}`).trim() || `${t('Mapa', 'Map')} ${fallbackIdx + 1}`;
    return {
      id,
      name,
      randomStart: Boolean(raw.randomStart),
      activeZone: payload.activeZone,
      zones: payload.zones,
      moves: payload.moves,
      path: payload.path,
      nodes: payload.nodes,
      updatedAt: Number(raw.updatedAt) || Date.now()
    };
  }

  function migrateDefaultMapToLibrary() {
    if (storeGet('pm_jmap_def_migrated_v1', false)) return;
    storeSet('pm_jmap_def_migrated_v1', true);
    const defRaw = storeGet(mapStorageKey('default'), null);
    if (!defRaw || typeof defRaw !== 'object') return;
    const defCont = loadQuestContainer(defRaw, { stripUsed: true });
    if (!defCont || !defCont.zones) return;
    let totalNodes = 0;
    for (const zk in defCont.zones) {
      totalNodes += Object.keys((defCont.zones[zk] && defCont.zones[zk].nodes) || {}).length;
    }
    if (totalNodes <= 2) return;
    const lib = loadSavedMaps();
    if (lib.some(m => m.id === 'rescued_default')) return;
    const duplicate = lib.some(m => {
      const zObj = m.zones || {};
      let cnt = 0;
      for (const zk in zObj) cnt += Object.keys((zObj[zk] && zObj[zk].nodes) || {}).length;
      return cnt === totalNodes && Object.keys(zObj).length === Object.keys(defCont.zones).length;
    });
    if (duplicate) return;
    const entry = normalizeSavedMapEntry({
      id: 'rescued_default',
      name: t('Mapa anterior (recuperado)', 'Previous map (recovered)'),
      randomStart: Boolean(defCont.randomStart),
      activeZone: defCont.activeZone,
      zones: defCont.zones
    }, lib.length);
    if (entry) {
      lib.push(entry);
      saveSavedMaps(lib);
    }
  }

  function loadSavedMaps() {
    const raw = storeGet(STORAGE_KEYS.savedMaps, []);
    if (!Array.isArray(raw)) return [];
    const out = [];
    for (let i = 0; i < raw.length; i++) {
      const entry = normalizeSavedMapEntry(raw[i], i);
      if (entry) out.push(entry);
    }
    return out;
  }

  function saveSavedMaps(list) {
    const clean = [];
    const arr = Array.isArray(list) ? list : [];
    for (let i = 0; i < arr.length; i++) {
      const entry = normalizeSavedMapEntry(arr[i], i);
      if (entry) clean.push(entry);
    }
    storeSet(STORAGE_KEYS.savedMaps, clean);
    return clean;
  }

  function mapEntryStats(entry) {
    if (!entry) return '';
    const zonesObj = (entry.zones && typeof entry.zones === 'object') ? entry.zones : { Principal: entry };
    const zNames = Object.keys(zonesObj);
    let totalNodes = 0, totalPoints = 0, items = 0, travels = 0, stairs = 0;
    for (let zi = 0; zi < zNames.length; zi++) {
      const z = zonesObj[zNames[zi]] || {};
      totalPoints += Array.isArray(z.path) ? z.path.length : 0;
      const nodesObj = z.nodes || {};
      const nodeKeys = Object.keys(nodesObj);
      totalNodes += nodeKeys.length;
      for (let i = 0; i < nodeKeys.length; i++) {
        const nd = nodesObj[nodeKeys[i]];
        if (!nd) continue;
        if (nd.item) items += 1;
        if (nd.travel) travels += 1;
        if (nd.up || nd.dn) stairs += 1;
      }
    }
    const locMode = entry.randomStart
      ? t('Identificador de localização: ATIVO (início aleatório)', 'Location identifier: ON (random start)')
      : t('Início fixo (sem autolocalização automática)', 'Fixed start (manual/saved start)');
    const zonesLine = zNames.length > 1
      ? `\n🗺️ ${zNames.length} ${t('mapas', 'maps')}: ${zNames.join(', ')}`
      : (zNames[0] && zNames[0] !== 'Principal' ? `\n🗺️ ${t('Mapa', 'Map')}: ${zNames[0]}` : '');
    return `${totalNodes} ${t('locais', 'nodes')} · ${totalPoints} ${t('pontos', 'points')} · 🔶 ${items} · ✈ ${travels} · ▲▼ ${stairs}${zonesLine}\n${locMode}`;
  }

  function selectedDraftMap() {
    return savedMapsDraft.find(m => m.id === selectedLibraryMapId) || savedMapsDraft[0] || null;
  }

  function renderMapsModal() {
    if (!mapsModal) return;
    const sel = document.getElementById('jmap-maps-select');
    const nameIn = document.getElementById('jmap-maps-name');
    const locChk = document.getElementById('jmap-maps-loc');
    const infoEl = document.getElementById('jmap-maps-info');
    const dirtyEl = document.getElementById('jmap-maps-dirty');
    const delBtn = document.getElementById('jmap-maps-del');
    const updBtn = document.getElementById('jmap-maps-update');
    const editBtn = document.getElementById('jmap-maps-edit');
    const useBtn = document.getElementById('jmap-maps-use');

    if (sel) {
      sel.innerHTML = '';
      if (!savedMapsDraft.length) {
        const opt = document.createElement('option');
        opt.value = '';
        opt.textContent = t('— Nenhum mapa salvo —', '— No saved maps —');
        sel.appendChild(opt);
      } else {
        for (let i = 0; i < savedMapsDraft.length; i++) {
          const m = savedMapsDraft[i];
          const opt = document.createElement('option');
          opt.value = m.id;
          const zonesObj = (m.zones && typeof m.zones === 'object') ? m.zones : { Principal: m };
          const zKeys = Object.keys(zonesObj);
          let cnt = 0;
          for (let zi = 0; zi < zKeys.length; zi++) cnt += Object.keys((zonesObj[zKeys[zi]] && zonesObj[zKeys[zi]].nodes) || {}).length;
          const badge = m.randomStart ? ' [🎯]' : '';
          const multi = zKeys.length > 1 ? ` · ${zKeys.length} ${t('mapas', 'maps')}` : '';
          opt.textContent = `${m.name}${badge} (${cnt} ${t('locais', 'nodes')}${multi})`;
          sel.appendChild(opt);
        }
      }
    }

    const cur = selectedDraftMap();
    selectedLibraryMapId = cur ? cur.id : '';
    if (sel) sel.value = selectedLibraryMapId;
    if (nameIn) nameIn.value = cur ? cur.name : '';
    if (locChk) locChk.checked = Boolean(cur && cur.randomStart);
    if (infoEl) {
      infoEl.textContent = cur
        ? mapEntryStats(cur)
        : t('Nenhum mapa na lista. Use "Carregar" para importar um .json ou "+ Do minimapa" para adicionar o mapa atual.', 'No maps in list. Use "Load" to import a .json or "+ From minimap" to save current map.');
      infoEl.style.whiteSpace = 'pre-line';
    }
    if (delBtn) delBtn.disabled = !cur;
    if (updBtn) updBtn.disabled = !cur;
    if (editBtn) editBtn.disabled = !cur;
    if (useBtn) useBtn.disabled = !cur;
    if (dirtyEl) dirtyEl.classList.toggle('jmap-show', mapsDraftDirty);
  }

  /* ---------------- Editor Visual Manual de Mapas ---------------- */
  let ed = null;

  function edCloneZones(rawZones) {
    const out = {};
    for (const zn of Object.keys(rawZones || {})) {
      const rz = rawZones[zn] || {};
      const nodesCopy = {};
      const srcNodes = rz.nodes || {};
      for (const nk of Object.keys(srcNodes)) {
        const sn = srcNodes[nk];
        if (!sn) continue;
        nodesCopy[nk] = {
          e: Array.isArray(sn.e) ? sn.e.slice() : [],
          up: Boolean(sn.up),
          dn: Boolean(sn.dn)
        };
        if (sn.item) {
          nodesCopy[nk].item = true;
          nodesCopy[nk].itemManual = true;
          if (sn.itemName) nodesCopy[nk].itemName = String(sn.itemName);
        }
        if (sn.travel) {
          nodesCopy[nk].travel = true;
          if (sn.travelName) nodesCopy[nk].travelName = String(sn.travelName);
        }
      }
      if (Array.isArray(rz.path)) {
        for (let i = 1; i < rz.path.length; i++) {
          const pa = rz.path[i - 1], pb = rz.path[i];
          if (!pa || !pb || pb.c || pa.z !== pb.z) continue;
          const dx = pb.x - pa.x, dy = pb.y - pa.y;
          if (Math.abs(dx) > 1 || Math.abs(dy) > 1 || (!dx && !dy)) continue;
          const d = deltaDir(dx, dy);
          if (!d) continue;
          const ka = `${pa.x},${pa.y},${pa.z}`;
          const kb = `${pb.x},${pb.y},${pb.z}`;
          if (!nodesCopy[ka]) nodesCopy[ka] = { e: [], up: false, dn: false };
          if (!nodesCopy[kb]) nodesCopy[kb] = { e: [], up: false, dn: false };
          if (!nodesCopy[ka].e.includes(d)) nodesCopy[ka].e.push(d);
          if (!nodesCopy[kb].e.includes(OPP[d])) nodesCopy[kb].e.push(OPP[d]);
        }
      }
      const p0 = Array.isArray(rz.path) && rz.path[0] ? `${rz.path[0].x},${rz.path[0].y},${rz.path[0].z}` : '';
      const firstKey = (p0 && nodesCopy[p0]) ? p0 : (nodesCopy['0,0,0'] ? '0,0,0' : (Object.keys(nodesCopy)[0] || ''));
      out[zn] = { nodes: nodesCopy, startKey: firstKey };
    }
    if (!Object.keys(out).length) {
      out.Principal = { nodes: { '0,0,0': { e: [], up: false, dn: false } }, startKey: '0,0,0' };
    }
    return out;
  }

  function edCurrentZone() {
    if (!ed) return null;
    return ed.zones[ed.activeZone] || ed.zones[Object.keys(ed.zones)[0]] || null;
  }

  function edPushUndo() {
    if (!ed) return;
    const snap = {
      zones: JSON.parse(JSON.stringify(ed.zones)),
      activeZone: ed.activeZone,
      floor: ed.floor,
      selectedKey: ed.selectedKey
    };
    ed.undoStack.push(snap);
    if (ed.undoStack.length > 40) ed.undoStack.shift();
  }

  function edUndo() {
    if (!ed || !ed.undoStack.length) return;
    const snap = ed.undoStack.pop();
    ed.zones = snap.zones;
    ed.activeZone = snap.activeZone;
    ed.floor = snap.floor;
    ed.selectedKey = snap.selectedKey;
    edRefreshControls();
    drawEditorCanvas();
  }

  function edParseKey(k) {
    const [x, y, z] = String(k || '').split(',').map(Number);
    return { x, y, z };
  }

  function edEnsureNode(zObj, x, y, z) {
    const k = `${x},${y},${z}`;
    if (!zObj.nodes[k]) {
      zObj.nodes[k] = { e: [], up: false, dn: false };
      if (!zObj.startKey) zObj.startKey = k;
    }
    return zObj.nodes[k];
  }

  function edLink(zObj, kA, kB) {
    if (!zObj || !kA || !kB || kA === kB) return false;
    const a = edParseKey(kA), b = edParseKey(kB);
    if (a.z !== b.z) return false;
    const dx = b.x - a.x, dy = b.y - a.y;
    if (Math.abs(dx) > 1 || Math.abs(dy) > 1 || (!dx && !dy)) return false;
    const dir = deltaDir(dx, dy);
    if (!dir) return false;
    const nA = edEnsureNode(zObj, a.x, a.y, a.z);
    const nB = edEnsureNode(zObj, b.x, b.y, b.z);
    let changed = false;
    if (!nA.e.includes(dir)) { nA.e.push(dir); changed = true; }
    if (!nB.e.includes(OPP[dir])) { nB.e.push(OPP[dir]); changed = true; }
    return changed;
  }

  function edUnlink(zObj, kA, kB) {
    if (!zObj || !kA || !kB) return false;
    const a = edParseKey(kA), b = edParseKey(kB);
    if (a.z !== b.z) return false;
    const dir = deltaDir(b.x - a.x, b.y - a.y);
    if (!dir) return false;
    let changed = false;
    const nA = zObj.nodes[kA], nB = zObj.nodes[kB];
    if (nA && Array.isArray(nA.e) && nA.e.includes(dir)) {
      nA.e = nA.e.filter(d => d !== dir);
      changed = true;
    }
    if (nB && Array.isArray(nB.e) && nB.e.includes(OPP[dir])) {
      nB.e = nB.e.filter(d => d !== OPP[dir]);
      changed = true;
    }
    return changed;
  }

  function edDeleteNode(zObj, k) {
    if (!zObj || !zObj.nodes[k]) return false;
    const p = edParseKey(k);
    for (const d in DIRS) {
      const nbK = `${p.x + DIRS[d].dx},${p.y + DIRS[d].dy},${p.z}`;
      const nb = zObj.nodes[nbK];
      if (nb && Array.isArray(nb.e)) {
        nb.e = nb.e.filter(edDir => edDir !== OPP[d]);
      }
    }
    delete zObj.nodes[k];
    if (zObj.startKey === k) {
      const keys = Object.keys(zObj.nodes);
      zObj.startKey = keys.find(nk => edParseKey(nk).z === 0) || keys[0] || '';
    }
    if (ed && ed.selectedKey === k) ed.selectedKey = '';
    return true;
  }

  function edCenterView() {
    if (!ed) return;
    const zObj = edCurrentZone();
    const keys = zObj ? Object.keys(zObj.nodes).filter(k => edParseKey(k).z === ed.floor) : [];
    if (!keys.length) {
      ed.panX = 0;
      ed.panY = 0;
    } else {
      let minx = Infinity, maxx = -Infinity, miny = Infinity, maxy = -Infinity;
      for (const k of keys) {
        const p = edParseKey(k);
        if (p.x < minx) minx = p.x;
        if (p.x > maxx) maxx = p.x;
        if (p.y < miny) miny = p.y;
        if (p.y > maxy) maxy = p.y;
      }
      const step = 38 * ed.zoom;
      ed.panX = -((minx + maxx) / 2) * step;
      ed.panY = -((miny + maxy) / 2) * step;
    }
    drawEditorCanvas();
  }

  function compileEditorZone(zObj) {
    const srcNodes = (zObj && zObj.nodes) || {};
    const compiledNodes = {};
    for (const nk of Object.keys(srcNodes)) {
      const sn = srcNodes[nk];
      if (!sn) continue;
      const cn = {
        e: Array.isArray(sn.e) ? sn.e.slice() : [],
        up: Boolean(sn.up),
        dn: Boolean(sn.dn)
      };
      if (sn.item) {
        cn.item = true;
        cn.itemManual = true;
        if (sn.itemName) cn.itemName = String(sn.itemName);
      }
      if (sn.travel) {
        cn.travel = true;
        if (sn.travelName) cn.travelName = String(sn.travelName);
      }
      compiledNodes[nk] = cn;
    }

    const keys = Object.keys(compiledNodes);
    if (!keys.length) {
      return defaultMapState();
    }

    const floors = Array.from(new Set(keys.map(k => edParseKey(k).z))).sort((a, b) => {
      if (a === 0) return -1;
      if (b === 0) return 1;
      return a - b;
    });

    const path = [];
    const usedEdges = new Set();
    const edgeId = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);

    const buildFloorPath = (fz) => {
      const floorKeys = keys.filter(k => edParseKey(k).z === fz);
      if (!floorKeys.length) return;
      const preferredStart = zObj.startKey && compiledNodes[zObj.startKey] && edParseKey(zObj.startKey).z === fz
        ? zObj.startKey
        : floorKeys[0];
      const ordered = [preferredStart, ...floorKeys.filter(k => k !== preferredStart)];

      const walkFrom = (startK) => {
        const sp = edParseKey(startK);
        path.push({ x: sp.x, y: sp.y, z: sp.z, c: path.length > 0 });
        const stack = [startK];
        while (stack.length) {
          const curK = stack[stack.length - 1];
          const curP = edParseKey(curK);
          const curN = compiledNodes[curK];
          let nextK = null;
          if (curN && Array.isArray(curN.e)) {
            for (const d of curN.e) {
              const D = DIRS[d];
              if (!D) continue;
              const candK = `${curP.x + D.dx},${curP.y + D.dy},${curP.z}`;
              const candN = compiledNodes[candK];
              if (!candN || !Array.isArray(candN.e) || !candN.e.includes(OPP[d])) continue;
              const eid = edgeId(curK, candK);
              if (!usedEdges.has(eid)) {
                usedEdges.add(eid);
                nextK = candK;
                break;
              }
            }
          }
          if (nextK) {
            const np = edParseKey(nextK);
            path.push({ x: np.x, y: np.y, z: np.z });
            stack.push(nextK);
          } else {
            stack.pop();
            if (stack.length) {
              const backK = stack[stack.length - 1];
              const backN = compiledNodes[backK];
              const hasMoreFromBack = backN && Array.isArray(backN.e) && backN.e.some(d => {
                const D = DIRS[d];
                if (!D) return false;
                const bp = edParseKey(backK);
                const ck = `${bp.x + D.dx},${bp.y + D.dy},${bp.z}`;
                const cn = compiledNodes[ck];
                return cn && Array.isArray(cn.e) && cn.e.includes(OPP[d]) && !usedEdges.has(edgeId(backK, ck));
              });
              if (hasMoreFromBack) {
                const bp = edParseKey(backK);
                path.push({ x: bp.x, y: bp.y, z: bp.z, c: true });
              }
            }
          }
        }
      };

      const visitedNodes = new Set();
      const markVisited = (k) => {
        if (visitedNodes.has(k)) return;
        visitedNodes.add(k);
        const p = edParseKey(k);
        const nd = compiledNodes[k];
        if (!nd || !Array.isArray(nd.e)) return;
        for (const d of nd.e) {
          const D = DIRS[d];
          if (!D) continue;
          const ck = `${p.x + D.dx},${p.y + D.dy},${p.z}`;
          const cn = compiledNodes[ck];
          if (cn && Array.isArray(cn.e) && cn.e.includes(OPP[d])) markVisited(ck);
        }
      };

      for (const fk of ordered) {
        if (!visitedNodes.has(fk)) {
          walkFrom(fk);
          markVisited(fk);
        }
      }
      // Qualquer aresta extra (ex.: ciclos) restante no mesmo piso
      for (const fk of ordered) {
        const fp = edParseKey(fk);
        const fn = compiledNodes[fk];
        if (!fn || !Array.isArray(fn.e)) continue;
        for (const d of fn.e) {
          const D = DIRS[d];
          if (!D) continue;
          const ck = `${fp.x + D.dx},${fp.y + D.dy},${fp.z}`;
          const cn = compiledNodes[ck];
          if (cn && Array.isArray(cn.e) && cn.e.includes(OPP[d]) && !usedEdges.has(edgeId(fk, ck))) {
            usedEdges.add(edgeId(fk, ck));
            const cp = edParseKey(ck);
            path.push({ x: fp.x, y: fp.y, z: fp.z, c: true });
            path.push({ x: cp.x, y: cp.y, z: cp.z });
          }
        }
      }
    };

    for (const fz of floors) buildFloorPath(fz);

    const mainStart = zObj.startKey && compiledNodes[zObj.startKey]
      ? edParseKey(zObj.startKey)
      : path[0];
    if (mainStart && path.length > 1) {
      const lastP = path[path.length - 1];
      if (lastP.x !== mainStart.x || lastP.y !== mainStart.y || lastP.z !== mainStart.z) {
        path.push({ x: mainStart.x, y: mainStart.y, z: mainStart.z, c: true });
      }
    }

    return { moves: [], path, nodes: compiledNodes };
  }

  function edLayout() {
    const edCanvas = document.getElementById('jmap-ed-canvas');
    if (!edCanvas || !ed) return null;
    const wrap = edCanvas.parentNode;
    const W = (wrap && wrap.clientWidth) || 680;
    const H = 330;
    const step = 38 * ed.zoom;
    const cx = W / 2 + ed.panX;
    const cy = H / 2 + ed.panY;
    return { edCanvas, W, H, step, cx, cy };
  }

  function edCellAt(px, py) {
    const L = edLayout();
    if (!L) return null;
    const gx = Math.round((px - L.cx) / L.step);
    const gy = Math.round((py - L.cy) / L.step);
    const sx = L.cx + gx * L.step;
    const sy = L.cy + gy * L.step;
    return { x: gx, y: gy, sx, sy, dist: Math.hypot(px - sx, py - sy), step: L.step };
  }

  function edEdgeAt(px, py) {
    const L = edLayout();
    const zObj = edCurrentZone();
    if (!L || !zObj) return null;
    let best = null;
    let bestD = 10;
    for (const nk of Object.keys(zObj.nodes)) {
      const p = edParseKey(nk);
      if (p.z !== ed.floor) continue;
      const nd = zObj.nodes[nk];
      if (!nd || !Array.isArray(nd.e)) continue;
      const sx1 = L.cx + p.x * L.step, sy1 = L.cy + p.y * L.step;
      for (const d of nd.e) {
        const D = DIRS[d];
        if (!D) continue;
        const nbK = `${p.x + D.dx},${p.y + D.dy},${p.z}`;
        const nb = zObj.nodes[nbK];
        if (!nb || !Array.isArray(nb.e) || !nb.e.includes(OPP[d]) || nk > nbK) continue;
        const sx2 = L.cx + (p.x + D.dx) * L.step, sy2 = L.cy + (p.y + D.dy) * L.step;
        const mx = (sx1 + sx2) / 2, my = (sy1 + sy2) / 2;
        const dist = Math.hypot(px - mx, py - my);
        if (dist < bestD) {
          bestD = dist;
          best = { a: nk, b: nbK };
        }
      }
    }
    return best;
  }

  function drawEditorCanvas() {
    if (!ed) return;
    const L = edLayout();
    if (!L) return;
    const { edCanvas, W, H, step, cx, cy } = L;
    let ctx = null;
    try { ctx = edCanvas.getContext && edCanvas.getContext('2d'); } catch (_) { ctx = null; }
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (edCanvas.width !== Math.round(W * dpr) || edCanvas.height !== Math.round(H * dpr)) {
      edCanvas.width = Math.round(W * dpr);
      edCanvas.height = Math.round(H * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const sx = x => cx + x * step;
    const sy = y => cy + y * step;

    const gxMin = Math.floor(-cx / step) - 1;
    const gxMax = Math.ceil((W - cx) / step) + 1;
    const gyMin = Math.floor(-cy / step) - 1;
    const gyMax = Math.ceil((H - cy) / step) + 1;

    ctx.strokeStyle = 'rgba(255,255,255,0.04)';
    ctx.lineWidth = 1;
    for (let x = gxMin; x <= gxMax; x++) {
      const px = sx(x - 0.5);
      ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, H); ctx.stroke();
    }
    for (let y = gyMin; y <= gyMax; y++) {
      const py = sy(y - 0.5);
      ctx.beginPath(); ctx.moveTo(0, py); ctx.lineTo(W, py); ctx.stroke();
    }

    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    for (let x = gxMin; x <= gxMax; x++) {
      for (let y = gyMin; y <= gyMax; y++) {
        ctx.fillRect(sx(x) - 1, sy(y) - 1, 2, 2);
      }
    }

    // Origem (0,0) discreta
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(sx(0), 0); ctx.lineTo(sx(0), H); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, sy(0)); ctx.lineTo(W, sy(0)); ctx.stroke();
    ctx.restore();

    const zObj = edCurrentZone();
    if (!zObj) return;

    // Guias nos 8 vizinhos ao redor do nó selecionado no modo Desenhar
    if (ed.tool === 'draw' && ed.selectedKey && zObj.nodes[ed.selectedKey]) {
      const sp = edParseKey(ed.selectedKey);
      if (sp.z === ed.floor) {
        ctx.save();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
        ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
        ctx.lineWidth = 1;
        for (const d in DIRS) {
          const nx = sp.x + DIRS[d].dx, ny = sp.y + DIRS[d].dy;
          ctx.beginPath();
          ctx.arc(sx(nx), sy(ny), 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // Conexões entre nós conectados + saídas abertas
    ctx.save();
    ctx.lineCap = 'round';
    for (const nk of Object.keys(zObj.nodes)) {
      const p = edParseKey(nk);
      if (p.z !== ed.floor) continue;
      const nd = zObj.nodes[nk];
      if (!nd || !Array.isArray(nd.e)) continue;
      for (const d of nd.e) {
        const D = DIRS[d];
        if (!D) continue;
        const nbK = `${p.x + D.dx},${p.y + D.dy},${p.z}`;
        const nb = zObj.nodes[nbK];
        if (nb && Array.isArray(nb.e) && nb.e.includes(OPP[d])) {
          if (nk < nbK) {
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.95)';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(sx(p.x), sy(p.y));
            ctx.lineTo(sx(p.x + D.dx), sy(p.y + D.dy));
            ctx.stroke();
          }
        } else {
          ctx.save();
          ctx.setLineDash([3, 3]);
          ctx.strokeStyle = 'rgba(255,255,255,0.4)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(sx(p.x), sy(p.y));
          ctx.lineTo(sx(p.x + D.dx * 0.55), sy(p.y + D.dy * 0.55));
          ctx.stroke();
          ctx.restore();
        }
      }
    }
    ctx.restore();

    // Nós
    for (const nk of Object.keys(zObj.nodes)) {
      const p = edParseKey(nk);
      if (p.z !== ed.floor) continue;
      const nd = zObj.nodes[nk];
      const psx = sx(p.x), psy = sy(p.y);
      const isStart = nk === zObj.startKey;
      const isSelected = nk === ed.selectedKey;
      const totalExits = (nd.e ? nd.e.length : 0) + (nd.up ? 1 : 0) + (nd.dn ? 1 : 0);

      if (totalExits === 1 && !isStart) {
        ctx.beginPath();
        ctx.strokeStyle = 'rgba(248, 113, 113, 0.9)';
        ctx.lineWidth = 2;
        ctx.arc(psx, psy, 7.5, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (isStart) {
        ctx.beginPath();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.4;
        ctx.arc(psx, psy, 7.5, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (isSelected) {
        ctx.beginPath();
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2;
        ctx.arc(psx, psy, 11, 0, Math.PI * 2);
        ctx.stroke();
      }

      if (nd.item) {
        ctx.save();
        ctx.translate(psx, psy);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = '#fbbf24';
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 1.3;
        ctx.fillRect(-5.5, -5.5, 11, 11);
        ctx.strokeRect(-5.5, -5.5, 11, 11);
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.fillStyle = isStart ? '#38bdf8' : '#7dd3fc';
        ctx.arc(psx, psy, 4, 0, Math.PI * 2);
        ctx.fill();
      }

      if (nd.travel) {
        ctx.save();
        ctx.fillStyle = '#c084fc';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('✈', nd.item ? psx - 10 : psx, nd.item ? psy - 9 : psy - 10);
        ctx.restore();
      }

      if (nd.up || nd.dn) {
        const drawEdStair = (tx, ty, isUp) => {
          ctx.beginPath();
          if (isUp) {
            ctx.moveTo(tx, ty - 4); ctx.lineTo(tx + 4.5, ty + 3.5); ctx.lineTo(tx - 4.5, ty + 3.5);
          } else {
            ctx.moveTo(tx, ty + 4); ctx.lineTo(tx + 4.5, ty - 3.5); ctx.lineTo(tx - 4.5, ty - 3.5);
          }
          ctx.closePath();
          ctx.fillStyle = '#fb923c';
          ctx.fill();
        };
        if (nd.up) drawEdStair(psx + 9, psy - 6, true);
        if (nd.dn) drawEdStair(psx + 9, psy + 6, false);
      }
    }

    if (ed.hoverCell) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(sx(ed.hoverCell.x) - step * 0.42, sy(ed.hoverCell.y) - step * 0.42, step * 0.84, step * 0.84);
      ctx.restore();
    }
  }

  function edRefreshControls() {
    if (!ed || !editorModal) return;
    const zObj = edCurrentZone();
    const zSel = document.getElementById('jmap-ed-zone');
    const zDel = document.getElementById('jmap-ed-zdel');
    const zKeys = Object.keys(ed.zones || {});
    if (zSel) {
      zSel.innerHTML = '';
      for (const zn of zKeys) {
        const opt = document.createElement('option');
        opt.value = zn;
        opt.textContent = zn;
        zSel.appendChild(opt);
      }
      zSel.value = ed.activeZone;
    }
    if (zDel) zDel.disabled = zKeys.length <= 1;

    const flEl = document.getElementById('jmap-ed-fl');
    if (flEl) flEl.textContent = fmtFloor(ed.floor);

    const undoBtn = document.getElementById('jmap-ed-undo');
    if (undoBtn) undoBtn.disabled = ed.undoStack.length === 0;

    editorModal.querySelectorAll('.jmap-ed-tbtn[data-tool]').forEach(btn => {
      btn.classList.toggle('is-active', btn.getAttribute('data-tool') === ed.tool);
    });
    const edCanvas = document.getElementById('jmap-ed-canvas');
    if (edCanvas) edCanvas.classList.toggle('is-pan', ed.tool === 'pan');

    const selInfo = document.getElementById('jmap-ed-selinfo');
    const labelIn = document.getElementById('jmap-ed-label');
    const selNd = zObj && ed.selectedKey ? zObj.nodes[ed.selectedKey] : null;
    if (selInfo) {
      if (selNd) {
        const sp = edParseKey(ed.selectedKey);
        const flags = [];
        if (ed.selectedKey === zObj.startKey) flags.push(t('Início', 'Start'));
        if (selNd.item) flags.push(`🔶 ${selNd.itemName || 'Item'}`);
        if (selNd.travel) flags.push(`✈ ${selNd.travelName || t('Caminho', 'Travel')}`);
        if (selNd.up) flags.push('▲');
        if (selNd.dn) flags.push('▼');
        const exTxt = (selNd.e && selNd.e.length) ? selNd.e.map(dirLabel).join(', ') : t('sem saídas', 'no exits');
        selInfo.textContent = `(${sp.x}, ${sp.y}) ${fmtFloor(sp.z)} · ${exTxt}${flags.length ? ` · ${flags.join(' ')}` : ''}`;
      } else {
        selInfo.textContent = t('Nenhum ponto selecionado', 'No node selected');
      }
    }
    if (labelIn) {
      labelIn.disabled = !selNd;
      if (ed.lastShownLabelKey !== ed.selectedKey) {
        ed.lastShownLabelKey = ed.selectedKey;
        labelIn.value = selNd ? (selNd.travel ? (selNd.travelName || '') : (selNd.item ? (selNd.itemName || '') : '')) : '';
      }
    }

    const statsEl = document.getElementById('jmap-ed-stats');
    if (statsEl) {
      let nodesCnt = 0, edgesCnt = 0, itemsCnt = 0, travelsCnt = 0;
      for (const zk of zKeys) {
        const zn = ed.zones[zk]?.nodes || {};
        const nKeys = Object.keys(zn);
        nodesCnt += nKeys.length;
        for (const k of nKeys) {
          const nd = zn[k];
          if (!nd) continue;
          if (nd.item) itemsCnt += 1;
          if (nd.travel) travelsCnt += 1;
          if (Array.isArray(nd.e)) edgesCnt += nd.e.length;
        }
      }
      statsEl.textContent = `${nodesCnt} ${t('locais', 'nodes')} · ${Math.floor(edgesCnt / 2)} ${t('conexões', 'links')} · 🔶 ${itemsCnt} · ✈ ${travelsCnt}`;
    }
  }

  function edApplyCellTool(gx, gy, toolOverride = null) {
    if (!ed) return;
    const zObj = edCurrentZone();
    if (!zObj) return;
    const tool = toolOverride || ed.tool;
    const k = `${gx},${gy},${ed.floor}`;
    const labelIn = document.getElementById('jmap-ed-label');
    const typedLbl = labelIn ? String(labelIn.value || '').trim() : '';

    if (tool === 'erase') {
      if (zObj.nodes[k]) {
        edPushUndo();
        edDeleteNode(zObj, k);
        edRefreshControls();
        drawEditorCanvas();
      }
      return;
    }

    if (tool === 'draw') {
      edPushUndo();
      const prevSel = ed.selectedKey;
      edEnsureNode(zObj, gx, gy, ed.floor);
      if (prevSel && prevSel !== k) {
        const prevP = edParseKey(prevSel);
        if (prevP.z === ed.floor && Math.abs(gx - prevP.x) <= 1 && Math.abs(gy - prevP.y) <= 1) {
          edLink(zObj, prevSel, k);
        }
      }
      ed.selectedKey = k;
      edRefreshControls();
      drawEditorCanvas();
      return;
    }

    if (tool === 'start') {
      if (!zObj.nodes[k]) {
        edPushUndo();
        edEnsureNode(zObj, gx, gy, ed.floor);
      } else {
        edPushUndo();
      }
      zObj.startKey = k;
      ed.selectedKey = k;
      edRefreshControls();
      drawEditorCanvas();
      return;
    }

    edPushUndo();
    const nd = edEnsureNode(zObj, gx, gy, ed.floor);
    if (tool === 'item') {
      if (nd.item) {
        delete nd.item;
        delete nd.itemManual;
        delete nd.itemName;
      } else {
        nd.item = true;
        nd.itemManual = true;
        if (typedLbl) nd.itemName = typedLbl;
      }
    } else if (tool === 'travel') {
      if (nd.travel) {
        delete nd.travel;
        delete nd.travelName;
      } else {
        nd.travel = true;
        if (typedLbl) nd.travelName = typedLbl;
      }
    } else if (tool === 'up') {
      nd.up = !nd.up;
    } else if (tool === 'down') {
      nd.dn = !nd.dn;
    }
    ed.selectedKey = k;
    edRefreshControls();
    drawEditorCanvas();
  }

  function edStepDraw(dirKey) {
    if (!ed) return;
    const D = DIRS[dirKey];
    const zObj = edCurrentZone();
    if (!D || !zObj) return;
    const baseKey = ed.selectedKey && zObj.nodes[ed.selectedKey] && edParseKey(ed.selectedKey).z === ed.floor
      ? ed.selectedKey
      : (zObj.startKey && edParseKey(zObj.startKey).z === ed.floor ? zObj.startKey : `0,0,${ed.floor}`);
    const bp = edParseKey(baseKey);
    const nx = bp.x + D.dx, ny = bp.y + D.dy;
    const nk = `${nx},${ny},${ed.floor}`;
    edPushUndo();
    edEnsureNode(zObj, bp.x, bp.y, ed.floor);
    edEnsureNode(zObj, nx, ny, ed.floor);
    edLink(zObj, baseKey, nk);
    ed.selectedKey = nk;
    edRefreshControls();
    drawEditorCanvas();
  }

  function openMapEditor(existingEntry = null) {
    if (!editorModal) return;
    savedMapsDraft = loadSavedMaps();
    const isEdit = Boolean(existingEntry);
    const zones = isEdit
      ? edCloneZones((existingEntry.zones && typeof existingEntry.zones === 'object') ? existingEntry.zones : { Principal: existingEntry })
      : { Principal: { nodes: { '0,0,0': { e: [], up: false, dn: false } }, startKey: '0,0,0' } };
    const zKeys = Object.keys(zones);
    const firstZone = zones.Principal ? 'Principal' : (zKeys[0] || 'Principal');

    ed = {
      editingId: isEdit ? existingEntry.id : null,
      name: isEdit ? String(existingEntry.name || '') : '',
      randomStart: isEdit ? Boolean(existingEntry.randomStart) : false,
      zones,
      activeZone: firstZone,
      floor: 0,
      tool: 'draw',
      selectedKey: zones[firstZone].startKey || Object.keys(zones[firstZone].nodes)[0] || '',
      lastShownLabelKey: null,
      zoom: 1,
      panX: 0,
      panY: 0,
      hoverCell: null,
      undoStack: []
    };

    const nameIn = document.getElementById('jmap-ed-name');
    const locChk = document.getElementById('jmap-ed-loc');
    const newZoneRow = document.getElementById('jmap-ed-newzone');
    if (nameIn) nameIn.value = ed.name;
    if (locChk) locChk.checked = ed.randomStart;
    if (newZoneRow) newZoneRow.classList.remove('jmap-show');

    editorModal.classList.add('jmap-show');
    edRefreshControls();
    edCenterView();
  }

  function closeMapEditor() {
    if (!editorModal) return;
    editorModal.classList.remove('jmap-show');
    ed = null;
  }

  function saveEditorToLibrary() {
    if (!ed) return;
    const nameIn = document.getElementById('jmap-ed-name');
    const locChk = document.getElementById('jmap-ed-loc');
    const rawName = (nameIn && nameIn.value.trim()) || ed.name || t('Mapa Manual', 'Manual Map');
    const compiledZones = {};
    const zKeys = Object.keys(ed.zones || {});
    let totalNodes = 0;
    for (const zk of zKeys) {
      const comp = compileEditorZone(ed.zones[zk]);
      totalNodes += Object.keys(comp.nodes || {}).length;
      compiledZones[zk] = comp;
    }
    if (!totalNodes) {
      showToast(t('Adicione pelo menos 1 ponto no mapa antes de salvar.', 'Add at least 1 node on the map before saving.'), true);
      return;
    }
    const activeZ = compiledZones.Principal ? 'Principal' : (zKeys[0] || 'Principal');
    const mainZ = compiledZones[activeZ] || defaultMapState();

    const entryData = {
      id: ed.editingId || `map_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: rawName,
      randomStart: Boolean(locChk && locChk.checked),
      activeZone: activeZ,
      zones: compiledZones,
      moves: mainZ.moves,
      path: mainZ.path,
      nodes: mainZ.nodes,
      updatedAt: Date.now()
    };

    const existingIdx = ed.editingId ? savedMapsDraft.findIndex(m => m.id === ed.editingId) : -1;
    const norm = normalizeSavedMapEntry(entryData, existingIdx >= 0 ? existingIdx : savedMapsDraft.length);
    if (existingIdx >= 0) {
      savedMapsDraft[existingIdx] = norm;
    } else {
      savedMapsDraft.push(norm);
    }
    savedMapsDraft = saveSavedMaps(savedMapsDraft);
    selectedLibraryMapId = norm.id;
    mapsDraftDirty = false;
    closeMapEditor();
    if (mapsModal) mapsModal.classList.add('jmap-show');
    renderMapsModal();
    showToast(`💾 "${norm.name}" ${t('salvo na Biblioteca de Mapas ✓', 'saved to Map Library ✓')}`);
  }

  function openMapsModal() {
    if (!mapsModal) return;
    savedMapsDraft = loadSavedMaps();
    if (!selectedLibraryMapId || !savedMapsDraft.some(m => m.id === selectedLibraryMapId)) {
      selectedLibraryMapId = savedMapsDraft[0] ? savedMapsDraft[0].id : '';
    }
    mapsDraftDirty = false;
    renderMapsModal();
    mapsModal.classList.add('jmap-show');
  }

  function closeMapsModal() {
    if (!mapsModal) return;
    mapsModal.classList.remove('jmap-show');
  }

  function addCurrentMinimapToDraft() {
    saveState();
    const nameIn = document.getElementById('jmap-maps-name');
    const locChk = document.getElementById('jmap-maps-loc');
    const zCount = Object.keys(questMap.zones || {}).length;
    const rawName = (nameIn && nameIn.value.trim()) ||
      `${questMap.activeZone !== 'Principal' ? questMap.activeZone : (activeChar.name || t('Mapa', 'Map'))}${zCount > 1 ? ` (${zCount} ${t('mapas', 'maps')})` : ''}`;
    const payload = cloneMapPayload(questMap);
    const entry = normalizeSavedMapEntry({
      id: `map_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: rawName,
      randomStart: Boolean(locChk && locChk.checked),
      ...payload
    }, savedMapsDraft.length);
    savedMapsDraft.push(entry);
    selectedLibraryMapId = entry.id;
    mapsDraftDirty = true;
    renderMapsModal();
    showToast(`📌 ${t('Adicionado à lista! Clique em Salvar para gravar.', 'Added to list! Click Save to persist.')}`);
  }

  function importFilesToMapsDraft(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    const locChk = document.getElementById('jmap-maps-loc');
    let pendingReads = files.length;
    let added = 0;

    files.forEach((file, idx) => {
      const fr = new FileReader();
      fr.onload = () => {
        try {
          const o = JSON.parse(String(fr.result));
          if (!o || (!Array.isArray(o.path) && !(o.zones && typeof o.zones === 'object'))) {
            throw new Error('format');
          }
          const cleanName = String(o.name || o.title || file.name.replace(/\.json$/i, '') || `${t('Mapa', 'Map')} ${idx + 1}`).trim();
          const payload = cloneMapPayload(o);
          const entry = normalizeSavedMapEntry({
            id: `map_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
            name: cleanName,
            randomStart: typeof o.randomStart === 'boolean' ? o.randomStart : Boolean(locChk && locChk.checked),
            ...payload
          }, savedMapsDraft.length);
          savedMapsDraft.push(entry);
          selectedLibraryMapId = entry.id;
          added += 1;
        } catch (_) {
          showToast(`${t('Arquivo inválido', 'Invalid map file')}: ${file.name}`, true);
        } finally {
          pendingReads -= 1;
          if (pendingReads <= 0 && added > 0) {
            mapsDraftDirty = true;
            renderMapsModal();
            showToast(`📂 ${added} ${t(added === 1 ? 'mapa carregado na lista — clique em Salvar' : 'mapas carregados na lista — clique em Salvar', added === 1 ? 'map loaded to list — click Save' : 'maps loaded to list — click Save')}`);
          }
        }
      };
      fr.readAsText(file);
    });
  }

  function updateSelectedMapFromFile(file) {
    const cur = selectedDraftMap();
    if (!cur || !file) return;
    const targetId = cur.id;
    const fr = new FileReader();
    fr.onload = () => {
      try {
        const o = JSON.parse(String(fr.result));
        if (!o || (!Array.isArray(o.path) && !(o.zones && typeof o.zones === 'object'))) {
          throw new Error('format');
        }
        const entry = savedMapsDraft.find(m => m.id === targetId);
        if (!entry) return;
        const payload = cloneMapPayload(o);
        entry.activeZone = payload.activeZone;
        entry.zones = payload.zones;
        entry.moves = payload.moves;
        entry.path = payload.path;
        entry.nodes = payload.nodes;
        entry.updatedAt = Date.now();
        mapsDraftDirty = true;
        renderMapsModal();
        showToast(`🔄 "${entry.name}" ${t('atualizado pelo arquivo — clique em Salvar para gravar.', 'updated from file — click Save to persist.')}`);
      } catch (_) {
        showToast(`${t('Arquivo inválido', 'Invalid map file')}: ${file.name}`, true);
      }
    };
    fr.readAsText(file);
  }

  function deleteSelectedDraftMap() {
    const cur = selectedDraftMap();
    if (!cur) return;
    const idx = savedMapsDraft.findIndex(m => m.id === cur.id);
    if (idx < 0) return;
    savedMapsDraft.splice(idx, 1);
    selectedLibraryMapId = savedMapsDraft[Math.min(idx, savedMapsDraft.length - 1)]?.id || '';
    mapsDraftDirty = true;
    renderMapsModal();
    showToast(`🗑️ ${t('Removido da lista — clique em Salvar para confirmar.', 'Removed from list — click Save to confirm.')}`);
  }

  function persistDraftMaps() {
    savedMapsDraft = saveSavedMaps(savedMapsDraft);
    mapsDraftDirty = false;
    renderMapsModal();
    showToast(`💾 ${t('Lista de mapas salva no script ✓', 'Saved map library updated ✓')}`);
  }

  function maybeTriggerPendingAutoLocate() {
    const wantsLocate = storeGet(pendingLocateStorageKey(activeChar.id), false);
    if (!wantsLocate || !compass) return false;
    storeDelete(pendingLocateStorageKey(activeChar.id));
    startLocate();
    return true;
  }

  function pickInitialZoneForLoadedQuest(zonesObj, fallbackActive) {
    const zNames = Object.keys(zonesObj || {});
    if (!zNames.length) return 'Principal';
    const detected = extractZoneName(document);
    if (detected && zonesObj[detected]) return detected;
    if (zonesObj.Principal) return 'Principal';
    return zNames[0] || fallbackActive || 'Principal';
  }

  function applySelectedMapToMinimap() {
    const cur = selectedDraftMap();
    if (!cur) {
      showToast(t('Selecione um mapa primeiro.', 'Select a map first.'), true);
      return;
    }
    cancelLocator(true);
    savePendingMove(null);
    const payload = cloneMapPayload(cur, { stripUsed: true });
    applyCharUsedProgress(payload.zones, activeChar.id, cur.id);
    const chosenZone = pickInitialZoneForLoadedQuest(payload.zones, payload.activeZone);
    questMap = { activeZone: chosenZone, randomStart: Boolean(cur.randomStart), libraryMapId: cur.id, zones: payload.zones };
    state = questMap.zones[questMap.activeZone];
    viewZone = questMap.activeZone;
    saveState();
    panX = 0;
    panY = 0;
    closeMapsModal();
    renderAll();
    drawMini();

    if (cur.randomStart) {
      if (compass) {
        startLocate();
      } else {
        storeSet(pendingLocateStorageKey(activeChar.id), true);
        showToast(`🗺️ "${cur.name}" ${t('carregado! Entre na quest para iniciar o identificador de localização.', 'loaded! Enter the quest to start location identifier.')}`, false, 3800);
      }
    } else {
      storeDelete(pendingLocateStorageKey(activeChar.id));
      showToast(`🗺️ "${cur.name}" ${t('aplicado ao minimapa ✓', 'applied to minimap ✓')}`);
    }
  }

  function exportMap() {
    try {
      saveState();
      const payload = JSON.stringify({
        v: 3,
        charId: activeChar.id,
        charName: activeChar.name,
        activeZone: questMap.activeZone,
        zones: questMap.zones,
        moves: state.moves,
        path: state.path,
        nodes: state.nodes
      }, null, 2);
      const blob = new Blob([payload], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const safeChar = (activeChar.name || activeChar.id || 'char').replace(/[^a-z0-9_-]+/gi, '_');
      a.download = `mapa-joystick-${safeChar}-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      showToast(t('💾 Mapa exportado (.json) ✓', '💾 Map exported (.json) ✓'));
    } catch (_) {
      showToast(t('Não foi possível exportar o mapa', 'Could not export map'), true);
    }
  }

  function importMap(file) {
    const fr = new FileReader();
    fr.onload = () => {
      try {
        const o = JSON.parse(String(fr.result));
        const sameChar = Boolean(o && o.charId && activeChar.id && String(o.charId) === String(activeChar.id));
        const loaded = loadQuestContainer(o, { stripUsed: !sameChar });
        if (!loaded) {
          throw new Error('format');
        }
        const fileMapKey = String(o.libraryMapId || `file_${String(file.name || 'map').replace(/[^a-z0-9_-]+/gi, '_')}`);
        loaded.libraryMapId = fileMapKey;
        if (!sameChar) {
          applyCharUsedProgress(loaded.zones, activeChar.id, fileMapKey);
        }
        questMap = loaded;
        questMap.activeZone = pickInitialZoneForLoadedQuest(questMap.zones, questMap.activeZone);
        state = questMap.zones[questMap.activeZone];
        viewZone = questMap.activeZone;
        saveState();
        renderAll();
        drawMini();
        const zc = Object.keys(questMap.zones).length;
        showToast(`📂 ${t('Mapa carregado', 'Map loaded')} ✓ (${state.path.length} ${t('pontos', 'points')}${zc > 1 ? ` · ${zc} ${t('áreas', 'areas')}` : ''})`);
      } catch (_) {
        showToast(t('Arquivo de mapa inválido', 'Invalid map file'), true);
      }
    };
    fr.readAsText(file);
  }

  function doReset() {
    state.moves = [];
    state.path = [{ x: 0, y: 0, z: 0 }];
    saveState();
    renderAll();
    drawMini();
    showToast(t('Caminho reiniciado — nós mantidos ✓', 'Path reset — mapped nodes kept ✓'));
  }

  function doClearMap() {
    cancelLocator(true);
    savePendingMove(null);
    const detected = extractZoneName(document) || 'Principal';
    clearCharMapUsed(activeChar.id, questMap.libraryMapId || 'local');
    questMap = { activeZone: detected, randomStart: false, libraryMapId: 'local', zones: { [detected]: defaultMapState() } };
    state = questMap.zones[detected];
    viewZone = detected;
    panX = 0;
    panY = 0;
    storeDelete(mapStorageKey(activeChar.id));
    scanExits();
    renderAll();
    drawMini();
    showToast(t('🗑️ Mapa apagado completamente — começando do zero ✓', '🗑️ Map completely cleared — starting fresh ✓'));
  }

  /* ---------------- Renderização ---------------- */
  function stepsCount() {
    let n = 0;
    for (let i = 0; i < state.moves.length; i++) {
      if (state.moves[i].k === 'm') n++;
    }
    return n;
  }

  function updateCompassAvailabilityUI() {
    const badge = document.getElementById('jmap-compass-badge');
    const hasCompass = Boolean(compass && (
      Object.keys(DIRS).some(d => findBtn(DIRS[d].btn)) ||
      findBtn('btnMoveUp') ||
      findBtn('btnMoveDown')
    ));
    if (badge) {
      badge.classList.toggle('is-ok', hasCompass);
      badge.textContent = hasCompass
        ? t('Bússola OK', 'Compass OK')
        : t('Sem bússola', 'No compass');
    }
    for (const d in DIRS) {
      const btnEl = document.getElementById(`jmap-k-${d}`);
      if (btnEl) {
        btnEl.classList.toggle('is-unavail', !findBtn(DIRS[d].btn));
      }
    }
    const upEl = document.getElementById('jmap-k-UP');
    if (upEl) upEl.classList.toggle('is-unavail', !findBtn('btnMoveUp'));
    const dnEl = document.getElementById('jmap-k-DOWN');
    if (dnEl) dnEl.classList.toggle('is-unavail', !findBtn('btnMoveDown'));
  }

  function renderAll(skipGlyph = false) {
    const charNameEl = document.getElementById('jmap-char-name');
    if (charNameEl) {
      charNameEl.textContent = activeChar.name || (activeChar.id !== 'default' ? `#${activeChar.id}` : t('Não detectado', 'Not detected'));
    }

    const moves = state.moves;
    const steps = stepsCount();
    const z = pos().z;

    if (stepsEl) stepsEl.textContent = String(steps);
    if (hfloorEl) hfloorEl.textContent = fmtFloor(z);
    if (mfloorEl) {
      mfloorEl.textContent = fmtFloor(z);
      mfloorEl.classList.toggle('jmap-show', z !== 0);
    }
    if (mstepsEl) {
      mstepsEl.textContent = getLang() === 'en'
        ? `${steps} ${steps === 1 ? 'step' : 'steps'}`
        : `${steps} ${steps === 1 ? 'passo' : 'passos'}`;
    }
    syncZoneBarUI();

    if (!skipGlyph) {
      const last = moves[moves.length - 1];
      if (!last) {
        setGlyph('✦', t('Pronto', 'Ready'), t('Ative e caminhe com teclas ou cliques', 'Enable and move via keys or clicks'), false, false);
      } else if (last.k === 'm' && DIRS[last.d]) {
        const D = DIRS[last.d];
        setGlyph(D.glyph, dirLabel(last.d), `${t('tecla', 'key')} ${D.keyLabel}`, false, true);
      } else if (last.k === 'pos') {
        setGlyph('📍', t('Posição corrigida', 'Position corrected'), `${last.x},${last.y} · ${fmtFloor(last.z)}`, true, true);
      } else if (last.k === 'item') {
        setGlyph(
          last.prev ? '▫️' : '🔶',
          last.prev ? t('Item removido', 'Item removed') : t('Item marcado', 'Item marked'),
          `${t('nó', 'node')} ${last.key}`,
          false,
          true
        );
      } else {
        setGlyph(last.k === 'u' ? '▲' : '▼', fmtFloor(last.z), `${t('tecla', 'key')} ${last.k === 'u' ? 'R/PgUp' : 'F/PgDn'}`, true, true);
      }
    }

    if (strip) {
      if (!moves.length) {
        strip.innerHTML = `<span class="jmap-hempty">${escapeHtml(t('nenhum passo ainda — caminhe com teclas ou D-pad', 'no steps yet — move with keys or D-pad'))}</span>`;
      } else {
        const recent = moves.slice(-14);
        let html = '';
        for (let i = 0; i < recent.length; i++) {
          const m = recent[i];
          if (m.k === 'm' && DIRS[m.d]) {
            const D2 = DIRS[m.d];
            html += `<span class="jmap-chip">${D2.glyph}<small>${escapeHtml(dirLabel(m.d))}</small></span>`;
          } else if (m.k === 'pos') {
            html += `<span class="jmap-chip jmap-fl">📍<small>${m.x},${m.y}</small></span>`;
          } else if (m.k === 'item') {
            html += `<span class="jmap-chip${m.prev ? '' : ' jmap-fl'}">${m.prev ? '▫️' : '🔶'}<small>item</small></span>`;
          } else {
            const fz = m.z;
            const compact = fz > 0 ? `+${fz}` : String(fz);
            html += `<span class="jmap-chip jmap-fl">${m.k === 'u' ? '▲' : '▼'}<small>${compact}</small></span>`;
          }
        }
        strip.innerHTML = html;
        strip.scrollLeft = strip.scrollWidth;
      }
    }

    if (hist) {
      if (!moves.length) {
        hist.innerHTML = `<div class="jmap-hempty">${escapeHtml(t('Nenhum passo nesta sessão ainda.', 'No steps in this session yet.'))}</div>`;
      } else {
        let rows = '';
        for (let j = moves.length - 1; j >= 0; j--) {
          const mv = moves[j];
          if (mv.k === 'm' && DIRS[mv.d]) {
            const D3 = DIRS[mv.d];
            rows += `<div class="jmap-hrow"><time>${fmtTime(mv.t)}</time><span class="jmap-hg">${D3.glyph}</span><b>${escapeHtml(dirLabel(mv.d))}</b><kbd>${escapeHtml(D3.keyShort)}</kbd></div>`;
          } else if (mv.k === 'pos') {
            rows += `<div class="jmap-hrow"><time>${fmtTime(mv.t)}</time><span class="jmap-hg">📍</span><b>${mv.x},${mv.y} · ${escapeHtml(fmtFloor(mv.z))}</b><kbd>${t('corr.', 'fix')}</kbd></div>`;
          } else if (mv.k === 'item') {
            rows += `<div class="jmap-hrow"><time>${fmtTime(mv.t)}</time><span class="jmap-hg">${mv.prev ? '▫️' : '🔶'}</span><b>${escapeHtml(mv.prev ? t('Item removido', 'Item removed') : t('Item marcado', 'Item marked'))} · ${escapeHtml(mv.key)}</b><kbd>item</kbd></div>`;
          } else {
            rows += `<div class="jmap-hrow jmap-fl"><time>${fmtTime(mv.t)}</time><span class="jmap-hg">${mv.k === 'u' ? '▲' : '▼'}</span><b>${escapeHtml(fmtFloor(mv.z))}</b><kbd>${mv.k === 'u' ? 'R/PgUp' : 'F/PgDn'}</kbd></div>`;
          }
        }
        hist.innerHTML = rows;
      }
    }

    updateCompassAvailabilityUI();
    drawMini();
  }

  function syncZoneBarUI() {
    const zbar = document.getElementById('jmap-zonebar');
    const zsel = document.getElementById('jmap-zone-select');
    const zcnt = document.getElementById('jmap-zone-cnt');
    if (!zbar || !zsel) return;
    const zNames = Object.keys(questMap.zones || {});
    const showBar = zNames.length > 1 || (zNames.length === 1 && zNames[0] !== 'Principal');
    zbar.classList.toggle('jmap-show', showBar);
    if (!showBar) return;

    const curView = activeDrawZoneName();
    zsel.innerHTML = '';
    for (let i = 0; i < zNames.length; i++) {
      const zn = zNames[i];
      const opt = document.createElement('option');
      opt.value = zn;
      const isHere = zn === questMap.activeZone;
      opt.textContent = isHere ? `${zn} (${t('atual', 'current')})` : zn;
      zsel.appendChild(opt);
    }
    zsel.value = curView;
    if (zcnt) {
      const idx = Math.max(0, zNames.indexOf(curView));
      zcnt.textContent = `${idx + 1}/${zNames.length}`;
    }
    const zdel = document.getElementById('jmap-zone-del');
    if (zdel) {
      zdel.classList.toggle('jmap-show', zNames.length > 1);
      zdel.setAttribute('title', t('Remover área selecionada da lista', 'Remove selected area from list'));
    }
  }

  /* ---------------- Minimapa Canvas ---------------- */
  function drawMini() {
    if (!canvas || !mini || miniMinimized) return;
    let ctx = null;
    try { ctx = canvas.getContext && canvas.getContext('2d'); } catch (_) { ctx = null; }
    if (!ctx) return;

    const wrap = canvas.parentNode;
    const W = (wrap && wrap.clientWidth) || 254;
    const H = 214;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const drawSt = activeDrawState();
    const isViewingCurrentZone = activeDrawZoneName() === questMap.activeZone;
    const pts = drawSt.path;
    renderedNodes = [];
    if (!pts.length) return;

    const zp = drawSt.path[drawSt.path.length - 1] || { x: 0, y: 0, z: 0 };
    const cz = zp.z;

    let minx = zp.x, maxx = zp.x, miny = zp.y, maxy = zp.y;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      if (p.x < minx) minx = p.x;
      if (p.x > maxx) maxx = p.x;
      if (p.y < miny) miny = p.y;
      if (p.y > maxy) maxy = p.y;
    }
    for (const nk in drawSt.nodes) {
      const parts = nk.split(',');
      const nx = Number(parts[0]);
      const ny = Number(parts[1]);
      if (Number.isFinite(nx) && Number.isFinite(ny)) {
        if (nx < minx) minx = nx;
        if (nx > maxx) maxx = nx;
        if (ny < miny) miny = ny;
        if (ny > maxy) maxy = ny;
      }
    }

    const PAD = 22;
    const availW = W - 2 * PAD;
    const availH = H - 2 * PAD;
    const rx = Math.max(maxx - minx, 1);
    const ry = Math.max(maxy - miny, 1);
    const s = Math.min(availW / rx, availH / ry, 46) * zoom;
    let ox = (rx * s <= availW) ? PAD + (availW - rx * s) / 2 : W / 2 - (zp.x - minx) * s;
    let oy = (ry * s <= availH) ? PAD + (availH - ry * s) / 2 : H / 2 - (zp.y - miny) * s;
    panX = Math.min(Math.max(panX, 30 - (ox + rx * s)), W - 30 - ox);
    panY = Math.min(Math.max(panY, 30 - (oy + ry * s)), H - 30 - oy);
    ox += panX;
    oy += panY;
    const sx = x => ox + (x - minx) * s;
    const sy = y => oy + (y - miny) * s;
    miniXf = { ox, oy, s, minx, miny };

    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    for (let gx = 13; gx < W; gx += 24) {
      for (let gy = 13; gy < H; gy += 24) ctx.fillRect(gx, gy, 1.3, 1.3);
    }

    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      if (p.z !== cz) {
        ctx.beginPath();
        ctx.arc(sx(p.x), sy(p.y), 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const segs = [];
    let cur = [];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      if (p.z === cz) {
        if (p.c) {
          if (cur.length > 1) segs.push(cur);
          cur = [p];
        } else {
          cur.push(p);
        }
      } else {
        if (cur.length > 1) segs.push(cur);
        cur = [];
      }
    }
    if (cur.length > 1) segs.push(cur);

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.95)';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = 'rgba(56, 189, 248, 0.45)';
    ctx.shadowBlur = 5;
    for (let gi = 0; gi < segs.length; gi++) {
      const sg = segs[gi];
      ctx.beginPath();
      ctx.moveTo(sx(sg[0].x), sy(sg[0].y));
      for (let i = 1; i < sg.length; i++) ctx.lineTo(sx(sg[i].x), sy(sg[i].y));
      ctx.stroke();
    }
    ctx.shadowBlur = 0;

    const taken = {};
    for (let i = 1; i < pts.length; i++) {
      const pa = pts[i - 1];
      const pb = pts[i];
      if (pa.z !== cz || pb.z !== cz) continue;
      const ddx = pb.x - pa.x;
      const ddy = pb.y - pa.y;
      if (Math.abs(ddx) > 1 || Math.abs(ddy) > 1 || (!ddx && !ddy)) continue;
      const td = deltaDir(ddx, ddy);
      if (!td) continue;
      const tka = nodeKey(pa);
      const tkb = nodeKey(pb);
      (taken[tka] = taken[tka] || {})[td] = true;
      (taken[tkb] = taken[tkb] || {})[OPP[td]] = true;
    }

    const seenHover = new Set();
    const travelOverlays = [];
    for (const nk in drawSt.nodes) {
      const nd = drawSt.nodes[nk];
      if (!nd) continue;
      const [nx, ny, nz] = nk.split(',').map(Number);
      if (nz !== cz) continue;

      const psx = sx(nx);
      const psy = sy(ny);
      seenHover.add(nk);
      renderedNodes.push({ x: nx, y: ny, z: nz, sx: psx, sy: psy, node: nd });

      const tk = taken[nk] || {};
      if (nd.e && nd.e.length) {
        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.lineWidth = 1.6;
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(255,255,255,0.32)';
        for (let ei = 0; ei < nd.e.length; ei++) {
          const ed = nd.e[ei];
          if (tk[ed] || !DIRS[ed]) continue;
          const D2 = DIRS[ed];
          ctx.beginPath();
          ctx.moveTo(psx, psy);
          ctx.lineTo(sx(nx + D2.dx * 0.6), sy(ny + D2.dy * 0.6));
          ctx.stroke();
        }
        ctx.restore();

        const totalExits = nd.e.length + (nd.up ? 1 : 0) + (nd.dn ? 1 : 0);
        if (totalExits === 1) {
          ctx.beginPath();
          ctx.strokeStyle = 'rgba(248, 113, 113, 0.95)';
          ctx.lineWidth = 2;
          ctx.arc(psx, psy, 6.5, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      if (nd.item) {
        ctx.save();
        ctx.translate(psx, psy);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = nd.itemUsed ? '#22c55e' : '#fbbf24';
        ctx.strokeStyle = nd.itemUsed ? '#064e3b' : '#78350f';
        ctx.lineWidth = 1.2;
        ctx.fillRect(-6, -6, 12, 12);
        ctx.strokeRect(-6, -6, 12, 12);
        ctx.restore();
      }

      if (nd.travel) {
        travelOverlays.push({
          ax: nd.item ? psx - 10 : psx,
          ay: nd.item ? psy - 8 : psy
        });
      }

      if (nd.up || nd.dn) {
        const drawStair = (sxStair, syStair, isUp) => {
          ctx.save();
          ctx.beginPath();
          if (isUp) {
            ctx.moveTo(sxStair, syStair - 3.6);
            ctx.lineTo(sxStair + 4.2, syStair + 3.4);
            ctx.lineTo(sxStair - 4.2, syStair + 3.4);
          } else {
            ctx.moveTo(sxStair, syStair + 3.6);
            ctx.lineTo(sxStair + 4.2, syStair - 3.4);
            ctx.lineTo(sxStair - 4.2, syStair - 3.4);
          }
          ctx.closePath();
          ctx.fillStyle = '#fb923c';
          ctx.strokeStyle = '#431407';
          ctx.lineWidth = 1.2;
          ctx.lineJoin = 'round';
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        };
        if (nd.up) drawStair(psx + 7.5, psy - 6, true);
        if (nd.dn) drawStair(psx + 7.5, psy + 6, false);
      }
    }

    let startP = null;
    for (let i = 0; i < pts.length; i++) {
      if (pts[i].z === cz) {
        startP = pts[i];
        break;
      }
    }
    if (startP) {
      ctx.beginPath();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.95)';
      ctx.lineWidth = 2;
      ctx.arc(sx(startP.x), sy(startP.y), 5.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(125, 211, 252, 0.9)';
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      if (p.z === cz) {
        const px = sx(p.x);
        const py = sy(p.y);
        const pk = nodeKey(p);
        if (!seenHover.has(pk)) {
          seenHover.add(pk);
          renderedNodes.push({ x: p.x, y: p.y, z: p.z, sx: px, sy: py, node: drawSt.nodes[pk] || null });
        }
        if (p !== startP) {
          ctx.beginPath();
          ctx.arc(px, py, 2.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    for (let ti = 0; ti < travelOverlays.length; ti++) {
      const tr = travelOverlays[ti];
      ctx.save();
      ctx.translate(tr.ax, tr.ay);
      ctx.rotate(-Math.PI / 5);
      ctx.scale(1.12, 1.12);
      ctx.beginPath();
      ctx.moveTo(6.8, 0);
      ctx.lineTo(2.1, 1.4);
      ctx.lineTo(-1.5, 6.5);
      ctx.lineTo(-3.1, 6.5);
      ctx.lineTo(-0.8, 1.4);
      ctx.lineTo(-4.6, 1.05);
      ctx.lineTo(-6.3, 2.9);
      ctx.lineTo(-7.4, 2.9);
      ctx.lineTo(-6.1, 0);
      ctx.lineTo(-7.4, -2.9);
      ctx.lineTo(-6.3, -2.9);
      ctx.lineTo(-4.6, -1.05);
      ctx.lineTo(-0.8, -1.4);
      ctx.lineTo(-3.1, -6.5);
      ctx.lineTo(-1.5, -6.5);
      ctx.lineTo(2.1, -1.4);
      ctx.closePath();
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#0d0f13';
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.shadowColor = 'rgba(192, 132, 252, 0.85)';
      ctx.shadowBlur = 7;
      ctx.fillStyle = '#c084fc';
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#f3e8ff';
      ctx.lineWidth = 0.7;
      ctx.stroke();
      ctx.restore();
    }

    let lastM = null;
    if (isViewingCurrentZone) {
      for (let i = drawSt.moves.length - 1; i >= 0; i--) {
        if (drawSt.moves[i].k === 'm') {
          lastM = drawSt.moves[i];
          break;
        }
      }
    }
    if (lastM && DIRS[lastM.d]) {
      const D = DIRS[lastM.d];
      const ang = Math.atan2(D.dy, D.dx);
      ctx.save();
      ctx.translate(sx(zp.x), sy(zp.y));
      ctx.rotate(ang);
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.moveTo(13, 0);
      ctx.lineTo(4, 5);
      ctx.lineTo(4, -5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    if (youDot) {
      youDot.style.display = isViewingCurrentZone ? '' : 'none';
      youDot.style.left = `${sx(zp.x)}px`;
      youDot.style.top = `${sy(zp.y)}px`;
    }

    if (locator && locator.active && Array.isArray(locator.candidates)) {
      for (let i = 0; i < locator.candidates.length; i++) {
        const c = locator.candidates[i];
        if (c.z !== cz) continue;
        const cxLoc = sx(c.x);
        const cyLoc = sy(c.y);
        ctx.save();
        ctx.beginPath();
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 2.2;
        ctx.arc(cxLoc, cyLoc, 8, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(245, 158, 11, 0.25)';
        ctx.fill();
        ctx.fillStyle = '#fef3c7';
        ctx.font = 'bold 9px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('?', cxLoc, cyLoc);
        ctx.restore();
      }
    }
  }

  /* ---------------- Idioma & Estado ---------------- */
  function applyTexts() {
    const langBtn = document.getElementById('jmap-lang-btn');
    if (langBtn) langBtn.textContent = getLang().toUpperCase();

    const set = (id, txt) => {
      const el = document.getElementById(id);
      if (el) el.textContent = txt;
    };
    const setAttr = (id, attr, txt) => {
      const el = document.getElementById(id);
      if (el) el.setAttribute(attr, txt);
    };

    set('jmap-hud-title', t('Joystick de Mapas', 'Map Joystick'));
    setAttr('jmap-lang-btn', 'title', t('Alternar idioma (PT/EN)', 'Switch language (PT/EN)'));
    setAttr('jmap-hud-min', 'title', t('Minimizar / Expandir', 'Minimize / Expand'));
    setAttr('jmap-mini-min', 'title', t('Minimizar / Expandir', 'Minimize / Expand'));
    setAttr('jmap-hud-close', 'title', t('Fechar módulo', 'Close module'));
    setAttr('jmap-center', 'title', t('Onde estou? (Numpad 5)', 'Where am I? (Numpad 5)'));
    set('jmap-char-lbl', `${t('Char', 'Char')}:`);
    set('jmap-steps-lbl', t('passos', 'steps'));

    set('jmap-lbl-NW', dirLabel('NW'));
    set('jmap-lbl-N', dirLabel('N'));
    set('jmap-lbl-NE', dirLabel('NE'));
    set('jmap-lbl-W', dirLabel('W'));
    set('jmap-lbl-E', dirLabel('E'));
    set('jmap-lbl-SW', dirLabel('SW'));
    set('jmap-lbl-S', dirLabel('S'));
    set('jmap-lbl-SE', dirLabel('SE'));
    set('jmap-lbl-UP', t('subir', 'up'));
    set('jmap-lbl-DOWN', t('descer', 'down'));

    set('jmap-npad', t(
      'Numpad 789/456/123 · + − pisos · 5 = onde estou · ␣ item',
      'Numpad 789/456/123 · + − floors · 5 = position · ␣ item'
    ));
    set('jmap-pgo', t('Ir ✓', 'Go ✓'));
    set('jmap-bundo', t('↶ Desfazer', '↶ Undo'));
    set('jmap-bpos', t('📍 Nova Posição', '📍 New Pos'));
    set('jmap-bitem', t('🔶 Remarcar Item', '🔶 Toggle Item'));
    set('jmap-blocate', t('🎯 Localizar', '🎯 Locate'));
    set('jmap-bcenter', t('🎯 Local Atual', '🎯 Current Spot'));
    setAttr('jmap-bcenter', 'title', t('Centralizar o minimapa na sua posição atual', 'Center minimap on your current location'));
    set('jmap-bmaps', t('🗺️ Mapas', '🗺️ Maps'));
    set('jmap-bsave', t('💾 Salvar', '💾 Save'));

    set('jmap-maps-title', t('🗺️ Biblioteca de Mapas', '🗺️ Map Library'));
    set('jmap-maps-lbl-sel', t('Mapas salvos no script:', 'Saved maps in script:'));
    set('jmap-maps-lbl-name', t('Nome do mapa:', 'Map name:'));
    set('jmap-maps-addcur', t('+ Do minimapa', '+ From minimap'));
    set('jmap-maps-loc-lbl', t(
      'Identificador de localização (quest sem ponto fixo — pede 1–2 passos para achar sua posição no minimapa)',
      'Location identifier (random start quest — asks 1–2 steps to find your position on minimap)'
    ));
    set('jmap-maps-dirty', t('● Alterações pendentes — clique em Salvar para gravar.', '● Unsaved changes — click Save to persist.'));
    set('jmap-maps-load', t('📂 Carregar', '📂 Load'));
    set('jmap-maps-update', t('🔄 Atualizar', '🔄 Update'));
    set('jmap-maps-new', t('✏️ Criar mapa', '✏️ Create map'));
    set('jmap-maps-edit', t('✏️ Editar', '✏️ Edit'));
    set('jmap-maps-save', t('💾 Salvar', '💾 Save'));
    set('jmap-maps-del', t('🗑️ Excluir', '🗑️ Delete'));
    setAttr('jmap-maps-load', 'title', t('Adicionar novo arquivo .json de mapa na lista', 'Add new map .json file to list'));
    setAttr('jmap-maps-update', 'title', t('Substituir o mapa selecionado por um arquivo .json atualizado', 'Replace selected map with an updated .json file'));
    setAttr('jmap-maps-new', 'title', t('Desenhar um novo mapa manualmente e adicionar na biblioteca', 'Draw a new map manually and add it to the library'));
    setAttr('jmap-maps-edit', 'title', t('Editar visualmente o mapa selecionado', 'Visually edit the selected map'));
    set('jmap-maps-use', t('🧭 Usar no minimapa', '🧭 Use on minimap'));
    const mapNameEl = document.getElementById('jmap-maps-name');
    if (mapNameEl) mapNameEl.setAttribute('placeholder', t('Nome do mapa (ex.: Winter Wonderland)', 'Map name (e.g. Winter Wonderland)'));

    set('jmap-ed-title', t('✏️ Editor Manual de Mapa', '✏️ Manual Map Editor'));
    set('jmap-ed-lbl-name', t('Nome:', 'Name:'));
    set('jmap-ed-lbl-zone', t('Área:', 'Area:'));
    set('jmap-ed-zadd', t('+ Área', '+ Area'));
    setAttr('jmap-ed-zdel', 'title', t('Remover área atual', 'Remove current area'));
    set('jmap-ed-zok', t('Criar', 'Add'));
    set('jmap-ed-loc-lbl', t('Início aleatório (Localizar)', 'Random start (Locate)'));
    set('jmap-ed-t-draw', t('✏️ Desenhar', '✏️ Draw'));
    set('jmap-ed-t-start', t('🚀 Início', '🚀 Start'));
    set('jmap-ed-t-item', t('🔶 Item', '🔶 Item'));
    set('jmap-ed-t-travel', t('✈ Caminho', '✈ Travel'));
    set('jmap-ed-t-up', t('▲ Subir', '▲ Up'));
    set('jmap-ed-t-down', t('▼ Descer', '▼ Down'));
    set('jmap-ed-t-erase', t('🧹 Apagar', '🧹 Erase'));
    set('jmap-ed-t-pan', t('✋ Mover', '✋ Pan'));
    set('jmap-ed-undo', t('↶ Desfazer', '↶ Undo'));
    set('jmap-ed-center', t('⊡ Centralizar', '⊡ Center'));
    set('jmap-ed-helpbar', t(
      'Clique ou arraste entre células para desenhar e conectar · Teclas QWEADZXC/setas também desenham · Clique direito apaga · Scroll = zoom',
      'Click or drag across cells to draw and link · QWEADZXC/arrow keys also draw · Right-click erases · Scroll = zoom'
    ));
    set('jmap-ed-cancel', t('Cancelar', 'Cancel'));
    set('jmap-ed-save', t('💾 Salvar na Biblioteca', '💾 Save to Library'));
    const edNameEl = document.getElementById('jmap-ed-name');
    if (edNameEl) edNameEl.setAttribute('placeholder', t('Nome do mapa', 'Map name'));
    const edNewZoneEl = document.getElementById('jmap-ed-newzone-in');
    if (edNewZoneEl) edNewZoneEl.setAttribute('placeholder', t("Nome da nova área (ex.: Santa's Office)", "New area name (e.g. Santa's Office)"));
    const edLblEl = document.getElementById('jmap-ed-label');
    if (edLblEl) edLblEl.setAttribute('placeholder', t('Nome do item ou caminho (opcional)', 'Item or travel name (optional)'));
    if (ed) edRefreshControls();

    set('jmap-locbar-cancel', t('Cancelar', 'Cancel'));
    setAttr('jmap-mhud', 'title', t('Mostrar / Centralizar HUD', 'Show / Center HUD'));
    setAttr('jmap-mlocate', 'title', t('Autolocalizar no mapa atual', 'Auto-locate on current map'));
    setAttr('jmap-mclear', 'title', t('Apagar mapa atual (caminho + coordenadas)', 'Clear current map (path + nodes)'));

    const bhist = document.getElementById('jmap-bhist');
    if (bhist && hist) {
      bhist.textContent = hist.classList.contains('jmap-show')
        ? t('📜 Ocultar', '📜 Hide')
        : t('📜 Histórico', '📜 History');
    }
    set('jmap-bopen', t('📂 Abrir', '📂 Open'));
    const breset = document.getElementById('jmap-breset');
    if (breset) {
      const resetTxt = t('↺ Reiniciar', '↺ Reset');
      breset.setAttribute('data-orig', resetTxt);
      if (breset.getAttribute('data-arm') !== '1') breset.textContent = resetTxt;
    }

    set('jmap-hint', t(
      'Esc pausa teclado · Ctrl+Z desfazer · ␣ item · Shift+mov = recarga · +/− zoom',
      'Esc pauses keys · Ctrl+Z undo · ␣ item · Shift+move = reload · +/− zoom'
    ));

    const helpWrap = document.getElementById('jmap-help-wrap');
    const helpOpen = Boolean(helpWrap && helpWrap.classList.contains('jmap-open'));
    set('jmap-help-title', t('❓ Guia dos botões (clique para ver)', '❓ Button guide (click to expand)'));
    set('jmap-help-arrow', helpOpen ? '▴' : '▾');
    const helpBody = document.getElementById('jmap-help-body');
    if (helpBody) {
      helpBody.innerHTML = [
        [`↶ ${t('Desfazer', 'Undo')}`, t('Desfaz o último passo, correção de posição ou marcação.', 'Undoes last step, position fix or item mark.')],
        [`📍 ${t('Nova Posição', 'New Pos')}`, t('Corrige a sua coordenada clicando no minimapa ou digitando X/Y/Z.', 'Fixes your coordinate by clicking minimap or entering X/Y/Z.')],
        [`🔶 ${t('Remarcar Item', 'Toggle Item')}`, t('Marca ou remove manualmente o losango de item no ponto atual.', 'Manually marks or clears item diamond on current node.')],
        [`🎯 ${t('Localizar', 'Locate')}`, t('Identifica sua posição em um mapa carregado usando as saídas (1–2 passos).', 'Finds your position on a loaded map by matching exits (1–2 steps).')],
        [`🎯 ${t('Local Atual', 'Current Spot')}`, t('Centraliza a visão do minimapa exatamente onde você está agora.', 'Centers minimap view right on your current position.')],
        [`📜 ${t('Histórico', 'History')}`, t('Exibe ou oculta a lista detalhada de passos da sessão.', 'Shows or hides the detailed session step history.')],
        [`🗺️ ${t('Mapas', 'Maps')}`, t('Gerencia mapas salvos (Carregar, Atualizar, Excluir) e início aleatório.', 'Manages saved maps (Load, Update, Delete) and random-start mode.')],
        [`💾 ${t('Salvar', 'Save')} / 📂 ${t('Abrir', 'Open')}`, t('Exporta ou importa o arquivo .json completo (com todas as áreas).', 'Exports or imports full .json file (including all areas).')],
        [`↺ ${t('Reiniciar', 'Reset')}`, t('Zera a contagem de passos mantendo os locais já mapeados.', 'Resets step trail while keeping already mapped nodes.')],
        [`AJAX / ${t('Recarga', 'Reload')}`, t('Alterna entre movimento rápido sem recarregar (AJAX) e recarga real. Só funciona em mapas mais antigos sem setas SVG.', 'Toggles fast AJAX move vs full reload. Note: AJAX only works on older non-SVG maps.')],
        [`🎮 🎯 ↺ 🗑️ +/−`, t('Botões do minimapa: focar HUD, localizar, reiniciar caminho, apagar mapa (2x) e zoom/área.', 'Minimap buttons: focus HUD, locate, reset path, clear map (2x) & zoom/area.')]
      ].map(([title, desc]) => `<div class="jmap-help-item"><b>${escapeHtml(title)}:</b> ${escapeHtml(desc)}</div>`).join('');
    }
    set('jmap-footer-credit', t(
      'Atualizado por Arcilio (Criado por Popmundian)',
      'Updated by Arcilio (Created by Popmundian)'
    ));

    set('jmap-mini-title', t('🗺️ Mapa', '🗺️ Map'));
    set('jmap-zone-lbl', t('Área:', 'Area:'));
    setAttr('jmap-zin', 'title', t('Aproximar (+)', 'Zoom in (+)'));
    setAttr('jmap-zout', 'title', t('Afastar (−)', 'Zoom out (−)'));
    setAttr('jmap-zlabel', 'title', t('Voltar a 100% e centralizar (0)', 'Reset to 100% & center (0)'));
    setAttr('jmap-mreset', 'title', t('Reiniciar caminho', 'Reset path'));

    const leg = document.getElementById('jmap-mini-legend');
    if (leg) {
      leg.innerHTML =
        `<span><i></i>${t('você', 'you')}</span>` +
        `<span><i class="jmap-lg-start"></i>${t('início', 'start')}</span>` +
        `<span><i class="jmap-lg-shadow"></i>${t('saída livre', 'open exit')}</span>` +
        `<span><i class="jmap-lg-final"></i>${t('final', 'dead end')}</span>` +
        `<span><i class="jmap-lg-item"></i>${t('item', 'item')}</span>` +
        `<span><i class="jmap-lg-item-used"></i>${t('usado', 'used')}</span>` +
        `<span><i class="jmap-lg-travel">✈</i>${t('caminho', 'travel')}</span>` +
        `<span><i class="jmap-lg-up"></i>${t('subir', 'up')}</span>` +
        `<span><i class="jmap-lg-dn"></i>${t('descer', 'down')}</span>` +
        `<span><i class="jmap-lg-old"></i>${t('outros pisos', 'other floors')}</span>`;
    }

    syncHeaderModeButtons();
    updateLocateBanner();
    renderAll();
  }

  function syncHeaderModeButtons() {
    const actBtn = document.getElementById('jmap-active-btn');
    if (actBtn) {
      actBtn.classList.toggle('is-on', enabled);
      actBtn.classList.toggle('is-off', !enabled);
      actBtn.textContent = enabled ? t('Teclado: ON', 'Keys: ON') : t('Teclado: OFF', 'Keys: OFF');
      actBtn.title = enabled
        ? t('Captura de teclado ativa (Esc pausa)', 'Keyboard capture active (Esc pauses)')
        : t('Captura de teclado pausada (clique para ativar)', 'Keyboard capture paused (click to enable)');
    }
    const ajaxBtn = document.getElementById('jmap-ajax-btn');
    if (ajaxBtn) {
      ajaxBtn.classList.toggle('is-ajax', ajaxMode);
      ajaxBtn.textContent = ajaxMode ? 'AJAX' : t('Recarga', 'Reload');
      ajaxBtn.title = ajaxMode
        ? t('Movimento rápido sem recarregar (Shift força recarga)', 'Fast AJAX move (Shift forces reload)')
        : t('Recarga completa da página a cada passo', 'Full page reload on every step');
    }
  }

  function setEnabled(v, announce = false) {
    enabled = !!v;
    storeSet(STORAGE_KEYS.enabled, enabled);
    syncHeaderModeButtons();
    if (announce) {
      showToast(enabled
        ? t('Teclado do Joystick ativado (Q W E A D Z X C, setas, R/F, Espaço)', 'Joystick keys enabled (Q W E A D Z X C, arrows, R/F, Space)')
        : t('Teclado do Joystick pausado (cliques no D-pad continuam ativos)', 'Joystick keys paused (D-pad clicks remain active)'));
    }
  }

  /* ---------------- Construção da UI ---------------- */
  function buildUI() {
    const prevHud = document.getElementById(HUD_ID);
    if (prevHud) prevHud.remove();
    const prevMini = document.getElementById(MINI_ID);
    if (prevMini) prevMini.remove();

    hud = document.createElement('section');
    hud.id = HUD_ID;
    if (hudMinimized) hud.classList.add('jmap-min');
    hud.innerHTML = `
      <div class="jmap-hhead" data-jdrag>
        <div class="jmap-htitle-wrap">
          <span class="jmap-hicon"><i class="fa-solid fa-gamepad"></i></span>
          <div class="jmap-htitle-txt">
            <span id="jmap-hud-title">Joystick de Mapas</span>
            <span class="jmap-ver">v${SCRIPT_VERSION}</span>
          </div>
        </div>
        <div class="jmap-hdr-btns">
          <button id="jmap-active-btn" class="jmap-hbtn" type="button"></button>
          <button id="jmap-ajax-btn" class="jmap-hbtn" type="button"></button>
          <button id="jmap-lang-btn" class="jmap-hbtn" type="button" title="Idioma / Language">PT</button>
          <button id="jmap-hud-min" class="jmap-hbtn" type="button" title="Minimizar / Expandir">${hudMinimized ? '+' : '−'}</button>
          <button id="jmap-hud-close" class="jmap-hbtn jmap-hclose" type="button" title="Fechar módulo">✕</button>
        </div>
      </div>
      <div class="jmap-hud-body">
        <div class="jmap-charbar">
          <span><span id="jmap-char-lbl">Char:</span> <b id="jmap-char-name">—</b></span>
          <span id="jmap-compass-badge" class="jmap-compass-badge">Sem bússola</span>
        </div>
        <div class="jmap-last">
          <div class="jmap-last-glyph" id="jmap-lglyph">✦</div>
          <div class="jmap-last-main">
            <div class="jmap-last-dir" id="jmap-ldir">Pronto</div>
            <div class="jmap-last-sub" id="jmap-lsub">Ative e caminhe com as teclas</div>
          </div>
          <div class="jmap-steps"><b id="jmap-steps">0</b><span id="jmap-steps-lbl">passos</span><small id="jmap-hfloor">Piso 0</small></div>
        </div>
        <div class="jmap-keys">
          <button type="button" class="jmap-key" id="jmap-k-NW"><kbd>Q</kbd><span id="jmap-lbl-NW">NO</span></button>
          <button type="button" class="jmap-key" id="jmap-k-N"><kbd>W</kbd><kbd>↑</kbd><span id="jmap-lbl-N">N</span></button>
          <button type="button" class="jmap-key" id="jmap-k-NE"><kbd>E</kbd><span id="jmap-lbl-NE">NE</span></button>
          <button type="button" class="jmap-key" id="jmap-k-W"><kbd>A</kbd><kbd>←</kbd><span id="jmap-lbl-W">O</span></button>
          <button type="button" class="jmap-key jmap-center" id="jmap-center" title="Onde estou? (numpad 5)">✦</button>
          <button type="button" class="jmap-key" id="jmap-k-E"><kbd>D</kbd><kbd>→</kbd><span id="jmap-lbl-E">L</span></button>
          <button type="button" class="jmap-key" id="jmap-k-SW"><kbd>Z</kbd><span id="jmap-lbl-SW">SO</span></button>
          <button type="button" class="jmap-key" id="jmap-k-S"><kbd>X</kbd><kbd>↓</kbd><span id="jmap-lbl-S">S</span></button>
          <button type="button" class="jmap-key" id="jmap-k-SE"><kbd>C</kbd><span id="jmap-lbl-SE">SE</span></button>
        </div>
        <div class="jmap-floorkeys">
          <button type="button" class="jmap-key" id="jmap-k-UP"><kbd>R</kbd><kbd>PgUp</kbd><span id="jmap-lbl-UP">subir</span></button>
          <button type="button" class="jmap-key" id="jmap-k-DOWN"><kbd>F</kbd><kbd>PgDn</kbd><span id="jmap-lbl-DOWN">descer</span></button>
        </div>
        <div class="jmap-npad" id="jmap-npad"></div>
        <div class="jmap-posform" id="jmap-posform">
          <label>X<input type="number" id="jmap-px" step="1"></label>
          <label>Y<input type="number" id="jmap-py" step="1"></label>
          <label>Z<input type="number" id="jmap-pz" step="1"></label>
          <button type="button" class="jmap-btn" id="jmap-pgo">Ir ✓</button>
        </div>
        <div class="jmap-tools">
          <button type="button" class="jmap-btn" id="jmap-bundo"></button>
          <button type="button" class="jmap-btn" id="jmap-bpos"></button>
          <button type="button" class="jmap-btn" id="jmap-bitem"></button>
          <button type="button" class="jmap-btn" id="jmap-blocate"></button>
          <button type="button" class="jmap-btn" id="jmap-bcenter"></button>
        </div>
        <div class="jmap-strip" id="jmap-strip"></div>
        <div class="jmap-hist" id="jmap-hist"></div>
        <div class="jmap-foot">
          <button type="button" class="jmap-btn" id="jmap-bhist"></button>
          <button type="button" class="jmap-btn" id="jmap-bmaps"></button>
          <button type="button" class="jmap-btn" id="jmap-bsave"></button>
          <button type="button" class="jmap-btn" id="jmap-bopen"></button>
          <button type="button" class="jmap-btn" id="jmap-breset" data-orig="↺ Reiniciar">↺ Reiniciar</button>
        </div>
        <div class="jmap-hint" id="jmap-hint"></div>
        <div class="jmap-help-wrap" id="jmap-help-wrap">
          <button type="button" class="jmap-help-toggle" id="jmap-help-toggle">
            <span id="jmap-help-title">❓ Guia dos botões</span>
            <span id="jmap-help-arrow">▾</span>
          </button>
          <div class="jmap-help-body" id="jmap-help-body"></div>
        </div>
        <div class="jmap-footer-credit" id="jmap-footer-credit"></div>
      </div>
    `;

    importInput = document.createElement('input');
    importInput.type = 'file';
    importInput.accept = '.json,application/json';
    importInput.style.display = 'none';
    importInput.addEventListener('change', () => {
      if (importInput.files && importInput.files[0]) importMap(importInput.files[0]);
      importInput.value = '';
    });

    mini = document.createElement('aside');
    mini.id = MINI_ID;
    if (miniMinimized) mini.classList.add('jmap-min');
    mini.innerHTML = `
      <div class="jmap-mhead" data-jdrag>
        <span id="jmap-mini-title">🗺️ Mapa</span>
        <span class="jmap-floor" id="jmap-mfloor">Piso 0</span>
        <span class="jmap-msteps" id="jmap-msteps">0 passos</span>
        <button type="button" class="jmap-mreset" id="jmap-mhud" title="Mostrar / Centralizar HUD">🎮</button>
        <button type="button" class="jmap-mreset" id="jmap-mlocate">🎯</button>
        <button type="button" class="jmap-mreset" id="jmap-mreset" data-orig="↺">↺</button>
        <button type="button" class="jmap-mreset" id="jmap-mclear" data-orig="🗑️">🗑️</button>
        <button type="button" class="jmap-mreset" id="jmap-mini-min">${miniMinimized ? '+' : '−'}</button>
      </div>
      <div class="jmap-zonebar" id="jmap-zonebar">
        <span id="jmap-zone-lbl">Área:</span>
        <select id="jmap-zone-select"></select>
        <span class="jmap-zonecnt" id="jmap-zone-cnt">1/1</span>
        <button type="button" class="jmap-zonedel" id="jmap-zone-del" data-orig="✕">✕</button>
      </div>
      <div class="jmap-locbar" id="jmap-locbar">
        <span id="jmap-locbar-msg"></span>
        <button type="button" class="jmap-locbar-cancel" id="jmap-locbar-cancel">Cancelar</button>
      </div>
      <div class="jmap-mwrap">
        <canvas id="jmap-canvas"></canvas>
        <div id="jmap-you"></div>
        <div class="jmap-hover-tip" id="jmap-hover-tip"></div>
        <div class="jmap-zoom">
          <button type="button" class="jmap-zbtn" id="jmap-zin">+</button>
          <button type="button" class="jmap-zbtn jmap-zlab" id="jmap-zlabel">100%</button>
          <button type="button" class="jmap-zbtn" id="jmap-zout">−</button>
        </div>
      </div>
      <div class="jmap-legend2" id="jmap-mini-legend"></div>
    `;

    libraryImportInput = document.createElement('input');
    libraryImportInput.type = 'file';
    libraryImportInput.accept = '.json,application/json';
    libraryImportInput.multiple = true;
    libraryImportInput.style.display = 'none';
    libraryImportInput.addEventListener('change', () => {
      if (libraryImportInput.files && libraryImportInput.files.length) {
        importFilesToMapsDraft(libraryImportInput.files);
      }
      libraryImportInput.value = '';
    });

    libraryUpdateInput = document.createElement('input');
    libraryUpdateInput.type = 'file';
    libraryUpdateInput.accept = '.json,application/json';
    libraryUpdateInput.style.display = 'none';
    libraryUpdateInput.addEventListener('change', () => {
      if (libraryUpdateInput.files && libraryUpdateInput.files[0]) {
        updateSelectedMapFromFile(libraryUpdateInput.files[0]);
      }
      libraryUpdateInput.value = '';
    });

    mapsModal = document.createElement('div');
    mapsModal.id = MAPS_ID;
    mapsModal.innerHTML = `
      <div class="jmap-mcard" role="dialog" aria-modal="true">
        <div class="jmap-mcard-hdr">
          <span id="jmap-maps-title">🗺️ Biblioteca de Mapas</span>
          <button type="button" class="jmap-mcard-close" id="jmap-maps-close">✕</button>
        </div>
        <div class="jmap-mcard-body">
          <div class="jmap-mfield">
            <label for="jmap-maps-select" id="jmap-maps-lbl-sel">Mapas salvos no script:</label>
            <select id="jmap-maps-select"></select>
          </div>
          <div class="jmap-mfield">
            <label for="jmap-maps-name" id="jmap-maps-lbl-name">Nome do mapa:</label>
            <div class="jmap-mnamerow">
              <input type="text" id="jmap-maps-name" />
              <button type="button" class="jmap-btn" id="jmap-maps-addcur" style="flex:none;padding:7px 9px;">+ Do minimapa</button>
            </div>
          </div>
          <div class="jmap-minfo" id="jmap-maps-info"></div>
          <label class="jmap-mchk">
            <input type="checkbox" id="jmap-maps-loc" />
            <span id="jmap-maps-loc-lbl"></span>
          </label>
          <div class="jmap-mdirty" id="jmap-maps-dirty"></div>
        </div>
        <div class="jmap-mcard-actions">
          <button type="button" class="jmap-btn" id="jmap-maps-new">✏️ Criar mapa</button>
          <button type="button" class="jmap-btn" id="jmap-maps-edit">✏️ Editar</button>
          <button type="button" class="jmap-btn" id="jmap-maps-load">📂 Carregar</button>
          <button type="button" class="jmap-btn" id="jmap-maps-update">🔄 Atualizar</button>
          <button type="button" class="jmap-btn jmap-save-ok" id="jmap-maps-save">💾 Salvar</button>
          <button type="button" class="jmap-btn jmap-del" id="jmap-maps-del">🗑️ Excluir</button>
        </div>
        <div class="jmap-mcard-apply">
          <button type="button" class="jmap-btn jmap-primary" id="jmap-maps-use">🧭 Usar no minimapa</button>
        </div>
      </div>
    `;

    editorModal = document.createElement('div');
    editorModal.id = EDITOR_ID;
    editorModal.innerHTML = `
      <div class="jmap-edcard" role="dialog" aria-modal="true">
        <div class="jmap-mcard-hdr">
          <span id="jmap-ed-title">✏️ Editor Manual de Mapa</span>
          <button type="button" class="jmap-mcard-close" id="jmap-ed-close">✕</button>
        </div>
        <div class="jmap-ed-top">
          <label><span id="jmap-ed-lbl-name">Nome:</span><input type="text" id="jmap-ed-name" style="width:155px;" /></label>
          <label><span id="jmap-ed-lbl-zone">Área:</span><select id="jmap-ed-zone" style="width:130px;"></select></label>
          <button type="button" class="jmap-ed-tbtn" id="jmap-ed-zadd">+ Área</button>
          <button type="button" class="jmap-ed-tbtn" id="jmap-ed-zdel" title="Remover área">✕</button>
          <label style="font-weight:600;color:#cbd5e1;cursor:pointer;"><input type="checkbox" id="jmap-ed-loc" style="accent-color:#38bdf8;" /> <span id="jmap-ed-loc-lbl">Início aleatório (Localizar)</span></label>
          <div class="jmap-ed-floor">
            <button type="button" class="jmap-ed-tbtn" id="jmap-ed-zdn">−</button>
            <span id="jmap-ed-fl">Piso 0</span>
            <button type="button" class="jmap-ed-tbtn" id="jmap-ed-zup">+</button>
          </div>
        </div>
        <div class="jmap-ed-newzone" id="jmap-ed-newzone">
          <input type="text" id="jmap-ed-newzone-in" style="flex:1;" />
          <button type="button" class="jmap-ed-tbtn is-active" id="jmap-ed-zok">Criar</button>
          <button type="button" class="jmap-ed-tbtn" id="jmap-ed-zcancel">✕</button>
        </div>
        <div class="jmap-ed-tools">
          <button type="button" class="jmap-ed-tbtn is-active" data-tool="draw" id="jmap-ed-t-draw">✏️ Desenhar</button>
          <button type="button" class="jmap-ed-tbtn" data-tool="start" id="jmap-ed-t-start">🚀 Início</button>
          <button type="button" class="jmap-ed-tbtn" data-tool="item" id="jmap-ed-t-item">🔶 Item</button>
          <button type="button" class="jmap-ed-tbtn" data-tool="travel" id="jmap-ed-t-travel">✈ Caminho</button>
          <button type="button" class="jmap-ed-tbtn" data-tool="up" id="jmap-ed-t-up">▲ Subir</button>
          <button type="button" class="jmap-ed-tbtn" data-tool="down" id="jmap-ed-t-down">▼ Descer</button>
          <button type="button" class="jmap-ed-tbtn" data-tool="erase" id="jmap-ed-t-erase">🧹 Apagar</button>
          <button type="button" class="jmap-ed-tbtn" data-tool="pan" id="jmap-ed-t-pan">✋ Mover</button>
          <button type="button" class="jmap-ed-tbtn" id="jmap-ed-undo">↶ Desfazer</button>
          <button type="button" class="jmap-ed-tbtn" id="jmap-ed-center">⊡ Centralizar</button>
        </div>
        <div class="jmap-ed-sub">
          <span id="jmap-ed-selinfo">—</span>
          <input type="text" id="jmap-ed-label" style="margin-left:auto;width:210px;" />
        </div>
        <div class="jmap-ed-wrap">
          <canvas id="jmap-ed-canvas"></canvas>
          <div class="jmap-ed-hudtip" id="jmap-ed-hover">(0, 0)</div>
        </div>
        <div class="jmap-ed-helpbar" id="jmap-ed-helpbar"></div>
        <div class="jmap-ed-foot">
          <span class="jmap-ed-stats" id="jmap-ed-stats"></span>
          <button type="button" class="jmap-btn" id="jmap-ed-cancel" style="flex:none;padding:7px 12px;">Cancelar</button>
          <button type="button" class="jmap-btn jmap-save-ok" id="jmap-ed-save" style="flex:none;padding:7px 14px;">💾 Salvar na Biblioteca</button>
        </div>
      </div>
    `;

    toast = document.createElement('div');
    toast.id = TOAST_ID;
    toast.setAttribute('role', 'status');

    progress = document.createElement('div');
    progress.id = PROGRESS_ID;
    progress.innerHTML = '<i></i>';

    const rootTarget = document.body || document.documentElement;
    rootTarget.appendChild(importInput);
    rootTarget.appendChild(libraryImportInput);
    rootTarget.appendChild(libraryUpdateInput);
    rootTarget.appendChild(hud);
    rootTarget.appendChild(mini);
    rootTarget.appendChild(mapsModal);
    rootTarget.appendChild(editorModal);
    rootTarget.appendChild(toast);
    rootTarget.appendChild(progress);

    strip = document.getElementById('jmap-strip');
    hist = document.getElementById('jmap-hist');
    lglyph = document.getElementById('jmap-lglyph');
    ldir = document.getElementById('jmap-ldir');
    lsub = document.getElementById('jmap-lsub');
    stepsEl = document.getElementById('jmap-steps');
    hfloorEl = document.getElementById('jmap-hfloor');
    mfloorEl = document.getElementById('jmap-mfloor');
    mstepsEl = document.getElementById('jmap-msteps');
    canvas = document.getElementById('jmap-canvas');
    youDot = document.getElementById('jmap-you');
    hoverTip = document.getElementById('jmap-hover-tip');

    setupCompass();
  }

  /* ---------------- Arrastar Painéis ---------------- */
  function makeDrag(handle, panel, storageKey) {
    if (!handle || !panel) return;
    let dragging = false, sx = 0, sy = 0, ox = 0, oy = 0;

    handle.addEventListener('mousedown', e => {
      if (e.target && e.target.closest && e.target.closest('button')) return;
      dragging = true;
      const r = panel.getBoundingClientRect();
      ox = r.left;
      oy = r.top;
      sx = e.clientX;
      sy = e.clientY;
      panel.style.left = `${ox}px`;
      panel.style.top = `${oy}px`;
      panel.style.right = 'auto';
      panel.style.bottom = 'auto';
      e.preventDefault();
    });

    const onMove = e => {
      if (!dragging) return;
      let nx = ox + (e.clientX - sx);
      let ny = oy + (e.clientY - sy);
      nx = Math.min(Math.max(nx, -panel.offsetWidth + 70), window.innerWidth - 60);
      ny = Math.min(Math.max(ny, 0), window.innerHeight - 40);
      panel.style.left = `${nx}px`;
      panel.style.top = `${ny}px`;
    };
    const onUp = () => {
      if (!dragging) return;
      dragging = false;
      storeSet(storageKey, {
        left: Math.round(parseFloat(panel.style.left) || 0),
        top: Math.round(parseFloat(panel.style.top) || 0)
      });
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    dragCleanups.push(() => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    });

    const saved = storeGet(storageKey, null);
    if (saved && Number.isFinite(saved.left) && Number.isFinite(saved.top)) {
      const lx = Math.min(Math.max(saved.left, 8), Math.max(8, window.innerWidth - 60));
      const ly = Math.min(Math.max(saved.top, 8), Math.max(8, window.innerHeight - 48));
      panel.style.left = `${lx}px`;
      panel.style.top = `${ly}px`;
      panel.style.right = 'auto';
      panel.style.bottom = 'auto';
    } else if (panel === hud) {
      const utilsWin = document.getElementById('popmundo-utils-janela-principal');
      if (utilsWin && utilsWin.getBoundingClientRect) {
        const ur = utilsWin.getBoundingClientRect();
        if (ur.height > 0 && ur.bottom > (window.innerHeight / 2)) {
          panel.style.left = `${Math.max(8, Math.round(ur.left))}px`;
          panel.style.bottom = `${Math.max(68, Math.round(window.innerHeight - ur.top + 10))}px`;
          panel.style.top = 'auto';
          panel.style.right = 'auto';
        }
      }
    }
  }

  function bindReset(btn, onConfirm = doReset) {
    if (!btn) return;
    let timer = null;
    btn.addEventListener('click', () => {
      btn.blur();
      const orig = btn.getAttribute('data-orig') || btn.textContent;
      if (btn.getAttribute('data-arm') === '1') {
        clearTimeout(timer);
        btn.removeAttribute('data-arm');
        btn.textContent = orig;
        btn.classList.remove('jmap-warn');
        onConfirm();
      } else {
        btn.setAttribute('data-arm', '1');
        btn.textContent = t('Confirmar?', 'Confirm?');
        btn.classList.add('jmap-warn');
        timer = setTimeout(() => {
          btn.removeAttribute('data-arm');
          btn.textContent = btn.getAttribute('data-orig') || orig;
          btn.classList.remove('jmap-warn');
        }, 2600);
      }
    });
  }

  /* ---------------- Eventos ---------------- */
  function wire() {
    document.getElementById('jmap-active-btn')?.addEventListener('click', e => {
      e.currentTarget.blur();
      setEnabled(!enabled, true);
    });

    document.getElementById('jmap-ajax-btn')?.addEventListener('click', e => {
      e.currentTarget.blur();
      ajaxMode = !ajaxMode;
      storeSet(STORAGE_KEYS.ajaxMode, ajaxMode);
      syncHeaderModeButtons();
      showToast(ajaxMode
        ? t('Modo AJAX ativado (sem recarregar página)', 'AJAX mode enabled (no page reload)')
        : t('Modo Recarga ativado (recarrega a página)', 'Reload mode enabled (full page reload)'));
    });

    document.getElementById('jmap-lang-btn')?.addEventListener('click', e => {
      e.currentTarget.blur();
      const nextLang = getLang() === 'pt' ? 'en' : 'pt';
      if (onToggleIdiomaCallback) {
        onToggleIdiomaCallback(nextLang);
      } else {
        applyTexts();
      }
    });

    document.getElementById('jmap-hud-close')?.addEventListener('click', e => {
      e.currentTarget.blur();
      const cb = onFecharCallback;
      if (cb) cb();
      else desmontar();
    });

    document.getElementById('jmap-hud-min')?.addEventListener('click', e => {
      hudMinimized = !hudMinimized;
      storeSet(STORAGE_KEYS.hudMin, hudMinimized);
      hud.classList.toggle('jmap-min', hudMinimized);
      e.currentTarget.textContent = hudMinimized ? '+' : '−';
    });

    document.getElementById('jmap-mini-min')?.addEventListener('click', e => {
      miniMinimized = !miniMinimized;
      storeSet(STORAGE_KEYS.miniMin, miniMinimized);
      mini.classList.toggle('jmap-min', miniMinimized);
      e.currentTarget.textContent = miniMinimized ? '+' : '−';
      if (!miniMinimized) drawMini();
    });

    // D-pad clicável no HUD (PC + Celular)
    for (const d in DIRS) {
      document.getElementById(`jmap-k-${d}`)?.addEventListener('click', e => {
        e.currentTarget.blur();
        doMove(d, !!e.shiftKey);
      });
    }
    document.getElementById('jmap-k-UP')?.addEventListener('click', e => {
      e.currentTarget.blur();
      doFloor(1, !!e.shiftKey);
    });
    document.getElementById('jmap-k-DOWN')?.addEventListener('click', e => {
      e.currentTarget.blur();
      doFloor(-1, !!e.shiftKey);
    });
    document.getElementById('jmap-center')?.addEventListener('click', showPos);

    const bhist = document.getElementById('jmap-bhist');
    if (bhist) {
      bhist.addEventListener('click', () => {
        bhist.blur();
        const open = hist.classList.toggle('jmap-show');
        bhist.textContent = open ? t('📜 Ocultar', '📜 Hide') : t('📜 Histórico', '📜 History');
        if (open) hist.scrollTop = 0;
      });
    }
    bindReset(document.getElementById('jmap-breset'), doReset);
    bindReset(document.getElementById('jmap-mreset'), doReset);
    bindReset(document.getElementById('jmap-mclear'), doClearMap);
    bindReset(document.getElementById('jmap-zone-del'), deleteViewedZone);

    document.getElementById('jmap-bundo')?.addEventListener('click', e => { e.currentTarget.blur(); undoLast(); });
    document.getElementById('jmap-bpos')?.addEventListener('click', e => { e.currentTarget.blur(); setPick(!picking); });
    document.getElementById('jmap-bitem')?.addEventListener('click', e => { e.currentTarget.blur(); toggleItem(); });
    document.getElementById('jmap-mhud')?.addEventListener('click', e => {
      e.currentTarget.blur();
      hudMinimized = false;
      storeSet(STORAGE_KEYS.hudMin, false);
      hud.classList.remove('jmap-min');
      const minBtn = document.getElementById('jmap-hud-min');
      if (minBtn) minBtn.textContent = '−';
      hud.style.left = '16px';
      hud.style.bottom = '72px';
      hud.style.top = 'auto';
      hud.style.right = 'auto';
      storeDelete(STORAGE_KEYS.hudPos);
    });

    document.getElementById('jmap-blocate')?.addEventListener('click', e => { e.currentTarget.blur(); startLocate(); });
    document.getElementById('jmap-bcenter')?.addEventListener('click', e => { e.currentTarget.blur(); centerOnCurrentPos(); });
    document.getElementById('jmap-mlocate')?.addEventListener('click', e => { e.currentTarget.blur(); startLocate(); });
    document.getElementById('jmap-help-toggle')?.addEventListener('click', e => {
      e.currentTarget.blur();
      const hw = document.getElementById('jmap-help-wrap');
      const ha = document.getElementById('jmap-help-arrow');
      if (!hw) return;
      const open = hw.classList.toggle('jmap-open');
      if (ha) ha.textContent = open ? '▴' : '▾';
    });
    document.getElementById('jmap-locbar-cancel')?.addEventListener('click', e => { e.currentTarget.blur(); cancelLocator(); });
    document.getElementById('jmap-bmaps')?.addEventListener('click', e => { e.currentTarget.blur(); openMapsModal(); });
    document.getElementById('jmap-bsave')?.addEventListener('click', e => { e.currentTarget.blur(); exportMap(); });
    document.getElementById('jmap-bopen')?.addEventListener('click', e => { e.currentTarget.blur(); if (importInput) importInput.click(); });

    document.getElementById('jmap-maps-close')?.addEventListener('click', closeMapsModal);
    mapsModal?.addEventListener('click', e => {
      if (e.target === mapsModal) closeMapsModal();
    });
    document.getElementById('jmap-maps-select')?.addEventListener('change', e => {
      selectedLibraryMapId = e.currentTarget.value || '';
      renderMapsModal();
    });
    document.getElementById('jmap-maps-name')?.addEventListener('input', e => {
      const cur = selectedDraftMap();
      if (!cur) return;
      cur.name = e.currentTarget.value;
      mapsDraftDirty = true;
      const dirtyEl = document.getElementById('jmap-maps-dirty');
      if (dirtyEl) dirtyEl.classList.add('jmap-show');
      const sel = document.getElementById('jmap-maps-select');
      const opt = sel && sel.options && sel.options[sel.selectedIndex];
      if (opt) {
        const cnt = Object.keys(cur.nodes || {}).length;
        const badge = cur.randomStart ? ' [🎯]' : '';
        opt.textContent = `${cur.name || t('Sem nome', 'Untitled')}${badge} (${cnt} ${t('locais', 'nodes')})`;
      }
    });
    document.getElementById('jmap-maps-loc')?.addEventListener('change', e => {
      const cur = selectedDraftMap();
      if (!cur) return;
      cur.randomStart = Boolean(e.currentTarget.checked);
      mapsDraftDirty = true;
      renderMapsModal();
    });
    document.getElementById('jmap-maps-addcur')?.addEventListener('click', e => { e.currentTarget.blur(); addCurrentMinimapToDraft(); });
    document.getElementById('jmap-maps-new')?.addEventListener('click', e => { e.currentTarget.blur(); openMapEditor(null); });
    document.getElementById('jmap-maps-edit')?.addEventListener('click', e => { e.currentTarget.blur(); const cur = selectedDraftMap(); if (cur) openMapEditor(cur); });
    document.getElementById('jmap-maps-load')?.addEventListener('click', e => { e.currentTarget.blur(); if (libraryImportInput) libraryImportInput.click(); });
    document.getElementById('jmap-maps-update')?.addEventListener('click', e => { e.currentTarget.blur(); if (selectedDraftMap() && libraryUpdateInput) libraryUpdateInput.click(); });
    document.getElementById('jmap-maps-save')?.addEventListener('click', e => { e.currentTarget.blur(); persistDraftMaps(); });
    document.getElementById('jmap-maps-del')?.addEventListener('click', e => { e.currentTarget.blur(); deleteSelectedDraftMap(); });
    document.getElementById('jmap-maps-use')?.addEventListener('click', e => { e.currentTarget.blur(); applySelectedMapToMinimap(); });

    document.getElementById('jmap-ed-close')?.addEventListener('click', closeMapEditor);
    document.getElementById('jmap-ed-cancel')?.addEventListener('click', closeMapEditor);
    document.getElementById('jmap-ed-save')?.addEventListener('click', e => { e.currentTarget.blur(); saveEditorToLibrary(); });
    editorModal?.addEventListener('click', e => {
      if (e.target === editorModal) closeMapEditor();
    });
    document.getElementById('jmap-ed-undo')?.addEventListener('click', e => { e.currentTarget.blur(); edUndo(); });
    document.getElementById('jmap-ed-center')?.addEventListener('click', e => { e.currentTarget.blur(); edCenterView(); });
    document.getElementById('jmap-ed-zup')?.addEventListener('click', e => {
      e.currentTarget.blur();
      if (!ed) return;
      ed.floor += 1;
      ed.selectedKey = '';
      edRefreshControls();
      drawEditorCanvas();
    });
    document.getElementById('jmap-ed-zdn')?.addEventListener('click', e => {
      e.currentTarget.blur();
      if (!ed) return;
      ed.floor -= 1;
      ed.selectedKey = '';
      edRefreshControls();
      drawEditorCanvas();
    });
    document.getElementById('jmap-ed-zone')?.addEventListener('change', e => {
      if (!ed) return;
      const zn = e.currentTarget.value;
      if (zn && ed.zones[zn]) {
        ed.activeZone = zn;
        ed.selectedKey = ed.zones[zn].startKey || Object.keys(ed.zones[zn].nodes)[0] || '';
        edRefreshControls();
        edCenterView();
      }
    });
    document.getElementById('jmap-ed-zadd')?.addEventListener('click', e => {
      e.currentTarget.blur();
      const row = document.getElementById('jmap-ed-newzone');
      const inp = document.getElementById('jmap-ed-newzone-in');
      if (row) {
        const show = row.classList.toggle('jmap-show');
        if (show && inp) { inp.value = ''; inp.focus(); }
      }
    });
    document.getElementById('jmap-ed-zcancel')?.addEventListener('click', () => {
      document.getElementById('jmap-ed-newzone')?.classList.remove('jmap-show');
    });
    const confirmEdNewZone = () => {
      if (!ed) return;
      const inp = document.getElementById('jmap-ed-newzone-in');
      const raw = inp ? inp.value.trim() : '';
      if (!raw) return;
      if (!ed.zones[raw]) {
        edPushUndo();
        ed.zones[raw] = { nodes: { '0,0,0': { e: [], up: false, dn: false } }, startKey: '0,0,0' };
      }
      ed.activeZone = raw;
      ed.floor = 0;
      ed.selectedKey = ed.zones[raw].startKey || '0,0,0';
      document.getElementById('jmap-ed-newzone')?.classList.remove('jmap-show');
      edRefreshControls();
      edCenterView();
    };
    document.getElementById('jmap-ed-zok')?.addEventListener('click', confirmEdNewZone);
    document.getElementById('jmap-ed-newzone-in')?.addEventListener('keydown', ev => {
      if (ev.key === 'Enter') { ev.preventDefault(); confirmEdNewZone(); }
    });
    document.getElementById('jmap-ed-zdel')?.addEventListener('click', e => {
      e.currentTarget.blur();
      if (!ed) return;
      const zKeys = Object.keys(ed.zones);
      if (zKeys.length <= 1) return;
      edPushUndo();
      delete ed.zones[ed.activeZone];
      ed.activeZone = Object.keys(ed.zones)[0];
      ed.selectedKey = edCurrentZone()?.startKey || '';
      edRefreshControls();
      edCenterView();
    });
    document.getElementById('jmap-ed-label')?.addEventListener('input', e => {
      if (!ed) return;
      const zObj = edCurrentZone();
      const nd = zObj && ed.selectedKey ? zObj.nodes[ed.selectedKey] : null;
      if (!nd) return;
      const val = e.currentTarget.value.trim();
      if (nd.travel) {
        if (val) nd.travelName = val;
        else delete nd.travelName;
      } else if (nd.item) {
        if (val) nd.itemName = val;
        else delete nd.itemName;
      }
    });
    editorModal?.querySelectorAll('.jmap-ed-tbtn[data-tool]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.currentTarget.blur();
        if (!ed) return;
        ed.tool = e.currentTarget.getAttribute('data-tool') || 'draw';
        edRefreshControls();
        drawEditorCanvas();
      });
    });

    const edCanvas = document.getElementById('jmap-ed-canvas');
    if (edCanvas) {
      let edPointerMode = null; // 'pan' | 'draw'
      let edPanStart = null;
      let edLastCellKey = '';
      edCanvas.addEventListener('contextmenu', e => e.preventDefault());
      edCanvas.addEventListener('wheel', e => {
        if (!ed) return;
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
        ed.zoom = Math.min(2.5, Math.max(0.5, ed.zoom * factor));
        drawEditorCanvas();
      }, { passive: false });
      edCanvas.addEventListener('pointerdown', e => {
        if (!ed) return;
        const r = edCanvas.getBoundingClientRect();
        const px = e.clientX - r.left;
        const py = e.clientY - r.top;

        if (e.button === 1 || e.shiftKey || ed.tool === 'pan') {
          edPointerMode = 'pan';
          edPanStart = { x: e.clientX, y: e.clientY, px: ed.panX, py: ed.panY };
          edCanvas.classList.add('is-panning');
          try { edCanvas.setPointerCapture(e.pointerId); } catch (_) {}
          return;
        }

        const cell = edCellAt(px, py);
        if (!cell) return;
        const zObj = edCurrentZone();
        if (!zObj) return;
        const clickedKey = `${cell.x},${cell.y},${ed.floor}`;

        if (e.button === 2) {
          if (cell.dist <= Math.max(12, cell.step * 0.34) && zObj.nodes[clickedKey]) {
            edPushUndo();
            edDeleteNode(zObj, clickedKey);
            edRefreshControls();
            drawEditorCanvas();
          } else {
            const edge = edEdgeAt(px, py);
            if (edge) {
              edPushUndo();
              edUnlink(zObj, edge.a, edge.b);
              edRefreshControls();
              drawEditorCanvas();
            }
          }
          return;
        }

        if (ed.tool === 'erase') {
          if (cell.dist <= Math.max(12, cell.step * 0.34) && zObj.nodes[clickedKey]) {
            edPushUndo();
            edDeleteNode(zObj, clickedKey);
            edRefreshControls();
            drawEditorCanvas();
          } else {
            const edge = edEdgeAt(px, py);
            if (edge) {
              edPushUndo();
              edUnlink(zObj, edge.a, edge.b);
              edRefreshControls();
              drawEditorCanvas();
            }
          }
          return;
        }

        if (ed.tool === 'draw' && cell.dist > Math.max(12, cell.step * 0.36)) {
          const edge = edEdgeAt(px, py);
          if (edge) {
            edPushUndo();
            edUnlink(zObj, edge.a, edge.b);
            edRefreshControls();
            drawEditorCanvas();
            return;
          }
        }

        edApplyCellTool(cell.x, cell.y);
        if (ed.tool === 'draw') {
          edPointerMode = 'draw';
          edLastCellKey = `${cell.x},${cell.y},${ed.floor}`;
          try { edCanvas.setPointerCapture(e.pointerId); } catch (_) {}
        }
      });
      edCanvas.addEventListener('pointermove', e => {
        if (!ed) return;
        const r = edCanvas.getBoundingClientRect();
        const px = e.clientX - r.left;
        const py = e.clientY - r.top;

        if (edPointerMode === 'pan' && edPanStart) {
          ed.panX = edPanStart.px + (e.clientX - edPanStart.x);
          ed.panY = edPanStart.py + (e.clientY - edPanStart.y);
          drawEditorCanvas();
          return;
        }

        const cell = edCellAt(px, py);
        if (cell) {
          ed.hoverCell = { x: cell.x, y: cell.y };
          const tip = document.getElementById('jmap-ed-hover');
          if (tip) tip.textContent = `(${cell.x}, ${cell.y}) · ${fmtFloor(ed.floor)}`;
        }

        if (edPointerMode === 'draw' && cell && cell.dist <= cell.step * 0.42) {
          const curK = `${cell.x},${cell.y},${ed.floor}`;
          if (curK !== edLastCellKey) {
            const zObj = edCurrentZone();
            const lastP = edParseKey(edLastCellKey);
            if (zObj && lastP.z === ed.floor && Math.abs(cell.x - lastP.x) <= 1 && Math.abs(cell.y - lastP.y) <= 1) {
              edEnsureNode(zObj, cell.x, cell.y, ed.floor);
              edLink(zObj, edLastCellKey, curK);
              edLastCellKey = curK;
              ed.selectedKey = curK;
              edRefreshControls();
            }
          }
        }
        drawEditorCanvas();
      });
      const endEdDrag = () => {
        edPointerMode = null;
        edPanStart = null;
        edLastCellKey = '';
        edCanvas.classList.remove('is-panning');
      };
      edCanvas.addEventListener('pointerup', endEdDrag);
      edCanvas.addEventListener('pointercancel', endEdDrag);
      edCanvas.addEventListener('pointerleave', () => {
        if (!ed) return;
        ed.hoverCell = null;
        drawEditorCanvas();
      });
    }
    document.getElementById('jmap-pgo')?.addEventListener('click', e => { e.currentTarget.blur(); readPosForm(); });

    ['jmap-px', 'jmap-py', 'jmap-pz'].forEach(id => {
      document.getElementById(id)?.addEventListener('keydown', ev => {
        if (ev.key === 'Enter') {
          ev.preventDefault();
          ev.stopPropagation();
          readPosForm();
        }
      });
    });

    document.getElementById('jmap-zin')?.addEventListener('click', e => { e.currentTarget.blur(); zoomBy(ZOOM_STEP); });
    document.getElementById('jmap-zout')?.addEventListener('click', e => { e.currentTarget.blur(); zoomBy(1 / ZOOM_STEP); });
    document.getElementById('jmap-zlabel')?.addEventListener('click', e => { e.currentTarget.blur(); resetView(); });
    document.getElementById('jmap-zone-select')?.addEventListener('change', e => {
      const chosen = e.currentTarget.value || questMap.activeZone;
      switchToZone(chosen);
      renderAll();
      drawMini();
    });

    const mwrap = mini && mini.querySelector('.jmap-mwrap');
    if (mwrap) {
      mwrap.addEventListener('wheel', e => {
        e.preventDefault();
        zoomBy(e.deltaY < 0 ? ZOOM_STEP : 1 / ZOOM_STEP);
      }, { passive: false });
    }

    makeDrag(hud.querySelector('[data-jdrag]'), hud, STORAGE_KEYS.hudPos);
    makeDrag(mini.querySelector('[data-jdrag]'), mini, STORAGE_KEYS.miniPos);

    // Pan + tooltip ao passar o mouse + clique para corrigir posição
    let drag = null;
    let dragMoved = false;
    if (canvas) {
      canvas.addEventListener('pointerdown', e => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        drag = { x: e.clientX, y: e.clientY, px: panX, py: panY };
        dragMoved = false;
        try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
      });

      canvas.addEventListener('pointermove', e => {
        if (drag) {
          const dx = e.clientX - drag.x;
          const dy = e.clientY - drag.y;
          if (!dragMoved) {
            if (Math.abs(dx) + Math.abs(dy) < 4) return;
            dragMoved = true;
            mini.classList.add('jmap-panning');
          }
          panX = drag.px + dx;
          panY = drag.py + dy;
          drawMini();
          if (hoverTip) hoverTip.classList.remove('jmap-show');
          return;
        }

        if (hoverTip && renderedNodes.length) {
          const r = canvas.getBoundingClientRect();
          const mx = e.clientX - r.left;
          const my = e.clientY - r.top;
          let best = null;
          let bestD = 12;
          for (let i = 0; i < renderedNodes.length; i++) {
            const rn = renderedNodes[i];
            const dd = Math.hypot(rn.sx - mx, rn.sy - my);
            if (dd < bestD) {
              bestD = dd;
              best = rn;
            }
          }
          if (best) {
            const exitsCount = best.node?.e ? best.node.e.length + (best.node.up ? 1 : 0) + (best.node.dn ? 1 : 0) : null;
            const exitTxt = exitsCount !== null ? ` · ${exitsCount} ${t(exitsCount === 1 ? 'saída' : 'saídas', exitsCount === 1 ? 'exit' : 'exits')}` : '';
            const stairParts = [];
            if (best.node?.up) stairParts.push(`▲ ${t('subir', 'up')}`);
            if (best.node?.dn) stairParts.push(`▼ ${t('descer', 'down')}`);
            const stairTxt = stairParts.length ? ` · ${stairParts.join(' / ')}` : '';
            const travelTxt = best.node?.travel ? ` · ✈${best.node.travelName ? ` ${best.node.travelName}` : ` ${t('Caminho', 'Travel')}`}` : '';
            const itemIcon = best.node?.itemUsed ? '✅' : '🔶';
            const itemTxt = best.node?.item ? ` · ${itemIcon}${best.node.itemName ? ` ${best.node.itemName}` : ''}` : '';
            hoverTip.textContent = `(${best.x}, ${best.y}) ${fmtFloor(best.z)}${exitTxt}${stairTxt}${travelTxt}${itemTxt}`;
            hoverTip.classList.add('jmap-show');
          } else {
            hoverTip.classList.remove('jmap-show');
          }
        }
      });

      canvas.addEventListener('pointerleave', () => {
        if (hoverTip) hoverTip.classList.remove('jmap-show');
      });

      const endDrag = () => {
        if (!drag) return;
        drag = null;
        mini.classList.remove('jmap-panning');
        setTimeout(() => { dragMoved = false; }, 0);
      };
      canvas.addEventListener('pointerup', endDrag);
      canvas.addEventListener('pointercancel', endDrag);

      canvas.addEventListener('dblclick', () => {
        if (picking) return;
        panX = 0;
        panY = 0;
        drawMini();
      });

      canvas.addEventListener('click', e => {
        if (!picking || !miniXf || dragMoved) return;
        const r = canvas.getBoundingClientRect();
        const px = e.clientX - r.left;
        const py = e.clientY - r.top;
        const cz = pos().z;
        let best = null;
        let bestD = 14;
        for (let i = 0; i < state.path.length; i++) {
          const q = state.path[i];
          if (q.z !== cz) continue;
          const qx = miniXf.ox + (q.x - miniXf.minx) * miniXf.s;
          const qy = miniXf.oy + (q.y - miniXf.miny) * miniXf.s;
          const dd = Math.hypot(qx - px, qy - py);
          if (dd < bestD) {
            bestD = dd;
            best = q;
          }
        }
        if (best) {
          correctPos(best.x, best.y, best.z);
          return;
        }
        const gx = Math.round((px - miniXf.ox) / miniXf.s + miniXf.minx);
        const gy = Math.round((py - miniXf.oy) / miniXf.s + miniXf.miny);
        correctPos(gx, gy, cz);
      });
    }

    // Teclado global quando captura estiver ligada (nunca dentro de inputs/selects/editáveis)
    activeKeydownListener = e => {
      const editorOpen = Boolean(editorModal && editorModal.classList.contains('jmap-show') && ed);
      const modalOpen = Boolean(mapsModal && mapsModal.classList.contains('jmap-show'));
      const k = String(e.key || '').toLowerCase();
      if (editorOpen) {
        if (k === 'escape') {
          e.preventDefault();
          closeMapEditor();
          return;
        }
        const tgt = e.target;
        if (tgt && tgt.matches && tgt.matches('input,textarea,select,[contenteditable="true"],[contenteditable=""]')) return;
        const code = e.code || '';
        if ((e.ctrlKey || e.metaKey) && !e.altKey && k === 'z') {
          e.preventDefault();
          edUndo();
          return;
        }
        if (k === 'delete' || k === 'backspace') {
          const zObj = edCurrentZone();
          if (zObj && ed.selectedKey && zObj.nodes[ed.selectedKey]) {
            e.preventDefault();
            edPushUndo();
            edDeleteNode(zObj, ed.selectedKey);
            edRefreshControls();
            drawEditorCanvas();
          }
          return;
        }
        if (k === 'r' || k === 'pageup') {
          e.preventDefault();
          ed.floor += 1;
          ed.selectedKey = '';
          edRefreshControls();
          drawEditorCanvas();
          return;
        }
        if (k === 'f' || k === 'pagedown') {
          e.preventDefault();
          ed.floor -= 1;
          ed.selectedKey = '';
          edRefreshControls();
          drawEditorCanvas();
          return;
        }
        if (code === 'Digit0') {
          e.preventDefault();
          edCenterView();
          return;
        }
        const edDir = KEYMAP[k] || NUMPAD[code];
        if (edDir) {
          e.preventDefault();
          edStepDraw(edDir);
        }
        return;
      }
      if (modalOpen) {
        if (k === 'escape') {
          e.preventDefault();
          closeMapsModal();
        }
        return;
      }
      if (!enabled || e.defaultPrevented) return;
      const tgt = e.target;
      if (tgt && tgt.matches && tgt.matches('input,textarea,select,[contenteditable="true"],[contenteditable=""]')) return;

      const code = e.code || '';

      if ((e.ctrlKey || e.metaKey) && !e.altKey && k === 'z') {
        e.preventDefault();
        undoLast();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (k === 'escape') {
        e.preventDefault();
        if (locator && locator.active) { cancelLocator(); return; }
        if (picking) { setPick(false); return; }
        if (itemPick) { cancelItemPick(t('Seleção de item cancelada', 'Item selection cancelled')); return; }
        setEnabled(false, true);
        return;
      }

      if (itemPick && /^Digit[1-9]$/.test(code)) {
        e.preventDefault();
        pickItem(parseInt(code.charAt(5), 10) - 1);
        return;
      }

      if (k === 'pageup' || k === 'r' || code === 'NumpadAdd') { e.preventDefault(); doFloor(1, !!e.shiftKey); return; }
      if (k === 'pagedown' || k === 'f' || code === 'NumpadSubtract' || code === 'NumpadEnter') { e.preventDefault(); doFloor(-1, !!e.shiftKey); return; }
      if (k === ' ' || code === 'Space') { e.preventDefault(); spaceItem(); return; }
      if (code === 'Numpad5') { e.preventDefault(); showPos(); return; }
      if (k === '+' || k === '=') { e.preventDefault(); zoomBy(ZOOM_STEP); return; }
      if (k === '-' || k === '_') { e.preventDefault(); zoomBy(1 / ZOOM_STEP); return; }
      if (code === 'Digit0') { e.preventDefault(); resetView(); showToast(t('Mapa centralizado · zoom 100%', 'Map centered · zoom 100%')); return; }

      const dir = KEYMAP[k] || NUMPAD[code];
      if (dir) {
        e.preventDefault();
        doMove(dir, !!e.shiftKey);
      }
    };
    window.addEventListener('keydown', activeKeydownListener, true);

    // Cliques diretos na bússola ou botão Usar item do jogo
    activeDocClickListener = e => {
      if (moving || synthClick) return;
      const tgt = e.target;
      if (!tgt || !tgt.closest) return;

      const travelClickEl = tgt.closest('[id$="btnUse"], [id*="btnTravel"], [id*="btnAspect"], [id*="btnFeature"], [id*="btnGoTo"], a[href], input[type="image"], button');
      if (travelClickEl && compass && travelClickEl.closest('#ppm-content, #ctl00_cphLeftColumn') && !travelClickEl.closest('#ctl00_cphRightColumn')) {
        if (isTravelButton(travelClickEl)) {
          const nCur = nodeAt(pos(), true);
          const lbl = travelRowLabel(travelClickEl.closest('tr, li, p, div.item'), travelClickEl);
          nCur.travel = true;
          nCur.travelName = lbl;
          saveState();
          savePendingTravel({ fromZone: questMap.activeZone, name: lbl, ts: Date.now() });
          renderAll();
          return;
        }
      }

      const useBtnEl = tgt.closest('[id$="btnUse"]');
      if (useBtnEl && compass && useBtnEl.closest('#ppm-content, #ctl00_cphLeftColumn')) {
        const lbl = itemLabel(useBtnEl);
        markItemOnCurrentNode(lbl, true);
        savePendingItemUse({ key: nodeKey(pos()), zone: questMap.activeZone, name: lbl, ts: Date.now() }, useBtnEl);
        return;
      }

      const svgEl = tgt.closest('.fe-move');
      if (svgEl) {
        const sk = svgKeyOfId(svgEl.id);
        if (sk === 'UP' || sk === 'DOWN') {
          e.preventDefault();
          e.stopPropagation();
          doFloor(sk === 'UP' ? 1 : -1, !!e.shiftKey);
        } else if (sk && DIRS[sk]) {
          if (locator && locator.active) {
            setPendingLocatorDelta(DIRS[sk].dx, DIRS[sk].dy, 0, svgEl);
          } else {
            savePendingMove({ kind: 'm', dir: sk, zone: questMap.activeZone, ts: Date.now() }, svgEl);
          }
        }
        return;
      }

      const a = tgt.closest('a[id*="btnMove"], input[id*="btnMove"], area[id*="btnMove"], button[id*="btnMove"]');
      if (!a) return;
      const floorDelta = /btnMoveUp$/.test(a.id) ? 1 : /btnMoveDown$/.test(a.id) ? -1 : 0;
      if (floorDelta) {
        e.preventDefault();
        e.stopPropagation();
        doFloor(floorDelta, !!e.shiftKey);
        return;
      }

      let dir = null;
      const j = (a.id || '').indexOf('btnMove');
      if (j >= 0) {
        const suffix = a.id.slice(j);
        for (const key in DIRS) {
          if (DIRS[key].btn === suffix) {
            dir = key;
            break;
          }
        }
      }
      if (!dir) return;

      if (ajaxMode && !e.shiftKey && canAjax(a)) {
        e.preventDefault();
        e.stopPropagation();
        ajaxMove(a, () => {
          recordDirection(dir);
          flash(findBtn(DIRS[dir].btn), 'ok');
          bigArrow(dir);
        });
      } else {
        if (locator && locator.active) {
          setPendingLocatorDelta(DIRS[dir].dx, DIRS[dir].dy, 0, a);
        } else {
          savePendingMove({ kind: 'm', dir, zone: questMap.activeZone, ts: Date.now() }, a);
        }
      }
    };
    document.addEventListener('click', activeDocClickListener, true);

    activeResizeListener = () => { drawMini(); };
    window.addEventListener('resize', activeResizeListener);
  }

  /* ---------------- Ciclo de Vida Popmundo Utils ---------------- */
  function desmontar() {
    mountToken += 1;
    moving = false;
    synthClick = false;
    picking = false;
    clearTimeout(itemRecheckTimer);
    itemRecheckTimer = null;
    clearTimeout(toastTimer);
    toastTimer = null;
    clearTimeout(compassDebounceTimer);
    compassDebounceTimer = null;
    if (itemPick && itemPick.timer) {
      clearTimeout(itemPick.timer);
    }
    itemPick = null;
    locator = null;
    if (compassObserver) {
      try { compassObserver.disconnect(); } catch (_) {}
      compassObserver = null;
    }
    if (activeKeydownListener) {
      window.removeEventListener('keydown', activeKeydownListener, true);
      activeKeydownListener = null;
    }
    if (activeDocClickListener) {
      document.removeEventListener('click', activeDocClickListener, true);
      activeDocClickListener = null;
    }
    if (activeResizeListener) {
      window.removeEventListener('resize', activeResizeListener);
      activeResizeListener = null;
    }
    while (dragCleanups.length) {
      const fn = dragCleanups.pop();
      try { fn(); } catch (_) {}
    }
    [hud, mini, mapsModal, editorModal, toast, progress, importInput, libraryImportInput, libraryUpdateInput, arrow].forEach(el => {
      if (el && el.parentNode) {
        try { el.parentNode.removeChild(el); } catch (_) {}
      }
    });
    hud = null;
    mini = null;
    mapsModal = null;
    editorModal = null;
    ed = null;
    toast = null;
    strip = null;
    hist = null;
    lglyph = null;
    ldir = null;
    lsub = null;
    stepsEl = null;
    hfloorEl = null;
    mfloorEl = null;
    mstepsEl = null;
    canvas = null;
    youDot = null;
    progress = null;
    hoverTip = null;
    compass = null;
    arrow = null;
    btnCache = null;
    importInput = null;
    libraryImportInput = null;
    libraryUpdateInput = null;
    onFecharCallback = null;
    onToggleIdiomaCallback = null;
    instanciaAtiva = null;
  }

  function montar(opcoes = {}) {
    if (instanciaAtiva) {
      desmontar();
    }
    if (!document.body && !document.documentElement) return null;
    mountToken += 1;
    const myToken = mountToken;
    onFecharCallback = typeof opcoes.onFechar === 'function' ? opcoes.onFechar : null;
    onToggleIdiomaCallback = typeof opcoes.onAlternarIdioma === 'function' ? opcoes.onAlternarIdioma : null;
    if (typeof opcoes.minimizarPrincipal === 'function') {
      try { opcoes.minimizarPrincipal(); } catch (_) {}
    }

    enabled = storeGet(STORAGE_KEYS.enabled, true) !== false;
    ajaxMode = storeGet(STORAGE_KEYS.ajaxMode, false) === true;
    hudMinimized = Boolean(storeGet(STORAGE_KEYS.hudMin, false));
    miniMinimized = Boolean(storeGet(STORAGE_KEYS.miniMin, false));
    const savedZ = parseFloat(storeGet(STORAGE_KEYS.zoom, 1));
    zoom = Number.isFinite(savedZ) && savedZ >= ZOOM_MIN && savedZ <= ZOOM_MAX ? savedZ : 1;
    panX = 0;
    panY = 0;

    injectResources();
    migrateDefaultMapToLibrary();
    syncActiveCharacter(document);
    loadState(activeChar.id);
    loadLocator(activeChar.id);
    buildUI();
    wire();
    consumePendingTravel(document);
    syncZoneFromDoc(document);
    if (locator && locator.active && locator.pendingDelta) {
      const pd = locator.pendingDelta;
      advanceLocator(pd.dx || 0, pd.dy || 0, pd.dz || 0);
    } else {
      consumePendingMove(document);
    }
    consumePendingItemUse(document);
    maybeTriggerPendingAutoLocate();
    scanExits();
    applyTexts();
    updateZoomLabel();
    watchCompass(myToken);

    const controlador = {
      desmontar() {
        desmontar();
      }
    };
    instanciaAtiva = controlador;
    return controlador;
  }

  function setIdioma() {
    if (document.getElementById(HUD_ID)) {
      applyTexts();
    }
  }

  return {
    id: 'char-joystick-mapas',
    get nome() {
      return tUtils('Char - Joystick de Mapas', 'Char - Map Joystick');
    },
    get descricao() {
      return tUtils(
        'Joystick e minimapa para aventuras e quests com teclado, D-pad, áreas múltiplas, autolocalização e progresso por personagem.',
        'Adventure and quest joystick and minimap with keyboard/D-pad controls, multiple areas, auto-locator, and per-character progress.'
      );
    },
    corDestaque: '#38bdf8',
    setIdioma,
    montar,
    desmontar
  };
}
