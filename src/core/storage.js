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
