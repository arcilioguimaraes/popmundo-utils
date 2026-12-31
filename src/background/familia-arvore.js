import { lerModoVisualModulo } from '../core/storage.js';
import { tUtils, fmtUtils, localeUtils } from '../core/i18n.js';

// =========================================================================
// MÓDULO ISOLADO 12: Árvore Genealógica & Família (/Character/Family)
// Ativo silenciosamente no visual "Adaptada", reorganizando "Familiares próximos"
// em modo Árvore ou Cards padronizados com zero requisições extras.
// =========================================================================
export const ModuloFamiliaArvore = (() => {
    const STYLE_ID = 'pm-familia-arvore-styles';
    const WRAPPER_ID = 'pm-familia-arvore-wrap';
    const ORIG_BTN_ID = 'pm-familia-ver-adaptado-btn';
    const H2_ICON_CLASS = 'pm-fam-h2-icon';
    const STORAGE_KEY_LAYOUT = 'pm_utils_familia_layout_v1';
    const STORAGE_KEY_ORDEM = 'pm_utils_familia_ordem_v1';

    const REGEX_PAGINA_FAMILIA = /\/World\/Popmundo\.aspx\/Character\/Family(?:Tree|Relations)?(?:\/\d+)?\/?$/i;
    const REGEX_TITULO_FAMILIARES = /^(?:familiares\s+pr[óo]ximos|close\s+relatives|immediate\s+family|family\s+members)$/i;

    const SVG_FAMILIA_H2 = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="3"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a3 3 0 0 1 0 5.75"/></svg>';
    const SVG_CORACAO = '<svg viewBox="0 0 24 24" width="11" height="11" fill="currentColor" aria-hidden="true"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>';
    const SVG_USER_FALLBACK = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>';

    let boxFamiliaCache = null;
    let dadosCache = null;

    function limparTexto(str) {
        return String(str || '').replace(/\s+/g, ' ').trim();
    }

    function estaNaPaginaFamilia() {
        return REGEX_PAGINA_FAMILIA.test(window.location.pathname || '') || Boolean(encontrarCaixaFamilia());
    }

    function lerLayoutPreferido() {
        try {
            const v = localStorage.getItem(STORAGE_KEY_LAYOUT);
            if (v === 'cards' || v === 'original' || v === 'tree') return v;
        } catch (_) { /* ignore */ }
        return 'tree';
    }

    function salvarLayoutPreferido(layout) {
        try {
            localStorage.setItem(STORAGE_KEY_LAYOUT, layout);
        } catch (_) { /* ignore */ }
    }

    function lerOrdemPreferida() {
        try {
            const v = localStorage.getItem(STORAGE_KEY_ORDEM);
            if (v === 'asc' || v === 'desc' || v === 'alpha' || v === 'default') return v;
        } catch (_) { /* ignore */ }
        return 'default';
    }

    function salvarOrdemPreferida(ordem) {
        try {
            localStorage.setItem(STORAGE_KEY_ORDEM, ordem);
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
            #${WRAPPER_ID} {
                padding: 8px 10px 10px 10px;
                box-sizing: border-box;
                color: #1f2937;
            }
            #${WRAPPER_ID} * {
                box-sizing: border-box;
            }
            #${WRAPPER_ID} .pm-fam-topbar {
                display: flex;
                align-items: center;
                justify-content: space-between;
                flex-wrap: wrap;
                gap: 6px;
                margin-bottom: 8px;
                padding-bottom: 7px;
                border-bottom: 1px solid #d7dde2;
            }
            #${WRAPPER_ID} .pm-fam-pills {
                display: flex;
                align-items: center;
                flex-wrap: wrap;
                gap: 5px;
            }
            #${WRAPPER_ID} .pm-fam-pill {
                display: inline-flex;
                align-items: center;
                gap: 4px;
                padding: 2px 7px;
                border-radius: 999px;
                background: #eef2f5;
                border: 1px solid #cfd6dc;
                color: #334155;
                font-size: 10px;
                font-weight: 600;
                line-height: 1.3;
            }
            #${WRAPPER_ID} .pm-fam-pill.is-empty {
                background: #f5f7f8;
                border-color: #dce2e7;
                color: #64748b;
                font-weight: 500;
            }
            #${WRAPPER_ID} .pm-fam-controls {
                display: flex;
                align-items: center;
                gap: 6px;
                margin-left: auto;
            }
            #${WRAPPER_ID} .pm-fam-sort {
                height: 22px;
                padding: 0 6px;
                border: 1px solid #c5cdd2;
                border-radius: 5px;
                background: #f7f8f9;
                color: #334155;
                font-size: 10px;
                font-weight: 600;
                cursor: pointer;
                outline: none;
            }
            #${WRAPPER_ID} .pm-fam-seg {
                display: inline-flex;
                border: 1px solid #c5cdd2;
                border-radius: 6px;
                background: #e9edf0;
                padding: 2px;
                gap: 2px;
            }
            #${WRAPPER_ID} .pm-fam-seg button {
                border: 0;
                background: transparent;
                color: #475569;
                font-size: 10px;
                font-weight: 600;
                padding: 2px 7px;
                border-radius: 4px;
                cursor: pointer;
                line-height: 1.3;
            }
            #${WRAPPER_ID} .pm-fam-seg button:hover {
                color: #1e293b;
            }
            #${WRAPPER_ID} .pm-fam-seg button.active {
                background: #ffffff;
                color: #0f172a;
                box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08);
            }
            #${WRAPPER_ID} .pm-fam-empty-strip {
                display: flex;
                align-items: center;
                justify-content: center;
                flex-wrap: wrap;
                gap: 8px;
                padding: 5px 10px;
                margin-bottom: 8px;
                border-radius: 6px;
                background: #f3f5f7;
                border: 1px dashed #cfd6dc;
                color: #64748b;
                font-size: 10px;
                text-align: center;
            }
            #${WRAPPER_ID} .pm-fam-empty-item {
                display: inline-flex;
                align-items: center;
                gap: 4px;
                cursor: help;
            }
            #${WRAPPER_ID} .pm-fam-empty-sep {
                color: #94a3b8;
            }
            #${WRAPPER_ID} .pm-fam-sec-head {
                display: flex;
                align-items: center;
                gap: 6px;
                margin: 8px 0 6px 0;
                font-size: 10.5px;
                font-weight: 700;
                color: #334155;
                text-transform: uppercase;
                letter-spacing: 0.35px;
            }
            #${WRAPPER_ID} .pm-fam-sec-head::after {
                content: "";
                flex: 1;
                height: 1px;
                background: #d7dde2;
            }
            #${WRAPPER_ID} .pm-fam-sec-count {
                display: inline-flex;
                align-items: center;
                justify-content: center;
                min-width: 16px;
                height: 16px;
                padding: 0 5px;
                border-radius: 999px;
                background: #e2e8f0;
                color: #334155;
                font-size: 9.5px;
                font-weight: 700;
            }
            #${WRAPPER_ID} .pm-fam-card {
                display: flex;
                align-items: center;
                gap: 9px;
                padding: 7px 8px;
                background: #f7f8f9;
                border: 1px solid #c5cdd2;
                border-radius: 7px;
                box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
                min-width: 0;
                height: 100%;
                transition: border-color 0.15s ease, background-color 0.15s ease;
            }
            #${WRAPPER_ID} .pm-fam-card:hover {
                border-color: #94a3b8;
                background: #fbfcfd;
            }
            #${WRAPPER_ID} .pm-fam-card.is-spouse {
                background: #fdf8f9;
                border-color: #dfc3ca;
            }
            #${WRAPPER_ID} .pm-fam-card.is-spouse:hover {
                border-color: #cfa3af;
            }
            #${WRAPPER_ID} .pm-fam-card.is-self {
                background: #f1f5f9;
                border-color: #b8c4cf;
            }
            #${WRAPPER_ID} .pm-fam-photo {
                position: relative;
                width: 48px;
                height: 58px;
                flex-shrink: 0;
                border-radius: 5px;
                overflow: hidden;
                background: #e2e8f0;
                border: 1px solid #cbd5e1;
                display: flex;
                align-items: center;
                justify-content: center;
                color: #94a3b8;
            }
            #${WRAPPER_ID} .pm-fam-photo img {
                width: 100%;
                height: 100%;
                object-fit: cover;
                object-position: center top;
                display: block;
            }
            #${WRAPPER_ID} .pm-fam-info {
                flex: 1;
                min-width: 0;
                display: flex;
                flex-direction: column;
                gap: 3px;
            }
            #${WRAPPER_ID} .pm-fam-name {
                font-size: 11px;
                font-weight: 700;
                color: #1d4ed8;
                text-decoration: none;
                line-height: 1.25;
                word-break: break-word;
            }
            #${WRAPPER_ID} .pm-fam-name:hover {
                text-decoration: underline;
            }
            #${WRAPPER_ID} .pm-fam-name-text {
                font-size: 11px;
                font-weight: 700;
                color: #1e293b;
                line-height: 1.25;
            }
            #${WRAPPER_ID} .pm-fam-badges {
                display: flex;
                align-items: center;
                flex-wrap: wrap;
                gap: 4px;
            }
            #${WRAPPER_ID} .pm-fam-role {
                display: inline-flex;
                align-items: center;
                padding: 1px 6px;
                border-radius: 4px;
                background: #e7ecef;
                border: 1px solid #d0d7dd;
                color: #334155;
                font-size: 9.5px;
                font-weight: 600;
                line-height: 1.3;
            }
            #${WRAPPER_ID} .pm-fam-role.is-spouse {
                background: #fbecef;
                border-color: #ecc6cf;
                color: #9f1239;
            }
            #${WRAPPER_ID} .pm-fam-role.is-self {
                background: #e0f2fe;
                border-color: #bae6fd;
                color: #0369a1;
            }
            #${WRAPPER_ID} .pm-fam-age {
                display: inline-flex;
                align-items: center;
                padding: 1px 6px;
                border-radius: 4px;
                background: #ffffff;
                border: 1px solid #d5dce2;
                color: #475569;
                font-size: 9.5px;
                font-weight: 600;
                line-height: 1.3;
            }
            #${WRAPPER_ID} .pm-fam-extra {
                display: inline-flex;
                align-items: center;
                gap: 4px;
                font-size: 9.5px;
                color: #64748b;
                line-height: 1.25;
            }
            #${WRAPPER_ID} .pm-fam-extra svg {
                color: #be123c;
                flex-shrink: 0;
            }

            /* Modo Árvore Genealógica */
            #${WRAPPER_ID} .pm-fam-tree {
                display: flex;
                flex-direction: column;
                align-items: stretch;
            }
            #${WRAPPER_ID} .pm-fam-tier {
                display: flex;
                flex-direction: column;
                align-items: center;
            }
            #${WRAPPER_ID} .pm-fam-parents-row {
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 235px));
                justify-content: center;
                gap: 7px;
                width: 100%;
            }
            #${WRAPPER_ID} .pm-fam-parents-row.is-single {
                grid-template-columns: minmax(0, 250px);
            }
            #${WRAPPER_ID} .pm-fam-parents-row .pm-fam-card {
                width: 100%;
            }
            #${WRAPPER_ID} .pm-fam-stem {
                width: 2px;
                height: 16px;
                background: #bfc8d0;
                margin: 0 auto;
                position: relative;
            }
            #${WRAPPER_ID} .pm-fam-stem::after {
                content: "";
                position: absolute;
                bottom: -2px;
                left: 50%;
                width: 6px;
                height: 6px;
                border-radius: 50%;
                background: #94a3b8;
                transform: translateX(-50%);
            }
            #${WRAPPER_ID} .pm-fam-core {
                display: flex;
                align-items: stretch;
                justify-content: center;
                flex-wrap: wrap;
                gap: 8px;
                width: 100%;
                padding: 8px;
                background: #eef1f4;
                border: 1px solid #cfd6dc;
                border-radius: 8px;
            }
            #${WRAPPER_ID} .pm-fam-core .pm-fam-card {
                width: 245px;
                max-width: 100%;
            }
            #${WRAPPER_ID} .pm-fam-union {
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                gap: 3px;
                padding: 2px 6px;
                color: #be123c;
                flex-shrink: 0;
            }
            #${WRAPPER_ID} .pm-fam-union-heart {
                width: 24px;
                height: 24px;
                border-radius: 50%;
                background: #fbecef;
                border: 1px solid #ecc6cf;
                display: inline-flex;
                align-items: center;
                justify-content: center;
            }
            #${WRAPPER_ID} .pm-fam-union-date {
                font-size: 9px;
                font-weight: 600;
                color: #881337;
                text-align: center;
                white-space: nowrap;
            }
            #${WRAPPER_ID} .pm-fam-grid {
                display: grid;
                grid-template-columns: repeat(3, minmax(0, 1fr));
                gap: 7px;
                width: 100%;
            }
            @media (max-width: 680px) {
                #${WRAPPER_ID} .pm-fam-grid {
                    grid-template-columns: repeat(2, minmax(0, 1fr));
                }
            }
            @media (max-width: 440px) {
                #${WRAPPER_ID} .pm-fam-grid {
                    grid-template-columns: 1fr;
                }
            }
            #${ORIG_BTN_ID} {
                display: inline-flex;
                align-items: center;
                gap: 5px;
                margin: 6px 10px 4px 10px;
                padding: 3px 9px;
                border-radius: 5px;
                border: 1px solid #c5cdd2;
                background: #f7f8f9;
                color: #334155;
                font-size: 10.5px;
                font-weight: 600;
                cursor: pointer;
            }
            #${ORIG_BTN_ID}:hover {
                background: #eef2f5;
                border-color: #94a3b8;
            }
        `;
        document.head.appendChild(style);
    }

    function encontrarCaixaFamilia() {
        const ppmContent = document.getElementById('ppm-content');
        if (!ppmContent) return null;
        const boxes = Array.from(ppmContent.querySelectorAll('.box'));
        for (const box of boxes) {
            if (box.id === WRAPPER_ID || box.classList.contains('pm-ba-ignore')) continue;
            const h2 = box.querySelector(':scope > h2, h2');
            if (!h2) continue;
            if (REGEX_TITULO_FAMILIARES.test(limparTexto(h2.textContent))) {
                return box;
            }
        }
        return null;
    }

    function aplicarIconeTituloFamilia(box) {
        if (!box) return;
        const h2 = box.querySelector(':scope > h2, h2');
        if (!h2) return;
        if (h2.querySelector(`.${H2_ICON_CLASS}`)) return;
        const span = document.createElement('span');
        span.className = H2_ICON_CLASS;
        span.setAttribute('aria-hidden', 'true');
        span.innerHTML = SVG_FAMILIA_H2;
        h2.appendChild(span);
    }

    function identificarChaveSecao(texto) {
        const t = limparTexto(texto).replace(/:$/, '');
        if (/^(?:pais|parents)$/i.test(t)) return 'pais';
        if (/^(?:irm[ãa]os|siblings|brothers\s+and\s+sisters)$/i.test(t)) return 'irmaos';
        if (/^(?:c[ôo]njuges?|spouses?|partners?)$/i.test(t)) return 'conjuges';
        if (/^(?:filhos?\(?as?\)?|children)$/i.test(t)) return 'filhos';
        return '';
    }

    function extrairUrlRetrato(container) {
        if (!container) return '';
        const isBadUrl = (u) => !u || /tinyicon|report|warning|alert|spacer|blank|pixel|transparent/i.test(u);

        const imgs = Array.from(container.querySelectorAll('img')).filter(img => {
            const src = img.getAttribute('src') || img.src || '';
            if (isBadUrl(src)) return false;
            if (img.closest('a[href*="Report" i], a[onclick*="report" i]')) return false;
            const attrW = parseInt(img.getAttribute('width') || '0', 10);
            const w = img.naturalWidth || img.clientWidth || attrW;
            if (w > 0 && w <= 28) return false;
            return true;
        });
        if (imgs.length > 0) {
            return imgs[0].src || imgs[0].getAttribute('src') || '';
        }

        const bgNodes = Array.from(container.querySelectorAll('div, span, a')).filter(node => {
            if (node.classList.contains('idHolder')) return false;
            const bg = node.style.backgroundImage || getComputedStyle(node).backgroundImage;
            return bg && bg !== 'none' && bg.includes('url(') && !isBadUrl(bg);
        });
        if (bgNodes.length > 0) {
            const bg = bgNodes[0].style.backgroundImage || getComputedStyle(bgNodes[0]).backgroundImage;
            const m = bg.match(/url\(["']?([^"')]+)["']?\)/i);
            if (m && m[1]) return m[1];
        }
        return '';
    }

    function extrairLinhasDetalheMembro(cardEl, charLink) {
        const clone = cardEl.cloneNode(true);
        clone.querySelectorAll('.idHolder, script, style').forEach(n => n.remove());
        const html = String(clone.innerHTML || '');
        const partesBrutas = html
            .split(/<br\s*\/?>|<\/p>|<\/div>/i)
            .map(parte => {
                const tmp = document.createElement('div');
                tmp.innerHTML = parte;
                return limparTexto(tmp.textContent);
            })
            .filter(Boolean);

        const nomeChar = limparTexto(charLink.textContent);
        const linhas = [];
        for (let i = 0; i < partesBrutas.length; i++) {
            let linha = partesBrutas[i];
            if (!linha || linha === nomeChar || /^\d{5,}$/.test(linha)) continue;
            // Remove o nome se vier grudado no início da primeira linha
            if (linha.startsWith(nomeChar) && linha.length > nomeChar.length) {
                linha = limparTexto(linha.slice(nomeChar.length));
                if (!linha) continue;
            }
            // Junta rótulo terminando em ":" com o valor na linha seguinte (ex.: "Casados desde:" + "02/08/2025")
            if (/:$/.test(linha) && i + 1 < partesBrutas.length) {
                const proxima = partesBrutas[i + 1];
                if (proxima && !/:$/.test(proxima) && proxima !== nomeChar) {
                    linha = `${linha} ${proxima}`;
                    i++;
                }
            }
            linhas.push(linha);
        }

        let idade = null;
        let casadosDesde = '';
        const extras = [];

        for (const linha of linhas) {
            const mIdade = linha.match(/^(?:idade|age)\s*:?\s*(\d+)\b/i);
            if (mIdade) {
                idade = parseInt(mIdade[1], 10);
                continue;
            }
            const mCasados = linha.match(/^(?:casados?\s+desde|married\s+since)\s*:?\s*(.+)$/i);
            if (mCasados && mCasados[1]) {
                casadosDesde = limparTexto(mCasados[1]);
                continue;
            }
            extras.push(linha);
        }

        return { idade, casadosDesde, extras };
    }

    function extrairDadosFamilia(box) {
        const secoes = {
            pais: { chave: 'pais', titulo: 'Pais', membros: [], textoVazio: '' },
            irmaos: { chave: 'irmaos', titulo: 'Irmãos', membros: [], textoVazio: '' },
            conjuges: { chave: 'conjuges', titulo: 'Cônjuges', membros: [], textoVazio: '' },
            filhos: { chave: 'filhos', titulo: 'Filhos(as)', membros: [], textoVazio: '' }
        };

        const headers = [];
        const h2 = box.querySelector(':scope > h2, h2');
        Array.from(box.querySelectorAll('h3, h4, h5, dt, strong, b, p, div')).forEach(el => {
            if (el === h2 || el.closest('h2')) return;
            if (el.querySelector('a, h3, h4, h5, img, table')) return;
            const chave = identificarChaveSecao(el.textContent);
            if (!chave) return;
            // Evita registrar pai + filho se houver <p><b>Pais</b></p>
            if (headers.some(h => h.el.contains(el) || el.contains(h.el))) return;
            headers.push({ chave, el, tituloOriginal: limparTexto(el.textContent).replace(/:$/, '') });
        });

        headers.forEach(h => {
            if (secoes[h.chave] && h.tituloOriginal) {
                secoes[h.chave].titulo = h.tituloOriginal;
            }
        });

        const secaoNoPontoDom = (el) => {
            let encontrada = '';
            for (const h of headers) {
                const pos = h.el.compareDocumentPosition(el);
                if (pos & Node.DOCUMENT_POSITION_FOLLOWING) {
                    encontrada = h.chave;
                }
            }
            return encontrada;
        };

        // Coleta textos de seção vazia
        Array.from(box.querySelectorAll('p, div')).forEach(el => {
            if (el === h2 || el.closest('h2')) return;
            if (el.querySelector('a, img, table, h3, h4, h5')) return;
            if (headers.some(h => h.el === el || h.el.contains(el) || el.contains(h.el))) return;
            const txt = limparTexto(el.textContent);
            if (!txt || txt.length < 10) return;
            const chave = secaoNoPontoDom(el);
            if (chave && secoes[chave] && !secoes[chave].textoVazio) {
                if (/n[ãa]o h[áa] registro|n[ãa]o tem|sem |no record|no siblings|no parents|no spouse|no children|ado[çc][ãa]o/i.test(txt)) {
                    secoes[chave].textoVazio = txt;
                }
            }
        });

        // Coleta cada familiar isolando o menor container exclusivo para 1 personagem
        const cardsVistos = new Set();
        const links = Array.from(box.querySelectorAll('a[href*="/Character/"]')).filter(a => !a.closest('h2'));

        links.forEach((link, idx) => {
            let atual = link.parentElement;
            let cardEl = null;
            while (atual && atual !== box) {
                const hrefsUnicos = new Set(
                    Array.from(atual.querySelectorAll('a[href*="/Character/"]'))
                        .map(a => (a.getAttribute('href') || '').split(/[?#]/)[0].toLowerCase())
                );
                const contemHeader = headers.some(h => atual === h.el || atual.contains(h.el));
                if (hrefsUnicos.size === 1 && !contemHeader) {
                    cardEl = atual;
                    atual = atual.parentElement;
                } else {
                    break;
                }
            }
            cardEl = cardEl || link.parentElement || link;
            if (cardsVistos.has(cardEl)) return;
            cardsVistos.add(cardEl);

            const chave = secaoNoPontoDom(cardEl);
            if (!chave || !secoes[chave]) return;

            const linkTexto = Array.from(cardEl.querySelectorAll('a[href*="/Character/"]'))
                .find(a => limparTexto(a.textContent)) || link;
            const nome = limparTexto(linkTexto.textContent);
            if (!nome) return;
            const href = linkTexto.getAttribute('href') || '#';
            const fotoUrl = extrairUrlRetrato(cardEl);
            const { idade, casadosDesde, extras } = extrairLinhasDetalheMembro(cardEl, linkTexto);
            const ehNoivo = chave === 'conjuges' && extras.some(txt => /^(?:noivos?\(?as?\)?|engaged)$/i.test(txt));
            const extrasLimpos = ehNoivo
                ? extras.filter(txt => !/^(?:noivos?\(?as?\)?|engaged)$/i.test(txt))
                : extras;

            secoes[chave].membros.push({
                ordemOriginal: idx,
                secao: chave,
                ehNoivo,
                nome,
                href,
                fotoUrl,
                idade,
                casadosDesde,
                extras: extrasLimpos
            });
        });

        return {
            secoes
        };
    }

    function obterTituloSecao(chave) {
        if (chave === 'pais') return tUtils('Pais', 'Parents');
        if (chave === 'irmaos') return tUtils('Irmãos', 'Siblings');
        if (chave === 'conjuges') return tUtils('Cônjuges', 'Spouses');
        if (chave === 'filhos') return tUtils('Filhos(as)', 'Children');
        return '';
    }

    function rotuloVinculo(membro) {
        const chaveSecao = typeof membro === 'string' ? membro : membro.secao;
        if (chaveSecao === 'pais') return tUtils('Pai / Mãe', 'Parent');
        if (chaveSecao === 'irmaos') return tUtils('Irmão(ã)', 'Sibling');
        if (chaveSecao === 'conjuges') {
            return membro && membro.ehNoivo ? tUtils('Noivos(as)', 'Engaged') : tUtils('Cônjuge', 'Spouse');
        }
        if (chaveSecao === 'filhos') return tUtils('Filho(a)', 'Child');
        return '';
    }

    function ordenarMembros(membros, ordem) {
        const lista = [...membros];
        if (ordem === 'asc') {
            lista.sort((a, b) => {
                const ia = Number.isInteger(a.idade) ? a.idade : 9999;
                const ib = Number.isInteger(b.idade) ? b.idade : 9999;
                return ia - ib || a.ordemOriginal - b.ordemOriginal;
            });
        } else if (ordem === 'desc') {
            lista.sort((a, b) => {
                const ia = Number.isInteger(a.idade) ? a.idade : -1;
                const ib = Number.isInteger(b.idade) ? b.idade : -1;
                return ib - ia || a.ordemOriginal - b.ordemOriginal;
            });
        } else if (ordem === 'alpha') {
            lista.sort((a, b) => a.nome.localeCompare(b.nome, localeUtils(), { sensitivity: 'base' }));
        }
        return lista;
    }

    function criarFotoElemento(fotoUrl, altTexto) {
        const wrap = document.createElement('div');
        wrap.className = 'pm-fam-photo';
        if (fotoUrl) {
            const img = document.createElement('img');
            img.src = fotoUrl;
            img.alt = altTexto || '';
            img.loading = 'lazy';
            wrap.appendChild(img);
        } else {
            wrap.innerHTML = SVG_USER_FALLBACK;
        }
        return wrap;
    }

    function criarCardFamiliar(membro, ocultarDataConjugalNoCard = false) {
        const card = document.createElement('div');
        card.className = `pm-fam-card${membro.secao === 'conjuges' ? ' is-spouse' : ''}`;

        card.appendChild(criarFotoElemento(membro.fotoUrl, membro.nome));

        const info = document.createElement('div');
        info.className = 'pm-fam-info';

        const link = document.createElement('a');
        link.className = 'pm-fam-name';
        link.href = membro.href || '#';
        link.textContent = membro.nome;
        info.appendChild(link);

        const badges = document.createElement('div');
        badges.className = 'pm-fam-badges';

        const role = document.createElement('span');
        role.className = `pm-fam-role${membro.secao === 'conjuges' ? ' is-spouse' : ''}`;
        role.textContent = rotuloVinculo(membro);
        badges.appendChild(role);

        if (Number.isInteger(membro.idade)) {
            const age = document.createElement('span');
            age.className = 'pm-fam-age';
            age.textContent = `${membro.idade} ${membro.idade === 1 ? tUtils('ano', 'year') : tUtils('anos', 'years')}`;
            badges.appendChild(age);
        }
        info.appendChild(badges);

        if (membro.casadosDesde && !ocultarDataConjugalNoCard) {
            const extra = document.createElement('div');
            extra.className = 'pm-fam-extra';
            extra.innerHTML = `${SVG_CORACAO}<span>${tUtils('Desde', 'Since')} ${membro.casadosDesde}</span>`;
            info.appendChild(extra);
        }

        membro.extras.forEach(txt => {
            const extra = document.createElement('div');
            extra.className = 'pm-fam-extra';
            extra.textContent = txt;
            info.appendChild(extra);
        });

        card.appendChild(info);
        return card;
    }

    function criarTituloSecao(titulo, quantidade) {
        const head = document.createElement('div');
        head.className = 'pm-fam-sec-head';
        const label = document.createElement('span');
        label.textContent = titulo;
        head.appendChild(label);
        if (typeof quantidade === 'number') {
            const count = document.createElement('span');
            count.className = 'pm-fam-sec-count';
            count.textContent = String(quantidade);
            head.appendChild(count);
        }
        return head;
    }

    function renderizarConteudo(wrap, dados) {
        wrap.textContent = '';

        const layout = lerLayoutPreferido();
        const ordem = lerOrdemPreferida();
        const { pais, irmaos, conjuges, filhos } = dados.secoes;

        const totalMembros =
            pais.membros.length +
            irmaos.membros.length +
            conjuges.membros.length +
            filhos.membros.length;

        // Barra superior
        const topbar = document.createElement('div');
        topbar.className = 'pm-fam-topbar';

        const pills = document.createElement('div');
        pills.className = 'pm-fam-pills';
        [pais, irmaos, conjuges, filhos].forEach(sec => {
            const pill = document.createElement('span');
            pill.className = `pm-fam-pill${sec.membros.length === 0 ? ' is-empty' : ''}`;
            pill.textContent = `${obterTituloSecao(sec.chave)}: ${sec.membros.length}`;
            if (sec.membros.length === 0 && sec.textoVazio) {
                pill.title = sec.textoVazio;
            }
            pills.appendChild(pill);
        });
        topbar.appendChild(pills);

        const controls = document.createElement('div');
        controls.className = 'pm-fam-controls';

        if (filhos.membros.length > 1 || irmaos.membros.length > 1) {
            const select = document.createElement('select');
            select.className = 'pm-fam-sort';
            select.title = tUtils('Ordenar familiares', 'Sort family members');
            [
                { v: 'default', l: tUtils('Ordem do jogo', 'Game order') },
                { v: 'desc', l: tUtils('Mais velhos primeiro', 'Oldest first') },
                { v: 'asc', l: tUtils('Mais novos primeiro', 'Youngest first') },
                { v: 'alpha', l: tUtils('Nome (A–Z)', 'Name (A–Z)') }
            ].forEach(op => {
                const opt = document.createElement('option');
                opt.value = op.v;
                opt.textContent = op.l;
                if (op.v === ordem) opt.selected = true;
                select.appendChild(opt);
            });
            select.onchange = () => {
                salvarOrdemPreferida(select.value);
                renderizarConteudo(wrap, dados);
            };
            controls.appendChild(select);
        }

        const seg = document.createElement('div');
        seg.className = 'pm-fam-seg';
        [
            { id: 'tree', label: tUtils('Árvore', 'Tree') },
            { id: 'cards', label: tUtils('Cards', 'Cards') },
            { id: 'original', label: 'Original' }
        ].forEach(op => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.textContent = op.label;
            if (layout === op.id) btn.classList.add('active');
            btn.onclick = () => {
                salvarLayoutPreferido(op.id);
                if (op.id === 'original') {
                    mostrarOriginalComBotaoRetorno();
                } else {
                    renderizarConteudo(wrap, dados);
                }
            };
            seg.appendChild(btn);
        });
        controls.appendChild(seg);
        topbar.appendChild(controls);
        wrap.appendChild(topbar);

        if (totalMembros === 0) {
            const strip = document.createElement('div');
            strip.className = 'pm-fam-empty-strip';
            strip.textContent = tUtils('Nenhum familiar próximo registrado para este personagem.', 'No close family members recorded for this character.');
            wrap.appendChild(strip);
            return;
        }

        const paisOrd = pais.membros;
        const irmaosOrd = ordenarMembros(irmaos.membros, ordem);
        const conjugesOrd = conjuges.membros;
        const filhosOrd = ordenarMembros(filhos.membros, ordem);

        if (layout === 'cards') {
            [
                { sec: pais, lista: paisOrd },
                { sec: irmaos, lista: irmaosOrd },
                { sec: conjuges, lista: conjugesOrd },
                { sec: filhos, lista: filhosOrd }
            ].forEach(({ sec, lista }) => {
                if (lista.length === 0) return;
                wrap.appendChild(criarTituloSecao(obterTituloSecao(sec.chave), lista.length));
                const grid = document.createElement('div');
                grid.className = 'pm-fam-grid';
                lista.forEach(m => grid.appendChild(criarCardFamiliar(m, false)));
                wrap.appendChild(grid);
            });

            const vazios = [pais, irmaos, conjuges, filhos].filter(s => s.membros.length === 0);
            if (vazios.length > 0) {
                const strip = document.createElement('div');
                strip.className = 'pm-fam-empty-strip';
                strip.style.marginTop = '8px';
                strip.style.marginBottom = '0';
                vazios.forEach((sec, idx) => {
                    if (idx > 0) {
                        const sep = document.createElement('span');
                        sep.className = 'pm-fam-empty-sep';
                        sep.textContent = '·';
                        strip.appendChild(sep);
                    }
                    const item = document.createElement('span');
                    item.className = 'pm-fam-empty-item';
                    item.textContent = `${obterTituloSecao(sec.chave)}: ${tUtils('Nenhum', 'None')}`;
                    if (sec.textoVazio) item.title = sec.textoVazio;
                    strip.appendChild(item);
                });
                wrap.appendChild(strip);
            }
            return;
        }

        // Modo Árvore Genealógica
        const tree = document.createElement('div');
        tree.className = 'pm-fam-tree';

        const vaziosTopo = [pais, irmaos, conjuges].filter(s => s.membros.length === 0);
        if (vaziosTopo.length > 0) {
            const strip = document.createElement('div');
            strip.className = 'pm-fam-empty-strip';
            vaziosTopo.forEach((sec, idx) => {
                if (idx > 0) {
                    const sep = document.createElement('span');
                    sep.className = 'pm-fam-empty-sep';
                    sep.textContent = '·';
                    strip.appendChild(sep);
                }
                const item = document.createElement('span');
                item.className = 'pm-fam-empty-item';
                item.textContent = `${obterTituloSecao(sec.chave)}: ${sec.chave === 'pais' ? tUtils('Sem registro', 'No record') : tUtils('Nenhum', 'None')}`;
                if (sec.textoVazio) item.title = sec.textoVazio;
                strip.appendChild(item);
            });
            tree.appendChild(strip);
        }

        // Nível 1: Pais (lado a lado)
        if (paisOrd.length > 0) {
            const headPais = criarTituloSecao(obterTituloSecao(pais.chave), paisOrd.length);
            headPais.style.marginTop = '2px';
            tree.appendChild(headPais);

            const tierPais = document.createElement('div');
            tierPais.className = 'pm-fam-tier';
            const rowPais = document.createElement('div');
            rowPais.className = `pm-fam-parents-row${paisOrd.length === 1 ? ' is-single' : ''}`;
            paisOrd.forEach(p => rowPais.appendChild(criarCardFamiliar(p, false)));
            tierPais.appendChild(rowPais);

            if (conjugesOrd.length > 0 || filhosOrd.length > 0) {
                const stemDown = document.createElement('div');
                stemDown.className = 'pm-fam-stem';
                tierPais.appendChild(stemDown);
            }
            tree.appendChild(tierPais);
        }

        // Nível 2: Cônjuge(s) / Noivos(as)
        if (conjugesOrd.length > 0) {
            const headConj = criarTituloSecao(obterTituloSecao(conjuges.chave), conjugesOrd.length);
            headConj.style.marginTop = paisOrd.length > 0 ? '2px' : '4px';
            tree.appendChild(headConj);

            const core = document.createElement('div');
            core.className = 'pm-fam-core';
            conjugesOrd.forEach(conj => {
                core.appendChild(criarCardFamiliar(conj, false));
            });
            tree.appendChild(core);
        }

        // Mesma geração: Irmãos (quando existem)
        if (irmaosOrd.length > 0) {
            tree.appendChild(criarTituloSecao(obterTituloSecao(irmaos.chave), irmaosOrd.length));
            const gridIrmaos = document.createElement('div');
            gridIrmaos.className = 'pm-fam-grid';
            irmaosOrd.forEach(i => gridIrmaos.appendChild(criarCardFamiliar(i, false)));
            tree.appendChild(gridIrmaos);
        }

        // Nível 3: Filhos(as)
        if (filhosOrd.length > 0) {
            if (paisOrd.length > 0 || conjugesOrd.length > 0) {
                const stemFilhos = document.createElement('div');
                stemFilhos.className = 'pm-fam-stem';
                tree.appendChild(stemFilhos);
            }

            const headFilhos = criarTituloSecao(obterTituloSecao(filhos.chave), filhosOrd.length);
            headFilhos.style.marginTop = '2px';
            tree.appendChild(headFilhos);

            const gridFilhos = document.createElement('div');
            gridFilhos.className = 'pm-fam-grid';
            filhosOrd.forEach(f => gridFilhos.appendChild(criarCardFamiliar(f, false)));
            tree.appendChild(gridFilhos);
        }

        wrap.appendChild(tree);
    }

    function restaurarConteudoOriginal(box) {
        if (!box) return;
        const wrap = document.getElementById(WRAPPER_ID);
        if (wrap) wrap.remove();
        const btnOrig = document.getElementById(ORIG_BTN_ID);
        if (btnOrig) btnOrig.remove();

        Array.from(box.children).forEach(ch => {
            if (ch.dataset && ch.dataset.pmFamHidden === '1') {
                ch.style.removeProperty('display');
                delete ch.dataset.pmFamHidden;
            }
        });
    }

    function mostrarOriginalComBotaoRetorno() {
        const box = boxFamiliaCache || encontrarCaixaFamilia();
        if (!box) return;
        restaurarConteudoOriginal(box);

        if (lerModoVisualModulo('familia-arvore') !== 'adaptada') return;
        const h2 = box.querySelector(':scope > h2, h2');
        const btn = document.createElement('button');
        btn.id = ORIG_BTN_ID;
        btn.type = 'button';
        btn.className = 'pm-ba-ignore';
        btn.textContent = tUtils('Exibir árvore / cards adaptados', 'Show adapted tree / cards');
        btn.onclick = () => {
            salvarLayoutPreferido('tree');
            aplicarVisualAdaptado();
        };
        if (h2 && h2.parentNode === box) {
            box.insertBefore(btn, h2.nextSibling);
        } else {
            box.insertBefore(btn, box.firstChild);
        }
    }

    function aplicarVisualAdaptado() {
        if (!estaNaPaginaFamilia()) return;
        injetarEstilos();
        const box = boxFamiliaCache || encontrarCaixaFamilia();
        if (!box) return;
        boxFamiliaCache = box;
        aplicarIconeTituloFamilia(box);

        if (lerLayoutPreferido() === 'original') {
            mostrarOriginalComBotaoRetorno();
            return;
        }

        if (!dadosCache) {
            dadosCache = extrairDadosFamilia(box);
        }

        const btnOrig = document.getElementById(ORIG_BTN_ID);
        if (btnOrig) btnOrig.remove();

        const h2 = box.querySelector(':scope > h2, h2');
        Array.from(box.children).forEach(ch => {
            if (ch === h2 || ch.id === WRAPPER_ID || ch.id === ORIG_BTN_ID) return;
            if (ch.dataset.pmFamHidden !== '1') {
                ch.dataset.pmFamHidden = '1';
                ch.style.setProperty('display', 'none', 'important');
            }
        });

        let wrap = document.getElementById(WRAPPER_ID);
        if (!wrap) {
            wrap = document.createElement('div');
            wrap.id = WRAPPER_ID;
            wrap.className = 'pm-ba-ignore';
            box.appendChild(wrap);
        }
        renderizarConteudo(wrap, dadosCache);
    }

    function setModo(modo) {
        if (!estaNaPaginaFamilia()) return;
        const box = boxFamiliaCache || encontrarCaixaFamilia();
        if (!box) return;
        if (modo === 'adaptada') {
            aplicarVisualAdaptado();
        } else {
            restaurarConteudoOriginal(box);
        }
    }

    function init() {
        if (!document.body || !estaNaPaginaFamilia()) return;
        if (window.__PM_FAMILIA_ARVORE_LOADED__) return;
        window.__PM_FAMILIA_ARVORE_LOADED__ = true;

        injetarEstilos();
        if (lerModoVisualModulo('familia-arvore') === 'adaptada') {
            aplicarVisualAdaptado();
        }
    }

    return {
        init,
        setModo
    };
})();
