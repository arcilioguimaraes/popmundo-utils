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
const KEY_CONTA_CHARS_INTERACAO = 'popmundo_interacao_conta_chars_v1';
const KEY_AGRUPAR_NOTIFS_INTERACAO = 'popmundo_interacao_agrupar_notif_v1';
const KEY_SOMENTE_TELEFONE_INTERACAO = 'popmundo_interacao_somente_telefone_v1';
const INTERACAO_BANNER_TOPO_ID = 'char-interacao-global-banner';
const NOTIF_COMPACT_INTERACAO_ID = 'pm-interacao-resumo-topo';

const INTERACOES_SOMENTE_TELEFONE = [
    { id: 24, name: 'Ligar para papear' },
    { id: 121, name: 'Fofocar ao telefone' },
    { id: 26, name: 'Passar trote' }
];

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
let execucaoTodosEmAndamento = false;
let execucaoTelefoneTodosEmAndamento = false;
let forcarSomenteTelefoneNaSessao = false;
let carregamentoContaEmAndamento = false;
let bannerProgressoTexto = '';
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
    execucaoTodosEmAndamento = false;
    bannerProgressoTexto = '';
    removerBannerTopoInteracao();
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
    const ativo = isInteracaoIniciada() || execucaoInteracoesEmAndamento || execucaoTodosEmAndamento;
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
    const btnTodos = document.getElementById('char-interacao-btn-interagir-todos');
    if (btnTodos) {
        btnTodos.disabled = ativo || carregamentoContaEmAndamento;
        btnTodos.style.opacity = btnTodos.disabled ? '0.55' : '1';
        btnTodos.style.cursor = btnTodos.disabled ? 'not-allowed' : 'pointer';
        btnTodos.textContent = (execucaoTodosEmAndamento && !execucaoTelefoneTodosEmAndamento)
            ? tUtils('⏳ Interagindo em todos...', '⏳ Interacting all...')
            : tUtils('🚀 Interagir em todos os chars', '🚀 Interact on all chars');
    }
    const btnTelTodos = document.getElementById('char-interacao-btn-telefone-todos');
    if (btnTelTodos) {
        btnTelTodos.disabled = ativo || carregamentoContaEmAndamento;
        btnTelTodos.style.opacity = btnTelTodos.disabled ? '0.55' : '1';
        btnTelTodos.style.cursor = btnTelTodos.disabled ? 'not-allowed' : 'pointer';
        btnTelTodos.textContent = execucaoTelefoneTodosEmAndamento
            ? tUtils('⏳ Ligando em todos...', '⏳ Calling all...')
            : tUtils('📞 Ligar nos chars marcados', '📞 Call on checked chars');
    }
    const botoesCarregarIds = ['char-interacao-btn-carregar-conta', 'char-interacao-tel-btn-carregar'];
    for (const idBtn of botoesCarregarIds) {
        const b = document.getElementById(idBtn);
        if (!b) continue;
        b.disabled = ativo || carregamentoContaEmAndamento;
        b.style.opacity = b.disabled ? '0.55' : '1';
        b.style.cursor = b.disabled ? 'not-allowed' : 'pointer';
        b.textContent = carregamentoContaEmAndamento
            ? tUtils('⏳ Carregando personagens...', '⏳ Loading characters...')
            : tUtils('🔄 Carregar personagens da conta', '🔄 Load account characters');
    }
    const botoesSelecaoIds = [
        'char-interacao-btn-selecionar-todos',
        'char-interacao-btn-desmarcar-todos',
        'char-interacao-tel-btn-selecionar-todos',
        'char-interacao-tel-btn-desmarcar-todos'
    ];
    for (const idBtn of botoesSelecaoIds) {
        const b = document.getElementById(idBtn);
        if (!b) continue;
        b.disabled = ativo || carregamentoContaEmAndamento;
        b.style.opacity = b.disabled ? '0.55' : '1';
        b.style.cursor = b.disabled ? 'not-allowed' : 'pointer';
    }
    const chkTelefone = document.getElementById('char-interacao-somente-telefone-chk');
    if (chkTelefone) {
        chkTelefone.disabled = ativo;
        chkTelefone.style.cursor = ativo ? 'not-allowed' : 'pointer';
    }
}

function lerFlagSalvaSomenteTelefone() {
    const v = String(lerValor(KEY_SOMENTE_TELEFONE_INTERACAO, 'false') || 'false').toLowerCase();
    return v === 'true' || v === '1' || v === 'sim';
}

function lerSomenteTelefoneInteracao() {
    return forcarSomenteTelefoneNaSessao || lerFlagSalvaSomenteTelefone();
}

function gravarSomenteTelefoneInteracao(ativo) {
    gravarValor(KEY_SOMENTE_TELEFONE_INTERACAO, ativo ? 'true' : 'false');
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

    const espacoContaChars = document.createElement('div');
    espacoContaChars.style.cssText = 'height:8px;';

    const contaCharsBox = document.createElement('div');
    contaCharsBox.id = 'char-interacao-conta-box';
    contaCharsBox.className = 'pmw-card';
    contaCharsBox.style.cssText = [
        'background:#1e2330',
        'border:1px solid #2f364a',
        'border-left:3px solid #38bdf8',
        'border-radius:8px',
        'overflow:hidden',
        'font-size:11px',
        'color:#f3f4f6'
    ].join(';');

    const contaHdr = document.createElement('div');
    contaHdr.id = 'char-interacao-conta-toggle';
    contaHdr.setAttribute('role', 'button');
    contaHdr.setAttribute('tabindex', '0');
    contaHdr.style.cssText = [
        'display:flex',
        'align-items:center',
        'justify-content:space-between',
        'gap:6px',
        'padding:7px 10px',
        'cursor:pointer',
        'user-select:none'
    ].join(';');

    const contaHdrLeft = document.createElement('div');
    contaHdrLeft.style.cssText = 'display:flex;align-items:center;gap:6px;min-width:0;flex-wrap:wrap;';

    const contaTitulo = document.createElement('strong');
    contaTitulo.textContent = tUtils('👥 Todos os chars', '👥 All characters');
    contaTitulo.style.cssText = 'font-size:11.5px;font-weight:700;color:#e5e7eb;';

    const contaCountLbl = document.createElement('span');
    contaCountLbl.id = 'char-interacao-conta-count';
    contaCountLbl.style.cssText = 'font-size:10.5px;font-weight:700;color:#7dd3fc;';

    const contaChevron = document.createElement('span');
    contaChevron.id = 'char-interacao-conta-chevron';
    contaChevron.textContent = '▸';
    contaChevron.style.cssText = 'font-size:11px;font-weight:700;color:#7dd3fc;flex-shrink:0;';

    contaHdrLeft.appendChild(contaTitulo);
    contaHdrLeft.appendChild(contaCountLbl);
    contaHdr.appendChild(contaHdrLeft);
    contaHdr.appendChild(contaChevron);

    const contaBody = document.createElement('div');
    contaBody.id = 'char-interacao-conta-body';
    contaBody.style.cssText = 'display:none;padding:0 10px 9px 10px;border-top:1px solid #2f364a;flex-direction:column;gap:6px;';

    const criarPainelListaCharsModo = ({
        idBtnCarregar,
        idBtnSelecionarTodos,
        idBtnDesmarcarTodos,
        idLista,
        idBtnExecutar,
        campoFlag,
        textoBotaoExecutar,
        bgBotaoExecutar,
        bordaBotaoExecutar,
        notaTexto,
        aoExecutar
    }) => {
        const frag = [];

        const btnCarregar = document.createElement('button');
        btnCarregar.id = idBtnCarregar;
        btnCarregar.type = 'button';
        btnCarregar.textContent = tUtils('🔄 Carregar personagens da conta', '🔄 Load account characters');
        btnCarregar.style.cssText = [
            'width:100%',
            'margin-top:8px',
            'padding:6px 8px',
            'border-radius:6px',
            'font-size:11px',
            'font-weight:700',
            'cursor:pointer',
            'background:#1e293b',
            'color:#7dd3fc',
            'border:1px solid #38bdf8'
        ].join(';');
        btnCarregar.onclick = () => {
            if (carregamentoContaEmAndamento || execucaoInteracoesEmAndamento || execucaoTodosEmAndamento) return;
            carregarPersonagensDaContaInteract();
        };
        frag.push(btnCarregar);

        const selecaoRow = document.createElement('div');
        selecaoRow.style.cssText = 'display:flex;align-items:center;gap:6px;';

        const aplicarSelecaoTodos = (marcar) => {
            if (isInteracaoIniciada() || execucaoInteracoesEmAndamento || carregamentoContaEmAndamento) return;
            const listaAtual = lerCharsContaSalvosInteract();
            if (!listaAtual.length) return;
            salvarCharsContaInteract(listaAtual.map(c => ({ ...c, [campoFlag]: marcar })));
            renderizarListaCharsContaUi();
        };

        const btnSelTodos = document.createElement('button');
        btnSelTodos.id = idBtnSelecionarTodos;
        btnSelTodos.type = 'button';
        btnSelTodos.textContent = tUtils('☑ Selecionar todos', '☑ Select all');
        btnSelTodos.style.cssText = [
            'flex:1',
            'padding:5px 7px',
            'border-radius:6px',
            'font-size:10.5px',
            'font-weight:700',
            'cursor:pointer',
            'background:#1e293b',
            'color:#7dd3fc',
            'border:1px solid #38bdf8'
        ].join(';');
        btnSelTodos.onclick = () => aplicarSelecaoTodos(true);

        const btnDesmTodos = document.createElement('button');
        btnDesmTodos.id = idBtnDesmarcarTodos;
        btnDesmTodos.type = 'button';
        btnDesmTodos.textContent = tUtils('☐ Desmarcar todos', '☐ Unselect all');
        btnDesmTodos.style.cssText = [
            'flex:1',
            'padding:5px 7px',
            'border-radius:6px',
            'font-size:10.5px',
            'font-weight:700',
            'cursor:pointer',
            'background:#232836',
            'color:#cbd5e1',
            'border:1px solid #3c4354'
        ].join(';');
        btnDesmTodos.onclick = () => aplicarSelecaoTodos(false);

        selecaoRow.appendChild(btnSelTodos);
        selecaoRow.appendChild(btnDesmTodos);
        frag.push(selecaoRow);

        const listaWrap = document.createElement('div');
        listaWrap.id = idLista;
        listaWrap.style.cssText = [
            'display:flex',
            'flex-direction:column',
            'gap:3px',
            'max-height:115px',
            'overflow-y:auto',
            'padding:4px 6px',
            'border-radius:6px',
            'background:#131722',
            'border:1px solid #283044',
            'font-size:10.5px'
        ].join(';');
        frag.push(listaWrap);

        const btnExec = document.createElement('button');
        btnExec.id = idBtnExecutar;
        btnExec.type = 'button';
        btnExec.textContent = textoBotaoExecutar;
        btnExec.style.cssText = [
            'width:100%',
            'padding:6px 8px',
            'border-radius:6px',
            'font-size:11px',
            'font-weight:700',
            'cursor:pointer',
            `background:${bgBotaoExecutar}`,
            'color:#ffffff',
            `border:1px solid ${bordaBotaoExecutar}`
        ].join(';');
        btnExec.onclick = () => {
            if (carregamentoContaEmAndamento || execucaoInteracoesEmAndamento || execucaoTodosEmAndamento) return;
            aoExecutar();
        };
        frag.push(btnExec);

        const notaEl = document.createElement('div');
        notaEl.style.cssText = 'font-size:10px;line-height:1.35;color:#94a3b8;';
        notaEl.textContent = notaTexto;
        frag.push(notaEl);

        return frag;
    };

    const contaElementos = criarPainelListaCharsModo({
        idBtnCarregar: 'char-interacao-btn-carregar-conta',
        idBtnSelecionarTodos: 'char-interacao-btn-selecionar-todos',
        idBtnDesmarcarTodos: 'char-interacao-btn-desmarcar-todos',
        idLista: 'char-interacao-conta-lista',
        idBtnExecutar: 'char-interacao-btn-interagir-todos',
        campoFlag: 'enabled',
        textoBotaoExecutar: tUtils('🚀 Interagir em todos os chars', '🚀 Interact on all chars'),
        bgBotaoExecutar: 'linear-gradient(135deg,#0284c7,#0369a1)',
        bordaBotaoExecutar: '#38bdf8',
        notaTexto: tUtils(
            'Percorre cada personagem marcado, interage com todos os relacionamentos e volta ao personagem inicial ao terminar.',
            'Visits each checked character, interacts with all relationships, and returns to the initial character when done.'
        ),
        aoExecutar: () => executarInteracaoEmTodosOsChars({ modoTelefone: false })
    });

    let contaExpandida = false;
    const alternarContaChars = () => {
        contaExpandida = !contaExpandida;
        contaBody.style.display = contaExpandida ? 'flex' : 'none';
        contaChevron.textContent = contaExpandida ? '▾' : '▸';
    };
    contaHdr.addEventListener('click', alternarContaChars);
    contaHdr.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            alternarContaChars();
        }
    });

    contaElementos.forEach(el => contaBody.appendChild(el));
    contaCharsBox.appendChild(contaHdr);
    contaCharsBox.appendChild(contaBody);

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

    const espacoSomenteTelefone = document.createElement('div');
    espacoSomenteTelefone.style.cssText = 'height:10px;';

    const somenteTelefoneBox = document.createElement('div');
    somenteTelefoneBox.id = 'char-interacao-telefone-box';
    somenteTelefoneBox.className = 'pmw-card';
    somenteTelefoneBox.style.cssText = [
        'background:#1e2330',
        'border:1px solid #2f364a',
        'border-left:3px solid #22c55e',
        'border-radius:8px',
        'overflow:hidden',
        'font-size:11px',
        'color:#f3f4f6'
    ].join(';');

    const somenteTelefoneHdr = document.createElement('div');
    somenteTelefoneHdr.id = 'char-interacao-telefone-toggle';
    somenteTelefoneHdr.setAttribute('role', 'button');
    somenteTelefoneHdr.setAttribute('tabindex', '0');
    somenteTelefoneHdr.style.cssText = [
        'display:flex',
        'align-items:center',
        'justify-content:space-between',
        'gap:6px',
        'padding:7px 10px',
        'cursor:pointer',
        'user-select:none'
    ].join(';');

    const somenteTelefoneHdrLeft = document.createElement('div');
    somenteTelefoneHdrLeft.style.cssText = 'display:flex;align-items:center;gap:6px;min-width:0;flex-wrap:wrap;';

    const somenteTelefoneTitulo = document.createElement('strong');
    somenteTelefoneTitulo.textContent = tUtils('📞 Somente por telefone', '📞 Phone only');
    somenteTelefoneTitulo.style.cssText = 'font-size:11.5px;font-weight:700;color:#e5e7eb;';

    const somenteTelefoneCountLbl = document.createElement('span');
    somenteTelefoneCountLbl.id = 'char-interacao-telefone-count';
    somenteTelefoneCountLbl.style.cssText = 'font-size:10.5px;font-weight:700;color:#4ade80;';

    const somenteTelefoneChevron = document.createElement('span');
    somenteTelefoneChevron.id = 'char-interacao-telefone-chevron';
    somenteTelefoneChevron.textContent = '▸';
    somenteTelefoneChevron.style.cssText = 'font-size:11px;font-weight:700;color:#4ade80;flex-shrink:0;';

    somenteTelefoneHdrLeft.appendChild(somenteTelefoneTitulo);
    somenteTelefoneHdrLeft.appendChild(somenteTelefoneCountLbl);
    somenteTelefoneHdr.appendChild(somenteTelefoneHdrLeft);
    somenteTelefoneHdr.appendChild(somenteTelefoneChevron);

    const somenteTelefoneBody = document.createElement('div');
    somenteTelefoneBody.id = 'char-interacao-telefone-body';
    somenteTelefoneBody.style.cssText = 'display:none;padding:0 10px 9px 10px;border-top:1px solid #2f364a;flex-direction:column;gap:6px;';

    const somenteTelefoneLbl = document.createElement('label');
    somenteTelefoneLbl.htmlFor = 'char-interacao-somente-telefone-chk';
    somenteTelefoneLbl.style.cssText = 'display:flex;align-items:center;gap:7px;margin-top:8px;cursor:pointer;font-weight:700;font-size:11px;color:#e5e7eb;';

    const chkSomenteTelefone = document.createElement('input');
    chkSomenteTelefone.type = 'checkbox';
    chkSomenteTelefone.id = 'char-interacao-somente-telefone-chk';
    chkSomenteTelefone.checked = lerFlagSalvaSomenteTelefone();
    chkSomenteTelefone.style.cssText = 'margin:0;cursor:pointer;accent-color:#22c55e;flex-shrink:0;';

    const somenteTelefoneTxt = document.createElement('span');
    somenteTelefoneTxt.textContent = tUtils('Usar telefone ao clicar em Iniciar', 'Use phone when clicking Start');

    somenteTelefoneLbl.appendChild(chkSomenteTelefone);
    somenteTelefoneLbl.appendChild(somenteTelefoneTxt);

    const somenteTelefoneDesc = document.createElement('div');
    somenteTelefoneDesc.style.cssText = 'font-size:10px;line-height:1.35;color:#cbd5e1;';
    somenteTelefoneDesc.textContent = tUtils(
        'Não muda de local. Tenta só: 1ª Ligar para papear ▸ 2ª Fofocar ao telefone ▸ 3ª Passar trote.',
        'Does not change locations. Only tries: 1st Chat by phone ▸ 2nd Gossip on the phone ▸ 3rd Prank call.'
    );

    chkSomenteTelefone.addEventListener('change', () => {
        if (isInteracaoIniciada() || execucaoInteracoesEmAndamento) {
            chkSomenteTelefone.checked = lerFlagSalvaSomenteTelefone();
            return;
        }
        gravarSomenteTelefoneInteracao(chkSomenteTelefone.checked);
        renderizarListaCharsContaUi();
    });

    const telElementos = criarPainelListaCharsModo({
        idBtnCarregar: 'char-interacao-tel-btn-carregar',
        idBtnSelecionarTodos: 'char-interacao-tel-btn-selecionar-todos',
        idBtnDesmarcarTodos: 'char-interacao-tel-btn-desmarcar-todos',
        idLista: 'char-interacao-tel-lista',
        idBtnExecutar: 'char-interacao-btn-telefone-todos',
        campoFlag: 'phoneEnabled',
        textoBotaoExecutar: tUtils('📞 Ligar nos chars marcados', '📞 Call on checked chars'),
        bgBotaoExecutar: 'linear-gradient(135deg,#16a34a,#15803d)',
        bordaBotaoExecutar: '#22c55e',
        notaTexto: tUtils(
            'Percorre cada personagem marcado, liga para os relacionamentos sem sair do local e volta ao personagem inicial ao terminar.',
            'Visits each checked character, calls relationships without changing locations, and returns to the initial character when done.'
        ),
        aoExecutar: () => executarInteracaoEmTodosOsChars({ modoTelefone: true })
    });

    let somenteTelefoneExpandido = false;
    const alternarSomenteTelefone = () => {
        somenteTelefoneExpandido = !somenteTelefoneExpandido;
        somenteTelefoneBody.style.display = somenteTelefoneExpandido ? 'flex' : 'none';
        somenteTelefoneChevron.textContent = somenteTelefoneExpandido ? '▾' : '▸';
    };
    somenteTelefoneHdr.addEventListener('click', alternarSomenteTelefone);
    somenteTelefoneHdr.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            alternarSomenteTelefone();
        }
    });

    somenteTelefoneBody.appendChild(somenteTelefoneLbl);
    somenteTelefoneBody.appendChild(somenteTelefoneDesc);
    telElementos.forEach(el => somenteTelefoneBody.appendChild(el));
    somenteTelefoneBox.appendChild(somenteTelefoneHdr);
    somenteTelefoneBox.appendChild(somenteTelefoneBody);

    corpo.appendChild(statusBox);
    corpo.appendChild(espacoContadores);
    corpo.appendChild(contadoresBox);
    corpo.appendChild(espacoBtnAtualizar);
    corpo.appendChild(btnAtualizarContagem);
    corpo.appendChild(espacoSomenteTelefone);
    corpo.appendChild(somenteTelefoneBox);
    corpo.appendChild(espacoCooldown);
    corpo.appendChild(cooldownBox);
    corpo.appendChild(espacoContaChars);
    corpo.appendChild(contaCharsBox);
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
    renderizarListaCharsContaUi();
    atualizarJanelaStatusInteracao();
    return true;
}

function removerJanelaStatusInteracaoDireita() {
    const el = document.getElementById('char-interacao-status-painel');
    if (el) el.remove();
}

function resolverUrlInteract(hrefRaw, baseUrl) {
    if (!hrefRaw) return '';
    try {
        return new URL(String(hrefRaw).trim(), baseUrl || window.location.origin).href;
    } catch (_) {
        return '';
    }
}

function encontrarLinkMenuPersonagem(doc) {
    const root = doc || document;
    const links = Array.from(root.querySelectorAll('#ppm-sidemenu a[href], a[href]'));
    const porHref = links.find(a => {
        const href = a.getAttribute('href') || '';
        return /\/World\/Popmundo\.aspx\/Character\/\d+\s*$/i.test(href) || /\/World\/Popmundo\.aspx\/Character$/i.test(href);
    });
    if (porHref) {
        const url = resolverUrlInteract(porHref.getAttribute('href'), window.location.origin);
        if (url) return url;
    }

    const porTexto = links.find(a => /^personagem$/i.test(limparTexto(a)));
    if (porTexto) {
        const url = resolverUrlInteract(porTexto.getAttribute('href'), window.location.origin);
        if (url) return url;
    }

    return `${window.location.origin}/World/Popmundo.aspx/Character`;
}

function encontrarLinkMenuRelacionamentos(doc) {
    const root = doc || document;
    const links = Array.from(root.querySelectorAll('#ppm-sidemenu a[href], a[href]'));
    const porHref = links.find(a => /\/World\/Popmundo\.aspx\/Character\/Relations(?:\/\d+)?(?:$|[?#])/i.test(a.getAttribute('href') || ''));
    if (porHref) {
        const url = resolverUrlInteract(porHref.getAttribute('href'), window.location.origin);
        if (url) return url;
    }

    const porTexto = links.find(a => /relacionamentos|relationships/i.test(limparTexto(a)));
    if (porTexto) {
        const url = resolverUrlInteract(porTexto.getAttribute('href'), window.location.origin);
        if (url) return url;
    }

    const charId = extrairCharIdDeDocOuUrl(root, root === document ? window.location.href : '');
    if (charId) {
        return `${window.location.origin}/World/Popmundo.aspx/Character/Relations/${charId}`;
    }

    return `${window.location.origin}/World/Popmundo.aspx/Character/Relations`;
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

function registrarPendenciaAgrupamentoNotifsInteract(charsCount = 0) {
    try {
        localStorage.setItem(KEY_AGRUPAR_NOTIFS_INTERACAO, JSON.stringify({
            ts: Date.now(),
            chars: Number(charsCount) || 0
        }));
    } catch (_) {}
}

function lerPendenciaAgrupamentoNotifsInteract() {
    try {
        const raw = localStorage.getItem(KEY_AGRUPAR_NOTIFS_INTERACAO);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (!parsed || !parsed.ts || (Date.now() - Number(parsed.ts)) > 2 * 60 * 1000) {
            localStorage.removeItem(KEY_AGRUPAR_NOTIFS_INTERACAO);
            return null;
        }
        return parsed;
    } catch (_) {
        return null;
    }
}

function ehElementoNotificacaoVerdeInteracao(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.id === NOTIF_COMPACT_INTERACAO_ID) return false;
    if (el.dataset?.pmInteracaoCompacted === '1') return false;
    if (['ppm-notifications', 'notifications', 'ctl00_cphTopColumn_ctl00_divNotifications', 'ppm-content'].includes(el.id)) {
        return false;
    }
    if (typeof el.matches === 'function' && el.matches('#ppm-notifications, #notifications, .notifications, #ctl00_cphTopColumn_ctl00_divNotifications, #ppm-content')) {
        return false;
    }
    if (typeof el.closest === 'function' && el.closest('#char-interacao-status-painel, #char-interacao-box-gui, #char-interacao-global-banner, .box, .boxcontent, #ppm-sidemenu, #ppm-footer, table')) {
        return false;
    }
    const cls = String((typeof el.className === 'string' ? el.className : '') || '');
    if (/(?:error|warn|danger|negative|alert|notification-error|notificationError|notification-warning)/i.test(cls)) {
        return false;
    }
    const txt = limparTexto(el);
    if (!txt || /^\d+$/.test(txt) || txt.length > 420) return false;
    if (/^(?:nenhuma\s+nova\s+informa[çc][ãa]o|no\s+new\s+information)\b/i.test(txt)) return false;
    return true;
}

function compactarNotificacoesVerdesInteracao(doc = document) {
    if (!doc || typeof doc.querySelectorAll !== 'function') return 0;
    const pendencia = lerPendenciaAgrupamentoNotifsInteract();
    if (!pendencia && !execucaoTodosEmAndamento) return 0;

    const seletores = [
        '#ppm-notifications .notification',
        '#ppm-notifications [class*="notification"]',
        '#ppm-notifications div',
        '#ppm-notifications p',
        '#ppm-notifications li',
        '#notifications .notification',
        '#notifications div',
        '#notifications p',
        '#notifications li',
        '.notifications .notification',
        '.notifications div',
        '.notification-real',
        '.notification-success',
        '.notificationSuccess',
        '#ctl00_cphTopColumn_ctl00_divNotifications div',
        '#ctl00_cphTopColumn_ctl00_divNotifications p',
        '#pm-caca-notif-summary'
    ].join(', ');

    const candidatos = Array.from(doc.querySelectorAll(seletores)).filter(el => {
        if (!ehElementoNotificacaoVerdeInteracao(el)) return false;
        const filhos = typeof el.querySelectorAll === 'function'
            ? Array.from(el.querySelectorAll('div, p, li, span'))
            : [];
        const temFilhoMatch = filhos.some(ch => ch !== el && ehElementoNotificacaoVerdeInteracao(ch));
        return !temFilhoMatch;
    });

    const visiveis = candidatos.filter(el => el.style?.display !== 'none');
    if (!visiveis.length) return 0;

    let somaNovas = 0;
    visiveis.forEach(el => {
        if (el.id === 'pm-caca-notif-summary') {
            const c = Number(el.getAttribute?.('data-count') || '0');
            somaNovas += c > 0 ? c : 1;
        } else {
            somaNovas += 1;
        }
    });

    const primeira = visiveis[0];
    let containerAlvo = null;
    let larguraMedida = 0;
    if (primeira) {
        if (typeof primeira.closest === 'function') {
            containerAlvo = primeira.closest('#notifications, #ppm-notifications, .notifications, #ctl00_cphTopColumn_ctl00_divNotifications');
        }
        if (!containerAlvo) containerAlvo = primeira.parentNode || null;
        if (containerAlvo === doc.body || containerAlvo === doc.documentElement) {
            containerAlvo = doc.querySelector('#notifications, #ppm-notifications, .notifications, #ctl00_cphTopColumn_ctl00_divNotifications') || containerAlvo;
        }
        try {
            const rect = typeof primeira.getBoundingClientRect === 'function' ? primeira.getBoundingClientRect() : null;
            if (rect && rect.width > 40) larguraMedida = Math.round(rect.width);
        } catch (_) {}
    }

    visiveis.forEach(el => {
        if (el.style?.setProperty) el.style.setProperty('display', 'none', 'important');
        else if (el.style) el.style.display = 'none';
        if (el.dataset) el.dataset.pmInteracaoCompacted = '1';
    });

    const resumoExistente = doc.getElementById ? doc.getElementById(NOTIF_COMPACT_INTERACAO_ID) : null;
    const qtdAnterior = resumoExistente ? (Number(resumoExistente.getAttribute?.('data-count') || '0') || 0) : 0;
    const total = qtdAnterior + somaNovas;
    const charsQtd = Number(pendencia?.chars || 0);
    const textoResumo = charsQtd > 0
        ? fmtUtils(
            '💛 Char - Interação: {n} notificações em verde agrupadas ({chars} personagem(ns)).',
            '💛 Char - Interaction: {n} green notifications grouped ({chars} character(s)).',
            { n: total, chars: charsQtd }
        )
        : fmtUtils(
            '💛 Char - Interação: {n} notificações em verde agrupadas.',
            '💛 Char - Interaction: {n} green notifications grouped.',
            { n: total }
        );

    if (resumoExistente) {
        resumoExistente.setAttribute('data-count', String(total));
        resumoExistente.textContent = textoResumo;
        if (resumoExistente.style?.setProperty) resumoExistente.style.setProperty('display', 'block', 'important');
        else if (resumoExistente.style) resumoExistente.style.display = 'block';
        return total;
    }

    const bar = doc.createElement('div');
    bar.id = NOTIF_COMPACT_INTERACAO_ID;
    bar.className = 'pmw-notif-bar notificationSuccess';
    bar.setAttribute('data-count', String(total));
    if (bar.dataset) bar.dataset.pmInteracaoCompacted = '1';
    bar.textContent = textoResumo;
    bar.style.cssText = [
        'display:block',
        'width:100%',
        larguraMedida > 0 ? `max-width:${larguraMedida}px` : 'max-width:100%',
        'box-sizing:border-box',
        'background:linear-gradient(to bottom, #6bbf36 0%, #489d19 100%)',
        'background-color:#56ab26',
        'border:1px solid #3f8a16',
        'border-radius:3px',
        'color:#ffffff',
        'text-align:center',
        'padding:5px 12px',
        'margin:2px auto 6px auto',
        'font-size:12px',
        'font-weight:400',
        'line-height:1.35',
        'font-family:Arial, Helvetica, sans-serif'
    ].join(';');

    const host = containerAlvo || doc.querySelector('#notifications, #ppm-notifications, .notifications, #ctl00_cphTopColumn_ctl00_divNotifications');
    if (host && typeof host.insertBefore === 'function') {
        host.insertBefore(bar, host.firstChild || null);
    } else {
        const ppmContent = doc.querySelector('#ppm-content, #content, main');
        if (ppmContent && typeof ppmContent.prepend === 'function') {
            ppmContent.prepend(bar);
        }
    }
    return total;
}

function inicializarPassivoNotificacoes() {
    if (typeof document === 'undefined') return 0;
    const pend = lerPendenciaAgrupamentoNotifsInteract();
    if (!pend) return 0;

    const totalImediato = compactarNotificacoesVerdesInteracao(document);
    let obs = null;
    if (typeof MutationObserver === 'function' && (document.body || document.documentElement)) {
        let agendado = false;
        obs = new MutationObserver(() => {
            if (agendado) return;
            agendado = true;
            setTimeout(() => {
                agendado = false;
                compactarNotificacoesVerdesInteracao(document);
            }, 40);
        });
        try {
            obs.observe(document.body || document.documentElement, { childList: true, subtree: true });
        } catch (_) {}
    }

    const t1 = setTimeout(() => compactarNotificacoesVerdesInteracao(document), 150);
    const t2 = setTimeout(() => compactarNotificacoesVerdesInteracao(document), 600);
    const tCleanup = setTimeout(() => {
        compactarNotificacoesVerdesInteracao(document);
        if (obs) {
            try { obs.disconnect(); } catch (_) {}
        }
        try { localStorage.removeItem(KEY_AGRUPAR_NOTIFS_INTERACAO); } catch (_) {}
    }, 5000);
    if (typeof t1?.unref === 'function') t1.unref();
    if (typeof t2?.unref === 'function') t2.unref();
    if (typeof tCleanup?.unref === 'function') tCleanup.unref();

    return totalImediato;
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
        if (!/\/Interact\/Details\/\d+/i.test(hrefRaw)) return;

        let urlAbsoluta;
        try {
            urlAbsoluta = new URL(hrefRaw, base).href;
        } catch (e) {
            return;
        }

        const charUrl = urlAbsoluta.replace(/\/Interact\/Details\//i, '/Character/');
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

    // Fallback: se algum contato da tabela table.data não possuir link /Interact/Details/, extrai diretamente da linha
    const scope = root.getElementById?.('ppm-content') || root.querySelector?.('#ctl00_cphLeftColumn') || root;
    const tabelas = Array.from(scope?.querySelectorAll?.('table.data') || []);
    for (const tabela of tabelas) {
        if (tabela.id === 'batutu-output') continue;
        Array.from(tabela.querySelectorAll?.('tbody tr') || []).forEach(tr => {
            if (tr.id === 'batutu-output' || tr.closest?.('#batutu-output, #ppm-sidemenu, #ctl00_cphRightColumn')) return;
            const linkNome = Array.from(tr.querySelectorAll?.('a[href*="/Character/"]') || []).find(l => {
                const hr = l.getAttribute?.('href') || '';
                return !/\/Character\/Relations\//i.test(hr) && !/\/Interact\//i.test(hr) && /\/Character\/(\d+)(?:$|[?#])/i.test(hr);
            });
            if (!linkNome) return;
            const hr = linkNome.getAttribute('href') || '';
            const mId = hr.match(/\/Character\/(\d+)(?:$|[?#])/i);
            const id = mId && mId[1] ? Number(mId[1]) : 0;
            if (!id || vistos.has(id)) return;
            vistos.add(id);
            const charUrl = resolverUrlInteract(hr, base) || `${window.location.origin}/World/Popmundo.aspx/Character/${id}`;
            contatos.push({ id, charUrl, nome: limparTexto(linkNome) });
        });
    }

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

function obterProximaInteracaoChar(userId, docInteract, charIdOverride) {
    const preference = obterPreferenciaCharInteracao(userId, charIdOverride);
    const avaiableIntr = getInteracoesDisponiveis(docInteract);

    if (preference === 'skip') {
        return { id: -1, name: '' };
    }

    if (lerSomenteTelefoneInteracao()) {
        for (const interaction of INTERACOES_SOMENTE_TELEFONE) {
            if (avaiableIntr.includes(String(interaction.id))) {
                return { id: interaction.id, name: interaction.name };
            }
        }
        return { id: -1, name: '' };
    }

    if (preference) {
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

async function executarEnvioInteracaoNaPaginaViaFetch({ docInteract, respInteract, itr, nomeExibido, isPhone, urlReferrerFallback, estadoSessao }) {
    const ddl = docInteract.querySelector('#ctl00_cphTopColumn_ctl00_ddlInteractionTypes');
    const intrBtn = docInteract.querySelector('#ctl00_cphTopColumn_ctl00_btnInteract');
    const form = (intrBtn && intrBtn.closest('form')) || (ddl && ddl.closest('form')) || docInteract.querySelector('form');

    if (!ddl || !intrBtn || intrBtn.disabled || !form) {
        registrarLogInteracao(fmtUtils('Personagem <b>{name}</b> não tem nenhuma interação disponível.', 'Character <b>{name}</b> has no available interactions.', { name: nomeExibido }));
        return { ok: false, urlReferrer: urlReferrerFallback, respInteract };
    }

    const nomeDdl = ddl.getAttribute('name') || ddl.id;
    const nomeBtn = intrBtn.getAttribute('name') || intrBtn.id;
    if (!nomeDdl || !nomeBtn) {
        registrarLogInteracao(fmtUtils('Não foi possível montar o envio da interação com <b>{name}</b>.', 'Could not submit interaction with <b>{name}</b>.', { name: nomeExibido }));
        return { ok: false, urlReferrer: urlReferrerFallback, respInteract };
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
    if (execucaoAbortada) return { ok: false, urlReferrer: urlReferrerFallback, respInteract };

    const novaResp = await enviarFormularioBackground(postUrl, body, respInteract.urlFinal);
    if (estadoSessao) estadoSessao.houveAcoesNoServidor = true;
    return { ok: true, urlReferrer: novaResp.urlFinal, respInteract: novaResp };
}

async function executarInteracoesSomenteTelefoneViaFetch({ id, charName, myCityId, locId, urlReferrerInicial, estadoSessao, charIdOverride }) {
    let urlReferrerAtual = urlReferrerInicial;

    const [navMin, navMax] = obterFaixaCooldownEscalado(DELAY_NAVEGACAO_MIN_MS, DELAY_NAVEGACAO_MAX_MS, 200);
    await aguardarRitmoHumano(navMin, navMax);
    if (execucaoAbortada) return urlReferrerAtual;

    const phoneUrl = `${window.location.origin}/World/Popmundo.aspx/Interact/Phone/${id}`;
    let respInteract = await buscarPaginaComUrlBackground(phoneUrl, urlReferrerAtual);
    urlReferrerAtual = respInteract.urlFinal;

    if (obterProximaInteracaoChar(id, parseHTML(respInteract.html), charIdOverride).id === -1
        && myCityId === locId?.targetCityId
        && !isNaN(locId?.locId) && locId.locId > 0
        && estadoSessao?.localAtualId === locId.locId) {
        const sameLocaleUrl = `${window.location.origin}/World/Popmundo.aspx/Interact/${id}`;
        respInteract = await buscarPaginaComUrlBackground(sameLocaleUrl, urlReferrerAtual);
        urlReferrerAtual = respInteract.urlFinal;
    }

    const docInteract = parseHTML(respInteract.html);
    const hdrLinks = docInteract.querySelectorAll('#ctl00_cphTopColumn_ctl00_hdrPeopleInfo a');
    const nomeExibido = (hdrLinks.length > 1 ? limparTexto(hdrLinks[1]) : '') || charName;

    const itr = obterProximaInteracaoChar(id, docInteract, charIdOverride);
    if (itr.id === -1) {
        registrarLogInteracao(fmtUtils(
            'Personagem <b>{name}</b> não tem opções de ligação disponíveis (papear/fofocar/trote).',
            'Character <b>{name}</b> has no phone call options available.',
            { name: nomeExibido }
        ));
        return urlReferrerAtual;
    }

    const envio = await executarEnvioInteracaoNaPaginaViaFetch({
        docInteract,
        respInteract,
        itr,
        nomeExibido,
        isPhone: true,
        urlReferrerFallback: urlReferrerAtual,
        estadoSessao
    });
    return envio.urlReferrer;
}

async function interagirComContatoViaFetch(contato, myCityId, urlOrigemRelacoes, estadoSessao, charIdOverride) {
    const id = contato.id;
    const preferenciaInicial = obterPreferenciaCharInteracao(id, charIdOverride);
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

    if (lerSomenteTelefoneInteracao()) {
        if (isNaN(id) || id <= 0) return urlReferrerAtual;
        return await executarInteracoesSomenteTelefoneViaFetch({
            id,
            charName,
            myCityId,
            locId: { locId, targetCityId },
            urlReferrerInicial: urlReferrerAtual,
            estadoSessao,
            charIdOverride
        });
    }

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

        const itr = obterProximaInteracaoChar(id, docInteract, charIdOverride);
        if (itr.id === -1) {
            registrarLogInteracao(fmtUtils('Personagem <b>{name}</b> não tem nenhuma interação disponível.', 'Character <b>{name}</b> has no available interactions.', { name: nomeExibido }));
            return urlReferrerAtual;
        }

        if (tentativa >= MAX_INTERACOES_POR_CHAR) {
            return urlReferrerAtual;
        }

        const envio = await executarEnvioInteracaoNaPaginaViaFetch({
            docInteract,
            respInteract,
            itr,
            nomeExibido,
            isPhone,
            urlReferrerFallback: urlReferrerAtual,
            estadoSessao
        });
        if (!envio.ok) return envio.urlReferrer;
        respInteract = envio.respInteract;
        urlReferrerAtual = envio.urlReferrer;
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

function normalizarNomeContaInteract(str) {
    return String(str || '')
        .replace(/[\u2605\u2606]/g, '')
        .replace(/\s*\(\d+\s+(?:(?:new|unread)\s+messages?|novas?\s+mensage(?:m|ns)|mensage(?:m|ns)\s+n[ãa]o\s+lidas?|n[ãa]o\s+lidas?\s+mensage(?:m|ns))\)\s*$/i, '')
        .replace(/\s+/g, ' ')
        .trim();
}

function normalizarComparacaoContaInteract(str) {
    return normalizarNomeContaInteract(str)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();
}

function ehOpcaoSelecaoPersonagemInteract(txt) {
    const norm = normalizarComparacaoContaInteract(txt);
    if (!norm) return true;
    return /^(?:ir\s+para\s+a?\s*pagina\s+de\s+selecao\s+de\s+personagem|go\s+to\s+(?:the\s+)?character\s+selection\s+page|selecao\s+de\s+personagem|escolher\s+personagem|choose\s+(?:a\s+)?character|select\s+character)/.test(norm)
        || /escolher\s+outro|selecionar\s+personagem|ir\s+para\s+a\s+pagina\s+de\s+sele|choose\s+another|other\s+character|more\s+characters|mais\s+personagens|select\s+character|change\s+character/.test(norm);
}

function lerContextoDropdownConta(doc) {
    const ddl = doc?.querySelector?.("select[id$='_ucCharacterBar_ddlCurrentCharacter'], select[id*='ddlCurrentCharacter']");
    if (!ddl || !ddl.options || !ddl.options.length) return null;
    const guidAnterior = String(ddl.value || '').trim();
    const optAtiva = ddl.selectedIndex >= 0 ? ddl.options[ddl.selectedIndex] : null;
    const nomeAtivoBarra = normalizarNomeContaInteract(optAtiva?.text || optAtiva?.textContent || '');
    const opcoes = Array.from(ddl.options).map(o => {
        const val = String(o.value || '').trim();
        return {
            guid: val,
            value: val,
            text: normalizarNomeContaInteract(o.text || o.textContent || '')
        };
    });
    const optSelecao = opcoes.find(o => o.text && ehOpcaoSelecaoPersonagemInteract(o.text)) || null;
    const opcoesDropdownChars = opcoes.filter(o =>
        o.text && !/^-{2,}$/.test(o.text) && o.guid && o.guid !== '-1' && o.guid !== '0' && !ehOpcaoSelecaoPersonagemInteract(o.text)
    );
    return {
        ddl,
        guidAnterior,
        nomeAtivoBarra,
        optSelecao,
        opcoesDropdownChars
    };
}

function encontrarBotaoTrocaConta(doc, ddl) {
    if (!doc || !ddl) return null;
    const porId = doc.querySelector?.("input[id$='_ucCharacterBar_btnChangeCharacter'], input[id*='btnChangeCharacter'], button[id*='btnChangeCharacter']");
    if (porId) return porId;
    const escopo = ddl.parentElement;
    if (escopo && typeof escopo.querySelector === 'function') {
        return escopo.querySelector('input[type="image"], input[type="submit"], button, a[href*="__doPostBack"]');
    }
    return null;
}

function extrairCardsEscolhaPersonagemConta(doc) {
    if (!doc) return [];
    const scope = doc.getElementById?.('ppm-content') || doc.querySelector?.('#ctl00_cphLeftColumn') || doc.body || doc;
    const boxes = Array.from(scope?.querySelectorAll?.('.box') || []);
    const cards = [];
    const vistos = new Set();

    boxes.forEach(box => {
        if (box.closest?.('#ppm-sidemenu, #ctl00_cphRightColumn')) return;
        const hEl = box.querySelector?.('h2') || box.querySelector?.('h3, a[href*="/Character/"]');
        const nome = normalizarNomeContaInteract(hEl?.textContent || '');
        if (/^(?:escolha\s+o\s+personagem|choose\s+(?:a\s+)?character|controlando\s+mais\s+de\s+um\s+personagem|controlling\s+more\s+than\s+one\s+character|menu)$/i.test(normalizarComparacaoContaInteract(nome))) {
            return;
        }
        const btnEscolher = Array.from(box.querySelectorAll?.('input[type="submit"], button, input[type="button"]') || []).find(el => {
            const val = normalizarComparacaoContaInteract(el.value || el.textContent || '');
            return /^(?:escolher|selecionar|jogar|choose|select|play)\b/.test(val) || /btnChooseCharacter|ChooseCharacter/i.test(el.id || el.name || '');
        }) || null;
        let id = '';
        const idH = box.querySelector?.('.idHolder');
        const txtH = normalizarNomeContaInteract(idH?.textContent || '');
        if (/^\d+$/.test(txtH)) id = txtH;
        if (!id) {
            const link = box.querySelector?.('a[href*="/Character/"]');
            const mLink = (link?.getAttribute?.('href') || '').match(/\/Character\/(?:[^/]+\/)?(\d+)(?:[/?#]|$)/i);
            if (mLink && mLink[1]) id = String(mLink[1]);
        }
        if (!btnEscolher && !id) return;
        const key = `${id}:${normalizarComparacaoContaInteract(nome)}`;
        if (vistos.has(key)) return;
        vistos.add(key);
        cards.push({ id, name: nome || `Char ${id}`, btnEscolher });
    });
    return cards;
}

async function enviarPostFormConta(pageUrl, docAtual, form, extras = {}, triggerEl = null) {
    if (!form) return null;
    const reqExtras = Object.assign({}, extras);
    if (triggerEl) {
        const tipo = String(triggerEl.getAttribute?.('type') || '').toLowerCase();
        const nomeBtn = triggerEl.getAttribute?.('name') || triggerEl.name || triggerEl.id || '';
        if (tipo === 'image' && nomeBtn) {
            reqExtras[`${nomeBtn}.x`] = '5';
            reqExtras[`${nomeBtn}.y`] = '5';
        } else if (nomeBtn) {
            reqExtras[nomeBtn] = triggerEl.getAttribute?.('value') || triggerEl.value || limparTexto(triggerEl) || 'Go';
        } else {
            const href = triggerEl.getAttribute?.('href') || '';
            const onclick = triggerEl.getAttribute?.('onclick') || '';
            const mPb = (href || onclick).match(/__doPostBack\(\s*['"]([^'"]+)['"]\s*,\s*['"]([^'"]*)['"]\s*\)/i);
            if (mPb) {
                reqExtras.__EVENTTARGET = mPb[1];
                reqExtras.__EVENTARGUMENT = mPb[2];
            }
        }
    }
    const actionAttr = form.getAttribute?.('action');
    const postUrl = actionAttr ? new URL(actionAttr, pageUrl).href : pageUrl;
    const body = coletarDadosFormulario(docAtual, form, reqExtras);
    await aguardarRitmoHumano(DELAY_NAVEGACAO_MIN_MS, DELAY_NAVEGACAO_MAX_MS);
    const resp = await enviarFormularioBackground(postUrl, body, pageUrl);
    return {
        urlFinal: resp.urlFinal,
        doc: parseHTML(resp.html)
    };
}

async function acionarTrocaDropdownContaFetch(pageUrl, docAtual, guidAlvo) {
    const ddl = docAtual?.querySelector?.("select[id$='_ucCharacterBar_ddlCurrentCharacter'], select[id*='ddlCurrentCharacter']");
    if (!ddl || !guidAlvo) return null;
    const ddlName = ddl.getAttribute?.('name') || ddl.name || ddl.id || '';
    if (!ddlName) return null;
    const form = ddl.form || ddl.closest?.('form') || docAtual.querySelector?.('form') || docAtual.forms?.[0];
    if (!form) return null;
    const btnTroca = encontrarBotaoTrocaConta(docAtual, ddl);

    if (!btnTroca) {
        return await enviarPostFormConta(pageUrl, docAtual, form, {
            [ddlName]: String(guidAlvo),
            __EVENTTARGET: ddlName,
            __EVENTARGUMENT: ''
        }, null);
    }
    return await enviarPostFormConta(pageUrl, docAtual, form, {
        [ddlName]: String(guidAlvo)
    }, btnTroca);
}

async function acionarBotaoEscolherCharFetch(pageUrl, docAtual, cardAlvo) {
    if (!cardAlvo?.btnEscolher) return null;
    const form = cardAlvo.btnEscolher.closest?.('form') || docAtual?.querySelector?.('form') || docAtual?.forms?.[0];
    if (!form) return null;
    return await enviarPostFormConta(pageUrl, docAtual, form, {}, cardAlvo.btnEscolher);
}

function criarIframeDeteccaoInteract() {
    if (typeof document === 'undefined' || !document.body) return null;
    const antigo = document.getElementById('char-interacao-detect-frame');
    if (antigo) antigo.remove();
    const iframe = document.createElement('iframe');
    iframe.id = 'char-interacao-detect-frame';
    iframe.style.cssText = 'position:fixed;left:-10000px;top:-10000px;width:1024px;height:768px;border:0;opacity:0;pointer-events:none;';
    document.body.appendChild(iframe);
    return iframe;
}

function aguardarLoadIframeInteract(iframe, triggerFn = null, timeoutMs = 25000) {
    return new Promise((resolve, reject) => {
        if (!iframe) {
            reject(new Error('Iframe indisponível'));
            return;
        }
        let finalizado = false;
        let pollTimer = null;

        try {
            if (iframe.contentDocument) {
                iframe.contentDocument.__pmInteractOldDoc = true;
            }
        } catch (_) {}

        const limpar = () => {
            clearTimeout(timer);
            if (pollTimer) clearInterval(pollTimer);
            iframe.removeEventListener('load', onLoad);
        };

        const concluir = (err = null) => {
            if (finalizado) return;
            finalizado = true;
            limpar();
            if (err) {
                reject(err);
                return;
            }
            setTimeout(() => resolve(iframe.contentDocument), 90);
        };

        const timer = setTimeout(() => {
            try {
                const doc = iframe.contentDocument;
                if (doc && !doc.__pmInteractOldDoc && doc.location?.href !== 'about:blank' && (doc.readyState === 'complete' || doc.readyState === 'interactive') && doc.body?.children?.length > 0) {
                    concluir();
                    return;
                }
            } catch (_) {}
            concluir(new Error(tUtils('Tempo esgotado ao carregar página em segundo plano.', 'Timed out loading background page.')));
        }, timeoutMs);

        function onLoad() {
            if (finalizado) return;
            try {
                const doc = iframe.contentDocument;
                if (!doc || doc.location?.href === 'about:blank') return;
            } catch (_) {}
            concluir();
        }

        pollTimer = setInterval(() => {
            if (finalizado) return;
            try {
                const doc = iframe.contentDocument;
                if (doc && !doc.__pmInteractOldDoc && doc.location?.href !== 'about:blank' && doc.readyState === 'complete' && doc.body?.children?.length > 0) {
                    concluir();
                }
            } catch (_) {}
        }, 200);

        iframe.addEventListener('load', onLoad);
        if (typeof triggerFn === 'function') {
            try {
                triggerFn();
            } catch (err) {
                concluir(err);
            }
        }
    });
}

async function acionarTrocaDropdownIframeInteract(iframe, docAtual, guidAlvo) {
    const ddl = docAtual?.querySelector?.("select[id$='_ucCharacterBar_ddlCurrentCharacter'], select[id*='ddlCurrentCharacter']");
    if (!ddl) throw new Error(tUtils('Caixa de seleção de personagem não encontrada.', 'Character dropdown not found.'));
    const mobBtn = docAtual?.querySelector?.('#ctl00_ctl10_aMobMenu, a[id$="_aMobMenu"], a.top-menu-mobmenu-display');
    if (mobBtn && typeof mobBtn.click === 'function') {
        try {
            const st = iframe.contentWindow?.getComputedStyle?.(ddl);
            if (st && st.display === 'none') mobBtn.click();
        } catch (_) {}
    }
    ddl.value = guidAlvo;
    const btn = encontrarBotaoTrocaConta(docAtual, ddl);
    const controlName = btn?.name || (ddl.name ? ddl.name.replace(/ddlCurrentCharacter$/, 'btnChangeCharacter') : '');

    return await aguardarLoadIframeInteract(iframe, () => {
        const form = ddl.form || docAtual.forms?.[0];
        if (form && controlName) {
            const evTarget = form.querySelector('input[name="__EVENTTARGET"]');
            const evArg = form.querySelector('input[name="__EVENTARGUMENT"]');
            if (evTarget) evTarget.value = controlName;
            if (evArg) evArg.value = '';
        }
        if (btn && typeof btn.click === 'function') {
            btn.click();
        } else if (controlName && typeof iframe.contentWindow?.__doPostBack === 'function') {
            iframe.contentWindow.__doPostBack(controlName, '');
        } else if (form) {
            form.submit();
        } else {
            throw new Error(tUtils('Botão de troca de personagem não encontrado.', 'Character switch button not found.'));
        }
    });
}

function encontrarGuidNoDropdownConta(docAtual, nomeAlvo) {
    const ctx = lerContextoDropdownConta(docAtual);
    if (!ctx) return '';
    const normAlvo = normalizarComparacaoContaInteract(nomeAlvo);
    const hit = ctx.opcoesDropdownChars.find(o => normalizarComparacaoContaInteract(o.text) === normAlvo);
    return hit ? hit.guid : '';
}

async function restaurarPersonagemContaViaFetch(pagRef, guidInicial, nomeInicial, idInicial) {
    const urlCharBase = `${window.location.origin}/World/Popmundo.aspx/Character`;
    let pag = pagRef;
    if (!pag || !pag.doc) {
        try {
            const resp = await buscarPaginaComUrlBackground(urlCharBase, window.location.href);
            pag = { urlFinal: resp.urlFinal, doc: parseHTML(resp.html) };
        } catch (_) {
            return false;
        }
    }

    const ctxAtual = lerContextoDropdownConta(pag.doc);
    const idAtual = extrairCharIdDeDocOuUrl(pag.doc, pag.urlFinal);
    if (idInicial && idAtual && String(idAtual) === String(idInicial)) return true;
    if (guidInicial && ctxAtual && ctxAtual.guidAnterior === guidInicial) return true;

    if (guidInicial && ctxAtual && ctxAtual.opcoesDropdownChars.some(o => o.guid === guidInicial)) {
        const res = await acionarTrocaDropdownContaFetch(pag.urlFinal, pag.doc, guidInicial);
        if (res) return true;
    }

    const guidByName = nomeInicial ? encontrarGuidNoDropdownConta(pag.doc, nomeInicial) : '';
    if (guidByName) {
        const res = await acionarTrocaDropdownContaFetch(pag.urlFinal, pag.doc, guidByName);
        if (res) return true;
    }

    if (ctxAtual?.optSelecao) {
        const pagChoose = await acionarTrocaDropdownContaFetch(pag.urlFinal, pag.doc, ctxAtual.optSelecao.value);
        if (pagChoose) {
            const cards = extrairCardsEscolhaPersonagemConta(pagChoose.doc);
            const normIni = normalizarComparacaoContaInteract(nomeInicial);
            const alvoCard = cards.find(c => idInicial && String(c.id) === String(idInicial))
                || cards.find(c => normIni && normalizarComparacaoContaInteract(c.name) === normIni);
            if (alvoCard) {
                const res = await acionarBotaoEscolherCharFetch(pagChoose.urlFinal, pagChoose.doc, alvoCard);
                if (res) return true;
            }
        }
    }
    return false;
}

function lerCharsContaSalvosInteract() {
    try {
        const raw = lerValor(KEY_CONTA_CHARS_INTERACAO, null);
        if (!raw) return [];
        const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
        if (!Array.isArray(parsed)) return [];
        return parsed
            .filter(c => c && (c.name || c.id))
            .map(c => ({
                id: String(c.id || '').trim(),
                name: normalizarNomeContaInteract(c.name || `Char ${c.id}`),
                guid: String(c.guid || '').trim(),
                enabled: c.enabled !== false,
                phoneEnabled: c.phoneEnabled !== false
            }));
    } catch (_) {
        return [];
    }
}

function salvarCharsContaInteract(lista) {
    const clean = (Array.isArray(lista) ? lista : []).map(c => ({
        id: String(c.id || '').trim(),
        name: normalizarNomeContaInteract(c.name || ''),
        guid: String(c.guid || '').trim(),
        enabled: c.enabled !== false,
        phoneEnabled: c.phoneEnabled !== false
    }));
    gravarValor(KEY_CONTA_CHARS_INTERACAO, JSON.stringify(clean));
    return clean;
}

function renderizarListaCharsPorCampoUi({ listElId, countElId, campoFlag, accentColor, sufixoExtra = '' }) {
    const listEl = document.getElementById(listElId);
    const countEl = document.getElementById(countElId);
    const lista = lerCharsContaSalvosInteract();
    const ativosCount = lista.filter(c => c[campoFlag] !== false).length;

    if (countEl) {
        const baseCount = lista.length
            ? fmtUtils('({ativos}/{tot})', '({ativos}/{tot})', { ativos: ativosCount, tot: lista.length })
            : '';
        countEl.textContent = [baseCount, sufixoExtra].filter(Boolean).join(' · ');
    }
    if (!listEl) return;

    while (listEl.firstChild) listEl.removeChild(listEl.firstChild);

    if (!lista.length) {
        const emptyEl = document.createElement('div');
        emptyEl.style.cssText = 'color:#94a3b8;text-align:center;padding:4px 2px;';
        emptyEl.textContent = tUtils('Nenhum personagem carregado ainda.', 'No characters loaded yet.');
        listEl.appendChild(emptyEl);
        return;
    }

    lista.forEach((ch, idx) => {
        const row = document.createElement('label');
        row.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:6px;cursor:pointer;padding:2px 3px;border-radius:4px;';

        const left = document.createElement('span');
        left.style.cssText = 'display:flex;align-items:center;gap:5px;min-width:0;';

        const chk = document.createElement('input');
        chk.type = 'checkbox';
        chk.checked = ch[campoFlag] !== false;
        chk.style.cssText = `margin:0;cursor:pointer;accent-color:${accentColor};flex-shrink:0;`;
        chk.onchange = () => {
            const atual = lerCharsContaSalvosInteract();
            if (atual[idx]) {
                atual[idx][campoFlag] = Boolean(chk.checked);
                salvarCharsContaInteract(atual);
                renderizarListaCharsContaUi();
            }
        };

        const nm = document.createElement('span');
        nm.style.cssText = 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#e5e7eb;';
        nm.textContent = `${idx + 1}. ${ch.name}`;

        left.appendChild(chk);
        left.appendChild(nm);
        row.appendChild(left);
        listEl.appendChild(row);
    });
}

function renderizarListaCharsContaUi() {
    renderizarListaCharsPorCampoUi({
        listElId: 'char-interacao-conta-lista',
        countElId: 'char-interacao-conta-count',
        campoFlag: 'enabled',
        accentColor: '#38bdf8'
    });
    const telefoneAtivoIniciar = lerFlagSalvaSomenteTelefone();
    renderizarListaCharsPorCampoUi({
        listElId: 'char-interacao-tel-lista',
        countElId: 'char-interacao-telefone-count',
        campoFlag: 'phoneEnabled',
        accentColor: '#22c55e',
        sufixoExtra: telefoneAtivoIniciar ? tUtils('Ativo', 'On') : ''
    });
}

function inserirBannerTopoInteracao(bannerEl) {
    const contentEl = document.getElementById('ppm-content') || document.querySelector?.('#ctl00_cphLeftColumn');
    const notifEl = document.getElementById('ppm-notifications');
    if (contentEl && typeof contentEl.insertBefore === 'function' && contentEl.children?.length) {
        contentEl.insertBefore(bannerEl, contentEl.children[0]);
    } else if (notifEl && notifEl.parentNode && typeof notifEl.parentNode.insertBefore === 'function') {
        notifEl.parentNode.insertBefore(bannerEl, notifEl);
    } else if (contentEl && typeof contentEl.appendChild === 'function') {
        contentEl.appendChild(bannerEl);
    } else if (document.body) {
        bannerEl.style.position = 'fixed';
        bannerEl.style.top = '10px';
        bannerEl.style.left = '50%';
        bannerEl.style.transform = 'translateX(-50%)';
        bannerEl.style.zIndex = '2147483645';
        bannerEl.style.maxWidth = '640px';
        bannerEl.style.width = 'calc(100vw - 32px)';
        document.body.appendChild(bannerEl);
    }
}

function removerBannerTopoInteracao() {
    const el = document.getElementById(INTERACAO_BANNER_TOPO_ID);
    if (el && el.parentNode) el.parentNode.removeChild(el);
}

function renderizarBannerTopoInteracao() {
    if (!execucaoTodosEmAndamento || typeof document === 'undefined' || !document.body) {
        removerBannerTopoInteracao();
        return;
    }

    const tituloMsg = tUtils(
        '🔄 Interação em andamento (não navegue até concluir)...',
        '🔄 Interaction in progress (do not navigate until finished)...'
    );
    const existente = document.getElementById(INTERACAO_BANNER_TOPO_ID);
    if (existente) {
        const msgEl = existente.querySelector('#char-interacao-banner-msg');
        const progEl = existente.querySelector('#char-interacao-banner-prog');
        if (msgEl) msgEl.textContent = tituloMsg;
        if (progEl) {
            progEl.textContent = bannerProgressoTexto || '';
            progEl.style.display = bannerProgressoTexto ? 'block' : 'none';
        }
        return;
    }

    const banner = document.createElement('div');
    banner.id = INTERACAO_BANNER_TOPO_ID;
    banner.style.cssText = [
        'display:flex',
        'align-items:center',
        'justify-content:space-between',
        'gap:10px',
        'flex-wrap:wrap',
        'padding:8px 12px',
        'margin:0 0 8px 0',
        'border-radius:8px',
        'background:rgba(120, 53, 15, 0.94)',
        'border:1px solid #fbbf24',
        'border-left:4px solid #fbbf24',
        'color:#fef3c7',
        'font-family:"Segoe UI",system-ui,-apple-system,Arial,sans-serif',
        'font-size:12px',
        'line-height:1.35',
        'box-sizing:border-box',
        'box-shadow:0 3px 10px rgba(0,0,0,0.18)'
    ].join(';');

    const textCol = document.createElement('div');
    textCol.style.cssText = 'flex:1;min-width:220px;';

    const msgDiv = document.createElement('div');
    msgDiv.id = 'char-interacao-banner-msg';
    msgDiv.style.fontWeight = '700';
    msgDiv.textContent = tituloMsg;

    const progDiv = document.createElement('div');
    progDiv.id = 'char-interacao-banner-prog';
    progDiv.style.cssText = `margin-top:2px;font-size:11px;opacity:0.92;display:${bannerProgressoTexto ? 'block' : 'none'};`;
    progDiv.textContent = bannerProgressoTexto || '';

    textCol.appendChild(msgDiv);
    textCol.appendChild(progDiv);

    const btnStop = document.createElement('button');
    btnStop.id = 'char-interacao-banner-stop';
    btnStop.type = 'button';
    btnStop.textContent = `⏹ ${tUtils('Parar', 'Stop')}`;
    btnStop.style.cssText = 'padding:4px 9px;border-radius:6px;font-size:11px;font-weight:700;cursor:pointer;background:rgba(245,158,11,0.25);color:#fef3c7;border:1px solid #fbbf24;flex-shrink:0;';
    btnStop.onclick = () => {
        execucaoAbortada = true;
        bannerProgressoTexto = tUtils('Cancelando e voltando para o personagem inicial...', 'Cancelling and returning to initial character...');
        renderizarBannerTopoInteracao();
        atualizarJanelaStatusInteracao(tUtils('Parando e restaurando char inicial...', 'Stopping and restoring initial char...'));
    };

    banner.appendChild(textCol);
    banner.appendChild(btnStop);
    inserirBannerTopoInteracao(banner);
}

function docPertenceAoAlvoInteract(doc, urlFinal, alvo) {
    if (!doc || !alvo) return false;
    if (/\/ChooseCharacter/i.test(urlFinal || '')) return false;
    const idDoc = extrairCharIdDeDocOuUrl(doc, urlFinal);
    if (alvo.id && idDoc && String(alvo.id) === String(idDoc)) return true;
    const nomeBarra = lerContextoDropdownConta(doc)?.nomeAtivoBarra || '';
    const nomePerfil = extrairNomePersonagemDoPerfil(doc) || '';
    const normAlvo = normalizarComparacaoContaInteract(alvo.name);
    if (normAlvo) {
        if (nomeBarra && normalizarComparacaoContaInteract(nomeBarra) === normAlvo) return true;
        if (nomePerfil && normalizarComparacaoContaInteract(nomePerfil) === normAlvo) return true;
    }
    return false;
}

async function restaurarPersonagemContaViaIframe(guidInicial, nomeInicial, idInicial) {
    if (typeof document === 'undefined' || !document.body) return false;
    const iframe = criarIframeDeteccaoInteract();
    if (!iframe) return false;
    const urlCharBase = `${window.location.origin}/World/Popmundo.aspx/Character`;
    const normIni = normalizarComparacaoContaInteract(nomeInicial);
    let docAtual = null;
    try {
        docAtual = await aguardarLoadIframeInteract(iframe, () => {
            iframe.src = urlCharBase;
        });
        const idCur = extrairCharIdDeDocOuUrl(docAtual, docAtual?.location?.href || '');
        if (idInicial && idCur && String(idCur) === String(idInicial)) return true;

        const ddlI = docAtual?.querySelector?.("select[id$='_ucCharacterBar_ddlCurrentCharacter'], select[id*='ddlCurrentCharacter']");
        if (guidInicial && ddlI && Array.from(ddlI.options || []).some(o => String(o.value || '').trim() === guidInicial)) {
            await acionarTrocaDropdownIframeInteract(iframe, docAtual, guidInicial);
            return true;
        }
        let cards = extrairCardsEscolhaPersonagemConta(docAtual);
        if (!cards.length) {
            const optSel = Array.from(ddlI?.options || []).find(o => ehOpcaoSelecaoPersonagemInteract(o.text || o.textContent || ''));
            if (optSel) {
                docAtual = await acionarTrocaDropdownIframeInteract(iframe, docAtual, optSel.value);
                cards = extrairCardsEscolhaPersonagemConta(docAtual);
            }
        }
        const cardAlvo =
            cards.find(c => idInicial && String(c.id) === String(idInicial)) ||
            cards.find(c => normIni && normalizarComparacaoContaInteract(c.name) === normIni);
        if (cardAlvo?.btnEscolher) {
            await aguardarLoadIframeInteract(iframe, () => cardAlvo.btnEscolher.click());
            return true;
        }
        return false;
    } catch (_) {
        return false;
    } finally {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    }
}

async function trocarPersonagemViaIframeInteract(optSelValue, alvo) {
    if (typeof document === 'undefined' || !document.body) return false;
    const iframe = criarIframeDeteccaoInteract();
    if (!iframe) return false;
    const urlCharBase = `${window.location.origin}/World/Popmundo.aspx/Character`;
    const normAlvo = normalizarComparacaoContaInteract(alvo.name);
    try {
        let docAtual = await aguardarLoadIframeInteract(iframe, () => {
            iframe.src = urlCharBase;
        });
        if (docPertenceAoAlvoInteract(docAtual, docAtual?.location?.href || '', alvo)) {
            return true;
        }

        const ddlI = docAtual?.querySelector?.("select[id$='_ucCharacterBar_ddlCurrentCharacter'], select[id*='ddlCurrentCharacter']");
        const optDireta = Array.from(ddlI?.options || []).find(o => {
            const val = String(o.value || '').trim();
            if (!val || val === '-1' || val === '0') return false;
            if (alvo.guid && val === alvo.guid) return true;
            return normAlvo && normalizarComparacaoContaInteract(o.text || o.textContent || '') === normAlvo;
        });
        if (optDireta && !ehOpcaoSelecaoPersonagemInteract(optDireta.text || optDireta.textContent || '')) {
            docAtual = await acionarTrocaDropdownIframeInteract(iframe, docAtual, optDireta.value);
            if (docPertenceAoAlvoInteract(docAtual, docAtual?.location?.href || '', alvo)) {
                return true;
            }
        }

        const optSelVal = optSelValue || Array.from(ddlI?.options || []).find(o => ehOpcaoSelecaoPersonagemInteract(o.text || o.textContent || ''))?.value;
        if (!optSelVal) return false;

        docAtual = await acionarTrocaDropdownIframeInteract(iframe, docAtual, optSelVal);
        const cards = extrairCardsEscolhaPersonagemConta(docAtual);
        const cardAlvo =
            cards.find(c => alvo.id && String(c.id) === String(alvo.id)) ||
            cards.find(c => normAlvo && normalizarComparacaoContaInteract(c.name) === normAlvo);
        if (!cardAlvo?.btnEscolher) return false;
        docAtual = await aguardarLoadIframeInteract(iframe, () => cardAlvo.btnEscolher.click());
        return docPertenceAoAlvoInteract(docAtual, docAtual?.location?.href || '', alvo) || true;
    } catch (_) {
        return false;
    } finally {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    }
}

async function detectarPersonagensViaFetchInteract(ctxInfo, enabledPorChave) {
    const urlCharBase = `${window.location.origin}/World/Popmundo.aspx/Character`;
    const respBase = await buscarPaginaComUrlBackground(urlCharBase, window.location.href);
    let pagAtual = { urlFinal: respBase.urlFinal, doc: parseHTML(respBase.html) };
    const ctxDoc = lerContextoDropdownConta(pagAtual.doc) || ctxInfo;
    if (!ctxDoc) return null;

    const guidAnterior = ctxDoc.guidAnterior || ctxInfo?.guidAnterior || '';
    const nomeAtivoBarra = ctxDoc.nomeAtivoBarra || ctxInfo?.nomeAtivoBarra || extrairNomePersonagemDoPerfil(pagAtual.doc) || '';
    const normAtivo = normalizarComparacaoContaInteract(nomeAtivoBarra);
    const idAtivoIni = extrairCharIdDeDocOuUrl(pagAtual.doc, pagAtual.urlFinal) || ctxInfo?.idAtivoIni || '';
    const opcoesDropdownChars = ctxDoc.opcoesDropdownChars || ctxInfo?.opcoesDropdownChars || [];
    const optSelecao = ctxDoc.optSelecao || ctxInfo?.optSelecao || null;

    if (!optSelecao) {
        if (opcoesDropdownChars.length > 0) {
            return opcoesDropdownChars.map(o => {
                const ehIni = normalizarComparacaoContaInteract(o.text) === normAtivo;
                const cid = ehIni ? idAtivoIni : '';
                const prevEn = (cid && enabledPorChave.get(`id:${cid}`)) ?? enabledPorChave.get(`nm:${normalizarComparacaoContaInteract(o.text)}`);
                return {
                    id: cid,
                    name: o.text,
                    guid: o.guid,
                    enabled: prevEn !== undefined ? prevEn : true
                };
            });
        }
        const nomeUnico = nomeAtivoBarra || `Char ${idAtivoIni || ''}`.trim();
        return [{ id: idAtivoIni, name: nomeUnico, guid: guidAnterior, enabled: true }];
    }

    let restaurado = false;
    try {
        const pagChoose = await acionarTrocaDropdownContaFetch(pagAtual.urlFinal, pagAtual.doc, optSelecao.value);
        if (!pagChoose) return null;
        pagAtual = pagChoose;
        const cards = extrairCardsEscolhaPersonagemConta(pagAtual.doc);
        if (!cards.length) {
            await restaurarPersonagemContaViaFetch(pagAtual, guidAnterior, nomeAtivoBarra, idAtivoIni);
            restaurado = true;
            return null;
        }

        if (idAtivoIni && normAtivo) {
            cards.forEach(c => {
                if (!c.id && normalizarComparacaoContaInteract(c.name) === normAtivo) {
                    c.id = idAtivoIni;
                }
            });
        }

        const faltantes = cards
            .filter(c => !c.id && c.btnEscolher)
            .map(c => ({ name: c.name, norm: normalizarComparacaoContaInteract(c.name) }));

        for (const alvo of faltantes) {
            const cardAtual = extrairCardsEscolhaPersonagemConta(pagAtual.doc).find(c => normalizarComparacaoContaInteract(c.name) === alvo.norm);
            if (!cardAtual?.btnEscolher) continue;
            const pagEntrou = await acionarBotaoEscolherCharFetch(pagAtual.urlFinal, pagAtual.doc, cardAtual);
            if (!pagEntrou) continue;
            pagAtual = pagEntrou;
            const idLido = extrairCharIdDeDocOuUrl(pagAtual.doc, pagAtual.urlFinal);
            if (idLido) {
                const orig = cards.find(c => normalizarComparacaoContaInteract(c.name) === alvo.norm);
                if (orig) orig.id = idLido;
            }
            const optVolta = lerContextoDropdownConta(pagAtual.doc)?.optSelecao;
            if (optVolta) {
                const voltou = await acionarTrocaDropdownContaFetch(pagAtual.urlFinal, pagAtual.doc, optVolta.value);
                if (voltou) pagAtual = voltou;
            }
        }

        await restaurarPersonagemContaViaFetch(pagAtual, guidAnterior, nomeAtivoBarra, idAtivoIni);
        restaurado = true;

        return cards.map(card => {
            const guidMatch = opcoesDropdownChars.find(o => normalizarComparacaoContaInteract(o.text) === normalizarComparacaoContaInteract(card.name));
            const prevEn = (card.id && enabledPorChave.get(`id:${card.id}`)) ?? enabledPorChave.get(`nm:${normalizarComparacaoContaInteract(card.name)}`);
            return {
                id: card.id || '',
                name: card.name,
                guid: guidMatch?.guid || '',
                enabled: prevEn !== undefined ? prevEn : true
            };
        });
    } finally {
        if (!restaurado) {
            await restaurarPersonagemContaViaFetch(pagAtual, guidAnterior, nomeAtivoBarra, idAtivoIni);
        }
    }
}

async function detectarPersonagensViaIframeInteract(ctxInfo, enabledPorChave) {
    if (typeof document === 'undefined' || !document.body || !ctxInfo?.optSelecao) return null;
    const iframe = criarIframeDeteccaoInteract();
    if (!iframe) return null;
    const urlCharBase = `${window.location.origin}/World/Popmundo.aspx/Character`;
    const { guidAnterior, nomeAtivoBarra, idAtivoIni, optSelecao, opcoesDropdownChars } = ctxInfo;
    const normAtivo = normalizarComparacaoContaInteract(nomeAtivoBarra);
    let docAtual = null;
    let restaurado = false;

    async function tentarVoltar(docRef) {
        if (restaurado || !guidAnterior || !docRef) return;
        try {
            const ddlI = docRef.querySelector?.("select[id$='_ucCharacterBar_ddlCurrentCharacter'], select[id*='ddlCurrentCharacter']");
            if (ddlI && Array.from(ddlI.options || []).some(o => String(o.value || '').trim() === guidAnterior)) {
                await acionarTrocaDropdownIframeInteract(iframe, docRef, guidAnterior);
                restaurado = true;
                return;
            }
            let cardsI = extrairCardsEscolhaPersonagemConta(docRef);
            if (!cardsI.length) {
                const optSelI = Array.from(ddlI?.options || []).find(o => ehOpcaoSelecaoPersonagemInteract(o.text || o.textContent || ''));
                if (optSelI) {
                    const docChooseI = await acionarTrocaDropdownIframeInteract(iframe, docRef, optSelI.value);
                    cardsI = extrairCardsEscolhaPersonagemConta(docChooseI);
                }
            }
            const cardAlvo =
                cardsI.find(c => idAtivoIni && String(c.id) === String(idAtivoIni)) ||
                cardsI.find(c => normAtivo && normalizarComparacaoContaInteract(c.name) === normAtivo);
            if (cardAlvo?.btnEscolher) {
                await aguardarLoadIframeInteract(iframe, () => cardAlvo.btnEscolher.click());
                restaurado = true;
            }
        } catch (_) {}
    }

    try {
        docAtual = await aguardarLoadIframeInteract(iframe, () => {
            iframe.src = urlCharBase;
        });
        docAtual = await acionarTrocaDropdownIframeInteract(iframe, docAtual, optSelecao.value);
        const cards = extrairCardsEscolhaPersonagemConta(docAtual);
        if (!cards.length) {
            await tentarVoltar(docAtual);
            return [];
        }

        if (idAtivoIni && normAtivo) {
            cards.forEach(c => {
                if (!c.id && normalizarComparacaoContaInteract(c.name) === normAtivo) {
                    c.id = idAtivoIni;
                }
            });
        }

        const faltantes = cards
            .filter(c => !c.id && c.btnEscolher)
            .map(c => ({ name: c.name, norm: normalizarComparacaoContaInteract(c.name) }));

        for (const alvo of faltantes) {
            const cardAtual = extrairCardsEscolhaPersonagemConta(docAtual).find(c => normalizarComparacaoContaInteract(c.name) === alvo.norm);
            if (!cardAtual?.btnEscolher) continue;
            docAtual = await aguardarLoadIframeInteract(iframe, () => cardAtual.btnEscolher.click());
            const idLido = extrairCharIdDeDocOuUrl(docAtual, docAtual?.location?.href || '');
            if (idLido) {
                const orig = cards.find(c => normalizarComparacaoContaInteract(c.name) === alvo.norm);
                if (orig) orig.id = idLido;
            }
            const ddlVolta = docAtual?.querySelector?.("select[id$='_ucCharacterBar_ddlCurrentCharacter'], select[id*='ddlCurrentCharacter']");
            const optSelVolta = Array.from(ddlVolta?.options || []).find(o => ehOpcaoSelecaoPersonagemInteract(o.text || o.textContent || ''));
            if (optSelVolta) {
                docAtual = await acionarTrocaDropdownIframeInteract(iframe, docAtual, optSelVolta.value);
            }
        }

        await tentarVoltar(docAtual);

        return cards.map(card => {
            const guidMatch = (opcoesDropdownChars || []).find(o => normalizarComparacaoContaInteract(o.text) === normalizarComparacaoContaInteract(card.name));
            const prevEn = (card.id && enabledPorChave.get(`id:${card.id}`)) ?? enabledPorChave.get(`nm:${normalizarComparacaoContaInteract(card.name)}`);
            return {
                id: card.id || '',
                name: card.name,
                guid: guidMatch?.guid || '',
                enabled: prevEn !== undefined ? prevEn : true
            };
        });
    } finally {
        if (!restaurado && docAtual) await tentarVoltar(docAtual);
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    }
}

async function carregarPersonagensDaContaInteract(silencioso = false) {
    if (carregamentoContaEmAndamento) return lerCharsContaSalvosInteract();
    carregamentoContaEmAndamento = true;
    atualizarEstadoBotaoPararInteracoes();
    if (!silencioso) {
        atualizarJanelaStatusInteracao(tUtils('Carregando personagens da conta...', 'Loading account characters...'));
    }

    const antigos = lerCharsContaSalvosInteract();
    const enabledPorChave = new Map();
    antigos.forEach(c => {
        if (c.id) enabledPorChave.set(`id:${c.id}`, c.enabled !== false);
        if (c.name) enabledPorChave.set(`nm:${normalizarComparacaoContaInteract(c.name)}`, c.enabled !== false);
    });

    try {
        const ctxLive = lerContextoDropdownConta(document);
        const idLive = extrairCharIdDeDocOuUrl(document, window.location.href) || '';
        const ctxHint = ctxLive ? Object.assign({}, ctxLive, { idAtivoIni: idLive }) : null;

        let listaFinal = null;
        try {
            listaFinal = await detectarPersonagensViaFetchInteract(ctxHint, enabledPorChave);
        } catch (errFetch) {
            console.warn('[Char-Interação] Falha na detecção via fetch:', errFetch);
            listaFinal = null;
        }

        if (!Array.isArray(listaFinal) || listaFinal.length === 0) {
            let ctxIframe = ctxHint;
            if (!ctxIframe) {
                const urlCharBase = `${window.location.origin}/World/Popmundo.aspx/Character`;
                const respBase = await buscarPaginaComUrlBackground(urlCharBase, window.location.href);
                const docBase = parseHTML(respBase.html);
                const ctxParsed = lerContextoDropdownConta(docBase);
                if (ctxParsed) {
                    ctxIframe = Object.assign({}, ctxParsed, {
                        idAtivoIni: extrairCharIdDeDocOuUrl(docBase, respBase.urlFinal) || ''
                    });
                }
            }
            if (ctxIframe?.optSelecao) {
                try {
                    const viaIframe = await detectarPersonagensViaIframeInteract(ctxIframe, enabledPorChave);
                    if (Array.isArray(viaIframe) && viaIframe.length > 0) {
                        listaFinal = viaIframe;
                    }
                } catch (errIframe) {
                    console.warn('[Char-Interação] Falha na detecção via iframe:', errIframe);
                }
            }
        }

        if (!Array.isArray(listaFinal) || listaFinal.length === 0) {
            if (!silencioso) {
                atualizarJanelaStatusInteracao(tUtils('Nenhum personagem encontrado na conta.', 'No characters found on account.'));
            }
            return antigos;
        }

        const phoneEnabledPorChave = new Map();
        antigos.forEach(c => {
            if (c.id) phoneEnabledPorChave.set(`id:${c.id}`, c.phoneEnabled !== false);
            if (c.name) phoneEnabledPorChave.set(`nm:${normalizarComparacaoContaInteract(c.name)}`, c.phoneEnabled !== false);
        });
        listaFinal = listaFinal.map(c => {
            const norm = normalizarComparacaoContaInteract(c.name || '');
            const prevPhone = (c.id && phoneEnabledPorChave.has(`id:${c.id}`))
                ? phoneEnabledPorChave.get(`id:${c.id}`)
                : (norm && phoneEnabledPorChave.has(`nm:${norm}`) ? phoneEnabledPorChave.get(`nm:${norm}`) : true);
            return { ...c, phoneEnabled: prevPhone };
        });

        const salvos = salvarCharsContaInteract(listaFinal);
        renderizarListaCharsContaUi();
        if (!silencioso) {
            atualizarJanelaStatusInteracao(fmtUtils('{n} personagem(ns) carregado(s).', '{n} character(s) loaded.', { n: salvos.length }));
        }
        return salvos;
    } catch (err) {
        if (!silencioso) {
            atualizarJanelaStatusInteracao(fmtUtils('Erro ao carregar chars: {msg}', 'Error loading chars: {msg}', { msg: err.message }));
        }
        return antigos;
    } finally {
        carregamentoContaEmAndamento = false;
        atualizarEstadoBotaoPararInteracoes();
    }
}

async function executarInteracaoEmTodosOsChars(opts = {}) {
    if (execucaoInteracoesEmAndamento || execucaoTodosEmAndamento || leituraPreviaEmAndamento) return;

    const modoTelefone = Boolean(opts && opts.modoTelefone);
    const campoAlvo = modoTelefone ? 'phoneEnabled' : 'enabled';

    let contaChars = lerCharsContaSalvosInteract();
    if (!contaChars.length) {
        contaChars = await carregarPersonagensDaContaInteract(false);
    }
    const alvos = contaChars.filter(c => c[campoAlvo] !== false);
    if (!alvos.length) {
        atualizarJanelaStatusInteracao(tUtils('Selecione ao menos 1 personagem na lista.', 'Select at least 1 character in the list.'));
        return;
    }

    execucaoInteracoesEmAndamento = true;
    execucaoTodosEmAndamento = true;
    execucaoTelefoneTodosEmAndamento = modoTelefone;
    forcarSomenteTelefoneNaSessao = modoTelefone;
    execucaoAbortada = false;
    bannerProgressoTexto = modoTelefone
        ? fmtUtils('Ligação 0/{tot}: preparando...', 'Phone call 0/{tot}: preparing...', { tot: alvos.length })
        : fmtUtils('Interação 0/{tot}: preparando...', 'Interaction 0/{tot}: preparing...', { tot: alvos.length });
    renderizarBannerTopoInteracao();
    atualizarEstadoBotaoIniciarGui(true);
    atualizarEstadoBotaoPararInteracoes();

    const urlCharBase = `${window.location.origin}/World/Popmundo.aspx/Character`;
    let pagSessao = null;
    let guidInicial = '';
    let nomeInicial = '';
    let idInicial = '';
    let charsProcessados = 0;

    try {
        const respIni = await buscarPaginaComUrlBackground(urlCharBase, window.location.href);
        pagSessao = { urlFinal: respIni.urlFinal, doc: parseHTML(respIni.html) };
        const ctxIni = lerContextoDropdownConta(pagSessao.doc);
        guidInicial = ctxIni?.guidAnterior || '';
        nomeInicial = ctxIni?.nomeAtivoBarra || extrairNomePersonagemDoPerfil(pagSessao.doc) || '';
        idInicial = extrairCharIdDeDocOuUrl(pagSessao.doc, pagSessao.urlFinal) || '';

        iniciarInteracaoFlag(0, idInicial || 'default');

        for (let i = 0; i < alvos.length; i++) {
            if (execucaoAbortada) break;

            const alvo = alvos[i];
            const prefixoProgresso = fmtUtils('Interação {cur}/{tot}: {name}', 'Interaction {cur}/{tot}: {name}', {
                cur: i + 1,
                tot: alvos.length,
                name: alvo.name
            });
            bannerProgressoTexto = `${prefixoProgresso}...`;
            renderizarBannerTopoInteracao();
            atualizarJanelaStatusInteracao(bannerProgressoTexto);

            // Muda para o personagem alvo se não for o ativo no momento (verificando sempre se a troca realmente ocorreu)
            let jaNoAlvo = docPertenceAoAlvoInteract(pagSessao.doc, pagSessao.urlFinal, alvo);

            if (!jaNoAlvo) {
                let trocou = false;
                const guidDireto = (alvo.guid && lerContextoDropdownConta(pagSessao.doc)?.opcoesDropdownChars?.some(o => o.guid === alvo.guid))
                    ? alvo.guid
                    : encontrarGuidNoDropdownConta(pagSessao.doc, alvo.name);

                if (guidDireto) {
                    const nextPag = await acionarTrocaDropdownContaFetch(pagSessao.urlFinal, pagSessao.doc, guidDireto);
                    if (nextPag) {
                        if (docPertenceAoAlvoInteract(nextPag.doc, nextPag.urlFinal, alvo)) {
                            pagSessao = nextPag;
                            trocou = true;
                        } else if (!/\/ChooseCharacter/i.test(nextPag.urlFinal || '')) {
                            const respOvCheck = await buscarPaginaComUrlBackground(urlCharBase, nextPag.urlFinal);
                            const pagOvCheck = { urlFinal: respOvCheck.urlFinal, doc: parseHTML(respOvCheck.html) };
                            if (docPertenceAoAlvoInteract(pagOvCheck.doc, pagOvCheck.urlFinal, alvo)) {
                                pagSessao = pagOvCheck;
                                trocou = true;
                            }
                        }
                    }
                }

                if (!trocou) {
                    const optSel = lerContextoDropdownConta(pagSessao.doc)?.optSelecao || lerContextoDropdownConta(document)?.optSelecao;
                    if (optSel) {
                        const pagChoose = await acionarTrocaDropdownContaFetch(pagSessao.urlFinal, pagSessao.doc, optSel.value);
                        if (pagChoose) {
                            const cards = extrairCardsEscolhaPersonagemConta(pagChoose.doc);
                            const normAlvo = normalizarComparacaoContaInteract(alvo.name);
                            const cardAlvo = cards.find(c => alvo.id && String(c.id) === String(alvo.id))
                                || cards.find(c => normAlvo && normalizarComparacaoContaInteract(c.name) === normAlvo);
                            if (cardAlvo) {
                                const resEscolha = await acionarBotaoEscolherCharFetch(pagChoose.urlFinal, pagChoose.doc, cardAlvo);
                                if (resEscolha && docPertenceAoAlvoInteract(resEscolha.doc, resEscolha.urlFinal, alvo)) {
                                    pagSessao = resEscolha;
                                    trocou = true;
                                }
                            }
                        }
                        if (!trocou) {
                            const okIframe = await trocarPersonagemViaIframeInteract(optSel.value, alvo);
                            if (okIframe) {
                                await aguardarRitmoHumano(DELAY_NAVEGACAO_MIN_MS, DELAY_NAVEGACAO_MAX_MS);
                                const respOvTroca = await buscarPaginaComUrlBackground(urlCharBase, urlCharBase);
                                pagSessao = { urlFinal: respOvTroca.urlFinal, doc: parseHTML(respOvTroca.html) };
                                trocou = docPertenceAoAlvoInteract(pagSessao.doc, pagSessao.urlFinal, alvo);
                            }
                        }
                    }
                }
                jaNoAlvo = trocou || docPertenceAoAlvoInteract(pagSessao.doc, pagSessao.urlFinal, alvo);
            }

            if (execucaoAbortada) break;

            // Garante que estamos lendo a visão geral do personagem alvo para obter ID, cidade, local e link de Relacionamentos
            let docChar = pagSessao.doc;
            let urlChar = pagSessao.urlFinal;
            let charIdAtivo = extrairCharIdDeDocOuUrl(docChar, urlChar) || alvo.id || '';
            if (!getIdCidadeInteracao(docChar) || /\/ChooseCharacter/i.test(urlChar || '') || !jaNoAlvo) {
                await aguardarRitmoHumano(DELAY_NAVEGACAO_MIN_MS, DELAY_NAVEGACAO_MAX_MS);
                const respOverview = await buscarPaginaComUrlBackground(urlCharBase, urlChar);
                urlChar = respOverview.urlFinal;
                docChar = parseHTML(respOverview.html);
                pagSessao = { urlFinal: urlChar, doc: docChar };
                charIdAtivo = extrairCharIdDeDocOuUrl(docChar, urlChar) || charIdAtivo;
                jaNoAlvo = docPertenceAoAlvoInteract(docChar, urlChar, alvo);
            }

            if (!jaNoAlvo) {
                registrarLogInteracao(fmtUtils('<b>Não foi possível alternar para {name}; pulando para o próximo.</b>', '<b>Could not switch to {name}; skipping to next.</b>', { name: alvo.name }));
                continue;
            }

            if (!alvo.id && charIdAtivo) {
                alvo.id = charIdAtivo;
            }

            const myCityId = getIdCidadeInteracao(docChar);
            const estadoSessao = {
                localAtualId: getIdLocalInteracao(docChar) || 0,
                houveAcoesNoServidor: false
            };

            const urlRelacoes = encontrarLinkMenuRelacionamentos(docChar)
                || `${window.location.origin}/World/Popmundo.aspx/Character/Relations/${charIdAtivo || ''}`;

            await aguardarRitmoHumano(DELAY_NAVEGACAO_MIN_MS, DELAY_NAVEGACAO_MAX_MS);
            if (execucaoAbortada) break;

            let respRel = await buscarPaginaComUrlBackground(urlRelacoes, urlChar);
            let docPagina = parseHTML(respRel.html);
            let urlPagina = respRel.urlFinal;
            let contatosTeste = extrairContatosDaPaginaRelacoes(docPagina, urlPagina);

            if (!contatosTeste.length) {
                const urlRelAtiva = `${window.location.origin}/World/Popmundo.aspx/Character/Relations`;
                if (urlRelacoes !== urlRelAtiva) {
                    await aguardarRitmoHumano(DELAY_NAVEGACAO_MIN_MS, DELAY_NAVEGACAO_MAX_MS);
                    const respRelAlt = await buscarPaginaComUrlBackground(urlRelAtiva, urlChar);
                    const docAlt = parseHTML(respRelAlt.html);
                    const contatosAlt = extrairContatosDaPaginaRelacoes(docAlt, respRelAlt.urlFinal);
                    if (contatosAlt.length > 0) {
                        respRel = respRelAlt;
                        docPagina = docAlt;
                        urlPagina = respRelAlt.urlFinal;
                        contatosTeste = contatosAlt;
                    }
                }
            }

            let ultimaUrlChar = urlPagina;
            charIdAtivo = extrairCharIdDeDocOuUrl(docPagina, urlPagina) || charIdAtivo || 'default';

            const totalPaginas = obterTotalPaginasDoDocumento(docPagina);
            let paginaAtual = obterPaginaAtualRelacoes(docPagina);
            const resumoChar = lerResumoListaRelacoes(charIdAtivo);
            const totalEstimado = Math.max(resumoChar?.totalChars || 0, contatosTeste.length);
            let processadosChar = 0;

            registrarLogInteracao(fmtUtils('<b>[{cur}/{tot}] {name}</b>: {n} contato(s) nesta página (pág. {pg}/{pgs}).', '<b>[{cur}/{tot}] {name}</b>: {n} contact(s) on this page (pg. {pg}/{pgs}).', {
                cur: i + 1,
                tot: alvos.length,
                name: alvo.name,
                n: contatosTeste.length,
                pg: paginaAtual,
                pgs: totalPaginas
            }));

            while (!execucaoAbortada) {
                const contatos = processadosChar === 0 ? contatosTeste : extrairContatosDaPaginaRelacoes(docPagina, urlPagina);
                const totExib = Math.max(totalEstimado, processadosChar + contatos.length);

                for (const contato of contatos) {
                    if (execucaoAbortada) break;
                    processadosChar++;
                    bannerProgressoTexto = `${prefixoProgresso} (${processadosChar}/${totExib})...`;
                    renderizarBannerTopoInteracao();
                    atualizarJanelaStatusInteracao(bannerProgressoTexto);

                    try {
                        ultimaUrlChar = await interagirComContatoViaFetch(contato, myCityId, urlPagina, estadoSessao, charIdAtivo);
                    } catch (err) {
                        registrarLogInteracao(fmtUtils('Erro ao interagir com <b>{name}</b>: {msg}', 'Error interacting with <b>{name}</b>: {msg}', { name: contato.nome || `ID ${contato.id}`, msg: err.message }));
                    }
                }

                if (execucaoAbortada || paginaAtual >= totalPaginas) {
                    break;
                }

                bannerProgressoTexto = `${prefixoProgresso} (pág. ${paginaAtual + 1}/${totalPaginas})...`;
                renderizarBannerTopoInteracao();
                const [minPagLoop, maxPagLoop] = obterFaixaCooldownEscalado(DELAY_LEITURA_PAGINAS_MIN_MS, DELAY_LEITURA_PAGINAS_MAX_MS);
                const proxima = await avancarPaginaRelacoesViaFetch(
                    docPagina,
                    paginaAtual,
                    urlPagina,
                    minPagLoop,
                    maxPagLoop
                );
                if (!proxima) break;

                docPagina = proxima.doc;
                urlPagina = proxima.urlFinal;
                ultimaUrlChar = urlPagina;
                paginaAtual = proxima.paginaAtual;
            }

            if (estadoSessao.houveAcoesNoServidor) {
                try {
                    const urlDrain = charIdAtivo ? `${urlCharBase}/${charIdAtivo}` : urlCharBase;
                    await aguardarRitmoHumano(DELAY_NAVEGACAO_MIN_MS, DELAY_NAVEGACAO_MAX_MS);
                    await buscarPaginaComUrlBackground(urlDrain, ultimaUrlChar);
                } catch (_) {}
            }

            charsProcessados++;
        }
    } catch (err) {
        registrarLogInteracao(fmtUtils('<b>Erro geral (Todos os chars):</b> {msg}', '<b>General error (All chars):</b> {msg}', { msg: err.message }));
        atualizarJanelaStatusInteracao(fmtUtils('Erro: {msg}', 'Error: {msg}', { msg: err.message }));
    } finally {
        if (nomeInicial || guidInicial || idInicial) {
            bannerProgressoTexto = fmtUtils('Voltando para o personagem inicial ({name})...', 'Returning to initial character ({name})...', { name: nomeInicial || idInicial });
            renderizarBannerTopoInteracao();
            atualizarJanelaStatusInteracao(bannerProgressoTexto);
            try {
                const restOk = await restaurarPersonagemContaViaFetch(pagSessao, guidInicial, nomeInicial, idInicial);
                if (!restOk) {
                    await restaurarPersonagemContaViaIframe(guidInicial, nomeInicial, idInicial);
                }
            } catch (_) {
                try {
                    await restaurarPersonagemContaViaIframe(guidInicial, nomeInicial, idInicial);
                } catch (_2) {}
            }
        }
        if (idInicial) {
            charAtualInteracao = String(idInicial).trim();
            gravarValor('popmundo_interacao_currentCharacterId', charAtualInteracao);
        }
        const abortadoFinal = execucaoAbortada;
        forcarSomenteTelefoneNaSessao = false;
        execucaoTelefoneTodosEmAndamento = false;
        execucaoTodosEmAndamento = false;
        execucaoInteracoesEmAndamento = false;
        execucaoAbortada = false;
        bannerProgressoTexto = '';
        removerBannerTopoInteracao();
        pararInteracaoFlag(idInicial || undefined);
        atualizarEstadoBotaoIniciarGui(false);
        atualizarEstadoBotaoPararInteracoes();

        if (!abortadoFinal) {
            registrarPendenciaAgrupamentoNotifsInteract(charsProcessados);
            compactarNotificacoesVerdesInteracao(document);
            const urlHomeInicial = idInicial
                ? `${window.location.origin}/World/Popmundo.aspx/Character/${idInicial}`
                : `${window.location.origin}/World/Popmundo.aspx/Character`;
            try {
                if (instanciaAtiva && typeof instanciaAtiva.desmontar === 'function') {
                    instanciaAtiva.desmontar();
                } else {
                    desmontar();
                }
                if (typeof onFecharCallback === 'function') {
                    onFecharCallback();
                }
            } catch (_) {}
            if (typeof window !== 'undefined' && window.location) {
                window.location.href = urlHomeInicial;
            }
        } else {
            ocultarNotificacoesPopmundoNaTela();
            atualizarJanelaStatusInteracao(
                fmtUtils('Interação interrompida ({n}/{tot} chars)', 'Interaction stopped ({n}/{tot} chars)', { n: charsProcessados, tot: alvos.length })
            );
        }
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
        inicializarPassivoNotificacoes,
        compactarNotificacoesVerdesInteracao,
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
