// ==UserScript==
// @name         Popmundo Utils
// @namespace    http://tampermonkey.net/
// @version      1.3.68
// @description  Janela principal do Popmundo Utils com módulos isolados abrindo no canto inferior direito, suporte a módulos sempre ativos e botão Guias (Quests & Conquistas).
// @author       Arcilio Guimarães
// @match        https://*.popmundo.com/*
// @match        http://*.popmundo.com/*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @grant        GM_xmlhttpRequest
// @connect      t.me
// @updateURL    https://raw.githubusercontent.com/arcilioguimaraes/popmundo-utils/main/popmundo-utils.user.js
// @downloadURL  https://raw.githubusercontent.com/arcilioguimaraes/popmundo-utils/main/popmundo-utils.user.js
// @run-at       document-idle
// ==/UserScript==

(() => {
  // src/core/storage.js
  function lerStorage(chave, padrao) {
    try {
      if (typeof GM_getValue === "function") {
        return GM_getValue(chave, padrao);
      }
      const raw = localStorage.getItem(chave);
      return raw !== null ? JSON.parse(raw) : padrao;
    } catch (e) {
      return padrao;
    }
  }
  function salvarStorage(chave, valor) {
    try {
      if (typeof GM_setValue === "function") {
        GM_setValue(chave, valor);
      } else {
        localStorage.setItem(chave, JSON.stringify(valor));
      }
    } catch (e) {
    }
  }

  // src/core/dom.js
  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
  function parseHTML(html) {
    return new DOMParser().parseFromString(html, "text/html");
  }
  function limparTexto(el) {
    return el ? el.textContent.replace(/\s+/g, " ").trim() : "";
  }

  // src/core/window.js
  function criarJanelaModuloDireita(idJanela, tituloModulo, corDestaque = "#38bdf8", onFechar = null) {
    const anterior = document.getElementById(idJanela);
    if (anterior && anterior.parentNode) {
      anterior.parentNode.removeChild(anterior);
    }
    const alvo = document.body || document.documentElement;
    if (!alvo) return null;
    const janelaMod = document.createElement("div");
    janelaMod.id = idJanela;
    janelaMod.style.cssText = [
      "position:fixed",
      "bottom:16px",
      "right:16px",
      "z-index:2147483647",
      "width:320px",
      "max-width:calc(100vw - 32px)",
      "max-height:calc(100vh - 32px)",
      "overflow-y:auto",
      "background:#181b22",
      "color:#ffffff",
      "border:1px solid #3c4459",
      "border-radius:12px",
      'font-family:"Segoe UI",system-ui,-apple-system,Arial,sans-serif',
      "font-size:12px",
      "box-shadow:0 12px 28px rgba(0,0,0,0.55)",
      "box-sizing:border-box"
    ].join(";");
    const cabecalho = document.createElement("div");
    cabecalho.style.cssText = [
      "display:flex",
      "align-items:center",
      "justify-content:space-between",
      "gap:8px",
      "padding:10px 12px",
      "background:#232732",
      "border-bottom:1px solid #2e3442"
    ].join(";");
    const esq = document.createElement("div");
    esq.style.cssText = "display:flex;align-items:center;gap:7px;min-width:0;";
    const dot = document.createElement("span");
    dot.style.cssText = [
      "width:8px",
      "height:8px",
      "border-radius:50%",
      `background:${corDestaque}`,
      "flex-shrink:0"
    ].join(";");
    const tituloEl = document.createElement("span");
    tituloEl.textContent = tituloModulo;
    tituloEl.style.cssText = [
      "font-size:13px",
      "font-weight:700",
      "color:#ffffff",
      "white-space:nowrap",
      "overflow:hidden",
      "text-overflow:ellipsis"
    ].join(";");
    const dirControles = document.createElement("div");
    dirControles.style.cssText = "display:flex;align-items:center;gap:5px;flex-shrink:0;";
    const btnMin = document.createElement("button");
    btnMin.type = "button";
    btnMin.textContent = "−";
    btnMin.title = "Minimizar ou expandir";
    btnMin.style.cssText = [
      "width:26px",
      "height:24px",
      "display:inline-flex",
      "align-items:center",
      "justify-content:center",
      "background:#2b303d",
      "color:#ffffff",
      "border:1px solid #3c4354",
      "border-radius:6px",
      "font-size:12px",
      "font-weight:700",
      "cursor:pointer"
    ].join(";");
    const btnFechar = document.createElement("button");
    btnFechar.type = "button";
    btnFechar.textContent = "×";
    btnFechar.title = "Fechar módulo";
    btnFechar.style.cssText = [
      "width:26px",
      "height:24px",
      "display:inline-flex",
      "align-items:center",
      "justify-content:center",
      "background:#3a1f24",
      "color:#fecdd3",
      "border:1px solid #7c3541",
      "border-radius:6px",
      "font-size:13px",
      "font-weight:700",
      "cursor:pointer"
    ].join(";");
    const corpo = document.createElement("div");
    corpo.style.cssText = "padding:11px 12px;";
    let minimizado = false;
    btnMin.onclick = () => {
      minimizado = !minimizado;
      corpo.style.display = minimizado ? "none" : "block";
      btnMin.textContent = minimizado ? "+" : "−";
    };
    const destruir = () => {
      if (janelaMod.parentNode) {
        janelaMod.parentNode.removeChild(janelaMod);
      }
    };
    btnFechar.onclick = () => {
      if (typeof onFechar === "function") {
        onFechar();
      } else {
        destruir();
      }
    };
    esq.appendChild(dot);
    esq.appendChild(tituloEl);
    dirControles.appendChild(btnMin);
    dirControles.appendChild(btnFechar);
    cabecalho.appendChild(esq);
    cabecalho.appendChild(dirControles);
    janelaMod.appendChild(cabecalho);
    janelaMod.appendChild(corpo);
    alvo.appendChild(janelaMod);
    return {
      janela: janelaMod,
      corpo,
      destruir
    };
  }

  // src/modules/banda-capturador-shows.js
  function criarModuloCapturadorShows() {
    const ATRASO_MS = 1500;
    const QTD_MIN = 1;
    const QTD_MAX = 1e3;
    const KEY_SHOWS = "popmundo_shows_capturados_v1";
    const KEY_FILA = "popmundo_fila_captura_v1";
    const KEY_BLOQUEIO_CAPTURAR = "popmundo_capturar_bloqueado_v1";
    const ID_JANELA_MODULO = "popmundo-modulo-capturador-shows";
    const ABA_ID = `aba_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    let ultimaVersaoFilaVista = null;
    let instanciaAtiva = null;
    function lerValor(chave, padrao) {
      try {
        if (typeof GM_getValue === "function") {
          const val = GM_getValue(chave, null);
          if (val !== null && val !== void 0) return val;
        }
      } catch (e) {
      }
      try {
        const ls = localStorage.getItem(chave);
        if (ls !== null) return ls;
      } catch (e) {
      }
      return padrao;
    }
    function gravarValor(chave, valor) {
      try {
        if (typeof GM_setValue === "function") {
          GM_setValue(chave, valor);
        }
      } catch (e) {
      }
      try {
        localStorage.setItem(chave, valor);
      } catch (e) {
      }
    }
    function normalizarQuantidade(valorBruto) {
      const parsed = parseInt(valorBruto, 10);
      if (Number.isNaN(parsed)) return 20;
      return Math.min(QTD_MAX, Math.max(QTD_MIN, parsed));
    }
    function isCapturarBloqueado() {
      const raw = lerValor(KEY_BLOQUEIO_CAPTURAR, "false");
      return raw === true || String(raw).toLowerCase() === "true";
    }
    function definirCapturarBloqueado(bloqueado) {
      gravarValor(KEY_BLOQUEIO_CAPTURAR, bloqueado ? "true" : "false");
    }
    function limparTextoLocal(el) {
      return el ? el.textContent.replace(/\s+/g, " ").trim() : "";
    }
    function obterEstrelas(container) {
      if (!container) return "";
      const divEstrelas = container.querySelector('div[title*="estrelas"], div[title*="stars"], [title*="estrelas"], [title*="stars"]');
      if (divEstrelas && divEstrelas.getAttribute("title")) {
        return divEstrelas.getAttribute("title").replace(/\s+(?:de\s+5\s+estrelas|of\s+5\s+stars)/i, "").trim();
      }
      return limparTextoLocal(container);
    }
    function obterValorPorRotulo(containerSeletor, rotuloAlvo) {
      const root = document.querySelector(containerSeletor);
      if (!root) return "";
      const linhas = root.querySelectorAll("tr");
      for (const tr of linhas) {
        const tds = tr.querySelectorAll("td");
        if (tds.length >= 2) {
          const rotulo = limparTextoLocal(tds[0]).replace(/:$/, "").toLowerCase();
          if (rotulo === rotuloAlvo.toLowerCase()) {
            return limparTextoLocal(tds[1]);
          }
        }
      }
      return "";
    }
    function extrairResenhaSetlist() {
      const boxSetlist = document.querySelector('[id$="_divSetlistRating"], #ctl00_cphLeftColumn_ctl01_divSetlistRating');
      if (!boxSetlist) return "";
      const celulaNota = boxSetlist.querySelector("td:last-child");
      return obterEstrelas(celulaNota);
    }
    function extrairCriticaCurta() {
      let musicasTocadas = "";
      let notaShow = "";
      const caixas = document.querySelectorAll("#ppm-content .box, .box");
      for (const box of caixas) {
        const h2 = box.querySelector("h2");
        const tituloBox = h2 ? limparTextoLocal(h2).toLowerCase() : "";
        if (tituloBox === "crítica curta" || tituloBox === "critica curta" || tituloBox === "short review") {
          const textoBox = limparTextoLocal(box);
          const matchMusicas = textoBox.match(/(\d+)\s+(?:músicas?\s+(?:foram\s+)?tocadas|songs?\s+(?:were|was)?\s*played)/i);
          if (matchMusicas) {
            musicasTocadas = matchMusicas[1];
          }
          const strongGeral = box.querySelector("p strong");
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
      const horario = obterValorPorRotulo("#ppm-content .box table", "Horário") || obterValorPorRotulo("#ppm-content .box table", "Time") || obterValorPorRotulo(".box table", "Horário") || obterValorPorRotulo(".box table", "Time");
      const publico = limparTextoLocal(document.querySelector('[id$="_trAudience"] td:last-child, #ctl00_cphLeftColumn_ctl01_trAudience td:last-child'));
      const lucrosArtista = limparTextoLocal(document.querySelector('[id$="_trArtistProfit"] td:last-child, #ctl00_cphLeftColumn_ctl01_trArtistProfit td:last-child'));
      const eqContainer = document.querySelector('[id$="_trStageEquipment"] td:last-child, #ctl00_cphLeftColumn_ctl01_trStageEquipment td:last-child');
      const midiaContainer = document.querySelector('[id$="_trMediaExposure"] td:last-child, #ctl00_cphLeftColumn_ctl01_trMediaExposure td:last-child');
      const equipamentoPalco = obterEstrelas(eqContainer);
      const exposicaoMidia = obterEstrelas(midiaContainer);
      const precoIngresso = obterValorPorRotulo("#ppm-content .box table", "Preço do ingresso") || obterValorPorRotulo("#ppm-content .box", "Preço do ingresso") || obterValorPorRotulo("#ppm-content .box table", "Ticket price") || obterValorPorRotulo("#ppm-content .box", "Ticket price") || obterValorPorRotulo(".box table", "Preço do ingresso") || obterValorPorRotulo(".box table", "Ticket price");
      const { musicasTocadas, notaShow } = extrairCriticaCurta();
      const resenhaSetlist = extrairResenhaSetlist();
      const avaliacoesMembros = [];
      const tabelasData = document.querySelectorAll("#ppm-content table.data, table.data");
      for (const tabela of tabelasData) {
        const primeiroTh = tabela.querySelector("th");
        const headerTh = primeiroTh ? limparTextoLocal(primeiroTh).toLowerCase() : "";
        if (headerTh === "integrantes" || headerTh === "members" || headerTh === "band members") {
          const linhas = tabela.querySelectorAll("tr");
          for (let i = 1; i < linhas.length; i++) {
            const cols = linhas[i].querySelectorAll("td");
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
        avaliacao_integrantes: avaliacoesMembros.join(" | "),
        url: window.location.href
      };
    }
    function normalizarUrlShow(url) {
      if (!url) return "";
      try {
        const u = new URL(url, window.location.origin);
        return `${u.pathname.replace(/\/+$/, "").toLowerCase()}${u.search.toLowerCase()}`;
      } catch (e) {
        return String(url).split("#")[0].replace(/\/+$/, "").trim().toLowerCase();
      }
    }
    function carregarShows() {
      try {
        const parsed = JSON.parse(lerValor(KEY_SHOWS, "[]"));
        return Array.isArray(parsed) ? parsed : [];
      } catch (e) {
        return [];
      }
    }
    function salvarShows(lista) {
      const atual = carregarShows();
      const mapa = /* @__PURE__ */ new Map();
      atual.forEach((item) => {
        if (item && item.url) mapa.set(normalizarUrlShow(item.url), item);
      });
      if (Array.isArray(lista)) {
        if (lista.length === 0) {
          mapa.clear();
        } else {
          lista.forEach((item) => {
            if (item && item.url) mapa.set(normalizarUrlShow(item.url), item);
          });
        }
      }
      gravarValor(KEY_SHOWS, JSON.stringify(Array.from(mapa.values())));
    }
    function carregarFila() {
      try {
        const parsed = JSON.parse(lerValor(KEY_FILA, "null"));
        if (!parsed || typeof parsed !== "object") return null;
        return parsed;
      } catch (e) {
        return null;
      }
    }
    function salvarFila(estado) {
      if (!estado || typeof estado !== "object") {
        limparFila();
        return;
      }
      const agora = Date.now();
      const payload = {
        ...estado,
        donoAbaId: ABA_ID,
        atualizadoEm: agora,
        versao: (typeof estado.versao === "number" ? estado.versao : 0) + 1
      };
      ultimaVersaoFilaVista = payload.versao;
      gravarValor(KEY_FILA, JSON.stringify(payload));
    }
    function limparFila() {
      ultimaVersaoFilaVista = null;
      gravarValor(KEY_FILA, "null");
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
      const idx = lista.findIndex((item) => normalizarUrlShow(item.url) === normAtual);
      if (idx >= 0) {
        lista[idx] = dados;
      } else {
        lista.push(dados);
      }
      salvarShows(lista);
    }
    function obterProximoLinkDetalhes(direcao) {
      const seletor = direcao === "previous" ? '[id$="_lnkPreviousShow"], #ctl00_cphLeftColumn_ctl01_lnkPreviousShow' : '[id$="_lnkNextShow"], #ctl00_cphLeftColumn_ctl01_lnkNextShow';
      const link = document.querySelector(seletor);
      if (!link || !link.href) return null;
      return link.href;
    }
    function extrairIdArtistaDeDocumento(doc, pathnameAtual = "", permitirConteudoPrincipal = false) {
      if (pathnameAtual) {
        const matchPath = String(pathnameAtual).match(/\/Artist\/(?:Equipment|Vehicle|Crew|PastPerformances|UpcomingPerformances)?\/?(\d+)(?:$|[?#\/])/i);
        if (matchPath && matchPath[1]) return matchPath[1];
      }
      if (!doc) return "";
      const seletoresMenu = [
        '#ppm-sidemenu a[href*="/Artist/"]',
        '#ctl00_cphRightColumn a[href*="/Artist/"]',
        '.sidemenu a[href*="/Artist/"]',
        '.menu a[href*="/Artist/"]'
      ];
      for (const sel of seletoresMenu) {
        const linksMenu = Array.from(doc.querySelectorAll(sel));
        for (const a of linksMenu) {
          const href = String(a.getAttribute("href") || a.href || "");
          const m = href.match(/\/Artist\/(?:Equipment|Vehicle|Crew|PastPerformances|UpcomingPerformances)?\/?(\d+)(?:$|[?#])/i);
          if (m && m[1]) return m[1];
        }
      }
      if (permitirConteudoPrincipal) {
        const linksBandaPerfil = Array.from(doc.querySelectorAll('#ctl00_cphLeftColumn a[href*="/Artist/"], #ppm-content a[href*="/Artist/"]'));
        for (const a of linksBandaPerfil) {
          const href = String(a.getAttribute("href") || a.href || "");
          const m = href.match(/\/Artist\/(\d+)(?:$|[?#])/i);
          if (m && m[1]) return m[1];
        }
      }
      return "";
    }
    async function resolverIdArtistaPersonagemAtual() {
      const artistIdDireto = extrairIdArtistaDeDocumento(document, window.location.pathname, false);
      if (artistIdDireto) return artistIdDireto;
      try {
        const urlChar = new URL("/World/Popmundo.aspx/Character", window.location.origin).href;
        const res = await fetch(urlChar, { credentials: "include" });
        if (!res.ok) return "";
        const html = await res.text();
        const docChar = parseHTML(html);
        let pathnameFinal = "";
        try {
          pathnameFinal = new URL(res.url || urlChar, window.location.origin).pathname;
        } catch (_) {
        }
        const artistIdChar = extrairIdArtistaDeDocumento(docChar, pathnameFinal, true);
        if (artistIdChar) return artistIdChar;
      } catch (_) {
      }
      return "";
    }
    function obterNomeArquivoShowsCSV(shows) {
      let nomeBanda = "";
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
      const slug = String(nomeBanda || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
      return slug ? `shows_${slug}.csv` : "shows_banda.csv";
    }
    async function obterUrlListaShows(tipo) {
      const rota = tipo === "upcoming" ? "UpcomingPerformances" : "PastPerformances";
      const linkMenu = document.querySelector(
        `#ppm-sidemenu a[href*="/Artist/${rota}/"], #ctl00_cphRightColumn a[href*="/Artist/${rota}/"], .sidemenu a[href*="/Artist/${rota}/"], .menu a[href*="/Artist/${rota}/"]`
      );
      if (linkMenu && linkMenu.href) return linkMenu.href;
      const idArtista = await resolverIdArtistaPersonagemAtual();
      if (idArtista) {
        return `${window.location.origin}/World/Popmundo.aspx/Artist/${rota}/${idArtista}`;
      }
      return null;
    }
    function listarShowsComDataHora() {
      let linhas = Array.from(document.querySelectorAll("#tableold tbody tr"));
      if (!linhas.length) {
        linhas = Array.from(document.querySelectorAll("table.data tbody tr")).filter(
          (tr) => tr.querySelector('a[href*="PerformanceDetails"]')
        );
      }
      const shows = [];
      const vistos = /* @__PURE__ */ new Set();
      for (const tr of linhas) {
        const tds = tr.querySelectorAll("td");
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
      const idxInicio = shows.findIndex((s) => normalizarUrlShow(s.url) === normInicio);
      const idxFinal = shows.findIndex((s) => normalizarUrlShow(s.url) === normFinal);
      if (idxInicio < 0 && idxFinal < 0) return shows.map((s) => s.url);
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
        if (a.href && !a.id.includes("lnkPreviousShow") && !a.id.includes("lnkNextShow")) {
          return a.href;
        }
      }
      return null;
    }
    function escaparCSV(valor) {
      const texto = String(valor ?? "").replace(/"/g, '""');
      return `"${texto}"`;
    }
    function exportarCSV(shows) {
      const cabecalho = [
        "Artista",
        "Local",
        "Cidade",
        "Horário",
        "Público",
        "Lucros do artista",
        "Equipamento de palco",
        "Exposição à mídia",
        "Preço do ingresso",
        "Músicas tocadas",
        "Nota do show",
        "Resenha do setlist",
        "Avaliação dos integrantes",
        "URL"
      ];
      const campos = [
        "artista",
        "local",
        "cidade",
        "horario",
        "publico",
        "lucros_artista",
        "equipamento_palco",
        "exposicao_midia",
        "preco_ingresso",
        "musicas_tocadas",
        "nota_show",
        "resenha_setlist",
        "avaliacao_integrantes",
        "url"
      ];
      const linhas = [cabecalho.map(escaparCSV).join(",")];
      shows.forEach((item) => {
        linhas.push(campos.map((c) => escaparCSV(item[c])).join(","));
      });
      const blob = new Blob(["\uFEFF" + linhas.join("\n")], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = obterNomeArquivoShowsCSV(shows);
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }
    function criarSeparador() {
      const sep = document.createElement("div");
      sep.style.cssText = "height:1px;background:#3a4257;margin:10px 0;";
      return sep;
    }
    function montar(opcoes = {}) {
      if (instanciaAtiva && typeof instanciaAtiva.desmontar === "function") {
        instanciaAtiva.desmontar();
      }
      const fnConfirmar = typeof opcoes.confirmar === "function" ? opcoes.confirmar : (msg) => window.confirm(msg);
      const janelaShell = criarJanelaModuloDireita(
        ID_JANELA_MODULO,
        "Banda - Capturador de shows",
        "#38bdf8",
        () => {
          if (instanciaAtiva) instanciaAtiva.desmontar();
          if (typeof opcoes.onFechar === "function") opcoes.onFechar();
        }
      );
      if (!janelaShell) return null;
      const ehPaginaDetalhes = /\/Artist\/PerformanceDetails\//i.test(window.location.pathname);
      const ehPaginaPassados = /\/Artist\/PastPerformances\//i.test(window.location.pathname);
      const ehPaginaProximos = /\/Artist\/UpcomingPerformances\//i.test(window.location.pathname);
      const ehPaginaListaShows = ehPaginaPassados || ehPaginaProximos;
      const corpoPainel = document.createElement("div");
      const linhaInfo = document.createElement("div");
      linhaInfo.style.cssText = [
        "display:block",
        "background:#232836",
        "border:1px solid #394157",
        "border-left:3px solid #38bdf8",
        "border-radius:7px",
        "padding:6px 9px",
        "margin-bottom:8px",
        "font-size:11px",
        "font-weight:600",
        "color:#ffffff"
      ].join(";");
      const bannerAviso = document.createElement("div");
      bannerAviso.style.cssText = [
        "display:none",
        "border-radius:7px",
        "padding:6px 9px",
        "margin-bottom:10px",
        "font-size:11px",
        "line-height:1.35",
        "font-weight:600"
      ].join(";");
      let timerAviso = null;
      function mostrarAviso(mensagem, tipo = "info", duracaoMs = 6e3) {
        if (timerAviso) {
          clearTimeout(timerAviso);
          timerAviso = null;
        }
        const paletas = {
          sucesso: { bg: "#133a2c", border: "#258464", color: "#d1fae5" },
          alerta: { bg: "#3b2f1e", border: "#926c2d", color: "#fde68a" },
          erro: { bg: "#3a1f24", border: "#8b3a47", color: "#fecdd3" },
          info: { bg: "#1e293b", border: "#38bdf8", color: "#e0f2fe" }
        };
        const p = paletas[tipo] || paletas.info;
        bannerAviso.style.background = p.bg;
        bannerAviso.style.border = `1px solid ${p.border}`;
        bannerAviso.style.color = p.color;
        bannerAviso.textContent = mensagem;
        bannerAviso.style.display = "block";
        if (duracaoMs > 0) {
          timerAviso = setTimeout(() => {
            bannerAviso.style.display = "none";
            timerAviso = null;
          }, duracaoMs);
        }
      }
      function criarCardSecao() {
        const card = document.createElement("div");
        card.style.cssText = [
          "background:#1e2330",
          "border:1px solid #2f364a",
          "border-radius:9px",
          "padding:9px 10px"
        ].join(";");
        return card;
      }
      const cardRapida = criarCardSecao();
      const fraseCapturaRapida = document.createElement("div");
      fraseCapturaRapida.textContent = "CAPTURA RÁPIDA";
      fraseCapturaRapida.style.cssText = [
        "font-size:11px",
        "font-weight:700",
        "letter-spacing:0.5px",
        "color:#7dd3fc",
        "margin-bottom:8px"
      ].join(";");
      const linhaOpcoes = document.createElement("div");
      linhaOpcoes.style.cssText = "margin-bottom:8px;display:flex;align-items:center;gap:6px;flex-wrap:wrap;";
      const labelDir = document.createElement("span");
      labelDir.textContent = "Sentido:";
      labelDir.style.cssText = "font-size:11px;font-weight:600;color:#ffffff;";
      const selectDir = document.createElement("select");
      selectDir.innerHTML = `
            <option value="previous" style="background:#232733;color:#ffffff;">Anteriores («)</option>
            <option value="next" style="background:#232733;color:#ffffff;">Próximos (»)</option>
        `;
      selectDir.style.cssText = [
        "padding:3px 6px",
        "background:#232733",
        "color:#ffffff",
        "border:1px solid #444c61",
        "border-radius:6px",
        "font-size:11px"
      ].join(";");
      selectDir.value = ehPaginaProximos ? "next" : "previous";
      const labelQtd = document.createElement("span");
      labelQtd.textContent = "Qtd:";
      labelQtd.style.cssText = "font-size:11px;font-weight:600;color:#ffffff;";
      const inputQtd = document.createElement("input");
      inputQtd.type = "number";
      inputQtd.min = String(QTD_MIN);
      inputQtd.max = String(QTD_MAX);
      inputQtd.value = "20";
      inputQtd.style.cssText = [
        "width:56px",
        "padding:3px 6px",
        "background:#232733",
        "color:#ffffff",
        "border:1px solid #444c61",
        "border-radius:6px",
        "font-size:11px"
      ].join(";");
      inputQtd.onchange = () => {
        inputQtd.value = String(normalizarQuantidade(inputQtd.value));
      };
      const notaCapturaRapida = document.createElement("div");
      notaCapturaRapida.textContent = `Aviso: após iniciar uma captura, se quiser alterar os parâmetros, clique em Parar e depois em Limpar (Qtd: ${QTD_MIN} a ${QTD_MAX}).`;
      notaCapturaRapida.style.cssText = [
        "margin-top:7px",
        "font-size:10px",
        "line-height:1.35",
        "color:#cbd5e1"
      ].join(";");
      const cardAprofundada = criarCardSecao();
      const fraseCapturaAprofundada = document.createElement("div");
      fraseCapturaAprofundada.textContent = "CAPTURA APROFUNDADA";
      fraseCapturaAprofundada.style.cssText = [
        "font-size:11px",
        "font-weight:700",
        "letter-spacing:0.5px",
        "color:#c4b5fd",
        "margin-bottom:8px"
      ].join(";");
      function criarRotulo(texto, margemBaixo) {
        const lbl = document.createElement("div");
        lbl.textContent = texto;
        lbl.style.cssText = `font-size:11px;font-weight:600;color:#ffffff;margin-bottom:${margemBaixo};`;
        return lbl;
      }
      const fraseTiposShow = criarRotulo("Clique em quais tipos de show quer capturar:", "6px");
      const linhaAtalhos = document.createElement("div");
      linhaAtalhos.style.cssText = "margin-bottom:8px;display:flex;flex-wrap:wrap;gap:6px;";
      function estilizarBotaoSecundario(btn) {
        btn.style.cssText = [
          "padding:5px 9px",
          "cursor:pointer",
          "background:#282f40",
          "color:#ffffff",
          "border:1px solid #454f69",
          "border-radius:7px",
          "font-size:11px",
          "font-weight:600"
        ].join(";");
      }
      const btnShowsPassados = document.createElement("button");
      btnShowsPassados.type = "button";
      btnShowsPassados.textContent = "Shows passados";
      estilizarBotaoSecundario(btnShowsPassados);
      const btnProximosShows = document.createElement("button");
      btnProximosShows.type = "button";
      btnProximosShows.textContent = "Próximos shows";
      estilizarBotaoSecundario(btnProximosShows);
      function criarSelectShow() {
        const sel = document.createElement("select");
        sel.style.cssText = [
          "width:100%",
          "padding:5px 7px",
          "background:#232733",
          "background-color:#232733",
          "color:#ffffff",
          "border:1px solid #4a536b",
          "border-radius:7px",
          "font-size:10.5px",
          "margin-bottom:8px",
          "box-sizing:border-box"
        ].join(";");
        return sel;
      }
      function criarOpcaoLista(valor, texto) {
        const opt = document.createElement("option");
        opt.value = valor;
        opt.textContent = texto;
        opt.style.backgroundColor = "#232733";
        opt.style.color = "#ffffff";
        opt.style.fontSize = "10.5px";
        return opt;
      }
      const fraseSelecionarShow = criarRotulo("Selecione o show em que a captura iniciará:", "6px");
      const selectShowInicial = criarSelectShow();
      const fraseSelecionarShowFinal = criarRotulo("Selecione o show em que a captura terminará:", "6px");
      const selectShowFinal = criarSelectShow();
      function preencherSelectComShows(selectEl, shows, indicePadrao) {
        selectEl.innerHTML = "";
        if (!ehPaginaListaShows) {
          selectEl.appendChild(
            criarOpcaoLista("", 'Abra "Shows passados" ou "Próximos shows"')
          );
          selectEl.disabled = true;
          selectEl.style.opacity = "0.7";
          selectEl.style.cursor = "not-allowed";
          return;
        }
        if (!shows.length) {
          selectEl.appendChild(
            criarOpcaoLista("", "Nenhum show com horário encontrado")
          );
          selectEl.disabled = true;
          selectEl.style.opacity = "0.8";
          selectEl.style.cursor = "not-allowed";
          return;
        }
        selectEl.disabled = false;
        selectEl.style.opacity = "1";
        selectEl.style.cursor = "pointer";
        shows.forEach((show, indice) => {
          selectEl.appendChild(
            criarOpcaoLista(show.url, `${indice + 1}. ${show.label}`)
          );
        });
        if (typeof indicePadrao === "number" && indicePadrao >= 0 && indicePadrao < shows.length) {
          selectEl.selectedIndex = indicePadrao;
        }
      }
      function atualizarCaixasDataHora() {
        const shows = ehPaginaListaShows ? listarShowsComDataHora() : [];
        preencherSelectComShows(selectShowInicial, shows, 0);
        preencherSelectComShows(selectShowFinal, shows, shows.length > 0 ? shows.length - 1 : 0);
      }
      const linhaExportacao = document.createElement("div");
      linhaExportacao.style.cssText = "display:flex;flex-wrap:wrap;gap:6px;";
      const btnExportar = document.createElement("button");
      btnExportar.type = "button";
      btnExportar.textContent = "Exportar CSV";
      btnExportar.style.cssText = [
        "width:100%",
        "padding:6px 10px",
        "cursor:pointer",
        "background:#164e3b",
        "color:#ffffff",
        "border:1px solid #258464",
        "border-radius:7px",
        "font-size:12px",
        "font-weight:700"
      ].join(";");
      const botoesCapturar = [];
      const botoesContinuar = [];
      function atualizarEstadoBotaoCapturar() {
        const bloqueado = isCapturarBloqueado();
        botoesCapturar.forEach((btn) => {
          btn.disabled = bloqueado;
          if (bloqueado) {
            btn.style.background = "#1f2937";
            btn.style.color = "#9ca3af";
            btn.style.border = "1px solid #374151";
            btn.style.opacity = "0.65";
            btn.style.cursor = "not-allowed";
          } else {
            btn.style.background = "#2563eb";
            btn.style.color = "#ffffff";
            btn.style.border = "1px solid #3b82f6";
            btn.style.opacity = "1";
            btn.style.cursor = "pointer";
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
        botoesContinuar.forEach((btn) => {
          btn.disabled = !habilitado;
          if (habilitado) {
            btn.style.background = "#0f766e";
            btn.style.color = "#ffffff";
            btn.style.border = "1px solid #14b8a6";
            btn.style.opacity = "1";
            btn.style.cursor = "pointer";
          } else {
            btn.style.background = "#1f2937";
            btn.style.color = "#9ca3af";
            btn.style.border = "1px solid #374151";
            btn.style.opacity = "0.65";
            btn.style.cursor = "not-allowed";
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
          const sufixoStatus = fila.pausado ? ` (${mensagemExtra || "pausado"})` : "";
          if (Array.isArray(fila.urlsAlvo) && fila.urlsAlvo.length > 0) {
            const atual = Math.min(fila.pausado ? fila.feitos || fila.indiceAtual || 0 : fila.indiceAtual + 1, fila.urlsAlvo.length);
            linhaInfo.textContent = `Shows salvos: ${total}  |  Intervalo: ${atual}/${fila.urlsAlvo.length}${sufixoStatus}`;
          } else {
            linhaInfo.textContent = `Shows salvos: ${total}  |  Auto: ${fila.feitos}/${fila.limite}${sufixoStatus}`;
          }
        } else {
          linhaInfo.textContent = mensagemExtra ? `Shows salvos: ${total} (${mensagemExtra})` : `Shows salvos: ${total}`;
        }
        atualizarEstadoBotaoCapturar();
        atualizarBotoesContinuar();
      }
      function concluirCapturaComAviso(statusCurto) {
        atualizarInterface(statusCurto);
        mostrarAviso('Captura concluída! Agora clique em "Exportar CSV" para salvar a captura.', "sucesso", 0);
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
        if (!filaAtual || !filaAtual.ativo && !filaAtual.pausado) {
          return true;
        }
        const eraIntervalo = Array.isArray(filaAtual.urlsAlvo) && filaAtual.urlsAlvo.length > 0;
        if (eraIntervalo !== novoModoIntervalo) {
          const origem = eraIntervalo ? "de intervalo" : "rápida";
          const destino = novoModoIntervalo ? "de intervalo" : "rápida";
          return fnConfirmar(`Já existe uma fila ${origem} em andamento ou pausada. Deseja substituir pela captura ${destino}?`);
        }
        return true;
      }
      function resolverProximoIndiceIntervalo(urlsAlvo, indiceAtual, urlsProcessadasNorm, urlAtualNorm) {
        const idxExato = urlsAlvo.findIndex((u) => normalizarUrlShow(u) === urlAtualNorm);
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
          if (!fnConfirmar("Outra aba alterou a fila de captura recentemente. Deseja assumir o controle nesta aba?")) {
            atualizarInterface("conflito em outra aba");
            mostrarAviso("Captura mantida na outra aba.", "alerta");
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
          const inicioEscolhido = !selectShowInicial.disabled && selectShowInicial.value ? selectShowInicial.value : shows[0] ? shows[0].url : "";
          const finalEscolhido = !selectShowFinal.disabled && selectShowFinal.value ? selectShowFinal.value : shows.length > 0 ? shows[shows.length - 1].url : inicioEscolhido;
          if (modoIntervalo && shows.length > 0) {
            const urlsIntervalo = construirIntervaloShows(shows, inicioEscolhido, finalEscolhido);
            if (!urlsIntervalo.length) {
              definirCapturarBloqueado(false);
              atualizarEstadoBotaoCapturar();
              mostrarAviso("Não encontrei shows dentro do intervalo selecionado.", "erro");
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
            mostrarAviso("Não encontrei links de Detalhes de shows nesta lista.", "erro");
            return;
          }
          salvarFila({ ativo: true, pausado: false, direcao, limite, feitos: 0, urlsAlvo: null, urlsProcessadas: [], indiceAtual: 0, proximaUrl: primeiroShowUrl });
          atualizarInterface("abrindo show escolhido...");
          window.location.href = primeiroShowUrl;
          return;
        }
        if (ehPaginaDetalhes) {
          salvarFila({ ativo: true, pausado: false, direcao, limite, feitos: 0, urlsAlvo: null, urlsProcessadas: [], indiceAtual: 0, proximaUrl: window.location.href });
          executarPassoDetalhes();
          return;
        }
        const urlDestino = direcao === "next" ? await obterUrlListaShows("upcoming") : await obterUrlListaShows("past");
        if (urlDestino) {
          salvarFila({ ativo: true, pausado: false, direcao, limite, feitos: 0, urlsAlvo: null, urlsProcessadas: [], indiceAtual: 0, proximaUrl: null });
          window.location.href = urlDestino;
        } else {
          definirCapturarBloqueado(false);
          atualizarEstadoBotaoCapturar();
          mostrarAviso("Não foi possível detectar a banda do personagem. Abra a página da banda/artista e tente novamente.", "alerta");
        }
      }
      function acionarContinuar() {
        const fila = carregarFila();
        if (!podeContinuarFila(fila)) return;
        if (verificarConflitoOutraAba(fila)) {
          if (!fnConfirmar("Outra aba atualizou esta fila recentemente. Deseja continuar mesmo assim?")) {
            atualizarInterface("pausado (conflito em outra aba)");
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
              concluirCapturaComAviso("intervalo concluído");
              return;
            }
            const destinoPendente = fila.urlsAlvo[proximoIdxPendente];
            fila.indiceAtual = proximoIdxPendente;
            fila.proximaUrl = destinoPendente;
            salvarFila(fila);
            atualizarInterface("continuando...");
            window.location.href = destinoPendente;
            return;
          }
          fila.indiceAtual = idx;
          fila.proximaUrl = urlAlvo;
          salvarFila(fila);
          atualizarInterface("continuando...");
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
          concluirCapturaComAviso("fim da lista");
          return;
        }
        fila.proximaUrl = destino;
        salvarFila(fila);
        atualizarInterface("continuando...");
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
          atualizarInterface("pausado");
          mostrarAviso('Captura pausada. Clique em "Continuar" para retomar ou em "Limpar" para nova busca.', "alerta");
        } else {
          limparFila();
          atualizarInterface("parado");
        }
      }
      function acionarLimpar() {
        if (fnConfirmar("Apagar todos os shows salvos, parar a coleta automática e liberar o botão Capturar para uma nova busca?")) {
          cancelarTimerNavegacaoCaptura();
          limparFila();
          salvarShows([]);
          definirCapturarBloqueado(false);
          atualizarInterface();
          mostrarAviso("Dados limpos. O botão Capturar foi liberado para uma nova busca.", "info");
        }
      }
      function criarLinhaAcoesCaptura(usarIntervaloSeDisponivel) {
        const linha = document.createElement("div");
        linha.style.cssText = "display:flex;flex-wrap:wrap;gap:6px;";
        const btnCapturar = document.createElement("button");
        btnCapturar.type = "button";
        btnCapturar.textContent = "Capturar";
        btnCapturar.style.cssText = [
          "padding:5px 9px",
          "cursor:pointer",
          "background:#2563eb",
          "color:#ffffff",
          "border:1px solid #3b82f6",
          "border-radius:7px",
          "font-size:11px",
          "font-weight:700"
        ].join(";");
        btnCapturar.onclick = () => acionarCapturar(usarIntervaloSeDisponivel);
        botoesCapturar.push(btnCapturar);
        const btnContinuar = document.createElement("button");
        btnContinuar.type = "button";
        btnContinuar.textContent = "Continuar";
        btnContinuar.disabled = true;
        btnContinuar.style.cssText = [
          "padding:5px 8px",
          "cursor:not-allowed",
          "background:#1f2937",
          "color:#9ca3af",
          "border:1px solid #374151",
          "border-radius:7px",
          "font-size:11px",
          "font-weight:700",
          "opacity:0.65"
        ].join(";");
        btnContinuar.onclick = acionarContinuar;
        botoesContinuar.push(btnContinuar);
        const btnParar = document.createElement("button");
        btnParar.type = "button";
        btnParar.textContent = "Parar";
        btnParar.style.cssText = [
          "padding:5px 8px",
          "cursor:pointer",
          "background:#3b2f1e",
          "color:#fde68a",
          "border:1px solid #785b2c",
          "border-radius:7px",
          "font-size:11px",
          "font-weight:600"
        ].join(";");
        btnParar.onclick = acionarParar;
        const btnLimpar = document.createElement("button");
        btnLimpar.type = "button";
        btnLimpar.textContent = "Limpar";
        btnLimpar.style.cssText = [
          "padding:5px 8px",
          "cursor:pointer",
          "background:#3a1f24",
          "color:#fecdd3",
          "border:1px solid #7c3541",
          "border-radius:7px",
          "font-size:11px",
          "font-weight:600"
        ].join(";");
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
          const urlPassados = await obterUrlListaShows("past");
          if (urlPassados) {
            window.location.href = urlPassados;
          } else {
            mostrarAviso("Não foi possível detectar a banda do personagem. Abra a página da banda/artista e tente novamente.", "alerta");
          }
        } finally {
          btnShowsPassados.disabled = false;
        }
      };
      btnProximosShows.onclick = async () => {
        btnProximosShows.disabled = true;
        try {
          const urlProximos = await obterUrlListaShows("upcoming");
          if (urlProximos) {
            window.location.href = urlProximos;
          } else {
            mostrarAviso("Não foi possível detectar a banda do personagem. Abra a página da banda/artista e tente novamente.", "alerta");
          }
        } finally {
          btnProximosShows.disabled = false;
        }
      };
      btnExportar.onclick = () => {
        const lista = carregarShows();
        if (!lista.length) {
          mostrarAviso("Nenhum show salvo ainda para exportar.", "alerta");
          return;
        }
        exportarCSV(lista);
        mostrarAviso(`Arquivo CSV exportado com ${lista.length} show(s).`, "sucesso");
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
      executarPassoDetalhes = function() {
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
          atualizarInterface("pausado: conflito em outra aba");
          mostrarAviso("Outra aba modificou a fila. Captura pausada nesta aba.", "alerta", 0);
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
            concluirCapturaComAviso("intervalo concluído");
            return;
          }
          const proximoUrl2 = fila.urlsAlvo[proximoIndice];
          fila.indiceAtual = proximoIndice;
          fila.proximaUrl = proximoUrl2;
          salvarFila(fila);
          atualizarInterface(`indo em ${ATRASO_MS / 1e3}s...`);
          cancelarTimerNavegacaoCaptura();
          timerNavegacaoCaptura = setTimeout(() => {
            timerNavegacaoCaptura = null;
            const filaAtualizada = carregarFila();
            if (filaAtualizada && filaAtualizada.ativo) {
              window.location.href = proximoUrl2;
            }
          }, ATRASO_MS);
          return;
        }
        const limiteNormalizado = normalizarQuantidade(fila.limite);
        if (fila.feitos >= limiteNormalizado) {
          limparFila();
          concluirCapturaComAviso("limite atingido");
          return;
        }
        const proximoUrl = obterProximoLinkDetalhes(fila.direcao);
        if (!proximoUrl) {
          limparFila();
          concluirCapturaComAviso("fim da lista");
          return;
        }
        fila.proximaUrl = proximoUrl;
        salvarFila(fila);
        atualizarInterface(`indo em ${ATRASO_MS / 1e3}s...`);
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
        selectDir.value = filaInicial.direcao || (ehPaginaProximos ? "next" : "previous");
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
              atualizarInterface("pausado ao voltar à lista");
            } else {
              window.location.href = filaInicial.urlsAlvo[idxPendente];
            }
          } else if ((filaInicial.feitos || 0) > 0) {
            filaInicial.ativo = false;
            filaInicial.pausado = true;
            salvarFila(filaInicial);
            atualizarInterface("pausado ao voltar à lista");
          } else {
            const showEscolhido = !selectShowInicial.disabled && selectShowInicial.value ? selectShowInicial.value : "";
            const primeiroShowUrl = showEscolhido || obterLinkPrimeiroShowDaLista();
            if (primeiroShowUrl) {
              window.location.href = primeiroShowUrl;
            } else {
              limparFila();
              definirCapturarBloqueado(false);
              atualizarInterface("sem shows na lista");
            }
          }
        } else {
          atualizarInterface();
        }
      } else if (filaInicial && filaInicial.pausado) {
        definirCapturarBloqueado(true);
        selectDir.value = filaInicial.direcao || (ehPaginaProximos ? "next" : "previous");
        inputQtd.value = String(normalizarQuantidade(filaInicial.limite));
        atualizarInterface("pausado");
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
      if (instanciaAtiva && typeof instanciaAtiva.desmontar === "function") {
        instanciaAtiva.desmontar();
      }
    }
    return {
      id: "banda-capturador-shows",
      nome: "Banda - Capturador de shows",
      descricao: "Passa pelos shows da banda (sozinho ou no trecho que você escolher) e anota cidade, horário, público, lucro, ingresso, músicas tocadas e avaliações em um arquivo CSV para abrir no Excel ou Google Sheets.",
      corDestaque: "#38bdf8",
      montar,
      desmontar
    };
  }

  // src/modules/banda-manutencao.js
  function criarModuloManutencaoBanda() {
    const COOLDOWN_MS = 1500;
    const ID_JANELA_MODULO = "popmundo-modulo-manutencao-banda";
    let manutencaoRodando = false;
    let instanciaAtiva = null;
    let infoBandaSalva = null;
    let infoBandaColetando = false;
    const ACOES_MANUTENCAO = [
      {
        label: "Consertar equipamento",
        linkTexts: ["Equipamento", "Equipment"],
        routeHints: ["/Equipment/"],
        fallbackBase: "/World/Popmundo.aspx/Artist/Equipment/",
        buttonId: "ctl00_cphLeftColumn_ctl01_btnRepairAll",
        buttonSelectors: [
          'input[id*="btnRepairEquipment"]',
          'button[id*="btnRepairEquipment"]',
          'input[name*="btnRepairEquipment"]',
          'button[name*="btnRepairEquipment"]',
          'input[id*="btnRepairAll"]',
          'button[id*="btnRepairAll"]',
          'input[name*="btnRepairAll"]',
          'button[name*="btnRepairAll"]'
        ],
        buttonTextPatterns: [
          /consertar equipamento/i,
          /repair equipment/i,
          /repair all/i,
          /consertar tudo/i,
          /reparar tudo/i
        ],
        registrarValorReparo: true
      },
      {
        label: "Consertar transporte",
        linkTexts: ["Transporte", "Vehicle"],
        routeHints: ["/Vehicle/"],
        fallbackBase: "/World/Popmundo.aspx/Artist/Vehicle/",
        buttonId: "ctl00_cphLeftColumn_ctl01_btnRepairAll",
        buttonSelectors: [
          'input[id*="btnRepairVehicle"]',
          'button[id*="btnRepairVehicle"]',
          'input[name*="btnRepairVehicle"]',
          'button[name*="btnRepairVehicle"]',
          'input[id*="btnRepairAll"]',
          'button[id*="btnRepairAll"]',
          'input[name*="btnRepairAll"]',
          'button[name*="btnRepairAll"]'
        ],
        buttonTextPatterns: [
          /consertar ve[íi]culo/i,
          /repair vehicle/i,
          /repair all/i,
          /consertar tudo/i,
          /reparar tudo/i
        ],
        registrarValorReparo: true
      },
      {
        label: "Entregar bônus",
        linkTexts: ["Equipe", "Crew"],
        routeHints: ["/Crew/"],
        fallbackBase: "/World/Popmundo.aspx/Artist/Crew/",
        buttonId: "ctl00_cphLeftColumn_ctl01_btnPayAll",
        buttonSelectors: [
          'input[id*="btnGiveBonus"]',
          'button[id*="btnGiveBonus"]',
          'input[name*="btnGiveBonus"]',
          'button[name*="btnGiveBonus"]',
          'input[id*="btnBonus"]',
          'button[id*="btnBonus"]',
          'input[id*="btnPayAll"]',
          'button[id*="btnPayAll"]',
          'input[name*="btnPayAll"]',
          'button[name*="btnPayAll"]'
        ],
        buttonTextPatterns: [
          /entregar b[oô]nus/i,
          /give bonus/i,
          /pay all/i,
          /pagar tudo/i,
          /pagar equipe/i,
          /pagar a equipe/i
        ],
        selectId: "ctl00_cphLeftColumn_ctl01_ddlPayDays",
        selectSelectors: [
          'select[id*="ddlBonus"]',
          'select[name*="ddlBonus"]',
          'select[id*="Bonus"]',
          'select[name*="Bonus"]',
          'select[id*="ddlPayDays"]',
          'select[name*="ddlPayDays"]'
        ],
        exigirOpcaoSobrenatural: true
      }
    ];
    function limparTextoLocal(el) {
      return el ? el.textContent.replace(/\s+/g, " ").trim() : "";
    }
    function extrairValorReparo(doc, botao) {
      const box = botao ? botao.closest(".box, .boxcontent, table, form, div") || doc.body : doc.body;
      const caixas = Array.from(doc.querySelectorAll(".box, .boxcontent"));
      for (const c of caixas) {
        const txt = limparTextoLocal(c);
        if (/consertar este ve[íi]culo/i.test(txt) || /consertos e reparos/i.test(txt) || /consertando equipamento de palco/i.test(txt) || /mandar consertar o equipamento/i.test(txt)) {
          const matchCusto = txt.match(/ir[áa]\s+custar\s+([0-9.,]+\s*(?:M\$|\$|€|£)?)/i) || txt.match(/([0-9.,]+\s*(?:M\$|\$|€|£))/i);
          if (matchCusto && matchCusto[1]) {
            return matchCusto[1].trim();
          }
        }
      }
      const textoGeral = limparTextoLocal(box);
      const matchFallback = textoGeral.match(/([0-9.,]+\s*(?:M\$|\$|€|£))/i);
      return matchFallback && matchFallback[1] ? matchFallback[1].trim() : "";
    }
    function extrairIdArtistaDeDocumento(doc, pathnameAtual = "") {
      if (pathnameAtual) {
        const matchPath = String(pathnameAtual).match(/\/Artist\/(?:Equipment|Vehicle|Crew|PastPerformances|UpcomingPerformances|PerformanceDetails)?\/?(\d+)(?:$|[?#\/])/i);
        if (matchPath && matchPath[1]) return matchPath[1];
      }
      if (!doc) return "";
      const seletoresPrioritarios = [
        '#ppm-sidemenu a[href*="/Artist/"]',
        '#ctl00_cphRightColumn a[href*="/Artist/"]',
        '.sidemenu a[href*="/Artist/"]',
        '.menu a[href*="/Artist/"]'
      ];
      for (const sel of seletoresPrioritarios) {
        const linksMenu = Array.from(doc.querySelectorAll(sel));
        for (const a of linksMenu) {
          const href = String(a.getAttribute("href") || a.href || "");
          const m = href.match(/\/Artist\/(?:Equipment|Vehicle|Crew|PastPerformances|UpcomingPerformances|PerformanceDetails)?\/?(\d+)(?:$|[?#])/i);
          if (m && m[1]) return m[1];
        }
      }
      const linksBandaPerfil = Array.from(doc.querySelectorAll('#ctl00_cphLeftColumn a[href*="/Artist/"], #ppm-content a[href*="/Artist/"]'));
      for (const a of linksBandaPerfil) {
        const href = String(a.getAttribute("href") || a.href || "");
        const m = href.match(/\/Artist\/(\d+)(?:$|[?#])/i);
        if (m && m[1]) return m[1];
      }
      return "";
    }
    function extrairIdPersonagemAtual() {
      const matchPath = window.location.pathname.match(/\/Character\/(?:Offers|Items|Relationships|Skills|Diary|Economy|Agenda|Attributes|Statistics|Blog|Bookmarks)?\/?(\d+)(?:$|[?#\/])/i);
      if (matchPath && matchPath[1]) return matchPath[1];
      const linksMenu = Array.from(document.querySelectorAll('#ppm-sidemenu a[href*="/Character/"], #ctl00_cphRightColumn a[href*="/Character/"], .sidemenu a[href*="/Character/"], .menu a[href*="/Character/"]'));
      for (const a of linksMenu) {
        const href = String(a.getAttribute("href") || a.href || "");
        const m = href.match(/\/Character\/(?:Offers|Items|Relationships|Skills|Diary|Economy|Agenda|Attributes|Statistics|Blog|Bookmarks)?\/?(\d+)(?:$|[?#])/i);
        if (m && m[1]) return m[1];
      }
      return "";
    }
    function obterChaveContextoAtual() {
      const charId = extrairIdPersonagemAtual();
      const artistIdDireto = extrairIdArtistaDeDocumento(document, window.location.pathname);
      return `${charId || "sem-char"}:${artistIdDireto || "sem-artista"}`;
    }
    async function resolverIdArtistaPersonagemAtual() {
      const artistIdDireto = extrairIdArtistaDeDocumento(document, window.location.pathname);
      if (artistIdDireto) return artistIdDireto;
      const charId = extrairIdPersonagemAtual();
      const urlChar = charId ? new URL(`/World/Popmundo.aspx/Character/${charId}`, window.location.origin).href : new URL("/World/Popmundo.aspx/Character", window.location.origin).href;
      try {
        const { html, urlFinal } = await buscarPaginaBackground(urlChar);
        const docChar = parseHTML(html);
        let pathnameFinal = "";
        try {
          pathnameFinal = new URL(urlFinal, window.location.origin).pathname;
        } catch (_) {
        }
        const artistIdChar = extrairIdArtistaDeDocumento(docChar, pathnameFinal);
        if (artistIdChar) return artistIdChar;
      } catch (_) {
      }
      return "";
    }
    function encontrarLinkBanda(acao, artistIdResolvido = "") {
      const alvosTexto = (acao.linkTexts || []).map((t) => String(t).trim().toLowerCase());
      const hintsRota = (acao.routeHints || []).map((r) => String(r).toLowerCase());
      const linksMenu = Array.from(document.querySelectorAll("#ppm-sidemenu a[href], #ctl00_cphRightColumn a[href], .sidemenu a[href], .menu a[href]"));
      const porTexto = linksMenu.find((a) => alvosTexto.includes(limparTextoLocal(a).toLowerCase()));
      if (porTexto && porTexto.href) {
        return porTexto.href;
      }
      const porRota = linksMenu.find((a) => {
        const hrefLower = String(a.href || "").toLowerCase();
        return hintsRota.some((h) => hrefLower.includes(h));
      });
      if (porRota && porRota.href) {
        return porRota.href;
      }
      const artistId = artistIdResolvido || extrairIdArtistaDeDocumento(document, window.location.pathname);
      const rotaComId = artistId ? `${acao.fallbackBase.replace(/\/+$/, "")}/${artistId}` : acao.fallbackBase;
      return new URL(rotaComId, window.location.origin).href;
    }
    function extrairInfoBandaDoDocumento(doc) {
      if (!doc) {
        return { dinheiro: null, genero: null, ranking: null };
      }
      const scope = doc.querySelector("#ctl00_cphLeftColumn, #ppm-content") || doc.body;
      const textoEscopo = limparTextoLocal(scope);
      let dinheiro = null;
      const spansMoeda = Array.from(scope.querySelectorAll("span, div, td, a, strong, p"));
      for (const el of spansMoeda) {
        if (el.children.length > 2) continue;
        const txt = limparTextoLocal(el);
        const matchDinheiro = txt.match(/^([0-9]{1,3}(?:[.,][0-9]{3})*(?:,[0-9]{2})?\s*(?:M\$|\$|€|£))$/i);
        if (matchDinheiro && matchDinheiro[1]) {
          dinheiro = matchDinheiro[1].trim();
          break;
        }
      }
      if (!dinheiro) {
        const matchNoTexto = textoEscopo.match(/([0-9]{1,3}(?:[.,][0-9]{3})*(?:,[0-9]{2})?\s*(?:M\$|\$|€|£))/i);
        if (matchNoTexto && matchNoTexto[1]) {
          dinheiro = matchNoTexto[1].trim();
        }
      }
      let ranking = null;
      let genero = null;
      const matchParadas = textoEscopo.match(/(?:número\s+)?#(\d+)\s+(?:nas\s+paradas\s+de|in\s+the\s+.*?charts\s+for)\s+([A-Za-zÀ-ÿ0-9\s&/'-]+?)(?:[.,;]|$)/i);
      if (matchParadas) {
        if (matchParadas[1]) ranking = `#${matchParadas[1].trim()}`;
        if (matchParadas[2]) genero = matchParadas[2].trim();
      }
      const linksGenero = Array.from(scope.querySelectorAll('a[href*="Chart" i], a[href*="Genre" i]'));
      for (const link of linksGenero) {
        const txtLink = limparTextoLocal(link);
        const parentTxt = limparTextoLocal(link.parentElement);
        if (txtLink && /paradas|chart/i.test(parentTxt)) {
          if (!genero) genero = txtLink;
          const matchRank = parentTxt.match(/#(\d+)/);
          if (!ranking && matchRank && matchRank[1]) {
            ranking = `#${matchRank[1].trim()}`;
          }
          break;
        }
      }
      if (!ranking) {
        const matchHash = textoEscopo.match(/#(\d{1,6})\b/);
        if (matchHash && matchHash[1]) {
          ranking = `#${matchHash[1].trim()}`;
        }
      }
      return { dinheiro, genero, ranking };
    }
    function dinheiroEstaZerado(valorDinheiro) {
      if (!valorDinheiro) return false;
      const somenteNumeros = String(valorDinheiro).replace(/M\$|\$|€|£/gi, "").replace(/\./g, "").replace(",", ".").trim();
      const num = parseFloat(somenteNumeros);
      return !Number.isNaN(num) && num <= 0;
    }
    function coletarDadosFormulario(doc, form, valoresExtras = {}) {
      const body = new URLSearchParams();
      const campos = form.querySelectorAll("input, select, textarea");
      campos.forEach((el) => {
        const nome = el.getAttribute("name");
        if (!nome) return;
        const tipo = String(el.getAttribute("type") || "").toLowerCase();
        if ((tipo === "checkbox" || tipo === "radio") && !el.checked) return;
        if (tipo === "submit" || tipo === "button" || tipo === "image") return;
        body.set(nome, el.value ?? "");
      });
      const camposOcultos = [
        "__EVENTTARGET",
        "__EVENTARGUMENT",
        "__VIEWSTATE",
        "__VIEWSTATEGENERATOR",
        "__EVENTVALIDATION",
        "__PREVIOUSPAGE"
      ];
      camposOcultos.forEach((nome) => {
        const el = doc.querySelector(`input[name="${nome}"]`);
        if (el && !body.has(nome)) {
          body.set(nome, el.value || "");
        }
      });
      Object.entries(valoresExtras).forEach(([chave, val]) => {
        if (chave) body.set(chave, val);
      });
      return body;
    }
    async function buscarPaginaBackground(url) {
      const res = await fetch(url, { credentials: "include" });
      if (!res.ok) {
        throw new Error(`Falha ao abrir página (HTTP ${res.status})`);
      }
      const html = await res.text();
      return { html, urlFinal: res.url || url };
    }
    async function enviarFormularioBackground(url, body) {
      const res = await fetch(url, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body: body.toString()
      });
      if (!res.ok) {
        throw new Error(`Falha ao enviar ação (HTTP ${res.status})`);
      }
      return await res.text();
    }
    function verificarErroNaRespostaHtml(htmlResposta) {
      const docResp = parseHTML(htmlResposta);
      const validationSummary = docResp.querySelector('.validation-summary-errors, [id*="ValidationSummary"]');
      if (validationSummary) {
        const txt = limparTextoLocal(validationSummary);
        if (txt) return txt;
      }
      const alertas = docResp.querySelectorAll(".error, .alert-danger, .validationMessage");
      for (const el of alertas) {
        const txt = limparTextoLocal(el);
        if (txt && txt.length > 2) return txt;
      }
      return null;
    }
    function encontrarBotaoManutencao(doc, acao) {
      if (Array.isArray(acao.buttonTextPatterns) && acao.buttonTextPatterns.length) {
        const candidatos = Array.from(doc.querySelectorAll('input[type="submit"], input[type="button"], button'));
        const porRotulo = candidatos.find((el) => {
          const txt = `${el.value || ""} ${el.textContent || ""}`.trim();
          return acao.buttonTextPatterns.some((rx) => rx.test(txt));
        });
        if (porRotulo) return porRotulo;
      }
      if (acao.buttonId) {
        const direto = doc.getElementById(acao.buttonId);
        if (direto) return direto;
      }
      if (Array.isArray(acao.buttonSelectors)) {
        for (const sel of acao.buttonSelectors) {
          const el = doc.querySelector(sel);
          if (el) return el;
        }
      }
      return null;
    }
    function encontrarSelectBonus(doc, acao) {
      const selects = Array.from(doc.querySelectorAll("select"));
      for (const sel of selects) {
        const temSobrenatural = Array.from(sel.options || []).some(
          (o) => /sobrenatural/i.test(`${o.textContent || ""} ${o.value || ""}`)
        );
        if (temSobrenatural) {
          return sel;
        }
      }
      if (Array.isArray(acao.selectSelectors)) {
        for (const sel of acao.selectSelectors) {
          const el = doc.querySelector(sel);
          if (el) return el;
        }
      }
      if (acao.selectId) {
        const direto = doc.getElementById(acao.selectId);
        if (direto) return direto;
      }
      return null;
    }
    function botaoEstaDesabilitado(botao) {
      if (!botao) return true;
      if (botao.disabled) return true;
      const ariaDisabled = String(botao.getAttribute("aria-disabled") || "").toLowerCase();
      if (ariaDisabled === "true") return true;
      const cls = String(botao.className || "").toLowerCase();
      if (/\bdisabled\b/.test(cls)) return true;
      return false;
    }
    function montar(opcoes = {}) {
      if (instanciaAtiva && typeof instanciaAtiva.desmontar === "function") {
        instanciaAtiva.desmontar();
      }
      const janelaShell = criarJanelaModuloDireita(
        ID_JANELA_MODULO,
        "Banda - Manutenção da banda",
        "#34d399",
        () => {
          if (instanciaAtiva) instanciaAtiva.desmontar();
          if (typeof opcoes.onFechar === "function") opcoes.onFechar();
        }
      );
      if (!janelaShell) return null;
      const corpo = document.createElement("div");
      const statusBox = document.createElement("div");
      statusBox.textContent = "Pronto para rodar em plano de fundo.";
      statusBox.style.cssText = [
        "background:#232836",
        "border:1px solid #394157",
        "border-left:3px solid #34d399",
        "border-radius:7px",
        "padding:6px 9px",
        "margin-bottom:8px",
        "font-size:11px",
        "font-weight:600",
        "color:#ffffff"
      ].join(";");
      const balaoDinheiro = document.createElement("div");
      balaoDinheiro.style.cssText = [
        "background:rgba(16, 185, 129, 0.14)",
        "border:1px solid rgba(52, 211, 153, 0.5)",
        "border-radius:8px",
        "padding:7px 9px",
        "margin-bottom:6px",
        "text-align:center"
      ].join(";");
      const rotuloDinheiro = document.createElement("span");
      rotuloDinheiro.textContent = "Saldo atual da banda";
      rotuloDinheiro.style.cssText = [
        "display:block",
        "font-size:10px",
        "font-weight:600",
        "color:#cbd5e1",
        "margin-bottom:2px"
      ].join(";");
      const valorDinheiroEl = document.createElement("strong");
      valorDinheiroEl.textContent = "…";
      valorDinheiroEl.style.cssText = [
        "display:block",
        "font-size:14px",
        "font-weight:700",
        "color:#34d399",
        "line-height:1.2"
      ].join(";");
      balaoDinheiro.appendChild(rotuloDinheiro);
      balaoDinheiro.appendChild(valorDinheiroEl);
      const linhaInfoInferior = document.createElement("div");
      linhaInfoInferior.style.cssText = [
        "display:grid",
        "grid-template-columns:1fr 1fr",
        "gap:6px",
        "margin-bottom:10px"
      ].join(";");
      function criarBalaoSecundario(rotulo, corBorda, corFundo, corTexto) {
        const balao = document.createElement("div");
        balao.style.cssText = [
          `background:${corFundo}`,
          `border:1px solid ${corBorda}`,
          "border-radius:8px",
          "padding:6px 8px",
          "text-align:center",
          "min-width:0"
        ].join(";");
        const lbl = document.createElement("span");
        lbl.textContent = rotulo;
        lbl.style.cssText = [
          "display:block",
          "font-size:10px",
          "font-weight:600",
          "color:#cbd5e1",
          "margin-bottom:2px"
        ].join(";");
        const val = document.createElement("strong");
        val.textContent = "—";
        val.style.cssText = [
          "display:block",
          "font-size:12px",
          "font-weight:700",
          `color:${corTexto}`,
          "white-space:nowrap",
          "overflow:hidden",
          "text-overflow:ellipsis"
        ].join(";");
        balao.appendChild(lbl);
        balao.appendChild(val);
        return { balao, val };
      }
      const balaoGenero = criarBalaoSecundario(
        "Gênero",
        "rgba(56, 189, 248, 0.5)",
        "rgba(12, 74, 110, 0.25)",
        "#7dd3fc"
      );
      const balaoRanking = criarBalaoSecundario(
        "Ranking",
        "rgba(250, 204, 21, 0.5)",
        "rgba(113, 63, 18, 0.24)",
        "#facc15"
      );
      linhaInfoInferior.appendChild(balaoGenero.balao);
      linhaInfoInferior.appendChild(balaoRanking.balao);
      function aplicarInfoBanda(info) {
        const dinheiroTexto = info.dinheiro || "Sem informação";
        valorDinheiroEl.textContent = dinheiroTexto;
        if (dinheiroEstaZerado(info.dinheiro)) {
          balaoDinheiro.style.background = "rgba(127, 29, 29, 0.34)";
          balaoDinheiro.style.borderColor = "rgba(248, 113, 113, 0.75)";
          valorDinheiroEl.style.color = "#fca5a5";
        } else {
          balaoDinheiro.style.background = "rgba(16, 185, 129, 0.14)";
          balaoDinheiro.style.borderColor = "rgba(52, 211, 153, 0.5)";
          valorDinheiroEl.style.color = "#34d399";
        }
        balaoGenero.val.textContent = info.genero || "—";
        balaoRanking.val.textContent = info.ranking || "—";
      }
      async function carregarInfoBandaNaAbertura() {
        const contextoAtual = obterChaveContextoAtual();
        if (infoBandaSalva && infoBandaSalva.contexto === contextoAtual) {
          aplicarInfoBanda(infoBandaSalva);
          return;
        }
        if (infoBandaColetando) return;
        infoBandaColetando = true;
        try {
          const naPaginaArtista = /^\/World\/Popmundo\.aspx\/Artist\/\d+(?:$|[?#])/i.test(window.location.pathname);
          const artistIdAtual = await resolverIdArtistaPersonagemAtual();
          if (naPaginaArtista) {
            const dados2 = extrairInfoBandaDoDocumento(document);
            infoBandaSalva = { ...dados2, artistId: artistIdAtual || null, contexto: contextoAtual };
            aplicarInfoBanda(infoBandaSalva);
            return;
          }
          if (!artistIdAtual) {
            infoBandaSalva = { dinheiro: null, genero: null, ranking: null, artistId: null, contexto: contextoAtual };
            aplicarInfoBanda(infoBandaSalva);
            return;
          }
          const urlArtista = new URL(`/World/Popmundo.aspx/Artist/${artistIdAtual}`, window.location.origin).href;
          const { html } = await buscarPaginaBackground(urlArtista);
          const dados = extrairInfoBandaDoDocumento(parseHTML(html));
          infoBandaSalva = { ...dados, artistId: artistIdAtual, contexto: contextoAtual };
          aplicarInfoBanda(infoBandaSalva);
        } catch (_) {
          infoBandaSalva = { dinheiro: null, genero: null, ranking: null, artistId: null, contexto: contextoAtual };
          aplicarInfoBanda(infoBandaSalva);
        } finally {
          infoBandaColetando = false;
        }
      }
      const btnExecutar = document.createElement("button");
      btnExecutar.type = "button";
      btnExecutar.textContent = "Executar manutenção";
      btnExecutar.style.cssText = [
        "width:100%",
        "padding:7px 10px",
        "cursor:pointer",
        "background:#047857",
        "color:#ecfdf5",
        "border:1px solid #10b981",
        "border-radius:7px",
        "font-size:12px",
        "font-weight:700",
        "margin-bottom:8px"
      ].join(";");
      const logArea = document.createElement("textarea");
      logArea.readOnly = true;
      logArea.placeholder = "Log das ações em plano de fundo...";
      logArea.style.cssText = [
        "width:100%",
        "height:105px",
        "background:#232733",
        "color:#f3f4f6",
        "border:1px solid #444c61",
        "border-radius:7px",
        "padding:6px 8px",
        "font-size:11px",
        'font-family:"Segoe UI",Arial,sans-serif',
        "box-sizing:border-box",
        "resize:vertical"
      ].join(";");
      const rodapeAssinatura = document.createElement("div");
      rodapeAssinatura.textContent = "Criado por Arcilio";
      rodapeAssinatura.style.cssText = [
        "margin-top:8px",
        "text-align:center",
        "font-size:10px",
        "font-weight:600",
        "color:#cbd5e1",
        "letter-spacing:0.3px"
      ].join(";");
      function registrarLog(texto) {
        logArea.value += `${texto}
`;
        logArea.scrollTop = logArea.scrollHeight;
      }
      function limparLog() {
        logArea.value = "";
        statusBox.textContent = "Pronto para rodar em plano de fundo.";
      }
      async function executarAcao(acao, artistIdResolvido) {
        const urlInicial = encontrarLinkBanda(acao, artistIdResolvido);
        statusBox.textContent = `${acao.label}...`;
        registrarLog(`Abrindo ${acao.label} em segundo plano...`);
        const { html, urlFinal } = await buscarPaginaBackground(urlInicial);
        const doc = parseHTML(html);
        const botao = encontrarBotaoManutencao(doc, acao);
        if (!botao) {
          registrarLog(`Ignorado: botão "${acao.label}" não encontrado.`);
          return false;
        }
        if (botaoEstaDesabilitado(botao)) {
          registrarLog(`Ignorado: botão "${acao.label}" indisponível/desabilitado (verifique o intervalo de 7 dias ou disponibilidade).`);
          return false;
        }
        const form = botao.closest("form") || doc.querySelector("form");
        if (!form) {
          registrarLog(`Ignorado: formulário não encontrado para "${acao.label}".`);
          return false;
        }
        const extras = {};
        let detalheValorLog = "";
        if (acao.registrarValorReparo) {
          const valorReparo = extrairValorReparo(doc, botao);
          if (valorReparo) {
            detalheValorLog = ` (${valorReparo})`;
            registrarLog(`Valor do reparo: ${valorReparo}.`);
          }
        }
        if (acao.exigirOpcaoSobrenatural) {
          const selectBonus = encontrarSelectBonus(doc, acao);
          if (!selectBonus) {
            registrarLog("Ignorado: caixa de seleção de bônus não encontrada.");
            return false;
          }
          const opcoes2 = Array.from(selectBonus.options || []);
          const opcaoSobrenatural = opcoes2.find((o) => {
            const val = String(o.value ?? "").trim();
            const txt = limparTextoLocal(o).toLowerCase();
            return val !== "" && !o.disabled && /sobrenatural/i.test(txt);
          });
          if (!opcaoSobrenatural) {
            registrarLog('Ignorado: opção de bônus "sobrenatural" não encontrada na lista.');
            return false;
          }
          const nomeSelect = selectBonus.getAttribute("name") || selectBonus.getAttribute("id");
          selectBonus.value = opcaoSobrenatural.value;
          opcoes2.forEach((o) => {
            o.selected = o === opcaoSobrenatural;
          });
          selectBonus.dispatchEvent(new Event("change", { bubbles: true }));
          if (nomeSelect) {
            extras[nomeSelect] = opcaoSobrenatural.value;
          }
          const textoOpcao = limparTextoLocal(opcaoSobrenatural);
          detalheValorLog = ` (${textoOpcao})`;
          registrarLog(`Selecionado bônus: "${textoOpcao}".`);
        }
        const nomeBotao = botao.getAttribute("name") || botao.getAttribute("id");
        const valorBotao = botao.getAttribute("value") || acao.label;
        if (!nomeBotao) {
          registrarLog(`Ignorado: nome do botão ausente para "${acao.label}".`);
          return false;
        }
        extras[nomeBotao] = valorBotao;
        const body = coletarDadosFormulario(doc, form, extras);
        await sleep(COOLDOWN_MS);
        const htmlResposta = await enviarFormularioBackground(urlFinal, body);
        const erroResposta = verificarErroNaRespostaHtml(htmlResposta);
        if (erroResposta) {
          throw new Error(erroResposta);
        }
        registrarLog(`Concluído: ${acao.label}${detalheValorLog}.`);
        return true;
      }
      btnExecutar.onclick = async () => {
        if (manutencaoRodando) {
          statusBox.textContent = "Manutenção já em andamento...";
          return;
        }
        manutencaoRodando = true;
        btnExecutar.disabled = true;
        btnExecutar.textContent = "Executando...";
        limparLog();
        let concluidos = 0;
        let falhas = 0;
        try {
          registrarLog("Iniciando manutenção da banda...");
          const artistIdResolvido = infoBandaSalva && infoBandaSalva.artistId ? infoBandaSalva.artistId : await resolverIdArtistaPersonagemAtual();
          for (let i = 0; i < ACOES_MANUTENCAO.length; i++) {
            if (i > 0) {
              await sleep(COOLDOWN_MS);
            }
            const acao = ACOES_MANUTENCAO[i];
            try {
              const ok = await executarAcao(acao, artistIdResolvido);
              if (ok) concluidos++;
              else falhas++;
            } catch (err) {
              falhas++;
              registrarLog(`Erro em "${acao.label}": ${err.message}`);
            }
          }
          const resumo = `Finalizado. OK: ${concluidos} | Ignorados/Erros: ${falhas}.`;
          statusBox.textContent = resumo;
          registrarLog(resumo);
        } finally {
          manutencaoRodando = false;
          btnExecutar.disabled = false;
          btnExecutar.textContent = "Executar manutenção";
        }
      };
      corpo.appendChild(statusBox);
      corpo.appendChild(balaoDinheiro);
      corpo.appendChild(linhaInfoInferior);
      corpo.appendChild(btnExecutar);
      corpo.appendChild(logArea);
      corpo.appendChild(rodapeAssinatura);
      janelaShell.corpo.appendChild(corpo);
      carregarInfoBandaNaAbertura();
      const controlador = {
        elemento: janelaShell.janela,
        desmontar() {
          manutencaoRodando = false;
          limparLog();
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
      if (instanciaAtiva && typeof instanciaAtiva.desmontar === "function") {
        instanciaAtiva.desmontar();
      }
    }
    return {
      id: "banda-manutencao-banda",
      nome: "Banda - Manutenção da banda",
      descricao: "Mostra saldo, gênero e ranking da banda, além de consertar equipamentos, transporte e escolher o bônus sobrenatural para entregar à equipe em segundo plano.",
      corDestaque: "#34d399",
      montar,
      desmontar
    };
  }

  // src/modules/char-controle-blog.js
  function criarModuloControleBlog() {
    const ID_JANELA_MODULO = "popmundo-modulo-char-controle-blog";
    const KEY_BLOG_TAB = "popmundo_utils_blog_tab_v1";
    const KEY_BLOG_REL_CACHE = "popmundo_utils_blog_rel_cache_v1";
    const BLOG_REL_CACHE_TTL_MS = 15 * 60 * 1e3;
    const BLOG_PATHS = {
      followers: "/World/Popmundo.aspx/Character/BlogFollowers",
      bookmarks: "/World/Popmundo.aspx/Character/Bookmarks",
      blog(characterId) {
        return `/World/Popmundo.aspx/Character/Blog/${characterId}`;
      }
    };
    const isBlogPage = /\/World\/Popmundo\.aspx\/Character\/Blog\/\d+/i.test(location.pathname);
    const blogOwnerId = Number(location.pathname.match(/\/Character\/Blog\/(\d+)/i)?.[1] || 0);
    let instanciaAtiva = null;
    let segundoPlanoInicializado = false;
    const blogState = {
      followers: /* @__PURE__ */ new Map(),
      bookmarks: /* @__PURE__ */ new Map(),
      blogUrlCache: /* @__PURE__ */ new Map(),
      loaded: false,
      loading: false,
      refreshPromise: null,
      busyCharacterId: 0,
      activeTab: lerStorage(KEY_BLOG_TAB, "followers") || "followers",
      search: "",
      frame: null,
      popupCharacterId: 0,
      popupCharacterName: "",
      popupAnchor: null,
      observer: null,
      observerTimer: null,
      isAnnotating: false,
      listenersInstalled: false,
      globalHandlers: null
    };
    function escapeHTML(str) {
      return String(str ?? "").replace(/\s+/g, " ").trim().replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/'/g, "&#39;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    }
    async function buscarPaginaBackground(url) {
      const res = await fetch(url, { credentials: "include" });
      if (!res.ok) {
        throw new Error(`Falha ao abrir página (HTTP ${res.status})`);
      }
      return await res.text();
    }
    function normalizarTextoBlog(value) {
      let text = String(value || "").replace(/İ/g, "I").replace(/ı/g, "i").toLowerCase().trim();
      try {
        text = text.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      } catch (_) {
      }
      return text.replace(/ø/g, "o").replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
    }
    function extrairCharacterIdDeHrefBlog(href) {
      return Number(String(href || "").match(/\/Character\/(\d+)(?:[/?#]|$)/i)?.[1] || 0);
    }
    function extrairBlogIdDeHrefBlog(href) {
      return Number(String(href || "").match(/\/Character\/Blog\/(\d+)(?:[/?#]|$)/i)?.[1] || 0);
    }
    function obterEscopoPrincipal(documentObject) {
      return documentObject.querySelector("#ctl00_cphLeftColumn") || documentObject.querySelector("#ppm-content") || documentObject.body;
    }
    function parseFollowersBlog(documentObject) {
      const followers = /* @__PURE__ */ new Map();
      const scope = obterEscopoPrincipal(documentObject);
      let links = Array.from(scope.querySelectorAll('a[id*="repMain"][href*="/World/Popmundo.aspx/Character/"]'));
      if (!links.length) {
        links = Array.from(scope.querySelectorAll('table.data a[href*="/World/Popmundo.aspx/Character/"], .box a[href*="/World/Popmundo.aspx/Character/"]')).filter((link) => !/\/Character\/(?:Blog|Relations|Followers|Bookmarks)\//i.test(link.getAttribute("href") || ""));
      }
      links.forEach((link) => {
        if (link.closest("#ppm-sidemenu, #ctl00_cphRightColumn, .rightColumn")) return;
        const id = extrairCharacterIdDeHrefBlog(link.getAttribute("href"));
        if (!id) return;
        const name = limparTexto(link);
        if (!name) return;
        followers.set(id, { id, name });
      });
      return followers;
    }
    function parseBookmarksBlog(documentObject) {
      const bookmarks = /* @__PURE__ */ new Map();
      const scope = obterEscopoPrincipal(documentObject);
      let links = Array.from(scope.querySelectorAll('a[id*="repBlogs"][href*="/World/Popmundo.aspx/Character/Blog/"]'));
      if (!links.length) {
        links = Array.from(scope.querySelectorAll('table.data a[href*="/World/Popmundo.aspx/Character/Blog/"], .box a[href*="/World/Popmundo.aspx/Character/Blog/"]'));
      }
      links.forEach((link) => {
        if (link.closest("#ppm-sidemenu, #ctl00_cphRightColumn, .rightColumn")) return;
        const id = extrairBlogIdDeHrefBlog(link.getAttribute("href"));
        if (!id) return;
        const name = limparTexto(link);
        if (!name) return;
        bookmarks.set(id, { id, name });
      });
      return bookmarks;
    }
    function sortedPeopleBlog(map) {
      return Array.from(map.values()).sort(
        (first, second) => first.name.localeCompare(second.name, "pt-BR", { sensitivity: "base" })
      );
    }
    function mutualCountBlog() {
      let count = 0;
      blogState.followers.forEach((person) => {
        if (blogState.bookmarks.has(person.id)) count++;
      });
      return count;
    }
    function notFollowingBackListBlog() {
      return sortedPeopleBlog(
        new Map(
          Array.from(blogState.bookmarks.entries()).filter(
            ([characterId]) => !blogState.followers.has(characterId)
          )
        )
      );
    }
    function setBlogManagerStatus(message, kind = "") {
      const panel = document.getElementById(ID_JANELA_MODULO);
      const status = panel?.querySelector("#pmbr-status");
      if (!status) return;
      status.textContent = message;
      status.dataset.kind = kind;
    }
    function updateBlogManagerSummary() {
      const panel = document.getElementById(ID_JANELA_MODULO);
      if (!panel) return;
      const fEl = panel.querySelector("#pmbr-followers-count");
      const mEl = panel.querySelector("#pmbr-mutual-count");
      const oEl = panel.querySelector("#pmbr-oneway-count");
      if (fEl) fEl.textContent = String(blogState.followers.size);
      if (mEl) mEl.textContent = String(mutualCountBlog());
      if (oEl) oEl.textContent = String(notFollowingBackListBlog().length);
    }
    function currentBlogManagerList() {
      if (blogState.activeTab === "oneway") {
        return notFollowingBackListBlog();
      }
      return sortedPeopleBlog(blogState.followers);
    }
    function filteredBlogManagerList() {
      const search = normalizarTextoBlog(blogState.search);
      const list = currentBlogManagerList();
      if (!search) return list;
      return list.filter((person) => normalizarTextoBlog(person.name).includes(search));
    }
    function blogManagerEmptyMessage() {
      if (blogState.loading) {
        return "Carregando seguidores e blogs seguidos…";
      }
      if (!blogState.loaded) {
        return "As listas ainda não foram carregadas.";
      }
      if (blogState.search) {
        return "Nenhum nome correspondente encontrado.";
      }
      if (blogState.activeTab === "oneway") {
        return "Todos os blogs que você segue também seguem o seu blog.";
      }
      return "A sua lista de seguidores está vazia.";
    }
    function renderBlogManagerList() {
      updateBlogManagerSummary();
      const panel = document.getElementById(ID_JANELA_MODULO);
      const container = panel?.querySelector("#pmbr-list");
      if (!container) return;
      const people = filteredBlogManagerList();
      if (!people.length) {
        container.innerHTML = `<div class="pmbr-empty">${escapeHTML(blogManagerEmptyMessage())}</div>`;
        return;
      }
      container.innerHTML = people.map((person) => {
        const followsYou = blogState.followers.has(person.id);
        const youFollow = blogState.bookmarks.has(person.id);
        const busy = blogState.busyCharacterId === person.id;
        let statusText = "";
        if (followsYou && youFollow) {
          statusText = "✅ Seguem-se mutuamente";
        } else if (followsYou && !youFollow) {
          statusText = "➕ Segue você; não segue de volta";
        } else if (!followsYou && youFollow) {
          statusText = "➡️ Não te segue";
        }
        const safeName = escapeHTML(person.name);
        return `
                <div class="pmbr-person" data-character-id="${person.id}">
                    <div class="pmbr-person-icon">
                        ${followsYou && youFollow ? "🤝" : followsYou ? "👀" : "➡️"}
                    </div>
                    <div class="pmbr-person-info">
                        <a class="pmbr-person-name" href="${BLOG_PATHS.blog(person.id)}" title="Abrir blog">
                            ${safeName}
                        </a>
                        <div class="pmbr-person-status">${statusText}</div>
                    </div>
                    <button
                        class="pmbr-action ${youFollow ? "pmbr-remove" : "pmbr-start"}"
                        type="button"
                        data-open-follow-popup="${person.id}"
                        data-character-name="${safeName}"
                        ${busy || blogState.loading ? "disabled" : ""}
                    >
                        ${busy ? "⏳ Processando…" : youFollow ? "− Remover" : "＋ Seguir de volta"}
                    </button>
                </div>
            `;
      }).join("");
      container.querySelectorAll("[data-open-follow-popup]").forEach((button) => {
        button.addEventListener("click", (event) => {
          event.preventDefault();
          event.stopPropagation();
          const id = Number(button.dataset.openFollowPopup);
          const nome = button.dataset.characterName;
          const youFollow = blogState.bookmarks.has(id);
          if (youFollow) {
            removerDiretoEmSegundoPlano(id, nome);
          } else if (blogState.activeTab === "followers") {
            seguirDeVoltaDiretoEmSegundoPlano(id, nome);
          } else {
            openBlogActionPopup(id, nome, button);
          }
        });
      });
    }
    function showBlogManagerTab(tab) {
      const tabValida = tab === "oneway" ? "oneway" : "followers";
      blogState.activeTab = tabValida;
      salvarStorage(KEY_BLOG_TAB, tabValida);
      const panel = document.getElementById(ID_JANELA_MODULO);
      if (!panel) return;
      panel.querySelectorAll(".pmbr-tab").forEach((button) => {
        const active = button.dataset.tab === tabValida;
        button.style.background = active ? "#6d28d9" : "#232733";
        button.style.color = "#ffffff";
        button.style.borderColor = active ? "#a78bfa" : "#444c61";
      });
      renderBlogManagerList();
    }
    function updateAllBlogViews() {
      renderBlogManagerList();
      if (isBlogPage) {
        annotateBlogComments();
        document.querySelectorAll(".pm-blog-comment-indicators").forEach(updateBlogCommentIndicator);
      }
      const popup = document.getElementById("pm-blog-action-popup");
      if (blogState.popupCharacterId && popup && popup.style.display !== "none") {
        renderBlogActionPopup();
      }
    }
    function salvarCacheListasBlog() {
      try {
        localStorage.setItem(KEY_BLOG_REL_CACHE, JSON.stringify({
          followers: Array.from(blogState.followers.values()),
          bookmarks: Array.from(blogState.bookmarks.values()),
          savedAt: Date.now()
        }));
      } catch (_) {
      }
    }
    function restaurarCacheListasBlog() {
      try {
        const raw = localStorage.getItem(KEY_BLOG_REL_CACHE);
        if (!raw) return false;
        const obj = JSON.parse(raw);
        if (!obj || !Array.isArray(obj.followers) || !Array.isArray(obj.bookmarks)) return false;
        if (typeof obj.savedAt !== "number" || Date.now() - obj.savedAt > BLOG_REL_CACHE_TTL_MS) {
          return false;
        }
        blogState.followers = new Map(obj.followers.filter((p) => p && p.id).map((p) => [Number(p.id), p]));
        blogState.bookmarks = new Map(obj.bookmarks.filter((p) => p && p.id).map((p) => [Number(p.id), p]));
        blogState.loaded = true;
        return true;
      } catch (_) {
        return false;
      }
    }
    async function refreshBlogRelationships(announce = true, forcar = false) {
      if (blogState.refreshPromise) {
        return blogState.refreshPromise;
      }
      if (blogState.busyCharacterId) return;
      if (!forcar && restaurarCacheListasBlog()) {
        setBlogManagerStatus(
          `${blogState.followers.size} seguidor(es), ${mutualCountBlog()} mútuo(s) e ${notFollowingBackListBlog().length} não te segue.`,
          "success"
        );
        updateAllBlogViews();
        return;
      }
      blogState.loading = true;
      updateAllBlogViews();
      if (announce) {
        setBlogManagerStatus("Carregando seguidores e blogs seguidos…", "working");
      }
      blogState.refreshPromise = (async () => {
        try {
          const followersHtml = await buscarPaginaBackground(BLOG_PATHS.followers);
          await sleep(450);
          const bookmarksHtml = await buscarPaginaBackground(BLOG_PATHS.bookmarks);
          blogState.followers = parseFollowersBlog(parseHTML(followersHtml));
          blogState.bookmarks = parseBookmarksBlog(parseHTML(bookmarksHtml));
          blogState.loaded = true;
          salvarCacheListasBlog();
          setBlogManagerStatus(
            `${blogState.followers.size} seguidor(es), ${mutualCountBlog()} mútuo(s) e ${notFollowingBackListBlog().length} não te segue.`,
            "success"
          );
        } catch (error) {
          blogState.loaded = false;
          setBlogManagerStatus(`Não foi possível carregar as listas: ${error.message}.`, "error");
        } finally {
          blogState.loading = false;
          blogState.refreshPromise = null;
          updateAllBlogViews();
        }
      })();
      return blogState.refreshPromise;
    }
    async function garantirListasCarregadas() {
      if (blogState.refreshPromise) {
        await blogState.refreshPromise;
      }
      if (!blogState.loaded) {
        await refreshBlogRelationships(false);
      }
    }
    function destroyBlogHiddenFrame() {
      const antigo = document.getElementById("pm-blog-relationships-frame");
      if (antigo) {
        try {
          antigo.src = "about:blank";
        } catch (_) {
        }
        antigo.remove();
      }
      if (blogState.frame && blogState.frame !== antigo) {
        try {
          blogState.frame.remove();
        } catch (_) {
        }
      }
      blogState.frame = null;
    }
    function createFreshBlogHiddenFrame() {
      destroyBlogHiddenFrame();
      const iframe = document.createElement("iframe");
      iframe.id = "pm-blog-relationships-frame";
      iframe.style.cssText = "position:fixed;left:-10000px;top:-10000px;width:1px;height:1px;border:0;opacity:0;pointer-events:none;";
      document.body.appendChild(iframe);
      blogState.frame = iframe;
      return iframe;
    }
    function getBlogHiddenFrame() {
      if (blogState.frame?.isConnected) return blogState.frame;
      return createFreshBlogHiddenFrame();
    }
    function loadBlogHiddenPageOnce(path, timeout = 16e3) {
      const iframe = createFreshBlogHiddenFrame();
      const targetUrl = new URL(path, location.origin);
      targetUrl.searchParams.set("_pmbr", String(Date.now()));
      return new Promise((resolve, reject) => {
        let finished = false;
        let pollTimer = null;
        const timer = setTimeout(() => {
          try {
            const doc = iframe.contentDocument;
            if (doc && doc.location && doc.location.href !== "about:blank" && (doc.readyState === "complete" || doc.readyState === "interactive") && doc.body && doc.body.children.length > 0) {
              complete();
              return;
            }
          } catch (_) {
          }
          complete(new Error("O carregamento excedeu o tempo limite."));
        }, timeout);
        function cleanup() {
          clearTimeout(timer);
          if (pollTimer) {
            clearInterval(pollTimer);
            pollTimer = null;
          }
          iframe.removeEventListener("load", loaded);
          iframe.removeEventListener("error", failed);
        }
        function complete(error) {
          if (finished) return;
          finished = true;
          cleanup();
          if (error) {
            reject(error);
            return;
          }
          setTimeout(() => {
            try {
              const doc = iframe.contentDocument;
              if (!doc || !doc.body) {
                reject(new Error("Não foi possível acessar a página oculta."));
                return;
              }
              resolve(doc);
            } catch (_) {
              reject(new Error("Não foi possível acessar a página oculta."));
            }
          }, 100);
        }
        function loaded() {
          try {
            if (iframe.contentDocument?.location?.href === "about:blank") return;
          } catch (_) {
          }
          complete();
        }
        function failed() {
          complete(new Error("Não foi possível carregar a página oculta."));
        }
        pollTimer = setInterval(() => {
          if (finished) return;
          try {
            const doc = iframe.contentDocument;
            if (doc && (doc.readyState === "complete" || doc.readyState === "interactive") && doc.location && doc.location.href.includes("_pmbr=") && doc.body && doc.body.children.length > 0) {
              complete();
            }
          } catch (_) {
          }
        }, 120);
        iframe.addEventListener("load", loaded);
        iframe.addEventListener("error", failed);
        iframe.src = targetUrl.href;
      });
    }
    async function loadBlogHiddenPage(path, timeout = 16e3, maxTentativas = 2) {
      let ultimoErro = null;
      for (let tentativa = 1; tentativa <= maxTentativas; tentativa++) {
        try {
          return await loadBlogHiddenPageOnce(path, timeout);
        } catch (erro) {
          ultimoErro = erro;
          destroyBlogHiddenFrame();
          if (tentativa < maxTentativas) {
            await sleep(250);
          }
        }
      }
      throw ultimoErro || new Error("O carregamento excedeu o tempo limite.");
    }
    function clickAndSettleBlog(element, milliseconds = 1100) {
      const iframe = getBlogHiddenFrame();
      return new Promise((resolve) => {
        let finished = false;
        function complete() {
          if (finished) return;
          finished = true;
          iframe.removeEventListener("load", complete);
          setTimeout(resolve, 120);
        }
        iframe.addEventListener("load", complete, { once: true });
        element.click();
        setTimeout(complete, milliseconds);
      });
    }
    function findBlogBookmarkImage(documentObject, characterId) {
      return Array.from(documentObject.querySelectorAll('img[onclick*="toggleBookmark"]')).find((image) => {
        const onclick = image.getAttribute("onclick") || "";
        return new RegExp(`toggleBookmark\\s*\\(\\s*this\\s*,\\s*5\\s*,\\s*${characterId}\\s*\\)`, "i").test(onclick);
      }) || documentObject.querySelector(
        'img[id*="bkmBlog"], img[src*="BkmNOff"], img[src*="BkmNOn"], img[src*="BkmOn"]'
      );
    }
    function blogBookmarkImageState(image) {
      if (!image) return null;
      const text = [
        image.getAttribute("src"),
        image.getAttribute("title"),
        image.getAttribute("alt")
      ].map(normalizarTextoBlog).join(" ");
      if (/bkmnoff|add bookmark|adicionar marcador|adicionar favorito/.test(text)) {
        return false;
      }
      if (/bkmnon|bkmon|remove bookmark|delete bookmark|remover marcador|remover favorito/.test(text)) {
        return true;
      }
      return null;
    }
    async function verifyBlogBookmarks() {
      const bookmarksHtml = await buscarPaginaBackground(BLOG_PATHS.bookmarks);
      blogState.bookmarks = parseBookmarksBlog(parseHTML(bookmarksHtml));
      if (blogState.loaded) salvarCacheListasBlog();
      return blogState.bookmarks;
    }
    function encontrarLinkBlogMenuLateral(doc, characterId) {
      const rightCol = doc.querySelector("#ctl00_cphRightColumn, #cphRightColumn, .rightColumn, #ppm-sidemenu");
      const scopes = rightCol ? [rightCol, doc] : [doc];
      for (const scope of scopes) {
        const links = Array.from(scope.querySelectorAll("a[href]"));
        const porTextoExato = links.find(
          (a) => /^blog$/i.test(limparTexto(a)) && /\/Character\/Blog\//i.test(a.getAttribute("href") || "")
        );
        if (porTextoExato) {
          return new URL(porTextoExato.getAttribute("href"), location.origin).href;
        }
        const porId = links.find((a) => extrairBlogIdDeHrefBlog(a.getAttribute("href")) === Number(characterId));
        if (porId) {
          return new URL(porId.getAttribute("href"), location.origin).href;
        }
        const porTextoBlog = links.find((a) => /^blog$/i.test(limparTexto(a)));
        if (porTextoBlog) {
          return new URL(porTextoBlog.getAttribute("href"), location.origin).href;
        }
      }
      return new URL(BLOG_PATHS.blog(characterId), location.origin).href;
    }
    async function resolverUrlBlogPersonagem(characterId) {
      if (blogState.blogUrlCache.has(characterId)) {
        return { url: blogState.blogUrlCache.get(characterId), doc: null };
      }
      const direta = new URL(BLOG_PATHS.blog(characterId), location.origin).href;
      try {
        const docDireto = await loadBlogHiddenPage(direta);
        if (encontrarIconeMarcadorTopoBlog(docDireto, characterId)) {
          blogState.blogUrlCache.set(characterId, direta);
          return { url: direta, doc: docDireto };
        }
      } catch (_) {
      }
      const charUrl = new URL(`/World/Popmundo.aspx/Character/${characterId}`, location.origin).href;
      const charHtml = await buscarPaginaBackground(charUrl);
      const charDoc = parseHTML(charHtml);
      const descoberta = encontrarLinkBlogMenuLateral(charDoc, characterId);
      blogState.blogUrlCache.set(characterId, descoberta);
      return { url: descoberta, doc: null };
    }
    function encontrarIconeMarcadorTopoBlog(doc, characterId) {
      const heading = Array.from(doc.querySelectorAll("h1, h2, h3, h4, .boxTitle, .title")).find(
        (el) => /blog\s+(de|of)\b/i.test(limparTexto(el))
      );
      if (heading) {
        const container = heading.closest("div, section, td, th, .box") || heading.parentElement;
        const candidatas = [
          ...Array.from(heading.querySelectorAll("img, a, button, span")),
          ...Array.from(heading.parentElement ? heading.parentElement.querySelectorAll('img[onclick*="toggleBookmark"], img[src*="Bkm"], a[onclick*="toggleBookmark"]') : []),
          ...Array.from(container ? container.querySelectorAll('img[onclick*="toggleBookmark"], img[src*="Bkm"], a[onclick*="toggleBookmark"]') : [])
        ];
        for (const el of candidatas) {
          const onclick = el.getAttribute("onclick") || "";
          const src = el.getAttribute("src") || "";
          const title = el.getAttribute("title") || "";
          if (onclick.includes("toggleBookmark") || /bkm/i.test(src) || /marcador|bookmark|favorito|seguir|follow/i.test(`${title} ${el.getAttribute("alt") || ""}`)) {
            return el;
          }
        }
      }
      return findBlogBookmarkImage(doc, characterId);
    }
    async function addBlogBookmark(characterId, characterName = "") {
      const resolvido = await resolverUrlBlogPersonagem(characterId);
      const blogDocument = resolvido.doc || await loadBlogHiddenPage(resolvido.url);
      const bookmarkControl = encontrarIconeMarcadorTopoBlog(blogDocument, characterId);
      if (!bookmarkControl) {
        throw new Error('O ícone de marcador ao lado de "Blog de ..." não foi encontrado.');
      }
      const imageState = blogBookmarkImageState(bookmarkControl);
      if (imageState === null) {
        throw new Error("Não foi possível identificar o estado atual do marcador do blog.");
      }
      if (imageState === false) {
        await clickAndSettleBlog(bookmarkControl);
      }
      blogState.bookmarks.set(characterId, {
        id: characterId,
        name: characterName || blogState.followers.get(characterId)?.name || `Character ${characterId}`
      });
      updateAllBlogViews();
      await verifyBlogBookmarks();
      if (!blogState.bookmarks.has(characterId)) {
        await sleep(300);
        await verifyBlogBookmarks();
      }
      if (!blogState.bookmarks.has(characterId)) {
        throw new Error("O Popmundo não adicionou o marcador do blog.");
      }
    }
    async function seguirDeVoltaDiretoEmSegundoPlano(characterId, characterName) {
      if (!characterId || blogState.busyCharacterId) return;
      await garantirListasCarregadas();
      blogState.busyCharacterId = Number(characterId);
      setBlogManagerStatus(`Seguindo de volta ${characterName || `Character ${characterId}`} em segundo plano…`, "working");
      updateAllBlogViews();
      try {
        await addBlogBookmark(Number(characterId), characterName);
        setBlogManagerStatus(`Agora você segue o blog de ${characterName || `Character ${characterId}`}.`, "success");
      } catch (error) {
        await verifyBlogBookmarks().catch(() => {
        });
        setBlogManagerStatus(error.message, "error");
      } finally {
        blogState.busyCharacterId = 0;
        updateAllBlogViews();
      }
    }
    async function removeBlogBookmark(characterId) {
      const resolvido = await resolverUrlBlogPersonagem(characterId);
      const blogDocument = resolvido.doc || await loadBlogHiddenPage(resolvido.url);
      const bookmarkControl = encontrarIconeMarcadorTopoBlog(blogDocument, characterId);
      const state = blogBookmarkImageState(bookmarkControl);
      if (bookmarkControl && state === true) {
        await clickAndSettleBlog(bookmarkControl);
      } else if (bookmarkControl && state === false) {
      } else {
        const bookmarksDocument = await loadBlogHiddenPage(BLOG_PATHS.bookmarks);
        const blogLink = Array.from(bookmarksDocument.querySelectorAll('a[href*="/World/Popmundo.aspx/Character/Blog/"]')).find(
          (link) => extrairBlogIdDeHrefBlog(link.getAttribute("href")) === characterId
        );
        if (!blogLink) {
          blogState.bookmarks.delete(characterId);
          updateAllBlogViews();
          return;
        }
        const row = blogLink.closest("tr") || blogLink.parentElement;
        const deleteButton = row?.querySelector(
          'input[type="image"][id*="btnDelete"], input[type="image"][name*="btnDelete"], input[type="submit"][id*="btnDelete"], input[type="submit"][name*="btnDelete"], button[id*="btnDelete"], button[name*="btnDelete"]'
        );
        if (!deleteButton) {
          throw new Error("O controle Remover Marcador não foi encontrado.");
        }
        await clickAndSettleBlog(deleteButton);
      }
      blogState.bookmarks.delete(characterId);
      updateAllBlogViews();
      await verifyBlogBookmarks();
      if (blogState.bookmarks.has(characterId)) {
        await sleep(300);
        await verifyBlogBookmarks();
      }
      if (blogState.bookmarks.has(characterId)) {
        throw new Error("O Popmundo não removeu o marcador do blog.");
      }
    }
    async function removerDiretoEmSegundoPlano(characterId, characterName) {
      if (!characterId || blogState.busyCharacterId) return;
      await garantirListasCarregadas();
      blogState.busyCharacterId = Number(characterId);
      setBlogManagerStatus(`Removendo ${characterName || `Character ${characterId}`} em segundo plano…`, "working");
      updateAllBlogViews();
      try {
        await removeBlogBookmark(Number(characterId));
        setBlogManagerStatus(`Você deixou de seguir o blog de ${characterName || `Character ${characterId}`}.`, "success");
      } catch (error) {
        await verifyBlogBookmarks().catch(() => {
        });
        setBlogManagerStatus(error.message, "error");
      } finally {
        blogState.busyCharacterId = 0;
        updateAllBlogViews();
      }
    }
    function setBlogPopupMessage(message, kind = "") {
      const popup = document.getElementById("pm-blog-action-popup");
      const messageElement = popup?.querySelector(".pmbr-popup-message");
      if (!messageElement) return;
      messageElement.textContent = message;
      messageElement.dataset.kind = kind;
    }
    function setBlogPopupBusy(busy) {
      const popup = document.getElementById("pm-blog-action-popup");
      if (!popup) return;
      popup.querySelector(".pmbr-popup-action").disabled = busy;
      popup.querySelector(".pmbr-popup-cancel").disabled = busy;
      popup.querySelector(".pmbr-popup-close").disabled = busy;
    }
    function renderBlogActionPopup() {
      const popup = document.getElementById("pm-blog-action-popup");
      if (!popup) return;
      const characterId = blogState.popupCharacterId;
      if (!characterId) return;
      const followsYou = blogState.followers.has(characterId);
      const youFollow = blogState.bookmarks.has(characterId);
      popup.querySelector(".pmbr-popup-name").textContent = blogState.popupCharacterName || `Character ${characterId}`;
      popup.querySelector(".pmbr-popup-blog-link").setAttribute("href", BLOG_PATHS.blog(characterId));
      let status = "Relação desconhecida";
      if (followsYou && youFollow) status = "✅ Seguem-se mutuamente";
      else if (followsYou && !youFollow) status = "➕ Segue você; não segue de volta";
      else if (!followsYou && youFollow) status = "➡️ Não te segue";
      popup.querySelector(".pmbr-popup-status").textContent = status;
      const actionButton = popup.querySelector(".pmbr-popup-action");
      if (youFollow) {
        actionButton.textContent = "− Remover";
        actionButton.className = "pmbr-popup-action pmbr-remove";
        actionButton.dataset.action = "remove";
      } else {
        actionButton.textContent = "＋ Seguir de volta";
        actionButton.className = "pmbr-popup-action pmbr-start";
        actionButton.dataset.action = "add";
      }
    }
    function positionBlogActionPopup() {
      const popup = document.getElementById("pm-blog-action-popup");
      const anchor = blogState.popupAnchor;
      if (!popup || popup.style.display === "none") return;
      if (!anchor || !anchor.isConnected) {
        popup.style.top = "80px";
        popup.style.left = "80px";
        return;
      }
      const rect = anchor.getBoundingClientRect();
      const popupRect = popup.getBoundingClientRect();
      const margin = 10;
      let left = rect.right - popupRect.width;
      if (left < margin) left = rect.left;
      if (left + popupRect.width > window.innerWidth - margin) {
        left = window.innerWidth - popupRect.width - margin;
      }
      if (left < margin) left = margin;
      let top = rect.bottom + 6;
      if (top + popupRect.height > window.innerHeight - margin) {
        top = rect.top - popupRect.height - 6;
      }
      if (top < margin) top = margin;
      popup.style.left = `${Math.round(left)}px`;
      popup.style.top = `${Math.round(top)}px`;
    }
    function openBlogActionPopup(characterId, characterName, anchorElement) {
      if (!characterId) return;
      ensureBlogActionPopup();
      installBlogGlobalListeners();
      const popup = document.getElementById("pm-blog-action-popup");
      if (!popup) return;
      blogState.popupCharacterId = Number(characterId);
      blogState.popupCharacterName = characterName || `Character ${characterId}`;
      blogState.popupAnchor = anchorElement || null;
      setBlogPopupMessage("");
      setBlogPopupBusy(false);
      renderBlogActionPopup();
      popup.style.display = "block";
      positionBlogActionPopup();
    }
    function closeBlogActionPopup() {
      const popup = document.getElementById("pm-blog-action-popup");
      if (!popup) return;
      popup.style.display = "none";
      blogState.popupCharacterId = 0;
      blogState.popupCharacterName = "";
      blogState.popupAnchor = null;
      setBlogPopupMessage("");
    }
    async function runBlogPopupAction() {
      const popup = document.getElementById("pm-blog-action-popup");
      const actionButton = popup?.querySelector(".pmbr-popup-action");
      const characterId = blogState.popupCharacterId;
      const characterName = blogState.popupCharacterName;
      const action = actionButton?.dataset.action;
      if (!characterId || !action || blogState.busyCharacterId) return;
      await garantirListasCarregadas();
      blogState.busyCharacterId = characterId;
      setBlogPopupBusy(true);
      setBlogPopupMessage(
        action === "remove" ? "Removendo marcador do blog…" : "Adicionando marcador do blog…",
        "working"
      );
      setBlogManagerStatus(
        action === "remove" ? `Removendo ${characterName} em segundo plano…` : `Seguindo de volta ${characterName} em segundo plano…`,
        "working"
      );
      updateAllBlogViews();
      try {
        if (action === "remove") {
          await removeBlogBookmark(characterId);
          setBlogPopupMessage("Marcador removido.", "success");
          setBlogManagerStatus(`Você deixou de seguir o blog de ${characterName}.`, "success");
        } else {
          await addBlogBookmark(characterId, characterName);
          setBlogPopupMessage("Marcador adicionado.", "success");
          setBlogManagerStatus(`Agora você segue o blog de ${characterName}.`, "success");
        }
        setTimeout(() => {
          if (blogState.popupCharacterId === characterId) {
            closeBlogActionPopup();
          }
        }, 300);
      } catch (error) {
        await verifyBlogBookmarks().catch(() => {
        });
        setBlogPopupMessage(error.message, "error");
        setBlogManagerStatus(error.message, "error");
      } finally {
        blogState.busyCharacterId = 0;
        setBlogPopupBusy(false);
        updateAllBlogViews();
      }
    }
    function ensureBlogActionPopup() {
      if (document.getElementById("pm-blog-action-popup")) return;
      const popup = document.createElement("div");
      popup.id = "pm-blog-action-popup";
      popup.style.cssText = 'display:none;position:fixed;z-index:2147483647;background:#181b22;color:#ffffff;border:1px solid #454f69;border-radius:10px;padding:10px 12px;width:245px;box-shadow:0 10px 24px rgba(0,0,0,0.55);font-family:"Segoe UI",Arial,sans-serif;font-size:12px;';
      popup.innerHTML = `
            <div class="pmbr-popup-head" style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
                <strong class="pmbr-popup-name" style="color:#ffffff;font-size:12px;"></strong>
                <button class="pmbr-popup-close" type="button" aria-label="Fechar" style="background:#252b3a;color:#fff;border:1px solid #414a61;border-radius:5px;padding:1px 6px;cursor:pointer;">✕</button>
            </div>
            <div class="pmbr-popup-status" style="font-size:11px;color:#d1d5db;margin-bottom:6px;"></div>
            <div class="pmbr-popup-links" style="margin-bottom:8px;">
                <a class="pmbr-popup-blog-link" href="#" style="color:#93c5fd;font-size:11px;text-decoration:none;">Abrir blog</a>
            </div>
            <div class="pmbr-popup-buttons" style="display:flex;gap:6px;">
                <button class="pmbr-popup-action" type="button" style="flex:1;padding:5px 8px;border-radius:6px;font-size:11px;font-weight:700;cursor:pointer;background:#047857;color:#ecfdf5;border:1px solid #10b981;"></button>
                <button class="pmbr-popup-cancel" type="button" style="padding:5px 8px;border-radius:6px;font-size:11px;font-weight:600;cursor:pointer;background:#282f40;color:#e5e7eb;border:1px solid #454f69;">Cancelar</button>
            </div>
            <div class="pmbr-popup-message" style="margin-top:6px;font-size:11px;color:#fde68a;"></div>
        `;
      popup.querySelector(".pmbr-popup-close").addEventListener("click", closeBlogActionPopup);
      popup.querySelector(".pmbr-popup-cancel").addEventListener("click", closeBlogActionPopup);
      popup.querySelector(".pmbr-popup-action").addEventListener("click", runBlogPopupAction);
      document.body.appendChild(popup);
    }
    function updateBlogCommentIndicator(container) {
      const characterId = Number(container.dataset.characterId);
      const characterName = container.dataset.characterName;
      const badge = container.querySelector(".pm-blog-badge");
      const button = container.querySelector(".pm-blog-quick-btn");
      if (!badge || !button) return;
      if (!blogState.loaded) {
        badge.textContent = blogState.loading ? "Carregando…" : "Não carregado";
        badge.className = "pm-blog-badge pm-neutral";
        button.textContent = "⋯";
        button.title = "Carregar relações para gerenciar marcador";
        button.className = "pm-blog-quick-btn";
        button.disabled = blogState.loading;
        return;
      }
      const followsYou = blogState.followers.has(characterId);
      const youFollow = blogState.bookmarks.has(characterId);
      const busy = blogState.busyCharacterId === characterId;
      if (followsYou && youFollow) {
        badge.textContent = "Mútuo";
        badge.className = "pm-blog-badge pm-mutual";
      } else if (followsYou && !youFollow) {
        badge.textContent = "Segue você";
        badge.className = "pm-blog-badge pm-follower";
      } else if (!followsYou && youFollow) {
        badge.textContent = "Não te segue";
        badge.className = "pm-blog-badge pm-following";
      } else {
        badge.textContent = "Não segue";
        badge.className = "pm-blog-badge pm-neutral";
      }
      button.disabled = busy || blogState.loading;
      if (busy) {
        button.textContent = "…";
        button.title = "Processando…";
        button.className = "pm-blog-quick-btn";
      } else if (youFollow) {
        button.textContent = "−";
        button.title = `Remover marcador de ${characterName}`;
        button.className = "pm-blog-quick-btn pm-remove";
      } else {
        button.textContent = "＋";
        button.title = `Seguir de volta ${characterName}`;
        button.className = "pm-blog-quick-btn pm-add";
      }
    }
    function annotateBlogComments() {
      if (!isBlogPage || blogState.isAnnotating) return;
      blogState.isAnnotating = true;
      try {
        const scope = obterEscopoPrincipal(document);
        const links = Array.from(scope.querySelectorAll('a[href*="/World/Popmundo.aspx/Character/"]'));
        links.forEach((link) => {
          if (link.closest(`#${ID_JANELA_MODULO}, #pm-blog-action-popup, .pm-blog-comment-indicators, #ppm-sidemenu, #ctl00_cphRightColumn`)) return;
          if (link.querySelector("img")) return;
          if (/\/Character\/(?:Blog|Relations|Followers|Bookmarks)\//i.test(link.getAttribute("href") || "")) return;
          if (link.dataset.pmbrAnnotated === "true") return;
          const characterId = extrairCharacterIdDeHrefBlog(link.getAttribute("href"));
          if (!characterId || characterId === blogOwnerId) return;
          const characterName = limparTexto(link) || `Character ${characterId}`;
          link.dataset.pmbrAnnotated = "true";
          let container = link.nextElementSibling;
          if (!container || !container.classList?.contains("pm-blog-comment-indicators")) {
            container = document.createElement("span");
            container.className = "pm-blog-comment-indicators";
            container.dataset.characterId = String(characterId);
            container.dataset.characterName = characterName;
            const badge = document.createElement("span");
            badge.className = "pm-blog-badge pm-neutral";
            const button = document.createElement("button");
            button.type = "button";
            button.className = "pm-blog-quick-btn";
            button.addEventListener("click", (event) => {
              event.preventDefault();
              event.stopPropagation();
              if (!blogState.loaded) {
                refreshBlogRelationships(true);
                return;
              }
              openBlogActionPopup(characterId, characterName, button);
            });
            container.append(" ", badge, " ", button);
            link.after(container);
          }
          updateBlogCommentIndicator(container);
        });
      } finally {
        blogState.isAnnotating = false;
      }
    }
    function observeBlogComments() {
      if (!isBlogPage || blogState.observer) return;
      const target = obterEscopoPrincipal(document);
      blogState.observer = new MutationObserver((mutations) => {
        if (blogState.isAnnotating) return;
        const relevante = mutations.some(
          (m) => Array.from(m.addedNodes).some(
            (node) => node.nodeType === 1 && !node.classList?.contains("pm-blog-comment-indicators")
          )
        );
        if (!relevante) return;
        clearTimeout(blogState.observerTimer);
        blogState.observerTimer = setTimeout(annotateBlogComments, 150);
      });
      blogState.observer.observe(target, { childList: true, subtree: true });
    }
    function installBlogGlobalListeners() {
      if (blogState.listenersInstalled) return;
      blogState.listenersInstalled = true;
      const onDocClick = (event) => {
        const popup = document.getElementById("pm-blog-action-popup");
        if (!popup || popup.style.display === "none") return;
        if (popup.contains(event.target)) return;
        if (event.target.closest?.("[data-open-follow-popup], .pm-blog-quick-btn")) return;
        closeBlogActionPopup();
      };
      const onKeyDown = (event) => {
        if (event.key === "Escape") closeBlogActionPopup();
      };
      const onReposition = () => positionBlogActionPopup();
      blogState.globalHandlers = { onDocClick, onKeyDown, onReposition };
      document.addEventListener("click", onDocClick);
      document.addEventListener("keydown", onKeyDown);
      window.addEventListener("resize", onReposition);
      window.addEventListener("scroll", onReposition, true);
    }
    function ensureBlogManagerStyles() {
      if (document.getElementById("char-controle-blog-estilos")) return;
      const style = document.createElement("style");
      style.id = "char-controle-blog-estilos";
      style.textContent = `
            #${ID_JANELA_MODULO} .pmbr-summary {
                display: grid;
                grid-template-columns: repeat(3, 1fr);
                gap: 6px;
                margin-bottom: 8px;
            }
            #${ID_JANELA_MODULO} .pmbr-stat {
                background: #232836;
                border: 1px solid #394157;
                border-radius: 7px;
                padding: 6px 4px;
                text-align: center;
            }
            #${ID_JANELA_MODULO} .pmbr-stat.pmbr-stat-followers {
                border-color: rgba(250, 204, 21, 0.55);
                background: rgba(113, 63, 18, 0.22);
            }
            #${ID_JANELA_MODULO} .pmbr-stat.pmbr-stat-followers strong {
                color: #facc15;
            }
            #${ID_JANELA_MODULO} .pmbr-stat.pmbr-stat-mutual {
                border-color: rgba(52, 211, 153, 0.55);
                background: rgba(6, 78, 59, 0.28);
            }
            #${ID_JANELA_MODULO} .pmbr-stat.pmbr-stat-mutual strong {
                color: #34d399;
            }
            #${ID_JANELA_MODULO} .pmbr-stat.pmbr-stat-oneway {
                border-color: rgba(248, 113, 113, 0.55);
                background: rgba(127, 29, 29, 0.28);
            }
            #${ID_JANELA_MODULO} .pmbr-stat.pmbr-stat-oneway strong {
                color: #f87171;
            }
            #${ID_JANELA_MODULO} .pmbr-stat strong {
                display: block;
                font-size: 13px;
                color: #c4b5fd;
            }
            #${ID_JANELA_MODULO} .pmbr-stat span {
                font-size: 10px;
                color: #e5e7eb;
            }
            #${ID_JANELA_MODULO} .pmbr-tabs {
                display: flex;
                gap: 6px;
                margin-bottom: 8px;
            }
            #${ID_JANELA_MODULO} .pmbr-tab {
                flex: 1;
                padding: 6px 7px;
                border-radius: 7px;
                font-size: 11px;
                font-weight: 700;
                cursor: pointer;
                background: #232733;
                color: #ffffff;
                border: 1px solid #444c61;
            }
            #${ID_JANELA_MODULO} .pmbr-search {
                width: 100%;
                padding: 6px 8px;
                background: #232733;
                color: #ffffff;
                border: 1px solid #444c61;
                border-radius: 7px;
                font-size: 11px;
                margin-bottom: 8px;
                box-sizing: border-box;
            }
            #${ID_JANELA_MODULO} .pmbr-list {
                max-height: 210px;
                overflow-y: auto;
                background: #1e2330;
                border: 1px solid #2f364a;
                border-radius: 8px;
                padding: 4px;
            }
            #${ID_JANELA_MODULO} .pmbr-person {
                display: flex;
                align-items: center;
                gap: 7px;
                padding: 6px;
                border-bottom: 1px solid #2a3042;
            }
            #${ID_JANELA_MODULO} .pmbr-person:last-child {
                border-bottom: 0;
            }
            #${ID_JANELA_MODULO} .pmbr-person-icon {
                font-size: 13px;
                flex-shrink: 0;
            }
            #${ID_JANELA_MODULO} .pmbr-person-info {
                flex: 1;
                min-width: 0;
            }
            #${ID_JANELA_MODULO} .pmbr-person-name {
                display: block;
                font-size: 11px;
                font-weight: 700;
                color: #93c5fd;
                text-decoration: none;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            #${ID_JANELA_MODULO} .pmbr-person-status {
                font-size: 10px;
                color: #d1d5db;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            #${ID_JANELA_MODULO} .pmbr-action {
                padding: 4px 8px;
                border-radius: 6px;
                font-size: 10px;
                font-weight: 700;
                cursor: pointer;
                flex-shrink: 0;
            }
            #${ID_JANELA_MODULO} .pmbr-action.pmbr-start {
                background: #047857;
                color: #ecfdf5;
                border: 1px solid #10b981;
            }
            #${ID_JANELA_MODULO} .pmbr-action.pmbr-remove {
                background: #7f1d1d;
                color: #fef2f2;
                border: 1px solid #ef4444;
            }
            #${ID_JANELA_MODULO} .pmbr-empty {
                padding: 12px 8px;
                text-align: center;
                font-size: 11px;
                color: #9ca3af;
            }
            .pm-blog-comment-indicators {
                display: inline-flex;
                align-items: center;
                gap: 4px;
                margin-left: 5px;
                vertical-align: middle;
            }
            .pm-blog-badge {
                font-size: 10px;
                font-weight: 700;
                padding: 1px 5px;
                border-radius: 5px;
                background: #252b3a;
                color: #e5e7eb;
                border: 1px solid #3f485e;
            }
            .pm-blog-badge.pm-mutual {
                background: #064e3b;
                color: #a7f3d0;
                border-color: #10b981;
            }
            .pm-blog-badge.pm-follower {
                background: rgba(113, 63, 18, 0.45);
                color: #fde047;
                border-color: #eab308;
            }
            .pm-blog-badge.pm-following {
                background: rgba(127, 29, 29, 0.45);
                color: #fca5a5;
                border-color: #ef4444;
            }
            .pm-blog-quick-btn {
                padding: 0 5px;
                font-size: 11px;
                font-weight: 700;
                line-height: 15px;
                border-radius: 4px;
                cursor: pointer;
                background: #252b3a;
                color: #ffffff;
                border: 1px solid #4b5563;
            }
            .pm-blog-quick-btn.pm-add {
                background: #047857;
                color: #ecfdf5;
                border-color: #10b981;
            }
            .pm-blog-quick-btn.pm-remove {
                background: #7f1d1d;
                color: #fef2f2;
                border-color: #ef4444;
            }
        `;
      document.head.appendChild(style);
    }
    function iniciarSegundoPlano() {
      if (segundoPlanoInicializado) return;
      segundoPlanoInicializado = true;
      ensureBlogManagerStyles();
      installBlogGlobalListeners();
      restaurarCacheListasBlog();
      if (isBlogPage) {
        annotateBlogComments();
        observeBlogComments();
        if (!blogState.loaded) {
          refreshBlogRelationships(false, false);
        }
      }
    }
    function montar(opcoes = {}) {
      iniciarSegundoPlano();
      if (instanciaAtiva && typeof instanciaAtiva.desmontar === "function") {
        instanciaAtiva.desmontar();
      }
      const janelaShell = criarJanelaModuloDireita(
        ID_JANELA_MODULO,
        "Char - Controle do Blog",
        "#a78bfa",
        () => {
          if (instanciaAtiva) instanciaAtiva.desmontar();
          if (typeof opcoes.onFechar === "function") opcoes.onFechar();
        }
      );
      if (!janelaShell) return null;
      ensureBlogActionPopup();
      const corpo = document.createElement("div");
      const statusBox = document.createElement("div");
      statusBox.id = "pmbr-status";
      statusBox.textContent = "Pronto para carregar seguidores e marcadores em segundo plano.";
      statusBox.style.cssText = [
        "background:#232836",
        "border:1px solid #394157",
        "border-left:3px solid #a78bfa",
        "border-radius:7px",
        "padding:6px 9px",
        "margin-bottom:8px",
        "font-size:11px",
        "font-weight:600",
        "color:#ffffff"
      ].join(";");
      const summary = document.createElement("div");
      summary.className = "pmbr-summary";
      summary.innerHTML = `
            <div class="pmbr-stat pmbr-stat-followers"><strong id="pmbr-followers-count">0</strong><span>Seguidores</span></div>
            <div class="pmbr-stat pmbr-stat-mutual"><strong id="pmbr-mutual-count">0</strong><span>Mútuos</span></div>
            <div class="pmbr-stat pmbr-stat-oneway"><strong id="pmbr-oneway-count">0</strong><span>Não te segue</span></div>
        `;
      const tabs = document.createElement("div");
      tabs.className = "pmbr-tabs";
      tabs.innerHTML = `
            <button type="button" class="pmbr-tab" data-tab="followers">Seguidores</button>
            <button type="button" class="pmbr-tab" data-tab="oneway">Não te segue</button>
        `;
      const search = document.createElement("input");
      search.type = "search";
      search.className = "pmbr-search";
      search.placeholder = "Buscar personagem…";
      search.value = blogState.search;
      search.addEventListener("input", () => {
        blogState.search = search.value;
        renderBlogManagerList();
      });
      const btnAtualizar = document.createElement("button");
      btnAtualizar.type = "button";
      btnAtualizar.textContent = "↻ Atualizar listas em segundo plano";
      btnAtualizar.style.cssText = [
        "width:100%",
        "padding:6px 10px",
        "margin-bottom:8px",
        "cursor:pointer",
        "background:#4c1d95",
        "color:#f5f3ff",
        "border:1px solid #8b5cf6",
        "border-radius:7px",
        "font-size:11px",
        "font-weight:700"
      ].join(";");
      btnAtualizar.onclick = () => refreshBlogRelationships(true, true);
      const listBox = document.createElement("div");
      listBox.id = "pmbr-list";
      listBox.className = "pmbr-list";
      const rodapeAssinatura = document.createElement("div");
      rodapeAssinatura.textContent = "Criado por Arcilio";
      rodapeAssinatura.style.cssText = [
        "margin-top:8px",
        "text-align:center",
        "font-size:10px",
        "font-weight:600",
        "color:#9ca3af",
        "letter-spacing:0.3px"
      ].join(";");
      tabs.querySelectorAll(".pmbr-tab").forEach((btn) => {
        btn.addEventListener("click", () => showBlogManagerTab(btn.dataset.tab));
      });
      corpo.appendChild(statusBox);
      corpo.appendChild(summary);
      corpo.appendChild(tabs);
      corpo.appendChild(search);
      corpo.appendChild(btnAtualizar);
      corpo.appendChild(listBox);
      corpo.appendChild(rodapeAssinatura);
      janelaShell.corpo.appendChild(corpo);
      showBlogManagerTab(blogState.activeTab);
      if (!blogState.loaded && !blogState.loading) {
        refreshBlogRelationships(false, false);
      } else if (blogState.loaded) {
        setBlogManagerStatus(
          `${blogState.followers.size} seguidor(es), ${mutualCountBlog()} mútuo(s) e ${notFollowingBackListBlog().length} não te segue.`,
          "success"
        );
        updateAllBlogViews();
      }
      const controlador = {
        elemento: janelaShell.janela,
        desmontar() {
          closeBlogActionPopup();
          const popup = document.getElementById("pm-blog-action-popup");
          if (popup) popup.remove();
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
      if (instanciaAtiva && typeof instanciaAtiva.desmontar === "function") {
        instanciaAtiva.desmontar();
      }
    }
    return {
      id: "char-controle-blog",
      nome: "Char - Controle do Blog",
      descricao: "Exibe seguidores, seguidores mútuos e quem não te segue no blog, permitindo seguir de volta ou remover marcadores em segundo plano.",
      corDestaque: "#a78bfa",
      iniciarSegundoPlano,
      montar,
      desmontar
    };
  }

  // src/modules/char-assistente-viagem.js
  function criarModuloAssistenteViagem() {
    let onFecharCallback = null;
    let instanciaAtiva = null;
    const DELAY_COMPANHIA_MS = 350;
    const HORARIOS_VOO_PADRAO = [
      "06:00",
      "09:00",
      "12:00",
      "15:00",
      "18:00",
      "21:00"
    ];
    const CIDADES_PADRAO_POPMUNDO = [
      "Amsterdã",
      "Antuérpia",
      "Atenas",
      "Barcelona",
      "Belgrado",
      "Berlim",
      "Brasília",
      "Bruxelas",
      "Bucareste",
      "Budapeste",
      "Buenos Aires",
      "Chicago",
      "Copenhague",
      "Dublin",
      "Edimburgo",
      "Estocolmo",
      "Glasgow",
      "Hamburgo",
      "Helsinque",
      "Istambul",
      "Joanesburgo",
      "Lisboa",
      "Londres",
      "Los Angeles",
      "Madri",
      "Melbourne",
      "Cidade do México",
      "Milão",
      "Montreal",
      "Moscou",
      "Munique",
      "Nashville",
      "Nova York",
      "Oslo",
      "Paris",
      "Praga",
      "Reykjavík",
      "Rio de Janeiro",
      "Roma",
      "São Paulo",
      "Seul",
      "Sydney",
      "Tóquio",
      "Toronto",
      "Varsóvia",
      "Viena",
      "Zurique"
    ];
    let viagemRodando = false;
    function sleep2(ms) {
      return new Promise((resolve) => setTimeout(resolve, ms));
    }
    function parseHTML2(html) {
      return new DOMParser().parseFromString(html, "text/html");
    }
    function limparTexto2(el) {
      return el ? el.textContent.replace(/\s+/g, " ").trim() : "";
    }
    function normalizarTextoComparacao(str) {
      return String(str || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    }
    function coletarDadosFormulario(doc, form) {
      const body = new URLSearchParams();
      const campos = form.querySelectorAll("input, select, textarea");
      campos.forEach((el) => {
        const nome = el.getAttribute("name");
        if (!nome) return;
        const tipo = String(el.getAttribute("type") || "").toLowerCase();
        if ((tipo === "checkbox" || tipo === "radio") && !el.checked) return;
        if (tipo === "submit" || tipo === "button" || tipo === "image") return;
        body.set(nome, el.value || "");
      });
      const camposOcultos = [
        "__VIEWSTATE",
        "__VIEWSTATEGENERATOR",
        "__EVENTVALIDATION",
        "__PREVIOUSPAGE"
      ];
      camposOcultos.forEach((nome) => {
        const el = doc.querySelector(`input[name="${nome}"]`);
        if (el) {
          body.set(nome, el.value || "");
        }
      });
      return body;
    }
    async function buscarPaginaBackground(url) {
      const res = await fetch(url, { credentials: "include" });
      if (!res.ok) {
        throw new Error(`Falha ao abrir página (HTTP ${res.status})`);
      }
      return await res.text();
    }
    async function enviarFormularioBackground(url, body) {
      const res = await fetch(url, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body: body.toString()
      });
      if (!res.ok) {
        throw new Error(`Falha ao enviar ação (HTTP ${res.status})`);
      }
      return await res.text();
    }
    function encontrarElementoMaisEspecificoPorTexto(doc, regex) {
      const candidatos = Array.from(doc.querySelectorAll("*")).filter((el) => {
        const tag = el.tagName ? el.tagName.toLowerCase() : "";
        if (["script", "style", "html", "body", "form"].includes(tag)) return false;
        return regex.test(limparTexto2(el));
      });
      candidatos.sort((a, b) => a.querySelectorAll("*").length - b.querySelectorAll("*").length);
      return candidatos[0] || null;
    }
    function encontrarLinkCidadeMenu(doc) {
      const root = doc || document;
      const links = Array.from(root.querySelectorAll("a[href]"));
      const porTexto = links.find((a) => /^cidade$/i.test(limparTexto2(a)) || /\/World\/Popmundo\.aspx\/City/i.test(a.getAttribute("href") || ""));
      if (porTexto && porTexto.href) return porTexto.href;
      return `${window.location.origin}/World/Popmundo.aspx/City`;
    }
    function detectarCidadeAtual(doc) {
      const root = doc || document;
      const seletoresCandidatos = [
        "#ctl00_cphLeftColumn_ctl01_lnkCity",
        "#ctl00_cphLeftColumn_ctl01_lblCity",
        'a[href*="/World/Popmundo.aspx/City/"]',
        ".cityName"
      ];
      for (const sel of seletoresCandidatos) {
        const el = root.querySelector(sel);
        const txt = limparTexto2(el);
        if (txt && txt.length > 1 && txt.length < 60 && !/selecione/i.test(txt)) {
          return txt;
        }
      }
      const selectOrigem = root.querySelector('select[id*="DepartureCity"], select[id*="OriginCity"], select[id*="FromCity"]');
      if (selectOrigem && selectOrigem.selectedOptions && selectOrigem.selectedOptions[0]) {
        const optTxt = limparTexto2(selectOrigem.selectedOptions[0]);
        if (optTxt && !/selecione/i.test(optTxt)) return optTxt;
      }
      return "Cidade atual";
    }
    function encontrarSelectCidadeDireito(doc) {
      const root = doc || document;
      const rotulo = encontrarElementoMaisEspecificoPorTexto(root, /selecione a cidade/i);
      if (rotulo) {
        let pai = rotulo.parentElement;
        while (pai && pai !== root.body) {
          const sel = pai.querySelector("select");
          if (sel && sel.options && sel.options.length > 1) return sel;
          pai = pai.parentElement;
        }
      }
      return Array.from(root.querySelectorAll("select")).find(
        (s) => /city|cidade|dest|travel/i.test(`${s.id || ""} ${s.name || ""}`) || s.options.length >= 15
      ) || null;
    }
    function extrairCidadesDaPagina(doc) {
      const root = doc || document;
      const cidades = [];
      const vistos = /* @__PURE__ */ new Set();
      root.querySelectorAll("select").forEach((sel) => {
        const idOuNome = `${sel.id || ""} ${sel.name || ""}`.toLowerCase();
        const ehSelectCidade = /city|cidade|dest|travel/i.test(idOuNome) || sel.options.length >= 15;
        if (!ehSelectCidade) return;
        Array.from(sel.options).forEach((opt) => {
          const texto = limparTexto2(opt);
          const val = (opt.value || "").trim();
          if (!texto || !val || val === "-1" || val === "0") return;
          if (/^(selecione a cidade|selecione|select|choose|--)/i.test(texto)) return;
          const chave = texto.toLowerCase();
          if (!vistos.has(chave)) {
            vistos.add(chave);
            cidades.push(texto);
          }
        });
      });
      if (cidades.length === 0) {
        CIDADES_PADRAO_POPMUNDO.forEach((c) => {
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
        if (limparTexto2(opt).toLowerCase() === alvo) {
          selectEl.value = opt.value;
          selectEl.dispatchEvent(new Event("change", { bubbles: true }));
          return true;
        }
      }
      for (const opt of Array.from(selectEl.options)) {
        if (limparTexto2(opt).toLowerCase().includes(alvo)) {
          selectEl.value = opt.value;
          selectEl.dispatchEvent(new Event("change", { bubbles: true }));
          return true;
        }
      }
      return false;
    }
    function encontrarBotaoPorTextoOuPadrao(doc, padroesTexto, padroesAtributo) {
      const candidatos = Array.from(doc.querySelectorAll('input[type="submit"], input[type="button"], button'));
      for (const el of candidatos) {
        const texto = `${el.value || ""} ${el.textContent || ""}`.trim().toLowerCase();
        if (padroesTexto.some((p) => texto.includes(p.toLowerCase()))) {
          return el;
        }
      }
      for (const el of candidatos) {
        const attr = `${el.id || ""} ${el.name || ""}`.toLowerCase();
        if (padroesAtributo.some((p) => attr.includes(p.toLowerCase()))) {
          return el;
        }
      }
      return null;
    }
    function encontrarLinkVooPadrao(doc) {
      const root = doc || document;
      const links = Array.from(root.querySelectorAll("a[href]"));
      const encontrado = links.find((a) => {
        const txt = limparTexto2(a).toLowerCase();
        const href = (a.getAttribute("href") || "").toLowerCase();
        return txt.includes("marcar voo padrão") || txt.includes("marcar voo padrao") || href.includes("flight");
      });
      return encontrado && encontrado.href ? encontrado.href : null;
    }
    function encontrarLinkJatoVip(doc) {
      const root = doc || document;
      const links = Array.from(root.querySelectorAll("a[href]"));
      const encontrado = links.find((a) => {
        const txt = limparTexto2(a).toLowerCase();
        const href = (a.getAttribute("href") || "").toLowerCase();
        return txt.includes("alugar jato vip") || txt.includes("jato vip") || txt.includes("jato privado") || txt.includes("fretar jato") || txt.includes("charter") || txt.includes("private jet") || href.includes("charter") || href.includes("privatejet") || href.includes("jet");
      });
      return encontrado && encontrado.href ? encontrado.href : null;
    }
    function encontrarLinkOutrosVeiculos(doc) {
      const root = doc || document;
      const links = Array.from(root.querySelectorAll("a[href]"));
      const encontrado = links.find((a) => {
        const txt = limparTexto2(a).toLowerCase();
        const href = (a.getAttribute("href") || "").toLowerCase();
        return txt.includes("outros veículos") || txt.includes("outros veiculos") || txt.includes("outros meios de transporte") || txt.includes("other vehicles") || href.includes("othervehicle") || href.includes("vehicle");
      });
      return encontrado && encontrado.href ? encontrado.href : null;
    }
    function obterTextoAssociadoCheckbox(doc, chk) {
      if (!chk) return "";
      if (chk.id) {
        const labelFor = doc.querySelector(`label[for="${CSS.escape(chk.id)}"]`);
        if (labelFor) return limparTexto2(labelFor);
      }
      const labelPai = chk.closest("label");
      if (labelPai) return limparTexto2(labelPai);
      const textoApos = [];
      let node = chk.nextSibling;
      while (node) {
        if (node.nodeType === 1) {
          const tag = node.tagName.toLowerCase();
          if (tag === "input" || tag === "br") break;
        }
        const txt = limparTexto2(node);
        if (txt) textoApos.push(txt);
        node = node.nextSibling;
      }
      if (textoApos.length > 0) {
        return textoApos.join(" ").trim();
      }
      const linha = chk.closest("tr, p, li, div") || chk.parentElement;
      if (linha && linha.querySelectorAll('input[type="checkbox"]').length === 1) {
        const clone = linha.cloneNode(true);
        clone.querySelectorAll("input, select, textarea, script, style").forEach((el) => el.remove());
        const txtLinha = limparTexto2(clone);
        if (txtLinha) return txtLinha;
      }
      return "";
    }
    function obterAssinaturaOpcaoJato(textoOpcao) {
      const norm = normalizarTextoComparacao(textoOpcao);
      if (/membros da banda|band members|members of the band/.test(norm)) return "banda";
      if (/criancas|children|kids|passageiros deste voo/.test(norm)) return "criancas";
      if (/groupies|conversando com fas|fans/.test(norm)) return "groupies";
      if (/dormir um pouco|sleep|nap/.test(norm)) return "dormir";
      if (/comissario|comissaria|flight attendant|attendant|crew/.test(norm)) return "comissario";
      if (/filminho|filme|movie|film/.test(norm)) return "filminho";
      return norm;
    }
    function aplicarOpcoesJatoVipNoDocumento(doc, form, opcoesSelecionadas) {
      if (!doc || !Array.isArray(opcoesSelecionadas) || !opcoesSelecionadas.length) return;
      const escopo = form || doc;
      const todosChecks = Array.from(escopo.querySelectorAll('input[type="checkbox"]')).filter((chk) => {
        const idOuNome = `${chk.id || ""} ${chk.name || ""}`.toLowerCase();
        return !/viewstate|eventvalidation/.test(idOuNome);
      });
      if (!todosChecks.length) return;
      todosChecks.forEach((chk) => {
        chk.checked = false;
      });
      const marcados = /* @__PURE__ */ new Set();
      opcoesSelecionadas.forEach((item) => {
        const assinaturaAlvo = item.signature || obterAssinaturaOpcaoJato(item.text || "");
        let casou = false;
        for (const chk of todosChecks) {
          if (marcados.has(chk)) continue;
          const textoChk = obterTextoAssociadoCheckbox(doc, chk);
          const assinaturaChk = obterAssinaturaOpcaoJato(textoChk);
          if (assinaturaAlvo && assinaturaChk === assinaturaAlvo) {
            chk.checked = true;
            chk.dispatchEvent(new Event("change", { bubbles: true }));
            marcados.add(chk);
            casou = true;
            break;
          }
        }
        if (!casou && item.text) {
          const alvoNorm = normalizarTextoComparacao(item.text);
          for (const chk of todosChecks) {
            if (marcados.has(chk)) continue;
            const chkNorm = normalizarTextoComparacao(obterTextoAssociadoCheckbox(doc, chk));
            if (chkNorm && (chkNorm.includes(alvoNorm) || alvoNorm.includes(chkNorm))) {
              chk.checked = true;
              chk.dispatchEvent(new Event("change", { bubbles: true }));
              marcados.add(chk);
              casou = true;
              break;
            }
          }
        }
        if (!casou && typeof item.index === "number" && todosChecks[item.index] && !marcados.has(todosChecks[item.index])) {
          todosChecks[item.index].checked = true;
          todosChecks[item.index].dispatchEvent(new Event("change", { bubbles: true }));
          marcados.add(todosChecks[item.index]);
        }
      });
    }
    function gerarVariacoesData(dataValor) {
      const variacoes = /* @__PURE__ */ new Set();
      if (!dataValor) return [];
      const limpa = String(dataValor).trim().toLowerCase();
      variacoes.add(limpa);
      const matchBr = limpa.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
      if (matchBr) {
        const diaPad = matchBr[1].padStart(2, "0");
        const mesPad = matchBr[2].padStart(2, "0");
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
      const variacoes = /* @__PURE__ */ new Set();
      if (!horaStr) return [];
      const limpa = horaStr.trim().toLowerCase();
      variacoes.add(limpa);
      const match = limpa.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
      if (match) {
        const h24 = parseInt(match[1], 10);
        const min = match[2];
        const hPad = String(h24).padStart(2, "0");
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
        const exata = opcoes.find((opt) => limparTexto2(opt).toLowerCase() === v || (opt.value || "").trim().toLowerCase() === v);
        if (exata) {
          selectEl.value = exata.value;
          selectEl.dispatchEvent(new Event("change", { bubbles: true }));
          return true;
        }
      }
      for (const v of variacoes) {
        const parcial = opcoes.find((opt) => limparTexto2(opt).toLowerCase().includes(v) || (opt.value || "").trim().toLowerCase().includes(v));
        if (parcial) {
          selectEl.value = parcial.value;
          selectEl.dispatchEvent(new Event("change", { bubbles: true }));
          return true;
        }
      }
      return false;
    }
    function obterCamposFormularioVoo(doc, cidadeAtualFallback) {
      const selects = Array.from(doc.querySelectorAll("select"));
      let selectCidadePartida = null;
      let selectDataPartida = null;
      let selectHoraPartida = null;
      let selectDestino = null;
      const rotuloPartida = encontrarElementoMaisEspecificoPorTexto(doc, /selecione o local e hora da partida/i);
      if (rotuloPartida) {
        let pai = rotuloPartida.parentElement;
        while (pai && pai !== doc.body) {
          const selNoPai = Array.from(pai.querySelectorAll("select"));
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
          const selNoPai = Array.from(pai.querySelectorAll("select")).filter(
            (s) => s !== selectCidadePartida && s !== selectDataPartida && s !== selectHoraPartida
          );
          if (selNoPai.length >= 1) {
            selectDestino = selNoPai[0];
            break;
          }
          pai = pai.parentElement;
        }
      }
      if (!selectCidadePartida || !selectDataPartida || !selectHoraPartida) {
        const selectsHora = selects.filter(
          (s) => Array.from(s.options).some((opt) => /\b\d{1,2}:\d{2}\b/.test(limparTexto2(opt)))
        );
        const selectsData = selects.filter(
          (s) => !selectsHora.includes(s) && Array.from(s.options).some((opt) => /\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b|\b\d{4}-\d{2}-\d{2}\b/.test(limparTexto2(opt)))
        );
        selectHoraPartida = selectHoraPartida || selectsHora[0] || null;
        selectDataPartida = selectDataPartida || selectsData[0] || null;
        const idxHora = selectHoraPartida ? selects.indexOf(selectHoraPartida) : -1;
        const idxData = selectDataPartida ? selects.indexOf(selectDataPartida) : -1;
        const anchorIdx = Math.min(...[idxHora, idxData].filter((i) => i >= 0));
        if (anchorIdx > 0) {
          selectCidadePartida = selectCidadePartida || selects[anchorIdx - 1];
        }
      }
      if (!selectDestino) {
        const usados = new Set([selectCidadePartida, selectDataPartida, selectHoraPartida].filter(Boolean));
        const restantes = selects.filter((s) => !usados.has(s));
        selectDestino = restantes.find((s) => /dest|to|arrival|destino/i.test(`${s.id || ""} ${s.name || ""}`)) || restantes[0] || null;
      }
      let cidadeAtual = cidadeAtualFallback;
      if ((!cidadeAtual || /cidade atual/i.test(cidadeAtual)) && selectCidadePartida && selectCidadePartida.selectedOptions && selectCidadePartida.selectedOptions[0]) {
        const txtOpt = limparTexto2(selectCidadePartida.selectedOptions[0]);
        if (txtOpt && !/selecione/i.test(txtOpt)) {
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
      const campos = obterCamposFormularioVoo(doc, "");
      const selData = campos.selectDataPartida;
      if (!selData) return [];
      const lista = [];
      const vistos = /* @__PURE__ */ new Set();
      Array.from(selData.options).forEach((opt) => {
        const txt = limparTexto2(opt);
        const val = (opt.value || "").trim();
        if (!txt || !val || val === "-1" || val === "0") return;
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
      const campos = obterCamposFormularioVoo(doc, "");
      const selHora = campos.selectHoraPartida;
      if (!selHora) return [];
      const lista = [];
      const vistos = /* @__PURE__ */ new Set();
      Array.from(selHora.options).forEach((opt) => {
        const txt = limparTexto2(opt);
        const val = (opt.value || "").trim();
        if (!txt || !val || val === "-1" || val === "0") return;
        if (/^(selecione|select|--)/i.test(txt)) return;
        const match = txt.match(/\b(\d{1,2}:\d{2})\b/);
        const horaExibida = match ? match[1].length === 4 ? `0${match[1]}` : match[1] : txt;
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
      const onchangeAttr = selectEl.getAttribute("onchange") || "";
      const matchPostback = onchangeAttr.match(/__doPostBack\(['"]([^'"]+)['"]\s*,\s*['"]([^'"]*)['"]\)/i);
      const target = matchPostback ? matchPostback[1] : selectEl.getAttribute("name") || selectEl.id;
      const arg = matchPostback ? matchPostback[2] : "";
      if (!onchangeAttr && !/postback/i.test(onchangeAttr)) {
        return { html: null, doc };
      }
      const body = coletarDadosFormulario(doc, form);
      body.set(selectEl.getAttribute("name") || selectEl.id, selectEl.value);
      if (target) body.set("__EVENTTARGET", target);
      body.set("__EVENTARGUMENT", arg);
      await sleep2(DELAY_COMPANHIA_MS);
      const novoHtml = await enviarFormularioBackground(url, body);
      return { html: novoHtml, doc: parseHTML2(novoHtml) };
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
      let docVoo = parseHTML2(htmlVoo);
      let formVoo = docVoo.querySelector("form");
      let camposVoo = obterCamposFormularioVoo(docVoo, cidadeOrigemFallback);
      if (formVoo && cidadeDestino && camposVoo.selectDestino) {
        const mudouDestino = preencherSelectDestinoPorNome(camposVoo.selectDestino, cidadeDestino);
        if (mudouDestino) {
          const pbDest = await dispararPostbackSelectSeNecessario(urlVoo, docVoo, formVoo, camposVoo.selectDestino);
          if (pbDest.html) {
            htmlVoo = pbDest.html;
            docVoo = pbDest.doc;
            formVoo = docVoo.querySelector("form") || formVoo;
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
            formVoo = docVoo.querySelector("form") || formVoo;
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
      if (document.getElementById("char-assistente-viagem-painel")) return true;
      const cidadeAtual = detectarCidadeAtual(document);
      let cidadesDisponiveis = extrairCidadesDaPagina(document);
      const datasPadrao = [];
      for (let i = 0; i < 30; i++) {
        const d = new Date(Date.now() + i * 864e5);
        const br = d.toLocaleDateString("pt-BR");
        datasPadrao.push({ value: br, label: br });
      }
      const painel = document.createElement("div");
      painel.id = "char-assistente-viagem-painel";
      painel.style.cssText = [
        "position:fixed",
        "bottom:16px",
        "right:16px",
        "z-index:2147483647",
        "width:328px",
        "max-width:calc(100vw - 32px)",
        "max-height:calc(100vh - 32px)",
        "overflow-y:auto",
        "background:#181b22",
        "color:#ffffff",
        "border:1px solid #3c4459",
        "border-radius:12px",
        "padding:12px 13px",
        'font-family:"Segoe UI",Arial,sans-serif',
        "font-size:12px",
        "box-shadow:0 10px 24px rgba(0,0,0,0.5)",
        "box-sizing:border-box"
      ].join(";");
      const cabecalho = document.createElement("div");
      cabecalho.style.cssText = [
        "display:flex",
        "align-items:center",
        "justify-content:space-between",
        "gap:8px",
        "padding-bottom:8px",
        "margin-bottom:10px",
        "border-bottom:1px solid #2e3547"
      ].join(";");
      const tituloWrap = document.createElement("div");
      tituloWrap.style.cssText = "display:flex;align-items:center;gap:7px;";
      const dot = document.createElement("span");
      dot.style.cssText = [
        "width:9px",
        "height:9px",
        "border-radius:50%",
        "background:#38bdf8",
        "flex-shrink:0"
      ].join(";");
      const titulo = document.createElement("span");
      titulo.textContent = "Char - Assistente de viagem";
      titulo.style.cssText = "font-size:14px;font-weight:700;color:#ffffff;";
      const btnMin = document.createElement("button");
      btnMin.type = "button";
      btnMin.textContent = "−";
      btnMin.title = "Minimizar ou expandir painel";
      btnMin.style.cssText = [
        "background:#252b3a",
        "color:#ffffff",
        "border:1px solid #414a61",
        "border-radius:6px",
        "padding:2px 8px",
        "font-size:12px",
        "font-weight:700",
        "cursor:pointer"
      ].join(";");
      const btnFechar = document.createElement("button");
      btnFechar.type = "button";
      btnFechar.textContent = "×";
      btnFechar.title = "Fechar módulo";
      btnFechar.style.cssText = [
        "background:#3a1f24",
        "color:#fecdd3",
        "border:1px solid #7c3541",
        "border-radius:6px",
        "padding:2px 8px",
        "font-size:12px",
        "font-weight:700",
        "cursor:pointer"
      ].join(";");
      btnFechar.onclick = () => {
        if (instanciaAtiva && typeof instanciaAtiva.desmontar === "function") {
          instanciaAtiva.desmontar();
        } else {
          desmontar();
        }
        if (typeof onFecharCallback === "function") {
          onFecharCallback();
        }
      };
      const dirControles = document.createElement("div");
      dirControles.style.cssText = "display:flex;align-items:center;gap:5px;flex-shrink:0;";
      dirControles.appendChild(btnMin);
      dirControles.appendChild(btnFechar);
      tituloWrap.appendChild(dot);
      tituloWrap.appendChild(titulo);
      cabecalho.appendChild(tituloWrap);
      cabecalho.appendChild(dirControles);
      const corpo = document.createElement("div");
      let minimizado = false;
      btnMin.onclick = () => {
        minimizado = !minimizado;
        corpo.style.display = minimizado ? "none" : "block";
        btnMin.textContent = minimizado ? "+" : "−";
      };
      const lblCidade = document.createElement("div");
      lblCidade.textContent = "Escolha a cidade para onde quer viajar:";
      lblCidade.style.cssText = "font-size:11px;font-weight:600;color:#f3f4f6;margin-bottom:6px;";
      const selectCidade = document.createElement("select");
      selectCidade.style.cssText = [
        "width:100%",
        "padding:6px 8px",
        "background:#232733",
        "background-color:#232733",
        "color:#ffffff",
        "border:1px solid #4a536b",
        "border-radius:7px",
        "font-size:11px",
        "box-sizing:border-box"
      ].join(";");
      function popularSelectCidades(listaCidades) {
        const valorAnterior = selectCidade.value;
        selectCidade.innerHTML = "";
        const optTopo = document.createElement("option");
        optTopo.value = "";
        optTopo.textContent = "Selecione a cidade";
        optTopo.style.backgroundColor = "#232733";
        optTopo.style.color = "#ffffff";
        selectCidade.appendChild(optTopo);
        listaCidades.forEach((cidade) => {
          const opt = document.createElement("option");
          opt.value = cidade;
          opt.textContent = cidade;
          opt.style.backgroundColor = "#232733";
          opt.style.color = "#ffffff";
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
      const temSelectCidadeNaPaginaAtual = Array.from(document.querySelectorAll("select")).some(
        (sel) => /city|cidade|dest|travel/i.test(`${sel.id || ""} ${sel.name || ""}`) || sel.options.length >= 15
      );
      if (!temSelectCidadeNaPaginaAtual) {
        buscarPaginaBackground(obterUrlBaseViagem()).then((html) => {
          const doc = parseHTML2(html);
          const cidadesBg = extrairCidadesDaPagina(doc);
          if (cidadesBg.length > 0) {
            cidadesDisponiveis = cidadesBg;
            popularSelectCidades(cidadesDisponiveis);
          }
        }).catch(() => {
        });
      }
      const espaco = document.createElement("div");
      espaco.style.cssText = "height:12px;";
      const lblForma = document.createElement("div");
      lblForma.textContent = "Escolha a forma da viagem:";
      lblForma.style.cssText = "font-size:11px;font-weight:600;color:#f3f4f6;margin-bottom:6px;";
      const selectForma = document.createElement("select");
      selectForma.style.cssText = [
        "width:100%",
        "padding:6px 8px",
        "background:#232733",
        "background-color:#232733",
        "color:#ffffff",
        "border:1px solid #4a536b",
        "border-radius:7px",
        "font-size:11px",
        "margin-bottom:10px",
        "box-sizing:border-box"
      ].join(";");
      const opcoesForma = [
        { value: "", label: "— Selecione a forma de viagem —" },
        { value: "jato_vip", label: "Alugar Jato VIP" },
        { value: "voo_padrao", label: "Marcar voo padrão" },
        { value: "outros_veiculos", label: "Outros veículos" }
      ];
      opcoesForma.forEach((item) => {
        const opt = document.createElement("option");
        opt.value = item.value;
        opt.textContent = item.label;
        opt.style.backgroundColor = "#232733";
        opt.style.color = "#ffffff";
        selectForma.appendChild(opt);
      });
      const boxOpcoesDinamicas = document.createElement("div");
      boxOpcoesDinamicas.style.cssText = [
        "display:none",
        "background:#1e2330",
        "border:1px solid #2f364a",
        "border-radius:9px",
        "padding:9px 10px",
        "margin-bottom:10px"
      ].join(";");
      const statusBox = document.createElement("div");
      statusBox.textContent = `Cidade atual detectada: ${cidadeAtual}`;
      statusBox.style.cssText = [
        "background:#232836",
        "border:1px solid #394157",
        "border-left:3px solid #38bdf8",
        "border-radius:7px",
        "padding:6px 9px",
        "font-size:11px",
        "font-weight:600",
        "color:#ffffff"
      ].join(";");
      const rodapeAssinatura = document.createElement("div");
      rodapeAssinatura.textContent = "Criado por Arcilio";
      rodapeAssinatura.style.cssText = [
        "margin-top:8px",
        "text-align:center",
        "font-size:10px",
        "font-weight:600",
        "color:#9ca3af",
        "letter-spacing:0.3px"
      ].join(";");
      function criarBotaoViajar(textoBotao = "Viajar") {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.textContent = textoBotao;
        btn.style.cssText = [
          "width:100%",
          "margin-top:10px",
          "padding:7px 10px",
          "cursor:pointer",
          "background:#2563eb",
          "color:#ffffff",
          "border:1px solid #3b82f6",
          "border-radius:7px",
          "font-size:12px",
          "font-weight:700"
        ].join(";");
        return btn;
      }
      let atualizarHorariosVooAtivo = null;
      function renderizarConteudoForma(forma) {
        boxOpcoesDinamicas.innerHTML = "";
        atualizarHorariosVooAtivo = null;
        if (!forma) {
          boxOpcoesDinamicas.style.display = "none";
          return;
        }
        boxOpcoesDinamicas.style.display = "block";
        if (forma === "jato_vip") {
          const tituloJato = document.createElement("div");
          tituloJato.style.cssText = "font-size:11px;font-weight:700;color:#7dd3fc;margin-bottom:8px;";
          const spanTituloJato = document.createElement("span");
          spanTituloJato.textContent = "Opções do Jato VIP: ";
          const spanAvisoDuasOpcoes = document.createElement("span");
          spanAvisoDuasOpcoes.textContent = "(Escolher somente duas opções)";
          spanAvisoDuasOpcoes.style.cssText = "color:#f87171;font-weight:700;";
          tituloJato.appendChild(spanTituloJato);
          tituloJato.appendChild(spanAvisoDuasOpcoes);
          boxOpcoesDinamicas.appendChild(tituloJato);
          const opcoesJato = [
            {
              text: `Trazer junto os membros da banda que estiverem em ${cidadeAtual}`,
              signature: "banda"
            },
            {
              text: `Trazer junto as crianças que estiverem em ${cidadeAtual} e seguindo os passageiros deste voo`,
              signature: "criancas"
            },
            {
              text: "Convidar groupies/passar tempo conversando com fãs",
              signature: "groupies"
            },
            {
              text: "Dormir um pouco durante o voo",
              signature: "dormir"
            },
            {
              text: "Fraternizar com o(a) comissário(a) de bordo",
              signature: "comissario"
            },
            {
              text: "Aproveitar um filminho bacana",
              signature: "filminho"
            }
          ];
          const itensCheckbox = [];
          opcoesJato.forEach((opcaoObj, idx) => {
            const label = document.createElement("label");
            label.style.cssText = [
              "display:flex",
              "align-items:flex-start",
              "gap:7px",
              "margin-bottom:6px",
              "font-size:11px",
              "line-height:1.35",
              "color:#f3f4f6",
              "cursor:pointer"
            ].join(";");
            const chk = document.createElement("input");
            chk.type = "checkbox";
            chk.dataset.opcaoIndex = String(idx);
            chk.style.cssText = "margin-top:2px;flex-shrink:0;cursor:pointer;";
            const span = document.createElement("span");
            span.textContent = opcaoObj.text;
            label.appendChild(chk);
            label.appendChild(span);
            boxOpcoesDinamicas.appendChild(label);
            itensCheckbox.push({
              chk,
              index: idx,
              text: opcaoObj.text,
              signature: opcaoObj.signature
            });
          });
          const btnViajar = criarBotaoViajar("Viajar");
          btnViajar.onclick = async () => {
            if (viagemRodando) return;
            const cidadeDestino = selectCidade.value;
            if (!cidadeDestino) {
              statusBox.textContent = "Selecione a cidade de destino.";
              return;
            }
            const opcoesSelecionadas = itensCheckbox.filter((item) => item.chk.checked).map((item) => ({
              index: item.index,
              text: item.text,
              signature: item.signature
            }));
            viagemRodando = true;
            btnViajar.disabled = true;
            btnViajar.textContent = "Fretando em plano de fundo...";
            statusBox.textContent = `Abrindo Cidade para ${cidadeDestino}...`;
            try {
              const urlCidade = encontrarLinkCidadeMenu(document);
              let htmlCidade = await buscarPaginaBackground(urlCidade);
              let docCidade = parseHTML2(htmlCidade);
              const selectCidadeDireito = encontrarSelectCidadeDireito(docCidade) || encontrarSelectCidadeDireito(document);
              if (selectCidadeDireito && preencherSelectDestinoPorNome(selectCidadeDireito, cidadeDestino)) {
                const formCidade = selectCidadeDireito.closest("form") || docCidade.querySelector("form");
                if (formCidade) {
                  const pbCidade = await dispararPostbackSelectSeNecessario(urlCidade, docCidade, formCidade, selectCidadeDireito);
                  if (pbCidade.html) {
                    htmlCidade = pbCidade.html;
                    docCidade = pbCidade.doc;
                  } else {
                    const bodyCidade = coletarDadosFormulario(docCidade, formCidade);
                    bodyCidade.set(selectCidadeDireito.getAttribute("name") || selectCidadeDireito.id, selectCidadeDireito.value);
                    const triggerCidade = formCidade.querySelector('input[type="submit"], button[type="submit"]') || encontrarBotaoPorTextoOuPadrao(
                      docCidade,
                      ["ir", "go", "selecionar", "select", "viajar", "travel"],
                      ["btnGo", "btnSelect", "btnTravel"]
                    );
                    if (triggerCidade && triggerCidade.getAttribute("name")) {
                      bodyCidade.set(triggerCidade.getAttribute("name"), triggerCidade.getAttribute("value") || "Go");
                    }
                    await sleep2(DELAY_COMPANHIA_MS);
                    htmlCidade = await enviarFormularioBackground(urlCidade, bodyCidade);
                    docCidade = parseHTML2(htmlCidade);
                  }
                }
              }
              statusBox.textContent = `Indo para Alugar Jato VIP (${cidadeDestino})...`;
              const urlJato = encontrarLinkJatoVip(docCidade) || encontrarLinkJatoVip(document);
              if (!urlJato) {
                throw new Error('Link "Alugar Jato VIP" não encontrado no menu.');
              }
              await sleep2(DELAY_COMPANHIA_MS);
              const htmlJato = await buscarPaginaBackground(urlJato);
              const docJato = parseHTML2(htmlJato);
              const formJato = docJato.querySelector("form");
              if (!formJato) {
                throw new Error('Formulário "Fretar Jato privado" não encontrado.');
              }
              aplicarOpcoesJatoVipNoDocumento(docJato, formJato, opcoesSelecionadas);
              const btnFretar = encontrarBotaoPorTextoOuPadrao(
                docJato,
                ["fretar jato privado", "fretar jato vip", "fretar", "charter", "private jet", "jato"],
                ["btnCharter", "btnJet", "btnPrivateJet"]
              );
              const bodyJato = coletarDadosFormulario(docJato, formJato);
              if (btnFretar && btnFretar.getAttribute("name")) {
                bodyJato.set(btnFretar.getAttribute("name"), btnFretar.getAttribute("value") || "Fretar Jato privado");
              }
              await sleep2(DELAY_COMPANHIA_MS);
              await enviarFormularioBackground(urlJato, bodyJato);
              statusBox.textContent = `Jato VIP fretado para ${cidadeDestino}.`;
              alert("Fretou com sucesso um Jato VIP");
            } catch (err) {
              statusBox.textContent = `Erro ao fretar Jato VIP: ${err.message}`;
            } finally {
              viagemRodando = false;
              btnViajar.disabled = false;
              btnViajar.textContent = "Viajar";
            }
          };
          boxOpcoesDinamicas.appendChild(btnViajar);
          return;
        }
        if (forma === "voo_padrao") {
          let popularSelectDatas = function(listaDatas) {
            const valorAnterior = selectData.value;
            selectData.innerHTML = "";
            listaDatas.forEach((d) => {
              const opt = document.createElement("option");
              opt.value = d.value;
              opt.textContent = d.label;
              opt.style.backgroundColor = "#232733";
              opt.style.color = "#ffffff";
              selectData.appendChild(opt);
            });
            if (valorAnterior && listaDatas.some((item) => item.value === valorAnterior)) {
              selectData.value = valorAnterior;
            }
          }, popularSelectHorarios = function(listaHorarios) {
            const valorAnterior = selectHora.value;
            selectHora.innerHTML = "";
            listaHorarios.forEach((hora) => {
              const opt = document.createElement("option");
              opt.value = hora;
              opt.textContent = hora;
              opt.style.backgroundColor = "#232733";
              opt.style.color = "#ffffff";
              selectHora.appendChild(opt);
            });
            if (valorAnterior && listaHorarios.includes(valorAnterior)) {
              selectHora.value = valorAnterior;
            }
          };
          const tituloVoo = document.createElement("div");
          tituloVoo.textContent = `Marcar voo padrão (Origem: ${cidadeAtual}):`;
          tituloVoo.style.cssText = "font-size:11px;font-weight:700;color:#c4b5fd;margin-bottom:8px;";
          boxOpcoesDinamicas.appendChild(tituloVoo);
          const lblData = document.createElement("div");
          lblData.textContent = "Data:";
          lblData.style.cssText = "font-size:11px;font-weight:600;color:#f3f4f6;margin-bottom:4px;";
          const selectData = document.createElement("select");
          selectData.style.cssText = [
            "width:100%",
            "padding:5px 7px",
            "background:#232733",
            "background-color:#232733",
            "color:#ffffff",
            "border:1px solid #4a536b",
            "border-radius:7px",
            "font-size:11px",
            "margin-bottom:8px",
            "box-sizing:border-box"
          ].join(";");
          const lblHora = document.createElement("div");
          lblHora.textContent = "Horário:";
          lblHora.style.cssText = "font-size:11px;font-weight:600;color:#f3f4f6;margin-bottom:4px;";
          const selectHora = document.createElement("select");
          selectHora.style.cssText = [
            "width:100%",
            "padding:5px 7px",
            "background:#232733",
            "background-color:#232733",
            "color:#ffffff",
            "border:1px solid #4a536b",
            "border-radius:7px",
            "font-size:11px",
            "box-sizing:border-box"
          ].join(";");
          const datasNaTelaAtual = extrairDatasDaTelaVoo(document);
          const horariosNaTelaAtual = extrairHorariosDaTelaVoo(document);
          popularSelectDatas(datasNaTelaAtual.length > 0 ? datasNaTelaAtual : datasPadrao);
          popularSelectHorarios(horariosNaTelaAtual.length > 0 ? horariosNaTelaAtual : HORARIOS_VOO_PADRAO);
          async function lerHorariosAtualizados() {
            if (viagemRodando) return;
            const cidadeDestinoAtual = selectCidade.value;
            const dataAtualEscolhida = selectData.value;
            statusBox.textContent = cidadeDestinoAtual ? `Lendo horários de voo para ${cidadeDestinoAtual}...` : "Lendo horários disponíveis do voo padrão...";
            try {
              const sync = await sincronizarDadosVooEmBackground(
                document,
                cidadeDestinoAtual,
                dataAtualEscolhida,
                cidadeAtual
              );
              if (sync.datas.length > 0) {
                popularSelectDatas(sync.datas);
              }
              if (sync.horarios.length > 0) {
                popularSelectHorarios(sync.horarios);
                statusBox.textContent = `Horários atualizados (${sync.horarios.join(", ")}).`;
              } else {
                popularSelectHorarios(HORARIOS_VOO_PADRAO);
                statusBox.textContent = `Cidade atual detectada: ${cidadeAtual}`;
              }
            } catch (_) {
              popularSelectHorarios(HORARIOS_VOO_PADRAO);
              statusBox.textContent = `Cidade atual detectada: ${cidadeAtual}`;
            }
          }
          atualizarHorariosVooAtivo = lerHorariosAtualizados;
          selectData.onchange = () => {
            lerHorariosAtualizados();
          };
          lerHorariosAtualizados();
          const btnViajar = criarBotaoViajar("Viajar");
          btnViajar.onclick = async () => {
            if (viagemRodando) return;
            const cidadeDestino = selectCidade.value;
            if (!cidadeDestino) {
              statusBox.textContent = "Selecione a cidade de destino.";
              return;
            }
            const dataEscolhida = selectData.value;
            const horaEscolhida = selectHora.value;
            viagemRodando = true;
            btnViajar.disabled = true;
            btnViajar.textContent = "Comprando passagem...";
            statusBox.textContent = `Abrindo Cidade (${cidadeDestino}) em plano de fundo...`;
            try {
              const urlCidade = encontrarLinkCidadeMenu(document);
              let htmlCidade = await buscarPaginaBackground(urlCidade);
              let docCidade = parseHTML2(htmlCidade);
              const selectCidadeSidebar = encontrarSelectCidadeDireito(docCidade);
              if (selectCidadeSidebar && preencherSelectDestinoPorNome(selectCidadeSidebar, cidadeDestino)) {
                const formCidade = selectCidadeSidebar.closest("form") || docCidade.querySelector("form");
                if (formCidade) {
                  const pbCidade = await dispararPostbackSelectSeNecessario(urlCidade, docCidade, formCidade, selectCidadeSidebar);
                  if (pbCidade.html) {
                    htmlCidade = pbCidade.html;
                    docCidade = pbCidade.doc;
                  } else {
                    const bodyCidade = coletarDadosFormulario(docCidade, formCidade);
                    bodyCidade.set(selectCidadeSidebar.getAttribute("name") || selectCidadeSidebar.id, selectCidadeSidebar.value);
                    const triggerCidade = formCidade.querySelector('input[type="submit"], button[type="submit"]') || encontrarBotaoPorTextoOuPadrao(
                      docCidade,
                      ["ir", "go", "selecionar", "select", "viajar", "travel"],
                      ["btnGo", "btnSelect", "btnTravel"]
                    );
                    if (triggerCidade && triggerCidade.getAttribute("name")) {
                      bodyCidade.set(triggerCidade.getAttribute("name"), triggerCidade.getAttribute("value") || "Go");
                    }
                    await sleep2(DELAY_COMPANHIA_MS);
                    htmlCidade = await enviarFormularioBackground(urlCidade, bodyCidade);
                    docCidade = parseHTML2(htmlCidade);
                  }
                }
              }
              statusBox.textContent = `Indo para Marcar voo padrão (${cidadeDestino})...`;
              const urlVooPadrao = encontrarLinkVooPadrao(docCidade) || encontrarLinkVooPadrao(document);
              if (!urlVooPadrao) {
                throw new Error('Link de "Marcar voo padrão" não encontrado.');
              }
              await sleep2(DELAY_COMPANHIA_MS);
              let htmlVoo = await buscarPaginaBackground(urlVooPadrao);
              let docVoo = parseHTML2(htmlVoo);
              let formVoo = docVoo.querySelector("form");
              if (!formVoo) {
                throw new Error('Formulário "Marcar voo" não encontrado.');
              }
              let camposVoo = obterCamposFormularioVoo(docVoo, cidadeAtual);
              const cidadePartidaEfetiva = camposVoo.cidadeAtual;
              if (camposVoo.selectCidadePartida && cidadePartidaEfetiva && !/cidade atual/i.test(cidadePartidaEfetiva)) {
                preencherSelectDestinoPorNome(camposVoo.selectCidadePartida, cidadePartidaEfetiva);
                const pbCid = await dispararPostbackSelectSeNecessario(urlVooPadrao, docVoo, formVoo, camposVoo.selectCidadePartida);
                if (pbCid.html) {
                  htmlVoo = pbCid.html;
                  docVoo = pbCid.doc;
                  formVoo = docVoo.querySelector("form") || formVoo;
                  camposVoo = obterCamposFormularioVoo(docVoo, cidadePartidaEfetiva);
                }
              }
              if (camposVoo.selectDataPartida) {
                const okData = selecionarPorVariacoes(camposVoo.selectDataPartida, gerarVariacoesData(dataEscolhida));
                if (!okData) {
                  throw new Error(`Data (${dataEscolhida}) não encontrada na 2ª caixa de partida.`);
                }
                const pbData = await dispararPostbackSelectSeNecessario(urlVooPadrao, docVoo, formVoo, camposVoo.selectDataPartida);
                if (pbData.html) {
                  htmlVoo = pbData.html;
                  docVoo = pbData.doc;
                  formVoo = docVoo.querySelector("form") || formVoo;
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
                  throw new Error(`Hora (${horaEscolhida}) não encontrada na 3ª caixa de partida.`);
                }
                const pbHora = await dispararPostbackSelectSeNecessario(urlVooPadrao, docVoo, formVoo, camposVoo.selectHoraPartida);
                if (pbHora.html) {
                  htmlVoo = pbHora.html;
                  docVoo = pbHora.doc;
                  formVoo = docVoo.querySelector("form") || formVoo;
                  camposVoo = obterCamposFormularioVoo(docVoo, cidadePartidaEfetiva);
                  selecionarPorVariacoes(camposVoo.selectHoraPartida, gerarVariacoesHora(horaEscolhida));
                }
              }
              if (camposVoo.selectDestino) {
                preencherSelectDestinoPorNome(camposVoo.selectDestino, cidadeDestino);
              }
              const btnVerPassagem = encontrarBotaoPorTextoOuPadrao(
                docVoo,
                ["ver passagem", "ver passagens", "buscar", "search", "find", "flight", "voo"],
                ["btnSearch", "btnFind", "btnFlight", "btnShow"]
              );
              if (!btnVerPassagem) {
                throw new Error('Botão "Ver passagem" não encontrado.');
              }
              statusBox.textContent = `Buscando passagem para ${cidadeDestino}...`;
              const bodyVer = coletarDadosFormulario(docVoo, formVoo);
              const nomeVer = btnVerPassagem.getAttribute("name");
              if (nomeVer) {
                bodyVer.set(nomeVer, btnVerPassagem.getAttribute("value") || "Ver passagem");
              }
              await sleep2(DELAY_COMPANHIA_MS);
              const htmlPassagens = await enviarFormularioBackground(urlVooPadrao, bodyVer);
              const docPassagens = parseHTML2(htmlPassagens);
              const formComprar = docPassagens.querySelector("form") || formVoo;
              const btnComprar = encontrarBotaoPorTextoOuPadrao(
                docPassagens,
                ["comprar passagem", "comprar", "buy", "purchase", "book"],
                ["btnBuy", "btnPurchase", "btnBook"]
              );
              if (!btnComprar) {
                throw new Error('Botão "Comprar passagem" não encontrado na janela de passagens.');
              }
              statusBox.textContent = `Comprando passagem para ${cidadeDestino}...`;
              const bodyComprar = coletarDadosFormulario(docPassagens, formComprar);
              const nomeComprar = btnComprar.getAttribute("name");
              if (nomeComprar) {
                bodyComprar.set(nomeComprar, btnComprar.getAttribute("value") || "Comprar passagem");
              }
              await sleep2(DELAY_COMPANHIA_MS);
              await enviarFormularioBackground(urlVooPadrao, bodyComprar);
              statusBox.textContent = `Passagem comprada para ${cidadeDestino} (${dataEscolhida} ${horaEscolhida}).`;
              alert("Comprou com sucesso uma passagem de voo padrão");
            } catch (err) {
              statusBox.textContent = `Erro no voo padrão: ${err.message}`;
            } finally {
              viagemRodando = false;
              btnViajar.disabled = false;
              btnViajar.textContent = "Viajar";
            }
          };
          boxOpcoesDinamicas.appendChild(lblData);
          boxOpcoesDinamicas.appendChild(selectData);
          boxOpcoesDinamicas.appendChild(lblHora);
          boxOpcoesDinamicas.appendChild(selectHora);
          boxOpcoesDinamicas.appendChild(btnViajar);
          return;
        }
        if (forma === "outros_veiculos") {
          const infoVeiculo = document.createElement("div");
          infoVeiculo.textContent = "Modo: Outros veículos (Pé na estrada!).";
          infoVeiculo.style.cssText = "font-size:11px;font-weight:700;color:#34d399;margin-bottom:4px;";
          const btnViajar = criarBotaoViajar("Viajar");
          btnViajar.onclick = async () => {
            if (viagemRodando) return;
            const cidadeDestino = selectCidade.value;
            if (!cidadeDestino) {
              statusBox.textContent = "Selecione a cidade de destino.";
              return;
            }
            viagemRodando = true;
            btnViajar.disabled = true;
            btnViajar.textContent = "Pegando a estrada...";
            statusBox.textContent = `Abrindo Cidade para ${cidadeDestino}...`;
            try {
              const urlCidade = encontrarLinkCidadeMenu(document);
              let htmlCidade = await buscarPaginaBackground(urlCidade);
              let docCidade = parseHTML2(htmlCidade);
              const selectCidadeDireito = encontrarSelectCidadeDireito(docCidade) || encontrarSelectCidadeDireito(document);
              if (selectCidadeDireito && preencherSelectDestinoPorNome(selectCidadeDireito, cidadeDestino)) {
                const formCidade = selectCidadeDireito.closest("form") || docCidade.querySelector("form");
                if (formCidade) {
                  const pbCidade = await dispararPostbackSelectSeNecessario(urlCidade, docCidade, formCidade, selectCidadeDireito);
                  if (pbCidade.html) {
                    htmlCidade = pbCidade.html;
                    docCidade = pbCidade.doc;
                  } else {
                    const bodyCidade = coletarDadosFormulario(docCidade, formCidade);
                    bodyCidade.set(selectCidadeDireito.getAttribute("name") || selectCidadeDireito.id, selectCidadeDireito.value);
                    const triggerCidade = formCidade.querySelector('input[type="submit"], button[type="submit"]') || encontrarBotaoPorTextoOuPadrao(
                      docCidade,
                      ["ir", "go", "selecionar", "select", "viajar", "travel"],
                      ["btnGo", "btnSelect", "btnTravel"]
                    );
                    if (triggerCidade && triggerCidade.getAttribute("name")) {
                      bodyCidade.set(triggerCidade.getAttribute("name"), triggerCidade.getAttribute("value") || "Go");
                    }
                    await sleep2(DELAY_COMPANHIA_MS);
                    htmlCidade = await enviarFormularioBackground(urlCidade, bodyCidade);
                    docCidade = parseHTML2(htmlCidade);
                  }
                }
              }
              statusBox.textContent = `Indo para Outros veículos (${cidadeDestino})...`;
              const urlOutrosVeiculos = encontrarLinkOutrosVeiculos(docCidade) || encontrarLinkOutrosVeiculos(document);
              if (!urlOutrosVeiculos) {
                throw new Error('Link "Outros veículos" não encontrado no menu.');
              }
              await sleep2(DELAY_COMPANHIA_MS);
              const htmlVeiculo = await buscarPaginaBackground(urlOutrosVeiculos);
              const docVeiculo = parseHTML2(htmlVeiculo);
              const formVeiculo = docVeiculo.querySelector("form");
              if (!formVeiculo) {
                throw new Error("Formulário do veículo não encontrado.");
              }
              const btnEstrada = encontrarBotaoPorTextoOuPadrao(
                docVeiculo,
                ["pé na estrada!", "pé na estrada", "pe na estrada", "road", "drive", "travel"],
                ["btnRoad", "btnTravel", "btnDrive"]
              );
              if (!btnEstrada) {
                throw new Error('Botão "Pé na estrada!" não encontrado.');
              }
              const bodyVeiculo = coletarDadosFormulario(docVeiculo, formVeiculo);
              if (btnEstrada.getAttribute("name")) {
                bodyVeiculo.set(btnEstrada.getAttribute("name"), btnEstrada.getAttribute("value") || "Pé na estrada!");
              }
              await sleep2(DELAY_COMPANHIA_MS);
              await enviarFormularioBackground(urlOutrosVeiculos, bodyVeiculo);
              statusBox.textContent = `Viagem para ${cidadeDestino} iniciada (Pé na estrada!).`;
              alert("A viagem será realizada com o veículo selecionado.");
            } catch (err) {
              statusBox.textContent = `Erro em Outros veículos: ${err.message}`;
            } finally {
              viagemRodando = false;
              btnViajar.disabled = false;
              btnViajar.textContent = "Viajar";
            }
          };
          boxOpcoesDinamicas.appendChild(infoVeiculo);
          boxOpcoesDinamicas.appendChild(btnViajar);
        }
      }
      selectCidade.onchange = () => {
        if (selectForma.value === "voo_padrao" && typeof atualizarHorariosVooAtivo === "function") {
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
      const painel = document.getElementById("char-assistente-viagem-painel");
      if (painel && painel.parentNode) {
        painel.parentNode.removeChild(painel);
      }
      instanciaAtiva = null;
    }
    function montar(opcoes = {}) {
      desmontar();
      onFecharCallback = typeof opcoes.onFechar === "function" ? opcoes.onFechar : null;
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
      id: "char-assistente-viagem",
      nome: "Char - Assistente de viagem",
      descricao: "Automatiza o deslocamento entre cidades em segundo plano via Jato VIP, voo padrão ou outros veículos.",
      corDestaque: "#38bdf8",
      montar,
      desmontar
    };
  }

  // src/modules/char-coletor-autografos.js
  function criarModuloCharColetorAutografos() {
    "use strict";
    const DEFAULT_MINUTE_DELAY = 5;
    const FETCH_DELAY_MIN_MS = 1350;
    const FETCH_DELAY_MAX_MS = 1600;
    const KEY_BLOCKED_CHARS = "chars-block-itens";
    const KEY_SESSION_RESUMO_AUTOGRAFOS = "pm_autografos_resumo_sessao_v1";
    const KEY_CONQUISTAS_CELEBRADAS_PREFIX = "pm_autografos_conquistas_v1:";
    const MARCOS_CONQUISTA_AUTOGRAFOS = [
      {
        meta: 1,
        titulo: "Coletei meu primeiro autógrafo",
        corTopo: "#c8955c",
        corBase: "#8c5828",
        corBorda: "#d97706"
      },
      {
        meta: 100,
        titulo: "Coletei 100 autógrafos",
        corTopo: "#c4c7ce",
        corBase: "#6b7280",
        corBorda: "#9ca3af"
      },
      {
        meta: 500,
        titulo: "Coletei 500 autógrafos",
        corTopo: "#f5e185",
        corBase: "#b58927",
        corBorda: "#eab308"
      },
      {
        meta: 1e3,
        titulo: "Coletei 1000 autógrafos",
        corTopo: "#63c963",
        corBase: "#2d8a2d",
        corBorda: "#22c55e"
      },
      {
        meta: 2e3,
        titulo: "Coletei 2000 autógrafos",
        corTopo: "#4b5563",
        corBase: "#111827",
        corBorda: "#94a3b8"
      }
    ];
    let instanciaAtiva = null;
    let onFecharCallback = null;
    let continuaColeta = false;
    let autografosColetadosSessao = 0;
    let autografosTotaisPersonagem = null;
    let totalLivrosDetectados = 0;
    let bookIndex = 0;
    let lastCycleIds = [];
    let firstBookId = 0;
    let firstBookTimestamp = null;
    let ultimoFetchFimMs = 0;
    let filaFetchPromise = Promise.resolve();
    const registroLivros = /* @__PURE__ */ new Map();
    function sleep2(ms) {
      return new Promise((resolve) => setTimeout(resolve, ms));
    }
    function randomDelay(minMs, maxMs) {
      return Math.floor(Math.random() * (maxMs - minMs + 1)) + minMs;
    }
    function limparTexto2(el) {
      if (!el) return "";
      if (typeof el === "string") return el.replace(/\s+/g, " ").trim();
      const raw = typeof el.textContent === "string" ? el.textContent : typeof el.innerText === "string" ? el.innerText : "";
      return raw.replace(/\s+/g, " ").trim();
    }
    function parseHTML2(html) {
      return new DOMParser().parseFromString(html || "", "text/html");
    }
    function formatarHora(ms) {
      if (!ms) return "—";
      return new Date(ms).toLocaleTimeString("pt-BR", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
      });
    }
    function coletarDadosFormulario(doc, form) {
      const body = new URLSearchParams();
      if (!form) return body;
      const campos = form.querySelectorAll("input, select, textarea");
      campos.forEach((el) => {
        const nome = el.getAttribute("name");
        if (!nome) return;
        const tipo = String(el.getAttribute("type") || "").toLowerCase();
        if ((tipo === "checkbox" || tipo === "radio") && !el.checked) return;
        if (tipo === "submit" || tipo === "button" || tipo === "image") return;
        body.set(nome, el.value || "");
      });
      const camposOcultos = [
        "__VIEWSTATE",
        "__VIEWSTATEGENERATOR",
        "__EVENTVALIDATION",
        "__PREVIOUSPAGE",
        "__EVENTTARGET",
        "__EVENTARGUMENT"
      ];
      camposOcultos.forEach((nome) => {
        const el = doc.querySelector(`input[name="${nome}"]`);
        if (el) {
          body.set(nome, el.value || "");
        }
      });
      return body;
    }
    function resolverActionUrl(form, fallbackUrl) {
      const action = form ? form.getAttribute("action") : "";
      if (!action) return fallbackUrl;
      try {
        return new URL(action, fallbackUrl).href;
      } catch (_) {
        return fallbackUrl;
      }
    }
    function verificarSessaoAtiva(res, html) {
      const finalUrl = String(res && res.url || "");
      const isLogin = /\/Default\.aspx(?:$|[?#])/i.test(finalUrl) || typeof html === "string" && /id=["'][^"']*btnLogin["']|name=["'][^"']*btnLogin["']/i.test(html);
      if (isLogin) {
        const err = new Error("Sessão do Popmundo expirada. Faça login novamente.");
        err.sessaoExpirada = true;
        throw err;
      }
    }
    function executarNaFilaFetch(tarefaFn) {
      const proxima = filaFetchPromise.then(tarefaFn, tarefaFn);
      filaFetchPromise = proxima.catch(() => {
      });
      return proxima;
    }
    function fetchPopmundo(url, opcoes = {}) {
      const exigirColetaAtiva = opcoes.exigirColetaAtiva !== false;
      return executarNaFilaFetch(async () => {
        if (exigirColetaAtiva && !continuaColeta) {
          throw new Error("Coleta interrompida.");
        }
        if (ultimoFetchFimMs > 0) {
          const intervaloAlvo = randomDelay(FETCH_DELAY_MIN_MS, FETCH_DELAY_MAX_MS);
          const decorrido = Date.now() - ultimoFetchFimMs;
          const restante = intervaloAlvo - decorrido;
          if (restante > 0) {
            await sleep2(restante);
          }
        }
        if (exigirColetaAtiva && !continuaColeta) {
          throw new Error("Coleta interrompida.");
        }
        const fetchInit = {
          method: opcoes.method || "GET",
          credentials: "include"
        };
        if (opcoes.json !== void 0) {
          fetchInit.headers = {
            "Content-Type": "application/json; charset=utf-8",
            "Accept": "application/json, text/javascript, */*; q=0.01"
          };
          fetchInit.body = JSON.stringify(opcoes.json);
        } else if (opcoes.body !== void 0) {
          fetchInit.headers = {
            "Content-Type": "application/x-www-form-urlencoded"
          };
          fetchInit.body = opcoes.body instanceof URLSearchParams ? opcoes.body.toString() : String(opcoes.body);
        }
        let resp;
        try {
          resp = await fetch(url, fetchInit);
          const html = await resp.text();
          ultimoFetchFimMs = Date.now();
          if (!resp.ok) {
            throw new Error(`Erro HTTP ${resp.status} ao acessar ${url}`);
          }
          verificarSessaoAtiva(resp, html);
          return {
            url: resp.url || url,
            html,
            jsonText: opcoes.json !== void 0 ? html : null,
            doc: opcoes.json !== void 0 ? null : parseHTML2(html)
          };
        } catch (err) {
          ultimoFetchFimMs = Date.now();
          throw err;
        }
      });
    }
    function obterEntradaLivro(bookId) {
      const idStr = String(bookId);
      if (!registroLivros.has(idStr)) {
        registroLivros.set(idStr, {
          id: idStr,
          primeiroUsoMs: null,
          primeiroUsoStr: "—",
          ultimoUsoMs: null,
          cooldownMin: null,
          disponivelEmMs: 0,
          totalUsos: 0
        });
      }
      return registroLivros.get(idStr);
    }
    function registrarUsoLivro(bookId, timestampMs) {
      const atual = obterEntradaLivro(bookId);
      if (!atual.primeiroUsoMs) {
        atual.primeiroUsoMs = timestampMs;
        atual.primeiroUsoStr = formatarHora(timestampMs);
      }
      const cdEfetivo = typeof atual.cooldownMin === "number" ? atual.cooldownMin : DEFAULT_MINUTE_DELAY;
      atual.ultimoUsoMs = timestampMs;
      atual.disponivelEmMs = timestampMs + cdEfetivo * 6e4;
      atual.totalUsos += 1;
      registroLivros.set(atual.id, atual);
      renderizarLogLivros();
    }
    function registrarBloqueioCooldownLivro(bookId, minutosReportados, agoraMs = Date.now()) {
      if (typeof minutosReportados !== "number" || isNaN(minutosReportados) || minutosReportados <= 0) return;
      const atual = obterEntradaLivro(bookId);
      if (typeof atual.cooldownMin !== "number" || minutosReportados > atual.cooldownMin) {
        atual.cooldownMin = minutosReportados;
      }
      atual.disponivelEmMs = agoraMs + minutosReportados * 6e4;
      registroLivros.set(atual.id, atual);
      renderizarLogLivros();
      return minutosReportados;
    }
    function livroEstaDisponivel(bookId, agoraMs = Date.now()) {
      const atual = registroLivros.get(String(bookId));
      if (!atual || !atual.disponivelEmMs) return true;
      return agoraMs >= atual.disponivelEmMs;
    }
    function obterMenorEsperaMs(bookIds, agoraMs = Date.now()) {
      let menorMs = null;
      for (const id of bookIds) {
        const atual = registroLivros.get(String(id));
        if (atual && atual.disponivelEmMs > agoraMs) {
          const diff = atual.disponivelEmMs - agoraMs;
          if (menorMs === null || diff < menorMs) {
            menorMs = diff;
          }
        }
      }
      return menorMs || 0;
    }
    function renderizarLogLivros() {
      const container = document.getElementById("char-autografos-log-livros");
      if (!container) return;
      if (registroLivros.size === 0) {
        container.textContent = "Nenhum livro utilizado ainda.";
        return;
      }
      const linhas = Array.from(registroLivros.values()).map((item) => {
        const cdTexto = typeof item.cooldownMin === "number" ? `${item.cooldownMin} min` : "descobrindo";
        return `Livro ID: ${item.id} | 1º uso: ${item.primeiroUsoStr} | CD: ${cdTexto} | Usos: ${item.totalUsos}`;
      });
      container.textContent = linhas.join("\n");
      container.scrollTop = container.scrollHeight;
    }
    function obterCharsBloqueados() {
      try {
        const lista = JSON.parse(localStorage.getItem(KEY_BLOCKED_CHARS) || "[]");
        return Array.isArray(lista) ? lista.map(String) : [];
      } catch (e) {
        return [];
      }
    }
    function adicionarCharBloqueado(charId) {
      const idStr = String(charId);
      const lista = obterCharsBloqueados();
      if (!lista.includes(idStr)) {
        lista.push(idStr);
        localStorage.setItem(KEY_BLOCKED_CHARS, JSON.stringify(lista));
        return true;
      }
      return false;
    }
    function bloquearPersonagemPorRelacionamento(person, motivo = "exige relacionamento para usar itens") {
      if (!person || !person.id) return;
      if (adicionarCharBloqueado(person.id)) {
        registrarLog(`ID ${person.id} (${person.name}) bloqueado (${motivo}).`);
      } else {
        registrarLog(`${person.name} já está na lista de bloqueados (${motivo}).`);
      }
    }
    function atualizarContadorUI() {
      const elColetados = document.getElementById("char-autografos-contador");
      const elLivros = document.getElementById("char-autografos-livros");
      const elTotais = document.getElementById("char-autografos-totais");
      if (elColetados) {
        elColetados.textContent = String(autografosColetadosSessao);
      }
      if (elLivros) {
        elLivros.textContent = totalLivrosDetectados > 0 ? String(totalLivrosDetectados) : "—";
      }
      if (elTotais) {
        elTotais.textContent = typeof autografosTotaisPersonagem === "number" && !isNaN(autografosTotaisPersonagem) ? String(autografosTotaisPersonagem) : "—";
      }
    }
    function atualizarStatusUI(texto, corBorda) {
      const statusBox = document.getElementById("char-autografos-status");
      if (!statusBox) return;
      statusBox.textContent = texto;
      if (corBorda) {
        statusBox.style.borderLeftColor = corBorda;
      }
    }
    function registrarLog(msg) {
      const logArea = document.getElementById("char-autografos-log");
      if (!logArea) return;
      const hora = (/* @__PURE__ */ new Date()).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
      logArea.value += `[${hora}] ${msg}
`;
      logArea.scrollTop = logArea.scrollHeight;
    }
    const PAGE_LOAD_TOKEN = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const REGEX_NOTIF_COLETOR_VERMELHA = /(?:este item foi usado muito recentemente|this item was used too recently)/i;
    const REGEX_NOTIF_COLETOR_VERDE = /(?:você pode assinar isso aqui pra mim,\s*por favor\??|could you sign this for me,\s*please\??|can you sign this for me,\s*please\??|essa foi de chamar a atenção!\s*você utilizou|that was quite an entrance!|você fez uma curta caminhada até|você pegou um táxi|você utilizou .* para ir até|para se encontrar com|to meet up with|you walked to|you took a .* to)/i;
    const SELETORES_CANDIDATOS_NOTIF_COLETOR = [
      "#ppm-notifications .notification",
      '#ppm-notifications [class*="notification"]',
      "#ppm-notifications div",
      "#ppm-notifications li",
      "#ppm-notifications p",
      "#notifications .notification",
      '#notifications [class*="notification"]',
      "#notifications div",
      "#notifications li",
      "#notifications p",
      ".notifications .notification",
      ".notifications li",
      ".notifications div",
      ".notifications p",
      "#ctl00_cphTopColumn_ctl00_divNotifications div",
      "#ctl00_cphTopColumn_ctl00_divNotifications p",
      "#ctl00_cphTopColumn_ctl00_pnlMessage",
      "#ctl00_cphTopColumn_pnlMessage",
      ".notification",
      ".notification-success",
      ".notification-info",
      ".notification-warning",
      ".notification-error",
      ".notificationSuccess",
      ".notificationError",
      ".notificationBox",
      'div[class*="notification"]',
      'div[class*="Notification"]'
    ].join(", ");
    const SELETORES_EXCLUSAO_NOTIF_COLETOR = [
      "#char-coletor-autografos-painel",
      "#popmundo-utils-janela-principal",
      "#char-coletor-autografos-conquistas-toasts",
      ".box",
      ".boxcontent",
      "#ppm-sidemenu",
      "#ppm-footer",
      "#checkedlist",
      "table"
    ].join(", ");
    function salvarResumoAutografosSessao(qtd) {
      try {
        sessionStorage.setItem(KEY_SESSION_RESUMO_AUTOGRAFOS, JSON.stringify({
          qtd: Math.max(0, parseInt(qtd, 10) || 0),
          sourcePageToken: PAGE_LOAD_TOKEN,
          expiresAt: Date.now() + 6e5
        }));
      } catch (_) {
      }
    }
    function lerResumoAutografosSessao() {
      try {
        const raw = sessionStorage.getItem(KEY_SESSION_RESUMO_AUTOGRAFOS);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (!parsed || !parsed.expiresAt || Date.now() > parsed.expiresAt) {
          sessionStorage.removeItem(KEY_SESSION_RESUMO_AUTOGRAFOS);
          return null;
        }
        return parsed;
      } catch (_) {
        return null;
      }
    }
    function limparResumoAutografosSessao() {
      try {
        sessionStorage.removeItem(KEY_SESSION_RESUMO_AUTOGRAFOS);
      } catch (_) {
      }
    }
    function ehNotificacaoColetor(texto) {
      return REGEX_NOTIF_COLETOR_VERMELHA.test(texto) || REGEX_NOTIF_COLETOR_VERDE.test(texto);
    }
    function ehElementoNotificacaoColetorValido(el) {
      if (!el || el.nodeType !== 1) return false;
      if (el.id === "pm-autografo-resumo-topo") return false;
      if (el.dataset && el.dataset.pmAutografoCompactado === "1") return false;
      if (el.matches("#ppm-notifications, #notifications, .notifications, #ctl00_cphTopColumn_ctl00_divNotifications, #ppm-content")) {
        return false;
      }
      if (el.closest(SELETORES_EXCLUSAO_NOTIF_COLETOR)) return false;
      const texto = limparTexto2(el);
      if (!texto || texto.length > 320) return false;
      return ehNotificacaoColetor(texto);
    }
    function coletarBarrasNotificacaoColetorDOM(rootDoc) {
      const doc = rootDoc || document;
      const raiz = doc.body || doc.documentElement;
      if (!raiz) return [];
      return Array.from(raiz.querySelectorAll(SELETORES_CANDIDATOS_NOTIF_COLETOR)).filter((el) => {
        if (!ehElementoNotificacaoColetorValido(el)) return false;
        const temFilhoMaisEspecifico = Array.from(el.querySelectorAll("div, p, li, span")).some(
          (child) => child !== el && ehNotificacaoColetor(limparTexto2(child))
        );
        return !temFilhoMaisEspecifico;
      });
    }
    function criarOuAtualizarBarraResumoTopoDOM(doc, textoResumo) {
      const existente = doc.getElementById("pm-autografo-resumo-topo");
      if (existente) {
        existente.textContent = textoResumo;
        existente.style.setProperty("display", "block", "important");
        return existente;
      }
      const barra = doc.createElement("div");
      barra.id = "pm-autografo-resumo-topo";
      barra.className = "notification notificationSuccess notification-success";
      barra.dataset.pmAutografoCompactado = "1";
      barra.textContent = textoResumo;
      barra.style.cssText = [
        "display:block",
        "width:100%",
        "box-sizing:border-box",
        "background:linear-gradient(to bottom, #6bbf36 0%, #489d19 100%)",
        "background-color:#56ab26",
        "border:1px solid #3f8a16",
        "border-radius:4px",
        "color:#ffffff",
        "text-align:center",
        "padding:6px 10px",
        "margin:0 0 6px 0",
        "font-size:12px",
        "line-height:1.4",
        "font-family:Arial, Helvetica, sans-serif"
      ].join(";");
      const anchorNotif = doc.querySelector("#ppm-notifications, #notifications, .notifications, #ctl00_cphTopColumn_ctl00_divNotifications");
      if (anchorNotif && anchorNotif.parentNode && !anchorNotif.closest(SELETORES_EXCLUSAO_NOTIF_COLETOR)) {
        anchorNotif.parentNode.insertBefore(barra, anchorNotif);
        return barra;
      }
      const ppmContent = doc.querySelector("#ppm-content, #content, main");
      if (ppmContent) {
        const primeiroBloco = Array.from(ppmContent.children).find(
          (ch) => ch.id !== "pm-autografo-resumo-topo" && ch.id !== "char-coletor-autografos-painel" && ch.id !== "popmundo-utils-janela-principal"
        );
        if (primeiroBloco) {
          ppmContent.insertBefore(barra, primeiroBloco);
        } else {
          ppmContent.prepend(barra);
        }
        return barra;
      }
      return null;
    }
    function compactarNotificacoesAutografosDOM(rootDoc) {
      const doc = rootDoc || document;
      const resumo = lerResumoAutografosSessao();
      const raiz = doc.body || doc.documentElement;
      if (!raiz) return;
      const jaExisteResumo = Array.from(raiz.querySelectorAll('[data-pm-autografo-compactado="1"]')).find((el) => el.style.display !== "none");
      if (!resumo && !jaExisteResumo) return;
      const barras = coletarBarrasNotificacaoColetorDOM(doc);
      const visiveis = barras.filter((el) => el.style.display !== "none");
      const qtd = resumo ? parseInt(resumo.qtd, 10) || 0 : 0;
      const veioDeOutraPagina = Boolean(resumo && resumo.sourcePageToken && resumo.sourcePageToken !== PAGE_LOAD_TOKEN);
      if (jaExisteResumo) {
        if (qtd > 0 && veioDeOutraPagina) {
          jaExisteResumo.textContent = qtd === 1 ? "Você pegou 1 autógrafo com sucesso!" : `Você pegou ${qtd} autógrafos com sucesso!`;
        }
        visiveis.forEach((el) => {
          el.style.setProperty("display", "none", "important");
        });
        if (veioDeOutraPagina && !continuaColeta) limparResumoAutografosSessao();
        return;
      }
      if (!veioDeOutraPagina) {
        visiveis.forEach((el) => {
          el.style.setProperty("display", "none", "important");
        });
        return;
      }
      visiveis.forEach((el) => {
        el.style.setProperty("display", "none", "important");
      });
      if (qtd <= 0) {
        if (!continuaColeta) limparResumoAutografosSessao();
        return;
      }
      const textoResumo = qtd === 1 ? "Você pegou 1 autógrafo com sucesso!" : `Você pegou ${qtd} autógrafos com sucesso!`;
      const barraCriada = criarOuAtualizarBarraResumoTopoDOM(doc, textoResumo);
      if (barraCriada && !continuaColeta) limparResumoAutografosSessao();
    }
    function iniciarObservadorNotificacoesAutografos() {
      const alvo = document.body || document.documentElement;
      if (!alvo || alvo.dataset.pmAutografoObserverAtivo === "1") return;
      alvo.dataset.pmAutografoObserverAtivo = "1";
      compactarNotificacoesAutografosDOM(document);
      let timerDebounce = null;
      const observer = new MutationObserver(() => {
        if (timerDebounce) clearTimeout(timerDebounce);
        timerDebounce = setTimeout(() => {
          compactarNotificacoesAutografosDOM(document);
        }, 60);
      });
      observer.observe(alvo, { childList: true, subtree: true });
    }
    function obterChaveConquistasChar() {
      const idHolder = limparTexto2(document.querySelector(".idHolder"));
      const sufixo = /^\d+$/.test(idHolder) ? idHolder : "default";
      return `${KEY_CONQUISTAS_CELEBRADAS_PREFIX}${sufixo}`;
    }
    function lerConquistasCelebradas() {
      try {
        const lista = JSON.parse(localStorage.getItem(obterChaveConquistasChar()) || "[]");
        return Array.isArray(lista) ? lista.map(Number) : [];
      } catch (_) {
        return [];
      }
    }
    function marcarConquistaCelebrada(meta) {
      const atuais = lerConquistasCelebradas();
      if (!atuais.includes(meta)) {
        atuais.push(meta);
        try {
          localStorage.setItem(obterChaveConquistasChar(), JSON.stringify(atuais));
        } catch (_) {
        }
      }
    }
    function criarSvgIconeConquista(marco) {
      const ns = "http://www.w3.org/2000/svg";
      const svg = document.createElementNS(ns, "svg");
      svg.setAttribute("viewBox", "0 0 36 42");
      svg.setAttribute("width", "36");
      svg.setAttribute("height", "42");
      svg.style.cssText = "flex-shrink:0;filter:drop-shadow(0 2px 4px rgba(0,0,0,0.45));";
      const defs = document.createElementNS(ns, "defs");
      const grad = document.createElementNS(ns, "linearGradient");
      const gradId = `pm-grad-autografo-${marco.meta}`;
      grad.setAttribute("id", gradId);
      grad.setAttribute("x1", "0%");
      grad.setAttribute("y1", "0%");
      grad.setAttribute("x2", "0%");
      grad.setAttribute("y2", "100%");
      const stop1 = document.createElementNS(ns, "stop");
      stop1.setAttribute("offset", "0%");
      stop1.setAttribute("stop-color", marco.corTopo);
      const stop2 = document.createElementNS(ns, "stop");
      stop2.setAttribute("offset", "100%");
      stop2.setAttribute("stop-color", marco.corBase);
      grad.appendChild(stop1);
      grad.appendChild(stop2);
      defs.appendChild(grad);
      svg.appendChild(defs);
      const fundoBranco = document.createElementNS(ns, "rect");
      fundoBranco.setAttribute("x", "2");
      fundoBranco.setAttribute("y", "4");
      fundoBranco.setAttribute("width", "32");
      fundoBranco.setAttribute("height", "36");
      fundoBranco.setAttribute("rx", "3");
      fundoBranco.setAttribute("fill", "#ffffff");
      svg.appendChild(fundoBranco);
      const corpoCaderno = document.createElementNS(ns, "rect");
      corpoCaderno.setAttribute("x", "4");
      corpoCaderno.setAttribute("y", "6");
      corpoCaderno.setAttribute("width", "28");
      corpoCaderno.setAttribute("height", "32");
      corpoCaderno.setAttribute("rx", "2");
      corpoCaderno.setAttribute("fill", `url(#${gradId})`);
      svg.appendChild(corpoCaderno);
      [7.5, 12.2, 16.9, 21.6, 26.3].forEach((x) => {
        const dente = document.createElementNS(ns, "rect");
        dente.setAttribute("x", String(x));
        dente.setAttribute("y", "2.5");
        dente.setAttribute("width", "2.3");
        dente.setAttribute("height", "5.5");
        dente.setAttribute("rx", "1");
        dente.setAttribute("fill", "#ffffff");
        svg.appendChild(dente);
      });
      const estrela = document.createElementNS(ns, "polygon");
      estrela.setAttribute("points", "18,13 20.4,18.3 26.2,18.9 21.8,22.7 23.1,28.3 18,25.3 12.9,28.3 14.2,22.7 9.8,18.9 15.6,18.3");
      estrela.setAttribute("fill", "#ffffff");
      svg.appendChild(estrela);
      return svg;
    }
    function exibirToastConquista(marco, totalAtual) {
      const alvo = document.body || document.documentElement;
      if (!alvo) return;
      let container = document.getElementById("char-autografos-conquistas-toasts");
      if (!container) {
        container = document.createElement("div");
        container.id = "char-autografos-conquistas-toasts";
        container.style.cssText = [
          "position:fixed",
          "top:18px",
          "right:18px",
          "z-index:2147483647",
          "display:flex",
          "flex-direction:column",
          "gap:8px",
          "max-width:calc(100vw - 36px)"
        ].join(";");
        alvo.appendChild(container);
      }
      const card = document.createElement("div");
      card.style.cssText = [
        "display:flex",
        "align-items:center",
        "gap:11px",
        "min-width:270px",
        "max-width:340px",
        "background:#181b22",
        "color:#ffffff",
        `border:1px solid ${marco.corBorda}`,
        `border-left:4px solid ${marco.corBorda}`,
        "border-radius:10px",
        "padding:10px 12px",
        'font-family:"Segoe UI",Arial,sans-serif',
        "box-shadow:0 10px 26px rgba(0,0,0,0.6)",
        "box-sizing:border-box"
      ].join(";");
      const info = document.createElement("div");
      info.style.cssText = "flex:1;min-width:0;";
      const tag = document.createElement("div");
      tag.textContent = "CONQUISTA DESBLOQUEADA!";
      tag.style.cssText = `font-size:10px;font-weight:800;letter-spacing:0.4px;color:${marco.corBorda};margin-bottom:2px;`;
      const nomeConq = document.createElement("div");
      nomeConq.textContent = marco.titulo;
      nomeConq.style.cssText = "font-size:13px;font-weight:700;color:#ffffff;line-height:1.25;";
      const sub = document.createElement("div");
      sub.textContent = typeof totalAtual === "number" ? `Total atingido: ${totalAtual} autógrafo(s)` : `Meta atingida: ${marco.meta} autógrafo(s)`;
      sub.style.cssText = "font-size:11px;color:#cbd5e1;margin-top:2px;";
      const btnFechar = document.createElement("button");
      btnFechar.type = "button";
      btnFechar.textContent = "×";
      btnFechar.title = "Fechar aviso";
      btnFechar.style.cssText = [
        "background:#252b3a",
        "color:#ffffff",
        "border:1px solid #414a61",
        "border-radius:6px",
        "padding:2px 7px",
        "font-size:13px",
        "font-weight:700",
        "cursor:pointer",
        "align-self:flex-start"
      ].join(";");
      btnFechar.onclick = () => {
        card.remove();
        if (container && container.children.length === 0) {
          container.remove();
        }
      };
      info.appendChild(tag);
      info.appendChild(nomeConq);
      info.appendChild(sub);
      card.appendChild(criarSvgIconeConquista(marco));
      card.appendChild(info);
      card.appendChild(btnFechar);
      container.appendChild(card);
    }
    function verificarConquistasAutografoAtingidas(totalAnterior, novoTotal, textosNotifs = [], sessaoAnterior = null, sessaoAtual = null) {
      const celebradas = lerConquistasCelebradas();
      const textoGeralNotifs = Array.isArray(textosNotifs) ? textosNotifs.join(" ") : "";
      const baseAnterior = typeof totalAnterior === "number" ? totalAnterior : sessaoAnterior;
      const baseAtual = typeof novoTotal === "number" ? novoTotal : sessaoAtual;
      for (const marco of MARCOS_CONQUISTA_AUTOGRAFOS) {
        if (celebradas.includes(marco.meta)) continue;
        const cruzouMetaPorTotal = typeof baseAnterior === "number" && typeof baseAtual === "number" && baseAnterior < marco.meta && baseAtual >= marco.meta;
        const mencionouNaNotif = Boolean(textoGeralNotifs && new RegExp(escaparRegex(marco.titulo), "i").test(textoGeralNotifs));
        if (cruzouMetaPorTotal || mencionouNaNotif) {
          marcarConquistaCelebrada(marco.meta);
          exibirToastConquista(marco, typeof baseAtual === "number" ? baseAtual : marco.meta);
          registrarLog(`Conquista desbloqueada: "${marco.titulo}"!`);
        }
      }
    }
    function extrairTotalAutografosVIPDeDoc(doc) {
      if (!doc || !doc.body) return null;
      const linhas = Array.from(doc.querySelectorAll("table tr"));
      for (const tr of linhas) {
        const cols = Array.from(tr.querySelectorAll("td, th"));
        if (cols.length < 2) continue;
        const rotulo = limparTexto2(cols[0]).toLowerCase();
        if (rotulo === "autógrafos coletados" || rotulo === "autographs collected") {
          const numeroLimpo = limparTexto2(cols[1]).replace(/[^\d]/g, "");
          if (numeroLimpo) {
            const valor = parseInt(numeroLimpo, 10);
            if (!isNaN(valor)) return valor;
          }
        }
      }
      return null;
    }
    function descobrirUrlsEstatisticasVIP() {
      const urls = [];
      const links = Array.from(document.querySelectorAll("a"));
      const linkVip = links.find((a) => {
        const txt = limparTexto2(a).toLowerCase();
        const href = String(a.getAttribute("href") || "").toLowerCase();
        return txt.includes("estatísticas vip") || txt.includes("vip statistics") || href.includes("vipstatistics") || href.includes("statistics");
      });
      if (linkVip && linkVip.href) {
        urls.push(linkVip.href);
      }
      const origin = window.location.origin;
      urls.push(
        `${origin}/World/Popmundo.aspx/Character/VIPStatistics`,
        `${origin}/World/Popmundo.aspx/Character/Statistics`,
        `${origin}/World/Popmundo.aspx/Character/Stats`
      );
      return Array.from(new Set(urls));
    }
    async function verificarAutografosTotaisInicial() {
      let total = extrairTotalAutografosVIPDeDoc(document);
      if (typeof total === "number") {
        autografosTotaisPersonagem = total;
        atualizarContadorUI();
        registrarLog(`Autógrafos totais do personagem (VIP): ${autografosTotaisPersonagem}`);
        return autografosTotaisPersonagem;
      }
      const candidatosUrl = descobrirUrlsEstatisticasVIP();
      for (const url of candidatosUrl) {
        try {
          const { doc } = await fetchPopmundo(url, { exigirColetaAtiva: false });
          total = extrairTotalAutografosVIPDeDoc(doc);
          if (typeof total === "number") {
            autografosTotaisPersonagem = total;
            atualizarContadorUI();
            registrarLog(`Autógrafos totais do personagem (VIP): ${autografosTotaisPersonagem}`);
            return autografosTotaisPersonagem;
          }
        } catch (e) {
        }
      }
      atualizarContadorUI();
      return null;
    }
    function extrairQuantidadeLivrosDeDoc(doc) {
      if (!doc) return 0;
      const linksChecked = Array.from(doc.querySelectorAll("#checkedlist a"));
      for (const a of linksChecked) {
        const txt = limparTexto2(a).toLowerCase();
        if (txt.includes("livro de autógrafos") || txt.includes("autograph book")) {
          const td = a.closest("td");
          const em = td ? td.querySelector("em") : null;
          const qtdTxt = limparTexto2(em);
          if (qtdTxt.startsWith("x")) {
            const n = parseInt(qtdTxt.substring(1), 10);
            if (!isNaN(n) && n > 0) return n;
          }
          return 1;
        }
      }
      const tds = Array.from(doc.querySelectorAll("table td"));
      for (const td of tds) {
        const a = td.querySelector("a");
        if (!a) continue;
        const txt = limparTexto2(a).toLowerCase();
        if (txt === "livro de autógrafos" || txt === "autograph book") {
          const em = td.querySelector("em");
          const qtdTxt = limparTexto2(em);
          if (qtdTxt.startsWith("x")) {
            const n = parseInt(qtdTxt.substring(1), 10);
            if (!isNaN(n) && n > 0) return n;
          }
          return 1;
        }
      }
      return 0;
    }
    async function detectarQuantidadeLivros() {
      let qtd = extrairQuantidadeLivrosDeDoc(document);
      if (qtd > 0) {
        totalLivrosDetectados = qtd;
        atualizarContadorUI();
        return qtd;
      }
      try {
        let urlItems = null;
        const linkItems = document.querySelector('a[href*="/World/Popmundo.aspx/Character/Items"]');
        if (linkItems && linkItems.href) {
          urlItems = linkItems.href;
        } else {
          const idHolder = limparTexto2(document.querySelector(".idHolder"));
          if (/^\d+$/.test(idHolder)) {
            urlItems = `${window.location.origin}/World/Popmundo.aspx/Character/Items/${idHolder}`;
          } else {
            urlItems = `${window.location.origin}/World/Popmundo.aspx/Character/Items`;
          }
        }
        const { doc } = await fetchPopmundo(urlItems, { exigirColetaAtiva: false });
        qtd = extrairQuantidadeLivrosDeDoc(doc);
        if (qtd > 0) {
          totalLivrosDetectados = qtd;
          atualizarContadorUI();
          return qtd;
        }
      } catch (e) {
      }
      return 0;
    }
    async function getPeopleToCollect() {
      const urlPeopleOnline = `${window.location.origin}/World/Popmundo.aspx/City/PeopleOnline/`;
      const { doc: docInicial, url: urlAtual } = await fetchPopmundo(urlPeopleOnline);
      const filterButton = docInicial.querySelector("#ctl00_cphLeftColumn_ctl00_btnFilter");
      const form = filterButton && filterButton.closest("form") || docInicial.querySelector("form");
      if (!filterButton || !form) {
        throw new Error("Botão de filtro ou formulário não encontrado em PeopleOnline.");
      }
      const body = coletarDadosFormulario(docInicial, form);
      const autographCheckbox = docInicial.querySelector("#ctl00_cphLeftColumn_ctl00_chkAutograph");
      if (autographCheckbox) {
        const nameAuto = autographCheckbox.getAttribute("name") || autographCheckbox.getAttribute("id");
        if (nameAuto) {
          body.set(nameAuto, autographCheckbox.getAttribute("value") || "on");
        }
      }
      const otherCheckboxes = [
        "#ctl00_cphLeftColumn_ctl00_chkOnline",
        "#ctl00_cphLeftColumn_ctl00_chkGame",
        "#ctl00_cphLeftColumn_ctl00_chkRelationships"
      ];
      otherCheckboxes.forEach((selector) => {
        const checkbox = docInicial.querySelector(selector);
        if (checkbox) {
          const nameOther = checkbox.getAttribute("name") || checkbox.getAttribute("id");
          if (nameOther) body.delete(nameOther);
        }
      });
      const btnName = filterButton.getAttribute("name") || filterButton.getAttribute("id");
      if (btnName) {
        body.set(btnName, filterButton.getAttribute("value") || "Filtrar");
      }
      const actionUrl = resolverActionUrl(form, urlAtual);
      const { doc: docFiltrado } = await fetchPopmundo(actionUrl, {
        method: "POST",
        body
      });
      const peopleTable = docFiltrado.querySelector("#tablepeople");
      if (!peopleTable) {
        throw new Error("Tabela #tablepeople não encontrada após filtrar PeopleOnline.");
      }
      const people = [];
      Array.from(peopleTable.querySelectorAll("tbody tr")).forEach((row) => {
        const characterLink = row.querySelector("a");
        const tds = row.querySelectorAll("td");
        const statusText = tds[1] ? limparTexto2(tds[1]) : "";
        const status = !statusText || /^(online|disponível|available)$/i.test(statusText) ? "Disponível" : "Ocupado";
        if (status === "Disponível" && characterLink) {
          const href = characterLink.getAttribute("href") || "";
          const matchCharId = href.match(/\/Character\/(\d+)/i);
          const id = matchCharId ? matchCharId[1] : (href.split("/").filter(Boolean).pop() || "").replace(/\D+/g, "");
          if (id) {
            people.push({
              name: limparTexto2(characterLink),
              id: String(id),
              status
            });
          }
        }
      });
      return people;
    }
    function verificarRestricaoRelacionamento(doc) {
      if (!doc) return false;
      const baseNode = doc.body || doc.documentElement;
      if (!baseNode) return false;
      const textoGeral = limparTexto2(baseNode);
      return /você precisa ter algum relacionamento com\s+.+?\s+para fazer isso\.?/i.test(textoGeral) || /you need to have some relationship with\s+.+?\s+to do this\.?/i.test(textoGeral) || /não permite que você use itens no relacionamento\.?/i.test(textoGeral) || /does(?:n't| not) allow you to use items in the relationship\.?/i.test(textoGeral);
    }
    function obterMotivoBloqueioRelacionamento(doc) {
      if (!doc) return "exige relacionamento para usar itens";
      const baseNode = doc.body || doc.documentElement;
      const textoGeral = baseNode ? limparTexto2(baseNode) : "";
      if (/não permite que você use itens no relacionamento|allow you to use items in the relationship/i.test(textoGeral)) {
        return "não permite que você use itens no relacionamento";
      }
      return "exige relacionamento para usar itens";
    }
    function verificarAcessoBloqueadoCasa(doc) {
      if (!doc) return false;
      const baseNode = doc.body || doc.documentElement;
      if (!baseNode) return false;
      const textoGeral = limparTexto2(baseNode);
      return /você não tem permissão para entrar nesta casa sem um código de acesso\.?/i.test(textoGeral) || /you do not have permission to enter this house without an access code\.?/i.test(textoGeral);
    }
    async function goToLocation(charId, charName) {
      const origin = window.location.origin;
      const urlChar = `${origin}/World/Popmundo.aspx/Character/${charId}`;
      const respChar = await fetchPopmundo(urlChar);
      const docChar = respChar.doc;
      if (verificarAcessoBloqueadoCasa(docChar)) {
        return { ok: false, motivo: "casa_bloqueada" };
      }
      if (verificarRestricaoRelacionamento(docChar)) {
        return { ok: false, motivo: "relacionamento", detalhe: obterMotivoBloqueioRelacionamento(docChar) };
      }
      if (docChar.querySelector("#ctl00_cphTopColumn_ctl00_ddlUseItem")) {
        return { ok: true, motivo: null, doc: docChar, url: respChar.url };
      }
      const elInteract = docChar.querySelector("#ctl00_cphRightColumn_ctl00_lnkInteract") || docChar.querySelector("#ctl00_cphRightColumn_ctl00_btnInteract");
      let locationHref = elInteract ? elInteract.getAttribute("href") || "" : "";
      if (!locationHref && elInteract && String(elInteract.tagName || "").toLowerCase() === "input") {
        locationHref = "submit:__interact__";
      }
      if (!locationHref) {
        const characterPresentation = docChar.querySelector(".characterPresentation");
        let locationId = "";
        if (characterPresentation) {
          const links = characterPresentation.querySelectorAll("a");
          if (links.length > 0) {
            const lastLink = links[links.length - 1];
            const href = lastLink.getAttribute("href") || "";
            locationId = href.split("/").pop() || "";
          }
        }
        if (!locationId) {
          registrarLog(`Talvez ${charName} não esteja mais na cidade.`);
          return { ok: false, motivo: "sem_local" };
        }
        locationHref = `${origin}/World/Popmundo.aspx/Locale/MoveToLocale/${locationId}/${charId}`;
      }
      let respDestino = null;
      if (locationHref === "submit:__interact__" || locationHref.startsWith("javascript:")) {
        const interactEl = docChar.querySelector("#ctl00_cphRightColumn_ctl00_btnInteract") || elInteract;
        const form = interactEl && interactEl.closest("form") || docChar.querySelector("form");
        if (!interactEl || !form) {
          return { ok: false, motivo: "sem_interacao" };
        }
        const body = coletarDadosFormulario(docChar, form);
        if (locationHref.startsWith("javascript:")) {
          const mPb = locationHref.match(/__doPostBack\(['"]([^'"]+)['"]\s*,\s*['"]([^'"]*)['"]\)/i);
          if (!mPb) {
            return { ok: false, motivo: "sem_interacao" };
          }
          body.set("__EVENTTARGET", mPb[1]);
          body.set("__EVENTARGUMENT", mPb[2] || "");
        } else {
          const nomeBtn = interactEl.getAttribute("name") || interactEl.getAttribute("id");
          if (nomeBtn) {
            body.set(nomeBtn, interactEl.getAttribute("value") || "");
          }
        }
        const actionUrl = resolverActionUrl(form, respChar.url);
        respDestino = await fetchPopmundo(actionUrl, { method: "POST", body });
      } else {
        if (!locationHref.includes("/World/")) {
          registrarLog(`Caminho de local inválido para ${charName}. Pulando...`);
          return { ok: false, motivo: "caminho_invalido" };
        }
        const newUrl = new URL(locationHref, respChar.url).href;
        registrarLog(`Movendo até o local de ${charName}...`);
        respDestino = await fetchPopmundo(newUrl);
      }
      let docDestino = respDestino.doc;
      let urlDestino = respDestino.url;
      if (verificarAcessoBloqueadoCasa(docDestino)) {
        return { ok: false, motivo: "casa_bloqueada" };
      }
      if (verificarRestricaoRelacionamento(docDestino)) {
        return { ok: false, motivo: "relacionamento", detalhe: obterMotivoBloqueioRelacionamento(docDestino) };
      }
      if (!docDestino.querySelector("#ctl00_cphTopColumn_ctl00_ddlUseItem")) {
        const respRecarregarChar = await fetchPopmundo(urlChar);
        docDestino = respRecarregarChar.doc;
        urlDestino = respRecarregarChar.url;
        if (verificarAcessoBloqueadoCasa(docDestino)) {
          return { ok: false, motivo: "casa_bloqueada" };
        }
        if (verificarRestricaoRelacionamento(docDestino)) {
          return { ok: false, motivo: "relacionamento", detalhe: obterMotivoBloqueioRelacionamento(docDestino) };
        }
      }
      return { ok: true, motivo: null, doc: docDestino, url: urlDestino };
    }
    async function getBookIds(doc, person) {
      if (!doc) return [];
      if (verificarAcessoBloqueadoCasa(doc)) {
        registrarLog(`${person.name} está em casa sem acesso liberado. Pulando...`);
        return [];
      }
      if (verificarRestricaoRelacionamento(doc)) {
        bloquearPersonagemPorRelacionamento(person, obterMotivoBloqueioRelacionamento(doc));
        return [];
      }
      const bookIds = [];
      const select = doc.querySelector("#ctl00_cphTopColumn_ctl00_ddlUseItem");
      if (!select) {
        registrarLog(`${person.name} saiu do local ou não permite uso de itens no momento. Pulando...`);
        return [];
      }
      Array.from(select.options).forEach((opt) => {
        const optionText = limparTexto2(opt);
        const optionValue = opt.value;
        if (optionText === "Livro de autógrafos" || optionText === "Autograph book") {
          bookIds.push(optionValue);
          if (firstBookId === 0) {
            firstBookId = optionValue;
          }
        }
      });
      return bookIds;
    }
    function escaparRegex(texto) {
      return String(texto).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    }
    function extrairMinutosMensagemCooldownDeTexto(textoGeral) {
      if (!textoGeral) return null;
      const matchPt = textoGeral.match(/Este item foi usado muito recentemente,?\s*e só poderá ser usado novamente (?:daqui(?:\s+a)?|em)\s+(\d+)\s+minuto(?:\(s\)|s)?\.?/i);
      if (matchPt && matchPt[1]) {
        const mins = parseInt(matchPt[1], 10);
        if (!isNaN(mins) && mins > 0) return mins;
      }
      if (/Este item foi usado muito recentemente.*menos de\s+(?:1|um)\s+minuto/i.test(textoGeral)) {
        return 1;
      }
      const matchEn = textoGeral.match(/This item was used too recently,?\s*and can only be used again in\s+(\d+)\s+minute(?:\(s\)|s)?\.?/i);
      if (matchEn && matchEn[1]) {
        const mins = parseInt(matchEn[1], 10);
        if (!isNaN(mins) && mins > 0) return mins;
      }
      if (/This item was used too recently.*less than a minute/i.test(textoGeral)) {
        return 1;
      }
      return null;
    }
    function extrairMinutosMensagemCooldown(doc) {
      if (!doc) return null;
      const baseNode = doc.body || doc.documentElement;
      if (!baseNode) return null;
      return extrairMinutosMensagemCooldownDeTexto(limparTexto2(baseNode));
    }
    function ehTextoPlaceholderNotificacao(txt) {
      return !txt || /^(?:carregando o status|loading status)\.*$/i.test(txt);
    }
    function extrairNotificacoesPopmundo(doc) {
      if (!doc) return [];
      const seletores = [
        "#notifications .notification",
        "#notifications li",
        ".notification",
        ".error",
        ".validation-summary-errors",
        'div[class*="notification"]',
        'div[class*="Notification"]'
      ];
      const vistos = /* @__PURE__ */ new Set();
      const textos = [];
      doc.querySelectorAll(seletores.join(",")).forEach((el) => {
        if (el.closest("#char-coletor-autografos-painel")) return;
        const txt = limparTexto2(el);
        if (txt && txt.length < 300 && !ehTextoPlaceholderNotificacao(txt) && !vistos.has(txt)) {
          vistos.add(txt);
          textos.push(txt);
        }
      });
      return textos;
    }
    async function lerPageNotifications() {
      try {
        const wsUrl = `${window.location.origin}/WebServices/A/Open.asmx/GetPageNotifications`;
        const { jsonText } = await fetchPopmundo(wsUrl, {
          method: "POST",
          json: { ts: String(Date.now()) }
        });
        if (!jsonText) return [];
        const outer = JSON.parse(jsonText);
        const rawList = typeof outer.d === "string" ? JSON.parse(outer.d) : outer.d;
        if (!Array.isArray(rawList)) return [];
        return rawList.filter((m) => m && typeof m.Text === "string").map((m) => ({ status: Number(m.Status ?? 0), text: limparTexto2(m.Text) })).filter((m) => !ehTextoPlaceholderNotificacao(m.text));
      } catch (_) {
        return [];
      }
    }
    function verificarMensagemNoDiario(docDiario, personName) {
      if (!docDiario) return false;
      const nomeCompleto = limparTexto2(personName);
      const primeiroNome = nomeCompleto.split(/\s+/)[0] || nomeCompleto;
      const variantes = Array.from(new Set([nomeCompleto, primeiroNome].filter(Boolean)));
      const grupoNomes = variantes.map(escaparRegex).join("|");
      const rxSucesso = new RegExp(
        `(?:Oba!\\s*Consegui\\s+um\\s+autógrafo\\s+de\\s+(?:${grupoNomes})\\s*!|(?:Yay!\\s*)?I\\s+got\\s+an\\s+autograph\\s+from\\s+(?:${grupoNomes})\\s*!|I\\s+got\\s+(?:${grupoNomes})(?:'s|s)?\\s+autograph\\s*!)`,
        "i"
      );
      const baseNode = docDiario.body || docDiario.documentElement;
      if (!baseNode) return false;
      const candidatos = Array.from(
        baseNode.querySelectorAll("p, li, tr, div, dd, span")
      );
      for (const el of candidatos) {
        const txt = limparTexto2(el);
        if (txt && txt.length < 400 && rxSucesso.test(txt)) {
          return true;
        }
      }
      const textoGeral = limparTexto2(baseNode);
      return Boolean(textoGeral && rxSucesso.test(textoGeral));
    }
    async function confirmarAutografoNoDiario(docAposUso, person, avisosIniciais = []) {
      if (verificarMensagemNoDiario(docAposUso, person.name)) {
        return { confirmado: true, cooldownMins: null, avisos: [] };
      }
      const avisos = Array.from(/* @__PURE__ */ new Set([...avisosIniciais, ...extrairNotificacoesPopmundo(docAposUso)]));
      const origin = window.location.origin;
      const charHomeUrl = `${origin}/World/Popmundo.aspx/Character`;
      const { doc: docHome, url: urlHome } = await fetchPopmundo(charHomeUrl);
      const cooldownHome = extrairMinutosMensagemCooldown(docHome);
      if (typeof cooldownHome === "number") {
        return { confirmado: false, cooldownMins: cooldownHome, avisos };
      }
      if (verificarMensagemNoDiario(docHome, person.name)) {
        return { confirmado: true, cooldownMins: null, avisos };
      }
      extrairNotificacoesPopmundo(docHome).forEach((msg) => {
        if (!avisos.includes(msg)) avisos.push(msg);
      });
      const links = docHome && docHome.body ? Array.from(docHome.querySelectorAll("a")) : [];
      const linkDiario = links.find((a) => {
        const t = limparTexto2(a).toLowerCase();
        const h = String(a.getAttribute("href") || "").toLowerCase();
        return t === "diário" || t === "diary" || h.includes("diary") || h.includes("journal");
      });
      const diaryUrl = linkDiario && linkDiario.getAttribute("href") ? new URL(linkDiario.getAttribute("href"), urlHome).href : `${origin}/World/Popmundo.aspx/Character/Diary`;
      const { doc: docDiary } = await fetchPopmundo(diaryUrl);
      if (verificarMensagemNoDiario(docDiary, person.name)) {
        return { confirmado: true, cooldownMins: null, avisos };
      }
      return { confirmado: false, cooldownMins: null, avisos };
    }
    async function enviarUsoLivroFetch(docAtual, urlAtual, bookId) {
      const select = docAtual ? docAtual.querySelector("#ctl00_cphTopColumn_ctl00_ddlUseItem") : null;
      const submitButton = docAtual ? docAtual.querySelector("#ctl00_cphTopColumn_ctl00_btnUseItem") : null;
      const form = select && select.closest("form") || submitButton && submitButton.closest("form") || docAtual && docAtual.querySelector("form");
      if (!select || !submitButton || !form) {
        return { ok: false, motivo: "falha" };
      }
      const selectName = select.getAttribute("name") || select.getAttribute("id");
      const btnName = submitButton.getAttribute("name") || submitButton.getAttribute("id");
      const btnOnclick = submitButton.getAttribute("onclick") || "";
      const matchBtnPb = btnOnclick.match(/__doPostBack\(['"]([^'"]+)['"]\s*,\s*['"]([^'"]*)['"]\)/i);
      const body = coletarDadosFormulario(docAtual, form);
      if (selectName) {
        body.set(selectName, String(bookId));
      }
      if (matchBtnPb) {
        body.set("__EVENTTARGET", matchBtnPb[1]);
        body.set("__EVENTARGUMENT", matchBtnPb[2] || "");
      } else if (btnName) {
        body.set(btnName, submitButton.getAttribute("value") || "Usar item");
      }
      const tentativaMs = Date.now();
      const actionUrl = resolverActionUrl(form, urlAtual);
      const respUso = await fetchPopmundo(actionUrl, {
        method: "POST",
        body
      });
      return {
        ok: true,
        tentativaMs,
        doc: respUso.doc,
        url: respUso.url
      };
    }
    async function tentarColetarComLivro(docAtual, urlAtual, bookId, person) {
      const envio = await enviarUsoLivroFetch(docAtual, urlAtual, bookId);
      if (!envio.ok) {
        registrarLog(`Formulário de uso do item não encontrado para ${person.name}.`);
        return { status: "falha", doc: docAtual, url: urlAtual, podeTentarOutroLivro: false };
      }
      const docAposUso = envio.doc;
      if (verificarAcessoBloqueadoCasa(docAposUso)) {
        registrarLog(`${person.name} está em casa sem código de acesso. Pulando...`);
        return { status: "casa_bloqueada", doc: docAposUso, url: envio.url, podeTentarOutroLivro: false };
      }
      if (verificarRestricaoRelacionamento(docAposUso)) {
        bloquearPersonagemPorRelacionamento(person, obterMotivoBloqueioRelacionamento(docAposUso));
        return { status: "relacionamento", doc: docAposUso, url: envio.url, podeTentarOutroLivro: false };
      }
      const minsCooldownDireto = extrairMinutosMensagemCooldown(docAposUso);
      if (typeof minsCooldownDireto === "number") {
        const cdExato = registrarBloqueioCooldownLivro(bookId, minsCooldownDireto, envio.tentativaMs);
        registrarLog(`Livro ID ${bookId} ainda em cooldown (${cdExato} min).`);
        return { status: "cooldown", doc: docAposUso, url: envio.url, podeTentarOutroLivro: true };
      }
      const pageNotifs = await lerPageNotifications();
      const textosNotifs = pageNotifs.map((n) => n.text).filter(Boolean);
      const minsCooldownNotif = extrairMinutosMensagemCooldownDeTexto(textosNotifs.join(" "));
      if (typeof minsCooldownNotif === "number") {
        const cdExato = registrarBloqueioCooldownLivro(bookId, minsCooldownNotif, envio.tentativaMs);
        registrarLog(`Livro ID ${bookId} ainda em cooldown (${cdExato} min).`);
        return { status: "cooldown", doc: docAposUso, url: envio.url, podeTentarOutroLivro: true };
      }
      const checagemDiario = await confirmarAutografoNoDiario(docAposUso, person, textosNotifs);
      if (typeof checagemDiario.cooldownMins === "number") {
        const cdExato = registrarBloqueioCooldownLivro(bookId, checagemDiario.cooldownMins, envio.tentativaMs);
        registrarLog(`Livro ID ${bookId} ainda em cooldown (${cdExato} min).`);
        return { status: "cooldown", doc: docAposUso, url: envio.url, podeTentarOutroLivro: true };
      }
      if (!checagemDiario.confirmado) {
        const avisoTexto = checagemDiario.avisos.length > 0 ? ` | Aviso do jogo: ${checagemDiario.avisos.join(" / ")}` : "";
        registrarLog(`Sem registro no Diário para ${person.name} (Livro ID: ${bookId})${avisoTexto}.`);
        const aindaTemSelect = Boolean(docAposUso && docAposUso.querySelector("#ctl00_cphTopColumn_ctl00_ddlUseItem"));
        return { status: "falha", doc: docAposUso, url: envio.url, podeTentarOutroLivro: aindaTemSelect };
      }
      if (!firstBookTimestamp) {
        firstBookTimestamp = envio.tentativaMs;
      }
      registrarUsoLivro(bookId, envio.tentativaMs);
      const totalAnterior = typeof autografosTotaisPersonagem === "number" && !isNaN(autografosTotaisPersonagem) ? autografosTotaisPersonagem : null;
      const sessaoAnterior = autografosColetadosSessao;
      autografosColetadosSessao += 1;
      if (totalAnterior !== null) {
        autografosTotaisPersonagem = totalAnterior + 1;
      }
      salvarResumoAutografosSessao(autografosColetadosSessao);
      atualizarContadorUI();
      verificarConquistasAutografoAtingidas(
        totalAnterior,
        autografosTotaisPersonagem,
        textosNotifs,
        sessaoAnterior,
        autografosColetadosSessao
      );
      return { status: "ok", doc: docAposUso, url: envio.url };
    }
    async function aguardarNoLocalAteProximoLivro(person, bookIds) {
      while (continuaColeta) {
        const agoraMs = Date.now();
        const disponivel = bookIds.some((id) => livroEstaDisponivel(id, agoraMs));
        if (disponivel) return true;
        const esperaMs = obterMenorEsperaMs(bookIds, agoraMs);
        const segRestantes = esperaMs > 0 ? Math.max(1, Math.ceil(esperaMs / 1e3)) : 5;
        const minLeft = Math.floor(segRestantes / 60);
        const secLeft = segRestantes % 60;
        atualizarStatusUI(
          `Aguardando próximo livro em ${person.name}: ${String(minLeft).padStart(2, "0")}m ${String(secLeft).padStart(2, "0")}s...`,
          "#f59e0b"
        );
        await sleep2(1e3);
      }
      return false;
    }
    async function iniciarLoopColeta() {
      const btnIniciar = document.getElementById("char-autografos-btn-iniciar");
      const btnParar = document.getElementById("char-autografos-btn-parar");
      continuaColeta = true;
      lastCycleIds = [];
      salvarResumoAutografosSessao(autografosColetadosSessao);
      if (btnIniciar) {
        btnIniciar.disabled = true;
        btnIniciar.textContent = "Coletando...";
        btnIniciar.style.opacity = "0.65";
      }
      if (btnParar) {
        btnParar.disabled = false;
        btnParar.style.opacity = "1";
      }
      atualizarStatusUI("Verificando livros de autógrafos...", "#38bdf8");
      let bookAmount = await detectarQuantidadeLivros();
      if (bookAmount <= 0) {
        registrarLog("Nenhum livro detectado antecipadamente; tentando detectar durante o uso...");
        bookAmount = 1;
      } else {
        registrarLog(`Livros de autógrafos disponíveis: ${bookAmount}`);
      }
      let ultimoLivroColetadoId = null;
      const charsProcessadosNaSessao = /* @__PURE__ */ new Set();
      while (continuaColeta) {
        try {
          atualizarStatusUI("Buscando celebridades online na cidade...", "#38bdf8");
          let queue = await getPeopleToCollect();
          if (!continuaColeta) break;
          const blockedChars = obterCharsBloqueados();
          queue = queue.filter(
            (p) => !blockedChars.includes(p.id) && !lastCycleIds.includes(p.id) && !charsProcessadosNaSessao.has(p.id)
          );
          if (queue.length === 0) {
            charsProcessadosNaSessao.clear();
            atualizarStatusUI("Nenhuma pessoa elegível. Aguardando 60s...", "#f59e0b");
            registrarLog("Nenhuma pessoa elegível encontrada. Tentando novamente em 60s...");
            for (let s = 0; s < 60 && continuaColeta; s++) {
              await sleep2(1e3);
            }
            continue;
          }
          registrarLog(`${queue.length} pessoa(s) elegível(is) encontrada(s).`);
          let livrosUsados = 0;
          const currentCycleIds = [];
          while (livrosUsados < bookAmount && continuaColeta) {
            if (queue.length === 0) break;
            const person = queue.shift();
            if (!person) continue;
            if (obterCharsBloqueados().includes(person.id)) continue;
            atualizarStatusUI(`Indo até ${person.name}...`, "#38bdf8");
            const moveResult = await goToLocation(person.id, person.name);
            if (!moveResult.ok || !continuaColeta) {
              if (moveResult.motivo === "relacionamento") {
                bloquearPersonagemPorRelacionamento(person, moveResult.detalhe);
              } else if (moveResult.motivo === "casa_bloqueada") {
                registrarLog(`${person.name} está em casa sem permissão de acesso. Pulando...`);
              }
              continue;
            }
            charsProcessadosNaSessao.add(person.id);
            let docPessoa = moveResult.doc;
            let urlPessoa = moveResult.url;
            let bookIds = await getBookIds(docPessoa, person);
            if (bookIds.length === 0) continue;
            if (bookIds.length > bookAmount) {
              bookAmount = bookIds.length;
              totalLivrosDetectados = bookAmount;
              atualizarContadorUI();
            }
            let coletouNaPessoa = false;
            const livrosTentadosNestaPessoa = /* @__PURE__ */ new Set();
            let falhasConsecutivasNaPessoa = 0;
            if (ultimoLivroColetadoId && bookIds.includes(String(ultimoLivroColetadoId))) {
              const infoUltimo = registroLivros.get(String(ultimoLivroColetadoId));
              if (infoUltimo && typeof infoUltimo.cooldownMin !== "number") {
                atualizarStatusUI(`Sondando cooldown do Livro ID ${ultimoLivroColetadoId}...`, "#fbbf24");
                registrarLog(`Sondando cooldown do Livro ID ${ultimoLivroColetadoId} em ${person.name}...`);
                const resSonda = await tentarColetarComLivro(docPessoa, urlPessoa, ultimoLivroColetadoId, person);
                if (!continuaColeta) break;
                if (resSonda.status === "ok") {
                  registrarLog(`Livro ID ${ultimoLivroColetadoId} já estava pronto! Autógrafo coletado de ${person.name}! (Total sessão: ${autografosColetadosSessao})`);
                  currentCycleIds.push(person.id);
                  ultimoLivroColetadoId = String(ultimoLivroColetadoId);
                  const idxSonda = bookIds.indexOf(String(ultimoLivroColetadoId));
                  if (idxSonda >= 0) bookIndex = (idxSonda + 1) % bookIds.length;
                  livrosUsados++;
                  coletouNaPessoa = true;
                } else if (resSonda.status === "relacionamento" || resSonda.status === "casa_bloqueada") {
                  continue;
                } else {
                  livrosTentadosNestaPessoa.add(String(ultimoLivroColetadoId));
                  docPessoa = resSonda.doc;
                  urlPessoa = resSonda.url;
                  if (!docPessoa || !docPessoa.querySelector("#ctl00_cphTopColumn_ctl00_ddlUseItem")) {
                    const voltouAposSonda = await goToLocation(person.id, person.name);
                    if (!voltouAposSonda.ok || !continuaColeta) {
                      if (voltouAposSonda.motivo === "relacionamento") {
                        bloquearPersonagemPorRelacionamento(person, voltouAposSonda.detalhe);
                      } else if (voltouAposSonda.motivo === "casa_bloqueada") {
                        registrarLog(`${person.name} está em casa sem permissão de acesso. Pulando...`);
                      }
                      continue;
                    }
                    docPessoa = voltouAposSonda.doc;
                    urlPessoa = voltouAposSonda.url;
                  }
                  bookIds = await getBookIds(docPessoa, person);
                  if (bookIds.length === 0) continue;
                }
              }
            }
            while (continuaColeta && !coletouNaPessoa) {
              const agoraMs = Date.now();
              let livroEscolhido = null;
              for (let offset = 0; offset < bookIds.length; offset++) {
                const idx = (bookIndex + offset) % bookIds.length;
                const candidato = String(bookIds[idx]);
                if (!livrosTentadosNestaPessoa.has(candidato) && livroEstaDisponivel(candidato, agoraMs)) {
                  livroEscolhido = candidato;
                  bookIndex = idx;
                  break;
                }
              }
              if (!livroEscolhido) {
                const temAlgumEmEspera = bookIds.some((id) => !livroEstaDisponivel(String(id), Date.now()));
                if (!temAlgumEmEspera) {
                  registrarLog(`Nenhum livro disponível no momento para ${person.name}.`);
                  break;
                }
                registrarLog(`Todos os livros em cooldown. Aguardando no local de ${person.name}...`);
                const continuouEspera = await aguardarNoLocalAteProximoLivro(person, bookIds);
                if (!continuouEspera || !continuaColeta) break;
                const recarregou = await goToLocation(person.id, person.name);
                if (!recarregou.ok || !continuaColeta) {
                  if (recarregou.motivo === "relacionamento") {
                    bloquearPersonagemPorRelacionamento(person, recarregou.detalhe);
                  } else if (recarregou.motivo === "casa_bloqueada") {
                    registrarLog(`${person.name} está em casa sem permissão de acesso. Pulando...`);
                  }
                  break;
                }
                docPessoa = recarregou.doc;
                urlPessoa = recarregou.url;
                bookIds = await getBookIds(docPessoa, person);
                if (bookIds.length === 0) break;
                livrosTentadosNestaPessoa.clear();
                continue;
              }
              livrosTentadosNestaPessoa.add(livroEscolhido);
              atualizarStatusUI(`Coletando autógrafo de ${person.name}...`, "#34d399");
              registrarLog(`Coletando autógrafo de ${person.name} (Livro ID: ${livroEscolhido})...`);
              const resultado = await tentarColetarComLivro(docPessoa, urlPessoa, livroEscolhido, person);
              if (resultado.status === "ok") {
                registrarLog(`Autógrafo coletado de ${person.name}! (Total sessão: ${autografosColetadosSessao})`);
                currentCycleIds.push(person.id);
                ultimoLivroColetadoId = String(livroEscolhido);
                bookIndex = (bookIndex + 1) % bookIds.length;
                livrosUsados++;
                coletouNaPessoa = true;
              } else if (resultado.status === "cooldown") {
                bookIndex = (bookIndex + 1) % bookIds.length;
                docPessoa = resultado.doc;
                urlPessoa = resultado.url;
                if (!docPessoa || !docPessoa.querySelector("#ctl00_cphTopColumn_ctl00_ddlUseItem")) {
                  const voltou = await goToLocation(person.id, person.name);
                  if (!voltou.ok || !continuaColeta) {
                    if (voltou.motivo === "relacionamento") {
                      bloquearPersonagemPorRelacionamento(person, voltou.detalhe);
                    } else if (voltou.motivo === "casa_bloqueada") {
                      registrarLog(`${person.name} está em casa sem permissão de acesso. Pulando...`);
                    }
                    break;
                  }
                  docPessoa = voltou.doc;
                  urlPessoa = voltou.url;
                }
                bookIds = await getBookIds(docPessoa, person);
                if (bookIds.length === 0) break;
              } else if (resultado.status === "relacionamento" || resultado.status === "casa_bloqueada") {
                break;
              } else {
                falhasConsecutivasNaPessoa++;
                bookIndex = (bookIndex + 1) % bookIds.length;
                if (!resultado.podeTentarOutroLivro || falhasConsecutivasNaPessoa >= 2 || livrosTentadosNestaPessoa.size >= bookIds.length) {
                  break;
                }
                docPessoa = resultado.doc || docPessoa;
                urlPessoa = resultado.url || urlPessoa;
                registrarLog(`Tentando outro livro em ${person.name}...`);
              }
            }
          }
          lastCycleIds = currentCycleIds;
        } catch (err) {
          if (!continuaColeta) break;
          console.error("[Char - Coletor de autógrafos]", err);
          registrarLog(`Erro: ${err.message || "Falha durante a coleta."}`);
          if (err.sessaoExpirada) {
            continuaColeta = false;
            atualizarStatusUI("Sessão expirada. Faça login novamente.", "#ef4444");
            break;
          }
          atualizarStatusUI("Erro na coleta. Tentando novamente em 15s...", "#ef4444");
          for (let s = 0; s < 15 && continuaColeta; s++) {
            await sleep2(1e3);
          }
        }
      }
      if (btnIniciar) {
        btnIniciar.disabled = false;
        btnIniciar.textContent = "Iniciar";
        btnIniciar.style.opacity = "1";
      }
      if (btnParar) {
        btnParar.disabled = true;
        btnParar.style.opacity = "0.55";
      }
      atualizarStatusUI("Coleta parada.", "#9ca3af");
      registrarLog("Coleta de autógrafos interrompida.");
    }
    async function criarPainelColetorAutografos() {
      if (document.getElementById("char-coletor-autografos-painel")) return;
      const alvoMontagem = document.body || document.documentElement;
      if (!alvoMontagem) return;
      const painel = document.createElement("div");
      painel.id = "char-coletor-autografos-painel";
      painel.style.cssText = [
        "position:fixed",
        "bottom:16px",
        "right:16px",
        "z-index:2147483647",
        "width:332px",
        "max-width:calc(100vw - 32px)",
        "max-height:calc(100vh - 32px)",
        "overflow-y:auto",
        "background:#181b22",
        "color:#ffffff",
        "border:1px solid #3c4459",
        "border-radius:12px",
        "padding:12px 13px",
        'font-family:"Segoe UI",Arial,sans-serif',
        "font-size:12px",
        "box-shadow:0 10px 24px rgba(0,0,0,0.5)",
        "box-sizing:border-box"
      ].join(";");
      const cabecalho = document.createElement("div");
      cabecalho.style.cssText = [
        "display:flex",
        "align-items:center",
        "justify-content:space-between",
        "gap:8px",
        "padding-bottom:8px",
        "margin-bottom:10px",
        "border-bottom:1px solid #2e3547"
      ].join(";");
      const tituloWrap = document.createElement("div");
      tituloWrap.style.cssText = "display:flex;align-items:center;gap:7px;";
      const dot = document.createElement("span");
      dot.style.cssText = [
        "width:9px",
        "height:9px",
        "border-radius:50%",
        "background:#a78bfa",
        "flex-shrink:0"
      ].join(";");
      const titulo = document.createElement("span");
      titulo.textContent = "Char - Coletor de autógrafos";
      titulo.style.cssText = "font-size:14px;font-weight:700;color:#ffffff;";
      const btnMin = document.createElement("button");
      btnMin.type = "button";
      btnMin.textContent = "−";
      btnMin.title = "Minimizar ou expandir painel";
      btnMin.style.cssText = [
        "background:#252b3a",
        "color:#ffffff",
        "border:1px solid #414a61",
        "border-radius:6px",
        "padding:2px 8px",
        "font-size:12px",
        "font-weight:700",
        "cursor:pointer"
      ].join(";");
      const btnFechar = document.createElement("button");
      btnFechar.type = "button";
      btnFechar.textContent = "×";
      btnFechar.title = "Fechar módulo";
      btnFechar.style.cssText = [
        "background:#3a1f24",
        "color:#fecdd3",
        "border:1px solid #7c3541",
        "border-radius:6px",
        "padding:2px 8px",
        "font-size:12px",
        "font-weight:700",
        "cursor:pointer"
      ].join(";");
      btnFechar.onclick = () => {
        if (instanciaAtiva && typeof instanciaAtiva.desmontar === "function") {
          instanciaAtiva.desmontar();
        } else {
          desmontar();
        }
        if (typeof onFecharCallback === "function") {
          onFecharCallback();
        }
      };
      const dirControles = document.createElement("div");
      dirControles.style.cssText = "display:flex;align-items:center;gap:5px;flex-shrink:0;";
      dirControles.appendChild(btnMin);
      dirControles.appendChild(btnFechar);
      tituloWrap.appendChild(dot);
      tituloWrap.appendChild(titulo);
      cabecalho.appendChild(tituloWrap);
      cabecalho.appendChild(dirControles);
      const corpo = document.createElement("div");
      let minimizado = false;
      btnMin.onclick = () => {
        minimizado = !minimizado;
        corpo.style.display = minimizado ? "none" : "block";
        btnMin.textContent = minimizado ? "+" : "−";
      };
      const statusBox = document.createElement("div");
      statusBox.id = "char-autografos-status";
      statusBox.textContent = "Verificando estatísticas iniciais...";
      statusBox.style.cssText = [
        "background:#232836",
        "border:1px solid #394157",
        "border-left:3px solid #a78bfa",
        "border-radius:7px",
        "padding:6px 9px",
        "margin-bottom:8px",
        "font-size:11px",
        "font-weight:600",
        "color:#ffffff"
      ].join(";");
      const resumoGrid = document.createElement("div");
      resumoGrid.style.cssText = "display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:6px;";
      const cardColetados = document.createElement("div");
      cardColetados.style.cssText = "background:#232836;border:1px solid #394157;border-radius:7px;padding:7px 8px;text-align:center;";
      cardColetados.innerHTML = `
            <strong id="char-autografos-contador" style="display:block;font-size:16px;color:#34d399;">0</strong>
            <span style="font-size:10px;color:#d1d5db;">Coletados na sessão</span>
        `;
      const cardLivros = document.createElement("div");
      cardLivros.style.cssText = "background:#232836;border:1px solid #394157;border-radius:7px;padding:7px 8px;text-align:center;";
      cardLivros.innerHTML = `
            <strong id="char-autografos-livros" style="display:block;font-size:16px;color:#7dd3fc;">—</strong>
            <span style="font-size:10px;color:#d1d5db;">Livros detectados</span>
        `;
      resumoGrid.appendChild(cardColetados);
      resumoGrid.appendChild(cardLivros);
      const cardTotais = document.createElement("div");
      cardTotais.style.cssText = "background:#232836;border:1px solid #394157;border-radius:7px;padding:7px 8px;margin-bottom:8px;text-align:center;";
      cardTotais.innerHTML = `
            <strong id="char-autografos-totais" style="display:block;font-size:16px;color:#fbbf24;">—</strong>
            <span style="font-size:10px;color:#d1d5db;">Autógrafos totais do personagem</span>
        `;
      const linhaBotoesPrincipais = document.createElement("div");
      linhaBotoesPrincipais.style.cssText = "display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:6px;";
      const btnIniciar = document.createElement("button");
      btnIniciar.id = "char-autografos-btn-iniciar";
      btnIniciar.type = "button";
      btnIniciar.textContent = "Iniciar";
      btnIniciar.style.cssText = [
        "padding:7px 10px",
        "cursor:pointer",
        "background:#047857",
        "color:#ecfdf5",
        "border:1px solid #10b981",
        "border-radius:7px",
        "font-size:12px",
        "font-weight:700"
      ].join(";");
      const btnParar = document.createElement("button");
      btnParar.id = "char-autografos-btn-parar";
      btnParar.type = "button";
      btnParar.textContent = "Parar";
      btnParar.disabled = true;
      btnParar.style.cssText = [
        "padding:7px 10px",
        "cursor:pointer",
        "background:#7f1d1d",
        "color:#fef2f2",
        "border:1px solid #ef4444",
        "border-radius:7px",
        "font-size:12px",
        "font-weight:700",
        "opacity:0.55"
      ].join(";");
      linhaBotoesPrincipais.appendChild(btnIniciar);
      linhaBotoesPrincipais.appendChild(btnParar);
      const btnLimparBloqueados = document.createElement("button");
      btnLimparBloqueados.type = "button";
      btnLimparBloqueados.textContent = "Limpar chars bloqueados";
      btnLimparBloqueados.style.cssText = [
        "width:100%",
        "padding:5px 9px",
        "margin-bottom:8px",
        "cursor:pointer",
        "background:#282f40",
        "color:#e5e7eb",
        "border:1px solid #454f69",
        "border-radius:7px",
        "font-size:11px",
        "font-weight:600"
      ].join(";");
      const logArea = document.createElement("textarea");
      logArea.id = "char-autografos-log";
      logArea.readOnly = true;
      logArea.placeholder = "Log das coletas em segundo plano...";
      logArea.style.cssText = [
        "width:100%",
        "height:105px",
        "background:#232733",
        "color:#f3f4f6",
        "border:1px solid #444c61",
        "border-radius:7px",
        "padding:6px 8px",
        "font-size:11px",
        'font-family:"Segoe UI",Arial,sans-serif',
        "box-sizing:border-box",
        "resize:vertical"
      ].join(";");
      const tituloLogLivros = document.createElement("div");
      tituloLogLivros.textContent = "Livros (ID e 1º uso)";
      tituloLogLivros.style.cssText = [
        "margin-top:8px",
        "margin-bottom:4px",
        "font-size:10px",
        "font-weight:700",
        "letter-spacing:0.3px",
        "color:#c4b5fd",
        "text-transform:uppercase"
      ].join(";");
      const logLivrosArea = document.createElement("textarea");
      logLivrosArea.id = "char-autografos-log-livros";
      logLivrosArea.readOnly = true;
      logLivrosArea.textContent = "Nenhum livro utilizado ainda.";
      logLivrosArea.style.cssText = [
        "width:100%",
        "height:56px",
        "background:#1e2330",
        "color:#e5e7eb",
        "border:1px solid #394157",
        "border-radius:7px",
        "padding:6px 8px",
        "font-size:11px",
        'font-family:"Segoe UI",Arial,sans-serif',
        "box-sizing:border-box",
        "resize:vertical"
      ].join(";");
      const rodapeAssinatura = document.createElement("div");
      rodapeAssinatura.textContent = "Criado por Arcilio";
      rodapeAssinatura.style.cssText = [
        "margin-top:8px",
        "text-align:center",
        "font-size:10px",
        "font-weight:600",
        "color:#9ca3af",
        "letter-spacing:0.3px"
      ].join(";");
      btnIniciar.onclick = () => {
        if (continuaColeta) return;
        iniciarLoopColeta();
      };
      btnParar.onclick = () => {
        if (!continuaColeta) return;
        continuaColeta = false;
        salvarResumoAutografosSessao(autografosColetadosSessao);
        btnParar.disabled = true;
        btnParar.style.opacity = "0.55";
        atualizarStatusUI("Parando coleta...", "#f59e0b");
        registrarLog("Parada solicitada pelo usuário...");
      };
      btnLimparBloqueados.onclick = () => {
        localStorage.removeItem(KEY_BLOCKED_CHARS);
        registrarLog('Lista "chars-block-itens" limpa com sucesso.');
        atualizarStatusUI("Lista de chars bloqueados limpa.", "#7dd3fc");
      };
      corpo.appendChild(statusBox);
      corpo.appendChild(resumoGrid);
      corpo.appendChild(cardTotais);
      corpo.appendChild(linhaBotoesPrincipais);
      corpo.appendChild(btnLimparBloqueados);
      corpo.appendChild(logArea);
      corpo.appendChild(tituloLogLivros);
      corpo.appendChild(logLivrosArea);
      corpo.appendChild(rodapeAssinatura);
      painel.appendChild(cabecalho);
      painel.appendChild(corpo);
      alvoMontagem.appendChild(painel);
      await verificarAutografosTotaisInicial();
      await detectarQuantidadeLivros();
      if (document.getElementById("char-coletor-autografos-painel")) {
        atualizarStatusUI("Pronto para coletar autógrafos em segundo plano.", "#a78bfa");
      }
    }
    function iniciarSegundoPlano() {
      iniciarObservadorNotificacoesAutografos();
    }
    function desmontar() {
      continuaColeta = false;
      const painel = document.getElementById("char-coletor-autografos-painel");
      if (painel && painel.parentNode) {
        painel.parentNode.removeChild(painel);
      }
      instanciaAtiva = null;
    }
    function montar(opcoes = {}) {
      desmontar();
      onFecharCallback = typeof opcoes.onFechar === "function" ? opcoes.onFechar : null;
      const alvoMontagem = document.body || document.documentElement;
      if (!alvoMontagem) return null;
      iniciarObservadorNotificacoesAutografos();
      criarPainelColetorAutografos();
      const controlador = {
        desmontar() {
          desmontar();
        }
      };
      instanciaAtiva = controlador;
      return controlador;
    }
    return {
      id: "char-coletor-autografos",
      nome: "Char - Coletor de autógrafos",
      descricao: "Coleta autógrafos automaticamente em segundo plano, controlando cooldown individual por livro e exibindo marcos de conquistas.",
      corDestaque: "#a78bfa",
      iniciarSegundoPlano,
      montar,
      desmontar
    };
  }

  // src/modules/char-interacao.js
  function criarModuloCharInteracao() {
    let onFecharCallback = null;
    let instanciaAtiva = null;
    const DELAY_NAVEGACAO_MIN_MS = 950;
    const DELAY_NAVEGACAO_MAX_MS = 1650;
    const DELAY_POST_INTERACAO_MIN_MS = 1550;
    const DELAY_POST_INTERACAO_MAX_MS = 2450;
    const DELAY_LEITURA_PAGINAS_MIN_MS = 1300;
    const DELAY_LEITURA_PAGINAS_MAX_MS = 2100;
    const MAX_INTERACOES_POR_CHAR = 4;
    const KEY_AUTO_RELACOES = "popmundo_interacao_auto_relacoes_v1";
    const KEY_FORCAR_SHOW_100 = "popmundo_interacao_forcar_100_v1";
    const KEY_RESUMO_RELACOES = "popmundo_interacao_resumo_relacoes_v1";
    const INTERACOES_POPMUNDO = {
      friendly: [
        { id: 158, name: "Dançar o fish slapping" },
        { id: 69, name: "Contar segredos" },
        { id: 70, name: "Dar uma volta" },
        { id: 18, name: "Brincar com" },
        { id: 44, name: "Fazer massagem" },
        { id: 60, name: "High Five" },
        { id: 67, name: "Queda de braço" },
        { id: 66, name: "Trançar o cabelo" },
        { id: 63, name: "Tapinha nas costas" },
        { id: 1, name: "Cumprimentar" },
        { id: 3, name: "Conversar" },
        { id: 5, name: "Fazer graça" },
        { id: 65, name: "Fofocar" },
        { id: 51, name: "Consolar" },
        { id: 57, name: "Fraternizar" },
        { id: 68, name: "Dar conselhos" },
        { id: 62, name: "Dizer o que pensa" },
        { id: 34, name: "Ter uma discussão profunda" },
        { id: 55, name: "Aperto de mão" },
        { id: 59, name: "Passar um tempo junto" },
        { id: 8, name: "Abraçar" },
        { id: 56, name: "Beijar o rosto" },
        { id: 21, name: "Cantar para" },
        { id: 4, name: "Contar piada" },
        { id: 24, name: "Ligar para papear" },
        { id: 171, name: "Ligar para agradecer" },
        { id: 26, name: "Passar trote" },
        { id: 121, name: "Fofocar ao telefone" },
        { id: 58, name: "Mandar foto engraçada por MMS" },
        { id: 61, name: "Mandar mensagem no celular" },
        { id: 98, name: "Falar sobre hobbies" },
        { id: 99, name: "Esconde-esconde" },
        { id: 93, name: "Pegar no colo" },
        { id: 95, name: "Trocar as fraldas" },
        { id: 6, name: "Gugu-dadá" },
        { id: 96, name: "Cantar uma canção de ninar" },
        { id: 103, name: "Beijinho na testa" },
        { id: 91, name: "Olhar" },
        { id: 90, name: "Balbuciar" },
        { id: 92, name: "Sorrir alegremente" },
        { id: 33, name: "Fazer uma mágica divertida" }
      ],
      romance: [
        { id: 10, name: "Beijar apaixonadamente" },
        { id: 77, name: "Dizer eu amo você" },
        { id: 20, name: "Dar uns tapinhas..." },
        { id: 76, name: "Contar piada safada" },
        { id: 30, name: "Acariciar" },
        { id: 9, name: "Beijar" },
        { id: 75, name: "Louvar" },
        { id: 161, name: "Piscar" },
        { id: 14, name: "Elogiar" },
        { id: 71, name: "Você vem sempre aqui?" },
        { id: 13, name: "Rapidinha" },
        { id: 64, name: "Envolver" },
        { id: 12, name: "Fazer cócegas" },
        { id: 165, name: "Ligação Romântica" },
        { id: 25, name: "Ligação safadinha" },
        { id: 74, name: "Flertar por SMS" },
        { id: 73, name: "Ligar para flertar" },
        { id: 19, name: "Sexo tântrico" },
        { id: 11, name: "Fazer amor" },
        { id: 164, name: "Desfrutar do Kobe Sutra" }
      ]
    };
    function lerValor(chave, padrao) {
      try {
        if (typeof GM_getValue === "function") {
          const val = GM_getValue(chave, null);
          if (val !== null && val !== void 0) return val;
        }
      } catch (e) {
      }
      try {
        const ls = localStorage.getItem(chave);
        if (ls !== null) return ls;
      } catch (e) {
      }
      return padrao;
    }
    function gravarValor(chave, valor) {
      try {
        if (typeof GM_setValue === "function") {
          GM_setValue(chave, valor);
        }
      } catch (e) {
      }
      try {
        localStorage.setItem(chave, valor);
      } catch (e) {
      }
    }
    function sleep2(ms) {
      return new Promise((resolve) => setTimeout(resolve, ms));
    }
    function tempoHumanoAleatorio(minMs, maxMs) {
      const min = Math.max(300, Number(minMs) || DELAY_NAVEGACAO_MIN_MS);
      const max = Math.max(min + 100, Number(maxMs) || DELAY_NAVEGACAO_MAX_MS);
      return Math.floor(min + Math.random() * (max - min + 1));
    }
    async function aguardarRitmoHumano(minMs = DELAY_NAVEGACAO_MIN_MS, maxMs = DELAY_NAVEGACAO_MAX_MS) {
      await sleep2(tempoHumanoAleatorio(minMs, maxMs));
    }
    function parseHTML2(html) {
      return new DOMParser().parseFromString(html, "text/html");
    }
    function limparTexto2(el) {
      return el ? el.textContent.replace(/\s+/g, " ").trim() : "";
    }
    function coletarDadosFormulario(doc, form, valoresExtras = {}) {
      const body = new URLSearchParams();
      const campos = form.querySelectorAll("input, select, textarea");
      campos.forEach((el) => {
        const nome = el.getAttribute("name");
        if (!nome || el.disabled) return;
        const tipo = String(el.getAttribute("type") || "").toLowerCase();
        if ((tipo === "checkbox" || tipo === "radio") && !el.checked) return;
        if (tipo === "submit" || tipo === "button" || tipo === "image" || tipo === "reset") return;
        if (el.tagName === "SELECT" && el.multiple) {
          Array.from(el.selectedOptions || []).forEach((opt) => {
            body.append(nome, opt.value ?? "");
          });
          return;
        }
        body.set(nome, el.value ?? "");
      });
      const camposOcultos = [
        "__EVENTTARGET",
        "__EVENTARGUMENT",
        "__VIEWSTATE",
        "__VIEWSTATEGENERATOR",
        "__EVENTVALIDATION"
      ];
      camposOcultos.forEach((nome) => {
        const el = doc.querySelector(`input[name="${nome}"]`);
        if (el && !body.has(nome)) {
          body.set(nome, el.value || "");
        }
      });
      Object.entries(valoresExtras).forEach(([chave, val]) => {
        if (chave) body.set(chave, val);
      });
      return body;
    }
    function resolverReferrerValido(referrerUrl) {
      try {
        const candidato = referrerUrl || window.location.href;
        const u = new URL(candidato, window.location.href);
        if (u.origin === window.location.origin) {
          return u.href;
        }
      } catch (e) {
      }
      return window.location.href;
    }
    async function buscarPaginaComUrlBackground(url, referrerUrl) {
      const ref = resolverReferrerValido(referrerUrl);
      const res = await fetch(url, {
        method: "GET",
        credentials: "include",
        referrer: ref,
        referrerPolicy: "strict-origin-when-cross-origin",
        headers: {
          "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"
        }
      });
      if (!res.ok) {
        throw new Error(`Falha ao abrir página (HTTP ${res.status})`);
      }
      const html = await res.text();
      return { html, urlFinal: res.url || url };
    }
    async function enviarFormularioBackground(url, body, referrerUrl) {
      const ref = resolverReferrerValido(referrerUrl);
      const res = await fetch(url, {
        method: "POST",
        credentials: "include",
        referrer: ref,
        referrerPolicy: "strict-origin-when-cross-origin",
        headers: {
          "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body: body.toString()
      });
      if (!res.ok) {
        throw new Error(`Falha ao enviar ação (HTTP ${res.status})`);
      }
      const html = await res.text();
      return { html, urlFinal: res.url || url };
    }
    let charAtualInteracao = null;
    let logInteracaoIdx = 0;
    let inicializarMotorInteracaoRodou = false;
    let leituraPreviaEmAndamento = false;
    let execucaoInteracoesEmAndamento = false;
    let execucaoAbortada = false;
    let controleSaidaRelacoesInstalado = false;
    let veioDaPaginaRelacoes = false;
    function ehRotaRelacoes(urlOuPath) {
      const texto = String(urlOuPath || "");
      return /\/World\/Popmundo\.aspx\/Character\/Relations/i.test(texto) || /\/Character\/Relations(?:\/|$|\?|#)/i.test(texto);
    }
    function fecharCharInteracaoStandalone() {
      execucaoAbortada = true;
      execucaoInteracoesEmAndamento = false;
      pararInteracaoFlag();
      removerPainelCharInteracao();
    }
    function verificarSaidaPaginaRelacoes(proximaUrl) {
      const pathnameAtual = window.location.pathname || "";
      const estavaEmRelacoes = ehRotaRelacoes(pathnameAtual) || veioDaPaginaRelacoes;
      if (!estavaEmRelacoes) return false;
      if (proximaUrl) {
        try {
          const urlObj = new URL(proximaUrl, window.location.href);
          if (!ehRotaRelacoes(urlObj.pathname)) {
            fecharCharInteracaoStandalone();
            return true;
          }
        } catch (e) {
          if (!ehRotaRelacoes(proximaUrl)) {
            fecharCharInteracaoStandalone();
            return true;
          }
        }
        return false;
      }
      if (!ehRotaRelacoes(pathnameAtual)) {
        fecharCharInteracaoStandalone();
        return true;
      }
      return false;
    }
    function instalarControleSaidaRelacoes() {
      if (controleSaidaRelacoesInstalado) return;
      controleSaidaRelacoesInstalado = true;
      if (ehRotaRelacoes(window.location.pathname)) {
        veioDaPaginaRelacoes = true;
      }
      document.addEventListener("click", (evt) => {
        if (!veioDaPaginaRelacoes && !ehRotaRelacoes(window.location.pathname)) return;
        const link = evt.target && evt.target.closest ? evt.target.closest("a[href]") : null;
        if (!link) return;
        const href = link.getAttribute("href") || "";
        if (!href || href.startsWith("#") || /^javascript:/i.test(href)) return;
        verificarSaidaPaginaRelacoes(href);
      }, true);
      const originalPushState = history.pushState;
      history.pushState = function(...args) {
        const res = originalPushState.apply(this, args);
        verificarSaidaPaginaRelacoes(args[2] || window.location.href);
        return res;
      };
      const originalReplaceState = history.replaceState;
      history.replaceState = function(...args) {
        const res = originalReplaceState.apply(this, args);
        verificarSaidaPaginaRelacoes(args[2] || window.location.href);
        return res;
      };
      window.addEventListener("popstate", () => {
        verificarSaidaPaginaRelacoes(window.location.href);
      });
      window.addEventListener("hashchange", () => {
        verificarSaidaPaginaRelacoes(window.location.href);
      });
    }
    function atualizarEstadoBotaoPararInteracoes() {
      const btn = document.getElementById("char-interacao-btn-parar");
      if (!btn) return;
      const ativo = isInteracaoIniciada() || execucaoInteracoesEmAndamento;
      btn.disabled = !ativo;
      if (ativo) {
        btn.style.opacity = "1";
        btn.style.cursor = "pointer";
        btn.style.background = "#7f1d1d";
        btn.style.color = "#fef2f2";
        btn.style.borderColor = "#ef4444";
      } else {
        btn.style.opacity = "0.45";
        btn.style.cursor = "not-allowed";
        btn.style.background = "#2a2026";
        btn.style.color = "#9ca3af";
        btn.style.borderColor = "#4b363d";
      }
    }
    function atualizarEstadoBotaoIniciarGui(emExecucao) {
      const btnStart = document.getElementById("interact-script-start");
      if (!btnStart) return;
      btnStart.disabled = Boolean(emExecucao);
      btnStart.textContent = emExecucao ? 'Script em execução, aguarde ou clique em "Parar interações"...' : "Iniciar";
    }
    function extrairCharIdDeDocOuUrl(docRoot, urlStr) {
      const root = docRoot || document;
      const fonteUrl = urlStr || (root === document ? window.location.href || "" : "");
      const mUrl = fonteUrl.match(/\/Character\/(?:Relations\/)?(\d+)(?:$|[?#])/i);
      if (mUrl && mUrl[1]) {
        return String(mUrl[1]).trim();
      }
      const idHolder = root.querySelector(".idHolder");
      const txtHolder = idHolder ? limparTexto2(idHolder) : "";
      if (/^\d+$/.test(txtHolder)) {
        return txtHolder.trim();
      }
      const linksRelMenu = Array.from(root.querySelectorAll('a[href*="/World/Popmundo.aspx/Character/Relations/"]'));
      for (const a of linksRelMenu) {
        const hrefRel = a.getAttribute("href") || "";
        const mRel = hrefRel.match(/\/Character\/Relations\/(\d+)(?:$|[?#])/i);
        if (mRel && mRel[1]) {
          return String(mRel[1]).trim();
        }
      }
      const linkCharMenu = root.querySelector('#mnuCharacter a[href*="/World/Popmundo.aspx/Character/"], a[href*="/World/Popmundo.aspx/Character/"]');
      if (linkCharMenu) {
        const hrefChar = linkCharMenu.getAttribute("href") || "";
        const mMenu = hrefChar.match(/\/Character\/(\d+)(?:$|[?#])/i);
        if (mMenu && mMenu[1]) {
          return String(mMenu[1]).trim();
        }
      }
      return null;
    }
    function obterCharAtualInteracao(docRoot, urlStr) {
      const detectado = extrairCharIdDeDocOuUrl(docRoot, urlStr);
      if (detectado) {
        charAtualInteracao = String(detectado).trim();
        gravarValor("popmundo_interacao_currentCharacterId", charAtualInteracao);
        return charAtualInteracao;
      }
      if (!charAtualInteracao) {
        const salvo = lerValor("popmundo_interacao_currentCharacterId", null);
        if (salvo && String(salvo) !== "null") {
          charAtualInteracao = String(salvo).trim();
        }
      }
      return charAtualInteracao;
    }
    function normalizarPrioridade(valor) {
      const limpo = String(valor || "").trim().toLowerCase();
      if (limpo === "friendly" || limpo === "amizade") return "friendly";
      if (limpo === "romance" || limpo === "amor") return "romance";
      if (limpo === "skip" || limpo === "pular") return "skip";
      return null;
    }
    function rotuloPrioridade(valor) {
      const norm = normalizarPrioridade(valor);
      if (norm === "friendly") return "amizade";
      if (norm === "romance") return "amor";
      if (norm === "skip") return "pular";
      return "";
    }
    function obterPreferenciaCharInteracao(targetUserId, charIdOverride) {
      const charId = String(charIdOverride || obterCharAtualInteracao() || "default").trim();
      const uid = String(targetUserId).trim();
      const chavesCandidatas = [
        `${charId}-interact-${uid}`,
        `default-interact-${uid}`
      ];
      for (const chave of chavesCandidatas) {
        try {
          if (typeof GM_getValue === "function") {
            const gmVal = normalizarPrioridade(GM_getValue(chave, null));
            if (gmVal) {
              if (chave !== `${charId}-interact-${uid}` && charId !== "default") {
                gravarPreferenciaCharInteracao(uid, gmVal, charId);
              }
              return gmVal;
            }
          }
        } catch (e) {
        }
        try {
          const lsVal = normalizarPrioridade(localStorage.getItem(chave));
          if (lsVal) {
            if (chave !== `${charId}-interact-${uid}` && charId !== "default") {
              gravarPreferenciaCharInteracao(uid, lsVal, charId);
            }
            return lsVal;
          }
        } catch (e) {
        }
        const direto = normalizarPrioridade(lerValor(chave, null));
        if (direto) {
          if (chave !== `${charId}-interact-${uid}` && charId !== "default") {
            gravarPreferenciaCharInteracao(uid, direto, charId);
          }
          return direto;
        }
      }
      return null;
    }
    function gravarPreferenciaCharInteracao(targetUserId, valor, charIdOverride) {
      const normalizado = normalizarPrioridade(valor);
      if (!normalizado) return;
      const charId = String(charIdOverride || obterCharAtualInteracao() || "default").trim();
      const uid = String(targetUserId).trim();
      const chave = `${charId}-interact-${uid}`;
      gravarValor(chave, normalizado);
      try {
        localStorage.setItem(chave, normalizado);
      } catch (e) {
      }
      try {
        if (typeof GM_setValue === "function") {
          GM_setValue(chave, normalizado);
        }
      } catch (e) {
      }
    }
    function chaveEscopoChar(baseKey, charIdOverride) {
      const cid = String(charIdOverride || obterCharAtualInteracao() || "default").trim();
      return `${baseKey}_${cid}`;
    }
    function isInteracaoIniciada() {
      const val = localStorage.getItem("interactScriptStarted");
      return val === "true" || val === "1";
    }
    function iniciarInteracaoFlag(totalGeral, charIdOverride) {
      const cid = String(charIdOverride || obterCharAtualInteracao() || "default").trim();
      localStorage.removeItem(chaveEscopoChar("popmundo_interacao_finalizado_msg", cid));
      localStorage.setItem("interactScriptStarted", "true");
      localStorage.setItem("popmundo_interacao_processados_acumulado", "0");
      localStorage.setItem("popmundo_interacao_ultima_pagina_contada", "");
      if (typeof totalGeral === "number" && totalGeral > 0) {
        localStorage.setItem(chaveEscopoChar("popmundo_interacao_total_geral", cid), String(totalGeral));
      }
      atualizarEstadoBotaoPararInteracoes();
    }
    function pararInteracaoFlag(charIdOverride) {
      const cid = String(charIdOverride || obterCharAtualInteracao() || "default").trim();
      localStorage.removeItem("interactScriptStarted");
      localStorage.removeItem("interactScriptPage");
      localStorage.removeItem("popmundo_interacao_progresso");
      localStorage.removeItem("popmundo_interacao_processados_acumulado");
      localStorage.removeItem("popmundo_interacao_total_geral");
      localStorage.removeItem(chaveEscopoChar("popmundo_interacao_total_geral", cid));
      localStorage.removeItem("popmundo_interacao_ultima_pagina_contada");
      localStorage.removeItem("interact-moved-target");
      localStorage.removeItem("interact-moved-loc");
      atualizarEstadoBotaoPararInteracoes();
    }
    function salvarProgressoInteracao(atual, total) {
      localStorage.setItem("popmundo_interacao_progresso", JSON.stringify({
        atual: Number(atual) || 0,
        total: Number(total) || 0
      }));
    }
    function lerProgressoInteracao() {
      try {
        const raw = localStorage.getItem("popmundo_interacao_progresso");
        if (!raw) return { atual: 0, total: 0 };
        const parsed = JSON.parse(raw);
        return {
          atual: Number(parsed.atual) || 0,
          total: Number(parsed.total) || 0
        };
      } catch (e) {
        return { atual: 0, total: 0 };
      }
    }
    function salvarResumoListaRelacoes(resumo, charIdOverride) {
      const cid = String(charIdOverride || resumo && resumo.charId || obterCharAtualInteracao() || "default").trim();
      const payload = Object.assign({}, resumo, { charId: cid });
      const chave = chaveEscopoChar(KEY_RESUMO_RELACOES, cid);
      gravarValor(chave, JSON.stringify(payload));
      try {
        localStorage.setItem(chave, JSON.stringify(payload));
      } catch (e) {
      }
    }
    function lerResumoListaRelacoes(charIdOverride) {
      try {
        const cid = String(charIdOverride || obterCharAtualInteracao() || "default").trim();
        const chave = chaveEscopoChar(KEY_RESUMO_RELACOES, cid);
        const raw = lerValor(chave, null) || localStorage.getItem(chave);
        if (!raw || raw === "null") return null;
        const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
        if (!parsed || typeof parsed !== "object") return null;
        const idsChars = Array.isArray(parsed.idsChars) ? parsed.idsChars.map(Number).filter(Boolean) : [];
        const baseCounts = idsChars.length > 0 ? calcularTotaisPorIds(idsChars, cid) : {
          charId: cid,
          idsChars: [],
          totalChars: Number(parsed.totalChars) || 0,
          friendly: Number(parsed.friendly) || 0,
          romance: Number(parsed.romance) || 0,
          skip: Number(parsed.skip) || 0
        };
        return baseCounts;
      } catch (e) {
        return null;
      }
    }
    function extrairPrioridadeNaLinha(tr, charId) {
      if (!tr) return null;
      const sel = tr.querySelector("select.interaction-type, select[data-id]");
      if (sel) {
        const valDireto = normalizarPrioridade(sel.value);
        if (valDireto) return valDireto;
        const optSelected = sel.querySelector("option[selected]");
        if (optSelected) {
          const valOpt = normalizarPrioridade(optSelected.value || optSelected.textContent);
          if (valOpt) return valOpt;
        }
      }
      const selectsLinha = Array.from(tr.querySelectorAll("select"));
      for (const s of selectsLinha) {
        const opcoes = Array.from(s.options).map((o) => (o.value || o.textContent || "").trim().toLowerCase());
        if (opcoes.includes("friendly") || opcoes.includes("amizade") || opcoes.includes("romance") || opcoes.includes("amor") || opcoes.includes("skip") || opcoes.includes("pular")) {
          const valS = normalizarPrioridade(s.value);
          if (valS) return valS;
          const optSel = s.querySelector("option[selected]");
          if (optSel) {
            const valO = normalizarPrioridade(optSel.value || optSel.textContent);
            if (valO) return valO;
          }
        }
      }
      let uid = 0;
      tr.querySelectorAll('a[href*="/Character/"]').forEach((a) => {
        const href = a.getAttribute("href") || "";
        if (/\/Character\/Relations\//i.test(href)) return;
        const m = href.match(/\/Character\/(\d+)(?:$|[?#])/i);
        if (m && m[1]) uid = Number(m[1]);
      });
      if (!uid && sel && sel.getAttribute("data-id")) {
        uid = Number(sel.getAttribute("data-id")) || 0;
      }
      if (uid) {
        return obterPreferenciaCharInteracao(uid, charId);
      }
      return null;
    }
    function extrairItensRelacoesDaTabela(docRoot, charId) {
      const root = docRoot || document;
      const idEfetivo = String(charId || obterCharAtualInteracao(root) || "default").trim();
      const itens = [];
      const vistos = /* @__PURE__ */ new Set();
      const tabelas = Array.from(root.querySelectorAll("table.data"));
      for (const tabela of tabelas) {
        if (tabela.id === "batutu-output") continue;
        tabela.querySelectorAll("tbody tr").forEach((tr) => {
          if (tr.id === "batutu-output" || tr.closest("#batutu-output")) return;
          let uid = 0;
          tr.querySelectorAll('a[href*="/Character/"]').forEach((a) => {
            const href = a.getAttribute("href") || "";
            if (/\/Character\/Relations\//i.test(href)) return;
            const m = href.match(/\/Character\/(\d+)(?:$|[?#])/i);
            if (m && m[1]) {
              uid = Number(m[1]);
            }
          });
          const sel = tr.querySelector("select.interaction-type[data-id], select[data-id]");
          if (!uid && sel && sel.getAttribute("data-id")) {
            uid = Number(sel.getAttribute("data-id")) || 0;
          }
          if (!uid) return;
          const chave = String(uid);
          if (vistos.has(chave)) return;
          vistos.add(chave);
          const prioridade = extrairPrioridadeNaLinha(tr, idEfetivo);
          if (prioridade) {
            gravarPreferenciaCharInteracao(uid, prioridade, idEfetivo);
          }
          itens.push({
            id: uid,
            chave,
            prioridade: prioridade || obterPreferenciaCharInteracao(uid, idEfetivo) || null
          });
        });
      }
      return itens;
    }
    function extrairIdsCharsDaTabela(docRoot) {
      return extrairItensRelacoesDaTabela(docRoot).map((item) => item.id).filter(Boolean);
    }
    function sincronizarPrioridadesDoDocumentoNaMemoria(docRoot, charId) {
      extrairItensRelacoesDaTabela(docRoot, charId);
    }
    function calcularTotaisPorItens(itens, charId) {
      const idEfetivo = String(charId || obterCharAtualInteracao() || "default").trim();
      let friendly = 0;
      let romance = 0;
      let skip = 0;
      const idsChars = [];
      itens.forEach((item) => {
        const uid = Number(item.id) || 0;
        if (uid && !idsChars.includes(uid)) {
          idsChars.push(uid);
        }
        const pref = normalizarPrioridade(item.prioridade) || (uid ? obterPreferenciaCharInteracao(uid, idEfetivo) : null);
        if (pref === "friendly") friendly++;
        else if (pref === "romance") romance++;
        else if (pref === "skip") skip++;
      });
      return {
        charId: idEfetivo,
        idsChars,
        totalChars: idsChars.length > 0 ? idsChars.length : itens.length,
        friendly,
        romance,
        skip
      };
    }
    function calcularTotaisPorIds(idsChars, charId) {
      const itens = (idsChars || []).map((uid) => ({
        id: Number(uid) || 0,
        prioridade: obterPreferenciaCharInteracao(uid, charId)
      }));
      return calcularTotaisPorItens(itens, charId);
    }
    function contarCategoriasRelacionamentos() {
      const charAtual = String(obterCharAtualInteracao(document, window.location.href) || "default").trim();
      const resumoSalvo = lerResumoListaRelacoes(charAtual);
      if (resumoSalvo && resumoSalvo.charId === charAtual && resumoSalvo.totalChars > 0) {
        return resumoSalvo;
      }
      const itensTabela = extrairItensRelacoesDaTabela(document, charAtual);
      if (itensTabela.length > 0) {
        sincronizarPrioridadesDoDocumentoNaMemoria(document, charAtual);
        const calculado = calcularTotaisPorItens(itensTabela, charAtual);
        salvarResumoListaRelacoes(calculado, charAtual);
        return calculado;
      }
      return {
        charId: charAtual,
        idsChars: [],
        totalChars: 0,
        friendly: 0,
        romance: 0,
        skip: 0
      };
    }
    function obterTotalGeralInteracao() {
      const charAtual = String(obterCharAtualInteracao(document, window.location.href) || "default").trim();
      const salvoTotal = Number(localStorage.getItem(chaveEscopoChar("popmundo_interacao_total_geral", charAtual)) || 0);
      const counts = contarCategoriasRelacionamentos();
      if (counts.totalChars > 0) {
        return counts.totalChars;
      }
      return salvoTotal;
    }
    function atualizarJanelaStatusInteracao(mensagemCustomizada) {
      const statusEl = document.getElementById("char-interacao-status-texto");
      const contadoresEl = document.getElementById("char-interacao-contadores-texto");
      atualizarEstadoBotaoPararInteracoes();
      if (!statusEl && !contadoresEl) return;
      const prog = lerProgressoInteracao();
      const counts = contarCategoriasRelacionamentos();
      const totalGeral = obterTotalGeralInteracao() || counts.totalChars || prog.total || 0;
      if (statusEl) {
        if (mensagemCustomizada) {
          statusEl.textContent = mensagemCustomizada;
          statusEl.style.color = "#7dd3fc";
        } else if (!isInteracaoIniciada() && !execucaoInteracoesEmAndamento) {
          const charStatus = String(obterCharAtualInteracao(document, window.location.href) || "default").trim();
          const foiFinalizado = localStorage.getItem(chaveEscopoChar("popmundo_interacao_finalizado_msg", charStatus)) === "1";
          if (foiFinalizado) {
            statusEl.textContent = "Script finalizado";
            statusEl.style.color = "#34d399";
          } else {
            statusEl.textContent = "Interação ainda não iniciada";
            statusEl.style.color = "#e5e7eb";
          }
        } else {
          const atual = Math.min(prog.atual, totalGeral > 0 ? totalGeral : prog.atual);
          statusEl.textContent = `Andamento: ${atual}/${totalGeral}`;
          statusEl.style.color = "#34d399";
        }
      }
      if (contadoresEl) {
        contadoresEl.innerHTML = [
          `<div style="margin-bottom:4px;"><strong style="color:#cbd5e1;">Total na lista:</strong> ${counts.totalChars}</div>`,
          `<div style="margin-bottom:3px;"><strong style="color:#7dd3fc;">amizade:</strong> ${counts.friendly}</div>`,
          `<div style="margin-bottom:3px;"><strong style="color:#f472b6;">amor:</strong> ${counts.romance}</div>`,
          `<div><strong style="color:#fde68a;">pular:</strong> ${counts.skip}</div>`
        ].join("");
      }
    }
    function criarJanelaStatusInteracaoDireita(alvoMontagem) {
      if (document.getElementById("char-interacao-status-painel")) {
        atualizarJanelaStatusInteracao();
        return true;
      }
      const painel = document.createElement("div");
      painel.id = "char-interacao-status-painel";
      painel.style.cssText = [
        "position:fixed",
        "top:16px",
        "right:16px",
        "z-index:2147483647",
        "width:280px",
        "max-width:calc(100vw - 32px)",
        "background:#181b22",
        "color:#ffffff",
        "border:1px solid #3c4459",
        "border-radius:12px",
        "padding:12px 13px",
        'font-family:"Segoe UI",Arial,sans-serif',
        "font-size:12px",
        "box-shadow:0 10px 24px rgba(0,0,0,0.5)",
        "box-sizing:border-box"
      ].join(";");
      const cabecalho = document.createElement("div");
      cabecalho.style.cssText = [
        "display:flex",
        "align-items:center",
        "justify-content:space-between",
        "gap:8px",
        "padding-bottom:8px",
        "margin-bottom:10px",
        "border-bottom:1px solid #2e3547"
      ].join(";");
      const tituloWrap = document.createElement("div");
      tituloWrap.style.cssText = "display:flex;align-items:center;gap:7px;";
      const dot = document.createElement("span");
      dot.style.cssText = [
        "width:9px",
        "height:9px",
        "border-radius:50%",
        "background:#f472b6",
        "flex-shrink:0"
      ].join(";");
      const titulo = document.createElement("span");
      titulo.textContent = "Char - Interação";
      titulo.style.cssText = "font-size:13px;font-weight:700;color:#ffffff;";
      const dirControles = document.createElement("div");
      dirControles.style.cssText = "display:flex;align-items:center;gap:5px;flex-shrink:0;";
      const btnMin = document.createElement("button");
      btnMin.type = "button";
      btnMin.textContent = "−";
      btnMin.title = "Minimizar ou expandir janela de status";
      btnMin.style.cssText = [
        "width:26px",
        "height:24px",
        "display:inline-flex",
        "align-items:center",
        "justify-content:center",
        "background:#2b303d",
        "color:#ffffff",
        "border:1px solid #3c4354",
        "border-radius:6px",
        "font-size:12px",
        "font-weight:700",
        "cursor:pointer"
      ].join(";");
      const btnFechar = document.createElement("button");
      btnFechar.type = "button";
      btnFechar.textContent = "×";
      btnFechar.title = "Fechar módulo";
      btnFechar.style.cssText = [
        "width:26px",
        "height:24px",
        "display:inline-flex",
        "align-items:center",
        "justify-content:center",
        "background:#3a1f24",
        "color:#fecdd3",
        "border:1px solid #7c3541",
        "border-radius:6px",
        "font-size:13px",
        "font-weight:700",
        "cursor:pointer"
      ].join(";");
      btnFechar.onclick = () => {
        if (instanciaAtiva && typeof instanciaAtiva.desmontar === "function") {
          instanciaAtiva.desmontar();
        } else {
          desmontar();
        }
        if (typeof onFecharCallback === "function") {
          onFecharCallback();
        }
      };
      dirControles.appendChild(btnMin);
      dirControles.appendChild(btnFechar);
      tituloWrap.appendChild(dot);
      tituloWrap.appendChild(titulo);
      cabecalho.appendChild(tituloWrap);
      cabecalho.appendChild(dirControles);
      const corpo = document.createElement("div");
      let minimizado = false;
      btnMin.onclick = () => {
        minimizado = !minimizado;
        corpo.style.display = minimizado ? "none" : "block";
        btnMin.textContent = minimizado ? "+" : "−";
      };
      const statusBox = document.createElement("div");
      statusBox.id = "char-interacao-status-texto";
      statusBox.textContent = "Interação ainda não iniciada";
      statusBox.style.cssText = [
        "background:#232836",
        "border:1px solid #394157",
        "border-left:3px solid #f472b6",
        "border-radius:7px",
        "padding:8px 10px",
        "font-size:12px",
        "font-weight:700",
        "color:#ffffff"
      ].join(";");
      const espacoContadores = document.createElement("div");
      espacoContadores.style.cssText = "height:12px;";
      const contadoresBox = document.createElement("div");
      contadoresBox.id = "char-interacao-contadores-texto";
      contadoresBox.style.cssText = [
        "background:#1e2330",
        "border:1px solid #2f364a",
        "border-radius:8px",
        "padding:8px 10px",
        "font-size:11px",
        "color:#f3f4f6"
      ].join(";");
      const espacoBtnAtualizar = document.createElement("div");
      espacoBtnAtualizar.style.cssText = "height:8px;";
      const btnAtualizarContagem = document.createElement("button");
      btnAtualizarContagem.id = "char-interacao-btn-atualizar-contagem";
      btnAtualizarContagem.type = "button";
      btnAtualizarContagem.textContent = "Atualizar contagem de páginas";
      btnAtualizarContagem.style.cssText = [
        "width:100%",
        "padding:6px 10px",
        "border-radius:7px",
        "font-size:11px",
        "font-weight:700",
        "cursor:pointer",
        "background:#1e293b",
        "color:#7dd3fc",
        "border:1px solid #38bdf8"
      ].join(";");
      btnAtualizarContagem.onclick = () => {
        if (leituraPreviaEmAndamento || execucaoInteracoesEmAndamento) return;
        sincronizarContagemRelacoesNaPaginaAtual();
      };
      const espacoAvisoPagina = document.createElement("div");
      espacoAvisoPagina.style.cssText = "height:12px;";
      const avisoPaginaBox = document.createElement("div");
      avisoPaginaBox.id = "char-interacao-aviso-pagina";
      avisoPaginaBox.style.cssText = [
        "background:#332b14",
        "border:1px solid #854d0e",
        "border-left:3px solid #facc15",
        "border-radius:8px",
        "padding:8px 10px",
        "font-size:11px",
        "line-height:1.4",
        "color:#fef08a",
        "font-weight:600"
      ].join(";");
      avisoPaginaBox.textContent = "Você deve estar na página do seu personagem ao abrir o script.";
      const espacoObservacoes = document.createElement("div");
      espacoObservacoes.style.cssText = "height:8px;";
      const observacoesBox = document.createElement("div");
      observacoesBox.id = "char-interacao-observacoes-texto";
      observacoesBox.style.cssText = [
        "background:#1e2330",
        "border:1px solid #2f364a",
        "border-left:3px solid #7dd3fc",
        "border-radius:8px",
        "padding:8px 10px",
        "font-size:11px",
        "line-height:1.4",
        "color:#e5e7eb"
      ].join(";");
      observacoesBox.innerHTML = [
        '<div style="font-weight:700;color:#7dd3fc;margin-bottom:4px;">Observações:</div>',
        '<div style="margin-bottom:4px;">1- Após selecionar as prioridades dos chars, clique em "Atualizar contagem de páginas" ou dê F5 para salvar.</div>',
        '<div style="margin-bottom:4px;">2- Ao finalizar, o script limpa as notificações verdes do jogo em segundo plano.</div>',
        "<div>3- Quando finalizar o andamento das interações aparecerá no próprio script a mensagem Script finalizado.</div>"
      ].join("");
      const espacoBotaoParar = document.createElement("div");
      espacoBotaoParar.style.cssText = "height:10px;";
      const btnPararInteracoes = document.createElement("button");
      btnPararInteracoes.id = "char-interacao-btn-parar";
      btnPararInteracoes.type = "button";
      btnPararInteracoes.textContent = "Parar interações";
      btnPararInteracoes.disabled = true;
      btnPararInteracoes.style.cssText = [
        "width:100%",
        "padding:7px 10px",
        "border-radius:7px",
        "font-size:12px",
        "font-weight:700",
        "opacity:0.45",
        "cursor:not-allowed",
        "background:#2a2026",
        "color:#9ca3af",
        "border:1px solid #4b363d"
      ].join(";");
      btnPararInteracoes.onclick = () => {
        if (!isInteracaoIniciada() && !execucaoInteracoesEmAndamento) return;
        execucaoAbortada = true;
        pararInteracaoFlag();
        atualizarJanelaStatusInteracao("Parando após a etapa atual...");
      };
      const rodapeAssinatura = document.createElement("div");
      rodapeAssinatura.textContent = "Criado por Arcilio";
      rodapeAssinatura.style.cssText = [
        "margin-top:8px",
        "text-align:center",
        "font-size:10px",
        "font-weight:600",
        "color:#9ca3af",
        "letter-spacing:0.3px"
      ].join(";");
      corpo.appendChild(statusBox);
      corpo.appendChild(espacoContadores);
      corpo.appendChild(contadoresBox);
      corpo.appendChild(espacoBtnAtualizar);
      corpo.appendChild(btnAtualizarContagem);
      corpo.appendChild(espacoAvisoPagina);
      corpo.appendChild(avisoPaginaBox);
      corpo.appendChild(espacoObservacoes);
      corpo.appendChild(observacoesBox);
      corpo.appendChild(espacoBotaoParar);
      corpo.appendChild(btnPararInteracoes);
      corpo.appendChild(rodapeAssinatura);
      painel.appendChild(cabecalho);
      painel.appendChild(corpo);
      alvoMontagem.appendChild(painel);
      atualizarJanelaStatusInteracao();
      return true;
    }
    function removerJanelaStatusInteracaoDireita() {
      const el = document.getElementById("char-interacao-status-painel");
      if (el) el.remove();
    }
    function encontrarLinkMenuPersonagem(doc) {
      const root = doc || document;
      const links = Array.from(root.querySelectorAll("a[href]"));
      const porHref = links.find((a) => {
        const href = a.getAttribute("href") || "";
        return /\/World\/Popmundo\.aspx\/Character\/\d+\s*$/i.test(href) || /\/World\/Popmundo\.aspx\/Character$/i.test(href);
      });
      if (porHref && porHref.href) return porHref.href;
      const porTexto = links.find((a) => /^personagem$/i.test(limparTexto2(a)));
      if (porTexto && porTexto.href) return porTexto.href;
      return `${window.location.origin}/World/Popmundo.aspx/Character`;
    }
    function encontrarLinkMenuRelacionamentos(doc) {
      const root = doc || document;
      const links = Array.from(root.querySelectorAll("a[href]"));
      const porHref = links.find((a) => /\/World\/Popmundo\.aspx\/Character\/Relations(?:\/\d+)?(?:$|[?#])/i.test(a.getAttribute("href") || ""));
      if (porHref && porHref.href) return porHref.href;
      const porTexto = links.find((a) => /relacionamentos/i.test(limparTexto2(a)));
      if (porTexto && porTexto.href) return porTexto.href;
      const charId = extrairCharIdDeDocOuUrl(root, root === document ? window.location.href : "");
      if (charId) {
        return `${window.location.origin}/World/Popmundo.aspx/Character/Relations/${charId}`;
      }
      return null;
    }
    function obterSelectPaginaRelacoes(docRoot) {
      const root = docRoot || document;
      const candidatos = Array.from(root.querySelectorAll('select[id*="Page"], select[name*="Page"], select'));
      for (const sel of candidatos) {
        if (sel.classList.contains("interaction-type")) continue;
        const idOuNome = `${sel.id || ""} ${sel.name || ""}`;
        if (/page/i.test(idOuNome) && !/size/i.test(idOuNome)) {
          return sel;
        }
        const textoAnterior = sel.previousSibling && sel.previousSibling.textContent || "";
        const textoPai = sel.parentElement ? limparTexto2(sel.parentElement) : "";
        if (/p[aá]gina\s*\d*\s*de\s*\d+/i.test(textoPai) || /p[aá]gina/i.test(textoAnterior)) {
          const opts = Array.from(sel.options || []);
          if (opts.length > 0 && opts.every((o) => /^\d+$/.test(limparTexto2(o)))) {
            return sel;
          }
        }
      }
      return null;
    }
    function obterTotalPaginasDoDocumento(docRoot) {
      const root = docRoot || document;
      const selPag = obterSelectPaginaRelacoes(root);
      if (selPag && selPag.options && selPag.options.length > 0) {
        return selPag.options.length;
      }
      const textoPagina = limparTexto2(root.body || root);
      const m = textoPagina.match(/p[aá]gina\s+\d+\s+de\s+(\d+)/i);
      if (m && m[1]) {
        return Math.max(1, parseInt(m[1], 10));
      }
      let maxNum = 1;
      root.querySelectorAll('a[href*="__doPostBack"], a[href*="Page"], .pager a, .pagination a').forEach((a) => {
        const n = parseInt(limparTexto2(a), 10);
        if (!isNaN(n) && n > maxNum && n < 200) {
          maxNum = n;
        }
      });
      return maxNum;
    }
    function encontrarLinkProximaVisivel(docRoot) {
      const root = docRoot || document;
      const candidatos = Array.from(root.querySelectorAll('a, input[type="submit"], input[type="button"], button'));
      for (const el of candidatos) {
        const txt = limparTexto2(el) || String(el.value || "").trim();
        if (/^próxima\s*>?$/i.test(txt) || /^proxima\s*>?$/i.test(txt) || /^next\s*>?$/i.test(txt)) {
          return el;
        }
      }
      return null;
    }
    function encontrarControleProximaPagina(docRoot, paginaAtual) {
      const root = docRoot || document;
      const linkProx = encontrarLinkProximaVisivel(root);
      if (linkProx) return linkProx;
      const proxima = paginaAtual + 1;
      const links = Array.from(root.querySelectorAll("a[href]"));
      const porNumero = links.find((a) => {
        const txt = limparTexto2(a);
        const href = a.getAttribute("href") || "";
        return Number(txt) === proxima && (/Page/i.test(href) || /__doPostBack/i.test(href) || a.closest(".pager, .pagination, table.data"));
      });
      return porNumero || null;
    }
    async function avancarPaginaRelacoesViaFetch(docAtual, paginaAtual, urlBaseRelacoes, minDelayMs = DELAY_LEITURA_PAGINAS_MIN_MS, maxDelayMs = DELAY_LEITURA_PAGINAS_MAX_MS) {
      const proximaPagina = paginaAtual + 1;
      const selPag = obterSelectPaginaRelacoes(docAtual);
      if (selPag) {
        const optAlvo = Array.from(selPag.options).find(
          (o) => Number(o.value) === proximaPagina || Number(limparTexto2(o)) === proximaPagina
        );
        const form = selPag.closest("form") || docAtual.querySelector("form");
        if (optAlvo && form) {
          const onchangeAttr = selPag.getAttribute("onchange") || "";
          const pbMatch = onchangeAttr.match(/__doPostBack\(['"]([^'"]+)['"]\s*,\s*['"]([^'"]*)['"]\)/i);
          const nomeSel = selPag.getAttribute("name") || (selPag.id ? selPag.id.replace(/_/g, "$") : "");
          const actionAttr = form.getAttribute("action");
          const postUrl = actionAttr ? new URL(actionAttr, urlBaseRelacoes).href : urlBaseRelacoes;
          const extras = {
            __EVENTTARGET: pbMatch ? pbMatch[1] : nomeSel,
            __EVENTARGUMENT: pbMatch ? pbMatch[2] : ""
          };
          if (nomeSel) extras[nomeSel] = optAlvo.value;
          const body = coletarDadosFormulario(docAtual, form, extras);
          await aguardarRitmoHumano(minDelayMs, maxDelayMs);
          const resp = await enviarFormularioBackground(postUrl, body, urlBaseRelacoes);
          return {
            doc: parseHTML2(resp.html),
            urlFinal: resp.urlFinal,
            paginaAtual: proximaPagina
          };
        }
      }
      const controleProx = encontrarControleProximaPagina(docAtual, paginaAtual);
      if (controleProx) {
        const href = controleProx.getAttribute ? controleProx.getAttribute("href") || "" : "";
        const onclickAttr = controleProx.getAttribute ? controleProx.getAttribute("onclick") || "" : "";
        const postbackMatch = (href + " " + onclickAttr).match(/__doPostBack\(['"]([^'"]+)['"]\s*,\s*['"]([^'"]*)['"]\)/i);
        const form = controleProx.closest ? controleProx.closest("form") || docAtual.querySelector("form") : docAtual.querySelector("form");
        if (postbackMatch && form) {
          const actionAttr = form.getAttribute("action");
          const postUrl = actionAttr ? new URL(actionAttr, urlBaseRelacoes).href : urlBaseRelacoes;
          const body = coletarDadosFormulario(docAtual, form, {
            __EVENTTARGET: postbackMatch[1],
            __EVENTARGUMENT: postbackMatch[2]
          });
          await aguardarRitmoHumano(minDelayMs, maxDelayMs);
          const resp = await enviarFormularioBackground(postUrl, body, urlBaseRelacoes);
          return {
            doc: parseHTML2(resp.html),
            urlFinal: resp.urlFinal,
            paginaAtual: proximaPagina
          };
        }
        const tagName = (controleProx.tagName || "").toUpperCase();
        const tipoBtn = String(controleProx.getAttribute ? controleProx.getAttribute("type") || "" : "").toLowerCase();
        if ((tagName === "INPUT" || tagName === "BUTTON") && (tipoBtn === "submit" || tipoBtn === "image" || tipoBtn === "button") && form) {
          const nomeBtn = controleProx.getAttribute("name") || "";
          const valBtn = controleProx.getAttribute("value") || limparTexto2(controleProx) || "";
          const actionAttr = form.getAttribute("action");
          const postUrl = actionAttr ? new URL(actionAttr, urlBaseRelacoes).href : urlBaseRelacoes;
          const extras = {};
          if (nomeBtn) extras[nomeBtn] = valBtn;
          const body = coletarDadosFormulario(docAtual, form, extras);
          await aguardarRitmoHumano(minDelayMs, maxDelayMs);
          const resp = await enviarFormularioBackground(postUrl, body, urlBaseRelacoes);
          return {
            doc: parseHTML2(resp.html),
            urlFinal: resp.urlFinal,
            paginaAtual: proximaPagina
          };
        }
        if (href && !href.startsWith("javascript:")) {
          const urlProx = new URL(href, urlBaseRelacoes).href;
          await aguardarRitmoHumano(minDelayMs, maxDelayMs);
          const resp = await buscarPaginaComUrlBackground(urlProx, urlBaseRelacoes);
          return {
            doc: parseHTML2(resp.html),
            urlFinal: resp.urlFinal,
            paginaAtual: proximaPagina
          };
        }
      }
      return null;
    }
    async function lerTodasPaginasRelacoesEmSegundoPlano(urlRelacoesInicial, docInicialOpcional) {
      const todosItens = [];
      const vistosChaves = /* @__PURE__ */ new Set();
      let docAtual;
      let urlAtual = urlRelacoesInicial;
      if (docInicialOpcional) {
        docAtual = docInicialOpcional;
      } else {
        await aguardarRitmoHumano(DELAY_LEITURA_PAGINAS_MIN_MS, DELAY_LEITURA_PAGINAS_MAX_MS);
        const respInicial = await buscarPaginaComUrlBackground(urlRelacoesInicial, window.location.href);
        docAtual = parseHTML2(respInicial.html);
        urlAtual = respInicial.urlFinal;
      }
      const charIdDoc = obterCharAtualInteracao(docAtual, urlAtual) || "default";
      const totalPaginas = obterTotalPaginasDoDocumento(docAtual);
      let paginaAtual = obterPaginaAtualRelacoes(docAtual);
      while (true) {
        atualizarJanelaStatusInteracao(`Lendo pág. ${paginaAtual}/${totalPaginas}...`);
        const itensNaPagina = extrairItensRelacoesDaTabela(docAtual, charIdDoc);
        itensNaPagina.forEach((item) => {
          if (!vistosChaves.has(item.chave)) {
            vistosChaves.add(item.chave);
            todosItens.push(item);
          } else {
            const existente = todosItens.find((x) => x.chave === item.chave);
            if (existente && item.prioridade) {
              existente.prioridade = item.prioridade;
            }
          }
        });
        const resumoParcial = calcularTotaisPorItens(todosItens, charIdDoc);
        salvarResumoListaRelacoes(resumoParcial, charIdDoc);
        atualizarJanelaStatusInteracao(`Lendo pág. ${paginaAtual}/${totalPaginas}...`);
        if (paginaAtual >= totalPaginas) {
          break;
        }
        const proxima = await avancarPaginaRelacoesViaFetch(
          docAtual,
          paginaAtual,
          urlAtual,
          DELAY_LEITURA_PAGINAS_MIN_MS,
          DELAY_LEITURA_PAGINAS_MAX_MS
        );
        if (!proxima) {
          break;
        }
        docAtual = proxima.doc;
        urlAtual = proxima.urlFinal;
        paginaAtual = proxima.paginaAtual;
      }
      const resumoFinal = calcularTotaisPorItens(todosItens, charIdDoc);
      salvarResumoListaRelacoes(resumoFinal, charIdDoc);
      localStorage.setItem(chaveEscopoChar("popmundo_interacao_total_geral", charIdDoc), String(resumoFinal.totalChars));
      atualizarJanelaStatusInteracao();
      return resumoFinal;
    }
    async function navegarImediatamenteParaRelacoesDoCharAtivo() {
      const urlDireta = encontrarLinkMenuRelacionamentos(document);
      if (urlDireta) {
        window.location.href = urlDireta;
        return;
      }
      try {
        const urlChar = encontrarLinkMenuPersonagem(document);
        const { html, urlFinal } = await buscarPaginaComUrlBackground(urlChar, window.location.href);
        const docChar = parseHTML2(html);
        obterCharAtualInteracao(docChar, urlFinal);
        const urlRelacoes = encontrarLinkMenuRelacionamentos(docChar);
        if (urlRelacoes) {
          window.location.href = urlRelacoes;
        }
      } catch (e) {
      }
    }
    function registrarContagemLocalPaginaAtualSemFetch() {
      const charAtual = obterCharAtualInteracao(document, window.location.href) || "default";
      const itensDiretos = extrairItensRelacoesDaTabela(document, charAtual);
      if (itensDiretos.length > 0) {
        const resumoExistente = lerResumoListaRelacoes(charAtual);
        const idsExistentes = resumoExistente && resumoExistente.charId === charAtual && Array.isArray(resumoExistente.idsChars) ? resumoExistente.idsChars : [];
        const idsCombinados = Array.from(/* @__PURE__ */ new Set([...idsExistentes, ...itensDiretos.map((i) => i.id).filter(Boolean)]));
        const resumoAtualizado = calcularTotaisPorIds(idsCombinados, charAtual);
        salvarResumoListaRelacoes(resumoAtualizado, charAtual);
        localStorage.setItem(chaveEscopoChar("popmundo_interacao_total_geral", charAtual), String(resumoAtualizado.totalChars));
        atualizarJanelaStatusInteracao();
      }
    }
    async function sincronizarContagemRelacoesNaPaginaAtual() {
      if (leituraPreviaEmAndamento) return;
      leituraPreviaEmAndamento = true;
      gravarValor(KEY_FORCAR_SHOW_100, "0");
      const btnAtualizar = document.getElementById("char-interacao-btn-atualizar-contagem");
      if (btnAtualizar) {
        btnAtualizar.disabled = true;
        btnAtualizar.style.opacity = "0.55";
        btnAtualizar.textContent = "Lendo páginas...";
      }
      try {
        registrarContagemLocalPaginaAtualSemFetch();
        const totalPaginas = obterTotalPaginasDoDocumento(document);
        if (totalPaginas > 1) {
          const urlBase = window.location.href;
          await lerTodasPaginasRelacoesEmSegundoPlano(urlBase, document);
        }
      } catch (err) {
        atualizarJanelaStatusInteracao();
      } finally {
        leituraPreviaEmAndamento = false;
        if (btnAtualizar) {
          btnAtualizar.disabled = false;
          btnAtualizar.style.opacity = "1";
          btnAtualizar.textContent = "Atualizar contagem de páginas";
        }
      }
    }
    function ocultarNotificacoesPopmundoNaTela() {
      const seletoresAvisos = [
        "#ppm-notifications",
        "#ppm-notifications > div",
        ".notification-success",
        ".notification-info",
        ".notification-warning",
        ".notification-error",
        "#ppm-content .notification",
        "#ppm-content .notifications",
        "#ppm-content .message",
        "#ppm-content .messages",
        "#ppm-content .alert",
        "#ppm-content .info",
        "#ppm-content .success",
        "#ppm-content .error",
        "#ppm-content .warning",
        ".notificationBox",
        "#ctl00_cphTopColumn_ctl00_pnlMessage",
        "#ctl00_cphTopColumn_pnlMessage"
      ];
      document.querySelectorAll(seletoresAvisos.join(", ")).forEach((el) => {
        if (!el.closest("#char-interacao-status-painel") && !el.closest("#char-interacao-box-gui")) {
          el.style.setProperty("display", "none", "important");
        }
      });
    }
    function htmlContemNotificacoesPopmundo(html) {
      if (!html) return false;
      const doc = parseHTML2(html);
      const encontrados = doc.querySelectorAll(
        "#ppm-notifications .notification-success, #ppm-notifications .notification-info, .notification-success, .notificationBox, #ctl00_cphTopColumn_ctl00_pnlMessage"
      );
      for (const el of encontrados) {
        if (limparTexto2(el).length > 0) return true;
      }
      return false;
    }
    function consumirPaginaEmIframeOculto(url, timeoutMs = 4500) {
      return new Promise((resolve) => {
        try {
          const alvo = document.body || document.documentElement;
          if (!alvo) {
            resolve(false);
            return;
          }
          const iframe = document.createElement("iframe");
          iframe.style.cssText = "position:fixed;width:0;height:0;border:0;opacity:0;pointer-events:none;left:-9999px;top:-9999px;";
          iframe.setAttribute("aria-hidden", "true");
          let finalizado = false;
          const concluir = (ok) => {
            if (finalizado) return;
            finalizado = true;
            setTimeout(() => {
              try {
                iframe.remove();
              } catch (e) {
              }
            }, 350);
            resolve(ok);
          };
          const timer = setTimeout(() => concluir(false), timeoutMs);
          iframe.onload = () => {
            clearTimeout(timer);
            setTimeout(() => concluir(true), 600);
          };
          iframe.onerror = () => {
            clearTimeout(timer);
            concluir(false);
          };
          iframe.src = url;
          alvo.appendChild(iframe);
        } catch (e) {
          resolve(false);
        }
      });
    }
    async function limparAvisosEAtualizarCharEmSegundoPlano(ultimaUrlVisitada, houveAcoesNoServidor) {
      ocultarNotificacoesPopmundoNaTela();
      if (!houveAcoesNoServidor) return;
      atualizarJanelaStatusInteracao("Limpando notificações...");
      const charId = obterCharAtualInteracao(document, window.location.href);
      const urlChar = charId ? `${window.location.origin}/World/Popmundo.aspx/Character/${charId}` : encontrarLinkMenuPersonagem(document);
      const urlRelacoesAtual = window.location.href;
      try {
        const urlsParaLimpar = [urlChar, urlRelacoesAtual].filter(Boolean);
        for (const urlAlvo of urlsParaLimpar) {
          await aguardarRitmoHumano(DELAY_NAVEGACAO_MIN_MS, DELAY_NAVEGACAO_MAX_MS);
          const resp = await buscarPaginaComUrlBackground(urlAlvo, ultimaUrlVisitada || urlRelacoesAtual);
          if (!htmlContemNotificacoesPopmundo(resp.html)) {
            break;
          }
        }
      } catch (e) {
      }
      try {
        const urlIframe = urlChar || urlRelacoesAtual;
        if (urlIframe) {
          await consumirPaginaEmIframeOculto(urlIframe, 4500);
        }
      } catch (e) {
      }
      ocultarNotificacoesPopmundoNaTela();
    }
    function extrairContatosDaPaginaRelacoes(docRoot, baseUrl) {
      const root = docRoot || document;
      const base = baseUrl || window.location.href;
      const contatos = [];
      const vistos = /* @__PURE__ */ new Set();
      root.querySelectorAll("a[href]").forEach((a) => {
        const hrefRaw = a.getAttribute("href") || "";
        if (!hrefRaw.includes("/Interact/Details/")) return;
        let urlAbsoluta;
        try {
          urlAbsoluta = new URL(hrefRaw, base).href;
        } catch (e) {
          return;
        }
        const charUrl = urlAbsoluta.replace("/Interact/Details/", "/Character/");
        const mId = charUrl.match(/\/Character\/(\d+)(?:$|[?#])/i);
        const id = mId && mId[1] ? Number(mId[1]) : 0;
        if (!id || vistos.has(id)) return;
        vistos.add(id);
        let nome = "";
        const tr = a.closest("tr");
        if (tr) {
          const linkNome = Array.from(tr.querySelectorAll('a[href*="/Character/"]')).find(
            (l) => !/\/Character\/Relations\//i.test(l.getAttribute("href") || "") && !/\/Interact\//i.test(l.getAttribute("href") || "")
          );
          if (linkNome) nome = limparTexto2(linkNome);
        }
        contatos.push({ id, charUrl, nome });
      });
      return contatos;
    }
    function getInteracoesDisponiveis(docRoot) {
      const root = docRoot || document;
      const result = [];
      root.querySelectorAll("#ctl00_cphTopColumn_ctl00_ddlInteractionTypes option").forEach((o) => {
        if (String(o.value) === "0") return;
        result.push(String(o.value));
      });
      return result;
    }
    function getIdLocalInteracao(docRoot) {
      const root = docRoot || document;
      let result = 0;
      root.querySelectorAll('.characterPresentation a[href*="/World/Popmundo.aspx/Locale/"]').forEach((a) => {
        const href = a.getAttribute("href") || "";
        const m = href.match(/\/Locale\/(\d+)/i);
        if (m && m[1]) result = Number(m[1]);
      });
      return result;
    }
    function getNomeLocalInteracao(docRoot) {
      const root = docRoot || document;
      let result = "";
      root.querySelectorAll('.characterPresentation a[href*="/World/Popmundo.aspx/Locale/"]').forEach((a) => {
        result = limparTexto2(a);
      });
      return result;
    }
    function getIdCidadeInteracao(docRoot) {
      const root = docRoot || document;
      let result = 0;
      root.querySelectorAll('.characterPresentation a[href*="/World/Popmundo.aspx/City/"]').forEach((a) => {
        const href = a.getAttribute("href") || "";
        const m = href.match(/\/City\/(\d+)/i);
        if (m && m[1]) result = Number(m[1]);
      });
      return result;
    }
    function extrairNomePersonagemDoPerfil(docRoot) {
      const h2 = docRoot.querySelector(".charPresBox h2");
      if (!h2) return "";
      let charName = "";
      h2.childNodes.forEach((n) => {
        if (n.nodeType === Node.TEXT_NODE) charName += n.textContent;
      });
      return charName.trim();
    }
    function obterPaginaAtualRelacoes(docRoot) {
      const root = docRoot || document;
      const selPag = obterSelectPaginaRelacoes(root);
      if (selPag && selPag.options) {
        const optSel = Array.from(selPag.options).find((o) => o.selected || o.getAttribute("selected") !== null) || selPag.options[selPag.selectedIndex];
        if (optSel) {
          const n = Number(optSel.value) || Number(limparTexto2(optSel));
          if (n > 0) return n;
        }
      }
      const textoPagina = limparTexto2(root.body || root);
      const m = textoPagina.match(/p[aá]gina\s+(\d+)\s+de\s+\d+/i);
      if (m && m[1]) {
        return Math.max(1, parseInt(m[1], 10));
      }
      return 1;
    }
    function obterProximaInteracaoChar(userId, docInteract) {
      const preference = obterPreferenciaCharInteracao(userId);
      const avaiableIntr = getInteracoesDisponiveis(docInteract);
      if (preference) {
        if (preference === "skip") {
          return { id: -1, name: "" };
        }
        if (INTERACOES_POPMUNDO[preference]) {
          for (const interaction of INTERACOES_POPMUNDO[preference]) {
            if (avaiableIntr.includes(String(interaction.id))) {
              return { id: interaction.id, name: interaction.name };
            }
          }
        }
      }
      for (const typeId in INTERACOES_POPMUNDO) {
        for (const interaction of INTERACOES_POPMUNDO[typeId]) {
          if (avaiableIntr.includes(String(interaction.id))) {
            return { id: interaction.id, name: interaction.name };
          }
        }
      }
      return { id: -1, name: "" };
    }
    function registrarLogInteracao(data) {
      const tabelaOutput = document.getElementById("batutu-output");
      if (!tabelaOutput) return;
      const tr = document.createElement("tr");
      tr.className = logInteracaoIdx % 2 === 0 ? "odd" : "even";
      const td = document.createElement("td");
      td.innerHTML = data;
      tr.appendChild(td);
      tabelaOutput.appendChild(tr);
      logInteracaoIdx++;
    }
    async function interagirComContatoViaFetch(contato, myCityId, urlOrigemRelacoes, estadoSessao) {
      const id = contato.id;
      const preferenciaInicial = obterPreferenciaCharInteracao(id);
      if (preferenciaInicial === "skip") {
        registrarLogInteracao(`Pulando personagem <b>${contato.nome || `ID ${id}`}</b> (prioridade: pular).`);
        return urlOrigemRelacoes;
      }
      await aguardarRitmoHumano(DELAY_NAVEGACAO_MIN_MS, DELAY_NAVEGACAO_MAX_MS);
      if (execucaoAbortada) return urlOrigemRelacoes;
      const perfilResp = await buscarPaginaComUrlBackground(contato.charUrl, urlOrigemRelacoes);
      const docPerfil = parseHTML2(perfilResp.html);
      let urlReferrerAtual = perfilResp.urlFinal;
      const charName = extrairNomePersonagemDoPerfil(docPerfil) || contato.nome || `ID ${id}`;
      const locId = getIdLocalInteracao(docPerfil);
      const locName = getNomeLocalInteracao(docPerfil);
      const targetCityId = getIdCidadeInteracao(docPerfil);
      if (isNaN(locId) || isNaN(id) || locId === 0 || targetCityId === 0) {
        return urlReferrerAtual;
      }
      let respInteract = null;
      if (myCityId === targetCityId) {
        if (estadoSessao && estadoSessao.localAtualId === locId) {
          await aguardarRitmoHumano(DELAY_NAVEGACAO_MIN_MS, DELAY_NAVEGACAO_MAX_MS);
          if (execucaoAbortada) return urlReferrerAtual;
          respInteract = await buscarPaginaComUrlBackground(
            `${window.location.origin}/World/Popmundo.aspx/Interact/${id}`,
            urlReferrerAtual
          );
          urlReferrerAtual = respInteract.urlFinal;
        } else {
          registrarLogInteracao(`Movendo para a localização: <b>${locName}</b>`);
          await aguardarRitmoHumano(DELAY_NAVEGACAO_MIN_MS, DELAY_NAVEGACAO_MAX_MS);
          if (execucaoAbortada) return urlReferrerAtual;
          const moveUrl = `${window.location.origin}/World/Popmundo.aspx/Locale/MoveToLocale/${locId}/${id}`;
          const moveResp = await buscarPaginaComUrlBackground(moveUrl, urlReferrerAtual);
          urlReferrerAtual = moveResp.urlFinal;
          if (estadoSessao) estadoSessao.houveAcoesNoServidor = true;
          if (/\/Locale\//i.test(moveResp.urlFinal)) {
            registrarLogInteracao(`Não é possivel entrar no local: <b>${charName}</b>, tentando ligar...`);
            await aguardarRitmoHumano(DELAY_NAVEGACAO_MIN_MS, DELAY_NAVEGACAO_MAX_MS);
            if (execucaoAbortada) return urlReferrerAtual;
            respInteract = await buscarPaginaComUrlBackground(
              `${window.location.origin}/World/Popmundo.aspx/Interact/Phone/${id}`,
              urlReferrerAtual
            );
            urlReferrerAtual = respInteract.urlFinal;
          } else if (/\/Interact\//i.test(moveResp.urlFinal)) {
            if (estadoSessao) estadoSessao.localAtualId = locId;
            respInteract = moveResp;
          } else {
            if (estadoSessao) estadoSessao.localAtualId = locId;
            await aguardarRitmoHumano(DELAY_NAVEGACAO_MIN_MS, DELAY_NAVEGACAO_MAX_MS);
            if (execucaoAbortada) return urlReferrerAtual;
            respInteract = await buscarPaginaComUrlBackground(
              `${window.location.origin}/World/Popmundo.aspx/Interact/${id}`,
              urlReferrerAtual
            );
            urlReferrerAtual = respInteract.urlFinal;
          }
        }
      } else {
        await aguardarRitmoHumano(DELAY_NAVEGACAO_MIN_MS, DELAY_NAVEGACAO_MAX_MS);
        if (execucaoAbortada) return urlReferrerAtual;
        respInteract = await buscarPaginaComUrlBackground(
          `${window.location.origin}/World/Popmundo.aspx/Interact/${id}`,
          urlReferrerAtual
        );
        urlReferrerAtual = respInteract.urlFinal;
      }
      if (execucaoAbortada || !respInteract) return urlReferrerAtual;
      for (let tentativa = 0; tentativa <= MAX_INTERACOES_POR_CHAR; tentativa++) {
        if (execucaoAbortada || !respInteract) return urlReferrerAtual;
        const docInteract = parseHTML2(respInteract.html);
        const isPhone = /\/Interact\/Phone\//i.test(respInteract.urlFinal);
        const hdrLinks = docInteract.querySelectorAll("#ctl00_cphTopColumn_ctl00_hdrPeopleInfo a");
        const nomeExibido = (hdrLinks.length > 1 ? limparTexto2(hdrLinks[1]) : "") || charName;
        const itr = obterProximaInteracaoChar(id, docInteract);
        if (itr.id === -1) {
          registrarLogInteracao(`Personagem <b>${nomeExibido}</b> não tem nenhuma interação disponível.`);
          return urlReferrerAtual;
        }
        if (tentativa >= MAX_INTERACOES_POR_CHAR) {
          return urlReferrerAtual;
        }
        const ddl = docInteract.querySelector("#ctl00_cphTopColumn_ctl00_ddlInteractionTypes");
        const intrBtn = docInteract.querySelector("#ctl00_cphTopColumn_ctl00_btnInteract");
        const form = intrBtn && intrBtn.closest("form") || ddl && ddl.closest("form") || docInteract.querySelector("form");
        if (!ddl || !intrBtn || intrBtn.disabled || !form) {
          registrarLogInteracao(`Personagem <b>${nomeExibido}</b> não tem nenhuma interação disponível.`);
          return urlReferrerAtual;
        }
        const nomeDdl = ddl.getAttribute("name") || ddl.id;
        const nomeBtn = intrBtn.getAttribute("name") || intrBtn.id;
        if (!nomeDdl || !nomeBtn) {
          registrarLogInteracao(`Não foi possível montar o envio da interação com <b>${nomeExibido}</b>.`);
          return urlReferrerAtual;
        }
        registrarLogInteracao(`<b>${isPhone ? "Ligando" : "Interagindo"} ${itr.name} ${isPhone ? "para" : "com"} o personagem ${nomeExibido}</b>`);
        const valorBtn = intrBtn.getAttribute("value") || limparTexto2(intrBtn) || "Interact";
        const extras = {
          [nomeDdl]: String(itr.id),
          [nomeBtn]: valorBtn
        };
        const actionAttr = form.getAttribute("action");
        const postUrl = actionAttr ? new URL(actionAttr, respInteract.urlFinal).href : respInteract.urlFinal;
        const body = coletarDadosFormulario(docInteract, form, extras);
        await aguardarRitmoHumano(DELAY_POST_INTERACAO_MIN_MS, DELAY_POST_INTERACAO_MAX_MS);
        if (execucaoAbortada) return urlReferrerAtual;
        respInteract = await enviarFormularioBackground(postUrl, body, respInteract.urlFinal);
        urlReferrerAtual = respInteract.urlFinal;
        if (estadoSessao) estadoSessao.houveAcoesNoServidor = true;
      }
      return urlReferrerAtual;
    }
    async function executarLoopInteracoesViaFetch() {
      if (execucaoInteracoesEmAndamento) return;
      execucaoInteracoesEmAndamento = true;
      execucaoAbortada = false;
      atualizarEstadoBotaoIniciarGui(true);
      try {
        const charAtual = obterCharAtualInteracao(document, window.location.href) || "default";
        const totalPaginas = obterTotalPaginasDoDocumento(document);
        let totalGeral = obterTotalGeralInteracao();
        if (totalPaginas > 1) {
          const resumoBg = await lerTodasPaginasRelacoesEmSegundoPlano(window.location.href, document);
          totalGeral = resumoBg.totalChars;
        } else {
          registrarContagemLocalPaginaAtualSemFetch();
          totalGeral = obterTotalGeralInteracao();
        }
        iniciarInteracaoFlag(totalGeral, charAtual);
        const myCityId = getIdCidadeInteracao(document);
        const estadoSessao = {
          localAtualId: getIdLocalInteracao(document) || 0,
          houveAcoesNoServidor: false
        };
        let paginaAtual = obterPaginaAtualRelacoes(document);
        let docPagina = document;
        let urlPagina = window.location.href;
        let ultimaUrlNavegada = urlPagina;
        let processados = 0;
        salvarProgressoInteracao(0, totalGeral);
        atualizarJanelaStatusInteracao();
        while (!execucaoAbortada) {
          const contatos = extrairContatosDaPaginaRelacoes(docPagina, urlPagina);
          const totalExibido = Math.max(totalGeral, processados + contatos.length);
          for (const contato of contatos) {
            if (execucaoAbortada) break;
            processados++;
            salvarProgressoInteracao(processados, totalExibido);
            atualizarJanelaStatusInteracao();
            try {
              ultimaUrlNavegada = await interagirComContatoViaFetch(contato, myCityId, urlPagina, estadoSessao);
            } catch (err) {
              registrarLogInteracao(`Erro ao interagir com <b>${contato.nome || `ID ${contato.id}`}</b>: ${err.message}`);
            }
          }
          if (execucaoAbortada || paginaAtual >= totalPaginas) {
            break;
          }
          atualizarJanelaStatusInteracao(`Carregando pág. ${paginaAtual + 1}/${totalPaginas}...`);
          const proxima = await avancarPaginaRelacoesViaFetch(
            docPagina,
            paginaAtual,
            urlPagina,
            DELAY_LEITURA_PAGINAS_MIN_MS,
            DELAY_LEITURA_PAGINAS_MAX_MS
          );
          if (!proxima) {
            break;
          }
          docPagina = proxima.doc;
          urlPagina = proxima.urlFinal;
          ultimaUrlNavegada = urlPagina;
          paginaAtual = proxima.paginaAtual;
        }
        if (execucaoAbortada) {
          await limparAvisosEAtualizarCharEmSegundoPlano(ultimaUrlNavegada, estadoSessao.houveAcoesNoServidor);
          atualizarJanelaStatusInteracao("Interação interrompida pelo usuário");
          registrarLogInteracao("<b>Interações interrompidas pelo usuário.</b>");
        } else {
          const totalFinal = Math.max(totalGeral, processados);
          salvarProgressoInteracao(totalFinal, totalFinal);
          await limparAvisosEAtualizarCharEmSegundoPlano(ultimaUrlNavegada, estadoSessao.houveAcoesNoServidor);
          pararInteracaoFlag(charAtual);
          localStorage.setItem(chaveEscopoChar("popmundo_interacao_finalizado_msg", charAtual), "1");
          atualizarJanelaStatusInteracao("Script finalizado");
          execucaoInteracoesEmAndamento = false;
          execucaoAbortada = false;
          if (ehRotaRelacoes(window.location.pathname || "")) {
            window.location.reload();
          } else {
            const urlRel = encontrarLinkMenuRelacionamentos(document);
            if (urlRel) window.location.href = urlRel;
          }
          return;
        }
      } catch (err) {
        registrarLogInteracao(`<b>Erro geral:</b> ${err.message}`);
        atualizarJanelaStatusInteracao(`Erro: ${err.message}`);
      } finally {
        execucaoInteracoesEmAndamento = false;
        execucaoAbortada = false;
        pararInteracaoFlag();
        atualizarEstadoBotaoIniciarGui(false);
        atualizarEstadoBotaoPararInteracoes();
      }
    }
    function carregarIdsInteracaoNoDropdown() {
      document.querySelectorAll("#ctl00_cphTopColumn_ctl00_ddlInteractionTypes option").forEach((o) => {
        const val = o.value;
        const atualHtml = o.innerHTML;
        if (!atualHtml.startsWith(`[${val}] `)) {
          o.innerHTML = `[${val}] ${atualHtml}`;
        }
      });
    }
    function injetarGuiRelacoes() {
      if (document.getElementById("char-interacao-box-gui")) return;
      const ppmContent = document.getElementById("ppm-content");
      if (!ppmContent) return;
      const box = document.createElement("div");
      box.id = "char-interacao-box-gui";
      box.className = "box";
      const textoBotao = execucaoInteracoesEmAndamento ? '<button type="button" id="interact-script-start" class="round" disabled>Script em execução, aguarde ou clique em "Parar interações"...</button>' : '<button type="button" id="interact-script-start" class="round">Iniciar</button>';
      box.innerHTML = `
        <h2>Interação automatica</h2>
        <p>Clique em iniciar para começar a interagir.</p>
        <p style="color:red;"><b>Atenção: Você deve desablitiar os popups de confirmação em <a target="_blank" href="/User/Popmundo.aspx/User/ContentSettings">configurações</a>.</b></p>
        <hr>
        <table class="data" style="margin-top:10px" id="batutu-output">
            <thead>
                <tr>
                    <th>Ações</th>
                </tr>
            </thead>
        </table>
        <p class="actionbuttons">${textoBotao}</p>
    `;
      const tabelaRelacoes = Array.from(document.querySelectorAll("table.data")).find((t) => t.id !== "batutu-output");
      const theadRow = tabelaRelacoes ? tabelaRelacoes.querySelector("thead tr") : document.querySelector(".data thead tr");
      if (theadRow && !theadRow.querySelector(".th-prioridade-interacao")) {
        const th = document.createElement("th");
        th.className = "th-prioridade-interacao";
        th.textContent = "Prioridade";
        theadRow.appendChild(th);
      }
      ppmContent.prepend(box);
      const charAtual = obterCharAtualInteracao(document, window.location.href) || "default";
      const linhasAlvo = tabelaRelacoes ? tabelaRelacoes.querySelectorAll("tbody tr") : document.querySelectorAll(".data tbody tr");
      linhasAlvo.forEach((elem) => {
        if (elem.id === "batutu-output" || elem.closest("#batutu-output")) return;
        if (elem.querySelector("select.interaction-type")) return;
        let id = 0;
        elem.querySelectorAll('a[href*="/Character/"]').forEach((a) => {
          const href = a.getAttribute("href") || "";
          if (/\/Character\/Relations\//i.test(href)) return;
          const m = href.match(/\/Character\/(\d+)(?:$|[?#])/i);
          if (m && m[1]) {
            id = Number(m[1]);
          }
        });
        if (id !== 0) {
          const selectedIteration = obterPreferenciaCharInteracao(id, charAtual);
          let options = "";
          for (const opt in INTERACOES_POPMUNDO) {
            const labelOpt = rotuloPrioridade(opt) || opt;
            options += `<option value="${opt}" ${selectedIteration === opt ? "selected" : ""}>${labelOpt}</option>`;
          }
          options += `<option value="skip" ${selectedIteration === "skip" ? "selected" : ""}>pular</option>`;
          const td = document.createElement("td");
          td.innerHTML = `<select data-id="${id}" class="interaction-type round">${options}</select>`;
          elem.appendChild(td);
        }
      });
      registrarContagemLocalPaginaAtualSemFetch();
      document.querySelectorAll("select.interaction-type").forEach((sel) => {
        sel.addEventListener("change", (event) => {
          const targetSel = event.target;
          const uid = Number(targetSel.getAttribute("data-id"));
          const idCharAtual = obterCharAtualInteracao(document, window.location.href) || "default";
          gravarPreferenciaCharInteracao(uid, targetSel.value, idCharAtual);
          const resumoSalvo = lerResumoListaRelacoes(idCharAtual);
          const idsBase = resumoSalvo && resumoSalvo.charId === idCharAtual && resumoSalvo.idsChars.length > 0 ? resumoSalvo.idsChars : extrairIdsCharsDaTabela(document);
          if (uid && !idsBase.includes(uid)) {
            idsBase.push(uid);
          }
          salvarResumoListaRelacoes(calcularTotaisPorIds(idsBase, idCharAtual), idCharAtual);
          atualizarJanelaStatusInteracao();
        });
      });
      atualizarJanelaStatusInteracao();
    }
    function rodarFluxoPaginaRelacoes() {
      veioDaPaginaRelacoes = true;
      instalarControleSaidaRelacoes();
      const cidInicial = obterCharAtualInteracao(document, window.location.href) || "default";
      if (localStorage.getItem(chaveEscopoChar("popmundo_interacao_finalizado_msg", cidInicial)) === "1") {
        ocultarNotificacoesPopmundoNaTela();
      }
      if (!execucaoInteracoesEmAndamento && isInteracaoIniciada()) {
        pararInteracaoFlag();
      }
      injetarGuiRelacoes();
      atualizarEstadoBotaoPararInteracoes();
      registrarContagemLocalPaginaAtualSemFetch();
      const btnStart = document.getElementById("interact-script-start");
      if (btnStart) {
        btnStart.addEventListener("click", () => {
          executarLoopInteracoesViaFetch();
        });
      }
    }
    function inicializarMotorInteracaoSeNecessario() {
      if (inicializarMotorInteracaoRodou) return;
      inicializarMotorInteracaoRodou = true;
      instalarControleSaidaRelacoes();
      const path = window.location.pathname || "";
      obterCharAtualInteracao(document, window.location.href);
      if (ehRotaRelacoes(path)) {
        rodarFluxoPaginaRelacoes();
      } else if (path.includes("/Interact/")) {
        carregarIdsInteracaoNoDropdown();
      }
    }
    function criarPainelCharInteracao(alvoMontagem) {
      criarJanelaStatusInteracaoDireita(alvoMontagem);
      inicializarMotorInteracaoSeNecessario();
      atualizarEstadoBotaoPararInteracoes();
      return true;
    }
    function removerPainelCharInteracao() {
      gravarValor(KEY_AUTO_RELACOES, "0");
      gravarValor(KEY_FORCAR_SHOW_100, "0");
      const boxGui = document.getElementById("char-interacao-box-gui");
      if (boxGui) boxGui.remove();
      removerJanelaStatusInteracaoDireita();
    }
    function iniciar() {
      const alvoMontagem = document.body || document.documentElement;
      if (!alvoMontagem) return;
      const pathnameAtual = window.location.pathname || "";
      if (window.parent && window.parent !== window) return;
      if (ehRotaRelacoes(pathnameAtual)) {
        veioDaPaginaRelacoes = true;
        instalarControleSaidaRelacoes();
        criarPainelCharInteracao(alvoMontagem);
        return;
      }
      if (veioDaPaginaRelacoes) {
        fecharCharInteracaoStandalone();
        return;
      }
      criarPainelCharInteracao(alvoMontagem);
      navegarImediatamenteParaRelacoesDoCharAtivo();
    }
    function desmontar() {
      fecharCharInteracaoStandalone();
      inicializarMotorInteracaoRodou = false;
      leituraPreviaEmAndamento = false;
      veioDaPaginaRelacoes = false;
      if (instanciaAtiva) {
        instanciaAtiva = null;
      }
    }
    function montar(opcoes = {}) {
      onFecharCallback = typeof opcoes.onFechar === "function" ? opcoes.onFechar : null;
      const alvoMontagem = document.body || document.documentElement;
      if (!alvoMontagem) return null;
      const pathnameAtual = window.location.pathname || "";
      if (ehRotaRelacoes(pathnameAtual)) {
        veioDaPaginaRelacoes = true;
        instalarControleSaidaRelacoes();
        criarPainelCharInteracao(alvoMontagem);
      } else {
        if (veioDaPaginaRelacoes) {
          desmontar();
          if (onFecharCallback) onFecharCallback();
          return null;
        }
        criarPainelCharInteracao(alvoMontagem);
        navegarImediatamenteParaRelacoesDoCharAtivo();
      }
      const checarFechamentoProprio = setInterval(() => {
        if (!document.getElementById("char-interacao-status-painel")) {
          clearInterval(checarFechamentoProprio);
          if (instanciaAtiva) {
            instanciaAtiva = null;
            if (onFecharCallback) onFecharCallback();
          }
        }
      }, 400);
      const controlador = {
        desmontar() {
          clearInterval(checarFechamentoProprio);
          desmontar();
        }
      };
      instanciaAtiva = controlador;
      return controlador;
    }
    return {
      id: "char-interacao",
      nome: "Char - Interação",
      descricao: "Executa interações automáticas com a lista de relacionamentos conforme a prioridade definida (amizade, amor ou pular), otimizando movimentação no mesmo local e limpeza de notificações.",
      corDestaque: "#f472b6",
      montar,
      desmontar
    };
  }

  // src/modules/char-itens-trade.js
  function criarModuloCharItensTrade() {
    const DELAY_ENVIAR_MIN_MS = 1800;
    const DELAY_ENVIAR_MAX_MS = 2200;
    const DELAY_RECEBER_MIN_MS = 1350;
    const DELAY_RECEBER_MAX_MS = 1650;
    const DELAY_LIMPEZA_NOTIF_MS = 1200;
    let instanciaAtiva = null;
    let onFecharCallback = null;
    let tradeEmExecucao = false;
    let tradeCancelarSolicitado = false;
    function sleep2(ms) {
      return new Promise((resolve) => setTimeout(resolve, ms));
    }
    function randomDelay(minMs, maxMs) {
      return Math.floor(Math.random() * (maxMs - minMs + 1)) + minMs;
    }
    function parseHTML2(html) {
      return new DOMParser().parseFromString(html, "text/html");
    }
    function limparTexto2(el) {
      return el ? el.textContent.replace(/\s+/g, " ").trim() : "";
    }
    function encontrarElementoMaisEspecificoPorTexto(doc, regex) {
      const candidatos = Array.from(doc.querySelectorAll("*")).filter((el) => {
        const tag = el.tagName ? el.tagName.toLowerCase() : "";
        if (["script", "style", "html", "body", "form"].includes(tag)) return false;
        return regex.test(limparTexto2(el));
      });
      candidatos.sort((a, b) => a.querySelectorAll("*").length - b.querySelectorAll("*").length);
      return candidatos[0] || null;
    }
    function coletarDadosFormulario(doc, form) {
      const body = new URLSearchParams();
      const campos = form.querySelectorAll("input, select, textarea");
      campos.forEach((el) => {
        const nome = el.getAttribute("name");
        if (!nome) return;
        const tipo = String(el.getAttribute("type") || "").toLowerCase();
        if ((tipo === "checkbox" || tipo === "radio") && !el.checked) return;
        if (tipo === "submit" || tipo === "button" || tipo === "image") return;
        body.set(nome, el.value || "");
      });
      const camposOcultos = [
        "__VIEWSTATE",
        "__VIEWSTATEGENERATOR",
        "__EVENTVALIDATION",
        "__PREVIOUSPAGE"
      ];
      camposOcultos.forEach((nome) => {
        const el = doc.querySelector(`input[name="${nome}"]`);
        if (el) {
          body.set(nome, el.value || "");
        }
      });
      return body;
    }
    function resolverActionFormulario(form, fallbackUrl) {
      const action = form ? form.getAttribute("action") : "";
      if (!action) return fallbackUrl;
      try {
        return new URL(action, fallbackUrl).href;
      } catch (_) {
        return fallbackUrl;
      }
    }
    function verificarSessaoAtiva(res, html) {
      const finalUrl = String(res && res.url || "");
      if (/\/Default\.aspx(?:$|[?#])/i.test(finalUrl)) {
        throw new Error("Sessão do Popmundo expirada. Faça login novamente.");
      }
      if (typeof html === "string" && /id=["'][^"']*btnLogin["']|name=["'][^"']*btnLogin["']/i.test(html)) {
        throw new Error("Sessão do Popmundo expirada. Faça login novamente.");
      }
    }
    async function buscarPaginaBackground(url, opcoes = {}) {
      const usarDelay = opcoes.usarDelay !== false;
      if (usarDelay) {
        const minMs = opcoes.minMs || DELAY_ENVIAR_MIN_MS;
        const maxMs = opcoes.maxMs || DELAY_ENVIAR_MAX_MS;
        await sleep2(randomDelay(minMs, maxMs));
      }
      const res = await fetch(url, { credentials: "include" });
      if (!res.ok) {
        throw new Error(`Falha ao abrir página (HTTP ${res.status})`);
      }
      const html = await res.text();
      verificarSessaoAtiva(res, html);
      return html;
    }
    async function enviarFormularioBackground(url, body) {
      const res = await fetch(url, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body: body.toString()
      });
      if (!res.ok) {
        throw new Error(`Falha ao enviar ação (HTTP ${res.status})`);
      }
      const html = await res.text();
      verificarSessaoAtiva(res, html);
      return html;
    }
    async function dispararPostbackSelectSeNecessario(url, doc, form, selectEl) {
      if (!selectEl || !form) return { html: null, doc };
      const onchangeAttr = selectEl.getAttribute("onchange") || "";
      const matchPostback = onchangeAttr.match(/__doPostBack\(['"]([^'"]+)['"]\s*,\s*['"]([^'"]*)['"]\)/i);
      if (!matchPostback && !/__doPostBack/i.test(onchangeAttr)) {
        return { html: null, doc };
      }
      const target = matchPostback ? matchPostback[1] : selectEl.getAttribute("name") || selectEl.id;
      const arg = matchPostback ? matchPostback[2] : "";
      const body = coletarDadosFormulario(doc, form);
      const selectName = selectEl.getAttribute("name") || selectEl.id;
      if (selectName) {
        body.set(selectName, selectEl.value);
      }
      if (target) body.set("__EVENTTARGET", target);
      body.set("__EVENTARGUMENT", arg);
      await sleep2(randomDelay(DELAY_ENVIAR_MIN_MS, DELAY_ENVIAR_MAX_MS));
      const actionUrl = resolverActionFormulario(form, url);
      const novoHtml = await enviarFormularioBackground(actionUrl, body);
      return { html: novoHtml, doc: parseHTML2(novoHtml) };
    }
    const REGEX_NOTIF_TRANSFERENCIA = /(?:o item foi transferido com sucesso para|the item was successfully transferred to|item has been successfully transferred to)/i;
    const REGEX_NOTIF_OFERTA_BARRA = /(?:o item foi ofertado a\s+.+?\.\s*agora cabe a ele ou ela (?:completar a transa[çc][ãa]o|aceit[áa]-l[oa])|the item (?:was|has been) offered to\s+.+?\.\s*now it(?:'s| is) up to (?:him or her|them) to (?:complete the transaction|accept it))/i;
    const REGEX_NOTIF_OFERTA_CONFIRMACAO = /(?:o item foi ofertado a\b|the item (?:was|has been) offered to\b|agora cabe a ele ou ela (?:completar a transa[çc][ãa]o|aceit[áa]-l[oa])|now it(?:'s| is) up to (?:him or her|them) to (?:complete the transaction|accept it)|item ofertado|item offered|oferta enviada|offer sent)/i;
    const REGEX_NOTIF_ACEITE_BARRA = /(?:voc[êe] aceitou a oferta\.?\s*parab[ée]ns!?|you accepted the offer\.?\s*congratulations!?)/i;
    const REGEX_NOTIF_RETIRADA_BARRA = /(?:voc[êe] cancelou a oferta\.?|you cancell?ed (?:the )?offer\.?|a oferta foi retirada|voc[êe] retirou a oferta|you withdrew (?:the )?offer|offer (?:was |has been )?(?:withdrawn|cancell?ed))/i;
    const REGEX_NOTIF_TRADE_GERAL = /(?:o item foi transferido com sucesso para|the item was successfully transferred to|item has been successfully transferred to|você aceitou|você comprou|você rejeitou|você cancelou a oferta|you accepted|you purchased|you rejected|you cancell?ed (?:the )?offer|item ofertado|item offered|o item foi ofertado a\b|the item (?:was|has been) offered to\b|a oferta foi retirada|você retirou a oferta|withdrawn)/i;
    const KEY_SESSION_OCULTAR_NOTIF_UNICA = "pm_trade_ocultar_notif_unica_v1";
    const KEY_SESSION_RESUMO_ACEITOS = "pm_trade_resumo_aceitos_v1";
    function salvarResumoAceitesSessao(porRemetenteObj) {
      try {
        sessionStorage.setItem(KEY_SESSION_RESUMO_ACEITOS, JSON.stringify({
          expiresAt: Date.now() + 6e4,
          porRemetente: porRemetenteObj
        }));
      } catch (_) {
      }
    }
    function lerResumoAceitesSessao() {
      try {
        const raw = sessionStorage.getItem(KEY_SESSION_RESUMO_ACEITOS);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (!parsed || !parsed.expiresAt || Date.now() > parsed.expiresAt) {
          sessionStorage.removeItem(KEY_SESSION_RESUMO_ACEITOS);
          return null;
        }
        return parsed.porRemetente || null;
      } catch (_) {
        return null;
      }
    }
    function limparResumoAceitesSessao() {
      try {
        sessionStorage.removeItem(KEY_SESSION_RESUMO_ACEITOS);
      } catch (_) {
      }
    }
    const GRUPOS_NOTIFICACAO_DOM = [
      {
        tipo: "transferencia",
        regex: REGEX_NOTIF_TRANSFERENCIA,
        extrairDestino(texto) {
          const m = texto.match(/(?:para|to)\s+(.+?)\.?$/i);
          return m && m[1] ? m[1].trim() : "";
        },
        formatarResumo(total, destino) {
          return destino ? `${total} itens transferidos com sucesso para ${destino}.` : `${total} itens transferidos com sucesso.`;
        },
        ocultarSeUnica: () => deveOcultarNotificacaoUnica()
      },
      {
        tipo: "oferta",
        regex: REGEX_NOTIF_OFERTA_BARRA,
        extrairDestino(texto) {
          const m = texto.match(/(?:o item foi ofertado a|the item (?:was|has been) offered to)\s+(.+?)(?:\.\s*(?:agora|now)|\.|$)/i);
          return m && m[1] ? m[1].trim() : "";
        },
        extrairModo(texto) {
          return /aceit[áa]-l[oa]|accept it/i.test(texto) ? "aceitar" : "transacao";
        },
        formatarResumo(total, destino, modo) {
          const complemento = modo === "aceitar" ? "Agora cabe a ele ou ela aceitá-los." : "Agora cabe a ele ou ela completar a transação.";
          return destino ? `Os itens foram ofertados a ${destino}. ${complemento}` : `Os itens foram ofertados. ${complemento}`;
        },
        ocultarSeUnica: () => false
      },
      {
        tipo: "retirada",
        regex: REGEX_NOTIF_RETIRADA_BARRA,
        extrairDestino() {
          return "";
        },
        formatarResumo(total) {
          return total === 1 ? "Você cancelou 1 oferta." : `Você cancelou ${total} ofertas.`;
        },
        ocultarSeUnica: () => false
      }
    ];
    function marcarLimpezaNotificacaoRecente() {
      try {
        sessionStorage.setItem(KEY_SESSION_OCULTAR_NOTIF_UNICA, String(Date.now() + 3e4));
      } catch (_) {
      }
    }
    function deveOcultarNotificacaoUnica() {
      try {
        const ate = Number(sessionStorage.getItem(KEY_SESSION_OCULTAR_NOTIF_UNICA) || 0);
        if (!ate) return false;
        if (Date.now() <= ate) return true;
        sessionStorage.removeItem(KEY_SESSION_OCULTAR_NOTIF_UNICA);
      } catch (_) {
      }
      return false;
    }
    function coletarBarrasPorRegexDOM(rootDoc, regex) {
      const doc = rootDoc || document;
      const raiz = doc.body || doc.documentElement;
      if (!raiz) return [];
      return Array.from(raiz.querySelectorAll("div, p, li, span, td")).filter((el) => {
        if (el.closest("#char-itens-trade-painel, #popmundo-utils-janela-principal, .box, .boxcontent, #ppm-sidemenu, #ppm-footer, #checkedlist, table")) {
          return false;
        }
        if (el.dataset && el.dataset.pmTradeCompactado) return false;
        const texto = limparTexto2(el);
        if (!texto || texto.length > 260) return false;
        if (!regex.test(texto)) return false;
        const temFilhoMaisEspecifico = Array.from(el.querySelectorAll("div, p, li, span, td")).some(
          (child) => child !== el && regex.test(limparTexto2(child))
        );
        return !temFilhoMaisEspecifico;
      });
    }
    function compactarGrupoNotificacoesDOM(doc, config) {
      const barras = coletarBarrasPorRegexDOM(doc, config.regex);
      if (!barras.length) return;
      const visiveis = barras.filter((el) => el.style.display !== "none");
      if (!visiveis.length) return;
      const porDestino = /* @__PURE__ */ new Map();
      visiveis.forEach((el) => {
        const destino = config.extrairDestino(limparTexto2(el));
        if (!porDestino.has(destino)) porDestino.set(destino, []);
        porDestino.get(destino).push(el);
      });
      const raiz = doc.body || doc.documentElement;
      for (const [destino, grupo] of porDestino.entries()) {
        const modoGrupo = typeof config.extrairModo === "function" ? config.extrairModo(limparTexto2(grupo[0])) : "";
        const jaExisteResumo = raiz ? Array.from(raiz.querySelectorAll(`[data-pm-trade-compactado="${config.tipo}"]`)).find(
          (el) => el.style.display !== "none" && (el.dataset.pmTradeDestino || "") === destino
        ) : null;
        if (jaExisteResumo) {
          const totalAnterior = parseInt(jaExisteResumo.dataset.pmTradeTotal || "1", 10) || 1;
          const novoTotal = totalAnterior + grupo.length;
          const modoPersistido = jaExisteResumo.dataset.pmTradeModo || modoGrupo;
          jaExisteResumo.dataset.pmTradeTotal = String(novoTotal);
          if (modoPersistido) jaExisteResumo.dataset.pmTradeModo = modoPersistido;
          jaExisteResumo.textContent = config.formatarResumo(novoTotal, destino, modoPersistido);
          grupo.forEach((el) => {
            el.style.setProperty("display", "none", "important");
          });
          continue;
        }
        if (grupo.length === 1) {
          if (config.ocultarSeUnica()) {
            grupo[0].style.setProperty("display", "none", "important");
          }
          continue;
        }
        const barraPrincipal = grupo[0];
        barraPrincipal.dataset.pmTradeCompactado = config.tipo;
        barraPrincipal.dataset.pmTradeTotal = String(grupo.length);
        barraPrincipal.dataset.pmTradeDestino = destino;
        if (modoGrupo) barraPrincipal.dataset.pmTradeModo = modoGrupo;
        barraPrincipal.textContent = config.formatarResumo(grupo.length, destino, modoGrupo);
        for (let i = 1; i < grupo.length; i++) {
          grupo[i].style.setProperty("display", "none", "important");
        }
      }
    }
    function compactarGrupoAceitesDOM(doc) {
      const barras = coletarBarrasPorRegexDOM(doc, REGEX_NOTIF_ACEITE_BARRA);
      if (!barras.length) return;
      const visiveis = barras.filter((el) => el.style.display !== "none");
      if (!visiveis.length) return;
      const porRemetente = lerResumoAceitesSessao();
      if (porRemetente && Object.keys(porRemetente).length > 0) {
        const entries = Object.entries(porRemetente).filter(([, qtd]) => Number(qtd) > 0);
        if (entries.length > 0) {
          let ultimaBarra = null;
          entries.forEach(([remetente, qtd], idx) => {
            const rotuloQtd = Number(qtd) === 1 ? "1 item" : `${qtd} itens`;
            const textoLinha = remetente ? `Você aceitou ${rotuloQtd} de ${remetente}` : `Você aceitou ${rotuloQtd}`;
            let barra = visiveis[idx];
            if (!barra) {
              barra = visiveis[0].cloneNode(false);
              barra.style.removeProperty("display");
              ultimaBarra.insertAdjacentElement("afterend", barra);
            }
            barra.dataset.pmTradeCompactado = "aceite";
            barra.dataset.pmTradeTotal = String(qtd);
            barra.textContent = textoLinha;
            ultimaBarra = barra;
          });
          for (let i = entries.length; i < visiveis.length; i++) {
            visiveis[i].style.setProperty("display", "none", "important");
          }
          limparResumoAceitesSessao();
          return;
        }
      }
      const raiz = doc.body || doc.documentElement;
      const jaExisteResumo = raiz ? Array.from(raiz.querySelectorAll('[data-pm-trade-compactado="aceite"]')).find((el) => el.style.display !== "none") : null;
      if (jaExisteResumo) {
        const totalAnterior = parseInt(jaExisteResumo.dataset.pmTradeTotal || "1", 10) || 1;
        const novoTotal = totalAnterior + visiveis.length;
        jaExisteResumo.dataset.pmTradeTotal = String(novoTotal);
        if (!/ de /.test(jaExisteResumo.textContent || "")) {
          jaExisteResumo.textContent = novoTotal === 1 ? "Você aceitou 1 item" : `Você aceitou ${novoTotal} itens`;
        }
        visiveis.forEach((el) => {
          el.style.setProperty("display", "none", "important");
        });
        return;
      }
      if (visiveis.length >= 2) {
        const barraPrincipal = visiveis[0];
        barraPrincipal.dataset.pmTradeCompactado = "aceite";
        barraPrincipal.dataset.pmTradeTotal = String(visiveis.length);
        barraPrincipal.textContent = `Você aceitou ${visiveis.length} itens`;
        for (let i = 1; i < visiveis.length; i++) {
          visiveis[i].style.setProperty("display", "none", "important");
        }
      }
    }
    function limparOuCompactarNotificacoesTransferenciaDOM(rootDoc) {
      const doc = rootDoc || document;
      for (const grupo of GRUPOS_NOTIFICACAO_DOM) {
        compactarGrupoNotificacoesDOM(doc, grupo);
      }
      compactarGrupoAceitesDOM(doc);
    }
    function iniciarObservadorNotificacoesTransferencia() {
      const alvo = document.body || document.documentElement;
      if (!alvo || alvo.dataset.pmTradeObserverAtivo === "1") return;
      alvo.dataset.pmTradeObserverAtivo = "1";
      limparOuCompactarNotificacoesTransferenciaDOM(document);
      let timerDebounce = null;
      const observer = new MutationObserver(() => {
        if (timerDebounce) clearTimeout(timerDebounce);
        timerDebounce = setTimeout(() => {
          limparOuCompactarNotificacoesTransferenciaDOM(document);
        }, 60);
      });
      observer.observe(alvo, { childList: true, subtree: true });
    }
    async function consumirFilaNotificacoesSessaoBackground(urlBase, regexAlvo = REGEX_NOTIF_TRANSFERENCIA) {
      const urlCharPrincipal = `${window.location.origin}/World/Popmundo.aspx/Character`;
      const urlsLimpeza = [urlCharPrincipal, urlBase].filter((u, idx, arr) => u && arr.indexOf(u) === idx);
      for (const u of urlsLimpeza) {
        for (let tentativa = 0; tentativa < 2; tentativa++) {
          try {
            const html = await buscarPaginaBackground(u, { usarDelay: false });
            if (!regexAlvo.test(html)) {
              break;
            }
            await sleep2(DELAY_LIMPEZA_NOTIF_MS);
          } catch (_) {
            break;
          }
        }
      }
    }
    function obterIdOutroPersonagemNaTela() {
      const pathname = window.location.pathname || "";
      const mOffer = pathname.match(/\/Character\/OfferItem\/(\d+)/i);
      if (mOffer && mOffer[1]) return String(mOffer[1]).trim();
      const mChar = pathname.match(/\/World\/Popmundo\.aspx\/Character\/(\d+)(?:$|[?#])/i);
      if (mChar && mChar[1]) {
        const idAlvo = String(mChar[1]).trim();
        const idHolder = limparTexto2(document.querySelector(".idHolder"));
        if (idHolder && idHolder === idAlvo) return null;
        return idAlvo;
      }
      const linkOffer = document.querySelector('a[href*="/World/Popmundo.aspx/Character/OfferItem/"]');
      if (linkOffer) {
        const href = linkOffer.getAttribute("href") || "";
        const mLink = href.match(/\/Character\/OfferItem\/(\d+)/i);
        if (mLink && mLink[1]) return String(mLink[1]).trim();
      }
      return null;
    }
    function extrairNomeLimpoElemento(el) {
      if (!el) return "";
      let nome = "";
      el.childNodes.forEach((n) => {
        if (n.nodeType === Node.TEXT_NODE) nome += n.textContent;
      });
      nome = nome.replace(/\s+/g, " ").trim();
      if (!nome) {
        nome = limparTexto2(el);
      }
      return nome;
    }
    function obterNomeOutroPersonagemNaTela(doc, targetCharId) {
      const root = doc || document;
      const ehTituloGenerico = (txt) => !txt || /^ofertar\s+um\s+item$|^offer\s+an?\s+item$|^personagem$|^character$/i.test(txt);
      if (targetCharId) {
        const linkAlvo = Array.from(root.querySelectorAll(`a[href*="/Character/${targetCharId}"]`)).find((a) => {
          const href = a.getAttribute("href") || "";
          const txt = limparTexto2(a);
          return new RegExp(`/Character/${targetCharId}(?:$|[?#])`, "i").test(href) && txt && !ehTituloGenerico(txt);
        });
        if (linkAlvo) {
          return limparTexto2(linkAlvo);
        }
        const presBox = root.querySelector(".charPresBox");
        if (presBox) {
          const idPres = limparTexto2(presBox.querySelector(".idHolder"));
          if (!idPres || idPres === String(targetCharId)) {
            const nomePres = extrairNomeLimpoElemento(presBox.querySelector("h2"));
            if (!ehTituloGenerico(nomePres)) return nomePres;
          }
        }
      }
      const headings = root.querySelectorAll("#ppm-content h1, #ppm-content h2");
      for (const h of headings) {
        const nome = extrairNomeLimpoElemento(h);
        if (!ehTituloGenerico(nome)) {
          return nome;
        }
      }
      return "";
    }
    function obterUrlOfferItem(targetCharId) {
      const pathname = window.location.pathname || "";
      if (/\/Character\/OfferItem/i.test(pathname)) {
        return window.location.href;
      }
      if (targetCharId) {
        return `${window.location.origin}/World/Popmundo.aspx/Character/OfferItem/${targetCharId}`;
      }
      const linkOffer = document.querySelector('a[href*="/World/Popmundo.aspx/Character/OfferItem"]');
      return linkOffer && linkOffer.href ? linkOffer.href : null;
    }
    function obterUrlItemsOffered() {
      const pathname = window.location.pathname || "";
      if (/\/Character\/ItemsOffered/i.test(pathname)) {
        return window.location.href;
      }
      const linkOffered = document.querySelector('a[href*="/World/Popmundo.aspx/Character/ItemsOffered"]');
      return linkOffered && linkOffered.href ? linkOffered.href : `${window.location.origin}/World/Popmundo.aspx/Character/ItemsOffered`;
    }
    function isPlaceholderOptionOffer(opt) {
      if (!opt) return true;
      const v = String(opt.value || "").trim();
      const t = limparTexto2(opt).toLowerCase();
      return !v || v === "0" || !t || t === "-" || t.startsWith("select") || t.startsWith("choose") || t.startsWith("selecione");
    }
    function encontrarSelectOfertarItem(doc) {
      const direto = doc.querySelector("#ctl00_cphLeftColumn_ctl00_ddlItem") || doc.querySelector('select[id*="ddlItem"]');
      if (direto) return direto;
      const rotulo = encontrarElementoMaisEspecificoPorTexto(doc, /selecione um item para ofertar/i);
      if (rotulo) {
        const pai = rotulo.closest(".box, div, td, form") || rotulo.parentElement;
        if (pai) {
          const selects = Array.from(pai.querySelectorAll("select"));
          const aposRotulo = selects.find((s) => Boolean(rotulo.compareDocumentPosition(s) & Node.DOCUMENT_POSITION_FOLLOWING));
          if (aposRotulo) return aposRotulo;
          if (selects[0]) return selects[0];
        }
      }
      return null;
    }
    function encontrarCampoPrecoOferta(doc) {
      const direto = doc.querySelector("#ctl00_cphLeftColumn_ctl00_txtPriceTag") || doc.querySelector('input[id*="txtPriceTag"]');
      if (direto) return direto;
      const rotulo = encontrarElementoMaisEspecificoPorTexto(doc, /eu vendo este item por/i);
      if (rotulo) {
        const pai = rotulo.closest("p, div, tr, td") || rotulo.parentElement;
        if (pai) {
          const inp = pai.querySelector('input[type="text"], input[type="number"], input:not([type="hidden"]):not([type="checkbox"]):not([type="submit"])');
          if (inp) return inp;
        }
      }
      return null;
    }
    function encontrarCheckboxEntregaOferta(doc) {
      const direto = doc.querySelector("#ctl00_cphLeftColumn_ctl00_chkDelivery") || doc.querySelector('input[id*="chkDelivery"]');
      if (direto) return direto;
      const rotulo = encontrarElementoMaisEspecificoPorTexto(doc, /pagar pela taxa de entrega/i);
      if (rotulo) {
        if (rotulo.tagName && rotulo.tagName.toLowerCase() === "input" && rotulo.type === "checkbox") {
          return rotulo;
        }
        const pai = rotulo.closest("label, p, div, tr, td") || rotulo.parentElement;
        if (pai) {
          const chk = pai.querySelector('input[type="checkbox"]');
          if (chk) return chk;
        }
      }
      return null;
    }
    function encontrarBotaoOfertarItem(doc) {
      const direto = doc.querySelector("#ctl00_cphLeftColumn_ctl00_btnGive") || doc.querySelector('input[id*="btnGive"][type="submit"]');
      if (direto) return direto;
      const candidatos = Array.from(doc.querySelectorAll('input[type="submit"], input[type="button"], button'));
      return candidatos.find((el) => {
        const txt = `${el.value || ""} ${el.textContent || ""}`.trim().toLowerCase();
        return /^ofertar item$/i.test(txt) || /ofertar item/i.test(txt) || /^offer item$/i.test(txt);
      }) || null;
    }
    function extrairItensOfferDoDocumento(doc) {
      const ddl = encontrarSelectOfertarItem(doc);
      if (!ddl) return [];
      const lista = [];
      Array.from(ddl.options).forEach((opt) => {
        if (!isPlaceholderOptionOffer(opt)) {
          lista.push({
            value: String(opt.value),
            text: limparTexto2(opt)
          });
        }
      });
      return lista;
    }
    function extrairLinkItemOferta(container) {
      if (!container) return null;
      const links = Array.from(container.querySelectorAll("a[href]"));
      return links.find((a) => {
        const href = a.getAttribute("href") || "";
        const texto = limparTexto2(a);
        if (!texto) return false;
        if (/\/Character\/\d+|\/City\/\d+/i.test(href)) return false;
        return /\/Item\/|\/ItemType\/|Item|Details|Object/i.test(href) || Boolean(a.closest("b, strong, h3, h4")) || Boolean(a.querySelector("b, strong"));
      }) || links.find((a) => {
        const href = a.getAttribute("href") || "";
        return Boolean(limparTexto2(a)) && !/\/Character\/\d+|\/City\/\d+/i.test(href);
      }) || null;
    }
    function extrairRemetenteOferta(container, offerBox) {
      const buscarLinkChar = (el) => {
        if (!el) return null;
        const links = Array.from(el.querySelectorAll("a[href]"));
        return links.find((a) => {
          if (a.closest(".charPresBox")) return false;
          const href = a.getAttribute("href") || "";
          const txt = limparTexto2(a);
          if (!txt) return false;
          if (/\/Character\/(?:OfferItem|ItemsOffered|ItemDetails|Item)\b/i.test(href)) return false;
          return /\/Character\/\d+(?:$|[?#])/i.test(href);
        }) || null;
      };
      const linkDireto = buscarLinkChar(container);
      if (linkDireto) {
        return limparTexto2(linkDireto);
      }
      const texto = limparTexto2(container);
      const matchTexto = texto.match(/(?:ofertado por|enviado por|presente de|offered by|from)\s+([^.,:\n]+?)(?=\s*(?:custo|cost|rejeitar|comprar|aceitar|reject|buy|accept|\||$))/i);
      if (matchTexto && matchTexto[1]) {
        return matchTexto[1].trim();
      }
      if (offerBox) {
        const secao = container.closest(".box") || offerBox;
        let anterior = container.previousElementSibling;
        while (anterior) {
          const linkAnt = buscarLinkChar(anterior);
          if (linkAnt) return limparTexto2(linkAnt);
          anterior = anterior.previousElementSibling;
        }
        const linkBox = buscarLinkChar(secao);
        if (linkBox) return limparTexto2(linkBox);
      }
      return "";
    }
    function extrairNomeEIdItemOferta(container) {
      if (!container) return { nome: "", itemId: null };
      const linkItem = extrairLinkItemOferta(container);
      if (linkItem) {
        const href = linkItem.getAttribute("href") || "";
        const matchId = href.match(/\/(?:Item|ItemDetails|Object)\/(\d+)/i) || href.match(/[?&]ItemID=(\d+)/i);
        return {
          nome: limparTexto2(linkItem),
          itemId: matchId && matchId[1] ? String(matchId[1]) : null
        };
      }
      const bold = container.querySelector("b, strong");
      if (bold && limparTexto2(bold)) {
        return { nome: limparTexto2(bold), itemId: null };
      }
      return { nome: "", itemId: null };
    }
    function extrairCustoOferta(container) {
      if (!container) return "";
      const textoLimpo = limparTexto2(container);
      if (!textoLimpo) return "";
      const match = textoLimpo.match(
        /(?:custo|cost)\s*:\s*(.+?)(?=\s+(?:Rejeitar|Comprar|Aceitar presente|Retirar|Reject|Buy|Accept gift|Withdraw|Retract|Cancel)\b|$)/i
      );
      if (!match || !match[1]) return "";
      const valorBruto = match[1].trim();
      const ehGratis = /^(grátis|gratis|free|0,00(?:\s*m\$)?|0\.00(?:\s*m\$)?)$/i.test(valorBruto);
      return ehGratis ? "Grátis" : valorBruto;
    }
    function coletarErrosTextoDocumento(doc) {
      const blocosErro = Array.from(
        doc.querySelectorAll('.error, .notification-error, .notificationError, .validation-summary-errors, #ctl00_cphLeftColumn_ctl00_lblError, span[style*="color:Red"], span[style*="color: red"], font[color="red"]')
      ).map((el) => limparTexto2(el)).filter(Boolean);
      return blocosErro.join(" ");
    }
    function classificarBotoesOferta(container) {
      const inputs = Array.from(container.querySelectorAll('input[type="submit"], button[type="submit"]'));
      let acceptBtn = null;
      let acceptPayBtn = null;
      let rejectBtn = null;
      inputs.forEach((inp) => {
        const val = String(inp.value || inp.textContent || "").trim();
        const id = String(inp.id || inp.name || "");
        if (/purchase,\s*and pay delivery|comprar,?\s*e\s*pagar|aceitar.*pagar|accept.*pay|pagar.*entrega/i.test(val) || /btnAcceptAndPay$/i.test(id)) {
          acceptPayBtn = inp;
        } else if (/^purchase$|^accept$|^aceitar$|^comprar$|^aceitar presente$|^accept gift$/i.test(val) || /btnAccept$/i.test(id)) {
          acceptBtn = inp;
        } else if (/^reject$|^rejeitar$|^recusar$/i.test(val) || /btnReject$/i.test(id)) {
          rejectBtn = inp;
        }
      });
      return { acceptBtn, acceptPayBtn, rejectBtn };
    }
    function encontrarBotaoRetirarOferta(container) {
      const inputs = Array.from(container.querySelectorAll('input[type="submit"], button[type="submit"]'));
      return inputs.find((inp) => {
        const val = String(inp.value || inp.textContent || "").trim();
        const id = String(inp.id || inp.name || "");
        return /retirar a oferta|retirar oferta|withdraw.*offer|retract.*offer|cancel.*offer/i.test(val) || /btnWithdraw|btnCancel|btnRetract|btnRemove/i.test(id);
      }) || null;
    }
    function encontrarBoxPorTitulo(doc, regexTitulo, regexExcluir = null) {
      const boxes = Array.from(doc.querySelectorAll(".box")).filter((b) => {
        const txt = limparTexto2(b);
        if (!regexTitulo.test(txt)) return false;
        if (regexExcluir && regexExcluir.test(txt)) return false;
        return true;
      });
      boxes.sort((a, b) => a.querySelectorAll(".box").length - b.querySelectorAll(".box").length);
      return boxes[0] || null;
    }
    function coletarContainersOfertaDoBox(offerBox, temBotoesValidos) {
      if (!offerBox) return [];
      const linhasTabela = Array.from(offerBox.querySelectorAll("table.data tbody tr, table.data tr, tr")).filter((tr) => {
        if (tr.closest("#char-itens-trade-painel")) return false;
        const temTrFilhaComBotoes = Array.from(tr.querySelectorAll("tr")).some(
          (sub) => sub !== tr && sub.querySelector('input[type="submit"], button[type="submit"]')
        );
        if (temTrFilhaComBotoes) return false;
        return temBotoesValidos(tr);
      });
      const outrosBlocos = Array.from(offerBox.querySelectorAll("div, p, li")).filter((el) => {
        if (el.closest("#char-itens-trade-painel")) return false;
        if (linhasTabela.some((tr) => tr === el || tr.contains(el))) return false;
        const temSubContainerComBotoes = Array.from(el.querySelectorAll("div, p, li, tr")).some(
          (child) => child !== el && child.querySelector('input[type="submit"], button[type="submit"]')
        );
        if (temSubContainerComBotoes) return false;
        return temBotoesValidos(el);
      });
      return [...linhasTabela, ...outrosBlocos];
    }
    function resolverOfertaSnapshot(alvoSnapshot, ofertasAtuais, removidosPorDescricao) {
      if (alvoSnapshot.itemId) {
        return ofertasAtuais.find((o) => o.itemId === alvoSnapshot.itemId) || null;
      }
      const removidosAntes = removidosPorDescricao.get(alvoSnapshot.descricao) || 0;
      const ordinalEsperado = Math.max(0, alvoSnapshot.ordinal - removidosAntes);
      const daMesmaDescricao = ofertasAtuais.filter((o) => !o.itemId && o.descricao === alvoSnapshot.descricao);
      return daMesmaDescricao[ordinalEsperado] || null;
    }
    function extrairOfertasRecebidasDoDocumento(doc) {
      const offerBox = encontrarBoxPorTitulo(
        doc,
        /items you are being offered|itens sendo ofertados a você|itens sendo ofertados a voce|oferecidos a você|oferecidos a voce/i,
        /^(?:itens que você está ofertando|itens que voce esta ofertando|items you are offering)\b/i
      ) || doc;
      const candidatos = coletarContainersOfertaDoBox(offerBox, (el) => {
        const { acceptBtn, acceptPayBtn, rejectBtn } = classificarBotoesOferta(el);
        return Boolean(acceptBtn || acceptPayBtn || rejectBtn);
      });
      const ofertas = [];
      const vistos = /* @__PURE__ */ new Set();
      const ocorrenciasPorDescricao = /* @__PURE__ */ new Map();
      candidatos.forEach((container, idx) => {
        const { acceptBtn, acceptPayBtn, rejectBtn } = classificarBotoesOferta(container);
        if (!acceptBtn && !acceptPayBtn && !rejectBtn) return;
        const nomeRef = acceptBtn || acceptPayBtn || rejectBtn;
        const actionName = nomeRef.getAttribute("name") || nomeRef.getAttribute("id") || `row_${idx}`;
        if (vistos.has(actionName)) return;
        vistos.add(actionName);
        const { nome: nomeExtraido, itemId } = extrairNomeEIdItemOferta(container);
        const nomeItem = nomeExtraido || `Item #${ofertas.length + 1}`;
        const remetente = extrairRemetenteOferta(container, offerBox);
        const custoRotulo = extrairCustoOferta(container);
        const descricao = custoRotulo ? `${nomeItem} - ${custoRotulo}` : nomeItem;
        const ordinal = ocorrenciasPorDescricao.get(descricao) || 0;
        ocorrenciasPorDescricao.set(descricao, ordinal + 1);
        const key = itemId ? `id:${itemId}` : `occ:${descricao}::${ordinal}`;
        ofertas.push({
          index: ofertas.length,
          key,
          itemId,
          ordinal,
          remetente,
          descricao,
          custoRotulo,
          hasAccept: Boolean(acceptBtn),
          hasAcceptPay: Boolean(acceptPayBtn),
          hasReject: Boolean(rejectBtn),
          acceptName: acceptBtn ? acceptBtn.getAttribute("name") || acceptBtn.getAttribute("id") : null,
          acceptValue: acceptBtn ? acceptBtn.getAttribute("value") || "Comprar" : null,
          acceptPayName: acceptPayBtn ? acceptPayBtn.getAttribute("name") || acceptPayBtn.getAttribute("id") : null,
          acceptPayValue: acceptPayBtn ? acceptPayBtn.getAttribute("value") || "Purchase, and pay delivery" : null,
          rejectName: rejectBtn ? rejectBtn.getAttribute("name") || rejectBtn.getAttribute("id") : null,
          rejectValue: rejectBtn ? rejectBtn.getAttribute("value") || "Rejeitar" : null
        });
      });
      return ofertas;
    }
    function extrairOfertasEnviadasDoDocumento(doc) {
      const offerBox = encontrarBoxPorTitulo(
        doc,
        /itens que você está ofertando|itens que voce esta ofertando|items you are offering|items offered by you|items you have offered/i
      );
      if (!offerBox) return [];
      const candidatos = coletarContainersOfertaDoBox(offerBox, (el) => Boolean(encontrarBotaoRetirarOferta(el)));
      const ofertas = [];
      const vistos = /* @__PURE__ */ new Set();
      const ocorrenciasPorDescricao = /* @__PURE__ */ new Map();
      candidatos.forEach((container, idx) => {
        const withdrawBtn = encontrarBotaoRetirarOferta(container);
        if (!withdrawBtn) return;
        const actionName = withdrawBtn.getAttribute("name") || withdrawBtn.getAttribute("id") || `withdraw_${idx}`;
        if (vistos.has(actionName)) return;
        vistos.add(actionName);
        const { nome: nomeExtraido, itemId } = extrairNomeEIdItemOferta(container);
        const nomeItem = nomeExtraido || `Item #${ofertas.length + 1}`;
        let destinatario = extrairRemetenteOferta(container, offerBox);
        if (!destinatario) {
          const mDest = limparTexto2(container).match(/(?:oferecido a|offered to)\s+([^.\n]+?)(?=\s+em\b|\s+on\b|\.|,|$)/i);
          if (mDest && mDest[1]) destinatario = mDest[1].trim();
        }
        const custoRotulo = extrairCustoOferta(container);
        const partesDesc = [nomeItem];
        if (destinatario) partesDesc.push(`para ${destinatario}`);
        if (custoRotulo) partesDesc.push(custoRotulo);
        const descricao = partesDesc.join(" - ");
        const ordinal = ocorrenciasPorDescricao.get(descricao) || 0;
        ocorrenciasPorDescricao.set(descricao, ordinal + 1);
        const key = itemId ? `id:${itemId}` : `occ:${descricao}::${ordinal}`;
        ofertas.push({
          index: ofertas.length,
          key,
          itemId,
          ordinal,
          nomeItem,
          destinatario,
          custoRotulo,
          descricao,
          withdrawName: actionName,
          withdrawValue: withdrawBtn.getAttribute("value") || "Retirar a oferta deste item"
        });
      });
      return ofertas;
    }
    function criarPainelCharItensTrade(alvoMontagem) {
      if (document.getElementById("char-itens-trade-painel")) return true;
      const ehPaginaItemsOffered = /\/Character\/ItemsOffered/i.test(window.location.pathname);
      const targetCharId = obterIdOutroPersonagemNaTela();
      let targetCharName = obterNomeOutroPersonagemNaTela(document, targetCharId);
      const urlOfferItem = obterUrlOfferItem(targetCharId);
      const urlItemsOffered = obterUrlItemsOffered();
      const painel = document.createElement("div");
      painel.id = "char-itens-trade-painel";
      painel.style.cssText = [
        "position:fixed",
        "bottom:16px",
        "right:16px",
        "z-index:2147483647",
        "width:348px",
        "max-width:calc(100vw - 32px)",
        "max-height:calc(100vh - 32px)",
        "overflow-y:auto",
        "background:#181b22",
        "color:#ffffff",
        "border:1px solid #3c4459",
        "border-radius:12px",
        "padding:12px 13px",
        'font-family:"Segoe UI",Arial,sans-serif',
        "font-size:12px",
        "box-shadow:0 10px 24px rgba(0,0,0,0.5)",
        "box-sizing:border-box"
      ].join(";");
      const cabecalho = document.createElement("div");
      cabecalho.style.cssText = [
        "display:flex",
        "align-items:center",
        "justify-content:space-between",
        "gap:8px",
        "padding-bottom:8px",
        "margin-bottom:10px",
        "border-bottom:1px solid #2e3547"
      ].join(";");
      const tituloWrap = document.createElement("div");
      tituloWrap.style.cssText = "display:flex;align-items:center;gap:7px;";
      const dot = document.createElement("span");
      dot.style.cssText = [
        "width:9px",
        "height:9px",
        "border-radius:50%",
        "background:#f472b6",
        "flex-shrink:0"
      ].join(";");
      const titulo = document.createElement("span");
      titulo.textContent = "Char - Itens trade";
      titulo.style.cssText = "font-size:14px;font-weight:700;color:#ffffff;";
      const btnMin = document.createElement("button");
      btnMin.type = "button";
      btnMin.textContent = "−";
      btnMin.title = "Minimizar ou expandir painel";
      btnMin.style.cssText = [
        "background:#252b3a",
        "color:#ffffff",
        "border:1px solid #414a61",
        "border-radius:6px",
        "padding:2px 8px",
        "font-size:12px",
        "font-weight:700",
        "cursor:pointer"
      ].join(";");
      const btnFechar = document.createElement("button");
      btnFechar.type = "button";
      btnFechar.textContent = "×";
      btnFechar.title = "Fechar módulo";
      btnFechar.style.cssText = [
        "background:#3a1f24",
        "color:#fecdd3",
        "border:1px solid #7c3541",
        "border-radius:6px",
        "padding:2px 8px",
        "font-size:12px",
        "font-weight:700",
        "cursor:pointer"
      ].join(";");
      btnFechar.onclick = () => {
        if (instanciaAtiva && typeof instanciaAtiva.desmontar === "function") {
          instanciaAtiva.desmontar();
        } else {
          desmontar();
        }
        if (typeof onFecharCallback === "function") {
          onFecharCallback();
        }
      };
      const dirControles = document.createElement("div");
      dirControles.style.cssText = "display:flex;align-items:center;gap:5px;flex-shrink:0;";
      dirControles.appendChild(btnMin);
      dirControles.appendChild(btnFechar);
      tituloWrap.appendChild(dot);
      tituloWrap.appendChild(titulo);
      cabecalho.appendChild(tituloWrap);
      cabecalho.appendChild(dirControles);
      const corpo = document.createElement("div");
      let minimizado = false;
      btnMin.onclick = () => {
        minimizado = !minimizado;
        corpo.style.display = minimizado ? "none" : "block";
        btnMin.textContent = minimizado ? "+" : "−";
      };
      const statusBox = document.createElement("div");
      statusBox.textContent = "Pronto para operar em segundo plano.";
      statusBox.style.cssText = [
        "background:#232836",
        "border:1px solid #394157",
        "border-left:3px solid #f472b6",
        "border-radius:7px",
        "padding:6px 9px",
        "margin-bottom:10px",
        "font-size:11px",
        "font-weight:600",
        "color:#ffffff"
      ].join(";");
      const tabsRow = document.createElement("div");
      tabsRow.style.cssText = "display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:10px;";
      const tabEnviar = document.createElement("button");
      tabEnviar.type = "button";
      tabEnviar.textContent = "📤 Enviar Item";
      const tabReceber = document.createElement("button");
      tabReceber.type = "button";
      tabReceber.textContent = "📥 Recebidos";
      tabsRow.appendChild(tabEnviar);
      tabsRow.appendChild(tabReceber);
      const secEnviar = document.createElement("div");
      secEnviar.style.cssText = "background:#1e2330;border:1px solid #2f364a;border-radius:9px;padding:9px 10px;";
      const alvoInfo = document.createElement("div");
      function atualizarTextoAlvoInfo() {
        alvoInfo.innerHTML = "";
        if (targetCharId) {
          alvoInfo.style.cssText = "font-size:11px;font-weight:700;color:#7dd3fc;margin-bottom:7px;line-height:1.35;";
          const linhaId = document.createElement("div");
          linhaId.textContent = `Personagem alvo detectado: ID ${targetCharId}`;
          alvoInfo.appendChild(linhaId);
          if (targetCharName) {
            const linhaNome = document.createElement("div");
            linhaNome.textContent = `Nome: ${targetCharName}`;
            linhaNome.style.cssText = "color:#e0f2fe;font-weight:600;margin-top:2px;";
            alvoInfo.appendChild(linhaNome);
          }
        } else if (urlOfferItem) {
          alvoInfo.style.cssText = "font-size:11px;font-weight:700;color:#7dd3fc;margin-bottom:7px;line-height:1.35;";
          alvoInfo.textContent = "Destino OfferItem detectado";
        } else {
          alvoInfo.style.cssText = [
            "background:#2d2616",
            "border:1px solid #b45309",
            "border-left:3px solid #f59e0b",
            "border-radius:8px",
            "padding:7px 9px",
            "margin-bottom:8px",
            "font-size:11px",
            "font-weight:700",
            "color:#fde047",
            "line-height:1.35",
            "box-shadow:0 2px 6px rgba(0,0,0,0.25)"
          ].join(";");
          alvoInfo.textContent = "Abra a página do outro personagem para poder enviar itens.";
        }
      }
      atualizarTextoAlvoInfo();
      const filtroEnviarInput = document.createElement("input");
      filtroEnviarInput.type = "search";
      filtroEnviarInput.placeholder = "Filtrar itens (ex: Bebida, Mate...)";
      filtroEnviarInput.style.cssText = [
        "width:100%",
        "padding:5px 8px",
        "background:#232733",
        "color:#ffffff",
        "border:1px solid #444c61",
        "border-radius:7px",
        "font-size:11px",
        "margin-bottom:7px",
        "box-sizing:border-box"
      ].join(";");
      const listaEnviarBox = document.createElement("div");
      listaEnviarBox.style.cssText = [
        "max-height:135px",
        "overflow-y:auto",
        "background:#181b22",
        "border:1px solid #2f364a",
        "border-radius:7px",
        "padding:6px",
        "margin-bottom:8px",
        "font-size:11px"
      ].join(";");
      listaEnviarBox.textContent = "Carregando itens do OfferItem em segundo plano...";
      const acoesSelecaoEnviar = document.createElement("div");
      acoesSelecaoEnviar.style.cssText = "display:flex;gap:6px;margin-bottom:8px;";
      const btnMarcarTodosEnviar = document.createElement("button");
      btnMarcarTodosEnviar.type = "button";
      btnMarcarTodosEnviar.textContent = "Marcar filtrados";
      btnMarcarTodosEnviar.style.cssText = "flex:1;padding:4px 7px;background:#282f40;color:#fff;border:1px solid #454f69;border-radius:6px;font-size:10px;font-weight:600;cursor:pointer;";
      const btnLimparSelEnviar = document.createElement("button");
      btnLimparSelEnviar.type = "button";
      btnLimparSelEnviar.textContent = "Limpar seleção";
      btnLimparSelEnviar.style.cssText = "flex:1;padding:4px 7px;background:#282f40;color:#fff;border:1px solid #454f69;border-radius:6px;font-size:10px;font-weight:600;cursor:pointer;";
      const btnRecarregarEnviar = document.createElement("button");
      btnRecarregarEnviar.type = "button";
      btnRecarregarEnviar.textContent = "↻";
      btnRecarregarEnviar.title = "Recarregar itens do OfferItem";
      btnRecarregarEnviar.style.cssText = "padding:4px 8px;background:#282f40;color:#fff;border:1px solid #454f69;border-radius:6px;font-size:11px;font-weight:700;cursor:pointer;";
      acoesSelecaoEnviar.appendChild(btnMarcarTodosEnviar);
      acoesSelecaoEnviar.appendChild(btnLimparSelEnviar);
      acoesSelecaoEnviar.appendChild(btnRecarregarEnviar);
      const configEnviarRow = document.createElement("div");
      configEnviarRow.style.cssText = "display:flex;gap:8px;align-items:center;margin-bottom:8px;";
      const precoEnviarInput = document.createElement("input");
      precoEnviarInput.type = "number";
      precoEnviarInput.min = "0";
      precoEnviarInput.step = "1";
      precoEnviarInput.value = "0";
      precoEnviarInput.placeholder = "Preço";
      precoEnviarInput.title = "Preço";
      precoEnviarInput.style.cssText = "flex:1;padding:5px 7px;background:#232733;color:#fff;border:1px solid #444c61;border-radius:6px;font-size:11px;";
      const lblPreco = document.createElement("span");
      lblPreco.textContent = "Preço:";
      lblPreco.style.cssText = "font-size:11px;color:#e5e7eb;";
      const lblEntregaEnviar = document.createElement("label");
      lblEntregaEnviar.style.cssText = "display:flex;align-items:center;gap:4px;font-size:11px;color:#e5e7eb;cursor:pointer;";
      const chkEntregaEnviar = document.createElement("input");
      chkEntregaEnviar.type = "checkbox";
      lblEntregaEnviar.appendChild(chkEntregaEnviar);
      lblEntregaEnviar.appendChild(document.createTextNode("Pagar entrega"));
      configEnviarRow.appendChild(lblPreco);
      configEnviarRow.appendChild(precoEnviarInput);
      configEnviarRow.appendChild(lblEntregaEnviar);
      const botoesRodarEnviar = document.createElement("div");
      botoesRodarEnviar.style.cssText = "display:flex;gap:6px;";
      const btnEnviarSelecionados = document.createElement("button");
      btnEnviarSelecionados.type = "button";
      btnEnviarSelecionados.textContent = "Enviar selecionados";
      btnEnviarSelecionados.style.cssText = "flex:1;padding:7px 9px;background:#2563eb;color:#fff;border:1px solid #3b82f6;border-radius:7px;font-size:11px;font-weight:700;cursor:pointer;";
      const btnPararTrade = document.createElement("button");
      btnPararTrade.type = "button";
      btnPararTrade.textContent = "Parar";
      btnPararTrade.style.cssText = "padding:7px 10px;background:#7f1d1d;color:#fef2f2;border:1px solid #ef4444;border-radius:7px;font-size:11px;font-weight:700;cursor:pointer;";
      botoesRodarEnviar.appendChild(btnEnviarSelecionados);
      botoesRodarEnviar.appendChild(btnPararTrade);
      secEnviar.appendChild(alvoInfo);
      secEnviar.appendChild(filtroEnviarInput);
      secEnviar.appendChild(acoesSelecaoEnviar);
      secEnviar.appendChild(listaEnviarBox);
      secEnviar.appendChild(configEnviarRow);
      secEnviar.appendChild(botoesRodarEnviar);
      const secReceber = document.createElement("div");
      secReceber.style.cssText = "display:none;background:#1e2330;border:1px solid #2f364a;border-radius:9px;padding:9px 10px;";
      const barraReceber = document.createElement("div");
      barraReceber.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:7px;";
      const lblMarcarTodosRec = document.createElement("label");
      lblMarcarTodosRec.style.cssText = "display:flex;align-items:center;gap:5px;font-size:11px;font-weight:600;color:#f3f4f6;cursor:pointer;";
      const chkTodosRecebidos = document.createElement("input");
      chkTodosRecebidos.type = "checkbox";
      lblMarcarTodosRec.appendChild(chkTodosRecebidos);
      lblMarcarTodosRec.appendChild(document.createTextNode("Selecionar todos"));
      const btnAtualizarRecebidos = document.createElement("button");
      btnAtualizarRecebidos.type = "button";
      btnAtualizarRecebidos.textContent = "↻ Atualizar";
      btnAtualizarRecebidos.style.cssText = "padding:4px 8px;background:#282f40;color:#fff;border:1px solid #454f69;border-radius:6px;font-size:10px;font-weight:700;cursor:pointer;";
      barraReceber.appendChild(lblMarcarTodosRec);
      barraReceber.appendChild(btnAtualizarRecebidos);
      const listaRecebidosBox = document.createElement("div");
      listaRecebidosBox.style.cssText = [
        "max-height:145px",
        "overflow-y:auto",
        "background:#181b22",
        "border:1px solid #2f364a",
        "border-radius:7px",
        "padding:6px",
        "margin-bottom:8px",
        "font-size:11px"
      ].join(";");
      listaRecebidosBox.textContent = "Carregando itens recebidos em segundo plano...";
      const botoesAcaoRecebidos = document.createElement("div");
      botoesAcaoRecebidos.style.cssText = "display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;";
      const btnAceitarSel = document.createElement("button");
      btnAceitarSel.type = "button";
      btnAceitarSel.textContent = "Aceitar";
      btnAceitarSel.style.cssText = "padding:6px 6px;background:#047857;color:#ecfdf5;border:1px solid #10b981;border-radius:7px;font-size:11px;font-weight:700;cursor:pointer;";
      const btnAceitarPagarSel = document.createElement("button");
      btnAceitarPagarSel.type = "button";
      btnAceitarPagarSel.textContent = "+ Pagar";
      btnAceitarPagarSel.style.cssText = "padding:6px 6px;background:#0369a1;color:#e0f2fe;border:1px solid #38bdf8;border-radius:7px;font-size:11px;font-weight:700;cursor:pointer;";
      const btnRejeitarSel = document.createElement("button");
      btnRejeitarSel.type = "button";
      btnRejeitarSel.textContent = "Rejeitar";
      btnRejeitarSel.style.cssText = "padding:6px 6px;background:#9f1239;color:#ffe4e6;border:1px solid #f43f5e;border-radius:7px;font-size:11px;font-weight:700;cursor:pointer;";
      botoesAcaoRecebidos.appendChild(btnAceitarSel);
      botoesAcaoRecebidos.appendChild(btnAceitarPagarSel);
      botoesAcaoRecebidos.appendChild(btnRejeitarSel);
      secReceber.appendChild(barraReceber);
      secReceber.appendChild(listaRecebidosBox);
      secReceber.appendChild(botoesAcaoRecebidos);
      const secRetirarOfertas = document.createElement("div");
      secRetirarOfertas.style.cssText = "display:none;margin-top:8px;background:#1e2330;border:1px solid #b45309;border-left:3px solid #f59e0b;border-radius:9px;padding:9px 10px;";
      const tituloOfertadosRow = document.createElement("div");
      tituloOfertadosRow.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:6px;";
      const tituloOfertados = document.createElement("div");
      tituloOfertados.textContent = "↩ Itens que você está ofertando (0)";
      tituloOfertados.style.cssText = "font-size:11px;font-weight:700;color:#fcd34d;";
      const lblMarcarTodosOfertados = document.createElement("label");
      lblMarcarTodosOfertados.style.cssText = "display:flex;align-items:center;gap:5px;font-size:11px;font-weight:600;color:#f3f4f6;cursor:pointer;margin-bottom:6px;";
      const chkTodosOfertados = document.createElement("input");
      chkTodosOfertados.type = "checkbox";
      lblMarcarTodosOfertados.appendChild(chkTodosOfertados);
      lblMarcarTodosOfertados.appendChild(document.createTextNode("Selecionar todos"));
      tituloOfertadosRow.appendChild(tituloOfertados);
      const listaOfertadosBox = document.createElement("div");
      listaOfertadosBox.style.cssText = [
        "max-height:130px",
        "overflow-y:auto",
        "background:#181b22",
        "border:1px solid #2f364a",
        "border-radius:7px",
        "padding:6px",
        "margin-bottom:8px",
        "font-size:11px"
      ].join(";");
      const botoesRetirarOfertas = document.createElement("div");
      botoesRetirarOfertas.style.cssText = "display:flex;gap:6px;";
      const btnRetirarSel = document.createElement("button");
      btnRetirarSel.type = "button";
      btnRetirarSel.textContent = "Retirar selecionados";
      btnRetirarSel.style.cssText = "flex:1;padding:6px 7px;background:#b45309;color:#fffbeb;border:1px solid #f59e0b;border-radius:7px;font-size:11px;font-weight:700;cursor:pointer;";
      const btnRetirarTodas = document.createElement("button");
      btnRetirarTodas.type = "button";
      btnRetirarTodas.textContent = "Retirar todas";
      btnRetirarTodas.style.cssText = "flex:1;padding:6px 7px;background:#9f1239;color:#ffe4e6;border:1px solid #f43f5e;border-radius:7px;font-size:11px;font-weight:700;cursor:pointer;";
      const btnPararOfertados = document.createElement("button");
      btnPararOfertados.type = "button";
      btnPararOfertados.textContent = "Parar";
      btnPararOfertados.style.cssText = "padding:6px 9px;background:#7f1d1d;color:#fef2f2;border:1px solid #ef4444;border-radius:7px;font-size:11px;font-weight:700;cursor:pointer;";
      botoesRetirarOfertas.appendChild(btnRetirarSel);
      botoesRetirarOfertas.appendChild(btnRetirarTodas);
      botoesRetirarOfertas.appendChild(btnPararOfertados);
      secRetirarOfertas.appendChild(tituloOfertadosRow);
      secRetirarOfertas.appendChild(lblMarcarTodosOfertados);
      secRetirarOfertas.appendChild(listaOfertadosBox);
      secRetirarOfertas.appendChild(botoesRetirarOfertas);
      const logArea = document.createElement("textarea");
      logArea.readOnly = true;
      logArea.placeholder = "Log das operações em segundo plano...";
      logArea.style.cssText = [
        "width:100%",
        "height:82px",
        "margin-top:8px",
        "background:#232733",
        "color:#f3f4f6",
        "border:1px solid #444c61",
        "border-radius:7px",
        "padding:6px 8px",
        "font-size:11px",
        'font-family:"Segoe UI",Arial,sans-serif',
        "box-sizing:border-box",
        "resize:vertical"
      ].join(";");
      const rodapeAssinatura = document.createElement("div");
      rodapeAssinatura.textContent = "Criado por Arcilio";
      rodapeAssinatura.style.cssText = [
        "margin-top:8px",
        "text-align:center",
        "font-size:10px",
        "font-weight:600",
        "color:#9ca3af",
        "letter-spacing:0.3px"
      ].join(";");
      let itensOfferCarregados = [];
      const valoresOfferSelecionados = /* @__PURE__ */ new Set();
      let ofertasRecebidasCarregadas = [];
      const chavesRecebidasSelecionadas = /* @__PURE__ */ new Set();
      let ofertasEnviadasCarregadas = [];
      const chavesOfertadosSelecionadas = /* @__PURE__ */ new Set();
      function registrarLog(msg) {
        logArea.value += `${msg}
`;
        logArea.scrollTop = logArea.scrollHeight;
      }
      function definirControlesEmExecucao(emExecucao) {
        btnEnviarSelecionados.disabled = emExecucao;
        btnRecarregarEnviar.disabled = emExecucao;
        btnAtualizarRecebidos.disabled = emExecucao;
        btnAceitarSel.disabled = emExecucao;
        btnAceitarPagarSel.disabled = emExecucao;
        btnRejeitarSel.disabled = emExecucao;
        btnRetirarSel.disabled = emExecucao;
        btnRetirarTodas.disabled = emExecucao;
      }
      function aplicarEstiloAbas(abaAtiva) {
        const envioAtivo = abaAtiva === "enviar";
        secEnviar.style.display = envioAtivo ? "block" : "none";
        secReceber.style.display = envioAtivo ? "none" : "block";
        tabEnviar.style.cssText = [
          "padding:6px 8px",
          "border-radius:7px",
          "font-size:11px",
          "font-weight:700",
          "cursor:pointer",
          `background:${envioAtivo ? "#2563eb" : "#232733"}`,
          "color:#ffffff",
          `border:1px solid ${envioAtivo ? "#3b82f6" : "#444c61"}`
        ].join(";");
        tabReceber.style.cssText = [
          "padding:6px 8px",
          "border-radius:7px",
          "font-size:11px",
          "font-weight:700",
          "cursor:pointer",
          `background:${!envioAtivo ? "#9d174d" : "#232733"}`,
          "color:#ffffff",
          `border:1px solid ${!envioAtivo ? "#f472b6" : "#444c61"}`
        ].join(";");
      }
      function renderizarListaOffer() {
        const termo = String(filtroEnviarInput.value || "").trim().toLowerCase();
        const filtrados = termo ? itensOfferCarregados.filter((it) => it.text.toLowerCase().includes(termo)) : itensOfferCarregados;
        listaEnviarBox.innerHTML = "";
        if (!urlOfferItem) {
          listaEnviarBox.style.display = "none";
          return;
        }
        listaEnviarBox.style.display = "block";
        if (!filtrados.length) {
          listaEnviarBox.textContent = "Nenhum item disponível encontrado.";
          return;
        }
        filtrados.forEach((item) => {
          const lbl = document.createElement("label");
          lbl.style.cssText = "display:flex;align-items:center;gap:6px;padding:3px 2px;cursor:pointer;color:#f3f4f6;";
          const chk = document.createElement("input");
          chk.type = "checkbox";
          chk.checked = valoresOfferSelecionados.has(item.value);
          chk.onchange = () => {
            if (chk.checked) valoresOfferSelecionados.add(item.value);
            else valoresOfferSelecionados.delete(item.value);
            statusBox.textContent = `Selecionados para envio: ${valoresOfferSelecionados.size}`;
          };
          const span = document.createElement("span");
          span.textContent = item.text;
          lbl.appendChild(chk);
          lbl.appendChild(span);
          listaEnviarBox.appendChild(lbl);
        });
      }
      async function carregarItensOfferEmSegundoPlano() {
        if (tradeEmExecucao) {
          statusBox.textContent = "Aguarde a operação atual terminar antes de recarregar.";
          return;
        }
        if (!urlOfferItem) {
          renderizarListaOffer();
          return;
        }
        statusBox.textContent = "Carregando itens do OfferItem em segundo plano...";
        try {
          const html = await buscarPaginaBackground(urlOfferItem);
          const doc = parseHTML2(html);
          if (!targetCharName && targetCharId) {
            targetCharName = obterNomeOutroPersonagemNaTela(doc, targetCharId);
            atualizarTextoAlvoInfo();
          }
          itensOfferCarregados = extrairItensOfferDoDocumento(doc);
          const valoresAtuais = new Set(itensOfferCarregados.map((it) => it.value));
          Array.from(valoresOfferSelecionados).forEach((v) => {
            if (!valoresAtuais.has(v)) valoresOfferSelecionados.delete(v);
          });
          renderizarListaOffer();
          statusBox.textContent = `Itens disponíveis no Itens Trade: ${itensOfferCarregados.length}`;
        } catch (err) {
          listaEnviarBox.style.display = "block";
          listaEnviarBox.textContent = `Erro ao carregar OfferItem: ${err.message}`;
          statusBox.textContent = `Erro: ${err.message}`;
        }
      }
      function renderizarListaRecebidos() {
        listaRecebidosBox.innerHTML = "";
        if (!ofertasRecebidasCarregadas.length) {
          listaRecebidosBox.textContent = "Nenhuma oferta de item pendente encontrada.";
          chkTodosRecebidos.checked = false;
          return;
        }
        ofertasRecebidasCarregadas.forEach((of) => {
          const lbl = document.createElement("label");
          lbl.style.cssText = "display:flex;align-items:flex-start;gap:6px;padding:4px 2px;border-bottom:1px solid #242938;cursor:pointer;color:#f3f4f6;";
          const chk = document.createElement("input");
          chk.type = "checkbox";
          chk.style.marginTop = "2px";
          chk.checked = chavesRecebidasSelecionadas.has(of.key);
          chk.onchange = () => {
            if (chk.checked) chavesRecebidasSelecionadas.add(of.key);
            else chavesRecebidasSelecionadas.delete(of.key);
            chkTodosRecebidos.checked = ofertasRecebidasCarregadas.length > 0 && ofertasRecebidasCarregadas.every((x) => chavesRecebidasSelecionadas.has(x.key));
            statusBox.textContent = `Itens recebidos selecionados: ${chavesRecebidasSelecionadas.size}`;
          };
          const span = document.createElement("span");
          const nomeBase = of.custoRotulo ? of.descricao.slice(0, -(of.custoRotulo.length + 3)) : of.descricao;
          span.appendChild(document.createTextNode(nomeBase));
          if (of.custoRotulo) {
            const tagCusto = document.createElement("strong");
            tagCusto.textContent = ` — ${of.custoRotulo}`;
            tagCusto.style.cssText = of.custoRotulo === "Grátis" ? "color:#34d399;font-weight:700;" : "color:#fbbf24;font-weight:700;";
            span.appendChild(tagCusto);
          }
          lbl.appendChild(chk);
          lbl.appendChild(span);
          listaRecebidosBox.appendChild(lbl);
        });
      }
      function renderizarListaOfertados() {
        listaOfertadosBox.innerHTML = "";
        const visivel = ehPaginaItemsOffered && ofertasEnviadasCarregadas.length > 0;
        secRetirarOfertas.style.display = visivel ? "block" : "none";
        if (!visivel) {
          chkTodosOfertados.checked = false;
          return;
        }
        tituloOfertados.textContent = `↩ Itens que você está ofertando (${ofertasEnviadasCarregadas.length})`;
        chkTodosOfertados.checked = ofertasEnviadasCarregadas.length > 0 && ofertasEnviadasCarregadas.every((x) => chavesOfertadosSelecionadas.has(x.key));
        ofertasEnviadasCarregadas.forEach((of) => {
          const lbl = document.createElement("label");
          lbl.style.cssText = "display:flex;align-items:flex-start;gap:6px;padding:4px 2px;border-bottom:1px solid #242938;cursor:pointer;color:#f3f4f6;";
          const chk = document.createElement("input");
          chk.type = "checkbox";
          chk.style.marginTop = "2px";
          chk.checked = chavesOfertadosSelecionadas.has(of.key);
          chk.onchange = () => {
            if (chk.checked) chavesOfertadosSelecionadas.add(of.key);
            else chavesOfertadosSelecionadas.delete(of.key);
            chkTodosOfertados.checked = ofertasEnviadasCarregadas.length > 0 && ofertasEnviadasCarregadas.every((x) => chavesOfertadosSelecionadas.has(x.key));
            statusBox.textContent = `Ofertas marcadas para retirar: ${chavesOfertadosSelecionadas.size}`;
          };
          const span = document.createElement("span");
          span.appendChild(document.createTextNode(of.nomeItem));
          if (of.destinatario) {
            const destEl = document.createElement("span");
            destEl.textContent = ` → ${of.destinatario}`;
            destEl.style.cssText = "color:#93c5fd;font-weight:600;";
            span.appendChild(destEl);
          }
          if (of.custoRotulo) {
            const tagCusto = document.createElement("strong");
            tagCusto.textContent = ` — ${of.custoRotulo}`;
            tagCusto.style.cssText = of.custoRotulo === "Grátis" ? "color:#34d399;font-weight:700;" : "color:#fbbf24;font-weight:700;";
            span.appendChild(tagCusto);
          }
          lbl.appendChild(chk);
          lbl.appendChild(span);
          listaOfertadosBox.appendChild(lbl);
        });
      }
      function atualizarOfertasEnviadasDoDoc(doc) {
        if (!ehPaginaItemsOffered) return;
        ofertasEnviadasCarregadas = extrairOfertasEnviadasDoDocumento(doc);
        const chavesAtuais = new Set(ofertasEnviadasCarregadas.map((o) => o.key));
        Array.from(chavesOfertadosSelecionadas).forEach((k) => {
          if (!chavesAtuais.has(k)) chavesOfertadosSelecionadas.delete(k);
        });
        renderizarListaOfertados();
      }
      async function carregarRecebidosEmSegundoPlano() {
        if (tradeEmExecucao) {
          statusBox.textContent = "Aguarde a operação atual terminar antes de atualizar.";
          return;
        }
        statusBox.textContent = "Carregando itens recebidos em segundo plano...";
        try {
          const html = await buscarPaginaBackground(urlItemsOffered);
          const doc = parseHTML2(html);
          ofertasRecebidasCarregadas = extrairOfertasRecebidasDoDocumento(doc);
          const chavesAtuais = new Set(ofertasRecebidasCarregadas.map((o) => o.key));
          Array.from(chavesRecebidasSelecionadas).forEach((k) => {
            if (!chavesAtuais.has(k)) chavesRecebidasSelecionadas.delete(k);
          });
          renderizarListaRecebidos();
          atualizarOfertasEnviadasDoDoc(doc);
          statusBox.textContent = ofertasEnviadasCarregadas.length > 0 && ehPaginaItemsOffered ? `Ofertas recebidas: ${ofertasRecebidasCarregadas.length} | Ofertados: ${ofertasEnviadasCarregadas.length}` : `Ofertas recebidas: ${ofertasRecebidasCarregadas.length}`;
        } catch (err) {
          listaRecebidosBox.textContent = `Erro ao carregar recebidos: ${err.message}`;
          statusBox.textContent = `Erro: ${err.message}`;
        }
      }
      btnMarcarTodosEnviar.onclick = () => {
        const termo = String(filtroEnviarInput.value || "").trim().toLowerCase();
        const filtrados = termo ? itensOfferCarregados.filter((it) => it.text.toLowerCase().includes(termo)) : itensOfferCarregados;
        filtrados.forEach((it) => valoresOfferSelecionados.add(it.value));
        renderizarListaOffer();
        statusBox.textContent = `Selecionados para envio: ${valoresOfferSelecionados.size}`;
      };
      btnLimparSelEnviar.onclick = () => {
        valoresOfferSelecionados.clear();
        renderizarListaOffer();
        statusBox.textContent = "Seleção de envio limpa.";
      };
      btnRecarregarEnviar.onclick = () => {
        carregarItensOfferEmSegundoPlano();
      };
      chkTodosRecebidos.onchange = () => {
        if (chkTodosRecebidos.checked) {
          ofertasRecebidasCarregadas.forEach((o) => chavesRecebidasSelecionadas.add(o.key));
        } else {
          chavesRecebidasSelecionadas.clear();
        }
        renderizarListaRecebidos();
        statusBox.textContent = `Itens recebidos selecionados: ${chavesRecebidasSelecionadas.size}`;
      };
      btnAtualizarRecebidos.onclick = () => {
        carregarRecebidosEmSegundoPlano();
      };
      btnPararTrade.onclick = () => {
        if (tradeEmExecucao) {
          tradeCancelarSolicitado = true;
          statusBox.textContent = "Cancelando operação em segundo plano...";
          registrarLog("Cancelamento solicitado.");
        }
      };
      btnPararOfertados.onclick = btnPararTrade.onclick;
      chkTodosOfertados.onchange = () => {
        if (chkTodosOfertados.checked) {
          ofertasEnviadasCarregadas.forEach((o) => chavesOfertadosSelecionadas.add(o.key));
        } else {
          chavesOfertadosSelecionadas.clear();
        }
        renderizarListaOfertados();
        statusBox.textContent = `Ofertas marcadas para retirar: ${chavesOfertadosSelecionadas.size}`;
      };
      btnEnviarSelecionados.onclick = async () => {
        if (tradeEmExecucao) return;
        if (!urlOfferItem) {
          statusBox.textContent = "Abra a página do outro personagem para usar OfferItem.";
          return;
        }
        const selecionados = Array.from(valoresOfferSelecionados);
        if (!selecionados.length) {
          statusBox.textContent = "Selecione ao menos um item para enviar.";
          return;
        }
        tradeEmExecucao = true;
        tradeCancelarSolicitado = false;
        definirControlesEmExecucao(true);
        let enviados = 0;
        let enviadosPendentes = 0;
        let transferidosDireto = 0;
        try {
          registrarLog(`Iniciando envio de ${selecionados.length} item(ns) via OfferItem em segundo plano...`);
          for (let i = 0; i < selecionados.length; i++) {
            if (tradeCancelarSolicitado) {
              registrarLog("Envio interrompido.");
              break;
            }
            if (i > 0) {
              await sleep2(randomDelay(DELAY_ENVIAR_MIN_MS, DELAY_ENVIAR_MAX_MS));
              if (tradeCancelarSolicitado) {
                registrarLog("Envio interrompido.");
                break;
              }
            }
            const valItem = selecionados[i];
            statusBox.textContent = `Enviando ${i + 1}/${selecionados.length} em segundo plano...`;
            let htmlAtual = await buscarPaginaBackground(urlOfferItem, { usarDelay: false });
            let docAtual = parseHTML2(htmlAtual);
            let ddl = encontrarSelectOfertarItem(docAtual);
            let form = ddl && ddl.closest("form") || docAtual.querySelector("form");
            if (!ddl || !form) {
              const erroPagina = coletarErrosTextoDocumento(docAtual);
              registrarLog(`Item ${valItem}: formulário do OfferItem não encontrado${erroPagina ? ` (${erroPagina})` : ""}.`);
              continue;
            }
            const opcaoAlvo = Array.from(ddl.options).find((o) => String(o.value) === String(valItem));
            if (!opcaoAlvo) {
              registrarLog(`Item ${valItem} não está mais disponível na lista de oferta.`);
              valoresOfferSelecionados.delete(valItem);
              continue;
            }
            const nomeItem = limparTexto2(opcaoAlvo);
            ddl.value = String(opcaoAlvo.value);
            const pbDdl = await dispararPostbackSelectSeNecessario(urlOfferItem, docAtual, form, ddl);
            if (pbDdl.html) {
              htmlAtual = pbDdl.html;
              docAtual = pbDdl.doc;
              ddl = encontrarSelectOfertarItem(docAtual) || ddl;
              form = ddl && ddl.closest("form") || docAtual.querySelector("form") || form;
              const opcaoAposPb = ddl && Array.from(ddl.options).find((o) => String(o.value) === String(valItem));
              if (!opcaoAposPb) {
                registrarLog(`Item ${nomeItem} indisponível após atualizar seleção.`);
                valoresOfferSelecionados.delete(valItem);
                continue;
              }
              ddl.value = String(opcaoAposPb.value);
            }
            const btnGive = encontrarBotaoOfertarItem(docAtual);
            if (!btnGive) {
              registrarLog(`Item ${nomeItem}: botão "Ofertar item" não encontrado.`);
              continue;
            }
            const txtPrice = encontrarCampoPrecoOferta(docAtual);
            const precoValor = String(Math.max(0, parseInt(precoEnviarInput.value, 10) || 0));
            const pagarEntregaMarcado = Boolean(chkEntregaEnviar.checked);
            const body = coletarDadosFormulario(docAtual, form);
            const nomeDdl = ddl.getAttribute("name") || ddl.getAttribute("id");
            if (nomeDdl) {
              body.set(nomeDdl, String(ddl.value));
            }
            if (txtPrice) {
              const nomePreco = txtPrice.getAttribute("name") || txtPrice.getAttribute("id");
              if (nomePreco) {
                body.set(nomePreco, precoValor);
              }
            }
            const chkDel = encontrarCheckboxEntregaOferta(docAtual);
            if (chkDel) {
              const nomeDel = chkDel.getAttribute("name") || chkDel.getAttribute("id");
              if (nomeDel) {
                if (pagarEntregaMarcado) {
                  body.set(nomeDel, chkDel.getAttribute("value") || "on");
                } else {
                  body.delete(nomeDel);
                }
              }
            }
            const nomeBotao = btnGive.getAttribute("name") || btnGive.getAttribute("id");
            if (nomeBotao) {
              body.set(nomeBotao, btnGive.getAttribute("value") || "Ofertar item");
            }
            await sleep2(randomDelay(DELAY_ENVIAR_MIN_MS, DELAY_ENVIAR_MAX_MS));
            const actionUrl = resolverActionFormulario(form, urlOfferItem);
            const htmlResposta = await enviarFormularioBackground(actionUrl, body);
            const docResposta = parseHTML2(htmlResposta);
            const ddlResposta = encontrarSelectOfertarItem(docResposta);
            const opcaoResposta = ddlResposta ? Array.from(ddlResposta.options).find((o) => String(o.value) === String(valItem)) : null;
            const textoErroExplicito = coletarErrosTextoDocumento(docResposta);
            const corpoRespostaTexto = limparTexto2(docResposta.body || docResposta);
            const precoTextoNormalizado = String(precoValor || "").trim().replace(",", ".");
            const precoNum = Math.max(0, Number(precoTextoNormalizado) || 0);
            const recebeuTransferencia = REGEX_NOTIF_TRANSFERENCIA.test(corpoRespostaTexto);
            const recebeuOfertaPendente = REGEX_NOTIF_OFERTA_CONFIRMACAO.test(corpoRespostaTexto);
            const teveErroExplicito = !recebeuTransferencia && !recebeuOfertaPendente && (Boolean(textoErroExplicito) || /não é possível ofertar|cannot offer|não tem dinheiro suficiente|not enough money|invalid price|preço inválido|já foi ofertado|already offered|não aceita|does not accept/i.test(
              corpoRespostaTexto
            ));
            const textoMudou = Boolean(opcaoResposta && limparTexto2(opcaoResposta) !== nomeItem);
            const itemSaiuDaLista = Boolean(ddlResposta) && (!opcaoResposta || textoMudou);
            const ofertaPendenteSemTextoNaResposta = Boolean(ddlResposta) && !teveErroExplicito;
            const confirmouEnvio = !teveErroExplicito && (recebeuTransferencia || recebeuOfertaPendente || itemSaiuDaLista || ofertaPendenteSemTextoNaResposta);
            if (!confirmouEnvio) {
              const detalheErro = textoErroExplicito || (!ddlResposta ? "resposta inesperada da página" : "item ainda presente sem confirmação");
              registrarLog(`Falha ao ofertar (${i + 1}/${selecionados.length}): ${nomeItem} (${detalheErro})`);
            } else {
              enviados++;
              valoresOfferSelecionados.delete(valItem);
              const ehOfertaPendente = recebeuOfertaPendente || !recebeuTransferencia && !itemSaiuDaLista || precoNum > 0;
              if (ehOfertaPendente) {
                enviadosPendentes++;
                const trechoValor = precoNum > 0 ? ` (valor: ${precoNum})` : "";
                registrarLog(`Ofertado com sucesso, pendente de aceitação (${i + 1}/${selecionados.length}): ${nomeItem}${trechoValor}`);
              } else {
                transferidosDireto++;
                registrarLog(`Transferido com sucesso (${i + 1}/${selecionados.length}): ${nomeItem}`);
              }
            }
          }
          if (transferidosDireto > 0) {
            marcarLimpezaNotificacaoRecente();
            statusBox.textContent = "Limpando notificações de transferência em segundo plano...";
            await sleep2(randomDelay(DELAY_ENVIAR_MIN_MS, DELAY_ENVIAR_MAX_MS));
            await consumirFilaNotificacoesSessaoBackground(urlOfferItem, REGEX_NOTIF_TRANSFERENCIA);
          }
          const resumoStatus = enviadosPendentes > 0 && transferidosDireto === 0 ? `Envio concluído: ${enviados}/${selecionados.length} item(ns) ofertado(s) — pendente(s) de aceitação.` : `Envio concluído: ${enviados}/${selecionados.length} item(ns) ofertado(s).`;
          statusBox.textContent = resumoStatus;
        } catch (err) {
          statusBox.textContent = `Erro no envio: ${err.message}`;
          registrarLog(`Erro no envio: ${err.message}`);
        } finally {
          tradeEmExecucao = false;
          tradeCancelarSolicitado = false;
          definirControlesEmExecucao(false);
        }
        if (urlOfferItem) {
          await carregarItensOfferEmSegundoPlano();
          statusBox.textContent = enviadosPendentes > 0 && transferidosDireto === 0 ? `Envio concluído: ${enviados}/${selecionados.length} item(ns) ofertado(s) — pendente(s) de aceitação.` : `Envio concluído: ${enviados}/${selecionados.length} item(ns) ofertado(s).`;
        }
      };
      async function executarAcaoRecebidosSelecionados(modo) {
        if (tradeEmExecucao) return;
        const selecionadosSnapshot = ofertasRecebidasCarregadas.filter((o) => chavesRecebidasSelecionadas.has(o.key));
        if (!selecionadosSnapshot.length) {
          statusBox.textContent = "Marque os itens recebidos que deseja processar.";
          return;
        }
        tradeEmExecucao = true;
        tradeCancelarSolicitado = false;
        definirControlesEmExecucao(true);
        let processados = 0;
        const removidosPorDescricao = /* @__PURE__ */ new Map();
        const aceitosPorRemetente = /* @__PURE__ */ new Map();
        try {
          registrarLog(`Processando ${selecionadosSnapshot.length} item(ns) selecionado(s) [${modo}] em segundo plano...`);
          for (let i = 0; i < selecionadosSnapshot.length; i++) {
            if (tradeCancelarSolicitado) {
              registrarLog("Operação de recebidos interrompida.");
              break;
            }
            if (i > 0) {
              await sleep2(randomDelay(DELAY_RECEBER_MIN_MS, DELAY_RECEBER_MAX_MS));
              if (tradeCancelarSolicitado) {
                registrarLog("Operação de recebidos interrompida.");
                break;
              }
            }
            const alvoSnapshot = selecionadosSnapshot[i];
            statusBox.textContent = `Processando ${i + 1}/${selecionadosSnapshot.length} em segundo plano...`;
            const htmlAtual = await buscarPaginaBackground(urlItemsOffered, { usarDelay: false });
            const docAtual = parseHTML2(htmlAtual);
            const ofertasAtuais = extrairOfertasRecebidasDoDocumento(docAtual);
            const ofertaAlvo = resolverOfertaSnapshot(alvoSnapshot, ofertasAtuais, removidosPorDescricao);
            if (!ofertaAlvo) {
              registrarLog(`Oferta não encontrada na lista atual (${alvoSnapshot.descricao}).`);
              chavesRecebidasSelecionadas.delete(alvoSnapshot.key);
              continue;
            }
            let campoNome = null;
            let campoValor = null;
            if (modo === "accept") {
              campoNome = ofertaAlvo.acceptName;
              campoValor = ofertaAlvo.acceptValue;
            } else if (modo === "acceptPay") {
              campoNome = ofertaAlvo.acceptPayName;
              campoValor = ofertaAlvo.acceptPayValue;
            } else if (modo === "reject") {
              campoNome = ofertaAlvo.rejectName;
              campoValor = ofertaAlvo.rejectValue;
            }
            if (!campoNome) {
              const rotuloModo = modo === "acceptPay" ? "+ Pagar" : modo;
              registrarLog(`Ação "${rotuloModo}" indisponível para: ${ofertaAlvo.descricao}`);
              continue;
            }
            const botaoDoc = docAtual.querySelector(`[name="${campoNome}"]`) || docAtual.querySelector(`[id="${campoNome}"]`);
            const form = botaoDoc && botaoDoc.closest("form") || docAtual.querySelector("form");
            if (!form) {
              registrarLog(`Formulário indisponível para: ${ofertaAlvo.descricao}`);
              continue;
            }
            const postNome = botaoDoc && botaoDoc.getAttribute("name") || campoNome;
            const body = coletarDadosFormulario(docAtual, form);
            body.set(postNome, campoValor || "");
            await sleep2(randomDelay(DELAY_RECEBER_MIN_MS, DELAY_RECEBER_MAX_MS));
            const actionUrl = resolverActionFormulario(form, urlItemsOffered);
            const htmlResposta = await enviarFormularioBackground(actionUrl, body);
            const docResposta = parseHTML2(htmlResposta);
            const ofertasDepois = extrairOfertasRecebidasDoDocumento(docResposta);
            const erroExplicit = coletarErrosTextoDocumento(docResposta);
            const textoResp = limparTexto2(docResposta.body || docResposta);
            const teveErroResp = Boolean(erroExplicit) || /não tem dinheiro suficiente|not enough money|não é possível|cannot|inventário cheio|inventory full/i.test(textoResp);
            let ofertaSumiu = false;
            if (ofertaAlvo.itemId) {
              ofertaSumiu = !ofertasDepois.some((o) => o.itemId === ofertaAlvo.itemId);
            } else {
              const qtdAntes = ofertasAtuais.filter((o) => !o.itemId && o.descricao === ofertaAlvo.descricao).length;
              const qtdDepois = ofertasDepois.filter((o) => !o.itemId && o.descricao === ofertaAlvo.descricao).length;
              ofertaSumiu = qtdDepois < qtdAntes;
            }
            const confirmouAcao = !teveErroResp && (ofertaSumiu || REGEX_NOTIF_TRADE_GERAL.test(textoResp));
            if (!confirmouAcao) {
              const detalhe = erroExplicit || "oferta permaneceu na lista sem confirmação";
              registrarLog(`Falha (${modo}): ${ofertaAlvo.descricao} (${detalhe})`);
            } else {
              processados++;
              chavesRecebidasSelecionadas.delete(alvoSnapshot.key);
              if (!ofertaAlvo.itemId) {
                removidosPorDescricao.set(
                  alvoSnapshot.descricao,
                  (removidosPorDescricao.get(alvoSnapshot.descricao) || 0) + 1
                );
              }
              if (modo === "accept" || modo === "acceptPay") {
                const nomeRem = ofertaAlvo.remetente || "";
                aceitosPorRemetente.set(nomeRem, (aceitosPorRemetente.get(nomeRem) || 0) + 1);
              }
              registrarLog(`OK (${modo}): ${ofertaAlvo.descricao}`);
            }
          }
          const ehAceite = modo === "accept" || modo === "acceptPay";
          if (processados > 0 && ehAceite && aceitosPorRemetente.size > 0) {
            salvarResumoAceitesSessao(Object.fromEntries(aceitosPorRemetente.entries()));
          }
          if (processados > 0 && !ehAceite) {
            statusBox.textContent = "Limpando notificações de recebidos em segundo plano...";
            await sleep2(randomDelay(DELAY_RECEBER_MIN_MS, DELAY_RECEBER_MAX_MS));
            await consumirFilaNotificacoesSessaoBackground(urlItemsOffered, REGEX_NOTIF_TRADE_GERAL);
          }
          statusBox.textContent = `Concluído: ${processados}/${selecionadosSnapshot.length} item(ns) processado(s).`;
        } catch (err) {
          statusBox.textContent = `Erro ao processar recebidos: ${err.message}`;
          registrarLog(`Erro ao processar recebidos: ${err.message}`);
        } finally {
          tradeEmExecucao = false;
          tradeCancelarSolicitado = false;
          definirControlesEmExecucao(false);
        }
        if (ehPaginaItemsOffered && processados > 0) {
          statusBox.textContent = `Concluído: ${processados}/${selecionadosSnapshot.length} item(ns) processado(s). Atualizando página...`;
          window.location.reload();
          return;
        }
        await carregarRecebidosEmSegundoPlano();
        statusBox.textContent = `Concluído: ${processados}/${selecionadosSnapshot.length} item(ns) processado(s).`;
      }
      async function executarRetirarOfertas(retirarTodas) {
        if (tradeEmExecucao) return;
        const selecionadosSnapshot = retirarTodas ? ofertasEnviadasCarregadas.slice() : ofertasEnviadasCarregadas.filter((o) => chavesOfertadosSelecionadas.has(o.key));
        if (!selecionadosSnapshot.length) {
          statusBox.textContent = "Marque ao menos uma oferta para retirar.";
          return;
        }
        tradeEmExecucao = true;
        tradeCancelarSolicitado = false;
        definirControlesEmExecucao(true);
        let retiradas = 0;
        const removidosPorDescricao = /* @__PURE__ */ new Map();
        try {
          const rotuloAcao = retirarTodas ? "todas as ofertas" : "ofertas selecionadas";
          registrarLog(`Retirando ${selecionadosSnapshot.length} item(ns) [${rotuloAcao}] em segundo plano...`);
          for (let i = 0; i < selecionadosSnapshot.length; i++) {
            if (tradeCancelarSolicitado) {
              registrarLog("Retirada de ofertas interrompida.");
              break;
            }
            if (i > 0) {
              await sleep2(randomDelay(DELAY_RECEBER_MIN_MS, DELAY_RECEBER_MAX_MS));
              if (tradeCancelarSolicitado) {
                registrarLog("Retirada de ofertas interrompida.");
                break;
              }
            }
            const alvoSnapshot = selecionadosSnapshot[i];
            statusBox.textContent = `Retirando ${i + 1}/${selecionadosSnapshot.length} em segundo plano...`;
            const htmlAtual = await buscarPaginaBackground(urlItemsOffered, { usarDelay: false });
            const docAtual = parseHTML2(htmlAtual);
            const ofertasAtuais = extrairOfertasEnviadasDoDocumento(docAtual);
            const ofertaAlvo = resolverOfertaSnapshot(alvoSnapshot, ofertasAtuais, removidosPorDescricao);
            if (!ofertaAlvo) {
              registrarLog(`Oferta não encontrada na lista atual (${alvoSnapshot.descricao}).`);
              chavesOfertadosSelecionadas.delete(alvoSnapshot.key);
              continue;
            }
            const botaoDoc = docAtual.querySelector(`[name="${ofertaAlvo.withdrawName}"]`) || docAtual.querySelector(`[id="${ofertaAlvo.withdrawName}"]`);
            const form = botaoDoc && botaoDoc.closest("form") || docAtual.querySelector("form");
            if (!form) {
              registrarLog(`Formulário indisponível para retirar: ${ofertaAlvo.descricao}`);
              continue;
            }
            const postNome = botaoDoc && botaoDoc.getAttribute("name") || ofertaAlvo.withdrawName;
            const body = coletarDadosFormulario(docAtual, form);
            body.set(postNome, ofertaAlvo.withdrawValue || "Retirar a oferta deste item");
            await sleep2(randomDelay(DELAY_RECEBER_MIN_MS, DELAY_RECEBER_MAX_MS));
            const actionUrl = resolverActionFormulario(form, urlItemsOffered);
            const htmlResposta = await enviarFormularioBackground(actionUrl, body);
            const docResposta = parseHTML2(htmlResposta);
            const ofertasDepois = extrairOfertasEnviadasDoDocumento(docResposta);
            const erroExplicit = coletarErrosTextoDocumento(docResposta);
            const textoResp = limparTexto2(docResposta.body || docResposta);
            const teveErroResp = !REGEX_NOTIF_RETIRADA_BARRA.test(textoResp) && (Boolean(erroExplicit) || /não é possível|cannot|não tem dinheiro suficiente|not enough money/i.test(textoResp));
            let ofertaSumiu = false;
            if (ofertaAlvo.itemId) {
              ofertaSumiu = !ofertasDepois.some((o) => o.itemId === ofertaAlvo.itemId);
            } else {
              const qtdAntes = ofertasAtuais.filter((o) => !o.itemId && o.descricao === ofertaAlvo.descricao).length;
              const qtdDepois = ofertasDepois.filter((o) => !o.itemId && o.descricao === ofertaAlvo.descricao).length;
              ofertaSumiu = qtdDepois < qtdAntes;
            }
            const confirmou = !teveErroResp && (ofertaSumiu || REGEX_NOTIF_RETIRADA_BARRA.test(textoResp));
            if (!confirmou) {
              const detalhe = erroExplicit || "oferta permaneceu na lista sem confirmação";
              registrarLog(`Falha ao retirar (${i + 1}/${selecionadosSnapshot.length}): ${ofertaAlvo.descricao} (${detalhe})`);
            } else {
              retiradas++;
              chavesOfertadosSelecionadas.delete(alvoSnapshot.key);
              if (!ofertaAlvo.itemId) {
                removidosPorDescricao.set(
                  alvoSnapshot.descricao,
                  (removidosPorDescricao.get(alvoSnapshot.descricao) || 0) + 1
                );
              }
              registrarLog(`Retirada OK (${i + 1}/${selecionadosSnapshot.length}): ${ofertaAlvo.descricao}`);
            }
          }
          statusBox.textContent = `Retirada concluída: ${retiradas}/${selecionadosSnapshot.length} oferta(s) retirada(s).`;
        } catch (err) {
          statusBox.textContent = `Erro ao retirar ofertas: ${err.message}`;
          registrarLog(`Erro ao retirar ofertas: ${err.message}`);
        } finally {
          tradeEmExecucao = false;
          tradeCancelarSolicitado = false;
          definirControlesEmExecucao(false);
        }
        if (ehPaginaItemsOffered && retiradas > 0) {
          statusBox.textContent = `Retirada concluída: ${retiradas}/${selecionadosSnapshot.length} oferta(s) retirada(s). Atualizando página...`;
          window.location.reload();
          return;
        }
        await carregarRecebidosEmSegundoPlano();
      }
      btnAceitarSel.onclick = () => executarAcaoRecebidosSelecionados("accept");
      btnAceitarPagarSel.onclick = () => executarAcaoRecebidosSelecionados("acceptPay");
      btnRejeitarSel.onclick = () => executarAcaoRecebidosSelecionados("reject");
      btnRetirarSel.onclick = () => executarRetirarOfertas(false);
      btnRetirarTodas.onclick = () => executarRetirarOfertas(true);
      filtroEnviarInput.oninput = () => renderizarListaOffer();
      tabEnviar.onclick = () => {
        if (tradeEmExecucao) {
          statusBox.textContent = "Aguarde a operação atual terminar antes de trocar de aba.";
          return;
        }
        aplicarEstiloAbas("enviar");
        carregarItensOfferEmSegundoPlano();
      };
      tabReceber.onclick = () => {
        if (tradeEmExecucao) {
          statusBox.textContent = "Aguarde a operação atual terminar antes de trocar de aba.";
          return;
        }
        aplicarEstiloAbas("receber");
        carregarRecebidosEmSegundoPlano();
      };
      corpo.appendChild(statusBox);
      corpo.appendChild(tabsRow);
      corpo.appendChild(secEnviar);
      corpo.appendChild(secReceber);
      corpo.appendChild(secRetirarOfertas);
      corpo.appendChild(logArea);
      corpo.appendChild(rodapeAssinatura);
      painel.appendChild(cabecalho);
      painel.appendChild(corpo);
      alvoMontagem.appendChild(painel);
      if (ehPaginaItemsOffered) {
        aplicarEstiloAbas("receber");
        atualizarOfertasEnviadasDoDoc(document);
        carregarRecebidosEmSegundoPlano();
      } else {
        aplicarEstiloAbas("enviar");
        carregarItensOfferEmSegundoPlano();
      }
      return true;
    }
    function iniciarSegundoPlano() {
      iniciarObservadorNotificacoesTransferencia();
    }
    function desmontar() {
      if (tradeEmExecucao) {
        tradeCancelarSolicitado = true;
      }
      tradeEmExecucao = false;
      const painel = document.getElementById("char-itens-trade-painel");
      if (painel && painel.parentNode) {
        painel.parentNode.removeChild(painel);
      }
      instanciaAtiva = null;
    }
    function montar(opcoes = {}) {
      desmontar();
      onFecharCallback = typeof opcoes.onFechar === "function" ? opcoes.onFechar : null;
      const alvoMontagem = document.body || document.documentElement;
      if (!alvoMontagem) return null;
      iniciarObservadorNotificacoesTransferencia();
      criarPainelCharItensTrade(alvoMontagem);
      const controlador = {
        desmontar() {
          desmontar();
        }
      };
      instanciaAtiva = controlador;
      return controlador;
    }
    return {
      id: "char-itens-trade",
      nome: "Char - Itens trade",
      descricao: "Envia itens em lote via OfferItem, gerencia ofertas recebidas e retira ofertas enviadas em ItemsOffered em segundo plano.",
      corDestaque: "#f472b6",
      iniciarSegundoPlano,
      montar,
      desmontar
    };
  }

  // src/modules/cia-manutencao.js
  function criarModuloManutencaoCompanhia() {
    const COOLDOWN_MS = 1500;
    const CACHE_PREFIX = "popmundo_utils_cia_manutencao_resumo_v1:";
    const ID_JANELA_MODULO = "popmundo-modulo-cia-manutencao";
    let reparoCompanhiaRodando = false;
    let pararReparoCompanhia = false;
    let instanciaAtiva = null;
    function limparTextoLocal(el) {
      return el ? el.textContent.replace(/\s+/g, " ").trim() : "";
    }
    function obterChavePersonagemAtual() {
      const linkChar = document.querySelector('a[href*="/World/Popmundo.aspx/Character/"]');
      const href = linkChar ? linkChar.getAttribute("href") || "" : "";
      const match = href.match(/\/Character\/(\d+)(?:[/?#]|$)/i);
      const charId = match && match[1] ? match[1] : "default";
      return `${CACHE_PREFIX}${window.location.origin}:${charId}`;
    }
    function lerResumoSalvo() {
      try {
        const raw = localStorage.getItem(obterChavePersonagemAtual());
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed.totalCompanhias === "number" && typeof parsed.totalLocais === "number") {
          return parsed;
        }
        return null;
      } catch (_) {
        return null;
      }
    }
    function salvarResumo(totalCompanhias, totalLocais) {
      try {
        const payload = {
          totalCompanhias: Number(totalCompanhias) || 0,
          totalLocais: Number(totalLocais) || 0,
          atualizadoEm: Date.now()
        };
        localStorage.setItem(obterChavePersonagemAtual(), JSON.stringify(payload));
      } catch (_) {
      }
    }
    function ehPaginaLogin(doc, htmlTexto = "") {
      if (!doc) return false;
      const temAreaAutenticada = Boolean(
        doc.querySelector("#ppm-content, #ctl00_cphLeftColumn, #ppm-sidemenu")
      );
      if (temAreaAutenticada) return false;
      const temFormLogin = Boolean(
        doc.querySelector('form[action*="login" i], input[id*="txtPassword"], input[name*="txtPassword"], input[id*="Login"]')
      );
      const titulo = limparTextoLocal(doc.querySelector("title")).toLowerCase();
      const urlPareceLogin = /login|signin|logon/i.test(String(doc.location?.href || ""));
      return temFormLogin || urlPareceLogin || /login|entrar/.test(titulo) && /senha|password/.test(htmlTexto.toLowerCase());
    }
    function extrairMensagemErro(doc) {
      if (!doc) return "";
      const seletoresErro = [
        ".validation-summary-errors",
        '[id*="ValidationSummary"]',
        ".error",
        ".alert-danger",
        ".validationMessage",
        ".ppm-error"
      ];
      for (const sel of seletoresErro) {
        const el = doc.querySelector(sel);
        if (el) {
          const txt = limparTextoLocal(el);
          if (txt && txt.length > 1) return txt;
        }
      }
      return "";
    }
    function botaoDisponivel(btn) {
      if (!btn) return false;
      if (btn.disabled) return false;
      const ariaDisabled = String(btn.getAttribute("aria-disabled") || "").toLowerCase();
      if (ariaDisabled === "true") return false;
      const cls = String(btn.className || "").toLowerCase();
      if (/\bdisabled\b/.test(cls)) return false;
      return true;
    }
    function coletarDadosFormulario(doc, form, botaoAtivo) {
      const body = new URLSearchParams();
      const campos = form.querySelectorAll("input, select, textarea");
      campos.forEach((el) => {
        const nome = el.getAttribute("name");
        if (!nome) return;
        if (el.disabled) return;
        const tipo = String(el.getAttribute("type") || "").toLowerCase();
        if ((tipo === "checkbox" || tipo === "radio") && !el.checked) return;
        if (tipo === "submit" || tipo === "button" || tipo === "image" || tipo === "reset") return;
        if (el.tagName === "SELECT" && el.multiple) {
          Array.from(el.selectedOptions || []).forEach((opt) => {
            body.append(nome, opt.value ?? "");
          });
          return;
        }
        body.set(nome, el.value ?? "");
      });
      const camposOcultos = [
        "__EVENTTARGET",
        "__EVENTARGUMENT",
        "__VIEWSTATE",
        "__VIEWSTATEGENERATOR",
        "__EVENTVALIDATION",
        "__PREVIOUSPAGE"
      ];
      camposOcultos.forEach((nome) => {
        const el = doc.querySelector(`input[name="${nome}"]`);
        if (el && !body.has(nome)) {
          body.set(nome, el.value ?? "");
        }
      });
      if (botaoAtivo) {
        const nomeBotao = botaoAtivo.getAttribute("name") || botaoAtivo.getAttribute("id");
        const valorBotao = botaoAtivo.getAttribute("value") || "Repair Locales";
        const tipoBotao = String(botaoAtivo.getAttribute("type") || "").toLowerCase();
        if (nomeBotao) {
          body.set(nomeBotao, valorBotao);
          if (tipoBotao === "image") {
            body.set(`${nomeBotao}.x`, "1");
            body.set(`${nomeBotao}.y`, "1");
          }
        }
      }
      return body;
    }
    async function buscarPaginaBackground(url) {
      const urlAbsoluta = new URL(url, window.location.origin).href;
      const res = await fetch(urlAbsoluta, { credentials: "include" });
      if (!res.ok) {
        throw new Error(`Falha ao abrir página (HTTP ${res.status})`);
      }
      const html = await res.text();
      const doc = parseHTML(html);
      if (ehPaginaLogin(doc, html)) {
        throw new Error("Sessão expirada ou redirecionada para login.");
      }
      return html;
    }
    async function enviarFormularioBackground(url, body) {
      const urlAbsoluta = new URL(url, window.location.origin).href;
      const res = await fetch(urlAbsoluta, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body: body.toString()
      });
      if (!res.ok) {
        throw new Error(`Falha ao enviar ação (HTTP ${res.status})`);
      }
      const html = await res.text();
      const doc = parseHTML(html);
      if (ehPaginaLogin(doc, html)) {
        throw new Error("Sessão expirada ou redirecionada para login ao enviar o reparo.");
      }
      return html;
    }
    function extrairIdsCompanhias(doc) {
      const root = doc || document;
      const ids = /* @__PURE__ */ new Set();
      root.querySelectorAll('a[href*="/Company/"]').forEach((a) => {
        if (a.closest("#ppm-sidemenu, nav, header, footer")) return;
        const href = a.getAttribute("href") || "";
        const m = href.match(/\/Company\/(\d+)(?:[/?#]|$)/i);
        if (m && m[1]) {
          ids.add(m[1]);
        }
      });
      return [...ids];
    }
    function contarLocaisNaPagina(doc) {
      if (!doc) return 0;
      const escopo = doc.querySelector("#ctl00_cphLeftColumn, #ppm-content") || doc.body;
      if (!escopo) return 0;
      const linksLocais = Array.from(escopo.querySelectorAll('a[href*="/Locale/"]')).filter((a) => {
        if (a.closest("#ppm-sidemenu, #ctl00_cphRightColumn, .rightColumn")) return false;
        return /\/Locale\/\d+(?:[/?#]|$)/i.test(a.getAttribute("href") || "");
      });
      if (linksLocais.length > 0) {
        const idsUnicos = /* @__PURE__ */ new Set();
        linksLocais.forEach((a) => {
          const m = (a.getAttribute("href") || "").match(/\/Locale\/\d+(?:[/?#]|$)/i);
          if (m && m[1]) {
            idsUnicos.add(m[1]);
          } else {
            idsUnicos.add(a.getAttribute("href"));
          }
        });
        return idsUnicos.size;
      }
      const linhasDados = Array.from(escopo.querySelectorAll("table.data tr")).filter((tr) => {
        const temTd = tr.querySelectorAll("td").length > 0;
        const ehCabecalho = tr.querySelectorAll("th").length > 0;
        return temTd && !ehCabecalho;
      });
      return linhasDados.length;
    }
    function encontrarBotaoRepararLocais(doc) {
      if (!doc) return null;
      const candidatos = Array.from(
        doc.querySelectorAll('input[type="submit"], input[type="image"], button[type="submit"], button:not([type])')
      );
      const padroesTexto = [
        /repair\s*locales?/i,
        /reparar\s*(todos\s*(os\s*)?)?locais/i,
        /consertar\s*(todos\s*(os\s*)?)?locais/i,
        /repair\s*all/i,
        /reparar\s*tudo/i,
        /consertar\s*tudo/i
      ];
      const porRotulo = candidatos.find((el) => {
        const rotulo = `${el.getAttribute("value") || ""} ${el.getAttribute("alt") || ""} ${el.getAttribute("title") || ""} ${el.textContent || ""}`.trim();
        return padroesTexto.some((rx) => rx.test(rotulo));
      });
      if (porRotulo) return porRotulo;
      return doc.querySelector('input[id*="btnRepair"][type="submit"], input[name*="btnRepair"][type="submit"], button[id*="btnRepair"]') || doc.querySelector('input[type="submit"][value*="Repair" i]') || null;
    }
    function montar(opcoes = {}) {
      if (instanciaAtiva && typeof instanciaAtiva.desmontar === "function") {
        instanciaAtiva.desmontar();
      }
      const janelaShell = criarJanelaModuloDireita(
        ID_JANELA_MODULO,
        "Cia - Manutenção da companhia",
        "#f59e0b",
        () => {
          if (instanciaAtiva) instanciaAtiva.desmontar();
          if (typeof opcoes.onFechar === "function") opcoes.onFechar();
        }
      );
      if (!janelaShell) return null;
      const corpo = document.createElement("div");
      const statusBox = document.createElement("div");
      statusBox.textContent = "Pronto para reparar locais em plano de fundo.";
      statusBox.style.cssText = [
        "background:#232836",
        "border:1px solid #394157",
        "border-left:3px solid #f59e0b",
        "border-radius:7px",
        "padding:6px 9px",
        "margin-bottom:8px",
        "font-size:11px",
        "font-weight:600",
        "color:#ffffff"
      ].join(";");
      const baloesWrap = document.createElement("div");
      baloesWrap.style.cssText = [
        "display:grid",
        "grid-template-columns:1fr 1fr",
        "gap:8px",
        "margin-bottom:10px"
      ].join(";");
      function criarBalaoResumo(rotulo, corBorda, corFundo, corValor) {
        const balao = document.createElement("div");
        balao.style.cssText = [
          `background:${corFundo}`,
          `border:1px solid ${corBorda}`,
          "border-radius:8px",
          "padding:7px 8px",
          "text-align:center"
        ].join(";");
        const valorEl = document.createElement("strong");
        valorEl.textContent = "…";
        valorEl.style.cssText = [
          "display:block",
          "font-size:14px",
          "font-weight:700",
          `color:${corValor}`,
          "line-height:1.2"
        ].join(";");
        const labelEl = document.createElement("span");
        labelEl.textContent = rotulo;
        labelEl.style.cssText = [
          "display:block",
          "margin-top:2px",
          "font-size:10px",
          "font-weight:600",
          "color:#e5e7eb"
        ].join(";");
        balao.appendChild(valorEl);
        balao.appendChild(labelEl);
        return { balao, valorEl };
      }
      const balaoCompanhias = criarBalaoResumo(
        "Companhias",
        "rgba(245, 158, 11, 0.55)",
        "rgba(120, 53, 15, 0.25)",
        "#fbbf24"
      );
      const balaoLocais = criarBalaoResumo(
        "Locais",
        "rgba(56, 189, 248, 0.55)",
        "rgba(12, 74, 110, 0.25)",
        "#7dd3fc"
      );
      baloesWrap.appendChild(balaoCompanhias.balao);
      baloesWrap.appendChild(balaoLocais.balao);
      function atualizarBaloes(totalCompanhias, totalLocais) {
        balaoCompanhias.valorEl.textContent = totalCompanhias === null ? "…" : String(totalCompanhias);
        balaoLocais.valorEl.textContent = totalLocais === null ? "…" : String(totalLocais);
      }
      const btnReparar = document.createElement("button");
      btnReparar.type = "button";
      btnReparar.textContent = "Reparar todos os locais";
      btnReparar.style.cssText = [
        "width:100%",
        "padding:7px 10px",
        "cursor:pointer",
        "background:#b45309",
        "color:#fffbeb",
        "border:1px solid #f59e0b",
        "border-radius:7px",
        "font-size:12px",
        "font-weight:700",
        "margin-bottom:8px"
      ].join(";");
      const logArea = document.createElement("textarea");
      logArea.readOnly = true;
      logArea.placeholder = "Log das companhias e locais em plano de fundo...";
      logArea.style.cssText = [
        "width:100%",
        "height:95px",
        "background:#232733",
        "color:#f3f4f6",
        "border:1px solid #444c61",
        "border-radius:7px",
        "padding:6px 8px",
        "font-size:11px",
        'font-family:"Segoe UI",Arial,sans-serif',
        "box-sizing:border-box",
        "resize:vertical"
      ].join(";");
      const rodapeAssinatura = document.createElement("div");
      rodapeAssinatura.textContent = "Criado por Arcilio";
      rodapeAssinatura.style.cssText = [
        "margin-top:8px",
        "text-align:center",
        "font-size:10px",
        "font-weight:600",
        "color:#9ca3af",
        "letter-spacing:0.3px"
      ].join(";");
      function registrarLog(texto) {
        logArea.value += `${texto}
`;
        logArea.scrollTop = logArea.scrollHeight;
      }
      function aplicarEstiloBotaoReparar(rodando) {
        if (rodando) {
          btnReparar.textContent = "Parar reparo";
          btnReparar.style.background = "#991b1b";
          btnReparar.style.color = "#fef2f2";
          btnReparar.style.borderColor = "#ef4444";
        } else {
          btnReparar.textContent = "Reparar todos os locais";
          btnReparar.style.background = "#b45309";
          btnReparar.style.color = "#fffbeb";
          btnReparar.style.borderColor = "#f59e0b";
        }
      }
      async function obterListaCompanhias() {
        const linkEscolha = document.querySelector('a[href*="/World/Popmundo.aspx/ChooseCompany"]');
        const urlEscolha = linkEscolha && linkEscolha.href ? linkEscolha.href : new URL("/World/Popmundo.aspx/ChooseCompany", window.location.origin).href;
        registrarLog("Buscando lista de companhias em segundo plano...");
        const html = await buscarPaginaBackground(urlEscolha);
        const doc = parseHTML(html);
        let ids = extrairIdsCompanhias(doc);
        if (!ids.length && /\/Company\/\d+/i.test(window.location.pathname)) {
          ids = extrairIdsCompanhias(document);
        }
        return ids;
      }
      async function carregarTotaisUmaVezAoAbrir() {
        const salvo = lerResumoSalvo();
        if (salvo) {
          atualizarBaloes(salvo.totalCompanhias, salvo.totalLocais);
          return salvo;
        }
        try {
          atualizarBaloes(null, null);
          const ids = await obterListaCompanhias();
          atualizarBaloes(ids.length, null);
          let somaLocais = 0;
          for (let i = 0; i < ids.length; i++) {
            if (i > 0) {
              await sleep(COOLDOWN_MS);
            }
            const urlLocales = new URL(`/World/Popmundo.aspx/Company/Locales/${ids[i]}`, window.location.origin).href;
            try {
              const htmlLocales = await buscarPaginaBackground(urlLocales);
              const docLocales = parseHTML(htmlLocales);
              somaLocais += contarLocaisNaPagina(docLocales);
            } catch (_) {
            }
          }
          atualizarBaloes(ids.length, somaLocais);
          salvarResumo(ids.length, somaLocais);
          return { totalCompanhias: ids.length, totalLocais: somaLocais };
        } catch (_) {
          atualizarBaloes(0, 0);
          return { totalCompanhias: 0, totalLocais: 0 };
        }
      }
      async function repararLocaisDaCompanhia(companyId) {
        const urlLocales = new URL(`/World/Popmundo.aspx/Company/Locales/${companyId}`, window.location.origin).href;
        registrarLog(`Companhia ${companyId}: verificando Locais...`);
        const html = await buscarPaginaBackground(urlLocales);
        const doc = parseHTML(html);
        const qtdLocais = contarLocaisNaPagina(doc);
        const botao = encontrarBotaoRepararLocais(doc);
        if (!botao) {
          registrarLog(`Companhia ${companyId} (${qtdLocais} local(is)): nenhum local precisa de reparo.`);
          return { reparado: false, qtdLocais };
        }
        if (!botaoDisponivel(botao)) {
          registrarLog(`Companhia ${companyId} (${qtdLocais} local(is)): botão de reparo indisponível/desabilitado.`);
          return { reparado: false, qtdLocais };
        }
        const form = botao.closest("form") || doc.querySelector("form");
        if (!form) {
          registrarLog(`Companhia ${companyId}: formulário de reparo não encontrado.`);
          return { reparado: false, qtdLocais };
        }
        const nomeBotao = botao.getAttribute("name") || botao.getAttribute("id");
        if (!nomeBotao) {
          registrarLog(`Companhia ${companyId}: nome do botão de reparo ausente.`);
          return { reparado: false, qtdLocais };
        }
        const body = coletarDadosFormulario(doc, form, botao);
        await sleep(COOLDOWN_MS);
        const postHtml = await enviarFormularioBackground(urlLocales, body);
        const postDoc = parseHTML(postHtml);
        const erroPosPost = extrairMensagemErro(postDoc);
        if (erroPosPost) {
          registrarLog(`Companhia ${companyId}: aviso/erro após envio — ${erroPosPost}`);
          return { reparado: false, qtdLocais };
        }
        const botaoPosPost = encontrarBotaoRepararLocais(postDoc);
        if (botaoPosPost && botaoDisponivel(botaoPosPost)) {
          registrarLog(`Companhia ${companyId}: reparo pode não ter sido concluído.`);
          return { reparado: false, qtdLocais };
        }
        registrarLog(`Companhia ${companyId}: todos os locais reparados!`);
        return { reparado: true, qtdLocais };
      }
      btnReparar.onclick = async () => {
        if (reparoCompanhiaRodando) {
          pararReparoCompanhia = true;
          statusBox.textContent = "Parando após a companhia atual...";
          registrarLog("Parada solicitada pelo usuário.");
          return;
        }
        reparoCompanhiaRodando = true;
        pararReparoCompanhia = false;
        aplicarEstiloBotaoReparar(true);
        logArea.value = "";
        let reparados = 0;
        let ignoradosOuErros = 0;
        let totalLocaisAcumulado = 0;
        try {
          const ids = await obterListaCompanhias();
          atualizarBaloes(ids.length, null);
          if (!ids.length) {
            atualizarBaloes(0, 0);
            salvarResumo(0, 0);
            statusBox.textContent = "Nenhuma companhia encontrada.";
            registrarLog("Nenhuma companhia encontrada.");
            return;
          }
          statusBox.textContent = `Companhias encontradas: ${ids.length}`;
          registrarLog(`Companhias encontradas: ${ids.length}`);
          for (let i = 0; i < ids.length; i++) {
            if (i > 0) {
              await sleep(COOLDOWN_MS);
            }
            if (pararReparoCompanhia) {
              registrarLog("Processo interrompido pelo usuário.");
              break;
            }
            const id = ids[i];
            statusBox.textContent = `Companhia ${i + 1}/${ids.length} (${id})...`;
            try {
              const resCia = await repararLocaisDaCompanhia(id);
              totalLocaisAcumulado += resCia.qtdLocais || 0;
              atualizarBaloes(ids.length, totalLocaisAcumulado);
              if (resCia.reparado) reparados++;
              else ignoradosOuErros++;
            } catch (err) {
              ignoradosOuErros++;
              registrarLog(`Erro na companhia ${id}: ${err.message}`);
            }
          }
          atualizarBaloes(ids.length, totalLocaisAcumulado);
          salvarResumo(ids.length, totalLocaisAcumulado);
          const resumo = `Concluído. Reparados: ${reparados} | Sem reparo/Erros: ${ignoradosOuErros}.`;
          statusBox.textContent = resumo;
          registrarLog(resumo);
        } catch (err) {
          statusBox.textContent = `Erro: ${err.message}`;
          registrarLog(`Falha geral: ${err.message}`);
        } finally {
          reparoCompanhiaRodando = false;
          pararReparoCompanhia = false;
          aplicarEstiloBotaoReparar(false);
        }
      };
      corpo.appendChild(statusBox);
      corpo.appendChild(baloesWrap);
      corpo.appendChild(btnReparar);
      corpo.appendChild(logArea);
      corpo.appendChild(rodapeAssinatura);
      janelaShell.corpo.appendChild(corpo);
      carregarTotaisUmaVezAoAbrir();
      const controlador = {
        elemento: janelaShell.janela,
        desmontar() {
          pararReparoCompanhia = true;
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
      if (instanciaAtiva && typeof instanciaAtiva.desmontar === "function") {
        instanciaAtiva.desmontar();
      }
    }
    return {
      id: "cia-manutencao-companhia",
      nome: "Cia - Manutenção da companhia",
      descricao: "Percorre todas as companhias do personagem em segundo plano e repara automaticamente os locais que precisam de manutenção.",
      corDestaque: "#f59e0b",
      montar,
      desmontar
    };
  }

  // src/background/telegram-quests.js
  var ModuloTelegramQuests = (() => {
    const WIDGET_ID = "ppm-utils-tg-quests-top";
    const STORAGE_WINDOW_KEY = "ppm_utils_tg_quests_window_state_v1";
    const STORAGE_DATA_KEY = "ppm_tg_quests_chars_progress_v1";
    const QUESTS = [
      { nome: "A Letra Escarlate", slug: "ppmaletraescarlate" },
      { nome: "Casca Mole", slug: "ppmcascamole" },
      { nome: "Covil de Zumbis / Terror e Provocação", slug: "ppmcovildezumbis" },
      { nome: "Dia de Santa Kobe", slug: "ppmdiadesantakobe" },
      { nome: "Segredos do Fundo do Mar", slug: "ppmsegredosdomar" },
      { nome: "Sete Mares", slug: "ppmsetemares" },
      { nome: "Torre Infernal", slug: "TorreInfernal_PPM" },
      { nome: "Visitei Antenora / Quem poderá nos ajudar?", slug: "ppmantenora" },
      { nome: "Wasteland", slug: "ppmwasteland" }
    ].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
    const CONQUISTAS_TODAS = [
      "10 fotografias publicadas",
      "10 operações do GATE bem sucedidas",
      "10 pichações visíveis e contando!",
      "100 artigos publicados",
      "100 fotografias publicadas",
      "100 operações do GATE bem sucedidas",
      "100 pichações minhas visíveis neste momento. Eu domino este mundo!",
      "100 produções sobrenaturais",
      "200 artigos publicados",
      "25 artigos publicados",
      "2° lugar no Festival",
      "2º lugar no Big Bang!",
      "2º melhor do gênero no Big Bang",
      "300 artigos publicados",
      "320GB",
      "3° lugar no Festival",
      "3º lugar no Big Bang!",
      "3º melhor do gênero no Big Bang",
      "400 artigos publicados",
      "5 artigos publicados",
      "500 artigos publicados",
      "5000 dias!",
      "A Conquista",
      "A erva-daninha flamejante",
      "A estrela iridescente",
      "A Ordem dos Segredos",
      "Aberração Alada",
      "Acertei cinco números na loteria municipal",
      "Acertei o Vencedor do Festival!",
      "Acertei quatro números na loteria municipal",
      "Acertei três números na loteria municipal",
      "Acertei três ou mais números na loteria municipal por 15 vezes",
      'Alcancei a posição #2 na lista "Quem está no topo?"',
      'Alcancei a posição #3 na lista "Quem está no topo?"',
      'Alcancei a posição #5 na lista "Quem está no topo?"',
      "Amém Kobe, Habemus Chave!",
      "Ao infinito e além",
      "Apaguei 10 incêndios",
      "Apaguei 100 incêndios",
      "Apaguei meu primeiro incêndio",
      "Assalto à Hill Street",
      "Atravessei a floresta",
      "Aventureiros Épicos #1",
      "Aventureiros Épicos #2",
      "Banda de garagem",
      "Bardo lendário",
      "Bardos Lendários de Fantasia",
      "Bodas de Algodão",
      "Bodas de Estanho",
      "Bodas de Madeira",
      "Bodas de Ouro",
      "Bodas de Prata",
      "Bodas de Vinho",
      "Bon Voyage!",
      "Cachorro no Cio!",
      "Cara, Cadê Minha Conquista?",
      "Casei!",
      "Caçador de monstros",
      "Caçador de monstros lendário",
      "Celebrei 10 cerimônias de casamento",
      "Celebrei 100 cerimônias de casamento",
      "Celebrei minha primeira cerimônia de casamento",
      "Celebrei o Ano Novo",
      "Celebrei o Dia dos Namorados",
      "Celebrei o Halloween",
      "Coletei 100 autógrafos",
      "Coletei 1000 autógrafos",
      "Coletei 2000 autógrafos",
      "Coletei 500 autógrafos",
      "Coletei meu primeiro autógrafo",
      "Comecei uma companhia",
      "Completei 10 assaltos",
      "Completei 10 desafios",
      "Completei 100 assaltos",
      "Completei 100 desafios",
      "Completei 1000 assaltos",
      "Completei 25 desafios",
      "Completei 5 desafios",
      "Completei 50 desafios",
      "Completei 500 assaltos",
      "Completei meu primeiro assalto",
      "Completei meu primeiro desafio",
      "Completei meu primeiro guia",
      "Completei os Desejos da Mamãe",
      "Completei uma turnê COLOSSAL",
      "Completei uma turnê excelente",
      "Completei uma Turnê Mundial",
      "Completei uma turnê sobrenatural",
      "Completei uma turnê SURREAL",
      "Compositor de um a-side mais vendido",
      "Compositor de um b-side mais vendido",
      "Compositor em um álbum mais vendido",
      "Composição para iniciantes",
      "Compus 10 grandes sucessos!",
      "Compus 25 grandes sucessos!",
      "Compus 5 grandes sucessos!",
      "Compus 50 grandes sucessos!",
      "Compus meu primeiro grande sucesso!",
      "Conhecimento é poder",
      "Conteúdo especial publicado",
      "Covil de Zumbis",
      "Criei um clube social",
      "Crime Farmacêutico",
      "Criminoso procurado",
      "Cruzei o deserto",
      "Curei 100 pacientes",
      "Curei 1000 pacientes",
      "Curei meu primeiro paciente",
      "Daqui até a eternidade",
      "Decoração de ferro de bravura",
      "Dei 10 festas de lançamento",
      "Dei 25 festas de lançamento",
      "Dei 50 festas de lançamento",
      "Dei minha primeira festa de lançamento",
      "Descanse em paz",
      "Descobri 10 tesouros!",
      "Descobri 20 tesouros!",
      "Descobri 5 tesouros!",
      "Descobri meu primeiro tesouro!",
      "Descobri uma variedade de doença antes desconhecida",
      "Descobridor dos Sete Mares",
      "Desfrutei de 10 prazeres diferentes do Kobe Sutra",
      "Desfrutei de 20 prazeres diferentes do Kobe Sutra",
      "Desfrutei de 5 prazeres diferentes do Kobe Sutra",
      "Desfrutei de 60 prazeres diferentes do Kobe Sutra",
      "Desfrutei do Kobe Sutra pela primeira vez",
      "Desvendei 10 mistérios!",
      "Desvendei 20 mistérios!",
      "Desvendei 5 mistérios!",
      "Desvendei meu primeiro mistério!",
      "Determinei o destino do Kraken",
      "Discente na Universidade Bubba",
      "Disco de diamante - 2.500.000 discos vendidos",
      "Disco de ouro - 500.000 discos vendidos",
      "Disco de platina - 1.000.000 discos vendidos",
      "Doidão 420",
      "Dominei La Casa de Papel",
      "Dominei minha primeira manobra!",
      "Dominei todas as manobras do livro!",
      "Drogas são ruins, taokei.",
      "Efeito dominó",
      "Em Ma Baker confiamos",
      "Embaixador do jogo",
      "Emblema de Gratidão dos Desenvolvedores",
      "Encomenda Postal",
      "Encontrei a agulha!",
      "Encontrei a Verdadeira Beleza",
      "Enfrentei meus medos",
      "Entidade do Rock'n'Rolla",
      "Entrei em um Clube Social",
      'Entrei no TOP 10 na lista "Quem está no topo?"',
      "Entrei para o Mile High Club",
      "Escalei a montanha",
      "Escapei da prisão",
      "Escapei do braço forte da lei",
      "Escapei do braço forte da lei pela 100ª vez",
      "Escapei do braço forte da lei pela 10ª vez",
      "Espionagem corporativa",
      "Espírito natalino",
      "Espírito natalino III",
      "Explorador de masmorras",
      "Figuras Históricas",
      "Fiquem todos calmos, isto é um assalto!",
      "Fiz amor pela primeira vez com o amor da minha vida",
      "Fiz Hang Ten em toda parte!",
      "Fiz meu primeiro show",
      "Fiz meu primeiro show decente",
      "Fiz meu primeiro show excelente",
      "Fiz meu primeiro show para 10000 pessoas",
      "Fiz meu primeiro show para mais de 100 pessoas",
      "Fiz meu primeiro show para mais de 1000 pessoas",
      "Fiz meu primeiro show sobrenatural",
      "Fiz meu primeiro show sublime",
      "Fiz meu primeiro show SURREAL",
      "Fiz minha primeira manobra!",
      "Fiz sexo grupal pela primeira vez",
      "Fiz todas as manobras do livro!",
      "Foi por um triz... mas pelo menos eu previ um dos top 5 competidores!",
      "Ganhei o Big Bang!",
      "Grande Mestre!",
      "Gravei meu primeiro clipe",
      "Gravei minha primeira música em estúdio",
      "Guerreiro da estrada",
      "Guerreiro lendário",
      "Guerreiros Lendários de Fantasia",
      "Hall da Fama Popmundiano",
      "Hang Ten em 10 praias",
      "Hang Ten em 20 praias",
      "Hang Ten em 30 praias",
      "Hang Ten em 40 praias",
      "Hang Ten!",
      "Heróis da Torre Infernal",
      "High Maintenance",
      "High Times",
      "Ignis Fatuus",
      "Inimigo público",
      "Inimigo público #1",
      "Inimigo público #2",
      "Inimigo público #3",
      "Invadi o Fort Melvin",
      "Jogador Nº 1",
      "Jogos de Inverno - Ano 124",
      "Joguei na loteria municipal",
      "Já vai tarde!",
      "Ladino lendário",
      "Ladinos Lendários de Fantasia",
      "Lancei meu primeiro disco",
      "Lancei meu primeiro single",
      "Legionários do Submundo",
      "Lenda de Wasteland",
      "Limite do baralho atingido",
      "Lá e de volta outra vez",
      "Lá e de volta outra vez, de novo",
      "Mago lendário",
      "Magos Lendários de Fantasia",
      "Mate o Kraken!",
      "Matei 100 zumbis",
      "Matei 1000 zumbis",
      "Matei 128000 zumbis",
      "Matei 16000 zumbis",
      "Matei 2000 zumbis",
      "Matei 32000 zumbis",
      "Matei 4000 zumbis",
      "Matei 500 zumbis",
      "Matei 64000 zumbis",
      "Matei 8000 zumbis",
      "Matei meu primeiro zumbi",
      "Me tornei pai/mãe",
      "Medalha de bronze de bravura",
      "Medalha de ouro de bravura",
      "Medalha de prata de bravura",
      "Melhor do gênero no Big Bang!",
      "Melhor Show do Ano",
      "Mestre do Kobe Sutra",
      "Mestre do Kobe Sutra Avançado",
      "Minha banda alcançou o #1 na parada de vídeos",
      "Minha banda alcançou o #1 nas paradas das rádios",
      "Minha banda alcançou o Top-10 da parada de vídeos",
      "Minha banda alcançou o Top-10 das paradas das rádios",
      "Minha banda alcançou o Top-40 da parada de vídeos",
      "Minha banda alcançou o Top-40 das paradas das rádios",
      "Minha bola de cristal não é tão cristalina",
      "Minha primeira operação do GATE bem sucedida",
      "Minhas únicas fronteiras são as do coração",
      'Mãe, eu tô no "Altas Horas"',
      'Mãe, eu tô no "Bom Dia"',
      'Mãe, eu tô no "Cultura Livre"',
      'Mãe, eu tô no "Garotas Rebeldes"',
      'Mãe, eu tô no "Popânico"',
      'Mãe, eu tô no "Qual É a Música?"',
      "Nota 1000 em xadrez",
      "Nota 1500 em xadrez",
      "Nota 2000 em xadrez",
      "Nota 2500 em xadrez",
      "Não passe pelo ponto de partida, não colete $200",
      "Não poupei despesas!",
      "O Alquimista",
      "O Crime Perfeito",
      "O Diabo foi para a Georgia",
      "O show tem que continuar!",
      "Oito Dias na Semana!",
      "Orgulho da Ma Baker",
      "Paraíso Frustrado!",
      "Participei de 100 atividades",
      "Participei de 25 atividades",
      "Participei de 5 atividades",
      "Participei no beta e tudo o que consegui foi essa conquista ridícula",
      "Perigo invisível",
      "Perigo invisível II",
      "Perigo invisível III",
      "Pierre Hotel é o próximo!",
      "Playlist perfeita",
      "Pop'o'gheddon",
      "Prendi 100 criminosos",
      "Prendi 1000 criminosos",
      "Prendi um criminoso",
      "Primeira fotografia publicada",
      "Procurado em 10 cidades",
      "Procurado em 20 cidades",
      "Procurado em 40 cidades",
      "Procurado em 5 cidades",
      "Produtor de um a-side mais vendido",
      "Produtor de um b-side mais vendido",
      "Produtor em um álbum mais vendido",
      "Produzi minha primeira faixa",
      "Produção sobrenatural",
      "Profissa do Zombie Dash",
      "Propus um combate",
      "Quase ganhei o Popopalooza",
      "Quem poderá nos ajudar?",
      "Recebi a Tríade do Popmundo",
      "Recibo em braile",
      "Recibo Excelsior",
      "Resgate Lunar",
      "Resgatei um prisioneiro",
      "RESPEITO! Pichei minha primeira marca",
      "Roubo ao arquivo do diabo",
      "Saiba quando descartá-las",
      "Saiba quando segurá-las",
      "Salve o Kraken!",
      "Sete da Sorte!",
      "Single de diamante - 6.000.000 de cópias vendidas",
      "Single de ouro - 1.000.000 de cópias vendidas",
      "Single de platina - 2.000.000 de cópias vendidas",
      "Single mais vendido",
      "Sobrevivi ao 720 Flip Voador!",
      "Sobrevivi à quinta rodada do Popopalooza",
      "Som Livre",
      "Suave na Nave",
      "The Hoff",
      "The Office",
      "Thomas Crown vai ao museu",
      "Tomb Raider",
      "Top 10 num combate de espionagem corporativa",
      "Top 10 num combate de espionagem de escritório",
      "Top 10 num combate de roubo a banco",
      "Top 10 num combate de roubo a estúdio de gravação",
      "Top 10 num combate de roubo a hospital",
      "Top 10 num combate de roubo a hotel",
      "Top 10 num combate de roubo aos correios",
      "Top 10 num combate de roubo de obras de arte",
      "Top 10 num combate de roubo de túmulos",
      "Top 10 num combate de roubo à Hill Street",
      "Toquei em 10 cidades com minha banda",
      "Toquei em 100 shows",
      "Toquei em 1000 shows",
      "Toquei em 15 cidades com minha banda",
      "Toquei em 2000 shows",
      "Toquei em 25 cidades com minha banda",
      "Toquei em 3000 shows",
      "Toquei em 35 cidades com minha banda",
      "Toquei em 5 cidades com minha banda",
      "Toquei em 500 shows",
      "Toquei no Festival",
      "Tornei-me chefe de um Clube Social",
      "Tornei-me o artista #1",
      "Tornei-me VIP",
      "Três Setes!",
      "Tríades do Popmundo #1",
      "Uma situação espinhosa",
      "Usei a saída mais fácil",
      "Vencedor num combate de espionagem corporativa",
      "Vencedor num combate de espionagem de escritório",
      "Vencedor num combate de roubo a banco",
      "Vencedor num combate de roubo a estúdio de gravação",
      "Vencedor num combate de roubo a hospital",
      "Vencedor num combate de roubo a hotel",
      "Vencedor num combate de roubo aos correios",
      "Vencedor num combate de roubo de obras de arte",
      "Vencedor num combate de roubo de túmulos",
      "Vencedor num combate de roubo à Hill Street",
      "Venci minha primeira partida de xadrez",
      "Venci o Festival",
      "Vendi a alma há 1 ano",
      "Vendi a alma há 1 mês",
      "Vendi a alma há 1 semana",
      "Vendi a alma há 10 anos!",
      "Vendi a alma há 12 anos!",
      "Vendi a alma há 14 anos!",
      "Vendi a alma há 16 anos!",
      "Vendi a alma há 18 anos!",
      "Vendi a alma há 2 anos",
      "Vendi a alma há 20 anos!",
      "Vendi a alma há 4 anos",
      "Vendi a alma há 6 anos",
      "Vendi a alma há 8 anos",
      "Vida de pirata!",
      "Vilões Infames #1",
      "Visitei Antenora",
      "Visitei o Shifty Underground Club",
      "À Procura dos Setes!",
      "Álbum mais vendido",
      "Última banda a resistir"
    ].sort((a, b) => a.localeCompare(b, "pt-BR"));
    const CONQUISTAS_POPMUNDO = [
      "10 fotografias publicadas",
      "10 operações do GATE bem sucedidas",
      "10 pichações visíveis e contando!",
      "100 artigos publicados",
      "100 fotografias publicadas",
      "100 operações do GATE bem sucedidas",
      "100 pichações minhas visíveis neste momento. Eu domino este mundo!",
      "100 produções sobrenaturais",
      "200 artigos publicados",
      "25 artigos publicados",
      "2° lugar no Festival",
      "2º lugar no Big Bang!",
      "2º melhor do gênero no Big Bang",
      "300 artigos publicados",
      "320GB",
      "3° lugar no Festival",
      "3º lugar no Big Bang!",
      "3º melhor do gênero no Big Bang",
      "400 artigos publicados",
      "5 artigos publicados",
      "500 artigos publicados",
      "5000 dias!",
      "A Conquista",
      "A erva-daninha flamejante",
      "A estrela iridescente",
      "A Ordem dos Segredos",
      "Aberração Alada",
      "Acertei cinco números na loteria municipal",
      "Acertei o Vencedor do Festival!",
      "Acertei quatro números na loteria municipal",
      "Acertei três números na loteria municipal",
      "Acertei três ou mais números na loteria municipal por 15 vezes",
      'Alcancei a posição #2 na lista "Quem está no topo?"',
      'Alcancei a posição #3 na lista "Quem está no topo?"',
      'Alcancei a posição #5 na lista "Quem está no topo?"',
      "Amém Kobe, Habemus Chave!",
      "Ao infinito e além",
      "Apaguei 10 incêndios",
      "Apaguei 100 incêndios",
      "Apaguei meu primeiro incêndio",
      "Atravessei a floresta",
      "Aventureiros Épicos #1",
      "Aventureiros Épicos #2",
      "Bardo lendário",
      "Bardos Lendários de Fantasia",
      "Bodas de Algodão",
      "Bodas de Estanho",
      "Bodas de Madeira",
      "Bodas de Ouro",
      "Bodas de Prata",
      "Bodas de Vinho",
      "Bon Voyage!",
      "Cachorro no Cio!",
      "Cara, Cadê Minha Conquista?",
      "Casei!",
      "Caçador de monstros",
      "Caçador de monstros lendário",
      "Celebrei 10 cerimônias de casamento",
      "Celebrei 100 cerimônias de casamento",
      "Celebrei minha primeira cerimônia de casamento",
      "Celebrei o Ano Novo",
      "Celebrei o Dia dos Namorados",
      "Celebrei o Halloween",
      "Coletei 100 autógrafos",
      "Coletei 1000 autógrafos",
      "Coletei 2000 autógrafos",
      "Coletei 500 autógrafos",
      "Coletei meu primeiro autógrafo",
      "Comecei uma companhia",
      "Completei 10 desafios",
      "Completei 100 desafios",
      "Completei 25 desafios",
      "Completei 5 desafios",
      "Completei 50 desafios",
      "Completei meu primeiro desafio",
      "Completei meu primeiro guia",
      "Completei os Desejos da Mamãe",
      "Completei uma turnê COLOSSAL",
      "Completei uma turnê excelente",
      "Completei uma Turnê Mundial",
      "Completei uma turnê sobrenatural",
      "Completei uma turnê SURREAL",
      "Compositor de um a-side mais vendido",
      "Compositor de um b-side mais vendido",
      "Compositor em um álbum mais vendido",
      "Compus 10 grandes sucessos!",
      "Compus 25 grandes sucessos!",
      "Compus 5 grandes sucessos!",
      "Compus 50 grandes sucessos!",
      "Compus meu primeiro grande sucesso!",
      "Conhecimento é poder",
      "Conteúdo especial publicado",
      "Covil de Zumbis",
      "Criei um clube social",
      "Cruzei o deserto",
      "Curei 100 pacientes",
      "Curei 1000 pacientes",
      "Curei meu primeiro paciente",
      "Daqui até a eternidade",
      "Decoração de ferro de bravura",
      "Dei 10 festas de lançamento",
      "Dei 25 festas de lançamento",
      "Dei 50 festas de lançamento",
      "Dei minha primeira festa de lançamento",
      "Descanse em paz",
      "Descobri 10 tesouros!",
      "Descobri 20 tesouros!",
      "Descobri 5 tesouros!",
      "Descobri meu primeiro tesouro!",
      "Descobri uma variedade de doença antes desconhecida",
      "Descobridor dos Sete Mares",
      "Desfrutei de 10 prazeres diferentes do Kobe Sutra",
      "Desfrutei de 20 prazeres diferentes do Kobe Sutra",
      "Desfrutei de 5 prazeres diferentes do Kobe Sutra",
      "Desfrutei de 60 prazeres diferentes do Kobe Sutra",
      "Desfrutei do Kobe Sutra pela primeira vez",
      "Desvendei 10 mistérios!",
      "Desvendei 20 mistérios!",
      "Desvendei 5 mistérios!",
      "Desvendei meu primeiro mistério!",
      "Determinei o destino do Kraken",
      "Disco de diamante - 2.500.000 discos vendidos",
      "Disco de ouro - 500.000 discos vendidos",
      "Disco de platina - 1.000.000 discos vendidos",
      "Doidão 420",
      "Dominei minha primeira manobra!",
      "Dominei todas as manobras do livro!",
      "Drogas são ruins, taokei.",
      "Embaixador do jogo",
      "Emblema de Gratidão dos Desenvolvedores",
      "Encontrei a agulha!",
      "Encontrei a Verdadeira Beleza",
      "Enfrentei meus medos",
      "Entrei em um Clube Social",
      'Entrei no TOP 10 na lista "Quem está no topo?"',
      "Entrei para o Mile High Club",
      "Escalei a montanha",
      "Espírito natalino",
      "Espírito natalino III",
      "Explorador de masmorras",
      "Figuras Históricas",
      "Fiz amor pela primeira vez com o amor da minha vida",
      "Fiz Hang Ten em toda parte!",
      "Fiz meu primeiro show",
      "Fiz meu primeiro show decente",
      "Fiz meu primeiro show excelente",
      "Fiz meu primeiro show para 10000 pessoas",
      "Fiz meu primeiro show para mais de 100 pessoas",
      "Fiz meu primeiro show para mais de 1000 pessoas",
      "Fiz meu primeiro show sobrenatural",
      "Fiz meu primeiro show sublime",
      "Fiz meu primeiro show SURREAL",
      "Fiz minha primeira manobra!",
      "Fiz sexo grupal pela primeira vez",
      "Fiz todas as manobras do livro!",
      "Foi por um triz... mas pelo menos eu previ um dos top 5 competidores!",
      "Ganhei o Big Bang!",
      "Grande Mestre!",
      "Gravei meu primeiro clipe",
      "Gravei minha primeira música em estúdio",
      "Guerreiro da estrada",
      "Guerreiro lendário",
      "Guerreiros Lendários de Fantasia",
      "Hall da Fama Popmundiano",
      "Hang Ten em 10 praias",
      "Hang Ten em 20 praias",
      "Hang Ten em 30 praias",
      "Hang Ten em 40 praias",
      "Hang Ten!",
      "Heróis da Torre Infernal",
      "High Maintenance",
      "High Times",
      "Ignis Fatuus",
      "Jogador Nº 1",
      "Jogos de Inverno - Ano 124",
      "Joguei na loteria municipal",
      "Já vai tarde!",
      "Ladino lendário",
      "Ladinos Lendários de Fantasia",
      "Lancei meu primeiro disco",
      "Lancei meu primeiro single",
      "Legionários do Submundo",
      "Lenda de Wasteland",
      "Lá e de volta outra vez",
      "Lá e de volta outra vez, de novo",
      "Mago lendário",
      "Magos Lendários de Fantasia",
      "Mate o Kraken!",
      "Matei 100 zumbis",
      "Matei 1000 zumbis",
      "Matei 128000 zumbis",
      "Matei 16000 zumbis",
      "Matei 2000 zumbis",
      "Matei 32000 zumbis",
      "Matei 4000 zumbis",
      "Matei 500 zumbis",
      "Matei 64000 zumbis",
      "Matei 8000 zumbis",
      "Matei meu primeiro zumbi",
      "Me tornei pai/mãe",
      "Medalha de bronze de bravura",
      "Medalha de ouro de bravura",
      "Medalha de prata de bravura",
      "Melhor do gênero no Big Bang!",
      "Melhor Show do Ano",
      "Mestre do Kobe Sutra",
      "Mestre do Kobe Sutra Avançado",
      "Minha banda alcançou o #1 na parada de vídeos",
      "Minha banda alcançou o #1 nas paradas das rádios",
      "Minha banda alcançou o Top-10 da parada de vídeos",
      "Minha banda alcançou o Top-10 das paradas das rádios",
      "Minha banda alcançou o Top-40 da parada de vídeos",
      "Minha banda alcançou o Top-40 das paradas das rádios",
      "Minha bola de cristal não é tão cristalina",
      "Minha primeira operação do GATE bem sucedida",
      "Minhas únicas fronteiras são as do coração",
      'Mãe, eu tô no "Altas Horas"',
      'Mãe, eu tô no "Bom Dia"',
      'Mãe, eu tô no "Cultura Livre"',
      'Mãe, eu tô no "Garotas Rebeldes"',
      'Mãe, eu tô no "Popânico"',
      'Mãe, eu tô no "Qual É a Música?"',
      "Nota 1000 em xadrez",
      "Nota 1500 em xadrez",
      "Nota 2000 em xadrez",
      "Nota 2500 em xadrez",
      "Não poupei despesas!",
      "O Alquimista",
      "Oito Dias na Semana!",
      "Paraíso Frustrado!",
      "Participei de 100 atividades",
      "Participei de 25 atividades",
      "Participei de 5 atividades",
      "Participei no beta e tudo o que consegui foi essa conquista ridícula",
      "Playlist perfeita",
      "Pop'o'gheddon",
      "Prendi 100 criminosos",
      "Prendi 1000 criminosos",
      "Prendi um criminoso",
      "Primeira fotografia publicada",
      "Produtor de um a-side mais vendido",
      "Produtor de um b-side mais vendido",
      "Produtor em um álbum mais vendido",
      "Produzi minha primeira faixa",
      "Produção sobrenatural",
      "Profissa do Zombie Dash",
      "Quase ganhei o Popopalooza",
      "Quem poderá nos ajudar?",
      "Recebi a Tríade do Popmundo",
      "Resgate Lunar",
      "RESPEITO! Pichei minha primeira marca",
      "Salve o Kraken!",
      "Single de diamante - 6.000.000 de cópias vendidas",
      "Single de ouro - 1.000.000 de cópias vendidas",
      "Single de platina - 2.000.000 de cópias vendidas",
      "Single mais vendido",
      "Sobrevivi ao 720 Flip Voador!",
      "Sobrevivi à quinta rodada do Popopalooza",
      "Suave na Nave",
      "The Hoff",
      "Toquei em 10 cidades com minha banda",
      "Toquei em 100 shows",
      "Toquei em 1000 shows",
      "Toquei em 15 cidades com minha banda",
      "Toquei em 2000 shows",
      "Toquei em 25 cidades com minha banda",
      "Toquei em 3000 shows",
      "Toquei em 35 cidades com minha banda",
      "Toquei em 5 cidades com minha banda",
      "Toquei em 500 shows",
      "Toquei no Festival",
      "Tornei-me chefe de um Clube Social",
      "Tornei-me o artista #1",
      "Tornei-me VIP",
      "Tríades do Popmundo #1",
      "Uma situação espinhosa",
      "Venci minha primeira partida de xadrez",
      "Venci o Festival",
      "Vendi a alma há 1 ano",
      "Vendi a alma há 1 mês",
      "Vendi a alma há 1 semana",
      "Vendi a alma há 10 anos!",
      "Vendi a alma há 12 anos!",
      "Vendi a alma há 14 anos!",
      "Vendi a alma há 16 anos!",
      "Vendi a alma há 18 anos!",
      "Vendi a alma há 2 anos",
      "Vendi a alma há 20 anos!",
      "Vendi a alma há 4 anos",
      "Vendi a alma há 6 anos",
      "Vendi a alma há 8 anos",
      "Vida de pirata!",
      "Vilões Infames #1",
      "Visitei Antenora",
      "Álbum mais vendido",
      "Última banda a resistir"
    ].sort((a, b) => a.localeCompare(b, "pt-BR"));
    const TODAS_CONQUISTAS_UNICAS = /* @__PURE__ */ new Set([...CONQUISTAS_TODAS, ...CONQUISTAS_POPMUNDO]);
    let telaAtual = "lista";
    let abaConquistas = "";
    let questAtual = null;
    let postsCache = {};
    let termoBusca = "";
    let minimizado = false;
    let fechado = true;
    let scrollSalvoAtual = 0;
    let carregando = false;
    let telaInicializada = false;
    let appData = carregarDadosApp();
    function carregarDadosApp() {
      try {
        const raw = JSON.parse(localStorage.getItem(STORAGE_DATA_KEY) || "{}");
        return {
          chars: Array.isArray(raw.chars) ? raw.chars : [],
          activeCharId: typeof raw.activeCharId === "string" ? raw.activeCharId : "",
          progress: raw.progress && typeof raw.progress === "object" ? raw.progress : {},
          achievements: raw.achievements && typeof raw.achievements === "object" ? raw.achievements : {}
        };
      } catch {
        return { chars: [], activeCharId: "", progress: {}, achievements: {} };
      }
    }
    function salvarDadosApp() {
      try {
        localStorage.setItem(STORAGE_DATA_KEY, JSON.stringify(appData));
      } catch {
      }
    }
    function getActiveChar() {
      if (!appData.activeCharId) return null;
      return appData.chars.find((c) => c.id === appData.activeCharId) || null;
    }
    function getQuestProgress(charId, slug) {
      if (!charId) return { checkedIds: [], completed: false, totalKnown: 0 };
      if (!appData.progress[charId]) appData.progress[charId] = {};
      if (!appData.progress[charId][slug]) {
        appData.progress[charId][slug] = { checkedIds: [], completed: false, totalKnown: 0 };
      }
      return appData.progress[charId][slug];
    }
    function getCharAchievements(charId) {
      if (!charId) return [];
      if (!appData.achievements) appData.achievements = {};
      if (!Array.isArray(appData.achievements[charId])) {
        appData.achievements[charId] = [];
      }
      return appData.achievements[charId];
    }
    function exportarBackupJson() {
      const payload = {
        app: "PopmundoUtils-TelegramQuests",
        version: 2,
        exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
        data: appData
      };
      const jsonStr = JSON.stringify(payload, null, 2);
      const blob = new Blob([jsonStr], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const dataHoje = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
      const link = document.createElement("a");
      link.href = url;
      link.download = `ppm-quests-conquistas-backup-${dataHoje}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    }
    function validarEImportarBackup(textoJson) {
      let parsed;
      try {
        parsed = JSON.parse(textoJson);
      } catch {
        throw new Error("Arquivo JSON inválido ou corrompido.");
      }
      const origem = parsed && parsed.data && typeof parsed.data === "object" ? parsed.data : parsed;
      if (!origem || !Array.isArray(origem.chars) || typeof origem.progress !== "object") {
        throw new Error("Estrutura de backup não reconhecida.");
      }
      const charsLimpos = origem.chars.filter((c) => c && (typeof c.id === "string" || typeof c.id === "number") && typeof c.nome === "string").map((c) => ({
        id: String(c.id).trim(),
        nome: c.nome.trim()
      })).filter((c) => c.id && c.nome);
      const idsValidos = new Set(charsLimpos.map((c) => c.id));
      const progressLimpo = {};
      for (const [charId, questsMap] of Object.entries(origem.progress || {})) {
        if (!idsValidos.has(charId) || !questsMap || typeof questsMap !== "object") continue;
        progressLimpo[charId] = {};
        for (const [slug, item] of Object.entries(questsMap)) {
          if (!item || typeof item !== "object") continue;
          progressLimpo[charId][slug] = {
            checkedIds: Array.isArray(item.checkedIds) ? item.checkedIds.map(String) : [],
            completed: Boolean(item.completed),
            totalKnown: typeof item.totalKnown === "number" ? item.totalKnown : 0
          };
        }
      }
      const achievementsLimpo = {};
      if (origem.achievements && typeof origem.achievements === "object") {
        for (const [charId, listaConq] of Object.entries(origem.achievements)) {
          if (!idsValidos.has(charId) || !Array.isArray(listaConq)) continue;
          achievementsLimpo[charId] = Array.from(
            new Set(listaConq.map(String).filter((nome) => TODAS_CONQUISTAS_UNICAS.has(nome)))
          );
        }
      }
      const activeIdCandidato = String(origem.activeCharId || "").trim();
      const activeCharIdFinal = idsValidos.has(activeIdCandidato) ? activeIdCandidato : charsLimpos.length ? charsLimpos[0].id : "";
      appData = {
        chars: charsLimpos,
        activeCharId: activeCharIdFinal,
        progress: progressLimpo,
        achievements: achievementsLimpo
      };
      salvarDadosApp();
      return charsLimpos.length;
    }
    function carregarEstadoJanela() {
      try {
        const salvo = JSON.parse(localStorage.getItem(STORAGE_WINDOW_KEY) || "{}");
        return {
          top: typeof salvo.top === "number" ? salvo.top : 12,
          left: typeof salvo.left === "number" ? salvo.left : 12,
          width: typeof salvo.width === "number" ? salvo.width : 375,
          height: typeof salvo.height === "number" ? salvo.height : 540,
          minimizado: Boolean(salvo.minimizado),
          fechado: typeof salvo.fechado === "boolean" ? salvo.fechado : true,
          telaAtual: typeof salvo.telaAtual === "string" ? salvo.telaAtual : "lista",
          abaConquistas: typeof salvo.abaConquistas === "string" ? salvo.abaConquistas : "",
          questSlug: typeof salvo.questSlug === "string" ? salvo.questSlug : "",
          termoBusca: typeof salvo.termoBusca === "string" ? salvo.termoBusca : "",
          scrollTop: typeof salvo.scrollTop === "number" ? salvo.scrollTop : 0
        };
      } catch {
        return {
          top: 12,
          left: 12,
          width: 375,
          height: 540,
          minimizado: false,
          fechado: true,
          telaAtual: "lista",
          abaConquistas: "",
          questSlug: "",
          termoBusca: "",
          scrollTop: 0
        };
      }
    }
    function salvarEstadoCompleto(panelOverride = null) {
      const panel = panelOverride || document.getElementById(WIDGET_ID);
      const anterior = carregarEstadoJanela();
      const body = panel ? panel.querySelector(".ppm-tg-body") : null;
      let top = anterior.top;
      let left = anterior.left;
      let width = anterior.width;
      let height = anterior.height;
      if (panel && !minimizado && !fechado) {
        const rect = panel.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          top = Math.max(0, Math.round(rect.top));
          left = Math.max(0, Math.round(rect.left));
          width = Math.round(rect.width);
          height = Math.round(rect.height);
        }
      }
      if (body && !minimizado && !fechado) {
        scrollSalvoAtual = body.scrollTop;
      }
      const estado = {
        top,
        left,
        width,
        height,
        minimizado,
        fechado,
        telaAtual,
        abaConquistas,
        questSlug: questAtual ? questAtual.slug : "",
        termoBusca,
        scrollTop: scrollSalvoAtual
      };
      try {
        localStorage.setItem(STORAGE_WINDOW_KEY, JSON.stringify(estado));
      } catch {
      }
    }
    function escapeHtml(str) {
      return String(str || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    }
    function injetarEstilos() {
      if (document.getElementById("ppm-tg-quests-top-style")) return;
      const style = document.createElement("style");
      style.id = "ppm-tg-quests-top-style";
      style.textContent = `
            #${WIDGET_ID} {
                position: fixed;
                top: 12px;
                left: 12px;
                width: 375px;
                height: 540px;
                min-width: 290px;
                min-height: 250px;
                max-width: 94vw;
                max-height: 94vh;
                background: #181b20;
                color: #e6e8ec;
                border: 1px solid #383e4a;
                border-radius: 8px;
                box-shadow: 0 8px 26px rgba(0, 0, 0, 0.65);
                font-family: Tahoma, Arial, sans-serif;
                font-size: 12px;
                z-index: 99999;
                display: flex;
                flex-direction: column;
                overflow: hidden;
                box-sizing: border-box;
            }
            #${WIDGET_ID}.ppm-tg-fechado {
                display: none !important;
            }
            #${WIDGET_ID}.minimizado {
                height: 36px !important;
                min-height: 36px !important;
                width: 260px !important;
                min-width: 210px !important;
            }
            #${WIDGET_ID}.minimizado .ppm-tg-charbar,
            #${WIDGET_ID}.minimizado .ppm-tg-toolbar,
            #${WIDGET_ID}.minimizado .ppm-tg-body,
            #${WIDGET_ID}.minimizado .ppm-tg-footer,
            #${WIDGET_ID}.minimizado .ppm-tg-resize-handle {
                display: none !important;
            }
            .ppm-tg-header {
                background: linear-gradient(180deg, #282d37 0%, #20242c 100%);
                padding: 8px 10px;
                display: flex;
                align-items: center;
                justify-content: space-between;
                border-bottom: 1px solid #383e4a;
                user-select: none;
                gap: 6px;
                cursor: move;
            }
            .ppm-tg-title {
                font-weight: bold;
                color: #60a5fa;
                font-size: 12px;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
                pointer-events: none;
            }
            .ppm-tg-actions {
                display: flex;
                gap: 4px;
                flex-shrink: 0;
            }
            .ppm-tg-btn {
                background: #303642;
                color: #e6e8ec;
                border: 1px solid #464e5e;
                border-radius: 4px;
                padding: 3px 7px;
                cursor: pointer;
                font-size: 11px;
                line-height: 1.3;
            }
            .ppm-tg-btn:hover:not(:disabled) {
                background: #3e4656;
                border-color: #60a5fa;
            }
            .ppm-tg-btn:disabled {
                opacity: 0.45;
                cursor: not-allowed;
            }
            .ppm-tg-btn-back {
                background: #1d3b63;
                border-color: #3b6ea5;
                color: #dbeafe;
            }
            .ppm-tg-btn-back:hover {
                background: #264c7e;
            }
            .ppm-tg-btn-primary {
                background: #1d4ed8;
                border-color: #3b82f6;
                color: #ffffff;
                font-weight: bold;
            }
            .ppm-tg-btn-primary:hover:not(:disabled) {
                background: #2563eb;
            }
            .ppm-tg-btn-success {
                background: #166534;
                border-color: #22c55e;
                color: #dcfce7;
                font-weight: bold;
            }
            .ppm-tg-btn-success:hover:not(:disabled) {
                background: #15803d;
            }
            .ppm-tg-btn-danger {
                background: #7f1d1d;
                border-color: #ef4444;
                color: #fee2e2;
            }
            .ppm-tg-btn-danger:hover {
                background: #991b1b;
            }
            .ppm-tg-charbar {
                background: #14171c;
                border-bottom: 1px solid #2b303b;
                padding: 6px 8px;
                display: flex;
                flex-direction: column;
                gap: 5px;
            }
            .ppm-tg-charbar-top {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 6px;
            }
            .ppm-tg-charbar-sub {
                display: flex;
                align-items: center;
                gap: 5px;
            }
            .ppm-tg-char-nav {
                display: flex;
                align-items: center;
                gap: 5px;
            }
            .ppm-tg-active-char {
                font-size: 11px;
                color: #9ca3af;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
                max-width: 175px;
            }
            .ppm-tg-active-char strong {
                color: #34d399;
            }
            .ppm-tg-toolbar {
                padding: 6px 8px;
                background: #1d2127;
                border-bottom: 1px solid #2c313c;
                display: flex;
                gap: 6px;
            }
            .ppm-tg-search,
            .ppm-tg-input {
                width: 100%;
                background: #121418;
                border: 1px solid #363c48;
                border-radius: 4px;
                color: #e6e8ec;
                padding: 5px 8px;
                font-size: 11px;
                outline: none;
                box-sizing: border-box;
            }
            .ppm-tg-search:focus,
            .ppm-tg-input:focus {
                border-color: #60a5fa;
            }
            .ppm-tg-body {
                padding: 8px;
                overflow-y: auto;
                flex: 1;
                display: flex;
                flex-direction: column;
                gap: 7px;
                scrollbar-width: thin;
                scrollbar-color: #454d5e #181b20;
            }
            .ppm-tg-body::-webkit-scrollbar {
                width: 7px;
            }
            .ppm-tg-body::-webkit-scrollbar-track {
                background: #181b20;
            }
            .ppm-tg-body::-webkit-scrollbar-thumb {
                background: #3c4352;
                border-radius: 4px;
            }
            .ppm-tg-quest-btn {
                width: 100%;
                text-align: left;
                background: #222730;
                color: #e6e8ec;
                border: 1px solid #333946;
                border-radius: 6px;
                padding: 8px 10px;
                cursor: pointer;
                font-size: 12px;
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                transition: background 0.15s, border-color 0.15s;
            }
            .ppm-tg-quest-btn:hover {
                background: #2b323e;
                border-color: #60a5fa;
            }
            .ppm-tg-quest-btn.completed {
                border-color: #22c55e66;
                background: #1b2922;
            }
            .ppm-tg-quest-btn span.arrow {
                color: #8b949e;
                font-size: 11px;
                flex-shrink: 0;
            }
            .ppm-tg-quest-controls {
                background: #20252e;
                border: 1px solid #333a48;
                border-radius: 6px;
                padding: 8px;
                display: flex;
                flex-direction: column;
                gap: 7px;
            }
            .ppm-tg-quest-controls-row {
                display: flex;
                gap: 6px;
                flex-wrap: wrap;
            }
            .ppm-tg-quest-controls-row button {
                flex: 1;
                min-width: 130px;
                padding: 5px 8px;
            }
            .ppm-tg-helper-note {
                font-size: 10.5px;
                color: #9ca3af;
                line-height: 1.35;
            }
            .ppm-tg-post {
                background: #222730;
                border: 1px solid #313744;
                border-radius: 6px;
                padding: 9px 10px;
                line-height: 1.5;
                transition: border-color 0.2s, background 0.2s;
            }
            .ppm-tg-post.checked {
                background: #1b2421;
                border-color: #2e5947;
            }
            .ppm-tg-post.highlight-target {
                border-color: #60a5fa;
                box-shadow: 0 0 0 2px rgba(96, 165, 250, 0.35);
            }
            .ppm-tg-post-meta {
                display: flex;
                align-items: center;
                justify-content: space-between;
                font-size: 10px;
                color: #8b949e;
                margin-bottom: 6px;
                border-bottom: 1px solid #2d333f;
                padding-bottom: 4px;
                gap: 6px;
            }
            .ppm-tg-step-check-label {
                display: inline-flex;
                align-items: center;
                gap: 5px;
                cursor: pointer;
                color: #cbd5e1;
                user-select: none;
            }
            .ppm-tg-step-check-label input[type="checkbox"] {
                accent-color: #22c55e;
                cursor: pointer;
                margin: 0;
            }
            .ppm-tg-post-meta a {
                color: #60a5fa;
                text-decoration: none;
            }
            .ppm-tg-post-meta a:hover {
                text-decoration: underline;
            }
            .ppm-tg-post-text {
                word-break: break-word;
                white-space: pre-wrap;
            }
            .ppm-tg-post-text a {
                color: #7cc0ff;
                text-decoration: underline;
            }
            .ppm-tg-post-text blockquote,
            .ppm-tg-post-text .tgme_widget_message_blockquote {
                margin: 6px 0;
                padding: 5px 8px;
                border-left: 3px solid #60a5fa;
                background: rgba(96, 165, 250, 0.08);
                border-radius: 0 4px 4px 0;
                color: #d6e4ff;
            }
            .ppm-tg-post-img {
                display: block;
                max-width: 100%;
                border-radius: 4px;
                margin-top: 7px;
                border: 1px solid #3a4150;
                cursor: zoom-in;
            }
            .ppm-tg-ach-tabs {
                display: flex;
                gap: 6px;
                flex-shrink: 0;
            }
            .ppm-tg-ach-tab-btn {
                flex: 1;
                padding: 6px 10px;
                font-weight: bold;
                text-align: center;
            }
            .ppm-tg-ach-header-box {
                background: #20252e;
                border: 1px solid #333a48;
                border-radius: 6px;
                padding: 8px 10px;
                display: flex;
                flex-direction: column;
                gap: 6px;
                flex-shrink: 0;
            }
            .ppm-tg-ach-summary {
                display: flex;
                align-items: center;
                justify-content: space-between;
                font-size: 11.5px;
                font-weight: bold;
                color: #e5e7eb;
                gap: 6px;
            }
            .ppm-tg-ach-pct {
                color: #34d399;
                font-size: 11.5px;
                white-space: nowrap;
            }
            .ppm-tg-ach-balloon {
                position: relative;
                background: rgba(234, 179, 8, 0.12);
                border: 1px solid rgba(250, 204, 21, 0.45);
                border-radius: 8px;
                padding: 7px 10px;
                color: #facc15;
                font-size: 11px;
                line-height: 1.35;
                flex-shrink: 0;
            }
            .ppm-tg-ach-balloon::before {
                content: '';
                position: absolute;
                top: -6px;
                left: 16px;
                width: 9px;
                height: 9px;
                background: #2c2817;
                border-left: 1px solid rgba(250, 204, 21, 0.45);
                border-top: 1px solid rgba(250, 204, 21, 0.45);
                transform: rotate(45deg);
            }
            .ppm-tg-ach-item {
                display: flex;
                align-items: center;
                gap: 8px;
                background: #222730;
                border: 1px solid #313744;
                border-radius: 5px;
                padding: 6px 9px;
                cursor: pointer;
                user-select: none;
                line-height: 1.35;
                transition: background 0.15s, border-color 0.15s;
            }
            .ppm-tg-ach-item:hover {
                background: #29303c;
                border-color: #4b5563;
            }
            .ppm-tg-ach-item.done {
                background: #1b2622;
                border-color: #2d5a47;
                color: #d1fae5;
            }
            .ppm-tg-ach-item input[type="checkbox"] {
                accent-color: #22c55e;
                cursor: pointer;
                margin: 0;
                flex-shrink: 0;
            }
            .ppm-tg-card {
                background: #222730;
                border: 1px solid #313744;
                border-radius: 6px;
                padding: 9px;
                display: flex;
                flex-direction: column;
                gap: 7px;
            }
            .ppm-tg-form-row {
                display: flex;
                gap: 5px;
                align-items: center;
            }
            .ppm-tg-form-row .ppm-tg-input-name {
                flex: 1.35;
                min-width: 0;
                padding: 4px 7px;
            }
            .ppm-tg-form-row .ppm-tg-input-id {
                flex: 0.9;
                min-width: 0;
                padding: 4px 7px;
            }
            .ppm-tg-form-row button {
                flex-shrink: 0;
                padding: 4px 8px;
            }
            .ppm-tg-backup-row {
                display: flex;
                gap: 6px;
            }
            .ppm-tg-backup-row button {
                flex: 1;
                padding: 5px 8px;
            }
            .ppm-tg-backup-feedback {
                font-size: 11px;
                line-height: 1.35;
                display: none;
            }
            .ppm-tg-backup-feedback.ok {
                display: block;
                color: #4ade80;
            }
            .ppm-tg-backup-feedback.err {
                display: block;
                color: #f87171;
            }
            .ppm-tg-char-item {
                display: flex;
                align-items: center;
                justify-content: space-between;
                background: #1b1f27;
                border: 1px solid #313744;
                border-radius: 5px;
                padding: 6px 8px;
                gap: 6px;
            }
            .ppm-tg-char-item.active {
                border-color: #34d399;
                background: #172722;
            }
            .ppm-tg-char-info {
                display: flex;
                flex-direction: column;
                overflow: hidden;
            }
            .ppm-tg-char-info strong {
                color: #f3f4f6;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            .ppm-tg-char-info span {
                font-size: 10px;
                color: #9ca3af;
            }
            .ppm-tg-char-item-actions {
                display: flex;
                gap: 4px;
                flex-shrink: 0;
            }
            .ppm-tg-prog-subtitle {
                font-size: 11px;
                color: #cbd5e1;
                padding: 1px 2px 2px 2px;
            }
            .ppm-tg-prog-subtitle strong {
                color: #34d399;
            }
            .ppm-tg-prog-row {
                background: #222730;
                border: 1px solid #313744;
                border-radius: 6px;
                padding: 8px 9px;
                display: flex;
                flex-direction: column;
                gap: 6px;
            }
            .ppm-tg-prog-row.prog-card-ach {
                border-color: #785b18;
                background: linear-gradient(180deg, #24221b 0%, #1e2128 100%);
            }
            .ppm-tg-prog-row.prog-card-guides {
                border-color: #294869;
                background: linear-gradient(180deg, #1b242f 0%, #1d222b 100%);
            }
            .ppm-tg-prog-top {
                display: flex;
                justify-content: space-between;
                align-items: center;
                gap: 6px;
            }
            .ppm-tg-prog-badge {
                font-size: 10.5px;
                padding: 2px 8px;
                border-radius: 10px;
                font-weight: bold;
                white-space: nowrap;
            }
            .ppm-tg-prog-badge.pill-blue {
                background: #1e3a8a;
                color: #dbeafe;
                border: 1px solid #3b82f6;
            }
            .ppm-tg-prog-badge.done {
                background: #14532d;
                color: #86efac;
                border: 1px solid #22c55e;
            }
            .ppm-tg-prog-badge.doing {
                background: #1e3a8a;
                color: #93c5fd;
                border: 1px solid #3b82f6;
            }
            .ppm-tg-prog-badge.todo {
                background: #272c36;
                color: #9ca3af;
                border: 1px solid #3f4654;
            }
            .ppm-tg-prog-bar-bg {
                width: 100%;
                height: 6px;
                background: #121418;
                border-radius: 4px;
                overflow: hidden;
            }
            .ppm-tg-prog-bar-fill {
                height: 100%;
                background: #3b82f6;
                transition: width 0.25s;
            }
            .ppm-tg-prog-bar-fill.gold {
                background: #eab308;
            }
            .ppm-tg-prog-bar-fill.sky {
                background: #38bdf8;
            }
            .ppm-tg-prog-bar-fill.done {
                background: #22c55e;
            }
            .ppm-tg-status {
                text-align: center;
                color: #9ca3af;
                padding: 22px 12px;
                line-height: 1.5;
            }
            .ppm-tg-footer {
                background: #14171c;
                border-top: 1px solid #2b303b;
                padding: 5px 10px;
                font-size: 10px;
                font-weight: 600;
                color: #cbd5e1;
                text-align: center;
                letter-spacing: 0.3px;
                user-select: none;
                flex-shrink: 0;
            }
            .ppm-tg-resize-handle {
                position: absolute;
                right: 0;
                bottom: 0;
                width: 14px;
                height: 14px;
                cursor: nwse-resize;
                background: linear-gradient(135deg, transparent 50%, #586378 50%, #586378 65%, transparent 65%, transparent 80%, #586378 80%);
                opacity: 0.75;
                z-index: 2;
            }
            .ppm-tg-resize-handle:hover {
                opacity: 1;
            }
        `;
      document.head.appendChild(style);
    }
    function requisitarHtml(url) {
      return new Promise((resolve, reject) => {
        GM_xmlhttpRequest({
          method: "GET",
          url,
          onload: (res) => {
            if (res.status >= 200 && res.status < 300) {
              resolve(res.responseText);
            } else {
              reject(new Error(`HTTP ${res.status}`));
            }
          },
          onerror: () => reject(new Error("Falha de rede"))
        });
      });
    }
    function parsearPaginaTelegram(html, baseUrl) {
      const parser = new DOMParser();
      const doc = parser.parseFromString(html, "text/html");
      const wraps = Array.from(doc.querySelectorAll(".tgme_widget_message_wrap"));
      let menorIdNumerico = Infinity;
      const posts = [];
      for (const wrap of wraps) {
        const msg = wrap.querySelector(".tgme_widget_message");
        if (!msg) continue;
        const postAttr = msg.getAttribute("data-post") || "";
        const id = postAttr.split("/")[1] || "";
        const idNum = parseInt(id, 10);
        if (!isNaN(idNum) && idNum < menorIdNumerico) {
          menorIdNumerico = idNum;
        }
        if (msg.classList.contains("service_message")) continue;
        const textEl = msg.querySelector(".tgme_widget_message_text");
        const linkEl = msg.querySelector("a.tgme_widget_message_date");
        const photoWrap = msg.querySelector(".tgme_widget_message_photo_wrap");
        let imgUrl = "";
        if (photoWrap) {
          const bg = photoWrap.style.backgroundImage || "";
          const match = bg.match(/url\(['"]?(.*?)['"]?\)/);
          if (match && match[1]) imgUrl = match[1];
        }
        if (!textEl && !imgUrl) continue;
        let textoPuro = "";
        let htmlSeguro = "";
        if (textEl) {
          const clone = textEl.cloneNode(true);
          clone.querySelectorAll("br").forEach((br) => br.replaceWith("\n"));
          clone.querySelectorAll("a").forEach((a) => {
            a.setAttribute("target", "_blank");
            a.setAttribute("rel", "noopener noreferrer");
          });
          textoPuro = clone.textContent.trim();
          htmlSeguro = clone.innerHTML;
        }
        posts.push({
          id,
          textoPuro,
          htmlSeguro,
          imgUrl,
          url: linkEl ? linkEl.href : baseUrl
        });
      }
      let proximoBefore = "";
      const linksBefore = Array.from(doc.querySelectorAll('a[href*="before="], [data-before]'));
      for (const el of linksBefore) {
        const attrBefore = el.getAttribute("data-before");
        if (attrBefore && /^\d+$/.test(attrBefore)) {
          proximoBefore = attrBefore;
          break;
        }
        const href = el.getAttribute("href") || "";
        const match = href.match(/before=(\d+)/);
        if (match && match[1]) {
          proximoBefore = match[1];
          break;
        }
      }
      return {
        posts,
        proximoBefore,
        menorId: isFinite(menorIdNumerico) ? String(menorIdNumerico) : "",
        totalWraps: wraps.length
      };
    }
    async function buscarCanalCompleto(quest, onProgress) {
      const urlBase = `https://t.me/s/${quest.slug}`;
      const paginasEmOrdem = [];
      const idsVistos = /* @__PURE__ */ new Set();
      let beforeAtual = "";
      while (true) {
        const totalAtual = paginasEmOrdem.reduce((acc, p) => acc + p.length, 0);
        if (onProgress) onProgress(totalAtual);
        const url = beforeAtual ? `${urlBase}?before=${beforeAtual}` : urlBase;
        const html = await requisitarHtml(url);
        const { posts, proximoBefore, menorId, totalWraps } = parsearPaginaTelegram(html, urlBase);
        if (totalWraps === 0) break;
        const novosPagina = [];
        for (const post of posts) {
          if (!post.id || !idsVistos.has(post.id)) {
            if (post.id) idsVistos.add(post.id);
            novosPagina.push(post);
          }
        }
        if (novosPagina.length > 0) {
          paginasEmOrdem.unshift(novosPagina);
        }
        const proximoCursor = proximoBefore || menorId;
        if (!proximoCursor || proximoCursor === beforeAtual || Number(proximoCursor) <= 1 || novosPagina.length === 0) {
          break;
        }
        beforeAtual = proximoCursor;
      }
      const resultado = paginasEmOrdem.flat();
      resultado.forEach((p, idx) => {
        p.stepKey = p.id ? `id_${p.id}` : `idx_${idx}`;
      });
      return resultado;
    }
    function atualizarBarraChar() {
      const charBar = document.querySelector(`#${WIDGET_ID} .ppm-tg-charbar`);
      if (!charBar) return;
      const activeChar = getActiveChar();
      const temChars = appData.chars.length > 0;
      charBar.innerHTML = `
            <div class="ppm-tg-charbar-top">
                <div class="ppm-tg-char-nav">
                    <button type="button" class="ppm-tg-btn" data-action="open-chars">👤 Personagens</button>
                    ${temChars ? `<button type="button" class="ppm-tg-btn" data-action="open-progress">📊 Progresso</button>` : ""}
                </div>
                <div class="ppm-tg-active-char" title="${activeChar ? `${escapeHtml(activeChar.nome)} (ID: ${escapeHtml(activeChar.id)})` : "Nenhum personagem selecionado"}">
                    ${activeChar ? `Char: <strong>${escapeHtml(activeChar.nome)}</strong>` : "Nenhum char selecionado"}
                </div>
            </div>
            <div class="ppm-tg-charbar-sub">
                <button type="button" class="ppm-tg-btn" data-action="open-achievements">🏆 Conquistas</button>
            </div>
        `;
      charBar.querySelector('[data-action="open-chars"]').addEventListener("click", () => {
        termoBusca = "";
        scrollSalvoAtual = 0;
        const input = document.querySelector(`#${WIDGET_ID} .ppm-tg-search`);
        if (input) input.value = "";
        renderizarTelaPersonagens();
      });
      const btnProg = charBar.querySelector('[data-action="open-progress"]');
      if (btnProg) {
        btnProg.addEventListener("click", () => {
          termoBusca = "";
          scrollSalvoAtual = 0;
          const input = document.querySelector(`#${WIDGET_ID} .ppm-tg-search`);
          if (input) input.value = "";
          renderizarTelaProgresso();
        });
      }
      charBar.querySelector('[data-action="open-achievements"]').addEventListener("click", () => {
        termoBusca = "";
        scrollSalvoAtual = 0;
        abaConquistas = "";
        const input = document.querySelector(`#${WIDGET_ID} .ppm-tg-search`);
        if (input) input.value = "";
        renderizarTelaConquistas(0);
      });
    }
    function atualizarCabecalho(titulo, mostrarVoltar, mostrarRefresh, mostrarToolbar, placeholderBusca = "", textoBotaoVoltar = "← Quests") {
      const titleEl = document.querySelector(`#${WIDGET_ID} .ppm-tg-title`);
      const backBtn = document.querySelector(`#${WIDGET_ID} [data-action="back"]`);
      const refreshBtn = document.querySelector(`#${WIDGET_ID} [data-action="refresh"]`);
      const toolbar = document.querySelector(`#${WIDGET_ID} .ppm-tg-toolbar`);
      const searchInput = document.querySelector(`#${WIDGET_ID} .ppm-tg-search`);
      if (titleEl) titleEl.textContent = titulo;
      if (backBtn) {
        backBtn.textContent = textoBotaoVoltar;
        backBtn.style.display = mostrarVoltar ? "inline-block" : "none";
      }
      if (refreshBtn) refreshBtn.style.display = mostrarRefresh ? "inline-block" : "none";
      if (toolbar) toolbar.style.display = mostrarToolbar ? "flex" : "none";
      if (searchInput) {
        searchInput.value = termoBusca;
        if (placeholderBusca) searchInput.placeholder = placeholderBusca;
      }
    }
    function aplicarScrollERegistrar(body, scrollAlvo) {
      if (!body) return;
      if (typeof scrollAlvo === "number") {
        body.scrollTop = scrollAlvo;
        scrollSalvoAtual = scrollAlvo;
      }
      salvarEstadoCompleto();
    }
    function renderizarListaQuests(scrollAlvo = 0) {
      telaAtual = "lista";
      questAtual = null;
      atualizarBarraChar();
      atualizarCabecalho("🔍 Quests & Conquistas", false, false, true, "Filtrar quest pelo nome...");
      const body = document.querySelector(`#${WIDGET_ID} .ppm-tg-body`);
      const activeChar = getActiveChar();
      const filtro = termoBusca.toLowerCase().trim();
      const filtradas = filtro ? QUESTS.filter((q) => q.nome.toLowerCase().includes(filtro)) : QUESTS;
      body.innerHTML = "";
      if (!filtradas.length) {
        body.innerHTML = `<div class="ppm-tg-status">Nenhuma quest encontrada para "<b>${escapeHtml(termoBusca)}</b>".</div>`;
        aplicarScrollERegistrar(body, scrollAlvo);
        return;
      }
      filtradas.forEach((quest) => {
        const prog = activeChar ? getQuestProgress(activeChar.id, quest.slug) : null;
        const concluida = Boolean(prog && prog.completed);
        const marcados = prog ? prog.checkedIds.length : 0;
        const total = prog ? prog.totalKnown : 0;
        let statusBadge = "Abrir →";
        if (activeChar) {
          if (concluida) {
            statusBadge = "✅ Realizada →";
          } else if (marcados > 0) {
            statusBadge = total > 0 ? `⏳ ${marcados}/${total} →` : `⏳ ${marcados} →`;
          }
        }
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `ppm-tg-quest-btn${concluida ? " completed" : ""}`;
        btn.innerHTML = `
                <span>${escapeHtml(quest.nome)}</span>
                <span class="arrow">${statusBadge}</span>
            `;
        btn.addEventListener("click", () => {
          termoBusca = "";
          scrollSalvoAtual = 0;
          const input = document.querySelector(`#${WIDGET_ID} .ppm-tg-search`);
          if (input) input.value = "";
          abrirQuest(quest, false, 0);
        });
        body.appendChild(btn);
      });
      aplicarScrollERegistrar(body, scrollAlvo);
    }
    function renderizarTelaPersonagens(scrollAlvo = 0) {
      telaAtual = "personagens";
      questAtual = null;
      atualizarBarraChar();
      atualizarCabecalho("👤 Personagens", true, false, false, "", "← Voltar");
      const body = document.querySelector(`#${WIDGET_ID} .ppm-tg-body`);
      const activeChar = getActiveChar();
      body.innerHTML = `
            <div class="ppm-tg-card">
                <div style="font-weight:bold;color:#93c5fd;">Cadastrar novo personagem</div>
                <div class="ppm-tg-form-row">
                    <input type="text" class="ppm-tg-input ppm-tg-input-name" id="ppm-tg-char-name" placeholder="Nome" />
                    <input type="text" class="ppm-tg-input ppm-tg-input-id" id="ppm-tg-char-id" placeholder="ID" />
                    <button type="button" class="ppm-tg-btn ppm-tg-btn-primary" id="ppm-tg-add-char">Adicionar</button>
                </div>
                <div class="ppm-tg-helper-note">
                    Selecione um personagem abaixo para marcar etapas, quests e conquistas individualmente.
                </div>
            </div>
            <div class="ppm-tg-card">
                <div style="font-weight:bold;color:#fbbf24;">Backup e Restauração (JSON)</div>
                <div class="ppm-tg-backup-row">
                    <button type="button" class="ppm-tg-btn" id="ppm-tg-export-json">⬇️ Exportar JSON</button>
                    <button type="button" class="ppm-tg-btn" id="ppm-tg-import-json">⬆️ Importar JSON</button>
                    <input type="file" id="ppm-tg-import-file" accept=".json,application/json" style="display:none;" />
                </div>
                <div class="ppm-tg-helper-note">
                    Salve ou restaure personagens, etapas marcadas, quests e conquistas em qualquer computador.
                </div>
                <div class="ppm-tg-backup-feedback" id="ppm-tg-backup-feedback"></div>
            </div>
            <div id="ppm-tg-char-list" style="display:flex;flex-direction:column;gap:6px;"></div>
        `;
      const nameInput = body.querySelector("#ppm-tg-char-name");
      const idInput = body.querySelector("#ppm-tg-char-id");
      const addBtn = body.querySelector("#ppm-tg-add-char");
      const exportBtn = body.querySelector("#ppm-tg-export-json");
      const importBtn = body.querySelector("#ppm-tg-import-json");
      const importFile = body.querySelector("#ppm-tg-import-file");
      const feedbackEl = body.querySelector("#ppm-tg-backup-feedback");
      const listEl = body.querySelector("#ppm-tg-char-list");
      function mostrarFeedbackBackup(msg, sucesso) {
        feedbackEl.textContent = msg;
        feedbackEl.className = `ppm-tg-backup-feedback ${sucesso ? "ok" : "err"}`;
      }
      exportBtn.addEventListener("click", () => {
        exportarBackupJson();
        mostrarFeedbackBackup("✅ Backup JSON exportado com sucesso!", true);
      });
      importBtn.addEventListener("click", () => {
        importFile.value = "";
        importFile.click();
      });
      importFile.addEventListener("change", () => {
        const arquivo = importFile.files && importFile.files[0];
        if (!arquivo) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const totalChars = validarEImportarBackup(String(reader.result || ""));
            renderizarTelaPersonagens(0);
            const novoFeedback = document.querySelector(`#${WIDGET_ID} #ppm-tg-backup-feedback`);
            if (novoFeedback) {
              novoFeedback.textContent = `✅ Backup importado (${totalChars} personagem(ns) carregado(s))!`;
              novoFeedback.className = "ppm-tg-backup-feedback ok";
            }
          } catch (err) {
            mostrarFeedbackBackup(`❌ Falha ao importar: ${err.message}`, false);
          }
        };
        reader.onerror = () => {
          mostrarFeedbackBackup("❌ Não foi possível ler o arquivo selecionado.", false);
        };
        reader.readAsText(arquivo);
      });
      function adicionarPersonagem() {
        const nome = nameInput.value.trim();
        const id = idInput.value.trim();
        if (!nome || !id) return;
        const existente = appData.chars.find((c) => c.id === id);
        if (existente) {
          existente.nome = nome;
        } else {
          appData.chars.push({ id, nome });
        }
        appData.activeCharId = id;
        salvarDadosApp();
        renderizarTelaPersonagens(0);
      }
      addBtn.addEventListener("click", adicionarPersonagem);
      idInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") adicionarPersonagem();
      });
      if (!appData.chars.length) {
        listEl.innerHTML = '<div class="ppm-tg-status">Nenhum personagem cadastrado ainda.</div>';
        aplicarScrollERegistrar(body, scrollAlvo);
        return;
      }
      appData.chars.forEach((char) => {
        const isAtivo = activeChar && activeChar.id === char.id;
        const concluidasCount = QUESTS.filter((q) => getQuestProgress(char.id, q.slug).completed).length;
        const conqCount = getCharAchievements(char.id).length;
        const item = document.createElement("div");
        item.className = `ppm-tg-char-item${isAtivo ? " active" : ""}`;
        item.innerHTML = `
                <div class="ppm-tg-char-info">
                    <strong>${escapeHtml(char.nome)}</strong>
                    <span>ID: ${escapeHtml(char.id)} • Quests: ${concluidasCount}/${QUESTS.length} • Conquistas: ${conqCount}/${TODAS_CONQUISTAS_UNICAS.size}</span>
                </div>
                <div class="ppm-tg-char-item-actions">
                    <button type="button" class="ppm-tg-btn ${isAtivo ? "ppm-tg-btn-success" : "ppm-tg-btn-primary"}" data-select-id="${escapeHtml(char.id)}">
                        ${isAtivo ? "✓ Ativo" : "Usar"}
                    </button>
                    <button type="button" class="ppm-tg-btn ppm-tg-btn-danger" data-del-id="${escapeHtml(char.id)}" title="Remover personagem">🗑</button>
                </div>
            `;
        item.querySelector("[data-select-id]").addEventListener("click", () => {
          appData.activeCharId = char.id;
          salvarDadosApp();
          renderizarTelaPersonagens(body.scrollTop);
        });
        item.querySelector("[data-del-id]").addEventListener("click", () => {
          appData.chars = appData.chars.filter((c) => c.id !== char.id);
          delete appData.progress[char.id];
          if (appData.achievements) delete appData.achievements[char.id];
          if (appData.activeCharId === char.id) {
            appData.activeCharId = appData.chars.length ? appData.chars[0].id : "";
          }
          salvarDadosApp();
          renderizarTelaPersonagens(0);
        });
        listEl.appendChild(item);
      });
      aplicarScrollERegistrar(body, scrollAlvo);
    }
    function renderizarTelaProgresso(scrollAlvo = 0) {
      telaAtual = "progresso";
      questAtual = null;
      atualizarBarraChar();
      atualizarCabecalho("📊 Progresso das Quests", true, false, false, "", "← Voltar");
      const body = document.querySelector(`#${WIDGET_ID} .ppm-tg-body`);
      const activeChar = getActiveChar();
      if (!activeChar) {
        body.innerHTML = '<div class="ppm-tg-status">Selecione ou cadastre um personagem para visualizar o progresso.</div>';
        aplicarScrollERegistrar(body, scrollAlvo);
        return;
      }
      const totalQuests = QUESTS.length;
      const concluidas = QUESTS.filter((q) => getQuestProgress(activeChar.id, q.slug).completed).length;
      const pctGeral = totalQuests > 0 ? Math.round(concluidas / totalQuests * 100) : 0;
      const conqDesbloqueadas = getCharAchievements(activeChar.id).length;
      const totalConquistas = TODAS_CONQUISTAS_UNICAS.size;
      const pctConq = totalConquistas > 0 ? Math.round(conqDesbloqueadas / totalConquistas * 100) : 0;
      body.innerHTML = `
            <div class="ppm-tg-prog-subtitle">
                Exibindo progresso individual de <strong>${escapeHtml(activeChar.nome)}</strong> (ID: ${escapeHtml(activeChar.id)})
            </div>
            <div class="ppm-tg-prog-row prog-card-ach">
                <div class="ppm-tg-prog-top">
                    <strong style="color:#facc15;font-size:12px;">🏆 Conquistas Gerais</strong>
                    <span class="ppm-tg-prog-badge pill-blue">${conqDesbloqueadas}/${totalConquistas} (${pctConq}%)</span>
                </div>
                <div class="ppm-tg-prog-bar-bg">
                    <div class="ppm-tg-prog-bar-fill gold" style="width:${pctConq}%;"></div>
                </div>
                <div style="display:flex;justify-content:flex-end;">
                    <button type="button" class="ppm-tg-btn" id="ppm-tg-prog-open-ach">Abrir conquistas →</button>
                </div>
            </div>
            <div class="ppm-tg-prog-row prog-card-guides">
                <div class="ppm-tg-prog-top">
                    <strong style="color:#7dd3fc;font-size:12px;">📜 Conquistas dos Guias</strong>
                    <span class="ppm-tg-prog-badge pill-blue">${concluidas}/${totalQuests} (${pctGeral}%)</span>
                </div>
                <div class="ppm-tg-prog-bar-bg">
                    <div class="ppm-tg-prog-bar-fill sky" style="width:${pctGeral}%;"></div>
                </div>
                <div style="display:flex;justify-content:flex-end;">
                    <button type="button" class="ppm-tg-btn" id="ppm-tg-prog-open-guides">Ver lista de guias →</button>
                </div>
            </div>
        `;
      body.querySelector("#ppm-tg-prog-open-ach").addEventListener("click", () => {
        termoBusca = "";
        scrollSalvoAtual = 0;
        abaConquistas = "";
        renderizarTelaConquistas(0);
      });
      body.querySelector("#ppm-tg-prog-open-guides").addEventListener("click", () => {
        termoBusca = "";
        scrollSalvoAtual = 0;
        renderizarListaQuests(0);
      });
      QUESTS.forEach((quest) => {
        const prog = getQuestProgress(activeChar.id, quest.slug);
        const marcados = prog.checkedIds.length;
        const total = prog.totalKnown;
        let pct = 0;
        let badgeClass = "todo";
        let badgeText = "Não iniciada";
        if (prog.completed) {
          pct = 100;
          badgeClass = "done";
          badgeText = "✅ Realizada";
        } else if (marcados > 0) {
          pct = total > 0 ? Math.min(99, Math.round(marcados / total * 100)) : 50;
          badgeClass = "doing";
          badgeText = total > 0 ? `Em andamento (${marcados}/${total})` : `Em andamento (${marcados})`;
        }
        const row = document.createElement("div");
        row.className = "ppm-tg-prog-row";
        row.innerHTML = `
                <div class="ppm-tg-prog-top">
                    <strong style="color:#e6e8ec;">${escapeHtml(quest.nome)}</strong>
                    <span class="ppm-tg-prog-badge ${badgeClass}">${badgeText}</span>
                </div>
                <div class="ppm-tg-prog-bar-bg">
                    <div class="ppm-tg-prog-bar-fill ${prog.completed ? "done" : ""}" style="width:${pct}%;"></div>
                </div>
                <div style="display:flex;justify-content:flex-end;">
                    <button type="button" class="ppm-tg-btn">Abrir guia →</button>
                </div>
            `;
        row.querySelector("button").addEventListener("click", () => {
          termoBusca = "";
          scrollSalvoAtual = 0;
          abrirQuest(quest, false, 0);
        });
        body.appendChild(row);
      });
      aplicarScrollERegistrar(body, scrollAlvo);
    }
    function renderizarTelaConquistas(scrollAlvo = 0) {
      telaAtual = "conquistas";
      questAtual = null;
      atualizarBarraChar();
      atualizarCabecalho("🏆 Conquistas", true, false, true, "Filtrar conquista pelo nome...", "← Voltar");
      const body = document.querySelector(`#${WIDGET_ID} .ppm-tg-body`);
      const activeChar = getActiveChar();
      if (!activeChar) {
        body.innerHTML = `
                <div class="ppm-tg-status">
                    Nenhum personagem selecionado.<br>
                    Cadastre ou selecione um personagem em <b>👤 Personagens</b> para marcar conquistas.
                </div>
            `;
        aplicarScrollERegistrar(body, scrollAlvo);
        return;
      }
      if (abaConquistas !== "popmundo" && abaConquistas !== "todas") {
        abaConquistas = "popmundo";
      }
      const desbloqueadasSet = new Set(getCharAchievements(activeChar.id));
      const listaBase = abaConquistas === "popmundo" ? CONQUISTAS_POPMUNDO : CONQUISTAS_TODAS;
      const totalCategoria = listaBase.length;
      const totalDesbloqueadas = listaBase.filter((nome) => desbloqueadasSet.has(nome)).length;
      const pct = totalCategoria > 0 ? Math.round(totalDesbloqueadas / totalCategoria * 100) : 0;
      const textoAlerta = abaConquistas === "popmundo" ? "Considerada apenas as conquistas que aparecem em Conquistas mais comuns nas Paradas." : "Considerada apenas as conquistas que aparecem em Conquistas mais comuns nas Paradas. Algumas conquistas pertencem ao The Great Heist.";
      body.innerHTML = `
            <div class="ppm-tg-ach-tabs">
                <button type="button" class="ppm-tg-btn ppm-tg-ach-tab-btn ${abaConquistas === "popmundo" ? "ppm-tg-btn-primary" : ""}" id="ppm-tg-tab-popmundo">Popmundo</button>
                <button type="button" class="ppm-tg-btn ppm-tg-ach-tab-btn ${abaConquistas === "todas" ? "ppm-tg-btn-primary" : ""}" id="ppm-tg-tab-todas">Todas</button>
            </div>
            <div class="ppm-tg-ach-header-box">
                <div class="ppm-tg-ach-summary">
                    <span id="ppm-tg-ach-counter">${totalDesbloqueadas} conquistas de ${totalCategoria}</span>
                    <span class="ppm-tg-ach-pct" id="ppm-tg-ach-pct">${pct}%</span>
                </div>
                <div class="ppm-tg-prog-bar-bg">
                    <div class="ppm-tg-prog-bar-fill" id="ppm-tg-ach-bar" style="width:${pct}%;"></div>
                </div>
            </div>
            <div class="ppm-tg-ach-balloon">${escapeHtml(textoAlerta)}</div>
            <div id="ppm-tg-ach-list" style="display:flex;flex-direction:column;gap:5px;"></div>
        `;
      body.querySelector("#ppm-tg-tab-popmundo").addEventListener("click", () => {
        abaConquistas = "popmundo";
        renderizarTelaConquistas(0);
      });
      body.querySelector("#ppm-tg-tab-todas").addEventListener("click", () => {
        abaConquistas = "todas";
        renderizarTelaConquistas(0);
      });
      const listEl = body.querySelector("#ppm-tg-ach-list");
      const counterEl = body.querySelector("#ppm-tg-ach-counter");
      const pctEl = body.querySelector("#ppm-tg-ach-pct");
      const barEl = body.querySelector("#ppm-tg-ach-bar");
      const filtro = termoBusca.toLowerCase().trim();
      const filtradas = filtro ? listaBase.filter((nome) => nome.toLowerCase().includes(filtro)) : listaBase;
      if (!filtradas.length) {
        listEl.innerHTML = `<div class="ppm-tg-status">Nenhuma conquista encontrada para "<b>${escapeHtml(termoBusca)}</b>".</div>`;
        aplicarScrollERegistrar(body, scrollAlvo);
        return;
      }
      filtradas.forEach((nomeConquista) => {
        const marcada = desbloqueadasSet.has(nomeConquista);
        const item = document.createElement("label");
        item.className = `ppm-tg-ach-item${marcada ? " done" : ""}`;
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.checked = marcada;
        const textoSpan = document.createElement("span");
        textoSpan.textContent = nomeConquista;
        checkbox.addEventListener("change", () => {
          const listaAtual = getCharAchievements(activeChar.id);
          const idx = listaAtual.indexOf(nomeConquista);
          if (checkbox.checked) {
            if (idx === -1) listaAtual.push(nomeConquista);
            item.classList.add("done");
          } else {
            if (idx !== -1) listaAtual.splice(idx, 1);
            item.classList.remove("done");
          }
          salvarDadosApp();
          const atualSet = new Set(listaAtual);
          const qtdAtual = listaBase.filter((n) => atualSet.has(n)).length;
          const novoPct = totalCategoria > 0 ? Math.round(qtdAtual / totalCategoria * 100) : 0;
          if (counterEl) counterEl.textContent = `${qtdAtual} conquistas de ${totalCategoria}`;
          if (pctEl) pctEl.textContent = `${novoPct}%`;
          if (barEl) barEl.style.width = `${novoPct}%`;
        });
        item.appendChild(checkbox);
        item.appendChild(textoSpan);
        listEl.appendChild(item);
      });
      aplicarScrollERegistrar(body, scrollAlvo);
    }
    function renderizarPosts(posts, scrollAlvo = 0) {
      const body = document.querySelector(`#${WIDGET_ID} .ppm-tg-body`);
      const activeChar = getActiveChar();
      const prog = activeChar && questAtual ? getQuestProgress(activeChar.id, questAtual.slug) : null;
      if (prog && posts.length > 0 && prog.totalKnown !== posts.length) {
        prog.totalKnown = posts.length;
        salvarDadosApp();
      }
      const filtro = termoBusca.toLowerCase().trim();
      const filtrados = filtro ? posts.filter((p) => p.textoPuro.toLowerCase().includes(filtro)) : posts;
      body.innerHTML = "";
      if (questAtual) {
        const ctrlBox = document.createElement("div");
        ctrlBox.className = "ppm-tg-quest-controls";
        if (!activeChar) {
          ctrlBox.innerHTML = `
                    <div class="ppm-tg-helper-note">
                        💡 Cadastre ou selecione um personagem em <b>👤 Personagens</b> para marcar etapas e salvar seu progresso nesta quest.
                    </div>
                `;
        } else {
          const isConcluida = Boolean(prog && prog.completed);
          const totalMarcados = prog ? prog.checkedIds.length : 0;
          ctrlBox.innerHTML = `
                    <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;">
                        <span>Personagem: <strong style="color:#34d399;">${escapeHtml(activeChar.nome)}</strong></span>
                        <span style="color:#9ca3af;">Etapas: <b>${totalMarcados}/${posts.length}</b></span>
                    </div>
                    <div class="ppm-tg-quest-controls-row">
                        <button type="button" class="ppm-tg-btn ${isConcluida ? "ppm-tg-btn-success" : "ppm-tg-btn-primary"}" id="ppm-tg-toggle-complete">
                            ${isConcluida ? "✅ Quest Realizada (Desmarcar)" : "🏁 Marcar Quest Realizada"}
                        </button>
                        <button type="button" class="ppm-tg-btn" id="ppm-tg-jump-last">
                            🎯 Ir para última marcada
                        </button>
                    </div>
                `;
          ctrlBox.querySelector("#ppm-tg-toggle-complete").addEventListener("click", () => {
            prog.completed = !prog.completed;
            salvarDadosApp();
            renderizarPosts(posts, body.scrollTop);
          });
          ctrlBox.querySelector("#ppm-tg-jump-last").addEventListener("click", () => {
            if (!prog.checkedIds.length) return;
            const ultimoKey = prog.checkedIds[prog.checkedIds.length - 1];
            const alvo = body.querySelector(`[data-step-key="${CSS.escape(ultimoKey)}"]`);
            if (alvo) {
              alvo.scrollIntoView({ behavior: "smooth", block: "center" });
              alvo.classList.add("highlight-target");
              setTimeout(() => alvo.classList.remove("highlight-target"), 1800);
              setTimeout(() => salvarEstadoCompleto(), 450);
            }
          });
        }
        body.appendChild(ctrlBox);
      }
      if (!filtrados.length) {
        const vazio = document.createElement("div");
        vazio.className = "ppm-tg-status";
        vazio.innerHTML = termoBusca ? `Nenhum passo encontrado com "<b>${escapeHtml(termoBusca)}</b>".` : "Nenhuma postagem encontrada neste canal.";
        body.appendChild(vazio);
        aplicarScrollERegistrar(body, scrollAlvo);
        return;
      }
      filtrados.forEach((post) => {
        const card = document.createElement("div");
        const estaMarcada = Boolean(prog && prog.checkedIds.includes(post.stepKey));
        card.className = `ppm-tg-post${estaMarcada ? " checked" : ""}`;
        card.setAttribute("data-step-key", post.stepKey);
        const meta = document.createElement("div");
        meta.className = "ppm-tg-post-meta";
        if (activeChar && prog) {
          const labelCheck = document.createElement("label");
          labelCheck.className = "ppm-tg-step-check-label";
          const checkbox = document.createElement("input");
          checkbox.type = "checkbox";
          checkbox.checked = estaMarcada;
          checkbox.addEventListener("change", () => {
            const idx = prog.checkedIds.indexOf(post.stepKey);
            if (checkbox.checked) {
              if (idx === -1) prog.checkedIds.push(post.stepKey);
            } else if (idx !== -1) {
              prog.checkedIds.splice(idx, 1);
            }
            salvarDadosApp();
            renderizarPosts(posts, body.scrollTop);
          });
          const spanLabel = document.createElement("span");
          spanLabel.textContent = post.id ? `Etapa #${post.id}` : "Etapa";
          labelCheck.appendChild(checkbox);
          labelCheck.appendChild(spanLabel);
          meta.appendChild(labelCheck);
        } else {
          const spanId = document.createElement("span");
          spanId.textContent = post.id ? `#${post.id}` : "Postagem";
          meta.appendChild(spanId);
        }
        const linkExt = document.createElement("a");
        linkExt.href = post.url;
        linkExt.target = "_blank";
        linkExt.rel = "noopener noreferrer";
        linkExt.textContent = "Abrir no Telegram ↗";
        meta.appendChild(linkExt);
        card.appendChild(meta);
        if (post.htmlSeguro) {
          const textDiv = document.createElement("div");
          textDiv.className = "ppm-tg-post-text";
          textDiv.innerHTML = post.htmlSeguro;
          card.appendChild(textDiv);
        }
        if (post.imgUrl) {
          const img = document.createElement("img");
          img.className = "ppm-tg-post-img";
          img.src = post.imgUrl;
          img.loading = "lazy";
          img.title = "Clique para abrir imagem em tamanho original";
          img.addEventListener("click", () => window.open(post.imgUrl, "_blank"));
          card.appendChild(img);
        }
        body.appendChild(card);
      });
      aplicarScrollERegistrar(body, scrollAlvo);
    }
    async function abrirQuest(quest, forcarAtualizacao = false, scrollAlvo = 0) {
      if (carregando) return;
      telaAtual = "quest";
      questAtual = quest;
      atualizarBarraChar();
      atualizarCabecalho(`📖 ${quest.nome}`, true, true, true, "Buscar palavra nesta quest...");
      const body = document.querySelector(`#${WIDGET_ID} .ppm-tg-body`);
      if (!forcarAtualizacao && postsCache[quest.slug]) {
        renderizarPosts(postsCache[quest.slug], scrollAlvo);
        return;
      }
      carregando = true;
      const refreshBtn = document.querySelector(`#${WIDGET_ID} [data-action="refresh"]`);
      if (refreshBtn) refreshBtn.disabled = true;
      body.innerHTML = `<div class="ppm-tg-status">Carregando guia <b>${escapeHtml(quest.nome)}</b>...</div>`;
      salvarEstadoCompleto();
      try {
        const posts = await buscarCanalCompleto(quest, (qtd) => {
          if (qtd > 0) {
            body.innerHTML = `<div class="ppm-tg-status">Carregando guia <b>${escapeHtml(quest.nome)}</b>...<br>(${qtd} mensagens carregadas)</div>`;
          }
        });
        postsCache[quest.slug] = posts;
        renderizarPosts(posts, scrollAlvo);
      } catch (erro) {
        body.innerHTML = `
                <div class="ppm-tg-status">
                    Não foi possível carregar o guia (<b>${escapeHtml(erro.message)}</b>).<br><br>
                    <a href="https://t.me/s/${quest.slug}" target="_blank" rel="noopener noreferrer" style="color:#60a5fa;">
                        Abrir @${quest.slug} no navegador ↗
                    </a>
                </div>
            `;
        salvarEstadoCompleto();
      } finally {
        carregando = false;
        if (refreshBtn) refreshBtn.disabled = false;
      }
    }
    function habilitarArrastar(panel, header) {
      let arrastando = false;
      let offsetX = 0;
      let offsetY = 0;
      header.addEventListener("mousedown", (e) => {
        if (e.target.closest("button")) return;
        arrastando = true;
        const rect = panel.getBoundingClientRect();
        offsetX = e.clientX - rect.left;
        offsetY = e.clientY - rect.top;
        document.body.style.userSelect = "none";
      });
      window.addEventListener("mousemove", (e) => {
        if (!arrastando) return;
        const maxLeft = Math.max(0, window.innerWidth - panel.offsetWidth);
        const maxTop = Math.max(0, window.innerHeight - panel.offsetHeight);
        const novoLeft = Math.min(maxLeft, Math.max(0, e.clientX - offsetX));
        const novoTop = Math.min(maxTop, Math.max(0, e.clientY - offsetY));
        panel.style.left = `${novoLeft}px`;
        panel.style.top = `${novoTop}px`;
      });
      window.addEventListener("mouseup", () => {
        if (!arrastando) return;
        arrastando = false;
        document.body.style.userSelect = "";
        salvarEstadoCompleto(panel);
      });
    }
    function habilitarRedimensionar(panel, handle) {
      let redimensionando = false;
      let startX = 0;
      let startY = 0;
      let startWidth = 0;
      let startHeight = 0;
      handle.addEventListener("mousedown", (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (minimizado) return;
        redimensionando = true;
        const rect = panel.getBoundingClientRect();
        startX = e.clientX;
        startY = e.clientY;
        startWidth = rect.width;
        startHeight = rect.height;
        document.body.style.userSelect = "none";
      });
      window.addEventListener("mousemove", (e) => {
        if (!redimensionando) return;
        const rect = panel.getBoundingClientRect();
        const maxWidth = window.innerWidth - rect.left - 8;
        const maxHeight = window.innerHeight - rect.top - 8;
        const novaLargura = Math.min(maxWidth, Math.max(290, startWidth + (e.clientX - startX)));
        const novaAltura = Math.min(maxHeight, Math.max(250, startHeight + (e.clientY - startY)));
        panel.style.width = `${novaLargura}px`;
        panel.style.height = `${novaAltura}px`;
      });
      window.addEventListener("mouseup", () => {
        if (!redimensionando) return;
        redimensionando = false;
        document.body.style.userSelect = "";
        salvarEstadoCompleto(panel);
      });
    }
    function restaurarTelaSalva(estadoSalvo) {
      termoBusca = estadoSalvo.termoBusca || "";
      scrollSalvoAtual = estadoSalvo.scrollTop || 0;
      abaConquistas = estadoSalvo.abaConquistas || "";
      const input = document.querySelector(`#${WIDGET_ID} .ppm-tg-search`);
      if (input) input.value = termoBusca;
      if (estadoSalvo.telaAtual === "personagens") {
        renderizarTelaPersonagens(scrollSalvoAtual);
        return;
      }
      if (estadoSalvo.telaAtual === "progresso" && getActiveChar()) {
        renderizarTelaProgresso(scrollSalvoAtual);
        return;
      }
      if (estadoSalvo.telaAtual === "conquistas") {
        renderizarTelaConquistas(scrollSalvoAtual);
        return;
      }
      if (estadoSalvo.telaAtual === "quest" && estadoSalvo.questSlug) {
        const q = QUESTS.find((item) => item.slug === estadoSalvo.questSlug);
        if (q) {
          abrirQuest(q, false, scrollSalvoAtual);
          return;
        }
      }
      renderizarListaQuests(scrollSalvoAtual);
    }
    function aplicarVisibilidadeJanela() {
      const panel = document.getElementById(WIDGET_ID);
      if (!panel) return;
      panel.classList.toggle("ppm-tg-fechado", fechado);
      panel.style.display = fechado ? "none" : "flex";
    }
    function abrirJanela() {
      if (!document.getElementById(WIDGET_ID)) {
        criarPainel();
      }
      const panel = document.getElementById(WIDGET_ID);
      if (!panel) return;
      fechado = false;
      minimizado = false;
      panel.classList.remove("minimizado");
      const minBtn = panel.querySelector('[data-action="minimize"]');
      if (minBtn) minBtn.textContent = "_";
      aplicarVisibilidadeJanela();
      if (!telaInicializada) {
        telaInicializada = true;
        restaurarTelaSalva(carregarEstadoJanela());
      }
      salvarEstadoCompleto(panel);
    }
    function fecharJanela() {
      const panel = document.getElementById(WIDGET_ID);
      fechado = true;
      if (panel) {
        aplicarVisibilidadeJanela();
        salvarEstadoCompleto(panel);
      } else {
        salvarEstadoCompleto();
      }
    }
    function alternarJanela() {
      if (fechado || !document.getElementById(WIDGET_ID)) {
        abrirJanela();
      } else {
        fecharJanela();
      }
    }
    function criarPainel() {
      if (document.getElementById(WIDGET_ID)) return;
      injetarEstilos();
      const estado = carregarEstadoJanela();
      minimizado = estado.minimizado;
      fechado = estado.fechado;
      scrollSalvoAtual = estado.scrollTop;
      const panel = document.createElement("div");
      panel.id = WIDGET_ID;
      if (minimizado) panel.classList.add("minimizado");
      const maxLeft = Math.max(0, window.innerWidth - estado.width);
      const maxTop = Math.max(0, window.innerHeight - (minimizado ? 36 : estado.height));
      panel.style.left = `${Math.min(maxLeft, Math.max(0, estado.left))}px`;
      panel.style.top = `${Math.min(maxTop, Math.max(0, estado.top))}px`;
      panel.style.width = `${estado.width}px`;
      panel.style.height = `${estado.height}px`;
      panel.classList.toggle("ppm-tg-fechado", fechado);
      panel.style.display = fechado ? "none" : "flex";
      panel.innerHTML = `
            <div class="ppm-tg-header" title="Arraste para mover a janela">
                <div class="ppm-tg-title">🔍 Quests & Conquistas</div>
                <div class="ppm-tg-actions">
                    <button type="button" class="ppm-tg-btn ppm-tg-btn-back" data-action="back" style="display:none;">← Quests</button>
                    <button type="button" class="ppm-tg-btn" data-action="refresh" title="Atualizar quest" style="display:none;">↻</button>
                    <button type="button" class="ppm-tg-btn" data-action="reset-pos" title="Resetar posição e tamanho">✦</button>
                    <button type="button" class="ppm-tg-btn" data-action="minimize" title="Minimizar/Expandir">${minimizado ? "▢" : "_"}</button>
                    <button type="button" class="ppm-tg-btn" data-action="close" title="Fechar janela">✕</button>
                </div>
            </div>
            <div class="ppm-tg-charbar"></div>
            <div class="ppm-tg-toolbar">
                <input type="text" class="ppm-tg-search" placeholder="Filtrar quest pelo nome..." />
            </div>
            <div class="ppm-tg-body"></div>
            <div class="ppm-tg-footer">Criado por Arcilio</div>
            <div class="ppm-tg-resize-handle" title="Arraste para redimensionar"></div>
        `;
      document.body.appendChild(panel);
      const header = panel.querySelector(".ppm-tg-header");
      const backBtn = panel.querySelector('[data-action="back"]');
      const refreshBtn = panel.querySelector('[data-action="refresh"]');
      const resetPosBtn = panel.querySelector('[data-action="reset-pos"]');
      const minBtn = panel.querySelector('[data-action="minimize"]');
      const closeBtn = panel.querySelector('[data-action="close"]');
      const searchInput = panel.querySelector(".ppm-tg-search");
      const body = panel.querySelector(".ppm-tg-body");
      const resizeHandle = panel.querySelector(".ppm-tg-resize-handle");
      habilitarArrastar(panel, header);
      habilitarRedimensionar(panel, resizeHandle);
      let scrollSaveTimer = null;
      body.addEventListener("scroll", () => {
        scrollSalvoAtual = body.scrollTop;
        clearTimeout(scrollSaveTimer);
        scrollSaveTimer = setTimeout(() => salvarEstadoCompleto(panel), 150);
      });
      backBtn.addEventListener("click", () => {
        termoBusca = "";
        scrollSalvoAtual = 0;
        abaConquistas = "";
        searchInput.value = "";
        renderizarListaQuests(0);
      });
      refreshBtn.addEventListener("click", () => {
        if (questAtual) abrirQuest(questAtual, true, body.scrollTop);
      });
      resetPosBtn.addEventListener("click", () => {
        minimizado = false;
        panel.classList.remove("minimizado");
        minBtn.textContent = "_";
        panel.style.left = "12px";
        panel.style.top = "12px";
        panel.style.width = "375px";
        panel.style.height = "540px";
        salvarEstadoCompleto(panel);
      });
      minBtn.addEventListener("click", () => {
        if (!minimizado) {
          salvarEstadoCompleto(panel);
        }
        minimizado = !minimizado;
        panel.classList.toggle("minimizado", minimizado);
        minBtn.textContent = minimizado ? "▢" : "_";
        salvarEstadoCompleto(panel);
      });
      closeBtn.addEventListener("click", () => {
        fecharJanela();
      });
      searchInput.addEventListener("input", (e) => {
        termoBusca = e.target.value;
        scrollSalvoAtual = 0;
        if (telaAtual === "quest" && questAtual && postsCache[questAtual.slug]) {
          renderizarPosts(postsCache[questAtual.slug], 0);
        } else if (telaAtual === "conquistas") {
          renderizarTelaConquistas(0);
        } else if (telaAtual === "lista") {
          renderizarListaQuests(0);
        }
      });
      window.addEventListener("beforeunload", () => salvarEstadoCompleto(panel));
      if (!fechado) {
        telaInicializada = true;
        restaurarTelaSalva(estado);
      } else {
        telaAtual = estado.telaAtual || "lista";
        abaConquistas = estado.abaConquistas || "";
        termoBusca = estado.termoBusca || "";
        scrollSalvoAtual = estado.scrollTop || 0;
        telaInicializada = false;
      }
    }
    function init() {
      if (!document.body) return;
      criarPainel();
    }
    return {
      init,
      abrir: abrirJanela,
      fechar: fecharJanela,
      alternar: alternarJanela,
      estaAberta: () => !fechado && Boolean(document.getElementById(WIDGET_ID))
    };
  })();

  // src/background/youtube-mini-player.js
  var ModuloYouTubeMiniPlayer = /* @__PURE__ */ (() => {
    const PREFIX = "pm-yt-mini";
    const MARKER_ATTR = "data-pm-yt-processed";
    function injetarEstilos() {
      if (document.getElementById(`${PREFIX}-styles`)) return;
      const style = document.createElement("style");
      style.id = `${PREFIX}-styles`;
      style.textContent = `
            .${PREFIX}-trigger {
                display: inline-flex;
                align-items: center;
                justify-content: center;
                margin-left: 4px;
                padding: 0 4px;
                height: 13px;
                border-radius: 3px;
                background: #ff0033;
                color: #ffffff !important;
                font-size: 8px;
                font-weight: 700;
                font-family: "Segoe UI", Arial, sans-serif;
                line-height: 1;
                cursor: pointer;
                vertical-align: baseline;
                position: relative;
                top: -1px;
                border: none;
                box-shadow: 0 1px 2px rgba(0, 0, 0, 0.25);
                transition: transform 0.12s ease, background 0.12s ease;
                user-select: none;
            }
            .${PREFIX}-trigger:hover {
                background: #cc0029;
                transform: scale(1.06);
            }

            #${PREFIX}-modal-backdrop {
                position: fixed;
                inset: 0;
                background: rgba(0, 0, 0, 0.62);
                z-index: 2147483645;
                display: flex;
                align-items: center;
                justify-content: center;
                font-family: "Segoe UI", Arial, sans-serif;
            }
            #${PREFIX}-modal-box {
                position: relative;
                background: #181b22;
                color: #f1f5f9;
                border: 1px solid #3c4459;
                border-radius: 10px;
                padding: 16px 18px;
                width: 320px;
                max-width: 92vw;
                box-shadow: 0 12px 30px rgba(0, 0, 0, 0.55);
                text-align: center;
                box-sizing: border-box;
            }
            #${PREFIX}-modal-close {
                position: absolute;
                top: 8px;
                right: 10px;
                background: transparent;
                border: none;
                color: #94a3b8;
                font-size: 15px;
                font-weight: 700;
                cursor: pointer;
                line-height: 1;
            }
            #${PREFIX}-modal-close:hover {
                color: #ffffff;
            }
            #${PREFIX}-modal-title {
                margin: 0 0 6px 0;
                font-size: 14px;
                font-weight: 700;
                color: #ffffff;
            }
            #${PREFIX}-modal-desc {
                margin: 0 0 14px 0;
                font-size: 12px;
                color: #cbd5e1;
                line-height: 1.4;
            }
            #${PREFIX}-modal-actions {
                display: flex;
                gap: 8px;
                justify-content: center;
            }
            .${PREFIX}-btn {
                flex: 1;
                padding: 8px 10px;
                border: none;
                border-radius: 6px;
                font-size: 12px;
                font-weight: 700;
                cursor: pointer;
                transition: opacity 0.15s ease, transform 0.12s ease;
            }
            .${PREFIX}-btn:hover {
                opacity: 0.94;
                transform: translateY(-1px);
            }
            .${PREFIX}-btn-tab {
                background: #2b3142;
                color: #ffffff;
                border: 1px solid #475569;
            }
            .${PREFIX}-btn-mini {
                background: #ff0033;
                color: #ffffff;
            }
            #${PREFIX}-modal-cancel {
                margin-top: 10px;
                background: transparent;
                border: none;
                color: #94a3b8;
                font-size: 11px;
                cursor: pointer;
                text-decoration: underline;
            }

            #${PREFIX}-player-wrap {
                position: fixed;
                top: 16px;
                right: 16px;
                width: 360px;
                max-width: calc(100vw - 32px);
                background: #14171f;
                border: 1px solid #3c4459;
                border-radius: 10px;
                overflow: hidden;
                box-shadow: 0 10px 28px rgba(0, 0, 0, 0.6);
                z-index: 2147483646;
                font-family: "Segoe UI", Arial, sans-serif;
            }
            #${PREFIX}-player-header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                padding: 7px 10px;
                background: #202430;
                color: #f8fafc;
                font-size: 11px;
                font-weight: 700;
                cursor: move;
                user-select: none;
                border-bottom: 1px solid #2e3548;
            }
            #${PREFIX}-player-controls {
                display: flex;
                align-items: center;
                gap: 6px;
            }
            .${PREFIX}-ctrl-btn {
                background: #2e3444;
                border: 1px solid #475569;
                color: #ffffff;
                border-radius: 5px;
                padding: 2px 7px;
                font-size: 11px;
                font-weight: 600;
                cursor: pointer;
                line-height: 1.3;
            }
            .${PREFIX}-ctrl-btn:hover {
                background: #3f475e;
            }
            .${PREFIX}-ctrl-close:hover {
                background: #dc2626;
                border-color: #ef4444;
            }
            #${PREFIX}-player-body {
                position: relative;
                width: 100%;
                aspect-ratio: 16 / 9;
                background: #000000;
            }
            #${PREFIX}-player-body iframe {
                width: 100%;
                height: 100%;
                border: 0;
                display: block;
            }
        `;
      document.head.appendChild(style);
    }
    function extrairVideoId(urlStr) {
      if (!urlStr) return null;
      try {
        const url = new URL(urlStr, window.location.origin);
        const host = url.hostname.replace(/^www\./, "").toLowerCase();
        if (host === "youtu.be") {
          const id = url.pathname.split("/").filter(Boolean)[0];
          return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
        }
        if (host === "youtube.com" || host === "m.youtube.com" || host === "music.youtube.com") {
          if (url.pathname === "/watch") {
            const v = url.searchParams.get("v");
            return v && /^[a-zA-Z0-9_-]{11}$/.test(v) ? v : null;
          }
          const matchPath = url.pathname.match(/^\/(shorts|embed|live|v)\/([a-zA-Z0-9_-]{11})/);
          if (matchPath) return matchPath[2];
        }
      } catch (_) {
        return null;
      }
      return null;
    }
    function fecharModal() {
      const modal = document.getElementById(`${PREFIX}-modal-backdrop`);
      if (modal) modal.remove();
    }
    function abrirEmNovaAba(urlOriginal) {
      window.open(urlOriginal, "_blank", "noopener,noreferrer");
    }
    function abrirMiniPlayer(videoId, urlOriginal) {
      let wrap = document.getElementById(`${PREFIX}-player-wrap`);
      if (!wrap) {
        wrap = document.createElement("div");
        wrap.id = `${PREFIX}-player-wrap`;
        wrap.innerHTML = `
                <div id="${PREFIX}-player-header">
                    <span>▶ YouTube Mini Player</span>
                    <div id="${PREFIX}-player-controls">
                        <button type="button" class="${PREFIX}-ctrl-btn" id="${PREFIX}-open-ext" title="Abrir no YouTube (nova aba)">↗ Nova aba</button>
                        <button type="button" class="${PREFIX}-ctrl-btn ${PREFIX}-ctrl-close" id="${PREFIX}-close-player" title="Fechar">✕</button>
                    </div>
                </div>
                <div id="${PREFIX}-player-body"></div>
            `;
        document.body.appendChild(wrap);
        wrap.querySelector(`#${PREFIX}-close-player`).addEventListener("click", () => {
          wrap.remove();
        });
        tornarArrastavel(wrap, wrap.querySelector(`#${PREFIX}-player-header`));
      }
      const btnExt = wrap.querySelector(`#${PREFIX}-open-ext`);
      btnExt.onclick = () => abrirEmNovaAba(urlOriginal);
      const body = wrap.querySelector(`#${PREFIX}-player-body`);
      body.innerHTML = `
            <iframe
                src="https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowfullscreen>
            </iframe>
        `;
    }
    function abrirModalConfirmacao(videoId, urlOriginal) {
      fecharModal();
      const backdrop = document.createElement("div");
      backdrop.id = `${PREFIX}-modal-backdrop`;
      backdrop.innerHTML = `
            <div id="${PREFIX}-modal-box">
                <button type="button" id="${PREFIX}-modal-close" title="Fechar">✕</button>
                <div id="${PREFIX}-modal-title">Abrir vídeo do YouTube</div>
                <div id="${PREFIX}-modal-desc">Como você deseja abrir este vídeo?</div>
                <div id="${PREFIX}-modal-actions">
                    <button type="button" class="${PREFIX}-btn ${PREFIX}-btn-tab" id="${PREFIX}-opt-tab">Nova aba</button>
                    <button type="button" class="${PREFIX}-btn ${PREFIX}-btn-mini" id="${PREFIX}-opt-mini">Tela reduzida</button>
                </div>
                <button type="button" id="${PREFIX}-modal-cancel">Cancelar</button>
            </div>
        `;
      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) fecharModal();
      });
      backdrop.querySelector(`#${PREFIX}-modal-close`).addEventListener("click", fecharModal);
      backdrop.querySelector(`#${PREFIX}-opt-tab`).addEventListener("click", () => {
        fecharModal();
        abrirEmNovaAba(urlOriginal);
      });
      backdrop.querySelector(`#${PREFIX}-opt-mini`).addEventListener("click", () => {
        fecharModal();
        abrirMiniPlayer(videoId, urlOriginal);
      });
      backdrop.querySelector(`#${PREFIX}-modal-cancel`).addEventListener("click", fecharModal);
      document.body.appendChild(backdrop);
    }
    function tornarArrastavel(elemento, alca) {
      let arrastando = false;
      let offsetX = 0;
      let offsetY = 0;
      alca.addEventListener("mousedown", (e) => {
        if (e.target.tagName === "BUTTON") return;
        arrastando = true;
        const rect = elemento.getBoundingClientRect();
        offsetX = e.clientX - rect.left;
        offsetY = e.clientY - rect.top;
        elemento.style.right = "auto";
        elemento.style.left = `${rect.left}px`;
        elemento.style.top = `${rect.top}px`;
        e.preventDefault();
      });
      document.addEventListener("mousemove", (e) => {
        if (!arrastando) return;
        const maxLeft = window.innerWidth - elemento.offsetWidth;
        const maxTop = window.innerHeight - elemento.offsetHeight;
        const novoLeft = Math.max(0, Math.min(e.clientX - offsetX, maxLeft));
        const novoTop = Math.max(0, Math.min(e.clientY - offsetY, maxTop));
        elemento.style.left = `${novoLeft}px`;
        elemento.style.top = `${novoTop}px`;
      });
      document.addEventListener("mouseup", () => {
        arrastando = false;
      });
    }
    function interceptarCliqueLink(evento, link, videoId) {
      if (evento.button !== 0 || evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.altKey) {
        return;
      }
      evento.preventDefault();
      evento.stopPropagation();
      if (typeof evento.stopImmediatePropagation === "function") {
        evento.stopImmediatePropagation();
      }
      abrirModalConfirmacao(videoId, link.href);
    }
    function processarLinks(raiz = document) {
      const links = raiz.querySelectorAll ? raiz.querySelectorAll(`a[href]:not([${MARKER_ATTR}])`) : [];
      links.forEach((link) => {
        link.setAttribute(MARKER_ATTR, "1");
        const href = link.href;
        const videoId = extrairVideoId(href);
        if (!videoId) return;
        if (link.hasAttribute("target")) {
          link.removeAttribute("target");
        }
        link.addEventListener("click", (e) => interceptarCliqueLink(e, link, videoId), true);
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `${PREFIX}-trigger`;
        btn.textContent = "▶";
        btn.title = "Abrir vídeo (Nova aba ou Tela reduzida)";
        btn.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (typeof e.stopImmediatePropagation === "function") {
            e.stopImmediatePropagation();
          }
          abrirModalConfirmacao(videoId, href);
        }, true);
        link.insertAdjacentElement("afterend", btn);
      });
    }
    function init() {
      if (!document.body) return;
      if (window.__PM_YT_MINI_LOADED__) return;
      window.__PM_YT_MINI_LOADED__ = true;
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") fecharModal();
      });
      injetarEstilos();
      processarLinks(document);
      const observer = new MutationObserver((mutations) => {
        for (const mutation of mutations) {
          for (const node of mutation.addedNodes) {
            if (node.nodeType === Node.ELEMENT_NODE) {
              if (node.tagName === "A") {
                processarLinks(node.parentElement || document);
              } else if (node.querySelector && node.querySelector("a[href]")) {
                processarLinks(node);
              }
            }
          }
        }
      });
      observer.observe(document.body, { childList: true, subtree: true });
    }
    return {
      init
    };
  })();

  // src/background/best-appearance.js
  var ModuloBestAppearance = (() => {
    const TABELA_PRECOS_INGRESSO = {
      0: "5$",
      1: "5$",
      2: "5$",
      3: "7$",
      4: "9$",
      5: "12$",
      6: "15$",
      7: "18$",
      8: "20$",
      9: "25$",
      10: "30$",
      11: "35$",
      12: "40$",
      13: "45$",
      14: "50$",
      15: "65$",
      16: "70$"
    };
    const SELETOR_IGNORAR_MODULOS = [
      "#popmundo-utils-janela-principal",
      '[id^="popmundo-modulo-"]',
      "#char-interacao-box-gui",
      "#char-itens-trade-painel",
      "#char-coletor-autografos-painel",
      "#char-coletor-autografos-conquistas-toasts",
      "#pm-yt-mini-modal-backdrop",
      "#pm-yt-mini-player-wrap",
      "#ppm-utils-tg-quests-top",
      ".pm-ba-ignore"
    ].join(", ");
    function deveIgnorarElemento(el) {
      if (!el || el.nodeType !== 1) return true;
      return Boolean(el.closest(SELETOR_IGNORAR_MODULOS));
    }
    function normalizarTexto(texto) {
      return String(texto || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim().toLowerCase();
    }
    function urlCorresponde(regex) {
      return regex.test(window.location.href);
    }
    function aplicarValoresScoring(root = document) {
      const links = root.querySelectorAll('a[href*="Scoring"]');
      links.forEach((link) => {
        if (link.dataset.pmBaScoring === "1" || deveIgnorarElemento(link)) return;
        const title = (link.getAttribute("title") || "").trim();
        const match = title.match(/^(\d+)\s*\/\s*\d+/);
        if (!match) return;
        const valor = match[1];
        const textoAtual = (link.textContent || "").trim();
        if (!textoAtual) return;
        const sufixo = `(${valor})`;
        if (!textoAtual.endsWith(sufixo)) {
          link.textContent = `${textoAtual} ${sufixo}`;
        }
        link.dataset.pmBaScoring = "1";
      });
    }
    function aplicarPorcentagensBarras(root = document) {
      const barras = root.querySelectorAll('div[class*="rogressBar"]');
      barras.forEach((barra) => {
        if (barra.dataset.pmBaPct === "1" || deveIgnorarElemento(barra)) return;
        if (barra.closest("#pm-ba-global-row")) {
          barra.dataset.pmBaPct = "1";
          return;
        }
        const title = (barra.getAttribute("title") || "").trim();
        const match = title.match(/(-?\d+(?:[.,]\d+)?)\s*%/);
        if (!match) return;
        const inner = Array.from(barra.children).find((ch) => ch.tagName === "DIV");
        if (!inner) return;
        if (inner.querySelector(".pm-ba-pct")) {
          barra.dataset.pmBaPct = "1";
          return;
        }
        const span = document.createElement("span");
        span.className = "pm-ba-pct";
        span.style.cssText = "text-align:center;font-weight:400;font-size:smaller;white-space:nowrap;";
        span.textContent = ` ${match[1]}%`;
        inner.appendChild(span);
        barra.dataset.pmBaPct = "1";
      });
    }
    function aplicarPorcentagensBarrasNegativas(root = document) {
      const barras = root.querySelectorAll(".plusMinusBar");
      barras.forEach((barra) => {
        if (barra.dataset.pmBaPct === "1" || deveIgnorarElemento(barra)) return;
        const title = (barra.getAttribute("title") || "").trim();
        const match = title.match(/(-?\d+(?:[.,]\d+)?)\s*%/);
        if (!match) return;
        const num = parseFloat(match[1].replace(",", "."));
        if (Number.isNaN(num)) return;
        const divsFilhas = Array.from(barra.children).filter((ch) => ch.tagName === "DIV");
        const metade = num >= 0 ? divsFilhas[1] : divsFilhas[0];
        if (!metade) return;
        const alvo = metade.firstElementChild || metade;
        if (alvo.querySelector(".pm-ba-pct")) {
          barra.dataset.pmBaPct = "1";
          return;
        }
        const span = document.createElement("span");
        span.className = "pm-ba-pct";
        span.style.cssText = "text-align:center;font-weight:400;font-size:smaller;white-space:nowrap;";
        span.textContent = ` ${match[1]}%`;
        alvo.appendChild(span);
        barra.dataset.pmBaPct = "1";
      });
    }
    function aplicarBotaoOcultarReceitas(root = document) {
      if (!urlCorresponde(/\/World\/Popmundo\.aspx\/Character\/Recipes(?:\/|$|[?#])/i)) return;
      const tabelas = root.querySelectorAll("table.data.sortable");
      tabelas.forEach((tabela) => {
        if (tabela.dataset.pmBaFoldReady === "1" || deveIgnorarElemento(tabela)) return;
        const thAlvo = Array.from(tabela.querySelectorAll("th.header")).find(
          (th) => !th.classList.contains("width60")
        );
        if (!thAlvo) return;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "pm-ba-fold-btn";
        btn.textContent = "Ocultar";
        btn.title = "Ocultar ou mostrar itens desta tabela";
        btn.style.cssText = [
          "margin-left:8px",
          "padding:2px 8px",
          "background:#232732",
          "color:#e5e7eb",
          "border:1px solid #3c4459",
          "border-radius:6px",
          'font-family:"Segoe UI",system-ui,-apple-system,Arial,sans-serif',
          "font-size:11px",
          "font-weight:700",
          "line-height:1.3",
          "cursor:pointer",
          "vertical-align:middle"
        ].join(";");
        btn.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (typeof e.stopImmediatePropagation === "function") {
            e.stopImmediatePropagation();
          }
          const estavaOculto = tabela.dataset.pmBaFolded === "1";
          Array.from(tabela.tBodies).forEach((tbody) => {
            tbody.style.display = estavaOculto ? "" : "none";
          });
          const agoraOculto = !estavaOculto;
          tabela.dataset.pmBaFolded = agoraOculto ? "1" : "0";
          btn.textContent = agoraOculto ? "Mostrar" : "Ocultar";
          btn.style.background = agoraOculto ? "#2563eb" : "#232732";
          btn.style.borderColor = agoraOculto ? "#3b82f6" : "#3c4459";
          btn.style.color = agoraOculto ? "#ffffff" : "#e5e7eb";
        });
        thAlvo.appendChild(btn);
        tabela.dataset.pmBaFoldReady = "1";
      });
    }
    function obterPrecoIngressoPorNivel(nivel) {
      if (nivel >= 17) return "70+$";
      return TABELA_PRECOS_INGRESSO[nivel] || null;
    }
    function aplicarMediaFamaGlobal() {
      if (!urlCorresponde(/\/World\/Popmundo\.aspx\/Artist\/Popularity(?:\/|$|[?#])/i)) return;
      const tableFame = document.getElementById("tablefame");
      if (!tableFame || deveIgnorarElemento(tableFame)) return;
      if (document.getElementById("pm-ba-global-row")) return;
      let somaFama = 0;
      let qtdFama = 0;
      tableFame.querySelectorAll("a[href*='/Help/Scoring/']").forEach((link) => {
        const title = (link.getAttribute("title") || "").trim();
        const match = title.match(/^(\d+)\s*\/\s*\d+/);
        if (!match) return;
        somaFama += parseInt(match[1], 10);
        qtdFama += 1;
      });
      let somaMC = 0;
      let qtdMC = 0;
      tableFame.querySelectorAll("div[class$='ProgressBar']").forEach((barra) => {
        const title = (barra.getAttribute("title") || "").trim();
        const match = title.match(/(-?\d+(?:[.,]\d+)?)\s*%/);
        if (!match) return;
        const num = parseFloat(match[1].replace(",", "."));
        if (Number.isNaN(num)) return;
        somaMC += num;
        qtdMC += 1;
      });
      if (qtdFama === 0) return;
      const mediaFama = (somaFama / qtdFama).toFixed(2);
      const divisorMC = qtdMC > 0 ? qtdMC : qtdFama;
      const mediaMC = Math.max(0, Math.min(100, Math.round(somaMC / divisorMC)));
      const rowGlobal = document.createElement("tr");
      rowGlobal.id = "pm-ba-global-row";
      rowGlobal.className = "even";
      const tdTitulo = document.createElement("td");
      const bTitulo = document.createElement("b");
      bTitulo.textContent = "Global";
      tdTitulo.appendChild(bTitulo);
      const tdFama = document.createElement("td");
      tdFama.textContent = mediaFama;
      const tdMC = document.createElement("td");
      const wrapBar = document.createElement("div");
      wrapBar.className = "greenProgressBar";
      wrapBar.setAttribute("title", `${mediaMC}%`);
      wrapBar.dataset.pmBaPct = "1";
      const innerBar = document.createElement("div");
      innerBar.className = "low";
      innerBar.style.width = `${mediaMC}%`;
      const spanPct = document.createElement("span");
      spanPct.className = "pm-ba-pct";
      spanPct.style.cssText = "text-align:center;font-weight:400;font-size:smaller;white-space:nowrap;";
      spanPct.textContent = ` ${mediaMC}%`;
      innerBar.appendChild(spanPct);
      wrapBar.appendChild(innerBar);
      tdMC.appendChild(wrapBar);
      rowGlobal.appendChild(tdTitulo);
      rowGlobal.appendChild(tdFama);
      rowGlobal.appendChild(tdMC);
      const theadTr = tableFame.querySelector("thead tr");
      const tbody = tableFame.tBodies && tableFame.tBodies[0];
      if (tbody && theadTr) {
        tbody.insertBefore(rowGlobal, tbody.firstElementChild);
      } else {
        const primeiraTr = tableFame.querySelector("tr");
        if (primeiraTr) {
          primeiraTr.insertAdjacentElement("afterend", rowGlobal);
        }
      }
    }
    function aplicarPrecosIngresso(root = document) {
      if (!urlCorresponde(/\/World\/Popmundo\.aspx\/Artist\/Popularity(?:\/|$|[?#])/i) && !urlCorresponde(/\/World\/Popmundo\.aspx\/Artist\/InviteArtist(?:\/|$|[?#])/i)) {
        return;
      }
      const links = root.querySelectorAll("a[href*='/Help/Scoring/']");
      links.forEach((link) => {
        if (link.dataset.pmBaTicket === "1" || deveIgnorarElemento(link)) return;
        if (link.closest("#pm-ba-global-row")) return;
        const title = (link.getAttribute("title") || "").trim();
        const match = title.match(/^(\d+)\s*\/\s*26\b/) || title.match(/^(\d+)\s*\/\s*\d+/);
        if (!match) return;
        const nivel = parseInt(match[1], 10);
        if (Number.isNaN(nivel)) return;
        const preco = obterPrecoIngressoPorNivel(nivel);
        if (!preco) return;
        const span = document.createElement("span");
        span.className = "pm-ba-ticket";
        span.style.cssText = "color:#485663;font-weight:400;white-space:nowrap;";
        span.textContent = ` ${preco}`;
        link.insertAdjacentElement("afterend", span);
        link.dataset.pmBaTicket = "1";
      });
    }
    function aplicarFiltroItensLocalDOM(checkedList, termoBruto, atualizarHash = true) {
      if (!checkedList) return;
      const tbody = checkedList.querySelector("tbody");
      if (!tbody) return;
      const termo = String(termoBruto || "").trim();
      const ehIdNumerico = /^\d+$/.test(termo);
      const termoNormalizado = normalizarTexto(termo);
      const regexIdHref = ehIdNumerico ? new RegExp(`(?:^|[=/])${termo}(?:$|[?#])`, "i") : null;
      const linhas = Array.from(tbody.children).filter((el) => el.tagName === "TR");
      let grupoAtual = null;
      let visiveisNoGrupo = 0;
      let totalItens = 0;
      let itensVisiveis = 0;
      const fecharGrupoAnterior = () => {
        if (!grupoAtual) return;
        grupoAtual.style.display = termo && visiveisNoGrupo === 0 ? "none" : "";
      };
      linhas.forEach((tr) => {
        if (tr.classList.contains("group")) {
          fecharGrupoAnterior();
          grupoAtual = tr;
          visiveisNoGrupo = 0;
          return;
        }
        const ehLinhaItem = tr.classList.contains("hoverable") || Boolean(tr.querySelector('a[id$="_lnkItemOwner"], input[type="checkbox"]'));
        if (!ehLinhaItem) return;
        totalItens += 1;
        let mostrar = true;
        if (termo) {
          if (ehIdNumerico) {
            const owners = Array.from(tr.querySelectorAll('a[id$="_lnkItemOwner"]'));
            mostrar = owners.some((a) => regexIdHref.test((a.getAttribute("href") || "").trim()));
          } else {
            const textoLinha = normalizarTexto(tr.textContent);
            mostrar = textoLinha.includes(termoNormalizado);
          }
        }
        tr.style.display = mostrar ? "" : "none";
        if (mostrar) {
          visiveisNoGrupo += 1;
          itensVisiveis += 1;
        }
      });
      fecharGrupoAnterior();
      const contador = document.getElementById("pm-ba-filter-count");
      if (contador) {
        contador.textContent = termo ? `(${itensVisiveis} de ${totalItens})` : "";
      }
      if (atualizarHash && window.history && typeof window.history.replaceState === "function") {
        const baseUrl = `${window.location.pathname}${window.location.search}`;
        const novoDestino = ehIdNumerico ? `${baseUrl}#${termo}` : baseUrl;
        try {
          window.history.replaceState(null, "", novoDestino);
        } catch (_) {
        }
      }
    }
    function calcularTotalColunasTabela(tabela) {
      let maxCols = 1;
      const linhas = Array.from(tabela.rows || []).slice(0, 15);
      linhas.forEach((tr) => {
        let soma = 0;
        Array.from(tr.cells || []).forEach((cell) => {
          soma += Math.max(1, Number(cell.colSpan) || 1);
        });
        if (soma > maxCols) maxCols = soma;
      });
      return maxCols;
    }
    function montarFiltroItensLocal() {
      if (!urlCorresponde(/\/World\/Popmundo\.aspx\/Locale\/ItemsEquipment(?:\/|$|[?#])/i)) return;
      const checkedList = document.getElementById("checkedlist");
      if (!checkedList || deveIgnorarElemento(checkedList)) return;
      const jaExisteInput = document.getElementById("pm-ba-filter-input");
      if (jaExisteInput) {
        if (jaExisteInput.value.trim()) {
          aplicarFiltroItensLocalDOM(checkedList, jaExisteInput.value, false);
        }
        return;
      }
      let thead = checkedList.querySelector("thead");
      if (!thead) {
        thead = document.createElement("thead");
        checkedList.insertBefore(thead, checkedList.firstChild);
      }
      const totalColunas = calcularTotalColunasTabela(checkedList);
      const hashInicial = (window.location.hash || "").replace(/^#/, "").trim();
      const valorInicial = /^\d+$/.test(hashInicial) ? hashInicial : "";
      const trControles = document.createElement("tr");
      trControles.id = "pm-ba-items-filter-row";
      const tdBarra = document.createElement("td");
      tdBarra.colSpan = totalColunas;
      tdBarra.style.cssText = "padding:6px 4px;background:transparent;border:none;";
      const barraWrap = document.createElement("div");
      barraWrap.className = "pm-ba-filter-bar pm-ba-ignore";
      barraWrap.style.cssText = [
        "display:flex",
        "align-items:center",
        "gap:6px",
        "flex-wrap:nowrap",
        "width:100%",
        "box-sizing:border-box",
        "padding:6px 10px",
        "background:#181b22",
        "color:#ffffff",
        "border:1px solid #3c4459",
        "border-radius:8px",
        'font-family:"Segoe UI",system-ui,-apple-system,Arial,sans-serif',
        "font-size:11px"
      ].join(";");
      const lblFiltro = document.createElement("span");
      lblFiltro.textContent = "Filtrar Itens:";
      lblFiltro.style.cssText = "font-size:11px;font-weight:700;color:#e5e7eb;white-space:nowrap;flex-shrink:0;";
      const input = document.createElement("input");
      input.type = "text";
      input.id = "pm-ba-filter-input";
      input.placeholder = "ID do personagem ou nome/item...";
      input.value = valorInicial;
      input.style.cssText = [
        "flex:1 1 160px",
        "max-width:230px",
        "min-width:110px",
        "padding:4px 8px",
        "background:#232733",
        "color:#ffffff",
        "border:1px solid #444c61",
        "border-radius:6px",
        'font-family:"Segoe UI",system-ui,-apple-system,Arial,sans-serif',
        "font-size:11px",
        "outline:none",
        "box-sizing:border-box"
      ].join(";");
      const btnFiltrar = document.createElement("button");
      btnFiltrar.type = "button";
      btnFiltrar.id = "pm-ba-filter-btn";
      btnFiltrar.textContent = "Filtrar";
      btnFiltrar.style.cssText = [
        "padding:4px 10px",
        "background:#2563eb",
        "color:#ffffff",
        "border:1px solid #3b82f6",
        "border-radius:6px",
        'font-family:"Segoe UI",system-ui,-apple-system,Arial,sans-serif',
        "font-size:11px",
        "font-weight:700",
        "cursor:pointer",
        "white-space:nowrap",
        "flex-shrink:0"
      ].join(";");
      const btnLimpar = document.createElement("button");
      btnLimpar.type = "button";
      btnLimpar.id = "pm-ba-filter-clear";
      btnLimpar.textContent = "Limpar";
      btnLimpar.style.cssText = [
        "padding:4px 10px",
        "background:#282f40",
        "color:#e5e7eb",
        "border:1px solid #454f69",
        "border-radius:6px",
        'font-family:"Segoe UI",system-ui,-apple-system,Arial,sans-serif',
        "font-size:11px",
        "font-weight:700",
        "cursor:pointer",
        "white-space:nowrap",
        "flex-shrink:0"
      ].join(";");
      const spanContagem = document.createElement("span");
      spanContagem.id = "pm-ba-filter-count";
      spanContagem.style.cssText = "font-size:11px;font-weight:600;color:#9ca3af;white-space:nowrap;flex-shrink:0;margin-left:2px;";
      barraWrap.appendChild(lblFiltro);
      barraWrap.appendChild(input);
      barraWrap.appendChild(btnFiltrar);
      barraWrap.appendChild(btnLimpar);
      barraWrap.appendChild(spanContagem);
      tdBarra.appendChild(barraWrap);
      trControles.appendChild(tdBarra);
      thead.appendChild(trControles);
      input.addEventListener("input", () => {
        aplicarFiltroItensLocalDOM(checkedList, input.value, true);
      });
      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          e.stopPropagation();
          aplicarFiltroItensLocalDOM(checkedList, input.value, true);
        }
      });
      btnFiltrar.addEventListener("click", (e) => {
        e.preventDefault();
        aplicarFiltroItensLocalDOM(checkedList, input.value, true);
      });
      btnLimpar.addEventListener("click", (e) => {
        e.preventDefault();
        input.value = "";
        aplicarFiltroItensLocalDOM(checkedList, "", true);
        input.focus();
      });
      if (valorInicial) {
        aplicarFiltroItensLocalDOM(checkedList, valorInicial, false);
      }
    }
    function aplicarTudo() {
      aplicarMediaFamaGlobal();
      aplicarValoresScoring(document);
      aplicarPorcentagensBarras(document);
      aplicarPorcentagensBarrasNegativas(document);
      aplicarBotaoOcultarReceitas(document);
      aplicarPrecosIngresso(document);
      montarFiltroItensLocal();
    }
    function init() {
      if (!document.body) return;
      if (window.__PM_BEST_APPEARANCE_LOADED__) return;
      window.__PM_BEST_APPEARANCE_LOADED__ = true;
      aplicarTudo();
      let timerDebounce = null;
      const observer = new MutationObserver((mutations) => {
        const teveAdicaoRelevante = mutations.some(
          (mutation) => Array.from(mutation.addedNodes).some((node) => {
            if (node.nodeType !== 1) return false;
            if (deveIgnorarElemento(node)) return false;
            if (node.id === "pm-ba-global-row" || node.id === "pm-ba-items-filter-header" || node.id === "pm-ba-items-filter-row" || node.classList.contains("pm-ba-pct") || node.classList.contains("pm-ba-ticket") || node.classList.contains("pm-ba-fold-btn")) {
              return false;
            }
            return true;
          })
        );
        if (!teveAdicaoRelevante) return;
        if (timerDebounce) clearTimeout(timerDebounce);
        timerDebounce = setTimeout(aplicarTudo, 80);
      });
      observer.observe(document.body, { childList: true, subtree: true });
    }
    return {
      init
    };
  })();

  // src/background/diario-organizador.js
  var ModuloDiarioOrganizador = (() => {
    const STORAGE_KEY_VISUAL = "pm_utils_visual_jogo_v1";
    const LIMITE_POR_CAIXA = 10;
    const BOX_INTERACOES_ID = "pm-diary-box-interacoes";
    const BOX_OUTROS_ID = "pm-diary-box-outros";
    const REGEX_TITULO_DIARIO = /entradas recentes no di[áa]rio|recent diary entries/i;
    const REGEX_TITULO_ATENCAO = /aten[çc][ãa]o recente de amigos|recent attention from friends/i;
    const REGEX_IGNORAR_BOX_DIARIO = /^(?:filtrar|filter|pesquisar|search|op[çc][õo]es|options|calend[áa]rio|calendar)$/i;
    const REGEX_EH_INTERACAO = new RegExp([
      "me ligou",
      "ligou para",
      "ligou passando um trote",
      "ao telefone",
      "mandou uma sms",
      "enviou uma sms",
      "sms legal",
      "\\btorpedo\\b",
      "\\be a[íi],\\s+",
      "conversei com",
      "conversou com",
      "batemos um papo",
      "abracei",
      "me abra[çc]ou",
      "abra[çc]ou",
      "beijei",
      "me beijou",
      "beijou",
      "elogiei",
      "me elogiou",
      "elogiou",
      "c[óo]cegas",
      "piada",
      "flertei",
      "flertou",
      "paquerei",
      "paquerou",
      "consolei",
      "consolou",
      "insultei",
      "insultou",
      "sussurrou",
      "sussurrei",
      "sorriu",
      "acenou",
      "cafun[ée]",
      "carinho",
      "fofoquei",
      "fofocou",
      "chamou para sair",
      "called me",
      "called to",
      "on the phone",
      "prank call",
      "sent .*?\\bsms\\b",
      "text message",
      "what's up,",
      "talked to",
      "chatted with",
      "hugged",
      "kissed",
      "complimented",
      "praised",
      "tickled",
      "told .*? joke",
      "flirted",
      "comforted",
      "insulted",
      "whispered",
      "smiled at",
      "waved at",
      "cuddled",
      "gossiped",
      "passamos um tempo",
      "tempo muito gostoso",
      "contou alguns segredos",
      "confidenciou",
      "chegou em mim e perguntou",
      "aqueles dentinhos",
      "demos uma volta",
      "usou sua truta",
      "deu com uma truta",
      "cheirando a peixe",
      "spent .*? time together",
      "told .*? secrets",
      "shared some secrets",
      "hung out",
      "slapped .*? trout"
    ].join("|"), "i");
    let emExecucao = false;
    let urlJaBuscadaDiary = "";
    let cacheDiaryHtml = null;
    function estaNaPaginaVisaoGeralPersonagem() {
      return /^\/World\/Popmundo\.aspx\/Character(?:\/\d+)?(?:\/)?$/i.test(window.location.pathname || "");
    }
    function lerModoPreferido() {
      try {
        const salvo = localStorage.getItem(STORAGE_KEY_VISUAL);
        return salvo === "adaptada" ? "adaptada" : "original";
      } catch (_) {
        return "original";
      }
    }
    function limparTexto2(str) {
      return String(str || "").replace(/\s+/g, " ").trim();
    }
    function normalizarChaveDedup(texto) {
      return limparTexto2(texto).replace(/^\d{1,2}\/\d{1,2}\/\d{2,4}[,\s]+\d{1,2}:\d{2}:?\s*/i, "").replace(/^\d{4}-\d{2}-\d{2}[,\s]+\d{1,2}:\d{2}:?\s*/i, "").replace(/^\d{1,2}:\d{2}:?\s*/i, "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    }
    function extrairChavesPersonagens(el) {
      if (!el || !el.querySelectorAll) return [];
      const chaves = /* @__PURE__ */ new Set();
      el.querySelectorAll('a[href*="/Character/"]').forEach((a) => {
        const href = (a.getAttribute("href") || "").trim();
        const mId = href.match(/\/Character\/(\d+)(?:$|[?#])/i);
        if (mId && mId[1]) {
          chaves.add(`id:${mId[1]}`);
        } else {
          const nome = normalizarChaveDedup(a.textContent);
          if (nome) chaves.add(`nome:${nome}`);
        }
      });
      return Array.from(chaves);
    }
    function extrairCategoriaAcao(texto) {
      const t = limparTexto2(texto);
      if (!t) return "";
      if (/\bsms\b|torpedo|text message/i.test(t)) return "sms";
      if (/trote|prank call/i.test(t)) return "trote";
      if (/agradec|thanked/i.test(t)) return "agradecer";
      if (/segredos|secrets|confidenciou/i.test(t)) return "segredos";
      if (/truta|trout/i.test(t)) return "truta";
      if (/^(?:e\s+a[íi],|what's\s+up,)|me ligou|ligou para saber|called to check|called me/i.test(t)) {
        return "saudacao_chamada";
      }
      return "";
    }
    function ehTextoInteracao(texto) {
      const limpo = limparTexto2(texto);
      if (!limpo) return false;
      if (/aut[óo]grafo|autograph|ofertou|offered|transferido|transferred/i.test(limpo)) {
        return false;
      }
      return REGEX_EH_INTERACAO.test(limpo);
    }
    function encontrarCaixasOriginais() {
      const ppmContent = document.getElementById("ppm-content") || document.body;
      if (!ppmContent) return { boxDiario: null, boxAtencao: null };
      const boxes = Array.from(ppmContent.querySelectorAll(".box")).filter(
        (b) => b.id !== BOX_INTERACOES_ID && b.id !== BOX_OUTROS_ID
      );
      let boxDiario = null;
      let boxAtencao = null;
      for (const box of boxes) {
        const h2 = box.querySelector(":scope > h2, h2");
        const titulo = limparTexto2(h2 ? h2.textContent : "");
        if (!boxDiario && (REGEX_TITULO_DIARIO.test(titulo) || box.querySelector('[id$="_divRecentEvents"]'))) {
          boxDiario = box;
        } else if (!boxAtencao && (REGEX_TITULO_ATENCAO.test(titulo) || box.querySelector('[id$="_divRecentAttention"]'))) {
          boxAtencao = box;
        }
      }
      return { boxDiario, boxAtencao };
    }
    function sanitizarFragmentoElemento(el) {
      const clone = el.cloneNode(true);
      clone.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id"));
      clone.querySelectorAll("script, style, input, button, select, textarea").forEach((n) => n.remove());
      return clone;
    }
    function extrairItensDeCaixaOverview(box, tipoForcado = null) {
      if (!box) return [];
      const lis = Array.from(box.querySelectorAll("li"));
      const ps = Array.from(box.querySelectorAll("p")).filter((p) => !p.closest("li"));
      const candidatos = lis.length > 0 ? lis : ps;
      const itens = [];
      for (const el of candidatos) {
        const texto = limparTexto2(el.textContent);
        if (!texto || /^nenhuma entrada|^no recent/i.test(texto)) continue;
        const clone = sanitizarFragmentoElemento(el);
        const html = clone.innerHTML.trim();
        if (!html) continue;
        itens.push({
          texto,
          html,
          chave: normalizarChaveDedup(texto),
          charKeys: extrairChavesPersonagens(el),
          categoriaAcao: extrairCategoriaAcao(texto),
          ehInteracao: tipoForcado === "atencao" ? true : ehTextoInteracao(texto),
          origem: tipoForcado || "overview"
        });
      }
      return itens;
    }
    function descobrirUrlDiario() {
      const links = Array.from(document.querySelectorAll('a[href*="/World/Popmundo.aspx/Character/Diary"]'));
      const linkProprio = links.find((a) => /\/Character\/Diary\/?$/i.test((a.getAttribute("href") || "").split(/[?#]/)[0]));
      const escolhido = linkProprio || links[0];
      if (escolhido) {
        try {
          return new URL(escolhido.getAttribute("href"), window.location.origin).href;
        } catch (_) {
        }
      }
      return `${window.location.origin}/World/Popmundo.aspx/Character/Diary`;
    }
    function extrairItensPaginaDiario(docDiary) {
      if (!docDiary) return [];
      const scope = docDiary.getElementById("ppm-content") || docDiary.body;
      if (!scope) return [];
      const boxes = Array.from(scope.querySelectorAll(".box"));
      const resultados = [];
      const chavesVistas = /* @__PURE__ */ new Set();
      const adicionarCandidato = (htmlBruto, textoBruto, elRef = null) => {
        const texto = limparTexto2(textoBruto);
        if (!texto || texto.length < 10 || texto.length > 550) return;
        if (/^(?:«|»|<|>|\d+|anterior|pr[óo]xima|previous|next|\s)+$/i.test(texto)) return;
        if (/^(?:p[áa]gina \d+|page \d+|nenhuma entrada|no diary entries)/i.test(texto)) return;
        const chave = normalizarChaveDedup(texto);
        if (!chave || chavesVistas.has(chave)) return;
        chavesVistas.add(chave);
        resultados.push({
          texto,
          html: htmlBruto,
          chave,
          charKeys: extrairChavesPersonagens(elRef),
          categoriaAcao: extrairCategoriaAcao(texto),
          ehInteracao: ehTextoInteracao(texto),
          origem: "diary"
        });
      };
      for (const box of boxes) {
        if (box.classList.contains("charPresBox") || box.querySelector(".characterPresentation, .idHolder")) {
          continue;
        }
        const h2 = box.querySelector(":scope > h2, h2");
        const tituloBox = limparTexto2(h2 ? h2.textContent : "");
        if (tituloBox && REGEX_IGNORAR_BOX_DIARIO.test(tituloBox)) continue;
        const lis = Array.from(box.querySelectorAll("ul > li, ol > li")).filter((li) => {
          if (li.closest('.pager, .pagination, [id*="Pager"]')) return false;
          if (li.querySelector("input, select, textarea, button, form")) return false;
          if (li.querySelector("ul, ol, li")) return false;
          return true;
        });
        if (lis.length > 0) {
          lis.forEach((li) => {
            const clone = sanitizarFragmentoElemento(li);
            adicionarCandidato(clone.innerHTML.trim(), clone.textContent, clone);
          });
          if (resultados.length >= 20) break;
          continue;
        }
        const trs = Array.from(box.querySelectorAll("table tr")).filter((tr) => {
          if (tr.querySelector("th")) return false;
          if (tr.closest('.pager, .pagination, [id*="Pager"]')) return false;
          if (tr.querySelector("input, select, textarea, button, form")) return false;
          return true;
        });
        if (trs.length > 0) {
          trs.forEach((tr) => {
            const tds = Array.from(tr.children).filter((c) => c.tagName === "TD");
            if (tds.length === 0) return;
            if (tds.length >= 2) {
              const dataTxt = limparTexto2(tds[0].textContent);
              const cloneMsg = sanitizarFragmentoElemento(tds[1]);
              const msgHtml = cloneMsg.innerHTML.trim();
              const msgTxt = limparTexto2(cloneMsg.textContent);
              if (!msgHtml) return;
              const prefixo = dataTxt ? `<span style="color:#485663;">${dataTxt}:</span> ` : "";
              adicionarCandidato(`${prefixo}${msgHtml}`, `${dataTxt ? `${dataTxt}: ` : ""}${msgTxt}`, cloneMsg);
            } else {
              const clone = sanitizarFragmentoElemento(tds[0]);
              adicionarCandidato(clone.innerHTML.trim(), clone.textContent, clone);
            }
          });
          if (resultados.length >= 20) break;
          continue;
        }
        const ps = Array.from(box.querySelectorAll("p")).filter((p) => {
          if (p.closest('.pager, .pagination, [id*="Pager"], .charPresBox, .characterPresentation')) return false;
          if (p.querySelector("input, select, textarea, button, form")) return false;
          return true;
        });
        ps.forEach((p) => {
          const clone = sanitizarFragmentoElemento(p);
          adicionarCandidato(clone.innerHTML.trim(), clone.textContent, clone);
        });
        if (resultados.length >= 20) break;
      }
      return resultados;
    }
    async function buscarDiarioEmSegundoPlano() {
      const diaryUrl = descobrirUrlDiario();
      if (urlJaBuscadaDiary === diaryUrl && cacheDiaryHtml) {
        const docCache = new DOMParser().parseFromString(cacheDiaryHtml, "text/html");
        return extrairItensPaginaDiario(docCache);
      }
      try {
        const res = await fetch(diaryUrl, {
          method: "GET",
          credentials: "include"
        });
        if (!res.ok) return null;
        const html = await res.text();
        if (!html || /Login\.aspx/i.test(res.url || "")) return null;
        urlJaBuscadaDiary = diaryUrl;
        cacheDiaryHtml = html;
        const docDiary = new DOMParser().parseFromString(html, "text/html");
        return extrairItensPaginaDiario(docDiary);
      } catch (_) {
        return null;
      }
    }
    function montarListaCombinada(itensDiario, itensOverviewDiario, itensAtencao) {
      const fonteDiario = Array.isArray(itensDiario) && itensDiario.length > 0 ? itensDiario : itensOverviewDiario;
      const interacoesDiario = [];
      const outrosDiario = [];
      const vistasInteracoes = /* @__PURE__ */ new Set();
      const vistasOutros = /* @__PURE__ */ new Set();
      const vistasDiarioCharAcao = /* @__PURE__ */ new Set();
      for (const item of fonteDiario) {
        if (item.ehInteracao) {
          if (!vistasInteracoes.has(item.chave)) {
            vistasInteracoes.add(item.chave);
            interacoesDiario.push(item);
            if (item.categoriaAcao && Array.isArray(item.charKeys)) {
              item.charKeys.forEach((ck) => vistasDiarioCharAcao.add(`${ck}|${item.categoriaAcao}`));
            }
          }
        } else if (!vistasOutros.has(item.chave)) {
          vistasOutros.add(item.chave);
          outrosDiario.push(item);
        }
      }
      const atencoesUnicas = [];
      for (const item of itensAtencao) {
        if (vistasInteracoes.has(item.chave)) continue;
        const duplicadoSemanticoNoDiario = Boolean(
          item.categoriaAcao && Array.isArray(item.charKeys) && item.charKeys.some((ck) => vistasDiarioCharAcao.has(`${ck}|${item.categoriaAcao}`))
        );
        if (duplicadoSemanticoNoDiario) continue;
        vistasInteracoes.add(item.chave);
        atencoesUnicas.push(item);
      }
      const interacoesFinais = [];
      let idxD = 0;
      let idxA = 0;
      while (interacoesFinais.length < LIMITE_POR_CAIXA && (idxD < interacoesDiario.length || idxA < atencoesUnicas.length)) {
        if (idxD < interacoesDiario.length) {
          interacoesFinais.push(interacoesDiario[idxD++]);
        }
        if (interacoesFinais.length < LIMITE_POR_CAIXA && idxA < atencoesUnicas.length) {
          interacoesFinais.push(atencoesUnicas[idxA++]);
        }
      }
      return {
        interacoes: interacoesFinais.slice(0, LIMITE_POR_CAIXA),
        outros: outrosDiario.slice(0, LIMITE_POR_CAIXA)
      };
    }
    function detectarEstruturaLista(boxReferencia) {
      if (!boxReferencia) return "p";
      const divInterna = boxReferencia.querySelector('[id$="_divRecentEvents"], [id$="_divRecentAttention"]');
      const temUl = Boolean(boxReferencia.querySelector("ul > li"));
      return {
        usaUl: temUl,
        classeDiv: divInterna ? divInterna.className : ""
      };
    }
    function removerPrefixoHoraHtml(html) {
      const tmp = document.createElement("div");
      tmp.innerHTML = String(html || "");
      while (tmp.firstChild) {
        const node = tmp.firstChild;
        if (node.nodeType === 1) {
          if (node.tagName === "BR") {
            node.remove();
            continue;
          }
          if (["SPAN", "B", "STRONG", "SMALL", "EM", "TIME"].includes(node.tagName)) {
            const txtNode = limparTexto2(node.textContent);
            if (/^(?:\d{1,2}\/\d{1,2}\/\d{2,4}(?:[,\s]+\d{1,2}:\d{2})?|\d{4}-\d{2}-\d{2}(?:[,\s]+\d{1,2}:\d{2})?|\d{1,2}:\d{2}):?$/i.test(txtNode)) {
              node.remove();
              continue;
            }
          }
          break;
        }
        if (node.nodeType === 3) {
          const atualizado = node.nodeValue.replace(/^\s*(?:\d{1,2}\/\d{1,2}\/\d{2,4}[,\s]*|\d{4}-\d{2}-\d{2}[,\s]*)?(?:\d{1,2}:\d{2}\s*:?)?\s*/i, "");
          if (atualizado !== node.nodeValue) {
            node.nodeValue = atualizado;
          }
          if (!atualizado.trim()) {
            node.remove();
            continue;
          }
          break;
        }
        break;
      }
      return tmp.innerHTML.trim();
    }
    function preencherCaixaNativa(box, titulo, itens, modeloLista, textoVazio, comBotaoOriginal = false, infoCarregando = "", ocultarHora = false) {
      let h2 = box.querySelector(":scope > h2");
      if (!h2) {
        h2 = document.createElement("h2");
        box.appendChild(h2);
      }
      h2.textContent = "";
      h2.appendChild(document.createTextNode(titulo));
      if (infoCarregando) {
        const spanStatus = document.createElement("span");
        spanStatus.style.cssText = "font-size:10px;font-weight:400;opacity:0.8;margin-left:6px;";
        spanStatus.textContent = infoCarregando;
        h2.appendChild(spanStatus);
      }
      Array.from(box.children).forEach((ch) => {
        if (ch !== h2) ch.remove();
      });
      const container = modeloLista.classeDiv ? document.createElement("div") : box;
      if (modeloLista.classeDiv) {
        container.className = modeloLista.classeDiv;
        box.appendChild(container);
      }
      if (!itens || itens.length === 0) {
        const pVazio = document.createElement("p");
        pVazio.style.cssText = "color:#555555;font-style:italic;";
        pVazio.textContent = textoVazio;
        container.appendChild(pVazio);
        return;
      }
      const renderHtmlItem = (item) => ocultarHora ? removerPrefixoHoraHtml(item.html) : item.html;
      if (modeloLista.usaUl) {
        const ul = document.createElement("ul");
        itens.forEach((item) => {
          const li = document.createElement("li");
          li.innerHTML = renderHtmlItem(item);
          ul.appendChild(li);
        });
        container.appendChild(ul);
      } else {
        itens.forEach((item) => {
          const p = document.createElement("p");
          p.innerHTML = renderHtmlItem(item);
          container.appendChild(p);
        });
      }
    }
    function aplicarModoOriginal() {
      const { boxDiario, boxAtencao } = encontrarCaixasOriginais();
      const boxInter = document.getElementById(BOX_INTERACOES_ID);
      const boxOutros = document.getElementById(BOX_OUTROS_ID);
      if (boxInter) boxInter.style.display = "none";
      if (boxOutros) boxOutros.style.display = "none";
      if (boxDiario) {
        boxDiario.style.display = "";
      }
      if (boxAtencao) {
        boxAtencao.style.display = "";
      }
    }
    function garantirCaixasOrganizadas(boxDiario) {
      let boxOutros = document.getElementById(BOX_OUTROS_ID);
      let boxInter = document.getElementById(BOX_INTERACOES_ID);
      if (!boxOutros) {
        boxOutros = document.createElement("div");
        boxOutros.id = BOX_OUTROS_ID;
        boxOutros.className = "box";
        boxDiario.parentNode.insertBefore(boxOutros, boxDiario);
      }
      if (!boxInter) {
        boxInter = document.createElement("div");
        boxInter.id = BOX_INTERACOES_ID;
        boxInter.className = "box";
        boxDiario.parentNode.insertBefore(boxInter, boxDiario);
      }
      return { boxInter, boxOutros };
    }
    async function organizar() {
      if (emExecucao || !estaNaPaginaVisaoGeralPersonagem()) return;
      const { boxDiario, boxAtencao } = encontrarCaixasOriginais();
      if (!boxDiario) return;
      if (lerModoPreferido() === "original") {
        aplicarModoOriginal();
        return;
      }
      emExecucao = true;
      try {
        const modeloLista = detectarEstruturaLista(boxDiario);
        const { boxInter, boxOutros } = garantirCaixasOrganizadas(boxDiario);
        boxDiario.style.display = "none";
        if (boxAtencao) boxAtencao.style.display = "none";
        boxOutros.style.display = "";
        boxInter.style.display = "";
        const itensOverview = extrairItensDeCaixaOverview(boxDiario);
        const itensAtencao = extrairItensDeCaixaOverview(boxAtencao, "atencao");
        const inicial = montarListaCombinada(null, itensOverview, itensAtencao);
        const precisandoDiario = !(urlJaBuscadaDiary === descobrirUrlDiario() && cacheDiaryHtml);
        preencherCaixaNativa(
          boxOutros,
          "Registros do diário",
          inicial.outros,
          modeloLista,
          "Nenhum registro recente no diário.",
          true,
          precisandoDiario ? "(carregando...)" : "",
          false
        );
        preencherCaixaNativa(
          boxInter,
          "Interações e atenção recente",
          inicial.interacoes,
          modeloLista,
          "Nenhuma interação recente encontrada.",
          false,
          "",
          true
        );
        const itensDiarioCompleto = await buscarDiarioEmSegundoPlano();
        if (lerModoPreferido() === "original") return;
        if (Array.isArray(itensDiarioCompleto) && itensDiarioCompleto.length > 0) {
          const completo = montarListaCombinada(itensDiarioCompleto, itensOverview, itensAtencao);
          preencherCaixaNativa(
            boxOutros,
            "Registros do diário",
            completo.outros,
            modeloLista,
            "Nenhum registro recente no diário.",
            true,
            "",
            false
          );
          preencherCaixaNativa(
            boxInter,
            "Interações e atenção recente",
            completo.interacoes,
            modeloLista,
            "Nenhuma interação recente encontrada.",
            false,
            "",
            true
          );
        } else {
          preencherCaixaNativa(
            boxOutros,
            "Registros do diário",
            inicial.outros,
            modeloLista,
            "Nenhum registro recente no diário.",
            true,
            "",
            false
          );
        }
      } finally {
        emExecucao = false;
      }
    }
    function setModo(modo) {
      if (!estaNaPaginaVisaoGeralPersonagem()) return;
      if (modo === "original") {
        aplicarModoOriginal();
      } else {
        organizar();
      }
    }
    function init() {
      if (!document.body) return;
      if (window.__PM_DIARY_ORGANIZER_LOADED__) return;
      window.__PM_DIARY_ORGANIZER_LOADED__ = true;
      organizar();
    }
    return {
      init,
      setModo
    };
  })();

  // src/background/resumo-personagem.js
  var ModuloResumoPersonagem = /* @__PURE__ */ (() => {
    const WRAPPER_ID = "pm-char-resumo-grid";
    const INTRO_WRAPPER_ID = "pm-char-intro-organizada";
    const PRES_WRAPPER_ID = "pm-char-pres-organizada";
    const FOCO_DRAWER_ID = "pm-cr-foco-drawer";
    const ATITUDE_DRAWER_ID = "pm-cr-atitude-drawer";
    const APRIMORAR_DRAWER_ID = "pm-cr-aprimorar-drawer";
    const TEXTOS_DRAWER_ID = "pm-cr-textos-drawer";
    const STYLE_ID = "pm-char-resumo-styles";
    const STORAGE_KEY_VISUAL = "pm_utils_visual_jogo_v1";
    const STORAGE_KEY_CALENDARIO = "pm_utils_calendario_jogo_v1";
    const BODY_CLASS_ADAPTADO = "pm-utils-modo-adaptado";
    let estruturaCache = null;
    let presCache = null;
    let relogioTopoElCache = null;
    let observerRelogioTopo = null;
    let calendarioFetchPromise = null;
    let calendarioUltimaTentativaMs = 0;
    let focoUrlAtual = "";
    let focoDocCache = null;
    let focoActionUrlCache = "";
    let focoEmRequisicao = false;
    let atitudeUrlAtual = "";
    let atitudeDocCache = null;
    let atitudeActionUrlCache = "";
    let atitudeEmRequisicao = false;
    let aprimorarUrlAtual = "";
    let aprimorarDocCache = null;
    let aprimorarActionUrlCache = "";
    let aprimorarEmRequisicao = false;
    let textosUrlAtual = "";
    let textosDocCache = null;
    let textosActionUrlCache = "";
    let textosEmRequisicao = false;
    let textosAbaAtiva = "";
    let observerTitulosJanelas = null;
    function estaNaPaginaVisaoGeralPersonagem() {
      return /^\/World\/Popmundo\.aspx\/Character(?:\/\d+)?(?:\/)?$/i.test(window.location.pathname || "");
    }
    function limparTexto2(str) {
      return String(str || "").replace(/\s+/g, " ").trim();
    }
    function lerModoPreferido() {
      try {
        const salvo = localStorage.getItem(STORAGE_KEY_VISUAL);
        return salvo === "adaptada" ? "adaptada" : "original";
      } catch (_) {
        return "original";
      }
    }
    function injetarEstilos() {
      if (document.getElementById(STYLE_ID)) return;
      const style = document.createElement("style");
      style.id = STYLE_ID;
      style.textContent = `
            #${WRAPPER_ID} {
                margin: 8px 0 10px 0;
                box-sizing: border-box;
                clear: both;
            }
            #${WRAPPER_ID} * {
                box-sizing: border-box;
            }
            #${WRAPPER_ID} .pm-cr-top-row {
                display: grid;
                grid-template-columns: minmax(148px, 0.95fr) minmax(144px, 0.95fr) minmax(175px, 1.25fr);
                gap: 6px;
                align-items: stretch;
            }
            @media (max-width: 620px) {
                #${WRAPPER_ID} .pm-cr-top-row {
                    grid-template-columns: 1fr;
                }
            }
            #${WRAPPER_ID} .pm-cr-card {
                margin: 0 !important;
                padding: 7px 9px !important;
                background-color: #eeeeee;
                border: 1px solid #b5b5b5;
                border-radius: 7px;
                color: #1f2937;
                min-width: 0;
            }
            #${WRAPPER_ID} .pm-cr-bars-card {
                display: flex;
                flex-direction: column;
                justify-content: center;
                gap: 6px;
            }
            #${WRAPPER_ID} .pm-cr-bar-row {
                display: flex;
                align-items: center;
                gap: 6px;
            }
            #${WRAPPER_ID} .pm-cr-bar-row img {
                flex-shrink: 0;
                display: block;
            }
            #${WRAPPER_ID} .pm-cr-bar-wrap {
                flex: 1;
                min-width: 0;
            }
            #${WRAPPER_ID} .pm-cr-bar-wrap > div[class*="rogressBar"] {
                width: 100% !important;
                max-width: 100%;
                margin: 0 !important;
            }
            #${WRAPPER_ID} .pm-cr-center-col {
                display: flex;
                flex-direction: column;
                gap: 6px;
                min-width: 0;
            }
            #${WRAPPER_ID} .pm-cr-cash-card {
                flex: 1;
                display: flex;
                align-items: center;
                justify-content: center;
                gap: 4px;
                text-align: center;
                font-size: 10.5px;
                font-weight: 700;
                white-space: nowrap;
                padding: 6px 7px !important;
            }
            #${WRAPPER_ID} .pm-cr-vip-card,
            #${WRAPPER_ID} .pm-cr-auth-card {
                margin: 0 !important;
                padding: 5px 7px !important;
                background-color: #eeeeee;
                border: 1px solid #b5b5b5;
                border-radius: 7px;
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                text-align: center;
                font-size: 10.5px;
                line-height: 1.3;
                color: #1f2937;
            }
            #${WRAPPER_ID} .pm-cr-vip-card {
                font-weight: 700;
                white-space: nowrap;
            }
            #${WRAPPER_ID} .pm-cr-auth-title {
                font-weight: 700;
                color: #111827;
            }
            #${WRAPPER_ID} .pm-cr-auth-role {
                font-weight: 400;
                color: #1f2937;
                word-break: break-word;
            }
            #${WRAPPER_ID} .pm-cr-info-card {
                display: flex;
                flex-direction: column;
                justify-content: center;
                gap: 3px;
                font-size: 10.5px;
                line-height: 1.35;
            }
            #${WRAPPER_ID} .pm-cr-info-row {
                word-break: break-word;
            }
            #${WRAPPER_ID} .pm-cr-actions-row {
                display: flex;
                flex-wrap: nowrap;
                gap: 4px;
                margin-top: 7px;
                font-family: "Segoe UI", system-ui, -apple-system, Arial, sans-serif;
            }
            @media (max-width: 520px) {
                #${WRAPPER_ID} .pm-cr-actions-row {
                    flex-wrap: wrap;
                }
            }
            #${WRAPPER_ID} .pm-cr-action-btn {
                flex: 1 1 auto;
                min-width: 0;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                gap: 3px;
                padding: 4px 5px;
                background: linear-gradient(to bottom, #ffffff 0%, #e8e8e8 100%);
                border: 1px solid #b5b5b5;
                border-radius: 6px;
                color: #1f5f99 !important;
                font-size: 10px;
                font-weight: 600;
                text-decoration: none !important;
                cursor: pointer;
                transition: background 0.15s ease, border-color 0.15s ease;
                white-space: nowrap;
            }
            #${WRAPPER_ID} .pm-cr-action-btn img {
                flex-shrink: 0;
                display: block;
                max-width: 14px;
                max-height: 14px;
            }
            #${WRAPPER_ID} a.pm-cr-action-btn:hover {
                background: linear-gradient(to bottom, #f4f8fc 0%, #dce7f3 100%);
                border-color: #7ea3c8;
                color: #144673 !important;
            }
            #${WRAPPER_ID} .pm-cr-action-btn.pm-cr-status-readonly {
                background: #e6e6e6;
                border-color: #c5c5c5;
                color: #374151 !important;
                cursor: default;
            }
            #${PRES_WRAPPER_ID} {
                margin: 7px 0;
                padding: 5px 9px;
                background-color: #ffffff;
                border: 1px solid #d0d0d0;
                border-radius: 7px;
                text-align: center;
                font-size: 9.5px;
                line-height: 1.38;
                color: #374151;
                box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
            }
            #${PRES_WRAPPER_ID} .pm-cp-line {
                margin: 0;
            }
            #${WRAPPER_ID} a.pm-cr-action-btn.pm-cr-btn-ativo {
                background: linear-gradient(to bottom, #e8f1fa 0%, #cfe0f2 100%);
                border-color: #5f8bb7;
                color: #144673 !important;
            }
            #${WRAPPER_ID} .pm-cr-inline-drawer {
                margin: 7px 0 0 0 !important;
                padding: 8px 10px !important;
                background-color: #eeeeee;
                border: 1px solid #b5b5b5;
                border-radius: 7px;
                color: #1f2937;
                font-family: "Segoe UI", system-ui, -apple-system, Arial, sans-serif;
                font-size: 11px;
            }
            #${WRAPPER_ID} .pm-cr-inline-drawer .pm-cr-foco-row {
                display: flex;
                align-items: center;
                gap: 6px;
                margin-bottom: 6px;
            }
            @media (max-width: 520px) {
                #${WRAPPER_ID} .pm-cr-inline-drawer .pm-cr-foco-row {
                    flex-wrap: wrap;
                }
            }
            #${WRAPPER_ID} .pm-cr-inline-drawer .pm-cr-foco-label {
                font-weight: 700;
                min-width: 74px;
                color: #111827;
                font-size: 11px;
                flex-shrink: 0;
            }
            #${WRAPPER_ID} .pm-cr-inline-drawer .pm-cr-atitude-label {
                min-width: 112px;
            }
            #${WRAPPER_ID} .pm-cr-inline-drawer .pm-cr-foco-selects {
                display: flex;
                align-items: center;
                gap: 5px;
                flex: 1;
                min-width: 0;
            }
            #${WRAPPER_ID} .pm-cr-inline-drawer .pm-cr-foco-selects select {
                flex: 1 1 0;
                min-width: 0;
                max-width: 100%;
                padding: 3px 5px;
                font-size: 11px;
                border: 1px solid #b5b5b5;
                border-radius: 4px;
                background: #ffffff;
                color: #111827;
            }
            #${WRAPPER_ID} .pm-cr-inline-drawer .pm-cr-foco-btn {
                flex-shrink: 0;
                padding: 3px 9px;
                background: linear-gradient(to bottom, #ffffff 0%, #e6e6e6 100%);
                border: 1px solid #b5b5b5;
                border-radius: 5px;
                color: #1f5f99;
                font-size: 10.5px;
                font-weight: 600;
                cursor: pointer;
                white-space: nowrap;
            }
            #${WRAPPER_ID} .pm-cr-inline-drawer .pm-cr-foco-btn:hover:not(:disabled) {
                background: linear-gradient(to bottom, #f4f8fc 0%, #dce7f3 100%);
                border-color: #7ea3c8;
                color: #144673;
            }
            #${WRAPPER_ID} .pm-cr-inline-drawer .pm-cr-foco-btn:disabled,
            #${WRAPPER_ID} .pm-cr-inline-drawer select:disabled {
                opacity: 0.6;
                cursor: wait;
            }
            #${WRAPPER_ID} .pm-cr-inline-drawer .pm-cr-foco-footer {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                margin-top: 2px;
                min-height: 15px;
            }
            #${WRAPPER_ID} .pm-cr-inline-drawer .pm-cr-foco-status {
                font-size: 10.5px;
                color: #4b5563;
            }
            #${WRAPPER_ID} .pm-cr-inline-drawer .pm-cr-foco-link {
                font-size: 10px;
                color: #1f5f99 !important;
                text-decoration: none;
                white-space: nowrap;
            }
            #${WRAPPER_ID} .pm-cr-inline-drawer .pm-cr-foco-link:hover {
                text-decoration: underline;
            }
            #${APRIMORAR_DRAWER_ID} .pm-cr-aprimorar-xp {
                margin-bottom: 6px;
                font-size: 11px;
                color: #111827;
            }
            #${APRIMORAR_DRAWER_ID} .pm-cr-attr-table {
                width: 100%;
                border-collapse: collapse;
                margin-bottom: 8px;
                background: #ffffff;
                border: 1px solid #c5c5c5;
                border-radius: 4px;
                overflow: hidden;
                font-size: 10.5px;
            }
            #${APRIMORAR_DRAWER_ID} .pm-cr-attr-table th {
                text-align: left;
                padding: 4px 6px;
                background: linear-gradient(to bottom, #8c96a0 0%, #6d7782 100%);
                color: #ffffff;
                font-size: 10.5px;
                font-weight: 700;
            }
            #${APRIMORAR_DRAWER_ID} .pm-cr-attr-table td {
                padding: 3px 6px;
                vertical-align: middle;
                border-top: 1px solid #e2e5e9;
            }
            #${APRIMORAR_DRAWER_ID} .pm-cr-attr-table tr:nth-child(even) td {
                background: #f5f6f8;
            }
            #${APRIMORAR_DRAWER_ID} .pm-cr-attr-table td.pm-cr-attr-action {
                text-align: right;
                white-space: nowrap;
            }
            #${APRIMORAR_DRAWER_ID} .pm-cr-attr-table div[class*="rogressBar"] {
                width: 115px !important;
                margin: 0 !important;
            }
            body.${BODY_CLASS_ADAPTADO} .charPresBox .pm-cr-speech-bubble {
                border: 1px solid #c5c5c5 !important;
                box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06) !important;
            }
            #${TEXTOS_DRAWER_ID} .pm-cr-textos-prompt {
                display: flex;
                align-items: center;
                justify-content: space-between;
                flex-wrap: wrap;
                gap: 8px;
            }
            #${TEXTOS_DRAWER_ID} .pm-cr-textos-question {
                font-size: 11px;
                font-weight: 700;
                color: #111827;
            }
            #${TEXTOS_DRAWER_ID} .pm-cr-textos-tabs {
                display: flex;
                align-items: center;
                flex-wrap: wrap;
                gap: 6px;
            }
            #${TEXTOS_DRAWER_ID} .pm-cr-textos-tab-btn {
                display: inline-flex;
                align-items: center;
                gap: 4px;
                padding: 4px 10px;
                background: linear-gradient(to bottom, #ffffff 0%, #e6e6e6 100%);
                border: 1px solid #b5b5b5;
                border-radius: 5px;
                color: #1f5f99;
                font-size: 10.5px;
                font-weight: 600;
                cursor: pointer;
                white-space: nowrap;
            }
            #${TEXTOS_DRAWER_ID} .pm-cr-textos-tab-btn svg {
                display: block;
                flex-shrink: 0;
            }
            #${TEXTOS_DRAWER_ID} .pm-cr-textos-tab-btn:hover:not(:disabled) {
                background: linear-gradient(to bottom, #f4f8fc 0%, #dce7f3 100%);
                border-color: #7ea3c8;
                color: #144673;
            }
            #${TEXTOS_DRAWER_ID} .pm-cr-textos-tab-btn.pm-cr-btn-ativo {
                background: linear-gradient(to bottom, #e8f1fa 0%, #cfe0f2 100%);
                border-color: #5f8bb7;
                color: #144673;
            }
            #${TEXTOS_DRAWER_ID} .pm-cr-textos-panel {
                margin-top: 8px;
                padding-top: 8px;
                border-top: 1px solid #d1d5db;
            }
            #${TEXTOS_DRAWER_ID} .pm-cr-textos-desc {
                margin: 0 0 6px 0;
                font-size: 10.5px;
                line-height: 1.38;
                color: #374151;
            }
            #${TEXTOS_DRAWER_ID} .pm-cr-bbcode-bar {
                display: flex;
                flex-wrap: wrap;
                gap: 3px;
                margin-bottom: 5px;
            }
            #${TEXTOS_DRAWER_ID} .pm-cr-bbcode-btn {
                padding: 2px 6px;
                background: linear-gradient(to bottom, #ffffff 0%, #e6e6e6 100%);
                border: 1px solid #b5b5b5;
                border-radius: 4px;
                color: #1f2937;
                font-size: 10px;
                font-weight: 600;
                cursor: pointer;
                line-height: 1.3;
            }
            #${TEXTOS_DRAWER_ID} .pm-cr-bbcode-btn:hover:not(:disabled) {
                background: linear-gradient(to bottom, #f4f8fc 0%, #dce7f3 100%);
                border-color: #7ea3c8;
                color: #144673;
            }
            #${TEXTOS_DRAWER_ID} .pm-cr-emoji-bar {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                gap: 3px;
                margin-bottom: 5px;
            }
            #${TEXTOS_DRAWER_ID} .pm-cr-emoji-btn {
                display: inline-flex;
                align-items: center;
                justify-content: center;
                padding: 2px 3px;
                background: #ffffff;
                border: 1px solid #c5c5c5;
                border-radius: 4px;
                cursor: pointer;
                min-width: 22px;
                min-height: 22px;
            }
            #${TEXTOS_DRAWER_ID} .pm-cr-emoji-btn:hover:not(:disabled) {
                border-color: #7ea3c8;
                background: #f4f8fc;
            }
            #${TEXTOS_DRAWER_ID} .pm-cr-emoji-btn img {
                display: block;
                max-width: 16px;
                max-height: 16px;
            }
            #${TEXTOS_DRAWER_ID} .pm-cr-preview-row {
                display: flex;
                justify-content: flex-end;
                margin-bottom: 5px;
            }
            #${TEXTOS_DRAWER_ID} .pm-cr-preview-btn {
                display: inline-flex;
                align-items: center;
                gap: 4px;
            }
            #${TEXTOS_DRAWER_ID} .pm-cr-preview-btn img {
                display: block;
                max-height: 13px;
            }
            #${TEXTOS_DRAWER_ID} .pm-cr-textos-preview {
                margin-bottom: 6px;
                padding: 7px 9px;
                background: #ffffff;
                border: 1px solid #c5c5c5;
                border-radius: 5px;
                font-size: 11px;
                line-height: 1.42;
                color: #111827;
                max-height: 220px;
                overflow-y: auto;
                word-break: break-word;
            }
            #${TEXTOS_DRAWER_ID} .pm-cr-textos-preview blockquote {
                margin: 4px 0;
                padding: 4px 8px;
                background: #f3f4f6;
                border-left: 3px solid #9ca3af;
            }
            #${TEXTOS_DRAWER_ID} .pm-cr-textos-textarea {
                width: 100%;
                padding: 6px 8px;
                font-size: 11px;
                font-family: inherit;
                line-height: 1.4;
                border: 1px solid #b5b5b5;
                border-radius: 5px;
                background: #ffffff;
                color: #111827;
                resize: vertical;
                box-sizing: border-box;
            }
            #${TEXTOS_DRAWER_ID} .pm-cr-textos-textarea:disabled {
                opacity: 0.65;
                cursor: wait;
            }
            #${TEXTOS_DRAWER_ID} .pm-cr-textos-actions {
                display: flex;
                align-items: center;
                justify-content: space-between;
                flex-wrap: wrap;
                gap: 8px;
                margin-top: 6px;
                margin-bottom: 4px;
            }
            #${TEXTOS_DRAWER_ID} .pm-cr-textos-counter {
                font-size: 10.5px;
                color: #374151;
            }
            #${TEXTOS_DRAWER_ID} .pm-cr-textos-counter.pm-cr-over {
                color: #b91c1c;
                font-weight: 700;
            }
            body.${BODY_CLASS_ADAPTADO} #ppm-content .box:not(.pm-cr-card):not(.pm-cr-vip-card):not(.pm-cr-auth-card),
            body.${BODY_CLASS_ADAPTADO} #ppm-sidemenu .box:not(.pm-cr-card):not(.pm-cr-vip-card):not(.pm-cr-auth-card),
            body.${BODY_CLASS_ADAPTADO} #ppm-wrapper .box:not(.pm-cr-card):not(.pm-cr-vip-card):not(.pm-cr-auth-card) {
                box-shadow: 0 0 0 1px #b5b5b5, 0 1px 2px rgba(0, 0, 0, 0.06) !important;
            }
            .pm-cr-h2-icon {
                display: none;
            }
            body.${BODY_CLASS_ADAPTADO} .pm-cr-h2-icon {
                display: inline-flex;
                align-items: center;
                vertical-align: middle;
                margin-left: 6px;
                margin-top: -2px;
                color: currentColor;
                opacity: 0.92;
                pointer-events: none;
            }
            body.${BODY_CLASS_ADAPTADO} .pm-cr-h2-icon svg {
                display: block;
            }
            body.${BODY_CLASS_ADAPTADO} .pm-cr-top-clock-2l {
                display: inline-flex !important;
                flex-direction: column !important;
                align-items: center !important;
                justify-content: center !important;
                line-height: 1.08 !important;
                height: 30px !important;
                max-height: 32px !important;
                padding-top: 0 !important;
                padding-bottom: 0 !important;
                margin-top: 0 !important;
                margin-bottom: 0 !important;
                vertical-align: middle !important;
                white-space: nowrap !important;
                box-sizing: border-box !important;
            }
            body.${BODY_CLASS_ADAPTADO} .pm-cr-top-clock-2l .pm-cr-clock-l1 {
                display: block !important;
                font-size: 9.5px !important;
                line-height: 1.1 !important;
                opacity: 0.92;
            }
            body.${BODY_CLASS_ADAPTADO} .pm-cr-top-clock-2l .pm-cr-clock-l2 {
                display: block !important;
                font-size: 10.5px !important;
                line-height: 1.12 !important;
            }
        `;
      document.head.appendChild(style);
    }
    function clonarSemIds(el) {
      if (!el) return null;
      const clone = el.cloneNode(true);
      if (clone.removeAttribute) clone.removeAttribute("id");
      if (clone.querySelectorAll) {
        clone.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id"));
      }
      return clone;
    }
    function encontrarAncestralComum(elementos) {
      const validos = elementos.filter(Boolean);
      if (validos.length === 0) return null;
      let atual = validos[0];
      while (atual && atual !== document.body && atual !== document.documentElement) {
        if (validos.every((el) => atual.contains(el))) {
          return atual;
        }
        atual = atual.parentElement;
      }
      return null;
    }
    function subirAteFilhoDireto(el, pai) {
      if (!el || !pai) return null;
      let atual = el;
      while (atual && atual.parentElement && atual.parentElement !== pai) {
        atual = atual.parentElement;
      }
      return atual && atual.parentElement === pai ? atual : null;
    }
    function encontrarBlocosResumoOriginal() {
      const ppmContent = document.getElementById("ppm-content") || document.body;
      if (!ppmContent) return null;
      const moodImg = ppmContent.querySelector('img[src*="TinyIcon_Mood"]');
      const cashImg = ppmContent.querySelector('img[src*="TinyIcon_Cash"]');
      const anchorDir = ppmContent.querySelector('[id$="_lnkAchievementPoints"], [id$="_lnkOnlineStatus"]');
      const anchorAcao = ppmContent.querySelector('[id$="_lnkAttitude"], [id$="_imgState"]');
      if (!moodImg || !cashImg || !anchorDir) return null;
      const blocoBarras = encontrarAncestralComum([moodImg, cashImg]) || moodImg.closest("table") || moodImg.closest("div");
      const blocoDireita = anchorDir.closest("table") || anchorDir.closest("div");
      const blocoAcoes = anchorAcao ? anchorAcao.closest("table") || anchorAcao.closest("div") : null;
      if (!blocoBarras || !blocoDireita) return null;
      const comum = encontrarAncestralComum([blocoAcoes, blocoBarras, blocoDireita]);
      let containersOcultar = [];
      let anchorInsercao = null;
      const comumEhDedicado = comum && comum !== ppmContent && comum !== document.body && comum.tagName !== "FORM" && !comum.classList.contains("charPresBox") && !comum.classList.contains("characterPresentation") && !comum.querySelector(".charPresBox, .characterPresentation, .box, h2");
      if (comumEhDedicado) {
        containersOcultar = [comum];
        anchorInsercao = comum;
      } else if (comum) {
        const candidatos = [blocoAcoes, blocoBarras, blocoDireita].map((b) => subirAteFilhoDireto(b, comum)).filter(
          (el) => el && !el.classList.contains("charPresBox") && !el.classList.contains("characterPresentation") && !el.querySelector(".charPresBox, .characterPresentation, .box, h2")
        );
        containersOcultar = Array.from(new Set(candidatos));
        anchorInsercao = containersOcultar[0] || blocoAcoes || blocoBarras;
      } else {
        containersOcultar = Array.from(new Set([blocoAcoes, blocoBarras, blocoDireita].filter(Boolean)));
        anchorInsercao = containersOcultar[0];
      }
      if (!anchorInsercao || !anchorInsercao.parentNode || containersOcultar.length === 0) {
        return null;
      }
      return {
        blocoAcoes,
        blocoBarras,
        blocoDireita,
        containersOcultar,
        anchorInsercao
      };
    }
    function extrairDadosBlocos(estrutura) {
      const { blocoAcoes, blocoBarras, blocoDireita } = estrutura;
      const barras = [];
      const iconesBarras = ["TinyIcon_Mood", "TinyIcon_Health", "TinyIcon_StarQuality"];
      iconesBarras.forEach((icone) => {
        const img = blocoBarras.querySelector(`img[src*="${icone}"]`);
        if (!img) return;
        const tr = img.closest("tr");
        if (!tr) return;
        const bar = tr.querySelector('div[class*="rogressBar"]');
        if (!bar) return;
        barras.push({
          icon: clonarSemIds(img),
          bar: clonarSemIds(bar)
        });
      });
      let dinheiro = null;
      const cashImg = blocoBarras.querySelector('img[src*="TinyIcon_Cash"]');
      if (cashImg) {
        const trCash = cashImg.closest("tr");
        if (trCash) {
          const tds = Array.from(trCash.children).filter((c) => c.tagName === "TD");
          const tdValor = tds[tds.length - 1];
          if (tdValor) {
            const linkCash = tdValor.querySelector("a");
            const cloneTd = clonarSemIds(tdValor);
            if (cloneTd) {
              cloneTd.querySelectorAll("img").forEach((im) => im.remove());
            }
            dinheiro = {
              icon: clonarSemIds(cashImg),
              node: linkCash ? clonarSemIds(linkCash) : null,
              texto: limparTexto2(cloneTd ? cloneTd.textContent : tdValor.textContent)
            };
          }
        }
      }
      let vipLink = null;
      const escopoVip = blocoBarras.parentElement || blocoBarras;
      const linkVip = Array.from(escopoVip.querySelectorAll("a")).find(
        (a) => /usu[áa]rio\s+vip|vip\s+user|\bvip\b/i.test(limparTexto2(a.textContent))
      );
      if (linkVip) {
        vipLink = clonarSemIds(linkVip);
      }
      const infosDireita = [];
      let autoridade = null;
      const linhasDireita = Array.from(blocoDireita.querySelectorAll("tr")).filter((tr) => {
        if (tr.querySelector("table")) return false;
        return Boolean(limparTexto2(tr.textContent));
      });
      linhasDireita.forEach((tr) => {
        const txtCompleto = limparTexto2(tr.textContent);
        const matchAuth = txtCompleto.match(/^(Autoridades|Authorities|Authority)\s*:\s*(.+)$/i);
        if (matchAuth) {
          const tds2 = Array.from(tr.children).filter((c) => c.tagName === "TD");
          let cargoNode = null;
          if (tds2.length >= 2) {
            cargoNode = clonarSemIds(tds2[tds2.length - 1]);
          } else {
            const divTmp = document.createElement("div");
            const cloneTr = clonarSemIds(tr);
            const linkRole = cloneTr.querySelector("a");
            if (linkRole) {
              divTmp.appendChild(linkRole);
            } else {
              divTmp.textContent = matchAuth[2].trim();
            }
            cargoNode = divTmp;
          }
          autoridade = {
            titulo: matchAuth[1],
            cargoNode,
            cargoTexto: matchAuth[2].trim()
          };
          return;
        }
        const tds = Array.from(tr.children).filter((c) => c.tagName === "TD");
        const container = document.createElement("div");
        container.className = "pm-cr-info-row";
        if (tds.length >= 2) {
          tds.forEach((td, idx) => {
            if (idx > 0) container.appendChild(document.createTextNode(" "));
            const cloneTd = clonarSemIds(td);
            while (cloneTd.firstChild) {
              container.appendChild(cloneTd.firstChild);
            }
          });
        } else {
          const cloneTr = clonarSemIds(tr);
          container.innerHTML = cloneTr.innerHTML;
        }
        if (limparTexto2(container.textContent)) {
          infosDireita.push(container);
        }
      });
      const acoes = [];
      if (blocoAcoes) {
        const ehMeuPersonagem = Boolean(
          blocoAcoes.querySelector('a[href*="/Character/Focus"], a[href*="/Character/Improve"], a[href*="/User/Settings"]')
        );
        const linhasAcoes = Array.from(blocoAcoes.querySelectorAll("tr")).filter((tr) => {
          if (tr.querySelector("table")) return false;
          const img = tr.querySelector("img");
          if (!img) return false;
          const src = img.getAttribute("src") || "";
          if (/TinyIcon_(?:Mood|Health|StarQuality|Cash)/i.test(src)) return false;
          if (tr.querySelector('div[class*="rogressBar"]')) return false;
          return true;
        });
        linhasAcoes.forEach((tr) => {
          const img = tr.querySelector("img");
          const tds = Array.from(tr.children).filter((c) => c.tagName === "TD");
          const tdTexto = tds.find((td) => td !== img.closest("td")) || tds[tds.length - 1];
          if (!tdTexto) return;
          const link = tdTexto.querySelector("a");
          const texto = limparTexto2(link ? link.textContent : tdTexto.textContent);
          if (!texto) return;
          const href = link ? link.getAttribute("href") || "" : "";
          const idLink = link ? link.getAttribute("id") || "" : "";
          const ehAtitude = Boolean(
            link && ehMeuPersonagem && (/_lnkAttitude$/i.test(idLink) || /\/Character\/(?:Personalities|Attitude|Preferences)(?:\/|$|[?#])/i.test(href))
          );
          const ehAprimorar = Boolean(
            link && ehMeuPersonagem && /\/Character\/Improve(?:Character)?(?:\/|$|[?#])/i.test(href)
          );
          acoes.push({
            icon: clonarSemIds(img),
            texto,
            href,
            onclick: link ? link.getAttribute("onclick") || "" : "",
            title: link && link.getAttribute("title") || img.getAttribute("title") || img.getAttribute("alt") || "",
            ehAtitude,
            ehAprimorar
          });
        });
      }
      return { barras, dinheiro, vipLink, autoridade, infosDireita, acoes };
    }
    function encontrarDeclaracaoOriginal(presBox) {
      if (!presBox) return { balao: null, linkCanetinha: null, urlTextos: "" };
      const charPresBox = presBox.closest(".charPresBox") || presBox.parentElement || presBox;
      const filtrarLinksPres = (raiz) => Array.from(raiz.querySelectorAll("a[href]")).filter((a) => {
        if (a.closest(`#${INTRO_WRAPPER_ID}, #${PRES_WRAPPER_ID}`)) return false;
        if (a.closest('h2, .idHolder, .avatar, [class*="portrait" i]')) return false;
        return true;
      });
      const buscarCanetinhaEm = (links) => {
        let link = links.find((a) => {
          const href = a.getAttribute("href") || "";
          return /\/Character\/(?:EditTexts|Texts|CharacterTexts|EditStatement|PublicStatement|EditCharacterTexts|MiscTexts|EditProfile)(?:\/|$|[?#])/i.test(href);
        }) || null;
        if (!link) {
          link = links.find((a) => {
            const href = a.getAttribute("href") || "";
            if (!/\/Character\//i.test(href)) return false;
            if (/\/Character\/(?:\d+|Focus|Improve|Attitude|Personalities|Preferences|Diary|History|Skills|Recipes|Achievements|DaysPlayed|OnlineStatus|Friends|Relationships|Items)/i.test(href)) {
              return false;
            }
            const img = a.querySelector("img");
            const meta = `${a.getAttribute("title") || ""} ${img ? img.getAttribute("src") || "" : ""} ${img ? img.getAttribute("alt") || "" : ""} ${img ? img.getAttribute("title") || "" : ""}`;
            return /pencil|edit|write|pen|note|txt|caneta|editar|alterar|declara|text|status/i.test(meta);
          }) || null;
        }
        if (!link) {
          link = links.find((a) => {
            const img = a.querySelector("img");
            if (!img) return false;
            const href = a.getAttribute("href") || "";
            if (/\/(?:Artist|City|Locale)\//i.test(href)) return false;
            const dentroBolha = Boolean(a.closest('[class*="bubble" i], [class*="speech" i], [class*="quote" i], [class*="talk" i], [class*="balloon" i]'));
            return dentroBolha || /\/Character\//i.test(href);
          }) || null;
        }
        return link;
      };
      const linkCanetinha = buscarCanetinhaEm(filtrarLinksPres(presBox)) || (charPresBox !== presBox ? buscarCanetinhaEm(filtrarLinksPres(charPresBox)) : null);
      let balao = null;
      if (linkCanetinha) {
        let atual = linkCanetinha.parentElement;
        let candidatoDireto = null;
        let candidatoBranco = null;
        while (atual && atual !== presBox && atual !== charPresBox && atual !== document.body) {
          if (atual.id !== INTRO_WRAPPER_ID && atual.id !== PRES_WRAPPER_ID) {
            const cls = String(atual.className || "");
            if (/bubble|speech|quote|talk|balloon|statement/i.test(cls)) {
              balao = atual;
              break;
            }
            try {
              if (window.getComputedStyle(atual).backgroundColor === "rgb(255, 255, 255)") {
                candidatoBranco = atual;
              }
            } catch (_) {
            }
            if ((atual.parentElement === presBox || atual.parentElement === charPresBox) && /^(DIV|BLOCKQUOTE|P)$/i.test(atual.tagName)) {
              candidatoDireto = atual;
            }
          }
          atual = atual.parentElement;
        }
        balao = balao || candidatoBranco || candidatoDireto || null;
      }
      if (!balao) {
        const candidatosBolha = Array.from(charPresBox.querySelectorAll("div, blockquote, p")).filter((el) => {
          if (el === presBox || el === charPresBox) return false;
          if (el.id === INTRO_WRAPPER_ID || el.id === PRES_WRAPPER_ID) return false;
          if (el.closest(`#${INTRO_WRAPPER_ID}, #${PRES_WRAPPER_ID}`)) return false;
          const cls = String(el.className || "");
          if (/bubble|speech|quote|talk|balloon|statement/i.test(cls)) return true;
          try {
            const bg = window.getComputedStyle(el).backgroundColor;
            if (bg === "rgb(255, 255, 255)" && limparTexto2(el.textContent)) return true;
          } catch (_) {
          }
          return false;
        });
        balao = candidatosBolha[0] || null;
      }
      let urlTextos = "";
      if (linkCanetinha) {
        const hrefBruto = linkCanetinha.getAttribute("href") || "";
        if (hrefBruto) {
          try {
            urlTextos = new URL(hrefBruto, window.location.origin).href;
          } catch (_) {
            urlTextos = hrefBruto;
          }
        }
      }
      return { balao, linkCanetinha, urlTextos };
    }
    function encontrarApresentacaoOriginal() {
      const ppmContent = document.getElementById("ppm-content") || document.body;
      if (!ppmContent) return null;
      const presBox = ppmContent.querySelector(".charPresBox .characterPresentation") || ppmContent.querySelector(".characterPresentation");
      if (!presBox) return null;
      const declaracao = encontrarDeclaracaoOriginal(presBox);
      const paragrafos = Array.from(presBox.children).filter((el) => el.tagName === "P");
      const listaPs = paragrafos.length > 0 ? paragrafos : Array.from(presBox.querySelectorAll("p")).filter((p) => !p.closest(`#${PRES_WRAPPER_ID}`));
      const pIntro = listaPs.find(
        (p) => p.id !== INTRO_WRAPPER_ID && (!declaracao.balao || !declaracao.balao.contains(p)) && /tem\s+\d+\s+anos|is\s+\d+\s+years\s+old|\best[áa]\s+em\b|\bis\s+in\b|usa\s+tamb[ée]m\s+o\s+nome|also\s+goes\s+by/i.test(
          limparTexto2(p.textContent)
        )
      ) || listaPs.find((p) => p.id !== INTRO_WRAPPER_ID && (!declaracao.balao || !declaracao.balao.contains(p))) || null;
      const pFocus = listaPs.find(
        (p) => p !== pIntro && p.id !== INTRO_WRAPPER_ID && (!declaracao.balao || !declaracao.balao.contains(p)) && !p.closest('[class*="bubble"], [class*="quote"]') && !p.querySelector("img") && (/horas vagas|sucesso profissional|durante suas horas|esfor[çc]a para|free time|spare time|career|professional success/i.test(
          limparTexto2(p.textContent)
        ) || p.querySelectorAll("strong, b").length >= 2)
      ) || null;
      if (!pIntro && !pFocus && !declaracao.balao && !declaracao.urlTextos) return null;
      return {
        container: presBox,
        pIntro,
        pFocus,
        balaoDeclaracao: declaracao.balao,
        linkCanetinha: declaracao.linkCanetinha,
        urlTextos: declaracao.urlTextos
      };
    }
    function dividirSentencasPreservandoLinks(pEl) {
      if (!pEl) return [];
      const sentencas = [];
      let atualWrap = document.createElement("div");
      let emAspas = false;
      const finalizarSentenca = () => {
        const texto = limparTexto2(atualWrap.textContent);
        const html = atualWrap.innerHTML.trim();
        if (texto && html) {
          sentencas.push({ html, text: texto });
        }
        atualWrap = document.createElement("div");
      };
      Array.from(pEl.childNodes).forEach((node) => {
        if (node.nodeType === 3) {
          const str = node.nodeValue || "";
          let buf = "";
          for (let i = 0; i < str.length; i++) {
            const ch = str[i];
            if (ch === '"' || ch === "“" || ch === "”") {
              emAspas = ch === "“" ? true : ch === "”" ? false : !emAspas;
              buf += ch;
              continue;
            }
            buf += ch;
            if (ch === "." && !emAspas) {
              let j = i + 1;
              while (j < str.length && (str[j] === '"' || str[j] === "”")) {
                buf += str[j];
                emAspas = false;
                j++;
                i++;
              }
              if (j >= str.length || /\s/.test(str[j])) {
                atualWrap.appendChild(document.createTextNode(buf));
                finalizarSentenca();
                buf = "";
                while (i + 1 < str.length && /\s/.test(str[i + 1])) {
                  i++;
                }
              }
            }
          }
          if (buf) {
            atualWrap.appendChild(document.createTextNode(buf));
          }
        } else if (node.nodeType === 1) {
          if (node.tagName === "BR") {
            atualWrap.appendChild(document.createTextNode(" "));
          } else {
            atualWrap.appendChild(clonarSemIds(node));
          }
        }
      });
      finalizarSentenca();
      return sentencas;
    }
    function construirIntroAdaptada(pIntro) {
      if (!pIntro) return null;
      const sentencas = dividirSentencasPreservandoLinks(pIntro);
      if (sentencas.length === 0) return null;
      const textoGeral = limparTexto2(pIntro.textContent);
      let pronome = null;
      if (/\bEla\b/i.test(textoGeral)) pronome = "Ela";
      else if (/\bEle\b/i.test(textoGeral)) pronome = "Ele";
      else if (/\bShe\b/i.test(textoGeral)) pronome = "She";
      else if (/\bHe\b/i.test(textoGeral)) pronome = "He";
      const ehIngles = /\byears\s+old\b|\bis\s+in\b|\bhe\s+is\b|\bshe\s+is\b/i.test(textoGeral);
      const conjuncaoE = ehIngles ? "and" : "e";
      const ehIdade = (s) => /tem\s+\d+\s+anos|is\s+\d+\s+years\s+old/i.test(s.text);
      const ehBanda = (s) => /^(?:ele|ela|he|she|they)\s+(?:[ée]|is)\b/i.test(s.text) || /href=["'][^"']*\/Artist\//i.test(s.html);
      const ehApelido = (s) => /usa\s+tamb[ée]m\s+o\s+nome|tamb[ée]m\s+[ée]\s+conhecid|also\s+goes\s+by|also\s+known\s+as/i.test(s.text);
      const ehLocal = (s) => /\best[áa]\s+em\b|\bis\s+in\b|zanzando\s+em|hanging\s+out|viajando|traveling|href=["'][^"']*\/(?:City|Locale)\//i.test(s.html);
      const idxIdade = sentencas.findIndex(ehIdade);
      const idxBanda = sentencas.findIndex((s, i) => i !== idxIdade && ehBanda(s));
      const idxApelido = sentencas.findIndex((s, i) => i !== idxIdade && i !== idxBanda && ehApelido(s));
      const idxLocal = sentencas.findIndex((s, i) => i !== idxIdade && i !== idxBanda && i !== idxApelido && ehLocal(s));
      const usadas = /* @__PURE__ */ new Set();
      const partesFinais = [];
      if (idxIdade !== -1) {
        usadas.add(idxIdade);
        let idadeHtml = sentencas[idxIdade].html;
        if (idxBanda === -1 && idxApelido !== -1) {
          usadas.add(idxApelido);
          const apelidoSemNome = sentencas[idxApelido].html.replace(
            /^.*?\b(usa\s+tamb[ée]m\s+o\s+nome|tamb[ée]m\s+[ée]\s+conhecid|also\s+goes\s+by|also\s+known\s+as)/i,
            "$1"
          );
          idadeHtml = `${idadeHtml.replace(/\.\s*$/, "").trim()} ${conjuncaoE} ${apelidoSemNome}`;
        }
        partesFinais.push(idadeHtml);
      }
      if (idxBanda !== -1) {
        usadas.add(idxBanda);
        let bandaHtml = sentencas[idxBanda].html;
        if (idxApelido !== -1) {
          usadas.add(idxApelido);
          const apelidoSemNome = sentencas[idxApelido].html.replace(
            /^.*?\b(usa\s+tamb[ée]m\s+o\s+nome|tamb[ée]m\s+[ée]\s+conhecid|also\s+goes\s+by|also\s+known\s+as)/i,
            "$1"
          );
          bandaHtml = `${bandaHtml.replace(/\.\s*$/, "").trim()} ${conjuncaoE} ${apelidoSemNome}`;
        }
        partesFinais.push(bandaHtml);
      }
      if (idxApelido !== -1 && !usadas.has(idxApelido)) {
        usadas.add(idxApelido);
        partesFinais.push(sentencas[idxApelido].html);
      }
      if (idxLocal !== -1) {
        usadas.add(idxLocal);
        let localHtml = sentencas[idxLocal].html;
        if (pronome) {
          localHtml = localHtml.replace(
            /^[^<]*?\b(est[áa]\s+em|est[áa]\s+viajando|is\s+in|is\s+traveling|viajando|traveling)\b/i,
            `${pronome} $1`
          );
        }
        localHtml = localHtml.replace(/,\s*(zanzando\s+em|hanging\s+out)/i, " $1");
        partesFinais.push(localHtml);
      }
      sentencas.forEach((s, i) => {
        if (!usadas.has(i)) {
          partesFinais.push(s.html);
        }
      });
      const pAdaptado = document.createElement("p");
      pAdaptado.id = INTRO_WRAPPER_ID;
      pAdaptado.className = "pm-ba-ignore";
      pAdaptado.innerHTML = partesFinais.join(" ");
      return pAdaptado;
    }
    function construirFocosBalao(pres) {
      if (!pres || !pres.pFocus) return null;
      const wrap = document.createElement("div");
      wrap.id = PRES_WRAPPER_ID;
      wrap.className = "pm-ba-ignore";
      const strongs = Array.from(pres.pFocus.querySelectorAll("strong, b")).map((el) => limparTexto2(el.textContent)).filter(Boolean);
      if (strongs.length >= 2) {
        const linhaLivre = document.createElement("div");
        linhaLivre.className = "pm-cp-line";
        const bLivre = document.createElement("strong");
        bLivre.textContent = "Foco de tempo livre:";
        linhaLivre.appendChild(bLivre);
        linhaLivre.appendChild(document.createTextNode(` ${strongs[0]}`));
        const linhaCarreira = document.createElement("div");
        linhaCarreira.className = "pm-cp-line";
        const bCarreira = document.createElement("strong");
        bCarreira.textContent = "Foco de carreira:";
        linhaCarreira.appendChild(bCarreira);
        linhaCarreira.appendChild(document.createTextNode(` ${strongs[1]}`));
        wrap.appendChild(linhaLivre);
        wrap.appendChild(linhaCarreira);
      } else {
        const cloneFocus = clonarSemIds(pres.pFocus);
        const linhaFallback = document.createElement("div");
        linhaFallback.className = "pm-cp-line";
        linhaFallback.innerHTML = cloneFocus.innerHTML;
        wrap.appendChild(linhaFallback);
      }
      return wrap;
    }
    function minusculaInicialFoco(texto) {
      const str = limparTexto2(texto);
      if (!str) return "";
      return str.charAt(0).toLowerCase() + str.slice(1);
    }
    function atualizarTextoFocoNaTela(tipo, textoOpcao) {
      const valorFormatado = minusculaInicialFoco(textoOpcao);
      if (!valorFormatado) return;
      const balaoFocos = document.getElementById(PRES_WRAPPER_ID);
      if (balaoFocos) {
        const linhas = Array.from(balaoFocos.querySelectorAll(".pm-cp-line"));
        const linhaAlvo = tipo === "free" ? linhas[0] : linhas[1];
        if (linhaAlvo) {
          const strongLabel = linhaAlvo.querySelector("strong");
          if (strongLabel) {
            linhaAlvo.textContent = "";
            linhaAlvo.appendChild(strongLabel);
            linhaAlvo.appendChild(document.createTextNode(` ${valorFormatado}`));
          }
        }
      }
      if (presCache && presCache.pFocus) {
        const strongsOrig = presCache.pFocus.querySelectorAll("strong, b");
        const alvoOrig = tipo === "free" ? strongsOrig[0] : strongsOrig[1];
        if (alvoOrig) {
          alvoOrig.textContent = valorFormatado;
        }
      }
    }
    function coletarDadosFormularioFoco(doc, form) {
      const body = new URLSearchParams();
      if (!form) return body;
      form.querySelectorAll("input, select, textarea").forEach((el) => {
        const nome = el.getAttribute("name");
        if (!nome) return;
        const tipo = String(el.getAttribute("type") || "").toLowerCase();
        if ((tipo === "checkbox" || tipo === "radio") && !el.checked) return;
        if (tipo === "submit" || tipo === "button" || tipo === "image") return;
        body.set(nome, el.value || "");
      });
      ["__VIEWSTATE", "__VIEWSTATEGENERATOR", "__EVENTVALIDATION", "__PREVIOUSPAGE"].forEach((nome) => {
        const el = doc.querySelector(`input[name="${nome}"]`);
        if (el) body.set(nome, el.value || "");
      });
      return body;
    }
    function resolverActionFormularioFoco(form, fallbackUrl) {
      const action = form ? form.getAttribute("action") : "";
      if (!action) return fallbackUrl;
      try {
        return new URL(action, fallbackUrl).href;
      } catch (_) {
        return fallbackUrl;
      }
    }
    function verificarSessaoAtivaFoco(res, html) {
      const finalUrl = String(res && res.url || "");
      if (/\/Default\.aspx(?:$|[?#])/i.test(finalUrl) || /Login\.aspx/i.test(finalUrl)) {
        throw new Error("Sessão do Popmundo expirada. Faça login novamente.");
      }
      if (typeof html === "string" && /id=["'][^"']*btnLogin["']|name=["'][^"']*btnLogin["']/i.test(html)) {
        throw new Error("Sessão do Popmundo expirada. Faça login novamente.");
      }
    }
    function extrairEstruturaFoco(doc, urlBase) {
      const ddlFree = doc.querySelector('select[id$="ddlPriorities"], select[name$="$ddlPriorities"]');
      const ddlCareer = doc.querySelector('select[id$="ddlWorkTypes"], select[name$="$ddlWorkTypes"]');
      const ddlExtras = doc.querySelector('select[id$="ddlExtras"], select[name$="$ddlExtras"]');
      const form = ddlFree && ddlFree.closest("form") || ddlCareer && ddlCareer.closest("form") || doc.querySelector("form");
      const boxFree = ddlFree ? ddlFree.closest(".box") : null;
      const boxCareer = ddlCareer ? ddlCareer.closest(".box") : null;
      const submitsForm = form ? Array.from(form.querySelectorAll('input[type="submit"], button[type="submit"]')) : [];
      const btnFree = boxFree && boxFree.querySelector('input[type="submit"], button[type="submit"]') || submitsForm[0] || null;
      const btnCareer = boxCareer && boxCareer.querySelector('input[type="submit"], button[type="submit"]') || submitsForm[1] || submitsForm[0] || null;
      const erros = Array.from(
        doc.querySelectorAll(".error, .notification-error, .notificationError, .validation-summary-errors")
      ).map((el) => limparTexto2(el.textContent)).filter(Boolean);
      return {
        doc,
        form,
        actionUrl: resolverActionFormularioFoco(form, urlBase),
        ddlFree,
        ddlCareer,
        ddlExtras,
        btnFree,
        btnCareer,
        textoErro: erros.join(" ")
      };
    }
    function popularSelectFoco(selectDestino, selectOrigem) {
      if (!selectDestino) return;
      selectDestino.innerHTML = "";
      if (!selectOrigem) {
        selectDestino.style.display = "none";
        return;
      }
      selectDestino.style.display = "";
      Array.from(selectOrigem.options).forEach((optOrig) => {
        const opt = document.createElement("option");
        opt.value = optOrig.value;
        opt.textContent = limparTexto2(optOrig.textContent);
        opt.selected = optOrig.selected;
        selectDestino.appendChild(opt);
      });
    }
    function sincronizarDrawerComDoc(doc, urlBase) {
      const drawer = document.getElementById(FOCO_DRAWER_ID);
      if (!drawer) return null;
      const info = extrairEstruturaFoco(doc, urlBase);
      focoDocCache = doc;
      focoActionUrlCache = info.actionUrl;
      const selFree = drawer.querySelector("#pm-cr-foco-free-select");
      const selCareer = drawer.querySelector("#pm-cr-foco-career-select");
      const selExtras = drawer.querySelector("#pm-cr-foco-extras-select");
      popularSelectFoco(selFree, info.ddlFree);
      popularSelectFoco(selCareer, info.ddlCareer);
      popularSelectFoco(selExtras, info.ddlExtras);
      return info;
    }
    function definirEstadoDrawerCarregando(drawer, carregando, textoStatus = "", corStatus = "#4b5563") {
      if (!drawer) return;
      focoEmRequisicao = carregando;
      drawer.querySelectorAll("select, button").forEach((el) => {
        el.disabled = carregando;
      });
      const statusEl = drawer.querySelector(".pm-cr-foco-status");
      if (statusEl && textoStatus !== null) {
        statusEl.textContent = textoStatus;
        statusEl.style.color = corStatus;
      }
    }
    async function enviarRequisicaoFoco(body) {
      const targetUrl = focoActionUrlCache || focoUrlAtual;
      const res = await fetch(targetUrl, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body: body.toString()
      });
      if (!res.ok) {
        throw new Error(`Falha ao comunicar com o servidor (HTTP ${res.status}).`);
      }
      const html = await res.text();
      verificarSessaoAtivaFoco(res, html);
      return new DOMParser().parseFromString(html, "text/html");
    }
    async function carregarOpcoesFoco(drawer, forcarReload = false) {
      if (!focoUrlAtual || focoEmRequisicao) return;
      if (!forcarReload && focoDocCache) {
        sincronizarDrawerComDoc(focoDocCache, focoUrlAtual);
        definirEstadoDrawerCarregando(drawer, false, "Pronto para alterar.", "#4b5563");
        return;
      }
      definirEstadoDrawerCarregando(drawer, true, "Carregando opções de foco...", "#4b5563");
      try {
        const res = await fetch(focoUrlAtual, { credentials: "include" });
        if (!res.ok) {
          throw new Error(`Falha ao abrir Foco (HTTP ${res.status}).`);
        }
        const html = await res.text();
        verificarSessaoAtivaFoco(res, html);
        const doc = new DOMParser().parseFromString(html, "text/html");
        const info = sincronizarDrawerComDoc(doc, focoUrlAtual);
        if (!info || !info.ddlFree && !info.ddlCareer) {
          throw new Error("Não foi possível localizar as opções na página de Foco.");
        }
        definirEstadoDrawerCarregando(drawer, false, "", "#4b5563");
      } catch (err) {
        definirEstadoDrawerCarregando(drawer, false, err.message || "Erro ao carregar foco.", "#b91c1c");
      }
    }
    function construirDrawerFoco(urlFoco) {
      const drawer = document.createElement("div");
      drawer.id = FOCO_DRAWER_ID;
      drawer.className = "box pm-cr-inline-drawer pm-ba-ignore";
      drawer.style.display = "none";
      const rowFree = document.createElement("div");
      rowFree.className = "pm-cr-foco-row";
      const lblFree = document.createElement("span");
      lblFree.className = "pm-cr-foco-label";
      lblFree.textContent = "Tempo livre:";
      const selFreeWrap = document.createElement("div");
      selFreeWrap.className = "pm-cr-foco-selects";
      const selFree = document.createElement("select");
      selFree.id = "pm-cr-foco-free-select";
      selFreeWrap.appendChild(selFree);
      const btnFreeSave = document.createElement("button");
      btnFreeSave.type = "button";
      btnFreeSave.id = "pm-cr-foco-free-btn";
      btnFreeSave.className = "pm-cr-foco-btn";
      btnFreeSave.textContent = "Salvar";
      btnFreeSave.title = "Salvar foco de tempo livre";
      rowFree.appendChild(lblFree);
      rowFree.appendChild(selFreeWrap);
      rowFree.appendChild(btnFreeSave);
      const rowCareer = document.createElement("div");
      rowCareer.className = "pm-cr-foco-row";
      const lblCareer = document.createElement("span");
      lblCareer.className = "pm-cr-foco-label";
      lblCareer.textContent = "Carreira:";
      const selCareerWrap = document.createElement("div");
      selCareerWrap.className = "pm-cr-foco-selects";
      const selCareer = document.createElement("select");
      selCareer.id = "pm-cr-foco-career-select";
      const selExtras = document.createElement("select");
      selExtras.id = "pm-cr-foco-extras-select";
      selExtras.style.display = "none";
      selCareerWrap.appendChild(selCareer);
      selCareerWrap.appendChild(selExtras);
      const btnCareerSave = document.createElement("button");
      btnCareerSave.type = "button";
      btnCareerSave.id = "pm-cr-foco-career-btn";
      btnCareerSave.className = "pm-cr-foco-btn";
      btnCareerSave.textContent = "Salvar";
      btnCareerSave.title = "Salvar foco de carreira";
      rowCareer.appendChild(lblCareer);
      rowCareer.appendChild(selCareerWrap);
      rowCareer.appendChild(btnCareerSave);
      const footer = document.createElement("div");
      footer.className = "pm-cr-foco-footer";
      const statusEl = document.createElement("span");
      statusEl.className = "pm-cr-foco-status";
      const linkFull = document.createElement("a");
      linkFull.className = "pm-cr-foco-link";
      linkFull.href = urlFoco;
      linkFull.textContent = "Abrir página completa ↗";
      footer.appendChild(statusEl);
      footer.appendChild(linkFull);
      drawer.appendChild(rowFree);
      drawer.appendChild(rowCareer);
      drawer.appendChild(footer);
      selCareer.addEventListener("change", async () => {
        if (!focoDocCache || focoEmRequisicao) return;
        const info = extrairEstruturaFoco(focoDocCache, focoUrlAtual);
        if (!info.ddlCareer || !info.form) return;
        const onchangeAttr = info.ddlCareer.getAttribute("onchange") || "";
        if (!/__doPostBack/i.test(onchangeAttr)) return;
        const matchPb = onchangeAttr.match(/__doPostBack\(\\?['"]([^'"\\]+)\\?['"]\s*,\s*\\?['"]([^'"\\]*)\\?['"]\)/i);
        const target = matchPb ? matchPb[1] : info.ddlCareer.getAttribute("name") || info.ddlCareer.id;
        const arg = matchPb ? matchPb[2] : "";
        const body = coletarDadosFormularioFoco(focoDocCache, info.form);
        const nomeFree = info.ddlFree && (info.ddlFree.getAttribute("name") || info.ddlFree.id);
        const nomeCareer = info.ddlCareer.getAttribute("name") || info.ddlCareer.id;
        if (nomeFree) body.set(nomeFree, selFree.value);
        if (nomeCareer) body.set(nomeCareer, selCareer.value);
        if (target) body.set("__EVENTTARGET", target);
        body.set("__EVENTARGUMENT", arg);
        definirEstadoDrawerCarregando(drawer, true, "Atualizando opções de carreira...", "#4b5563");
        try {
          const novoDoc = await enviarRequisicaoFoco(body);
          sincronizarDrawerComDoc(novoDoc, focoUrlAtual);
          definirEstadoDrawerCarregando(drawer, false, "", "#4b5563");
        } catch (err) {
          definirEstadoDrawerCarregando(drawer, false, err.message || "Falha ao atualizar opções.", "#b91c1c");
        }
      });
      btnFreeSave.addEventListener("click", async () => {
        if (!focoDocCache || focoEmRequisicao) return;
        const info = extrairEstruturaFoco(focoDocCache, focoUrlAtual);
        if (!info.ddlFree || !info.btnFree || !info.form) return;
        const textoSelecionado = selFree.options[selFree.selectedIndex] ? selFree.options[selFree.selectedIndex].textContent : "";
        const body = coletarDadosFormularioFoco(focoDocCache, info.form);
        const nomeFree = info.ddlFree.getAttribute("name") || info.ddlFree.id;
        const nomeCareer = info.ddlCareer && (info.ddlCareer.getAttribute("name") || info.ddlCareer.id);
        const nomeExtras = info.ddlExtras && (info.ddlExtras.getAttribute("name") || info.ddlExtras.id);
        const nomeBtn = info.btnFree.getAttribute("name") || info.btnFree.id;
        if (nomeFree) body.set(nomeFree, selFree.value);
        if (nomeCareer) body.set(nomeCareer, selCareer.value);
        if (nomeExtras && selExtras.style.display !== "none") body.set(nomeExtras, selExtras.value);
        if (nomeBtn) body.set(nomeBtn, info.btnFree.getAttribute("value") || "Selecionar");
        body.set("__EVENTTARGET", "");
        body.set("__EVENTARGUMENT", "");
        definirEstadoDrawerCarregando(drawer, true, "Salvando foco de tempo livre...", "#4b5563");
        try {
          const novoDoc = await enviarRequisicaoFoco(body);
          const novaInfo = sincronizarDrawerComDoc(novoDoc, focoUrlAtual);
          if (novaInfo && novaInfo.textoErro) {
            definirEstadoDrawerCarregando(drawer, false, novaInfo.textoErro, "#b91c1c");
            return;
          }
          atualizarTextoFocoNaTela("free", textoSelecionado);
          definirEstadoDrawerCarregando(drawer, false, "Foco de tempo livre salvo! Atualizando tela...", "#166534");
          window.location.reload();
        } catch (err) {
          definirEstadoDrawerCarregando(drawer, false, err.message || "Erro ao salvar foco.", "#b91c1c");
        }
      });
      btnCareerSave.addEventListener("click", async () => {
        if (!focoDocCache || focoEmRequisicao) return;
        const info = extrairEstruturaFoco(focoDocCache, focoUrlAtual);
        if (!info.ddlCareer || !info.btnCareer || !info.form) return;
        const textoSelecionado = selCareer.options[selCareer.selectedIndex] ? selCareer.options[selCareer.selectedIndex].textContent : "";
        const body = coletarDadosFormularioFoco(focoDocCache, info.form);
        const nomeFree = info.ddlFree && (info.ddlFree.getAttribute("name") || info.ddlFree.id);
        const nomeCareer = info.ddlCareer.getAttribute("name") || info.ddlCareer.id;
        const nomeExtras = info.ddlExtras && (info.ddlExtras.getAttribute("name") || info.ddlExtras.id);
        const nomeBtn = info.btnCareer.getAttribute("name") || info.btnCareer.id;
        if (nomeFree) body.set(nomeFree, selFree.value);
        if (nomeCareer) body.set(nomeCareer, selCareer.value);
        if (nomeExtras && selExtras.style.display !== "none") body.set(nomeExtras, selExtras.value);
        if (nomeBtn) body.set(nomeBtn, info.btnCareer.getAttribute("value") || "Selecionar");
        body.set("__EVENTTARGET", "");
        body.set("__EVENTARGUMENT", "");
        definirEstadoDrawerCarregando(drawer, true, "Salvando foco de carreira...", "#4b5563");
        try {
          const novoDoc = await enviarRequisicaoFoco(body);
          const novaInfo = sincronizarDrawerComDoc(novoDoc, focoUrlAtual);
          if (novaInfo && novaInfo.textoErro) {
            definirEstadoDrawerCarregando(drawer, false, novaInfo.textoErro, "#b91c1c");
            return;
          }
          atualizarTextoFocoNaTela("career", textoSelecionado);
          definirEstadoDrawerCarregando(drawer, false, "Foco de carreira salvo! Atualizando tela...", "#166534");
          window.location.reload();
        } catch (err) {
          definirEstadoDrawerCarregando(drawer, false, err.message || "Erro ao salvar foco.", "#b91c1c");
        }
      });
      return drawer;
    }
    function obterRotuloCurtoAtitude(box, selects) {
      const nomes = selects.map((s) => `${s.getAttribute("name") || ""} ${s.id || ""}`).join(" ");
      if (/ddlAttitudes/i.test(nomes)) return "Atitude";
      if (/ddlTourBusPreference/i.test(nomes)) return "Ônibus de turnê";
      if (/ddlHotelBehaviours/i.test(nomes)) return "Hotel";
      if (/ddlGroupies/i.test(nomes)) return "Groupies";
      if (/ddlDefaultTravelPrimary|ddlDefaultTravelSecondary/i.test(nomes)) return "Transporte padrão";
      if (/ddlArrivalOptions/i.test(nomes)) return "Chegada";
      const h2 = box.querySelector(":scope > h2, h2");
      const titulo = limparTexto2(h2 ? h2.textContent : "");
      return titulo || "Preferência";
    }
    function extrairSecoesAtitude(doc, urlBase) {
      const scope = doc.getElementById("ppm-content") || doc.body;
      if (!scope) return { form: null, actionUrl: urlBase, secoes: [], textoErro: "" };
      const form = scope.querySelector("form") || doc.querySelector("form");
      const boxes = Array.from(scope.querySelectorAll(".box"));
      const secoes = [];
      boxes.forEach((box) => {
        if (box.classList.contains("charPresBox")) return;
        const selects = Array.from(box.querySelectorAll("select")).filter((sel) => sel.closest(".box") === box);
        if (selects.length === 0) return;
        const btnSubmit = box.querySelector('input[type="submit"], button[type="submit"]');
        if (!btnSubmit) return;
        secoes.push({
          rotulo: obterRotuloCurtoAtitude(box, selects),
          selects,
          btnSubmit
        });
      });
      const erros = Array.from(
        doc.querySelectorAll(".error, .notification-error, .notificationError, .validation-summary-errors")
      ).map((el) => limparTexto2(el.textContent)).filter(Boolean);
      return {
        form,
        actionUrl: resolverActionFormularioFoco(form, urlBase),
        secoes,
        textoErro: erros.join(" ")
      };
    }
    function definirEstadoDrawerAtitude(drawer, carregando, textoStatus = "", corStatus = "#4b5563") {
      if (!drawer) return;
      atitudeEmRequisicao = carregando;
      drawer.querySelectorAll("select, button").forEach((el) => {
        el.disabled = carregando;
      });
      const statusEl = drawer.querySelector(".pm-cr-foco-status");
      if (statusEl && textoStatus !== null) {
        statusEl.textContent = textoStatus;
        statusEl.style.color = corStatus;
      }
    }
    async function enviarRequisicaoAtitude(body) {
      const targetUrl = atitudeActionUrlCache || atitudeUrlAtual;
      const res = await fetch(targetUrl, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body: body.toString()
      });
      if (!res.ok) {
        throw new Error(`Falha ao salvar preferência (HTTP ${res.status}).`);
      }
      const html = await res.text();
      verificarSessaoAtivaFoco(res, html);
      return new DOMParser().parseFromString(html, "text/html");
    }
    function renderizarSecoesDrawerAtitude(drawer, doc, urlBase) {
      const rowsContainer = drawer.querySelector(".pm-cr-atitude-rows");
      if (!rowsContainer) return null;
      const info = extrairSecoesAtitude(doc, urlBase);
      atitudeDocCache = doc;
      atitudeActionUrlCache = info.actionUrl;
      rowsContainer.innerHTML = "";
      const mapaSelectsUI = /* @__PURE__ */ new Map();
      info.secoes.forEach((secao) => {
        const row = document.createElement("div");
        row.className = "pm-cr-foco-row";
        const lbl = document.createElement("span");
        lbl.className = "pm-cr-foco-label pm-cr-atitude-label";
        lbl.textContent = `${secao.rotulo}:`;
        const selWrap = document.createElement("div");
        selWrap.className = "pm-cr-foco-selects";
        secao.selects.forEach((selOrig) => {
          const selUI = document.createElement("select");
          const chaveSel = selOrig.getAttribute("name") || selOrig.id;
          popularSelectFoco(selUI, selOrig);
          if (chaveSel) {
            mapaSelectsUI.set(chaveSel, selUI);
          }
          const onchangeAttr = selOrig.getAttribute("onchange") || "";
          if (/__doPostBack/i.test(onchangeAttr)) {
            selUI.addEventListener("change", async () => {
              if (!atitudeDocCache || atitudeEmRequisicao || !info.form) return;
              const matchPb = onchangeAttr.match(/__doPostBack\(\\?['"]([^'"\\]+)\\?['"]\s*,\s*\\?['"]([^'"\\]*)\\?['"]\)/i);
              const target = matchPb ? matchPb[1] : chaveSel;
              const arg = matchPb ? matchPb[2] : "";
              const body = coletarDadosFormularioFoco(atitudeDocCache, info.form);
              mapaSelectsUI.forEach((s, k) => body.set(k, s.value));
              if (target) body.set("__EVENTTARGET", target);
              body.set("__EVENTARGUMENT", arg);
              definirEstadoDrawerAtitude(drawer, true, `Atualizando ${secao.rotulo}...`, "#4b5563");
              try {
                const novoDoc = await enviarRequisicaoAtitude(body);
                renderizarSecoesDrawerAtitude(drawer, novoDoc, atitudeUrlAtual);
                definirEstadoDrawerAtitude(drawer, false, "", "#4b5563");
              } catch (err) {
                definirEstadoDrawerAtitude(drawer, false, err.message || "Erro ao atualizar opções.", "#b91c1c");
              }
            });
          }
          selWrap.appendChild(selUI);
        });
        const btnSave = document.createElement("button");
        btnSave.type = "button";
        btnSave.className = "pm-cr-foco-btn";
        btnSave.textContent = "Salvar";
        btnSave.title = `Salvar ${secao.rotulo}`;
        btnSave.addEventListener("click", async () => {
          if (!atitudeDocCache || atitudeEmRequisicao || !info.form) return;
          const body = coletarDadosFormularioFoco(atitudeDocCache, info.form);
          mapaSelectsUI.forEach((s, k) => body.set(k, s.value));
          const nomeBtn = secao.btnSubmit.getAttribute("name") || secao.btnSubmit.id;
          if (nomeBtn) {
            body.set(nomeBtn, secao.btnSubmit.getAttribute("value") || "Salvar");
          }
          body.set("__EVENTTARGET", "");
          body.set("__EVENTARGUMENT", "");
          definirEstadoDrawerAtitude(drawer, true, `Salvando ${secao.rotulo}...`, "#4b5563");
          try {
            const novoDoc = await enviarRequisicaoAtitude(body);
            const novaInfo = renderizarSecoesDrawerAtitude(drawer, novoDoc, atitudeUrlAtual);
            if (novaInfo && novaInfo.textoErro) {
              definirEstadoDrawerAtitude(drawer, false, novaInfo.textoErro, "#b91c1c");
              return;
            }
            definirEstadoDrawerAtitude(drawer, false, `${secao.rotulo} salvo! Atualizando tela...`, "#166534");
            window.location.reload();
          } catch (err) {
            definirEstadoDrawerAtitude(drawer, false, err.message || `Erro ao salvar ${secao.rotulo}.`, "#b91c1c");
          }
        });
        row.appendChild(lbl);
        row.appendChild(selWrap);
        row.appendChild(btnSave);
        rowsContainer.appendChild(row);
      });
      return info;
    }
    async function carregarOpcoesAtitude(drawer, forcarReload = false) {
      if (!atitudeUrlAtual || atitudeEmRequisicao) return;
      if (!forcarReload && atitudeDocCache) {
        renderizarSecoesDrawerAtitude(drawer, atitudeDocCache, atitudeUrlAtual);
        definirEstadoDrawerAtitude(drawer, false, "Pronto para alterar.", "#4b5563");
        return;
      }
      definirEstadoDrawerAtitude(drawer, true, "Carregando opções de atitude e preferências...", "#4b5563");
      try {
        const res = await fetch(atitudeUrlAtual, { credentials: "include" });
        if (!res.ok) {
          throw new Error(`Falha ao abrir página de atitude (HTTP ${res.status}).`);
        }
        const html = await res.text();
        verificarSessaoAtivaFoco(res, html);
        const doc = new DOMParser().parseFromString(html, "text/html");
        const info = renderizarSecoesDrawerAtitude(drawer, doc, atitudeUrlAtual);
        if (!info || info.secoes.length === 0) {
          throw new Error("Nenhuma opção encontrada na página de Atitude.");
        }
        definirEstadoDrawerAtitude(drawer, false, "", "#4b5563");
      } catch (err) {
        definirEstadoDrawerAtitude(drawer, false, err.message || "Erro ao carregar preferências.", "#b91c1c");
      }
    }
    function construirDrawerAtitude(urlAtitude) {
      const drawer = document.createElement("div");
      drawer.id = ATITUDE_DRAWER_ID;
      drawer.className = "box pm-cr-inline-drawer pm-ba-ignore";
      drawer.style.display = "none";
      const rowsContainer = document.createElement("div");
      rowsContainer.className = "pm-cr-atitude-rows";
      const footer = document.createElement("div");
      footer.className = "pm-cr-foco-footer";
      const statusEl = document.createElement("span");
      statusEl.className = "pm-cr-foco-status";
      const linkFull = document.createElement("a");
      linkFull.className = "pm-cr-foco-link";
      linkFull.href = urlAtitude;
      linkFull.textContent = "Abrir página completa ↗";
      footer.appendChild(statusEl);
      footer.appendChild(linkFull);
      drawer.appendChild(rowsContainer);
      drawer.appendChild(footer);
      return drawer;
    }
    function formatarNivelAtributoClonado(celulaNivel) {
      const clone = clonarSemIds(celulaNivel);
      if (!clone) return document.createElement("span");
      clone.querySelectorAll('a[href*="Scoring"]').forEach((link) => {
        const title = (link.getAttribute("title") || "").trim();
        const match = title.match(/^(\d+)\s*\/\s*\d+/);
        if (!match) return;
        const sufixo = `(${match[1]})`;
        const txt = limparTexto2(link.textContent);
        if (txt && !txt.endsWith(sufixo)) {
          link.textContent = `${txt} ${sufixo}`;
        }
      });
      clone.querySelectorAll('div[class*="rogressBar"]').forEach((barra) => {
        const title = (barra.getAttribute("title") || "").trim();
        const match = title.match(/(-?\d+(?:[.,]\d+)?)\s*%/);
        if (!match) return;
        const inner = Array.from(barra.children).find((ch) => ch.tagName === "DIV");
        if (!inner || inner.querySelector(".pm-ba-pct")) return;
        const span = document.createElement("span");
        span.className = "pm-ba-pct";
        span.style.cssText = "text-align:center;font-weight:400;font-size:smaller;white-space:nowrap;";
        span.textContent = ` ${match[1]}%`;
        inner.appendChild(span);
      });
      return clone;
    }
    function obterRotuloCurtoSecaoAprimorar(box, selects, btnSubmit) {
      const nomes = selects.map((s) => `${s.getAttribute("name") || ""} ${s.id || ""}`).join(" ");
      const h2 = box.querySelector(":scope > h2, h2");
      const titulo = limparTexto2(h2 ? h2.textContent : "");
      const btnTexto = limparTexto2(btnSubmit ? btnSubmit.value || btnSubmit.textContent : "");
      if (/ddlSkills/i.test(nomes) || /habilidades|skills/i.test(titulo)) return "Habilidades";
      if (/song/i.test(nomes) || /m[úu]sicas|songs/i.test(titulo)) return "Músicas";
      if (/recipe/i.test(nomes) || /receita|recipe/i.test(titulo) || /receita|recipe/i.test(btnTexto)) return "Receita";
      return titulo || "Aprimorar";
    }
    function extrairEstruturaAprimorar(doc, urlBase) {
      const scope = doc.getElementById("ppm-content") || doc.body;
      if (!scope) return { form: null, actionUrl: urlBase, xpTexto: "", atributos: [], secoesSelects: [], textoErro: "" };
      const form = scope.querySelector("form") || doc.querySelector("form");
      const tableAttr = doc.getElementById("tableattributes");
      const boxAttr = tableAttr ? tableAttr.closest(".box") : null;
      let xpTexto = "";
      if (tableAttr && tableAttr.previousElementSibling) {
        const prev = tableAttr.previousElementSibling;
        const strong = prev.querySelector("strong");
        const mXp = limparTexto2(prev.textContent).match(/(\d+)\s*(?:xp|pontos?\s+de\s+experi[êe]ncia|experience\s+points)/i);
        if (strong && /^\d+$/.test(limparTexto2(strong.textContent))) {
          xpTexto = limparTexto2(strong.textContent);
        } else if (mXp && mXp[1]) {
          xpTexto = mXp[1];
        }
      }
      const atributos = [];
      if (tableAttr) {
        Array.from(tableAttr.querySelectorAll("tr")).forEach((tr) => {
          if (tr.querySelector("th")) return;
          const tds = Array.from(tr.children).filter((c) => c.tagName === "TD");
          if (tds.length < 2) return;
          const btnBoost = tr.querySelector('input[name$="btnBoostAttribute"], input[type="submit"], button[type="submit"]');
          atributos.push({
            nomeNode: clonarSemIds(tds[0]),
            nivelNode: formatarNivelAtributoClonado(tds[1]),
            custoTexto: tds[2] ? limparTexto2(tds[2].textContent) : "",
            btnBoost
          });
        });
      }
      const secoesSelects = [];
      Array.from(scope.querySelectorAll(".box")).forEach((box) => {
        if (box.classList.contains("charPresBox") || box === boxAttr) return;
        const selects = Array.from(box.querySelectorAll("select")).filter((sel) => sel.closest(".box") === box);
        if (selects.length === 0) return;
        const btnSubmit = box.querySelector('input[type="submit"], button[type="submit"]');
        if (!btnSubmit) return;
        const rotulo = obterRotuloCurtoSecaoAprimorar(box, selects, btnSubmit);
        const btnLabelRaw = limparTexto2(btnSubmit.getAttribute("value") || btnSubmit.textContent || "Aprimorar");
        const textoBotao = /receita|recipe/i.test(btnLabelRaw) ? btnLabelRaw : "Aprimorar";
        secoesSelects.push({
          rotulo,
          selects,
          btnSubmit,
          textoBotao
        });
      });
      const erros = Array.from(
        doc.querySelectorAll(".error, .notification-error, .notificationError, .validation-summary-errors")
      ).map((el) => limparTexto2(el.textContent)).filter(Boolean);
      return {
        form,
        actionUrl: resolverActionFormularioFoco(form, urlBase),
        xpTexto,
        atributos,
        secoesSelects,
        textoErro: erros.join(" ")
      };
    }
    function definirEstadoDrawerAprimorar(drawer, carregando, textoStatus = "", corStatus = "#4b5563") {
      if (!drawer) return;
      aprimorarEmRequisicao = carregando;
      drawer.querySelectorAll("select, button").forEach((el) => {
        el.disabled = carregando;
      });
      const statusEl = drawer.querySelector(".pm-cr-foco-status");
      if (statusEl && textoStatus !== null) {
        statusEl.textContent = textoStatus;
        statusEl.style.color = corStatus;
      }
    }
    async function enviarRequisicaoAprimorar(body) {
      const targetUrl = aprimorarActionUrlCache || aprimorarUrlAtual;
      const res = await fetch(targetUrl, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body: body.toString()
      });
      if (!res.ok) {
        throw new Error(`Falha ao enviar aprimoramento (HTTP ${res.status}).`);
      }
      const html = await res.text();
      verificarSessaoAtivaFoco(res, html);
      return new DOMParser().parseFromString(html, "text/html");
    }
    function renderizarDrawerAprimorar(drawer, doc, urlBase) {
      const corpoContainer = drawer.querySelector(".pm-cr-aprimorar-body");
      if (!corpoContainer) return null;
      const info = extrairEstruturaAprimorar(doc, urlBase);
      aprimorarDocCache = doc;
      aprimorarActionUrlCache = info.actionUrl;
      corpoContainer.innerHTML = "";
      const mapaSelectsUI = /* @__PURE__ */ new Map();
      if (info.xpTexto) {
        const xpBar = document.createElement("div");
        xpBar.className = "pm-cr-aprimorar-xp";
        xpBar.innerHTML = `<strong>XP disponível:</strong> ${info.xpTexto}`;
        corpoContainer.appendChild(xpBar);
      }
      if (info.atributos.length > 0) {
        const table = document.createElement("table");
        table.className = "pm-cr-attr-table";
        const thead = document.createElement("thead");
        thead.innerHTML = "<tr><th>Atributo</th><th>Nível</th><th>Custo</th><th></th></tr>";
        table.appendChild(thead);
        const tbody = document.createElement("tbody");
        info.atributos.forEach((attr) => {
          const tr = document.createElement("tr");
          const tdNome = document.createElement("td");
          while (attr.nomeNode.firstChild) tdNome.appendChild(attr.nomeNode.firstChild);
          const tdNivel = document.createElement("td");
          while (attr.nivelNode.firstChild) tdNivel.appendChild(attr.nivelNode.firstChild);
          const tdCusto = document.createElement("td");
          tdCusto.textContent = attr.custoTexto;
          const tdAcao = document.createElement("td");
          tdAcao.className = "pm-cr-attr-action";
          if (attr.btnBoost && info.form) {
            const btnAttr = document.createElement("button");
            btnAttr.type = "button";
            btnAttr.className = "pm-cr-foco-btn";
            btnAttr.textContent = limparTexto2(attr.btnBoost.getAttribute("value") || "Aprimorar");
            btnAttr.addEventListener("click", async () => {
              if (!aprimorarDocCache || aprimorarEmRequisicao) return;
              const body = coletarDadosFormularioFoco(aprimorarDocCache, info.form);
              mapaSelectsUI.forEach((s, k) => body.set(k, s.value));
              const nomeBtn = attr.btnBoost.getAttribute("name") || attr.btnBoost.id;
              const onclickBtn = attr.btnBoost.getAttribute("onclick") || "";
              if (nomeBtn) {
                body.set(nomeBtn, attr.btnBoost.getAttribute("value") || "Aprimorar");
                body.set("__EVENTTARGET", "");
                body.set("__EVENTARGUMENT", "");
              } else if (/__doPostBack/i.test(onclickBtn)) {
                const matchPb = onclickBtn.match(/__doPostBack\(\\?['"]([^'"\\]+)\\?['"]\s*,\s*\\?['"]([^'"\\]*)\\?['"]\)/i);
                if (matchPb) {
                  body.set("__EVENTTARGET", matchPb[1]);
                  body.set("__EVENTARGUMENT", matchPb[2] || "");
                }
              }
              definirEstadoDrawerAprimorar(drawer, true, "Aprimorando atributo...", "#4b5563");
              try {
                const novoDoc = await enviarRequisicaoAprimorar(body);
                const novaInfo = renderizarDrawerAprimorar(drawer, novoDoc, aprimorarUrlAtual);
                if (novaInfo && novaInfo.textoErro) {
                  definirEstadoDrawerAprimorar(drawer, false, novaInfo.textoErro, "#b91c1c");
                  return;
                }
                definirEstadoDrawerAprimorar(drawer, false, "Atributo aprimorado! Atualizando tela...", "#166534");
                window.location.reload();
              } catch (err) {
                definirEstadoDrawerAprimorar(drawer, false, err.message || "Erro ao aprimorar atributo.", "#b91c1c");
              }
            });
            tdAcao.appendChild(btnAttr);
          }
          tr.appendChild(tdNome);
          tr.appendChild(tdNivel);
          tr.appendChild(tdCusto);
          tr.appendChild(tdAcao);
          tbody.appendChild(tr);
        });
        table.appendChild(tbody);
        corpoContainer.appendChild(table);
      }
      info.secoesSelects.forEach((secao) => {
        const row = document.createElement("div");
        row.className = "pm-cr-foco-row";
        const lbl = document.createElement("span");
        lbl.className = "pm-cr-foco-label pm-cr-atitude-label";
        lbl.textContent = `${secao.rotulo}:`;
        const selWrap = document.createElement("div");
        selWrap.className = "pm-cr-foco-selects";
        secao.selects.forEach((selOrig) => {
          const selUI = document.createElement("select");
          const chaveSel = selOrig.getAttribute("name") || selOrig.id;
          popularSelectFoco(selUI, selOrig);
          if (chaveSel) {
            mapaSelectsUI.set(chaveSel, selUI);
          }
          const onchangeAttr = selOrig.getAttribute("onchange") || "";
          if (/__doPostBack/i.test(onchangeAttr)) {
            selUI.addEventListener("change", async () => {
              if (!aprimorarDocCache || aprimorarEmRequisicao || !info.form) return;
              const matchPb = onchangeAttr.match(/__doPostBack\(\\?['"]([^'"\\]+)\\?['"]\s*,\s*\\?['"]([^'"\\]*)\\?['"]\)/i);
              const target = matchPb ? matchPb[1] : chaveSel;
              const arg = matchPb ? matchPb[2] : "";
              const body = coletarDadosFormularioFoco(aprimorarDocCache, info.form);
              mapaSelectsUI.forEach((s, k) => body.set(k, s.value));
              if (target) body.set("__EVENTTARGET", target);
              body.set("__EVENTARGUMENT", arg);
              definirEstadoDrawerAprimorar(drawer, true, `Atualizando ${secao.rotulo}...`, "#4b5563");
              try {
                const novoDoc = await enviarRequisicaoAprimorar(body);
                renderizarDrawerAprimorar(drawer, novoDoc, aprimorarUrlAtual);
                definirEstadoDrawerAprimorar(drawer, false, "", "#4b5563");
              } catch (err) {
                definirEstadoDrawerAprimorar(drawer, false, err.message || "Erro ao atualizar opções.", "#b91c1c");
              }
            });
          }
          selWrap.appendChild(selUI);
        });
        const btnSecao = document.createElement("button");
        btnSecao.type = "button";
        btnSecao.className = "pm-cr-foco-btn";
        btnSecao.textContent = secao.textoBotao;
        btnSecao.title = secao.textoBotao;
        btnSecao.addEventListener("click", async () => {
          if (!aprimorarDocCache || aprimorarEmRequisicao || !info.form) return;
          const body = coletarDadosFormularioFoco(aprimorarDocCache, info.form);
          mapaSelectsUI.forEach((s, k) => body.set(k, s.value));
          const nomeBtn = secao.btnSubmit.getAttribute("name") || secao.btnSubmit.id;
          if (nomeBtn) {
            body.set(nomeBtn, secao.btnSubmit.getAttribute("value") || secao.textoBotao);
          }
          body.set("__EVENTTARGET", "");
          body.set("__EVENTARGUMENT", "");
          definirEstadoDrawerAprimorar(drawer, true, `Processando ${secao.rotulo}...`, "#4b5563");
          try {
            const novoDoc = await enviarRequisicaoAprimorar(body);
            const novaInfo = renderizarDrawerAprimorar(drawer, novoDoc, aprimorarUrlAtual);
            if (novaInfo && novaInfo.textoErro) {
              definirEstadoDrawerAprimorar(drawer, false, novaInfo.textoErro, "#b91c1c");
              return;
            }
            definirEstadoDrawerAprimorar(drawer, false, `${secao.rotulo} atualizado! Atualizando tela...`, "#166534");
            window.location.reload();
          } catch (err) {
            definirEstadoDrawerAprimorar(drawer, false, err.message || `Erro em ${secao.rotulo}.`, "#b91c1c");
          }
        });
        row.appendChild(lbl);
        row.appendChild(selWrap);
        row.appendChild(btnSecao);
        corpoContainer.appendChild(row);
      });
      return info;
    }
    async function carregarOpcoesAprimorar(drawer, forcarReload = false) {
      if (!aprimorarUrlAtual || aprimorarEmRequisicao) return;
      if (!forcarReload && aprimorarDocCache) {
        renderizarDrawerAprimorar(drawer, aprimorarDocCache, aprimorarUrlAtual);
        definirEstadoDrawerAprimorar(drawer, false, "Pronto para aprimorar.", "#4b5563");
        return;
      }
      definirEstadoDrawerAprimorar(drawer, true, "Carregando opções de aprimoramento...", "#4b5563");
      try {
        const res = await fetch(aprimorarUrlAtual, { credentials: "include" });
        if (!res.ok) {
          throw new Error(`Falha ao abrir página Aprimorar (HTTP ${res.status}).`);
        }
        const html = await res.text();
        verificarSessaoAtivaFoco(res, html);
        const doc = new DOMParser().parseFromString(html, "text/html");
        const info = renderizarDrawerAprimorar(drawer, doc, aprimorarUrlAtual);
        if (!info || info.atributos.length === 0 && info.secoesSelects.length === 0) {
          throw new Error("Nenhuma opção encontrada na página Aprimorar.");
        }
        definirEstadoDrawerAprimorar(drawer, false, "", "#4b5563");
      } catch (err) {
        definirEstadoDrawerAprimorar(drawer, false, err.message || "Erro ao carregar página Aprimorar.", "#b91c1c");
      }
    }
    function construirDrawerAprimorar(urlAprimorar) {
      const drawer = document.createElement("div");
      drawer.id = APRIMORAR_DRAWER_ID;
      drawer.className = "box pm-cr-inline-drawer pm-ba-ignore";
      drawer.style.display = "none";
      const corpoContainer = document.createElement("div");
      corpoContainer.className = "pm-cr-aprimorar-body";
      const footer = document.createElement("div");
      footer.className = "pm-cr-foco-footer";
      const statusEl = document.createElement("span");
      statusEl.className = "pm-cr-foco-status";
      const linkFull = document.createElement("a");
      linkFull.className = "pm-cr-foco-link";
      linkFull.href = urlAprimorar;
      linkFull.textContent = "Abrir página completa ↗";
      footer.appendChild(statusEl);
      footer.appendChild(linkFull);
      drawer.appendChild(corpoContainer);
      drawer.appendChild(footer);
      return drawer;
    }
    const FALLBACK_BBCODE_POR_ROTULO = [
      [/^negrito$|^bold$/i, "[b]", "[/b]"],
      [/^it[áa]lico$|^italic$/i, "[i]", "[/i]"],
      [/^sublinhado$|^underline$/i, "[u]", "[/u]"],
      [/^quebra$|^break$|^line\s*break$/i, "[br]", ""],
      [/^r[ée]gua\s+horizontal$|^horizontal\s+rule$|^rule$/i, "[hr]", ""],
      [/^cita[çc][ãa]o$|^quote$/i, "[quote]", "[/quote]"],
      [/^fixo$|^fixed$|^monospace/i, "[fixed]", "[/fixed]"],
      [/^texto\s+oculto$|^spoiler$|^hidden\s*text$/i, "[spoiler]", "[/spoiler]"],
      [/^link\s+em\s+imagem$|^image\s+link$/i, "[url=https://][img]", "[/img][/url]"],
      [/^link$|^url$/i, "[url=https://]", "[/url]"],
      [/^imagem$|^image$/i, "[img]", "[/img]"],
      [/^artista$|^artist$/i, "[artistid= name=]", ""],
      [/^blog$/i, "[blogid= name=]", ""],
      [/^atividade$|^activity$/i, "[activityid= name=]", ""],
      [/^personagem$|^character$/i, "[charid= name=]", ""],
      [/^cidade$|^city$/i, "[cityid= name=]", ""],
      [/^companhia$|^company$/i, "[companyid= name=]", ""],
      [/^competi[çc][ãa]o$|^competition$/i, "[competitionid= name=]", ""],
      [/^local$|^locale$/i, "[localeid= name=]", ""],
      [/^mensagem$|^message$/i, "[messageid= name=]", ""],
      [/^disco$|^record$|^album$/i, "[recordid= name=]", ""],
      [/^can[çc][ãa]o$|^song$/i, "[songid= name=]", ""],
      [/^clube\s+social$|^social\s+club$|^club$/i, "[clubid= name=]", ""],
      [/^casamento$|^marriage$/i, "[marriageid= name=]", ""],
      [/^artigo$|^article$/i, "[articleid= name=]", ""]
    ];
    const FALLBACK_EMOJI_POR_CHAVE = [
      [/wink/i, ";)"],
      [/grin|bigsmile|happy/i, ":D"],
      [/cool|sunglass/i, "8)"],
      [/kiss|heart/i, ":*"],
      [/neutral|straight/i, ":|"],
      [/confus|unsure|slant/i, ":/"],
      [/sad|frown/i, ":("],
      [/laugh|lol|xd/i, ":))"],
      [/cry|tear/i, ";("],
      [/angry|mad/i, ":@"],
      [/roll|eye/i, "8|"],
      [/blush|shy|red/i, ":$"],
      [/sleep|tired|zzz/i, "|-)"],
      [/evil|devil/i, ">:)"],
      [/grimace|tooth|teeth|eek/i, ":E"],
      [/tongue|razz/i, ":P"],
      [/smile/i, ":)"]
    ];
    function inserirTextoNoTextarea(textarea, abertura, fechamento = "") {
      if (!textarea) return;
      const start = typeof textarea.selectionStart === "number" ? textarea.selectionStart : textarea.value.length;
      const end = typeof textarea.selectionEnd === "number" ? textarea.selectionEnd : textarea.value.length;
      const scrollTop = textarea.scrollTop;
      const antes = textarea.value.slice(0, start);
      const selecionado = textarea.value.slice(start, end);
      const depois = textarea.value.slice(end);
      const insercao = fechamento ? `${abertura}${selecionado}${fechamento}` : abertura;
      textarea.value = `${antes}${insercao}${depois}`;
      if (fechamento) {
        const novoPos = selecionado ? start + insercao.length : start + abertura.length;
        textarea.selectionStart = novoPos;
        textarea.selectionEnd = novoPos;
      } else {
        const novoPos = start + insercao.length;
        textarea.selectionStart = novoPos;
        textarea.selectionEnd = novoPos;
      }
      textarea.scrollTop = scrollTop;
      textarea.focus();
      textarea.dispatchEvent(new Event("input", { bubbles: true }));
    }
    function extrairLiteraisTexto(codigo) {
      const literais = [];
      if (!codigo) return literais;
      const rx = /(['"])((?:\\.|(?!\1).)*)\1/g;
      let m;
      while ((m = rx.exec(codigo)) !== null) {
        const val = m[2].replace(/\\(['"\\])/g, "$1");
        literais.push(val);
      }
      return literais;
    }
    function resolverInsercaoToolbar(el, ehEmoji, rotulo) {
      const dataOpen = el.getAttribute("data-open") || el.getAttribute("data-tag") || el.getAttribute("data-bbcode") || "";
      const dataClose = el.getAttribute("data-close") || "";
      const dataSmiley = el.getAttribute("data-smiley") || el.getAttribute("data-insert") || "";
      if (dataOpen) return { open: dataOpen, close: dataClose };
      if (dataSmiley) return { open: dataSmiley, close: "" };
      const handlerStr = `${el.getAttribute("onclick") || ""} ${el.getAttribute("href") || ""}`;
      const literais = extrairLiteraisTexto(handlerStr);
      if (!ehEmoji) {
        const tags = literais.filter((s) => /^\[[^\]]+\]$/.test(s.trim()) || /\[[^\]]+\]/.test(s));
        if (tags.length >= 2) {
          return { open: tags[0], close: tags[1] };
        }
        if (tags.length === 1) {
          const t = tags[0];
          if (/^\[[a-z]+\]$/i.test(t) && !/^\[(?:br|hr)\]$/i.test(t)) {
            return { open: t, close: t.replace(/^\[/, "[/") };
          }
          return { open: t, close: "" };
        }
        const rotuloLimpo = limparTexto2(rotulo);
        for (const [rx, open, close] of FALLBACK_BBCODE_POR_ROTULO) {
          if (rx.test(rotuloLimpo)) {
            return { open, close };
          }
        }
        return null;
      }
      const smileysHandler = literais.filter((s) => {
        const t = s.trim();
        if (!t || t.length > 10) return false;
        if (/^(?:ctl\d+|txt|btn|void|return|false|true|javascript)/i.test(t)) return false;
        return /[:;8x=|>\(\)\[\]\*\-\/]/i.test(t);
      });
      if (smileysHandler.length > 0) {
        return { open: ` ${smileysHandler[0].trim()} `, close: "" };
      }
      const img = el.tagName === "IMG" ? el : el.querySelector("img");
      const altTitle = limparTexto2(
        el.getAttribute("title") || el.getAttribute("alt") || (img ? img.getAttribute("alt") || img.getAttribute("title") || "" : "")
      );
      if (altTitle && altTitle.length <= 8 && /[:;8x=|>\(\)\*\-\/]/i.test(altTitle)) {
        return { open: ` ${altTitle} `, close: "" };
      }
      const chaveSrc = `${altTitle} ${img ? img.getAttribute("src") || "" : ""}`;
      for (const [rx, code] of FALLBACK_EMOJI_POR_CHAVE) {
        if (rx.test(chaveSrc)) {
          return { open: ` ${code} `, close: "" };
        }
      }
      return altTitle ? { open: ` ${altTitle} `, close: "" } : { open: " :) ", close: "" };
    }
    function normalizarTextoSeguro(str) {
      return String(str || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    }
    function renderizarPreviewBBCodeFallback(texto) {
      let html = normalizarTextoSeguro(texto || "");
      html = html.replace(/\[hr\]/gi, '<hr style="border:0;border-top:1px solid #d1d5db;margin:6px 0;">').replace(/\[br\]/gi, "<br>").replace(/\[b\]([\s\S]*?)\[\/b\]/gi, "<strong>$1</strong>").replace(/\[i\]([\s\S]*?)\[\/i\]/gi, "<em>$1</em>").replace(/\[u\]([\s\S]*?)\[\/u\]/gi, '<span style="text-decoration:underline;">$1</span>').replace(/\[fixed\]([\s\S]*?)\[\/fixed\]/gi, '<code style="font-family:monospace;">$1</code>').replace(/\[quote\]([\s\S]*?)\[\/quote\]/gi, "<blockquote>$1</blockquote>").replace(/\[spoiler\]([\s\S]*?)\[\/spoiler\]/gi, '<span style="background:#d1d5db;color:#111827;padding:0 3px;border-radius:2px;">$1</span>').replace(/\[url=([^\]]+)\]([\s\S]*?)\[\/url\]/gi, '<a href="$1" target="_blank" rel="noopener noreferrer">$2</a>').replace(/\[img\]([\s\S]*?)\[\/img\]/gi, '<img src="$1" alt="imagem" style="max-width:100%;">').replace(/\[(artistid|charid|characterid|cityid|localeid|blogid|activityid|companyid|competitionid|messageid|recordid|songid|clubid|marriageid|articleid)=([^\s\]]+)\s+name=([^\]]+)\]/gi, "<strong>$3</strong>").replace(/\r?\n/g, "<br>");
      return html || "<em>(Vazio)</em>";
    }
    function extrairDadosCaixaTexto(box, tipoPadrao) {
      if (!box) return null;
      const h2 = box.querySelector("h2");
      const tituloBruto = h2 ? h2.textContent : tipoPadrao === "declaracao" ? "Declaração pública" : "Trivialidades";
      const temEstrela = Boolean(
        h2 && (/\bstar\b|★|☆/i.test(tituloBruto || "") || h2.querySelector('img[alt*="star" i], img[src*="star" i], [class*="star" i]'))
      );
      const tituloLimpo = limparTexto2(
        String(tituloBruto || "").replace(/\s*(?:★|☆|\bstar\b)\s*$/i, "")
      );
      const titulo = tituloLimpo || (tipoPadrao === "declaracao" ? "Declaração pública" : "Trivialidades");
      const textarea = box.querySelector("textarea");
      if (!textarea) return null;
      const nameTextarea = textarea.getAttribute("name") || textarea.id || "";
      const valorAtual = textarea.value || "";
      const paragrafosIntro = Array.from(box.querySelectorAll("p")).filter(
        (p) => !p.querySelector("textarea, input, button") && !/caracteres\s+restantes|remaining|characters\s+left/i.test(limparTexto2(p.textContent))
      );
      const descricao = paragrafosIntro.length > 0 ? limparTexto2(paragrafosIntro[0].textContent) : "";
      let maxChars = parseInt(textarea.getAttribute("maxlength") || "", 10);
      if (!Number.isFinite(maxChars) || maxChars <= 0) {
        const textoBox = limparTexto2(box.textContent);
        const matchRest = textoBox.match(/(?:caracteres\s+restantes|characters\s+remaining|remaining\s+characters)\s*:\s*(-?\d+)/i);
        if (matchRest) {
          const restante = parseInt(matchRest[1], 10);
          const maxMatch = textoBox.match(/\b(100|1000|2000|500)\b/);
          if (maxMatch) {
            maxChars = parseInt(maxMatch[1], 10);
          } else if (Number.isFinite(restante)) {
            maxChars = valorAtual.length + restante;
          }
        }
      }
      if (!Number.isFinite(maxChars) || maxChars <= 0) {
        maxChars = tipoPadrao === "declaracao" ? 100 : 1e3;
      }
      const botoesSubmit = Array.from(box.querySelectorAll('input[type="submit"], button[type="submit"], a[onclick*="__doPostBack"], a[href*="__doPostBack"]'));
      const btnPreview = botoesSubmit.find((b) => {
        const meta = `${b.id || ""} ${b.getAttribute("name") || ""} ${b.getAttribute("value") || ""} ${limparTexto2(b.textContent)}`;
        return /preview|visualiz/i.test(meta);
      }) || null;
      const submitsSalvar = botoesSubmit.filter((b) => b !== btnPreview);
      const btnSalvar = submitsSalvar[submitsSalvar.length - 1] || null;
      const botoesBBCode = [];
      const botoesEmoji = [];
      const vistos = /* @__PURE__ */ new Set();
      const candidatosToolbar = Array.from(box.querySelectorAll('input[type="button"], input[type="image"], button[type="button"], a'));
      candidatosToolbar.forEach((el) => {
        if (el === btnSalvar || el === btnPreview) return;
        if (paragrafosIntro.some((p) => p.contains(el))) return;
        if (el.closest('div[id*="preview" i], div[class*="preview" i]')) return;
        const img = el.tagName === "IMG" ? el : el.querySelector("img");
        const href = el.getAttribute("href") || "";
        const onclick = el.getAttribute("onclick") || "";
        const ehLinkNavegacaoPura = el.tagName === "A" && href && !/^javascript:/i.test(href) && !/__doPostBack|insert|bb|smiley|emoticon|tag/i.test(onclick) && !img;
        if (ehLinkNavegacaoPura) return;
        if (el.tagName === "INPUT" && el.type === "image") {
          const acao2 = resolverInsercaoToolbar(el, true, "");
          if (acao2 && !vistos.has(el)) {
            vistos.add(el);
            botoesEmoji.push({ el, imgSrc: el.getAttribute("src") || "", alt: el.getAttribute("alt") || el.getAttribute("title") || "", acao: acao2 });
          }
          return;
        }
        if (img && (!limparTexto2(el.textContent) || el.tagName === "A")) {
          const src = img.getAttribute("src") || "";
          if (/preview|visualiz|glasses|eye/i.test(`${src} ${el.id || ""}`)) return;
          const acao2 = resolverInsercaoToolbar(el, true, "");
          if (acao2 && !vistos.has(el)) {
            vistos.add(el);
            botoesEmoji.push({
              el,
              imgSrc: src,
              alt: img.getAttribute("alt") || img.getAttribute("title") || el.getAttribute("title") || "",
              acao: acao2
            });
          }
          return;
        }
        const rotulo = limparTexto2(el.tagName === "INPUT" ? el.getAttribute("value") || "" : el.textContent);
        if (!rotulo) return;
        const acao = resolverInsercaoToolbar(el, false, rotulo);
        if (acao && !vistos.has(el)) {
          vistos.add(el);
          botoesBBCode.push({ el, rotulo, title: el.getAttribute("title") || rotulo, acao });
        }
      });
      let previewHtml = "";
      const previewEl = Array.from(box.querySelectorAll("div, p, blockquote")).find((el) => {
        if (el === h2 || paragrafosIntro.includes(el)) return false;
        if (el.contains(textarea)) return false;
        const meta = `${el.id || ""} ${el.className || ""}`;
        if (/preview|visualiz/i.test(meta) && !el.querySelector('textarea, input[type="submit"], button[type="submit"]')) {
          return Boolean(limparTexto2(el.textContent) || el.querySelector("img, hr"));
        }
        return false;
      }) || null;
      if (previewEl) {
        const clonePrev = clonarSemIds(previewEl);
        previewHtml = clonePrev.innerHTML;
      }
      return {
        box,
        titulo,
        temEstrela,
        descricao,
        textarea,
        nameTextarea,
        valorAtual,
        maxChars,
        btnSalvar,
        btnPreview,
        botoesBBCode,
        botoesEmoji,
        previewHtml
      };
    }
    function extrairEstruturaTextos(doc, urlBase) {
      const escopo = doc.getElementById("ppm-content") || doc.body;
      const boxesComTextarea = Array.from(escopo.querySelectorAll(".box")).filter((b) => b.querySelector("textarea"));
      let boxDecl = boxesComTextarea.find((b) => {
        const h2 = limparTexto2((b.querySelector("h2") || {}).textContent || "");
        const ta = b.querySelector("textarea");
        const meta = `${h2} ${ta && (ta.id || ta.getAttribute("name")) || ""}`;
        return /declara|statement|public|speech|status/i.test(meta);
      }) || boxesComTextarea[0] || null;
      let boxTriv = boxesComTextarea.find((b) => {
        if (b === boxDecl) return false;
        const h2 = limparTexto2((b.querySelector("h2") || {}).textContent || "");
        const ta = b.querySelector("textarea");
        const meta = `${h2} ${ta && (ta.id || ta.getAttribute("name")) || ""}`;
        return /trivial|trivia|misc|bio/i.test(meta);
      }) || boxesComTextarea.find((b) => b !== boxDecl) || null;
      if (!boxDecl && boxesComTextarea.length > 0) boxDecl = boxesComTextarea[0];
      if (!boxTriv && boxesComTextarea.length > 1) boxTriv = boxesComTextarea[1];
      const form = boxDecl && boxDecl.closest("form") || boxTriv && boxTriv.closest("form") || doc.querySelector("form");
      const erros = Array.from(
        doc.querySelectorAll(".error, .notification-error, .notificationError, .validation-summary-errors")
      ).map((el) => limparTexto2(el.textContent)).filter(Boolean);
      return {
        doc,
        form,
        actionUrl: resolverActionFormularioFoco(form, urlBase),
        declaracao: extrairDadosCaixaTexto(boxDecl, "declaracao"),
        trivialidades: extrairDadosCaixaTexto(boxTriv, "trivialidades"),
        textoErro: erros.join(" ")
      };
    }
    function definirEstadoDrawerTextos(drawer, carregando, textoStatus = "", corStatus = "#4b5563") {
      if (!drawer) return;
      textosEmRequisicao = carregando;
      drawer.querySelectorAll("button, textarea").forEach((el) => {
        el.disabled = carregando;
      });
      const statusEl = drawer.querySelector(".pm-cr-foco-status");
      if (statusEl && textoStatus !== null) {
        statusEl.textContent = textoStatus;
        statusEl.style.color = corStatus;
      }
    }
    async function enviarRequisicaoTextos(body) {
      const targetUrl = textosActionUrlCache || textosUrlAtual;
      const res = await fetch(targetUrl, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body: body.toString()
      });
      if (!res.ok) {
        throw new Error(`Falha ao comunicar com o servidor (HTTP ${res.status}).`);
      }
      const html = await res.text();
      verificarSessaoAtivaFoco(res, html);
      return new DOMParser().parseFromString(html, "text/html");
    }
    function aplicarTriggerBotaoPostback(body, btnEl, fallbackLabel) {
      if (!btnEl) return;
      const nomeBtn = btnEl.getAttribute("name");
      const onclickBtn = btnEl.getAttribute("onclick") || "";
      const hrefBtn = btnEl.getAttribute("href") || "";
      const handlerPb = `${onclickBtn} ${hrefBtn}`;
      if (nomeBtn && btnEl.tagName !== "A") {
        body.set(nomeBtn, btnEl.getAttribute("value") || fallbackLabel || "");
        body.set("__EVENTTARGET", "");
        body.set("__EVENTARGUMENT", "");
        return;
      }
      if (/__doPostBack/i.test(handlerPb)) {
        const matchPb = handlerPb.match(/__doPostBack\(\\?['"]([^'"\\]+)\\?['"]\s*,\s*\\?['"]([^'"\\]*)\\?['"]\)/i);
        if (matchPb) {
          body.set("__EVENTTARGET", matchPb[1]);
          body.set("__EVENTARGUMENT", matchPb[2] || "");
          return;
        }
      }
      if (btnEl.id) {
        body.set("__EVENTTARGET", btnEl.id.replace(/_/g, "$"));
        body.set("__EVENTARGUMENT", "");
      }
    }
    function atualizarTextoDeclaracaoNaTela(novoTexto) {
      if (!presCache || !presCache.balaoDeclaracao) return;
      const balao = presCache.balaoDeclaracao;
      const textoLimpo = String(novoTexto || "").trim();
      const link = presCache.linkCanetinha;
      if (!link) return;
      const filhos = Array.from(balao.childNodes);
      let atualizou = false;
      filhos.forEach((node) => {
        if (node.nodeType === 3 && limparTexto2(node.nodeValue)) {
          if (!atualizou) {
            node.nodeValue = textoLimpo ? `${textoLimpo} ` : "";
            atualizou = true;
          } else {
            node.nodeValue = "";
          }
        }
      });
      if (!atualizou && textoLimpo) {
        balao.insertBefore(document.createTextNode(`${textoLimpo} `), link);
      }
    }
    const SVGS_MONOCROMATICOS = {
      estrela: '<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor" aria-hidden="true"><path d="M12 2.5l2.93 5.94 6.56.95-4.74 4.62 1.12 6.53L12 17.45l-5.87 3.09 1.12-6.53L2.51 9.39l6.56-.95L12 2.5z"/></svg>',
      blog: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="14" y2="17"/></svg>',
      diario: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/><line x1="9" y1="7" x2="16" y2="7"/><line x1="9" y1="11" x2="14" y2="11"/></svg>',
      interacoes: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="3"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a3 3 0 0 1 0 5.75"/></svg>',
      rastros: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 10c0 6-9 12-9 12s-9-6-9-12a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>',
      roupas: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.38 3.46L16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z"/></svg>',
      personagem: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>'
    };
    function criarIconeMonocromaticoSpan(tipo, classe = "pm-cr-h2-icon") {
      const span = document.createElement("span");
      span.className = classe;
      span.dataset.pmCrIcon = tipo;
      span.setAttribute("aria-hidden", "true");
      span.innerHTML = SVGS_MONOCROMATICOS[tipo] || "";
      return span;
    }
    function identificarTipoIconeJanela(tituloTexto, boxEl) {
      const t = limparTexto2(tituloTexto);
      if (/[úu]ltima\s+postagem\s+no\s+blog|latest\s+blog|blog\s+(?:entry|post)/i.test(t)) return "blog";
      if (boxEl && boxEl.id === "pm-diary-box-outros" || /registros\s+do\s+di[áa]rio|diary\s+entries|recent\s+diary/i.test(t)) return "diario";
      if (boxEl && boxEl.id === "pm-diary-box-interacoes" || /intera[çc][õo]es\s+e\s+aten[çc][ãa]o|recent\s+(?:interactions|attention)/i.test(t)) return "interacoes";
      if (/[úu]ltimos\s+rastros|hot\s+trace|last\s+seen|whereabouts/i.test(t) || boxEl && boxEl.querySelector('[id$="_pnlHotTrace"]')) return "rastros";
      if (/roupas\s+e\s+tatuagens|clothes\s+and\s+tattoos|featured\s+items/i.test(t)) return "roupas";
      if (/^(?:personagem|character)$/i.test(t) && boxEl && (boxEl.closest("#ppm-sidemenu") || boxEl.querySelector('a[href*="/Character/"]'))) return "personagem";
      return "";
    }
    function aplicarIconesJanelas() {
      const raizes = [document.getElementById("ppm-content"), document.getElementById("ppm-sidemenu")].filter(Boolean);
      if (raizes.length === 0) return;
      const boxes = raizes.flatMap((raiz) => Array.from(raiz.querySelectorAll(".box")));
      boxes.forEach((box) => {
        if (box.id === WRAPPER_ID || box.closest(`#${WRAPPER_ID}`) || box.classList.contains("pm-cr-inline-drawer")) return;
        const h2 = box.querySelector(":scope > h2");
        if (!h2) return;
        const tipo = identificarTipoIconeJanela(h2.textContent, box);
        if (!tipo) return;
        const existente = h2.querySelector(".pm-cr-h2-icon");
        if (existente && existente.dataset.pmCrIcon === tipo) return;
        if (existente) existente.remove();
        const iconSpan = criarIconeMonocromaticoSpan(tipo, "pm-cr-h2-icon");
        const statusSpan = Array.from(h2.children).find(
          (ch) => !ch.classList.contains("pm-cr-h2-icon") && /carregando|loading/i.test(ch.textContent || "")
        );
        if (statusSpan) {
          h2.insertBefore(iconSpan, statusSpan);
        } else {
          h2.appendChild(iconSpan);
        }
      });
    }
    function pararObservarTitulosJanelas() {
      if (observerTitulosJanelas) {
        observerTitulosJanelas.disconnect();
        observerTitulosJanelas = null;
      }
    }
    const REGEX_RELOGIO_TOPO = /^(?:Domingo|Segunda(?:-Feira)?|Ter[çc]a(?:-Feira)?|Quarta(?:-Feira)?|Quinta(?:-Feira)?|Sexta(?:-Feira)?|S[áa]bado|Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday)\s+\d{1,2}:\d{2}$/i;
    function extrairIndiceDiaSemana(texto) {
      const t = limparTexto2(texto);
      if (/^(?:domingo|sunday)\b/i.test(t)) return 0;
      if (/^(?:segunda(?:-feira)?|monday)\b/i.test(t)) return 1;
      if (/^(?:ter[çc]a(?:-feira)?|tuesday)\b/i.test(t)) return 2;
      if (/^(?:quarta(?:-feira)?|wednesday)\b/i.test(t)) return 3;
      if (/^(?:quinta(?:-feira)?|thursday)\b/i.test(t)) return 4;
      if (/^(?:sexta(?:-feira)?|friday)\b/i.test(t)) return 5;
      if (/^(?:s[áa]bado|saturday)\b/i.test(t)) return 6;
      return -1;
    }
    function formatarDataIsoUtc(dt) {
      const y = dt.getUTCFullYear();
      const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
      const d = String(dt.getUTCDate()).padStart(2, "0");
      return `${y}-${m}-${d}`;
    }
    function resolverDataLocalCidadePorRelogio(textoRelogio) {
      const wd = extrairIndiceDiaSemana(textoRelogio);
      if (wd < 0) return "";
      const agora = /* @__PURE__ */ new Date();
      const candidatos = [-1, 0, 1].map((offset) => new Date(Date.UTC(
        agora.getUTCFullYear(),
        agora.getUTCMonth(),
        agora.getUTCDate() + offset
      )));
      const match = candidatos.find((dt) => dt.getUTCDay() === wd);
      return match ? formatarDataIsoUtc(match) : "";
    }
    function lerCacheCalendarioJogo() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY_CALENDARIO);
        if (!raw) return null;
        const obj = JSON.parse(raw);
        if (!obj || !Number.isInteger(obj.gameYear) || !Number.isInteger(obj.gameDay) || !obj.dateKey) {
          return null;
        }
        return obj;
      } catch (_) {
        return null;
      }
    }
    function salvarCacheCalendarioJogo(dados) {
      if (!dados || !Number.isInteger(dados.gameYear) || !Number.isInteger(dados.gameDay) || !dados.dateKey) return;
      try {
        localStorage.setItem(STORAGE_KEY_CALENDARIO, JSON.stringify({
          dateKey: dados.dateKey,
          gameYear: dados.gameYear,
          gameDay: dados.gameDay,
          fetchedAt: Date.now()
        }));
      } catch (_) {
      }
    }
    function extrairDataIsoDeTextoCalendario(texto) {
      const t = limparTexto2(texto);
      let m = t.match(/(\d{2})\/(\d{2})\/(\d{4})/);
      if (m) return `${m[3]}-${m[2]}-${m[1]}`;
      m = t.match(/(\d{4})-(\d{2})-(\d{2})/);
      if (m) return `${m[1]}-${m[2]}-${m[3]}`;
      return "";
    }
    function parsearCalendarioCidadeDoc(doc) {
      if (!doc) return null;
      const ppmContent = doc.getElementById("ppm-content") || doc.body;
      if (!ppmContent) return null;
      const tabelas = Array.from(ppmContent.querySelectorAll("table")).filter((t) => t.id !== "tablecalendar");
      for (const tbl of tabelas) {
        const linhas = Array.from(tbl.querySelectorAll("tr")).filter((tr) => !tr.querySelector("table"));
        if (linhas.length !== 3) continue;
        const valores = linhas.map((tr) => {
          const tds = Array.from(tr.children).filter((c) => c.tagName === "TD");
          return tds.length >= 2 ? limparTexto2(tds[1].textContent) : "";
        });
        const dateKey = extrairDataIsoDeTextoCalendario(valores[0]);
        const gameYear = parseInt(valores[1].replace(/[^\d]/g, ""), 10);
        const gameDay = parseInt(valores[2].replace(/[^\d]/g, ""), 10);
        if (dateKey && Number.isInteger(gameYear) && gameYear > 0 && Number.isInteger(gameDay) && gameDay > 0) {
          return { dateKey, gameYear, gameDay };
        }
      }
      return null;
    }
    function formatarTextoRelogioAdaptado(textoOriginal, calendario) {
      const limpo = limparTexto2(textoOriginal).replace(/-Feira\b/g, "-feira");
      if (!calendario || !Number.isInteger(calendario.gameDay) || !Number.isInteger(calendario.gameYear)) {
        return { linha1: "", linha2: limpo };
      }
      return {
        linha1: `Dia ${calendario.gameDay} Ano ${calendario.gameYear}`,
        linha2: limpo
      };
    }
    function encontrarElementoRelogioTopo() {
      if (relogioTopoElCache && document.contains(relogioTopoElCache)) {
        return relogioTopoElCache;
      }
      const raiz = document.getElementById("ppm-wrapper") || document.body;
      if (!raiz) return null;
      const candidatos = Array.from(raiz.querySelectorAll("div, span, a, p, td, strong")).filter((el) => {
        if (el.closest("#ppm-content, #ppm-sidemenu, #ppm-footer, .box, .pm-ba-ignore, select")) return false;
        if (el.children.length > 0) return false;
        const txt = limparTexto2(el.textContent);
        if (!txt || !REGEX_RELOGIO_TOPO.test(txt)) return false;
        try {
          const rect = el.getBoundingClientRect();
          if (rect.top > 130) return false;
        } catch (_) {
        }
        return true;
      });
      if (candidatos.length > 0) {
        relogioTopoElCache = candidatos[0];
        return relogioTopoElCache;
      }
      const walker = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
      let textNode;
      while (textNode = walker.nextNode()) {
        const parent = textNode.parentElement;
        if (!parent || parent.closest("#ppm-content, #ppm-sidemenu, #ppm-footer, .box, .pm-ba-ignore, select, script, style")) continue;
        const txt = limparTexto2(textNode.nodeValue);
        if (!txt || !REGEX_RELOGIO_TOPO.test(txt)) continue;
        try {
          if (parent.getBoundingClientRect().top > 130) continue;
        } catch (_) {
        }
        const spanWrap = document.createElement("span");
        spanWrap.textContent = txt;
        parent.replaceChild(spanWrap, textNode);
        relogioTopoElCache = spanWrap;
        return relogioTopoElCache;
      }
      return null;
    }
    function pararObservarRelogioTopo() {
      if (observerRelogioTopo) {
        observerRelogioTopo.disconnect();
        observerRelogioTopo = null;
      }
    }
    function obterOriginalRelogio(el) {
      if (el.querySelector(".pm-cr-clock-l1")) {
        return el.dataset.pmCrOriginalClock || "";
      }
      const atual = limparTexto2(el.textContent);
      if (atual && !/^Dia\s+\d+\s+Ano\s+\d+\s+/i.test(atual) && REGEX_RELOGIO_TOPO.test(atual)) {
        el.dataset.pmCrOriginalClock = atual;
      }
      return el.dataset.pmCrOriginalClock || atual;
    }
    function calibrarCalendarioSeNecessario(dateKeyCidade) {
      if (!dateKeyCidade) return Promise.resolve(null);
      if (/^\/World\/Popmundo\.aspx\/City\/Calendar(?:\/\d+)?(?:\/)?$/i.test(window.location.pathname || "")) {
        const localDoc = parsearCalendarioCidadeDoc(document);
        if (localDoc) {
          salvarCacheCalendarioJogo(localDoc);
          return Promise.resolve(localDoc);
        }
      }
      const cacheAtual = lerCacheCalendarioJogo();
      if (cacheAtual && cacheAtual.dateKey === dateKeyCidade) {
        return Promise.resolve(cacheAtual);
      }
      const agora = Date.now();
      if (calendarioFetchPromise) return calendarioFetchPromise;
      if (agora - calendarioUltimaTentativaMs < 6e4) {
        return Promise.resolve(null);
      }
      calendarioUltimaTentativaMs = agora;
      calendarioFetchPromise = fetch("/World/Popmundo.aspx/City/Calendar", { credentials: "include" }).then((res) => res.ok ? res.text() : "").then((html) => {
        if (!html || /id=["'][^"']*btnLogin["']|name=["'][^"']*btnLogin["']/i.test(html)) {
          return null;
        }
        const doc = new DOMParser().parseFromString(html, "text/html");
        const parsed = parsearCalendarioCidadeDoc(doc);
        if (parsed) {
          salvarCacheCalendarioJogo(parsed);
          return parsed;
        }
        return null;
      }).catch(() => null).finally(() => {
        calendarioFetchPromise = null;
      });
      return calendarioFetchPromise;
    }
    function aplicarTextoRelogioAdaptado(el, calendario) {
      if (!el || !document.body.classList.contains(BODY_CLASS_ADAPTADO)) return;
      const original = obterOriginalRelogio(el);
      if (!original) return;
      const { linha1, linha2 } = formatarTextoRelogioAdaptado(original, calendario);
      if (!linha1) {
        el.classList.remove("pm-cr-top-clock-2l");
        if (el.textContent !== linha2) {
          el.textContent = linha2;
        }
        return;
      }
      const span1Exist = el.querySelector(".pm-cr-clock-l1");
      const span2Exist = el.querySelector(".pm-cr-clock-l2");
      if (span1Exist && span2Exist) {
        if (span1Exist.textContent !== linha1) span1Exist.textContent = linha1;
        if (span2Exist.textContent !== linha2) span2Exist.textContent = linha2;
        el.classList.add("pm-cr-top-clock-2l");
        return;
      }
      const s1 = document.createElement("span");
      s1.className = "pm-cr-clock-l1";
      s1.textContent = linha1;
      const s2 = document.createElement("span");
      s2.className = "pm-cr-clock-l2";
      s2.textContent = linha2;
      el.textContent = "";
      el.appendChild(s1);
      el.appendChild(s2);
      el.classList.add("pm-cr-top-clock-2l");
    }
    function observarRelogioTopo(el) {
      if (!el || observerRelogioTopo) return;
      observerRelogioTopo = new MutationObserver(() => {
        if (!document.body.classList.contains(BODY_CLASS_ADAPTADO)) return;
        if (el.querySelector(".pm-cr-clock-l1")) return;
        const atual = limparTexto2(el.textContent);
        if (!atual || /^Dia\s+\d+\s+Ano\s+\d+\s*/i.test(atual)) return;
        if (!REGEX_RELOGIO_TOPO.test(atual)) return;
        el.dataset.pmCrOriginalClock = atual;
        const dateKey = resolverDataLocalCidadePorRelogio(atual);
        const cache = lerCacheCalendarioJogo();
        if (cache && cache.dateKey === dateKey) {
          aplicarTextoRelogioAdaptado(el, cache);
        } else {
          aplicarTextoRelogioAdaptado(el, null);
          calibrarCalendarioSeNecessario(dateKey).then((cal) => {
            if (cal && cal.dateKey === resolverDataLocalCidadePorRelogio(obterOriginalRelogio(el))) {
              aplicarTextoRelogioAdaptado(el, cal);
            }
          });
        }
      });
      observerRelogioTopo.observe(el, { characterData: true, childList: true, subtree: true });
    }
    function atualizarRelogioTopoPorModo(modo) {
      const el = encontrarElementoRelogioTopo();
      if (!el) return;
      if (modo !== "adaptada") {
        pararObservarRelogioTopo();
        el.classList.remove("pm-cr-top-clock-2l");
        if (el.dataset.pmCrOriginalClock && (el.querySelector(".pm-cr-clock-l1") || el.textContent !== el.dataset.pmCrOriginalClock)) {
          el.textContent = el.dataset.pmCrOriginalClock;
        }
        return;
      }
      const original = obterOriginalRelogio(el);
      const dateKey = resolverDataLocalCidadePorRelogio(original);
      const cache = lerCacheCalendarioJogo();
      if (cache && cache.dateKey === dateKey) {
        aplicarTextoRelogioAdaptado(el, cache);
      } else {
        aplicarTextoRelogioAdaptado(el, null);
        calibrarCalendarioSeNecessario(dateKey).then((cal) => {
          if (!document.body.classList.contains(BODY_CLASS_ADAPTADO)) return;
          const keyAtual = resolverDataLocalCidadePorRelogio(obterOriginalRelogio(el));
          if (cal && (!keyAtual || cal.dateKey === keyAtual)) {
            aplicarTextoRelogioAdaptado(el, cal);
          }
        });
      }
      observarRelogioTopo(el);
    }
    function observarTitulosJanelas() {
      const ppmContent = document.getElementById("ppm-content");
      if (!ppmContent || observerTitulosJanelas) return;
      let agendado = false;
      observerTitulosJanelas = new MutationObserver(() => {
        if (agendado || !document.body.classList.contains(BODY_CLASS_ADAPTADO)) return;
        agendado = true;
        window.requestAnimationFrame(() => {
          agendado = false;
          if (document.body.classList.contains(BODY_CLASS_ADAPTADO)) {
            aplicarIconesJanelas();
          }
        });
      });
      observerTitulosJanelas.observe(ppmContent, { childList: true, subtree: true });
    }
    function renderizarDrawerTextos(drawer, doc, urlBase, rascunhoPreservado = null) {
      if (!drawer) return null;
      const info = extrairEstruturaTextos(doc, urlBase);
      textosDocCache = doc;
      textosActionUrlCache = info.actionUrl;
      const corpoContainer = drawer.querySelector(".pm-cr-textos-body");
      if (!corpoContainer) return info;
      corpoContainer.innerHTML = "";
      const promptRow = document.createElement("div");
      promptRow.className = "pm-cr-textos-prompt";
      const questionEl = document.createElement("span");
      questionEl.className = "pm-cr-textos-question";
      questionEl.textContent = "Qual texto do personagem deseja editar?";
      const tabsWrap = document.createElement("div");
      tabsWrap.className = "pm-cr-textos-tabs";
      const btnTabDecl = document.createElement("button");
      btnTabDecl.type = "button";
      btnTabDecl.className = "pm-cr-textos-tab-btn";
      btnTabDecl.textContent = info.declaracao && info.declaracao.titulo ? info.declaracao.titulo : "Declaração pública";
      if (!info.declaracao || info.declaracao.temEstrela) {
        const starSpan = document.createElement("span");
        starSpan.style.cssText = "display:inline-flex;align-items:center;";
        starSpan.innerHTML = SVGS_MONOCROMATICOS.estrela;
        btnTabDecl.appendChild(starSpan);
      }
      const btnTabTriv = document.createElement("button");
      btnTabTriv.type = "button";
      btnTabTriv.className = "pm-cr-textos-tab-btn";
      btnTabTriv.textContent = info.trivialidades && info.trivialidades.titulo || "Trivialidades";
      tabsWrap.appendChild(btnTabDecl);
      tabsWrap.appendChild(btnTabTriv);
      promptRow.appendChild(questionEl);
      promptRow.appendChild(tabsWrap);
      corpoContainer.appendChild(promptRow);
      const subPanelDecl = document.createElement("div");
      subPanelDecl.className = "pm-cr-textos-panel";
      subPanelDecl.style.display = "none";
      const subPanelTriv = document.createElement("div");
      subPanelTriv.className = "pm-cr-textos-panel";
      subPanelTriv.style.display = "none";
      let taDeclUI = null;
      let taTrivUI = null;
      const atualizarVisibilidadeAbas = () => {
        btnTabDecl.classList.toggle("pm-cr-btn-ativo", textosAbaAtiva === "declaracao");
        btnTabTriv.classList.toggle("pm-cr-btn-ativo", textosAbaAtiva === "trivialidades");
        subPanelDecl.style.display = textosAbaAtiva === "declaracao" ? "block" : "none";
        subPanelTriv.style.display = textosAbaAtiva === "trivialidades" ? "block" : "none";
      };
      btnTabDecl.addEventListener("click", () => {
        textosAbaAtiva = textosAbaAtiva === "declaracao" ? "" : "declaracao";
        atualizarVisibilidadeAbas();
      });
      btnTabTriv.addEventListener("click", () => {
        textosAbaAtiva = textosAbaAtiva === "trivialidades" ? "" : "trivialidades";
        atualizarVisibilidadeAbas();
      });
      const sincronizarValoresNoBody = (body) => {
        if (info.declaracao && info.declaracao.nameTextarea) {
          const valDecl = taDeclUI ? taDeclUI.value : info.declaracao.valorAtual;
          body.set(info.declaracao.nameTextarea, valDecl);
        }
        if (info.trivialidades && info.trivialidades.nameTextarea) {
          const valTriv = taTrivUI ? taTrivUI.value : info.trivialidades.valorAtual;
          body.set(info.trivialidades.nameTextarea, valTriv);
        }
      };
      if (info.declaracao) {
        const decl = info.declaracao;
        if (decl.descricao) {
          const pDesc = document.createElement("p");
          pDesc.className = "pm-cr-textos-desc";
          pDesc.textContent = decl.descricao;
          subPanelDecl.appendChild(pDesc);
        }
        taDeclUI = document.createElement("textarea");
        taDeclUI.className = "pm-cr-textos-textarea";
        taDeclUI.rows = 3;
        taDeclUI.value = rascunhoPreservado && typeof rascunhoPreservado.decl === "string" ? rascunhoPreservado.decl : decl.valorAtual;
        subPanelDecl.appendChild(taDeclUI);
        const actionsDecl = document.createElement("div");
        actionsDecl.className = "pm-cr-textos-actions";
        const counterDecl = document.createElement("span");
        counterDecl.className = "pm-cr-textos-counter";
        const atualizarContadorDecl = () => {
          const restante = decl.maxChars - taDeclUI.value.length;
          counterDecl.textContent = `Caracteres restantes: ${restante}`;
          counterDecl.classList.toggle("pm-cr-over", restante < 0);
        };
        taDeclUI.addEventListener("input", atualizarContadorDecl);
        atualizarContadorDecl();
        const btnSalvarDecl = document.createElement("button");
        btnSalvarDecl.type = "button";
        btnSalvarDecl.className = "pm-cr-foco-btn";
        btnSalvarDecl.textContent = limparTexto2(decl.btnSalvar && (decl.btnSalvar.getAttribute("value") || decl.btnSalvar.textContent) || "Atualizar declaração pública");
        btnSalvarDecl.addEventListener("click", async () => {
          if (!textosDocCache || textosEmRequisicao || !info.form) return;
          const restante = decl.maxChars - taDeclUI.value.length;
          if (restante < 0) {
            definirEstadoDrawerTextos(drawer, false, `Limite de ${decl.maxChars} caracteres excedido.`, "#b91c1c");
            return;
          }
          const body = coletarDadosFormularioFoco(textosDocCache, info.form);
          sincronizarValoresNoBody(body);
          aplicarTriggerBotaoPostback(body, decl.btnSalvar, btnSalvarDecl.textContent);
          const rascunhoAtual = {
            decl: taDeclUI.value,
            triv: taTrivUI ? taTrivUI.value : info.trivialidades ? info.trivialidades.valorAtual : ""
          };
          definirEstadoDrawerTextos(drawer, true, "Salvando declaração pública...", "#4b5563");
          try {
            const novoDoc = await enviarRequisicaoTextos(body);
            const errosNovo = Array.from(
              novoDoc.querySelectorAll(".error, .notification-error, .notificationError, .validation-summary-errors")
            ).map((el) => limparTexto2(el.textContent)).filter(Boolean).join(" ");
            if (errosNovo) {
              renderizarDrawerTextos(drawer, novoDoc, textosUrlAtual, rascunhoAtual);
              definirEstadoDrawerTextos(drawer, false, errosNovo, "#b91c1c");
              return;
            }
            atualizarTextoDeclaracaoNaTela(taDeclUI.value);
            definirEstadoDrawerTextos(drawer, false, "Declaração pública atualizada! Atualizando tela...", "#166534");
            window.location.reload();
          } catch (err) {
            definirEstadoDrawerTextos(drawer, false, err.message || "Erro ao salvar declaração pública.", "#b91c1c");
          }
        });
        actionsDecl.appendChild(counterDecl);
        actionsDecl.appendChild(btnSalvarDecl);
        subPanelDecl.appendChild(actionsDecl);
      } else {
        const pSemDecl = document.createElement("p");
        pSemDecl.className = "pm-cr-textos-desc";
        pSemDecl.textContent = "Campo de declaração pública não disponível para este personagem.";
        subPanelDecl.appendChild(pSemDecl);
      }
      if (info.trivialidades) {
        const triv = info.trivialidades;
        if (triv.descricao) {
          const pDesc = document.createElement("p");
          pDesc.className = "pm-cr-textos-desc";
          pDesc.textContent = triv.descricao;
          subPanelTriv.appendChild(pDesc);
        }
        taTrivUI = document.createElement("textarea");
        taTrivUI.className = "pm-cr-textos-textarea";
        taTrivUI.rows = 8;
        taTrivUI.value = rascunhoPreservado && typeof rascunhoPreservado.triv === "string" ? rascunhoPreservado.triv : triv.valorAtual;
        if (triv.botoesBBCode.length > 0) {
          const bbBar = document.createElement("div");
          bbBar.className = "pm-cr-bbcode-bar";
          triv.botoesBBCode.forEach((item) => {
            const b = document.createElement("button");
            b.type = "button";
            b.className = "pm-cr-bbcode-btn";
            b.textContent = item.rotulo;
            b.title = item.title;
            b.addEventListener("click", () => {
              inserirTextoNoTextarea(taTrivUI, item.acao.open, item.acao.close);
            });
            bbBar.appendChild(b);
          });
          subPanelTriv.appendChild(bbBar);
        }
        if (triv.botoesEmoji.length > 0) {
          const emojiBar = document.createElement("div");
          emojiBar.className = "pm-cr-emoji-bar";
          triv.botoesEmoji.forEach((item) => {
            const b = document.createElement("button");
            b.type = "button";
            b.className = "pm-cr-emoji-btn";
            b.title = item.alt || item.acao.open.trim();
            if (item.imgSrc) {
              const img = document.createElement("img");
              img.src = item.imgSrc;
              img.alt = item.alt || "";
              b.appendChild(img);
            } else {
              b.textContent = item.alt || item.acao.open.trim();
            }
            b.addEventListener("click", () => {
              inserirTextoNoTextarea(taTrivUI, item.acao.open, "");
            });
            emojiBar.appendChild(b);
          });
          subPanelTriv.appendChild(emojiBar);
        }
        const previewRow = document.createElement("div");
        previewRow.className = "pm-cr-preview-row";
        const btnPreviewUI = document.createElement("button");
        btnPreviewUI.type = "button";
        btnPreviewUI.className = "pm-cr-foco-btn pm-cr-preview-btn";
        if (triv.btnPreview) {
          const imgPrevOrig = triv.btnPreview.querySelector("img");
          if (imgPrevOrig) {
            const imgClone = clonarSemIds(imgPrevOrig);
            btnPreviewUI.appendChild(imgClone);
          }
        }
        const spanPrevTxt = document.createElement("span");
        spanPrevTxt.textContent = limparTexto2(triv.btnPreview && (triv.btnPreview.getAttribute("value") || triv.btnPreview.textContent) || "Visualização");
        btnPreviewUI.appendChild(spanPrevTxt);
        previewRow.appendChild(btnPreviewUI);
        subPanelTriv.appendChild(previewRow);
        const previewBoxUI = document.createElement("div");
        previewBoxUI.className = "pm-cr-textos-preview";
        if (triv.previewHtml) {
          previewBoxUI.innerHTML = triv.previewHtml;
          previewBoxUI.style.display = "block";
        } else {
          previewBoxUI.style.display = "none";
        }
        subPanelTriv.appendChild(previewBoxUI);
        btnPreviewUI.addEventListener("click", async () => {
          if (!textosDocCache || textosEmRequisicao) return;
          if (!triv.btnPreview || !info.form) {
            previewBoxUI.innerHTML = renderizarPreviewBBCodeFallback(taTrivUI.value);
            previewBoxUI.style.display = "block";
            return;
          }
          const body = coletarDadosFormularioFoco(textosDocCache, info.form);
          sincronizarValoresNoBody(body);
          aplicarTriggerBotaoPostback(body, triv.btnPreview, spanPrevTxt.textContent);
          const rascunhoAtual = {
            decl: taDeclUI ? taDeclUI.value : info.declaracao ? info.declaracao.valorAtual : "",
            triv: taTrivUI.value
          };
          definirEstadoDrawerTextos(drawer, true, "Gerando visualização...", "#4b5563");
          try {
            const novoDoc = await enviarRequisicaoTextos(body);
            const novaInfo = renderizarDrawerTextos(drawer, novoDoc, textosUrlAtual, rascunhoAtual);
            const novoPreviewEl = drawer.querySelector(".pm-cr-textos-preview");
            const novoTaTriv = drawer.querySelectorAll(".pm-cr-textos-textarea")[1] || drawer.querySelector(".pm-cr-textos-textarea");
            if (novaInfo && novaInfo.textoErro) {
              definirEstadoDrawerTextos(drawer, false, novaInfo.textoErro, "#b91c1c");
              return;
            }
            if (novoPreviewEl && (!novaInfo || !novaInfo.trivialidades || !novaInfo.trivialidades.previewHtml)) {
              novoPreviewEl.innerHTML = renderizarPreviewBBCodeFallback(novoTaTriv ? novoTaTriv.value : rascunhoAtual.triv);
              novoPreviewEl.style.display = "block";
            }
            definirEstadoDrawerTextos(drawer, false, "Visualização atualizada.", "#4b5563");
          } catch (err) {
            previewBoxUI.innerHTML = renderizarPreviewBBCodeFallback(taTrivUI.value);
            previewBoxUI.style.display = "block";
            definirEstadoDrawerTextos(drawer, false, err.message ? `Visualização local (${err.message})` : "Visualização local exibida.", "#4b5563");
          }
        });
        subPanelTriv.appendChild(taTrivUI);
        const actionsTriv = document.createElement("div");
        actionsTriv.className = "pm-cr-textos-actions";
        const counterTriv = document.createElement("span");
        counterTriv.className = "pm-cr-textos-counter";
        const atualizarContadorTriv = () => {
          const restante = triv.maxChars - taTrivUI.value.length;
          counterTriv.textContent = `Caracteres restantes: ${restante}`;
          counterTriv.classList.toggle("pm-cr-over", restante < 0);
        };
        taTrivUI.addEventListener("input", atualizarContadorTriv);
        atualizarContadorTriv();
        const btnSalvarTriv = document.createElement("button");
        btnSalvarTriv.type = "button";
        btnSalvarTriv.className = "pm-cr-foco-btn";
        btnSalvarTriv.textContent = limparTexto2(triv.btnSalvar && (triv.btnSalvar.getAttribute("value") || triv.btnSalvar.textContent) || "Atualizar trivialidades");
        btnSalvarTriv.addEventListener("click", async () => {
          if (!textosDocCache || textosEmRequisicao || !info.form) return;
          const restante = triv.maxChars - taTrivUI.value.length;
          if (restante < 0) {
            definirEstadoDrawerTextos(drawer, false, `Limite de ${triv.maxChars} caracteres excedido.`, "#b91c1c");
            return;
          }
          const body = coletarDadosFormularioFoco(textosDocCache, info.form);
          sincronizarValoresNoBody(body);
          aplicarTriggerBotaoPostback(body, triv.btnSalvar, btnSalvarTriv.textContent);
          const rascunhoAtual = {
            decl: taDeclUI ? taDeclUI.value : info.declaracao ? info.declaracao.valorAtual : "",
            triv: taTrivUI.value
          };
          definirEstadoDrawerTextos(drawer, true, "Salvando trivialidades...", "#4b5563");
          try {
            const novoDoc = await enviarRequisicaoTextos(body);
            const errosNovo = Array.from(
              novoDoc.querySelectorAll(".error, .notification-error, .notificationError, .validation-summary-errors")
            ).map((el) => limparTexto2(el.textContent)).filter(Boolean).join(" ");
            if (errosNovo) {
              renderizarDrawerTextos(drawer, novoDoc, textosUrlAtual, rascunhoAtual);
              definirEstadoDrawerTextos(drawer, false, errosNovo, "#b91c1c");
              return;
            }
            definirEstadoDrawerTextos(drawer, false, "Trivialidades atualizadas! Atualizando tela...", "#166534");
            window.location.reload();
          } catch (err) {
            definirEstadoDrawerTextos(drawer, false, err.message || "Erro ao salvar trivialidades.", "#b91c1c");
          }
        });
        actionsTriv.appendChild(counterTriv);
        actionsTriv.appendChild(btnSalvarTriv);
        subPanelTriv.appendChild(actionsTriv);
      } else {
        const pSemTriv = document.createElement("p");
        pSemTriv.className = "pm-cr-textos-desc";
        pSemTriv.textContent = "Campo de trivialidades não disponível para este personagem.";
        subPanelTriv.appendChild(pSemTriv);
      }
      corpoContainer.appendChild(subPanelDecl);
      corpoContainer.appendChild(subPanelTriv);
      atualizarVisibilidadeAbas();
      return info;
    }
    async function carregarOpcoesTextos(drawer, forcarReload = false) {
      if (!textosUrlAtual || textosEmRequisicao) return;
      if (!forcarReload && textosDocCache) {
        renderizarDrawerTextos(drawer, textosDocCache, textosUrlAtual);
        definirEstadoDrawerTextos(drawer, false, "", "#4b5563");
        return;
      }
      definirEstadoDrawerTextos(drawer, true, "Carregando editor de textos do personagem...", "#4b5563");
      try {
        const res = await fetch(textosUrlAtual, { credentials: "include" });
        if (!res.ok) {
          throw new Error(`Falha ao abrir Editar textos (HTTP ${res.status}).`);
        }
        const html = await res.text();
        verificarSessaoAtivaFoco(res, html);
        const doc = new DOMParser().parseFromString(html, "text/html");
        const info = renderizarDrawerTextos(drawer, doc, textosUrlAtual);
        if (!info || !info.declaracao && !info.trivialidades) {
          throw new Error("Não foi possível localizar os campos de texto do personagem.");
        }
        definirEstadoDrawerTextos(drawer, false, "", "#4b5563");
      } catch (err) {
        definirEstadoDrawerTextos(drawer, false, err.message || "Erro ao carregar textos do personagem.", "#b91c1c");
      }
    }
    function construirDrawerTextos(urlTextos) {
      const drawer = document.createElement("div");
      drawer.id = TEXTOS_DRAWER_ID;
      drawer.className = "box pm-cr-inline-drawer pm-ba-ignore";
      drawer.style.display = "none";
      const corpoContainer = document.createElement("div");
      corpoContainer.className = "pm-cr-textos-body";
      const promptInicial = document.createElement("div");
      promptInicial.className = "pm-cr-textos-prompt";
      const qInicial = document.createElement("span");
      qInicial.className = "pm-cr-textos-question";
      qInicial.textContent = "Qual texto do personagem deseja editar?";
      const tabsInicial = document.createElement("div");
      tabsInicial.className = "pm-cr-textos-tabs";
      ["Declaração pública", "Trivialidades"].forEach((rot, idx) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "pm-cr-textos-tab-btn";
        b.textContent = rot;
        if (idx === 0) {
          const starSpan = document.createElement("span");
          starSpan.style.cssText = "display:inline-flex;align-items:center;";
          starSpan.innerHTML = SVGS_MONOCROMATICOS.estrela;
          b.appendChild(starSpan);
        }
        b.addEventListener("click", () => {
          const chave = idx === 0 ? "declaracao" : "trivialidades";
          textosAbaAtiva = textosAbaAtiva === chave ? "" : chave;
        });
        tabsInicial.appendChild(b);
      });
      promptInicial.appendChild(qInicial);
      promptInicial.appendChild(tabsInicial);
      corpoContainer.appendChild(promptInicial);
      const footer = document.createElement("div");
      footer.className = "pm-cr-foco-footer";
      const statusEl = document.createElement("span");
      statusEl.className = "pm-cr-foco-status";
      const linkFull = document.createElement("a");
      linkFull.className = "pm-cr-foco-link";
      linkFull.href = urlTextos;
      linkFull.textContent = "Abrir página completa ↗";
      footer.appendChild(statusEl);
      footer.appendChild(linkFull);
      drawer.appendChild(corpoContainer);
      drawer.appendChild(footer);
      return drawer;
    }
    function alternarApresentacao(organizado) {
      if (!presCache) return;
      if (presCache.balaoDeclaracao) {
        presCache.balaoDeclaracao.classList.toggle("pm-cr-speech-bubble", Boolean(organizado));
      }
      if (presCache.pIntro) {
        const introAdaptada = document.getElementById(INTRO_WRAPPER_ID);
        if (organizado) {
          if (!introAdaptada) {
            const novaIntro = construirIntroAdaptada(presCache.pIntro);
            if (novaIntro) {
              presCache.pIntro.parentNode.insertBefore(novaIntro, presCache.pIntro);
              presCache.pIntro.style.setProperty("display", "none", "important");
            }
          } else {
            introAdaptada.style.display = "";
            presCache.pIntro.style.setProperty("display", "none", "important");
          }
        } else {
          if (introAdaptada) introAdaptada.style.display = "none";
          presCache.pIntro.style.removeProperty("display");
        }
      }
      if (presCache.pFocus) {
        const balaoFocos = document.getElementById(PRES_WRAPPER_ID);
        if (organizado) {
          if (!balaoFocos) {
            const novo = construirFocosBalao(presCache);
            if (!novo) return;
            presCache.pFocus.parentNode.insertBefore(novo, presCache.pFocus);
          } else {
            balaoFocos.style.display = "";
          }
          presCache.pFocus.style.setProperty("display", "none", "important");
        } else {
          if (balaoFocos) balaoFocos.style.display = "none";
          presCache.pFocus.style.removeProperty("display");
        }
      }
    }
    function aplicarClasseVisualGlobal(modo) {
      if (!document.body) return;
      if (modo === "adaptada") {
        document.body.classList.add(BODY_CLASS_ADAPTADO);
      } else {
        document.body.classList.remove(BODY_CLASS_ADAPTADO);
      }
    }
    function construirVisualResumo(dados) {
      const wrapper = document.createElement("div");
      wrapper.id = WRAPPER_ID;
      wrapper.className = "pm-ba-ignore";
      const topRow = document.createElement("div");
      topRow.className = "pm-cr-top-row";
      const cardBarras = document.createElement("div");
      cardBarras.className = "box pm-cr-card pm-cr-bars-card";
      dados.barras.forEach((item) => {
        const row = document.createElement("div");
        row.className = "pm-cr-bar-row";
        row.appendChild(item.icon);
        const wrapBar = document.createElement("div");
        wrapBar.className = "pm-cr-bar-wrap";
        wrapBar.appendChild(item.bar);
        row.appendChild(wrapBar);
        cardBarras.appendChild(row);
      });
      topRow.appendChild(cardBarras);
      const centerCol = document.createElement("div");
      centerCol.className = "pm-cr-center-col";
      const cardDinheiro = document.createElement("div");
      cardDinheiro.className = "box pm-cr-card pm-cr-cash-card";
      if (dados.dinheiro) {
        if (dados.dinheiro.icon) cardDinheiro.appendChild(dados.dinheiro.icon);
        if (dados.dinheiro.node) {
          cardDinheiro.appendChild(dados.dinheiro.node);
        } else {
          const spanCash = document.createElement("span");
          spanCash.textContent = dados.dinheiro.texto;
          cardDinheiro.appendChild(spanCash);
        }
      }
      centerCol.appendChild(cardDinheiro);
      if (dados.vipLink) {
        const cardVip = document.createElement("div");
        cardVip.className = "box pm-cr-vip-card";
        cardVip.appendChild(dados.vipLink);
        centerCol.appendChild(cardVip);
      }
      if (dados.autoridade) {
        const cardAuth = document.createElement("div");
        cardAuth.className = "box pm-cr-auth-card";
        const divTitulo = document.createElement("div");
        divTitulo.className = "pm-cr-auth-title";
        divTitulo.textContent = dados.autoridade.titulo;
        const divCargo = document.createElement("div");
        divCargo.className = "pm-cr-auth-role";
        if (dados.autoridade.cargoNode) {
          while (dados.autoridade.cargoNode.firstChild) {
            divCargo.appendChild(dados.autoridade.cargoNode.firstChild);
          }
        } else {
          divCargo.textContent = dados.autoridade.cargoTexto;
        }
        cardAuth.appendChild(divTitulo);
        cardAuth.appendChild(divCargo);
        centerCol.appendChild(cardAuth);
      }
      topRow.appendChild(centerCol);
      const cardInfos = document.createElement("div");
      cardInfos.className = "box pm-cr-card pm-cr-info-card";
      dados.infosDireita.forEach((row) => {
        cardInfos.appendChild(row);
      });
      topRow.appendChild(cardInfos);
      wrapper.appendChild(topRow);
      const actionsRow = document.createElement("div");
      actionsRow.className = "pm-cr-actions-row";
      let drawerFoco = null;
      let urlFocoDetectada = "";
      let btnFocoEl = null;
      let drawerAtitude = null;
      let urlAtitudeDetectada = "";
      let btnAtitudeEl = null;
      let drawerAprimorar = null;
      let urlAprimorarDetectada = "";
      let btnAprimorarEl = null;
      let drawerTextos = null;
      const urlTextosDetectada = presCache && presCache.urlTextos || "";
      const fecharOutrosDrawers = (exceto) => {
        if (exceto !== "foco") {
          if (drawerFoco) drawerFoco.style.display = "none";
          if (btnFocoEl) btnFocoEl.classList.remove("pm-cr-btn-ativo");
        }
        if (exceto !== "atitude") {
          if (drawerAtitude) drawerAtitude.style.display = "none";
          if (btnAtitudeEl) btnAtitudeEl.classList.remove("pm-cr-btn-ativo");
        }
        if (exceto !== "aprimorar") {
          if (drawerAprimorar) drawerAprimorar.style.display = "none";
          if (btnAprimorarEl) btnAprimorarEl.classList.remove("pm-cr-btn-ativo");
        }
        if (exceto !== "textos") {
          if (drawerTextos) drawerTextos.style.display = "none";
        }
      };
      dados.acoes.forEach((acao) => {
        const temLink = Boolean(acao.href || acao.onclick);
        const ehBotaoFoco = Boolean(acao.href && /\/Character\/Focus(?:\/|$|[?#])/i.test(acao.href));
        const ehBotaoAtitude = Boolean(acao.ehAtitude && acao.href);
        const ehBotaoAprimorar = Boolean(acao.ehAprimorar && acao.href);
        const el = document.createElement(temLink ? "a" : "span");
        el.className = temLink ? "pm-cr-action-btn" : "pm-cr-action-btn pm-cr-status-readonly";
        if (temLink) {
          if (acao.href) el.setAttribute("href", acao.href);
          if (acao.onclick) el.setAttribute("onclick", acao.onclick);
        }
        if (acao.title) {
          el.setAttribute("title", acao.title);
        } else if (!temLink) {
          el.setAttribute("title", "Condição atual do personagem");
        }
        if (acao.icon) el.appendChild(acao.icon);
        const spanTxt = document.createElement("span");
        spanTxt.textContent = acao.texto;
        el.appendChild(spanTxt);
        if (ehBotaoFoco) {
          try {
            urlFocoDetectada = new URL(acao.href, window.location.origin).href;
          } catch (_) {
            urlFocoDetectada = acao.href;
          }
          focoUrlAtual = urlFocoDetectada;
          btnFocoEl = el;
          el.setAttribute("title", "Abrir/fechar alteração rápida de Foco");
          el.addEventListener("click", (e) => {
            if (e.ctrlKey || e.metaKey || e.shiftKey) return;
            e.preventDefault();
            if (!drawerFoco) return;
            fecharOutrosDrawers("foco");
            const abrir = drawerFoco.style.display === "none";
            drawerFoco.style.display = abrir ? "block" : "none";
            el.classList.toggle("pm-cr-btn-ativo", abrir);
            if (abrir) {
              carregarOpcoesFoco(drawerFoco, false);
            }
          });
        } else if (ehBotaoAtitude) {
          try {
            urlAtitudeDetectada = new URL(acao.href, window.location.origin).href;
          } catch (_) {
            urlAtitudeDetectada = acao.href;
          }
          atitudeUrlAtual = urlAtitudeDetectada;
          btnAtitudeEl = el;
          el.setAttribute("title", "Abrir/fechar alteração rápida de Atitude e preferências");
          el.addEventListener("click", (e) => {
            if (e.ctrlKey || e.metaKey || e.shiftKey) return;
            e.preventDefault();
            if (!drawerAtitude) return;
            fecharOutrosDrawers("atitude");
            const abrir = drawerAtitude.style.display === "none";
            drawerAtitude.style.display = abrir ? "block" : "none";
            el.classList.toggle("pm-cr-btn-ativo", abrir);
            if (abrir) {
              carregarOpcoesAtitude(drawerAtitude, false);
            }
          });
        } else if (ehBotaoAprimorar) {
          try {
            urlAprimorarDetectada = new URL(acao.href, window.location.origin).href;
          } catch (_) {
            urlAprimorarDetectada = acao.href;
          }
          aprimorarUrlAtual = urlAprimorarDetectada;
          btnAprimorarEl = el;
          el.setAttribute("title", "Abrir/fechar tela rápida de Aprimorar (XP)");
          el.addEventListener("click", (e) => {
            if (e.ctrlKey || e.metaKey || e.shiftKey) return;
            e.preventDefault();
            if (!drawerAprimorar) return;
            fecharOutrosDrawers("aprimorar");
            const abrir = drawerAprimorar.style.display === "none";
            drawerAprimorar.style.display = abrir ? "block" : "none";
            el.classList.toggle("pm-cr-btn-ativo", abrir);
            if (abrir) {
              carregarOpcoesAprimorar(drawerAprimorar, false);
            }
          });
        }
        actionsRow.appendChild(el);
      });
      wrapper.appendChild(actionsRow);
      if (urlAtitudeDetectada) {
        drawerAtitude = construirDrawerAtitude(urlAtitudeDetectada);
        wrapper.appendChild(drawerAtitude);
      }
      if (urlAprimorarDetectada) {
        drawerAprimorar = construirDrawerAprimorar(urlAprimorarDetectada);
        wrapper.appendChild(drawerAprimorar);
      }
      if (urlFocoDetectada) {
        drawerFoco = construirDrawerFoco(urlFocoDetectada);
        wrapper.appendChild(drawerFoco);
      }
      if (urlTextosDetectada && presCache && presCache.linkCanetinha) {
        textosUrlAtual = urlTextosDetectada;
        drawerTextos = construirDrawerTextos(urlTextosDetectada);
        wrapper.appendChild(drawerTextos);
        vincularCliqueCanetinha(() => {
          fecharOutrosDrawers("textos");
          return document.getElementById(TEXTOS_DRAWER_ID) || drawerTextos;
        });
      }
      return wrapper;
    }
    function vincularCliqueCanetinha(obterDrawerCallback) {
      if (!presCache || !presCache.linkCanetinha) return;
      const link = presCache.linkCanetinha;
      if (link.dataset.pmCrTextosBound) return;
      link.dataset.pmCrTextosBound = "1";
      link.setAttribute("title", "Editar declaração pública ou trivialidades");
      link.addEventListener("click", (e) => {
        if (!document.body.classList.contains(BODY_CLASS_ADAPTADO)) return;
        if (e.ctrlKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        const drawerAtual = obterDrawerCallback();
        if (!drawerAtual) return;
        const abrir = drawerAtual.style.display === "none";
        drawerAtual.style.display = abrir ? "block" : "none";
        if (abrir) {
          carregarOpcoesTextos(drawerAtual, false);
        }
      });
    }
    function garantirDrawerTextosSubpagina() {
      if (!presCache || !presCache.urlTextos || !presCache.linkCanetinha) return;
      textosUrlAtual = presCache.urlTextos;
      let grid = document.getElementById(WRAPPER_ID);
      if (!grid) {
        grid = document.createElement("div");
        grid.id = WRAPPER_ID;
        grid.className = "pm-ba-ignore";
        const drawerTextos = construirDrawerTextos(presCache.urlTextos);
        grid.appendChild(drawerTextos);
        const charPresBox = presCache.container ? presCache.container.closest(".charPresBox") || presCache.container : null;
        if (charPresBox && charPresBox.parentNode) {
          charPresBox.parentNode.insertBefore(grid, charPresBox.nextSibling);
        }
      } else {
        grid.style.display = "";
      }
      vincularCliqueCanetinha(() => document.getElementById(TEXTOS_DRAWER_ID));
    }
    function ativarModoOriginal() {
      pararObservarTitulosJanelas();
      aplicarClasseVisualGlobal("original");
      atualizarRelogioTopoPorModo("original");
      alternarApresentacao(false);
      const grid = document.getElementById(WRAPPER_ID);
      if (grid) grid.style.display = "none";
      if (!estruturaCache) return;
      estruturaCache.containersOcultar.forEach((el) => {
        el.style.removeProperty("display");
      });
    }
    function ativarModoOrganizado() {
      aplicarClasseVisualGlobal("adaptada");
      atualizarRelogioTopoPorModo("adaptada");
      alternarApresentacao(true);
      aplicarIconesJanelas();
      observarTitulosJanelas();
      if (!estruturaCache) {
        garantirDrawerTextosSubpagina();
        return;
      }
      let grid = document.getElementById(WRAPPER_ID);
      if (!grid) {
        const dados = extrairDadosBlocos(estruturaCache);
        if (dados.barras.length === 0 && !dados.dinheiro) {
          garantirDrawerTextosSubpagina();
          return;
        }
        grid = construirVisualResumo(dados);
        estruturaCache.anchorInsercao.parentNode.insertBefore(grid, estruturaCache.anchorInsercao);
      }
      grid.style.display = "";
      estruturaCache.containersOcultar.forEach((el) => {
        el.style.setProperty("display", "none", "important");
      });
    }
    function setModo(modo) {
      injetarEstilos();
      aplicarClasseVisualGlobal(modo);
      atualizarRelogioTopoPorModo(modo);
      if (modo === "adaptada") aplicarIconesJanelas();
      const naVisaoGeral = estaNaPaginaVisaoGeralPersonagem();
      if (naVisaoGeral && !estruturaCache) {
        estruturaCache = encontrarBlocosResumoOriginal();
      } else if (!naVisaoGeral) {
        estruturaCache = null;
      }
      if (!presCache) {
        presCache = encontrarApresentacaoOriginal();
      }
      if (!estruturaCache && !presCache) return;
      if (modo === "original") {
        ativarModoOriginal();
      } else {
        ativarModoOrganizado();
      }
    }
    function aplicar() {
      const modoAtual = lerModoPreferido();
      injetarEstilos();
      aplicarClasseVisualGlobal(modoAtual);
      atualizarRelogioTopoPorModo(modoAtual);
      if (modoAtual === "adaptada") aplicarIconesJanelas();
      estruturaCache = estaNaPaginaVisaoGeralPersonagem() ? encontrarBlocosResumoOriginal() : null;
      presCache = encontrarApresentacaoOriginal();
      if (!estruturaCache && !presCache) return;
      if (modoAtual === "original") {
        ativarModoOriginal();
      } else {
        ativarModoOrganizado();
      }
    }
    function init() {
      if (!document.body) return;
      if (window.__PM_CHAR_RESUMO_LOADED__) return;
      window.__PM_CHAR_RESUMO_LOADED__ = true;
      aplicar();
    }
    return {
      init,
      setModo
    };
  })();

  // src/background/organizador-repertorio.js
  var ModuloOrganizadorRepertorio = /* @__PURE__ */ (() => {
    const STORAGE_PREFIX = "pm_repertorio_";
    const STORAGE_KEY_GRUPOS = "grupos";
    const STORAGE_KEY_COR_PROPRIA = "propriaColor";
    const STORAGE_KEY_COR_NAO_PROPRIA = "naoPropriaColor";
    const STORAGE_KEY_COR_SETLIST = "setlistColor";
    const GRUPOS_PADRAO_INICIAIS = ["BH", "RA", "PR", "MB", "MM", "MR"];
    const LEGENDAS_GRUPOS_PADRAO = [
      ["BH", "Big hit"],
      ["RA", "Repertório atual"],
      ["PR", "Próximo repertório"],
      ["MB", "Músicas boas"],
      ["MM", "Músicas medianas"],
      ["MR", "Músicas ruins"],
      ["N", "Nenhum"]
    ];
    const COOLDOWN_BASE_MS = 1350;
    const COOLDOWN_JITTER_MS = 250;
    const STYLE_ID = "pm-br-repertoire-styles";
    const PANEL_ID = "pm-br-repertoire-panel";
    function estaNaPaginaRepertorio() {
      const path = window.location.pathname || "";
      return /^\/World\/Popmundo\.aspx\/Artist\/Repertoire\/\d+(?:\/)?$/i.test(path);
    }
    function obterBandId() {
      const path = window.location.pathname || "";
      const matchPath = path.match(/\/Artist\/Repertoire\/(\d+)(?:\/|$)/i);
      if (matchPath) return matchPath[1];
      const semQuery = window.location.href.split("?")[0].split("#")[0].replace(/\/+$/, "");
      const ultimo = semQuery.split("/").pop() || "";
      return /^\d+$/.test(ultimo) ? ultimo : "";
    }
    function gmGet(chave, padrao = null) {
      const chavePref = `${STORAGE_PREFIX}${chave}`;
      try {
        if (typeof GM_getValue === "function") {
          const val = GM_getValue(chavePref, void 0);
          if (val !== void 0) return val;
          const legado = GM_getValue(chave, void 0);
          if (legado !== void 0) {
            GM_setValue(chavePref, legado);
            return legado;
          }
          return padrao;
        }
      } catch (_) {
      }
      try {
        const raw = localStorage.getItem(chavePref);
        return raw === null ? padrao : JSON.parse(raw);
      } catch (_) {
        return padrao;
      }
    }
    function gmSet(chave, valor) {
      const chavePref = `${STORAGE_PREFIX}${chave}`;
      try {
        if (typeof GM_setValue === "function") {
          GM_setValue(chavePref, valor);
          return;
        }
      } catch (_) {
      }
      try {
        localStorage.setItem(chavePref, JSON.stringify(valor));
      } catch (_) {
      }
    }
    function gmDelete(chave) {
      const chavePref = `${STORAGE_PREFIX}${chave}`;
      try {
        if (typeof GM_deleteValue === "function") {
          GM_deleteValue(chavePref);
          return;
        }
        if (typeof GM_setValue === "function") {
          GM_setValue(chavePref, null);
          return;
        }
      } catch (_) {
      }
      try {
        localStorage.removeItem(chavePref);
      } catch (_) {
      }
    }
    function limparTexto2(str) {
      return String(str || "").replace(/\s+/g, " ").trim();
    }
    function aguardar(ms) {
      return new Promise((resolve) => window.setTimeout(resolve, ms));
    }
    function lerGruposGlobais() {
      const salvo = gmGet(STORAGE_KEY_GRUPOS, []);
      if (!Array.isArray(salvo)) return [];
      return Array.from(new Set(salvo.filter((g) => typeof g === "string" && g.trim())));
    }
    function salvarGruposGlobais(lista) {
      const limpa = Array.from(new Set((lista || []).filter((g) => typeof g === "string" && g.trim())));
      gmSet(STORAGE_KEY_GRUPOS, limpa);
      return limpa;
    }
    function obterGruposDaBanda(listaGrupos, bandId) {
      const prefixo = `${bandId}_`;
      return listaGrupos.filter((g) => g.startsWith(prefixo));
    }
    function nomeExibicaoGrupo(grupoCompleto, bandId) {
      const prefixo = `${bandId}_`;
      return grupoCompleto.startsWith(prefixo) ? grupoCompleto.slice(prefixo.length) : grupoCompleto;
    }
    function obterSongIdDeLink(linkEl) {
      if (!linkEl) return "";
      const href = linkEl.getAttribute("href") || "";
      const match = href.match(/\/(?:Artist|Character)\/Song\/(\d+)(?:[/?#]|$)/i) || href.match(/\/(\d+)(?:[?#]|$)/);
      return match ? match[1] : "";
    }
    function extrairNomeOriginalMusica(linkEl) {
      if (!linkEl) return "";
      if (linkEl.dataset.pmBrBaseName) return linkEl.dataset.pmBrBaseName;
      const texto = limparTexto2(linkEl.textContent);
      const semNotas = texto.replace(/\s*\(\d+\s*\/\s*\d+\)\s*$/, "").trim();
      linkEl.dataset.pmBrBaseName = semNotas || texto;
      return linkEl.dataset.pmBrBaseName;
    }
    function lerCacheMusica(bandId, songId) {
      if (!bandId || !songId) return null;
      const novo = gmGet(`${bandId}_songdata_${songId}`, null);
      if (novo && typeof novo === "object" && novo.notaMelodia !== void 0 && novo.notaLetra !== void 0) {
        return novo;
      }
      const legado = gmGet(`${bandId}_${songId}`, null);
      if (legado && typeof legado === "object" && legado.notaMelodia !== void 0 && legado.notaLetra !== void 0) {
        gmSet(`${bandId}_songdata_${songId}`, legado);
        return legado;
      }
      return null;
    }
    function salvarCacheMusica(bandId, songId, songData) {
      if (!bandId || !songId || !songData) return;
      gmSet(`${bandId}_songdata_${songId}`, songData);
    }
    function injetarEstilos() {
      if (document.getElementById(STYLE_ID)) return;
      const style = document.createElement("style");
      style.id = STYLE_ID;
      style.textContent = `
            .pm-br-launcher-btn {
                margin-left: 10px !important;
                vertical-align: middle !important;
                font-size: 11px !important;
                font-weight: 600 !important;
                line-height: 1.25 !important;
                padding: 3px 9px !important;
                cursor: pointer !important;
            }
            .pm-br-launcher-btn.pm-br-active {
                outline: 1px solid #3b82f6;
            }
            #${PANEL_ID} {
                margin-bottom: 10px;
            }
            #${PANEL_ID} .pm-br-body {
                padding: 8px 10px;
                font-size: 11px;
                color: #1f2937;
            }
            #${PANEL_ID} .pm-br-row {
                display: flex;
                align-items: center;
                flex-wrap: wrap;
                gap: 10px;
                margin-bottom: 8px;
            }
            #${PANEL_ID} .pm-br-row:last-child {
                margin-bottom: 0;
            }
            #${PANEL_ID} .pm-br-color-label {
                display: inline-flex;
                align-items: center;
                gap: 6px;
                font-weight: 600;
                cursor: pointer;
            }
            #${PANEL_ID} input[type="color"] {
                width: 28px;
                height: 20px;
                padding: 0;
                border: 1px solid #9ca3af;
                border-radius: 3px;
                background: #ffffff;
                cursor: pointer;
            }
            #${PANEL_ID} .pm-br-actions {
                display: flex;
                align-items: center;
                flex-wrap: wrap;
                gap: 6px;
                padding-top: 7px;
                border-top: 1px solid #d1d5db;
            }
            #${PANEL_ID} .pm-br-status-bar {
                margin-top: 7px;
                padding-top: 6px;
                border-top: 1px solid #e5e7eb;
                display: flex;
                align-items: center;
                justify-content: space-between;
                flex-wrap: wrap;
                gap: 8px;
                font-size: 10.5px;
                color: #374151;
            }
            #${PANEL_ID} .pm-br-status-text.pm-br-ok {
                color: #166534;
                font-weight: 600;
            }
            #${PANEL_ID} .pm-br-status-text.pm-br-err {
                color: #b91c1c;
                font-weight: 600;
            }
            #${PANEL_ID} .pm-br-intro-balloon {
                margin: 0 0 8px 0;
                padding: 6px 9px;
                background-color: #ffffff;
                border: 1px solid #d1d5db;
                border-radius: 5px;
                font-size: 10.5px;
                line-height: 1.4;
                color: #374151;
            }
            #${PANEL_ID} .pm-br-info-balloon {
                margin-top: 6px;
                padding: 6px 9px;
                background-color: #ffffff;
                border: 1px solid #d1d5db;
                border-radius: 5px;
                font-size: 10.5px;
                line-height: 1.4;
                color: #374151;
            }
            #${PANEL_ID} .pm-br-legend-title {
                font-weight: 700;
                color: #111827;
                margin-bottom: 4px;
            }
            #${PANEL_ID} .pm-br-legend-grid {
                display: grid;
                grid-template-columns: repeat(auto-fit, minmax(150px, max-content));
                gap: 2px 16px;
            }
            #${PANEL_ID} .pm-br-legend-item strong {
                color: #111827;
            }
            .pm-br-accordion-row > td {
                padding: 4px 0 !important;
                border: none !important;
                background: transparent !important;
            }
            .pm-br-accordion-header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                background: linear-gradient(to bottom, #6c7c84 0%, #526168 100%);
                color: #ffffff;
                font-weight: 700;
                padding: 7px 11px;
                cursor: pointer;
                border-radius: 5px;
                font-size: 11px;
                user-select: none;
                transition: filter 0.15s ease;
            }
            .pm-br-accordion-header:hover {
                filter: brightness(1.06);
            }
            .pm-br-accordion-arrow {
                font-size: 10px;
                opacity: 0.9;
            }
            .pm-br-accordion-content {
                display: none;
                border: 1px solid #b5b5b5;
                border-top: none;
                border-radius: 0 0 5px 5px;
                background-color: #ffffff;
                overflow-x: auto;
            }
            .pm-br-accordion-content.open {
                display: block;
            }
            .pm-br-accordion-table {
                width: 100%;
                border-collapse: collapse;
                margin: 0 !important;
            }
            .pm-br-accordion-table td {
                padding: 4px 6px !important;
                vertical-align: middle;
                border-bottom: 1px solid #e5e7eb;
            }
            .pm-br-accordion-table tr:last-child td {
                border-bottom: none;
            }
            .pm-br-accordion-empty {
                padding: 8px 10px;
                font-size: 11px;
                color: #6b7280;
                font-style: italic;
            }
            .pm-br-group-select {
                max-width: 56px;
                min-width: 40px;
                font-size: 10.5px;
                padding: 2px 3px;
            }
            th.pm-br-col-grupo,
            td.pm-br-cell-grupo {
                width: 1%;
                white-space: nowrap;
                text-align: center;
            }
            .pm-br-modal-overlay {
                position: fixed;
                inset: 0;
                background: rgba(0, 0, 0, 0.45);
                z-index: 2147483640;
                display: flex;
                align-items: center;
                justify-content: center;
            }
            .pm-br-modal-dialog {
                width: 320px;
                max-width: calc(100vw - 24px);
                background: #eeeeee;
                border: 1px solid #9ca3af;
                border-radius: 7px;
                box-shadow: 0 8px 24px rgba(0, 0, 0, 0.28);
                overflow: hidden;
                font-family: Arial, sans-serif;
                color: #111827;
            }
            .pm-br-modal-header {
                padding: 7px 10px;
                background: linear-gradient(to bottom, #8c96a0 0%, #6d7782 100%);
                color: #ffffff;
                font-size: 12px;
                font-weight: 700;
            }
            .pm-br-modal-body {
                padding: 12px;
                font-size: 11.5px;
            }
            .pm-br-modal-body input[type="text"],
            .pm-br-modal-body select {
                width: 100%;
                box-sizing: border-box;
                padding: 5px 7px;
                margin-top: 6px;
                border: 1px solid #b5b5b5;
                border-radius: 4px;
                font-size: 11.5px;
                background: #ffffff;
                color: #111827;
            }
            .pm-br-modal-footer {
                display: flex;
                justify-content: flex-end;
                gap: 6px;
                margin-top: 12px;
            }
        `;
      document.head.appendChild(style);
    }
    function abrirModalCustom({ titulo, construirConteudo, textoConfirmar = "Confirmar", onConfirmar }) {
      const overlay = document.createElement("div");
      overlay.className = "pm-br-modal-overlay";
      const dialog = document.createElement("div");
      dialog.className = "pm-br-modal-dialog";
      const header = document.createElement("div");
      header.className = "pm-br-modal-header";
      header.textContent = titulo;
      const body = document.createElement("div");
      body.className = "pm-br-modal-body";
      const erroEl = document.createElement("div");
      erroEl.style.cssText = "color:#b91c1c;font-size:11px;margin-top:6px;display:none;font-weight:600;";
      const fechar = () => overlay.remove();
      const mostrarErro = (msg) => {
        erroEl.textContent = msg;
        erroEl.style.display = msg ? "block" : "none";
      };
      const refs = construirConteudo(body, fechar, mostrarErro) || {};
      body.appendChild(erroEl);
      const footer = document.createElement("div");
      footer.className = "pm-br-modal-footer";
      const btnCancelar = document.createElement("input");
      btnCancelar.type = "button";
      btnCancelar.className = "cnf";
      btnCancelar.value = "Cancelar";
      btnCancelar.addEventListener("click", fechar);
      const btnConfirmar = document.createElement("input");
      btnConfirmar.type = "submit";
      btnConfirmar.className = "cnf";
      btnConfirmar.value = textoConfirmar;
      btnConfirmar.addEventListener("click", (e) => {
        e.preventDefault();
        onConfirmar(refs, fechar, mostrarErro);
      });
      footer.appendChild(btnCancelar);
      footer.appendChild(btnConfirmar);
      body.appendChild(footer);
      dialog.appendChild(header);
      dialog.appendChild(body);
      overlay.appendChild(dialog);
      overlay.addEventListener("click", (e) => {
        if (e.target === overlay) fechar();
      });
      document.body.appendChild(overlay);
      return { overlay, dialog, fechar, refs };
    }
    function encontrarTituloRepertorio(table) {
      const escopo = document.getElementById("ppm-content") || document.body;
      const headers = Array.from(escopo.querySelectorAll("h1, h2")).filter((h) => !h.closest(`#${PANEL_ID}, #tablesongs`));
      const porTexto = headers.find((h) => /repert[oó]rio\s+do\s+artista|artist\s+repertoire|repertoire/i.test(limparTexto2(h.textContent)));
      if (porTexto) return porTexto;
      const primeiroH1 = escopo.querySelector("h1");
      if (primeiroH1) return primeiroH1;
      return table ? table.previousElementSibling : null;
    }
    function montarOrganizador(bandId, table, tbody, thead) {
      let grupos = lerGruposGlobais();
      const jaInicializouPadrao = Boolean(gmGet(`${bandId}_default_groups_seeded_v3`, false));
      if (!jaInicializouPadrao) {
        const novosPadrao = GRUPOS_PADRAO_INICIAIS.map((nome) => `${bandId}_${nome}`).filter((chave) => !grupos.includes(chave));
        if (novosPadrao.length > 0) {
          grupos = salvarGruposGlobais([...grupos, ...novosPadrao]);
        }
        gmSet(`${bandId}_default_groups_seeded_v3`, true);
      }
      let accordionMap = {};
      let processandoFetch = false;
      let pausadoFetch = false;
      const linhasOriginaisMusicas = Array.from(tbody.children).filter((tr) => {
        if (tr.tagName !== "TR" || tr.classList.contains("pm-br-accordion-row")) return false;
        return Boolean(tr.querySelector('a[id*="lnkArtistSong"], a[href*="/Song/"]'));
      });
      const panel = document.createElement("div");
      panel.id = PANEL_ID;
      panel.className = "box";
      const h2 = document.createElement("h2");
      h2.textContent = "Organizador de Repertório";
      panel.appendChild(h2);
      const panelBody = document.createElement("div");
      panelBody.className = "pm-br-body";
      const introBalloon = document.createElement("div");
      introBalloon.className = "pm-br-intro-balloon";
      introBalloon.textContent = "No primeiro uso o organizador irá identificar as músicas e catalogar, ficando salvo. Ao incluir novas músicas no repertório, ele identificará e catalogará elas também.";
      panelBody.appendChild(introBalloon);
      const rowCores = document.createElement("div");
      rowCores.className = "pm-br-row";
      const lblPropria = document.createElement("label");
      lblPropria.className = "pm-br-color-label";
      lblPropria.textContent = "Música própria:";
      const inputCorPropria = document.createElement("input");
      inputCorPropria.type = "color";
      inputCorPropria.value = gmGet(STORAGE_KEY_COR_PROPRIA, "#000000");
      lblPropria.appendChild(inputCorPropria);
      const lblNaoPropria = document.createElement("label");
      lblNaoPropria.className = "pm-br-color-label";
      lblNaoPropria.textContent = "Comprada / Cover:";
      const inputCorNaoPropria = document.createElement("input");
      inputCorNaoPropria.type = "color";
      inputCorNaoPropria.value = gmGet(STORAGE_KEY_COR_NAO_PROPRIA, "#008000");
      lblNaoPropria.appendChild(inputCorNaoPropria);
      const lblSetlist = document.createElement("label");
      lblSetlist.className = "pm-br-color-label";
      lblSetlist.title = "Cor das músicas que estão no setlist atual";
      lblSetlist.textContent = "Música no setlist:";
      const inputCorSetlist = document.createElement("input");
      inputCorSetlist.type = "color";
      inputCorSetlist.value = gmGet(STORAGE_KEY_COR_SETLIST, "#1f5f99");
      lblSetlist.appendChild(inputCorSetlist);
      const btnSalvarCores = document.createElement("input");
      btnSalvarCores.type = "button";
      btnSalvarCores.className = "cnf";
      btnSalvarCores.value = "Salvar Cores";
      rowCores.appendChild(lblPropria);
      rowCores.appendChild(lblNaoPropria);
      rowCores.appendChild(lblSetlist);
      rowCores.appendChild(btnSalvarCores);
      panelBody.appendChild(rowCores);
      const rowAcoes = document.createElement("div");
      rowAcoes.className = "pm-br-actions";
      const btnCriarGrupo = document.createElement("input");
      btnCriarGrupo.type = "button";
      btnCriarGrupo.className = "cnf";
      btnCriarGrupo.value = "Criar novo grupo";
      const btnRenomearGrupo = document.createElement("input");
      btnRenomearGrupo.type = "button";
      btnRenomearGrupo.className = "cnf";
      btnRenomearGrupo.value = "Renomear Grupo";
      const btnDeletarGrupo = document.createElement("input");
      btnDeletarGrupo.type = "button";
      btnDeletarGrupo.className = "cnf";
      btnDeletarGrupo.value = "Deletar Grupos";
      const btnCriarBackup = document.createElement("input");
      btnCriarBackup.type = "button";
      btnCriarBackup.className = "cnf";
      btnCriarBackup.value = "Criar Backup";
      const btnRestaurarBackup = document.createElement("input");
      btnRestaurarBackup.type = "button";
      btnRestaurarBackup.className = "cnf";
      btnRestaurarBackup.value = "Restaurar Backup";
      const btnReescanearNotas = document.createElement("input");
      btnReescanearNotas.type = "button";
      btnReescanearNotas.className = "cnf";
      btnReescanearNotas.value = "Atualizar notas";
      btnReescanearNotas.title = "Reconsulta via fetch todas as músicas para atualizar notas (Melodia/Letra)";
      const btnPausarFetch = document.createElement("input");
      btnPausarFetch.type = "button";
      btnPausarFetch.className = "cnf";
      btnPausarFetch.value = "Pausar busca";
      btnPausarFetch.style.display = "none";
      rowAcoes.appendChild(btnCriarGrupo);
      rowAcoes.appendChild(btnRenomearGrupo);
      rowAcoes.appendChild(btnDeletarGrupo);
      rowAcoes.appendChild(btnCriarBackup);
      rowAcoes.appendChild(btnRestaurarBackup);
      rowAcoes.appendChild(btnReescanearNotas);
      rowAcoes.appendChild(btnPausarFetch);
      panelBody.appendChild(rowAcoes);
      const statusBar = document.createElement("div");
      statusBar.className = "pm-br-status-bar";
      const statusText = document.createElement("span");
      statusText.className = "pm-br-status-text";
      statusText.textContent = "Pronto.";
      statusBar.appendChild(statusText);
      panelBody.appendChild(statusBar);
      const infoBalloon = document.createElement("div");
      infoBalloon.className = "pm-br-info-balloon";
      const legendTitle = document.createElement("div");
      legendTitle.className = "pm-br-legend-title";
      legendTitle.textContent = "Legendas";
      infoBalloon.appendChild(legendTitle);
      const legendGrid = document.createElement("div");
      legendGrid.className = "pm-br-legend-grid";
      LEGENDAS_GRUPOS_PADRAO.forEach(([sigla, desc]) => {
        const itemLeg = document.createElement("div");
        itemLeg.className = "pm-br-legend-item";
        const bSigla = document.createElement("strong");
        bSigla.textContent = sigla;
        itemLeg.appendChild(bSigla);
        itemLeg.appendChild(document.createTextNode(` - ${desc}`));
        legendGrid.appendChild(itemLeg);
      });
      infoBalloon.appendChild(legendGrid);
      panelBody.appendChild(infoBalloon);
      panel.appendChild(panelBody);
      table.parentNode.insertBefore(panel, table);
      function definirStatus(texto, tipo = "") {
        statusText.textContent = texto;
        statusText.className = `pm-br-status-text${tipo ? ` pm-br-${tipo}` : ""}`;
      }
      const infoColIdx = (() => {
        if (thead) {
          const ths = Array.from(thead.querySelectorAll("tr th"));
          const idx = ths.findIndex((th) => /^info\b/i.test(limparTexto2(th.textContent)));
          if (idx !== -1) return idx;
        }
        return 3;
      })();
      const srcIconePadraoInfo = (() => {
        const contagem = /* @__PURE__ */ new Map();
        linhasOriginaisMusicas.forEach((tr) => {
          const tdInfo = tr.children[infoColIdx];
          if (!tdInfo) return;
          const imgPrimaria = Array.from(tdInfo.querySelectorAll("img")).find((img) => {
            const meta = `${img.getAttribute("src") || ""} ${img.getAttribute("alt") || ""} ${img.getAttribute("title") || ""}`;
            return !/cash|money|dollar|coin|price|buy|sale|bag|dinheiro|pre[çc]o/i.test(meta);
          });
          if (!imgPrimaria) return;
          const src = imgPrimaria.getAttribute("src") || "";
          if (src) contagem.set(src, (contagem.get(src) || 0) + 1);
        });
        let maisComum = "";
        let maiorQtd = 0;
        contagem.forEach((qtd, src) => {
          if (qtd > maiorQtd) {
            maiorQtd = qtd;
            maisComum = src;
          }
        });
        return contagem.size >= 2 ? maisComum : "";
      })();
      function estaNoSetlistLinha(tr) {
        if (!tr) return false;
        const todasImgs = Array.from(tr.querySelectorAll("img"));
        const achouPorMeta = todasImgs.some((img) => {
          const parentA = img.closest("a");
          const meta = `${img.getAttribute("src") || ""} ${img.getAttribute("alt") || ""} ${img.getAttribute("title") || ""} ${parentA ? parentA.getAttribute("title") || "" : ""}`;
          return /setlist|repert[oó]rio|repertoire|playlist|scroll|paper|sheet|page|document|pergaminho|papel|on\s*setlist|in\s*setlist|est[áa]\s+no\s+(?:setlist|repert[oó]rio)/i.test(meta);
        });
        if (achouPorMeta) return true;
        const tdInfo = tr.children[infoColIdx];
        if (tdInfo && srcIconePadraoInfo) {
          const imgPrimaria = Array.from(tdInfo.querySelectorAll("img")).find((img) => {
            const meta = `${img.getAttribute("src") || ""} ${img.getAttribute("alt") || ""} ${img.getAttribute("title") || ""}`;
            return !/cash|money|dollar|coin|price|buy|sale|bag|dinheiro|pre[çc]o/i.test(meta);
          });
          if (imgPrimaria && (imgPrimaria.getAttribute("src") || "") !== srcIconePadraoInfo) {
            return true;
          }
        }
        return false;
      }
      function obterLinksMusicasTabela() {
        const lista = [];
        linhasOriginaisMusicas.forEach((tr) => {
          const links = Array.from(tr.querySelectorAll('a[id*="lnkArtistSong"], a[href*="/Song/"]')).filter((a) => !a.querySelector("img"));
          if (links.length === 0) return;
          const linkPrincipal = links.find((a) => (a.id || "").includes("lnkArtistSong")) || links[0];
          if (linkPrincipal) {
            const songId = obterSongIdDeLink(linkPrincipal);
            if (songId) {
              extrairNomeOriginalMusica(linkPrincipal);
              lista.push({ tr, link: linkPrincipal, songId, noSetlist: estaNoSetlistLinha(tr) });
            }
          }
        });
        return lista;
      }
      const musicasTabela = obterLinksMusicasTabela();
      function aplicarCorMusica(linkElement, songData, noSetlist) {
        if (!linkElement) return;
        const corSetlist = gmGet(STORAGE_KEY_COR_SETLIST, "#1f5f99");
        const corPropria = gmGet(STORAGE_KEY_COR_PROPRIA, "#000000");
        const corNaoPropria = gmGet(STORAGE_KEY_COR_NAO_PROPRIA, "#008000");
        if (noSetlist) {
          linkElement.style.color = corSetlist;
        } else if (songData) {
          linkElement.style.color = songData.bandaPropria ? corPropria : corNaoPropria;
        }
      }
      function aplicarExibicaoMusica(songData, linkElement, noSetlist = false) {
        if (!songData || !linkElement) return;
        const nomeBase = extrairNomeOriginalMusica(linkElement);
        linkElement.textContent = `${nomeBase} (${songData.notaMelodia}/${songData.notaLetra})`;
        aplicarCorMusica(linkElement, songData, noSetlist);
      }
      function reaplicarCoresNaTela() {
        musicasTabela.forEach(({ songId, link, tr, noSetlist }) => {
          const emSetlist = typeof noSetlist === "boolean" ? noSetlist : estaNoSetlistLinha(tr);
          const cache = lerCacheMusica(bandId, songId);
          if (cache) {
            aplicarExibicaoMusica(cache, link, emSetlist);
          } else {
            aplicarCorMusica(link, null, emSetlist);
          }
        });
      }
      reaplicarCoresNaTela();
      inputCorPropria.addEventListener("input", () => {
        gmSet(STORAGE_KEY_COR_PROPRIA, inputCorPropria.value);
        reaplicarCoresNaTela();
      });
      inputCorNaoPropria.addEventListener("input", () => {
        gmSet(STORAGE_KEY_COR_NAO_PROPRIA, inputCorNaoPropria.value);
        reaplicarCoresNaTela();
      });
      inputCorSetlist.addEventListener("input", () => {
        gmSet(STORAGE_KEY_COR_SETLIST, inputCorSetlist.value);
        reaplicarCoresNaTela();
      });
      btnSalvarCores.addEventListener("click", () => {
        gmSet(STORAGE_KEY_COR_PROPRIA, inputCorPropria.value);
        gmSet(STORAGE_KEY_COR_NAO_PROPRIA, inputCorNaoPropria.value);
        gmSet(STORAGE_KEY_COR_SETLIST, inputCorSetlist.value);
        reaplicarCoresNaTela();
        definirStatus("Cores salvas e aplicadas com sucesso.", "ok");
      });
      if (thead) {
        const headerRow = thead.querySelector("tr");
        if (headerRow && !headerRow.querySelector(".pm-br-col-grupo")) {
          const th = document.createElement("th");
          th.className = "pm-br-col-grupo";
          th.textContent = "Grupo";
          headerRow.appendChild(th);
        }
      }
      const totalColunasTabela = Math.max(
        1,
        thead ? thead.querySelectorAll("tr th").length : 0,
        linhasOriginaisMusicas[0] ? linhasOriginaisMusicas[0].children.length + 1 : 1
      );
      function atualizarContadorAccordion(grupo) {
        const infoAcc = accordionMap[grupo];
        if (!infoAcc) return;
        const qtd = infoAcc.tbodyEl.querySelectorAll("tr").length;
        infoAcc.titleSpan.textContent = `Grupo: ${nomeExibicaoGrupo(grupo, bandId)} (${qtd})`;
        infoAcc.emptyEl.style.display = qtd === 0 ? "block" : "none";
        infoAcc.tableEl.style.display = qtd === 0 ? "none" : "table";
      }
      function criarAccordionParaGrupo(grupo) {
        const accordionRow = document.createElement("tr");
        accordionRow.className = "pm-br-accordion-row";
        accordionRow.dataset.pmBrGrupo = grupo;
        const accordionCell = document.createElement("td");
        accordionCell.setAttribute("colspan", String(totalColunasTabela));
        const accordionHeader = document.createElement("div");
        accordionHeader.className = "pm-br-accordion-header";
        const titleSpan = document.createElement("span");
        titleSpan.textContent = `Grupo: ${nomeExibicaoGrupo(grupo, bandId)} (0)`;
        const arrowSpan = document.createElement("span");
        arrowSpan.className = "pm-br-accordion-arrow";
        arrowSpan.textContent = "▼";
        accordionHeader.appendChild(titleSpan);
        accordionHeader.appendChild(arrowSpan);
        const accordionContent = document.createElement("div");
        accordionContent.className = "pm-br-accordion-content";
        const tableInterna = document.createElement("table");
        tableInterna.className = "pm-br-accordion-table";
        const tbodyInterno = document.createElement("tbody");
        tableInterna.appendChild(tbodyInterno);
        const emptyEl = document.createElement("div");
        emptyEl.className = "pm-br-accordion-empty";
        emptyEl.textContent = "Nenhuma música neste grupo.";
        accordionContent.appendChild(tableInterna);
        accordionContent.appendChild(emptyEl);
        accordionHeader.addEventListener("click", () => {
          const abriu = !accordionContent.classList.contains("open");
          accordionContent.classList.toggle("open", abriu);
          arrowSpan.textContent = abriu ? "▲" : "▼";
        });
        accordionCell.appendChild(accordionHeader);
        accordionCell.appendChild(accordionContent);
        accordionRow.appendChild(accordionCell);
        return {
          rowEl: accordionRow,
          contentEl: accordionContent,
          tableEl: tableInterna,
          tbodyEl: tbodyInterno,
          titleSpan,
          emptyEl
        };
      }
      function popularOpcoesSelectGrupo(select, songId) {
        const valorAtual = gmGet(`${bandId}_song_${songId}_group`, "");
        select.innerHTML = "";
        const optNenhum = document.createElement("option");
        optNenhum.value = "";
        optNenhum.textContent = "N";
        optNenhum.title = "Nenhum";
        select.appendChild(optNenhum);
        const gruposBanda = obterGruposDaBanda(grupos, bandId);
        gruposBanda.forEach((grupo) => {
          const opt = document.createElement("option");
          opt.value = grupo;
          opt.textContent = nomeExibicaoGrupo(grupo, bandId);
          select.appendChild(opt);
        });
        select.value = valorAtual && accordionMap[valorAtual] ? valorAtual : "";
      }
      function atualizarTodosSelectsEAccordions() {
        Object.values(accordionMap).forEach((infoAcc) => {
          Array.from(infoAcc.tbodyEl.children).forEach((tr) => tbody.appendChild(tr));
          infoAcc.rowEl.remove();
        });
        accordionMap = {};
        const gruposBanda = obterGruposDaBanda(grupos, bandId);
        const referenciaPrimeiro = tbody.querySelector("tr");
        gruposBanda.forEach((grupo) => {
          const infoAcc = criarAccordionParaGrupo(grupo);
          if (referenciaPrimeiro) {
            tbody.insertBefore(infoAcc.rowEl, referenciaPrimeiro);
          } else {
            tbody.appendChild(infoAcc.rowEl);
          }
          accordionMap[grupo] = infoAcc;
        });
        linhasOriginaisMusicas.forEach((row) => {
          const link = row.querySelector('a[id*="lnkArtistSong"], a[href*="/Song/"]');
          const songId = obterSongIdDeLink(link);
          if (!songId) return;
          let cellSelect = row.querySelector("td.pm-br-cell-grupo");
          let select = cellSelect ? cellSelect.querySelector("select.pm-br-group-select") : null;
          if (!cellSelect) {
            cellSelect = document.createElement("td");
            cellSelect.className = "pm-br-cell-grupo";
            select = document.createElement("select");
            select.className = "pm-br-group-select";
            cellSelect.appendChild(select);
            row.appendChild(cellSelect);
            select.addEventListener("change", () => {
              const grupoAntigo = gmGet(`${bandId}_song_${songId}_group`, "");
              const selecionado = select.value;
              gmSet(`${bandId}_song_${songId}_group_manual`, true);
              gmDelete(`${bandId}_song_${songId}_group_auto`);
              if (selecionado && accordionMap[selecionado]) {
                gmSet(`${bandId}_song_${songId}_group`, selecionado);
                accordionMap[selecionado].tbodyEl.appendChild(row);
                accordionMap[selecionado].contentEl.classList.add("open");
                const arrow = accordionMap[selecionado].rowEl.querySelector(".pm-br-accordion-arrow");
                if (arrow) arrow.textContent = "▲";
              } else {
                gmDelete(`${bandId}_song_${songId}_group`);
                tbody.appendChild(row);
              }
              if (grupoAntigo && accordionMap[grupoAntigo]) {
                atualizarContadorAccordion(grupoAntigo);
              }
              if (selecionado && accordionMap[selecionado]) {
                atualizarContadorAccordion(selecionado);
              }
            });
          }
          popularOpcoesSelectGrupo(select, songId);
          const grupoSalvo = gmGet(`${bandId}_song_${songId}_group`, "");
          if (grupoSalvo && accordionMap[grupoSalvo]) {
            accordionMap[grupoSalvo].tbodyEl.appendChild(row);
          } else {
            tbody.appendChild(row);
          }
        });
        Object.keys(accordionMap).forEach(atualizarContadorAccordion);
      }
      atualizarTodosSelectsEAccordions();
      btnCriarGrupo.addEventListener("click", () => {
        abrirModalCustom({
          titulo: "Criar novo grupo",
          textoConfirmar: "Criar grupo",
          construirConteudo(body) {
            const lbl = document.createElement("div");
            lbl.textContent = "Digite o nome do novo grupo para esta banda:";
            const inp = document.createElement("input");
            inp.type = "text";
            inp.placeholder = "Ex.: Acústicas, Show Principal, Covers...";
            body.appendChild(lbl);
            body.appendChild(inp);
            window.setTimeout(() => inp.focus(), 20);
            return { inp };
          },
          onConfirmar({ inp }, fechar, mostrarErro) {
            const nomeLimpo = limparTexto2(inp.value);
            if (!nomeLimpo) {
              mostrarErro("Informe um nome válido para o grupo.");
              return;
            }
            const chaveGrupo = `${bandId}_${nomeLimpo}`;
            if (grupos.includes(chaveGrupo)) {
              mostrarErro(`O grupo "${nomeLimpo}" já existe nesta banda.`);
              return;
            }
            grupos = salvarGruposGlobais([...grupos, chaveGrupo]);
            atualizarTodosSelectsEAccordions();
            fechar();
            definirStatus(`Grupo "${nomeLimpo}" criado com sucesso.`, "ok");
          }
        });
      });
      btnRenomearGrupo.addEventListener("click", () => {
        const gruposBanda = obterGruposDaBanda(grupos, bandId);
        if (gruposBanda.length === 0) {
          definirStatus("Não há grupos cadastrados para esta banda.", "err");
          return;
        }
        abrirModalCustom({
          titulo: "Renomear Grupo",
          textoConfirmar: "Salvar nome",
          construirConteudo(body) {
            const lblSel = document.createElement("div");
            lblSel.textContent = "Qual grupo deseja alterar o nome?";
            const sel = document.createElement("select");
            gruposBanda.forEach((grupo) => {
              const opt = document.createElement("option");
              opt.value = grupo;
              opt.textContent = nomeExibicaoGrupo(grupo, bandId);
              sel.appendChild(opt);
            });
            const lblNovo = document.createElement("div");
            lblNovo.textContent = "Novo nome do grupo:";
            lblNovo.style.marginTop = "10px";
            const inpNovo = document.createElement("input");
            inpNovo.type = "text";
            inpNovo.value = nomeExibicaoGrupo(sel.value, bandId);
            sel.addEventListener("change", () => {
              inpNovo.value = nomeExibicaoGrupo(sel.value, bandId);
            });
            body.appendChild(lblSel);
            body.appendChild(sel);
            body.appendChild(lblNovo);
            body.appendChild(inpNovo);
            window.setTimeout(() => {
              inpNovo.focus();
              inpNovo.select();
            }, 20);
            return { sel, inpNovo };
          },
          onConfirmar({ sel, inpNovo }, fechar, mostrarErro) {
            const grupoAntigo = sel.value;
            const nomeAntigo = nomeExibicaoGrupo(grupoAntigo, bandId);
            const novoNome = limparTexto2(inpNovo.value);
            if (!novoNome) {
              mostrarErro("Informe um novo nome válido para o grupo.");
              return;
            }
            if (novoNome === nomeAntigo) {
              fechar();
              return;
            }
            const grupoNovo = `${bandId}_${novoNome}`;
            if (grupos.includes(grupoNovo)) {
              mostrarErro(`Já existe um grupo chamado "${novoNome}" nesta banda.`);
              return;
            }
            musicasTabela.forEach(({ songId }) => {
              const grupoAtual = gmGet(`${bandId}_song_${songId}_group`, "");
              if (grupoAtual === grupoAntigo) {
                gmSet(`${bandId}_song_${songId}_group`, grupoNovo);
              }
            });
            grupos = salvarGruposGlobais(grupos.map((g) => g === grupoAntigo ? grupoNovo : g));
            atualizarTodosSelectsEAccordions();
            fechar();
            definirStatus(`Grupo "${nomeAntigo}" renomeado para "${novoNome}".`, "ok");
          }
        });
      });
      btnDeletarGrupo.addEventListener("click", () => {
        const gruposBanda = obterGruposDaBanda(grupos, bandId);
        if (gruposBanda.length === 0) {
          definirStatus("Não há grupos cadastrados para esta banda.", "err");
          return;
        }
        abrirModalCustom({
          titulo: "Deletar Grupo",
          textoConfirmar: "Deletar",
          construirConteudo(body) {
            const lbl = document.createElement("div");
            lbl.textContent = "Selecione o grupo que deseja excluir:";
            const sel = document.createElement("select");
            gruposBanda.forEach((grupo) => {
              const opt = document.createElement("option");
              opt.value = grupo;
              opt.textContent = nomeExibicaoGrupo(grupo, bandId);
              sel.appendChild(opt);
            });
            body.appendChild(lbl);
            body.appendChild(sel);
            return { sel };
          },
          onConfirmar({ sel }, fechar, mostrarErro) {
            const selecionado = sel.value;
            if (!selecionado) {
              mostrarErro("Selecione um grupo para deletar.");
              return;
            }
            musicasTabela.forEach(({ songId }) => {
              const grupoAtual = gmGet(`${bandId}_song_${songId}_group`, "");
              if (grupoAtual === selecionado) {
                gmDelete(`${bandId}_song_${songId}_group`);
                gmDelete(`${bandId}_song_${songId}_group_auto`);
                gmSet(`${bandId}_song_${songId}_group_manual`, true);
              }
            });
            grupos = salvarGruposGlobais(grupos.filter((g) => g !== selecionado));
            atualizarTodosSelectsEAccordions();
            fechar();
            definirStatus(`Grupo "${nomeExibicaoGrupo(selecionado, bandId)}" deletado.`, "ok");
          }
        });
      });
      btnCriarBackup.addEventListener("click", () => {
        const gruposBanda = obterGruposDaBanda(grupos, bandId);
        const backupData = {
          bandId,
          criadoEm: (/* @__PURE__ */ new Date()).toISOString(),
          grupos: gruposBanda,
          musicas: {}
        };
        gruposBanda.forEach((grupo) => {
          backupData.musicas[grupo] = [];
        });
        musicasTabela.forEach(({ songId, link }) => {
          const grupoSalvo = gmGet(`${bandId}_song_${songId}_group`, "");
          if (grupoSalvo && backupData.musicas[grupoSalvo]) {
            backupData.musicas[grupoSalvo].push({
              songId,
              songName: extrairNomeOriginalMusica(link)
            });
          }
        });
        const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `backup_band_${bandId}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        definirStatus(`Backup criado (${gruposBanda.length} grupo(s) exportado(s)).`, "ok");
      });
      const fileInput = document.createElement("input");
      fileInput.type = "file";
      fileInput.accept = "application/json";
      fileInput.style.display = "none";
      document.body.appendChild(fileInput);
      fileInput.addEventListener("change", (event) => {
        const file = event.target.files && event.target.files[0];
        fileInput.value = "";
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (e) => {
          try {
            const backupData = JSON.parse(String(e.target && e.target.result || "{}"));
            if (String(backupData.bandId || "") !== String(bandId)) {
              definirStatus("O backup selecionado não corresponde a esta banda.", "err");
              return;
            }
            if (!Array.isArray(backupData.grupos) || !backupData.musicas || typeof backupData.musicas !== "object") {
              definirStatus("Arquivo de backup inválido ou corrompido.", "err");
              return;
            }
            const gruposOutrasBandas = grupos.filter((g) => !g.startsWith(`${bandId}_`));
            const gruposRestaurados = backupData.grupos.filter((g) => typeof g === "string" && g.trim()).map((g) => g.startsWith(`${bandId}_`) ? g : `${bandId}_${g}`);
            musicasTabela.forEach(({ songId }) => {
              gmDelete(`${bandId}_song_${songId}_group`);
              gmDelete(`${bandId}_song_${songId}_group_auto`);
              gmDelete(`${bandId}_song_${songId}_group_manual`);
            });
            grupos = salvarGruposGlobais([...gruposOutrasBandas, ...gruposRestaurados]);
            Object.entries(backupData.musicas).forEach(([grupoBruto, musicasLista]) => {
              if (!Array.isArray(musicasLista)) return;
              const grupoNormalizado = grupoBruto.startsWith(`${bandId}_`) ? grupoBruto : `${bandId}_${grupoBruto}`;
              if (!grupos.includes(grupoNormalizado)) return;
              musicasLista.forEach((item) => {
                if (item && item.songId) {
                  const sid = String(item.songId);
                  gmSet(`${bandId}_song_${sid}_group`, grupoNormalizado);
                  gmSet(`${bandId}_song_${sid}_group_manual`, true);
                }
              });
            });
            atualizarTodosSelectsEAccordions();
            definirStatus(`Backup restaurado (${gruposRestaurados.length} grupo(s)).`, "ok");
          } catch (err) {
            definirStatus(`Erro ao ler arquivo de backup: ${err.message}`, "err");
          }
        };
        reader.readAsText(file);
      });
      btnRestaurarBackup.addEventListener("click", () => {
        fileInput.click();
      });
      function extrairDadosPaginaMusica(doc, songNameBase) {
        const escopo = doc.getElementById("ppm-content") || doc.body;
        const boxes = Array.from(escopo.querySelectorAll("div.box"));
        const primeiraBox = boxes[0] || escopo;
        let bandaPropria = false;
        const linkBanda = primeiraBox.querySelector('a[href*="/World/Popmundo.aspx/Artist/"]');
        if (linkBanda) {
          const matchArtist = (linkBanda.getAttribute("href") || "").match(/\/Artist\/(\d+)/i);
          if (matchArtist && matchArtist[1] === bandId) {
            bandaPropria = true;
          }
        }
        const segundaBox = boxes[1] || escopo;
        const linksNotas = Array.from(segundaBox.querySelectorAll("p a[title]")).filter((a) => /\d+\s*\/\s*\d+/.test(a.getAttribute("title") || ""));
        const listaNotas = linksNotas.length >= 2 ? linksNotas : Array.from(segundaBox.querySelectorAll("p a"));
        const melodiaTitle = listaNotas[0] ? listaNotas[0].getAttribute("title") || "" : "";
        const letraTitle = listaNotas[1] ? listaNotas[1].getAttribute("title") || "" : "";
        if (!melodiaTitle || !letraTitle) {
          return null;
        }
        return {
          songName: songNameBase,
          notaMelodia: melodiaTitle.split("/")[0].trim(),
          notaLetra: letraTitle.split("/")[0].trim(),
          bandaPropria
        };
      }
      async function buscarMusicaViaFetch(item) {
        const href = item.link.getAttribute("href") || "";
        const urlAlvo = new URL(href, window.location.origin).href;
        const res = await fetch(urlAlvo, { credentials: "include" });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const html = await res.text();
        if (/\/Default\.aspx(?:$|[?#])|Login\.aspx/i.test(res.url || "") || /id=["'][^"']*btnLogin["']|name=["'][^"']*btnLogin["']/i.test(html)) {
          throw new Error("Sessão do Popmundo expirada. Faça login novamente.");
        }
        const doc = new DOMParser().parseFromString(html, "text/html");
        const nomeBase = extrairNomeOriginalMusica(item.link);
        return extrairDadosPaginaMusica(doc, nomeBase);
      }
      function calcularGrupoAutomatico(songData, noSetlist) {
        if (noSetlist) return "RA";
        if (!songData) return "";
        const mel = parseInt(String(songData.notaMelodia || "").trim(), 10);
        const letN = parseInt(String(songData.notaLetra || "").trim(), 10);
        if (!Number.isFinite(mel) || !Number.isFinite(letN)) return "";
        if (mel === 26 && letN === 26) return "BH";
        if (mel >= 24 && letN >= 24) return "MB";
        if (mel === 23 && (letN === 23 || letN === 24) || mel === 24 && letN === 23) return "MM";
        return "MR";
      }
      function moverLinhaParaGrupoSilencioso(row, songId, grupoNovo) {
        const grupoAntigo = gmGet(`${bandId}_song_${songId}_group`, "");
        if (grupoAntigo === grupoNovo && accordionMap[grupoNovo] && accordionMap[grupoNovo].tbodyEl.contains(row)) {
          return;
        }
        if (!grupoNovo || !accordionMap[grupoNovo]) return;
        gmSet(`${bandId}_song_${songId}_group`, grupoNovo);
        gmSet(`${bandId}_song_${songId}_group_auto`, true);
        accordionMap[grupoNovo].tbodyEl.appendChild(row);
        const select = row.querySelector("select.pm-br-group-select");
        if (select) select.value = grupoNovo;
        if (grupoAntigo && accordionMap[grupoAntigo]) {
          atualizarContadorAccordion(grupoAntigo);
        }
        atualizarContadorAccordion(grupoNovo);
      }
      function autoClassificarMusica(item, songData) {
        if (!item || !item.songId) return;
        const { songId, tr, noSetlist } = item;
        if (gmGet(`${bandId}_song_${songId}_group_manual`, false)) return;
        const grupoSalvo = gmGet(`${bandId}_song_${songId}_group`, "");
        const ehAutoAnterior = Boolean(gmGet(`${bandId}_song_${songId}_group_auto`, false));
        if (grupoSalvo && accordionMap[grupoSalvo] && !ehAutoAnterior) {
          return;
        }
        const siglaAlvo = calcularGrupoAutomatico(songData, noSetlist);
        if (!siglaAlvo) return;
        const chaveAlvo = `${bandId}_${siglaAlvo}`;
        if (!accordionMap[chaveAlvo]) return;
        moverLinhaParaGrupoSilencioso(tr, songId, chaveAlvo);
      }
      async function processarNotasMusicas(forcarTodas = false) {
        if (processandoFetch) return;
        processandoFetch = true;
        pausadoFetch = false;
        btnReescanearNotas.disabled = true;
        btnPausarFetch.style.display = "inline-block";
        btnPausarFetch.value = "Pausar busca";
        const pendentes = [];
        let emCache = 0;
        musicasTabela.forEach((item) => {
          const cached = !forcarTodas ? lerCacheMusica(bandId, item.songId) : null;
          if (cached) {
            aplicarExibicaoMusica(cached, item.link, item.noSetlist);
            autoClassificarMusica(item, cached);
            emCache++;
          } else {
            if (item.noSetlist) {
              autoClassificarMusica(item, null);
            }
            pendentes.push(item);
          }
        });
        if (pendentes.length === 0) {
          definirStatus(`Notas carregadas do cache (${emCache}/${musicasTabela.length} músicas).`, "ok");
          processandoFetch = false;
          btnReescanearNotas.disabled = false;
          btnPausarFetch.style.display = "none";
          return;
        }
        let carregadas = 0;
        try {
          for (let i = 0; i < pendentes.length; i++) {
            if (pausadoFetch) {
              definirStatus(`Busca pausada (${emCache + carregadas}/${musicasTabela.length} músicas). Clique em "Atualizar notas" para continuar.`, "");
              break;
            }
            const item = pendentes[i];
            const nomeBase = extrairNomeOriginalMusica(item.link);
            definirStatus(`Buscando (${i + 1}/${pendentes.length}): ${nomeBase}...`);
            try {
              const dados = await buscarMusicaViaFetch(item);
              if (dados) {
                salvarCacheMusica(bandId, item.songId, dados);
                aplicarExibicaoMusica(dados, item.link, item.noSetlist);
                autoClassificarMusica(item, dados);
                carregadas++;
              }
            } catch (err) {
              if (/sessão|login/i.test(err.message || "")) {
                definirStatus(err.message, "err");
                break;
              }
            }
            if (i < pendentes.length - 1 && !pausadoFetch) {
              const espera = COOLDOWN_BASE_MS + Math.floor(Math.random() * COOLDOWN_JITTER_MS);
              await aguardar(espera);
            }
          }
          if (!pausadoFetch) {
            definirStatus(`Notas atualizadas (${emCache + carregadas}/${musicasTabela.length} músicas).`, "ok");
          }
        } finally {
          processandoFetch = false;
          btnReescanearNotas.disabled = false;
          btnPausarFetch.style.display = "none";
        }
      }
      btnPausarFetch.addEventListener("click", () => {
        if (!processandoFetch) return;
        pausadoFetch = true;
        btnPausarFetch.value = "Pausando...";
      });
      btnReescanearNotas.addEventListener("click", () => {
        processarNotasMusicas(true);
      });
      function ocultar() {
        pausadoFetch = true;
        panel.style.display = "none";
        Object.values(accordionMap).forEach((infoAcc) => {
          Array.from(infoAcc.tbodyEl.children).forEach((tr) => tbody.appendChild(tr));
          infoAcc.rowEl.style.display = "none";
        });
        if (thead) {
          const thGrupo = thead.querySelector("th.pm-br-col-grupo");
          if (thGrupo) thGrupo.style.display = "none";
        }
        linhasOriginaisMusicas.forEach((tr) => {
          const tdGrupo = tr.querySelector("td.pm-br-cell-grupo");
          if (tdGrupo) tdGrupo.style.display = "none";
        });
        musicasTabela.forEach(({ link }) => {
          link.textContent = extrairNomeOriginalMusica(link);
          link.style.removeProperty("color");
        });
      }
      function mostrar() {
        panel.style.display = "";
        if (thead) {
          const thGrupo = thead.querySelector("th.pm-br-col-grupo");
          if (thGrupo) thGrupo.style.display = "";
        }
        linhasOriginaisMusicas.forEach((tr) => {
          const tdGrupo = tr.querySelector("td.pm-br-cell-grupo");
          if (tdGrupo) tdGrupo.style.display = "";
        });
        atualizarTodosSelectsEAccordions();
        reaplicarCoresNaTela();
        processarNotasMusicas(false);
      }
      processarNotasMusicas(false);
      return { mostrar, ocultar };
    }
    function init() {
      if (!document.body || !estaNaPaginaRepertorio()) return;
      if (window.__PM_ORGANIZADOR_REPERTORIO_LOADED__) return;
      const bandId = obterBandId();
      const table = document.getElementById("tablesongs");
      if (!bandId || !table) return;
      const tbody = table.querySelector("tbody");
      const thead = table.querySelector("thead");
      if (!tbody) return;
      window.__PM_ORGANIZADOR_REPERTORIO_LOADED__ = true;
      injetarEstilos();
      const tituloAlvo = encontrarTituloRepertorio(table);
      const btnLauncher = document.createElement("input");
      btnLauncher.type = "button";
      btnLauncher.className = "cnf pm-br-launcher-btn";
      btnLauncher.value = "Organizador de Repertório";
      btnLauncher.title = "Abrir ou ocultar o Organizador de Repertório";
      if (tituloAlvo && /^(H1|H2)$/i.test(tituloAlvo.tagName)) {
        tituloAlvo.appendChild(btnLauncher);
      } else {
        const wrapFallback = document.createElement("div");
        wrapFallback.style.cssText = "margin-bottom:8px;";
        wrapFallback.appendChild(btnLauncher);
        table.parentNode.insertBefore(wrapFallback, table);
      }
      let organizadorInstancia = null;
      let organizadorVisivel = false;
      btnLauncher.addEventListener("click", () => {
        if (!organizadorInstancia) {
          organizadorInstancia = montarOrganizador(bandId, table, tbody, thead);
          organizadorVisivel = true;
        } else if (organizadorVisivel) {
          organizadorInstancia.ocultar();
          organizadorVisivel = false;
        } else {
          organizadorInstancia.mostrar();
          organizadorVisivel = true;
        }
        btnLauncher.value = organizadorVisivel ? "Ocultar organizador" : "Organizador de Repertório";
        btnLauncher.classList.toggle("pm-br-active", organizadorVisivel);
      });
    }
    return {
      init
    };
  })();

  // src/main.js
  var VERSAO_SCRIPT = "1.3.68";
  var STORAGE_KEY_MODULO_ATIVO = "popmundo_utils_modulo_ativo_v1";
  var STORAGE_KEY_PAINEL_MIN = "popmundo_utils_painel_min_v1";
  var STORAGE_KEY_VISUAL_JOGO = "pm_utils_visual_jogo_v1";
  var modulos = [
    criarModuloCapturadorShows(),
    criarModuloManutencaoBanda(),
    criarModuloControleBlog(),
    criarModuloAssistenteViagem(),
    criarModuloCharColetorAutografos(),
    criarModuloCharInteracao(),
    criarModuloCharItensTrade(),
    criarModuloManutencaoCompanhia()
  ].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR", { sensitivity: "base" }));
  var modulosPorId = new Map(modulos.map((m) => [m.id, m]));
  var moduloMontadoAtual = null;
  function inicializarModulosSempreAtivos() {
    for (const mod of modulos) {
      if (typeof mod.iniciarSegundoPlano === "function") {
        try {
          mod.iniciarSegundoPlano();
        } catch (e) {
          console.error(`[Popmundo Utils] Falha ao iniciar segundo plano de "${mod.nome}":`, e);
        }
      }
    }
  }
  function desmontarModuloAtual(limparPersistencia = false) {
    if (moduloMontadoAtual) {
      try {
        if (typeof moduloMontadoAtual.desmontar === "function") {
          moduloMontadoAtual.desmontar();
        }
      } catch (e) {
        console.error("[Popmundo Utils] Erro ao desmontar módulo:", e);
      }
      moduloMontadoAtual = null;
    }
    if (limparPersistencia) {
      salvarStorage(STORAGE_KEY_MODULO_ATIVO, "");
    }
  }
  function ativarModuloPorId(idModulo, selectEl = null, descEl = null) {
    desmontarModuloAtual(false);
    if (!idModulo || !modulosPorId.has(idModulo)) {
      salvarStorage(STORAGE_KEY_MODULO_ATIVO, "");
      if (selectEl) selectEl.value = "";
      if (descEl) {
        descEl.textContent = "Selecione um módulo acima para abri-lo em uma janela independente à direita.";
        descEl.style.color = "#9ca3af";
      }
      return;
    }
    const mod = modulosPorId.get(idModulo);
    salvarStorage(STORAGE_KEY_MODULO_ATIVO, idModulo);
    if (selectEl) selectEl.value = idModulo;
    if (descEl) {
      descEl.textContent = mod.descricao || "";
      descEl.style.color = "#e5e7eb";
    }
    moduloMontadoAtual = mod.montar({
      confirmar: (msg) => window.confirm(msg),
      onFechar: () => {
        desmontarModuloAtual(true);
        if (selectEl) selectEl.value = "";
        if (descEl) {
          descEl.textContent = "Selecione um módulo acima para abri-lo em uma janela independente à direita.";
          descEl.style.color = "#9ca3af";
        }
      }
    });
  }
  function montarJanelaPrincipal() {
    if (document.getElementById("popmundo-utils-janela-principal")) return;
    const alvo = document.body || document.documentElement;
    if (!alvo) return;
    inicializarModulosSempreAtivos();
    ModuloTelegramQuests.init();
    ModuloYouTubeMiniPlayer.init();
    ModuloBestAppearance.init();
    ModuloDiarioOrganizador.init();
    ModuloResumoPersonagem.init();
    ModuloOrganizadorRepertorio.init();
    const janela = document.createElement("div");
    janela.id = "popmundo-utils-janela-principal";
    janela.style.cssText = [
      "position:fixed",
      "bottom:16px",
      "left:16px",
      "z-index:2147483646",
      "width:310px",
      "max-width:calc(100vw - 32px)",
      "background:#181b22",
      "color:#ffffff",
      "border:1px solid #3c4459",
      "border-radius:12px",
      'font-family:"Segoe UI",system-ui,-apple-system,Arial,sans-serif',
      "font-size:12px",
      "box-shadow:0 12px 28px rgba(0,0,0,0.55)",
      "overflow:hidden",
      "box-sizing:border-box"
    ].join(";");
    const cabecalho = document.createElement("div");
    cabecalho.style.cssText = [
      "display:flex",
      "align-items:center",
      "justify-content:space-between",
      "gap:8px",
      "padding:10px 12px",
      "background:#232732",
      "border-bottom:1px solid #2e3442",
      "user-select:none"
    ].join(";");
    const tituloWrap = document.createElement("div");
    tituloWrap.style.cssText = "display:flex;align-items:baseline;gap:6px;min-width:0;";
    const titulo = document.createElement("span");
    titulo.textContent = "Popmundo Utils";
    titulo.style.cssText = "font-size:14px;font-weight:700;color:#ffffff;letter-spacing:0.2px;";
    const versaoSpan = document.createElement("span");
    versaoSpan.textContent = `v${VERSAO_SCRIPT}`;
    versaoSpan.style.cssText = "font-size:10px;font-weight:600;color:#9ca3af;";
    const botoesCabecalho = document.createElement("div");
    botoesCabecalho.style.cssText = "display:flex;align-items:center;gap:5px;flex-shrink:0;";
    const btnGuias = document.createElement("button");
    btnGuias.type = "button";
    btnGuias.textContent = "Guias";
    btnGuias.title = "Abrir ou fechar Quests & Conquistas";
    btnGuias.style.cssText = [
      "height:24px",
      "padding:0 8px",
      "display:inline-flex",
      "align-items:center",
      "justify-content:center",
      "background:#1e3a5f",
      "color:#bfdbfe",
      "border:1px solid #3b82f6",
      "border-radius:6px",
      "font-size:11px",
      "font-weight:700",
      "cursor:pointer",
      "flex-shrink:0"
    ].join(";");
    btnGuias.onclick = (e) => {
      e.stopPropagation();
      ModuloTelegramQuests.alternar();
    };
    const btnMin = document.createElement("button");
    btnMin.type = "button";
    btnMin.textContent = "−";
    btnMin.title = "Minimizar ou expandir";
    btnMin.style.cssText = [
      "width:28px",
      "height:24px",
      "display:inline-flex",
      "align-items:center",
      "justify-content:center",
      "background:#2b303d",
      "color:#ffffff",
      "border:1px solid #3c4354",
      "border-radius:6px",
      "font-size:13px",
      "font-weight:700",
      "cursor:pointer",
      "flex-shrink:0"
    ].join(";");
    const corpo = document.createElement("div");
    corpo.style.cssText = "padding:11px 12px 12px 12px;";
    const labelModulo = document.createElement("div");
    labelModulo.textContent = "Selecione o módulo:";
    labelModulo.style.cssText = "font-size:11px;font-weight:600;color:#cbd5e1;margin-bottom:6px;";
    const selectModulo = document.createElement("select");
    selectModulo.style.cssText = [
      "width:100%",
      "padding:5px 8px",
      "background:#232733",
      "color:#ffffff",
      "border:1px solid #444c61",
      "border-radius:7px",
      "font-size:11px",
      "font-weight:500",
      "cursor:pointer",
      "box-sizing:border-box"
    ].join(";");
    const optNenhum = document.createElement("option");
    optNenhum.value = "";
    optNenhum.textContent = "— Nenhum módulo selecionado —";
    optNenhum.style.backgroundColor = "#232733";
    optNenhum.style.color = "#ffffff";
    optNenhum.style.fontSize = "11px";
    selectModulo.appendChild(optNenhum);
    modulos.forEach((mod) => {
      const opt = document.createElement("option");
      opt.value = mod.id;
      opt.textContent = mod.nome;
      opt.style.backgroundColor = "#232733";
      opt.style.color = "#ffffff";
      opt.style.fontSize = "11px";
      selectModulo.appendChild(opt);
    });
    const caixaDescricao = document.createElement("div");
    caixaDescricao.textContent = "Selecione um módulo acima para abri-lo em uma janela independente à direita.";
    caixaDescricao.style.cssText = [
      "margin-top:8px",
      "padding:7px 9px",
      "background:#1e2330",
      "border:1px solid #2f364a",
      "border-radius:7px",
      "font-size:11px",
      "line-height:1.4",
      "color:#9ca3af"
    ].join(";");
    const caixaVisual = document.createElement("div");
    caixaVisual.style.cssText = [
      "margin-top:8px",
      "padding:7px 9px",
      "background:#1e2330",
      "border:1px solid #2f364a",
      "border-radius:7px"
    ].join(";");
    const cabecalhoVisual = document.createElement("div");
    cabecalhoVisual.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:6px;";
    const labelVisual = document.createElement("div");
    labelVisual.textContent = "Escolha o visual do jogo:";
    labelVisual.style.cssText = "font-size:11px;font-weight:600;color:#cbd5e1;";
    const btnVisualToggle = document.createElement("button");
    btnVisualToggle.type = "button";
    btnVisualToggle.style.cssText = [
      "width:20px",
      "height:20px",
      "padding:0",
      "display:inline-flex",
      "align-items:center",
      "justify-content:center",
      "background:#2b303d",
      "color:#cbd5e1",
      "border:1px solid #3c4354",
      "border-radius:5px",
      "cursor:pointer",
      "flex-shrink:0"
    ].join(";");
    const linhaBotoesVisual = document.createElement("div");
    linhaBotoesVisual.style.cssText = "display:flex;gap:6px;";
    const btnVisualOriginal = document.createElement("button");
    btnVisualOriginal.type = "button";
    btnVisualOriginal.textContent = "Original";
    const btnVisualAdaptada = document.createElement("button");
    btnVisualAdaptada.type = "button";
    btnVisualAdaptada.textContent = "Adaptada";
    let visualCardMinimizado = true;
    function aplicarEstadoCardVisual() {
      linhaBotoesVisual.style.display = visualCardMinimizado ? "none" : "flex";
      cabecalhoVisual.style.marginBottom = visualCardMinimizado ? "0" : "6px";
      btnVisualToggle.title = visualCardMinimizado ? "Expandir opções de visual" : "Minimizar opções de visual";
      btnVisualToggle.innerHTML = visualCardMinimizado ? '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>' : '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="18 15 12 9 6 15"/></svg>';
    }
    btnVisualToggle.onclick = (e) => {
      e.stopPropagation();
      visualCardMinimizado = !visualCardMinimizado;
      aplicarEstadoCardVisual();
    };
    function lerVisualPreferido() {
      try {
        return localStorage.getItem(STORAGE_KEY_VISUAL_JOGO) === "adaptada" ? "adaptada" : "original";
      } catch (_) {
        return "original";
      }
    }
    function aplicarEstiloBotoesVisual(modoAtual) {
      const estiloBase = [
        "flex:1",
        "padding:4px 8px",
        "border-radius:5px",
        "font-size:10.5px",
        "font-weight:600",
        "cursor:pointer",
        "transition:background 0.15s ease,border-color 0.15s ease,color 0.15s ease"
      ];
      const estiloInativo = [...estiloBase, "background:#181b22", "border:1px solid #2f364a", "color:#9ca3af"].join(";");
      const estiloAtivo = [...estiloBase, "background:#26334d", "border:1px solid #3b82f6", "color:#f8fafc"].join(";");
      btnVisualOriginal.style.cssText = modoAtual === "original" ? estiloAtivo : estiloInativo;
      btnVisualAdaptada.style.cssText = modoAtual === "adaptada" ? estiloAtivo : estiloInativo;
    }
    function alterarVisualJogo(novoModo) {
      const modo = novoModo === "original" ? "original" : "adaptada";
      try {
        localStorage.setItem(STORAGE_KEY_VISUAL_JOGO, modo);
      } catch (_) {
      }
      aplicarEstiloBotoesVisual(modo);
      if (typeof ModuloResumoPersonagem.setModo === "function") {
        ModuloResumoPersonagem.setModo(modo);
      }
      if (typeof ModuloDiarioOrganizador.setModo === "function") {
        ModuloDiarioOrganizador.setModo(modo);
      }
    }
    aplicarEstiloBotoesVisual(lerVisualPreferido());
    aplicarEstadoCardVisual();
    btnVisualOriginal.onclick = () => alterarVisualJogo("original");
    btnVisualAdaptada.onclick = () => alterarVisualJogo("adaptada");
    cabecalhoVisual.appendChild(labelVisual);
    cabecalhoVisual.appendChild(btnVisualToggle);
    linhaBotoesVisual.appendChild(btnVisualOriginal);
    linhaBotoesVisual.appendChild(btnVisualAdaptada);
    caixaVisual.appendChild(cabecalhoVisual);
    caixaVisual.appendChild(linhaBotoesVisual);
    const rodape = document.createElement("div");
    rodape.textContent = "Criado por Arcilio";
    rodape.style.cssText = [
      "margin-top:10px",
      "padding-top:7px",
      "border-top:1px solid #2b3142",
      "text-align:center",
      "font-size:10px",
      "font-weight:600",
      "color:#9ca3af",
      "letter-spacing:0.3px"
    ].join(";");
    let minimizado = Boolean(lerStorage(STORAGE_KEY_PAINEL_MIN, false));
    function aplicarEstadoMinimizado() {
      corpo.style.display = minimizado ? "none" : "block";
      btnMin.textContent = minimizado ? "+" : "−";
    }
    aplicarEstadoMinimizado();
    btnMin.onclick = () => {
      minimizado = !minimizado;
      salvarStorage(STORAGE_KEY_PAINEL_MIN, minimizado);
      aplicarEstadoMinimizado();
    };
    selectModulo.onchange = () => {
      ativarModuloPorId(selectModulo.value, selectModulo, caixaDescricao);
    };
    tituloWrap.appendChild(titulo);
    tituloWrap.appendChild(versaoSpan);
    botoesCabecalho.appendChild(btnGuias);
    botoesCabecalho.appendChild(btnMin);
    cabecalho.appendChild(tituloWrap);
    cabecalho.appendChild(botoesCabecalho);
    corpo.appendChild(labelModulo);
    corpo.appendChild(selectModulo);
    corpo.appendChild(caixaDescricao);
    corpo.appendChild(caixaVisual);
    corpo.appendChild(rodape);
    janela.appendChild(cabecalho);
    janela.appendChild(corpo);
    alvo.appendChild(janela);
    const moduloSalvo = lerStorage(STORAGE_KEY_MODULO_ATIVO, "");
    if (moduloSalvo && modulosPorId.has(moduloSalvo)) {
      ativarModuloPorId(moduloSalvo, selectModulo, caixaDescricao);
    }
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", montarJanelaPrincipal);
  } else {
    montarJanelaPrincipal();
  }
})();
