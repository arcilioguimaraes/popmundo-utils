import { sleep, parseHTML } from '../core/dom.js';
import { criarJanelaModuloDireita } from '../core/window.js';
import { tUtils, fmtUtils } from '../core/i18n.js';

// =========================================================================
// MÓDULO ISOLADO 4: Cia - Manutenção da companhia (janela própria à direita)
// =========================================================================
export function criarModuloManutencaoCompanhia() {
    const COOLDOWN_MS = 1500;
    const CACHE_PREFIX = 'popmundo_utils_cia_manutencao_resumo_v1:';
    const ID_JANELA_MODULO = 'popmundo-modulo-cia-manutencao';

    let reparoCompanhiaRodando = false;
    let pararReparoCompanhia = false;
    let instanciaAtiva = null;

    function limparTextoLocal(el) {
        return el ? el.textContent.replace(/\s+/g, ' ').trim() : '';
    }

    function obterChavePersonagemAtual() {
        const linkChar = document.querySelector('a[href*="/World/Popmundo.aspx/Character/"]');
        const href = linkChar ? (linkChar.getAttribute('href') || '') : '';
        const match = href.match(/\/Character\/(\d+)(?:[/?#]|$)/i);
        const charId = match && match[1] ? match[1] : 'default';
        return `${CACHE_PREFIX}${window.location.origin}:${charId}`;
    }

    function lerResumoSalvo() {
        try {
            const raw = localStorage.getItem(obterChavePersonagemAtual());
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            if (
                parsed &&
                typeof parsed.totalCompanhias === 'number' &&
                typeof parsed.totalLocais === 'number'
            ) {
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
        } catch (_) {}
    }

    function ehPaginaLogin(doc, htmlTexto = '') {
        if (!doc) return false;

        const temAreaAutenticada = Boolean(
            doc.querySelector('#ppm-content, #ctl00_cphLeftColumn, #ppm-sidemenu')
        );
        if (temAreaAutenticada) return false;

        const temFormLogin = Boolean(
            doc.querySelector('form[action*="login" i], input[id*="txtPassword"], input[name*="txtPassword"], input[id*="Login"]')
        );
        const titulo = limparTextoLocal(doc.querySelector('title')).toLowerCase();
        const urlPareceLogin = /login|signin|logon/i.test(String(doc.location?.href || ''));

        return temFormLogin || urlPareceLogin || (/login|entrar/.test(titulo) && /senha|password/.test(htmlTexto.toLowerCase()));
    }

    function extrairMensagemErro(doc) {
        if (!doc) return '';
        const seletoresErro = [
            '.validation-summary-errors',
            '[id*="ValidationSummary"]',
            '.error',
            '.alert-danger',
            '.validationMessage',
            '.ppm-error'
        ];
        for (const sel of seletoresErro) {
            const el = doc.querySelector(sel);
            if (el) {
                const txt = limparTextoLocal(el);
                if (txt && txt.length > 1) return txt;
            }
        }
        return '';
    }

    function botaoDisponivel(btn) {
        if (!btn) return false;
        if (btn.disabled) return false;
        const ariaDisabled = String(btn.getAttribute('aria-disabled') || '').toLowerCase();
        if (ariaDisabled === 'true') return false;
        const cls = String(btn.className || '').toLowerCase();
        if (/\bdisabled\b/.test(cls)) return false;
        return true;
    }

    function coletarDadosFormulario(doc, form, botaoAtivo) {
        const body = new URLSearchParams();
        const campos = form.querySelectorAll('input, select, textarea');

        campos.forEach(el => {
            const nome = el.getAttribute('name');
            if (!nome) return;
            if (el.disabled) return;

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
                body.set(nome, el.value ?? '');
            }
        });

        if (botaoAtivo) {
            const nomeBotao = botaoAtivo.getAttribute('name') || botaoAtivo.getAttribute('id');
            const valorBotao = botaoAtivo.getAttribute('value') || 'Repair Locales';
            const tipoBotao = String(botaoAtivo.getAttribute('type') || '').toLowerCase();

            if (nomeBotao) {
                body.set(nomeBotao, valorBotao);
                if (tipoBotao === 'image') {
                    body.set(`${nomeBotao}.x`, '1');
                    body.set(`${nomeBotao}.y`, '1');
                }
            }
        }

        return body;
    }

    async function buscarPaginaBackground(url) {
        const urlAbsoluta = new URL(url, window.location.origin).href;
        const res = await fetch(urlAbsoluta, { credentials: 'include' });
        if (!res.ok) {
            throw new Error(fmtUtils('Falha ao abrir página (HTTP {status})', 'Failed to open page (HTTP {status})', { status: res.status }));
        }
        const html = await res.text();
        const doc = parseHTML(html);
        if (ehPaginaLogin(doc, html)) {
            throw new Error(tUtils('Sessão expirada ou redirecionada para login.', 'Session expired or redirected to login.'));
        }
        return html;
    }

    async function enviarFormularioBackground(url, body) {
        const urlAbsoluta = new URL(url, window.location.origin).href;
        const res = await fetch(urlAbsoluta, {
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
        const html = await res.text();
        const doc = parseHTML(html);
        if (ehPaginaLogin(doc, html)) {
            throw new Error(tUtils('Sessão expirada ou redirecionada para login ao enviar o reparo.', 'Session expired or redirected to login while submitting repair.'));
        }
        return html;
    }

    function extrairIdsCompanhias(doc) {
        const root = doc || document;
        const ids = new Set();
        root.querySelectorAll('a[href*="/Company/"]').forEach(a => {
            if (a.closest('#ppm-sidemenu, nav, header, footer')) return;
            const href = a.getAttribute('href') || '';
            const m = href.match(/\/Company\/(\d+)(?:[/?#]|$)/i);
            if (m && m[1]) {
                ids.add(m[1]);
            }
        });
        return [...ids];
    }

    function contarLocaisNaPagina(doc) {
        if (!doc) return 0;
        const escopo = doc.querySelector('#ctl00_cphLeftColumn, #ppm-content') || doc.body;
        if (!escopo) return 0;

        const linksLocais = Array.from(escopo.querySelectorAll('a[href*="/Locale/"]')).filter(a => {
            if (a.closest('#ppm-sidemenu, #ctl00_cphRightColumn, .rightColumn')) return false;
            return /\/Locale\/\d+(?:[/?#]|$)/i.test(a.getAttribute('href') || '');
        });

        if (linksLocais.length > 0) {
            const idsUnicos = new Set();
            linksLocais.forEach(a => {
                const m = (a.getAttribute('href') || '').match(/\/Locale\/\d+(?:[/?#]|$)/i);
                if (m && m[1]) {
                    idsUnicos.add(m[1]);
                } else {
                    idsUnicos.add(a.getAttribute('href'));
                }
            });
            return idsUnicos.size;
        }

        const linhasDados = Array.from(escopo.querySelectorAll('table.data tr')).filter(tr => {
            const temTd = tr.querySelectorAll('td').length > 0;
            const ehCabecalho = tr.querySelectorAll('th').length > 0;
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

        const porRotulo = candidatos.find(el => {
            const rotulo = `${el.getAttribute('value') || ''} ${el.getAttribute('alt') || ''} ${el.getAttribute('title') || ''} ${el.textContent || ''}`.trim();
            return padroesTexto.some(rx => rx.test(rotulo));
        });
        if (porRotulo) return porRotulo;

        return (
            doc.querySelector('input[id*="btnRepair"][type="submit"], input[name*="btnRepair"][type="submit"], button[id*="btnRepair"]') ||
            doc.querySelector('input[type="submit"][value*="Repair" i]') ||
            null
        );
    }

    function montar(opcoes = {}) {
        if (instanciaAtiva && typeof instanciaAtiva.desmontar === 'function') {
            instanciaAtiva.desmontar();
        }

        const janelaShell = criarJanelaModuloDireita(
            ID_JANELA_MODULO,
            tUtils('Cia - Manutenção da companhia', 'Corp - Company maintenance'),
            '#f59e0b',
            () => {
                if (instanciaAtiva) instanciaAtiva.desmontar();
                if (typeof opcoes.onFechar === 'function') opcoes.onFechar();
            }
        );
        if (!janelaShell) return null;

        const corpo = document.createElement('div');

        const statusBox = document.createElement('div');
        statusBox.textContent = tUtils('Pronto para reparar locais em plano de fundo.', 'Ready to repair locales in the background.');
        statusBox.style.cssText = [
            'background:#232836',
            'border:1px solid #394157',
            'border-left:3px solid #f59e0b',
            'border-radius:7px',
            'padding:6px 9px',
            'margin-bottom:8px',
            'font-size:11px',
            'font-weight:600',
            'color:#ffffff'
        ].join(';');

        const baloesWrap = document.createElement('div');
        baloesWrap.style.cssText = [
            'display:grid',
            'grid-template-columns:1fr 1fr',
            'gap:8px',
            'margin-bottom:10px'
        ].join(';');

        function criarBalaoResumo(rotulo, corBorda, corFundo, corValor) {
            const balao = document.createElement('div');
            balao.style.cssText = [
                `background:${corFundo}`,
                `border:1px solid ${corBorda}`,
                'border-radius:8px',
                'padding:7px 8px',
                'text-align:center'
            ].join(';');

            const valorEl = document.createElement('strong');
            valorEl.textContent = '…';
            valorEl.style.cssText = [
                'display:block',
                'font-size:14px',
                'font-weight:700',
                `color:${corValor}`,
                'line-height:1.2'
            ].join(';');

            const labelEl = document.createElement('span');
            labelEl.textContent = rotulo;
            labelEl.style.cssText = [
                'display:block',
                'margin-top:2px',
                'font-size:10px',
                'font-weight:600',
                'color:#e5e7eb'
            ].join(';');

            balao.appendChild(valorEl);
            balao.appendChild(labelEl);
            return { balao, valorEl };
        }

        const balaoCompanhias = criarBalaoResumo(
            tUtils('Companhias', 'Companies'),
            'rgba(245, 158, 11, 0.55)',
            'rgba(120, 53, 15, 0.25)',
            '#fbbf24'
        );
        const balaoLocais = criarBalaoResumo(
            tUtils('Locais', 'Locales'),
            'rgba(56, 189, 248, 0.55)',
            'rgba(12, 74, 110, 0.25)',
            '#7dd3fc'
        );

        baloesWrap.appendChild(balaoCompanhias.balao);
        baloesWrap.appendChild(balaoLocais.balao);

        function atualizarBaloes(totalCompanhias, totalLocais) {
            balaoCompanhias.valorEl.textContent = totalCompanhias === null ? '…' : String(totalCompanhias);
            balaoLocais.valorEl.textContent = totalLocais === null ? '…' : String(totalLocais);
        }

        const btnReparar = document.createElement('button');
        btnReparar.className = 'pmu-primary-action-btn';
        btnReparar.type = 'button';
        btnReparar.textContent = tUtils('Reparar todos os locais', 'Repair all locales');
        btnReparar.style.cssText = [
            'width:100%',
            'padding:7px 10px',
            'cursor:pointer',
            'background:#b45309',
            'color:#fffbeb',
            'border:1px solid #f59e0b',
            'border-radius:7px',
            'font-size:12px',
            'font-weight:700',
            'margin-bottom:8px'
        ].join(';');

        const logArea = document.createElement('textarea');
        logArea.readOnly = true;
        logArea.placeholder = tUtils('Log das companhias e locais em plano de fundo...', 'Background companies and locales log...');
        logArea.style.cssText = [
            'width:100%',
            'height:95px',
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
            'color:#9ca3af',
            'letter-spacing:0.3px'
        ].join(';');

        function registrarLog(texto) {
            logArea.value += `${texto}\n`;
            logArea.scrollTop = logArea.scrollHeight;
        }

        function aplicarEstiloBotaoReparar(rodando) {
            if (rodando) {
                btnReparar.textContent = tUtils('Parar reparo', 'Stop repair');
                btnReparar.style.background = '#991b1b';
                btnReparar.style.color = '#fef2f2';
                btnReparar.style.borderColor = '#ef4444';
            } else {
                btnReparar.textContent = tUtils('Reparar todos os locais', 'Repair all locales');
                btnReparar.style.background = '#b45309';
                btnReparar.style.color = '#fffbeb';
                btnReparar.style.borderColor = '#f59e0b';
            }
        }

        async function obterListaCompanhias() {
            const linkEscolha = document.querySelector('a[href*="/World/Popmundo.aspx/ChooseCompany"]');
            const urlEscolha = linkEscolha && linkEscolha.href
                ? linkEscolha.href
                : new URL('/World/Popmundo.aspx/ChooseCompany', window.location.origin).href;

            registrarLog(tUtils('Buscando lista de companhias em segundo plano...', 'Fetching company list in background...'));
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
                    } catch (_) {}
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
            registrarLog(fmtUtils('Companhia {id}: verificando Locais...', 'Company {id}: checking Locales...', { id: companyId }));
            const html = await buscarPaginaBackground(urlLocales);
            const doc = parseHTML(html);

            const qtdLocais = contarLocaisNaPagina(doc);
            const botao = encontrarBotaoRepararLocais(doc);
            if (!botao) {
                registrarLog(fmtUtils('Companhia {id} ({qtd} local(is)): nenhum local precisa de reparo.', 'Company {id} ({qtd} locale(s)): no locale needs repair.', { id: companyId, qtd: qtdLocais }));
                return { reparado: false, qtdLocais };
            }

            if (!botaoDisponivel(botao)) {
                registrarLog(fmtUtils('Companhia {id} ({qtd} local(is)): botão de reparo indisponível/desabilitado.', 'Company {id} ({qtd} locale(s)): repair button unavailable/disabled.', { id: companyId, qtd: qtdLocais }));
                return { reparado: false, qtdLocais };
            }

            const form = botao.closest('form') || doc.querySelector('form');
            if (!form) {
                registrarLog(fmtUtils('Companhia {id}: formulário de reparo não encontrado.', 'Company {id}: repair form not found.', { id: companyId }));
                return { reparado: false, qtdLocais };
            }

            const nomeBotao = botao.getAttribute('name') || botao.getAttribute('id');
            if (!nomeBotao) {
                registrarLog(fmtUtils('Companhia {id}: nome do botão de reparo ausente.', 'Company {id}: repair button name missing.', { id: companyId }));
                return { reparado: false, qtdLocais };
            }

            const body = coletarDadosFormulario(doc, form, botao);
            await sleep(COOLDOWN_MS);

            const postHtml = await enviarFormularioBackground(urlLocales, body);
            const postDoc = parseHTML(postHtml);

            const erroPosPost = extrairMensagemErro(postDoc);
            if (erroPosPost) {
                registrarLog(fmtUtils('Companhia {id}: aviso/erro após envio — {err}', 'Company {id}: warning/error after submit — {err}', { id: companyId, err: erroPosPost }));
                return { reparado: false, qtdLocais };
            }

            const botaoPosPost = encontrarBotaoRepararLocais(postDoc);
            if (botaoPosPost && botaoDisponivel(botaoPosPost)) {
                registrarLog(fmtUtils('Companhia {id}: reparo pode não ter sido concluído.', 'Company {id}: repair may not have completed.', { id: companyId }));
                return { reparado: false, qtdLocais };
            }

            registrarLog(fmtUtils('Companhia {id}: todos os locais reparados!', 'Company {id}: all locales repaired!', { id: companyId }));
            return { reparado: true, qtdLocais };
        }

        btnReparar.onclick = async () => {
            if (reparoCompanhiaRodando) {
                pararReparoCompanhia = true;
                statusBox.textContent = tUtils('Parando após a companhia atual...', 'Stopping after current company...');
                registrarLog(tUtils('Parada solicitada pelo usuário.', 'Stop requested by user.'));
                return;
            }

            reparoCompanhiaRodando = true;
            pararReparoCompanhia = false;
            aplicarEstiloBotaoReparar(true);
            logArea.value = '';

            let reparados = 0;
            let ignoradosOuErros = 0;
            let totalLocaisAcumulado = 0;

            try {
                const ids = await obterListaCompanhias();
                atualizarBaloes(ids.length, null);

                if (!ids.length) {
                    atualizarBaloes(0, 0);
                    salvarResumo(0, 0);
                    statusBox.textContent = tUtils('Nenhuma companhia encontrada.', 'No companies found.');
                    registrarLog(tUtils('Nenhuma companhia encontrada.', 'No companies found.'));
                    return;
                }

                statusBox.textContent = fmtUtils('Companhias encontradas: {n}', 'Companies found: {n}', { n: ids.length });
                registrarLog(fmtUtils('Companhias encontradas: {n}', 'Companies found: {n}', { n: ids.length }));

                for (let i = 0; i < ids.length; i++) {
                    if (i > 0) {
                        await sleep(COOLDOWN_MS);
                    }

                    if (pararReparoCompanhia) {
                        registrarLog(tUtils('Processo interrompido pelo usuário.', 'Process stopped by user.'));
                        break;
                    }

                    const id = ids[i];
                    statusBox.textContent = fmtUtils('Companhia {cur}/{total} ({id})...', 'Company {cur}/{total} ({id})...', { cur: i + 1, total: ids.length, id });

                    try {
                        const resCia = await repararLocaisDaCompanhia(id);
                        totalLocaisAcumulado += resCia.qtdLocais || 0;
                        atualizarBaloes(ids.length, totalLocaisAcumulado);
                        if (resCia.reparado) reparados++;
                        else ignoradosOuErros++;
                    } catch (err) {
                        ignoradosOuErros++;
                        registrarLog(fmtUtils('Erro na companhia {id}: {msg}', 'Error in company {id}: {msg}', { id, msg: err.message }));
                    }
                }

                atualizarBaloes(ids.length, totalLocaisAcumulado);
                salvarResumo(ids.length, totalLocaisAcumulado);
                const resumo = fmtUtils(
                    'Concluído. Reparados: {rep} | Sem reparo/Erros: {ign}.',
                    'Finished. Repaired: {rep} | No repair/Errors: {ign}.',
                    { rep: reparados, ign: ignoradosOuErros }
                );
                statusBox.textContent = resumo;
                registrarLog(resumo);
            } catch (err) {
                statusBox.textContent = fmtUtils('Erro: {msg}', 'Error: {msg}', { msg: err.message });
                registrarLog(fmtUtils('Falha geral: {msg}', 'General failure: {msg}', { msg: err.message }));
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
        if (instanciaAtiva && typeof instanciaAtiva.desmontar === 'function') {
            instanciaAtiva.desmontar();
        }
    }

    return {
        id: 'cia-manutencao-companhia',
        get nome() {
            return tUtils('Cia - Manutenção da companhia', 'Corp - Company maintenance');
        },
        get descricao() {
            return tUtils(
                'Percorre todas as companhias do personagem em segundo plano e repara automaticamente os locais que precisam de manutenção.',
                'Iterates through all character companies in the background and automatically repairs locales that need maintenance.'
            );
        },
        corDestaque: '#f59e0b',
        montar,
        desmontar
    };
}
