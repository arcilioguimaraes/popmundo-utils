import { sleep, parseHTML } from '../core/dom.js';
import { criarJanelaModuloDireita } from '../core/window.js';
import { tUtils, fmtUtils } from '../core/i18n.js';
import { fetchComFilaGlobal } from '../core/request-queue.js';
import { avaliarEquipamentoPreShow, calcularProgressoTurne } from '../core/band-utils.js';

// =========================================================================
// MÓDULO ISOLADO 2: Banda - Manutenção da banda (janela própria à direita)
// =========================================================================
export function criarModuloManutencaoBanda() {
    const COOLDOWN_MS = 1500;
    const ID_JANELA_MODULO = 'popmundo-modulo-manutencao-banda';
    const ID_MODAL_FUNDOS = 'popmundo-banda-fundos-modal';
    const ID_MODAL_POWER_BOOST = 'popmundo-banda-power-boost-modal';
    let manutencaoRodando = false;
    let instanciaAtiva = null;
    let infoBandaSalva = null;
    let infoBandaColetando = false;
    let modalEscBound = false;

    const ACOES_MANUTENCAO = [
        {
            get label() { return tUtils('Consertar equipamento', 'Repair equipment'); },
            linkTexts: ['Equipamento', 'Equipment'],
            routeHints: ['/Equipment/'],
            fallbackBase: '/World/Popmundo.aspx/Artist/Equipment/',
            buttonId: 'ctl00_cphLeftColumn_ctl01_btnRepairAll',
            buttonSelectors: [
                'input[id*="btnRepairEquipment"]',
                'button[id*="btnRepairEquipment"]',
                'input[name*="btnRepairEquipment"]',
                'button[name*="btnRepairEquipment"]',
                'input[id*="btnRepairAll"]',
                'button[id*="btnRepairAll"]',
                'input[name*="btnRepairAll"]',
                'button[name*="btnRepairAll"]'
            ],
            buttonTextPatterns: [
                /consertar equipamento/i,
                /repair equipment/i,
                /repair all/i,
                /consertar tudo/i,
                /reparar tudo/i
            ],
            registrarValorReparo: true
        },
        {
            get label() { return tUtils('Consertar transporte', 'Repair vehicle'); },
            linkTexts: ['Transporte', 'Vehicle'],
            routeHints: ['/Vehicle/'],
            fallbackBase: '/World/Popmundo.aspx/Artist/Vehicle/',
            buttonId: 'ctl00_cphLeftColumn_ctl01_btnRepairAll',
            buttonSelectors: [
                'input[id*="btnRepairVehicle"]',
                'button[id*="btnRepairVehicle"]',
                'input[name*="btnRepairVehicle"]',
                'button[name*="btnRepairVehicle"]',
                'input[id*="btnRepairAll"]',
                'button[id*="btnRepairAll"]',
                'input[name*="btnRepairAll"]',
                'button[name*="btnRepairAll"]'
            ],
            buttonTextPatterns: [
                /consertar ve[íi]culo/i,
                /repair vehicle/i,
                /repair all/i,
                /consertar tudo/i,
                /reparar tudo/i
            ],
            registrarValorReparo: true
        },
        {
            get label() { return tUtils('Entregar bônus', 'Give bonus'); },
            linkTexts: ['Equipe', 'Crew'],
            routeHints: ['/Crew/'],
            fallbackBase: '/World/Popmundo.aspx/Artist/Crew/',
            buttonId: 'ctl00_cphLeftColumn_ctl01_btnPayAll',
            buttonSelectors: [
                'input[id*="btnGiveBonus"]',
                'button[id*="btnGiveBonus"]',
                'input[name*="btnGiveBonus"]',
                'button[name*="btnGiveBonus"]',
                'input[id*="btnBonus"]',
                'button[id*="btnBonus"]',
                'input[id*="btnPayAll"]',
                'button[id*="btnPayAll"]',
                'input[name*="btnPayAll"]',
                'button[name*="btnPayAll"]'
            ],
            buttonTextPatterns: [
                /entregar b[oô]nus/i,
                /give bonus/i,
                /pay all/i,
                /pagar tudo/i,
                /pagar equipe/i,
                /pagar a equipe/i
            ],
            selectId: 'ctl00_cphLeftColumn_ctl01_ddlPayDays',
            selectSelectors: [
                'select[id*="ddlBonus"]',
                'select[name*="ddlBonus"]',
                'select[id*="Bonus"]',
                'select[name*="Bonus"]',
                'select[id*="ddlPayDays"]',
                'select[name*="ddlPayDays"]'
            ],
            exigirOpcaoSobrenatural: true
        }
    ];

    function limparTextoLocal(el) {
        return el ? el.textContent.replace(/\s+/g, ' ').trim() : '';
    }

    function extrairValorReparo(doc, botao) {
        const box = botao ? (botao.closest('.box, .boxcontent, table, form, div') || doc.body) : doc.body;
        const caixas = Array.from(doc.querySelectorAll('.box, .boxcontent'));
        for (const c of caixas) {
            const txt = limparTextoLocal(c);
            if (
                /consertar este ve[íi]culo/i.test(txt) ||
                /consertos e reparos/i.test(txt) ||
                /consertando equipamento de palco/i.test(txt) ||
                /mandar consertar o equipamento/i.test(txt) ||
                /repair this vehicle/i.test(txt) ||
                /repairs?\s+and\s+maintenance/i.test(txt) ||
                /repair(?:ing)?\s+(?:stage\s+)?equipment/i.test(txt)
            ) {
                const matchCusto = txt.match(/(?:ir[áa]\s+custar|will\s+cost(?:\s+you)?)\s+([0-9.,]+\s*(?:M\$|\$|€|£)?)/i) ||
                    txt.match(/([0-9.,]+\s*(?:M\$|\$|€|£))/i);
                if (matchCusto && matchCusto[1]) {
                    return matchCusto[1].trim();
                }
            }
        }
        const textoGeral = limparTextoLocal(box);
        const matchFallback = textoGeral.match(/([0-9.,]+\s*(?:M\$|\$|€|£))/i);
        return matchFallback && matchFallback[1] ? matchFallback[1].trim() : '';
    }

    function extrairIdArtistaDeDocumento(doc, pathnameAtual = '', permitirConteudoPrincipal = false) {
        const reRotaArtista = /\/Artist\/(?:(?:Equipment|Vehicle|Crew|PastPerformances|UpcomingPerformances)\/)?(\d+)(?:$|[?#\/])/i;
        if (pathnameAtual) {
            const matchPath = String(pathnameAtual).match(reRotaArtista);
            if (matchPath && matchPath[1]) return matchPath[1];
        }

        if (!doc) return '';

        const seletoresPrioritarios = [
            '#ppm-sidemenu a[href*="/Artist/"]',
            '#ctl00_cphRightColumn a[href*="/Artist/"]',
            '.sidemenu a[href*="/Artist/"]',
            '.menu a[href*="/Artist/"]'
        ];

        for (const sel of seletoresPrioritarios) {
            const linksMenu = Array.from(doc.querySelectorAll(sel));
            for (const a of linksMenu) {
                const href = String(a.getAttribute('href') || a.href || '');
                const m = href.match(reRotaArtista);
                if (m && m[1]) return m[1];
            }
        }

        if (permitirConteudoPrincipal) {
            const linksBandaPerfil = Array.from(doc.querySelectorAll('#ctl00_cphLeftColumn a[href*="/Artist/"], #ppm-content a[href*="/Artist/"]'));
            for (const a of linksBandaPerfil) {
                const href = String(a.getAttribute('href') || a.href || '');
                const m = href.match(/\/Artist\/(\d+)(?:$|[?#])/i);
                if (m && m[1]) return m[1];
            }
        }

        return '';
    }

    function ehPaginaProprioPersonagem(doc = document, pathnameAtual = window.location.pathname) {
        if (!doc) return false;
        const sidemenu = doc.getElementById('ppm-sidemenu');
        if (sidemenu) {
            return Boolean(sidemenu.querySelector('a[href*="/Character/Focus"], a[href*="/Character/Improve"], a[href*="/Character/Items"], a[href*="/Character/Economy"]'));
        }
        return /^\/World\/Popmundo\.aspx\/Character\/?$/i.test(String(pathnameAtual || ''));
    }

    function extrairIdPersonagemAtual() {
        const selectChar = document.querySelector(
            '#ctl00_cphTopColumn_ctl00_ddlCharacters, ' +
            'select[id*="ddlCharacter" i], ' +
            'select[name*="ddlCharacter" i], ' +
            '#ppm-header select'
        );
        if (selectChar && selectChar.options && selectChar.selectedIndex >= 0) {
            const opt = selectChar.options[selectChar.selectedIndex];
            const valOpt = String(opt && opt.value ? opt.value : '').trim();
            if (/^\d+$/.test(valOpt) && Number(valOpt) > 0) {
                return valOpt;
            }
        }

        if (ehPaginaProprioPersonagem(document, window.location.pathname)) {
            const matchPath = window.location.pathname.match(/\/Character\/(?:Offers|Items|Relationships|Skills|Diary|Economy|Agenda|Attributes|Statistics|Blog|Bookmarks)?\/?(\d+)(?:$|[?#\/])/i);
            if (matchPath && matchPath[1]) return matchPath[1];

            const linksMenu = Array.from(document.querySelectorAll('#ppm-sidemenu a[href*="/Character/"], #ctl00_cphRightColumn a[href*="/Character/"], .sidemenu a[href*="/Character/"], .menu a[href*="/Character/"]'));
            for (const a of linksMenu) {
                const href = String(a.getAttribute('href') || a.href || '');
                const m = href.match(/\/Character\/(?:Offers|Items|Relationships|Skills|Diary|Economy|Agenda|Attributes|Statistics|Blog|Bookmarks)?\/?(\d+)(?:$|[?#])/i);
                if (m && m[1]) return m[1];
            }
        }

        return '';
    }

    function obterChaveContextoAtual() {
        const charId = extrairIdPersonagemAtual();
        const artistIdDireto = extrairIdArtistaDeDocumento(document, window.location.pathname, false);
        return `${charId || 'proprio-char'}:${artistIdDireto || 'via-char'}`;
    }

    function estaNaTelaLoginOuEscolhaPersonagem() {
        const path = String(window.location?.pathname || '').toLowerCase();
        if (
            /\/(?:login|default|portal|register|choosecharacter)\.aspx/i.test(path) ||
            /\/choosecharacter\b|\/login\b/i.test(path)
        ) {
            return true;
        }
        if (typeof document !== 'undefined' && document.querySelector?.('input[type="password"]')) {
            return true;
        }
        return false;
    }

    async function resolverIdArtistaPersonagemAtual() {
        if (estaNaTelaLoginOuEscolhaPersonagem()) return '';
        const artistIdDireto = extrairIdArtistaDeDocumento(document, window.location.pathname, false);
        if (artistIdDireto) return artistIdDireto;

        // Sempre consulta /World/Popmundo.aspx/Character (sem ID da URL atual),
        // pois se o usuário estiver vendo o perfil de outro personagem, a página sem ID
        // continua abrindo o personagem logado e sua respectiva banda.
        const urlChar = new URL('/World/Popmundo.aspx/Character', window.location.origin).href;

        try {
            const { html, urlFinal } = await buscarPaginaBackground(urlChar);
            const docChar = parseHTML(html);
            let pathnameFinal = '';
            try {
                pathnameFinal = new URL(urlFinal, window.location.origin).pathname;
            } catch (_) {}

            const artistIdChar = extrairIdArtistaDeDocumento(docChar, pathnameFinal, true);
            if (artistIdChar) return artistIdChar;
        } catch (_) {}

        return '';
    }

    function encontrarLinkBanda(acao, artistIdResolvido = '') {
        const alvosTexto = (acao.linkTexts || []).map(t => String(t).trim().toLowerCase());
        const hintsRota = (acao.routeHints || []).map(r => String(r).toLowerCase());
        const linksMenu = Array.from(document.querySelectorAll('#ppm-sidemenu a[href], #ctl00_cphRightColumn a[href], .sidemenu a[href], .menu a[href]'));

        const porTexto = linksMenu.find(a => alvosTexto.includes(limparTextoLocal(a).toLowerCase()));
        if (porTexto && porTexto.href) {
            return porTexto.href;
        }

        const porRota = linksMenu.find(a => {
            const hrefLower = String(a.href || '').toLowerCase();
            return hintsRota.some(h => hrefLower.includes(h));
        });
        if (porRota && porRota.href) {
            return porRota.href;
        }

        const artistId = artistIdResolvido || extrairIdArtistaDeDocumento(document, window.location.pathname);
        const rotaComId = artistId ? `${acao.fallbackBase.replace(/\/+$/, '')}/${artistId}` : acao.fallbackBase;
        return new URL(rotaComId, window.location.origin).href;
    }

    function normalizarPercentualPowerBoost(textoOuNum) {
        const m = String(textoOuNum ?? '').match(/(\d{1,3})\s*%?/);
        if (!m || !m[1]) return null;
        const n = Math.max(0, Math.min(100, parseInt(m[1], 10)));
        if (Number.isNaN(n)) return null;
        return `${n}%`;
    }

    function extrairDrawProgressBarPct(scope) {
        if (!scope) return null;
        let source = '';
        if (typeof scope.querySelectorAll === 'function') {
            const scripts = Array.from(scope.querySelectorAll('script'));
            if (scripts.length) {
                source = scripts.map(s => s.textContent || '').join('\n');
            }
        }
        if (!source && typeof scope.innerHTML === 'string') {
            source = scope.innerHTML;
        }
        if (!source && typeof scope.textContent === 'string') {
            source = scope.textContent;
        }
        const m = String(source || '').match(/\bdrawProgressBar\s*\(\s*(-?\d{1,3}(?:[.,]\d+)?)/i);
        if (!m || !m[1]) return null;
        const val = parseFloat(m[1].replace(',', '.'));
        if (Number.isNaN(val)) return null;
        return normalizarPercentualPowerBoost(Math.round(val));
    }

    function textoVisivelSemScriptsLocal(el) {
        if (!el) return '';
        if (typeof el.cloneNode === 'function' && typeof el.querySelectorAll === 'function') {
            try {
                const clone = el.cloneNode(true);
                if (clone && typeof clone.querySelectorAll === 'function') {
                    Array.from(clone.querySelectorAll('script, style')).forEach(s => s.remove());
                    return limparTextoLocal(clone);
                }
            } catch (_) {}
        }
        return String(el.textContent || '')
            .replace(/\bdrawProgressBar\s*\([^)]*\)/gi, ' ')
            .replace(/\s+/g, ' ')
            .trim();
    }

    function extrairPercentualDeBarraOuContainerBoost(node) {
        if (!node) return null;

        const pctDraw = extrairDrawProgressBarPct(node);
        if (pctDraw) return pctDraw;

        if (typeof node.querySelector === 'function') {
            const bar = node.querySelector('div[class*="rogressBar" i]');
            if (bar) {
                const barTxt = textoVisivelSemScriptsLocal(bar);
                const mBarTxt = barTxt.match(/(\d{1,3})\s*%/);
                if (mBarTxt && mBarTxt[1]) return normalizarPercentualPowerBoost(mBarTxt[1]);

                const sortBar = bar.querySelector ? bar.querySelector('.sortkey') : null;
                if (sortBar) {
                    const pctSort = normalizarPercentualPowerBoost(limparTextoLocal(sortBar));
                    if (pctSort) return pctSort;
                }

                const titleBar = bar.getAttribute ? bar.getAttribute('title') : '';
                const mTitleBar = String(titleBar || '').match(/(\d{1,3})\s*%/);
                if (mTitleBar && mTitleBar[1]) return normalizarPercentualPowerBoost(mTitleBar[1]);

                const fillBar = bar.querySelector ? bar.querySelector('[class*="fill" i], [aria-valuenow]') : null;
                if (fillBar) {
                    const aria = fillBar.getAttribute ? fillBar.getAttribute('aria-valuenow') : '';
                    if (aria !== null && aria !== '' && /^\d{1,3}$/.test(String(aria).trim())) {
                        return normalizarPercentualPowerBoost(aria);
                    }
                    const styleFill = fillBar.getAttribute ? fillBar.getAttribute('style') : '';
                    const mFill = String(styleFill || '').match(/width\s*:\s*(\d{1,3})\s*%/i);
                    if (mFill && mFill[1]) return normalizarPercentualPowerBoost(mFill[1]);
                }
            }

            const sortKey = node.querySelector('.sortkey');
            if (sortKey) {
                const rawSort = limparTextoLocal(sortKey);
                if (/^\d{1,3}$/.test(rawSort)) return normalizarPercentualPowerBoost(rawSort);
            }
        }

        const txtVis = textoVisivelSemScriptsLocal(node);
        const mTxt = txtVis.match(/(\d{1,3})\s*%/);
        if (mTxt && mTxt[1]) return normalizarPercentualPowerBoost(mTxt[1]);

        if (typeof node.querySelectorAll === 'function') {
            const subAttrs = Array.from(node.querySelectorAll('[title*="%"], [aria-valuenow]'));
            for (const sub of subAttrs) {
                const cand = (sub.getAttribute && (sub.getAttribute('title') || sub.getAttribute('aria-valuenow'))) || '';
                const mCand = String(cand).match(/(\d{1,3})\s*%?/);
                if (mCand && mCand[1]) return normalizarPercentualPowerBoost(mCand[1]);
            }
        }

        return null;
    }

    function extrairPercentualPowerBoost(doc) {
        if (!doc || typeof doc.querySelector !== 'function') return null;

        // 1) Card transformado na página do artista (.pm-as-card / .pm-as-boost-pct / .pm-as-boost-track)
        const elPct = doc.querySelector('.pm-as-boost-pct');
        if (elPct) {
            const pct = normalizarPercentualPowerBoost(limparTextoLocal(elPct));
            if (pct) return pct;
        }

        const elTrack = doc.querySelector('.pm-as-boost-track');
        if (elTrack) {
            const attrTitle = elTrack.getAttribute ? elTrack.getAttribute('title') : '';
            const pctTitle = normalizarPercentualPowerBoost(attrTitle);
            if (pctTitle) return pctTitle;
            const fill = elTrack.querySelector ? elTrack.querySelector('.pm-as-boost-fill') : null;
            const styleAttr = fill && fill.getAttribute ? fill.getAttribute('style') : '';
            const mWidth = String(styleAttr || '').match(/width\s*:\s*(\d{1,3})\s*%/i);
            if (mWidth && mWidth[1]) {
                return normalizarPercentualPowerBoost(mWidth[1]);
            }
        }

        // 2) Link oficial #ctl00_cphLeftColumn_ctl01_lnkBoost e sua célula/linha na página do artista
        const lnkBoost = doc.querySelector('#ctl00_cphLeftColumn_ctl01_lnkBoost, a[href*="/Artist/Boost"], a[href*="/Artist/PowerBoost"]');
        if (lnkBoost) {
            const tdOuCard = (typeof lnkBoost.closest === 'function' && lnkBoost.closest('.pm-as-card, td, tr')) || lnkBoost.parentElement;
            const alvos = [];
            if (tdOuCard) alvos.push(tdOuCard);
            if (tdOuCard && tdOuCard.tagName === 'TD' && tdOuCard.previousElementSibling) {
                alvos.push(tdOuCard.previousElementSibling);
            }
            if (lnkBoost.parentElement && lnkBoost.parentElement !== tdOuCard) {
                alvos.push(lnkBoost.parentElement);
            }
            for (const alvo of alvos) {
                const pctAlvo = extrairPercentualDeBarraOuContainerBoost(alvo);
                if (pctAlvo) return pctAlvo;
            }
        }

        // 3) Página /Artist/Boost/<id> ou tabela padrão com "Power boost" (sem confundir width:100% de layout!)
        const scope = doc.querySelector('#ctl00_cphLeftColumn, #ppm-content') || doc.body;
        if (scope && typeof scope.querySelectorAll === 'function') {
            const elementosBoost = Array.from(scope.querySelectorAll('[id*="Boost" i], [class*="boost" i], div[class*="rogressBar" i], tr, p, div'));
            for (const el of elementosBoost) {
                if (!el || (el.children && el.children.length > 6)) continue;
                const txt = textoVisivelSemScriptsLocal(el);
                const attrTitle = el.getAttribute ? el.getAttribute('title') : '';
                const clsStr = `${el.id || ''} ${el.className || ''}`;
                const temContextoBoost = /power\s*boost/i.test(txt) || /boost/i.test(clsStr);
                if (!temContextoBoost) continue;

                const pctDraw = extrairDrawProgressBarPct(el);
                if (pctDraw) return pctDraw;

                const mTxt = txt.match(/(\d{1,3})\s*%/);
                if (mTxt && mTxt[1]) return normalizarPercentualPowerBoost(mTxt[1]);

                const mTitle = String(attrTitle || '').match(/(\d{1,3})\s*%/);
                if (mTitle && mTitle[1]) return normalizarPercentualPowerBoost(mTitle[1]);

                const ariaVal = el.getAttribute ? el.getAttribute('aria-valuenow') : '';
                if (ariaVal !== null && ariaVal !== '' && /^\d{1,3}$/.test(String(ariaVal).trim())) {
                    return normalizarPercentualPowerBoost(ariaVal);
                }

                if (/fill/i.test(clsStr)) {
                    const styleAttr = el.getAttribute ? el.getAttribute('style') : '';
                    const mStyle = String(styleAttr || '').match(/width\s*:\s*(\d{1,3})\s*%/i);
                    if (mStyle && mStyle[1]) return normalizarPercentualPowerBoost(mStyle[1]);
                }
            }
        }

        return null;
    }

    function encontrarUrlPowerBoost(doc, artistId = '') {
        if (doc && typeof doc.querySelector === 'function') {
            const lnkBoost = doc.querySelector('#ctl00_cphLeftColumn_ctl01_lnkBoost, a[href*="/Artist/Boost/"], a[href*="/Artist/Boost"], a[href*="/Artist/PowerBoost/"], a[href*="/Artist/PowerBoost"]');
            if (lnkBoost) {
                const href = lnkBoost.getAttribute ? (lnkBoost.getAttribute('href') || lnkBoost.href) : lnkBoost.href;
                if (href) {
                    try {
                        return new URL(href, window.location.origin).href;
                    } catch (_) {}
                }
            }
        }
        if (artistId) {
            return new URL(`/World/Popmundo.aspx/Artist/Boost/${artistId}`, window.location.origin).href;
        }
        return '';
    }

    function extrairInfoBandaDoDocumento(doc, artistId = '') {
        if (!doc) {
            return { dinheiro: null, genero: null, ranking: null, powerBoost: null, urlPowerBoost: '' };
        }

        const scope = doc.querySelector('#ctl00_cphLeftColumn, #ppm-content') || doc.body;
        const textoEscopo = limparTextoLocal(scope);

        let dinheiro = null;
        const spansMoeda = Array.from(scope.querySelectorAll('span, div, td, a, strong, p'));
        for (const el of spansMoeda) {
            if (el.children.length > 2) continue;
            const txt = limparTextoLocal(el);
            const matchDinheiro = txt.match(/^([0-9]{1,3}(?:[.,][0-9]{3})*(?:,[0-9]{2})?\s*(?:M\$|\$|€|£))$/i);
            if (matchDinheiro && matchDinheiro[1]) {
                dinheiro = matchDinheiro[1].trim();
                break;
            }
        }

        if (!dinheiro) {
            const matchNoTexto = textoEscopo.match(/([0-9]{1,3}(?:[.,][0-9]{3})*(?:,[0-9]{2})?\s*(?:M\$|\$|€|£))/i);
            if (matchNoTexto && matchNoTexto[1]) {
                dinheiro = matchNoTexto[1].trim();
            }
        }

        let ranking = null;
        let genero = null;

        const matchParadas = textoEscopo.match(/(?:número\s+)?#(\d+)\s+(?:nas\s+paradas\s+de|in\s+the\s+.*?charts\s+for)\s+([A-Za-zÀ-ÿ0-9\s&/'-]+?)(?:[.,;]|$)/i);
        if (matchParadas) {
            if (matchParadas[1]) ranking = `#${matchParadas[1].trim()}`;
            if (matchParadas[2]) genero = matchParadas[2].trim();
        }

        const linksGenero = Array.from(scope.querySelectorAll('a[href*="Chart" i], a[href*="Genre" i]'));
        for (const link of linksGenero) {
            const txtLink = limparTextoLocal(link);
            const parentTxt = limparTextoLocal(link.parentElement);
            if (txtLink && /paradas|chart/i.test(parentTxt)) {
                if (!genero) genero = txtLink;
                const matchRank = parentTxt.match(/#(\d+)/);
                if (!ranking && matchRank && matchRank[1]) {
                    ranking = `#${matchRank[1].trim()}`;
                }
                break;
            }
        }

        if (!ranking) {
            const matchHash = textoEscopo.match(/#(\d{1,6})\b/);
            if (matchHash && matchHash[1]) {
                ranking = `#${matchHash[1].trim()}`;
            }
        }

        const powerBoost = extrairPercentualPowerBoost(doc);
        const urlPowerBoost = encontrarUrlPowerBoost(doc, artistId);

        return { dinheiro, genero, ranking, powerBoost, urlPowerBoost };
    }

    function dinheiroEstaZerado(valorDinheiro) {
        if (!valorDinheiro) return false;
        const somenteNumeros = String(valorDinheiro)
            .replace(/M\$|\$|€|£/gi, '')
            .replace(/\./g, '')
            .replace(',', '.')
            .trim();
        const num = parseFloat(somenteNumeros);
        return !Number.isNaN(num) && num <= 0;
    }

    function coletarDadosFormulario(doc, form, valoresExtras = {}) {
        const body = new URLSearchParams();
        const campos = form.querySelectorAll('input, select, textarea');
        campos.forEach(el => {
            const nome = el.getAttribute('name');
            if (!nome) return;
            const tipo = String(el.getAttribute('type') || '').toLowerCase();
            if ((tipo === 'checkbox' || tipo === 'radio') && !el.checked) return;
            if (tipo === 'submit' || tipo === 'button' || tipo === 'image') return;

            body.set(nome, el.value ?? '');
        });

        const camposOcultos = [
            '__EVENTTARGET',
            '__EVENTARGUMENT',
            '__VIEWSTATE',
            '__VIEWSTATEGENERATOR',
            '__EVENTVALIDATION',
            '__PREVIOUSPAGE'
        ];
        camposOcultos.forEach(nome => {
            const el = doc.querySelector(`input[name="${nome}"]`);
            if (el && !body.has(nome)) {
                body.set(nome, el.value || '');
            }
        });

        Object.entries(valoresExtras).forEach(([chave, val]) => {
            if (chave) body.set(chave, val);
        });

        return body;
    }

    async function buscarPaginaBackground(url) {
        const res = await fetchComFilaGlobal(url, { credentials: 'include' }, { minGapMs: 850, retryOnRateLimit: true });
        if (res.status === 429 || res.status === 503) {
            throw new Error(fmtUtils('Servidor limitou requisições (HTTP {status}). Pausado com segurança.', 'Server rate-limited requests (HTTP {status}). Paused safely.', { status: res.status }));
        }
        if (!res.ok) {
            throw new Error(fmtUtils('Falha ao abrir página (HTTP {status})', 'Failed to open page (HTTP {status})', { status: res.status }));
        }
        const html = await res.text();
        return { html, urlFinal: res.url || url };
    }

    async function enviarFormularioBackground(url, body) {
        const res = await fetchComFilaGlobal(url, {
            method: 'POST',
            credentials: 'include',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded'
            },
            body: body.toString()
        }, { minGapMs: 900, retryOnRateLimit: false });
        if (res.status === 429 || res.status === 503) {
            throw new Error(fmtUtils('Servidor limitou requisições (HTTP {status}). Pausado com segurança.', 'Server rate-limited requests (HTTP {status}). Paused safely.', { status: res.status }));
        }
        if (!res.ok) {
            throw new Error(fmtUtils('Falha ao enviar ação (HTTP {status})', 'Failed to submit action (HTTP {status})', { status: res.status }));
        }
        const html = await res.text();
        return { html, urlFinal: res.url || url };
    }

    function resolverActionFormulario(form, urlBase) {
        const action = form && typeof form.getAttribute === 'function' ? form.getAttribute('action') : '';
        if (action && action.trim()) {
            try {
                return new URL(action.trim(), urlBase || window.location.origin).href;
            } catch (_) {}
        }
        return urlBase;
    }

    function encontrarUrlFundos(doc, artistId = '') {
        if (doc && typeof doc.querySelectorAll === 'function') {
            const linksConteudo = Array.from(doc.querySelectorAll('#ppm-content a[href], #ctl00_cphLeftColumn a[href], #ppm-sidemenu a[href], a[href]'));

            // 1) Link exato do saldo da banda na página do artista (ex: "21.016.749,60 M$")
            const linkPorSaldo = linksConteudo.find(a => {
                const href = String(a.getAttribute('href') || a.href || '');
                if (!/\/Artist\//i.test(href)) return false;
                if (/\/Artist\/\d+\/?(?:$|[?#])/i.test(href)) return false;
                const txt = limparTextoLocal(a);
                return /[0-9.,]+\s*(?:M\$|\$|€|£)/i.test(txt);
            });
            if (linkPorSaldo) {
                try {
                    return new URL(linkPorSaldo.getAttribute('href') || linkPorSaldo.href, window.location.origin).href;
                } catch (_) {}
            }

            // 2) Link por padrão de rota financeira do artista
            const linkPorRota = linksConteudo.find(a => {
                const href = String(a.getAttribute('href') || a.href || '');
                return /\/Artist\/(?:Economy|Economics|ArtistEconomics|ManageFunds|Funds|Cash|Money|Finance|DistributeMoney)(?:\/|$|\?)/i.test(href) ||
                    /\/(?:Economy|Economics|ManageFunds)\//i.test(href);
            });
            if (linkPorRota) {
                try {
                    return new URL(linkPorRota.getAttribute('href') || linkPorRota.href, window.location.origin).href;
                } catch (_) {}
            }

            // 3) Link por texto descritivo no menu/conteúdo
            const linkPorTexto = linksConteudo.find(a => {
                const href = String(a.getAttribute('href') || a.href || '');
                if (!/\/Artist\//i.test(href)) return false;
                const txt = limparTextoLocal(a);
                return /^(?:gerenciar fundos|manage funds|finan[çc]as|finances|economia|economy|fundos|funds)$/i.test(txt);
            });
            if (linkPorTexto) {
                try {
                    return new URL(linkPorTexto.getAttribute('href') || linkPorTexto.href, window.location.origin).href;
                } catch (_) {}
            }
        }
        return '';
    }

    function listarCandidatosUrlFundos(artistId, urlDescoberta = '') {
        const candidatos = [];
        const adicionar = (u) => {
            if (!u) return;
            try {
                const abs = new URL(u, window.location.origin).href;
                if (!candidatos.includes(abs)) candidatos.push(abs);
            } catch (_) {}
        };
        adicionar(urlDescoberta);
        if (artistId) {
            [
                `/World/Popmundo.aspx/Artist/Economy/${artistId}`,
                `/World/Popmundo.aspx/Artist/ManageFunds/${artistId}`,
                `/World/Popmundo.aspx/Artist/Economics/${artistId}`,
                `/World/Popmundo.aspx/Artist/ArtistEconomics/${artistId}`,
                `/World/Popmundo.aspx/Artist/Funds/${artistId}`,
                `/World/Popmundo.aspx/Artist/Money/${artistId}`
            ].forEach(adicionar);
        }
        return candidatos;
    }

    function extrairDinheiroPersonagemDoDocumento(doc) {
        if (!doc || typeof doc.querySelector !== 'function') return '';

        // 1) Balão adaptado da visão geral do personagem (.pm-cr-cash-card)
        const cardAdaptado = doc.querySelector('.pm-cr-cash-card');
        if (cardAdaptado) {
            const val = extrairMoedaDoTexto(limparTextoLocal(cardAdaptado));
            if (val) return val;
        }

        // 2) Tabela padrão da visão geral do personagem (ícone TinyIcon_Cash)
        const imgCash = doc.querySelector('img[src*="TinyIcon_Cash"]');
        if (imgCash) {
            const trCash = typeof imgCash.closest === 'function' ? imgCash.closest('tr') : null;
            if (trCash) {
                const val = extrairMoedaDoTexto(limparTextoLocal(trCash));
                if (val) return val;
            }
        }

        // 3) Link de economia do personagem
        const linkEcon = doc.querySelector('#ppm-content a[href*="/Character/Economy"], #ppm-content a[href*="/Character/Economics"], a[href*="/Character/Economy/"]');
        if (linkEcon) {
            const val = extrairMoedaDoTexto(limparTextoLocal(linkEcon));
            if (val) return val;
        }

        return '';
    }

    async function resolverDinheiroPersonagemAtual() {
        const naTela = extrairDinheiroPersonagemDoDocumento(document);
        if (naTela) return naTela;

        const charId = extrairIdPersonagemAtual();
        const urlChar = charId
            ? new URL(`/World/Popmundo.aspx/Character/${charId}`, window.location.origin).href
            : new URL('/World/Popmundo.aspx/Character', window.location.origin).href;

        try {
            const { html } = await buscarPaginaBackground(urlChar);
            return extrairDinheiroPersonagemDoDocumento(parseHTML(html));
        } catch (_) {
            return '';
        }
    }

    function extrairMoedaDoTexto(texto, padroesPreferenciais = []) {
        const txt = String(texto || '');
        for (const rx of padroesPreferenciais) {
            const m = txt.match(rx);
            if (m && m[1]) return m[1].trim();
        }
        const fallback = txt.match(/([0-9]{1,3}(?:[.,][0-9]{3})*(?:,[0-9]{2}|\.[0-9]{2})?\s*(?:M\$|\$|€|£))/i);
        return fallback && fallback[1] ? fallback[1].trim() : '';
    }

    function encontrarInputTextoNaCaixa(box) {
        if (!box || typeof box.querySelectorAll !== 'function') return null;
        const inputs = Array.from(box.querySelectorAll('input'));
        return inputs.find(el => {
            const tipo = String(el.getAttribute('type') || 'text').toLowerCase();
            return tipo === 'text' || tipo === 'number';
        }) || null;
    }

    function encontrarBotaoSubmitNaCaixa(box, padraoTexto = null) {
        if (!box || typeof box.querySelectorAll !== 'function') return null;
        const botoes = Array.from(box.querySelectorAll('input[type="submit"], input[type="button"], button'));
        if (padraoTexto) {
            const porTexto = botoes.find(el => padraoTexto.test(`${el.value || ''} ${el.textContent || ''}`.trim()));
            if (porTexto) return porTexto;
        }
        return botoes.find(el => String(el.getAttribute('type') || '').toLowerCase() !== 'button') || botoes[0] || null;
    }

    function analisarPaginaFundos(doc, urlBase = '', saldoFallbackBanda = '', saldoFallbackChar = '') {
        const caixas = Array.from(doc.querySelectorAll('#ppm-content .box, .box'));
        const formGeral = doc.querySelector('form');

        let boxDist = null;
        let boxInv = null;

        for (const box of caixas) {
            const h2Txt = limparTextoLocal(box.querySelector('h2'));
            const btnsTxt = Array.from(box.querySelectorAll('input[type="submit"], button'))
                .map(b => `${b.value || ''} ${b.textContent || ''}`)
                .join(' ');

            if (!boxDist && (/insira a quantia a distribuir|enter (?:the )?amount to distribute/i.test(h2Txt) || /distribuir dinheiro|distribute money/i.test(btnsTxt))) {
                boxDist = box;
                continue;
            }
            if (!boxInv && (/quanto voc[êe] quer investir|how much do you want to invest/i.test(h2Txt) || /transferir dinheiro|transfer money/i.test(btnsTxt))) {
                boxInv = box;
            }
        }

        // Fallback direto pelo botão de ação caso a estrutura HTML varie
        if (!boxDist) {
            const botoesTodos = Array.from(doc.querySelectorAll('input[type="submit"], button'));
            const btnDistFallback = botoesTodos.find(el => /distribuir\s+dinheiro|distribute\s+money/i.test(`${el.value || ''} ${el.textContent || ''}`));
            if (btnDistFallback && typeof btnDistFallback.closest === 'function') {
                boxDist = btnDistFallback.closest('.box, fieldset, div');
            }
        }
        if (!boxInv) {
            const botoesTodos = Array.from(doc.querySelectorAll('input[type="submit"], button'));
            const btnInvFallback = botoesTodos.find(el => /transferir\s+dinheiro|transfer\s+money/i.test(`${el.value || ''} ${el.textContent || ''}`));
            if (btnInvFallback && typeof btnInvFallback.closest === 'function') {
                boxInv = btnInvFallback.closest('.box, fieldset, div');
            }
        }

        const txtDist = limparTextoLocal(boxDist);
        const saldoBanda = extrairMoedaDoTexto(txtDist, [
            /(?:artista tem|artist has)\s+([0-9.,]+\s*(?:M\$|\$|€|£))/i,
            /([0-9.,]+\s*(?:M\$|\$|€|£))\s+(?:dispon[íi]ve|available)/i
        ]) || saldoFallbackBanda || '';

        const inputDist = encontrarInputTextoNaCaixa(boxDist);
        const btnDist = encontrarBotaoSubmitNaCaixa(boxDist, /distribuir|distribute/i);
        const inputNameDist = inputDist ? (inputDist.getAttribute('name') || inputDist.getAttribute('id') || '') : '';
        const btnNameDist = btnDist ? (btnDist.getAttribute('name') || btnDist.getAttribute('id') || '') : '';
        const btnValDist = btnDist ? (btnDist.getAttribute('value') || limparTextoLocal(btnDist) || 'Distribuir dinheiro') : '';
        const podeDistribuir = Boolean(
            boxDist &&
            inputDist && !inputDist.disabled && !inputDist.readOnly &&
            btnDist && !botaoEstaDesabilitado(btnDist) &&
            inputNameDist && btnNameDist
        );

        const txtInv = limparTextoLocal(boxInv);
        const saldoPersonagem = extrairMoedaDoTexto(txtInv, [
            /(?:voc[êe] tem|you have)\s+([0-9.,]+\s*(?:M\$|\$|€|£))/i
        ]) || saldoFallbackChar || '';

        const inputInv = encontrarInputTextoNaCaixa(boxInv);
        const btnInv = encontrarBotaoSubmitNaCaixa(boxInv, /transferir|transfer|invest/i);
        const inputNameInv = inputInv ? (inputInv.getAttribute('name') || inputInv.getAttribute('id') || '') : '';
        const btnNameInv = btnInv ? (btnInv.getAttribute('name') || btnInv.getAttribute('id') || '') : '';
        const btnValInv = btnInv ? (btnInv.getAttribute('value') || limparTextoLocal(btnInv) || 'Transferir dinheiro') : '';
        const podeInvestir = Boolean(
            boxInv &&
            inputInv && !inputInv.disabled && !inputInv.readOnly &&
            btnInv && !botaoEstaDesabilitado(btnInv) &&
            inputNameInv && btnNameInv
        );

        return {
            doc,
            urlBase,
            encontrouCaixasFundos: Boolean(boxDist || boxInv),
            form: (btnDist && btnDist.closest && btnDist.closest('form')) || (btnInv && btnInv.closest && btnInv.closest('form')) || formGeral,
            saldoBanda,
            saldoPersonagem,
            podeDistribuir,
            podeInvestir,
            distribuir: {
                form: (btnDist && btnDist.closest && btnDist.closest('form')) || (inputDist && inputDist.closest && inputDist.closest('form')) || formGeral,
                inputName: inputNameDist,
                btnName: btnNameDist,
                btnVal: btnValDist
            },
            investir: {
                form: (btnInv && btnInv.closest && btnInv.closest('form')) || (inputInv && inputInv.closest && inputInv.closest('form')) || formGeral,
                inputName: inputNameInv,
                btnName: btnNameInv,
                btnVal: btnValInv
            }
        };
    }

    function listarCandidatosUrlPowerBoost(artistId, urlDescoberta = '') {
        const candidatos = [];
        const adicionar = (u) => {
            if (!u) return;
            try {
                const abs = new URL(u, window.location.origin).href;
                if (!candidatos.includes(abs)) candidatos.push(abs);
            } catch (_) {}
        };
        adicionar(urlDescoberta);
        if (artistId) {
            adicionar(`/World/Popmundo.aspx/Artist/Boost/${artistId}`);
        }
        return candidatos;
    }

    function analisarPaginaPowerBoost(doc, urlBase = '', percentualFallback = '') {
        const formGeral = doc.querySelector('form');
        const selectEl = doc.querySelector('#ctl00_cphLeftColumn_ctl01_ddlBoostType, select[id*="ddlBoostType"], select[name*="ddlBoostType"]');

        let btnEl = doc.querySelector('#ctl00_cphLeftColumn_ctl01_btnReleaseBoost, input[id*="btnReleaseBoost"], input[name*="btnReleaseBoost"], button[id*="btnReleaseBoost"]');
        if (!btnEl) {
            const botoes = Array.from(doc.querySelectorAll('input[type="submit"], input[type="button"], button'));
            btnEl = botoes.find(el => /usar\s+power\s+boost|release\s+power\s+boost|use\s+power\s+boost/i.test(`${el.value || ''} ${el.textContent || ''}`)) || null;
        }

        const selectName = selectEl ? (selectEl.getAttribute('name') || selectEl.getAttribute('id') || '') : '';
        const btnName = btnEl ? (btnEl.getAttribute('name') || btnEl.getAttribute('id') || '') : '';
        const btnVal = btnEl ? (btnEl.getAttribute('value') || limparTextoLocal(btnEl) || 'Usar power boost!') : '';

        const opcoes = selectEl
            ? Array.from(selectEl.options || []).map(o => ({
                value: String(o.value ?? ''),
                text: limparTextoLocal(o),
                disabled: Boolean(o.disabled)
            }))
            : [];

        const temOpcaoValida = opcoes.some(o => o.value !== '' && o.value !== '0' && !o.disabled);
        const podeUsar = Boolean(
            selectEl &&
            !selectEl.disabled &&
            btnEl &&
            !botaoEstaDesabilitado(btnEl) &&
            selectName &&
            btnName &&
            temOpcaoValida
        );

        const percentual = extrairPercentualPowerBoost(doc) || normalizarPercentualPowerBoost(percentualFallback) || '';

        let mensagemBloqueio = '';
        if (!podeUsar) {
            const caixas = Array.from(doc.querySelectorAll('#ppm-content .box, .box'));
            for (const c of caixas) {
                const txt = limparTextoLocal(c);
                if (/power\s*boost/i.test(txt) && !/power\s*boost\s+atual/i.test(txt)) {
                    mensagemBloqueio = txt;
                    break;
                }
            }
        }

        return {
            doc,
            urlBase,
            encontrouPagina: Boolean(percentual || selectEl || btnEl || /power\s*boost/i.test(limparTextoLocal(doc.querySelector('#ppm-content') || doc.body))),
            form: (btnEl && btnEl.closest && btnEl.closest('form')) || (selectEl && selectEl.closest && selectEl.closest('form')) || formGeral,
            percentual,
            selectName,
            btnName,
            btnVal,
            opcoes,
            podeUsar,
            mensagemBloqueio
        };
    }

    function extrairNotificacaoSucessoHtml(htmlResposta) {
        const docResp = parseHTML(htmlResposta);
        const seletores = [
            '.notification-success',
            '.notificationSuccess',
            '.notification-real',
            '#ppm-notifications .notification',
            '#ctl00_cphTopColumn_ctl00_divNotifications div'
        ];
        for (const sel of seletores) {
            const el = docResp.querySelector(sel);
            if (el) {
                const txt = limparTextoLocal(el);
                if (txt && txt.length > 2) return txt;
            }
        }
        return '';
    }

    function verificarErroNaRespostaHtml(htmlResposta) {
        const docResp = parseHTML(htmlResposta);
        const validationSummary = docResp.querySelector('.validation-summary-errors, [id*="ValidationSummary"]');
        if (validationSummary) {
            const txt = limparTextoLocal(validationSummary);
            if (txt) return txt;
        }

        const alertas = docResp.querySelectorAll('.error, .alert-danger, .validationMessage');
        for (const el of alertas) {
            const txt = limparTextoLocal(el);
            if (txt && txt.length > 2) return txt;
        }

        return null;
    }

    function encontrarBotaoManutencao(doc, acao) {
        if (Array.isArray(acao.buttonTextPatterns) && acao.buttonTextPatterns.length) {
            const candidatos = Array.from(doc.querySelectorAll('input[type="submit"], input[type="button"], button'));
            const porRotulo = candidatos.find(el => {
                const txt = `${el.value || ''} ${el.textContent || ''}`.trim();
                return acao.buttonTextPatterns.some(rx => rx.test(txt));
            });
            if (porRotulo) return porRotulo;
        }
        if (acao.buttonId) {
            const direto = doc.getElementById(acao.buttonId);
            if (direto) return direto;
        }
        if (Array.isArray(acao.buttonSelectors)) {
            for (const sel of acao.buttonSelectors) {
                const el = doc.querySelector(sel);
                if (el) return el;
            }
        }
        return null;
    }

    function encontrarSelectBonus(doc, acao) {
        const selects = Array.from(doc.querySelectorAll('select'));
        for (const sel of selects) {
            const temSobrenatural = Array.from(sel.options || []).some(o =>
                /sobrenatural|supernatural/i.test(`${o.textContent || ''} ${o.value || ''}`)
            );
            if (temSobrenatural) {
                return sel;
            }
        }

        if (Array.isArray(acao.selectSelectors)) {
            for (const sel of acao.selectSelectors) {
                const el = doc.querySelector(sel);
                if (el) return el;
            }
        }
        if (acao.selectId) {
            const direto = doc.getElementById(acao.selectId);
            if (direto) return direto;
        }
        return null;
    }

    function botaoEstaDesabilitado(botao) {
        if (!botao) return true;
        if (botao.disabled) return true;
        const ariaDisabled = String(botao.getAttribute('aria-disabled') || '').toLowerCase();
        if (ariaDisabled === 'true') return true;
        const cls = String(botao.className || '').toLowerCase();
        if (/\bdisabled\b/.test(cls)) return true;
        return false;
    }

    function montar(opcoes = {}) {
        if (instanciaAtiva && typeof instanciaAtiva.desmontar === 'function') {
            instanciaAtiva.desmontar();
        }

        const janelaShell = criarJanelaModuloDireita(
            ID_JANELA_MODULO,
            tUtils('Banda - Manutenção da banda', 'Band - Band maintenance'),
            '#34d399',
            () => {
                if (instanciaAtiva) instanciaAtiva.desmontar();
                if (typeof opcoes.onFechar === 'function') opcoes.onFechar();
            }
        );
        if (!janelaShell) return null;

        const corpo = document.createElement('div');

        const statusBox = document.createElement('div');
        statusBox.textContent = tUtils('Pronto para rodar em plano de fundo.', 'Ready to run in the background.');
        statusBox.style.cssText = [
            'background:#232836',
            'border:1px solid #394157',
            'border-left:3px solid #34d399',
            'border-radius:7px',
            'padding:6px 9px',
            'margin-bottom:8px',
            'font-size:11px',
            'font-weight:600',
            'color:#ffffff'
        ].join(';');

        const balaoDinheiro = document.createElement('div');
        balaoDinheiro.id = 'pm-banda-saldo-btn';
        balaoDinheiro.setAttribute('role', 'button');
        balaoDinheiro.setAttribute('tabindex', '0');
        balaoDinheiro.title = tUtils(
            'Clique para gerenciar fundos (distribuir ou investir dinheiro)',
            'Click to manage funds (distribute or invest money)'
        );
        balaoDinheiro.style.cssText = [
            'background:rgba(16, 185, 129, 0.14)',
            'border:1px solid rgba(52, 211, 153, 0.5)',
            'border-radius:8px',
            'padding:7px 9px',
            'margin-bottom:6px',
            'text-align:center',
            'cursor:pointer',
            'transition:transform 0.12s ease, filter 0.12s ease'
        ].join(';');

        const rotuloDinheiro = document.createElement('span');
        rotuloDinheiro.textContent = tUtils('Saldo atual da banda ▾', 'Current band balance ▾');
        rotuloDinheiro.style.cssText = [
            'display:block',
            'font-size:10px',
            'font-weight:600',
            'color:#cbd5e1',
            'margin-bottom:2px'
        ].join(';');

        const valorDinheiroEl = document.createElement('strong');
        valorDinheiroEl.textContent = '…';
        valorDinheiroEl.style.cssText = [
            'display:block',
            'font-size:14px',
            'font-weight:700',
            'color:#34d399',
            'line-height:1.2'
        ].join(';');

        const dicaDinheiroEl = document.createElement('span');
        dicaDinheiroEl.textContent = tUtils('Clique para gerenciar fundos', 'Click to manage funds');
        dicaDinheiroEl.style.cssText = [
            'display:block',
            'font-size:9.5px',
            'font-weight:500',
            'color:#94a3b8',
            'margin-top:2px'
        ].join(';');

        balaoDinheiro.appendChild(rotuloDinheiro);
        balaoDinheiro.appendChild(valorDinheiroEl);
        balaoDinheiro.appendChild(dicaDinheiroEl);

        balaoDinheiro.addEventListener('mouseenter', () => {
            balaoDinheiro.style.filter = 'brightness(1.08)';
        });
        balaoDinheiro.addEventListener('mouseleave', () => {
            balaoDinheiro.style.filter = '';
        });

        const linhaInfoInferior = document.createElement('div');
        linhaInfoInferior.style.cssText = [
            'display:grid',
            'grid-template-columns:1fr 1fr',
            'gap:6px',
            'margin-bottom:10px'
        ].join(';');

        function criarBalaoSecundario(rotulo, corBorda, corFundo, corTexto) {
            const balao = document.createElement('div');
            balao.style.cssText = [
                `background:${corFundo}`,
                `border:1px solid ${corBorda}`,
                'border-radius:8px',
                'padding:6px 8px',
                'text-align:center',
                'min-width:0'
            ].join(';');

            const lbl = document.createElement('span');
            lbl.textContent = rotulo;
            lbl.style.cssText = [
                'display:block',
                'font-size:10px',
                'font-weight:600',
                'color:#cbd5e1',
                'margin-bottom:2px'
            ].join(';');

            const val = document.createElement('strong');
            val.textContent = '—';
            val.style.cssText = [
                'display:block',
                'font-size:12px',
                'font-weight:700',
                `color:${corTexto}`,
                'white-space:nowrap',
                'overflow:hidden',
                'text-overflow:ellipsis'
            ].join(';');

            balao.appendChild(lbl);
            balao.appendChild(val);
            return { balao, val };
        }

        const balaoGenero = criarBalaoSecundario(
            tUtils('Gênero', 'Genre'),
            'rgba(56, 189, 248, 0.5)',
            'rgba(12, 74, 110, 0.25)',
            '#7dd3fc'
        );
        const balaoRanking = criarBalaoSecundario(
            tUtils('Ranking', 'Rank'),
            'rgba(250, 204, 21, 0.5)',
            'rgba(113, 63, 18, 0.24)',
            '#facc15'
        );

        linhaInfoInferior.appendChild(balaoGenero.balao);
        linhaInfoInferior.appendChild(balaoRanking.balao);

        const balaoPowerBoost = document.createElement('div');
        balaoPowerBoost.id = 'pm-banda-power-boost-btn';
        balaoPowerBoost.setAttribute('role', 'button');
        balaoPowerBoost.setAttribute('tabindex', '0');
        balaoPowerBoost.title = tUtils(
            'Clique para abrir a janela do Power Boost do artista',
            'Click to open the artist Power Boost window'
        );
        balaoPowerBoost.style.cssText = [
            'background:rgba(113, 63, 18, 0.22)',
            'border:1px solid rgba(250, 204, 21, 0.45)',
            'border-radius:8px',
            'padding:7px 9px',
            'margin-bottom:8px',
            'cursor:pointer',
            'transition:transform 0.12s ease, filter 0.12s ease'
        ].join(';');

        const linhaTopoBoost = document.createElement('div');
        linhaTopoBoost.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:5px;';

        const rotuloBoost = document.createElement('span');
        rotuloBoost.textContent = tUtils('⚡ Power Boost ▾', '⚡ Power Boost ▾');
        rotuloBoost.style.cssText = 'font-size:10.5px;font-weight:700;color:#cbd5e1;';

        const valorPowerBoostEl = document.createElement('strong');
        valorPowerBoostEl.id = 'pm-banda-power-boost-val';
        valorPowerBoostEl.textContent = '…';
        valorPowerBoostEl.style.cssText = 'font-size:13px;font-weight:700;color:#facc15;';

        linhaTopoBoost.appendChild(rotuloBoost);
        linhaTopoBoost.appendChild(valorPowerBoostEl);

        const trilhaBoostEl = document.createElement('div');
        trilhaBoostEl.style.cssText = [
            'width:100%',
            'height:6px',
            'background:#12151d',
            'border:1px solid rgba(250, 204, 21, 0.35)',
            'border-radius:999px',
            'overflow:hidden',
            'margin-bottom:4px'
        ].join(';');

        const preenchimentoBoostEl = document.createElement('div');
        preenchimentoBoostEl.id = 'pm-banda-power-boost-fill';
        preenchimentoBoostEl.style.cssText = [
            'width:0%',
            'height:100%',
            'background:linear-gradient(90deg, #ca8a04, #facc15)',
            'transition:width 0.2s ease'
        ].join(';');
        trilhaBoostEl.appendChild(preenchimentoBoostEl);

        const dicaBoostEl = document.createElement('span');
        dicaBoostEl.textContent = tUtils('Clique para abrir Power Boost', 'Click to open Power Boost');
        dicaBoostEl.style.cssText = 'display:block;text-align:center;font-size:9.5px;font-weight:500;color:#94a3b8;';

        balaoPowerBoost.appendChild(linhaTopoBoost);
        balaoPowerBoost.appendChild(trilhaBoostEl);
        balaoPowerBoost.appendChild(dicaBoostEl);

        balaoPowerBoost.addEventListener('mouseenter', () => {
            balaoPowerBoost.style.filter = 'brightness(1.08)';
        });
        balaoPowerBoost.addEventListener('mouseleave', () => {
            balaoPowerBoost.style.filter = '';
        });

        linhaInfoInferior.style.marginBottom = '6px';

        const bannerPreShow = document.createElement('div');
        bannerPreShow.id = 'pm-banda-pre-show-alerta';
        bannerPreShow.style.cssText = 'display:none;border-radius:7px;padding:6px 9px;margin-bottom:8px;font-size:10.5px;line-height:1.35;font-weight:600;';

        function lerShowsCapturadosLocal() {
            try {
                if (typeof GM_getValue === 'function') {
                    const rawGm = GM_getValue('popmundo_shows_capturados_v1', null);
                    if (rawGm) {
                        const arrGm = typeof rawGm === 'string' ? JSON.parse(rawGm) : rawGm;
                        if (Array.isArray(arrGm)) return arrGm;
                    }
                }
                const rawLs = localStorage.getItem('popmundo_shows_capturados_v1');
                if (rawLs) {
                    const arrLs = JSON.parse(rawLs);
                    if (Array.isArray(arrLs)) return arrLs;
                }
            } catch (_) {}
            return [];
        }

        function atualizarBannerPreShowETurne(info) {
            const parts = [];
            let severity = 'info';
            const eq = info?.equipStatus;
            if (eq && eq.precisaReparo && eq.proximoShow) {
                severity = 'danger';
                parts.push(
                    `⚠️ ${fmtUtils(
                        'Equipamento precisa de reparo antes do show de {dt} em {cid} ({mot})!',
                        'Equipment needs repair before the {dt} show in {cid} ({mot})!',
                        {
                            dt: eq.proximoShow.dataHora || '—',
                            cid: eq.proximoShow.cidade || eq.proximoShow.local || '—',
                            mot: eq.motivoEquipamento || tUtils('reparo pendente', 'repair pending')
                        }
                    )}`
                );
            } else if (eq && eq.precisaReparo) {
                severity = 'warn';
                parts.push(`🛠️ ${eq.motivoEquipamento || tUtils('Equipamento precisando de reparo.', 'Equipment needs repair.')}`);
            }

            const shows = lerShowsCapturadosLocal();
            if (shows.length > 0) {
                const prog = calcularProgressoTurne(shows);
                const turneMsg = prog.proximoMarco !== null
                    ? fmtUtils('🗺️ Turnê: {v} cidade(s) · faltam {f} para {m} cidades', '🗺️ Tour: {v} city(ies) · {f} left for {m} cities', { v: prog.totalVisitadas, f: prog.faltamParaMarco, m: prog.proximoMarco })
                    : fmtUtils('🗺️ Turnê: {v} cidade(s) · conquistas até 35 completas!', '🗺️ Tour: {v} city(ies) · achievements up to 35 complete!', { v: prog.totalVisitadas });
                parts.push(turneMsg);
            }

            if (!parts.length) {
                bannerPreShow.style.display = 'none';
                bannerPreShow.innerHTML = '';
                return;
            }
            const pal = severity === 'danger'
                ? { bg: 'rgba(127, 29, 29, 0.38)', border: 'rgba(248, 113, 113, 0.78)', color: '#fecaca' }
                : (severity === 'warn'
                    ? { bg: 'rgba(120, 53, 15, 0.36)', border: 'rgba(251, 191, 36, 0.65)', color: '#fde68a' }
                    : { bg: 'rgba(16, 185, 129, 0.14)', border: 'rgba(52, 211, 153, 0.45)', color: '#a7f3d0' });
            bannerPreShow.style.background = pal.bg;
            bannerPreShow.style.border = `1px solid ${pal.border}`;
            bannerPreShow.style.color = pal.color;
            bannerPreShow.style.display = 'block';
            bannerPreShow.innerHTML = parts.map(p => `<div>${String(p).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</div>`).join('');
        }

        function aplicarInfoBanda(info) {
            const dinheiroTexto = info.dinheiro || tUtils('Sem informação', 'No info');
            valorDinheiroEl.textContent = dinheiroTexto;

            if (dinheiroEstaZerado(info.dinheiro)) {
                balaoDinheiro.style.background = 'rgba(127, 29, 29, 0.34)';
                balaoDinheiro.style.borderColor = 'rgba(248, 113, 113, 0.75)';
                valorDinheiroEl.style.color = '#fca5a5';
            } else {
                balaoDinheiro.style.background = 'rgba(16, 185, 129, 0.14)';
                balaoDinheiro.style.borderColor = 'rgba(52, 211, 153, 0.5)';
                valorDinheiroEl.style.color = '#34d399';
            }

            balaoGenero.val.textContent = info.genero || '—';
            balaoRanking.val.textContent = info.ranking || '—';

            const pctNorm = normalizarPercentualPowerBoost(info.powerBoost);
            const pctNum = pctNorm ? parseInt(pctNorm, 10) : 0;
            valorPowerBoostEl.textContent = pctNorm || '—';
            preenchimentoBoostEl.style.width = `${pctNorm ? pctNum : 0}%`;

            if (pctNum >= 100) {
                balaoPowerBoost.style.background = 'rgba(161, 98, 7, 0.28)';
                balaoPowerBoost.style.borderColor = 'rgba(250, 204, 21, 0.85)';
                valorPowerBoostEl.style.color = '#fde047';
                preenchimentoBoostEl.style.background = 'linear-gradient(90deg, #eab308, #fef08a)';
                dicaBoostEl.textContent = tUtils('Pronto! Clique para usar Power Boost', 'Ready! Click to use Power Boost');
            } else {
                balaoPowerBoost.style.background = 'rgba(113, 63, 18, 0.20)';
                balaoPowerBoost.style.borderColor = 'rgba(250, 204, 21, 0.40)';
                valorPowerBoostEl.style.color = '#facc15';
                preenchimentoBoostEl.style.background = 'linear-gradient(90deg, #ca8a04, #facc15)';
                dicaBoostEl.textContent = tUtils('Clique para abrir Power Boost', 'Click to open Power Boost');
            }

            atualizarBannerPreShowETurne(info);
        }

        async function carregarStatusEquipPreShow(artistId) {
            if (!artistId) return null;
            try {
                const urlEquip = new URL(`/World/Popmundo.aspx/Artist/Equipment/${artistId}`, window.location.origin).href;
                const urlUpcoming = new URL(`/World/Popmundo.aspx/Artist/UpcomingPerformances/${artistId}`, window.location.origin).href;
                const [resEq, resUp] = await Promise.all([
                    buscarPaginaBackground(urlEquip).catch(() => null),
                    buscarPaginaBackground(urlUpcoming).catch(() => null)
                ]);
                const docEq = resEq ? parseHTML(resEq.html) : null;
                const docUp = resUp ? parseHTML(resUp.html) : null;
                return avaliarEquipamentoPreShow(docEq, docUp);
            } catch (_) {
                return null;
            }
        }

        async function carregarPercentualPowerBoostFallback(artistId, urlDescoberta = '') {
            const candidatos = listarCandidatosUrlPowerBoost(artistId, urlDescoberta);
            for (const urlBoost of candidatos) {
                try {
                    const { html, urlFinal } = await buscarPaginaBackground(urlBoost);
                    const docBoost = parseHTML(html);
                    const pct = extrairPercentualPowerBoost(docBoost);
                    if (pct) {
                        return { powerBoost: pct, urlPowerBoost: urlFinal || urlBoost };
                    }
                } catch (_) {}
            }
            return { powerBoost: null, urlPowerBoost: urlDescoberta || '' };
        }

        async function carregarInfoBandaNaAbertura() {
            if (estaNaTelaLoginOuEscolhaPersonagem()) {
                aplicarInfoBanda({ dinheiro: null, genero: null, ranking: null, powerBoost: null, urlPowerBoost: '', artistId: null, urlFundos: '', equipStatus: null, contexto: 'login' });
                return;
            }
            const contextoAtual = obterChaveContextoAtual();
            const naPaginaArtista = /^\/World\/Popmundo\.aspx\/Artist\/\d+(?:$|[?#])/i.test(window.location.pathname);
            if (infoBandaSalva && infoBandaSalva.contexto === contextoAtual) {
                if (naPaginaArtista) {
                    const pctLive = extrairPercentualPowerBoost(document);
                    if (pctLive) infoBandaSalva.powerBoost = pctLive;
                }
                aplicarInfoBanda(infoBandaSalva);
                return;
            }
            if (infoBandaColetando) return;
            infoBandaColetando = true;

            try {
                const artistIdAtual = await resolverIdArtistaPersonagemAtual();

                if (naPaginaArtista) {
                    const dados = extrairInfoBandaDoDocumento(document, artistIdAtual);
                    const urlFundos = encontrarUrlFundos(document, artistIdAtual);
                    infoBandaSalva = { ...dados, artistId: artistIdAtual || null, urlFundos, equipStatus: null, contexto: contextoAtual };
                    aplicarInfoBanda(infoBandaSalva);
                    if (!infoBandaSalva.powerBoost && artistIdAtual) {
                        const boostFallback = await carregarPercentualPowerBoostFallback(artistIdAtual, infoBandaSalva.urlPowerBoost);
                        if (boostFallback.powerBoost) infoBandaSalva.powerBoost = boostFallback.powerBoost;
                        if (boostFallback.urlPowerBoost) infoBandaSalva.urlPowerBoost = boostFallback.urlPowerBoost;
                        aplicarInfoBanda(infoBandaSalva);
                    }
                    if (artistIdAtual) {
                        infoBandaSalva.equipStatus = await carregarStatusEquipPreShow(artistIdAtual);
                        aplicarInfoBanda(infoBandaSalva);
                    }
                    return;
                }

                if (!artistIdAtual) {
                    infoBandaSalva = { dinheiro: null, genero: null, ranking: null, powerBoost: null, urlPowerBoost: '', artistId: null, urlFundos: '', equipStatus: null, contexto: contextoAtual };
                    aplicarInfoBanda(infoBandaSalva);
                    return;
                }

                const urlArtista = new URL(`/World/Popmundo.aspx/Artist/${artistIdAtual}`, window.location.origin).href;
                const { html } = await buscarPaginaBackground(urlArtista);
                const docArtista = parseHTML(html);
                const dados = extrairInfoBandaDoDocumento(docArtista, artistIdAtual);
                const urlFundos = encontrarUrlFundos(docArtista, artistIdAtual);
                infoBandaSalva = { ...dados, artistId: artistIdAtual, urlFundos, equipStatus: null, contexto: contextoAtual };
                aplicarInfoBanda(infoBandaSalva);
                if (!infoBandaSalva.powerBoost) {
                    const boostFallback = await carregarPercentualPowerBoostFallback(artistIdAtual, infoBandaSalva.urlPowerBoost);
                    if (boostFallback.powerBoost) infoBandaSalva.powerBoost = boostFallback.powerBoost;
                    if (boostFallback.urlPowerBoost) infoBandaSalva.urlPowerBoost = boostFallback.urlPowerBoost;
                    aplicarInfoBanda(infoBandaSalva);
                }
                infoBandaSalva.equipStatus = await carregarStatusEquipPreShow(artistIdAtual);
                aplicarInfoBanda(infoBandaSalva);
            } catch (_) {
                infoBandaSalva = { dinheiro: null, genero: null, ranking: null, powerBoost: null, urlPowerBoost: '', artistId: null, urlFundos: '', equipStatus: null, contexto: contextoAtual };
                aplicarInfoBanda(infoBandaSalva);
            } finally {
                infoBandaColetando = false;
            }
        }

        function fecharModalPorId(idModal) {
            const modalAntigo = document.getElementById(idModal);
            if (modalAntigo && modalAntigo.parentNode) {
                modalAntigo.parentNode.removeChild(modalAntigo);
            }
        }

        function fecharModalFundos() {
            fecharModalPorId(ID_MODAL_FUNDOS);
        }

        async function abrirModalFundos() {
            fecharModalFundos();
            fecharModalPowerBoost();

            const alvo = document.body || document.documentElement;
            if (!alvo) return;

            const modal = document.createElement('div');
            modal.id = ID_MODAL_FUNDOS;
            modal.setAttribute('data-pm-utils-window', '1');
            modal.style.cssText = [
                'position:fixed',
                'top:50%',
                'left:50%',
                'transform:translate(-50%,-50%)',
                'width:390px',
                'max-width:calc(100vw - 24px)',
                'max-height:85vh',
                'z-index:2147483647',
                'background:#181b22',
                'color:#ffffff',
                'border:1px solid #3c4459',
                'border-radius:12px',
                'box-shadow:0 16px 40px rgba(0,0,0,0.65)',
                'display:flex',
                'flex-direction:column',
                'overflow:hidden',
                'font-family:"Segoe UI",system-ui,-apple-system,Arial,sans-serif',
                'font-size:12px',
                'box-sizing:border-box'
            ].join(';');

            const hdr = document.createElement('div');
            hdr.className = 'pmw-shell-hdr';
            hdr.style.cssText = [
                'display:flex',
                'align-items:center',
                'justify-content:space-between',
                'gap:8px',
                'padding:10px 12px',
                'background:#232732',
                'border-bottom:1px solid #2e3442',
                'cursor:move',
                'user-select:none'
            ].join(';');

            const hdrLeft = document.createElement('div');
            hdrLeft.style.cssText = 'display:flex;align-items:center;gap:7px;min-width:0;';

            const hdrIcon = document.createElement('span');
            hdrIcon.className = 'pmw-shell-icon';
            hdrIcon.textContent = '💰';
            hdrIcon.style.cssText = [
                'width:22px',
                'height:22px',
                'border-radius:6px',
                'background:rgba(52, 211, 153, 0.16)',
                'border:1px solid rgba(52, 211, 153, 0.45)',
                'color:#34d399',
                'display:inline-flex',
                'align-items:center',
                'justify-content:center',
                'font-size:12px',
                'flex-shrink:0'
            ].join(';');

            const hdrTitle = document.createElement('span');
            hdrTitle.className = 'pmw-shell-title';
            hdrTitle.textContent = tUtils('Gerenciar fundos da banda', 'Manage band funds');
            hdrTitle.style.cssText = 'font-size:13px;font-weight:700;color:#ffffff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';

            const btnFecharModal = document.createElement('button');
            btnFecharModal.id = 'pm-banda-fundos-close';
            btnFecharModal.className = 'pmw-shell-btn pmw-shell-close';
            btnFecharModal.type = 'button';
            btnFecharModal.textContent = '×';
            btnFecharModal.title = tUtils('Fechar', 'Close');
            btnFecharModal.style.cssText = [
                'width:26px',
                'height:24px',
                'display:inline-flex',
                'align-items:center',
                'justify-content:center',
                'background:#3a1f24',
                'color:#fecdd3',
                'border:1px solid #7c3541',
                'border-radius:6px',
                'font-size:13px',
                'font-weight:700',
                'cursor:pointer',
                'flex-shrink:0'
            ].join(';');

            hdrLeft.appendChild(hdrIcon);
            hdrLeft.appendChild(hdrTitle);
            hdr.appendChild(hdrLeft);
            hdr.appendChild(btnFecharModal);

            const bodyModal = document.createElement('div');
            bodyModal.style.cssText = 'padding:11px 12px;overflow-y:auto;display:flex;flex-direction:column;gap:9px;';

            const statusModal = document.createElement('div');
            statusModal.id = 'pm-banda-fundos-status';
            statusModal.style.cssText = [
                'background:#232836',
                'border:1px solid #394157',
                'border-left:3px solid #34d399',
                'border-radius:7px',
                'padding:6px 9px',
                'font-size:11px',
                'font-weight:600',
                'color:#ffffff'
            ].join(';');
            statusModal.textContent = tUtils('Carregando informações financeiras...', 'Loading financial details...');

            function definirStatusModal(texto, tipo = 'info') {
                statusModal.textContent = texto;
                if (tipo === 'erro') {
                    statusModal.style.borderLeftColor = '#f87171';
                } else if (tipo === 'ok') {
                    statusModal.style.borderLeftColor = '#34d399';
                } else {
                    statusModal.style.borderLeftColor = '#38bdf8';
                }
            }

            function criarBalaoAcaoFundos(opts) {
                const card = document.createElement('div');
                card.id = opts.id;
                card.className = 'pmw-card';
                card.style.cssText = [
                    `background:${opts.bg}`,
                    `border:1px solid ${opts.border}`,
                    'border-radius:9px',
                    'padding:9px 10px',
                    'display:flex',
                    'flex-direction:column',
                    'gap:7px'
                ].join(';');

                const topo = document.createElement('div');
                topo.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;';

                const tituloCard = document.createElement('strong');
                tituloCard.textContent = opts.titulo;
                tituloCard.style.cssText = 'font-size:12px;font-weight:700;color:#ffffff;';

                const badgeStatus = document.createElement('span');
                badgeStatus.className = 'pmw-muted';
                badgeStatus.style.cssText = 'font-size:10px;font-weight:600;color:#cbd5e1;';

                topo.appendChild(tituloCard);
                topo.appendChild(badgeStatus);

                const saldoLinha = document.createElement('div');
                saldoLinha.style.cssText = 'display:flex;align-items:baseline;justify-content:space-between;gap:8px;';

                const lblSaldo = document.createElement('span');
                lblSaldo.className = 'pmw-stat-lbl';
                lblSaldo.textContent = opts.rotuloSaldo;
                lblSaldo.style.cssText = 'font-size:11px;color:#cbd5e1;';

                const valSaldo = document.createElement('strong');
                valSaldo.className = 'pmw-stat-val';
                valSaldo.textContent = '…';
                valSaldo.style.cssText = `font-size:13px;font-weight:700;color:${opts.corSaldo};`;

                saldoLinha.appendChild(lblSaldo);
                saldoLinha.appendChild(valSaldo);

                const descEl = document.createElement('div');
                descEl.className = 'pmw-muted';
                descEl.textContent = opts.descricao;
                descEl.style.cssText = 'font-size:10px;line-height:1.35;color:#cbd5e1;';

                const rowInput = document.createElement('div');
                rowInput.style.cssText = 'display:flex;align-items:center;gap:6px;';

                const inputWrap = document.createElement('div');
                inputWrap.style.cssText = 'flex:1;display:flex;align-items:center;gap:5px;min-width:0;';

                const input = document.createElement('input');
                input.id = opts.inputId;
                input.type = 'text';
                input.inputMode = 'numeric';
                input.placeholder = tUtils('Ex: 1000', 'e.g. 1000');
                input.disabled = true;
                input.style.cssText = [
                    'flex:1',
                    'min-width:0',
                    'padding:6px 8px',
                    'background:#12151d',
                    'color:#ffffff',
                    'border:1px solid #3c4459',
                    'border-radius:6px',
                    'font-size:12px',
                    'box-sizing:border-box'
                ].join(';');

                const sufixo = document.createElement('span');
                sufixo.className = 'pmw-muted';
                sufixo.textContent = 'M$';
                sufixo.style.cssText = 'font-size:11px;font-weight:700;color:#cbd5e1;flex-shrink:0;';

                inputWrap.appendChild(input);
                inputWrap.appendChild(sufixo);

                const btn = document.createElement('button');
                btn.id = opts.btnId;
                btn.className = 'pmu-primary-action-btn';
                btn.type = 'button';
                btn.textContent = opts.textoBotao;
                btn.disabled = true;
                btn.style.cssText = [
                    'padding:6px 10px',
                    'background:#047857',
                    'color:#ecfdf5',
                    'border:1px solid #10b981',
                    'border-radius:6px',
                    'font-size:11px',
                    'font-weight:700',
                    'cursor:pointer',
                    'white-space:nowrap',
                    'flex-shrink:0'
                ].join(';');

                rowInput.appendChild(inputWrap);
                rowInput.appendChild(btn);

                const avisoBloqueio = document.createElement('div');
                avisoBloqueio.style.cssText = [
                    'display:none',
                    'font-size:10.5px',
                    'font-weight:600',
                    'color:#fca5a5',
                    'background:rgba(127, 29, 29, 0.25)',
                    'border:1px solid rgba(248, 113, 113, 0.45)',
                    'border-radius:6px',
                    'padding:5px 7px'
                ].join(';');

                card.appendChild(topo);
                card.appendChild(saldoLinha);
                card.appendChild(descEl);
                card.appendChild(rowInput);
                card.appendChild(avisoBloqueio);

                return {
                    card,
                    valSaldo,
                    badgeStatus,
                    input,
                    btn,
                    avisoBloqueio
                };
            }

            const balaoDist = criarBalaoAcaoFundos({
                id: 'pm-banda-fundos-distribuir',
                titulo: tUtils('Distribuir dinheiro aos membros', 'Distribute money to members'),
                rotuloSaldo: tUtils('Saldo da banda:', 'Band balance:'),
                corSaldo: '#34d399',
                bg: 'rgba(16, 185, 129, 0.10)',
                border: 'rgba(52, 211, 153, 0.45)',
                descricao: tUtils(
                    'Divide igualmente entre os integrantes. Mínimo: 100 M$ (somente número inteiro).',
                    'Splits equally among band members. Minimum: 100 M$ (whole integer only).'
                ),
                inputId: 'pm-banda-dist-input',
                btnId: 'pm-banda-dist-btn',
                textoBotao: tUtils('Distribuir dinheiro', 'Distribute money')
            });

            const balaoInv = criarBalaoAcaoFundos({
                id: 'pm-banda-fundos-investir',
                titulo: tUtils('Investir dinheiro na banda', 'Invest money in the band'),
                rotuloSaldo: tUtils('Seu dinheiro em mãos:', 'Your cash on hand:'),
                corSaldo: '#7dd3fc',
                bg: 'rgba(12, 74, 110, 0.22)',
                border: 'rgba(56, 189, 248, 0.45)',
                descricao: tUtils(
                    'Transfere do seu personagem para a banda. Mínimo: 100 M$ (somente número inteiro).',
                    'Transfers from your character to the band. Minimum: 100 M$ (whole integer only).'
                ),
                inputId: 'pm-banda-inv-input',
                btnId: 'pm-banda-inv-btn',
                textoBotao: tUtils('Transferir dinheiro', 'Transfer money')
            });

            bodyModal.appendChild(statusModal);
            bodyModal.appendChild(balaoDist.card);
            bodyModal.appendChild(balaoInv.card);
            modal.appendChild(hdr);
            modal.appendChild(bodyModal);
            alvo.appendChild(modal);

            btnFecharModal.onclick = fecharModalFundos;

            hdr.addEventListener('mousedown', e => {
                if (e.target && e.target.closest && e.target.closest('button')) return;
                const startX = e.clientX;
                const startY = e.clientY;
                const rect = modal.getBoundingClientRect();
                modal.style.transform = 'none';
                modal.style.left = `${rect.left}px`;
                modal.style.top = `${rect.top}px`;
                const origLeft = rect.left;
                const origTop = rect.top;
                const onMove = (ev) => {
                    modal.style.left = `${Math.max(4, Math.min(window.innerWidth - rect.width - 4, origLeft + ev.clientX - startX))}px`;
                    modal.style.top = `${Math.max(4, Math.min(window.innerHeight - 40, origTop + ev.clientY - startY))}px`;
                };
                const onUp = () => {
                    document.removeEventListener('mousemove', onMove);
                    document.removeEventListener('mouseup', onUp);
                };
                document.addEventListener('mousemove', onMove);
                document.addEventListener('mouseup', onUp);
            });

            if (!modalEscBound) {
                modalEscBound = true;
                document.addEventListener('keydown', ev => {
                    if (ev.key === 'Escape') {
                        if (document.getElementById(ID_MODAL_FUNDOS)) {
                            fecharModalFundos();
                        }
                        if (document.getElementById(ID_MODAL_POWER_BOOST)) {
                            fecharModalPowerBoost();
                        }
                    }
                });
            }

            let estadoFundosAtual = null;
            let acaoEmAndamento = false;
            let urlFundosAtiva = '';

            function aplicarEstadoFundosNoModal(estado) {
                estadoFundosAtual = estado;

                const saldoBandaExibir = estado.saldoBanda || (infoBandaSalva && infoBandaSalva.dinheiro) || tUtils('Sem informação', 'No info');
                balaoDist.valSaldo.textContent = saldoBandaExibir;

                if (estado.saldoBanda) {
                    if (!infoBandaSalva) {
                        infoBandaSalva = { dinheiro: estado.saldoBanda, genero: null, ranking: null, artistId: null, urlFundos: urlFundosAtiva, contexto: obterChaveContextoAtual() };
                    } else {
                        infoBandaSalva.dinheiro = estado.saldoBanda;
                    }
                    aplicarInfoBanda(infoBandaSalva);
                }

                if (estado.podeDistribuir) {
                    balaoDist.badgeStatus.textContent = tUtils('Líder ativo', 'Leader active');
                    balaoDist.input.disabled = false;
                    balaoDist.btn.disabled = false;
                    balaoDist.btn.style.opacity = '';
                    balaoDist.btn.style.cursor = 'pointer';
                    balaoDist.avisoBloqueio.style.display = 'none';
                } else {
                    balaoDist.badgeStatus.textContent = tUtils('Bloqueado', 'Locked');
                    balaoDist.input.disabled = true;
                    balaoDist.input.value = '';
                    balaoDist.btn.disabled = true;
                    balaoDist.btn.style.opacity = '0.5';
                    balaoDist.btn.style.cursor = 'not-allowed';
                    balaoDist.avisoBloqueio.textContent = tUtils(
                        '🔒 Bloqueado: somente o(a) líder da banda pode distribuir dinheiro.',
                        '🔒 Locked: only a band leader can distribute money.'
                    );
                    balaoDist.avisoBloqueio.style.display = 'block';
                }

                balaoInv.valSaldo.textContent = estado.saldoPersonagem || tUtils('Sem informação', 'No info');
                if (estado.podeInvestir) {
                    balaoInv.badgeStatus.textContent = tUtils('Disponível', 'Available');
                    balaoInv.input.disabled = false;
                    balaoInv.btn.disabled = false;
                    balaoInv.btn.style.opacity = '';
                    balaoInv.btn.style.cursor = 'pointer';
                    balaoInv.avisoBloqueio.style.display = 'none';
                } else {
                    balaoInv.badgeStatus.textContent = tUtils('Indisponível', 'Unavailable');
                    balaoInv.input.disabled = true;
                    balaoInv.btn.disabled = true;
                    balaoInv.btn.style.opacity = '0.5';
                    balaoInv.btn.style.cursor = 'not-allowed';
                    balaoInv.avisoBloqueio.textContent = tUtils(
                        'Opção de investimento indisponível para este personagem no momento.',
                        'Investment option is currently unavailable for this character.'
                    );
                    balaoInv.avisoBloqueio.style.display = 'block';
                }
            }

            async function carregarPaginaFundos(silentStatus = false) {
                const artistIdAtual = (infoBandaSalva && infoBandaSalva.artistId) || await resolverIdArtistaPersonagemAtual();
                if (!artistIdAtual) {
                    definirStatusModal(
                        tUtils('Não foi possível identificar a banda do personagem atual.', 'Could not identify the current character band.'),
                        'erro'
                    );
                    return null;
                }

                const saldoCharInicial = await resolverDinheiroPersonagemAtual();
                if (saldoCharInicial) {
                    balaoInv.valSaldo.textContent = saldoCharInicial;
                }

                let urlDescoberta = (infoBandaSalva && infoBandaSalva.urlFundos) || encontrarUrlFundos(document, artistIdAtual);
                if (!urlDescoberta && !/^\/World\/Popmundo\.aspx\/Artist\/\d+(?:$|[?#])/i.test(window.location.pathname)) {
                    try {
                        const urlArtista = new URL(`/World/Popmundo.aspx/Artist/${artistIdAtual}`, window.location.origin).href;
                        const { html: htmlArtista } = await buscarPaginaBackground(urlArtista);
                        const docArtista = parseHTML(htmlArtista);
                        urlDescoberta = encontrarUrlFundos(docArtista, artistIdAtual);
                    } catch (_) {}
                }

                const candidatos = listarCandidatosUrlFundos(artistIdAtual, urlDescoberta);
                let estadoValido = null;
                let ultimoEstado = null;

                for (const urlCand of candidatos) {
                    try {
                        const { html, urlFinal } = await buscarPaginaBackground(urlCand);
                        const docFundos = parseHTML(html);
                        const estado = analisarPaginaFundos(
                            docFundos,
                            urlFinal || urlCand,
                            infoBandaSalva ? infoBandaSalva.dinheiro : '',
                            saldoCharInicial
                        );
                        ultimoEstado = estado;
                        if (estado.encontrouCaixasFundos) {
                            urlFundosAtiva = urlFinal || urlCand;
                            if (infoBandaSalva) {
                                infoBandaSalva.urlFundos = urlFundosAtiva;
                            }
                            estadoValido = estado;
                            break;
                        }
                    } catch (_) {}
                }

                const estadoFinal = estadoValido || ultimoEstado || {
                    doc: document,
                    urlBase: urlFundosAtiva,
                    encontrouCaixasFundos: false,
                    form: null,
                    saldoBanda: infoBandaSalva ? infoBandaSalva.dinheiro : '',
                    saldoPersonagem: saldoCharInicial || '',
                    podeDistribuir: false,
                    podeInvestir: false,
                    distribuir: {},
                    investir: {}
                };

                aplicarEstadoFundosNoModal(estadoFinal);

                if (!estadoFinal.encontrouCaixasFundos) {
                    definirStatusModal(
                        tUtils('Página "Gerenciar fundos" não encontrada ou inacessível para esta banda.', '"Manage funds" page not found or inaccessible for this band.'),
                        'erro'
                    );
                    return estadoFinal;
                }

                if (!silentStatus) {
                    definirStatusModal(
                        tUtils('Pronto. Escolha distribuir ou investir um valor inteiro (mín. 100 M$).', 'Ready. Enter a whole integer amount to distribute or invest (min. 100 M$).'),
                        'info'
                    );
                }
                return estadoFinal;
            }

            async function executarTransacaoFundos(tipo) {
                if (acaoEmAndamento || !estadoFundosAtual) return;

                const ehDist = tipo === 'distribuir';
                if (ehDist && !estadoFundosAtual.podeDistribuir) {
                    definirStatusModal(
                        tUtils('Somente o(a) líder da banda pode distribuir dinheiro.', 'Only a band leader can distribute money.'),
                        'erro'
                    );
                    return;
                }
                if (!ehDist && !estadoFundosAtual.podeInvestir) {
                    definirStatusModal(
                        tUtils('Investimento indisponível no momento.', 'Investment is currently unavailable.'),
                        'erro'
                    );
                    return;
                }

                const inputEl = ehDist ? balaoDist.input : balaoInv.input;
                const valorRaw = String(inputEl.value || '').trim();
                if (!/^\d+$/.test(valorRaw)) {
                    definirStatusModal(
                        tUtils('Digite apenas números inteiros, sem pontos ou vírgulas.', 'Enter whole numbers only, without dots or commas.'),
                        'erro'
                    );
                    return;
                }

                const valorNum = parseInt(valorRaw, 10);
                if (!Number.isFinite(valorNum) || valorNum < 100) {
                    definirStatusModal(
                        tUtils('O valor mínimo para transferência é de 100 M$.', 'Minimum transfer amount is 100 M$.'),
                        'erro'
                    );
                    return;
                }

                const cfg = ehDist ? estadoFundosAtual.distribuir : estadoFundosAtual.investir;
                const outroCfg = ehDist ? estadoFundosAtual.investir : estadoFundosAtual.distribuir;
                const formAlvo = (cfg && cfg.form) || estadoFundosAtual.form;
                if (!formAlvo || !cfg.inputName || !cfg.btnName) {
                    definirStatusModal(
                        tUtils('Formulário de fundos não encontrado na página.', 'Funds form not found on the page.'),
                        'erro'
                    );
                    return;
                }

                acaoEmAndamento = true;
                balaoDist.btn.disabled = true;
                balaoInv.btn.disabled = true;
                definirStatusModal(
                    ehDist
                        ? tUtils('Enviando distribuição em segundo plano...', 'Submitting distribution in the background...')
                        : tUtils('Enviando investimento em segundo plano...', 'Submitting investment in the background...'),
                    'info'
                );

                try {
                    const extras = {
                        [cfg.inputName]: String(valorNum),
                        [cfg.btnName]: cfg.btnVal
                    };
                    if (outroCfg && outroCfg.inputName && outroCfg.inputName !== cfg.inputName) {
                        extras[outroCfg.inputName] = '';
                    }

                    const body = coletarDadosFormulario(estadoFundosAtual.doc, formAlvo, extras);
                    const urlPost = resolverActionFormulario(formAlvo, estadoFundosAtual.urlBase || urlFundosAtiva);
                    const { html: htmlResp, urlFinal: urlResp } = await enviarFormularioBackground(urlPost, body);
                    const erroResp = verificarErroNaRespostaHtml(htmlResp);

                    if (erroResp) {
                        await carregarPaginaFundos(true);
                        definirStatusModal(erroResp, 'erro');
                        registrarLog(`${ehDist ? 'Distribuir' : 'Investir'} erro: ${erroResp}`);
                        return;
                    }

                    inputEl.value = '';
                    const docResp = parseHTML(htmlResp);
                    const novoEstado = analisarPaginaFundos(docResp, urlResp || urlFundosAtiva, '');
                    if (novoEstado.form && (novoEstado.saldoBanda || novoEstado.saldoPersonagem)) {
                        aplicarEstadoFundosNoModal(novoEstado);
                    } else {
                        await carregarPaginaFundos(true);
                    }

                    const msgOk = ehDist
                        ? fmtUtils('Distribuídos {val} M$ entre os membros!', 'Distributed {val} M$ among members!', { val: valorNum })
                        : fmtUtils('Investidos {val} M$ na banda!', 'Invested {val} M$ in the band!', { val: valorNum });
                    definirStatusModal(msgOk, 'ok');
                    statusBox.textContent = msgOk;
                    registrarLog(msgOk);
                } catch (err) {
                    const msgErro = err && err.message ? err.message : tUtils('Falha ao processar transferência.', 'Failed to process transfer.');
                    definirStatusModal(msgErro, 'erro');
                    registrarLog(msgErro);
                    try {
                        await carregarPaginaFundos(true);
                    } catch (_) {}
                } finally {
                    acaoEmAndamento = false;
                    if (estadoFundosAtual) {
                        aplicarEstadoFundosNoModal(estadoFundosAtual);
                    }
                }
            }

            balaoDist.btn.onclick = () => executarTransacaoFundos('distribuir');
            balaoInv.btn.onclick = () => executarTransacaoFundos('investir');

            try {
                await carregarPaginaFundos(false);
            } catch (err) {
                definirStatusModal(
                    err && err.message ? err.message : tUtils('Erro ao carregar Gerenciar fundos.', 'Error loading Manage funds.'),
                    'erro'
                );
            }
        }

        balaoDinheiro.addEventListener('click', () => {
            abrirModalFundos();
        });
        balaoDinheiro.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                abrirModalFundos();
            }
        });

        function fecharModalPowerBoost() {
            fecharModalPorId(ID_MODAL_POWER_BOOST);
        }

        async function abrirModalPowerBoost() {
            fecharModalPowerBoost();
            fecharModalFundos();

            const alvo = document.body || document.documentElement;
            if (!alvo) return;

            const modal = document.createElement('div');
            modal.id = ID_MODAL_POWER_BOOST;
            modal.setAttribute('data-pm-utils-window', '1');
            modal.style.cssText = [
                'position:fixed',
                'top:50%',
                'left:50%',
                'transform:translate(-50%,-50%)',
                'width:390px',
                'max-width:calc(100vw - 24px)',
                'max-height:85vh',
                'z-index:2147483647',
                'background:#181b22',
                'color:#ffffff',
                'border:1px solid #3c4459',
                'border-radius:12px',
                'box-shadow:0 16px 40px rgba(0,0,0,0.65)',
                'display:flex',
                'flex-direction:column',
                'overflow:hidden',
                'font-family:"Segoe UI",system-ui,-apple-system,Arial,sans-serif',
                'font-size:12px',
                'box-sizing:border-box'
            ].join(';');

            const hdr = document.createElement('div');
            hdr.className = 'pmw-shell-hdr';
            hdr.style.cssText = [
                'display:flex',
                'align-items:center',
                'justify-content:space-between',
                'gap:8px',
                'padding:10px 12px',
                'background:#232732',
                'border-bottom:1px solid #2e3442',
                'cursor:move',
                'user-select:none'
            ].join(';');

            const hdrLeft = document.createElement('div');
            hdrLeft.style.cssText = 'display:flex;align-items:center;gap:7px;min-width:0;';

            const hdrIcon = document.createElement('span');
            hdrIcon.className = 'pmw-shell-icon';
            hdrIcon.textContent = '⚡';
            hdrIcon.style.cssText = [
                'width:22px',
                'height:22px',
                'border-radius:6px',
                'background:rgba(250, 204, 21, 0.16)',
                'border:1px solid rgba(250, 204, 21, 0.45)',
                'color:#facc15',
                'display:inline-flex',
                'align-items:center',
                'justify-content:center',
                'font-size:12px',
                'flex-shrink:0'
            ].join(';');

            const hdrTitle = document.createElement('span');
            hdrTitle.className = 'pmw-shell-title';
            hdrTitle.textContent = tUtils('Power boost do artista', 'Artist power boost');
            hdrTitle.style.cssText = 'font-size:13px;font-weight:700;color:#ffffff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';

            const btnFecharModal = document.createElement('button');
            btnFecharModal.id = 'pm-banda-boost-close';
            btnFecharModal.className = 'pmw-shell-btn pmw-shell-close';
            btnFecharModal.type = 'button';
            btnFecharModal.textContent = '×';
            btnFecharModal.title = tUtils('Fechar', 'Close');
            btnFecharModal.style.cssText = [
                'width:26px',
                'height:24px',
                'display:inline-flex',
                'align-items:center',
                'justify-content:center',
                'background:#3a1f24',
                'color:#fecdd3',
                'border:1px solid #7c3541',
                'border-radius:6px',
                'font-size:13px',
                'font-weight:700',
                'cursor:pointer',
                'flex-shrink:0'
            ].join(';');

            hdrLeft.appendChild(hdrIcon);
            hdrLeft.appendChild(hdrTitle);
            hdr.appendChild(hdrLeft);
            hdr.appendChild(btnFecharModal);

            const bodyModal = document.createElement('div');
            bodyModal.style.cssText = 'padding:11px 12px;overflow-y:auto;display:flex;flex-direction:column;gap:9px;';

            const statusModal = document.createElement('div');
            statusModal.id = 'pm-banda-boost-status';
            statusModal.style.cssText = [
                'background:#232836',
                'border:1px solid #394157',
                'border-left:3px solid #facc15',
                'border-radius:7px',
                'padding:6px 9px',
                'font-size:11px',
                'font-weight:600',
                'color:#ffffff'
            ].join(';');
            statusModal.textContent = tUtils('Carregando Power Boost do artista...', 'Loading artist Power Boost...');

            function definirStatusBoostModal(texto, tipo = 'info') {
                statusModal.textContent = texto;
                if (tipo === 'erro') {
                    statusModal.style.borderLeftColor = '#f87171';
                } else if (tipo === 'ok') {
                    statusModal.style.borderLeftColor = '#34d399';
                } else {
                    statusModal.style.borderLeftColor = '#facc15';
                }
            }

            const cardAtual = document.createElement('div');
            cardAtual.className = 'pmw-card';
            cardAtual.style.cssText = [
                'background:rgba(113, 63, 18, 0.22)',
                'border:1px solid rgba(250, 204, 21, 0.45)',
                'border-radius:9px',
                'padding:9px 10px',
                'display:flex',
                'flex-direction:column',
                'gap:6px'
            ].join(';');

            const topoAtual = document.createElement('div');
            topoAtual.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;';

            const lblAtual = document.createElement('span');
            lblAtual.className = 'pmw-stat-lbl';
            lblAtual.textContent = tUtils('Power boost atual:', 'Current power boost:');
            lblAtual.style.cssText = 'font-size:11.5px;font-weight:700;color:#cbd5e1;';

            const valAtualEl = document.createElement('strong');
            valAtualEl.id = 'pm-banda-boost-pct-modal';
            valAtualEl.className = 'pmw-stat-val';
            valAtualEl.textContent = (infoBandaSalva && infoBandaSalva.powerBoost) || '…';
            valAtualEl.style.cssText = 'font-size:14px;font-weight:700;color:#facc15;';

            topoAtual.appendChild(lblAtual);
            topoAtual.appendChild(valAtualEl);

            const barraFundo = document.createElement('div');
            barraFundo.style.cssText = [
                'width:100%',
                'height:10px',
                'background:#12151d',
                'border:1px solid rgba(250, 204, 21, 0.4)',
                'border-radius:999px',
                'overflow:hidden'
            ].join(';');

            const barraFill = document.createElement('div');
            barraFill.style.cssText = [
                'width:0%',
                'height:100%',
                'background:linear-gradient(90deg, #ca8a04, #facc15)',
                'transition:width 0.2s ease'
            ].join(';');
            barraFundo.appendChild(barraFill);

            cardAtual.appendChild(topoAtual);
            cardAtual.appendChild(barraFundo);

            const cardAcao = document.createElement('div');
            cardAcao.className = 'pmw-card';
            cardAcao.style.cssText = [
                'background:rgba(16, 185, 129, 0.10)',
                'border:1px solid rgba(52, 211, 153, 0.45)',
                'border-radius:9px',
                'padding:9px 10px',
                'display:flex',
                'flex-direction:column',
                'gap:8px'
            ].join(';');

            const topoAcao = document.createElement('div');
            topoAcao.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;';

            const tituloAcao = document.createElement('strong');
            tituloAcao.textContent = tUtils('Usar Power Boost', 'Use Power Boost');
            tituloAcao.style.cssText = 'font-size:12px;font-weight:700;color:#ffffff;';

            const badgeBoost = document.createElement('span');
            badgeBoost.className = 'pmw-muted';
            badgeBoost.textContent = '…';
            badgeBoost.style.cssText = 'font-size:10px;font-weight:600;color:#cbd5e1;';

            topoAcao.appendChild(tituloAcao);
            topoAcao.appendChild(badgeBoost);

            const selectBoost = document.createElement('select');
            selectBoost.id = 'pm-banda-boost-select';
            selectBoost.disabled = true;
            selectBoost.style.cssText = [
                'width:100%',
                'padding:6px 8px',
                'background:#12151d',
                'color:#ffffff',
                'color-scheme:dark',
                'border:1px solid #3c4459',
                'border-radius:6px',
                'font-size:12px',
                'box-sizing:border-box'
            ].join(';');

            function estilizarOpcaoSelectBoost(optEl) {
                if (!optEl || !optEl.style) return;
                optEl.style.backgroundColor = '#12151d';
                optEl.style.color = '#ffffff';
            }

            const optPlaceholder = document.createElement('option');
            optPlaceholder.value = '0';
            optPlaceholder.textContent = tUtils('Selecione o power boost', 'Select the power boost');
            estilizarOpcaoSelectBoost(optPlaceholder);
            selectBoost.appendChild(optPlaceholder);

            const btnUsarBoost = document.createElement('button');
            btnUsarBoost.id = 'pm-banda-boost-submit';
            btnUsarBoost.className = 'pmu-primary-action-btn';
            btnUsarBoost.type = 'button';
            btnUsarBoost.textContent = tUtils('Usar power boost!', 'Release power boost!');
            btnUsarBoost.disabled = true;
            btnUsarBoost.style.cssText = [
                'width:100%',
                'padding:7px 10px',
                'background:#047857',
                'color:#ecfdf5',
                'border:1px solid #10b981',
                'border-radius:6px',
                'font-size:12px',
                'font-weight:700',
                'cursor:pointer',
                'opacity:0.5'
            ].join(';');

            const avisoBloqueioBoost = document.createElement('div');
            avisoBloqueioBoost.style.cssText = [
                'display:none',
                'font-size:10.5px',
                'font-weight:600',
                'color:#fde68a',
                'background:rgba(120, 53, 15, 0.30)',
                'border:1px solid rgba(251, 191, 36, 0.45)',
                'border-radius:6px',
                'padding:5px 7px'
            ].join(';');

            cardAcao.appendChild(topoAcao);
            cardAcao.appendChild(selectBoost);
            cardAcao.appendChild(btnUsarBoost);
            cardAcao.appendChild(avisoBloqueioBoost);

            bodyModal.appendChild(statusModal);
            bodyModal.appendChild(cardAtual);
            bodyModal.appendChild(cardAcao);
            modal.appendChild(hdr);
            modal.appendChild(bodyModal);
            alvo.appendChild(modal);

            btnFecharModal.onclick = fecharModalPowerBoost;

            hdr.addEventListener('mousedown', e => {
                if (e.target && e.target.closest && e.target.closest('button')) return;
                const startX = e.clientX;
                const startY = e.clientY;
                const rect = modal.getBoundingClientRect();
                modal.style.transform = 'none';
                modal.style.left = `${rect.left}px`;
                modal.style.top = `${rect.top}px`;
                const origLeft = rect.left;
                const origTop = rect.top;
                const onMove = (ev) => {
                    modal.style.left = `${Math.max(4, Math.min(window.innerWidth - rect.width - 4, origLeft + ev.clientX - startX))}px`;
                    modal.style.top = `${Math.max(4, Math.min(window.innerHeight - 40, origTop + ev.clientY - startY))}px`;
                };
                const onUp = () => {
                    document.removeEventListener('mousemove', onMove);
                    document.removeEventListener('mouseup', onUp);
                };
                document.addEventListener('mousemove', onMove);
                document.addEventListener('mouseup', onUp);
            });

            if (!modalEscBound) {
                modalEscBound = true;
                document.addEventListener('keydown', ev => {
                    if (ev.key === 'Escape') {
                        if (document.getElementById(ID_MODAL_FUNDOS)) {
                            fecharModalFundos();
                        }
                        if (document.getElementById(ID_MODAL_POWER_BOOST)) {
                            fecharModalPowerBoost();
                        }
                    }
                });
            }

            let estadoBoostAtual = null;
            let boostEmAndamento = false;
            let urlBoostAtiva = '';

            function aplicarEstadoBoostNoModal(estado) {
                estadoBoostAtual = estado;
                const pctNorm = normalizarPercentualPowerBoost(estado.percentual || (infoBandaSalva && infoBandaSalva.powerBoost));
                const pctNum = pctNorm ? parseInt(pctNorm, 10) : 0;

                valAtualEl.textContent = pctNorm || '—';
                barraFill.style.width = `${pctNorm ? pctNum : 0}%`;

                if (pctNorm) {
                    if (!infoBandaSalva) {
                        infoBandaSalva = {
                            dinheiro: null,
                            genero: null,
                            ranking: null,
                            powerBoost: pctNorm,
                            urlPowerBoost: urlBoostAtiva,
                            artistId: null,
                            urlFundos: '',
                            contexto: obterChaveContextoAtual()
                        };
                    } else {
                        infoBandaSalva.powerBoost = pctNorm;
                        if (urlBoostAtiva) infoBandaSalva.urlPowerBoost = urlBoostAtiva;
                    }
                    aplicarInfoBanda(infoBandaSalva);
                }

                selectBoost.innerHTML = '';
                if (Array.isArray(estado.opcoes) && estado.opcoes.length > 0) {
                    estado.opcoes.forEach(opt => {
                        const oEl = document.createElement('option');
                        oEl.value = opt.value;
                        oEl.textContent = opt.text || opt.value;
                        if (opt.disabled) oEl.disabled = true;
                        estilizarOpcaoSelectBoost(oEl);
                        selectBoost.appendChild(oEl);
                    });
                } else {
                    const oFallback = document.createElement('option');
                    oFallback.value = '0';
                    oFallback.textContent = tUtils('Selecione o power boost', 'Select the power boost');
                    estilizarOpcaoSelectBoost(oFallback);
                    selectBoost.appendChild(oFallback);
                }

                if (estado.btnVal) {
                    btnUsarBoost.textContent = estado.btnVal;
                }

                if (estado.podeUsar) {
                    badgeBoost.textContent = tUtils('Pronto (100%)', 'Ready (100%)');
                    selectBoost.disabled = false;
                    btnUsarBoost.disabled = false;
                    btnUsarBoost.style.opacity = '';
                    btnUsarBoost.style.cursor = 'pointer';
                    avisoBloqueioBoost.style.display = 'none';
                } else {
                    badgeBoost.textContent = tUtils('Indisponível', 'Unavailable');
                    selectBoost.disabled = true;
                    btnUsarBoost.disabled = true;
                    btnUsarBoost.style.opacity = '0.5';
                    btnUsarBoost.style.cursor = 'not-allowed';
                    avisoBloqueioBoost.textContent = estado.mensagemBloqueio || tUtils(
                        'Power boost indisponível no momento (precisa estar em 100%).',
                        'Power boost is currently unavailable (must reach 100%).'
                    );
                    avisoBloqueioBoost.style.display = 'block';
                }
            }

            async function carregarPaginaPowerBoost(silentStatus = false) {
                const artistIdAtual = (infoBandaSalva && infoBandaSalva.artistId) || await resolverIdArtistaPersonagemAtual();
                if (!artistIdAtual) {
                    definirStatusBoostModal(
                        tUtils('Não foi possível identificar a banda do personagem atual.', 'Could not identify the current character band.'),
                        'erro'
                    );
                    return null;
                }

                const urlDescoberta = (infoBandaSalva && infoBandaSalva.urlPowerBoost) || encontrarUrlPowerBoost(document, artistIdAtual);
                const candidatos = listarCandidatosUrlPowerBoost(artistIdAtual, urlDescoberta);

                let estadoFinal = null;
                for (const urlCand of candidatos) {
                    try {
                        const { html, urlFinal } = await buscarPaginaBackground(urlCand);
                        const docBoost = parseHTML(html);
                        const estado = analisarPaginaPowerBoost(docBoost, urlFinal || urlCand, infoBandaSalva ? infoBandaSalva.powerBoost : '');
                        estadoFinal = estado;
                        if (estado.encontrouPagina) {
                            urlBoostAtiva = urlFinal || urlCand;
                            if (infoBandaSalva) {
                                infoBandaSalva.urlPowerBoost = urlBoostAtiva;
                            }
                            break;
                        }
                    } catch (_) {}
                }

                if (!estadoFinal) {
                    estadoFinal = {
                        doc: document,
                        urlBase: urlBoostAtiva,
                        encontrouPagina: false,
                        form: null,
                        percentual: infoBandaSalva ? infoBandaSalva.powerBoost : '',
                        selectName: '',
                        btnName: '',
                        btnVal: '',
                        opcoes: [],
                        podeUsar: false,
                        mensagemBloqueio: ''
                    };
                }

                aplicarEstadoBoostNoModal(estadoFinal);

                if (!estadoFinal.encontrouPagina) {
                    definirStatusBoostModal(
                        tUtils('Página de Power Boost não encontrada para esta banda.', 'Power Boost page not found for this band.'),
                        'erro'
                    );
                    return estadoFinal;
                }

                if (!silentStatus) {
                    definirStatusBoostModal(
                        estadoFinal.podeUsar
                            ? tUtils('Pronto. Selecione o power boost desejado e clique em Usar power boost!.', 'Ready. Select the desired power boost and click Release power boost!.')
                            : tUtils('Power boost carregado (aguardando atingir 100%).', 'Power boost loaded (waiting to reach 100%).'),
                        'info'
                    );
                }
                return estadoFinal;
            }

            async function executarPowerBoost() {
                if (boostEmAndamento || !estadoBoostAtual) return;
                if (!estadoBoostAtual.podeUsar || !estadoBoostAtual.form || !estadoBoostAtual.selectName || !estadoBoostAtual.btnName) {
                    definirStatusBoostModal(
                        tUtils('Formulário de Power Boost indisponível no momento.', 'Power Boost form is currently unavailable.'),
                        'erro'
                    );
                    return;
                }

                const valorSelecionado = String(selectBoost.value ?? '').trim();
                if (!valorSelecionado || valorSelecionado === '0') {
                    definirStatusBoostModal(
                        tUtils('Selecione uma opção válida de Power Boost antes de enviar.', 'Select a valid Power Boost option before submitting.'),
                        'erro'
                    );
                    return;
                }

                const opcaoTexto = selectBoost.options && selectBoost.selectedIndex >= 0
                    ? limparTextoLocal(selectBoost.options[selectBoost.selectedIndex])
                    : valorSelecionado;

                boostEmAndamento = true;
                selectBoost.disabled = true;
                btnUsarBoost.disabled = true;
                definirStatusBoostModal(
                    tUtils('Ativando Power Boost em segundo plano...', 'Activating Power Boost in the background...'),
                    'info'
                );

                try {
                    const extras = {
                        [estadoBoostAtual.selectName]: valorSelecionado,
                        [estadoBoostAtual.btnName]: estadoBoostAtual.btnVal || 'Usar power boost!'
                    };
                    const body = coletarDadosFormulario(estadoBoostAtual.doc, estadoBoostAtual.form, extras);
                    const urlPost = resolverActionFormulario(estadoBoostAtual.form, estadoBoostAtual.urlBase || urlBoostAtiva);
                    const { html: htmlResp, urlFinal: urlResp } = await enviarFormularioBackground(urlPost, body);
                    const erroResp = verificarErroNaRespostaHtml(htmlResp);

                    if (erroResp) {
                        await carregarPaginaPowerBoost(true);
                        definirStatusBoostModal(erroResp, 'erro');
                        registrarLog(`Power Boost erro: ${erroResp}`);
                        return;
                    }

                    const docResp = parseHTML(htmlResp);
                    const novoEstado = analisarPaginaPowerBoost(docResp, urlResp || urlBoostAtiva, '');
                    if (novoEstado.encontrouPagina) {
                        aplicarEstadoBoostNoModal(novoEstado);
                    } else {
                        await carregarPaginaPowerBoost(true);
                    }

                    const notifSucesso = extrairNotificacaoSucessoHtml(htmlResp);
                    const msgOk = notifSucesso || fmtUtils('Power Boost "{opt}" ativado!', 'Power Boost "{opt}" activated!', { opt: opcaoTexto });
                    definirStatusBoostModal(msgOk, 'ok');
                    statusBox.textContent = msgOk;
                    registrarLog(msgOk);
                } catch (err) {
                    const msgErro = err && err.message ? err.message : tUtils('Falha ao usar Power Boost.', 'Failed to use Power Boost.');
                    definirStatusBoostModal(msgErro, 'erro');
                    registrarLog(msgErro);
                    try {
                        await carregarPaginaPowerBoost(true);
                    } catch (_) {}
                } finally {
                    boostEmAndamento = false;
                    if (estadoBoostAtual) {
                        aplicarEstadoBoostNoModal(estadoBoostAtual);
                    }
                }
            }

            btnUsarBoost.onclick = () => executarPowerBoost();

            try {
                await carregarPaginaPowerBoost(false);
            } catch (err) {
                definirStatusBoostModal(
                    err && err.message ? err.message : tUtils('Erro ao carregar Power Boost.', 'Error loading Power Boost.'),
                    'erro'
                );
            }
        }

        balaoPowerBoost.addEventListener('click', () => {
            abrirModalPowerBoost();
        });
        balaoPowerBoost.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                abrirModalPowerBoost();
            }
        });

        const btnExecutar = document.createElement('button');
        btnExecutar.className = 'pmu-primary-action-btn';
        btnExecutar.type = 'button';
        btnExecutar.textContent = tUtils('Executar manutenção', 'Run maintenance');
        btnExecutar.style.cssText = [
            'width:100%',
            'padding:7px 10px',
            'cursor:pointer',
            'background:#047857',
            'color:#ecfdf5',
            'border:1px solid #10b981',
            'border-radius:7px',
            'font-size:12px',
            'font-weight:700',
            'margin-bottom:8px'
        ].join(';');

        const logArea = document.createElement('textarea');
        logArea.readOnly = true;
        logArea.placeholder = tUtils('Log das ações em plano de fundo...', 'Background actions log...');
        logArea.style.cssText = [
            'width:100%',
            'height:105px',
            'background:#232733',
            'color:#f3f4f6',
            'border:1px solid #444c61',
            'border-radius:7px',
            'padding:6px 8px',
            'font-size:11px',
            'font-family:"Segoe UI",Arial,sans-serif',
            'box-sizing:border-box',
            'resize:vertical'
        ].join(';');

        const rodapeAssinatura = document.createElement('div');
        rodapeAssinatura.textContent = tUtils('Criado por Arcilio', 'Created by Arcilio');
        rodapeAssinatura.style.cssText = [
            'margin-top:8px',
            'text-align:center',
            'font-size:10px',
            'font-weight:600',
            'color:#cbd5e1',
            'letter-spacing:0.3px'
        ].join(';');

        function registrarLog(texto) {
            logArea.value += `${texto}\n`;
            logArea.scrollTop = logArea.scrollHeight;
        }

        function limparLog() {
            logArea.value = '';
            statusBox.textContent = tUtils('Pronto para rodar em plano de fundo.', 'Ready to run in the background.');
        }

        async function executarAcao(acao, artistIdResolvido) {
            const urlInicial = encontrarLinkBanda(acao, artistIdResolvido);
            statusBox.textContent = `${acao.label}...`;
            registrarLog(fmtUtils('Abrindo {label} em segundo plano...', 'Opening {label} in the background...', { label: acao.label }));

            const { html, urlFinal } = await buscarPaginaBackground(urlInicial);
            const doc = parseHTML(html);
            const botao = encontrarBotaoManutencao(doc, acao);

            if (!botao) {
                registrarLog(fmtUtils('Ignorado: botão "{label}" não encontrado.', 'Skipped: button "{label}" not found.', { label: acao.label }));
                return false;
            }

            if (botaoEstaDesabilitado(botao)) {
                registrarLog(fmtUtils('Ignorado: botão "{label}" indisponível/desabilitado (verifique o intervalo de 7 dias ou disponibilidade).', 'Skipped: button "{label}" unavailable/disabled (check 7-day cooldown or availability).', { label: acao.label }));
                return false;
            }

            const form = botao.closest('form') || doc.querySelector('form');
            if (!form) {
                registrarLog(fmtUtils('Ignorado: formulário não encontrado para "{label}".', 'Skipped: form not found for "{label}".', { label: acao.label }));
                return false;
            }

            const extras = {};
            let detalheValorLog = '';

            if (acao.registrarValorReparo) {
                const valorReparo = extrairValorReparo(doc, botao);
                if (valorReparo) {
                    detalheValorLog = ` (${valorReparo})`;
                    registrarLog(fmtUtils('Valor do reparo: {val}.', 'Repair cost: {val}.', { val: valorReparo }));
                }
            }

            if (acao.exigirOpcaoSobrenatural) {
                const selectBonus = encontrarSelectBonus(doc, acao);
                if (!selectBonus) {
                    registrarLog(tUtils('Ignorado: caixa de seleção de bônus não encontrada.', 'Skipped: bonus dropdown not found.'));
                    return false;
                }

                const opcoes = Array.from(selectBonus.options || []);
                const opcaoSobrenatural = opcoes.find(o => {
                    const val = String(o.value ?? '').trim();
                    const txt = limparTextoLocal(o).toLowerCase();
                    return val !== '' && !o.disabled && /sobrenatural|supernatural/i.test(txt);
                });

                if (!opcaoSobrenatural) {
                    registrarLog(tUtils('Ignorado: opção de bônus "sobrenatural" não encontrada na lista.', 'Skipped: "supernatural" bonus option not found in list.'));
                    return false;
                }

                const nomeSelect = selectBonus.getAttribute('name') || selectBonus.getAttribute('id');
                selectBonus.value = opcaoSobrenatural.value;
                opcoes.forEach(o => {
                    o.selected = (o === opcaoSobrenatural);
                });
                selectBonus.dispatchEvent(new Event('change', { bubbles: true }));

                if (nomeSelect) {
                    extras[nomeSelect] = opcaoSobrenatural.value;
                }
                const textoOpcao = limparTextoLocal(opcaoSobrenatural);
                detalheValorLog = ` (${textoOpcao})`;
                registrarLog(fmtUtils('Selecionado bônus: "{opt}".', 'Selected bonus: "{opt}".', { opt: textoOpcao }));
            }

            const nomeBotao = botao.getAttribute('name') || botao.getAttribute('id');
            const valorBotao = botao.getAttribute('value') || acao.label;

            if (!nomeBotao) {
                registrarLog(fmtUtils('Ignorado: nome do botão ausente para "{label}".', 'Skipped: missing button name for "{label}".', { label: acao.label }));
                return false;
            }

            extras[nomeBotao] = valorBotao;

            const body = coletarDadosFormulario(doc, form, extras);
            await sleep(COOLDOWN_MS);
            const { html: htmlResposta } = await enviarFormularioBackground(urlFinal, body);
            const erroResposta = verificarErroNaRespostaHtml(htmlResposta);

            if (erroResposta) {
                throw new Error(erroResposta);
            }

            registrarLog(fmtUtils('Concluído: {label}{det}.', 'Done: {label}{det}.', { label: acao.label, det: detalheValorLog }));
            return true;
        }

        btnExecutar.onclick = async () => {
            if (manutencaoRodando) {
                statusBox.textContent = tUtils('Manutenção já em andamento...', 'Maintenance already running...');
                return;
            }

            manutencaoRodando = true;
            btnExecutar.disabled = true;
            btnExecutar.textContent = tUtils('Executando...', 'Running...');
            limparLog();

            let concluidos = 0;
            let falhas = 0;

            try {
                registrarLog(tUtils('Iniciando manutenção da banda...', 'Starting band maintenance...'));
                const artistIdResolvido = (infoBandaSalva && infoBandaSalva.artistId)
                    ? infoBandaSalva.artistId
                    : await resolverIdArtistaPersonagemAtual();

                for (let i = 0; i < ACOES_MANUTENCAO.length; i++) {
                    if (i > 0) {
                        await sleep(COOLDOWN_MS);
                    }
                    const acao = ACOES_MANUTENCAO[i];
                    try {
                        const ok = await executarAcao(acao, artistIdResolvido);
                        if (ok) concluidos++;
                        else falhas++;
                    } catch (err) {
                        falhas++;
                        registrarLog(fmtUtils('Erro em "{label}": {msg}', 'Error in "{label}": {msg}', { label: acao.label, msg: err.message }));
                    }
                }

                const resumo = fmtUtils('Finalizado. OK: {ok} | Ignorados/Erros: {err}.', 'Finished. OK: {ok} | Skipped/Errors: {err}.', { ok: concluidos, err: falhas });
                statusBox.textContent = resumo;
                registrarLog(resumo);
            } finally {
                manutencaoRodando = false;
                btnExecutar.disabled = false;
                btnExecutar.textContent = tUtils('Executar manutenção', 'Run maintenance');
            }
        };

        corpo.appendChild(statusBox);
        corpo.appendChild(balaoDinheiro);
        corpo.appendChild(linhaInfoInferior);
        corpo.appendChild(balaoPowerBoost);
        corpo.appendChild(bannerPreShow);
        corpo.appendChild(btnExecutar);
        corpo.appendChild(logArea);
        corpo.appendChild(rodapeAssinatura);

        janelaShell.corpo.appendChild(corpo);
        carregarInfoBandaNaAbertura();

        const controlador = {
            elemento: janelaShell.janela,
            desmontar() {
                manutencaoRodando = false;
                limparLog();
                const modalFundos = document.getElementById(ID_MODAL_FUNDOS);
                if (modalFundos && modalFundos.parentNode) {
                    modalFundos.parentNode.removeChild(modalFundos);
                }
                const modalBoost = document.getElementById(ID_MODAL_POWER_BOOST);
                if (modalBoost && modalBoost.parentNode) {
                    modalBoost.parentNode.removeChild(modalBoost);
                }
                janelaShell.destruir();
                if (instanciaAtiva === controlador) {
                    instanciaAtiva = null;
                }
            }
        };

        instanciaAtiva = controlador;
        return controlador;
    }

    function desmontar() {
        if (instanciaAtiva && typeof instanciaAtiva.desmontar === 'function') {
            instanciaAtiva.desmontar();
        }
    }

    return {
        id: 'banda-manutencao-banda',
        get nome() {
            return tUtils('Banda - Manutenção da banda', 'Band - Band maintenance');
        },
        get descricao() {
            return tUtils(
                'Mostra saldo, gênero, ranking e Power Boost da banda, além de consertar equipamentos, transporte e escolher o bônus sobrenatural para entregar à equipe em segundo plano.',
                'Shows band balance, genre, rank and Power Boost, and repairs equipment, vehicle and delivers the supernatural bonus to the crew in the background.'
            );
        },
        corDestaque: '#34d399',
        montar,
        desmontar
    };
}
