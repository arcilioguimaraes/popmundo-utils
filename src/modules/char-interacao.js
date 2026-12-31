import { tUtils, fmtUtils } from '../core/i18n.js';
import { criarBadgeIconeModulo } from '../core/window.js';
import { fetchComFilaGlobal } from '../core/request-queue.js';

// =========================================================================
// MÓDULO ISOLADO 7: Char - Interação (integralmente isolado, sem alterações)
// =========================================================================
export function criarModuloCharInteracao() {
    let onFecharCallback = null;
    let instanciaAtiva = null;

// Intervalos humanos diferenciados (jitter): leitura ágil (GET) x ação que altera estado (POST)
const DELAY_NAVEGACAO_MIN_MS = 950;
const DELAY_NAVEGACAO_MAX_MS = 1650;
const DELAY_POST_INTERACAO_MIN_MS = 1550;
const DELAY_POST_INTERACAO_MAX_MS = 2450;
const DELAY_LEITURA_PAGINAS_MIN_MS = 1300;
const DELAY_LEITURA_PAGINAS_MAX_MS = 2100;
const COOLDOWN_PADRAO_MS = 2000;
const COOLDOWN_MIN_MS = 900;

const MAX_INTERACOES_POR_CHAR = 4;
const KEY_AUTO_RELACOES = 'popmundo_interacao_auto_relacoes_v1';
const KEY_FORCAR_SHOW_100 = 'popmundo_interacao_forcar_100_v1';
const KEY_RESUMO_RELACOES = 'popmundo_interacao_resumo_relacoes_v1';
const KEY_COOLDOWN_INTERACAO = 'popmundo_interacao_cooldown_ms_v1';
const KEY_CHAR_INDEX_INTERACAO = 'popmundo_interacao_char_index_v1';

const INTERACOES_POPMUNDO = {
    friendly: [
        { id: 158, name: "Dançar o fish slapping" },
        { id: 69, name: "Contar segredos" },
        { id: 70, name: "Dar uma volta" },
        { id: 18, name: "Brincar com" },
        { id: 44, name: "Fazer massagem" },
        { id: 60, name: "High Five" },
        { id: 67, name: "Queda de braço" },
        { id: 66, name: "Trançar o cabelo" },
        { id: 63, name: "Tapinha nas costas" },
        { id: 1, name: "Cumprimentar" },
        { id: 3, name: "Conversar" },
        { id: 5, name: "Fazer graça" },
        { id: 65, name: "Fofocar" },
        { id: 51, name: "Consolar" },
        { id: 57, name: "Fraternizar" },
        { id: 68, name: "Dar conselhos" },
        { id: 62, name: "Dizer o que pensa" },
        { id: 34, name: "Ter uma discussão profunda" },
        { id: 55, name: "Aperto de mão" },
        { id: 59, name: "Passar um tempo junto" },
        { id: 8, name: "Abraçar" },
        { id: 56, name: "Beijar o rosto" },
        { id: 21, name: "Cantar para" },
        { id: 4, name: "Contar piada" },
        { id: 24, name: "Ligar para papear" },
        { id: 171, name: "Ligar para agradecer" },
        { id: 26, name: "Passar trote" },
        { id: 121, name: "Fofocar ao telefone" },
        { id: 58, name: "Mandar foto engraçada por MMS" },
        { id: 61, name: "Mandar mensagem no celular" },
        { id: 98, name: "Falar sobre hobbies" },
        { id: 99, name: "Esconde-esconde" },
        { id: 93, name: "Pegar no colo" },
        { id: 95, name: "Trocar as fraldas" },
        { id: 6, name: "Gugu-dadá" },
        { id: 96, name: "Cantar uma canção de ninar" },
        { id: 103, name: "Beijinho na testa" },
        { id: 91, name: "Olhar" },
        { id: 90, name: "Balbuciar" },
        { id: 92, name: "Sorrir alegremente" },
        { id: 33, name: "Fazer uma mágica divertida" }
    ],
    romance: [
        { id: 10, name: 'Beijar apaixonadamente' },
        { id: 77, name: 'Dizer eu amo você' },
        { id: 20, name: 'Dar uns tapinhas...' },
        { id: 76, name: 'Contar piada safada' },
        { id: 30, name: 'Acariciar' },
        { id: 9, name: 'Beijar' },
        { id: 75, name: 'Louvar' },
        { id: 161, name: 'Piscar' },
        { id: 14, name: 'Elogiar' },
        { id: 71, name: 'Você vem sempre aqui?' },
        { id: 13, name: 'Rapidinha' },
        { id: 64, name: 'Envolver' },
        { id: 12, name: 'Fazer cócegas' },
        { id: 165, name: 'Ligação Romântica' },
        { id: 25, name: 'Ligação safadinha' },
        { id: 74, name: 'Flertar por SMS' },
        { id: 73, name: 'Ligar para flertar' },
        { id: 19, name: 'Sexo tântrico' },
        { id: 11, name: 'Fazer amor' },
        { id: 164, name: 'Desfrutar do Kobe Sutra' }
    ]
};

function lerValor(chave, padrao) {
    try {
        if (typeof GM_getValue === 'function') {
            const val = GM_getValue(chave, null);
            if (val !== null && val !== undefined) return val;
        }
    } catch (e) {}
    try {
        const ls = localStorage.getItem(chave);
        if (ls !== null) return ls;
    } catch (e) {}
    return padrao;
}

function gravarValor(chave, valor) {
    try {
        if (typeof GM_setValue === 'function') {
            GM_setValue(chave, valor);
        }
    } catch (e) {}
    try {
        localStorage.setItem(chave, valor);
    } catch (e) {}
}

function lerCooldownInteracaoMs() {
    const bruto = Number(lerValor(KEY_COOLDOWN_INTERACAO, COOLDOWN_PADRAO_MS));
    if (!Number.isFinite(bruto) || bruto < COOLDOWN_MIN_MS) {
        return COOLDOWN_PADRAO_MS;
    }
    return Math.round(bruto);
}

function gravarCooldownInteracaoMs(ms) {
    const val = Math.max(COOLDOWN_MIN_MS, Math.round(Number(ms) || COOLDOWN_PADRAO_MS));
    gravarValor(KEY_COOLDOWN_INTERACAO, String(val));
    return val;
}

function obterFaixaCooldownEscalado(minBase, maxBase, pisoMin = 650) {
    const atualMs = lerCooldownInteracaoMs();
    const fator = atualMs / COOLDOWN_PADRAO_MS;
    const min = Math.max(pisoMin, Math.round(minBase * fator));
    const max = Math.max(min + 100, Math.round(maxBase * fator));
    return [min, max];
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function tempoHumanoAleatorio(minMs, maxMs) {
    const min = Math.max(650, Number(minMs) || DELAY_NAVEGACAO_MIN_MS);
    const max = Math.max(min + 100, Number(maxMs) || DELAY_NAVEGACAO_MAX_MS);
    return Math.floor(min + Math.random() * (max - min + 1));
}

async function aguardarRitmoHumano(minMs = DELAY_NAVEGACAO_MIN_MS, maxMs = DELAY_NAVEGACAO_MAX_MS) {
    await sleep(tempoHumanoAleatorio(minMs, maxMs));
}

function parseHTML(html) {
    return new DOMParser().parseFromString(html, 'text/html');
}

function limparTexto(el) {
    return el ? el.textContent.replace(/\s+/g, ' ').trim() : '';
}

function coletarDadosFormulario(doc, form, valoresExtras = {}) {
    const body = new URLSearchParams();
    const campos = form.querySelectorAll('input, select, textarea');
    campos.forEach(el => {
        const nome = el.getAttribute('name');
        if (!nome || el.disabled) return;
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
        '__EVENTVALIDATION'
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

function resolverReferrerValido(referrerUrl) {
    try {
        const candidato = referrerUrl || window.location.href;
        const u = new URL(candidato, window.location.href);
        if (u.origin === window.location.origin) {
            return u.href;
        }
    } catch (e) {}
    return window.location.href;
}

async function buscarPaginaComUrlBackground(url, referrerUrl) {
    const ref = resolverReferrerValido(referrerUrl);
    const res = await fetchComFilaGlobal(url, {
        method: 'GET',
        credentials: 'include',
        referrer: ref,
        referrerPolicy: 'strict-origin-when-cross-origin',
        headers: {
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
        }
    }, { minGapMs: 850, retryOnRateLimit: true });
    if (res.status === 429 || res.status === 503) {
        throw new Error(fmtUtils('Servidor limitou requisições (HTTP {status}). Execução pausada com segurança.', 'Server rate-limited requests (HTTP {status}). Execution paused safely.', { status: res.status }));
    }
    if (!res.ok) {
        throw new Error(fmtUtils('Falha ao abrir página (HTTP {status})', 'Failed to open page (HTTP {status})', { status: res.status }));
    }
    const html = await res.text();
    return { html, urlFinal: res.url || url };
}

async function enviarFormularioBackground(url, body, referrerUrl) {
    const ref = resolverReferrerValido(referrerUrl);
    const res = await fetchComFilaGlobal(url, {
        method: 'POST',
        credentials: 'include',
        referrer: ref,
        referrerPolicy: 'strict-origin-when-cross-origin',
        headers: {
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: body.toString()
    }, { minGapMs: 900, retryOnRateLimit: false });
    if (res.status === 429 || res.status === 503) {
        throw new Error(fmtUtils('Servidor limitou requisições (HTTP {status}). Execução pausada com segurança.', 'Server rate-limited requests (HTTP {status}). Execution paused safely.', { status: res.status }));
    }
    if (!res.ok) {
        throw new Error(fmtUtils('Falha ao enviar ação (HTTP {status})', 'Failed to submit action (HTTP {status})', { status: res.status }));
    }
    const html = await res.text();
    return { html, urlFinal: res.url || url };
}

// =========================================================================
// MÓDULO: Char - Interação (motor otimizado via fetch, sem iframe)
// =========================================================================

let charAtualInteracao = null;
let logInteracaoIdx = 0;
let inicializarMotorInteracaoRodou = false;
let leituraPreviaEmAndamento = false;
let execucaoInteracoesEmAndamento = false;
let execucaoAbortada = false;
let controleSaidaRelacoesInstalado = false;
let veioDaPaginaRelacoes = false;

function ehRotaRelacoes(urlOuPath) {
    const texto = String(urlOuPath || '');
    return /\/World\/Popmundo\.aspx\/Character\/Relations/i.test(texto) || /\/Character\/Relations(?:\/|$|\?|#)/i.test(texto);
}

function fecharCharInteracaoStandalone() {
    execucaoAbortada = true;
    execucaoInteracoesEmAndamento = false;
    pararInteracaoFlag();
    removerPainelCharInteracao();
}

function verificarSaidaPaginaRelacoes(proximaUrl) {
    const pathnameAtual = window.location.pathname || '';
    const estavaEmRelacoes = ehRotaRelacoes(pathnameAtual) || veioDaPaginaRelacoes;
    if (!estavaEmRelacoes) return false;

    if (proximaUrl) {
        try {
            const urlObj = new URL(proximaUrl, window.location.href);
            if (!ehRotaRelacoes(urlObj.pathname)) {
                fecharCharInteracaoStandalone();
                return true;
            }
        } catch (e) {
            if (!ehRotaRelacoes(proximaUrl)) {
                fecharCharInteracaoStandalone();
                return true;
            }
        }
        return false;
    }

    if (!ehRotaRelacoes(pathnameAtual)) {
        fecharCharInteracaoStandalone();
        return true;
    }
    return false;
}

function instalarControleSaidaRelacoes() {
    if (controleSaidaRelacoesInstalado) return;
    controleSaidaRelacoesInstalado = true;

    if (ehRotaRelacoes(window.location.pathname)) {
        veioDaPaginaRelacoes = true;
    }

    document.addEventListener('click', evt => {
        if (!veioDaPaginaRelacoes && !ehRotaRelacoes(window.location.pathname)) return;
        const link = evt.target && evt.target.closest ? evt.target.closest('a[href]') : null;
        if (!link) return;
        const href = link.getAttribute('href') || '';
        if (!href || href.startsWith('#') || /^javascript:/i.test(href)) return;
        verificarSaidaPaginaRelacoes(href);
    }, true);

    const originalPushState = history.pushState;
    history.pushState = function (...args) {
        const res = originalPushState.apply(this, args);
        verificarSaidaPaginaRelacoes(args[2] || window.location.href);
        return res;
    };

    const originalReplaceState = history.replaceState;
    history.replaceState = function (...args) {
        const res = originalReplaceState.apply(this, args);
        verificarSaidaPaginaRelacoes(args[2] || window.location.href);
        return res;
    };

    window.addEventListener('popstate', () => {
        verificarSaidaPaginaRelacoes(window.location.href);
    });

    window.addEventListener('hashchange', () => {
        verificarSaidaPaginaRelacoes(window.location.href);
    });
}

function atualizarEstadoBotaoPararInteracoes() {
    const btn = document.getElementById('char-interacao-btn-parar');
    const ativo = isInteracaoIniciada() || execucaoInteracoesEmAndamento;
    if (btn) {
        btn.disabled = !ativo;
        if (ativo) {
            btn.style.opacity = '1';
            btn.style.cursor = 'pointer';
            btn.style.background = '#7f1d1d';
            btn.style.color = '#fef2f2';
            btn.style.borderColor = '#ef4444';
        } else {
            btn.style.opacity = '0.45';
            btn.style.cursor = 'not-allowed';
            btn.style.background = '#2a2026';
            btn.style.color = '#9ca3af';
            btn.style.borderColor = '#4b363d';
        }
    }
    const btnIniciar = document.getElementById('char-interacao-btn-iniciar');
    if (btnIniciar) {
        btnIniciar.disabled = ativo;
        btnIniciar.textContent = ativo
            ? tUtils('Interagindo...', 'Interacting...')
            : tUtils('Iniciar', 'Start');
        if (ativo) {
            btnIniciar.style.opacity = '0.45';
            btnIniciar.style.cursor = 'not-allowed';
        } else {
            btnIniciar.style.opacity = '1';
            btnIniciar.style.cursor = 'pointer';
        }
    }
}

function atualizarEstadoBotaoIniciarGui(emExecucao) {
    const btnStart = document.getElementById('interact-script-start');
    if (btnStart) {
        btnStart.disabled = Boolean(emExecucao);
        btnStart.textContent = emExecucao
            ? tUtils('Script em execução, aguarde ou clique em "Parar interações"...', 'Script running, wait or click "Stop interactions"...')
            : tUtils('Iniciar', 'Start');
    }
    atualizarEstadoBotaoPararInteracoes();
}

function extrairCharIdDeDocOuUrl(docRoot, urlStr) {
    const root = docRoot || document;
    const fonteUrl = urlStr || (root === document ? (window.location.href || '') : '');

    const mUrl = fonteUrl.match(/\/Character\/(?:Relations\/)?(\d+)(?:$|[?#])/i);
    if (mUrl && mUrl[1]) {
        return String(mUrl[1]).trim();
    }

    const idHolder = root.querySelector('.idHolder');
    const txtHolder = idHolder ? limparTexto(idHolder) : '';
    if (/^\d+$/.test(txtHolder)) {
        return txtHolder.trim();
    }

    const linksRelMenu = Array.from(root.querySelectorAll('a[href*="/World/Popmundo.aspx/Character/Relations/"]'));
    for (const a of linksRelMenu) {
        const hrefRel = a.getAttribute('href') || '';
        const mRel = hrefRel.match(/\/Character\/Relations\/(\d+)(?:$|[?#])/i);
        if (mRel && mRel[1]) {
            return String(mRel[1]).trim();
        }
    }

    const linkCharMenu = root.querySelector('#mnuCharacter a[href*="/World/Popmundo.aspx/Character/"], a[href*="/World/Popmundo.aspx/Character/"]');
    if (linkCharMenu) {
        const hrefChar = linkCharMenu.getAttribute('href') || '';
        const mMenu = hrefChar.match(/\/Character\/(\d+)(?:$|[?#])/i);
        if (mMenu && mMenu[1]) {
            return String(mMenu[1]).trim();
        }
    }

    return null;
}

function obterCharAtualInteracao(docRoot, urlStr) {
    const detectado = extrairCharIdDeDocOuUrl(docRoot, urlStr);
    if (detectado) {
        charAtualInteracao = String(detectado).trim();
        gravarValor('popmundo_interacao_currentCharacterId', charAtualInteracao);
        return charAtualInteracao;
    }
    if (!charAtualInteracao) {
        const salvo = lerValor('popmundo_interacao_currentCharacterId', null);
        if (salvo && String(salvo) !== 'null') {
            charAtualInteracao = String(salvo).trim();
        }
    }
    return charAtualInteracao;
}

function normalizarPrioridade(valor) {
    const limpo = String(valor || '').trim().toLowerCase();
    if (limpo === 'friendly' || limpo === 'amizade') return 'friendly';
    if (limpo === 'romance' || limpo === 'amor') return 'romance';
    if (limpo === 'skip' || limpo === 'pular') return 'skip';
    return null;
}

function rotuloPrioridade(valor) {
    const norm = normalizarPrioridade(valor);
    if (norm === 'friendly') return tUtils('amizade', 'friendship');
    if (norm === 'romance') return tUtils('amor', 'romance');
    if (norm === 'skip') return tUtils('pular', 'skip');
    return '';
}

function obterPreferenciaCharInteracao(targetUserId, charIdOverride) {
    const charId = String(charIdOverride || obterCharAtualInteracao() || 'default').trim();
    const uid = String(targetUserId).trim();
    const chavesCandidatas = [
        `${charId}-interact-${uid}`,
        `default-interact-${uid}`
    ];

    for (const chave of chavesCandidatas) {
        try {
            if (typeof GM_getValue === 'function') {
                const gmVal = normalizarPrioridade(GM_getValue(chave, null));
                if (gmVal) {
                    if (chave !== `${charId}-interact-${uid}` && charId !== 'default') {
                        gravarPreferenciaCharInteracao(uid, gmVal, charId);
                    }
                    return gmVal;
                }
            }
        } catch (e) {}

        try {
            const lsVal = normalizarPrioridade(localStorage.getItem(chave));
            if (lsVal) {
                if (chave !== `${charId}-interact-${uid}` && charId !== 'default') {
                    gravarPreferenciaCharInteracao(uid, lsVal, charId);
                }
                return lsVal;
            }
        } catch (e) {}

        const direto = normalizarPrioridade(lerValor(chave, null));
        if (direto) {
            if (chave !== `${charId}-interact-${uid}` && charId !== 'default') {
                gravarPreferenciaCharInteracao(uid, direto, charId);
            }
            return direto;
        }
    }

    return null;
}

function registrarCharNoIndiceInteracao(charId) {
    const cid = String(charId || '').trim();
    if (!cid) return;
    try {
        const raw = lerValor(KEY_CHAR_INDEX_INTERACAO, null) || localStorage.getItem(KEY_CHAR_INDEX_INTERACAO);
        const lista = raw ? (typeof raw === 'string' ? JSON.parse(raw) : raw) : [];
        const limpos = Array.isArray(lista) ? lista.map(String) : [];
        if (!limpos.includes(cid)) {
            limpos.push(cid);
            gravarValor(KEY_CHAR_INDEX_INTERACAO, JSON.stringify(limpos));
        }
    } catch (_) {}
}

function gravarPreferenciaCharInteracao(targetUserId, valor, charIdOverride) {
    const normalizado = normalizarPrioridade(valor);
    if (!normalizado) return;
    const charId = String(charIdOverride || obterCharAtualInteracao() || 'default').trim();
    const uid = String(targetUserId).trim();
    const chave = `${charId}-interact-${uid}`;
    registrarCharNoIndiceInteracao(charId);
    gravarValor(chave, normalizado);
    try {
        localStorage.setItem(chave, normalizado);
    } catch (e) {}
    try {
        if (typeof GM_setValue === 'function') {
            GM_setValue(chave, normalizado);
        }
    } catch (e) {}
}

function chaveEscopoChar(baseKey, charIdOverride) {
    const cid = String(charIdOverride || obterCharAtualInteracao() || 'default').trim();
    return `${baseKey}_${cid}`;
}

function isInteracaoIniciada() {
    const val = localStorage.getItem('interactScriptStarted');
    return val === 'true' || val === '1';
}

function iniciarInteracaoFlag(totalGeral, charIdOverride) {
    const cid = String(charIdOverride || obterCharAtualInteracao() || 'default').trim();
    localStorage.removeItem(chaveEscopoChar('popmundo_interacao_finalizado_msg', cid));
    localStorage.setItem('interactScriptStarted', 'true');
    localStorage.setItem('popmundo_interacao_processados_acumulado', '0');
    localStorage.setItem('popmundo_interacao_ultima_pagina_contada', '');
    if (typeof totalGeral === 'number' && totalGeral > 0) {
        localStorage.setItem(chaveEscopoChar('popmundo_interacao_total_geral', cid), String(totalGeral));
    }
    atualizarEstadoBotaoPararInteracoes();
}

function pararInteracaoFlag(charIdOverride) {
    const cid = String(charIdOverride || obterCharAtualInteracao() || 'default').trim();
    localStorage.removeItem('interactScriptStarted');
    localStorage.removeItem('interactScriptPage');
    localStorage.removeItem('popmundo_interacao_progresso');
    localStorage.removeItem('popmundo_interacao_processados_acumulado');
    localStorage.removeItem('popmundo_interacao_total_geral');
    localStorage.removeItem(chaveEscopoChar('popmundo_interacao_total_geral', cid));
    localStorage.removeItem('popmundo_interacao_ultima_pagina_contada');
    localStorage.removeItem('interact-moved-target');
    localStorage.removeItem('interact-moved-loc');
    atualizarEstadoBotaoPararInteracoes();
}

function salvarProgressoInteracao(atual, total) {
    localStorage.setItem('popmundo_interacao_progresso', JSON.stringify({
        atual: Number(atual) || 0,
        total: Number(total) || 0
    }));
}

function lerProgressoInteracao() {
    try {
        const raw = localStorage.getItem('popmundo_interacao_progresso');
        if (!raw) return { atual: 0, total: 0 };
        const parsed = JSON.parse(raw);
        return {
            atual: Number(parsed.atual) || 0,
            total: Number(parsed.total) || 0
        };
    } catch (e) {
        return { atual: 0, total: 0 };
    }
}

function salvarResumoListaRelacoes(resumo, charIdOverride) {
    const cid = String(charIdOverride || (resumo && resumo.charId) || obterCharAtualInteracao() || 'default').trim();
    registrarCharNoIndiceInteracao(cid);
    const payload = Object.assign({}, resumo, { charId: cid });
    const chave = chaveEscopoChar(KEY_RESUMO_RELACOES, cid);
    gravarValor(chave, JSON.stringify(payload));
    try {
        localStorage.setItem(chave, JSON.stringify(payload));
    } catch (e) {}
}

function lerResumoListaRelacoes(charIdOverride) {
    try {
        const cid = String(charIdOverride || obterCharAtualInteracao() || 'default').trim();
        const chave = chaveEscopoChar(KEY_RESUMO_RELACOES, cid);
        const raw = lerValor(chave, null) || localStorage.getItem(chave);
        if (!raw || raw === 'null') return null;
        const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
        if (!parsed || typeof parsed !== 'object') return null;
        const idsChars = Array.isArray(parsed.idsChars) ? parsed.idsChars.map(Number).filter(Boolean) : [];
        const baseCounts = idsChars.length > 0
            ? calcularTotaisPorIds(idsChars, cid)
            : {
                charId: cid,
                idsChars: [],
                totalChars: Number(parsed.totalChars) || 0,
                friendly: Number(parsed.friendly) || 0,
                romance: Number(parsed.romance) || 0,
                skip: Number(parsed.skip) || 0
            };
        return baseCounts;
    } catch (e) {
        return null;
    }
}

function extrairPrioridadeNaLinha(tr, charId) {
    if (!tr) return null;

    const sel = tr.querySelector('select.interaction-type, select[data-id]');
    if (sel) {
        const valDireto = normalizarPrioridade(sel.value);
        if (valDireto) return valDireto;

        const optSelected = sel.querySelector('option[selected]');
        if (optSelected) {
            const valOpt = normalizarPrioridade(optSelected.value || optSelected.textContent);
            if (valOpt) return valOpt;
        }
    }

    const selectsLinha = Array.from(tr.querySelectorAll('select'));
    for (const s of selectsLinha) {
        const opcoes = Array.from(s.options).map(o => (o.value || o.textContent || '').trim().toLowerCase());
        if (
            opcoes.includes('friendly') || opcoes.includes('amizade') ||
            opcoes.includes('romance') || opcoes.includes('amor') ||
            opcoes.includes('skip') || opcoes.includes('pular')
        ) {
            const valS = normalizarPrioridade(s.value);
            if (valS) return valS;
            const optSel = s.querySelector('option[selected]');
            if (optSel) {
                const valO = normalizarPrioridade(optSel.value || optSel.textContent);
                if (valO) return valO;
            }
        }
    }

    let uid = 0;
    tr.querySelectorAll('a[href*="/Character/"]').forEach(a => {
        const href = a.getAttribute('href') || '';
        if (/\/Character\/Relations\//i.test(href)) return;
        const m = href.match(/\/Character\/(\d+)(?:$|[?#])/i);
        if (m && m[1]) uid = Number(m[1]);
    });
    if (!uid && sel && sel.getAttribute('data-id')) {
        uid = Number(sel.getAttribute('data-id')) || 0;
    }
    if (uid) {
        return obterPreferenciaCharInteracao(uid, charId);
    }

    return null;
}

function extrairItensRelacoesDaTabela(docRoot, charId) {
    const root = docRoot || document;
    const idEfetivo = String(charId || obterCharAtualInteracao(root) || 'default').trim();
    const itens = [];
    const vistos = new Set();

    const tabelas = Array.from(root.querySelectorAll('table.data'));
    for (const tabela of tabelas) {
        if (tabela.id === 'batutu-output') continue;

        tabela.querySelectorAll('tbody tr').forEach(tr => {
            if (tr.id === 'batutu-output' || tr.closest('#batutu-output')) return;

            let uid = 0;
            tr.querySelectorAll('a[href*="/Character/"]').forEach(a => {
                const href = a.getAttribute('href') || '';
                if (/\/Character\/Relations\//i.test(href)) return;
                const m = href.match(/\/Character\/(\d+)(?:$|[?#])/i);
                if (m && m[1]) {
                    uid = Number(m[1]);
                }
            });

            const sel = tr.querySelector('select.interaction-type[data-id], select[data-id]');
            if (!uid && sel && sel.getAttribute('data-id')) {
                uid = Number(sel.getAttribute('data-id')) || 0;
            }

            if (!uid) return;

            const chave = String(uid);
            if (vistos.has(chave)) return;
            vistos.add(chave);

            const prioridade = extrairPrioridadeNaLinha(tr, idEfetivo);
            if (prioridade) {
                gravarPreferenciaCharInteracao(uid, prioridade, idEfetivo);
            }

            itens.push({
                id: uid,
                chave,
                prioridade: prioridade || obterPreferenciaCharInteracao(uid, idEfetivo) || null
            });
        });
    }

    return itens;
}

function extrairIdsCharsDaTabela(docRoot) {
    return extrairItensRelacoesDaTabela(docRoot)
        .map(item => item.id)
        .filter(Boolean);
}

function sincronizarPrioridadesDoDocumentoNaMemoria(docRoot, charId) {
    extrairItensRelacoesDaTabela(docRoot, charId);
}

function calcularTotaisPorItens(itens, charId) {
    const idEfetivo = String(charId || obterCharAtualInteracao() || 'default').trim();
    let friendly = 0;
    let romance = 0;
    let skip = 0;
    const idsChars = [];

    itens.forEach(item => {
        const uid = Number(item.id) || 0;
        if (uid && !idsChars.includes(uid)) {
            idsChars.push(uid);
        }
        const pref = normalizarPrioridade(item.prioridade) || (uid ? obterPreferenciaCharInteracao(uid, idEfetivo) : null);
        if (pref === 'friendly') friendly++;
        else if (pref === 'romance') romance++;
        else if (pref === 'skip') skip++;
    });

    return {
        charId: idEfetivo,
        idsChars,
        totalChars: idsChars.length > 0 ? idsChars.length : itens.length,
        friendly,
        romance,
        skip
    };
}

function calcularTotaisPorIds(idsChars, charId) {
    const itens = (idsChars || []).map(uid => ({
        id: Number(uid) || 0,
        prioridade: obterPreferenciaCharInteracao(uid, charId)
    }));
    return calcularTotaisPorItens(itens, charId);
}

function contarCategoriasRelacionamentos() {
    const charAtual = String(obterCharAtualInteracao(document, window.location.href) || 'default').trim();
    const resumoSalvo = lerResumoListaRelacoes(charAtual);
    if (resumoSalvo && resumoSalvo.charId === charAtual && resumoSalvo.totalChars > 0) {
        return resumoSalvo;
    }

    const itensTabela = extrairItensRelacoesDaTabela(document, charAtual);
    if (itensTabela.length > 0) {
        sincronizarPrioridadesDoDocumentoNaMemoria(document, charAtual);
        const calculado = calcularTotaisPorItens(itensTabela, charAtual);
        salvarResumoListaRelacoes(calculado, charAtual);
        return calculado;
    }

    return {
        charId: charAtual,
        idsChars: [],
        totalChars: 0,
        friendly: 0,
        romance: 0,
        skip: 0
    };
}

function obterTotalGeralInteracao() {
    const charAtual = String(obterCharAtualInteracao(document, window.location.href) || 'default').trim();
    const salvoTotal = Number(localStorage.getItem(chaveEscopoChar('popmundo_interacao_total_geral', charAtual)) || 0);
    const counts = contarCategoriasRelacionamentos();
    if (counts.totalChars > 0) {
        return counts.totalChars;
    }
    return salvoTotal;
}

function atualizarJanelaStatusInteracao(mensagemCustomizada) {
    const statusEl = document.getElementById('char-interacao-status-texto');
    const contadoresEl = document.getElementById('char-interacao-contadores-texto');
    atualizarEstadoBotaoPararInteracoes();
    if (!statusEl && !contadoresEl) return;

    const prog = lerProgressoInteracao();
    const counts = contarCategoriasRelacionamentos();
    const totalGeral = obterTotalGeralInteracao() || counts.totalChars || prog.total || 0;

    if (statusEl) {
        if (mensagemCustomizada) {
            statusEl.textContent = mensagemCustomizada;
            statusEl.style.color = '#7dd3fc';
        } else if (!isInteracaoIniciada() && !execucaoInteracoesEmAndamento) {
            const charStatus = String(obterCharAtualInteracao(document, window.location.href) || 'default').trim();
            const foiFinalizado = localStorage.getItem(chaveEscopoChar('popmundo_interacao_finalizado_msg', charStatus)) === '1';
            if (foiFinalizado) {
                statusEl.textContent = tUtils('Script finalizado', 'Script finished');
                statusEl.style.color = '#34d399';
            } else {
                statusEl.textContent = tUtils('Interação ainda não iniciada', 'Interaction not started yet');
                statusEl.style.color = '#e5e7eb';
            }
        } else {
            const atual = Math.min(prog.atual, totalGeral > 0 ? totalGeral : prog.atual);
            statusEl.textContent = fmtUtils('Andamento: {atual}/{total}', 'Progress: {atual}/{total}', { atual, total: totalGeral });
            statusEl.style.color = '#34d399';
        }
    }

    if (contadoresEl) {
        contadoresEl.innerHTML = [
            `<div style="margin-bottom:4px;"><strong style="color:#cbd5e1;">${tUtils('Total na lista:', 'Total in list:')}</strong> ${counts.totalChars}</div>`,
            `<div style="margin-bottom:3px;"><strong style="color:#7dd3fc;">${tUtils('amizade:', 'friendship:')}</strong> ${counts.friendly}</div>`,
            `<div style="margin-bottom:3px;"><strong style="color:#f472b6;">${tUtils('amor:', 'romance:')}</strong> ${counts.romance}</div>`,
            `<div><strong style="color:#fde68a;">${tUtils('pular:', 'skip:')}</strong> ${counts.skip}</div>`
        ].join('');
    }
}

function criarJanelaStatusInteracaoDireita(alvoMontagem) {
    if (document.getElementById('char-interacao-status-painel')) {
        atualizarJanelaStatusInteracao();
        return true;
    }

    const painel = document.createElement('div');
    painel.id = 'char-interacao-status-painel';
    painel.style.cssText = [
        'position:fixed',
        'top:16px',
        'right:16px',
        'z-index:2147483647',
        'width:280px',
        'max-width:calc(100vw - 32px)',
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

    const dot = criarBadgeIconeModulo('🤝', '#f472b6');

    const titulo = document.createElement('span');
    titulo.classList?.add('pmw-shell-title');
    titulo.textContent = tUtils('Char - Interação', 'Char - Interaction');
    titulo.style.cssText = 'font-size:13px;font-weight:700;color:#ffffff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';

    const dirControles = document.createElement('div');
    dirControles.style.cssText = 'display:flex;align-items:center;gap:5px;flex-shrink:0;';

    const btnMin = document.createElement('button');
    btnMin.classList?.add('pmw-shell-btn', 'pmw-shell-min');
    btnMin.type = 'button';
    btnMin.textContent = '−';
    btnMin.title = tUtils('Minimizar ou expandir janela de status', 'Minimize or expand status window');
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
    statusBox.id = 'char-interacao-status-texto';
    statusBox.textContent = tUtils('Interação ainda não iniciada', 'Interaction not started yet');
    statusBox.style.cssText = [
        'background:#232836',
        'border:1px solid #394157',
        'border-left:3px solid #f472b6',
        'border-radius:7px',
        'padding:8px 10px',
        'font-size:12px',
        'font-weight:700',
        'color:#ffffff'
    ].join(';');

    const espacoContadores = document.createElement('div');
    espacoContadores.style.cssText = 'height:12px;';

    const contadoresBox = document.createElement('div');
    contadoresBox.id = 'char-interacao-contadores-texto';
    contadoresBox.style.cssText = [
        'background:#1e2330',
        'border:1px solid #2f364a',
        'border-radius:8px',
        'padding:8px 10px',
        'font-size:11px',
        'color:#f3f4f6'
    ].join(';');

    const espacoBtnAtualizar = document.createElement('div');
    espacoBtnAtualizar.style.cssText = 'height:8px;';

    const btnAtualizarContagem = document.createElement('button');
    btnAtualizarContagem.id = 'char-interacao-btn-atualizar-contagem';
    btnAtualizarContagem.type = 'button';
    btnAtualizarContagem.textContent = tUtils('Atualizar contagem de páginas', 'Update page count');
    btnAtualizarContagem.style.cssText = [
        'width:100%',
        'padding:6px 10px',
        'border-radius:7px',
        'font-size:11px',
        'font-weight:700',
        'cursor:pointer',
        'background:#1e293b',
        'color:#7dd3fc',
        'border:1px solid #38bdf8'
    ].join(';');

    btnAtualizarContagem.onclick = () => {
        if (leituraPreviaEmAndamento || execucaoInteracoesEmAndamento) return;
        sincronizarContagemRelacoesNaPaginaAtual();
    };

    const espacoCooldown = document.createElement('div');
    espacoCooldown.style.cssText = 'height:10px;';

    const cooldownBox = document.createElement('div');
    cooldownBox.id = 'char-interacao-cooldown-box';
    cooldownBox.className = 'pmw-card';
    cooldownBox.style.cssText = [
        'background:#1e2330',
        'border:1px solid #2f364a',
        'border-radius:8px',
        'overflow:hidden',
        'font-size:11px',
        'color:#f3f4f6'
    ].join(';');

    const cooldownHdr = document.createElement('div');
    cooldownHdr.id = 'char-interacao-cooldown-toggle';
    cooldownHdr.setAttribute('role', 'button');
    cooldownHdr.setAttribute('tabindex', '0');
    cooldownHdr.style.cssText = [
        'display:flex',
        'align-items:center',
        'justify-content:space-between',
        'gap:6px',
        'padding:7px 10px',
        'cursor:pointer',
        'user-select:none'
    ].join(';');

    const cooldownHdrLeft = document.createElement('div');
    cooldownHdrLeft.style.cssText = 'display:flex;align-items:center;gap:6px;min-width:0;flex-wrap:wrap;';

    const cooldownTitulo = document.createElement('strong');
    cooldownTitulo.textContent = tUtils('Cooldown:', 'Cooldown:');
    cooldownTitulo.style.cssText = 'font-size:11.5px;font-weight:700;color:#e5e7eb;';

    const cooldownAtualLbl = document.createElement('span');
    cooldownAtualLbl.id = 'char-interacao-cooldown-atual';
    cooldownAtualLbl.style.cssText = 'font-size:10.5px;font-weight:700;color:#7dd3fc;';

    const cooldownChevron = document.createElement('span');
    cooldownChevron.id = 'char-interacao-cooldown-chevron';
    cooldownChevron.textContent = '▸';
    cooldownChevron.style.cssText = 'font-size:11px;font-weight:700;color:#7dd3fc;flex-shrink:0;';

    cooldownHdrLeft.appendChild(cooldownTitulo);
    cooldownHdrLeft.appendChild(cooldownAtualLbl);
    cooldownHdr.appendChild(cooldownHdrLeft);
    cooldownHdr.appendChild(cooldownChevron);

    const cooldownBody = document.createElement('div');
    cooldownBody.id = 'char-interacao-cooldown-body';
    cooldownBody.style.cssText = 'display:none;padding:0 10px 8px 10px;border-top:1px solid #2f364a;flex-direction:column;gap:6px;';

    const cooldownRow = document.createElement('div');
    cooldownRow.style.cssText = 'display:flex;align-items:center;gap:5px;margin-top:8px;';

    const cooldownInput = document.createElement('input');
    cooldownInput.id = 'char-interacao-cooldown-input';
    cooldownInput.type = 'number';
    cooldownInput.min = String(COOLDOWN_MIN_MS);
    cooldownInput.step = '100';
    cooldownInput.value = String(lerCooldownInteracaoMs());
    cooldownInput.style.cssText = [
        'flex:1',
        'min-width:0',
        'padding:4px 6px',
        'background:#12151d',
        'color:#ffffff',
        'border:1px solid #3c4459',
        'border-radius:5px',
        'font-size:11px',
        'box-sizing:border-box'
    ].join(';');

    const cooldownUnit = document.createElement('span');
    cooldownUnit.textContent = 'ms';
    cooldownUnit.style.cssText = 'font-size:10.5px;font-weight:600;color:#94a3b8;flex-shrink:0;';

    const btnSalvarCooldown = document.createElement('button');
    btnSalvarCooldown.id = 'char-interacao-cooldown-save';
    btnSalvarCooldown.type = 'button';
    btnSalvarCooldown.textContent = tUtils('Salvar', 'Save');
    btnSalvarCooldown.style.cssText = 'padding:4px 8px;border-radius:5px;font-size:10.5px;font-weight:700;cursor:pointer;background:#1e3a5f;color:#e0f2fe;border:1px solid #38bdf8;flex-shrink:0;';

    const btnPadraoCooldown = document.createElement('button');
    btnPadraoCooldown.id = 'char-interacao-cooldown-reset';
    btnPadraoCooldown.type = 'button';
    btnPadraoCooldown.textContent = tUtils('Padrão', 'Default');
    btnPadraoCooldown.title = tUtils('Restaurar para 2000 ms', 'Reset to 2000 ms');
    btnPadraoCooldown.style.cssText = 'padding:4px 7px;border-radius:5px;font-size:10.5px;font-weight:600;cursor:pointer;background:#2b303d;color:#cbd5e1;border:1px solid #3c4354;flex-shrink:0;';

    cooldownRow.appendChild(cooldownInput);
    cooldownRow.appendChild(cooldownUnit);
    cooldownRow.appendChild(btnSalvarCooldown);
    cooldownRow.appendChild(btnPadraoCooldown);

    const cooldownAlerta = document.createElement('div');
    cooldownAlerta.id = 'char-interacao-cooldown-alerta';
    cooldownAlerta.style.cssText = [
        'background:#332b14',
        'border:1px solid #854d0e',
        'border-left:3px solid #facc15',
        'border-radius:6px',
        'padding:5px 7px',
        'font-size:10px',
        'line-height:1.35',
        'color:#fef08a'
    ].join(';');
    cooldownAlerta.textContent = tUtils(
        'Padrão: 2000 ms (2,0s). Alterar para um tempo menor é por sua conta e pode conter riscos.',
        'Default: 2000 ms (2.0s). Changing to a shorter delay is on your own and may carry risks.'
    );

    function atualizarTextoCooldownAtual(feedback = '') {
        const ms = lerCooldownInteracaoMs();
        const seg = (ms / 1000).toFixed(1).replace('.', ',');
        cooldownAtualLbl.textContent = feedback
            ? `${ms} ms (${seg}s) · ${feedback}`
            : fmtUtils('Atual: {ms} ms ({s}s)', 'Current: {ms} ms ({s}s)', { ms, s: seg });
        cooldownAtualLbl.style.color = ms < COOLDOWN_PADRAO_MS ? '#facc15' : '#7dd3fc';
        cooldownInput.value = String(ms);
    }

    atualizarTextoCooldownAtual();

    btnSalvarCooldown.onclick = () => {
        const val = Math.round(Number(cooldownInput.value));
        if (!Number.isFinite(val) || val < COOLDOWN_MIN_MS) {
            cooldownAtualLbl.textContent = fmtUtils('Mínimo: {min} ms', 'Minimum: {min} ms', { min: COOLDOWN_MIN_MS });
            cooldownAtualLbl.style.color = '#f87171';
            return;
        }
        gravarCooldownInteracaoMs(val);
        atualizarTextoCooldownAtual(tUtils('salvo', 'saved'));
    };

    btnPadraoCooldown.onclick = () => {
        gravarCooldownInteracaoMs(COOLDOWN_PADRAO_MS);
        atualizarTextoCooldownAtual(tUtils('padrão', 'default'));
    };

    let cooldownExpandido = false;
    const alternarCooldown = () => {
        cooldownExpandido = !cooldownExpandido;
        cooldownBody.style.display = cooldownExpandido ? 'flex' : 'none';
        cooldownChevron.textContent = cooldownExpandido ? '▾' : '▸';
    };
    cooldownHdr.addEventListener('click', alternarCooldown);
    cooldownHdr.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            alternarCooldown();
        }
    });

    cooldownBody.appendChild(cooldownRow);
    cooldownBody.appendChild(cooldownAlerta);
    cooldownBox.appendChild(cooldownHdr);
    cooldownBox.appendChild(cooldownBody);

    const espacoAtencao = document.createElement('div');
    espacoAtencao.style.cssText = 'height:8px;';

    const atencaoCard = document.createElement('div');
    atencaoCard.id = 'char-interacao-atencao-box';
    atencaoCard.className = 'pmw-card';
    atencaoCard.style.cssText = [
        'background:#1e2330',
        'border:1px solid #2f364a',
        'border-left:3px solid #facc15',
        'border-radius:8px',
        'overflow:hidden'
    ].join(';');

    const atencaoHdr = document.createElement('div');
    atencaoHdr.id = 'char-interacao-atencao-toggle';
    atencaoHdr.setAttribute('role', 'button');
    atencaoHdr.setAttribute('tabindex', '0');
    atencaoHdr.style.cssText = [
        'display:flex',
        'align-items:center',
        'justify-content:space-between',
        'gap:8px',
        'padding:7px 10px',
        'cursor:pointer',
        'user-select:none'
    ].join(';');

    const atencaoTitulo = document.createElement('strong');
    atencaoTitulo.textContent = tUtils('⚠️ Atenção', '⚠️ Attention');
    atencaoTitulo.style.cssText = 'font-size:11.5px;font-weight:700;color:#fef08a;';

    const atencaoChevron = document.createElement('span');
    atencaoChevron.id = 'char-interacao-atencao-chevron';
    atencaoChevron.textContent = '▸';
    atencaoChevron.style.cssText = 'font-size:11px;font-weight:700;color:#fef08a;';

    atencaoHdr.appendChild(atencaoTitulo);
    atencaoHdr.appendChild(atencaoChevron);

    const atencaoBody = document.createElement('div');
    atencaoBody.id = 'char-interacao-atencao-body';
    atencaoBody.style.cssText = 'display:none;padding:0 10px 9px 10px;border-top:1px solid #2f364a;flex-direction:column;gap:8px;';

    const avisoPaginaBox = document.createElement('div');
    avisoPaginaBox.id = 'char-interacao-aviso-pagina';
    avisoPaginaBox.style.cssText = [
        'margin-top:8px',
        'background:#332b14',
        'border:1px solid #854d0e',
        'border-left:3px solid #facc15',
        'border-radius:7px',
        'padding:7px 9px',
        'font-size:11px',
        'line-height:1.4',
        'color:#fef08a',
        'font-weight:600'
    ].join(';');
    avisoPaginaBox.textContent = tUtils(
        'Você deve estar na página do seu personagem ao abrir o script e permanecer nela até terminar de rodar as interações.',
        'You must be on your character\'s page when opening this script and stay on it until all interactions finish running.'
    );

    const observacoesBox = document.createElement('div');
    observacoesBox.id = 'char-interacao-observacoes-texto';
    observacoesBox.style.cssText = [
        'font-size:11px',
        'line-height:1.4',
        'color:#e5e7eb'
    ].join(';');
    observacoesBox.innerHTML = [
        `<div style="font-weight:700;color:#7dd3fc;margin-bottom:4px;">${tUtils('Observações:', 'Notes:')}</div>`,
        `<div style="margin-bottom:4px;">${tUtils('1- Após selecionar as prioridades dos chars, clique em "Atualizar contagem de páginas" ou dê F5 para salvar.', '1- After selecting character priorities, click "Update page count" or press F5 to save.')}</div>`,
        `<div style="margin-bottom:4px;">${tUtils('2- Ao finalizar, o script limpa as notificações verdes do jogo em segundo plano.', '2- When finished, the script clears the game\'s green notifications in the background.')}</div>`,
        `<div>${tUtils('3- Quando finalizar o andamento das interações aparecerá no próprio script a mensagem Script finalizado.', '3- When all interactions finish, the script will show the "Script finished" message.')}</div>`
    ].join('');

    atencaoBody.appendChild(avisoPaginaBox);
    atencaoBody.appendChild(observacoesBox);

    let atencaoExpandida = false;
    const alternarAtencao = () => {
        atencaoExpandida = !atencaoExpandida;
        atencaoBody.style.display = atencaoExpandida ? 'flex' : 'none';
        atencaoChevron.textContent = atencaoExpandida ? '▾' : '▸';
    };
    atencaoHdr.addEventListener('click', alternarAtencao);
    atencaoHdr.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            alternarAtencao();
        }
    });

    atencaoCard.appendChild(atencaoHdr);
    atencaoCard.appendChild(atencaoBody);

    const espacoBotaoIniciar = document.createElement('div');
    espacoBotaoIniciar.style.cssText = 'height:10px;';

    const btnIniciarPainel = document.createElement('button');
    btnIniciarPainel.id = 'char-interacao-btn-iniciar';
    btnIniciarPainel.className = 'pmu-primary-action-btn';
    btnIniciarPainel.type = 'button';
    btnIniciarPainel.textContent = tUtils('Iniciar', 'Start');
    btnIniciarPainel.style.cssText = [
        'width:100%',
        'padding:7px 10px',
        'border-radius:7px',
        'font-size:12px',
        'font-weight:700',
        'cursor:pointer',
        'background:linear-gradient(135deg,#2d8a68,#226f53)',
        'color:#f8fafc',
        'border:1px solid #34d399'
    ].join(';');

    btnIniciarPainel.onclick = () => {
        if (isInteracaoIniciada() || execucaoInteracoesEmAndamento) return;
        if (ehRotaRelacoes(window.location.pathname || '')) {
            executarLoopInteracoesViaFetch();
        } else {
            navegarImediatamenteParaRelacoesDoCharAtivo();
        }
    };

    const espacoBotaoParar = document.createElement('div');
    espacoBotaoParar.style.cssText = 'height:6px;';

    const btnPararInteracoes = document.createElement('button');
    btnPararInteracoes.id = 'char-interacao-btn-parar';
    btnPararInteracoes.type = 'button';
    btnPararInteracoes.textContent = tUtils('Parar interações', 'Stop interactions');
    btnPararInteracoes.disabled = true;
    btnPararInteracoes.style.cssText = [
        'width:100%',
        'padding:7px 10px',
        'border-radius:7px',
        'font-size:12px',
        'font-weight:700',
        'opacity:0.45',
        'cursor:not-allowed',
        'background:#2a2026',
        'color:#9ca3af',
        'border:1px solid #4b363d'
    ].join(';');

    btnPararInteracoes.onclick = () => {
        if (!isInteracaoIniciada() && !execucaoInteracoesEmAndamento) return;
        execucaoAbortada = true;
        pararInteracaoFlag();
        atualizarJanelaStatusInteracao(tUtils('Parando após a etapa atual...', 'Stopping after current step...'));
    };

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

    corpo.appendChild(statusBox);
    corpo.appendChild(espacoContadores);
    corpo.appendChild(contadoresBox);
    corpo.appendChild(espacoBtnAtualizar);
    corpo.appendChild(btnAtualizarContagem);
    corpo.appendChild(espacoCooldown);
    corpo.appendChild(cooldownBox);
    corpo.appendChild(espacoAtencao);
    corpo.appendChild(atencaoCard);
    corpo.appendChild(espacoBotaoIniciar);
    corpo.appendChild(btnIniciarPainel);
    corpo.appendChild(espacoBotaoParar);
    corpo.appendChild(btnPararInteracoes);
    corpo.appendChild(rodapeAssinatura);

    painel.appendChild(cabecalho);
    painel.appendChild(corpo);

    alvoMontagem.appendChild(painel);
    atualizarJanelaStatusInteracao();
    return true;
}

function removerJanelaStatusInteracaoDireita() {
    const el = document.getElementById('char-interacao-status-painel');
    if (el) el.remove();
}

function encontrarLinkMenuPersonagem(doc) {
    const root = doc || document;
    const links = Array.from(root.querySelectorAll('a[href]'));
    const porHref = links.find(a => {
        const href = a.getAttribute('href') || '';
        return /\/World\/Popmundo\.aspx\/Character\/\d+\s*$/i.test(href) || /\/World\/Popmundo\.aspx\/Character$/i.test(href);
    });
    if (porHref && porHref.href) return porHref.href;

    const porTexto = links.find(a => /^personagem$/i.test(limparTexto(a)));
    if (porTexto && porTexto.href) return porTexto.href;

    return `${window.location.origin}/World/Popmundo.aspx/Character`;
}

function encontrarLinkMenuRelacionamentos(doc) {
    const root = doc || document;
    const links = Array.from(root.querySelectorAll('a[href]'));
    const porHref = links.find(a => /\/World\/Popmundo\.aspx\/Character\/Relations(?:\/\d+)?(?:$|[?#])/i.test(a.getAttribute('href') || ''));
    if (porHref && porHref.href) return porHref.href;

    const porTexto = links.find(a => /relacionamentos/i.test(limparTexto(a)));
    if (porTexto && porTexto.href) return porTexto.href;

    const charId = extrairCharIdDeDocOuUrl(root, root === document ? window.location.href : '');
    if (charId) {
        return `${window.location.origin}/World/Popmundo.aspx/Character/Relations/${charId}`;
    }

    return null;
}

function obterSelectPaginaRelacoes(docRoot) {
    const root = docRoot || document;
    const candidatos = Array.from(root.querySelectorAll('select[id*="Page"], select[name*="Page"], select'));
    for (const sel of candidatos) {
        if (sel.classList.contains('interaction-type')) continue;
        const idOuNome = `${sel.id || ''} ${sel.name || ''}`;
        if (/page/i.test(idOuNome) && !/size/i.test(idOuNome)) {
            return sel;
        }
        const textoAnterior = (sel.previousSibling && sel.previousSibling.textContent) || '';
        const textoPai = sel.parentElement ? limparTexto(sel.parentElement) : '';
        if (/p[aá]gina\s*\d*\s*de\s*\d+/i.test(textoPai) || /p[aá]gina/i.test(textoAnterior)) {
            const opts = Array.from(sel.options || []);
            if (opts.length > 0 && opts.every(o => /^\d+$/.test(limparTexto(o)))) {
                return sel;
            }
        }
    }
    return null;
}

function obterTotalPaginasDoDocumento(docRoot) {
    const root = docRoot || document;
    const selPag = obterSelectPaginaRelacoes(root);
    if (selPag && selPag.options && selPag.options.length > 0) {
        return selPag.options.length;
    }
    const textoPagina = limparTexto(root.body || root);
    const m = textoPagina.match(/p[aá]gina\s+\d+\s+de\s+(\d+)/i);
    if (m && m[1]) {
        return Math.max(1, parseInt(m[1], 10));
    }

    let maxNum = 1;
    root.querySelectorAll('a[href*="__doPostBack"], a[href*="Page"], .pager a, .pagination a').forEach(a => {
        const n = parseInt(limparTexto(a), 10);
        if (!isNaN(n) && n > maxNum && n < 200) {
            maxNum = n;
        }
    });
    return maxNum;
}

function encontrarLinkProximaVisivel(docRoot) {
    const root = docRoot || document;
    const candidatos = Array.from(root.querySelectorAll('a, input[type="submit"], input[type="button"], button'));
    for (const el of candidatos) {
        const txt = limparTexto(el) || String(el.value || '').trim();
        if (/^próxima\s*>?$/i.test(txt) || /^proxima\s*>?$/i.test(txt) || /^next\s*>?$/i.test(txt)) {
            return el;
        }
    }
    return null;
}

function encontrarControleProximaPagina(docRoot, paginaAtual) {
    const root = docRoot || document;
    const linkProx = encontrarLinkProximaVisivel(root);
    if (linkProx) return linkProx;

    const proxima = paginaAtual + 1;
    const links = Array.from(root.querySelectorAll('a[href]'));
    const porNumero = links.find(a => {
        const txt = limparTexto(a);
        const href = a.getAttribute('href') || '';
        return Number(txt) === proxima && (/Page/i.test(href) || /__doPostBack/i.test(href) || a.closest('.pager, .pagination, table.data'));
    });
    return porNumero || null;
}

async function avancarPaginaRelacoesViaFetch(
    docAtual,
    paginaAtual,
    urlBaseRelacoes,
    minDelayMs = DELAY_LEITURA_PAGINAS_MIN_MS,
    maxDelayMs = DELAY_LEITURA_PAGINAS_MAX_MS
) {
    const proximaPagina = paginaAtual + 1;
    const selPag = obterSelectPaginaRelacoes(docAtual);

    if (selPag) {
        const optAlvo = Array.from(selPag.options).find(
            o => Number(o.value) === proximaPagina || Number(limparTexto(o)) === proximaPagina
        );
        const form = selPag.closest('form') || docAtual.querySelector('form');
        if (optAlvo && form) {
            const onchangeAttr = selPag.getAttribute('onchange') || '';
            const pbMatch = onchangeAttr.match(/__doPostBack\(['"]([^'"]+)['"]\s*,\s*['"]([^'"]*)['"]\)/i);
            const nomeSel = selPag.getAttribute('name') || (selPag.id ? selPag.id.replace(/_/g, '$') : '');
            const actionAttr = form.getAttribute('action');
            const postUrl = actionAttr ? new URL(actionAttr, urlBaseRelacoes).href : urlBaseRelacoes;
            const extras = {
                __EVENTTARGET: pbMatch ? pbMatch[1] : nomeSel,
                __EVENTARGUMENT: pbMatch ? pbMatch[2] : ''
            };
            if (nomeSel) extras[nomeSel] = optAlvo.value;
            const body = coletarDadosFormulario(docAtual, form, extras);
            await aguardarRitmoHumano(minDelayMs, maxDelayMs);
            const resp = await enviarFormularioBackground(postUrl, body, urlBaseRelacoes);
            return {
                doc: parseHTML(resp.html),
                urlFinal: resp.urlFinal,
                paginaAtual: proximaPagina
            };
        }
    }

    const controleProx = encontrarControleProximaPagina(docAtual, paginaAtual);
    if (controleProx) {
        const href = controleProx.getAttribute ? (controleProx.getAttribute('href') || '') : '';
        const onclickAttr = controleProx.getAttribute ? (controleProx.getAttribute('onclick') || '') : '';
        const postbackMatch = (href + ' ' + onclickAttr).match(/__doPostBack\(['"]([^'"]+)['"]\s*,\s*['"]([^'"]*)['"]\)/i);
        const form = controleProx.closest ? (controleProx.closest('form') || docAtual.querySelector('form')) : docAtual.querySelector('form');

        if (postbackMatch && form) {
            const actionAttr = form.getAttribute('action');
            const postUrl = actionAttr ? new URL(actionAttr, urlBaseRelacoes).href : urlBaseRelacoes;
            const body = coletarDadosFormulario(docAtual, form, {
                __EVENTTARGET: postbackMatch[1],
                __EVENTARGUMENT: postbackMatch[2]
            });
            await aguardarRitmoHumano(minDelayMs, maxDelayMs);
            const resp = await enviarFormularioBackground(postUrl, body, urlBaseRelacoes);
            return {
                doc: parseHTML(resp.html),
                urlFinal: resp.urlFinal,
                paginaAtual: proximaPagina
            };
        }

        const tagName = (controleProx.tagName || '').toUpperCase();
        const tipoBtn = String(controleProx.getAttribute ? (controleProx.getAttribute('type') || '') : '').toLowerCase();
        if ((tagName === 'INPUT' || tagName === 'BUTTON') && (tipoBtn === 'submit' || tipoBtn === 'image' || tipoBtn === 'button') && form) {
            const nomeBtn = controleProx.getAttribute('name') || '';
            const valBtn = controleProx.getAttribute('value') || limparTexto(controleProx) || '';
            const actionAttr = form.getAttribute('action');
            const postUrl = actionAttr ? new URL(actionAttr, urlBaseRelacoes).href : urlBaseRelacoes;
            const extras = {};
            if (nomeBtn) extras[nomeBtn] = valBtn;
            const body = coletarDadosFormulario(docAtual, form, extras);
            await aguardarRitmoHumano(minDelayMs, maxDelayMs);
            const resp = await enviarFormularioBackground(postUrl, body, urlBaseRelacoes);
            return {
                doc: parseHTML(resp.html),
                urlFinal: resp.urlFinal,
                paginaAtual: proximaPagina
            };
        }

        if (href && !href.startsWith('javascript:')) {
            const urlProx = new URL(href, urlBaseRelacoes).href;
            await aguardarRitmoHumano(minDelayMs, maxDelayMs);
            const resp = await buscarPaginaComUrlBackground(urlProx, urlBaseRelacoes);
            return {
                doc: parseHTML(resp.html),
                urlFinal: resp.urlFinal,
                paginaAtual: proximaPagina
            };
        }
    }

    return null;
}

async function lerTodasPaginasRelacoesEmSegundoPlano(urlRelacoesInicial, docInicialOpcional) {
    const todosItens = [];
    const vistosChaves = new Set();

    let docAtual;
    let urlAtual = urlRelacoesInicial;

    if (docInicialOpcional) {
        docAtual = docInicialOpcional;
    } else {
        const [minPag, maxPag] = obterFaixaCooldownEscalado(DELAY_LEITURA_PAGINAS_MIN_MS, DELAY_LEITURA_PAGINAS_MAX_MS);
        await aguardarRitmoHumano(minPag, maxPag);
        const respInicial = await buscarPaginaComUrlBackground(urlRelacoesInicial, window.location.href);
        docAtual = parseHTML(respInicial.html);
        urlAtual = respInicial.urlFinal;
    }

    const charIdDoc = obterCharAtualInteracao(docAtual, urlAtual) || 'default';
    const totalPaginas = obterTotalPaginasDoDocumento(docAtual);
    let paginaAtual = obterPaginaAtualRelacoes(docAtual);

    while (true) {
        atualizarJanelaStatusInteracao(fmtUtils('Lendo pág. {cur}/{tot}...', 'Reading pg. {cur}/{tot}...', { cur: paginaAtual, tot: totalPaginas }));

        const itensNaPagina = extrairItensRelacoesDaTabela(docAtual, charIdDoc);
        itensNaPagina.forEach(item => {
            if (!vistosChaves.has(item.chave)) {
                vistosChaves.add(item.chave);
                todosItens.push(item);
            } else {
                const existente = todosItens.find(x => x.chave === item.chave);
                if (existente && item.prioridade) {
                    existente.prioridade = item.prioridade;
                }
            }
        });

        const resumoParcial = calcularTotaisPorItens(todosItens, charIdDoc);
        salvarResumoListaRelacoes(resumoParcial, charIdDoc);
        atualizarJanelaStatusInteracao(fmtUtils('Lendo pág. {cur}/{tot}...', 'Reading pg. {cur}/{tot}...', { cur: paginaAtual, tot: totalPaginas }));

        if (paginaAtual >= totalPaginas) {
            break;
        }

        const [minPag, maxPag] = obterFaixaCooldownEscalado(DELAY_LEITURA_PAGINAS_MIN_MS, DELAY_LEITURA_PAGINAS_MAX_MS);
        const proxima = await avancarPaginaRelacoesViaFetch(
            docAtual,
            paginaAtual,
            urlAtual,
            minPag,
            maxPag
        );
        if (!proxima) {
            break;
        }

        docAtual = proxima.doc;
        urlAtual = proxima.urlFinal;
        paginaAtual = proxima.paginaAtual;
    }

    const resumoFinal = calcularTotaisPorItens(todosItens, charIdDoc);
    salvarResumoListaRelacoes(resumoFinal, charIdDoc);
    localStorage.setItem(chaveEscopoChar('popmundo_interacao_total_geral', charIdDoc), String(resumoFinal.totalChars));
    atualizarJanelaStatusInteracao();
    return resumoFinal;
}

async function navegarImediatamenteParaRelacoesDoCharAtivo() {
    const urlDireta = encontrarLinkMenuRelacionamentos(document);
    if (urlDireta) {
        window.location.href = urlDireta;
        return;
    }

    try {
        const urlChar = encontrarLinkMenuPersonagem(document);
        const { html, urlFinal } = await buscarPaginaComUrlBackground(urlChar, window.location.href);
        const docChar = parseHTML(html);
        obterCharAtualInteracao(docChar, urlFinal);
        const urlRelacoes = encontrarLinkMenuRelacionamentos(docChar);
        if (urlRelacoes) {
            window.location.href = urlRelacoes;
        }
    } catch (e) {}
}

function registrarContagemLocalPaginaAtualSemFetch() {
    const charAtual = obterCharAtualInteracao(document, window.location.href) || 'default';
    const itensDiretos = extrairItensRelacoesDaTabela(document, charAtual);
    if (itensDiretos.length > 0) {
        const resumoExistente = lerResumoListaRelacoes(charAtual);
        const idsExistentes = (resumoExistente && resumoExistente.charId === charAtual && Array.isArray(resumoExistente.idsChars))
            ? resumoExistente.idsChars
            : [];
        const idsCombinados = Array.from(new Set([...idsExistentes, ...itensDiretos.map(i => i.id).filter(Boolean)]));
        const resumoAtualizado = calcularTotaisPorIds(idsCombinados, charAtual);
        salvarResumoListaRelacoes(resumoAtualizado, charAtual);
        localStorage.setItem(chaveEscopoChar('popmundo_interacao_total_geral', charAtual), String(resumoAtualizado.totalChars));
        atualizarJanelaStatusInteracao();
    }
}

async function sincronizarContagemRelacoesNaPaginaAtual() {
    if (leituraPreviaEmAndamento) return;
    leituraPreviaEmAndamento = true;
    gravarValor(KEY_FORCAR_SHOW_100, '0');

    const btnAtualizar = document.getElementById('char-interacao-btn-atualizar-contagem');
    if (btnAtualizar) {
        btnAtualizar.disabled = true;
        btnAtualizar.style.opacity = '0.55';
        btnAtualizar.textContent = tUtils('Lendo páginas...', 'Reading pages...');
    }

    try {
        registrarContagemLocalPaginaAtualSemFetch();
        const totalPaginas = obterTotalPaginasDoDocumento(document);
        if (totalPaginas > 1) {
            const urlBase = window.location.href;
            await lerTodasPaginasRelacoesEmSegundoPlano(urlBase, document);
        }
    } catch (err) {
        atualizarJanelaStatusInteracao();
    } finally {
        leituraPreviaEmAndamento = false;
        if (btnAtualizar) {
            btnAtualizar.disabled = false;
            btnAtualizar.style.opacity = '1';
            btnAtualizar.textContent = tUtils('Atualizar contagem de páginas', 'Update page count');
        }
    }
}

function ocultarNotificacoesPopmundoNaTela() {
    const seletoresAvisos = [
        '#ppm-notifications',
        '#ppm-notifications > div',
        '.notification-success',
        '.notification-info',
        '.notification-warning',
        '.notification-error',
        '#ppm-content .notification',
        '#ppm-content .notifications',
        '#ppm-content .message',
        '#ppm-content .messages',
        '#ppm-content .alert',
        '#ppm-content .info',
        '#ppm-content .success',
        '#ppm-content .error',
        '#ppm-content .warning',
        '.notificationBox',
        '#ctl00_cphTopColumn_ctl00_pnlMessage',
        '#ctl00_cphTopColumn_pnlMessage'
    ];
    document.querySelectorAll(seletoresAvisos.join(', ')).forEach(el => {
        if (!el.closest('#char-interacao-status-painel') && !el.closest('#char-interacao-box-gui')) {
            el.style.setProperty('display', 'none', 'important');
        }
    });
}

function htmlContemNotificacoesPopmundo(html) {
    if (!html) return false;
    const doc = parseHTML(html);
    const encontrados = doc.querySelectorAll(
        '#ppm-notifications .notification-success, #ppm-notifications .notification-info, .notification-success, .notificationBox, #ctl00_cphTopColumn_ctl00_pnlMessage'
    );
    for (const el of encontrados) {
        if (limparTexto(el).length > 0) return true;
    }
    return false;
}

function consumirPaginaEmIframeOculto(url, timeoutMs = 4500) {
    return new Promise(resolve => {
        try {
            const alvo = document.body || document.documentElement;
            if (!alvo) {
                resolve(false);
                return;
            }
            const iframe = document.createElement('iframe');
            iframe.style.cssText = 'position:fixed;width:0;height:0;border:0;opacity:0;pointer-events:none;left:-9999px;top:-9999px;';
            iframe.setAttribute('aria-hidden', 'true');
            let finalizado = false;
            const concluir = (ok) => {
                if (finalizado) return;
                finalizado = true;
                setTimeout(() => {
                    try { iframe.remove(); } catch (e) {}
                }, 350);
                resolve(ok);
            };
            const timer = setTimeout(() => concluir(false), timeoutMs);
            iframe.onload = () => {
                clearTimeout(timer);
                // Aguarda brevemente scripts internos da página (ex.: consumo AJAX de notificações)
                setTimeout(() => concluir(true), 600);
            };
            iframe.onerror = () => {
                clearTimeout(timer);
                concluir(false);
            };
            iframe.src = url;
            alvo.appendChild(iframe);
        } catch (e) {
            resolve(false);
        }
    });
}

async function limparAvisosEAtualizarCharEmSegundoPlano(ultimaUrlVisitada, houveAcoesNoServidor) {
    ocultarNotificacoesPopmundoNaTela();
    if (!houveAcoesNoServidor) return;

    atualizarJanelaStatusInteracao(tUtils('Limpando notificações...', 'Clearing notifications...'));
    const charId = obterCharAtualInteracao(document, window.location.href);
    const urlChar = charId
        ? `${window.location.origin}/World/Popmundo.aspx/Character/${charId}`
        : encontrarLinkMenuPersonagem(document);
    const urlRelacoesAtual = window.location.href;

    // 1. Consome a fila via fetch (até esvaziar notificações no HTML retornado)
    try {
        const urlsParaLimpar = [urlChar, urlRelacoesAtual].filter(Boolean);
        for (const urlAlvo of urlsParaLimpar) {
            await aguardarRitmoHumano(DELAY_NAVEGACAO_MIN_MS, DELAY_NAVEGACAO_MAX_MS);
            const resp = await buscarPaginaComUrlBackground(urlAlvo, ultimaUrlVisitada || urlRelacoesAtual);
            if (!htmlContemNotificacoesPopmundo(resp.html)) {
                break;
            }
        }
    } catch (e) {}

    // 2. Carrega silenciosamente em iframe oculto para garantir execução de scripts nativos do jogo que drenam notificações da sessão
    try {
        const urlIframe = urlChar || urlRelacoesAtual;
        if (urlIframe) {
            await consumirPaginaEmIframeOculto(urlIframe, 4500);
        }
    } catch (e) {}

    ocultarNotificacoesPopmundoNaTela();
}

function extrairContatosDaPaginaRelacoes(docRoot, baseUrl) {
    const root = docRoot || document;
    const base = baseUrl || window.location.href;
    const contatos = [];
    const vistos = new Set();

    root.querySelectorAll('a[href]').forEach(a => {
        const hrefRaw = a.getAttribute('href') || '';
        if (!hrefRaw.includes('/Interact/Details/')) return;

        let urlAbsoluta;
        try {
            urlAbsoluta = new URL(hrefRaw, base).href;
        } catch (e) {
            return;
        }

        const charUrl = urlAbsoluta.replace('/Interact/Details/', '/Character/');
        const mId = charUrl.match(/\/Character\/(\d+)(?:$|[?#])/i);
        const id = mId && mId[1] ? Number(mId[1]) : 0;
        if (!id || vistos.has(id)) return;
        vistos.add(id);

        let nome = '';
        const tr = a.closest('tr');
        if (tr) {
            const linkNome = Array.from(tr.querySelectorAll('a[href*="/Character/"]')).find(
                l => !/\/Character\/Relations\//i.test(l.getAttribute('href') || '') && !/\/Interact\//i.test(l.getAttribute('href') || '')
            );
            if (linkNome) nome = limparTexto(linkNome);
        }

        contatos.push({ id, charUrl, nome });
    });

    return contatos;
}

function getInteracoesDisponiveis(docRoot) {
    const root = docRoot || document;
    const result = [];
    root.querySelectorAll('#ctl00_cphTopColumn_ctl00_ddlInteractionTypes option').forEach(o => {
        if (String(o.value) === '0') return;
        result.push(String(o.value));
    });
    return result;
}

function getIdLocalInteracao(docRoot) {
    const root = docRoot || document;
    let result = 0;
    root.querySelectorAll('.characterPresentation a[href*="/World/Popmundo.aspx/Locale/"]').forEach(a => {
        const href = a.getAttribute('href') || '';
        const m = href.match(/\/Locale\/(\d+)/i);
        if (m && m[1]) result = Number(m[1]);
    });
    return result;
}

function getNomeLocalInteracao(docRoot) {
    const root = docRoot || document;
    let result = '';
    root.querySelectorAll('.characterPresentation a[href*="/World/Popmundo.aspx/Locale/"]').forEach(a => {
        result = limparTexto(a);
    });
    return result;
}

function getIdCidadeInteracao(docRoot) {
    const root = docRoot || document;
    let result = 0;
    root.querySelectorAll('.characterPresentation a[href*="/World/Popmundo.aspx/City/"]').forEach(a => {
        const href = a.getAttribute('href') || '';
        const m = href.match(/\/City\/(\d+)/i);
        if (m && m[1]) result = Number(m[1]);
    });
    return result;
}

function extrairNomePersonagemDoPerfil(docRoot) {
    const h2 = docRoot.querySelector('.charPresBox h2');
    if (!h2) return '';
    let charName = '';
    h2.childNodes.forEach(n => {
        if (n.nodeType === Node.TEXT_NODE) charName += n.textContent;
    });
    return charName.trim();
}

function obterPaginaAtualRelacoes(docRoot) {
    const root = docRoot || document;
    const selPag = obterSelectPaginaRelacoes(root);
    if (selPag && selPag.options) {
        const optSel = Array.from(selPag.options).find(o => o.selected || o.getAttribute('selected') !== null) || selPag.options[selPag.selectedIndex];
        if (optSel) {
            const n = Number(optSel.value) || Number(limparTexto(optSel));
            if (n > 0) return n;
        }
    }
    const textoPagina = limparTexto(root.body || root);
    const m = textoPagina.match(/p[aá]gina\s+(\d+)\s+de\s+\d+/i);
    if (m && m[1]) {
        return Math.max(1, parseInt(m[1], 10));
    }
    return 1;
}

function obterProximaInteracaoChar(userId, docInteract) {
    const preference = obterPreferenciaCharInteracao(userId);
    const avaiableIntr = getInteracoesDisponiveis(docInteract);

    if (preference) {
        if (preference === 'skip') {
            return { id: -1, name: '' };
        }
        if (INTERACOES_POPMUNDO[preference]) {
            for (const interaction of INTERACOES_POPMUNDO[preference]) {
                if (avaiableIntr.includes(String(interaction.id))) {
                    return { id: interaction.id, name: interaction.name };
                }
            }
        }
    }

    for (const typeId in INTERACOES_POPMUNDO) {
        for (const interaction of INTERACOES_POPMUNDO[typeId]) {
            if (avaiableIntr.includes(String(interaction.id))) {
                return { id: interaction.id, name: interaction.name };
            }
        }
    }

    return { id: -1, name: '' };
}

function registrarLogInteracao(data) {
    const tabelaOutput = document.getElementById('batutu-output');
    if (!tabelaOutput) return;
    const tr = document.createElement('tr');
    tr.className = logInteracaoIdx % 2 === 0 ? 'odd' : 'even';
    const td = document.createElement('td');
    td.innerHTML = data;
    tr.appendChild(td);
    tabelaOutput.appendChild(tr);
    logInteracaoIdx++;
}

async function interagirComContatoViaFetch(contato, myCityId, urlOrigemRelacoes, estadoSessao) {
    const id = contato.id;
    const preferenciaInicial = obterPreferenciaCharInteracao(id);
    if (preferenciaInicial === 'skip') {
        registrarLogInteracao(fmtUtils('Pulando personagem <b>{nome}</b> (prioridade: pular).', 'Skipping character <b>{nome}</b> (priority: skip).', { nome: contato.nome || `ID ${id}` }));
        return urlOrigemRelacoes;
    }

    const [navMin, navMax] = obterFaixaCooldownEscalado(DELAY_NAVEGACAO_MIN_MS, DELAY_NAVEGACAO_MAX_MS, 200);
    await aguardarRitmoHumano(navMin, navMax);
    if (execucaoAbortada) return urlOrigemRelacoes;

    // Etapa 1: Abre o perfil do personagem vindo da lista de relacionamentos (Referer = Relations)
    const perfilResp = await buscarPaginaComUrlBackground(contato.charUrl, urlOrigemRelacoes);
    const docPerfil = parseHTML(perfilResp.html);
    let urlReferrerAtual = perfilResp.urlFinal;

    const charName = extrairNomePersonagemDoPerfil(docPerfil) || contato.nome || `ID ${id}`;
    const locId = getIdLocalInteracao(docPerfil);
    const locName = getNomeLocalInteracao(docPerfil);
    const targetCityId = getIdCidadeInteracao(docPerfil);

    if (isNaN(locId) || isNaN(id) || locId === 0 || targetCityId === 0) {
        return urlReferrerAtual;
    }

    let respInteract = null;

    if (myCityId === targetCityId) {
        // Otimização: se o personagem ativo já está nesse mesmo local, pula MoveToLocale redundante
        if (estadoSessao && estadoSessao.localAtualId === locId) {
            await aguardarRitmoHumano(...obterFaixaCooldownEscalado(DELAY_NAVEGACAO_MIN_MS, DELAY_NAVEGACAO_MAX_MS, 200));
            if (execucaoAbortada) return urlReferrerAtual;

            respInteract = await buscarPaginaComUrlBackground(
                `${window.location.origin}/World/Popmundo.aspx/Interact/${id}`,
                urlReferrerAtual
            );
            urlReferrerAtual = respInteract.urlFinal;
        } else {
            registrarLogInteracao(fmtUtils('Movendo para a localização: <b>{loc}</b>', 'Moving to location: <b>{loc}</b>', { loc: locName }));
            await aguardarRitmoHumano(...obterFaixaCooldownEscalado(DELAY_NAVEGACAO_MIN_MS, DELAY_NAVEGACAO_MAX_MS, 200));
            if (execucaoAbortada) return urlReferrerAtual;

            const moveUrl = `${window.location.origin}/World/Popmundo.aspx/Locale/MoveToLocale/${locId}/${id}`;
            const moveResp = await buscarPaginaComUrlBackground(moveUrl, urlReferrerAtual);
            urlReferrerAtual = moveResp.urlFinal;
            if (estadoSessao) estadoSessao.houveAcoesNoServidor = true;

            if (/\/Locale\//i.test(moveResp.urlFinal)) {
                registrarLogInteracao(fmtUtils('Não é possivel entrar no local: <b>{name}</b>, tentando ligar...', 'Cannot enter location: <b>{name}</b>, trying to call...', { name: charName }));
                await aguardarRitmoHumano(...obterFaixaCooldownEscalado(DELAY_NAVEGACAO_MIN_MS, DELAY_NAVEGACAO_MAX_MS, 200));
                if (execucaoAbortada) return urlReferrerAtual;

                respInteract = await buscarPaginaComUrlBackground(
                    `${window.location.origin}/World/Popmundo.aspx/Interact/Phone/${id}`,
                    urlReferrerAtual
                );
                urlReferrerAtual = respInteract.urlFinal;
            } else if (/\/Interact\//i.test(moveResp.urlFinal)) {
                if (estadoSessao) estadoSessao.localAtualId = locId;
                respInteract = moveResp;
            } else {
                if (estadoSessao) estadoSessao.localAtualId = locId;
                await aguardarRitmoHumano(...obterFaixaCooldownEscalado(DELAY_NAVEGACAO_MIN_MS, DELAY_NAVEGACAO_MAX_MS, 200));
                if (execucaoAbortada) return urlReferrerAtual;

                respInteract = await buscarPaginaComUrlBackground(
                    `${window.location.origin}/World/Popmundo.aspx/Interact/${id}`,
                    urlReferrerAtual
                );
                urlReferrerAtual = respInteract.urlFinal;
            }
        }
    } else {
        await aguardarRitmoHumano(...obterFaixaCooldownEscalado(DELAY_NAVEGACAO_MIN_MS, DELAY_NAVEGACAO_MAX_MS, 200));
        if (execucaoAbortada) return urlReferrerAtual;

        respInteract = await buscarPaginaComUrlBackground(
            `${window.location.origin}/World/Popmundo.aspx/Interact/${id}`,
            urlReferrerAtual
        );
        urlReferrerAtual = respInteract.urlFinal;
    }

    if (execucaoAbortada || !respInteract) return urlReferrerAtual;

    for (let tentativa = 0; tentativa <= MAX_INTERACOES_POR_CHAR; tentativa++) {
        if (execucaoAbortada || !respInteract) return urlReferrerAtual;

        const docInteract = parseHTML(respInteract.html);
        const isPhone = /\/Interact\/Phone\//i.test(respInteract.urlFinal);
        const hdrLinks = docInteract.querySelectorAll('#ctl00_cphTopColumn_ctl00_hdrPeopleInfo a');
        const nomeExibido = (hdrLinks.length > 1 ? limparTexto(hdrLinks[1]) : '') || charName;

        const itr = obterProximaInteracaoChar(id, docInteract);
        if (itr.id === -1) {
            registrarLogInteracao(fmtUtils('Personagem <b>{name}</b> não tem nenhuma interação disponível.', 'Character <b>{name}</b> has no available interactions.', { name: nomeExibido }));
            return urlReferrerAtual;
        }

        if (tentativa >= MAX_INTERACOES_POR_CHAR) {
            return urlReferrerAtual;
        }

        const ddl = docInteract.querySelector('#ctl00_cphTopColumn_ctl00_ddlInteractionTypes');
        const intrBtn = docInteract.querySelector('#ctl00_cphTopColumn_ctl00_btnInteract');
        const form = (intrBtn && intrBtn.closest('form')) || (ddl && ddl.closest('form')) || docInteract.querySelector('form');

        if (!ddl || !intrBtn || intrBtn.disabled || !form) {
            registrarLogInteracao(fmtUtils('Personagem <b>{name}</b> não tem nenhuma interação disponível.', 'Character <b>{name}</b> has no available interactions.', { name: nomeExibido }));
            return urlReferrerAtual;
        }

        const nomeDdl = ddl.getAttribute('name') || ddl.id;
        const nomeBtn = intrBtn.getAttribute('name') || intrBtn.id;
        if (!nomeDdl || !nomeBtn) {
            registrarLogInteracao(fmtUtils('Não foi possível montar o envio da interação com <b>{name}</b>.', 'Could not submit interaction with <b>{name}</b>.', { name: nomeExibido }));
            return urlReferrerAtual;
        }

        const nomeAcaoTela = limparTexto(ddl.querySelector(`option[value="${itr.id}"]`)) || itr.name;
        registrarLogInteracao(
            isPhone
                ? fmtUtils('<b>Ligando {acao} para o personagem {name}</b>', '<b>Calling ({acao}) character {name}</b>', { acao: nomeAcaoTela, name: nomeExibido })
                : fmtUtils('<b>Interagindo {acao} com o personagem {name}</b>', '<b>Interacting ({acao}) with character {name}</b>', { acao: nomeAcaoTela, name: nomeExibido })
        );

        const valorBtn = intrBtn.getAttribute('value') || limparTexto(intrBtn) || 'Interact';
        const extras = {
            [nomeDdl]: String(itr.id),
            [nomeBtn]: valorBtn
        };

        const actionAttr = form.getAttribute('action');
        const postUrl = actionAttr ? new URL(actionAttr, respInteract.urlFinal).href : respInteract.urlFinal;
        const body = coletarDadosFormulario(docInteract, form, extras);

        // Pausa humana dedicada ao POST que efetivamente registra a interação no servidor
        const [postMin, postMax] = obterFaixaCooldownEscalado(DELAY_POST_INTERACAO_MIN_MS, DELAY_POST_INTERACAO_MAX_MS, COOLDOWN_MIN_MS);
        await aguardarRitmoHumano(postMin, postMax);
        if (execucaoAbortada) return urlReferrerAtual;

        respInteract = await enviarFormularioBackground(postUrl, body, respInteract.urlFinal);
        urlReferrerAtual = respInteract.urlFinal;
        if (estadoSessao) estadoSessao.houveAcoesNoServidor = true;
    }

    return urlReferrerAtual;
}

async function executarLoopInteracoesViaFetch() {
    if (execucaoInteracoesEmAndamento) return;

    execucaoInteracoesEmAndamento = true;
    execucaoAbortada = false;
    atualizarEstadoBotaoIniciarGui(true);

    try {
        const charAtual = obterCharAtualInteracao(document, window.location.href) || 'default';
        const totalPaginas = obterTotalPaginasDoDocumento(document);
        let totalGeral = obterTotalGeralInteracao();

        if (totalPaginas > 1) {
            const resumoBg = await lerTodasPaginasRelacoesEmSegundoPlano(window.location.href, document);
            totalGeral = resumoBg.totalChars;
        } else {
            registrarContagemLocalPaginaAtualSemFetch();
            totalGeral = obterTotalGeralInteracao();
        }

        iniciarInteracaoFlag(totalGeral, charAtual);
        const myCityId = getIdCidadeInteracao(document);
        const estadoSessao = {
            localAtualId: getIdLocalInteracao(document) || 0,
            houveAcoesNoServidor: false
        };
        let paginaAtual = obterPaginaAtualRelacoes(document);
        let docPagina = document;
        let urlPagina = window.location.href;
        let ultimaUrlNavegada = urlPagina;
        let processados = 0;

        salvarProgressoInteracao(0, totalGeral);
        atualizarJanelaStatusInteracao();

        while (!execucaoAbortada) {
            const contatos = extrairContatosDaPaginaRelacoes(docPagina, urlPagina);
            const totalExibido = Math.max(totalGeral, processados + contatos.length);

            for (const contato of contatos) {
                if (execucaoAbortada) break;

                processados++;
                salvarProgressoInteracao(processados, totalExibido);
                atualizarJanelaStatusInteracao();

                try {
                    ultimaUrlNavegada = await interagirComContatoViaFetch(contato, myCityId, urlPagina, estadoSessao);
                } catch (err) {
                    registrarLogInteracao(fmtUtils('Erro ao interagir com <b>{name}</b>: {msg}', 'Error interacting with <b>{name}</b>: {msg}', { name: contato.nome || `ID ${contato.id}`, msg: err.message }));
                }
            }

            if (execucaoAbortada || paginaAtual >= totalPaginas) {
                break;
            }

            atualizarJanelaStatusInteracao(fmtUtils('Carregando pág. {cur}/{tot}...', 'Loading pg. {cur}/{tot}...', { cur: paginaAtual + 1, tot: totalPaginas }));
            const [minPagLoop, maxPagLoop] = obterFaixaCooldownEscalado(DELAY_LEITURA_PAGINAS_MIN_MS, DELAY_LEITURA_PAGINAS_MAX_MS);
            const proxima = await avancarPaginaRelacoesViaFetch(
                docPagina,
                paginaAtual,
                urlPagina,
                minPagLoop,
                maxPagLoop
            );
            if (!proxima) {
                break;
            }

            docPagina = proxima.doc;
            urlPagina = proxima.urlFinal;
            ultimaUrlNavegada = urlPagina;
            paginaAtual = proxima.paginaAtual;
        }

        if (execucaoAbortada) {
            await limparAvisosEAtualizarCharEmSegundoPlano(ultimaUrlNavegada, estadoSessao.houveAcoesNoServidor);
            atualizarJanelaStatusInteracao(tUtils('Interação interrompida pelo usuário', 'Interaction stopped by user'));
            registrarLogInteracao(tUtils('<b>Interações interrompidas pelo usuário.</b>', '<b>Interactions stopped by user.</b>'));
        } else {
            const totalFinal = Math.max(totalGeral, processados);
            salvarProgressoInteracao(totalFinal, totalFinal);
            await limparAvisosEAtualizarCharEmSegundoPlano(ultimaUrlNavegada, estadoSessao.houveAcoesNoServidor);
            pararInteracaoFlag(charAtual);
            localStorage.setItem(chaveEscopoChar('popmundo_interacao_finalizado_msg', charAtual), '1');
            atualizarJanelaStatusInteracao(tUtils('Script finalizado', 'Script finished'));
            execucaoInteracoesEmAndamento = false;
            execucaoAbortada = false;
            if (ehRotaRelacoes(window.location.pathname || '')) {
                window.location.reload();
            } else {
                const urlRel = encontrarLinkMenuRelacionamentos(document);
                if (urlRel) window.location.href = urlRel;
            }
            return;
        }
    } catch (err) {
        registrarLogInteracao(fmtUtils('<b>Erro geral:</b> {msg}', '<b>General error:</b> {msg}', { msg: err.message }));
        atualizarJanelaStatusInteracao(fmtUtils('Erro: {msg}', 'Error: {msg}', { msg: err.message }));
    } finally {
        execucaoInteracoesEmAndamento = false;
        execucaoAbortada = false;
        pararInteracaoFlag();
        atualizarEstadoBotaoIniciarGui(false);
        atualizarEstadoBotaoPararInteracoes();
    }
}

function carregarIdsInteracaoNoDropdown() {
    document.querySelectorAll('#ctl00_cphTopColumn_ctl00_ddlInteractionTypes option').forEach(o => {
        const val = o.value;
        const atualHtml = o.innerHTML;
        if (!atualHtml.startsWith(`[${val}] `)) {
            o.innerHTML = `[${val}] ${atualHtml}`;
        }
    });
}

function injetarGuiRelacoes() {
    if (document.getElementById('char-interacao-box-gui')) return;

    const ppmContent = document.getElementById('ppm-content');
    if (!ppmContent) return;

    const box = document.createElement('div');
    box.id = 'char-interacao-box-gui';
    box.className = 'box';

    const textoBotao = execucaoInteracoesEmAndamento
        ? `<button type="button" id="interact-script-start" class="round" disabled>${tUtils('Script em execução, aguarde ou clique em "Parar interações"...', 'Script running, wait or click "Stop interactions"...')}</button>`
        : `<button type="button" id="interact-script-start" class="round">${tUtils('Iniciar', 'Start')}</button>`;

    box.innerHTML = `
        <h2>${tUtils('Interação automática', 'Automatic interaction')}</h2>
        <p>${tUtils('Clique em iniciar para começar a interagir.', 'Click start to begin interacting.')}</p>
        <p style="color:red;"><b>${tUtils('Atenção: Você deve desabilitar os popups de confirmação em <a target="_blank" href="/User/Popmundo.aspx/User/ContentSettings">configurações</a>.', 'Warning: You must disable confirmation popups in <a target="_blank" href="/User/Popmundo.aspx/User/ContentSettings">settings</a>.')}</b></p>
        <hr>
        <table class="data" style="margin-top:10px" id="batutu-output">
            <thead>
                <tr>
                    <th>${tUtils('Ações', 'Actions')}</th>
                </tr>
            </thead>
        </table>
        <p class="actionbuttons">${textoBotao}</p>
    `;

    const tabelaRelacoes = Array.from(document.querySelectorAll('table.data')).find(t => t.id !== 'batutu-output');
    const theadRow = tabelaRelacoes ? tabelaRelacoes.querySelector('thead tr') : document.querySelector('.data thead tr');
    if (theadRow && !theadRow.querySelector('.th-prioridade-interacao')) {
        const th = document.createElement('th');
        th.className = 'th-prioridade-interacao';
        th.textContent = tUtils('Prioridade', 'Priority');
        theadRow.appendChild(th);
    }

    ppmContent.prepend(box);

    const charAtual = obterCharAtualInteracao(document, window.location.href) || 'default';
    const linhasAlvo = tabelaRelacoes
        ? tabelaRelacoes.querySelectorAll('tbody tr')
        : document.querySelectorAll('.data tbody tr');

    linhasAlvo.forEach(elem => {
        if (elem.id === 'batutu-output' || elem.closest('#batutu-output')) return;
        if (elem.querySelector('select.interaction-type')) return;
        let id = 0;
        elem.querySelectorAll('a[href*="/Character/"]').forEach(a => {
            const href = a.getAttribute('href') || '';
            if (/\/Character\/Relations\//i.test(href)) return;
            const m = href.match(/\/Character\/(\d+)(?:$|[?#])/i);
            if (m && m[1]) {
                id = Number(m[1]);
            }
        });

        if (id !== 0) {
            const selectedIteration = obterPreferenciaCharInteracao(id, charAtual);
            let options = '';
            for (const opt in INTERACOES_POPMUNDO) {
                const labelOpt = rotuloPrioridade(opt) || opt;
                options += `<option value="${opt}" ${selectedIteration === opt ? 'selected' : ''}>${labelOpt}</option>`;
            }
            options += `<option value="skip" ${selectedIteration === 'skip' ? 'selected' : ''}>${rotuloPrioridade('skip')}</option>`;
            const td = document.createElement('td');
            td.innerHTML = `<select data-id="${id}" class="interaction-type round">${options}</select>`;
            elem.appendChild(td);
        }
    });

    registrarContagemLocalPaginaAtualSemFetch();

    document.querySelectorAll('select.interaction-type').forEach(sel => {
        sel.addEventListener('change', event => {
            const targetSel = event.target;
            const uid = Number(targetSel.getAttribute('data-id'));
            const idCharAtual = obterCharAtualInteracao(document, window.location.href) || 'default';
            gravarPreferenciaCharInteracao(uid, targetSel.value, idCharAtual);

            const resumoSalvo = lerResumoListaRelacoes(idCharAtual);
            const idsBase = (resumoSalvo && resumoSalvo.charId === idCharAtual && resumoSalvo.idsChars.length > 0)
                ? resumoSalvo.idsChars
                : extrairIdsCharsDaTabela(document);

            if (uid && !idsBase.includes(uid)) {
                idsBase.push(uid);
            }

            salvarResumoListaRelacoes(calcularTotaisPorIds(idsBase, idCharAtual), idCharAtual);
            atualizarJanelaStatusInteracao();
        });
    });

    atualizarJanelaStatusInteracao();
}

function rodarFluxoPaginaRelacoes() {
    veioDaPaginaRelacoes = true;
    instalarControleSaidaRelacoes();
    const cidInicial = obterCharAtualInteracao(document, window.location.href) || 'default';
    if (localStorage.getItem(chaveEscopoChar('popmundo_interacao_finalizado_msg', cidInicial)) === '1') {
        ocultarNotificacoesPopmundoNaTela();
    }

    if (!execucaoInteracoesEmAndamento && isInteracaoIniciada()) {
        pararInteracaoFlag();
    }

    injetarGuiRelacoes();
    atualizarEstadoBotaoPararInteracoes();
    // Contagem inicial lê apenas o DOM da página aberta, sem disparar POSTs ocultos ao abrir a tela
    registrarContagemLocalPaginaAtualSemFetch();

    const btnStart = document.getElementById('interact-script-start');
    if (btnStart) {
        btnStart.addEventListener('click', () => {
            executarLoopInteracoesViaFetch();
        });
    }
}

function inicializarMotorInteracaoSeNecessario() {
    if (inicializarMotorInteracaoRodou) return;
    inicializarMotorInteracaoRodou = true;

    instalarControleSaidaRelacoes();
    const path = window.location.pathname || '';
    obterCharAtualInteracao(document, window.location.href);

    if (ehRotaRelacoes(path)) {
        rodarFluxoPaginaRelacoes();
    } else if (path.includes('/Interact/')) {
        carregarIdsInteracaoNoDropdown();
    }
}

function criarPainelCharInteracao(alvoMontagem) {
    criarJanelaStatusInteracaoDireita(alvoMontagem);
    inicializarMotorInteracaoSeNecessario();
    atualizarEstadoBotaoPararInteracoes();
    return true;
}

function removerPainelCharInteracao() {
    gravarValor(KEY_AUTO_RELACOES, '0');
    gravarValor(KEY_FORCAR_SHOW_100, '0');
    const boxGui = document.getElementById('char-interacao-box-gui');
    if (boxGui) boxGui.remove();
    removerJanelaStatusInteracaoDireita();
}

function iniciar() {
    const alvoMontagem = document.body || document.documentElement;
    if (!alvoMontagem) return;

    const pathnameAtual = window.location.pathname || '';
    if (window.parent && window.parent !== window) return;

    if (ehRotaRelacoes(pathnameAtual)) {
        veioDaPaginaRelacoes = true;
        instalarControleSaidaRelacoes();
        criarPainelCharInteracao(alvoMontagem);
        return;
    }

    if (veioDaPaginaRelacoes) {
        fecharCharInteracaoStandalone();
        return;
    }

    criarPainelCharInteracao(alvoMontagem);
    navegarImediatamenteParaRelacoesDoCharAtivo();
}

    function desmontar() {
        fecharCharInteracaoStandalone();
        inicializarMotorInteracaoRodou = false;
        leituraPreviaEmAndamento = false;
        veioDaPaginaRelacoes = false;
        if (instanciaAtiva) {
            instanciaAtiva = null;
        }
    }

    function montar(opcoes = {}) {
        onFecharCallback = typeof opcoes.onFechar === 'function' ? opcoes.onFechar : null;

        const alvoMontagem = document.body || document.documentElement;
        if (!alvoMontagem) return null;

        const pathnameAtual = window.location.pathname || '';

        if (ehRotaRelacoes(pathnameAtual)) {
            veioDaPaginaRelacoes = true;
            instalarControleSaidaRelacoes();
            criarPainelCharInteracao(alvoMontagem);
        } else {
            if (veioDaPaginaRelacoes) {
                desmontar();
                if (onFecharCallback) onFecharCallback();
                return null;
            }
            criarPainelCharInteracao(alvoMontagem);
            navegarImediatamenteParaRelacoesDoCharAtivo();
        }

        // Observa se o módulo fechou a si mesmo (ex: ao sair da página de Relacionamentos)
        // para sincronizar o dropdown do Popmundo Utils sem alterar o comportamento original
        const checarFechamentoProprio = setInterval(() => {
            if (!document.getElementById('char-interacao-status-painel')) {
                clearInterval(checarFechamentoProprio);
                if (instanciaAtiva) {
                    instanciaAtiva = null;
                    if (onFecharCallback) onFecharCallback();
                }
            }
        }, 400);

        const controlador = {
            desmontar() {
                clearInterval(checarFechamentoProprio);
                desmontar();
            }
        };

        instanciaAtiva = controlador;
        return controlador;
    }

    return {
        id: 'char-interacao',
        get nome() {
            return tUtils('Char - Interação', 'Char - Interaction');
        },
        get descricao() {
            return tUtils(
                'Executa interações automáticas com a lista de relacionamentos conforme a prioridade definida (amizade, amor ou pular), otimizando movimentação no mesmo local e limpeza de notificações.',
                'Automatically interacts with your relationships list according to priority (friendship, romance, or skip), optimizing same-location movement and notification cleanup.'
            );
        },
        corDestaque: '#f472b6',
        montar,
        desmontar,
        exportBackup() {
            const charIdsSet = new Set(['default']);
            const ativo = obterCharAtualInteracao(document, window.location.href);
            if (ativo) charIdsSet.add(String(ativo));
            try {
                const rawIdx = lerValor(KEY_CHAR_INDEX_INTERACAO, null) || localStorage.getItem(KEY_CHAR_INDEX_INTERACAO);
                const idxList = rawIdx ? (typeof rawIdx === 'string' ? JSON.parse(rawIdx) : rawIdx) : [];
                if (Array.isArray(idxList)) idxList.forEach(c => { if (c) charIdsSet.add(String(c)); });
            } catch (_) {}

            const priorities = {};
            const resumosPorChar = {};
            try {
                for (let i = 0; i < localStorage.length; i++) {
                    const k = localStorage.key(i);
                    if (!k) continue;
                    const mPref = k.match(/^(.+)-interact-(\d+)$/);
                    if (mPref) {
                        const norm = normalizarPrioridade(localStorage.getItem(k));
                        if (norm) {
                            priorities[k] = norm;
                            charIdsSet.add(String(mPref[1]));
                        }
                        continue;
                    }
                    const prefixRes = `${KEY_RESUMO_RELACOES}_`;
                    if (k.startsWith(prefixRes)) {
                        const cid = k.slice(prefixRes.length);
                        if (cid) charIdsSet.add(cid);
                    }
                }
            } catch (_) {}

            charIdsSet.forEach(cid => {
                const res = lerResumoListaRelacoes(cid);
                if (res && typeof res === 'object') {
                    resumosPorChar[cid] = res;
                    if (Array.isArray(res.idsChars)) {
                        res.idsChars.forEach(uid => {
                            const key = `${cid}-interact-${uid}`;
                            const pVal = normalizarPrioridade(lerValor(key, null));
                            if (pVal) priorities[key] = pVal;
                        });
                    }
                }
            });

            return {
                cooldownMs: lerCooldownInteracaoMs(),
                resumosPorChar,
                priorities
            };
        },
        importBackup(data) {
            if (!data || typeof data !== 'object') return false;
            if (data.cooldownMs !== undefined && Number.isFinite(Number(data.cooldownMs))) {
                const salvoMs = gravarCooldownInteracaoMs(data.cooldownMs);
                const inp = document.getElementById('char-interacao-cooldown-input');
                const lbl = document.getElementById('char-interacao-cooldown-atual');
                if (inp) inp.value = String(salvoMs);
                if (lbl) lbl.textContent = `${salvoMs} ms`;
            }
            if (data.priorities && typeof data.priorities === 'object') {
                Object.entries(data.priorities).forEach(([key, val]) => {
                    const m = key.match(/^(.+)-interact-(\d+)$/);
                    if (!m) return;
                    const cid = m[1];
                    const uid = m[2];
                    const norm = normalizarPrioridade(val);
                    if (norm) {
                        gravarPreferenciaCharInteracao(uid, norm, cid);
                    }
                });
            }
            if (data.resumosPorChar && typeof data.resumosPorChar === 'object') {
                Object.entries(data.resumosPorChar).forEach(([cid, res]) => {
                    if (!cid || !res || typeof res !== 'object') return;
                    const ids = Array.isArray(res.idsChars) ? res.idsChars.map(Number).filter(Boolean) : [];
                    const calc = ids.length > 0 ? calcularTotaisPorIds(ids, cid) : res;
                    salvarResumoListaRelacoes(calc, cid);
                });
            }
            if (document.getElementById('char-interacao-status-painel')) {
                atualizarJanelaStatusInteracao();
            }
            return true;
        }
    };
}
