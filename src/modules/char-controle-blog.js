import { lerStorage, salvarStorage } from '../core/storage.js';
import { sleep, parseHTML, limparTexto } from '../core/dom.js';
import { criarJanelaModuloDireita } from '../core/window.js';

// =========================================================================
// MÓDULO ISOLADO 3: Char - Controle do Blog (janela própria à direita)
// =========================================================================
export function criarModuloControleBlog() {
    const ID_JANELA_MODULO = 'popmundo-modulo-char-controle-blog';
    const KEY_BLOG_TAB = 'popmundo_utils_blog_tab_v1';
    const KEY_BLOG_REL_CACHE = 'popmundo_utils_blog_rel_cache_v1';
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
        followers: new Map(),
        bookmarks: new Map(),
        blogUrlCache: new Map(),
        loaded: false,
        loading: false,
        refreshPromise: null,
        busyCharacterId: 0,
        activeTab: lerStorage(KEY_BLOG_TAB, 'followers') || 'followers',
        search: '',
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
        const res = await fetch(url, { credentials: 'include' });
        if (!res.ok) {
            throw new Error(`Falha ao abrir página (HTTP ${res.status})`);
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
        if (blogState.loading) {
            return 'Carregando seguidores e blogs seguidos…';
        }
        if (!blogState.loaded) {
            return 'As listas ainda não foram carregadas.';
        }
        if (blogState.search) {
            return 'Nenhum nome correspondente encontrado.';
        }
        if (blogState.activeTab === 'oneway') {
            return 'Todos os blogs que você segue também seguem o seu blog.';
        }
        return 'A sua lista de seguidores está vazia.';
    }

    function renderBlogManagerList() {
        updateBlogManagerSummary();

        const panel = document.getElementById(ID_JANELA_MODULO);
        const container = panel?.querySelector('#pmbr-list');
        if (!container) return;

        const people = filteredBlogManagerList();

        if (!people.length) {
            container.innerHTML = `<div class="pmbr-empty">${escapeHTML(blogManagerEmptyMessage())}</div>`;
            return;
        }

        container.innerHTML = people.map(person => {
            const followsYou = blogState.followers.has(person.id);
            const youFollow = blogState.bookmarks.has(person.id);
            const busy = blogState.busyCharacterId === person.id;

            let statusText = '';
            if (followsYou && youFollow) {
                statusText = '✅ Seguem-se mutuamente';
            } else if (followsYou && !youFollow) {
                statusText = '➕ Segue você; não segue de volta';
            } else if (!followsYou && youFollow) {
                statusText = '➡️ Não te segue';
            }

            const safeName = escapeHTML(person.name);

            return `
                <div class="pmbr-person" data-character-id="${person.id}">
                    <div class="pmbr-person-icon">
                        ${followsYou && youFollow ? '🤝' : followsYou ? '👀' : '➡️'}
                    </div>
                    <div class="pmbr-person-info">
                        <a class="pmbr-person-name" href="${BLOG_PATHS.blog(person.id)}" title="Abrir blog">
                            ${safeName}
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
                        ${busy ? '⏳ Processando…' : youFollow ? '− Remover' : '＋ Seguir de volta'}
                    </button>
                </div>
            `;
        }).join('');

        container.querySelectorAll('[data-open-follow-popup]').forEach(button => {
            button.addEventListener('click', event => {
                event.preventDefault();
                event.stopPropagation();
                const id = Number(button.dataset.openFollowPopup);
                const nome = button.dataset.characterName;
                const youFollow = blogState.bookmarks.has(id);

                if (youFollow) {
                    removerDiretoEmSegundoPlano(id, nome);
                } else if (blogState.activeTab === 'followers') {
                    seguirDeVoltaDiretoEmSegundoPlano(id, nome);
                } else {
                    openBlogActionPopup(id, nome, button);
                }
            });
        });
    }

    function showBlogManagerTab(tab) {
        const tabValida = tab === 'oneway' ? 'oneway' : 'followers';
        blogState.activeTab = tabValida;
        salvarStorage(KEY_BLOG_TAB, tabValida);

        const panel = document.getElementById(ID_JANELA_MODULO);
        if (!panel) return;

        panel.querySelectorAll('.pmbr-tab').forEach(button => {
            const active = button.dataset.tab === tabValida;
            button.style.background = active ? '#6d28d9' : '#232733';
            button.style.color = '#ffffff';
            button.style.borderColor = active ? '#a78bfa' : '#444c61';
        });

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

    function salvarCacheListasBlog() {
        try {
            localStorage.setItem(KEY_BLOG_REL_CACHE, JSON.stringify({
                followers: Array.from(blogState.followers.values()),
                bookmarks: Array.from(blogState.bookmarks.values()),
                savedAt: Date.now()
            }));
        } catch (_) {}
    }

    function restaurarCacheListasBlog() {
        try {
            const raw = localStorage.getItem(KEY_BLOG_REL_CACHE);
            if (!raw) return false;
            const obj = JSON.parse(raw);
            if (!obj || !Array.isArray(obj.followers) || !Array.isArray(obj.bookmarks)) return false;
            if (typeof obj.savedAt !== 'number' || Date.now() - obj.savedAt > BLOG_REL_CACHE_TTL_MS) {
                return false;
            }
            blogState.followers = new Map(obj.followers.filter(p => p && p.id).map(p => [Number(p.id), p]));
            blogState.bookmarks = new Map(obj.bookmarks.filter(p => p && p.id).map(p => [Number(p.id), p]));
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
                'success'
            );
            updateAllBlogViews();
            return;
        }

        blogState.loading = true;
        updateAllBlogViews();

        if (announce) {
            setBlogManagerStatus('Carregando seguidores e blogs seguidos…', 'working');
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
                    'success'
                );
            } catch (error) {
                blogState.loaded = false;
                setBlogManagerStatus(`Não foi possível carregar as listas: ${error.message}.`, 'error');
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

                complete(new Error('O carregamento excedeu o tempo limite.'));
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
                            reject(new Error('Não foi possível acessar a página oculta.'));
                            return;
                        }
                        resolve(doc);
                    } catch (_) {
                        reject(new Error('Não foi possível acessar a página oculta.'));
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
                complete(new Error('Não foi possível carregar a página oculta.'));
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
        throw ultimoErro || new Error('O carregamento excedeu o tempo limite.');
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
            throw new Error('O ícone de marcador ao lado de "Blog de ..." não foi encontrado.');
        }

        const imageState = blogBookmarkImageState(bookmarkControl);
        if (imageState === null) {
            throw new Error('Não foi possível identificar o estado atual do marcador do blog.');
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
            throw new Error('O Popmundo não adicionou o marcador do blog.');
        }
    }

    async function seguirDeVoltaDiretoEmSegundoPlano(characterId, characterName) {
        if (!characterId || blogState.busyCharacterId) return;

        await garantirListasCarregadas();

        blogState.busyCharacterId = Number(characterId);
        setBlogManagerStatus(`Seguindo de volta ${characterName || `Character ${characterId}`} em segundo plano…`, 'working');
        updateAllBlogViews();

        try {
            await addBlogBookmark(Number(characterId), characterName);
            setBlogManagerStatus(`Agora você segue o blog de ${characterName || `Character ${characterId}`}.`, 'success');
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
                throw new Error('O controle Remover Marcador não foi encontrado.');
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
            throw new Error('O Popmundo não removeu o marcador do blog.');
        }
    }

    async function removerDiretoEmSegundoPlano(characterId, characterName) {
        if (!characterId || blogState.busyCharacterId) return;

        await garantirListasCarregadas();

        blogState.busyCharacterId = Number(characterId);
        setBlogManagerStatus(`Removendo ${characterName || `Character ${characterId}`} em segundo plano…`, 'working');
        updateAllBlogViews();

        try {
            await removeBlogBookmark(Number(characterId));
            setBlogManagerStatus(`Você deixou de seguir o blog de ${characterName || `Character ${characterId}`}.`, 'success');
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

        let status = 'Relação desconhecida';
        if (followsYou && youFollow) status = '✅ Seguem-se mutuamente';
        else if (followsYou && !youFollow) status = '➕ Segue você; não segue de volta';
        else if (!followsYou && youFollow) status = '➡️ Não te segue';
        popup.querySelector('.pmbr-popup-status').textContent = status;

        const actionButton = popup.querySelector('.pmbr-popup-action');
        if (youFollow) {
            actionButton.textContent = '− Remover';
            actionButton.className = 'pmbr-popup-action pmbr-remove';
            actionButton.dataset.action = 'remove';
        } else {
            actionButton.textContent = '＋ Seguir de volta';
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
            action === 'remove' ? 'Removendo marcador do blog…' : 'Adicionando marcador do blog…',
            'working'
        );
        setBlogManagerStatus(
            action === 'remove'
                ? `Removendo ${characterName} em segundo plano…`
                : `Seguindo de volta ${characterName} em segundo plano…`,
            'working'
        );
        updateAllBlogViews();

        try {
            if (action === 'remove') {
                await removeBlogBookmark(characterId);
                setBlogPopupMessage('Marcador removido.', 'success');
                setBlogManagerStatus(`Você deixou de seguir o blog de ${characterName}.`, 'success');
            } else {
                await addBlogBookmark(characterId, characterName);
                setBlogPopupMessage('Marcador adicionado.', 'success');
                setBlogManagerStatus(`Agora você segue o blog de ${characterName}.`, 'success');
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
            badge.textContent = blogState.loading ? 'Carregando…' : 'Não carregado';
            badge.className = 'pm-blog-badge pm-neutral';
            button.textContent = '⋯';
            button.title = 'Carregar relações para gerenciar marcador';
            button.className = 'pm-blog-quick-btn';
            button.disabled = blogState.loading;
            return;
        }

        const followsYou = blogState.followers.has(characterId);
        const youFollow = blogState.bookmarks.has(characterId);
        const busy = blogState.busyCharacterId === characterId;

        if (followsYou && youFollow) {
            badge.textContent = 'Mútuo';
            badge.className = 'pm-blog-badge pm-mutual';
        } else if (followsYou && !youFollow) {
            badge.textContent = 'Segue você';
            badge.className = 'pm-blog-badge pm-follower';
        } else if (!followsYou && youFollow) {
            badge.textContent = 'Não te segue';
            badge.className = 'pm-blog-badge pm-following';
        } else {
            badge.textContent = 'Não segue';
            badge.className = 'pm-blog-badge pm-neutral';
        }

        button.disabled = busy || blogState.loading;
        if (busy) {
            button.textContent = '…';
            button.title = 'Processando…';
            button.className = 'pm-blog-quick-btn';
        } else if (youFollow) {
            button.textContent = '−';
            button.title = `Remover marcador de ${characterName}`;
            button.className = 'pm-blog-quick-btn pm-remove';
        } else {
            button.textContent = '＋';
            button.title = `Seguir de volta ${characterName}`;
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

        if (instanciaAtiva && typeof instanciaAtiva.desmontar === 'function') {
            instanciaAtiva.desmontar();
        }

        const janelaShell = criarJanelaModuloDireita(
            ID_JANELA_MODULO,
            'Char - Controle do Blog',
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
        statusBox.textContent = 'Pronto para carregar seguidores e marcadores em segundo plano.';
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
            <div class="pmbr-stat pmbr-stat-followers"><strong id="pmbr-followers-count">0</strong><span>Seguidores</span></div>
            <div class="pmbr-stat pmbr-stat-mutual"><strong id="pmbr-mutual-count">0</strong><span>Mútuos</span></div>
            <div class="pmbr-stat pmbr-stat-oneway"><strong id="pmbr-oneway-count">0</strong><span>Não te segue</span></div>
        `;

        const tabs = document.createElement('div');
        tabs.className = 'pmbr-tabs';
        tabs.innerHTML = `
            <button type="button" class="pmbr-tab" data-tab="followers">Seguidores</button>
            <button type="button" class="pmbr-tab" data-tab="oneway">Não te segue</button>
        `;

        const search = document.createElement('input');
        search.type = 'search';
        search.className = 'pmbr-search';
        search.placeholder = 'Buscar personagem…';
        search.value = blogState.search;
        search.addEventListener('input', () => {
            blogState.search = search.value;
            renderBlogManagerList();
        });

        const btnAtualizar = document.createElement('button');
        btnAtualizar.type = 'button';
        btnAtualizar.textContent = '↻ Atualizar listas em segundo plano';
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

        const listBox = document.createElement('div');
        listBox.id = 'pmbr-list';
        listBox.className = 'pmbr-list';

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

        tabs.querySelectorAll('.pmbr-tab').forEach(btn => {
            btn.addEventListener('click', () => showBlogManagerTab(btn.dataset.tab));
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
        nome: 'Char - Controle do Blog',
        descricao: 'Exibe seguidores, seguidores mútuos e quem não te segue no blog, permitindo seguir de volta ou remover marcadores em segundo plano.',
        corDestaque: '#a78bfa',
        iniciarSegundoPlano,
        montar,
        desmontar
    };
}
