import { salvarIdiomaUtils } from './core/storage.js';
import { registrarProvedorBackup } from './core/backup.js';
import { verificarPendenciaAtualizacao, salvarUltimaVersaoVista } from './core/changelog.js';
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
import { criarModuloCharSkate } from './modules/char-skate.js';
import { criarModuloManutencaoCompanhia } from './modules/cia-manutencao.js';
import { criarModuloCiaConvitesBandas, inicializarFrameOcultoCiaConvites } from './modules/cia-convites-bandas.js';

// =========================================================================
// POPMUNDO UTILS - COMPLEMENTOS (Bundle isolado com os 14 módulos extras)
// Conecta-se ao Popmundo Utils básico via ponte compartilhada no host.
// =========================================================================

function obterHostCompartilhado() {
    if (typeof unsafeWindow !== 'undefined' && unsafeWindow) return unsafeWindow;
    return window;
}

function inicializarComplementos() {
    if (window.self !== window.top) {
        if (window.name === 'pm-unified-invites-frame-v3') {
            inicializarFrameOcultoCiaConvites();
        }
        return;
    }

    const host = obterHostCompartilhado();
    if (host.__pmUtilsComplementosLoaded) return;
    host.__pmUtilsComplementosLoaded = true;

    const versaoComp = typeof __PM_UTILS_VERSION__ !== 'undefined' ? __PM_UTILS_VERSION__ : '1.7.125';
    host.__pmUtilsCompVersion = versaoComp;

    try {
        const pendenciaComp = verificarPendenciaAtualizacao('complementos', versaoComp);
        if (pendenciaComp && pendenciaComp.changed) {
            host.__pmUtilsChangelogPendencias = host.__pmUtilsChangelogPendencias || {};
            host.__pmUtilsChangelogPendencias.complementos = {
                ...pendenciaComp,
                markSeen: () => salvarUltimaVersaoVista('complementos', versaoComp)
            };
            try {
                document.dispatchEvent(new CustomEvent('popmundo-utils:changelog-pending'));
                window.dispatchEvent(new CustomEvent('popmundo-utils:changelog-pending'));
            } catch (_) {}
        }
    } catch (_) {}

    const idiomaHostInicial = host.__pmUtilsCurrentIdioma;
    if (idiomaHostInicial === 'pt' || idiomaHostInicial === 'en') {
        salvarIdiomaUtils(idiomaHostInicial);
    }

    const modulosExtras = [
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
        criarModuloCharSkate(),
        criarModuloManutencaoCompanhia(),
        criarModuloCiaConvitesBandas()
    ];

    modulosExtras.forEach(mod => {
        if (mod && typeof mod === 'object') {
            mod.fromComplementos = true;
        }
    });

    const idsRegistradosDireto = new Set();

    function aplicarIdiomaNosModulos(idioma) {
        if (idioma !== 'pt' && idioma !== 'en') return;
        salvarIdiomaUtils(idioma);
        modulosExtras.forEach(mod => {
            if (mod && typeof mod.setIdioma === 'function') {
                try {
                    mod.setIdioma(idioma);
                } catch (_) {}
            }
        });
    }

    function aplicarTemaNosModulos(tema) {
        if (!tema || typeof tema !== 'object') return;
        modulosExtras.forEach(mod => {
            if (mod && typeof mod.setTema === 'function') {
                try {
                    mod.setTema(tema);
                } catch (_) {}
            }
        });
    }

    function registrarTodosNoHost() {
        const idiomaAtual = host.__pmUtilsCurrentIdioma;
        if (idiomaAtual === 'pt' || idiomaAtual === 'en') {
            salvarIdiomaUtils(idiomaAtual);
        }

        if (typeof host.__popmundoUtilsRegisterModule === 'function') {
            modulosExtras.forEach(mod => {
                if (!mod || !mod.id || idsRegistradosDireto.has(mod.id)) return;
                idsRegistradosDireto.add(mod.id);
                try {
                    host.__popmundoUtilsRegisterModule(mod);
                } catch (e) {
                    console.error(`[Popmundo Utils - Complementos] Erro ao registrar "${mod.id}":`, e);
                }
            });
            return;
        }

        host.__pmUtilsPendingModules = Array.isArray(host.__pmUtilsPendingModules)
            ? host.__pmUtilsPendingModules
            : [];

        modulosExtras.forEach(mod => {
            if (!mod || !mod.id) return;
            if (!host.__pmUtilsPendingModules.some(m => m && m.id === mod.id)) {
                host.__pmUtilsPendingModules.push(mod);
            }
            try {
                document.dispatchEvent(new CustomEvent('popmundo-utils:register-module', { detail: mod }));
            } catch (_) {}
        });
    }

    const onHostReady = () => registrarTodosNoHost();

    const modColetor = modulosExtras.find(m => m && m.id === 'char-coletor-autografos');
    const modBlog = modulosExtras.find(m => m && m.id === 'char-controle-blog');
    const modInteracao = modulosExtras.find(m => m && m.id === 'char-interacao');
    if (modInteracao && typeof modInteracao.inicializarPassivoNotificacoes === 'function') {
        modInteracao.inicializarPassivoNotificacoes();
    }
    const modPichador = modulosExtras.find(m => m && m.id === 'char-pichador');
    const modUsoItens = modulosExtras.find(m => m && m.id === 'char-uso-itens');
    const modCiaConvites = modulosExtras.find(m => m && m.id === 'cia-convites-bandas');

    registrarProvedorBackup('complementos', {
        exportData() {
            return {
                charColetorAutografos: modColetor?.exportBackup ? modColetor.exportBackup() : null,
                charControleBlog: modBlog?.exportBackup ? modBlog.exportBackup() : null,
                charInteracao: modInteracao?.exportBackup ? modInteracao.exportBackup() : null,
                charPichador: modPichador?.exportBackup ? modPichador.exportBackup() : null,
                charUsoItens: modUsoItens?.exportBackup ? modUsoItens.exportBackup() : null,
                ciaConvitesBandas: modCiaConvites?.exportBackup ? modCiaConvites.exportBackup() : null
            };
        },
        importData(payload) {
            if (!payload || typeof payload !== 'object') return;
            if (payload.charColetorAutografos && modColetor?.importBackup) {
                modColetor.importBackup(payload.charColetorAutografos);
            }
            if (payload.charControleBlog && modBlog?.importBackup) {
                modBlog.importBackup(payload.charControleBlog);
            }
            if (payload.charInteracao && modInteracao?.importBackup) {
                modInteracao.importBackup(payload.charInteracao);
            }
            if (payload.charPichador && modPichador?.importBackup) {
                modPichador.importBackup(payload.charPichador);
            }
            if (payload.charUsoItens && modUsoItens?.importBackup) {
                modUsoItens.importBackup(payload.charUsoItens);
            }
            if (payload.ciaConvitesBandas && modCiaConvites?.importBackup) {
                modCiaConvites.importBackup(payload.ciaConvitesBandas);
            }
        }
    });
    const onLangChange = (ev) => {
        const novo = (ev && ev.detail) || host.__pmUtilsCurrentIdioma;
        if (novo === 'pt' || novo === 'en') {
            aplicarIdiomaNosModulos(novo);
        }
    };
    const onThemeChange = (ev) => {
        const tema = (ev && ev.detail) || host.__pmUtilsCurrentTema;
        if (tema && typeof tema === 'object') {
            aplicarTemaNosModulos(tema);
        }
    };

    document.addEventListener('popmundo-utils:host-ready', onHostReady);
    document.addEventListener('popmundo-utils:lang-change', onLangChange);
    document.addEventListener('popmundo-utils:theme-change', onThemeChange);
    window.addEventListener('popmundo-utils:host-ready', onHostReady);
    window.addEventListener('popmundo-utils:lang-change', onLangChange);
    window.addEventListener('popmundo-utils:theme-change', onThemeChange);

    registrarTodosNoHost();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', inicializarComplementos);
} else {
    inicializarComplementos();
}
