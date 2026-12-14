// =========================================================================
// MÓDULO ISOLADO 8: Organizador do Diário do Personagem (oculto na caixa de seleção;
// funciona silenciosamente em segundo plano enquanto o Popmundo Utils estiver ativo)
// Reorganiza "Entradas recentes no diário" + "Atenção recente de amigos"
// em duas caixas nativas ("Interações e atenção recente" e "Outros registros do diário"),
// buscando até 10 entradas recentes de cada tipo via 1 requisição em /Character/Diary.
// =========================================================================
export const ModuloDiarioOrganizador = (() => {
    const STORAGE_KEY_MODO = 'pm_diary_org_modo_v1';
    const LIMITE_POR_CAIXA = 10;

    const BOX_INTERACOES_ID = 'pm-diary-box-interacoes';
    const BOX_OUTROS_ID = 'pm-diary-box-outros';
    const BTN_VER_ORIGINAL_ID = 'pm-diary-btn-ver-original';
    const BTN_SEPARAR_ID = 'pm-diary-btn-separar';

    const REGEX_TITULO_DIARIO = /entradas recentes no di[áa]rio|recent diary entries/i;
    const REGEX_TITULO_ATENCAO = /aten[çc][ãa]o recente de amigos|recent attention from friends/i;
    const REGEX_IGNORAR_BOX_DIARIO = /^(?:filtrar|filter|pesquisar|search|op[çc][õo]es|options|calend[áa]rio|calendar)$/i;

    // Padrões de interações sociais / telefone / SMS / atenção entre personagens (PT-BR e EN)
    const REGEX_EH_INTERACAO = new RegExp([
        'me ligou',
        'ligou para',
        'ligou passando um trote',
        'ao telefone',
        'mandou uma sms',
        'enviou uma sms',
        'sms legal',
        '\\btorpedo\\b',
        '\\be a[íi],\\s+',
        'conversei com',
        'conversou com',
        'batemos um papo',
        'abracei',
        'me abra[çc]ou',
        'abra[çc]ou',
        'beijei',
        'me beijou',
        'beijou',
        'elogiei',
        'me elogiou',
        'elogiou',
        'c[óo]cegas',
        'piada',
        'flertei',
        'flertou',
        'paquerei',
        'paquerou',
        'consolei',
        'consolou',
        'insultei',
        'insultou',
        'sussurrou',
        'sussurrei',
        'sorriu',
        'acenou',
        'cafun[ée]',
        'carinho',
        'fofoquei',
        'fofocou',
        'chamou para sair',
        'called me',
        'called to',
        'on the phone',
        'prank call',
        'sent .*?\\bsms\\b',
        'text message',
        "what's up,",
        'talked to',
        'chatted with',
        'hugged',
        'kissed',
        'complimented',
        'praised',
        'tickled',
        'told .*? joke',
        'flirted',
        'comforted',
        'insulted',
        'whispered',
        'smiled at',
        'waved at',
        'cuddled',
        'gossiped'
    ].join('|'), 'i');

    let emExecucao = false;
    let urlJaBuscadaDiary = '';
    let cacheDiaryHtml = null;

    function estaNaPaginaVisaoGeralPersonagem() {
        return /^\/World\/Popmundo\.aspx\/Character(?:\/\d+)?(?:\/)?$/i.test(window.location.pathname || '');
    }

    function lerModoPreferido() {
        try {
            const salvo = localStorage.getItem(STORAGE_KEY_MODO);
            return salvo === 'original' ? 'original' : 'separado';
        } catch (_) {
            return 'separado';
        }
    }

    function salvarModoPreferido(modo) {
        try {
            localStorage.setItem(STORAGE_KEY_MODO, modo === 'original' ? 'original' : 'separado');
        } catch (_) {
            // Ignora erro de localStorage
        }
    }

    function limparTexto(str) {
        return String(str || '').replace(/\s+/g, ' ').trim();
    }

    function normalizarChaveDedup(texto) {
        return limparTexto(texto)
            .replace(/^\d{1,2}\/\d{1,2}\/\d{2,4}[,\s]+\d{1,2}:\d{2}:?\s*/i, '')
            .replace(/^\d{4}-\d{2}-\d{2}[,\s]+\d{1,2}:\d{2}:?\s*/i, '')
            .replace(/^\d{1,2}:\d{2}:?\s*/i, '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase();
    }

    function extrairChavesPersonagens(el) {
        if (!el || !el.querySelectorAll) return [];
        const chaves = new Set();
        el.querySelectorAll('a[href*="/Character/"]').forEach(a => {
            const href = (a.getAttribute('href') || '').trim();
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
        const t = limparTexto(texto);
        if (!t) return '';
        if (/\bsms\b|torpedo|text message/i.test(t)) return 'sms';
        if (/trote|prank call/i.test(t)) return 'trote';
        if (/agradec|thanked/i.test(t)) return 'agradecer';
        if (/^(?:e\s+a[íi],|what's\s+up,)|me ligou|ligou para saber|called to check|called me/i.test(t)) {
            return 'saudacao_chamada';
        }
        return '';
    }

    function ehTextoInteracao(texto) {
        const limpo = limparTexto(texto);
        if (!limpo) return false;
        // Autógrafos e transferências/ofertas de itens pertencem a "Outros registros"
        if (/aut[óo]grafo|autograph|ofertou|offered|transferido|transferred/i.test(limpo)) {
            return false;
        }
        return REGEX_EH_INTERACAO.test(limpo);
    }

    function encontrarCaixasOriginais() {
        const ppmContent = document.getElementById('ppm-content') || document.body;
        if (!ppmContent) return { boxDiario: null, boxAtencao: null };

        const boxes = Array.from(ppmContent.querySelectorAll('.box')).filter(
            b => b.id !== BOX_INTERACOES_ID && b.id !== BOX_OUTROS_ID
        );

        let boxDiario = null;
        let boxAtencao = null;

        for (const box of boxes) {
            const h2 = box.querySelector(':scope > h2, h2');
            const titulo = limparTexto(h2 ? h2.textContent : '');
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
        clone.querySelectorAll('[id]').forEach(n => n.removeAttribute('id'));
        clone.querySelectorAll('script, style, input, button, select, textarea').forEach(n => n.remove());
        return clone;
    }

    function extrairItensDeCaixaOverview(box, tipoForcado = null) {
        if (!box) return [];
        const lis = Array.from(box.querySelectorAll('li'));
        const ps = Array.from(box.querySelectorAll('p')).filter(p => !p.closest('li'));
        const candidatos = lis.length > 0 ? lis : ps;

        const itens = [];
        for (const el of candidatos) {
            const texto = limparTexto(el.textContent);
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
                ehInteracao: tipoForcado === 'atencao' ? true : ehTextoInteracao(texto),
                origem: tipoForcado || 'overview'
            });
        }
        return itens;
    }

    function descobrirUrlDiario() {
        const links = Array.from(document.querySelectorAll('a[href*="/World/Popmundo.aspx/Character/Diary"]'));
        const linkProprio = links.find(a => /\/Character\/Diary\/?$/i.test((a.getAttribute('href') || '').split(/[?#]/)[0]));
        const escolhido = linkProprio || links[0];
        if (escolhido) {
            try {
                return new URL(escolhido.getAttribute('href'), window.location.origin).href;
            } catch (_) {
                // Fallback abaixo
            }
        }
        return `${window.location.origin}/World/Popmundo.aspx/Character/Diary`;
    }

    function extrairItensPaginaDiario(docDiary) {
        if (!docDiary) return [];
        const scope = docDiary.getElementById('ppm-content') || docDiary.body;
        if (!scope) return [];

        const boxes = Array.from(scope.querySelectorAll('.box'));
        const resultados = [];
        const chavesVistas = new Set();

        const adicionarCandidato = (htmlBruto, textoBruto, elRef = null) => {
            const texto = limparTexto(textoBruto);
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
                origem: 'diary'
            });
        };

        for (const box of boxes) {
            if (
                box.classList.contains('charPresBox') ||
                box.querySelector('.characterPresentation, .idHolder')
            ) {
                continue;
            }
            const h2 = box.querySelector(':scope > h2, h2');
            const tituloBox = limparTexto(h2 ? h2.textContent : '');
            if (tituloBox && REGEX_IGNORAR_BOX_DIARIO.test(tituloBox)) continue;

            // 1. Lista (<ul><li>)
            const lis = Array.from(box.querySelectorAll('ul > li, ol > li')).filter(li => {
                if (li.closest('.pager, .pagination, [id*="Pager"]')) return false;
                if (li.querySelector('input, select, textarea, button, form')) return false;
                return true;
            });

            if (lis.length > 0) {
                lis.forEach(li => {
                    const clone = sanitizarFragmentoElemento(li);
                    adicionarCandidato(clone.innerHTML.trim(), clone.textContent, clone);
                });
                if (resultados.length >= 20) break;
                continue;
            }

            // 2. Tabela (<table class="data"> ou <table> com 1..2 colunas de data + evento)
            const trs = Array.from(box.querySelectorAll('table tr')).filter(tr => {
                if (tr.querySelector('th')) return false;
                if (tr.closest('.pager, .pagination, [id*="Pager"]')) return false;
                if (tr.querySelector('input, select, textarea, button, form')) return false;
                return true;
            });

            if (trs.length > 0) {
                trs.forEach(tr => {
                    const tds = Array.from(tr.children).filter(c => c.tagName === 'TD');
                    if (tds.length === 0) return;
                    if (tds.length >= 2) {
                        const dataTxt = limparTexto(tds[0].textContent);
                        const cloneMsg = sanitizarFragmentoElemento(tds[1]);
                        const msgHtml = cloneMsg.innerHTML.trim();
                        const msgTxt = limparTexto(cloneMsg.textContent);
                        if (!msgHtml) return;
                        const prefixo = dataTxt ? `<span style="color:#485663;">${dataTxt}:</span> ` : '';
                        adicionarCandidato(`${prefixo}${msgHtml}`, `${dataTxt ? `${dataTxt}: ` : ''}${msgTxt}`, cloneMsg);
                    } else {
                        const clone = sanitizarFragmentoElemento(tds[0]);
                        adicionarCandidato(clone.innerHTML.trim(), clone.textContent, clone);
                    }
                });
                if (resultados.length >= 20) break;
                continue;
            }

            // 3. Parágrafos (<p>) fora da apresentação do personagem
            const ps = Array.from(box.querySelectorAll('p')).filter(p => {
                if (p.closest('.pager, .pagination, [id*="Pager"], .charPresBox, .characterPresentation')) return false;
                if (p.querySelector('input, select, textarea, button, form')) return false;
                return true;
            });

            ps.forEach(p => {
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
            const docCache = new DOMParser().parseFromString(cacheDiaryHtml, 'text/html');
            return extrairItensPaginaDiario(docCache);
        }

        try {
            const res = await fetch(diaryUrl, {
                method: 'GET',
                credentials: 'include'
            });
            if (!res.ok) return null;
            const html = await res.text();
            if (!html || /Login\.aspx/i.test(res.url || '')) return null;

            urlJaBuscadaDiary = diaryUrl;
            cacheDiaryHtml = html;
            const docDiary = new DOMParser().parseFromString(html, 'text/html');
            return extrairItensPaginaDiario(docDiary);
        } catch (_) {
            return null;
        }
    }

    function montarListaCombinada(itensDiario, itensOverviewDiario, itensAtencao) {
        const fonteDiario = Array.isArray(itensDiario) && itensDiario.length > 0
            ? itensDiario
            : itensOverviewDiario;

        const interacoesDiario = [];
        const outrosDiario = [];
        const vistasInteracoes = new Set();
        const vistasOutros = new Set();
        const vistasDiarioCharAcao = new Set();

        for (const item of fonteDiario) {
            if (item.ehInteracao) {
                if (!vistasInteracoes.has(item.chave)) {
                    vistasInteracoes.add(item.chave);
                    interacoesDiario.push(item);
                    if (item.categoriaAcao && Array.isArray(item.charKeys)) {
                        item.charKeys.forEach(ck => vistasDiarioCharAcao.add(`${ck}|${item.categoriaAcao}`));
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
                item.categoriaAcao &&
                Array.isArray(item.charKeys) &&
                item.charKeys.some(ck => vistasDiarioCharAcao.has(`${ck}|${item.categoriaAcao}`))
            );
            if (duplicadoSemanticoNoDiario) continue;

            vistasInteracoes.add(item.chave);
            atencoesUnicas.push(item);
        }

        // Intercala interações do Diário e Atenção recente de amigos para preservar ambos no limite de 10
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

    function criarBotaoAlternancia(id, texto, onClick) {
        const btn = document.createElement('button');
        btn.id = id;
        btn.type = 'button';
        btn.textContent = texto;
        btn.style.cssText = [
            'float:right',
            'margin-top:-1px',
            'padding:1px 7px',
            'background:rgba(24,27,34,0.68)',
            'color:#ffffff',
            'border:1px solid rgba(255,255,255,0.35)',
            'border-radius:4px',
            'font-family:"Segoe UI",system-ui,-apple-system,Arial,sans-serif',
            'font-size:10px',
            'font-weight:600',
            'line-height:1.4',
            'cursor:pointer'
        ].join(';');

        btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            onClick();
        });

        return btn;
    }

    function detectarEstruturaLista(boxReferencia) {
        if (!boxReferencia) return 'p';
        const divInterna = boxReferencia.querySelector('[id$="_divRecentEvents"], [id$="_divRecentAttention"]');
        const temUl = Boolean(boxReferencia.querySelector('ul > li'));
        return {
            usaUl: temUl,
            classeDiv: divInterna ? divInterna.className : ''
        };
    }

    function removerPrefixoHoraHtml(html) {
        const tmp = document.createElement('div');
        tmp.innerHTML = String(html || '');

        const primeiro = tmp.firstChild;
        if (primeiro && primeiro.nodeType === 1 && primeiro.tagName === 'SPAN') {
            const txtSpan = limparTexto(primeiro.textContent);
            if (/^(?:\d{1,2}\/\d{1,2}\/\d{2,4}[,\s]+)?\d{1,2}:\d{2}:?$/i.test(txtSpan)) {
                primeiro.remove();
            }
        }

        while (tmp.firstChild && tmp.firstChild.nodeType === 3) {
            const atualizado = tmp.firstChild.nodeValue
                .replace(/^\s*(?:\d{1,2}\/\d{1,2}\/\d{2,4}[,\s]+)?\d{1,2}:\d{2}\s*:?\s*/i, '');
            tmp.firstChild.nodeValue = atualizado;
            if (!atualizado) {
                tmp.firstChild.remove();
            } else {
                break;
            }
        }

        return tmp.innerHTML.trim();
    }

    function preencherCaixaNativa(box, titulo, itens, modeloLista, textoVazio, comBotaoOriginal = false, infoCarregando = '', ocultarHora = false) {
        let h2 = box.querySelector(':scope > h2');
        if (!h2) {
            h2 = document.createElement('h2');
            box.appendChild(h2);
        }
        h2.textContent = '';
        h2.appendChild(document.createTextNode(titulo));

        if (infoCarregando) {
            const spanStatus = document.createElement('span');
            spanStatus.style.cssText = 'font-size:10px;font-weight:400;opacity:0.8;margin-left:6px;';
            spanStatus.textContent = infoCarregando;
            h2.appendChild(spanStatus);
        }

        if (comBotaoOriginal) {
            h2.appendChild(
                criarBotaoAlternancia(BTN_VER_ORIGINAL_ID, 'Ver original', () => {
                    salvarModoPreferido('original');
                    aplicarModoOriginal();
                })
            );
        }

        Array.from(box.children).forEach(ch => {
            if (ch !== h2) ch.remove();
        });

        const container = modeloLista.classeDiv ? document.createElement('div') : box;
        if (modeloLista.classeDiv) {
            container.className = modeloLista.classeDiv;
            box.appendChild(container);
        }

        if (!itens || itens.length === 0) {
            const pVazio = document.createElement('p');
            pVazio.style.cssText = 'color:#555555;font-style:italic;';
            pVazio.textContent = textoVazio;
            container.appendChild(pVazio);
            return;
        }

        const renderHtmlItem = (item) => (ocultarHora ? removerPrefixoHoraHtml(item.html) : item.html);

        if (modeloLista.usaUl) {
            const ul = document.createElement('ul');
            itens.forEach(item => {
                const li = document.createElement('li');
                li.innerHTML = renderHtmlItem(item);
                ul.appendChild(li);
            });
            container.appendChild(ul);
        } else {
            itens.forEach(item => {
                const p = document.createElement('p');
                p.innerHTML = renderHtmlItem(item);
                container.appendChild(p);
            });
        }
    }

    function garantirBotaoSepararNoOriginal(boxDiario) {
        if (!boxDiario) return;
        const h2 = boxDiario.querySelector(':scope > h2, h2');
        if (!h2) return;
        if (document.getElementById(BTN_SEPARAR_ID)) return;

        h2.appendChild(
            criarBotaoAlternancia(BTN_SEPARAR_ID, 'Separar (10+10)', () => {
                salvarModoPreferido('separado');
                organizar();
            })
        );
    }

    function removerBotaoSepararDoOriginal() {
        const btn = document.getElementById(BTN_SEPARAR_ID);
        if (btn) btn.remove();
    }

    function aplicarModoOriginal() {
        const { boxDiario, boxAtencao } = encontrarCaixasOriginais();
        const boxInter = document.getElementById(BOX_INTERACOES_ID);
        const boxOutros = document.getElementById(BOX_OUTROS_ID);

        if (boxInter) boxInter.style.display = 'none';
        if (boxOutros) boxOutros.style.display = 'none';

        if (boxDiario) {
            boxDiario.style.display = '';
            garantirBotaoSepararNoOriginal(boxDiario);
        }
        if (boxAtencao) {
            boxAtencao.style.display = '';
        }
    }

    function garantirCaixasOrganizadas(boxDiario) {
        let boxOutros = document.getElementById(BOX_OUTROS_ID);
        let boxInter = document.getElementById(BOX_INTERACOES_ID);

        if (!boxOutros) {
            boxOutros = document.createElement('div');
            boxOutros.id = BOX_OUTROS_ID;
            boxOutros.className = 'box';
            boxDiario.parentNode.insertBefore(boxOutros, boxDiario);
        }

        if (!boxInter) {
            boxInter = document.createElement('div');
            boxInter.id = BOX_INTERACOES_ID;
            boxInter.className = 'box';
            boxDiario.parentNode.insertBefore(boxInter, boxDiario);
        }

        return { boxInter, boxOutros };
    }

    async function organizar() {
        if (emExecucao || !estaNaPaginaVisaoGeralPersonagem()) return;
        const { boxDiario, boxAtencao } = encontrarCaixasOriginais();
        if (!boxDiario) return;

        if (lerModoPreferido() === 'original') {
            aplicarModoOriginal();
            return;
        }

        emExecucao = true;
        try {
            removerBotaoSepararDoOriginal();
            const modeloLista = detectarEstruturaLista(boxDiario);
            const { boxInter, boxOutros } = garantirCaixasOrganizadas(boxDiario);

            boxDiario.style.display = 'none';
            if (boxAtencao) boxAtencao.style.display = 'none';
            boxOutros.style.display = '';
            boxInter.style.display = '';

            const itensOverview = extrairItensDeCaixaOverview(boxDiario);
            const itensAtencao = extrairItensDeCaixaOverview(boxAtencao, 'atencao');

            // Renderização instantânea com o que já existe na tela
            const inicial = montarListaCombinada(null, itensOverview, itensAtencao);
            const precisandoDiario = !(urlJaBuscadaDiary === descobrirUrlDiario() && cacheDiaryHtml);
            preencherCaixaNativa(
                boxOutros,
                'Registros do diário',
                inicial.outros,
                modeloLista,
                'Nenhum registro recente no diário.',
                true,
                precisandoDiario ? '(carregando...)' : '',
                false
            );
            preencherCaixaNativa(
                boxInter,
                'Interações e atenção recente',
                inicial.interacoes,
                modeloLista,
                'Nenhuma interação recente encontrada.',
                false,
                '',
                true
            );

            // 1 única requisição em /Character/Diary para completar até 10 de cada tipo
            const itensDiarioCompleto = await buscarDiarioEmSegundoPlano();
            if (lerModoPreferido() !== 'separado') return;

            if (Array.isArray(itensDiarioCompleto) && itensDiarioCompleto.length > 0) {
                const completo = montarListaCombinada(itensDiarioCompleto, itensOverview, itensAtencao);
                preencherCaixaNativa(
                    boxOutros,
                    'Registros do diário',
                    completo.outros,
                    modeloLista,
                    'Nenhum registro recente no diário.',
                    true,
                    '',
                    false
                );
                preencherCaixaNativa(
                    boxInter,
                    'Interações e atenção recente',
                    completo.interacoes,
                    modeloLista,
                    'Nenhuma interação recente encontrada.',
                    false,
                    '',
                    true
                );
            } else {
                // Remove indicador "(carregando...)" caso a requisição não traga itens adicionais
                preencherCaixaNativa(
                    boxOutros,
                    'Registros do diário',
                    inicial.outros,
                    modeloLista,
                    'Nenhum registro recente no diário.',
                    true,
                    '',
                    false
                );
            }
        } finally {
            emExecucao = false;
        }
    }

    function init() {
        if (!document.body) return;
        if (window.__PM_DIARY_ORGANIZER_LOADED__) return;
        window.__PM_DIARY_ORGANIZER_LOADED__ = true;

        organizar();
    }

    return {
        init
    };
})();
