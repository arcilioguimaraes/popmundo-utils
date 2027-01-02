import { tUtils, fmtUtils, localeUtils } from '../core/i18n.js';
import { criarBadgeIconeModulo } from '../core/window.js';
import { fetchComFilaGlobal } from '../core/request-queue.js';

// =========================================================================
// MÓDULO ISOLADO 10: Char - Coletor de autógrafos (integralmente isolado)
// =========================================================================
export function criarModuloCharColetorAutografos() {
    'use strict';

    const DEFAULT_MINUTE_DELAY = 5;
    const FETCH_DELAY_MIN_MS = 1350;
    const FETCH_DELAY_MAX_MS = 1600;
    const KEY_BLOCKED_CHARS = 'chars-block-itens';
    const KEY_SESSION_RESUMO_AUTOGRAFOS = 'pm_autografos_resumo_sessao_v1';
    const KEY_CONQUISTAS_CELEBRADAS_PREFIX = 'pm_autografos_conquistas_v1:';
    const KEY_CONFIG_AUTOGRAFOS = 'pm_autografos_cfg_v1';

    const MARCOS_CONQUISTA_AUTOGRAFOS = [
        {
            meta: 1,
            get titulo() { return tUtils('Coletei meu primeiro autógrafo', 'Collected my first autograph'); },
            corTopo: '#c8955c',
            corBase: '#8c5828',
            corBorda: '#d97706'
        },
        {
            meta: 100,
            get titulo() { return tUtils('Coletei 100 autógrafos', 'Collected 100 autographs'); },
            corTopo: '#c4c7ce',
            corBase: '#6b7280',
            corBorda: '#9ca3af'
        },
        {
            meta: 500,
            get titulo() { return tUtils('Coletei 500 autógrafos', 'Collected 500 autographs'); },
            corTopo: '#f5e185',
            corBase: '#b58927',
            corBorda: '#eab308'
        },
        {
            meta: 1000,
            get titulo() { return tUtils('Coletei 1000 autógrafos', 'Collected 1000 autographs'); },
            corTopo: '#63c963',
            corBase: '#2d8a2d',
            corBorda: '#22c55e'
        },
        {
            meta: 2000,
            get titulo() { return tUtils('Coletei 2000 autógrafos', 'Collected 2000 autographs'); },
            corTopo: '#4b5563',
            corBase: '#111827',
            corBorda: '#94a3b8'
        }
    ];

    let instanciaAtiva = null;
    let onFecharCallback = null;
    let continuaColeta = false;
    let autografosColetadosSessao = 0;
    let autografosTotaisPersonagem = null;
    let totalLivrosDetectados = 0;
    let bookIndex = 0;
    let lastCycleIds = [];
    let firstBookId = 0;
    let firstBookTimestamp = null;
    let charIdCache = '';
    let timerLivrosCooldownId = null;

    let ultimoFetchFimMs = 0;
    let filaFetchPromise = Promise.resolve();

    const registroLivros = new Map();

    const CONFIG_AUTOGRAFOS_PADRAO = {
        metaSessao: 0,
        pararAoDesbloquearConquista: false,
        tgEnabled: false,
        tgBotToken: '',
        tgChatId: '',
        tgNotifyConquistas: true,
        tgNotifyMetaOuParada: true
    };

    function lerConfigAutografos() {
        let raw = null;
        try {
            if (typeof GM_getValue === 'function') {
                const gmVal = GM_getValue(KEY_CONFIG_AUTOGRAFOS, null);
                if (gmVal && typeof gmVal === 'object') raw = gmVal;
                else if (typeof gmVal === 'string') raw = JSON.parse(gmVal);
            }
        } catch (_) {}
        if (!raw) {
            try {
                const lsVal = localStorage.getItem(KEY_CONFIG_AUTOGRAFOS);
                if (lsVal) raw = JSON.parse(lsVal);
            } catch (_) {}
        }
        const src = raw && typeof raw === 'object' ? raw : {};
        const metaNum = parseInt(src.metaSessao, 10);
        return {
            metaSessao: Number.isFinite(metaNum) && metaNum > 0 ? metaNum : 0,
            pararAoDesbloquearConquista: Boolean(src.pararAoDesbloquearConquista),
            tgEnabled: Boolean(src.tgEnabled),
            tgBotToken: String(src.tgBotToken || '').trim(),
            tgChatId: String(src.tgChatId || '').trim(),
            tgNotifyConquistas: src.tgNotifyConquistas !== false,
            tgNotifyMetaOuParada: src.tgNotifyMetaOuParada !== false
        };
    }

    function salvarConfigAutografos(parcial) {
        const atual = lerConfigAutografos();
        const merged = { ...atual, ...(parcial && typeof parcial === 'object' ? parcial : {}) };
        try {
            if (typeof GM_setValue === 'function') {
                GM_setValue(KEY_CONFIG_AUTOGRAFOS, merged);
            }
        } catch (_) {}
        try {
            localStorage.setItem(KEY_CONFIG_AUTOGRAFOS, JSON.stringify(merged));
        } catch (_) {}
        return lerConfigAutografos();
    }

    function escaparHtmlLocal(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function enviarMensagemTelegramAutografos(botToken, chatId, textoHtml) {
        const token = String(botToken || '').trim();
        const chat = String(chatId || '').trim();
        if (!token || !chat) {
            return Promise.reject(new Error(tUtils('Preencha Bot Token e Chat ID.', 'Fill in Bot Token and Chat ID.')));
        }
        const url = `https://api.telegram.org/bot${encodeURIComponent(token)}/sendMessage`;
        const formParams = new URLSearchParams();
        formParams.set('chat_id', chat);
        formParams.set('text', String(textoHtml || ''));
        formParams.set('parse_mode', 'HTML');
        formParams.set('disable_web_page_preview', 'true');
        const payload = formParams.toString();

        if (typeof GM_xmlhttpRequest === 'function') {
            return new Promise((resolve, reject) => {
                GM_xmlhttpRequest({
                    method: 'POST',
                    url,
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
                    data: payload,
                    timeout: 12000,
                    onload: (res) => {
                        try {
                            const data = JSON.parse(res.responseText || '{}');
                            if (res.status >= 200 && res.status < 300 && data?.ok !== false) {
                                resolve(data);
                            } else {
                                reject(new Error(data?.description || `HTTP ${res.status}`));
                            }
                        } catch (_) {
                            if (res.status >= 200 && res.status < 300) resolve({});
                            else reject(new Error(`HTTP ${res.status}`));
                        }
                    },
                    onerror: () => reject(new Error(tUtils('Falha de conexão com Telegram.', 'Telegram connection failed.'))),
                    ontimeout: () => reject(new Error(tUtils('Tempo esgotado no Telegram.', 'Telegram request timed out.')))
                });
            });
        }

        return fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
            body: payload
        }).then(async res => {
            const data = await res.json().catch(() => ({}));
            if (!res.ok || data?.ok === false) throw new Error(data?.description || `HTTP ${res.status}`);
            return data;
        });
    }

    function obterNomePersonagemAtual() {
        const ddl = document.querySelector('#ctl00_cphTopColumn_ctl00_ddlCharacters, select[id$="_ucCharacterBar_ddlCurrentCharacter"], select[id*="ddlCharacter" i]');
        if (ddl && ddl.options && ddl.selectedIndex >= 0) {
            const txt = String(ddl.options[ddl.selectedIndex]?.textContent || '').trim();
            if (txt) return txt.replace(/\s*\(\d+\s+(?:new|unread).*$/i, '').trim();
        }
        const h1 = document.querySelector('#ppm-content h1, #ctl00_cphLeftColumn h1');
        if (h1) return limparTexto(h1);
        return tUtils('Personagem', 'Character');
    }

    async function notificarTelegramAutografosSeAtivo(tipo, textoHtml) {
        const cfg = lerConfigAutografos();
        if (!cfg.tgEnabled || !cfg.tgBotToken || !cfg.tgChatId) return false;
        if (tipo === 'conquista' && !cfg.tgNotifyConquistas) return false;
        if (tipo === 'meta_parada' && !cfg.tgNotifyMetaOuParada) return false;

        try {
            await enviarMensagemTelegramAutografos(cfg.tgBotToken, cfg.tgChatId, textoHtml);
            registrarLog(tUtils('Notificação enviada para o Telegram.', 'Notification sent to Telegram.'));
            return true;
        } catch (err) {
            registrarLog(fmtUtils('Falha ao enviar Telegram: {msg}', 'Telegram send failed: {msg}', { msg: err?.message || err }));
            return false;
        }
    }

    function sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    function randomDelay(minMs, maxMs) {
        return Math.floor(Math.random() * (maxMs - minMs + 1)) + minMs;
    }

    function limparTexto(el) {
        if (!el) return '';
        if (typeof el === 'string') return el.replace(/\s+/g, ' ').trim();
        const raw = typeof el.textContent === 'string'
            ? el.textContent
            : (typeof el.innerText === 'string' ? el.innerText : '');
        return raw.replace(/\s+/g, ' ').trim();
    }

    function parseHTML(html) {
        return new DOMParser().parseFromString(html || '', 'text/html');
    }

    function formatarHora(ms) {
        if (!ms) return '—';
        return new Date(ms).toLocaleTimeString(localeUtils(), {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
        });
    }

    function coletarDadosFormulario(doc, form) {
        const body = new URLSearchParams();
        if (!form) return body;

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
            '__PREVIOUSPAGE',
            '__EVENTTARGET',
            '__EVENTARGUMENT'
        ];
        camposOcultos.forEach(nome => {
            const el = doc.querySelector(`input[name="${nome}"]`);
            if (el) {
                body.set(nome, el.value || '');
            }
        });

        return body;
    }

    function resolverActionUrl(form, fallbackUrl) {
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
        const isLogin = /\/Default\.aspx(?:$|[?#])/i.test(finalUrl) ||
            (typeof html === 'string' && /id=["'][^"']*btnLogin["']|name=["'][^"']*btnLogin["']/i.test(html));
        if (isLogin) {
            const err = new Error('Sessão do Popmundo expirada. Faça login novamente.');
            err.sessaoExpirada = true;
            throw err;
        }
    }

    function executarNaFilaFetch(tarefaFn) {
        const proxima = filaFetchPromise.then(tarefaFn, tarefaFn);
        filaFetchPromise = proxima.catch(() => {});
        return proxima;
    }

    function fetchPopmundo(url, opcoes = {}) {
        const exigirColetaAtiva = opcoes.exigirColetaAtiva !== false;

        return executarNaFilaFetch(async () => {
            if (exigirColetaAtiva && !continuaColeta) {
                throw new Error(tUtils('Coleta interrompida.', 'Collection stopped.'));
            }

            if (ultimoFetchFimMs > 0) {
                const intervaloAlvo = randomDelay(FETCH_DELAY_MIN_MS, FETCH_DELAY_MAX_MS);
                const decorrido = Date.now() - ultimoFetchFimMs;
                const restante = intervaloAlvo - decorrido;
                if (restante > 0) {
                    await sleep(restante);
                }
            }

            if (exigirColetaAtiva && !continuaColeta) {
                throw new Error(tUtils('Coleta interrompida.', 'Collection stopped.'));
            }

            const fetchInit = {
                method: opcoes.method || 'GET',
                credentials: 'include'
            };

            if (opcoes.json !== undefined) {
                fetchInit.headers = {
                    'Content-Type': 'application/json; charset=utf-8',
                    'Accept': 'application/json, text/javascript, */*; q=0.01'
                };
                fetchInit.body = JSON.stringify(opcoes.json);
            } else if (opcoes.body !== undefined) {
                fetchInit.headers = {
                    'Content-Type': 'application/x-www-form-urlencoded'
                };
                fetchInit.body = opcoes.body instanceof URLSearchParams
                    ? opcoes.body.toString()
                    : String(opcoes.body);
            }

            let resp;
            try {
                resp = await fetchComFilaGlobal(url, fetchInit, { minGapMs: 850, retryOnRateLimit: fetchInit.method === 'GET' });
                const html = await resp.text();
                ultimoFetchFimMs = Date.now();

                if (resp.status === 429 || resp.status === 503) {
                    throw new Error(fmtUtils('Servidor limitou requisições (HTTP {status}). Pausado com segurança.', 'Server rate-limited requests (HTTP {status}). Paused safely.', { status: resp.status }));
                }
                if (!resp.ok) {
                    throw new Error(fmtUtils('Erro HTTP {status} ao acessar {url}', 'HTTP error {status} accessing {url}', { status: resp.status, url }));
                }
                verificarSessaoAtiva(resp, html);
                return {
                    url: resp.url || url,
                    html,
                    jsonText: opcoes.json !== undefined ? html : null,
                    doc: opcoes.json !== undefined ? null : parseHTML(html)
                };
            } catch (err) {
                ultimoFetchFimMs = Date.now();
                throw err;
            }
        });
    }

    function obterEntradaLivro(bookId) {
        const idStr = String(bookId);
        if (!registroLivros.has(idStr)) {
            registroLivros.set(idStr, {
                id: idStr,
                primeiroUsoMs: null,
                primeiroUsoStr: '—',
                ultimoUsoMs: null,
                cooldownMin: null,
                disponivelEmMs: 0,
                totalUsos: 0
            });
        }
        return registroLivros.get(idStr);
    }

    function registrarUsoLivro(bookId, timestampMs) {
        const atual = obterEntradaLivro(bookId);

        if (!atual.primeiroUsoMs) {
            atual.primeiroUsoMs = timestampMs;
            atual.primeiroUsoStr = formatarHora(timestampMs);
        }

        const cdEfetivo = typeof atual.cooldownMin === 'number' ? atual.cooldownMin : DEFAULT_MINUTE_DELAY;
        atual.ultimoUsoMs = timestampMs;
        atual.disponivelEmMs = timestampMs + cdEfetivo * 60000;
        atual.totalUsos += 1;

        registroLivros.set(atual.id, atual);
        renderizarLogLivros();
    }

    function registrarBloqueioCooldownLivro(bookId, minutosReportados, agoraMs = Date.now()) {
        if (typeof minutosReportados !== 'number' || isNaN(minutosReportados) || minutosReportados <= 0) return;
        const atual = obterEntradaLivro(bookId);
        if (typeof atual.cooldownMin !== 'number' || minutosReportados > atual.cooldownMin) {
            atual.cooldownMin = minutosReportados;
        }
        atual.disponivelEmMs = agoraMs + minutosReportados * 60000;
        registroLivros.set(atual.id, atual);
        renderizarLogLivros();
        return minutosReportados;
    }

    function livroEstaDisponivel(bookId, agoraMs = Date.now()) {
        const atual = registroLivros.get(String(bookId));
        if (!atual || !atual.disponivelEmMs) return true;
        return agoraMs >= atual.disponivelEmMs;
    }

    function obterMenorEsperaMs(bookIds, agoraMs = Date.now()) {
        let menorMs = null;
        for (const id of bookIds) {
            const atual = registroLivros.get(String(id));
            if (atual && atual.disponivelEmMs > agoraMs) {
                const diff = atual.disponivelEmMs - agoraMs;
                if (menorMs === null || diff < menorMs) {
                    menorMs = diff;
                }
            }
        }
        return menorMs || 0;
    }

    function formatarTempoRestanteMmSs(restMs) {
        const totalSeg = Math.max(0, Math.ceil(restMs / 1000));
        const m = Math.floor(totalSeg / 60);
        const s = totalSeg % 60;
        return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }

    function renderizarLogLivros() {
        const container = document.getElementById('char-autografos-log-livros');
        if (!container) return;

        const tituloLivros = document.getElementById('char-autografos-livros-titulo');
        const agoraMs = Date.now();

        if (registroLivros.size === 0) {
            if (tituloLivros) {
                tituloLivros.textContent = tUtils('Livros (ID, status e cooldown)', 'Books (ID, status & cooldown)');
            }
            container.textContent = tUtils('Nenhum livro utilizado ainda.', 'No books used yet.');
            return;
        }

        let prontos = 0;
        const linhas = Array.from(registroLivros.values()).map(item => {
            const cdTexto = typeof item.cooldownMin === 'number' ? `${item.cooldownMin}m` : tUtils('sondando', 'detecting');
            const emEspera = item.disponivelEmMs > agoraMs;
            if (!emEspera) prontos++;
            const statusLivro = emEspera
                ? fmtUtils('CD {t}', 'CD {t}', { t: formatarTempoRestanteMmSs(item.disponivelEmMs - agoraMs) })
                : tUtils('Pronto', 'Ready');
            return fmtUtils(
                'ID {id} [{status}] | 1º: {uso} | Base: {cd} | Usos: {usos}',
                'ID {id} [{status}] | 1st: {uso} | Base: {cd} | Uses: {usos}',
                { id: item.id, status: statusLivro, uso: item.primeiroUsoStr, cd: cdTexto, usos: item.totalUsos }
            );
        });

        if (tituloLivros) {
            tituloLivros.textContent = fmtUtils(
                'Livros ({p}/{tot} prontos)',
                'Books ({p}/{tot} ready)',
                { p: prontos, tot: registroLivros.size }
            );
        }

        container.textContent = linhas.join('\n');
        container.scrollTop = container.scrollHeight;
    }

    function atualizarBotaoBloqueadosUI() {
        const btn = document.getElementById('char-autografos-btn-limpar-bloqueados');
        if (!btn) return;
        const totalBloq = obterCharsBloqueados().length;
        btn.textContent = fmtUtils(
            'Limpar chars bloqueados ({n})',
            'Clear blocked chars ({n})',
            { n: totalBloq }
        );
    }

    function obterCharsBloqueados() {
        try {
            const lista = JSON.parse(localStorage.getItem(KEY_BLOCKED_CHARS) || '[]');
            return Array.isArray(lista) ? lista.map(String) : [];
        } catch (e) {
            return [];
        }
    }

    function adicionarCharBloqueado(charId) {
        const idStr = String(charId);
        const lista = obterCharsBloqueados();
        if (!lista.includes(idStr)) {
            lista.push(idStr);
            localStorage.setItem(KEY_BLOCKED_CHARS, JSON.stringify(lista));
            atualizarBotaoBloqueadosUI();
            return true;
        }
        return false;
    }

    function bloquearPersonagemPorRelacionamento(person, motivo = tUtils('exige relacionamento para usar itens', 'requires relationship to use items')) {
        if (!person || !person.id) return;
        if (adicionarCharBloqueado(person.id)) {
            registrarLog(fmtUtils('ID {id} ({name}) bloqueado ({motivo}).', 'ID {id} ({name}) blocked ({motivo}).', { id: person.id, name: person.name, motivo }));
        } else {
            registrarLog(fmtUtils('{name} já está na lista de bloqueados ({motivo}).', '{name} is already on the blocked list ({motivo}).', { name: person.name, motivo }));
        }
    }

    function atualizarProgressoConquistasUI() {
        const labelEl = document.getElementById('char-autografos-progresso-label');
        const faltaEl = document.getElementById('char-autografos-progresso-falta');
        const fillEl = document.getElementById('char-autografos-progresso-fill');
        const badgesWrap = document.getElementById('char-autografos-marcos-badges');
        if (!labelEl || !faltaEl || !fillEl || !badgesWrap) return;

        const celebradas = lerConquistasCelebradas();
        const totalConhecido = typeof autografosTotaisPersonagem === 'number' && !isNaN(autografosTotaisPersonagem)
            ? autografosTotaisPersonagem
            : null;

        let proximoMarco = null;
        if (totalConhecido !== null) {
            proximoMarco = MARCOS_CONQUISTA_AUTOGRAFOS.find(m => totalConhecido < m.meta) || null;
        } else {
            proximoMarco = MARCOS_CONQUISTA_AUTOGRAFOS.find(m => !celebradas.includes(m.meta)) || null;
        }

        if (totalConhecido !== null) {
            if (proximoMarco) {
                const anteriorIdx = MARCOS_CONQUISTA_AUTOGRAFOS.indexOf(proximoMarco) - 1;
                const baseAnterior = anteriorIdx >= 0 ? MARCOS_CONQUISTA_AUTOGRAFOS[anteriorIdx].meta : 0;
                const spanTotal = Math.max(1, proximoMarco.meta - baseAnterior);
                const progAtual = Math.max(0, totalConhecido - baseAnterior);
                const pct = Math.min(100, Math.max(0, Math.round((progAtual / spanTotal) * 100)));
                const faltam = Math.max(0, proximoMarco.meta - totalConhecido);

                labelEl.textContent = fmtUtils('Próximo marco: {m}', 'Next milestone: {m}', { m: proximoMarco.meta });
                faltaEl.textContent = fmtUtils('{tot} / {m} (faltam {f})', '{tot} / {m} ({f} left)', {
                    tot: totalConhecido,
                    m: proximoMarco.meta,
                    f: faltam
                });
                fillEl.style.width = `${pct}%`;
            } else {
                labelEl.textContent = tUtils('Todos os marcos (até 2000) concluídos!', 'All milestones (up to 2000) reached!');
                faltaEl.textContent = `${totalConhecido} ✓`;
                fillEl.style.width = '100%';
            }
        } else {
            const pendentes = MARCOS_CONQUISTA_AUTOGRAFOS.filter(m => !celebradas.includes(m.meta));
            if (pendentes.length === 0) {
                labelEl.textContent = tUtils('Todos os marcos registrados!', 'All milestones recorded!');
                faltaEl.textContent = '2000 ✓';
                fillEl.style.width = '100%';
            } else {
                labelEl.textContent = fmtUtils('Próximo marco: {m}', 'Next milestone: {m}', { m: pendentes[0].meta });
                faltaEl.textContent = tUtils('Total VIP indisponível', 'VIP stats unavailable');
                fillEl.style.width = `${Math.round(((MARCOS_CONQUISTA_AUTOGRAFOS.length - pendentes.length) / MARCOS_CONQUISTA_AUTOGRAFOS.length) * 100)}%`;
            }
        }

        badgesWrap.innerHTML = '';
        MARCOS_CONQUISTA_AUTOGRAFOS.forEach(marco => {
            const atingido = (totalConhecido !== null && totalConhecido >= marco.meta) || celebradas.includes(marco.meta);
            const badge = document.createElement('span');
            badge.textContent = atingido ? `${marco.meta}✓` : String(marco.meta);
            badge.title = marco.titulo;
            badge.style.cssText = [
                'padding:2px 6px',
                'border-radius:999px',
                'font-size:10px',
                'font-weight:700',
                'border:1px solid ' + (atingido ? marco.corBorda : '#394157'),
                'background:' + (atingido ? marco.corBase : '#181b22'),
                'color:' + (atingido ? '#ffffff' : '#94a3b8')
            ].join(';');
            badgesWrap.appendChild(badge);
        });
    }

    function atualizarContadorUI() {
        const elColetados = document.getElementById('char-autografos-contador');
        const elLivros = document.getElementById('char-autografos-livros');
        const elTotais = document.getElementById('char-autografos-totais');

        if (elColetados) {
            elColetados.textContent = String(autografosColetadosSessao);
        }
        if (elLivros) {
            elLivros.textContent = totalLivrosDetectados > 0 ? String(totalLivrosDetectados) : '—';
        }
        if (elTotais) {
            elTotais.textContent = typeof autografosTotaisPersonagem === 'number' && !isNaN(autografosTotaisPersonagem)
                ? String(autografosTotaisPersonagem)
                : '—';
        }
        atualizarProgressoConquistasUI();
    }

    function atualizarStatusUI(texto, corBorda) {
        const statusBox = document.getElementById('char-autografos-status');
        if (!statusBox) return;
        statusBox.textContent = texto;
        if (corBorda) {
            statusBox.style.borderLeftColor = corBorda;
        }
    }

    function registrarLog(msg) {
        const logArea = document.getElementById('char-autografos-log');
        if (!logArea) return;
        const hora = new Date().toLocaleTimeString(localeUtils(), { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        logArea.value += `[${hora}] ${msg}\n`;
        logArea.scrollTop = logArea.scrollHeight;
    }

    const PAGE_LOAD_TOKEN = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const REGEX_NOTIF_COLETOR_VERMELHA = /(?:este item foi usado muito recentemente|this item was used too recently)/i;
    const REGEX_NOTIF_COLETOR_VERDE = /(?:você pode assinar isso aqui pra mim,\s*por favor\??|could you sign this for me,\s*please\??|can you sign this for me,\s*please\??|essa foi de chamar a atenção!\s*você utilizou|that was quite an entrance!|você fez uma curta caminhada até|você pegou um táxi|você utilizou .* para ir até|para se encontrar com|to meet up with|you walked to|you took a .* to)/i;

    const SELETORES_CANDIDATOS_NOTIF_COLETOR = [
        '#ppm-notifications .notification',
        '#ppm-notifications [class*="notification"]',
        '#ppm-notifications div',
        '#ppm-notifications li',
        '#ppm-notifications p',
        '#notifications .notification',
        '#notifications [class*="notification"]',
        '#notifications div',
        '#notifications li',
        '#notifications p',
        '.notifications .notification',
        '.notifications li',
        '.notifications div',
        '.notifications p',
        '#ctl00_cphTopColumn_ctl00_divNotifications div',
        '#ctl00_cphTopColumn_ctl00_divNotifications p',
        '#ctl00_cphTopColumn_ctl00_pnlMessage',
        '#ctl00_cphTopColumn_pnlMessage',
        '.notification',
        '.notification-success',
        '.notification-info',
        '.notification-warning',
        '.notification-error',
        '.notificationSuccess',
        '.notificationError',
        '.notificationBox',
        'div[class*="notification"]',
        'div[class*="Notification"]'
    ].join(', ');

    const SELETORES_EXCLUSAO_NOTIF_COLETOR = [
        '#char-coletor-autografos-painel',
        '#popmundo-utils-janela-principal',
        '#char-coletor-autografos-conquistas-toasts',
        '.box',
        '.boxcontent',
        '#ppm-sidemenu',
        '#ppm-footer',
        '#checkedlist',
        'table'
    ].join(', ');

    function salvarResumoAutografosSessao(qtd) {
        try {
            sessionStorage.setItem(KEY_SESSION_RESUMO_AUTOGRAFOS, JSON.stringify({
                qtd: Math.max(0, parseInt(qtd, 10) || 0),
                sourcePageToken: PAGE_LOAD_TOKEN,
                expiresAt: Date.now() + 600000
            }));
        } catch (_) {
            // Ignora erro de sessionStorage
        }
    }

    function lerResumoAutografosSessao() {
        try {
            const raw = sessionStorage.getItem(KEY_SESSION_RESUMO_AUTOGRAFOS);
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            if (!parsed || !parsed.expiresAt || Date.now() > parsed.expiresAt) {
                sessionStorage.removeItem(KEY_SESSION_RESUMO_AUTOGRAFOS);
                return null;
            }
            return parsed;
        } catch (_) {
            return null;
        }
    }

    function limparResumoAutografosSessao() {
        try {
            sessionStorage.removeItem(KEY_SESSION_RESUMO_AUTOGRAFOS);
        } catch (_) {
            // Ignora erro de sessionStorage
        }
    }

    function ehNotificacaoColetor(texto) {
        return REGEX_NOTIF_COLETOR_VERMELHA.test(texto) || REGEX_NOTIF_COLETOR_VERDE.test(texto);
    }

    function ehElementoNotificacaoColetorValido(el) {
        if (!el || el.nodeType !== 1) return false;
        if (el.id === 'pm-autografo-resumo-topo') return false;
        if (el.dataset && el.dataset.pmAutografoCompactado === '1') return false;
        if (el.matches('#ppm-notifications, #notifications, .notifications, #ctl00_cphTopColumn_ctl00_divNotifications, #ppm-content')) {
            return false;
        }
        if (el.closest(SELETORES_EXCLUSAO_NOTIF_COLETOR)) return false;

        const texto = limparTexto(el);
        if (!texto || texto.length > 320) return false;
        return ehNotificacaoColetor(texto);
    }

    function coletarBarrasNotificacaoColetorDOM(rootDoc) {
        const doc = rootDoc || document;
        const raiz = doc.body || doc.documentElement;
        if (!raiz) return [];

        return Array.from(raiz.querySelectorAll(SELETORES_CANDIDATOS_NOTIF_COLETOR)).filter(el => {
            if (!ehElementoNotificacaoColetorValido(el)) return false;

            const temFilhoMaisEspecifico = Array.from(el.querySelectorAll('div, p, li, span')).some(child =>
                child !== el && ehNotificacaoColetor(limparTexto(child))
            );
            return !temFilhoMaisEspecifico;
        });
    }

    function criarOuAtualizarBarraResumoTopoDOM(doc, textoResumo) {
        const existente = doc.getElementById('pm-autografo-resumo-topo');
        if (existente) {
            existente.textContent = textoResumo;
            existente.style.setProperty('display', 'block', 'important');
            return existente;
        }

        const barra = doc.createElement('div');
        barra.id = 'pm-autografo-resumo-topo';
        barra.className = 'notification notificationSuccess notification-success';
        barra.dataset.pmAutografoCompactado = '1';
        barra.textContent = textoResumo;
        barra.style.cssText = [
            'display:block',
            'width:100%',
            'box-sizing:border-box',
            'background:linear-gradient(to bottom, #6bbf36 0%, #489d19 100%)',
            'background-color:#56ab26',
            'border:1px solid #3f8a16',
            'border-radius:4px',
            'color:#ffffff',
            'text-align:center',
            'padding:6px 10px',
            'margin:0 0 6px 0',
            'font-size:12px',
            'line-height:1.4',
            'font-family:Arial, Helvetica, sans-serif'
        ].join(';');

        const anchorNotif = doc.querySelector('#ppm-notifications, #notifications, .notifications, #ctl00_cphTopColumn_ctl00_divNotifications');
        if (anchorNotif && anchorNotif.parentNode && !anchorNotif.closest(SELETORES_EXCLUSAO_NOTIF_COLETOR)) {
            anchorNotif.parentNode.insertBefore(barra, anchorNotif);
            return barra;
        }

        const ppmContent = doc.querySelector('#ppm-content, #content, main');
        if (ppmContent) {
            const primeiroBloco = Array.from(ppmContent.children).find(ch =>
                ch.id !== 'pm-autografo-resumo-topo' &&
                ch.id !== 'char-coletor-autografos-painel' &&
                ch.id !== 'popmundo-utils-janela-principal'
            );
            if (primeiroBloco) {
                ppmContent.insertBefore(barra, primeiroBloco);
            } else {
                ppmContent.prepend(barra);
            }
            return barra;
        }

        return null;
    }

    function compactarNotificacoesAutografosDOM(rootDoc) {
        const doc = rootDoc || document;
        const resumo = lerResumoAutografosSessao();
        const raiz = doc.body || doc.documentElement;
        if (!raiz) return;

        const jaExisteResumo = Array.from(raiz.querySelectorAll('[data-pm-autografo-compactado="1"]'))
            .find(el => el.style.display !== 'none');

        if (!resumo && !jaExisteResumo) return;

        const barras = coletarBarrasNotificacaoColetorDOM(doc);
        const visiveis = barras.filter(el => el.style.display !== 'none');
        const qtd = resumo ? (parseInt(resumo.qtd, 10) || 0) : 0;
        const veioDeOutraPagina = Boolean(resumo && resumo.sourcePageToken && resumo.sourcePageToken !== PAGE_LOAD_TOKEN);

        if (jaExisteResumo) {
            if (qtd > 0 && veioDeOutraPagina) {
                jaExisteResumo.textContent = qtd === 1
                    ? tUtils('Você pegou 1 autógrafo com sucesso!', 'You successfully collected 1 autograph!')
                    : fmtUtils('Você pegou {n} autógrafos com sucesso!', 'You successfully collected {n} autographs!', { n: qtd });
            }
            visiveis.forEach(el => {
                el.style.setProperty('display', 'none', 'important');
            });
            if (veioDeOutraPagina && !continuaColeta) limparResumoAutografosSessao();
            return;
        }

        // Enquanto permanecer na mesma página onde a coleta iniciou, preserva o resumo para após atualizar a tela
        if (!veioDeOutraPagina) {
            visiveis.forEach(el => {
                el.style.setProperty('display', 'none', 'important');
            });
            return;
        }

        visiveis.forEach(el => {
            el.style.setProperty('display', 'none', 'important');
        });

        if (qtd <= 0) {
            if (!continuaColeta) limparResumoAutografosSessao();
            return;
        }

        const textoResumo = qtd === 1
            ? tUtils('Você pegou 1 autógrafo com sucesso!', 'You successfully collected 1 autograph!')
            : fmtUtils('Você pegou {n} autógrafos com sucesso!', 'You successfully collected {n} autographs!', { n: qtd });

        const barraCriada = criarOuAtualizarBarraResumoTopoDOM(doc, textoResumo);
        if (barraCriada && !continuaColeta) limparResumoAutografosSessao();
    }

    function iniciarObservadorNotificacoesAutografos() {
        const alvo = document.body || document.documentElement;
        if (!alvo || alvo.dataset.pmAutografoObserverAtivo === '1') return;
        alvo.dataset.pmAutografoObserverAtivo = '1';

        compactarNotificacoesAutografosDOM(document);

        let timerDebounce = null;
        const observer = new MutationObserver(() => {
            if (timerDebounce) clearTimeout(timerDebounce);
            timerDebounce = setTimeout(() => {
                compactarNotificacoesAutografosDOM(document);
            }, 60);
        });

        observer.observe(alvo, { childList: true, subtree: true });
    }

    function obterIdPersonagemAtualConfiavel(doc = document) {
        const root = doc || document;
        if (root && typeof root.querySelector === 'function') {
            const ddl = root.querySelector('#ctl00_cphTopColumn_ctl00_ddlCharacters, select[id$="_ucCharacterBar_ddlCurrentCharacter"], select[id*="ddlCharacter" i]');
            if (ddl && ddl.options && ddl.selectedIndex >= 0) {
                const val = String(ddl.options[ddl.selectedIndex]?.value || '').trim();
                if (val && val !== '0' && val !== '-1') {
                    charIdCache = val.replace(/[^a-zA-Z0-9_-]/g, '');
                    return charIdCache;
                }
            }

            const idHolder = limparTexto(root.querySelector('.idHolder'));
            if (/^\d+$/.test(idHolder)) {
                charIdCache = idHolder;
                return charIdCache;
            }
        }

        const path = String(window.location?.pathname || '');
        if (/^\/World\/Popmundo\.aspx\/Character$/i.test(path.replace(/\/+$/, '')) && root) {
            const links = Array.from(root.querySelectorAll('#ppm-sidemenu a[href*="/Character/"]'));
            for (const a of links) {
                const m = String(a.getAttribute('href') || '').match(/\/Character\/[^/]+\/(\d+)/i);
                if (m && m[1]) {
                    charIdCache = m[1];
                    return charIdCache;
                }
            }
        }

        return charIdCache || 'default';
    }

    function obterChaveConquistasChar() {
        return `${KEY_CONQUISTAS_CELEBRADAS_PREFIX}${obterIdPersonagemAtualConfiavel(document)}`;
    }

    function lerConquistasCelebradas() {
        try {
            const lista = JSON.parse(localStorage.getItem(obterChaveConquistasChar()) || '[]');
            return Array.isArray(lista) ? lista.map(Number) : [];
        } catch (_) {
            return [];
        }
    }

    function marcarConquistaCelebrada(meta) {
        const atuais = lerConquistasCelebradas();
        if (!atuais.includes(meta)) {
            atuais.push(meta);
            try {
                localStorage.setItem(obterChaveConquistasChar(), JSON.stringify(atuais));
            } catch (_) {
                // Ignora erro de localStorage
            }
        }
    }

    function criarSvgIconeConquista(marco) {
        const ns = 'http://www.w3.org/2000/svg';
        const svg = document.createElementNS(ns, 'svg');
        svg.setAttribute('viewBox', '0 0 36 42');
        svg.setAttribute('width', '36');
        svg.setAttribute('height', '42');
        svg.style.cssText = 'flex-shrink:0;filter:drop-shadow(0 2px 4px rgba(0,0,0,0.45));';

        const defs = document.createElementNS(ns, 'defs');
        const grad = document.createElementNS(ns, 'linearGradient');
        const gradId = `pm-grad-autografo-${marco.meta}`;
        grad.setAttribute('id', gradId);
        grad.setAttribute('x1', '0%');
        grad.setAttribute('y1', '0%');
        grad.setAttribute('x2', '0%');
        grad.setAttribute('y2', '100%');

        const stop1 = document.createElementNS(ns, 'stop');
        stop1.setAttribute('offset', '0%');
        stop1.setAttribute('stop-color', marco.corTopo);
        const stop2 = document.createElementNS(ns, 'stop');
        stop2.setAttribute('offset', '100%');
        stop2.setAttribute('stop-color', marco.corBase);
        grad.appendChild(stop1);
        grad.appendChild(stop2);
        defs.appendChild(grad);
        svg.appendChild(defs);

        const fundoBranco = document.createElementNS(ns, 'rect');
        fundoBranco.setAttribute('x', '2');
        fundoBranco.setAttribute('y', '4');
        fundoBranco.setAttribute('width', '32');
        fundoBranco.setAttribute('height', '36');
        fundoBranco.setAttribute('rx', '3');
        fundoBranco.setAttribute('fill', '#ffffff');
        svg.appendChild(fundoBranco);

        const corpoCaderno = document.createElementNS(ns, 'rect');
        corpoCaderno.setAttribute('x', '4');
        corpoCaderno.setAttribute('y', '6');
        corpoCaderno.setAttribute('width', '28');
        corpoCaderno.setAttribute('height', '32');
        corpoCaderno.setAttribute('rx', '2');
        corpoCaderno.setAttribute('fill', `url(#${gradId})`);
        svg.appendChild(corpoCaderno);

        [7.5, 12.2, 16.9, 21.6, 26.3].forEach(x => {
            const dente = document.createElementNS(ns, 'rect');
            dente.setAttribute('x', String(x));
            dente.setAttribute('y', '2.5');
            dente.setAttribute('width', '2.3');
            dente.setAttribute('height', '5.5');
            dente.setAttribute('rx', '1');
            dente.setAttribute('fill', '#ffffff');
            svg.appendChild(dente);
        });

        const estrela = document.createElementNS(ns, 'polygon');
        estrela.setAttribute('points', '18,13 20.4,18.3 26.2,18.9 21.8,22.7 23.1,28.3 18,25.3 12.9,28.3 14.2,22.7 9.8,18.9 15.6,18.3');
        estrela.setAttribute('fill', '#ffffff');
        svg.appendChild(estrela);

        return svg;
    }

    function exibirToastConquista(marco, totalAtual) {
        const alvo = document.body || document.documentElement;
        if (!alvo) return;

        let container = document.getElementById('char-autografos-conquistas-toasts');
        if (!container) {
            container = document.createElement('div');
            container.id = 'char-autografos-conquistas-toasts';
            container.style.cssText = [
                'position:fixed',
                'top:18px',
                'right:18px',
                'z-index:2147483647',
                'display:flex',
                'flex-direction:column',
                'gap:8px',
                'max-width:calc(100vw - 36px)'
            ].join(';');
            alvo.appendChild(container);
        }

        const card = document.createElement('div');
        card.style.cssText = [
            'display:flex',
            'align-items:center',
            'gap:11px',
            'min-width:270px',
            'max-width:340px',
            'background:#181b22',
            'color:#ffffff',
            `border:1px solid ${marco.corBorda}`,
            `border-left:4px solid ${marco.corBorda}`,
            'border-radius:10px',
            'padding:10px 12px',
            'font-family:"Segoe UI",Arial,sans-serif',
            'box-shadow:0 10px 26px rgba(0,0,0,0.6)',
            'box-sizing:border-box'
        ].join(';');

        const info = document.createElement('div');
        info.style.cssText = 'flex:1;min-width:0;';

        const tag = document.createElement('div');
        tag.textContent = tUtils('CONQUISTA DESBLOQUEADA!', 'ACHIEVEMENT UNLOCKED!');
        tag.style.cssText = `font-size:10px;font-weight:800;letter-spacing:0.4px;color:${marco.corBorda};margin-bottom:2px;`;

        const nomeConq = document.createElement('div');
        nomeConq.textContent = marco.titulo;
        nomeConq.style.cssText = 'font-size:13px;font-weight:700;color:#ffffff;line-height:1.25;';

        const sub = document.createElement('div');
        sub.textContent = typeof totalAtual === 'number'
            ? fmtUtils('Total atingido: {n} autógrafo(s)', 'Total reached: {n} autograph(s)', { n: totalAtual })
            : fmtUtils('Meta atingida: {n} autógrafo(s)', 'Milestone reached: {n} autograph(s)', { n: marco.meta });
        sub.style.cssText = 'font-size:11px;color:#cbd5e1;margin-top:2px;';

        const btnFechar = document.createElement('button');
        btnFechar.type = 'button';
        btnFechar.textContent = '×';
        btnFechar.title = tUtils('Fechar aviso', 'Close notice');
        btnFechar.style.cssText = [
            'background:#252b3a',
            'color:#ffffff',
            'border:1px solid #414a61',
            'border-radius:6px',
            'padding:2px 7px',
            'font-size:13px',
            'font-weight:700',
            'cursor:pointer',
            'align-self:flex-start'
        ].join(';');
        btnFechar.onclick = () => {
            card.remove();
            if (container && container.children.length === 0) {
                container.remove();
            }
        };

        info.appendChild(tag);
        info.appendChild(nomeConq);
        info.appendChild(sub);

        card.appendChild(criarSvgIconeConquista(marco));
        card.appendChild(info);
        card.appendChild(btnFechar);
        container.appendChild(card);
    }

    function verificarConquistasAutografoAtingidas(totalAnterior, novoTotal, textosNotifs = [], sessaoAnterior = null, sessaoAtual = null) {
        const celebradas = lerConquistasCelebradas();
        const textoGeralNotifs = Array.isArray(textosNotifs) ? textosNotifs.join(' ') : '';
        const baseAnterior = typeof totalAnterior === 'number' ? totalAnterior : sessaoAnterior;
        const baseAtual = typeof novoTotal === 'number' ? novoTotal : sessaoAtual;
        const desbloqueadasAgora = [];

        for (const marco of MARCOS_CONQUISTA_AUTOGRAFOS) {
            if (celebradas.includes(marco.meta)) continue;

            const cruzouMetaPorTotal = typeof baseAnterior === 'number' &&
                typeof baseAtual === 'number' &&
                baseAnterior < marco.meta &&
                baseAtual >= marco.meta;

            const mencionouNaNotif = Boolean(textoGeralNotifs && new RegExp(escaparRegex(marco.titulo), 'i').test(textoGeralNotifs));

            if (cruzouMetaPorTotal || mencionouNaNotif) {
                marcarConquistaCelebrada(marco.meta);
                exibirToastConquista(marco, typeof baseAtual === 'number' ? baseAtual : marco.meta);
                registrarLog(`Conquista desbloqueada: "${marco.titulo}"!`);
                desbloqueadasAgora.push(marco);
                const charNome = obterNomePersonagemAtual();
                const totalFmt = typeof baseAtual === 'number' ? baseAtual : marco.meta;
                notificarTelegramAutografosSeAtivo(
                    'conquista',
                    `🏆 <b>Popmundo · ${escaparHtmlLocal(charNome)}</b>\nConquista desbloqueada: <b>${escaparHtmlLocal(marco.titulo)}</b> (${totalFmt} autógrafos)!`
                );
            }
        }

        if (desbloqueadasAgora.length > 0) {
            atualizarProgressoConquistasUI();
        }
        return desbloqueadasAgora;
    }

    function extrairTotalAutografosVIPDeDoc(doc) {
        if (!doc || !doc.body) return null;

        const linhas = Array.from(doc.querySelectorAll('table tr'));
        for (const tr of linhas) {
            const cols = Array.from(tr.querySelectorAll('td, th'));
            if (cols.length < 2) continue;

            const rotulo = limparTexto(cols[0]).toLowerCase();
            if (rotulo === 'autógrafos coletados' || rotulo === 'autographs collected') {
                const numeroLimpo = limparTexto(cols[1]).replace(/[^\d]/g, '');
                if (numeroLimpo) {
                    const valor = parseInt(numeroLimpo, 10);
                    if (!isNaN(valor)) return valor;
                }
            }
        }

        return null;
    }

    function descobrirUrlsEstatisticasVIP() {
        const urls = [];
        const links = Array.from(document.querySelectorAll('a'));
        const linkVip = links.find(a => {
            const txt = limparTexto(a).toLowerCase();
            const href = String(a.getAttribute('href') || '').toLowerCase();
            return txt.includes('estatísticas vip') || txt.includes('vip statistics') || href.includes('vipstatistics') || href.includes('statistics');
        });

        if (linkVip && linkVip.href) {
            urls.push(linkVip.href);
        }

        const origin = window.location.origin;
        urls.push(
            `${origin}/World/Popmundo.aspx/Character/VIPStatistics`,
            `${origin}/World/Popmundo.aspx/Character/Statistics`,
            `${origin}/World/Popmundo.aspx/Character/Stats`
        );

        return Array.from(new Set(urls));
    }

    function sincronizarMarcosJaConquistadosDeDocConquistas(docConquistas) {
        if (!docConquistas || !docConquistas.body) return 0;
        const texto = limparTexto(docConquistas.body);
        if (!texto) return 0;
        let adicionados = 0;
        for (const marco of MARCOS_CONQUISTA_AUTOGRAFOS) {
            const padroes = [
                marco.titulo,
                marco.meta === 1 ? 'Coletei meu primeiro autógrafo' : `Coletei ${marco.meta} autógrafos`,
                marco.meta === 1 ? 'Collected my first autograph' : `Collected ${marco.meta} autographs`
            ];
            if (padroes.some(p => new RegExp(escaparRegex(p), 'i').test(texto))) {
                const antes = lerConquistasCelebradas().includes(marco.meta);
                marcarConquistaCelebrada(marco.meta);
                if (!antes) adicionados++;
            }
        }
        return adicionados;
    }

    async function verificarAutografosTotaisInicial() {
        obterIdPersonagemAtualConfiavel(document);
        let total = extrairTotalAutografosVIPDeDoc(document);
        if (typeof total === 'number') {
            autografosTotaisPersonagem = total;
            MARCOS_CONQUISTA_AUTOGRAFOS.forEach(m => {
                if (total >= m.meta) marcarConquistaCelebrada(m.meta);
            });
            atualizarContadorUI();
            registrarLog(`Autógrafos totais do personagem (VIP): ${autografosTotaisPersonagem}`);
            return autografosTotaisPersonagem;
        }

        const candidatosUrl = descobrirUrlsEstatisticasVIP();
        for (const url of candidatosUrl) {
            try {
                const { doc } = await fetchPopmundo(url, { exigirColetaAtiva: false });
                obterIdPersonagemAtualConfiavel(doc);
                total = extrairTotalAutografosVIPDeDoc(doc);
                if (typeof total === 'number') {
                    autografosTotaisPersonagem = total;
                    MARCOS_CONQUISTA_AUTOGRAFOS.forEach(m => {
                        if (total >= m.meta) marcarConquistaCelebrada(m.meta);
                    });
                    atualizarContadorUI();
                    registrarLog(`Autógrafos totais do personagem (VIP): ${autografosTotaisPersonagem}`);
                    return autografosTotaisPersonagem;
                }
            } catch (e) {}
        }

        // Fallback para personagens sem acesso às Estatísticas VIP: consulta a página de Conquistas
        try {
            const linkAch = document.querySelector('a[href*="/Character/Achievements"]');
            const urlAch = linkAch && linkAch.href
                ? linkAch.href
                : `${window.location.origin}/World/Popmundo.aspx/Character/Achievements`;
            const { doc: docAch } = await fetchPopmundo(urlAch, { exigirColetaAtiva: false });
            sincronizarMarcosJaConquistadosDeDocConquistas(docAch);
        } catch (_) {}

        atualizarContadorUI();
        return null;
    }

    function extrairQuantidadeLivrosDeDoc(doc) {
        if (!doc) return 0;

        const linksChecked = Array.from(doc.querySelectorAll('#checkedlist a'));
        for (const a of linksChecked) {
            const txt = limparTexto(a).toLowerCase();
            if (txt.includes('livro de autógrafos') || txt.includes('autograph book')) {
                const td = a.closest('td');
                const em = td ? td.querySelector('em') : null;
                const qtdTxt = limparTexto(em);
                if (qtdTxt.startsWith('x')) {
                    const n = parseInt(qtdTxt.substring(1), 10);
                    if (!isNaN(n) && n > 0) return n;
                }
                return 1;
            }
        }

        const tds = Array.from(doc.querySelectorAll('table td'));
        for (const td of tds) {
            const a = td.querySelector('a');
            if (!a) continue;
            const txt = limparTexto(a).toLowerCase();
            if (txt === 'livro de autógrafos' || txt === 'autograph book') {
                const em = td.querySelector('em');
                const qtdTxt = limparTexto(em);
                if (qtdTxt.startsWith('x')) {
                    const n = parseInt(qtdTxt.substring(1), 10);
                    if (!isNaN(n) && n > 0) return n;
                }
                return 1;
            }
        }

        return 0;
    }

    async function detectarQuantidadeLivros() {
        let qtd = extrairQuantidadeLivrosDeDoc(document);
        if (qtd > 0) {
            totalLivrosDetectados = qtd;
            atualizarContadorUI();
            return qtd;
        }

        try {
            let urlItems = null;
            const linkItems = document.querySelector('a[href*="/World/Popmundo.aspx/Character/Items"]');
            if (linkItems && linkItems.href) {
                urlItems = linkItems.href;
            } else {
                const idHolder = limparTexto(document.querySelector('.idHolder'));
                if (/^\d+$/.test(idHolder)) {
                    urlItems = `${window.location.origin}/World/Popmundo.aspx/Character/Items/${idHolder}`;
                } else {
                    urlItems = `${window.location.origin}/World/Popmundo.aspx/Character/Items`;
                }
            }

            const { doc } = await fetchPopmundo(urlItems, { exigirColetaAtiva: false });
            qtd = extrairQuantidadeLivrosDeDoc(doc);
            if (qtd > 0) {
                totalLivrosDetectados = qtd;
                atualizarContadorUI();
                return qtd;
            }
        } catch (e) {}

        return 0;
    }

    async function getPeopleToCollect() {
        const urlPeopleOnline = `${window.location.origin}/World/Popmundo.aspx/City/PeopleOnline/`;
        const { doc: docInicial, url: urlAtual } = await fetchPopmundo(urlPeopleOnline);

        const filterButton = docInicial.querySelector('#ctl00_cphLeftColumn_ctl00_btnFilter');
        const form = (filterButton && filterButton.closest('form')) || docInicial.querySelector('form');
        if (!filterButton || !form) {
            throw new Error('Botão de filtro ou formulário não encontrado em PeopleOnline.');
        }

        const body = coletarDadosFormulario(docInicial, form);

        const autographCheckbox = docInicial.querySelector('#ctl00_cphLeftColumn_ctl00_chkAutograph');
        if (autographCheckbox) {
            const nameAuto = autographCheckbox.getAttribute('name') || autographCheckbox.getAttribute('id');
            if (nameAuto) {
                body.set(nameAuto, autographCheckbox.getAttribute('value') || 'on');
            }
        }

        const otherCheckboxes = [
            '#ctl00_cphLeftColumn_ctl00_chkOnline',
            '#ctl00_cphLeftColumn_ctl00_chkGame',
            '#ctl00_cphLeftColumn_ctl00_chkRelationships'
        ];
        otherCheckboxes.forEach(selector => {
            const checkbox = docInicial.querySelector(selector);
            if (checkbox) {
                const nameOther = checkbox.getAttribute('name') || checkbox.getAttribute('id');
                if (nameOther) body.delete(nameOther);
            }
        });

        const btnName = filterButton.getAttribute('name') || filterButton.getAttribute('id');
        if (btnName) {
            body.set(btnName, filterButton.getAttribute('value') || 'Filtrar');
        }

        const actionUrl = resolverActionUrl(form, urlAtual);
        const { doc: docFiltrado } = await fetchPopmundo(actionUrl, {
            method: 'POST',
            body
        });

        const peopleTable = docFiltrado.querySelector('#tablepeople');
        if (!peopleTable) {
            throw new Error(tUtils('Tabela #tablepeople não encontrada após filtrar PeopleOnline.', 'Table #tablepeople not found after filtering PeopleOnline.'));
        }

        const people = [];
        Array.from(peopleTable.querySelectorAll('tbody tr')).forEach(row => {
            const characterLink = row.querySelector('a');
            const tds = row.querySelectorAll('td');
            const statusText = tds[1] ? limparTexto(tds[1]) : '';
            const status = (!statusText || /^(online|disponível|available)$/i.test(statusText)) ? 'Disponível' : 'Ocupado';

            if (status === 'Disponível' && characterLink) {
                const href = characterLink.getAttribute('href') || '';
                const matchCharId = href.match(/\/Character\/(\d+)/i);
                const id = matchCharId ? matchCharId[1] : (href.split('/').filter(Boolean).pop() || '').replace(/\D+/g, '');
                if (id) {
                    people.push({
                        name: limparTexto(characterLink),
                        id: String(id),
                        status
                    });
                }
            }
        });

        return people;
    }

    function verificarRestricaoRelacionamento(doc) {
        if (!doc) return false;
        const baseNode = doc.body || doc.documentElement;
        if (!baseNode) return false;

        const textoGeral = limparTexto(baseNode);
        return (
            /você precisa ter algum relacionamento com\s+.+?\s+para fazer isso\.?/i.test(textoGeral) ||
            /you need to have some relationship with\s+.+?\s+to do this\.?/i.test(textoGeral) ||
            /não permite que você use itens no relacionamento\.?/i.test(textoGeral) ||
            /does(?:n't| not) allow you to use items in the relationship\.?/i.test(textoGeral)
        );
    }

    function obterMotivoBloqueioRelacionamento(doc) {
        if (!doc) return tUtils('exige relacionamento para usar itens', 'requires relationship to use items');
        const baseNode = doc.body || doc.documentElement;
        const textoGeral = baseNode ? limparTexto(baseNode) : '';
        if (/não permite que você use itens no relacionamento|allow you to use items in the relationship/i.test(textoGeral)) {
            return tUtils('não permite que você use itens no relacionamento', 'does not allow item use in relationship');
        }
        return tUtils('exige relacionamento para usar itens', 'requires relationship to use items');
    }

    function verificarAcessoBloqueadoCasa(doc) {
        if (!doc) return false;
        const baseNode = doc.body || doc.documentElement;
        if (!baseNode) return false;

        const textoGeral = limparTexto(baseNode);
        return (
            /você não tem permissão para entrar nesta casa sem um código de acesso\.?/i.test(textoGeral) ||
            /you do not have permission to enter this house without an access code\.?/i.test(textoGeral)
        );
    }

    async function goToLocation(charId, charName) {
        const origin = window.location.origin;
        const urlChar = `${origin}/World/Popmundo.aspx/Character/${charId}`;

        const respChar = await fetchPopmundo(urlChar);
        const docChar = respChar.doc;

        if (verificarAcessoBloqueadoCasa(docChar)) {
            return { ok: false, motivo: 'casa_bloqueada' };
        }
        if (verificarRestricaoRelacionamento(docChar)) {
            return { ok: false, motivo: 'relacionamento', detalhe: obterMotivoBloqueioRelacionamento(docChar) };
        }
        if (docChar.querySelector('#ctl00_cphTopColumn_ctl00_ddlUseItem')) {
            return { ok: true, motivo: null, doc: docChar, url: respChar.url };
        }

        const elInteract =
            docChar.querySelector('#ctl00_cphRightColumn_ctl00_lnkInteract') ||
            docChar.querySelector('#ctl00_cphRightColumn_ctl00_btnInteract');

        let locationHref = elInteract ? (elInteract.getAttribute('href') || '') : '';

        if (!locationHref && elInteract && String(elInteract.tagName || '').toLowerCase() === 'input') {
            locationHref = 'submit:__interact__';
        }

        if (!locationHref) {
            const characterPresentation = docChar.querySelector('.characterPresentation');
            let locationId = '';
            if (characterPresentation) {
                const links = characterPresentation.querySelectorAll('a');
                if (links.length > 0) {
                    const lastLink = links[links.length - 1];
                    const href = lastLink.getAttribute('href') || '';
                    locationId = href.split('/').pop() || '';
                }
            }
            if (!locationId) {
                registrarLog(fmtUtils('Talvez {name} não esteja mais na cidade.', 'Maybe {name} is no longer in the city.', { name: charName }));
                return { ok: false, motivo: 'sem_local' };
            }
            locationHref = `${origin}/World/Popmundo.aspx/Locale/MoveToLocale/${locationId}/${charId}`;
        }

        let respDestino = null;

        if (locationHref === 'submit:__interact__' || locationHref.startsWith('javascript:')) {
            const interactEl = docChar.querySelector('#ctl00_cphRightColumn_ctl00_btnInteract') || elInteract;
            const form = (interactEl && interactEl.closest('form')) || docChar.querySelector('form');
            if (!interactEl || !form) {
                return { ok: false, motivo: 'sem_interacao' };
            }

            const body = coletarDadosFormulario(docChar, form);
            if (locationHref.startsWith('javascript:')) {
                const mPb = locationHref.match(/__doPostBack\(['"]([^'"]+)['"]\s*,\s*['"]([^'"]*)['"]\)/i);
                if (!mPb) {
                    return { ok: false, motivo: 'sem_interacao' };
                }
                body.set('__EVENTTARGET', mPb[1]);
                body.set('__EVENTARGUMENT', mPb[2] || '');
            } else {
                const nomeBtn = interactEl.getAttribute('name') || interactEl.getAttribute('id');
                if (nomeBtn) {
                    body.set(nomeBtn, interactEl.getAttribute('value') || '');
                }
            }

            const actionUrl = resolverActionUrl(form, respChar.url);
            respDestino = await fetchPopmundo(actionUrl, { method: 'POST', body });
        } else {
            if (!locationHref.includes('/World/')) {
                registrarLog(fmtUtils('Caminho de local inválido para {name}. Pulando...', 'Invalid locale path for {name}. Skipping...', { name: charName }));
                return { ok: false, motivo: 'caminho_invalido' };
            }

            const newUrl = new URL(locationHref, respChar.url).href;
            registrarLog(fmtUtils('Movendo até o local de {name}...', 'Moving to {name}\'s locale...', { name: charName }));
            respDestino = await fetchPopmundo(newUrl);
        }

        let docDestino = respDestino.doc;
        let urlDestino = respDestino.url;

        if (verificarAcessoBloqueadoCasa(docDestino)) {
            return { ok: false, motivo: 'casa_bloqueada' };
        }
        if (verificarRestricaoRelacionamento(docDestino)) {
            return { ok: false, motivo: 'relacionamento', detalhe: obterMotivoBloqueioRelacionamento(docDestino) };
        }

        if (!docDestino.querySelector('#ctl00_cphTopColumn_ctl00_ddlUseItem')) {
            const respRecarregarChar = await fetchPopmundo(urlChar);
            docDestino = respRecarregarChar.doc;
            urlDestino = respRecarregarChar.url;
            if (verificarAcessoBloqueadoCasa(docDestino)) {
                return { ok: false, motivo: 'casa_bloqueada' };
            }
            if (verificarRestricaoRelacionamento(docDestino)) {
                return { ok: false, motivo: 'relacionamento', detalhe: obterMotivoBloqueioRelacionamento(docDestino) };
            }
        }

        return { ok: true, motivo: null, doc: docDestino, url: urlDestino };
    }

    async function getBookIds(doc, person) {
        if (!doc) return [];
        if (verificarAcessoBloqueadoCasa(doc)) {
            registrarLog(fmtUtils('{name} está em casa sem acesso liberado. Pulando...', '{name} is at home without open access. Skipping...', { name: person.name }));
            return [];
        }
        if (verificarRestricaoRelacionamento(doc)) {
            bloquearPersonagemPorRelacionamento(person, obterMotivoBloqueioRelacionamento(doc));
            return [];
        }

        const bookIds = [];
        const select = doc.querySelector('#ctl00_cphTopColumn_ctl00_ddlUseItem');
        if (!select) {
            registrarLog(fmtUtils('{name} saiu do local ou não permite uso de itens no momento. Pulando...', '{name} left the locale or does not allow item use right now. Skipping...', { name: person.name }));
            return [];
        }

        Array.from(select.options).forEach(opt => {
            const optionText = limparTexto(opt);
            const optionValue = opt.value;
            if (optionText === 'Livro de autógrafos' || optionText === 'Autograph book') {
                bookIds.push(optionValue);
                if (firstBookId === 0) {
                    firstBookId = optionValue;
                }
            }
        });

        return bookIds;
    }

    function escaparRegex(texto) {
        return String(texto).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }

    function extrairMinutosMensagemCooldownDeTexto(textoGeral) {
        if (!textoGeral) return null;
        const matchPt = textoGeral.match(/Este item foi usado muito recentemente,?\s*e só poderá ser usado novamente (?:daqui(?:\s+a)?|em)\s+(\d+)\s+minuto(?:\(s\)|s)?\.?/i);
        if (matchPt && matchPt[1]) {
            const mins = parseInt(matchPt[1], 10);
            if (!isNaN(mins) && mins > 0) return mins;
        }
        if (/Este item foi usado muito recentemente.*menos de\s+(?:1|um)\s+minuto/i.test(textoGeral)) {
            return 1;
        }

        const matchEn = textoGeral.match(/This item was used too recently,?\s*and can only be used again in\s+(\d+)\s+minute(?:\(s\)|s)?\.?/i);
        if (matchEn && matchEn[1]) {
            const mins = parseInt(matchEn[1], 10);
            if (!isNaN(mins) && mins > 0) return mins;
        }
        if (/This item was used too recently.*less than a minute/i.test(textoGeral)) {
            return 1;
        }

        return null;
    }

    function extrairMinutosMensagemCooldown(doc) {
        if (!doc) return null;
        const baseNode = doc.body || doc.documentElement;
        if (!baseNode) return null;
        return extrairMinutosMensagemCooldownDeTexto(limparTexto(baseNode));
    }

    function ehTextoPlaceholderNotificacao(txt) {
        return !txt || /^(?:carregando o status|loading status)\.*$/i.test(txt);
    }

    function extrairNotificacoesPopmundo(doc) {
        if (!doc) return [];
        const seletores = [
            '#notifications .notification',
            '#notifications li',
            '.notification',
            '.error',
            '.validation-summary-errors',
            'div[class*="notification"]',
            'div[class*="Notification"]'
        ];
        const vistos = new Set();
        const textos = [];
        doc.querySelectorAll(seletores.join(',')).forEach(el => {
            if (el.closest('#char-coletor-autografos-painel')) return;
            const txt = limparTexto(el);
            if (txt && txt.length < 300 && !ehTextoPlaceholderNotificacao(txt) && !vistos.has(txt)) {
                vistos.add(txt);
                textos.push(txt);
            }
        });
        return textos;
    }

    async function lerPageNotifications() {
        try {
            const wsUrl = `${window.location.origin}/WebServices/A/Open.asmx/GetPageNotifications`;
            const { jsonText } = await fetchPopmundo(wsUrl, {
                method: 'POST',
                json: { ts: String(Date.now()) }
            });
            if (!jsonText) return [];
            const outer = JSON.parse(jsonText);
            const rawList = typeof outer.d === 'string' ? JSON.parse(outer.d) : outer.d;
            if (!Array.isArray(rawList)) return [];
            return rawList
                .filter(m => m && typeof m.Text === 'string')
                .map(m => ({ status: Number(m.Status ?? 0), text: limparTexto(m.Text) }))
                .filter(m => !ehTextoPlaceholderNotificacao(m.text));
        } catch (_) {
            return [];
        }
    }

    function verificarMensagemNoDiario(docDiario, personName) {
        if (!docDiario) return false;

        const nomeCompleto = limparTexto(personName);
        const primeiroNome = nomeCompleto.split(/\s+/)[0] || nomeCompleto;
        const variantes = Array.from(new Set([nomeCompleto, primeiroNome].filter(Boolean)));
        const grupoNomes = variantes.map(escaparRegex).join('|');

        const rxSucesso = new RegExp(
            `(?:Oba!\\s*Consegui\\s+um\\s+autógrafo\\s+de\\s+(?:${grupoNomes})\\s*!|(?:Yay!\\s*)?I\\s+got\\s+an\\s+autograph\\s+from\\s+(?:${grupoNomes})\\s*!|I\\s+got\\s+(?:${grupoNomes})(?:'s|s)?\\s+autograph\\s*!)`,
            'i'
        );

        const baseNode = docDiario.body || docDiario.documentElement;
        if (!baseNode) return false;

        const candidatos = Array.from(
            baseNode.querySelectorAll('p, li, tr, div, dd, span')
        );

        for (const el of candidatos) {
            const txt = limparTexto(el);
            if (txt && txt.length < 400 && rxSucesso.test(txt)) {
                return true;
            }
        }

        const textoGeral = limparTexto(baseNode);
        return Boolean(textoGeral && rxSucesso.test(textoGeral));
    }

    async function confirmarAutografoNoDiario(docAposUso, person, avisosIniciais = []) {
        if (verificarMensagemNoDiario(docAposUso, person.name)) {
            return { confirmado: true, cooldownMins: null, avisos: [] };
        }

        const avisos = Array.from(new Set([...avisosIniciais, ...extrairNotificacoesPopmundo(docAposUso)]));

        const origin = window.location.origin;
        const charHomeUrl = `${origin}/World/Popmundo.aspx/Character`;
        const { doc: docHome, url: urlHome } = await fetchPopmundo(charHomeUrl);

        const cooldownHome = extrairMinutosMensagemCooldown(docHome);
        if (typeof cooldownHome === 'number') {
            return { confirmado: false, cooldownMins: cooldownHome, avisos };
        }

        if (verificarMensagemNoDiario(docHome, person.name)) {
            return { confirmado: true, cooldownMins: null, avisos };
        }

        extrairNotificacoesPopmundo(docHome).forEach(msg => {
            if (!avisos.includes(msg)) avisos.push(msg);
        });

        const links = docHome && docHome.body ? Array.from(docHome.querySelectorAll('a')) : [];
        const linkDiario = links.find(a => {
            const t = limparTexto(a).toLowerCase();
            const h = String(a.getAttribute('href') || '').toLowerCase();
            return t === 'diário' || t === 'diary' || h.includes('diary') || h.includes('journal');
        });

        const diaryUrl = (linkDiario && linkDiario.getAttribute('href'))
            ? new URL(linkDiario.getAttribute('href'), urlHome).href
            : `${origin}/World/Popmundo.aspx/Character/Diary`;

        const { doc: docDiary } = await fetchPopmundo(diaryUrl);
        if (verificarMensagemNoDiario(docDiary, person.name)) {
            return { confirmado: true, cooldownMins: null, avisos };
        }

        return { confirmado: false, cooldownMins: null, avisos };
    }

    async function enviarUsoLivroFetch(docAtual, urlAtual, bookId) {
        const select = docAtual ? docAtual.querySelector('#ctl00_cphTopColumn_ctl00_ddlUseItem') : null;
        const submitButton = docAtual ? docAtual.querySelector('#ctl00_cphTopColumn_ctl00_btnUseItem') : null;
        const form = (select && select.closest('form')) || (submitButton && submitButton.closest('form')) || (docAtual && docAtual.querySelector('form'));

        if (!select || !submitButton || !form) {
            return { ok: false, motivo: 'falha' };
        }

        const selectName = select.getAttribute('name') || select.getAttribute('id');
        const btnName = submitButton.getAttribute('name') || submitButton.getAttribute('id');
        const btnOnclick = submitButton.getAttribute('onclick') || '';
        const matchBtnPb = btnOnclick.match(/__doPostBack\(['"]([^'"]+)['"]\s*,\s*['"]([^'"]*)['"]\)/i);

        const body = coletarDadosFormulario(docAtual, form);
        if (selectName) {
            body.set(selectName, String(bookId));
        }
        if (matchBtnPb) {
            body.set('__EVENTTARGET', matchBtnPb[1]);
            body.set('__EVENTARGUMENT', matchBtnPb[2] || '');
        } else if (btnName) {
            body.set(btnName, submitButton.getAttribute('value') || 'Usar item');
        }

        const tentativaMs = Date.now();
        const actionUrl = resolverActionUrl(form, urlAtual);
        const respUso = await fetchPopmundo(actionUrl, {
            method: 'POST',
            body
        });

        return {
            ok: true,
            tentativaMs,
            doc: respUso.doc,
            url: respUso.url
        };
    }

    function verificarConfirmacaoRapidaAutografo(docAposUso, pageNotifs = [], person = null) {
        if (person && verificarMensagemNoDiario(docAposUso, person.name)) {
            return true;
        }
        const listaNotifs = Array.isArray(pageNotifs) ? pageNotifs : [];
        const notifDom = extrairNotificacoesPopmundo(docAposUso);
        const textosTodos = [
            ...listaNotifs.map(n => n.text),
            ...notifDom
        ].filter(Boolean);

        if (textosTodos.length === 0) return false;

        const rxErroOuBloqueio = /(?:este item foi usado muito recentemente|this item was used too recently|precisa ter algum relacionamento|need to have some relationship|não permite que você use itens|allow you to use items|código de acesso|access code|erro|error|falha|failed|não foi possível|could not|cannot)/i;
        if (listaNotifs.some(n => Number(n.status) < 0) || textosTodos.some(t => rxErroOuBloqueio.test(t))) {
            return false;
        }

        const rxSucessoAutografo = /(?:você pode assinar isso aqui pra mim,\s*por favor\??|could you sign this for me,\s*please\??|can you sign this for me,\s*please\??|consegui um autógrafo|got (?:an|.*'s) autograph|coletei meu primeiro autógrafo|coletei \d+ autógrafos|collected my first autograph|collected \d+ autographs)/i;
        if (textosTodos.some(t => rxSucessoAutografo.test(t))) {
            return true;
        }

        return listaNotifs.some(n => Number(n.status) >= 0 && /aut[oó]grafo|autograph|assinar|sign/i.test(n.text));
    }

    // Retorna: { status: 'ok' | 'cooldown' | 'relacionamento' | 'casa_bloqueada' | 'falha', doc, url }
    async function tentarColetarComLivro(docAtual, urlAtual, bookId, person) {
        const envio = await enviarUsoLivroFetch(docAtual, urlAtual, bookId);
        if (!envio.ok) {
            registrarLog(fmtUtils('Formulário de uso do item não encontrado para {name}.', 'Item use form not found for {name}.', { name: person.name }));
            return { status: 'falha', doc: docAtual, url: urlAtual, podeTentarOutroLivro: false };
        }

        const docAposUso = envio.doc;
        if (verificarAcessoBloqueadoCasa(docAposUso)) {
            registrarLog(fmtUtils('{name} está em casa sem código de acesso. Pulando...', '{name} is at home without an access code. Skipping...', { name: person.name }));
            return { status: 'casa_bloqueada', doc: docAposUso, url: envio.url, podeTentarOutroLivro: false };
        }
        if (verificarRestricaoRelacionamento(docAposUso)) {
            bloquearPersonagemPorRelacionamento(person, obterMotivoBloqueioRelacionamento(docAposUso));
            return { status: 'relacionamento', doc: docAposUso, url: envio.url, podeTentarOutroLivro: false };
        }

        const minsCooldownDireto = extrairMinutosMensagemCooldown(docAposUso);
        if (typeof minsCooldownDireto === 'number') {
            const cdExato = registrarBloqueioCooldownLivro(bookId, minsCooldownDireto, envio.tentativaMs);
            registrarLog(fmtUtils('Livro ID {id} ainda em cooldown ({min} min).', 'Book ID {id} still on cooldown ({min} min).', { id: bookId, min: cdExato }));
            return { status: 'cooldown', doc: docAposUso, url: envio.url, podeTentarOutroLivro: true };
        }

        const pageNotifs = await lerPageNotifications();
        const textosNotifs = pageNotifs.map(n => n.text).filter(Boolean);
        const minsCooldownNotif = extrairMinutosMensagemCooldownDeTexto(textosNotifs.join(' '));
        if (typeof minsCooldownNotif === 'number') {
            const cdExato = registrarBloqueioCooldownLivro(bookId, minsCooldownNotif, envio.tentativaMs);
            registrarLog(fmtUtils('Livro ID {id} ainda em cooldown ({min} min).', 'Book ID {id} still on cooldown ({min} min).', { id: bookId, min: cdExato }));
            return { status: 'cooldown', doc: docAposUso, url: envio.url, podeTentarOutroLivro: true };
        }

        const confirmadoRapido = verificarConfirmacaoRapidaAutografo(docAposUso, pageNotifs, person);
        if (!confirmadoRapido) {
            const checagemDiario = await confirmarAutografoNoDiario(docAposUso, person, textosNotifs);
            if (typeof checagemDiario.cooldownMins === 'number') {
                const cdExato = registrarBloqueioCooldownLivro(bookId, checagemDiario.cooldownMins, envio.tentativaMs);
                registrarLog(fmtUtils('Livro ID {id} ainda em cooldown ({min} min).', 'Book ID {id} still on cooldown ({min} min).', { id: bookId, min: cdExato }));
                return { status: 'cooldown', doc: docAposUso, url: envio.url, podeTentarOutroLivro: true };
            }

            if (!checagemDiario.confirmado) {
                const avisoTexto = checagemDiario.avisos.length > 0
                    ? fmtUtils(' | Aviso do jogo: {a}', ' | Game notice: {a}', { a: checagemDiario.avisos.join(' / ') })
                    : '';
                registrarLog(fmtUtils('Sem registro no Diário para {name} (Livro ID: {id}){aviso}.', 'No Diary entry for {name} (Book ID: {id}){aviso}.', { name: person.name, id: bookId, aviso: avisoTexto }));
                const aindaTemSelect = Boolean(docAposUso && docAposUso.querySelector('#ctl00_cphTopColumn_ctl00_ddlUseItem'));
                return { status: 'falha', doc: docAposUso, url: envio.url, podeTentarOutroLivro: aindaTemSelect };
            }
        }

        if (!firstBookTimestamp) {
            firstBookTimestamp = envio.tentativaMs;
        }
        registrarUsoLivro(bookId, envio.tentativaMs);

        const totalAnterior = typeof autografosTotaisPersonagem === 'number' && !isNaN(autografosTotaisPersonagem)
            ? autografosTotaisPersonagem
            : null;
        const sessaoAnterior = autografosColetadosSessao;

        autografosColetadosSessao += 1;
        if (totalAnterior !== null) {
            autografosTotaisPersonagem = totalAnterior + 1;
        }
        salvarResumoAutografosSessao(autografosColetadosSessao);
        atualizarContadorUI();
        const conquistasAtingidas = verificarConquistasAutografoAtingidas(
            totalAnterior,
            autografosTotaisPersonagem,
            textosNotifs,
            sessaoAnterior,
            autografosColetadosSessao
        );

        const cfgAtual = lerConfigAutografos();
        let motivoParada = null;
        if (cfgAtual.pararAoDesbloquearConquista && conquistasAtingidas.length > 0) {
            motivoParada = {
                tipo: 'conquista',
                titulo: conquistasAtingidas[0].titulo
            };
        } else if (cfgAtual.metaSessao > 0 && autografosColetadosSessao >= cfgAtual.metaSessao) {
            motivoParada = {
                tipo: 'meta',
                meta: cfgAtual.metaSessao
            };
        }

        if (motivoParada) {
            continuaColeta = false;
            const charNome = obterNomePersonagemAtual();
            if (motivoParada.tipo === 'conquista') {
                const msg = fmtUtils('Parada automática: conquista "{t}" desbloqueada!', 'Auto-stopped: achievement "{t}" unlocked!', { t: motivoParada.titulo });
                atualizarStatusUI(msg, '#eab308');
                registrarLog(msg);
                notificarTelegramAutografosSeAtivo(
                    'meta_parada',
                    `⏹️ <b>Popmundo · ${escaparHtmlLocal(charNome)}</b>\nColeta parada após desbloquear: <b>${escaparHtmlLocal(motivoParada.titulo)}</b> (Sessão: ${autografosColetadosSessao}).`
                );
            } else {
                const msg = fmtUtils('Meta da sessão atingida ({n} autógrafo(s))!', 'Session goal reached ({n} autograph(s))!', { n: motivoParada.meta });
                atualizarStatusUI(msg, '#34d399');
                registrarLog(msg);
                notificarTelegramAutografosSeAtivo(
                    'meta_parada',
                    `🎯 <b>Popmundo · ${escaparHtmlLocal(charNome)}</b>\nMeta de autógrafos atingida: <b>${autografosColetadosSessao}/${motivoParada.meta}</b>!`
                );
            }
        }

        return { status: 'ok', doc: docAposUso, url: envio.url, parouPorMeta: Boolean(motivoParada) };
    }

    async function aguardarNoLocalAteProximoLivro(person, bookIds) {
        while (continuaColeta) {
            const agoraMs = Date.now();
            const disponivel = bookIds.some(id => livroEstaDisponivel(id, agoraMs));
            if (disponivel) return true;

            const esperaMs = obterMenorEsperaMs(bookIds, agoraMs);
            const segRestantes = esperaMs > 0 ? Math.max(1, Math.ceil(esperaMs / 1000)) : 5;
            const minLeft = Math.floor(segRestantes / 60);
            const secLeft = segRestantes % 60;

            atualizarStatusUI(
                fmtUtils(
                    'Aguardando próximo livro em {name}: {m}m {s}s...',
                    'Waiting for next book on {name}: {m}m {s}s...',
                    { name: person.name, m: String(minLeft).padStart(2, '0'), s: String(secLeft).padStart(2, '0') }
                ),
                '#f59e0b'
            );
            await sleep(1000);
        }
        return false;
    }

    async function iniciarLoopColeta() {
        const btnIniciar = document.getElementById('char-autografos-btn-iniciar');
        const btnParar = document.getElementById('char-autografos-btn-parar');

        continuaColeta = true;
        lastCycleIds = [];
        salvarResumoAutografosSessao(autografosColetadosSessao);
        if (btnIniciar) {
            btnIniciar.disabled = true;
            btnIniciar.textContent = tUtils('Coletando...', 'Collecting...');
            btnIniciar.style.opacity = '0.65';
        }
        if (btnParar) {
            btnParar.disabled = false;
            btnParar.style.opacity = '1';
        }

        atualizarStatusUI(tUtils('Verificando livros de autógrafos...', 'Checking autograph books...'), '#38bdf8');
        let bookAmount = await detectarQuantidadeLivros();
        if (bookAmount <= 0) {
            registrarLog(tUtils('Nenhum livro detectado antecipadamente; tentando detectar durante o uso...', 'No books detected in advance; trying to detect during use...'));
            bookAmount = 1;
        } else {
            registrarLog(fmtUtils('Livros de autógrafos disponíveis: {n}', 'Available autograph books: {n}', { n: bookAmount }));
        }

        let ultimoLivroColetadoId = null;
        const charsProcessadosNaSessao = new Set();

        while (continuaColeta) {
            try {
                atualizarStatusUI(tUtils('Buscando celebridades online na cidade...', 'Searching online celebrities in the city...'), '#38bdf8');
                let queue = await getPeopleToCollect();

                if (!continuaColeta) break;

                const blockedChars = obterCharsBloqueados();
                queue = queue.filter(p =>
                    !blockedChars.includes(p.id) &&
                    !lastCycleIds.includes(p.id) &&
                    !charsProcessadosNaSessao.has(p.id)
                );

                if (queue.length === 0) {
                    charsProcessadosNaSessao.clear();
                    atualizarStatusUI(tUtils('Nenhuma pessoa elegível. Aguardando 60s...', 'No eligible people. Waiting 60s...'), '#f59e0b');
                    registrarLog(tUtils('Nenhuma pessoa elegível encontrada. Tentando novamente em 60s...', 'No eligible people found. Retrying in 60s...'));
                    for (let s = 0; s < 60 && continuaColeta; s++) {
                        await sleep(1000);
                    }
                    continue;
                }

                registrarLog(fmtUtils('{n} pessoa(s) elegível(is) encontrada(s).', '{n} eligible person(s) found.', { n: queue.length }));

                let livrosUsados = 0;
                const currentCycleIds = [];

                while (livrosUsados < bookAmount && continuaColeta) {
                    if (queue.length === 0) break;

                    const person = queue.shift();
                    if (!person) continue;

                    if (obterCharsBloqueados().includes(person.id)) continue;

                    atualizarStatusUI(fmtUtils('Indo até {name}...', 'Going to {name}...', { name: person.name }), '#38bdf8');
                    const moveResult = await goToLocation(person.id, person.name);
                    if (!moveResult.ok || !continuaColeta) {
                        if (moveResult.motivo === 'relacionamento') {
                            bloquearPersonagemPorRelacionamento(person, moveResult.detalhe);
                        } else if (moveResult.motivo === 'casa_bloqueada') {
                            registrarLog(fmtUtils('{name} está em casa sem permissão de acesso. Pulando...', '{name} is at home without access permission. Skipping...', { name: person.name }));
                        }
                        continue;
                    }

                    charsProcessadosNaSessao.add(person.id);

                    let docPessoa = moveResult.doc;
                    let urlPessoa = moveResult.url;
                    let bookIds = await getBookIds(docPessoa, person);
                    if (bookIds.length === 0) continue;

                    if (bookIds.length > bookAmount) {
                        bookAmount = bookIds.length;
                        totalLivrosDetectados = bookAmount;
                        atualizarContadorUI();
                    }

                    let coletouNaPessoa = false;
                    const livrosTentadosNestaPessoa = new Set();
                    let falhasConsecutivasNaPessoa = 0;

                    if (ultimoLivroColetadoId && bookIds.includes(String(ultimoLivroColetadoId))) {
                        const infoUltimo = registroLivros.get(String(ultimoLivroColetadoId));
                        if (infoUltimo && typeof infoUltimo.cooldownMin !== 'number') {
                            atualizarStatusUI(fmtUtils('Sondando cooldown do Livro ID {id}...', 'Checking cooldown for Book ID {id}...', { id: ultimoLivroColetadoId }), '#fbbf24');
                            registrarLog(fmtUtils('Sondando cooldown do Livro ID {id} em {name}...', 'Checking cooldown for Book ID {id} on {name}...', { id: ultimoLivroColetadoId, name: person.name }));
                            const resSonda = await tentarColetarComLivro(docPessoa, urlPessoa, ultimoLivroColetadoId, person);
                            if (!continuaColeta) break;

                            if (resSonda.status === 'ok') {
                                registrarLog(fmtUtils('Livro ID {id} já estava pronto! Autógrafo coletado de {name}! (Total sessão: {tot})', 'Book ID {id} was ready! Autograph collected from {name}! (Session total: {tot})', { id: ultimoLivroColetadoId, name: person.name, tot: autografosColetadosSessao }));
                                currentCycleIds.push(person.id);
                                ultimoLivroColetadoId = String(ultimoLivroColetadoId);
                                const idxSonda = bookIds.indexOf(String(ultimoLivroColetadoId));
                                if (idxSonda >= 0) bookIndex = (idxSonda + 1) % bookIds.length;
                                livrosUsados++;
                                coletouNaPessoa = true;
                            } else if (resSonda.status === 'relacionamento' || resSonda.status === 'casa_bloqueada') {
                                continue;
                            } else {
                                livrosTentadosNestaPessoa.add(String(ultimoLivroColetadoId));
                                docPessoa = resSonda.doc;
                                urlPessoa = resSonda.url;
                                if (!docPessoa || !docPessoa.querySelector('#ctl00_cphTopColumn_ctl00_ddlUseItem')) {
                                    const voltouAposSonda = await goToLocation(person.id, person.name);
                                    if (!voltouAposSonda.ok || !continuaColeta) {
                                        if (voltouAposSonda.motivo === 'relacionamento') {
                                            bloquearPersonagemPorRelacionamento(person, voltouAposSonda.detalhe);
                                        } else if (voltouAposSonda.motivo === 'casa_bloqueada') {
                                            registrarLog(fmtUtils('{name} está em casa sem permissão de acesso. Pulando...', '{name} is at home without access permission. Skipping...', { name: person.name }));
                                        }
                                        continue;
                                    }
                                    docPessoa = voltouAposSonda.doc;
                                    urlPessoa = voltouAposSonda.url;
                                }

                                bookIds = await getBookIds(docPessoa, person);
                                if (bookIds.length === 0) continue;
                            }
                        }
                    }

                    while (continuaColeta && !coletouNaPessoa) {
                        const agoraMs = Date.now();
                        let livroEscolhido = null;

                        for (let offset = 0; offset < bookIds.length; offset++) {
                            const idx = (bookIndex + offset) % bookIds.length;
                            const candidato = String(bookIds[idx]);
                            if (!livrosTentadosNestaPessoa.has(candidato) && livroEstaDisponivel(candidato, agoraMs)) {
                                livroEscolhido = candidato;
                                bookIndex = idx;
                                break;
                            }
                        }

                        if (!livroEscolhido) {
                            const temAlgumEmEspera = bookIds.some(id => !livroEstaDisponivel(String(id), Date.now()));
                            if (!temAlgumEmEspera) {
                                registrarLog(fmtUtils('Nenhum livro disponível no momento para {name}.', 'No books currently available for {name}.', { name: person.name }));
                                break;
                            }

                            registrarLog(fmtUtils('Todos os livros em cooldown. Aguardando no local de {name}...', 'All books on cooldown. Waiting at {name}\'s locale...', { name: person.name }));
                            const continuouEspera = await aguardarNoLocalAteProximoLivro(person, bookIds);
                            if (!continuouEspera || !continuaColeta) break;

                            const recarregou = await goToLocation(person.id, person.name);
                            if (!recarregou.ok || !continuaColeta) {
                                if (recarregou.motivo === 'relacionamento') {
                                    bloquearPersonagemPorRelacionamento(person, recarregou.detalhe);
                                } else if (recarregou.motivo === 'casa_bloqueada') {
                                    registrarLog(fmtUtils('{name} está em casa sem permissão de acesso. Pulando...', '{name} is at home without access permission. Skipping...', { name: person.name }));
                                }
                                break;
                            }
                            docPessoa = recarregou.doc;
                            urlPessoa = recarregou.url;
                            bookIds = await getBookIds(docPessoa, person);
                            if (bookIds.length === 0) break;
                            livrosTentadosNestaPessoa.clear();
                            continue;
                        }

                        livrosTentadosNestaPessoa.add(livroEscolhido);
                        atualizarStatusUI(fmtUtils('Coletando autógrafo de {name}...', 'Collecting autograph from {name}...', { name: person.name }), '#34d399');
                        registrarLog(fmtUtils('Coletando autógrafo de {name} (Livro ID: {id})...', 'Collecting autograph from {name} (Book ID: {id})...', { name: person.name, id: livroEscolhido }));

                        const resultado = await tentarColetarComLivro(docPessoa, urlPessoa, livroEscolhido, person);

                        if (resultado.status === 'ok') {
                            registrarLog(fmtUtils('Autógrafo coletado de {name}! (Total sessão: {tot})', 'Autograph collected from {name}! (Session total: {tot})', { name: person.name, tot: autografosColetadosSessao }));
                            currentCycleIds.push(person.id);
                            ultimoLivroColetadoId = String(livroEscolhido);
                            bookIndex = (bookIndex + 1) % bookIds.length;
                            livrosUsados++;
                            coletouNaPessoa = true;
                        } else if (resultado.status === 'cooldown') {
                            bookIndex = (bookIndex + 1) % bookIds.length;
                            docPessoa = resultado.doc;
                            urlPessoa = resultado.url;

                            if (!docPessoa || !docPessoa.querySelector('#ctl00_cphTopColumn_ctl00_ddlUseItem')) {
                                const voltou = await goToLocation(person.id, person.name);
                                if (!voltou.ok || !continuaColeta) {
                                    if (voltou.motivo === 'relacionamento') {
                                        bloquearPersonagemPorRelacionamento(person, voltou.detalhe);
                                    } else if (voltou.motivo === 'casa_bloqueada') {
                                        registrarLog(fmtUtils('{name} está em casa sem permissão de acesso. Pulando...', '{name} is at home without access permission. Skipping...', { name: person.name }));
                                    }
                                    break;
                                }
                                docPessoa = voltou.doc;
                                urlPessoa = voltou.url;
                            }

                            bookIds = await getBookIds(docPessoa, person);
                            if (bookIds.length === 0) break;
                        } else if (resultado.status === 'relacionamento' || resultado.status === 'casa_bloqueada') {
                            break;
                        } else {
                            falhasConsecutivasNaPessoa++;
                            bookIndex = (bookIndex + 1) % bookIds.length;
                            if (!resultado.podeTentarOutroLivro || falhasConsecutivasNaPessoa >= 2 || livrosTentadosNestaPessoa.size >= bookIds.length) {
                                break;
                            }
                            docPessoa = resultado.doc || docPessoa;
                            urlPessoa = resultado.url || urlPessoa;
                            registrarLog(fmtUtils('Tentando outro livro em {name}...', 'Trying another book on {name}...', { name: person.name }));
                        }
                    }
                }

                lastCycleIds = currentCycleIds;
            } catch (err) {
                if (!continuaColeta) break;
                console.error('[Char - Coletor de autógrafos]', err);
                registrarLog(fmtUtils('Erro: {msg}', 'Error: {msg}', { msg: err.message || tUtils('Falha durante a coleta.', 'Failure during collection.') }));
                if (err.sessaoExpirada) {
                    continuaColeta = false;
                    atualizarStatusUI(tUtils('Sessão expirada. Faça login novamente.', 'Session expired. Please log in again.'), '#ef4444');
                    notificarTelegramAutografosSeAtivo(
                        'meta_parada',
                        `🔑 <b>Popmundo · ${escaparHtmlLocal(obterNomePersonagemAtual())}</b>\nColetor de autógrafos parado: sessão expirada.`
                    );
                    break;
                }
                atualizarStatusUI(tUtils('Erro na coleta. Tentando novamente em 15s...', 'Collection error. Retrying in 15s...'), '#ef4444');
                for (let s = 0; s < 15 && continuaColeta; s++) {
                    await sleep(1000);
                }
            }
        }

        if (btnIniciar) {
            btnIniciar.disabled = false;
            btnIniciar.textContent = tUtils('Iniciar', 'Start');
            btnIniciar.style.opacity = '1';
        }
        if (btnParar) {
            btnParar.disabled = true;
            btnParar.style.opacity = '0.55';
        }

        atualizarStatusUI(tUtils('Coleta parada.', 'Collection stopped.'), '#9ca3af');
        registrarLog(tUtils('Coleta de autógrafos interrompida.', 'Autograph collection stopped.'));
    }

    async function criarPainelColetorAutografos() {
        if (document.getElementById('char-coletor-autografos-painel')) return;

        const alvoMontagem = document.body || document.documentElement;
        if (!alvoMontagem) return;

        const painel = document.createElement('div');
        painel.id = 'char-coletor-autografos-painel';
        painel.style.cssText = [
            'position:fixed',
            'bottom:16px',
            'right:16px',
            'z-index:2147483647',
            'width:332px',
            'max-width:calc(100vw - 32px)',
            'max-height:calc(100vh - 32px)',
            'overflow-y:auto',
            'background:#181b22',
            'color:#ffffff',
            'border:1px solid #3c4459',
            'border-radius:12px',
            'overflow-x:hidden',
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

        const dot = criarBadgeIconeModulo('✍️', '#a78bfa');

        const titulo = document.createElement('span');
        titulo.classList?.add('pmw-shell-title');
        titulo.textContent = tUtils('Char - Coletor de autógrafos', 'Char - Autograph collector');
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
        statusBox.id = 'char-autografos-status';
        statusBox.textContent = tUtils('Verificando estatísticas iniciais...', 'Checking initial statistics...');
        statusBox.style.cssText = [
            'background:#232836',
            'border:1px solid #394157',
            'border-left:3px solid #a78bfa',
            'border-radius:7px',
            'padding:6px 9px',
            'margin-bottom:8px',
            'font-size:11px',
            'font-weight:600',
            'color:#ffffff'
        ].join(';');

        const resumoGrid = document.createElement('div');
        resumoGrid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:6px;';

        const cardColetados = document.createElement('div');
        cardColetados.style.cssText = 'background:#232836;border:1px solid #394157;border-radius:7px;padding:7px 8px;text-align:center;';
        cardColetados.innerHTML = `
            <strong id="char-autografos-contador" style="display:block;font-size:16px;color:#34d399;">0</strong>
            <span style="font-size:10px;color:#d1d5db;">${tUtils('Coletados na sessão', 'Collected this session')}</span>
        `;

        const cardLivros = document.createElement('div');
        cardLivros.style.cssText = 'background:#232836;border:1px solid #394157;border-radius:7px;padding:7px 8px;text-align:center;';
        cardLivros.innerHTML = `
            <strong id="char-autografos-livros" style="display:block;font-size:16px;color:#7dd3fc;">—</strong>
            <span style="font-size:10px;color:#d1d5db;">${tUtils('Livros detectados', 'Detected books')}</span>
        `;

        resumoGrid.appendChild(cardColetados);
        resumoGrid.appendChild(cardLivros);

        const cardTotais = document.createElement('div');
        cardTotais.style.cssText = 'background:#232836;border:1px solid #394157;border-radius:7px;padding:7px 8px;margin-bottom:6px;text-align:center;';
        cardTotais.innerHTML = `
            <strong id="char-autografos-totais" style="display:block;font-size:16px;color:#fbbf24;">—</strong>
            <span style="font-size:10px;color:#d1d5db;">${tUtils('Autógrafos totais do personagem', 'Character total autographs')}</span>
        `;

        const cardProgresso = document.createElement('div');
        cardProgresso.id = 'char-autografos-progresso-box';
        cardProgresso.className = 'pmw-card';
        cardProgresso.style.cssText = 'background:#232836;border:1px solid #394157;border-radius:7px;padding:7px 8px;margin-bottom:8px;';
        cardProgresso.innerHTML = `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:4px;font-size:10.5px;">
                <span id="char-autografos-progresso-label" style="font-weight:700;color:#e5e7eb;">${tUtils('Próximo marco: —', 'Next milestone: —')}</span>
                <span id="char-autografos-progresso-falta" class="pmw-muted" style="color:#cbd5e1;font-weight:600;">—</span>
            </div>
            <div style="width:100%;height:7px;background:#12151d;border:1px solid #394157;border-radius:999px;overflow:hidden;margin-bottom:6px;">
                <div id="char-autografos-progresso-fill" style="width:0%;height:100%;background:linear-gradient(90deg, #a78bfa, #f59e0b);transition:width 0.25s ease;"></div>
            </div>
            <div id="char-autografos-marcos-badges" style="display:flex;flex-wrap:wrap;justify-content:center;gap:4px;"></div>
        `;

        const cfgInicial = lerConfigAutografos();

        const boxMetas = document.createElement('div');
        boxMetas.id = 'char-autografos-meta-box';
        boxMetas.className = 'pmw-card';
        boxMetas.style.cssText = 'background:#1e2330;border:1px solid #394157;border-radius:7px;padding:7px 8px;margin-bottom:8px;display:flex;flex-direction:column;gap:5px;';

        const linhaMetaQtd = document.createElement('div');
        linhaMetaQtd.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;';
        const lblMetaQtd = document.createElement('label');
        lblMetaQtd.textContent = tUtils('Meta na sessão (0 = sem limite):', 'Session goal (0 = unlimited):');
        lblMetaQtd.style.cssText = 'font-size:10.5px;font-weight:600;color:#e5e7eb;';
        const inputMetaQtd = document.createElement('input');
        inputMetaQtd.id = 'char-autografos-meta-sessao';
        inputMetaQtd.type = 'number';
        inputMetaQtd.min = '0';
        inputMetaQtd.step = '1';
        inputMetaQtd.value = String(cfgInicial.metaSessao || 0);
        inputMetaQtd.style.cssText = 'width:68px;padding:3px 6px;background:#12151d;color:#ffffff;border:1px solid #444c61;border-radius:5px;font-size:11px;text-align:center;';
        linhaMetaQtd.appendChild(lblMetaQtd);
        linhaMetaQtd.appendChild(inputMetaQtd);

        const lblPararConquista = document.createElement('label');
        lblPararConquista.style.cssText = 'display:flex;align-items:center;gap:6px;font-size:10.5px;color:#d1d5db;cursor:pointer;';
        const chkPararConquista = document.createElement('input');
        chkPararConquista.id = 'char-autografos-parar-conquista';
        chkPararConquista.type = 'checkbox';
        chkPararConquista.checked = Boolean(cfgInicial.pararAoDesbloquearConquista);
        const txtPararConquista = document.createElement('span');
        txtPararConquista.textContent = tUtils('Parar ao desbloquear próxima conquista', 'Stop when next achievement unlocks');
        lblPararConquista.appendChild(chkPararConquista);
        lblPararConquista.appendChild(txtPararConquista);

        inputMetaQtd.onchange = () => {
            const valNum = Math.max(0, parseInt(inputMetaQtd.value || '0', 10) || 0);
            inputMetaQtd.value = String(valNum);
            salvarConfigAutografos({ metaSessao: valNum });
        };
        chkPararConquista.onchange = () => {
            salvarConfigAutografos({ pararAoDesbloquearConquista: Boolean(chkPararConquista.checked) });
        };

        boxMetas.appendChild(linhaMetaQtd);
        boxMetas.appendChild(lblPararConquista);

        const linhaBotoesPrincipais = document.createElement('div');
        linhaBotoesPrincipais.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:6px;';

        const btnIniciar = document.createElement('button');
        btnIniciar.id = 'char-autografos-btn-iniciar';
        btnIniciar.className = 'pmu-primary-action-btn';
        btnIniciar.type = 'button';
        btnIniciar.textContent = tUtils('Iniciar', 'Start');
        btnIniciar.style.cssText = [
            'padding:7px 10px',
            'cursor:pointer',
            'background:#047857',
            'color:#ecfdf5',
            'border:1px solid #10b981',
            'border-radius:7px',
            'font-size:12px',
            'font-weight:700'
        ].join(';');

        const btnParar = document.createElement('button');
        btnParar.id = 'char-autografos-btn-parar';
        btnParar.type = 'button';
        btnParar.textContent = tUtils('Parar', 'Stop');
        btnParar.disabled = true;
        btnParar.style.cssText = [
            'padding:7px 10px',
            'cursor:pointer',
            'background:#7f1d1d',
            'color:#fef2f2',
            'border:1px solid #ef4444',
            'border-radius:7px',
            'font-size:12px',
            'font-weight:700',
            'opacity:0.55'
        ].join(';');

        linhaBotoesPrincipais.appendChild(btnIniciar);
        linhaBotoesPrincipais.appendChild(btnParar);

        const btnLimparBloqueados = document.createElement('button');
        btnLimparBloqueados.id = 'char-autografos-btn-limpar-bloqueados';
        btnLimparBloqueados.type = 'button';
        btnLimparBloqueados.textContent = fmtUtils(
            'Limpar chars bloqueados ({n})',
            'Clear blocked chars ({n})',
            { n: obterCharsBloqueados().length }
        );
        btnLimparBloqueados.style.cssText = [
            'width:100%',
            'padding:5px 9px',
            'margin-bottom:8px',
            'cursor:pointer',
            'background:#282f40',
            'color:#e5e7eb',
            'border:1px solid #454f69',
            'border-radius:7px',
            'font-size:11px',
            'font-weight:600'
        ].join(';');

        const detailsTelegram = document.createElement('details');
        detailsTelegram.id = 'char-autografos-telegram-details';
        detailsTelegram.className = 'pmw-card';
        detailsTelegram.style.cssText = 'background:#1e2330;border:1px solid #394157;border-radius:7px;padding:6px 8px;margin-bottom:8px;';
        const summaryTelegram = document.createElement('summary');
        summaryTelegram.textContent = tUtils('📢 Notificações via Telegram', '📢 Telegram notifications');
        summaryTelegram.style.cssText = 'font-size:11px;font-weight:700;color:#e5e7eb;cursor:pointer;user-select:none;';
        detailsTelegram.appendChild(summaryTelegram);

        const bodyTg = document.createElement('div');
        bodyTg.style.cssText = 'margin-top:7px;display:flex;flex-direction:column;gap:5px;';

        const lblTgAtivo = document.createElement('label');
        lblTgAtivo.style.cssText = 'display:flex;align-items:center;gap:6px;font-size:10.5px;font-weight:600;color:#e5e7eb;cursor:pointer;';
        const chkTgAtivo = document.createElement('input');
        chkTgAtivo.id = 'char-autografos-tg-enabled';
        chkTgAtivo.type = 'checkbox';
        chkTgAtivo.checked = Boolean(cfgInicial.tgEnabled);
        lblTgAtivo.appendChild(chkTgAtivo);
        lblTgAtivo.appendChild(document.createTextNode(tUtils('Ativar avisos no Telegram', 'Enable Telegram alerts')));

        const rowTgCreds = document.createElement('div');
        rowTgCreds.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:5px;';
        const inputTgToken = document.createElement('input');
        inputTgToken.id = 'char-autografos-tg-token';
        inputTgToken.type = 'password';
        inputTgToken.placeholder = 'Bot Token';
        inputTgToken.value = cfgInicial.tgBotToken || '';
        inputTgToken.style.cssText = 'width:100%;padding:4px 6px;background:#12151d;color:#ffffff;border:1px solid #444c61;border-radius:5px;font-size:10.5px;box-sizing:border-box;';

        const inputTgChat = document.createElement('input');
        inputTgChat.id = 'char-autografos-tg-chat';
        inputTgChat.type = 'text';
        inputTgChat.placeholder = 'Chat ID';
        inputTgChat.value = cfgInicial.tgChatId || '';
        inputTgChat.style.cssText = 'width:100%;padding:4px 6px;background:#12151d;color:#ffffff;border:1px solid #444c61;border-radius:5px;font-size:10.5px;box-sizing:border-box;';
        rowTgCreds.appendChild(inputTgToken);
        rowTgCreds.appendChild(inputTgChat);

        const rowTgOpts = document.createElement('div');
        rowTgOpts.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;font-size:10px;color:#cbd5e1;';
        const lblTgConq = document.createElement('label');
        lblTgConq.style.cssText = 'display:inline-flex;align-items:center;gap:4px;cursor:pointer;';
        const chkTgConq = document.createElement('input');
        chkTgConq.id = 'char-autografos-tg-conq';
        chkTgConq.type = 'checkbox';
        chkTgConq.checked = Boolean(cfgInicial.tgNotifyConquistas);
        lblTgConq.appendChild(chkTgConq);
        lblTgConq.appendChild(document.createTextNode(tUtils('Conquistas', 'Achievements')));

        const lblTgMeta = document.createElement('label');
        lblTgMeta.style.cssText = 'display:inline-flex;align-items:center;gap:4px;cursor:pointer;';
        const chkTgMeta = document.createElement('input');
        chkTgMeta.id = 'char-autografos-tg-meta';
        chkTgMeta.type = 'checkbox';
        chkTgMeta.checked = Boolean(cfgInicial.tgNotifyMetaOuParada);
        lblTgMeta.appendChild(chkTgMeta);
        lblTgMeta.appendChild(document.createTextNode(tUtils('Meta / Parada', 'Goal / Stop')));

        rowTgOpts.appendChild(lblTgConq);
        rowTgOpts.appendChild(lblTgMeta);

        const btnTestarTg = document.createElement('button');
        btnTestarTg.id = 'char-autografos-tg-test';
        btnTestarTg.type = 'button';
        btnTestarTg.textContent = tUtils('📨 Testar Telegram', '📨 Test Telegram');
        btnTestarTg.style.cssText = 'width:100%;padding:4px 8px;background:#282f40;color:#e5e7eb;border:1px solid #454f69;border-radius:5px;font-size:10.5px;font-weight:700;cursor:pointer;';

        function persistirConfigTelegram() {
            salvarConfigAutografos({
                tgEnabled: Boolean(chkTgAtivo.checked),
                tgBotToken: String(inputTgToken.value || '').trim(),
                tgChatId: String(inputTgChat.value || '').trim(),
                tgNotifyConquistas: Boolean(chkTgConq.checked),
                tgNotifyMetaOuParada: Boolean(chkTgMeta.checked)
            });
        }

        [chkTgAtivo, chkTgConq, chkTgMeta].forEach(el => {
            el.onchange = persistirConfigTelegram;
        });
        [inputTgToken, inputTgChat].forEach(el => {
            el.onchange = persistirConfigTelegram;
        });

        btnTestarTg.onclick = async () => {
            persistirConfigTelegram();
            const cfg = lerConfigAutografos();
            btnTestarTg.disabled = true;
            try {
                await enviarMensagemTelegramAutografos(
                    cfg.tgBotToken,
                    cfg.tgChatId,
                    `✅ <b>Popmundo Utils · Coletor de Autógrafos</b>\n${escaparHtmlLocal(tUtils('Teste de conexão Telegram realizado com sucesso!', 'Telegram connection test succeeded!'))}`
                );
                registrarLog(tUtils('Teste do Telegram enviado com sucesso!', 'Telegram test message sent!'));
                atualizarStatusUI(tUtils('Telegram conectado com sucesso!', 'Telegram connected successfully!'), '#34d399');
            } catch (err) {
                const msg = err?.message || tUtils('Erro ao testar Telegram.', 'Telegram test error.');
                registrarLog(fmtUtils('Erro no teste do Telegram: {msg}', 'Telegram test error: {msg}', { msg }));
                atualizarStatusUI(msg, '#ef4444');
            } finally {
                btnTestarTg.disabled = false;
            }
        };

        bodyTg.appendChild(lblTgAtivo);
        bodyTg.appendChild(rowTgCreds);
        bodyTg.appendChild(rowTgOpts);
        bodyTg.appendChild(btnTestarTg);
        detailsTelegram.appendChild(bodyTg);

        const logArea = document.createElement('textarea');
        logArea.id = 'char-autografos-log';
        logArea.readOnly = true;
        logArea.placeholder = tUtils('Log das coletas em segundo plano...', 'Background collection log...');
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

        const tituloLogLivros = document.createElement('div');
        tituloLogLivros.id = 'char-autografos-livros-titulo';
        tituloLogLivros.textContent = tUtils('Livros (ID, status e cooldown)', 'Books (ID, status & cooldown)');
        tituloLogLivros.style.cssText = [
            'margin-top:8px',
            'margin-bottom:4px',
            'font-size:10px',
            'font-weight:700',
            'letter-spacing:0.3px',
            'color:#c4b5fd',
            'text-transform:uppercase'
        ].join(';');

        const logLivrosArea = document.createElement('textarea');
        logLivrosArea.id = 'char-autografos-log-livros';
        logLivrosArea.readOnly = true;
        logLivrosArea.textContent = tUtils('Nenhum livro utilizado ainda.', 'No books used yet.');
        logLivrosArea.style.cssText = [
            'width:100%',
            'height:56px',
            'background:#1e2330',
            'color:#e5e7eb',
            'border:1px solid #394157',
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

        btnIniciar.onclick = () => {
            if (continuaColeta) return;
            iniciarLoopColeta();
        };

        btnParar.onclick = () => {
            if (!continuaColeta) return;
            continuaColeta = false;
            salvarResumoAutografosSessao(autografosColetadosSessao);
            btnParar.disabled = true;
            btnParar.style.opacity = '0.55';
            atualizarStatusUI(tUtils('Parando coleta...', 'Stopping collection...'), '#f59e0b');
            registrarLog(tUtils('Parada solicitada pelo usuário...', 'Stop requested by user...'));
        };

        btnLimparBloqueados.onclick = () => {
            localStorage.removeItem(KEY_BLOCKED_CHARS);
            atualizarBotaoBloqueadosUI();
            registrarLog(tUtils('Lista "chars-block-itens" limpa com sucesso.', 'Blocked characters list cleared.'));
            atualizarStatusUI(tUtils('Lista de chars bloqueados limpa.', 'Blocked chars list cleared.'), '#7dd3fc');
        };

        corpo.appendChild(statusBox);
        corpo.appendChild(resumoGrid);
        corpo.appendChild(cardTotais);
        corpo.appendChild(cardProgresso);
        corpo.appendChild(boxMetas);
        corpo.appendChild(linhaBotoesPrincipais);
        corpo.appendChild(btnLimparBloqueados);
        corpo.appendChild(detailsTelegram);
        corpo.appendChild(logArea);
        corpo.appendChild(tituloLogLivros);
        corpo.appendChild(logLivrosArea);
        corpo.appendChild(rodapeAssinatura);

        painel.appendChild(cabecalho);
        painel.appendChild(corpo);
        alvoMontagem.appendChild(painel);

        atualizarProgressoConquistasUI();
        atualizarBotaoBloqueadosUI();
        if (timerLivrosCooldownId) clearInterval(timerLivrosCooldownId);
        timerLivrosCooldownId = setInterval(() => {
            if (!document.getElementById('char-autografos-log-livros')) {
                clearInterval(timerLivrosCooldownId);
                timerLivrosCooldownId = null;
                return;
            }
            if (registroLivros.size > 0) {
                renderizarLogLivros();
            }
        }, 1000);

        await verificarAutografosTotaisInicial();
        await detectarQuantidadeLivros();
        if (document.getElementById('char-coletor-autografos-painel')) {
            atualizarStatusUI(tUtils('Pronto para coletar autógrafos em segundo plano.', 'Ready to collect autographs in the background.'), '#a78bfa');
        }
    }

    function iniciarSegundoPlano() {
        iniciarObservadorNotificacoesAutografos();
    }

    function desmontar() {
        continuaColeta = false;
        if (timerLivrosCooldownId) {
            clearInterval(timerLivrosCooldownId);
            timerLivrosCooldownId = null;
        }
        const painel = document.getElementById('char-coletor-autografos-painel');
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

        iniciarObservadorNotificacoesAutografos();
        criarPainelColetorAutografos();

        const controlador = {
            desmontar() {
                desmontar();
            }
        };

        instanciaAtiva = controlador;
        return controlador;
    }

    return {
        id: 'char-coletor-autografos',
        get nome() {
            return tUtils('Char - Coletor de autógrafos', 'Char - Autograph collector');
        },
        get descricao() {
            return tUtils(
                'Coleta autógrafos automaticamente em segundo plano, controlando cooldown individual por livro e exibindo marcos de conquistas.',
                'Automatically collects autographs in the background, tracking individual book cooldowns and showing achievement milestones.'
            );
        },
        corDestaque: '#a78bfa',
        iniciarSegundoPlano,
        montar,
        desmontar,
        exportBackup() {
            return {
                blockedChars: obterCharsBloqueados()
            };
        },
        importBackup(data) {
            if (!data || !Array.isArray(data.blockedChars)) return false;
            const clean = Array.from(new Set(data.blockedChars.map(x => String(x || '').trim()).filter(Boolean)));
            try {
                localStorage.setItem(KEY_BLOCKED_CHARS, JSON.stringify(clean));
            } catch (_) {}
            return true;
        }
    };
}
