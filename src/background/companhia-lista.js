import { lerModoVisualModulo } from '../core/storage.js';
import { tUtils, fmtUtils } from '../core/i18n.js';

// =========================================================================
// MÓDULO ISOLADO 17: Lista de Companhias (/World/Popmundo.aspx/Company...)
// Ativo no visual "Adaptada": transforma a tabela "Selecione a companhia"
// em cards individuais com ícones, cidade de registro e próxima reunião.
// Sem requisições extras.
// =========================================================================
export const ModuloCompanhiaLista = (() => {
    const STYLE_ID = 'pm-cl-styles';
    const WRAP_ID = 'pm-cl-wrap';
    const HERO_ID = 'pm-cl-hero';
    const INFO_WRAP_ID = 'pm-cl-info-wrap';
    const ORIG_BTN_CLASS = 'pm-cl-orig-btn';
    const STORAGE_KEY_LOCAL_ORIG = 'pm_utils_cl_ver_original_v1';
    const STORAGE_KEY_DETAIL_ORIG = 'pm_utils_cl_detail_orig_v1';

    const SVG_MAP = {
        companhia: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="20" height="14" x="2" y="7" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>',
        cidade: '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 10c0 6-9 12-9 12s-9-6-9-12a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>',
        calendario: '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>',
        seta: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>',
        info: '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>',
        pessoa: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
        dinheiro: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="8" r="6"/><path d="M18.09 10.37A6 6 0 1 1 10.34 18"/><path d="M7 6h1v4"/><path d="m16.71 13.88.7.71-2.82 2.82"/></svg>',
        bandeira: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>',
        escudo: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
        lapis: '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>',
        grafico: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>'
    };

    function limparTexto(str) {
        return String(str || '').replace(/\s+/g, ' ').trim();
    }

    function lerVerOriginalLocal(chave = STORAGE_KEY_LOCAL_ORIG) {
        try {
            return localStorage.getItem(chave) === '1';
        } catch (_) {
            return false;
        }
    }

    function salvarVerOriginalLocal(ativo, chave = STORAGE_KEY_LOCAL_ORIG) {
        try {
            localStorage.setItem(chave, ativo ? '1' : '0');
        } catch (_) { /* ignore */ }
    }

    function injetarEstilos() {
        if (document.getElementById(STYLE_ID)) return;
        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = `
            body.pm-utils-modo-adaptado .pm-cl-orig-hidden,
            body.pm-utils-modo-adaptado .pm-cl-detail-orig-hidden {
                display: none !important;
            }
            #${WRAP_ID} {
                margin: 10px 0 6px 0;
                padding: 11px 12px 10px 12px;
                background: #f7f8f9;
                border: 1px solid #c5cdd2;
                border-radius: 8px;
                box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
                box-sizing: border-box;
                color: #1f2937;
            }
            #${WRAP_ID} * {
                box-sizing: border-box;
            }
            #${WRAP_ID} .pm-cl-head {
                display: flex;
                align-items: flex-start;
                justify-content: space-between;
                flex-wrap: wrap;
                gap: 8px;
                margin-bottom: 10px;
                padding-bottom: 8px;
                border-bottom: 1px solid #dde3e8;
            }
            #${WRAP_ID} .pm-cl-head-left {
                display: flex;
                flex-direction: column;
                gap: 2px;
                min-width: 0;
                flex: 1;
            }
            #${WRAP_ID} .pm-cl-title-row {
                display: inline-flex;
                align-items: center;
                gap: 6px;
                font-size: 13px;
                font-weight: 700;
                color: #1e293b;
            }
            #${WRAP_ID} .pm-cl-title-row svg {
                color: #5e7482;
                flex-shrink: 0;
            }
            #${WRAP_ID} .pm-cl-subtitle {
                font-size: 11px;
                color: #64748b;
                line-height: 1.35;
            }
            #${WRAP_ID} .pm-cl-head-right {
                display: flex;
                align-items: center;
                gap: 6px;
                flex-shrink: 0;
            }
            #${WRAP_ID} .pm-cl-count {
                display: inline-flex;
                align-items: center;
                padding: 2px 8px;
                border-radius: 999px;
                background: #eef2f5;
                border: 1px solid #cfd6dc;
                color: #334155;
                font-size: 10px;
                font-weight: 600;
            }
            #${WRAP_ID} .pm-cl-search {
                height: 23px;
                width: 155px;
                max-width: 100%;
                padding: 0 8px;
                border: 1px solid #c5cdd2;
                border-radius: 5px;
                background: #ffffff;
                color: #1e293b;
                font-size: 10.5px;
                outline: none;
            }
            #${WRAP_ID} .pm-cl-search:focus {
                border-color: #64748b;
            }
            #${WRAP_ID} .pm-cl-grid {
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 8px;
            }
            @media (max-width: 560px) {
                #${WRAP_ID} .pm-cl-grid {
                    grid-template-columns: 1fr;
                }
            }
            #${WRAP_ID} .pm-cl-card {
                background: #ffffff;
                border: 1px solid #c5cdd2;
                border-left: 3.5px solid #5e7482;
                border-radius: 8px;
                padding: 9px 11px;
                box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
                display: flex;
                flex-direction: column;
                gap: 7px;
                min-width: 0;
                cursor: pointer;
                transition: border-color 0.15s ease, box-shadow 0.15s ease, transform 0.12s ease;
            }
            #${WRAP_ID} .pm-cl-card:hover {
                border-color: #9aa7b2;
                border-left-color: #3f5866;
                box-shadow: 0 3px 8px rgba(15, 23, 42, 0.08);
            }
            #${WRAP_ID} .pm-cl-card-top {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                min-width: 0;
            }
            #${WRAP_ID} .pm-cl-card-main {
                display: flex;
                align-items: center;
                gap: 8px;
                min-width: 0;
                flex: 1;
            }
            #${WRAP_ID} .pm-cl-ico {
                width: 28px;
                height: 28px;
                border-radius: 7px;
                background: #eef2f5;
                border: 1px solid #cfd6dc;
                color: #475569;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                flex-shrink: 0;
            }
            #${WRAP_ID} .pm-cl-name {
                font-size: 12px;
                font-weight: 700;
                line-height: 1.25;
                min-width: 0;
                word-break: break-word;
            }
            #${WRAP_ID} .pm-cl-name a {
                color: #1e293b;
                text-decoration: none;
            }
            #${WRAP_ID} .pm-cl-card:hover .pm-cl-name a {
                color: #2c5d83;
                text-decoration: underline;
            }
            #${WRAP_ID} .pm-cl-arrow {
                display: inline-flex;
                align-items: center;
                justify-content: center;
                width: 20px;
                height: 20px;
                border-radius: 999px;
                background: #f1f5f9;
                color: #64748b;
                flex-shrink: 0;
                transition: background 0.15s ease, color 0.15s ease, transform 0.15s ease;
            }
            #${WRAP_ID} .pm-cl-card:hover .pm-cl-arrow {
                background: #e2e8f0;
                color: #2c5d83;
                transform: translateX(1px);
            }
            #${WRAP_ID} .pm-cl-meta {
                display: flex;
                align-items: center;
                flex-wrap: wrap;
                gap: 5px;
                padding-top: 2px;
            }
            #${WRAP_ID} .pm-cl-pill {
                display: inline-flex;
                align-items: center;
                gap: 4px;
                padding: 2px 7px;
                border-radius: 999px;
                background: #f3f6f8;
                border: 1px solid #dce2e7;
                font-size: 10px;
                color: #475569;
                line-height: 1.25;
            }
            #${WRAP_ID} .pm-cl-pill svg {
                color: #64748b;
                flex-shrink: 0;
            }
            #${WRAP_ID} .pm-cl-pill-lbl {
                color: #64748b;
                font-weight: 600;
            }
            #${WRAP_ID} .pm-cl-pill-val {
                color: #1e293b;
                font-weight: 600;
            }
            #${WRAP_ID} .pm-cl-pill a {
                color: #2c5d83;
                font-weight: 600;
                text-decoration: none;
            }
            #${WRAP_ID} .pm-cl-pill a:hover {
                text-decoration: underline;
            }
            #${WRAP_ID} .pm-cl-empty {
                grid-column: 1 / -1;
                padding: 10px;
                text-align: center;
                font-size: 11px;
                color: #64748b;
                background: #ffffff;
                border: 1px dashed #cfd6dc;
                border-radius: 7px;
            }
            #${WRAP_ID} .pm-cl-footer {
                display: flex;
                align-items: center;
                justify-content: flex-end;
                margin-top: 8px;
            }
            #${WRAP_ID} .${ORIG_BTN_CLASS},
            .${ORIG_BTN_CLASS}.is-outside {
                display: inline-flex;
                align-items: center;
                padding: 2px 8px;
                border-radius: 5px;
                border: 1px solid #c5cdd2;
                background: #ffffff;
                color: #475569;
                font-size: 10px;
                font-weight: 600;
                cursor: pointer;
            }
            #${WRAP_ID} .${ORIG_BTN_CLASS}:hover,
            .${ORIG_BTN_CLASS}.is-outside:hover {
                background: #eef2f5;
                color: #1e293b;
                border-color: #94a3b8;
            }
            .${ORIG_BTN_CLASS}.is-outside {
                display: none;
                margin: 4px 0 8px auto;
            }
            body.pm-utils-modo-adaptado .${ORIG_BTN_CLASS}.is-outside {
                display: inline-flex;
            }

            /* Detalhe da companhia (/Company/{id}) */
            #${HERO_ID} {
                margin: 8px 0 10px 0;
                padding: 10px 12px;
                background: #f7f8f9;
                border: 1px solid #c5cdd2;
                border-left: 3.5px solid #5e7482;
                border-radius: 8px;
                box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
                box-sizing: border-box;
                color: #1f2937;
            }
            #${HERO_ID} * {
                box-sizing: border-box;
            }
            #${HERO_ID} .pm-cl-hero-top {
                display: flex;
                align-items: center;
                justify-content: space-between;
                flex-wrap: wrap;
                gap: 8px;
            }
            #${HERO_ID} .pm-cl-hero-left {
                display: flex;
                align-items: center;
                gap: 9px;
                min-width: 0;
                flex: 1;
            }
            #${HERO_ID} .pm-cl-hero-ico {
                width: 30px;
                height: 30px;
                border-radius: 7px;
                background: #eef2f5;
                border: 1px solid #cfd6dc;
                color: #475569;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                flex-shrink: 0;
            }
            #${HERO_ID} .pm-cl-hero-title-wrap {
                display: flex;
                align-items: center;
                flex-wrap: wrap;
                gap: 7px;
                min-width: 0;
            }
            #${HERO_ID} .pm-cl-hero-name {
                font-size: 14.5px;
                font-weight: 700;
                color: #0f172a;
                line-height: 1.25;
                word-break: break-word;
            }
            #${HERO_ID} .pm-cl-hero-badge {
                display: inline-flex;
                align-items: center;
                padding: 1px 7px;
                border-radius: 999px;
                background: #eef2f5;
                border: 1px solid #cfd6dc;
                color: #475569;
                font-size: 9.5px;
                font-weight: 700;
            }
            #${HERO_ID} .pm-cl-hero-edit {
                display: inline-flex;
                align-items: center;
                gap: 4px;
                padding: 3px 9px;
                border-radius: 6px;
                background: #ffffff;
                border: 1px solid #c5cdd2;
                color: #2c5d83;
                font-size: 10.5px;
                font-weight: 600;
                text-decoration: none;
                cursor: pointer;
                flex-shrink: 0;
            }
            #${HERO_ID} .pm-cl-hero-edit:hover {
                background: #eef2f5;
                border-color: #94a3b8;
                color: #1e3a5f;
                text-decoration: none;
            }
            #${HERO_ID} .pm-cl-hero-desc {
                margin-top: 8px;
                padding: 7px 9px;
                background: #ffffff;
                border: 1px solid #dfe4e8;
                border-radius: 6px;
                font-size: 11.5px;
                line-height: 1.45;
                color: #475569;
            }
            body.pm-utils-modo-adaptado .box.pm-cl-notes-box > p {
                margin: 8px 10px 10px 10px !important;
                padding: 8px 10px !important;
                background: #f8fafc !important;
                border: 1px solid #dbe1e6 !important;
                border-radius: 6px !important;
                font-size: 11.5px !important;
                line-height: 1.45 !important;
                color: #475569 !important;
            }
            #${INFO_WRAP_ID} {
                padding: 9px 11px 10px 11px;
                box-sizing: border-box;
                color: #1f2937;
            }
            #${INFO_WRAP_ID}.is-card-box {
                padding: 0;
                margin: 10px 0 6px 0;
                background: #f0f2f4;
                border: 1px solid #c5cdd2;
                border-radius: 8px;
                overflow: hidden;
                box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
            }
            #${INFO_WRAP_ID} .pm-cl-section-head {
                display: flex;
                align-items: center;
                gap: 6px;
                padding: 6px 11px;
                background: linear-gradient(180deg, #8b969e 0%, #6d7880 100%);
                color: #ffffff;
                font-size: 12px;
                font-weight: 700;
                text-shadow: 0 1px 1px rgba(0, 0, 0, 0.25);
            }
            #${INFO_WRAP_ID} .pm-cl-section-head svg {
                opacity: 0.92;
                flex-shrink: 0;
            }
            #${INFO_WRAP_ID}.is-card-box .pm-cl-info-inner {
                padding: 9px 11px 10px 11px;
            }
            #${INFO_WRAP_ID}.is-standalone {
                background: #f0f2f4;
                border: 1px solid #c5cdd2;
                border-top: 0;
                border-radius: 0 0 8px 8px;
                margin-bottom: 10px;
            }
            .pm-cl-h2-icon {
                display: none;
            }
            body.pm-utils-modo-adaptado .pm-cl-h2-icon {
                display: inline-flex;
                align-items: center;
                vertical-align: middle;
                margin-left: 6px;
                margin-top: -2px;
                color: currentColor;
                opacity: 0.92;
                pointer-events: none;
            }
            body.pm-utils-modo-adaptado .pm-cl-h2-icon svg {
                display: block;
            }
            #${INFO_WRAP_ID} * {
                box-sizing: border-box;
            }
            #${INFO_WRAP_ID} .pm-cl-info-grid {
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 7px;
            }
            @media (max-width: 520px) {
                #${INFO_WRAP_ID} .pm-cl-info-grid {
                    grid-template-columns: 1fr;
                }
            }
            #${INFO_WRAP_ID} .pm-cl-info-card {
                display: flex;
                align-items: flex-start;
                gap: 9px;
                padding: 7px 9px;
                background: #f7f8f9;
                border: 1px solid #c5cdd2;
                border-radius: 7px;
                box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
                min-width: 0;
                transition: border-color 0.15s ease, background 0.15s ease;
            }
            #${INFO_WRAP_ID} .pm-cl-info-card:hover {
                background: #ffffff;
                border-color: #aab5be;
            }
            #${INFO_WRAP_ID} .pm-cl-info-ico {
                width: 24px;
                height: 24px;
                border-radius: 6px;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                flex-shrink: 0;
                margin-top: 1px;
                background: #eef2f5;
                border: 1px solid #cfd6dc;
                color: #475569;
            }
            #${INFO_WRAP_ID} .pm-cl-info-ico.tone-money {
                background: #eef3f0;
                border-color: #cbd8cf;
                color: #356649;
            }
            #${INFO_WRAP_ID} .pm-cl-info-body {
                display: flex;
                flex-direction: column;
                gap: 2px;
                flex: 1;
                min-width: 0;
            }
            #${INFO_WRAP_ID} .pm-cl-info-lbl {
                font-size: 9.5px;
                font-weight: 700;
                color: #64748b;
                letter-spacing: 0.2px;
                line-height: 1.2;
            }
            #${INFO_WRAP_ID} .pm-cl-info-val {
                font-size: 11.5px;
                font-weight: 600;
                color: #1e293b;
                line-height: 1.3;
                word-break: break-word;
            }
            #${INFO_WRAP_ID} .pm-cl-info-val a {
                color: #2c5d83;
                text-decoration: none;
            }
            #${INFO_WRAP_ID} .pm-cl-info-val a:hover {
                text-decoration: underline;
            }
            #${INFO_WRAP_ID} .pm-cl-info-footer {
                display: flex;
                align-items: center;
                justify-content: flex-end;
                margin-top: 7px;
            }
            #${INFO_WRAP_ID} .${ORIG_BTN_CLASS} {
                display: inline-flex;
                align-items: center;
                padding: 2px 8px;
                border-radius: 5px;
                border: 1px solid #c5cdd2;
                background: #f7f8f9;
                color: #475569;
                font-size: 10px;
                font-weight: 600;
                cursor: pointer;
            }
            #${INFO_WRAP_ID} .${ORIG_BTN_CLASS}:hover {
                background: #eef2f5;
                color: #1e293b;
                border-color: #94a3b8;
            }
        `;
        document.head.appendChild(style);
    }

    function encontrarSecaoSelecioneCompanhia() {
        const ppmContent = document.getElementById('ppm-content');
        if (!ppmContent) return null;

        const tabelas = Array.from(ppmContent.querySelectorAll('table')).filter(t => !t.closest(`#${WRAP_ID}, .pm-ba-ignore`));
        for (const table of tabelas) {
            const linksCia = Array.from(table.querySelectorAll('a[href*="/Company/"]')).filter(a =>
                /\/Company\/\d+(?:[/?#]|$)/i.test(a.getAttribute('href') || '')
            );
            if (linksCia.length === 0) continue;

            const headers = Array.from(table.querySelectorAll('th')).map(th => limparTexto(th.textContent));
            const temHeaderCia = headers.some(h => /companhia|company/i.test(h)) &&
                headers.some(h => /registrada|registered|reuni[ãa]o|meeting|cidade|city/i.test(h));

            const boxPai = table.closest('.box');
            const escopoBusca = (boxPai && ppmContent.contains(boxPai)) ? boxPai : (table.parentElement || ppmContent);

            const headings = Array.from(escopoBusca.querySelectorAll('h1, h2, h3')).filter(h => !h.closest(`#${WRAP_ID}, .pm-ba-ignore`));
            const headingMatch = headings.find(h =>
                /^selecione\s+a\s+companhia$|^select\s+(?:a\s+)?company$|^choose\s+(?:a\s+)?company$|^suas?\s+companhias?$|^your\s+companies$/i.test(limparTexto(h.textContent))
            ) || null;

            const path = window.location.pathname || '';
            const rotaCompanhia = /\/(?:ChooseCompany|Company(?:\/Companies)?)\/?$/i.test(path);

            if (!headingMatch && !temHeaderCia && !rotaCompanhia) continue;

            // Tenta encontrar o <p> introdutório entre o título e a tabela
            let introP = null;
            const ps = Array.from(escopoBusca.querySelectorAll('p')).filter(p => !p.closest(`#${WRAP_ID}, table, .pm-ba-ignore`));
            for (const p of ps) {
                try {
                    const antesTabela = Boolean(p.compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING);
                    const depoisHeading = !headingMatch || Boolean(headingMatch.compareDocumentPosition(p) & Node.DOCUMENT_POSITION_FOLLOWING);
                    if (antesTabela && depoisHeading && limparTexto(p.textContent)) {
                        introP = p;
                        break;
                    }
                } catch (_) { /* ignore */ }
            }

            return {
                host: escopoBusca,
                table,
                heading: headingMatch,
                introP,
                headers
            };
        }

        return null;
    }

    function extrairDadosTabela(table, headers) {
        const empresas = [];
        const trs = Array.from(table.querySelectorAll('tr')).filter(tr => !tr.querySelector('th'));

        trs.forEach(tr => {
            const tds = Array.from(tr.children).filter(c => c.tagName === 'TD');
            if (tds.length === 0) return;

            let idxCia = headers.findIndex(h => /companhia|company/i.test(h));
            if (idxCia < 0) idxCia = 0;

            const cellCia = tds[idxCia] || tds[0];
            const linkCia = cellCia ? (cellCia.querySelector('a[href*="/Company/"]') || cellCia.querySelector('a')) : null;
            const nome = limparTexto(cellCia ? cellCia.textContent : '');
            if (!nome) return;

            const extras = [];
            tds.forEach((td, idx) => {
                if (idx === idxCia) return;
                const rotuloCol = headers[idx] || '';
                const valTxt = limparTexto(td.textContent);
                if (!valTxt) return;

                let tipo = 'outro';
                let rotuloCurto = rotuloCol;
                if (/registrada|cidade|city|registered/i.test(rotuloCol) || td.querySelector('a[href*="/City/"]')) {
                    tipo = 'cidade';
                    rotuloCurto = /registrada|registered/i.test(rotuloCol) ? tUtils('Registrada em', 'Registered in') : (rotuloCol || tUtils('Cidade', 'City'));
                } else if (/reuni[ãa]o|meeting/i.test(rotuloCol) || /^\d{2}\/\d{2}\/\d{4}$/.test(valTxt)) {
                    tipo = 'reuniao';
                    rotuloCurto = /(?:pr[óo]xima\s+reuni[ãa]o|next\s+meeting)/i.test(rotuloCol) ? tUtils('Próxima reunião', 'Next meeting') : (rotuloCol || tUtils('Reunião', 'Meeting'));
                }

                extras.push({
                    tipo,
                    rotulo: rotuloCurto,
                    valNode: td.cloneNode(true),
                    valText: valTxt
                });
            });

            empresas.push({
                nome,
                href: linkCia ? (linkCia.getAttribute('href') || '#') : '',
                onclickAttr: linkCia ? (linkCia.getAttribute('onclick') || '') : '',
                targetAttr: linkCia ? (linkCia.getAttribute('target') || '') : '',
                extras
            });
        });

        return empresas;
    }

    function identificarCampoDetalheCompanhia(rotulo) {
        const t = limparTexto(rotulo).replace(/:$/, '');
        if (/tipo\s+de\s+companhia|company\s+type|type/i.test(t)) {
            return { key: 'tipo', svg: SVG_MAP.escudo, tone: '' };
        }
        if (/presidente|ceo|diretor|chair/i.test(t)) {
            return { key: 'presidente', svg: SVG_MAP.pessoa, tone: '' };
        }
        if (/registrada|cidade|city|registered/i.test(t)) {
            return { key: 'cidade', svg: SVG_MAP.cidade.replace('width="11" height="11"', 'width="13" height="13"'), tone: '' };
        }
        if (/dinheiro|saldo|capital|cash|money/i.test(t)) {
            return { key: 'dinheiro', svg: SVG_MAP.dinheiro, tone: 'tone-money' };
        }
        if (/criada|funda[çc][ãa]o|founded|created/i.test(t)) {
            return { key: 'criada', svg: SVG_MAP.bandeira, tone: '' };
        }
        if (/reuni[ãa]o|meeting/i.test(t)) {
            return { key: 'reuniao', svg: SVG_MAP.calendario.replace('width="11" height="11"', 'width="13" height="13"'), tone: '' };
        }
        if (/a[çc][õo]es|valor|cota[çc][ãa]o|dividendo|shares|value|stock|dividend/i.test(t)) {
            return { key: 'acoes', svg: SVG_MAP.grafico, tone: '' };
        }
        return { key: 'outro', svg: SVG_MAP.info.replace('width="11" height="11"', 'width="13" height="13"'), tone: '' };
    }

    function encontrarDetalheCompanhia() {
        const ppmContent = document.getElementById('ppm-content');
        if (!ppmContent) return null;

        const regexTituloInfo = /^informa[çc](?:[ãa]o|[õo]es)\s+sobre\s+a\s+companhia$|^company\s+info(?:rmation)?$/i;

        // 1. Tenta localizar pelo título externo (h2, h3, div)
        let hInfo = Array.from(ppmContent.querySelectorAll('h2, h3, h4')).find(h =>
            !h.closest(`#${WRAP_ID}, #${HERO_ID}, #${INFO_WRAP_ID}, table, .pm-ba-ignore`) &&
            regexTituloInfo.test(limparTexto(h.textContent))
        ) || null;

        let boxInfo = hInfo ? hInfo.closest('.box') : null;
        let tableInfo = null;
        let tituloInternoNaTabela = false;

        if (hInfo) {
            if (boxInfo && ppmContent.contains(boxInfo)) {
                tableInfo = Array.from(boxInfo.querySelectorAll('table')).find(t => !t.closest(`#${INFO_WRAP_ID}`)) || null;
            } else {
                let sib = hInfo.nextElementSibling;
                while (sib) {
                    if (sib.tagName === 'H2' || sib.tagName === 'H3' || sib.classList.contains('box')) break;
                    if (sib.id !== INFO_WRAP_ID && !sib.classList.contains('pm-ba-ignore')) {
                        if (sib.tagName === 'TABLE') {
                            tableInfo = sib;
                            break;
                        }
                        const nested = sib.querySelector('table');
                        if (nested) {
                            tableInfo = nested;
                            break;
                        }
                    }
                    sib = sib.nextElementSibling;
                }
            }
        }

        // 2. Caso o título esteja dentro da própria <table> (ex: <th> ou <caption>), busca direto nas tabelas
        if (!tableInfo) {
            const tabelas = Array.from(ppmContent.querySelectorAll('table')).filter(t =>
                !t.closest(`#${WRAP_ID}, #${HERO_ID}, #${INFO_WRAP_ID}, .pm-ba-ignore`)
            );
            for (const tbl of tabelas) {
                const thOuCap = Array.from(tbl.querySelectorAll('caption, th')).find(el =>
                    regexTituloInfo.test(limparTexto(el.textContent))
                );
                if (thOuCap) {
                    tableInfo = tbl;
                    boxInfo = tbl.closest('.box');
                    tituloInternoNaTabela = true;
                    break;
                }

                // Fallback semântico pelas linhas conhecidas da página de companhia
                const rotulos = Array.from(tbl.querySelectorAll('tr')).map(tr => {
                    const c0 = tr.children[0];
                    return c0 ? limparTexto(c0.textContent).replace(/:$/, '') : '';
                });
                const pontos = rotulos.filter(r =>
                    /^(?:tipo\s+de\s+companhia|company\s+type|presidente|ceo|registrada\s+em|registered\s+in|dinheiro|cash|criada|founded|pr[óo]xima\s+reuni[ãa]o|next\s+meeting)$/i.test(r)
                ).length;
                if (pontos >= 3) {
                    tableInfo = tbl;
                    boxInfo = tbl.closest('.box');
                    tituloInternoNaTabela = !hInfo;
                    break;
                }
            }
        }

        if (!tableInfo) return null;

        const boxes = Array.from(ppmContent.querySelectorAll('.box')).filter(b => !b.classList.contains('pm-ba-ignore'));
        const boxNotas = boxes.find(b => {
            const h2 = b.querySelector(':scope > h2, h2, :scope > h3, h3');
            return h2 && /^notas\s+dos\s+administradores$|^(?:management|directors?)\s+notes$/i.test(limparTexto(h2.textContent));
        }) || null;

        // Cabeçalho com nome da companhia e descrição antes das caixas
        const primeiroBloco = boxNotas || boxInfo || hInfo || tableInfo;
        const headingsTopo = Array.from(ppmContent.querySelectorAll('h1, h2, h3')).filter(h =>
            h !== hInfo && !h.closest(`.box, table, #ppm-notifications, #${HERO_ID}, #${INFO_WRAP_ID}, .pm-ba-ignore`)
        );
        const headingNome = headingsTopo.find(h => {
            if (!limparTexto(h.textContent)) return false;
            try {
                return Boolean(h.compareDocumentPosition(primeiroBloco) & Node.DOCUMENT_POSITION_FOLLOWING);
            } catch (_) {
                return false;
            }
        }) || null;

        let editLink = null;
        if (headingNome) {
            editLink = headingNome.querySelector('a') || null;
            if (!editLink && headingNome.nextElementSibling && headingNome.nextElementSibling.tagName === 'A') {
                editLink = headingNome.nextElementSibling;
            }
        }

        let descP = null;
        if (headingNome) {
            const ps = Array.from(ppmContent.querySelectorAll('p')).filter(p =>
                !p.closest(`.box, table, #ppm-notifications, #${HERO_ID}, #${INFO_WRAP_ID}, .pm-ba-ignore`)
            );
            descP = ps.find(p => {
                if (!limparTexto(p.textContent)) return false;
                try {
                    return Boolean(headingNome.compareDocumentPosition(p) & Node.DOCUMENT_POSITION_FOLLOWING) &&
                        Boolean(p.compareDocumentPosition(primeiroBloco) & Node.DOCUMENT_POSITION_FOLLOWING);
                } catch (_) {
                    return false;
                }
            }) || null;
        }

        return {
            ppmContent,
            hInfo,
            boxInfo,
            boxNotas,
            tableInfo,
            tituloInternoNaTabela,
            headingNome,
            editLink,
            descP
        };
    }

    function restaurarDetalheCompanhia() {
        const hero = document.getElementById(HERO_ID);
        if (hero) hero.remove();
        const infoWrap = document.getElementById(INFO_WRAP_ID);
        if (infoWrap) infoWrap.remove();
        document.querySelectorAll('.pm-cl-h2-icon').forEach(el => el.remove());
        document.querySelectorAll('.pm-cl-notes-box').forEach(el => el.classList.remove('pm-cl-notes-box'));
        document.querySelectorAll('.pm-cl-detail-orig-hidden').forEach(el => el.classList.remove('pm-cl-detail-orig-hidden'));
        document.querySelectorAll(`.${ORIG_BTN_CLASS}.is-detail-outside`).forEach(el => el.remove());
    }

    function renderizarDetalhesCompanhia() {
        const det = encontrarDetalheCompanhia();
        if (!det) return;
        const { ppmContent, hInfo, boxInfo, boxNotas, tableInfo, tituloInternoNaTabela, headingNome, editLink, descP } = det;
        const hostOrigBtn = boxInfo || tableInfo.parentNode || ppmContent;

        const modo = lerModoVisualModulo('companhia-lista');
        if (modo !== 'adaptada') {
            restaurarDetalheCompanhia();
            return;
        }

        injetarEstilos();

        if (hInfo && !tituloInternoNaTabela && !hInfo.querySelector('.pm-cr-h2-icon, .pm-cl-h2-icon')) {
            const ic = document.createElement('span');
            ic.className = 'pm-cl-h2-icon pm-ba-ignore';
            ic.setAttribute('aria-hidden', 'true');
            ic.innerHTML = SVG_MAP.info.replace('width="11" height="11"', 'width="14" height="14"');
            hInfo.appendChild(ic);
        }

        if (lerVerOriginalLocal(STORAGE_KEY_DETAIL_ORIG)) {
            const heroExist = document.getElementById(HERO_ID);
            if (heroExist) heroExist.remove();
            const infoExist = document.getElementById(INFO_WRAP_ID);
            if (infoExist) infoExist.remove();
            document.querySelectorAll('.pm-cl-notes-box').forEach(el => el.classList.remove('pm-cl-notes-box'));
            document.querySelectorAll('.pm-cl-detail-orig-hidden').forEach(el => el.classList.remove('pm-cl-detail-orig-hidden'));

            if (!hostOrigBtn.querySelector(`.${ORIG_BTN_CLASS}.is-detail-outside`)) {
                const btnVoltar = document.createElement('button');
                btnVoltar.type = 'button';
                btnVoltar.className = `${ORIG_BTN_CLASS} is-outside is-detail-outside pm-ba-ignore`;
                btnVoltar.textContent = tUtils('Visual organizado', 'Organized view');
                btnVoltar.onclick = () => {
                    salvarVerOriginalLocal(false, STORAGE_KEY_DETAIL_ORIG);
                    renderizarDetalhesCompanhia();
                };
                if (tableInfo.parentNode === hostOrigBtn) {
                    tableInfo.insertAdjacentElement('afterend', btnVoltar);
                } else {
                    hostOrigBtn.appendChild(btnVoltar);
                }
            }
            return;
        }

        hostOrigBtn.querySelectorAll(`.${ORIG_BTN_CLASS}.is-detail-outside`).forEach(el => el.remove());

        const rows = [];
        let tipoCompanhia = '';
        Array.from(tableInfo.querySelectorAll('tr')).forEach(tr => {
            const cells = Array.from(tr.children).filter(c => c.tagName === 'TD' || c.tagName === 'TH');
            if (cells.length < 2) return;
            const rotulo = limparTexto(cells[0].textContent).replace(/:\s*$/, '');
            if (!rotulo) return;
            const valText = limparTexto(cells[1].textContent);
            const meta = identificarCampoDetalheCompanhia(rotulo);
            if (meta.key === 'tipo' && valText) tipoCompanhia = valText;
            rows.push({
                rotulo,
                valNode: cells[1].cloneNode(true),
                meta
            });
        });

        if (rows.length === 0) return;

        // 1. Card de topo com Nome + Tipo + Descrição + Editar
        if (headingNome) {
            let nomeTexto = '';
            const cloneH = headingNome.cloneNode(true);
            cloneH.querySelectorAll('a, img').forEach(n => n.remove());
            nomeTexto = limparTexto(cloneH.textContent);

            const descTexto = descP ? limparTexto(descP.textContent) : '';

            headingNome.classList.add('pm-cl-detail-orig-hidden');
            if (editLink && editLink !== headingNome && !headingNome.contains(editLink)) {
                editLink.classList.add('pm-cl-detail-orig-hidden');
            }
            if (descP) descP.classList.add('pm-cl-detail-orig-hidden');

            let hero = document.getElementById(HERO_ID);
            if (!hero) {
                hero = document.createElement('div');
                hero.id = HERO_ID;
                hero.className = 'pm-ba-ignore';
                if (headingNome.parentNode === ppmContent) {
                    ppmContent.insertBefore(hero, headingNome);
                } else {
                    const parentH = headingNome.parentNode;
                    if (parentH) parentH.insertBefore(hero, headingNome);
                }
            }
            hero.textContent = '';

            const top = document.createElement('div');
            top.className = 'pm-cl-hero-top';

            const left = document.createElement('div');
            left.className = 'pm-cl-hero-left';

            const ico = document.createElement('span');
            ico.className = 'pm-cl-hero-ico';
            ico.setAttribute('aria-hidden', 'true');
            ico.innerHTML = SVG_MAP.companhia;

            const titleWrap = document.createElement('div');
            titleWrap.className = 'pm-cl-hero-title-wrap';

            const nameSpan = document.createElement('span');
            nameSpan.className = 'pm-cl-hero-name';
            nameSpan.textContent = nomeTexto || limparTexto(headingNome.textContent);
            titleWrap.appendChild(nameSpan);

            if (tipoCompanhia) {
                const badge = document.createElement('span');
                badge.className = 'pm-cl-hero-badge';
                badge.textContent = tipoCompanhia;
                titleWrap.appendChild(badge);
            }

            left.appendChild(ico);
            left.appendChild(titleWrap);
            top.appendChild(left);

            if (editLink) {
                const btnEdit = document.createElement('a');
                btnEdit.className = 'pm-cl-hero-edit';
                btnEdit.href = editLink.getAttribute('href') || '#';
                const onclickAttr = editLink.getAttribute('onclick');
                if (onclickAttr) btnEdit.setAttribute('onclick', onclickAttr);
                btnEdit.title = editLink.getAttribute('title') || tUtils('Editar informações da companhia', 'Edit company information');
                btnEdit.innerHTML = `${SVG_MAP.lapis}<span>${tUtils('Editar', 'Edit')}</span>`;
                top.appendChild(btnEdit);
            }

            hero.appendChild(top);

            if (descTexto) {
                const descEl = document.createElement('div');
                descEl.className = 'pm-cl-hero-desc';
                descEl.textContent = descTexto;
                hero.appendChild(descEl);
            }
        }

        // 2. Notas dos administradores
        if (boxNotas) {
            boxNotas.classList.add('pm-cl-notes-box');
        }

        // 3. Card de Informação sobre a companhia em grid
        if (boxInfo) {
            Array.from(boxInfo.children).forEach(ch => {
                if (ch === hInfo || ch.id === INFO_WRAP_ID || ch.classList.contains(ORIG_BTN_CLASS)) return;
                ch.classList.add('pm-cl-detail-orig-hidden');
            });
        } else {
            tableInfo.classList.add('pm-cl-detail-orig-hidden');
        }

        let infoWrap = document.getElementById(INFO_WRAP_ID);
        if (!infoWrap) {
            infoWrap = document.createElement('div');
            infoWrap.id = INFO_WRAP_ID;
            if (boxInfo) {
                infoWrap.className = 'pm-ba-ignore';
                boxInfo.appendChild(infoWrap);
            } else if (tituloInternoNaTabela) {
                infoWrap.className = 'pm-ba-ignore is-card-box';
                tableInfo.insertAdjacentElement('beforebegin', infoWrap);
            } else {
                infoWrap.className = 'pm-ba-ignore is-standalone';
                hInfo.insertAdjacentElement('afterend', infoWrap);
            }
        }
        infoWrap.textContent = '';

        let infoContentTarget = infoWrap;
        if (tituloInternoNaTabela && !boxInfo) {
            const secHead = document.createElement('div');
            secHead.className = 'pm-cl-section-head';
            secHead.innerHTML = `<span>${tUtils('Informação sobre a companhia', 'Company information')}</span>${SVG_MAP.info.replace('width="11" height="11"', 'width="14" height="14"')}`;
            infoWrap.appendChild(secHead);

            const inner = document.createElement('div');
            inner.className = 'pm-cl-info-inner';
            infoWrap.appendChild(inner);
            infoContentTarget = inner;
        }

        const grid = document.createElement('div');
        grid.className = 'pm-cl-info-grid';

        rows.forEach(({ rotulo, valNode, meta }) => {
            const card = document.createElement('div');
            card.className = 'pm-cl-info-card';

            const ico = document.createElement('span');
            ico.className = meta.tone ? `pm-cl-info-ico ${meta.tone}` : 'pm-cl-info-ico';
            ico.setAttribute('aria-hidden', 'true');
            ico.innerHTML = meta.svg;

            const body = document.createElement('div');
            body.className = 'pm-cl-info-body';

            const lbl = document.createElement('div');
            lbl.className = 'pm-cl-info-lbl';
            lbl.textContent = rotulo;

            const val = document.createElement('div');
            val.className = 'pm-cl-info-val';
            while (valNode.firstChild) val.appendChild(valNode.firstChild);

            body.appendChild(lbl);
            body.appendChild(val);
            card.appendChild(ico);
            card.appendChild(body);
            grid.appendChild(card);
        });

        infoContentTarget.appendChild(grid);

        const footer = document.createElement('div');
        footer.className = 'pm-cl-info-footer';
        const btnOrig = document.createElement('button');
        btnOrig.type = 'button';
        btnOrig.className = ORIG_BTN_CLASS;
        btnOrig.textContent = tUtils('Ver original', 'View original');
        btnOrig.onclick = () => {
            salvarVerOriginalLocal(true, STORAGE_KEY_DETAIL_ORIG);
            renderizarDetalhesCompanhia();
        };
        footer.appendChild(btnOrig);
        infoContentTarget.appendChild(footer);
    }

    function restaurarOriginal() {
        const wrap = document.getElementById(WRAP_ID);
        if (wrap) wrap.remove();
        document.querySelectorAll(`.${ORIG_BTN_CLASS}`).forEach(el => el.remove());
        document.querySelectorAll('.pm-cl-orig-hidden').forEach(el => el.classList.remove('pm-cl-orig-hidden'));
        restaurarDetalheCompanhia();
    }

    function renderizar() {
        const sec = encontrarSecaoSelecioneCompanhia();
        if (!sec) return;
        const { host, table, heading, introP, headers } = sec;

        const modo = lerModoVisualModulo('companhia-lista');
        if (modo !== 'adaptada') {
            restaurarOriginal();
            return;
        }

        injetarEstilos();

        if (lerVerOriginalLocal()) {
            const wrapExist = document.getElementById(WRAP_ID);
            if (wrapExist) wrapExist.remove();
            document.querySelectorAll('.pm-cl-orig-hidden').forEach(el => el.classList.remove('pm-cl-orig-hidden'));

            if (!host.querySelector(`.${ORIG_BTN_CLASS}.is-outside`)) {
                const btnVoltar = document.createElement('button');
                btnVoltar.type = 'button';
                btnVoltar.className = `${ORIG_BTN_CLASS} is-outside pm-ba-ignore`;
                btnVoltar.textContent = tUtils('Visual organizado', 'Organized view');
                btnVoltar.onclick = () => {
                    salvarVerOriginalLocal(false);
                    renderizar();
                };
                if (table.parentNode === host) {
                    table.insertAdjacentElement('afterend', btnVoltar);
                } else {
                    host.appendChild(btnVoltar);
                }
            }
            return;
        }

        host.querySelectorAll(`.${ORIG_BTN_CLASS}.is-outside`).forEach(el => el.remove());

        const empresas = extrairDadosTabela(table, headers);
        if (empresas.length === 0) return;

        const tituloTexto = heading ? limparTexto(heading.textContent) : tUtils('Selecione a companhia', 'Select a company');
        const subtituloTexto = introP ? limparTexto(introP.textContent) : '';

        if (heading) heading.classList.add('pm-cl-orig-hidden');
        if (introP) introP.classList.add('pm-cl-orig-hidden');
        table.classList.add('pm-cl-orig-hidden');

        let wrap = document.getElementById(WRAP_ID);
        if (!wrap) {
            wrap = document.createElement('div');
            wrap.id = WRAP_ID;
            wrap.className = 'pm-ba-ignore';
            const ancora = heading || introP || table;
            if (ancora && ancora.parentNode === host) {
                host.insertBefore(wrap, ancora);
            } else {
                host.appendChild(wrap);
            }
        }
        wrap.textContent = '';

        const head = document.createElement('div');
        head.className = 'pm-cl-head';

        const headLeft = document.createElement('div');
        headLeft.className = 'pm-cl-head-left';
        const titleRow = document.createElement('div');
        titleRow.className = 'pm-cl-title-row';
        titleRow.innerHTML = SVG_MAP.companhia;
        const titleSpan = document.createElement('span');
        titleSpan.textContent = tituloTexto;
        titleRow.appendChild(titleSpan);
        headLeft.appendChild(titleRow);

        if (subtituloTexto) {
            const sub = document.createElement('div');
            sub.className = 'pm-cl-subtitle';
            sub.textContent = subtituloTexto;
            headLeft.appendChild(sub);
        }

        const headRight = document.createElement('div');
        headRight.className = 'pm-cl-head-right';

        const count = document.createElement('span');
        count.className = 'pm-cl-count';
        count.textContent = empresas.length === 1
            ? fmtUtils('{n} companhia', '{n} company', { n: empresas.length })
            : fmtUtils('{n} companhias', '{n} companies', { n: empresas.length });
        headRight.appendChild(count);

        let termoBusca = '';
        if (empresas.length >= 6) {
            const input = document.createElement('input');
            input.type = 'search';
            input.className = 'pm-cl-search';
            input.placeholder = tUtils('Filtrar companhia...', 'Filter company...');
            input.addEventListener('input', () => {
                termoBusca = limparTexto(input.value).toLowerCase();
                desenharCards();
            });
            headRight.appendChild(input);
        }

        head.appendChild(headLeft);
        head.appendChild(headRight);
        wrap.appendChild(head);

        const grid = document.createElement('div');
        grid.className = 'pm-cl-grid';
        wrap.appendChild(grid);

        function desenharCards() {
            grid.textContent = '';
            const filtradas = termoBusca
                ? empresas.filter(e => e.nome.toLowerCase().includes(termoBusca) ||
                    e.extras.some(ex => ex.valText.toLowerCase().includes(termoBusca)))
                : empresas;

            if (filtradas.length === 0) {
                const empty = document.createElement('div');
                empty.className = 'pm-cl-empty';
                empty.textContent = tUtils('Nenhuma companhia encontrada para esse filtro.', 'No companies found for this filter.');
                grid.appendChild(empty);
                return;
            }

            filtradas.forEach(emp => {
                const card = document.createElement('div');
                card.className = 'pm-cl-card';

                const top = document.createElement('div');
                top.className = 'pm-cl-card-top';

                const main = document.createElement('div');
                main.className = 'pm-cl-card-main';

                const ico = document.createElement('span');
                ico.className = 'pm-cl-ico';
                ico.setAttribute('aria-hidden', 'true');
                ico.innerHTML = SVG_MAP.companhia;

                const nameEl = document.createElement('div');
                nameEl.className = 'pm-cl-name';
                let linkCia = null;
                if (emp.href) {
                    linkCia = document.createElement('a');
                    linkCia.href = emp.href;
                    if (emp.onclickAttr) linkCia.setAttribute('onclick', emp.onclickAttr);
                    if (emp.targetAttr) linkCia.setAttribute('target', emp.targetAttr);
                    linkCia.textContent = emp.nome;
                    nameEl.appendChild(linkCia);
                } else {
                    nameEl.textContent = emp.nome;
                }

                main.appendChild(ico);
                main.appendChild(nameEl);
                top.appendChild(main);

                if (linkCia) {
                    const arrow = document.createElement('span');
                    arrow.className = 'pm-cl-arrow';
                    arrow.setAttribute('aria-hidden', 'true');
                    arrow.innerHTML = SVG_MAP.seta;
                    top.appendChild(arrow);

                    card.addEventListener('click', (e) => {
                        if (e.target && e.target.closest('a')) return;
                        linkCia.click();
                    });
                } else {
                    card.style.cursor = 'default';
                }

                card.appendChild(top);

                if (emp.extras.length > 0) {
                    const meta = document.createElement('div');
                    meta.className = 'pm-cl-meta';

                    emp.extras.forEach(ex => {
                        const pill = document.createElement('span');
                        pill.className = 'pm-cl-pill';

                        const iconHtml = ex.tipo === 'cidade'
                            ? SVG_MAP.cidade
                            : (ex.tipo === 'reuniao' ? SVG_MAP.calendario : SVG_MAP.info);
                        pill.innerHTML = iconHtml;

                        if (ex.rotulo) {
                            const lbl = document.createElement('span');
                            lbl.className = 'pm-cl-pill-lbl';
                            lbl.textContent = `${ex.rotulo}:`;
                            pill.appendChild(lbl);
                        }

                        const valSpan = document.createElement('span');
                        valSpan.className = 'pm-cl-pill-val';
                        const valClone = ex.valNode.cloneNode(true);
                        while (valClone.firstChild) valSpan.appendChild(valClone.firstChild);
                        pill.appendChild(valSpan);

                        meta.appendChild(pill);
                    });

                    card.appendChild(meta);
                }

                grid.appendChild(card);
            });
        }

        desenharCards();

        const footer = document.createElement('div');
        footer.className = 'pm-cl-footer';
        const btnOrig = document.createElement('button');
        btnOrig.type = 'button';
        btnOrig.className = ORIG_BTN_CLASS;
        btnOrig.textContent = tUtils('Ver original', 'View original');
        btnOrig.onclick = () => {
            salvarVerOriginalLocal(true);
            renderizar();
        };
        footer.appendChild(btnOrig);
        wrap.appendChild(footer);
    }

    function aplicarTudo() {
        const modo = lerModoVisualModulo('companhia-lista');
        if (modo !== 'adaptada') {
            restaurarOriginal();
            return;
        }
        renderizar();
        renderizarDetalhesCompanhia();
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
