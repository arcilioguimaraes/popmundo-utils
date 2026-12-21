import { tUtils, fmtUtils } from '../core/i18n.js';

// =========================================================================
// MÓDULO ISOLADO 10: Organizador de Repertório (oculto na caixa de seleção;
// disponível automaticamente na página /Artist/Repertoire/{bandId} através
// do botão "Organizador de Repertório" ao lado de "Repertório do artista")
// =========================================================================
export const ModuloOrganizadorRepertorio = (() => {
    const STORAGE_PREFIX = 'pm_repertorio_';
    const STORAGE_KEY_GRUPOS = 'grupos';
    const STORAGE_KEY_COR_PROPRIA = 'propriaColor';
    const STORAGE_KEY_COR_NAO_PROPRIA = 'naoPropriaColor';
    const STORAGE_KEY_COR_SETLIST = 'setlistColor';
    const GRUPOS_PADRAO_INICIAIS = ['BH', 'RA', 'PR', 'MB', 'MM', 'MR'];
    function obterLegendasGruposPadrao() {
        return [
            ['BH', tUtils('Big hit', 'Big hit')],
            ['RA', tUtils('Repertório atual', 'Current repertoire')],
            ['PR', tUtils('Próximo repertório', 'Next repertoire')],
            ['MB', tUtils('Músicas boas', 'Good songs')],
            ['MM', tUtils('Músicas medianas', 'Average songs')],
            ['MR', tUtils('Músicas ruins', 'Bad songs')],
            ['N', tUtils('Nenhum', 'None')]
        ];
    }
    const COOLDOWN_BASE_MS = 1350;
    const COOLDOWN_JITTER_MS = 250;
    const STYLE_ID = 'pm-br-repertoire-styles';
    const PANEL_ID = 'pm-br-repertoire-panel';

    function estaNaPaginaRepertorio() {
        const path = window.location.pathname || '';
        return /^\/World\/Popmundo\.aspx\/Artist\/Repertoire\/\d+(?:\/)?$/i.test(path);
    }

    function obterBandId() {
        const path = window.location.pathname || '';
        const matchPath = path.match(/\/Artist\/Repertoire\/(\d+)(?:\/|$)/i);
        if (matchPath) return matchPath[1];

        const semQuery = window.location.href.split('?')[0].split('#')[0].replace(/\/+$/, '');
        const ultimo = semQuery.split('/').pop() || '';
        return /^\d+$/.test(ultimo) ? ultimo : '';
    }

    function gmGet(chave, padrao = null) {
        const chavePref = `${STORAGE_PREFIX}${chave}`;
        try {
            if (typeof GM_getValue === 'function') {
                const val = GM_getValue(chavePref, undefined);
                if (val !== undefined) return val;
                const legado = GM_getValue(chave, undefined);
                if (legado !== undefined) {
                    GM_setValue(chavePref, legado);
                    return legado;
                }
                return padrao;
            }
        } catch (_) { /* fallback localStorage */ }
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
            if (typeof GM_setValue === 'function') {
                GM_setValue(chavePref, valor);
                return;
            }
        } catch (_) { /* fallback localStorage */ }
        try {
            localStorage.setItem(chavePref, JSON.stringify(valor));
        } catch (_) { /* ignore */ }
    }

    function gmDelete(chave) {
        const chavePref = `${STORAGE_PREFIX}${chave}`;
        try {
            if (typeof GM_deleteValue === 'function') {
                GM_deleteValue(chavePref);
                return;
            }
            if (typeof GM_setValue === 'function') {
                GM_setValue(chavePref, null);
                return;
            }
        } catch (_) { /* fallback localStorage */ }
        try {
            localStorage.removeItem(chavePref);
        } catch (_) { /* ignore */ }
    }

    function limparTexto(str) {
        return String(str || '').replace(/\s+/g, ' ').trim();
    }

    function aguardar(ms) {
        return new Promise(resolve => window.setTimeout(resolve, ms));
    }

    function lerGruposGlobais() {
        const salvo = gmGet(STORAGE_KEY_GRUPOS, []);
        if (!Array.isArray(salvo)) return [];
        return Array.from(new Set(salvo.filter(g => typeof g === 'string' && g.trim())));
    }

    function salvarGruposGlobais(lista) {
        const limpa = Array.from(new Set((lista || []).filter(g => typeof g === 'string' && g.trim())));
        gmSet(STORAGE_KEY_GRUPOS, limpa);
        return limpa;
    }

    function obterGruposDaBanda(listaGrupos, bandId) {
        const prefixo = `${bandId}_`;
        return listaGrupos.filter(g => g.startsWith(prefixo));
    }

    function nomeExibicaoGrupo(grupoCompleto, bandId) {
        const prefixo = `${bandId}_`;
        return grupoCompleto.startsWith(prefixo) ? grupoCompleto.slice(prefixo.length) : grupoCompleto;
    }

    function obterSongIdDeLink(linkEl) {
        if (!linkEl) return '';
        const href = linkEl.getAttribute('href') || '';
        const match = href.match(/\/(?:Artist|Character)\/Song\/(\d+)(?:[/?#]|$)/i) || href.match(/\/(\d+)(?:[?#]|$)/);
        return match ? match[1] : '';
    }

    function extrairNomeOriginalMusica(linkEl) {
        if (!linkEl) return '';
        if (linkEl.dataset.pmBrBaseName) return linkEl.dataset.pmBrBaseName;
        const texto = limparTexto(linkEl.textContent);
        const semNotas = texto.replace(/\s*\(\d+\s*\/\s*\d+\)\s*$/, '').trim();
        linkEl.dataset.pmBrBaseName = semNotas || texto;
        return linkEl.dataset.pmBrBaseName;
    }

    function lerCacheMusica(bandId, songId) {
        if (!bandId || !songId) return null;
        const novo = gmGet(`${bandId}_songdata_${songId}`, null);
        if (novo && typeof novo === 'object' && novo.notaMelodia !== undefined && novo.notaLetra !== undefined) {
            return novo;
        }
        const legado = gmGet(`${bandId}_${songId}`, null);
        if (legado && typeof legado === 'object' && legado.notaMelodia !== undefined && legado.notaLetra !== undefined) {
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
        const style = document.createElement('style');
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

    function abrirModalCustom({ titulo, construirConteudo, textoConfirmar = 'Confirmar', onConfirmar }) {
        const overlay = document.createElement('div');
        overlay.className = 'pm-br-modal-overlay';

        const dialog = document.createElement('div');
        dialog.className = 'pm-br-modal-dialog';

        const header = document.createElement('div');
        header.className = 'pm-br-modal-header';
        header.textContent = titulo;

        const body = document.createElement('div');
        body.className = 'pm-br-modal-body';

        const erroEl = document.createElement('div');
        erroEl.style.cssText = 'color:#b91c1c;font-size:11px;margin-top:6px;display:none;font-weight:600;';

        const fechar = () => overlay.remove();
        const mostrarErro = (msg) => {
            erroEl.textContent = msg;
            erroEl.style.display = msg ? 'block' : 'none';
        };

        const refs = construirConteudo(body, fechar, mostrarErro) || {};
        body.appendChild(erroEl);

        const footer = document.createElement('div');
        footer.className = 'pm-br-modal-footer';

        const btnCancelar = document.createElement('input');
        btnCancelar.type = 'button';
        btnCancelar.className = 'cnf';
        btnCancelar.value = tUtils('Cancelar', 'Cancel');
        btnCancelar.addEventListener('click', fechar);

        const btnConfirmar = document.createElement('input');
        btnConfirmar.type = 'submit';
        btnConfirmar.className = 'cnf';
        btnConfirmar.value = textoConfirmar;
        btnConfirmar.addEventListener('click', (e) => {
            e.preventDefault();
            onConfirmar(refs, fechar, mostrarErro);
        });

        footer.appendChild(btnCancelar);
        footer.appendChild(btnConfirmar);
        body.appendChild(footer);

        dialog.appendChild(header);
        dialog.appendChild(body);
        overlay.appendChild(dialog);

        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) fechar();
        });

        document.body.appendChild(overlay);
        return { overlay, dialog, fechar, refs };
    }

    function encontrarTituloRepertorio(table) {
        const escopo = document.getElementById('ppm-content') || document.body;
        const headers = Array.from(escopo.querySelectorAll('h1, h2')).filter(h => !h.closest(`#${PANEL_ID}, #tablesongs`));
        const porTexto = headers.find(h => /repert[oó]rio\s+do\s+artista|artist\s+repertoire|repertoire/i.test(limparTexto(h.textContent)));
        if (porTexto) return porTexto;
        const primeiroH1 = escopo.querySelector('h1');
        if (primeiroH1) return primeiroH1;
        return table ? table.previousElementSibling : null;
    }

    function montarOrganizador(bandId, table, tbody, thead) {
        let grupos = lerGruposGlobais();
        const jaInicializouPadrao = Boolean(gmGet(`${bandId}_default_groups_seeded_v3`, false));
        if (!jaInicializouPadrao) {
            const novosPadrao = GRUPOS_PADRAO_INICIAIS
                .map(nome => `${bandId}_${nome}`)
                .filter(chave => !grupos.includes(chave));
            if (novosPadrao.length > 0) {
                grupos = salvarGruposGlobais([...grupos, ...novosPadrao]);
            }
            gmSet(`${bandId}_default_groups_seeded_v3`, true);
        }

        let accordionMap = {};
        let processandoFetch = false;
        let pausadoFetch = false;

        const linhasOriginaisMusicas = Array.from(tbody.children).filter(tr => {
            if (tr.tagName !== 'TR' || tr.classList.contains('pm-br-accordion-row')) return false;
            return Boolean(tr.querySelector('a[id*="lnkArtistSong"], a[href*="/Song/"]'));
        });

        const panel = document.createElement('div');
        panel.id = PANEL_ID;
        panel.className = 'box';

        const h2 = document.createElement('h2');
        h2.textContent = tUtils('Organizador de Repertório', 'Repertoire Organizer');
        panel.appendChild(h2);

        const panelBody = document.createElement('div');
        panelBody.className = 'pm-br-body';

        const introBalloon = document.createElement('div');
        introBalloon.className = 'pm-br-intro-balloon';
        introBalloon.textContent = tUtils(
            'No primeiro uso o organizador irá identificar as músicas e catalogar, ficando salvo. Ao incluir novas músicas no repertório, ele identificará e catalogará elas também.',
            'On first use, the organizer will identify and catalog the songs, saving them. When new songs are added to the repertoire, it will identify and catalog them as well.'
        );
        panelBody.appendChild(introBalloon);

        // Linha 1: Cores
        const rowCores = document.createElement('div');
        rowCores.className = 'pm-br-row';

        const lblPropria = document.createElement('label');
        lblPropria.className = 'pm-br-color-label';
        const txtPropria = document.createTextNode(tUtils('Música própria:', 'Own song:'));
        lblPropria.appendChild(txtPropria);
        const inputCorPropria = document.createElement('input');
        inputCorPropria.type = 'color';
        inputCorPropria.value = gmGet(STORAGE_KEY_COR_PROPRIA, '#000000');
        lblPropria.appendChild(inputCorPropria);

        const lblNaoPropria = document.createElement('label');
        lblNaoPropria.className = 'pm-br-color-label';
        const txtNaoPropria = document.createTextNode(tUtils('Comprada / Cover:', 'Bought / Cover:'));
        lblNaoPropria.appendChild(txtNaoPropria);
        const inputCorNaoPropria = document.createElement('input');
        inputCorNaoPropria.type = 'color';
        inputCorNaoPropria.value = gmGet(STORAGE_KEY_COR_NAO_PROPRIA, '#008000');
        lblNaoPropria.appendChild(inputCorNaoPropria);

        const lblSetlist = document.createElement('label');
        lblSetlist.className = 'pm-br-color-label';
        lblSetlist.title = tUtils('Cor das músicas que estão no setlist atual', 'Color of songs currently in the setlist');
        const txtSetlist = document.createTextNode(tUtils('Música no setlist:', 'Song in setlist:'));
        lblSetlist.appendChild(txtSetlist);
        const inputCorSetlist = document.createElement('input');
        inputCorSetlist.type = 'color';
        inputCorSetlist.value = gmGet(STORAGE_KEY_COR_SETLIST, '#1f5f99');
        lblSetlist.appendChild(inputCorSetlist);

        const btnSalvarCores = document.createElement('input');
        btnSalvarCores.type = 'button';
        btnSalvarCores.className = 'cnf';
        btnSalvarCores.value = tUtils('Salvar Cores', 'Save Colors');

        rowCores.appendChild(lblPropria);
        rowCores.appendChild(lblNaoPropria);
        rowCores.appendChild(lblSetlist);
        rowCores.appendChild(btnSalvarCores);
        panelBody.appendChild(rowCores);

        // Linha 2: Grupos e Backup
        const rowAcoes = document.createElement('div');
        rowAcoes.className = 'pm-br-actions';

        const btnCriarGrupo = document.createElement('input');
        btnCriarGrupo.type = 'button';
        btnCriarGrupo.className = 'cnf';
        btnCriarGrupo.value = tUtils('Criar novo grupo', 'Create new group');

        const btnRenomearGrupo = document.createElement('input');
        btnRenomearGrupo.type = 'button';
        btnRenomearGrupo.className = 'cnf';
        btnRenomearGrupo.value = tUtils('Renomear Grupo', 'Rename Group');

        const btnDeletarGrupo = document.createElement('input');
        btnDeletarGrupo.type = 'button';
        btnDeletarGrupo.className = 'cnf';
        btnDeletarGrupo.value = tUtils('Deletar Grupos', 'Delete Groups');

        const btnCriarBackup = document.createElement('input');
        btnCriarBackup.type = 'button';
        btnCriarBackup.className = 'cnf';
        btnCriarBackup.value = tUtils('Criar Backup', 'Create Backup');

        const btnRestaurarBackup = document.createElement('input');
        btnRestaurarBackup.type = 'button';
        btnRestaurarBackup.className = 'cnf';
        btnRestaurarBackup.value = tUtils('Restaurar Backup', 'Restore Backup');

        const btnReescanearNotas = document.createElement('input');
        btnReescanearNotas.type = 'button';
        btnReescanearNotas.className = 'cnf';
        btnReescanearNotas.value = tUtils('Atualizar notas', 'Update ratings');
        btnReescanearNotas.title = tUtils('Reconsulta via fetch todas as músicas para atualizar notas (Melodia/Letra)', 'Re-fetches all songs to update ratings (Melody/Lyrics)');

        const btnPausarFetch = document.createElement('input');
        btnPausarFetch.type = 'button';
        btnPausarFetch.className = 'cnf';
        btnPausarFetch.value = tUtils('Pausar busca', 'Pause fetch');
        btnPausarFetch.style.display = 'none';

        rowAcoes.appendChild(btnCriarGrupo);
        rowAcoes.appendChild(btnRenomearGrupo);
        rowAcoes.appendChild(btnDeletarGrupo);
        rowAcoes.appendChild(btnCriarBackup);
        rowAcoes.appendChild(btnRestaurarBackup);
        rowAcoes.appendChild(btnReescanearNotas);
        rowAcoes.appendChild(btnPausarFetch);
        panelBody.appendChild(rowAcoes);

        // Barra de status discreta
        const statusBar = document.createElement('div');
        statusBar.className = 'pm-br-status-bar';
        const statusText = document.createElement('span');
        statusText.className = 'pm-br-status-text';
        statusText.textContent = tUtils('Pronto.', 'Ready.');
        statusBar.appendChild(statusText);
        panelBody.appendChild(statusBar);

        const infoBalloon = document.createElement('div');
        infoBalloon.className = 'pm-br-info-balloon';
        const legendTitle = document.createElement('div');
        legendTitle.className = 'pm-br-legend-title';
        legendTitle.textContent = tUtils('Legendas', 'Legend');
        infoBalloon.appendChild(legendTitle);

        const legendGrid = document.createElement('div');
        legendGrid.className = 'pm-br-legend-grid';
        function preencherLegendas() {
            legendGrid.textContent = '';
            obterLegendasGruposPadrao().forEach(([sigla, desc]) => {
                const itemLeg = document.createElement('div');
                itemLeg.className = 'pm-br-legend-item';
                const bSigla = document.createElement('strong');
                bSigla.textContent = sigla;
                itemLeg.appendChild(bSigla);
                itemLeg.appendChild(document.createTextNode(` - ${desc}`));
                legendGrid.appendChild(itemLeg);
            });
        }
        preencherLegendas();
        infoBalloon.appendChild(legendGrid);
        panelBody.appendChild(infoBalloon);

        panel.appendChild(panelBody);
        table.parentNode.insertBefore(panel, table);

        function definirStatus(texto, tipo = '') {
            statusText.textContent = texto;
            statusText.className = `pm-br-status-text${tipo ? ` pm-br-${tipo}` : ''}`;
        }

        const infoColIdx = (() => {
            if (thead) {
                const ths = Array.from(thead.querySelectorAll('tr th'));
                const idx = ths.findIndex(th => /^info\b/i.test(limparTexto(th.textContent)));
                if (idx !== -1) return idx;
            }
            return 3;
        })();

        const srcIconePadraoInfo = (() => {
            const contagem = new Map();
            linhasOriginaisMusicas.forEach(tr => {
                const tdInfo = tr.children[infoColIdx];
                if (!tdInfo) return;
                const imgPrimaria = Array.from(tdInfo.querySelectorAll('img')).find(img => {
                    const meta = `${img.getAttribute('src') || ''} ${img.getAttribute('alt') || ''} ${img.getAttribute('title') || ''}`;
                    return !/cash|money|dollar|coin|price|buy|sale|bag|dinheiro|pre[çc]o/i.test(meta);
                });
                if (!imgPrimaria) return;
                const src = imgPrimaria.getAttribute('src') || '';
                if (src) contagem.set(src, (contagem.get(src) || 0) + 1);
            });
            let maisComum = '';
            let maiorQtd = 0;
            contagem.forEach((qtd, src) => {
                if (qtd > maiorQtd) {
                    maiorQtd = qtd;
                    maisComum = src;
                }
            });
            return contagem.size >= 2 ? maisComum : '';
        })();

        function estaNoSetlistLinha(tr) {
            if (!tr) return false;
            const todasImgs = Array.from(tr.querySelectorAll('img'));
            const achouPorMeta = todasImgs.some(img => {
                const parentA = img.closest('a');
                const meta = `${img.getAttribute('src') || ''} ${img.getAttribute('alt') || ''} ${img.getAttribute('title') || ''} ${parentA ? (parentA.getAttribute('title') || '') : ''}`;
                return /setlist|repert[oó]rio|repertoire|playlist|scroll|paper|sheet|page|document|pergaminho|papel|on\s*setlist|in\s*setlist|est[áa]\s+no\s+(?:setlist|repert[oó]rio)/i.test(meta);
            });
            if (achouPorMeta) return true;

            const tdInfo = tr.children[infoColIdx];
            if (tdInfo && srcIconePadraoInfo) {
                const imgPrimaria = Array.from(tdInfo.querySelectorAll('img')).find(img => {
                    const meta = `${img.getAttribute('src') || ''} ${img.getAttribute('alt') || ''} ${img.getAttribute('title') || ''}`;
                    return !/cash|money|dollar|coin|price|buy|sale|bag|dinheiro|pre[çc]o/i.test(meta);
                });
                if (imgPrimaria && (imgPrimaria.getAttribute('src') || '') !== srcIconePadraoInfo) {
                    return true;
                }
            }
            return false;
        }

        function obterLinksMusicasTabela() {
            const lista = [];
            linhasOriginaisMusicas.forEach(tr => {
                const links = Array.from(tr.querySelectorAll('a[id*="lnkArtistSong"], a[href*="/Song/"]')).filter(a => !a.querySelector('img'));
                if (links.length === 0) return;
                const linkPrincipal = links.find(a => (a.id || '').includes('lnkArtistSong')) || links[0];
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
            const corSetlist = gmGet(STORAGE_KEY_COR_SETLIST, '#1f5f99');
            const corPropria = gmGet(STORAGE_KEY_COR_PROPRIA, '#000000');
            const corNaoPropria = gmGet(STORAGE_KEY_COR_NAO_PROPRIA, '#008000');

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
                const emSetlist = typeof noSetlist === 'boolean' ? noSetlist : estaNoSetlistLinha(tr);
                const cache = lerCacheMusica(bandId, songId);
                if (cache) {
                    aplicarExibicaoMusica(cache, link, emSetlist);
                } else {
                    aplicarCorMusica(link, null, emSetlist);
                }
            });
        }

        reaplicarCoresNaTela();

        inputCorPropria.addEventListener('input', () => {
            gmSet(STORAGE_KEY_COR_PROPRIA, inputCorPropria.value);
            reaplicarCoresNaTela();
        });
        inputCorNaoPropria.addEventListener('input', () => {
            gmSet(STORAGE_KEY_COR_NAO_PROPRIA, inputCorNaoPropria.value);
            reaplicarCoresNaTela();
        });
        inputCorSetlist.addEventListener('input', () => {
            gmSet(STORAGE_KEY_COR_SETLIST, inputCorSetlist.value);
            reaplicarCoresNaTela();
        });
        btnSalvarCores.addEventListener('click', () => {
            gmSet(STORAGE_KEY_COR_PROPRIA, inputCorPropria.value);
            gmSet(STORAGE_KEY_COR_NAO_PROPRIA, inputCorNaoPropria.value);
            gmSet(STORAGE_KEY_COR_SETLIST, inputCorSetlist.value);
            reaplicarCoresNaTela();
            definirStatus('Cores salvas e aplicadas com sucesso.', 'ok');
        });

        if (thead) {
            const headerRow = thead.querySelector('tr');
            if (headerRow && !headerRow.querySelector('.pm-br-col-grupo')) {
                const th = document.createElement('th');
                th.className = 'pm-br-col-grupo';
                th.textContent = tUtils('Grupo', 'Group');
                headerRow.appendChild(th);
            }
        }

        const totalColunasTabela = Math.max(
            1,
            thead ? thead.querySelectorAll('tr th').length : 0,
            linhasOriginaisMusicas[0] ? linhasOriginaisMusicas[0].children.length + 1 : 1
        );

        function atualizarContadorAccordion(grupo) {
            const infoAcc = accordionMap[grupo];
            if (!infoAcc) return;
            const qtd = infoAcc.tbodyEl.querySelectorAll('tr').length;
            infoAcc.titleSpan.textContent = fmtUtils('Grupo: {nome} ({qtd})', 'Group: {nome} ({qtd})', { nome: nomeExibicaoGrupo(grupo, bandId), qtd });
            infoAcc.emptyEl.style.display = qtd === 0 ? 'block' : 'none';
            infoAcc.tableEl.style.display = qtd === 0 ? 'none' : 'table';
        }

        function criarAccordionParaGrupo(grupo) {
            const accordionRow = document.createElement('tr');
            accordionRow.className = 'pm-br-accordion-row';
            accordionRow.dataset.pmBrGrupo = grupo;

            const accordionCell = document.createElement('td');
            accordionCell.setAttribute('colspan', String(totalColunasTabela));

            const accordionHeader = document.createElement('div');
            accordionHeader.className = 'pm-br-accordion-header';

            const titleSpan = document.createElement('span');
            titleSpan.textContent = fmtUtils('Grupo: {nome} (0)', 'Group: {nome} (0)', { nome: nomeExibicaoGrupo(grupo, bandId) });

            const arrowSpan = document.createElement('span');
            arrowSpan.className = 'pm-br-accordion-arrow';
            arrowSpan.textContent = '▼';

            accordionHeader.appendChild(titleSpan);
            accordionHeader.appendChild(arrowSpan);

            const accordionContent = document.createElement('div');
            accordionContent.className = 'pm-br-accordion-content';

            const tableInterna = document.createElement('table');
            tableInterna.className = 'pm-br-accordion-table';
            const tbodyInterno = document.createElement('tbody');
            tableInterna.appendChild(tbodyInterno);

            const emptyEl = document.createElement('div');
            emptyEl.className = 'pm-br-accordion-empty';
            emptyEl.textContent = tUtils('Nenhuma música neste grupo.', 'No songs in this group.');

            accordionContent.appendChild(tableInterna);
            accordionContent.appendChild(emptyEl);

            accordionHeader.addEventListener('click', () => {
                const abriu = !accordionContent.classList.contains('open');
                accordionContent.classList.toggle('open', abriu);
                arrowSpan.textContent = abriu ? '▲' : '▼';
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
            const valorAtual = gmGet(`${bandId}_song_${songId}_group`, '');
            select.innerHTML = '';

            const optNenhum = document.createElement('option');
            optNenhum.value = '';
            optNenhum.textContent = 'N';
            optNenhum.title = tUtils('Nenhum', 'None');
            select.appendChild(optNenhum);

            const gruposBanda = obterGruposDaBanda(grupos, bandId);
            gruposBanda.forEach(grupo => {
                const opt = document.createElement('option');
                opt.value = grupo;
                opt.textContent = nomeExibicaoGrupo(grupo, bandId);
                select.appendChild(opt);
            });

            select.value = (valorAtual && accordionMap[valorAtual]) ? valorAtual : '';
        }

        function atualizarTodosSelectsEAccordions() {
            Object.values(accordionMap).forEach(infoAcc => {
                Array.from(infoAcc.tbodyEl.children).forEach(tr => tbody.appendChild(tr));
                infoAcc.rowEl.remove();
            });
            accordionMap = {};

            const gruposBanda = obterGruposDaBanda(grupos, bandId);
            const referenciaPrimeiro = tbody.querySelector('tr');

            gruposBanda.forEach(grupo => {
                const infoAcc = criarAccordionParaGrupo(grupo);
                if (referenciaPrimeiro) {
                    tbody.insertBefore(infoAcc.rowEl, referenciaPrimeiro);
                } else {
                    tbody.appendChild(infoAcc.rowEl);
                }
                accordionMap[grupo] = infoAcc;
            });

            linhasOriginaisMusicas.forEach(row => {
                const link = row.querySelector('a[id*="lnkArtistSong"], a[href*="/Song/"]');
                const songId = obterSongIdDeLink(link);
                if (!songId) return;

                let cellSelect = row.querySelector('td.pm-br-cell-grupo');
                let select = cellSelect ? cellSelect.querySelector('select.pm-br-group-select') : null;

                if (!cellSelect) {
                    cellSelect = document.createElement('td');
                    cellSelect.className = 'pm-br-cell-grupo';
                    select = document.createElement('select');
                    select.className = 'pm-br-group-select';
                    cellSelect.appendChild(select);
                    row.appendChild(cellSelect);

                    select.addEventListener('change', () => {
                        const grupoAntigo = gmGet(`${bandId}_song_${songId}_group`, '');
                        const selecionado = select.value;

                        gmSet(`${bandId}_song_${songId}_group_manual`, true);
                        gmDelete(`${bandId}_song_${songId}_group_auto`);

                        if (selecionado && accordionMap[selecionado]) {
                            gmSet(`${bandId}_song_${songId}_group`, selecionado);
                            accordionMap[selecionado].tbodyEl.appendChild(row);
                            accordionMap[selecionado].contentEl.classList.add('open');
                            const arrow = accordionMap[selecionado].rowEl.querySelector('.pm-br-accordion-arrow');
                            if (arrow) arrow.textContent = '▲';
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

                const grupoSalvo = gmGet(`${bandId}_song_${songId}_group`, '');
                if (grupoSalvo && accordionMap[grupoSalvo]) {
                    accordionMap[grupoSalvo].tbodyEl.appendChild(row);
                } else {
                    tbody.appendChild(row);
                }
            });

            Object.keys(accordionMap).forEach(atualizarContadorAccordion);
        }

        atualizarTodosSelectsEAccordions();

        // Modal Criar Grupo
        btnCriarGrupo.addEventListener('click', () => {
            abrirModalCustom({
                titulo: tUtils('Criar novo grupo', 'Create new group'),
                textoConfirmar: tUtils('Criar grupo', 'Create group'),
                construirConteudo(body) {
                    const lbl = document.createElement('div');
                    lbl.textContent = tUtils('Digite o nome do novo grupo para esta banda:', 'Enter the name of the new group for this band:');
                    const inp = document.createElement('input');
                    inp.type = 'text';
                    inp.placeholder = tUtils('Ex.: Acústicas, Show Principal, Covers...', 'E.g.: Acoustic, Main Show, Covers...');
                    body.appendChild(lbl);
                    body.appendChild(inp);
                    window.setTimeout(() => inp.focus(), 20);
                    return { inp };
                },
                onConfirmar({ inp }, fechar, mostrarErro) {
                    const nomeLimpo = limparTexto(inp.value);
                    if (!nomeLimpo) {
                        mostrarErro(tUtils('Informe um nome válido para o grupo.', 'Enter a valid group name.'));
                        return;
                    }
                    const chaveGrupo = `${bandId}_${nomeLimpo}`;
                    if (grupos.includes(chaveGrupo)) {
                        mostrarErro(fmtUtils('O grupo "{nome}" já existe nesta banda.', 'Group "{nome}" already exists in this band.', { nome: nomeLimpo }));
                        return;
                    }
                    grupos = salvarGruposGlobais([...grupos, chaveGrupo]);
                    atualizarTodosSelectsEAccordions();
                    fechar();
                    definirStatus(fmtUtils('Grupo "{nome}" criado com sucesso.', 'Group "{nome}" created successfully.', { nome: nomeLimpo }), 'ok');
                }
            });
        });

        // Modal Renomear Grupo
        btnRenomearGrupo.addEventListener('click', () => {
            const gruposBanda = obterGruposDaBanda(grupos, bandId);
            if (gruposBanda.length === 0) {
                definirStatus(tUtils('Não há grupos cadastrados para esta banda.', 'There are no groups registered for this band.'), 'err');
                return;
            }

            abrirModalCustom({
                titulo: tUtils('Renomear Grupo', 'Rename Group'),
                textoConfirmar: tUtils('Salvar nome', 'Save name'),
                construirConteudo(body) {
                    const lblSel = document.createElement('div');
                    lblSel.textContent = tUtils('Qual grupo deseja alterar o nome?', 'Which group do you want to rename?');
                    const sel = document.createElement('select');
                    gruposBanda.forEach(grupo => {
                        const opt = document.createElement('option');
                        opt.value = grupo;
                        opt.textContent = nomeExibicaoGrupo(grupo, bandId);
                        sel.appendChild(opt);
                    });

                    const lblNovo = document.createElement('div');
                    lblNovo.textContent = tUtils('Novo nome do grupo:', 'New group name:');
                    lblNovo.style.marginTop = '10px';
                    const inpNovo = document.createElement('input');
                    inpNovo.type = 'text';
                    inpNovo.value = nomeExibicaoGrupo(sel.value, bandId);

                    sel.addEventListener('change', () => {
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
                    const novoNome = limparTexto(inpNovo.value);
                    if (!novoNome) {
                        mostrarErro(tUtils('Informe um novo nome válido para o grupo.', 'Enter a valid new group name.'));
                        return;
                    }
                    if (novoNome === nomeAntigo) {
                        fechar();
                        return;
                    }
                    const grupoNovo = `${bandId}_${novoNome}`;
                    if (grupos.includes(grupoNovo)) {
                        mostrarErro(fmtUtils('Já existe um grupo chamado "{nome}" nesta banda.', 'A group named "{nome}" already exists in this band.', { nome: novoNome }));
                        return;
                    }

                    musicasTabela.forEach(({ songId }) => {
                        const grupoAtual = gmGet(`${bandId}_song_${songId}_group`, '');
                        if (grupoAtual === grupoAntigo) {
                            gmSet(`${bandId}_song_${songId}_group`, grupoNovo);
                        }
                    });

                    grupos = salvarGruposGlobais(grupos.map(g => (g === grupoAntigo ? grupoNovo : g)));
                    atualizarTodosSelectsEAccordions();
                    fechar();
                    definirStatus(fmtUtils('Grupo "{antigo}" renomeado para "{novo}".', 'Group "{antigo}" renamed to "{novo}".', { antigo: nomeAntigo, novo: novoNome }), 'ok');
                }
            });
        });

        // Modal Deletar Grupo
        btnDeletarGrupo.addEventListener('click', () => {
            const gruposBanda = obterGruposDaBanda(grupos, bandId);
            if (gruposBanda.length === 0) {
                definirStatus(tUtils('Não há grupos cadastrados para esta banda.', 'There are no groups registered for this band.'), 'err');
                return;
            }

            abrirModalCustom({
                titulo: tUtils('Deletar Grupo', 'Delete Group'),
                textoConfirmar: tUtils('Deletar', 'Delete'),
                construirConteudo(body) {
                    const lbl = document.createElement('div');
                    lbl.textContent = tUtils('Selecione o grupo que deseja excluir:', 'Select the group you want to delete:');
                    const sel = document.createElement('select');
                    gruposBanda.forEach(grupo => {
                        const opt = document.createElement('option');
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
                        mostrarErro(tUtils('Selecione um grupo para deletar.', 'Select a group to delete.'));
                        return;
                    }

                    musicasTabela.forEach(({ songId }) => {
                        const grupoAtual = gmGet(`${bandId}_song_${songId}_group`, '');
                        if (grupoAtual === selecionado) {
                            gmDelete(`${bandId}_song_${songId}_group`);
                            gmDelete(`${bandId}_song_${songId}_group_auto`);
                            gmSet(`${bandId}_song_${songId}_group_manual`, true);
                        }
                    });

                    grupos = salvarGruposGlobais(grupos.filter(g => g !== selecionado));
                    atualizarTodosSelectsEAccordions();
                    fechar();
                    definirStatus(fmtUtils('Grupo "{nome}" deletado.', 'Group "{nome}" deleted.', { nome: nomeExibicaoGrupo(selecionado, bandId) }), 'ok');
                }
            });
        });

        // Criar Backup
        btnCriarBackup.addEventListener('click', () => {
            const gruposBanda = obterGruposDaBanda(grupos, bandId);
            const backupData = {
                bandId,
                criadoEm: new Date().toISOString(),
                grupos: gruposBanda,
                musicas: {}
            };

            gruposBanda.forEach(grupo => {
                backupData.musicas[grupo] = [];
            });

            musicasTabela.forEach(({ songId, link }) => {
                const grupoSalvo = gmGet(`${bandId}_song_${songId}_group`, '');
                if (grupoSalvo && backupData.musicas[grupoSalvo]) {
                    backupData.musicas[grupoSalvo].push({
                        songId,
                        songName: extrairNomeOriginalMusica(link)
                    });
                }
            });

            const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `backup_band_${bandId}.json`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);

            definirStatus(fmtUtils('Backup criado ({n} grupo(s) exportado(s)).', 'Backup created ({n} group(s) exported).', { n: gruposBanda.length }), 'ok');
        });

        // Restaurar Backup
        const fileInput = document.createElement('input');
        fileInput.type = 'file';
        fileInput.accept = 'application/json';
        fileInput.style.display = 'none';
        document.body.appendChild(fileInput);

        fileInput.addEventListener('change', (event) => {
            const file = event.target.files && event.target.files[0];
            fileInput.value = '';
            if (!file) return;

            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    const backupData = JSON.parse(String((e.target && e.target.result) || '{}'));
                    if (String(backupData.bandId || '') !== String(bandId)) {
                        definirStatus(tUtils('O backup selecionado não corresponde a esta banda.', 'The selected backup does not match this band.'), 'err');
                        return;
                    }
                    if (!Array.isArray(backupData.grupos) || !backupData.musicas || typeof backupData.musicas !== 'object') {
                        definirStatus(tUtils('Arquivo de backup inválido ou corrompido.', 'Invalid or corrupted backup file.'), 'err');
                        return;
                    }

                    const gruposOutrasBandas = grupos.filter(g => !g.startsWith(`${bandId}_`));
                    const gruposRestaurados = backupData.grupos
                        .filter(g => typeof g === 'string' && g.trim())
                        .map(g => (g.startsWith(`${bandId}_`) ? g : `${bandId}_${g}`));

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
                        musicasLista.forEach(item => {
                            if (item && item.songId) {
                                const sid = String(item.songId);
                                gmSet(`${bandId}_song_${sid}_group`, grupoNormalizado);
                                gmSet(`${bandId}_song_${sid}_group_manual`, true);
                            }
                        });
                    });

                    atualizarTodosSelectsEAccordions();
                    definirStatus(fmtUtils('Backup restaurado ({n} grupo(s)).', 'Backup restored ({n} group(s)).', { n: gruposRestaurados.length }), 'ok');
                } catch (err) {
                    definirStatus(fmtUtils('Erro ao ler arquivo de backup: {msg}', 'Error reading backup file: {msg}', { msg: err.message }), 'err');
                }
            };
            reader.readAsText(file);
        });

        btnRestaurarBackup.addEventListener('click', () => {
            fileInput.click();
        });

        function extrairDadosPaginaMusica(doc, songNameBase) {
            const escopo = doc.getElementById('ppm-content') || doc.body;
            const boxes = Array.from(escopo.querySelectorAll('div.box'));
            const primeiraBox = boxes[0] || escopo;

            let bandaPropria = false;
            const linkBanda = primeiraBox.querySelector('a[href*="/World/Popmundo.aspx/Artist/"]');
            if (linkBanda) {
                const matchArtist = (linkBanda.getAttribute('href') || '').match(/\/Artist\/(\d+)/i);
                if (matchArtist && matchArtist[1] === bandId) {
                    bandaPropria = true;
                }
            }

            const segundaBox = boxes[1] || escopo;
            const linksNotas = Array.from(segundaBox.querySelectorAll('p a[title]')).filter(a => /\d+\s*\/\s*\d+/.test(a.getAttribute('title') || ''));
            const listaNotas = linksNotas.length >= 2 ? linksNotas : Array.from(segundaBox.querySelectorAll('p a'));

            const melodiaTitle = listaNotas[0] ? (listaNotas[0].getAttribute('title') || '') : '';
            const letraTitle = listaNotas[1] ? (listaNotas[1].getAttribute('title') || '') : '';

            if (!melodiaTitle || !letraTitle) {
                return null;
            }

            return {
                songName: songNameBase,
                notaMelodia: melodiaTitle.split('/')[0].trim(),
                notaLetra: letraTitle.split('/')[0].trim(),
                bandaPropria
            };
        }

        async function buscarMusicaViaFetch(item) {
            const href = item.link.getAttribute('href') || '';
            const urlAlvo = new URL(href, window.location.origin).href;

            const res = await fetch(urlAlvo, { credentials: 'include' });
            if (!res.ok) {
                throw new Error(`HTTP ${res.status}`);
            }
            const html = await res.text();
            if (/\/Default\.aspx(?:$|[?#])|Login\.aspx/i.test(res.url || '') || /id=["'][^"']*btnLogin["']|name=["'][^"']*btnLogin["']/i.test(html)) {
                throw new Error(tUtils('Sessão do Popmundo expirada. Faça login novamente.', 'Popmundo session expired. Please log in again.'));
            }

            const doc = new DOMParser().parseFromString(html, 'text/html');
            const nomeBase = extrairNomeOriginalMusica(item.link);
            return extrairDadosPaginaMusica(doc, nomeBase);
        }

        function calcularGrupoAutomatico(songData, noSetlist) {
            if (noSetlist) return 'RA';
            if (!songData) return '';

            const mel = parseInt(String(songData.notaMelodia || '').trim(), 10);
            const letN = parseInt(String(songData.notaLetra || '').trim(), 10);
            if (!Number.isFinite(mel) || !Number.isFinite(letN)) return '';

            if (mel === 26 && letN === 26) return 'BH';
            if (mel >= 24 && letN >= 24) return 'MB';
            if ((mel === 23 && (letN === 23 || letN === 24)) || (mel === 24 && letN === 23)) return 'MM';
            return 'MR';
        }

        function moverLinhaParaGrupoSilencioso(row, songId, grupoNovo) {
            const grupoAntigo = gmGet(`${bandId}_song_${songId}_group`, '');
            if (grupoAntigo === grupoNovo && accordionMap[grupoNovo] && accordionMap[grupoNovo].tbodyEl.contains(row)) {
                return;
            }
            if (!grupoNovo || !accordionMap[grupoNovo]) return;

            gmSet(`${bandId}_song_${songId}_group`, grupoNovo);
            gmSet(`${bandId}_song_${songId}_group_auto`, true);

            accordionMap[grupoNovo].tbodyEl.appendChild(row);
            const select = row.querySelector('select.pm-br-group-select');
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

            const grupoSalvo = gmGet(`${bandId}_song_${songId}_group`, '');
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
            btnPausarFetch.style.display = 'inline-block';
            btnPausarFetch.value = tUtils('Pausar busca', 'Pause fetch');

            const pendentes = [];
            let emCache = 0;

            musicasTabela.forEach(item => {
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
                definirStatus(fmtUtils('Notas carregadas do cache ({emCache}/{total} músicas).', 'Ratings loaded from cache ({emCache}/{total} songs).', { emCache, total: musicasTabela.length }), 'ok');
                processandoFetch = false;
                btnReescanearNotas.disabled = false;
                btnPausarFetch.style.display = 'none';
                return;
            }

            let carregadas = 0;
            try {
                for (let i = 0; i < pendentes.length; i++) {
                    if (pausadoFetch) {
                        definirStatus(fmtUtils('Busca pausada ({done}/{total} músicas). Clique em "Atualizar notas" para continuar.', 'Fetch paused ({done}/{total} songs). Click "Update ratings" to continue.', { done: emCache + carregadas, total: musicasTabela.length }), '');
                        break;
                    }

                    const item = pendentes[i];
                    const nomeBase = extrairNomeOriginalMusica(item.link);
                    definirStatus(fmtUtils('Buscando ({cur}/{pend}): {nome}...', 'Fetching ({cur}/{pend}): {nome}...', { cur: i + 1, pend: pendentes.length, nome: nomeBase }));

                    try {
                        const dados = await buscarMusicaViaFetch(item);
                        if (dados) {
                            salvarCacheMusica(bandId, item.songId, dados);
                            aplicarExibicaoMusica(dados, item.link, item.noSetlist);
                            autoClassificarMusica(item, dados);
                            carregadas++;
                        }
                    } catch (err) {
                        if (/sessão|session|login/i.test(err.message || '')) {
                            definirStatus(err.message, 'err');
                            break;
                        }
                    }

                    if (i < pendentes.length - 1 && !pausadoFetch) {
                        const espera = COOLDOWN_BASE_MS + Math.floor(Math.random() * COOLDOWN_JITTER_MS);
                        await aguardar(espera);
                    }
                }

                if (!pausadoFetch) {
                    definirStatus(fmtUtils('Notas atualizadas ({done}/{total} músicas).', 'Ratings updated ({done}/{total} songs).', { done: emCache + carregadas, total: musicasTabela.length }), 'ok');
                }
            } finally {
                processandoFetch = false;
                btnReescanearNotas.disabled = false;
                btnPausarFetch.style.display = 'none';
            }
        }

        btnPausarFetch.addEventListener('click', () => {
            if (!processandoFetch) return;
            pausadoFetch = true;
            btnPausarFetch.value = tUtils('Pausando...', 'Pausing...');
        });

        btnReescanearNotas.addEventListener('click', () => {
            processarNotasMusicas(true);
        });

        function ocultar() {
            pausadoFetch = true;
            panel.style.display = 'none';

            Object.values(accordionMap).forEach(infoAcc => {
                Array.from(infoAcc.tbodyEl.children).forEach(tr => tbody.appendChild(tr));
                infoAcc.rowEl.style.display = 'none';
            });

            if (thead) {
                const thGrupo = thead.querySelector('th.pm-br-col-grupo');
                if (thGrupo) thGrupo.style.display = 'none';
            }

            linhasOriginaisMusicas.forEach(tr => {
                const tdGrupo = tr.querySelector('td.pm-br-cell-grupo');
                if (tdGrupo) tdGrupo.style.display = 'none';
            });

            musicasTabela.forEach(({ link }) => {
                link.textContent = extrairNomeOriginalMusica(link);
                link.style.removeProperty('color');
            });
        }

        function mostrar() {
            panel.style.display = '';
            if (thead) {
                const thGrupo = thead.querySelector('th.pm-br-col-grupo');
                if (thGrupo) thGrupo.style.display = '';
            }
            linhasOriginaisMusicas.forEach(tr => {
                const tdGrupo = tr.querySelector('td.pm-br-cell-grupo');
                if (tdGrupo) tdGrupo.style.display = '';
            });
            atualizarTodosSelectsEAccordions();
            reaplicarCoresNaTela();
            processarNotasMusicas(false);
        }

        function aplicarIdioma() {
            h2.textContent = tUtils('Organizador de Repertório', 'Repertoire Organizer');
            introBalloon.textContent = tUtils(
                'No primeiro uso o organizador irá identificar as músicas e catalogar, ficando salvo. Ao incluir novas músicas no repertório, ele identificará e catalogará elas também.',
                'On first use, the organizer will identify and catalog the songs, saving them. When new songs are added to the repertoire, it will identify and catalog them as well.'
            );
            txtPropria.nodeValue = tUtils('Música própria:', 'Own song:');
            txtNaoPropria.nodeValue = tUtils('Comprada / Cover:', 'Bought / Cover:');
            txtSetlist.nodeValue = tUtils('Música no setlist:', 'Song in setlist:');
            lblSetlist.title = tUtils('Cor das músicas que estão no setlist atual', 'Color of songs currently in the setlist');
            btnSalvarCores.value = tUtils('Salvar Cores', 'Save Colors');
            btnCriarGrupo.value = tUtils('Criar novo grupo', 'Create new group');
            btnRenomearGrupo.value = tUtils('Renomear Grupo', 'Rename Group');
            btnDeletarGrupo.value = tUtils('Deletar Grupos', 'Delete Groups');
            btnCriarBackup.value = tUtils('Criar Backup', 'Create Backup');
            btnRestaurarBackup.value = tUtils('Restaurar Backup', 'Restore Backup');
            btnReescanearNotas.value = tUtils('Atualizar notas', 'Update ratings');
            btnReescanearNotas.title = tUtils('Reconsulta via fetch todas as músicas para atualizar notas (Melodia/Letra)', 'Re-fetches all songs to update ratings (Melody/Lyrics)');
            if (!pausadoFetch) {
                btnPausarFetch.value = tUtils('Pausar busca', 'Pause fetch');
            }
            legendTitle.textContent = tUtils('Legendas', 'Legend');
            preencherLegendas();
            if (thead) {
                const thGrupo = thead.querySelector('th.pm-br-col-grupo');
                if (thGrupo) thGrupo.textContent = tUtils('Grupo', 'Group');
            }
            Object.keys(accordionMap).forEach(grupo => {
                atualizarContadorAccordion(grupo);
                accordionMap[grupo].emptyEl.textContent = tUtils('Nenhuma música neste grupo.', 'No songs in this group.');
            });
            document.querySelectorAll('select.pm-br-group-select option[value=""]').forEach(opt => {
                opt.title = tUtils('Nenhum', 'None');
            });
        }

        processarNotasMusicas(false);

        return { mostrar, ocultar, aplicarIdioma };
    }

    let refAtualizarIdiomaLauncher = null;

    function setIdioma() {
        if (refAtualizarIdiomaLauncher) refAtualizarIdiomaLauncher();
    }

    function init() {
        if (!document.body || !estaNaPaginaRepertorio()) return;
        if (window.__PM_ORGANIZADOR_REPERTORIO_LOADED__) return;

        const bandId = obterBandId();
        const table = document.getElementById('tablesongs');
        if (!bandId || !table) return;
        const tbody = table.querySelector('tbody');
        const thead = table.querySelector('thead');
        if (!tbody) return;

        window.__PM_ORGANIZADOR_REPERTORIO_LOADED__ = true;
        injetarEstilos();

        const tituloAlvo = encontrarTituloRepertorio(table);
        const btnLauncher = document.createElement('input');
        btnLauncher.type = 'button';
        btnLauncher.className = 'cnf pm-br-launcher-btn';
        btnLauncher.value = tUtils('Organizador de Repertório', 'Repertoire Organizer');
        btnLauncher.title = tUtils('Abrir ou ocultar o Organizador de Repertório', 'Open or hide Repertoire Organizer');

        if (tituloAlvo && /^(H1|H2)$/i.test(tituloAlvo.tagName)) {
            tituloAlvo.appendChild(btnLauncher);
        } else {
            const wrapFallback = document.createElement('div');
            wrapFallback.style.cssText = 'margin-bottom:8px;';
            wrapFallback.appendChild(btnLauncher);
            table.parentNode.insertBefore(wrapFallback, table);
        }

        let organizadorInstancia = null;
        let organizadorVisivel = false;

        refAtualizarIdiomaLauncher = () => {
            btnLauncher.title = tUtils('Abrir ou ocultar o Organizador de Repertório', 'Open or hide Repertoire Organizer');
            btnLauncher.value = organizadorVisivel
                ? tUtils('Ocultar organizador', 'Hide organizer')
                : tUtils('Organizador de Repertório', 'Repertoire Organizer');
            if (organizadorInstancia && organizadorInstancia.aplicarIdioma) {
                organizadorInstancia.aplicarIdioma();
            }
        };

        btnLauncher.addEventListener('click', () => {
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
            btnLauncher.value = organizadorVisivel
                ? tUtils('Ocultar organizador', 'Hide organizer')
                : tUtils('Organizador de Repertório', 'Repertoire Organizer');
            btnLauncher.classList.toggle('pm-br-active', organizadorVisivel);
        });
    }

    return {
        init,
        setIdioma
    };
})();
