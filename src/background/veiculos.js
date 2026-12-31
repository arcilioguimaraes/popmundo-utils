import { lerModoVisualModulo } from '../core/storage.js';
import { tUtils, fmtUtils, localeUtils } from '../core/i18n.js';

// =========================================================================
// MÓDULO ISOLADO: Veículos pessoais (/Character/Vehicles)
// Ativo no visual "Adaptada": transforma "Veículos pessoais" e
// "Viajando com veículos" em KPIs, cards com localização/cidade/último uso,
// agrupamento opcional por cidade, busca e dicas recolhíveis sem requisições
// extras.
// =========================================================================
export const ModuloVeiculos = (() => {
    const STYLE_ID = 'pm-ve-styles';
    const WRAP_ID = 'pm-ve-wrap';
    const ORIG_BAR_ID = 'pm-ve-orig-bar';
    const ORIG_HIDDEN_CLASS = 'pm-ve-orig-hidden';
    const STORAGE_KEY_LOCAL_ORIG = 'pm_utils_ve_ver_original_v1';
    const STORAGE_KEY_VIEW_MODE = 'pm_utils_ve_view_v1';
    const STORAGE_KEY_SORT_MODE = 'pm_utils_ve_sort_v1';

    const REGEX_ROTA_VEICULOS = /\/World\/Popmundo\.aspx\/Character\/(?:Personal)?Vehicles?(?:\/\d+)?\/?$/i;

    const SVG_MAP = {
        veiculo: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 17H3a1 1 0 0 1-1-1v-4a1 1 0 0 1 .4-.8L5 9l2.5-4h8L18 9l3.2 1.8a1 1 0 0 1 .8 1V16a1 1 0 0 1-1 1h-2"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/><path d="M9 17h6"/></svg>',
        local: '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 10c0 6-9 12-9 12s-9-6-9-12a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>',
        cidade: '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="10" width="7" height="11"/><rect x="14" y="4" width="7" height="17"/><path d="M10 14h4"/></svg>',
        calendario: '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>',
        bussola: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>',
        info: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>',
        seta: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>',
        setaDir: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>'
    };

    let currentSearchTerm = '';
    let tipsExpanded = false;
    const collapsedGroups = new Set();

    function limparTexto(str) {
        return String(str || '').replace(/\s+/g, ' ').trim();
    }

    function normalizarTexto(str) {
        let out = limparTexto(str).toLowerCase();
        try {
            out = out.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        } catch (_) {}
        return out;
    }

    function lerVerOriginalLocal() {
        try {
            return localStorage.getItem(STORAGE_KEY_LOCAL_ORIG) === '1';
        } catch (_) {
            return false;
        }
    }

    function salvarVerOriginalLocal(ativo) {
        try {
            localStorage.setItem(STORAGE_KEY_LOCAL_ORIG, ativo ? '1' : '0');
        } catch (_) {}
    }

    function lerViewMode() {
        try {
            const val = localStorage.getItem(STORAGE_KEY_VIEW_MODE);
            if (val === 'lista' || val === 'cidade') return val;
        } catch (_) {}
        return 'lista';
    }

    function salvarViewMode(mode) {
        try {
            localStorage.setItem(STORAGE_KEY_VIEW_MODE, mode);
        } catch (_) {}
    }

    function lerSortMode() {
        try {
            const val = localStorage.getItem(STORAGE_KEY_SORT_MODE);
            if (val === 'recente' || val === 'veiculo' || val === 'cidade' || val === 'local') return val;
        } catch (_) {}
        return 'recente';
    }

    function salvarSortMode(mode) {
        try {
            localStorage.setItem(STORAGE_KEY_SORT_MODE, mode);
        } catch (_) {}
    }

    function parseDataUsoMs(raw) {
        const s = limparTexto(raw);
        if (!s) return 0;
        const mBr = /^(\d{2})\/(\d{2})\/(\d{4})(?:[,\s]+(\d{2}):(\d{2}))?/.exec(s);
        if (mBr) {
            return new Date(
                parseInt(mBr[3], 10),
                parseInt(mBr[2], 10) - 1,
                parseInt(mBr[1], 10),
                mBr[4] ? parseInt(mBr[4], 10) : 0,
                mBr[5] ? parseInt(mBr[5], 10) : 0
            ).getTime();
        }
        const mIso = /^(\d{4})-(\d{2})-(\d{2})(?:[T,\s]+(\d{2}):(\d{2}))?/.exec(s);
        if (mIso) {
            return new Date(
                parseInt(mIso[1], 10),
                parseInt(mIso[2], 10) - 1,
                parseInt(mIso[3], 10),
                mIso[4] ? parseInt(mIso[4], 10) : 0,
                mIso[5] ? parseInt(mIso[5], 10) : 0
            ).getTime();
        }
        const fallback = Date.parse(s);
        return Number.isFinite(fallback) ? fallback : 0;
    }

    function isMainHeading(txt) {
        const n = normalizarTexto(txt);
        return /^(?:veiculos\s+pessoais|personal\s+vehicles?|vehicles?)$/.test(n);
    }

    function isTravelHeading(txt) {
        const n = normalizarTexto(txt);
        return /^(?:viajando\s+com\s+veiculos|travell?ing\s+with\s+vehicles?)$/.test(n);
    }

    function encontrarSecoesVeiculos() {
        const ppmContent = document.getElementById('ppm-content');
        if (!ppmContent) return null;

        const headings = Array.from(ppmContent.querySelectorAll('h1, h2, h3')).filter(h => !h.closest(`#${WRAP_ID}, .pm-ba-ignore`));
        const mainH = headings.find(h => isMainHeading(h.textContent));
        const travelH = headings.find(h => isTravelHeading(h.textContent));

        const path = window.location?.pathname || '';
        const routeMatch = REGEX_ROTA_VEICULOS.test(path);
        if (!mainH && !travelH) return null;
        if (!routeMatch && (!mainH || !travelH)) return null;

        const collectBoxOrRange = (h, nextH) => {
            if (!h) return { present: false, box: null, headingText: '', elements: [], paragraphs: [], table: null };
            const box = h.closest('.box');
            if (box && (!nextH || !box.contains(nextH))) {
                const table = box.querySelector('table');
                const paragraphs = Array.from(box.querySelectorAll('p'))
                    .map(p => limparTexto(p.textContent))
                    .filter(Boolean);
                return {
                    present: true,
                    box,
                    headingText: limparTexto(h.textContent),
                    elements: [box],
                    paragraphs,
                    table
                };
            }

            const elements = [];
            const paragraphs = [];
            let table = null;
            let cur = h;
            while (cur) {
                if (nextH && (cur === nextH || (cur.contains && cur.contains(nextH)))) break;
                if (cur.id === WRAP_ID || cur.id === ORIG_BAR_ID) {
                    cur = cur.nextElementSibling;
                    continue;
                }
                elements.push(cur);
                if (cur !== h) {
                    if (cur.tagName === 'P') {
                        const t = limparTexto(cur.textContent);
                        if (t) paragraphs.push(t);
                    } else if (cur.tagName === 'TABLE' && !table) {
                        table = cur;
                    } else if (cur.querySelector && !table) {
                        const innerTbl = cur.querySelector('table');
                        if (innerTbl && (!nextH || !cur.contains(nextH))) table = innerTbl;
                    }
                    if (!cur.querySelector?.('table') && cur.tagName !== 'TABLE' && cur.tagName !== 'P') {
                        const t = limparTexto(cur.textContent);
                        if (t) paragraphs.push(t);
                    }
                }
                cur = cur.nextElementSibling;
            }
            return {
                present: true,
                box: null,
                headingText: limparTexto(h.textContent),
                elements,
                paragraphs,
                table
            };
        };

        const mainSec = collectBoxOrRange(mainH, travelH);
        const travelSec = collectBoxOrRange(travelH, null);

        const origNodes = Array.from(new Set([...mainSec.elements, ...travelSec.elements])).filter(Boolean);
        const anchorNode = mainSec.box || mainH || travelSec.box || travelH || ppmContent;

        return {
            ppmContent,
            anchorNode,
            origNodes,
            mainSec,
            travelSec
        };
    }

    function extrairDadosVeiculos(secoes) {
        const vehicles = [];

        if (secoes.mainSec.table) {
            const rows = Array.from(secoes.mainSec.table.querySelectorAll('tr'));
            for (const tr of rows) {
                if (tr.querySelector('th')) continue;
                const tds = Array.from(tr.querySelectorAll('td'));
                if (tds.length < 2) continue;

                const vehLink = tds[0].querySelector('a[href]');
                const name = limparTexto(vehLink ? vehLink.textContent : tds[0].textContent);
                if (!name) continue;

                const locTd = tds[1] || null;
                const locLink = locTd ? locTd.querySelector('a[href]') : null;
                const localeName = locTd ? limparTexto(locLink ? locLink.textContent : locTd.textContent) : '';

                const cityTd = tds[2] || null;
                const cityLink = cityTd ? cityTd.querySelector('a[href]') : null;
                const cityName = cityTd ? limparTexto(cityLink ? cityLink.textContent : cityTd.textContent) : '';

                const lastUsedText = tds[3] ? limparTexto(tds[3].textContent) : '';
                const lastUsedMs = parseDataUsoMs(lastUsedText);

                vehicles.push({
                    name,
                    href: vehLink ? vehLink.getAttribute('href') : '',
                    onclickAttr: vehLink ? vehLink.getAttribute('onclick') : '',
                    localeName,
                    localeHref: locLink ? locLink.getAttribute('href') : '',
                    cityName,
                    cityHref: cityLink ? cityLink.getAttribute('href') : '',
                    lastUsedText,
                    lastUsedMs
                });
            }
        }

        const mainDesc = [];
        let emptyMsg = '';
        secoes.mainSec.paragraphs.forEach(p => {
            const norm = normalizarTexto(p);
            if (/nao\s+(?:possui|tem)\s+(?:nenhum\s+)?veiculo|do(?:es)?\s+not\s+own\s+any\s+vehicles?/i.test(norm)) {
                emptyMsg = p;
            } else {
                mainDesc.push(p);
            }
        });

        return {
            vehicles,
            mainDescription: mainDesc.join(' '),
            emptyMsg,
            travelParagraphs: secoes.travelSec.paragraphs || []
        };
    }

    function injetarEstilos() {
        if (document.getElementById(STYLE_ID)) return;
        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = `
            body.pm-utils-modo-adaptado .${ORIG_HIDDEN_CLASS} {
                display: none !important;
            }
            #${WRAP_ID} {
                margin: 8px 0 10px 0;
                padding: 12px;
                background: #f7f8f9;
                border: 1px solid #c5cdd2;
                border-radius: 8px;
                box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
                box-sizing: border-box;
                color: #1f2937;
                font-family: inherit;
            }
            #${WRAP_ID} * {
                box-sizing: border-box;
            }
            #${WRAP_ID} .pm-ve-hero {
                display: grid;
                grid-template-columns: repeat(3, minmax(0, 1fr));
                gap: 8px;
                margin-bottom: 12px;
            }
            @media (max-width: 560px) {
                #${WRAP_ID} .pm-ve-hero {
                    grid-template-columns: 1fr;
                }
            }
            #${WRAP_ID} .pm-ve-kpi {
                background: #ffffff;
                border: 1px solid #cfd6dc;
                border-radius: 7px;
                padding: 8px 10px;
                display: flex;
                flex-direction: column;
                gap: 2px;
                min-width: 0;
                overflow: hidden;
            }
            #${WRAP_ID} .pm-ve-kpi-lbl {
                font-size: 10px;
                font-weight: 600;
                color: #64748b;
                text-transform: uppercase;
                letter-spacing: 0.02em;
                line-height: 1.2;
            }
            #${WRAP_ID} .pm-ve-kpi-val {
                font-size: 13px;
                font-weight: 700;
                color: #1e293b;
                line-height: 1.25;
                overflow-wrap: anywhere;
                max-width: 100%;
            }
            #${WRAP_ID} .pm-ve-kpi-sub {
                font-size: 10.5px;
                font-weight: 600;
                color: #1866b4;
                line-height: 1.2;
                overflow-wrap: anywhere;
            }
            #${WRAP_ID} .pm-ve-section {
                background: #ffffff;
                border: 1px solid #cfd6dc;
                border-radius: 8px;
                padding: 10px 11px;
                margin-bottom: 10px;
            }
            #${WRAP_ID} .pm-ve-sec-head {
                display: flex;
                align-items: center;
                justify-content: space-between;
                flex-wrap: wrap;
                gap: 8px;
                padding-bottom: 8px;
                margin-bottom: 9px;
                border-bottom: 1px solid #e2e8f0;
            }
            #${WRAP_ID} .pm-ve-sec-head.is-compact {
                padding-bottom: 0;
                margin-bottom: 0;
                border-bottom: 0;
                cursor: pointer;
                user-select: none;
            }
            #${WRAP_ID} .pm-ve-sec-title {
                display: inline-flex;
                align-items: center;
                gap: 6px;
                font-size: 13px;
                font-weight: 700;
                color: #1e293b;
            }
            #${WRAP_ID} .pm-ve-sec-title svg {
                color: #5e7482;
                flex-shrink: 0;
            }
            #${WRAP_ID} .pm-ve-pill-count {
                display: inline-flex;
                align-items: center;
                padding: 2px 7px;
                border-radius: 999px;
                background: #eef2f5;
                border: 1px solid #cfd6dc;
                color: #334155;
                font-size: 10px;
                font-weight: 700;
            }
            #${WRAP_ID} .pm-ve-info-btn {
                display: inline-flex;
                align-items: center;
                gap: 4px;
                padding: 2px 7px;
                border-radius: 5px;
                border: 1px solid #d1d8dd;
                background: #f8fafc;
                color: #475569;
                font-size: 10px;
                font-weight: 600;
                cursor: pointer;
            }
            #${WRAP_ID} .pm-ve-info-btn:hover {
                background: #eef2f5;
                color: #1e293b;
            }
            #${WRAP_ID} .pm-ve-info-note {
                margin: 0 0 9px 0;
                padding: 7px 9px;
                border-radius: 6px;
                background: #f1f5f9;
                border: 1px solid #dce3ea;
                font-size: 11px;
                line-height: 1.45;
                color: #475569;
                display: flex;
                flex-direction: column;
                gap: 5px;
            }
            #${WRAP_ID} .pm-ve-toolbar {
                display: flex;
                align-items: center;
                justify-content: space-between;
                flex-wrap: wrap;
                gap: 7px;
                margin-bottom: 9px;
            }
            #${WRAP_ID} .pm-ve-seg {
                display: inline-flex;
                border: 1px solid #c5cdd2;
                border-radius: 6px;
                overflow: hidden;
                background: #f1f5f9;
            }
            #${WRAP_ID} .pm-ve-seg-btn {
                padding: 4px 9px;
                border: 0;
                border-right: 1px solid #c5cdd2;
                background: transparent;
                color: #475569;
                font-size: 10.5px;
                font-weight: 600;
                cursor: pointer;
            }
            #${WRAP_ID} .pm-ve-seg-btn:last-child {
                border-right: 0;
            }
            #${WRAP_ID} .pm-ve-seg-btn.is-active {
                background: #5e7482;
                color: #ffffff;
            }
            #${WRAP_ID} .pm-ve-controls-right {
                display: flex;
                align-items: center;
                flex-wrap: wrap;
                gap: 6px;
            }
            #${WRAP_ID} .pm-ve-input,
            #${WRAP_ID} .pm-ve-select {
                height: 25px;
                padding: 0 8px;
                border: 1px solid #c5cdd2;
                border-radius: 5px;
                background: #ffffff;
                color: #1e293b;
                font-size: 11px;
                outline: none;
            }
            #${WRAP_ID} .pm-ve-input {
                width: 170px;
                max-width: 100%;
            }
            #${WRAP_ID} .pm-ve-input:focus,
            #${WRAP_ID} .pm-ve-select:focus {
                border-color: #5e7482;
            }
            #${WRAP_ID} .pm-ve-grid {
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 8px;
            }
            @media (max-width: 560px) {
                #${WRAP_ID} .pm-ve-grid {
                    grid-template-columns: 1fr;
                }
            }
            #${WRAP_ID} .pm-ve-card {
                background: #f9fafb;
                border: 1px solid #cfd6dc;
                border-left: 3.5px solid #1866b4;
                border-radius: 7px;
                padding: 9px 10px;
                display: flex;
                flex-direction: column;
                gap: 7px;
                min-width: 0;
                cursor: pointer;
                transition: border-color 0.15s ease, box-shadow 0.15s ease, background 0.15s ease;
            }
            #${WRAP_ID} .pm-ve-card:hover {
                border-color: #9aa7b2;
                background: #ffffff;
                box-shadow: 0 2px 6px rgba(15, 23, 42, 0.06);
            }
            #${WRAP_ID} .pm-ve-card-top {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 7px;
                min-width: 0;
            }
            #${WRAP_ID} .pm-ve-card-title {
                display: flex;
                align-items: center;
                gap: 7px;
                min-width: 0;
                flex: 1;
            }
            #${WRAP_ID} .pm-ve-ico {
                width: 27px;
                height: 27px;
                border-radius: 6px;
                background: #e7f0fb;
                border: 1px solid #bfd4f2;
                color: #1866b4;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                flex-shrink: 0;
            }
            #${WRAP_ID} .pm-ve-name {
                font-size: 12px;
                font-weight: 700;
                line-height: 1.25;
                min-width: 0;
                word-break: break-word;
            }
            #${WRAP_ID} .pm-ve-name a {
                color: #1e293b;
                text-decoration: none;
            }
            #${WRAP_ID} .pm-ve-card:hover .pm-ve-name a {
                color: #1866b4;
                text-decoration: underline;
            }
            #${WRAP_ID} .pm-ve-arrow {
                display: inline-flex;
                align-items: center;
                justify-content: center;
                width: 20px;
                height: 20px;
                border-radius: 999px;
                background: #eef2f5;
                color: #64748b;
                flex-shrink: 0;
            }
            #${WRAP_ID} .pm-ve-card:hover .pm-ve-arrow {
                background: #e2e8f0;
                color: #1866b4;
            }
            #${WRAP_ID} .pm-ve-meta {
                display: flex;
                align-items: center;
                flex-wrap: wrap;
                gap: 5px;
            }
            #${WRAP_ID} .pm-ve-pill {
                display: inline-flex;
                align-items: center;
                gap: 4px;
                padding: 2px 7px;
                border-radius: 999px;
                background: #eef2f5;
                border: 1px solid #d5dde4;
                font-size: 10.5px;
                color: #334155;
                max-width: 100%;
            }
            #${WRAP_ID} .pm-ve-pill a {
                color: #1866b4;
                text-decoration: none;
                font-weight: 600;
            }
            #${WRAP_ID} .pm-ve-pill a:hover {
                text-decoration: underline;
            }
            #${WRAP_ID} .pm-ve-pill.is-primary-city {
                background: #ecfdf5;
                border-color: #a7f3d0;
                color: #047857;
                font-weight: 600;
            }
            #${WRAP_ID} .pm-ve-group {
                border: 1px solid #d5dde4;
                border-radius: 7px;
                overflow: hidden;
                margin-bottom: 8px;
                background: #ffffff;
            }
            #${WRAP_ID} .pm-ve-group:last-child {
                margin-bottom: 0;
            }
            #${WRAP_ID} .pm-ve-group-hdr {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                padding: 7px 10px;
                background: #eef2f5;
                border-bottom: 1px solid #d5dde4;
                cursor: pointer;
                user-select: none;
            }
            #${WRAP_ID} .pm-ve-group.is-collapsed .pm-ve-group-hdr {
                border-bottom: 0;
            }
            #${WRAP_ID} .pm-ve-group-left {
                display: inline-flex;
                align-items: center;
                gap: 6px;
                font-size: 12px;
                font-weight: 700;
                color: #1e293b;
            }
            #${WRAP_ID} .pm-ve-group-left a {
                color: #1866b4;
                text-decoration: none;
            }
            #${WRAP_ID} .pm-ve-group-left a:hover {
                text-decoration: underline;
            }
            #${WRAP_ID} .pm-ve-chev {
                display: inline-flex;
                color: #64748b;
                transition: transform 0.15s ease;
            }
            #${WRAP_ID} .pm-ve-group.is-collapsed .pm-ve-chev,
            #${WRAP_ID} .pm-ve-chev.is-collapsed {
                transform: rotate(-90deg);
            }
            #${WRAP_ID} .pm-ve-group-body {
                padding: 8px;
            }
            #${WRAP_ID} .pm-ve-group.is-collapsed .pm-ve-group-body {
                display: none;
            }
            #${WRAP_ID} .pm-ve-empty {
                padding: 12px;
                text-align: center;
                font-size: 11.5px;
                color: #64748b;
                background: #f8fafc;
                border: 1px dashed #cbd5e1;
                border-radius: 6px;
            }
            #${WRAP_ID} .pm-ve-footer,
            #${ORIG_BAR_ID} {
                display: flex;
                justify-content: flex-end;
                margin-top: 6px;
            }
            .pm-ve-orig-btn {
                padding: 4px 10px;
                border-radius: 5px;
                border: 1px solid #b8c2ca;
                background: #eef2f5;
                color: #334155;
                font-size: 11px;
                font-weight: 600;
                cursor: pointer;
            }
            .pm-ve-orig-btn:hover {
                background: #e2e8f0;
                color: #0f172a;
            }
        `;
        (document.head || document.documentElement).appendChild(style);
    }

    function criarLink(text, href, onclickAttr) {
        if (!href) {
            const sp = document.createElement('span');
            sp.textContent = text;
            return sp;
        }
        const a = document.createElement('a');
        a.href = href;
        if (onclickAttr) a.setAttribute('onclick', onclickAttr);
        a.textContent = text;
        return a;
    }

    function criarCardVeiculo(item, { hideCity = false, isCityPrimary = false } = {}) {
        const card = document.createElement('div');
        card.className = 'pm-ve-card';

        const top = document.createElement('div');
        top.className = 'pm-ve-card-top';

        const titleWrap = document.createElement('div');
        titleWrap.className = 'pm-ve-card-title';

        const ico = document.createElement('span');
        ico.className = 'pm-ve-ico';
        ico.innerHTML = SVG_MAP.veiculo;

        const nameEl = document.createElement('div');
        nameEl.className = 'pm-ve-name';
        const mainLink = criarLink(item.name, item.href, item.onclickAttr);
        nameEl.appendChild(mainLink);

        titleWrap.appendChild(ico);
        titleWrap.appendChild(nameEl);
        top.appendChild(titleWrap);

        if (item.href && mainLink.tagName === 'A') {
            const arrow = document.createElement('span');
            arrow.className = 'pm-ve-arrow';
            arrow.innerHTML = SVG_MAP.setaDir;
            top.appendChild(arrow);

            card.addEventListener('click', (e) => {
                if (e.target && e.target.closest('a')) return;
                mainLink.click();
            });
        } else {
            card.style.cursor = 'default';
        }

        card.appendChild(top);

        const meta = document.createElement('div');
        meta.className = 'pm-ve-meta';

        if (item.localeName) {
            const locPill = document.createElement('span');
            locPill.className = 'pm-ve-pill';
            locPill.innerHTML = SVG_MAP.local;
            locPill.appendChild(criarLink(item.localeName, item.localeHref));
            meta.appendChild(locPill);
        }

        if (!hideCity && item.cityName) {
            const cityPill = document.createElement('span');
            cityPill.className = 'pm-ve-pill';
            cityPill.innerHTML = SVG_MAP.cidade;
            cityPill.appendChild(criarLink(item.cityName, item.cityHref));
            meta.appendChild(cityPill);
        }

        if (item.lastUsedText) {
            const datePill = document.createElement('span');
            datePill.className = `pm-ve-pill${isCityPrimary ? ' is-primary-city' : ''}`;
            datePill.innerHTML = SVG_MAP.calendario;
            const dSpan = document.createElement('span');
            dSpan.textContent = isCityPrimary
                ? `${item.lastUsedText} • ${tUtils('Prioritário na cidade', 'Active in city')}`
                : item.lastUsedText;
            datePill.appendChild(dSpan);
            meta.appendChild(datePill);
        }

        card.appendChild(meta);
        return card;
    }

    function ordenarVeiculos(list, sortMode) {
        const loc = localeUtils();
        const copy = [...list];
        copy.sort((a, b) => {
            if (sortMode === 'veiculo') {
                return a.name.localeCompare(b.name, loc, { sensitivity: 'base' });
            }
            if (sortMode === 'cidade') {
                return a.cityName.localeCompare(b.cityName, loc, { sensitivity: 'base' })
                    || a.name.localeCompare(b.name, loc, { sensitivity: 'base' });
            }
            if (sortMode === 'local') {
                return a.localeName.localeCompare(b.localeName, loc, { sensitivity: 'base' })
                    || a.name.localeCompare(b.name, loc, { sensitivity: 'base' });
            }
            return (b.lastUsedMs - a.lastUsedMs)
                || a.name.localeCompare(b.name, loc, { sensitivity: 'base' });
        });
        return copy;
    }

    function restaurarOriginal() {
        const oldWrap = document.getElementById(WRAP_ID);
        if (oldWrap) oldWrap.remove();
        const oldBar = document.getElementById(ORIG_BAR_ID);
        if (oldBar) oldBar.remove();
        document.querySelectorAll(`.${ORIG_HIDDEN_CLASS}`).forEach(el => {
            el.classList.remove(ORIG_HIDDEN_CLASS);
        });
    }

    function renderizar() {
        if (lerModoVisualModulo('veiculos') !== 'adaptada') {
            restaurarOriginal();
            return;
        }

        const secoes = encontrarSecoesVeiculos();
        if (!secoes) {
            restaurarOriginal();
            return;
        }

        injetarEstilos();
        restaurarOriginal();

        if (lerVerOriginalLocal()) {
            const bar = document.createElement('div');
            bar.id = ORIG_BAR_ID;
            bar.className = 'pm-ba-ignore';
            const btnBack = document.createElement('button');
            btnBack.type = 'button';
            btnBack.className = 'pm-ve-orig-btn';
            btnBack.textContent = tUtils('Voltar ao visual adaptado', 'Back to adapted view');
            btnBack.onclick = () => {
                salvarVerOriginalLocal(false);
                renderizar();
            };
            bar.appendChild(btnBack);
            secoes.anchorNode.parentNode.insertBefore(bar, secoes.anchorNode);
            return;
        }

        const dados = extrairDadosVeiculos(secoes);

        secoes.origNodes.forEach(node => {
            if (node && node.classList) node.classList.add(ORIG_HIDDEN_CLASS);
        });

        const wrap = document.createElement('div');
        wrap.id = WRAP_ID;
        wrap.className = 'pm-ba-ignore';

        const totalVeiculos = dados.vehicles.length;
        const cidadesMap = new Map();
        dados.vehicles.forEach(v => {
            const cNorm = normalizarTexto(v.cityName);
            if (!cNorm) return;
            if (!cidadesMap.has(cNorm)) cidadesMap.set(cNorm, []);
            cidadesMap.get(cNorm).push(v);
        });

        // Identifica qual veículo é o prioritário em cidades com 2+ veículos
        const primaryInMultiCity = new Set();
        cidadesMap.forEach(list => {
            if (list.length < 2) return;
            const sorted = [...list].sort((a, b) => b.lastUsedMs - a.lastUsedMs);
            if (sorted[0] && sorted[0].lastUsedMs > 0) {
                primaryInMultiCity.add(sorted[0]);
            }
        });

        const latestVehicle = [...dados.vehicles].sort((a, b) => b.lastUsedMs - a.lastUsedMs)[0] || null;

        // 1. Hero KPIs
        const hero = document.createElement('div');
        hero.className = 'pm-ve-hero';
        const kpis = [
            { lbl: tUtils('Veículos', 'Vehicles'), val: String(totalVeiculos), sub: '' },
            { lbl: tUtils('Cidades', 'Cities'), val: String(cidadesMap.size), sub: '' },
            {
                lbl: tUtils('Último uso', 'Last used'),
                val: latestVehicle && latestVehicle.lastUsedText ? latestVehicle.lastUsedText : '—',
                sub: latestVehicle ? latestVehicle.name : ''
            }
        ];
        kpis.forEach(k => {
            const box = document.createElement('div');
            box.className = 'pm-ve-kpi';
            const l = document.createElement('span');
            l.className = 'pm-ve-kpi-lbl';
            l.textContent = k.lbl;
            const v = document.createElement('span');
            v.className = 'pm-ve-kpi-val';
            v.textContent = k.val;
            box.appendChild(l);
            box.appendChild(v);
            if (k.sub) {
                const sub = document.createElement('span');
                sub.className = 'pm-ve-kpi-sub';
                sub.textContent = k.sub;
                box.appendChild(sub);
            }
            hero.appendChild(box);
        });
        wrap.appendChild(hero);

        // 2. Seção: Veículos pessoais
        if (secoes.mainSec.present) {
            const sec = document.createElement('div');
            sec.className = 'pm-ve-section';

            const head = document.createElement('div');
            head.className = 'pm-ve-sec-head';

            const title = document.createElement('div');
            title.className = 'pm-ve-sec-title';
            title.innerHTML = SVG_MAP.veiculo;
            const titleTxt = document.createElement('span');
            titleTxt.textContent = secoes.mainSec.headingText || tUtils('Veículos pessoais', 'Personal vehicles');
            title.appendChild(titleTxt);

            const right = document.createElement('div');
            right.style.cssText = 'display:inline-flex;align-items:center;gap:6px;';
            const pillCount = document.createElement('span');
            pillCount.className = 'pm-ve-pill-count';
            pillCount.textContent = String(totalVeiculos);
            right.appendChild(pillCount);

            let infoNote = null;
            if (dados.mainDescription) {
                infoNote = document.createElement('div');
                infoNote.className = 'pm-ve-info-note';
                infoNote.style.display = 'none';
                infoNote.textContent = dados.mainDescription;

                const infoBtn = document.createElement('button');
                infoBtn.type = 'button';
                infoBtn.className = 'pm-ve-info-btn';
                infoBtn.innerHTML = `${SVG_MAP.info}<span>${tUtils('Sobre', 'Info')}</span>`;
                infoBtn.onclick = () => {
                    infoNote.style.display = infoNote.style.display === 'none' ? 'flex' : 'none';
                };
                right.appendChild(infoBtn);
            }

            head.appendChild(title);
            head.appendChild(right);
            sec.appendChild(head);
            if (infoNote) sec.appendChild(infoNote);

            const toolbar = document.createElement('div');
            toolbar.className = 'pm-ve-toolbar';

            const seg = document.createElement('div');
            seg.className = 'pm-ve-seg';
            const viewOptions = [
                { id: 'lista', label: tUtils('Lista', 'List') },
                { id: 'cidade', label: tUtils('Por Cidade', 'By City') }
            ];
            let activeView = lerViewMode();
            const segBtns = [];

            const controlsRight = document.createElement('div');
            controlsRight.className = 'pm-ve-controls-right';

            const searchInput = document.createElement('input');
            searchInput.type = 'search';
            searchInput.className = 'pm-ve-input';
            searchInput.value = currentSearchTerm;
            searchInput.placeholder = tUtils('Filtrar veículo, local ou cidade...', 'Filter vehicle, locale or city...');

            const sortSelect = document.createElement('select');
            sortSelect.className = 'pm-ve-select';
            const sortOpts = [
                { val: 'recente', lbl: tUtils('Ordem: Último uso', 'Sort: Last used') },
                { val: 'veiculo', lbl: tUtils('Ordem: Veículo (A-Z)', 'Sort: Vehicle (A-Z)') },
                { val: 'cidade', lbl: tUtils('Ordem: Cidade (A-Z)', 'Sort: City (A-Z)') },
                { val: 'local', lbl: tUtils('Ordem: Localização (A-Z)', 'Sort: Location (A-Z)') }
            ];
            let activeSort = lerSortMode();
            sortOpts.forEach(opt => {
                const o = document.createElement('option');
                o.value = opt.val;
                o.textContent = opt.lbl;
                if (opt.val === activeSort) o.selected = true;
                sortSelect.appendChild(o);
            });

            controlsRight.appendChild(searchInput);
            controlsRight.appendChild(sortSelect);

            const contentArea = document.createElement('div');

            function renderVehiclesList() {
                contentArea.innerHTML = '';
                const qNorm = normalizarTexto(currentSearchTerm);
                const filtered = dados.vehicles.filter(v => {
                    if (!qNorm) return true;
                    return (
                        normalizarTexto(v.name).includes(qNorm) ||
                        normalizarTexto(v.localeName).includes(qNorm) ||
                        normalizarTexto(v.cityName).includes(qNorm)
                    );
                });

                pillCount.textContent = qNorm ? `${filtered.length}/${totalVeiculos}` : String(totalVeiculos);

                if (!filtered.length) {
                    const empty = document.createElement('div');
                    empty.className = 'pm-ve-empty';
                    empty.textContent = totalVeiculos
                        ? tUtils('Nenhum veículo encontrado com esse filtro.', 'No vehicle matches this filter.')
                        : (dados.emptyMsg || tUtils('Você não possui veículos pessoais no momento.', 'You do not own any personal vehicles right now.'));
                    contentArea.appendChild(empty);
                    return;
                }

                const sorted = ordenarVeiculos(filtered, activeSort);

                if (activeView === 'lista') {
                    const grid = document.createElement('div');
                    grid.className = 'pm-ve-grid';
                    sorted.forEach(v => grid.appendChild(criarCardVeiculo(v, {
                        isCityPrimary: primaryInMultiCity.has(v)
                    })));
                    contentArea.appendChild(grid);
                    return;
                }

                const byCity = new Map();
                sorted.forEach(v => {
                    const lbl = v.cityName || tUtils('Sem cidade', 'No city');
                    const key = `cidade:${normalizarTexto(lbl)}`;
                    if (!byCity.has(key)) {
                        byCity.set(key, { key, label: lbl, href: v.cityHref, items: [] });
                    }
                    byCity.get(key).items.push(v);
                });

                const groups = Array.from(byCity.values());
                const loc = localeUtils();
                groups.sort((a, b) => a.label.localeCompare(b.label, loc, { sensitivity: 'base' }));

                groups.forEach(grp => {
                    const grpEl = document.createElement('div');
                    grpEl.className = `pm-ve-group${collapsedGroups.has(grp.key) ? ' is-collapsed' : ''}`;

                    const hdr = document.createElement('div');
                    hdr.className = 'pm-ve-group-hdr';

                    const left = document.createElement('div');
                    left.className = 'pm-ve-group-left';
                    const ico = document.createElement('span');
                    ico.style.cssText = 'display:inline-flex;color:#5e7482;';
                    ico.innerHTML = SVG_MAP.cidade;
                    left.appendChild(ico);
                    left.appendChild(criarLink(grp.label, grp.href));

                    const grpRight = document.createElement('div');
                    grpRight.style.cssText = 'display:inline-flex;align-items:center;gap:6px;';
                    const grpCount = document.createElement('span');
                    grpCount.className = 'pm-ve-pill-count';
                    grpCount.textContent = grp.items.length === 1
                        ? fmtUtils('{n} veículo', '{n} vehicle', { n: grp.items.length })
                        : fmtUtils('{n} veículos', '{n} vehicles', { n: grp.items.length });
                    const chev = document.createElement('span');
                    chev.className = 'pm-ve-chev';
                    chev.innerHTML = SVG_MAP.seta;
                    grpRight.appendChild(grpCount);
                    grpRight.appendChild(chev);

                    hdr.appendChild(left);
                    hdr.appendChild(grpRight);

                    hdr.addEventListener('click', (e) => {
                        if (e.target && e.target.closest('a')) return;
                        if (collapsedGroups.has(grp.key)) collapsedGroups.delete(grp.key);
                        else collapsedGroups.add(grp.key);
                        grpEl.classList.toggle('is-collapsed', collapsedGroups.has(grp.key));
                    });

                    const gBody = document.createElement('div');
                    gBody.className = 'pm-ve-group-body';
                    const grid = document.createElement('div');
                    grid.className = 'pm-ve-grid';
                    grp.items.forEach(v => grid.appendChild(criarCardVeiculo(v, {
                        hideCity: true,
                        isCityPrimary: primaryInMultiCity.has(v)
                    })));
                    gBody.appendChild(grid);

                    grpEl.appendChild(hdr);
                    grpEl.appendChild(gBody);
                    contentArea.appendChild(grpEl);
                });
            }

            viewOptions.forEach(vOpt => {
                const b = document.createElement('button');
                b.type = 'button';
                b.className = `pm-ve-seg-btn${vOpt.id === activeView ? ' is-active' : ''}`;
                b.textContent = vOpt.label;
                b.onclick = () => {
                    activeView = vOpt.id;
                    salvarViewMode(activeView);
                    segBtns.forEach(btn => btn.classList.toggle('is-active', btn === b));
                    renderVehiclesList();
                };
                segBtns.push(b);
                seg.appendChild(b);
            });

            searchInput.addEventListener('input', () => {
                currentSearchTerm = searchInput.value || '';
                renderVehiclesList();
            });

            sortSelect.addEventListener('change', () => {
                activeSort = sortSelect.value || 'recente';
                salvarSortMode(activeSort);
                renderVehiclesList();
            });

            toolbar.appendChild(seg);
            toolbar.appendChild(controlsRight);
            sec.appendChild(toolbar);
            sec.appendChild(contentArea);
            renderVehiclesList();

            wrap.appendChild(sec);
        }

        // 3. Seção: Viajando com veículos (recolhível)
        if (secoes.travelSec.present && dados.travelParagraphs.length > 0) {
            const sec = document.createElement('div');
            sec.className = 'pm-ve-section';

            const head = document.createElement('div');
            head.className = 'pm-ve-sec-head is-compact';

            const title = document.createElement('div');
            title.className = 'pm-ve-sec-title';
            title.innerHTML = SVG_MAP.bussola;
            const titleTxt = document.createElement('span');
            titleTxt.textContent = secoes.travelSec.headingText || tUtils('Viajando com veículos', 'Travelling with vehicles');
            title.appendChild(titleTxt);

            const right = document.createElement('div');
            right.style.cssText = 'display:inline-flex;align-items:center;gap:6px;';
            const pill = document.createElement('span');
            pill.className = 'pm-ve-pill-count';
            pill.textContent = tUtils('Dicas de viagem', 'Travel tips');
            const chev = document.createElement('span');
            chev.className = `pm-ve-chev${tipsExpanded ? '' : ' is-collapsed'}`;
            chev.innerHTML = SVG_MAP.seta;
            right.appendChild(pill);
            right.appendChild(chev);

            head.appendChild(title);
            head.appendChild(right);
            sec.appendChild(head);

            const bodyTips = document.createElement('div');
            bodyTips.className = 'pm-ve-info-note';
            bodyTips.style.display = tipsExpanded ? 'flex' : 'none';
            bodyTips.style.marginTop = '9px';
            bodyTips.style.marginBottom = '0';

            dados.travelParagraphs.forEach(txt => {
                const pEl = document.createElement('p');
                pEl.style.margin = '0';
                pEl.textContent = txt;
                bodyTips.appendChild(pEl);
            });
            sec.appendChild(bodyTips);

            head.addEventListener('click', () => {
                tipsExpanded = !tipsExpanded;
                bodyTips.style.display = tipsExpanded ? 'flex' : 'none';
                chev.classList.toggle('is-collapsed', !tipsExpanded);
            });

            wrap.appendChild(sec);
        }

        const footer = document.createElement('div');
        footer.className = 'pm-ve-footer';
        const btnOrig = document.createElement('button');
        btnOrig.type = 'button';
        btnOrig.className = 'pm-ve-orig-btn';
        btnOrig.textContent = tUtils('Ver original', 'View original');
        btnOrig.onclick = () => {
            salvarVerOriginalLocal(true);
            renderizar();
        };
        footer.appendChild(btnOrig);
        wrap.appendChild(footer);

        secoes.anchorNode.parentNode.insertBefore(wrap, secoes.anchorNode);
    }

    function aplicarTudo() {
        const modo = lerModoVisualModulo('veiculos');
        if (modo !== 'adaptada') {
            restaurarOriginal();
            return;
        }
        renderizar();
    }

    function setModo(modo) {
        if (modo !== 'adaptada') {
            restaurarOriginal();
            return;
        }
        aplicarTudo();
    }

    function init() {
        aplicarTudo();
    }

    return { init, setModo };
})();
