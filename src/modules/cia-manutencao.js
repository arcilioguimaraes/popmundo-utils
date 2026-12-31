import { sleep, parseHTML } from '../core/dom.js';
import { criarJanelaModuloDireita } from '../core/window.js';
import { tUtils, fmtUtils } from '../core/i18n.js';
import { fetchComFilaGlobal } from '../core/request-queue.js';

// =========================================================================
// MÓDULO ISOLADO 4: Cia - Manutenção da companhia (janela própria à direita)
// =========================================================================
export function criarModuloManutencaoCompanhia() {
    const COOLDOWN_MS = 1500;
    const CACHE_PREFIX = 'popmundo_utils_cia_manutencao_resumo_v1:';
    const ID_JANELA_MODULO = 'popmundo-modulo-cia-manutencao';
    const ID_MODAL_LOCAIS = 'popmundo-cia-locais-modal';
    const NOTIF_COMPACT_ID = 'pm-cia-notif-compact';

    let reparoCompanhiaRodando = false;
    let pararReparoCompanhia = false;
    let instanciaAtiva = null;
    let empresasConhecidas = [];
    let modalEscBound = false;
    let personagemJogandoCache = null;
    let notifObserver = null;

    function limparTextoLocal(el) {
        return el ? el.textContent.replace(/\s+/g, ' ').trim() : '';
    }

    function obterChavePersonagemAtual() {
        const linkChar = document.querySelector('a[href*="/World/Popmundo.aspx/Character/"]');
        const href = linkChar ? (linkChar.getAttribute('href') || '') : '';
        const match = href.match(/\/Character\/(\d+)(?:[/?#]|$)/i);
        const charId = match && match[1] ? match[1] : 'default';
        return `${CACHE_PREFIX}${window.location.origin}:${charId}`;
    }

    function lerResumoSalvo() {
        try {
            const raw = localStorage.getItem(obterChavePersonagemAtual());
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            if (
                parsed &&
                typeof parsed.totalCompanhias === 'number' &&
                typeof parsed.totalLocais === 'number'
            ) {
                return parsed;
            }
            return null;
        } catch (_) {
            return null;
        }
    }

    function salvarResumo(totalCompanhias, totalLocais, empresas = null) {
        try {
            const listaEmpresas = Array.isArray(empresas)
                ? empresas.map(e => ({
                    id: String(e.id),
                    nome: String(e.nome || '').trim(),
                    qtdLocais: typeof e.qtdLocais === 'number' ? e.qtdLocais : null,
                    ehPresidente: typeof e.ehPresidente === 'boolean' ? e.ehPresidente : null
                }))
                : null;
            const payload = {
                totalCompanhias: Number(totalCompanhias) || 0,
                totalLocais: Number(totalLocais) || 0,
                empresas: listaEmpresas,
                atualizadoEm: Date.now()
            };
            localStorage.setItem(obterChavePersonagemAtual(), JSON.stringify(payload));
        } catch (_) {}
    }

    function ehPaginaLogin(doc, htmlTexto = '') {
        if (!doc) return false;

        const temAreaAutenticada = Boolean(
            doc.querySelector('#ppm-content, #ctl00_cphLeftColumn, #ppm-sidemenu')
        );
        if (temAreaAutenticada) return false;

        const temFormLogin = Boolean(
            doc.querySelector('form[action*="login" i], input[id*="txtPassword"], input[name*="txtPassword"], input[id*="Login"]')
        );
        const titulo = limparTextoLocal(doc.querySelector('title')).toLowerCase();
        const urlPareceLogin = /login|signin|logon/i.test(String(doc.location?.href || ''));

        return temFormLogin || urlPareceLogin || (/login|entrar/.test(titulo) && /senha|password/.test(htmlTexto.toLowerCase()));
    }

    function parseNotifReparoTexto(txt) {
        const limpo = String(txt || '').replace(/\s+/g, ' ').trim();
        if (!limpo) return null;
        const m = limpo.match(
            /(?:voc[êe]\s+reformou\s+e\s+elevou\s+a\s+condi[çc][ãa]o\s+de\s+(\d+)\s+loca(?:l|is)|you\s+(?:renovated|repaired)\s+and\s+(?:raised|improved)\s+the\s+condition\s+of\s+(\d+)\s+locale?s?)/i
        );
        if (!m) return null;
        const qtd = parseInt(m[1] || m[2] || '1', 10);
        return { qtdLocais: Number.isFinite(qtd) && qtd > 0 ? qtd : 1 };
    }

    function formatarResumoNotifReparo(totalLocais, totalEmpresas) {
        return fmtUtils(
            `Cia - Manutenção da companhia: {locais} ${totalLocais === 1 ? 'local reparado' : 'locais reparados'} em {empresas} ${totalEmpresas === 1 ? 'empresa' : 'empresas'}!`,
            `Corp - Company maintenance: {locais} ${totalLocais === 1 ? 'locale' : 'locales'} repaired across {empresas} ${totalEmpresas === 1 ? 'company' : 'companies'}!`,
            { locais: totalLocais, empresas: totalEmpresas }
        );
    }

    function compactarNotificacoesReparoDOM(doc = document) {
        if (!doc || typeof doc.querySelectorAll !== 'function') return;

        const selectors = [
            '#ppm-notifications div',
            '#ppm-notifications p',
            '#ppm-notifications li',
            '#notifications .notification',
            '#notifications div',
            '.notifications .notification',
            '.notifications div',
            '.notification-real',
            '.notification-success',
            '.notificationSuccess',
            '#ctl00_cphTopColumn_ctl00_divNotifications div',
            '#ctl00_cphTopColumn_ctl00_divNotifications p'
        ].join(', ');

        const excludedSel = `#${ID_JANELA_MODULO}, #${ID_MODAL_LOCAIS}, .box, .boxcontent, #ppm-sidemenu, #ppm-footer, table`;
        const candidates = Array.from(doc.querySelectorAll(selectors)).filter(el => {
            if (!el || el.id === NOTIF_COMPACT_ID) return false;
            if (el.dataset && el.dataset.pmCiaCompacted === '1') return false;
            if (typeof el.matches === 'function' && el.matches('#ppm-notifications, #notifications, .notifications, #ctl00_cphTopColumn_ctl00_divNotifications, #ppm-content')) {
                return false;
            }
            if (typeof el.closest === 'function' && el.closest(excludedSel)) return false;
            if (!parseNotifReparoTexto(el.textContent)) return false;
            const children = typeof el.querySelectorAll === 'function'
                ? Array.from(el.querySelectorAll('div, p, li, span'))
                : [];
            const hasInnerMatch = children.some(ch => ch !== el && parseNotifReparoTexto(ch.textContent));
            return !hasInnerMatch;
        });

        const visibleBars = candidates.filter(el => !el.style || el.style.display !== 'none');
        if (!visibleBars.length) return;

        const existingSummary = doc.getElementById(NOTIF_COMPACT_ID);
        if (!existingSummary && visibleBars.length < 2) return;

        const firstVisible = visibleBars[0];
        let targetContainer = null;
        let measuredMaxWidth = 0;
        if (firstVisible) {
            if (typeof firstVisible.closest === 'function') {
                targetContainer = firstVisible.closest('#notifications, #ppm-notifications, .notifications, #ctl00_cphTopColumn_ctl00_divNotifications');
            }
            if (!targetContainer) targetContainer = firstVisible.parentNode || null;
            if (targetContainer === doc.body || targetContainer === doc.documentElement) {
                targetContainer = doc.querySelector('#notifications, #ppm-notifications, .notifications, #ctl00_cphTopColumn_ctl00_divNotifications') || targetContainer;
            }
            try {
                const rect = typeof firstVisible.getBoundingClientRect === 'function' ? firstVisible.getBoundingClientRect() : null;
                if (rect && rect.width > 40) measuredMaxWidth = Math.round(rect.width);
            } catch (_) {}
        }

        let somaLocaisNovas = 0;
        visibleBars.forEach(el => {
            const parsed = parseNotifReparoTexto(el.textContent);
            somaLocaisNovas += parsed ? parsed.qtdLocais : 1;
            if (el.style && typeof el.style.setProperty === 'function') el.style.setProperty('display', 'none', 'important');
            else if (el.style) el.style.display = 'none';
            if (el.dataset) el.dataset.pmCiaCompacted = '1';
        });

        const prevEmpresas = existingSummary ? (Number(existingSummary.getAttribute('data-empresas') || '0') || 0) : 0;
        const prevLocais = existingSummary ? (Number(existingSummary.getAttribute('data-locais') || '0') || 0) : 0;
        const totalEmpresas = prevEmpresas + visibleBars.length;
        const totalLocais = prevLocais + somaLocaisNovas;
        const summaryText = formatarResumoNotifReparo(totalLocais, totalEmpresas);

        if (existingSummary) {
            existingSummary.setAttribute('data-empresas', String(totalEmpresas));
            existingSummary.setAttribute('data-locais', String(totalLocais));
            existingSummary.textContent = summaryText;
            if (existingSummary.style && typeof existingSummary.style.setProperty === 'function') existingSummary.style.setProperty('display', 'block', 'important');
            else if (existingSummary.style) existingSummary.style.display = 'block';
        } else {
            const bar = doc.createElement('div');
            bar.id = NOTIF_COMPACT_ID;
            bar.className = 'pmw-notif-bar';
            bar.setAttribute('data-empresas', String(totalEmpresas));
            bar.setAttribute('data-locais', String(totalLocais));
            if (bar.dataset) bar.dataset.pmCiaCompacted = '1';
            bar.textContent = summaryText;
            const css = [
                'display:block',
                'width:100%',
                measuredMaxWidth > 0 ? `max-width:${measuredMaxWidth}px` : 'max-width:100%',
                'box-sizing:border-box',
                'background:linear-gradient(to bottom, #6bbf36 0%, #489d19 100%)',
                'background-color:#56ab26',
                'border:1px solid #3f8a16',
                'border-radius:3px',
                'color:#ffffff',
                'text-align:center',
                'padding:4px 12px',
                'margin:2px auto 6px auto',
                'font-size:11.5px',
                'font-weight:400',
                'line-height:1.35',
                'font-family:Arial, Helvetica, sans-serif'
            ].join(';');
            if (bar.style) bar.style.cssText = css;

            const host = targetContainer || doc.querySelector('#notifications, #ppm-notifications, .notifications, #ctl00_cphTopColumn_ctl00_divNotifications');
            if (host && typeof host.insertBefore === 'function') {
                host.insertBefore(bar, host.firstChild || null);
            } else {
                const ppmContent = doc.querySelector('#ppm-content, #content, main');
                if (ppmContent && typeof ppmContent.prepend === 'function') {
                    ppmContent.prepend(bar);
                }
            }
        }
    }

    function setupNotificationCompactor() {
        compactarNotificacoesReparoDOM(document);
        if (notifObserver || typeof MutationObserver !== 'function' || !document.body) return;
        const target = document.querySelector('#ppm-notifications, #notifications, #ppm-content') || document.body;
        let scheduled = false;
        notifObserver = new MutationObserver(() => {
            if (scheduled) return;
            scheduled = true;
            setTimeout(() => {
                scheduled = false;
                compactarNotificacoesReparoDOM(document);
            }, 60);
        });
        notifObserver.observe(target, { childList: true, subtree: true });
    }

    function iniciarSegundoPlano() {
        setupNotificationCompactor();
    }

    function extrairNotificacaoPagina(doc) {
        if (!doc) return { tipo: '', texto: '' };
        const seletoresErroNotif = [
            '.notification-error',
            '.notificationError',
            '#ppm-notifications .error',
            '#ctl00_cphTopColumn_ctl00_divNotifications .error'
        ];
        for (const sel of seletoresErroNotif) {
            const el = doc.querySelector(sel);
            const txt = limparTextoLocal(el);
            if (txt && txt.length > 1) return { tipo: 'erro', texto: txt };
        }
        const seletoresNotif = [
            '.notification-success',
            '.notificationSuccess',
            '.notification-real',
            '#ppm-notifications div',
            '#ppm-notifications p',
            '#ctl00_cphTopColumn_ctl00_divNotifications div',
            '#ctl00_cphTopColumn_ctl00_divNotifications p'
        ];
        for (const sel of seletoresNotif) {
            const els = Array.from(doc.querySelectorAll(sel));
            for (const el of els) {
                const txt = limparTextoLocal(el);
                if (!txt || /nenhuma nova informa[çc][ãa]o|no new information/i.test(txt)) continue;
                const ehErro = /erro|n[ãa]o pode|n[ãa]o tem dinheiro|insuficiente|cannot|not enough|failed|aguard|esperar|must wait/i.test(txt);
                return { tipo: ehErro ? 'erro' : 'ok', texto: txt };
            }
        }
        return { tipo: '', texto: '' };
    }

    function extrairMensagemErro(doc) {
        if (!doc) return '';
        const seletoresErro = [
            '.validation-summary-errors',
            '[id*="ValidationSummary"]',
            '.error',
            '.alert-danger',
            '.validationMessage',
            '.ppm-error'
        ];
        for (const sel of seletoresErro) {
            const el = doc.querySelector(sel);
            if (el) {
                const txt = limparTextoLocal(el);
                if (txt && txt.length > 1) return txt;
            }
        }
        return '';
    }

    function botaoDisponivel(btn) {
        if (!btn) return false;
        if (btn.disabled) return false;
        const ariaDisabled = String(btn.getAttribute('aria-disabled') || '').toLowerCase();
        if (ariaDisabled === 'true') return false;
        const cls = String(btn.className || '').toLowerCase();
        if (/\bdisabled\b/.test(cls)) return false;
        return true;
    }

    function coletarDadosFormulario(doc, form, botaoAtivo) {
        const body = new URLSearchParams();
        const campos = form.querySelectorAll('input, select, textarea');

        campos.forEach(el => {
            const nome = el.getAttribute('name');
            if (!nome) return;
            if (el.disabled) return;

            const tipo = String(el.getAttribute('type') || '').toLowerCase();
            if ((tipo === 'checkbox' || tipo === 'radio') && !el.checked) return;
            if (tipo === 'submit' || tipo === 'button' || tipo === 'image' || tipo === 'reset') return;

            if (el.tagName === 'SELECT' && el.multiple) {
                Array.from(el.selectedOptions || []).forEach(opt => {
                    body.append(nome, opt.value ?? '');
                });
                return;
            }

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
                body.set(nome, el.value ?? '');
            }
        });

        if (botaoAtivo) {
            const nomeBotao = botaoAtivo.getAttribute('name') || botaoAtivo.getAttribute('id');
            const valorBotao = botaoAtivo.getAttribute('value') || 'Repair Locales';
            const tipoBotao = String(botaoAtivo.getAttribute('type') || '').toLowerCase();

            if (nomeBotao) {
                body.set(nomeBotao, valorBotao);
                if (tipoBotao === 'image') {
                    body.set(`${nomeBotao}.x`, '1');
                    body.set(`${nomeBotao}.y`, '1');
                }
            }
        }

        return body;
    }

    async function buscarPaginaBackground(url) {
        const urlAbsoluta = new URL(url, window.location.origin).href;
        const res = await fetchComFilaGlobal(urlAbsoluta, { credentials: 'include' }, { minGapMs: 850, retryOnRateLimit: true });
        if (res.status === 429 || res.status === 503) {
            throw new Error(fmtUtils('Servidor limitou requisições (HTTP {status}). Pausado com segurança.', 'Server rate-limited requests (HTTP {status}). Paused safely.', { status: res.status }));
        }
        if (!res.ok) {
            throw new Error(fmtUtils('Falha ao abrir página (HTTP {status})', 'Failed to open page (HTTP {status})', { status: res.status }));
        }
        const html = await res.text();
        const doc = parseHTML(html);
        if (ehPaginaLogin(doc, html)) {
            throw new Error(tUtils('Sessão expirada ou redirecionada para login.', 'Session expired or redirected to login.'));
        }
        return html;
    }

    async function enviarFormularioBackground(url, body) {
        const urlAbsoluta = new URL(url, window.location.origin).href;
        const res = await fetchComFilaGlobal(urlAbsoluta, {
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
        const doc = parseHTML(html);
        if (ehPaginaLogin(doc, html)) {
            throw new Error(tUtils('Sessão expirada ou redirecionada para login ao enviar o reparo.', 'Session expired or redirected to login while submitting repair.'));
        }
        return html;
    }

    function resolverActionFormulario(form, urlBase) {
        const action = form && typeof form.getAttribute === 'function' ? form.getAttribute('action') : '';
        if (action && action.trim()) {
            try {
                return new URL(action.trim(), urlBase || window.location.origin).href;
            } catch (_) {}
        }
        return new URL(urlBase, window.location.origin).href;
    }

    function extrairMoedaTexto(texto) {
        const m = String(texto || '').match(/(-?\s*(?:[0-9]{1,3}(?:[.,][0-9]{3})*|[0-9]+)(?:,[0-9]{2}|\.[0-9]{2})?\s*(?:M\$|\$|€|£))/i);
        return m && m[1] ? m[1].replace(/^-\s+/, '-').trim() : '';
    }

    function extrairCompanhias(doc) {
        const root = doc || document;
        const porId = new Map();
        root.querySelectorAll('a[href*="/Company/"]').forEach(a => {
            if (a.closest && a.closest('#ppm-sidemenu, nav, header, footer')) return;
            const href = a.getAttribute('href') || '';
            const m = href.match(/\/Company\/(\d+)(?:[/?#]|$)/i);
            if (!m || !m[1]) return;
            const id = m[1];
            const texto = limparTextoLocal(a);
            const nomeValido = texto && !/^[>»‹«•]+$/.test(texto) && !/^(?:ver|detalhes|details|abrir|open)$/i.test(texto)
                ? texto
                : '';
            if (!porId.has(id) || (!porId.get(id).nome && nomeValido)) {
                porId.set(id, { id, nome: nomeValido });
            }
        });
        return Array.from(porId.values()).map(item => ({
            id: item.id,
            nome: item.nome || fmtUtils('Companhia #{id}', 'Company #{id}', { id: item.id })
        }));
    }

    function extrairIdsCompanhias(doc) {
        return extrairCompanhias(doc).map(c => c.id);
    }

    function extrairNomeCompanhiaDaPagina(doc, fallback = '') {
        if (!doc) return fallback;
        const h = doc.querySelector('#ppm-content h1, #ppm-content h2, #ctl00_cphLeftColumn h1, #ctl00_cphLeftColumn h2');
        if (h) {
            const clone = h.cloneNode(true);
            clone.querySelectorAll('a, img, span.pm-cl-pill').forEach(n => n.remove());
            const txt = limparTextoLocal(clone);
            if (txt && !/^(?:informa[çc][ãa]o|locais da companhia|transferir dinheiro|notes)/i.test(txt)) {
                return txt;
            }
        }
        return fallback;
    }

    function normalizarNomeComparacao(txt) {
        return String(txt || '')
            .replace(/[★☆*]+/g, ' ')
            .replace(/\s+/g, ' ')
            .trim()
            .toLowerCase();
    }

    function extrairIdLocaleDeHref(href) {
        const s = String(href || '');
        const m = s.match(/\/Locale\/(?:[^/?#]+\/)*(\d+)(?:[/?#]|$)/i);
        return m && m[1] ? m[1] : s;
    }

    function extrairPresidenteDaPagina(doc) {
        if (!doc) return { id: '', nome: '' };
        const escopo = doc.querySelector('#ctl00_cphLeftColumn, #ppm-content') || doc.body;
        if (!escopo) return { id: '', nome: '' };

        const linhas = Array.from(escopo.querySelectorAll('tr'));
        for (const tr of linhas) {
            const tds = Array.from(tr.children).filter(c => c.tagName === 'TD' || c.tagName === 'TH');
            if (tds.length < 2) continue;
            const rot = limparTextoLocal(tds[0]).replace(/:\s*$/, '');
            if (/^(?:presidente|president|ceo|diretor(?:\(a\))?)$/i.test(rot)) {
                const link = tds[1].querySelector ? tds[1].querySelector('a[href*="/Character/"]') : null;
                const href = link ? (link.getAttribute('href') || '') : '';
                const m = href.match(/\/Character\/(\d+)(?:[/?#]|$)/i);
                const id = m && m[1] ? m[1] : '';
                const nome = limparTextoLocal(link || tds[1]);
                if (nome || id) return { id, nome };
            }
        }

        // Suporte também ao layout em cards (#pm-company-info) caso o HTML já tenha sido adaptado
        const cards = Array.from(escopo.querySelectorAll('.pm-cl-info-card, .box div, .box p'));
        for (const el of cards) {
            if (el.children && el.children.length > 6) continue;
            const txt = limparTextoLocal(el);
            const mTxt = txt.match(/^(?:presidente|president|ceo)\s*:?\s*(.+)$/i);
            if (mTxt && mTxt[1]) {
                const link = el.querySelector ? el.querySelector('a[href*="/Character/"]') : null;
                const href = link ? (link.getAttribute('href') || '') : '';
                const mId = href.match(/\/Character\/(\d+)(?:[/?#]|$)/i);
                return {
                    id: mId && mId[1] ? mId[1] : '',
                    nome: link ? limparTextoLocal(link) : mTxt[1].trim()
                };
            }
        }
        return { id: '', nome: '' };
    }

    function parseMoedaParaNumero(texto) {
        const raw = String(texto || '').replace(/[^0-9.,-]/g, '').trim();
        if (!raw) return NaN;
        const mDec = raw.match(/([.,])(\d{1,2})$/);
        if (mDec) {
            const sep = mDec[1];
            const idx = raw.lastIndexOf(sep);
            const intPart = raw.slice(0, idx).replace(/[.,]/g, '');
            const decPart = raw.slice(idx + 1);
            return parseFloat(`${intPart}.${decPart}`);
        }
        return parseFloat(raw.replace(/[.,]/g, ''));
    }

    function formatarDeltaPreview(valorNum) {
        const abs = Math.abs(valorNum);
        const sinal = valorNum < 0 ? '-' : '+';
        const formatado = abs.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        return ` ${sinal}${formatado} M$`;
    }

    function extrairNomePersonagemDoDocOverview(doc) {
        if (!doc) return { id: '', nome: '' };
        let id = '';
        const idHolderEl = doc.querySelector('.charPresBox .idHolder, .characterPresentation .idHolder');
        if (idHolderEl) {
            const mHolder = limparTextoLocal(idHolderEl).match(/(\d+)/);
            if (mHolder && mHolder[1]) id = mHolder[1];
        }
        if (!id) {
            const linkOwn = doc.querySelector('#ppm-sidemenu a[href*="/Character/"], #ppm-content a[href*="/Character/"]');
            if (linkOwn) {
                const m = (linkOwn.getAttribute('href') || '').match(/\/Character\/(\d+)(?:[/?#]|$)/i);
                if (m && m[1]) id = m[1];
            }
        }
        const headings = Array.from(doc.querySelectorAll('.charPresBox h2, .characterPresentation h2, #ppm-content .box h2, #ctl00_cphLeftColumn .box h2, #ppm-content h1, #ppm-content h2'));
        for (const h of headings) {
            const clone = h.cloneNode(true);
            if (clone.querySelectorAll) {
                clone.querySelectorAll('.idHolder, img, script, style').forEach(n => n.remove());
            }
            const nomeLimpo = limparTextoLocal(clone).replace(/[★☆*]+/g, '').trim();
            if (nomeLimpo && !/^(?:personagem|character|entrar|login|informa[çc][õo]es|notifica[çc][õo]es|[úu]ltima postagem|registros|intera[çc][õo]es|aten[çc][ãa]o|escolha)/i.test(nomeLimpo)) {
                return { id, nome: nomeLimpo };
            }
        }
        return { id, nome: '' };
    }

    async function obterPersonagemJogandoAtual() {
        if (personagemJogandoCache && (personagemJogandoCache.nome || personagemJogandoCache.id)) {
            return personagemJogandoCache;
        }

        // 1) Caixa de seleção de personagem no cabeçalho do jogo (ignora placeholders como "Mudar personagem")
        const selectChar = document.querySelector(
            '#ctl00_cphTopColumn_ctl00_ddlCharacters, ' +
            'select[id*="ddlCharacter" i], ' +
            'select[name*="ddlCharacter" i], ' +
            '#ppm-header select'
        );
        if (selectChar && selectChar.options && selectChar.selectedIndex >= 0) {
            const opt = selectChar.options[selectChar.selectedIndex];
            const nomeOpt = limparTextoLocal(opt).replace(/[★☆*]+/g, '').trim();
            const valOpt = String(opt && opt.value ? opt.value : '').trim();
            const parecePlaceholder = /^(?:mudar|trocar|escolha|selecione|switch|choose|select)\b/i.test(nomeOpt);
            if (nomeOpt && !parecePlaceholder && /^\d+$/.test(valOpt) && Number(valOpt) > 0) {
                personagemJogandoCache = {
                    id: valOpt,
                    nome: nomeOpt
                };
                return personagemJogandoCache;
            }
        }

        // 2) Se estiver na página inicial do próprio personagem
        if (/^\/World\/Popmundo\.aspx\/Character(?:\/\d+)?(?:$|[?#])/i.test(window.location.pathname)) {
            const sidemenu = document.getElementById('ppm-sidemenu');
            const ehProprio = !sidemenu || Boolean(sidemenu.querySelector('a[href*="/Character/Diary"], a[href*="/Character/Focus"], a[href*="/Character/Improve"]'));
            if (ehProprio) {
                const infoTela = extrairNomePersonagemDoDocOverview(document);
                if (infoTela.nome) {
                    personagemJogandoCache = infoTela;
                    return personagemJogandoCache;
                }
            }
        }

        // 3) Busca /World/Popmundo.aspx/Character em segundo plano (sempre abre o personagem logado)
        try {
            const htmlChar = await buscarPaginaBackground('/World/Popmundo.aspx/Character');
            const docChar = parseHTML(htmlChar);
            const infoChar = extrairNomePersonagemDoDocOverview(docChar);
            if (infoChar.nome || infoChar.id) {
                personagemJogandoCache = infoChar;
                return personagemJogandoCache;
            }
        } catch (_) {}

        return { id: '', nome: '' };
    }

    function extrairCaixaEmpresaDoDocumento(doc) {
        if (!doc) return '';
        const escopo = doc.querySelector('#ctl00_cphLeftColumn, #ppm-content') || doc.body;
        if (!escopo) return '';

        const textoEscopo = limparTextoLocal(escopo);
        const matchFundos = textoEscopo.match(/(?:fundos\s+dispon[íi]veis(?:\s+em[^:]+)?|available\s+funds(?:\s+in[^:]+)?)\s*:\s*([0-9.,]+\s*(?:M\$|\$|€|£))/i);
        if (matchFundos && matchFundos[1]) {
            return matchFundos[1].trim();
        }

        const linhas = Array.from(escopo.querySelectorAll('tr'));
        for (const tr of linhas) {
            const tds = Array.from(tr.children).filter(c => c.tagName === 'TD' || c.tagName === 'TH');
            if (tds.length < 2) continue;
            const rot = limparTextoLocal(tds[0]).replace(/:\s*$/, '');
            if (/^(?:dinheiro|cash|money|fundos|funds)$/i.test(rot)) {
                const val = extrairMoedaTexto(limparTextoLocal(tds[1]));
                if (val) return val;
            }
        }

        const cards = Array.from(escopo.querySelectorAll('.pm-cl-info-card, .box, div, p'));
        for (const el of cards) {
            if (el.children && el.children.length > 6) continue;
            const t = limparTextoLocal(el);
            const m = t.match(/^(?:dinheiro|cash|money)\s*:?\s*([0-9.,]+\s*(?:M\$|\$|€|£))$/i);
            if (m && m[1]) return m[1].trim();
        }
        return '';
    }

    function descobrirUrlTransferenciaLocais(doc, companyId = '') {
        if (doc && typeof doc.querySelectorAll === 'function') {
            const links = Array.from(doc.querySelectorAll('#ppm-sidemenu a[href], #ctl00_cphRightColumn a[href], .sidemenu a[href], a[href]'));
            const porTexto = links.find(a => {
                const href = String(a.getAttribute('href') || a.href || '');
                if (!/\/Company\//i.test(href)) return false;
                const txt = limparTextoLocal(a);
                return /transfer[êe]ncia\s+de\s+dinheiro\s+dos\s+locais|transfer\s+locale\s+money|transfer\s+money.*locale|locale\s+money\s+transfer/i.test(txt);
            });
            if (porTexto) {
                try {
                    return new URL(porTexto.getAttribute('href') || porTexto.href, window.location.origin).href;
                } catch (_) {}
            }

            const porHref = links.find(a => {
                const href = String(a.getAttribute('href') || a.href || '');
                return /\/Company\/[^/]*(?:Transfer|Money|Cash|LocaleMoney)/i.test(href) && !/\/Locales\/|Invest|Dividend|Donate|GiveMoney/i.test(href);
            });
            if (porHref) {
                try {
                    return new URL(porHref.getAttribute('href') || porHref.href, window.location.origin).href;
                } catch (_) {}
            }
        }
        if (companyId) {
            return new URL(`/World/Popmundo.aspx/Company/TransferMoney/${companyId}`, window.location.origin).href;
        }
        return '';
    }

    function descobrirUrlInvestirEmpresa(doc, companyId = '') {
        if (doc && typeof doc.querySelectorAll === 'function') {
            const links = Array.from(doc.querySelectorAll('#ppm-sidemenu a[href], #ctl00_cphRightColumn a[href], .sidemenu a[href], a[href]'));
            const porTexto = links.find(a => {
                const href = String(a.getAttribute('href') || a.href || '');
                if (!/\/Company\//i.test(href)) return false;
                const txt = limparTextoLocal(a);
                return /investir\s+dinheiro\s+na\s+companhia|invest\s+(?:money\s+in|in)\s+company|give\s+money\s+to\s+company|transferir\s+dinheiro\s+para/i.test(txt);
            });
            if (porTexto) {
                try {
                    return new URL(porTexto.getAttribute('href') || porTexto.href, window.location.origin).href;
                } catch (_) {}
            }

            const porHref = links.find(a => {
                const href = String(a.getAttribute('href') || a.href || '');
                return /\/Company\/[^/]*(?:InvestMoney|Invest|GiveMoney|DonateMoney|AddMoney)/i.test(href) && !/\/Locales\/|TransferMoney/i.test(href);
            });
            if (porHref) {
                try {
                    return new URL(porHref.getAttribute('href') || porHref.href, window.location.origin).href;
                } catch (_) {}
            }
        }
        if (companyId) {
            return new URL(`/World/Popmundo.aspx/Company/InvestMoney/${companyId}`, window.location.origin).href;
        }
        return '';
    }

    function descobrirUrlDividendosEmpresa(doc, companyId = '') {
        if (doc && typeof doc.querySelectorAll === 'function') {
            const links = Array.from(doc.querySelectorAll('#ppm-sidemenu a[href], #ctl00_cphRightColumn a[href], .sidemenu a[href], a[href]'));
            const porTexto = links.find(a => {
                const href = String(a.getAttribute('href') || a.href || '');
                if (!/\/Company\//i.test(href)) return false;
                const txt = limparTextoLocal(a);
                return /pagar\s+dividendos?|pay\s+dividends?/i.test(txt);
            });
            if (porTexto) {
                try {
                    return new URL(porTexto.getAttribute('href') || porTexto.href, window.location.origin).href;
                } catch (_) {}
            }

            const porHref = links.find(a => {
                const href = String(a.getAttribute('href') || a.href || '');
                return /\/Company\/[^/]*(?:PayDividends|Dividends?)/i.test(href) && !/\/Locales\//i.test(href);
            });
            if (porHref) {
                try {
                    return new URL(porHref.getAttribute('href') || porHref.href, window.location.origin).href;
                } catch (_) {}
            }
        }
        if (companyId) {
            return new URL(`/World/Popmundo.aspx/Company/PayDividends/${companyId}`, window.location.origin).href;
        }
        return '';
    }

    function analisarPaginaInvestirEmpresa(doc, urlBase = '') {
        if (!doc) return { valido: false };
        const escopo = doc.querySelector('#ctl00_cphLeftColumn, #ppm-content') || doc.body;
        if (!escopo) return { valido: false };

        let dinheiroNaMao = '';
        const blocosTexto = Array.from(escopo.querySelectorAll('p, .box div, .box'));
        for (const el of blocosTexto) {
            const t = limparTextoLocal(el);
            if (!t) continue;
            if (/a\s+seu\s+dispor|at\s+your\s+disposal|voc[êe]\s+tem|you\s+(?:currently\s+)?have/i.test(t)) {
                const m = extrairMoedaTexto(t);
                if (m) {
                    dinheiroNaMao = m;
                    break;
                }
            }
        }
        if (!dinheiroNaMao) {
            dinheiroNaMao = extrairMoedaTexto(limparTextoLocal(escopo));
        }

        const btnSubmit = Array.from(escopo.querySelectorAll('input[type="submit"], button[type="submit"], button:not([type])')).find(el =>
            /transferir\s+dinheiro|transfer\s+money|invest/i.test(`${el.getAttribute('value') || ''} ${el.textContent || ''}`.trim())
        ) || escopo.querySelector('form input[type="submit"], form button[type="submit"]') || null;

        const form = (btnSubmit && btnSubmit.closest && btnSubmit.closest('form')) || escopo.querySelector('form') || doc.querySelector('form');
        const input = form
            ? Array.from(form.querySelectorAll('input')).find(el => {
                const tipo = String(el.getAttribute('type') || 'text').toLowerCase();
                return ['text', 'number', ''].includes(tipo);
            }) || null
            : null;

        const erroMsg = extrairMensagemErro(doc);
        const notif = extrairNotificacaoPagina(doc);
        const btnRotulo = btnSubmit ? (btnSubmit.getAttribute('value') || limparTextoLocal(btnSubmit)) : '';

        return {
            valido: Boolean(form && input && btnSubmit && botaoDisponivel(btnSubmit)),
            doc,
            urlBase,
            form,
            input,
            btnSubmit,
            btnRotulo,
            dinheiroNaMao,
            erroMsg: erroMsg || (notif.tipo === 'erro' ? notif.texto : '')
        };
    }

    function analisarPaginaDividendosEmpresa(doc, urlBase = '') {
        if (!doc) return { valido: false };
        const escopo = doc.querySelector('#ctl00_cphLeftColumn, #ppm-content') || doc.body;
        if (!escopo) return { valido: false };

        let caixaBanco = extrairCaixaEmpresaDoDocumento(doc);
        let infoTaxa = '';
        let avisoImportante = '';
        let bloqueioMsg = extrairMensagemErro(doc);

        const paragrafos = Array.from(escopo.querySelectorAll('p, .box div'));
        for (const p of paragrafos) {
            if (p.children && p.children.length > 6) continue;
            const t = limparTextoLocal(p);
            if (!t) continue;
            if (!caixaBanco && /(?:no\s+banco|in\s+the\s+bank|tem\s+[0-9])/i.test(t)) {
                const m = extrairMoedaTexto(t);
                if (m) caixaBanco = m;
            }
            if (!infoTaxa && /taxar|tax\b|tribut/i.test(t)) {
                infoTaxa = t;
            }
            if (!avisoImportante && /uma\s+vez\s+por\s+ano|once\s+(?:a|per)\s+year|dois\s+meses|two\s+months/i.test(t)) {
                avisoImportante = t;
            }
            if (!bloqueioMsg && /j[áa]\s+(?:pagou|distribuiu)|already\s+(?:paid|distributed)|precisa\s+esperar|must\s+wait|apenas\s+uma\s+vez/i.test(t) && !/voc[êe]\s+s[óo]\s+pode\s+distribuir/i.test(t)) {
                bloqueioMsg = t;
            }
        }

        const btnSubmit = Array.from(escopo.querySelectorAll('input[type="submit"], button[type="submit"], button:not([type])')).find(el =>
            /pagar\s+dividendos?|pay\s+dividends?/i.test(`${el.getAttribute('value') || ''} ${el.textContent || ''}`.trim())
        ) || escopo.querySelector('form input[type="submit"], form button[type="submit"]') || null;

        const form = (btnSubmit && btnSubmit.closest && btnSubmit.closest('form')) || escopo.querySelector('form') || doc.querySelector('form');
        const input = form
            ? Array.from(form.querySelectorAll('input')).find(el => {
                const tipo = String(el.getAttribute('type') || 'text').toLowerCase();
                return ['text', 'number', ''].includes(tipo);
            }) || null
            : null;

        const notif = extrairNotificacaoPagina(doc);
        if (!bloqueioMsg && notif.tipo === 'erro') {
            bloqueioMsg = notif.texto;
        }
        const btnRotulo = btnSubmit ? (btnSubmit.getAttribute('value') || limparTextoLocal(btnSubmit)) : '';

        return {
            valido: Boolean(form && input && btnSubmit && botaoDisponivel(btnSubmit)),
            doc,
            urlBase,
            form,
            input,
            btnSubmit,
            btnRotulo,
            caixaBanco,
            infoTaxa,
            avisoImportante,
            bloqueioMsg
        };
    }

    function extrairQualidadeCelula(td) {
        if (!td) return { cheias: null, total: 5, texto: '—' };

        const clone = td.cloneNode(true);
        const sortEl = clone.querySelector ? clone.querySelector('.sortkey') : null;
        const sortNum = sortEl ? parseInt(limparTextoLocal(sortEl), 10) : NaN;
        if (sortEl && sortEl.parentNode) sortEl.parentNode.removeChild(sortEl);

        const imgs = Array.from(clone.querySelectorAll('img'));
        if (imgs.length > 0) {
            const total = imgs.length;
            const cheias = imgs.filter(img => {
                const meta = `${img.getAttribute('src') || ''} ${img.getAttribute('alt') || ''} ${img.getAttribute('title') || ''} ${img.className || ''}`.toLowerCase();
                return !/empty|grey|gray|off|blank|white|none|inactive|vazia/.test(meta);
            }).length;
            return { cheias, total, texto: `${cheias}/${total}` };
        }

        const txt = limparTextoLocal(clone);
        if (txt) {
            const estrelasCheias = (txt.match(/★/g) || []).length;
            const estrelasVazias = (txt.match(/☆/g) || []).length;
            if (estrelasCheias + estrelasVazias > 0) {
                const total = estrelasCheias + estrelasVazias;
                return { cheias: estrelasCheias, total, texto: `${estrelasCheias}/${total}` };
            }
            return { cheias: Number.isNaN(sortNum) ? null : sortNum, total: 5, texto: txt };
        }

        if (!Number.isNaN(sortNum)) {
            return { cheias: sortNum, total: 5, texto: `${sortNum}/5` };
        }
        return { cheias: null, total: 5, texto: '—' };
    }

    function extrairCondicaoCelula(td) {
        if (!td) return { pct: null, texto: '—' };

        const clone = td.cloneNode(true);
        const sortEl = clone.querySelector ? clone.querySelector('.sortkey') : null;
        const sortNum = sortEl ? parseInt(limparTextoLocal(sortEl), 10) : NaN;
        if (sortEl && sortEl.parentNode) sortEl.parentNode.removeChild(sortEl);

        const barra = clone.querySelector('div[class*="rogressBar" i], [title*="%"]');
        const fonteTxt = limparTextoLocal(barra || clone) || (barra ? (barra.getAttribute('title') || '') : '');
        const matchPct = String(fonteTxt || '').match(/(\d+(?:[.,]\d+)?)\s*%/);
        if (matchPct && matchPct[1]) {
            const pctNum = Math.max(0, Math.min(100, parseFloat(matchPct[1].replace(',', '.'))));
            return { pct: pctNum, texto: `${Math.round(pctNum)}%` };
        }

        if (!Number.isNaN(sortNum) && sortNum >= 0 && sortNum <= 100) {
            return { pct: sortNum, texto: `${sortNum}%` };
        }
        const txt = limparTextoLocal(clone);
        return { pct: null, texto: txt || '—' };
    }

    function extrairLocaisDetalhadosDaPagina(doc) {
        if (!doc) return [];
        const escopo = doc.querySelector('#ctl00_cphLeftColumn, #ppm-content') || doc.body;
        if (!escopo) return [];

        const tabelas = Array.from(escopo.querySelectorAll('table'));
        for (const table of tabelas) {
            const links = Array.from(table.querySelectorAll('a[href*="/Locale/"]'));
            if (links.length === 0) continue;

            const ths = Array.from(table.querySelectorAll('tr th')).map(th => limparTextoLocal(th).toLowerCase());
            const idxLocal = ths.findIndex(h => /loca(?:l|is|le)|nome|name/.test(h));
            const idxDinheiro = ths.findIndex(h => /dinheiro|money|cash|caixa/.test(h));
            const idxQualidade = ths.findIndex(h => /qualidade|quality/.test(h));
            const idxCondicao = ths.findIndex(h => /condi[çc][ãa]o|condition/.test(h));

            const locais = [];
            const vistas = new Set();
            const trs = Array.from(table.querySelectorAll('tr'));
            for (const tr of trs) {
                if (tr.querySelector('th')) continue;
                const tds = Array.from(tr.children).filter(c => c.tagName === 'TD');
                if (tds.length === 0) continue;

                const tdLocal = tds[idxLocal >= 0 ? idxLocal : 0];
                const link = (tdLocal && tdLocal.querySelector('a[href*="/Locale/"]')) || tr.querySelector('a[href*="/Locale/"]');
                if (!link) continue;

                const href = link.getAttribute('href') || '';
                const id = extrairIdLocaleDeHref(href);
                if (vistas.has(id)) continue;
                vistas.add(id);

                const nome = limparTextoLocal(link);
                let dinheiro = '';
                if (idxDinheiro >= 0 && tds[idxDinheiro]) {
                    dinheiro = extrairMoedaTexto(limparTextoLocal(tds[idxDinheiro]));
                } else {
                    for (const td of tds) {
                        const d = extrairMoedaTexto(limparTextoLocal(td));
                        if (d) { dinheiro = d; break; }
                    }
                }

                const qualidade = idxQualidade >= 0 && tds[idxQualidade]
                    ? extrairQualidadeCelula(tds[idxQualidade])
                    : { cheias: null, total: 5, texto: '—' };

                const condicao = idxCondicao >= 0 && tds[idxCondicao]
                    ? extrairCondicaoCelula(tds[idxCondicao])
                    : { pct: null, texto: '—' };

                let fullHref = href;
                try {
                    fullHref = new URL(href, window.location.origin).href;
                } catch (_) {}

                locais.push({
                    id: String(id),
                    nome,
                    href: fullHref,
                    dinheiro: dinheiro || '—',
                    qualidade,
                    condicao,
                    inputName: ''
                });
            }
            if (locais.length > 0) return locais;
        }
        return [];
    }

    function analisarPaginaTransferenciaLocais(doc, urlBase = '') {
        if (!doc) return { valido: false };
        const escopo = doc.querySelector('#ctl00_cphLeftColumn, #ppm-content') || doc.body;
        if (!escopo) return { valido: false };

        const btnSubmit =
            Array.from(doc.querySelectorAll('input[type="submit"], button')).find(el =>
                /transferir\s+dinheiro|transfer\s+money/i.test(`${el.getAttribute('value') || ''} ${el.textContent || ''}`.trim())
            ) || null;

        const tabela = Array.from(escopo.querySelectorAll('table')).find(t =>
            t.querySelector('a[href*="/Locale/"]') &&
            Array.from(t.querySelectorAll('input')).some(inp => {
                const tipo = String(inp.getAttribute('type') || 'text').toLowerCase();
                return !['hidden', 'submit', 'button', 'image', 'reset', 'checkbox', 'radio'].includes(tipo);
            })
        );

        const caixaEmpresa = extrairCaixaEmpresaDoDocumento(doc);
        const linhas = [];

        const trCandidatos = tabela
            ? Array.from(tabela.querySelectorAll('tr'))
            : Array.from(escopo.querySelectorAll('tr'));

        for (const tr of trCandidatos) {
            if (tr.querySelector('th')) continue;
            if (tr.querySelector('table')) continue;
            const link = tr.querySelector('a[href*="/Locale/"]');
            if (!link) continue;
            const href = link.getAttribute('href') || '';
            const id = extrairIdLocaleDeHref(href);
            const nome = limparTextoLocal(link);
            const dinheiro = extrairMoedaTexto(limparTextoLocal(tr)) || '';
            const input = Array.from(tr.querySelectorAll('input')).find(el => {
                const tipo = String(el.getAttribute('type') || 'text').toLowerCase();
                return !['hidden', 'submit', 'button', 'image', 'reset', 'checkbox', 'radio'].includes(tipo);
            });
            const inputName = input ? (input.getAttribute('name') || input.getAttribute('id') || '') : '';
            if (nome || inputName) {
                linhas.push({ id: String(id), nome, dinheiro, inputName });
            }
        }

        const form = (btnSubmit && btnSubmit.closest && btnSubmit.closest('form')) ||
            (tabela && tabela.closest && tabela.closest('form')) ||
            doc.querySelector('form');

        return {
            valido: Boolean(btnSubmit && form && linhas.length > 0),
            doc,
            urlBase,
            form,
            btnSubmit,
            caixaEmpresa,
            linhas
        };
    }

    function contarLocaisNaPagina(doc) {
        if (!doc) return 0;
        const escopo = doc.querySelector('#ctl00_cphLeftColumn, #ppm-content') || doc.body;
        if (!escopo) return 0;

        const linksLocais = Array.from(escopo.querySelectorAll('a[href*="/Locale/"]')).filter(a => {
            if (a.closest('#ppm-sidemenu, #ctl00_cphRightColumn, .rightColumn')) return false;
            return /\/Locale\/\d+(?:[/?#]|$)/i.test(a.getAttribute('href') || '');
        });

        if (linksLocais.length > 0) {
            const idsUnicos = new Set();
            linksLocais.forEach(a => {
                const m = (a.getAttribute('href') || '').match(/\/Locale\/\d+(?:[/?#]|$)/i);
                if (m && m[1]) {
                    idsUnicos.add(m[1]);
                } else {
                    idsUnicos.add(a.getAttribute('href'));
                }
            });
            return idsUnicos.size;
        }

        const linhasDados = Array.from(escopo.querySelectorAll('table.data tr')).filter(tr => {
            const temTd = tr.querySelectorAll('td').length > 0;
            const ehCabecalho = tr.querySelectorAll('th').length > 0;
            return temTd && !ehCabecalho;
        });

        return linhasDados.length;
    }

    function encontrarBotaoRepararLocais(doc) {
        if (!doc) return null;

        const candidatos = Array.from(
            doc.querySelectorAll('input[type="submit"], input[type="image"], button[type="submit"], button:not([type])')
        );

        const padroesTexto = [
            /repair\s*locales?/i,
            /reparar\s*(todos\s*(os\s*)?)?locais/i,
            /consertar\s*(todos\s*(os\s*)?)?locais/i,
            /repair\s*all/i,
            /reparar\s*tudo/i,
            /consertar\s*tudo/i
        ];

        const porRotulo = candidatos.find(el => {
            const rotulo = `${el.getAttribute('value') || ''} ${el.getAttribute('alt') || ''} ${el.getAttribute('title') || ''} ${el.textContent || ''}`.trim();
            return padroesTexto.some(rx => rx.test(rotulo));
        });
        if (porRotulo) return porRotulo;

        return (
            doc.querySelector('input[id*="btnRepair"][type="submit"], input[name*="btnRepair"][type="submit"], button[id*="btnRepair"]') ||
            doc.querySelector('input[type="submit"][value*="Repair" i]') ||
            null
        );
    }

    function montar(opcoes = {}) {
        if (instanciaAtiva && typeof instanciaAtiva.desmontar === 'function') {
            instanciaAtiva.desmontar();
        }

        const janelaShell = criarJanelaModuloDireita(
            ID_JANELA_MODULO,
            tUtils('Cia - Manutenção da companhia', 'Corp - Company maintenance'),
            '#f59e0b',
            () => {
                if (instanciaAtiva) instanciaAtiva.desmontar();
                if (typeof opcoes.onFechar === 'function') opcoes.onFechar();
            }
        );
        if (!janelaShell) return null;

        const corpo = document.createElement('div');

        const statusBox = document.createElement('div');
        statusBox.textContent = tUtils('Pronto para reparar locais em plano de fundo.', 'Ready to repair locales in the background.');
        statusBox.style.cssText = [
            'background:#232836',
            'border:1px solid #394157',
            'border-left:3px solid #f59e0b',
            'border-radius:7px',
            'padding:6px 9px',
            'margin-bottom:8px',
            'font-size:11px',
            'font-weight:600',
            'color:#ffffff'
        ].join(';');

        const baloesWrap = document.createElement('div');
        baloesWrap.style.cssText = [
            'display:grid',
            'grid-template-columns:1fr 1fr',
            'gap:8px',
            'margin-bottom:10px'
        ].join(';');

        function criarBalaoResumo(rotulo, corBorda, corFundo, corValor) {
            const balao = document.createElement('div');
            balao.style.cssText = [
                `background:${corFundo}`,
                `border:1px solid ${corBorda}`,
                'border-radius:8px',
                'padding:7px 8px',
                'text-align:center'
            ].join(';');

            const valorEl = document.createElement('strong');
            valorEl.textContent = '…';
            valorEl.style.cssText = [
                'display:block',
                'font-size:14px',
                'font-weight:700',
                `color:${corValor}`,
                'line-height:1.2'
            ].join(';');

            const labelEl = document.createElement('span');
            labelEl.textContent = rotulo;
            labelEl.style.cssText = [
                'display:block',
                'margin-top:2px',
                'font-size:10px',
                'font-weight:600',
                'color:#e5e7eb'
            ].join(';');

            balao.appendChild(valorEl);
            balao.appendChild(labelEl);
            return { balao, valorEl };
        }

        const balaoCompanhias = criarBalaoResumo(
            tUtils('Companhias', 'Companies'),
            'rgba(245, 158, 11, 0.55)',
            'rgba(120, 53, 15, 0.25)',
            '#fbbf24'
        );
        const balaoLocais = criarBalaoResumo(
            tUtils('Locais ▾', 'Locales ▾'),
            'rgba(56, 189, 248, 0.55)',
            'rgba(12, 74, 110, 0.25)',
            '#7dd3fc'
        );
        balaoLocais.balao.id = 'pm-cia-locais-btn';
        balaoLocais.balao.setAttribute('role', 'button');
        balaoLocais.balao.setAttribute('tabindex', '0');
        balaoLocais.balao.title = tUtils(
            'Clique para ver empresas, qualidade, condição e transferir dinheiro dos locais',
            'Click to inspect companies, quality, condition and transfer locale money'
        );
        balaoLocais.balao.style.cursor = 'pointer';
        balaoLocais.balao.style.transition = 'filter 0.12s ease';
        const dicaLocais = document.createElement('span');
        dicaLocais.textContent = tUtils('Gerenciar locais', 'Manage locales');
        dicaLocais.style.cssText = 'display:block;font-size:9px;font-weight:500;color:#94a3b8;margin-top:2px;';
        balaoLocais.balao.appendChild(dicaLocais);
        balaoLocais.balao.addEventListener('mouseenter', () => {
            balaoLocais.balao.style.filter = 'brightness(1.1)';
        });
        balaoLocais.balao.addEventListener('mouseleave', () => {
            balaoLocais.balao.style.filter = '';
        });

        baloesWrap.appendChild(balaoCompanhias.balao);
        baloesWrap.appendChild(balaoLocais.balao);

        function atualizarBaloes(totalCompanhias, totalLocais) {
            balaoCompanhias.valorEl.textContent = totalCompanhias === null ? '…' : String(totalCompanhias);
            balaoLocais.valorEl.textContent = totalLocais === null ? '…' : String(totalLocais);
        }

        const btnReparar = document.createElement('button');
        btnReparar.className = 'pmu-primary-action-btn';
        btnReparar.type = 'button';
        btnReparar.textContent = tUtils('Reparar todos os locais', 'Repair all locales');
        btnReparar.style.cssText = [
            'width:100%',
            'padding:7px 10px',
            'cursor:pointer',
            'background:#b45309',
            'color:#fffbeb',
            'border:1px solid #f59e0b',
            'border-radius:7px',
            'font-size:12px',
            'font-weight:700',
            'margin-bottom:8px'
        ].join(';');

        const logArea = document.createElement('textarea');
        logArea.readOnly = true;
        logArea.placeholder = tUtils('Log das companhias e locais em plano de fundo...', 'Background companies and locales log...');
        logArea.style.cssText = [
            'width:100%',
            'height:95px',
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
            'color:#9ca3af',
            'letter-spacing:0.3px'
        ].join(';');

        function registrarLog(texto) {
            logArea.value += `${texto}\n`;
            logArea.scrollTop = logArea.scrollHeight;
        }

        function aplicarEstiloBotaoReparar(rodando) {
            if (rodando) {
                btnReparar.textContent = tUtils('Parar reparo', 'Stop repair');
                btnReparar.style.background = '#991b1b';
                btnReparar.style.color = '#fef2f2';
                btnReparar.style.borderColor = '#ef4444';
            } else {
                btnReparar.textContent = tUtils('Reparar todos os locais', 'Repair all locales');
                btnReparar.style.background = '#b45309';
                btnReparar.style.color = '#fffbeb';
                btnReparar.style.borderColor = '#f59e0b';
            }
        }

        async function obterListaCompanhiasDetalhada() {
            const linkEscolha = document.querySelector('a[href*="/World/Popmundo.aspx/ChooseCompany"]');
            const urlEscolha = linkEscolha && linkEscolha.href
                ? linkEscolha.href
                : new URL('/World/Popmundo.aspx/ChooseCompany', window.location.origin).href;

            registrarLog(tUtils('Buscando lista de companhias em segundo plano...', 'Fetching company list in background...'));
            const html = await buscarPaginaBackground(urlEscolha);
            const doc = parseHTML(html);
            let empresas = extrairCompanhias(doc);

            if (!empresas.length && /\/Company\/\d+/i.test(window.location.pathname)) {
                empresas = extrairCompanhias(document);
            }
            const conhecidoPorId = new Map((empresasConhecidas || []).map(e => [String(e.id), e]));
            empresasConhecidas = empresas.map(e => {
                const ant = conhecidoPorId.get(String(e.id));
                return {
                    ...e,
                    qtdLocais: ant && typeof ant.qtdLocais === 'number' ? ant.qtdLocais : null,
                    ehPresidente: ant && typeof ant.ehPresidente === 'boolean' ? ant.ehPresidente : null
                };
            });
            return empresas;
        }

        async function obterListaCompanhias() {
            const lista = await obterListaCompanhiasDetalhada();
            return lista.map(e => e.id);
        }

        async function carregarTotaisUmaVezAoAbrir() {
            const salvo = lerResumoSalvo();
            if (salvo) {
                atualizarBaloes(salvo.totalCompanhias, salvo.totalLocais);
                if (Array.isArray(salvo.empresas) && salvo.empresas.length > 0) {
                    empresasConhecidas = salvo.empresas.map(e => ({ ...e }));
                }
                return salvo;
            }

            try {
                atualizarBaloes(null, null);
                const meuChar = await obterPersonagemJogandoAtual();
                const empresas = await obterListaCompanhiasDetalhada();
                const ids = empresas.map(e => e.id);
                atualizarBaloes(ids.length, null);

                let somaLocais = 0;
                const resumoEmpresas = [];
                for (let i = 0; i < empresas.length; i++) {
                    if (i > 0) {
                        await sleep(COOLDOWN_MS);
                    }
                    const emp = empresas[i];
                    const urlLocales = new URL(`/World/Popmundo.aspx/Company/Locales/${emp.id}`, window.location.origin).href;
                    let qtd = 0;
                    let ehPresidente = null;
                    try {
                        const htmlLocales = await buscarPaginaBackground(urlLocales);
                        const docLocales = parseHTML(htmlLocales);
                        qtd = contarLocaisNaPagina(docLocales);
                        somaLocais += qtd;
                        if (descobrirUrlTransferenciaLocais(docLocales, '')) {
                            ehPresidente = true;
                        } else {
                            try {
                                await sleep(600);
                                const urlComp = new URL(`/World/Popmundo.aspx/Company/${emp.id}`, window.location.origin).href;
                                const htmlComp = await buscarPaginaBackground(urlComp);
                                const docComp = parseHTML(htmlComp);
                                const pres = extrairPresidenteDaPagina(docComp);
                                if (pres.id && meuChar.id) {
                                    ehPresidente = pres.id === meuChar.id;
                                } else if (pres.nome && meuChar.nome) {
                                    ehPresidente = normalizarNomeComparacao(pres.nome) === normalizarNomeComparacao(meuChar.nome);
                                } else if (descobrirUrlTransferenciaLocais(docComp, '')) {
                                    ehPresidente = true;
                                } else if (pres.id || pres.nome) {
                                    ehPresidente = false;
                                }
                            } catch (_) {}
                        }
                    } catch (_) {}
                    resumoEmpresas.push({ id: emp.id, nome: emp.nome, qtdLocais: qtd, ehPresidente });
                }

                empresasConhecidas = resumoEmpresas;
                atualizarBaloes(ids.length, somaLocais);
                salvarResumo(ids.length, somaLocais, resumoEmpresas);
                return { totalCompanhias: ids.length, totalLocais: somaLocais, empresas: resumoEmpresas };
            } catch (_) {
                atualizarBaloes(0, 0);
                return { totalCompanhias: 0, totalLocais: 0, empresas: [] };
            }
        }

        async function repararLocaisDaCompanhia(companyId) {
            const urlLocales = new URL(`/World/Popmundo.aspx/Company/Locales/${companyId}`, window.location.origin).href;
            registrarLog(fmtUtils('Companhia {id}: verificando Locais...', 'Company {id}: checking Locales...', { id: companyId }));
            const html = await buscarPaginaBackground(urlLocales);
            const doc = parseHTML(html);

            const qtdLocais = contarLocaisNaPagina(doc);
            const ehPresDetectado = Boolean(descobrirUrlTransferenciaLocais(doc, ''));
            const botao = encontrarBotaoRepararLocais(doc);
            if (!botao) {
                registrarLog(fmtUtils('Companhia {id} ({qtd} local(is)): nenhum local precisa de reparo.', 'Company {id} ({qtd} locale(s)): no locale needs repair.', { id: companyId, qtd: qtdLocais }));
                return { reparado: false, qtdLocais, ehPresidente: ehPresDetectado ? true : null };
            }

            if (!botaoDisponivel(botao)) {
                registrarLog(fmtUtils('Companhia {id} ({qtd} local(is)): botão de reparo indisponível/desabilitado.', 'Company {id} ({qtd} locale(s)): repair button unavailable/disabled.', { id: companyId, qtd: qtdLocais }));
                return { reparado: false, qtdLocais, ehPresidente: ehPresDetectado ? true : null };
            }

            const form = botao.closest('form') || doc.querySelector('form');
            if (!form) {
                registrarLog(fmtUtils('Companhia {id}: formulário de reparo não encontrado.', 'Company {id}: repair form not found.', { id: companyId }));
                return { reparado: false, qtdLocais, ehPresidente: ehPresDetectado ? true : null };
            }

            const nomeBotao = botao.getAttribute('name') || botao.getAttribute('id');
            if (!nomeBotao) {
                registrarLog(fmtUtils('Companhia {id}: nome do botão de reparo ausente.', 'Company {id}: repair button name missing.', { id: companyId }));
                return { reparado: false, qtdLocais, ehPresidente: ehPresDetectado ? true : null };
            }

            const body = coletarDadosFormulario(doc, form, botao);
            await sleep(COOLDOWN_MS);

            const postHtml = await enviarFormularioBackground(urlLocales, body);
            const postDoc = parseHTML(postHtml);

            const erroPosPost = extrairMensagemErro(postDoc);
            if (erroPosPost) {
                registrarLog(fmtUtils('Companhia {id}: aviso/erro após envio — {err}', 'Company {id}: warning/error after submit — {err}', { id: companyId, err: erroPosPost }));
                return { reparado: false, qtdLocais, ehPresidente: ehPresDetectado ? true : null };
            }

            const botaoPosPost = encontrarBotaoRepararLocais(postDoc);
            if (botaoPosPost && botaoDisponivel(botaoPosPost)) {
                registrarLog(fmtUtils('Companhia {id}: reparo pode não ter sido concluído.', 'Company {id}: repair may not have completed.', { id: companyId }));
                return { reparado: false, qtdLocais, ehPresidente: ehPresDetectado ? true : null };
            }

            registrarLog(fmtUtils('Companhia {id}: todos os locais reparados!', 'Company {id}: all locales repaired!', { id: companyId }));
            return { reparado: true, qtdLocais, ehPresidente: ehPresDetectado ? true : null };
        }

        btnReparar.onclick = async () => {
            if (reparoCompanhiaRodando) {
                pararReparoCompanhia = true;
                statusBox.textContent = tUtils('Parando após a companhia atual...', 'Stopping after current company...');
                registrarLog(tUtils('Parada solicitada pelo usuário.', 'Stop requested by user.'));
                return;
            }

            reparoCompanhiaRodando = true;
            pararReparoCompanhia = false;
            aplicarEstiloBotaoReparar(true);
            logArea.value = '';

            let reparados = 0;
            let ignoradosOuErros = 0;
            let totalLocaisAcumulado = 0;

            try {
                const listaEmpresas = await obterListaCompanhiasDetalhada();
                const ids = listaEmpresas.map(e => e.id);
                atualizarBaloes(ids.length, null);

                if (!ids.length) {
                    atualizarBaloes(0, 0);
                    salvarResumo(0, 0, []);
                    statusBox.textContent = tUtils('Nenhuma companhia encontrada.', 'No companies found.');
                    registrarLog(tUtils('Nenhuma companhia encontrada.', 'No companies found.'));
                    return;
                }

                statusBox.textContent = fmtUtils('Companhias encontradas: {n}', 'Companies found: {n}', { n: ids.length });
                registrarLog(fmtUtils('Companhias encontradas: {n}', 'Companies found: {n}', { n: ids.length }));

                const resumoEmpresas = [];
                for (let i = 0; i < listaEmpresas.length; i++) {
                    if (i > 0) {
                        await sleep(COOLDOWN_MS);
                    }

                    if (pararReparoCompanhia) {
                        registrarLog(tUtils('Processo interrompido pelo usuário.', 'Process stopped by user.'));
                        break;
                    }

                    const emp = listaEmpresas[i];
                    const id = emp.id;
                    statusBox.textContent = fmtUtils('Companhia {cur}/{total} ({id})...', 'Company {cur}/{total} ({id})...', { cur: i + 1, total: ids.length, id });

                    try {
                        const resCia = await repararLocaisDaCompanhia(id);
                        const qtd = resCia.qtdLocais || 0;
                        totalLocaisAcumulado += qtd;
                        const empConhecida = (empresasConhecidas || []).find(e => String(e.id) === String(id));
                        const ehPresFinal = typeof resCia.ehPresidente === 'boolean'
                            ? resCia.ehPresidente
                            : (empConhecida && typeof empConhecida.ehPresidente === 'boolean' ? empConhecida.ehPresidente : null);
                        resumoEmpresas.push({ id, nome: emp.nome, qtdLocais: qtd, ehPresidente: ehPresFinal });
                        atualizarBaloes(ids.length, totalLocaisAcumulado);
                        if (resCia.reparado) reparados++;
                        else ignoradosOuErros++;
                    } catch (err) {
                        ignoradosOuErros++;
                        const empConhecida = (empresasConhecidas || []).find(e => String(e.id) === String(id));
                        resumoEmpresas.push({
                            id,
                            nome: emp.nome,
                            qtdLocais: 0,
                            ehPresidente: empConhecida && typeof empConhecida.ehPresidente === 'boolean' ? empConhecida.ehPresidente : null
                        });
                        registrarLog(fmtUtils('Erro na companhia {id}: {msg}', 'Error in company {id}: {msg}', { id, msg: err.message }));
                    }
                }

                if (resumoEmpresas.length === listaEmpresas.length) {
                    empresasConhecidas = resumoEmpresas;
                    salvarResumo(ids.length, totalLocaisAcumulado, resumoEmpresas);
                }
                atualizarBaloes(ids.length, totalLocaisAcumulado);
                const resumo = fmtUtils(
                    'Concluído. Reparados: {rep} | Sem reparo/Erros: {ign}.',
                    'Finished. Repaired: {rep} | No repair/Errors: {ign}.',
                    { rep: reparados, ign: ignoradosOuErros }
                );
                statusBox.textContent = resumo;
                registrarLog(resumo);
            } catch (err) {
                statusBox.textContent = fmtUtils('Erro: {msg}', 'Error: {msg}', { msg: err.message });
                registrarLog(fmtUtils('Falha geral: {msg}', 'General failure: {msg}', { msg: err.message }));
            } finally {
                reparoCompanhiaRodando = false;
                pararReparoCompanhia = false;
                aplicarEstiloBotaoReparar(false);
            }
        };

        function fecharModalLocais() {
            const modalAntigo = document.getElementById(ID_MODAL_LOCAIS);
            if (modalAntigo && modalAntigo.parentNode) {
                modalAntigo.parentNode.removeChild(modalAntigo);
            }
        }

        async function abrirModalLocais() {
            fecharModalLocais();

            const alvo = document.body || document.documentElement;
            if (!alvo) return;

            const modal = document.createElement('div');
            modal.id = ID_MODAL_LOCAIS;
            modal.setAttribute('data-pm-utils-window', '1');
            modal.style.cssText = [
                'position:fixed',
                'top:50%',
                'left:50%',
                'transform:translate(-50%,-50%)',
                'width:680px',
                'max-width:calc(100vw - 24px)',
                'max-height:86vh',
                'z-index:2147483647',
                'background:#181b22',
                'color:#ffffff',
                'border:1px solid #3c4459',
                'border-radius:12px',
                'box-shadow:0 18px 44px rgba(0,0,0,0.68)',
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
            hdrIcon.textContent = '🏢';
            hdrIcon.style.cssText = [
                'width:22px',
                'height:22px',
                'border-radius:6px',
                'background:rgba(56, 189, 248, 0.16)',
                'border:1px solid rgba(56, 189, 248, 0.45)',
                'color:#7dd3fc',
                'display:inline-flex',
                'align-items:center',
                'justify-content:center',
                'font-size:12px',
                'flex-shrink:0'
            ].join(';');

            const hdrTitle = document.createElement('span');
            hdrTitle.className = 'pmw-shell-title';
            hdrTitle.textContent = tUtils('Gerenciar locais das companhias', 'Manage company locales');
            hdrTitle.style.cssText = 'font-size:13px;font-weight:700;color:#ffffff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';

            const btnFecharModal = document.createElement('button');
            btnFecharModal.id = 'pm-cia-locais-close';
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
            bodyModal.style.cssText = 'padding:10px 12px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;flex:1;min-height:0;';

            const statusModal = document.createElement('div');
            statusModal.id = 'pm-cia-locais-status';
            statusModal.style.cssText = [
                'background:#232836',
                'border:1px solid #394157',
                'border-left:3px solid #38bdf8',
                'border-radius:7px',
                'padding:6px 9px',
                'font-size:11px',
                'font-weight:600',
                'color:#ffffff'
            ].join(';');
            statusModal.textContent = tUtils('Carregando companhias...', 'Loading companies...');

            const painelGlobal = document.createElement('div');
            painelGlobal.id = 'pm-cia-global-bar';
            painelGlobal.className = 'pmw-card';
            painelGlobal.style.cssText = [
                'background:#232732',
                'border:1px solid #3c4459',
                'border-radius:9px',
                'padding:8px 10px',
                'display:flex',
                'flex-direction:column',
                'gap:6px'
            ].join(';');

            const tituloGlobal = document.createElement('strong');
            tituloGlobal.textContent = tUtils('Transferência global (todas as empresas)', 'Global transfer (all companies)');
            tituloGlobal.style.cssText = 'font-size:11.5px;font-weight:700;color:#ffffff;';

            const linhaGlobalControles = document.createElement('div');
            linhaGlobalControles.style.cssText = 'display:flex;align-items:center;gap:6px;flex-wrap:wrap;';

            const inputGlobal = document.createElement('input');
            inputGlobal.id = 'pm-cia-global-input';
            inputGlobal.type = 'text';
            inputGlobal.inputMode = 'text';
            inputGlobal.placeholder = tUtils('Valor igual p/ todos locais (ex: 5000 / -5000)', 'Equal amount for all locales (e.g. 5000 / -5000)');
            inputGlobal.style.cssText = [
                'flex:1',
                'min-width:165px',
                'padding:5px 8px',
                'background:#12151d',
                'color:#ffffff',
                'border:1px solid #3c4459',
                'border-radius:6px',
                'font-size:11px',
                'box-sizing:border-box'
            ].join(';');

            const btnGlobalEnviar = document.createElement('button');
            btnGlobalEnviar.id = 'pm-cia-global-send-btn';
            btnGlobalEnviar.type = 'button';
            btnGlobalEnviar.className = 'pmu-primary-action-btn';
            btnGlobalEnviar.textContent = tUtils('Enviar para todas', 'Send to all');
            btnGlobalEnviar.style.cssText = [
                'padding:5px 10px',
                'background:#b45309',
                'color:#fffbeb',
                'border:1px solid #f59e0b',
                'border-radius:6px',
                'font-size:11px',
                'font-weight:700',
                'cursor:pointer',
                'white-space:nowrap'
            ].join(';');

            const btnGlobalRemoverTudo = document.createElement('button');
            btnGlobalRemoverTudo.id = 'pm-cia-global-drain-btn';
            btnGlobalRemoverTudo.type = 'button';
            btnGlobalRemoverTudo.textContent = tUtils('Remover tudo de todas', 'Withdraw all cash');
            btnGlobalRemoverTudo.style.cssText = [
                'padding:5px 10px',
                'background:#7f1d1d',
                'color:#fecaca',
                'border:1px solid #ef4444',
                'border-radius:6px',
                'font-size:11px',
                'font-weight:700',
                'cursor:pointer',
                'white-space:nowrap'
            ].join(';');

            const btnGlobalParar = document.createElement('button');
            btnGlobalParar.id = 'pm-cia-global-stop-btn';
            btnGlobalParar.type = 'button';
            btnGlobalParar.textContent = tUtils('Parar', 'Stop');
            btnGlobalParar.style.cssText = [
                'display:none',
                'padding:5px 10px',
                'background:#991b1b',
                'color:#fef2f2',
                'border:1px solid #ef4444',
                'border-radius:6px',
                'font-size:11px',
                'font-weight:700',
                'cursor:pointer',
                'white-space:nowrap'
            ].join(';');

            linhaGlobalControles.appendChild(inputGlobal);
            linhaGlobalControles.appendChild(btnGlobalEnviar);
            linhaGlobalControles.appendChild(btnGlobalRemoverTudo);
            linhaGlobalControles.appendChild(btnGlobalParar);
            painelGlobal.appendChild(tituloGlobal);
            painelGlobal.appendChild(linhaGlobalControles);

            const listaAcordeao = document.createElement('div');
            listaAcordeao.id = 'pm-cia-locais-list';
            listaAcordeao.style.cssText = 'display:flex;flex-direction:column;gap:8px;';

            bodyModal.appendChild(statusModal);
            bodyModal.appendChild(painelGlobal);
            bodyModal.appendChild(listaAcordeao);
            modal.appendChild(hdr);
            modal.appendChild(bodyModal);
            alvo.appendChild(modal);

            btnFecharModal.onclick = fecharModalLocais;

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
                    if (ev.key === 'Escape' && document.getElementById(ID_MODAL_LOCAIS)) {
                        fecharModalLocais();
                    }
                });
            }

            function definirStatusModal(txt, tipo = 'info') {
                statusModal.textContent = txt;
                if (tipo === 'erro') statusModal.style.borderLeftColor = '#f87171';
                else if (tipo === 'ok') statusModal.style.borderLeftColor = '#34d399';
                else statusModal.style.borderLeftColor = '#38bdf8';
            }

            function renderizarEstrelas(qualidade) {
                const wrap = document.createElement('span');
                wrap.title = qualidade && qualidade.texto ? qualidade.texto : '—';
                wrap.style.cssText = 'display:inline-flex;align-items:center;gap:1px;font-size:11px;line-height:1;';
                if (qualidade && typeof qualidade.cheias === 'number') {
                    const total = qualidade.total || 5;
                    for (let i = 0; i < total; i++) {
                        const st = document.createElement('span');
                        st.textContent = i < qualidade.cheias ? '★' : '☆';
                        st.style.color = i < qualidade.cheias ? '#facc15' : '#64748b';
                        wrap.appendChild(st);
                    }
                } else {
                    wrap.textContent = (qualidade && qualidade.texto) || '—';
                }
                return wrap;
            }

            function renderizarBarraCondicao(condicao) {
                const wrap = document.createElement('div');
                wrap.style.cssText = 'display:inline-flex;align-items:center;gap:5px;min-width:68px;';

                const pct = condicao && typeof condicao.pct === 'number' ? condicao.pct : null;
                if (pct !== null) {
                    const track = document.createElement('div');
                    track.style.cssText = 'flex:1;height:7px;background:#111827;border:1px solid #374151;border-radius:999px;overflow:hidden;min-width:34px;';
                    const fill = document.createElement('div');
                    const corBarra = pct >= 85 ? '#22c55e' : (pct >= 50 ? '#eab308' : '#ef4444');
                    fill.style.cssText = `height:100%;width:${Math.max(0, Math.min(100, pct))}%;background:${corBarra};border-radius:999px;`;
                    track.appendChild(fill);
                    wrap.appendChild(track);
                }

                const lbl = document.createElement('span');
                lbl.textContent = (condicao && condicao.texto) || '—';
                lbl.style.cssText = 'font-size:10.5px;font-weight:700;white-space:nowrap;';
                wrap.appendChild(lbl);
                return wrap;
            }

            async function carregarDetalhesEmpresa(estadoEmp, elementosEmp, forcar = false) {
                if (estadoEmp.carregando) return;
                if (estadoEmp.carregado && !forcar) return;

                estadoEmp.carregando = true;
                elementosEmp.statusCia.textContent = tUtils('Carregando caixa, qualidade, condição e dados de transferência...', 'Loading company cash, quality, condition and transfer form...');
                elementosEmp.corpoCia.innerHTML = '';
                elementosEmp.corpoCia.appendChild(elementosEmp.barraCaixa);
                elementosEmp.corpoCia.appendChild(elementosEmp.statusCia);

                try {
                    const meuChar = await obterPersonagemJogandoAtual();
                    const urlLocales = new URL(`/World/Popmundo.aspx/Company/Locales/${estadoEmp.id}`, window.location.origin).href;
                    const htmlLocales = await buscarPaginaBackground(urlLocales);
                    const docLocales = parseHTML(htmlLocales);

                    const nomeLocales = extrairNomeCompanhiaDaPagina(docLocales, '');
                    if (nomeLocales && !/^companhia\s*#/i.test(nomeLocales) && estadoEmp.nome.startsWith('Companhia #')) {
                        estadoEmp.nome = nomeLocales;
                        elementosEmp.tituloCia.textContent = estadoEmp.nome;
                    }

                    const locais = extrairLocaisDetalhadosDaPagina(docLocales);
                    let urlTransferencia = descobrirUrlTransferenciaLocais(docLocales, '');
                    let urlInvestir = descobrirUrlInvestirEmpresa(docLocales, '');
                    let urlDividendos = descobrirUrlDividendosEmpresa(docLocales, '');
                    let caixaEmpresa = extrairCaixaEmpresaDoDocumento(docLocales);
                    let presidente = { id: '', nome: '' };

                    // Busca a página inicial da empresa para verificar o Presidente e garantir dados completos
                    try {
                        await sleep(300);
                        const urlComp = new URL(`/World/Popmundo.aspx/Company/${estadoEmp.id}`, window.location.origin).href;
                        const htmlComp = await buscarPaginaBackground(urlComp);
                        const docComp = parseHTML(htmlComp);
                        const nomeComp = extrairNomeCompanhiaDaPagina(docComp, '');
                        if (nomeComp) {
                            estadoEmp.nome = nomeComp;
                            elementosEmp.tituloCia.textContent = estadoEmp.nome;
                        }
                        if (!caixaEmpresa) caixaEmpresa = extrairCaixaEmpresaDoDocumento(docComp);
                        if (!urlTransferencia) urlTransferencia = descobrirUrlTransferenciaLocais(docComp, '');
                        if (!urlInvestir) urlInvestir = descobrirUrlInvestirEmpresa(docComp, '');
                        if (!urlDividendos) urlDividendos = descobrirUrlDividendosEmpresa(docComp, '');
                        presidente = extrairPresidenteDaPagina(docComp);
                    } catch (_) {}

                    let ehPresidente = false;
                    if (presidente.id && meuChar.id) {
                        ehPresidente = presidente.id === meuChar.id;
                    } else if (presidente.nome && meuChar.nome) {
                        ehPresidente = normalizarNomeComparacao(presidente.nome) === normalizarNomeComparacao(meuChar.nome);
                    } else if (urlTransferencia) {
                        // Fallback seguro: o link de transferência só existe em "Opções da presidência"
                        ehPresidente = true;
                    }

                    let dadosTransfer = { valido: false };
                    if (ehPresidente) {
                        if (!urlTransferencia) {
                            urlTransferencia = descobrirUrlTransferenciaLocais(null, estadoEmp.id);
                        }
                        if (!urlInvestir) {
                            urlInvestir = descobrirUrlInvestirEmpresa(null, estadoEmp.id);
                        }
                        if (!urlDividendos) {
                            urlDividendos = descobrirUrlDividendosEmpresa(null, estadoEmp.id);
                        }
                        if (urlTransferencia) {
                            try {
                                await sleep(300);
                                const htmlTransfer = await buscarPaginaBackground(urlTransferencia);
                                const docTransfer = parseHTML(htmlTransfer);
                                dadosTransfer = analisarPaginaTransferenciaLocais(docTransfer, urlTransferencia);
                                if (dadosTransfer.caixaEmpresa) {
                                    caixaEmpresa = dadosTransfer.caixaEmpresa;
                                }
                            } catch (_) {}
                        }
                    }

                    if (dadosTransfer.valido && Array.isArray(dadosTransfer.linhas)) {
                        const mapaTransferId = new Map(dadosTransfer.linhas.map(l => [l.id, l]));
                        const mapaTransferNome = new Map(dadosTransfer.linhas.map(l => [normalizarNomeComparacao(l.nome), l]));
                        if (locais.length === 0) {
                            dadosTransfer.linhas.forEach(l => {
                                locais.push({
                                    id: l.id,
                                    nome: l.nome,
                                    href: '',
                                    dinheiro: l.dinheiro || '—',
                                    qualidade: { cheias: null, total: 5, texto: '—' },
                                    condicao: { pct: null, texto: '—' },
                                    inputName: l.inputName
                                });
                            });
                        } else {
                            locais.forEach(loc => {
                                const trItem = mapaTransferId.get(loc.id) || mapaTransferNome.get(normalizarNomeComparacao(loc.nome));
                                if (trItem) {
                                    if (trItem.dinheiro) loc.dinheiro = trItem.dinheiro;
                                    loc.inputName = trItem.inputName;
                                }
                            });
                        }
                    }

                    estadoEmp.qtdLocais = locais.length;
                    estadoEmp.locais = locais;
                    estadoEmp.caixaEmpresa = caixaEmpresa;
                    estadoEmp.ehPresidente = ehPresidente;
                    estadoEmp.presidenciaVerificada = true;
                    estadoEmp.presidenteNome = presidente.nome || '';
                    estadoEmp.urlTransferencia = urlTransferencia;
                    estadoEmp.urlInvestir = urlInvestir;
                    estadoEmp.urlDividendos = urlDividendos;
                    estadoEmp.dadosTransfer = dadosTransfer;
                    estadoEmp.dadosInvestir = null;
                    estadoEmp.dadosDividendos = null;
                    estadoEmp.carregado = true;

                    elementosEmp.badgePresidente.style.display = ehPresidente ? 'inline-flex' : 'none';
                    elementosEmp.badgeQtd.textContent = fmtUtils('{n} locais', '{n} locales', { n: locais.length });
                    elementosEmp.valorCaixa.textContent = caixaEmpresa || tUtils('Sem informação', 'No info');
                    if (Array.isArray(empresasConhecidas) && empresasConhecidas.length > 0) {
                        let alterouResumo = false;
                        empresasConhecidas = empresasConhecidas.map(e => {
                            if (String(e.id) === String(estadoEmp.id)) {
                                alterouResumo = true;
                                return { ...e, nome: estadoEmp.nome, qtdLocais: locais.length, ehPresidente };
                            }
                            return e;
                        });
                        if (alterouResumo) {
                            const totalLocaisAtual = empresasConhecidas.reduce((acc, item) => acc + (Number(item.qtdLocais) || 0), 0);
                            salvarResumo(empresasConhecidas.length, totalLocaisAtual, empresasConhecidas);
                        }
                    }
                    renderizarConteudoEmpresaExpandida(estadoEmp, elementosEmp);
                } catch (err) {
                    elementosEmp.statusCia.textContent = fmtUtils('Erro ao carregar empresa: {msg}', 'Error loading company: {msg}', { msg: err.message });
                } finally {
                    estadoEmp.carregando = false;
                }
            }

            function atualizarPreviewLinha(valorStr, spanPreview) {
                if (!spanPreview) return;
                const raw = String(valorStr || '').trim();
                if (!raw || !/^-?\d+$/.test(raw) || Number(raw) === 0) {
                    spanPreview.textContent = '';
                    return;
                }
                const num = parseInt(raw, 10);
                spanPreview.textContent = formatarDeltaPreview(num);
                spanPreview.style.color = num < 0 ? '#f87171' : '#4ade80';
            }

            async function executarEnvioLoteEmpresa(estadoEmp, elementosEmp, preenchidos) {
                if (estadoEmp.transferindo || !estadoEmp.dadosTransfer || !estadoEmp.dadosTransfer.valido) {
                    return false;
                }
                if (!preenchidos || preenchidos.length === 0) return false;

                estadoEmp.transferindo = true;
                elementosEmp.statusCia.textContent = tUtils('Enviando transferência em segundo plano...', 'Submitting transfer in the background...');
                definirStatusModal(fmtUtils('{cia}: transferindo para {n} local(is)...', '{cia}: transferring for {n} locale(s)...', { cia: estadoEmp.nome, n: preenchidos.length }), 'info');

                try {
                    const dt = estadoEmp.dadosTransfer;
                    const body = coletarDadosFormulario(dt.doc, dt.form, dt.btnSubmit);
                    estadoEmp.locais.forEach(loc => {
                        if (loc.inputName) body.set(loc.inputName, '');
                    });
                    preenchidos.forEach(({ loc, valor }) => {
                        body.set(loc.inputName, String(valor));
                    });

                    const urlPost = resolverActionFormulario(dt.form, dt.urlBase || estadoEmp.urlTransferencia);
                    const postHtml = await enviarFormularioBackground(urlPost, body);
                    const postDoc = parseHTML(postHtml);
                    const erroPost = extrairMensagemErro(postDoc);

                    if (erroPost) {
                        elementosEmp.statusCia.textContent = erroPost;
                        definirStatusModal(erroPost, 'erro');
                        registrarLog(`${estadoEmp.nome}: ${erroPost}`);
                        await carregarDetalhesEmpresa(estadoEmp, elementosEmp, true);
                        return false;
                    }

                    const novoTransfer = analisarPaginaTransferenciaLocais(postDoc, urlPost);
                    if (novoTransfer.valido) {
                        estadoEmp.dadosTransfer = novoTransfer;
                        if (novoTransfer.caixaEmpresa) {
                            estadoEmp.caixaEmpresa = novoTransfer.caixaEmpresa;
                        }
                        const mapaId = new Map(novoTransfer.linhas.map(l => [l.id, l]));
                        const mapaNome = new Map(novoTransfer.linhas.map(l => [normalizarNomeComparacao(l.nome), l]));
                        estadoEmp.locais.forEach(loc => {
                            delete loc._valorTransferDigitado;
                            const upd = mapaId.get(loc.id) || mapaNome.get(normalizarNomeComparacao(loc.nome));
                            if (upd) {
                                if (upd.dinheiro) loc.dinheiro = upd.dinheiro;
                                if (upd.inputName) loc.inputName = upd.inputName;
                            }
                        });
                        estadoEmp.rascunhoLote = '';
                        renderizarConteudoEmpresaExpandida(estadoEmp, elementosEmp);
                    } else {
                        await carregarDetalhesEmpresa(estadoEmp, elementosEmp, true);
                    }

                    const msgOk = fmtUtils(
                        '{cia}: transferência concluída para {n} local(is)!',
                        '{cia}: transfer completed for {n} locale(s)!',
                        { cia: estadoEmp.nome, n: preenchidos.length }
                    );
                    elementosEmp.statusCia.textContent = msgOk;
                    definirStatusModal(msgOk, 'ok');
                    statusBox.textContent = msgOk;
                    registrarLog(msgOk);
                    return true;
                } catch (err) {
                    const msgErr = err && err.message ? err.message : tUtils('Falha ao transferir dinheiro.', 'Failed to transfer money.');
                    elementosEmp.statusCia.textContent = msgErr;
                    definirStatusModal(msgErr, 'erro');
                    registrarLog(`${estadoEmp.nome}: ${msgErr}`);
                    return false;
                } finally {
                    estadoEmp.transferindo = false;
                }
            }

            async function carregarDadosCaixaEmpresa(estadoEmp, elementosEmp, tipo, forcar = false) {
                if (!estadoEmp.ehPresidente) return null;
                if (tipo === 'investir') {
                    if (estadoEmp.dadosInvestir && !forcar) return estadoEmp.dadosInvestir;
                    const url = estadoEmp.urlInvestir || descobrirUrlInvestirEmpresa(null, estadoEmp.id);
                    estadoEmp.urlInvestir = url;
                    const html = await buscarPaginaBackground(url);
                    const doc = parseHTML(html);
                    const dados = analisarPaginaInvestirEmpresa(doc, url);
                    estadoEmp.dadosInvestir = dados;
                    if (dados.dinheiroNaMao) {
                        estadoEmp.dinheiroNaMao = dados.dinheiroNaMao;
                    }
                    return dados;
                }
                if (estadoEmp.dadosDividendos && !forcar) return estadoEmp.dadosDividendos;
                const url = estadoEmp.urlDividendos || descobrirUrlDividendosEmpresa(null, estadoEmp.id);
                estadoEmp.urlDividendos = url;
                const html = await buscarPaginaBackground(url);
                const doc = parseHTML(html);
                const dados = analisarPaginaDividendosEmpresa(doc, url);
                estadoEmp.dadosDividendos = dados;
                if (dados.caixaBanco) {
                    estadoEmp.caixaEmpresa = dados.caixaBanco;
                    elementosEmp.valorCaixa.textContent = dados.caixaBanco;
                }
                return dados;
            }

            async function executarAcaoCaixaEmpresa(estadoEmp, elementosEmp, tipo, valorStr) {
                if (estadoEmp.enviandoCaixa) return false;
                const dados = tipo === 'investir' ? estadoEmp.dadosInvestir : estadoEmp.dadosDividendos;
                if (!dados || !dados.valido || !dados.form || !dados.input || !dados.btnSubmit) {
                    return false;
                }

                estadoEmp.enviandoCaixa = true;
                try {
                    const body = coletarDadosFormulario(dados.doc, dados.form, dados.btnSubmit);
                    const nomeCampo = dados.input.getAttribute('name') || dados.input.getAttribute('id');
                    if (!nomeCampo) {
                        throw new Error(tUtils('Campo de valor não encontrado no formulário.', 'Amount input not found in form.'));
                    }
                    body.set(nomeCampo, valorStr);

                    const urlPost = resolverActionFormulario(dados.form, dados.urlBase);
                    await sleep(COOLDOWN_MS);
                    const postHtml = await enviarFormularioBackground(urlPost, body);
                    const postDoc = parseHTML(postHtml);

                    const erroPost = extrairMensagemErro(postDoc);
                    const notifPost = extrairNotificacaoPagina(postDoc);
                    if (erroPost || notifPost.tipo === 'erro') {
                        const msgErro = erroPost || notifPost.texto;
                        estadoEmp.statusCaixaMsg = { tipo: 'erro', texto: msgErro };
                        definirStatusModal(msgErro, 'erro');
                        registrarLog(`${estadoEmp.nome}: ${msgErro}`);
                        await carregarDadosCaixaEmpresa(estadoEmp, elementosEmp, tipo, true);
                        renderizarPainelCaixa(estadoEmp, elementosEmp);
                        return false;
                    }

                    if (tipo === 'investir') {
                        const novoInv = analisarPaginaInvestirEmpresa(postDoc, urlPost);
                        if (novoInv.dinheiroNaMao) {
                            estadoEmp.dinheiroNaMao = novoInv.dinheiroNaMao;
                        }
                        estadoEmp.dadosInvestir = novoInv.form ? novoInv : null;
                        // Atualiza saldo da empresa buscando a página principal da cia ou dividendos
                        try {
                            await sleep(400);
                            const htmlComp = await buscarPaginaBackground(`/World/Popmundo.aspx/Company/${estadoEmp.id}`);
                            const docComp = parseHTML(htmlComp);
                            const novoCaixa = extrairCaixaEmpresaDoDocumento(docComp);
                            if (novoCaixa) {
                                estadoEmp.caixaEmpresa = novoCaixa;
                                elementosEmp.valorCaixa.textContent = novoCaixa;
                            }
                            if (!estadoEmp.dinheiroNaMao) {
                                await carregarDadosCaixaEmpresa(estadoEmp, elementosEmp, 'investir', true);
                            }
                        } catch (_) {}
                        const msgOk = notifPost.texto || fmtUtils(
                            '{cia}: {v} M$ transferidos para a companhia!',
                            '{cia}: {v} M$ transferred to company!',
                            { cia: estadoEmp.nome, v: valorStr }
                        );
                        estadoEmp.statusCaixaMsg = { tipo: 'ok', texto: msgOk };
                        definirStatusModal(msgOk, 'ok');
                        statusBox.textContent = msgOk;
                        registrarLog(msgOk);
                    } else {
                        const novoDiv = analisarPaginaDividendosEmpresa(postDoc, urlPost);
                        if (novoDiv.caixaBanco) {
                            estadoEmp.caixaEmpresa = novoDiv.caixaBanco;
                            elementosEmp.valorCaixa.textContent = novoDiv.caixaBanco;
                        } else {
                            try {
                                await sleep(400);
                                const htmlComp = await buscarPaginaBackground(`/World/Popmundo.aspx/Company/${estadoEmp.id}`);
                                const docComp = parseHTML(htmlComp);
                                const novoCaixa = extrairCaixaEmpresaDoDocumento(docComp);
                                if (novoCaixa) {
                                    estadoEmp.caixaEmpresa = novoCaixa;
                                    elementosEmp.valorCaixa.textContent = novoCaixa;
                                }
                            } catch (_) {}
                        }
                        estadoEmp.dadosDividendos = novoDiv.form ? novoDiv : null;
                        const msgOk = notifPost.texto || fmtUtils(
                            '{cia}: dividendos de {v} M$ pagos aos acionistas!',
                            '{cia}: dividends of {v} M$ paid to shareholders!',
                            { cia: estadoEmp.nome, v: valorStr }
                        );
                        estadoEmp.statusCaixaMsg = { tipo: 'ok', texto: msgOk };
                        definirStatusModal(msgOk, 'ok');
                        statusBox.textContent = msgOk;
                        registrarLog(msgOk);
                    }

                    renderizarPainelCaixa(estadoEmp, elementosEmp);
                    return true;
                } catch (err) {
                    const msgErr = err && err.message ? err.message : tUtils('Falha ao processar ação.', 'Failed to process action.');
                    estadoEmp.statusCaixaMsg = { tipo: 'erro', texto: msgErr };
                    definirStatusModal(msgErr, 'erro');
                    registrarLog(`${estadoEmp.nome}: ${msgErr}`);
                    renderizarPainelCaixa(estadoEmp, elementosEmp);
                    return false;
                } finally {
                    estadoEmp.enviandoCaixa = false;
                }
            }

            function renderizarPainelCaixa(estadoEmp, elementosEmp) {
                const { painelCaixaCia, chevronCaixa } = elementosEmp;
                if (!painelCaixaCia) return;
                if (chevronCaixa) {
                    chevronCaixa.textContent = estadoEmp.caixaExpandida ? '▾' : '▸';
                }
                if (!estadoEmp.caixaExpandida) {
                    painelCaixaCia.style.display = 'none';
                    return;
                }

                painelCaixaCia.style.display = 'flex';
                painelCaixaCia.innerHTML = '';

                if (!estadoEmp.ehPresidente) {
                    const avisoPres = document.createElement('div');
                    avisoPres.className = 'pmw-muted';
                    avisoPres.style.cssText = 'font-size:11px;color:#cbd5e1;';
                    avisoPres.textContent = tUtils(
                        'Apenas o(a) presidente da companhia pode investir dinheiro ou pagar dividendos.',
                        'Only the company president can invest money or pay dividends.'
                    );
                    painelCaixaCia.appendChild(avisoPres);
                    return;
                }

                // Linha com dinheiro na mão do personagem (visível ao expandir o balão verde)
                const linhaBolso = document.createElement('div');
                linhaBolso.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;padding:5px 8px;background:rgba(30,41,59,0.55);border:1px solid #334155;border-radius:6px;font-size:11px;';
                const lblBolso = document.createElement('span');
                lblBolso.className = 'pmw-muted';
                lblBolso.textContent = tUtils('Dinheiro na mão (seu personagem):', 'Cash on hand (your character):');
                const valBolso = document.createElement('strong');
                valBolso.setAttribute('data-char-cash-hand', estadoEmp.id);
                valBolso.textContent = estadoEmp.dinheiroNaMao
                    ? estadoEmp.dinheiroNaMao
                    : (estadoEmp.carregandoCaixa ? tUtils('Carregando...', 'Loading...') : '—');
                valBolso.style.cssText = 'font-size:11.5px;font-weight:700;color:#93c5fd;';
                linhaBolso.appendChild(lblBolso);
                linhaBolso.appendChild(valBolso);
                painelCaixaCia.appendChild(linhaBolso);

                // Botões de opção: Transferir dinheiro | Pagar dividendos
                const abasWrap = document.createElement('div');
                abasWrap.style.cssText = 'display:flex;align-items:center;gap:6px;flex-wrap:wrap;';

                const criarBotaoAba = (abaId, rotulo) => {
                    const ativo = estadoEmp.abaCaixa === abaId;
                    const btn = document.createElement('button');
                    btn.type = 'button';
                    btn.setAttribute('data-company-cash-tab', abaId);
                    btn.textContent = rotulo;
                    btn.style.cssText = ativo
                        ? 'flex:1;min-width:130px;padding:5px 9px;background:#1e3a5f;color:#e0f2fe;border:1px solid #38bdf8;border-radius:6px;font-size:11px;font-weight:700;cursor:pointer;'
                        : 'flex:1;min-width:130px;padding:5px 9px;background:#2b303d;color:#cbd5e1;border:1px solid #3c4459;border-radius:6px;font-size:11px;font-weight:600;cursor:pointer;';
                    btn.onclick = async () => {
                        estadoEmp.abaCaixa = abaId;
                        estadoEmp.statusCaixaMsg = null;
                        renderizarPainelCaixa(estadoEmp, elementosEmp);
                        if ((abaId === 'investir' && !estadoEmp.dadosInvestir) || (abaId === 'dividendos' && !estadoEmp.dadosDividendos)) {
                            estadoEmp.carregandoCaixa = true;
                            renderizarPainelCaixa(estadoEmp, elementosEmp);
                            try {
                                await carregarDadosCaixaEmpresa(estadoEmp, elementosEmp, abaId, false);
                            } catch (err) {
                                estadoEmp.statusCaixaMsg = { tipo: 'erro', texto: err && err.message ? err.message : tUtils('Falha ao carregar opções.', 'Failed to load options.') };
                            } finally {
                                estadoEmp.carregandoCaixa = false;
                                renderizarPainelCaixa(estadoEmp, elementosEmp);
                            }
                        }
                    };
                    return btn;
                };

                abasWrap.appendChild(criarBotaoAba('investir', tUtils('Transferir dinheiro', 'Transfer money')));
                abasWrap.appendChild(criarBotaoAba('dividendos', tUtils('Pagar dividendos', 'Pay dividends')));
                painelCaixaCia.appendChild(abasWrap);

                if (estadoEmp.carregandoCaixa) {
                    const carregando = document.createElement('div');
                    carregando.className = 'pmw-muted';
                    carregando.style.cssText = 'font-size:11px;padding:2px 0;';
                    carregando.textContent = tUtils('Carregando formulário da companhia...', 'Loading company form...');
                    painelCaixaCia.appendChild(carregando);
                } else if (estadoEmp.abaCaixa === 'investir') {
                    const dados = estadoEmp.dadosInvestir;
                    const tituloInv = document.createElement('div');
                    tituloInv.style.cssText = 'font-size:11px;font-weight:700;';
                    tituloInv.textContent = tUtils('Quanto você quer dar?', 'How much do you want to give?');
                    painelCaixaCia.appendChild(tituloInv);

                    const descInv = document.createElement('div');
                    descInv.className = 'pmw-muted';
                    descInv.style.cssText = 'font-size:10.5px;';
                    descInv.textContent = estadoEmp.dinheiroNaMao
                        ? fmtUtils(
                            'Digite um número inteiro (sem decimais). Você tem {v} a seu dispor.',
                            'Enter a whole integer (no decimals). You have {v} at your disposal.',
                            { v: estadoEmp.dinheiroNaMao }
                        )
                        : tUtils(
                            'Digite um número inteiro (sem decimais) para transferir do seu bolso para a companhia.',
                            'Enter a whole integer (no decimals) to transfer from your pocket to the company.'
                        );
                    painelCaixaCia.appendChild(descInv);

                    const rowInv = document.createElement('div');
                    rowInv.style.cssText = 'display:flex;align-items:center;gap:6px;flex-wrap:wrap;';

                    const inpInv = document.createElement('input');
                    inpInv.type = 'text';
                    inpInv.inputMode = 'numeric';
                    inpInv.setAttribute('data-company-invest-input', estadoEmp.id);
                    inpInv.placeholder = tUtils('Valor inteiro (ex: 50000)', 'Whole amount (e.g. 50000)');
                    inpInv.disabled = !(dados && dados.valido) || estadoEmp.enviandoCaixa;
                    inpInv.style.cssText = 'flex:1;min-width:145px;padding:5px 7px;background:#12151d;color:#ffffff;border:1px solid #3c4459;border-radius:5px;font-size:11px;box-sizing:border-box;';

                    const btnInv = document.createElement('button');
                    btnInv.type = 'button';
                    btnInv.className = 'pmu-primary-action-btn';
                    btnInv.setAttribute('data-company-invest-btn', estadoEmp.id);
                    btnInv.textContent = fmtUtils('Transferir dinheiro para {cia}', 'Transfer money to {cia}', { cia: estadoEmp.nome });
                    btnInv.disabled = !(dados && dados.valido) || estadoEmp.enviandoCaixa;
                    btnInv.style.cssText = `padding:5px 10px;background:#15803d;color:#f0fdf4;border:1px solid #22c55e;border-radius:5px;font-size:11px;font-weight:700;cursor:${btnInv.disabled ? 'not-allowed' : 'pointer'};${btnInv.disabled ? 'opacity:0.5;' : ''}`;

                    btnInv.onclick = async () => {
                        const raw = String(inpInv.value || '').trim();
                        if (!/^\d+$/.test(raw) || Number(raw) <= 0) {
                            estadoEmp.statusCaixaMsg = {
                                tipo: 'erro',
                                texto: tUtils('Digite um número inteiro positivo (sem decimais).', 'Enter a positive whole integer (no decimals).')
                            };
                            renderizarPainelCaixa(estadoEmp, elementosEmp);
                            return;
                        }
                        btnInv.disabled = true;
                        await executarAcaoCaixaEmpresa(estadoEmp, elementosEmp, 'investir', raw);
                    };

                    rowInv.appendChild(inpInv);
                    rowInv.appendChild(btnInv);
                    painelCaixaCia.appendChild(rowInv);

                    if (dados && !dados.valido && dados.erroMsg) {
                        const errBox = document.createElement('div');
                        errBox.style.cssText = 'font-size:10.5px;color:#ef4444;font-weight:600;';
                        errBox.dataset.pmThemeSwatch = '1';
                        errBox.textContent = dados.erroMsg;
                        painelCaixaCia.appendChild(errBox);
                    }
                } else {
                    const dados = estadoEmp.dadosDividendos;
                    const descDiv = document.createElement('div');
                    descDiv.className = 'pmw-muted';
                    descDiv.style.cssText = 'font-size:10.5px;';
                    descDiv.textContent = fmtUtils(
                        '{cia} tem {caixa} em caixa. Digite o valor total para distribuir igualmente entre os acionistas.',
                        '{cia} has {caixa} on hand. Enter the total amount to distribute equally among shareholders.',
                        { cia: estadoEmp.nome, caixa: estadoEmp.caixaEmpresa || '—' }
                    );
                    painelCaixaCia.appendChild(descDiv);

                    if (dados && dados.infoTaxa) {
                        const taxaEl = document.createElement('div');
                        taxaEl.className = 'pmw-muted';
                        taxaEl.style.cssText = 'font-size:10.5px;';
                        taxaEl.textContent = dados.infoTaxa;
                        painelCaixaCia.appendChild(taxaEl);
                    }

                    const avisoAnual = document.createElement('div');
                    avisoAnual.style.cssText = 'font-size:10px;padding:4px 7px;border-radius:5px;background:rgba(245,158,11,0.14);border:1px solid rgba(245,158,11,0.45);color:#fcd34d;font-weight:600;';
                    avisoAnual.textContent = (dados && dados.avisoImportante)
                        ? dados.avisoImportante
                        : tUtils(
                            'Informação importante: dividendos podem ser pagos apenas uma vez por ano (ou a cada dois meses se a empresa não tiver locais).',
                            'Important: dividends can only be paid once per year (or every two months if the company has no locales).'
                        );
                    painelCaixaCia.appendChild(avisoAnual);

                    const rowDiv = document.createElement('div');
                    rowDiv.style.cssText = 'display:flex;align-items:center;gap:6px;flex-wrap:wrap;';

                    const inpDiv = document.createElement('input');
                    inpDiv.type = 'text';
                    inpDiv.inputMode = 'numeric';
                    inpDiv.setAttribute('data-company-dividends-input', estadoEmp.id);
                    inpDiv.placeholder = tUtils('Valor inteiro p/ acionista/total (ex: 100000)', 'Whole amount to distribute (e.g. 100000)');
                    inpDiv.disabled = !(dados && dados.valido) || estadoEmp.enviandoCaixa;
                    inpDiv.style.cssText = 'flex:1;min-width:145px;padding:5px 7px;background:#12151d;color:#ffffff;border:1px solid #3c4459;border-radius:5px;font-size:11px;box-sizing:border-box;';

                    const btnDiv = document.createElement('button');
                    btnDiv.type = 'button';
                    btnDiv.className = 'pmu-primary-action-btn';
                    btnDiv.setAttribute('data-company-dividends-btn', estadoEmp.id);
                    btnDiv.textContent = tUtils('Pagar dividendos', 'Pay dividends');
                    btnDiv.disabled = !(dados && dados.valido) || estadoEmp.enviandoCaixa;
                    btnDiv.style.cssText = `padding:5px 10px;background:#b45309;color:#fffbeb;border:1px solid #f59e0b;border-radius:5px;font-size:11px;font-weight:700;cursor:${btnDiv.disabled ? 'not-allowed' : 'pointer'};${btnDiv.disabled ? 'opacity:0.5;' : ''}`;

                    btnDiv.onclick = async () => {
                        const raw = String(inpDiv.value || '').trim();
                        if (!/^\d+$/.test(raw) || Number(raw) <= 0) {
                            estadoEmp.statusCaixaMsg = {
                                tipo: 'erro',
                                texto: tUtils('Digite um número inteiro positivo (sem decimais).', 'Enter a positive whole integer (no decimals).')
                            };
                            renderizarPainelCaixa(estadoEmp, elementosEmp);
                            return;
                        }
                        btnDiv.disabled = true;
                        await executarAcaoCaixaEmpresa(estadoEmp, elementosEmp, 'dividendos', raw);
                    };

                    rowDiv.appendChild(inpDiv);
                    rowDiv.appendChild(btnDiv);
                    painelCaixaCia.appendChild(rowDiv);

                    if (dados && !dados.valido) {
                        const bloq = document.createElement('div');
                        bloq.style.cssText = 'font-size:10.5px;color:#ef4444;font-weight:600;';
                        bloq.dataset.pmThemeSwatch = '1';
                        bloq.textContent = dados.bloqueioMsg || tUtils(
                            'Pagamento de dividendos indisponível no momento para esta companhia.',
                            'Dividend payment is currently unavailable for this company.'
                        );
                        painelCaixaCia.appendChild(bloq);
                    }
                }

                if (estadoEmp.statusCaixaMsg && estadoEmp.statusCaixaMsg.texto) {
                    const msgBox = document.createElement('div');
                    msgBox.setAttribute('data-company-cash-status', estadoEmp.id);
                    msgBox.style.cssText = `font-size:10.5px;font-weight:700;color:${estadoEmp.statusCaixaMsg.tipo === 'erro' ? '#ef4444' : '#22c55e'};`;
                    msgBox.dataset.pmThemeSwatch = '1';
                    msgBox.textContent = estadoEmp.statusCaixaMsg.texto;
                    painelCaixaCia.appendChild(msgBox);
                }
            }

            function renderizarConteudoEmpresaExpandida(estadoEmp, elementosEmp) {
                const { corpoCia, barraCaixa, painelCaixaCia, valorCaixa, statusCia } = elementosEmp;
                corpoCia.innerHTML = '';

                valorCaixa.textContent = estadoEmp.caixaEmpresa || tUtils('Sem informação', 'No info');
                corpoCia.appendChild(barraCaixa);
                if (painelCaixaCia) {
                    corpoCia.appendChild(painelCaixaCia);
                    renderizarPainelCaixa(estadoEmp, elementosEmp);
                }

                const podeTransferir = Boolean(
                    estadoEmp.ehPresidente &&
                    estadoEmp.dadosTransfer &&
                    estadoEmp.dadosTransfer.valido
                );

                // Barra rápida desta empresa (valor igual para todos os locais ou remover total dos locais)
                const barraRapidaCia = document.createElement('div');
                barraRapidaCia.style.cssText = 'display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:6px 8px;background:rgba(30,41,59,0.55);border:1px solid #334155;border-radius:7px;';

                const inputLoteCia = document.createElement('input');
                inputLoteCia.type = 'text';
                inputLoteCia.inputMode = 'text';
                inputLoteCia.setAttribute('data-company-batch-input', estadoEmp.id);
                inputLoteCia.placeholder = tUtils('Valor igual p/ todos (ex: 5000 / -5000)', 'Equal amount for all (e.g. 5000 / -5000)');
                inputLoteCia.disabled = !podeTransferir;
                inputLoteCia.value = estadoEmp.rascunhoLote || '';
                inputLoteCia.style.cssText = 'flex:1;min-width:155px;padding:4px 7px;background:#12151d;color:#ffffff;border:1px solid #3c4459;border-radius:5px;font-size:11px;box-sizing:border-box;';
                inputLoteCia.addEventListener('input', () => {
                    estadoEmp.rascunhoLote = inputLoteCia.value;
                });

                const btnAplicarCia = document.createElement('button');
                btnAplicarCia.type = 'button';
                btnAplicarCia.setAttribute('data-company-apply-btn', estadoEmp.id);
                btnAplicarCia.textContent = tUtils('Aplicar em todos', 'Apply to all');
                btnAplicarCia.disabled = !podeTransferir;
                btnAplicarCia.style.cssText = `padding:4px 9px;background:#1e3a5f;color:#e0f2fe;border:1px solid #38bdf8;border-radius:5px;font-size:10.5px;font-weight:700;cursor:${podeTransferir ? 'pointer' : 'not-allowed'};white-space:nowrap;${podeTransferir ? '' : 'opacity:0.5;'}`;

                const btnRemoverTudoCia = document.createElement('button');
                btnRemoverTudoCia.type = 'button';
                btnRemoverTudoCia.setAttribute('data-company-drain-btn', estadoEmp.id);
                btnRemoverTudoCia.textContent = tUtils('Remover total dos locais', 'Withdraw all cash');
                btnRemoverTudoCia.disabled = !podeTransferir;
                btnRemoverTudoCia.style.cssText = `padding:4px 9px;background:#7f1d1d;color:#fecaca;border:1px solid #ef4444;border-radius:5px;font-size:10.5px;font-weight:700;cursor:${podeTransferir ? 'pointer' : 'not-allowed'};white-space:nowrap;${podeTransferir ? '' : 'opacity:0.5;'}`;

                barraRapidaCia.appendChild(inputLoteCia);
                barraRapidaCia.appendChild(btnAplicarCia);
                barraRapidaCia.appendChild(btnRemoverTudoCia);
                corpoCia.appendChild(barraRapidaCia);

                const dicaSintaxe = document.createElement('div');
                dicaSintaxe.className = 'pmw-muted';
                dicaSintaxe.style.cssText = 'font-size:10px;color:#cbd5e1;';
                dicaSintaxe.textContent = tUtils(
                    'Digite valor positivo (ex: 5000) para enviar ao local, ou com sinal - (ex: -5000) para retirar do local para a empresa.',
                    'Enter a positive integer (e.g. 5000) to send to the locale, or negative with - (e.g. -5000) to withdraw back to the company.'
                );
                corpoCia.appendChild(dicaSintaxe);

                if (!estadoEmp.locais || estadoEmp.locais.length === 0) {
                    const vazio = document.createElement('div');
                    vazio.className = 'pmw-muted';
                    vazio.style.cssText = 'font-size:11px;padding:6px 0;';
                    vazio.textContent = tUtils('Nenhum local encontrado nesta empresa.', 'No locales found for this company.');
                    corpoCia.appendChild(vazio);
                    return;
                }

                const tabela = document.createElement('table');
                tabela.style.cssText = 'width:100%;border-collapse:collapse;font-size:11px;';

                const thead = document.createElement('thead');
                const trHead = document.createElement('tr');
                trHead.style.cssText = 'border-bottom:1px solid #394157;text-align:left;';
                [
                    { rotulo: tUtils('Local', 'Locale'), ordenavelDinheiro: false },
                    { rotulo: tUtils('Dinheiro', 'Cash'), ordenavelDinheiro: true },
                    { rotulo: tUtils('Qualidade', 'Quality'), ordenavelDinheiro: false },
                    { rotulo: tUtils('Condição', 'Condition'), ordenavelDinheiro: false },
                    { rotulo: tUtils('Transferir (M$)', 'Transfer (M$)'), ordenavelDinheiro: false }
                ].forEach(col => {
                    const th = document.createElement('th');
                    if (col.ordenavelDinheiro) {
                        th.setAttribute('data-sort-col', 'dinheiro');
                        th.setAttribute('role', 'button');
                        th.setAttribute('tabindex', '0');
                        th.title = estadoEmp.ordemDinheiro === 'desc'
                            ? tUtils('Ordenado: maior para menor. Clique para inverter (menor para maior).', 'Sorted: highest to lowest. Click to reverse (lowest to highest).')
                            : (estadoEmp.ordemDinheiro === 'asc'
                                ? tUtils('Ordenado: menor para maior. Clique para inverter (maior para menor).', 'Sorted: lowest to highest. Click to reverse (highest to lowest).')
                                : tUtils('Clique para ordenar por dinheiro (maior para menor).', 'Click to sort by cash (highest to lowest).'));
                        th.style.cssText = 'padding:5px 4px;font-size:10px;font-weight:700;color:#cbd5e1;white-space:nowrap;cursor:pointer;user-select:none;';

                        const spanTxt = document.createElement('span');
                        spanTxt.textContent = col.rotulo;
                        const spanSeta = document.createElement('span');
                        spanSeta.setAttribute('data-sort-arrow', 'dinheiro');
                        spanSeta.textContent = estadoEmp.ordemDinheiro === 'desc'
                            ? ' ▾'
                            : (estadoEmp.ordemDinheiro === 'asc' ? ' ▴' : ' ⇅');
                        spanSeta.style.cssText = estadoEmp.ordemDinheiro
                            ? 'font-size:10px;font-weight:700;opacity:1;'
                            : 'font-size:10px;opacity:0.65;';

                        th.appendChild(spanTxt);
                        th.appendChild(spanSeta);

                        const alternarOrdenacaoDinheiro = () => {
                            estadoEmp.ordemDinheiro = estadoEmp.ordemDinheiro === 'desc' ? 'asc' : 'desc';
                            renderizarConteudoEmpresaExpandida(estadoEmp, elementosEmp);
                        };
                        th.addEventListener('click', alternarOrdenacaoDinheiro);
                        th.addEventListener('keydown', (e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                alternarOrdenacaoDinheiro();
                            }
                        });
                    } else {
                        th.textContent = col.rotulo;
                        th.style.cssText = 'padding:5px 4px;font-size:10px;font-weight:700;color:#cbd5e1;white-space:nowrap;';
                    }
                    trHead.appendChild(th);
                });
                thead.appendChild(trHead);
                tabela.appendChild(thead);

                const tbody = document.createElement('tbody');
                const inputsPorLocal = [];

                const locaisExibidos = [...estadoEmp.locais];
                if (estadoEmp.ordemDinheiro === 'desc' || estadoEmp.ordemDinheiro === 'asc') {
                    locaisExibidos.sort((a, b) => {
                        const na = parseMoedaParaNumero(a.dinheiro);
                        const nb = parseMoedaParaNumero(b.dinheiro);
                        const validA = Number.isFinite(na);
                        const validB = Number.isFinite(nb);
                        if (!validA && !validB) return 0;
                        if (!validA) return 1;
                        if (!validB) return -1;
                        return estadoEmp.ordemDinheiro === 'desc' ? (nb - na) : (na - nb);
                    });
                }

                locaisExibidos.forEach(loc => {
                    const tr = document.createElement('tr');
                    tr.style.cssText = 'border-bottom:1px solid rgba(71, 85, 105, 0.35);';

                    const tdNome = document.createElement('td');
                    tdNome.style.cssText = 'padding:5px 4px;font-weight:600;max-width:165px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
                    if (loc.href) {
                        const a = document.createElement('a');
                        a.href = loc.href;
                        a.textContent = loc.nome;
                        a.style.cssText = 'color:#7dd3fc;text-decoration:none;';
                        tdNome.appendChild(a);
                    } else {
                        tdNome.textContent = loc.nome;
                    }

                    const tdDin = document.createElement('td');
                    tdDin.style.cssText = 'padding:5px 4px;font-weight:600;white-space:nowrap;';
                    const spanSaldoAtual = document.createElement('span');
                    spanSaldoAtual.textContent = loc.dinheiro || '—';
                    const numSaldoAtual = parseMoedaParaNumero(loc.dinheiro);
                    if (Number.isFinite(numSaldoAtual) && numSaldoAtual <= 0) {
                        spanSaldoAtual.style.color = '#ef4444';
                        spanSaldoAtual.style.fontWeight = '700';
                        spanSaldoAtual.dataset.pmThemeSwatch = '1';
                        spanSaldoAtual.setAttribute('data-locale-cash-alert', '1');
                    }
                    const spanPreviewDelta = document.createElement('span');
                    spanPreviewDelta.setAttribute('data-locale-preview', loc.id);
                    spanPreviewDelta.style.cssText = 'font-size:10.5px;font-weight:700;margin-left:3px;';
                    tdDin.appendChild(spanSaldoAtual);
                    tdDin.appendChild(spanPreviewDelta);

                    const tdQual = document.createElement('td');
                    tdQual.style.cssText = 'padding:5px 4px;white-space:nowrap;';
                    tdQual.appendChild(renderizarEstrelas(loc.qualidade));

                    const tdCond = document.createElement('td');
                    tdCond.style.cssText = 'padding:5px 4px;white-space:nowrap;';
                    tdCond.appendChild(renderizarBarraCondicao(loc.condicao));

                    const tdInput = document.createElement('td');
                    tdInput.style.cssText = 'padding:4px 4px;white-space:nowrap;';

                    const inp = document.createElement('input');
                    inp.type = 'text';
                    inp.inputMode = 'text';
                    inp.setAttribute('data-locale-id', loc.id);
                    inp.placeholder = podeTransferir && loc.inputName ? tUtils('ex: 5000 / -5000', 'e.g. 5000 / -5000') : tUtils('Indisponível', 'Unavailable');
                    inp.disabled = !(podeTransferir && loc.inputName);
                    inp.style.cssText = [
                        'width:105px',
                        'padding:4px 6px',
                        'background:#12151d',
                        'color:#ffffff',
                        'border:1px solid #3c4459',
                        'border-radius:5px',
                        'font-size:11px',
                        'box-sizing:border-box'
                    ].join(';');

                    if (loc._valorTransferDigitado) {
                        inp.value = loc._valorTransferDigitado;
                        atualizarPreviewLinha(inp.value, spanPreviewDelta);
                    }

                    inp.addEventListener('input', () => {
                        loc._valorTransferDigitado = inp.value;
                        atualizarPreviewLinha(inp.value, spanPreviewDelta);
                    });

                    if (loc.inputName) {
                        inputsPorLocal.push({ loc, inp, spanPreviewDelta });
                    }
                    tdInput.appendChild(inp);

                    tr.appendChild(tdNome);
                    tr.appendChild(tdDin);
                    tr.appendChild(tdQual);
                    tr.appendChild(tdCond);
                    tr.appendChild(tdInput);
                    tbody.appendChild(tr);
                });

                tabela.appendChild(tbody);
                const tableWrap = document.createElement('div');
                tableWrap.style.cssText = 'overflow-x:auto;';
                tableWrap.appendChild(tabela);
                corpoCia.appendChild(tableWrap);

                btnAplicarCia.onclick = () => {
                    if (!podeTransferir) return;
                    const raw = String(inputLoteCia.value || '').trim();
                    if (!/^-?\d+$/.test(raw) || Number(raw) === 0) {
                        const msgInv = tUtils('Digite um número inteiro diferente de zero para aplicar em todos.', 'Enter a non-zero whole integer to apply to all.');
                        statusCia.textContent = msgInv;
                        definirStatusModal(msgInv, 'erro');
                        return;
                    }
                    inputsPorLocal.forEach(({ loc, inp, spanPreviewDelta }) => {
                        if (!inp.disabled) {
                            inp.value = raw;
                            loc._valorTransferDigitado = raw;
                            atualizarPreviewLinha(raw, spanPreviewDelta);
                        }
                    });
                    statusCia.textContent = fmtUtils('Valor {v} M$ aplicado nos {n} locais. Clique em Transferir dinheiro para confirmar.', 'Applied {v} M$ to {n} locales. Click Transfer money to confirm.', { v: raw, n: inputsPorLocal.length });
                };

                btnRemoverTudoCia.onclick = () => {
                    if (!podeTransferir) return;
                    let preenchidosCount = 0;
                    inputsPorLocal.forEach(({ loc, inp, spanPreviewDelta }) => {
                        if (inp.disabled) return;
                        const numSaldo = parseMoedaParaNumero(loc.dinheiro);
                        const inteiro = Number.isFinite(numSaldo) ? Math.floor(numSaldo) : 0;
                        if (inteiro >= 1) {
                            const valNeg = `-${inteiro}`;
                            inp.value = valNeg;
                            loc._valorTransferDigitado = valNeg;
                            atualizarPreviewLinha(valNeg, spanPreviewDelta);
                            preenchidosCount++;
                        } else {
                            inp.value = '';
                            loc._valorTransferDigitado = '';
                            atualizarPreviewLinha('', spanPreviewDelta);
                        }
                    });
                    if (preenchidosCount === 0) {
                        statusCia.textContent = tUtils('Nenhum local possui saldo inteiro (>= 1 M$) para retirar.', 'No locale has at least 1 M$ whole balance to withdraw.');
                    } else {
                        statusCia.textContent = fmtUtils('Preenchida retirada total de {n} local(is). Clique em Transferir dinheiro para confirmar.', 'Filled total withdrawal for {n} locale(s). Click Transfer money to confirm.', { n: preenchidosCount });
                    }
                };

                const rodapeAcao = document.createElement('div');
                rodapeAcao.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:4px;flex-wrap:wrap;';

                statusCia.style.cssText = 'font-size:10.5px;font-weight:600;color:#cbd5e1;flex:1;';
                statusCia.textContent = podeTransferir
                    ? tUtils('Preencha um ou mais locais e clique em Transferir dinheiro.', 'Fill one or more locales and click Transfer money.')
                    : (!estadoEmp.ehPresidente
                        ? tUtils('Transferência indisponível (disponível apenas para o(a) presidente da companhia).', 'Transfer unavailable (only available to the company president).')
                        : tUtils('Formulário de transferência indisponível para estes locais no momento.', 'Transfer form currently unavailable for these locales.'));

                const btnTransferir = document.createElement('button');
                btnTransferir.type = 'button';
                btnTransferir.className = 'pmu-primary-action-btn';
                btnTransferir.setAttribute('data-company-transfer-btn', estadoEmp.id);
                btnTransferir.textContent = tUtils('Transferir dinheiro', 'Transfer money');
                btnTransferir.disabled = !podeTransferir || inputsPorLocal.length === 0;
                btnTransferir.style.cssText = [
                    'padding:6px 12px',
                    'background:#b45309',
                    'color:#fffbeb',
                    'border:1px solid #f59e0b',
                    'border-radius:6px',
                    'font-size:11px',
                    'font-weight:700',
                    `cursor:${btnTransferir.disabled ? 'not-allowed' : 'pointer'}`,
                    btnTransferir.disabled ? 'opacity:0.5' : ''
                ].join(';');

                btnTransferir.onclick = async () => {
                    if (estadoEmp.transferindo || !estadoEmp.dadosTransfer || !estadoEmp.dadosTransfer.valido) return;

                    const preenchidos = [];
                    for (const item of inputsPorLocal) {
                        const raw = String(item.inp.value || '').trim();
                        if (!raw) continue;
                        if (!/^-?\d+$/.test(raw) || Number(raw) === 0) {
                            const msgErroVal = fmtUtils(
                                'Valor inválido em "{nome}". Use número inteiro positivo ou com "-" na frente (sem decimais).',
                                'Invalid amount for "{nome}". Use a non-zero whole integer (positive or with leading "-").',
                                { nome: item.loc.nome }
                            );
                            statusCia.textContent = msgErroVal;
                            definirStatusModal(msgErroVal, 'erro');
                            return;
                        }
                        preenchidos.push({ loc: item.loc, inp: item.inp, valor: raw });
                    }

                    if (preenchidos.length === 0) {
                        const msgVazio = tUtils('Digite pelo menos um valor para transferir.', 'Enter at least one amount to transfer.');
                        statusCia.textContent = msgVazio;
                        definirStatusModal(msgVazio, 'erro');
                        return;
                    }

                    btnTransferir.disabled = true;
                    const ok = await executarEnvioLoteEmpresa(estadoEmp, elementosEmp, preenchidos);
                    if (!ok) {
                        btnTransferir.disabled = false;
                    }
                };

                rodapeAcao.appendChild(statusCia);
                rodapeAcao.appendChild(btnTransferir);
                corpoCia.appendChild(rodapeAcao);
            }

            function criarAccordionEmpresa(empInicial) {
                const presidenciaJaConhecida = typeof empInicial.ehPresidente === 'boolean';
                const estadoEmp = {
                    id: empInicial.id,
                    nome: empInicial.nome,
                    qtdLocais: typeof empInicial.qtdLocais === 'number' ? empInicial.qtdLocais : null,
                    expandida: false,
                    carregado: false,
                    carregando: false,
                    transferindo: false,
                    caixaExpandida: false,
                    abaCaixa: 'investir',
                    carregandoCaixa: false,
                    enviandoCaixa: false,
                    ehPresidente: presidenciaJaConhecida ? empInicial.ehPresidente : false,
                    presidenciaVerificada: presidenciaJaConhecida,
                    presidenteNome: '',
                    ordemDinheiro: null,
                    rascunhoLote: '',
                    locais: [],
                    caixaEmpresa: '',
                    dinheiroNaMao: '',
                    urlTransferencia: '',
                    urlInvestir: '',
                    urlDividendos: '',
                    dadosTransfer: null,
                    dadosInvestir: null,
                    dadosDividendos: null,
                    statusCaixaMsg: null
                };

                const card = document.createElement('div');
                card.className = 'pmw-card';
                card.setAttribute('data-company-id', estadoEmp.id);
                card.style.cssText = 'background:#232732;border:1px solid #3c4459;border-radius:9px;overflow:hidden;';

                const tabHdr = document.createElement('div');
                tabHdr.setAttribute('role', 'button');
                tabHdr.setAttribute('tabindex', '0');
                tabHdr.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;cursor:pointer;user-select:none;';

                const esqHdr = document.createElement('div');
                esqHdr.style.cssText = 'display:flex;align-items:center;gap:7px;min-width:0;';

                const chevron = document.createElement('span');
                chevron.textContent = '▸';
                chevron.style.cssText = 'font-size:11px;font-weight:700;color:#7dd3fc;flex-shrink:0;';

                const tituloCia = document.createElement('strong');
                tituloCia.textContent = estadoEmp.nome;
                tituloCia.style.cssText = 'font-size:12px;font-weight:700;color:#ffffff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';

                esqHdr.appendChild(chevron);
                esqHdr.appendChild(tituloCia);

                const dirHdr = document.createElement('div');
                dirHdr.style.cssText = 'display:flex;align-items:center;gap:6px;flex-shrink:0;';

                const badgePresidente = document.createElement('span');
                badgePresidente.setAttribute('data-company-president-badge', estadoEmp.id);
                badgePresidente.textContent = tUtils('Você é o presidente!', 'You are the president!');
                badgePresidente.style.cssText = `display:${estadoEmp.ehPresidente ? 'inline-flex' : 'none'};font-size:10.5px;font-weight:700;color:#fdba74;background:rgba(249,115,22,0.20);border:1px solid rgba(251,146,60,0.55);border-radius:999px;padding:2px 8px;white-space:nowrap;`;

                const badgeQtd = document.createElement('span');
                badgeQtd.textContent = estadoEmp.qtdLocais !== null
                    ? fmtUtils('{n} locais', '{n} locales', { n: estadoEmp.qtdLocais })
                    : tUtils('… locais', '… locales');
                badgeQtd.style.cssText = 'font-size:10.5px;font-weight:700;color:#7dd3fc;background:rgba(12,74,110,0.35);border:1px solid rgba(56,189,248,0.4);border-radius:999px;padding:2px 8px;white-space:nowrap;';

                const btnRefresh = document.createElement('button');
                btnRefresh.type = 'button';
                btnRefresh.textContent = '↻';
                btnRefresh.title = tUtils('Atualizar dados da empresa', 'Refresh company details');
                btnRefresh.style.cssText = 'width:22px;height:22px;border-radius:5px;border:1px solid #3c4354;background:#2b303d;color:#cbd5e1;font-size:11px;font-weight:700;cursor:pointer;display:none;align-items:center;justify-content:center;';

                dirHdr.appendChild(badgePresidente);
                dirHdr.appendChild(badgeQtd);
                dirHdr.appendChild(btnRefresh);
                tabHdr.appendChild(esqHdr);
                tabHdr.appendChild(dirHdr);

                const corpoCia = document.createElement('div');
                corpoCia.style.cssText = 'display:none;padding:9px 10px;border-top:1px solid #2e3442;flex-direction:column;gap:7px;';

                const barraCaixa = document.createElement('div');
                barraCaixa.setAttribute('role', 'button');
                barraCaixa.setAttribute('tabindex', '0');
                barraCaixa.setAttribute('data-company-cash-toggle', estadoEmp.id);
                barraCaixa.title = tUtils('Clique para investir dinheiro na companhia ou pagar dividendos', 'Click to invest money in the company or pay dividends');
                barraCaixa.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 9px;background:rgba(16,185,129,0.12);border:1px solid rgba(52,211,153,0.45);border-radius:7px;cursor:pointer;user-select:none;';
                const lblCaixa = document.createElement('span');
                lblCaixa.className = 'pmw-stat-lbl';
                lblCaixa.textContent = tUtils('Dinheiro em caixa da empresa:', 'Company cash on hand:');
                lblCaixa.style.cssText = 'font-size:11px;font-weight:600;color:#cbd5e1;';
                const dirCaixa = document.createElement('div');
                dirCaixa.style.cssText = 'display:flex;align-items:center;gap:6px;';
                const valorCaixa = document.createElement('strong');
                valorCaixa.className = 'pmw-stat-val';
                valorCaixa.textContent = '…';
                valorCaixa.style.cssText = 'font-size:13px;font-weight:700;color:#34d399;';
                const chevronCaixa = document.createElement('span');
                chevronCaixa.textContent = '▸';
                chevronCaixa.style.cssText = 'font-size:11px;font-weight:700;color:#34d399;';
                dirCaixa.appendChild(valorCaixa);
                dirCaixa.appendChild(chevronCaixa);
                barraCaixa.appendChild(lblCaixa);
                barraCaixa.appendChild(dirCaixa);

                const painelCaixaCia = document.createElement('div');
                painelCaixaCia.setAttribute('data-company-cash-panel', estadoEmp.id);
                painelCaixaCia.style.cssText = 'display:none;flex-direction:column;gap:7px;padding:8px 9px;background:rgba(15,23,42,0.5);border:1px solid #334155;border-radius:7px;';

                const statusCia = document.createElement('div');
                statusCia.style.cssText = 'font-size:11px;color:#cbd5e1;';

                const elementosEmp = {
                    tituloCia,
                    badgePresidente,
                    badgeQtd,
                    corpoCia,
                    barraCaixa,
                    painelCaixaCia,
                    chevronCaixa,
                    valorCaixa,
                    statusCia
                };

                const alternarCaixaEmpresa = async () => {
                    estadoEmp.caixaExpandida = !estadoEmp.caixaExpandida;
                    estadoEmp.statusCaixaMsg = null;
                    renderizarPainelCaixa(estadoEmp, elementosEmp);
                    if (estadoEmp.caixaExpandida && estadoEmp.ehPresidente && !estadoEmp.dadosInvestir) {
                        estadoEmp.carregandoCaixa = true;
                        renderizarPainelCaixa(estadoEmp, elementosEmp);
                        try {
                            await carregarDadosCaixaEmpresa(estadoEmp, elementosEmp, 'investir', false);
                        } catch (err) {
                            estadoEmp.statusCaixaMsg = {
                                tipo: 'erro',
                                texto: err && err.message ? err.message : tUtils('Falha ao carregar dados de transferência.', 'Failed to load transfer details.')
                            };
                        } finally {
                            estadoEmp.carregandoCaixa = false;
                            renderizarPainelCaixa(estadoEmp, elementosEmp);
                        }
                    }
                };
                barraCaixa.addEventListener('click', alternarCaixaEmpresa);
                barraCaixa.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        alternarCaixaEmpresa();
                    }
                });

                const alternarExpansao = () => {
                    estadoEmp.expandida = !estadoEmp.expandida;
                    chevron.textContent = estadoEmp.expandida ? '▾' : '▸';
                    corpoCia.style.display = estadoEmp.expandida ? 'flex' : 'none';
                    btnRefresh.style.display = estadoEmp.expandida ? 'inline-flex' : 'none';
                    if (estadoEmp.expandida && !estadoEmp.carregado) {
                        carregarDetalhesEmpresa(estadoEmp, elementosEmp, false);
                    }
                };

                tabHdr.addEventListener('click', (e) => {
                    if (e.target && e.target.closest && e.target.closest('button')) return;
                    alternarExpansao();
                });
                tabHdr.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        alternarExpansao();
                    }
                });
                btnRefresh.onclick = (e) => {
                    e.stopPropagation();
                    if (!estadoEmp.expandida) {
                        estadoEmp.expandida = true;
                        chevron.textContent = '▾';
                        corpoCia.style.display = 'flex';
                    }
                    carregarDetalhesEmpresa(estadoEmp, elementosEmp, true);
                };

                card.appendChild(tabHdr);
                card.appendChild(corpoCia);
                return { card, estadoEmp, elementosEmp };
            }

            try {
                let listaBase = Array.isArray(empresasConhecidas) && empresasConhecidas.length > 0
                    ? empresasConhecidas
                    : null;

                if (!listaBase) {
                    const salvo = lerResumoSalvo();
                    if (salvo && Array.isArray(salvo.empresas) && salvo.empresas.length > 0) {
                        listaBase = salvo.empresas;
                    }
                }

                if (!listaBase) {
                    const fetched = await obterListaCompanhiasDetalhada();
                    listaBase = fetched.map(e => ({ id: e.id, nome: e.nome, qtdLocais: null }));
                }

                if (!listaBase.length) {
                    definirStatusModal(tUtils('Nenhuma companhia encontrada para este personagem.', 'No companies found for this character.'), 'erro');
                    return;
                }

                const itensUi = listaBase.map(emp => {
                    const item = criarAccordionEmpresa(emp);
                    listaAcordeao.appendChild(item.card);
                    return item;
                });

                async function verificarPresidenciaInicialEmSegundoPlano() {
                    const pendentes = itensUi.filter(it => !it.estadoEmp.presidenciaVerificada);
                    if (!pendentes.length) return;
                    let meuChar = { id: '', nome: '' };
                    try {
                        meuChar = await obterPersonagemJogandoAtual();
                    } catch (_) {}

                    let houveAtualizacao = false;
                    for (let i = 0; i < pendentes.length; i++) {
                        if (!document.getElementById(ID_MODAL_LOCAIS)) break;
                        const { estadoEmp, elementosEmp } = pendentes[i];
                        if (estadoEmp.presidenciaVerificada || estadoEmp.carregado) continue;
                        if (i > 0) await sleep(650);
                        if (!document.getElementById(ID_MODAL_LOCAIS)) break;
                        if (estadoEmp.presidenciaVerificada || estadoEmp.carregado) continue;

                        try {
                            const urlComp = new URL(`/World/Popmundo.aspx/Company/${estadoEmp.id}`, window.location.origin).href;
                            const htmlComp = await buscarPaginaBackground(urlComp);
                            const docComp = parseHTML(htmlComp);
                            const nomeComp = extrairNomeCompanhiaDaPagina(docComp, '');
                            if (nomeComp) {
                                estadoEmp.nome = nomeComp;
                                elementosEmp.tituloCia.textContent = nomeComp;
                            }
                            const pres = extrairPresidenteDaPagina(docComp);
                            const urlTransferComp = descobrirUrlTransferenciaLocais(docComp, '');
                            let ehPres = false;
                            if (pres.id && meuChar.id) {
                                ehPres = pres.id === meuChar.id;
                            } else if (pres.nome && meuChar.nome) {
                                ehPres = normalizarNomeComparacao(pres.nome) === normalizarNomeComparacao(meuChar.nome);
                            } else if (urlTransferComp) {
                                ehPres = true;
                            }

                            estadoEmp.ehPresidente = ehPres;
                            estadoEmp.presidenciaVerificada = true;
                            estadoEmp.presidenteNome = pres.nome || '';
                            if (!estadoEmp.caixaEmpresa) {
                                const cx = extrairCaixaEmpresaDoDocumento(docComp);
                                if (cx) estadoEmp.caixaEmpresa = cx;
                            }
                            if (!estadoEmp.urlTransferencia && urlTransferComp) {
                                estadoEmp.urlTransferencia = urlTransferComp;
                            }
                            elementosEmp.badgePresidente.style.display = ehPres ? 'inline-flex' : 'none';
                            houveAtualizacao = true;
                        } catch (_) {}
                    }

                    if (houveAtualizacao && Array.isArray(empresasConhecidas) && empresasConhecidas.length > 0) {
                        const porId = new Map(itensUi.map(it => [String(it.estadoEmp.id), it.estadoEmp]));
                        empresasConhecidas = empresasConhecidas.map(e => {
                            const st = porId.get(String(e.id));
                            if (!st) return e;
                            return {
                                ...e,
                                nome: st.nome || e.nome,
                                qtdLocais: st.qtdLocais !== null ? st.qtdLocais : e.qtdLocais,
                                ehPresidente: st.presidenciaVerificada ? st.ehPresidente : e.ehPresidente
                            };
                        });
                        const totalLoc = empresasConhecidas.reduce((acc, e) => acc + (Number(e.qtdLocais) || 0), 0);
                        salvarResumo(empresasConhecidas.length, totalLoc, empresasConhecidas);
                    }
                }
                verificarPresidenciaInicialEmSegundoPlano();

                let globalRodando = false;
                let globalParar = false;

                async function executarLoteGlobal(modo) {
                    if (globalRodando) return;

                    let valorFixo = '';
                    if (modo === 'fixo') {
                        valorFixo = String(inputGlobal.value || '').trim();
                        if (!/^-?\d+$/.test(valorFixo) || Number(valorFixo) === 0) {
                            definirStatusModal(
                                tUtils('Digite um número inteiro diferente de zero no campo global (ex: 5000 ou -5000).', 'Enter a non-zero whole integer in the global field (e.g. 5000 or -5000).'),
                                'erro'
                            );
                            return;
                        }
                    }

                    globalRodando = true;
                    globalParar = false;
                    btnGlobalEnviar.disabled = true;
                    btnGlobalRemoverTudo.disabled = true;
                    btnGlobalParar.style.display = 'inline-block';

                    let empresasOk = 0;
                    let locaisTotalTransferidos = 0;

                    try {
                        for (let i = 0; i < itensUi.length; i++) {
                            if (globalParar || !document.getElementById(ID_MODAL_LOCAIS)) {
                                break;
                            }
                            if (i > 0) {
                                await sleep(COOLDOWN_MS);
                            }
                            if (globalParar || !document.getElementById(ID_MODAL_LOCAIS)) {
                                break;
                            }

                            const { estadoEmp, elementosEmp } = itensUi[i];
                            definirStatusModal(
                                fmtUtils('Processando {cia} ({cur}/{tot})...', 'Processing {cia} ({cur}/{tot})...', {
                                    cia: estadoEmp.nome,
                                    cur: i + 1,
                                    tot: itensUi.length
                                }),
                                'info'
                            );

                            if (!estadoEmp.carregado) {
                                await carregarDetalhesEmpresa(estadoEmp, elementosEmp, false);
                            }
                            if (!estadoEmp.ehPresidente || !estadoEmp.dadosTransfer || !estadoEmp.dadosTransfer.valido) {
                                registrarLog(fmtUtils('{cia}: ignorada no lote global (sem acesso de presidente/transferência).', '{cia}: skipped in global batch (not president or unavailable).', { cia: estadoEmp.nome }));
                                continue;
                            }

                            const preenchidos = [];
                            estadoEmp.locais.forEach(loc => {
                                if (!loc.inputName) return;
                                if (modo === 'fixo') {
                                    preenchidos.push({ loc, valor: valorFixo });
                                } else {
                                    const numSaldo = parseMoedaParaNumero(loc.dinheiro);
                                    const inteiro = Number.isFinite(numSaldo) ? Math.floor(numSaldo) : 0;
                                    if (inteiro >= 1) {
                                        preenchidos.push({ loc, valor: `-${inteiro}` });
                                    }
                                }
                            });

                            if (preenchidos.length === 0) continue;

                            const ok = await executarEnvioLoteEmpresa(estadoEmp, elementosEmp, preenchidos);
                            if (ok) {
                                empresasOk++;
                                locaisTotalTransferidos += preenchidos.length;
                            }
                        }

                        if (globalParar) {
                            definirStatusModal(
                                fmtUtils('Lote global interrompido. Empresas concluídas: {emp}.', 'Global batch stopped. Completed companies: {emp}.', { emp: empresasOk }),
                                'info'
                            );
                        } else {
                            const resumoGlobal = fmtUtils(
                                'Lote global concluído: {emp} empresa(s) e {loc} local(is) atualizados!',
                                'Global batch finished: {emp} company(ies) and {loc} locale(s) updated!',
                                { emp: empresasOk, loc: locaisTotalTransferidos }
                            );
                            definirStatusModal(resumoGlobal, empresasOk > 0 ? 'ok' : 'info');
                            statusBox.textContent = resumoGlobal;
                        }
                    } finally {
                        globalRodando = false;
                        globalParar = false;
                        btnGlobalEnviar.disabled = false;
                        btnGlobalRemoverTudo.disabled = false;
                        btnGlobalParar.style.display = 'none';
                    }
                }

                btnGlobalEnviar.onclick = () => executarLoteGlobal('fixo');
                btnGlobalRemoverTudo.onclick = () => executarLoteGlobal('zerar');
                btnGlobalParar.onclick = () => {
                    globalParar = true;
                    definirStatusModal(tUtils('Parando lote global após a empresa atual...', 'Stopping global batch after current company...'), 'info');
                };

                const faltandoContagem = itensUi.filter(it => it.estadoEmp.qtdLocais === null);
                if (faltandoContagem.length > 0) {
                    definirStatusModal(
                        tUtils('Clique em uma companhia para expandir seus locais, qualidade, condição e transferências.', 'Click a company to expand its locales, quality, condition and transfers.'),
                        'info'
                    );
                    (async () => {
                        let somaLocais = 0;
                        const resumo = [];
                        for (let i = 0; i < itensUi.length; i++) {
                            const it = itensUi[i];
                            if (it.estadoEmp.qtdLocais === null && document.getElementById(ID_MODAL_LOCAIS)) {
                                if (i > 0) await sleep(500);
                                try {
                                    const urlLoc = new URL(`/World/Popmundo.aspx/Company/Locales/${it.estadoEmp.id}`, window.location.origin).href;
                                    const htmlLoc = await buscarPaginaBackground(urlLoc);
                                    const docLoc = parseHTML(htmlLoc);
                                    const q = contarLocaisNaPagina(docLoc);
                                    it.estadoEmp.qtdLocais = q;
                                    it.elementosEmp.badgeQtd.textContent = fmtUtils('{n} locais', '{n} locales', { n: q });
                                } catch (_) {
                                    it.estadoEmp.qtdLocais = 0;
                                }
                            }
                            somaLocais += it.estadoEmp.qtdLocais || 0;
                            resumo.push({ id: it.estadoEmp.id, nome: it.estadoEmp.nome, qtdLocais: it.estadoEmp.qtdLocais || 0 });
                        }
                        empresasConhecidas = resumo;
                        atualizarBaloes(resumo.length, somaLocais);
                        salvarResumo(resumo.length, somaLocais, resumo);
                    })();
                } else {
                    definirStatusModal(
                        tUtils('Clique em uma companhia para expandir seus locais, qualidade, condição e transferências.', 'Click a company to expand its locales, quality, condition and transfers.'),
                        'info'
                    );
                }
            } catch (err) {
                definirStatusModal(
                    fmtUtils('Erro ao listar companhias: {msg}', 'Error listing companies: {msg}', { msg: err.message }),
                    'erro'
                );
            }
        }

        balaoLocais.balao.addEventListener('click', () => {
            abrirModalLocais();
        });
        balaoLocais.balao.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                abrirModalLocais();
            }
        });

        corpo.appendChild(statusBox);
        corpo.appendChild(baloesWrap);
        corpo.appendChild(btnReparar);
        corpo.appendChild(logArea);
        corpo.appendChild(rodapeAssinatura);

        janelaShell.corpo.appendChild(corpo);
        setupNotificationCompactor();
        carregarTotaisUmaVezAoAbrir();

        const controlador = {
            elemento: janelaShell.janela,
            desmontar() {
                pararReparoCompanhia = true;
                fecharModalLocais();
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
        id: 'cia-manutencao-companhia',
        get nome() {
            return tUtils('Cia - Manutenção da companhia', 'Corp - Company maintenance');
        },
        get descricao() {
            return tUtils(
                'Percorre todas as companhias do personagem e repara automaticamente os locais que precisam de manutenção. Transferência de dinheiro dos locais e da cia.',
                'Iterates through all character companies and automatically repairs locales that need maintenance. Locale and company money transfers.'
            );
        },
        corDestaque: '#f59e0b',
        iniciarSegundoPlano,
        montar,
        desmontar
    };
}
