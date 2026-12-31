export const STORAGE_KEY_VISUAL_JOGO = 'pm_utils_visual_jogo_v1';
export const STORAGE_KEY_VISUAL_MODULOS = 'pm_utils_visual_modulos_v1';
export const STORAGE_KEY_IDIOMA_UTILS = 'pm_utils_idioma_v1';

export const MODULOS_VISUAL_ADAPTADO = [
    { key: 'resumo-personagem', labelPt: 'Resumo do Personagem', labelEn: 'Character Overview' },
    { key: 'diario-organizador', labelPt: 'Diário do Personagem', labelEn: 'Character Diary' },
    { key: 'corpo-saude', labelPt: 'Corpo, Saúde & Humor', labelEn: 'Body, Health & Mood' },
    { key: 'historico-diversos', labelPt: 'Histórico & Diversos', labelEn: 'History & Misc' },
    { key: 'familia-arvore', labelPt: 'Família', labelEn: 'Family' },
    { key: 'roupas-tatuagens', labelPt: 'Roupas, Tatuagens & Itens', labelEn: 'Clothing, Tattoos & Items' },
    { key: 'tempo-atividade', labelPt: 'Tempo de Atividade', labelEn: 'Activity Time' },
    { key: 'economia', labelPt: 'Economia & Finanças', labelEn: 'Economy & Finance' },
    { key: 'painel-artista', labelPt: 'Painel do Artista & Turnê', labelEn: 'Artist & Tour Panel' },
    { key: 'the-insider', labelPt: 'The Insider', labelEn: 'The Insider' },
    { key: 'local-info', labelPt: 'Local Info & Condições', labelEn: 'Location Info & Conditions' },
    { key: 'companhia-lista', labelPt: 'Lista de Companhias', labelEn: 'Company List' },
    { key: 'moradia-acessos', labelPt: 'Moradia & Acessos', labelEn: 'Home & Accesses' },
    { key: 'acoes-companhia', labelPt: 'Ações de Companhia', labelEn: 'Company Actions' },
    { key: 'veiculos', labelPt: 'Veículos', labelEn: 'Vehicles' }
];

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

/**
 * Lê o mapa de chaves individuais de Visual Adaptado por módulo (true = ativo).
 */
export function lerMapaVisualModulos() {
    const resultado = {};
    const valido = {};
    const aplicarObj = (obj) => {
        if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return;
        for (const [k, v] of Object.entries(obj)) {
            if (typeof v === 'boolean') valido[k] = v;
        }
    };

    if (typeof GM_getValue === 'function') {
        try {
            const rawGm = GM_getValue(STORAGE_KEY_VISUAL_MODULOS, null);
            aplicarObj(typeof rawGm === 'string' ? JSON.parse(rawGm) : rawGm);
        } catch (_) { /* ignore */ }
    }

    if (Object.keys(valido).length === 0) {
        try {
            const rawLocal = localStorage.getItem(STORAGE_KEY_VISUAL_MODULOS);
            if (rawLocal) aplicarObj(JSON.parse(rawLocal));
        } catch (_) { /* ignore */ }
    }

    MODULOS_VISUAL_ADAPTADO.forEach(m => {
        resultado[m.key] = valido[m.key] !== false;
    });
    for (const [k, v] of Object.entries(valido)) {
        if (!(k in resultado)) resultado[k] = v !== false;
    }
    return resultado;
}

export function salvarMapaVisualModulos(mapa) {
    const normalizado = {};
    if (mapa && typeof mapa === 'object') {
        for (const [k, v] of Object.entries(mapa)) {
            normalizado[String(k)] = v !== false;
        }
    }
    if (typeof GM_setValue === 'function') {
        try {
            GM_setValue(STORAGE_KEY_VISUAL_MODULOS, normalizado);
        } catch (_) { /* ignore */ }
    }
    try {
        localStorage.setItem(STORAGE_KEY_VISUAL_MODULOS, JSON.stringify(normalizado));
    } catch (_) { /* ignore */ }
    return normalizado;
}

export function lerModoVisualModulo(chaveModulo) {
    if (lerModoVisualJogo() !== 'adaptada') return 'original';
    if (!chaveModulo) return 'adaptada';
    const mapa = lerMapaVisualModulos();
    return mapa[chaveModulo] === false ? 'original' : 'adaptada';
}

export function salvarModoVisualModulo(chaveModulo, ativo) {
    const mapa = lerMapaVisualModulos();
    if (chaveModulo) {
        mapa[String(chaveModulo)] = Boolean(ativo);
    }
    return salvarMapaVisualModulos(mapa);
}

export function ehVisualAdaptadoModulo(chaveModulo) {
    return lerModoVisualModulo(chaveModulo) === 'adaptada';
}
