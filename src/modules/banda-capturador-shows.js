import { parseHTML } from '../core/dom.js';
import { criarJanelaModuloDireita } from '../core/window.js';
import { tUtils, fmtUtils } from '../core/i18n.js';
import { fetchComFilaGlobal } from '../core/request-queue.js';
import { lerTemaUtils } from '../core/theme.js';

// =========================================================================
// MÓDULO ISOLADO 1: Banda - Capturador de shows (janela própria à direita)
// =========================================================================
export function criarModuloCapturadorShows() {
    const ATRASO_MS = 1500;
    const QTD_MIN = 1;
    const QTD_MAX = 1000;
    const KEY_SHOWS = 'popmundo_shows_capturados_v1';
    const KEY_FILA = 'popmundo_fila_captura_v1';
    const KEY_BLOQUEIO_CAPTURAR = 'popmundo_capturar_bloqueado_v1';
    const ID_JANELA_MODULO = 'popmundo-modulo-capturador-shows';

    const ABA_ID = `aba_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    let ultimaVersaoFilaVista = null;
    let instanciaAtiva = null;

    function lerValor(chave, padrao) {
        try {
            if (typeof GM_getValue === 'function') {
                const val = GM_getValue(chave, null);
                if (val !== null && val !== undefined) return val;
            }
        } catch (e) {}
        try {
            const ls = localStorage.getItem(chave);
            if (ls !== null) return ls;
        } catch (e) {}
        return padrao;
    }

    function gravarValor(chave, valor) {
        try {
            if (typeof GM_setValue === 'function') {
                GM_setValue(chave, valor);
            }
        } catch (e) {}
        try {
            localStorage.setItem(chave, valor);
        } catch (e) {}
    }

    function normalizarQuantidade(valorBruto) {
        const parsed = parseInt(valorBruto, 10);
        if (Number.isNaN(parsed)) return 20;
        return Math.min(QTD_MAX, Math.max(QTD_MIN, parsed));
    }

    function isCapturarBloqueado() {
        const raw = lerValor(KEY_BLOQUEIO_CAPTURAR, 'false');
        return raw === true || String(raw).toLowerCase() === 'true';
    }

    function definirCapturarBloqueado(bloqueado) {
        gravarValor(KEY_BLOQUEIO_CAPTURAR, bloqueado ? 'true' : 'false');
    }

    function limparTextoLocal(el) {
        return el ? el.textContent.replace(/\s+/g, ' ').trim() : '';
    }

    function obterEstrelas(container) {
        if (!container) return '';
        const divEstrelas = container.querySelector('div[title*="estrelas"], div[title*="stars"], [title*="estrelas"], [title*="stars"]');
        if (divEstrelas && divEstrelas.getAttribute('title')) {
            return divEstrelas.getAttribute('title').replace(/\s+(?:de\s+5\s+estrelas|of\s+5\s+stars)/i, '').trim();
        }
        const mDraw = /drawStarCount\([^,]+,[^,]+,[^,]+,\s*["']([^"']+)["']/i.exec(String(container.innerHTML || ''));
        if (mDraw && mDraw[1]) {
            return mDraw[1].replace(/\s+(?:de\s+5\s+estrelas|of\s+5\s+stars)/i, '').trim();
        }
        return limparTextoLocal(container);
    }

    function encontrarCelulaPorRotulo(containerSeletor, rotulosAlvo) {
        const alvos = (Array.isArray(rotulosAlvo) ? rotulosAlvo : [rotulosAlvo])
            .map(r => String(r || '').replace(/:$/, '').trim().toLowerCase());
        const roots = document.querySelectorAll(containerSeletor);
        for (const root of roots) {
            const linhas = root.querySelectorAll('tr');
            for (const tr of linhas) {
                const cells = tr.querySelectorAll('td, th');
                if (cells.length >= 2) {
                    const rotulo = limparTextoLocal(cells[0]).replace(/:$/, '').trim().toLowerCase();
                    if (alvos.includes(rotulo)) {
                        return cells[1];
                    }
                }
            }
        }
        return null;
    }

    function obterValorPorRotulo(containerSeletor, rotuloAlvo) {
        return limparTextoLocal(encontrarCelulaPorRotulo(containerSeletor, rotuloAlvo));
    }

    function extrairResenhaSetlist() {
        const boxSetlist = document.querySelector('[id$="_divSetlistRating"], #ctl00_cphLeftColumn_ctl01_divSetlistRating');
        const celulaNota = boxSetlist?.querySelector('td:last-child')
            || encontrarCelulaPorRotulo('#ppm-content .box table, #ppm-content .box, .box table, table', ['Resenha do setlist', 'Setlist review', 'Setlist rating']);
        return obterEstrelas(celulaNota);
    }

    function extrairCriticaCurta() {
        let musicasTocadas = '';
        let notaShow = '';
        const caixas = document.querySelectorAll('#ppm-content .box, .box');
        for (const box of caixas) {
            const h2 = box.querySelector('h2');
            const tituloBox = h2 ? limparTextoLocal(h2).toLowerCase() : '';
            if (tituloBox === 'crítica curta' || tituloBox === 'critica curta' || tituloBox === 'short review') {
                const textoBox = limparTextoLocal(box);
                const matchMusicas = textoBox.match(/(\d+)\s+(?:músicas?\s+(?:foram\s+)?tocadas|songs?\s+(?:were|was)?\s*played)/i);
                if (matchMusicas) {
                    musicasTocadas = matchMusicas[1];
                }

                const strongGeral = box.querySelector('p strong');
                if (strongGeral && limparTextoLocal(strongGeral)) {
                    notaShow = limparTextoLocal(strongGeral);
                } else {
                    const matchGeral = textoBox.match(/(?:No geral,\s+o show de .*?(?:foi|esteve)|Overall,\s+.*?['’]s show (?:was|felt))\s+(.+?)(?:[.;]|$)/i);
                    if (matchGeral && matchGeral[1]) {
                        notaShow = matchGeral[1].trim();
                    }
                }
                break;
            }
        }
        return { musicasTocadas, notaShow };
    }

    function extrairDadosShow() {
        const artista = limparTextoLocal(document.querySelector('[id$="_lnkArtist"], #ctl00_cphLeftColumn_ctl01_lnkArtist, #ppm-content h1 a, #ppm-content h2 a'));
        const local = limparTextoLocal(document.querySelector('[id$="_lnkVenue"], #ctl00_cphLeftColumn_ctl01_lnkVenue'));
        const cidade = limparTextoLocal(document.querySelector('[id$="_lnkVenueCity"], #ctl00_cphLeftColumn_ctl01_lnkVenueCity'));
        const horario =
            obterValorPorRotulo('#ppm-content .box table', 'Horário') ||
            obterValorPorRotulo('#ppm-content .box table', 'Time') ||
            obterValorPorRotulo('.box table', 'Horário') ||
            obterValorPorRotulo('.box table', 'Time');
        const publico = limparTextoLocal(document.querySelector('[id$="_trAudience"] td:last-child, #ctl00_cphLeftColumn_ctl01_trAudience td:last-child'));
        const lucrosArtista = limparTextoLocal(document.querySelector('[id$="_trArtistProfit"] td:last-child, #ctl00_cphLeftColumn_ctl01_trArtistProfit td:last-child'));

        const eqContainer = document.querySelector('[id$="_trStageEquipment"] td:last-child, #ctl00_cphLeftColumn_ctl01_trStageEquipment td:last-child');
        const midiaContainer = document.querySelector('[id$="_trMediaExposure"] td:last-child, #ctl00_cphLeftColumn_ctl01_trMediaExposure td:last-child');
        const equipamentoPalco = obterEstrelas(eqContainer);
        const exposicaoMidia = obterEstrelas(midiaContainer);

        const precoIngresso =
            obterValorPorRotulo('#ppm-content .box table', 'Preço do ingresso') ||
            obterValorPorRotulo('#ppm-content .box', 'Preço do ingresso') ||
            obterValorPorRotulo('#ppm-content .box table', 'Ticket price') ||
            obterValorPorRotulo('#ppm-content .box', 'Ticket price') ||
            obterValorPorRotulo('.box table', 'Preço do ingresso') ||
            obterValorPorRotulo('.box table', 'Ticket price');

        const { musicasTocadas, notaShow } = extrairCriticaCurta();
        const resenhaSetlist = extrairResenhaSetlist();

        const avaliacoesMembros = [];
        const tabelasData = document.querySelectorAll('#ppm-content table.data, table.data');
        for (const tabela of tabelasData) {
            const primeiroTh = tabela.querySelector('th');
            const headerTh = primeiroTh ? limparTextoLocal(primeiroTh).toLowerCase() : '';
            if (headerTh === 'integrantes' || headerTh === 'members' || headerTh === 'band members') {
                const linhas = tabela.querySelectorAll('tr');
                for (let i = 1; i < linhas.length; i++) {
                    const cols = linhas[i].querySelectorAll('td');
                    if (cols.length >= 3) {
                        const nome = limparTextoLocal(cols[0]);
                        const funcao = limparTextoLocal(cols[1]);
                        const avaliacao = obterEstrelas(cols[2]);
                        if (nome) {
                            avaliacoesMembros.push(`${nome} (${funcao}): ${avaliacao}`);
                        }
                    }
                }
                break;
            }
        }

        return {
            artista,
            local,
            cidade,
            horario,
            publico,
            lucros_artista: lucrosArtista,
            equipamento_palco: equipamentoPalco,
            exposicao_midia: exposicaoMidia,
            preco_ingresso: precoIngresso,
            musicas_tocadas: musicasTocadas,
            nota_show: notaShow,
            resenha_setlist: resenhaSetlist,
            avaliacao_integrantes: avaliacoesMembros.join(' | '),
            url: window.location.href
        };
    }

    function normalizarUrlShow(url) {
        if (!url) return '';
        try {
            const u = new URL(url, window.location.origin);
            return `${u.pathname.replace(/\/+$/, '').toLowerCase()}${u.search.toLowerCase()}`;
        } catch (e) {
            return String(url).split('#')[0].replace(/\/+$/, '').trim().toLowerCase();
        }
    }

    function carregarShows() {
        try {
            const parsed = JSON.parse(lerValor(KEY_SHOWS, '[]'));
            return Array.isArray(parsed) ? parsed : [];
        } catch (e) {
            return [];
        }
    }

    function salvarShows(lista) {
        const atual = carregarShows();
        const mapa = new Map();
        atual.forEach(item => {
            if (item && item.url) mapa.set(normalizarUrlShow(item.url), item);
        });
        if (Array.isArray(lista)) {
            if (lista.length === 0) {
                mapa.clear();
            } else {
                lista.forEach(item => {
                    if (item && item.url) mapa.set(normalizarUrlShow(item.url), item);
                });
            }
        }
        gravarValor(KEY_SHOWS, JSON.stringify(Array.from(mapa.values())));
    }

    function carregarFila() {
        try {
            const parsed = JSON.parse(lerValor(KEY_FILA, 'null'));
            if (!parsed || typeof parsed !== 'object') return null;
            return parsed;
        } catch (e) {
            return null;
        }
    }

    function salvarFila(estado) {
        if (!estado || typeof estado !== 'object') {
            limparFila();
            return;
        }
        const agora = Date.now();
        const payload = {
            ...estado,
            donoAbaId: ABA_ID,
            atualizadoEm: agora,
            versao: (typeof estado.versao === 'number' ? estado.versao : 0) + 1
        };
        ultimaVersaoFilaVista = payload.versao;
        gravarValor(KEY_FILA, JSON.stringify(payload));
    }

    function limparFila() {
        ultimaVersaoFilaVista = null;
        gravarValor(KEY_FILA, 'null');
    }

    function verificarConflitoOutraAba(filaAtual) {
        if (!filaAtual) return false;
        if (filaAtual.donoAbaId && filaAtual.donoAbaId !== ABA_ID) {
            if (ultimaVersaoFilaVista !== null && filaAtual.versao !== ultimaVersaoFilaVista) {
                return true;
            }
        }
        return false;
    }

    function capturarShowAtual() {
        const dados = extrairDadosShow();
        const lista = carregarShows();
        const normAtual = normalizarUrlShow(dados.url);
        const idx = lista.findIndex(item => normalizarUrlShow(item.url) === normAtual);
        if (idx >= 0) {
            lista[idx] = dados;
        } else {
            lista.push(dados);
        }
        salvarShows(lista);
    }

    function obterProximoLinkDetalhes(direcao) {
        const seletor = direcao === 'previous'
            ? '[id$="_lnkPreviousShow"], #ctl00_cphLeftColumn_ctl01_lnkPreviousShow'
            : '[id$="_lnkNextShow"], #ctl00_cphLeftColumn_ctl01_lnkNextShow';
        const link = document.querySelector(seletor);
        if (!link || !link.href) return null;
        return link.href;
    }

    function extrairIdArtistaDeDocumento(doc, pathnameAtual = '', permitirConteudoPrincipal = false) {
        if (pathnameAtual) {
            const matchPath = String(pathnameAtual).match(/\/Artist\/(?:Equipment|Vehicle|Crew|PastPerformances|UpcomingPerformances)?\/?(\d+)(?:$|[?#\/])/i);
            if (matchPath && matchPath[1]) return matchPath[1];
        }

        if (!doc) return '';

        const seletoresMenu = [
            '#ppm-sidemenu a[href*="/Artist/"]',
            '#ctl00_cphRightColumn a[href*="/Artist/"]',
            '.sidemenu a[href*="/Artist/"]',
            '.menu a[href*="/Artist/"]'
        ];

        for (const sel of seletoresMenu) {
            const linksMenu = Array.from(doc.querySelectorAll(sel));
            for (const a of linksMenu) {
                const href = String(a.getAttribute('href') || a.href || '');
                const m = href.match(/\/Artist\/(?:Equipment|Vehicle|Crew|PastPerformances|UpcomingPerformances)?\/?(\d+)(?:$|[?#])/i);
                if (m && m[1]) return m[1];
            }
        }

        if (permitirConteudoPrincipal) {
            const linksBandaPerfil = Array.from(doc.querySelectorAll('#ctl00_cphLeftColumn a[href*="/Artist/"], #ppm-content a[href*="/Artist/"]'));
            for (const a of linksBandaPerfil) {
                const href = String(a.getAttribute('href') || a.href || '');
                const m = href.match(/\/Artist\/(\d+)(?:$|[?#])/i);
                if (m && m[1]) return m[1];
            }
        }

        return '';
    }

    async function resolverIdArtistaPersonagemAtual() {
        const artistIdDireto = extrairIdArtistaDeDocumento(document, window.location.pathname, false);
        if (artistIdDireto) return artistIdDireto;

        try {
            const urlChar = new URL('/World/Popmundo.aspx/Character', window.location.origin).href;
            const res = await fetchComFilaGlobal(urlChar, { credentials: 'include' }, { minGapMs: 850, retryOnRateLimit: true });
            if (!res.ok) return '';

            const html = await res.text();
            const docChar = parseHTML(html);
            let pathnameFinal = '';
            try {
                pathnameFinal = new URL(res.url || urlChar, window.location.origin).pathname;
            } catch (_) {}

            const artistIdChar = extrairIdArtistaDeDocumento(docChar, pathnameFinal, true);
            if (artistIdChar) return artistIdChar;
        } catch (_) {}

        return '';
    }

    function obterNomeArquivoShowsCSV(shows) {
        let nomeBanda = '';
        const linkArtista = document.querySelector('#ppm-sidemenu a[href*="/Artist/"], .artistName, #ppm-content h1, #ppm-content h2');
        if (linkArtista) {
            const txt = limparTextoLocal(linkArtista);
            if (txt && !/^(shows|performances|detalhes|past|upcoming|próximos|passados)/i.test(txt)) {
                nomeBanda = txt;
            }
        }
        if (!nomeBanda && Array.isArray(shows) && shows.length > 0 && shows[0].artista) {
            nomeBanda = shows[0].artista;
        }
        const slug = String(nomeBanda || '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '_')
            .replace(/^_+|_+$/g, '');
        return slug ? `shows_${slug}.csv` : 'shows_banda.csv';
    }

    async function obterUrlListaShows(tipo) {
        const rota = tipo === 'upcoming' ? 'UpcomingPerformances' : 'PastPerformances';
        const linkMenu = document.querySelector(
            `#ppm-sidemenu a[href*="/Artist/${rota}/"], ` +
            `#ctl00_cphRightColumn a[href*="/Artist/${rota}/"], ` +
            `.sidemenu a[href*="/Artist/${rota}/"], ` +
            `.menu a[href*="/Artist/${rota}/"]`
        );
        if (linkMenu && linkMenu.href) return linkMenu.href;

        const idArtista = await resolverIdArtistaPersonagemAtual();
        if (idArtista) {
            return `${window.location.origin}/World/Popmundo.aspx/Artist/${rota}/${idArtista}`;
        }
        return null;
    }

    function listarShowsComDataHora() {
        let linhas = Array.from(document.querySelectorAll('#tableold tbody tr'));
        if (!linhas.length) {
            linhas = Array.from(document.querySelectorAll('table.data tbody tr')).filter(
                tr => tr.querySelector('a[href*="PerformanceDetails"]')
            );
        }

        const shows = [];
        const vistos = new Set();

        for (const tr of linhas) {
            const tds = tr.querySelectorAll('td');
            const linkDetalhes = tr.querySelector('a[href*="PerformanceDetails"]');
            if (tds.length < 2 || !linkDetalhes || !linkDetalhes.href) continue;
            const normUrl = normalizarUrlShow(linkDetalhes.href);
            if (vistos.has(normUrl)) continue;
            vistos.add(normUrl);

            const dataHora = limparTextoLocal(tds[0]);
            const cidade = limparTextoLocal(tds[1]);
            if (!dataHora) continue;

            shows.push({
                label: cidade ? `${dataHora} — ${cidade}` : dataHora,
                url: linkDetalhes.href
            });
        }

        return shows;
    }

    function construirIntervaloShows(shows, urlInicio, urlFinal) {
        if (!shows.length) return [];
        const normInicio = normalizarUrlShow(urlInicio);
        const normFinal = normalizarUrlShow(urlFinal);
        const idxInicio = shows.findIndex(s => normalizarUrlShow(s.url) === normInicio);
        const idxFinal = shows.findIndex(s => normalizarUrlShow(s.url) === normFinal);

        if (idxInicio < 0 && idxFinal < 0) return shows.map(s => s.url);
        if (idxInicio < 0) return [shows[idxFinal].url];
        if (idxFinal < 0) return [shows[idxInicio].url];

        const urls = [];
        if (idxInicio <= idxFinal) {
            for (let i = idxInicio; i <= idxFinal; i++) {
                urls.push(shows[i].url);
            }
        } else {
            for (let i = idxInicio; i >= idxFinal; i--) {
                urls.push(shows[i].url);
            }
        }
        return urls;
    }

    function obterLinkPrimeiroShowDaLista() {
        const shows = listarShowsComDataHora();
        if (shows.length > 0) return shows[0].url;

        const links = Array.from(document.querySelectorAll('a[href*="/Artist/PerformanceDetails/"]'));
        for (const a of links) {
            if (a.href && !a.id.includes('lnkPreviousShow') && !a.id.includes('lnkNextShow')) {
                return a.href;
            }
        }
        return null;
    }

    function escaparCSV(valor) {
        const texto = String(valor ?? '').replace(/"/g, '""');
        return `"${texto}"`;
    }

    function exportarCSV(shows) {
        const cabecalho = [
            tUtils('Artista', 'Artist'),
            tUtils('Local', 'Venue'),
            tUtils('Cidade', 'City'),
            tUtils('Horário', 'Time'),
            tUtils('Público', 'Audience'),
            tUtils('Lucros do artista', 'Artist profit'),
            tUtils('Equipamento de palco', 'Stage equipment'),
            tUtils('Exposição à mídia', 'Media exposure'),
            tUtils('Preço do ingresso', 'Ticket price'),
            tUtils('Músicas tocadas', 'Songs played'),
            tUtils('Nota do show', 'Show rating'),
            tUtils('Resenha do setlist', 'Setlist review'),
            tUtils('Avaliação dos integrantes', 'Band member ratings'),
            'URL'
        ];

        const campos = [
            'artista',
            'local',
            'cidade',
            'horario',
            'publico',
            'lucros_artista',
            'equipamento_palco',
            'exposicao_midia',
            'preco_ingresso',
            'musicas_tocadas',
            'nota_show',
            'resenha_setlist',
            'avaliacao_integrantes',
            'url'
        ];

        const linhas = [cabecalho.map(escaparCSV).join(',')];
        shows.forEach(item => {
            linhas.push(campos.map(c => escaparCSV(item[c])).join(','));
        });

        const blob = new Blob(['\uFEFF' + linhas.join('\n')], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = obterNomeArquivoShowsCSV(shows);
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    function escaparHtmlLocal(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    const MODAL_CAPTURAS_ID = 'pm-shows-capturados-modal-backdrop';

    function fecharModalVisualizarCapturas() {
        const modal = document.getElementById(MODAL_CAPTURAS_ID);
        if (modal && modal.parentNode) {
            modal.parentNode.removeChild(modal);
        }
    }

    function abrirModalVisualizarCapturas(shows, onExportarClick) {
        fecharModalVisualizarCapturas();
        if (!document.body) return;

        const tema = lerTemaUtils();
        const isDark = !tema.isLight;
        const bgModal = tema.bg || '#181b22';
        const hdrBg = tema.headerBg || tema.surface || '#232732';
        const surface = tema.surface || '#131722';
        const cardBg = tema.card || '#1e2330';
        const border = tema.border || '#3c4459';
        const cardBorder = tema.cardBorder || '#2f364a';
        const text = tema.text || '#f8fafc';
        const muted = tema.muted || '#94a3b8';

        const backdrop = document.createElement('div');
        backdrop.id = MODAL_CAPTURAS_ID;
        backdrop.style.cssText = [
            'position:fixed',
            'inset:0',
            'z-index:2147483647',
            'background:rgba(0,0,0,0.68)',
            'display:flex',
            'align-items:center',
            'justify-content:center',
            'padding:16px',
            'box-sizing:border-box',
            'font-family:"Segoe UI",system-ui,-apple-system,Arial,sans-serif'
        ].join(';');

        const box = document.createElement('div');
        box.style.cssText = [
            'width:min(1080px, 95vw)',
            'max-height:88vh',
            `background:${bgModal}`,
            `color:${text}`,
            `border:1px solid ${border}`,
            'border-radius:12px',
            'box-shadow:0 16px 40px rgba(0,0,0,0.6)',
            'display:flex',
            'flex-direction:column',
            'overflow:hidden',
            'font-size:12px',
            `color-scheme:${isDark ? 'dark' : 'light'}`
        ].join(';');

        const colunas = [
            { key: 'artista', label: tUtils('Artista', 'Artist') },
            { key: 'local', label: tUtils('Local', 'Venue') },
            { key: 'cidade', label: tUtils('Cidade', 'City') },
            { key: 'horario', label: tUtils('Horário', 'Time') },
            { key: 'publico', label: tUtils('Público', 'Audience') },
            { key: 'lucros_artista', label: tUtils('Lucros', 'Profit') },
            { key: 'equipamento_palco', label: tUtils('Equipamento', 'Equipment') },
            { key: 'exposicao_midia', label: tUtils('Mídia', 'Media') },
            { key: 'preco_ingresso', label: tUtils('Ingresso', 'Ticket') },
            { key: 'musicas_tocadas', label: tUtils('Músicas', 'Songs') },
            { key: 'nota_show', label: tUtils('Nota', 'Rating') },
            { key: 'resenha_setlist', label: tUtils('Setlist', 'Setlist') },
            { key: 'avaliacao_integrantes', label: tUtils('Integrantes', 'Members') }
        ];

        box.innerHTML = `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 14px;background:${hdrBg};border-bottom:1px solid ${cardBorder};flex-wrap:wrap;">
                <div style="display:flex;align-items:center;gap:8px;">
                    <strong style="font-size:14px;color:${tema.headerText || text};">📋 ${escaparHtmlLocal(tUtils('Shows Capturados', 'Captured Shows'))}</strong>
                    <span id="pm-shows-modal-count" style="padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700;background:rgba(56,189,248,0.18);color:${isDark ? '#7dd3fc' : '#0369a1'};border:1px solid rgba(56,189,248,0.45);">${shows.length}</span>
                </div>
                <div style="display:flex;align-items:center;gap:8px;flex:1;justify-content:flex-end;flex-wrap:wrap;">
                    <input type="search" id="pm-shows-modal-filter" placeholder="🔍 ${escaparHtmlLocal(tUtils('Filtrar por artista, cidade, local, horário...', 'Filter by artist, city, venue, time...'))}" style="min-width:220px;max-width:340px;flex:1;padding:5px 9px;border-radius:6px;border:1px solid ${border};background:${surface};color:${text};font-size:11.5px;">
                    <button type="button" id="pm-shows-modal-csv" style="padding:6px 12px;border-radius:7px;border:1px solid #258464;background:#164e3b;color:#ffffff;font-size:11.5px;font-weight:700;cursor:pointer;white-space:nowrap;">📥 ${escaparHtmlLocal(tUtils('Exportar CSV', 'Export CSV'))}</button>
                    <button type="button" id="pm-shows-modal-close" style="padding:5px 10px;border-radius:7px;border:1px solid ${isDark ? '#7c3541' : '#fca5a5'};background:${isDark ? '#3a1f24' : '#fee2e2'};color:${isDark ? '#fecdd3' : '#991b1b'};font-size:12px;font-weight:700;cursor:pointer;">✕ ${escaparHtmlLocal(tUtils('Fechar', 'Close'))}</button>
                </div>
            </div>
            <div id="pm-shows-modal-body" style="flex:1;min-height:0;overflow:auto;padding:10px 14px;background:${bgModal};"></div>
        `;

        const bodyWrap = box.querySelector('#pm-shows-modal-body');
        const filterInput = box.querySelector('#pm-shows-modal-filter');
        const countBadge = box.querySelector('#pm-shows-modal-count');

        const renderTable = (termoRaw = '') => {
            const termo = String(termoRaw || '').trim().toLowerCase();
            const filtrados = termo
                ? shows.filter(s => colunas.some(c => String(s?.[c.key] || '').toLowerCase().includes(termo)))
                : shows;
            if (countBadge) {
                countBadge.textContent = termo ? `${filtrados.length}/${shows.length}` : `${shows.length}`;
            }
            if (!filtrados.length) {
                bodyWrap.innerHTML = `<div style="padding:24px;text-align:center;color:${muted};">${escaparHtmlLocal(tUtils('Nenhum show encontrado para o filtro informado.', 'No shows found matching your filter.'))}</div>`;
                return;
            }
            const ths = [
                `<th style="padding:6px 8px;text-align:center;border-bottom:1px solid ${border};background:${cardBg};position:sticky;top:0;">#</th>`,
                ...colunas.map(c => `<th style="padding:6px 8px;text-align:left;border-bottom:1px solid ${border};background:${cardBg};white-space:nowrap;position:sticky;top:0;">${escaparHtmlLocal(c.label)}</th>`),
                `<th style="padding:6px 8px;text-align:center;border-bottom:1px solid ${border};background:${cardBg};white-space:nowrap;position:sticky;top:0;">${escaparHtmlLocal(tUtils('Link', 'Link'))}</th>`
            ].join('');

            const trs = filtrados.map((sh, idx) => {
                const rowBg = idx % 2 === 0 ? surface : cardBg;
                const tds = [
                    `<td style="padding:5px 8px;text-align:center;border-bottom:1px solid ${cardBorder};color:${muted};">${idx + 1}</td>`,
                    ...colunas.map(c => {
                        const val = String(sh?.[c.key] ?? '').trim();
                        const minW = c.key === 'avaliacao_integrantes' ? 'min-width:190px;' : (c.key === 'horario' || c.key === 'local' ? 'min-width:110px;' : '');
                        return `<td style="padding:5px 8px;border-bottom:1px solid ${cardBorder};${minW}vertical-align:top;">${val ? escaparHtmlLocal(val) : `<span style="color:${muted};">—</span>`}</td>`;
                    }),
                    `<td style="padding:5px 8px;text-align:center;border-bottom:1px solid ${cardBorder};white-space:nowrap;">${sh?.url ? `<a href="${escaparHtmlLocal(sh.url)}" target="_blank" rel="noopener noreferrer" style="color:#38bdf8;font-weight:700;text-decoration:none;">↗</a>` : '—'}</td>`
                ].join('');
                return `<tr style="background:${rowBg};">${tds}</tr>`;
            }).join('');

            bodyWrap.innerHTML = `
                <table style="width:100%;border-collapse:collapse;font-size:11px;line-height:1.35;">
                    <thead><tr>${ths}</tr></thead>
                    <tbody>${trs}</tbody>
                </table>
            `;
        };

        renderTable('');
        filterInput?.addEventListener('input', (e) => renderTable(e.target.value));
        box.querySelector('#pm-shows-modal-csv')?.addEventListener('click', () => {
            if (typeof onExportarClick === 'function') onExportarClick();
        });
        box.querySelector('#pm-shows-modal-close')?.addEventListener('click', fecharModalVisualizarCapturas);
        backdrop.addEventListener('click', (e) => {
            if (e.target === backdrop) fecharModalVisualizarCapturas();
        });

        backdrop.appendChild(box);
        document.body.appendChild(backdrop);
    }

    function criarSeparador() {
        const sep = document.createElement('div');
        sep.style.cssText = 'height:1px;background:#3a4257;margin:10px 0;';
        return sep;
    }

    function montar(opcoes = {}) {
        if (instanciaAtiva && typeof instanciaAtiva.desmontar === 'function') {
            instanciaAtiva.desmontar();
        }

        const fnConfirmar = typeof opcoes.confirmar === 'function'
            ? opcoes.confirmar
            : (msg) => window.confirm(msg);

        const janelaShell = criarJanelaModuloDireita(
            ID_JANELA_MODULO,
            tUtils('Banda - Capturador de shows', 'Band - Show capture'),
            '#38bdf8',
            () => {
                if (instanciaAtiva) instanciaAtiva.desmontar();
                if (typeof opcoes.onFechar === 'function') opcoes.onFechar();
            }
        );
        if (!janelaShell) return null;

        const ehPaginaDetalhes = /\/Artist\/PerformanceDetails\//i.test(window.location.pathname);
        const ehPaginaPassados = /\/Artist\/PastPerformances\//i.test(window.location.pathname);
        const ehPaginaProximos = /\/Artist\/UpcomingPerformances\//i.test(window.location.pathname);
        const ehPaginaListaShows = ehPaginaPassados || ehPaginaProximos;

        const corpoPainel = document.createElement('div');

        const linhaInfo = document.createElement('div');
        linhaInfo.style.cssText = [
            'display:block',
            'background:#232836',
            'border:1px solid #394157',
            'border-left:3px solid #38bdf8',
            'border-radius:7px',
            'padding:6px 9px',
            'margin-bottom:8px',
            'font-size:11px',
            'font-weight:600',
            'color:#ffffff'
        ].join(';');

        const bannerAviso = document.createElement('div');
        bannerAviso.style.cssText = [
            'display:none',
            'border-radius:7px',
            'padding:6px 9px',
            'margin-bottom:10px',
            'font-size:11px',
            'line-height:1.35',
            'font-weight:600'
        ].join(';');

        let timerAviso = null;
        function mostrarAviso(mensagem, tipo = 'info', duracaoMs = 6000) {
            if (timerAviso) {
                clearTimeout(timerAviso);
                timerAviso = null;
            }
            const paletas = {
                sucesso: { bg: '#133a2c', border: '#258464', color: '#d1fae5' },
                alerta: { bg: '#3b2f1e', border: '#926c2d', color: '#fde68a' },
                erro: { bg: '#3a1f24', border: '#8b3a47', color: '#fecdd3' },
                info: { bg: '#1e293b', border: '#38bdf8', color: '#e0f2fe' }
            };
            const p = paletas[tipo] || paletas.info;
            bannerAviso.style.background = p.bg;
            bannerAviso.style.border = `1px solid ${p.border}`;
            bannerAviso.style.color = p.color;
            bannerAviso.textContent = mensagem;
            bannerAviso.style.display = 'block';

            if (duracaoMs > 0) {
                timerAviso = setTimeout(() => {
                    bannerAviso.style.display = 'none';
                    timerAviso = null;
                }, duracaoMs);
            }
        }

        function criarCardSecao() {
            const card = document.createElement('div');
            card.style.cssText = [
                'background:#1e2330',
                'border:1px solid #2f364a',
                'border-radius:9px',
                'padding:9px 10px'
            ].join(';');
            return card;
        }

        const cardRapida = criarCardSecao();

        const fraseCapturaRapida = document.createElement('div');
        fraseCapturaRapida.textContent = tUtils('CAPTURA RÁPIDA', 'QUICK CAPTURE');
        fraseCapturaRapida.style.cssText = [
            'font-size:11px',
            'font-weight:700',
            'letter-spacing:0.5px',
            'color:#7dd3fc',
            'margin-bottom:8px'
        ].join(';');

        const linhaOpcoes = document.createElement('div');
        linhaOpcoes.style.cssText = 'margin-bottom:8px;display:flex;align-items:center;gap:6px;flex-wrap:wrap;';

        const labelDir = document.createElement('span');
        labelDir.textContent = tUtils('Sentido:', 'Direction:');
        labelDir.style.cssText = 'font-size:11px;font-weight:600;color:#ffffff;';

        const selectDir = document.createElement('select');
        selectDir.innerHTML = `
            <option value="previous" style="background:#232733;color:#ffffff;">${tUtils('Anteriores («)', 'Previous («)')}</option>
            <option value="next" style="background:#232733;color:#ffffff;">${tUtils('Próximos (»)', 'Next (»)')}</option>
        `;
        selectDir.style.cssText = [
            'padding:3px 6px',
            'background:#232733',
            'color:#ffffff',
            'border:1px solid #444c61',
            'border-radius:6px',
            'font-size:11px'
        ].join(';');
        selectDir.value = ehPaginaProximos ? 'next' : 'previous';

        const labelQtd = document.createElement('span');
        labelQtd.textContent = tUtils('Qtd:', 'Qty:');
        labelQtd.style.cssText = 'font-size:11px;font-weight:600;color:#ffffff;';

        const inputQtd = document.createElement('input');
        inputQtd.type = 'number';
        inputQtd.min = String(QTD_MIN);
        inputQtd.max = String(QTD_MAX);
        inputQtd.value = '20';
        inputQtd.style.cssText = [
            'width:56px',
            'padding:3px 6px',
            'background:#232733',
            'color:#ffffff',
            'border:1px solid #444c61',
            'border-radius:6px',
            'font-size:11px'
        ].join(';');
        inputQtd.onchange = () => {
            inputQtd.value = String(normalizarQuantidade(inputQtd.value));
        };

        const notaCapturaRapida = document.createElement('div');
        notaCapturaRapida.textContent = fmtUtils(
            'Aviso: após iniciar uma captura, se quiser alterar os parâmetros, clique em Parar e depois em Limpar (Qtd: {min} a {max}).',
            'Notice: after starting a capture, if you want to change parameters, click Stop and then Clear (Qty: {min} to {max}).',
            { min: QTD_MIN, max: QTD_MAX }
        );
        notaCapturaRapida.style.cssText = [
            'margin-top:7px',
            'font-size:10px',
            'line-height:1.35',
            'color:#cbd5e1'
        ].join(';');

        const cardAprofundada = criarCardSecao();

        const fraseCapturaAprofundada = document.createElement('div');
        fraseCapturaAprofundada.textContent = tUtils('CAPTURA RECENTE', 'RECENT CAPTURE');
        fraseCapturaAprofundada.style.cssText = [
            'font-size:11px',
            'font-weight:700',
            'letter-spacing:0.5px',
            'color:#c4b5fd',
            'margin-bottom:8px'
        ].join(';');

        function criarRotulo(texto, margemBaixo) {
            const lbl = document.createElement('div');
            lbl.textContent = texto;
            lbl.style.cssText = `font-size:11px;font-weight:600;color:#ffffff;margin-bottom:${margemBaixo};`;
            return lbl;
        }

        const fraseTiposShow = criarRotulo(tUtils('Clique em quais tipos de show quer capturar:', 'Choose which show types to capture:'), '6px');

        const linhaAtalhos = document.createElement('div');
        linhaAtalhos.style.cssText = 'margin-bottom:8px;display:flex;flex-wrap:wrap;gap:6px;';

        function estilizarBotaoSecundario(btn) {
            btn.style.cssText = [
                'padding:5px 9px',
                'cursor:pointer',
                'background:#282f40',
                'color:#ffffff',
                'border:1px solid #454f69',
                'border-radius:7px',
                'font-size:11px',
                'font-weight:600'
            ].join(';');
        }

        const btnShowsPassados = document.createElement('button');
        btnShowsPassados.type = 'button';
        btnShowsPassados.textContent = tUtils('Shows passados', 'Past shows');
        estilizarBotaoSecundario(btnShowsPassados);

        const btnProximosShows = document.createElement('button');
        btnProximosShows.type = 'button';
        btnProximosShows.textContent = tUtils('Próximos shows', 'Upcoming shows');
        estilizarBotaoSecundario(btnProximosShows);

        function criarSelectShow() {
            const sel = document.createElement('select');
            sel.style.cssText = [
                'width:100%',
                'padding:5px 7px',
                'background:#232733',
                'background-color:#232733',
                'color:#ffffff',
                'border:1px solid #4a536b',
                'border-radius:7px',
                'font-size:10.5px',
                'margin-bottom:8px',
                'box-sizing:border-box'
            ].join(';');
            return sel;
        }

        function criarOpcaoLista(valor, texto) {
            const opt = document.createElement('option');
            opt.value = valor;
            opt.textContent = texto;
            opt.style.backgroundColor = '#232733';
            opt.style.color = '#ffffff';
            opt.style.fontSize = '10.5px';
            return opt;
        }

        const fraseSelecionarShow = criarRotulo(tUtils('Selecione o show em que a captura iniciará:', 'Select the show where capture will start:'), '6px');
        const selectShowInicial = criarSelectShow();

        const fraseSelecionarShowFinal = criarRotulo(tUtils('Selecione o show em que a captura terminará:', 'Select the show where capture will end:'), '6px');
        const selectShowFinal = criarSelectShow();

        function preencherSelectComShows(selectEl, shows, indicePadrao) {
            selectEl.innerHTML = '';

            if (!ehPaginaListaShows) {
                selectEl.appendChild(
                    criarOpcaoLista('', tUtils('Abra "Shows passados" ou "Próximos shows"', 'Open "Past shows" or "Upcoming shows"'))
                );
                selectEl.disabled = true;
                selectEl.style.opacity = '0.7';
                selectEl.style.cursor = 'not-allowed';
                return;
            }

            if (!shows.length) {
                selectEl.appendChild(
                    criarOpcaoLista('', tUtils('Nenhum show com horário encontrado', 'No shows with time found'))
                );
                selectEl.disabled = true;
                selectEl.style.opacity = '0.8';
                selectEl.style.cursor = 'not-allowed';
                return;
            }

            selectEl.disabled = false;
            selectEl.style.opacity = '1';
            selectEl.style.cursor = 'pointer';
            shows.forEach((show, indice) => {
                selectEl.appendChild(
                    criarOpcaoLista(show.url, `${indice + 1}. ${show.label}`)
                );
            });

            if (typeof indicePadrao === 'number' && indicePadrao >= 0 && indicePadrao < shows.length) {
                selectEl.selectedIndex = indicePadrao;
            }
        }

        function atualizarCaixasDataHora() {
            const shows = ehPaginaListaShows ? listarShowsComDataHora() : [];
            preencherSelectComShows(selectShowInicial, shows, 0);
            preencherSelectComShows(selectShowFinal, shows, shows.length > 0 ? shows.length - 1 : 0);
        }

        const linhaExportacao = document.createElement('div');
        linhaExportacao.style.cssText = 'display:flex;flex-direction:column;gap:6px;';

        const btnVisualizarCapturas = document.createElement('button');
        btnVisualizarCapturas.id = 'pm-shows-btn-visualizar';
        btnVisualizarCapturas.type = 'button';
        btnVisualizarCapturas.textContent = tUtils('📋 Visualizar Capturas', '📋 View Captures');
        btnVisualizarCapturas.style.cssText = [
            'display:none',
            'width:100%',
            'padding:6px 10px',
            'cursor:pointer',
            'background:#1e3a5f',
            'color:#bfdbfe',
            'border:1px solid #3b82f6',
            'border-radius:7px',
            'font-size:12px',
            'font-weight:700',
            'text-align:center'
        ].join(';');

        const btnExportar = document.createElement('button');
        btnExportar.id = 'pm-shows-btn-exportar';
        btnExportar.type = 'button';
        btnExportar.textContent = tUtils('Exportar CSV', 'Export CSV');
        btnExportar.style.cssText = [
            'width:100%',
            'padding:6px 10px',
            'cursor:pointer',
            'background:#164e3b',
            'color:#ffffff',
            'border:1px solid #258464',
            'border-radius:7px',
            'font-size:12px',
            'font-weight:700'
        ].join(';');

        const botoesCapturar = [];
        const botoesContinuar = [];

        function atualizarEstadoBotaoCapturar() {
            const bloqueado = isCapturarBloqueado();
            botoesCapturar.forEach(btn => {
                btn.disabled = bloqueado;
                if (bloqueado) {
                    btn.style.background = '#1f2937';
                    btn.style.color = '#9ca3af';
                    btn.style.border = '1px solid #374151';
                    btn.style.opacity = '0.65';
                    btn.style.cursor = 'not-allowed';
                } else {
                    btn.style.background = '#2563eb';
                    btn.style.color = '#ffffff';
                    btn.style.border = '1px solid #3b82f6';
                    btn.style.opacity = '1';
                    btn.style.cursor = 'pointer';
                }
            });
        }

        function podeContinuarFila(fila) {
            if (!fila || fila.ativo || !fila.pausado) return false;
            if (Array.isArray(fila.urlsAlvo) && fila.urlsAlvo.length > 0) {
                return (fila.indiceAtual || 0) < fila.urlsAlvo.length;
            }
            return (fila.feitos || 0) < (fila.limite || 0) && Boolean(fila.proximaUrl || ehPaginaDetalhes);
        }

        function atualizarBotoesContinuar() {
            const fila = carregarFila();
            const habilitado = podeContinuarFila(fila);
            botoesContinuar.forEach(btn => {
                btn.disabled = !habilitado;
                if (habilitado) {
                    btn.style.background = '#0f766e';
                    btn.style.color = '#ffffff';
                    btn.style.border = '1px solid #14b8a6';
                    btn.style.opacity = '1';
                    btn.style.cursor = 'pointer';
                } else {
                    btn.style.background = '#1f2937';
                    btn.style.color = '#9ca3af';
                    btn.style.border = '1px solid #374151';
                    btn.style.opacity = '0.65';
                    btn.style.cursor = 'not-allowed';
                }
            });
        }

        function atualizarInterface(mensagemExtra) {
            const total = carregarShows().length;
            const fila = carregarFila();
            if (fila) {
                ultimaVersaoFilaVista = fila.versao ?? ultimaVersaoFilaVista;
            }
            if (fila && (fila.ativo || fila.pausado)) {
                const sufixoStatus = fila.pausado ? ` (${mensagemExtra || tUtils('pausado', 'paused')})` : '';
                if (Array.isArray(fila.urlsAlvo) && fila.urlsAlvo.length > 0) {
                    const atual = Math.min(fila.pausado ? (fila.feitos || fila.indiceAtual || 0) : (fila.indiceAtual + 1), fila.urlsAlvo.length);
                    linhaInfo.textContent = fmtUtils(
                        'Shows salvos: {total}  |  Intervalo: {atual}/{fim}{suf}',
                        'Saved shows: {total}  |  Range: {atual}/{fim}{suf}',
                        { total, atual, fim: fila.urlsAlvo.length, suf: sufixoStatus }
                    );
                } else {
                    linhaInfo.textContent = fmtUtils(
                        'Shows salvos: {total}  |  Auto: {feitos}/{lim}{suf}',
                        'Saved shows: {total}  |  Auto: {feitos}/{lim}{suf}',
                        { total, feitos: fila.feitos, lim: fila.limite, suf: sufixoStatus }
                    );
                }
            } else {
                linhaInfo.textContent = mensagemExtra
                    ? fmtUtils('Shows salvos: {total} ({msg})', 'Saved shows: {total} ({msg})', { total, msg: mensagemExtra })
                    : fmtUtils('Shows salvos: {total}', 'Saved shows: {total}', { total });
            }
            atualizarEstadoBotaoCapturar();
            atualizarBotoesContinuar();
            const emExecucao = Boolean(fila && fila.ativo);
            btnVisualizarCapturas.style.display = (total > 0 && !emExecucao) ? 'block' : 'none';
            if (total > 0) {
                btnVisualizarCapturas.textContent = fmtUtils('📋 Visualizar Capturas ({n})', '📋 View Captures ({n})', { n: total });
            }
        }

        function concluirCapturaComAviso(statusCurto) {
            atualizarInterface(statusCurto);
            mostrarAviso(
                tUtils('Captura concluída! Clique em "Visualizar Capturas" ou em "Exportar CSV".', 'Capture finished! Click "View Captures" or "Export CSV".'),
                'sucesso',
                0
            );
        }

        let timerNavegacaoCaptura = null;

        function cancelarTimerNavegacaoCaptura() {
            if (timerNavegacaoCaptura) {
                clearTimeout(timerNavegacaoCaptura);
                timerNavegacaoCaptura = null;
            }
        }

        function confirmarSubstituicaoFilaSeExistir(novoModoIntervalo) {
            const filaAtual = carregarFila();
            if (!filaAtual || (!filaAtual.ativo && !filaAtual.pausado)) {
                return true;
            }
            const eraIntervalo = Array.isArray(filaAtual.urlsAlvo) && filaAtual.urlsAlvo.length > 0;
            if (eraIntervalo !== novoModoIntervalo) {
                const origem = eraIntervalo ? tUtils('de intervalo', 'range') : tUtils('rápida', 'quick');
                const destino = novoModoIntervalo ? tUtils('de intervalo', 'range') : tUtils('rápida', 'quick');
                return fnConfirmar(fmtUtils(
                    'Já existe uma fila {origem} em andamento ou pausada. Deseja substituir pela captura {destino}?',
                    'A {origem} queue is already running or paused. Replace it with {destino} capture?',
                    { origem, destino }
                ));
            }
            return true;
        }

        function resolverProximoIndiceIntervalo(urlsAlvo, indiceAtual, urlsProcessadasNorm, urlAtualNorm) {
            const idxExato = urlsAlvo.findIndex(u => normalizarUrlShow(u) === urlAtualNorm);
            if (idxExato >= 0) {
                return idxExato + 1;
            }
            const base = Math.min(Math.max(0, indiceAtual || 0), urlsAlvo.length - 1);
            for (let i = base; i < urlsAlvo.length; i++) {
                if (!urlsProcessadasNorm.includes(normalizarUrlShow(urlsAlvo[i]))) {
                    return i;
                }
            }
            return urlsAlvo.length;
        }

        async function acionarCapturar(usarIntervaloSeDisponivel) {
            if (isCapturarBloqueado()) return;

            const filaConcorrente = carregarFila();
            if (verificarConflitoOutraAba(filaConcorrente)) {
                if (!fnConfirmar(tUtils('Outra aba alterou a fila de captura recentemente. Deseja assumir o controle nesta aba?', 'Another tab recently changed the capture queue. Take over in this tab?'))) {
                    atualizarInterface(tUtils('conflito em outra aba', 'conflict in another tab'));
                    mostrarAviso(tUtils('Captura mantida na outra aba.', 'Capture kept in the other tab.'), 'alerta');
                    return;
                }
            }

            const modoIntervalo = Boolean(usarIntervaloSeDisponivel && ehPaginaListaShows && !selectShowInicial.disabled && !selectShowFinal.disabled);
            if (!confirmarSubstituicaoFilaSeExistir(modoIntervalo)) {
                return;
            }

            cancelarTimerNavegacaoCaptura();
            definirCapturarBloqueado(true);
            atualizarEstadoBotaoCapturar();

            const limite = normalizarQuantidade(inputQtd.value);
            inputQtd.value = String(limite);
            const direcao = selectDir.value;

            if (ehPaginaListaShows) {
                const shows = listarShowsComDataHora();
                const inicioEscolhido = !selectShowInicial.disabled && selectShowInicial.value
                    ? selectShowInicial.value
                    : (shows[0] ? shows[0].url : '');
                const finalEscolhido = !selectShowFinal.disabled && selectShowFinal.value
                    ? selectShowFinal.value
                    : (shows.length > 0 ? shows[shows.length - 1].url : inicioEscolhido);

                if (modoIntervalo && shows.length > 0) {
                    const urlsIntervalo = construirIntervaloShows(shows, inicioEscolhido, finalEscolhido);
                    if (!urlsIntervalo.length) {
                        definirCapturarBloqueado(false);
                        atualizarEstadoBotaoCapturar();
                        mostrarAviso(tUtils('Não encontrei shows dentro do intervalo selecionado.', 'No shows found within the selected range.'), 'erro');
                        return;
                    }
                    salvarFila({
                        ativo: true,
                        pausado: false,
                        direcao,
                        limite: urlsIntervalo.length,
                        feitos: 0,
                        urlsAlvo: urlsIntervalo,
                        urlsProcessadas: [],
                        indiceAtual: 0,
                        proximaUrl: urlsIntervalo[0]
                    });
                    atualizarInterface(fmtUtils('intervalo ({n} shows)...', 'range ({n} shows)...', { n: urlsIntervalo.length }));
                    window.location.href = urlsIntervalo[0];
                    return;
                }

                const primeiroShowUrl = inicioEscolhido || obterLinkPrimeiroShowDaLista();
                if (!primeiroShowUrl) {
                    definirCapturarBloqueado(false);
                    atualizarEstadoBotaoCapturar();
                    mostrarAviso(tUtils('Não encontrei links de Detalhes de shows nesta lista.', 'No show Details links found in this list.'), 'erro');
                    return;
                }
                salvarFila({ ativo: true, pausado: false, direcao, limite, feitos: 0, urlsAlvo: null, urlsProcessadas: [], indiceAtual: 0, proximaUrl: primeiroShowUrl });
                atualizarInterface(tUtils('abrindo show escolhido...', 'opening selected show...'));
                window.location.href = primeiroShowUrl;
                return;
            }

            if (ehPaginaDetalhes) {
                salvarFila({ ativo: true, pausado: false, direcao, limite, feitos: 0, urlsAlvo: null, urlsProcessadas: [], indiceAtual: 0, proximaUrl: window.location.href });
                executarPassoDetalhes();
                return;
            }

            const urlDestino = direcao === 'next'
                ? await obterUrlListaShows('upcoming')
                : await obterUrlListaShows('past');

            if (urlDestino) {
                salvarFila({ ativo: true, pausado: false, direcao, limite, feitos: 0, urlsAlvo: null, urlsProcessadas: [], indiceAtual: 0, proximaUrl: null });
                window.location.href = urlDestino;
            } else {
                definirCapturarBloqueado(false);
                atualizarEstadoBotaoCapturar();
                mostrarAviso(tUtils('Não foi possível detectar a banda do personagem. Abra a página da banda/artista e tente novamente.', 'Could not detect the character\'s band. Open the band/artist page and try again.'), 'alerta');
            }
        }

        function acionarContinuar() {
            const fila = carregarFila();
            if (!podeContinuarFila(fila)) return;

            if (verificarConflitoOutraAba(fila)) {
                if (!fnConfirmar(tUtils('Outra aba atualizou esta fila recentemente. Deseja continuar mesmo assim?', 'Another tab recently updated this queue. Continue anyway?'))) {
                    atualizarInterface(tUtils('pausado (conflito em outra aba)', 'paused (tab conflict)'));
                    return;
                }
            }

            cancelarTimerNavegacaoCaptura();
            definirCapturarBloqueado(true);
            fila.ativo = true;
            fila.pausado = false;
            fila.urlsProcessadas = Array.isArray(fila.urlsProcessadas) ? fila.urlsProcessadas : [];

            if (Array.isArray(fila.urlsAlvo) && fila.urlsAlvo.length > 0) {
                const idx = Math.min(Math.max(0, fila.indiceAtual || 0), fila.urlsAlvo.length - 1);
                const urlAlvo = fila.urlsAlvo[idx];
                const urlAtualNorm = normalizarUrlShow(window.location.href);
                const processadasNorm = fila.urlsProcessadas.map(normalizarUrlShow);

                if (ehPaginaDetalhes && processadasNorm.includes(urlAtualNorm)) {
                    const proximoIdxPendente = fila.urlsAlvo.findIndex(
                        (u, i) => i >= idx && !processadasNorm.includes(normalizarUrlShow(u))
                    );
                    if (proximoIdxPendente < 0) {
                        limparFila();
                        concluirCapturaComAviso(tUtils('intervalo concluído', 'range finished'));
                        return;
                    }
                    const destinoPendente = fila.urlsAlvo[proximoIdxPendente];
                    fila.indiceAtual = proximoIdxPendente;
                    fila.proximaUrl = destinoPendente;
                    salvarFila(fila);
                    atualizarInterface(tUtils('continuando...', 'resuming...'));
                    window.location.href = destinoPendente;
                    return;
                }

                fila.indiceAtual = idx;
                fila.proximaUrl = urlAlvo;
                salvarFila(fila);
                atualizarInterface(tUtils('continuando...', 'resuming...'));
                if (ehPaginaDetalhes && urlAtualNorm === normalizarUrlShow(urlAlvo)) {
                    executarPassoDetalhes();
                } else {
                    window.location.href = urlAlvo;
                }
                return;
            }

            const destino = fila.proximaUrl || (ehPaginaDetalhes ? obterProximoLinkDetalhes(fila.direcao) : null);
            if (!destino) {
                limparFila();
                concluirCapturaComAviso(tUtils('fim da lista', 'end of list'));
                return;
            }

            fila.proximaUrl = destino;
            salvarFila(fila);
            atualizarInterface(tUtils('continuando...', 'resuming...'));
            if (ehPaginaDetalhes && normalizarUrlShow(window.location.href) === normalizarUrlShow(destino)) {
                executarPassoDetalhes();
            } else {
                window.location.href = destino;
            }
        }

        function acionarParar() {
            cancelarTimerNavegacaoCaptura();
            definirCapturarBloqueado(true);

            const fila = carregarFila();
            if (fila && (fila.ativo || fila.pausado)) {
                fila.ativo = false;
                fila.pausado = true;
                fila.urlsProcessadas = Array.isArray(fila.urlsProcessadas) ? fila.urlsProcessadas : [];
                if (Array.isArray(fila.urlsAlvo) && fila.urlsAlvo.length > 0) {
                    const idx = Math.min(Math.max(0, fila.indiceAtual || 0), fila.urlsAlvo.length - 1);
                    fila.indiceAtual = idx;
                    fila.proximaUrl = fila.urlsAlvo[idx];
                } else if (!fila.proximaUrl && ehPaginaDetalhes) {
                    fila.proximaUrl = obterProximoLinkDetalhes(fila.direcao) || window.location.href;
                }
                salvarFila(fila);
                atualizarInterface(tUtils('pausado', 'paused'));
                mostrarAviso(tUtils('Captura pausada. Clique em "Continuar" para retomar ou em "Limpar" para nova busca.', 'Capture paused. Click "Resume" to continue or "Clear" for a new search.'), 'alerta');
            } else {
                limparFila();
                atualizarInterface(tUtils('parado', 'stopped'));
            }
        }

        function acionarLimpar() {
            if (fnConfirmar(tUtils('Apagar todos os shows salvos, parar a coleta automática e liberar o botão Capturar para uma nova busca?', 'Delete all saved shows, stop auto-capture, and unlock the Capture button for a new search?'))) {
                cancelarTimerNavegacaoCaptura();
                limparFila();
                salvarShows([]);
                definirCapturarBloqueado(false);
                atualizarInterface();
                mostrarAviso(tUtils('Dados limpos. O botão Capturar foi liberado para uma nova busca.', 'Data cleared. Capture button unlocked for a new search.'), 'info');
            }
        }

        function criarLinhaAcoesCaptura(usarIntervaloSeDisponivel) {
            const linha = document.createElement('div');
            linha.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;';

            const btnCapturar = document.createElement('button');
            btnCapturar.className = 'pmu-primary-action-btn';
            btnCapturar.type = 'button';
            btnCapturar.textContent = tUtils('Capturar', 'Capture');
            btnCapturar.style.cssText = [
                'padding:5px 9px',
                'cursor:pointer',
                'background:#2563eb',
                'color:#ffffff',
                'border:1px solid #3b82f6',
                'border-radius:7px',
                'font-size:11px',
                'font-weight:700'
            ].join(';');
            btnCapturar.onclick = () => acionarCapturar(usarIntervaloSeDisponivel);
            botoesCapturar.push(btnCapturar);

            const btnContinuar = document.createElement('button');
            btnContinuar.type = 'button';
            btnContinuar.textContent = tUtils('Continuar', 'Resume');
            btnContinuar.disabled = true;
            btnContinuar.style.cssText = [
                'padding:5px 8px',
                'cursor:not-allowed',
                'background:#1f2937',
                'color:#9ca3af',
                'border:1px solid #374151',
                'border-radius:7px',
                'font-size:11px',
                'font-weight:700',
                'opacity:0.65'
            ].join(';');
            btnContinuar.onclick = acionarContinuar;
            botoesContinuar.push(btnContinuar);

            const btnParar = document.createElement('button');
            btnParar.type = 'button';
            btnParar.textContent = tUtils('Parar', 'Stop');
            btnParar.style.cssText = [
                'padding:5px 8px',
                'cursor:pointer',
                'background:#3b2f1e',
                'color:#fde68a',
                'border:1px solid #785b2c',
                'border-radius:7px',
                'font-size:11px',
                'font-weight:600'
            ].join(';');
            btnParar.onclick = acionarParar;

            const btnLimpar = document.createElement('button');
            btnLimpar.type = 'button';
            btnLimpar.textContent = tUtils('Limpar', 'Clear');
            btnLimpar.style.cssText = [
                'padding:5px 8px',
                'cursor:pointer',
                'background:#3a1f24',
                'color:#fecdd3',
                'border:1px solid #7c3541',
                'border-radius:7px',
                'font-size:11px',
                'font-weight:600'
            ].join(';');
            btnLimpar.onclick = acionarLimpar;

            linha.appendChild(btnCapturar);
            linha.appendChild(btnContinuar);
            linha.appendChild(btnParar);
            linha.appendChild(btnLimpar);
            return linha;
        }

        const linhaAcoesCapturaTopo = criarLinhaAcoesCaptura(false);
        const linhaAcoesCapturaBaixo = criarLinhaAcoesCaptura(true);

        btnShowsPassados.onclick = async () => {
            btnShowsPassados.disabled = true;
            try {
                const urlPassados = await obterUrlListaShows('past');
                if (urlPassados) {
                    window.location.href = urlPassados;
                } else {
                    mostrarAviso(tUtils('Não foi possível detectar a banda do personagem. Abra a página da banda/artista e tente novamente.', 'Could not detect the character\'s band. Open the band/artist page and try again.'), 'alerta');
                }
            } finally {
                btnShowsPassados.disabled = false;
            }
        };

        btnProximosShows.onclick = async () => {
            btnProximosShows.disabled = true;
            try {
                const urlProximos = await obterUrlListaShows('upcoming');
                if (urlProximos) {
                    window.location.href = urlProximos;
                } else {
                    mostrarAviso(tUtils('Não foi possível detectar a banda do personagem. Abra a página da banda/artista e tente novamente.', 'Could not detect the character\'s band. Open the band/artist page and try again.'), 'alerta');
                }
            } finally {
                btnProximosShows.disabled = false;
            }
        };

        const executarExportacaoCSV = () => {
            const lista = carregarShows();
            if (!lista.length) {
                mostrarAviso(tUtils('Nenhum show salvo ainda para exportar.', 'No saved shows to export yet.'), 'alerta');
                return;
            }
            exportarCSV(lista);
            mostrarAviso(fmtUtils('Arquivo CSV exportado com {n} show(s).', 'CSV file exported with {n} show(s).', { n: lista.length }), 'sucesso');
        };

        btnExportar.onclick = executarExportacaoCSV;

        btnVisualizarCapturas.onclick = () => {
            const lista = carregarShows();
            if (!lista.length) {
                mostrarAviso(tUtils('Nenhum show capturado ainda para visualizar.', 'No captured shows to view yet.'), 'alerta');
                return;
            }
            abrirModalVisualizarCapturas(lista, executarExportacaoCSV);
        };

        linhaOpcoes.appendChild(labelDir);
        linhaOpcoes.appendChild(selectDir);
        linhaOpcoes.appendChild(labelQtd);
        linhaOpcoes.appendChild(inputQtd);

        cardRapida.appendChild(fraseCapturaRapida);
        cardRapida.appendChild(linhaOpcoes);
        cardRapida.appendChild(linhaAcoesCapturaTopo);
        cardRapida.appendChild(notaCapturaRapida);

        linhaAtalhos.appendChild(btnShowsPassados);
        linhaAtalhos.appendChild(btnProximosShows);

        cardAprofundada.appendChild(fraseCapturaAprofundada);
        cardAprofundada.appendChild(fraseTiposShow);
        cardAprofundada.appendChild(linhaAtalhos);
        cardAprofundada.appendChild(fraseSelecionarShow);
        cardAprofundada.appendChild(selectShowInicial);
        cardAprofundada.appendChild(fraseSelecionarShowFinal);
        cardAprofundada.appendChild(selectShowFinal);
        cardAprofundada.appendChild(linhaAcoesCapturaBaixo);

        linhaExportacao.appendChild(btnVisualizarCapturas);
        linhaExportacao.appendChild(btnExportar);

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

        corpoPainel.appendChild(linhaInfo);
        corpoPainel.appendChild(bannerAviso);
        corpoPainel.appendChild(criarSeparador());
        corpoPainel.appendChild(cardRapida);
        corpoPainel.appendChild(criarSeparador());
        corpoPainel.appendChild(cardAprofundada);
        corpoPainel.appendChild(criarSeparador());
        corpoPainel.appendChild(linhaExportacao);
        corpoPainel.appendChild(rodapeAssinatura);

        janelaShell.corpo.appendChild(corpoPainel);
        atualizarCaixasDataHora();

        let executarPassoDetalhes = () => {
            atualizarInterface();
        };

        executarPassoDetalhes = function () {
            const fila = carregarFila();
            if (!fila || !fila.ativo) {
                atualizarInterface();
                return;
            }

            if (verificarConflitoOutraAba(fila)) {
                cancelarTimerNavegacaoCaptura();
                fila.ativo = false;
                fila.pausado = true;
                salvarFila(fila);
                atualizarInterface(tUtils('pausado: conflito em outra aba', 'paused: conflict in another tab'));
                mostrarAviso(tUtils('Outra aba modificou a fila. Captura pausada nesta aba.', 'Another tab modified the queue. Capture paused in this tab.'), 'alerta', 0);
                return;
            }

            fila.urlsProcessadas = Array.isArray(fila.urlsProcessadas) ? fila.urlsProcessadas : [];
            const processadasNorm = fila.urlsProcessadas.map(normalizarUrlShow);
            const urlAtualNorm = normalizarUrlShow(window.location.href);

            if (!processadasNorm.includes(urlAtualNorm)) {
                capturarShowAtual();
                fila.urlsProcessadas.push(urlAtualNorm);
                processadasNorm.push(urlAtualNorm);
                fila.feitos = fila.urlsProcessadas.length;
            }

            if (Array.isArray(fila.urlsAlvo) && fila.urlsAlvo.length > 0) {
                const proximoIndice = resolverProximoIndiceIntervalo(
                    fila.urlsAlvo,
                    fila.indiceAtual,
                    processadasNorm,
                    urlAtualNorm
                );

                if (proximoIndice >= fila.urlsAlvo.length) {
                    limparFila();
                    concluirCapturaComAviso(tUtils('intervalo concluído', 'range finished'));
                    return;
                }

                const proximoUrl = fila.urlsAlvo[proximoIndice];
                fila.indiceAtual = proximoIndice;
                fila.proximaUrl = proximoUrl;
                salvarFila(fila);
                atualizarInterface(fmtUtils('indo em {s}s...', 'next in {s}s...', { s: ATRASO_MS / 1000 }));

                cancelarTimerNavegacaoCaptura();
                timerNavegacaoCaptura = setTimeout(() => {
                    timerNavegacaoCaptura = null;
                    const filaAtualizada = carregarFila();
                    if (filaAtualizada && filaAtualizada.ativo) {
                        window.location.href = proximoUrl;
                    }
                }, ATRASO_MS);
                return;
            }

            const limiteNormalizado = normalizarQuantidade(fila.limite);
            if (fila.feitos >= limiteNormalizado) {
                limparFila();
                concluirCapturaComAviso(tUtils('limite atingido', 'limit reached'));
                return;
            }

            const proximoUrl = obterProximoLinkDetalhes(fila.direcao);
            if (!proximoUrl) {
                limparFila();
                concluirCapturaComAviso(tUtils('fim da lista', 'end of list'));
                return;
            }

            fila.proximaUrl = proximoUrl;
            salvarFila(fila);
            atualizarInterface(fmtUtils('indo em {s}s...', 'next in {s}s...', { s: ATRASO_MS / 1000 }));

            cancelarTimerNavegacaoCaptura();
            timerNavegacaoCaptura = setTimeout(() => {
                timerNavegacaoCaptura = null;
                const filaAtualizada = carregarFila();
                if (filaAtualizada && filaAtualizada.ativo) {
                    window.location.href = proximoUrl;
                }
            }, ATRASO_MS);
        };

        const filaInicial = carregarFila();
        if (filaInicial && filaInicial.ativo) {
            definirCapturarBloqueado(true);
            selectDir.value = filaInicial.direcao || (ehPaginaProximos ? 'next' : 'previous');
            inputQtd.value = String(normalizarQuantidade(filaInicial.limite));

            if (ehPaginaDetalhes) {
                executarPassoDetalhes();
            } else if (ehPaginaListaShows) {
                if (Array.isArray(filaInicial.urlsAlvo) && filaInicial.urlsAlvo.length > 0) {
                    const idxPendente = Math.min(Math.max(0, filaInicial.indiceAtual || 0), filaInicial.urlsAlvo.length - 1);
                    const jaAvancou = (filaInicial.feitos || 0) > 0 || idxPendente > 0;

                    if (jaAvancou) {
                        filaInicial.ativo = false;
                        filaInicial.pausado = true;
                        filaInicial.indiceAtual = idxPendente;
                        filaInicial.proximaUrl = filaInicial.urlsAlvo[idxPendente];
                        salvarFila(filaInicial);
                        atualizarInterface(tUtils('pausado ao voltar à lista', 'paused when returning to list'));
                    } else {
                        window.location.href = filaInicial.urlsAlvo[idxPendente];
                    }
                } else if ((filaInicial.feitos || 0) > 0) {
                    filaInicial.ativo = false;
                    filaInicial.pausado = true;
                    salvarFila(filaInicial);
                    atualizarInterface(tUtils('pausado ao voltar à lista', 'paused when returning to list'));
                } else {
                    const showEscolhido = !selectShowInicial.disabled && selectShowInicial.value ? selectShowInicial.value : '';
                    const primeiroShowUrl = showEscolhido || obterLinkPrimeiroShowDaLista();
                    if (primeiroShowUrl) {
                        window.location.href = primeiroShowUrl;
                    } else {
                        limparFila();
                        definirCapturarBloqueado(false);
                        atualizarInterface(tUtils('sem shows na lista', 'no shows in list'));
                    }
                }
            } else {
                atualizarInterface();
            }
        } else if (filaInicial && filaInicial.pausado) {
            definirCapturarBloqueado(true);
            selectDir.value = filaInicial.direcao || (ehPaginaProximos ? 'next' : 'previous');
            inputQtd.value = String(normalizarQuantidade(filaInicial.limite));
            atualizarInterface(tUtils('pausado', 'paused'));
        } else {
            atualizarInterface();
        }

        const controlador = {
            elemento: janelaShell.janela,
            desmontar() {
                cancelarTimerNavegacaoCaptura();
                fecharModalVisualizarCapturas();
                if (timerAviso) {
                    clearTimeout(timerAviso);
                    timerAviso = null;
                }
                janelaShell.destruir();
                if (instanciaAtiva === controlador) {
                    instanciaAtiva = null;
                }
            }
        };

        instanciaAtiva = controlador;
        return controlador;
    }

    function desmontar() {
        if (instanciaAtiva && typeof instanciaAtiva.desmontar === 'function') {
            instanciaAtiva.desmontar();
        }
    }

    return {
        id: 'banda-capturador-shows',
        get nome() {
            return tUtils('Banda - Capturador de shows', 'Band - Show capture');
        },
        get descricao() {
            return tUtils(
                'Passa pelos shows da banda (sozinho ou no trecho que você escolher) e anota cidade, horário, público, lucro, ingresso, músicas tocadas e avaliações em um arquivo CSV para abrir no Excel ou Google Sheets.',
                'Goes through band shows (automatically or within a chosen range) and records city, time, audience, profit, ticket price, songs played, and ratings into a CSV file for Excel or Google Sheets.'
            );
        },
        corDestaque: '#38bdf8',
        montar,
        desmontar
    };
}
