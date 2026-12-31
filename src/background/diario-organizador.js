import { lerModoVisualModulo } from '../core/storage.js';
import { tUtils } from '../core/i18n.js';

// =========================================================================
// MÓDULO ISOLADO 8: Organizador do Diário do Personagem (oculto na caixa de seleção;
// funciona silenciosamente em segundo plano enquanto o Popmundo Utils estiver ativo)
// Reorganiza a visão geral do personagem no modo adaptado em 3 caixas nativas:
// 1) "Registros do diário" (até 15 entradas não-interação exatas do /Character/Diary)
// 2) "Interações" (até 10 entradas de interação exatas do /Character/Diary)
// 3) "Atenção recente" (espelha "Atenção recente de amigos", somente no próprio char)
// =========================================================================
export const ModuloDiarioOrganizador = (() => {
    const LIMITE_REGISTROS = 15;
    const LIMITE_INTERACOES = 10;

    const BOX_INTERACOES_ID = 'pm-diary-box-interacoes';
    const BOX_OUTROS_ID = 'pm-diary-box-outros';
    const BOX_ATENCAO_ID = 'pm-diary-box-atencao';
    const DIARY_STYLE_ID = 'pm-diary-page-icons-style';
    const DIARY_ICON_CLASS = 'pm-diary-page-icon';
    const DIARY_ENTRY_CLASS = 'pm-diary-entry-has-icon';
    const DIARY_ALERT_CLASS = 'pm-diary-entry-alert';

    const DIARY_SVGS = {
        presente: '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="#dc2626" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/></svg>',
        dinheiro: '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="#15803d" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M15 9.5a3 2.2 0 0 0-3-1.8 3 2.2 0 0 0 0 4.3 3 2.2 0 0 1 0 4.3 3 2.2 0 0 1-3-1.8"/><path d="M12 6v12"/></svg>',
        habilidade: '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="#16a34a" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>',
        voo: '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="#0284c7" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/></svg>',
        aniversario: '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="#db2777" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21v-8a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8"/><path d="M4 16s.5-1 2-1 2.5 2 4 2 2.5-2 4-2 2.5 2 4 2 2-1 2-1"/><path d="M2 21h20"/><path d="M7 8v3"/><path d="M12 8v3"/><path d="M17 8v3"/><path d="M7 4h.01"/><path d="M12 4h.01"/><path d="M17 4h.01"/></svg>',
        musica: '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="#4f46e5" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>',
        aviso_foco: '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="#dc2626" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
        conquista: '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="#d97706" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>',
        show: '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="#9333ea" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/></svg>',
        troca: '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="#0d9488" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m16 3 4 4-4 4"/><path d="M20 7H4"/><path d="m8 21-4-4 4-4"/><path d="M4 17h16"/></svg>',
        encontro: '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="#ea580c" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="6.5"/><circle cx="12" cy="12" r="3"/><line x1="2" y1="5" x2="2" y2="19"/><line x1="22" y1="5" x2="22" y2="19"/></svg>',
        casamento: '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="#d97706" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="13" r="5"/><circle cx="15" cy="11" r="5"/></svg>',
        coracao: '<svg viewBox="0 0 24 24" width="11" height="11" fill="#e11d48" stroke="#be123c" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>'
    };

    const REGEX_TITULO_DIARIO = /entradas recentes no di[áa]rio|recent diary entries/i;
    const REGEX_TITULO_ATENCAO = /aten[çc][ãa]o recente de amigos|recent attention from friends/i;
    const REGEX_IGNORAR_BOX_DIARIO = /^(?:filtrar|filter|pesquisar|search|op[çc][õo]es|options|calend[áa]rio|calendar)$/i;

    // Padrões de interações sociais / telefone / SMS / atenção entre personagens (PT-BR e EN)
    const REGEX_EH_INTERACAO = new RegExp([
        'me ligou',
        'me ligar',
        'acabou de me ligar',
        'liga[çc][ãa]o rom[âa]ntica',
        'chamada rom[âa]ntica',
        'dizer que me ama',
        'desejar feliz anivers[áa]rio',
        'tomou em seus bra[çc]os',
        'tascou um beijo',
        'beijo daqueles',
        'maiores palavras do mundo',
        'que safadeza',
        'chama de lagartixa',
        'assim eu me apaixono',
        'fingindo ser',
        'n[ãa]o teve a menor gra[çc]a',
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
        'romantic (?:phone )?call',
        'loves? me',
        'wish(?:ed)? .*?happy birthday',
        'took me in (?:his|her|their) arms',
        'greatest words in the world',
        'passionate kiss',
        'called me pretending',
        'pretending to be',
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
        'gossiped',
        'passamos um tempo',
        'tempo muito gostoso',
        'contou alguns segredos',
        'confidenciou',
        'chegou em mim e perguntou',
        'aqueles dentinhos',
        'demos uma volta',
        'usou sua truta',
        'deu com uma truta',
        'cheirando a peixe',
        'divertido truque',
        'tirou um len[çc]o da minha orelha',
        'fun trick',
        'pulled a handkerchief',
        'spent .*? time together',
        'told .*? secrets',
        'shared some secrets',
        'hung out',
        'slapped .*? trout'
    ].join('|'), 'i');

    let emExecucao = false;
    let urlJaBuscadaDiary = '';
    let cacheDiaryHtml = null;
    let observerPaginaDiario = null;

    function estaNaPaginaVisaoGeralPersonagem() {
        return /^\/World\/Popmundo\.aspx\/Character(?:\/\d+)?(?:\/)?$/i.test(window.location.pathname || '');
    }

    function estaNaPaginaDiario() {
        return /^\/World\/Popmundo\.aspx\/Character\/Diary(?:\/\d+)?(?:\/)?$/i.test(window.location.pathname || '');
    }

    function lerModoPreferido() {
        return lerModoVisualModulo('diario-organizador');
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
            const mId = href.match(/\/Character\/(\d+)(?:\/|$|[?#])/i);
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
        if (/feliz anivers[áa]rio|happy birthday/i.test(t)) return 'aniversario';
        if (/liga[çc][ãa]o rom[âa]ntica|chamada rom[âa]ntica|romantic\s+(?:phone\s+)?call|dizer\s+que\s+me\s+ama|say\s+(?:he|she|they)\s+loves?\s+me|derrete\s+o\s+meu\s+cora[çc][ãa]o|melts\s+my\s+heart/i.test(t)) {
            return 'ligacao_romantica';
        }
        if (/trote|prank call|fingindo\s+ser|acabou\s+de\s+me\s+ligar|n[ãa]o\s+teve\s+a\s+menor\s+gra[çc]a|called\s+(?:me\s+)?pretending|pretending\s+to\s+be/i.test(t)) return 'trote';
        if (/agradec|thanked/i.test(t)) return 'agradecer';
        if (/segredos|secrets|confidenciou/i.test(t)) return 'segredos';
        if (/truta|trout/i.test(t)) return 'truta';
        if (/^(?:e\s+a[íi],|what's\s+up,)|me ligou|ligou para saber|called to check|called me/i.test(t)) {
            return 'saudacao_chamada';
        }
        return '';
    }

    function ehTextoInteracao(texto) {
        const limpo = limparTexto(texto);
        if (!limpo) return false;
        // Declaração pública, nomeação de itens/presentes, autógrafos e transferências pertencem a "Registros do diário"
        if (/^(?:\d{1,2}\/\d{1,2}\/\d{2,4}[,\s]+|\d{4}-\d{2}-\d{2}[,\s]+)?(?:\d{1,2}:\d{2}\s*:?\s*)?(?:atualiza[çc][ãa]o\s+de\s+declara[çc][ãa]o\s+p[úu]blica|public\s+statement\s+update)\s*:/i.test(limpo)) {
            return false;
        }
        if (/^(?:\d{1,2}\/\d{1,2}\/\d{2,4}[,\s]+|\d{4}-\d{2}-\d{2}[,\s]+)?(?:\d{1,2}:\d{2}\s*:?\s*)?(?:dei\s+um\s+nome\s+a|named\s+(?:my|a)|renamed)\b/i.test(limpo)) {
            return false;
        }
        if (/aut[óo]grafo|autograph|ofertou|offered|transferido|transferred/i.test(limpo)) {
            return false;
        }
        return REGEX_EH_INTERACAO.test(limpo);
    }

    function encontrarCaixasOriginais() {
        const ppmContent = document.getElementById('ppm-content') || document.body;
        if (!ppmContent) return { boxDiario: null, boxAtencao: null };

        const boxes = Array.from(ppmContent.querySelectorAll('.box')).filter(
            b => b.id !== BOX_INTERACOES_ID && b.id !== BOX_OUTROS_ID && b.id !== BOX_ATENCAO_ID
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

    function ehMeuPersonagem(boxAtencao = null) {
        const sidemenu = document.getElementById('ppm-sidemenu');
        if (sidemenu) {
            const links = Array.from(sidemenu.querySelectorAll('a[href]'));
            const temLinksProprios = links.some(a =>
                /\/Character\/(?:Diary|Focus|Improve)\/?(?:$|[?#])|\/User\/Settings/i.test(a.getAttribute('href') || '')
            );
            if (temLinksProprios) return true;
            return Boolean(boxAtencao);
        }
        return !document.querySelector('a[href*="/Character/Interact"], a[href*="/Character/OfferGift"]');
    }

    function extrairItensPaginaDiario(docDiary) {
        if (!docDiary) return [];
        const scope = docDiary.getElementById('ppm-content') || docDiary.body;
        if (!scope) return [];

        const boxes = Array.from(scope.querySelectorAll('.box'));
        const resultados = [];
        let qtdOutros = 0;
        let qtdInteracoes = 0;
        const atingiuLimites = () =>
            (qtdOutros >= LIMITE_REGISTROS && qtdInteracoes >= LIMITE_INTERACOES) || resultados.length >= 250;

        const adicionarCandidato = (htmlBruto, textoBruto, elRef = null) => {
            const texto = limparTexto(textoBruto);
            if (!texto || texto.length < 10 || texto.length > 550) return;
            if (/^(?:«|»|<|>|\d+|anterior|pr[óo]xima|previous|next|\s)+$/i.test(texto)) return;
            if (/^(?:p[áa]gina \d+|page \d+|nenhuma entrada|no diary entries)/i.test(texto)) return;

            const chave = normalizarChaveDedup(texto);
            if (!chave) return;

            const ehInteracao = ehTextoInteracao(texto);
            if (ehInteracao) qtdInteracoes += 1;
            else qtdOutros += 1;

            resultados.push({
                texto,
                html: htmlBruto,
                chave,
                charKeys: extrairChavesPersonagens(elRef),
                categoriaAcao: extrairCategoriaAcao(texto),
                ehInteracao,
                origem: 'diary'
            });
        };

        for (const box of boxes) {
            if (atingiuLimites()) break;
            if (
                box.classList.contains('charPresBox') ||
                box.querySelector('.characterPresentation, .idHolder')
            ) {
                continue;
            }
            const h2 = box.querySelector(':scope > h2, h2');
            const tituloBox = limparTexto(h2 ? h2.textContent : '');
            if (tituloBox && REGEX_IGNORAR_BOX_DIARIO.test(tituloBox)) continue;

            // 1. Lista (<ul><li>) — ignora <li> agrupador de dia que contém sublista
            const lis = Array.from(box.querySelectorAll('ul > li, ol > li')).filter(li => {
                if (li.closest('.pager, .pagination, [id*="Pager"]')) return false;
                if (li.querySelector('input, select, textarea, button, form')) return false;
                if (li.querySelector('ul, ol, li')) return false;
                return true;
            });

            if (lis.length > 0) {
                for (const li of lis) {
                    const clone = sanitizarFragmentoElemento(li);
                    adicionarCandidato(clone.innerHTML.trim(), clone.textContent, clone);
                    if (atingiuLimites()) break;
                }
                if (atingiuLimites()) break;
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
                for (const tr of trs) {
                    const tds = Array.from(tr.children).filter(c => c.tagName === 'TD');
                    if (tds.length === 0) continue;
                    if (tds.length >= 2) {
                        const dataTxt = limparTexto(tds[0].textContent);
                        const cloneMsg = sanitizarFragmentoElemento(tds[1]);
                        const msgHtml = cloneMsg.innerHTML.trim();
                        const msgTxt = limparTexto(cloneMsg.textContent);
                        if (!msgHtml) continue;
                        const prefixo = dataTxt ? `<span style="color:#485663;">${dataTxt}:</span> ` : '';
                        adicionarCandidato(`${prefixo}${msgHtml}`, `${dataTxt ? `${dataTxt}: ` : ''}${msgTxt}`, cloneMsg);
                    } else {
                        const clone = sanitizarFragmentoElemento(tds[0]);
                        adicionarCandidato(clone.innerHTML.trim(), clone.textContent, clone);
                    }
                    if (atingiuLimites()) break;
                }
                if (atingiuLimites()) break;
                continue;
            }

            // 3. Parágrafos (<p>) fora da apresentação do personagem
            const ps = Array.from(box.querySelectorAll('p')).filter(p => {
                if (p.closest('.pager, .pagination, [id*="Pager"], .charPresBox, .characterPresentation')) return false;
                if (p.querySelector('input, select, textarea, button, form')) return false;
                return true;
            });

            for (const p of ps) {
                const clone = sanitizarFragmentoElemento(p);
                adicionarCandidato(clone.innerHTML.trim(), clone.textContent, clone);
                if (atingiuLimites()) break;
            }
            if (atingiuLimites()) break;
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

    function montarListasSeparadas(itensDiario, itensOverviewDiario, itensAtencao) {
        const fonteDiario = Array.isArray(itensDiario) && itensDiario.length > 0
            ? itensDiario
            : (Array.isArray(itensOverviewDiario) ? itensOverviewDiario : []);

        const interacoesDiario = [];
        const outrosDiario = [];

        for (const item of fonteDiario) {
            if (item.ehInteracao) {
                if (interacoesDiario.length < LIMITE_INTERACOES) {
                    interacoesDiario.push(item);
                }
            } else if (outrosDiario.length < LIMITE_REGISTROS) {
                outrosDiario.push(item);
            }
            if (outrosDiario.length >= LIMITE_REGISTROS && interacoesDiario.length >= LIMITE_INTERACOES) {
                break;
            }
        }

        return {
            outros: outrosDiario,
            interacoes: interacoesDiario,
            atencao: Array.isArray(itensAtencao) ? itensAtencao : []
        };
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

        while (tmp.firstChild) {
            const node = tmp.firstChild;
            if (node.nodeType === 1) {
                if (node.tagName === 'BR') {
                    node.remove();
                    continue;
                }
                if (['SPAN', 'B', 'STRONG', 'SMALL', 'EM', 'TIME'].includes(node.tagName)) {
                    const txtNode = limparTexto(node.textContent);
                    if (/^(?:\d{1,2}\/\d{1,2}\/\d{2,4}(?:[,\s]+\d{1,2}:\d{2})?|\d{4}-\d{2}-\d{2}(?:[,\s]+\d{1,2}:\d{2})?|\d{1,2}:\d{2}):?$/i.test(txtNode)) {
                        node.remove();
                        continue;
                    }
                }
                break;
            }
            if (node.nodeType === 3) {
                const atualizado = node.nodeValue
                    .replace(/^\s*(?:\d{1,2}\/\d{1,2}\/\d{2,4}[,\s]*|\d{4}-\d{2}-\d{2}[,\s]*)?(?:\d{1,2}:\d{2}\s*:?)?\s*/i, '');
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

    function aplicarModoOriginal() {
        const { boxDiario, boxAtencao } = encontrarCaixasOriginais();
        const boxInter = document.getElementById(BOX_INTERACOES_ID);
        const boxOutros = document.getElementById(BOX_OUTROS_ID);
        const boxAtencaoOrg = document.getElementById(BOX_ATENCAO_ID);

        if (boxInter) boxInter.style.display = 'none';
        if (boxOutros) boxOutros.style.display = 'none';
        if (boxAtencaoOrg) boxAtencaoOrg.style.display = 'none';

        if (boxDiario) {
            boxDiario.style.display = '';
        }
        if (boxAtencao) {
            boxAtencao.style.display = '';
        }
    }

    function garantirCaixasOrganizadas(boxDiario) {
        let boxOutros = document.getElementById(BOX_OUTROS_ID);
        let boxInter = document.getElementById(BOX_INTERACOES_ID);
        let boxAtencaoOrg = document.getElementById(BOX_ATENCAO_ID);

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

        if (!boxAtencaoOrg) {
            boxAtencaoOrg = document.createElement('div');
            boxAtencaoOrg.id = BOX_ATENCAO_ID;
            boxAtencaoOrg.className = 'box';
            boxDiario.parentNode.insertBefore(boxAtencaoOrg, boxDiario);
        }

        return { boxInter, boxOutros, boxAtencaoOrg };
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
            const modeloLista = detectarEstruturaLista(boxDiario);
            const modeloAtencao = boxAtencao ? detectarEstruturaLista(boxAtencao) : modeloLista;
            const { boxInter, boxOutros, boxAtencaoOrg } = garantirCaixasOrganizadas(boxDiario);
            const ehProprio = ehMeuPersonagem(boxAtencao);
            const mostrarAtencao = ehProprio && Boolean(boxAtencao);

            boxDiario.style.display = 'none';
            if (boxAtencao) boxAtencao.style.display = 'none';
            boxOutros.style.display = '';
            boxInter.style.display = '';
            boxAtencaoOrg.style.display = mostrarAtencao ? '' : 'none';

            const itensOverview = extrairItensDeCaixaOverview(boxDiario);
            const itensAtencao = mostrarAtencao ? extrairItensDeCaixaOverview(boxAtencao, 'atencao') : [];

            const renderizarDiarioEInteracoes = (dados, carregandoTxt = '') => {
                preencherCaixaNativa(
                    boxOutros,
                    tUtils('Registros do diário', 'Diary entries'),
                    dados.outros,
                    modeloLista,
                    tUtils('Nenhum registro recente no diário.', 'No recent diary entries.'),
                    true,
                    carregandoTxt,
                    false
                );
                preencherCaixaNativa(
                    boxInter,
                    tUtils('Interações', 'Interactions'),
                    dados.interacoes,
                    modeloLista,
                    tUtils('Nenhuma interação recente encontrada.', 'No recent interactions found.'),
                    false,
                    carregandoTxt,
                    false
                );
            };

            // Renderização instantânea com o que já existe na tela
            const inicial = montarListasSeparadas(null, itensOverview, itensAtencao);
            const precisandoDiario = ehProprio && !(urlJaBuscadaDiary === descobrirUrlDiario() && cacheDiaryHtml);
            renderizarDiarioEInteracoes(
                inicial,
                precisandoDiario ? tUtils('(carregando...)', '(loading...)') : ''
            );

            if (mostrarAtencao) {
                preencherCaixaNativa(
                    boxAtencaoOrg,
                    tUtils('Atenção recente', 'Recent attention'),
                    inicial.atencao,
                    modeloAtencao,
                    tUtils('Nenhuma atenção recente encontrada.', 'No recent attention found.'),
                    false,
                    '',
                    false
                );
            }

            if (!ehProprio) return;

            // 1 única requisição em /Character/Diary para completar até 15 registros e 10 interações
            const itensDiarioCompleto = await buscarDiarioEmSegundoPlano();
            if (lerModoPreferido() === 'original') return;

            if (Array.isArray(itensDiarioCompleto) && itensDiarioCompleto.length > 0) {
                const completo = montarListasSeparadas(itensDiarioCompleto, itensOverview, itensAtencao);
                renderizarDiarioEInteracoes(completo, '');
            } else {
                // Remove indicador "(carregando...)" caso a requisição não traga itens adicionais
                renderizarDiarioEInteracoes(inicial, '');
            }
        } finally {
            emExecucao = false;
        }
    }

    function injetarEstilosPaginaDiario() {
        if (document.getElementById(DIARY_STYLE_ID)) return;
        const style = document.createElement('style');
        style.id = DIARY_STYLE_ID;
        style.textContent = `
            .${DIARY_ICON_CLASS} {
                display: none;
            }
            body.pm-utils-modo-adaptado .${DIARY_ENTRY_CLASS} {
                position: relative !important;
            }
            body.pm-utils-modo-adaptado .${DIARY_ICON_CLASS} {
                position: absolute;
                left: -14px;
                top: 2px;
                width: 11px;
                height: 11px;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                pointer-events: none;
            }
            body.pm-utils-modo-adaptado .pm-diary-list-padded {
                padding-left: 14px !important;
            }
            body.pm-utils-modo-adaptado .${DIARY_ALERT_CLASS} {
                background: linear-gradient(90deg, rgba(220, 38, 38, 0.08) 0%, rgba(220, 38, 38, 0.02) 85%, transparent 100%);
                border-left: 2px solid #dc2626;
                border-radius: 3px;
                padding: 1px 6px 1px 6px;
                margin-left: -8px;
                color: #991b1b;
                font-weight: 600;
            }
            body.pm-utils-modo-adaptado .${DIARY_ALERT_CLASS} > .${DIARY_ICON_CLASS} {
                left: -6px;
            }
            body.pm-utils-modo-adaptado .${DIARY_ICON_CLASS} svg {
                display: block;
            }
        `;
        document.head.appendChild(style);
    }

    function identificarIconeEntradaDiario(texto) {
        const t = limparTexto(texto);
        if (!t) return '';
        if (/\bsaco\.\.\.\s*focar\s+no\s+mesmo\s+objetivo\s+de\s+carreira\b|\bfocar\s+no\s+mesmo\s+objetivo\s+de\s+carreira\s+todo\s+o\s+tempo\s+[ée]\s+realmente\s+chato\b|same\s+career\s+focus\s+all\s+the\s+time\s+is\s+really\s+boring/i.test(t)) {
            return 'aviso_foco';
        }
        if (/\bganhei\s+uma\s+conquista\s*:|\b(?:earned|got|unlocked)\s+an?\s+achievement\s*:/i.test(t)) {
            return 'conquista';
        }
        if (/\bcom\s+joelhos\s+tremendo\s+e\s+m[ãa]os\s+suadas,\s*pedi\b.*?\bem\s+casamento|\bpedi\b.*?\bem\s+casamento|\bproposed\s+to\b|\basked\b.*?\bto\s+marry\b/i.test(t)) {
            return 'casamento';
        }
        if (/\bme\s+disse\s+as\s+maiores\s+palavras\s+do\s+mundo\b|\bera\s+tudo\s+o\s+que\s+eu\s+queria\s+ouvir\b|\btold\s+me\s+the\s+greatest\s+words\s+in\s+the\s+world\b|\beverything\s+i\s+wanted\s+to\s+hear\b/i.test(t)) {
            return 'coracao';
        }
        if (/\bfui\s+(?:a|ao|para)\b.*?\bpara\s+ter\s+um\s+encontro\s+com\b|\be\s+eu\s+terminamos\s+nosso\s+encontro\b|\bwent\s+to\b.*?\bfor\s+a\s+date\s+with\b|\band\s+i\s+(?:finished|ended)\s+our\s+.*?date\b/i.test(t)) {
            return 'encontro';
        }
        if (/\bme\s+deu\s+um\(?a\)?\s+presente\b|\bgave\s+me\s+a\s+.*?(?:present|gift)\b/i.test(t)) {
            return 'presente';
        }
        if (/\b(?:eu\s+dei|me\s+deu|deu)\s+[\d.,]+\s*m\$\b|\b(?:gave\s+me|i\s+gave)\s+[\d.,]+\s*(?:m\$|\$)/i.test(t)) {
            return 'dinheiro';
        }
        if (/\bme\s+vendeu\b|\bvendi\b.*?\bpara\b|\beu\s+dei\s+um\(?a\)?\b.*?\bpara\b|\bme\s+deu\s+um\(?a\)?\b|\bsold\b.*?\bto\b|\bsold\s+me\b|\bgave\s+me\s+an?\b|\bi\s+gave\s+an?\b.*?\bto\b/i.test(t)) {
            return 'troca';
        }
        if (/\bmelhorei\s+minhas\s+habilidades\s+em\b|\bimproved\s+my\s+skills\s+in\b/i.test(t)) {
            return 'habilidade';
        }
        if (
            /\bpeguei\s+um\s+voo\s+para\b|\bcheguei\s+no\s+aeroporto\s+de\b.*?\bdepois\s+de\s+uma\s+viagem\s+cansativa|\beu\s+deixei\s+a\s+cidade\s+com\b|\bcheguei\s+em\b.*?\bdepois\s+de\s+uma\s+viagem\s+agrad[áa]vel|\bboarded\s+a\s+flight\s+to\b|\barrived\s+at\s+the\s+airport\s+in\b|\bi\s+left\s+(?:the\s+)?city\s+with\b|\barrived\s+(?:at|in)\b.*?\bafter\s+a\s+pleasant\s+(?:trip|flight)/i.test(t)
        ) {
            return 'voo';
        }
        if (/o\s+tempo\s+passa,\s*o\s+tempo\s+voa.*?agora\s+eu\s+tenho\s+\d+\s+anos\s+de\s+idade|celebrei\s+meu\s+anivers[áa]rio\s+com\s+um\s+bolo\s+delicioso|time\s+flies.*?\bi\s+am\s+now\s+\d+\s+years\s+old|celebrated\s+my\s+birthday\s+with\s+a\s+delicious\s+cake/i.test(t)) {
            return 'aniversario';
        }
        if (/\bok,\s*[ée]\s+hora\s+do\s+show\b|\bfoi\s+para\s+sua\s+apresenta[çc][ãa]o\s+em\b|\bo\s+rider\s+para\s+o\s+show\b|\bacabou\s+o\s+show\s+em\b|\bok,\s*show\s*time\b|\btook\s+(?:to\s+)?the\s+stage\s+at\b|\bthe\s+rider\s+for\s+the\s+show\b|\bthe\s+show\s+(?:in|at)\b.*?\b(?:is\s+over|ended|finished)\b/i.test(t)) {
            return 'show';
        }
        if (/\bcomecei\s+uma\s+nova\s+m[úu]sica\s*:|\bdecidi\s+trabalhar\s+em\b.*?\ba\s+minha\s+nova\s+m[úu]sica|\btrabalhei\s+na\s+melodia\s+da\s+m[úu]sica\b|\bstarted\s+a\s+new\s+song\s*:|\bdecided\s+to\s+work\s+on\b.*?\bmy\s+new\s+song|\bworked\s+on\s+the\s+melody\s+of\b/i.test(t)) {
            return 'musica';
        }
        return '';
    }

    function aplicarIconesPaginaDiario() {
        if (!estaNaPaginaDiario() || lerModoPreferido() !== 'adaptada') return;
        injetarEstilosPaginaDiario();

        const ppmContent = document.getElementById('ppm-content');
        if (!ppmContent) return;

        const boxes = Array.from(ppmContent.querySelectorAll('.box')).filter(b => !b.classList.contains('pm-ba-ignore'));
        boxes.forEach(box => {
            const h2 = box.querySelector(':scope > h2, h2');
            const tituloBox = limparTexto(h2 ? h2.textContent : '');
            if (tituloBox && /navegar|filtrar|navigate|filter|op[çc][õo]es/i.test(tituloBox)) return;

            const lis = Array.from(box.querySelectorAll('ul > li, ol > li')).filter(li =>
                !li.closest('.pager, .pagination, [id*="Pager"]') &&
                !li.querySelector('ul, ol')
            );
            const candidatos = lis.length > 0
                ? lis
                : Array.from(box.querySelectorAll('p, div')).filter(el => {
                    if (el === box || el.closest('h2, .pager, .pagination')) return false;
                    if (el.querySelector('p, ul, ol, table, select, input, button')) return false;
                    return /^\d{1,2}:\d{2}\s*:/.test(limparTexto(el.textContent));
                });

            if (candidatos.length === 0) return;

            const boxRect = box.getBoundingClientRect();
            const primeiroRect = candidatos[0].getBoundingClientRect();
            const espacoEsq = primeiroRect.left - boxRect.left;
            if (espacoEsq >= 0 && espacoEsq < 12) {
                const containerLista = candidatos[0].parentElement;
                if (containerLista && containerLista !== box) {
                    containerLista.classList.add('pm-diary-list-padded');
                }
            }

            candidatos.forEach(el => {
                const tipo = identificarIconeEntradaDiario(el.textContent);
                const existente = el.querySelector(`:scope > .${DIARY_ICON_CLASS}`);
                if (!tipo) {
                    if (existente) existente.remove();
                    el.classList.remove(DIARY_ENTRY_CLASS);
                    el.classList.remove(DIARY_ALERT_CLASS);
                    return;
                }
                el.classList.add(DIARY_ENTRY_CLASS);
                el.classList.toggle(DIARY_ALERT_CLASS, tipo === 'aviso_foco');
                if (existente && existente.dataset.pmDiaryIcon === tipo) return;
                if (existente) existente.remove();

                const span = document.createElement('span');
                span.className = DIARY_ICON_CLASS;
                span.dataset.pmDiaryIcon = tipo;
                span.setAttribute('aria-hidden', 'true');
                span.innerHTML = DIARY_SVGS[tipo] || '';
                el.insertBefore(span, el.firstChild);
            });
        });
    }

    function observarPaginaDiario() {
        const ppmContent = document.getElementById('ppm-content');
        if (!ppmContent || observerPaginaDiario) return;
        let agendado = false;
        observerPaginaDiario = new MutationObserver(() => {
            if (agendado || lerModoPreferido() !== 'adaptada' || !estaNaPaginaDiario()) return;
            agendado = true;
            window.requestAnimationFrame(() => {
                agendado = false;
                aplicarIconesPaginaDiario();
            });
        });
        observerPaginaDiario.observe(ppmContent, { childList: true, subtree: true });
    }

    function pararObservarPaginaDiario() {
        if (observerPaginaDiario) {
            observerPaginaDiario.disconnect();
            observerPaginaDiario = null;
        }
    }

    function setModo(modo) {
        if (estaNaPaginaDiario()) {
            if (modo === 'adaptada') {
                aplicarIconesPaginaDiario();
                observarPaginaDiario();
            } else {
                pararObservarPaginaDiario();
            }
            return;
        }
        if (!estaNaPaginaVisaoGeralPersonagem()) return;
        if (modo === 'original') {
            aplicarModoOriginal();
        } else {
            organizar();
        }
    }

    function init() {
        if (!document.body) return;
        if (window.__PM_DIARY_ORGANIZER_LOADED__) return;
        window.__PM_DIARY_ORGANIZER_LOADED__ = true;

        if (estaNaPaginaDiario()) {
            injetarEstilosPaginaDiario();
            if (lerModoPreferido() === 'adaptada') {
                aplicarIconesPaginaDiario();
                observarPaginaDiario();
            }
            return;
        }
        organizar();
    }

    return {
        init,
        setModo
    };
})();
