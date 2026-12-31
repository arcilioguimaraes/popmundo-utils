import { lerModoVisualModulo } from '../core/storage.js';
import { tUtils, fmtUtils, localeUtils } from '../core/i18n.js';

// =========================================================================
// MÓDULO ISOLADO: Ações de companhias (/Character/CompanyShares)
// Ativo no visual "Adaptada": transforma "Ações de companhia", "Ações inativas"
// e "Licença de Transferência de Ações" em KPIs, cards com barra de participação
// acionária, filtro/ordenação e status da licença sem requisições extras.
// =========================================================================
export const ModuloAcoesCompanhia = (() => {
    const STYLE_ID = 'pm-ac-styles';
    const WRAP_ID = 'pm-ac-wrap';
    const ORIG_BAR_ID = 'pm-ac-orig-bar';
    const ORIG_HIDDEN_CLASS = 'pm-ac-orig-hidden';
    const STORAGE_KEY_LOCAL_ORIG = 'pm_utils_ac_ver_original_v1';
    const STORAGE_KEY_SORT_MODE = 'pm_utils_ac_sort_v1';

    const REGEX_ROTA_ACOES = /\/World\/Popmundo\.aspx\/Character\/(?:Company)?Shares(?:\/\d+)?\/?$/i;

    const SVG_MAP = {
        grafico: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>',
        companhia: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="20" height="14" x="2" y="7" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>',
        inativa: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><line x1="9" y1="9" x2="15" y2="15"/></svg>',
        licenca: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>',
        calendario: '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>',
        info: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>',
        fechar: '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
        reativar: '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>'
    };

    let currentSearchTerm = '';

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

    function lerSortMode() {
        try {
            const val = localStorage.getItem(STORAGE_KEY_SORT_MODE);
            if (val === 'pct_desc' || val === 'pct_asc' || val === 'qty_desc' || val === 'nome') return val;
        } catch (_) {}
        return 'pct_desc';
    }

    function salvarSortMode(mode) {
        try {
            localStorage.setItem(STORAGE_KEY_SORT_MODE, mode);
        } catch (_) {}
    }

    function parseNumero(raw) {
        const cleaned = limparTexto(raw).replace(/%/g, '').trim();
        if (!cleaned) return 0;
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
        const n = parseFloat(numStr);
        return Number.isFinite(n) ? n : 0;
    }

    function isActiveHeading(txt) {
        const n = normalizarTexto(txt);
        return /^(?:acoes\s+de\s+companhias?|company\s+shares?|shares?)$/.test(n);
    }

    function isInactiveHeading(txt) {
        const n = normalizarTexto(txt);
        return /^(?:acoes\s+inativas|inactive\s+shares?)$/.test(n);
    }

    function isLicenseHeading(txt) {
        const n = normalizarTexto(txt);
        return /^(?:licenca\s+de\s+transferencia\s+de\s+acoes|(?:company\s+)?share\s+transfer\s+licen[cs]e)$/.test(n);
    }

    function encontrarSecoesAcoes() {
        const ppmContent = document.getElementById('ppm-content');
        if (!ppmContent) return null;

        const headings = Array.from(ppmContent.querySelectorAll('h1, h2, h3')).filter(h => !h.closest(`#${WRAP_ID}, .pm-ba-ignore`));
        const activeH = headings.find(h => isActiveHeading(h.textContent));
        const inactiveH = headings.find(h => isInactiveHeading(h.textContent));
        const licenseH = headings.find(h => isLicenseHeading(h.textContent));

        const path = window.location?.pathname || '';
        const routeMatch = REGEX_ROTA_ACOES.test(path);
        const matchCount = [activeH, inactiveH, licenseH].filter(Boolean).length;
        if (matchCount === 0) return null;
        if (!routeMatch && matchCount < 2) return null;

        const collectBoxOrRange = (h, nextH) => {
            if (!h) return { present: false, elements: [], headingText: '', paragraphs: [], table: null, rawNodes: [] };
            const box = h.closest('.box');
            if (box && (!nextH || !box.contains(nextH))) {
                const table = box.querySelector('table');
                const paragraphs = [];
                const rawNodes = [];
                Array.from(box.children).forEach(ch => {
                    if (ch === h) return;
                    rawNodes.push(ch);
                    if (ch.tagName === 'P') {
                        const t = limparTexto(ch.textContent);
                        if (t) paragraphs.push({ text: t, node: ch });
                    } else if (!ch.querySelector('table')) {
                        const t = limparTexto(ch.textContent);
                        if (t) paragraphs.push({ text: t, node: ch });
                    }
                });
                return {
                    present: true,
                    box,
                    headingText: limparTexto(h.textContent),
                    elements: [box],
                    paragraphs,
                    table,
                    rawNodes
                };
            }

            const elements = [];
            const paragraphs = [];
            const rawNodes = [];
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
                    rawNodes.push(cur);
                    if (cur.tagName === 'P') {
                        const t = limparTexto(cur.textContent);
                        if (t) paragraphs.push({ text: t, node: cur });
                    } else if (cur.tagName === 'TABLE' && !table) {
                        table = cur;
                    } else if (cur.querySelector && !table) {
                        const innerTbl = cur.querySelector('table');
                        if (innerTbl && (!nextH || !cur.contains(nextH))) table = innerTbl;
                    }
                    if (!cur.querySelector?.('table') && cur.tagName !== 'TABLE' && cur.tagName !== 'P') {
                        const t = limparTexto(cur.textContent);
                        if (t) paragraphs.push({ text: t, node: cur });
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
                table,
                rawNodes
            };
        };

        const orderedHeaders = [activeH, inactiveH, licenseH].filter(Boolean);
        const nextOf = (h) => {
            const idx = orderedHeaders.indexOf(h);
            return idx >= 0 && idx + 1 < orderedHeaders.length ? orderedHeaders[idx + 1] : null;
        };

        const activeSec = collectBoxOrRange(activeH, nextOf(activeH));
        const inactiveSec = collectBoxOrRange(inactiveH, nextOf(inactiveH));
        const licenseSec = collectBoxOrRange(licenseH, nextOf(licenseH));

        const origNodes = Array.from(new Set([
            ...activeSec.elements,
            ...inactiveSec.elements,
            ...licenseSec.elements
        ])).filter(Boolean);

        const anchorNode = activeSec.box || activeH || inactiveSec.box || inactiveH || licenseSec.box || licenseH || ppmContent;

        return {
            ppmContent,
            anchorNode,
            origNodes,
            activeSec,
            inactiveSec,
            licenseSec
        };
    }

    function extrairDadosAcoes(secoes) {
        const activeShares = [];
        const inactiveShares = [];

        if (secoes.activeSec.table) {
            const rows = Array.from(secoes.activeSec.table.querySelectorAll('tr'));
            for (const tr of rows) {
                if (tr.querySelector('th')) continue;
                const tds = Array.from(tr.querySelectorAll('td'));
                if (tds.length < 2) continue;

                const compLink = tds[0].querySelector('a[href]');
                const name = limparTexto(compLink ? compLink.textContent : tds[0].textContent);
                if (!name) continue;

                const qtyText = tds[1] ? limparTexto(tds[1].textContent) : '0';
                const qty = parseNumero(qtyText);

                const pctText = tds[2] ? limparTexto(tds[2].textContent) : '';
                const pct = parseNumero(pctText);

                const lastTd = tds[tds.length - 1];
                const discardEl = lastTd && tds.length >= 4
                    ? (lastTd.querySelector('a, input[type="image"], input[type="submit"], button') || null)
                    : null;

                activeShares.push({
                    name,
                    href: compLink ? compLink.getAttribute('href') : '',
                    onclickAttr: compLink ? compLink.getAttribute('onclick') : '',
                    qtyText,
                    qty,
                    pctText: pctText || '—',
                    pct,
                    discardEl
                });
            }
        }

        if (secoes.inactiveSec.table) {
            const rows = Array.from(secoes.inactiveSec.table.querySelectorAll('tr'));
            for (const tr of rows) {
                if (tr.querySelector('th')) continue;
                const tds = Array.from(tr.querySelectorAll('td'));
                if (!tds.length) continue;

                const compLink = tds[0].querySelector('a[href]');
                const name = limparTexto(compLink ? compLink.textContent : tds[0].textContent);
                if (!name) continue;

                const extraTexts = tds.slice(1).map(td => limparTexto(td.textContent)).filter(Boolean);
                const actionEl = tr.querySelector('input[type="submit"], input[type="button"], input[type="image"], button, td:last-child a');

                inactiveShares.push({
                    name,
                    href: compLink ? compLink.getAttribute('href') : '',
                    extraText: extraTexts.join(' • '),
                    actionEl: actionEl && actionEl !== compLink ? actionEl : null
                });
            }
        }

        // Interpreta Licença de Transferência de Ações
        const licParas = secoes.licenseSec.paragraphs || [];
        let licActive = false;
        let licDate = '';
        let licStatusNode = null;
        const licInfoParas = [];

        licParas.forEach(pObj => {
            const norm = normalizarTexto(pObj.text);
            const mBought = /(?:comprou|adquiriu|possui|bought|purchased|has)\s+.*?(?:licenca\s+de\s+transferencia|transfer\s+licen[cs]e)/i.exec(norm);
            const mNotBought = /(?:nao\s+(?:comprou|possui|tem)|do(?:es)?\s+not\s+(?:have|own)|need\s+to\s+buy|precisa\s+ter\s+uma\s+licenca)/i.test(norm);

            if (mBought && !mNotBought) {
                licActive = true;
                const mDate = /(\d{2}\/\d{2}\/\d{4}|\d{4}-\d{2}-\d{2})/.exec(pObj.text);
                if (mDate) licDate = mDate[1];
                licStatusNode = pObj.node.cloneNode(true);
            } else if (/para\s+distribuir\s+ou\s+receber|in\s+order\s+to\s+(?:give|receive|transfer)/i.test(norm)) {
                licInfoParas.push(pObj.text);
            } else {
                licStatusNode = pObj.node.cloneNode(true);
            }
        });

        const activeDesc = [];
        let activeEmptyMsg = '';
        secoes.activeSec.paragraphs.forEach(pObj => {
            const norm = normalizarTexto(pObj.text);
            if (/nao\s+(?:possui|tem)\s+(?:nenhuma\s+)?ac[oõ]es|do(?:es)?\s+not\s+own\s+any\s+shares/i.test(norm)) {
                activeEmptyMsg = pObj.text;
            } else {
                activeDesc.push(pObj.text);
            }
        });

        const inactiveDesc = [];
        let inactiveEmptyMsg = '';
        secoes.inactiveSec.paragraphs.forEach(pObj => {
            const norm = normalizarTexto(pObj.text);
            if (/nao\s+tem\s+acoes\s+inativas|no\s+inactive\s+shares|do(?:es)?\s+not\s+have\s+any\s+inactive/i.test(norm)) {
                inactiveEmptyMsg = pObj.text;
            } else {
                inactiveDesc.push(pObj.text);
            }
        });

        return {
            activeShares,
            inactiveShares,
            activeDescription: activeDesc.join(' '),
            activeEmptyMsg,
            inactiveDescription: inactiveDesc.join(' '),
            inactiveEmptyMsg,
            license: {
                active: licActive,
                date: licDate,
                infoText: licInfoParas.join(' '),
                statusNode: licStatusNode
            }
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
            #${WRAP_ID} .pm-ac-hero {
                display: grid;
                grid-template-columns: repeat(4, minmax(0, 1fr));
                gap: 8px;
                margin-bottom: 12px;
            }
            @media (max-width: 600px) {
                #${WRAP_ID} .pm-ac-hero {
                    grid-template-columns: repeat(2, minmax(0, 1fr));
                }
            }
            #${WRAP_ID} .pm-ac-kpi {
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
            #${WRAP_ID} .pm-ac-kpi-lbl {
                font-size: 10px;
                font-weight: 600;
                color: #64748b;
                text-transform: uppercase;
                letter-spacing: 0.02em;
                line-height: 1.2;
            }
            #${WRAP_ID} .pm-ac-kpi-val {
                font-size: 13px;
                font-weight: 700;
                color: #1e293b;
                line-height: 1.25;
                overflow-wrap: anywhere;
                max-width: 100%;
            }
            #${WRAP_ID} .pm-ac-kpi-sub {
                font-size: 10.5px;
                font-weight: 600;
                color: #64748b;
                line-height: 1.2;
            }
            #${WRAP_ID} .pm-ac-kpi-val.is-ok {
                color: #047857;
            }
            #${WRAP_ID} .pm-ac-kpi-val.is-warn {
                color: #b45309;
            }
            #${WRAP_ID} .pm-ac-section {
                background: #ffffff;
                border: 1px solid #cfd6dc;
                border-radius: 8px;
                padding: 10px 11px;
                margin-bottom: 10px;
            }
            #${WRAP_ID} .pm-ac-sec-head {
                display: flex;
                align-items: center;
                justify-content: space-between;
                flex-wrap: wrap;
                gap: 8px;
                padding-bottom: 8px;
                margin-bottom: 9px;
                border-bottom: 1px solid #e2e8f0;
            }
            #${WRAP_ID} .pm-ac-sec-title {
                display: inline-flex;
                align-items: center;
                gap: 6px;
                font-size: 13px;
                font-weight: 700;
                color: #1e293b;
            }
            #${WRAP_ID} .pm-ac-sec-title svg {
                color: #5e7482;
                flex-shrink: 0;
            }
            #${WRAP_ID} .pm-ac-pill-count {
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
            #${WRAP_ID} .pm-ac-info-btn {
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
            #${WRAP_ID} .pm-ac-info-btn:hover {
                background: #eef2f5;
                color: #1e293b;
            }
            #${WRAP_ID} .pm-ac-info-note {
                margin: 0 0 9px 0;
                padding: 7px 9px;
                border-radius: 6px;
                background: #f1f5f9;
                border: 1px solid #dce3ea;
                font-size: 11px;
                line-height: 1.4;
                color: #475569;
            }
            #${WRAP_ID} .pm-ac-toolbar {
                display: flex;
                align-items: center;
                justify-content: space-between;
                flex-wrap: wrap;
                gap: 7px;
                margin-bottom: 9px;
            }
            #${WRAP_ID} .pm-ac-input,
            #${WRAP_ID} .pm-ac-select {
                height: 25px;
                padding: 0 8px;
                border: 1px solid #c5cdd2;
                border-radius: 5px;
                background: #ffffff;
                color: #1e293b;
                font-size: 11px;
                outline: none;
            }
            #${WRAP_ID} .pm-ac-input {
                width: 190px;
                max-width: 100%;
            }
            #${WRAP_ID} .pm-ac-input:focus,
            #${WRAP_ID} .pm-ac-select:focus {
                border-color: #5e7482;
            }
            #${WRAP_ID} .pm-ac-grid {
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 8px;
            }
            @media (max-width: 560px) {
                #${WRAP_ID} .pm-ac-grid {
                    grid-template-columns: 1fr;
                }
            }
            #${WRAP_ID} .pm-ac-card {
                background: #f9fafb;
                border: 1px solid #cfd6dc;
                border-left: 3.5px solid #5e7482;
                border-radius: 7px;
                padding: 9px 10px;
                display: flex;
                flex-direction: column;
                gap: 7px;
                min-width: 0;
                transition: border-color 0.15s ease, box-shadow 0.15s ease, background 0.15s ease;
            }
            #${WRAP_ID} .pm-ac-card.is-full {
                border-left-color: #1866b4;
                background: #f8fbff;
            }
            #${WRAP_ID} .pm-ac-card:hover {
                border-color: #9aa7b2;
                background: #ffffff;
                box-shadow: 0 2px 6px rgba(15, 23, 42, 0.06);
            }
            #${WRAP_ID} .pm-ac-card-top {
                display: flex;
                align-items: flex-start;
                justify-content: space-between;
                gap: 6px;
                min-width: 0;
            }
            #${WRAP_ID} .pm-ac-card-title {
                display: flex;
                align-items: center;
                gap: 7px;
                min-width: 0;
                flex: 1;
            }
            #${WRAP_ID} .pm-ac-ico {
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
            #${WRAP_ID} .pm-ac-card.is-full .pm-ac-ico {
                background: #e7f0fb;
                border-color: #bfd4f2;
                color: #1866b4;
            }
            #${WRAP_ID} .pm-ac-name {
                font-size: 12px;
                font-weight: 700;
                line-height: 1.25;
                min-width: 0;
                word-break: break-word;
            }
            #${WRAP_ID} .pm-ac-name a {
                color: #1e293b;
                text-decoration: none;
            }
            #${WRAP_ID} .pm-ac-name a:hover {
                color: #1866b4;
                text-decoration: underline;
            }
            #${WRAP_ID} .pm-ac-discard-btn {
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
            #${WRAP_ID} .pm-ac-discard-btn:hover {
                border-color: #fca5a5;
                background: #fef2f2;
                color: #dc2626;
            }
            #${WRAP_ID} .pm-ac-progress-wrap {
                display: flex;
                flex-direction: column;
                gap: 4px;
            }
            #${WRAP_ID} .pm-ac-progress-bar {
                height: 6px;
                width: 100%;
                border-radius: 999px;
                background: #e2e8f0;
                overflow: hidden;
            }
            #${WRAP_ID} .pm-ac-progress-fill {
                height: 100%;
                border-radius: 999px;
                background: #1866b4;
            }
            #${WRAP_ID} .pm-ac-card.is-full .pm-ac-progress-fill {
                background: #10b981;
            }
            #${WRAP_ID} .pm-ac-meta {
                display: flex;
                align-items: center;
                justify-content: space-between;
                flex-wrap: wrap;
                gap: 5px;
            }
            #${WRAP_ID} .pm-ac-pill {
                display: inline-flex;
                align-items: center;
                gap: 4px;
                padding: 2px 7px;
                border-radius: 999px;
                background: #eef2f5;
                border: 1px solid #d5dde4;
                font-size: 10.5px;
                font-weight: 600;
                color: #334155;
            }
            #${WRAP_ID} .pm-ac-pill.is-full {
                background: #ecfdf5;
                border-color: #a7f3d0;
                color: #047857;
            }
            #${WRAP_ID} .pm-ac-pill.is-partial {
                background: #eff6ff;
                border-color: #bfdbfe;
                color: #1d4ed8;
            }
            #${WRAP_ID} .pm-ac-empty {
                padding: 11px;
                text-align: center;
                font-size: 11.5px;
                color: #64748b;
                background: #f8fafc;
                border: 1px dashed #cbd5e1;
                border-radius: 6px;
            }
            #${WRAP_ID} .pm-ac-reactivate-btn {
                display: inline-flex;
                align-items: center;
                gap: 4px;
                padding: 3px 8px;
                border-radius: 5px;
                border: 1px solid #93c5fd;
                background: #eff6ff;
                color: #1d4ed8;
                font-size: 10.5px;
                font-weight: 600;
                cursor: pointer;
            }
            #${WRAP_ID} .pm-ac-reactivate-btn:hover {
                background: #dbeafe;
            }
            #${WRAP_ID} .pm-ac-lic-box {
                display: flex;
                align-items: center;
                justify-content: space-between;
                flex-wrap: wrap;
                gap: 8px;
                padding: 9px 10px;
                border-radius: 7px;
                border: 1px solid #d5dde4;
                background: #f8fafc;
            }
            #${WRAP_ID} .pm-ac-lic-box.is-active {
                background: #f0fdf4;
                border-color: #bbf7d0;
            }
            #${WRAP_ID} .pm-ac-lic-box.is-missing {
                background: #fffbeb;
                border-color: #fde68a;
            }
            #${WRAP_ID} .pm-ac-lic-status {
                display: inline-flex;
                align-items: center;
                gap: 6px;
                font-size: 12px;
                font-weight: 700;
                color: #1e293b;
            }
            #${WRAP_ID} .pm-ac-lic-box.is-active .pm-ac-lic-status {
                color: #065f46;
            }
            #${WRAP_ID} .pm-ac-lic-box.is-missing .pm-ac-lic-status {
                color: #92400e;
            }
            #${WRAP_ID} .pm-ac-footer,
            #${ORIG_BAR_ID} {
                display: flex;
                justify-content: flex-end;
                margin-top: 6px;
            }
            .pm-ac-orig-btn {
                padding: 4px 10px;
                border-radius: 5px;
                border: 1px solid #b8c2ca;
                background: #eef2f5;
                color: #334155;
                font-size: 11px;
                font-weight: 600;
                cursor: pointer;
            }
            .pm-ac-orig-btn:hover {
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

    function criarCardAcaoAtiva(item) {
        const isFull = item.pct >= 99.99;
        const pctClamped = Math.max(0, Math.min(100, item.pct || 0));

        const card = document.createElement('div');
        card.className = `pm-ac-card${isFull ? ' is-full' : ''}`;

        const top = document.createElement('div');
        top.className = 'pm-ac-card-top';

        const titleWrap = document.createElement('div');
        titleWrap.className = 'pm-ac-card-title';

        const ico = document.createElement('span');
        ico.className = 'pm-ac-ico';
        ico.innerHTML = SVG_MAP.companhia;

        const nameEl = document.createElement('div');
        nameEl.className = 'pm-ac-name';
        nameEl.appendChild(criarLink(item.name, item.href, item.onclickAttr));

        titleWrap.appendChild(ico);
        titleWrap.appendChild(nameEl);
        top.appendChild(titleWrap);

        if (item.discardEl) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'pm-ac-discard-btn';
            btn.title = tUtils('Desfazer-se das ações', 'Discard shares');
            btn.innerHTML = SVG_MAP.fechar;
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                item.discardEl.click();
            });
            top.appendChild(btn);
        }

        card.appendChild(top);

        const progWrap = document.createElement('div');
        progWrap.className = 'pm-ac-progress-wrap';

        const bar = document.createElement('div');
        bar.className = 'pm-ac-progress-bar';
        const fill = document.createElement('div');
        fill.className = 'pm-ac-progress-fill';
        fill.style.width = `${pctClamped}%`;
        bar.appendChild(fill);
        progWrap.appendChild(bar);

        const meta = document.createElement('div');
        meta.className = 'pm-ac-meta';

        const qtyPill = document.createElement('span');
        qtyPill.className = 'pm-ac-pill';
        qtyPill.textContent = `${item.qtyText} ${item.qty === 1 ? tUtils('ação', 'share') : tUtils('ações', 'shares')}`;

        const pctPill = document.createElement('span');
        pctPill.className = `pm-ac-pill ${isFull ? 'is-full' : 'is-partial'}`;
        pctPill.textContent = isFull
            ? `${item.pctText} • ${tUtils('Controle total', 'Full control')}`
            : item.pctText;

        meta.appendChild(qtyPill);
        meta.appendChild(pctPill);
        progWrap.appendChild(meta);
        card.appendChild(progWrap);

        return card;
    }

    function ordenarAcoes(list, sortMode) {
        const loc = localeUtils();
        const copy = [...list];
        copy.sort((a, b) => {
            if (sortMode === 'nome') {
                return a.name.localeCompare(b.name, loc, { sensitivity: 'base' });
            }
            if (sortMode === 'pct_asc') {
                return (a.pct - b.pct) || a.name.localeCompare(b.name, loc, { sensitivity: 'base' });
            }
            if (sortMode === 'qty_desc') {
                return (b.qty - a.qty) || a.name.localeCompare(b.name, loc, { sensitivity: 'base' });
            }
            // pct_desc
            return (b.pct - a.pct) || (b.qty - a.qty) || a.name.localeCompare(b.name, loc, { sensitivity: 'base' });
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
        if (lerModoVisualModulo('acoes-companhia') !== 'adaptada') {
            restaurarOriginal();
            return;
        }

        const secoes = encontrarSecoesAcoes();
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
            btnBack.className = 'pm-ac-orig-btn';
            btnBack.textContent = tUtils('Voltar ao visual adaptado', 'Back to adapted view');
            btnBack.onclick = () => {
                salvarVerOriginalLocal(false);
                renderizar();
            };
            bar.appendChild(btnBack);
            secoes.anchorNode.parentNode.insertBefore(bar, secoes.anchorNode);
            return;
        }

        const dados = extrairDadosAcoes(secoes);

        secoes.origNodes.forEach(node => {
            if (node && node.classList) node.classList.add(ORIG_HIDDEN_CLASS);
        });

        const wrap = document.createElement('div');
        wrap.id = WRAP_ID;
        wrap.className = 'pm-ba-ignore';

        const totalCompanhias = dados.activeShares.length;
        const controleTotal = dados.activeShares.filter(s => s.pct >= 99.99).length;
        const totalAcoes = dados.activeShares.reduce((acc, s) => acc + (s.qty || 0), 0);

        // 1. Hero KPIs
        const hero = document.createElement('div');
        hero.className = 'pm-ac-hero';
        const licKpiTxt = dados.license.active ? tUtils('Ativa', 'Active') : tUtils('Inativa', 'None');
        const licSubTxt = dados.license.active && dados.license.date ? dados.license.date : '';
        const kpis = [
            { lbl: tUtils('Companhias', 'Companies'), val: String(totalCompanhias), sub: '', cls: '' },
            { lbl: tUtils('Controle 100%', '100% Control'), val: String(controleTotal), sub: '', cls: controleTotal > 0 ? 'is-ok' : '' },
            { lbl: tUtils('Total de ações', 'Total shares'), val: totalAcoes.toLocaleString(localeUtils()), sub: '', cls: '' },
            { lbl: tUtils('Licença transf.', 'Transfer license'), val: licKpiTxt, sub: licSubTxt, cls: dados.license.active ? 'is-ok' : 'is-warn' }
        ];
        kpis.forEach(k => {
            const box = document.createElement('div');
            box.className = 'pm-ac-kpi';
            const l = document.createElement('span');
            l.className = 'pm-ac-kpi-lbl';
            l.textContent = k.lbl;
            const v = document.createElement('span');
            v.className = `pm-ac-kpi-val${k.cls ? ` ${k.cls}` : ''}`;
            v.textContent = k.val;
            box.appendChild(l);
            box.appendChild(v);
            if (k.sub) {
                const sub = document.createElement('span');
                sub.className = 'pm-ac-kpi-sub';
                sub.textContent = k.sub;
                box.appendChild(sub);
            }
            hero.appendChild(box);
        });
        wrap.appendChild(hero);

        // 2. Seção: Ações de companhia
        if (secoes.activeSec.present) {
            const sec = document.createElement('div');
            sec.className = 'pm-ac-section';

            const head = document.createElement('div');
            head.className = 'pm-ac-sec-head';

            const title = document.createElement('div');
            title.className = 'pm-ac-sec-title';
            title.innerHTML = SVG_MAP.grafico;
            const titleTxt = document.createElement('span');
            titleTxt.textContent = secoes.activeSec.headingText || tUtils('Ações de companhia', 'Company shares');
            title.appendChild(titleTxt);

            const right = document.createElement('div');
            right.style.cssText = 'display:inline-flex;align-items:center;gap:6px;';
            const pillCount = document.createElement('span');
            pillCount.className = 'pm-ac-pill-count';
            pillCount.textContent = String(totalCompanhias);
            right.appendChild(pillCount);

            let infoNote = null;
            if (dados.activeDescription) {
                infoNote = document.createElement('div');
                infoNote.className = 'pm-ac-info-note';
                infoNote.style.display = 'none';
                infoNote.textContent = dados.activeDescription;

                const infoBtn = document.createElement('button');
                infoBtn.type = 'button';
                infoBtn.className = 'pm-ac-info-btn';
                infoBtn.innerHTML = `${SVG_MAP.info}<span>${tUtils('Sobre', 'Info')}</span>`;
                infoBtn.onclick = () => {
                    infoNote.style.display = infoNote.style.display === 'none' ? 'block' : 'none';
                };
                right.appendChild(infoBtn);
            }

            head.appendChild(title);
            head.appendChild(right);
            sec.appendChild(head);
            if (infoNote) sec.appendChild(infoNote);

            const toolbar = document.createElement('div');
            toolbar.className = 'pm-ac-toolbar';

            const searchInput = document.createElement('input');
            searchInput.type = 'search';
            searchInput.className = 'pm-ac-input';
            searchInput.value = currentSearchTerm;
            searchInput.placeholder = tUtils('Filtrar companhia...', 'Filter company...');

            const sortSelect = document.createElement('select');
            sortSelect.className = 'pm-ac-select';
            const sortOpts = [
                { val: 'pct_desc', lbl: tUtils('Ordem: Maior %', 'Sort: Highest %') },
                { val: 'pct_asc', lbl: tUtils('Ordem: Menor %', 'Sort: Lowest %') },
                { val: 'qty_desc', lbl: tUtils('Ordem: Maior quantia', 'Sort: Most shares') },
                { val: 'nome', lbl: tUtils('Ordem: Nome (A-Z)', 'Sort: Name (A-Z)') }
            ];
            let activeSort = lerSortMode();
            sortOpts.forEach(opt => {
                const o = document.createElement('option');
                o.value = opt.val;
                o.textContent = opt.lbl;
                if (opt.val === activeSort) o.selected = true;
                sortSelect.appendChild(o);
            });

            toolbar.appendChild(searchInput);
            toolbar.appendChild(sortSelect);
            sec.appendChild(toolbar);

            const gridHost = document.createElement('div');
            function renderActiveList() {
                gridHost.innerHTML = '';
                const qNorm = normalizarTexto(currentSearchTerm);
                const filtered = dados.activeShares.filter(s => !qNorm || normalizarTexto(s.name).includes(qNorm));

                pillCount.textContent = qNorm ? `${filtered.length}/${totalCompanhias}` : String(totalCompanhias);

                if (!filtered.length) {
                    const empty = document.createElement('div');
                    empty.className = 'pm-ac-empty';
                    empty.textContent = totalCompanhias
                        ? tUtils('Nenhuma companhia encontrada com esse filtro.', 'No company matches this filter.')
                        : (dados.activeEmptyMsg || tUtils('Você não possui ações em nenhuma companhia.', 'You do not own shares in any company.'));
                    gridHost.appendChild(empty);
                    return;
                }

                const grid = document.createElement('div');
                grid.className = 'pm-ac-grid';
                ordenarAcoes(filtered, activeSort).forEach(item => grid.appendChild(criarCardAcaoAtiva(item)));
                gridHost.appendChild(grid);
            }

            searchInput.addEventListener('input', () => {
                currentSearchTerm = searchInput.value || '';
                renderActiveList();
            });
            sortSelect.addEventListener('change', () => {
                activeSort = sortSelect.value || 'pct_desc';
                salvarSortMode(activeSort);
                renderActiveList();
            });

            renderActiveList();
            sec.appendChild(gridHost);
            wrap.appendChild(sec);
        }

        // 3. Seção: Ações inativas
        if (secoes.inactiveSec.present) {
            const sec = document.createElement('div');
            sec.className = 'pm-ac-section';

            const head = document.createElement('div');
            head.className = 'pm-ac-sec-head';

            const title = document.createElement('div');
            title.className = 'pm-ac-sec-title';
            title.innerHTML = SVG_MAP.inativa;
            const titleTxt = document.createElement('span');
            titleTxt.textContent = secoes.inactiveSec.headingText || tUtils('Ações inativas', 'Inactive shares');
            title.appendChild(titleTxt);

            const right = document.createElement('div');
            right.style.cssText = 'display:inline-flex;align-items:center;gap:6px;';
            const pillCount = document.createElement('span');
            pillCount.className = 'pm-ac-pill-count';
            pillCount.textContent = String(dados.inactiveShares.length);
            right.appendChild(pillCount);

            let infoNote = null;
            if (dados.inactiveDescription) {
                infoNote = document.createElement('div');
                infoNote.className = 'pm-ac-info-note';
                infoNote.style.display = 'none';
                infoNote.textContent = dados.inactiveDescription;

                const infoBtn = document.createElement('button');
                infoBtn.type = 'button';
                infoBtn.className = 'pm-ac-info-btn';
                infoBtn.innerHTML = `${SVG_MAP.info}<span>${tUtils('Sobre', 'Info')}</span>`;
                infoBtn.onclick = () => {
                    infoNote.style.display = infoNote.style.display === 'none' ? 'block' : 'none';
                };
                right.appendChild(infoBtn);
            }

            head.appendChild(title);
            head.appendChild(right);
            sec.appendChild(head);
            if (infoNote) sec.appendChild(infoNote);

            if (dados.inactiveShares.length > 0) {
                const grid = document.createElement('div');
                grid.className = 'pm-ac-grid';
                dados.inactiveShares.forEach(item => {
                    const card = document.createElement('div');
                    card.className = 'pm-ac-card';

                    const top = document.createElement('div');
                    top.className = 'pm-ac-card-top';

                    const titleWrap = document.createElement('div');
                    titleWrap.className = 'pm-ac-card-title';
                    const ico = document.createElement('span');
                    ico.className = 'pm-ac-ico';
                    ico.innerHTML = SVG_MAP.inativa;
                    const nameEl = document.createElement('div');
                    nameEl.className = 'pm-ac-name';
                    nameEl.appendChild(criarLink(item.name, item.href));

                    titleWrap.appendChild(ico);
                    titleWrap.appendChild(nameEl);
                    top.appendChild(titleWrap);

                    if (item.actionEl) {
                        const btn = document.createElement('button');
                        btn.type = 'button';
                        btn.className = 'pm-ac-reactivate-btn';
                        btn.innerHTML = `${SVG_MAP.reativar}<span>${tUtils('Reativar', 'Reactivate')}</span>`;
                        btn.onclick = (e) => {
                            e.stopPropagation();
                            item.actionEl.click();
                        };
                        top.appendChild(btn);
                    }

                    card.appendChild(top);
                    if (item.extraText) {
                        const meta = document.createElement('div');
                        meta.className = 'pm-ac-meta';
                        const p = document.createElement('span');
                        p.className = 'pm-ac-pill';
                        p.textContent = item.extraText;
                        meta.appendChild(p);
                        card.appendChild(meta);
                    }
                    grid.appendChild(card);
                });
                sec.appendChild(grid);
            } else {
                const empty = document.createElement('div');
                empty.className = 'pm-ac-empty';
                empty.textContent = dados.inactiveEmptyMsg || tUtils('Você não tem ações inativas em nenhuma companhia.', 'You do not have inactive shares in any company.');
                sec.appendChild(empty);
            }

            wrap.appendChild(sec);
        }

        // 4. Seção: Licença de Transferência de Ações
        if (secoes.licenseSec.present) {
            const sec = document.createElement('div');
            sec.className = 'pm-ac-section';

            const head = document.createElement('div');
            head.className = 'pm-ac-sec-head';

            const title = document.createElement('div');
            title.className = 'pm-ac-sec-title';
            title.innerHTML = SVG_MAP.licenca;
            const titleTxt = document.createElement('span');
            titleTxt.textContent = secoes.licenseSec.headingText || tUtils('Licença de Transferência de Ações', 'Share Transfer License');
            title.appendChild(titleTxt);

            const right = document.createElement('div');
            right.style.cssText = 'display:inline-flex;align-items:center;gap:6px;';
            let infoNote = null;
            if (dados.license.infoText) {
                infoNote = document.createElement('div');
                infoNote.className = 'pm-ac-info-note';
                infoNote.style.display = 'none';
                infoNote.textContent = dados.license.infoText;

                const infoBtn = document.createElement('button');
                infoBtn.type = 'button';
                infoBtn.className = 'pm-ac-info-btn';
                infoBtn.innerHTML = `${SVG_MAP.info}<span>${tUtils('Sobre', 'Info')}</span>`;
                infoBtn.onclick = () => {
                    infoNote.style.display = infoNote.style.display === 'none' ? 'block' : 'none';
                };
                right.appendChild(infoBtn);
            }

            head.appendChild(title);
            head.appendChild(right);
            sec.appendChild(head);
            if (infoNote) sec.appendChild(infoNote);

            const licBox = document.createElement('div');
            licBox.className = `pm-ac-lic-box ${dados.license.active ? 'is-active' : 'is-missing'}`;

            const statusLeft = document.createElement('div');
            statusLeft.className = 'pm-ac-lic-status';
            statusLeft.innerHTML = SVG_MAP.licenca;
            const statusText = document.createElement('span');
            if (dados.license.statusNode) {
                statusText.textContent = limparTexto(dados.license.statusNode.textContent);
            } else {
                statusText.textContent = dados.license.active
                    ? tUtils('Licença de transferência de ações ativa.', 'Share transfer license active.')
                    : tUtils('Sem licença de transferência de ações.', 'No share transfer license.');
            }
            statusLeft.appendChild(statusText);
            licBox.appendChild(statusLeft);

            if (dados.license.date) {
                const datePill = document.createElement('span');
                datePill.className = 'pm-ac-pill is-full';
                datePill.innerHTML = SVG_MAP.calendario;
                const sp = document.createElement('span');
                sp.textContent = dados.license.date;
                datePill.appendChild(sp);
                licBox.appendChild(datePill);
            } else if (!dados.license.active && dados.license.statusNode) {
                const storeLink = dados.license.statusNode.querySelector && dados.license.statusNode.querySelector('a[href]');
                if (storeLink) {
                    const linkClone = storeLink.cloneNode(true);
                    linkClone.className = 'pm-ac-reactivate-btn';
                    linkClone.style.textDecoration = 'none';
                    licBox.appendChild(linkClone);
                }
            }

            sec.appendChild(licBox);
            wrap.appendChild(sec);
        }

        const footer = document.createElement('div');
        footer.className = 'pm-ac-footer';
        const btnOrig = document.createElement('button');
        btnOrig.type = 'button';
        btnOrig.className = 'pm-ac-orig-btn';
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
        const modo = lerModoVisualModulo('acoes-companhia');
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
