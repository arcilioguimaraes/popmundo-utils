import { sleep, parseHTML } from '../core/dom.js';
import { criarJanelaModuloDireita } from '../core/window.js';
import { tUtils, fmtUtils } from '../core/i18n.js';

// =========================================================================
// MÓDULO ISOLADO 2: Banda - Manutenção da banda (janela própria à direita)
// =========================================================================
export function criarModuloManutencaoBanda() {
    const COOLDOWN_MS = 1500;
    const ID_JANELA_MODULO = 'popmundo-modulo-manutencao-banda';
    let manutencaoRodando = false;
    let instanciaAtiva = null;
    let infoBandaSalva = null;
    let infoBandaColetando = false;

    const ACOES_MANUTENCAO = [
        {
            get label() { return tUtils('Consertar equipamento', 'Repair equipment'); },
            linkTexts: ['Equipamento', 'Equipment'],
            routeHints: ['/Equipment/'],
            fallbackBase: '/World/Popmundo.aspx/Artist/Equipment/',
            buttonId: 'ctl00_cphLeftColumn_ctl01_btnRepairAll',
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
            get label() { return tUtils('Consertar transporte', 'Repair vehicle'); },
            linkTexts: ['Transporte', 'Vehicle'],
            routeHints: ['/Vehicle/'],
            fallbackBase: '/World/Popmundo.aspx/Artist/Vehicle/',
            buttonId: 'ctl00_cphLeftColumn_ctl01_btnRepairAll',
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
            get label() { return tUtils('Entregar bônus', 'Give bonus'); },
            linkTexts: ['Equipe', 'Crew'],
            routeHints: ['/Crew/'],
            fallbackBase: '/World/Popmundo.aspx/Artist/Crew/',
            buttonId: 'ctl00_cphLeftColumn_ctl01_btnPayAll',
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
            selectId: 'ctl00_cphLeftColumn_ctl01_ddlPayDays',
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
        return el ? el.textContent.replace(/\s+/g, ' ').trim() : '';
    }

    function extrairValorReparo(doc, botao) {
        const box = botao ? (botao.closest('.box, .boxcontent, table, form, div') || doc.body) : doc.body;
        const caixas = Array.from(doc.querySelectorAll('.box, .boxcontent'));
        for (const c of caixas) {
            const txt = limparTextoLocal(c);
            if (
                /consertar este ve[íi]culo/i.test(txt) ||
                /consertos e reparos/i.test(txt) ||
                /consertando equipamento de palco/i.test(txt) ||
                /mandar consertar o equipamento/i.test(txt) ||
                /repair this vehicle/i.test(txt) ||
                /repairs?\s+and\s+maintenance/i.test(txt) ||
                /repair(?:ing)?\s+(?:stage\s+)?equipment/i.test(txt)
            ) {
                const matchCusto = txt.match(/(?:ir[áa]\s+custar|will\s+cost(?:\s+you)?)\s+([0-9.,]+\s*(?:M\$|\$|€|£)?)/i) ||
                    txt.match(/([0-9.,]+\s*(?:M\$|\$|€|£))/i);
                if (matchCusto && matchCusto[1]) {
                    return matchCusto[1].trim();
                }
            }
        }
        const textoGeral = limparTextoLocal(box);
        const matchFallback = textoGeral.match(/([0-9.,]+\s*(?:M\$|\$|€|£))/i);
        return matchFallback && matchFallback[1] ? matchFallback[1].trim() : '';
    }

    function extrairIdArtistaDeDocumento(doc, pathnameAtual = '') {
        if (pathnameAtual) {
            const matchPath = String(pathnameAtual).match(/\/Artist\/(?:Equipment|Vehicle|Crew|PastPerformances|UpcomingPerformances|PerformanceDetails)?\/?(\d+)(?:$|[?#\/])/i);
            if (matchPath && matchPath[1]) return matchPath[1];
        }

        if (!doc) return '';

        const seletoresPrioritarios = [
            '#ppm-sidemenu a[href*="/Artist/"]',
            '#ctl00_cphRightColumn a[href*="/Artist/"]',
            '.sidemenu a[href*="/Artist/"]',
            '.menu a[href*="/Artist/"]'
        ];

        for (const sel of seletoresPrioritarios) {
            const linksMenu = Array.from(doc.querySelectorAll(sel));
            for (const a of linksMenu) {
                const href = String(a.getAttribute('href') || a.href || '');
                const m = href.match(/\/Artist\/(?:Equipment|Vehicle|Crew|PastPerformances|UpcomingPerformances|PerformanceDetails)?\/?(\d+)(?:$|[?#])/i);
                if (m && m[1]) return m[1];
            }
        }

        const linksBandaPerfil = Array.from(doc.querySelectorAll('#ctl00_cphLeftColumn a[href*="/Artist/"], #ppm-content a[href*="/Artist/"]'));
        for (const a of linksBandaPerfil) {
            const href = String(a.getAttribute('href') || a.href || '');
            const m = href.match(/\/Artist\/(\d+)(?:$|[?#])/i);
            if (m && m[1]) return m[1];
        }

        return '';
    }

    function extrairIdPersonagemAtual() {
        const matchPath = window.location.pathname.match(/\/Character\/(?:Offers|Items|Relationships|Skills|Diary|Economy|Agenda|Attributes|Statistics|Blog|Bookmarks)?\/?(\d+)(?:$|[?#\/])/i);
        if (matchPath && matchPath[1]) return matchPath[1];

        const linksMenu = Array.from(document.querySelectorAll('#ppm-sidemenu a[href*="/Character/"], #ctl00_cphRightColumn a[href*="/Character/"], .sidemenu a[href*="/Character/"], .menu a[href*="/Character/"]'));
        for (const a of linksMenu) {
            const href = String(a.getAttribute('href') || a.href || '');
            const m = href.match(/\/Character\/(?:Offers|Items|Relationships|Skills|Diary|Economy|Agenda|Attributes|Statistics|Blog|Bookmarks)?\/?(\d+)(?:$|[?#])/i);
            if (m && m[1]) return m[1];
        }

        return '';
    }

    function obterChaveContextoAtual() {
        const charId = extrairIdPersonagemAtual();
        const artistIdDireto = extrairIdArtistaDeDocumento(document, window.location.pathname);
        return `${charId || 'sem-char'}:${artistIdDireto || 'sem-artista'}`;
    }

    async function resolverIdArtistaPersonagemAtual() {
        const artistIdDireto = extrairIdArtistaDeDocumento(document, window.location.pathname);
        if (artistIdDireto) return artistIdDireto;

        const charId = extrairIdPersonagemAtual();
        const urlChar = charId
            ? new URL(`/World/Popmundo.aspx/Character/${charId}`, window.location.origin).href
            : new URL('/World/Popmundo.aspx/Character', window.location.origin).href;

        try {
            const { html, urlFinal } = await buscarPaginaBackground(urlChar);
            const docChar = parseHTML(html);
            let pathnameFinal = '';
            try {
                pathnameFinal = new URL(urlFinal, window.location.origin).pathname;
            } catch (_) {}

            const artistIdChar = extrairIdArtistaDeDocumento(docChar, pathnameFinal);
            if (artistIdChar) return artistIdChar;
        } catch (_) {}

        return '';
    }

    function encontrarLinkBanda(acao, artistIdResolvido = '') {
        const alvosTexto = (acao.linkTexts || []).map(t => String(t).trim().toLowerCase());
        const hintsRota = (acao.routeHints || []).map(r => String(r).toLowerCase());
        const linksMenu = Array.from(document.querySelectorAll('#ppm-sidemenu a[href], #ctl00_cphRightColumn a[href], .sidemenu a[href], .menu a[href]'));

        const porTexto = linksMenu.find(a => alvosTexto.includes(limparTextoLocal(a).toLowerCase()));
        if (porTexto && porTexto.href) {
            return porTexto.href;
        }

        const porRota = linksMenu.find(a => {
            const hrefLower = String(a.href || '').toLowerCase();
            return hintsRota.some(h => hrefLower.includes(h));
        });
        if (porRota && porRota.href) {
            return porRota.href;
        }

        const artistId = artistIdResolvido || extrairIdArtistaDeDocumento(document, window.location.pathname);
        const rotaComId = artistId ? `${acao.fallbackBase.replace(/\/+$/, '')}/${artistId}` : acao.fallbackBase;
        return new URL(rotaComId, window.location.origin).href;
    }

    function extrairInfoBandaDoDocumento(doc) {
        if (!doc) {
            return { dinheiro: null, genero: null, ranking: null };
        }

        const scope = doc.querySelector('#ctl00_cphLeftColumn, #ppm-content') || doc.body;
        const textoEscopo = limparTextoLocal(scope);

        let dinheiro = null;
        const spansMoeda = Array.from(scope.querySelectorAll('span, div, td, a, strong, p'));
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
        const somenteNumeros = String(valorDinheiro)
            .replace(/M\$|\$|€|£/gi, '')
            .replace(/\./g, '')
            .replace(',', '.')
            .trim();
        const num = parseFloat(somenteNumeros);
        return !Number.isNaN(num) && num <= 0;
    }

    function coletarDadosFormulario(doc, form, valoresExtras = {}) {
        const body = new URLSearchParams();
        const campos = form.querySelectorAll('input, select, textarea');
        campos.forEach(el => {
            const nome = el.getAttribute('name');
            if (!nome) return;
            const tipo = String(el.getAttribute('type') || '').toLowerCase();
            if ((tipo === 'checkbox' || tipo === 'radio') && !el.checked) return;
            if (tipo === 'submit' || tipo === 'button' || tipo === 'image') return;

            body.set(nome, el.value ?? '');
        });

        const camposOcultos = [
            '__EVENTTARGET',
            '__EVENTARGUMENT',
            '__VIEWSTATE',
            '__VIEWSTATEGENERATOR',
            '__EVENTVALIDATION',
            '__PREVIOUSPAGE'
        ];
        camposOcultos.forEach(nome => {
            const el = doc.querySelector(`input[name="${nome}"]`);
            if (el && !body.has(nome)) {
                body.set(nome, el.value || '');
            }
        });

        Object.entries(valoresExtras).forEach(([chave, val]) => {
            if (chave) body.set(chave, val);
        });

        return body;
    }

    async function buscarPaginaBackground(url) {
        const res = await fetch(url, { credentials: 'include' });
        if (!res.ok) {
            throw new Error(fmtUtils('Falha ao abrir página (HTTP {status})', 'Failed to open page (HTTP {status})', { status: res.status }));
        }
        const html = await res.text();
        return { html, urlFinal: res.url || url };
    }

    async function enviarFormularioBackground(url, body) {
        const res = await fetch(url, {
            method: 'POST',
            credentials: 'include',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded'
            },
            body: body.toString()
        });
        if (!res.ok) {
            throw new Error(fmtUtils('Falha ao enviar ação (HTTP {status})', 'Failed to submit action (HTTP {status})', { status: res.status }));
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

        const alertas = docResp.querySelectorAll('.error, .alert-danger, .validationMessage');
        for (const el of alertas) {
            const txt = limparTextoLocal(el);
            if (txt && txt.length > 2) return txt;
        }

        return null;
    }

    function encontrarBotaoManutencao(doc, acao) {
        if (Array.isArray(acao.buttonTextPatterns) && acao.buttonTextPatterns.length) {
            const candidatos = Array.from(doc.querySelectorAll('input[type="submit"], input[type="button"], button'));
            const porRotulo = candidatos.find(el => {
                const txt = `${el.value || ''} ${el.textContent || ''}`.trim();
                return acao.buttonTextPatterns.some(rx => rx.test(txt));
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
        const selects = Array.from(doc.querySelectorAll('select'));
        for (const sel of selects) {
            const temSobrenatural = Array.from(sel.options || []).some(o =>
                /sobrenatural|supernatural/i.test(`${o.textContent || ''} ${o.value || ''}`)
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
        const ariaDisabled = String(botao.getAttribute('aria-disabled') || '').toLowerCase();
        if (ariaDisabled === 'true') return true;
        const cls = String(botao.className || '').toLowerCase();
        if (/\bdisabled\b/.test(cls)) return true;
        return false;
    }

    function montar(opcoes = {}) {
        if (instanciaAtiva && typeof instanciaAtiva.desmontar === 'function') {
            instanciaAtiva.desmontar();
        }

        const janelaShell = criarJanelaModuloDireita(
            ID_JANELA_MODULO,
            tUtils('Banda - Manutenção da banda', 'Band - Band maintenance'),
            '#34d399',
            () => {
                if (instanciaAtiva) instanciaAtiva.desmontar();
                if (typeof opcoes.onFechar === 'function') opcoes.onFechar();
            }
        );
        if (!janelaShell) return null;

        const corpo = document.createElement('div');

        const statusBox = document.createElement('div');
        statusBox.textContent = tUtils('Pronto para rodar em plano de fundo.', 'Ready to run in the background.');
        statusBox.style.cssText = [
            'background:#232836',
            'border:1px solid #394157',
            'border-left:3px solid #34d399',
            'border-radius:7px',
            'padding:6px 9px',
            'margin-bottom:8px',
            'font-size:11px',
            'font-weight:600',
            'color:#ffffff'
        ].join(';');

        const balaoDinheiro = document.createElement('div');
        balaoDinheiro.style.cssText = [
            'background:rgba(16, 185, 129, 0.14)',
            'border:1px solid rgba(52, 211, 153, 0.5)',
            'border-radius:8px',
            'padding:7px 9px',
            'margin-bottom:6px',
            'text-align:center'
        ].join(';');

        const rotuloDinheiro = document.createElement('span');
        rotuloDinheiro.textContent = tUtils('Saldo atual da banda', 'Current band balance');
        rotuloDinheiro.style.cssText = [
            'display:block',
            'font-size:10px',
            'font-weight:600',
            'color:#cbd5e1',
            'margin-bottom:2px'
        ].join(';');

        const valorDinheiroEl = document.createElement('strong');
        valorDinheiroEl.textContent = '…';
        valorDinheiroEl.style.cssText = [
            'display:block',
            'font-size:14px',
            'font-weight:700',
            'color:#34d399',
            'line-height:1.2'
        ].join(';');

        balaoDinheiro.appendChild(rotuloDinheiro);
        balaoDinheiro.appendChild(valorDinheiroEl);

        const linhaInfoInferior = document.createElement('div');
        linhaInfoInferior.style.cssText = [
            'display:grid',
            'grid-template-columns:1fr 1fr',
            'gap:6px',
            'margin-bottom:10px'
        ].join(';');

        function criarBalaoSecundario(rotulo, corBorda, corFundo, corTexto) {
            const balao = document.createElement('div');
            balao.style.cssText = [
                `background:${corFundo}`,
                `border:1px solid ${corBorda}`,
                'border-radius:8px',
                'padding:6px 8px',
                'text-align:center',
                'min-width:0'
            ].join(';');

            const lbl = document.createElement('span');
            lbl.textContent = rotulo;
            lbl.style.cssText = [
                'display:block',
                'font-size:10px',
                'font-weight:600',
                'color:#cbd5e1',
                'margin-bottom:2px'
            ].join(';');

            const val = document.createElement('strong');
            val.textContent = '—';
            val.style.cssText = [
                'display:block',
                'font-size:12px',
                'font-weight:700',
                `color:${corTexto}`,
                'white-space:nowrap',
                'overflow:hidden',
                'text-overflow:ellipsis'
            ].join(';');

            balao.appendChild(lbl);
            balao.appendChild(val);
            return { balao, val };
        }

        const balaoGenero = criarBalaoSecundario(
            tUtils('Gênero', 'Genre'),
            'rgba(56, 189, 248, 0.5)',
            'rgba(12, 74, 110, 0.25)',
            '#7dd3fc'
        );
        const balaoRanking = criarBalaoSecundario(
            tUtils('Ranking', 'Rank'),
            'rgba(250, 204, 21, 0.5)',
            'rgba(113, 63, 18, 0.24)',
            '#facc15'
        );

        linhaInfoInferior.appendChild(balaoGenero.balao);
        linhaInfoInferior.appendChild(balaoRanking.balao);

        function aplicarInfoBanda(info) {
            const dinheiroTexto = info.dinheiro || tUtils('Sem informação', 'No info');
            valorDinheiroEl.textContent = dinheiroTexto;

            if (dinheiroEstaZerado(info.dinheiro)) {
                balaoDinheiro.style.background = 'rgba(127, 29, 29, 0.34)';
                balaoDinheiro.style.borderColor = 'rgba(248, 113, 113, 0.75)';
                valorDinheiroEl.style.color = '#fca5a5';
            } else {
                balaoDinheiro.style.background = 'rgba(16, 185, 129, 0.14)';
                balaoDinheiro.style.borderColor = 'rgba(52, 211, 153, 0.5)';
                valorDinheiroEl.style.color = '#34d399';
            }

            balaoGenero.val.textContent = info.genero || '—';
            balaoRanking.val.textContent = info.ranking || '—';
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
                    const dados = extrairInfoBandaDoDocumento(document);
                    infoBandaSalva = { ...dados, artistId: artistIdAtual || null, contexto: contextoAtual };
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

        const btnExecutar = document.createElement('button');
        btnExecutar.className = 'pmu-primary-action-btn';
        btnExecutar.type = 'button';
        btnExecutar.textContent = tUtils('Executar manutenção', 'Run maintenance');
        btnExecutar.style.cssText = [
            'width:100%',
            'padding:7px 10px',
            'cursor:pointer',
            'background:#047857',
            'color:#ecfdf5',
            'border:1px solid #10b981',
            'border-radius:7px',
            'font-size:12px',
            'font-weight:700',
            'margin-bottom:8px'
        ].join(';');

        const logArea = document.createElement('textarea');
        logArea.readOnly = true;
        logArea.placeholder = tUtils('Log das ações em plano de fundo...', 'Background actions log...');
        logArea.style.cssText = [
            'width:100%',
            'height:105px',
            'background:#232733',
            'color:#f3f4f6',
            'border:1px solid #444c61',
            'border-radius:7px',
            'padding:6px 8px',
            'font-size:11px',
            'font-family:"Segoe UI",Arial,sans-serif',
            'box-sizing:border-box',
            'resize:vertical'
        ].join(';');

        const rodapeAssinatura = document.createElement('div');
        rodapeAssinatura.textContent = tUtils('Criado por Arcilio', 'Created by Arcilio');
        rodapeAssinatura.style.cssText = [
            'margin-top:8px',
            'text-align:center',
            'font-size:10px',
            'font-weight:600',
            'color:#cbd5e1',
            'letter-spacing:0.3px'
        ].join(';');

        function registrarLog(texto) {
            logArea.value += `${texto}\n`;
            logArea.scrollTop = logArea.scrollHeight;
        }

        function limparLog() {
            logArea.value = '';
            statusBox.textContent = tUtils('Pronto para rodar em plano de fundo.', 'Ready to run in the background.');
        }

        async function executarAcao(acao, artistIdResolvido) {
            const urlInicial = encontrarLinkBanda(acao, artistIdResolvido);
            statusBox.textContent = `${acao.label}...`;
            registrarLog(fmtUtils('Abrindo {label} em segundo plano...', 'Opening {label} in the background...', { label: acao.label }));

            const { html, urlFinal } = await buscarPaginaBackground(urlInicial);
            const doc = parseHTML(html);
            const botao = encontrarBotaoManutencao(doc, acao);

            if (!botao) {
                registrarLog(fmtUtils('Ignorado: botão "{label}" não encontrado.', 'Skipped: button "{label}" not found.', { label: acao.label }));
                return false;
            }

            if (botaoEstaDesabilitado(botao)) {
                registrarLog(fmtUtils('Ignorado: botão "{label}" indisponível/desabilitado (verifique o intervalo de 7 dias ou disponibilidade).', 'Skipped: button "{label}" unavailable/disabled (check 7-day cooldown or availability).', { label: acao.label }));
                return false;
            }

            const form = botao.closest('form') || doc.querySelector('form');
            if (!form) {
                registrarLog(fmtUtils('Ignorado: formulário não encontrado para "{label}".', 'Skipped: form not found for "{label}".', { label: acao.label }));
                return false;
            }

            const extras = {};
            let detalheValorLog = '';

            if (acao.registrarValorReparo) {
                const valorReparo = extrairValorReparo(doc, botao);
                if (valorReparo) {
                    detalheValorLog = ` (${valorReparo})`;
                    registrarLog(fmtUtils('Valor do reparo: {val}.', 'Repair cost: {val}.', { val: valorReparo }));
                }
            }

            if (acao.exigirOpcaoSobrenatural) {
                const selectBonus = encontrarSelectBonus(doc, acao);
                if (!selectBonus) {
                    registrarLog(tUtils('Ignorado: caixa de seleção de bônus não encontrada.', 'Skipped: bonus dropdown not found.'));
                    return false;
                }

                const opcoes = Array.from(selectBonus.options || []);
                const opcaoSobrenatural = opcoes.find(o => {
                    const val = String(o.value ?? '').trim();
                    const txt = limparTextoLocal(o).toLowerCase();
                    return val !== '' && !o.disabled && /sobrenatural|supernatural/i.test(txt);
                });

                if (!opcaoSobrenatural) {
                    registrarLog(tUtils('Ignorado: opção de bônus "sobrenatural" não encontrada na lista.', 'Skipped: "supernatural" bonus option not found in list.'));
                    return false;
                }

                const nomeSelect = selectBonus.getAttribute('name') || selectBonus.getAttribute('id');
                selectBonus.value = opcaoSobrenatural.value;
                opcoes.forEach(o => {
                    o.selected = (o === opcaoSobrenatural);
                });
                selectBonus.dispatchEvent(new Event('change', { bubbles: true }));

                if (nomeSelect) {
                    extras[nomeSelect] = opcaoSobrenatural.value;
                }
                const textoOpcao = limparTextoLocal(opcaoSobrenatural);
                detalheValorLog = ` (${textoOpcao})`;
                registrarLog(fmtUtils('Selecionado bônus: "{opt}".', 'Selected bonus: "{opt}".', { opt: textoOpcao }));
            }

            const nomeBotao = botao.getAttribute('name') || botao.getAttribute('id');
            const valorBotao = botao.getAttribute('value') || acao.label;

            if (!nomeBotao) {
                registrarLog(fmtUtils('Ignorado: nome do botão ausente para "{label}".', 'Skipped: missing button name for "{label}".', { label: acao.label }));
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

            registrarLog(fmtUtils('Concluído: {label}{det}.', 'Done: {label}{det}.', { label: acao.label, det: detalheValorLog }));
            return true;
        }

        btnExecutar.onclick = async () => {
            if (manutencaoRodando) {
                statusBox.textContent = tUtils('Manutenção já em andamento...', 'Maintenance already running...');
                return;
            }

            manutencaoRodando = true;
            btnExecutar.disabled = true;
            btnExecutar.textContent = tUtils('Executando...', 'Running...');
            limparLog();

            let concluidos = 0;
            let falhas = 0;

            try {
                registrarLog(tUtils('Iniciando manutenção da banda...', 'Starting band maintenance...'));
                const artistIdResolvido = (infoBandaSalva && infoBandaSalva.artistId)
                    ? infoBandaSalva.artistId
                    : await resolverIdArtistaPersonagemAtual();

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
                        registrarLog(fmtUtils('Erro em "{label}": {msg}', 'Error in "{label}": {msg}', { label: acao.label, msg: err.message }));
                    }
                }

                const resumo = fmtUtils('Finalizado. OK: {ok} | Ignorados/Erros: {err}.', 'Finished. OK: {ok} | Skipped/Errors: {err}.', { ok: concluidos, err: falhas });
                statusBox.textContent = resumo;
                registrarLog(resumo);
            } finally {
                manutencaoRodando = false;
                btnExecutar.disabled = false;
                btnExecutar.textContent = tUtils('Executar manutenção', 'Run maintenance');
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
        if (instanciaAtiva && typeof instanciaAtiva.desmontar === 'function') {
            instanciaAtiva.desmontar();
        }
    }

    return {
        id: 'banda-manutencao-banda',
        get nome() {
            return tUtils('Banda - Manutenção da banda', 'Band - Band maintenance');
        },
        get descricao() {
            return tUtils(
                'Mostra saldo, gênero e ranking da banda, além de consertar equipamentos, transporte e escolher o bônus sobrenatural para entregar à equipe em segundo plano.',
                'Shows band balance, genre and rank, and repairs equipment, vehicle and delivers the supernatural bonus to the crew in the background.'
            );
        },
        corDestaque: '#34d399',
        montar,
        desmontar
    };
}
