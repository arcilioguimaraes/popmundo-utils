import { parseHTML } from '../core/dom.js';
import { criarJanelaModuloDireita } from '../core/window.js';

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
        return limparTextoLocal(container);
    }

    function obterValorPorRotulo(containerSeletor, rotuloAlvo) {
        const root = document.querySelector(containerSeletor);
        if (!root) return '';
        const linhas = root.querySelectorAll('tr');
        for (const tr of linhas) {
            const tds = tr.querySelectorAll('td');
            if (tds.length >= 2) {
                const rotulo = limparTextoLocal(tds[0]).replace(/:$/, '').toLowerCase();
                if (rotulo === rotuloAlvo.toLowerCase()) {
                    return limparTextoLocal(tds[1]);
                }
            }
        }
        return '';
    }

    function extrairResenhaSetlist() {
        const boxSetlist = document.querySelector('[id$="_divSetlistRating"], #ctl00_cphLeftColumn_ctl01_divSetlistRating');
        if (!boxSetlist) return '';
        const celulaNota = boxSetlist.querySelector('td:last-child');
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
            const res = await fetch(urlChar, { credentials: 'include' });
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
            'Artista',
            'Local',
            'Cidade',
            'Horário',
            'Público',
            'Lucros do artista',
            'Equipamento de palco',
            'Exposição à mídia',
            'Preço do ingresso',
            'Músicas tocadas',
            'Nota do show',
            'Resenha do setlist',
            'Avaliação dos integrantes',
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
            'Banda - Capturador de shows',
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
        fraseCapturaRapida.textContent = 'CAPTURA RÁPIDA';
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
        labelDir.textContent = 'Sentido:';
        labelDir.style.cssText = 'font-size:11px;font-weight:600;color:#ffffff;';

        const selectDir = document.createElement('select');
        selectDir.innerHTML = `
            <option value="previous" style="background:#232733;color:#ffffff;">Anteriores («)</option>
            <option value="next" style="background:#232733;color:#ffffff;">Próximos (»)</option>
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
        labelQtd.textContent = 'Qtd:';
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
        notaCapturaRapida.textContent = `Aviso: após iniciar uma captura, se quiser alterar os parâmetros, clique em Parar e depois em Limpar (Qtd: ${QTD_MIN} a ${QTD_MAX}).`;
        notaCapturaRapida.style.cssText = [
            'margin-top:7px',
            'font-size:10px',
            'line-height:1.35',
            'color:#cbd5e1'
        ].join(';');

        const cardAprofundada = criarCardSecao();

        const fraseCapturaAprofundada = document.createElement('div');
        fraseCapturaAprofundada.textContent = 'CAPTURA APROFUNDADA';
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

        const fraseTiposShow = criarRotulo('Clique em quais tipos de show quer capturar:', '6px');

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
        btnShowsPassados.textContent = 'Shows passados';
        estilizarBotaoSecundario(btnShowsPassados);

        const btnProximosShows = document.createElement('button');
        btnProximosShows.type = 'button';
        btnProximosShows.textContent = 'Próximos shows';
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

        const fraseSelecionarShow = criarRotulo('Selecione o show em que a captura iniciará:', '6px');
        const selectShowInicial = criarSelectShow();

        const fraseSelecionarShowFinal = criarRotulo('Selecione o show em que a captura terminará:', '6px');
        const selectShowFinal = criarSelectShow();

        function preencherSelectComShows(selectEl, shows, indicePadrao) {
            selectEl.innerHTML = '';

            if (!ehPaginaListaShows) {
                selectEl.appendChild(
                    criarOpcaoLista('', 'Abra "Shows passados" ou "Próximos shows"')
                );
                selectEl.disabled = true;
                selectEl.style.opacity = '0.7';
                selectEl.style.cursor = 'not-allowed';
                return;
            }

            if (!shows.length) {
                selectEl.appendChild(
                    criarOpcaoLista('', 'Nenhum show com horário encontrado')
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
        linhaExportacao.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;';

        const btnExportar = document.createElement('button');
        btnExportar.type = 'button';
        btnExportar.textContent = 'Exportar CSV';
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
                const sufixoStatus = fila.pausado ? ` (${mensagemExtra || 'pausado'})` : '';
                if (Array.isArray(fila.urlsAlvo) && fila.urlsAlvo.length > 0) {
                    const atual = Math.min(fila.pausado ? (fila.feitos || fila.indiceAtual || 0) : (fila.indiceAtual + 1), fila.urlsAlvo.length);
                    linhaInfo.textContent = `Shows salvos: ${total}  |  Intervalo: ${atual}/${fila.urlsAlvo.length}${sufixoStatus}`;
                } else {
                    linhaInfo.textContent = `Shows salvos: ${total}  |  Auto: ${fila.feitos}/${fila.limite}${sufixoStatus}`;
                }
            } else {
                linhaInfo.textContent = mensagemExtra
                    ? `Shows salvos: ${total} (${mensagemExtra})`
                    : `Shows salvos: ${total}`;
            }
            atualizarEstadoBotaoCapturar();
            atualizarBotoesContinuar();
        }

        function concluirCapturaComAviso(statusCurto) {
            atualizarInterface(statusCurto);
            mostrarAviso('Captura concluída! Agora clique em "Exportar CSV" para salvar a captura.', 'sucesso', 0);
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
                const origem = eraIntervalo ? 'de intervalo' : 'rápida';
                const destino = novoModoIntervalo ? 'de intervalo' : 'rápida';
                return fnConfirmar(`Já existe uma fila ${origem} em andamento ou pausada. Deseja substituir pela captura ${destino}?`);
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
                if (!fnConfirmar('Outra aba alterou a fila de captura recentemente. Deseja assumir o controle nesta aba?')) {
                    atualizarInterface('conflito em outra aba');
                    mostrarAviso('Captura mantida na outra aba.', 'alerta');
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
                        mostrarAviso('Não encontrei shows dentro do intervalo selecionado.', 'erro');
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
                    atualizarInterface(`intervalo (${urlsIntervalo.length} shows)...`);
                    window.location.href = urlsIntervalo[0];
                    return;
                }

                const primeiroShowUrl = inicioEscolhido || obterLinkPrimeiroShowDaLista();
                if (!primeiroShowUrl) {
                    definirCapturarBloqueado(false);
                    atualizarEstadoBotaoCapturar();
                    mostrarAviso('Não encontrei links de Detalhes de shows nesta lista.', 'erro');
                    return;
                }
                salvarFila({ ativo: true, pausado: false, direcao, limite, feitos: 0, urlsAlvo: null, urlsProcessadas: [], indiceAtual: 0, proximaUrl: primeiroShowUrl });
                atualizarInterface('abrindo show escolhido...');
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
                mostrarAviso('Não foi possível detectar a banda do personagem. Abra a página da banda/artista e tente novamente.', 'alerta');
            }
        }

        function acionarContinuar() {
            const fila = carregarFila();
            if (!podeContinuarFila(fila)) return;

            if (verificarConflitoOutraAba(fila)) {
                if (!fnConfirmar('Outra aba atualizou esta fila recentemente. Deseja continuar mesmo assim?')) {
                    atualizarInterface('pausado (conflito em outra aba)');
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
                        concluirCapturaComAviso('intervalo concluído');
                        return;
                    }
                    const destinoPendente = fila.urlsAlvo[proximoIdxPendente];
                    fila.indiceAtual = proximoIdxPendente;
                    fila.proximaUrl = destinoPendente;
                    salvarFila(fila);
                    atualizarInterface('continuando...');
                    window.location.href = destinoPendente;
                    return;
                }

                fila.indiceAtual = idx;
                fila.proximaUrl = urlAlvo;
                salvarFila(fila);
                atualizarInterface('continuando...');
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
                concluirCapturaComAviso('fim da lista');
                return;
            }

            fila.proximaUrl = destino;
            salvarFila(fila);
            atualizarInterface('continuando...');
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
                atualizarInterface('pausado');
                mostrarAviso('Captura pausada. Clique em "Continuar" para retomar ou em "Limpar" para nova busca.', 'alerta');
            } else {
                limparFila();
                atualizarInterface('parado');
            }
        }

        function acionarLimpar() {
            if (fnConfirmar('Apagar todos os shows salvos, parar a coleta automática e liberar o botão Capturar para uma nova busca?')) {
                cancelarTimerNavegacaoCaptura();
                limparFila();
                salvarShows([]);
                definirCapturarBloqueado(false);
                atualizarInterface();
                mostrarAviso('Dados limpos. O botão Capturar foi liberado para uma nova busca.', 'info');
            }
        }

        function criarLinhaAcoesCaptura(usarIntervaloSeDisponivel) {
            const linha = document.createElement('div');
            linha.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;';

            const btnCapturar = document.createElement('button');
            btnCapturar.type = 'button';
            btnCapturar.textContent = 'Capturar';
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
            btnContinuar.textContent = 'Continuar';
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
            btnParar.textContent = 'Parar';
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
            btnLimpar.textContent = 'Limpar';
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
                    mostrarAviso('Não foi possível detectar a banda do personagem. Abra a página da banda/artista e tente novamente.', 'alerta');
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
                    mostrarAviso('Não foi possível detectar a banda do personagem. Abra a página da banda/artista e tente novamente.', 'alerta');
                }
            } finally {
                btnProximosShows.disabled = false;
            }
        };

        btnExportar.onclick = () => {
            const lista = carregarShows();
            if (!lista.length) {
                mostrarAviso('Nenhum show salvo ainda para exportar.', 'alerta');
                return;
            }
            exportarCSV(lista);
            mostrarAviso(`Arquivo CSV exportado com ${lista.length} show(s).`, 'sucesso');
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

        linhaExportacao.appendChild(btnExportar);

        corpoPainel.appendChild(linhaInfo);
        corpoPainel.appendChild(bannerAviso);
        corpoPainel.appendChild(cardRapida);
        corpoPainel.appendChild(criarSeparador());
        corpoPainel.appendChild(cardAprofundada);
        corpoPainel.appendChild(criarSeparador());
        corpoPainel.appendChild(linhaExportacao);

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
                atualizarInterface('pausado: conflito em outra aba');
                mostrarAviso('Outra aba modificou a fila. Captura pausada nesta aba.', 'alerta', 0);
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
                    concluirCapturaComAviso('intervalo concluído');
                    return;
                }

                const proximoUrl = fila.urlsAlvo[proximoIndice];
                fila.indiceAtual = proximoIndice;
                fila.proximaUrl = proximoUrl;
                salvarFila(fila);
                atualizarInterface(`indo em ${ATRASO_MS / 1000}s...`);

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
                concluirCapturaComAviso('limite atingido');
                return;
            }

            const proximoUrl = obterProximoLinkDetalhes(fila.direcao);
            if (!proximoUrl) {
                limparFila();
                concluirCapturaComAviso('fim da lista');
                return;
            }

            fila.proximaUrl = proximoUrl;
            salvarFila(fila);
            atualizarInterface(`indo em ${ATRASO_MS / 1000}s...`);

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
                        atualizarInterface('pausado ao voltar à lista');
                    } else {
                        window.location.href = filaInicial.urlsAlvo[idxPendente];
                    }
                } else if ((filaInicial.feitos || 0) > 0) {
                    filaInicial.ativo = false;
                    filaInicial.pausado = true;
                    salvarFila(filaInicial);
                    atualizarInterface('pausado ao voltar à lista');
                } else {
                    const showEscolhido = !selectShowInicial.disabled && selectShowInicial.value ? selectShowInicial.value : '';
                    const primeiroShowUrl = showEscolhido || obterLinkPrimeiroShowDaLista();
                    if (primeiroShowUrl) {
                        window.location.href = primeiroShowUrl;
                    } else {
                        limparFila();
                        definirCapturarBloqueado(false);
                        atualizarInterface('sem shows na lista');
                    }
                }
            } else {
                atualizarInterface();
            }
        } else if (filaInicial && filaInicial.pausado) {
            definirCapturarBloqueado(true);
            selectDir.value = filaInicial.direcao || (ehPaginaProximos ? 'next' : 'previous');
            inputQtd.value = String(normalizarQuantidade(filaInicial.limite));
            atualizarInterface('pausado');
        } else {
            atualizarInterface();
        }

        const controlador = {
            elemento: janelaShell.janela,
            desmontar() {
                cancelarTimerNavegacaoCaptura();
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
        nome: 'Banda - Capturador de shows',
        descricao: 'Passa pelos shows da banda (sozinho ou no trecho que você escolher) e anota cidade, horário, público, lucro, ingresso, músicas tocadas e avaliações em um arquivo CSV para abrir no Excel ou Google Sheets.',
        corDestaque: '#38bdf8',
        montar,
        desmontar
    };
}
