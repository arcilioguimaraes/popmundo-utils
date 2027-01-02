import { lerStorage, salvarStorage, lerModoVisualJogo, salvarModoVisualJogo, MODULOS_VISUAL_ADAPTADO, lerMapaVisualModulos, lerModoVisualModulo, salvarModoVisualModulo } from './core/storage.js';
import { lerIdiomaUtils, salvarIdiomaUtils, tUtils, localeUtils } from './core/i18n.js';
import { TEMAS_PREDEFINIDOS, lerTemaUtils, salvarTemaUtils, obterTemaPadrao, aplicarCssGlobalTema, nomeTema, expandirTema } from './core/theme.js';
import { gerarBackupGlobal, restaurarBackupGlobal } from './core/backup.js';
import { verificarPendenciaAtualizacao, salvarUltimaVersaoVista, filtrarNotasAtualizacao } from './core/changelog.js';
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
import { ModuloMoradiaAcessos } from './background/moradia-acessos.js';
import { ModuloAcoesCompanhia } from './background/acoes-companhia.js';
import { ModuloVeiculos } from './background/veiculos.js';
import { ModuloEconomia } from './background/economia.js';
import { ModuloTempoAtividade } from './background/tempo-atividade.js';
import { ModuloMonitor } from './modules/monitor.js';
import { ModuloSpotifyPlayer } from './modules/spotify-player.js';

const VERSAO_SCRIPT = typeof __PM_UTILS_VERSION__ !== 'undefined' ? __PM_UTILS_VERSION__ : '1.7.125';
const STORAGE_KEY_MODULO_ATIVO = 'popmundo_utils_modulo_ativo_v1';
const STORAGE_KEY_PAINEL_MIN = 'popmundo_utils_painel_min_v1';
const STORAGE_KEY_PAINEL_POS = 'popmundo_utils_painel_pos_v1';
const STORAGE_KEY_PAINEL_OCULTO = 'popmundo_utils_painel_oculto_v1';
const STORAGE_KEY_ATALHOS_ORDEM = 'popmundo_utils_atalhos_ordem_v1';
const MENUBAR_ITEM_ID = 'pm-utils-menubar-item';
const MENUBAR_BTN_ID = 'pm-utils-menubar-toggle';
const SHORTCUTS_BTN_ID = 'pm-utils-shortcuts-toggle';
const SHORTCUTS_POPOVER_ID = 'pm-utils-shortcuts-popover';
const MODAL_CONFIG_ID = 'popmundo-utils-modal-config';
const MODAL_CHANGELOG_ID = 'popmundo-utils-modal-changelog';
const MODAL_CREDITOS_ID = 'popmundo-utils-modal-creditos';
let temasExpandidoConfig = false;
let visualExpandidoConfig = false;
let solicitarMinimizacaoPrincipal = null;
let solicitarAlternarIdiomaPrincipal = null;
let temaAtualUtils = null;

// =========================================================================
// REGISTRO DE MÓDULOS VISÍVEIS NO DROPDOWN (alimentado por Complementos/externos)
// =========================================================================
const modulos = [];

function obterModulosOrdenados() {
    const loc = localeUtils();
    return [...modulos].sort((a, b) => a.nome.localeCompare(b.nome, loc, { sensitivity: 'base' }));
}

const modulosPorId = new Map(modulos.map(m => [m.id, m]));
let moduloMontadoAtual = null;
let idModuloMontadoAtual = '';
const modulosSegundoPlanoIniciados = new Set();
let aoRegistrarModuloExterno = null;
let aoSincronizarSelectModulo = null;

function ehModuloOculto(mod) {
    if (!mod) return false;
    if (mod._ehModuloOculto || mod.oculto || mod.standalone) return true;
    const idNorm = String(mod.id || '').toLowerCase();
    const nomeNorm = String(mod.nome || '').toLowerCase();
    return (
        /^(?:char-cacador|char-caca-(?:ao-)?bau(?:-total)?)$/.test(idNorm) ||
        /^char\s*-\s*(?:ca[çc]ador|ca[çc]a\s+ao\s+ba[úu](?:\s*\(total\))?)$/.test(nomeNorm)
    );
}

function obterHostCompartilhado() {
    if (typeof unsafeWindow !== 'undefined' && unsafeWindow) return unsafeWindow;
    return window;
}

function registrarModuloExterno(mod) {
    if (!mod || !mod.id || typeof mod.montar !== 'function') return false;
    const id = String(mod.id);
    if (!mod.fromComplementos) {
        mod._ehModuloOculto = true;
    }
    const idx = modulos.findIndex(m => m.id === id);
    if (idx >= 0) {
        modulos[idx] = mod;
    } else {
        modulos.push(mod);
    }
    modulosPorId.set(id, mod);

    if (typeof mod.setHostManaged === 'function') {
        try {
            mod.setHostManaged(true, { idioma: lerIdiomaUtils(), tema: temaAtualUtils || lerTemaUtils() });
        } catch (e) {
            console.error(`[Popmundo Utils] Erro setHostManaged("${id}"):`, e);
        }
    }
    if (typeof mod.setIdioma === 'function') {
        try {
            mod.setIdioma(lerIdiomaUtils());
        } catch (_) {}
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
    host.__pmUtilsCurrentIdioma = lerIdiomaUtils();
    host.__pmUtilsCurrentTema = temaAtualUtils || lerTemaUtils();
    host.__popmundoUtilsRegisterModule = registrarModuloExterno;
    if (Array.isArray(host.__pmUtilsPendingModules)) {
        const pendentes = host.__pmUtilsPendingModules.splice(0);
        pendentes.forEach(registrarModuloExterno);
    }
    if (!host.__pmUtilsBridgeListenerAttached) {
        host.__pmUtilsBridgeListenerAttached = true;
        const onRegisterEv = (ev) => {
            if (ev && ev.detail) registrarModuloExterno(ev.detail);
        };
        document.addEventListener('popmundo-utils:register-module', onRegisterEv);
        window.addEventListener('popmundo-utils:register-module', onRegisterEv);
    }
    try {
        document.dispatchEvent(new CustomEvent('popmundo-utils:host-ready'));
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
    if (modulos.length === 0) {
        return tUtils(
            'Nenhum módulo complementar instalado (Guias, Temas, Visual Adaptado e Monitor já estão ativos).',
            'No add-on modules installed (Guides, Themes, Adapted View and Monitor are already active).'
        );
    }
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
        if (typeof aoSincronizarSelectModulo === 'function') aoSincronizarSelectModulo();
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
    if (typeof aoSincronizarSelectModulo === 'function') aoSincronizarSelectModulo();
    if (descEl) {
        descEl.textContent = mod.descricao || '';
        descEl.style.color = '#e5e7eb';
    }

    moduloMontadoAtual = mod.montar({
        idioma: lerIdiomaUtils(),
        tema: temaAtualUtils || lerTemaUtils(),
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
            if (typeof aoSincronizarSelectModulo === 'function') aoSincronizarSelectModulo();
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
    if (window.self !== window.top) return;
    if (document.getElementById('popmundo-utils-janela-principal')) return;
    const alvo = document.body || document.documentElement;
    if (!alvo) return;

    inicializarModulosSempreAtivos();
    temaAtualUtils = lerTemaUtils();
    aplicarCssGlobalTema(temaAtualUtils);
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
    ModuloMoradiaAcessos.init();
    ModuloAcoesCompanhia.init();
    ModuloVeiculos.init();
    ModuloEconomia.init();
    ModuloTempoAtividade.init();
    ModuloMonitor.init();
    ModuloSpotifyPlayer.init();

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
    selectModulo.style.display = 'none';

    const selectCustomWrap = document.createElement('div');
    selectCustomWrap.style.cssText = 'position:relative;width:100%;box-sizing:border-box;';

    const selectCustomBtn = document.createElement('button');
    selectCustomBtn.type = 'button';
    selectCustomBtn.id = 'pm-utils-select-trigger';
    selectCustomBtn.style.cssText = [
        'width:100%',
        'padding:5px 8px',
        'background:#232733',
        'color:#ffffff',
        'border:1px solid #444c61',
        'border-radius:7px',
        'font-size:11px',
        'font-weight:500',
        'cursor:pointer',
        'box-sizing:border-box',
        'display:flex',
        'align-items:center',
        'justify-content:space-between',
        'gap:6px',
        'text-align:left'
    ].join(';');

    const selectCustomLabel = document.createElement('span');
    selectCustomLabel.style.cssText = 'flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
    const selectCustomArrow = document.createElement('span');
    selectCustomArrow.textContent = '▾';
    selectCustomArrow.style.cssText = 'font-size:10px;opacity:0.8;flex-shrink:0;';
    selectCustomBtn.appendChild(selectCustomLabel);
    selectCustomBtn.appendChild(selectCustomArrow);
    selectCustomWrap.appendChild(selectCustomBtn);

    const MENU_MODULOS_ID = 'pm-utils-select-menu';
    const prevMenuMod = document.getElementById(MENU_MODULOS_ID);
    if (prevMenuMod) prevMenuMod.remove();

    const selectCustomMenu = document.createElement('div');
    selectCustomMenu.id = MENU_MODULOS_ID;
    selectCustomMenu.className = 'pm-ba-ignore';
    selectCustomMenu.style.cssText = [
        'position:fixed',
        'z-index:2147483647',
        'display:none',
        'flex-direction:column',
        'background:#232733',
        'color:#ffffff',
        'border:1px solid #444c61',
        'border-radius:7px',
        'box-shadow:0 10px 24px rgba(0,0,0,0.45)',
        'max-height:520px',
        'overflow-y:auto',
        'padding:2px 0',
        'box-sizing:border-box',
        'font-family:"Segoe UI",system-ui,-apple-system,Arial,sans-serif',
        'font-size:11px'
    ].join(';');
    alvo.appendChild(selectCustomMenu);

    let selectMenuAberto = false;

    function fecharMenuModulos() {
        selectMenuAberto = false;
        selectCustomMenu.style.display = 'none';
    }

    function criarConteudoItemModulo(nomeBase, oculto) {
        const frag = document.createDocumentFragment();
        const spNome = document.createElement('span');
        spNome.textContent = nomeBase;
        frag.appendChild(spNome);
        if (oculto) {
            frag.appendChild(document.createTextNode(' '));
            const spOculto = document.createElement('span');
            spOculto.textContent = '(Oculto)';
            spOculto.dataset.pmThemeSwatch = '1';
            spOculto.style.cssText = 'color:#ef4444;font-weight:700;';
            frag.appendChild(spOculto);
        }
        return frag;
    }

    function atualizarBotaoCustomSelect() {
        const val = selectModulo.value || '';
        selectCustomLabel.textContent = '';
        if (!val || !modulosPorId.has(val)) {
            selectCustomLabel.textContent = modulos.length === 0
                ? tUtils('— Instale Complementos para módulos —', '— Install Add-ons for modules —')
                : tUtils('— Nenhum módulo selecionado —', '— No module selected —');
        } else {
            const mod = modulosPorId.get(val);
            selectCustomLabel.appendChild(criarConteudoItemModulo(mod.nomeSelecao || mod.nome, ehModuloOculto(mod)));
        }

        const tema = temaAtualUtils || lerTemaUtils();
        const hoverBg = tema.isLight ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.08)';
        const activeBg = tema.isLight ? 'rgba(37,99,235,0.12)' : 'rgba(59,130,246,0.22)';
        Array.from(selectCustomMenu.children || []).forEach(item => {
            const isSel = (item.dataset.value || '') === val;
            item.dataset.selected = isSel ? '1' : '0';
            item.style.background = isSel ? activeBg : 'transparent';
            item.style.fontWeight = isSel ? '700' : '500';
            item.onmouseenter = () => {
                if (item.dataset.selected !== '1') item.style.background = hoverBg;
            };
            item.onmouseleave = () => {
                item.style.background = item.dataset.selected === '1' ? activeBg : 'transparent';
            };
        });
    }

    function abrirMenuModulos() {
        if (selectMenuAberto) {
            fecharMenuModulos();
            return;
        }
        atualizarBotaoCustomSelect();
        const rect = selectCustomBtn.getBoundingClientRect();
        const left = Math.max(4, Math.min(window.innerWidth - rect.width - 4, rect.left));
        selectCustomMenu.style.left = `${Math.round(left)}px`;
        selectCustomMenu.style.width = `${Math.round(rect.width)}px`;

        const espacoAbaixo = window.innerHeight - rect.bottom - 8;
        const espacoAcima = rect.top - 8;
        if (espacoAbaixo < 260 && espacoAcima > espacoAbaixo) {
            selectCustomMenu.style.top = 'auto';
            selectCustomMenu.style.bottom = `${Math.round(window.innerHeight - rect.top + 3)}px`;
            selectCustomMenu.style.maxHeight = `${Math.max(120, Math.min(560, Math.round(espacoAcima)))}px`;
        } else {
            selectCustomMenu.style.bottom = 'auto';
            selectCustomMenu.style.top = `${Math.round(rect.bottom + 3)}px`;
            selectCustomMenu.style.maxHeight = `${Math.max(120, Math.min(560, Math.round(espacoAbaixo)))}px`;
        }
        selectCustomMenu.style.display = 'flex';
        selectMenuAberto = true;
    }

    selectCustomBtn.onclick = (e) => {
        e.stopPropagation();
        abrirMenuModulos();
    };

    document.addEventListener('click', (e) => {
        if (!selectMenuAberto) return;
        const t = e.target;
        if (t && (selectCustomWrap.contains(t) || selectCustomMenu.contains(t))) return;
        fecharMenuModulos();
    });
    document.addEventListener('keydown', (e) => {
        if (selectMenuAberto && e.key === 'Escape') fecharMenuModulos();
    });

    aoSincronizarSelectModulo = atualizarBotaoCustomSelect;

    function popularSelectModulos(idSelecionado = '') {
        selectModulo.innerHTML = '';
        selectCustomMenu.innerHTML = '';

        const textoNenhum = modulos.length === 0
            ? tUtils('— Instale Complementos para módulos —', '— Install Add-ons for modules —')
            : tUtils('— Nenhum módulo selecionado —', '— No module selected —');

        const optNenhum = document.createElement('option');
        optNenhum.value = '';
        optNenhum.textContent = textoNenhum;
        optNenhum.style.backgroundColor = '#232733';
        optNenhum.style.color = '#ffffff';
        optNenhum.style.fontSize = '11px';
        selectModulo.appendChild(optNenhum);

        const adicionarItemMenu = (valor, nomeBase, oculto) => {
            const btnItem = document.createElement('button');
            btnItem.type = 'button';
            btnItem.dataset.value = valor;
            btnItem.style.cssText = [
                'width:100%',
                'padding:2px 9px',
                'border:0',
                'background:transparent',
                'color:inherit',
                'text-align:left',
                'font-size:11px',
                'line-height:1.28',
                'cursor:pointer',
                'white-space:nowrap',
                'overflow:hidden',
                'text-overflow:ellipsis',
                'box-sizing:border-box'
            ].join(';');
            btnItem.appendChild(criarConteudoItemModulo(nomeBase, oculto));
            btnItem.onclick = (ev) => {
                ev.stopPropagation();
                fecharMenuModulos();
                selectModulo.value = valor;
                ativarModuloPorId(valor, selectModulo, caixaDescricao);
            };
            selectCustomMenu.appendChild(btnItem);
        };

        adicionarItemMenu('', textoNenhum, false);

        obterModulosOrdenados().forEach(mod => {
            const nomeBase = String(mod.nomeSelecao || mod.nome || '');
            const oculto = ehModuloOculto(mod);

            const opt = document.createElement('option');
            opt.value = mod.id;
            opt.textContent = oculto ? `${nomeBase} (Oculto)` : nomeBase;
            if (oculto) opt.dataset.pmOculto = '1';
            opt.style.backgroundColor = '#232733';
            opt.style.color = '#ffffff';
            opt.style.fontSize = '11px';
            selectModulo.appendChild(opt);

            adicionarItemMenu(mod.id, nomeBase, oculto);
        });

        selectModulo.value = idSelecionado && modulosPorId.has(idSelecionado) ? idSelecionado : '';
        atualizarBotaoCustomSelect();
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

    const btnConfig = document.createElement('button');
    btnConfig.id = 'pm-utils-btn-config';
    btnConfig.type = 'button';
    btnConfig.style.cssText = [
        'margin-top:8px',
        'width:100%',
        'padding:7px 10px',
        'background:#1e2330',
        'border:1px solid #2f364a',
        'border-radius:7px',
        'color:#f8fafc',
        'font-size:11.5px',
        'font-weight:700',
        'cursor:pointer',
        'display:flex',
        'align-items:center',
        'justify-content:center',
        'gap:6px',
        'box-sizing:border-box',
        'transition:border-color 0.15s ease,background 0.15s ease'
    ].join(';');

    function atualizarTextoBtnConfig() {
        btnConfig.innerHTML = `⚙️ <span>${tUtils('Configurações', 'Settings')}</span>`;
        btnConfig.title = tUtils('Abrir configurações visuais, idioma e cores', 'Open visual, language and color settings');
    }
    atualizarTextoBtnConfig();

    const btnMonitor = document.createElement('button');
    btnMonitor.id = 'pm-utils-btn-monitor';
    btnMonitor.type = 'button';
    btnMonitor.style.cssText = [
        'margin-top:6px',
        'width:100%',
        'padding:7px 10px',
        'background:#1e2330',
        'border:1px solid #2f364a',
        'border-radius:7px',
        'color:#f8fafc',
        'font-size:11.5px',
        'font-weight:700',
        'cursor:pointer',
        'display:flex',
        'align-items:center',
        'justify-content:center',
        'gap:6px',
        'box-sizing:border-box',
        'transition:border-color 0.15s ease,background 0.15s ease'
    ].join(';');

    function atualizarTextoBtnMonitor() {
        btnMonitor.innerHTML = `📊 <span>${tUtils('Monitor', 'Monitor')}</span>`;
        btnMonitor.title = tUtils('Abrir ou fechar o Monitor da conta', 'Open or close the account Monitor');
    }
    atualizarTextoBtnMonitor();

    const mediaBtnsRow = document.createElement('div');
    mediaBtnsRow.id = 'pm-utils-media-btns-row';
    mediaBtnsRow.style.cssText = [
        'margin-top:6px',
        'width:100%',
        'display:grid',
        'grid-template-columns:1fr 1fr',
        'gap:6px',
        'box-sizing:border-box'
    ].join(';');

    const btnSpotify = document.createElement('button');
    btnSpotify.id = 'pm-utils-btn-spotify';
    btnSpotify.type = 'button';
    btnSpotify.style.cssText = [
        'width:100%',
        'padding:7px 8px',
        'background:#1e2330',
        'border:1px solid #2f364a',
        'border-radius:7px',
        'color:#f8fafc',
        'font-size:11.5px',
        'font-weight:700',
        'cursor:pointer',
        'display:flex',
        'align-items:center',
        'justify-content:center',
        'gap:6px',
        'box-sizing:border-box',
        'transition:border-color 0.15s ease,background 0.15s ease'
    ].join(';');

    function atualizarTextoBtnSpotify() {
        btnSpotify.innerHTML = `<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" style="display:block;flex-shrink:0;"><circle cx="12" cy="12" r="11" fill="#1db954"/><path d="M6.8 9.2c3.5-1.1 7.6-.8 10.6.9M7.6 12.2c2.9-.8 6.2-.6 8.8.8M8.3 15c2.2-.6 4.8-.4 6.8.7" fill="none" stroke="#06210f" stroke-width="1.9" stroke-linecap="round"/></svg><span>${tUtils('Spotify', 'Spotify')}</span>`;
        btnSpotify.title = tUtils('Abrir ou fechar o Spotify Player', 'Open or close the Spotify Player');
    }
    atualizarTextoBtnSpotify();

    const btnYouTube = document.createElement('button');
    btnYouTube.id = 'pm-utils-btn-youtube';
    btnYouTube.type = 'button';
    btnYouTube.style.cssText = [
        'width:100%',
        'padding:7px 8px',
        'background:#1e2330',
        'border:1px solid #2f364a',
        'border-radius:7px',
        'color:#f8fafc',
        'font-size:11.5px',
        'font-weight:700',
        'cursor:pointer',
        'display:flex',
        'align-items:center',
        'justify-content:center',
        'gap:6px',
        'box-sizing:border-box',
        'transition:border-color 0.15s ease,background 0.15s ease'
    ].join(';');

    function atualizarTextoBtnYouTube() {
        btnYouTube.innerHTML = `<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" style="display:block;flex-shrink:0;"><rect x="2" y="4.5" width="20" height="15" rx="4.2" fill="#ff0033"/><polygon points="10,8.5 16.5,12 10,15.5" fill="#ffffff"/></svg><span>${tUtils('YouTube', 'YouTube')}</span>`;
        btnYouTube.title = tUtils('Abrir ou fechar o YouTube Player', 'Open or close the YouTube Player');
    }
    atualizarTextoBtnYouTube();

    function fecharModalConfig() {
        const prev = document.getElementById(MODAL_CONFIG_ID);
        if (prev && prev.parentNode) prev.parentNode.removeChild(prev);
    }

    function aplicarTemaNoLauncher(tema) {
        janela.style.background = tema.bg;
        janela.style.color = tema.text;
        janela.style.borderColor = tema.border;
        cabecalho.style.background = tema.headerBg || tema.surface;
        cabecalho.style.borderBottomColor = tema.cardBorder;
        titulo.style.color = tema.headerText || tema.text;
        versaoSpan.style.color = tema.headerMuted || tema.muted;
        labelModulo.style.color = tema.isPadrao ? '#cbd5e1' : tema.text;
        selectModulo.style.background = tema.surface;
        selectModulo.style.color = tema.text;
        selectModulo.style.borderColor = tema.border;
        selectCustomBtn.style.background = tema.surface;
        selectCustomBtn.style.color = tema.text;
        selectCustomBtn.style.borderColor = tema.border;
        selectCustomMenu.style.background = tema.isLight ? '#ffffff' : tema.surface;
        selectCustomMenu.style.color = tema.text;
        selectCustomMenu.style.borderColor = tema.border;
        atualizarBotaoCustomSelect();
        Array.from(selectModulo.options || []).forEach(opt => {
            opt.style.backgroundColor = tema.surface;
            opt.style.color = tema.text;
        });
        caixaDescricao.style.background = tema.card;
        caixaDescricao.style.borderColor = tema.cardBorder;
        caixaDescricao.style.color = idModuloMontadoAtual ? (tema.isPadrao ? '#e5e7eb' : tema.text) : tema.muted;
        btnConfig.style.background = tema.card;
        btnConfig.style.borderColor = tema.cardBorder;
        btnConfig.style.color = tema.text;
        btnMonitor.style.background = tema.card;
        btnMonitor.style.borderColor = tema.cardBorder;
        btnMonitor.style.color = tema.text;
        btnSpotify.style.background = tema.card;
        btnSpotify.style.borderColor = tema.cardBorder;
        btnSpotify.style.color = tema.text;
        btnYouTube.style.background = tema.card;
        btnYouTube.style.borderColor = tema.cardBorder;
        btnYouTube.style.color = tema.text;
        rodape.style.borderTopColor = tema.cardBorder;
        rodape.style.background = tema.isPadrao ? '' : tema.surface;
        rodape.style.color = tema.muted;
        if (tema.isPadrao) {
            btnGuias.style.background = '#1e3a5f';
            btnGuias.style.color = '#bfdbfe';
            btnGuias.style.borderColor = '#3b82f6';
            btnPos.style.background = '#2b303d';
            btnPos.style.color = '#cbd5e1';
            btnPos.style.borderColor = '#3c4354';
            btnMin.style.background = '#2b303d';
            btnMin.style.color = '#ffffff';
            btnMin.style.borderColor = '#3c4354';
        } else {
            btnGuias.style.background = tema.headerIsDark ? tema.card : tema.accentSoft;
            btnGuias.style.color = (tema.isLight || tema.headerIsDark) ? tema.accent : '#ffffff';
            btnGuias.style.borderColor = tema.headerIsDark ? tema.border : tema.accent;
            btnPos.style.background = tema.card;
            btnPos.style.color = tema.text;
            btnPos.style.borderColor = tema.border;
            btnMin.style.background = tema.card;
            btnMin.style.color = tema.text;
            btnMin.style.borderColor = tema.border;
        }
    }

    const MODULOS_ADAPTAVEIS_MAP = [
        ['resumo-personagem', ModuloResumoPersonagem],
        ['diario-organizador', ModuloDiarioOrganizador],
        ['painel-artista', ModuloPainelArtista],
        ['familia-arvore', ModuloFamiliaArvore],
        ['historico-diversos', ModuloHistoricoDiversos],
        ['corpo-saude', ModuloCorpoSaude],
        ['roupas-tatuagens', ModuloRoupasTatuagens],
        ['the-insider', ModuloTheInsider],
        ['local-info', ModuloLocalInfo],
        ['companhia-lista', ModuloCompanhiaLista],
        ['moradia-acessos', ModuloMoradiaAcessos],
        ['acoes-companhia', ModuloAcoesCompanhia],
        ['veiculos', ModuloVeiculos],
        ['economia', ModuloEconomia],
        ['tempo-atividade', ModuloTempoAtividade]
    ];

    function alterarVisualJogo(novoModo) {
        salvarModoVisualJogo(novoModo);
        MODULOS_ADAPTAVEIS_MAP.forEach(([chave, m]) => {
            if (m && typeof m.setModo === 'function') {
                m.setModo(lerModoVisualModulo(chave));
            }
        });
        if (document.getElementById(MODAL_CONFIG_ID)) {
            renderizarConteudoModalConfig();
        }
        if (typeof sincronizarBarraTopoModoVisual === 'function') {
            sincronizarBarraTopoModoVisual(lerModoVisualJogo());
        }
    }

    function alterarVisualModulo(chaveModulo, ativo) {
        salvarModoVisualModulo(chaveModulo, ativo);
        const encontrado = MODULOS_ADAPTAVEIS_MAP.find(([k]) => k === chaveModulo);
        if (encontrado && encontrado[1] && typeof encontrado[1].setModo === 'function') {
            encontrado[1].setModo(lerModoVisualModulo(chaveModulo));
        }
    }

    function aplicarTemaEmTodosModulos(tema) {
        temaAtualUtils = tema;
        aplicarCssGlobalTema(tema);
        aplicarTemaNoLauncher(tema);
        atualizarBotaoMenuTopo();
        const host = obterHostCompartilhado();
        host.__pmUtilsCurrentTema = tema;
        modulos.forEach(m => {
            if (m && typeof m.setTema === 'function') {
                try {
                    m.setTema(tema);
                } catch (e) {
                    console.error(`[Popmundo Utils] Erro setTema("${m.id}"):`, e);
                }
            }
        });
        if (moduloMontadoAtual && typeof moduloMontadoAtual.setTema === 'function') {
            try {
                moduloMontadoAtual.setTema(tema);
            } catch (_) {}
        }
        try {
            ModuloMonitor.setTema(tema);
        } catch (_) {}
        try {
            ModuloSpotifyPlayer.setTema(tema);
        } catch (_) {}
        try {
            ModuloYouTubeMiniPlayer.setTema(tema);
        } catch (_) {}
        try {
            document.dispatchEvent(new CustomEvent('popmundo-utils:theme-change', { detail: tema }));
            window.dispatchEvent(new CustomEvent('popmundo-utils:theme-change', { detail: tema }));
            if (host && host !== window && typeof host.dispatchEvent === 'function') {
                host.dispatchEvent(new CustomEvent('popmundo-utils:theme-change', { detail: tema }));
            }
        } catch (_) {}
    }

    function alterarTemaUtils(novoTema) {
        const salvo = salvarTemaUtils(novoTema);
        aplicarTemaEmTodosModulos(salvo);
        if (document.getElementById(MODAL_CONFIG_ID)) {
            renderizarConteudoModalConfig();
        }
        if (typeof sincronizarBarraTopoModoVisual === 'function') {
            sincronizarBarraTopoModoVisual(lerModoVisualJogo());
        }
    }

    function alterarIdiomaUtils(novoIdioma) {
        const idiomaAnterior = lerIdiomaUtils();
        const idioma = salvarIdiomaUtils(novoIdioma);
        const host = obterHostCompartilhado();
        host.__pmUtilsCurrentIdioma = idioma;

        try {
            document.dispatchEvent(new CustomEvent('popmundo-utils:lang-change', { detail: idioma }));
            window.dispatchEvent(new CustomEvent('popmundo-utils:lang-change', { detail: idioma }));
            if (host && host !== window && typeof host.dispatchEvent === 'function') {
                host.dispatchEvent(new CustomEvent('popmundo-utils:lang-change', { detail: idioma }));
            }
        } catch (_) {}

        modulos.forEach(m => {
            if (m && typeof m.setIdioma === 'function') {
                try {
                    m.setIdioma(idioma);
                } catch (_) {}
            }
        });

        btnGuias.textContent = tUtils('Guias', 'Guides');
        btnGuias.title = tUtils('Abrir ou fechar Quests & Conquistas', 'Open or close Quests & Achievements');
        btnMin.title = tUtils('Minimizar ou expandir', 'Minimize or expand');
        labelModulo.textContent = tUtils('Selecione o módulo:', 'Select module:');
        rodape.textContent = tUtils('Criado por Arcilio', 'Created by Arcilio');
        atualizarTextoBtnConfig();
        atualizarTextoBtnMonitor();
        ModuloMonitor.setIdioma(idioma);
        atualizarTextoBtnSpotify();
        ModuloSpotifyPlayer.setIdioma(idioma);
        atualizarTextoBtnYouTube();
        ModuloYouTubeMiniPlayer.setIdioma(idioma);
        aplicarPosicaoJanela();
        atualizarBotaoMenuTopo();

        const moduloAtualId = idModuloMontadoAtual || selectModulo.value || '';
        popularSelectModulos(moduloAtualId);

        if (moduloAtualId && modulosPorId.has(moduloAtualId)) {
            const modAtual = modulosPorId.get(moduloAtualId);
            caixaDescricao.textContent = modAtual.descricao || '';
            caixaDescricao.style.color = temaAtualUtils?.isPadrao === false ? temaAtualUtils.text : '#e5e7eb';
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
            caixaDescricao.style.color = temaAtualUtils?.muted || '#9ca3af';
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
            ModuloCompanhiaLista,
            ModuloMoradiaAcessos,
            ModuloAcoesCompanhia,
            ModuloVeiculos,
            ModuloEconomia,
            ModuloTempoAtividade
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
            MODULOS_ADAPTAVEIS_MAP.forEach(([chave, modBg]) => {
                if (modBg && typeof modBg.setModo === 'function' && lerModoVisualModulo(chave) === 'adaptada') {
                    try {
                        modBg.setModo('original');
                        modBg.setModo('adaptada');
                    } catch (e) {
                        console.error('[Popmundo Utils] Erro ao reaplicar visual no novo idioma:', e);
                    }
                }
            });
        }

        if (document.getElementById(MODAL_CONFIG_ID)) {
            renderizarConteudoModalConfig();
        }
        if (typeof sincronizarBarraTopoModoVisual === 'function') {
            sincronizarBarraTopoModoVisual(lerModoVisualJogo());
        }
    }

    function renderizarConteudoModalConfig() {
        const modal = document.getElementById(MODAL_CONFIG_ID);
        if (!modal) return;
        const tema = temaAtualUtils || lerTemaUtils();
        const modoAtual = lerModoVisualJogo();
        const idiomaAtual = lerIdiomaUtils();

        modal.style.background = tema.bg;
        modal.style.color = tema.text;
        modal.style.borderColor = tema.border;

        const hdr = modal.querySelector('.pmu-cfg-hdr');
        const titleEl = modal.querySelector('.pmu-cfg-title');
        const closeBtn = modal.querySelector('#pmu-cfg-close');
        const body = modal.querySelector('.pmu-cfg-body');
        if (hdr) {
            hdr.style.background = tema.headerBg || tema.surface;
            hdr.style.borderBottomColor = tema.cardBorder;
        }
        if (titleEl) {
            titleEl.textContent = `⚙️ ${tUtils('Configurações do Popmundo Utils', 'Popmundo Utils Settings')}`;
            titleEl.style.color = tema.headerText || tema.text;
        }
        if (closeBtn) {
            closeBtn.style.background = tema.card;
            closeBtn.style.color = tema.text;
            closeBtn.style.borderColor = tema.border;
            closeBtn.title = tUtils('Fechar (Esc)', 'Close (Esc)');
        }
        if (!body) return;

        const btnSegCss = (ativo) => [
            'flex:1',
            'padding:6px 8px',
            'border-radius:6px',
            'font-size:11px',
            'font-weight:700',
            'cursor:pointer',
            `background:${ativo ? tema.accentSoft : tema.inputBg}`,
            `border:1px solid ${ativo ? tema.accent : tema.cardBorder}`,
            `color:${ativo ? (tema.isLight ? tema.accent : '#ffffff') : tema.muted}`
        ].join(';');

        body.innerHTML = `
          <div style="background:${tema.card};border:1px solid ${tema.cardBorder};border-radius:8px;padding:8px 10px;display:flex;flex-direction:column;gap:6px;">
            <div style="font-size:11px;font-weight:700;color:${tema.text};">${tUtils('Escolha o visual do jogo:', 'Choose game visual:')}</div>
            <div style="display:flex;gap:6px;">
              <button type="button" data-pmu-vis="original" style="${btnSegCss(modoAtual === 'original')}">Original</button>
              <button type="button" data-pmu-vis="adaptada" style="${btnSegCss(modoAtual === 'adaptada')}">${tUtils('Adaptada', 'Adapted')}</button>
            </div>
            <details id="pmu-cfg-vis-details" style="margin-top:2px;"${visualExpandidoConfig ? ' open' : ''}>
              <summary style="font-size:10.5px;font-weight:700;color:${tema.accent};cursor:pointer;user-select:none;">🧩 ${tUtils('Chaves individuais de Visual Adaptado', 'Individual Adapted View toggles')}</summary>
              <div style="margin-top:6px;display:flex;flex-direction:column;gap:4px;opacity:${modoAtual === 'adaptada' ? '1' : '0.68'};">
                ${modoAtual !== 'adaptada' ? `<div style="font-size:9.5px;color:${tema.muted};">${tUtils('Ative "Adaptada" acima para aplicar estes ajustes na tela.', 'Enable "Adapted" above to apply these screen switches.')}</div>` : ''}
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;">
                  ${(() => {
                      const mapaVis = lerMapaVisualModulos();
                      const ehEn = idiomaAtual === 'en';
                      return MODULOS_VISUAL_ADAPTADO.map(m => {
                          const checked = mapaVis[m.key] !== false;
                          const rotulo = ehEn ? m.labelEn : m.labelPt;
                          return `<label style="display:flex;align-items:center;gap:5px;padding:3px 6px;border-radius:5px;background:${tema.inputBg};border:1px solid ${tema.cardBorder};font-size:10px;color:${tema.text};cursor:pointer;">
                            <input type="checkbox" data-pmu-vis-mod="${m.key}" ${checked ? 'checked' : ''} style="margin:0;cursor:pointer;accent-color:${tema.accent};">
                            <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${rotulo}">${rotulo}</span>
                          </label>`;
                      }).join('');
                  })()}
                </div>
              </div>
            </details>
          </div>
          <div style="background:${tema.card};border:1px solid ${tema.cardBorder};border-radius:8px;padding:8px 10px;display:flex;flex-direction:column;gap:6px;">
            <div style="font-size:11px;font-weight:700;color:${tema.text};">${tUtils('Escolha o idioma do Utils:', 'Choose Utils language:')}</div>
            <div style="display:flex;gap:6px;">
              <button type="button" data-pmu-lang="pt" style="${btnSegCss(idiomaAtual === 'pt')}">Português</button>
              <button type="button" data-pmu-lang="en" style="${btnSegCss(idiomaAtual === 'en')}">English</button>
            </div>
          </div>
          <div style="background:${tema.card};border:1px solid ${tema.cardBorder};border-radius:8px;padding:8px 10px;display:flex;flex-direction:column;gap:6px;">
            <details id="pmu-cfg-themes-details"${temasExpandidoConfig ? ' open' : ''}>
              <summary style="font-size:11px;font-weight:700;color:${tema.text};cursor:pointer;user-select:none;">🎨 ${tUtils('Temas do Script', 'Script Themes')} <span style="font-weight:600;color:${tema.muted};font-size:10px;">(${nomeTema(tema)})</span></summary>
              <div style="margin-top:8px;display:flex;flex-direction:column;gap:8px;">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                  <span style="font-size:10.5px;font-weight:700;color:${tema.muted};">${tUtils('Temas predefinidos:', 'Preset themes:')}</span>
                  <button type="button" id="pmu-cfg-reset-theme" style="padding:3px 7px;border-radius:5px;border:1px solid ${tema.border};background:${tema.surface};color:${tema.text};font-size:10px;font-weight:600;cursor:pointer;">↺ ${tUtils('Restaurar padrão', 'Reset default')}</button>
                </div>
                <div style="display:flex;flex-wrap:wrap;justify-content:center;gap:5px;">
                  ${(() => {
                      const locCfg = localeUtils();
                      const ordenados = [
                          TEMAS_PREDEFINIDOS[0],
                          ...TEMAS_PREDEFINIDOS.slice(1).sort((a, b) =>
                              nomeTema(a).localeCompare(nomeTema(b), locCfg, { sensitivity: 'base' })
                          )
                      ];
                      return ordenados.map(p => {
                          const ativo = tema.id === p.id;
                          return `<button type="button" data-pmu-preset="${p.id}" style="flex:0 0 calc((100% - 10px) / 3);box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:4px;padding:4px 4px;border-radius:6px;font-size:10.5px;font-weight:600;cursor:pointer;white-space:nowrap;background:${ativo ? tema.accentSoft : tema.inputBg};border:1px solid ${ativo ? tema.accent : tema.cardBorder};color:${tema.text};">
                            <span data-pm-theme-swatch="1" style="width:10px;height:10px;border-radius:50%;flex-shrink:0;box-sizing:border-box;background:${p.bg};border:2px solid ${p.headerBg || p.accent};display:inline-block;"></span>
                            <span style="overflow:hidden;text-overflow:ellipsis;">${nomeTema(p)}</span>
                          </button>`;
                      }).join('');
                  })()}
                </div>
                <div style="font-size:10.5px;font-weight:700;color:${tema.text};padding-top:2px;">${tUtils('Personalize as cores atuais:', 'Customize current colors:')}</div>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
                  <label style="display:flex;align-items:center;justify-content:space-between;gap:6px;background:${tema.inputBg};border:1px solid ${tema.cardBorder};border-radius:6px;padding:4px 7px;font-size:10.5px;color:${tema.text};cursor:pointer;">
                    <span>${tUtils('Fundo', 'Background')}</span>
                    <input type="color" id="pmu-color-bg" value="${tema.bg}" style="width:26px;height:18px;border:none;background:transparent;padding:0;cursor:pointer;">
                  </label>
                  <label style="display:flex;align-items:center;justify-content:space-between;gap:6px;background:${tema.inputBg};border:1px solid ${tema.cardBorder};border-radius:6px;padding:4px 7px;font-size:10.5px;color:${tema.text};cursor:pointer;">
                    <span>${tUtils('Cabeçalho', 'Header')}</span>
                    <input type="color" id="pmu-color-header" value="${tema.headerBg}" style="width:26px;height:18px;border:none;background:transparent;padding:0;cursor:pointer;">
                  </label>
                  <label style="display:flex;align-items:center;justify-content:space-between;gap:6px;background:${tema.inputBg};border:1px solid ${tema.cardBorder};border-radius:6px;padding:4px 7px;font-size:10.5px;color:${tema.text};cursor:pointer;">
                    <span>${tUtils('Rodapé', 'Footer')}</span>
                    <input type="color" id="pmu-color-surface" value="${tema.surface}" style="width:26px;height:18px;border:none;background:transparent;padding:0;cursor:pointer;">
                  </label>
                  <label style="display:flex;align-items:center;justify-content:space-between;gap:6px;background:${tema.inputBg};border:1px solid ${tema.cardBorder};border-radius:6px;padding:4px 7px;font-size:10.5px;color:${tema.text};cursor:pointer;">
                    <span>${tUtils('Destaque', 'Accent')}</span>
                    <input type="color" id="pmu-color-accent" value="${tema.accent}" style="width:26px;height:18px;border:none;background:transparent;padding:0;cursor:pointer;">
                  </label>
                  <label style="display:flex;align-items:center;justify-content:space-between;gap:6px;background:${tema.inputBg};border:1px solid ${tema.cardBorder};border-radius:6px;padding:4px 7px;font-size:10.5px;color:${tema.text};cursor:pointer;">
                    <span>${tUtils('Texto', 'Text')}</span>
                    <input type="color" id="pmu-color-text" value="${tema.text}" style="width:26px;height:18px;border:none;background:transparent;padding:0;cursor:pointer;">
                  </label>
                  <label style="display:flex;align-items:center;justify-content:space-between;gap:6px;background:${tema.inputBg};border:1px solid ${tema.cardBorder};border-radius:6px;padding:4px 7px;font-size:10.5px;color:${tema.text};cursor:pointer;">
                    <span>${tUtils('Botão principal', 'Primary button')}</span>
                    <input type="color" id="pmu-color-btn" value="${tema.primaryBtn}" style="width:26px;height:18px;border:none;background:transparent;padding:0;cursor:pointer;">
                  </label>
                </div>
                <div style="font-size:10px;color:${tema.muted};">${tUtils('Aplica em todo o Popmundo Utils e seus módulos.', 'Applies to Popmundo Utils and all its modules.')}</div>
              </div>
            </details>
          </div>
          <div style="background:${tema.card};border:1px solid ${tema.cardBorder};border-radius:8px;padding:8px 10px;display:flex;flex-direction:column;gap:6px;">
            <div style="font-size:11px;font-weight:700;color:${tema.text};">📦 ${tUtils('Backup global:', 'Global Backup:')}</div>
            <div style="font-size:10px;color:${tema.muted};line-height:1.35;">${tUtils('Salva ou restaura configurações do Utils, Guias (progresso e conquistas) e demais módulos.', 'Saves or restores settings for Utils, Guides (progress and achievements), and other modules.')}</div>
            <div style="display:flex;gap:6px;">
              <button type="button" id="pmu-cfg-export-backup" style="flex:1;padding:6px 8px;border-radius:6px;border:1px solid ${tema.accent};background:${tema.accentSoft};color:${tema.isLight ? tema.accent : '#ffffff'};font-size:11px;font-weight:700;cursor:pointer;">⬇ ${tUtils('Exportar backup', 'Export backup')}</button>
              <button type="button" id="pmu-cfg-import-backup" style="flex:1;padding:6px 8px;border-radius:6px;border:1px solid ${tema.border};background:${tema.surface};color:${tema.text};font-size:11px;font-weight:700;cursor:pointer;">⬆ ${tUtils('Restaurar backup', 'Restore backup')}</button>
            </div>
            <input type="file" id="pmu-cfg-import-file" accept=".json,application/json" style="display:none;">
            <div id="pmu-cfg-backup-status" style="font-size:10px;color:${tema.muted};min-height:13px;"></div>
          </div>
          <div style="background:${tema.card};border:1px solid ${tema.cardBorder};border-radius:8px;padding:8px 10px;display:flex;flex-direction:column;gap:6px;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
              <span style="font-size:11px;font-weight:700;color:${tema.text};">📜 ${tUtils('Novidades e versões:', 'Updates & changelog:')}</span>
              <span style="font-size:10px;color:${tema.muted};font-weight:600;">v${VERSAO_SCRIPT}${obterHostCompartilhado().__pmUtilsCompVersion ? ` · Comp v${obterHostCompartilhado().__pmUtilsCompVersion}` : ''}</span>
            </div>
            <button type="button" id="pmu-cfg-open-changelog" style="width:100%;padding:6px 8px;border-radius:6px;border:1px solid ${tema.border};background:${tema.surface};color:${tema.text};font-size:11px;font-weight:700;cursor:pointer;">📜 ${tUtils('Ver novidades e histórico', 'View changelog & history')}</button>
          </div>
          <div style="background:${tema.card};border:1px solid ${tema.cardBorder};border-radius:8px;padding:8px 10px;display:flex;flex-direction:column;gap:6px;">
            <button type="button" id="pmu-cfg-open-credits" style="width:100%;padding:6px 8px;border-radius:6px;border:1px solid ${tema.border};background:${tema.surface};color:${tema.text};font-size:11px;font-weight:700;cursor:pointer;">💖 ${tUtils('Créditos', 'Credits')}</button>
          </div>
        `;

        const visDetails = body.querySelector('#pmu-cfg-vis-details');
        if (visDetails) {
            visDetails.addEventListener('toggle', () => {
                visualExpandidoConfig = Boolean(visDetails.open);
            });
        }
        const themesDetails = body.querySelector('#pmu-cfg-themes-details');
        if (themesDetails) {
            themesDetails.addEventListener('toggle', () => {
                temasExpandidoConfig = Boolean(themesDetails.open);
            });
        }

        body.querySelectorAll('button[data-pmu-vis]').forEach(b => {
            b.addEventListener('click', () => alterarVisualJogo(b.getAttribute('data-pmu-vis')));
        });
        body.querySelectorAll('input[data-pmu-vis-mod]').forEach(chk => {
            chk.addEventListener('change', () => {
                alterarVisualModulo(chk.getAttribute('data-pmu-vis-mod'), chk.checked);
            });
        });
        body.querySelectorAll('button[data-pmu-lang]').forEach(b => {
            b.addEventListener('click', () => alterarIdiomaUtils(b.getAttribute('data-pmu-lang')));
        });
        body.querySelectorAll('button[data-pmu-preset]').forEach(b => {
            b.addEventListener('click', () => {
                const pId = b.getAttribute('data-pmu-preset');
                const found = TEMAS_PREDEFINIDOS.find(x => x.id === pId);
                if (found) alterarTemaUtils(found);
            });
        });

        const resetBtn = body.querySelector('#pmu-cfg-reset-theme');
        if (resetBtn) {
            resetBtn.addEventListener('click', () => alterarTemaUtils(obterTemaPadrao()));
        }

        const openChangelogBtn = body.querySelector('#pmu-cfg-open-changelog');
        if (openChangelogBtn) {
            openChangelogBtn.addEventListener('click', () => {
                const compVer = obterHostCompartilhado().__pmUtilsCompVersion || '';
                const sub = compVer
                    ? fmtCompatChangelog(`Utils v${VERSAO_SCRIPT} · Complementos v${compVer}`)
                    : `Popmundo Utils v${VERSAO_SCRIPT}`;
                abrirModalChangelog({
                    releases: filtrarNotasAtualizacao({}, { mostrarTudo: true }),
                    subtitleText: sub,
                    modoHistorico: true
                });
            });
        }

        const openCreditsBtn = body.querySelector('#pmu-cfg-open-credits');
        if (openCreditsBtn) {
            openCreditsBtn.addEventListener('click', () => {
                abrirModalCreditos();
            });
        }

        const bindColor = (id, field) => {
            const el = body.querySelector(`#${id}`);
            if (!el) return;
            el.addEventListener('input', () => {
                const cur = temaAtualUtils || lerTemaUtils();
                alterarTemaUtils({ id: 'custom', bg: cur.bg, surface: cur.surface, headerBg: cur.headerBg, accent: cur.accent, text: cur.text, primaryBtn: cur.primaryBtn, [field]: el.value });
            });
        };
        bindColor('pmu-color-bg', 'bg');
        bindColor('pmu-color-header', 'headerBg');
        bindColor('pmu-color-surface', 'surface');
        bindColor('pmu-color-accent', 'accent');
        bindColor('pmu-color-text', 'text');
        bindColor('pmu-color-btn', 'primaryBtn');

        const backupStatusEl = body.querySelector('#pmu-cfg-backup-status');
        const exportBackupBtn = body.querySelector('#pmu-cfg-export-backup');
        const importBackupBtn = body.querySelector('#pmu-cfg-import-backup');
        const importFileInput = body.querySelector('#pmu-cfg-import-file');

        if (exportBackupBtn) {
            exportBackupBtn.addEventListener('click', () => {
                try {
                    const backupObj = gerarBackupGlobal({
                        lerVisual: lerModoVisualJogo,
                        lerIdioma: lerIdiomaUtils,
                        lerTema: () => temaAtualUtils || lerTemaUtils()
                    });
                    const jsonStr = JSON.stringify(backupObj, null, 2);
                    const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    const dataIso = new Date().toISOString().slice(0, 10);
                    a.href = url;
                    a.download = `popmundo-utils-backup-${dataIso}.json`;
                    (document.body || document.documentElement).appendChild(a);
                    a.click();
                    a.remove();
                    setTimeout(() => { try { URL.revokeObjectURL(url); } catch (_) {} }, 1500);
                    if (backupStatusEl) {
                        backupStatusEl.style.color = '#22c55e';
                        backupStatusEl.dataset.pmThemeSwatch = '1';
                        backupStatusEl.textContent = tUtils('Backup exportado com sucesso!', 'Backup exported successfully!');
                    }
                } catch (err) {
                    if (backupStatusEl) {
                        backupStatusEl.style.color = '#ef4444';
                        backupStatusEl.dataset.pmThemeSwatch = '1';
                        backupStatusEl.textContent = `${tUtils('Erro ao exportar:', 'Export failed:')} ${err?.message || err}`;
                    }
                }
            });
        }

        if (importBackupBtn && importFileInput) {
            importBackupBtn.addEventListener('click', () => {
                importFileInput.value = '';
                importFileInput.click();
            });
            importFileInput.addEventListener('change', async () => {
                const file = importFileInput.files && importFileInput.files[0];
                if (!file) return;
                try {
                    const texto = await file.text();
                    const parsed = JSON.parse(texto);
                    const confirmado = window.confirm(
                        tUtils(
                            'Restaurar este backup? As configurações e listas atuais dos módulos incluídos serão substituídas.',
                            'Restore this backup? Current settings and lists for the included modules will be replaced.'
                        )
                    );
                    if (!confirmado) return;
                    const res = restaurarBackupGlobal(parsed, {
                        aplicarVisual: (v) => alterarVisualJogo(v),
                        aplicarIdioma: (l) => alterarIdiomaUtils(l),
                        aplicarTema: (t) => alterarTemaUtils(t)
                    });
                    const statusPost = body.querySelector('#pmu-cfg-backup-status') || document.querySelector('#pmu-cfg-backup-status');
                    if (statusPost) {
                        statusPost.style.color = '#22c55e';
                        statusPost.dataset.pmThemeSwatch = '1';
                        statusPost.textContent = res.pendentes.length > 0
                            ? tUtils(
                                'Backup restaurado! Scripts não instalados no momento receberão os dados ao serem instalados.',
                                'Backup restored! Uninstalled scripts will receive their data once installed.'
                            )
                            : tUtils(
                                'Backup restaurado com sucesso!',
                                'Backup restored successfully!'
                            );
                    }
                } catch (err) {
                    const statusPost = body.querySelector('#pmu-cfg-backup-status') || document.querySelector('#pmu-cfg-backup-status');
                    if (statusPost) {
                        statusPost.style.color = '#ef4444';
                        statusPost.dataset.pmThemeSwatch = '1';
                        statusPost.textContent = err?.message === 'INVALID_BACKUP_FORMAT'
                            ? tUtils('Arquivo de backup inválido.', 'Invalid backup file.')
                            : `${tUtils('Erro ao restaurar:', 'Restore failed:')} ${err?.message || err}`;
                    }
                }
            });
        }
    }

    let modalEscBound = false;
    function habilitarArrastoModal(modal, handleEl) {
        if (!modal || !handleEl) return;
        handleEl.addEventListener('mousedown', e => {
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
    }

    function fecharModalChangelog() {
        const prev = document.getElementById(MODAL_CHANGELOG_ID);
        if (prev && prev.parentNode) prev.parentNode.removeChild(prev);
    }

    function fecharModalCreditos() {
        const prev = document.getElementById(MODAL_CREDITOS_ID);
        if (prev && prev.parentNode) prev.parentNode.removeChild(prev);
    }

    function abrirModalCreditos() {
        fecharModalCreditos();

        const tema = temaAtualUtils || lerTemaUtils();
        const colaboradores = [
            'Amarita',
            'Chris Popper',
            'Hawx',
            'Luiza',
            'Mizuki',
            'Popmundian',
            'Ricardo',
            'Vansmie',
            'Well'
        ];

        const modal = document.createElement('div');
        modal.id = MODAL_CREDITOS_ID;
        modal.style.cssText = [
            'position:fixed',
            'top:50%',
            'left:50%',
            'transform:translate(-50%,-50%)',
            'width:400px',
            'max-width:calc(100vw - 24px)',
            'max-height:82vh',
            'z-index:2147483647',
            `background:${tema.bg}`,
            `color:${tema.text}`,
            `border:1px solid ${tema.accent}`,
            'border-radius:12px',
            'box-shadow:0 18px 46px rgba(0,0,0,0.68)',
            'display:flex',
            'flex-direction:column',
            'overflow:hidden',
            'font-family:"Segoe UI",system-ui,-apple-system,Arial,sans-serif',
            'font-size:12px',
            'box-sizing:border-box'
        ].join(';');

        const cardsHtml = colaboradores.map(nome => `
            <div style="padding:7px 9px;border-radius:7px;background:${tema.surface};border:1px solid ${tema.cardBorder};display:flex;align-items:center;gap:6px;">
                <span style="color:${tema.accent};font-size:11px;flex-shrink:0;">★</span>
                <span style="font-size:11.5px;font-weight:700;color:${tema.text};overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escaparHtmlChangelog(nome)}</span>
            </div>
        `).join('');

        modal.innerHTML = `
          <div class="pmu-cr-hdr" style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 12px;background:${tema.headerBg};border-bottom:1px solid ${tema.border};cursor:move;user-select:none;">
            <span style="font-size:13px;font-weight:700;color:${tema.headerText || tema.text};">💖 ${tUtils('Créditos', 'Credits')}</span>
            <button id="pmu-cr-close-x" type="button" style="width:24px;height:24px;border-radius:6px;border:1px solid ${tema.border};background:${tema.surface};color:${tema.text};font-weight:700;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">✕</button>
          </div>
          <div style="padding:12px;overflow-y:auto;display:flex;flex-direction:column;gap:10px;flex:1;">
            <div style="background:${tema.card};border:1px solid ${tema.cardBorder};border-radius:9px;padding:10px 11px;font-size:11.5px;line-height:1.48;color:${tema.text};">
              ${tUtils(
                  'Nosso sincero agradecimento a todos que ajudaram testando, enviando materiais e arquivos, compartilhando ideias e sugestões ou criando módulos para incrementar o Popmundo Utils:',
                  'Our sincere thanks to everyone who helped by testing, sharing materials and files, offering ideas and suggestions, or contributing modules to enhance Popmundo Utils:'
              )}
            </div>
            <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;">
              ${cardsHtml}
            </div>
          </div>
          <div style="padding:8px 12px;border-top:1px solid ${tema.border};background:${tema.headerBg};display:flex;justify-content:flex-end;">
            <button id="pmu-cr-close-btn" type="button" style="padding:6px 14px;border-radius:7px;border:none;background:${tema.primaryBtn};color:#ffffff;font-size:11.5px;font-weight:700;cursor:pointer;">${tUtils('Fechar', 'Close')}</button>
          </div>
        `;

        (document.body || document.documentElement).appendChild(modal);
        modal.querySelector('#pmu-cr-close-x')?.addEventListener('click', fecharModalCreditos);
        modal.querySelector('#pmu-cr-close-btn')?.addEventListener('click', fecharModalCreditos);
        habilitarArrastoModal(modal, modal.querySelector('.pmu-cr-hdr'));
    }

    function fmtCompatChangelog(str) {
        return String(str || '');
    }

    function escaparHtmlChangelog(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function abrirModalChangelog({ releases = [], subtitleText = '', modoHistorico = false } = {}) {
        if (!Array.isArray(releases) || !releases.length) return;
        fecharModalChangelog();

        const idioma = lerIdiomaUtils();
        const tema = temaAtualUtils || lerTemaUtils();
        const modal = document.createElement('div');
        modal.id = MODAL_CHANGELOG_ID;
        modal.style.cssText = [
            'position:fixed',
            'top:50%',
            'left:50%',
            'transform:translate(-50%,-50%)',
            'width:430px',
            'max-width:calc(100vw - 24px)',
            'max-height:82vh',
            `z-index:2147483647`,
            `background:${tema.bg}`,
            `color:${tema.text}`,
            `border:1px solid ${tema.accent}`,
            'border-radius:12px',
            'box-shadow:0 18px 46px rgba(0,0,0,0.68)',
            'display:flex',
            'flex-direction:column',
            'overflow:hidden',
            'font-family:"Segoe UI",system-ui,-apple-system,Arial,sans-serif',
            'font-size:12px',
            'box-sizing:border-box'
        ].join(';');

        const badgeScopeHtml = (scope) => {
            if (scope === 'basico') {
                return `<span style="padding:1px 6px;border-radius:999px;font-size:9.5px;font-weight:700;background:${tema.accentSoft};color:${tema.accent};border:1px solid ${tema.accent};">${tUtils('Básico', 'Core')}</span>`;
            }
            if (scope === 'complementos') {
                return `<span style="padding:1px 6px;border-radius:999px;font-size:9.5px;font-weight:700;background:rgba(168,85,247,0.16);color:${tema.isLight ? '#7e22ce' : '#d8b4fe'};border:1px solid rgba(168,85,247,0.45);">${tUtils('Complementos', 'Add-ons')}</span>`;
            }
            return `<span style="padding:1px 6px;border-radius:999px;font-size:9.5px;font-weight:700;background:rgba(34,197,94,0.16);color:${tema.isLight ? '#15803d' : '#86efac'};border:1px solid rgba(34,197,94,0.45);">${tUtils('Básico & Complementos', 'Core & Add-ons')}</span>`;
        };

        const releasesHtml = releases.map(rel => {
            const itensHtml = (rel.entries || []).map(item => {
                const modNome = idioma === 'en' ? (item.moduleEn || item.modulePt || '') : (item.modulePt || item.moduleEn || '');
                const txt = idioma === 'en' ? (item.en || item.pt || '') : (item.pt || item.en || '');
                return `
                    <div style="padding:6px 8px;border-radius:7px;background:${tema.surface};border:1px solid ${tema.cardBorder};display:flex;flex-direction:column;gap:3px;">
                        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;">
                            <strong style="font-size:11px;color:${tema.text};">${escaparHtmlChangelog(modNome)}</strong>
                            ${badgeScopeHtml(item.scope)}
                        </div>
                        <div style="font-size:11px;color:${tema.muted};line-height:1.4;">${escaparHtmlChangelog(txt)}</div>
                    </div>
                `;
            }).join('');

            return `
                <div style="background:${tema.card};border:1px solid ${tema.cardBorder};border-radius:9px;padding:8px 10px;display:flex;flex-direction:column;gap:6px;">
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;border-bottom:1px solid ${tema.cardBorder};padding-bottom:5px;">
                        <strong style="font-size:12px;color:${tema.accent};">v${escaparHtmlChangelog(rel.version)}</strong>
                        ${rel.date ? `<span style="font-size:10px;color:${tema.muted};">${escaparHtmlChangelog(rel.date)}</span>` : ''}
                    </div>
                    ${itensHtml}
                </div>
            `;
        }).join('');

        const tituloJanela = modoHistorico
            ? `📜 ${tUtils('Histórico de atualizações', 'Update History')}`
            : `✨ ${tUtils('Novidades da atualização', 'What\'s New in This Update')}`;

        modal.innerHTML = `
          <div class="pmu-cl-hdr" style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 12px;background:${tema.headerBg};border-bottom:1px solid ${tema.border};cursor:move;user-select:none;">
            <div style="display:flex;flex-direction:column;gap:1px;min-width:0;">
              <span style="font-size:13px;font-weight:700;color:${tema.text};">${tituloJanela}</span>
              ${subtitleText ? `<span style="font-size:10.5px;color:${tema.muted};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escaparHtmlChangelog(subtitleText)}</span>` : ''}
            </div>
            <button id="pmu-cl-close-x" type="button" style="width:24px;height:24px;border-radius:6px;border:1px solid ${tema.border};background:${tema.surface};color:${tema.text};font-weight:700;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">✕</button>
          </div>
          <div style="padding:10px 12px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;flex:1;">
            ${releasesHtml}
          </div>
          <div style="padding:8px 12px;border-top:1px solid ${tema.border};background:${tema.headerBg};display:flex;justify-content:flex-end;">
            <button id="pmu-cl-close-btn" type="button" style="padding:6px 14px;border-radius:7px;border:none;background:${tema.primaryBtn};color:#ffffff;font-size:11.5px;font-weight:700;cursor:pointer;">✅ ${modoHistorico ? tUtils('Fechar', 'Close') : tUtils('Entendi', 'Got it')}</button>
          </div>
        `;

        (document.body || document.documentElement).appendChild(modal);
        modal.querySelector('#pmu-cl-close-x')?.addEventListener('click', fecharModalChangelog);
        modal.querySelector('#pmu-cl-close-btn')?.addEventListener('click', fecharModalChangelog);

        habilitarArrastoModal(modal, modal.querySelector('.pmu-cl-hdr'));
    }

    function abrirOuAlternarModalConfig() {
        if (document.getElementById(MODAL_CONFIG_ID)) {
            fecharModalConfig();
            return;
        }
        temasExpandidoConfig = false;
        visualExpandidoConfig = false;
        const modal = document.createElement('div');
        modal.id = MODAL_CONFIG_ID;
        modal.style.cssText = [
            'position:fixed',
            'top:50%',
            'left:50%',
            'transform:translate(-50%,-50%)',
            'width:360px',
            'max-width:calc(100vw - 24px)',
            'max-height:80vh',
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

        modal.innerHTML = `
          <div class="pmu-cfg-hdr" style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 12px;background:#232732;border-bottom:1px solid #2e3442;cursor:move;user-select:none;">
            <span class="pmu-cfg-title" style="font-size:13px;font-weight:700;"></span>
            <button id="pmu-cfg-close" type="button" style="width:24px;height:24px;border-radius:6px;border:1px solid #3c4354;background:#2b303d;color:#cbd5e1;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;">✕</button>
          </div>
          <div class="pmu-cfg-body" style="padding:10px 12px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;"></div>
        `;
        (document.body || document.documentElement).appendChild(modal);

        modal.querySelector('#pmu-cfg-close').addEventListener('click', fecharModalConfig);
        habilitarArrastoModal(modal, modal.querySelector('.pmu-cfg-hdr'));

        if (!modalEscBound) {
            modalEscBound = true;
            document.addEventListener('keydown', ev => {
                if (ev.key === 'Escape') {
                    if (document.getElementById(MODAL_CREDITOS_ID)) {
                        fecharModalCreditos();
                    } else if (document.getElementById(MODAL_CHANGELOG_ID)) {
                        fecharModalChangelog();
                    } else if (document.getElementById(MODAL_CONFIG_ID)) {
                        fecharModalConfig();
                    }
                }
            });
        }

        renderizarConteudoModalConfig();
    }

    btnConfig.onclick = (e) => {
        e.stopPropagation();
        abrirOuAlternarModalConfig();
    };

    btnMonitor.onclick = (e) => {
        e.stopPropagation();
        ModuloMonitor.alternar({ tema: temaAtualUtils || lerTemaUtils() });
    };

    btnSpotify.onclick = (e) => {
        e.stopPropagation();
        ModuloSpotifyPlayer.alternar({ tema: temaAtualUtils || lerTemaUtils() });
    };

    btnYouTube.onclick = (e) => {
        e.stopPropagation();
        ModuloYouTubeMiniPlayer.alternar({ tema: temaAtualUtils || lerTemaUtils() });
    };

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

    let ocultoTotal = Boolean(lerStorage(STORAGE_KEY_PAINEL_OCULTO, false));
    let minimizado = Boolean(lerStorage(STORAGE_KEY_PAINEL_MIN, false));

    function aplicarEstadoMinimizado() {
        corpo.style.display = minimizado ? 'none' : 'block';
        btnMin.textContent = minimizado ? '+' : '−';
    }
    aplicarEstadoMinimizado();

    function atualizarBotaoMenuTopo() {
        const btnMenu = document.getElementById(MENUBAR_BTN_ID);
        if (btnMenu) {
            btnMenu.title = ocultoTotal
                ? tUtils('Abrir Popmundo Utils', 'Open Popmundo Utils')
                : tUtils('Minimizar totalmente o Popmundo Utils', 'Completely minimize Popmundo Utils');
            btnMenu.setAttribute('aria-pressed', ocultoTotal ? 'false' : 'true');
            btnMenu.style.setProperty('opacity', ocultoTotal ? '0.72' : '1', 'important');
            btnMenu.style.setProperty('box-shadow', ocultoTotal ? 'none' : '0 1px 2px rgba(0,0,0,0.25)', 'important');
        }
        const btnAtalhos = document.getElementById(SHORTCUTS_BTN_ID);
        if (btnAtalhos) {
            btnAtalhos.title = tUtils('Atalhos e opções do topo', 'Top shortcuts & quick actions');
        }
        if (document.getElementById(SHORTCUTS_POPOVER_ID)) {
            renderizarPopoverAtalhos();
        }
    }

    function garantirCssBarraMenu() {
        if (document.getElementById('pm-utils-menubar-style')) return;
        const st = document.createElement('style');
        st.id = 'pm-utils-menubar-style';
        st.textContent = `
          #${MENUBAR_ITEM_ID} {
            list-style: none !important;
            margin: 0 8px 0 8px !important;
            padding: 0 0 2px 0 !important;
            box-sizing: border-box !important;
            background: transparent !important;
            border: none !important;
            width: auto !important;
            min-width: 0 !important;
            max-width: none !important;
            min-height: 0 !important;
            line-height: 1 !important;
            vertical-align: middle !important;
            align-items: center !important;
            justify-content: center !important;
            align-self: center !important;
            gap: 5px !important;
            flex-shrink: 0 !important;
          }
          #${MENUBAR_BTN_ID},
          #${SHORTCUTS_BTN_ID} {
            all: unset !important;
            box-sizing: border-box !important;
            display: inline-flex !important;
            align-items: center !important;
            justify-content: center !important;
            width: 22px !important;
            min-width: 22px !important;
            max-width: 22px !important;
            height: 15px !important;
            min-height: 15px !important;
            max-height: 15px !important;
            padding: 0 !important;
            margin: 0 !important;
            border-radius: 4px !important;
            cursor: pointer !important;
            vertical-align: middle !important;
            flex-shrink: 0 !important;
            line-height: 1 !important;
            transition: opacity 0.15s ease, transform 0.12s ease !important;
          }
          #${MENUBAR_BTN_ID} svg,
          #${SHORTCUTS_BTN_ID} svg {
            display: block !important;
            width: 22px !important;
            min-width: 22px !important;
            max-width: 22px !important;
            height: 15px !important;
            min-height: 15px !important;
            max-height: 15px !important;
            pointer-events: none !important;
          }
          .pm-utils-topbar-moved {
            display: none !important;
          }
          .pm-utils-mobile-hdr-clamp {
            width: 100% !important;
            max-width: 100vw !important;
            min-width: 0 !important;
            box-sizing: border-box !important;
          }
          .pm-utils-mobile-titlebar {
            display: flex !important;
            align-items: center !important;
            justify-content: flex-start !important;
            width: 100% !important;
            max-width: 100vw !important;
            min-width: 0 !important;
            height: 42px !important;
            min-height: 42px !important;
            padding: 0 58px 0 8px !important;
            box-sizing: border-box !important;
            gap: 6px !important;
            position: relative !important;
            overflow: visible !important;
            z-index: 900 !important;
          }
          .pm-utils-mobile-notif-popup {
            position: fixed !important;
            top: var(--pm-utils-mob-notif-top, 76px) !important;
            bottom: auto !important;
            left: 8px !important;
            right: auto !important;
            width: min(320px, calc(100vw - 16px)) !important;
            max-width: calc(100vw - 16px) !important;
            z-index: 2147483645 !important;
            box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35) !important;
            border-radius: 8px !important;
            margin: 0 !important;
          }
          .pm-utils-mobile-notif-btn {
            align-self: center !important;
            margin-top: 0 !important;
            margin-bottom: 0 !important;
            top: auto !important;
            bottom: auto !important;
            vertical-align: middle !important;
            float: none !important;
            transform: none !important;
          }
          .pm-utils-mobile-title-item {
            display: inline-flex !important;
            align-items: center !important;
            justify-content: center !important;
            align-self: center !important;
            position: static !important;
            top: auto !important;
            bottom: auto !important;
            left: auto !important;
            right: auto !important;
            margin-top: 0 !important;
            margin-bottom: 0 !important;
            padding-top: 0 !important;
            padding-bottom: 0 !important;
            height: auto !important;
            line-height: 1 !important;
            vertical-align: middle !important;
            float: none !important;
            transform: none !important;
          }
          .pm-utils-mobile-title-item img {
            display: block !important;
            margin: 0 !important;
            padding: 0 !important;
            position: static !important;
            top: auto !important;
            vertical-align: middle !important;
          }
          #pm-utils-mobile-top-actions {
            position: absolute !important;
            right: 10px !important;
            top: 50% !important;
            transform: translateY(-50%) !important;
            margin: 0 !important;
            display: inline-flex !important;
            align-items: center !important;
            gap: 4px !important;
            padding: 0 !important;
            flex-shrink: 0 !important;
            z-index: 20 !important;
          }
          .pm-utils-mobile-minmax-btn {
            display: inline-flex !important;
            align-items: center !important;
            justify-content: center !important;
            position: static !important;
            top: auto !important;
            right: auto !important;
            width: 20px !important;
            height: 20px !important;
            min-width: 20px !important;
            min-height: 20px !important;
            padding: 0 !important;
            margin: 0 !important;
            border-radius: 3px !important;
            background: linear-gradient(180deg, #566872 0%, #3f4e56 100%) !important;
            border: 1px solid #303d44 !important;
            box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.22) !important;
            color: #ffffff !important;
            text-decoration: none !important;
            cursor: pointer !important;
            box-sizing: border-box !important;
            float: none !important;
            transform: none !important;
          }
          .pm-utils-mobile-logout-btn {
            display: inline-flex !important;
            align-items: center !important;
            justify-content: center !important;
            position: static !important;
            top: auto !important;
            bottom: auto !important;
            left: auto !important;
            right: auto !important;
            margin: 0 !important;
            float: none !important;
            transform: none !important;
            width: 20px !important;
            height: 20px !important;
            min-width: 20px !important;
            min-height: 20px !important;
            padding: 0 !important;
            border-radius: 3px !important;
          }
          .pm-utils-mobile-drawer {
            border-top: none !important;
            border-bottom: none !important;
            margin-top: 0 !important;
            margin-bottom: 0 !important;
            padding: 3px 6px !important;
            min-height: 0 !important;
            height: auto !important;
            box-shadow: none !important;
            background-image: none !important;
          }
          .pm-utils-mobile-drawer-row {
            border-top: none !important;
            border-bottom: none !important;
            margin-top: 0 !important;
            margin-bottom: 0 !important;
            padding-top: 1px !important;
            padding-bottom: 1px !important;
            min-height: 0 !important;
            height: auto !important;
            display: flex !important;
            flex-wrap: wrap !important;
            align-items: center !important;
            justify-content: space-between !important;
            gap: 4px !important;
          }
          .pm-utils-mobile-drawer-row .pm-cr-top-clock-2l {
            height: auto !important;
            min-height: 0 !important;
            gap: 3px !important;
          }
          .pm-utils-mobile-drawer-row .pm-cr-clock-pill {
            font-size: 10px !important;
            padding: 1px 5px !important;
            line-height: 1.2 !important;
          }
          .pm-utils-mobile-drawer-row select {
            max-width: 122px !important;
            height: 22px !important;
            font-size: 11px !important;
            padding: 1px 4px !important;
            margin: 0 !important;
          }
          .pm-utils-mobile-collapse-gap {
            margin: 0 !important;
            padding: 0 !important;
            min-height: 0 !important;
            height: auto !important;
            border-top: none !important;
            border-bottom: none !important;
          }
          .pm-utils-mobile-hidden-sep {
            display: none !important;
          }
          #${SHORTCUTS_POPOVER_ID} .pm-utils-sc-item:hover {
            filter: brightness(1.08);
          }
        `;
        (document.head || document.documentElement || document.body).appendChild(st);
    }

    function aplicarEstadoOcultoTotal() {
        const temBotaoMenu = Boolean(document.getElementById(MENUBAR_BTN_ID));
        const deveOcultar = ocultoTotal && temBotaoMenu;
        janela.style.display = deveOcultar ? 'none' : 'block';
        if (deveOcultar) {
            fecharModalConfig();
        }
        atualizarBotaoMenuTopo();
    }

    function alternarOcultoTotal() {
        ocultoTotal = !ocultoTotal;
        salvarStorage(STORAGE_KEY_PAINEL_OCULTO, ocultoTotal);
        if (!ocultoTotal && minimizado) {
            minimizado = false;
            salvarStorage(STORAGE_KEY_PAINEL_MIN, false);
            aplicarEstadoMinimizado();
        }
        aplicarEstadoOcultoTotal();
    }

    function encontrarMenuTopoBemVindo() {
        const textosBemVindo = /^(?:bem[\s-]?vindo|welcome|start|home|in[íi]cio|hem|v[äa]lkommen|bienvenido|benvenuto|bienvenue)$/i;
        const textosOutrasAbas = /^(?:cidade|city|local|locale|personagem|character|artista|artist|companhia|company|guia|guides?|paradas|charts|social|loja|shop)$/i;
        const linksBemVindo = Array.from(document.querySelectorAll('a')).filter(a => {
            if (a.closest && a.closest('#ppm-content, #ppm-sidemenu, #ppm-footer, .box, #popmundo-utils-janela-principal, #popmundo-utils-modal-config, #popmundo-utils-modal-changelog, #popmundo-utils-modal-creditos, [data-pm-utils-window="1"]')) {
                return false;
            }
            const txt = String(a.textContent || '').replace(/\s+/g, ' ').trim();
            return Boolean(txt && textosBemVindo.test(txt));
        });

        for (const bemVindoAnchor of linksBemVindo) {
            const directLi = bemVindoAnchor.closest ? bemVindoAnchor.closest('li') : null;
            const listParent = directLi && directLi.parentElement ? directLi.parentElement : null;
            const candidatosCont = [listParent, bemVindoAnchor.closest && bemVindoAnchor.closest('ul, ol, nav'), bemVindoAnchor.parentElement].filter(Boolean);

            for (const cont of candidatosCont) {
                const links = Array.from(cont.querySelectorAll('a'));
                const qtdAbasTexto = links.filter(a => {
                    if (a === bemVindoAnchor) return false;
                    const txt = String(a.textContent || '').replace(/\s+/g, ' ').trim();
                    return Boolean(txt && textosOutrasAbas.test(txt));
                }).length;
                if (qtdAbasTexto >= 2) {
                    const isList = Boolean(directLi && directLi.parentElement === cont);
                    return {
                        container: cont,
                        anchorNode: isList ? directLi : bemVindoAnchor,
                        isList
                    };
                }
            }
        }
        return null;
    }

    function criarIconePuSvg() {
        return `<svg viewBox="0 0 36 24" width="22" height="15" style="display:block;width:22px;height:15px;" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <defs>
            <linearGradient id="pmuPuGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#879da8"/>
              <stop offset="100%" stop-color="#5e7480"/>
            </linearGradient>
          </defs>
          <rect x="0.75" y="0.75" width="34.5" height="22.5" rx="5.5" fill="url(#pmuPuGrad)" stroke="#475963" stroke-width="1.2"/>
          <g transform="translate(0.6,0.8)" fill="#2d3b42" opacity="0.55">
            <path fill-rule="evenodd" d="M6.2 7.8 C5.5 6.3 6.8 4.6 9.2 4.6 L14.4 4.6 C17.3 4.6 18.6 6.8 17.9 9.5 C17.3 12.0 15.1 13.5 12.3 13.5 L10.3 13.5 L9.4 19.1 L6.2 19.1 L8.0 8.5 L6.7 8.5 Z M11.4 7.3 L10.8 10.8 L12.7 10.8 C14.0 10.8 14.7 10.1 14.9 9.0 C15.1 7.9 14.5 7.3 13.3 7.3 Z"/>
            <path d="M18.9 5.0 L22.1 5.0 L20.8 13.4 C20.5 15.4 21.1 16.4 22.7 16.4 C24.3 16.4 25.2 15.3 25.6 13.3 L26.9 5.0 L30.1 5.0 L28.7 13.8 C28.5 15.1 28.7 15.9 29.5 16.3 C29.9 16.5 30.0 17.5 29.1 18.4 C28.0 19.4 26.8 19.1 25.8 18.0 C24.6 18.9 23.3 19.3 21.7 19.3 C18.2 19.3 17.0 16.9 17.6 13.4 Z"/>
          </g>
          <g fill="#ffffff">
            <path fill-rule="evenodd" d="M6.2 7.8 C5.5 6.3 6.8 4.6 9.2 4.6 L14.4 4.6 C17.3 4.6 18.6 6.8 17.9 9.5 C17.3 12.0 15.1 13.5 12.3 13.5 L10.3 13.5 L9.4 19.1 L6.2 19.1 L8.0 8.5 L6.7 8.5 Z M11.4 7.3 L10.8 10.8 L12.7 10.8 C14.0 10.8 14.7 10.1 14.9 9.0 C15.1 7.9 14.5 7.3 13.3 7.3 Z"/>
            <path d="M18.9 5.0 L22.1 5.0 L20.8 13.4 C20.5 15.4 21.1 16.4 22.7 16.4 C24.3 16.4 25.2 15.3 25.6 13.3 L26.9 5.0 L30.1 5.0 L28.7 13.8 C28.5 15.1 28.7 15.9 29.5 16.3 C29.9 16.5 30.0 17.5 29.1 18.4 C28.0 19.4 26.8 19.1 25.8 18.0 C24.6 18.9 23.3 19.3 21.7 19.3 C18.2 19.3 17.0 16.9 17.6 13.4 Z"/>
          </g>
        </svg>`;
    }

    function criarIconeAtalhosSvg() {
        return `<svg viewBox="0 0 36 24" width="22" height="15" style="display:block;width:22px;height:15px;" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <defs>
            <linearGradient id="pmuScGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#879da8"/>
              <stop offset="100%" stop-color="#5e7480"/>
            </linearGradient>
          </defs>
          <rect x="0.75" y="0.75" width="34.5" height="22.5" rx="5.5" fill="url(#pmuScGrad)" stroke="#475963" stroke-width="1.2"/>
          <g fill="#2d3b42" opacity="0.5" transform="translate(0.5,0.6)">
            <rect x="6.5" y="5.6" width="5.2" height="5.2" rx="1.2"/>
            <rect x="13.4" y="5.6" width="5.2" height="5.2" rx="1.2"/>
            <rect x="6.5" y="12.6" width="5.2" height="5.2" rx="1.2"/>
            <rect x="13.4" y="12.6" width="5.2" height="5.2" rx="1.2"/>
          </g>
          <g fill="#ffffff">
            <rect x="6.5" y="5.6" width="5.2" height="5.2" rx="1.2"/>
            <rect x="13.4" y="5.6" width="5.2" height="5.2" rx="1.2"/>
            <rect x="6.5" y="12.6" width="5.2" height="5.2" rx="1.2"/>
            <rect x="13.4" y="12.6" width="5.2" height="5.2" rx="1.2"/>
          </g>
          <path d="M22.4 9.6 L26.0 14.2 L29.6 9.6" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>`;
    }

    const topBarSnapshotMap = new WeakMap();
    const pipeNodesRestaurar = [];
    const mobState = {
        hamburgerOrig: null,
        logoutOrig: null
    };
    let ultimosGruposTopo = { right: [], shortcuts: [] };
    let popoverOutsideBound = false;
    let reordenandoAtalhos = false;
    let chaveAtalhoSelecionado = null;

    function obterTemaPopoverPopmundo() {
        const presetPop = TEMAS_PREDEFINIDOS.find(t => t.id === 'popmundo') || TEMAS_PREDEFINIDOS[0];
        return expandirTema(presetPop);
    }

    function snapshotBotaoTopo(origEl) {
        if (topBarSnapshotMap.has(origEl)) return topBarSnapshotMap.get(origEl);
        const img = origEl.querySelector ? origEl.querySelector('img') : null;
        const svgOrI = origEl.querySelector ? origEl.querySelector('i, svg') : null;
        const tooltip = String(
            origEl.getAttribute('title') ||
            (img && (img.getAttribute('title') || img.getAttribute('alt'))) ||
            origEl.getAttribute('aria-label') ||
            ''
        ).trim();

        let bgImg = '';
        let bgPos = '';
        let bgSize = '';
        let bgRepeat = '';
        const bgTarget = img || origEl;
        try {
            const cs = window.getComputedStyle ? window.getComputedStyle(bgTarget) : null;
            if (cs && cs.backgroundImage && cs.backgroundImage !== 'none') {
                bgImg = cs.backgroundImage;
                bgPos = cs.backgroundPosition || '0 0';
                bgSize = cs.backgroundSize || 'auto';
                bgRepeat = cs.backgroundRepeat || 'no-repeat';
            }
        } catch (_) { /* ignore */ }

        const imgSrc = img ? (img.src || img.getAttribute('src') || '') : '';
        const hrefClean = String(origEl.getAttribute('href') || origEl.id || origEl.name || '').trim().split('?')[0];
        const imgName = imgSrc ? String(imgSrc).split('/').pop().split('?')[0] : '';
        const baseKey = `${hrefClean}|${imgName}|${tooltip}`;

        const snap = {
            origEl,
            tooltip,
            imgSrc,
            baseKey,
            key: baseKey,
            hasBg: Boolean(bgImg),
            bgImg,
            bgPos,
            bgSize,
            bgRepeat,
            iconHtml: svgOrI ? svgOrI.outerHTML : '',
            fallbackText: String(origEl.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 2) || '•'
        };
        topBarSnapshotMap.set(origEl, snap);
        return snap;
    }

    function ehBotaoMaisAtalho(snap) {
        if (!snap) return false;
        return /shortcut|quicklink|atalho|addshort|plus|adicionar/i.test(`${snap.baseKey} ${snap.tooltip} ${snap.imgSrc}`);
    }

    function particionarEOrdenarAtalhos(rawShortcuts) {
        if (!Array.isArray(rawShortcuts) || rawShortcuts.length === 0) {
            return { fixedGame: [], movable: [], fixedPlus: null, customAll: [] };
        }
        const fixedGame = rawShortcuts.slice(0, 6);
        const userRaw = rawShortcuts.slice(6);
        if (userRaw.length === 0) {
            return { fixedGame, movable: [], fixedPlus: null, customAll: [] };
        }

        const ultimo = userRaw[userRaw.length - 1];
        const fixedPlus = ehBotaoMaisAtalho(ultimo) ? ultimo : null;
        const baseMovable = fixedPlus ? userRaw.slice(0, -1) : userRaw.slice();

        const ordemSalva = lerStorage(STORAGE_KEY_ATALHOS_ORDEM, []);
        if (!Array.isArray(ordemSalva) || ordemSalva.length === 0) {
            return {
                fixedGame,
                movable: baseMovable,
                fixedPlus,
                customAll: fixedPlus ? [...baseMovable, fixedPlus] : [...baseMovable]
            };
        }

        const porChave = new Map(baseMovable.map(s => [s.key, s]));
        const usados = new Set();
        const ordenados = [];
        ordemSalva.forEach(k => {
            if (porChave.has(k) && !usados.has(k)) {
                usados.add(k);
                ordenados.push(porChave.get(k));
            }
        });
        baseMovable.forEach(s => {
            if (!usados.has(s.key)) {
                usados.add(s.key);
                ordenados.push(s);
            }
        });
        return {
            fixedGame,
            movable: ordenados,
            fixedPlus,
            customAll: fixedPlus ? [...ordenados, fixedPlus] : [...ordenados]
        };
    }

    function criarBotaoVisualPopover(snap, tema, opcoes = {}) {
        const { movable = false, isPlusFixed = false } = opcoes;
        const emReord = reordenandoAtalhos;
        const selecionado = emReord && movable && chaveAtalhoSelecionado === snap.key;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pm-utils-sc-item';
        btn.title = emReord && movable
            ? (selecionado
                ? tUtils('Selecionado — clique em outra posição para mover', 'Selected — click destination slot to move')
                : (chaveAtalhoSelecionado
                    ? tUtils('Clique para mover para esta posição', 'Click to move to this position')
                    : tUtils('Clique para escolher este atalho e mover', 'Click to pick this shortcut to move')))
            : snap.tooltip;

        let bgBtn = tema.card;
        let borderCss = `1px solid ${tema.cardBorder}`;
        let shadowCss = 'none';
        let opacityCss = '1';
        let cursorCss = 'pointer';

        if (emReord && movable) {
            if (selecionado) {
                bgBtn = tema.accentSoft;
                borderCss = `2px solid ${tema.accent}`;
                shadowCss = '0 0 0 2px rgba(24,102,180,0.28)';
            } else {
                borderCss = `1px dashed ${tema.accent}`;
            }
        } else if (emReord && isPlusFixed) {
            opacityCss = '0.45';
            cursorCss = 'default';
        }

        btn.style.cssText = [
            'width:28px',
            'height:28px',
            'padding:0',
            'margin:0',
            'border-radius:6px',
            `background:${bgBtn}`,
            `border:${borderCss}`,
            `box-shadow:${shadowCss}`,
            `opacity:${opacityCss}`,
            `color:${tema.text}`,
            'display:inline-flex',
            'align-items:center',
            'justify-content:center',
            `cursor:${cursorCss}`,
            'flex-shrink:0',
            'box-sizing:border-box'
        ].join(';');

        if (snap.iconHtml) {
            const wrap = document.createElement('span');
            wrap.style.cssText = 'display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;pointer-events:none;';
            wrap.innerHTML = snap.iconHtml;
            btn.appendChild(wrap);
        } else if (snap.imgSrc && !/blank\.gif|spacer\.gif|transparent\.gif/i.test(snap.imgSrc)) {
            const im = document.createElement('img');
            im.src = snap.imgSrc;
            im.alt = '';
            im.style.cssText = 'width:16px;height:16px;object-fit:contain;display:block;pointer-events:none;';
            if (snap.hasBg) {
                im.style.backgroundImage = snap.bgImg;
                im.style.backgroundPosition = snap.bgPos;
                im.style.backgroundSize = snap.bgSize;
                im.style.backgroundRepeat = snap.bgRepeat;
            }
            btn.appendChild(im);
        } else if (snap.hasBg) {
            const sp = document.createElement('span');
            sp.style.cssText = 'display:inline-block;width:16px;height:16px;pointer-events:none;';
            sp.style.backgroundImage = snap.bgImg;
            sp.style.backgroundPosition = snap.bgPos;
            sp.style.backgroundSize = snap.bgSize;
            sp.style.backgroundRepeat = snap.bgRepeat;
            btn.appendChild(sp);
        } else {
            const sp = document.createElement('span');
            sp.textContent = snap.fallbackText;
            sp.style.cssText = 'font-size:11px;font-weight:700;line-height:1;pointer-events:none;';
            btn.appendChild(sp);
        }

        btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (emReord) {
                if (!movable) return;
                if (!chaveAtalhoSelecionado) {
                    chaveAtalhoSelecionado = snap.key;
                    renderizarPopoverAtalhos();
                    return;
                }
                if (chaveAtalhoSelecionado === snap.key) {
                    chaveAtalhoSelecionado = null;
                    renderizarPopoverAtalhos();
                    return;
                }
                const { movable: listaAtual } = particionarEOrdenarAtalhos(ultimosGruposTopo.shortcuts);
                const idxDe = listaAtual.findIndex(s => s.key === chaveAtalhoSelecionado);
                const idxPara = listaAtual.findIndex(s => s.key === snap.key);
                if (idxDe >= 0 && idxPara >= 0) {
                    const [movido] = listaAtual.splice(idxDe, 1);
                    listaAtual.splice(idxPara, 0, movido);
                    salvarStorage(STORAGE_KEY_ATALHOS_ORDEM, listaAtual.map(s => s.key));
                }
                chaveAtalhoSelecionado = null;
                renderizarPopoverAtalhos();
                return;
            }
            fecharPopoverAtalhos();
            try {
                snap.origEl.click();
            } catch (_) {
                if (snap.origEl && snap.origEl.href && !snap.origEl.href.startsWith('javascript:')) {
                    window.location.href = snap.origEl.href;
                }
            }
        });
        return btn;
    }

    function coletarEMoverBotoesBarraTopo(navInfo) {
        if (!navInfo || !navInfo.container) return;
        const headerScope = document.getElementById('ppm-wrapper') || document.getElementById('ppm-header') || document.body;
        if (!headerScope) return;

        const navRect = navInfo.container.getBoundingClientRect ? navInfo.container.getBoundingClientRect() : { top: 9999 };
        const clockEl = Array.from(headerScope.querySelectorAll('.pm-cr-top-clock-2l, div, span, p, td, strong')).find(el => {
            if (el.closest && el.closest('#ppm-content, #ppm-sidemenu, #ppm-footer, .box, #popmundo-utils-janela-principal, #popmundo-utils-modal-config, #popmundo-utils-modal-changelog, #popmundo-utils-modal-creditos, #pm-utils-menubar-item, #pm-utils-shortcuts-popover')) return false;
            if (navInfo.container.contains(el)) return false;
            if (el.classList && el.classList.contains('pm-cr-top-clock-2l')) return true;
            if (el.querySelector && el.querySelector('select, a, button, input')) return false;
            if (el.children && el.children.length > 4) return false;
            return /^(?:Dia|Day)\s+\d+|\b(?:Domingo|Segunda|Ter[çc]a|Quarta|Quinta|Sexta|S[áa]bado|Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday)\s+\d{1,2}:\d{2}/i.test(String(el.textContent || '').replace(/\s+/g, ' ').trim());
        }) || null;

        const selectEl = Array.from(headerScope.querySelectorAll('select')).find(sel => {
            if (sel.closest && sel.closest('#ppm-content, #ppm-sidemenu, #ppm-footer, .box, #popmundo-utils-janela-principal')) return false;
            if (navInfo.container.contains(sel)) return false;
            return true;
        }) || null;

        const clockRect = clockEl && clockEl.getBoundingClientRect ? clockEl.getBoundingClientRect() : null;
        const selectRect = selectEl && selectEl.getBoundingClientRect ? selectEl.getBoundingClientRect() : null;

        const logoBarraMobile = headerScope.querySelector('#ppm-logo, [id*="logo" i], [class*="logo" i], img[src*="logo" i]');
        const logoBarraRect = logoBarraMobile && logoBarraMobile.getBoundingClientRect ? logoBarraMobile.getBoundingClientRect() : null;
        let mobileTitleBand = null;
        if (logoBarraMobile && logoBarraRect && logoBarraRect.width > 40 && logoBarraRect.height > 12 && (window.innerWidth || 1280) <= 860) {
            let pTitle = logoBarraMobile.parentElement;
            let bestTitle = pTitle;
            while (pTitle && pTitle !== headerScope && pTitle !== document.body) {
                const tr = pTitle.getBoundingClientRect ? pTitle.getBoundingClientRect() : null;
                if (tr && tr.height <= 74 &&
                    (!clockEl || !pTitle.contains(clockEl)) &&
                    (!selectEl || !pTitle.contains(selectEl)) &&
                    !pTitle.contains(navInfo.container)) {
                    bestTitle = pTitle;
                    pTitle = pTitle.parentElement;
                } else {
                    break;
                }
            }
            if (bestTitle && bestTitle.getBoundingClientRect) {
                mobileTitleBand = bestTitle.getBoundingClientRect();
            }
        }

        const ehContLogoOuMobileDrawer = (el) => {
            if (!el) return false;
            if (el.closest && el.closest('#ppm-logo, [id*="logo" i], [class*="logo" i], [id*="MobileMenu" i], [class*="mobile-menu" i], [class*="hamburger" i], #pm-utils-mobile-top-actions')) {
                return true;
            }
            const box = el.closest ? el.closest('div, nav, header') : el.parentElement;
            if (box && box !== headerScope && (!clockEl || !box.contains(clockEl)) && (!selectEl || !box.contains(selectEl))) {
                const logoImg = box.querySelector && box.querySelector('img[src*="logo" i], a[id*="logo" i], a[class*="logo" i]');
                if (logoImg) {
                    const lr = logoImg.getBoundingClientRect ? logoImg.getBoundingClientRect() : null;
                    if (!lr || lr.width > 48 || lr.width === 0) return true;
                }
            }
            return false;
        };

        const todosTopoRaw = Array.from(headerScope.querySelectorAll('a, button, input[type="image"], input[type="button"]')).filter(el => {
            if (el.closest && el.closest(`#ppm-content, #ppm-sidemenu, #ppm-footer, .box, #popmundo-utils-janela-principal, #popmundo-utils-modal-config, #popmundo-utils-modal-changelog, #popmundo-utils-modal-creditos, #${MENUBAR_ITEM_ID}, #${SHORTCUTS_POPOVER_ID}, [data-pm-utils-window="1"]`)) {
                return false;
            }
            if (navInfo.container.contains(el)) return false;
            if (typeof Node !== 'undefined' && el.compareDocumentPosition) {
                if ((el.compareDocumentPosition(navInfo.container) & Node.DOCUMENT_POSITION_FOLLOWING) === 0) return false;
            }
            if (clockEl && (el === clockEl || clockEl.contains(el))) return false;
            if (ehContLogoOuMobileDrawer(el)) return false;

            const im = el.querySelector ? el.querySelector('img') : null;
            const txtRaw = String(el.textContent || '').replace(/\s+/g, ' ').trim();
            const hrefVal = String(el.getAttribute('href') || '').trim();
            const metaCheck = `${txtRaw} ${el.title || ''} ${el.id || ''} ${el.className || ''} ${hrefVal} ${im ? (im.src + ' ' + im.alt + ' ' + im.title) : ''}`;
            // Nunca move ícone [ ! ] de notificações nem toggles de seta/menu mobile
            if (/^\s*!\s*$/.test(txtRaw) || /(?:notif|exclam|\bhamburger\b|\bdrawer\b|\bmobile-?menu\b|\barrow(?:down|up)?\b|\blistras?\b|\bbars\b|fa-bars|\btoggle\b|\bcollapse\b|\bexpand\b|\bminimize\b|\bmaximize\b|\bminimizar\b|\bmaximizar\b)/i.test(metaCheck)) {
                return false;
            }

            if (el.dataset && (el.dataset.pmUtilsMoved === 'right' || el.dataset.pmUtilsMoved === 'shortcut' || el.dataset.pmUtilsMoved === 'ignored')) {
                return el.dataset.pmUtilsMoved !== 'ignored';
            }
            const rect = el.getBoundingClientRect ? el.getBoundingClientRect() : { width: 20, height: 20, top: 0, bottom: 20, left: 0, right: 20 };
            if (mobileTitleBand && rect.width > 0 && rect.top >= mobileTitleBand.top - 10 && rect.bottom <= mobileTitleBand.bottom + 10) {
                return false;
            }
            if (rect.width > 0 && rect.height > 0) {
                if (rect.width > 46 || rect.height > 46) return false;
                if (navRect.top > 0 && rect.bottom > navRect.top + 8) return false;
                if ((hrefVal === '#' || /^javascript:void/i.test(hrefVal)) && !/\/(?:Popmundo|User|Help)/i.test(metaCheck)) return false;
                return true;
            }
            // No mobile recolhido, os atalhos e ícones (? 👤 ☢️) ficam com display:none no DOM — captura ainda assim pelos links reais
            if (txtRaw.length > 0) return false;
            if (!im && !el.querySelector('i')) return false;
            if (!hrefVal || hrefVal === '#' || /^javascript:/i.test(hrefVal)) return false;
            if (/logoff|logout|signout|\bsair\b/i.test(metaCheck)) return false;
            return /\/(?:Popmundo\.aspx|World|User|Character|Artist|Locale|City|Help|Forum|Messages|Bookmarks|Diary|Search)/i.test(hrefVal);
        });

        const headerRect = headerScope.getBoundingClientRect ? headerScope.getBoundingClientRect() : { top: 0, right: window.innerWidth || 1280 };
        const rectMap = new Map();
        let maxCandRight = headerRect.right || 0;
        let minCandTop = headerRect.top || 0;
        todosTopoRaw.forEach(el => {
            const r = el.getBoundingClientRect ? el.getBoundingClientRect() : { left: 0, right: 0, top: 0, bottom: 20, width: 20, height: 20 };
            rectMap.set(el, r);
            if (r.right > maxCandRight) maxCandRight = r.right;
            if (minCandTop === 0 || (r.top > 0 && r.top < minCandTop)) minCandTop = r.top;
        });
        const barRight = Math.max(headerRect.right || 0, maxCandRight);

        // Exclui [x] (sair) e [▼] (minimizar/maximizar menu) empilhados verticalmente ou ancorados na borda direita
        const excluidosEdge = new Set();
        for (let i = 0; i < todosTopoRaw.length; i++) {
            const a = todosTopoRaw[i];
            if (a.dataset && a.dataset.pmUtilsMoved) continue;
            const ra = rectMap.get(a);
            if (!ra || ra.width <= 0) continue;
            for (let j = i + 1; j < todosTopoRaw.length; j++) {
                const b = todosTopoRaw[j];
                if (b.dataset && b.dataset.pmUtilsMoved) continue;
                const rb = rectMap.get(b);
                if (!rb || rb.width <= 0) continue;
                if (Math.abs(ra.left - rb.left) <= 16 && Math.abs(ra.top - rb.top) >= 6 && Math.min(ra.right, rb.right) >= barRight - 75) {
                    excluidosEdge.add(a);
                    excluidosEdge.add(b);
                }
            }
            const imA = a.querySelector ? a.querySelector('img') : null;
            const metaA = `${a.textContent || ''} ${a.title || ''} ${a.id || ''} ${a.getAttribute('href') || ''} ${imA ? (imA.src + ' ' + imA.alt + ' ' + imA.title) : ''}`;
            if (ra.right >= barRight - 42 && /(?:logoff|logout|signout|\bsair\b|close|minimize|maximize|minimizar|maximizar)/i.test(metaA)) {
                excluidosEdge.add(a);
            } else if (ra.right >= barRight - 44 && ra.top <= minCandTop + 22) {
                const temVizinhoPerto = todosTopoRaw.some(o => {
                    if (o === a) return false;
                    const ro = rectMap.get(o);
                    return ro && ro.width > 0 && Math.abs(ro.top - ra.top) <= 8 && Math.abs(ro.left - ra.left) >= 12 && Math.abs(ro.left - ra.left) <= 55;
                });
                if (!temVizinhoPerto) {
                    excluidosEdge.add(a);
                }
            }
        }

        const todosCandidatos = todosTopoRaw.filter(el => {
            if (excluidosEdge.has(el)) return false;
            if (el.dataset && (el.dataset.pmUtilsMoved === 'right' || el.dataset.pmUtilsMoved === 'shortcut' || el.dataset.pmUtilsMoved === 'ignored')) {
                return el.dataset.pmUtilsMoved !== 'ignored';
            }
            const rect = rectMap.get(el) || { width: 20, height: 20, top: 0, left: 0, right: 20 };
            const txt = String(el.textContent || '').replace(/\s+/g, ' ').trim();
            if (/^(?:[×x✕▼▲▾▴]|fechar|close|ocultar|hide|minimizar|minimize)$/i.test(txt)) return false;
            if (el.closest && el.closest('[id*="Toggle" i], [id*="Hide" i], [id*="Close" i], [id*="Minimize" i], [id*="Maximize" i]')) return false;

            // Preserva botão de atualizar/trocar personagem colado ao lado do <select>
            if (selectEl && selectRect && selectRect.width > 0) {
                const ehSelectRefresh = rect.left >= selectRect.left - 24 &&
                    rect.left <= selectRect.right + 30 &&
                    Math.abs((rect.top + rect.height / 2) - (selectRect.top + selectRect.height / 2)) <= 16;
                const im = el.querySelector ? el.querySelector('img') : null;
                const srcOrTitle = `${el.title || ''} ${el.id || ''} ${el.name || ''} ${im ? (im.src + ' ' + im.alt + ' ' + im.title) : ''}`;
                if (ehSelectRefresh && !/help|ajuda|support|user|account|nuclear/i.test(srcOrTitle)) {
                    return false;
                }
            }

            return true;
        });

        const gruposPorCont = new Map();
        todosCandidatos.forEach(el => {
            const cont = (el.closest && el.closest('ul, ol')) || el.parentElement;
            if (!cont) return;
            if (!gruposPorCont.has(cont)) gruposPorCont.set(cont, []);
            gruposPorCont.get(cont).push(el);
        });

        const rightEls = [];
        const shortcutEls = [];

        gruposPorCont.forEach((els, cont) => {
            if (els.every(e => e.dataset && e.dataset.pmUtilsMoved === 'right')) {
                rightEls.push(...els);
                return;
            }
            if (els.every(e => e.dataset && e.dataset.pmUtilsMoved === 'shortcut')) {
                shortcutEls.push(...els);
                return;
            }

            const contHasAddShortcut = els.some(e => {
                const im = e.querySelector ? e.querySelector('img') : null;
                const infoStr = `${e.getAttribute('href') || ''} ${e.title || ''} ${im ? (im.src + ' ' + im.alt + ' ' + im.title) : ''}`;
                return /shortcut|quicklink|atalho|addshort/i.test(infoStr);
            });
            const contHasRightUtility = els.some(e => {
                const im = e.querySelector ? e.querySelector('img') : null;
                const infoStr = `${e.getAttribute('href') || ''} ${e.title || ''} ${im ? (im.src + ' ' + im.alt + ' ' + im.title) : ''}`;
                return /\/(?:Help|User|Account|Logout|LogOut|SignOut)\b|nuclear|log\s*out|sair|suporte/i.test(infoStr);
            });

            const rects = els.map(e => e.getBoundingClientRect ? e.getBoundingClientRect() : { left: 0, right: 0, top: 0, width: 0 });
            const temRectVisivel = rects.some(r => r.width > 0);
            const avgLeft = rects.reduce((s, r) => s + r.left, 0) / Math.max(1, rects.length);
            const avgTop = rects.reduce((s, r) => s + r.top, 0) / Math.max(1, rects.length);
            const aposSelectDom = Boolean(
                selectEl &&
                typeof Node !== 'undefined' &&
                selectEl.compareDocumentPosition &&
                (selectEl.compareDocumentPosition(cont) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
            );

            if (contHasAddShortcut || els.length >= 5) {
                shortcutEls.push(...els);
            } else if (els.length <= 4 && (contHasRightUtility || aposSelectDom || (temRectVisivel && ((selectRect && selectRect.width > 0 && avgLeft > selectRect.right + 12) || (clockRect && clockRect.width > 0 && avgTop < clockRect.top - 10 && els.length <= 3))))) {
                rightEls.push(...els);
            } else if (temRectVisivel && clockRect && clockRect.width > 0 && avgLeft < clockRect.left) {
                shortcutEls.push(...els);
            } else if (temRectVisivel && selectRect && selectRect.width > 0 && avgLeft > selectRect.right) {
                rightEls.push(...els);
            } else {
                shortcutEls.push(...els);
            }
        });

        // Remove eventual botão branco de maximizar/minimizar que apareça em rightEls no mobile (fica na barra de título)
        const idxHelp = rightEls.findIndex(e => {
            const im = e.querySelector ? e.querySelector('img') : null;
            const s = `${e.getAttribute('href') || ''} ${e.title || ''} ${e.id || ''} ${im ? (im.src + ' ' + im.alt + ' ' + im.title) : ''}`;
            return /\/(?:Help|Guides)\b|ajuda|support|\bhelp\b|question/i.test(s);
        });
        if (idxHelp > 0 && rightEls.length - idxHelp >= 3) {
            const extrasAntes = rightEls.splice(0, idxHelp);
            extrasAntes.forEach(extra => {
                extra.dataset.pmUtilsMoved = 'ignored';
                extra.classList.add('pm-utils-topbar-moved');
                if (extra.parentElement && extra.parentElement.tagName === 'LI') {
                    extra.parentElement.classList.add('pm-utils-topbar-moved');
                }
            });
        }
        for (let idxR = rightEls.length - 1; idxR >= 0; idxR--) {
            const candR = rightEls[idxR];
            const imR = candR.querySelector ? candR.querySelector('img') : null;
            const sR = `${candR.getAttribute('href') || ''} ${candR.title || ''} ${candR.id || ''} ${candR.className || ''} ${imR ? (imR.src + ' ' + imR.alt + ' ' + imR.title) : ''}`;
            const pareceMinMax = /(?:minimize|maximize|minimizar|maximizar|collapse|expand|hdrtoggle|arrowdown|arrowup)/i.test(sR) &&
                !/\/(?:Help|User|Account|Support|Vip|Report|Abuse)\b|nuclear/i.test(sR);
            if (pareceMinMax) {
                rightEls.splice(idxR, 1);
                candR.dataset.pmUtilsMoved = 'ignored';
                candR.classList.add('pm-utils-topbar-moved');
                if (candR.parentElement && candR.parentElement.tagName === 'LI') {
                    candR.parentElement.classList.add('pm-utils-topbar-moved');
                }
            }
        }

        const headerBarraVisivel = Boolean(
            (clockRect && clockRect.width > 0) ||
            (selectRect && selectRect.width > 0) ||
            shortcutEls.length >= 2 ||
            rightEls.some(e => /\/(?:Help|User|Account|Logout|SignOut)\b|nuclear/i.test(`${e.getAttribute('href') || ''} ${e.title || ''}`))
        );

        if (!headerBarraVisivel || (rightEls.length === 0 && shortcutEls.length === 0)) {
            restaurarBotoesBarraTopo({ manterControlesMobile: true });
            aplicarAjustesCabecalhoMobile(navInfo, headerScope, clockEl, selectEl, excluidosEdge);
            return false;
        }

        // Snapshot visual ANTES de ocultar os originais no DOM
        const rightSnaps = rightEls.map(snapshotBotaoTopo);
        const shortcutSnaps = shortcutEls.map(snapshotBotaoTopo);
        const contadoresChave = new Map();
        shortcutSnaps.forEach(s => {
            const n = (contadoresChave.get(s.baseKey) || 0) + 1;
            contadoresChave.set(s.baseKey, n);
            s.key = n === 1 ? s.baseKey : `${s.baseKey}#${n}`;
        });

        // Oculta os elementos movidos na barra do topo (mantendo relógio, select e refresh intactos)
        rightEls.forEach(el => {
            el.dataset.pmUtilsMoved = 'right';
            el.classList.add('pm-utils-topbar-moved');
            if (el.parentElement && el.parentElement.tagName === 'LI') {
                el.parentElement.classList.add('pm-utils-topbar-moved');
            }
            const prev = el.previousSibling;
            if (prev && prev.nodeType === 3 && /^\s*\|\s*$/.test(prev.nodeValue || '')) {
                if (!pipeNodesRestaurar.some(p => p.node === prev)) {
                    pipeNodesRestaurar.push({ node: prev, origVal: prev.nodeValue });
                }
                prev.nodeValue = '';
            } else if (el.previousElementSibling && /^\s*\|\s*$/.test(el.previousElementSibling.textContent || '')) {
                el.previousElementSibling.classList.add('pm-utils-topbar-moved');
            }
        });

        const shortcutContainers = new Set();
        shortcutEls.forEach(el => {
            el.dataset.pmUtilsMoved = 'shortcut';
            el.classList.add('pm-utils-topbar-moved');
            const parentBox = (el.closest && el.closest('ul, ol')) || el.parentElement;
            if (parentBox) shortcutContainers.add(parentBox);
            if (el.parentElement && el.parentElement.tagName === 'LI') {
                el.parentElement.classList.add('pm-utils-topbar-moved');
            }
        });
        shortcutContainers.forEach(cont => {
            if (clockEl && cont.contains(clockEl)) return;
            if (selectEl && cont.contains(selectEl)) return;
            const unmoved = Array.from(cont.querySelectorAll('a, button, input, select')).filter(x => !x.dataset?.pmUtilsMoved);
            if (unmoved.length === 0) {
                cont.classList.add('pm-utils-topbar-moved');
            }
        });

        // Ajustes visuais exclusivos do layout mobile (barra de título + drawer compacto + Sair ao lado de Max/Min)
        aplicarAjustesCabecalhoMobile(navInfo, headerScope, clockEl, selectEl, excluidosEdge);

        ultimosGruposTopo = {
            right: rightSnaps,
            shortcuts: shortcutSnaps
        };
        return true;
    }

    function restaurarControlesMobile() {
        const actionsWrap = document.getElementById('pm-utils-mobile-top-actions');
        if (mobState.hamburgerOrig) {
            const { el, parent, nextSibling, html, title, cssText } = mobState.hamburgerOrig;
            if (el) {
                el.classList.remove('pm-utils-mobile-minmax-btn');
                el.innerHTML = html;
                el.title = title;
                el.style.cssText = cssText;
                if (parent && el.parentNode !== parent) {
                    if (nextSibling && nextSibling.parentNode === parent) {
                        parent.insertBefore(el, nextSibling);
                    } else {
                        parent.appendChild(el);
                    }
                }
            }
            mobState.hamburgerOrig = null;
        }
        if (mobState.logoutOrig) {
            const { el, parent, nextSibling, cssText } = mobState.logoutOrig;
            if (el) {
                el.classList.remove('pm-utils-mobile-logout-btn');
                el.style.cssText = cssText;
                if (parent && el.parentNode !== parent) {
                    if (nextSibling && nextSibling.parentNode === parent) {
                        parent.insertBefore(el, nextSibling);
                    } else {
                        parent.appendChild(el);
                    }
                }
            }
            mobState.logoutOrig = null;
        }
        if (actionsWrap && actionsWrap.parentNode) {
            actionsWrap.parentNode.removeChild(actionsWrap);
        }
        document.querySelectorAll('.pm-utils-mobile-hdr-clamp, .pm-utils-mobile-titlebar, .pm-utils-mobile-title-item, .pm-utils-mobile-notif-btn, .pm-utils-mobile-notif-popup, .pm-utils-mobile-drawer, .pm-utils-mobile-drawer-row, .pm-utils-mobile-collapse-gap, .pm-utils-mobile-hidden-sep').forEach(el => {
            el.classList.remove(
                'pm-utils-mobile-hdr-clamp',
                'pm-utils-mobile-titlebar',
                'pm-utils-mobile-title-item',
                'pm-utils-mobile-notif-btn',
                'pm-utils-mobile-notif-popup',
                'pm-utils-mobile-drawer',
                'pm-utils-mobile-drawer-row',
                'pm-utils-mobile-collapse-gap',
                'pm-utils-mobile-hidden-sep'
            );
        });
    }

    function aplicarAjustesCabecalhoMobile(navInfo, headerScope, clockEl, selectEl, excluidosEdge) {
        const vw = window.innerWidth || 1280;
        const logoCand = headerScope.querySelector('#ppm-logo, [id*="logo" i], [class*="logo" i], img[src*="logo" i]');
        const logoRect = logoCand && logoCand.getBoundingClientRect ? logoCand.getBoundingClientRect() : null;
        const ehBarraMobile = Boolean(logoCand && logoRect && logoRect.width > 40 && logoRect.height > 12 && vw <= 860);
        if (!ehBarraMobile) {
            restaurarControlesMobile();
            return;
        }

        // Encontra a barra mais externa de título escuro com o logo Popmundo (que engloba [↓] [≡] [!] Logo [×])
        let titleBar = logoCand.parentElement;
        let bestTitleBar = titleBar;
        while (titleBar && titleBar !== headerScope && titleBar !== document.body) {
            const tr = titleBar.getBoundingClientRect ? titleBar.getBoundingClientRect() : null;
            if (tr && tr.height <= 74 &&
                (!clockEl || !titleBar.contains(clockEl)) &&
                (!selectEl || !titleBar.contains(selectEl)) &&
                !titleBar.contains(navInfo.container)) {
                bestTitleBar = titleBar;
                titleBar = titleBar.parentElement;
            } else {
                break;
            }
        }
        titleBar = bestTitleBar;
        if (!titleBar || titleBar === headerScope || (clockEl && titleBar.contains(clockEl)) || titleBar.contains(navInfo.container)) {
            return;
        }
        titleBar.classList.add('pm-utils-mobile-titlebar', 'pm-utils-mobile-hdr-clamp');
        const titleRect = titleBar.getBoundingClientRect();

        // Centraliza verticalmente o logo Popmundo e apenas o botão externo de notificação [!] (sem forçar spans internos ocultos)
        const logoAnchorOrBox = (logoCand.closest && logoCand.closest('a, div, span')) || logoCand;
        if (logoAnchorOrBox && titleBar.contains(logoAnchorOrBox) && logoAnchorOrBox !== titleBar) {
            logoAnchorOrBox.classList.add('pm-utils-mobile-title-item');
            if (logoAnchorOrBox.parentElement && logoAnchorOrBox.parentElement !== titleBar) {
                logoAnchorOrBox.parentElement.classList.add('pm-utils-mobile-title-item');
            }
        }
        const posicionarPopupNotificacoesMobile = () => {
            try {
                const nr = navInfo.container.getBoundingClientRect ? navInfo.container.getBoundingClientRect() : null;
                const tr = titleBar.getBoundingClientRect ? titleBar.getBoundingClientRect() : null;
                const topPx = nr && nr.bottom > 0 ? Math.round(nr.bottom + 4) : (tr ? Math.round(tr.bottom + 36) : 76);
                if (document.documentElement) {
                    document.documentElement.style.setProperty('--pm-utils-mob-notif-top', `${topPx}px`);
                }
            } catch (_) { /* ignore */ }

            const escopoNotif = [titleBar, headerScope, document.body].filter(Boolean);
            for (const esc of escopoNotif) {
                const cands = Array.from(esc.querySelectorAll('div, ul')).filter(el => {
                    if (el === titleBar || el === headerScope || el.contains(titleBar) || el.contains(navInfo.container)) return false;
                    if (el.closest && el.closest('#ppm-content, #ppm-main, #ppm-sidemenu, #ppm-footer, #popmundo-utils-janela-principal, #popmundo-utils-modal-config, #popmundo-utils-modal-changelog, #popmundo-utils-modal-creditos, #pm-utils-shortcuts-popover, #pm-utils-menubar-item')) return false;
                    const txt = String(el.textContent || '');
                    if (!/(?:notifica[çc][õo]es|notifications)/i.test(txt)) return false;
                    if (!/(?:limpar\s+tudo|clear\s+all|ir\s+[àa]\s+p[áa]gina|go\s+to\s+page)/i.test(txt)) return false;
                    // Pega o popup mais interno que contém título + Limpar tudo (não o container pai gigante)
                    const filhoMatch = Array.from(el.children || []).some(c => {
                        const ct = String(c.textContent || '');
                        return /(?:notifica[çc][õo]es|notifications)/i.test(ct) && /(?:limpar\s+tudo|clear\s+all|ir\s+[àa]\s+p[áa]gina|go\s+to\s+page)/i.test(ct);
                    });
                    return !filhoMatch;
                });
                if (cands.length > 0) {
                    cands.forEach(c => c.classList.add('pm-utils-mobile-notif-popup'));
                    break;
                }
            }
        };

        Array.from(titleBar.querySelectorAll('a, button')).forEach(el => {
            if (el === titleBar || el.contains(logoCand)) return;
            const txt = String(el.textContent || '').trim();
            const im = el.querySelector ? el.querySelector('img') : null;
            const meta = `${txt} ${el.id || ''} ${el.className || ''} ${el.title || ''} ${im ? (im.src + ' ' + im.alt) : ''}`;
            if (/^\s*!\s*$/.test(txt) || /notif|exclam/i.test(meta)) {
                el.classList.add('pm-utils-mobile-notif-btn');
                if (el.parentElement && el.parentElement !== titleBar && el.parentElement.children.length <= 2) {
                    el.parentElement.classList.add('pm-utils-mobile-notif-btn');
                }
                if (!el.dataset.pmUtilsNotifBound) {
                    el.dataset.pmUtilsNotifBound = '1';
                    el.addEventListener('click', () => {
                        posicionarPopupNotificacoesMobile();
                        setTimeout(posicionarPopupNotificacoesMobile, 30);
                        setTimeout(posicionarPopupNotificacoesMobile, 180);
                    }, { passive: true });
                }
            }
        });
        posicionarPopupNotificacoesMobile();

        // Identifica botões extras na barra de título ([↓] de min/max e [≡] das 3 listras), buscando em titleBar e na mesma faixa Y
        let hamburgerBtn = mobState.hamburgerOrig ? mobState.hamburgerOrig.el : null;
        const botoesNaMesmaFaixaY = Array.from(headerScope.querySelectorAll('a, button, input')).filter(el => {
            if (el.contains(logoCand) || el === logoCand) return false;
            if (el.closest && el.closest('#pm-utils-mobile-top-actions, #ppm-content, #ppm-sidemenu, #ppm-footer, .box')) return false;
            if (navInfo.container.contains(el)) return false;
            const txt = String(el.textContent || '').trim();
            const im = el.querySelector ? el.querySelector('img') : null;
            const meta = `${txt} ${el.id || ''} ${el.className || ''} ${el.title || ''} ${el.getAttribute('href') || ''} ${im ? (im.src + ' ' + im.alt + ' ' + im.title) : ''}`;
            if (/^\s*!\s*$/.test(txt) || /notif|exclam|logo|logoff|logout|signout|\bsair\b/i.test(meta)) return false;
            const r = el.getBoundingClientRect ? el.getBoundingClientRect() : null;
            if (!r || r.width <= 0 || r.width > 48 || r.height > 48) return false;
            return titleBar.contains(el) || (r.top >= titleRect.top - 10 && r.bottom <= titleRect.bottom + 10);
        });
        const botoesBarraTitulo = botoesNaMesmaFaixaY;

        // Oculta o ícone de 3 listras [≡] e usa o botão de seta [↓] como Min/Max à direita
        const ehSetaMinMax = (el) => {
            const im = el.querySelector ? el.querySelector('img') : null;
            const meta = `${el.id || ''} ${el.className || ''} ${el.title || ''} ${im ? (im.src + ' ' + im.alt) : ''}`;
            return /arrow|down|up|collapse|expand|min|max|toggle|status|userbar/i.test(meta);
        };
        const menu3Listras = botoesBarraTitulo.find(el => {
            if (ehSetaMinMax(el)) return false;
            const im = el.querySelector ? el.querySelector('img') : null;
            const meta = `${el.id || ''} ${el.className || ''} ${el.title || ''} ${im ? (im.src + ' ' + im.alt) : ''}`;
            return /menu|nav|hamburger|bars|listra/i.test(meta);
        }) || (botoesBarraTitulo.length >= 2 ? (botoesBarraTitulo.find((el, i) => i > 0 && !ehSetaMinMax(el)) || botoesBarraTitulo[1]) : null);

        if (menu3Listras) {
            menu3Listras.classList.add('pm-utils-mobile-hidden-sep');
            if (menu3Listras.parentElement && menu3Listras.parentElement.tagName === 'LI') {
                menu3Listras.parentElement.classList.add('pm-utils-mobile-hidden-sep');
            }
        }

        if (!hamburgerBtn || !document.contains(hamburgerBtn)) {
            hamburgerBtn = botoesBarraTitulo.find(el => el !== menu3Listras && ehSetaMinMax(el)) ||
                botoesBarraTitulo.find(el => el !== menu3Listras) ||
                menu3Listras ||
                null;
        }

        // Identifica botão Sair ([x] vermelho) na barra expandida, excluidosEdge ou cabeçalho antes do menu
        let logoutBtn = mobState.logoutOrig ? mobState.logoutOrig.el : null;
        if (!logoutBtn || !document.contains(logoutBtn)) {
            const listaBusca = Array.from(excluidosEdge || []);
            logoutBtn = listaBusca.find(el => {
                if (el === hamburgerBtn || el === menu3Listras) return false;
                if (titleBar.contains(el) && (!mobState.logoutOrig || mobState.logoutOrig.el !== el)) return false;
                const im = el.querySelector ? el.querySelector('img') : null;
                const meta = `${el.textContent || ''} ${el.title || ''} ${el.id || ''} ${el.className || ''} ${el.getAttribute('href') || ''} ${im ? (im.src + ' ' + im.alt + ' ' + im.title) : ''}`;
                if (/logoff|logout|signout|\bsair\b|close|exit/i.test(meta)) return true;
                const r = el.getBoundingClientRect ? el.getBoundingClientRect() : null;
                return Boolean(r && r.width > 0 && r.width <= 36 && r.right >= titleRect.right - 44 && !/minimize|maximize|minimizar|maximizar|arrow/i.test(meta));
            }) || null;

            if (!logoutBtn) {
                logoutBtn = Array.from(headerScope.querySelectorAll('a, button, input')).find(el => {
                    if (el === hamburgerBtn || el === menu3Listras) return false;
                    if (navInfo.container.contains(el) || el.closest('#ppm-content, #ppm-sidemenu, #ppm-footer, .box')) return false;
                    if (typeof Node !== 'undefined' && el.compareDocumentPosition) {
                        if ((el.compareDocumentPosition(navInfo.container) & Node.DOCUMENT_POSITION_FOLLOWING) === 0) return false;
                    }
                    const im = el.querySelector ? el.querySelector('img') : null;
                    const meta = `${el.title || ''} ${el.id || ''} ${el.getAttribute('href') || ''} ${im ? (im.src + ' ' + im.alt + ' ' + im.title) : ''}`;
                    return /logoff|logout|signout|\bsair\b|btnLogout|lnkLogout/i.test(meta);
                }) || null;
            }
        }

        const estaExpandido = Boolean(
            (selectEl && selectEl.getBoundingClientRect && selectEl.getBoundingClientRect().height > 0) ||
            (clockEl && clockEl.getBoundingClientRect && clockEl.getBoundingClientRect().height > 0)
        );

        let actionsWrap = document.getElementById('pm-utils-mobile-top-actions');
        if ((hamburgerBtn || logoutBtn) && !actionsWrap) {
            actionsWrap = document.createElement('div');
            actionsWrap.id = 'pm-utils-mobile-top-actions';
            actionsWrap.className = 'pm-ba-ignore';
            titleBar.appendChild(actionsWrap);
        }

        // Ordem pedida no canto direito: [Fechar/Sair ×] à esquerda e [Minimizar/Maximizar ▼/▲] à direita
        if (logoutBtn && actionsWrap) {
            if (!mobState.logoutOrig) {
                mobState.logoutOrig = {
                    el: logoutBtn,
                    parent: logoutBtn.parentNode,
                    nextSibling: logoutBtn.nextSibling,
                    cssText: logoutBtn.style.cssText
                };
            }
            logoutBtn.classList.remove('pm-utils-topbar-moved', 'pm-utils-mobile-hidden-sep');
            logoutBtn.classList.add('pm-utils-mobile-logout-btn');
            if (logoutBtn.parentNode !== actionsWrap) {
                actionsWrap.appendChild(logoutBtn);
            }
        }

        if (hamburgerBtn && actionsWrap) {
            if (!mobState.hamburgerOrig) {
                mobState.hamburgerOrig = {
                    el: hamburgerBtn,
                    parent: hamburgerBtn.parentNode,
                    nextSibling: hamburgerBtn.nextSibling,
                    html: hamburgerBtn.innerHTML,
                    title: hamburgerBtn.title || '',
                    cssText: hamburgerBtn.style.cssText
                };
            }
            hamburgerBtn.classList.remove('pm-utils-topbar-moved', 'pm-utils-mobile-hidden-sep');
            hamburgerBtn.classList.add('pm-utils-mobile-minmax-btn');
            hamburgerBtn.title = estaExpandido
                ? tUtils('Minimizar barra superior', 'Minimize top bar')
                : tUtils('Maximizar barra superior', 'Maximize top bar');
            hamburgerBtn.innerHTML = estaExpandido
                ? '<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor" style="display:block;pointer-events:none;" aria-hidden="true"><polygon points="5,16 19,16 12,7"/></svg>'
                : '<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor" style="display:block;pointer-events:none;" aria-hidden="true"><polygon points="5,8 19,8 12,17"/></svg>';
            if (hamburgerBtn.parentNode !== actionsWrap) {
                actionsWrap.appendChild(hamburgerBtn);
            }
        }

        // Compacta a área entre a barra de título e a barra Bem-vindo (sem divisor acima e sem vão abaixo)
        if (clockEl || selectEl) {
            const ancora = selectEl || clockEl;
            let rowBox = ancora.parentElement;
            if (clockEl && selectEl) {
                let p = selectEl.parentElement;
                while (p && p !== headerScope && p !== document.body) {
                    if (p.contains(clockEl)) {
                        rowBox = p;
                        break;
                    }
                    p = p.parentElement;
                }
            }
            if (rowBox && !rowBox.contains(titleBar) && !rowBox.contains(navInfo.container)) {
                rowBox.classList.add('pm-utils-mobile-drawer-row');
                let drawerCont = rowBox.parentElement;
                while (drawerCont && drawerCont !== headerScope && drawerCont !== document.body &&
                    !drawerCont.contains(titleBar) && !drawerCont.contains(navInfo.container)) {
                    drawerCont.classList.add('pm-utils-mobile-drawer');
                    drawerCont = drawerCont.parentElement;
                }
                if (rowBox.parentElement) {
                    Array.from(rowBox.parentElement.children).forEach(ch => {
                        if (ch === rowBox || ch === titleBar || ch.contains(clockEl) || (selectEl && ch.contains(selectEl))) return;
                        if (ch.tagName === 'HR') {
                            ch.classList.add('pm-utils-mobile-hidden-sep');
                            return;
                        }
                        const r = ch.getBoundingClientRect ? ch.getBoundingClientRect() : null;
                        const txtCh = String(ch.textContent || '').trim();
                        if (!txtCh && r && r.height <= 10) {
                            ch.classList.add('pm-utils-mobile-hidden-sep');
                        } else if (ch.classList.contains('pm-utils-topbar-moved') || !ch.querySelector('select, a:not(.pm-utils-topbar-moved), button:not(.pm-utils-topbar-moved)')) {
                            ch.classList.add('pm-utils-mobile-collapse-gap');
                        }
                    });
                }
            }
        }

        // Remove divisores <hr> soltos entre titleBar e navInfo.container
        Array.from(headerScope.querySelectorAll('hr')).forEach(hr => {
            if (!navInfo.container.contains(hr) && (!titleBar.contains(hr))) {
                hr.classList.add('pm-utils-mobile-hidden-sep');
            }
        });
    }

    function fecharPopoverAtalhos() {
        const pop = document.getElementById(SHORTCUTS_POPOVER_ID);
        if (pop && pop.parentNode) pop.parentNode.removeChild(pop);
        reordenandoAtalhos = false;
        chaveAtalhoSelecionado = null;
    }

    function restaurarBotoesBarraTopo(opcoes = {}) {
        fecharPopoverAtalhos();
        if (!opcoes.manterControlesMobile) {
            restaurarControlesMobile();
        }
        document.querySelectorAll('.pm-utils-topbar-moved').forEach(el => {
            el.classList.remove('pm-utils-topbar-moved');
            if (el.dataset && el.dataset.pmUtilsMoved) {
                delete el.dataset.pmUtilsMoved;
            }
        });
        while (pipeNodesRestaurar.length > 0) {
            const item = pipeNodesRestaurar.pop();
            if (item && item.node) {
                item.node.nodeValue = item.origVal;
            }
        }
        ultimosGruposTopo = { right: [], shortcuts: [] };
    }

    let headerObsIniciado = false;
    function iniciarObserverCabecalhoTopo() {
        if (headerObsIniciado || typeof MutationObserver !== 'function') return;
        const escopo = document.getElementById('ppm-header') || document.getElementById('ppm-wrapper');
        if (!escopo) return;
        headerObsIniciado = true;
        let tmr = null;
        const obs = new MutationObserver(() => {
            if (lerModoVisualJogo() !== 'adaptada') return;
            if (tmr) clearTimeout(tmr);
            tmr = setTimeout(() => {
                if (document.getElementById(MENUBAR_BTN_ID)) {
                    sincronizarBarraTopoModoVisual('adaptada');
                }
            }, 150);
        });
        try {
            obs.observe(escopo, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class'] });
        } catch (_) { /* ignore */ }
    }

    function sincronizarBarraTopoModoVisual(modoInput) {
        const modo = modoInput || lerModoVisualJogo();
        const ehAdaptada = modo === 'adaptada';
        const btnAtalhos = document.getElementById(SHORTCUTS_BTN_ID);
        if (!ehAdaptada) {
            if (btnAtalhos) btnAtalhos.style.setProperty('display', 'none', 'important');
            restaurarBotoesBarraTopo();
        } else {
            const info = encontrarMenuTopoBemVindo();
            if (info) coletarEMoverBotoesBarraTopo(info);
            if (btnAtalhos) {
                btnAtalhos.style.setProperty('display', 'inline-flex', 'important');
            }
            iniciarObserverCabecalhoTopo();
        }
        try {
            window.dispatchEvent(new CustomEvent('pm-utils:realign-header'));
            if (typeof window.requestAnimationFrame === 'function') {
                window.requestAnimationFrame(() => {
                    window.dispatchEvent(new CustomEvent('pm-utils:realign-header'));
                });
            }
        } catch (_) { /* ignore */ }
    }

    function criarBotaoReorganizarPopover(tema) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.id = 'pm-utils-sc-reorder-btn';
        btn.className = 'pm-utils-sc-item';
        btn.title = reordenandoAtalhos
            ? tUtils('Concluir reorganização dos atalhos', 'Finish reordering shortcuts')
            : tUtils('Reorganizar posição dos atalhos', 'Reorder shortcuts');
        btn.style.cssText = [
            'width:28px',
            'height:28px',
            'padding:0',
            'margin:0',
            'border-radius:6px',
            `background:${reordenandoAtalhos ? tema.accent : tema.surface}`,
            `border:1px solid ${reordenandoAtalhos ? tema.accent : tema.border}`,
            `color:${reordenandoAtalhos ? '#ffffff' : tema.accent}`,
            'display:inline-flex',
            'align-items:center',
            'justify-content:center',
            'cursor:pointer',
            'flex-shrink:0',
            'box-sizing:border-box'
        ].join(';');
        btn.innerHTML = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="display:block;pointer-events:none;" aria-hidden="true"><path d="M7 15V4"/><path d="M3.5 7.5 7 4l3.5 3.5"/><path d="M17 9v11"/><path d="M13.5 16.5 17 20l3.5-3.5"/></svg>';
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            reordenandoAtalhos = !reordenandoAtalhos;
            chaveAtalhoSelecionado = null;
            renderizarPopoverAtalhos();
        });
        return btn;
    }

    function renderizarPopoverAtalhos() {
        const pop = document.getElementById(SHORTCUTS_POPOVER_ID);
        if (!pop) return;
        const tema = obterTemaPopoverPopmundo();
        pop.style.background = tema.bg;
        pop.style.borderColor = tema.border;
        pop.style.color = tema.text;
        pop.innerHTML = '';

        const { right, shortcuts } = ultimosGruposTopo;
        const { fixedGame, movable, fixedPlus, customAll } = particionarEOrdenarAtalhos(shortcuts);
        const podeReordenar = movable.length >= 2;

        const outerWrap = document.createElement('div');
        outerWrap.style.cssText = 'display:flex;flex-direction:column;gap:6px;';

        const gridWrap = document.createElement('div');
        gridWrap.style.cssText = 'display:flex;flex-direction:row;align-items:flex-start;gap:6px;';

        const criarColunaElementos = (elementos) => {
            const col = document.createElement('div');
            col.style.cssText = 'display:flex;flex-direction:column;gap:4px;';
            elementos.forEach(el => col.appendChild(el));
            return col;
        };

        const adicionarSeparador = () => {
            const sep = document.createElement('div');
            sep.style.cssText = `width:1px;align-self:stretch;background:${tema.border};margin:2px 1px;flex-shrink:0;`;
            gridWrap.appendChild(sep);
        };

        // 1ª coluna: os 3 ícones (? 👤 ☢️) + botão reorganizar logo abaixo do 3º ícone
        const col1Els = right.map(s => criarBotaoVisualPopover(s, tema));
        if (podeReordenar) {
            col1Els.push(criarBotaoReorganizarPopover(tema));
        }
        if (col1Els.length > 0) {
            for (let i = 0; i < col1Els.length; i += 6) {
                gridWrap.appendChild(criarColunaElementos(col1Els.slice(i, i + 6)));
            }
        }

        // Barra separadora + 2ª coluna: os 6 ícones fixos do jogo
        if (col1Els.length > 0 && fixedGame.length > 0) {
            adicionarSeparador();
        }
        if (fixedGame.length > 0) {
            gridWrap.appendChild(criarColunaElementos(fixedGame.map(s => criarBotaoVisualPopover(s, tema))));
        }

        // Barra separadora + 3ª coluna em diante (6x6x6..., sem divisórias entre elas): atalhos criados pelo usuário
        if (customAll.length > 0) {
            if (col1Els.length > 0 || fixedGame.length > 0) {
                adicionarSeparador();
            }
            const userColsWrap = document.createElement('div');
            userColsWrap.style.cssText = 'display:flex;flex-direction:row;align-items:flex-start;gap:4px;';
            const slotsUser = [];
            movable.forEach(s => slotsUser.push(criarBotaoVisualPopover(s, tema, { movable: true })));
            if (fixedPlus) {
                slotsUser.push(criarBotaoVisualPopover(fixedPlus, tema, { movable: false, isPlusFixed: true }));
            }
            for (let i = 0; i < slotsUser.length; i += 6) {
                userColsWrap.appendChild(criarColunaElementos(slotsUser.slice(i, i + 6)));
            }
            gridWrap.appendChild(userColsWrap);
        }

        if (right.length === 0 && shortcuts.length === 0) {
            const emptyMsg = document.createElement('div');
            emptyMsg.textContent = tUtils('Nenhum atalho encontrado no topo.', 'No top-bar shortcuts found.');
            emptyMsg.style.cssText = `font-size:11px;color:${tema.muted};padding:4px 6px;white-space:nowrap;`;
            gridWrap.appendChild(emptyMsg);
        }

        outerWrap.appendChild(gridWrap);

        if (reordenandoAtalhos && podeReordenar) {
            const barReord = document.createElement('div');
            barReord.style.cssText = [
                'display:flex',
                'align-items:center',
                'justify-content:space-between',
                'gap:6px',
                `background:${tema.card}`,
                `border:1px solid ${tema.cardBorder}`,
                'border-radius:6px',
                'padding:3px 6px',
                'font-size:10px',
                'font-weight:600',
                `color:${tema.text}`
            ].join(';');

            const hint = document.createElement('span');
            hint.textContent = chaveAtalhoSelecionado
                ? tUtils('Clique na nova posição', 'Click new position')
                : tUtils('Clique em um ícone p/ mover', 'Click icon to move');
            hint.style.cssText = 'white-space:nowrap;';

            const actions = document.createElement('div');
            actions.style.cssText = 'display:inline-flex;align-items:center;gap:4px;flex-shrink:0;';

            const btnResetOrdem = document.createElement('button');
            btnResetOrdem.type = 'button';
            btnResetOrdem.textContent = '↺';
            btnResetOrdem.title = tUtils('Restaurar ordem original', 'Restore default order');
            btnResetOrdem.style.cssText = `width:20px;height:18px;padding:0;border-radius:4px;border:1px solid ${tema.border};background:${tema.surface};color:${tema.text};font-size:11px;font-weight:700;cursor:pointer;line-height:1;`;
            btnResetOrdem.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                salvarStorage(STORAGE_KEY_ATALHOS_ORDEM, []);
                chaveAtalhoSelecionado = null;
                renderizarPopoverAtalhos();
            });

            const btnOkOrdem = document.createElement('button');
            btnOkOrdem.type = 'button';
            btnOkOrdem.textContent = '✓';
            btnOkOrdem.title = tUtils('Concluir', 'Done');
            btnOkOrdem.style.cssText = `width:20px;height:18px;padding:0;border-radius:4px;border:1px solid ${tema.accent};background:${tema.accent};color:#ffffff;font-size:11px;font-weight:700;cursor:pointer;line-height:1;`;
            btnOkOrdem.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                reordenandoAtalhos = false;
                chaveAtalhoSelecionado = null;
                renderizarPopoverAtalhos();
            });

            actions.appendChild(btnResetOrdem);
            actions.appendChild(btnOkOrdem);
            barReord.appendChild(hint);
            barReord.appendChild(actions);
            outerWrap.appendChild(barReord);
        }

        pop.appendChild(outerWrap);
    }

    function abrirOuAlternarPopoverAtalhos() {
        if (lerModoVisualJogo() !== 'adaptada') {
            fecharPopoverAtalhos();
            return;
        }
        if (document.getElementById(SHORTCUTS_POPOVER_ID)) {
            fecharPopoverAtalhos();
            return;
        }
        const navInfo = encontrarMenuTopoBemVindo();
        if (navInfo) {
            coletarEMoverBotoesBarraTopo(navInfo);
        }
        const btnAtalhos = document.getElementById(SHORTCUTS_BTN_ID);
        if (!btnAtalhos) return;
        const rect = btnAtalhos.getBoundingClientRect ? btnAtalhos.getBoundingClientRect() : { left: 16, bottom: 80 };
        const tema = obterTemaPopoverPopmundo();

        const pop = document.createElement('div');
        pop.id = SHORTCUTS_POPOVER_ID;
        pop.className = 'pm-ba-ignore';
        pop.style.cssText = [
            'position:fixed',
            `top:${Math.round(rect.bottom + 5)}px`,
            `left:${Math.max(6, Math.round(rect.left))}px`,
            'z-index:2147483647',
            `background:${tema.bg}`,
            `border:1px solid ${tema.border}`,
            'border-radius:8px',
            'padding:6px',
            'box-shadow:0 10px 26px rgba(0,0,0,0.45)',
            'max-width:calc(100vw - 16px)',
            'overflow-x:auto',
            'box-sizing:border-box'
        ].join(';');
        (document.body || document.documentElement).appendChild(pop);
        renderizarPopoverAtalhos();

        // Corrige posição caso ultrapasse a borda direita em telas menores
        try {
            const popRect = pop.getBoundingClientRect();
            const vw = window.innerWidth || 360;
            if (popRect.right > vw - 6) {
                pop.style.left = `${Math.max(6, Math.round(vw - popRect.width - 6))}px`;
            }
        } catch (_) { /* ignore */ }

        if (!popoverOutsideBound) {
            popoverOutsideBound = true;
            document.addEventListener('click', (ev) => {
                const p = document.getElementById(SHORTCUTS_POPOVER_ID);
                if (!p) return;
                if (ev.target && (p.contains(ev.target) || (ev.target.closest && ev.target.closest(`#${SHORTCUTS_BTN_ID}`)))) {
                    return;
                }
                fecharPopoverAtalhos();
            });
            document.addEventListener('keydown', (ev) => {
                if (ev.key === 'Escape') fecharPopoverAtalhos();
            });
            window.addEventListener('scroll', fecharPopoverAtalhos, { passive: true });
        }
    }

    function instalarIconeBarraMenu() {
        const info = encontrarMenuTopoBemVindo();
        if (document.getElementById(MENUBAR_BTN_ID)) {
            sincronizarBarraTopoModoVisual();
            aplicarEstadoOcultoTotal();
            return true;
        }
        if (!info) return false;

        garantirCssBarraMenu();

        const btnMenu = document.createElement('button');
        btnMenu.id = MENUBAR_BTN_ID;
        btnMenu.type = 'button';
        btnMenu.className = 'pm-ba-ignore';
        btnMenu.innerHTML = criarIconePuSvg();
        btnMenu.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            alternarOcultoTotal();
        });

        const btnAtalhos = document.createElement('button');
        btnAtalhos.id = SHORTCUTS_BTN_ID;
        btnAtalhos.type = 'button';
        btnAtalhos.className = 'pm-ba-ignore';
        btnAtalhos.innerHTML = criarIconeAtalhosSvg();
        btnAtalhos.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            abrirOuAlternarPopoverAtalhos();
        });

        const tagItem = info.isList ? 'li' : 'span';
        const itemEl = document.createElement(tagItem);
        itemEl.id = MENUBAR_ITEM_ID;
        itemEl.className = 'pm-ba-ignore';
        let usaFloat = false;
        let anchorH = 0;
        try {
            const cs = window.getComputedStyle ? window.getComputedStyle(info.anchorNode) : null;
            usaFloat = Boolean(cs && cs.float === 'left');
            const rect = info.anchorNode.getBoundingClientRect ? info.anchorNode.getBoundingClientRect() : null;
            if (rect && rect.height > 15 && rect.height < 60) anchorH = Math.round(rect.height);
        } catch (_) { /* ignore */ }
        itemEl.style.setProperty('display', 'inline-flex', 'important');
        if (usaFloat) {
            itemEl.style.setProperty('float', 'left', 'important');
        }
        if (anchorH > 0) {
            itemEl.style.setProperty('height', `${anchorH}px`, 'important');
            itemEl.style.setProperty('vertical-align', 'top', 'important');
        }
        itemEl.appendChild(btnMenu);
        itemEl.appendChild(btnAtalhos);

        info.container.insertBefore(itemEl, info.anchorNode);
        sincronizarBarraTopoModoVisual();
        aplicarEstadoOcultoTotal();
        return true;
    }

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
    corpo.appendChild(selectCustomWrap);
    corpo.appendChild(selectModulo);
    corpo.appendChild(caixaDescricao);
    corpo.appendChild(btnConfig);
    corpo.appendChild(btnMonitor);
    mediaBtnsRow.appendChild(btnSpotify);
    mediaBtnsRow.appendChild(btnYouTube);
    corpo.appendChild(mediaBtnsRow);
    corpo.appendChild(rodape);

    aplicarTemaNoLauncher(temaAtualUtils);

    janela.appendChild(cabecalho);
    janela.appendChild(corpo);
    alvo.appendChild(janela);

    if (!instalarIconeBarraMenu()) {
        let menuObsTimer = null;
        if (typeof MutationObserver === 'function') {
            const menuObs = new MutationObserver(() => {
                if (instalarIconeBarraMenu()) {
                    menuObs.disconnect();
                }
            });
            try {
                menuObs.observe(alvo, { childList: true, subtree: true });
                menuObsTimer = setTimeout(() => menuObs.disconnect(), 8000);
            } catch (_) {
                if (menuObsTimer) clearTimeout(menuObsTimer);
            }
        }
    }
    aplicarEstadoOcultoTotal();

    const moduloSalvo = lerStorage(STORAGE_KEY_MODULO_ATIVO, '');
    obterHostCompartilhado().__popmundoUtilsActivateModule = (targetId) => {
        if (!targetId || !modulosPorId.has(targetId)) return false;
        ativarModuloPorId(targetId, selectModulo, caixaDescricao);
        return true;
    };
    aoRegistrarModuloExterno = (mod) => {
        const atualId = idModuloMontadoAtual || selectModulo.value || '';
        popularSelectModulos(atualId);
        if (!idModuloMontadoAtual) {
            caixaDescricao.textContent = textoPlaceholderModulo();
            caixaDescricao.style.color = temaAtualUtils?.muted || '#9ca3af';
        }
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

    // Verificação unificada de changelog pós-atualização (Básico + Complementos)
    const hostCl = obterHostCompartilhado();
    hostCl.__pmUtilsChangelogPendencias = hostCl.__pmUtilsChangelogPendencias || {};
    try {
        const pendBasico = verificarPendenciaAtualizacao('basico', VERSAO_SCRIPT);
        if (pendBasico && pendBasico.changed) {
            hostCl.__pmUtilsChangelogPendencias.basico = {
                ...pendBasico,
                markSeen: () => salvarUltimaVersaoVista('basico', VERSAO_SCRIPT)
            };
        }
    } catch (_) {}

    const pendenciasConsumidas = {};
    let changelogBootPronto = false;
    const exibirChangelogPendente = () => {
        if (!changelogBootPronto) return;
        const pMap = hostCl.__pmUtilsChangelogPendencias || {};
        const pBas = pMap.basico || pendenciasConsumidas.basico || null;
        const pComp = pMap.complementos || pendenciasConsumidas.complementos || null;
        const haNova = (pMap.basico && !pMap.basico.consumed) || (pMap.complementos && !pMap.complementos.consumed);
        if (!haNova) return;

        if (pMap.basico) {
            pendenciasConsumidas.basico = pMap.basico;
            pMap.basico.consumed = true;
            try { if (typeof pMap.basico.markSeen === 'function') pMap.basico.markSeen(); } catch (_) {}
        }
        if (pMap.complementos) {
            pendenciasConsumidas.complementos = pMap.complementos;
            pMap.complementos.consumed = true;
            try { if (typeof pMap.complementos.markSeen === 'function') pMap.complementos.markSeen(); } catch (_) {}
        }

        const releases = filtrarNotasAtualizacao({
            basico: pBas,
            complementos: pComp
        });
        if (!releases.length) return;

        const partesSub = [];
        if (pBas) {
            partesSub.push(
                pBas.fromVersion
                    ? `${tUtils('Básico', 'Core')}: v${pBas.fromVersion} → v${pBas.toVersion}`
                    : `${tUtils('Básico', 'Core')}: v${pBas.toVersion}`
            );
        }
        if (pComp) {
            partesSub.push(
                pComp.fromVersion
                    ? `${tUtils('Complementos', 'Add-ons')}: v${pComp.fromVersion} → v${pComp.toVersion}`
                    : `${tUtils('Complementos', 'Add-ons')}: v${pComp.toVersion}`
            );
        }
        abrirModalChangelog({
            releases,
            subtitleText: partesSub.join(' · '),
            modoHistorico: false
        });
    };

    const tBootCl = setTimeout(() => {
        changelogBootPronto = true;
        exibirChangelogPendente();
    }, 450);
    if (typeof tBootCl?.unref === 'function') tBootCl.unref();

    document.addEventListener('popmundo-utils:changelog-pending', exibirChangelogPendente);
    window.addEventListener('popmundo-utils:changelog-pending', exibirChangelogPendente);
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', montarJanelaPrincipal);
} else {
    montarJanelaPrincipal();
}
