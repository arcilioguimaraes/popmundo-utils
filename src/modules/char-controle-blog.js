import { lerStorage, salvarStorage } from '../core/storage.js';
import { sleep, parseHTML, limparTexto } from '../core/dom.js';
import { criarJanelaModuloDireita } from '../core/window.js';
import { tUtils, fmtUtils } from '../core/i18n.js';
import { fetchComFilaGlobal } from '../core/request-queue.js';

// =========================================================================
// MÓDULO ISOLADO 3: Char - Controle do Blog (janela própria à direita)
// =========================================================================
export function criarModuloControleBlog() {
    const ID_JANELA_MODULO = 'popmundo-modulo-char-controle-blog';
    const KEY_BLOG_TAB = 'popmundo_utils_blog_tab_v1';
    const KEY_BLOG_REL_CACHE_PREFIX = 'popmundo_utils_blog_rel_cache_v2_';
    const KEY_BLOG_UPDATES_PREFIX = 'popmundo_utils_blog_updates_v1_';
    const KEY_BLOG_UPDATES_KEYS = 'popmundo_utils_blog_updates_keys_v1';
    const KEY_BLOG_CHAR_MAP = 'popmundo_utils_blog_char_map_v1';
    const BLOG_REL_CACHE_TTL_MS = 15 * 60 * 1000;

    const BLOG_PATHS = {
        followers: '/World/Popmundo.aspx/Character/BlogFollowers',
        bookmarks: '/World/Popmundo.aspx/Character/Bookmarks',
        blog(characterId) {
            return `/World/Popmundo.aspx/Character/Blog/${characterId}`;
        }
    };

    const isBlogPage = /\/World\/Popmundo\.aspx\/Character\/Blog\/\d+/i.test(location.pathname);
    const blogOwnerId = Number(location.pathname.match(/\/Character\/Blog\/(\d+)/i)?.[1] || 0);

    let instanciaAtiva = null;
    let segundoPlanoInicializado = false;

    const blogState = {
        charKey: '',
        charName: '',
        followers: new Map(),
        bookmarks: new Map(),
        blogUrlCache: new Map(),
        loaded: false,
        loading: false,
        verifyingUpdates: false,
        refreshPromise: null,
        busyCharacterId: 0,
        activeTab: lerStorage(KEY_BLOG_TAB, 'followers') || 'followers',
        search: '',
        updatesData: null,
        frame: null,
        popupCharacterId: 0,
        popupCharacterName: '',
        popupAnchor: null,
        observer: null,
        observerTimer: null,
        isAnnotating: false,
        listenersInstalled: false,
        globalHandlers: null
    };

    function escapeHTML(str) {
        return String(str ?? '')
            .replace(/\s+/g, ' ')
            .trim()
            .replace(/&/g, '&amp;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
    }

    async function buscarPaginaBackground(url) {
        const res = await fetchComFilaGlobal(url, { credentials: 'include' }, { minGapMs: 850, retryOnRateLimit: true });
        if (!res.ok) {
            throw new Error(fmtUtils('Falha ao abrir página (HTTP {status})', 'Failed to open page (HTTP {status})', { status: res.status }));
        }
        return await res.text();
    }

    function normalizarTextoBlog(value) {
        let text = String(value || '')
            .replace(/İ/g, 'I')
            .replace(/ı/g, 'i')
            .toLowerCase()
            .trim();

        try {
            text = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        } catch (_) {}

        return text
            .replace(/ø/g, 'o')
            .replace(/[^a-z0-9]+/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
    }

    function extrairCharacterIdDeHrefBlog(href) {
        return Number(String(href || '').match(/\/Character\/(\d+)(?:[/?#]|$)/i)?.[1] || 0);
    }

    function extrairBlogIdDeHrefBlog(href) {
        return Number(String(href || '').match(/\/Character\/Blog\/(\d+)(?:[/?#]|$)/i)?.[1] || 0);
    }

    function obterEscopoPrincipal(documentObject) {
        return (
            documentObject.querySelector('#ctl00_cphLeftColumn') ||
            documentObject.querySelector('#ppm-content') ||
            documentObject.body
        );
    }

    function parseFollowersBlog(documentObject) {
        const followers = new Map();
        const scope = obterEscopoPrincipal(documentObject);
        let links = Array.from(scope.querySelectorAll('a[id*="repMain"][href*="/World/Popmundo.aspx/Character/"]'));

        if (!links.length) {
            links = Array.from(scope.querySelectorAll('table.data a[href*="/World/Popmundo.aspx/Character/"], .box a[href*="/World/Popmundo.aspx/Character/"]'))
                .filter(link => !/\/Character\/(?:Blog|Relations|Followers|Bookmarks)\//i.test(link.getAttribute('href') || ''));
        }

        links.forEach(link => {
            if (link.closest('#ppm-sidemenu, #ctl00_cphRightColumn, .rightColumn')) return;
            const id = extrairCharacterIdDeHrefBlog(link.getAttribute('href'));
            if (!id) return;
            const name = limparTexto(link);
            if (!name) return;
            followers.set(id, { id, name });
        });

        return followers;
    }

    function parseBookmarksBlog(documentObject) {
        const bookmarks = new Map();
        const scope = obterEscopoPrincipal(documentObject);
        let links = Array.from(scope.querySelectorAll('a[id*="repBlogs"][href*="/World/Popmundo.aspx/Character/Blog/"]'));

        if (!links.length) {
            links = Array.from(scope.querySelectorAll('table.data a[href*="/World/Popmundo.aspx/Character/Blog/"], .box a[href*="/World/Popmundo.aspx/Character/Blog/"]'));
        }

        links.forEach(link => {
            if (link.closest('#ppm-sidemenu, #ctl00_cphRightColumn, .rightColumn')) return;
            const id = extrairBlogIdDeHrefBlog(link.getAttribute('href'));
            if (!id) return;
            const name = limparTexto(link);
            if (!name) return;
            bookmarks.set(id, { id, name });
        });

        return bookmarks;
    }

    function sortedPeopleBlog(map) {
        return Array.from(map.values()).sort((first, second) =>
            first.name.localeCompare(second.name, 'pt-BR', { sensitivity: 'base' })
        );
    }

    function mutualCountBlog() {
        let count = 0;
        blogState.followers.forEach(person => {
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

    function setBlogManagerStatus(message, kind = '') {
        const panel = document.getElementById(ID_JANELA_MODULO);
        const status = panel?.querySelector('#pmbr-status');
        if (!status) return;
        status.textContent = message;
        status.dataset.kind = kind;
    }

    function updateBlogManagerSummary() {
        const panel = document.getElementById(ID_JANELA_MODULO);
        if (!panel) return;

        const fEl = panel.querySelector('#pmbr-followers-count');
        const mEl = panel.querySelector('#pmbr-mutual-count');
        const oEl = panel.querySelector('#pmbr-oneway-count');

        if (fEl) fEl.textContent = String(blogState.followers.size);
        if (mEl) mEl.textContent = String(mutualCountBlog());
        if (oEl) oEl.textContent = String(notFollowingBackListBlog().length);
    }

    function currentBlogManagerList() {
        if (blogState.activeTab === 'oneway') {
            return notFollowingBackListBlog();
        }
        return sortedPeopleBlog(blogState.followers);
    }

    function filteredBlogManagerList() {
        const search = normalizarTextoBlog(blogState.search);
        const list = currentBlogManagerList();
        if (!search) return list;
        return list.filter(person => normalizarTextoBlog(person.name).includes(search));
    }

    function blogManagerEmptyMessage() {
        if (blogState.loading || blogState.verifyingUpdates) {
            return tUtils('Carregando seguidores e blogs seguidos…', 'Loading followers and followed blogs…');
        }
        if (!blogState.loaded) {
            return tUtils('As listas ainda não foram carregadas.', 'Lists have not been loaded yet.');
        }
        if (blogState.search) {
            return tUtils('Nenhum nome correspondente encontrado.', 'No matching name found.');
        }
        if (blogState.activeTab === 'oneway') {
            return tUtils('Todos os blogs que você segue também seguem o seu blog.', 'Every blog you follow also follows your blog back.');
        }
        return tUtils('A sua lista de seguidores está vazia.', 'Your followers list is empty.');
    }

    function formatarDataHoraBlog(ts) {
        if (!ts || !Number.isFinite(Number(ts))) return '—';
        try {
            const loc = tUtils('pt-BR', 'en-GB');
            return new Date(Number(ts)).toLocaleString(loc, {
                day: '2-digit',
                month: '2-digit',
                year: '2-digit',
                hour: '2-digit',
                minute: '2-digit'
            });
        } catch (_) {
            return new Date(Number(ts)).toISOString().slice(0, 16).replace('T', ' ');
        }
    }

    function filtrarListaPorBuscaBlog(lista) {
        const search = normalizarTextoBlog(blogState.search);
        if (!search) return lista;
        return lista.filter(person => normalizarTextoBlog(person.name).includes(search));
    }

    function obterIdsNovosSeguidoresBlog() {
        const lista = blogState.updatesData?.lastDiff?.newFollowers;
        if (!Array.isArray(lista) || !lista.length) return new Set();
        return new Set(lista.map(p => Number(p?.id || 0)).filter(Boolean));
    }

    function obterMapaUnfollowersBlog() {
        const mapa = new Map();
        const hist = Array.isArray(blogState.updatesData?.unfollowHistory) ? blogState.updatesData.unfollowHistory : [];
        hist.forEach(item => {
            const idNum = Number(item?.id || 0);
            if (!idNum || blogState.followers.has(idNum)) return;
            mapa.set(idNum, item);
        });
        const recentes = blogState.updatesData?.lastDiff?.unfollowers;
        if (Array.isArray(recentes)) {
            recentes.forEach(item => {
                const idNum = Number(item?.id || 0);
                if (!idNum || blogState.followers.has(idNum)) return;
                if (!mapa.has(idNum)) {
                    mapa.set(idNum, { id: idNum, name: item.name || `Character ${idNum}`, detectedAt: blogState.updatesData?.lastDiff?.checkedAt || 0 });
                }
            });
        }
        return mapa;
    }

    function atualizarHistoricoUnfollowers(historyAtual, unfollowersDetectados, followersMap, agoraMs = Date.now()) {
        const porId = new Map();
        const atual = Array.isArray(historyAtual) ? historyAtual : [];
        atual.forEach(it => {
            const idNum = Number(it?.id || 0);
            if (!idNum || followersMap?.has?.(idNum)) return;
            porId.set(idNum, { id: idNum, name: String(it.name || `Character ${idNum}`), detectedAt: Number(it.detectedAt || 0) });
        });
        (Array.isArray(unfollowersDetectados) ? unfollowersDetectados : []).forEach(it => {
            const idNum = Number(it?.id || 0);
            if (!idNum || followersMap?.has?.(idNum)) return;
            porId.set(idNum, { id: idNum, name: String(it.name || `Character ${idNum}`), detectedAt: agoraMs });
        });
        return Array.from(porId.values())
            .sort((a, b) => (b.detectedAt || 0) - (a.detectedAt || 0))
            .slice(0, 60);
    }

    function renderPersonCardHtml(person, customIcon = '') {
        const followsYou = blogState.followers.has(person.id);
        const youFollow = blogState.bookmarks.has(person.id);
        const busy = blogState.busyCharacterId === person.id || blogState.verifyingUpdates;

        const unfollowerInfo = !followsYou ? obterMapaUnfollowersBlog().get(Number(person.id)) : null;

        let statusText = '';
        if (followsYou && youFollow) {
            statusText = tUtils('✅ Seguem-se mutuamente', '✅ Mutual followers');
        } else if (followsYou && !youFollow) {
            statusText = tUtils('➕ Segue você; não segue de volta', '➕ Follows you; not followed back');
        } else if (!followsYou && youFollow) {
            statusText = unfollowerInfo
                ? tUtils('💔 Deixou de te seguir (antes seguia)', '💔 Unfollowed you (used to follow)')
                : tUtils('➡️ Não te segue', '➡️ Not following back');
        } else {
            statusText = unfollowerInfo
                ? tUtils('💔 Deixou de te seguir', '💔 Unfollowed you')
                : tUtils('➖ Sem vínculo atual', '➖ No current link');
        }

        const safeName = escapeHTML(person.name || `Character ${person.id}`);
        const ehNovoSeguidor = blogState.activeTab === 'followers' && obterIdsNovosSeguidoresBlog().has(Number(person.id));
        const newFollowerStar = ehNovoSeguidor
            ? `<span class="pmbr-new-follower-star" title="${escapeHTML(tUtils('Novo seguidor encontrado em Novidades', 'New follower found in Updates'))}">⭐</span>`
            : '';
        const unfollowMark = unfollowerInfo
            ? `<span class="pmbr-unfollow-mark" title="${escapeHTML(fmtUtils('Deixou de seguir ({data})', 'Unfollowed you ({data})', { data: unfollowerInfo.detectedAt ? formatarDataHoraBlog(unfollowerInfo.detectedAt) : '—' }))}">💔</span>`
            : '';
        const iconHtml = customIcon || (followsYou && youFollow ? '🤝' : followsYou ? '👀' : (unfollowerInfo ? '💔' : '➡️'));

        return `
            <div class="pmbr-person" data-character-id="${person.id}">
                <div class="pmbr-person-icon">
                    ${iconHtml}
                </div>
                <div class="pmbr-person-info">
                    <a class="pmbr-person-name" href="${BLOG_PATHS.blog(person.id)}" title="${escapeHTML(tUtils('Abrir blog', 'Open blog'))}">
                        ${newFollowerStar}${unfollowMark}${safeName}
                    </a>
                    <div class="pmbr-person-status">${statusText}</div>
                </div>
                <button
                    class="pmbr-action ${youFollow ? 'pmbr-remove' : 'pmbr-start'}"
                    type="button"
                    data-open-follow-popup="${person.id}"
                    data-character-name="${safeName}"
                    ${busy || blogState.loading ? 'disabled' : ''}
                >
                    ${blogState.busyCharacterId === person.id ? tUtils('⏳ Processando…', '⏳ Processing…') : youFollow ? tUtils('− Remover', '− Remove') : tUtils('＋ Seguir de volta', '＋ Follow back')}
                </button>
            </div>
        `;
    }

    function bindPersonListButtons(container) {
        container.querySelectorAll('[data-open-follow-popup]').forEach(button => {
            button.addEventListener('click', event => {
                event.preventDefault();
                event.stopPropagation();
                const id = Number(button.dataset.openFollowPopup);
                const nome = button.dataset.characterName;
                const youFollow = blogState.bookmarks.has(id);

                if (youFollow) {
                    removerDiretoEmSegundoPlano(id, nome);
                } else if (blogState.activeTab === 'followers' || blogState.activeTab === 'updates') {
                    seguirDeVoltaDiretoEmSegundoPlano(id, nome);
                } else {
                    openBlogActionPopup(id, nome, button);
                }
            });
        });
    }

    function renderUpdatesMetaBanner(panel) {
        const metaEl = panel?.querySelector('#pmbr-updates-meta');
        if (!metaEl) return;

        if (blogState.activeTab !== 'updates') {
            metaEl.style.display = 'none';
            return;
        }

        metaEl.style.display = 'block';
        const dados = blogState.updatesData;
        const baseTs = dados?.baseline?.savedAt;
        const diffTs = dados?.lastDiff?.checkedAt;
        const prevTs = dados?.lastDiff?.previousSavedAt;

        const linhas = [];
        if (baseTs) {
            linhas.push(
                `<div class="pmbr-updates-meta-line"><strong>${escapeHTML(tUtils('Base salva:', 'Saved baseline:'))}</strong> ${escapeHTML(formatarDataHoraBlog(baseTs))}</div>`
            );
        } else {
            linhas.push(
                `<div class="pmbr-updates-meta-line">${escapeHTML(tUtils('Nenhuma lista salva ainda para este personagem.', 'No saved list yet for this character.'))}</div>`
            );
        }

        if (diffTs) {
            linhas.push(
                `<div class="pmbr-updates-meta-line"><strong>${escapeHTML(tUtils('Última verificação:', 'Last check:'))}</strong> ${escapeHTML(formatarDataHoraBlog(diffTs))}${prevTs ? ` (${escapeHTML(tUtils('vs', 'vs'))} ${escapeHTML(formatarDataHoraBlog(prevTs))})` : ''}</div>`
            );
        }

        metaEl.innerHTML = linhas.join('');
    }

    function renderUpdatesTab(container) {
        if (blogState.verifyingUpdates) {
            container.innerHTML = `<div class="pmbr-empty">${escapeHTML(tUtils('Buscando listas atuais e comparando com a última salva…', 'Fetching current lists and comparing with the last saved list…'))}</div>`;
            return;
        }

        const dados = blogState.updatesData;
        if (!dados || !dados.baseline) {
            if (blogState.loading) {
                container.innerHTML = `<div class="pmbr-empty">${escapeHTML(tUtils('Salvando lista inicial deste personagem…', 'Saving initial list for this character…'))}</div>`;
            } else {
                container.innerHTML = `<div class="pmbr-empty">${escapeHTML(tUtils('Clique em "Verificar" para salvar a lista inicial e iniciar o comparativo deste personagem.', 'Click "Check" to save the initial list and start tracking changes for this character.'))}</div>`;
            }
            return;
        }

        const diff = dados.lastDiff;
        if (!diff) {
            container.innerHTML = `<div class="pmbr-empty">${escapeHTML(fmtUtils('Lista inicial salva em {date}. Quando quiser conferir mudanças, clique em "Verificar".', 'Initial list saved on {date}. Click "Check" whenever you want to compare changes.', { date: formatarDataHoraBlog(dados.baseline.savedAt) }))}</div>`;
            return;
        }

        const secoes = [
            {
                key: 'newFollowers',
                titulo: tUtils('Novos seguidores', 'New followers'),
                cls: 'pmbr-diff-new-follower',
                icon: '✨',
                itens: filtrarListaPorBuscaBlog(diff.newFollowers || [])
            },
            {
                key: 'unfollowers',
                titulo: tUtils('Deixaram de te seguir', 'Unfollowed you'),
                cls: 'pmbr-diff-unfollower',
                icon: '💔',
                itens: filtrarListaPorBuscaBlog(diff.unfollowers || [])
            },
            {
                key: 'newFollowing',
                titulo: tUtils('Você começou a seguir', 'You started following'),
                cls: 'pmbr-diff-new-following',
                icon: '➕',
                itens: filtrarListaPorBuscaBlog(diff.newFollowing || [])
            },
            {
                key: 'unfollowed',
                titulo: tUtils('Você deixou de seguir', 'You unfollowed'),
                cls: 'pmbr-diff-unfollowed',
                icon: '➖',
                itens: filtrarListaPorBuscaBlog(diff.unfollowed || [])
            }
        ];

        const totalBruto =
            (diff.newFollowers?.length || 0) +
            (diff.unfollowers?.length || 0) +
            (diff.newFollowing?.length || 0) +
            (diff.unfollowed?.length || 0);

        const histUnfollowersFiltrados = filtrarListaPorBuscaBlog(
            (Array.isArray(dados.unfollowHistory) ? dados.unfollowHistory : []).filter(it => !blogState.followers.has(Number(it?.id || 0)))
        );

        const secoesComItens = secoes.filter(s => s.itens.length > 0);

        if (totalBruto === 0 && histUnfollowersFiltrados.length === 0) {
            container.innerHTML = `<div class="pmbr-empty">${escapeHTML(fmtUtils('Nenhuma mudança encontrada em relação à lista anterior ({date}).', 'No changes found compared to the previous list ({date}).', { date: formatarDataHoraBlog(diff.previousSavedAt) }))}</div>`;
            return;
        }

        if (!secoesComItens.length && !histUnfollowersFiltrados.length) {
            container.innerHTML = `<div class="pmbr-empty">${escapeHTML(tUtils('Nenhum nome correspondente encontrado nas novidades.', 'No matching name found in updates.'))}</div>`;
            return;
        }

        const idsRecentesUnf = new Set((diff.unfollowers || []).map(p => Number(p?.id || 0)));
        const histSomenteAnteriores = histUnfollowersFiltrados.filter(p => !idsRecentesUnf.has(Number(p?.id || 0)));

        const htmlDiffs = secoesComItens.map(sec => `
            <div class="pmbr-diff-group">
                <div class="pmbr-diff-header ${sec.cls}">
                    <span>${sec.icon} ${escapeHTML(sec.titulo)}</span>
                    <span class="pmbr-diff-count">${sec.itens.length}</span>
                </div>
                ${sec.itens.map(p => renderPersonCardHtml(p, sec.icon)).join('')}
            </div>
        `).join('');

        const htmlHist = histSomenteAnteriores.length ? `
            <div class="pmbr-diff-group">
                <div class="pmbr-diff-header pmbr-diff-unfollower">
                    <span>🕵️ ${escapeHTML(tUtils('Histórico anterior: deixaram de seguir', 'Earlier history: unfollowed you'))}</span>
                    <div style="display:flex;align-items:center;gap:4px;">
                        <button type="button" id="pmbr-clear-unfollow-hist" style="padding:1px 5px;border-radius:4px;font-size:9.5px;font-weight:700;cursor:pointer;background:rgba(0,0,0,0.28);color:#fecaca;border:1px solid rgba(248,113,113,0.45);">${escapeHTML(tUtils('Limpar', 'Clear'))}</button>
                        <span class="pmbr-diff-count">${histSomenteAnteriores.length}</span>
                    </div>
                </div>
                ${histSomenteAnteriores.map(p => renderPersonCardHtml(p, '💔')).join('')}
            </div>
        ` : '';

        container.innerHTML = `${htmlDiffs || `<div class="pmbr-empty" style="padding:6px 8px;">${escapeHTML(fmtUtils('Nenhuma nova mudança nesta checagem ({date}).', 'No new changes in this check ({date}).', { date: formatarDataHoraBlog(diff.checkedAt) }))}</div>`}${htmlHist}`;

        const btnLimparHist = container.querySelector('#pmbr-clear-unfollow-hist');
        if (btnLimparHist) {
            btnLimparHist.onclick = () => {
                const ck = blogState.charKey || obterCharKeySincrono();
                if (!ck || !blogState.updatesData) return;
                salvarDadosNovidadesPersonagem(ck, {
                    ...blogState.updatesData,
                    unfollowHistory: []
                });
                renderBlogManagerList();
            };
        }

        bindPersonListButtons(container);
    }

    function renderBlogManagerList() {
        updateBlogManagerSummary();

        const panel = document.getElementById(ID_JANELA_MODULO);
        renderUpdatesMetaBanner(panel);
        const container = panel?.querySelector('#pmbr-list');
        if (!container) return;

        if (blogState.activeTab === 'updates') {
            renderUpdatesTab(container);
            return;
        }

        const people = filteredBlogManagerList();

        if (!people.length) {
            container.innerHTML = `<div class="pmbr-empty">${escapeHTML(blogManagerEmptyMessage())}</div>`;
            return;
        }

        container.innerHTML = people.map(person => renderPersonCardHtml(person)).join('');
        bindPersonListButtons(container);
    }

    function showBlogManagerTab(tab) {
        const tabValida = tab === 'oneway' || tab === 'updates' ? tab : 'followers';
        blogState.activeTab = tabValida;
        salvarStorage(KEY_BLOG_TAB, tabValida);

        const panel = document.getElementById(ID_JANELA_MODULO);
        if (!panel) return;

        panel.querySelectorAll('.pmbr-tab').forEach(button => {
            const active = button.dataset.tab === tabValida;
            button.classList.toggle('is-active', active);
            button.style.background = active ? '#6d28d9' : '#232733';
            button.style.color = '#ffffff';
            button.style.borderColor = active ? '#a78bfa' : '#444c61';
        });

        const btnAtualizar = panel.querySelector('#pmbr-btn-refresh');
        const btnVerificar = panel.querySelector('#pmbr-btn-verify');
        if (btnAtualizar) {
            btnAtualizar.style.display = tabValida === 'updates' ? 'none' : 'block';
        }
        if (btnVerificar) {
            btnVerificar.style.display = tabValida === 'updates' ? 'block' : 'none';
        }

        renderBlogManagerList();
    }

    function updateAllBlogViews() {
        renderBlogManagerList();

        if (isBlogPage) {
            annotateBlogComments();
            document.querySelectorAll('.pm-blog-comment-indicators').forEach(updateBlogCommentIndicator);
        }

        const popup = document.getElementById('pm-blog-action-popup');
        if (blogState.popupCharacterId && popup && popup.style.display !== 'none') {
            renderBlogActionPopup();
        }
    }

    function lerMapaPersonagensBlog() {
        const raw = lerStorage(KEY_BLOG_CHAR_MAP, null);
        if (!raw || typeof raw !== 'object') {
            return { guids: {}, names: {}, lastCharId: '' };
        }
        return {
            guids: raw.guids && typeof raw.guids === 'object' ? raw.guids : {},
            names: raw.names && typeof raw.names === 'object' ? raw.names : {},
            lastCharId: typeof raw.lastCharId === 'string' ? raw.lastCharId : ''
        };
    }

    function salvarMapaPersonagemBlog(charId, guid = '', charName = '') {
        if (!charId) return;
        const mapa = lerMapaPersonagensBlog();
        if (guid) mapa.guids[String(guid)] = String(charId);
        const normName = normalizarTextoBlog(charName);
        if (normName) mapa.names[normName] = String(charId);
        mapa.lastCharId = String(charId);
        salvarStorage(KEY_BLOG_CHAR_MAP, mapa);
    }

    function obterBarraPersonagemAtual() {
        const ddl = document.querySelector("select[id$='_ucCharacterBar_ddlCurrentCharacter'], select[id*='ddlCurrentCharacter']");
        if (!ddl) return { guid: '', name: '' };
        const guid = String(ddl.value || '').trim();
        const opt = ddl.options?.[ddl.selectedIndex];
        const name = String(opt?.textContent || opt?.text || '')
            .replace(/\s*\(\d+\s+(?:new|unread)\s+message(?:s)?\)\s*$/i, '')
            .replace(/\s+/g, ' ')
            .trim();
        return { guid, name };
    }

    function extrairMeuCharIdDeDocProprio(doc) {
        if (!doc) return '';
        const escopos = [
            doc.getElementById?.('ppm-sidemenu'),
            doc.querySelector?.('#ctl00_cphRightColumn, #cphRightColumn, .rightColumn')
        ].filter(Boolean);

        for (const escopo of escopos) {
            const prioridades = [
                'a[href*="/World/Popmundo.aspx/Character/Blog/"]',
                'a[href*="/World/Popmundo.aspx/Character/Items/"]',
                'a[href*="/World/Popmundo.aspx/Character/Diary/"]',
                'a[href*="/World/Popmundo.aspx/Character/Relations/"]',
                'a[href*="/World/Popmundo.aspx/Character/"]'
            ];
            for (const sel of prioridades) {
                for (const a of escopo.querySelectorAll(sel)) {
                    const href = a.getAttribute('href') || '';
                    const m = href.match(/\/Character\/(?:Blog|Items|Diary|Relations)?\/?(\d+)(?:[/?#]|$)/i);
                    if (m && m[1]) return String(m[1]);
                }
            }
            const idHolder = escopo.querySelector('.idHolder');
            const txt = idHolder ? limparTexto(idHolder) : '';
            if (/^\d+$/.test(txt)) return txt;
        }
        return '';
    }

    function obterCharKeySincrono() {
        const barra = obterBarraPersonagemAtual();
        const mapa = lerMapaPersonagensBlog();

        if (barra.guid && mapa.guids[barra.guid]) {
            blogState.charKey = String(mapa.guids[barra.guid]);
            blogState.charName = barra.name;
            return blogState.charKey;
        }

        const normName = normalizarTextoBlog(barra.name);
        if (normName && mapa.names[normName]) {
            blogState.charKey = String(mapa.names[normName]);
            blogState.charName = barra.name;
            return blogState.charKey;
        }

        if (/\/World\/Popmundo\.aspx\/Character\/(?:BlogFollowers|Bookmarks)(?:\/|$)/i.test(location.pathname)) {
            const meuId = extrairMeuCharIdDeDocProprio(document);
            if (meuId) {
                salvarMapaPersonagemBlog(meuId, barra.guid, barra.name);
                blogState.charKey = meuId;
                blogState.charName = barra.name;
                return meuId;
            }
        }

        if (barra.guid) {
            blogState.charKey = `guid_${barra.guid}`;
            blogState.charName = barra.name;
            return blogState.charKey;
        }

        if (mapa.lastCharId) {
            blogState.charKey = mapa.lastCharId;
            return blogState.charKey;
        }

        return '';
    }

    function serializarListaPessoasBlog(map) {
        return sortedPeopleBlog(map).map(p => ({
            id: Number(p.id),
            name: String(p.name || `Character ${p.id}`)
        }));
    }

    function lerDadosNovidadesPersonagem(charKey) {
        if (!charKey) return null;
        const raw = lerStorage(`${KEY_BLOG_UPDATES_PREFIX}${charKey}`, null);
        if (!raw || typeof raw !== 'object') return null;
        return raw;
    }

    function registrarChaveBlogUpdates(charKey) {
        const clean = String(charKey || '').trim();
        if (!clean) return;
        const atual = lerStorage(KEY_BLOG_UPDATES_KEYS, []);
        const lista = Array.isArray(atual) ? atual.map(String) : [];
        if (!lista.includes(clean)) {
            lista.push(clean);
            salvarStorage(KEY_BLOG_UPDATES_KEYS, lista);
        }
    }

    function salvarDadosNovidadesPersonagem(charKey, dados) {
        if (!charKey || !dados) return;
        salvarStorage(`${KEY_BLOG_UPDATES_PREFIX}${charKey}`, dados);
        registrarChaveBlogUpdates(charKey);
        if (blogState.charKey === charKey) {
            blogState.updatesData = dados;
        }
    }

    function migrarUpdatesSeNecessario(chaveTemp, chaveCanonica) {
        if (!chaveTemp || !chaveCanonica || chaveTemp === chaveCanonica) return;
        if (!String(chaveTemp).startsWith('guid_')) return;
        const existenteCanonica = lerDadosNovidadesPersonagem(chaveCanonica);
        if (existenteCanonica) return;
        const temp = lerDadosNovidadesPersonagem(chaveTemp);
        if (temp) {
            salvarDadosNovidadesPersonagem(chaveCanonica, temp);
        }
    }

    function garantirBaselineInicialPersonagem(charKey) {
        if (!charKey || !blogState.loaded) return;
        const atual = lerDadosNovidadesPersonagem(charKey);
        if (atual && atual.baseline && Array.isArray(atual.baseline.followers) && Array.isArray(atual.baseline.bookmarks)) {
            blogState.updatesData = atual;
            return;
        }

        const novo = {
            baseline: {
                followers: serializarListaPessoasBlog(blogState.followers),
                bookmarks: serializarListaPessoasBlog(blogState.bookmarks),
                savedAt: Date.now()
            },
            lastDiff: atual?.lastDiff || null
        };
        salvarDadosNovidadesPersonagem(charKey, novo);
    }

    function calcularComparativoNovidades(baseline, followersMap, bookmarksMap) {
        const prevFollowers = new Map((baseline.followers || []).filter(p => p && p.id).map(p => [Number(p.id), p]));
        const prevBookmarks = new Map((baseline.bookmarks || []).filter(p => p && p.id).map(p => [Number(p.id), p]));

        const newFollowers = [];
        const unfollowers = [];
        const newFollowing = [];
        const unfollowed = [];

        followersMap.forEach((person, id) => {
            if (!prevFollowers.has(id)) {
                newFollowers.push({ id: Number(id), name: String(person.name || '') });
            }
        });
        prevFollowers.forEach((person, id) => {
            if (!followersMap.has(id)) {
                unfollowers.push({ id: Number(id), name: String(person.name || '') });
            }
        });
        bookmarksMap.forEach((person, id) => {
            if (!prevBookmarks.has(id)) {
                newFollowing.push({ id: Number(id), name: String(person.name || '') });
            }
        });
        prevBookmarks.forEach((person, id) => {
            if (!bookmarksMap.has(id)) {
                unfollowed.push({ id: Number(id), name: String(person.name || '') });
            }
        });

        const sortAlpha = arr => arr.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' }));
        return {
            checkedAt: Date.now(),
            previousSavedAt: Number(baseline.savedAt || 0),
            newFollowers: sortAlpha(newFollowers),
            unfollowers: sortAlpha(unfollowers),
            newFollowing: sortAlpha(newFollowing),
            unfollowed: sortAlpha(unfollowed)
        };
    }

    function salvarCacheListasBlog() {
        const key = blogState.charKey || obterCharKeySincrono();
        if (!key) return;
        try {
            localStorage.setItem(`${KEY_BLOG_REL_CACHE_PREFIX}${key}`, JSON.stringify({
                followers: Array.from(blogState.followers.values()),
                bookmarks: Array.from(blogState.bookmarks.values()),
                savedAt: Date.now()
            }));
        } catch (_) {}
    }

    function restaurarCacheListasBlog() {
        const key = obterCharKeySincrono();
        if (!key) return false;
        blogState.updatesData = lerDadosNovidadesPersonagem(key);
        try {
            const raw = localStorage.getItem(`${KEY_BLOG_REL_CACHE_PREFIX}${key}`);
            if (!raw) return false;
            const obj = JSON.parse(raw);
            if (!obj || !Array.isArray(obj.followers) || !Array.isArray(obj.bookmarks)) return false;
            if (typeof obj.savedAt !== 'number' || Date.now() - obj.savedAt > BLOG_REL_CACHE_TTL_MS) {
                return false;
            }
            blogState.followers = new Map(obj.followers.filter(p => p && p.id).map(p => [Number(p.id), p]));
            blogState.bookmarks = new Map(obj.bookmarks.filter(p => p && p.id).map(p => [Number(p.id), p]));
            blogState.loaded = true;
            garantirBaselineInicialPersonagem(key);
            return true;
        } catch (_) {
            return false;
        }
    }

    async function carregarListasAtuaisDoServidor() {
        const followersHtml = await buscarPaginaBackground(BLOG_PATHS.followers);
        const followersDoc = parseHTML(followersHtml);
        await sleep(450);
        const bookmarksHtml = await buscarPaginaBackground(BLOG_PATHS.bookmarks);
        const bookmarksDoc = parseHTML(bookmarksHtml);

        const meuCharId = extrairMeuCharIdDeDocProprio(followersDoc) || extrairMeuCharIdDeDocProprio(bookmarksDoc);
        const barra = obterBarraPersonagemAtual();
        const chaveAnterior = blogState.charKey || '';

        if (meuCharId) {
            salvarMapaPersonagemBlog(meuCharId, barra.guid, barra.name);
            migrarUpdatesSeNecessario(chaveAnterior, meuCharId);
            blogState.charKey = meuCharId;
            blogState.charName = barra.name;
        } else if (!blogState.charKey) {
            obterCharKeySincrono();
        }

        const charKeyFinal = blogState.charKey || 'default';
        blogState.updatesData = lerDadosNovidadesPersonagem(charKeyFinal);

        return {
            charKey: charKeyFinal,
            followers: parseFollowersBlog(followersDoc),
            bookmarks: parseBookmarksBlog(bookmarksDoc)
        };
    }

    async function refreshBlogRelationships(announce = true, forcar = false) {
        if (blogState.refreshPromise) {
            return blogState.refreshPromise;
        }
        if (blogState.busyCharacterId) return;

        if (!forcar && restaurarCacheListasBlog()) {
            setBlogManagerStatus(
                fmtUtils(
                    '{f} seguidor(es), {m} mútuo(s) e {o} não te segue.',
                    '{f} follower(s), {m} mutual(s), {o} not following back.',
                    { f: blogState.followers.size, m: mutualCountBlog(), o: notFollowingBackListBlog().length }
                ),
                'success'
            );
            updateAllBlogViews();
            return;
        }

        blogState.loading = true;
        updateAllBlogViews();

        if (announce) {
            setBlogManagerStatus(tUtils('Carregando seguidores e blogs seguidos…', 'Loading followers and followed blogs…'), 'working');
        }

        blogState.refreshPromise = (async () => {
            try {
                const { charKey, followers, bookmarks } = await carregarListasAtuaisDoServidor();

                blogState.followers = followers;
                blogState.bookmarks = bookmarks;
                blogState.loaded = true;
                salvarCacheListasBlog();
                garantirBaselineInicialPersonagem(charKey);

                setBlogManagerStatus(
                    fmtUtils(
                        '{f} seguidor(es), {m} mútuo(s) e {o} não te segue.',
                        '{f} follower(s), {m} mutual(s), {o} not following back.',
                        { f: blogState.followers.size, m: mutualCountBlog(), o: notFollowingBackListBlog().length }
                    ),
                    'success'
                );
            } catch (error) {
                blogState.loaded = false;
                setBlogManagerStatus(fmtUtils('Não foi possível carregar as listas: {err}.', 'Could not load lists: {err}.', { err: error.message }), 'error');
            } finally {
                blogState.loading = false;
                blogState.refreshPromise = null;
                updateAllBlogViews();
            }
        })();

        return blogState.refreshPromise;
    }

    async function verificarNovidadesBlog() {
        if (blogState.verifyingUpdates || blogState.loading || blogState.busyCharacterId) return;
        if (blogState.refreshPromise) {
            await blogState.refreshPromise;
        }

        const panel = document.getElementById(ID_JANELA_MODULO);
        const btnVerificar = panel?.querySelector('#pmbr-btn-verify');

        blogState.verifyingUpdates = true;
        if (btnVerificar) {
            btnVerificar.disabled = true;
            btnVerificar.textContent = tUtils('⏳ Verificando…', '⏳ Checking…');
        }
        setBlogManagerStatus(tUtils('Verificando novidades nos seguidores e blogs seguidos…', 'Checking follower and following updates…'), 'working');
        renderBlogManagerList();

        try {
            const { charKey, followers, bookmarks } = await carregarListasAtuaisDoServidor();
            const registroAnterior = lerDadosNovidadesPersonagem(charKey);

            blogState.followers = followers;
            blogState.bookmarks = bookmarks;
            blogState.loaded = true;
            salvarCacheListasBlog();

            const novaBaseline = {
                followers: serializarListaPessoasBlog(followers),
                bookmarks: serializarListaPessoasBlog(bookmarks),
                savedAt: Date.now()
            };

            if (!registroAnterior || !registroAnterior.baseline) {
                salvarDadosNovidadesPersonagem(charKey, {
                    baseline: novaBaseline,
                    lastDiff: null,
                    unfollowHistory: registroAnterior?.unfollowHistory || []
                });
                setBlogManagerStatus(
                    tUtils('Lista inicial deste personagem salva. Na próxima verificação as mudanças aparecerão em Novidades.', 'Initial list saved for this character. Next time you check, changes will appear in Updates.'),
                    'success'
                );
            } else {
                const diff = calcularComparativoNovidades(registroAnterior.baseline, followers, bookmarks);
                const histAtualizado = atualizarHistoricoUnfollowers(
                    registroAnterior.unfollowHistory,
                    diff.unfollowers,
                    followers,
                    diff.checkedAt
                );
                salvarDadosNovidadesPersonagem(charKey, {
                    baseline: novaBaseline,
                    lastDiff: diff,
                    unfollowHistory: histAtualizado
                });
                const totalMudancas =
                    diff.newFollowers.length +
                    diff.unfollowers.length +
                    diff.newFollowing.length +
                    diff.unfollowed.length;

                if (totalMudancas > 0) {
                    setBlogManagerStatus(
                        fmtUtils(
                            'Novidades: +{nf} seguidor(es), -{uf} deixaram de seguir.',
                            'Updates: +{nf} new follower(s), -{uf} unfollowed you.',
                            { nf: diff.newFollowers.length, uf: diff.unfollowers.length }
                        ),
                        'success'
                    );
                } else {
                    setBlogManagerStatus(
                        tUtils('Nenhuma novidade desde a última lista salva.', 'No changes since the last saved list.'),
                        'success'
                    );
                }
            }
        } catch (error) {
            setBlogManagerStatus(fmtUtils('Erro ao verificar novidades: {err}.', 'Error checking updates: {err}.', { err: error.message }), 'error');
        } finally {
            blogState.verifyingUpdates = false;
            if (btnVerificar) {
                btnVerificar.disabled = false;
                btnVerificar.textContent = tUtils('🔍 Verificar', '🔍 Check');
            }
            updateAllBlogViews();
        }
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
        const antigo = document.getElementById('pm-blog-relationships-frame');
        if (antigo) {
            try {
                antigo.src = 'about:blank';
            } catch (_) {}
            antigo.remove();
        }
        if (blogState.frame && blogState.frame !== antigo) {
            try {
                blogState.frame.remove();
            } catch (_) {}
        }
        blogState.frame = null;
    }

    function createFreshBlogHiddenFrame() {
        destroyBlogHiddenFrame();
        const iframe = document.createElement('iframe');
        iframe.id = 'pm-blog-relationships-frame';
        iframe.style.cssText = 'position:fixed;left:-10000px;top:-10000px;width:1px;height:1px;border:0;opacity:0;pointer-events:none;';
        document.body.appendChild(iframe);
        blogState.frame = iframe;
        return iframe;
    }

    function getBlogHiddenFrame() {
        if (blogState.frame?.isConnected) return blogState.frame;
        return createFreshBlogHiddenFrame();
    }

    function loadBlogHiddenPageOnce(path, timeout = 16000) {
        const iframe = createFreshBlogHiddenFrame();
        const targetUrl = new URL(path, location.origin);
        targetUrl.searchParams.set('_pmbr', String(Date.now()));

        return new Promise((resolve, reject) => {
            let finished = false;
            let pollTimer = null;

            const timer = setTimeout(() => {
                try {
                    const doc = iframe.contentDocument;
                    if (
                        doc &&
                        doc.location &&
                        doc.location.href !== 'about:blank' &&
                        (doc.readyState === 'complete' || doc.readyState === 'interactive') &&
                        doc.body &&
                        doc.body.children.length > 0
                    ) {
                        complete();
                        return;
                    }
                } catch (_) {}

                complete(new Error(tUtils('O carregamento excedeu o tempo limite.', 'Loading timed out.')));
            }, timeout);

            function cleanup() {
                clearTimeout(timer);
                if (pollTimer) {
                    clearInterval(pollTimer);
                    pollTimer = null;
                }
                iframe.removeEventListener('load', loaded);
                iframe.removeEventListener('error', failed);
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
                            reject(new Error(tUtils('Não foi possível acessar a página oculta.', 'Could not access the hidden page.')));
                            return;
                        }
                        resolve(doc);
                    } catch (_) {
                        reject(new Error(tUtils('Não foi possível acessar a página oculta.', 'Could not access the hidden page.')));
                    }
                }, 100);
            }

            function loaded() {
                try {
                    if (iframe.contentDocument?.location?.href === 'about:blank') return;
                } catch (_) {}
                complete();
            }

            function failed() {
                complete(new Error(tUtils('Não foi possível carregar a página oculta.', 'Could not load the hidden page.')));
            }

            pollTimer = setInterval(() => {
                if (finished) return;
                try {
                    const doc = iframe.contentDocument;
                    if (
                        doc &&
                        (doc.readyState === 'complete' || doc.readyState === 'interactive') &&
                        doc.location &&
                        doc.location.href.includes('_pmbr=') &&
                        doc.body &&
                        doc.body.children.length > 0
                    ) {
                        complete();
                    }
                } catch (_) {}
            }, 120);

            iframe.addEventListener('load', loaded);
            iframe.addEventListener('error', failed);
            iframe.src = targetUrl.href;
        });
    }

    async function loadBlogHiddenPage(path, timeout = 16000, maxTentativas = 2) {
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
        throw ultimoErro || new Error(tUtils('O carregamento excedeu o tempo limite.', 'Loading timed out.'));
    }

    function clickAndSettleBlog(element, milliseconds = 1100) {
        const iframe = getBlogHiddenFrame();

        return new Promise(resolve => {
            let finished = false;

            function complete() {
                if (finished) return;
                finished = true;
                iframe.removeEventListener('load', complete);
                setTimeout(resolve, 120);
            }

            iframe.addEventListener('load', complete, { once: true });
            element.click();
            setTimeout(complete, milliseconds);
        });
    }

    function findBlogBookmarkImage(documentObject, characterId) {
        return (
            Array.from(documentObject.querySelectorAll('img[onclick*="toggleBookmark"]')).find(image => {
                const onclick = image.getAttribute('onclick') || '';
                return new RegExp(`toggleBookmark\\s*\\(\\s*this\\s*,\\s*5\\s*,\\s*${characterId}\\s*\\)`, 'i').test(onclick);
            }) ||
            documentObject.querySelector(
                'img[id*="bkmBlog"], ' +
                'img[src*="BkmNOff"], ' +
                'img[src*="BkmNOn"], ' +
                'img[src*="BkmOn"]'
            )
        );
    }

    function blogBookmarkImageState(image) {
        if (!image) return null;

        const text = [
            image.getAttribute('src'),
            image.getAttribute('title'),
            image.getAttribute('alt')
        ].map(normalizarTextoBlog).join(' ');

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
        const rightCol = doc.querySelector('#ctl00_cphRightColumn, #cphRightColumn, .rightColumn, #ppm-sidemenu');
        const scopes = rightCol ? [rightCol, doc] : [doc];

        for (const scope of scopes) {
            const links = Array.from(scope.querySelectorAll('a[href]'));
            const porTextoExato = links.find(a =>
                /^blog$/i.test(limparTexto(a)) &&
                /\/Character\/Blog\//i.test(a.getAttribute('href') || '')
            );
            if (porTextoExato) {
                return new URL(porTextoExato.getAttribute('href'), location.origin).href;
            }

            const porId = links.find(a => extrairBlogIdDeHrefBlog(a.getAttribute('href')) === Number(characterId));
            if (porId) {
                return new URL(porId.getAttribute('href'), location.origin).href;
            }

            const porTextoBlog = links.find(a => /^blog$/i.test(limparTexto(a)));
            if (porTextoBlog) {
                return new URL(porTextoBlog.getAttribute('href'), location.origin).href;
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
        } catch (_) {}

        const charUrl = new URL(`/World/Popmundo.aspx/Character/${characterId}`, location.origin).href;
        const charHtml = await buscarPaginaBackground(charUrl);
        const charDoc = parseHTML(charHtml);
        const descoberta = encontrarLinkBlogMenuLateral(charDoc, characterId);
        blogState.blogUrlCache.set(characterId, descoberta);
        return { url: descoberta, doc: null };
    }

    function encontrarIconeMarcadorTopoBlog(doc, characterId) {
        const heading = Array.from(doc.querySelectorAll('h1, h2, h3, h4, .boxTitle, .title')).find(el =>
            /blog\s+(de|of)\b/i.test(limparTexto(el))
        );

        if (heading) {
            const container = heading.closest('div, section, td, th, .box') || heading.parentElement;
            const candidatas = [
                ...Array.from(heading.querySelectorAll('img, a, button, span')),
                ...Array.from(heading.parentElement ? heading.parentElement.querySelectorAll('img[onclick*="toggleBookmark"], img[src*="Bkm"], a[onclick*="toggleBookmark"]') : []),
                ...Array.from(container ? container.querySelectorAll('img[onclick*="toggleBookmark"], img[src*="Bkm"], a[onclick*="toggleBookmark"]') : [])
            ];

            for (const el of candidatas) {
                const onclick = el.getAttribute('onclick') || '';
                const src = el.getAttribute('src') || '';
                const title = el.getAttribute('title') || '';
                if (
                    onclick.includes('toggleBookmark') ||
                    /bkm/i.test(src) ||
                    /marcador|bookmark|favorito|seguir|follow/i.test(`${title} ${el.getAttribute('alt') || ''}`)
                ) {
                    return el;
                }
            }
        }

        return findBlogBookmarkImage(doc, characterId);
    }

    async function addBlogBookmark(characterId, characterName = '') {
        const resolvido = await resolverUrlBlogPersonagem(characterId);
        const blogDocument = resolvido.doc || await loadBlogHiddenPage(resolvido.url);
        const bookmarkControl = encontrarIconeMarcadorTopoBlog(blogDocument, characterId);

        if (!bookmarkControl) {
            throw new Error(tUtils('O ícone de marcador ao lado de "Blog de ..." não foi encontrado.', 'Bookmark icon next to "Blog of ..." was not found.'));
        }

        const imageState = blogBookmarkImageState(bookmarkControl);
        if (imageState === null) {
            throw new Error(tUtils('Não foi possível identificar o estado atual do marcador do blog.', 'Could not identify the current blog bookmark state.'));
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
            throw new Error(tUtils('O Popmundo não adicionou o marcador do blog.', 'Popmundo did not add the blog bookmark.'));
        }
    }

    async function seguirDeVoltaDiretoEmSegundoPlano(characterId, characterName) {
        if (!characterId || blogState.busyCharacterId) return;

        await garantirListasCarregadas();

        blogState.busyCharacterId = Number(characterId);
        setBlogManagerStatus(fmtUtils('Seguindo de volta {name} em segundo plano…', 'Following back {name} in the background…', { name: characterName || `Character ${characterId}` }), 'working');
        updateAllBlogViews();

        try {
            await addBlogBookmark(Number(characterId), characterName);
            setBlogManagerStatus(fmtUtils('Agora você segue o blog de {name}.', 'You are now following {name}\'s blog.', { name: characterName || `Character ${characterId}` }), 'success');
        } catch (error) {
            await verifyBlogBookmarks().catch(() => {});
            setBlogManagerStatus(error.message, 'error');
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
            // Já está desmarcado na página do blog
        } else {
            const bookmarksDocument = await loadBlogHiddenPage(BLOG_PATHS.bookmarks);
            const blogLink = Array.from(bookmarksDocument.querySelectorAll('a[href*="/World/Popmundo.aspx/Character/Blog/"]')).find(
                link => extrairBlogIdDeHrefBlog(link.getAttribute('href')) === characterId
            );

            if (!blogLink) {
                blogState.bookmarks.delete(characterId);
                updateAllBlogViews();
                return;
            }

            const row = blogLink.closest('tr') || blogLink.parentElement;
            const deleteButton = row?.querySelector(
                'input[type="image"][id*="btnDelete"], ' +
                'input[type="image"][name*="btnDelete"], ' +
                'input[type="submit"][id*="btnDelete"], ' +
                'input[type="submit"][name*="btnDelete"], ' +
                'button[id*="btnDelete"], ' +
                'button[name*="btnDelete"]'
            );

            if (!deleteButton) {
                throw new Error(tUtils('O controle Remover Marcador não foi encontrado.', 'Remove Bookmark control not found.'));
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
            throw new Error(tUtils('O Popmundo não removeu o marcador do blog.', 'Popmundo did not remove the blog bookmark.'));
        }
    }

    async function removerDiretoEmSegundoPlano(characterId, characterName) {
        if (!characterId || blogState.busyCharacterId) return;

        await garantirListasCarregadas();

        blogState.busyCharacterId = Number(characterId);
        setBlogManagerStatus(fmtUtils('Removendo {name} em segundo plano…', 'Removing {name} in the background…', { name: characterName || `Character ${characterId}` }), 'working');
        updateAllBlogViews();

        try {
            await removeBlogBookmark(Number(characterId));
            setBlogManagerStatus(fmtUtils('Você deixou de seguir o blog de {name}.', 'You unfollowed {name}\'s blog.', { name: characterName || `Character ${characterId}` }), 'success');
        } catch (error) {
            await verifyBlogBookmarks().catch(() => {});
            setBlogManagerStatus(error.message, 'error');
        } finally {
            blogState.busyCharacterId = 0;
            updateAllBlogViews();
        }
    }

    function setBlogPopupMessage(message, kind = '') {
        const popup = document.getElementById('pm-blog-action-popup');
        const messageElement = popup?.querySelector('.pmbr-popup-message');
        if (!messageElement) return;
        messageElement.textContent = message;
        messageElement.dataset.kind = kind;
    }

    function setBlogPopupBusy(busy) {
        const popup = document.getElementById('pm-blog-action-popup');
        if (!popup) return;
        popup.querySelector('.pmbr-popup-action').disabled = busy;
        popup.querySelector('.pmbr-popup-cancel').disabled = busy;
        popup.querySelector('.pmbr-popup-close').disabled = busy;
    }

    function renderBlogActionPopup() {
        const popup = document.getElementById('pm-blog-action-popup');
        if (!popup) return;

        const characterId = blogState.popupCharacterId;
        if (!characterId) return;

        const followsYou = blogState.followers.has(characterId);
        const youFollow = blogState.bookmarks.has(characterId);

        popup.querySelector('.pmbr-popup-name').textContent = blogState.popupCharacterName || `Character ${characterId}`;
        popup.querySelector('.pmbr-popup-blog-link').setAttribute('href', BLOG_PATHS.blog(characterId));

        let status = tUtils('Relação desconhecida', 'Unknown relationship');
        if (followsYou && youFollow) status = tUtils('✅ Seguem-se mutuamente', '✅ Mutual followers');
        else if (followsYou && !youFollow) status = tUtils('➕ Segue você; não segue de volta', '➕ Follows you; not followed back');
        else if (!followsYou && youFollow) status = tUtils('➡️ Não te segue', '➡️ Not following back');
        popup.querySelector('.pmbr-popup-status').textContent = status;

        const actionButton = popup.querySelector('.pmbr-popup-action');
        if (youFollow) {
            actionButton.textContent = tUtils('− Remover', '− Remove');
            actionButton.className = 'pmbr-popup-action pmbr-remove';
            actionButton.dataset.action = 'remove';
        } else {
            actionButton.textContent = tUtils('＋ Seguir de volta', '＋ Follow back');
            actionButton.className = 'pmbr-popup-action pmbr-start';
            actionButton.dataset.action = 'add';
        }
    }

    function positionBlogActionPopup() {
        const popup = document.getElementById('pm-blog-action-popup');
        const anchor = blogState.popupAnchor;
        if (!popup || popup.style.display === 'none') return;

        if (!anchor || !anchor.isConnected) {
            popup.style.top = '80px';
            popup.style.left = '80px';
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

        const popup = document.getElementById('pm-blog-action-popup');
        if (!popup) return;

        blogState.popupCharacterId = Number(characterId);
        blogState.popupCharacterName = characterName || `Character ${characterId}`;
        blogState.popupAnchor = anchorElement || null;

        setBlogPopupMessage('');
        setBlogPopupBusy(false);
        renderBlogActionPopup();

        popup.style.display = 'block';
        positionBlogActionPopup();
    }

    function closeBlogActionPopup() {
        const popup = document.getElementById('pm-blog-action-popup');
        if (!popup) return;
        popup.style.display = 'none';
        blogState.popupCharacterId = 0;
        blogState.popupCharacterName = '';
        blogState.popupAnchor = null;
        setBlogPopupMessage('');
    }

    async function runBlogPopupAction() {
        const popup = document.getElementById('pm-blog-action-popup');
        const actionButton = popup?.querySelector('.pmbr-popup-action');
        const characterId = blogState.popupCharacterId;
        const characterName = blogState.popupCharacterName;
        const action = actionButton?.dataset.action;

        if (!characterId || !action || blogState.busyCharacterId) return;

        await garantirListasCarregadas();

        blogState.busyCharacterId = characterId;
        setBlogPopupBusy(true);
        setBlogPopupMessage(
            action === 'remove'
                ? tUtils('Removendo marcador do blog…', 'Removing blog bookmark…')
                : tUtils('Adicionando marcador do blog…', 'Adding blog bookmark…'),
            'working'
        );
        setBlogManagerStatus(
            action === 'remove'
                ? fmtUtils('Removendo {name} em segundo plano…', 'Removing {name} in the background…', { name: characterName })
                : fmtUtils('Seguindo de volta {name} em segundo plano…', 'Following back {name} in the background…', { name: characterName }),
            'working'
        );
        updateAllBlogViews();

        try {
            if (action === 'remove') {
                await removeBlogBookmark(characterId);
                setBlogPopupMessage(tUtils('Marcador removido.', 'Bookmark removed.'), 'success');
                setBlogManagerStatus(fmtUtils('Você deixou de seguir o blog de {name}.', 'You unfollowed {name}\'s blog.', { name: characterName }), 'success');
            } else {
                await addBlogBookmark(characterId, characterName);
                setBlogPopupMessage(tUtils('Marcador adicionado.', 'Bookmark added.'), 'success');
                setBlogManagerStatus(fmtUtils('Agora você segue o blog de {name}.', 'You are now following {name}\'s blog.', { name: characterName }), 'success');
            }

            setTimeout(() => {
                if (blogState.popupCharacterId === characterId) {
                    closeBlogActionPopup();
                }
            }, 300);
        } catch (error) {
            await verifyBlogBookmarks().catch(() => {});
            setBlogPopupMessage(error.message, 'error');
            setBlogManagerStatus(error.message, 'error');
        } finally {
            blogState.busyCharacterId = 0;
            setBlogPopupBusy(false);
            updateAllBlogViews();
        }
    }

    function ensureBlogActionPopup() {
        if (document.getElementById('pm-blog-action-popup')) return;

        const popup = document.createElement('div');
        popup.id = 'pm-blog-action-popup';
        popup.style.cssText = 'display:none;position:fixed;z-index:2147483647;background:#181b22;color:#ffffff;border:1px solid #454f69;border-radius:10px;padding:10px 12px;width:245px;box-shadow:0 10px 24px rgba(0,0,0,0.55);font-family:"Segoe UI",Arial,sans-serif;font-size:12px;';
        popup.innerHTML = `
            <div class="pmbr-popup-head" style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
                <strong class="pmbr-popup-name" style="color:#ffffff;font-size:12px;"></strong>
                <button class="pmbr-popup-close" type="button" aria-label="${escapeHTML(tUtils('Fechar', 'Close'))}" style="background:#252b3a;color:#fff;border:1px solid #414a61;border-radius:5px;padding:1px 6px;cursor:pointer;">✕</button>
            </div>
            <div class="pmbr-popup-status" style="font-size:11px;color:#d1d5db;margin-bottom:6px;"></div>
            <div class="pmbr-popup-links" style="margin-bottom:8px;">
                <a class="pmbr-popup-blog-link" href="#" style="color:#93c5fd;font-size:11px;text-decoration:none;">${escapeHTML(tUtils('Abrir blog', 'Open blog'))}</a>
            </div>
            <div class="pmbr-popup-buttons" style="display:flex;gap:6px;">
                <button class="pmbr-popup-action" type="button" style="flex:1;padding:5px 8px;border-radius:6px;font-size:11px;font-weight:700;cursor:pointer;background:#047857;color:#ecfdf5;border:1px solid #10b981;"></button>
                <button class="pmbr-popup-cancel" type="button" style="padding:5px 8px;border-radius:6px;font-size:11px;font-weight:600;cursor:pointer;background:#282f40;color:#e5e7eb;border:1px solid #454f69;">${escapeHTML(tUtils('Cancelar', 'Cancel'))}</button>
            </div>
            <div class="pmbr-popup-message" style="margin-top:6px;font-size:11px;color:#fde68a;"></div>
        `;

        popup.querySelector('.pmbr-popup-close').addEventListener('click', closeBlogActionPopup);
        popup.querySelector('.pmbr-popup-cancel').addEventListener('click', closeBlogActionPopup);
        popup.querySelector('.pmbr-popup-action').addEventListener('click', runBlogPopupAction);

        document.body.appendChild(popup);
    }

    function updateBlogCommentIndicator(container) {
        const characterId = Number(container.dataset.characterId);
        const characterName = container.dataset.characterName;
        const badge = container.querySelector('.pm-blog-badge');
        const button = container.querySelector('.pm-blog-quick-btn');
        if (!badge || !button) return;

        if (!blogState.loaded) {
            badge.textContent = blogState.loading ? tUtils('Carregando…', 'Loading…') : tUtils('Não carregado', 'Not loaded');
            badge.className = 'pm-blog-badge pm-neutral';
            button.textContent = '⋯';
            button.title = tUtils('Carregar relações para gerenciar marcador', 'Load relationships to manage bookmark');
            button.className = 'pm-blog-quick-btn';
            button.disabled = blogState.loading;
            return;
        }

        const followsYou = blogState.followers.has(characterId);
        const youFollow = blogState.bookmarks.has(characterId);
        const busy = blogState.busyCharacterId === characterId;

        if (followsYou && youFollow) {
            badge.textContent = tUtils('Mútuo', 'Mutual');
            badge.className = 'pm-blog-badge pm-mutual';
        } else if (followsYou && !youFollow) {
            badge.textContent = tUtils('Segue você', 'Follows you');
            badge.className = 'pm-blog-badge pm-follower';
        } else if (!followsYou && youFollow) {
            badge.textContent = tUtils('Não te segue', 'Not following back');
            badge.className = 'pm-blog-badge pm-following';
        } else {
            badge.textContent = tUtils('Não segue', 'Not following');
            badge.className = 'pm-blog-badge pm-neutral';
        }

        button.disabled = busy || blogState.loading;
        if (busy) {
            button.textContent = '…';
            button.title = tUtils('Processando…', 'Processing…');
            button.className = 'pm-blog-quick-btn';
        } else if (youFollow) {
            button.textContent = '−';
            button.title = fmtUtils('Remover marcador de {name}', 'Remove bookmark for {name}', { name: characterName });
            button.className = 'pm-blog-quick-btn pm-remove';
        } else {
            button.textContent = '＋';
            button.title = fmtUtils('Seguir de volta {name}', 'Follow back {name}', { name: characterName });
            button.className = 'pm-blog-quick-btn pm-add';
        }
    }

    function annotateBlogComments() {
        if (!isBlogPage || blogState.isAnnotating) return;

        blogState.isAnnotating = true;
        try {
            const scope = obterEscopoPrincipal(document);
            const links = Array.from(scope.querySelectorAll('a[href*="/World/Popmundo.aspx/Character/"]'));

            links.forEach(link => {
                if (link.closest(`#${ID_JANELA_MODULO}, #pm-blog-action-popup, .pm-blog-comment-indicators, #ppm-sidemenu, #ctl00_cphRightColumn`)) return;
                if (link.querySelector('img')) return;
                if (/\/Character\/(?:Blog|Relations|Followers|Bookmarks)\//i.test(link.getAttribute('href') || '')) return;
                if (link.dataset.pmbrAnnotated === 'true') return;

                const characterId = extrairCharacterIdDeHrefBlog(link.getAttribute('href'));
                if (!characterId || characterId === blogOwnerId) return;

                const characterName = limparTexto(link) || `Character ${characterId}`;
                link.dataset.pmbrAnnotated = 'true';

                let container = link.nextElementSibling;
                if (!container || !container.classList?.contains('pm-blog-comment-indicators')) {
                    container = document.createElement('span');
                    container.className = 'pm-blog-comment-indicators';
                    container.dataset.characterId = String(characterId);
                    container.dataset.characterName = characterName;

                    const badge = document.createElement('span');
                    badge.className = 'pm-blog-badge pm-neutral';

                    const button = document.createElement('button');
                    button.type = 'button';
                    button.className = 'pm-blog-quick-btn';
                    button.addEventListener('click', event => {
                        event.preventDefault();
                        event.stopPropagation();
                        if (!blogState.loaded) {
                            refreshBlogRelationships(true);
                            return;
                        }
                        openBlogActionPopup(characterId, characterName, button);
                    });

                    container.append(' ', badge, ' ', button);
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
        blogState.observer = new MutationObserver(mutations => {
            if (blogState.isAnnotating) return;
            const relevante = mutations.some(m =>
                Array.from(m.addedNodes).some(
                    node => node.nodeType === 1 && !node.classList?.contains('pm-blog-comment-indicators')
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

        const onDocClick = event => {
            const popup = document.getElementById('pm-blog-action-popup');
            if (!popup || popup.style.display === 'none') return;
            if (popup.contains(event.target)) return;
            if (event.target.closest?.('[data-open-follow-popup], .pm-blog-quick-btn')) return;
            closeBlogActionPopup();
        };

        const onKeyDown = event => {
            if (event.key === 'Escape') closeBlogActionPopup();
        };

        const onReposition = () => positionBlogActionPopup();

        blogState.globalHandlers = { onDocClick, onKeyDown, onReposition };

        document.addEventListener('click', onDocClick);
        document.addEventListener('keydown', onKeyDown);
        window.addEventListener('resize', onReposition);
        window.addEventListener('scroll', onReposition, true);
    }

    function ensureBlogManagerStyles() {
        if (document.getElementById('char-controle-blog-estilos')) return;
        const style = document.createElement('style');
        style.id = 'char-controle-blog-estilos';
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
                margin-bottom: 6px;
            }
            #${ID_JANELA_MODULO} .pmbr-tabs-secondary {
                display: flex;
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
            #${ID_JANELA_MODULO} .pmbr-updates-meta {
                display: none;
                background: #1e2330;
                border: 1px solid #2f364a;
                border-radius: 7px;
                padding: 5px 8px;
                margin-bottom: 8px;
                font-size: 10px;
                line-height: 1.45;
                color: #cbd5e1;
            }
            #${ID_JANELA_MODULO} .pmbr-updates-meta strong {
                color: #e2e8f0;
            }
            #${ID_JANELA_MODULO} .pmbr-diff-group + .pmbr-diff-group {
                margin-top: 6px;
            }
            #${ID_JANELA_MODULO} .pmbr-diff-header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                padding: 4px 7px;
                border-radius: 5px;
                font-size: 10.5px;
                font-weight: 700;
                margin-bottom: 2px;
                background: #252b3b;
                color: #e5e7eb;
                border: 1px solid #394157;
            }
            #${ID_JANELA_MODULO} .pmbr-diff-header.pmbr-diff-new-follower {
                background: rgba(6, 78, 59, 0.35);
                border-color: rgba(52, 211, 153, 0.45);
                color: #6ee7b7;
            }
            #${ID_JANELA_MODULO} .pmbr-diff-header.pmbr-diff-unfollower {
                background: rgba(127, 29, 29, 0.35);
                border-color: rgba(248, 113, 113, 0.45);
                color: #fca5a5;
            }
            #${ID_JANELA_MODULO} .pmbr-diff-header.pmbr-diff-new-following {
                background: rgba(30, 58, 138, 0.35);
                border-color: rgba(96, 165, 250, 0.45);
                color: #93c5fd;
            }
            #${ID_JANELA_MODULO} .pmbr-diff-header.pmbr-diff-unfollowed {
                background: rgba(120, 53, 15, 0.35);
                border-color: rgba(251, 191, 36, 0.45);
                color: #fcd34d;
            }
            #${ID_JANELA_MODULO} .pmbr-diff-count {
                font-size: 10px;
                padding: 0 5px;
                border-radius: 4px;
                background: rgba(0, 0, 0, 0.25);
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
            #${ID_JANELA_MODULO} .pmbr-new-follower-star {
                color: #facc15 !important;
                margin-right: 3px;
            }
            #${ID_JANELA_MODULO} .pmbr-unfollow-mark {
                color: #fca5a5 !important;
                margin-right: 3px;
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

        if (instanciaAtiva && typeof instanciaAtiva.desmontar === 'function') {
            instanciaAtiva.desmontar();
        }

        const janelaShell = criarJanelaModuloDireita(
            ID_JANELA_MODULO,
            tUtils('Char - Controle do Blog', 'Char - Blog Control'),
            '#a78bfa',
            () => {
                if (instanciaAtiva) instanciaAtiva.desmontar();
                if (typeof opcoes.onFechar === 'function') opcoes.onFechar();
            }
        );
        if (!janelaShell) return null;

        ensureBlogActionPopup();

        const corpo = document.createElement('div');

        const statusBox = document.createElement('div');
        statusBox.id = 'pmbr-status';
        statusBox.textContent = tUtils('Pronto para carregar seguidores e marcadores em segundo plano.', 'Ready to load followers and bookmarks in the background.');
        statusBox.style.cssText = [
            'background:#232836',
            'border:1px solid #394157',
            'border-left:3px solid #a78bfa',
            'border-radius:7px',
            'padding:6px 9px',
            'margin-bottom:8px',
            'font-size:11px',
            'font-weight:600',
            'color:#ffffff'
        ].join(';');

        const summary = document.createElement('div');
        summary.className = 'pmbr-summary';
        summary.innerHTML = `
            <div class="pmbr-stat pmbr-stat-followers"><strong id="pmbr-followers-count">0</strong><span>${escapeHTML(tUtils('Seguidores', 'Followers'))}</span></div>
            <div class="pmbr-stat pmbr-stat-mutual"><strong id="pmbr-mutual-count">0</strong><span>${escapeHTML(tUtils('Mútuos', 'Mutuals'))}</span></div>
            <div class="pmbr-stat pmbr-stat-oneway"><strong id="pmbr-oneway-count">0</strong><span>${escapeHTML(tUtils('Não te segue', 'Not following back'))}</span></div>
        `;

        const tabs = document.createElement('div');
        tabs.className = 'pmbr-tabs';
        tabs.innerHTML = `
            <button type="button" class="pmbr-tab" data-tab="followers">${escapeHTML(tUtils('Seguidores', 'Followers'))}</button>
            <button type="button" class="pmbr-tab" data-tab="oneway">${escapeHTML(tUtils('Não te segue', 'Not following back'))}</button>
        `;

        const tabsSecondary = document.createElement('div');
        tabsSecondary.className = 'pmbr-tabs-secondary';
        tabsSecondary.innerHTML = `
            <button type="button" class="pmbr-tab" data-tab="updates">${escapeHTML(tUtils('Novidades', 'Updates'))}</button>
        `;

        const search = document.createElement('input');
        search.type = 'search';
        search.className = 'pmbr-search';
        search.placeholder = tUtils('Buscar personagem…', 'Search character…');
        search.value = blogState.search;
        search.addEventListener('input', () => {
            blogState.search = search.value;
            renderBlogManagerList();
        });

        const btnAtualizar = document.createElement('button');
        btnAtualizar.id = 'pmbr-btn-refresh';
        btnAtualizar.type = 'button';
        btnAtualizar.textContent = tUtils('↻ Atualizar listas em segundo plano', '↻ Refresh lists in background');
        btnAtualizar.style.cssText = [
            'width:100%',
            'padding:6px 10px',
            'margin-bottom:8px',
            'cursor:pointer',
            'background:#4c1d95',
            'color:#f5f3ff',
            'border:1px solid #8b5cf6',
            'border-radius:7px',
            'font-size:11px',
            'font-weight:700'
        ].join(';');
        btnAtualizar.onclick = () => refreshBlogRelationships(true, true);

        const btnVerificar = document.createElement('button');
        btnVerificar.id = 'pmbr-btn-verify';
        btnVerificar.type = 'button';
        btnVerificar.textContent = tUtils('🔍 Verificar', '🔍 Check');
        btnVerificar.style.cssText = [
            'display:none',
            'width:100%',
            'padding:6px 10px',
            'margin-bottom:8px',
            'cursor:pointer',
            'background:#4c1d95',
            'color:#f5f3ff',
            'border:1px solid #8b5cf6',
            'border-radius:7px',
            'font-size:11px',
            'font-weight:700'
        ].join(';');
        btnVerificar.onclick = () => verificarNovidadesBlog();

        const updatesMeta = document.createElement('div');
        updatesMeta.id = 'pmbr-updates-meta';
        updatesMeta.className = 'pmbr-updates-meta';

        const listBox = document.createElement('div');
        listBox.id = 'pmbr-list';
        listBox.className = 'pmbr-list';

        const rodapeAssinatura = document.createElement('div');
        rodapeAssinatura.textContent = tUtils('Atualizado por Arcilio (Criado por Amarita)', 'Updated by Arcilio (Created by Amarita)');
        rodapeAssinatura.style.cssText = [
            'margin-top:8px',
            'text-align:center',
            'font-size:10px',
            'font-weight:600',
            'color:#9ca3af',
            'letter-spacing:0.3px'
        ].join(';');

        [tabs, tabsSecondary].forEach(grupo => {
            grupo.querySelectorAll('.pmbr-tab').forEach(btn => {
                btn.addEventListener('click', () => showBlogManagerTab(btn.dataset.tab));
            });
        });

        corpo.appendChild(statusBox);
        corpo.appendChild(summary);
        corpo.appendChild(tabs);
        corpo.appendChild(tabsSecondary);
        corpo.appendChild(search);
        corpo.appendChild(btnAtualizar);
        corpo.appendChild(btnVerificar);
        corpo.appendChild(updatesMeta);
        corpo.appendChild(listBox);
        corpo.appendChild(rodapeAssinatura);

        janelaShell.corpo.appendChild(corpo);

        showBlogManagerTab(blogState.activeTab);
        if (!blogState.loaded && !blogState.loading) {
            refreshBlogRelationships(false, false);
        } else if (blogState.loaded) {
            setBlogManagerStatus(
                fmtUtils(
                    '{f} seguidor(es), {m} mútuo(s) e {o} não te segue.',
                    '{f} follower(s), {m} mutual(s), {o} not following back.',
                    { f: blogState.followers.size, m: mutualCountBlog(), o: notFollowingBackListBlog().length }
                ),
                'success'
            );
            updateAllBlogViews();
        }

        const controlador = {
            elemento: janelaShell.janela,
            desmontar() {
                closeBlogActionPopup();
                const popup = document.getElementById('pm-blog-action-popup');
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
        if (instanciaAtiva && typeof instanciaAtiva.desmontar === 'function') {
            instanciaAtiva.desmontar();
        }
    }

    return {
        id: 'char-controle-blog',
        get nome() {
            return tUtils('Char - Controle do Blog', 'Char - Blog Control');
        },
        get descricao() {
            return tUtils(
                'Exibe seguidores, seguidores mútuos e quem não te segue no blog, permitindo seguir de volta ou remover marcadores em segundo plano.',
                'Shows blog followers, mutual followers, and who does not follow back, allowing you to follow back or remove bookmarks in the background.'
            );
        },
        corDestaque: '#a78bfa',
        iniciarSegundoPlano,
        montar,
        desmontar,
        exportBackup() {
            const charMap = lerMapaPersonagensBlog();
            const keysSet = new Set();
            const tracked = lerStorage(KEY_BLOG_UPDATES_KEYS, []);
            if (Array.isArray(tracked)) {
                tracked.forEach(k => { if (k) keysSet.add(String(k)); });
            }
            Object.entries(charMap.guids || {}).forEach(([guid, cid]) => {
                if (cid) keysSet.add(String(cid));
                if (guid) keysSet.add(`guid_${guid}`);
            });
            Object.values(charMap.names || {}).forEach(cid => {
                if (cid) keysSet.add(String(cid));
            });
            if (charMap.lastCharId) keysSet.add(String(charMap.lastCharId));
            if (blogState.charKey) keysSet.add(String(blogState.charKey));
            try {
                for (let i = 0; i < localStorage.length; i++) {
                    const k = localStorage.key(i);
                    if (k && k.startsWith(KEY_BLOG_UPDATES_PREFIX)) {
                        keysSet.add(k.slice(KEY_BLOG_UPDATES_PREFIX.length));
                    }
                }
            } catch (_) {}
            const updatesByChar = {};
            keysSet.forEach(charKey => {
                const dados = lerDadosNovidadesPersonagem(charKey);
                if (dados && typeof dados === 'object') {
                    updatesByChar[charKey] = dados;
                }
            });
            return {
                charMap,
                updatesByChar
            };
        },
        importBackup(data) {
            if (!data || typeof data !== 'object') return false;
            if (data.charMap && typeof data.charMap === 'object') {
                const merged = lerMapaPersonagensBlog();
                if (data.charMap.guids && typeof data.charMap.guids === 'object') {
                    Object.assign(merged.guids, data.charMap.guids);
                }
                if (data.charMap.names && typeof data.charMap.names === 'object') {
                    Object.assign(merged.names, data.charMap.names);
                }
                if (data.charMap.lastCharId && !merged.lastCharId) {
                    merged.lastCharId = String(data.charMap.lastCharId);
                }
                salvarStorage(KEY_BLOG_CHAR_MAP, merged);
            }
            if (data.updatesByChar && typeof data.updatesByChar === 'object') {
                Object.entries(data.updatesByChar).forEach(([charKey, dados]) => {
                    if (charKey && dados && typeof dados === 'object') {
                        salvarDadosNovidadesPersonagem(charKey, dados);
                    }
                });
            }
            return true;
        }
    };
}
