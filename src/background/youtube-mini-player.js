import { tUtils } from '../core/i18n.js';

// =========================================================================
// MÓDULO ISOLADO 6: YouTube Mini Player (oculto na caixa de seleção;
// funciona silenciosamente em segundo plano enquanto o Popmundo Utils estiver ativo)
// =========================================================================
export const ModuloYouTubeMiniPlayer = (() => {
    const PREFIX = 'pm-yt-mini';
    const MARKER_ATTR = 'data-pm-yt-processed';

    function injetarEstilos() {
        if (document.getElementById(`${PREFIX}-styles`)) return;

        const style = document.createElement('style');
        style.id = `${PREFIX}-styles`;
        style.textContent = `
            .${PREFIX}-trigger {
                display: inline-flex;
                align-items: center;
                justify-content: center;
                margin-left: 4px;
                padding: 0 4px;
                height: 13px;
                border-radius: 3px;
                background: #ff0033;
                color: #ffffff !important;
                font-size: 8px;
                font-weight: 700;
                font-family: "Segoe UI", Arial, sans-serif;
                line-height: 1;
                cursor: pointer;
                vertical-align: baseline;
                position: relative;
                top: -1px;
                border: none;
                box-shadow: 0 1px 2px rgba(0, 0, 0, 0.25);
                transition: transform 0.12s ease, background 0.12s ease;
                user-select: none;
            }
            .${PREFIX}-trigger:hover {
                background: #cc0029;
                transform: scale(1.06);
            }

            #${PREFIX}-modal-backdrop {
                position: fixed;
                inset: 0;
                background: rgba(0, 0, 0, 0.62);
                z-index: 2147483645;
                display: flex;
                align-items: center;
                justify-content: center;
                font-family: "Segoe UI", Arial, sans-serif;
            }
            #${PREFIX}-modal-box {
                position: relative;
                background: #181b22;
                color: #f1f5f9;
                border: 1px solid #3c4459;
                border-radius: 10px;
                padding: 16px 18px;
                width: 320px;
                max-width: 92vw;
                box-shadow: 0 12px 30px rgba(0, 0, 0, 0.55);
                text-align: center;
                box-sizing: border-box;
            }
            #${PREFIX}-modal-close {
                position: absolute;
                top: 8px;
                right: 10px;
                background: transparent;
                border: none;
                color: #94a3b8;
                font-size: 15px;
                font-weight: 700;
                cursor: pointer;
                line-height: 1;
            }
            #${PREFIX}-modal-close:hover {
                color: #ffffff;
            }
            #${PREFIX}-modal-title {
                margin: 0 0 6px 0;
                font-size: 14px;
                font-weight: 700;
                color: #ffffff;
            }
            #${PREFIX}-modal-desc {
                margin: 0 0 14px 0;
                font-size: 12px;
                color: #cbd5e1;
                line-height: 1.4;
            }
            #${PREFIX}-modal-actions {
                display: flex;
                gap: 8px;
                justify-content: center;
            }
            .${PREFIX}-btn {
                flex: 1;
                padding: 8px 10px;
                border: none;
                border-radius: 6px;
                font-size: 12px;
                font-weight: 700;
                cursor: pointer;
                transition: opacity 0.15s ease, transform 0.12s ease;
            }
            .${PREFIX}-btn:hover {
                opacity: 0.94;
                transform: translateY(-1px);
            }
            .${PREFIX}-btn-tab {
                background: #2b3142;
                color: #ffffff;
                border: 1px solid #475569;
            }
            .${PREFIX}-btn-mini {
                background: #ff0033;
                color: #ffffff;
            }
            #${PREFIX}-modal-cancel {
                margin-top: 10px;
                background: transparent;
                border: none;
                color: #94a3b8;
                font-size: 11px;
                cursor: pointer;
                text-decoration: underline;
            }

            #${PREFIX}-player-wrap {
                position: fixed;
                top: 16px;
                right: 16px;
                width: 360px;
                max-width: calc(100vw - 32px);
                background: #14171f;
                border: 1px solid #3c4459;
                border-radius: 10px;
                overflow: hidden;
                box-shadow: 0 10px 28px rgba(0, 0, 0, 0.6);
                z-index: 2147483646;
                font-family: "Segoe UI", Arial, sans-serif;
            }
            #${PREFIX}-player-header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                padding: 7px 10px;
                background: #202430;
                color: #f8fafc;
                font-size: 11px;
                font-weight: 700;
                cursor: move;
                user-select: none;
                border-bottom: 1px solid #2e3548;
            }
            #${PREFIX}-player-controls {
                display: flex;
                align-items: center;
                gap: 6px;
            }
            .${PREFIX}-ctrl-btn {
                background: #2e3444;
                border: 1px solid #475569;
                color: #ffffff;
                border-radius: 5px;
                padding: 2px 7px;
                font-size: 11px;
                font-weight: 600;
                cursor: pointer;
                line-height: 1.3;
            }
            .${PREFIX}-ctrl-btn:hover {
                background: #3f475e;
            }
            .${PREFIX}-ctrl-close:hover {
                background: #dc2626;
                border-color: #ef4444;
            }
            #${PREFIX}-player-body {
                position: relative;
                width: 100%;
                aspect-ratio: 16 / 9;
                background: #000000;
            }
            #${PREFIX}-player-body iframe {
                width: 100%;
                height: 100%;
                border: 0;
                display: block;
            }
        `;
        document.head.appendChild(style);
    }

    function extrairVideoId(urlStr) {
        if (!urlStr) return null;
        try {
            const url = new URL(urlStr, window.location.origin);
            const host = url.hostname.replace(/^www\./, '').toLowerCase();

            if (host === 'youtu.be') {
                const id = url.pathname.split('/').filter(Boolean)[0];
                return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
            }

            if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com') {
                if (url.pathname === '/watch') {
                    const v = url.searchParams.get('v');
                    return v && /^[a-zA-Z0-9_-]{11}$/.test(v) ? v : null;
                }
                const matchPath = url.pathname.match(/^\/(shorts|embed|live|v)\/([a-zA-Z0-9_-]{11})/);
                if (matchPath) return matchPath[2];
            }
        } catch (_) {
            return null;
        }
        return null;
    }

    function fecharModal() {
        const modal = document.getElementById(`${PREFIX}-modal-backdrop`);
        if (modal) modal.remove();
    }

    function abrirEmNovaAba(urlOriginal) {
        window.open(urlOriginal, '_blank', 'noopener,noreferrer');
    }

    function abrirMiniPlayer(videoId, urlOriginal) {
        let wrap = document.getElementById(`${PREFIX}-player-wrap`);
        if (!wrap) {
            wrap = document.createElement('div');
            wrap.id = `${PREFIX}-player-wrap`;
            wrap.innerHTML = `
                <div id="${PREFIX}-player-header">
                    <span>▶ YouTube Mini Player</span>
                    <div id="${PREFIX}-player-controls">
                        <button type="button" class="${PREFIX}-ctrl-btn" id="${PREFIX}-open-ext" title="${tUtils('Abrir no YouTube (nova aba)', 'Open on YouTube (new tab)')}">${tUtils('↗ Nova aba', '↗ New tab')}</button>
                        <button type="button" class="${PREFIX}-ctrl-btn ${PREFIX}-ctrl-close" id="${PREFIX}-close-player" title="${tUtils('Fechar', 'Close')}">✕</button>
                    </div>
                </div>
                <div id="${PREFIX}-player-body"></div>
            `;
            document.body.appendChild(wrap);

            wrap.querySelector(`#${PREFIX}-close-player`).addEventListener('click', () => {
                wrap.remove();
            });

            tornarArrastavel(wrap, wrap.querySelector(`#${PREFIX}-player-header`));
        }

        const btnExt = wrap.querySelector(`#${PREFIX}-open-ext`);
        btnExt.onclick = () => abrirEmNovaAba(urlOriginal);

        const body = wrap.querySelector(`#${PREFIX}-player-body`);
        body.innerHTML = `
            <iframe
                src="https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowfullscreen>
            </iframe>
        `;
    }

    function abrirModalConfirmacao(videoId, urlOriginal) {
        fecharModal();

        const backdrop = document.createElement('div');
        backdrop.id = `${PREFIX}-modal-backdrop`;
        backdrop.innerHTML = `
            <div id="${PREFIX}-modal-box">
                <button type="button" id="${PREFIX}-modal-close" title="${tUtils('Fechar', 'Close')}">✕</button>
                <div id="${PREFIX}-modal-title">${tUtils('Abrir vídeo do YouTube', 'Open YouTube video')}</div>
                <div id="${PREFIX}-modal-desc">${tUtils('Como você deseja abrir este vídeo?', 'How would you like to open this video?')}</div>
                <div id="${PREFIX}-modal-actions">
                    <button type="button" class="${PREFIX}-btn ${PREFIX}-btn-tab" id="${PREFIX}-opt-tab">${tUtils('Nova aba', 'New tab')}</button>
                    <button type="button" class="${PREFIX}-btn ${PREFIX}-btn-mini" id="${PREFIX}-opt-mini">${tUtils('Tela reduzida', 'Mini player')}</button>
                </div>
                <button type="button" id="${PREFIX}-modal-cancel">${tUtils('Cancelar', 'Cancel')}</button>
            </div>
        `;

        backdrop.addEventListener('click', (e) => {
            if (e.target === backdrop) fecharModal();
        });

        backdrop.querySelector(`#${PREFIX}-modal-close`).addEventListener('click', fecharModal);
        backdrop.querySelector(`#${PREFIX}-opt-tab`).addEventListener('click', () => {
            fecharModal();
            abrirEmNovaAba(urlOriginal);
        });
        backdrop.querySelector(`#${PREFIX}-opt-mini`).addEventListener('click', () => {
            fecharModal();
            abrirMiniPlayer(videoId, urlOriginal);
        });
        backdrop.querySelector(`#${PREFIX}-modal-cancel`).addEventListener('click', fecharModal);

        document.body.appendChild(backdrop);
    }

    function tornarArrastavel(elemento, alca) {
        let arrastando = false;
        let offsetX = 0;
        let offsetY = 0;

        alca.addEventListener('mousedown', (e) => {
            if (e.target.tagName === 'BUTTON') return;
            arrastando = true;
            const rect = elemento.getBoundingClientRect();
            offsetX = e.clientX - rect.left;
            offsetY = e.clientY - rect.top;
            elemento.style.right = 'auto';
            elemento.style.left = `${rect.left}px`;
            elemento.style.top = `${rect.top}px`;
            e.preventDefault();
        });

        document.addEventListener('mousemove', (e) => {
            if (!arrastando) return;
            const maxLeft = window.innerWidth - elemento.offsetWidth;
            const maxTop = window.innerHeight - elemento.offsetHeight;
            const novoLeft = Math.max(0, Math.min(e.clientX - offsetX, maxLeft));
            const novoTop = Math.max(0, Math.min(e.clientY - offsetY, maxTop));
            elemento.style.left = `${novoLeft}px`;
            elemento.style.top = `${novoTop}px`;
        });

        document.addEventListener('mouseup', () => {
            arrastando = false;
        });
    }

    function interceptarCliqueLink(evento, link, videoId) {
        if (evento.button !== 0 || evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.altKey) {
            return;
        }
        evento.preventDefault();
        evento.stopPropagation();
        if (typeof evento.stopImmediatePropagation === 'function') {
            evento.stopImmediatePropagation();
        }
        abrirModalConfirmacao(videoId, link.href);
    }

    function processarLinks(raiz = document) {
        const links = raiz.querySelectorAll ? raiz.querySelectorAll(`a[href]:not([${MARKER_ATTR}])`) : [];

        links.forEach((link) => {
            link.setAttribute(MARKER_ATTR, '1');

            const href = link.href;
            const videoId = extrairVideoId(href);
            if (!videoId) return;

            // Evita abertura forçada em nova aba pelo atributo target="_blank"
            if (link.hasAttribute('target')) {
                link.removeAttribute('target');
            }

            // Intercepta o clique diretamente no link em fase de captura
            link.addEventListener('click', (e) => interceptarCliqueLink(e, link, videoId), true);

            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `${PREFIX}-trigger`;
            btn.textContent = '▶';
            btn.title = tUtils('Abrir vídeo (Nova aba ou Tela reduzida)', 'Open video (New tab or Mini player)');

            btn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                if (typeof e.stopImmediatePropagation === 'function') {
                    e.stopImmediatePropagation();
                }
                abrirModalConfirmacao(videoId, href);
            }, true);

            link.insertAdjacentElement('afterend', btn);
        });
    }

    function init() {
        if (!document.body) return;
        if (window.__PM_YT_MINI_LOADED__) return;
        window.__PM_YT_MINI_LOADED__ = true;

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') fecharModal();
        });

        injetarEstilos();
        processarLinks(document);

        const observer = new MutationObserver((mutations) => {
            for (const mutation of mutations) {
                for (const node of mutation.addedNodes) {
                    if (node.nodeType === Node.ELEMENT_NODE) {
                        if (node.tagName === 'A') {
                            processarLinks(node.parentElement || document);
                        } else if (node.querySelector && node.querySelector('a[href]')) {
                            processarLinks(node);
                        }
                    }
                }
            }
        });

        observer.observe(document.body, { childList: true, subtree: true });
    }

    function setIdioma() {
        const titleTrigger = tUtils('Abrir vídeo (Nova aba ou Tela reduzida)', 'Open video (New tab or Mini player)');
        document.querySelectorAll(`.${PREFIX}-trigger`).forEach(btn => {
            btn.title = titleTrigger;
        });
        const wrap = document.getElementById(`${PREFIX}-player-wrap`);
        if (wrap) {
            const btnExt = wrap.querySelector(`#${PREFIX}-open-ext`);
            const btnClose = wrap.querySelector(`#${PREFIX}-close-player`);
            if (btnExt) {
                btnExt.title = tUtils('Abrir no YouTube (nova aba)', 'Open on YouTube (new tab)');
                btnExt.textContent = tUtils('↗ Nova aba', '↗ New tab');
            }
            if (btnClose) {
                btnClose.title = tUtils('Fechar', 'Close');
            }
        }
    }

    return {
        init,
        setIdioma
    };
})();
