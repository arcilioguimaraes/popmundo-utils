export const STORAGE_KEY_VISUAL_JOGO = 'pm_utils_visual_jogo_v1';
export const STORAGE_KEY_IDIOMA_UTILS = 'pm_utils_idioma_v1';

export function lerStorage(chave, padrao) {
    try {
        if (typeof GM_getValue === 'function') {
            return GM_getValue(chave, padrao);
        }
        const raw = localStorage.getItem(chave);
        return raw !== null ? JSON.parse(raw) : padrao;
    } catch (e) {
        return padrao;
    }
}

export function salvarStorage(chave, valor) {
    try {
        if (typeof GM_setValue === 'function') {
            GM_setValue(chave, valor);
        } else {
            localStorage.setItem(chave, JSON.stringify(valor));
        }
    } catch (e) {
        // Ignora erro de armazenamento
    }
}

export function lerModoVisualJogo() {
    let salvoGm = null;
    if (typeof GM_getValue === 'function') {
        try {
            const val = GM_getValue(STORAGE_KEY_VISUAL_JOGO, null);
            if (val === 'adaptada' || val === 'original') {
                salvoGm = val;
            }
        } catch (_) { /* ignore */ }
    }

    if (salvoGm) {
        try {
            if (localStorage.getItem(STORAGE_KEY_VISUAL_JOGO) !== salvoGm) {
                localStorage.setItem(STORAGE_KEY_VISUAL_JOGO, salvoGm);
            }
        } catch (_) { /* ignore */ }
        return salvoGm;
    }

    let salvoLocal = null;
    try {
        const local = localStorage.getItem(STORAGE_KEY_VISUAL_JOGO);
        if (local === 'adaptada' || local === 'original') {
            salvoLocal = local;
        }
    } catch (_) { /* ignore */ }

    if (salvoLocal) {
        if (typeof GM_setValue === 'function') {
            try {
                GM_setValue(STORAGE_KEY_VISUAL_JOGO, salvoLocal);
            } catch (_) { /* ignore */ }
        }
        return salvoLocal;
    }

    return 'original';
}

export function salvarModoVisualJogo(novoModo) {
    const modo = novoModo === 'adaptada' ? 'adaptada' : 'original';
    if (typeof GM_setValue === 'function') {
        try {
            GM_setValue(STORAGE_KEY_VISUAL_JOGO, modo);
        } catch (_) { /* ignore */ }
    }
    try {
        localStorage.setItem(STORAGE_KEY_VISUAL_JOGO, modo);
    } catch (_) { /* ignore */ }
    return modo;
}

export function lerIdiomaUtils() {
    let salvoGm = null;
    if (typeof GM_getValue === 'function') {
        try {
            const val = GM_getValue(STORAGE_KEY_IDIOMA_UTILS, null);
            if (val === 'pt' || val === 'en') {
                salvoGm = val;
            }
        } catch (_) { /* ignore */ }
    }

    if (salvoGm) {
        try {
            if (localStorage.getItem(STORAGE_KEY_IDIOMA_UTILS) !== salvoGm) {
                localStorage.setItem(STORAGE_KEY_IDIOMA_UTILS, salvoGm);
            }
        } catch (_) { /* ignore */ }
        return salvoGm;
    }

    let salvoLocal = null;
    try {
        const local = localStorage.getItem(STORAGE_KEY_IDIOMA_UTILS);
        if (local === 'pt' || local === 'en') {
            salvoLocal = local;
        }
    } catch (_) { /* ignore */ }

    if (salvoLocal) {
        if (typeof GM_setValue === 'function') {
            try {
                GM_setValue(STORAGE_KEY_IDIOMA_UTILS, salvoLocal);
            } catch (_) { /* ignore */ }
        }
        return salvoLocal;
    }

    return 'pt';
}

export function salvarIdiomaUtils(novoIdioma) {
    const idioma = novoIdioma === 'en' ? 'en' : 'pt';
    if (typeof GM_setValue === 'function') {
        try {
            GM_setValue(STORAGE_KEY_IDIOMA_UTILS, idioma);
        } catch (_) { /* ignore */ }
    }
    try {
        localStorage.setItem(STORAGE_KEY_IDIOMA_UTILS, idioma);
    } catch (_) { /* ignore */ }
    return idioma;
}
