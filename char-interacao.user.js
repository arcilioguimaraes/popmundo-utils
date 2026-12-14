// ==UserScript==
// @name         Char - Interação
// @namespace    http://tampermonkey.net/
// @version      1.4.0
// @description  Executa interações automáticas com a lista de relacionamentos conforme a prioridade definida (amizade, amor ou pular), sem usar iframe (via fetch em segundo plano).
// @author       Arcilio Guimarães
// @match        https://*.popmundo.com/*
// @match        http://*.popmundo.com/*
// @grant        GM_getValue
// @grant        GM_setValue
// @run-at       document-idle
// ==/UserScript==

(function () {
    'use strict';

    const DELAY_INTERACAO_MS = 1200;
    const MAX_INTERACOES_POR_CHAR = 4;
    const KEY_AUTO_RELACOES = 'popmundo_interacao_auto_relacoes_v1';
    const KEY_FORCAR_SHOW_100 = 'popmundo_interacao_forcar_100_v1';
    const KEY_RESUMO_RELACOES = 'popmundo_interacao_resumo_relacoes_v1';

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
            { id: 10, name: 'Beijar apaixonadamente' },
            { id: 77, name: 'Dizer eu amo você' },
            { id: 20, name: 'Dar uns tapinhas...' },
            { id: 76, name: 'Contar piada safada' },
            { id: 30, name: 'Acariciar' },
            { id: 9, name: 'Beijar' },
            { id: 75, name: 'Louvar' },
            { id: 161, name: 'Piscar' },
            { id: 14, name: 'Elogiar' },
            { id: 71, name: 'Você vem sempre aqui?' },
            { id: 13, name: 'Rapidinha' },
            { id: 64, name: 'Envolver' },
            { id: 12, name: 'Fazer cócegas' },
            { id: 165, name: 'Ligação Romântica' },
            { id: 25, name: 'Ligação safadinha' },
            { id: 74, name: 'Flertar por SMS' },
            { id: 73, name: 'Ligar para flertar' },
            { id: 19, name: 'Sexo tântrico' },
            { id: 11, name: 'Fazer amor' },
            { id: 164, name: 'Desfrutar do Kobe Sutra' }
        ]
    };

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

    function sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    function parseHTML(html) {
        return new DOMParser().parseFromString(html, 'text/html');
    }

    function limparTexto(el) {
        return el ? el.textContent.replace(/\s+/g, ' ').trim() : '';
    }

    function coletarDadosFormulario(doc, form, valoresExtras = {}) {
        const body = new URLSearchParams();
        const campos = form.querySelectorAll('input, select, textarea');
        campos.forEach(el => {
            const nome = el.getAttribute('name');
            if (!nome || el.disabled) return;
            const tipo = String(el.getAttribute('type') || '').toLowerCase();
            if ((tipo === 'checkbox' || tipo === 'radio') && !el.checked) return;
            if (tipo === 'submit' || tipo === 'button' || tipo === 'image' || tipo === 'reset') return;
            if (el.tagName === 'SELECT' && el.multiple) {
                Array.from(el.selectedOptions || []).forEach(opt => {
                    body.append(nome, opt.value ?? '');
                });
                return;
            }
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
            throw new Error(`Falha ao abrir página (HTTP ${res.status})`);
        }
        return await res.text();
    }

    async function buscarPaginaComUrlBackground(url) {
        const res = await fetch(url, { credentials: 'include' });
        if (!res.ok) {
            throw new Error(`Falha ao abrir página (HTTP ${res.status})`);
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
            throw new Error(`Falha ao enviar ação (HTTP ${res.status})`);
        }
        const html = await res.text();
        return { html, urlFinal: res.url || url };
    }

    // =========================================================================
    // MÓDULO: Char - Interação (motor 100% via fetch, sem iframe)
    // =========================================================================

    let charAtualInteracao = null;
    let logInteracaoIdx = 0;
    let inicializarMotorInteracaoRodou = false;
    let leituraPreviaEmAndamento = false;
    let execucaoInteracoesEmAndamento = false;
    let execucaoAbortada = false;
    let controleSaidaRelacoesInstalado = false;
    let veioDaPaginaRelacoes = false;

    function ehRotaRelacoes(urlOuPath) {
        const texto = String(urlOuPath || '');
        return /\/World\/Popmundo\.aspx\/Character\/Relations/i.test(texto) || /\/Character\/Relations\//i.test(texto);
    }

    function fecharCharInteracaoStandalone() {
        execucaoAbortada = true;
        execucaoInteracoesEmAndamento = false;
        pararInteracaoFlag();
        removerPainelCharInteracao();
    }

    function verificarSaidaPaginaRelacoes(proximaUrl) {
        const pathnameAtual = window.location.pathname || '';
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

        document.addEventListener('click', evt => {
            if (!veioDaPaginaRelacoes && !ehRotaRelacoes(window.location.pathname)) return;
            const link = evt.target && evt.target.closest ? evt.target.closest('a[href]') : null;
            if (!link) return;
            const href = link.getAttribute('href') || '';
            if (!href || href.startsWith('#') || /^javascript:/i.test(href)) return;
            verificarSaidaPaginaRelacoes(href);
        }, true);

        const originalPushState = history.pushState;
        history.pushState = function (...args) {
            const res = originalPushState.apply(this, args);
            verificarSaidaPaginaRelacoes(args[2] || window.location.href);
            return res;
        };

        const originalReplaceState = history.replaceState;
        history.replaceState = function (...args) {
            const res = originalReplaceState.apply(this, args);
            verificarSaidaPaginaRelacoes(args[2] || window.location.href);
            return res;
        };

        window.addEventListener('popstate', () => {
            verificarSaidaPaginaRelacoes(window.location.href);
        });

        window.addEventListener('hashchange', () => {
            verificarSaidaPaginaRelacoes(window.location.href);
        });
    }

    function atualizarEstadoBotaoPararInteracoes() {
        const btn = document.getElementById('char-interacao-btn-parar');
        if (!btn) return;

        const ativo = isInteracaoIniciada() || execucaoInteracoesEmAndamento;
        btn.disabled = !ativo;
        if (ativo) {
            btn.style.opacity = '1';
            btn.style.cursor = 'pointer';
            btn.style.background = '#7f1d1d';
            btn.style.color = '#fef2f2';
            btn.style.borderColor = '#ef4444';
        } else {
            btn.style.opacity = '0.45';
            btn.style.cursor = 'not-allowed';
            btn.style.background = '#2a2026';
            btn.style.color = '#9ca3af';
            btn.style.borderColor = '#4b363d';
        }
    }

    function atualizarEstadoBotaoIniciarGui(emExecucao) {
        const btnStart = document.getElementById('interact-script-start');
        if (!btnStart) return;
        btnStart.disabled = Boolean(emExecucao);
        btnStart.textContent = emExecucao
            ? 'Script em execução, aguarde ou clique em "Parar interações"...'
            : 'Iniciar';
    }

    function extrairCharIdDeDocOuUrl(docRoot, urlStr) {
        const root = docRoot || document;
        const fonteUrl = urlStr || (root === document ? (window.location.href || '') : '');

        const mUrl = fonteUrl.match(/\/Character\/(?:Relations\/)?(\d+)/i);
        if (mUrl && mUrl[1]) {
            return String(mUrl[1]).trim();
        }

        const idHolder = root.querySelector('.idHolder');
        const txtHolder = idHolder ? limparTexto(idHolder) : '';
        if (/^\d+$/.test(txtHolder)) {
            return txtHolder.trim();
        }

        const linkCharMenu = root.querySelector('a[href*="/World/Popmundo.aspx/Character/"]');
        if (linkCharMenu) {
            const hrefChar = linkCharMenu.getAttribute('href') || '';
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
            gravarValor('popmundo_interacao_currentCharacterId', charAtualInteracao);
            return charAtualInteracao;
        }
        if (!charAtualInteracao) {
            const salvo = lerValor('popmundo_interacao_currentCharacterId', null);
            if (salvo && String(salvo) !== 'null') {
                charAtualInteracao = String(salvo).trim();
            }
        }
        return charAtualInteracao;
    }

    function normalizarPrioridade(valor) {
        const limpo = String(valor || '').trim().toLowerCase();
        if (limpo === 'friendly' || limpo === 'amizade') return 'friendly';
        if (limpo === 'romance' || limpo === 'amor') return 'romance';
        if (limpo === 'skip' || limpo === 'pular') return 'skip';
        return null;
    }

    function rotuloPrioridade(valor) {
        const norm = normalizarPrioridade(valor);
        if (norm === 'friendly') return 'amizade';
        if (norm === 'romance') return 'amor';
        if (norm === 'skip') return 'pular';
        return '';
    }

    function obterPreferenciaCharInteracao(targetUserId, charIdOverride) {
        const charId = String(charIdOverride || obterCharAtualInteracao() || 'default').trim();
        const uid = String(targetUserId).trim();
        const chave = `${charId}-interact-${uid}`;

        try {
            if (typeof GM_getValue === 'function') {
                const gmVal = normalizarPrioridade(GM_getValue(chave, null));
                if (gmVal) return gmVal;
            }
        } catch (e) {}

        try {
            const lsVal = normalizarPrioridade(localStorage.getItem(chave));
            if (lsVal) return lsVal;
        } catch (e) {}

        const direto = normalizarPrioridade(lerValor(chave, null));
        if (direto) return direto;

        return null;
    }

    function gravarPreferenciaCharInteracao(targetUserId, valor, charIdOverride) {
        const normalizado = normalizarPrioridade(valor);
        if (!normalizado) return;
        const charId = String(charIdOverride || obterCharAtualInteracao() || 'default').trim();
        const uid = String(targetUserId).trim();
        const chave = `${charId}-interact-${uid}`;
        gravarValor(chave, normalizado);
        try {
            localStorage.setItem(chave, normalizado);
        } catch (e) {}
        try {
            if (typeof GM_setValue === 'function') {
                GM_setValue(chave, normalizado);
            }
        } catch (e) {}
    }

    function chaveEscopoChar(baseKey) {
        const cid = String(obterCharAtualInteracao() || 'default').trim();
        return `${baseKey}_${cid}`;
    }

    function isInteracaoIniciada() {
        const val = localStorage.getItem('interactScriptStarted');
        return val === 'true' || val === '1';
    }

    function iniciarInteracaoFlag(totalGeral) {
        localStorage.setItem('interactScriptStarted', 'true');
        localStorage.setItem('popmundo_interacao_processados_acumulado', '0');
        localStorage.setItem('popmundo_interacao_ultima_pagina_contada', '');
        if (typeof totalGeral === 'number' && totalGeral > 0) {
            localStorage.setItem('popmundo_interacao_total_geral', String(totalGeral));
        }
        atualizarEstadoBotaoPararInteracoes();
    }

    function pararInteracaoFlag() {
        localStorage.removeItem('interactScriptStarted');
        localStorage.removeItem('interactScriptPage');
        localStorage.removeItem('popmundo_interacao_progresso');
        localStorage.removeItem('popmundo_interacao_processados_acumulado');
        localStorage.removeItem('popmundo_interacao_total_geral');
        localStorage.removeItem('popmundo_interacao_ultima_pagina_contada');
        localStorage.removeItem('interact-moved-target');
        localStorage.removeItem('interact-moved-loc');
        atualizarEstadoBotaoPararInteracoes();
    }

    function salvarProgressoInteracao(atual, total) {
        localStorage.setItem('popmundo_interacao_progresso', JSON.stringify({
            atual: Number(atual) || 0,
            total: Number(total) || 0
        }));
    }

    function lerProgressoInteracao() {
        try {
            const raw = localStorage.getItem('popmundo_interacao_progresso');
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

    function salvarResumoListaRelacoes(resumo) {
        const chave = chaveEscopoChar(KEY_RESUMO_RELACOES);
        gravarValor(chave, JSON.stringify(resumo));
        try {
            localStorage.setItem(chave, JSON.stringify(resumo));
        } catch (e) {}
    }

    function lerResumoListaRelacoes() {
        try {
            const chave = chaveEscopoChar(KEY_RESUMO_RELACOES);
            const raw = lerValor(chave, null) || localStorage.getItem(chave);
            if (!raw || raw === 'null') return null;
            const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
            if (!parsed || typeof parsed !== 'object') return null;
            const idsChars = Array.isArray(parsed.idsChars) ? parsed.idsChars.map(Number).filter(Boolean) : [];
            return {
                charId: parsed.charId ? String(parsed.charId).trim() : (obterCharAtualInteracao() || 'default'),
                idsChars,
                totalChars: idsChars.length > 0 ? idsChars.length : (Number(parsed.totalChars) || 0),
                friendly: Number(parsed.friendly) || 0,
                romance: Number(parsed.romance) || 0,
                skip: Number(parsed.skip) || 0
            };
        } catch (e) {
            return null;
        }
    }

    function extrairPrioridadeNaLinha(tr, charId) {
        if (!tr) return null;

        const sel = tr.querySelector('select.interaction-type, select[data-id]');
        if (sel) {
            const valDireto = normalizarPrioridade(sel.value);
            if (valDireto) return valDireto;

            const optSelected = sel.querySelector('option[selected]');
            if (optSelected) {
                const valOpt = normalizarPrioridade(optSelected.value || optSelected.textContent);
                if (valOpt) return valOpt;
            }
        }

        const selectsLinha = Array.from(tr.querySelectorAll('select'));
        for (const s of selectsLinha) {
            const opcoes = Array.from(s.options).map(o => (o.value || o.textContent || '').trim().toLowerCase());
            if (
                opcoes.includes('friendly') || opcoes.includes('amizade') ||
                opcoes.includes('romance') || opcoes.includes('amor') ||
                opcoes.includes('skip') || opcoes.includes('pular')
            ) {
                const valS = normalizarPrioridade(s.value);
                if (valS) return valS;
                const optSel = s.querySelector('option[selected]');
                if (optSel) {
                    const valO = normalizarPrioridade(optSel.value || optSel.textContent);
                    if (valO) return valO;
                }
            }
        }

        let uid = 0;
        tr.querySelectorAll('a[href*="/Character/"]').forEach(a => {
            const href = a.getAttribute('href') || '';
            if (/\/Character\/Relations\//i.test(href)) return;
            const m = href.match(/\/Character\/(\d+)(?:$|[?#])/i);
            if (m && m[1]) uid = Number(m[1]);
        });
        if (!uid && sel && sel.getAttribute('data-id')) {
            uid = Number(sel.getAttribute('data-id')) || 0;
        }
        if (uid) {
            return obterPreferenciaCharInteracao(uid, charId);
        }

        return null;
    }

    function extrairItensRelacoesDaTabela(docRoot, charId) {
        const root = docRoot || document;
        const idEfetivo = String(charId || obterCharAtualInteracao(root) || 'default').trim();
        const itens = [];
        const vistos = new Set();

        root.querySelectorAll('table.data tbody tr').forEach((tr, idxLinha) => {
            if (tr.id === 'batutu-output' || tr.closest('#batutu-output')) return;

            let uid = 0;
            tr.querySelectorAll('a[href*="/Character/"]').forEach(a => {
                const href = a.getAttribute('href') || '';
                if (/\/Character\/Relations\//i.test(href)) return;
                const m = href.match(/\/Character\/(\d+)(?:$|[?#])/i);
                if (m && m[1]) {
                    uid = Number(m[1]);
                }
            });

            const sel = tr.querySelector('select.interaction-type[data-id], select[data-id]');
            if (!uid && sel && sel.getAttribute('data-id')) {
                uid = Number(sel.getAttribute('data-id')) || 0;
            }

            const chave = uid ? String(uid) : `linha-${limparTexto(tr).slice(0, 40)}-${idxLinha}`;
            if (vistos.has(chave)) return;
            vistos.add(chave);

            const prioridade = extrairPrioridadeNaLinha(tr, idEfetivo);
            if (uid && prioridade) {
                gravarPreferenciaCharInteracao(uid, prioridade, idEfetivo);
            }

            itens.push({
                id: uid || 0,
                chave,
                prioridade: prioridade || null
            });
        });

        return itens;
    }

    function extrairIdsCharsDaTabela(docRoot) {
        return extrairItensRelacoesDaTabela(docRoot)
            .map(item => item.id)
            .filter(Boolean);
    }

    function sincronizarPrioridadesDoDocumentoNaMemoria(docRoot, charId) {
        extrairItensRelacoesDaTabela(docRoot, charId);
    }

    function calcularTotaisPorItens(itens, charId) {
        const idEfetivo = String(charId || obterCharAtualInteracao() || 'default').trim();
        let friendly = 0;
        let romance = 0;
        let skip = 0;
        const idsChars = [];

        itens.forEach(item => {
            const uid = Number(item.id) || 0;
            if (uid && !idsChars.includes(uid)) {
                idsChars.push(uid);
            }
            const pref = normalizarPrioridade(item.prioridade) || (uid ? obterPreferenciaCharInteracao(uid, idEfetivo) : null);
            if (pref === 'friendly') friendly++;
            else if (pref === 'romance') romance++;
            else if (pref === 'skip') skip++;
        });

        return {
            charId: idEfetivo,
            idsChars,
            totalChars: itens.length,
            friendly,
            romance,
            skip
        };
    }

    function calcularTotaisPorIds(idsChars, charId) {
        const itens = (idsChars || []).map(uid => ({
            id: Number(uid) || 0,
            prioridade: obterPreferenciaCharInteracao(uid, charId)
        }));
        return calcularTotaisPorItens(itens, charId);
    }

    function contarCategoriasRelacionamentos() {
        const charAtual = String(obterCharAtualInteracao() || 'default').trim();
        const resumoSalvo = lerResumoListaRelacoes();
        if (resumoSalvo && resumoSalvo.charId === charAtual && resumoSalvo.totalChars > 0) {
            return resumoSalvo;
        }

        const itensTabela = extrairItensRelacoesDaTabela(document, charAtual);
        if (itensTabela.length > 0) {
            sincronizarPrioridadesDoDocumentoNaMemoria(document, charAtual);
            const calculado = calcularTotaisPorItens(itensTabela, charAtual);
            salvarResumoListaRelacoes(calculado);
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
        const salvoTotal = Number(localStorage.getItem('popmundo_interacao_total_geral') || 0);
        const counts = contarCategoriasRelacionamentos();
        if (counts.totalChars > salvoTotal) {
            return counts.totalChars;
        }
        return salvoTotal;
    }

    function atualizarJanelaStatusInteracao(mensagemCustomizada) {
        const statusEl = document.getElementById('char-interacao-status-texto');
        const contadoresEl = document.getElementById('char-interacao-contadores-texto');
        atualizarEstadoBotaoPararInteracoes();
        if (!statusEl && !contadoresEl) return;

        const prog = lerProgressoInteracao();
        const counts = contarCategoriasRelacionamentos();
        const totalGeral = obterTotalGeralInteracao() || counts.totalChars || prog.total || 0;

        if (statusEl) {
            if (mensagemCustomizada) {
                statusEl.textContent = mensagemCustomizada;
                statusEl.style.color = '#7dd3fc';
            } else if (!isInteracaoIniciada() && !execucaoInteracoesEmAndamento) {
                statusEl.textContent = 'Interação ainda não iniciada';
                statusEl.style.color = '#e5e7eb';
            } else {
                const atual = Math.min(prog.atual, totalGeral > 0 ? totalGeral : prog.atual);
                statusEl.textContent = `Andamento: ${atual}/${totalGeral}`;
                statusEl.style.color = '#34d399';
            }
        }

        if (contadoresEl) {
            contadoresEl.innerHTML = [
                `<div style="margin-bottom:4px;"><strong style="color:#cbd5e1;">Total na lista:</strong> ${counts.totalChars}</div>`,
                `<div style="margin-bottom:3px;"><strong style="color:#7dd3fc;">amizade:</strong> ${counts.friendly}</div>`,
                `<div style="margin-bottom:3px;"><strong style="color:#f472b6;">amor:</strong> ${counts.romance}</div>`,
                `<div><strong style="color:#fde68a;">pular:</strong> ${counts.skip}</div>`
            ].join('');
        }
    }

    function criarJanelaStatusInteracaoDireita(alvoMontagem) {
        if (document.getElementById('char-interacao-status-painel')) {
            atualizarJanelaStatusInteracao();
            return true;
        }

        const painel = document.createElement('div');
        painel.id = 'char-interacao-status-painel';
        painel.style.cssText = [
            'position:fixed',
            'top:16px',
            'right:16px',
            'z-index:2147483647',
            'width:280px',
            'max-width:calc(100vw - 32px)',
            'background:#181b22',
            'color:#ffffff',
            'border:1px solid #3c4459',
            'border-radius:12px',
            'padding:12px 13px',
            'font-family:"Segoe UI",Arial,sans-serif',
            'font-size:12px',
            'box-shadow:0 10px 24px rgba(0,0,0,0.5)',
            'box-sizing:border-box'
        ].join(';');

        const cabecalho = document.createElement('div');
        cabecalho.style.cssText = [
            'display:flex',
            'align-items:center',
            'justify-content:space-between',
            'gap:8px',
            'padding-bottom:8px',
            'margin-bottom:10px',
            'border-bottom:1px solid #2e3547'
        ].join(';');

        const tituloWrap = document.createElement('div');
        tituloWrap.style.cssText = 'display:flex;align-items:center;gap:7px;';

        const dot = document.createElement('span');
        dot.style.cssText = [
            'width:9px',
            'height:9px',
            'border-radius:50%',
            'background:#f472b6',
            'flex-shrink:0'
        ].join(';');

        const titulo = document.createElement('span');
        titulo.textContent = 'Char - Interação';
        titulo.style.cssText = 'font-size:13px;font-weight:700;color:#ffffff;';

        const btnMin = document.createElement('button');
        btnMin.type = 'button';
        btnMin.textContent = '−';
        btnMin.title = 'Minimizar ou expandir janela de status';
        btnMin.style.cssText = [
            'background:#252b3a',
            'color:#ffffff',
            'border:1px solid #414a61',
            'border-radius:6px',
            'padding:2px 8px',
            'font-size:12px',
            'font-weight:700',
            'cursor:pointer'
        ].join(';');

        tituloWrap.appendChild(dot);
        tituloWrap.appendChild(titulo);
        cabecalho.appendChild(tituloWrap);
        cabecalho.appendChild(btnMin);

        const corpo = document.createElement('div');

        let minimizado = false;
        btnMin.onclick = () => {
            minimizado = !minimizado;
            corpo.style.display = minimizado ? 'none' : 'block';
            btnMin.textContent = minimizado ? '+' : '−';
        };

        const statusBox = document.createElement('div');
        statusBox.id = 'char-interacao-status-texto';
        statusBox.textContent = 'Interação ainda não iniciada';
        statusBox.style.cssText = [
            'background:#232836',
            'border:1px solid #394157',
            'border-left:3px solid #f472b6',
            'border-radius:7px',
            'padding:8px 10px',
            'font-size:12px',
            'font-weight:700',
            'color:#ffffff'
        ].join(';');

        const espacoContadores = document.createElement('div');
        espacoContadores.style.cssText = 'height:12px;';

        const contadoresBox = document.createElement('div');
        contadoresBox.id = 'char-interacao-contadores-texto';
        contadoresBox.style.cssText = [
            'background:#1e2330',
            'border:1px solid #2f364a',
            'border-radius:8px',
            'padding:8px 10px',
            'font-size:11px',
            'color:#f3f4f6'
        ].join(';');

        const espacoObservacoes = document.createElement('div');
        espacoObservacoes.style.cssText = 'height:12px;';

        const observacoesBox = document.createElement('div');
        observacoesBox.id = 'char-interacao-observacoes-texto';
        observacoesBox.style.cssText = [
            'background:#1e2330',
            'border:1px solid #2f364a',
            'border-left:3px solid #7dd3fc',
            'border-radius:8px',
            'padding:8px 10px',
            'font-size:11px',
            'line-height:1.4',
            'color:#e5e7eb'
        ].join(';');
        observacoesBox.innerHTML = [
            '<div style="font-weight:700;color:#7dd3fc;margin-bottom:4px;">Observações:</div>',
            '<div style="margin-bottom:4px;">1- Após selecionar as prioridades dos chars, você precisa dar F5 para atualizar a página e salvar os dados.</div>',
            '<div>2- Após a primeira vez que usar o script, ele gravará automaticamente as contagens de prioridade no painel.</div>'
        ].join('');

        const espacoBotaoParar = document.createElement('div');
        espacoBotaoParar.style.cssText = 'height:10px;';

        const btnPararInteracoes = document.createElement('button');
        btnPararInteracoes.id = 'char-interacao-btn-parar';
        btnPararInteracoes.type = 'button';
        btnPararInteracoes.textContent = 'Parar interações';
        btnPararInteracoes.disabled = true;
        btnPararInteracoes.style.cssText = [
            'width:100%',
            'padding:7px 10px',
            'border-radius:7px',
            'font-size:12px',
            'font-weight:700',
            'opacity:0.45',
            'cursor:not-allowed',
            'background:#2a2026',
            'color:#9ca3af',
            'border:1px solid #4b363d'
        ].join(';');

        btnPararInteracoes.onclick = () => {
            if (!isInteracaoIniciada() && !execucaoInteracoesEmAndamento) return;
            execucaoAbortada = true;
            pararInteracaoFlag();
            atualizarJanelaStatusInteracao('Parando após a etapa atual...');
        };

        const rodapeAssinatura = document.createElement('div');
        rodapeAssinatura.textContent = 'Criado por Arcilio';
        rodapeAssinatura.style.cssText = [
            'margin-top:8px',
            'text-align:center',
            'font-size:10px',
            'font-weight:600',
            'color:#9ca3af',
            'letter-spacing:0.3px'
        ].join(';');

        corpo.appendChild(statusBox);
        corpo.appendChild(espacoContadores);
        corpo.appendChild(contadoresBox);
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
        const el = document.getElementById('char-interacao-status-painel');
        if (el) el.remove();
    }

    function encontrarLinkMenuPersonagem(doc) {
        const root = doc || document;
        const links = Array.from(root.querySelectorAll('a[href]'));
        const porHref = links.find(a => {
            const href = a.getAttribute('href') || '';
            return /\/World\/Popmundo\.aspx\/Character\/\d+\s*$/i.test(href) || /\/World\/Popmundo\.aspx\/Character$/i.test(href);
        });
        if (porHref && porHref.href) return porHref.href;

        const porTexto = links.find(a => /^personagem$/i.test(limparTexto(a)));
        if (porTexto && porTexto.href) return porTexto.href;

        return `${window.location.origin}/World/Popmundo.aspx/Character`;
    }

    function encontrarLinkMenuRelacionamentos(doc) {
        const root = doc || document;
        const links = Array.from(root.querySelectorAll('a[href]'));
        const porHref = links.find(a => /\/World\/Popmundo\.aspx\/Character\/Relations/i.test(a.getAttribute('href') || ''));
        if (porHref && porHref.href) return porHref.href;

        const porTexto = links.find(a => /relacionamentos/i.test(limparTexto(a)));
        if (porTexto && porTexto.href) return porTexto.href;

        return null;
    }

    function obterSelectPaginaRelacoes(docRoot) {
        const root = docRoot || document;
        return root.querySelector('select[id*="ddlPage"], select[name*="ddlPage"], select[id*="Page"], select[name*="Page"]');
    }

    function obterTotalPaginasDoDocumento(docRoot) {
        const root = docRoot || document;
        const selPag = obterSelectPaginaRelacoes(root);
        if (selPag && selPag.options && selPag.options.length > 0) {
            return selPag.options.length;
        }
        const textoPagina = limparTexto(root.body || root);
        const m = textoPagina.match(/página\s+\d+\s+de\s+(\d+)/i);
        if (m && m[1]) {
            return Math.max(1, parseInt(m[1], 10));
        }

        let maxNum = 1;
        root.querySelectorAll('a[href*="__doPostBack"], a[href*="Page"], .pager a, .pagination a').forEach(a => {
            const n = parseInt(limparTexto(a), 10);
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
            const txt = limparTexto(el) || String(el.value || '').trim();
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
        const links = Array.from(root.querySelectorAll('a[href]'));
        const porNumero = links.find(a => {
            const txt = limparTexto(a);
            const href = a.getAttribute('href') || '';
            return Number(txt) === proxima && (/Page/i.test(href) || /__doPostBack/i.test(href) || a.closest('.pager, .pagination, table.data'));
        });
        return porNumero || null;
    }

    async function avancarPaginaRelacoesViaFetch(docAtual, paginaAtual, urlBaseRelacoes) {
        const controleProx = encontrarControleProximaPagina(docAtual, paginaAtual);
        const selPag = obterSelectPaginaRelacoes(docAtual);

        if (controleProx) {
            const href = controleProx.getAttribute ? (controleProx.getAttribute('href') || '') : '';
            const postbackMatch = href.match(/__doPostBack\(['"]([^'"]+)['"]\s*,\s*['"]([^'"]*)['"]\)/i);
            const form = controleProx.closest ? (controleProx.closest('form') || docAtual.querySelector('form')) : docAtual.querySelector('form');

            if (postbackMatch && form) {
                const actionAttr = form.getAttribute('action');
                const postUrl = actionAttr ? new URL(actionAttr, urlBaseRelacoes).href : urlBaseRelacoes;
                const body = coletarDadosFormulario(docAtual, form, {
                    __EVENTTARGET: postbackMatch[1],
                    __EVENTARGUMENT: postbackMatch[2]
                });
                await sleep(DELAY_INTERACAO_MS);
                const resp = await enviarFormularioBackground(postUrl, body);
                return {
                    doc: parseHTML(resp.html),
                    urlFinal: resp.urlFinal,
                    paginaAtual: paginaAtual + 1
                };
            }

            if (href && !href.startsWith('javascript:')) {
                const urlProx = new URL(href, urlBaseRelacoes).href;
                await sleep(DELAY_INTERACAO_MS);
                const resp = await buscarPaginaComUrlBackground(urlProx);
                return {
                    doc: parseHTML(resp.html),
                    urlFinal: resp.urlFinal,
                    paginaAtual: paginaAtual + 1
                };
            }
        }

        if (selPag) {
            const proximaPagina = paginaAtual + 1;
            const optAlvo = Array.from(selPag.options).find(o => Number(o.value) === proximaPagina || Number(limparTexto(o)) === proximaPagina);
            const form = selPag.closest('form') || docAtual.querySelector('form');
            if (optAlvo && form) {
                const onchangeAttr = selPag.getAttribute('onchange') || '';
                const pbMatch = onchangeAttr.match(/__doPostBack\(['"]([^'"]+)['"]\s*,\s*['"]([^'"]*)['"]\)/i);
                const nomeSel = selPag.getAttribute('name') || selPag.id || '';
                const actionAttr = form.getAttribute('action');
                const postUrl = actionAttr ? new URL(actionAttr, urlBaseRelacoes).href : urlBaseRelacoes;
                const extras = {
                    __EVENTTARGET: pbMatch ? pbMatch[1] : nomeSel,
                    __EVENTARGUMENT: pbMatch ? pbMatch[2] : ''
                };
                if (nomeSel) extras[nomeSel] = optAlvo.value;
                const body = coletarDadosFormulario(docAtual, form, extras);
                await sleep(DELAY_INTERACAO_MS);
                const resp = await enviarFormularioBackground(postUrl, body);
                return {
                    doc: parseHTML(resp.html),
                    urlFinal: resp.urlFinal,
                    paginaAtual: proximaPagina
                };
            }
        }

        return null;
    }

    async function lerTodasPaginasRelacoesEmSegundoPlano(urlRelacoesInicial) {
        const todosItens = [];
        const vistosChaves = new Set();

        let { html: htmlAtual, urlFinal: urlAtual } = await buscarPaginaComUrlBackground(urlRelacoesInicial);
        let docAtual = parseHTML(htmlAtual);
        const charIdDoc = obterCharAtualInteracao(docAtual, urlAtual) || 'default';
        const totalPaginas = obterTotalPaginasDoDocumento(docAtual);
        let paginaAtual = 1;

        while (true) {
            atualizarJanelaStatusInteracao(`Lendo pág. ${paginaAtual}/${totalPaginas}...`);

            const itensNaPagina = extrairItensRelacoesDaTabela(docAtual, charIdDoc);
            itensNaPagina.forEach(item => {
                if (!vistosChaves.has(item.chave)) {
                    vistosChaves.add(item.chave);
                    todosItens.push(item);
                } else {
                    const existente = todosItens.find(x => x.chave === item.chave);
                    if (existente && item.prioridade) {
                        existente.prioridade = item.prioridade;
                    }
                }
            });

            const resumoParcial = calcularTotaisPorItens(todosItens, charIdDoc);
            salvarResumoListaRelacoes(resumoParcial);
            atualizarJanelaStatusInteracao(`Lendo pág. ${paginaAtual}/${totalPaginas}...`);

            if (paginaAtual >= totalPaginas + 20) {
                break;
            }

            const proxima = await avancarPaginaRelacoesViaFetch(docAtual, paginaAtual, urlAtual);
            if (!proxima) {
                break;
            }

            docAtual = proxima.doc;
            urlAtual = proxima.urlFinal;
            paginaAtual = proxima.paginaAtual;
        }

        const resumoFinal = calcularTotaisPorItens(todosItens, charIdDoc);
        salvarResumoListaRelacoes(resumoFinal);
        localStorage.setItem('popmundo_interacao_total_geral', String(resumoFinal.totalChars));
        atualizarJanelaStatusInteracao();
        return resumoFinal;
    }

    async function iniciarLeituraPreviaENavegar() {
        if (leituraPreviaEmAndamento) return;
        leituraPreviaEmAndamento = true;
        gravarValor(KEY_FORCAR_SHOW_100, '0');

        try {
            const path = window.location.pathname || '';
            const charAtual = obterCharAtualInteracao(document, window.location.href) || 'default';
            const resumoExistente = lerResumoListaRelacoes();

            if (resumoExistente && resumoExistente.charId === charAtual && resumoExistente.totalChars > 0) {
                if (!localStorage.getItem('popmundo_interacao_total_geral')) {
                    localStorage.setItem('popmundo_interacao_total_geral', String(resumoExistente.totalChars));
                }
                atualizarJanelaStatusInteracao();
                return;
            }

            const itensDiretos = extrairItensRelacoesDaTabela(document, charAtual);
            if (itensDiretos.length > 0) {
                const resumoDireto = calcularTotaisPorItens(itensDiretos, charAtual);
                salvarResumoListaRelacoes(resumoDireto);
                if (!localStorage.getItem('popmundo_interacao_total_geral')) {
                    localStorage.setItem('popmundo_interacao_total_geral', String(resumoDireto.totalChars));
                }
                atualizarJanelaStatusInteracao();
            }

            let urlRelacoes = encontrarLinkMenuRelacionamentos(document);

            if (!urlRelacoes && path.includes('/Character/Relations/')) {
                urlRelacoes = window.location.href;
            }

            if (!urlRelacoes) {
                const ehPaginaPersonagem = /\/World\/Popmundo\.aspx\/Character\/\d+/i.test(path) || /\/World\/Popmundo\.aspx\/Character$/i.test(path);
                const urlBaseChar = ehPaginaPersonagem ? window.location.href : encontrarLinkMenuPersonagem(document);
                if (urlBaseChar) {
                    atualizarJanelaStatusInteracao('Lendo páginas de relacionamentos...');
                    const htmlChar = await buscarPaginaBackground(urlBaseChar);
                    const docChar = parseHTML(htmlChar);
                    obterCharAtualInteracao(docChar, urlBaseChar);
                    urlRelacoes = encontrarLinkMenuRelacionamentos(docChar);
                }
            }

            if (urlRelacoes) {
                await lerTodasPaginasRelacoesEmSegundoPlano(urlRelacoes);
                if (!path.includes('/Character/Relations/')) {
                    window.location.href = urlRelacoes;
                }
            }
        } catch (err) {
            atualizarJanelaStatusInteracao();
        } finally {
            leituraPreviaEmAndamento = false;
        }
    }

    function extrairContatosDaPaginaRelacoes(docRoot, baseUrl) {
        const root = docRoot || document;
        const base = baseUrl || window.location.href;
        const contatos = [];
        const vistos = new Set();

        root.querySelectorAll('a[href]').forEach(a => {
            const hrefRaw = a.getAttribute('href') || '';
            if (!hrefRaw.includes('/Interact/Details/')) return;

            let urlAbsoluta;
            try {
                urlAbsoluta = new URL(hrefRaw, base).href;
            } catch (e) {
                return;
            }

            const charUrl = urlAbsoluta.replace('/Interact/Details/', '/Character/');
            const mId = charUrl.match(/\/Character\/(\d+)(?:$|[?#])/i);
            const id = mId && mId[1] ? Number(mId[1]) : 0;
            if (!id || vistos.has(id)) return;
            vistos.add(id);

            let nome = '';
            const tr = a.closest('tr');
            if (tr) {
                const linkNome = Array.from(tr.querySelectorAll('a[href*="/Character/"]')).find(
                    l => !/\/Character\/Relations\//i.test(l.getAttribute('href') || '') && !/\/Interact\//i.test(l.getAttribute('href') || '')
                );
                if (linkNome) nome = limparTexto(linkNome);
            }

            contatos.push({ id, charUrl, nome });
        });

        return contatos;
    }

    function getInteracoesDisponiveis(docRoot) {
        const root = docRoot || document;
        const result = [];
        root.querySelectorAll('#ctl00_cphTopColumn_ctl00_ddlInteractionTypes option').forEach(o => {
            if (String(o.value) === '0') return;
            result.push(String(o.value));
        });
        return result;
    }

    function getIdLocalInteracao(docRoot) {
        const root = docRoot || document;
        let result = 0;
        root.querySelectorAll('.characterPresentation a[href*="/World/Popmundo.aspx/Locale/"]').forEach(a => {
            const href = a.getAttribute('href') || '';
            const m = href.match(/\/Locale\/(\d+)/i);
            if (m && m[1]) result = Number(m[1]);
        });
        return result;
    }

    function getNomeLocalInteracao(docRoot) {
        const root = docRoot || document;
        let result = '';
        root.querySelectorAll('.characterPresentation a[href*="/World/Popmundo.aspx/Locale/"]').forEach(a => {
            result = limparTexto(a);
        });
        return result;
    }

    function getIdCidadeInteracao(docRoot) {
        const root = docRoot || document;
        let result = 0;
        root.querySelectorAll('.characterPresentation a[href*="/World/Popmundo.aspx/City/"]').forEach(a => {
            const href = a.getAttribute('href') || '';
            const m = href.match(/\/City\/(\d+)/i);
            if (m && m[1]) result = Number(m[1]);
        });
        return result;
    }

    function extrairNomePersonagemDoPerfil(docRoot) {
        const h2 = docRoot.querySelector('.charPresBox h2');
        if (!h2) return '';
        let charName = '';
        h2.childNodes.forEach(n => {
            if (n.nodeType === Node.TEXT_NODE) charName += n.textContent;
        });
        return charName.trim();
    }

    function obterPaginaAtualRelacoes(docRoot) {
        const root = docRoot || document;
        let currentId = 1;
        root.querySelectorAll('select[id*="ddlPage"] option, select[name*="ddlPage"] option, select[id*="Page"] option, select[name*="Page"] option').forEach(o => {
            if (o.selected || o.getAttribute('selected') !== null) {
                currentId = o.value;
            }
        });
        return Number(currentId) || 1;
    }

    function obterProximaInteracaoChar(userId, docInteract) {
        const preference = obterPreferenciaCharInteracao(userId);
        const avaiableIntr = getInteracoesDisponiveis(docInteract);

        if (preference) {
            if (preference === 'skip') {
                return { id: -1, name: '' };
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

        return { id: -1, name: '' };
    }

    function registrarLogInteracao(data) {
        const tabelaOutput = document.getElementById('batutu-output');
        if (!tabelaOutput) return;
        const tr = document.createElement('tr');
        tr.className = logInteracaoIdx % 2 === 0 ? 'odd' : 'even';
        const td = document.createElement('td');
        td.innerHTML = data;
        tr.appendChild(td);
        tabelaOutput.appendChild(tr);
        logInteracaoIdx++;
    }

    async function interagirComContatoViaFetch(contato, myCityId) {
        const id = contato.id;
        const preferenciaInicial = obterPreferenciaCharInteracao(id);
        if (preferenciaInicial === 'skip') {
            registrarLogInteracao(`Pulando personagem <b>${contato.nome || `ID ${id}`}</b> (prioridade: pular).`);
            return;
        }

        await sleep(DELAY_INTERACAO_MS);
        if (execucaoAbortada) return;

        const perfilResp = await buscarPaginaComUrlBackground(contato.charUrl);
        const docPerfil = parseHTML(perfilResp.html);

        const charName = extrairNomePersonagemDoPerfil(docPerfil) || contato.nome || `ID ${id}`;
        const locId = getIdLocalInteracao(docPerfil);
        const locName = getNomeLocalInteracao(docPerfil);
        const targetCityId = getIdCidadeInteracao(docPerfil);

        if (isNaN(locId) || isNaN(id) || locId === 0 || targetCityId === 0) {
            return;
        }

        let respInteract = null;

        if (myCityId === targetCityId) {
            registrarLogInteracao(`Movendo para a localização: <b>${locName}</b>`);
            await sleep(DELAY_INTERACAO_MS);
            if (execucaoAbortada) return;

            const moveUrl = `${window.location.origin}/World/Popmundo.aspx/Locale/MoveToLocale/${locId}/${id}`;
            const moveResp = await buscarPaginaComUrlBackground(moveUrl);

            if (/\/Locale\//i.test(moveResp.urlFinal)) {
                registrarLogInteracao(`Não é possivel entrar no local: <b>${charName}</b>, tentando ligar...`);
                await sleep(DELAY_INTERACAO_MS);
                if (execucaoAbortada) return;

                respInteract = await buscarPaginaComUrlBackground(`${window.location.origin}/World/Popmundo.aspx/Interact/Phone/${id}`);
            } else if (/\/Interact\//i.test(moveResp.urlFinal)) {
                respInteract = moveResp;
            } else {
                await sleep(DELAY_INTERACAO_MS);
                if (execucaoAbortada) return;

                respInteract = await buscarPaginaComUrlBackground(`${window.location.origin}/World/Popmundo.aspx/Interact/${id}`);
            }
        } else {
            await sleep(DELAY_INTERACAO_MS);
            if (execucaoAbortada) return;

            respInteract = await buscarPaginaComUrlBackground(`${window.location.origin}/World/Popmundo.aspx/Interact/${id}`);
        }

        if (execucaoAbortada || !respInteract) return;

        for (let tentativa = 0; tentativa <= MAX_INTERACOES_POR_CHAR; tentativa++) {
            if (execucaoAbortada || !respInteract) return;

            const docInteract = parseHTML(respInteract.html);
            const isPhone = /\/Interact\/Phone\//i.test(respInteract.urlFinal);
            const hdrLinks = docInteract.querySelectorAll('#ctl00_cphTopColumn_ctl00_hdrPeopleInfo a');
            const nomeExibido = (hdrLinks.length > 1 ? limparTexto(hdrLinks[1]) : '') || charName;

            const itr = obterProximaInteracaoChar(id, docInteract);
            if (itr.id === -1) {
                registrarLogInteracao(`Personagem <b>${nomeExibido}</b> não tem nenhuma interação disponível.`);
                return;
            }

            if (tentativa >= MAX_INTERACOES_POR_CHAR) {
                return;
            }

            const ddl = docInteract.querySelector('#ctl00_cphTopColumn_ctl00_ddlInteractionTypes');
            const intrBtn = docInteract.querySelector('#ctl00_cphTopColumn_ctl00_btnInteract');
            const form = (intrBtn && intrBtn.closest('form')) || (ddl && ddl.closest('form')) || docInteract.querySelector('form');

            if (!ddl || !intrBtn || intrBtn.disabled || !form) {
                registrarLogInteracao(`Personagem <b>${nomeExibido}</b> não tem nenhuma interação disponível.`);
                return;
            }

            const nomeDdl = ddl.getAttribute('name') || ddl.id;
            const nomeBtn = intrBtn.getAttribute('name') || intrBtn.id;
            if (!nomeDdl || !nomeBtn) {
                registrarLogInteracao(`Não foi possível montar o envio da interação com <b>${nomeExibido}</b>.`);
                return;
            }

            registrarLogInteracao(`<b>${isPhone ? 'Ligando' : 'Interagindo'} ${itr.name} ${isPhone ? 'para' : 'com'} o personagem ${nomeExibido}</b>`);

            const valorBtn = intrBtn.getAttribute('value') || limparTexto(intrBtn) || 'Interact';
            const extras = {
                [nomeDdl]: String(itr.id),
                [nomeBtn]: valorBtn
            };

            const actionAttr = form.getAttribute('action');
            const postUrl = actionAttr ? new URL(actionAttr, respInteract.urlFinal).href : respInteract.urlFinal;
            const body = coletarDadosFormulario(docInteract, form, extras);

            await sleep(DELAY_INTERACAO_MS);
            if (execucaoAbortada) return;

            respInteract = await enviarFormularioBackground(postUrl, body);
        }
    }

    async function executarLoopInteracoesViaFetch() {
        if (execucaoInteracoesEmAndamento) return;

        execucaoInteracoesEmAndamento = true;
        execucaoAbortada = false;
        atualizarEstadoBotaoIniciarGui(true);

        try {
            let totalGeral = obterTotalGeralInteracao();
            if (!totalGeral) {
                const resumoBg = await lerTodasPaginasRelacoesEmSegundoPlano(window.location.href);
                totalGeral = resumoBg.totalChars;
            }

            iniciarInteracaoFlag(totalGeral);
            const myCityId = getIdCidadeInteracao(document);
            const totalPaginas = obterTotalPaginasDoDocumento(document);
            let paginaAtual = obterPaginaAtualRelacoes(document);
            let docPagina = document;
            let urlPagina = window.location.href;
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
                        await interagirComContatoViaFetch(contato, myCityId);
                    } catch (err) {
                        registrarLogInteracao(`Erro ao interagir com <b>${contato.nome || `ID ${contato.id}`}</b>: ${err.message}`);
                    }
                }

                if (execucaoAbortada || paginaAtual >= totalPaginas) {
                    break;
                }

                atualizarJanelaStatusInteracao(`Carregando pág. ${paginaAtual + 1}/${totalPaginas}...`);
                const proxima = await avancarPaginaRelacoesViaFetch(docPagina, paginaAtual, urlPagina);
                if (!proxima) {
                    break;
                }

                docPagina = proxima.doc;
                urlPagina = proxima.urlFinal;
                paginaAtual = proxima.paginaAtual;
            }

            if (execucaoAbortada) {
                atualizarJanelaStatusInteracao('Interação interrompida pelo usuário');
                registrarLogInteracao('<b>Interações interrompidas pelo usuário.</b>');
            } else {
                const totalFinal = Math.max(totalGeral, processados);
                salvarProgressoInteracao(totalFinal, totalFinal);
                atualizarJanelaStatusInteracao();
                pararInteracaoFlag();
                atualizarJanelaStatusInteracao('Script finalizado');
                alert('Script finalizado.');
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
        document.querySelectorAll('#ctl00_cphTopColumn_ctl00_ddlInteractionTypes option').forEach(o => {
            const val = o.value;
            const atualHtml = o.innerHTML;
            if (!atualHtml.startsWith(`[${val}] `)) {
                o.innerHTML = `[${val}] ${atualHtml}`;
            }
        });
    }

    function injetarGuiRelacoes() {
        if (document.getElementById('char-interacao-box-gui')) return;

        const ppmContent = document.getElementById('ppm-content');
        if (!ppmContent) return;

        const box = document.createElement('div');
        box.id = 'char-interacao-box-gui';
        box.className = 'box';

        const textoBotao = execucaoInteracoesEmAndamento
            ? '<button type="button" id="interact-script-start" class="round" disabled>Script em execução, aguarde ou clique em "Parar interações"...</button>'
            : '<button type="button" id="interact-script-start" class="round">Iniciar</button>';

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

        const theadRow = document.querySelector('.data thead tr');
        if (theadRow && !theadRow.querySelector('.th-prioridade-interacao')) {
            const th = document.createElement('th');
            th.className = 'th-prioridade-interacao';
            th.textContent = 'Prioridade';
            theadRow.appendChild(th);
        }

        ppmContent.prepend(box);

        document.querySelectorAll('.data tbody tr').forEach(elem => {
            if (elem.querySelector('select.interaction-type')) return;
            let id = 0;
            elem.querySelectorAll('a[href*="/Character/"]').forEach(a => {
                const href = a.getAttribute('href') || '';
                if (/\/Character\/Relations\//i.test(href)) return;
                const m = href.match(/\/Character\/(\d+)(?:$|[?#])/i);
                if (m && m[1]) {
                    id = Number(m[1]);
                }
            });

            if (id !== 0) {
                const selectedIteration = obterPreferenciaCharInteracao(id);
                let options = '';
                for (const opt in INTERACOES_POPMUNDO) {
                    const labelOpt = rotuloPrioridade(opt) || opt;
                    options += `<option value="${opt}" ${selectedIteration === opt ? 'selected' : ''}>${labelOpt}</option>`;
                }
                options += `<option value="skip" ${selectedIteration === 'skip' ? 'selected' : ''}>pular</option>`;
                const td = document.createElement('td');
                td.innerHTML = `<select data-id="${id}" class="interaction-type round">${options}</select>`;
                elem.appendChild(td);
            }
        });

        const charAtual = obterCharAtualInteracao(document, window.location.href) || 'default';
        const itensTabelaAtual = extrairItensRelacoesDaTabela(document, charAtual);
        const resumoExistente = lerResumoListaRelacoes();
        if (itensTabelaAtual.length > 0 && (!resumoExistente || resumoExistente.charId !== charAtual)) {
            salvarResumoListaRelacoes(calcularTotaisPorItens(itensTabelaAtual, charAtual));
        }

        document.querySelectorAll('select.interaction-type').forEach(sel => {
            sel.addEventListener('change', event => {
                const targetSel = event.target;
                const uid = Number(targetSel.getAttribute('data-id'));
                const idCharAtual = obterCharAtualInteracao(document, window.location.href) || 'default';
                gravarPreferenciaCharInteracao(uid, targetSel.value, idCharAtual);

                const resumoSalvo = lerResumoListaRelacoes();
                const idsBase = (resumoSalvo && resumoSalvo.charId === idCharAtual && resumoSalvo.idsChars.length > 0)
                    ? resumoSalvo.idsChars
                    : extrairIdsCharsDaTabela(document);

                if (uid && !idsBase.includes(uid)) {
                    idsBase.push(uid);
                }

                salvarResumoListaRelacoes(calcularTotaisPorIds(idsBase, idCharAtual));
                atualizarJanelaStatusInteracao();
            });
        });

        atualizarJanelaStatusInteracao();
    }

    function rodarFluxoPaginaRelacoes() {
        veioDaPaginaRelacoes = true;
        instalarControleSaidaRelacoes();
        obterCharAtualInteracao(document, window.location.href);

        // Limpa eventual flag órfã de execuções antigas após recarregamento da página
        if (!execucaoInteracoesEmAndamento && isInteracaoIniciada()) {
            pararInteracaoFlag();
        }

        injetarGuiRelacoes();
        atualizarEstadoBotaoPararInteracoes();

        const btnStart = document.getElementById('interact-script-start');
        if (btnStart) {
            btnStart.addEventListener('click', () => {
                executarLoopInteracoesViaFetch();
            });
        }
    }

    function inicializarMotorInteracaoSeNecessario() {
        if (inicializarMotorInteracaoRodou) return;
        inicializarMotorInteracaoRodou = true;

        instalarControleSaidaRelacoes();
        const path = window.location.pathname || '';
        obterCharAtualInteracao(document, window.location.href);

        if (path.includes('/Character/Relations/')) {
            rodarFluxoPaginaRelacoes();
        } else if (path.includes('/Interact/')) {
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
        gravarValor(KEY_AUTO_RELACOES, '0');
        gravarValor(KEY_FORCAR_SHOW_100, '0');
        const boxGui = document.getElementById('char-interacao-box-gui');
        if (boxGui) boxGui.remove();
        removerJanelaStatusInteracaoDireita();
    }

    function iniciar() {
        const alvoMontagem = document.body || document.documentElement;
        if (!alvoMontagem) return;

        const pathnameAtual = window.location.pathname || '';
        if (window.parent && window.parent !== window) return;

        if (ehRotaRelacoes(pathnameAtual)) {
            veioDaPaginaRelacoes = true;
            instalarControleSaidaRelacoes();
        } else if (veioDaPaginaRelacoes) {
            fecharCharInteracaoStandalone();
            return;
        }

        criarPainelCharInteracao(alvoMontagem);

        if (!ehRotaRelacoes(pathnameAtual) && !isInteracaoIniciada()) {
            iniciarLeituraPreviaENavegar();
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', iniciar);
    } else {
        iniciar();
    }
})();
