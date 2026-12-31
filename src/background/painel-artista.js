import { lerModoVisualModulo } from '../core/storage.js';
import { tUtils, fmtUtils, localeUtils } from '../core/i18n.js';

// =========================================================================
// MÓDULO ISOLADO 11: Painel do Artista (oculto na caixa de seleção;
// ativo apenas na página inicial do artista quando o visual "Adaptada" está selecionado)
// =========================================================================
export const ModuloPainelArtista = (() => {
    const HOST_ID = 'pm-artist-dashboard-host';
    const SUMMARY_GRID_ID = 'pm-artist-summary-cards';
    const SUMMARY_STYLE_ID = 'pm-artist-summary-styles';
    const MEMBERS_WRAP_ID = 'pm-artist-members-grid';
    const STORAGE_KEY_MEMBERS_LAYOUT = 'pm_artist_members_layout_v1';
    const CACHE_PREFIX = 'pm_artist_dash_cache:';
    const SNAPSHOT_PREFIX = 'pm_artist_dash_snapshot:';
    const CACHE_TTL_MS = 20 * 60 * 1000;
    const RECORDS_LIMIT = 4;

    const SHARED_QUEUE_KEY = '__ppmUtilsFetchQueue_v1__';
    const SAFE_DELAY_MS = 1500;
    const JITTER_MAX_MS = 500;

    const ARTIST_OVERVIEW_PATH_RE = /\/World\/Popmundo\.aspx\/Artist(?:\/\d+)?\/?$/i;

    let currentActiveAbort = null;
    let currentTabAbort = null;
    let currentLogisticsAbort = null;
    let currentBandAbort = null;

    // ---------------------------------------------------------------------
    // Ícones SVG inline (monocromáticos, estilo Lucide 12-14px)
    // ---------------------------------------------------------------------
    const ICONS = {
        chevronRight: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>',
        chevronDown: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>',
        chart: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/></svg>',
        trending: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/></svg>',
        calendar: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="4" rx="2"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/></svg>',
        building: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"/><path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2"/><path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2"/><path d="M10 6h4"/><path d="M10 10h4"/><path d="M10 14h4"/><path d="M10 18h4"/></svg>',
        disc: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="2"/></svg>',
        album: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2"/><polyline points="11 3 11 11 14 8 17 11 17 3"/></svg>',
        truck: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/></svg>',
        users: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
        refresh: '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/></svg>',
        trophy: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>',
        wallet: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/></svg>',
        compassBus: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6v6"/><path d="M15 6v6"/><path d="M2 12h19.6"/><path d="M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3"/><circle cx="7" cy="18" r="2"/><path d="M9 18h5"/><circle cx="16" cy="18" r="2"/></svg>',
        flame: '<svg viewBox="0 0 24 24" width="13" height="13" fill="rgba(250, 204, 21, 0.28)" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>',
        flag: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>',
        cityHall: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"/><path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2"/><path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2"/><path d="M10 6h4"/><path d="M10 10h4"/><path d="M10 14h4"/><path d="M10 18h4"/></svg>'
    };

    // ---------------------------------------------------------------------
    // Utilidades gerais e DOM
    // ---------------------------------------------------------------------
    function lerModoVisual() {
        return lerModoVisualModulo('painel-artista');
    }

    function estaNaPaginaInicialArtista() {
        return ARTIST_OVERVIEW_PATH_RE.test(window.location.pathname || '');
    }

    function sleep(ms) {
        return new Promise((resolve) => window.setTimeout(resolve, ms));
    }

    function el(tag, attrs = {}, children = []) {
        const node = document.createElement(tag);
        for (const [key, value] of Object.entries(attrs)) {
            if (value === undefined || value === null) continue;
            if (key === 'className') node.className = value;
            else if (key === 'text') node.textContent = value;
            else if (key === 'html') node.innerHTML = value;
            else if (key === 'style' && typeof value === 'object') Object.assign(node.style, value);
            else if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2).toLowerCase(), value);
            else if (key === 'disabled' || key === 'checked') node[key] = Boolean(value);
            else node.setAttribute(key, String(value));
        }
        for (const child of Array.isArray(children) ? children : [children]) {
            if (child === null || child === undefined || child === false) continue;
            node.appendChild(typeof child === 'string' || typeof child === 'number' ? document.createTextNode(String(child)) : child);
        }
        return node;
    }

    function qs(selector, root = document) {
        return root ? root.querySelector(selector) : null;
    }

    function qsa(selector, root = document) {
        return root ? Array.from(root.querySelectorAll(selector)) : [];
    }

    function textOf(node) {
        return (node?.textContent ?? '').trim();
    }

    function ownText(node) {
        if (!node) return '';
        return Array.from(node.childNodes)
            .filter((c) => c.nodeType === Node.TEXT_NODE)
            .map((c) => c.textContent ?? '')
            .join('')
            .trim();
    }

    function digitsOf(value) {
        return parseInt(String(value || '').replace(/\D/g, ''), 10) || 0;
    }

    function trailingId(href) {
        const m = String(href || '').match(/(\d+)\/?$/);
        return m ? parseInt(m[1], 10) : null;
    }

    function gameUrl(path) {
        return `${window.location.origin}/World/Popmundo.aspx/${path}`;
    }

    function pad2(n) {
        return String(n).padStart(2, '0');
    }

    function formatDate(date) {
        if (!(date instanceof Date) || Number.isNaN(date.getTime())) return '-';
        return `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}/${date.getFullYear()}`;
    }

    function formatDateTime(date) {
        if (!(date instanceof Date) || Number.isNaN(date.getTime())) return '-';
        return `${formatDate(date)} ${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
    }

    function parseGameDate(day, time = '00:00') {
        const m = String(day || '').trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
        if (!m) return null;
        const [, d, mo, y] = m;
        const [hh = '0', mm = '0'] = String(time || '00:00').trim().split(':');
        const date = new Date(Number(y), Number(mo) - 1, Number(d), Number(hh) || 0, Number(mm) || 0);
        return Number.isNaN(date.getTime()) ? null : date;
    }

    function parseDateInput(value) {
        const m = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
        return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
    }

    function startOfDay(date) {
        return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
    }

    function inDayRange(date, from, to) {
        const day = startOfDay(date);
        return (!from || day >= from.getTime()) && (!to || day <= to.getTime());
    }

    function formatMoney(value) {
        if (value === null || value === undefined || Number.isNaN(value)) return '-';
        return `${value.toLocaleString(localeUtils(), { minimumFractionDigits: 2, maximumFractionDigits: 2 })} M$`;
    }

    function average(values) {
        return values.length ? values.reduce((sum, v) => sum + v, 0) / values.length : 0;
    }

    function isDarkSkin() {
        const link = qs('link[rel="stylesheet"][href*="Theme"][href*="css"]:not([href*="jquery"])', document);
        return (link?.getAttribute('href') || '').toLowerCase().includes('dark');
    }

    // ---------------------------------------------------------------------
    // Fila de requisições compartilhada (TimedFetch com cooldown 1,5-2,0s)
    // ---------------------------------------------------------------------
    function getSharedFetchState() {
        const page = (typeof unsafeWindow !== 'undefined' ? unsafeWindow : window);
        let existing = page[SHARED_QUEUE_KEY];
        if (existing) {
            if (existing.delay < SAFE_DELAY_MS) existing.delay = SAFE_DELAY_MS;
            return existing;
        }
        const state = { delay: SAFE_DELAY_MS, lastCall: 0, queue: Promise.resolve(), cache: new Map() };
        try {
            Object.defineProperty(page, SHARED_QUEUE_KEY, { value: state, configurable: true });
        } catch (_) {
            page[SHARED_QUEUE_KEY] = state;
        }
        return state;
    }

    function isLoginHtml(url, html) {
        if (/\/(?:Login|Default)\.aspx/i.test(String(url || ''))) return true;
        return /id="[^"]*btnLogin"|name="[^"]*txtUsername"/i.test(String(html || ''));
    }

    function timedFetchText(url, options = {}, useCache = true) {
        const state = getSharedFetchState();
        const key = `${(options.method || 'GET').toUpperCase()}:${url}`;
        const cached = useCache ? state.cache.get(key) : undefined;
        if (cached !== undefined) return Promise.resolve(cached);

        const run = async () => {
            if (options.signal?.aborted) throw new DOMException(tUtils('Requisição cancelada', 'Request aborted'), 'AbortError');
            const cachedNow = useCache ? state.cache.get(key) : undefined;
            if (cachedNow !== undefined) return cachedNow;

            const jitter = Math.floor(Math.random() * JITTER_MAX_MS);
            const wait = state.delay + jitter - (Date.now() - state.lastCall);
            if (wait > 0) await sleep(wait);
            if (options.signal?.aborted) throw new DOMException(tUtils('Requisição cancelada', 'Request aborted'), 'AbortError');

            try {
                const response = await fetch(url, options);
                if (response.status === 429 || response.status === 503) {
                    state.lastCall = Date.now() + 2500;
                    throw new Error(fmtUtils('Servidor ocupado ({status}). Aguarde alguns segundos e tente novamente.', 'Server busy ({status}). Wait a few seconds and try again.', { status: response.status }));
                }
                if (!response.ok) throw new Error(fmtUtils('Erro HTTP: {status}', 'HTTP Error: {status}', { status: response.status }));
                const text = await response.text();
                if (isLoginHtml(response.url || url, text)) {
                    throw new Error(tUtils('Sessão expirada no Popmundo. Recarregue a página e faça login novamente.', 'Popmundo session expired. Reload the page and log in again.'));
                }
                if (useCache) state.cache.set(key, text);
                return text;
            } finally {
                state.lastCall = Math.max(state.lastCall, Date.now());
            }
        };

        const result = state.queue.then(run, run);
        state.queue = result.catch(() => undefined);
        return result;
    }

    function clearTimedFetchCache(url) {
        const state = getSharedFetchState();
        state.cache.delete(`GET:${url}`);
    }

    async function fetchDocument(url, options = {}) {
        const html = await timedFetchText(url, options, true);
        return new DOMParser().parseFromString(html, 'text/html');
    }

    // ---------------------------------------------------------------------
    // Cache persistente com validade de 20 minutos
    // ---------------------------------------------------------------------
    function readCache(key, revive) {
        try {
            const raw = window.localStorage.getItem(`${CACHE_PREFIX}${key}`);
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            if (!parsed || typeof parsed.savedAt !== 'number' || Date.now() - parsed.savedAt > CACHE_TTL_MS) {
                window.localStorage.removeItem(`${CACHE_PREFIX}${key}`);
                return null;
            }
            return { savedAt: parsed.savedAt, data: revive ? revive(parsed.data) : parsed.data };
        } catch (_) {
            return null;
        }
    }

    function writeCache(key, data) {
        const savedAt = Date.now();
        try {
            window.localStorage.setItem(`${CACHE_PREFIX}${key}`, JSON.stringify({ savedAt, data }));
        } catch (_) {
            // Ignora cota de storage
        }
        return savedAt;
    }

    function clearCacheKey(key) {
        try {
            window.localStorage.removeItem(`${CACHE_PREFIX}${key}`);
        } catch (_) {
            // Ignora erro
        }
    }

    function formatCacheAge(savedAt) {
        if (!savedAt) return null;
        const mins = Math.floor((Date.now() - savedAt) / 60000);
        if (mins <= 0) return tUtils('Cache: agora', 'Cache: just now');
        if (mins === 1) return tUtils('Cache: há 1 min', 'Cache: 1 min ago');
        return fmtUtils('Cache: há {m} min', 'Cache: {m} min ago', { m: mins });
    }

    // ---------------------------------------------------------------------
    // Parsers das páginas do artista
    // ---------------------------------------------------------------------
    function getArtistId(root = document, pathname = window.location.pathname) {
        const fromPage = textOf(qs('.entityLogo .idHolder', root));
        if (fromPage) return fromPage;
        const fromPath = pathname.match(/\/Artist(?:\/[A-Za-z]+)?\/(\d+)/i)?.[1];
        if (fromPath) return fromPath;
        const popHref = qs("a[href*='/World/Popmundo.aspx/Artist/Popularity/']", root)?.getAttribute('href');
        return popHref?.match(/\/Popularity\/(\d+)/i)?.[1] ?? null;
    }

    function resolveSubpageUrl(artistId, routeHints, textPatterns, fallbackRoute) {
        const menuLinks = qsa('#ppm-sidemenu a[href*="/Artist/"], #ctl00_cphRightColumn a[href*="/Artist/"], .sidemenu a[href*="/Artist/"], .menu a[href*="/Artist/"]', document);
        const byRoute = menuLinks.find((a) => routeHints.some((h) => a.href.toLowerCase().includes(h.toLowerCase())));
        if (byRoute?.href) return byRoute.href;
        const byText = menuLinks.find((a) => textPatterns.some((re) => re.test(textOf(a))));
        if (byText?.href) return byText.href;
        return gameUrl(`Artist/${fallbackRoute}/${artistId}`);
    }

    function dataRows(selector, root) {
        const table = qs(selector, root);
        if (!table) return [];
        return qsa('tr', table).filter((tr) => qsa(':scope > td', tr).length > 0);
    }

    function scriptArgs(scope, fn) {
        if (!scope) return null;
        const source = qsa('script', scope).map((s) => s.textContent ?? '').join('\n') || scope.textContent || '';
        const match = new RegExp(`${fn}\\(([^)]*)\\)`).exec(source);
        if (!match?.[1]) return null;
        return match[1].split(',').map((p) => p.trim()).filter((p) => /^-?\d+$/.test(p)).map(Number);
    }

    function parseStarCount(scope) {
        const args = scriptArgs(scope, 'drawStarCount');
        if (!args || args.length < 3) return null;
        const [full = 0, half = 0, empty = 0] = args;
        return { stars: full + half / 2, max: full + half + empty };
    }

    function parseProgressValue(scope) {
        const args = scriptArgs(scope, 'drawProgressBar');
        return args && args.length > 0 ? args[0] : null;
    }

    function parseMoneyValue(raw) {
        const match = /(-?\d[\d.,\s\u00a0]*)\s*M\$/i.exec(String(raw || ''));
        if (!match?.[1]) return null;
        const cleaned = match[1].replace(/[\s\u00a0]/g, '');
        const decimal = /[.,](\d{2})$/.exec(cleaned);
        const whole = (decimal ? cleaned.slice(0, -3) : cleaned).replace(/[.,]/g, '');
        const value = Number(decimal ? `${whole}.${decimal[1]}` : whole);
        return Number.isFinite(value) ? value : null;
    }

    function parseScoring(scope) {
        if (!scope) return null;
        const link = qsa('a[title]', scope).find((a) => /^\d+\/\d+$/.test((a.getAttribute('title') || '').trim()));
        if (!link) return null;
        const rank = parseInt((link.getAttribute('title') || '').split('/')[0], 10);
        return Number.isNaN(rank) ? null : { label: textOf(link), rank };
    }

    function sortkey(scope, selector) {
        return parseInt(textOf(qs(selector, scope)), 10);
    }

    function parsePopularity(doc) {
        const stats = [];
        for (const row of qsa('#tablefame tbody tr', doc)) {
            const city = textOf(qs('td:nth-child(1) a', row));
            const popularity = sortkey(row, 'td:nth-child(2) .sortkey') - 1;
            const fame = sortkey(row, 'td:nth-child(3) .sortkey');
            if (city && !Number.isNaN(popularity) && !Number.isNaN(fame)) {
                stats.push({ city, popularity, fame });
            }
        }
        return stats;
    }

    function parseMarketSegments(doc) {
        const segments = [];
        for (const row of qsa('#tablemarketsegments tbody tr', doc)) {
            const segmentation = textOf(qs('td:nth-child(1)', row));
            const value = sortkey(row, 'td:nth-child(2) .sortkey');
            if (segmentation && !Number.isNaN(value)) segments.push({ segmentation, value });
        }
        return segments;
    }

    function parseCityVisits(doc) {
        const list = [];
        for (const row of dataRows('#tablecities', doc)) {
            const cells = qsa(':scope > td', row);
            const link = qs("a[href*='/City/']", cells[0]);
            const id = trailingId(link?.getAttribute('href'));
            const city = textOf(link);
            if (!id || !city) continue;
            const dateMatch = textOf(cells[1]).match(/(\d{1,2}\/\d{1,2}\/\d{4})/);
            const lastVisit = dateMatch ? parseGameDate(dateMatch[1]) : null;
            list.push({ id, city, lastVisit, visits: digitsOf(textOf(cells[2])), tickets: digitsOf(textOf(cells[3])) });
        }
        return list;
    }

    function parseUpcomingShows(doc) {
        const shows = [];
        for (const row of qsa('#tableupcoming tbody tr', doc)) {
            const rawDate = ownText(qs('td:nth-child(1)', row)) || textOf(qs('td:nth-child(1)', row));
            const [day = '', time = '00:00'] = rawDate.split(/,\s*/);
            const date = parseGameDate(day, time);
            const cityLinks = qsa('td:nth-child(2) a', row);
            const city = textOf(cityLinks[cityLinks.length - 1]);
            const salesText = textOf(qs('td:nth-child(3)', row));
            const hasDigits = /\d/.test(salesText);
            const sales = digitsOf(salesText);
            const links = qsa('a', row);
            const id = trailingId(links[links.length - 1]?.getAttribute('href'));
            const isStadium = qsa('td:nth-child(4) img', row).some((img) => {
                const imgId = img.getAttribute('id') || '';
                const src = img.getAttribute('src') || '';
                return imgId.endsWith('imgStadium') || /stadium/i.test(src);
            });
            if (date && id && hasDigits) shows.push({ id, date, city, sales, isStadium });
        }
        return shows;
    }

    function parseRecordLinks(doc, kind, limit = RECORDS_LIMIT) {
        const table = kind === 'single' ? '#tablesingles' : '#tablealbums';
        return qsa(`${table} tbody tr`, doc)
            .slice(0, limit)
            .map((row) => qs('a', row)?.getAttribute('href') || null)
            .filter(Boolean);
    }

    function parseRecord(doc) {
        const cover = qs('.RecordCover', doc) ?? qs('.RecordCoverEmpty', doc);
        const table = cover?.nextElementSibling;
        const rows = table && table.tagName === 'TABLE' ? qsa('tbody tr', table) : [];
        const cell = (idx) => textOf(qsa('td', rows[idx])[1]);
        const stockRow = rows.find((tr) => /\b(?:estoque|stock)\b/i.test(textOf(qs('td:nth-child(1)', tr))));
        const stockText = stockRow ? textOf(qs('td:nth-child(2)', stockRow)) : cell(7);
        const title = cell(0) || textOf(qs('.ppm-content h1, h1', doc));
        const unitsNode = qs("a[id$='_lnkUnitsSold']", doc);
        const firstSale = qs('#tablerecentsales tbody tr', doc);
        let lastSell = 0;
        let lastSellDate = null;
        if (firstSale) {
            const cells = qsa('td', firstSale);
            lastSell = digitsOf(textOf(cells[1]));
            lastSellDate = parseGameDate(ownText(cells[0]));
        }
        return { title, sells: digitsOf(textOf(unitsNode)), stock: digitsOf(stockText), lastSell, lastSellDate };
    }

    function parseRecordsInProgress(doc) {
        const list = [];
        for (const anchor of qsa('a[id*="repNewRecords"][id$="_lnkName"]', doc)) {
            const id = trailingId(anchor.getAttribute('href'));
            const name = textOf(anchor);
            if (!id || !name) continue;
            const row = anchor.closest('tr');
            const next1 = row?.nextElementSibling;
            const next2 = next1?.nextElementSibling;
            const box = anchor.closest('.box');
            list.push({
                id,
                name,
                type: next1 ? textOf(qsa('td', next1)[1]) : '',
                release: next2 ? textOf(qsa('td', next2)[1]) : '',
                submittable: box ? qs('a[href*="/Artist/RecordSubmission/"]', box) !== null : false
            });
        }
        return list;
    }

    function parseTracksInProgress(doc) {
        const seen = new Set();
        const tracks = [];
        for (const anchor of qsa('#ppm-content .box a[href*="/Artist/Track/"], .box a[href*="/Artist/Track/"]', doc)) {
            if (anchor.closest('#tabletracks')) continue;
            const id = trailingId(anchor.getAttribute('href'));
            const name = textOf(anchor);
            if (!id || !name || seen.has(id)) continue;
            seen.add(id);
            tracks.push({ id, name });
        }
        return tracks;
    }

    function parseVehicle(doc) {
        const scope = qs('#ppm-content', doc) ?? doc.body;
        if (!scope) return null;
        const localeLink = qs('a[id$="_lnkLocale"]', scope);
        if (!localeLink) return null;
        const table = localeLink.closest('table');
        const box = localeLink.closest('.box');
        if (!table) return null;
        const tds = qsa('td', table);
        const cargoTd = tds.find((td) => (qs('script', td)?.textContent ?? '').includes('drawProgressBar'));
        const conditionTd = tds.find((td) => (qs('script', td)?.textContent ?? '').includes('drawStarCount'));
        const starInfo = parseStarCount(conditionTd);
        const repairBox = qs('[id$="_divServiceVehicle"]', scope) ?? qsa('.box', scope).find((b) => qs('input[name$="$btnServiceVehicle"]', b) !== null);
        const repairCost = repairBox ? parseMoneyValue(textOf(qs('strong', repairBox) ?? repairBox)) : null;
        return {
            name: (box ? textOf(qs('h2', box)) : '') || tUtils('Veículo', 'Vehicle'),
            condition: starInfo?.stars ?? null,
            maxCondition: starInfo?.max ?? 5,
            cargo: parseProgressValue(cargoTd),
            locale: textOf(localeLink) || null,
            city: textOf(qs('a[id$="_lnkCity"]', table)) || null,
            repairCost
        };
    }

    function parseEquipment(doc) {
        return dataRows('#tableequipment', doc)
            .map((row) => {
                const cells = qsa(':scope > td', row);
                const starInfo = parseStarCount(cells[2]);
                const powerMatch = /(\d+)\s*W\b/i.exec(textOf(cells[3]));
                return {
                    count: digitsOf(textOf(cells[0])) || 1,
                    name: textOf(cells[1]),
                    condition: starInfo?.stars ?? null,
                    maxCondition: starInfo?.max ?? 5,
                    powerWatts: powerMatch ? parseInt(powerMatch[1], 10) : null
                };
            })
            .filter((item) => Boolean(item.name));
    }

    function parseCrew(doc) {
        const members = [];
        let totalWeeklyCost = 0;
        for (const row of dataRows('#tableCrew', doc)) {
            const cells = qsa(':scope > td', row);
            if (cells.some((c) => c.hasAttribute('colspan'))) continue;
            const role = textOf(cells[0]);
            if (!role) continue;
            const hired = digitsOf(textOf(cells[1]));
            const starInfo = parseStarCount(cells[2]);
            const weeklyCost = parseMoneyValue(textOf(cells[3]));
            if (weeklyCost !== null) totalWeeklyCost += weeklyCost;
            members.push({ role, hired, experience: starInfo?.stars ?? null, weeklyCost });
        }
        const mood = parseScoring(qs('[id$="_divCrewMood"]', doc));
        return {
            members,
            totalWeeklyCost: Math.round(totalWeeklyCost * 100) / 100,
            moodLabel: mood?.label ?? null,
            moodRank: mood?.rank ?? null
        };
    }

    function parseRider(doc) {
        const items = [];
        let total = 0;
        for (const row of dataRows('#tablerider', doc)) {
            const cells = qsa(':scope > td', row);
            const item = textOf(cells[0]);
            const cost = parseMoneyValue(textOf(cells[1]));
            if (!item || cost === null) continue;
            total += cost;
            items.push({ item, cost });
        }
        return { items, totalCost: Math.round(total * 100) / 100 };
    }

    function parseTvAppearances(doc) {
        const invitations = [];
        for (const row of qsa('tr', doc)) {
            const cells = qsa(':scope > td', row);
            const strong = qs('strong', cells[1]);
            const hidInput = qs('input[name$="$hidID"]', row);
            if (!strong || !hidInput) continue;
            const id = parseInt(hidInput.value, 10);
            if (Number.isNaN(id)) continue;
            const dtMatch = textOf(cells[0]).match(/(\d{1,2}\/\d{1,2}\/\d{4})(?:,?\s*(\d{1,2}:\d{2}))?/);
            const at = dtMatch ? parseGameDate(dtMatch[1], dtMatch[2] ?? '00:00') : null;
            invitations.push({ id, at, program: textOf(strong) });
        }
        const scheduled = [];
        for (const anchor of qsa('a[id*="repScheduledAppearances"][id$="_lnkLocale"]', doc)) {
            const row = anchor.closest('tr');
            if (!row) continue;
            const cells = qsa(':scope > td', row);
            const dtMatch = textOf(cells[0]).match(/(\d{1,2}\/\d{1,2}\/\d{4})(?:,?\s*(\d{1,2}:\d{2}))?/);
            const at = dtMatch ? parseGameDate(dtMatch[1], dtMatch[2] ?? '00:00') : null;
            const programSpan = qs('span', cells[1]);
            scheduled.push({ at, program: textOf(programSpan) || textOf(cells[1]), locale: textOf(anchor) });
        }
        return { invitations, scheduled };
    }

    function parseContracts(doc) {
        const offers = [];
        for (const anchor of qsa('a[id*="repContractOffers"][id$="_lnkLocale"]', doc)) {
            const table = anchor.closest('table');
            const box = anchor.closest('.box');
            if (!table) continue;
            const trs = qsa('tr', table);
            const royaltyRow = trs.find((tr) => /\d+\s*%/.test(textOf(qsa('td', tr)[1])));
            const royaltyMatch = royaltyRow ? /(\d+)\s*%/.exec(textOf(qsa('td', royaltyRow)[1])) : null;
            offers.push({
                title: (box ? textOf(qs('h2', box)) : '') || tUtils('Oferta de contrato', 'Contract offer'),
                studio: textOf(anchor) || null,
                city: textOf(qs('a[id$="_lnkCity"]', table)) || null,
                company: textOf(qs('a[id$="_lnkCompany"]', table)) || null,
                royalty: royaltyMatch ? parseInt(royaltyMatch[1], 10) : null
            });
        }
        return offers;
    }

    function parseCurrentMembers(root = document) {
        const members = [];
        for (const row of qsa("[id$='_divCurrentMembers'] .clear", root)) {
            const link = qs("a[href*='/World/Popmundo.aspx/Character/']", row);
            const idHolder = qs('.idHolder', row);
            const nameLink = qs('p.float_left a', row) ?? link;
            if (!link || !nameLink) continue;
            const id = idHolder ? parseInt(textOf(idHolder), 10) : (trailingId(link.getAttribute('href')) ?? NaN);
            const name = textOf(nameLink);
            if (!Number.isNaN(id) && name) members.push({ id, name });
        }
        return members;
    }

    function parseCharacterSq(doc) {
        const rows = qsa('.charMainValues table.width100 tbody tr', doc);
        const semanticRow = rows.find((tr) =>
            qs("a[href*='StarQuality'], img[src*='star' i]", tr) !== null ||
            /qualidade\s+de\s+estrela|star\s+quality|\bsq\b/i.test(textOf(tr))
        );
        const row = semanticRow ?? rows[2];
        const value = parseInt(textOf(qs('td span.sortkey', row ?? doc)), 10);
        return row && !Number.isNaN(value) ? value : 0;
    }

    function parseRelation(doc) {
        const rows = qsa('table.width100 tbody tr', doc);
        const findRow = (pattern, fallbackIdx) => rows.find((tr) => pattern.test(textOf(qs('td:nth-child(1)', tr)))) ?? rows[fallbackIdx];
        const val = (row) => (row ? parseInt(textOf(qs('td:nth-child(2) span.sortkey', row)), 10) || 0 : 0);
        return { romance: val(findRow(/romance/i, 0)), friendship: val(findRow(/amizade|friendship/i, 1)) };
    }

    function parseInstruments(doc) {
        const instruments = [];
        let inGroup = false;
        for (const row of qsa('#checkedlist tbody tr', doc)) {
            if (row.classList.contains('group')) {
                const label = textOf(qs('td', row));
                inGroup = /^(?:instrumentos?\s+musica(?:is|l)|musical\s+instruments?)$/i.test(label);
                continue;
            }
            if (!inGroup) continue;
            const link = qs('td a', row);
            const id = trailingId(link?.getAttribute('href'));
            const name = textOf(link);
            if (name && id) instruments.push({ id, name });
        }
        return instruments;
    }

    function parseItemQuality(doc) {
        const row = qsa('tr', doc).find((tr) => /\b(?:qualidade|quality)\b/i.test(textOf(qs('td:nth-child(1)', tr))));
        const title = row ? qs('td:nth-child(2) [title]', row)?.getAttribute('title') : null;
        if (!title) return null;
        const quality = parseInt(title.split('/')[0], 10);
        return Number.isNaN(quality) ? null : quality;
    }

    // ---------------------------------------------------------------------
    // Snapshots (histórico de variação de estádios)
    // ---------------------------------------------------------------------
    function readSnap(key, revive) {
        try {
            const raw = window.localStorage.getItem(`${SNAPSHOT_PREFIX}${key}`);
            if (!raw) return null;
            const arr = JSON.parse(raw);
            return revive ? arr.map(revive) : arr;
        } catch (_) {
            return null;
        }
    }

    function writeSnap(key, val) {
        try {
            window.localStorage.setItem(`${SNAPSHOT_PREFIX}${key}`, JSON.stringify(val));
        } catch (_) {}
    }

    const reviveShow = (s) => ({ ...s, date: new Date(s.date) });

    function syncSnapshots(artistId, shows, popularity) {
        const kPrevS = `previousStadiumsList_${artistId}`;
        const kCurrS = `currentStadiumsList_${artistId}`;
        const kPrevP = `previousPopularityList_${artistId}`;
        const kCurrP = `currentPopularityList_${artistId}`;

        const liveStadiums = shows.filter((s) => s.isStadium);
        let previousStadiums = readSnap(kPrevS, reviveShow) ?? [];
        let currentStadiums = liveStadiums;
        const storedStadiums = readSnap(kCurrS, reviveShow);
        if (storedStadiums) {
            const changed = liveStadiums.some((s) => {
                const old = storedStadiums.find((c) => c.id === s.id);
                return !old || old.sales !== s.sales;
            });
            if (changed) {
                previousStadiums = storedStadiums;
                writeSnap(kPrevS, storedStadiums);
                writeSnap(kCurrS, liveStadiums);
            } else {
                currentStadiums = storedStadiums;
            }
        } else if (shows.length > 0) {
            writeSnap(kCurrS, liveStadiums);
        }

        let previousPopularity = readSnap(kPrevP) ?? [];
        let currentPopularity = popularity;
        const storedPop = readSnap(kCurrP);
        if (storedPop) {
            const changed = popularity.some((st) => {
                const old = storedPop.find((c) => c.city === st.city);
                return !old || old.popularity !== st.popularity || old.fame !== st.fame;
            });
            if (changed) {
                previousPopularity = storedPop;
                writeSnap(kPrevP, storedPop);
                writeSnap(kCurrP, popularity);
            } else {
                currentPopularity = storedPop;
            }
        } else if (popularity.length > 0) {
            writeSnap(kCurrP, popularity);
        }

        return { previousStadiums, currentStadiums, previousPopularity, currentPopularity };
    }

    function formatVariation(now, before) {
        if (before === undefined) return '=';
        const d = now - before;
        if (d > 0) return `+${d}`;
        if (d < 0) return String(d);
        return '=';
    }

    function buildStadiumRows(snap) {
        const prevS = new Map(snap.previousStadiums.map((s) => [s.id, s]));
        const currP = new Map(snap.currentPopularity.map((p) => [p.city, p]));
        const prevP = new Map(snap.previousPopularity.map((p) => [p.city, p]));
        return snap.currentStadiums.map((show) => {
            const pop = currP.get(show.city) ?? { popularity: 0, fame: 0 };
            const oldPop = prevP.get(show.city);
            return {
                id: show.id,
                date: show.date,
                city: show.city,
                sales: show.sales,
                salesVariation: formatVariation(show.sales, prevS.get(show.id)?.sales),
                popularity: pop.popularity,
                popularityVariation: formatVariation(pop.popularity, oldPop?.popularity),
                fame: pop.fame,
                fameVariation: formatVariation(pop.fame, oldPop?.fame)
            };
        });
    }

    // ---------------------------------------------------------------------
    // Camada de API com cache persistente de 20 minutos
    // ---------------------------------------------------------------------
    const reviveShows = (arr) => arr.map(reviveShow);
    const reviveVisits = (arr) => arr.map((v) => ({ ...v, lastVisit: v.lastVisit ? new Date(v.lastVisit) : null }));
    const reviveRecords = (ov) => ({
        ...ov,
        records: ov.records.map((r) => ({ ...r, lastSellDate: r.lastSellDate ? new Date(r.lastSellDate) : null }))
    });
    const reviveLogistics = (d) => ({
        ...d,
        tv: d.tv
            ? {
                  invitations: d.tv.invitations.map((i) => ({ ...i, at: i.at ? new Date(i.at) : null })),
                  scheduled: d.tv.scheduled.map((s) => ({ ...s, at: s.at ? new Date(s.at) : null }))
              }
            : null
    });

    async function fetchPopularity(artistId, signal) {
        const cached = readCache(`popularity:${artistId}`);
        if (cached) return cached.data;
        const doc = await fetchDocument(gameUrl(`Artist/Popularity/${artistId}`), { signal });
        const data = { cities: parsePopularity(doc), segments: parseMarketSegments(doc) };
        writeCache(`popularity:${artistId}`, data);
        return data;
    }

    async function fetchCityVisits(artistId, signal) {
        const cached = readCache(`cityVisits:${artistId}`, reviveVisits);
        if (cached) return cached.data;
        const primaryUrl = resolveSubpageUrl(artistId, ['/CityVisits/', '/Cities/', '/RankingCompetition/'], [/cidades/i, /cities/i], 'CityVisits');
        try {
            const doc = await fetchDocument(primaryUrl, { signal });
            const parsed = parseCityVisits(doc);
            if (parsed.length > 0) {
                writeCache(`cityVisits:${artistId}`, parsed);
                return parsed;
            }
        } catch (err) {
            if (err instanceof DOMException && err.name === 'AbortError') throw err;
        }
        const rankingUrl = gameUrl(`Artist/RankingCompetition/${artistId}`);
        if (rankingUrl !== primaryUrl) {
            try {
                const rankingDoc = await fetchDocument(rankingUrl, { signal });
                const parsed = parseCityVisits(rankingDoc);
                if (parsed.length > 0) writeCache(`cityVisits:${artistId}`, parsed);
                return parsed;
            } catch (err) {
                if (err instanceof DOMException && err.name === 'AbortError') throw err;
            }
        }
        return [];
    }

    async function fetchShows(artistId, signal) {
        const cached = readCache(`shows:${artistId}`, reviveShows);
        if (cached) return cached.data;
        const data = parseUpcomingShows(await fetchDocument(gameUrl(`Artist/UpcomingPerformances/${artistId}`), { signal }));
        writeCache(`shows:${artistId}`, data);
        return data;
    }

    async function fetchRecordsOverview(artistId, kind, signal) {
        const cached = readCache(`records:${kind}:${artistId}`, reviveRecords);
        if (cached) return cached.data;
        const list = await fetchDocument(gameUrl(`Artist/Records/${artistId}`), { signal });
        const recordsInProgress = parseRecordsInProgress(list);
        const records = [];
        for (const href of parseRecordLinks(list, kind, RECORDS_LIMIT)) {
            if (signal?.aborted) break;
            try {
                const doc = await fetchDocument(new URL(href, window.location.origin).toString(), { signal });
                records.push(parseRecord(doc));
            } catch (err) {
                if (err instanceof DOMException && err.name === 'AbortError') break;
            }
        }
        let tracksInProgress = [];
        if (!signal?.aborted) {
            try {
                const tracksUrl = resolveSubpageUrl(artistId, ['/Tracks/'], [/faixas|tracks/i], 'Tracks');
                tracksInProgress = parseTracksInProgress(await fetchDocument(tracksUrl, { signal }));
            } catch (err) {
                if (err instanceof DOMException && err.name === 'AbortError') throw err;
            }
        }
        const res = { records, recordsInProgress, tracksInProgress };
        if (!signal?.aborted) writeCache(`records:${kind}:${artistId}`, res);
        return res;
    }

    async function fetchLogistics(artistId, onProgress, signal) {
        const state = { vehicle: null, equipment: [], crew: null, rider: null, tv: null, contracts: [] };
        const steps = [
            { label: tUtils('Veículo', 'Vehicle'), run: async () => { state.vehicle = parseVehicle(await fetchDocument(resolveSubpageUrl(artistId, ['/Vehicle/'], [/transporte|ve[íi]culo|vehicle/i], 'Vehicle'), { signal })); } },
            { label: tUtils('Equipamentos', 'Equipment'), run: async () => { state.equipment = parseEquipment(await fetchDocument(resolveSubpageUrl(artistId, ['/Equipment/'], [/equipamento|equipment/i], 'Equipment'), { signal })); } },
            { label: tUtils('Equipe', 'Crew'), run: async () => { state.crew = parseCrew(await fetchDocument(resolveSubpageUrl(artistId, ['/Crew/'], [/equipe|crew/i], 'Crew'), { signal })); } },
            { label: 'Rider', run: async () => { state.rider = parseRider(await fetchDocument(resolveSubpageUrl(artistId, ['/Rider/'], [/rider/i], 'Rider'), { signal })); } },
            { label: 'TV', run: async () => { state.tv = parseTvAppearances(await fetchDocument(resolveSubpageUrl(artistId, ['/TVAppearances/', '/TV/'], [/\btv\b|televis/i], 'TVAppearances'), { signal })); } },
            { label: tUtils('Contratos', 'Contracts'), run: async () => { state.contracts = parseContracts(await fetchDocument(resolveSubpageUrl(artistId, ['/Contracts/', '/RecordContracts/'], [/contrato|contract/i], 'Contracts'), { signal })); } }
        ];
        for (const [index, step] of steps.entries()) {
            if (signal?.aborted) break;
            onProgress?.({ ...state }, index, steps.length, step.label);
            try {
                await step.run();
            } catch (err) {
                if (err instanceof DOMException && err.name === 'AbortError') throw err;
            }
            onProgress?.({ ...state }, index + 1, steps.length, step.label);
        }
        if (!signal?.aborted) writeCache(`logistics:${artistId}`, state);
        return state;
    }

    async function attemptMember(run, fallback) {
        try {
            return await run();
        } catch (err) {
            if (err instanceof DOMException && err.name === 'AbortError') throw err;
            return fallback;
        }
    }

    async function fetchBandmate(ref, signal) {
        const sq = await attemptMember(async () => parseCharacterSq(await fetchDocument(gameUrl(`Character/${ref.id}`), { signal })), 0);
        const instruments = await attemptMember(async () => {
            const itemsDoc = await fetchDocument(gameUrl(`Character/Items/${ref.id}`), { signal });
            const found = [];
            for (const item of parseInstruments(itemsDoc)) {
                if (signal?.aborted) break;
                const quality = await attemptMember(async () => parseItemQuality(await fetchDocument(gameUrl(`Character/ItemDetails/${item.id}`), { signal })), null);
                found.push({ ...item, quality });
            }
            return found;
        }, []);
        const relation = await attemptMember(async () => parseRelation(await fetchDocument(gameUrl(`Interact/Details/${ref.id}`), { signal })), { friendship: 0, romance: 0 });
        return { ...ref, sq, ...relation, instruments };
    }

    // ---------------------------------------------------------------------
    // CSS isolado do Shadow DOM (mesmo visual do standalone v1.0.4)
    // ---------------------------------------------------------------------
    const SHADOW_CSS = `
        :host {
            display: block;
            --foreground: #111111;
            --card: #eeeeee;
            --surface: #f8f9fa;
            --primary: #56686f;
            --primary-foreground: #ffffff;
            --secondary: #dde3e6;
            --secondary-foreground: #27353b;
            --muted: #e1e6e8;
            --muted-foreground: #5b6a71;
            --accent: #d3dce0;
            --destructive: #c0392b;
            --warn: #b45309;
            --ok: #15803d;
            --border: #c9d1d6;
            --link: #09639a;
            --bar-from: #6f838b;
            --bar-to: #56686f;
            --bar-text: #ffffff;
            --subbar-bg: #e2e7ea;
            --subbar-text: #27353b;
        }
        #app.dark {
            --foreground: #e7ecee;
            --card: #2a3438;
            --surface: #323e42;
            --primary: #7f959e;
            --primary-foreground: #101719;
            --secondary: #36434a;
            --secondary-foreground: #e7ecee;
            --muted: #36434a;
            --muted-foreground: #9fb0b7;
            --accent: #41505a;
            --destructive: #ef6a5b;
            --warn: #fbbf24;
            --ok: #4ade80;
            --border: rgba(255,255,255,0.14);
            --link: #6fb4e8;
            --bar-from: #3d4a50;
            --bar-to: #2f3a3f;
            --subbar-bg: #36434a;
            --subbar-text: #e7ecee;
        }
        *, *::before, *::after { box-sizing: border-box; }
        #app {
            font-family: "Lucida Grande", Verdana, sans-serif;
            font-size: 12px;
            color: var(--foreground);
            line-height: 1.4;
        }
        .ppm-shell {
            border-radius: 7px;
            overflow: hidden;
            box-shadow: 0 0 0 1px #b5b5b5, 0 1px 2px rgba(0,0,0,0.06);
        }
        .ppm-bar {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
            width: 100%;
            border: 0;
            background-color: var(--ppm-h2-bg-color, var(--bar-to));
            background-image: var(--ppm-h2-bg-image, linear-gradient(to bottom, var(--bar-from), var(--bar-to)));
            background-repeat: var(--ppm-h2-bg-repeat, repeat-x);
            background-position: var(--ppm-h2-bg-position, 0 0);
            background-size: var(--ppm-h2-bg-size, auto);
            color: var(--bar-text);
            padding: 5px 10px;
            font: inherit;
            font-size: 12px;
            font-weight: 500;
            text-align: left;
            cursor: pointer;
            border-radius: 7px 7px 0 0;
        }
        .ppm-bar.closed { border-radius: 7px; }
        .ppm-bar:hover { opacity: 0.96; }
        .ppm-bar-left { display: flex; align-items: center; gap: 6px; }
        .ppm-bar-right { font-size: 11px; opacity: 0.85; font-weight: 400; }
        .ppm-body {
            background: var(--card);
            padding: 10px;
        }
        .ppm-tabs {
            display: flex;
            flex-wrap: wrap;
            justify-content: center;
            gap: 3px;
            padding: 4px;
            background: var(--muted);
            border: 1px solid var(--border);
            border-radius: 6px;
            margin-bottom: 10px;
        }
        .ppm-tab {
            display: inline-flex;
            align-items: center;
            gap: 4px;
            height: 26px;
            padding: 0 8px;
            border: 1px solid transparent;
            border-radius: 5px;
            background: transparent;
            color: var(--muted-foreground);
            font: inherit;
            font-size: 11px;
            font-weight: 500;
            cursor: pointer;
            white-space: nowrap;
        }
        .ppm-tab:hover { color: var(--foreground); background: var(--accent); }
        .ppm-tab.active {
            background: var(--surface);
            color: var(--foreground);
            border-color: var(--border);
            box-shadow: 0 1px 2px rgba(0,0,0,0.06);
        }
        .ppm-grid-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
        .ppm-grid-3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
        .ppm-span-2 { grid-column: span 2; }
        .ppm-stack { display: flex; flex-direction: column; gap: 10px; }
        @media (max-width: 500px) { .ppm-grid-2 { grid-template-columns: 1fr; } .ppm-span-2 { grid-column: span 1; } }
        .ppm-panel {
            background: var(--surface);
            border: 1px solid var(--border);
            border-radius: 6px;
            overflow: hidden;
        }
        .ppm-subbar {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
            background: var(--subbar-bg);
            color: var(--subbar-text);
            border-bottom: 1px solid var(--border);
            padding: 4px 8px;
            font-size: 11px;
            font-weight: 700;
        }
        .ppm-panel-body { padding: 9px 10px; font-size: 11.5px; }
        .ppm-btn {
            display: inline-flex;
            align-items: center;
            gap: 4px;
            height: 24px;
            padding: 0 9px;
            border-radius: 5px;
            border: 1px solid var(--border);
            background: #ffffff;
            color: #111111;
            font: inherit;
            font-size: 11px;
            font-weight: 500;
            cursor: pointer;
        }
        #app.dark .ppm-btn { background: var(--secondary); color: var(--secondary-foreground); }
        .ppm-btn:hover:not(:disabled) { background: var(--accent); }
        .ppm-btn.primary { background: var(--primary); color: var(--primary-foreground); border-color: var(--primary); }
        .ppm-btn.primary:hover:not(:disabled) { opacity: 0.92; }
        .ppm-btn:disabled { opacity: 0.55; cursor: default; }
        .ppm-stat-box {
            background: var(--card);
            border: 1px solid var(--border);
            border-radius: 5px;
            padding: 6px 9px;
        }
        .ppm-stat-label { font-size: 10.5px; color: var(--muted-foreground); }
        .ppm-stat-val { font-size: 13px; font-weight: 700; font-variant-numeric: tabular-nums; }
        .ppm-list-row {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
            padding: 3px 0;
            border-bottom: 1px solid var(--border);
        }
        .ppm-list-row:last-child { border-bottom: 0; padding-bottom: 0; }
        .ppm-list-row:first-child { padding-top: 0; }
        .ppm-muted { color: var(--muted-foreground); font-size: 11px; }
        .ppm-link { color: var(--link); text-decoration: none; cursor: pointer; }
        .ppm-link:hover { text-decoration: underline; }
        .ppm-badge {
            display: inline-block;
            margin-left: 5px;
            padding: 0 5px;
            border-radius: 4px;
            background: var(--secondary);
            color: var(--secondary-foreground);
            font-size: 10px;
            font-weight: 600;
        }
        .ppm-bar-track { height: 7px; border-radius: 999px; background: var(--muted); overflow: hidden; margin-top: 3px; }
        .ppm-bar-fill { height: 100%; border-radius: 999px; background: var(--primary); }
        .ppm-filters { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 8px; margin-bottom: 8px; }
        .ppm-field { display: flex; flex-direction: column; gap: 3px; }
        .ppm-field label { font-size: 10.5px; font-weight: 600; color: var(--muted-foreground); }
        .ppm-input {
            height: 26px;
            padding: 2px 7px;
            border-radius: 5px;
            border: 1px solid var(--border);
            background: var(--card);
            color: var(--foreground);
            font: inherit;
            font-size: 11px;
        }
        .ppm-seg {
            display: inline-flex;
            background: var(--card);
            border: 1px solid var(--border);
            border-radius: 5px;
            padding: 2px;
            gap: 2px;
        }
        .ppm-seg button {
            border: 0;
            border-radius: 4px;
            padding: 2px 7px;
            background: transparent;
            color: var(--muted-foreground);
            font: inherit;
            font-size: 10.5px;
            font-weight: 600;
            cursor: pointer;
        }
        .ppm-seg button.active { background: var(--primary); color: var(--primary-foreground); }
        .ppm-banner {
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
            background: var(--card);
            border: 1px solid var(--border);
            border-radius: 5px;
            padding: 5px 9px;
            font-size: 11px;
            margin-bottom: 8px;
        }
        .ppm-table-wrap { width: 100%; overflow-x: auto; }
        table.ppm-table { width: 100%; border-collapse: collapse; font-size: 11.5px; }
        table.ppm-table th {
            text-align: left;
            padding: 4px 6px;
            border-bottom: 1px solid var(--border);
            font-size: 10.5px;
            color: var(--muted-foreground);
            white-space: nowrap;
        }
        table.ppm-table th.sortable { cursor: pointer; user-select: none; }
        table.ppm-table td { padding: 4px 6px; border-bottom: 1px solid var(--border); vertical-align: middle; }
        table.ppm-table tr:last-child td { border-bottom: 0; }
        .num { font-variant-numeric: tabular-nums; }
        .right { text-align: right; }
        .tone-ok { color: var(--ok); font-weight: 600; }
        .tone-warn { color: var(--warn); font-weight: 600; }
        .tone-err { color: var(--destructive); font-weight: 600; }
        .ppm-error {
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
            padding: 7px 10px;
            border-radius: 6px;
            border: 1px solid var(--destructive);
            background: rgba(192, 57, 43, 0.1);
            color: var(--destructive);
            font-size: 11.5px;
        }
        .ppm-skel {
            height: 12px;
            border-radius: 4px;
            background: var(--muted);
            margin-bottom: 6px;
            opacity: 0.7;
        }
        .ppm-skel:last-child { margin-bottom: 0; }
    `;

    // ---------------------------------------------------------------------
    // Componentes auxiliares de UI
    // ---------------------------------------------------------------------
    function makePanel(title, contentNode, actionNode = null, extraClass = '') {
        return el('section', { className: `ppm-panel ${extraClass}`.trim() }, [
            el('div', { className: 'ppm-subbar' }, [
                el('span', { text: title }),
                actionNode
            ]),
            el('div', { className: 'ppm-panel-body' }, contentNode)
        ]);
    }

    function makeRefreshBtn(loading, onClick) {
        return el('button', {
            type: 'button',
            className: 'ppm-btn',
            disabled: loading,
            title: tUtils('Recarregar dados do servidor', 'Reload data from server'),
            onClick
        }, [
            el('span', { html: ICONS.refresh, style: { display: 'inline-flex' } }),
            loading ? tUtils('Carregando...', 'Loading...') : tUtils('Atualizar', 'Refresh')
        ]);
    }

    function makeSkeleton(rows = 3) {
        return el('div', {}, Array.from({ length: rows }, () => el('div', { className: 'ppm-skel' })));
    }

    function makeError(err, onRetry) {
        const msg = err instanceof Error ? err.message : String(err);
        return el('div', { className: 'ppm-error' }, [
            el('span', { text: fmtUtils('Não foi possível carregar: {msg}', 'Could not load: {msg}', { msg }) }),
            onRetry ? el('button', { type: 'button', className: 'ppm-link', style: { border: 0, background: 'transparent', fontWeight: 700 }, text: tUtils('Tentar de novo', 'Try again'), onClick: onRetry }) : null
        ]);
    }

    function makeBarList(items) {
        const max = Math.max(1, ...items.map((i) => i.value));
        return el('div', { className: 'ppm-stack', style: { gap: '7px' } }, items.map((item) =>
            el('div', {}, [
                el('div', { style: { display: 'flex', justifyContent: 'space-between', gap: '8px' } }, [
                    el('span', { text: item.label, style: { fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, title: item.label }),
                    el('span', { className: 'num ppm-muted', text: item.value.toLocaleString(localeUtils()), style: { fontWeight: 700 } })
                ]),
                el('div', { className: 'ppm-bar-track' }, el('div', { className: 'ppm-bar-fill', style: { width: `${Math.max(4, (item.value / max) * 100)}%` } }))
            ])
        ));
    }

    // ---------------------------------------------------------------------
    // Renderizadores das 7 abas
    // ---------------------------------------------------------------------
    function renderPopularityTab(root, artistId, signal) {
        const wrap = el('div', { className: 'ppm-grid-2' });
        root.replaceChildren(wrap);

        const draw = (data, visits, visitsLoading, visitsError, loading, err) => {
            if (err) {
                wrap.replaceChildren(el('div', { className: 'ppm-span-2' }, makeError(err, () => start(true))));
                return;
            }
            const cities = data?.cities ?? [];
            const segments = data?.segments ?? [];
            const byFame = [...cities].sort((a, b) => b.fame - a.fame);
            const byPop = [...cities].sort((a, b) => b.popularity - a.popularity);

            const cityRows = (arr, fmt) => arr.length === 0
                ? el('p', { className: 'ppm-muted', text: tUtils('Sem dados.', 'No data.') })
                : el('div', {}, arr.map((c, i) => el('div', { className: 'ppm-list-row' }, [
                    el('span', {}, [el('span', { className: 'ppm-muted', text: `${i + 1}. ` }), el('strong', { text: c.city })]),
                    el('span', { className: 'num', text: fmt(c), style: { fontWeight: 600 } })
                ])));

            const topSummary = makePanel(tUtils('Popularidade do artista', 'Artist popularity'), loading && !data ? makeSkeleton(2) : el('div', { className: 'ppm-grid-2' }, [
                el('div', { className: 'ppm-stat-box' }, [
                    el('div', { className: 'ppm-stat-label', text: tUtils('Pop global', 'Global pop') }),
                    el('div', { className: 'ppm-stat-val', text: average(cities.map((c) => c.popularity)).toFixed(2) })
                ]),
                el('div', { className: 'ppm-stat-box' }, [
                    el('div', { className: 'ppm-stat-label', text: tUtils('Fama global', 'Global fame') }),
                    el('div', { className: 'ppm-stat-val', text: `${average(cities.map((c) => c.fame)).toFixed(2)}%` })
                ])
            ]), makeRefreshBtn(loading, () => start(true)), 'ppm-span-2');

            const segPanel = makePanel(tUtils('Segmentação de mercado', 'Market segments'), loading && !data ? makeSkeleton(3) : segments.length === 0
                ? el('p', { className: 'ppm-muted', text: tUtils('Nenhuma segmentação encontrada.', 'No market segments found.') })
                : el('div', { className: 'ppm-grid-2' }, segments.map((s) => el('div', { className: 'ppm-list-row' }, [
                    el('span', { text: s.segmentation }),
                    el('span', { className: 'num', text: `${s.value}%`, style: { fontWeight: 700 } })
                ]))), null, 'ppm-span-2');

            let visitsBody;
            if (visits === null) {
                visitsBody = el('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '8px' } }, [
                    el('span', {
                        className: 'ppm-muted',
                        text: visitsError
                            ? fmtUtils('Erro ao buscar visitas: {err}', 'Error fetching visits: {err}', { err: visitsError })
                            : tUtils('Cruza sua popularidade/fama com o histórico de shows (cache de 20 min).', 'Cross-references your popularity/fame with concert history (20 min cache).')
                    }),
                    el('button', {
                        type: 'button',
                        className: 'ppm-btn',
                        disabled: visitsLoading || loading,
                        text: visitsLoading ? tUtils('Buscando...', 'Fetching...') : tUtils('Carregar histórico (+1 req.)', 'Load history (+1 req.)'),
                        onClick: async () => {
                            draw(data, null, true, null, loading, null);
                            try {
                                const res = await fetchCityVisits(artistId, signal);
                                if (!signal.aborted) draw(data, res, false, null, loading, null);
                            } catch (e) {
                                if (!signal.aborted) draw(data, null, false, e instanceof Error ? e.message : String(e), loading, null);
                            }
                        }
                    })
                ]);
            } else if (visits.length === 0) {
                visitsBody = el('p', { className: 'ppm-muted', text: tUtils('Histórico de cidades visitadas não disponível nesta página.', 'City visit history is not available on this page.') });
            } else {
                const vMap = new Map(visits.map((v) => [v.city.toLowerCase(), v]));
                const nowMs = Date.now();
                const priority = cities
                    .filter((c) => c.fame > 0 || c.popularity > 0)
                    .map((c) => {
                        const v = vMap.get(c.city.toLowerCase());
                        const lastVisit = v?.lastVisit ?? null;
                        const daysSince = lastVisit ? Math.max(0, Math.floor((nowMs - lastVisit.getTime()) / 86400000)) : null;
                        const score = (c.fame + c.popularity * 2.5) * Math.max(7, daysSince === null ? 90 : daysSince);
                        return { city: c.city, popularity: c.popularity, fame: c.fame, lastVisit, daysSince, score };
                    })
                    .filter((c) => c.daysSince === null || c.daysSince >= 14)
                    .sort((a, b) => b.score - a.score)
                    .slice(0, 6);

                visitsBody = priority.length === 0
                    ? el('p', { className: 'ppm-muted', text: tUtils('Todas as cidades relevantes foram visitadas nos últimos 14 dias.', 'All relevant cities were visited in the last 14 days.') })
                    : el('div', {}, priority.map((item) => el('div', { className: 'ppm-list-row' }, [
                        el('strong', { text: item.city }),
                        el('span', { className: 'ppm-muted num' }, [
                            fmtUtils('Pop {pop} · Fama {fame}% · ', 'Pop {pop} · Fame {fame}% · ', { pop: item.popularity, fame: item.fame }),
                            el('strong', { text: item.lastVisit ? fmtUtils('há {d}d ({dt})', '{d}d ago ({dt})', { d: item.daysSince, dt: formatDate(item.lastVisit) }) : tUtils('Nunca visitada', 'Never visited'), style: { color: 'var(--foreground)' } })
                        ])
                    ])));
            }

            const visitsPanel = makePanel(tUtils('Cidades com boa base há mais tempo sem visita', 'Strong cities longest without a visit'), visitsBody, null, 'ppm-span-2');

            wrap.replaceChildren(
                topSummary,
                makePanel(tUtils('Maior fama', 'Highest fame'), loading && !data ? makeSkeleton(4) : cityRows(byFame.slice(0, 4), (c) => `${c.fame}%`)),
                makePanel(tUtils('Menor fama', 'Lowest fame'), loading && !data ? makeSkeleton(4) : cityRows(byFame.slice(-4).reverse(), (c) => `${c.fame}%`)),
                makePanel(tUtils('Maior popularidade', 'Highest popularity'), loading && !data ? makeSkeleton(4) : cityRows(byPop.slice(0, 4), (c) => String(c.popularity))),
                makePanel(tUtils('Menor popularidade', 'Lowest popularity'), loading && !data ? makeSkeleton(4) : cityRows(byPop.slice(-4).reverse(), (c) => String(c.popularity))),
                segPanel,
                visitsPanel
            );
        };

        const start = async (force = false) => {
            if (force) {
                clearCacheKey(`popularity:${artistId}`);
                clearCacheKey(`cityVisits:${artistId}`);
                clearTimedFetchCache(gameUrl(`Artist/Popularity/${artistId}`));
                clearTimedFetchCache(resolveSubpageUrl(artistId, ['/CityVisits/', '/Cities/', '/RankingCompetition/'], [/cidades/i, /cities/i], 'CityVisits'));
                clearTimedFetchCache(gameUrl(`Artist/RankingCompetition/${artistId}`));
            }
            const cachedVisits = force ? null : readCache(`cityVisits:${artistId}`, reviveVisits)?.data ?? null;
            draw(null, cachedVisits, false, null, true, null);
            try {
                const data = await fetchPopularity(artistId, signal);
                if (!signal.aborted) draw(data, cachedVisits, false, null, false, null);
            } catch (err) {
                if (!signal.aborted) draw(null, cachedVisits, false, null, false, err);
            }
        };

        void start(false);
    }

    function renderShowsTab(root, artistId, signal) {
        const wrap = el('div', { className: 'ppm-stack' });
        root.replaceChildren(wrap);

        const state = { from: '', to: '', city: '', venue: 'all', count: 4, shows: null, loading: true, error: null };

        const draw = () => {
            if (state.error) {
                wrap.replaceChildren(makeError(state.error, () => start(true)));
                return;
            }
            const all = state.shows ?? [];
            const totalSales = all.reduce((s, x) => s + x.sales, 0);
            const top = [...all].sort((a, b) => b.sales - a.sales).slice(0, 4);

            const fromD = parseDateInput(state.from);
            const toD = parseDateInput(state.to);
            const needle = state.city.trim().toLowerCase();
            const hasFilter = Boolean(state.from || state.to || needle || state.venue !== 'all');
            const filtered = all.filter((s) => {
                if (!inDayRange(s.date, fromD, toD)) return false;
                if (needle && !s.city.toLowerCase().includes(needle)) return false;
                if (state.venue === 'stadium' && !s.isStadium) return false;
                if (state.venue === 'club' && s.isStadium) return false;
                return true;
            });
            const filteredSales = filtered.reduce((s, x) => s + x.sales, 0);
            const worst = [...filtered].sort((a, b) => a.sales - b.sales).slice(0, state.count);

            const showRows = (arr) => arr.length === 0
                ? el('p', { className: 'ppm-muted', text: tUtils('Nenhum show encontrado para o filtro selecionado.', 'No shows found for the selected filter.') })
                : el('div', {}, arr.map((s, i) => el('div', { className: 'ppm-list-row' }, [
                    el('span', { style: { minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, [
                        el('span', { className: 'ppm-muted', text: `${i + 1}. ${formatDateTime(s.date)} · ` }),
                        el('strong', { text: s.city }),
                        s.isStadium ? el('span', { className: 'ppm-badge', text: tUtils('Estádio', 'Stadium') }) : null
                    ]),
                    el('span', { className: 'num', text: s.sales.toLocaleString(localeUtils()), style: { fontWeight: 700 } })
                ])));

            const summaryPanel = makePanel(tUtils('Resumo dos shows', 'Shows summary'), state.loading && !state.shows ? makeSkeleton(2) : el('div', { className: 'ppm-grid-3' }, [
                el('div', { className: 'ppm-stat-box' }, [el('div', { className: 'ppm-stat-label', text: tUtils('Total de shows', 'Total shows') }), el('div', { className: 'ppm-stat-val', text: String(all.length) })]),
                el('div', { className: 'ppm-stat-box' }, [el('div', { className: 'ppm-stat-label', text: tUtils('Ingressos', 'Tickets') }), el('div', { className: 'ppm-stat-val', text: totalSales.toLocaleString(localeUtils()) })]),
                el('div', { className: 'ppm-stat-box' }, [el('div', { className: 'ppm-stat-label', text: tUtils('Média / show', 'Avg / show') }), el('div', { className: 'ppm-stat-val', text: all.length ? Math.round(totalSales / all.length).toLocaleString(localeUtils()) : '-' })])
            ]), makeRefreshBtn(state.loading, () => start(true)));

            const topPanel = makePanel(tUtils('4 shows mais vendidos', 'Top 4 best-selling shows'), state.loading && !state.shows ? makeSkeleton(4) : showRows(top));

            const inputFrom = el('input', { type: 'date', className: 'ppm-input', value: state.from, onChange: (e) => { state.from = e.target.value; draw(); } });
            const inputTo = el('input', { type: 'date', className: 'ppm-input', value: state.to, onChange: (e) => { state.to = e.target.value; draw(); } });
            const inputCity = el('input', { type: 'text', className: 'ppm-input', placeholder: tUtils('Ex.: Berlim', 'E.g.: Berlin'), value: state.city });

            const listContainer = el('div', {}, [showRows(worst)]);
            const bannerHolder = el('div');

            const makeFilterBanner = (flt, fltSales) => el('div', { className: 'ppm-banner' }, [
                el('span', {}, [
                    tUtils('No filtro: ', 'Filtered: '),
                    el('strong', { text: String(flt.length) }),
                    tUtils(' show(s) · ', ' show(s) · '),
                    el('strong', { text: fltSales.toLocaleString(localeUtils()) }),
                    tUtils(' ingressos · média ', ' tickets · avg '),
                    el('strong', { text: flt.length ? Math.round(fltSales / flt.length).toLocaleString(localeUtils()) : '0' })
                ]),
                el('button', {
                    type: 'button',
                    className: 'ppm-link',
                    style: { border: 0, background: 'transparent' },
                    text: tUtils('Limpar filtros', 'Clear filters'),
                    onClick: () => { state.from = ''; state.to = ''; state.city = ''; state.venue = 'all'; draw(); }
                })
            ]);

            const rebuildFilteredListOnly = () => {
                const fD = parseDateInput(state.from);
                const tD = parseDateInput(state.to);
                const nd = state.city.trim().toLowerCase();
                const act = Boolean(state.from || state.to || nd || state.venue !== 'all');
                const flt = (state.shows ?? []).filter((s) => {
                    if (!inDayRange(s.date, fD, tD)) return false;
                    if (nd && !s.city.toLowerCase().includes(nd)) return false;
                    if (state.venue === 'stadium' && !s.isStadium) return false;
                    if (state.venue === 'club' && s.isStadium) return false;
                    return true;
                });
                const fltSales = flt.reduce((s, x) => s + x.sales, 0);
                const wst = [...flt].sort((a, b) => a.sales - b.sales).slice(0, state.count);
                if (act) bannerHolder.replaceChildren(makeFilterBanner(flt, fltSales));
                else bannerHolder.replaceChildren();
                listContainer.replaceChildren(showRows(wst));
            };

            inputCity.addEventListener('input', (e) => {
                state.city = e.target.value;
                rebuildFilteredListOnly();
            });

            const seg = el('div', { className: 'ppm-seg' }, [
                ['all', tUtils('Todos', 'All')],
                ['stadium', tUtils('Só estádios', 'Stadiums only')],
                ['club', tUtils('Só clubes', 'Clubs only')]
            ].map(([val, lbl]) => el('button', {
                type: 'button',
                className: state.venue === val ? 'active' : '',
                text: lbl,
                onClick: () => { state.venue = val; draw(); }
            })));

            const rangeLabel = el('span', { className: 'ppm-muted', text: fmtUtils('Exibir: {n}', 'Show: {n}', { n: state.count }) });
            const rangeInput = el('input', {
                type: 'range',
                min: 1,
                max: 10,
                value: state.count,
                style: { width: '95px', cursor: 'pointer' },
                onInput: (e) => {
                    state.count = Number(e.target.value);
                    rangeLabel.textContent = fmtUtils('Exibir: {n}', 'Show: {n}', { n: state.count });
                    rebuildFilteredListOnly();
                }
            });

            if (hasFilter) {
                bannerHolder.replaceChildren(makeFilterBanner(filtered, filteredSales));
            }

            const filterPanel = makePanel(tUtils('Shows menos vendidos (com filtros)', 'Lowest-selling shows (filtered)'), state.loading && !state.shows ? makeSkeleton(4) : el('div', {}, [
                el('div', { className: 'ppm-filters' }, [
                    el('div', { className: 'ppm-field' }, [el('label', { text: tUtils('De', 'From') }), inputFrom]),
                    el('div', { className: 'ppm-field' }, [el('label', { text: tUtils('Até', 'To') }), inputTo]),
                    el('div', { className: 'ppm-field', style: { flex: '1', minWidth: '110px' } }, [el('label', { text: tUtils('Cidade', 'City') }), inputCity])
                ]),
                el('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '8px' } }, [
                    seg,
                    el('div', { style: { display: 'flex', alignItems: 'center', gap: '6px' } }, [rangeLabel, rangeInput])
                ]),
                bannerHolder,
                listContainer
            ]));

            wrap.replaceChildren(summaryPanel, topPanel, filterPanel);
        };

        const start = async (force = false) => {
            if (force) {
                clearCacheKey(`shows:${artistId}`);
                clearTimedFetchCache(gameUrl(`Artist/UpcomingPerformances/${artistId}`));
            }
            state.loading = true;
            state.error = null;
            draw();
            try {
                const shows = await fetchShows(artistId, signal);
                if (!signal.aborted) {
                    state.shows = shows;
                    state.loading = false;
                    draw();
                }
            } catch (err) {
                if (!signal.aborted) {
                    state.error = err;
                    state.loading = false;
                    draw();
                }
            }
        };

        void start(false);
    }

    function renderStadiumsTab(root, artistId, signal) {
        const wrap = el('div');
        root.replaceChildren(wrap);

        const state = { from: '', to: '', city: '', col: 'date', dir: 'asc', snap: null, loading: true, error: null };

        const varSpan = (val, suffix = '') => {
            const cls = val.startsWith('+') ? 'tone-ok' : val.startsWith('-') ? 'tone-err' : 'ppm-muted';
            return el('span', { className: cls, style: { fontSize: '10.5px', fontWeight: val === '=' ? 400 : 600 }, text: ` (${val}${val === '=' ? '' : suffix})` });
        };

        const draw = () => {
            if (state.error) {
                wrap.replaceChildren(makeError(state.error, () => start(true)));
                return;
            }
            const tableBox = el('div');
            const rebuildTable = () => {
                if (!state.snap) return;
                const fD = parseDateInput(state.from);
                const tD = parseDateInput(state.to);
                const nd = state.city.trim().toLowerCase();
                const sign = state.dir === 'asc' ? 1 : -1;
                const rows = buildStadiumRows(state.snap)
                    .filter((r) => inDayRange(r.date, fD, tD) && r.city.toLowerCase().includes(nd))
                    .sort((a, b) => {
                        if (state.col === 'date') return sign * (a.date.getTime() - b.date.getTime());
                        if (state.col === 'city') return sign * a.city.localeCompare(b.city);
                        return sign * (a[state.col] - b[state.col]);
                    });

                if (rows.length === 0) {
                    tableBox.replaceChildren(el('p', { className: 'ppm-muted', text: tUtils('Nenhum show em estádio encontrado.', 'No stadium shows found.') }));
                    return;
                }
                const cols = [['date', tUtils('Data', 'Date')], ['city', tUtils('Cidade', 'City')], ['sales', tUtils('Ingressos', 'Tickets')], ['popularity', 'Pop'], ['fame', tUtils('Fama', 'Fame')]];
                tableBox.replaceChildren(el('div', { className: 'ppm-table-wrap' }, el('table', { className: 'ppm-table' }, [
                    el('thead', {}, el('tr', {}, cols.map(([k, lbl]) => el('th', {
                        className: 'sortable',
                        text: `${lbl}${state.col === k ? (state.dir === 'asc' ? ' ↑' : ' ↓') : ''}`,
                        onClick: () => {
                            state.dir = state.col === k && state.dir === 'asc' ? 'desc' : 'asc';
                            state.col = k;
                            rebuildTable();
                        }
                    })))),
                    el('tbody', {}, rows.map((r) => el('tr', {}, [
                        el('td', { text: formatDateTime(r.date), style: { whiteSpace: 'nowrap' } }),
                        el('td', { text: r.city, style: { fontWeight: 600 } }),
                        el('td', { className: 'num', style: { whiteSpace: 'nowrap' } }, [r.sales.toLocaleString(localeUtils()), varSpan(r.salesVariation)]),
                        el('td', { className: 'num', style: { whiteSpace: 'nowrap' } }, [String(r.popularity), varSpan(r.popularityVariation)]),
                        el('td', { className: 'num', style: { whiteSpace: 'nowrap' } }, [`${r.fame}%`, varSpan(r.fameVariation, '%')])
                    ])))
                ])));
            };

            const inpFrom = el('input', { type: 'date', className: 'ppm-input', value: state.from, onChange: (e) => { state.from = e.target.value; rebuildTable(); } });
            const inpTo = el('input', { type: 'date', className: 'ppm-input', value: state.to, onChange: (e) => { state.to = e.target.value; rebuildTable(); } });
            const inpCity = el('input', { type: 'text', className: 'ppm-input', placeholder: tUtils('Ex.: Londres', 'E.g.: London'), value: state.city, onInput: (e) => { state.city = e.target.value; rebuildTable(); } });

            const panel = makePanel(tUtils('Shows em estádio com fama e popularidade', 'Stadium shows with fame & popularity'), state.loading && !state.snap ? makeSkeleton(5) : el('div', {}, [
                el('div', { className: 'ppm-filters' }, [
                    el('div', { className: 'ppm-field' }, [el('label', { text: tUtils('De', 'From') }), inpFrom]),
                    el('div', { className: 'ppm-field' }, [el('label', { text: tUtils('Até', 'To') }), inpTo]),
                    el('div', { className: 'ppm-field', style: { flex: '1', minWidth: '120px' } }, [el('label', { text: tUtils('Filtrar por cidade', 'Filter by city') }), inpCity])
                ]),
                tableBox
            ]), makeRefreshBtn(state.loading, () => start(true)));

            wrap.replaceChildren(panel);
            rebuildTable();
        };

        const start = async (force = false) => {
            if (force) {
                clearCacheKey(`shows:${artistId}`);
                clearCacheKey(`popularity:${artistId}`);
                clearTimedFetchCache(gameUrl(`Artist/UpcomingPerformances/${artistId}`));
                clearTimedFetchCache(gameUrl(`Artist/Popularity/${artistId}`));
            }
            state.loading = true;
            state.error = null;
            draw();
            try {
                const shows = await fetchShows(artistId, signal);
                const pop = await fetchPopularity(artistId, signal);
                if (!signal.aborted) {
                    state.snap = syncSnapshots(artistId, shows, pop.cities);
                    state.loading = false;
                    draw();
                }
            } catch (err) {
                if (!signal.aborted) {
                    state.error = err;
                    state.loading = false;
                    draw();
                }
            }
        };

        void start(false);
    }

    function renderRecordsTab(root, artistId, kind, signal) {
        const wrap = el('div', { className: 'ppm-stack' });
        root.replaceChildren(wrap);
        const label = kind === 'single'
            ? { title: tUtils('Singles recentes', 'Recent singles'), one: 'Single', empty: tUtils('Nenhum single lançado encontrado.', 'No released singles found.') }
            : { title: tUtils('Álbuns recentes', 'Recent albums'), one: tUtils('Álbum', 'Album'), empty: tUtils('Nenhum álbum lançado encontrado.', 'No released albums found.') };
        let subTab = 'last';

        const stockForecast = (r) => {
            if (r.stock <= 0) return { text: tUtils('Esgotado', 'Out of stock'), cls: 'tone-err' };
            if (r.lastSell <= 0) return { text: tUtils('Sem venda', 'No sales'), cls: 'ppm-muted' };
            const days = Math.floor(r.stock / r.lastSell);
            if (days <= 2) return { text: `~${days}d`, cls: 'tone-err' };
            if (days <= 5) return { text: `~${days}d`, cls: 'tone-warn' };
            return { text: `~${days}d`, cls: 'ppm-muted' };
        };

        const draw = (overview, loading, err) => {
            if (err) {
                wrap.replaceChildren(makeError(err, () => start(true)));
                return;
            }
            const records = overview?.records ?? [];
            const recsInProg = overview?.recordsInProgress ?? [];
            const tracksInProg = overview?.tracksInProgress ?? [];
            const soldRecently = records.filter((r) => r.lastSell > 0);
            const lastDate = soldRecently[0]?.lastSellDate;

            if (overview && soldRecently.length === 0 && subTab === 'last') subTab = 'stock';

            let bodyNode;
            if (loading && !overview) {
                bodyNode = makeSkeleton(4);
            } else if (records.length === 0) {
                bodyNode = el('p', { className: 'ppm-muted', text: label.empty });
            } else {
                const subSeg = el('div', { className: 'ppm-seg', style: { marginBottom: '9px' } }, [
                    ['last', tUtils('Última venda', 'Last sale')],
                    ['stock', tUtils('Estoque', 'Stock')],
                    ['total', tUtils('Vendas totais', 'Total sales')]
                ].map(([val, lbl]) => el('button', {
                    type: 'button',
                    className: subTab === val ? 'active' : '',
                    text: lbl,
                    onClick: () => { subTab = val; draw(overview, loading, null); }
                })));

                let contentNode;
                if (subTab === 'last') {
                    contentNode = soldRecently.length === 0
                        ? el('p', { className: 'ppm-muted', text: tUtils('Nenhuma venda recente registrada nos últimos lançamentos.', 'No recent sales recorded in the latest releases.') })
                        : el('div', { className: 'ppm-stack', style: { gap: '6px' } }, [
                            el('div', { className: 'ppm-muted', text: fmtUtils('Vendas em {dt}', 'Sales on {dt}', { dt: lastDate ? formatDate(lastDate) : tUtils('data não disponível', 'date unavailable') }) }),
                            makeBarList(soldRecently.map((r) => ({ label: r.title, value: r.lastSell })))
                        ]);
                } else if (subTab === 'stock') {
                    contentNode = el('div', { className: 'ppm-table-wrap' }, el('table', { className: 'ppm-table' }, [
                        el('thead', {}, el('tr', {}, [
                            el('th', { text: label.one }),
                            el('th', { className: 'right', text: tUtils('Estoque', 'Stock') }),
                            el('th', { className: 'right', text: tUtils('Previsão', 'Forecast') })
                        ])),
                        el('tbody', {}, records.map((r) => {
                            const fc = stockForecast(r);
                            return el('tr', {}, [
                                el('td', { text: r.title, style: { fontWeight: 600 } }),
                                el('td', { className: 'num right', text: r.stock.toLocaleString(localeUtils()) }),
                                el('td', { className: `num right ${fc.cls}`, text: fc.text })
                            ]);
                        }))
                    ]));
                } else {
                    contentNode = makeBarList(records.map((r) => ({ label: r.title, value: r.sells })));
                }
                bodyNode = el('div', {}, [subSeg, contentNode]);
            }

            const cards = [makePanel(label.title, bodyNode, makeRefreshBtn(loading, () => start(true)))];

            if (recsInProg.length > 0 || tracksInProg.length > 0) {
                cards.push(makePanel(tUtils('Em gravação / produção', 'Recording / in production'), el('div', { className: 'ppm-stack', style: { gap: '8px' } }, [
                    recsInProg.length > 0 ? el('div', {}, [
                        el('div', { className: 'ppm-muted', text: tUtils('Discos em andamento', 'Records in progress'), style: { fontWeight: 700, marginBottom: '4px' } }),
                        ...recsInProg.map((item) => el('div', { className: 'ppm-list-row' }, [
                            el('a', { className: 'ppm-link', href: gameUrl(`Artist/Record/${item.id}`), text: item.name, style: { fontWeight: 600 } }),
                            el('span', { className: 'ppm-muted', text: `${[item.type, item.release].filter(Boolean).join(' · ')}${item.submittable ? tUtils(' · Pronto p/ envio', ' · Ready to submit') : ''}` })
                        ]))
                    ]) : null,
                    tracksInProg.length > 0 ? el('div', {}, [
                        el('div', { className: 'ppm-muted', text: tUtils('Faixas em gravação', 'Tracks in recording'), style: { fontWeight: 700, marginBottom: '4px' } }),
                        el('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '5px' } }, tracksInProg.map((t) =>
                            el('a', { className: 'ppm-link ppm-stat-box', href: gameUrl(`Artist/Track/${t.id}`), text: t.name, style: { padding: '2px 7px', fontSize: '11px' } })
                        ))
                    ]) : null
                ])));
            }

            wrap.replaceChildren(...cards);
        };

        const start = async (force = false) => {
            if (force) {
                clearCacheKey(`records:single:${artistId}`);
                clearCacheKey(`records:album:${artistId}`);
                clearTimedFetchCache(gameUrl(`Artist/Records/${artistId}`));
                clearTimedFetchCache(resolveSubpageUrl(artistId, ['/Tracks/'], [/faixas|tracks/i], 'Tracks'));
            }
            draw(null, true, null);
            try {
                const res = await fetchRecordsOverview(artistId, kind, signal);
                if (!signal.aborted) draw(res, false, null);
            } catch (err) {
                if (!signal.aborted) draw(null, false, err);
            }
        };

        void start(false);
    }

    function renderLogisticsTab(root, artistId) {
        const wrap = el('div', { className: 'ppm-stack' });
        root.replaceChildren(wrap);

        const initial = readCache(`logistics:${artistId}`, reviveLogistics);
        const state = {
            data: initial?.data ?? null,
            savedAt: initial?.savedAt ?? null,
            loading: false,
            stopped: false,
            progress: null,
            error: null
        };

        const stop = () => {
            if (currentLogisticsAbort) currentLogisticsAbort.abort();
            state.loading = false;
            state.stopped = true;
            state.progress = null;
            draw();
        };

        const start = async (force = false) => {
            if (currentLogisticsAbort) currentLogisticsAbort.abort();
            const controller = new AbortController();
            currentLogisticsAbort = controller;

            if (force) {
                clearCacheKey(`logistics:${artistId}`);
                clearTimedFetchCache(resolveSubpageUrl(artistId, ['/Vehicle/'], [/transporte|ve[íi]culo|vehicle/i], 'Vehicle'));
                clearTimedFetchCache(resolveSubpageUrl(artistId, ['/Equipment/'], [/equipamento|equipment/i], 'Equipment'));
                clearTimedFetchCache(resolveSubpageUrl(artistId, ['/Crew/'], [/equipe|crew/i], 'Crew'));
                clearTimedFetchCache(resolveSubpageUrl(artistId, ['/Rider/'], [/rider/i], 'Rider'));
                clearTimedFetchCache(resolveSubpageUrl(artistId, ['/TVAppearances/', '/TV/'], [/\btv\b|televis/i], 'TVAppearances'));
                clearTimedFetchCache(resolveSubpageUrl(artistId, ['/Contracts/', '/RecordContracts/'], [/contrato|contract/i], 'Contracts'));
            }

            state.loading = true;
            state.stopped = false;
            state.error = null;
            state.progress = { step: 0, total: 6, label: tUtils('Veículo', 'Vehicle') };
            draw();

            try {
                const res = await fetchLogistics(artistId, (partial, step, total, label) => {
                    if (controller.signal.aborted) return;
                    state.data = partial;
                    state.progress = { step, total, label };
                    draw();
                }, controller.signal);
                if (!controller.signal.aborted) {
                    state.data = res;
                    state.savedAt = Date.now();
                    state.loading = false;
                    state.progress = null;
                    draw();
                }
            } catch (err) {
                if (err instanceof DOMException && err.name === 'AbortError') {
                    state.loading = false;
                    state.stopped = true;
                    state.progress = null;
                    draw();
                    return;
                }
                state.error = err;
                state.loading = false;
                state.progress = null;
                draw();
            }
        };

        const draw = () => {
            if (state.error) {
                wrap.replaceChildren(makeError(state.error, () => start(true)));
                return;
            }
            let statusText;
            if (state.loading && state.progress) {
                statusText = fmtUtils('Carregando {lbl} ({cur}/{tot}) · intervalo ~1,5–2,0s', 'Loading {lbl} ({cur}/{tot}) · delay ~1.5–2.0s', {
                    lbl: state.progress.label,
                    cur: Math.min(state.progress.step + 1, state.progress.total),
                    tot: state.progress.total
                });
            } else if (state.stopped) {
                statusText = tUtils('Carregamento interrompido pelo usuário.', 'Loading stopped by user.');
            } else if (state.data) {
                statusText = formatCacheAge(state.savedAt) ?? tUtils('Dados carregados.', 'Data loaded.');
            } else {
                statusText = tUtils('Faz 6 requisições em sequência (~9s). Os dados ficam salvos em cache por 20 min.', 'Makes 6 sequential requests (~9s). Data is cached for 20 min.');
            }

            const actionBtn = state.loading
                ? el('button', { type: 'button', className: 'ppm-btn', text: tUtils('Parar', 'Stop'), onClick: stop })
                : state.data
                    ? makeRefreshBtn(false, () => start(true))
                    : el('button', { type: 'button', className: 'ppm-btn primary', text: tUtils('Carregar logística (6 páginas)', 'Load logistics (6 pages)'), onClick: () => void start(false) });

            const banner = el('div', { className: 'ppm-banner', style: { marginBottom: 0 } }, [
                el('span', { className: 'ppm-muted', text: statusText }),
                actionBtn
            ]);

            if (!state.data) {
                wrap.replaceChildren(banner);
                return;
            }

            const d = state.data;
            const totalWatts = d.equipment.reduce((s, i) => s + i.count * (i.powerWatts ?? 0), 0);
            const stars = (v, m = 5) => (v === null ? '-' : `${v}/${m} ★`);

            const vehiclePanel = makePanel(tUtils('Veículo da turnê', 'Tour vehicle'), state.loading && !d.vehicle ? makeSkeleton(2) : !d.vehicle
                ? el('p', { className: 'ppm-muted', text: tUtils('Nenhum veículo encontrado ou acesso indisponível.', 'No vehicle found or access unavailable.') })
                : el('div', { className: 'ppm-stack', style: { gap: '4px' } }, [
                    el('div', { style: { display: 'flex', justifyContent: 'space-between', gap: '8px' } }, [
                        el('strong', { text: d.vehicle.name }),
                        el('span', { className: `num ${d.vehicle.condition !== null && d.vehicle.condition < 4 ? 'tone-warn' : ''}`, style: { fontWeight: 700 }, text: stars(d.vehicle.condition, d.vehicle.maxCondition) })
                    ]),
                    el('div', { className: 'ppm-muted', style: { display: 'flex', justifyContent: 'space-between', gap: '8px' } }, [
                        el('span', { text: fmtUtils('Local: {loc}', 'Location: {loc}', { loc: [d.vehicle.locale, d.vehicle.city].filter(Boolean).join(' · ') || '-' }) }),
                        d.vehicle.cargo !== null ? el('span', { text: fmtUtils('Carga: {pct}%', 'Cargo: {pct}%', { pct: d.vehicle.cargo }) }) : null
                    ]),
                    d.vehicle.repairCost !== null ? el('div', { className: 'tone-warn', style: { fontSize: '11px' }, text: fmtUtils('Reparo pendente: {val}', 'Pending repair: {val}', { val: formatMoney(d.vehicle.repairCost) }) }) : null
                ]));

            const crewRiderPanel = makePanel(tUtils('Equipe & Rider', 'Crew & Rider'), state.loading && !d.crew && !d.rider ? makeSkeleton(2) : !d.crew && !d.rider
                ? el('p', { className: 'ppm-muted', text: tUtils('Dados de equipe e rider indisponíveis.', 'Crew and rider data unavailable.') })
                : el('div', { className: 'ppm-stack', style: { gap: '5px' } }, [
                    d.crew ? el('div', { style: { display: 'flex', justifyContent: 'space-between', gap: '8px' } }, [
                        el('span', { text: fmtUtils('Equipe ({n} contratados)', 'Crew ({n} hired)', { n: d.crew.members.reduce((s, m) => s + m.hired, 0) }) }),
                        el('strong', { className: 'num', text: `${formatMoney(d.crew.totalWeeklyCost)}${tUtils('/sem', '/wk')}` })
                    ]) : null,
                    d.crew?.moodLabel ? el('div', { className: 'ppm-muted' }, [
                        tUtils('Humor da equipe: ', 'Crew mood: '),
                        el('strong', { text: d.crew.moodLabel, style: { color: 'var(--foreground)' } }),
                        d.crew.moodRank !== null ? ` (${d.crew.moodRank}/26)` : ''
                    ]) : null,
                    d.rider ? el('div', { style: { display: 'flex', justifyContent: 'space-between', gap: '8px', borderTop: '1px solid var(--border)', paddingTop: '4px' } }, [
                        el('span', { text: fmtUtils('Rider ({n} itens)', 'Rider ({n} items)', { n: d.rider.items.length }) }),
                        el('strong', { className: 'num', text: `${formatMoney(d.rider.totalCost)}/show` })
                    ]) : null
                ]));

            const eqPanel = makePanel(`${tUtils('Equipamentos', 'Equipment')}${d.equipment.length ? ` (${totalWatts.toLocaleString(localeUtils())} W)` : ''}`, state.loading && d.equipment.length === 0 ? makeSkeleton(3) : d.equipment.length === 0
                ? el('p', { className: 'ppm-muted', text: tUtils('Nenhum equipamento de palco encontrado.', 'No stage equipment found.') })
                : el('div', { className: 'ppm-grid-2' }, d.equipment.map((item) => el('div', { className: 'ppm-list-row' }, [
                    el('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, [
                        `${item.count}x `,
                        el('strong', { text: item.name }),
                        item.powerWatts !== null ? el('span', { className: 'ppm-muted', text: ` (${item.powerWatts}W)` }) : null
                    ]),
                    el('span', { className: `num ${item.condition !== null && item.condition < 4 ? 'tone-warn' : 'ppm-muted'}`, text: stars(item.condition, item.maxCondition) })
                ]))), null, 'ppm-span-2');

            const hasTvOrContracts = (d.tv && (d.tv.invitations.length > 0 || d.tv.scheduled.length > 0)) || d.contracts.length > 0;
            const tvPanel = makePanel(tUtils('TV & Contratos pendentes', 'TV & Pending contracts'), state.loading && !d.tv && d.contracts.length === 0 ? makeSkeleton(2) : !hasTvOrContracts
                ? el('p', { className: 'ppm-muted', text: tUtils('Nenhum convite de TV, aparição agendada ou oferta de contrato.', 'No TV invitations, scheduled appearances, or contract offers.') })
                : el('div', { className: 'ppm-stack', style: { gap: '7px' } }, [
                    d.tv?.invitations.length ? el('div', {}, [
                        el('div', { className: 'ppm-muted', style: { fontWeight: 700, marginBottom: '2px' }, text: fmtUtils('Convites de TV ({n})', 'TV invitations ({n})', { n: d.tv.invitations.length }) }),
                        ...d.tv.invitations.map((inv) => el('div', { className: 'ppm-list-row' }, [
                            el('strong', { text: inv.program }),
                            el('span', { className: 'ppm-muted', text: inv.at ? formatDateTime(inv.at) : '-' })
                        ]))
                    ]) : null,
                    d.tv?.scheduled.length ? el('div', {}, [
                        el('div', { className: 'ppm-muted', style: { fontWeight: 700, marginBottom: '2px' }, text: fmtUtils('Aparições agendadas ({n})', 'Scheduled appearances ({n})', { n: d.tv.scheduled.length }) }),
                        ...d.tv.scheduled.map((sc) => el('div', { className: 'ppm-list-row' }, [
                            el('span', {}, [el('strong', { text: sc.program }), ` · ${sc.locale}`]),
                            el('span', { className: 'ppm-muted', text: sc.at ? formatDateTime(sc.at) : '-' })
                        ]))
                    ]) : null,
                    d.contracts.length ? el('div', {}, [
                        el('div', { className: 'ppm-muted', style: { fontWeight: 700, marginBottom: '2px' }, text: fmtUtils('Ofertas de contrato ({n})', 'Contract offers ({n})', { n: d.contracts.length }) }),
                        ...d.contracts.map((c) => el('div', { className: 'ppm-list-row' }, [
                            el('span', {}, [el('strong', { text: c.company || c.title }), c.studio ? ` · ${c.studio}` : '', c.city ? ` (${c.city})` : '']),
                            c.royalty !== null ? el('strong', { text: `${c.royalty}% royalties` }) : null
                        ]))
                    ]) : null
                ]), null, 'ppm-span-2');

            wrap.replaceChildren(banner, el('div', { className: 'ppm-grid-2' }, [vehiclePanel, crewRiderPanel, eqPanel, tvPanel]));
        };

        draw();
    }

    function renderBandmatesTab(root, artistId) {
        const wrap = el('div');
        root.replaceChildren(wrap);

        const initial = readCache(`bandmates:${artistId}`);
        const state = {
            phase: initial ? 'done' : 'idle',
            members: initial?.data ?? [],
            savedAt: initial?.savedAt ?? null,
            done: 0,
            total: 0,
            current: '',
            error: null
        };

        const stop = () => {
            if (currentBandAbort) currentBandAbort.abort();
            state.phase = 'stopped';
            draw();
        };

        const collect = async () => {
            if (currentBandAbort) currentBandAbort.abort();
            const controller = new AbortController();
            currentBandAbort = controller;

            clearCacheKey(`bandmates:${artistId}`);
            state.savedAt = null;
            state.members = [];
            state.phase = 'running';
            state.done = 0;
            state.total = 0;
            state.current = '';
            state.error = null;
            draw();

            try {
                const here = parseCurrentMembers(document);
                const refs = here.length > 0 ? here : parseCurrentMembers(await fetchDocument(gameUrl(`Artist/${artistId}`), { signal: controller.signal }));
                const result = [];
                for (const [idx, ref] of refs.entries()) {
                    if (controller.signal.aborted) break;
                    state.done = idx;
                    state.total = refs.length;
                    state.current = ref.name;
                    draw();
                    try {
                        result.push(await fetchBandmate(ref, controller.signal));
                    } catch (err) {
                        if (err instanceof DOMException && err.name === 'AbortError') break;
                        result.push({ ...ref, sq: 0, friendship: 0, romance: 0, instruments: [] });
                    }
                    state.members = [...result];
                    draw();
                }
                if (!controller.signal.aborted) {
                    state.savedAt = writeCache(`bandmates:${artistId}`, result);
                    state.phase = 'done';
                    draw();
                }
            } catch (err) {
                if (err instanceof DOMException && err.name === 'AbortError') {
                    state.phase = 'stopped';
                    draw();
                    return;
                }
                state.phase = 'error';
                state.error = err;
                draw();
            }
        };

        const draw = () => {
            const running = state.phase === 'running';
            const btn = running
                ? el('button', { type: 'button', className: 'ppm-btn', text: tUtils('Parar', 'Stop'), onClick: stop })
                : el('button', {
                    type: 'button',
                    className: 'ppm-btn primary',
                    text: state.phase === 'done' || state.phase === 'stopped' ? tUtils('Coletar de novo', 'Collect again') : tUtils('Coletar dados da banda', 'Collect band data'),
                    onClick: () => void collect()
                });

            let info = '';
            if (running) info = fmtUtils('Coletando {cur}{prog} · intervalo seguro (~1,5–2,0s/página).', 'Collecting {cur}{prog} · safe delay (~1.5–2.0s/page).', { cur: state.current || tUtils('membros', 'members'), prog: state.total > 0 ? ` (${state.done + 1}/${state.total})` : '' });
            else if (state.phase === 'idle') info = tUtils('Faz várias requisições por membro com intervalo seguro (~1,5–2,0s) e salva em cache por 20 min.', 'Makes multiple requests per member with safe delay (~1.5–2.0s) and caches for 20 min.');
            else if (state.phase === 'done') info = fmtUtils('{age} (expira em 20 min).', '{age} (expires in 20 min).', { age: formatCacheAge(state.savedAt) ?? tUtils('Concluído', 'Done') });
            else if (state.phase === 'stopped') info = tUtils('Coleta interrompida pelo usuário.', 'Collection stopped by user.');

            const sorted = [...state.members].sort((a, b) => b.sq - a.sq);
            const tableNode = sorted.length === 0 ? null : el('div', { className: 'ppm-table-wrap', style: { marginTop: '8px' } }, el('table', { className: 'ppm-table' }, [
                el('thead', {}, el('tr', {}, [tUtils('Nome', 'Name'), 'SQ', tUtils('Amizade', 'Friendship'), 'Romance', tUtils('Instrumentos', 'Instruments')].map((h) => el('th', { text: h })))),
                el('tbody', {}, sorted.map((m) => el('tr', {}, [
                    el('td', {}, el('a', { className: 'ppm-link', href: gameUrl(`Character/${m.id}`), text: m.name.split(' ')[0], style: { fontWeight: 600 } })),
                    el('td', { className: 'num', text: `${m.sq}%` }),
                    el('td', { className: 'num', text: `${m.friendship}%` }),
                    el('td', { className: 'num', text: `${m.romance}%` }),
                    el('td', {}, m.instruments.length === 0 ? '-' : m.instruments.flatMap((inst, idx) => [
                        idx > 0 ? ', ' : '',
                        `${inst.name} (`,
                        el('strong', { text: String(inst.quality ?? '?') }),
                        ')'
                    ]))
                ])))
            ]));

            wrap.replaceChildren(makePanel(tUtils('Detalhes dos membros', 'Member details'), el('div', {}, [
                el('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' } }, [
                    btn,
                    info ? el('span', { className: 'ppm-muted', text: info }) : null
                ]),
                state.phase === 'error' ? el('div', { style: { marginTop: '8px' } }, makeError(state.error, () => void collect())) : null,
                tableNode
            ])));
        };

        draw();
    }

    // ---------------------------------------------------------------------
    // Montagem / Desmontagem no DOM (somente modo Adaptada + página do Artista)
    // ---------------------------------------------------------------------
    function findSummaryBox() {
        const dash = qs('[id$="_divMusicDashBoard"]', document);
        if (dash?.parentNode) {
            return dash.classList.contains('box') ? dash : (dash.closest('.box') ?? dash);
        }
        const rankingInBox = qs('#ppm-content .box td a[href*="/Artist/RankingCompetition/"], .box td a[href*="/Artist/RankingCompetition/"]', document);
        const box = rankingInBox?.closest('.box');
        return box?.parentNode ? box : null;
    }

    function applyNativeThemeVars(container, latestShows, summaryBox) {
        const refBox = latestShows ?? qs('#ppm-content .box h2', document)?.closest('.box') ?? summaryBox;
        const refH2 = latestShows?.querySelector('h2') ?? qs('#ppm-content .box h2, .box h2', document);
        if (refH2) {
            const cs = getComputedStyle(refH2);
            if (cs.backgroundColor && cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent') {
                container.style.setProperty('--ppm-h2-bg-color', cs.backgroundColor);
            }
            if (cs.backgroundImage && cs.backgroundImage !== 'none') {
                container.style.setProperty('--ppm-h2-bg-image', cs.backgroundImage);
                container.style.setProperty('--ppm-h2-bg-repeat', cs.backgroundRepeat || 'repeat-x');
                container.style.setProperty('--ppm-h2-bg-position', cs.backgroundPosition || '0 0');
                container.style.setProperty(
                    '--ppm-h2-bg-size',
                    cs.backgroundImage.includes('url(') && (!cs.backgroundSize || cs.backgroundSize === 'auto') ? 'auto 100%' : cs.backgroundSize
                );
            }
            if (cs.color) container.style.setProperty('--bar-text', cs.color);
        }
        if (refBox) {
            const boxStyle = getComputedStyle(refBox);
            if (boxStyle.backgroundColor && boxStyle.backgroundColor !== 'rgba(0, 0, 0, 0)' && boxStyle.backgroundColor !== 'transparent') {
                container.style.setProperty('--card', boxStyle.backgroundColor);
            }
        }
    }

    function cancelarTudo() {
        if (currentTabAbort) { currentTabAbort.abort(); currentTabAbort = null; }
        if (currentLogisticsAbort) { currentLogisticsAbort.abort(); currentLogisticsAbort = null; }
        if (currentBandAbort) { currentBandAbort.abort(); currentBandAbort = null; }
        if (currentActiveAbort) { currentActiveAbort.abort(); currentActiveAbort = null; }
    }

    const H2_ARTIST_ICONS = {
        shows: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/><line x1="8" y1="22" x2="16" y2="22"/></svg>',
        noticias: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2Zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2"/><path d="M18 14h-8"/><path d="M15 18h-5"/><path d="M10 6h8v4h-8V6Z"/></svg>',
        mensagem: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M13 8H7"/><path d="M17 12H7"/></svg>',
        membros: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="3"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 5.75"/></svg>',
        artista: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>'
    };

    const SIDE_SUB_ICONS = {
        shows: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/><line x1="8" y1="22" x2="16" y2="22"/></svg>',
        producoes: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="2.5"/></svg>',
        roadies: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/></svg>',
        somenteMembros: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
        mercado: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>'
    };

    function ensureSummaryStyles() {
        if (document.getElementById(SUMMARY_STYLE_ID)) return;
        const st = document.createElement('style');
        st.id = SUMMARY_STYLE_ID;
        st.textContent = `
            .pm-ar-h2-icon {
                display: none;
            }
            body.pm-utils-modo-adaptado .pm-ar-h2-icon {
                display: inline-flex;
                align-items: center;
                vertical-align: middle;
                margin-left: 6px;
                margin-top: -2px;
                color: currentColor;
                opacity: 0.92;
                pointer-events: none;
            }
            body.pm-utils-modo-adaptado .pm-ar-h2-icon svg {
                display: block;
            }
            .pm-ar-side-icon {
                display: none;
            }
            body.pm-utils-modo-adaptado .pm-ar-side-sub {
                display: flex !important;
                align-items: center !important;
                justify-content: flex-start !important;
                gap: 6px !important;
                margin: 8px 0 4px 0 !important;
                padding: 3px 8px !important;
                border-radius: 5px !important;
                background-color: var(--pm-ar-side-bg-color, #5d6f76) !important;
                background-image: var(--pm-ar-side-bg-image, linear-gradient(to bottom, #7a8d94, #586970)) !important;
                background-repeat: var(--pm-ar-side-bg-repeat, repeat-x) !important;
                background-position: var(--pm-ar-side-bg-position, 0 0) !important;
                background-size: var(--pm-ar-side-bg-size, auto 100%) !important;
                color: var(--pm-ar-side-color, #ffffff) !important;
                font-size: 11px !important;
                font-weight: 600 !important;
                line-height: 1.35 !important;
            }
            body.pm-utils-modo-adaptado .pm-ar-side-icon {
                display: inline-flex;
                align-items: center;
                color: currentColor;
                opacity: 0.92;
                pointer-events: none;
                flex-shrink: 0;
            }
            body.pm-utils-modo-adaptado .pm-ar-side-icon svg {
                display: block;
            }
            #${SUMMARY_GRID_ID} {
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 6px;
                margin: 6px 0 8px 0;
            }
            #${SUMMARY_GRID_ID}.pm-as-single {
                grid-template-columns: 1fr;
            }
            @media (max-width: 480px) {
                #${SUMMARY_GRID_ID} {
                    grid-template-columns: 1fr;
                }
            }
            #${SUMMARY_GRID_ID} .pm-as-card {
                display: flex;
                align-items: center;
                gap: 7px;
                min-width: 0;
                padding: 6px 9px;
                margin: 0 !important;
                background-color: #eeeeee;
                border: 1px solid #b5b5b5;
                border-radius: 7px;
                box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
                color: #1f2937;
                font-size: 11px;
                line-height: 1.3;
                letter-spacing: 0;
            }
            #${SUMMARY_GRID_ID}.pm-as-dark .pm-as-card {
                background-color: #2a3438;
                border-color: rgba(255, 255, 255, 0.16);
                color: #e7ecee;
            }
            #${SUMMARY_GRID_ID} .pm-as-icon {
                width: 22px;
                height: 22px;
                border-radius: 6px;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                flex-shrink: 0;
            }
            #${SUMMARY_GRID_ID} .pm-as-icon svg {
                display: block;
                width: 13px;
                height: 13px;
            }
            #${SUMMARY_GRID_ID} .pm-as-icon.founding { background: #e0e7ff; color: #4338ca; border: 1px solid #c7d2fe; }
            #${SUMMARY_GRID_ID} .pm-as-icon.hometown { background: #ccfbf1; color: #0f766e; border: 1px solid #99f6e4; }
            #${SUMMARY_GRID_ID} .pm-as-icon.ranking { background: #ffedd5; color: #c2410c; border: 1px solid #fed7aa; }
            #${SUMMARY_GRID_ID} .pm-as-icon.cash { background: #dcfce7; color: #15803d; border: 1px solid #bbf7d0; }
            #${SUMMARY_GRID_ID} .pm-as-icon.vehicle { background: #e0f2fe; color: #0369a1; border: 1px solid #bae6fd; }
            #${SUMMARY_GRID_ID} .pm-as-icon.boost { background: #fef9c3; color: #ca8a04; border: 1px solid #fde047; }
            #${SUMMARY_GRID_ID}.pm-as-dark .pm-as-icon.founding { background: rgba(67, 56, 202, 0.28); color: #a5b4fc; border-color: rgba(165, 180, 252, 0.35); }
            #${SUMMARY_GRID_ID}.pm-as-dark .pm-as-icon.hometown { background: rgba(15, 118, 110, 0.28); color: #5eead4; border-color: rgba(94, 234, 212, 0.35); }
            #${SUMMARY_GRID_ID}.pm-as-dark .pm-as-icon.ranking { background: rgba(194, 65, 12, 0.28); color: #fb923c; border-color: rgba(251, 146, 60, 0.35); }
            #${SUMMARY_GRID_ID}.pm-as-dark .pm-as-icon.cash { background: rgba(21, 128, 61, 0.28); color: #4ade80; border-color: rgba(74, 222, 128, 0.35); }
            #${SUMMARY_GRID_ID}.pm-as-dark .pm-as-icon.vehicle { background: rgba(3, 105, 161, 0.28); color: #38bdf8; border-color: rgba(56, 189, 248, 0.35); }
            #${SUMMARY_GRID_ID}.pm-as-dark .pm-as-icon.boost { background: rgba(202, 138, 4, 0.28); color: #facc15; border-color: rgba(250, 204, 21, 0.38); }
            #${SUMMARY_GRID_ID} .pm-as-label {
                font-weight: 700;
            }
            #${SUMMARY_GRID_ID} .pm-as-content {
                flex: 1;
                min-width: 0;
                display: flex;
                align-items: center;
                gap: 5px;
                flex-wrap: nowrap;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            #${SUMMARY_GRID_ID} .pm-as-boost-track {
                flex: 1;
                min-width: 68px;
                max-width: 112px;
                height: 7px;
                border-radius: 999px;
                background: #d5dce0;
                border: 1px solid #b9c2c8;
                overflow: hidden;
                box-shadow: inset 0 1px 1px rgba(0, 0, 0, 0.08);
            }
            #${SUMMARY_GRID_ID}.pm-as-dark .pm-as-boost-track {
                background: #1f272a;
                border-color: rgba(255, 255, 255, 0.16);
            }
            #${SUMMARY_GRID_ID} .pm-as-boost-fill {
                height: 100%;
                border-radius: 999px;
                background: linear-gradient(90deg, #eab308 0%, #f59e0b 100%);
                transition: width 0.2s ease;
            }
            #${SUMMARY_GRID_ID} .pm-as-boost-pct {
                font-size: 11px;
                font-weight: 700;
                font-variant-numeric: tabular-nums;
                flex-shrink: 0;
            }
            #${SUMMARY_GRID_ID} .pm-as-content > div[class*="rogressBar" i] {
                width: 88px !important;
                max-width: 100%;
                margin: 0 !important;
                flex: 0 1 88px;
            }
            #${SUMMARY_GRID_ID} .pm-as-content a {
                text-decoration: none;
            }
            #${SUMMARY_GRID_ID} .pm-as-content a:hover {
                text-decoration: underline;
            }
            #${MEMBERS_WRAP_ID} {
                margin-top: 2px;
            }
            #${MEMBERS_WRAP_ID} .pm-am-topbar {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                margin-bottom: 7px;
            }
            #${MEMBERS_WRAP_ID} .pm-am-count {
                font-size: 10px;
                font-weight: 600;
                color: #5b6a71;
            }
            #${MEMBERS_WRAP_ID}.pm-am-dark .pm-am-count {
                color: #9fb0b7;
            }
            #${MEMBERS_WRAP_ID} .pm-am-seg {
                display: inline-flex;
                background: #e5e8eb;
                border: 1px solid #c5cdd2;
                border-radius: 5px;
                padding: 1px;
                gap: 2px;
            }
            #${MEMBERS_WRAP_ID}.pm-am-dark .pm-am-seg {
                background: #222a2e;
                border-color: rgba(255, 255, 255, 0.14);
            }
            #${MEMBERS_WRAP_ID} .pm-am-seg button {
                border: 0;
                border-radius: 4px;
                padding: 2px 7px;
                background: transparent;
                color: #475569;
                font: inherit;
                font-size: 10px;
                font-weight: 600;
                cursor: pointer;
            }
            #${MEMBERS_WRAP_ID}.pm-am-dark .pm-am-seg button {
                color: #9fb0b7;
            }
            #${MEMBERS_WRAP_ID} .pm-am-seg button.active {
                background: #ffffff;
                color: #111827;
                box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08);
            }
            #${MEMBERS_WRAP_ID}.pm-am-dark .pm-am-seg button.active {
                background: #36434a;
                color: #ffffff;
            }
            #${MEMBERS_WRAP_ID} .pm-am-grid {
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 7px;
            }
            #${MEMBERS_WRAP_ID} .pm-am-grid.is-gallery {
                grid-template-columns: repeat(3, minmax(0, 1fr));
            }
            @media (max-width: 500px) {
                #${MEMBERS_WRAP_ID} .pm-am-grid {
                    grid-template-columns: 1fr;
                }
                #${MEMBERS_WRAP_ID} .pm-am-grid.is-gallery {
                    grid-template-columns: repeat(2, minmax(0, 1fr));
                }
            }
            #${MEMBERS_WRAP_ID} .pm-am-card {
                display: flex;
                align-items: flex-start;
                gap: 8px;
                min-width: 0;
                padding: 7px 8px;
                background-color: #f7f8f9;
                border: 1px solid #c5cdd2;
                border-radius: 7px;
                box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
                color: #1f2937;
            }
            #${MEMBERS_WRAP_ID}.pm-am-dark .pm-am-card {
                background-color: #323e42;
                border-color: rgba(255, 255, 255, 0.16);
                color: #e7ecee;
            }
            #${MEMBERS_WRAP_ID} .pm-am-card.is-leader {
                grid-column: 1 / -1;
                background-color: #f9fafb;
                border-color: #b7c2c9;
            }
            #${MEMBERS_WRAP_ID}.pm-am-dark .pm-am-card.is-leader {
                background-color: #374449;
                border-color: rgba(255, 255, 255, 0.24);
            }
            #${MEMBERS_WRAP_ID} .pm-am-grid.is-gallery .pm-am-card {
                grid-column: auto;
                flex-direction: column;
                align-items: center;
                text-align: center;
                gap: 6px;
                padding: 7px;
            }
            #${MEMBERS_WRAP_ID} .pm-am-photo-wrap {
                position: relative;
                flex-shrink: 0;
                width: 56px;
                height: 72px;
                border-radius: 6px;
                overflow: hidden;
                border: 1px solid #cbd2d9;
                background: #dfe4e8;
            }
            #${MEMBERS_WRAP_ID} .pm-am-card.is-leader .pm-am-photo-wrap {
                width: 64px;
                height: 82px;
            }
            #${MEMBERS_WRAP_ID} .pm-am-grid.is-gallery .pm-am-photo-wrap {
                width: 100%;
                height: 112px;
            }
            #${MEMBERS_WRAP_ID}.pm-am-dark .pm-am-photo-wrap {
                border-color: rgba(255, 255, 255, 0.18);
                background: #232c30;
            }
            #${MEMBERS_WRAP_ID} .pm-am-photo-wrap img {
                width: 100% !important;
                height: 100% !important;
                object-fit: cover !important;
                object-position: center 20% !important;
                display: block !important;
                margin: 0 !important;
                border: 0 !important;
                border-radius: 0 !important;
            }
            #${MEMBERS_WRAP_ID} .pm-am-id-hover {
                position: absolute;
                right: 3px;
                bottom: 3px;
                padding: 1px 4px;
                border-radius: 4px;
                background: rgba(15, 23, 42, 0.78);
                color: #f8fafc;
                font-size: 9px;
                font-weight: 600;
                opacity: 0;
                transition: opacity 0.15s ease;
                pointer-events: none;
            }
            #${MEMBERS_WRAP_ID} .pm-am-card:hover .pm-am-id-hover {
                opacity: 1;
            }
            #${MEMBERS_WRAP_ID} .pm-am-info {
                flex: 1;
                min-width: 0;
                width: 100%;
                display: flex;
                flex-direction: column;
                gap: 3px;
            }
            #${MEMBERS_WRAP_ID} .pm-am-head {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 6px;
                min-width: 0;
            }
            #${MEMBERS_WRAP_ID} .pm-am-grid.is-gallery .pm-am-head {
                justify-content: center;
                flex-wrap: wrap;
            }
            #${MEMBERS_WRAP_ID} .pm-am-nick {
                font-size: 11px;
                font-weight: 700;
                color: #111827;
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
            }
            #${MEMBERS_WRAP_ID}.pm-am-dark .pm-am-nick {
                color: #f3f6f7;
            }
            #${MEMBERS_WRAP_ID} .pm-am-id-inline {
                font-size: 9.5px;
                color: #64748b;
                font-variant-numeric: tabular-nums;
                flex-shrink: 0;
            }
            #${MEMBERS_WRAP_ID}.pm-am-dark .pm-am-id-inline {
                color: #9fb0b7;
            }
            #${MEMBERS_WRAP_ID} .pm-am-name-row {
                display: flex;
                align-items: center;
                flex-wrap: wrap;
                gap: 5px;
                font-size: 10.5px;
            }
            #${MEMBERS_WRAP_ID} .pm-am-grid.is-gallery .pm-am-name-row {
                justify-content: center;
            }
            #${MEMBERS_WRAP_ID} .pm-am-name-row a {
                font-weight: 600;
                text-decoration: none;
            }
            #${MEMBERS_WRAP_ID} .pm-am-name-row a:hover {
                text-decoration: underline;
            }
            #${MEMBERS_WRAP_ID} .pm-am-leader-pill {
                display: inline-block;
                padding: 1px 5px;
                border-radius: 4px;
                background: #fef3c7;
                color: #b45309;
                border: 1px solid #fde68a;
                font-size: 9px;
                font-weight: 700;
                line-height: 1.3;
                white-space: nowrap;
            }
            #${MEMBERS_WRAP_ID}.pm-am-dark .pm-am-leader-pill {
                background: rgba(180, 83, 9, 0.28);
                color: #fbbf24;
                border-color: rgba(251, 191, 36, 0.35);
            }
            #${MEMBERS_WRAP_ID} .pm-am-oldest-pill {
                display: inline-block;
                padding: 1px 5px;
                border-radius: 4px;
                background: #e0f2fe;
                color: #0369a1;
                border: 1px solid #bae6fd;
                font-size: 9px;
                font-weight: 700;
                line-height: 1.3;
                white-space: nowrap;
            }
            #${MEMBERS_WRAP_ID}.pm-am-dark .pm-am-oldest-pill {
                background: rgba(14, 116, 144, 0.32);
                color: #67e8f9;
                border-color: rgba(103, 232, 249, 0.35);
            }
            #${MEMBERS_WRAP_ID} .pm-am-roles {
                display: flex;
                flex-wrap: wrap;
                gap: 3px;
                margin-top: 1px;
            }
            #${MEMBERS_WRAP_ID} .pm-am-grid.is-gallery .pm-am-roles {
                justify-content: center;
            }
            #${MEMBERS_WRAP_ID} .pm-am-role-pill {
                display: inline-block;
                padding: 1px 5px;
                border-radius: 4px;
                background: #e8edf1;
                color: #334155;
                border: 1px solid #d5dde3;
                font-size: 9.5px;
                line-height: 1.3;
            }
            #${MEMBERS_WRAP_ID}.pm-am-dark .pm-am-role-pill {
                background: #273236;
                color: #cbd5e1;
                border-color: rgba(255, 255, 255, 0.14);
            }
            #${MEMBERS_WRAP_ID} .pm-am-since {
                font-size: 9.5px;
                color: #64748b;
                margin-top: 1px;
            }
            #${MEMBERS_WRAP_ID}.pm-am-dark .pm-am-since {
                color: #9fb0b7;
            }
        `;
        document.head.appendChild(st);
    }

    function cleanClonedContent(node) {
        const clone = node.cloneNode(true);
        for (const rem of clone.querySelectorAll('script, img, .sortkey')) rem.remove();
        const out = document.createElement('div');
        out.className = 'pm-as-content';
        while (clone.firstChild) {
            const child = clone.firstChild;
            clone.removeChild(child);
            if (child.nodeType === Node.TEXT_NODE) {
                const txt = child.textContent.replace(/\s+/g, ' ');
                if (!txt.trim()) continue;
                out.appendChild(document.createTextNode(txt.trimStart()));
            } else {
                out.appendChild(child);
            }
        }
        return out;
    }

    function classifySummaryItem(cell) {
        if (cell.querySelector('a[href*="/Artist/RankingCompetition/"]')) return 'ranking';
        if (cell.querySelector('div[class*="rogressBar" i], a[href*="/Artist/PowerBoost/"]')) return 'boost';
        if (cell.querySelector('a[href*="/Artist/Vehicle/"]') || /estacionad|viajando|parked|travel/i.test(textOf(cell))) return 'vehicle';
        if (/M\$/i.test(textOf(cell)) || cell.querySelector('a[href*="/Artist/Economics/"], a[href*="/Economics/"]')) return 'cash';
        return null;
    }

    function findSummaryCellByIcon(summaryBox, iconHint) {
        const img = qsa('td img', summaryBox).find((elImg) => (elImg.getAttribute('src') || '').includes(iconHint));
        const nextTd = img?.closest('td')?.nextElementSibling;
        return nextTd && nextTd.tagName === 'TD' ? nextTd : null;
    }

    function enhanceBoostContent(rawCell, content) {
        const bar = content.querySelector('div[class*="rogressBar" i]');
        const link = content.querySelector('a[href*="/PowerBoost/"]') ?? content.querySelector('a');
        let pct = null;
        if (bar) {
            const m = textOf(bar).match(/(\d+(?:[.,]\d+)?)\s*%/);
            if (m) pct = Math.max(0, Math.min(100, parseFloat(m[1].replace(',', '.'))));
        }
        if (pct === null && rawCell) {
            const sortVal = parseInt(textOf(rawCell.querySelector('.sortkey')), 10);
            if (!Number.isNaN(sortVal)) pct = Math.max(0, Math.min(100, sortVal));
            else pct = parseProgressValue(rawCell);
        }
        if (pct === null) return;

        const track = document.createElement('div');
        track.className = 'pm-as-boost-track';
        track.title = `${Math.round(pct)}%`;
        const fill = document.createElement('div');
        fill.className = 'pm-as-boost-fill';
        fill.style.width = `${pct}%`;
        track.appendChild(fill);

        const pctSpan = document.createElement('span');
        pctSpan.className = 'pm-as-boost-pct';
        pctSpan.textContent = `${Math.round(pct)}%`;

        content.replaceChildren(track, pctSpan);
        if (link) content.appendChild(link);
    }

    function findArtistIntroParagraph(summaryBox) {
        const root = summaryBox?.parentNode ?? document.getElementById('ppm-content') ?? document.body;
        return qsa('p', root).find((p) => {
            if (p.closest('[id$="_divLatestShows"], [id$="_divCurrentMembers"], #pm-artist-summary-cards')) return false;
            const txt = textOf(p);
            return (
                /\b(?:na estrada desde|on the road since|started(?:\s+out)?\s+on)\s+\d{1,2}\/\d{1,2}\/\d{4}\b/i.test(txt) ||
                Boolean(qs('a[href*="/City/"]', p) && /cidade natal|home\s*(?:city|town)/i.test(txt))
            );
        }) ?? null;
    }

    function extrairEAdaptarIntro(summaryBox, found) {
        const introP = findArtistIntroParagraph(summaryBox);
        if (!introP) return;

        if (!introP.hasAttribute('data-pm-artist-intro-orig')) {
            introP.setAttribute('data-pm-artist-intro-orig', introP.innerHTML);
        }

        const origHtml = introP.getAttribute('data-pm-artist-intro-orig') || introP.innerHTML;
        const temp = document.createElement('div');
        temp.innerHTML = origHtml;
        const fullText = textOf(temp);

        const dateMatch = /\b(?:na estrada desde|on the road since|started(?:\s+out)?\s+on)\s+(\d{1,2}\/\d{1,2}\/\d{4})\b/i.exec(fullText);
        if (dateMatch?.[1]) {
            const content = el('div', { className: 'pm-as-content' }, [
                el('span', { className: 'pm-as-label', text: tUtils('Fundação:', 'Founded:') }),
                el('span', { text: dateMatch[1] })
            ]);
            found.set('founding', content);
        }

        const cityLink = qs('a[href*="/City/"]', temp);
        if (cityLink) {
            const content = el('div', { className: 'pm-as-content' }, [
                el('span', { className: 'pm-as-label', text: tUtils('Cidade Natal:', 'Hometown:') }),
                cityLink.cloneNode(true)
            ]);
            found.set('hometown', content);
        }

        const cleaned = fullText
            .replace(/\s*(?:Na estrada desde|On the road since|Started(?:\s+out)?\s+on)[^.]*\./gi, '')
            .replace(/\s*(?:A cidade natal deste artista [ée]|This artist's home\s*(?:city|town) is|The home city of this artist is)[^.]*\./gi, '')
            .replace(/\s+/g, ' ')
            .trim();

        if (cleaned) {
            introP.textContent = cleaned;
        }
    }

    function montarResumoAdaptado(summaryBox) {
        if (!summaryBox?.parentNode || document.getElementById(SUMMARY_GRID_ID)) return;

        const found = new Map();
        extrairEAdaptarIntro(summaryBox, found);

        const iconMap = [
            ['ranking', 'TinyIcon_StarQuality'],
            ['cash', 'TinyIcon_Cash'],
            ['vehicle', 'TinyIcon_Bus'],
            ['boost', 'TinyIcon_Flash']
        ];
        for (const [kind, iconHint] of iconMap) {
            const td = findSummaryCellByIcon(summaryBox, iconHint);
            if (!td) continue;
            const content = cleanClonedContent(td);
            if (kind === 'boost') enhanceBoostContent(td, content);
            if (content.textContent.trim() || content.querySelector('div[class*="rogressBar" i], .pm-as-boost-track')) {
                found.set(kind, content);
            }
        }

        if (!found.has('ranking') && !found.has('cash') && !found.has('vehicle') && !found.has('boost')) {
            const cells = qsa('td', summaryBox);
            const candidates = cells.length > 0 ? cells : qsa('p, li, div', summaryBox).filter((d) => d.children.length <= 3);
            for (let i = 0; i < candidates.length; i++) {
                const cell = candidates[i];
                const kind = classifySummaryItem(cell);
                if (!kind || found.has(kind)) continue;

                const content = cleanClonedContent(cell);
                if (kind === 'boost' && !content.querySelector('a[href*="/PowerBoost/"]') && candidates[i + 1]?.querySelector('a[href*="/PowerBoost/"]')) {
                    const nextContent = cleanClonedContent(candidates[i + 1]);
                    while (nextContent.firstChild) content.appendChild(nextContent.firstChild);
                }
                if (kind === 'boost') enhanceBoostContent(cell, content);
                if (!content.textContent.trim() && !content.querySelector('div[class*="rogressBar" i], .pm-as-boost-track')) continue;
                found.set(kind, content);
            }
        }

        if (found.size === 0) return;

        ensureSummaryStyles();
        const grid = document.createElement('div');
        grid.id = SUMMARY_GRID_ID;
        grid.className = `pm-ba-ignore${isDarkSkin() ? ' pm-as-dark' : ''}${found.size === 1 ? ' pm-as-single' : ''}`;

        const ORDER = [
            { key: 'founding', icon: ICONS.flag, title: tUtils('Fundação', 'Founded') },
            { key: 'hometown', icon: ICONS.cityHall, title: tUtils('Cidade Natal', 'Hometown') },
            { key: 'ranking', icon: ICONS.trophy, title: tUtils('Ranking', 'Ranking') },
            { key: 'cash', icon: ICONS.wallet, title: tUtils('Caixa da banda', 'Band cash') },
            { key: 'vehicle', icon: ICONS.compassBus, title: tUtils('Transporte', 'Transport') },
            { key: 'boost', icon: ICONS.flame, title: 'Power Boost' }
        ];

        for (const item of ORDER) {
            const content = found.get(item.key);
            if (!content) continue;
            const card = document.createElement('div');
            card.className = 'pm-as-card';
            const badge = document.createElement('span');
            badge.className = `pm-as-icon ${item.key}`;
            badge.title = item.title;
            badge.innerHTML = item.icon;
            card.appendChild(badge);
            card.appendChild(content);
            grid.appendChild(card);
        }

        summaryBox.setAttribute('data-pm-artist-summary-orig', '1');
        summaryBox.style.setProperty('display', 'none', 'important');
        summaryBox.parentNode.insertBefore(grid, summaryBox);
    }

    function restaurarResumoOriginal() {
        const grid = document.getElementById(SUMMARY_GRID_ID);
        if (grid) grid.remove();
        const orig = qs('[data-pm-artist-summary-orig="1"]', document);
        if (orig) orig.style.removeProperty('display');
        const origIntro = qs('[data-pm-artist-intro-orig]', document);
        if (origIntro) {
            origIntro.innerHTML = origIntro.getAttribute('data-pm-artist-intro-orig') || origIntro.innerHTML;
            origIntro.removeAttribute('data-pm-artist-intro-orig');
        }
    }

    function identificarTipoIconeArtista(titulo, box) {
        const t = String(titulo || '').replace(/\s+/g, ' ').trim();
        if (/[úu]ltimos\s+shows|latest\s+shows|recent\s+shows/i.test(t) || box?.id?.endsWith('_divLatestShows')) return 'shows';
        if (/not[íi]cias\s+(?:sobre\s+o\s+|do\s+)?artista|artist\s+news/i.test(t)) return 'noticias';
        if (/mensagem\s+aos\s+f[ãa]s|message\s+to\s+fans|fan\s+message/i.test(t)) return 'mensagem';
        if (/^(?:membros(?:\s+atuais)?|(?:current\s+)?members)$/i.test(t) || box?.id?.endsWith('_divCurrentMembers')) return 'membros';
        if (/^(?:artista|artist)$/i.test(t) && box && (box.closest('#ppm-sidemenu') || box.querySelector('a[href*="/Artist/"]'))) return 'artista';
        return '';
    }

    function identificarSubtituloMenuArtista(texto) {
        const t = String(texto || '').replace(/\s+/g, ' ').trim();
        if (/^(?:shows|performances)$/i.test(t)) return 'shows';
        if (/^(?:produ[çc][õo]es|productions?)$/i.test(t)) return 'producoes';
        if (/^(?:roadies|tour\s+crew)$/i.test(t)) return 'roadies';
        if (/^(?:somente\s+membros|members\s+only)$/i.test(t)) return 'somenteMembros';
        if (/^(?:mercado\s+de\s+can[çc][õo]es|song\s+market)$/i.test(t)) return 'mercado';
        return '';
    }

    function estilizarSubtitulosMenuArtista(box, h2) {
        const cs = getComputedStyle(h2);
        if (cs.backgroundColor && cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent') {
            box.style.setProperty('--pm-ar-side-bg-color', cs.backgroundColor);
        }
        if (cs.backgroundImage && cs.backgroundImage !== 'none') {
            box.style.setProperty('--pm-ar-side-bg-image', cs.backgroundImage);
            box.style.setProperty('--pm-ar-side-bg-repeat', cs.backgroundRepeat || 'repeat-x');
            box.style.setProperty('--pm-ar-side-bg-position', cs.backgroundPosition || '0 0');
            box.style.setProperty(
                '--pm-ar-side-bg-size',
                cs.backgroundImage.includes('url(') && (!cs.backgroundSize || cs.backgroundSize === 'auto') ? 'auto 100%' : cs.backgroundSize
            );
        }
        if (cs.color) box.style.setProperty('--pm-ar-side-color', cs.color);

        for (const node of qsa('h3, h4, h5, dt, strong, b, p, div', box)) {
            if (node === h2 || node.closest('h2') || node.querySelector('a, h3, h4, h5')) continue;
            const clone = node.cloneNode(true);
            for (const ic of clone.querySelectorAll('.pm-ar-side-icon')) ic.remove();
            const subTipo = identificarSubtituloMenuArtista(clone.textContent);
            if (!subTipo) continue;

            node.classList.add('pm-ar-side-sub');
            const existente = node.querySelector('.pm-ar-side-icon');
            if (existente && existente.dataset.pmArSubIcon === subTipo) continue;
            if (existente) existente.remove();

            const span = document.createElement('span');
            span.className = 'pm-ar-side-icon';
            span.dataset.pmArSubIcon = subTipo;
            span.setAttribute('aria-hidden', 'true');
            span.innerHTML = SIDE_SUB_ICONS[subTipo] || '';
            node.appendChild(span);
        }
    }

    function aplicarIconesArtista() {
        if (lerModoVisual() !== 'adaptada') return;
        ensureSummaryStyles();
        const raizes = [document.getElementById('ppm-content'), document.getElementById('ppm-sidemenu')].filter(Boolean);
        for (const raiz of raizes) {
            for (const box of qsa('.box', raiz)) {
                if (box.id === SUMMARY_GRID_ID || box.closest(`#${HOST_ID}`)) continue;
                const h2 = qs(':scope > h2', box) ?? qs('h2', box);
                if (!h2) continue;
                const tipo = identificarTipoIconeArtista(h2.textContent, box);
                if (!tipo) continue;
                const existente = h2.querySelector('.pm-ar-h2-icon');
                if (!existente || existente.dataset.pmArIcon !== tipo) {
                    if (existente) existente.remove();
                    const span = document.createElement('span');
                    span.className = 'pm-ar-h2-icon';
                    span.dataset.pmArIcon = tipo;
                    span.setAttribute('aria-hidden', 'true');
                    span.innerHTML = H2_ARTIST_ICONS[tipo] || '';
                    h2.appendChild(span);
                }
                if (tipo === 'artista') {
                    estilizarSubtitulosMenuArtista(box, h2);
                }
            }
        }
    }

    function removerIconesArtista() {
        for (const span of qsa('.pm-ar-h2-icon, .pm-ar-side-icon', document)) span.remove();
        for (const sub of qsa('.pm-ar-side-sub', document)) sub.classList.remove('pm-ar-side-sub');
    }

    function lerLayoutMembros() {
        try {
            return localStorage.getItem(STORAGE_KEY_MEMBERS_LAYOUT) === 'gallery' ? 'gallery' : 'cards';
        } catch (_) {
            return 'cards';
        }
    }

    function salvarLayoutMembros(layout) {
        try {
            localStorage.setItem(STORAGE_KEY_MEMBERS_LAYOUT, layout === 'gallery' ? 'gallery' : 'cards');
        } catch (_) {}
    }

    function findMemberPortraitUrl(row) {
        const isBadUrl = (u) => !u || /tinyicon|report|warning|alert|spacer|blank|pixel|transparent/i.test(u);

        // 1. Procura <img> real de retrato (ignora ícones pequenos / botão de denúncia)
        const imgs = qsa('img', row).filter((img) => {
            const src = img.getAttribute('src') || img.src || '';
            if (isBadUrl(src)) return false;
            if (img.closest('a[href*="Report" i], a[onclick*="report" i], a[href*="Ignore" i]')) return false;
            const cs = getComputedStyle(img);
            if (cs.display === 'none' || cs.visibility === 'hidden') return false;
            const attrW = parseInt(img.getAttribute('width') || '0', 10);
            const w = img.naturalWidth || img.clientWidth || attrW;
            if (w > 0 && w <= 36) return false;
            return true;
        });
        if (imgs.length > 0) {
            imgs.sort((a, b) => (b.naturalWidth || b.clientWidth || 0) - (a.naturalWidth || a.clientWidth || 0));
            return imgs[0].src || imgs[0].getAttribute('src');
        }

        // 2. Procura elemento com background-image (como Popmundo renderiza avatares em listas)
        const bgCandidates = qsa('div, span, a', row).filter((node) => {
            if (node.classList.contains('idHolder')) return false;
            if (node.closest('a[href*="Report" i], a[onclick*="report" i]')) return false;
            const bg = node.style.backgroundImage || getComputedStyle(node).backgroundImage;
            if (!bg || bg === 'none' || !bg.includes('url(') || isBadUrl(bg)) return false;
            const rect = node.getBoundingClientRect();
            return (rect.width === 0 && rect.height === 0) || (rect.width >= 36 && rect.height >= 36);
        });
        if (bgCandidates.length > 0) {
            bgCandidates.sort((a, b) => {
                const ra = a.getBoundingClientRect();
                const rb = b.getBoundingClientRect();
                return (rb.width * rb.height) - (ra.width * ra.height);
            });
            const bg = bgCandidates[0].style.backgroundImage || getComputedStyle(bgCandidates[0]).backgroundImage;
            const m = bg.match(/url\(["']?([^"')]+)["']?\)/i);
            if (m?.[1]) return m[1];
        }

        return null;
    }

    function extrairMembrosParaCards(membersDiv) {
        const rows = qsa('.clear', membersDiv);
        const candidates = rows.length > 0 ? rows : qsa('p', membersDiv).filter((p) => qs("a[href*='/Character/']", p));
        const list = [];

        for (const row of candidates) {
            const p = row.tagName === 'P' ? row : qs('p', row);
            const charLink = qs("a[href*='/Character/']", p ?? row);
            if (!charLink) continue;

            const charName = textOf(charLink);
            const idFromHolder = textOf(qs('.idHolder', row));
            const idNum = idFromHolder || String(trailingId(charLink.getAttribute('href')) || '');
            const nickEl = qs('strong, b', p ?? row);
            const nickname = textOf(nickEl);
            const portraitUrl = findMemberPortraitUrl(row);

            const parts = String((p ?? row).innerHTML || '')
                .split(/<br\s*\/?>/i)
                .map((part) => {
                    const tmp = document.createElement('div');
                    tmp.innerHTML = part;
                    return textOf(tmp);
                })
                .filter(Boolean)
                .filter((line) => line !== nickname && line !== charName);

            let isLeader = false;
            let leaderLabel = '';
            let sinceLine = '';
            const roles = [];

            for (const line of parts) {
                if (/^(?:l[íi]der(?:\s+da\s+banda)?|(?:band\s+)?leader)$/i.test(line)) {
                    isLeader = true;
                    leaderLabel = line;
                } else if (/(?:membro\s+desde|member\s+since|since\s+\d|desde\s+\d)/i.test(line)) {
                    sinceLine = line;
                } else {
                    for (const r of line.split(/\s*\/\s*/)) {
                        const cleanRole = r.trim();
                        if (cleanRole) roles.push(cleanRole);
                    }
                }
            }

            list.push({
                rowEl: row,
                id: idNum,
                nickname,
                name: charName,
                href: charLink.getAttribute('href') || '#',
                img: portraitUrl ? (() => {
                    const im = document.createElement('img');
                    im.src = portraitUrl;
                    im.alt = charName;
                    return im;
                })() : null,
                isLeader,
                leaderLabel: leaderLabel || tUtils('Líder da banda', 'Band leader'),
                roles,
                sinceLine
            });
        }
        return list;
    }

    function parseMemberSinceTimestamp(sinceLine) {
        const txt = String(sinceLine || '').trim();
        if (!txt) return null;
        let m = txt.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
        if (m) {
            const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
            return Number.isNaN(dt.getTime()) ? null : dt.getTime();
        }
        m = txt.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
        if (m) {
            let p1 = Number(m[1]);
            let p2 = Number(m[2]);
            const y = Number(m[3]);
            if (p2 > 12 && p1 <= 12) {
                const tmp = p1;
                p1 = p2;
                p2 = tmp;
            }
            const dt = new Date(y, p2 - 1, p1);
            return Number.isNaN(dt.getTime()) ? null : dt.getTime();
        }
        return null;
    }

    function montarMembrosAdaptados() {
        const membersDiv = qs("[id$='_divCurrentMembers']", document);
        if (!membersDiv || document.getElementById(MEMBERS_WRAP_ID)) return;

        const members = extrairMembrosParaCards(membersDiv);
        if (members.length === 0) return;

        ensureSummaryStyles();

        for (const m of members) {
            m.rowEl.setAttribute('data-pm-member-orig', '1');
            m.rowEl.style.setProperty('display', 'none', 'important');
        }

        const wrap = document.createElement('div');
        wrap.id = MEMBERS_WRAP_ID;
        wrap.className = `pm-ba-ignore${isDarkSkin() ? ' pm-am-dark' : ''}`;

        let layout = lerLayoutMembros();

        const topbar = document.createElement('div');
        topbar.className = 'pm-am-topbar';

        const countSpan = document.createElement('span');
        countSpan.className = 'pm-am-count';
        countSpan.textContent = members.length === 1
            ? fmtUtils('{n} integrante', '{n} member', { n: members.length })
            : fmtUtils('{n} integrantes', '{n} members', { n: members.length });

        const seg = document.createElement('div');
        seg.className = 'pm-am-seg';
        const btnCards = document.createElement('button');
        btnCards.type = 'button';
        btnCards.textContent = tUtils('Cards', 'Cards');
        const btnGallery = document.createElement('button');
        btnGallery.type = 'button';
        btnGallery.textContent = tUtils('Galeria', 'Gallery');

        const grid = document.createElement('div');
        grid.className = 'pm-am-grid';

        const syncLayoutUi = () => {
            btnCards.classList.toggle('active', layout === 'cards');
            btnGallery.classList.toggle('active', layout === 'gallery');
            grid.classList.toggle('is-gallery', layout === 'gallery');
        };

        btnCards.onclick = () => {
            layout = 'cards';
            salvarLayoutMembros(layout);
            syncLayoutUi();
        };
        btnGallery.onclick = () => {
            layout = 'gallery';
            salvarLayoutMembros(layout);
            syncLayoutUi();
        };

        seg.appendChild(btnCards);
        seg.appendChild(btnGallery);
        topbar.appendChild(countSpan);
        topbar.appendChild(seg);

        const timestamps = members.map(m => parseMemberSinceTimestamp(m.sinceLine));
        const validTimestamps = timestamps.filter(ts => ts !== null);
        const minSinceTs = validTimestamps.length > 1 ? Math.min(...validTimestamps) : null;
        const maxSinceTs = validTimestamps.length > 1 ? Math.max(...validTimestamps) : null;
        const hasDistinctOldest = minSinceTs !== null && maxSinceTs !== null && minSinceTs < maxSinceTs;

        members.forEach((m, idx) => {
            m.isOldest = Boolean(hasDistinctOldest && timestamps[idx] === minSinceTs);
        });

        const orderedMembers = [
            ...members.filter(m => m.isLeader),
            ...members.filter(m => !m.isLeader)
        ];

        for (const m of orderedMembers) {
            const card = document.createElement('div');
            card.className = `pm-am-card${m.isLeader ? ' is-leader' : ''}`;

            const photoWrap = document.createElement('div');
            photoWrap.className = 'pm-am-photo-wrap';
            if (m.img) {
                m.img.removeAttribute('width');
                m.img.removeAttribute('height');
                photoWrap.appendChild(m.img);
            }
            if (m.id) {
                const hoverId = document.createElement('span');
                hoverId.className = 'pm-am-id-hover';
                hoverId.textContent = `#${m.id}`;
                photoWrap.appendChild(hoverId);
            }

            const info = document.createElement('div');
            info.className = 'pm-am-info';

            const head = document.createElement('div');
            head.className = 'pm-am-head';

            if (m.nickname) {
                const primaryLabel = document.createElement('span');
                primaryLabel.className = 'pm-am-nick';
                primaryLabel.textContent = m.nickname;
                head.appendChild(primaryLabel);
            } else {
                const linkOnly = document.createElement('a');
                linkOnly.href = m.href;
                linkOnly.className = 'pm-am-nick';
                linkOnly.textContent = m.name;
                linkOnly.style.textDecoration = 'none';
                head.appendChild(linkOnly);
            }

            if (m.id) {
                const inlineId = document.createElement('span');
                inlineId.className = 'pm-am-id-inline';
                inlineId.textContent = `#${m.id}`;
                head.appendChild(inlineId);
            }

            info.appendChild(head);

            if (m.nickname || m.isLeader || m.isOldest) {
                const nameRow = document.createElement('div');
                nameRow.className = 'pm-am-name-row';
                if (m.nickname) {
                    const link = document.createElement('a');
                    link.href = m.href;
                    link.textContent = m.name;
                    nameRow.appendChild(link);
                }
                if (m.isLeader) {
                    const pill = document.createElement('span');
                    pill.className = 'pm-am-leader-pill';
                    pill.textContent = m.leaderLabel;
                    nameRow.appendChild(pill);
                }
                if (m.isOldest) {
                    const oldestPill = document.createElement('span');
                    oldestPill.className = 'pm-am-oldest-pill';
                    oldestPill.textContent = tUtils('Mais antigo', 'Oldest member');
                    nameRow.appendChild(oldestPill);
                }
                info.appendChild(nameRow);
            }

            if (m.roles.length > 0) {
                const rolesWrap = document.createElement('div');
                rolesWrap.className = 'pm-am-roles';
                for (const role of m.roles) {
                    const rp = document.createElement('span');
                    rp.className = 'pm-am-role-pill';
                    rp.textContent = role;
                    rolesWrap.appendChild(rp);
                }
                info.appendChild(rolesWrap);
            }

            if (m.sinceLine) {
                const since = document.createElement('div');
                since.className = 'pm-am-since';
                since.textContent = m.sinceLine;
                info.appendChild(since);
            }

            card.appendChild(photoWrap);
            card.appendChild(info);
            grid.appendChild(card);
        }

        syncLayoutUi();
        wrap.appendChild(topbar);
        wrap.appendChild(grid);
        membersDiv.appendChild(wrap);
    }

    function restaurarMembrosOriginal() {
        const wrap = document.getElementById(MEMBERS_WRAP_ID);
        if (wrap) wrap.remove();
        for (const orig of qsa('[data-pm-member-orig="1"]', document)) {
            orig.style.removeProperty('display');
            orig.removeAttribute('data-pm-member-orig');
        }
    }

    function desmontar() {
        cancelarTudo();
        removerIconesArtista();
        restaurarMembrosOriginal();
        restaurarResumoOriginal();
        const existing = document.getElementById(HOST_ID);
        if (existing) existing.remove();
    }

    function montar() {
        if (lerModoVisual() !== 'adaptada') return;
        aplicarIconesArtista();
        if (!estaNaPaginaInicialArtista()) return;
        montarMembrosAdaptados();
        if (document.getElementById(HOST_ID)) return;

        const artistId = getArtistId();
        if (!artistId) return;

        const summaryBox = findSummaryBox();
        const latestShows = qs("[id$='_divLatestShows']", document);
        if (!summaryBox?.parentNode && !latestShows?.parentNode) return;

        if (summaryBox) {
            montarResumoAdaptado(summaryBox);
        }

        const host = document.createElement('div');
        host.id = HOST_ID;
        host.style.display = 'block';
        host.style.margin = '10px 0';

        if (summaryBox?.parentNode) {
            summaryBox.parentNode.insertBefore(host, summaryBox.nextSibling);
        } else {
            latestShows.parentNode.insertBefore(host, latestShows);
        }

        const shadow = host.attachShadow({ mode: 'open' });
        const styleEl = document.createElement('style');
        styleEl.textContent = SHADOW_CSS;
        shadow.appendChild(styleEl);

        const app = document.createElement('div');
        app.id = 'app';
        if (isDarkSkin()) app.classList.add('dark');
        applyNativeThemeVars(app, latestShows, summaryBox);
        shadow.appendChild(app);

        let isOpen = false;
        let activeTab = 'popularity';

        const TABS = [
            { id: 'popularity', label: tUtils('Pop e fama', 'Pop & fame'), icon: ICONS.trending },
            { id: 'shows', label: 'Shows', icon: ICONS.calendar },
            { id: 'stadiums', label: tUtils('Estádios', 'Stadiums'), icon: ICONS.building },
            { id: 'singles', label: 'Singles', icon: ICONS.disc },
            { id: 'albums', label: tUtils('Álbuns', 'Albums'), icon: ICONS.album },
            { id: 'logistics', label: tUtils('Logística', 'Logistics'), icon: ICONS.truck },
            { id: 'band', label: tUtils('Banda', 'Band'), icon: ICONS.users }
        ];

        const shell = el('div', { className: 'ppm-shell' });
        const bodyDiv = el('div', { className: 'ppm-body', style: { display: 'none' } });
        const tabsBar = el('div', { className: 'ppm-tabs' });
        const tabContent = el('div');

        const chevronSpan = el('span', { html: ICONS.chevronRight, style: { display: 'inline-flex' } });
        const rightHint = el('span', { className: 'ppm-bar-right', text: tUtils('Expandir', 'Expand') });

        const headerBtn = el('button', {
            type: 'button',
            className: 'ppm-bar closed',
            'aria-expanded': 'false',
            onClick: () => {
                isOpen = !isOpen;
                headerBtn.classList.toggle('closed', !isOpen);
                headerBtn.setAttribute('aria-expanded', String(isOpen));
                chevronSpan.innerHTML = isOpen ? ICONS.chevronDown : ICONS.chevronRight;
                rightHint.textContent = isOpen ? tUtils('Recolher', 'Collapse') : tUtils('Expandir', 'Expand');
                bodyDiv.style.display = isOpen ? 'block' : 'none';
                if (isOpen && !tabContent.hasChildNodes()) {
                    selectTab(activeTab);
                }
            }
        }, [
            el('span', { className: 'ppm-bar-left' }, [
                chevronSpan,
                el('span', { text: tUtils('Painel do artista', 'Artist dashboard') }),
                el('span', { html: ICONS.chart, style: { display: 'inline-flex', opacity: '0.92' } })
            ]),
            rightHint
        ]);

        const tabButtons = new Map();

        function selectTab(tabId) {
            activeTab = tabId;
            for (const [id, btn] of tabButtons.entries()) {
                btn.classList.toggle('active', id === tabId);
            }
            if (currentTabAbort) currentTabAbort.abort();
            if (currentLogisticsAbort) currentLogisticsAbort.abort();
            if (currentBandAbort) currentBandAbort.abort();

            currentTabAbort = new AbortController();
            const sig = currentTabAbort.signal;

            if (tabId === 'popularity') renderPopularityTab(tabContent, artistId, sig);
            else if (tabId === 'shows') renderShowsTab(tabContent, artistId, sig);
            else if (tabId === 'stadiums') renderStadiumsTab(tabContent, artistId, sig);
            else if (tabId === 'singles') renderRecordsTab(tabContent, artistId, 'single', sig);
            else if (tabId === 'albums') renderRecordsTab(tabContent, artistId, 'album', sig);
            else if (tabId === 'logistics') renderLogisticsTab(tabContent, artistId);
            else if (tabId === 'band') renderBandmatesTab(tabContent, artistId);
        }

        for (const t of TABS) {
            const b = el('button', {
                type: 'button',
                className: `ppm-tab${t.id === activeTab ? ' active' : ''}`,
                onClick: () => selectTab(t.id)
            }, [
                el('span', { html: t.icon, style: { display: 'inline-flex' } }),
                t.label
            ]);
            tabButtons.set(t.id, b);
            tabsBar.appendChild(b);
        }

        bodyDiv.appendChild(tabsBar);
        bodyDiv.appendChild(tabContent);
        shell.appendChild(headerBtn);
        shell.appendChild(bodyDiv);
        app.appendChild(shell);
    }

    function setModo(modo) {
        if (modo === 'adaptada') {
            montar();
        } else {
            desmontar();
        }
    }

    function init() {
        if (!document.body) return;
        if (window.__PM_ARTIST_DASHBOARD_LOADED__) return;
        window.__PM_ARTIST_DASHBOARD_LOADED__ = true;
        montar();
    }

    return { init, setModo };
})();
