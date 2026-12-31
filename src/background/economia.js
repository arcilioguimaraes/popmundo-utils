import { lerModoVisualModulo } from '../core/storage.js';
import { tUtils, fmtUtils, localeUtils } from '../core/i18n.js';

// =========================================================================
// MÓDULO ISOLADO: Economia (/Character/Economy)
// Ativo no visual "Adaptada": calcula totais (bolso, bancos, patrimônio),
// destaca status de contas a pagar e organiza contas bancárias em cards
// com filtro (Todas / Com saldo / Zeradas), busca e ordenação sem
// requisições extras.
// =========================================================================
export const ModuloEconomia = (() => {
    const STYLE_ID = 'pm-ec-styles';
    const WRAP_ID = 'pm-ec-wrap';
    const ORIG_BAR_ID = 'pm-ec-orig-bar';
    const ORIG_HIDDEN_CLASS = 'pm-ec-orig-hidden';
    const STORAGE_KEY_LOCAL_ORIG = 'pm_utils_ec_ver_original_v1';
    const STORAGE_KEY_FILTER_MODE = 'pm_utils_ec_filter_v1';
    const STORAGE_KEY_SORT_MODE = 'pm_utils_ec_sort_v1';

    const REGEX_ROTA_ECONOMIA = /\/World\/Popmundo\.aspx\/Character\/Econom(?:y|ia)(?:\/\d+)?\/?$/i;

    const SVG_MAP = {
        carteira: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4Z"/></svg>',
        recibo: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M8 7h8"/><path d="M8 11h8"/><path d="M8 15h5"/></svg>',
        banco: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 21h18"/><path d="M3 10h18"/><path d="M5 6l7-3 7 3"/><path d="M4 10v11"/><path d="M20 10v11"/><path d="M8 14v3"/><path d="M12 14v3"/><path d="M16 14v3"/></svg>',
        check: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>',
        alerta: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>',
        info: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>',
        setaDir: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>'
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

    function ehElementoOculto(node) {
        if (!node || node.nodeType !== 1) return false;
        if (typeof node.hasAttribute === 'function' && node.hasAttribute('hidden')) return true;
        const cls = typeof node.className === 'string' ? node.className : '';
        if (/\b(?:hidden|hide|sortkey|sort-key|sortvalue|sort-value|invisible|d-none)\b/i.test(cls)) return true;
        const st = typeof node.getAttribute === 'function' ? (node.getAttribute('style') || '') : '';
        if (/display\s*:\s*none|visibility\s*:\s*hidden|font-size\s*:\s*0(?:px|em|rem|%)?(?:\s|;|$)/i.test(st)) return true;
        if (node.style && (node.style.display === 'none' || node.style.visibility === 'hidden' || node.style.fontSize === '0px')) return true;
        try {
            if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
                const cs = window.getComputedStyle(node);
                if (cs && (cs.display === 'none' || cs.visibility === 'hidden' || cs.fontSize === '0px')) return true;
            }
        } catch (_) {}
        return false;
    }

    function extrairTextoVisivel(el, { moneyCell = false } = {}) {
        if (!el) return '';
        if (el.nodeType === 3) return limparTexto(el.nodeValue || '');

        if (typeof el.innerText === 'string' && el.isConnected !== false) {
            const inner = limparTexto(el.innerText);
            if (inner) return inner;
        }

        const clone = typeof el.cloneNode === 'function' ? el.cloneNode(true) : null;
        if (clone && typeof el.querySelectorAll === 'function' && typeof clone.querySelectorAll === 'function') {
            const fullTxt = limparTexto(el.textContent || '');
            const hasCurrencySuffix = /(?:M\$|\$|€|£)/i.test(fullTxt);
            const origDescendants = Array.from(el.querySelectorAll('*'));
            const cloneDescendants = Array.from(clone.querySelectorAll('*'));
            for (let i = origDescendants.length - 1; i >= 0; i--) {
                const od = origDescendants[i];
                const isNumericSortSpan = moneyCell && hasCurrencySuffix && od.tagName === 'SPAN' && /^\d+$/.test(limparTexto(od.textContent || ''));
                if ((ehElementoOculto(od) || isNumericSortSpan) && cloneDescendants[i]) {
                    cloneDescendants[i].remove();
                }
            }
            const cleaned = limparTexto(clone.textContent || '');
            if (cleaned) return cleaned;
        }

        return limparTexto(el.textContent || '');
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

    function lerFilterMode() {
        try {
            const val = localStorage.getItem(STORAGE_KEY_FILTER_MODE);
            if (val === 'todas' || val === 'saldo' || val === 'zeradas') return val;
        } catch (_) {}
        return 'todas';
    }

    function salvarFilterMode(mode) {
        try {
            localStorage.setItem(STORAGE_KEY_FILTER_MODE, mode);
        } catch (_) {}
    }

    function lerSortMode() {
        try {
            const val = localStorage.getItem(STORAGE_KEY_SORT_MODE);
            if (val === 'valor_desc' || val === 'valor_asc' || val === 'nome' || val === 'original') return val;
        } catch (_) {}
        return 'valor_desc';
    }

    function salvarSortMode(mode) {
        try {
            localStorage.setItem(STORAGE_KEY_SORT_MODE, mode);
        } catch (_) {}
    }

    function parseValorMonetario(rawText) {
        const cleaned = limparTexto(rawText);
        if (!cleaned) return { amount: 0, suffix: 'M$', found: false };

        const mNum = /(-?[\d.,]+)\s*(M\$|\$|€|£)?/i.exec(cleaned);
        if (!mNum || !mNum[1]) return { amount: 0, suffix: 'M$', found: false };

        let numStr = mNum[1];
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
        const mSuffix = /(M\$|\$|€|£)/i.exec(cleaned);
        return {
            amount: Number.isFinite(amount) ? amount : 0,
            suffix: mSuffix ? mSuffix[1] : 'M$',
            found: Number.isFinite(amount)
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

    function isEconomyHeading(txt) {
        const n = normalizarTexto(txt);
        return /^(?:economia|economy|finances?)$/.test(n);
    }

    function isBillsHeading(txt) {
        const n = normalizarTexto(txt);
        return /^(?:contas|bills?)$/.test(n);
    }

    function isBankHeading(txt) {
        const n = normalizarTexto(txt);
        return /^(?:contas\s+bancarias(?:\s+e\s+emprestimos)?|bank\s+accounts?(?:\s+and\s+loans?)?)$/.test(n);
    }

    function encontrarSecoesEconomia() {
        const ppmContent = document.getElementById('ppm-content');
        if (!ppmContent) return null;

        const headings = Array.from(ppmContent.querySelectorAll('h1, h2, h3')).filter(h => !h.closest(`#${WRAP_ID}, .pm-ba-ignore`));
        const ecoH = headings.find(h => isEconomyHeading(h.textContent));
        const billsH = headings.find(h => isBillsHeading(h.textContent));
        const bankH = headings.find(h => isBankHeading(h.textContent));

        const path = window.location?.pathname || '';
        const routeMatch = REGEX_ROTA_ECONOMIA.test(path);
        const matchCount = [ecoH, billsH, bankH].filter(Boolean).length;
        if (matchCount === 0) return null;
        if (!routeMatch && matchCount < 2) return null;

        const collectBoxOrRange = (h, nextH) => {
            if (!h) return { present: false, box: null, headingText: '', elements: [], textBlocks: [], tables: [] };
            const box = h.closest('.box');
            if (box && (!nextH || !box.contains(nextH))) {
                const tables = Array.from(box.querySelectorAll('table'));
                const textBlocks = [];
                Array.from(box.children).forEach(ch => {
                    if (ch === h || ch.tagName === 'TABLE' || (ch.querySelector && ch.querySelector('table'))) return;
                    const t = limparTexto(ch.textContent);
                    if (t) textBlocks.push({ text: t, node: ch });
                });
                return {
                    present: true,
                    box,
                    headingText: limparTexto(h.textContent),
                    elements: [box],
                    textBlocks,
                    tables
                };
            }

            const elements = [];
            const textBlocks = [];
            const tables = [];
            let cur = h;
            while (cur) {
                if (nextH && (cur === nextH || (cur.contains && cur.contains(nextH)))) break;
                if (cur.id === WRAP_ID || cur.id === ORIG_BAR_ID) {
                    cur = cur.nextElementSibling;
                    continue;
                }
                elements.push(cur);
                if (cur !== h) {
                    if (cur.tagName === 'TABLE') {
                        tables.push(cur);
                    } else if (cur.querySelector && cur.querySelector('table')) {
                        const inner = Array.from(cur.querySelectorAll('table'));
                        inner.forEach(tb => { if (!tables.includes(tb)) tables.push(tb); });
                    } else {
                        const t = limparTexto(cur.textContent);
                        if (t) textBlocks.push({ text: t, node: cur });
                    }
                }
                cur = cur.nextElementSibling;
            }
            return {
                present: true,
                box: null,
                headingText: limparTexto(h.textContent),
                elements,
                textBlocks,
                tables
            };
        };

        const ordered = [ecoH, billsH, bankH].filter(Boolean);
        const nextOf = (h) => {
            const idx = ordered.indexOf(h);
            return idx >= 0 && idx + 1 < ordered.length ? ordered[idx + 1] : null;
        };

        const ecoSec = collectBoxOrRange(ecoH, nextOf(ecoH));
        const billsSec = collectBoxOrRange(billsH, nextOf(billsH));
        const bankSec = collectBoxOrRange(bankH, nextOf(bankH));

        const origNodes = Array.from(new Set([
            ...ecoSec.elements,
            ...billsSec.elements,
            ...bankSec.elements
        ])).filter(Boolean);

        const anchorNode = ecoSec.box || ecoH || billsSec.box || billsH || bankSec.box || bankH || ppmContent;

        return {
            ppmContent,
            anchorNode,
            origNodes,
            ecoSec,
            billsSec,
            bankSec
        };
    }

    function extrairDadosEconomia(secoes) {
        // 1. Dinheiro nos bolsos
        let pocketAmount = 0;
        let pocketSuffix = 'M$';
        let pocketText = '';
        let pocketFound = false;
        const ecoInfo = [];

        (secoes.ecoSec.textBlocks || []).forEach(b => {
            const norm = normalizarTexto(b.text);
            if (/atualmente\s+tem|nos\s+bolsos|currently\s+has|in\s+(?:his|her|their)\s+pockets?|on\s+hand/i.test(norm)) {
                const parsed = parseValorMonetario(b.text);
                if (parsed.found) {
                    pocketAmount = parsed.amount;
                    pocketSuffix = parsed.suffix;
                    pocketFound = true;
                }
                pocketText = b.text;
            } else {
                ecoInfo.push(b.text);
            }
        });

        // 2. Contas a pagar
        const bills = [];
        const billsInfo = [];
        let billsPaidText = '';

        (secoes.billsSec.tables || []).forEach(tbl => {
            const rows = Array.from(tbl.querySelectorAll('tr'));
            rows.forEach(tr => {
                if (tr.querySelector('th')) return;
                const tds = Array.from(tr.querySelectorAll('td'));
                if (!tds.length) return;
                const desc = extrairTextoVisivel(tds[0]);
                if (!desc) return;
                let amount = 0;
                let amountText = '';
                for (let i = 1; i < tds.length; i++) {
                    const txt = extrairTextoVisivel(tds[i], { moneyCell: true });
                    if (/M\$|\$|€|£|[\d.,]+/.test(txt) && !amountText) {
                        const p = parseValorMonetario(txt);
                        if (p.found) {
                            amount = p.amount;
                            amountText = txt;
                        }
                    }
                }
                const payEl = tr.querySelector('input[type="submit"], input[type="button"], input[type="image"], button, td:last-child a');
                const mainLink = tds[0].querySelector('a[href]');
                bills.push({
                    title: desc,
                    href: mainLink ? mainLink.getAttribute('href') : '',
                    amount,
                    amountText,
                    payEl: payEl && payEl !== mainLink ? payEl : null
                });
            });
        });

        (secoes.billsSec.textBlocks || []).forEach(b => {
            const norm = normalizarTexto(b.text);
            if (/todas\s+as\s+contas\s+foram\s+pagas|all\s+bills\s+have\s+been\s+paid|no\s+unpaid\s+bills/i.test(norm)) {
                billsPaidText = b.text;
            } else if (/pague\s+suas\s+contas|pay\s+your\s+bills|d[ií]vidas|criminal\s+record/i.test(norm)) {
                billsInfo.push(b.text);
            } else if (!billsPaidText) {
                billsPaidText = b.text;
            }
        });

        // 3. Contas bancárias e empréstimos
        const bankAccounts = [];
        const extraBankTables = [];
        const bankInfo = [];
        const extraBankNotes = [];

        const bankTables = secoes.bankSec.tables || [];
        if (bankTables.length > 0) {
            const primaryTbl = bankTables[0];
            const rows = Array.from(primaryTbl.querySelectorAll('tr'));
            rows.forEach((tr, idx) => {
                if (tr.querySelector('th')) return;
                const tds = Array.from(tr.querySelectorAll('td'));
                if (tds.length < 2) return;
                const accLink = tds[0].querySelector('a[href]');
                const name = extrairTextoVisivel(accLink || tds[0]);
                if (!name) return;

                const valText = extrairTextoVisivel(tds[tds.length - 1], { moneyCell: true });
                const valParsed = parseValorMonetario(valText);

                bankAccounts.push({
                    idx,
                    name,
                    href: accLink ? accLink.getAttribute('href') : '',
                    onclickAttr: accLink ? accLink.getAttribute('onclick') : '',
                    amount: valParsed.amount,
                    amountText: valText || formatarMoeda(0, valParsed.suffix),
                    suffix: valParsed.suffix
                });
            });

            if (bankTables.length > 1) {
                bankTables.slice(1).forEach(tb => extraBankTables.push(tb));
            }
        }

        (secoes.bankSec.textBlocks || []).forEach(b => {
            const norm = normalizarTexto(b.text);
            if (/o\s+dinheiro\s+que\s+est[aá]\s+em\s+contas\s+banc[aá]rias|money\s+in\s+bank\s+accounts/i.test(norm)) {
                bankInfo.push(b.text);
            } else {
                extraBankNotes.push(b);
            }
        });

        return {
            pocket: { amount: pocketAmount, suffix: pocketSuffix, text: pocketText, found: pocketFound },
            ecoInfo: ecoInfo.join(' '),
            bills,
            billsInfo: billsInfo.join(' '),
            billsPaidText,
            bankAccounts,
            extraBankTables,
            bankInfo: bankInfo.join(' '),
            extraBankNotes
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
            #${WRAP_ID} .pm-ec-hero {
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 8px;
                margin-bottom: 12px;
            }
            @media (max-width: 520px) {
                #${WRAP_ID} .pm-ec-hero {
                    grid-template-columns: 1fr;
                }
            }
            #${WRAP_ID} .pm-ec-kpi {
                background: #ffffff;
                border: 1px solid #cfd6dc;
                border-radius: 7px;
                padding: 9px 11px;
                display: flex;
                flex-direction: column;
                gap: 2px;
                min-width: 0;
                overflow: hidden;
            }
            #${WRAP_ID} .pm-ec-kpi-lbl {
                font-size: 10px;
                font-weight: 600;
                color: #64748b;
                text-transform: uppercase;
                letter-spacing: 0.02em;
                line-height: 1.2;
            }
            #${WRAP_ID} .pm-ec-kpi-val {
                font-size: 14px;
                font-weight: 700;
                color: #1e293b;
                line-height: 1.25;
                overflow-wrap: anywhere;
                max-width: 100%;
            }
            #${WRAP_ID} .pm-ec-kpi-val.is-ok {
                color: #047857;
            }
            #${WRAP_ID} .pm-ec-kpi-val.is-accent {
                color: #1866b4;
            }
            #${WRAP_ID} .pm-ec-kpi-val.is-warn {
                color: #b91c1c;
            }
            #${WRAP_ID} .pm-ec-kpi-sub {
                font-size: 10.5px;
                font-weight: 600;
                color: #64748b;
                line-height: 1.25;
            }
            #${WRAP_ID} .pm-ec-section {
                background: #ffffff;
                border: 1px solid #cfd6dc;
                border-radius: 8px;
                padding: 10px 11px;
                margin-bottom: 10px;
            }
            #${WRAP_ID} .pm-ec-sec-head {
                display: flex;
                align-items: center;
                justify-content: space-between;
                flex-wrap: wrap;
                gap: 8px;
                padding-bottom: 8px;
                margin-bottom: 9px;
                border-bottom: 1px solid #e2e8f0;
            }
            #${WRAP_ID} .pm-ec-sec-title {
                display: inline-flex;
                align-items: center;
                gap: 6px;
                font-size: 13px;
                font-weight: 700;
                color: #1e293b;
            }
            #${WRAP_ID} .pm-ec-sec-title svg {
                color: #5e7482;
                flex-shrink: 0;
            }
            #${WRAP_ID} .pm-ec-pill-count {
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
            #${WRAP_ID} .pm-ec-info-btn {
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
            #${WRAP_ID} .pm-ec-info-btn:hover {
                background: #eef2f5;
                color: #1e293b;
            }
            #${WRAP_ID} .pm-ec-info-note {
                margin: 0 0 9px 0;
                padding: 7px 9px;
                border-radius: 6px;
                background: #f1f5f9;
                border: 1px solid #dce3ea;
                font-size: 11px;
                line-height: 1.45;
                color: #475569;
            }
            #${WRAP_ID} .pm-ec-status-banner {
                display: flex;
                align-items: center;
                justify-content: space-between;
                flex-wrap: wrap;
                gap: 8px;
                padding: 8px 10px;
                border-radius: 7px;
                border: 1px solid #d5dde4;
                background: #f8fafc;
                font-size: 11.5px;
                font-weight: 600;
                color: #1e293b;
            }
            #${WRAP_ID} .pm-ec-status-banner.is-ok {
                background: #f0fdf4;
                border-color: #bbf7d0;
                color: #065f46;
            }
            #${WRAP_ID} .pm-ec-status-banner.is-cash {
                background: #f8fbff;
                border-color: #bfd4f2;
                color: #1e293b;
            }
            #${WRAP_ID} .pm-ec-status-left {
                display: inline-flex;
                align-items: center;
                gap: 6px;
            }
            #${WRAP_ID} .pm-ec-toolbar {
                display: flex;
                align-items: center;
                justify-content: space-between;
                flex-wrap: wrap;
                gap: 7px;
                margin-bottom: 9px;
            }
            #${WRAP_ID} .pm-ec-seg {
                display: inline-flex;
                border: 1px solid #c5cdd2;
                border-radius: 6px;
                overflow: hidden;
                background: #f1f5f9;
            }
            #${WRAP_ID} .pm-ec-seg-btn {
                padding: 4px 8px;
                border: 0;
                border-right: 1px solid #c5cdd2;
                background: transparent;
                color: #475569;
                font-size: 10.5px;
                font-weight: 600;
                cursor: pointer;
            }
            #${WRAP_ID} .pm-ec-seg-btn:last-child {
                border-right: 0;
            }
            #${WRAP_ID} .pm-ec-seg-btn.is-active {
                background: #5e7482;
                color: #ffffff;
            }
            #${WRAP_ID} .pm-ec-controls-right {
                display: flex;
                align-items: center;
                flex-wrap: wrap;
                gap: 6px;
            }
            #${WRAP_ID} .pm-ec-input,
            #${WRAP_ID} .pm-ec-select {
                height: 25px;
                padding: 0 8px;
                border: 1px solid #c5cdd2;
                border-radius: 5px;
                background: #ffffff;
                color: #1e293b;
                font-size: 11px;
                outline: none;
            }
            #${WRAP_ID} .pm-ec-input {
                width: 155px;
                max-width: 100%;
            }
            #${WRAP_ID} .pm-ec-input:focus,
            #${WRAP_ID} .pm-ec-select:focus {
                border-color: #5e7482;
            }
            #${WRAP_ID} .pm-ec-grid {
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 8px;
            }
            @media (max-width: 560px) {
                #${WRAP_ID} .pm-ec-grid {
                    grid-template-columns: 1fr;
                }
            }
            #${WRAP_ID} .pm-ec-card {
                background: #f9fafb;
                border: 1px solid #cfd6dc;
                border-left: 3.5px solid #94a3b8;
                border-radius: 7px;
                padding: 8px 10px;
                display: flex;
                flex-direction: column;
                gap: 6px;
                min-width: 0;
                cursor: pointer;
                transition: border-color 0.15s ease, box-shadow 0.15s ease, background 0.15s ease;
            }
            #${WRAP_ID} .pm-ec-card.has-money {
                border-left-color: #10b981;
                background: #ffffff;
            }
            #${WRAP_ID} .pm-ec-card.is-bill {
                border-left-color: #ef4444;
                background: #fffafa;
                cursor: default;
            }
            #${WRAP_ID} .pm-ec-card:hover {
                border-color: #9aa7b2;
                background: #ffffff;
                box-shadow: 0 2px 6px rgba(15, 23, 42, 0.06);
            }
            #${WRAP_ID} .pm-ec-card-top {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 6px;
                min-width: 0;
            }
            #${WRAP_ID} .pm-ec-card-title {
                display: flex;
                align-items: center;
                gap: 7px;
                min-width: 0;
                flex: 1;
            }
            #${WRAP_ID} .pm-ec-ico {
                width: 25px;
                height: 25px;
                border-radius: 6px;
                background: #eef2f5;
                border: 1px solid #cfd6dc;
                color: #64748b;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                flex-shrink: 0;
            }
            #${WRAP_ID} .pm-ec-card.has-money .pm-ec-ico {
                background: #ecfdf5;
                border-color: #a7f3d0;
                color: #047857;
            }
            #${WRAP_ID} .pm-ec-name {
                font-size: 11.5px;
                font-weight: 700;
                line-height: 1.25;
                min-width: 0;
                word-break: break-word;
            }
            #${WRAP_ID} .pm-ec-name a {
                color: #1e293b;
                text-decoration: none;
            }
            #${WRAP_ID} .pm-ec-card:hover .pm-ec-name a {
                color: #1866b4;
                text-decoration: underline;
            }
            #${WRAP_ID} .pm-ec-arrow {
                display: inline-flex;
                align-items: center;
                justify-content: center;
                width: 19px;
                height: 19px;
                border-radius: 999px;
                background: #eef2f5;
                color: #64748b;
                flex-shrink: 0;
            }
            #${WRAP_ID} .pm-ec-meta {
                display: flex;
                align-items: center;
                justify-content: space-between;
                flex-wrap: wrap;
                gap: 5px;
            }
            #${WRAP_ID} .pm-ec-amt-pill {
                display: inline-flex;
                align-items: center;
                gap: 4px;
                padding: 2px 8px;
                border-radius: 999px;
                background: #eef2f5;
                border: 1px solid #d5dde4;
                font-size: 11px;
                font-weight: 700;
                color: #64748b;
            }
            #${WRAP_ID} .pm-ec-amt-pill.is-pos {
                background: #ecfdf5;
                border-color: #a7f3d0;
                color: #047857;
            }
            #${WRAP_ID} .pm-ec-amt-pill.is-cap {
                background: #eff6ff;
                border-color: #bfdbfe;
                color: #1d4ed8;
            }
            #${WRAP_ID} .pm-ec-amt-pill.is-neg {
                background: #fef2f2;
                border-color: #fecaca;
                color: #b91c1c;
            }
            #${WRAP_ID} .pm-ec-pay-btn {
                padding: 3px 9px;
                border-radius: 5px;
                border: 1px solid #93c5fd;
                background: #eff6ff;
                color: #1d4ed8;
                font-size: 10.5px;
                font-weight: 700;
                cursor: pointer;
            }
            #${WRAP_ID} .pm-ec-pay-btn:hover {
                background: #dbeafe;
            }
            #${WRAP_ID} .pm-ec-empty {
                padding: 11px;
                text-align: center;
                font-size: 11.5px;
                color: #64748b;
                background: #f8fafc;
                border: 1px dashed #cbd5e1;
                border-radius: 6px;
            }
            #${WRAP_ID} .pm-ec-footer,
            #${ORIG_BAR_ID} {
                display: flex;
                justify-content: flex-end;
                margin-top: 6px;
            }
            .pm-ec-orig-btn {
                padding: 4px 10px;
                border-radius: 5px;
                border: 1px solid #b8c2ca;
                background: #eef2f5;
                color: #334155;
                font-size: 11px;
                font-weight: 600;
                cursor: pointer;
            }
            .pm-ec-orig-btn:hover {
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

    function criarCardContaBancaria(item) {
        const hasMoney = item.amount > 0;
        const isHighCap = item.amount >= 200000000;
        const isNeg = item.amount < 0;

        const card = document.createElement('div');
        card.className = `pm-ec-card${hasMoney ? ' has-money' : ''}`;

        const top = document.createElement('div');
        top.className = 'pm-ec-card-top';

        const titleWrap = document.createElement('div');
        titleWrap.className = 'pm-ec-card-title';

        const ico = document.createElement('span');
        ico.className = 'pm-ec-ico';
        ico.innerHTML = SVG_MAP.banco;

        const nameEl = document.createElement('div');
        nameEl.className = 'pm-ec-name';
        const mainLink = criarLink(item.name, item.href, item.onclickAttr);
        nameEl.appendChild(mainLink);

        titleWrap.appendChild(ico);
        titleWrap.appendChild(nameEl);
        top.appendChild(titleWrap);

        if (item.href && mainLink.tagName === 'A') {
            const arrow = document.createElement('span');
            arrow.className = 'pm-ec-arrow';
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
        meta.className = 'pm-ec-meta';

        const amtPill = document.createElement('span');
        const pillCls = isNeg ? 'is-neg' : (isHighCap ? 'is-cap' : (hasMoney ? 'is-pos' : ''));
        amtPill.className = `pm-ec-amt-pill${pillCls ? ` ${pillCls}` : ''}`;
        amtPill.textContent = item.amountText;
        meta.appendChild(amtPill);

        if (item.amount === 0) {
            const tag = document.createElement('span');
            tag.style.cssText = 'font-size:10px;color:#94a3b8;font-weight:600;';
            tag.textContent = tUtils('Zerada', 'Empty');
            meta.appendChild(tag);
        }

        card.appendChild(meta);
        return card;
    }

    function ordenarContas(list, sortMode) {
        const loc = localeUtils();
        const copy = [...list];
        copy.sort((a, b) => {
            if (sortMode === 'original') {
                return a.idx - b.idx;
            }
            if (sortMode === 'nome') {
                return a.name.localeCompare(b.name, loc, { sensitivity: 'base' });
            }
            if (sortMode === 'valor_asc') {
                return (a.amount - b.amount) || a.name.localeCompare(b.name, loc, { sensitivity: 'base' });
            }
            // valor_desc
            return (b.amount - a.amount) || a.name.localeCompare(b.name, loc, { sensitivity: 'base' });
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
        if (lerModoVisualModulo('economia') !== 'adaptada') {
            restaurarOriginal();
            return;
        }

        const secoes = encontrarSecoesEconomia();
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
            btnBack.className = 'pm-ec-orig-btn';
            btnBack.textContent = tUtils('Voltar ao visual adaptado', 'Back to adapted view');
            btnBack.onclick = () => {
                salvarVerOriginalLocal(false);
                renderizar();
            };
            bar.appendChild(btnBack);
            secoes.anchorNode.parentNode.insertBefore(bar, secoes.anchorNode);
            return;
        }

        const dados = extrairDadosEconomia(secoes);

        secoes.origNodes.forEach(node => {
            if (node && node.classList) node.classList.add(ORIG_HIDDEN_CLASS);
        });

        const wrap = document.createElement('div');
        wrap.id = WRAP_ID;
        wrap.className = 'pm-ba-ignore';

        const totalContas = dados.bankAccounts.length;
        const comSaldo = dados.bankAccounts.filter(a => a.amount > 0).length;
        const zeradas = totalContas - comSaldo;
        const totalBancos = dados.bankAccounts.reduce((acc, a) => acc + (a.amount || 0), 0);
        const suffix = dados.pocket.suffix || dados.bankAccounts[0]?.suffix || 'M$';
        const patrimonioTotal = (dados.pocket.amount || 0) + totalBancos;
        const totalBillsAmount = dados.bills.reduce((acc, b) => acc + (b.amount || 0), 0);

        // 1. Hero KPIs (2x2 para comportar números grandes de M$ sem vazar)
        const hero = document.createElement('div');
        hero.className = 'pm-ec-hero';
        const kpis = [
            {
                lbl: tUtils('Dinheiro nos bolsos', 'Cash in pockets'),
                val: dados.pocket.found ? formatarMoeda(dados.pocket.amount, suffix) : '—',
                sub: '',
                cls: 'is-accent'
            },
            {
                lbl: tUtils('Total em bancos', 'Total in banks'),
                val: formatarMoeda(totalBancos, suffix),
                sub: totalContas > 0
                    ? fmtUtils('{c} com saldo • {z} zeradas', '{c} funded • {z} empty', { c: comSaldo, z: zeradas })
                    : tUtils('Nenhuma conta', 'No accounts'),
                cls: totalBancos > 0 ? 'is-ok' : ''
            },
            {
                lbl: tUtils('Patrimônio total', 'Total net worth'),
                val: formatarMoeda(patrimonioTotal, suffix),
                sub: tUtils('Bolsos + contas bancárias', 'Pockets + bank accounts'),
                cls: ''
            },
            {
                lbl: tUtils('Contas a pagar', 'Bills'),
                val: dados.bills.length === 0
                    ? tUtils('Em dia', 'All paid')
                    : fmtUtils('{n} pendente(s)', '{n} pending', { n: dados.bills.length }),
                sub: dados.bills.length > 0 && totalBillsAmount > 0 ? formatarMoeda(totalBillsAmount, suffix) : '',
                cls: dados.bills.length === 0 ? 'is-ok' : 'is-warn'
            }
        ];
        kpis.forEach(k => {
            const box = document.createElement('div');
            box.className = 'pm-ec-kpi';
            const l = document.createElement('span');
            l.className = 'pm-ec-kpi-lbl';
            l.textContent = k.lbl;
            const v = document.createElement('span');
            v.className = `pm-ec-kpi-val${k.cls ? ` ${k.cls}` : ''}`;
            v.textContent = k.val;
            box.appendChild(l);
            box.appendChild(v);
            if (k.sub) {
                const sub = document.createElement('span');
                sub.className = 'pm-ec-kpi-sub';
                sub.textContent = k.sub;
                box.appendChild(sub);
            }
            hero.appendChild(box);
        });
        wrap.appendChild(hero);

        // 2. Seção: Economia (bolso)
        if (secoes.ecoSec.present) {
            const sec = document.createElement('div');
            sec.className = 'pm-ec-section';

            const head = document.createElement('div');
            head.className = 'pm-ec-sec-head';

            const title = document.createElement('div');
            title.className = 'pm-ec-sec-title';
            title.innerHTML = SVG_MAP.carteira;
            const titleTxt = document.createElement('span');
            titleTxt.textContent = secoes.ecoSec.headingText || tUtils('Economia', 'Economy');
            title.appendChild(titleTxt);

            const right = document.createElement('div');
            right.style.cssText = 'display:inline-flex;align-items:center;gap:6px;';
            let infoNote = null;
            if (dados.ecoInfo) {
                infoNote = document.createElement('div');
                infoNote.className = 'pm-ec-info-note';
                infoNote.style.display = 'none';
                infoNote.textContent = dados.ecoInfo;

                const infoBtn = document.createElement('button');
                infoBtn.type = 'button';
                infoBtn.className = 'pm-ec-info-btn';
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

            const banner = document.createElement('div');
            banner.className = 'pm-ec-status-banner is-cash';
            const left = document.createElement('div');
            left.className = 'pm-ec-status-left';
            left.innerHTML = SVG_MAP.carteira;
            const txt = document.createElement('span');
            txt.textContent = dados.pocket.text || (dados.pocket.found ? formatarMoeda(dados.pocket.amount, suffix) : '—');
            left.appendChild(txt);
            banner.appendChild(left);
            sec.appendChild(banner);

            wrap.appendChild(sec);
        }

        // 3. Seção: Contas
        if (secoes.billsSec.present) {
            const sec = document.createElement('div');
            sec.className = 'pm-ec-section';

            const head = document.createElement('div');
            head.className = 'pm-ec-sec-head';

            const title = document.createElement('div');
            title.className = 'pm-ec-sec-title';
            title.innerHTML = SVG_MAP.recibo;
            const titleTxt = document.createElement('span');
            titleTxt.textContent = secoes.billsSec.headingText || tUtils('Contas', 'Bills');
            title.appendChild(titleTxt);

            const right = document.createElement('div');
            right.style.cssText = 'display:inline-flex;align-items:center;gap:6px;';
            const pill = document.createElement('span');
            pill.className = 'pm-ec-pill-count';
            pill.textContent = String(dados.bills.length);
            right.appendChild(pill);

            let infoNote = null;
            if (dados.billsInfo) {
                infoNote = document.createElement('div');
                infoNote.className = 'pm-ec-info-note';
                infoNote.style.display = 'none';
                infoNote.textContent = dados.billsInfo;

                const infoBtn = document.createElement('button');
                infoBtn.type = 'button';
                infoBtn.className = 'pm-ec-info-btn';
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

            if (dados.bills.length > 0) {
                const grid = document.createElement('div');
                grid.className = 'pm-ec-grid';
                dados.bills.forEach(bill => {
                    const card = document.createElement('div');
                    card.className = 'pm-ec-card is-bill';

                    const top = document.createElement('div');
                    top.className = 'pm-ec-card-top';
                    const tWrap = document.createElement('div');
                    tWrap.className = 'pm-ec-card-title';
                    const ico = document.createElement('span');
                    ico.className = 'pm-ec-ico';
                    ico.innerHTML = SVG_MAP.alerta;
                    const nm = document.createElement('div');
                    nm.className = 'pm-ec-name';
                    nm.appendChild(criarLink(bill.title, bill.href));
                    tWrap.appendChild(ico);
                    tWrap.appendChild(nm);
                    top.appendChild(tWrap);

                    if (bill.payEl) {
                        const btn = document.createElement('button');
                        btn.type = 'button';
                        btn.className = 'pm-ec-pay-btn';
                        btn.textContent = tUtils('Pagar', 'Pay');
                        btn.onclick = (e) => {
                            e.stopPropagation();
                            bill.payEl.click();
                        };
                        top.appendChild(btn);
                    }
                    card.appendChild(top);

                    if (bill.amountText) {
                        const meta = document.createElement('div');
                        meta.className = 'pm-ec-meta';
                        const amt = document.createElement('span');
                        amt.className = 'pm-ec-amt-pill is-neg';
                        amt.textContent = bill.amountText;
                        meta.appendChild(amt);
                        card.appendChild(meta);
                    }

                    grid.appendChild(card);
                });
                sec.appendChild(grid);
            } else {
                const banner = document.createElement('div');
                banner.className = 'pm-ec-status-banner is-ok';
                const left = document.createElement('div');
                left.className = 'pm-ec-status-left';
                left.innerHTML = SVG_MAP.check;
                const txt = document.createElement('span');
                txt.textContent = dados.billsPaidText || tUtils('Todas as contas foram pagas.', 'All bills have been paid.');
                left.appendChild(txt);
                banner.appendChild(left);
                sec.appendChild(banner);
            }

            wrap.appendChild(sec);
        }

        // 4. Seção: Contas bancárias e empréstimos
        if (secoes.bankSec.present) {
            const sec = document.createElement('div');
            sec.className = 'pm-ec-section';

            const head = document.createElement('div');
            head.className = 'pm-ec-sec-head';

            const title = document.createElement('div');
            title.className = 'pm-ec-sec-title';
            title.innerHTML = SVG_MAP.banco;
            const titleTxt = document.createElement('span');
            titleTxt.textContent = secoes.bankSec.headingText || tUtils('Contas bancárias e empréstimos', 'Bank accounts and loans');
            title.appendChild(titleTxt);

            const right = document.createElement('div');
            right.style.cssText = 'display:inline-flex;align-items:center;gap:6px;';
            const pillCount = document.createElement('span');
            pillCount.className = 'pm-ec-pill-count';
            pillCount.textContent = String(totalContas);
            right.appendChild(pillCount);

            let infoNote = null;
            if (dados.bankInfo) {
                infoNote = document.createElement('div');
                infoNote.className = 'pm-ec-info-note';
                infoNote.style.display = 'none';
                infoNote.textContent = dados.bankInfo;

                const infoBtn = document.createElement('button');
                infoBtn.type = 'button';
                infoBtn.className = 'pm-ec-info-btn';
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
            toolbar.className = 'pm-ec-toolbar';

            const seg = document.createElement('div');
            seg.className = 'pm-ec-seg';
            const filterOptions = [
                { id: 'todas', label: fmtUtils('Todas ({n})', 'All ({n})', { n: totalContas }) },
                { id: 'saldo', label: fmtUtils('Com saldo ({n})', 'Funded ({n})', { n: comSaldo }) },
                { id: 'zeradas', label: fmtUtils('Zeradas ({n})', 'Empty ({n})', { n: zeradas }) }
            ];
            let activeFilter = lerFilterMode();
            const segBtns = [];

            const controlsRight = document.createElement('div');
            controlsRight.className = 'pm-ec-controls-right';

            const searchInput = document.createElement('input');
            searchInput.type = 'search';
            searchInput.className = 'pm-ec-input';
            searchInput.value = currentSearchTerm;
            searchInput.placeholder = tUtils('Filtrar conta...', 'Filter account...');

            const sortSelect = document.createElement('select');
            sortSelect.className = 'pm-ec-select';
            const sortOpts = [
                { val: 'valor_desc', lbl: tUtils('Ordem: Maior saldo', 'Sort: Highest balance') },
                { val: 'valor_asc', lbl: tUtils('Ordem: Menor saldo', 'Sort: Lowest balance') },
                { val: 'nome', lbl: tUtils('Ordem: Nome (A-Z)', 'Sort: Name (A-Z)') },
                { val: 'original', lbl: tUtils('Ordem: Original', 'Sort: Original') }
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

            function renderAccountsList() {
                contentArea.innerHTML = '';
                const qNorm = normalizarTexto(currentSearchTerm);
                const filtered = dados.bankAccounts.filter(a => {
                    if (activeFilter === 'saldo' && !(a.amount > 0)) return false;
                    if (activeFilter === 'zeradas' && a.amount !== 0) return false;
                    if (qNorm && !normalizarTexto(a.name).includes(qNorm)) return false;
                    return true;
                });

                pillCount.textContent = filtered.length !== totalContas
                    ? `${filtered.length}/${totalContas}`
                    : String(totalContas);

                if (!filtered.length) {
                    const empty = document.createElement('div');
                    empty.className = 'pm-ec-empty';
                    empty.textContent = totalContas
                        ? tUtils('Nenhuma conta encontrada com esse filtro.', 'No account matches this filter.')
                        : tUtils('Nenhuma conta bancária registrada.', 'No bank accounts found.');
                    contentArea.appendChild(empty);
                    return;
                }

                const grid = document.createElement('div');
                grid.className = 'pm-ec-grid';
                ordenarContas(filtered, activeSort).forEach(acc => {
                    grid.appendChild(criarCardContaBancaria(acc));
                });
                contentArea.appendChild(grid);
            }

            filterOptions.forEach(fOpt => {
                const b = document.createElement('button');
                b.type = 'button';
                b.className = `pm-ec-seg-btn${fOpt.id === activeFilter ? ' is-active' : ''}`;
                b.textContent = fOpt.label;
                b.onclick = () => {
                    activeFilter = fOpt.id;
                    salvarFilterMode(activeFilter);
                    segBtns.forEach(btn => btn.classList.toggle('is-active', btn === b));
                    renderAccountsList();
                };
                segBtns.push(b);
                seg.appendChild(b);
            });

            searchInput.addEventListener('input', () => {
                currentSearchTerm = searchInput.value || '';
                renderAccountsList();
            });

            sortSelect.addEventListener('change', () => {
                activeSort = sortSelect.value || 'valor_desc';
                salvarSortMode(activeSort);
                renderAccountsList();
            });

            toolbar.appendChild(seg);
            toolbar.appendChild(controlsRight);
            sec.appendChild(toolbar);
            sec.appendChild(contentArea);
            renderAccountsList();

            if (dados.extraBankNotes.length > 0) {
                dados.extraBankNotes.forEach(n => {
                    const note = document.createElement('div');
                    note.className = 'pm-ec-info-note';
                    note.style.marginTop = '8px';
                    note.style.marginBottom = '0';
                    note.textContent = n.text;
                    sec.appendChild(note);
                });
            }

            if (dados.extraBankTables.length > 0) {
                dados.extraBankTables.forEach(tb => {
                    const tbWrap = document.createElement('div');
                    tbWrap.style.marginTop = '8px';
                    tbWrap.appendChild(tb.cloneNode(true));
                    sec.appendChild(tbWrap);
                });
            }

            wrap.appendChild(sec);
        }

        const footer = document.createElement('div');
        footer.className = 'pm-ec-footer';
        const btnOrig = document.createElement('button');
        btnOrig.type = 'button';
        btnOrig.className = 'pm-ec-orig-btn';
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
        const modo = lerModoVisualModulo('economia');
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
