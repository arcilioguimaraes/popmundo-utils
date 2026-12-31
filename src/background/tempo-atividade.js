import { lerModoVisualModulo } from '../core/storage.js';
import { tUtils, fmtUtils } from '../core/i18n.js';

// =========================================================================
// MÓDULO ISOLADO 19: Tempo de Atividade (/Character/ActiveTime)
// Ativo no visual "Adaptada": remove o texto "schedule" de ícones não carregados,
// cria cards visuais para Dias/Anos do Jogo/Anos IRL com progresso e transforma
// a tabela Data/Evento em uma linha do tempo com filtros e ordenação.
// =========================================================================
export const ModuloTempoAtividade = (() => {
    const STYLE_ID = 'pm-ta-styles';
    const WRAP_ID = 'pm-ta-wrapper';
    const ORIG_BAR_ID = 'pm-ta-orig-bar';
    const H2_ICON_CLASS = 'pm-ta-h2-icon';
    const STORAGE_KEY_LOCAL_ORIG = 'pm_utils_ta_ver_original_v1';
    const STORAGE_KEY_ORDER = 'pm_utils_ta_ordem_v1';

    const REGEX_ROTA_ATIV = /\/World\/Popmundo\.aspx\/Character\/(?:ActiveTime|ActivityTime|TimeActive|DaysActive)(?:\/\d+)?\/?$/i;

    const SVG_MAP = {
        relogio: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>',
        timeline: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/></svg>',
        calendario: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>',
        globo: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>',
        ampulheta: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 22h14"/><path d="M5 2h14"/><path d="M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22"/><path d="M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2"/></svg>',
        brilho: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.912 5.813a2 2 0 0 0 1.275 1.275L21 12l-5.813 1.912a2 2 0 0 0-1.275 1.275L12 21l-1.912-5.813a2 2 0 0 0-1.275-1.275L3 12l5.813-1.912a2 2 0 0 0 1.275-1.275L12 3z"/></svg>',
        luto: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><path d="M8 20v2h8v-2"/><path d="m12.5 17-.5-1-.5 1h1z"/><path d="M16 20a2 2 0 0 0 1.56-3.25 8 8 0 1 0-11.12 0A2 2 0 0 0 8 20"/></svg>',
        pulso: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>',
        marco: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v4"/><path d="M12 18v4"/><path d="M4.93 4.93l2.83 2.83"/><path d="M16.24 16.24l2.83 2.83"/></svg>',
        setaOrdem: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 16 4 4 4-4"/><path d="M7 20V4"/><path d="m21 8-4-4-4 4"/><path d="M17 4v16"/></svg>'
    };

    let filtroAtual = 'all';

    function limparTexto(str) {
        return String(str || '').replace(/[\s\u00a0]+/g, ' ').trim();
    }

    function extrairTextoSemIconeMaterial(node) {
        if (!node) return '';
        let txt = '';
        if (typeof node === 'string') {
            txt = node;
        } else {
            const clone = node.cloneNode(true);
            clone.querySelectorAll('.material-icons, .material-symbols-outlined, .material-symbols-rounded, .material-symbols-sharp, script, svg, img').forEach(el => el.remove());
            txt = clone.textContent || '';
        }
        return limparTexto(
            txt
                .replace(/\bschedule\s*(?=\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4})/gi, '')
                .replace(/^schedule\s+/i, '')
        );
    }

    function extrairPorcentagem(td) {
        if (!td) return null;
        const txt = extrairTextoSemIconeMaterial(td);
        const mTxt = txt.match(/(\d+(?:[.,]\d+)?)\s*%/);
        if (mTxt) {
            return Math.max(0, Math.min(100, parseFloat(mTxt[1].replace(',', '.'))));
        }
        const bar = td.querySelector('div[class*="rogressBar"]');
        if (bar) {
            const mTitle = String(bar.getAttribute('title') || '').match(/(\d+(?:[.,]\d+)?)\s*%/);
            if (mTitle) return Math.max(0, Math.min(100, parseFloat(mTitle[1].replace(',', '.'))));
            const inner = bar.querySelector('div[style*="width"]');
            const mWidth = String(inner?.getAttribute('style') || '').match(/width\s*:\s*(\d+(?:[.,]\d+)?)\s*%/i);
            if (mWidth) return Math.max(0, Math.min(100, parseFloat(mWidth[1].replace(',', '.'))));
        }
        const sortEl = td.querySelector('.sortkey');
        if (sortEl) {
            const n = parseFloat(limparTexto(sortEl.textContent).replace(',', '.'));
            if (!Number.isNaN(n)) return Math.max(0, Math.min(100, n));
        }
        const scripts = Array.from(td.querySelectorAll('script'));
        for (const sc of scripts) {
            const mSc = String(sc.textContent || '').match(/drawProgressBar\(\s*(\d+(?:[.,]\d+)?)/i);
            if (mSc) return Math.max(0, Math.min(100, parseFloat(mSc[1].replace(',', '.'))));
        }
        return null;
    }

    function parseDataMs(dataStr) {
        const clean = limparTexto(dataStr);
        let m = clean.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})/);
        if (m) {
            let a = parseInt(m[1], 10);
            let b = parseInt(m[2], 10);
            const y = parseInt(m[3], 10);
            if (b > 12 && a <= 12) {
                const tmp = a;
                a = b;
                b = tmp;
            }
            const ms = Date.UTC(y, b - 1, a);
            return Number.isNaN(ms) ? 0 : ms;
        }
        m = clean.match(/^(\d{4})[\/.-](\d{1,2})[\/.-](\d{1,2})/);
        if (m) {
            const ms = Date.UTC(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10));
            return Number.isNaN(ms) ? 0 : ms;
        }
        return 0;
    }

    function classificarEvento(texto) {
        const t = limparTexto(texto);
        if (/entrou\s+no\s+mundo|nasceu|entered\s+the\s+world|was\s+born|joined\s+the\s+world/i.test(t)) return 'birth';
        if (/faleceu|morreu|died|passed\s+away|perished/i.test(t)) return 'death';
        if (/ressuscitou|resurrected|came\s+back\s+to\s+life|revived/i.test(t)) return 'resurrect';
        return 'other';
    }

    function encontrarEstruturaTempoAtividade() {
        const ppmContent = document.getElementById('ppm-content');
        if (!ppmContent) return null;

        const path = window.location.pathname || '';
        const boxes = Array.from(ppmContent.querySelectorAll(':scope > .box, .box')).filter(
            b => !b.classList.contains('pm-ba-ignore') && !b.closest(`#${WRAP_ID}`)
        );

        const boxInfo = boxes.find(b => {
            const txt = limparTexto(b.textContent);
            const temDias = /dias\s+em\s+atividade|days?\s+active/i.test(txt);
            const temAnos = /anos?\s+do\s+jogo|game\s+years|progresso\s+para\s+o\s+pr[óo]ximo\s+ano|progress\s+to(?:wards)?\s+(?:the\s+)?next/i.test(txt);
            return temDias && temAnos;
        }) || null;

        if (!REGEX_ROTA_ATIV.test(path) && !boxInfo) {
            return null;
        }
        if (!boxInfo) return null;

        const headings = Array.from(ppmContent.querySelectorAll('h1, h2, h3')).filter(
            h => !h.closest('.box') && !h.closest(`#${WRAP_ID}`) && !h.classList.contains('pm-ba-ignore')
        );
        const tituloEl = headings.find(h => /tempo\s+de\s+atividade|active\s+time|activity\s+time/i.test(limparTexto(h.textContent))) || headings[0] || null;

        const introP = Array.from(ppmContent.querySelectorAll(':scope > p, p')).find(
            p => !p.closest('.box') && !p.closest(`#${WRAP_ID}`) && /ativo|mundinho|luas|active|moons|world/i.test(limparTexto(p.textContent))
        ) || null;

        const tabelas = Array.from(ppmContent.querySelectorAll('table')).filter(
            tb => !tb.closest(`#${WRAP_ID}`) && (!boxInfo || !boxInfo.contains(tb))
        );
        const tabelaEventos = tabelas.find(tb => {
            const ths = limparTexto(Array.from(tb.querySelectorAll('th')).map(th => th.textContent).join(' '));
            if (/(?:data|date).*(?:evento|event)/i.test(ths)) return true;
            const rows = Array.from(tb.querySelectorAll('tr')).filter(r => r.querySelectorAll('td').length >= 2);
            return rows.some(r => /\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}|\d{4}[\/.-]\d{1,2}[\/.-]\d{1,2}/.test(r.cells[0]?.textContent || ''));
        }) || null;

        const boxTabelaEventos = tabelaEventos ? tabelaEventos.closest('.box') : null;
        const elementosOcultar = Array.from(new Set([
            tituloEl,
            introP,
            boxInfo,
            boxTabelaEventos && boxTabelaEventos !== boxInfo ? boxTabelaEventos : tabelaEventos
        ].filter(Boolean)));

        return {
            ppmContent,
            tituloEl,
            introP,
            boxInfo,
            tabelaEventos,
            elementosOcultar
        };
    }

    function estaNaPaginaTempoAtividade() {
        return Boolean(encontrarEstruturaTempoAtividade());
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

    function lerOrdemDecrescente() {
        try {
            return localStorage.getItem(STORAGE_KEY_ORDER) === 'desc';
        } catch (_) {
            return false;
        }
    }

    function salvarOrdemDecrescente(desc) {
        try {
            localStorage.setItem(STORAGE_KEY_ORDER, desc ? 'desc' : 'asc');
        } catch (_) { /* ignore */ }
    }

    function extrairDados(estrutura) {
        const { tituloEl, introP, boxInfo, tabelaEventos } = estrutura;
        const titulo = extrairTextoSemIconeMaterial(tituloEl) || tUtils('Tempo de Atividade', 'Active Time');
        const subtitulo = extrairTextoSemIconeMaterial(introP);

        let diasAtivos = null;
        let anosJogo = null;
        let progJogo = null;
        let anosIrl = null;
        let progIrl = null;
        const extras = [];

        const rows = Array.from(boxInfo.querySelectorAll('tr'));
        rows.forEach(tr => {
            const tds = Array.from(tr.querySelectorAll('td'));
            if (tds.length < 2) return;
            const rotulo = extrairTextoSemIconeMaterial(tds[0]);
            const valorTxt = extrairTextoSemIconeMaterial(tds[1]);

            if (/dias?\s+em\s+atividade|days?\s+active/i.test(rotulo)) {
                const n = parseInt(valorTxt.replace(/[^\d]/g, ''), 10);
                diasAtivos = Number.isNaN(n) ? valorTxt : n;
            } else if (/progresso.*ano\s+de\s+jogo|progress.*next\s+game\s+year/i.test(rotulo)) {
                progJogo = extrairPorcentagem(tds[1]);
            } else if (/anos?\s+do\s+jogo|game\s+years/i.test(rotulo)) {
                const n = parseInt(valorTxt.replace(/[^\d]/g, ''), 10);
                anosJogo = Number.isNaN(n) ? valorTxt : n;
            } else if (/progresso.*ano\s+irl|progress.*next\s+irl\s+year/i.test(rotulo)) {
                progIrl = extrairPorcentagem(tds[1]);
            } else if (/anos?\s+irl|irl\s+years/i.test(rotulo)) {
                const n = parseInt(valorTxt.replace(/[^\d]/g, ''), 10);
                anosIrl = Number.isNaN(n) ? valorTxt : n;
            } else if (rotulo) {
                extras.push({ rotulo, valorTxt });
            }
        });

        let atualizadoEm = '';
        const candidatosP = Array.from(boxInfo.querySelectorAll('p, div, span')).filter(el => !el.closest('table'));
        for (const el of candidatosP) {
            const raw = extrairTextoSemIconeMaterial(el);
            if (/atualizada\s+pela\s+[úu]ltima\s+vez|last\s+updated/i.test(raw)) {
                const mDt = raw.match(/(\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}(?:[,\s]+\d{1,2}:\d{2})?)/);
                atualizadoEm = mDt ? mDt[1] : raw;
                break;
            }
        }
        if (!atualizadoEm) {
            const boxRaw = extrairTextoSemIconeMaterial(boxInfo);
            const mFull = boxRaw.match(/(?:atualizada\s+pela\s+[úu]ltima\s+vez\s+em|last\s+updated\s+(?:at|on))\s*([^.!?\n]+)/i);
            if (mFull) atualizadoEm = limparTexto(mFull[1]);
        }

        const eventos = [];
        if (tabelaEventos) {
            let ultimoFalecimentoMs = 0;
            const trs = Array.from(tabelaEventos.querySelectorAll('tr'));
            trs.forEach(tr => {
                if (tr.querySelector('th')) return;
                const tds = Array.from(tr.querySelectorAll('td'));
                if (tds.length < 2) return;
                const dataStr = extrairTextoSemIconeMaterial(tds[0]);
                const eventoStr = extrairTextoSemIconeMaterial(tds[1]);
                if (!dataStr && !eventoStr) return;

                const tipo = classificarEvento(eventoStr);
                const dataMs = parseDataMs(dataStr);
                let deltaDias = null;

                if (tipo === 'death' && dataMs > 0) {
                    ultimoFalecimentoMs = dataMs;
                } else if (tipo === 'resurrect' && dataMs > 0 && ultimoFalecimentoMs > 0 && dataMs >= ultimoFalecimentoMs) {
                    deltaDias = Math.round((dataMs - ultimoFalecimentoMs) / 86400000);
                    ultimoFalecimentoMs = 0;
                }

                eventos.push({
                    idx: eventos.length,
                    dataStr,
                    dataMs,
                    eventoStr,
                    tipo,
                    deltaDias
                });
            });
        }

        const totalFalecimentos = eventos.filter(e => e.tipo === 'death').length;
        const totalRessurreicoes = eventos.filter(e => e.tipo === 'resurrect').length;
        const nascimento = eventos.find(e => e.tipo === 'birth') || eventos[0] || null;

        let falecidoAgora = false;
        for (let i = eventos.length - 1; i >= 0; i--) {
            if (eventos[i].tipo === 'death') {
                falecidoAgora = true;
                break;
            }
            if (eventos[i].tipo === 'resurrect' || eventos[i].tipo === 'birth') {
                falecidoAgora = false;
                break;
            }
        }

        return {
            titulo,
            subtitulo,
            diasAtivos,
            anosJogo,
            progJogo,
            anosIrl,
            progIrl,
            extras,
            atualizadoEm,
            eventos,
            totalFalecimentos,
            totalRessurreicoes,
            nascimento,
            falecidoAgora
        };
    }

    function injetarEstilos() {
        if (document.getElementById(STYLE_ID)) return;
        const st = document.createElement('style');
        st.id = STYLE_ID;
        st.textContent = `
            #${WRAP_ID} {
                display: none;
            }
            body.pm-utils-modo-adaptado #${WRAP_ID} {
                display: flex;
                flex-direction: column;
                gap: 10px;
                margin-bottom: 12px;
            }
            #${WRAP_ID} .pm-ta-box {
                margin: 0 !important;
            }
            #${WRAP_ID} .pm-ta-box > h2 {
                display: flex !important;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                flex-wrap: wrap;
            }
            #${WRAP_ID} .pm-ta-h2-left {
                display: inline-flex;
                align-items: center;
                gap: 7px;
            }
            #${WRAP_ID} .${H2_ICON_CLASS} {
                display: inline-flex;
                align-items: center;
                opacity: 0.92;
            }
            #${WRAP_ID} .pm-ta-h2-badge {
                display: inline-flex;
                align-items: center;
                gap: 4px;
                padding: 2px 8px;
                border-radius: 999px;
                background: rgba(255, 255, 255, 0.16);
                border: 1px solid rgba(255, 255, 255, 0.25);
                font-size: 10px;
                font-weight: 600;
                letter-spacing: 0.1px;
                white-space: nowrap;
            }
            #${WRAP_ID} .pm-ta-body {
                padding: 10px 11px;
                display: flex;
                flex-direction: column;
                gap: 10px;
            }
            #${WRAP_ID} .pm-ta-intro-bar {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 10px;
                flex-wrap: wrap;
                padding: 8px 11px;
                background: #f7f8f9;
                border: 1px solid #c5cdd2;
                border-left: 3px solid #0284c7;
                border-radius: 7px;
                font-size: 11px;
                line-height: 1.4;
                color: #334155;
            }
            #${WRAP_ID} .pm-ta-status-pill {
                display: inline-flex;
                align-items: center;
                gap: 5px;
                padding: 3px 9px;
                border-radius: 999px;
                font-size: 10.5px;
                font-weight: 700;
                white-space: nowrap;
                flex-shrink: 0;
            }
            #${WRAP_ID} .pm-ta-status-pill.is-alive {
                background: #dcfce7;
                color: #166534;
                border: 1px solid #86efac;
            }
            #${WRAP_ID} .pm-ta-status-pill.is-dead {
                background: #fee2e2;
                color: #991b1b;
                border: 1px solid #fca5a5;
            }
            #${WRAP_ID} .pm-ta-kpi-grid {
                display: grid;
                grid-template-columns: repeat(3, minmax(0, 1fr));
                gap: 8px;
            }
            @media (max-width: 680px) {
                #${WRAP_ID} .pm-ta-kpi-grid {
                    grid-template-columns: 1fr;
                }
            }
            #${WRAP_ID} .pm-ta-kpi-card {
                background: #f7f8f9;
                border: 1px solid #c5cdd2;
                border-radius: 8px;
                padding: 10px 11px;
                box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
                display: flex;
                flex-direction: column;
                gap: 6px;
                min-width: 0;
            }
            #${WRAP_ID} .pm-ta-kpi-top {
                display: flex;
                align-items: center;
                gap: 8px;
                min-height: 48px;
            }
            #${WRAP_ID} .pm-ta-kpi-ico {
                width: 28px;
                height: 28px;
                border-radius: 7px;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                flex-shrink: 0;
                border: 1px solid transparent;
            }
            #${WRAP_ID} .pm-ta-kpi-ico.is-days {
                background: #dbeafe;
                border-color: #bfdbfe;
                color: #1d4ed8;
            }
            #${WRAP_ID} .pm-ta-kpi-ico.is-game {
                background: #e0f2fe;
                border-color: #bae6fd;
                color: #0369a1;
            }
            #${WRAP_ID} .pm-ta-kpi-ico.is-irl {
                background: #dcfce7;
                border-color: #bbf7d0;
                color: #15803d;
            }
            #${WRAP_ID} .pm-ta-kpi-lbl {
                font-size: 9.5px;
                font-weight: 700;
                text-transform: uppercase;
                letter-spacing: 0.3px;
                color: #64748b;
                line-height: 1.2;
                min-height: 23px;
                display: flex;
                align-items: center;
            }
            #${WRAP_ID} .pm-ta-kpi-val {
                font-size: 19px;
                font-weight: 800;
                color: #0f172a;
                line-height: 1.1;
                min-height: 22px;
                display: flex;
                align-items: baseline;
                gap: 4px;
            }
            #${WRAP_ID} .pm-ta-kpi-unit {
                font-size: 11px;
                font-weight: 600;
                color: #64748b;
            }
            #${WRAP_ID} .pm-ta-prog-block {
                display: flex;
                flex-direction: column;
                gap: 4px;
                margin-top: 2px;
            }
            #${WRAP_ID} .pm-ta-prog-hdr {
                display: flex;
                align-items: center;
                justify-content: space-between;
                font-size: 10px;
                color: #475569;
                font-weight: 600;
            }
            #${WRAP_ID} .pm-ta-prog-pct {
                font-weight: 800;
                color: #0f172a;
            }
            #${WRAP_ID} .pm-ta-prog-track {
                height: 8px;
                width: 100%;
                border-radius: 999px;
                background: #e2e8f0;
                overflow: hidden;
                box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.08);
            }
            #${WRAP_ID} .pm-ta-prog-fill {
                height: 100%;
                border-radius: 999px;
                transition: width 0.35s ease;
            }
            #${WRAP_ID} .pm-ta-prog-fill.is-game {
                background: linear-gradient(90deg, #0284c7 0%, #38bdf8 100%);
            }
            #${WRAP_ID} .pm-ta-prog-fill.is-irl {
                background: linear-gradient(90deg, #16a34a 0%, #4ade80 100%);
            }
            #${WRAP_ID} .pm-ta-sub {
                font-size: 10px;
                color: #64748b;
                line-height: 1.3;
            }
            #${WRAP_ID} .pm-ta-extras {
                display: grid;
                grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
                gap: 6px;
            }
            #${WRAP_ID} .pm-ta-extra-pill {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                padding: 6px 9px;
                background: #f7f8f9;
                border: 1px solid #c5cdd2;
                border-radius: 6px;
                font-size: 10.5px;
                color: #334155;
            }
            #${WRAP_ID} .pm-ta-toolbar {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                flex-wrap: wrap;
            }
            #${WRAP_ID} .pm-ta-filters {
                display: flex;
                align-items: center;
                gap: 5px;
                flex-wrap: wrap;
            }
            #${WRAP_ID} .pm-ta-pill-btn {
                display: inline-flex;
                align-items: center;
                gap: 4px;
                padding: 4px 9px;
                border-radius: 999px;
                border: 1px solid #c5cdd2;
                background: #f7f8f9;
                color: #334155;
                font-size: 10.5px;
                font-weight: 600;
                cursor: pointer;
                transition: all 0.15s ease;
            }
            #${WRAP_ID} .pm-ta-pill-btn:hover {
                background: #e9eef2;
                border-color: #94a3b8;
            }
            #${WRAP_ID} .pm-ta-pill-btn.is-active {
                background: #1e293b;
                border-color: #1e293b;
                color: #ffffff;
            }
            #${WRAP_ID} .pm-ta-timeline {
                position: relative;
                display: flex;
                flex-direction: column;
                gap: 8px;
                padding-left: 22px;
            }
            #${WRAP_ID} .pm-ta-timeline::before {
                content: '';
                position: absolute;
                left: 9px;
                top: 12px;
                bottom: 12px;
                width: 2px;
                background: #cbd5e1;
                border-radius: 2px;
            }
            #${WRAP_ID} .pm-ta-ev-item {
                position: relative;
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 10px;
                flex-wrap: wrap;
                padding: 8px 10px;
                background: #f7f8f9;
                border: 1px solid #c5cdd2;
                border-radius: 7px;
                box-shadow: 0 1px 2px rgba(0, 0, 0, 0.03);
            }
            #${WRAP_ID} .pm-ta-ev-item.is-birth { border-left: 3px solid #2563eb; }
            #${WRAP_ID} .pm-ta-ev-item.is-death { border-left: 3px solid #dc2626; }
            #${WRAP_ID} .pm-ta-ev-item.is-resurrect { border-left: 3px solid #16a34a; }
            #${WRAP_ID} .pm-ta-ev-item.is-other { border-left: 3px solid #64748b; }
            #${WRAP_ID} .pm-ta-ev-dot {
                position: absolute;
                left: -22px;
                top: 50%;
                transform: translateY(-50%);
                width: 20px;
                height: 20px;
                border-radius: 999px;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                border: 2px solid #ffffff;
                box-shadow: 0 1px 3px rgba(0, 0, 0, 0.16);
                z-index: 1;
            }
            #${WRAP_ID} .pm-ta-ev-dot.is-birth { background: #dbeafe; color: #1d4ed8; }
            #${WRAP_ID} .pm-ta-ev-dot.is-death { background: #fee2e2; color: #b91c1c; }
            #${WRAP_ID} .pm-ta-ev-dot.is-resurrect { background: #dcfce7; color: #15803d; }
            #${WRAP_ID} .pm-ta-ev-dot.is-other { background: #e2e8f0; color: #475569; }
            #${WRAP_ID} .pm-ta-ev-main {
                display: flex;
                align-items: center;
                gap: 8px;
                flex-wrap: wrap;
                min-width: 0;
            }
            #${WRAP_ID} .pm-ta-ev-date {
                display: inline-flex;
                align-items: center;
                gap: 4px;
                padding: 2px 7px;
                border-radius: 5px;
                background: #eef2f5;
                border: 1px solid #d5dde3;
                font-size: 10.5px;
                font-weight: 700;
                color: #334155;
                font-variant-numeric: tabular-nums;
                white-space: nowrap;
            }
            #${WRAP_ID} .pm-ta-ev-text {
                font-size: 11.5px;
                font-weight: 600;
                color: #0f172a;
            }
            #${WRAP_ID} .pm-ta-ev-badges {
                display: inline-flex;
                align-items: center;
                gap: 5px;
                flex-wrap: wrap;
            }
            #${WRAP_ID} .pm-ta-tag {
                padding: 2px 7px;
                border-radius: 999px;
                font-size: 9.5px;
                font-weight: 700;
                white-space: nowrap;
            }
            #${WRAP_ID} .pm-ta-tag.is-birth { background: #dbeafe; color: #1e40af; }
            #${WRAP_ID} .pm-ta-tag.is-death { background: #fee2e2; color: #991b1b; }
            #${WRAP_ID} .pm-ta-tag.is-resurrect { background: #dcfce7; color: #166534; }
            #${WRAP_ID} .pm-ta-tag.is-other { background: #e2e8f0; color: #334155; }
            #${WRAP_ID} .pm-ta-tag.is-delta { background: #fef3c7; color: #92400e; }
            #${WRAP_ID} .pm-ta-empty {
                text-align: center;
                padding: 14px 10px;
                color: #64748b;
                font-size: 11px;
                background: #f7f8f9;
                border: 1px dashed #cbd5e1;
                border-radius: 7px;
            }
            #${WRAP_ID} .pm-ta-footer-row {
                display: flex;
                justify-content: flex-end;
                margin-top: 2px;
            }
            #${WRAP_ID} .pm-ta-mini-btn,
            #${ORIG_BAR_ID} button {
                padding: 4px 10px;
                border-radius: 5px;
                border: 1px solid #c5cdd2;
                background: #f7f8f9;
                color: #334155;
                font-size: 10.5px;
                font-weight: 600;
                cursor: pointer;
            }
            #${WRAP_ID} .pm-ta-mini-btn:hover,
            #${ORIG_BAR_ID} button:hover {
                background: #e9eef2;
                border-color: #94a3b8;
            }
            #${ORIG_BAR_ID} {
                display: flex;
                justify-content: flex-end;
                margin-bottom: 6px;
            }
        `;
        document.head.appendChild(st);
    }

    function criarBotaoAlternarOriginal() {
        const row = document.createElement('div');
        row.className = 'pm-ta-footer-row';
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pm-ta-mini-btn';
        btn.textContent = tUtils('Ver original', 'View original');
        btn.onclick = () => {
            salvarVerOriginalLocal(true);
            restaurarComBotaoAdaptado();
        };
        row.appendChild(btn);
        return row;
    }

    function criarKpiCard({ iconHtml, iconClass, label, valueText, unitText, progPct, progClass, subtext }) {
        const card = document.createElement('div');
        card.className = 'pm-ta-kpi-card';

        const top = document.createElement('div');
        top.className = 'pm-ta-kpi-top';

        const ico = document.createElement('div');
        ico.className = `pm-ta-kpi-ico ${iconClass}`;
        ico.innerHTML = iconHtml;
        top.appendChild(ico);

        const right = document.createElement('div');
        right.style.minWidth = '0';

        const lbl = document.createElement('div');
        lbl.className = 'pm-ta-kpi-lbl';
        lbl.textContent = label;
        right.appendChild(lbl);

        const val = document.createElement('div');
        val.className = 'pm-ta-kpi-val';
        const valSpan = document.createElement('span');
        valSpan.textContent = valueText;
        val.appendChild(valSpan);
        if (unitText) {
            const unitSpan = document.createElement('span');
            unitSpan.className = 'pm-ta-kpi-unit';
            unitSpan.textContent = unitText;
            val.appendChild(unitSpan);
        }
        right.appendChild(val);
        top.appendChild(right);
        card.appendChild(top);

        if (typeof progPct === 'number' && !Number.isNaN(progPct)) {
            const progBlock = document.createElement('div');
            progBlock.className = 'pm-ta-prog-block';

            const progHdr = document.createElement('div');
            progHdr.className = 'pm-ta-prog-hdr';
            const progLbl = document.createElement('span');
            progLbl.textContent = tUtils('Próximo ano', 'Next year');
            const progVal = document.createElement('span');
            progVal.className = 'pm-ta-prog-pct';
            progVal.textContent = `${Math.round(progPct)}%`;
            progHdr.appendChild(progLbl);
            progHdr.appendChild(progVal);

            const track = document.createElement('div');
            track.className = 'pm-ta-prog-track';
            const fill = document.createElement('div');
            fill.className = `pm-ta-prog-fill ${progClass}`;
            fill.style.width = `${Math.max(0, Math.min(100, progPct))}%`;
            track.appendChild(fill);

            progBlock.appendChild(progHdr);
            progBlock.appendChild(track);
            card.appendChild(progBlock);
        }

        if (subtext) {
            const sub = document.createElement('div');
            sub.className = 'pm-ta-sub';
            sub.textContent = subtext;
            card.appendChild(sub);
        }

        return card;
    }

    function criarTimelineBox(dados) {
        const box = document.createElement('div');
        box.className = 'box pm-ta-box';

        const h2 = document.createElement('h2');
        const left = document.createElement('span');
        left.className = 'pm-ta-h2-left';
        const iconSpan = document.createElement('span');
        iconSpan.className = H2_ICON_CLASS;
        iconSpan.innerHTML = SVG_MAP.timeline;
        left.appendChild(iconSpan);
        const h2Txt = document.createElement('span');
        h2Txt.textContent = tUtils('Linha do tempo de vida', 'Life timeline');
        left.appendChild(h2Txt);
        h2.appendChild(left);

        const resumoBadge = document.createElement('span');
        resumoBadge.className = 'pm-ta-h2-badge';
        resumoBadge.textContent = fmtUtils(
            '{f} falec. · {r} ressur.',
            '{f} deaths · {r} resur.',
            { f: dados.totalFalecimentos, r: dados.totalRessurreicoes }
        );
        h2.appendChild(resumoBadge);
        box.appendChild(h2);

        const body = document.createElement('div');
        body.className = 'pm-ta-body';

        const toolbar = document.createElement('div');
        toolbar.className = 'pm-ta-toolbar';

        const filtersWrap = document.createElement('div');
        filtersWrap.className = 'pm-ta-filters';

        const timelineList = document.createElement('div');
        timelineList.className = 'pm-ta-timeline';

        const defsFiltros = [
            { id: 'all', label: fmtUtils('Todos ({n})', 'All ({n})', { n: dados.eventos.length }) },
            { id: 'birth', label: tUtils('Início', 'Joined'), count: dados.eventos.filter(e => e.tipo === 'birth').length },
            { id: 'death', label: fmtUtils('Falecimentos ({n})', 'Deaths ({n})', { n: dados.totalFalecimentos }), count: dados.totalFalecimentos },
            { id: 'resurrect', label: fmtUtils('Ressurreições ({n})', 'Resurrections ({n})', { n: dados.totalRessurreicoes }), count: dados.totalRessurreicoes }
        ];

        const btnOrdem = document.createElement('button');
        btnOrdem.type = 'button';
        btnOrdem.className = 'pm-ta-pill-btn';

        const renderTimeline = () => {
            timelineList.textContent = '';
            const desc = lerOrdemDecrescente();
            btnOrdem.innerHTML = `${SVG_MAP.setaOrdem}<span>${desc ? tUtils('Mais recentes primeiro', 'Newest first') : tUtils('Ordem cronológica', 'Chronological')}</span>`;

            let lista = dados.eventos.filter(ev => filtroAtual === 'all' || ev.tipo === filtroAtual);
            if (desc) lista = [...lista].reverse();

            Array.from(filtersWrap.querySelectorAll('.pm-ta-pill-btn')).forEach(b => {
                b.classList.toggle('is-active', b.dataset.filter === filtroAtual);
            });

            if (lista.length === 0) {
                const empty = document.createElement('div');
                empty.className = 'pm-ta-empty';
                empty.textContent = tUtils('Nenhum evento registrado nesta categoria.', 'No events recorded in this category.');
                timelineList.appendChild(empty);
                return;
            }

            const mapaMeta = {
                birth: { cls: 'is-birth', svg: SVG_MAP.brilho, tag: tUtils('Início', 'Joined') },
                death: { cls: 'is-death', svg: SVG_MAP.luto, tag: tUtils('Falecimento', 'Death') },
                resurrect: { cls: 'is-resurrect', svg: SVG_MAP.pulso, tag: tUtils('Ressurreição', 'Resurrection') },
                other: { cls: 'is-other', svg: SVG_MAP.marco, tag: tUtils('Marco', 'Milestone') }
            };

            lista.forEach(ev => {
                const meta = mapaMeta[ev.tipo] || mapaMeta.other;
                const item = document.createElement('div');
                item.className = `pm-ta-ev-item ${meta.cls}`;

                const dot = document.createElement('span');
                dot.className = `pm-ta-ev-dot ${meta.cls}`;
                dot.innerHTML = meta.svg;
                item.appendChild(dot);

                const main = document.createElement('div');
                main.className = 'pm-ta-ev-main';

                const dateChip = document.createElement('span');
                dateChip.className = 'pm-ta-ev-date';
                dateChip.innerHTML = `${SVG_MAP.calendario.replace('width="14" height="14"', 'width="11" height="11"')}<span></span>`;
                dateChip.querySelector('span').textContent = ev.dataStr || '—';
                main.appendChild(dateChip);

                const txtSpan = document.createElement('span');
                txtSpan.className = 'pm-ta-ev-text';
                txtSpan.textContent = ev.eventoStr;
                main.appendChild(txtSpan);
                item.appendChild(main);

                const badges = document.createElement('div');
                badges.className = 'pm-ta-ev-badges';

                if (typeof ev.deltaDias === 'number' && ev.deltaDias >= 0) {
                    const deltaTag = document.createElement('span');
                    deltaTag.className = 'pm-ta-tag is-delta';
                    deltaTag.textContent = ev.deltaDias === 1
                        ? tUtils('1 dia após falecer', '1 day after death')
                        : fmtUtils('{n} dias após falecer', '{n} days after death', { n: ev.deltaDias });
                    badges.appendChild(deltaTag);
                }

                const tag = document.createElement('span');
                tag.className = `pm-ta-tag ${meta.cls}`;
                tag.textContent = meta.tag;
                badges.appendChild(tag);
                item.appendChild(badges);

                timelineList.appendChild(item);
            });
        };

        defsFiltros.forEach(f => {
            if (f.id !== 'all' && !f.count) return;
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'pm-ta-pill-btn';
            btn.dataset.filter = f.id;
            btn.textContent = f.label;
            btn.onclick = () => {
                filtroAtual = f.id;
                renderTimeline();
            };
            filtersWrap.appendChild(btn);
        });

        btnOrdem.onclick = () => {
            salvarOrdemDecrescente(!lerOrdemDecrescente());
            renderTimeline();
        };

        toolbar.appendChild(filtersWrap);
        toolbar.appendChild(btnOrdem);
        body.appendChild(toolbar);
        body.appendChild(timelineList);
        body.appendChild(criarBotaoAlternarOriginal());
        box.appendChild(body);

        renderTimeline();
        return box;
    }

    function restaurarOriginal() {
        const bar = document.getElementById(ORIG_BAR_ID);
        if (bar) bar.remove();
        const wrapper = document.getElementById(WRAP_ID);
        if (wrapper) wrapper.remove();

        const ppmContent = document.getElementById('ppm-content');
        if (!ppmContent) return;
        ppmContent.querySelectorAll('[data-pm-ta-hidden="1"]').forEach(el => {
            el.style.removeProperty('display');
            delete el.dataset.pmTaHidden;
        });
    }

    function restaurarComBotaoAdaptado() {
        restaurarOriginal();
        if (lerModoVisualModulo('tempo-atividade') !== 'adaptada') return;
        const estrutura = encontrarEstruturaTempoAtividade();
        if (!estrutura) return;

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
        const ancora = estrutura.elementosOcultar[0];
        if (ancora && ancora.parentNode) {
            ancora.parentNode.insertBefore(bar, ancora);
        }
    }

    function aplicarVisualAdaptado() {
        const estrutura = encontrarEstruturaTempoAtividade();
        if (!estrutura) return;
        injetarEstilos();

        if (lerVerOriginalLocal()) {
            restaurarComBotaoAdaptado();
            return;
        }

        const oldBar = document.getElementById(ORIG_BAR_ID);
        if (oldBar) oldBar.remove();
        const oldWrap = document.getElementById(WRAP_ID);
        if (oldWrap) oldWrap.remove();

        const dados = extrairDados(estrutura);
        const numLoc = tUtils('pt-BR', 'en-US');

        estrutura.elementosOcultar.forEach(el => {
            el.dataset.pmTaHidden = '1';
            el.style.setProperty('display', 'none', 'important');
        });

        const wrapper = document.createElement('div');
        wrapper.id = WRAP_ID;
        wrapper.className = 'pm-ba-ignore';

        // 1) Card principal: Cabeçalho + KPIs
        const heroBox = document.createElement('div');
        heroBox.className = 'box pm-ta-box';

        const h2 = document.createElement('h2');
        const h2Left = document.createElement('span');
        h2Left.className = 'pm-ta-h2-left';
        const icoSpan = document.createElement('span');
        icoSpan.className = H2_ICON_CLASS;
        icoSpan.innerHTML = SVG_MAP.relogio;
        h2Left.appendChild(icoSpan);
        const h2Text = document.createElement('span');
        h2Text.textContent = dados.titulo;
        h2Left.appendChild(h2Text);
        h2.appendChild(h2Left);

        if (dados.atualizadoEm) {
            const upd = document.createElement('span');
            upd.className = 'pm-ta-h2-badge';
            upd.innerHTML = `${SVG_MAP.relogio.replace('width="14" height="14"', 'width="11" height="11"')}<span></span>`;
            upd.querySelector('span').textContent = fmtUtils('Atualizado: {d}', 'Updated: {d}', { d: dados.atualizadoEm });
            h2.appendChild(upd);
        }
        heroBox.appendChild(h2);

        const heroBody = document.createElement('div');
        heroBody.className = 'pm-ta-body';

        if (dados.subtitulo || dados.nascimento) {
            const intro = document.createElement('div');
            intro.className = 'pm-ta-intro-bar';
            const introSpan = document.createElement('span');
            introSpan.textContent = dados.subtitulo || tUtils('Registro de tempo em atividade no mundo.', 'Record of active time in the world.');
            intro.appendChild(introSpan);

            const statusPill = document.createElement('span');
            statusPill.className = `pm-ta-status-pill ${dados.falecidoAgora ? 'is-dead' : 'is-alive'}`;
            statusPill.textContent = dados.falecidoAgora
                ? tUtils('🕯️ Falecido(a)', '🕯️ Deceased')
                : tUtils('✨ Em atividade', '✨ Active');
            intro.appendChild(statusPill);
            heroBody.appendChild(intro);
        }

        const kpiGrid = document.createElement('div');
        kpiGrid.className = 'pm-ta-kpi-grid';

        const diasFmt = typeof dados.diasAtivos === 'number'
            ? dados.diasAtivos.toLocaleString(numLoc)
            : String(dados.diasAtivos ?? '—');
        const subDias = dados.nascimento?.dataStr
            ? fmtUtils('Desde {d}', 'Since {d}', { d: dados.nascimento.dataStr })
            : '';
        kpiGrid.appendChild(criarKpiCard({
            iconHtml: SVG_MAP.calendario,
            iconClass: 'is-days',
            label: tUtils('Dias em atividade', 'Days active'),
            valueText: diasFmt,
            unitText: tUtils('dias', 'days'),
            subtext: subDias
        }));

        const diasRestJogo = typeof dados.progJogo === 'number'
            ? Math.max(0, Math.round(56 * (100 - dados.progJogo) / 100))
            : null;
        const anosJogoFmt = typeof dados.anosJogo === 'number'
            ? dados.anosJogo.toLocaleString(numLoc)
            : String(dados.anosJogo ?? '—');
        kpiGrid.appendChild(criarKpiCard({
            iconHtml: SVG_MAP.globo,
            iconClass: 'is-game',
            label: tUtils('Anos do jogo', 'Game years'),
            valueText: anosJogoFmt,
            unitText: tUtils('anos', 'years'),
            progPct: dados.progJogo,
            progClass: 'is-game',
            subtext: diasRestJogo !== null
                ? fmtUtils('~{n} dias para o próximo ano (56d/ano)', '~{n} days to next year (56d/yr)', { n: diasRestJogo })
                : ''
        }));

        const diasRestIrl = typeof dados.progIrl === 'number'
            ? Math.max(0, Math.round(365 * (100 - dados.progIrl) / 100))
            : null;
        const anosIrlFmt = typeof dados.anosIrl === 'number'
            ? dados.anosIrl.toLocaleString(numLoc)
            : String(dados.anosIrl ?? '—');
        kpiGrid.appendChild(criarKpiCard({
            iconHtml: SVG_MAP.ampulheta,
            iconClass: 'is-irl',
            label: tUtils('Anos IRL', 'IRL years'),
            valueText: anosIrlFmt,
            unitText: tUtils('anos', 'years'),
            progPct: dados.progIrl,
            progClass: 'is-irl',
            subtext: diasRestIrl !== null
                ? fmtUtils('~{n} dias para o próximo ano IRL', '~{n} days to next IRL year', { n: diasRestIrl })
                : ''
        }));

        heroBody.appendChild(kpiGrid);

        if (dados.extras.length) {
            const extrasWrap = document.createElement('div');
            extrasWrap.className = 'pm-ta-extras';
            dados.extras.forEach(ex => {
                const pill = document.createElement('div');
                pill.className = 'pm-ta-extra-pill';
                const k = document.createElement('span');
                k.textContent = ex.rotulo;
                const v = document.createElement('strong');
                v.textContent = ex.valorTxt;
                pill.appendChild(k);
                pill.appendChild(v);
                extrasWrap.appendChild(pill);
            });
            heroBody.appendChild(extrasWrap);
        }

        heroBox.appendChild(heroBody);
        wrapper.appendChild(heroBox);

        // 2) Card da Linha do Tempo
        if (dados.eventos.length > 0 || estrutura.tabelaEventos) {
            wrapper.appendChild(criarTimelineBox(dados));
        } else {
            heroBody.appendChild(criarBotaoAlternarOriginal());
        }

        const ancora = estrutura.elementosOcultar[0];
        if (ancora && ancora.parentNode) {
            ancora.parentNode.insertBefore(wrapper, ancora);
        } else {
            estrutura.ppmContent.prepend(wrapper);
        }
    }

    function setModo(modo) {
        if (!estaNaPaginaTempoAtividade()) return;
        if (modo === 'adaptada') {
            aplicarVisualAdaptado();
        } else {
            restaurarOriginal();
        }
    }

    function init() {
        if (!document.body || !estaNaPaginaTempoAtividade()) return;
        if (window.__PM_TEMPO_ATIVIDADE_LOADED__) return;
        window.__PM_TEMPO_ATIVIDADE_LOADED__ = true;

        injetarEstilos();
        if (lerModoVisualModulo('tempo-atividade') === 'adaptada') {
            aplicarVisualAdaptado();
        }
    }

    return {
        init,
        setModo
    };
})();
