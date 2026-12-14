// =========================================================================
// MÓDULO ISOLADO 9: Resumo Visual do Personagem (oculto na caixa de seleção;
// funciona silenciosamente em segundo plano enquanto o Popmundo Utils estiver ativo)
// Reorganiza as barras (Humor/Saúde/Qualidade), Dinheiro + VIP + Autoridades,
// dados da conta nos balões com cores nativas do Popmundo e botões de ação em
// linha única no padrão visual do Popmundo Utils, com alternância "Ver original".
// =========================================================================
export const ModuloResumoPersonagem = (() => {
    const WRAPPER_ID = 'pm-char-resumo-grid';
    const PRES_WRAPPER_ID = 'pm-char-pres-organizada';
    const ORIGINAL_BAR_ID = 'pm-char-resumo-original-bar';
    const STYLE_ID = 'pm-char-resumo-styles';
    const STORAGE_KEY_MODO = 'pm_char_resumo_modo_v1';

    let estruturaCache = null;
    let presCache = null;

    function estaNaPaginaVisaoGeralPersonagem() {
        return /^\/World\/Popmundo\.aspx\/Character(?:\/\d+)?(?:\/)?$/i.test(window.location.pathname || '');
    }

    function limparTexto(str) {
        return String(str || '').replace(/\s+/g, ' ').trim();
    }

    function lerModoPreferido() {
        try {
            const salvo = localStorage.getItem(STORAGE_KEY_MODO);
            return salvo === 'original' ? 'original' : 'organizado';
        } catch (_) {
            return 'organizado';
        }
    }

    function salvarModoPreferido(modo) {
        try {
            localStorage.setItem(STORAGE_KEY_MODO, modo === 'original' ? 'original' : 'organizado');
        } catch (_) {
            // Ignora erro de localStorage
        }
    }

    function injetarEstilos() {
        if (document.getElementById(STYLE_ID)) return;
        const style = document.createElement('style');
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
            #${WRAPPER_ID} .pm-cr-action-btn.pm-cr-toggle-btn {
                flex: 0 0 auto;
                background: linear-gradient(to bottom, #f4f4f4 0%, #dedede 100%);
                border-color: #b0b0b0;
                color: #333333 !important;
                font-size: 9.5px;
                padding: 4px 6px;
            }
            #${WRAPPER_ID} button.pm-cr-action-btn.pm-cr-toggle-btn:hover {
                background: linear-gradient(to bottom, #ededed 0%, #d2d2d2 100%);
                border-color: #8f8f8f;
                color: #111111 !important;
            }
            #${ORIGINAL_BAR_ID} {
                display: flex;
                justify-content: flex-start;
                margin: 6px 0 2px 0;
                font-family: "Segoe UI", system-ui, -apple-system, Arial, sans-serif;
            }
            #${ORIGINAL_BAR_ID}.pm-cr-orig-right {
                justify-content: flex-end;
            }
            #${ORIGINAL_BAR_ID} button {
                padding: 3px 9px;
                background: linear-gradient(to bottom, #f4f4f4 0%, #dedede 100%);
                color: #333333;
                border: 1px solid #b0b0b0;
                border-radius: 6px;
                font-size: 10.5px;
                font-weight: 600;
                cursor: pointer;
            }
            #${ORIGINAL_BAR_ID} button:hover {
                background: linear-gradient(to bottom, #ededed 0%, #d2d2d2 100%);
                border-color: #8f8f8f;
                color: #111111;
            }
            #${PRES_WRAPPER_ID} {
                margin: 0 0 10px 0;
                line-height: 1.45;
            }
            #${PRES_WRAPPER_ID} .pm-cp-line {
                margin: 0 0 2px 0;
            }
            #${PRES_WRAPPER_ID} .pm-cp-focus-group {
                margin-top: 10px;
            }
        `;
        document.head.appendChild(style);
    }

    function clonarSemIds(el) {
        if (!el) return null;
        const clone = el.cloneNode(true);
        if (clone.removeAttribute) clone.removeAttribute('id');
        if (clone.querySelectorAll) {
            clone.querySelectorAll('[id]').forEach(n => n.removeAttribute('id'));
        }
        return clone;
    }

    function encontrarAncestralComum(elementos) {
        const validos = elementos.filter(Boolean);
        if (validos.length === 0) return null;
        let atual = validos[0];
        while (atual && atual !== document.body && atual !== document.documentElement) {
            if (validos.every(el => atual.contains(el))) {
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
        const ppmContent = document.getElementById('ppm-content') || document.body;
        if (!ppmContent) return null;

        const moodImg = ppmContent.querySelector('img[src*="TinyIcon_Mood"]');
        const cashImg = ppmContent.querySelector('img[src*="TinyIcon_Cash"]');
        const anchorDir = ppmContent.querySelector('[id$="_lnkAchievementPoints"], [id$="_lnkOnlineStatus"]');
        const anchorAcao = ppmContent.querySelector('[id$="_lnkAttitude"], [id$="_imgState"]');

        if (!moodImg || !cashImg || !anchorDir) return null;

        const blocoBarras = encontrarAncestralComum([moodImg, cashImg]) || moodImg.closest('table') || moodImg.closest('div');
        const blocoDireita = anchorDir.closest('table') || anchorDir.closest('div');
        const blocoAcoes = anchorAcao ? (anchorAcao.closest('table') || anchorAcao.closest('div')) : null;

        if (!blocoBarras || !blocoDireita) return null;

        const comum = encontrarAncestralComum([blocoAcoes, blocoBarras, blocoDireita]);
        let containersOcultar = [];
        let anchorInsercao = null;

        const comumEhDedicado =
            comum &&
            comum !== ppmContent &&
            comum !== document.body &&
            comum.tagName !== 'FORM' &&
            !comum.classList.contains('charPresBox') &&
            !comum.classList.contains('characterPresentation') &&
            !comum.querySelector('.charPresBox, .characterPresentation, .box, h2');

        if (comumEhDedicado) {
            containersOcultar = [comum];
            anchorInsercao = comum;
        } else if (comum) {
            const candidatos = [blocoAcoes, blocoBarras, blocoDireita]
                .map(b => subirAteFilhoDireto(b, comum))
                .filter(el =>
                    el &&
                    !el.classList.contains('charPresBox') &&
                    !el.classList.contains('characterPresentation') &&
                    !el.querySelector('.charPresBox, .characterPresentation, .box, h2')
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
        const iconesBarras = ['TinyIcon_Mood', 'TinyIcon_Health', 'TinyIcon_StarQuality'];

        iconesBarras.forEach(icone => {
            const img = blocoBarras.querySelector(`img[src*="${icone}"]`);
            if (!img) return;
            const tr = img.closest('tr');
            if (!tr) return;
            const bar = tr.querySelector('div[class*="rogressBar"]');
            if (!bar) return;
            barras.push({
                icon: clonarSemIds(img),
                bar: clonarSemIds(bar)
            });
        });

        // Dinheiro em mãos
        let dinheiro = null;
        const cashImg = blocoBarras.querySelector('img[src*="TinyIcon_Cash"]');
        if (cashImg) {
            const trCash = cashImg.closest('tr');
            if (trCash) {
                const tds = Array.from(trCash.children).filter(c => c.tagName === 'TD');
                const tdValor = tds[tds.length - 1];
                if (tdValor) {
                    const linkCash = tdValor.querySelector('a');
                    const cloneTd = clonarSemIds(tdValor);
                    if (cloneTd) {
                        cloneTd.querySelectorAll('img').forEach(im => im.remove());
                    }
                    dinheiro = {
                        icon: clonarSemIds(cashImg),
                        node: linkCash ? clonarSemIds(linkCash) : null,
                        texto: limparTexto(cloneTd ? cloneTd.textContent : tdValor.textContent)
                    };
                }
            }
        }

        // VIP (se o usuário for VIP)
        let vipLink = null;
        const escopoVip = blocoBarras.parentElement || blocoBarras;
        const linkVip = Array.from(escopoVip.querySelectorAll('a')).find(a =>
            /usu[áa]rio\s+vip|vip\s+user|\bvip\b/i.test(limparTexto(a.textContent))
        );
        if (linkVip) {
            vipLink = clonarSemIds(linkVip);
        }

        // Bloco da direita (Jogo, Pontos, Dias na ativa, Último login, Status online) + Autoridades separado
        const infosDireita = [];
        let autoridade = null;
        const linhasDireita = Array.from(blocoDireita.querySelectorAll('tr')).filter(tr => {
            if (tr.querySelector('table')) return false;
            return Boolean(limparTexto(tr.textContent));
        });

        linhasDireita.forEach(tr => {
            const txtCompleto = limparTexto(tr.textContent);
            const matchAuth = txtCompleto.match(/^(Autoridades|Authorities|Authority)\s*:\s*(.+)$/i);
            if (matchAuth) {
                const tds = Array.from(tr.children).filter(c => c.tagName === 'TD');
                let cargoNode = null;
                if (tds.length >= 2) {
                    cargoNode = clonarSemIds(tds[tds.length - 1]);
                } else {
                    const divTmp = document.createElement('div');
                    const cloneTr = clonarSemIds(tr);
                    const linkRole = cloneTr.querySelector('a');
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

            const tds = Array.from(tr.children).filter(c => c.tagName === 'TD');
            const container = document.createElement('div');
            container.className = 'pm-cr-info-row';
            if (tds.length >= 2) {
                tds.forEach((td, idx) => {
                    if (idx > 0) container.appendChild(document.createTextNode(' '));
                    const cloneTd = clonarSemIds(td);
                    while (cloneTd.firstChild) {
                        container.appendChild(cloneTd.firstChild);
                    }
                });
            } else {
                const cloneTr = clonarSemIds(tr);
                container.innerHTML = cloneTr.innerHTML;
            }
            if (limparTexto(container.textContent)) {
                infosDireita.push(container);
            }
        });

        // Bloco de ações com ícones (Atitude, Condição "Normal", Aprimorar, Foco, Configurações)
        const acoes = [];
        if (blocoAcoes) {
            const linhasAcoes = Array.from(blocoAcoes.querySelectorAll('tr')).filter(tr => {
                if (tr.querySelector('table')) return false;
                const img = tr.querySelector('img');
                if (!img) return false;
                const src = img.getAttribute('src') || '';
                if (/TinyIcon_(?:Mood|Health|StarQuality|Cash)/i.test(src)) return false;
                if (tr.querySelector('div[class*="rogressBar"]')) return false;
                return true;
            });

            linhasAcoes.forEach(tr => {
                const img = tr.querySelector('img');
                const tds = Array.from(tr.children).filter(c => c.tagName === 'TD');
                const tdTexto = tds.find(td => td !== img.closest('td')) || tds[tds.length - 1];
                if (!tdTexto) return;

                const link = tdTexto.querySelector('a');
                const texto = limparTexto(link ? link.textContent : tdTexto.textContent);
                if (!texto) return;

                acoes.push({
                    icon: clonarSemIds(img),
                    texto,
                    href: link ? (link.getAttribute('href') || '') : '',
                    onclick: link ? (link.getAttribute('onclick') || '') : '',
                    title: (link && link.getAttribute('title')) || img.getAttribute('title') || img.getAttribute('alt') || ''
                });
            });
        }

        return { barras, dinheiro, vipLink, autoridade, infosDireita, acoes };
    }

    function inserirBotaoOrganizarNoOriginal(barOrig) {
        const { blocoDireita, blocoBarras, containersOcultar } = estruturaCache;
        // Se blocoDireita fica numa coluna isolada (não contém blocoBarras no pai), insere logo abaixo do blocoDireita (abaixo de Status online)
        const paiDir = blocoDireita ? blocoDireita.parentElement : null;
        if (paiDir && blocoBarras && !paiDir.contains(blocoBarras)) {
            barOrig.className = 'pm-ba-ignore';
            blocoDireita.insertAdjacentElement('afterend', barOrig);
            return;
        }

        // Caso contrário, insere logo abaixo do bloco original alinhado à direita
        const ultimoContainer = containersOcultar[containersOcultar.length - 1] || estruturaCache.anchorInsercao;
        barOrig.className = 'pm-ba-ignore pm-cr-orig-right';
        ultimoContainer.insertAdjacentElement('afterend', barOrig);
    }

    function encontrarApresentacaoOriginal() {
        const ppmContent = document.getElementById('ppm-content') || document.body;
        if (!ppmContent) return null;

        const presBox = ppmContent.querySelector('.charPresBox .characterPresentation') ||
            ppmContent.querySelector('.characterPresentation');
        if (!presBox) return null;

        const paragrafos = Array.from(presBox.children).filter(el => el.tagName === 'P');
        const listaPs = paragrafos.length > 0
            ? paragrafos
            : Array.from(presBox.querySelectorAll('p')).filter(p => !p.closest(`#${PRES_WRAPPER_ID}`));

        if (listaPs.length === 0) return null;

        const pIntro = listaPs.find(p =>
            /tem\s+\d+\s+anos|is\s+\d+\s+years\s+old|\best[áa]\s+em\b|\bis\s+in\b|usa\s+tamb[ée]m\s+o\s+nome|also\s+goes\s+by/i.test(
                limparTexto(p.textContent)
            )
        ) || listaPs[0];

        const pFocus = listaPs.find(p =>
            p !== pIntro &&
            !p.closest('[class*="bubble"], [class*="quote"]') &&
            !p.querySelector('img') && (
                /horas vagas|sucesso profissional|durante suas horas|esfor[çc]a para|free time|spare time|career|professional success/i.test(
                    limparTexto(p.textContent)
                ) || p.querySelectorAll('strong, b').length >= 2
            )
        ) || null;

        return {
            container: presBox,
            pIntro,
            pFocus,
            paragrafosOriginais: [pIntro, pFocus].filter(Boolean)
        };
    }

    function dividirSentencasPreservandoLinks(pEl) {
        if (!pEl) return [];
        const sentencas = [];
        let atualWrap = document.createElement('div');
        let emAspas = false;

        const finalizarSentenca = () => {
            const texto = limparTexto(atualWrap.textContent);
            const html = atualWrap.innerHTML.trim();
            if (texto && html) {
                sentencas.push({ html, text: texto });
            }
            atualWrap = document.createElement('div');
        };

        Array.from(pEl.childNodes).forEach(node => {
            if (node.nodeType === 3) {
                const str = node.nodeValue || '';
                let buf = '';
                for (let i = 0; i < str.length; i++) {
                    const ch = str[i];
                    if (ch === '"' || ch === '“' || ch === '”') {
                        emAspas = ch === '“' ? true : (ch === '”' ? false : !emAspas);
                        buf += ch;
                        continue;
                    }
                    buf += ch;

                    if (ch === '.' && !emAspas) {
                        let j = i + 1;
                        while (j < str.length && (str[j] === '"' || str[j] === '”')) {
                            buf += str[j];
                            emAspas = false;
                            j++;
                            i++;
                        }
                        if (j >= str.length || /\s/.test(str[j])) {
                            atualWrap.appendChild(document.createTextNode(buf));
                            finalizarSentenca();
                            buf = '';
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
                if (node.tagName === 'BR') {
                    atualWrap.appendChild(document.createTextNode(' '));
                } else {
                    atualWrap.appendChild(clonarSemIds(node));
                }
            }
        });

        finalizarSentenca();
        return sentencas;
    }

    function construirApresentacaoOrganizada(pres) {
        const sentencas = dividirSentencasPreservandoLinks(pres.pIntro);
        if (sentencas.length === 0) return null;

        const ehIdade = (s) => /tem\s+\d+\s+anos|is\s+\d+\s+years\s+old/i.test(s.text);
        const ehBanda = (s) =>
            /^(?:ele|ela|he|she|they)\s+(?:[ée]|is)\b/i.test(s.text) ||
            /href=["'][^"']*\/Artist\//i.test(s.html);
        const ehApelido = (s) =>
            /usa\s+tamb[ée]m\s+o\s+nome|tamb[ée]m\s+[ée]\s+conhecid|also\s+goes\s+by|also\s+known\s+as/i.test(s.text);
        const ehLocal = (s) =>
            /\best[áa]\s+em\b|\bis\s+in\b|zanzando\s+em|hanging\s+out|viajando|traveling|href=["'][^"']*\/(?:City|Locale)\//i.test(s.html);

        const usadas = new Set();
        const linhasIntroHtml = [];

        // Linha 1: Idade + Cargo/Banda
        const idxIdade = sentencas.findIndex(ehIdade);
        if (idxIdade !== -1) {
            usadas.add(idxIdade);
            let linha1 = sentencas[idxIdade].html;
            const idxBanda = sentencas.findIndex((s, i) => !usadas.has(i) && ehBanda(s));
            if (idxBanda !== -1) {
                usadas.add(idxBanda);
                linha1 = `${linha1} ${sentencas[idxBanda].html}`;
            }
            linhasIntroHtml.push(linha1);
        }

        // Linha 2: Apelido ("Mark usa também o nome...")
        const idxApelido = sentencas.findIndex((s, i) => !usadas.has(i) && ehApelido(s));
        if (idxApelido !== -1) {
            usadas.add(idxApelido);
            linhasIntroHtml.push(sentencas[idxApelido].html);
        }

        // Linha 3: Localização ("Mark está em Copenhague, zanzando em...")
        const idxLocal = sentencas.findIndex((s, i) => !usadas.has(i) && ehLocal(s));
        if (idxLocal !== -1) {
            usadas.add(idxLocal);
            linhasIntroHtml.push(sentencas[idxLocal].html);
        }

        // Demais sentenças (caso haja algo extra, preserva em linhas próprias)
        sentencas.forEach((s, i) => {
            if (!usadas.has(i)) {
                linhasIntroHtml.push(s.html);
            }
        });

        const wrap = document.createElement('div');
        wrap.id = PRES_WRAPPER_ID;
        wrap.className = 'pm-ba-ignore';

        linhasIntroHtml.forEach(html => {
            const linha = document.createElement('div');
            linha.className = 'pm-cp-line';
            linha.innerHTML = html;
            wrap.appendChild(linha);
        });

        // Focos após espaço (Foco de tempo livre / Foco de carreira)
        if (pres.pFocus) {
            const focusGroup = document.createElement('div');
            focusGroup.className = 'pm-cp-focus-group';

            const strongs = Array.from(pres.pFocus.querySelectorAll('strong, b'))
                .map(el => limparTexto(el.textContent))
                .filter(Boolean);

            if (strongs.length >= 2) {
                const linhaLivre = document.createElement('div');
                linhaLivre.className = 'pm-cp-line';
                const bLivre = document.createElement('strong');
                bLivre.textContent = 'Foco de tempo livre:';
                linhaLivre.appendChild(bLivre);
                linhaLivre.appendChild(document.createTextNode(` ${strongs[0]}`));

                const linhaCarreira = document.createElement('div');
                linhaCarreira.className = 'pm-cp-line';
                const bCarreira = document.createElement('strong');
                bCarreira.textContent = 'Foco de carreira:';
                linhaCarreira.appendChild(bCarreira);
                linhaCarreira.appendChild(document.createTextNode(` ${strongs[1]}`));

                focusGroup.appendChild(linhaLivre);
                focusGroup.appendChild(linhaCarreira);
            } else {
                const cloneFocus = clonarSemIds(pres.pFocus);
                const linhaFallback = document.createElement('div');
                linhaFallback.className = 'pm-cp-line';
                linhaFallback.innerHTML = cloneFocus.innerHTML;
                focusGroup.appendChild(linhaFallback);
            }

            wrap.appendChild(focusGroup);
        }

        return wrap;
    }

    function alternarApresentacao(organizado) {
        if (!presCache) return;
        const presOrganizada = document.getElementById(PRES_WRAPPER_ID);

        if (organizado) {
            if (!presOrganizada) {
                const nova = construirApresentacaoOrganizada(presCache);
                if (!nova) return;
                presCache.pIntro.parentNode.insertBefore(nova, presCache.pIntro);
            } else {
                presOrganizada.style.display = '';
            }
            presCache.paragrafosOriginais.forEach(p => {
                p.style.setProperty('display', 'none', 'important');
            });
        } else {
            if (presOrganizada) presOrganizada.style.display = 'none';
            presCache.paragrafosOriginais.forEach(p => {
                p.style.removeProperty('display');
            });
        }
    }

    function ativarModoOriginal() {
        alternarApresentacao(false);

        if (!estruturaCache) return;
        const grid = document.getElementById(WRAPPER_ID);
        if (grid) grid.style.display = 'none';

        estruturaCache.containersOcultar.forEach(el => {
            el.style.removeProperty('display');
        });

        let barOrig = document.getElementById(ORIGINAL_BAR_ID);
        if (!barOrig) {
            barOrig = document.createElement('div');
            barOrig.id = ORIGINAL_BAR_ID;

            const btn = document.createElement('button');
            btn.type = 'button';
            btn.textContent = 'Organizar painel';
            btn.title = 'Voltar para o resumo organizado em balões e botões';
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                salvarModoPreferido('organizado');
                ativarModoOrganizado();
            });

            barOrig.appendChild(btn);
            inserirBotaoOrganizarNoOriginal(barOrig);
        }
        barOrig.style.display = 'flex';
    }

    function ativarModoOrganizado() {
        alternarApresentacao(true);

        if (!estruturaCache) return;
        const barOrig = document.getElementById(ORIGINAL_BAR_ID);
        if (barOrig) barOrig.style.display = 'none';

        let grid = document.getElementById(WRAPPER_ID);
        if (!grid) {
            const dados = extrairDadosBlocos(estruturaCache);
            if (dados.barras.length === 0 && !dados.dinheiro) return;
            grid = construirVisualResumo(dados);
            estruturaCache.anchorInsercao.parentNode.insertBefore(grid, estruturaCache.anchorInsercao);
        }
        grid.style.display = '';

        estruturaCache.containersOcultar.forEach(el => {
            el.style.setProperty('display', 'none', 'important');
        });
    }

    function construirVisualResumo(dados) {
        const wrapper = document.createElement('div');
        wrapper.id = WRAPPER_ID;
        wrapper.className = 'pm-ba-ignore';

        const topRow = document.createElement('div');
        topRow.className = 'pm-cr-top-row';

        // 1. Esquerda: Balão nativo (.box) com barras
        const cardBarras = document.createElement('div');
        cardBarras.className = 'box pm-cr-card pm-cr-bars-card';
        dados.barras.forEach(item => {
            const row = document.createElement('div');
            row.className = 'pm-cr-bar-row';
            row.appendChild(item.icon);

            const wrapBar = document.createElement('div');
            wrapBar.className = 'pm-cr-bar-wrap';
            wrapBar.appendChild(item.bar);

            row.appendChild(wrapBar);
            cardBarras.appendChild(row);
        });
        topRow.appendChild(cardBarras);

        // 2. Centro: Balão Dinheiro + Balão VIP abaixo (se VIP) + Balão Autoridades abaixo (se existir)
        const centerCol = document.createElement('div');
        centerCol.className = 'pm-cr-center-col';

        const cardDinheiro = document.createElement('div');
        cardDinheiro.className = 'box pm-cr-card pm-cr-cash-card';
        if (dados.dinheiro) {
            if (dados.dinheiro.icon) cardDinheiro.appendChild(dados.dinheiro.icon);
            if (dados.dinheiro.node) {
                cardDinheiro.appendChild(dados.dinheiro.node);
            } else {
                const spanCash = document.createElement('span');
                spanCash.textContent = dados.dinheiro.texto;
                cardDinheiro.appendChild(spanCash);
            }
        }
        centerCol.appendChild(cardDinheiro);

        if (dados.vipLink) {
            const cardVip = document.createElement('div');
            cardVip.className = 'box pm-cr-vip-card';
            cardVip.appendChild(dados.vipLink);
            centerCol.appendChild(cardVip);
        }

        if (dados.autoridade) {
            const cardAuth = document.createElement('div');
            cardAuth.className = 'box pm-cr-auth-card';

            const divTitulo = document.createElement('div');
            divTitulo.className = 'pm-cr-auth-title';
            divTitulo.textContent = dados.autoridade.titulo;

            const divCargo = document.createElement('div');
            divCargo.className = 'pm-cr-auth-role';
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

        // 3. Direita: Balão nativo (.box) com Jogo, Pontos, Dias na ativa, Status online
        const cardInfos = document.createElement('div');
        cardInfos.className = 'box pm-cr-card pm-cr-info-card';
        dados.infosDireita.forEach(row => {
            cardInfos.appendChild(row);
        });
        topRow.appendChild(cardInfos);

        wrapper.appendChild(topRow);

        // 4. Abaixo: Botões em única linha no design do Popmundo Utils + botão "Ver original"
        const actionsRow = document.createElement('div');
        actionsRow.className = 'pm-cr-actions-row';

        dados.acoes.forEach(acao => {
            const temLink = Boolean(acao.href || acao.onclick);
            const el = document.createElement(temLink ? 'a' : 'span');
            el.className = temLink
                ? 'pm-cr-action-btn'
                : 'pm-cr-action-btn pm-cr-status-readonly';

            if (temLink) {
                if (acao.href) el.setAttribute('href', acao.href);
                if (acao.onclick) el.setAttribute('onclick', acao.onclick);
            }
            if (acao.title) {
                el.setAttribute('title', acao.title);
            } else if (!temLink) {
                el.setAttribute('title', 'Condição atual do personagem');
            }

            if (acao.icon) el.appendChild(acao.icon);
            const spanTxt = document.createElement('span');
            spanTxt.textContent = acao.texto;
            el.appendChild(spanTxt);

            actionsRow.appendChild(el);
        });

        const btnOriginal = document.createElement('button');
        btnOriginal.type = 'button';
        btnOriginal.className = 'pm-cr-action-btn pm-cr-toggle-btn';
        btnOriginal.textContent = 'Ver original';
        btnOriginal.title = 'Alternar para a visualização original do jogo';
        btnOriginal.addEventListener('click', (e) => {
            e.preventDefault();
            salvarModoPreferido('original');
            ativarModoOriginal();
        });
        actionsRow.appendChild(btnOriginal);

        wrapper.appendChild(actionsRow);

        return wrapper;
    }

    function aplicar() {
        if (!estaNaPaginaVisaoGeralPersonagem()) return;
        estruturaCache = encontrarBlocosResumoOriginal();
        presCache = encontrarApresentacaoOriginal();
        if (!estruturaCache && !presCache) return;

        injetarEstilos();

        if (lerModoPreferido() === 'original') {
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
        init
    };
})();
