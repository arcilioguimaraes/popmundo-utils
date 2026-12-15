import { lerStorage, salvarStorage } from './core/storage.js';
import { criarModuloCapturadorShows } from './modules/banda-capturador-shows.js';
import { criarModuloManutencaoBanda } from './modules/banda-manutencao.js';
import { criarModuloControleBlog } from './modules/char-controle-blog.js';
import { criarModuloAssistenteViagem } from './modules/char-assistente-viagem.js';
import { criarModuloCharColetorAutografos } from './modules/char-coletor-autografos.js';
import { criarModuloCharInteracao } from './modules/char-interacao.js';
import { criarModuloCharItensTrade } from './modules/char-itens-trade.js';
import { criarModuloManutencaoCompanhia } from './modules/cia-manutencao.js';
import { ModuloTelegramQuests } from './background/telegram-quests.js';
import { ModuloYouTubeMiniPlayer } from './background/youtube-mini-player.js';
import { ModuloBestAppearance } from './background/best-appearance.js';
import { ModuloDiarioOrganizador } from './background/diario-organizador.js';
import { ModuloResumoPersonagem } from './background/resumo-personagem.js';

const VERSAO_SCRIPT = '1.3.60';
const STORAGE_KEY_MODULO_ATIVO = 'popmundo_utils_modulo_ativo_v1';
const STORAGE_KEY_PAINEL_MIN = 'popmundo_utils_painel_min_v1';
const STORAGE_KEY_VISUAL_JOGO = 'pm_utils_visual_jogo_v1';
const STORAGE_KEY_VISUAL_CARD_MIN = 'pm_utils_visual_card_min_v1';

// =========================================================================
// REGISTRO DE MÓDULOS VISÍVEIS NO DROPDOWN (ordem alfabética por nome)
// =========================================================================
const modulos = [
    criarModuloCapturadorShows(),
    criarModuloManutencaoBanda(),
    criarModuloControleBlog(),
    criarModuloAssistenteViagem(),
    criarModuloCharColetorAutografos(),
    criarModuloCharInteracao(),
    criarModuloCharItensTrade(),
    criarModuloManutencaoCompanhia()
].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { sensitivity: 'base' }));

const modulosPorId = new Map(modulos.map(m => [m.id, m]));
let moduloMontadoAtual = null;

function inicializarModulosSempreAtivos() {
    for (const mod of modulos) {
        if (typeof mod.iniciarSegundoPlano === 'function') {
            try {
                mod.iniciarSegundoPlano();
            } catch (e) {
                console.error(`[Popmundo Utils] Falha ao iniciar segundo plano de "${mod.nome}":`, e);
            }
        }
    }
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
            descEl.textContent = 'Selecione um módulo acima para abri-lo em uma janela independente à direita.';
            descEl.style.color = '#9ca3af';
        }
        return;
    }

    const mod = modulosPorId.get(idModulo);
    salvarStorage(STORAGE_KEY_MODULO_ATIVO, idModulo);

    if (selectEl) selectEl.value = idModulo;
    if (descEl) {
        descEl.textContent = mod.descricao || '';
        descEl.style.color = '#e5e7eb';
    }

    moduloMontadoAtual = mod.montar({
        confirmar: (msg) => window.confirm(msg),
        onFechar: () => {
            desmontarModuloAtual(true);
            if (selectEl) selectEl.value = '';
            if (descEl) {
                descEl.textContent = 'Selecione um módulo acima para abri-lo em uma janela independente à direita.';
                descEl.style.color = '#9ca3af';
            }
        }
    });
}

// =========================================================================
// JANELA PRINCIPAL DO POPMUNDO UTILS (canto inferior esquerdo)
// =========================================================================
function montarJanelaPrincipal() {
    if (document.getElementById('popmundo-utils-janela-principal')) return;
    const alvo = document.body || document.documentElement;
    if (!alvo) return;

    inicializarModulosSempreAtivos();
    ModuloTelegramQuests.init();
    ModuloYouTubeMiniPlayer.init();
    ModuloBestAppearance.init();
    ModuloDiarioOrganizador.init();
    ModuloResumoPersonagem.init();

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
    btnGuias.textContent = 'Guias';
    btnGuias.title = 'Abrir ou fechar Quests & Conquistas';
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

    const btnMin = document.createElement('button');
    btnMin.type = 'button';
    btnMin.textContent = '−';
    btnMin.title = 'Minimizar ou expandir';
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
    labelModulo.textContent = 'Selecione o módulo:';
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

    const optNenhum = document.createElement('option');
    optNenhum.value = '';
    optNenhum.textContent = '— Nenhum módulo selecionado —';
    optNenhum.style.backgroundColor = '#232733';
    optNenhum.style.color = '#ffffff';
    optNenhum.style.fontSize = '11px';
    selectModulo.appendChild(optNenhum);

    modulos.forEach(mod => {
        const opt = document.createElement('option');
        opt.value = mod.id;
        opt.textContent = mod.nome;
        opt.style.backgroundColor = '#232733';
        opt.style.color = '#ffffff';
        opt.style.fontSize = '11px';
        selectModulo.appendChild(opt);
    });

    const caixaDescricao = document.createElement('div');
    caixaDescricao.textContent = 'Selecione um módulo acima para abri-lo em uma janela independente à direita.';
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
    labelVisual.textContent = 'Escolha o visual do jogo:';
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
    btnVisualAdaptada.textContent = 'Adaptada';

    let visualCardMinimizado = Boolean(lerStorage(STORAGE_KEY_VISUAL_CARD_MIN, false));

    function aplicarEstadoCardVisual() {
        linhaBotoesVisual.style.display = visualCardMinimizado ? 'none' : 'flex';
        cabecalhoVisual.style.marginBottom = visualCardMinimizado ? '0' : '6px';
        btnVisualToggle.title = visualCardMinimizado ? 'Expandir opções de visual' : 'Minimizar opções de visual';
        btnVisualToggle.innerHTML = visualCardMinimizado
            ? '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="18 15 12 9 6 15"/></svg>'
            : '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>';
    }

    btnVisualToggle.onclick = (e) => {
        e.stopPropagation();
        visualCardMinimizado = !visualCardMinimizado;
        salvarStorage(STORAGE_KEY_VISUAL_CARD_MIN, visualCardMinimizado);
        aplicarEstadoCardVisual();
    };

    function lerVisualPreferido() {
        try {
            return localStorage.getItem(STORAGE_KEY_VISUAL_JOGO) === 'adaptada' ? 'adaptada' : 'original';
        } catch (_) {
            return 'original';
        }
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
        const modo = novoModo === 'original' ? 'original' : 'adaptada';
        try {
            localStorage.setItem(STORAGE_KEY_VISUAL_JOGO, modo);
        } catch (_) {
            // Ignora erro de localStorage
        }
        aplicarEstiloBotoesVisual(modo);
        if (typeof ModuloResumoPersonagem.setModo === 'function') {
            ModuloResumoPersonagem.setModo(modo);
        }
        if (typeof ModuloDiarioOrganizador.setModo === 'function') {
            ModuloDiarioOrganizador.setModo(modo);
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

    const rodape = document.createElement('div');
    rodape.textContent = 'Criado por Arcilio';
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

    selectModulo.onchange = () => {
        ativarModuloPorId(selectModulo.value, selectModulo, caixaDescricao);
    };

    tituloWrap.appendChild(titulo);
    tituloWrap.appendChild(versaoSpan);
    botoesCabecalho.appendChild(btnGuias);
    botoesCabecalho.appendChild(btnMin);
    cabecalho.appendChild(tituloWrap);
    cabecalho.appendChild(botoesCabecalho);

    corpo.appendChild(labelModulo);
    corpo.appendChild(selectModulo);
    corpo.appendChild(caixaDescricao);
    corpo.appendChild(caixaVisual);
    corpo.appendChild(rodape);

    janela.appendChild(cabecalho);
    janela.appendChild(corpo);
    alvo.appendChild(janela);

    const moduloSalvo = lerStorage(STORAGE_KEY_MODULO_ATIVO, '');
    if (moduloSalvo && modulosPorId.has(moduloSalvo)) {
        ativarModuloPorId(moduloSalvo, selectModulo, caixaDescricao);
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', montarJanelaPrincipal);
} else {
    montarJanelaPrincipal();
}
