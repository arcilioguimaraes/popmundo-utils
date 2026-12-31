import { tUtils, fmtUtils } from '../core/i18n.js';
import { criarBadgeIconeModulo } from '../core/window.js';
import { fetchComFilaGlobal } from '../core/request-queue.js';

// =========================================================================
// MÓDULO ISOLADO 9: Char - Itens trade (integralmente isolado)
// =========================================================================
export function criarModuloCharItensTrade() {

    const DELAY_ENVIAR_MIN_MS = 1800;
    const DELAY_ENVIAR_MAX_MS = 2200;
    const DELAY_RECEBER_MIN_MS = 1350;
    const DELAY_RECEBER_MAX_MS = 1650;
    const DELAY_LIMPEZA_NOTIF_MS = 1200;

    let instanciaAtiva = null;
    let onFecharCallback = null;
    let tradeEmExecucao = false;
    let tradeCancelarSolicitado = false;

    function sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    function randomDelay(minMs, maxMs) {
        return Math.floor(Math.random() * (maxMs - minMs + 1)) + minMs;
    }

    function parseHTML(html) {
        return new DOMParser().parseFromString(html, 'text/html');
    }

    function limparTexto(el) {
        return el ? el.textContent.replace(/\s+/g, ' ').trim() : '';
    }

    function encontrarElementoMaisEspecificoPorTexto(doc, regex) {
        const candidatos = Array.from(doc.querySelectorAll('*')).filter(el => {
            const tag = el.tagName ? el.tagName.toLowerCase() : '';
            if (['script', 'style', 'html', 'body', 'form'].includes(tag)) return false;
            return regex.test(limparTexto(el));
        });
        candidatos.sort((a, b) => a.querySelectorAll('*').length - b.querySelectorAll('*').length);
        return candidatos[0] || null;
    }

    function coletarDadosFormulario(doc, form) {
        const body = new URLSearchParams();
        const campos = form.querySelectorAll('input, select, textarea');
        campos.forEach(el => {
            const nome = el.getAttribute('name');
            if (!nome) return;
            const tipo = String(el.getAttribute('type') || '').toLowerCase();
            if ((tipo === 'checkbox' || tipo === 'radio') && !el.checked) return;
            if (tipo === 'submit' || tipo === 'button' || tipo === 'image') return;
            body.set(nome, el.value || '');
        });

        const camposOcultos = [
            '__VIEWSTATE',
            '__VIEWSTATEGENERATOR',
            '__EVENTVALIDATION',
            '__PREVIOUSPAGE'
        ];
        camposOcultos.forEach(nome => {
            const el = doc.querySelector(`input[name="${nome}"]`);
            if (el) {
                body.set(nome, el.value || '');
            }
        });
        return body;
    }

    function resolverActionFormulario(form, fallbackUrl) {
        const action = form ? form.getAttribute('action') : '';
        if (!action) return fallbackUrl;
        try {
            return new URL(action, fallbackUrl).href;
        } catch (_) {
            return fallbackUrl;
        }
    }

    function verificarSessaoAtiva(res, html) {
        const finalUrl = String((res && res.url) || '');
        if (/\/Default\.aspx(?:$|[?#])/i.test(finalUrl)) {
            throw new Error(tUtils('Sessão do Popmundo expirada. Faça login novamente.', 'Popmundo session expired. Please log in again.'));
        }
        if (typeof html === 'string' && /id=["'][^"']*btnLogin["']|name=["'][^"']*btnLogin["']/i.test(html)) {
            throw new Error(tUtils('Sessão do Popmundo expirada. Faça login novamente.', 'Popmundo session expired. Please log in again.'));
        }
    }

    async function buscarPaginaBackground(url, opcoes = {}) {
        const usarDelay = opcoes.usarDelay !== false;
        if (usarDelay) {
            const minMs = opcoes.minMs || DELAY_ENVIAR_MIN_MS;
            const maxMs = opcoes.maxMs || DELAY_ENVIAR_MAX_MS;
            await sleep(randomDelay(minMs, maxMs));
        }

        const res = await fetchComFilaGlobal(url, { credentials: 'include' }, { minGapMs: 850, retryOnRateLimit: true });
        if (!res.ok) {
            throw new Error(fmtUtils('Falha ao abrir página (HTTP {status})', 'Failed to open page (HTTP {status})', { status: res.status }));
        }
        const html = await res.text();
        verificarSessaoAtiva(res, html);
        return html;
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
        if (!res.ok) {
            throw new Error(fmtUtils('Falha ao enviar ação (HTTP {status})', 'Failed to submit action (HTTP {status})', { status: res.status }));
        }
        const html = await res.text();
        verificarSessaoAtiva(res, html);
        return html;
    }

    async function dispararPostbackSelectSeNecessario(url, doc, form, selectEl) {
        if (!selectEl || !form) return { html: null, doc };
        const onchangeAttr = selectEl.getAttribute('onchange') || '';
        const matchPostback = onchangeAttr.match(/__doPostBack\(['"]([^'"]+)['"]\s*,\s*['"]([^'"]*)['"]\)/i);

        if (!matchPostback && !/__doPostBack/i.test(onchangeAttr)) {
            return { html: null, doc };
        }

        const target = matchPostback ? matchPostback[1] : (selectEl.getAttribute('name') || selectEl.id);
        const arg = matchPostback ? matchPostback[2] : '';

        const body = coletarDadosFormulario(doc, form);
        const selectName = selectEl.getAttribute('name') || selectEl.id;
        if (selectName) {
            body.set(selectName, selectEl.value);
        }
        if (target) body.set('__EVENTTARGET', target);
        body.set('__EVENTARGUMENT', arg);

        await sleep(randomDelay(DELAY_ENVIAR_MIN_MS, DELAY_ENVIAR_MAX_MS));
        const actionUrl = resolverActionFormulario(form, url);
        const novoHtml = await enviarFormularioBackground(actionUrl, body);
        return { html: novoHtml, doc: parseHTML(novoHtml) };
    }

    // =========================================================================
    // MÓDULO: Char - Itens trade (segundo plano)
    // =========================================================================

    const REGEX_NOTIF_TRANSFERENCIA = /(?:o item foi transferido com sucesso para|the item was successfully transferred to|item has been successfully transferred to)/i;
    const REGEX_NOTIF_OFERTA_BARRA = /(?:o item foi ofertado a\s+.+?\.\s*agora cabe a ele ou ela (?:completar a transa[çc][ãa]o|aceit[áa]-l[oa])|the item (?:was|has been) offered to\s+.+?\.\s*now it(?:'s| is) up to (?:him or her|them) to (?:complete the transaction|accept it))/i;
    const REGEX_NOTIF_OFERTA_CONFIRMACAO = /(?:o item foi ofertado a\b|the item (?:was|has been) offered to\b|agora cabe a ele ou ela (?:completar a transa[çc][ãa]o|aceit[áa]-l[oa])|now it(?:'s| is) up to (?:him or her|them) to (?:complete the transaction|accept it)|item ofertado|item offered|oferta enviada|offer sent)/i;
    const REGEX_NOTIF_ACEITE_BARRA = /(?:voc[êe] aceitou a oferta\.?\s*parab[ée]ns!?|you accepted the offer\.?\s*congratulations!?)/i;
    const REGEX_NOTIF_RETIRADA_BARRA = /(?:voc[êe] cancelou a oferta\.?|you cancell?ed (?:the )?offer\.?|a oferta foi retirada|voc[êe] retirou a oferta|you withdrew (?:the )?offer|offer (?:was |has been )?(?:withdrawn|cancell?ed))/i;
    const REGEX_NOTIF_TRADE_GERAL = /(?:o item foi transferido com sucesso para|the item was successfully transferred to|item has been successfully transferred to|você aceitou|você comprou|você rejeitou|você cancelou a oferta|you accepted|you purchased|you rejected|you cancell?ed (?:the )?offer|item ofertado|item offered|o item foi ofertado a\b|the item (?:was|has been) offered to\b|a oferta foi retirada|você retirou a oferta|withdrawn)/i;
    const KEY_SESSION_OCULTAR_NOTIF_UNICA = 'pm_trade_ocultar_notif_unica_v1';
    const KEY_SESSION_RESUMO_ACEITOS = 'pm_trade_resumo_aceitos_v1';

    function salvarResumoAceitesSessao(porRemetenteObj) {
        try {
            sessionStorage.setItem(KEY_SESSION_RESUMO_ACEITOS, JSON.stringify({
                expiresAt: Date.now() + 60000,
                porRemetente: porRemetenteObj
            }));
        } catch (_) {
            // Ignora erro de sessionStorage
        }
    }

    function lerResumoAceitesSessao() {
        try {
            const raw = sessionStorage.getItem(KEY_SESSION_RESUMO_ACEITOS);
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            if (!parsed || !parsed.expiresAt || Date.now() > parsed.expiresAt) {
                sessionStorage.removeItem(KEY_SESSION_RESUMO_ACEITOS);
                return null;
            }
            return parsed.porRemetente || null;
        } catch (_) {
            return null;
        }
    }

    function limparResumoAceitesSessao() {
        try {
            sessionStorage.removeItem(KEY_SESSION_RESUMO_ACEITOS);
        } catch (_) {
            // Ignora erro de sessionStorage
        }
    }

    const GRUPOS_NOTIFICACAO_DOM = [
        {
            tipo: 'transferencia',
            regex: REGEX_NOTIF_TRANSFERENCIA,
            extrairDestino(texto) {
                const m = texto.match(/(?:para|to)\s+(.+?)\.?$/i);
                return m && m[1] ? m[1].trim() : '';
            },
            formatarResumo(total, destino) {
                return destino
                    ? fmtUtils('{total} itens transferidos com sucesso para {dest}.', '{total} items successfully transferred to {dest}.', { total, dest: destino })
                    : fmtUtils('{total} itens transferidos com sucesso.', '{total} items successfully transferred.', { total });
            },
            ocultarSeUnica: () => deveOcultarNotificacaoUnica()
        },
        {
            tipo: 'oferta',
            regex: REGEX_NOTIF_OFERTA_BARRA,
            extrairDestino(texto) {
                const m = texto.match(/(?:o item foi ofertado a|the item (?:was|has been) offered to)\s+(.+?)(?:\.\s*(?:agora|now)|\.|$)/i);
                return m && m[1] ? m[1].trim() : '';
            },
            extrairModo(texto) {
                return /aceit[áa]-l[oa]|accept it/i.test(texto) ? 'aceitar' : 'transacao';
            },
            formatarResumo(total, destino, modo) {
                const complemento = modo === 'aceitar'
                    ? tUtils('Agora cabe a ele ou ela aceitá-los.', 'Now it is up to them to accept them.')
                    : tUtils('Agora cabe a ele ou ela completar a transação.', 'Now it is up to them to complete the transaction.');
                return destino
                    ? fmtUtils('Os itens foram ofertados a {dest}. {comp}', 'The items were offered to {dest}. {comp}', { dest: destino, comp: complemento })
                    : fmtUtils('Os itens foram ofertados. {comp}', 'The items were offered. {comp}', { comp: complemento });
            },
            ocultarSeUnica: () => false
        },
        {
            tipo: 'retirada',
            regex: REGEX_NOTIF_RETIRADA_BARRA,
            extrairDestino() {
                return '';
            },
            formatarResumo(total) {
                return total === 1
                    ? tUtils('Você cancelou 1 oferta.', 'You cancelled 1 offer.')
                    : fmtUtils('Você cancelou {total} ofertas.', 'You cancelled {total} offers.', { total });
            },
            ocultarSeUnica: () => false
        }
    ];

    function marcarLimpezaNotificacaoRecente() {
        try {
            sessionStorage.setItem(KEY_SESSION_OCULTAR_NOTIF_UNICA, String(Date.now() + 30000));
        } catch (_) {
            // Ignora erro de sessionStorage
        }
    }

    function deveOcultarNotificacaoUnica() {
        try {
            const ate = Number(sessionStorage.getItem(KEY_SESSION_OCULTAR_NOTIF_UNICA) || 0);
            if (!ate) return false;
            if (Date.now() <= ate) return true;
            sessionStorage.removeItem(KEY_SESSION_OCULTAR_NOTIF_UNICA);
        } catch (_) {
            // Ignora erro de sessionStorage
        }
        return false;
    }

    function coletarBarrasPorRegexDOM(rootDoc, regex) {
        const doc = rootDoc || document;
        const raiz = doc.body || doc.documentElement;
        if (!raiz) return [];

        return Array.from(raiz.querySelectorAll('div, p, li, span, td')).filter(el => {
            if (el.closest('#char-itens-trade-painel, #popmundo-utils-janela-principal, .box, .boxcontent, #ppm-sidemenu, #ppm-footer, #checkedlist, table')) {
                return false;
            }
            if (el.dataset && el.dataset.pmTradeCompactado) return false;
            const texto = limparTexto(el);
            if (!texto || texto.length > 260) return false;
            if (!regex.test(texto)) return false;

            const temFilhoMaisEspecifico = Array.from(el.querySelectorAll('div, p, li, span, td')).some(child =>
                child !== el && regex.test(limparTexto(child))
            );
            return !temFilhoMaisEspecifico;
        });
    }

    function compactarGrupoNotificacoesDOM(doc, config) {
        const barras = coletarBarrasPorRegexDOM(doc, config.regex);
        if (!barras.length) return;

        const visiveis = barras.filter(el => el.style.display !== 'none');
        if (!visiveis.length) return;

        const porDestino = new Map();
        visiveis.forEach(el => {
            const destino = config.extrairDestino(limparTexto(el));
            if (!porDestino.has(destino)) porDestino.set(destino, []);
            porDestino.get(destino).push(el);
        });

        const raiz = doc.body || doc.documentElement;

        for (const [destino, grupo] of porDestino.entries()) {
            const modoGrupo = typeof config.extrairModo === 'function'
                ? config.extrairModo(limparTexto(grupo[0]))
                : '';

            const jaExisteResumo = raiz
                ? Array.from(raiz.querySelectorAll(`[data-pm-trade-compactado="${config.tipo}"]`)).find(el =>
                    el.style.display !== 'none' && (el.dataset.pmTradeDestino || '') === destino
                )
                : null;

            if (jaExisteResumo) {
                const totalAnterior = parseInt(jaExisteResumo.dataset.pmTradeTotal || '1', 10) || 1;
                const novoTotal = totalAnterior + grupo.length;
                const modoPersistido = jaExisteResumo.dataset.pmTradeModo || modoGrupo;
                jaExisteResumo.dataset.pmTradeTotal = String(novoTotal);
                if (modoPersistido) jaExisteResumo.dataset.pmTradeModo = modoPersistido;
                jaExisteResumo.textContent = config.formatarResumo(novoTotal, destino, modoPersistido);
                grupo.forEach(el => {
                    el.style.setProperty('display', 'none', 'important');
                });
                continue;
            }

            if (grupo.length === 1) {
                if (config.ocultarSeUnica()) {
                    grupo[0].style.setProperty('display', 'none', 'important');
                }
                continue;
            }

            const barraPrincipal = grupo[0];
            barraPrincipal.dataset.pmTradeCompactado = config.tipo;
            barraPrincipal.dataset.pmTradeTotal = String(grupo.length);
            barraPrincipal.dataset.pmTradeDestino = destino;
            if (modoGrupo) barraPrincipal.dataset.pmTradeModo = modoGrupo;
            barraPrincipal.textContent = config.formatarResumo(grupo.length, destino, modoGrupo);

            for (let i = 1; i < grupo.length; i++) {
                grupo[i].style.setProperty('display', 'none', 'important');
            }
        }
    }

    function compactarGrupoAceitesDOM(doc) {
        const barras = coletarBarrasPorRegexDOM(doc, REGEX_NOTIF_ACEITE_BARRA);
        if (!barras.length) return;

        const visiveis = barras.filter(el => el.style.display !== 'none');
        if (!visiveis.length) return;

        const porRemetente = lerResumoAceitesSessao();
        if (porRemetente && Object.keys(porRemetente).length > 0) {
            const entries = Object.entries(porRemetente).filter(([, qtd]) => Number(qtd) > 0);
            if (entries.length > 0) {
                let ultimaBarra = null;
                entries.forEach(([remetente, qtd], idx) => {
                    const rotuloQtd = Number(qtd) === 1 ? tUtils('1 item', '1 item') : fmtUtils('{qtd} itens', '{qtd} items', { qtd });
                    const textoLinha = remetente
                        ? fmtUtils('Você aceitou {qtd} de {rem}', 'You accepted {qtd} from {rem}', { qtd: rotuloQtd, rem: remetente })
                        : fmtUtils('Você aceitou {qtd}', 'You accepted {qtd}', { qtd: rotuloQtd });

                    let barra = visiveis[idx];
                    if (!barra) {
                        barra = visiveis[0].cloneNode(false);
                        barra.style.removeProperty('display');
                        ultimaBarra.insertAdjacentElement('afterend', barra);
                    }
                    barra.dataset.pmTradeCompactado = 'aceite';
                    barra.dataset.pmTradeTotal = String(qtd);
                    barra.textContent = textoLinha;
                    ultimaBarra = barra;
                });

                for (let i = entries.length; i < visiveis.length; i++) {
                    visiveis[i].style.setProperty('display', 'none', 'important');
                }
                limparResumoAceitesSessao();
                return;
            }
        }

        const raiz = doc.body || doc.documentElement;
        const jaExisteResumo = raiz
            ? Array.from(raiz.querySelectorAll('[data-pm-trade-compactado="aceite"]')).find(el => el.style.display !== 'none')
            : null;

        if (jaExisteResumo) {
            const totalAnterior = parseInt(jaExisteResumo.dataset.pmTradeTotal || '1', 10) || 1;
            const novoTotal = totalAnterior + visiveis.length;
            jaExisteResumo.dataset.pmTradeTotal = String(novoTotal);
            if (!/ (?:de|from) /i.test(jaExisteResumo.textContent || '')) {
                jaExisteResumo.textContent = novoTotal === 1
                    ? tUtils('Você aceitou 1 item', 'You accepted 1 item')
                    : fmtUtils('Você aceitou {n} itens', 'You accepted {n} items', { n: novoTotal });
            }
            visiveis.forEach(el => {
                el.style.setProperty('display', 'none', 'important');
            });
            return;
        }

        if (visiveis.length >= 2) {
            const barraPrincipal = visiveis[0];
            barraPrincipal.dataset.pmTradeCompactado = 'aceite';
            barraPrincipal.dataset.pmTradeTotal = String(visiveis.length);
            barraPrincipal.textContent = fmtUtils('Você aceitou {n} itens', 'You accepted {n} items', { n: visiveis.length });

            for (let i = 1; i < visiveis.length; i++) {
                visiveis[i].style.setProperty('display', 'none', 'important');
            }
        }
    }

    function limparOuCompactarNotificacoesTransferenciaDOM(rootDoc) {
        const doc = rootDoc || document;
        for (const grupo of GRUPOS_NOTIFICACAO_DOM) {
            compactarGrupoNotificacoesDOM(doc, grupo);
        }
        compactarGrupoAceitesDOM(doc);
    }

    function iniciarObservadorNotificacoesTransferencia() {
        const alvo = document.body || document.documentElement;
        if (!alvo || alvo.dataset.pmTradeObserverAtivo === '1') return;
        alvo.dataset.pmTradeObserverAtivo = '1';

        limparOuCompactarNotificacoesTransferenciaDOM(document);

        let timerDebounce = null;
        const observer = new MutationObserver(() => {
            if (timerDebounce) clearTimeout(timerDebounce);
            timerDebounce = setTimeout(() => {
                limparOuCompactarNotificacoesTransferenciaDOM(document);
            }, 60);
        });

        observer.observe(alvo, { childList: true, subtree: true });
    }

    async function consumirFilaNotificacoesSessaoBackground(urlBase, regexAlvo = REGEX_NOTIF_TRANSFERENCIA) {
        const urlCharPrincipal = `${window.location.origin}/World/Popmundo.aspx/Character`;
        const urlsLimpeza = [urlCharPrincipal, urlBase].filter((u, idx, arr) => u && arr.indexOf(u) === idx);

        for (const u of urlsLimpeza) {
            for (let tentativa = 0; tentativa < 2; tentativa++) {
                try {
                    const html = await buscarPaginaBackground(u, { usarDelay: false });
                    if (!regexAlvo.test(html)) {
                        break;
                    }
                    await sleep(DELAY_LIMPEZA_NOTIF_MS);
                } catch (_) {
                    break;
                }
            }
        }
    }

    function obterIdOutroPersonagemNaTela() {
        const pathname = window.location.pathname || '';
        const mOffer = pathname.match(/\/Character\/OfferItem\/(\d+)/i);
        if (mOffer && mOffer[1]) return String(mOffer[1]).trim();

        const mChar = pathname.match(/\/World\/Popmundo\.aspx\/Character\/(\d+)(?:$|[?#])/i);
        if (mChar && mChar[1]) {
            const idAlvo = String(mChar[1]).trim();
            const idHolder = limparTexto(document.querySelector('.idHolder'));
            if (idHolder && idHolder === idAlvo) return null;
            return idAlvo;
        }

        const linkOffer = document.querySelector('a[href*="/World/Popmundo.aspx/Character/OfferItem/"]');
        if (linkOffer) {
            const href = linkOffer.getAttribute('href') || '';
            const mLink = href.match(/\/Character\/OfferItem\/(\d+)/i);
            if (mLink && mLink[1]) return String(mLink[1]).trim();
        }
        return null;
    }

    function extrairNomeLimpoElemento(el) {
        if (!el) return '';
        let nome = '';
        el.childNodes.forEach(n => {
            if (n.nodeType === Node.TEXT_NODE) nome += n.textContent;
        });
        nome = nome.replace(/\s+/g, ' ').trim();
        if (!nome) {
            nome = limparTexto(el);
        }
        return nome;
    }

    function obterNomeOutroPersonagemNaTela(doc, targetCharId) {
        const root = doc || document;
        const ehTituloGenerico = (txt) => !txt || /^ofertar\s+um\s+item$|^offer\s+an?\s+item$|^personagem$|^character$/i.test(txt);

        if (targetCharId) {
            const linkAlvo = Array.from(root.querySelectorAll(`a[href*="/Character/${targetCharId}"]`)).find(a => {
                const href = a.getAttribute('href') || '';
                const txt = limparTexto(a);
                return new RegExp(`/Character/${targetCharId}(?:$|[?#])`, 'i').test(href) && txt && !ehTituloGenerico(txt);
            });
            if (linkAlvo) {
                return limparTexto(linkAlvo);
            }

            const presBox = root.querySelector('.charPresBox');
            if (presBox) {
                const idPres = limparTexto(presBox.querySelector('.idHolder'));
                if (!idPres || idPres === String(targetCharId)) {
                    const nomePres = extrairNomeLimpoElemento(presBox.querySelector('h2'));
                    if (!ehTituloGenerico(nomePres)) return nomePres;
                }
            }
        }

        const headings = root.querySelectorAll('#ppm-content h1, #ppm-content h2');
        for (const h of headings) {
            const nome = extrairNomeLimpoElemento(h);
            if (!ehTituloGenerico(nome)) {
                return nome;
            }
        }
        return '';
    }

    function obterUrlOfferItem(targetCharId) {
        const pathname = window.location.pathname || '';
        if (/\/Character\/OfferItem/i.test(pathname)) {
            return window.location.href;
        }
        if (targetCharId) {
            return `${window.location.origin}/World/Popmundo.aspx/Character/OfferItem/${targetCharId}`;
        }
        const linkOffer = document.querySelector('a[href*="/World/Popmundo.aspx/Character/OfferItem"]');
        return linkOffer && linkOffer.href ? linkOffer.href : null;
    }

    function obterUrlItemsOffered() {
        const pathname = window.location.pathname || '';
        if (/\/Character\/ItemsOffered/i.test(pathname)) {
            return window.location.href;
        }
        const linkOffered = document.querySelector('a[href*="/World/Popmundo.aspx/Character/ItemsOffered"]');
        return linkOffered && linkOffered.href
            ? linkOffered.href
            : `${window.location.origin}/World/Popmundo.aspx/Character/ItemsOffered`;
    }

    function isPlaceholderOptionOffer(opt) {
        if (!opt) return true;
        const v = String(opt.value || '').trim();
        const t = limparTexto(opt).toLowerCase();
        return !v || v === '0' || !t || t === '-' || t.startsWith('select') || t.startsWith('choose') || t.startsWith('selecione');
    }

    function encontrarSelectOfertarItem(doc) {
        const direto = doc.querySelector('#ctl00_cphLeftColumn_ctl00_ddlItem') || doc.querySelector('select[id*="ddlItem"]');
        if (direto) return direto;

        const rotulo = encontrarElementoMaisEspecificoPorTexto(doc, /selecione um item para ofertar/i);
        if (rotulo) {
            const pai = rotulo.closest('.box, div, td, form') || rotulo.parentElement;
            if (pai) {
                const selects = Array.from(pai.querySelectorAll('select'));
                const aposRotulo = selects.find(s => Boolean(rotulo.compareDocumentPosition(s) & Node.DOCUMENT_POSITION_FOLLOWING));
                if (aposRotulo) return aposRotulo;
                if (selects[0]) return selects[0];
            }
        }
        return null;
    }

    function encontrarCampoPrecoOferta(doc) {
        const direto = doc.querySelector('#ctl00_cphLeftColumn_ctl00_txtPriceTag') || doc.querySelector('input[id*="txtPriceTag"]');
        if (direto) return direto;

        const rotulo = encontrarElementoMaisEspecificoPorTexto(doc, /eu vendo este item por/i);
        if (rotulo) {
            const pai = rotulo.closest('p, div, tr, td') || rotulo.parentElement;
            if (pai) {
                const inp = pai.querySelector('input[type="text"], input[type="number"], input:not([type="hidden"]):not([type="checkbox"]):not([type="submit"])');
                if (inp) return inp;
            }
        }
        return null;
    }

    function encontrarCheckboxEntregaOferta(doc) {
        const direto = doc.querySelector('#ctl00_cphLeftColumn_ctl00_chkDelivery') || doc.querySelector('input[id*="chkDelivery"]');
        if (direto) return direto;

        const rotulo = encontrarElementoMaisEspecificoPorTexto(doc, /pagar pela taxa de entrega/i);
        if (rotulo) {
            if (rotulo.tagName && rotulo.tagName.toLowerCase() === 'input' && rotulo.type === 'checkbox') {
                return rotulo;
            }
            const pai = rotulo.closest('label, p, div, tr, td') || rotulo.parentElement;
            if (pai) {
                const chk = pai.querySelector('input[type="checkbox"]');
                if (chk) return chk;
            }
        }
        return null;
    }

    function encontrarBotaoOfertarItem(doc) {
        const direto = doc.querySelector('#ctl00_cphLeftColumn_ctl00_btnGive') || doc.querySelector('input[id*="btnGive"][type="submit"]');
        if (direto) return direto;

        const candidatos = Array.from(doc.querySelectorAll('input[type="submit"], input[type="button"], button'));
        return candidatos.find(el => {
            const txt = `${el.value || ''} ${el.textContent || ''}`.trim().toLowerCase();
            return /^ofertar item$/i.test(txt) || /ofertar item/i.test(txt) || /^offer item$/i.test(txt);
        }) || null;
    }

    function extrairItensOfferDoDocumento(doc) {
        const ddl = encontrarSelectOfertarItem(doc);
        if (!ddl) return [];
        const lista = [];
        Array.from(ddl.options).forEach(opt => {
            if (!isPlaceholderOptionOffer(opt)) {
                lista.push({
                    value: String(opt.value),
                    text: limparTexto(opt)
                });
            }
        });
        return lista;
    }

    function extrairLinkItemOferta(container) {
        if (!container) return null;
        const links = Array.from(container.querySelectorAll('a[href]'));
        return links.find(a => {
            const href = a.getAttribute('href') || '';
            const texto = limparTexto(a);
            if (!texto) return false;
            if (/\/Character\/\d+|\/City\/\d+/i.test(href)) return false;
            return /\/Item\/|\/ItemType\/|Item|Details|Object/i.test(href) || Boolean(a.closest('b, strong, h3, h4')) || Boolean(a.querySelector('b, strong'));
        }) || links.find(a => {
            const href = a.getAttribute('href') || '';
            return Boolean(limparTexto(a)) && !/\/Character\/\d+|\/City\/\d+/i.test(href);
        }) || null;
    }

    function extrairRemetenteOferta(container, offerBox) {
        const buscarLinkChar = (el) => {
            if (!el) return null;
            const links = Array.from(el.querySelectorAll('a[href]'));
            return links.find(a => {
                if (a.closest('.charPresBox')) return false;
                const href = a.getAttribute('href') || '';
                const txt = limparTexto(a);
                if (!txt) return false;
                if (/\/Character\/(?:OfferItem|ItemsOffered|ItemDetails|Item)\b/i.test(href)) return false;
                return /\/Character\/\d+(?:$|[?#])/i.test(href);
            }) || null;
        };

        const linkDireto = buscarLinkChar(container);
        if (linkDireto) {
            return limparTexto(linkDireto);
        }

        const texto = limparTexto(container);
        const matchTexto = texto.match(/(?:ofertado por|enviado por|presente de|offered by|from)\s+([^.,:\n]+?)(?=\s*(?:custo|cost|rejeitar|comprar|aceitar|reject|buy|accept|\||$))/i);
        if (matchTexto && matchTexto[1]) {
            return matchTexto[1].trim();
        }

        if (offerBox) {
            const secao = container.closest('.box') || offerBox;
            let anterior = container.previousElementSibling;
            while (anterior) {
                const linkAnt = buscarLinkChar(anterior);
                if (linkAnt) return limparTexto(linkAnt);
                anterior = anterior.previousElementSibling;
            }
            const linkBox = buscarLinkChar(secao);
            if (linkBox) return limparTexto(linkBox);
        }
        return '';
    }

    function extrairNomeEIdItemOferta(container) {
        if (!container) return { nome: '', itemId: null };
        const linkItem = extrairLinkItemOferta(container);
        if (linkItem) {
            const href = linkItem.getAttribute('href') || '';
            const matchId = href.match(/\/(?:Item|ItemDetails|Object)\/(\d+)/i) || href.match(/[?&]ItemID=(\d+)/i);
            return {
                nome: limparTexto(linkItem),
                itemId: matchId && matchId[1] ? String(matchId[1]) : null
            };
        }

        const bold = container.querySelector('b, strong');
        if (bold && limparTexto(bold)) {
            return { nome: limparTexto(bold), itemId: null };
        }

        return { nome: '', itemId: null };
    }

    function extrairCustoOferta(container) {
        if (!container) return '';
        const textoLimpo = limparTexto(container);
        if (!textoLimpo) return '';

        const match = textoLimpo.match(
            /(?:custo|cost)\s*:\s*(.+?)(?=\s+(?:Rejeitar|Comprar|Aceitar presente|Retirar|Reject|Buy|Accept gift|Withdraw|Retract|Cancel)\b|$)/i
        );

        if (!match || !match[1]) return '';

        const valorBruto = match[1].trim();
        const ehGratis = /^(grátis|gratis|free|0,00(?:\s*m\$)?|0\.00(?:\s*m\$)?)$/i.test(valorBruto);

        return ehGratis ? tUtils('Grátis', 'Free') : valorBruto;
    }

    function coletarErrosTextoDocumento(doc) {
        const blocosErro = Array.from(
            doc.querySelectorAll('.error, .notification-error, .notificationError, .validation-summary-errors, #ctl00_cphLeftColumn_ctl00_lblError, span[style*="color:Red"], span[style*="color: red"], font[color="red"]')
        ).map(el => limparTexto(el)).filter(Boolean);
        return blocosErro.join(' ');
    }

    function classificarBotoesOferta(container) {
        const inputs = Array.from(container.querySelectorAll('input[type="submit"], button[type="submit"]'));
        let acceptBtn = null;
        let acceptPayBtn = null;
        let rejectBtn = null;

        inputs.forEach(inp => {
            const val = String(inp.value || inp.textContent || '').trim();
            const id = String(inp.id || inp.name || '');
            if (
                /purchase,\s*and pay delivery|comprar,?\s*e\s*pagar|aceitar.*pagar|accept.*pay|pagar.*entrega/i.test(val) ||
                /btnAcceptAndPay$/i.test(id)
            ) {
                acceptPayBtn = inp;
            } else if (
                /^purchase$|^accept$|^aceitar$|^comprar$|^aceitar presente$|^accept gift$/i.test(val) ||
                /btnAccept$/i.test(id)
            ) {
                acceptBtn = inp;
            } else if (/^reject$|^rejeitar$|^recusar$/i.test(val) || /btnReject$/i.test(id)) {
                rejectBtn = inp;
            }
        });

        return { acceptBtn, acceptPayBtn, rejectBtn };
    }

    function encontrarBotaoRetirarOferta(container) {
        const inputs = Array.from(container.querySelectorAll('input[type="submit"], button[type="submit"]'));
        return inputs.find(inp => {
            const val = String(inp.value || inp.textContent || '').trim();
            const id = String(inp.id || inp.name || '');
            return (
                /retirar a oferta|retirar oferta|withdraw.*offer|retract.*offer|cancel.*offer/i.test(val) ||
                /btnWithdraw|btnCancel|btnRetract|btnRemove/i.test(id)
            );
        }) || null;
    }

    function encontrarBoxPorTitulo(doc, regexTitulo, regexExcluir = null) {
        const boxes = Array.from(doc.querySelectorAll('.box')).filter(b => {
            const txt = limparTexto(b);
            if (!regexTitulo.test(txt)) return false;
            if (regexExcluir && regexExcluir.test(txt)) return false;
            return true;
        });
        boxes.sort((a, b) => a.querySelectorAll('.box').length - b.querySelectorAll('.box').length);
        return boxes[0] || null;
    }

    function coletarContainersOfertaDoBox(offerBox, temBotoesValidos) {
        if (!offerBox) return [];

        const linhasTabela = Array.from(offerBox.querySelectorAll('table.data tbody tr, table.data tr, tr')).filter(tr => {
            if (tr.closest('#char-itens-trade-painel')) return false;
            const temTrFilhaComBotoes = Array.from(tr.querySelectorAll('tr')).some(sub =>
                sub !== tr && sub.querySelector('input[type="submit"], button[type="submit"]')
            );
            if (temTrFilhaComBotoes) return false;
            return temBotoesValidos(tr);
        });

        const outrosBlocos = Array.from(offerBox.querySelectorAll('div, p, li')).filter(el => {
            if (el.closest('#char-itens-trade-painel')) return false;
            if (linhasTabela.some(tr => tr === el || tr.contains(el))) return false;
            const temSubContainerComBotoes = Array.from(el.querySelectorAll('div, p, li, tr')).some(child =>
                child !== el && child.querySelector('input[type="submit"], button[type="submit"]')
            );
            if (temSubContainerComBotoes) return false;
            return temBotoesValidos(el);
        });

        return [...linhasTabela, ...outrosBlocos];
    }

    function resolverOfertaSnapshot(alvoSnapshot, ofertasAtuais, removidosPorDescricao) {
        if (alvoSnapshot.itemId) {
            return ofertasAtuais.find(o => o.itemId === alvoSnapshot.itemId) || null;
        }
        const removidosAntes = removidosPorDescricao.get(alvoSnapshot.descricao) || 0;
        const ordinalEsperado = Math.max(0, alvoSnapshot.ordinal - removidosAntes);
        const daMesmaDescricao = ofertasAtuais.filter(o => !o.itemId && o.descricao === alvoSnapshot.descricao);
        return daMesmaDescricao[ordinalEsperado] || null;
    }

    function extrairOfertasRecebidasDoDocumento(doc) {
        const offerBox = encontrarBoxPorTitulo(
            doc,
            /items you are being offered|itens sendo ofertados a você|itens sendo ofertados a voce|oferecidos a você|oferecidos a voce/i,
            /^(?:itens que você está ofertando|itens que voce esta ofertando|items you are offering)\b/i
        ) || doc;

        const candidatos = coletarContainersOfertaDoBox(offerBox, el => {
            const { acceptBtn, acceptPayBtn, rejectBtn } = classificarBotoesOferta(el);
            return Boolean(acceptBtn || acceptPayBtn || rejectBtn);
        });
        const ofertas = [];
        const vistos = new Set();
        const ocorrenciasPorDescricao = new Map();

        candidatos.forEach((container, idx) => {
            const { acceptBtn, acceptPayBtn, rejectBtn } = classificarBotoesOferta(container);
            if (!acceptBtn && !acceptPayBtn && !rejectBtn) return;

            const nomeRef = acceptBtn || acceptPayBtn || rejectBtn;
            const actionName = nomeRef.getAttribute('name') || nomeRef.getAttribute('id') || `row_${idx}`;
            if (vistos.has(actionName)) return;
            vistos.add(actionName);

            const { nome: nomeExtraido, itemId } = extrairNomeEIdItemOferta(container);
            const nomeItem = nomeExtraido || `Item #${ofertas.length + 1}`;
            const remetente = extrairRemetenteOferta(container, offerBox);
            const custoRotulo = extrairCustoOferta(container);
            const descricao = custoRotulo ? `${nomeItem} - ${custoRotulo}` : nomeItem;

            const ordinal = ocorrenciasPorDescricao.get(descricao) || 0;
            ocorrenciasPorDescricao.set(descricao, ordinal + 1);

            const key = itemId ? `id:${itemId}` : `occ:${descricao}::${ordinal}`;

            ofertas.push({
                index: ofertas.length,
                key,
                itemId,
                ordinal,
                remetente,
                descricao,
                custoRotulo,
                hasAccept: Boolean(acceptBtn),
                hasAcceptPay: Boolean(acceptPayBtn),
                hasReject: Boolean(rejectBtn),
                acceptName: acceptBtn ? (acceptBtn.getAttribute('name') || acceptBtn.getAttribute('id')) : null,
                acceptValue: acceptBtn ? (acceptBtn.getAttribute('value') || 'Comprar') : null,
                acceptPayName: acceptPayBtn ? (acceptPayBtn.getAttribute('name') || acceptPayBtn.getAttribute('id')) : null,
                acceptPayValue: acceptPayBtn ? (acceptPayBtn.getAttribute('value') || 'Purchase, and pay delivery') : null,
                rejectName: rejectBtn ? (rejectBtn.getAttribute('name') || rejectBtn.getAttribute('id')) : null,
                rejectValue: rejectBtn ? (rejectBtn.getAttribute('value') || 'Rejeitar') : null
            });
        });

        return ofertas;
    }

    function extrairOfertasEnviadasDoDocumento(doc) {
        const offerBox = encontrarBoxPorTitulo(
            doc,
            /itens que você está ofertando|itens que voce esta ofertando|items you are offering|items offered by you|items you have offered/i
        );
        if (!offerBox) return [];

        const candidatos = coletarContainersOfertaDoBox(offerBox, el => Boolean(encontrarBotaoRetirarOferta(el)));
        const ofertas = [];
        const vistos = new Set();
        const ocorrenciasPorDescricao = new Map();

        candidatos.forEach((container, idx) => {
            const withdrawBtn = encontrarBotaoRetirarOferta(container);
            if (!withdrawBtn) return;

            const actionName = withdrawBtn.getAttribute('name') || withdrawBtn.getAttribute('id') || `withdraw_${idx}`;
            if (vistos.has(actionName)) return;
            vistos.add(actionName);

            const { nome: nomeExtraido, itemId } = extrairNomeEIdItemOferta(container);
            const nomeItem = nomeExtraido || `Item #${ofertas.length + 1}`;
            let destinatario = extrairRemetenteOferta(container, offerBox);
            if (!destinatario) {
                const mDest = limparTexto(container).match(/(?:oferecido a|offered to)\s+([^.\n]+?)(?=\s+em\b|\s+on\b|\.|,|$)/i);
                if (mDest && mDest[1]) destinatario = mDest[1].trim();
            }
            const custoRotulo = extrairCustoOferta(container);
            const partesDesc = [nomeItem];
            if (destinatario) partesDesc.push(fmtUtils('para {dest}', 'to {dest}', { dest: destinatario }));
            if (custoRotulo) partesDesc.push(custoRotulo);
            const descricao = partesDesc.join(' - ');

            const ordinal = ocorrenciasPorDescricao.get(descricao) || 0;
            ocorrenciasPorDescricao.set(descricao, ordinal + 1);

            const key = itemId ? `id:${itemId}` : `occ:${descricao}::${ordinal}`;

            ofertas.push({
                index: ofertas.length,
                key,
                itemId,
                ordinal,
                nomeItem,
                destinatario,
                custoRotulo,
                descricao,
                withdrawName: actionName,
                withdrawValue: withdrawBtn.getAttribute('value') || 'Retirar a oferta deste item'
            });
        });

        return ofertas;
    }

    function criarPainelCharItensTrade(alvoMontagem) {
        if (document.getElementById('char-itens-trade-painel')) return true;

        const ehPaginaItemsOffered = /\/Character\/ItemsOffered/i.test(window.location.pathname);
        const targetCharId = obterIdOutroPersonagemNaTela();
        let targetCharName = obterNomeOutroPersonagemNaTela(document, targetCharId);
        const urlOfferItem = obterUrlOfferItem(targetCharId);
        const urlItemsOffered = obterUrlItemsOffered();

        const painel = document.createElement('div');
        painel.id = 'char-itens-trade-painel';
        painel.style.cssText = [
            'position:fixed',
            'bottom:16px',
            'right:16px',
            'z-index:2147483647',
            'width:348px',
            'max-width:calc(100vw - 32px)',
            'max-height:calc(100vh - 32px)',
            'overflow-y:auto',
            'overflow-x:hidden',
            'background:#181b22',
            'color:#ffffff',
            'border:1px solid #3c4459',
            'border-radius:12px',
            'font-family:"Segoe UI",system-ui,-apple-system,Arial,sans-serif',
            'font-size:12px',
            'box-shadow:0 12px 28px rgba(0,0,0,0.55)',
            'box-sizing:border-box'
        ].join(';');

        const cabecalho = document.createElement('div');
        cabecalho.classList?.add('pmw-shell-hdr');
        cabecalho.style.cssText = [
            'display:flex',
            'align-items:center',
            'justify-content:space-between',
            'gap:8px',
            'padding:9px 11px',
            'background:#232732',
            'border-bottom:1px solid #2e3442'
        ].join(';');

        const tituloWrap = document.createElement('div');
        tituloWrap.style.cssText = 'display:flex;align-items:center;gap:7px;min-width:0;';

        const dot = criarBadgeIconeModulo('📦', '#f59e0b');

        const titulo = document.createElement('span');
        titulo.classList?.add('pmw-shell-title');
        titulo.textContent = tUtils('Char - Itens trade', 'Char - Item trade');
        titulo.style.cssText = 'font-size:13px;font-weight:700;color:#ffffff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';

        const btnMin = document.createElement('button');
        btnMin.classList?.add('pmw-shell-btn', 'pmw-shell-min');
        btnMin.type = 'button';
        btnMin.textContent = '−';
        btnMin.title = tUtils('Minimizar ou expandir painel', 'Minimize or expand panel');
        btnMin.style.cssText = [
            'width:26px',
            'height:24px',
            'display:inline-flex',
            'align-items:center',
            'justify-content:center',
            'background:#2b303d',
            'color:#ffffff',
            'border:1px solid #3c4354',
            'border-radius:6px',
            'font-size:12px',
            'font-weight:700',
            'cursor:pointer'
        ].join(';');

        const btnFechar = document.createElement('button');
        btnFechar.classList?.add('pmw-shell-btn', 'pmw-shell-close');
        btnFechar.type = 'button';
        btnFechar.textContent = '×';
        btnFechar.title = tUtils('Fechar módulo', 'Close module');
        btnFechar.style.cssText = [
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
            'cursor:pointer'
        ].join(';');

        btnFechar.onclick = () => {
            if (instanciaAtiva && typeof instanciaAtiva.desmontar === 'function') {
                instanciaAtiva.desmontar();
            } else {
                desmontar();
            }
            if (typeof onFecharCallback === 'function') {
                onFecharCallback();
            }
        };

        const dirControles = document.createElement('div');
        dirControles.style.cssText = 'display:flex;align-items:center;gap:5px;flex-shrink:0;';
        dirControles.appendChild(btnMin);
        dirControles.appendChild(btnFechar);

        tituloWrap.appendChild(dot);
        tituloWrap.appendChild(titulo);
        cabecalho.appendChild(tituloWrap);
        cabecalho.appendChild(dirControles);

        const corpo = document.createElement('div');
        corpo.style.cssText = 'padding:11px 12px;';

        let minimizado = false;
        btnMin.onclick = () => {
            minimizado = !minimizado;
            corpo.style.display = minimizado ? 'none' : 'block';
            btnMin.textContent = minimizado ? '+' : '−';
        };

        const statusBox = document.createElement('div');
        statusBox.textContent = tUtils('Pronto para operar em segundo plano.', 'Ready to run in background.');
        statusBox.style.cssText = [
            'background:#232836',
            'border:1px solid #394157',
            'border-left:3px solid #f472b6',
            'border-radius:7px',
            'padding:6px 9px',
            'margin-bottom:10px',
            'font-size:11px',
            'font-weight:600',
            'color:#ffffff'
        ].join(';');

        const tabsRow = document.createElement('div');
        tabsRow.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:10px;';

        const tabEnviar = document.createElement('button');
        tabEnviar.type = 'button';
        tabEnviar.textContent = tUtils('📤 Enviar Item', '📤 Send Item');

        const tabReceber = document.createElement('button');
        tabReceber.type = 'button';
        tabReceber.textContent = tUtils('📥 Recebidos', '📥 Received');

        tabsRow.appendChild(tabEnviar);
        tabsRow.appendChild(tabReceber);

        const secEnviar = document.createElement('div');
        secEnviar.style.cssText = 'background:#1e2330;border:1px solid #2f364a;border-radius:9px;padding:9px 10px;';

        const alvoInfo = document.createElement('div');

        function atualizarTextoAlvoInfo() {
            alvoInfo.innerHTML = '';
            if (targetCharId) {
                alvoInfo.style.cssText = 'font-size:11px;font-weight:700;color:#7dd3fc;margin-bottom:7px;line-height:1.35;';
                const linhaId = document.createElement('div');
                linhaId.textContent = fmtUtils('Personagem alvo detectado: ID {id}', 'Target character detected: ID {id}', { id: targetCharId });
                alvoInfo.appendChild(linhaId);

                if (targetCharName) {
                    const linhaNome = document.createElement('div');
                    linhaNome.textContent = fmtUtils('Nome: {nome}', 'Name: {nome}', { nome: targetCharName });
                    linhaNome.style.cssText = 'color:#e0f2fe;font-weight:600;margin-top:2px;';
                    alvoInfo.appendChild(linhaNome);
                }
            } else if (urlOfferItem) {
                alvoInfo.style.cssText = 'font-size:11px;font-weight:700;color:#7dd3fc;margin-bottom:7px;line-height:1.35;';
                alvoInfo.textContent = tUtils('Destino OfferItem detectado', 'OfferItem destination detected');
            } else {
                alvoInfo.style.cssText = [
                    'background:#2d2616',
                    'border:1px solid #b45309',
                    'border-left:3px solid #f59e0b',
                    'border-radius:8px',
                    'padding:7px 9px',
                    'margin-bottom:8px',
                    'font-size:11px',
                    'font-weight:700',
                    'color:#fde047',
                    'line-height:1.35',
                    'box-shadow:0 2px 6px rgba(0,0,0,0.25)'
                ].join(';');
                alvoInfo.textContent = tUtils('Abra a página do outro personagem para poder enviar itens.', 'Open the other character\'s page to send items.');
            }
        }
        atualizarTextoAlvoInfo();

        const filtroEnviarInput = document.createElement('input');
        filtroEnviarInput.type = 'search';
        filtroEnviarInput.placeholder = tUtils('Filtrar itens (ex: Bebida, Mate...)', 'Filter items (e.g. Drink, Mate...)');
        filtroEnviarInput.style.cssText = [
            'width:100%',
            'padding:5px 8px',
            'background:#232733',
            'color:#ffffff',
            'border:1px solid #444c61',
            'border-radius:7px',
            'font-size:11px',
            'margin-bottom:7px',
            'box-sizing:border-box'
        ].join(';');

        const listaEnviarBox = document.createElement('div');
        listaEnviarBox.style.cssText = [
            'max-height:135px',
            'overflow-y:auto',
            'background:#181b22',
            'border:1px solid #2f364a',
            'border-radius:7px',
            'padding:6px',
            'margin-bottom:8px',
            'font-size:11px'
        ].join(';');
        listaEnviarBox.textContent = tUtils('Carregando itens do OfferItem em segundo plano...', 'Loading OfferItem items in background...');

        const acoesSelecaoEnviar = document.createElement('div');
        acoesSelecaoEnviar.style.cssText = 'display:flex;gap:6px;margin-bottom:8px;';

        const btnMarcarTodosEnviar = document.createElement('button');
        btnMarcarTodosEnviar.type = 'button';
        btnMarcarTodosEnviar.textContent = tUtils('Marcar filtrados', 'Check filtered');
        btnMarcarTodosEnviar.style.cssText = 'flex:1;padding:4px 7px;background:#282f40;color:#fff;border:1px solid #454f69;border-radius:6px;font-size:10px;font-weight:600;cursor:pointer;';

        const btnLimparSelEnviar = document.createElement('button');
        btnLimparSelEnviar.type = 'button';
        btnLimparSelEnviar.textContent = tUtils('Limpar seleção', 'Clear selection');
        btnLimparSelEnviar.style.cssText = 'flex:1;padding:4px 7px;background:#282f40;color:#fff;border:1px solid #454f69;border-radius:6px;font-size:10px;font-weight:600;cursor:pointer;';

        const btnRecarregarEnviar = document.createElement('button');
        btnRecarregarEnviar.type = 'button';
        btnRecarregarEnviar.textContent = '↻';
        btnRecarregarEnviar.title = tUtils('Recarregar itens do OfferItem', 'Reload OfferItem items');
        btnRecarregarEnviar.style.cssText = 'padding:4px 8px;background:#282f40;color:#fff;border:1px solid #454f69;border-radius:6px;font-size:11px;font-weight:700;cursor:pointer;';

        acoesSelecaoEnviar.appendChild(btnMarcarTodosEnviar);
        acoesSelecaoEnviar.appendChild(btnLimparSelEnviar);
        acoesSelecaoEnviar.appendChild(btnRecarregarEnviar);

        const configEnviarRow = document.createElement('div');
        configEnviarRow.style.cssText = 'display:flex;gap:8px;align-items:center;margin-bottom:8px;';

        const precoEnviarInput = document.createElement('input');
        precoEnviarInput.type = 'number';
        precoEnviarInput.min = '0';
        precoEnviarInput.step = '1';
        precoEnviarInput.value = '0';
        precoEnviarInput.placeholder = tUtils('Preço', 'Price');
        precoEnviarInput.title = tUtils('Preço', 'Price');
        precoEnviarInput.style.cssText = 'flex:1;padding:5px 7px;background:#232733;color:#fff;border:1px solid #444c61;border-radius:6px;font-size:11px;';

        const lblPreco = document.createElement('span');
        lblPreco.textContent = tUtils('Preço:', 'Price:');
        lblPreco.style.cssText = 'font-size:11px;color:#e5e7eb;';

        const lblEntregaEnviar = document.createElement('label');
        lblEntregaEnviar.style.cssText = 'display:flex;align-items:center;gap:4px;font-size:11px;color:#e5e7eb;cursor:pointer;';
        const chkEntregaEnviar = document.createElement('input');
        chkEntregaEnviar.type = 'checkbox';
        lblEntregaEnviar.appendChild(chkEntregaEnviar);
        lblEntregaEnviar.appendChild(document.createTextNode(tUtils('Pagar entrega', 'Pay delivery')));

        configEnviarRow.appendChild(lblPreco);
        configEnviarRow.appendChild(precoEnviarInput);
        configEnviarRow.appendChild(lblEntregaEnviar);

        const botoesRodarEnviar = document.createElement('div');
        botoesRodarEnviar.style.cssText = 'display:flex;gap:6px;';

        const btnEnviarSelecionados = document.createElement('button');
        btnEnviarSelecionados.className = 'pmu-primary-action-btn';
        btnEnviarSelecionados.type = 'button';
        btnEnviarSelecionados.textContent = tUtils('Enviar selecionados', 'Send selected');
        btnEnviarSelecionados.style.cssText = 'flex:1;padding:7px 9px;background:#2563eb;color:#fff;border:1px solid #3b82f6;border-radius:7px;font-size:11px;font-weight:700;cursor:pointer;';

        const btnPararTrade = document.createElement('button');
        btnPararTrade.type = 'button';
        btnPararTrade.textContent = tUtils('Parar', 'Stop');
        btnPararTrade.style.cssText = 'padding:7px 10px;background:#7f1d1d;color:#fef2f2;border:1px solid #ef4444;border-radius:7px;font-size:11px;font-weight:700;cursor:pointer;';

        botoesRodarEnviar.appendChild(btnEnviarSelecionados);
        botoesRodarEnviar.appendChild(btnPararTrade);

        secEnviar.appendChild(alvoInfo);
        secEnviar.appendChild(filtroEnviarInput);
        secEnviar.appendChild(acoesSelecaoEnviar);
        secEnviar.appendChild(listaEnviarBox);
        secEnviar.appendChild(configEnviarRow);
        secEnviar.appendChild(botoesRodarEnviar);

        const secReceber = document.createElement('div');
        secReceber.style.cssText = 'display:none;background:#1e2330;border:1px solid #2f364a;border-radius:9px;padding:9px 10px;';

        const barraReceber = document.createElement('div');
        barraReceber.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:7px;';

        const lblMarcarTodosRec = document.createElement('label');
        lblMarcarTodosRec.style.cssText = 'display:flex;align-items:center;gap:5px;font-size:11px;font-weight:600;color:#f3f4f6;cursor:pointer;';
        const chkTodosRecebidos = document.createElement('input');
        chkTodosRecebidos.type = 'checkbox';
        lblMarcarTodosRec.appendChild(chkTodosRecebidos);
        lblMarcarTodosRec.appendChild(document.createTextNode(tUtils('Selecionar todos', 'Select all')));

        const btnAtualizarRecebidos = document.createElement('button');
        btnAtualizarRecebidos.type = 'button';
        btnAtualizarRecebidos.textContent = tUtils('↻ Atualizar', '↻ Refresh');
        btnAtualizarRecebidos.style.cssText = 'padding:4px 8px;background:#282f40;color:#fff;border:1px solid #454f69;border-radius:6px;font-size:10px;font-weight:700;cursor:pointer;';

        barraReceber.appendChild(lblMarcarTodosRec);
        barraReceber.appendChild(btnAtualizarRecebidos);

        const listaRecebidosBox = document.createElement('div');
        listaRecebidosBox.style.cssText = [
            'max-height:145px',
            'overflow-y:auto',
            'background:#181b22',
            'border:1px solid #2f364a',
            'border-radius:7px',
            'padding:6px',
            'margin-bottom:8px',
            'font-size:11px'
        ].join(';');
        listaRecebidosBox.textContent = tUtils('Carregando itens recebidos em segundo plano...', 'Loading received items in background...');

        const botoesAcaoRecebidos = document.createElement('div');
        botoesAcaoRecebidos.style.cssText = 'display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;';

        const btnAceitarSel = document.createElement('button');
        btnAceitarSel.type = 'button';
        btnAceitarSel.textContent = tUtils('Aceitar', 'Accept');
        btnAceitarSel.style.cssText = 'padding:6px 6px;background:#047857;color:#ecfdf5;border:1px solid #10b981;border-radius:7px;font-size:11px;font-weight:700;cursor:pointer;';

        const btnAceitarPagarSel = document.createElement('button');
        btnAceitarPagarSel.type = 'button';
        btnAceitarPagarSel.textContent = tUtils('+ Pagar', '+ Pay');
        btnAceitarPagarSel.style.cssText = 'padding:6px 6px;background:#0369a1;color:#e0f2fe;border:1px solid #38bdf8;border-radius:7px;font-size:11px;font-weight:700;cursor:pointer;';

        const btnRejeitarSel = document.createElement('button');
        btnRejeitarSel.type = 'button';
        btnRejeitarSel.textContent = tUtils('Rejeitar', 'Reject');
        btnRejeitarSel.style.cssText = 'padding:6px 6px;background:#9f1239;color:#ffe4e6;border:1px solid #f43f5e;border-radius:7px;font-size:11px;font-weight:700;cursor:pointer;';

        botoesAcaoRecebidos.appendChild(btnAceitarSel);
        botoesAcaoRecebidos.appendChild(btnAceitarPagarSel);
        botoesAcaoRecebidos.appendChild(btnRejeitarSel);

        secReceber.appendChild(barraReceber);
        secReceber.appendChild(listaRecebidosBox);
        secReceber.appendChild(botoesAcaoRecebidos);

        const secRetirarOfertas = document.createElement('div');
        secRetirarOfertas.style.cssText = 'display:none;margin-top:8px;background:#1e2330;border:1px solid #b45309;border-left:3px solid #f59e0b;border-radius:9px;padding:9px 10px;';

        const tituloOfertadosRow = document.createElement('div');
        tituloOfertadosRow.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:6px;';

        const tituloOfertados = document.createElement('div');
        tituloOfertados.textContent = tUtils('↩ Itens que você está ofertando (0)', '↩ Items you are offering (0)');
        tituloOfertados.style.cssText = 'font-size:11px;font-weight:700;color:#fcd34d;';

        const lblMarcarTodosOfertados = document.createElement('label');
        lblMarcarTodosOfertados.style.cssText = 'display:flex;align-items:center;gap:5px;font-size:11px;font-weight:600;color:#f3f4f6;cursor:pointer;margin-bottom:6px;';
        const chkTodosOfertados = document.createElement('input');
        chkTodosOfertados.type = 'checkbox';
        lblMarcarTodosOfertados.appendChild(chkTodosOfertados);
        lblMarcarTodosOfertados.appendChild(document.createTextNode(tUtils('Selecionar todos', 'Select all')));

        tituloOfertadosRow.appendChild(tituloOfertados);

        const listaOfertadosBox = document.createElement('div');
        listaOfertadosBox.style.cssText = [
            'max-height:130px',
            'overflow-y:auto',
            'background:#181b22',
            'border:1px solid #2f364a',
            'border-radius:7px',
            'padding:6px',
            'margin-bottom:8px',
            'font-size:11px'
        ].join(';');

        const botoesRetirarOfertas = document.createElement('div');
        botoesRetirarOfertas.style.cssText = 'display:flex;gap:6px;';

        const btnRetirarSel = document.createElement('button');
        btnRetirarSel.type = 'button';
        btnRetirarSel.textContent = tUtils('Retirar selecionados', 'Withdraw selected');
        btnRetirarSel.style.cssText = 'flex:1;padding:6px 7px;background:#b45309;color:#fffbeb;border:1px solid #f59e0b;border-radius:7px;font-size:11px;font-weight:700;cursor:pointer;';

        const btnRetirarTodas = document.createElement('button');
        btnRetirarTodas.type = 'button';
        btnRetirarTodas.textContent = tUtils('Retirar todas', 'Withdraw all');
        btnRetirarTodas.style.cssText = 'flex:1;padding:6px 7px;background:#9f1239;color:#ffe4e6;border:1px solid #f43f5e;border-radius:7px;font-size:11px;font-weight:700;cursor:pointer;';

        const btnPararOfertados = document.createElement('button');
        btnPararOfertados.type = 'button';
        btnPararOfertados.textContent = tUtils('Parar', 'Stop');
        btnPararOfertados.style.cssText = 'padding:6px 9px;background:#7f1d1d;color:#fef2f2;border:1px solid #ef4444;border-radius:7px;font-size:11px;font-weight:700;cursor:pointer;';

        botoesRetirarOfertas.appendChild(btnRetirarSel);
        botoesRetirarOfertas.appendChild(btnRetirarTodas);
        botoesRetirarOfertas.appendChild(btnPararOfertados);

        secRetirarOfertas.appendChild(tituloOfertadosRow);
        secRetirarOfertas.appendChild(lblMarcarTodosOfertados);
        secRetirarOfertas.appendChild(listaOfertadosBox);
        secRetirarOfertas.appendChild(botoesRetirarOfertas);

        const logArea = document.createElement('textarea');
        logArea.readOnly = true;
        logArea.placeholder = tUtils('Log das operações em segundo plano...', 'Background operations log...');
        logArea.style.cssText = [
            'width:100%',
            'height:82px',
            'margin-top:8px',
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

        let itensOfferCarregados = [];
        const valoresOfferSelecionados = new Set();
        let ofertasRecebidasCarregadas = [];
        const chavesRecebidasSelecionadas = new Set();
        let ofertasEnviadasCarregadas = [];
        const chavesOfertadosSelecionadas = new Set();

        function registrarLog(msg) {
            logArea.value += `${msg}\n`;
            logArea.scrollTop = logArea.scrollHeight;
        }

        function definirControlesEmExecucao(emExecucao) {
            btnEnviarSelecionados.disabled = emExecucao;
            btnRecarregarEnviar.disabled = emExecucao;
            btnAtualizarRecebidos.disabled = emExecucao;
            btnAceitarSel.disabled = emExecucao;
            btnAceitarPagarSel.disabled = emExecucao;
            btnRejeitarSel.disabled = emExecucao;
            btnRetirarSel.disabled = emExecucao;
            btnRetirarTodas.disabled = emExecucao;
        }

        function aplicarEstiloAbas(abaAtiva) {
            const envioAtivo = abaAtiva === 'enviar';
            secEnviar.style.display = envioAtivo ? 'block' : 'none';
            secReceber.style.display = envioAtivo ? 'none' : 'block';

            tabEnviar.classList.toggle('pmu-primary-action-btn', envioAtivo);
            tabEnviar.style.cssText = [
                'padding:6px 8px',
                'border-radius:7px',
                'font-size:11px',
                'font-weight:700',
                'cursor:pointer',
                `background:${envioAtivo ? '#2563eb' : '#232733'}`,
                'color:#ffffff',
                `border:1px solid ${envioAtivo ? '#3b82f6' : '#444c61'}`
            ].join(';');

            tabReceber.style.cssText = [
                'padding:6px 8px',
                'border-radius:7px',
                'font-size:11px',
                'font-weight:700',
                'cursor:pointer',
                `background:${!envioAtivo ? '#9d174d' : '#232733'}`,
                'color:#ffffff',
                `border:1px solid ${!envioAtivo ? '#f472b6' : '#444c61'}`
            ].join(';');
        }

        function renderizarListaOffer() {
            const termo = String(filtroEnviarInput.value || '').trim().toLowerCase();
            const filtrados = termo
                ? itensOfferCarregados.filter(it => it.text.toLowerCase().includes(termo))
                : itensOfferCarregados;

            listaEnviarBox.innerHTML = '';
            if (!urlOfferItem) {
                listaEnviarBox.style.display = 'none';
                return;
            }
            listaEnviarBox.style.display = 'block';
            if (!filtrados.length) {
                listaEnviarBox.textContent = tUtils('Nenhum item disponível encontrado.', 'No available items found.');
                return;
            }

            filtrados.forEach(item => {
                const lbl = document.createElement('label');
                lbl.style.cssText = 'display:flex;align-items:center;gap:6px;padding:3px 2px;cursor:pointer;color:#f3f4f6;';
                const chk = document.createElement('input');
                chk.type = 'checkbox';
                chk.checked = valoresOfferSelecionados.has(item.value);
                chk.onchange = () => {
                    if (chk.checked) valoresOfferSelecionados.add(item.value);
                    else valoresOfferSelecionados.delete(item.value);
                    statusBox.textContent = fmtUtils('Selecionados para envio: {n}', 'Selected to send: {n}', { n: valoresOfferSelecionados.size });
                };
                const span = document.createElement('span');
                span.textContent = item.text;
                lbl.appendChild(chk);
                lbl.appendChild(span);
                listaEnviarBox.appendChild(lbl);
            });
        }

        async function carregarItensOfferEmSegundoPlano() {
            if (tradeEmExecucao) {
                statusBox.textContent = tUtils('Aguarde a operação atual terminar antes de recarregar.', 'Wait for current operation to finish before reloading.');
                return;
            }
            if (!urlOfferItem) {
                renderizarListaOffer();
                return;
            }
            statusBox.textContent = tUtils('Carregando itens do OfferItem em segundo plano...', 'Loading OfferItem items in background...');
            try {
                const html = await buscarPaginaBackground(urlOfferItem);
                const doc = parseHTML(html);
                if (!targetCharName && targetCharId) {
                    targetCharName = obterNomeOutroPersonagemNaTela(doc, targetCharId);
                    atualizarTextoAlvoInfo();
                }
                itensOfferCarregados = extrairItensOfferDoDocumento(doc);
                const valoresAtuais = new Set(itensOfferCarregados.map(it => it.value));
                Array.from(valoresOfferSelecionados).forEach(v => {
                    if (!valoresAtuais.has(v)) valoresOfferSelecionados.delete(v);
                });
                renderizarListaOffer();
                statusBox.textContent = fmtUtils('Itens disponíveis no Itens Trade: {n}', 'Available items in Item Trade: {n}', { n: itensOfferCarregados.length });
            } catch (err) {
                listaEnviarBox.style.display = 'block';
                listaEnviarBox.textContent = fmtUtils('Erro ao carregar OfferItem: {err}', 'Error loading OfferItem: {err}', { err: err.message });
                statusBox.textContent = fmtUtils('Erro: {err}', 'Error: {err}', { err: err.message });
            }
        }

        function renderizarListaRecebidos() {
            listaRecebidosBox.innerHTML = '';
            if (!ofertasRecebidasCarregadas.length) {
                listaRecebidosBox.textContent = tUtils('Nenhuma oferta de item pendente encontrada.', 'No pending item offers found.');
                chkTodosRecebidos.checked = false;
                return;
            }

            ofertasRecebidasCarregadas.forEach(of => {
                const lbl = document.createElement('label');
                lbl.style.cssText = 'display:flex;align-items:flex-start;gap:6px;padding:4px 2px;border-bottom:1px solid #242938;cursor:pointer;color:#f3f4f6;';
                const chk = document.createElement('input');
                chk.type = 'checkbox';
                chk.style.marginTop = '2px';
                chk.checked = chavesRecebidasSelecionadas.has(of.key);
                chk.onchange = () => {
                    if (chk.checked) chavesRecebidasSelecionadas.add(of.key);
                    else chavesRecebidasSelecionadas.delete(of.key);
                    chkTodosRecebidos.checked = ofertasRecebidasCarregadas.length > 0 &&
                        ofertasRecebidasCarregadas.every(x => chavesRecebidasSelecionadas.has(x.key));
                    statusBox.textContent = fmtUtils('Itens recebidos selecionados: {n}', 'Received items selected: {n}', { n: chavesRecebidasSelecionadas.size });
                };
                const span = document.createElement('span');
                const nomeBase = of.custoRotulo
                    ? of.descricao.slice(0, -(of.custoRotulo.length + 3))
                    : of.descricao;

                span.appendChild(document.createTextNode(nomeBase));

                if (of.custoRotulo) {
                    const tagCusto = document.createElement('strong');
                    tagCusto.textContent = ` — ${of.custoRotulo}`;
                    tagCusto.style.cssText = of.custoRotulo === tUtils('Grátis', 'Free')
                        ? 'color:#34d399;font-weight:700;'
                        : 'color:#fbbf24;font-weight:700;';
                    span.appendChild(tagCusto);
                }
                lbl.appendChild(chk);
                lbl.appendChild(span);
                listaRecebidosBox.appendChild(lbl);
            });
        }

        function renderizarListaOfertados() {
            listaOfertadosBox.innerHTML = '';
            const visivel = ehPaginaItemsOffered && ofertasEnviadasCarregadas.length > 0;
            secRetirarOfertas.style.display = visivel ? 'block' : 'none';
            if (!visivel) {
                chkTodosOfertados.checked = false;
                return;
            }

            tituloOfertados.textContent = fmtUtils('↩ Itens que você está ofertando ({n})', '↩ Items you are offering ({n})', { n: ofertasEnviadasCarregadas.length });
            chkTodosOfertados.checked = ofertasEnviadasCarregadas.length > 0 &&
                ofertasEnviadasCarregadas.every(x => chavesOfertadosSelecionadas.has(x.key));

            ofertasEnviadasCarregadas.forEach(of => {
                const lbl = document.createElement('label');
                lbl.style.cssText = 'display:flex;align-items:flex-start;gap:6px;padding:4px 2px;border-bottom:1px solid #242938;cursor:pointer;color:#f3f4f6;';
                const chk = document.createElement('input');
                chk.type = 'checkbox';
                chk.style.marginTop = '2px';
                chk.checked = chavesOfertadosSelecionadas.has(of.key);
                chk.onchange = () => {
                    if (chk.checked) chavesOfertadosSelecionadas.add(of.key);
                    else chavesOfertadosSelecionadas.delete(of.key);
                    chkTodosOfertados.checked = ofertasEnviadasCarregadas.length > 0 &&
                        ofertasEnviadasCarregadas.every(x => chavesOfertadosSelecionadas.has(x.key));
                    statusBox.textContent = fmtUtils('Ofertas marcadas para retirar: {n}', 'Offers selected to withdraw: {n}', { n: chavesOfertadosSelecionadas.size });
                };

                const span = document.createElement('span');
                span.appendChild(document.createTextNode(of.nomeItem));
                if (of.destinatario) {
                    const destEl = document.createElement('span');
                    destEl.textContent = ` → ${of.destinatario}`;
                    destEl.style.cssText = 'color:#93c5fd;font-weight:600;';
                    span.appendChild(destEl);
                }
                if (of.custoRotulo) {
                    const tagCusto = document.createElement('strong');
                    tagCusto.textContent = ` — ${of.custoRotulo}`;
                    tagCusto.style.cssText = of.custoRotulo === tUtils('Grátis', 'Free')
                        ? 'color:#34d399;font-weight:700;'
                        : 'color:#fbbf24;font-weight:700;';
                    span.appendChild(tagCusto);
                }

                lbl.appendChild(chk);
                lbl.appendChild(span);
                listaOfertadosBox.appendChild(lbl);
            });
        }

        function atualizarOfertasEnviadasDoDoc(doc) {
            if (!ehPaginaItemsOffered) return;
            ofertasEnviadasCarregadas = extrairOfertasEnviadasDoDocumento(doc);
            const chavesAtuais = new Set(ofertasEnviadasCarregadas.map(o => o.key));
            Array.from(chavesOfertadosSelecionadas).forEach(k => {
                if (!chavesAtuais.has(k)) chavesOfertadosSelecionadas.delete(k);
            });
            renderizarListaOfertados();
        }

        async function carregarRecebidosEmSegundoPlano() {
            if (tradeEmExecucao) {
                statusBox.textContent = tUtils('Aguarde a operação atual terminar antes de atualizar.', 'Wait for current operation to finish before refreshing.');
                return;
            }
            statusBox.textContent = tUtils('Carregando itens recebidos em segundo plano...', 'Loading received items in background...');
            try {
                const html = await buscarPaginaBackground(urlItemsOffered);
                const doc = parseHTML(html);
                ofertasRecebidasCarregadas = extrairOfertasRecebidasDoDocumento(doc);
                const chavesAtuais = new Set(ofertasRecebidasCarregadas.map(o => o.key));
                Array.from(chavesRecebidasSelecionadas).forEach(k => {
                    if (!chavesAtuais.has(k)) chavesRecebidasSelecionadas.delete(k);
                });
                renderizarListaRecebidos();
                atualizarOfertasEnviadasDoDoc(doc);
                statusBox.textContent = ofertasEnviadasCarregadas.length > 0 && ehPaginaItemsOffered
                    ? fmtUtils('Ofertas recebidas: {rec} | Ofertados: {env}', 'Received offers: {rec} | Offered: {env}', { rec: ofertasRecebidasCarregadas.length, env: ofertasEnviadasCarregadas.length })
                    : fmtUtils('Ofertas recebidas: {rec}', 'Received offers: {rec}', { rec: ofertasRecebidasCarregadas.length });
            } catch (err) {
                listaRecebidosBox.textContent = fmtUtils('Erro ao carregar recebidos: {err}', 'Error loading received offers: {err}', { err: err.message });
                statusBox.textContent = fmtUtils('Erro: {err}', 'Error: {err}', { err: err.message });
            }
        }

        btnMarcarTodosEnviar.onclick = () => {
            const termo = String(filtroEnviarInput.value || '').trim().toLowerCase();
            const filtrados = termo
                ? itensOfferCarregados.filter(it => it.text.toLowerCase().includes(termo))
                : itensOfferCarregados;
            filtrados.forEach(it => valoresOfferSelecionados.add(it.value));
            renderizarListaOffer();
            statusBox.textContent = fmtUtils('Selecionados para envio: {n}', 'Selected to send: {n}', { n: valoresOfferSelecionados.size });
        };

        btnLimparSelEnviar.onclick = () => {
            valoresOfferSelecionados.clear();
            renderizarListaOffer();
            statusBox.textContent = tUtils('Seleção de envio limpa.', 'Send selection cleared.');
        };

        btnRecarregarEnviar.onclick = () => {
            carregarItensOfferEmSegundoPlano();
        };

        chkTodosRecebidos.onchange = () => {
            if (chkTodosRecebidos.checked) {
                ofertasRecebidasCarregadas.forEach(o => chavesRecebidasSelecionadas.add(o.key));
            } else {
                chavesRecebidasSelecionadas.clear();
            }
            renderizarListaRecebidos();
            statusBox.textContent = fmtUtils('Itens recebidos selecionados: {n}', 'Received items selected: {n}', { n: chavesRecebidasSelecionadas.size });
        };

        btnAtualizarRecebidos.onclick = () => {
            carregarRecebidosEmSegundoPlano();
        };

        btnPararTrade.onclick = () => {
            if (tradeEmExecucao) {
                tradeCancelarSolicitado = true;
                statusBox.textContent = tUtils('Cancelando operação em segundo plano...', 'Cancelling background operation...');
                registrarLog(tUtils('Cancelamento solicitado.', 'Cancellation requested.'));
            }
        };

        btnPararOfertados.onclick = btnPararTrade.onclick;

        chkTodosOfertados.onchange = () => {
            if (chkTodosOfertados.checked) {
                ofertasEnviadasCarregadas.forEach(o => chavesOfertadosSelecionadas.add(o.key));
            } else {
                chavesOfertadosSelecionadas.clear();
            }
            renderizarListaOfertados();
            statusBox.textContent = fmtUtils('Ofertas marcadas para retirar: {n}', 'Offers selected to withdraw: {n}', { n: chavesOfertadosSelecionadas.size });
        };

        btnEnviarSelecionados.onclick = async () => {
            if (tradeEmExecucao) return;
            if (!urlOfferItem) {
                statusBox.textContent = tUtils('Abra a página do outro personagem para usar OfferItem.', 'Open the other character\'s page to use OfferItem.');
                return;
            }
            const selecionados = Array.from(valoresOfferSelecionados);
            if (!selecionados.length) {
                statusBox.textContent = tUtils('Selecione ao menos um item para enviar.', 'Select at least one item to send.');
                return;
            }

            tradeEmExecucao = true;
            tradeCancelarSolicitado = false;
            definirControlesEmExecucao(true);
            let enviados = 0;
            let enviadosPendentes = 0;
            let transferidosDireto = 0;

            try {
                registrarLog(fmtUtils('Iniciando envio de {n} item(ns) via OfferItem em segundo plano...', 'Starting background send of {n} item(s) via OfferItem...', { n: selecionados.length }));
                for (let i = 0; i < selecionados.length; i++) {
                    if (tradeCancelarSolicitado) {
                        registrarLog(tUtils('Envio interrompido.', 'Sending stopped.'));
                        break;
                    }
                    if (i > 0) {
                        await sleep(randomDelay(DELAY_ENVIAR_MIN_MS, DELAY_ENVIAR_MAX_MS));
                        if (tradeCancelarSolicitado) {
                            registrarLog(tUtils('Envio interrompido.', 'Sending stopped.'));
                            break;
                        }
                    }

                    const valItem = selecionados[i];
                    statusBox.textContent = fmtUtils('Enviando {cur}/{tot} em segundo plano...', 'Sending {cur}/{tot} in background...', { cur: i + 1, tot: selecionados.length });

                    let htmlAtual = await buscarPaginaBackground(urlOfferItem, { usarDelay: false });
                    let docAtual = parseHTML(htmlAtual);
                    let ddl = encontrarSelectOfertarItem(docAtual);
                    let form = (ddl && ddl.closest('form')) || docAtual.querySelector('form');

                    if (!ddl || !form) {
                        const erroPagina = coletarErrosTextoDocumento(docAtual);
                        registrarLog(fmtUtils('Item {val}: formulário do OfferItem não encontrado{err}.', 'Item {val}: OfferItem form not found{err}.', { val: valItem, err: erroPagina ? ` (${erroPagina})` : '' }));
                        continue;
                    }

                    const opcaoAlvo = Array.from(ddl.options).find(o => String(o.value) === String(valItem));
                    if (!opcaoAlvo) {
                        registrarLog(fmtUtils('Item {val} não está mais disponível na lista de oferta.', 'Item {val} is no longer available in offer list.', { val: valItem }));
                        valoresOfferSelecionados.delete(valItem);
                        continue;
                    }

                    const nomeItem = limparTexto(opcaoAlvo);
                    ddl.value = String(opcaoAlvo.value);

                    const pbDdl = await dispararPostbackSelectSeNecessario(urlOfferItem, docAtual, form, ddl);
                    if (pbDdl.html) {
                        htmlAtual = pbDdl.html;
                        docAtual = pbDdl.doc;
                        ddl = encontrarSelectOfertarItem(docAtual) || ddl;
                        form = (ddl && ddl.closest('form')) || docAtual.querySelector('form') || form;
                        const opcaoAposPb = ddl && Array.from(ddl.options).find(o => String(o.value) === String(valItem));
                        if (!opcaoAposPb) {
                            registrarLog(fmtUtils('Item {name} indisponível após atualizar seleção.', 'Item {name} unavailable after refreshing selection.', { name: nomeItem }));
                            valoresOfferSelecionados.delete(valItem);
                            continue;
                        }
                        ddl.value = String(opcaoAposPb.value);
                    }

                    const btnGive = encontrarBotaoOfertarItem(docAtual);
                    if (!btnGive) {
                        registrarLog(fmtUtils('Item {name}: botão "Ofertar item" não encontrado.', 'Item {name}: "Give item" button not found.', { name: nomeItem }));
                        continue;
                    }

                    const txtPrice = encontrarCampoPrecoOferta(docAtual);
                    const precoValor = String(Math.max(0, parseInt(precoEnviarInput.value, 10) || 0));
                    const pagarEntregaMarcado = Boolean(chkEntregaEnviar.checked);

                    const body = coletarDadosFormulario(docAtual, form);
                    const nomeDdl = ddl.getAttribute('name') || ddl.getAttribute('id');
                    if (nomeDdl) {
                        body.set(nomeDdl, String(ddl.value));
                    }

                    if (txtPrice) {
                        const nomePreco = txtPrice.getAttribute('name') || txtPrice.getAttribute('id');
                        if (nomePreco) {
                            body.set(nomePreco, precoValor);
                        }
                    }

                    const chkDel = encontrarCheckboxEntregaOferta(docAtual);
                    if (chkDel) {
                        const nomeDel = chkDel.getAttribute('name') || chkDel.getAttribute('id');
                        if (nomeDel) {
                            if (pagarEntregaMarcado) {
                                body.set(nomeDel, chkDel.getAttribute('value') || 'on');
                            } else {
                                body.delete(nomeDel);
                            }
                        }
                    }

                    const nomeBotao = btnGive.getAttribute('name') || btnGive.getAttribute('id');
                    if (nomeBotao) {
                        body.set(nomeBotao, btnGive.getAttribute('value') || 'Ofertar item');
                    }

                    await sleep(randomDelay(DELAY_ENVIAR_MIN_MS, DELAY_ENVIAR_MAX_MS));
                    const actionUrl = resolverActionFormulario(form, urlOfferItem);
                    const htmlResposta = await enviarFormularioBackground(actionUrl, body);
                    const docResposta = parseHTML(htmlResposta);
                    const ddlResposta = encontrarSelectOfertarItem(docResposta);
                    const opcaoResposta = ddlResposta
                        ? Array.from(ddlResposta.options).find(o => String(o.value) === String(valItem))
                        : null;

                    const textoErroExplicito = coletarErrosTextoDocumento(docResposta);
                    const corpoRespostaTexto = limparTexto(docResposta.body || docResposta);

                    const precoTextoNormalizado = String(precoValor || '').trim().replace(',', '.');
                    const precoNum = Math.max(0, Number(precoTextoNormalizado) || 0);
                    const recebeuTransferencia = REGEX_NOTIF_TRANSFERENCIA.test(corpoRespostaTexto);
                    const recebeuOfertaPendente = REGEX_NOTIF_OFERTA_CONFIRMACAO.test(corpoRespostaTexto);

                    const teveErroExplicito = !recebeuTransferencia && !recebeuOfertaPendente && (
                        Boolean(textoErroExplicito) ||
                        /não é possível ofertar|cannot offer|não tem dinheiro suficiente|not enough money|invalid price|preço inválido|já foi ofertado|already offered|não aceita|does not accept/i.test(
                            corpoRespostaTexto
                        )
                    );

                    const textoMudou = Boolean(opcaoResposta && limparTexto(opcaoResposta) !== nomeItem);
                    const itemSaiuDaLista = Boolean(ddlResposta) && (!opcaoResposta || textoMudou);
                    const ofertaPendenteSemTextoNaResposta = Boolean(ddlResposta) && !teveErroExplicito;
                    const confirmouEnvio = !teveErroExplicito && (
                        recebeuTransferencia ||
                        recebeuOfertaPendente ||
                        itemSaiuDaLista ||
                        ofertaPendenteSemTextoNaResposta
                    );

                    if (!confirmouEnvio) {
                        const detalheErro = textoErroExplicito || (!ddlResposta
                            ? tUtils('resposta inesperada da página', 'unexpected page response')
                            : tUtils('item ainda presente sem confirmação', 'item still present without confirmation'));
                        registrarLog(fmtUtils('Falha ao ofertar ({cur}/{tot}): {name} ({det})', 'Failed to offer ({cur}/{tot}): {name} ({det})', { cur: i + 1, tot: selecionados.length, name: nomeItem, det: detalheErro }));
                    } else {
                        enviados++;
                        valoresOfferSelecionados.delete(valItem);
                        const ehOfertaPendente = recebeuOfertaPendente || (!recebeuTransferencia && !itemSaiuDaLista) || precoNum > 0;

                        if (ehOfertaPendente) {
                            enviadosPendentes++;
                            const trechoValor = precoNum > 0 ? fmtUtils(' (valor: {val})', ' (price: {val})', { val: precoNum }) : '';
                            registrarLog(fmtUtils('Ofertado com sucesso, pendente de aceitação ({cur}/{tot}): {name}{val}', 'Successfully offered, pending acceptance ({cur}/{tot}): {name}{val}', { cur: i + 1, tot: selecionados.length, name: nomeItem, val: trechoValor }));
                        } else {
                            transferidosDireto++;
                            registrarLog(fmtUtils('Transferido com sucesso ({cur}/{tot}): {name}', 'Successfully transferred ({cur}/{tot}): {name}', { cur: i + 1, tot: selecionados.length, name: nomeItem }));
                        }
                    }
                }

                if (transferidosDireto > 0) {
                    marcarLimpezaNotificacaoRecente();
                    statusBox.textContent = tUtils('Limpando notificações de transferência em segundo plano...', 'Clearing transfer notifications in background...');
                    await sleep(randomDelay(DELAY_ENVIAR_MIN_MS, DELAY_ENVIAR_MAX_MS));
                    await consumirFilaNotificacoesSessaoBackground(urlOfferItem, REGEX_NOTIF_TRANSFERENCIA);
                }

                const resumoStatus = enviadosPendentes > 0 && transferidosDireto === 0
                    ? fmtUtils('Envio concluído: {ok}/{tot} item(ns) ofertado(s) — pendente(s) de aceitação.', 'Send finished: {ok}/{tot} item(s) offered — pending acceptance.', { ok: enviados, tot: selecionados.length })
                    : fmtUtils('Envio concluído: {ok}/{tot} item(ns) ofertado(s).', 'Send finished: {ok}/{tot} item(s) offered.', { ok: enviados, tot: selecionados.length });
                statusBox.textContent = resumoStatus;
            } catch (err) {
                statusBox.textContent = fmtUtils('Erro no envio: {err}', 'Send error: {err}', { err: err.message });
                registrarLog(fmtUtils('Erro no envio: {err}', 'Send error: {err}', { err: err.message }));
            } finally {
                tradeEmExecucao = false;
                tradeCancelarSolicitado = false;
                definirControlesEmExecucao(false);
            }

            if (urlOfferItem) {
                await carregarItensOfferEmSegundoPlano();
                statusBox.textContent = enviadosPendentes > 0 && transferidosDireto === 0
                    ? fmtUtils('Envio concluído: {ok}/{tot} item(ns) ofertado(s) — pendente(s) de aceitação.', 'Send finished: {ok}/{tot} item(s) offered — pending acceptance.', { ok: enviados, tot: selecionados.length })
                    : fmtUtils('Envio concluído: {ok}/{tot} item(ns) ofertado(s).', 'Send finished: {ok}/{tot} item(s) offered.', { ok: enviados, tot: selecionados.length });
            }
        };

        async function executarAcaoRecebidosSelecionados(modo) {
            if (tradeEmExecucao) return;
            const selecionadosSnapshot = ofertasRecebidasCarregadas.filter(o => chavesRecebidasSelecionadas.has(o.key));
            if (!selecionadosSnapshot.length) {
                statusBox.textContent = tUtils('Marque os itens recebidos que deseja processar.', 'Select the received items you want to process.');
                return;
            }

            tradeEmExecucao = true;
            tradeCancelarSolicitado = false;
            definirControlesEmExecucao(true);

            let processados = 0;
            const removidosPorDescricao = new Map();
            const aceitosPorRemetente = new Map();

            try {
                registrarLog(fmtUtils('Processando {n} item(ns) selecionado(s) [{modo}] em segundo plano...', 'Processing {n} selected item(s) [{modo}] in background...', { n: selecionadosSnapshot.length, modo }));

                for (let i = 0; i < selecionadosSnapshot.length; i++) {
                    if (tradeCancelarSolicitado) {
                        registrarLog(tUtils('Operação de recebidos interrompida.', 'Received operation stopped.'));
                        break;
                    }
                    if (i > 0) {
                        await sleep(randomDelay(DELAY_RECEBER_MIN_MS, DELAY_RECEBER_MAX_MS));
                        if (tradeCancelarSolicitado) {
                            registrarLog(tUtils('Operação de recebidos interrompida.', 'Received operation stopped.'));
                            break;
                        }
                    }

                    const alvoSnapshot = selecionadosSnapshot[i];
                    statusBox.textContent = fmtUtils('Processando {cur}/{tot} em segundo plano...', 'Processing {cur}/{tot} in background...', { cur: i + 1, tot: selecionadosSnapshot.length });

                    const htmlAtual = await buscarPaginaBackground(urlItemsOffered, { usarDelay: false });
                    const docAtual = parseHTML(htmlAtual);
                    const ofertasAtuais = extrairOfertasRecebidasDoDocumento(docAtual);

                    const ofertaAlvo = resolverOfertaSnapshot(alvoSnapshot, ofertasAtuais, removidosPorDescricao);

                    if (!ofertaAlvo) {
                        registrarLog(fmtUtils('Oferta não encontrada na lista atual ({desc}).', 'Offer not found in current list ({desc}).', { desc: alvoSnapshot.descricao }));
                        chavesRecebidasSelecionadas.delete(alvoSnapshot.key);
                        continue;
                    }

                    let campoNome = null;
                    let campoValor = null;

                    if (modo === 'accept') {
                        campoNome = ofertaAlvo.acceptName;
                        campoValor = ofertaAlvo.acceptValue;
                    } else if (modo === 'acceptPay') {
                        campoNome = ofertaAlvo.acceptPayName;
                        campoValor = ofertaAlvo.acceptPayValue;
                    } else if (modo === 'reject') {
                        campoNome = ofertaAlvo.rejectName;
                        campoValor = ofertaAlvo.rejectValue;
                    }

                    if (!campoNome) {
                        const rotuloModo = modo === 'acceptPay' ? tUtils('+ Pagar', '+ Pay') : modo;
                        registrarLog(fmtUtils('Ação "{modo}" indisponível para: {desc}', 'Action "{modo}" unavailable for: {desc}', { modo: rotuloModo, desc: ofertaAlvo.descricao }));
                        continue;
                    }

                    const botaoDoc = docAtual.querySelector(`[name="${campoNome}"]`) || docAtual.querySelector(`[id="${campoNome}"]`);
                    const form = (botaoDoc && botaoDoc.closest('form')) || docAtual.querySelector('form');

                    if (!form) {
                        registrarLog(fmtUtils('Formulário indisponível para: {desc}', 'Form unavailable for: {desc}', { desc: ofertaAlvo.descricao }));
                        continue;
                    }

                    const postNome = (botaoDoc && botaoDoc.getAttribute('name')) || campoNome;
                    const body = coletarDadosFormulario(docAtual, form);
                    body.set(postNome, campoValor || '');

                    await sleep(randomDelay(DELAY_RECEBER_MIN_MS, DELAY_RECEBER_MAX_MS));
                    const actionUrl = resolverActionFormulario(form, urlItemsOffered);
                    const htmlResposta = await enviarFormularioBackground(actionUrl, body);
                    const docResposta = parseHTML(htmlResposta);
                    const ofertasDepois = extrairOfertasRecebidasDoDocumento(docResposta);

                    const erroExplicit = coletarErrosTextoDocumento(docResposta);
                    const textoResp = limparTexto(docResposta.body || docResposta);
                    const teveErroResp = Boolean(erroExplicit) ||
                        /não tem dinheiro suficiente|not enough money|não é possível|cannot|inventário cheio|inventory full/i.test(textoResp);

                    let ofertaSumiu = false;
                    if (ofertaAlvo.itemId) {
                        ofertaSumiu = !ofertasDepois.some(o => o.itemId === ofertaAlvo.itemId);
                    } else {
                        const qtdAntes = ofertasAtuais.filter(o => !o.itemId && o.descricao === ofertaAlvo.descricao).length;
                        const qtdDepois = ofertasDepois.filter(o => !o.itemId && o.descricao === ofertaAlvo.descricao).length;
                        ofertaSumiu = qtdDepois < qtdAntes;
                    }

                    const confirmouAcao = !teveErroResp && (ofertaSumiu || REGEX_NOTIF_TRADE_GERAL.test(textoResp));

                    if (!confirmouAcao) {
                        const detalhe = erroExplicit || tUtils('oferta permaneceu na lista sem confirmação', 'offer remained on list without confirmation');
                        registrarLog(fmtUtils('Falha ({modo}): {desc} ({det})', 'Failed ({modo}): {desc} ({det})', { modo, desc: ofertaAlvo.descricao, det: detalhe }));
                    } else {
                        processados++;
                        chavesRecebidasSelecionadas.delete(alvoSnapshot.key);
                        if (!ofertaAlvo.itemId) {
                            removidosPorDescricao.set(
                                alvoSnapshot.descricao,
                                (removidosPorDescricao.get(alvoSnapshot.descricao) || 0) + 1
                            );
                        }
                        if (modo === 'accept' || modo === 'acceptPay') {
                            const nomeRem = ofertaAlvo.remetente || '';
                            aceitosPorRemetente.set(nomeRem, (aceitosPorRemetente.get(nomeRem) || 0) + 1);
                        }
                        registrarLog(`OK (${modo}): ${ofertaAlvo.descricao}`);
                    }
                }

                const ehAceite = modo === 'accept' || modo === 'acceptPay';
                if (processados > 0 && ehAceite && aceitosPorRemetente.size > 0) {
                    salvarResumoAceitesSessao(Object.fromEntries(aceitosPorRemetente.entries()));
                }

                if (processados > 0 && !ehAceite) {
                    statusBox.textContent = tUtils('Limpando notificações de recebidos em segundo plano...', 'Clearing received notifications in background...');
                    await sleep(randomDelay(DELAY_RECEBER_MIN_MS, DELAY_RECEBER_MAX_MS));
                    await consumirFilaNotificacoesSessaoBackground(urlItemsOffered, REGEX_NOTIF_TRADE_GERAL);
                }

                statusBox.textContent = fmtUtils('Concluído: {ok}/{tot} item(ns) processado(s).', 'Done: {ok}/{tot} item(s) processed.', { ok: processados, tot: selecionadosSnapshot.length });
            } catch (err) {
                statusBox.textContent = fmtUtils('Erro ao processar recebidos: {err}', 'Error processing received: {err}', { err: err.message });
                registrarLog(fmtUtils('Erro ao processar recebidos: {err}', 'Error processing received: {err}', { err: err.message }));
            } finally {
                tradeEmExecucao = false;
                tradeCancelarSolicitado = false;
                definirControlesEmExecucao(false);
            }

            if (ehPaginaItemsOffered && processados > 0) {
                statusBox.textContent = fmtUtils('Concluído: {ok}/{tot} item(ns) processado(s). Atualizando página...', 'Done: {ok}/{tot} item(s) processed. Reloading page...', { ok: processados, tot: selecionadosSnapshot.length });
                window.location.reload();
                return;
            }

            await carregarRecebidosEmSegundoPlano();
            statusBox.textContent = fmtUtils('Concluído: {ok}/{tot} item(ns) processado(s).', 'Done: {ok}/{tot} item(s) processed.', { ok: processados, tot: selecionadosSnapshot.length });
        }

        async function executarRetirarOfertas(retirarTodas) {
            if (tradeEmExecucao) return;
            const selecionadosSnapshot = retirarTodas
                ? ofertasEnviadasCarregadas.slice()
                : ofertasEnviadasCarregadas.filter(o => chavesOfertadosSelecionadas.has(o.key));

            if (!selecionadosSnapshot.length) {
                statusBox.textContent = tUtils('Marque ao menos uma oferta para retirar.', 'Select at least one offer to withdraw.');
                return;
            }

            tradeEmExecucao = true;
            tradeCancelarSolicitado = false;
            definirControlesEmExecucao(true);

            let retiradas = 0;
            const removidosPorDescricao = new Map();

            try {
                const rotuloAcao = retirarTodas
                    ? tUtils('todas as ofertas', 'all offers')
                    : tUtils('ofertas selecionadas', 'selected offers');
                registrarLog(fmtUtils('Retirando {n} item(ns) [{rotulo}] em segundo plano...', 'Withdrawing {n} item(s) [{rotulo}] in background...', { n: selecionadosSnapshot.length, rotulo: rotuloAcao }));

                for (let i = 0; i < selecionadosSnapshot.length; i++) {
                    if (tradeCancelarSolicitado) {
                        registrarLog(tUtils('Retirada de ofertas interrompida.', 'Offer withdrawal stopped.'));
                        break;
                    }
                    if (i > 0) {
                        await sleep(randomDelay(DELAY_RECEBER_MIN_MS, DELAY_RECEBER_MAX_MS));
                        if (tradeCancelarSolicitado) {
                            registrarLog(tUtils('Retirada de ofertas interrompida.', 'Offer withdrawal stopped.'));
                            break;
                        }
                    }

                    const alvoSnapshot = selecionadosSnapshot[i];
                    statusBox.textContent = fmtUtils('Retirando {cur}/{tot} em segundo plano...', 'Withdrawing {cur}/{tot} in background...', { cur: i + 1, tot: selecionadosSnapshot.length });

                    const htmlAtual = await buscarPaginaBackground(urlItemsOffered, { usarDelay: false });
                    const docAtual = parseHTML(htmlAtual);
                    const ofertasAtuais = extrairOfertasEnviadasDoDocumento(docAtual);
                    const ofertaAlvo = resolverOfertaSnapshot(alvoSnapshot, ofertasAtuais, removidosPorDescricao);

                    if (!ofertaAlvo) {
                        registrarLog(fmtUtils('Oferta não encontrada na lista atual ({desc}).', 'Offer not found in current list ({desc}).', { desc: alvoSnapshot.descricao }));
                        chavesOfertadosSelecionadas.delete(alvoSnapshot.key);
                        continue;
                    }

                    const botaoDoc = docAtual.querySelector(`[name="${ofertaAlvo.withdrawName}"]`) ||
                        docAtual.querySelector(`[id="${ofertaAlvo.withdrawName}"]`);
                    const form = (botaoDoc && botaoDoc.closest('form')) || docAtual.querySelector('form');

                    if (!form) {
                        registrarLog(fmtUtils('Formulário indisponível para retirar: {desc}', 'Form unavailable to withdraw: {desc}', { desc: ofertaAlvo.descricao }));
                        continue;
                    }

                    const postNome = (botaoDoc && botaoDoc.getAttribute('name')) || ofertaAlvo.withdrawName;
                    const body = coletarDadosFormulario(docAtual, form);
                    body.set(postNome, ofertaAlvo.withdrawValue || 'Retirar a oferta deste item');

                    await sleep(randomDelay(DELAY_RECEBER_MIN_MS, DELAY_RECEBER_MAX_MS));
                    const actionUrl = resolverActionFormulario(form, urlItemsOffered);
                    const htmlResposta = await enviarFormularioBackground(actionUrl, body);
                    const docResposta = parseHTML(htmlResposta);
                    const ofertasDepois = extrairOfertasEnviadasDoDocumento(docResposta);

                    const erroExplicit = coletarErrosTextoDocumento(docResposta);
                    const textoResp = limparTexto(docResposta.body || docResposta);
                    const teveErroResp = !REGEX_NOTIF_RETIRADA_BARRA.test(textoResp) && (
                        Boolean(erroExplicit) ||
                        /não é possível|cannot|não tem dinheiro suficiente|not enough money/i.test(textoResp)
                    );

                    let ofertaSumiu = false;
                    if (ofertaAlvo.itemId) {
                        ofertaSumiu = !ofertasDepois.some(o => o.itemId === ofertaAlvo.itemId);
                    } else {
                        const qtdAntes = ofertasAtuais.filter(o => !o.itemId && o.descricao === ofertaAlvo.descricao).length;
                        const qtdDepois = ofertasDepois.filter(o => !o.itemId && o.descricao === ofertaAlvo.descricao).length;
                        ofertaSumiu = qtdDepois < qtdAntes;
                    }

                    const confirmou = !teveErroResp && (ofertaSumiu || REGEX_NOTIF_RETIRADA_BARRA.test(textoResp));
                    if (!confirmou) {
                        const detalhe = erroExplicit || tUtils('oferta permaneceu na lista sem confirmação', 'offer remained on list without confirmation');
                        registrarLog(fmtUtils('Falha ao retirar ({cur}/{tot}): {desc} ({det})', 'Failed to withdraw ({cur}/{tot}): {desc} ({det})', { cur: i + 1, tot: selecionadosSnapshot.length, desc: ofertaAlvo.descricao, det: detalhe }));
                    } else {
                        retiradas++;
                        chavesOfertadosSelecionadas.delete(alvoSnapshot.key);
                        if (!ofertaAlvo.itemId) {
                            removidosPorDescricao.set(
                                alvoSnapshot.descricao,
                                (removidosPorDescricao.get(alvoSnapshot.descricao) || 0) + 1
                            );
                        }
                        registrarLog(fmtUtils('Retirada OK ({cur}/{tot}): {desc}', 'Withdraw OK ({cur}/{tot}): {desc}', { cur: i + 1, tot: selecionadosSnapshot.length, desc: ofertaAlvo.descricao }));
                    }
                }

                statusBox.textContent = fmtUtils('Retirada concluída: {ok}/{tot} oferta(s) retirada(s).', 'Withdrawal done: {ok}/{tot} offer(s) withdrawn.', { ok: retiradas, tot: selecionadosSnapshot.length });
            } catch (err) {
                statusBox.textContent = fmtUtils('Erro ao retirar ofertas: {err}', 'Error withdrawing offers: {err}', { err: err.message });
                registrarLog(fmtUtils('Erro ao retirar ofertas: {err}', 'Error withdrawing offers: {err}', { err: err.message }));
            } finally {
                tradeEmExecucao = false;
                tradeCancelarSolicitado = false;
                definirControlesEmExecucao(false);
            }

            if (ehPaginaItemsOffered && retiradas > 0) {
                statusBox.textContent = fmtUtils('Retirada concluída: {ok}/{tot} oferta(s) retirada(s). Atualizando página...', 'Withdrawal done: {ok}/{tot} offer(s) withdrawn. Reloading page...', { ok: retiradas, tot: selecionadosSnapshot.length });
                window.location.reload();
                return;
            }

            await carregarRecebidosEmSegundoPlano();
        }

        btnAceitarSel.onclick = () => executarAcaoRecebidosSelecionados('accept');
        btnAceitarPagarSel.onclick = () => executarAcaoRecebidosSelecionados('acceptPay');
        btnRejeitarSel.onclick = () => executarAcaoRecebidosSelecionados('reject');
        btnRetirarSel.onclick = () => executarRetirarOfertas(false);
        btnRetirarTodas.onclick = () => executarRetirarOfertas(true);
        filtroEnviarInput.oninput = () => renderizarListaOffer();

        tabEnviar.onclick = () => {
            if (tradeEmExecucao) {
                statusBox.textContent = tUtils('Aguarde a operação atual terminar antes de trocar de aba.', 'Wait for current operation to finish before switching tabs.');
                return;
            }
            aplicarEstiloAbas('enviar');
            carregarItensOfferEmSegundoPlano();
        };

        tabReceber.onclick = () => {
            if (tradeEmExecucao) {
                statusBox.textContent = tUtils('Aguarde a operação atual terminar antes de trocar de aba.', 'Wait for current operation to finish before switching tabs.');
                return;
            }
            aplicarEstiloAbas('receber');
            carregarRecebidosEmSegundoPlano();
        };

        corpo.appendChild(statusBox);
        corpo.appendChild(tabsRow);
        corpo.appendChild(secEnviar);
        corpo.appendChild(secReceber);
        corpo.appendChild(secRetirarOfertas);
        corpo.appendChild(logArea);
        corpo.appendChild(rodapeAssinatura);

        painel.appendChild(cabecalho);
        painel.appendChild(corpo);
        alvoMontagem.appendChild(painel);

        if (ehPaginaItemsOffered) {
            aplicarEstiloAbas('receber');
            atualizarOfertasEnviadasDoDoc(document);
            carregarRecebidosEmSegundoPlano();
        } else {
            aplicarEstiloAbas('enviar');
            carregarItensOfferEmSegundoPlano();
        }

        return true;
    }

    function iniciarSegundoPlano() {
        iniciarObservadorNotificacoesTransferencia();
    }

    function desmontar() {
        if (tradeEmExecucao) {
            tradeCancelarSolicitado = true;
        }
        tradeEmExecucao = false;
        const painel = document.getElementById('char-itens-trade-painel');
        if (painel && painel.parentNode) {
            painel.parentNode.removeChild(painel);
        }
        instanciaAtiva = null;
    }

    function montar(opcoes = {}) {
        desmontar();
        onFecharCallback = typeof opcoes.onFechar === 'function' ? opcoes.onFechar : null;

        const alvoMontagem = document.body || document.documentElement;
        if (!alvoMontagem) return null;

        iniciarObservadorNotificacoesTransferencia();
        criarPainelCharItensTrade(alvoMontagem);

        const controlador = {
            desmontar() {
                desmontar();
            }
        };

        instanciaAtiva = controlador;
        return controlador;
    }

    return {
        id: 'char-itens-trade',
        get nome() {
            return tUtils('Char - Itens trade', 'Char - Item trade');
        },
        get descricao() {
            return tUtils(
                'Envia itens em lote, gerencia ofertas recebidas e retira ofertas enviadas.',
                'Batch-sends items, manages received offers, and withdraws sent offers.'
            );
        },
        corDestaque: '#f472b6',
        iniciarSegundoPlano,
        montar,
        desmontar
    };
}
