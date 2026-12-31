import { lerModoVisualModulo } from '../core/storage.js';
import { tUtils, fmtUtils, ehIngles } from '../core/i18n.js';
import { ModuloRoupasTatuagens } from './roupas-tatuagens.js';

// =========================================================================
// MÓDULO ISOLADO 14: Corpo & Saúde (/Character/Health)
// Ativo no visual "Adaptada": aprimora Atributos, Humor, Saúde,
// Doenças, Vícios, Cirurgias, Tatuagens e Imunidades & Vacinas sem
// requisições extras.
// =========================================================================
export const ModuloCorpoSaude = (() => {
    const STYLE_ID = 'pm-cs-styles';
    const H2_ICON_CLASS = 'pm-cs-h2-icon';
    const WRAP_CLASS = 'pm-cs-wrap';
    const ORIG_BAR_ID = 'pm-cs-orig-bar';
    const STORAGE_KEY_LOCAL_ORIG = 'pm_utils_cs_ver_original_v1';

    const REGEX_ROTA_SAUDE = /\/World\/Popmundo\.aspx\/Character\/(?:Health|Body|Physical)(?:\/\d+)?\/?$/i;

    const SVG_MAP = {
        atributos: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/></svg>',
        humor: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/></svg>',
        saude: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>',
        doencas: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z"/></svg>',
        vicios: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z"/><path d="m8.5 8.5 7 7"/></svg>',
        cirurgias: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 2a2 2 0 0 0-2 2v5H4a2 2 0 0 0-2 2v2c0 1.1.9 2 2 2h5v5c0 1.1.9 2 2 2h2a2 2 0 0 0 2-2v-5h5a2 2 0 0 0 2-2v-2a2 2 0 0 0-2-2h-5V4a2 2 0 0 0-2-2h-2z"/></svg>',
        tatuagens: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19l7-7 3 3-7 7-3-3z"/><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/><path d="M2 2l7.586 7.586"/><circle cx="11" cy="11" r="2"/></svg>',
        imunidades: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>',
        check: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>',
        alerta: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>'
    };

    let caixasCache = null;

    function limparTexto(str) {
        return String(str || '').replace(/\s+/g, ' ').trim();
    }

    function identificarTipoCaixa(h2Texto) {
        const t = limparTexto(h2Texto);
        if (/^(?:atributos|attributes)$/i.test(t)) return 'atributos';
        if (/^(?:humor|mood)$/i.test(t)) return 'humor';
        if (/^(?:sa[úu]de|health)$/i.test(t)) return 'saude';
        if (/^(?:doen[çc]as\s*&\s*condi[çc][õo]es\s+especiais|diseases\s*&\s*special\s+conditions)$/i.test(t)) return 'doencas';
        if (/^(?:v[íi]cios|addictions)$/i.test(t)) return 'vicios';
        if (/^(?:cirurgias|surgeries)$/i.test(t)) return 'cirurgias';
        if (/^(?:tatuagens|tattoos)$/i.test(t)) return 'tatuagens';
        if (/^(?:imunidades\s*&\s*vacinas|immunities\s*&\s*vaccines)$/i.test(t)) return 'imunidades';
        return '';
    }

    function encontrarCaixasSaude() {
        const ppmContent = document.getElementById('ppm-content');
        if (!ppmContent) return [];
        const boxes = Array.from(ppmContent.querySelectorAll('.box')).filter(b => !b.classList.contains('pm-ba-ignore'));
        const encontradas = [];
        for (const box of boxes) {
            const h2 = box.querySelector(':scope > h2, h2');
            if (!h2) continue;
            const tipo = identificarTipoCaixa(h2.textContent);
            if (!tipo) continue;
            encontradas.push({ box, h2, tipo });
        }
        return encontradas;
    }

    function estaNaPaginaCorpoSaude() {
        const path = window.location.pathname || '';
        const caixas = encontrarCaixasSaude();
        if (REGEX_ROTA_SAUDE.test(path)) return caixas.length > 0;
        const tipos = new Set(caixas.map(c => c.tipo));
        return tipos.has('doencas') || tipos.has('imunidades') || (tipos.has('atributos') && tipos.has('humor') && tipos.has('saude'));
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
            .${WRAP_CLASS} .pm-cs-topbar {
                display: flex;
                align-items: center;
                justify-content: space-between;
                flex-wrap: wrap;
                gap: 6px;
                margin-bottom: 8px;
            }
            .${WRAP_CLASS} .pm-cs-pills {
                display: flex;
                align-items: center;
                flex-wrap: wrap;
                gap: 5px;
            }
            .${WRAP_CLASS} .pm-cs-pill {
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
            .${WRAP_CLASS} .pm-cs-pill.is-ok {
                background: #eef3f0;
                border-color: #cbd8cf;
                color: #365743;
            }
            .${WRAP_CLASS} .pm-cs-pill.is-warn {
                background: #f5f2eb;
                border-color: #dcd3be;
                color: #6b5324;
            }
            .${WRAP_CLASS} .pm-cs-pill.is-btn {
                cursor: pointer;
                transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease;
            }
            .${WRAP_CLASS} .pm-cs-pill.is-btn:hover {
                background: #e4eaef;
                border-color: #b4c0ca;
            }
            .${WRAP_CLASS} .pm-cs-pill.is-btn.is-active {
                background: #5e7482;
                border-color: #506470;
                color: #ffffff;
            }
            .${WRAP_CLASS} .pm-cs-search {
                height: 23px;
                width: 175px;
                max-width: 100%;
                padding: 0 8px;
                border: 1px solid #c5cdd2;
                border-radius: 5px;
                background: #ffffff;
                color: #1e293b;
                font-size: 10.5px;
                outline: none;
            }
            .${WRAP_CLASS} .pm-cs-search:focus {
                border-color: #64748b;
            }

            /* Atributos */
            .${WRAP_CLASS} .pm-cs-attr-grid {
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 7px;
            }
            @media (max-width: 540px) {
                .${WRAP_CLASS} .pm-cs-attr-grid {
                    grid-template-columns: 1fr;
                }
            }
            .${WRAP_CLASS} .pm-cs-attr-card {
                padding: 6px 9px;
                background: #f7f8f9;
                border: 1px solid #c5cdd2;
                border-radius: 7px;
                box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
                display: flex;
                flex-direction: column;
                gap: 5px;
            }
            .${WRAP_CLASS} .pm-cs-attr-head {
                display: flex;
                align-items: baseline;
                justify-content: space-between;
                gap: 6px;
            }
            .${WRAP_CLASS} .pm-cs-attr-name {
                font-size: 10.5px;
                font-weight: 700;
                color: #1e293b;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            .${WRAP_CLASS} .pm-cs-attr-name a {
                color: #2c5d83;
                text-decoration: none;
            }
            .${WRAP_CLASS} .pm-cs-attr-name a:hover {
                text-decoration: underline;
            }
            .${WRAP_CLASS} .pm-cs-attr-lvl {
                font-size: 10px;
                font-weight: 600;
                color: #475569;
                text-align: right;
                white-space: nowrap;
                flex-shrink: 0;
            }
            .${WRAP_CLASS} .pm-cs-attr-lvl a {
                color: #2c5d83;
                text-decoration: none;
            }
            .${WRAP_CLASS} .pm-cs-attr-lvl a:hover {
                text-decoration: underline;
            }
            .${WRAP_CLASS} .pm-cs-track {
                width: 100%;
                height: 4px;
                border-radius: 999px;
                background: #e4e8ec;
                overflow: hidden;
            }
            .${WRAP_CLASS} .pm-cs-track.is-tall {
                height: 6px;
            }
            .${WRAP_CLASS} .pm-cs-fill {
                height: 100%;
                border-radius: 999px;
                transition: width 0.25s ease;
            }
            .${WRAP_CLASS} .pm-cs-attr-card .pm-cs-fill.tier-full {
                background: linear-gradient(90deg, #5e7482 0%, #7a91a0 100%);
            }
            .${WRAP_CLASS} .pm-cs-attr-card .pm-cs-fill.tier-high {
                background: linear-gradient(90deg, #6b8878 0%, #84a292 100%);
            }
            .${WRAP_CLASS} .pm-cs-attr-card .pm-cs-fill.tier-med {
                background: linear-gradient(90deg, #8c96a3 0%, #a5afbc 100%);
            }
            .${WRAP_CLASS} .pm-cs-attr-card .pm-cs-fill.tier-low {
                background: linear-gradient(90deg, #a67f7f 0%, #be9898 100%);
            }
            .${WRAP_CLASS} .pm-cs-fill.tier-full {
                background: linear-gradient(90deg, #c99d1c 0%, #dec04f 100%);
            }
            .${WRAP_CLASS} .pm-cs-fill.tier-high {
                background: linear-gradient(90deg, #2d8a56 0%, #4ba874 100%);
            }
            .${WRAP_CLASS} .pm-cs-fill.tier-med {
                background: linear-gradient(90deg, #c27d2c 0%, #d89b4e 100%);
            }
            .${WRAP_CLASS} .pm-cs-fill.tier-low {
                background: linear-gradient(90deg, #b84a4a 0%, #d16b6b 100%);
            }

            /* Humor & Saúde */
            .${WRAP_CLASS} .pm-cs-meter-card {
                display: flex;
                align-items: center;
                gap: 9px;
                padding: 8px 10px;
                background: #f7f8f9;
                border: 1px solid #c5cdd2;
                border-radius: 7px;
                box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
            }
            .${WRAP_CLASS} .pm-cs-meter-badge {
                width: 24px;
                height: 24px;
                border-radius: 6px;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                flex-shrink: 0;
            }
            .${WRAP_CLASS} .pm-cs-meter-badge.mood {
                background: #e0f2fe;
                color: #0284c7;
                border: 1px solid #bae6fd;
            }
            .${WRAP_CLASS} .pm-cs-meter-badge.health {
                background: #ffe4e6;
                color: #e11d48;
                border: 1px solid #fecdd3;
            }
            .${WRAP_CLASS} .pm-cs-meter-card .pm-cs-track {
                flex: 1;
                min-width: 0;
            }
            .${WRAP_CLASS} .pm-cs-meter-pct {
                font-size: 11.5px;
                font-weight: 700;
                color: #0f172a;
                min-width: 42px;
                white-space: nowrap;
                flex-shrink: 0;
                text-align: right;
                font-variant-numeric: tabular-nums;
            }

            /* Doenças, Vícios & Cirurgias */
            .${WRAP_CLASS} .pm-cs-status-card {
                display: flex;
                align-items: flex-start;
                gap: 9px;
                padding: 8px 10px;
                background: #f7f8f9;
                border: 1px solid #c5cdd2;
                border-radius: 7px;
                box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
            }
            .${WRAP_CLASS} .pm-cs-status-card.is-ok {
                background: #f7f8f9;
                border-color: #c5cdd2;
            }
            .${WRAP_CLASS} .pm-cs-status-card.is-alert {
                background: #faf8f4;
                border-color: #ded2b8;
            }
            .${WRAP_CLASS} .pm-cs-status-ico {
                width: 22px;
                height: 22px;
                border-radius: 6px;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                flex-shrink: 0;
                margin-top: 1px;
            }
            .${WRAP_CLASS} .pm-cs-status-ico.is-ok {
                background: #eaf1ec;
                color: #3f694f;
                border: 1px solid #cbd9d0;
            }
            .${WRAP_CLASS} .pm-cs-status-ico.is-alert {
                background: #f5efe0;
                color: #8a6421;
                border: 1px solid #e0d3b3;
            }
            .${WRAP_CLASS} .pm-cs-status-body {
                flex: 1;
                min-width: 0;
                font-size: 11px;
                line-height: 1.4;
                color: #1e293b;
            }
            .${WRAP_CLASS} .pm-cs-details {
                margin-top: 6px;
                font-size: 10px;
                color: #64748b;
            }
            .${WRAP_CLASS} .pm-cs-details summary {
                cursor: pointer;
                font-weight: 600;
                color: #475569;
                user-select: none;
                outline: none;
            }
            .${WRAP_CLASS} .pm-cs-details summary:hover {
                color: #1e293b;
            }
            .${WRAP_CLASS} .pm-cs-details-text {
                margin-top: 4px;
                padding: 6px 8px;
                border-radius: 5px;
                background: #f1f4f6;
                border: 1px solid #dce2e7;
                color: #475569;
                line-height: 1.42;
            }

            /* Tatuagens (usa mapa corporal compartilhado .pm-rt-map-host) */
            .${WRAP_CLASS} .pm-cs-tat-map-box {
                background: #f7f8f9;
                border: 1px solid #c5cdd2;
                border-radius: 7px;
                padding: 8px 10px;
                box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
            }

            /* Imunidades & Vacinas */
            .${WRAP_CLASS} .pm-cs-imm-grid {
                display: grid;
                grid-template-columns: repeat(auto-fill, minmax(185px, 1fr));
                gap: 5px;
            }
            .${WRAP_CLASS} .pm-cs-imm-chip {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 6px;
                padding: 5px 8px;
                background: #f7f8f9;
                border: 1px solid #c5cdd2;
                border-radius: 6px;
                font-size: 10.5px;
                min-width: 0;
            }
            .${WRAP_CLASS} .pm-cs-imm-name {
                font-weight: 600;
                color: #1e293b;
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
            }
            .${WRAP_CLASS} .pm-cs-imm-tag {
                padding: 1px 5px;
                border-radius: 4px;
                background: #e9eef2;
                border: 1px solid #cfd6dc;
                color: #475569;
                font-size: 9.5px;
                font-weight: 600;
                white-space: nowrap;
                flex-shrink: 0;
            }

            .${WRAP_CLASS} .pm-cs-mode-row {
                display: flex;
                justify-content: flex-end;
                margin-top: 8px;
            }
            .${WRAP_CLASS} .pm-cs-mini-btn {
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
            .${WRAP_CLASS} .pm-cs-mini-btn:hover {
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
        if (existente && existente.dataset.pmCsIcon === tipo) return;
        if (existente) existente.remove();
        const span = document.createElement('span');
        span.className = H2_ICON_CLASS;
        span.dataset.pmCsIcon = tipo;
        span.setAttribute('aria-hidden', 'true');
        span.innerHTML = SVG_MAP[tipo];
        h2.appendChild(span);
    }

    function ocultarFilhosOriginais(box, h2) {
        Array.from(box.children).forEach(ch => {
            if (ch === h2 || ch.classList.contains(WRAP_CLASS)) return;
            if (ch.dataset.pmCsHidden !== '1') {
                ch.dataset.pmCsHidden = '1';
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

    function criarBotaoVerOriginal() {
        const row = document.createElement('div');
        row.className = 'pm-cs-mode-row';
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pm-cs-mini-btn';
        btn.textContent = tUtils('Ver original', 'View original');
        btn.onclick = () => {
            salvarVerOriginalLocal(true);
            restaurarComBotaoAdaptado();
        };
        row.appendChild(btn);
        return row;
    }

    function criarDetailsExplicativo(texto, tituloResumo = tUtils('Sobre esta seção', 'About this section')) {
        if (!texto) return null;
        const details = document.createElement('details');
        details.className = 'pm-cs-details';
        const summary = document.createElement('summary');
        summary.textContent = tituloResumo;
        const body = document.createElement('div');
        body.className = 'pm-cs-details-text';
        body.textContent = texto;
        details.appendChild(summary);
        details.appendChild(body);
        return details;
    }

    function classeTierPorcentagem(pct) {
        if (pct >= 95) return 'tier-full';
        if (pct >= 65) return 'tier-high';
        if (pct >= 35) return 'tier-med';
        return 'tier-low';
    }

    function classeTierAtributo(nivel) {
        if (nivel >= 20) return 'tier-full';
        if (nivel >= 14) return 'tier-high';
        if (nivel >= 8) return 'tier-med';
        return 'tier-low';
    }

    function construirAtributos(box, h2, comBotaoOrig) {
        ocultarFilhosOriginais(box, h2);
        const wrap = criarWrap(box);
        wrap.textContent = '';

        const filhos = Array.from(box.children).filter(ch => ch !== h2 && ch !== wrap);
        const table = box.querySelector('table');
        const introP = filhos.find(ch => ch.tagName === 'P' && !ch.querySelector('table'));
        const textoExplicativo = introP ? limparTexto(introP.textContent) : '';

        if (!table) {
            if (textoExplicativo) {
                const d = document.createElement('div');
                d.textContent = textoExplicativo;
                wrap.appendChild(d);
            }
            if (comBotaoOrig) wrap.appendChild(criarBotaoVerOriginal());
            return;
        }

        const linhas = Array.from(table.querySelectorAll('tr')).filter(tr => !tr.querySelector('th') && tr.querySelectorAll('td').length >= 2);
        const itens = linhas.map(tr => {
            const tds = Array.from(tr.querySelectorAll('td'));
            const lvlTxt = limparTexto(tds[1].textContent);
            const mNum = lvlTxt.match(/\((\d+)\)/);
            const nivel = mNum ? parseInt(mNum[1], 10) : null;
            return {
                tdNome: tds[0].cloneNode(true),
                tdNivel: tds[1].cloneNode(true),
                nivel
            };
        });

        const soma = itens.reduce((acc, it) => acc + (Number.isInteger(it.nivel) ? it.nivel : 0), 0);
        const qtdComNivel = itens.filter(it => Number.isInteger(it.nivel)).length;

        const topbar = document.createElement('div');
        topbar.className = 'pm-cs-topbar';
        const pills = document.createElement('div');
        pills.className = 'pm-cs-pills';

        const pillQtd = document.createElement('span');
        pillQtd.className = 'pm-cs-pill';
        pillQtd.textContent = fmtUtils('{n} atributos', '{n} attributes', { n: itens.length });
        pills.appendChild(pillQtd);

        if (qtdComNivel > 0) {
            const mediaRaw = (soma / qtdComNivel).toFixed(1);
            const media = ehIngles() ? mediaRaw : mediaRaw.replace('.', ',');
            const pillMedia = document.createElement('span');
            pillMedia.className = 'pm-cs-pill';
            pillMedia.textContent = fmtUtils('Média: {val}', 'Average: {val}', { val: media });
            pills.appendChild(pillMedia);
        }
        topbar.appendChild(pills);
        wrap.appendChild(topbar);

        const grid = document.createElement('div');
        grid.className = 'pm-cs-attr-grid';

        itens.forEach(it => {
            const card = document.createElement('div');
            card.className = 'pm-cs-attr-card';

            const head = document.createElement('div');
            head.className = 'pm-cs-attr-head';

            const nomeEl = document.createElement('div');
            nomeEl.className = 'pm-cs-attr-name';
            while (it.tdNome.firstChild) nomeEl.appendChild(it.tdNome.firstChild);

            const lvlEl = document.createElement('div');
            lvlEl.className = 'pm-cs-attr-lvl';
            while (it.tdNivel.firstChild) lvlEl.appendChild(it.tdNivel.firstChild);

            head.appendChild(nomeEl);
            head.appendChild(lvlEl);
            card.appendChild(head);

            if (Number.isInteger(it.nivel)) {
                const pct = Math.max(6, Math.min(100, Math.round((it.nivel / 26) * 100)));
                const track = document.createElement('div');
                track.className = 'pm-cs-track';
                const fill = document.createElement('div');
                fill.className = `pm-cs-fill ${classeTierAtributo(it.nivel)}`;
                fill.style.width = `${pct}%`;
                track.appendChild(fill);
                card.appendChild(track);
            }

            grid.appendChild(card);
        });

        wrap.appendChild(grid);

        const det = criarDetailsExplicativo(textoExplicativo, 'Sobre os atributos');
        if (det) wrap.appendChild(det);
        if (comBotaoOrig) wrap.appendChild(criarBotaoVerOriginal());
    }

    function construirMedidorHumorOuSaude(box, h2, tipo, comBotaoOrig) {
        ocultarFilhosOriginais(box, h2);
        const wrap = criarWrap(box);
        wrap.textContent = '';

        const filhos = Array.from(box.children).filter(ch => ch !== h2 && ch !== wrap);
        const progressEl = box.querySelector('div[class*="rogressBar"]');
        let pct = null;

        if (progressEl) {
            const m = limparTexto(progressEl.textContent).match(/(\d{1,3})\s*%/);
            if (m) pct = parseInt(m[1], 10);
        }
        if (pct === null) {
            const mTxt = limparTexto(box.textContent).match(/(\d{1,3})\s*%/);
            if (mTxt) pct = parseInt(mTxt[1], 10);
        }
        pct = pct !== null ? Math.max(0, Math.min(100, pct)) : 0;

        const textos = [];
        filhos.forEach(ch => {
            if (progressEl && (ch === progressEl || ch.contains(progressEl))) return;
            const txt = limparTexto(ch.textContent);
            if (!txt || /^(?:n[íi]vel\s+atual|current\s+level)\s*:?$/i.test(txt)) return;
            textos.push(txt);
        });

        const card = document.createElement('div');
        card.className = 'pm-cs-meter-card';

        const badge = document.createElement('span');
        badge.className = `pm-cs-meter-badge ${tipo === 'humor' ? 'mood' : 'health'}`;
        badge.innerHTML = SVG_MAP[tipo];

        const track = document.createElement('div');
        track.className = 'pm-cs-track is-tall';
        const fill = document.createElement('div');
        fill.className = `pm-cs-fill ${classeTierPorcentagem(pct)}`;
        fill.style.width = `${pct}%`;
        track.appendChild(fill);

        const pctSpan = document.createElement('span');
        pctSpan.className = 'pm-cs-meter-pct';
        pctSpan.textContent = `${pct}%`;

        card.appendChild(badge);
        card.appendChild(track);
        card.appendChild(pctSpan);
        wrap.appendChild(card);

        if (textos.length > 0) {
            const det = criarDetailsExplicativo(textos.join(' '), tipo === 'humor' ? tUtils('Sobre o humor', 'About mood') : tUtils('Sobre a saúde', 'About health'));
            if (det) wrap.appendChild(det);
        }
        if (comBotaoOrig) wrap.appendChild(criarBotaoVerOriginal());
    }

    function construirSecaoMedica(box, h2, tipo, comBotaoOrig) {
        ocultarFilhosOriginais(box, h2);
        const wrap = criarWrap(box);
        wrap.textContent = '';

        const filhos = Array.from(box.children).filter(ch => ch !== h2 && ch !== wrap);
        const regexExplicacao = /^(?:existem\s+diversas\s+doen[çc]as|as\s+pessoas\s+viciam|algumas\s+cirurgias|there\s+are\s+several\s+diseases|people\s+get\s+addicted|some\s+surgeries)/i;
        const regexVazio = /n[ãa]o\s+tem\s+nenhum|n[ãa]o\s+mostram\s+nenhum|has\s+no\s+|does\s+not\s+have|no\s+surger|no\s+addict|no\s+disease|none\s+recorded/i;

        const statusNodes = [];
        const explicacoes = [];
        let temTabelaOuLista = Boolean(box.querySelector('table, ul, ol'));

        filhos.forEach(ch => {
            const txt = limparTexto(ch.textContent);
            if (!txt && !ch.querySelector('table, ul, ol')) return;
            if (!ch.querySelector('table, ul, ol') && regexExplicacao.test(txt)) {
                explicacoes.push(txt);
            } else {
                const clone = ch.cloneNode(true);
                clone.style.removeProperty('display');
                delete clone.dataset.pmCsHidden;
                statusNodes.push(clone);
            }
        });

        const textoStatus = limparTexto(statusNodes.map(n => n.textContent).join(' '));
        const ehLimpo = !temTabelaOuLista && (!textoStatus || regexVazio.test(textoStatus));

        const card = document.createElement('div');
        card.className = `pm-cs-status-card ${ehLimpo ? 'is-ok' : 'is-alert'}`;

        const ico = document.createElement('span');
        ico.className = `pm-cs-status-ico ${ehLimpo ? 'is-ok' : 'is-alert'}`;
        ico.innerHTML = ehLimpo ? SVG_MAP.check : SVG_MAP.alerta;

        const body = document.createElement('div');
        body.className = 'pm-cs-status-body';
        if (statusNodes.length > 0) {
            statusNodes.forEach(n => {
                if (n.tagName === 'P') n.style.margin = '0 0 4px 0';
                body.appendChild(n);
            });
            if (body.lastElementChild && body.lastElementChild.tagName === 'P') {
                body.lastElementChild.style.marginBottom = '0';
            }
        } else {
            body.textContent = tUtils('Nenhum registro.', 'No records.');
        }

        card.appendChild(ico);
        card.appendChild(body);
        wrap.appendChild(card);

        if (explicacoes.length > 0) {
            const titulosSobre = {
                doencas: tUtils('Sobre doenças e condições', 'About illnesses & conditions'),
                vicios: tUtils('Sobre vícios', 'About addictions'),
                cirurgias: tUtils('Sobre cirurgias', 'About surgeries')
            };
            const det = criarDetailsExplicativo(explicacoes.join(' '), titulosSobre[tipo] || tUtils('Detalhes', 'Details'));
            if (det) wrap.appendChild(det);
        }
        if (comBotaoOrig) wrap.appendChild(criarBotaoVerOriginal());
    }

    function construirTatuagens(box, h2, comBotaoOrig) {
        ocultarFilhosOriginais(box, h2);
        const wrap = criarWrap(box);
        wrap.textContent = '';

        const filhos = Array.from(box.children).filter(ch => ch !== h2 && ch !== wrap);
        const table = box.querySelector('table');
        const regexExpl = /^tatuagens\s+s[ãa]o\s+um\s+jeito|^tattoos\s+are\s+a\s+way/i;

        const ps = filhos.filter(ch => ch.tagName === 'P' && !ch.querySelector('table'));
        const explTexto = ps.filter(p => regexExpl.test(limparTexto(p.textContent))).map(p => limparTexto(p.textContent)).join(' ');
        const msgOutro = ps.filter(p => !regexExpl.test(limparTexto(p.textContent))).map(p => limparTexto(p.textContent)).filter(Boolean);

        if (!table) {
            const card = document.createElement('div');
            card.className = 'pm-cs-status-card';
            card.textContent = msgOutro.join(' ') || tUtils('Nenhuma tatuagem registrada.', 'No tattoos recorded.');
            wrap.appendChild(card);
            const det = criarDetailsExplicativo(explTexto, tUtils('Sobre tatuagens', 'About tattoos'));
            if (det) wrap.appendChild(det);
            if (comBotaoOrig) wrap.appendChild(criarBotaoVerOriginal());
            return;
        }

        const linhas = Array.from(table.querySelectorAll('tr')).filter(tr => !tr.querySelector('th') && tr.querySelectorAll('td').length >= 2);
        const topbar = document.createElement('div');
        topbar.className = 'pm-cs-topbar';
        const pills = document.createElement('div');
        pills.className = 'pm-cs-pills';
        const pillTotal = document.createElement('span');
        pillTotal.className = 'pm-cs-pill';
        pillTotal.textContent = linhas.length === 1
            ? fmtUtils('{n} tatuagem', '{n} tattoo', { n: linhas.length })
            : fmtUtils('{n} tatuagens', '{n} tattoos', { n: linhas.length });
        pills.appendChild(pillTotal);
        topbar.appendChild(pills);
        wrap.appendChild(topbar);

        const tattoosMap = new Map();
        linhas.forEach(tr => {
            const tds = Array.from(tr.querySelectorAll('td'));
            const localTxt = limparTexto(tds[0].textContent);
            const regiao = ModuloRoupasTatuagens.identificarRegiaoTatuagem(localTxt);
            const key = regiao ? regiao.key : `outro_${localTxt.toLowerCase()}`;
            const info = regiao
                ? ModuloRoupasTatuagens.obterInfoRegiao(regiao.key, localTxt || regiao.matchedLabel)
                : { key: 'cintura', label: localTxt || tUtils('Outro', 'Other'), side: 'right', back: false };

            const mapKey = regiao ? key : 'cintura';
            if (!tattoosMap.has(mapKey)) {
                tattoosMap.set(mapKey, {
                    key: info.key,
                    label: info.label,
                    side: info.side,
                    back: info.back,
                    artes: []
                });
            }

            tattoosMap.get(mapKey).artes.push({
                artNode: tds[1].cloneNode(true),
                qualNode: tds[2] ? tds[2].cloneNode(true) : null
            });
        });

        const mapBox = document.createElement('div');
        mapBox.className = 'pm-cs-tat-map-box pm-rt-map-host';
        wrap.appendChild(mapBox);
        ModuloRoupasTatuagens.montarMapaTatuagensEm(mapBox, Array.from(tattoosMap.values()));

        const det = criarDetailsExplicativo(explTexto, tUtils('Sobre tatuagens', 'About tattoos'));
        if (det) wrap.appendChild(det);
        if (comBotaoOrig) wrap.appendChild(criarBotaoVerOriginal());
    }

    function extrairListaImunidades(box, h2, wrap) {
        const itens = [];
        const adicionarPartes = (textoBruto) => {
            const normalizado = String(textoBruto || '').replace(/\r/g, '\n');
            normalizado
                .split(/\n+|(?<=\))\s+(?=[^\s(])/g)
                .map(s => limparTexto(s))
                .filter(Boolean)
                .forEach(item => itens.push(item));
        };

        const lis = Array.from(box.querySelectorAll('li')).filter(li => li.closest(`.${WRAP_CLASS}`) === null);
        if (lis.length > 0) {
            lis.forEach(li => adicionarPartes(li.textContent));
            return itens;
        }

        const trs = Array.from(box.querySelectorAll('table tr')).filter(tr => tr.closest(`.${WRAP_CLASS}`) === null && !tr.querySelector('th'));
        if (trs.length > 0) {
            trs.forEach(tr => {
                const tds = Array.from(tr.querySelectorAll('td'));
                if (tds.length > 1) {
                    tds.forEach(td => adicionarPartes(td.textContent));
                } else {
                    adicionarPartes(tr.textContent);
                }
            });
            if (itens.length > 0) return itens;
        }

        const tmpAll = document.createElement('div');
        Array.from(box.childNodes).forEach(node => {
            if (node === h2 || node === wrap) return;
            if (node.nodeType === 1 && node.classList && node.classList.contains(WRAP_CLASS)) return;
            tmpAll.appendChild(node.cloneNode(true));
        });

        String(tmpAll.innerHTML || '')
            .split(/<br\s*\/?>|<\/(?:p|div|li|tr|td|dt|dd|blockquote|pre)>/i)
            .forEach(parteHtml => {
                const tmp = document.createElement('div');
                tmp.innerHTML = parteHtml;
                adicionarPartes(tmp.textContent);
            });

        return itens;
    }

    function construirImunidades(box, h2, comBotaoOrig) {
        ocultarFilhosOriginais(box, h2);
        const wrap = criarWrap(box);
        wrap.textContent = '';

        const itensTexto = extrairListaImunidades(box, h2, wrap);

        const regexVazio = /n[ãa]o\s+tem\s+nenhum|nenhuma\s+imunidade|no\s+immunit|none/i;
        if (itensTexto.length === 0 || (itensTexto.length === 1 && regexVazio.test(itensTexto[0]))) {
            const card = document.createElement('div');
            card.className = 'pm-cs-status-card';
            card.textContent = itensTexto[0] || tUtils('Nenhuma imunidade registrada.', 'No immunities recorded.');
            wrap.appendChild(card);
            if (comBotaoOrig) wrap.appendChild(criarBotaoVerOriginal());
            return;
        }

        const parseItem = (txt) => {
            const m = txt.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
            return {
                txt,
                nome: m ? limparTexto(m[1]) : txt,
                lote: m ? limparTexto(m[2]) : ''
            };
        };

        const parsedItens = itensTexto.map(parseItem);
        const contagemPorDoenca = new Map();
        parsedItens.forEach(it => {
            contagemPorDoenca.set(it.nome, (contagemPorDoenca.get(it.nome) || 0) + 1);
        });

        const topbar = document.createElement('div');
        topbar.className = 'pm-cs-topbar';
        const pills = document.createElement('div');
        pills.className = 'pm-cs-pills';

        let filtroDoencaAtivo = '';
        let searchInput = null;
        const filterBtns = [];

        if (contagemPorDoenca.size > 1 || itensTexto.length >= 6) {
            const btnTodas = document.createElement('button');
            btnTodas.type = 'button';
            btnTodas.className = 'pm-cs-pill is-btn is-active';
            btnTodas.textContent = fmtUtils('Todas ({n})', 'All ({n})', { n: itensTexto.length });
            btnTodas.dataset.doenca = '';
            pills.appendChild(btnTodas);
            filterBtns.push(btnTodas);

            Array.from(contagemPorDoenca.entries()).forEach(([doenca, qtd]) => {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'pm-cs-pill is-btn';
                btn.textContent = `${doenca} (${qtd})`;
                btn.dataset.doenca = doenca;
                pills.appendChild(btn);
                filterBtns.push(btn);
            });
        } else {
            const pillTotal = document.createElement('span');
            pillTotal.className = 'pm-cs-pill is-ok';
            pillTotal.textContent = itensTexto.length === 1
                ? fmtUtils('{n} imunidade', '{n} immunity', { n: itensTexto.length })
                : fmtUtils('{n} imunidades', '{n} immunities', { n: itensTexto.length });
            pills.appendChild(pillTotal);
        }
        topbar.appendChild(pills);

        if (itensTexto.length >= 5) {
            searchInput = document.createElement('input');
            searchInput.type = 'text';
            searchInput.className = 'pm-cs-search';
            searchInput.placeholder = tUtils('Filtrar vacina/lote...', 'Filter vaccine/batch...');
            topbar.appendChild(searchInput);
        }
        wrap.appendChild(topbar);

        const grid = document.createElement('div');
        grid.className = 'pm-cs-imm-grid';

        const chipsUi = parsedItens.map(({ txt, nome, lote }) => {
            const chip = document.createElement('div');
            chip.className = 'pm-cs-imm-chip';
            chip.title = txt;

            const nameSpan = document.createElement('span');
            nameSpan.className = 'pm-cs-imm-name';
            nameSpan.textContent = nome;
            chip.appendChild(nameSpan);

            if (lote) {
                const tagSpan = document.createElement('span');
                tagSpan.className = 'pm-cs-imm-tag';
                tagSpan.textContent = lote;
                chip.appendChild(tagSpan);
            }

            grid.appendChild(chip);
            return { chip, nome, busca: txt.toLowerCase() };
        });

        wrap.appendChild(grid);

        const aplicarFiltrosImunidades = () => {
            const q = searchInput ? limparTexto(searchInput.value).toLowerCase() : '';
            chipsUi.forEach(item => {
                const okDoenca = !filtroDoencaAtivo || item.nome === filtroDoencaAtivo;
                const okTexto = !q || item.busca.includes(q);
                item.chip.style.display = okDoenca && okTexto ? '' : 'none';
            });
        };

        filterBtns.forEach(btn => {
            btn.onclick = () => {
                filtroDoencaAtivo = btn.dataset.doenca || '';
                filterBtns.forEach(b => b.classList.toggle('is-active', b === btn));
                aplicarFiltrosImunidades();
            };
        });

        if (searchInput) {
            searchInput.oninput = aplicarFiltrosImunidades;
        }

        if (comBotaoOrig) wrap.appendChild(criarBotaoVerOriginal());
    }

    function restaurarOriginal() {
        const bar = document.getElementById(ORIG_BAR_ID);
        if (bar) bar.remove();

        const caixas = caixasCache || encontrarCaixasSaude();
        caixas.forEach(({ box }) => {
            box.querySelectorAll(`:scope > .${WRAP_CLASS}`).forEach(w => w.remove());
            Array.from(box.children).forEach(ch => {
                if (ch.dataset && ch.dataset.pmCsHidden === '1') {
                    ch.style.removeProperty('display');
                    delete ch.dataset.pmCsHidden;
                }
            });
        });
    }

    function restaurarComBotaoAdaptado() {
        restaurarOriginal();
        if (lerModoVisualModulo('corpo-saude') !== 'adaptada') return;

        const caixas = caixasCache || encontrarCaixasSaude();
        if (caixas.length === 0) return;

        const primeira = caixas[0];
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
        if (!estaNaPaginaCorpoSaude()) return;
        injetarEstilos();
        const caixas = encontrarCaixasSaude();
        if (caixas.length === 0) return;
        caixasCache = caixas;

        caixas.forEach(({ h2, tipo }) => aplicarIconeH2(h2, tipo));

        if (lerVerOriginalLocal()) {
            restaurarComBotaoAdaptado();
            return;
        }

        const bar = document.getElementById(ORIG_BAR_ID);
        if (bar) bar.remove();

        const ultimaCaixa = caixas[caixas.length - 1];

        caixas.forEach(({ box, h2, tipo }) => {
            const comBotao = (box === ultimaCaixa.box);
            if (tipo === 'atributos') {
                construirAtributos(box, h2, comBotao);
            } else if (tipo === 'humor' || tipo === 'saude') {
                construirMedidorHumorOuSaude(box, h2, tipo, comBotao);
            } else if (tipo === 'doencas' || tipo === 'vicios' || tipo === 'cirurgias') {
                construirSecaoMedica(box, h2, tipo, comBotao);
            } else if (tipo === 'tatuagens') {
                construirTatuagens(box, h2, comBotao);
            } else if (tipo === 'imunidades') {
                construirImunidades(box, h2, comBotao);
            }
        });
    }

    function setModo(modo) {
        if (!estaNaPaginaCorpoSaude()) return;
        if (modo === 'adaptada') {
            aplicarVisualAdaptado();
        } else {
            restaurarOriginal();
        }
    }

    function init() {
        if (!document.body || !estaNaPaginaCorpoSaude()) return;
        if (window.__PM_CORPO_SAUDE_LOADED__) return;
        window.__PM_CORPO_SAUDE_LOADED__ = true;

        injetarEstilos();
        if (lerModoVisualModulo('corpo-saude') === 'adaptada') {
            aplicarVisualAdaptado();
        }
    }

    return {
        init,
        setModo
    };
})();
