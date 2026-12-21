import { lerIdiomaUtils, salvarIdiomaUtils } from './storage.js';

export { lerIdiomaUtils, salvarIdiomaUtils };

export function obterIdiomaUtils() {
    return lerIdiomaUtils() === 'en' ? 'en' : 'pt';
}

export function ehIngles() {
    return obterIdiomaUtils() === 'en';
}

export function localeUtils() {
    return ehIngles() ? 'en-GB' : 'pt-BR';
}

export function tUtils(textoPt, textoEn) {
    return ehIngles() ? textoEn : textoPt;
}

export function fmtUtils(textoPt, textoEn, variaveis = {}) {
    let base = tUtils(textoPt, textoEn);
    if (!variaveis || typeof variaveis !== 'object') return base;
    for (const [chave, valor] of Object.entries(variaveis)) {
        base = String(base).replaceAll(`{${chave}}`, String(valor ?? ''));
    }
    return base;
}
