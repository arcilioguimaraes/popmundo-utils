import { tUtils, fmtUtils } from './i18n.js';

export const MARCOS_CONQUISTA_TURNE = [5, 10, 15, 25, 35];

export const CIDADES_TURNE_POPMUNDO = [
    { pt: 'Amsterdã', en: 'Amsterdam', aliases: ['amsterda', 'amsterdam'] },
    { pt: 'Antuérpia', en: 'Antwerp', aliases: ['antuerpia', 'antwerp'] },
    { pt: 'Atenas', en: 'Athens', aliases: ['atenas', 'athens'] },
    { pt: 'Barcelona', en: 'Barcelona', aliases: ['barcelona'] },
    { pt: 'Belgrado', en: 'Belgrade', aliases: ['belgrado', 'belgrade'] },
    { pt: 'Berlim', en: 'Berlin', aliases: ['berlim', 'berlin'] },
    { pt: 'Brasília', en: 'Brasília', aliases: ['brasilia'] },
    { pt: 'Bruxelas', en: 'Brussels', aliases: ['bruxelas', 'brussels'] },
    { pt: 'Bucareste', en: 'Bucharest', aliases: ['bucareste', 'bucharest'] },
    { pt: 'Budapeste', en: 'Budapest', aliases: ['budapeste', 'budapest'] },
    { pt: 'Buenos Aires', en: 'Buenos Aires', aliases: ['buenos aires'] },
    { pt: 'Chicago', en: 'Chicago', aliases: ['chicago'] },
    { pt: 'Cidade do México', en: 'Mexico City', aliases: ['cidade do mexico', 'mexico city'] },
    { pt: 'Copenhague', en: 'Copenhagen', aliases: ['copenhague', 'copenhagen'] },
    { pt: 'Dublin', en: 'Dublin', aliases: ['dublin'] },
    { pt: 'Edimburgo', en: 'Edinburgh', aliases: ['edimburgo', 'edinburgh'] },
    { pt: 'Estocolmo', en: 'Stockholm', aliases: ['estocolmo', 'stockholm'] },
    { pt: 'Glasgow', en: 'Glasgow', aliases: ['glasgow'] },
    { pt: 'Hamburgo', en: 'Hamburg', aliases: ['hamburgo', 'hamburg'] },
    { pt: 'Helsinque', en: 'Helsinki', aliases: ['helsinque', 'helsinki'] },
    { pt: 'Istambul', en: 'Istanbul', aliases: ['istambul', 'istanbul'] },
    { pt: 'Joanesburgo', en: 'Johannesburg', aliases: ['joanesburgo', 'johannesburg'] },
    { pt: 'Lisboa', en: 'Lisbon', aliases: ['lisboa', 'lisbon'] },
    { pt: 'Londres', en: 'London', aliases: ['londres', 'london'] },
    { pt: 'Los Angeles', en: 'Los Angeles', aliases: ['los angeles'] },
    { pt: 'Madri', en: 'Madrid', aliases: ['madri', 'madrid'] },
    { pt: 'Melbourne', en: 'Melbourne', aliases: ['melbourne'] },
    { pt: 'Milão', en: 'Milan', aliases: ['milao', 'milan'] },
    { pt: 'Montreal', en: 'Montreal', aliases: ['montreal'] },
    { pt: 'Moscou', en: 'Moscow', aliases: ['moscou', 'moscow'] },
    { pt: 'Munique', en: 'Munich', aliases: ['munique', 'munich'] },
    { pt: 'Nashville', en: 'Nashville', aliases: ['nashville'] },
    { pt: 'Nova York', en: 'New York', aliases: ['nova york', 'new york', 'nyc'] },
    { pt: 'Oslo', en: 'Oslo', aliases: ['oslo'] },
    { pt: 'Paris', en: 'Paris', aliases: ['paris'] },
    { pt: 'Praga', en: 'Prague', aliases: ['praga', 'prague'] },
    { pt: 'Reykjavík', en: 'Reykjavík', aliases: ['reykjavik'] },
    { pt: 'Rio de Janeiro', en: 'Rio de Janeiro', aliases: ['rio de janeiro'] },
    { pt: 'Roma', en: 'Rome', aliases: ['roma', 'rome'] },
    { pt: 'São Paulo', en: 'São Paulo', aliases: ['sao paulo'] },
    { pt: 'Seul', en: 'Seoul', aliases: ['seul', 'seoul'] },
    { pt: 'Sydney', en: 'Sydney', aliases: ['sydney'] },
    { pt: 'Tóquio', en: 'Tokyo', aliases: ['toquio', 'tokyo'] },
    { pt: 'Toronto', en: 'Toronto', aliases: ['toronto'] },
    { pt: 'Tromsø', en: 'Tromsø', aliases: ['tromso', 'tromsø'] },
    { pt: 'Varsóvia', en: 'Warsaw', aliases: ['varsovia', 'warsaw'] },
    { pt: 'Viena', en: 'Vienna', aliases: ['viena', 'vienna'] },
    { pt: 'Zurique', en: 'Zurich', aliases: ['zurique', 'zurich'] }
];

function normCidadeKey(txt) {
    let s = String(txt || '').trim().toLowerCase();
    try {
        s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    } catch (_) {}
    return s.replace(/ø/g, 'o').replace(/[^a-z0-9]+/g, ' ').trim();
}

const ALIAS_MAP = (() => {
    const m = new Map();
    CIDADES_TURNE_POPMUNDO.forEach(c => {
        m.set(normCidadeKey(c.pt), c);
        m.set(normCidadeKey(c.en), c);
        (c.aliases || []).forEach(a => m.set(normCidadeKey(a), c));
    });
    return m;
})();

export function normalizarCidadeTurne(nomeBruto) {
    const k = normCidadeKey(nomeBruto);
    if (!k) return null;
    const found = ALIAS_MAP.get(k);
    if (found) return found;
    for (const [aliasKey, cidadeObj] of ALIAS_MAP.entries()) {
        if (k.includes(aliasKey)) return cidadeObj;
    }
    return null;
}

/**
 * Cruza uma lista de shows capturados com o catálogo de cidades de Turnê (5/10/15/25/35).
 */
export function calcularProgressoTurne(shows = [], artistFilter = '') {
    const listaShows = Array.isArray(shows) ? shows : [];
    const filterNorm = normCidadeKey(artistFilter);
    const showsFiltrados = filterNorm
        ? listaShows.filter(s => normCidadeKey(s?.artista) === filterNorm)
        : listaShows;

    const visitadasMap = new Map();
    const extrasVisitadas = new Set();

    showsFiltrados.forEach(sh => {
        const rawCidade = String(sh?.cidade || '').trim();
        if (!rawCidade || /^[-—]+$/.test(rawCidade)) return;
        const can = normalizarCidadeTurne(rawCidade);
        if (can) {
            visitadasMap.set(can.pt, can);
        } else {
            extrasVisitadas.add(rawCidade);
        }
    });

    const visitadas = [
        ...Array.from(visitadasMap.values()).map(c => c.pt),
        ...Array.from(extrasVisitadas.values())
    ];
    const faltantes = CIDADES_TURNE_POPMUNDO
        .filter(c => !visitadasMap.has(c.pt))
        .map(c => c.pt);

    const totalVisitadas = visitadas.length;
    const marcosAtingidos = MARCOS_CONQUISTA_TURNE.filter(m => totalVisitadas >= m);
    const proximoMarco = MARCOS_CONQUISTA_TURNE.find(m => totalVisitadas < m) || null;
    const faltamParaMarco = proximoMarco !== null ? Math.max(0, proximoMarco - totalVisitadas) : 0;

    return {
        totalShowsAnalisados: showsFiltrados.length,
        totalVisitadas,
        visitadas,
        faltantes,
        marcosAtingidos,
        proximoMarco,
        faltamParaMarco
    };
}

/**
 * Verifica no HTML da página /Artist/Equipment e /Artist/UpcomingPerformances
 * se há equipamento precisando de reparo antes do próximo show agendado.
 */
export function avaliarEquipamentoPreShow(equipDoc, upcomingDoc = null) {
    const limpar = (el) => (el ? String(el.textContent || '').replace(/\s+/g, ' ').trim() : '');

    let precisaReparo = false;
    let valorReparo = '';
    let motivoEquipamento = '';

    if (equipDoc) {
        const btnReparo = equipDoc.querySelector?.(
            'input[id*="btnRepairAll"], button[id*="btnRepairAll"], input[id*="btnRepairEquipment"], button[id*="btnRepairEquipment"]'
        ) || Array.from(equipDoc.querySelectorAll?.('input[type="submit"], button') || []).find(el =>
            /consertar equipamento|repair equipment|repair all|consertar tudo|reparar tudo/i.test(`${el.value || ''} ${el.textContent || ''}`)
        );

        const btnDesabilitado = !btnReparo ||
            Boolean(btnReparo.disabled) ||
            String(btnReparo.getAttribute?.('aria-disabled') || '').toLowerCase() === 'true' ||
            /\bdisabled\b/i.test(String(btnReparo.className || ''));

        const scope = equipDoc.querySelector?.('#ctl00_cphLeftColumn, #ppm-content') || equipDoc.body || equipDoc;
        const textoScope = limpar(scope);
        const matchCusto = textoScope.match(/(?:ir[áa]\s+custar|will\s+cost(?:\s+you)?)\s+([0-9.,]+\s*(?:M\$|\$|€|£)?)/i);
        if (matchCusto && matchCusto[1]) {
            valorReparo = matchCusto[1].trim();
        }

        const imgsCond = Array.from(scope.querySelectorAll?.('img[alt], img[title], .progressBar, [title*="%"]') || []);
        let condicaoBaixa = false;
        for (const el of imgsCond) {
            const txt = `${el.getAttribute?.('alt') || ''} ${el.getAttribute?.('title') || ''}`;
            const mPct = /(\d{1,3})\s*%/.exec(txt);
            if (mPct && parseInt(mPct[1], 10) < 70) {
                condicaoBaixa = true;
                break;
            }
        }
        const textoQuebrado = /\b(?:quebrad[oa]s?|danificad[oa]s?|broken|damaged|in\s+poor\s+condition|em\s+p[eé]ssimo\s+estado)\b/i.test(textoScope);

        if ((btnReparo && !btnDesabilitado) || Boolean(valorReparo) || condicaoBaixa || textoQuebrado) {
            precisaReparo = true;
            motivoEquipamento = valorReparo
                ? fmtUtils('Reparo disponível ({cost})', 'Repair available ({cost})', { cost: valorReparo })
                : tUtils('Equipamento desgastado/danificado', 'Equipment worn/damaged');
        }
    }

    let proximoShow = null;
    if (upcomingDoc) {
        const linhas = Array.from(upcomingDoc.querySelectorAll?.('table tr') || []);
        for (const tr of linhas) {
            const link = tr.querySelector?.('a[href*="PerformanceDetails"]');
            const tds = tr.querySelectorAll?.('td') || [];
            if (!link || tds.length < 2) continue;
            const dataHora = limpar(tds[0]);
            const localOuCidade = limpar(tds[1]);
            const cidadeTxt = tds.length >= 3 ? limpar(tds[2]) : localOuCidade;
            proximoShow = {
                dataHora,
                local: localOuCidade,
                cidade: cidadeTxt,
                url: link.getAttribute?.('href') || ''
            };
            break;
        }
    }

    return {
        precisaReparo,
        valorReparo,
        motivoEquipamento,
        proximoShow
    };
}
