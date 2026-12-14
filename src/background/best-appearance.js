// =========================================================================
// MÓDULO ISOLADO 7: BestAppearance (oculto na caixa de seleção;
// funciona silenciosamente em segundo plano enquanto o Popmundo Utils estiver ativo)
// Adaptado para JS puro e integrado sem interferência nos demais módulos.
// =========================================================================
export const ModuloBestAppearance = (() => {
    const TABELA_PRECOS_INGRESSO = {
        0: '5$',
        1: '5$',
        2: '5$',
        3: '7$',
        4: '9$',
        5: '12$',
        6: '15$',
        7: '18$',
        8: '20$',
        9: '25$',
        10: '30$',
        11: '35$',
        12: '40$',
        13: '45$',
        14: '50$',
        15: '65$',
        16: '70$'
    };

    const SELETOR_IGNORAR_MODULOS = [
        '#popmundo-utils-janela-principal',
        '[id^="popmundo-modulo-"]',
        '#char-interacao-box-gui',
        '#char-itens-trade-painel',
        '#char-coletor-autografos-painel',
        '#char-coletor-autografos-conquistas-toasts',
        '#pm-yt-mini-modal-backdrop',
        '#pm-yt-mini-player-wrap',
        '#ppm-utils-tg-quests-top',
        '.pm-ba-ignore'
    ].join(', ');

    function deveIgnorarElemento(el) {
        if (!el || el.nodeType !== 1) return true;
        return Boolean(el.closest(SELETOR_IGNORAR_MODULOS));
    }

    function normalizarTexto(texto) {
        return String(texto || '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/\s+/g, ' ')
            .trim()
            .toLowerCase();
    }

    function urlCorresponde(regex) {
        return regex.test(window.location.href);
    }

    // -------------------------------------------------------------------------
    // 1. Funções globais (todas as páginas do jogo)
    // -------------------------------------------------------------------------
    function aplicarValoresScoring(root = document) {
        const links = root.querySelectorAll('a[href*="Scoring"]');
        links.forEach(link => {
            if (link.dataset.pmBaScoring === '1' || deveIgnorarElemento(link)) return;
            const title = (link.getAttribute('title') || '').trim();
            const match = title.match(/^(\d+)\s*\/\s*\d+/);
            if (!match) return;

            const valor = match[1];
            const textoAtual = (link.textContent || '').trim();
            if (!textoAtual) return;

            const sufixo = `(${valor})`;
            if (!textoAtual.endsWith(sufixo)) {
                link.textContent = `${textoAtual} ${sufixo}`;
            }
            link.dataset.pmBaScoring = '1';
        });
    }

    function aplicarPorcentagensBarras(root = document) {
        const barras = root.querySelectorAll('div[class*="rogressBar"]');
        barras.forEach(barra => {
            if (barra.dataset.pmBaPct === '1' || deveIgnorarElemento(barra)) return;
            if (barra.closest('#pm-ba-global-row')) {
                barra.dataset.pmBaPct = '1';
                return;
            }

            const title = (barra.getAttribute('title') || '').trim();
            const match = title.match(/(-?\d+(?:[.,]\d+)?)\s*%/);
            if (!match) return;

            const inner = Array.from(barra.children).find(ch => ch.tagName === 'DIV');
            if (!inner) return;
            if (inner.querySelector('.pm-ba-pct')) {
                barra.dataset.pmBaPct = '1';
                return;
            }

            const span = document.createElement('span');
            span.className = 'pm-ba-pct';
            span.style.cssText = 'text-align:center;font-weight:400;font-size:smaller;white-space:nowrap;';
            span.textContent = `\u00A0${match[1]}%`;
            inner.appendChild(span);

            barra.dataset.pmBaPct = '1';
        });
    }

    function aplicarPorcentagensBarrasNegativas(root = document) {
        const barras = root.querySelectorAll('.plusMinusBar');
        barras.forEach(barra => {
            if (barra.dataset.pmBaPct === '1' || deveIgnorarElemento(barra)) return;

            const title = (barra.getAttribute('title') || '').trim();
            const match = title.match(/(-?\d+(?:[.,]\d+)?)\s*%/);
            if (!match) return;

            const num = parseFloat(match[1].replace(',', '.'));
            if (Number.isNaN(num)) return;

            const divsFilhas = Array.from(barra.children).filter(ch => ch.tagName === 'DIV');
            const metade = num >= 0 ? divsFilhas[1] : divsFilhas[0];
            if (!metade) return;

            const alvo = metade.firstElementChild || metade;
            if (alvo.querySelector('.pm-ba-pct')) {
                barra.dataset.pmBaPct = '1';
                return;
            }

            const span = document.createElement('span');
            span.className = 'pm-ba-pct';
            span.style.cssText = 'text-align:center;font-weight:400;font-size:smaller;white-space:nowrap;';
            span.textContent = `\u00A0${match[1]}%`;
            alvo.appendChild(span);

            barra.dataset.pmBaPct = '1';
        });
    }

    // -------------------------------------------------------------------------
    // 2. Receitas (/World/Popmundo.aspx/Character/Recipes/...)
    // -------------------------------------------------------------------------
    function aplicarBotaoOcultarReceitas(root = document) {
        if (!urlCorresponde(/\/World\/Popmundo\.aspx\/Character\/Recipes(?:\/|$|[?#])/i)) return;

        const tabelas = root.querySelectorAll('table.data.sortable');
        tabelas.forEach(tabela => {
            if (tabela.dataset.pmBaFoldReady === '1' || deveIgnorarElemento(tabela)) return;

            const thAlvo = Array.from(tabela.querySelectorAll('th.header')).find(
                th => !th.classList.contains('width60')
            );
            if (!thAlvo) return;

            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'pm-ba-fold-btn';
            btn.textContent = 'Ocultar';
            btn.title = 'Ocultar ou mostrar itens desta tabela';
            btn.style.cssText = [
                'margin-left:8px',
                'padding:2px 8px',
                'background:#232732',
                'color:#e5e7eb',
                'border:1px solid #3c4459',
                'border-radius:6px',
                'font-family:"Segoe UI",system-ui,-apple-system,Arial,sans-serif',
                'font-size:11px',
                'font-weight:700',
                'line-height:1.3',
                'cursor:pointer',
                'vertical-align:middle'
            ].join(';');

            btn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                if (typeof e.stopImmediatePropagation === 'function') {
                    e.stopImmediatePropagation();
                }

                const estavaOculto = tabela.dataset.pmBaFolded === '1';
                Array.from(tabela.tBodies).forEach(tbody => {
                    tbody.style.display = estavaOculto ? '' : 'none';
                });
                const agoraOculto = !estavaOculto;
                tabela.dataset.pmBaFolded = agoraOculto ? '1' : '0';
                btn.textContent = agoraOculto ? 'Mostrar' : 'Ocultar';
                btn.style.background = agoraOculto ? '#2563eb' : '#232732';
                btn.style.borderColor = agoraOculto ? '#3b82f6' : '#3c4459';
                btn.style.color = agoraOculto ? '#ffffff' : '#e5e7eb';
            });

            thAlvo.appendChild(btn);
            tabela.dataset.pmBaFoldReady = '1';
        });
    }

    // -------------------------------------------------------------------------
    // 3. Popularidade e Convite de Artista
    // -------------------------------------------------------------------------
    function obterPrecoIngressoPorNivel(nivel) {
        if (nivel >= 17) return '70+$';
        return TABELA_PRECOS_INGRESSO[nivel] || null;
    }

    function aplicarMediaFamaGlobal() {
        if (!urlCorresponde(/\/World\/Popmundo\.aspx\/Artist\/Popularity(?:\/|$|[?#])/i)) return;

        const tableFame = document.getElementById('tablefame');
        if (!tableFame || deveIgnorarElemento(tableFame)) return;
        if (document.getElementById('pm-ba-global-row')) return;

        let somaFama = 0;
        let qtdFama = 0;
        tableFame.querySelectorAll("a[href*='/Help/Scoring/']").forEach(link => {
            const title = (link.getAttribute('title') || '').trim();
            const match = title.match(/^(\d+)\s*\/\s*\d+/);
            if (!match) return;
            somaFama += parseInt(match[1], 10);
            qtdFama += 1;
        });

        let somaMC = 0;
        let qtdMC = 0;
        tableFame.querySelectorAll("div[class$='ProgressBar']").forEach(barra => {
            const title = (barra.getAttribute('title') || '').trim();
            const match = title.match(/(-?\d+(?:[.,]\d+)?)\s*%/);
            if (!match) return;
            const num = parseFloat(match[1].replace(',', '.'));
            if (Number.isNaN(num)) return;
            somaMC += num;
            qtdMC += 1;
        });

        if (qtdFama === 0) return;

        const mediaFama = (somaFama / qtdFama).toFixed(2);
        const divisorMC = qtdMC > 0 ? qtdMC : qtdFama;
        const mediaMC = Math.max(0, Math.min(100, Math.round(somaMC / divisorMC)));

        const rowGlobal = document.createElement('tr');
        rowGlobal.id = 'pm-ba-global-row';
        rowGlobal.className = 'even';

        const tdTitulo = document.createElement('td');
        const bTitulo = document.createElement('b');
        bTitulo.textContent = 'Global';
        tdTitulo.appendChild(bTitulo);

        const tdFama = document.createElement('td');
        tdFama.textContent = mediaFama;

        const tdMC = document.createElement('td');
        const wrapBar = document.createElement('div');
        wrapBar.className = 'greenProgressBar';
        wrapBar.setAttribute('title', `${mediaMC}%`);
        wrapBar.dataset.pmBaPct = '1';

        const innerBar = document.createElement('div');
        innerBar.className = 'low';
        innerBar.style.width = `${mediaMC}%`;

        const spanPct = document.createElement('span');
        spanPct.className = 'pm-ba-pct';
        spanPct.style.cssText = 'text-align:center;font-weight:400;font-size:smaller;white-space:nowrap;';
        spanPct.textContent = `\u00A0${mediaMC}%`;

        innerBar.appendChild(spanPct);
        wrapBar.appendChild(innerBar);
        tdMC.appendChild(wrapBar);

        rowGlobal.appendChild(tdTitulo);
        rowGlobal.appendChild(tdFama);
        rowGlobal.appendChild(tdMC);

        const theadTr = tableFame.querySelector('thead tr');
        const tbody = tableFame.tBodies && tableFame.tBodies[0];
        if (tbody && theadTr) {
            tbody.insertBefore(rowGlobal, tbody.firstElementChild);
        } else {
            const primeiraTr = tableFame.querySelector('tr');
            if (primeiraTr) {
                primeiraTr.insertAdjacentElement('afterend', rowGlobal);
            }
        }
    }

    function aplicarPrecosIngresso(root = document) {
        if (
            !urlCorresponde(/\/World\/Popmundo\.aspx\/Artist\/Popularity(?:\/|$|[?#])/i) &&
            !urlCorresponde(/\/World\/Popmundo\.aspx\/Artist\/InviteArtist(?:\/|$|[?#])/i)
        ) {
            return;
        }

        const links = root.querySelectorAll("a[href*='/Help/Scoring/']");
        links.forEach(link => {
            if (link.dataset.pmBaTicket === '1' || deveIgnorarElemento(link)) return;
            if (link.closest('#pm-ba-global-row')) return;

            const title = (link.getAttribute('title') || '').trim();
            const match = title.match(/^(\d+)\s*\/\s*26\b/) || title.match(/^(\d+)\s*\/\s*\d+/);
            if (!match) return;

            const nivel = parseInt(match[1], 10);
            if (Number.isNaN(nivel)) return;

            const preco = obterPrecoIngressoPorNivel(nivel);
            if (!preco) return;

            const span = document.createElement('span');
            span.className = 'pm-ba-ticket';
            span.style.cssText = 'color:#485663;font-weight:400;white-space:nowrap;';
            span.textContent = `\u00A0${preco}`;

            link.insertAdjacentElement('afterend', span);
            link.dataset.pmBaTicket = '1';
        });
    }

    // -------------------------------------------------------------------------
    // 4. Itens/Equipamentos no Local (/World/Popmundo.aspx/Locale/ItemsEquipment/...)
    // -------------------------------------------------------------------------
    function aplicarFiltroItensLocalDOM(checkedList, termoBruto, atualizarHash = true) {
        if (!checkedList) return;
        const tbody = checkedList.querySelector('tbody');
        if (!tbody) return;

        const termo = String(termoBruto || '').trim();
        const ehIdNumerico = /^\d+$/.test(termo);
        const termoNormalizado = normalizarTexto(termo);
        const regexIdHref = ehIdNumerico ? new RegExp(`(?:^|[=/])${termo}(?:$|[?#])`, 'i') : null;

        const linhas = Array.from(tbody.children).filter(el => el.tagName === 'TR');
        let grupoAtual = null;
        let visiveisNoGrupo = 0;
        let totalItens = 0;
        let itensVisiveis = 0;

        const fecharGrupoAnterior = () => {
            if (!grupoAtual) return;
            grupoAtual.style.display = termo && visiveisNoGrupo === 0 ? 'none' : '';
        };

        linhas.forEach(tr => {
            if (tr.classList.contains('group')) {
                fecharGrupoAnterior();
                grupoAtual = tr;
                visiveisNoGrupo = 0;
                return;
            }

            const ehLinhaItem = tr.classList.contains('hoverable') || Boolean(tr.querySelector('a[id$="_lnkItemOwner"], input[type="checkbox"]'));
            if (!ehLinhaItem) return;
            totalItens += 1;

            let mostrar = true;
            if (termo) {
                if (ehIdNumerico) {
                    const owners = Array.from(tr.querySelectorAll('a[id$="_lnkItemOwner"]'));
                    mostrar = owners.some(a => regexIdHref.test((a.getAttribute('href') || '').trim()));
                } else {
                    const textoLinha = normalizarTexto(tr.textContent);
                    mostrar = textoLinha.includes(termoNormalizado);
                }
            }

            tr.style.display = mostrar ? '' : 'none';
            if (mostrar) {
                visiveisNoGrupo += 1;
                itensVisiveis += 1;
            }
        });

        fecharGrupoAnterior();

        const contador = document.getElementById('pm-ba-filter-count');
        if (contador) {
            contador.textContent = termo ? `(${itensVisiveis} de ${totalItens})` : '';
        }

        if (atualizarHash && window.history && typeof window.history.replaceState === 'function') {
            const baseUrl = `${window.location.pathname}${window.location.search}`;
            const novoDestino = ehIdNumerico ? `${baseUrl}#${termo}` : baseUrl;
            try {
                window.history.replaceState(null, '', novoDestino);
            } catch (_) {
                // Ignora caso o browser restrinja replaceState
            }
        }
    }

    function calcularTotalColunasTabela(tabela) {
        let maxCols = 1;
        const linhas = Array.from(tabela.rows || []).slice(0, 15);
        linhas.forEach(tr => {
            let soma = 0;
            Array.from(tr.cells || []).forEach(cell => {
                soma += Math.max(1, Number(cell.colSpan) || 1);
            });
            if (soma > maxCols) maxCols = soma;
        });
        return maxCols;
    }

    function montarFiltroItensLocal() {
        if (!urlCorresponde(/\/World\/Popmundo\.aspx\/Locale\/ItemsEquipment(?:\/|$|[?#])/i)) return;

        const checkedList = document.getElementById('checkedlist');
        if (!checkedList || deveIgnorarElemento(checkedList)) return;

        const jaExisteInput = document.getElementById('pm-ba-filter-input');
        if (jaExisteInput) {
            if (jaExisteInput.value.trim()) {
                aplicarFiltroItensLocalDOM(checkedList, jaExisteInput.value, false);
            }
            return;
        }

        let thead = checkedList.querySelector('thead');
        if (!thead) {
            thead = document.createElement('thead');
            checkedList.insertBefore(thead, checkedList.firstChild);
        }

        const totalColunas = calcularTotalColunasTabela(checkedList);
        const hashInicial = (window.location.hash || '').replace(/^#/, '').trim();
        const valorInicial = /^\d+$/.test(hashInicial) ? hashInicial : '';

        const trControles = document.createElement('tr');
        trControles.id = 'pm-ba-items-filter-row';

        const tdBarra = document.createElement('td');
        tdBarra.colSpan = totalColunas;
        tdBarra.style.cssText = 'padding:6px 4px;background:transparent;border:none;';

        const barraWrap = document.createElement('div');
        barraWrap.className = 'pm-ba-filter-bar pm-ba-ignore';
        barraWrap.style.cssText = [
            'display:flex',
            'align-items:center',
            'gap:6px',
            'flex-wrap:nowrap',
            'width:100%',
            'box-sizing:border-box',
            'padding:6px 10px',
            'background:#181b22',
            'color:#ffffff',
            'border:1px solid #3c4459',
            'border-radius:8px',
            'font-family:"Segoe UI",system-ui,-apple-system,Arial,sans-serif',
            'font-size:11px'
        ].join(';');

        const lblFiltro = document.createElement('span');
        lblFiltro.textContent = 'Filtrar Itens:';
        lblFiltro.style.cssText = 'font-size:11px;font-weight:700;color:#e5e7eb;white-space:nowrap;flex-shrink:0;';

        const input = document.createElement('input');
        input.type = 'text';
        input.id = 'pm-ba-filter-input';
        input.placeholder = 'ID do personagem ou nome/item...';
        input.value = valorInicial;
        input.style.cssText = [
            'flex:1 1 160px',
            'max-width:230px',
            'min-width:110px',
            'padding:4px 8px',
            'background:#232733',
            'color:#ffffff',
            'border:1px solid #444c61',
            'border-radius:6px',
            'font-family:"Segoe UI",system-ui,-apple-system,Arial,sans-serif',
            'font-size:11px',
            'outline:none',
            'box-sizing:border-box'
        ].join(';');

        const btnFiltrar = document.createElement('button');
        btnFiltrar.type = 'button';
        btnFiltrar.id = 'pm-ba-filter-btn';
        btnFiltrar.textContent = 'Filtrar';
        btnFiltrar.style.cssText = [
            'padding:4px 10px',
            'background:#2563eb',
            'color:#ffffff',
            'border:1px solid #3b82f6',
            'border-radius:6px',
            'font-family:"Segoe UI",system-ui,-apple-system,Arial,sans-serif',
            'font-size:11px',
            'font-weight:700',
            'cursor:pointer',
            'white-space:nowrap',
            'flex-shrink:0'
        ].join(';');

        const btnLimpar = document.createElement('button');
        btnLimpar.type = 'button';
        btnLimpar.id = 'pm-ba-filter-clear';
        btnLimpar.textContent = 'Limpar';
        btnLimpar.style.cssText = [
            'padding:4px 10px',
            'background:#282f40',
            'color:#e5e7eb',
            'border:1px solid #454f69',
            'border-radius:6px',
            'font-family:"Segoe UI",system-ui,-apple-system,Arial,sans-serif',
            'font-size:11px',
            'font-weight:700',
            'cursor:pointer',
            'white-space:nowrap',
            'flex-shrink:0'
        ].join(';');

        const spanContagem = document.createElement('span');
        spanContagem.id = 'pm-ba-filter-count';
        spanContagem.style.cssText = 'font-size:11px;font-weight:600;color:#9ca3af;white-space:nowrap;flex-shrink:0;margin-left:2px;';

        barraWrap.appendChild(lblFiltro);
        barraWrap.appendChild(input);
        barraWrap.appendChild(btnFiltrar);
        barraWrap.appendChild(btnLimpar);
        barraWrap.appendChild(spanContagem);
        tdBarra.appendChild(barraWrap);
        trControles.appendChild(tdBarra);

        thead.appendChild(trControles);

        input.addEventListener('input', () => {
            aplicarFiltroItensLocalDOM(checkedList, input.value, true);
        });

        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                e.stopPropagation();
                aplicarFiltroItensLocalDOM(checkedList, input.value, true);
            }
        });

        btnFiltrar.addEventListener('click', (e) => {
            e.preventDefault();
            aplicarFiltroItensLocalDOM(checkedList, input.value, true);
        });

        btnLimpar.addEventListener('click', (e) => {
            e.preventDefault();
            input.value = '';
            aplicarFiltroItensLocalDOM(checkedList, '', true);
            input.focus();
        });

        if (valorInicial) {
            aplicarFiltroItensLocalDOM(checkedList, valorInicial, false);
        }
    }

    // -------------------------------------------------------------------------
    // Orquestração silenciosa + suporte a atualizações dinâmicas (UpdatePanel)
    // -------------------------------------------------------------------------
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
            const teveAdicaoRelevante = mutations.some(mutation =>
                Array.from(mutation.addedNodes).some(node => {
                    if (node.nodeType !== 1) return false;
                    if (deveIgnorarElemento(node)) return false;
                    if (
                        node.id === 'pm-ba-global-row' ||
                        node.id === 'pm-ba-items-filter-header' ||
                        node.id === 'pm-ba-items-filter-row' ||
                        node.classList.contains('pm-ba-pct') ||
                        node.classList.contains('pm-ba-ticket') ||
                        node.classList.contains('pm-ba-fold-btn')
                    ) {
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
