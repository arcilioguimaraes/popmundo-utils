import { lerMapaVisualModulos, salvarMapaVisualModulos } from './storage.js';

const STAGING_PREFIX = '__pm_utils_pending_backup_v1:';

export function obterHostBackup() {
    if (typeof unsafeWindow !== 'undefined' && unsafeWindow) return unsafeWindow;
    return window;
}

export function lerStagedBackup(providerId) {
    try {
        const raw = localStorage.getItem(`${STAGING_PREFIX}${providerId}`);
        if (!raw) return null;
        return JSON.parse(raw);
    } catch (_) {
        return null;
    }
}

export function salvarStagedBackup(providerId, payload) {
    try {
        if (!payload || typeof payload !== 'object') return;
        localStorage.setItem(`${STAGING_PREFIX}${providerId}`, JSON.stringify(payload));
    } catch (_) {}
}

export function limparStagedBackup(providerId) {
    try {
        localStorage.removeItem(`${STAGING_PREFIX}${providerId}`);
    } catch (_) {}
}

export function registrarProvedorBackup(providerId, provider) {
    const host = obterHostBackup();
    host.__pmUtilsBackupProviders = host.__pmUtilsBackupProviders || {};
    host.__pmUtilsBackupProviders[providerId] = provider;

    const pendente = lerStagedBackup(providerId);
    if (pendente && provider && typeof provider.importData === 'function') {
        try {
            provider.importData(pendente);
            limparStagedBackup(providerId);
        } catch (e) {
            console.error(`[Popmundo Utils] Erro ao aplicar backup pendente "${providerId}":`, e);
        }
    }
}

function coletarFallbackLocalStorageComplementos() {
    const comp = {};
    try {
        const blkRaw = localStorage.getItem('chars-block-itens');
        if (blkRaw) {
            const parsed = JSON.parse(blkRaw);
            if (Array.isArray(parsed)) {
                comp.charColetorAutografos = { blockedChars: parsed.map(String) };
            }
        }
    } catch (_) {}

    try {
        const cdRaw = localStorage.getItem('popmundo_interacao_cooldown_ms_v1');
        const priorities = {};
        const resumosPorChar = {};
        for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (!k) continue;
            if (/^(.+)-interact-(\d+)$/.test(k)) {
                priorities[k] = localStorage.getItem(k);
            } else if (k.startsWith('popmundo_interacao_resumo_relacoes_v1_')) {
                const cid = k.slice('popmundo_interacao_resumo_relacoes_v1_'.length);
                try {
                    const obj = JSON.parse(localStorage.getItem(k));
                    if (obj && typeof obj === 'object') resumosPorChar[cid] = obj;
                } catch (_) {}
            }
        }
        if (cdRaw || Object.keys(priorities).length || Object.keys(resumosPorChar).length) {
            comp.charInteracao = {
                cooldownMs: cdRaw ? Number(cdRaw) : 2000,
                resumosPorChar,
                priorities
            };
        }
    } catch (_) {}

    return comp;
}

export function gerarBackupGlobal({ lerVisual, lerIdioma, lerTema }) {
    const host = obterHostBackup();
    const providers = host.__pmUtilsBackupProviders || {};

    const exportSafe = (id, stagedFallback = null) => {
        const prov = providers[id];
        if (prov && typeof prov.exportData === 'function') {
            try {
                return prov.exportData();
            } catch (e) {
                console.error(`[Popmundo Utils] Erro ao exportar "${id}":`, e);
            }
        }
        return stagedFallback || lerStagedBackup(id) || null;
    };

    const tema = typeof lerTema === 'function' ? lerTema() : null;
    const compData = exportSafe('complementos') || coletarFallbackLocalStorageComplementos();
    const bauData = exportSafe('char-caca-bau');
    const bauTotalData = exportSafe('char-caca-bau-total');
    const guiasData = exportSafe('guias') || (() => {
        try {
            let parsed = null;
            if (typeof GM_getValue === 'function') {
                const gmVal = GM_getValue('ppm_tg_quests_chars_progress_v1', null);
                if (typeof gmVal === 'string' && gmVal.trim()) parsed = JSON.parse(gmVal);
                else if (gmVal && typeof gmVal === 'object') parsed = gmVal;
            }
            if (!parsed) {
                const raw = localStorage.getItem('ppm_tg_quests_chars_progress_v1');
                parsed = raw ? JSON.parse(raw) : null;
            }
            if (!parsed || typeof parsed !== 'object') return null;
            return {
                chars: Array.isArray(parsed.chars) ? parsed.chars : [],
                activeCharId: typeof parsed.activeCharId === 'string' ? parsed.activeCharId : '',
                progress: parsed.progress && typeof parsed.progress === 'object' ? parsed.progress : {},
                achievements: parsed.achievements && typeof parsed.achievements === 'object' ? parsed.achievements : {}
            };
        } catch (_) {
            return null;
        }
    })();

    const payload = {
        app: 'popmundo-utils',
        backupVersion: 1,
        exportedAt: new Date().toISOString(),
        data: {
            popmundoUtils: {
                visual: typeof lerVisual === 'function' ? lerVisual() : 'original',
                visualModulos: lerMapaVisualModulos(),
                idioma: typeof lerIdioma === 'function' ? lerIdioma() : 'pt',
                tema: tema
                    ? {
                        id: tema.id,
                        bg: tema.bg,
                        surface: tema.surface,
                        headerBg: tema.headerBg,
                        accent: tema.accent,
                        text: tema.text,
                        primaryBtn: tema.primaryBtn
                    }
                    : null
            },
            guias: guiasData,
            monitorConfig: (() => {
                const prov = providers['monitor-config'];
                if (prov && typeof prov.exportData === 'function') {
                    try { return prov.exportData(); } catch (_) {}
                }
                return null;
            })(),
            spotifyPlayer: exportSafe('spotify-player'),
            youtubePlayer: exportSafe('youtube-player'),
            cacaBau: bauData,
            cacaBauTotal: bauTotalData,
            complementos: compData
        }
    };

    return payload;
}

export function restaurarBackupGlobal(jsonObj, { aplicarVisual, aplicarIdioma, aplicarTema }) {
    if (!jsonObj || typeof jsonObj !== 'object' || jsonObj.app !== 'popmundo-utils' || !jsonObj.data || typeof jsonObj.data !== 'object') {
        throw new Error('INVALID_BACKUP_FORMAT');
    }

    const { data } = jsonObj;
    const host = obterHostBackup();
    const providers = host.__pmUtilsBackupProviders || {};
    const restaurados = [];
    const pendentes = [];

    if (data.popmundoUtils && typeof data.popmundoUtils === 'object') {
        const core = data.popmundoUtils;
        if (core.visualModulos && typeof core.visualModulos === 'object') {
            salvarMapaVisualModulos(core.visualModulos);
        }
        if (core.visual === 'original' || core.visual === 'adaptada') {
            if (typeof aplicarVisual === 'function') aplicarVisual(core.visual);
        }
        if (core.idioma === 'pt' || core.idioma === 'en') {
            if (typeof aplicarIdioma === 'function') aplicarIdioma(core.idioma);
        }
        if (core.tema && typeof core.tema === 'object') {
            if (typeof aplicarTema === 'function') aplicarTema(core.tema);
        }
        restaurados.push('popmundoUtils');
    }

    const aplicarOuEstagiar = (providerId, slice, label) => {
        if (!slice || typeof slice !== 'object') return;
        const prov = providers[providerId];
        if (prov && typeof prov.importData === 'function') {
            prov.importData(slice);
            limparStagedBackup(providerId);
            restaurados.push(label);
        } else {
            salvarStagedBackup(providerId, slice);
            pendentes.push(label);
        }
    };

    aplicarOuEstagiar('guias', data.guias, 'guias');
    aplicarOuEstagiar('monitor-config', data.monitorConfig, 'monitorConfig');
    aplicarOuEstagiar('spotify-player', data.spotifyPlayer, 'spotifyPlayer');
    aplicarOuEstagiar('youtube-player', data.youtubePlayer, 'youtubePlayer');
    aplicarOuEstagiar('complementos', data.complementos, 'complementos');
    aplicarOuEstagiar('char-caca-bau', data.cacaBau, 'cacaBau');
    aplicarOuEstagiar('char-caca-bau-total', data.cacaBauTotal, 'cacaBauTotal');

    // Espelho direto em localStorage para casos em que Complementos ainda não estava carregado
    if (data.complementos && typeof data.complementos === 'object') {
        const aut = data.complementos.charColetorAutografos;
        if (aut && Array.isArray(aut.blockedChars)) {
            try {
                localStorage.setItem('chars-block-itens', JSON.stringify(aut.blockedChars));
            } catch (_) {}
        }
    }

    return { restaurados, pendentes };
}
