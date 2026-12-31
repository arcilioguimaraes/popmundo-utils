import { lerModoVisualModulo } from '../core/storage.js';
import { tUtils, fmtUtils } from '../core/i18n.js';

// =========================================================================
// MÓDULO ISOLADO 13: Histórico & Diversos (/Character/History)
// Ativo no visual "Adaptada": aprimora Trivialidades, Dados pessoais,
// Um mundo perfeito e Ficha criminal sem requisições extras.
// =========================================================================
export const ModuloHistoricoDiversos = (() => {
    const STYLE_ID = 'pm-hd-styles';
    const H2_ICON_CLASS = 'pm-hd-h2-icon';
    const WRAP_CLASS = 'pm-hd-wrap';
    const ORIG_BAR_ID = 'pm-hd-orig-bar';
    const STORAGE_KEY_LOCAL_ORIG = 'pm_utils_hd_ver_original_v1';

    const REGEX_ROTA_HIST = /\/World\/Popmundo\.aspx\/Character\/(?:History|HistoryAndMisc|Misc(?:ellaneous)?)(?:\/\d+)?\/?$/i;

    const SVG_MAP = {
        trivialidades: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.912 5.813a2 2 0 0 0 1.275 1.275L21 12l-5.813 1.912a2 2 0 0 0-1.275 1.275L12 21l-1.912-5.813a2 2 0 0 0-1.275-1.275L3 12l5.813-1.912a2 2 0 0 0 1.275-1.275L12 3z"/></svg>',
        dados: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="18" height="14" x="3" y="5" rx="2"/><circle cx="9" cy="12" r="2"/><path d="M15 10h3"/><path d="M15 14h2"/></svg>',
        mundo: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
        ficha: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="9" y1="13" x2="15" y2="13"/><line x1="9" y1="17" x2="13" y2="17"/></svg>',
        calendario: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>',
        presente: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/></svg>',
        pessoa: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
        casa: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 10c0 6-9 12-9 12s-9-6-9-12a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>',
        hash: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="9" x2="20" y2="9"/><line x1="4" y1="15" x2="20" y2="15"/><line x1="10" y1="3" x2="8" y2="21"/><line x1="16" y1="3" x2="14" y2="21"/></svg>',
        livro: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>',
        lapis: '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>',
        copiar: '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>',
        balanca: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="3" x2="12" y2="21"/><line x1="5" y1="21" x2="19" y2="21"/><path d="M5 7h14"/><path d="m5 7-3 6h6l-3-6z"/><path d="m19 7-3 6h6l-3-6z"/></svg>',
        espada: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="14.5 17.5 3 6 3 3 6 3 17.5 14.5"/><line x1="13" y1="19" x2="19" y2="13"/><line x1="16" y1="16" x2="20" y2="20"/><line x1="19" y1="21" x2="21" y2="19"/></svg>',
        clubes: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>'
    };

    let caixasCache = null;

    function limparTexto(str) {
        return String(str || '').replace(/\s+/g, ' ').trim();
    }

    function identificarTipoCaixa(h2Texto) {
        const t = limparTexto(h2Texto);
        if (/^(?:trivialidades|trivia|tidbits)$/i.test(t)) return 'trivialidades';
        if (/^(?:dados\s+pessoais|personal\s+(?:data|details|info(?:rmation)?))$/i.test(t)) return 'dados';
        if (/^(?:um\s+mundo\s+perfeito|a\s+perfect\s+world)$/i.test(t)) return 'mundo';
        if (/^(?:ficha\s+criminal|criminal\s+record)$/i.test(t)) return 'ficha';
        return '';
    }

    function encontrarCaixasHistorico() {
        const ppmContent = document.getElementById('ppm-content');
        if (!ppmContent) return [];
        const boxes = Array.from(ppmContent.querySelectorAll('.box')).filter(b => !b.classList.contains('pm-ba-ignore'));
        const encontradas = [];
        for (const box of boxes) {
            const h2 = box.querySelector(':scope > h2, h2');
            if (!h2) continue;
            const tipo = identificarTipoCaixa(h2.textContent);
            if (!tipo) continue;
            // Evita capturar a página Editar Textos (que tem textarea dentro de Trivialidades)
            if (tipo === 'trivialidades' && box.querySelector('textarea')) continue;
            encontradas.push({ box, h2, tipo });
        }
        return encontradas;
    }

    function estaNaPaginaHistoricoDiversos() {
        const path = window.location.pathname || '';
        const caixas = encontrarCaixasHistorico();
        if (REGEX_ROTA_HIST.test(path)) return caixas.length > 0;
        return caixas.some(c => c.tipo === 'dados' || c.tipo === 'mundo' || c.tipo === 'ficha');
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
        } catch (_) { /* ignore */ }
    }

    function injetarEstilos() {
        if (document.getElementById(STYLE_ID)) return;
        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = `
            .${H2_ICON_CLASS} {
                display: none;
            }
            body.pm-utils-modo-adaptado .${H2_ICON_CLASS} {
                display: inline-flex;
                align-items: center;
                vertical-align: middle;
                margin-left: 6px;
                margin-top: -2px;
                color: currentColor;
                opacity: 0.92;
                pointer-events: none;
            }
            body.pm-utils-modo-adaptado .${H2_ICON_CLASS} svg {
                display: block;
            }
            .${WRAP_CLASS} {
                padding: 9px 11px 11px 11px;
                box-sizing: border-box;
                color: #1f2937;
            }
            .${WRAP_CLASS} * {
                box-sizing: border-box;
            }

            /* Trivialidades */
            .${WRAP_CLASS} .pm-hd-trivia-box {
                background: #f7f8f9;
                border: 1px solid #c5cdd2;
                border-radius: 7px;
                padding: 9px 11px;
                box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
                font-size: 11px;
                line-height: 1.48;
                color: #1e293b;
                overflow-wrap: anywhere;
            }
            .${WRAP_CLASS} .pm-hd-trivia-box blockquote {
                margin: 8px 0;
                padding: 8px 11px;
                background: #eef2f5;
                border-left: 3px solid #94a3b8;
                border-radius: 0 5px 5px 0;
                color: #334155;
            }
            .${WRAP_CLASS} .pm-hd-trivia-footer {
                display: flex;
                justify-content: flex-end;
                margin-top: 7px;
            }
            .${WRAP_CLASS} .pm-hd-btn {
                display: inline-flex;
                align-items: center;
                gap: 5px;
                padding: 4px 10px;
                border-radius: 5px;
                border: 1px solid #c5cdd2;
                background: #f7f8f9;
                color: #1d4ed8 !important;
                font-size: 10.5px;
                font-weight: 600;
                text-decoration: none !important;
                cursor: pointer;
                transition: background 0.15s ease, border-color 0.15s ease;
            }
            .${WRAP_CLASS} .pm-hd-btn:hover {
                background: #eef2f5;
                border-color: #94a3b8;
            }

            /* Dados pessoais */
            .${WRAP_CLASS} .pm-hd-bio-card {
                display: flex;
                align-items: flex-start;
                gap: 8px;
                padding: 8px 10px;
                margin-bottom: 8px;
                background: #f7f8f9;
                border: 1px solid #c5cdd2;
                border-radius: 7px;
                box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
                font-size: 11px;
                line-height: 1.45;
                color: #1e293b;
            }
            .${WRAP_CLASS} .pm-hd-icon-badge {
                width: 24px;
                height: 24px;
                border-radius: 6px;
                background: #e9eef2;
                border: 1px solid #cfd6dc;
                color: #475569;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                flex-shrink: 0;
            }
            .${WRAP_CLASS} .pm-hd-facts-grid {
                display: grid;
                grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
                gap: 7px;
            }
            .${WRAP_CLASS} .pm-hd-fact-card {
                display: flex;
                align-items: center;
                gap: 8px;
                padding: 7px 9px;
                background: #f7f8f9;
                border: 1px solid #c5cdd2;
                border-radius: 7px;
                box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
                min-width: 0;
            }
            .${WRAP_CLASS} .pm-hd-fact-body {
                flex: 1;
                min-width: 0;
                display: flex;
                flex-direction: column;
                gap: 1px;
            }
            .${WRAP_CLASS} .pm-hd-fact-label {
                font-size: 9.5px;
                font-weight: 600;
                color: #64748b;
                text-transform: uppercase;
                letter-spacing: 0.25px;
            }
            .${WRAP_CLASS} .pm-hd-fact-val {
                display: inline-flex;
                align-items: center;
                gap: 4px;
                flex-wrap: wrap;
                font-size: 11px;
                font-weight: 700;
                color: #0f172a;
                line-height: 1.3;
                word-break: break-word;
            }
            .${WRAP_CLASS} .pm-hd-fact-val a {
                color: #1d4ed8;
                text-decoration: none;
            }
            .${WRAP_CLASS} .pm-hd-fact-val a:hover {
                text-decoration: underline;
            }
            .${WRAP_CLASS} .pm-hd-fact-val img {
                vertical-align: middle;
            }
            .${WRAP_CLASS} .pm-hd-clubs-card {
                margin-top: 7px;
                padding: 8px 10px;
                background: #f7f8f9;
                border: 1px solid #c5cdd2;
                border-radius: 7px;
                box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
                display: flex;
                align-items: flex-start;
                gap: 8px;
            }
            .${WRAP_CLASS} .pm-hd-clubs-list {
                display: flex;
                flex-wrap: wrap;
                gap: 5px;
                margin-top: 4px;
            }
            .${WRAP_CLASS} .pm-hd-club-chip {
                display: inline-flex;
                align-items: center;
                padding: 2px 8px;
                border-radius: 999px;
                background: #ffffff;
                border: 1px solid #cfd6dc;
                color: #1d4ed8;
                font-size: 11px;
                font-weight: 600;
                text-decoration: none;
                line-height: 1.35;
            }
            .${WRAP_CLASS} .pm-hd-club-chip:hover {
                border-color: #94a3b8;
                background: #eef2f5;
                text-decoration: underline;
            }
            .${WRAP_CLASS} .pm-hd-copy-btn {
                margin-left: 3px;
                width: 20px;
                height: 20px;
                padding: 0;
                border-radius: 4px;
                border: 1px solid #cfd6dc;
                background: #ffffff;
                color: #475569;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                cursor: pointer;
                flex-shrink: 0;
            }
            .${WRAP_CLASS} .pm-hd-copy-btn:hover {
                background: #eef2f5;
                color: #0f172a;
            }

            /* Um mundo perfeito */
            .${WRAP_CLASS} .pm-hd-world-grid {
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 7px;
            }
            @media (max-width: 560px) {
                .${WRAP_CLASS} .pm-hd-world-grid {
                    grid-template-columns: 1fr;
                }
            }
            .${WRAP_CLASS} .pm-hd-world-card {
                display: flex;
                align-items: flex-start;
                gap: 8px;
                padding: 8px 10px;
                background: #f7f8f9;
                border: 1px solid #c5cdd2;
                border-radius: 7px;
                box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
            }
            .${WRAP_CLASS} .pm-hd-world-head {
                display: flex;
                align-items: center;
                justify-content: space-between;
                flex-wrap: wrap;
                gap: 5px;
                margin-bottom: 3px;
            }
            .${WRAP_CLASS} .pm-hd-world-title {
                font-size: 10.5px;
                font-weight: 700;
                color: #334155;
            }
            .${WRAP_CLASS} .pm-hd-status-pill {
                display: inline-flex;
                align-items: center;
                padding: 1px 6px;
                border-radius: 999px;
                font-size: 9.5px;
                font-weight: 700;
                border: 1px solid transparent;
            }
            .${WRAP_CLASS} .pm-hd-status-pill.is-safe {
                background: #ecfdf5;
                border-color: #bbf7d0;
                color: #166534;
            }
            .${WRAP_CLASS} .pm-hd-status-pill.is-warn {
                background: #fffbeb;
                border-color: #fde68a;
                color: #92400e;
            }
            .${WRAP_CLASS} .pm-hd-status-pill.is-escape {
                background: #fef2f2;
                border-color: #fecaca;
                color: #991b1b;
            }
            .${WRAP_CLASS} .pm-hd-status-pill.is-neutral {
                background: #eef2f5;
                border-color: #cfd6dc;
                color: #334155;
            }
            .${WRAP_CLASS} .pm-hd-world-desc {
                font-size: 10.5px;
                line-height: 1.4;
                color: #475569;
            }

            /* Ficha criminal */
            .${WRAP_CLASS} .pm-hd-crim-top {
                display: flex;
                align-items: center;
                justify-content: space-between;
                flex-wrap: wrap;
                gap: 6px;
                margin-bottom: 8px;
            }
            .${WRAP_CLASS} .pm-hd-crim-pills {
                display: flex;
                align-items: center;
                flex-wrap: wrap;
                gap: 5px;
            }
            .${WRAP_CLASS} .pm-hd-pill {
                display: inline-flex;
                align-items: center;
                padding: 2px 7px;
                border-radius: 999px;
                background: #eef2f5;
                border: 1px solid #cfd6dc;
                color: #334155;
                font-size: 10px;
                font-weight: 600;
            }
            .${WRAP_CLASS} .pm-hd-search {
                height: 23px;
                width: 170px;
                max-width: 100%;
                padding: 0 8px;
                border: 1px solid #c5cdd2;
                border-radius: 5px;
                background: #ffffff;
                color: #1e293b;
                font-size: 10.5px;
                outline: none;
            }
            .${WRAP_CLASS} .pm-hd-search:focus {
                border-color: #64748b;
            }
            .${WRAP_CLASS} .pm-hd-table-wrap {
                background: #ffffff;
                border: 1px solid #c5cdd2;
                border-radius: 7px;
                overflow: hidden;
            }
            .${WRAP_CLASS} table.pm-hd-table {
                width: 100%;
                border-collapse: collapse;
                font-size: 11px;
            }
            .${WRAP_CLASS} table.pm-hd-table th {
                background: #eef2f5;
                color: #334155;
                font-size: 10px;
                font-weight: 700;
                text-transform: uppercase;
                letter-spacing: 0.25px;
                text-align: left;
                padding: 6px 9px;
                border-bottom: 1px solid #cfd6dc;
            }
            .${WRAP_CLASS} table.pm-hd-table td {
                padding: 6px 9px;
                border-bottom: 1px solid #edf0f3;
                color: #1e293b;
                vertical-align: middle;
            }
            .${WRAP_CLASS} table.pm-hd-table tbody tr:nth-child(even) td {
                background: #f8fafc;
            }
            .${WRAP_CLASS} table.pm-hd-table tbody tr:last-child td {
                border-bottom: 0;
            }
            .${WRAP_CLASS} table.pm-hd-table tbody tr:hover td {
                background: #f1f5f9;
            }
            .${WRAP_CLASS} .pm-hd-prison-badge {
                display: inline-flex;
                align-items: center;
                padding: 1px 7px;
                border-radius: 999px;
                font-size: 10px;
                font-weight: 600;
                background: #e0f2fe;
                border: 1px solid #bae6fd;
                color: #0369a1;
            }
            .${WRAP_CLASS} .pm-hd-prison-badge.is-escape {
                background: #fef2f2;
                border-color: #fecaca;
                color: #991b1b;
            }
            .${WRAP_CLASS} .pm-hd-prison-badge a {
                color: inherit !important;
                text-decoration: none;
            }
            .${WRAP_CLASS} .pm-hd-prison-badge a:hover {
                text-decoration: underline;
            }
            .${WRAP_CLASS} .pm-hd-date-cell {
                font-variant-numeric: tabular-nums;
                color: #475569;
                font-weight: 600;
                white-space: nowrap;
            }
            .${WRAP_CLASS} .pm-hd-note {
                font-size: 10.5px;
                color: #475569;
                margin-bottom: 6px;
            }
            .${WRAP_CLASS} .pm-hd-mode-row {
                display: flex;
                justify-content: flex-end;
                margin-top: 8px;
            }
            .${WRAP_CLASS} .pm-hd-mini-btn {
                display: inline-flex;
                align-items: center;
                gap: 4px;
                padding: 3px 8px;
                border-radius: 5px;
                border: 1px solid #c5cdd2;
                background: #f7f8f9;
                color: #475569;
                font-size: 10px;
                font-weight: 600;
                cursor: pointer;
            }
            .${WRAP_CLASS} .pm-hd-mini-btn:hover {
                background: #eef2f5;
                color: #1e293b;
                border-color: #94a3b8;
            }
            #${ORIG_BAR_ID} {
                display: flex;
                justify-content: flex-end;
                margin: 4px 0 8px 0;
            }
            #${ORIG_BAR_ID} button {
                padding: 3px 9px;
                border-radius: 5px;
                border: 1px solid #c5cdd2;
                background: #f7f8f9;
                color: #334155;
                font-size: 10.5px;
                font-weight: 600;
                cursor: pointer;
            }
            #${ORIG_BAR_ID} button:hover {
                background: #eef2f5;
                border-color: #94a3b8;
            }
        `;
        document.head.appendChild(style);
    }

    function aplicarIconeH2(h2, tipo) {
        if (!h2 || !SVG_MAP[tipo]) return;
        const existente = h2.querySelector(`.${H2_ICON_CLASS}`);
        if (existente && existente.dataset.pmHdIcon === tipo) return;
        if (existente) existente.remove();
        const span = document.createElement('span');
        span.className = H2_ICON_CLASS;
        span.dataset.pmHdIcon = tipo;
        span.setAttribute('aria-hidden', 'true');
        span.innerHTML = SVG_MAP[tipo];
        h2.appendChild(span);
    }

    function ocultarFilhosOriginais(box, h2) {
        Array.from(box.children).forEach(ch => {
            if (ch === h2 || ch.classList.contains(WRAP_CLASS)) return;
            if (ch.dataset.pmHdHidden !== '1') {
                ch.dataset.pmHdHidden = '1';
                ch.style.setProperty('display', 'none', 'important');
            }
        });
    }

    function criarWrap(box) {
        let wrap = box.querySelector(`:scope > .${WRAP_CLASS}`);
        if (!wrap) {
            wrap = document.createElement('div');
            wrap.className = `${WRAP_CLASS} pm-ba-ignore`;
            box.appendChild(wrap);
        }
        return wrap;
    }

    function construirTrivialidades(box, h2) {
        ocultarFilhosOriginais(box, h2);
        const wrap = criarWrap(box);
        wrap.textContent = '';

        const filhosOrig = Array.from(box.children).filter(ch => ch !== h2 && ch !== wrap);
        let editLinkClone = null;
        const conteudoNodes = [];

        for (const el of filhosOrig) {
            const linkEdit = el.matches('a[href*="EditTexts"]')
                ? el
                : el.querySelector('a[href*="EditTexts"], a[href*="Trivia"]');
            const txtEl = limparTexto(el.textContent);
            if (linkEdit && txtEl === limparTexto(linkEdit.textContent)) {
                editLinkClone = linkEdit.cloneNode(true);
                continue;
            }
            const clone = el.cloneNode(true);
            clone.style.removeProperty('display');
            delete clone.dataset.pmHdHidden;
            conteudoNodes.push(clone);
        }

        const card = document.createElement('div');
        card.className = 'pm-hd-trivia-box';
        if (conteudoNodes.length === 0) {
            card.textContent = tUtils('Nenhuma trivialidade registrada.', 'No trivia recorded.');
        } else {
            conteudoNodes.forEach(n => card.appendChild(n));
        }
        wrap.appendChild(card);

        if (editLinkClone) {
            const footer = document.createElement('div');
            footer.className = 'pm-hd-trivia-footer';
            editLinkClone.className = 'pm-hd-btn';
            const textoLink = limparTexto(editLinkClone.textContent) || tUtils('Editar trivialidades', 'Edit trivia');
            editLinkClone.textContent = '';
            const ic = document.createElement('span');
            ic.innerHTML = SVG_MAP.lapis;
            ic.style.display = 'inline-flex';
            editLinkClone.appendChild(ic);
            editLinkClone.appendChild(document.createTextNode(textoLink));
            footer.appendChild(editLinkClone);
            wrap.appendChild(footer);
        }
    }

    function extrairValorAposPrefixo(pEl, regexPrefixo) {
        const clone = pEl.cloneNode(true);
        clone.querySelectorAll('script, style').forEach(n => n.remove());
        // Se for simples texto antes do valor, remove apenas no texto mantendo <a> e <img>
        const html = clone.innerHTML || '';
        const div = document.createElement('div');
        div.innerHTML = html;
        const firstTextNode = Array.from(div.childNodes).find(n => n.nodeType === 3 && limparTexto(n.nodeValue));
        if (firstTextNode) {
            firstTextNode.nodeValue = firstTextNode.nodeValue.replace(regexPrefixo, '');
        }
        div.innerHTML = div.innerHTML.replace(/^\s*[:\-–]\s*/, '').replace(/\.\s*$/, '');
        return div;
    }

    function criarBotaoAlternarOriginal() {
        const row = document.createElement('div');
        row.className = 'pm-hd-mode-row';
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pm-hd-mini-btn';
        btn.textContent = tUtils('Ver original', 'View original');
        btn.onclick = () => {
            salvarVerOriginalLocal(true);
            restaurarComBotaoAdaptado();
        };
        row.appendChild(btn);
        return row;
    }

    function clonarVisivel(el) {
        const clone = el.cloneNode(true);
        if (clone.style) clone.style.removeProperty('display');
        if (clone.dataset) delete clone.dataset.pmHdHidden;
        if (typeof clone.querySelectorAll === 'function') {
            clone.querySelectorAll('[data-pm-hd-hidden="1"]').forEach(n => {
                if (n.style) n.style.removeProperty('display');
                if (n.dataset) delete n.dataset.pmHdHidden;
            });
        }
        return clone;
    }

    function construirDadosPessoais(box, h2, incluirBotaoOriginal = false) {
        ocultarFilhosOriginais(box, h2);
        const wrap = criarWrap(box);
        wrap.textContent = '';

        const filhosOrig = Array.from(box.children).filter(ch => ch !== h2 && ch !== wrap);
        const ps = [];
        filhosOrig.forEach(ch => {
            if (ch.tagName === 'P') {
                ps.push(ch);
            } else {
                const subPs = Array.from(ch.querySelectorAll('p'));
                if (subPs.length > 0) ps.push(...subPs);
                else if (limparTexto(ch.textContent)) ps.push(ch);
            }
        });

        let bioNode = null;
        let clubsList = null;
        const facts = [];
        const extrasHtml = [];

        for (const p of ps) {
            const txt = limparTexto(p.textContent);
            if (!txt) continue;

            if (/nasceu\s+em|was\s+born\s+in|paix[ãa]o\s+por|n[ãa]o\s+gosta\s+de|odeia|homem\s+de\s+neg[óo]cios|mulher\s+de\s+neg[óo]cios|pais\s+(?:se|eram|est[ãa]o|fizeram)|filh[oa]\s+de|parents|passionate\s+about|doesn'?t\s+like|dislikes|loves\s+|hates\s+/i.test(txt)) {
                bioNode = clonarVisivel(p);
                bioNode.style.margin = '0';
                continue;
            }

            if (/participa\s+dos\s+seguintes\s+clubes\s+sociais\s*:|clubes\s+sociais\s*:|(?:member\s+of\s+the\s+following\s+)?social\s+clubs?\s*:/i.test(txt)) {
                const linksClubes = Array.from(p.querySelectorAll('a[href]')).map(a => {
                    const aClone = clonarVisivel(a);
                    aClone.className = 'pm-hd-club-chip';
                    return aClone;
                });
                if (linksClubes.length > 0) {
                    clubsList = linksClubes;
                    continue;
                }
            }

            if (/entrou\s+neste\s+mundo\s+em|joined\s+this\s+world\s+on/i.test(txt)) {
                const valDom = extrairValorAposPrefixo(p, /^.*?(?:entrou\s+neste\s+mundo\s+em|joined\s+this\s+world\s+on)\s*/i);
                facts.push({ label: tUtils('No mundo desde', 'In this world since'), icon: 'calendario', valDom });
                continue;
            }

            if (/^(?:pr[óo]ximo\s+anivers[áa]rio|next\s+birthday)\s*:/i.test(txt)) {
                const valDom = extrairValorAposPrefixo(p, /^(?:pr[óo]ximo\s+anivers[áa]rio|next\s+birthday)\s*:\s*/i);
                facts.push({ label: tUtils('Próximo aniversário', 'Next birthday'), icon: 'presente', valDom });
                continue;
            }

            if (/^(?:g[êe]nero|gender)\s*:/i.test(txt)) {
                const valDom = extrairValorAposPrefixo(p, /^(?:g[êe]nero|gender)\s*:\s*/i);
                facts.push({ label: tUtils('Gênero', 'Gender'), icon: 'pessoa', valDom });
                continue;
            }

            if (/reside\s+em\b|resides\s+in\b|lives\s+in\b/i.test(txt)) {
                const valDom = extrairValorAposPrefixo(p, /^.*?(?:reside\s+em|resides\s+in|lives\s+in)\s*/i);
                facts.push({ label: tUtils('Reside em', 'Resides in'), icon: 'casa', valDom });
                continue;
            }

            const mId = txt.match(/(?:id\s+de\s+.+?\s+no\s+popmundo\s+[ée]|popmundo\s+id\s+is)\s*(\d+)/i);
            if (mId && mId[1]) {
                const idSpan = document.createElement('span');
                idSpan.textContent = mId[1];
                facts.push({ label: tUtils('ID Popmundo', 'Popmundo ID'), icon: 'hash', valDom: idSpan, copyValue: mId[1] });
                continue;
            }

            const extraClone = clonarVisivel(p);
            extraClone.style.margin = '0';
            extrasHtml.push(extraClone);
        }

        if (bioNode) {
            const bioCard = document.createElement('div');
            bioCard.className = 'pm-hd-bio-card';
            const iconBox = document.createElement('span');
            iconBox.className = 'pm-hd-icon-badge';
            iconBox.innerHTML = SVG_MAP.livro;
            const textWrap = document.createElement('div');
            textWrap.style.flex = '1';
            textWrap.appendChild(bioNode);
            bioCard.appendChild(iconBox);
            bioCard.appendChild(textWrap);
            wrap.appendChild(bioCard);
        }

        if (facts.length > 0) {
            const grid = document.createElement('div');
            grid.className = 'pm-hd-facts-grid';
            facts.forEach(f => {
                const card = document.createElement('div');
                card.className = 'pm-hd-fact-card';

                const iconBox = document.createElement('span');
                iconBox.className = 'pm-hd-icon-badge';
                iconBox.innerHTML = SVG_MAP[f.icon] || '';

                const body = document.createElement('div');
                body.className = 'pm-hd-fact-body';

                const label = document.createElement('div');
                label.className = 'pm-hd-fact-label';
                label.textContent = f.label;

                const val = document.createElement('div');
                val.className = 'pm-hd-fact-val';
                if (f.valDom.nodeType === 1 && f.valDom.tagName === 'DIV') {
                    while (f.valDom.firstChild) val.appendChild(f.valDom.firstChild);
                } else {
                    val.appendChild(f.valDom);
                }

                if (f.copyValue) {
                    const btnCopy = document.createElement('button');
                    btnCopy.type = 'button';
                    btnCopy.className = 'pm-hd-copy-btn';
                    btnCopy.title = tUtils('Copiar ID', 'Copy ID');
                    btnCopy.innerHTML = SVG_MAP.copiar;
                    btnCopy.onclick = () => {
                        if (navigator.clipboard && navigator.clipboard.writeText) {
                            navigator.clipboard.writeText(f.copyValue).catch(() => {});
                        }
                        btnCopy.textContent = '✓';
                        btnCopy.title = tUtils('Copiado!', 'Copied!');
                        setTimeout(() => {
                            btnCopy.innerHTML = SVG_MAP.copiar;
                            btnCopy.title = tUtils('Copiar ID', 'Copy ID');
                        }, 1300);
                    };
                    val.appendChild(btnCopy);
                }

                body.appendChild(label);
                body.appendChild(val);
                card.appendChild(iconBox);
                card.appendChild(body);
                grid.appendChild(card);
            });
            wrap.appendChild(grid);
        }

        if (clubsList && clubsList.length > 0) {
            const clubsCard = document.createElement('div');
            clubsCard.className = 'pm-hd-clubs-card';

            const iconBox = document.createElement('span');
            iconBox.className = 'pm-hd-icon-badge';
            iconBox.innerHTML = SVG_MAP.clubes;

            const body = document.createElement('div');
            body.className = 'pm-hd-fact-body';

            const label = document.createElement('div');
            label.className = 'pm-hd-fact-label';
            label.textContent = fmtUtils('Clubes sociais ({n})', 'Social clubs ({n})', { n: clubsList.length });

            const listEl = document.createElement('div');
            listEl.className = 'pm-hd-clubs-list';
            clubsList.forEach(a => listEl.appendChild(a));

            body.appendChild(label);
            body.appendChild(listEl);
            clubsCard.appendChild(iconBox);
            clubsCard.appendChild(body);
            wrap.appendChild(clubsCard);
        }

        if (extrasHtml.length > 0) {
            const extraCard = document.createElement('div');
            extraCard.className = 'pm-hd-bio-card';
            extraCard.style.marginTop = '7px';
            extraCard.style.marginBottom = '0';
            extraCard.style.flexDirection = 'column';
            extrasHtml.forEach(n => extraCard.appendChild(n));
            wrap.appendChild(extraCard);
        }

        if (incluirBotaoOriginal) {
            wrap.appendChild(criarBotaoAlternarOriginal());
        }
    }

    function construirUmMundoPerfeito(box, h2, incluirBotaoOriginal = false) {
        ocultarFilhosOriginais(box, h2);
        const wrap = criarWrap(box);
        wrap.textContent = '';

        const filhosOrig = Array.from(box.children).filter(ch => ch !== h2 && ch !== wrap);
        const textoTotal = limparTexto(filhosOrig.map(ch => ch.textContent).join(' '));
        const frases = textoTotal
            .split(/(?<=\.)\s+/)
            .map(s => limparTexto(s))
            .filter(Boolean);

        const frasePvp = frases.find(s => /crime\s*pvp|pvp\s*crime/i.test(s)) || '';
        const fraseMerc = frases.find(s => /mercadorias\s+roubadas|stolen\s+goods|stolen\s+items/i.test(s)) || '';

        if (!frasePvp && !fraseMerc) {
            const card = document.createElement('div');
            card.className = 'pm-hd-bio-card';
            card.style.marginBottom = '0';
            const ic = document.createElement('span');
            ic.className = 'pm-hd-icon-badge';
            ic.innerHTML = SVG_MAP.mundo;
            const txtDiv = document.createElement('div');
            txtDiv.textContent = textoTotal;
            card.appendChild(ic);
            card.appendChild(txtDiv);
            wrap.appendChild(card);
        } else {
            const grid = document.createElement('div');
            grid.className = 'pm-hd-world-grid';

            const criarItemMundo = (titulo, frase, iconKey) => {
                if (!frase) return null;
                const recusa = /recusa|refuses|n[ãa]o\s+(?:aceita|quer|tem)|no\s+interest/i.test(frase);
                const aceita = !recusa && /aceita|participa|disposto|willing|accepts|takes\s+part/i.test(frase);

                const card = document.createElement('div');
                card.className = 'pm-hd-world-card';

                const ic = document.createElement('span');
                ic.className = 'pm-hd-icon-badge';
                ic.innerHTML = SVG_MAP[iconKey];

                const body = document.createElement('div');
                body.style.flex = '1';
                body.style.minWidth = '0';

                const head = document.createElement('div');
                head.className = 'pm-hd-world-head';

                const titleEl = document.createElement('span');
                titleEl.className = 'pm-hd-world-title';
                titleEl.textContent = titulo;
                head.appendChild(titleEl);

                const pill = document.createElement('span');
                if (recusa) {
                    pill.className = 'pm-hd-status-pill is-safe';
                    pill.textContent = tUtils('Recusa', 'Refuses');
                } else if (aceita) {
                    pill.className = 'pm-hd-status-pill is-warn';
                    pill.textContent = tUtils('Aceita', 'Accepts');
                } else {
                    pill.className = 'pm-hd-status-pill is-neutral';
                    pill.textContent = tUtils('Definido', 'Set');
                }
                head.appendChild(pill);

                const desc = document.createElement('div');
                desc.className = 'pm-hd-world-desc';
                desc.textContent = frase;

                body.appendChild(head);
                body.appendChild(desc);
                card.appendChild(ic);
                card.appendChild(body);
                return card;
            };

            const c1 = criarItemMundo(tUtils('Crime PvP', 'PvP Crime'), frasePvp, 'espada');
            const c2 = criarItemMundo(tUtils('Mercadorias roubadas', 'Stolen goods'), fraseMerc, 'balanca');
            if (c1) grid.appendChild(c1);
            if (c2) grid.appendChild(c2);
            wrap.appendChild(grid);
        }

        if (incluirBotaoOriginal) {
            wrap.appendChild(criarBotaoAlternarOriginal());
        }
    }

    function construirFichaCriminal(box, h2, incluirBotaoOriginal = false) {
        ocultarFilhosOriginais(box, h2);
        const wrap = criarWrap(box);
        wrap.textContent = '';

        const filhosOrig = Array.from(box.children).filter(ch => ch !== h2 && ch !== wrap);
        const tableOrig = box.querySelector('table');

        const introP = filhosOrig.find(ch => ch.tagName === 'P' && !ch.querySelector('table'));
        if (introP && limparTexto(introP.textContent)) {
            const note = document.createElement('div');
            note.className = 'pm-hd-note';
            note.textContent = limparTexto(introP.textContent);
            wrap.appendChild(note);
        }

        if (!tableOrig) {
            const card = document.createElement('div');
            card.className = 'pm-hd-bio-card';
            card.style.marginBottom = '0';
            card.textContent = tUtils('Nenhum registro criminal encontrado.', 'No criminal records found.');
            wrap.appendChild(card);
            if (incluirBotaoOriginal) wrap.appendChild(criarBotaoAlternarOriginal());
            return;
        }

        const headerCells = Array.from(tableOrig.querySelectorAll('thead th, tr:first-child th'))
            .map(th => limparTexto(th.textContent));

        const rowsOrig = Array.from(tableOrig.querySelectorAll('tbody tr, tr'))
            .filter(tr => !tr.querySelector('th') && tr.querySelectorAll('td').length > 0);

        let totalFugas = 0;
        const cidadesSet = new Set();

        const registros = rowsOrig.map(tr => {
            const tds = Array.from(tr.querySelectorAll('td'));
            const textos = tds.map(td => limparTexto(td.textContent));
            const prisaoTxt = textos[2] || '';
            const ehFuga = /escapou|escaped/i.test(prisaoTxt);
            if (ehFuga) totalFugas++;
            if (textos[3]) cidadesSet.add(textos[3]);
            return {
                tdsClonados: tds.map(td => td.cloneNode(true)),
                ehFuga,
                textoBusca: textos.join(' ').toLowerCase()
            };
        });

        // Barra de resumo + filtro rápido
        const top = document.createElement('div');
        top.className = 'pm-hd-crim-top';

        const pills = document.createElement('div');
        pills.className = 'pm-hd-crim-pills';

        const pillTotal = document.createElement('span');
        pillTotal.className = 'pm-hd-pill';
        pillTotal.textContent = registros.length === 1
            ? fmtUtils('{n} ocorrência', '{n} offense', { n: registros.length })
            : fmtUtils('{n} ocorrências', '{n} offenses', { n: registros.length });
        pills.appendChild(pillTotal);

        if (totalFugas > 0) {
            const pillFuga = document.createElement('span');
            pillFuga.className = 'pm-hd-status-pill is-escape';
            pillFuga.textContent = totalFugas === 1
                ? fmtUtils('{n} fuga', '{n} escape', { n: totalFugas })
                : fmtUtils('{n} fugas', '{n} escapes', { n: totalFugas });
            pills.appendChild(pillFuga);
        }

        if (cidadesSet.size > 0) {
            const pillCid = document.createElement('span');
            pillCid.className = 'pm-hd-pill';
            pillCid.textContent = cidadesSet.size === 1
                ? Array.from(cidadesSet)[0]
                : fmtUtils('{n} cidades', '{n} cities', { n: cidadesSet.size });
            pills.appendChild(pillCid);
        }
        top.appendChild(pills);

        let searchInput = null;
        if (registros.length >= 4) {
            searchInput = document.createElement('input');
            searchInput.type = 'text';
            searchInput.className = 'pm-hd-search';
            searchInput.placeholder = tUtils('Filtrar crime ou cidade...', 'Filter crime or city...');
            top.appendChild(searchInput);
        }
        wrap.appendChild(top);

        const tableWrap = document.createElement('div');
        tableWrap.className = 'pm-hd-table-wrap';
        const tbl = document.createElement('table');
        tbl.className = 'pm-hd-table';

        if (headerCells.length > 0) {
            const thead = document.createElement('thead');
            const trHead = document.createElement('tr');
            headerCells.forEach(txt => {
                const th = document.createElement('th');
                th.textContent = txt;
                trHead.appendChild(th);
            });
            thead.appendChild(trHead);
            tbl.appendChild(thead);
        }

        const tbody = document.createElement('tbody');
        const trRenderizados = registros.map(reg => {
            const tr = document.createElement('tr');
            reg.tdsClonados.forEach((tdOrig, colIdx) => {
                const td = document.createElement('td');
                if (colIdx === 0) {
                    td.className = 'pm-hd-date-cell';
                    while (tdOrig.firstChild) td.appendChild(tdOrig.firstChild);
                } else if (colIdx === 2) {
                    const badge = document.createElement('span');
                    badge.className = `pm-hd-prison-badge${reg.ehFuga ? ' is-escape' : ''}`;
                    while (tdOrig.firstChild) badge.appendChild(tdOrig.firstChild);
                    td.appendChild(badge);
                } else {
                    while (tdOrig.firstChild) td.appendChild(tdOrig.firstChild);
                }
                tr.appendChild(td);
            });
            tbody.appendChild(tr);
            return { tr, busca: reg.textoBusca };
        });

        tbl.appendChild(tbody);
        tableWrap.appendChild(tbl);
        wrap.appendChild(tableWrap);

        if (searchInput) {
            searchInput.oninput = () => {
                const q = limparTexto(searchInput.value).toLowerCase();
                trRenderizados.forEach(item => {
                    item.tr.style.display = !q || item.busca.includes(q) ? '' : 'none';
                });
            };
        }

        if (incluirBotaoOriginal) {
            wrap.appendChild(criarBotaoAlternarOriginal());
        }
    }

    function restaurarOriginal() {
        const bar = document.getElementById(ORIG_BAR_ID);
        if (bar) bar.remove();

        const caixas = caixasCache || encontrarCaixasHistorico();
        caixas.forEach(({ box }) => {
            box.querySelectorAll(`:scope > .${WRAP_CLASS}`).forEach(w => w.remove());
            Array.from(box.children).forEach(ch => {
                if (ch.dataset && ch.dataset.pmHdHidden === '1') {
                    ch.style.removeProperty('display');
                    delete ch.dataset.pmHdHidden;
                }
            });
        });
    }

    function restaurarComBotaoAdaptado() {
        restaurarOriginal();
        if (lerModoVisualModulo('historico-diversos') !== 'adaptada') return;

        const caixas = caixasCache || encontrarCaixasHistorico();
        if (caixas.length === 0) return;

        const primeira = caixas.find(c => c.tipo === 'dados') || caixas[0];
        const bar = document.createElement('div');
        bar.id = ORIG_BAR_ID;
        bar.className = 'pm-ba-ignore';
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = tUtils('Visual adaptado', 'Adapted view');
        btn.onclick = () => {
            salvarVerOriginalLocal(false);
            aplicarVisualAdaptado();
        };
        bar.appendChild(btn);
        primeira.box.parentNode.insertBefore(bar, primeira.box);
    }

    function aplicarVisualAdaptado() {
        if (!estaNaPaginaHistoricoDiversos()) return;
        injetarEstilos();
        const caixas = encontrarCaixasHistorico();
        if (caixas.length === 0) return;
        caixasCache = caixas;

        caixas.forEach(({ h2, tipo }) => aplicarIconeH2(h2, tipo));

        if (lerVerOriginalLocal()) {
            restaurarComBotaoAdaptado();
            return;
        }

        const bar = document.getElementById(ORIG_BAR_ID);
        if (bar) bar.remove();

        // Coloca botão "Ver original" discreto na última caixa (ou em Dados pessoais se for a única)
        const caixaBotaoOrig = caixas[caixas.length - 1];

        caixas.forEach(({ box, h2, tipo }) => {
            const comBotao = (box === caixaBotaoOrig.box);
            if (tipo === 'trivialidades') {
                construirTrivialidades(box, h2);
                if (comBotao) {
                    const w = box.querySelector(`:scope > .${WRAP_CLASS}`);
                    if (w) w.appendChild(criarBotaoAlternarOriginal());
                }
            } else if (tipo === 'dados') {
                construirDadosPessoais(box, h2, comBotao);
            } else if (tipo === 'mundo') {
                construirUmMundoPerfeito(box, h2, comBotao);
            } else if (tipo === 'ficha') {
                construirFichaCriminal(box, h2, comBotao);
            }
        });
    }

    function setModo(modo) {
        if (!estaNaPaginaHistoricoDiversos()) return;
        if (modo === 'adaptada') {
            aplicarVisualAdaptado();
        } else {
            restaurarOriginal();
        }
    }

    function init() {
        if (!document.body || !estaNaPaginaHistoricoDiversos()) return;
        if (window.__PM_HISTORICO_DIVERSOS_LOADED__) return;
        window.__PM_HISTORICO_DIVERSOS_LOADED__ = true;

        injetarEstilos();
        if (lerModoVisualModulo('historico-diversos') === 'adaptada') {
            aplicarVisualAdaptado();
        }
    }

    return {
        init,
        setModo
    };
})();
