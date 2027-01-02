import { tUtils, fmtUtils, localeUtils } from '../core/i18n.js';
import { criarBadgeIconeModulo } from '../core/window.js';
import { fetchComFilaGlobal } from '../core/request-queue.js';

// =========================================================================
// MÓDULO ISOLADO 8: Char - Assistente de viagem (integralmente isolado)
// =========================================================================
export function criarModuloAssistenteViagem() {
    let onFecharCallback = null;
    let instanciaAtiva = null;


const DELAY_COMPANHIA_MS = 950;

const HORARIOS_VOO_PADRAO = [
    '06:00',
    '09:00',
    '12:00',
    '15:00',
    '18:00',
    '21:00'
];

const CIDADES_PADRAO_POPMUNDO = [
    'Amsterdã',
    'Antuérpia',
    'Atenas',
    'Barcelona',
    'Belgrado',
    'Berlim',
    'Brasília',
    'Bruxelas',
    'Bucareste',
    'Budapeste',
    'Buenos Aires',
    'Chicago',
    'Copenhague',
    'Dublin',
    'Edimburgo',
    'Estocolmo',
    'Glasgow',
    'Hamburgo',
    'Helsinque',
    'Istambul',
    'Joanesburgo',
    'Lisboa',
    'Londres',
    'Los Angeles',
    'Madri',
    'Melbourne',
    'Cidade do México',
    'Milão',
    'Montreal',
    'Moscou',
    'Munique',
    'Nashville',
    'Nova York',
    'Oslo',
    'Paris',
    'Praga',
    'Reykjavík',
    'Rio de Janeiro',
    'Roma',
    'São Paulo',
    'Seul',
    'Sydney',
    'Tóquio',
    'Toronto',
    'Varsóvia',
    'Viena',
    'Zurique'
];

let viagemRodando = false;

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function parseHTML(html) {
    return new DOMParser().parseFromString(html, 'text/html');
}

function limparTexto(el) {
    return el ? el.textContent.replace(/\s+/g, ' ').trim() : '';
}

function normalizarTextoComparacao(str) {
    return String(str || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();
}

const REGEX_DIA_HORA_RELOGIO = /\b(Domingo|Segunda(?:-Feira)?|Ter[çc]a(?:-Feira)?|Quarta(?:-Feira)?|Quinta(?:-Feira)?|Sexta(?:-Feira)?|S[áa]bado|Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday)\s+(\d{1,2}):(\d{2})\b/i;

function extrairIndiceDiaSemanaRelogio(diaTexto) {
    const t = String(diaTexto || '').trim();
    if (/^(?:domingo|sunday)$/i.test(t)) return 0;
    if (/^(?:segunda(?:-feira)?|monday)$/i.test(t)) return 1;
    if (/^(?:ter[çc]a(?:-feira)?|tuesday)$/i.test(t)) return 2;
    if (/^(?:quarta(?:-feira)?|wednesday)$/i.test(t)) return 3;
    if (/^(?:quinta(?:-feira)?|thursday)$/i.test(t)) return 4;
    if (/^(?:sexta(?:-feira)?|friday)$/i.test(t)) return 5;
    if (/^(?:s[áa]bado|saturday)$/i.test(t)) return 6;
    return -1;
}

function resolverDataIsoUtcPorDiaSemana(diaSemana) {
    if (diaSemana < 0 || diaSemana > 6) return '';
    const agora = new Date();
    const candidatos = [-1, 0, 1].map(offset => new Date(Date.UTC(
        agora.getUTCFullYear(),
        agora.getUTCMonth(),
        agora.getUTCDate() + offset
    )));
    const match = candidatos.find(dt => dt.getUTCDay() === diaSemana);
    if (!match) return '';
    const y = match.getUTCFullYear();
    const m = String(match.getUTCMonth() + 1).padStart(2, '0');
    const d = String(match.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

function obterDiaHoraAtualCidade(doc = document) {
    const root = doc || document;
    if (!root || typeof root.querySelectorAll !== 'function') return null;

    const parseMatchRelogio = (texto) => {
        const m = String(texto || '').replace(/\s+/g, ' ').trim().match(REGEX_DIA_HORA_RELOGIO);
        if (!m) return null;
        const diaSemana = extrairIndiceDiaSemanaRelogio(m[1]);
        const hora = parseInt(m[2], 10);
        const minuto = parseInt(m[3], 10);
        if (diaSemana < 0 || Number.isNaN(hora) || Number.isNaN(minuto) || hora > 23 || minuto > 59) return null;
        const dataIso = resolverDataIsoUtcPorDiaSemana(diaSemana);
        return {
            texto: `${m[1]} ${String(hora).padStart(2, '0')}:${String(minuto).padStart(2, '0')}`,
            diaSemana,
            dataIso,
            hora,
            minuto,
            minutosAtuais: hora * 60 + minuto
        };
    };

    const adaptados = Array.from(root.querySelectorAll('.pm-cr-top-clock-2l, [data-pm-cr-original-clock]'));
    for (const el of adaptados) {
        const orig = el.dataset?.pmCrOriginalClock || el.getAttribute?.('data-pm-cr-original-clock') || '';
        const parsedOrig = parseMatchRelogio(orig);
        if (parsedOrig) return parsedOrig;

        const l2 = el.querySelector?.('.pm-cr-clock-l2');
        const parsedL2 = parseMatchRelogio(limparTexto(l2 || el));
        if (parsedL2) return parsedL2;
    }

    const escopoTopo = root.querySelector('#ppm-wrapper, #ppm-header') || root.body || root;
    const candidatos = Array.from(escopoTopo.querySelectorAll('div, span, a, p, td, strong')).filter(el => {
        if (el.closest?.('#ppm-content, #ppm-sidemenu, #ppm-footer, .box, .pm-ba-ignore, select, #char-assistente-viagem-painel, [id^="popmundo-modulo-"]')) {
            return false;
        }
        if (el.children && el.children.length > 0) return false;
        if (!REGEX_DIA_HORA_RELOGIO.test(limparTexto(el))) return false;
        try {
            const rect = el.getBoundingClientRect?.();
            if (rect && typeof rect.top === 'number' && rect.height > 0 && rect.top > 150) return false;
        } catch (_) {}
        return true;
    });

    for (const el of candidatos) {
        const parsed = parseMatchRelogio(limparTexto(el));
        if (parsed) return parsed;
    }

    return null;
}

function normalizarDataParaIso(valorData) {
    const str = String(valorData || '').trim();
    if (!str) return '';
    const mIso = str.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (mIso) return `${mIso[1]}-${mIso[2]}-${mIso[3]}`;

    const mSlash = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (mSlash) {
        const p1 = parseInt(mSlash[1], 10);
        const p2 = parseInt(mSlash[2], 10);
        const ano = mSlash[3];
        let dia = p1;
        let mes = p2;
        if (p1 <= 12 && p2 > 12) {
            mes = p1;
            dia = p2;
        } else if (p1 <= 12 && p2 <= 12 && /^en-us/i.test(localeUtils())) {
            mes = p1;
            dia = p2;
        }
        return `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
    }
    return '';
}

function extrairMinutosHorarioVoo(horaStr) {
    const m = String(horaStr || '').trim().match(/^(\d{1,2}):(\d{2})/);
    if (!m) return null;
    const h = parseInt(m[1], 10);
    const min = parseInt(m[2], 10);
    if (Number.isNaN(h) || Number.isNaN(min)) return null;
    return h * 60 + min;
}

function horarioVooJaPassou(horaStr, dataSelecionada, relogioCidade) {
    if (!relogioCidade || !relogioCidade.dataIso) return false;
    const dataSelIso = normalizarDataParaIso(dataSelecionada);
    if (!dataSelIso) return false;
    if (dataSelIso < relogioCidade.dataIso) return true;
    if (dataSelIso > relogioCidade.dataIso) return false;

    const minVoo = extrairMinutosHorarioVoo(horaStr);
    if (minVoo === null) return false;
    return minVoo <= relogioCidade.minutosAtuais;
}

function coletarDadosFormulario(doc, form) {
    const body = new URLSearchParams();
    const campos = form.querySelectorAll('input, select, textarea');
    campos.forEach(el => {
        const nome = el.getAttribute('name');
        if (!nome) return;
        const tipo = String(el.getAttribute('type') || '').toLowerCase();
        if ((tipo === 'checkbox' || tipo === 'radio') && !el.checked) return;
        if (tipo === 'submit' || tipo === 'button' || tipo === 'image') return;
        body.set(nome, el.value || '');
    });

    const camposOcultos = [
        '__VIEWSTATE',
        '__VIEWSTATEGENERATOR',
        '__EVENTVALIDATION',
        '__PREVIOUSPAGE'
    ];
    camposOcultos.forEach(nome => {
        const el = doc.querySelector(`input[name="${nome}"]`);
        if (el) {
            body.set(nome, el.value || '');
        }
    });
    return body;
}

async function buscarPaginaBackground(url) {
    const res = await fetchComFilaGlobal(url, { credentials: 'include' }, { minGapMs: 850, retryOnRateLimit: true });
    if (res.status === 429 || res.status === 503) {
        throw new Error(fmtUtils('Servidor limitou requisições (HTTP {status}). Pausado com segurança.', 'Server rate-limited requests (HTTP {status}). Paused safely.', { status: res.status }));
    }
    if (!res.ok) {
        throw new Error(fmtUtils('Falha ao abrir página (HTTP {status})', 'Failed to open page (HTTP {status})', { status: res.status }));
    }
    return await res.text();
}

async function enviarFormularioBackground(url, body) {
    const res = await fetchComFilaGlobal(url, {
        method: 'POST',
        credentials: 'include',
        headers: {
            'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: body.toString()
    }, { minGapMs: 900, retryOnRateLimit: false });
    if (res.status === 429 || res.status === 503) {
        throw new Error(fmtUtils('Servidor limitou requisições (HTTP {status}). Pausado com segurança.', 'Server rate-limited requests (HTTP {status}). Paused safely.', { status: res.status }));
    }
    if (!res.ok) {
        throw new Error(fmtUtils('Falha ao enviar ação (HTTP {status})', 'Failed to submit action (HTTP {status})', { status: res.status }));
    }
    return await res.text();
}

function encontrarElementoMaisEspecificoPorTexto(doc, regex) {
    const candidatos = Array.from(doc.querySelectorAll('*')).filter(el => {
        const tag = el.tagName ? el.tagName.toLowerCase() : '';
        if (['script', 'style', 'html', 'body', 'form'].includes(tag)) return false;
        return regex.test(limparTexto(el));
    });
    candidatos.sort((a, b) => a.querySelectorAll('*').length - b.querySelectorAll('*').length);
    return candidatos[0] || null;
}

function encontrarLinkCidadeMenu(doc) {
    const root = doc || document;
    const links = Array.from(root.querySelectorAll('a[href]'));
    const porUrlExata = links.find(a => {
        const href = a.getAttribute('href') || '';
        if (!href) return false;
        try {
            const path = new URL(href, window.location.origin).pathname.toLowerCase().replace(/\/+$/, '');
            return path === '/world/popmundo.aspx/city';
        } catch (_) {
            return /^\/world\/popmundo\.aspx\/city\/?$/i.test(href);
        }
    });
    if (porUrlExata && porUrlExata.href) return porUrlExata.href;
    return `${window.location.origin}/World/Popmundo.aspx/City`;
}

function obterNomePersonagemBarraAtiva(doc) {
    const root = doc || document;
    const ddl = root.querySelector("select[id$='_ucCharacterBar_ddlCurrentCharacter'], select[id*='ddlCurrentCharacter']");
    if (!ddl || !ddl.options || ddl.selectedIndex < 0) return '';
    const opt = ddl.options[ddl.selectedIndex];
    return String(opt?.textContent || opt?.text || '')
        .replace(/\s*\(\d+\s+(?:new|unread)\s+message(?:s)?\)\s*$/i, '')
        .replace(/\s+/g, ' ')
        .trim();
}

function ehPaginaCidadePropria() {
    const path = (window.location.pathname || '').replace(/\/+$/, '');
    return /^\/World\/Popmundo\.aspx\/City$/i.test(path);
}

function ehPaginaPersonagemProprio(doc) {
    const root = doc || document;
    const path = (window.location.pathname || '').replace(/\/+$/, '');
    if (/^\/World\/Popmundo\.aspx\/Character$/i.test(path)) return true;
    if (!/^\/World\/Popmundo\.aspx\/Character\/\d+$/i.test(path)) return false;

    const nomeAtivo = normalizarTextoComparacao(obterNomePersonagemBarraAtiva(root));
    if (!nomeAtivo) return false;
    const titulo = root.querySelector('#ppm-content h1, #ctl00_cphLeftColumn h1, .charPresBox h2, #ppm-sidemenu .box > h2');
    const nomeTitulo = normalizarTextoComparacao(limparTexto(titulo));
    return Boolean(nomeTitulo && (nomeTitulo === nomeAtivo || nomeTitulo.includes(nomeAtivo)));
}

function extrairCidadeDeDocPersonagem(doc) {
    const root = doc || document;
    const pres = root.querySelector('.charPresBox .characterPresentation, .characterPresentation');
    if (!pres) return '';

    const linksCidade = Array.from(pres.querySelectorAll('a[href*="/World/Popmundo.aspx/City/"]'));
    for (const a of linksCidade) {
        const txt = limparTexto(a);
        if (txt && txt.length > 1 && txt.length < 60 && !/selecione|select/i.test(txt)) {
            return txt;
        }
    }
    return '';
}

function detectarJogoTghEmDocumento(doc) {
    const root = doc || document;
    if (!root || typeof root.querySelectorAll !== 'function') return null;

    // 1) Campo explícito "Jogo: The Great Heist" / "Jogo: Popmundo" na ficha do personagem
    const linhasInfo = Array.from(root.querySelectorAll('.pm-cr-info-row, #ctl00_cphLeftColumn tr, #ctl00_cphRightColumn tr, #ppm-content tr'));
    for (const row of linhasInfo) {
        if (row.querySelector && row.querySelector('table')) continue;
        const txt = limparTexto(row);
        const m = txt.match(/^(?:jogo|game)\s*:?\s*(.+)$/i);
        if (m && m[1]) {
            if (/the\s+great\s+heist|\btgh\b/i.test(m[1])) return true;
            if (/popmundo/i.test(m[1])) return false;
        }
    }

    // 2) Formulário de Jato privado já aberto na tela (TGH usa "gangue" e não possui "groupies")
    const checks = Array.from(root.querySelectorAll('input[type="checkbox"]'));
    let achouGangue = false;
    let achouBandaOuGroupies = false;
    for (const chk of checks) {
        const norm = normalizarTextoComparacao(obterTextoAssociadoCheckbox(root, chk));
        if (/membros da gangue|gang members|members of the gang/.test(norm)) achouGangue = true;
        if (/membros da banda|band members|members of the band|groupies/.test(norm)) achouBandaOuGroupies = true;
    }
    if (achouGangue) return true;
    if (achouBandaOuGroupies) return false;

    // 3) Logo / menubar superior do jogo ("Gangue"/"Gang" no TGH vs "Artista"/"Artist" no Popmundo)
    const logoTgh = root.querySelector('#ppm-header img[src*="GreatHeist" i], #ppm-header img[alt*="Great Heist" i], #ppm-logo img[src*="GreatHeist" i], #ppm-logo img[alt*="Great Heist" i]');
    if (logoTgh) return true;

    const linksMenuTopo = Array.from(root.querySelectorAll('#ppm-menubar a, ul#ppm-menubar li a, #ctl00_cphTopColumn a'));
    if (linksMenuTopo.length > 0) {
        const textosMenu = linksMenuTopo.map(a => limparTexto(a).toLowerCase());
        const temGangue = textosMenu.some(t => t === 'gangue' || t === 'gang');
        const temArtista = textosMenu.some(t => t === 'artista' || t === 'artist');
        if (temGangue && !temArtista) return true;
        if (temArtista && !temGangue) return false;
    }

    return null;
}

function detectarStatusBandaEmDocPersonagem(doc) {
    const root = doc || document;
    if (!root || typeof root.querySelector !== 'function') return null;

    const pres = root.querySelector('.charPresBox .characterPresentation, .characterPresentation');
    if (pres) {
        const linksArtista = Array.from(pres.querySelectorAll('a[href*="/Artist/"], a[href*="/Gang/"]')).filter(a => {
            const href = String(a.getAttribute?.('href') || a.href || '');
            return /\/(?:Artist|Gang)\/\d+(?:$|[?#\/])/i.test(href);
        });
        return linksArtista.length > 0;
    }

    const sidemenu = root.querySelector('#ppm-sidemenu');
    if (sidemenu && sidemenu.querySelector('a[href*="/Artist/Equipment/"], a[href*="/Artist/Vehicle/"], a[href*="/Artist/Crew/"]')) {
        return true;
    }

    return null;
}

function ehCheckboxDisabled(chk) {
    if (!chk) return false;
    if (chk.disabled) return true;
    if (typeof chk.getAttribute === 'function' && chk.getAttribute('disabled') !== null) return true;
    return false;
}

function detectarOpcoesJatoBloqueadasEmDocJato(doc) {
    const bloqueadas = new Set();
    if (!doc || typeof doc.querySelectorAll !== 'function') {
        return { encontrouFormulario: false, bloqueadas };
    }

    const checks = Array.from(doc.querySelectorAll('input[type="checkbox"]')).filter(chk => {
        const idOuNome = `${chk.id || ''} ${chk.name || ''}`.toLowerCase();
        return !/viewstate|eventvalidation/.test(idOuNome);
    });

    const assinaturasConhecidas = new Set(['banda', 'criancas', 'groupies', 'dormir', 'comissario', 'filminho']);
    let reconhecidas = 0;

    checks.forEach(chk => {
        const sig = obterAssinaturaOpcaoJato(obterTextoAssociadoCheckbox(doc, chk));
        if (!assinaturasConhecidas.has(sig)) return;
        reconhecidas++;
        if (ehCheckboxDisabled(chk)) {
            bloqueadas.add(sig);
        }
    });

    return { encontrouFormulario: reconhecidas >= 2, bloqueadas };
}

function extrairCidadeDeDocCidade(doc) {
    const root = doc || document;
    const conteudo = root.querySelector('#ctl00_cphLeftColumn, #ppm-content') || root;

    for (const h2 of Array.from(conteudo.querySelectorAll('.box h2, h2'))) {
        if (h2.closest?.('#ppm-sidemenu')) continue;
        const txt = limparTexto(h2);
        const m101 = txt.match(/^(.+?)\s+101$/i);
        if (m101 && m101[1] && m101[1].length > 1 && m101[1].length < 60) {
            return m101[1].trim();
        }
    }

    const sidemenu = root.querySelector('#ppm-sidemenu');
    if (sidemenu) {
        for (const h2 of Array.from(sidemenu.querySelectorAll('.box > h2'))) {
            const txt = limparTexto(h2);
            if (
                txt &&
                txt.length > 1 &&
                txt.length < 60 &&
                !/^(?:selecione\s+a\s+cidade|select\s+(?:the\s+)?city|choose\s+(?:a\s+)?city|cidade|city|menu)$/i.test(txt)
            ) {
                return txt;
            }
        }
        const linkSide = sidemenu.querySelector('a[href*="/World/Popmundo.aspx/City/"]');
        const txtSide = limparTexto(linkSide);
        if (txtSide && txtSide.length > 1 && txtSide.length < 60 && !/selecione|select/i.test(txtSide)) {
            return txtSide;
        }
    }

    const seletoresCandidatos = [
        '#ctl00_cphLeftColumn_ctl01_lnkCity',
        '#ctl00_cphLeftColumn_ctl01_lblCity',
        '.cityName'
    ];
    for (const sel of seletoresCandidatos) {
        const el = root.querySelector(sel);
        const txt = limparTexto(el);
        if (txt && txt.length > 1 && txt.length < 60 && !/selecione|select/i.test(txt)) {
            return txt;
        }
    }

    const selectOrigem = root.querySelector('select[id*="DepartureCity"], select[id*="OriginCity"], select[id*="FromCity"]');
    if (selectOrigem && selectOrigem.selectedOptions && selectOrigem.selectedOptions[0]) {
        const optTxt = limparTexto(selectOrigem.selectedOptions[0]);
        if (optTxt && !/selecione|select/i.test(optTxt)) return optTxt;
    }

    return '';
}

function detectarCidadeAtualConfiavel(doc) {
    const root = doc || document;
    if (ehPaginaPersonagemProprio(root)) {
        const viaPres = extrairCidadeDeDocPersonagem(root);
        if (viaPres) return viaPres;
    }
    if (ehPaginaCidadePropria()) {
        const viaCidade = extrairCidadeDeDocCidade(root);
        if (viaCidade) return viaCidade;
    }
    return '';
}

function deveIgnorarSelectCidade(sel) {
    if (!sel) return true;
    if (sel.closest?.('#popmundo-utils-janela-principal, [id^="popmundo-modulo-"], #char-assistente-viagem-painel, #ppm-utils-tg-quests-top, #pm-unified-invites-panel-v3')) {
        return true;
    }
    const idOuNome = `${sel.id || ''} ${sel.name || ''}`;
    if (/(?:ucCharacterBar|ddlCurrentCharacter|CurrentCharacter)/i.test(idOuNome)) {
        return true;
    }
    if (/character/i.test(idOuNome) && !/cit(?:y|ies)|cidades?|dest|travel|arrival/i.test(idOuNome)) {
        return true;
    }
    const opcoes = Array.from(sel.options || []).slice(0, 8);
    if (opcoes.some(opt => /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test((opt.value || '').trim()))) {
        return true;
    }
    return false;
}

function ehSelectCidadeValido(sel, permitirFallbackTamanho = false) {
    if (deveIgnorarSelectCidade(sel)) return false;
    const idOuNome = `${sel.id || ''} ${sel.name || ''}`.toLowerCase();
    if (/cit(?:y|ies)|cidades?|dest|travel|arrival/i.test(idOuNome)) {
        return (sel.options?.length || 0) > 1;
    }
    if (!permitirFallbackTamanho || (sel.options?.length || 0) < 15) {
        return false;
    }
    const amostra = Array.from(sel.options || []).filter(opt => {
        const val = (opt.value || '').trim();
        return val && val !== '-1' && val !== '0';
    });
    return amostra.length >= 10 && amostra.every(opt => /^\d+$/.test((opt.value || '').trim()));
}

function encontrarSelectCidadeDireito(doc) {
    const root = doc || document;
    const rotulo = encontrarElementoMaisEspecificoPorTexto(root, /selecione a cidade|select (?:the )?city|choose (?:a )?city/i);
    if (rotulo) {
        let pai = rotulo.parentElement;
        while (pai && pai !== root.body) {
            const sel = Array.from(pai.querySelectorAll('select')).find(s => !deveIgnorarSelectCidade(s) && s.options && s.options.length > 1);
            if (sel) return sel;
            pai = pai.parentElement;
        }
    }

    const ehDocCidade = ehPaginaCidadePropria() || /^\/World\/Popmundo\.aspx\/City/i.test(root?.location?.pathname || '');
    return Array.from(root.querySelectorAll('select')).find(s => ehSelectCidadeValido(s, ehDocCidade)) || null;
}

function extrairCidadesDaPagina(doc, { permitirFallbackTamanho = false } = {}) {
    const root = doc || document;
    const cidades = [];
    const vistos = new Set();

    const selRotulo = encontrarSelectCidadeDireito(root);
    const selectsCandidatos = Array.from(root.querySelectorAll('select')).filter(sel =>
        sel === selRotulo || ehSelectCidadeValido(sel, permitirFallbackTamanho)
    );

    selectsCandidatos.forEach(sel => {
        Array.from(sel.options).forEach(opt => {
            const texto = limparTexto(opt);
            const val = (opt.value || '').trim();
            if (!texto || !val || val === '-1' || val === '0') return;
            if (/^(selecione a cidade|selecione|select|choose|--)/i.test(texto)) return;
            const chave = texto.toLowerCase();
            if (!vistos.has(chave)) {
                vistos.add(chave);
                cidades.push(texto);
            }
        });
    });

    if (cidades.length === 0) {
        CIDADES_PADRAO_POPMUNDO.forEach(c => {
            const chave = c.toLowerCase();
            if (!vistos.has(chave)) {
                vistos.add(chave);
                cidades.push(c);
            }
        });
    }

    return cidades;
}

function preencherSelectDestinoPorNome(selectEl, cidadeNome) {
    if (!selectEl || !cidadeNome) return false;
    const alvo = cidadeNome.trim().toLowerCase();
    for (const opt of Array.from(selectEl.options)) {
        if (limparTexto(opt).toLowerCase() === alvo) {
            selectEl.value = opt.value;
            selectEl.dispatchEvent(new Event('change', { bubbles: true }));
            return true;
        }
    }
    for (const opt of Array.from(selectEl.options)) {
        if (limparTexto(opt).toLowerCase().includes(alvo)) {
            selectEl.value = opt.value;
            selectEl.dispatchEvent(new Event('change', { bubbles: true }));
            return true;
        }
    }
    return false;
}

function encontrarBotaoPorTextoOuPadrao(doc, padroesTexto, padroesAtributo) {
    const candidatos = Array.from(doc.querySelectorAll('input[type="submit"], input[type="button"], button'));
    for (const el of candidatos) {
        const texto = `${el.value || ''} ${el.textContent || ''}`.trim().toLowerCase();
        if (padroesTexto.some(p => texto.includes(p.toLowerCase()))) {
            return el;
        }
    }
    for (const el of candidatos) {
        const attr = `${el.id || ''} ${el.name || ''}`.toLowerCase();
        if (padroesAtributo.some(p => attr.includes(p.toLowerCase()))) {
            return el;
        }
    }
    return null;
}

function encontrarLinkVooPadrao(doc) {
    const root = doc || document;
    const links = Array.from(root.querySelectorAll('a[href]'));
    const encontrado = links.find(a => {
        const txt = limparTexto(a).toLowerCase();
        const href = (a.getAttribute('href') || '').toLowerCase();
        return txt.includes('marcar voo padrão') || txt.includes('marcar voo padrao') || txt.includes('book regular flight') || txt.includes('regular flight') || href.includes('flight');
    });
    return encontrado && encontrado.href ? encontrado.href : null;
}

function encontrarLinkJatoVip(doc) {
    const root = doc || document;
    const links = Array.from(root.querySelectorAll('a[href]'));
    const encontrado = links.find(a => {
        const txt = limparTexto(a).toLowerCase();
        const href = (a.getAttribute('href') || '').toLowerCase();
        return (
            txt.includes('alugar jato vip') ||
            txt.includes('jato vip') ||
            txt.includes('jato privado') ||
            txt.includes('fretar jato') ||
            txt.includes('charter') ||
            txt.includes('private jet') ||
            href.includes('charter') ||
            href.includes('privatejet') ||
            href.includes('jet')
        );
    });
    return encontrado && encontrado.href ? encontrado.href : null;
}

function encontrarLinkOutrosVeiculos(doc) {
    const root = doc || document;
    const links = Array.from(root.querySelectorAll('a[href]'));
    const encontrado = links.find(a => {
        const txt = limparTexto(a).toLowerCase();
        const href = (a.getAttribute('href') || '').toLowerCase();
        return (
            txt.includes('outros veículos') ||
            txt.includes('outros veiculos') ||
            txt.includes('outros meios de transporte') ||
            txt.includes('other vehicles') ||
            href.includes('othervehicle') ||
            href.includes('vehicle')
        );
    });
    return encontrado && encontrado.href ? encontrado.href : null;
}

function obterTextoAssociadoCheckbox(doc, chk) {
    if (!chk) return '';
    if (chk.id) {
        const labelFor = doc.querySelector(`label[for="${CSS.escape(chk.id)}"]`);
        if (labelFor) return limparTexto(labelFor);
    }
    const labelPai = chk.closest('label');
    if (labelPai) return limparTexto(labelPai);

    const textoApos = [];
    let node = chk.nextSibling;
    while (node) {
        if (node.nodeType === 1) {
            const tag = node.tagName.toLowerCase();
            if (tag === 'input' || tag === 'br') break;
        }
        const txt = limparTexto(node);
        if (txt) textoApos.push(txt);
        node = node.nextSibling;
    }
    if (textoApos.length > 0) {
        return textoApos.join(' ').trim();
    }

    const linha = chk.closest('tr, p, li, div') || chk.parentElement;
    if (linha && linha.querySelectorAll('input[type="checkbox"]').length === 1) {
        const clone = linha.cloneNode(true);
        clone.querySelectorAll('input, select, textarea, script, style').forEach(el => el.remove());
        const txtLinha = limparTexto(clone);
        if (txtLinha) return txtLinha;
    }

    return '';
}

function obterAssinaturaOpcaoJato(textoOpcao) {
    const norm = normalizarTextoComparacao(textoOpcao);
    if (/membros da (?:banda|gangue)|(?:band|gang) members|members of the (?:band|gang)/.test(norm)) return 'banda';
    if (/criancas|children|kids|passageiros deste voo/.test(norm)) return 'criancas';
    if (/groupies|conversando com fas|fans/.test(norm)) return 'groupies';
    if (/dormir um pouco|sleep|nap/.test(norm)) return 'dormir';
    if (/comissario|comissaria|flight attendant|attendant|crew/.test(norm)) return 'comissario';
    if (/filminho|filme|movie|film/.test(norm)) return 'filminho';
    return norm;
}

function aplicarOpcoesJatoVipNoDocumento(doc, form, opcoesSelecionadas) {
    if (!doc || !Array.isArray(opcoesSelecionadas) || !opcoesSelecionadas.length) return;
    const escopo = form || doc;
    const todosChecks = Array.from(escopo.querySelectorAll('input[type="checkbox"]')).filter(chk => {
        const idOuNome = `${chk.id || ''} ${chk.name || ''}`.toLowerCase();
        return !/viewstate|eventvalidation/.test(idOuNome);
    });
    if (!todosChecks.length) return;

    todosChecks.forEach(chk => {
        chk.checked = false;
    });

    const marcados = new Set();

    opcoesSelecionadas.forEach(item => {
        const assinaturaAlvo = item.signature || obterAssinaturaOpcaoJato(item.text || '');
        let casou = false;

        for (const chk of todosChecks) {
            if (marcados.has(chk) || ehCheckboxDisabled(chk)) continue;
            const textoChk = obterTextoAssociadoCheckbox(doc, chk);
            const assinaturaChk = obterAssinaturaOpcaoJato(textoChk);
            if (assinaturaAlvo && assinaturaChk === assinaturaAlvo) {
                chk.checked = true;
                chk.dispatchEvent(new Event('change', { bubbles: true }));
                marcados.add(chk);
                casou = true;
                break;
            }
        }

        if (!casou && item.text) {
            const alvoNorm = normalizarTextoComparacao(item.text);
            for (const chk of todosChecks) {
                if (marcados.has(chk) || ehCheckboxDisabled(chk)) continue;
                const chkNorm = normalizarTextoComparacao(obterTextoAssociadoCheckbox(doc, chk));
                if (chkNorm && (chkNorm.includes(alvoNorm) || alvoNorm.includes(chkNorm))) {
                    chk.checked = true;
                    chk.dispatchEvent(new Event('change', { bubbles: true }));
                    marcados.add(chk);
                    casou = true;
                    break;
                }
            }
        }

        if (!casou && typeof item.index === 'number' && todosChecks[item.index] && !marcados.has(todosChecks[item.index]) && !ehCheckboxDisabled(todosChecks[item.index])) {
            todosChecks[item.index].checked = true;
            todosChecks[item.index].dispatchEvent(new Event('change', { bubbles: true }));
            marcados.add(todosChecks[item.index]);
        }
    });
}

function gerarVariacoesData(dataValor) {
    const variacoes = new Set();
    if (!dataValor) return [];
    const limpa = String(dataValor).trim().toLowerCase();
    variacoes.add(limpa);

    const matchBr = limpa.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (matchBr) {
        const diaPad = matchBr[1].padStart(2, '0');
        const mesPad = matchBr[2].padStart(2, '0');
        const ano = matchBr[3];
        const diaSemZero = String(parseInt(matchBr[1], 10));
        const mesSemZero = String(parseInt(matchBr[2], 10));

        variacoes.add(`${diaPad}/${mesPad}/${ano}`);
        variacoes.add(`${diaSemZero}/${mesSemZero}/${ano}`);
        variacoes.add(`${ano}-${mesPad}-${diaPad}`);
    }

    const matchIso = limpa.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (matchIso) {
        const [, ano, mes, dia] = matchIso;
        const diaSemZero = String(parseInt(dia, 10));
        const mesSemZero = String(parseInt(mes, 10));

        variacoes.add(`${dia}/${mes}/${ano}`);
        variacoes.add(`${diaSemZero}/${mesSemZero}/${ano}`);
        variacoes.add(`${dia}/${mes}`);
        variacoes.add(`${diaSemZero}/${mesSemZero}`);
        variacoes.add(`${mes}/${dia}/${ano}`);
        variacoes.add(`${mesSemZero}/${diaSemZero}/${ano}`);
        variacoes.add(`${ano}-${mesSemZero}-${diaSemZero}`);
    }
    return [...variacoes].filter(Boolean);
}

function gerarVariacoesHora(horaStr) {
    const variacoes = new Set();
    if (!horaStr) return [];
    const limpa = horaStr.trim().toLowerCase();
    variacoes.add(limpa);

    const match = limpa.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
    if (match) {
        const h24 = parseInt(match[1], 10);
        const min = match[2];
        const hPad = String(h24).padStart(2, '0');
        const hSemZero = String(h24);

        variacoes.add(`${hPad}:${min}`);
        variacoes.add(`${hSemZero}:${min}`);
        variacoes.add(`${hPad}:${min}:00`);
        variacoes.add(`${hSemZero}:${min}:00`);
    }
    return [...variacoes].filter(Boolean);
}

function selecionarPorVariacoes(selectEl, variacoes) {
    if (!selectEl || !variacoes || !variacoes.length) return false;
    const opcoes = Array.from(selectEl.options);

    for (const v of variacoes) {
        const exata = opcoes.find(opt => limparTexto(opt).toLowerCase() === v || (opt.value || '').trim().toLowerCase() === v);
        if (exata) {
            selectEl.value = exata.value;
            selectEl.dispatchEvent(new Event('change', { bubbles: true }));
            return true;
        }
    }

    for (const v of variacoes) {
        const parcial = opcoes.find(opt => limparTexto(opt).toLowerCase().includes(v) || (opt.value || '').trim().toLowerCase().includes(v));
        if (parcial) {
            selectEl.value = parcial.value;
            selectEl.dispatchEvent(new Event('change', { bubbles: true }));
            return true;
        }
    }

    return false;
}

function obterCamposFormularioVoo(doc, cidadeAtualFallback) {
    const selects = Array.from(doc.querySelectorAll('select'));
    let selectCidadePartida = null;
    let selectDataPartida = null;
    let selectHoraPartida = null;
    let selectDestino = null;

    const rotuloPartida = encontrarElementoMaisEspecificoPorTexto(doc, /selecione o local e hora da partida/i);
    if (rotuloPartida) {
        let pai = rotuloPartida.parentElement;
        while (pai && pai !== doc.body) {
            const selNoPai = Array.from(pai.querySelectorAll('select'));
            if (selNoPai.length >= 3) {
                selectCidadePartida = selNoPai[0];
                selectDataPartida = selNoPai[1];
                selectHoraPartida = selNoPai[2];
                break;
            }
            pai = pai.parentElement;
        }
    }

    const rotuloDestino = encontrarElementoMaisEspecificoPorTexto(doc, /selecione o destino/i);
    if (rotuloDestino) {
        let pai = rotuloDestino.parentElement;
        while (pai && pai !== doc.body) {
            const selNoPai = Array.from(pai.querySelectorAll('select')).filter(
                s => s !== selectCidadePartida && s !== selectDataPartida && s !== selectHoraPartida
            );
            if (selNoPai.length >= 1) {
                selectDestino = selNoPai[0];
                break;
            }
            pai = pai.parentElement;
        }
    }

    if (!selectCidadePartida || !selectDataPartida || !selectHoraPartida) {
        const selectsHora = selects.filter(s =>
            Array.from(s.options).some(opt => /\b\d{1,2}:\d{2}\b/.test(limparTexto(opt)))
        );
        const selectsData = selects.filter(s =>
            !selectsHora.includes(s) &&
            Array.from(s.options).some(opt => /\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b|\b\d{4}-\d{2}-\d{2}\b/.test(limparTexto(opt)))
        );

        selectHoraPartida = selectHoraPartida || selectsHora[0] || null;
        selectDataPartida = selectDataPartida || selectsData[0] || null;

        const idxHora = selectHoraPartida ? selects.indexOf(selectHoraPartida) : -1;
        const idxData = selectDataPartida ? selects.indexOf(selectDataPartida) : -1;
        const anchorIdx = Math.min(...[idxHora, idxData].filter(i => i >= 0));

        if (anchorIdx > 0) {
            selectCidadePartida = selectCidadePartida || selects[anchorIdx - 1];
        }
    }

    if (!selectDestino) {
        const usados = new Set([selectCidadePartida, selectDataPartida, selectHoraPartida].filter(Boolean));
        const restantes = selects.filter(s => !usados.has(s));
        selectDestino = restantes.find(s => /dest|to|arrival|destino/i.test(`${s.id || ''} ${s.name || ''}`)) || restantes[0] || null;
    }

    let cidadeAtual = cidadeAtualFallback;
    if ((!cidadeAtual || /cidade atual|current city|detectando|detecting/i.test(cidadeAtual)) && selectCidadePartida && selectCidadePartida.selectedOptions && selectCidadePartida.selectedOptions[0]) {
        const txtOpt = limparTexto(selectCidadePartida.selectedOptions[0]);
        if (txtOpt && !/selecione|select/i.test(txtOpt)) {
            cidadeAtual = txtOpt;
        }
    }

    return {
        selectCidadePartida,
        selectDataPartida,
        selectHoraPartida,
        selectDestino,
        cidadeAtual
    };
}

function extrairDatasDaTelaVoo(doc) {
    const campos = obterCamposFormularioVoo(doc, '');
    const selData = campos.selectDataPartida;
    if (!selData) return [];
    const lista = [];
    const vistos = new Set();

    Array.from(selData.options).forEach(opt => {
        const txt = limparTexto(opt);
        const val = (opt.value || '').trim();
        if (!txt || !val || val === '-1' || val === '0') return;
        if (/^(selecione|select|--)/i.test(txt)) return;
        const chave = txt.toLowerCase();
        if (!vistos.has(chave)) {
            vistos.add(chave);
            lista.push({ value: txt, label: txt });
        }
    });
    return lista;
}

function extrairHorariosDaTelaVoo(doc) {
    const campos = obterCamposFormularioVoo(doc, '');
    const selHora = campos.selectHoraPartida;
    if (!selHora) return [];
    const lista = [];
    const vistos = new Set();

    Array.from(selHora.options).forEach(opt => {
        const txt = limparTexto(opt);
        const val = (opt.value || '').trim();
        if (!txt || !val || val === '-1' || val === '0') return;
        if (/^(selecione|select|--)/i.test(txt)) return;
        const match = txt.match(/\b(\d{1,2}:\d{2})\b/);
        const horaExibida = match
            ? (match[1].length === 4 ? `0${match[1]}` : match[1])
            : txt;
        const chave = horaExibida.toLowerCase();
        if (!vistos.has(chave)) {
            vistos.add(chave);
            lista.push(horaExibida);
        }
    });
    return lista;
}

async function dispararPostbackSelectSeNecessario(url, doc, form, selectEl) {
    if (!selectEl || !form) return { html: null, doc };
    const onchangeAttr = selectEl.getAttribute('onchange') || '';
    const matchPostback = onchangeAttr.match(/__doPostBack\(['"]([^'"]+)['"]\s*,\s*['"]([^'"]*)['"]\)/i);
    const target = matchPostback ? matchPostback[1] : (selectEl.getAttribute('name') || selectEl.id);
    const arg = matchPostback ? matchPostback[2] : '';

    if (!onchangeAttr && !/postback/i.test(onchangeAttr)) {
        return { html: null, doc };
    }

    const body = coletarDadosFormulario(doc, form);
    body.set(selectEl.getAttribute('name') || selectEl.id, selectEl.value);
    if (target) body.set('__EVENTTARGET', target);
    body.set('__EVENTARGUMENT', arg);

    await sleep(DELAY_COMPANHIA_MS);
    const novoHtml = await enviarFormularioBackground(url, body);
    return { html: novoHtml, doc: parseHTML(novoHtml) };
}

async function sincronizarDadosVooEmBackground(docReferencia, cidadeDestino, dataEscolhida, cidadeOrigemFallback) {
    const urlVoo = encontrarLinkVooPadrao(docReferencia) || encontrarLinkVooPadrao(document);
    if (!urlVoo) {
        return {
            urlVoo: null,
            htmlVoo: null,
            docVoo: null,
            datas: [],
            horarios: []
        };
    }

    let htmlVoo = await buscarPaginaBackground(urlVoo);
    let docVoo = parseHTML(htmlVoo);
    let formVoo = docVoo.querySelector('form');
    let camposVoo = obterCamposFormularioVoo(docVoo, cidadeOrigemFallback);

    if (formVoo && cidadeDestino && camposVoo.selectDestino) {
        const mudouDestino = preencherSelectDestinoPorNome(camposVoo.selectDestino, cidadeDestino);
        if (mudouDestino) {
            const pbDest = await dispararPostbackSelectSeNecessario(urlVoo, docVoo, formVoo, camposVoo.selectDestino);
            if (pbDest.html) {
                htmlVoo = pbDest.html;
                docVoo = pbDest.doc;
                formVoo = docVoo.querySelector('form') || formVoo;
                camposVoo = obterCamposFormularioVoo(docVoo, cidadeOrigemFallback);
            }
        }
    }

    if (formVoo && dataEscolhida && camposVoo.selectDataPartida) {
        const selecionouData = selecionarPorVariacoes(camposVoo.selectDataPartida, gerarVariacoesData(dataEscolhida));
        if (selecionouData) {
            const pbData = await dispararPostbackSelectSeNecessario(urlVoo, docVoo, formVoo, camposVoo.selectDataPartida);
            if (pbData.html) {
                htmlVoo = pbData.html;
                docVoo = pbData.doc;
                formVoo = docVoo.querySelector('form') || formVoo;
                camposVoo = obterCamposFormularioVoo(docVoo, cidadeOrigemFallback);
            }
        }
    }

    const datas = extrairDatasDaTelaVoo(docVoo);
    const horarios = extrairHorariosDaTelaVoo(docVoo);

    return {
        urlVoo,
        htmlVoo,
        docVoo,
        datas,
        horarios
    };
}

function criarPainelViagem(alvoMontagem) {
    if (document.getElementById('char-assistente-viagem-painel')) return true;

    let cidadeAtual = detectarCidadeAtualConfiavel(document);
    const precisaBuscarCidadeAtual = !cidadeAtual;
    let personagemTemBanda = ehPaginaPersonagemProprio(document) ? detectarStatusBandaEmDocPersonagem(document) : null;
    let personagemEhTGH = detectarJogoTghEmDocumento(document);
    const jatoInfoInicial = detectarOpcoesJatoBloqueadasEmDocJato(document);
    let opcoesJatoBloqueadas = new Set(jatoInfoInicial.bloqueadas);
    let jatoCheckboxesAtivos = [];
    let promessaStatusBanda = null;
    const textoCidadeFallback = tUtils('Cidade atual', 'Current city');
    function obterCidadeExibicao() {
        return cidadeAtual || textoCidadeFallback;
    }
    let cidadesDisponiveis = extrairCidadesDaPagina(document, { permitirFallbackTamanho: ehPaginaCidadePropria() });
    let relogioCidadeCache = obterDiaHoraAtualCidade(document);

    function gerarDatasPadraoCidade(relogio) {
        const lista = [];
        let baseDate;
        if (relogio && relogio.dataIso) {
            const [y, m, d] = relogio.dataIso.split('-').map(n => parseInt(n, 10));
            baseDate = new Date(y, m - 1, d);
        } else {
            const agora = new Date();
            baseDate = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate());
        }
        for (let i = 0; i < 30; i++) {
            const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() + i);
            const txt = d.toLocaleDateString(localeUtils());
            lista.push({ value: txt, label: txt });
        }
        return lista;
    }

    const datasPadrao = gerarDatasPadraoCidade(relogioCidadeCache);

    const painel = document.createElement('div');
    painel.id = 'char-assistente-viagem-painel';
    painel.style.cssText = [
        'position:fixed',
        'bottom:16px',
        'right:16px',
        'z-index:2147483647',
        'width:328px',
        'max-width:calc(100vw - 32px)',
        'max-height:calc(100vh - 32px)',
        'overflow-y:auto',
        'background:#181b22',
        'color:#ffffff',
        'border:1px solid #3c4459',
        'border-radius:12px',
        'overflow-x:hidden',
        'font-family:"Segoe UI",system-ui,-apple-system,Arial,sans-serif',
        'font-size:12px',
        'box-shadow:0 12px 28px rgba(0,0,0,0.55)',
        'box-sizing:border-box'
    ].join(';');

    const cabecalho = document.createElement('div');
    cabecalho.classList?.add('pmw-shell-hdr');
    cabecalho.style.cssText = [
        'display:flex',
        'align-items:center',
        'justify-content:space-between',
        'gap:8px',
        'padding:9px 11px',
        'background:#232732',
        'border-bottom:1px solid #2e3442'
    ].join(';');

    const tituloWrap = document.createElement('div');
    tituloWrap.style.cssText = 'display:flex;align-items:center;gap:7px;min-width:0;';

    const dot = criarBadgeIconeModulo('✈️', '#38bdf8');

    const titulo = document.createElement('span');
    titulo.classList?.add('pmw-shell-title');
    titulo.textContent = tUtils('Char - Assistente de viagem', 'Char - Travel assistant');
    titulo.style.cssText = 'font-size:13px;font-weight:700;color:#ffffff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';

    const btnMin = document.createElement('button');
    btnMin.classList?.add('pmw-shell-btn', 'pmw-shell-min');
    btnMin.type = 'button';
    btnMin.textContent = '−';
    btnMin.title = tUtils('Minimizar ou expandir painel', 'Minimize or expand panel');
    btnMin.style.cssText = [
        'width:26px',
        'height:24px',
        'display:inline-flex',
        'align-items:center',
        'justify-content:center',
        'background:#2b303d',
        'color:#ffffff',
        'border:1px solid #3c4354',
        'border-radius:6px',
        'font-size:12px',
        'font-weight:700',
        'cursor:pointer'
    ].join(';');

    const btnFechar = document.createElement('button');
    btnFechar.classList?.add('pmw-shell-btn', 'pmw-shell-close');
    btnFechar.type = 'button';
    btnFechar.textContent = '×';
    btnFechar.title = tUtils('Fechar módulo', 'Close module');
    btnFechar.style.cssText = [
        'width:26px',
        'height:24px',
        'display:inline-flex',
        'align-items:center',
        'justify-content:center',
        'background:#3a1f24',
        'color:#fecdd3',
        'border:1px solid #7c3541',
        'border-radius:6px',
        'font-size:13px',
        'font-weight:700',
        'cursor:pointer'
    ].join(';');

    btnFechar.onclick = () => {
        if (instanciaAtiva && typeof instanciaAtiva.desmontar === 'function') {
            instanciaAtiva.desmontar();
        } else {
            desmontar();
        }
        if (typeof onFecharCallback === 'function') {
            onFecharCallback();
        }
    };

    const dirControles = document.createElement('div');
    dirControles.style.cssText = 'display:flex;align-items:center;gap:5px;flex-shrink:0;';
    dirControles.appendChild(btnMin);
    dirControles.appendChild(btnFechar);

    tituloWrap.appendChild(dot);
    tituloWrap.appendChild(titulo);
    cabecalho.appendChild(tituloWrap);
    cabecalho.appendChild(dirControles);

    const corpo = document.createElement('div');
    corpo.style.cssText = 'padding:11px 12px;';

    let minimizado = false;
    btnMin.onclick = () => {
        minimizado = !minimizado;
        corpo.style.display = minimizado ? 'none' : 'block';
        btnMin.textContent = minimizado ? '+' : '−';
    };

    const lblCidade = document.createElement('div');
    lblCidade.textContent = tUtils('Escolha a cidade para onde quer viajar:', 'Choose destination city:');
    lblCidade.style.cssText = 'font-size:11px;font-weight:600;color:#f3f4f6;margin-bottom:6px;';

    const selectCidade = document.createElement('select');
    selectCidade.style.cssText = [
        'width:100%',
        'padding:6px 8px',
        'background:#232733',
        'background-color:#232733',
        'color:#ffffff',
        'border:1px solid #4a536b',
        'border-radius:7px',
        'font-size:11px',
        'box-sizing:border-box'
    ].join(';');

    function popularSelectCidades(listaCidades) {
        const valorAnterior = selectCidade.value;
        selectCidade.innerHTML = '';

        const optTopo = document.createElement('option');
        optTopo.value = '';
        optTopo.textContent = tUtils('Selecione a cidade', 'Select city');
        optTopo.style.backgroundColor = '#232733';
        optTopo.style.color = '#ffffff';
        selectCidade.appendChild(optTopo);

        listaCidades.forEach(cidade => {
            const opt = document.createElement('option');
            opt.value = cidade;
            opt.textContent = cidade;
            opt.style.backgroundColor = '#232733';
            opt.style.color = '#ffffff';
            selectCidade.appendChild(opt);
        });

        if (valorAnterior && listaCidades.includes(valorAnterior)) {
            selectCidade.value = valorAnterior;
        }
    }

    popularSelectCidades(cidadesDisponiveis);

    function obterUrlBaseViagem() {
        return encontrarLinkCidadeMenu(document);
    }

    const temSelectCidadeNaPaginaAtual = Array.from(document.querySelectorAll('select')).some(
        sel => ehSelectCidadeValido(sel, ehPaginaCidadePropria())
    );

    const statusBox = document.createElement('div');
    statusBox.textContent = cidadeAtual
        ? fmtUtils('Cidade atual detectada: {c}', 'Detected current city: {c}', { c: cidadeAtual })
        : tUtils('Detectando cidade atual do personagem...', 'Detecting character\'s current city...');
    statusBox.style.cssText = [
        'background:#232836',
        'border:1px solid #394157',
        'border-left:3px solid #38bdf8',
        'border-radius:7px',
        'padding:6px 9px',
        'font-size:11px',
        'font-weight:600',
        'color:#ffffff'
    ].join(';');

    function sincronizarCidadeAtualNaUi(novaCidade) {
        if (!novaCidade) return;
        cidadeAtual = novaCidade;

        if (!viagemRodando && (!selectForma.value || selectForma.value === 'outros_veiculos' || /detectando|detecting|cidade atual/i.test(statusBox.textContent || ''))) {
            statusBox.textContent = fmtUtils('Cidade atual detectada: {c}', 'Detected current city: {c}', { c: cidadeAtual });
        }

        const spanBanda = boxOpcoesDinamicas.querySelector('[data-jato-tpl="banda"]');
        if (spanBanda) {
            spanBanda.textContent = fmtUtils('Trazer junto os membros da banda que estiverem em {c}', 'Bring along band members currently in {c}', { c: cidadeAtual });
        }
        const spanGangue = boxOpcoesDinamicas.querySelector('[data-jato-tpl="gangue"]');
        if (spanGangue) {
            spanGangue.textContent = fmtUtils('Trazer junto os membros da gangue que estiverem em {c}', 'Bring along gang members currently in {c}', { c: cidadeAtual });
        }
        const spanCriancas = boxOpcoesDinamicas.querySelector('[data-jato-tpl="criancas"]');
        if (spanCriancas) {
            spanCriancas.textContent = fmtUtils('Trazer junto as crianças que estiverem em {c} e seguindo os passageiros deste voo', 'Bring along children currently in {c} following passengers on this flight', { c: cidadeAtual });
        }
        const tituloVooEl = boxOpcoesDinamicas.querySelector('#cav-titulo-voo');
        if (tituloVooEl) {
            tituloVooEl.textContent = fmtUtils('Marcar voo padrão (Origem: {c}):', 'Book regular flight (Origin: {c}):', { c: cidadeAtual });
        }
    }

    function obterMotivoBloqueioOpcaoJato(signature) {
        if (!signature) return '';
        const bloqueadaPorBanda = personagemTemBanda === false && (signature === 'banda' || signature === 'groupies');
        const bloqueadaPorForm = opcoesJatoBloqueadas.has(signature);
        if (!bloqueadaPorBanda && !bloqueadaPorForm) return '';

        if (signature === 'banda') {
            return personagemEhTGH
                ? tUtils(
                    'Indisponível: este personagem não faz parte de uma banda/gangue.',
                    'Unavailable: this character is not in a gang/band.'
                )
                : tUtils(
                    'Indisponível: este personagem não faz parte de uma banda.',
                    'Unavailable: this character is not in a band.'
                );
        }
        if (signature === 'groupies') {
            return tUtils(
                'Indisponível: este personagem não faz parte de uma banda.',
                'Unavailable: this character is not in a band.'
            );
        }
        return tUtils('Opção indisponível para este personagem.', 'Option unavailable for this character.');
    }

    function aplicarEstadoBloqueioCheckboxesJato() {
        jatoCheckboxesAtivos.forEach(item => {
            const motivo = obterMotivoBloqueioOpcaoJato(item.signature);
            const bloqueado = Boolean(motivo);
            item.chk.disabled = bloqueado;
            if (bloqueado) {
                item.chk.checked = false;
                item.chk.style.cursor = 'not-allowed';
                item.label.style.opacity = '0.48';
                item.label.style.cursor = 'not-allowed';
                item.label.title = motivo;
                item.span.style.color = '#9ca3af';
            } else {
                item.chk.style.cursor = 'pointer';
                item.label.style.opacity = '';
                item.label.style.cursor = 'pointer';
                item.label.title = '';
                item.span.style.color = '';
            }
        });
    }

    function atualizarStatusBandaDeDocPersonagem(docChar) {
        if (!docChar) return;
        const ehTghAntes = personagemEhTGH;
        const detectadoTgh = detectarJogoTghEmDocumento(docChar);
        if (detectadoTgh !== null) {
            personagemEhTGH = detectadoTgh;
        }
        const detectado = detectarStatusBandaEmDocPersonagem(docChar);
        if (detectado !== null) {
            personagemTemBanda = detectado;
        }

        if (selectForma.value === 'jato_vip' && ehTghAntes !== personagemEhTGH) {
            const marcadasAntes = new Set(
                jatoCheckboxesAtivos.filter(i => i.chk.checked && !i.chk.disabled).map(i => i.signature)
            );
            renderizarConteudoForma('jato_vip');
            jatoCheckboxesAtivos.forEach(item => {
                if (!item.chk.disabled && marcadasAntes.has(item.signature)) {
                    item.chk.checked = true;
                }
            });
            return;
        }

        aplicarEstadoBloqueioCheckboxesJato();
    }

    function sincronizarStatusBandaEmBackground() {
        const precisaBanda = personagemTemBanda === null && !jatoInfoInicial.encontrouFormulario;
        const precisaJogo = personagemEhTGH === null;
        if (!precisaBanda && !precisaJogo) {
            aplicarEstadoBloqueioCheckboxesJato();
            return Promise.resolve();
        }
        if (promessaStatusBanda) return promessaStatusBanda;

        promessaStatusBanda = (async () => {
            try {
                const htmlChar = await buscarPaginaBackground(`${window.location.origin}/World/Popmundo.aspx/Character`);
                const docChar = parseHTML(htmlChar);
                atualizarStatusBandaDeDocPersonagem(docChar);
                if (!cidadeAtual) {
                    const cidChar = extrairCidadeDeDocPersonagem(docChar);
                    if (cidChar) sincronizarCidadeAtualNaUi(cidChar);
                }
            } catch (_) {
            } finally {
                promessaStatusBanda = null;
            }
        })();

        return promessaStatusBanda;
    }

    function atualizarRelogioCidadeDeDoc(docRef) {
        const novoRelogio = obterDiaHoraAtualCidade(docRef);
        if (novoRelogio) {
            relogioCidadeCache = novoRelogio;
        }
        return relogioCidadeCache;
    }

    if (!temSelectCidadeNaPaginaAtual || precisaBuscarCidadeAtual) {
        (async () => {
            try {
                let detectada = '';
                const htmlCid = await buscarPaginaBackground(obterUrlBaseViagem());
                const docCid = parseHTML(htmlCid);
                atualizarRelogioCidadeDeDoc(docCid);
                if (personagemEhTGH === null) {
                    const tghCid = detectarJogoTghEmDocumento(docCid);
                    if (tghCid !== null) {
                        personagemEhTGH = tghCid;
                        if (selectForma.value === 'jato_vip') {
                            renderizarConteudoForma('jato_vip');
                        }
                    }
                }
                const infoJatoCid = detectarOpcoesJatoBloqueadasEmDocJato(docCid);
                if (infoJatoCid.encontrouFormulario) {
                    opcoesJatoBloqueadas = new Set(infoJatoCid.bloqueadas);
                    aplicarEstadoBloqueioCheckboxesJato();
                }
                if (!temSelectCidadeNaPaginaAtual) {
                    const cidadesBg = extrairCidadesDaPagina(docCid, { permitirFallbackTamanho: true });
                    if (cidadesBg.length > 0) {
                        cidadesDisponiveis = cidadesBg;
                        popularSelectCidades(cidadesDisponiveis);
                    }
                }
                if (precisaBuscarCidadeAtual) {
                    detectada = extrairCidadeDeDocCidade(docCid);
                    if (!detectada) {
                        const htmlChar = await buscarPaginaBackground(`${window.location.origin}/World/Popmundo.aspx/Character`);
                        const docChar = parseHTML(htmlChar);
                        atualizarStatusBandaDeDocPersonagem(docChar);
                        detectada = extrairCidadeDeDocPersonagem(docChar);
                    }
                    if (detectada) {
                        sincronizarCidadeAtualNaUi(detectada);
                    } else if (!viagemRodando) {
                        statusBox.textContent = fmtUtils('Cidade atual detectada: {c}', 'Detected current city: {c}', { c: obterCidadeExibicao() });
                    }
                }
            } catch (_) {
                if (precisaBuscarCidadeAtual && !viagemRodando) {
                    statusBox.textContent = fmtUtils('Cidade atual detectada: {c}', 'Detected current city: {c}', { c: obterCidadeExibicao() });
                }
            }
        })();
    }

    const espaco = document.createElement('div');
    espaco.style.cssText = 'height:12px;';

    const lblForma = document.createElement('div');
    lblForma.textContent = tUtils('Escolha a forma da viagem:', 'Choose travel mode:');
    lblForma.style.cssText = 'font-size:11px;font-weight:600;color:#f3f4f6;margin-bottom:6px;';

    const selectForma = document.createElement('select');
    selectForma.style.cssText = [
        'width:100%',
        'padding:6px 8px',
        'background:#232733',
        'background-color:#232733',
        'color:#ffffff',
        'border:1px solid #4a536b',
        'border-radius:7px',
        'font-size:11px',
        'margin-bottom:10px',
        'box-sizing:border-box'
    ].join(';');

    const opcoesForma = [
        { value: '', label: tUtils('— Selecione a forma de viagem —', '— Select travel mode —') },
        { value: 'jato_vip', label: tUtils('Alugar Jato VIP', 'Charter VIP Jet') },
        { value: 'voo_padrao', label: tUtils('Marcar voo padrão', 'Book regular flight') },
        { value: 'outros_veiculos', label: tUtils('Outros veículos', 'Other vehicles') }
    ];

    opcoesForma.forEach(item => {
        const opt = document.createElement('option');
        opt.value = item.value;
        opt.textContent = item.label;
        opt.style.backgroundColor = '#232733';
        opt.style.color = '#ffffff';
        selectForma.appendChild(opt);
    });

    const boxOpcoesDinamicas = document.createElement('div');
    boxOpcoesDinamicas.style.cssText = [
        'display:none',
        'background:#1e2330',
        'border:1px solid #2f364a',
        'border-radius:9px',
        'padding:9px 10px',
        'margin-bottom:10px'
    ].join(';');

    const rodapeAssinatura = document.createElement('div');
    rodapeAssinatura.textContent = tUtils('Criado por Arcilio', 'Created by Arcilio');
    rodapeAssinatura.style.cssText = [
        'margin-top:8px',
        'text-align:center',
        'font-size:10px',
        'font-weight:600',
        'color:#9ca3af',
        'letter-spacing:0.3px'
    ].join(';');

    function criarBotaoViajar(textoBotao = tUtils('Viajar', 'Travel')) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = textoBotao;
        btn.style.cssText = [
            'width:100%',
            'margin-top:10px',
            'padding:7px 10px',
            'cursor:pointer',
            'background:#2563eb',
            'color:#ffffff',
            'border:1px solid #3b82f6',
            'border-radius:7px',
            'font-size:12px',
            'font-weight:700'
        ].join(';');
        return btn;
    }

    let atualizarHorariosVooAtivo = null;

    function renderizarConteudoForma(forma) {
        boxOpcoesDinamicas.innerHTML = '';
        atualizarHorariosVooAtivo = null;
        jatoCheckboxesAtivos = [];

        if (!forma) {
            boxOpcoesDinamicas.style.display = 'none';
            return;
        }

        boxOpcoesDinamicas.style.display = 'block';

        if (forma === 'jato_vip') {
            sincronizarStatusBandaEmBackground();
            const tituloJato = document.createElement('div');
            tituloJato.style.cssText = 'font-size:11px;font-weight:700;color:#7dd3fc;margin-bottom:8px;';

            const spanTituloJato = document.createElement('span');
            spanTituloJato.textContent = tUtils('Opções do Jato VIP: ', 'VIP Jet options: ');

            const spanAvisoDuasOpcoes = document.createElement('span');
            spanAvisoDuasOpcoes.textContent = tUtils('(Escolher somente duas opções)', '(Choose only two options)');
            spanAvisoDuasOpcoes.style.cssText = 'color:#f87171;font-weight:700;';

            tituloJato.appendChild(spanTituloJato);
            tituloJato.appendChild(spanAvisoDuasOpcoes);
            boxOpcoesDinamicas.appendChild(tituloJato);

            const opcoesComunsFinais = [
                {
                    text: tUtils('Dormir um pouco durante o voo', 'Get some sleep during the flight'),
                    signature: 'dormir'
                },
                {
                    text: tUtils('Fraternizar com o(a) comissário(a) de bordo', 'Fraternize with the flight attendant'),
                    signature: 'comissario'
                },
                {
                    text: tUtils('Aproveitar um filminho bacana', 'Enjoy a nice movie'),
                    signature: 'filminho'
                }
            ];

            const opcoesJato = personagemEhTGH === true
                ? [
                    {
                        tpl: 'gangue',
                        text: fmtUtils('Trazer junto os membros da gangue que estiverem em {c}', 'Bring along gang members currently in {c}', { c: obterCidadeExibicao() }),
                        signature: 'banda'
                    },
                    {
                        tpl: 'criancas',
                        text: fmtUtils('Trazer junto as crianças que estiverem em {c} e seguindo os passageiros deste voo', 'Bring along children currently in {c} following passengers on this flight', { c: obterCidadeExibicao() }),
                        signature: 'criancas'
                    },
                    ...opcoesComunsFinais
                ]
                : [
                    {
                        tpl: 'banda',
                        text: fmtUtils('Trazer junto os membros da banda que estiverem em {c}', 'Bring along band members currently in {c}', { c: obterCidadeExibicao() }),
                        signature: 'banda'
                    },
                    {
                        tpl: 'criancas',
                        text: fmtUtils('Trazer junto as crianças que estiverem em {c} e seguindo os passageiros deste voo', 'Bring along children currently in {c} following passengers on this flight', { c: obterCidadeExibicao() }),
                        signature: 'criancas'
                    },
                    {
                        text: tUtils('Convidar groupies/passar tempo conversando com fãs', 'Invite groupies / spend time chatting with fans'),
                        signature: 'groupies'
                    },
                    ...opcoesComunsFinais
                ];

            const itensCheckbox = [];

            opcoesJato.forEach((opcaoObj, idx) => {
                const label = document.createElement('label');
                label.style.cssText = [
                    'display:flex',
                    'align-items:flex-start',
                    'gap:7px',
                    'margin-bottom:6px',
                    'font-size:11px',
                    'line-height:1.35',
                    'color:#f3f4f6',
                    'cursor:pointer'
                ].join(';');

                const chk = document.createElement('input');
                chk.type = 'checkbox';
                chk.dataset.opcaoIndex = String(idx);
                chk.style.cssText = 'margin-top:2px;flex-shrink:0;cursor:pointer;';

                const span = document.createElement('span');
                if (opcaoObj.tpl) span.dataset.jatoTpl = opcaoObj.tpl;
                span.textContent = opcaoObj.text;

                label.appendChild(chk);
                label.appendChild(span);
                boxOpcoesDinamicas.appendChild(label);
                itensCheckbox.push({
                    chk,
                    label,
                    span,
                    index: idx,
                    text: opcaoObj.text,
                    signature: opcaoObj.signature
                });
            });

            jatoCheckboxesAtivos = itensCheckbox;
            aplicarEstadoBloqueioCheckboxesJato();

            const btnViajar = criarBotaoViajar(tUtils('Viajar', 'Travel'));
            btnViajar.onclick = async () => {
                if (viagemRodando) return;
                const cidadeDestino = selectCidade.value;
                if (!cidadeDestino) {
                    statusBox.textContent = tUtils('Selecione a cidade de destino.', 'Select the destination city.');
                    return;
                }

                const opcoesSelecionadas = itensCheckbox
                    .filter(item => !item.chk.disabled && item.chk.checked)
                    .map(item => ({
                        index: item.index,
                        text: item.text,
                        signature: item.signature
                    }));

                viagemRodando = true;
                btnViajar.disabled = true;
                btnViajar.textContent = tUtils('Fretando em plano de fundo...', 'Chartering in background...');
                statusBox.textContent = fmtUtils('Abrindo Cidade para {c}...', 'Opening City for {c}...', { c: cidadeDestino });

                try {
                    const urlCidade = encontrarLinkCidadeMenu(document);
                    let htmlCidade = await buscarPaginaBackground(urlCidade);
                    let docCidade = parseHTML(htmlCidade);

                    const selectCidadeDireito = encontrarSelectCidadeDireito(docCidade) || encontrarSelectCidadeDireito(document);
                    if (selectCidadeDireito && preencherSelectDestinoPorNome(selectCidadeDireito, cidadeDestino)) {
                        const formCidade = selectCidadeDireito.closest('form') || docCidade.querySelector('form');
                        if (formCidade) {
                            const pbCidade = await dispararPostbackSelectSeNecessario(urlCidade, docCidade, formCidade, selectCidadeDireito);
                            if (pbCidade.html) {
                                htmlCidade = pbCidade.html;
                                docCidade = pbCidade.doc;
                            } else {
                                const bodyCidade = coletarDadosFormulario(docCidade, formCidade);
                                bodyCidade.set(selectCidadeDireito.getAttribute('name') || selectCidadeDireito.id, selectCidadeDireito.value);
                                const triggerCidade = formCidade.querySelector('input[type="submit"], button[type="submit"]') || encontrarBotaoPorTextoOuPadrao(
                                    docCidade,
                                    ['ir', 'go', 'selecionar', 'select', 'viajar', 'travel'],
                                    ['btnGo', 'btnSelect', 'btnTravel']
                                );
                                if (triggerCidade && triggerCidade.getAttribute('name')) {
                                    bodyCidade.set(triggerCidade.getAttribute('name'), triggerCidade.getAttribute('value') || 'Go');
                                }
                                await sleep(DELAY_COMPANHIA_MS);
                                htmlCidade = await enviarFormularioBackground(urlCidade, bodyCidade);
                                docCidade = parseHTML(htmlCidade);
                            }
                        }
                    }

                    statusBox.textContent = fmtUtils('Indo para Alugar Jato VIP ({c})...', 'Going to Charter VIP Jet ({c})...', { c: cidadeDestino });
                    const urlJato = encontrarLinkJatoVip(docCidade) || encontrarLinkJatoVip(document);
                    if (!urlJato) {
                        throw new Error(tUtils('Link "Alugar Jato VIP" não encontrado no menu.', '"Charter VIP Jet" link not found in menu.'));
                    }

                    await sleep(DELAY_COMPANHIA_MS);
                    const htmlJato = await buscarPaginaBackground(urlJato);
                    const docJato = parseHTML(htmlJato);
                    const formJato = docJato.querySelector('form');
                    if (!formJato) {
                        throw new Error(tUtils('Formulário "Fretar Jato privado" não encontrado.', '"Charter private jet" form not found.'));
                    }

                    aplicarOpcoesJatoVipNoDocumento(docJato, formJato, opcoesSelecionadas);

                    const btnFretar = encontrarBotaoPorTextoOuPadrao(
                        docJato,
                        ['fretar jato privado', 'fretar jato vip', 'fretar', 'charter', 'private jet', 'jato'],
                        ['btnCharter', 'btnJet', 'btnPrivateJet']
                    );

                    const bodyJato = coletarDadosFormulario(docJato, formJato);
                    if (btnFretar && btnFretar.getAttribute('name')) {
                        bodyJato.set(btnFretar.getAttribute('name'), btnFretar.getAttribute('value') || 'Fretar Jato privado');
                    }

                    await sleep(DELAY_COMPANHIA_MS);
                    await enviarFormularioBackground(urlJato, bodyJato);

                    statusBox.textContent = fmtUtils('Jato VIP fretado para {c}.', 'VIP Jet chartered to {c}.', { c: cidadeDestino });
                    alert(tUtils('Fretou com sucesso um Jato VIP', 'Successfully chartered a VIP Jet'));
                } catch (err) {
                    statusBox.textContent = fmtUtils('Erro ao fretar Jato VIP: {err}', 'Error chartering VIP Jet: {err}', { err: err.message });
                } finally {
                    viagemRodando = false;
                    btnViajar.disabled = false;
                    btnViajar.textContent = tUtils('Viajar', 'Travel');
                }
            };

            boxOpcoesDinamicas.appendChild(btnViajar);
            return;
        }

        if (forma === 'voo_padrao') {
            const tituloVoo = document.createElement('div');
            tituloVoo.id = 'cav-titulo-voo';
            tituloVoo.textContent = fmtUtils('Marcar voo padrão (Origem: {c}):', 'Book regular flight (Origin: {c}):', { c: obterCidadeExibicao() });
            tituloVoo.style.cssText = 'font-size:11px;font-weight:700;color:#c4b5fd;margin-bottom:8px;';
            boxOpcoesDinamicas.appendChild(tituloVoo);

            const lblData = document.createElement('div');
            lblData.textContent = tUtils('Data:', 'Date:');
            lblData.style.cssText = 'font-size:11px;font-weight:600;color:#f3f4f6;margin-bottom:4px;';

            const selectData = document.createElement('select');
            selectData.style.cssText = [
                'width:100%',
                'padding:5px 7px',
                'background:#232733',
                'background-color:#232733',
                'color:#ffffff',
                'border:1px solid #4a536b',
                'border-radius:7px',
                'font-size:11px',
                'margin-bottom:8px',
                'box-sizing:border-box'
            ].join(';');

            function popularSelectDatas(listaDatas) {
                const valorAnterior = selectData.value;
                selectData.innerHTML = '';
                listaDatas.forEach(d => {
                    const opt = document.createElement('option');
                    opt.value = d.value;
                    opt.textContent = d.label;
                    opt.style.backgroundColor = '#232733';
                    opt.style.color = '#ffffff';
                    selectData.appendChild(opt);
                });
                if (valorAnterior && listaDatas.some(item => item.value === valorAnterior)) {
                    selectData.value = valorAnterior;
                }
            }

            const lblHora = document.createElement('div');
            lblHora.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:6px;font-size:11px;font-weight:600;color:#f3f4f6;margin-bottom:4px;';
            const spanLblHora = document.createElement('span');
            spanLblHora.textContent = tUtils('Horário:', 'Time:');
            const spanHoraCidade = document.createElement('span');
            spanHoraCidade.id = 'cav-relogio-cidade';
            spanHoraCidade.style.cssText = 'font-size:10px;font-weight:500;color:#94a3b8;';
            lblHora.appendChild(spanLblHora);
            lblHora.appendChild(spanHoraCidade);

            const selectHora = document.createElement('select');
            selectHora.style.cssText = [
                'width:100%',
                'padding:5px 7px',
                'background:#232733',
                'background-color:#232733',
                'color:#ffffff',
                'border:1px solid #4a536b',
                'border-radius:7px',
                'font-size:11px',
                'box-sizing:border-box'
            ].join(';');

            let ultimosHorariosBrutos = [...HORARIOS_VOO_PADRAO];

            function popularSelectHorarios(listaHorarios, opcoes = {}) {
                if (Array.isArray(listaHorarios) && listaHorarios.length > 0) {
                    ultimosHorariosBrutos = [...listaHorarios];
                }
                const relogioAtual = atualizarRelogioCidadeDeDoc(document) || relogioCidadeCache;
                spanHoraCidade.textContent = relogioAtual
                    ? fmtUtils('Agora na cidade: {h}', 'City time now: {h}', { h: relogioAtual.texto })
                    : '';

                const valorAnterior = selectHora.value;
                selectHora.innerHTML = '';

                let primeiroDisponivel = '';
                let selecaoAnteriorDisponivel = false;

                ultimosHorariosBrutos.forEach(hora => {
                    const passou = horarioVooJaPassou(hora, selectData.value, relogioAtual);
                    const opt = document.createElement('option');
                    opt.value = hora;
                    opt.textContent = passou
                        ? fmtUtils('{h} (já passou)', '{h} (passed)', { h: hora })
                        : hora;
                    opt.disabled = passou;
                    opt.style.backgroundColor = '#232733';
                    opt.style.color = passou ? '#6b7280' : '#ffffff';
                    selectHora.appendChild(opt);

                    if (!passou) {
                        if (!primeiroDisponivel) primeiroDisponivel = hora;
                        if (valorAnterior && valorAnterior === hora) {
                            selecaoAnteriorDisponivel = true;
                        }
                    }
                });

                if (selecaoAnteriorDisponivel) {
                    selectHora.value = valorAnterior;
                } else if (primeiroDisponivel) {
                    selectHora.value = primeiroDisponivel;
                } else if (opcoes.autoAvancarDataSemHorarios && selectData.options && selectData.options.length > 1) {
                    const idxAtual = selectData.selectedIndex >= 0 ? selectData.selectedIndex : 0;
                    if (idxAtual + 1 < selectData.options.length) {
                        selectData.selectedIndex = idxAtual + 1;
                        selectData.value = selectData.options[idxAtual + 1].value;
                        popularSelectHorarios(ultimosHorariosBrutos, { autoAvancarDataSemHorarios: false });
                    }
                }
            }

            const datasNaTelaAtual = extrairDatasDaTelaVoo(document);
            const horariosNaTelaAtual = extrairHorariosDaTelaVoo(document);
            popularSelectDatas(datasNaTelaAtual.length > 0 ? datasNaTelaAtual : gerarDatasPadraoCidade(atualizarRelogioCidadeDeDoc(document) || relogioCidadeCache));
            popularSelectHorarios(horariosNaTelaAtual.length > 0 ? horariosNaTelaAtual : HORARIOS_VOO_PADRAO, { autoAvancarDataSemHorarios: true });

            async function lerHorariosAtualizados() {
                if (viagemRodando) return;
                const cidadeDestinoAtual = selectCidade.value;
                const dataAtualEscolhida = selectData.value;
                statusBox.textContent = cidadeDestinoAtual
                    ? fmtUtils('Lendo horários de voo para {c}...', 'Reading flight times for {c}...', { c: cidadeDestinoAtual })
                    : tUtils('Lendo horários disponíveis do voo padrão...', 'Reading available regular flight times...');

                try {
                    const sync = await sincronizarDadosVooEmBackground(
                        document,
                        cidadeDestinoAtual,
                        dataAtualEscolhida,
                        obterCidadeExibicao()
                    );
                    if (sync.docVoo) {
                        atualizarRelogioCidadeDeDoc(sync.docVoo);
                    }
                    if (sync.datas.length > 0) {
                        popularSelectDatas(sync.datas);
                    }
                    if (sync.horarios.length > 0) {
                        popularSelectHorarios(sync.horarios);
                        const horariosDisponiveis = Array.from(selectHora.options || [])
                            .filter(o => !o.disabled)
                            .map(o => o.value);
                        statusBox.textContent = horariosDisponiveis.length > 0
                            ? fmtUtils('Horários disponíveis ({h}).', 'Available times ({h}).', { h: horariosDisponiveis.join(', ') })
                            : tUtils('Todos os horários desta data já passaram.', 'All flight times for this date have already passed.');
                    } else {
                        popularSelectHorarios(HORARIOS_VOO_PADRAO);
                        statusBox.textContent = fmtUtils('Cidade atual detectada: {c}', 'Detected current city: {c}', { c: obterCidadeExibicao() });
                    }
                } catch (_) {
                    popularSelectHorarios(HORARIOS_VOO_PADRAO);
                    statusBox.textContent = fmtUtils('Cidade atual detectada: {c}', 'Detected current city: {c}', { c: obterCidadeExibicao() });
                }
            }

            atualizarHorariosVooAtivo = lerHorariosAtualizados;
            selectData.onchange = () => {
                popularSelectHorarios(ultimosHorariosBrutos, { autoAvancarDataSemHorarios: false });
                lerHorariosAtualizados();
            };
            lerHorariosAtualizados();

            const btnViajar = criarBotaoViajar(tUtils('Viajar', 'Travel'));
            btnViajar.onclick = async () => {
                if (viagemRodando) return;
                const cidadeDestino = selectCidade.value;
                if (!cidadeDestino) {
                    statusBox.textContent = tUtils('Selecione a cidade de destino.', 'Select the destination city.');
                    return;
                }

                const optHoraSelecionada = Array.from(selectHora.options || []).find(o => o.value === selectHora.value) || null;
                if (!selectHora.value || !optHoraSelecionada || optHoraSelecionada.disabled || horarioVooJaPassou(selectHora.value, selectData.value, atualizarRelogioCidadeDeDoc(document) || relogioCidadeCache)) {
                    statusBox.textContent = tUtils(
                        'Este horário de voo já passou na cidade atual. Selecione um horário futuro ou a próxima data.',
                        'This flight time has already passed in the current city. Select a future time or the next date.'
                    );
                    return;
                }

                const dataEscolhida = selectData.value;
                const horaEscolhida = selectHora.value;

                viagemRodando = true;
                btnViajar.disabled = true;
                btnViajar.textContent = tUtils('Comprando passagem...', 'Booking ticket...');
                statusBox.textContent = fmtUtils('Abrindo Cidade ({c}) em plano de fundo...', 'Opening City ({c}) in background...', { c: cidadeDestino });

                try {
                    const urlCidade = encontrarLinkCidadeMenu(document);
                    let htmlCidade = await buscarPaginaBackground(urlCidade);
                    let docCidade = parseHTML(htmlCidade);

                    const selectCidadeSidebar = encontrarSelectCidadeDireito(docCidade);

                    if (selectCidadeSidebar && preencherSelectDestinoPorNome(selectCidadeSidebar, cidadeDestino)) {
                        const formCidade = selectCidadeSidebar.closest('form') || docCidade.querySelector('form');
                        if (formCidade) {
                            const pbCidade = await dispararPostbackSelectSeNecessario(urlCidade, docCidade, formCidade, selectCidadeSidebar);
                            if (pbCidade.html) {
                                htmlCidade = pbCidade.html;
                                docCidade = pbCidade.doc;
                            } else {
                                const bodyCidade = coletarDadosFormulario(docCidade, formCidade);
                                bodyCidade.set(selectCidadeSidebar.getAttribute('name') || selectCidadeSidebar.id, selectCidadeSidebar.value);
                                const triggerCidade = formCidade.querySelector('input[type="submit"], button[type="submit"]') || encontrarBotaoPorTextoOuPadrao(
                                    docCidade,
                                    ['ir', 'go', 'selecionar', 'select', 'viajar', 'travel'],
                                    ['btnGo', 'btnSelect', 'btnTravel']
                                );
                                if (triggerCidade && triggerCidade.getAttribute('name')) {
                                    bodyCidade.set(triggerCidade.getAttribute('name'), triggerCidade.getAttribute('value') || 'Go');
                                }
                                await sleep(DELAY_COMPANHIA_MS);
                                htmlCidade = await enviarFormularioBackground(urlCidade, bodyCidade);
                                docCidade = parseHTML(htmlCidade);
                            }
                        }
                    }

                    statusBox.textContent = fmtUtils('Indo para Marcar voo padrão ({c})...', 'Going to Book regular flight ({c})...', { c: cidadeDestino });
                    const urlVooPadrao = encontrarLinkVooPadrao(docCidade) || encontrarLinkVooPadrao(document);
                    if (!urlVooPadrao) {
                        throw new Error(tUtils('Link de "Marcar voo padrão" não encontrado.', '"Book regular flight" link not found.'));
                    }

                    await sleep(DELAY_COMPANHIA_MS);
                    let htmlVoo = await buscarPaginaBackground(urlVooPadrao);
                    let docVoo = parseHTML(htmlVoo);
                    let formVoo = docVoo.querySelector('form');
                    if (!formVoo) {
                        throw new Error(tUtils('Formulário "Marcar voo" não encontrado.', '"Book flight" form not found.'));
                    }

                    let camposVoo = obterCamposFormularioVoo(docVoo, obterCidadeExibicao());
                    const cidadePartidaEfetiva = camposVoo.cidadeAtual;

                    if (camposVoo.selectCidadePartida && cidadePartidaEfetiva && !/cidade atual|current city/i.test(cidadePartidaEfetiva)) {
                        preencherSelectDestinoPorNome(camposVoo.selectCidadePartida, cidadePartidaEfetiva);
                        const pbCid = await dispararPostbackSelectSeNecessario(urlVooPadrao, docVoo, formVoo, camposVoo.selectCidadePartida);
                        if (pbCid.html) {
                            htmlVoo = pbCid.html;
                            docVoo = pbCid.doc;
                            formVoo = docVoo.querySelector('form') || formVoo;
                            camposVoo = obterCamposFormularioVoo(docVoo, cidadePartidaEfetiva);
                        }
                    }

                    if (camposVoo.selectDataPartida) {
                        const okData = selecionarPorVariacoes(camposVoo.selectDataPartida, gerarVariacoesData(dataEscolhida));
                        if (!okData) {
                            throw new Error(fmtUtils('Data ({d}) não encontrada na 2ª caixa de partida.', 'Date ({d}) not found in departure date box.', { d: dataEscolhida }));
                        }
                        const pbData = await dispararPostbackSelectSeNecessario(urlVooPadrao, docVoo, formVoo, camposVoo.selectDataPartida);
                        if (pbData.html) {
                            htmlVoo = pbData.html;
                            docVoo = pbData.doc;
                            formVoo = docVoo.querySelector('form') || formVoo;
                            camposVoo = obterCamposFormularioVoo(docVoo, cidadePartidaEfetiva);
                            selecionarPorVariacoes(camposVoo.selectDataPartida, gerarVariacoesData(dataEscolhida));
                        }
                    }

                    if (camposVoo.selectHoraPartida) {
                        const horariosReais = extrairHorariosDaTelaVoo(docVoo);
                        if (horariosReais.length > 0) {
                            popularSelectHorarios(horariosReais);
                        }
                        const okHora = selecionarPorVariacoes(camposVoo.selectHoraPartida, gerarVariacoesHora(horaEscolhida));
                        if (!okHora) {
                            throw new Error(fmtUtils('Hora ({h}) não encontrada na 3ª caixa de partida.', 'Time ({h}) not found in departure time box.', { h: horaEscolhida }));
                        }
                        const pbHora = await dispararPostbackSelectSeNecessario(urlVooPadrao, docVoo, formVoo, camposVoo.selectHoraPartida);
                        if (pbHora.html) {
                            htmlVoo = pbHora.html;
                            docVoo = pbHora.doc;
                            formVoo = docVoo.querySelector('form') || formVoo;
                            camposVoo = obterCamposFormularioVoo(docVoo, cidadePartidaEfetiva);
                            selecionarPorVariacoes(camposVoo.selectHoraPartida, gerarVariacoesHora(horaEscolhida));
                        }
                    }

                    if (camposVoo.selectDestino) {
                        preencherSelectDestinoPorNome(camposVoo.selectDestino, cidadeDestino);
                    }

                    const btnVerPassagem = encontrarBotaoPorTextoOuPadrao(
                        docVoo,
                        ['ver passagem', 'ver passagens', 'buscar', 'search', 'find', 'flight', 'voo'],
                        ['btnSearch', 'btnFind', 'btnFlight', 'btnShow']
                    );
                    if (!btnVerPassagem) {
                        throw new Error(tUtils('Botão "Ver passagem" não encontrado.', '"Find flight" button not found.'));
                    }

                    statusBox.textContent = fmtUtils('Buscando passagem para {c}...', 'Searching ticket to {c}...', { c: cidadeDestino });
                    const bodyVer = coletarDadosFormulario(docVoo, formVoo);
                    const nomeVer = btnVerPassagem.getAttribute('name');
                    if (nomeVer) {
                        bodyVer.set(nomeVer, btnVerPassagem.getAttribute('value') || 'Ver passagem');
                    }

                    await sleep(DELAY_COMPANHIA_MS);
                    const htmlPassagens = await enviarFormularioBackground(urlVooPadrao, bodyVer);
                    const docPassagens = parseHTML(htmlPassagens);
                    const formComprar = docPassagens.querySelector('form') || formVoo;

                    const btnComprar = encontrarBotaoPorTextoOuPadrao(
                        docPassagens,
                        ['comprar passagem', 'comprar', 'buy', 'purchase', 'book'],
                        ['btnBuy', 'btnPurchase', 'btnBook']
                    );
                    if (!btnComprar) {
                        throw new Error(tUtils('Botão "Comprar passagem" não encontrado na janela de passagens.', '"Buy ticket" button not found on tickets page.'));
                    }

                    statusBox.textContent = fmtUtils('Comprando passagem para {c}...', 'Buying ticket to {c}...', { c: cidadeDestino });
                    const bodyComprar = coletarDadosFormulario(docPassagens, formComprar);
                    const nomeComprar = btnComprar.getAttribute('name');
                    if (nomeComprar) {
                        bodyComprar.set(nomeComprar, btnComprar.getAttribute('value') || 'Comprar passagem');
                    }

                    await sleep(DELAY_COMPANHIA_MS);
                    await enviarFormularioBackground(urlVooPadrao, bodyComprar);

                    statusBox.textContent = fmtUtils('Passagem comprada para {c} ({d} {h}).', 'Ticket purchased to {c} ({d} {h}).', { c: cidadeDestino, d: dataEscolhida, h: horaEscolhida });
                    alert(tUtils('Comprou com sucesso uma passagem de voo padrão', 'Successfully bought a regular flight ticket'));
                } catch (err) {
                    statusBox.textContent = fmtUtils('Erro no voo padrão: {err}', 'Regular flight error: {err}', { err: err.message });
                } finally {
                    viagemRodando = false;
                    btnViajar.disabled = false;
                    btnViajar.textContent = tUtils('Viajar', 'Travel');
                }
            };

            boxOpcoesDinamicas.appendChild(lblData);
            boxOpcoesDinamicas.appendChild(selectData);
            boxOpcoesDinamicas.appendChild(lblHora);
            boxOpcoesDinamicas.appendChild(selectHora);
            boxOpcoesDinamicas.appendChild(btnViajar);
            return;
        }

        if (forma === 'outros_veiculos') {
            const infoVeiculo = document.createElement('div');
            infoVeiculo.textContent = tUtils('Modo: Outros veículos (Pé na estrada!).', 'Mode: Other vehicles (Hit the road!).');
            infoVeiculo.style.cssText = 'font-size:11px;font-weight:700;color:#34d399;margin-bottom:4px;';

            const btnViajar = criarBotaoViajar(tUtils('Viajar', 'Travel'));
            btnViajar.onclick = async () => {
                if (viagemRodando) return;
                const cidadeDestino = selectCidade.value;
                if (!cidadeDestino) {
                    statusBox.textContent = tUtils('Selecione a cidade de destino.', 'Select the destination city.');
                    return;
                }

                viagemRodando = true;
                btnViajar.disabled = true;
                btnViajar.textContent = tUtils('Pegando a estrada...', 'Hitting the road...');
                statusBox.textContent = fmtUtils('Abrindo Cidade para {c}...', 'Opening City for {c}...', { c: cidadeDestino });

                try {
                    const urlCidade = encontrarLinkCidadeMenu(document);
                    let htmlCidade = await buscarPaginaBackground(urlCidade);
                    let docCidade = parseHTML(htmlCidade);

                    const selectCidadeDireito = encontrarSelectCidadeDireito(docCidade) || encontrarSelectCidadeDireito(document);
                    if (selectCidadeDireito && preencherSelectDestinoPorNome(selectCidadeDireito, cidadeDestino)) {
                        const formCidade = selectCidadeDireito.closest('form') || docCidade.querySelector('form');
                        if (formCidade) {
                            const pbCidade = await dispararPostbackSelectSeNecessario(urlCidade, docCidade, formCidade, selectCidadeDireito);
                            if (pbCidade.html) {
                                htmlCidade = pbCidade.html;
                                docCidade = pbCidade.doc;
                            } else {
                                const bodyCidade = coletarDadosFormulario(docCidade, formCidade);
                                bodyCidade.set(selectCidadeDireito.getAttribute('name') || selectCidadeDireito.id, selectCidadeDireito.value);
                                const triggerCidade = formCidade.querySelector('input[type="submit"], button[type="submit"]') || encontrarBotaoPorTextoOuPadrao(
                                    docCidade,
                                    ['ir', 'go', 'selecionar', 'select', 'viajar', 'travel'],
                                    ['btnGo', 'btnSelect', 'btnTravel']
                                );
                                if (triggerCidade && triggerCidade.getAttribute('name')) {
                                    bodyCidade.set(triggerCidade.getAttribute('name'), triggerCidade.getAttribute('value') || 'Go');
                                }
                                await sleep(DELAY_COMPANHIA_MS);
                                htmlCidade = await enviarFormularioBackground(urlCidade, bodyCidade);
                                docCidade = parseHTML(htmlCidade);
                            }
                        }
                    }

                    statusBox.textContent = fmtUtils('Indo para Outros veículos ({c})...', 'Going to Other vehicles ({c})...', { c: cidadeDestino });
                    const urlOutrosVeiculos = encontrarLinkOutrosVeiculos(docCidade) || encontrarLinkOutrosVeiculos(document);
                    if (!urlOutrosVeiculos) {
                        throw new Error(tUtils('Link "Outros veículos" não encontrado no menu.', '"Other vehicles" link not found in menu.'));
                    }

                    await sleep(DELAY_COMPANHIA_MS);
                    const htmlVeiculo = await buscarPaginaBackground(urlOutrosVeiculos);
                    const docVeiculo = parseHTML(htmlVeiculo);
                    const formVeiculo = docVeiculo.querySelector('form');
                    if (!formVeiculo) {
                        throw new Error(tUtils('Formulário do veículo não encontrado.', 'Vehicle form not found.'));
                    }

                    const btnEstrada = encontrarBotaoPorTextoOuPadrao(
                        docVeiculo,
                        ['pé na estrada!', 'pé na estrada', 'pe na estrada', 'road', 'drive', 'travel'],
                        ['btnRoad', 'btnTravel', 'btnDrive']
                    );
                    if (!btnEstrada) {
                        throw new Error(tUtils('Botão "Pé na estrada!" não encontrado.', '"Hit the road!" button not found.'));
                    }

                    const bodyVeiculo = coletarDadosFormulario(docVeiculo, formVeiculo);
                    if (btnEstrada.getAttribute('name')) {
                        bodyVeiculo.set(btnEstrada.getAttribute('name'), btnEstrada.getAttribute('value') || 'Pé na estrada!');
                    }

                    await sleep(DELAY_COMPANHIA_MS);
                    await enviarFormularioBackground(urlOutrosVeiculos, bodyVeiculo);

                    statusBox.textContent = fmtUtils('Viagem para {c} iniciada (Pé na estrada!).', 'Travel to {c} started (Hit the road!).', { c: cidadeDestino });
                    alert(tUtils('A viagem será realizada com o veículo selecionado.', 'Travel will take place with the selected vehicle.'));
                } catch (err) {
                    statusBox.textContent = fmtUtils('Erro em Outros veículos: {err}', 'Other vehicles error: {err}', { err: err.message });
                } finally {
                    viagemRodando = false;
                    btnViajar.disabled = false;
                    btnViajar.textContent = tUtils('Viajar', 'Travel');
                }
            };

            boxOpcoesDinamicas.appendChild(infoVeiculo);
            boxOpcoesDinamicas.appendChild(btnViajar);
        }
    }

    selectCidade.onchange = () => {
        if (selectForma.value === 'voo_padrao' && typeof atualizarHorariosVooAtivo === 'function') {
            atualizarHorariosVooAtivo();
        }
    };

    selectForma.onchange = () => {
        renderizarConteudoForma(selectForma.value);
    };

    corpo.appendChild(lblCidade);
    corpo.appendChild(selectCidade);
    corpo.appendChild(espaco);
    corpo.appendChild(lblForma);
    corpo.appendChild(selectForma);
    corpo.appendChild(boxOpcoesDinamicas);
    corpo.appendChild(statusBox);
    corpo.appendChild(rodapeAssinatura);

    painel.appendChild(cabecalho);
    painel.appendChild(corpo);

    alvoMontagem.appendChild(painel);
    return true;
}

    function desmontar() {
        viagemRodando = false;
        const painel = document.getElementById('char-assistente-viagem-painel');
        if (painel && painel.parentNode) {
            painel.parentNode.removeChild(painel);
        }
        instanciaAtiva = null;
    }

    function montar(opcoes = {}) {
        desmontar();
        onFecharCallback = typeof opcoes.onFechar === 'function' ? opcoes.onFechar : null;

        const alvoMontagem = document.body || document.documentElement;
        if (!alvoMontagem) return null;

        criarPainelViagem(alvoMontagem);

        const controlador = {
            desmontar() {
                desmontar();
            }
        };

        instanciaAtiva = controlador;
        return controlador;
    }

    return {
        id: 'char-assistente-viagem',
        get nome() {
            return tUtils('Char - Assistente de viagem', 'Char - Travel assistant');
        },
        get descricao() {
            return tUtils(
                'Automatiza o deslocamento entre cidades em segundo plano via Jato VIP, voo padrão ou outros veículos.',
                'Automates city travel in the background via VIP Jet, regular flight, or other vehicles.'
            );
        },
        corDestaque: '#38bdf8',
        montar,
        desmontar
    };
}
