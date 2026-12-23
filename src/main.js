import { lerStorage, salvarStorage, lerModoVisualJogo, salvarModoVisualJogo } from './core/storage.js';
import { lerIdiomaUtils, salvarIdiomaUtils, tUtils, localeUtils } from './core/i18n.js';
import { criarModuloCapturadorShows } from './modules/banda-capturador-shows.js';
import { criarModuloManutencaoBanda } from './modules/banda-manutencao.js';
import { criarModuloControleBlog } from './modules/char-controle-blog.js';
import { criarModuloAssistenteViagem } from './modules/char-assistente-viagem.js';
import { criarModuloCharCasamentos } from './modules/char-casamentos.js';
import { criarModuloCharColetorAutografos } from './modules/char-coletor-autografos.js';
import { criarModuloCharInteracao } from './modules/char-interacao.js';
import { criarModuloCharItensTrade } from './modules/char-itens-trade.js';
import { criarModuloCharJoystickMapas } from './modules/char-joystick-mapas.js';
import { criarModuloCharUsoItens } from './modules/char-uso-itens.js';
import { criarModuloCharPichador } from './modules/char-pichador.js';
import { criarModuloManutencaoCompanhia } from './modules/cia-manutencao.js';
import { criarModuloCiaConvitesBandas, inicializarFrameOcultoCiaConvites } from './modules/cia-convites-bandas.js';
import { ModuloTelegramQuests } from './background/telegram-quests.js';
import { ModuloYouTubeMiniPlayer } from './background/youtube-mini-player.js';
import { ModuloBestAppearance } from './background/best-appearance.js';
import { ModuloDiarioOrganizador } from './background/diario-organizador.js';
import { ModuloResumoPersonagem } from './background/resumo-personagem.js';
import { ModuloOrganizadorRepertorio } from './background/organizador-repertorio.js';
import { ModuloPainelArtista } from './background/painel-artista.js';
import { ModuloFamiliaArvore } from './background/familia-arvore.js';
import { ModuloHistoricoDiversos } from './background/historico-diversos.js';
import { ModuloCorpoSaude } from './background/corpo-saude.js';
import { ModuloRoupasTatuagens } from './background/roupas-tatuagens.js';
import { ModuloTheInsider } from './background/the-insider.js';
import { ModuloLocalInfo } from './background/local-info.js';
import { ModuloCompanhiaLista } from './background/companhia-lista.js';

const VERSAO_SCRIPT = '1.7.10';
const STORAGE_KEY_MODULO_ATIVO = 'popmundo_utils_modulo_ativo_v1';
const STORAGE_KEY_PAINEL_MIN = 'popmundo_utils_painel_min_v1';
const STORAGE_KEY_PAINEL_POS = 'popmundo_utils_painel_pos_v1';
let solicitarMinimizacaoPrincipal = null;
let solicitarAlternarIdiomaPrincipal = null;

// =========================================================================
// REGISTRO DE MÓDULOS VISÍVEIS NO DROPDOWN (ordem alfabética por nome)
// =========================================================================
const modulos = [
    criarModuloCapturadorShows(),
    criarModuloManutencaoBanda(),
    criarModuloControleBlog(),
    criarModuloAssistenteViagem(),
    criarModuloCharCasamentos(),
    criarModuloCharColetorAutografos(),
    criarModuloCharInteracao(),
    criarModuloCharItensTrade(),
    criarModuloCharJoystickMapas(),
    criarModuloCharUsoItens(),
    criarModuloCharPichador(),
    criarModuloManutencaoCompanhia(),
    criarModuloCiaConvitesBandas()
];

function obterModulosOrdenados() {
    const loc = localeUtils();
    return [...modulos].sort((a, b) => a.nome.localeCompare(b.nome, loc, { sensitivity: 'base' }));
}

const modulosPorId = new Map(modulos.map(m => [m.id, m]));
let moduloMontadoAtual = null;
let idModuloMontadoAtual = '';
const modulosSegundoPlanoIniciados = new Set();
let aoRegistrarModuloExterno = null;

function obterHostCompartilhado() {
    if (typeof unsafeWindow !== 'undefined' && unsafeWindow) return unsafeWindow;
    return window;
}

function registrarModuloExterno(mod) {
    if (!mod || !mod.id || typeof mod.montar !== 'function') return false;
    const id = String(mod.id);
    const idx = modulos.findIndex(m => m.id === id);
    if (idx >= 0) {
        modulos[idx] = mod;
    } else {
        modulos.push(mod);
    }
    modulosPorId.set(id, mod);

    if (typeof mod.setHostManaged === 'function') {
        try {
            mod.setHostManaged(true, { idioma: lerIdiomaUtils() });
        } catch (e) {
            console.error(`[Popmundo Utils] Erro setHostManaged("${id}"):`, e);
        }
    }

    if (typeof mod.iniciarSegundoPlano === 'function' && !modulosSegundoPlanoIniciados.has(id)) {
        modulosSegundoPlanoIniciados.add(id);
        try {
            mod.iniciarSegundoPlano();
        } catch (e) {
            console.error(`[Popmundo Utils] Falha ao iniciar segundo plano externo de "${mod.nome}":`, e);
        }
    }

    if (typeof aoRegistrarModuloExterno === 'function') {
        aoRegistrarModuloExterno(mod);
    }
    return true;
}

function inicializarPonteModulosExternos() {
    const host = obterHostCompartilhado();
    host.__pmUtilsHostActive = true;
    host.__popmundoUtilsRegisterModule = registrarModuloExterno;
    if (Array.isArray(host.__pmUtilsPendingModules)) {
        const pendentes = host.__pmUtilsPendingModules.splice(0);
        pendentes.forEach(registrarModuloExterno);
    }
    if (!host.__pmUtilsBridgeListenerAttached) {
        host.__pmUtilsBridgeListenerAttached = true;
        window.addEventListener('popmundo-utils:register-module', (ev) => {
            if (ev && ev.detail) registrarModuloExterno(ev.detail);
        });
    }
    try {
        window.dispatchEvent(new CustomEvent('popmundo-utils:host-ready'));
    } catch (_) {}
}

function inicializarModulosSempreAtivos() {
    for (const mod of modulos) {
        if (typeof mod.iniciarSegundoPlano === 'function' && !modulosSegundoPlanoIniciados.has(mod.id)) {
            modulosSegundoPlanoIniciados.add(mod.id);
            try {
                mod.iniciarSegundoPlano();
            } catch (e) {
                console.error(`[Popmundo Utils] Falha ao iniciar segundo plano de "${mod.nome}":`, e);
            }
        }
    }
}

function textoPlaceholderModulo() {
    return tUtils(
        'Selecione um módulo acima para abri-lo em uma janela independente à direita.',
        'Select a module above to open it in an independent window on the right.'
    );
}

function desmontarModuloAtual(limparPersistencia = false) {
    if (moduloMontadoAtual) {
        try {
            if (typeof moduloMontadoAtual.desmontar === 'function') {
                moduloMontadoAtual.desmontar();
            }
        } catch (e) {
            console.error('[Popmundo Utils] Erro ao desmontar módulo:', e);
        }
        moduloMontadoAtual = null;
    }
    idModuloMontadoAtual = '';
    if (limparPersistencia) {
        salvarStorage(STORAGE_KEY_MODULO_ATIVO, '');
    }
}

function ativarModuloPorId(idModulo, selectEl = null, descEl = null) {
    desmontarModuloAtual(false);

    if (!idModulo || !modulosPorId.has(idModulo)) {
        salvarStorage(STORAGE_KEY_MODULO_ATIVO, '');
        if (selectEl) selectEl.value = '';
        if (descEl) {
            descEl.textContent = textoPlaceholderModulo();
            descEl.style.color = '#9ca3af';
        }
        return;
    }

    const mod = modulosPorId.get(idModulo);
    salvarStorage(STORAGE_KEY_MODULO_ATIVO, mod.naoRestaurarNoLoad ? '' : idModulo);
    idModuloMontadoAtual = idModulo;

    if (selectEl) selectEl.value = idModulo;
    if (descEl) {
        descEl.textContent = mod.descricao || '';
        descEl.style.color = '#e5e7eb';
    }

    moduloMontadoAtual = mod.montar({
        idioma: lerIdiomaUtils(),
        confirmar: (msg) => window.confirm(msg),
        minimizarPrincipal: () => {
            if (typeof solicitarMinimizacaoPrincipal === 'function') {
                solicitarMinimizacaoPrincipal();
            }
        },
        onAlternarIdioma: (novoIdioma) => {
            if (typeof solicitarAlternarIdiomaPrincipal === 'function') {
                solicitarAlternarIdiomaPrincipal(novoIdioma);
            }
        },
        onFechar: () => {
            desmontarModuloAtual(true);
            if (selectEl) selectEl.value = '';
            if (descEl) {
                descEl.textContent = textoPlaceholderModulo();
                descEl.style.color = '#9ca3af';
            }
        }
    });
}

// =========================================================================
// JANELA PRINCIPAL DO POPMUNDO UTILS (canto inferior esquerdo)
// =========================================================================
function montarJanelaPrincipal() {
    if (window.self !== window.top) {
        if (window.name === 'pm-unified-invites-frame-v3') {
            inicializarFrameOcultoCiaConvites();
        }
        return;
    }
    if (document.getElementById('popmundo-utils-janela-principal')) return;
    const alvo = document.body || document.documentElement;
    if (!alvo) return;

    inicializarModulosSempreAtivos();
    ModuloTelegramQuests.init();
    ModuloYouTubeMiniPlayer.init();
    ModuloBestAppearance.init();
    ModuloDiarioOrganizador.init();
    ModuloResumoPersonagem.init();
    ModuloOrganizadorRepertorio.init();
    ModuloPainelArtista.init();
    ModuloFamiliaArvore.init();
    ModuloHistoricoDiversos.init();
    ModuloCorpoSaude.init();
    ModuloRoupasTatuagens.init();
    ModuloTheInsider.init();
    ModuloLocalInfo.init();
    ModuloCompanhiaLista.init();

    const janela = document.createElement('div');
    janela.id = 'popmundo-utils-janela-principal';
    janela.style.cssText = [
        'position:fixed',
        'bottom:16px',
        'left:16px',
        'z-index:2147483646',
        'width:310px',
        'max-width:calc(100vw - 32px)',
        'background:#181b22',
        'color:#ffffff',
        'border:1px solid #3c4459',
        'border-radius:12px',
        'font-family:"Segoe UI",system-ui,-apple-system,Arial,sans-serif',
        'font-size:12px',
        'box-shadow:0 12px 28px rgba(0,0,0,0.55)',
        'overflow:hidden',
        'box-sizing:border-box'
    ].join(';');

    const cabecalho = document.createElement('div');
    cabecalho.style.cssText = [
        'display:flex',
        'align-items:center',
        'justify-content:space-between',
        'gap:8px',
        'padding:10px 12px',
        'background:#232732',
        'border-bottom:1px solid #2e3442',
        'user-select:none'
    ].join(';');

    const tituloWrap = document.createElement('div');
    tituloWrap.style.cssText = 'display:flex;align-items:baseline;gap:6px;min-width:0;';

    const titulo = document.createElement('span');
    titulo.textContent = 'Popmundo Utils';
    titulo.style.cssText = 'font-size:14px;font-weight:700;color:#ffffff;letter-spacing:0.2px;';

    const versaoSpan = document.createElement('span');
    versaoSpan.textContent = `v${VERSAO_SCRIPT}`;
    versaoSpan.style.cssText = 'font-size:10px;font-weight:600;color:#9ca3af;';

    const botoesCabecalho = document.createElement('div');
    botoesCabecalho.style.cssText = 'display:flex;align-items:center;gap:5px;flex-shrink:0;';

    const btnGuias = document.createElement('button');
    btnGuias.type = 'button';
    btnGuias.textContent = tUtils('Guias', 'Guides');
    btnGuias.title = tUtils('Abrir ou fechar Quests & Conquistas', 'Open or close Quests & Achievements');
    btnGuias.style.cssText = [
        'height:24px',
        'padding:0 8px',
        'display:inline-flex',
        'align-items:center',
        'justify-content:center',
        'background:#1e3a5f',
        'color:#bfdbfe',
        'border:1px solid #3b82f6',
        'border-radius:6px',
        'font-size:11px',
        'font-weight:700',
        'cursor:pointer',
        'flex-shrink:0'
    ].join(';');

    btnGuias.onclick = (e) => {
        e.stopPropagation();
        ModuloTelegramQuests.alternar();
    };

    const btnPos = document.createElement('button');
    btnPos.type = 'button';
    btnPos.style.cssText = [
        'width:26px',
        'height:24px',
        'display:inline-flex',
        'align-items:center',
        'justify-content:center',
        'background:#2b303d',
        'color:#cbd5e1',
        'border:1px solid #3c4354',
        'border-radius:6px',
        'padding:0',
        'cursor:pointer',
        'flex-shrink:0'
    ].join(';');

    const btnMin = document.createElement('button');
    btnMin.type = 'button';
    btnMin.textContent = '−';
    btnMin.title = tUtils('Minimizar ou expandir', 'Minimize or expand');
    btnMin.style.cssText = [
        'width:28px',
        'height:24px',
        'display:inline-flex',
        'align-items:center',
        'justify-content:center',
        'background:#2b303d',
        'color:#ffffff',
        'border:1px solid #3c4354',
        'border-radius:6px',
        'font-size:13px',
        'font-weight:700',
        'cursor:pointer',
        'flex-shrink:0'
    ].join(';');

    const corpo = document.createElement('div');
    corpo.style.cssText = 'padding:11px 12px 12px 12px;';

    const labelModulo = document.createElement('div');
    labelModulo.textContent = tUtils('Selecione o módulo:', 'Select module:');
    labelModulo.style.cssText = 'font-size:11px;font-weight:600;color:#cbd5e1;margin-bottom:6px;';

    const selectModulo = document.createElement('select');
    selectModulo.style.cssText = [
        'width:100%',
        'padding:5px 8px',
        'background:#232733',
        'color:#ffffff',
        'border:1px solid #444c61',
        'border-radius:7px',
        'font-size:11px',
        'font-weight:500',
        'cursor:pointer',
        'box-sizing:border-box'
    ].join(';');

    function popularSelectModulos(idSelecionado = '') {
        selectModulo.innerHTML = '';
        const optNenhum = document.createElement('option');
        optNenhum.value = '';
        optNenhum.textContent = tUtils('— Nenhum módulo selecionado —', '— No module selected —');
        optNenhum.style.backgroundColor = '#232733';
        optNenhum.style.color = '#ffffff';
        optNenhum.style.fontSize = '11px';
        selectModulo.appendChild(optNenhum);

        obterModulosOrdenados().forEach(mod => {
            const opt = document.createElement('option');
            opt.value = mod.id;
            opt.textContent = mod.nome;
            opt.style.backgroundColor = '#232733';
            opt.style.color = '#ffffff';
            opt.style.fontSize = '11px';
            selectModulo.appendChild(opt);
        });

        selectModulo.value = idSelecionado && modulosPorId.has(idSelecionado) ? idSelecionado : '';
    }

    popularSelectModulos('');

    const caixaDescricao = document.createElement('div');
    caixaDescricao.textContent = textoPlaceholderModulo();
    caixaDescricao.style.cssText = [
        'margin-top:8px',
        'padding:7px 9px',
        'background:#1e2330',
        'border:1px solid #2f364a',
        'border-radius:7px',
        'font-size:11px',
        'line-height:1.4',
        'color:#9ca3af'
    ].join(';');

    const caixaVisual = document.createElement('div');
    caixaVisual.style.cssText = [
        'margin-top:8px',
        'padding:7px 9px',
        'background:#1e2330',
        'border:1px solid #2f364a',
        'border-radius:7px'
    ].join(';');

    const cabecalhoVisual = document.createElement('div');
    cabecalhoVisual.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:6px;';

    const labelVisual = document.createElement('div');
    labelVisual.textContent = tUtils('Escolha o visual do jogo:', 'Choose game visual:');
    labelVisual.style.cssText = 'font-size:11px;font-weight:600;color:#cbd5e1;';

    const btnVisualToggle = document.createElement('button');
    btnVisualToggle.type = 'button';
    btnVisualToggle.style.cssText = [
        'width:20px',
        'height:20px',
        'padding:0',
        'display:inline-flex',
        'align-items:center',
        'justify-content:center',
        'background:#2b303d',
        'color:#cbd5e1',
        'border:1px solid #3c4354',
        'border-radius:5px',
        'cursor:pointer',
        'flex-shrink:0'
    ].join(';');

    const linhaBotoesVisual = document.createElement('div');
    linhaBotoesVisual.style.cssText = 'display:flex;gap:6px;';

    const btnVisualOriginal = document.createElement('button');
    btnVisualOriginal.type = 'button';
    btnVisualOriginal.textContent = 'Original';

    const btnVisualAdaptada = document.createElement('button');
    btnVisualAdaptada.type = 'button';
    btnVisualAdaptada.textContent = tUtils('Adaptada', 'Adapted');

    let visualCardMinimizado = true;

    function aplicarEstadoCardVisual() {
        linhaBotoesVisual.style.display = visualCardMinimizado ? 'none' : 'flex';
        cabecalhoVisual.style.marginBottom = visualCardMinimizado ? '0' : '6px';
        btnVisualToggle.title = visualCardMinimizado
            ? tUtils('Expandir opções de visual', 'Expand visual options')
            : tUtils('Minimizar opções de visual', 'Minimize visual options');
        btnVisualToggle.innerHTML = visualCardMinimizado
            ? '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>'
            : '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="18 15 12 9 6 15"/></svg>';
    }

    btnVisualToggle.onclick = (e) => {
        e.stopPropagation();
        visualCardMinimizado = !visualCardMinimizado;
        aplicarEstadoCardVisual();
    };

    function lerVisualPreferido() {
        return lerModoVisualJogo();
    }

    function aplicarEstiloBotoesVisual(modoAtual) {
        const estiloBase = [
            'flex:1',
            'padding:4px 8px',
            'border-radius:5px',
            'font-size:10.5px',
            'font-weight:600',
            'cursor:pointer',
            'transition:background 0.15s ease,border-color 0.15s ease,color 0.15s ease'
        ];
        const estiloInativo = [...estiloBase, 'background:#181b22', 'border:1px solid #2f364a', 'color:#9ca3af'].join(';');
        const estiloAtivo = [...estiloBase, 'background:#26334d', 'border:1px solid #3b82f6', 'color:#f8fafc'].join(';');

        btnVisualOriginal.style.cssText = modoAtual === 'original' ? estiloAtivo : estiloInativo;
        btnVisualAdaptada.style.cssText = modoAtual === 'adaptada' ? estiloAtivo : estiloInativo;
    }

    function alterarVisualJogo(novoModo) {
        const modo = salvarModoVisualJogo(novoModo);
        aplicarEstiloBotoesVisual(modo);
        if (typeof ModuloResumoPersonagem.setModo === 'function') {
            ModuloResumoPersonagem.setModo(modo);
        }
        if (typeof ModuloDiarioOrganizador.setModo === 'function') {
            ModuloDiarioOrganizador.setModo(modo);
        }
        if (typeof ModuloPainelArtista.setModo === 'function') {
            ModuloPainelArtista.setModo(modo);
        }
        if (typeof ModuloFamiliaArvore.setModo === 'function') {
            ModuloFamiliaArvore.setModo(modo);
        }
        if (typeof ModuloHistoricoDiversos.setModo === 'function') {
            ModuloHistoricoDiversos.setModo(modo);
        }
        if (typeof ModuloCorpoSaude.setModo === 'function') {
            ModuloCorpoSaude.setModo(modo);
        }
        if (typeof ModuloRoupasTatuagens.setModo === 'function') {
            ModuloRoupasTatuagens.setModo(modo);
        }
        if (typeof ModuloTheInsider.setModo === 'function') {
            ModuloTheInsider.setModo(modo);
        }
        if (typeof ModuloLocalInfo.setModo === 'function') {
            ModuloLocalInfo.setModo(modo);
        }
        if (typeof ModuloCompanhiaLista.setModo === 'function') {
            ModuloCompanhiaLista.setModo(modo);
        }
    }

    aplicarEstiloBotoesVisual(lerVisualPreferido());
    aplicarEstadoCardVisual();
    btnVisualOriginal.onclick = () => alterarVisualJogo('original');
    btnVisualAdaptada.onclick = () => alterarVisualJogo('adaptada');

    cabecalhoVisual.appendChild(labelVisual);
    cabecalhoVisual.appendChild(btnVisualToggle);
    linhaBotoesVisual.appendChild(btnVisualOriginal);
    linhaBotoesVisual.appendChild(btnVisualAdaptada);
    caixaVisual.appendChild(cabecalhoVisual);
    caixaVisual.appendChild(linhaBotoesVisual);

    const caixaIdioma = document.createElement('div');
    caixaIdioma.style.cssText = [
        'margin-top:8px',
        'padding:7px 9px',
        'background:#1e2330',
        'border:1px solid #2f364a',
        'border-radius:7px'
    ].join(';');

    const cabecalhoIdioma = document.createElement('div');
    cabecalhoIdioma.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:6px;';

    const labelIdioma = document.createElement('div');
    labelIdioma.textContent = tUtils('Escolha o idioma do Utils:', 'Choose Utils language:');
    labelIdioma.style.cssText = 'font-size:11px;font-weight:600;color:#cbd5e1;';

    const btnIdiomaToggle = document.createElement('button');
    btnIdiomaToggle.type = 'button';
    btnIdiomaToggle.style.cssText = [
        'width:20px',
        'height:20px',
        'padding:0',
        'display:inline-flex',
        'align-items:center',
        'justify-content:center',
        'background:#2b303d',
        'color:#cbd5e1',
        'border:1px solid #3c4354',
        'border-radius:5px',
        'cursor:pointer',
        'flex-shrink:0'
    ].join(';');

    const linhaBotoesIdioma = document.createElement('div');
    linhaBotoesIdioma.style.cssText = 'display:flex;gap:6px;';

    const btnIdiomaPt = document.createElement('button');
    btnIdiomaPt.type = 'button';
    btnIdiomaPt.textContent = 'Português';

    const btnIdiomaEn = document.createElement('button');
    btnIdiomaEn.type = 'button';
    btnIdiomaEn.textContent = 'English';

    let idiomaCardMinimizado = true;

    function aplicarEstadoCardIdioma() {
        linhaBotoesIdioma.style.display = idiomaCardMinimizado ? 'none' : 'flex';
        cabecalhoIdioma.style.marginBottom = idiomaCardMinimizado ? '0' : '6px';
        btnIdiomaToggle.title = idiomaCardMinimizado
            ? tUtils('Expandir opções de idioma', 'Expand language options')
            : tUtils('Minimizar opções de idioma', 'Minimize language options');
        btnIdiomaToggle.innerHTML = idiomaCardMinimizado
            ? '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>'
            : '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="18 15 12 9 6 15"/></svg>';
    }

    btnIdiomaToggle.onclick = (e) => {
        e.stopPropagation();
        idiomaCardMinimizado = !idiomaCardMinimizado;
        aplicarEstadoCardIdioma();
    };

    function aplicarEstiloBotoesIdioma(idiomaAtual) {
        const estiloBase = [
            'flex:1',
            'padding:4px 8px',
            'border-radius:5px',
            'font-size:10.5px',
            'font-weight:600',
            'cursor:pointer',
            'transition:background 0.15s ease,border-color 0.15s ease,color 0.15s ease'
        ];
        const estiloInativo = [...estiloBase, 'background:#181b22', 'border:1px solid #2f364a', 'color:#9ca3af'].join(';');
        const estiloAtivo = [...estiloBase, 'background:#26334d', 'border:1px solid #3b82f6', 'color:#f8fafc'].join(';');

        btnIdiomaPt.style.cssText = idiomaAtual === 'pt' ? estiloAtivo : estiloInativo;
        btnIdiomaEn.style.cssText = idiomaAtual === 'en' ? estiloAtivo : estiloInativo;
    }

    function alterarIdiomaUtils(novoIdioma) {
        const idiomaAnterior = lerIdiomaUtils();
        const idioma = salvarIdiomaUtils(novoIdioma);
        aplicarEstiloBotoesIdioma(idioma);

        btnGuias.textContent = tUtils('Guias', 'Guides');
        btnGuias.title = tUtils('Abrir ou fechar Quests & Conquistas', 'Open or close Quests & Achievements');
        btnMin.title = tUtils('Minimizar ou expandir', 'Minimize or expand');
        labelModulo.textContent = tUtils('Selecione o módulo:', 'Select module:');
        labelVisual.textContent = tUtils('Escolha o visual do jogo:', 'Choose game visual:');
        btnVisualAdaptada.textContent = tUtils('Adaptada', 'Adapted');
        labelIdioma.textContent = tUtils('Escolha o idioma do Utils:', 'Choose Utils language:');
        rodape.textContent = tUtils('Criado por Arcilio', 'Created by Arcilio');

        aplicarEstadoCardVisual();
        aplicarEstadoCardIdioma();
        aplicarPosicaoJanela();

        const moduloAtualId = idModuloMontadoAtual || selectModulo.value || '';
        popularSelectModulos(moduloAtualId);

        if (moduloAtualId && modulosPorId.has(moduloAtualId)) {
            const modAtual = modulosPorId.get(moduloAtualId);
            caixaDescricao.textContent = modAtual.descricao || '';
            caixaDescricao.style.color = '#e5e7eb';
            if (typeof modAtual.setIdioma === 'function') {
                try {
                    modAtual.setIdioma(idioma);
                } catch (e) {
                    console.error('[Popmundo Utils] Erro ao atualizar idioma do módulo ativo:', e);
                }
            } else if (idioma !== idiomaAnterior) {
                ativarModuloPorId(moduloAtualId, selectModulo, caixaDescricao);
            }
        } else {
            caixaDescricao.textContent = textoPlaceholderModulo();
            caixaDescricao.style.color = '#9ca3af';
        }

        const modulosBackground = [
            ModuloTelegramQuests,
            ModuloYouTubeMiniPlayer,
            ModuloBestAppearance,
            ModuloOrganizadorRepertorio,
            ModuloResumoPersonagem,
            ModuloDiarioOrganizador,
            ModuloPainelArtista,
            ModuloFamiliaArvore,
            ModuloHistoricoDiversos,
            ModuloCorpoSaude,
            ModuloRoupasTatuagens,
            ModuloTheInsider,
            ModuloLocalInfo,
            ModuloCompanhiaLista
        ];
        modulosBackground.forEach(modBg => {
            if (modBg && typeof modBg.setIdioma === 'function') {
                try {
                    modBg.setIdioma(idioma);
                } catch (e) {
                    console.error('[Popmundo Utils] Erro ao atualizar idioma em segundo plano:', e);
                }
            }
        });

        if (idioma !== idiomaAnterior && lerModoVisualJogo() === 'adaptada') {
            const modulosAdaptados = [
                ModuloResumoPersonagem,
                ModuloDiarioOrganizador,
                ModuloPainelArtista,
                ModuloFamiliaArvore,
                ModuloHistoricoDiversos,
                ModuloCorpoSaude,
                ModuloRoupasTatuagens,
                ModuloTheInsider,
                ModuloLocalInfo,
                ModuloCompanhiaLista
            ];
            modulosAdaptados.forEach(modBg => {
                if (modBg && typeof modBg.setModo === 'function') {
                    try {
                        modBg.setModo('original');
                        modBg.setModo('adaptada');
                    } catch (e) {
                        console.error('[Popmundo Utils] Erro ao reaplicar visual no novo idioma:', e);
                    }
                }
            });
        }
    }

    aplicarEstiloBotoesIdioma(lerIdiomaUtils());
    aplicarEstadoCardIdioma();
    btnIdiomaPt.onclick = () => alterarIdiomaUtils('pt');
    btnIdiomaEn.onclick = () => alterarIdiomaUtils('en');

    cabecalhoIdioma.appendChild(labelIdioma);
    cabecalhoIdioma.appendChild(btnIdiomaToggle);
    linhaBotoesIdioma.appendChild(btnIdiomaPt);
    linhaBotoesIdioma.appendChild(btnIdiomaEn);
    caixaIdioma.appendChild(cabecalhoIdioma);
    caixaIdioma.appendChild(linhaBotoesIdioma);

    const rodape = document.createElement('div');
    rodape.textContent = tUtils('Criado por Arcilio', 'Created by Arcilio');
    rodape.style.cssText = [
        'margin-top:10px',
        'padding-top:7px',
        'border-top:1px solid #2b3142',
        'text-align:center',
        'font-size:10px',
        'font-weight:600',
        'color:#9ca3af',
        'letter-spacing:0.3px'
    ].join(';');

    let posicaoTopo = lerStorage(STORAGE_KEY_PAINEL_POS, 'bottom') === 'top';
    function aplicarPosicaoJanela() {
        if (posicaoTopo) {
            janela.style.bottom = 'auto';
            janela.style.top = '16px';
            btnPos.title = tUtils('Mover para o canto inferior esquerdo', 'Move to bottom-left corner');
            btnPos.innerHTML = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><polyline points="19 12 12 19 5 12"/></svg>';
        } else {
            janela.style.top = 'auto';
            janela.style.bottom = '16px';
            btnPos.title = tUtils('Mover para o canto superior esquerdo', 'Move to top-left corner');
            btnPos.innerHTML = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>';
        }
    }
    aplicarPosicaoJanela();

    btnPos.onclick = (e) => {
        e.stopPropagation();
        posicaoTopo = !posicaoTopo;
        salvarStorage(STORAGE_KEY_PAINEL_POS, posicaoTopo ? 'top' : 'bottom');
        aplicarPosicaoJanela();
    };

    let minimizado = Boolean(lerStorage(STORAGE_KEY_PAINEL_MIN, false));
    function aplicarEstadoMinimizado() {
        corpo.style.display = minimizado ? 'none' : 'block';
        btnMin.textContent = minimizado ? '+' : '−';
    }
    aplicarEstadoMinimizado();

    btnMin.onclick = () => {
        minimizado = !minimizado;
        salvarStorage(STORAGE_KEY_PAINEL_MIN, minimizado);
        aplicarEstadoMinimizado();
    };

    solicitarMinimizacaoPrincipal = () => {
        if (!minimizado) {
            minimizado = true;
            salvarStorage(STORAGE_KEY_PAINEL_MIN, true);
            aplicarEstadoMinimizado();
        }
    };
    solicitarAlternarIdiomaPrincipal = (novoIdioma) => {
        alterarIdiomaUtils(novoIdioma);
    };

    selectModulo.onchange = () => {
        ativarModuloPorId(selectModulo.value, selectModulo, caixaDescricao);
    };

    tituloWrap.appendChild(titulo);
    tituloWrap.appendChild(versaoSpan);
    botoesCabecalho.appendChild(btnGuias);
    botoesCabecalho.appendChild(btnPos);
    botoesCabecalho.appendChild(btnMin);
    cabecalho.appendChild(tituloWrap);
    cabecalho.appendChild(botoesCabecalho);

    corpo.appendChild(labelModulo);
    corpo.appendChild(selectModulo);
    corpo.appendChild(caixaDescricao);
    corpo.appendChild(caixaVisual);
    corpo.appendChild(caixaIdioma);
    corpo.appendChild(rodape);

    janela.appendChild(cabecalho);
    janela.appendChild(corpo);
    alvo.appendChild(janela);

    const moduloSalvo = lerStorage(STORAGE_KEY_MODULO_ATIVO, '');
    obterHostCompartilhado().__popmundoUtilsActivateModule = (targetId) => {
        if (!targetId || !modulosPorId.has(targetId)) return false;
        ativarModuloPorId(targetId, selectModulo, caixaDescricao);
        return true;
    };
    aoRegistrarModuloExterno = (mod) => {
        const atualId = idModuloMontadoAtual || selectModulo.value || '';
        popularSelectModulos(atualId);
        const salvoAtual = lerStorage(STORAGE_KEY_MODULO_ATIVO, '');
        if (salvoAtual === mod.id && !idModuloMontadoAtual) {
            ativarModuloPorId(mod.id, selectModulo, caixaDescricao);
        }
    };
    inicializarPonteModulosExternos();

    const salvoAposPonte = lerStorage(STORAGE_KEY_MODULO_ATIVO, moduloSalvo);
    if (salvoAposPonte && modulosPorId.has(salvoAposPonte) && !idModuloMontadoAtual) {
        ativarModuloPorId(salvoAposPonte, selectModulo, caixaDescricao);
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', montarJanelaPrincipal);
} else {
    montarJanelaPrincipal();
}
