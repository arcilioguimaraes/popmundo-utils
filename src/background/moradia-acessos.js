import { lerModoVisualModulo } from '../core/storage.js';
import { tUtils, fmtUtils, localeUtils } from '../core/i18n.js';

// =========================================================================
// MÓDULO ISOLADO: Moradias & Códigos de acesso (/Character/Residences)
// Ativo no visual "Adaptada": transforma as tabelas "Moradia" e
// "Códigos de acesso" em cards organizados com resumo semanal,
// agrupamento por Cidade / Dono / Lista, filtro instantâneo e remoção
// preservada sem requisições extras.
// =========================================================================
export const ModuloMoradiaAcessos = (() => {
    const STYLE_ID = 'pm-ma-styles';
    const WRAP_ID = 'pm-ma-wrap';
    const ORIG_BAR_ID = 'pm-ma-orig-bar';
    const ORIG_HIDDEN_CLASS = 'pm-ma-orig-hidden';
    const STORAGE_KEY_LOCAL_ORIG = 'pm_utils_ma_ver_original_v1';
    const STORAGE_KEY_VIEW_MODE = 'pm_utils_ma_view_v1';
    const STORAGE_KEY_SORT_MODE = 'pm_utils_ma_sort_v1';

    const REGEX_ROTA_MORADIA = /\/World\/Popmundo\.aspx\/Character\/(?:Residences?|Houses?|Living|AccessCodes|EntryCodes)(?:\/\d+)?\/?$/i;

    const SVG_MAP = {
        casa: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5"/><path d="M9 21v-6h6v6"/></svg>',
        chave: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="7.5" cy="15.5" r="4.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7l-3-3"/></svg>',
        cidade: '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 10c0 6-9 12-9 12s-9-6-9-12a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>',
        pessoa: '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
        dinheiro: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M14.5 9a2.5 2.5 0 0 0-5 0c0 1.5 2.5 2 2.5 2s2.5.5 2.5 2a2.5 2.5 0 0 1-5 0"/><line x1="12" y1="6.5" x2="12" y2="17.5"/></svg>',
        calendario: '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>',
        info: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>',
        seta: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>',
        fechar: '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>'
    };

    let currentSearchTerm = '';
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
            if (val === 'cidade' || val === 'dono' || val === 'lista') return val;
        } catch (_) {}
        return 'cidade';
    }

    function salvarViewMode(mode) {
        try {
            localStorage.setItem(STORAGE_KEY_VIEW_MODE, mode);
        } catch (_) {}
    }

    function lerSortMode() {
        try {
            const val = localStorage.getItem(STORAGE_KEY_SORT_MODE);
            if (val === 'recente' || val === 'imovel' || val === 'cidade' || val === 'dono') return val;
        } catch (_) {}
        return 'recente';
    }

    function salvarSortMode(mode) {
        try {
            localStorage.setItem(STORAGE_KEY_SORT_MODE, mode);
        } catch (_) {}
    }

    function parseValorMonetario(rawText) {
        const cleaned = limparTexto(rawText).replace(/M\$|\$|€|£/gi, '').trim();
        if (!cleaned) return { amount: 0, suffix: 'M$' };

        let numStr = cleaned.replace(/[^\d.,-]/g, '');
        const lastComma = numStr.lastIndexOf(',');
        const lastDot = numStr.lastIndexOf('.');
        if (lastComma > -1 && lastDot > -1) {
            if (lastComma > lastDot) {
                numStr = numStr.replace(/\./g, '').replace(',', '.');
            } else {
                numStr = numStr.replace(/,/g, '');
            }
        } else if (lastComma > -1) {
            const decLen = numStr.length - lastComma - 1;
            numStr = decLen <= 2 ? numStr.replace(',', '.') : numStr.replace(/,/g, '');
        } else if (lastDot > -1) {
            const decLen = numStr.length - lastDot - 1;
            if (decLen > 2) numStr = numStr.replace(/\./g, '');
        }

        const amount = parseFloat(numStr);
        const mSuffix = /(M\$|\$|€|£)/i.exec(rawText || '');
        return {
            amount: Number.isFinite(amount) ? amount : 0,
            suffix: mSuffix ? mSuffix[1] : 'M$'
        };
    }

    function formatarMoeda(valor, suffix = 'M$') {
        const num = Number.isFinite(valor) ? valor : 0;
        const formatted = num.toLocaleString(localeUtils(), {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });
        return `${formatted} ${suffix}`;
    }

    function parseDataEmissaoMs(rawDate) {
        const s = limparTexto(rawDate);
        if (!s) return 0;
        // Formato padrão Popmundo: "01/09/2026, 14:00" ou "2026-09-01 14:00"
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

    function isOwnHeading(text) {
        const n = normalizarTexto(text);
        return /^(?:moradias?|residences?|housing|homes|imoveis)$/.test(n);
    }

    function isAccessHeading(text) {
        const n = normalizarTexto(text);
        return /^(?:codigos\s+de\s+acesso|access\s+codes?|entry\s+codes?|key\s*codes?)$/.test(n);
    }

    function encontrarSecoesMoradia() {
        const ppmContent = document.getElementById('ppm-content');
        if (!ppmContent) return null;

        const headings = Array.from(ppmContent.querySelectorAll('h1, h2, h3')).filter(h => !h.closest(`#${WRAP_ID}, .pm-ba-ignore`));
        let ownH = headings.find(h => isOwnHeading(h.textContent));
        let accessH = headings.find(h => isAccessHeading(h.textContent));

        const path = window.location?.pathname || '';
        const routeMatch = REGEX_ROTA_MORADIA.test(path);
        if (!ownH && !accessH) return null;
        if (!routeMatch && (!ownH || !accessH)) return null;

        // Identifica blocos DOM originais sem mexer em elementos fora de #ppm-content
        const ownBox = ownH ? ownH.closest('.box') : null;
        const accessBox = accessH ? accessH.closest('.box') : null;

        const sameBox = Boolean(ownBox && accessBox && ownBox === accessBox);
        const sharedParent = Boolean(!ownBox && !accessBox && ownH && accessH && ownH.parentNode === accessH.parentNode);

        const collectSectionData = (headingEl, boxEl, nextHeadingEl) => {
            if (!headingEl) return { present: false, elements: [], description: '', table: null };
            if (boxEl && (!nextHeadingEl || !boxEl.contains(nextHeadingEl))) {
                const ps = Array.from(boxEl.querySelectorAll('p')).map(p => limparTexto(p.textContent)).filter(Boolean);
                const table = boxEl.querySelector('table');
                return {
                    present: true,
                    headingText: limparTexto(headingEl.textContent),
                    elements: [boxEl],
                    description: ps.join(' '),
                    table
                };
            }

            // Caso ambas as seções dividam a mesma .box ou estejam soltas em #ppm-content
            const elements = [];
            const descriptions = [];
            let table = null;
            let cur = headingEl;
            while (cur) {
                if (nextHeadingEl && (cur === nextHeadingEl || (cur.contains && cur.contains(nextHeadingEl)))) break;
                if (cur.id === WRAP_ID || cur.id === ORIG_BAR_ID) {
                    cur = cur.nextElementSibling;
                    continue;
                }
                elements.push(cur);
                if (cur.tagName === 'P') {
                    const txt = limparTexto(cur.textContent);
                    if (txt) descriptions.push(txt);
                } else if (cur.tagName === 'TABLE' && !table) {
                    table = cur;
                } else if (cur.querySelector && !table) {
                    const innerTbl = cur.querySelector('table');
                    if (innerTbl && (!nextHeadingEl || !cur.contains(nextHeadingEl))) {
                        table = innerTbl;
                    }
                }
                cur = cur.nextElementSibling;
            }
            return {
                present: true,
                headingText: limparTexto(headingEl.textContent),
                elements,
                description: descriptions.join(' '),
                table
            };
        };

        const ownStopHeading = (sameBox || sharedParent) ? accessH : null;
        const ownSec = collectSectionData(ownH, ownBox, ownStopHeading);
        const accessSec = collectSectionData(accessH, accessBox, null);

        const anchorBox = (sameBox ? ownBox : (ownBox || ownH || accessBox || accessH)) || ppmContent;
        const origNodes = sameBox
            ? [ownBox]
            : Array.from(new Set([...ownSec.elements, ...accessSec.elements])).filter(Boolean);

        return {
            ppmContent,
            anchorBox,
            sameBox,
            origNodes,
            ownSec,
            accessSec
        };
    }

    function extrairDadosDaTabela(secoes) {
        const ownHomes = [];
        const accessCodes = [];

        if (secoes.ownSec.table) {
            const rows = Array.from(secoes.ownSec.table.querySelectorAll('tr'));
            for (const tr of rows) {
                if (tr.querySelector('th')) continue;
                const tds = Array.from(tr.querySelectorAll('td'));
                if (tds.length < 2) continue;

                const propLink = tds[0].querySelector('a[href]');
                const name = limparTexto(propLink ? propLink.textContent : tds[0].textContent);
                if (!name) continue;

                const costText = tds[1] ? limparTexto(tds[1].textContent) : '0,00 M$';
                const costParsed = parseValorMonetario(costText);

                const cityTd = tds[2] || null;
                const cityLink = cityTd ? cityTd.querySelector('a[href]') : null;
                const cityName = cityTd ? limparTexto(cityLink ? cityLink.textContent : cityTd.textContent) : '';

                ownHomes.push({
                    name,
                    href: propLink ? propLink.getAttribute('href') : '',
                    onclickAttr: propLink ? propLink.getAttribute('onclick') : '',
                    costText,
                    costAmount: costParsed.amount,
                    costSuffix: costParsed.suffix,
                    cityName,
                    cityHref: cityLink ? cityLink.getAttribute('href') : ''
                });
            }
        }

        if (secoes.accessSec.table) {
            const rows = Array.from(secoes.accessSec.table.querySelectorAll('tr'));
            for (const tr of rows) {
                if (tr.querySelector('th')) continue;
                const tds = Array.from(tr.querySelectorAll('td'));
                if (tds.length < 3) continue;

                const propLink = tds[0].querySelector('a[href]');
                const name = limparTexto(propLink ? propLink.textContent : tds[0].textContent);
                if (!name) continue;

                const cityLink = tds[1].querySelector('a[href]');
                const cityName = limparTexto(cityLink ? cityLink.textContent : tds[1].textContent);

                const ownerLink = tds[2].querySelector('a[href]');
                const ownerName = limparTexto(ownerLink ? ownerLink.textContent : tds[2].textContent);

                const issuedText = tds[3] ? limparTexto(tds[3].textContent) : '';
                const issuedMs = parseDataEmissaoMs(issuedText);

                const lastTd = tds[tds.length - 1];
                const revokeEl = lastTd && tds.length >= 5
                    ? (lastTd.querySelector('a, input[type="image"], input[type="submit"], button') || null)
                    : null;

                accessCodes.push({
                    name,
                    href: propLink ? propLink.getAttribute('href') : '',
                    onclickAttr: propLink ? propLink.getAttribute('onclick') : '',
                    cityName,
                    cityHref: cityLink ? cityLink.getAttribute('href') : '',
                    ownerName,
                    ownerHref: ownerLink ? ownerLink.getAttribute('href') : '',
                    issuedText,
                    issuedMs,
                    revokeEl
                });
            }
        }

        return { ownHomes, accessCodes };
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
            #${WRAP_ID} .pm-ma-hero {
                display: grid;
                grid-template-columns: repeat(4, minmax(0, 1fr));
                gap: 8px;
                margin-bottom: 12px;
            }
            @media (max-width: 600px) {
                #${WRAP_ID} .pm-ma-hero {
                    grid-template-columns: repeat(2, minmax(0, 1fr));
                }
            }
            #${WRAP_ID} .pm-ma-kpi {
                background: #ffffff;
                border: 1px solid #cfd6dc;
                border-radius: 7px;
                padding: 8px 9px;
                display: flex;
                flex-direction: column;
                gap: 2px;
                min-width: 0;
                overflow: hidden;
            }
            #${WRAP_ID} .pm-ma-kpi-lbl {
                font-size: 10px;
                font-weight: 600;
                color: #64748b;
                text-transform: uppercase;
                letter-spacing: 0.02em;
                line-height: 1.2;
            }
            #${WRAP_ID} .pm-ma-kpi-val {
                font-size: 13px;
                font-weight: 700;
                color: #1e293b;
                line-height: 1.25;
                overflow-wrap: anywhere;
                max-width: 100%;
            }
            #${WRAP_ID} .pm-ma-section {
                background: #ffffff;
                border: 1px solid #cfd6dc;
                border-radius: 8px;
                padding: 10px 11px;
                margin-bottom: 10px;
            }
            #${WRAP_ID} .pm-ma-sec-head {
                display: flex;
                align-items: center;
                justify-content: space-between;
                flex-wrap: wrap;
                gap: 8px;
                padding-bottom: 8px;
                margin-bottom: 9px;
                border-bottom: 1px solid #e2e8f0;
            }
            #${WRAP_ID} .pm-ma-sec-title {
                display: inline-flex;
                align-items: center;
                gap: 6px;
                font-size: 13px;
                font-weight: 700;
                color: #1e293b;
            }
            #${WRAP_ID} .pm-ma-sec-title svg {
                color: #5e7482;
                flex-shrink: 0;
            }
            #${WRAP_ID} .pm-ma-count-pill {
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
            #${WRAP_ID} .pm-ma-info-btn {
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
            #${WRAP_ID} .pm-ma-info-btn:hover {
                background: #eef2f5;
                color: #1e293b;
            }
            #${WRAP_ID} .pm-ma-info-note {
                margin: 0 0 9px 0;
                padding: 7px 9px;
                border-radius: 6px;
                background: #f1f5f9;
                border: 1px solid #dce3ea;
                font-size: 11px;
                line-height: 1.4;
                color: #475569;
            }
            #${WRAP_ID} .pm-ma-toolbar {
                display: flex;
                align-items: center;
                justify-content: space-between;
                flex-wrap: wrap;
                gap: 7px;
                margin-bottom: 9px;
            }
            #${WRAP_ID} .pm-ma-seg {
                display: inline-flex;
                border: 1px solid #c5cdd2;
                border-radius: 6px;
                overflow: hidden;
                background: #f1f5f9;
            }
            #${WRAP_ID} .pm-ma-seg-btn {
                padding: 4px 9px;
                border: 0;
                border-right: 1px solid #c5cdd2;
                background: transparent;
                color: #475569;
                font-size: 10.5px;
                font-weight: 600;
                cursor: pointer;
            }
            #${WRAP_ID} .pm-ma-seg-btn:last-child {
                border-right: 0;
            }
            #${WRAP_ID} .pm-ma-seg-btn.is-active {
                background: #5e7482;
                color: #ffffff;
            }
            #${WRAP_ID} .pm-ma-controls-right {
                display: flex;
                align-items: center;
                flex-wrap: wrap;
                gap: 6px;
            }
            #${WRAP_ID} .pm-ma-input,
            #${WRAP_ID} .pm-ma-select {
                height: 25px;
                padding: 0 8px;
                border: 1px solid #c5cdd2;
                border-radius: 5px;
                background: #ffffff;
                color: #1e293b;
                font-size: 11px;
                outline: none;
            }
            #${WRAP_ID} .pm-ma-input {
                width: 170px;
                max-width: 100%;
            }
            #${WRAP_ID} .pm-ma-input:focus,
            #${WRAP_ID} .pm-ma-select:focus {
                border-color: #5e7482;
            }
            #${WRAP_ID} .pm-ma-grid {
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 8px;
            }
            @media (max-width: 560px) {
                #${WRAP_ID} .pm-ma-grid {
                    grid-template-columns: 1fr;
                }
            }
            #${WRAP_ID} .pm-ma-card {
                background: #f9fafb;
                border: 1px solid #cfd6dc;
                border-left: 3.5px solid #5e7482;
                border-radius: 7px;
                padding: 8px 10px;
                display: flex;
                flex-direction: column;
                gap: 6px;
                min-width: 0;
                transition: border-color 0.15s ease, box-shadow 0.15s ease, background 0.15s ease;
            }
            #${WRAP_ID} .pm-ma-card.is-own {
                border-left-color: #1866b4;
                background: #f8fbff;
            }
            #${WRAP_ID} .pm-ma-card:hover {
                border-color: #9aa7b2;
                background: #ffffff;
                box-shadow: 0 2px 6px rgba(15, 23, 42, 0.06);
            }
            #${WRAP_ID} .pm-ma-card-top {
                display: flex;
                align-items: flex-start;
                justify-content: space-between;
                gap: 6px;
                min-width: 0;
            }
            #${WRAP_ID} .pm-ma-card-title {
                display: flex;
                align-items: center;
                gap: 7px;
                min-width: 0;
                flex: 1;
            }
            #${WRAP_ID} .pm-ma-ico {
                width: 26px;
                height: 26px;
                border-radius: 6px;
                background: #eef2f5;
                border: 1px solid #cfd6dc;
                color: #475569;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                flex-shrink: 0;
            }
            #${WRAP_ID} .pm-ma-card.is-own .pm-ma-ico {
                background: #e7f0fb;
                border-color: #bfd4f2;
                color: #1866b4;
            }
            #${WRAP_ID} .pm-ma-name {
                font-size: 12px;
                font-weight: 700;
                line-height: 1.25;
                min-width: 0;
                word-break: break-word;
            }
            #${WRAP_ID} .pm-ma-name a {
                color: #1e293b;
                text-decoration: none;
            }
            #${WRAP_ID} .pm-ma-name a:hover {
                color: #1866b4;
                text-decoration: underline;
            }
            #${WRAP_ID} .pm-ma-revoke-btn {
                width: 22px;
                height: 22px;
                border-radius: 5px;
                border: 1px solid #e2e8f0;
                background: #ffffff;
                color: #94a3b8;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                cursor: pointer;
                flex-shrink: 0;
            }
            #${WRAP_ID} .pm-ma-revoke-btn:hover {
                border-color: #fca5a5;
                background: #fef2f2;
                color: #dc2626;
            }
            #${WRAP_ID} .pm-ma-meta {
                display: flex;
                align-items: center;
                flex-wrap: wrap;
                gap: 5px;
            }
            #${WRAP_ID} .pm-ma-pill {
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
            #${WRAP_ID} .pm-ma-pill a {
                color: #1866b4;
                text-decoration: none;
                font-weight: 600;
            }
            #${WRAP_ID} .pm-ma-pill a:hover {
                text-decoration: underline;
            }
            #${WRAP_ID} .pm-ma-pill.is-cost-zero {
                background: #ecfdf5;
                border-color: #a7f3d0;
                color: #047857;
                font-weight: 600;
            }
            #${WRAP_ID} .pm-ma-pill.is-cost-paid {
                background: #fffbeb;
                border-color: #fde68a;
                color: #b45309;
                font-weight: 600;
            }
            #${WRAP_ID} .pm-ma-group {
                border: 1px solid #d5dde4;
                border-radius: 7px;
                overflow: hidden;
                margin-bottom: 8px;
                background: #ffffff;
            }
            #${WRAP_ID} .pm-ma-group:last-child {
                margin-bottom: 0;
            }
            #${WRAP_ID} .pm-ma-group-hdr {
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
            #${WRAP_ID} .pm-ma-group.is-collapsed .pm-ma-group-hdr {
                border-bottom: 0;
            }
            #${WRAP_ID} .pm-ma-group-left {
                display: inline-flex;
                align-items: center;
                gap: 6px;
                font-size: 12px;
                font-weight: 700;
                color: #1e293b;
            }
            #${WRAP_ID} .pm-ma-group-left a {
                color: #1866b4;
                text-decoration: none;
            }
            #${WRAP_ID} .pm-ma-group-left a:hover {
                text-decoration: underline;
            }
            #${WRAP_ID} .pm-ma-group-right {
                display: inline-flex;
                align-items: center;
                gap: 6px;
            }
            #${WRAP_ID} .pm-ma-chev {
                display: inline-flex;
                color: #64748b;
                transition: transform 0.15s ease;
            }
            #${WRAP_ID} .pm-ma-group.is-collapsed .pm-ma-chev {
                transform: rotate(-90deg);
            }
            #${WRAP_ID} .pm-ma-group-body {
                padding: 8px;
            }
            #${WRAP_ID} .pm-ma-group.is-collapsed .pm-ma-group-body {
                display: none;
            }
            #${WRAP_ID} .pm-ma-empty {
                padding: 12px;
                text-align: center;
                font-size: 11.5px;
                color: #64748b;
                background: #f8fafc;
                border: 1px dashed #cbd5e1;
                border-radius: 6px;
            }
            #${WRAP_ID} .pm-ma-footer,
            #${ORIG_BAR_ID} {
                display: flex;
                justify-content: flex-end;
                margin-top: 6px;
            }
            .pm-ma-orig-btn {
                padding: 4px 10px;
                border-radius: 5px;
                border: 1px solid #b8c2ca;
                background: #eef2f5;
                color: #334155;
                font-size: 11px;
                font-weight: 600;
                cursor: pointer;
            }
            .pm-ma-orig-btn:hover {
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

    function criarCardMoradia(item) {
        const card = document.createElement('div');
        card.className = 'pm-ma-card is-own';

        const top = document.createElement('div');
        top.className = 'pm-ma-card-top';

        const titleWrap = document.createElement('div');
        titleWrap.className = 'pm-ma-card-title';

        const ico = document.createElement('span');
        ico.className = 'pm-ma-ico';
        ico.innerHTML = SVG_MAP.casa;

        const nameEl = document.createElement('div');
        nameEl.className = 'pm-ma-name';
        nameEl.appendChild(criarLink(item.name, item.href, item.onclickAttr));

        titleWrap.appendChild(ico);
        titleWrap.appendChild(nameEl);
        top.appendChild(titleWrap);
        card.appendChild(top);

        const meta = document.createElement('div');
        meta.className = 'pm-ma-meta';

        if (item.cityName) {
            const cityPill = document.createElement('span');
            cityPill.className = 'pm-ma-pill';
            cityPill.innerHTML = SVG_MAP.cidade;
            cityPill.appendChild(criarLink(item.cityName, item.cityHref));
            meta.appendChild(cityPill);
        }

        const costPill = document.createElement('span');
        costPill.className = `pm-ma-pill ${item.costAmount > 0 ? 'is-cost-paid' : 'is-cost-zero'}`;
        costPill.innerHTML = SVG_MAP.dinheiro;
        const costTxt = document.createElement('span');
        costTxt.textContent = `${tUtils('Semanal:', 'Weekly:')} ${item.costText}`;
        costPill.appendChild(costTxt);
        meta.appendChild(costPill);

        card.appendChild(meta);
        return card;
    }

    function criarCardCodigo(item, { hideCity = false, hideOwner = false } = {}) {
        const card = document.createElement('div');
        card.className = 'pm-ma-card';

        const top = document.createElement('div');
        top.className = 'pm-ma-card-top';

        const titleWrap = document.createElement('div');
        titleWrap.className = 'pm-ma-card-title';

        const ico = document.createElement('span');
        ico.className = 'pm-ma-ico';
        ico.innerHTML = SVG_MAP.chave;

        const nameEl = document.createElement('div');
        nameEl.className = 'pm-ma-name';
        nameEl.appendChild(criarLink(item.name, item.href, item.onclickAttr));

        titleWrap.appendChild(ico);
        titleWrap.appendChild(nameEl);
        top.appendChild(titleWrap);

        if (item.revokeEl) {
            const revokeBtn = document.createElement('button');
            revokeBtn.type = 'button';
            revokeBtn.className = 'pm-ma-revoke-btn';
            revokeBtn.title = tUtils('Remover código de acesso', 'Remove access code');
            revokeBtn.innerHTML = SVG_MAP.fechar;
            revokeBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                item.revokeEl.click();
            });
            top.appendChild(revokeBtn);
        }

        card.appendChild(top);

        const meta = document.createElement('div');
        meta.className = 'pm-ma-meta';

        if (!hideCity && item.cityName) {
            const cityPill = document.createElement('span');
            cityPill.className = 'pm-ma-pill';
            cityPill.innerHTML = SVG_MAP.cidade;
            cityPill.appendChild(criarLink(item.cityName, item.cityHref));
            meta.appendChild(cityPill);
        }

        if (!hideOwner && item.ownerName) {
            const ownerPill = document.createElement('span');
            ownerPill.className = 'pm-ma-pill';
            ownerPill.innerHTML = SVG_MAP.pessoa;
            ownerPill.appendChild(criarLink(item.ownerName, item.ownerHref));
            meta.appendChild(ownerPill);
        }

        if (item.issuedText) {
            const datePill = document.createElement('span');
            datePill.className = 'pm-ma-pill';
            datePill.innerHTML = SVG_MAP.calendario;
            const dSpan = document.createElement('span');
            dSpan.textContent = item.issuedText;
            datePill.appendChild(dSpan);
            meta.appendChild(datePill);
        }

        card.appendChild(meta);
        return card;
    }

    function ordenarCodigos(list, sortMode) {
        const loc = localeUtils();
        const copy = [...list];
        copy.sort((a, b) => {
            if (sortMode === 'imovel') {
                return a.name.localeCompare(b.name, loc, { sensitivity: 'base' });
            }
            if (sortMode === 'cidade') {
                return a.cityName.localeCompare(b.cityName, loc, { sensitivity: 'base' })
                    || a.name.localeCompare(b.name, loc, { sensitivity: 'base' });
            }
            if (sortMode === 'dono') {
                return a.ownerName.localeCompare(b.ownerName, loc, { sensitivity: 'base' })
                    || a.name.localeCompare(b.name, loc, { sensitivity: 'base' });
            }
            // recente
            return (b.issuedMs - a.issuedMs)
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
        if (lerModoVisualModulo('moradia-acessos') !== 'adaptada') {
            restaurarOriginal();
            return;
        }

        const secoes = encontrarSecoesMoradia();
        if (!secoes) {
            restaurarOriginal();
            return;
        }

        injetarEstilos();
        restaurarOriginal();

        if (lerVerOriginalLocal()) {
            const bar = document.createElement('div');
            bar.id = ORIG_BAR_ID;
            bar.className = 'pm-ma-ignore';
            const btnBack = document.createElement('button');
            btnBack.type = 'button';
            btnBack.className = 'pm-ma-orig-btn';
            btnBack.textContent = tUtils('Voltar ao visual adaptado', 'Back to adapted view');
            btnBack.onclick = () => {
                salvarVerOriginalLocal(false);
                renderizar();
            };
            bar.appendChild(btnBack);
            secoes.anchorBox.parentNode.insertBefore(bar, secoes.anchorBox);
            return;
        }

        const { ownHomes, accessCodes } = extrairDadosDaTabela(secoes);

        secoes.origNodes.forEach(node => {
            if (node && node.classList) node.classList.add(ORIG_HIDDEN_CLASS);
        });

        const wrap = document.createElement('div');
        wrap.id = WRAP_ID;
        wrap.className = 'pm-ba-ignore';

        const totalSemanal = ownHomes.reduce((acc, h) => acc + (h.costAmount || 0), 0);
        const suffixMoeda = ownHomes[0]?.costSuffix || 'M$';
        const cidadesUnicas = new Set([
            ...ownHomes.map(h => normalizarTexto(h.cityName)).filter(Boolean),
            ...accessCodes.map(c => normalizarTexto(c.cityName)).filter(Boolean)
        ]);

        // 1. Hero KPIs
        const hero = document.createElement('div');
        hero.className = 'pm-ma-hero';
        const kpis = [
            { lbl: tUtils('Seus imóveis', 'Your properties'), val: String(ownHomes.length) },
            { lbl: tUtils('Custo semanal', 'Weekly cost'), val: formatarMoeda(totalSemanal, suffixMoeda) },
            { lbl: tUtils('Códigos recebidos', 'Access codes'), val: String(accessCodes.length) },
            { lbl: tUtils('Cidades cobertas', 'Cities covered'), val: String(cidadesUnicas.size) }
        ];
        kpis.forEach(k => {
            const box = document.createElement('div');
            box.className = 'pm-ma-kpi';
            const l = document.createElement('span');
            l.className = 'pm-ma-kpi-lbl';
            l.textContent = k.lbl;
            const v = document.createElement('span');
            v.className = 'pm-ma-kpi-val';
            v.textContent = k.val;
            box.appendChild(l);
            box.appendChild(v);
            hero.appendChild(box);
        });
        wrap.appendChild(hero);

        // 2. Seção: Seus imóveis (Moradia)
        if (secoes.ownSec.present) {
            const secOwn = document.createElement('div');
            secOwn.className = 'pm-ma-section';

            const head = document.createElement('div');
            head.className = 'pm-ma-sec-head';

            const title = document.createElement('div');
            title.className = 'pm-ma-sec-title';
            title.innerHTML = SVG_MAP.casa;
            const titleTxt = document.createElement('span');
            titleTxt.textContent = secoes.ownSec.headingText || tUtils('Moradia', 'Residences');
            title.appendChild(titleTxt);

            const right = document.createElement('div');
            right.style.cssText = 'display:inline-flex;align-items:center;gap:6px;';
            const pill = document.createElement('span');
            pill.className = 'pm-ma-count-pill';
            pill.textContent = String(ownHomes.length);
            right.appendChild(pill);

            let infoNoteOwn = null;
            if (secoes.ownSec.description) {
                infoNoteOwn = document.createElement('div');
                infoNoteOwn.className = 'pm-ma-info-note';
                infoNoteOwn.style.display = 'none';
                infoNoteOwn.textContent = secoes.ownSec.description;

                const infoBtn = document.createElement('button');
                infoBtn.type = 'button';
                infoBtn.className = 'pm-ma-info-btn';
                infoBtn.innerHTML = `${SVG_MAP.info}<span>${tUtils('Sobre', 'Info')}</span>`;
                infoBtn.onclick = () => {
                    infoNoteOwn.style.display = infoNoteOwn.style.display === 'none' ? 'block' : 'none';
                };
                right.appendChild(infoBtn);
            }

            head.appendChild(title);
            head.appendChild(right);
            secOwn.appendChild(head);
            if (infoNoteOwn) secOwn.appendChild(infoNoteOwn);

            if (ownHomes.length) {
                const gridOwn = document.createElement('div');
                gridOwn.className = 'pm-ma-grid';
                ownHomes.forEach(h => gridOwn.appendChild(criarCardMoradia(h)));
                secOwn.appendChild(gridOwn);
            } else {
                const empty = document.createElement('div');
                empty.className = 'pm-ma-empty';
                empty.textContent = secoes.ownSec.description || tUtils('Você não possui imóveis próprios no momento.', 'You do not own any properties right now.');
                secOwn.appendChild(empty);
            }

            wrap.appendChild(secOwn);
        }

        // 3. Seção: Códigos de acesso
        if (secoes.accessSec.present) {
            const secAccess = document.createElement('div');
            secAccess.className = 'pm-ma-section';

            const head = document.createElement('div');
            head.className = 'pm-ma-sec-head';

            const title = document.createElement('div');
            title.className = 'pm-ma-sec-title';
            title.innerHTML = SVG_MAP.chave;
            const titleTxt = document.createElement('span');
            titleTxt.textContent = secoes.accessSec.headingText || tUtils('Códigos de acesso', 'Access codes');
            title.appendChild(titleTxt);

            const right = document.createElement('div');
            right.style.cssText = 'display:inline-flex;align-items:center;gap:6px;';
            const pillCount = document.createElement('span');
            pillCount.className = 'pm-ma-count-pill';
            pillCount.textContent = String(accessCodes.length);
            right.appendChild(pillCount);

            let infoNoteAccess = null;
            if (secoes.accessSec.description) {
                infoNoteAccess = document.createElement('div');
                infoNoteAccess.className = 'pm-ma-info-note';
                infoNoteAccess.style.display = 'none';
                infoNoteAccess.textContent = secoes.accessSec.description;

                const infoBtn = document.createElement('button');
                infoBtn.type = 'button';
                infoBtn.className = 'pm-ma-info-btn';
                infoBtn.innerHTML = `${SVG_MAP.info}<span>${tUtils('Sobre', 'Info')}</span>`;
                infoBtn.onclick = () => {
                    infoNoteAccess.style.display = infoNoteAccess.style.display === 'none' ? 'block' : 'none';
                };
                right.appendChild(infoBtn);
            }

            head.appendChild(title);
            head.appendChild(right);
            secAccess.appendChild(head);
            if (infoNoteAccess) secAccess.appendChild(infoNoteAccess);

            const toolbar = document.createElement('div');
            toolbar.className = 'pm-ma-toolbar';

            const seg = document.createElement('div');
            seg.className = 'pm-ma-seg';
            const viewOptions = [
                { id: 'cidade', label: tUtils('Por Cidade', 'By City') },
                { id: 'dono', label: tUtils('Por Dono', 'By Owner') },
                { id: 'lista', label: tUtils('Lista', 'List') }
            ];
            let activeView = lerViewMode();
            const segBtns = [];

            const controlsRight = document.createElement('div');
            controlsRight.className = 'pm-ma-controls-right';

            const searchInput = document.createElement('input');
            searchInput.type = 'search';
            searchInput.className = 'pm-ma-input';
            searchInput.value = currentSearchTerm;
            searchInput.placeholder = tUtils('Filtrar casa, cidade ou dono...', 'Filter house, city or owner...');

            const sortSelect = document.createElement('select');
            sortSelect.className = 'pm-ma-select';
            const sortOpts = [
                { val: 'recente', lbl: tUtils('Ordem: Mais recentes', 'Sort: Most recent') },
                { val: 'cidade', lbl: tUtils('Ordem: Cidade (A-Z)', 'Sort: City (A-Z)') },
                { val: 'dono', lbl: tUtils('Ordem: Dono (A-Z)', 'Sort: Owner (A-Z)') },
                { val: 'imovel', lbl: tUtils('Ordem: Imóvel (A-Z)', 'Sort: Property (A-Z)') }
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

            function renderAccessContent() {
                contentArea.innerHTML = '';
                const queryNorm = normalizarTexto(currentSearchTerm);
                const filtered = accessCodes.filter(c => {
                    if (!queryNorm) return true;
                    return (
                        normalizarTexto(c.name).includes(queryNorm) ||
                        normalizarTexto(c.cityName).includes(queryNorm) ||
                        normalizarTexto(c.ownerName).includes(queryNorm)
                    );
                });

                pillCount.textContent = queryNorm
                    ? `${filtered.length}/${accessCodes.length}`
                    : String(accessCodes.length);

                if (!filtered.length) {
                    const empty = document.createElement('div');
                    empty.className = 'pm-ma-empty';
                    empty.textContent = accessCodes.length
                        ? tUtils('Nenhum código encontrado com esse filtro.', 'No access codes match this filter.')
                        : tUtils('Você não possui códigos de acesso no momento.', 'You do not have any access codes right now.');
                    contentArea.appendChild(empty);
                    return;
                }

                const sorted = ordenarCodigos(filtered, activeSort);

                if (activeView === 'lista') {
                    const grid = document.createElement('div');
                    grid.className = 'pm-ma-grid';
                    sorted.forEach(item => grid.appendChild(criarCardCodigo(item)));
                    contentArea.appendChild(grid);
                    return;
                }

                const byKey = new Map();
                sorted.forEach(item => {
                    const isCity = activeView === 'cidade';
                    const rawLabel = isCity
                        ? (item.cityName || tUtils('Sem cidade', 'No city'))
                        : (item.ownerName || tUtils('Desconhecido', 'Unknown'));
                    const normKey = `${activeView}:${normalizarTexto(rawLabel)}`;
                    if (!byKey.has(normKey)) {
                        byKey.set(normKey, {
                            key: normKey,
                            label: rawLabel,
                            href: isCity ? item.cityHref : item.ownerHref,
                            items: []
                        });
                    }
                    byKey.get(normKey).items.push(item);
                });

                const groups = Array.from(byKey.values());
                const loc = localeUtils();
                groups.sort((a, b) => {
                    if (activeSort === 'recente') {
                        const maxA = Math.max(...a.items.map(i => i.issuedMs || 0));
                        const maxB = Math.max(...b.items.map(i => i.issuedMs || 0));
                        if (maxB !== maxA) return maxB - maxA;
                    }
                    return a.label.localeCompare(b.label, loc, { sensitivity: 'base' });
                });

                groups.forEach(grp => {
                    const grpEl = document.createElement('div');
                    grpEl.className = `pm-ma-group${collapsedGroups.has(grp.key) ? ' is-collapsed' : ''}`;

                    const hdr = document.createElement('div');
                    hdr.className = 'pm-ma-group-hdr';

                    const left = document.createElement('div');
                    left.className = 'pm-ma-group-left';
                    const icoSpan = document.createElement('span');
                    icoSpan.style.cssText = 'display:inline-flex;color:#5e7482;';
                    icoSpan.innerHTML = activeView === 'cidade' ? SVG_MAP.cidade : SVG_MAP.pessoa;
                    left.appendChild(icoSpan);
                    left.appendChild(criarLink(grp.label, grp.href));

                    const grpRight = document.createElement('div');
                    grpRight.className = 'pm-ma-group-right';
                    const grpCount = document.createElement('span');
                    grpCount.className = 'pm-ma-count-pill';
                    grpCount.textContent = fmtUtils('{n} imóvel(is)', '{n} propert(y/ies)', { n: grp.items.length })
                        .replace('{n}', String(grp.items.length))
                        .replace(/imóvel\(is\)/, grp.items.length === 1 ? 'imóvel' : 'imóveis')
                        .replace(/propert\(y\/ies\)/, grp.items.length === 1 ? 'property' : 'properties');

                    const chev = document.createElement('span');
                    chev.className = 'pm-ma-chev';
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
                    gBody.className = 'pm-ma-group-body';
                    const grid = document.createElement('div');
                    grid.className = 'pm-ma-grid';
                    grp.items.forEach(item => {
                        grid.appendChild(criarCardCodigo(item, {
                            hideCity: activeView === 'cidade',
                            hideOwner: activeView === 'dono'
                        }));
                    });
                    gBody.appendChild(grid);

                    grpEl.appendChild(hdr);
                    grpEl.appendChild(gBody);
                    contentArea.appendChild(grpEl);
                });
            }

            viewOptions.forEach(vOpt => {
                const b = document.createElement('button');
                b.type = 'button';
                b.className = `pm-ma-seg-btn${vOpt.id === activeView ? ' is-active' : ''}`;
                b.textContent = vOpt.label;
                b.onclick = () => {
                    activeView = vOpt.id;
                    salvarViewMode(activeView);
                    segBtns.forEach(btn => btn.classList.toggle('is-active', btn === b));
                    renderAccessContent();
                };
                segBtns.push(b);
                seg.appendChild(b);
            });

            searchInput.addEventListener('input', () => {
                currentSearchTerm = searchInput.value || '';
                renderAccessContent();
            });

            sortSelect.addEventListener('change', () => {
                activeSort = sortSelect.value || 'recente';
                salvarSortMode(activeSort);
                renderAccessContent();
            });

            toolbar.appendChild(seg);
            toolbar.appendChild(controlsRight);
            secAccess.appendChild(toolbar);
            secAccess.appendChild(contentArea);
            renderAccessContent();

            wrap.appendChild(secAccess);
        }

        const footer = document.createElement('div');
        footer.className = 'pm-ma-footer';
        const btnOrig = document.createElement('button');
        btnOrig.type = 'button';
        btnOrig.className = 'pm-ma-orig-btn';
        btnOrig.textContent = tUtils('Ver original', 'View original');
        btnOrig.onclick = () => {
            salvarVerOriginalLocal(true);
            renderizar();
        };
        footer.appendChild(btnOrig);
        wrap.appendChild(footer);

        secoes.anchorBox.parentNode.insertBefore(wrap, secoes.anchorBox);
    }

    function aplicarTudo() {
        const modo = lerModoVisualModulo('moradia-acessos');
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
