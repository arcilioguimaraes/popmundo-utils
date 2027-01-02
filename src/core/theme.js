import { lerStorage, salvarStorage } from './storage.js';
import { tUtils } from './i18n.js';

export const STORAGE_KEY_TEMA_UTILS = 'pm_utils_tema_v1';
export const STYLE_TEMA_OVERRIDE_ID = 'popmundo-utils-theme-override-style';

export const TEMAS_PREDEFINIDOS = [
    {
        id: 'padrao',
        nomePt: 'Padrão',
        nomeEn: 'Default',
        bg: '#181b22',
        surface: '#232732',
        accent: '#3b82f6',
        text: '#ffffff',
        primaryBtn: '#2563eb'
    },
    {
        id: 'oled',
        nomePt: 'Preto OLED',
        nomeEn: 'OLED Black',
        bg: '#0b0d12',
        surface: '#141821',
        accent: '#60a5fa',
        text: '#f8fafc',
        primaryBtn: '#2563eb'
    },
    {
        id: 'azul-noturno',
        nomePt: 'Azul Noturno',
        nomeEn: 'Midnight Blue',
        bg: '#0f172a',
        surface: '#1e293b',
        accent: '#38bdf8',
        text: '#f8fafc',
        primaryBtn: '#0284c7'
    },
    {
        id: 'roxo',
        nomePt: 'Roxo Noturno',
        nomeEn: 'Night Purple',
        bg: '#18122b',
        surface: '#261e40',
        accent: '#a855f7',
        text: '#f8fafc',
        primaryBtn: '#7c3aed'
    },
    {
        id: 'rosa-pastel',
        nomePt: 'Rosa Pastel',
        nomeEn: 'Pastel Rose',
        bg: '#fdf2f8',
        surface: '#fce7f3',
        accent: '#db2777',
        text: '#4a1533',
        primaryBtn: '#db2777'
    },
    {
        id: 'rosa-bebe',
        nomePt: 'Rosa Bebê',
        nomeEn: 'Baby Pink',
        bg: '#fbd5e5',
        surface: '#f7bad4',
        accent: '#db2777',
        text: '#4a1230',
        primaryBtn: '#db2777'
    },
    {
        id: 'verde',
        nomePt: 'Verde Floresta',
        nomeEn: 'Forest Green',
        bg: '#0f1f1a',
        surface: '#172e26',
        accent: '#10b981',
        text: '#f8fafc',
        primaryBtn: '#059669'
    },
    {
        id: 'ambar',
        nomePt: 'Âmbar',
        nomeEn: 'Amber',
        bg: '#181a1f',
        surface: '#23262e',
        accent: '#f59e0b',
        text: '#f8fafc',
        primaryBtn: '#d97706'
    },
    {
        id: 'claro',
        nomePt: 'Claro',
        nomeEn: 'Light',
        bg: '#f1f5f9',
        surface: '#e2e8f0',
        accent: '#2563eb',
        text: '#0f172a',
        primaryBtn: '#2563eb'
    },
    {
        id: 'popmundo',
        nomePt: 'Popmundo',
        nomeEn: 'Popmundo',
        bg: '#e4e8eb',
        surface: '#dce3e7',
        headerBg: '#7a919c',
        headerText: '#ffffff',
        accent: '#1866b4',
        text: '#1f2933',
        primaryBtn: '#727272'
    }
];

const ESCOPOS_TEMA = [
    '#popmundo-utils-janela-principal',
    '#popmundo-utils-modal-config',
    '#popmundo-utils-modal-changelog',
    '#popmundo-utils-modal-creditos',
    '[data-pm-utils-window="1"]',
    '#ppm-utils-tg-quests-top',
    '#char-assistente-viagem-painel',
    '#pm-char-casamentos-root',
    '#char-coletor-autografos-painel',
    '#char-interacao-status-painel',
    '#char-itens-trade-painel',
    '#pm-char-pichador-root',
    '#jmap-hud',
    '#jmap-mini',
    '#jmap-maps-modal',
    '#jmap-editor-modal',
    '#pm-unified-invites-panel-v3',
    '#pmui-queue-control-dock',
    '#pm-char-cacador-root',
    '#pm-char-cacador-modal'
];

let temaAtivoObserverRef = null;
let temaObserverDom = null;
let ignorandoMutacoesTema = false;
let agendandoAdaptacaoTema = false;

function normalizarHex(cor, fallback) {
    const str = String(cor || '').trim();
    if (/^#[0-9a-fA-F]{6}$/.test(str)) return str.toLowerCase();
    if (/^#[0-9a-fA-F]{3}$/.test(str)) {
        const [, r, g, b] = /^#([0-9a-fA-F])([0-9a-fA-F])([0-9a-fA-F])$/.exec(str);
        return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
    }
    return fallback;
}

function hexParaRgb(hex) {
    const limpo = normalizarHex(hex, '#181b22').slice(1);
    return {
        r: parseInt(limpo.slice(0, 2), 16),
        g: parseInt(limpo.slice(2, 4), 16),
        b: parseInt(limpo.slice(4, 6), 16)
    };
}

function rgbParaHex(r, g, b) {
    const clamp = (n) => Math.max(0, Math.min(255, Math.round(n)));
    return `#${[clamp(r), clamp(g), clamp(b)].map(v => v.toString(16).padStart(2, '0')).join('')}`;
}

function parseCssCor(str) {
    const s = String(str || '').trim().toLowerCase();
    if (!s || s === 'transparent' || s === 'inherit' || s === 'initial' || s === 'none') return null;
    if (/^#[0-9a-f]{3}$|^#[0-9a-f]{6}$/.test(s)) {
        const rgb = hexParaRgb(s);
        return { ...rgb, a: 1, hex: normalizarHex(s, '#000000') };
    }
    const m = /^rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i.exec(s);
    if (!m) return null;
    let a = 1;
    if (m[4] !== undefined) {
        a = m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
        if (!Number.isFinite(a)) a = 1;
    }
    const r = Math.max(0, Math.min(255, Math.round(parseFloat(m[1]))));
    const g = Math.max(0, Math.min(255, Math.round(parseFloat(m[2]))));
    const b = Math.max(0, Math.min(255, Math.round(parseFloat(m[3]))));
    return { r, g, b, a, hex: rgbParaHex(r, g, b) };
}

function parseCssGradiente(str) {
    const s = String(str || '').trim();
    if (!s || !/gradient\(/i.test(s)) return null;
    const matchCor = s.match(/#[0-9a-fA-F]{3,6}|rgba?\([^)]+\)/);
    return matchCor ? parseCssCor(matchCor[0]) : null;
}

function parseCssOrGrad(bgColorStr, bgStr) {
    return parseCssCor(bgColorStr) || parseCssGradiente(bgStr);
}

function misturarHex(hexA, hexB, pesoB) {
    const a = hexParaRgb(hexA);
    const b = hexParaRgb(hexB);
    return rgbParaHex(
        a.r * (1 - pesoB) + b.r * pesoB,
        a.g * (1 - pesoB) + b.g * pesoB,
        a.b * (1 - pesoB) + b.b * pesoB
    );
}

function luminanciaRgb(r, g, b) {
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

function luminancia(hex) {
    const { r, g, b } = hexParaRgb(hex);
    return luminanciaRgb(r, g, b);
}

function escurecerMantendoMatiz(rgbObj, maxLum = 0.28) {
    let { r, g, b } = rgbObj;
    const min = Math.min(r, g, b);
    const max = Math.max(r, g, b);
    if (max > min) {
        // Realça saturação antes de reduzir brilho para evitar tons lavados em fundo claro
        const scale = 230 / max;
        r = Math.max(0, Math.min(255, Math.round((r - min * 0.45) * scale)));
        g = Math.max(0, Math.min(255, Math.round((g - min * 0.45) * scale)));
        b = Math.max(0, Math.min(255, Math.round((b - min * 0.45) * scale)));
    }
    let i = 0;
    while (luminanciaRgb(r, g, b) > maxLum && i < 10) {
        r = Math.floor(r * 0.78);
        g = Math.floor(g * 0.78);
        b = Math.floor(b * 0.78);
        i += 1;
    }
    return rgbParaHex(r, g, b);
}

function avivarBalaoParaFundoClaro(rgbObj) {
    const min = Math.min(rgbObj.r, rgbObj.g, rgbObj.b);
    const max = Math.max(rgbObj.r, rgbObj.g, rgbObj.b);
    if (max <= min) return '#ffffff';
    // Extrai o matiz puro e mistura com branco (80%) para um pastel limpo e vivo, sem aspecto barrento
    const nr = ((rgbObj.r - min) / (max - min)) * 255;
    const ng = ((rgbObj.g - min) / (max - min)) * 255;
    const nb = ((rgbObj.b - min) / (max - min)) * 255;
    return rgbParaHex(
        255 * 0.78 + nr * 0.22,
        255 * 0.78 + ng * 0.22,
        255 * 0.78 + nb * 0.22
    );
}

export function obterTemaPadrao() {
    return expandirTema(TEMAS_PREDEFINIDOS[0]);
}

export function expandirTema(base) {
    const def = TEMAS_PREDEFINIDOS[0];
    const src = base && typeof base === 'object' ? base : def;
    const bg = normalizarHex(src.bg, def.bg);
    const surface = normalizarHex(src.surface, def.surface);
    const accent = normalizarHex(src.accent, def.accent);
    const text = normalizarHex(src.text, def.text);
    const primaryBtn = normalizarHex(src.primaryBtn, src.bg === def.bg && !src.primaryBtn ? def.primaryBtn : accent);
    const hasExplicitHeader = Boolean(src.headerBg);
    const explicitHeaderBg = hasExplicitHeader ? normalizarHex(src.headerBg, surface) : null;
    const isLight = luminancia(bg) > 0.55;
    const { r: ar, g: ag, b: ab } = hexParaRgb(accent);

    const preset = TEMAS_PREDEFINIDOS.find(p =>
        p.bg === bg &&
        p.surface === surface &&
        p.accent === accent &&
        p.text === text &&
        p.primaryBtn === primaryBtn &&
        (!explicitHeaderBg || (p.headerBg || p.surface) === explicitHeaderBg)
    );
    const id = preset ? preset.id : (src.id === 'padrao' && bg === def.bg && surface === def.surface && accent === def.accent && text === def.text && !src.primaryBtn && (!explicitHeaderBg || explicitHeaderBg === def.surface) ? 'padrao' : 'custom');

    const headerBg = explicitHeaderBg || (preset && preset.headerBg ? preset.headerBg : surface);
    const headerIsDark = luminancia(headerBg) < 0.58;
    const headerText = (preset && preset.headerText && (preset.headerBg || preset.surface) === headerBg)
        ? preset.headerText
        : (headerIsDark ? '#ffffff' : text);
    const headerMuted = headerIsDark ? 'rgba(255,255,255,0.82)' : null;

    const card = id === 'padrao'
        ? '#1e2330'
        : (isLight ? misturarHex('#ffffff', surface, 0.16) : misturarHex(bg, surface, 0.58));
    const inputBg = id === 'padrao'
        ? '#131720'
        : (isLight ? '#ffffff' : misturarHex(bg, '#000000', 0.24));
    const border = id === 'padrao'
        ? '#3c4459'
        : misturarHex(surface, isLight ? '#475569' : '#94a3b8', isLight ? 0.38 : 0.28);
    const cardBorder = id === 'padrao'
        ? '#2f364a'
        : misturarHex(card, border, isLight ? 0.72 : 0.65);
    const muted = id === 'padrao'
        ? '#9ca3af'
        : misturarHex(text, bg, isLight ? 0.28 : 0.40);
    const accentText = luminancia(accent) > 0.62 ? '#111827' : '#ffffff';
    const primaryBtnText = luminancia(primaryBtn) > 0.62 ? '#111827' : '#ffffff';
    const accentSoft = `rgba(${ar}, ${ag}, ${ab}, ${isLight ? 0.14 : 0.2})`;

    return {
        id,
        isPadrao: id === 'padrao',
        isLight,
        bg,
        surface,
        headerBg,
        headerText,
        headerMuted: headerMuted || muted,
        headerIsDark,
        card,
        inputBg,
        border,
        cardBorder,
        accent,
        accentSoft,
        accentText,
        primaryBtn,
        primaryBtnText,
        text,
        muted
    };
}

export function lerTemaUtils() {
    const salvo = lerStorage(STORAGE_KEY_TEMA_UTILS, null);
    if (!salvo || typeof salvo !== 'object') {
        return obterTemaPadrao();
    }
    return expandirTema(salvo);
}

export function salvarTemaUtils(novoTema) {
    const completo = expandirTema(novoTema);
    salvarStorage(STORAGE_KEY_TEMA_UTILS, {
        id: completo.id,
        bg: completo.bg,
        surface: completo.surface,
        headerBg: completo.headerBg,
        accent: completo.accent,
        text: completo.text,
        primaryBtn: completo.primaryBtn
    });
    return completo;
}

export function nomeTema(preset) {
    return tUtils(preset.nomePt, preset.nomeEn);
}

function restaurarInlineTema(raiz) {
    if (!raiz || typeof raiz.querySelectorAll !== 'function') return;
    const alvos = [raiz, ...raiz.querySelectorAll('[data-pm-t-orig="1"]')];
    ignorandoMutacoesTema = true;
    try {
        for (const el of alvos) {
            if (!el || !el.dataset || el.dataset.pmTOrig !== '1') continue;
            if ('pmOrigC' in el.dataset) el.style.color = el.dataset.pmOrigC;
            if ('pmOrigB' in el.dataset) el.style.backgroundColor = el.dataset.pmOrigB;
            if ('pmOrigBr' in el.dataset) el.style.borderColor = el.dataset.pmOrigBr;
            delete el.dataset.pmTOrig;
            delete el.dataset.pmOrigC;
            delete el.dataset.pmOrigB;
            delete el.dataset.pmOrigBr;
            delete el.dataset.pmAppliedC;
            delete el.dataset.pmAppliedB;
            delete el.dataset.pmAppliedBr;
        }
        if (temaObserverDom && typeof temaObserverDom.takeRecords === 'function') {
            temaObserverDom.takeRecords();
        }
    } finally {
        ignorandoMutacoesTema = false;
    }
}

function obterLuminanciaFundoEfetivo(el, raizEscopo, tema) {
    let cur = el;
    let factorOverlay = null;
    while (cur && cur.nodeType === 1) {
        if (cur === raizEscopo) break;
        if (cur.classList?.contains('pmw-shell-hdr') || cur.classList?.contains('pmh-header') || (cur.parentElement === raizEscopo && raizEscopo.firstElementChild === cur)) {
            const lumSurf = luminancia(tema.headerBg || tema.surface);
            return factorOverlay ? (lumSurf * (1 - factorOverlay.a) + factorOverlay.lum * factorOverlay.a) : lumSurf;
        }
        const parsed = cur.style ? parseCssOrGrad(cur.style.backgroundColor, cur.style.background) : null;
        if (parsed) {
            if (parsed.a >= 0.72) {
                const lumBase = luminanciaRgb(parsed.r, parsed.g, parsed.b);
                if (!factorOverlay) return lumBase;
                return lumBase * (1 - factorOverlay.a) + factorOverlay.lum * factorOverlay.a;
            }
            if (parsed.a > 0.08 && !factorOverlay) {
                factorOverlay = { lum: luminanciaRgb(parsed.r, parsed.g, parsed.b), a: parsed.a };
            }
        }
        cur = cur.parentElement;
    }
    const base = luminancia(tema.bg);
    if (factorOverlay) {
        return base * (1 - factorOverlay.a) + factorOverlay.lum * factorOverlay.a;
    }
    return base;
}

function adaptarElementoInline(el, raizEscopo, tema) {
    if (!el || el.nodeType !== 1 || !el.style || !el.dataset) return;
    if (el.dataset.pmThemeSwatch === '1') return;
    if (el.tagName === 'INPUT' && el.type === 'color') return;
    if (el.tagName === 'STYLE' || el.tagName === 'SCRIPT') return;

    const ehCacador = raizEscopo && (raizEscopo.id === 'pm-char-cacador-root' || raizEscopo.id === 'pm-char-cacador-modal');

    if (el.dataset.pmTOrig !== '1') {
        el.dataset.pmTOrig = '1';
        el.dataset.pmOrigC = el.style.color || '';
        el.dataset.pmOrigB = el.style.backgroundColor || '';
        el.dataset.pmOrigBr = el.style.borderColor || '';
    }

    const origB = el.dataset.pmOrigB || '';
    const origC = el.dataset.pmOrigC || '';
    const origBr = el.dataset.pmOrigBr || '';
    const isBtn = el.tagName === 'BUTTON';
    const isInput = el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.tagName === 'TEXTAREA' || el.tagName === 'OPTION' || el.tagName === 'OPTGROUP';

    const gerenciadoPorCssBtn = isBtn && (el.classList?.contains('pmu-primary-action-btn') || el.classList?.contains('pmu-dark-contrast-btn'));

    if (!ehCacador && !gerenciadoPorCssBtn) {
        const bgParsed = parseCssCor(origB);
        if (bgParsed && el !== raizEscopo) {
            const chromaBg = Math.max(bgParsed.r, bgParsed.g, bgParsed.b) - Math.min(bgParsed.r, bgParsed.g, bgParsed.b);
            const lumBg = luminanciaRgb(bgParsed.r, bgParsed.g, bgParsed.b);
            if (bgParsed.a >= 0.65) {
                if (isBtn) {
                    if (chromaBg <= 34 && lumBg < 0.36) {
                        el.style.backgroundColor = tema.surface;
                        el.style.borderColor = tema.border;
                    } else {
                        el.style.backgroundColor = origB;
                        el.style.borderColor = origBr;
                    }
                } else if (isInput) {
                    el.style.backgroundColor = tema.inputBg;
                    if (origBr) el.style.borderColor = tema.border;
                } else if (chromaBg <= 38 && lumBg < 0.42) {
                    el.style.backgroundColor = tema.card;
                    if (origBr) el.style.borderColor = tema.cardBorder;
                } else if (tema.isLight && lumBg < 0.34) {
                    el.style.backgroundColor = avivarBalaoParaFundoClaro(bgParsed);
                } else {
                    el.style.backgroundColor = origB;
                    el.style.borderColor = origBr;
                }
            } else if (tema.isLight && bgParsed.a >= 0.08 && !isBtn) {
                if (chromaBg > 12) {
                    el.style.backgroundColor = avivarBalaoParaFundoClaro(bgParsed);
                } else {
                    el.style.backgroundColor = tema.card;
                }
            } else {
                el.style.backgroundColor = origB;
                el.style.borderColor = origBr;
            }
        }
    }

    if (origC && !gerenciadoPorCssBtn) {
        const cParsed = parseCssCor(origC);
        if (cParsed) {
            const chromaC = Math.max(cParsed.r, cParsed.g, cParsed.b) - Math.min(cParsed.r, cParsed.g, cParsed.b);
            const lumC = luminanciaRgb(cParsed.r, cParsed.g, cParsed.b);
            const efetivaBgLum = obterLuminanciaFundoEfetivo(el, raizEscopo, tema);

            if (efetivaBgLum > 0.55) {
                if (chromaC <= 34) {
                    if (lumC > 0.72) {
                        el.style.color = tema.text;
                    } else if (lumC >= 0.36) {
                        el.style.color = tema.muted;
                    } else {
                        el.style.color = origC;
                    }
                } else if (lumC > 0.44) {
                    el.style.color = escurecerMantendoMatiz(cParsed, 0.26);
                } else {
                    el.style.color = origC;
                }
            } else if (!ehCacador) {
                if (chromaC <= 34 && lumC < 0.36) {
                    el.style.color = isBtn ? '#ffffff' : (tema.isLight ? '#ffffff' : tema.text);
                } else {
                    el.style.color = origC;
                }
            }
        }
    } else if (el === raizEscopo) {
        el.style.color = tema.text;
    }

    el.dataset.pmAppliedC = el.style.color || '';
    el.dataset.pmAppliedB = el.style.backgroundColor || '';
    el.dataset.pmAppliedBr = el.style.borderColor || '';
}

function adaptarContrasteEscopos(tema) {
    if (typeof document.querySelectorAll !== 'function') return;
    const seletorEscopos = ESCOPOS_TEMA.join(', ');
    let raizes = [];
    try {
        raizes = Array.from(document.querySelectorAll(seletorEscopos));
    } catch (_) {
        return;
    }

    ignorandoMutacoesTema = true;
    try {
        for (const raiz of raizes) {
            if (!raiz) continue;
            adaptarElementoInline(raiz, raiz, tema);
            const filhos = raiz.querySelectorAll('*');
            for (const filho of filhos) {
                adaptarElementoInline(filho, raiz, tema);
            }
        }
        if (temaObserverDom && typeof temaObserverDom.takeRecords === 'function') {
            temaObserverDom.takeRecords();
        }
    } finally {
        ignorandoMutacoesTema = false;
    }
}

function garantirObserverTema() {
    if (typeof MutationObserver !== 'function') return;
    const alvo = document.body || document.documentElement;
    if (!alvo || temaObserverDom) return;

    const seletorEscopos = ESCOPOS_TEMA.join(', ');
    temaObserverDom = new MutationObserver((mutations) => {
        if (ignorandoMutacoesTema || !temaAtivoObserverRef || temaAtivoObserverRef.isPadrao) return;

        let precisaAdaptar = false;
        for (const m of mutations) {
            if (m.type === 'childList' && m.addedNodes && m.addedNodes.length > 0) {
                for (const added of m.addedNodes) {
                    if (!added || added.nodeType !== 1) continue;
                    if (
                        (typeof added.matches === 'function' && added.matches(seletorEscopos)) ||
                        (typeof added.closest === 'function' && added.closest(seletorEscopos)) ||
                        (typeof added.querySelector === 'function' && added.querySelector(seletorEscopos))
                    ) {
                        precisaAdaptar = true;
                        break;
                    }
                }
                if (precisaAdaptar) break;
            }
            const target = m.target;
            if (!target || target.nodeType !== 1) continue;
            const escopo = typeof target.closest === 'function' ? target.closest(seletorEscopos) : null;
            if (!escopo) continue;

            if (m.type === 'attributes' && m.attributeName === 'style' && target.dataset) {
                if (target.dataset.pmTOrig !== '1') {
                    target.dataset.pmTOrig = '1';
                    target.dataset.pmOrigC = target.style.color || '';
                    target.dataset.pmOrigB = target.style.backgroundColor || '';
                    target.dataset.pmOrigBr = target.style.borderColor || '';
                } else {
                    if ((target.style.color || '') !== (target.dataset.pmAppliedC || '')) {
                        target.dataset.pmOrigC = target.style.color || '';
                    }
                    if ((target.style.backgroundColor || '') !== (target.dataset.pmAppliedB || '')) {
                        target.dataset.pmOrigB = target.style.backgroundColor || '';
                    }
                    if ((target.style.borderColor || '') !== (target.dataset.pmAppliedBr || '')) {
                        target.dataset.pmOrigBr = target.style.borderColor || '';
                    }
                }
            }
            precisaAdaptar = true;
        }

        if (precisaAdaptar && !agendandoAdaptacaoTema) {
            agendandoAdaptacaoTema = true;
            Promise.resolve().then(() => {
                agendandoAdaptacaoTema = false;
                if (temaAtivoObserverRef && !temaAtivoObserverRef.isPadrao) {
                    adaptarContrasteEscopos(temaAtivoObserverRef);
                }
            });
        }
    });

    temaObserverDom.observe(alvo, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['style']
    });
}

function desligarObserverTema() {
    if (temaObserverDom) {
        try { temaObserverDom.disconnect(); } catch (_) {}
        temaObserverDom = null;
    }
    temaAtivoObserverRef = null;
}

export function aplicarCssGlobalTema(temaInput) {
    const tema = expandirTema(temaInput);
    const antigo = document.getElementById(STYLE_TEMA_OVERRIDE_ID);

    if (tema.isPadrao) {
        desligarObserverTema();
        if (antigo && antigo.parentNode) {
            antigo.parentNode.removeChild(antigo);
        }
        if (typeof document.querySelectorAll === 'function') {
            restaurarInlineTema(document);
        }
        return tema;
    }

    const escoposInternos = ESCOPOS_TEMA.filter(s => s !== '#pm-char-cacador-root' && s !== '#pm-char-cacador-modal');
    const rootRules = escoposInternos.join(',\n');
    const hdrRules = escoposInternos.map(s => `${s} > div:first-child`).join(',\n');
    const hdrTextRules = [
        ...escoposInternos.map(s => `${s} > div:first-child span`),
        ...escoposInternos.map(s => `${s} > div:first-child strong`),
        ...escoposInternos.map(s => `${s} .pmw-shell-title`),
        ...escoposInternos.map(s => `${s} .pmw-title`),
        ...escoposInternos.map(s => `${s} .pmp-title`),
        ...escoposInternos.map(s => `${s} .jmap-htitle-txt`),
        ...escoposInternos.map(s => `${s} .pmui-title`),
        '#ppm-utils-tg-quests-top .ppm-tg-title'
    ].join(',\n');
    const inputRules = ESCOPOS_TEMA.map(s => `${s} input:not([type="color"]), ${s} select, ${s} textarea`).join(',\n');
    const selectOptionRules = ESCOPOS_TEMA.map(s => `${s} select option, ${s} select optgroup`).join(',\n');
    const selectOptionCheckedRules = ESCOPOS_TEMA.map(s => `${s} select option:checked, ${s} select option:hover`).join(',\n');
    const cardSelectors = escoposInternos.map(s =>
        `${s} .pmw-card, ${s} .pmw-stat-card, ${s} .pmw-sel-bar, ${s} .pmw-rel-item, ${s} .pmw-import-box, ${s} .pmw-status-box, ${s} .pmw-log, ${s} .pmw-log-box, ${s} .pmw-rel-list, ${s} .pmp-card, ${s} .pmp-stat-card, ${s} details.pmp-collapsible, ${s} .pmp-details-body, ${s} .pmp-status-box, ${s} .pmp-log-box, ${s} .pmp-cat-list, ${s} .jmap-card, ${s} .jmap-legend, ${s} .jmap-legend2, ${s} .jmap-key, ${s} .jmap-help-body, ${s} .jmap-mcard, ${s} .jmap-modebar, ${s} .pmui-card, ${s} .pmui-advanced, ${s} .pmui-sheet-card, ${s} .pmui-status, ${s} .pmui-task, ${s} .pmui-profile-item, ${s} .pmui-verify-item, ${s} .pmui-import-preview-item, ${s} .pmui-modal, ${s} .pmui-queue-help, ${s} .pmui-file-picker, ${s} #pmui-report, ${s} #pmui-report tbody, ${s} #pmui-report tr, ${s} #pmui-report td, ${s} .pmbr-card, ${s} .pmbr-person, ${s} .pmbr-list, ${s} .pmbr-updates-meta, ${s} .ppm-tg-card, ${s} .ppm-tg-quest-btn, ${s} .ppm-tg-quest-controls, ${s} .ppm-tg-post, ${s} .ppm-tg-ach-header-box, ${s} .ppm-tg-ach-item, ${s} .ppm-tg-char-item, ${s} .ppm-tg-prog-row`
    ).join(',\n');
    const mutedSelectors = escoposInternos.map(s =>
        `${s} .pmw-stat-lbl, ${s} .pmw-sel-lbl, ${s} .pmw-acc-right, ${s} .pmw-muted, ${s} .pmw-footer, ${s} .pmp-sub, ${s} .pmp-lbl, ${s} .pmp-stat-label, ${s} .pmp-progress-line, ${s} .pmp-chevron, ${s} .pmp-footer, ${s} .jmap-lbl, ${s} .jmap-charbar, ${s} .jmap-last-sub, ${s} .jmap-steps span, ${s} .jmap-key span, ${s} .jmap-hempty, ${s} .jmap-hrow time, ${s} .jmap-help-toggle, ${s} .jmap-footer-credit, ${s} .jmap-posform label, ${s} .jmap-legend2, ${s} .pmui-small, ${s} .pmui-task-meta, ${s} .pmui-profile-item small, ${s} .pmui-verify-item-sub, ${s} .pmui-import-preview-meta, ${s} .pmui-help-body, ${s} .pmui-example-line, ${s} .pmui-muted, ${s} #pmui-queue-control-dock .pmui-dock-summary small, ${s} .pmbr-updates-meta, ${s} .pmbr-person-status, ${s} .pmbr-empty, ${s} .ppm-tg-quest-btn span.arrow, ${s} .ppm-tg-helper-note, ${s} .ppm-tg-post-meta, ${s} .ppm-tg-char-info span, ${s} .ppm-tg-status, ${s} .ppm-tg-footer, ${s} .ppm-tg-active-char`
    ).join(',\n');
    const textSelectors = escoposInternos.map(s =>
        `${s} .pmw-modal-msg, ${s} .pmw-stat-val, ${s} .pmw-rel-name, ${s} .pmw-sel-val, ${s} .pmw-acc > summary, ${s} .pmw-log-box, ${s} .pmw-log-entry, ${s} .pmp-val, ${s} .pmp-stat-val, ${s} .pmp-label, ${s} details.pmp-collapsible > summary, ${s} .pmp-cat-item, ${s} .pmp-log-box, ${s} .pmp-log-entry, ${s} .jmap-charbar b, ${s} .jmap-last-dir, ${s} .jmap-steps b, ${s} .jmap-hrow b, ${s} .jmap-help-body, ${s} .jmap-key kbd, ${s} .jmap-hrow kbd, ${s} .pmui-step-card > summary, ${s} .pmui-advanced > summary, ${s} .pmui-sheet-card > summary, ${s} .pmui-step-heading strong, ${s} .pmui-section-hero strong, ${s} .pmui-summary-main strong, ${s} .pmui-section-title, ${s} .pmui-task-name, ${s} .pmui-profile-item strong, ${s} .pmui-verify-item-title, ${s} .pmui-import-preview-name, ${s} .pmui-prefix-dropdown summary, ${s} .pmui-prefix-options label, ${s} .pmui-queue-help summary, ${s} #pmui-report td, ${s} #pmui-queue-control-dock .pmui-dock-summary strong, ${s} .pmbr-person-name, ${s} .pmbr-stat span, ${s} .ppm-tg-quest-btn, ${s} .ppm-tg-quest-btn span:not(.arrow), ${s} .ppm-tg-post-text, ${s} .ppm-tg-step-check-label, ${s} .ppm-tg-ach-summary, ${s} .ppm-tg-ach-item, ${s} .ppm-tg-ach-item span, ${s} .ppm-tg-char-info strong, ${s} .ppm-tg-prog-subtitle, ${s} .ppm-tg-quest-controls span, ${s} .ppm-tg-card, ${s} strong, ${s} label, ${s} h1, ${s} h2, ${s} h3, ${s} h4`
    ).join(',\n');
    const secBtnSelectors = escoposInternos.map(s =>
        `${s} .pmw-btn-sec, ${s} .pmw-icon-btn, ${s} .pmp-btn, ${s} .pmp-btn-sec, ${s} .pmp-icon-btn, ${s} .pmp-mini-btn, ${s} .jmap-btn:not(.jmap-warn), ${s} .jmap-hbtn:not(.jmap-hclose):not(.is-on):not(.is-ajax), ${s} .jmap-mreset:not(.jmap-warn):not(.is-on), ${s} .pmui-btn, ${s} .pmui-btn-sec, ${s} .pmui-secondary, ${s} .pmui-tab:not(.active), ${s} .pmui-win-btn, ${s} .pmui-close:not(.pmui-close-btn), ${s} .pmui-language-switch button:not(.active), ${s} .pmui-dock-pause, ${s} .pmbr-tab:not(.active):not(.is-active), ${s} .pmbr-action, ${s} .ppm-tg-btn:not(.ppm-tg-btn-primary):not(.ppm-tg-btn-back):not(.ppm-tg-btn-success):not(.ppm-tg-btn-danger):not(.ppm-tg-detect-btn)`
    ).join(',\n');
    const priBtnSelectors = [
        '.pmu-primary-action-btn:not(.is-running):not(:disabled)',
        '#pm-char-pichador-root .pmp-btn-primary:not(.is-running)',
        '#pm-char-casamentos-root .pmw-btn-primary:not(.is-running)',
        '#popmundo-modulo-char-controle-blog .pmbr-tab.is-active',
        '#popmundo-modulo-char-controle-blog .pmbr-tab.active',
        '#pm-unified-invites-panel-v3 .pmui-tab.active',
        '#pm-unified-invites-panel-v3 .pmui-language-switch button.active',
        '#pm-unified-invites-panel-v3 .pmui-start',
        '#pm-unified-invites-panel-v3 .pmui-task-send',
        '#pmui-queue-control-dock .pmui-dock-start',
        '#pm-char-cacador-root .pmh-btn-primary',
        '#ppm-utils-tg-quests-top .ppm-tg-btn-primary',
        '#ppm-utils-tg-quests-top .ppm-tg-btn-back',
        '#ppm-utils-tg-quests-top .ppm-tg-detect-btn'
    ].join(',\n');

    const closeBtnCss = tema.isLight
        ? `.pmw-shell-close, .pmp-close-btn, .jmap-hbtn.jmap-hclose, #pm-unified-invites-panel-v3 .pmui-close-btn, #ppm-utils-tg-quests-top .ppm-tg-header [data-action="close"] { background: #fee2e2 !important; color: #b91c1c !important; border-color: #fca5a5 !important; }`
        : `.pmw-shell-close, .pmp-close-btn, .jmap-hbtn.jmap-hclose, #pm-unified-invites-panel-v3 .pmui-close-btn, #ppm-utils-tg-quests-top .ppm-tg-header [data-action="close"] { background: #3a1f24 !important; color: #fecdd3 !important; border-color: #7c3541 !important; }`;

    const modulesExtraCss = `
      ${escoposInternos.map(s => `${s} .pmw-footer, ${s} .pmp-footer, ${s} .jmap-charbar, ${s} .jmap-tools, ${s} .jmap-foot, ${s} .jmap-posform, ${s} .jmap-strip, ${s} .jmap-hist, ${s} .jmap-hint, ${s} .jmap-help-wrap, ${s} .jmap-footer-credit, ${s} .jmap-zonebar, ${s} .jmap-mhead, ${s} .jmap-legend2, ${s} .pmp-summary-badge, ${s} .pmui-tabs, ${s} .pmui-toolbar, ${s} .pmui-sheet-selector, ${s} .pmui-prefix-dropdown, ${s} .pmui-table-wrap, ${s} #pmui-report thead`).join(',\n')} {
        background: ${tema.surface} !important;
        border-color: ${tema.cardBorder} !important;
        color: ${tema.text} !important;
      }
      ${escoposInternos.map(s => `${s} .pmw-progress-bar`).join(',\n')} {
        background: ${tema.surface} !important;
        border-color: ${tema.border} !important;
      }
      #jmap-mini .jmap-mwrap,
      #jmap-mini #jmap-canvas {
        background: #101318 !important;
      }
      #jmap-hud, #jmap-hud *, #jmap-mini, #jmap-mini *, #jmap-maps-modal, #jmap-editor-modal {
        color-scheme: ${tema.isLight ? 'light' : 'dark'} !important;
      }
      .jmap-key kbd, .jmap-hrow kbd {
        background: ${tema.surface} !important;
        border-color: ${tema.border} !important;
        color: ${tema.text} !important;
      }
      .jmap-compass-badge:not(.is-ok) {
        background: ${tema.card} !important;
        border-color: ${tema.border} !important;
        color: ${tema.muted} !important;
      }
      #pm-unified-invites-panel-v3 .pmui-step-body,
      #pm-unified-invites-panel-v3 .pmui-advanced-body,
      #pm-unified-invites-panel-v3 .pmui-sheet-body,
      #pm-unified-invites-panel-v3 .pmui-defaults-grid,
      #pm-unified-invites-panel-v3 .pmui-divider,
      #pm-unified-invites-panel-v3 #pmui-report th,
      #pm-unified-invites-panel-v3 #pmui-report td,
      #pm-char-casamentos-root .pmw-acc-body,
      #pm-char-casamentos-root .pmw-log-entry,
      #pm-char-pichador-root .pmp-details-body,
      #pm-char-pichador-root .pmp-log-entry {
        border-color: ${tema.cardBorder} !important;
      }
    `;

    const blogStatsCss = tema.isLight ? `
      .pmbr-stat.pmbr-stat-followers { background: #fef3c7 !important; border-color: #f59e0b !important; }
      .pmbr-stat.pmbr-stat-followers strong { color: #b45309 !important; }
      .pmbr-stat.pmbr-stat-followers span { color: #78350f !important; }
      .pmbr-stat.pmbr-stat-mutual { background: #d1fae5 !important; border-color: #10b981 !important; }
      .pmbr-stat.pmbr-stat-mutual strong { color: #047857 !important; }
      .pmbr-stat.pmbr-stat-mutual span { color: #065f46 !important; }
      .pmbr-stat.pmbr-stat-oneway { background: #ffe4e6 !important; border-color: #f43f5e !important; }
      .pmbr-stat.pmbr-stat-oneway strong { color: #be123c !important; }
      .pmbr-stat.pmbr-stat-oneway span { color: #881337 !important; }
      #popmundo-modulo-char-controle-blog .pmbr-diff-header { background: #e2e8f0 !important; border-color: #cbd5e1 !important; color: #1e293b !important; }
      #popmundo-modulo-char-controle-blog .pmbr-diff-header.pmbr-diff-new-follower { background: #d1fae5 !important; border-color: #10b981 !important; color: #065f46 !important; }
      #popmundo-modulo-char-controle-blog .pmbr-diff-header.pmbr-diff-new-follower span { color: #065f46 !important; }
      #popmundo-modulo-char-controle-blog .pmbr-diff-header.pmbr-diff-unfollower { background: #ffe4e6 !important; border-color: #f43f5e !important; color: #9f1239 !important; }
      #popmundo-modulo-char-controle-blog .pmbr-diff-header.pmbr-diff-unfollower span { color: #9f1239 !important; }
      #popmundo-modulo-char-controle-blog .pmbr-diff-header.pmbr-diff-new-following { background: #dbeafe !important; border-color: #3b82f6 !important; color: #1e40af !important; }
      #popmundo-modulo-char-controle-blog .pmbr-diff-header.pmbr-diff-new-following span { color: #1e40af !important; }
      #popmundo-modulo-char-controle-blog .pmbr-diff-header.pmbr-diff-unfollowed { background: #fef3c7 !important; border-color: #f59e0b !important; color: #92400e !important; }
      #popmundo-modulo-char-controle-blog .pmbr-diff-header.pmbr-diff-unfollowed span { color: #92400e !important; }
      #popmundo-modulo-char-controle-blog .pmbr-diff-header .pmbr-diff-count { background: rgba(15, 23, 42, 0.10) !important; }
      #pm-char-casamentos-root .pmw-pill.is-sent, #pm-char-pichador-root .pmp-pill.is-ok, .jmap-hbtn.is-on, .jmap-compass-badge.is-ok {
        background: #d1fae5 !important; border-color: #10b981 !important; color: #047857 !important;
      }
      .jmap-legend2 .jmap-lg-shadow { border-top-color: rgba(15, 23, 42, 0.45) !important; }
      .jmap-legend2 .jmap-lg-old { background: rgba(15, 23, 42, 0.25) !important; }
      .jmap-legend2 .jmap-lg-travel { color: #7e22ce !important; }
      #pm-char-casamentos-root .pmw-pill.is-skip, #pm-char-pichador-root .pmp-pill.is-skip.has-val, .jmap-last-glyph.jmap-fl, .jmap-chip.jmap-fl, .jmap-floor {
        background: #fef3c7 !important; border-color: #f59e0b !important; color: #b45309 !important;
      }
      #pm-char-casamentos-root .pmw-pill.is-err, .jmap-btn.jmap-warn, .jmap-mreset.jmap-warn {
        background: #ffe4e6 !important; border-color: #f43f5e !important; color: #be123c !important;
      }
      #pm-char-pichador-root .pmp-pill.is-already, .jmap-hbtn.is-ajax, .jmap-last-glyph:not(.jmap-fl), .jmap-key.jmap-center, .jmap-chip:not(.jmap-fl), .jmap-zonecnt,
      #pm-unified-invites-panel-v3 .pmui-order, #pm-unified-invites-panel-v3 .pmui-count-badge, #pm-unified-invites-panel-v3 .pmui-optional, #pm-unified-invites-panel-v3 .pmui-prefix-count, #pm-unified-invites-panel-v3 .pmui-hero-icon, #pm-unified-invites-panel-v3 .pmui-summary-icon {
        background: #e0f2fe !important; border-color: #38bdf8 !important; color: #0369a1 !important;
      }
      .jmap-steps small, .jmap-npad, .jmap-hint, .jmap-hrow.jmap-fl .jmap-hg, .jmap-hrow.jmap-fl b {
        color: #b45309 !important;
      }
      .jmap-help-item b, .jmap-hrow .jmap-hg {
        color: #0369a1 !important;
      }
      #pm-char-pichador-root .pmp-stat-val.is-ok { color: #15803d !important; }
      #pm-char-pichador-root .pmp-stat-val.is-warn { color: #b45309 !important; }
      #pm-char-pichador-root .pmp-stat-val.is-err { color: #b91c1c !important; }
      #pm-char-casamentos-root .pmw-rel-tag.is-sent { background: #d1fae5 !important; color: #047857 !important; }
      #pm-char-casamentos-root .pmw-rel-tag.is-skip { background: #fef3c7 !important; color: #b45309 !important; }
      #pm-char-casamentos-root .pmw-rel-tag.is-partner { background: #fce7f3 !important; color: #be185d !important; }
      #pmui-page-notice { background: #fef3c7 !important; border-color: #f59e0b !important; color: #78350f !important; }
      #pmui-page-notice, #pmui-page-notice *, #pm-unified-invites-panel-v3 .pmui-verify-balloon, #pm-unified-invites-panel-v3 .pmui-verify-balloon * { color: #78350f !important; }
      #pm-unified-invites-panel-v3 .pmui-verify-balloon { background: #fef3c7 !important; border-color: #f59e0b !important; }
      ${escoposInternos.map(s => `${s} a`).join(',\n')} {
        color: ${tema.accent} !important;
      }
    ` : '';

    const shellIconBg = tema.headerIsDark ? 'rgba(255,255,255,0.2)' : tema.accentSoft;
    const shellIconBorder = tema.headerIsDark ? 'rgba(255,255,255,0.48)' : tema.accent;
    const shellIconColor = tema.headerIsDark ? '#ffffff' : tema.accent;
    const shellIconAndContrastCss = `
      .pmu-dark-contrast-btn {
        background: #334155 !important;
        border-color: #475569 !important;
        color: #ffffff !important;
      }
      ${escoposInternos.map(s => `${s} .pmw-shell-icon, ${s} .pmp-title-icon, ${s} .jmap-hicon, ${s} .pmui-brand-icon`).join(',\n')} {
        background: ${shellIconBg} !important;
        border-color: ${shellIconBorder} !important;
        color: ${shellIconColor} !important;
      }
    `;

    // Suporte direto via CSS compartilhado para Char - Caçador (funciona entre sandboxes e em qualquer versão)
    const cacadorVarsCss = `
      #pm-char-cacador-root,
      #pm-char-cacador-modal {
        --pmh-bg: ${tema.bg};
        --pmh-surface: ${tema.surface};
        --pmh-tabs-bg: ${tema.surface};
        --pmh-btn-bg: ${tema.card};
        --pmh-btn-border: ${tema.border};
        --pmh-card: ${tema.card};
        --pmh-card-hover: ${tema.surface};
        --pmh-input-bg: ${tema.inputBg};
        --pmh-footer-bg: ${tema.surface};
        --pmh-border: ${tema.border};
        --pmh-card-border: ${tema.cardBorder};
        --pmh-input-border: ${tema.border};
        --pmh-text: ${tema.text};
        --pmh-text-sec: ${tema.text};
        --pmh-muted: ${tema.muted};
        --pmh-accent: ${tema.accent};
        --pmh-accent-hi: ${tema.accent};
        --pmh-accent-soft: ${tema.accentSoft};
        --pmh-accent-soft-border: ${tema.accent};
        --pmh-accent-tab-bg: ${tema.accentSoft};
        --pmh-accent-text: ${tema.primaryBtnText};
        --pmh-primary-bg: ${tema.primaryBtn};
        --pmh-ok-text: ${tema.isLight ? '#15803d' : '#86efac'};
        --pmh-cd-text: ${tema.isLight ? '#0369a1' : '#7dd3fc'};
        --pmh-wait-text: ${tema.isLight ? '#b45309' : '#fde68a'};
        --pmh-err-text: ${tema.isLight ? '#b91c1c' : '#fecaca'};
        background: ${tema.bg} !important;
        color: ${tema.text} !important;
        border-color: ${tema.border} !important;
      }
      #pm-char-cacador-root .pmh-header,
      #pm-char-cacador-modal .pmh-modal-hdr {
        background: ${tema.headerBg} !important;
        border-color: ${tema.cardBorder} !important;
        color: ${tema.headerText} !important;
      }
      #pm-char-cacador-root .pmh-footer {
        background: ${tema.surface} !important;
        border-color: ${tema.cardBorder} !important;
        color: ${tema.muted} !important;
      }
      #pm-char-cacador-root .pmh-title,
      #pm-char-cacador-modal .pmh-modal-title {
        color: ${tema.headerText} !important;
      }
      #pm-char-cacador-root .pmh-ver {
        color: ${tema.headerMuted} !important;
      }
      #pm-char-cacador-root .pmh-item-name {
        color: ${tema.text} !important;
      }
      #pm-char-cacador-root .pmh-title-icon {
        background: ${tema.headerIsDark ? 'rgba(255,255,255,0.2)' : tema.accentSoft} !important;
        border-color: ${tema.headerIsDark ? 'rgba(255,255,255,0.48)' : tema.accent} !important;
        color: ${tema.headerIsDark ? '#ffffff' : tema.accent} !important;
      }
      #pm-char-cacador-root .pmh-tabs {
        background: ${tema.isLight ? tema.surface : tema.bg} !important;
        border-bottom-color: ${tema.cardBorder} !important;
      }
      #pm-char-cacador-root .pmh-tab-btn {
        color: ${tema.muted} !important;
      }
      #pm-char-cacador-root .pmh-tab-btn.active {
        color: ${tema.accent} !important;
        border-bottom-color: ${tema.accent} !important;
        background: ${tema.accentSoft} !important;
      }
      #pm-char-cacador-root .pmh-card,
      #pm-char-cacador-root .pmh-switch-row,
      #pm-char-cacador-root .pmh-stat-card,
      #pm-char-cacador-root .pmh-item-row,
      #pm-char-cacador-modal .pmh-modal-sum-box,
      #pm-char-cacador-modal .pmh-modal-row,
      #pm-char-cacador-modal .pmh-rank-row {
        background: ${tema.card} !important;
        border-color: ${tema.cardBorder} !important;
        color: ${tema.text} !important;
      }
      #pm-char-cacador-root .pmh-stat-lbl,
      #pm-char-cacador-root .pmh-lbl,
      #pm-char-cacador-root .pmh-item-bot,
      #pm-char-cacador-modal .pmh-modal-sum-lbl {
        color: ${tema.muted} !important;
      }
      #pm-char-cacador-root .pmh-stat-val:not([style*="color"]),
      #pm-char-cacador-modal .pmh-modal-sum-val:not([style*="color"]) {
        color: ${tema.text} !important;
      }
      #pm-char-cacador-root .pmh-icon-btn,
      #pm-char-cacador-root .pmh-btn-sec,
      #pm-char-cacador-root .pmh-mini-btn,
      #pm-char-cacador-modal .pmh-modal-btn {
        background: ${tema.surface} !important;
        color: ${tema.text} !important;
        border-color: ${tema.border} !important;
      }
      #pm-char-cacador-root .pmh-btn-primary,
      #pm-char-cacador-modal .pmh-modal-bar-fill {
        background: ${tema.primaryBtn} !important;
        color: ${tema.primaryBtnText} !important;
      }
      #pm-char-cacador-root .pmh-status-box,
      #pm-char-cacador-root .pmh-list,
      #pm-char-cacador-root .pmh-log-box {
        background: ${tema.inputBg} !important;
        border-color: ${tema.cardBorder} !important;
        color: ${tema.text} !important;
      }
    `;

    const guidesThemeCss = `
      #ppm-utils-tg-quests-top {
        color-scheme: ${tema.isLight ? 'light' : 'dark'} !important;
      }
      #ppm-utils-tg-quests-top .ppm-tg-header .ppm-tg-btn:not(.ppm-tg-btn-back):not([data-action="close"]) {
        background: ${tema.card} !important;
        color: ${tema.text} !important;
        border-color: ${tema.border} !important;
      }
      #ppm-utils-tg-quests-top .ppm-tg-charbar,
      #ppm-utils-tg-quests-top .ppm-tg-toolbar,
      #ppm-utils-tg-quests-top .ppm-tg-home-notice-wrap,
      #ppm-utils-tg-quests-top .ppm-tg-footer {
        background: ${tema.surface} !important;
        border-color: ${tema.cardBorder} !important;
      }
      #ppm-utils-tg-quests-top .ppm-tg-body {
        background: ${tema.bg} !important;
        color: ${tema.text} !important;
      }
      #ppm-utils-tg-quests-top .ppm-tg-search::placeholder,
      #ppm-utils-tg-quests-top .ppm-tg-input::placeholder {
        color: ${tema.muted} !important;
        opacity: 0.85;
      }
      #ppm-utils-tg-quests-top .ppm-tg-quest-btn:hover,
      #ppm-utils-tg-quests-top .ppm-tg-ach-item:hover {
        background: ${tema.surface} !important;
        border-color: ${tema.accent} !important;
      }
      #ppm-utils-tg-quests-top .ppm-tg-quest-btn.completed,
      #ppm-utils-tg-quests-top .ppm-tg-post.checked,
      #ppm-utils-tg-quests-top .ppm-tg-ach-item.done,
      #ppm-utils-tg-quests-top .ppm-tg-char-item.active {
        background: ${tema.isLight ? '#ecfdf5' : '#172722'} !important;
        border-color: ${tema.isLight ? '#10b981' : '#2e5947'} !important;
        color: ${tema.isLight ? '#065f46' : '#d1fae5'} !important;
      }
      #ppm-utils-tg-quests-top .ppm-tg-quest-btn.completed span:not(.arrow),
      #ppm-utils-tg-quests-top .ppm-tg-ach-item.done span,
      #ppm-utils-tg-quests-top .ppm-tg-char-item.active .ppm-tg-char-info strong {
        color: ${tema.isLight ? '#065f46' : '#d1fae5'} !important;
      }
      #ppm-utils-tg-quests-top .ppm-tg-char-item.active .ppm-tg-char-info span,
      #ppm-utils-tg-quests-top .ppm-tg-quest-btn.completed span.arrow {
        color: ${tema.isLight ? '#047857' : '#86efac'} !important;
      }
      #ppm-utils-tg-quests-top .ppm-tg-post.highlight-target {
        border-color: ${tema.accent} !important;
        box-shadow: 0 0 0 2px ${tema.accentSoft} !important;
      }
      #ppm-utils-tg-quests-top .ppm-tg-yellow-balloon,
      #ppm-utils-tg-quests-top .ppm-tg-ach-balloon {
        background: ${tema.isLight ? '#fef3c7' : 'rgba(180, 83, 9, 0.2)'} !important;
        border-color: ${tema.isLight ? '#f59e0b' : 'rgba(250, 204, 21, 0.45)'} !important;
        color: ${tema.isLight ? '#78350f' : '#fde68a'} !important;
      }
      #ppm-utils-tg-quests-top .ppm-tg-yellow-balloon b,
      #ppm-utils-tg-quests-top .ppm-tg-ach-balloon b {
        color: ${tema.isLight ? '#78350f' : '#fde68a'} !important;
      }
      #ppm-utils-tg-quests-top .ppm-tg-ach-balloon::before {
        background: ${tema.isLight ? '#fef3c7' : '#2c2817'} !important;
        border-left-color: ${tema.isLight ? '#f59e0b' : 'rgba(250, 204, 21, 0.45)'} !important;
        border-top-color: ${tema.isLight ? '#f59e0b' : 'rgba(250, 204, 21, 0.45)'} !important;
      }
      #ppm-utils-tg-quests-top .ppm-tg-prog-row .ppm-tg-prog-top strong {
        color: ${tema.text} !important;
      }
      #ppm-utils-tg-quests-top .ppm-tg-prog-row.prog-card-ach {
        background: ${tema.isLight ? '#fefce8' : 'linear-gradient(180deg, #24221b 0%, #1e2128 100%)'} !important;
        border-color: ${tema.isLight ? '#f59e0b' : '#785b18'} !important;
      }
      #ppm-utils-tg-quests-top .ppm-tg-prog-row.prog-card-ach .ppm-tg-prog-top strong {
        color: ${tema.isLight ? '#b45309' : '#facc15'} !important;
      }
      #ppm-utils-tg-quests-top .ppm-tg-prog-row.prog-card-guides {
        background: ${tema.isLight ? '#eff6ff' : 'linear-gradient(180deg, #1b242f 0%, #1d222b 100%)'} !important;
        border-color: ${tema.isLight ? '#3b82f6' : '#294869'} !important;
      }
      #ppm-utils-tg-quests-top .ppm-tg-prog-row.prog-card-guides .ppm-tg-prog-top strong {
        color: ${tema.isLight ? '#1d4ed8' : '#7dd3fc'} !important;
      }
      #ppm-utils-tg-quests-top .ppm-tg-prog-bar-bg {
        background: ${tema.inputBg} !important;
        border: 1px solid ${tema.cardBorder} !important;
      }
      #ppm-utils-tg-quests-top .ppm-tg-prog-badge.todo {
        background: ${tema.surface} !important;
        color: ${tema.muted} !important;
        border-color: ${tema.border} !important;
      }
      #ppm-utils-tg-quests-top .ppm-tg-prog-badge.pill-blue,
      #ppm-utils-tg-quests-top .ppm-tg-prog-badge.doing {
        background: ${tema.isLight ? '#dbeafe' : '#1e3a8a'} !important;
        color: ${tema.isLight ? '#1d4ed8' : '#dbeafe'} !important;
        border-color: ${tema.isLight ? '#60a5fa' : '#3b82f6'} !important;
      }
      #ppm-utils-tg-quests-top .ppm-tg-prog-badge.done {
        background: ${tema.isLight ? '#dcfce7' : '#14532d'} !important;
        color: ${tema.isLight ? '#15803d' : '#86efac'} !important;
        border-color: #22c55e !important;
      }
      #ppm-utils-tg-quests-top .ppm-tg-btn-success {
        background: ${tema.isLight ? '#15803d' : '#166534'} !important;
        border-color: ${tema.isLight ? '#16a34a' : '#22c55e'} !important;
        color: ${tema.isLight ? '#ffffff' : '#dcfce7'} !important;
      }
      #ppm-utils-tg-quests-top .ppm-tg-btn-danger {
        background: ${tema.isLight ? '#dc2626' : '#7f1d1d'} !important;
        border-color: ${tema.isLight ? '#b91c1c' : '#ef4444'} !important;
        color: ${tema.isLight ? '#ffffff' : '#fee2e2'} !important;
      }
      #ppm-utils-tg-quests-top .ppm-tg-active-char strong,
      #ppm-utils-tg-quests-top .ppm-tg-prog-subtitle strong,
      #ppm-utils-tg-quests-top .ppm-tg-quest-controls [style*="color:#34d399"],
      #ppm-utils-tg-quests-top .ppm-tg-ach-pct {
        color: ${tema.isLight ? '#047857' : '#34d399'} !important;
      }
      #ppm-utils-tg-quests-top .ppm-tg-quest-controls [style*="color:#9ca3af"] {
        color: ${tema.muted} !important;
      }
      #ppm-utils-tg-quests-top .ppm-tg-card [style*="color:#93c5fd"] {
        color: ${tema.isLight ? '#1d4ed8' : '#93c5fd'} !important;
      }
      #ppm-utils-tg-quests-top .ppm-tg-card [style*="color:#fbbf24"] {
        color: ${tema.isLight ? '#b45309' : '#fbbf24'} !important;
      }
      #ppm-utils-tg-quests-top .ppm-tg-char-pos,
      #ppm-utils-tg-quests-top .ppm-tg-char-fav-btn:not(.is-fav) {
        background: ${tema.surface} !important;
        border-color: ${tema.border} !important;
        color: ${tema.text} !important;
      }
      #ppm-utils-tg-quests-top .ppm-tg-char-drag {
        color: ${tema.muted} !important;
      }
      #ppm-utils-tg-quests-top .ppm-tg-post-meta,
      #ppm-utils-tg-quests-top .ppm-tg-post-img {
        border-color: ${tema.cardBorder} !important;
      }
      #ppm-utils-tg-quests-top .ppm-tg-post-text blockquote,
      #ppm-utils-tg-quests-top .ppm-tg-post-text .tgme_widget_message_blockquote {
        background: ${tema.accentSoft} !important;
        border-left-color: ${tema.accent} !important;
        color: ${tema.text} !important;
      }
      #ppm-utils-tg-quests-top .ppm-tg-post-text a,
      #ppm-utils-tg-quests-top .ppm-tg-post-meta a {
        color: ${tema.accent} !important;
      }
      #ppm-utils-tg-quests-top .ppm-tg-backup-feedback.ok {
        color: ${tema.isLight ? '#15803d' : '#4ade80'} !important;
      }
      #ppm-utils-tg-quests-top .ppm-tg-backup-feedback.working {
        color: ${tema.isLight ? '#1d4ed8' : '#93c5fd'} !important;
      }
      #ppm-utils-tg-quests-top .ppm-tg-backup-feedback.err {
        color: ${tema.isLight ? '#b91c1c' : '#f87171'} !important;
      }
    `;

    const css = `
      ${rootRules} {
        background: ${tema.bg} !important;
        color: ${tema.text} !important;
        border-color: ${tema.border} !important;
      }
      ${hdrRules},
      ${escoposInternos.map(s => `${s} .pmw-shell-hdr, ${s} .pmw-header, ${s} .pmp-header, ${s} .jmap-hhead, ${s} .jmap-mhead, ${s} .pmui-header`).join(',\n')} {
        background: ${tema.headerBg} !important;
        border-bottom-color: ${tema.cardBorder} !important;
        color: ${tema.headerText} !important;
      }
      ${hdrTextRules} {
        color: ${tema.headerText} !important;
      }
      ${escoposInternos.map(s => `${s} .pmp-ver, ${s} .jmap-ver, ${s} .jmap-msteps, ${s} .pmui-subtitle`).join(',\n')} {
        color: ${tema.headerMuted} !important;
      }
      ${escoposInternos.map(s => `${s} .pmw-shell-min, ${s} .pmui-win-btn:not(.pmui-close-btn)`).join(',\n')} {
        background: ${tema.card} !important;
        color: ${tema.text} !important;
        border-color: ${tema.border} !important;
      }
      ${closeBtnCss}
      ${cardSelectors} {
        background: ${tema.card} !important;
        border-color: ${tema.cardBorder} !important;
        color: ${tema.text} !important;
      }
      ${textSelectors} {
        color: ${tema.text} !important;
      }
      ${mutedSelectors} {
        color: ${tema.muted} !important;
      }
      ${inputRules} {
        background: ${tema.inputBg} !important;
        color: ${tema.text} !important;
        border-color: ${tema.border} !important;
        color-scheme: ${tema.isLight ? 'light' : 'dark'};
      }
      ${selectOptionRules} {
        background-color: ${tema.inputBg} !important;
        color: ${tema.text} !important;
        color-scheme: ${tema.isLight ? 'light' : 'dark'};
      }
      ${selectOptionCheckedRules} {
        background-color: ${tema.surface} !important;
        color: ${tema.text} !important;
      }
      ${secBtnSelectors} {
        background: ${tema.surface} !important;
        color: ${tema.text} !important;
        border-color: ${tema.border} !important;
      }
      ${priBtnSelectors} {
        background: ${tema.primaryBtn} !important;
        background-color: ${tema.primaryBtn} !important;
        color: ${tema.primaryBtnText} !important;
        border-color: ${tema.primaryBtn} !important;
      }
      ${modulesExtraCss}
      ${shellIconAndContrastCss}
      ${blogStatsCss}
      ${guidesThemeCss}
      ${cacadorVarsCss}
    `;

    let styleEl = antigo;
    if (!styleEl) {
        styleEl = document.createElement('style');
        styleEl.id = STYLE_TEMA_OVERRIDE_ID;
        (document.head || document.documentElement).appendChild(styleEl);
    }
    styleEl.textContent = css;

    temaAtivoObserverRef = tema;
    garantirObserverTema();
    adaptarContrasteEscopos(tema);
    return tema;
}
