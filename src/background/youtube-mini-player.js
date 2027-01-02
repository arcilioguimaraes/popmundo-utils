import { lerStorage, salvarStorage } from '../core/storage.js';
import { tUtils, fmtUtils } from '../core/i18n.js';
import { lerTemaUtils } from '../core/theme.js';
import { registrarProvedorBackup } from '../core/backup.js';

// =========================================================================
// MÓDULO: YouTube Player & Mini Player (tudo embutido na aba do Popmundo:
// intercepta links do jogo, busca, playlists, Aleatório/Repetir e auto-retomada)
// =========================================================================
export const YOUTUBE_WINDOW_ID = 'pm-youtube-root';

const PREFIX = 'pm-yt-mini';
const STYLE_PANEL_ID = 'pm-youtube-panel-style';
const MARKER_ATTR = 'data-pm-yt-processed';
const YT_RED = '#ff0033';

const KEYS = {
    CONFIG: 'pm_yt_cfg_v1',
    UI: 'pm_yt_ui_v1',
    PLAYLISTS: 'pm_yt_playlists_v1',
    PLAYER_STATE: 'pm_yt_player_state_v1'
};

export const ModuloYouTubeMiniPlayer = (() => {
    let temaAtual = null;
    let activeVideoId = '';
    let handshakeTimer = null;
    let messageListenerAttached = false;
    let lastSavedProgressAt = 0;

    const runtime = {
        searchQuery: '',
        searchResults: [],
        loadingSearch: false,
        loadingImport: false,
        selectedPlaylistId: '',
        targetPlaylistId: '',
        showCreatePlaylist: false,
        showImportPlaylist: false,
        statusMsg: '',
        statusIsErr: false,
        liveTimeSec: 0
    };

    function obterTema() {
        return temaAtual || lerTemaUtils();
    }

    function escapeHtml(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function storeGet(key, fallback) {
        const v = lerStorage(key, null);
        if (v !== null && v !== undefined) return v;
        try {
            const raw = localStorage.getItem(key);
            if (raw !== null) return JSON.parse(raw);
        } catch (_) {}
        return fallback;
    }

    function storeSet(key, val) {
        salvarStorage(key, val);
        try {
            localStorage.setItem(key, JSON.stringify(val));
        } catch (_) {}
    }

    function loadConfig() {
        const raw = storeGet(KEYS.CONFIG, {}) || {};
        return {
            autoResume: raw.autoResume !== false,
            autoSkipError: raw.autoSkipError !== false,
            apiKey: String(raw.apiKey || '').trim()
        };
    }

    function saveConfig(patch) {
        const next = { ...loadConfig(), ...(patch || {}) };
        storeSet(KEYS.CONFIG, next);
        return next;
    }

    function loadUiState() {
        const raw = storeGet(KEYS.UI, {}) || {};
        return {
            open: Boolean(raw.open),
            minimized: Boolean(raw.minimized),
            hideVideo: Boolean(raw.hideVideo),
            tab: ['playlists', 'tracks', 'search', 'config'].includes(raw.tab) ? raw.tab : 'playlists',
            posTop: typeof raw.posTop === 'number' ? raw.posTop : null,
            posLeft: typeof raw.posLeft === 'number' ? raw.posLeft : null
        };
    }

    function saveUiState(patch) {
        const next = { ...loadUiState(), ...(patch || {}) };
        storeSet(KEYS.UI, next);
        return next;
    }

    function loadPlaylists() {
        const arr = storeGet(KEYS.PLAYLISTS, null);
        return Array.isArray(arr) ? arr.filter(p => p && p.id && p.name) : [];
    }

    function savePlaylists(list) {
        const clean = Array.isArray(list) ? list : [];
        storeSet(KEYS.PLAYLISTS, clean);
        return clean;
    }

    function loadPlayerState() {
        const st = storeGet(KEYS.PLAYER_STATE, null) || {};
        return {
            queuePlaylistId: String(st.queuePlaylistId || ''),
            queuePlaylistName: String(st.queuePlaylistName || ''),
            queueTracks: Array.isArray(st.queueTracks) ? st.queueTracks : [],
            queueIndex: Number.isFinite(Number(st.queueIndex)) ? Number(st.queueIndex) : 0,
            currentVideoId: String(st.currentVideoId || ''),
            currentTitle: String(st.currentTitle || ''),
            currentChannel: String(st.currentChannel || ''),
            currentTimeSec: Number.isFinite(Number(st.currentTimeSec)) ? Math.max(0, Number(st.currentTimeSec)) : 0,
            isPlaying: Boolean(st.isPlaying),
            shuffle: Boolean(st.shuffle),
            repeat: ['off', 'context', 'track'].includes(st.repeat) ? st.repeat : 'off',
            volume: Number.isFinite(Number(st.volume)) ? Math.max(0, Math.min(100, Number(st.volume))) : 80,
            lastError: String(st.lastError || ''),
            updatedAt: Number(st.updatedAt || 0)
        };
    }

    function savePlayerState(patch) {
        const next = { ...loadPlayerState(), ...(patch || {}), updatedAt: Date.now() };
        storeSet(KEYS.PLAYER_STATE, next);
        return next;
    }

    function setStatus(msg, isErr = false) {
        runtime.statusMsg = String(msg || '');
        runtime.statusIsErr = Boolean(isErr);
        const root = document.getElementById(YOUTUBE_WINDOW_ID);
        const stEl = root?.querySelector('#pmyt-status-line');
        if (!stEl) return;
        const isDark = !obterTema().isLight;
        stEl.textContent = runtime.statusMsg;
        stEl.style.color = runtime.statusIsErr
            ? (isDark ? '#fca5a5' : '#b91c1c')
            : (isDark ? '#86efac' : '#15803d');
        stEl.style.display = runtime.statusMsg ? 'block' : 'none';
    }

    function gmRequest(method, url, headers = {}) {
        return new Promise((resolve, reject) => {
            if (typeof GM_xmlhttpRequest !== 'function') {
                reject(new Error(tUtils('GM_xmlhttpRequest indisponível.', 'GM_xmlhttpRequest unavailable.')));
                return;
            }
            GM_xmlhttpRequest({
                method,
                url,
                headers,
                timeout: 20000,
                onload: (res) => resolve(res),
                onerror: () => reject(new Error(tUtils('Erro de rede ao acessar o YouTube.', 'Network error contacting YouTube.'))),
                ontimeout: () => reject(new Error(tUtils('Tempo esgotado ao acessar o YouTube.', 'YouTube request timed out.')))
            });
        });
    }

    // -------------------------------------------------------------------------
    // Parsers do YouTube (URLs, ytInitialData de busca & playlists públicas)
    // -------------------------------------------------------------------------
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

    function extrairPlaylistId(urlOrId) {
        const raw = String(urlOrId || '').trim();
        if (!raw) return null;
        if (/^(PL|OLAK5uy_|RD|UU|LL|FL)[a-zA-Z0-9_-]{8,}$/.test(raw)) return raw;
        try {
            const u = new URL(raw, 'https://www.youtube.com');
            const list = u.searchParams.get('list');
            return list && /^[a-zA-Z0-9_-]{8,}$/.test(list) ? list : null;
        } catch (_) {
            return null;
        }
    }

    function lerTextoRuns(obj) {
        if (!obj) return '';
        if (typeof obj.simpleText === 'string') return obj.simpleText.trim();
        if (Array.isArray(obj.runs)) {
            return obj.runs.map(r => r?.text || '').join('').trim();
        }
        return '';
    }

    function extrairJsonBalanceado(html, startBraceIdx) {
        let depth = 0;
        let inStr = false;
        let escaped = false;
        for (let i = startBraceIdx; i < html.length; i++) {
            const ch = html[i];
            if (inStr) {
                if (escaped) {
                    escaped = false;
                } else if (ch === '\\') {
                    escaped = true;
                } else if (ch === '"') {
                    inStr = false;
                }
                continue;
            }
            if (ch === '"') {
                inStr = true;
            } else if (ch === '{') {
                depth++;
            } else if (ch === '}') {
                depth--;
                if (depth === 0) {
                    return html.slice(startBraceIdx, i + 1);
                }
            }
        }
        return null;
    }

    function extrairYtInitialData(html) {
        const src = String(html || '');
        const markers = [
            'var ytInitialData =',
            'window["ytInitialData"] =',
            "window['ytInitialData'] =",
            'ytInitialData ='
        ];
        for (const marker of markers) {
            const idx = src.indexOf(marker);
            if (idx < 0) continue;
            const braceIdx = src.indexOf('{', idx + marker.length);
            if (braceIdx < 0) continue;
            const jsonStr = extrairJsonBalanceado(src, braceIdx);
            if (!jsonStr) continue;
            try {
                return JSON.parse(jsonStr);
            } catch (_) {}
        }
        return null;
    }

    function coletarRenderers(node, outVideos = [], outPlaylists = [], seenVid = new Set(), seenPl = new Set()) {
        if (!node || typeof node !== 'object') return;
        if (Array.isArray(node)) {
            for (const item of node) coletarRenderers(item, outVideos, outPlaylists, seenVid, seenPl);
            return;
        }
        if (node.videoRenderer && node.videoRenderer.videoId) {
            const v = node.videoRenderer;
            const vid = String(v.videoId);
            if (!seenVid.has(vid)) {
                seenVid.add(vid);
                outVideos.push({
                    kind: 'video',
                    videoId: vid,
                    title: lerTextoRuns(v.title) || `YouTube (${vid})`,
                    channel: lerTextoRuns(v.ownerText) || lerTextoRuns(v.longBylineText) || lerTextoRuns(v.shortBylineText) || '',
                    durationText: lerTextoRuns(v.lengthText) || '',
                    url: `https://www.youtube.com/watch?v=${vid}`
                });
            }
        }
        if (node.playlistVideoRenderer && node.playlistVideoRenderer.videoId) {
            const pv = node.playlistVideoRenderer;
            const vid = String(pv.videoId);
            if (!seenVid.has(vid)) {
                seenVid.add(vid);
                outVideos.push({
                    kind: 'video',
                    videoId: vid,
                    title: lerTextoRuns(pv.title) || `YouTube (${vid})`,
                    channel: lerTextoRuns(pv.shortBylineText) || '',
                    durationText: lerTextoRuns(pv.lengthText) || '',
                    url: `https://www.youtube.com/watch?v=${vid}`
                });
            }
        }
        if (node.playlistRenderer && node.playlistRenderer.playlistId) {
            const p = node.playlistRenderer;
            const pid = String(p.playlistId);
            if (!seenPl.has(pid)) {
                seenPl.add(pid);
                outPlaylists.push({
                    kind: 'playlist',
                    playlistId: pid,
                    title: lerTextoRuns(p.title) || `Playlist ${pid}`,
                    channel: lerTextoRuns(p.shortBylineText) || lerTextoRuns(p.longBylineText) || '',
                    videoCount: lerTextoRuns(p.videoCountText) || String(p.videoCount || ''),
                    url: `https://www.youtube.com/playlist?list=${pid}`
                });
            }
        }
        for (const key of Object.keys(node)) {
            const val = node[key];
            if (val && typeof val === 'object') {
                coletarRenderers(val, outVideos, outPlaylists, seenVid, seenPl);
            }
        }
    }

    async function resolverOembedVideo(videoId) {
        try {
            const url = `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}&format=json`;
            const res = await gmRequest('GET', url);
            if (res.status >= 200 && res.status < 300 && res.responseText) {
                const data = JSON.parse(res.responseText);
                return {
                    kind: 'video',
                    videoId,
                    title: String(data.title || `YouTube (${videoId})`),
                    channel: String(data.author_name || ''),
                    durationText: '',
                    url: `https://www.youtube.com/watch?v=${videoId}`
                };
            }
        } catch (_) {}
        return {
            kind: 'video',
            videoId,
            title: `YouTube (${videoId})`,
            channel: '',
            durationText: '',
            url: `https://www.youtube.com/watch?v=${videoId}`
        };
    }

    async function buscarNoYouTube(query) {
        const q = String(query || '').trim();
        runtime.searchQuery = q;
        if (!q) {
            runtime.searchResults = [];
            renderPanelContent();
            return;
        }

        const directListId = extrairPlaylistId(q);
        const directVidId = extrairVideoId(q);
        if (directListId && !directVidId) {
            await importarPlaylistYouTube(q);
            return;
        }

        runtime.loadingSearch = true;
        renderPanelContent();
        try {
            if (directVidId) {
                const single = await resolverOembedVideo(directVidId);
                runtime.searchResults = [single];
                setStatus('', false);
                return;
            }

            const cfg = loadConfig();
            if (cfg.apiKey) {
                const apiUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=12&q=${encodeURIComponent(q)}&key=${encodeURIComponent(cfg.apiKey)}`;
                const res = await gmRequest('GET', apiUrl);
                if (res.status < 200 || res.status >= 300) {
                    throw new Error(`YouTube Data API HTTP ${res.status}`);
                }
                const json = JSON.parse(res.responseText || '{}');
                runtime.searchResults = (json.items || [])
                    .filter(it => it?.id?.videoId)
                    .map(it => ({
                        kind: 'video',
                        videoId: it.id.videoId,
                        title: it.snippet?.title || it.id.videoId,
                        channel: it.snippet?.channelTitle || '',
                        durationText: '',
                        url: `https://www.youtube.com/watch?v=${it.id.videoId}`
                    }));
                setStatus('', false);
                return;
            }

            const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}&hl=pt&gl=BR`;
            const res = await gmRequest('GET', searchUrl, {
                'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.8'
            });
            if (res.status < 200 || res.status >= 300) {
                throw new Error(`HTTP ${res.status}`);
            }
            const data = extrairYtInitialData(res.responseText);
            if (!data) {
                throw new Error(tUtils(
                    'Não foi possível ler os resultados do YouTube. Tente colar o link do vídeo ou configurar uma API Key em Config.',
                    'Could not parse YouTube search results. Paste a video URL or configure an API Key in Config.'
                ));
            }
            const videos = [];
            const playlists = [];
            coletarRenderers(data, videos, playlists);
            runtime.searchResults = [...playlists.slice(0, 4), ...videos.slice(0, 14)];
            setStatus(fmtUtils('{n} resultado(s) encontrado(s).', '{n} result(s) found.', { n: runtime.searchResults.length }), false);
        } catch (err) {
            setStatus(fmtUtils('Erro na busca: {msg}', 'Search error: {msg}', { msg: err.message }), true);
        } finally {
            runtime.loadingSearch = false;
            renderPanelContent();
        }
    }

    async function importarPlaylistYouTube(urlOrId) {
        const listId = extrairPlaylistId(urlOrId);
        if (!listId) {
            setStatus(tUtils('Link ou ID de playlist do YouTube inválido.', 'Invalid YouTube playlist URL or ID.'), true);
            return;
        }
        runtime.loadingImport = true;
        renderPanelContent();
        try {
            const url = `https://www.youtube.com/playlist?list=${encodeURIComponent(listId)}&hl=pt`;
            const res = await gmRequest('GET', url, { 'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.8' });
            if (res.status < 200 || res.status >= 300) {
                throw new Error(`HTTP ${res.status}`);
            }
            const data = extrairYtInitialData(res.responseText);
            if (!data) {
                throw new Error(tUtils('Não foi possível ler a playlist (verifique se ela é pública ou não-listada).', 'Could not read playlist (make sure it is public or unlisted).'));
            }
            const videos = [];
            coletarRenderers(data, videos, []);
            if (!videos.length) {
                throw new Error(tUtils('Nenhum vídeo encontrado nessa playlist (ela pode ser privada ou mix dinâmico).', 'No videos found in this playlist (it may be private or a dynamic mix).'));
            }

            const rawTitle = data?.metadata?.playlistMetadataRenderer?.title
                || data?.header?.playlistHeaderRenderer?.title?.simpleText
                || `Playlist ${listId}`;

            const playlists = loadPlaylists();
            const novoPl = {
                id: `ytpl_${listId}_${Date.now().toString(36)}`,
                name: String(rawTitle).trim(),
                sourceUrl: `https://www.youtube.com/playlist?list=${listId}`,
                createdAt: Date.now(),
                tracks: videos.map(({ videoId, title, channel, durationText, url: vUrl }) => ({
                    videoId, title, channel, durationText, url: vUrl
                }))
            };
            playlists.unshift(novoPl);
            savePlaylists(playlists);
            runtime.selectedPlaylistId = novoPl.id;
            runtime.targetPlaylistId = novoPl.id;
            runtime.showImportPlaylist = false;
            saveUiState({ tab: 'tracks' });
            setStatus(fmtUtils('Playlist "{name}" importada ({n} vídeos)!', 'Playlist "{name}" imported ({n} videos)!', {
                name: novoPl.name,
                n: novoPl.tracks.length
            }), false);
        } catch (err) {
            setStatus(fmtUtils('Erro ao importar playlist: {msg}', 'Import playlist failed: {msg}', { msg: err.message }), true);
        } finally {
            runtime.loadingImport = false;
            renderPanelContent();
        }
    }

    // -------------------------------------------------------------------------
    // Gerenciamento de Playlists locais
    // -------------------------------------------------------------------------
    function getSelectedPlaylist() {
        const list = loadPlaylists();
        if (runtime.selectedPlaylistId) {
            const f = list.find(p => p.id === runtime.selectedPlaylistId);
            if (f) return f;
        }
        const st = loadPlayerState();
        if (st.queuePlaylistId) {
            const q = list.find(p => p.id === st.queuePlaylistId);
            if (q) return q;
        }
        return list[0] || null;
    }

    function getTargetPlaylist() {
        const list = loadPlaylists();
        if (runtime.targetPlaylistId) {
            const f = list.find(p => p.id === runtime.targetPlaylistId);
            if (f) return f;
        }
        return getSelectedPlaylist();
    }

    function criarPlaylistLocal(nome) {
        const clean = String(nome || '').trim();
        if (!clean) {
            setStatus(tUtils('Digite um nome para a playlist.', 'Enter a playlist name.'), true);
            return null;
        }
        const list = loadPlaylists();
        const novo = {
            id: `local_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
            name: clean,
            createdAt: Date.now(),
            tracks: []
        };
        list.unshift(novo);
        savePlaylists(list);
        runtime.selectedPlaylistId = novo.id;
        runtime.targetPlaylistId = novo.id;
        runtime.showCreatePlaylist = false;
        setStatus(fmtUtils('Playlist "{name}" criada!', 'Playlist "{name}" created!', { name: novo.name }), false);
        renderPanelContent();
        return novo;
    }

    function excluirPlaylistLocal(playlistId) {
        const list = loadPlaylists().filter(p => p.id !== playlistId);
        savePlaylists(list);
        if (runtime.selectedPlaylistId === playlistId) {
            runtime.selectedPlaylistId = list[0]?.id || '';
        }
        if (runtime.targetPlaylistId === playlistId) {
            runtime.targetPlaylistId = list[0]?.id || '';
        }
        setStatus(tUtils('Playlist removida.', 'Playlist deleted.'), false);
        renderPanelContent();
    }

    function adicionarTrackEmPlaylist(playlistId, trackObj) {
        if (!trackObj?.videoId) return;
        const list = loadPlaylists();
        let target = list.find(p => p.id === playlistId);
        if (!target) {
            target = {
                id: `local_${Date.now().toString(36)}`,
                name: tUtils('Favoritas do YouTube', 'YouTube Favorites'),
                createdAt: Date.now(),
                tracks: []
            };
            list.unshift(target);
        }
        if (target.tracks.some(tr => tr.videoId === trackObj.videoId)) {
            setStatus(fmtUtils('Esse vídeo já está em "{pl}".', 'Video already in "{pl}".', { pl: target.name }), false);
            return;
        }
        target.tracks.push({
            videoId: trackObj.videoId,
            title: trackObj.title || `YouTube (${trackObj.videoId})`,
            channel: trackObj.channel || '',
            durationText: trackObj.durationText || '',
            url: trackObj.url || `https://www.youtube.com/watch?v=${trackObj.videoId}`
        });
        savePlaylists(list);
        runtime.targetPlaylistId = target.id;
        const st = loadPlayerState();
        if (st.queuePlaylistId === target.id) {
            savePlayerState({ queueTracks: [...target.tracks] });
        }
        setStatus(fmtUtils('Adicionado em "{pl}": {tr}', 'Added to "{pl}": {tr}', {
            pl: target.name,
            tr: trackObj.title || trackObj.videoId
        }), false);
        renderPanelContent();
    }

    function removerTrackDePlaylist(playlistId, videoId) {
        const list = loadPlaylists();
        const target = list.find(p => p.id === playlistId);
        if (!target) return;
        target.tracks = target.tracks.filter(tr => tr.videoId !== videoId);
        savePlaylists(list);
        const st = loadPlayerState();
        if (st.queuePlaylistId === target.id) {
            const nextIdx = Math.min(st.queueIndex, Math.max(0, target.tracks.length - 1));
            savePlayerState({ queueTracks: [...target.tracks], queueIndex: nextIdx });
        }
        setStatus(tUtils('Música removida da playlist.', 'Track removed from playlist.'), false);
        renderPanelContent();
    }

    // -------------------------------------------------------------------------
    // Motor de Reprodução Embutido na Própria Aba (com auto-retomada ao navegar)
    // -------------------------------------------------------------------------
    function enviarComandoIframe(funcName, args = []) {
        const iframeEl = document.getElementById('pmyt-embed-iframe');
        if (!iframeEl || !iframeEl.contentWindow) return;
        try {
            iframeEl.contentWindow.postMessage(JSON.stringify({
                event: 'command',
                func: funcName,
                args
            }), '*');
        } catch (_) {}
    }

    function iniciarHandshakeListening(iframeEl) {
        if (handshakeTimer) {
            clearInterval(handshakeTimer);
            handshakeTimer = null;
        }
        const sendListen = () => {
            if (!iframeEl || !iframeEl.contentWindow) return;
            try {
                iframeEl.contentWindow.postMessage(JSON.stringify({
                    event: 'listening',
                    id: 1,
                    channel: 'widget'
                }), '*');
            } catch (_) {}
        };
        sendListen();
        handshakeTimer = setInterval(sendListen, 700);
        if (typeof handshakeTimer.unref === 'function') handshakeTimer.unref();
    }

    function syncVideoStage(forceReload = false) {
        const root = document.getElementById(YOUTUBE_WINDOW_ID);
        const stage = root?.querySelector('#pmyt-video-stage');
        if (!stage) return;

        const ui = loadUiState();
        const st = loadPlayerState();
        const shouldHideBox = ui.minimized || ui.hideVideo || !st.currentVideoId;

        if (shouldHideBox) {
            stage.style.height = '0px';
            stage.style.padding = '0';
            stage.style.borderBottom = 'none';
            stage.style.overflow = 'hidden';
        } else {
            stage.style.height = 'auto';
            stage.style.padding = '0';
            stage.style.borderBottom = `1px solid ${obterTema().cardBorder || '#2e3548'}`;
            stage.style.overflow = 'hidden';
        }

        if (!st.currentVideoId) {
            if (activeVideoId || stage.children.length) {
                activeVideoId = '';
                if (handshakeTimer) {
                    clearInterval(handshakeTimer);
                    handshakeTimer = null;
                }
                stage.innerHTML = '';
            }
            return;
        }

        if (!forceReload && activeVideoId === st.currentVideoId && document.getElementById('pmyt-embed-iframe')) {
            return;
        }

        activeVideoId = st.currentVideoId;
        const startSec = Math.max(0, Math.floor(Number(st.currentTimeSec) || 0));
        const originParam = encodeURIComponent(window.location.origin);
        const autoplayParam = st.isPlaying ? 1 : 0;
        const srcUrl = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(st.currentVideoId)}?autoplay=${autoplayParam}&enablejsapi=1&rel=0&start=${startSec}&origin=${originParam}`;

        stage.innerHTML = `
            <div style="position:relative;width:100%;aspect-ratio:16/9;background:#000000;">
                <iframe
                    id="pmyt-embed-iframe"
                    src="${srcUrl}"
                    style="width:100%;height:100%;border:0;display:block;"
                    allow="autoplay; accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowfullscreen>
                </iframe>
            </div>
        `;
        const iframeEl = stage.querySelector('#pmyt-embed-iframe');
        if (iframeEl) {
            iframeEl.addEventListener('load', () => {
                enviarComandoIframe('setVolume', [st.volume]);
                iniciarHandshakeListening(iframeEl);
            });
        }
    }

    function tocarTrackDireto(trackObj) {
        if (!trackObj?.videoId) return;
        runtime.liveTimeSec = 0;
        saveUiState({ open: true, minimized: false });
        savePlayerState({
            queuePlaylistId: '',
            queuePlaylistName: '',
            queueTracks: [{
                videoId: trackObj.videoId,
                title: trackObj.title || `YouTube (${trackObj.videoId})`,
                channel: trackObj.channel || '',
                durationText: trackObj.durationText || '',
                url: trackObj.url || `https://www.youtube.com/watch?v=${trackObj.videoId}`
            }],
            queueIndex: 0,
            currentVideoId: trackObj.videoId,
            currentTitle: trackObj.title || `YouTube (${trackObj.videoId})`,
            currentChannel: trackObj.channel || '',
            currentTimeSec: 0,
            isPlaying: true,
            lastError: ''
        });
        mountPanel();
        syncVideoStage(true);
        renderNowPlayingOnly();
    }

    function tocarPlaylistIndice(playlist, index = 0) {
        if (!playlist || !Array.isArray(playlist.tracks) || !playlist.tracks.length) {
            setStatus(tUtils('Essa playlist ainda está vazia.', 'This playlist is empty.'), true);
            return;
        }
        const idx = Math.max(0, Math.min(playlist.tracks.length - 1, Number(index) || 0));
        const tr = playlist.tracks[idx];
        runtime.liveTimeSec = 0;
        saveUiState({ open: true, minimized: false });
        savePlayerState({
            queuePlaylistId: playlist.id,
            queuePlaylistName: playlist.name,
            queueTracks: [...playlist.tracks],
            queueIndex: idx,
            currentVideoId: tr.videoId,
            currentTitle: tr.title || `YouTube (${tr.videoId})`,
            currentChannel: tr.channel || '',
            currentTimeSec: 0,
            isPlaying: true,
            lastError: ''
        });
        mountPanel();
        syncVideoStage(true);
        renderNowPlayingOnly();
    }

    function avancarFila(dir = 1, fromEnded = false) {
        const st = loadPlayerState();
        if (!st.queueTracks.length) return;

        if (fromEnded && st.repeat === 'track' && st.currentVideoId) {
            runtime.liveTimeSec = 0;
            savePlayerState({ currentTimeSec: 0, isPlaying: true, lastError: '' });
            enviarComandoIframe('seekTo', [0, true]);
            enviarComandoIframe('playVideo', []);
            return;
        }

        let nextIdx = st.queueIndex;
        if (st.shuffle && st.queueTracks.length > 1) {
            do {
                nextIdx = Math.floor(Math.random() * st.queueTracks.length);
            } while (nextIdx === st.queueIndex);
        } else {
            nextIdx = st.queueIndex + (dir >= 0 ? 1 : -1);
            if (nextIdx >= st.queueTracks.length) {
                if (st.repeat === 'context' || !fromEnded) {
                    nextIdx = 0;
                } else {
                    savePlayerState({ isPlaying: false, currentTimeSec: 0 });
                    renderNowPlayingOnly();
                    return;
                }
            } else if (nextIdx < 0) {
                nextIdx = st.queueTracks.length - 1;
            }
        }

        const tr = st.queueTracks[nextIdx];
        if (!tr?.videoId) return;
        runtime.liveTimeSec = 0;
        savePlayerState({
            queueIndex: nextIdx,
            currentVideoId: tr.videoId,
            currentTitle: tr.title || `YouTube (${tr.videoId})`,
            currentChannel: tr.channel || '',
            currentTimeSec: 0,
            isPlaying: true,
            lastError: ''
        });
        syncVideoStage(true);
        renderNowPlayingOnly();
    }

    function alternarPlayPause() {
        const st = loadPlayerState();
        if (!st.currentVideoId) {
            const pl = getSelectedPlaylist();
            if (pl?.tracks?.length) {
                tocarPlaylistIndice(pl, 0);
            } else {
                setStatus(tUtils('Busque ou escolha uma música para tocar.', 'Search or pick a song to play.'), true);
            }
            return;
        }
        const nextPlaying = !st.isPlaying;
        savePlayerState({
            isPlaying: nextPlaying,
            currentTimeSec: Math.floor(runtime.liveTimeSec || st.currentTimeSec || 0)
        });
        enviarComandoIframe(nextPlaying ? 'playVideo' : 'pauseVideo', []);
        renderNowPlayingOnly();
    }

    function alternarShuffle() {
        const st = loadPlayerState();
        savePlayerState({ shuffle: !st.shuffle });
        renderNowPlayingOnly();
    }

    function alternarRepeat() {
        const st = loadPlayerState();
        const nextRepeat = st.repeat === 'off' ? 'context' : (st.repeat === 'context' ? 'track' : 'off');
        savePlayerState({ repeat: nextRepeat });
        renderNowPlayingOnly();
        const msg = nextRepeat === 'context'
            ? tUtils('🔁 Repetir: playlist atual.', '🔁 Repeat: current playlist.')
            : (nextRepeat === 'track'
                ? tUtils('🔁1 Repetir: mesma música sem parar.', '🔁1 Repeat: current track.')
                : tUtils('Repetição desligada.', 'Repeat turned off.'));
        setStatus(msg, false);
    }

    function alterarVolume(volVal) {
        const vol = Math.max(0, Math.min(100, Math.round(Number(volVal) || 0)));
        savePlayerState({ volume: vol });
        enviarComandoIframe('setVolume', [vol]);
    }

    function processarMensagemIframeYouTube(event) {
        if (!event || !event.origin || !/^https:\/\/www\.youtube(?:-nocookie)?\.com$/i.test(event.origin)) {
            return;
        }
        let data = null;
        try {
            data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
        } catch (_) {
            return;
        }
        if (!data || typeof data !== 'object') return;

        if (data.event === 'infoDelivery' && data.info && typeof data.info.currentTime === 'number') {
            runtime.liveTimeSec = Math.max(0, data.info.currentTime);
            const now = Date.now();
            if (now - lastSavedProgressAt > 1500) {
                lastSavedProgressAt = now;
                savePlayerState({ currentTimeSec: Math.floor(runtime.liveTimeSec) });
            }
        }

        let stateCode = null;
        if (data.event === 'onStateChange' && typeof data.info === 'number') {
            stateCode = data.info;
        } else if (data.event === 'infoDelivery' && data.info && typeof data.info.playerState === 'number') {
            stateCode = data.info.playerState;
        }

        if (stateCode === 0) {
            avancarFila(1, true);
            return;
        }
        if (stateCode === 1 || stateCode === 2) {
            const playing = stateCode === 1;
            const cur = loadPlayerState();
            if (cur.isPlaying !== playing) {
                savePlayerState({
                    isPlaying: playing,
                    currentTimeSec: Math.floor(runtime.liveTimeSec || cur.currentTimeSec || 0)
                });
                renderNowPlayingOnly();
            }
        }

        if (data.event === 'onError') {
            const code = Number(data.info) || 0;
            const errTxt = (code === 101 || code === 150 || code === 153)
                ? tUtils('Este vídeo bloqueou reprodução incorporada pelo dono (use "↗ YT").', 'Video owner disabled embedded playback (use "↗ YT").')
                : fmtUtils('Erro no player YouTube ({code}).', 'YouTube player error ({code}).', { code });
            savePlayerState({ lastError: errTxt });
            renderNowPlayingOnly();
            setStatus(errTxt, true);
            const cfg = loadConfig();
            const st = loadPlayerState();
            if (cfg.autoSkipError && st.queueTracks.length > 1) {
                setTimeout(() => avancarFila(1, false), 1800);
            }
        }
    }

    // -------------------------------------------------------------------------
    // Interceptação de Links no Jogo + Modal
    // -------------------------------------------------------------------------
    function injetarEstilosLegacyLinks() {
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
                background: ${YT_RED};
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
            .${PREFIX}-trigger:hover { background: #cc0029; transform: scale(1.06); }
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
                width: 340px;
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
            #${PREFIX}-modal-close:hover { color: #ffffff; }
            #${PREFIX}-modal-title { margin: 0 0 6px 0; font-size: 14px; font-weight: 700; color: #ffffff; }
            #${PREFIX}-modal-desc { margin: 0 0 14px 0; font-size: 12px; color: #cbd5e1; line-height: 1.4; }
            #${PREFIX}-modal-actions { display: flex; gap: 6px; justify-content: center; flex-wrap: wrap; }
            .${PREFIX}-btn {
                flex: 1;
                min-width: 90px;
                padding: 8px 9px;
                border: none;
                border-radius: 6px;
                font-size: 11.5px;
                font-weight: 700;
                cursor: pointer;
            }
            .${PREFIX}-btn-tab { background: #2b3142; color: #ffffff; border: 1px solid #475569; }
            .${PREFIX}-btn-mini { background: ${YT_RED}; color: #ffffff; }
            .${PREFIX}-btn-save { background: #1e293b; color: #e2e8f0; border: 1px solid #475569; }
            #${PREFIX}-modal-cancel {
                margin-top: 10px;
                background: transparent;
                border: none;
                color: #94a3b8;
                font-size: 11px;
                cursor: pointer;
                text-decoration: underline;
            }
        `;
        (document.head || document.documentElement).appendChild(style);
    }

    function fecharModal() {
        const modal = document.getElementById(`${PREFIX}-modal-backdrop`);
        if (modal) modal.remove();
    }

    function abrirEmNovaAba(urlOriginal) {
        window.open(urlOriginal, '_blank', 'noopener,noreferrer');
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
                    <button type="button" class="${PREFIX}-btn ${PREFIX}-btn-save" id="${PREFIX}-opt-save">${tUtils('+ Playlist', '+ Playlist')}</button>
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
        backdrop.querySelector(`#${PREFIX}-opt-mini`).addEventListener('click', async () => {
            fecharModal();
            tocarTrackDireto({
                videoId,
                title: `YouTube (${videoId})`,
                url: urlOriginal
            });
            const meta = await resolverOembedVideo(videoId);
            const cur = loadPlayerState();
            if (cur.currentVideoId === videoId) {
                savePlayerState({
                    currentTitle: meta.title,
                    currentChannel: meta.channel,
                    queueTracks: cur.queueTracks.map(tr => (tr.videoId === videoId ? { ...tr, title: meta.title, channel: meta.channel } : tr))
                });
                renderNowPlayingOnly();
            }
        });
        backdrop.querySelector(`#${PREFIX}-opt-save`).addEventListener('click', async () => {
            fecharModal();
            const tr = await resolverOembedVideo(videoId);
            const target = getTargetPlaylist();
            adicionarTrackEmPlaylist(target?.id || '', tr);
        });
        backdrop.querySelector(`#${PREFIX}-modal-cancel`).addEventListener('click', fecharModal);

        document.body.appendChild(backdrop);
    }

    function tornarArrastavel(elemento, alca) {
        let arrastando = false;
        let offsetX = 0;
        let offsetY = 0;

        alca.addEventListener('mousedown', (e) => {
            if (e.target.tagName === 'BUTTON' || e.target.closest?.('button')) return;
            arrastando = true;
            const rect = elemento.getBoundingClientRect();
            offsetX = e.clientX - rect.left;
            offsetY = e.clientY - rect.top;
            elemento.style.bottom = 'auto';
            elemento.style.right = 'auto';
            elemento.style.left = `${rect.left}px`;
            elemento.style.top = `${rect.top}px`;
            e.preventDefault();
        });

        document.addEventListener('mousemove', (e) => {
            if (!arrastando) return;
            const maxLeft = window.innerWidth - (elemento.offsetWidth || 380);
            const maxTop = window.innerHeight - 40;
            const novoLeft = Math.max(0, Math.min(e.clientX - offsetX, maxLeft));
            const novoTop = Math.max(0, Math.min(e.clientY - offsetY, maxTop));
            elemento.style.left = `${novoLeft}px`;
            elemento.style.top = `${novoTop}px`;
        });

        document.addEventListener('mouseup', () => {
            if (!arrastando) return;
            arrastando = false;
            if (elemento.id === YOUTUBE_WINDOW_ID) {
                const r = elemento.getBoundingClientRect();
                saveUiState({ posLeft: Math.round(r.left), posTop: Math.round(r.top) });
            }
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

            if (link.hasAttribute('target')) {
                link.removeAttribute('target');
            }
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

    // -------------------------------------------------------------------------
    // Painel Completo Embutido do YouTube Player (no padrão Popmundo Utils)
    // -------------------------------------------------------------------------
    function injectOrUpdatePanelStyles() {
        const tema = obterTema();
        const isDark = !tema.isLight;
        const bgRoot = tema.bg || '#181b22';
        const hdrBg = tema.headerBg || tema.surface || '#232732';
        const surface = tema.surface || '#131722';
        const cardBg = tema.card || '#1e2330';
        const cardBorder = tema.cardBorder || '#2f364a';
        const border = tema.border || '#3c4459';
        const text = tema.text || '#f8fafc';
        const muted = tema.muted || '#94a3b8';
        const hdrText = tema.headerText || text;

        let st = document.getElementById(STYLE_PANEL_ID);
        if (!st) {
            st = document.createElement('style');
            st.id = STYLE_PANEL_ID;
            (document.head || document.documentElement).appendChild(st);
        }

        st.textContent = `
            #${YOUTUBE_WINDOW_ID} {
                position: fixed;
                bottom: 16px;
                right: 16px;
                z-index: 2147483646;
                width: 390px;
                max-width: calc(100vw - 24px);
                max-height: 88vh;
                background: ${bgRoot};
                color: ${text};
                border: 1px solid ${border};
                border-radius: 12px;
                box-shadow: 0 14px 36px rgba(0, 0, 0, 0.58);
                display: flex;
                flex-direction: column;
                overflow: hidden;
                font-family: "Segoe UI", system-ui, -apple-system, Arial, sans-serif;
                font-size: 12px;
                box-sizing: border-box;
                color-scheme: ${isDark ? 'dark' : 'light'};
            }
            #${YOUTUBE_WINDOW_ID} * { box-sizing: border-box; }
            .pmyt-hdr {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                padding: 8px 12px;
                background: ${hdrBg};
                color: ${hdrText};
                border-bottom: 1px solid ${cardBorder};
                cursor: move;
                user-select: none;
                flex-shrink: 0;
            }
            .pmyt-title-wrap { display: flex; align-items: center; gap: 8px; min-width: 0; }
            .pmyt-hdr-btns { display: flex; gap: 6px; flex-shrink: 0; }
            .pmyt-icon-btn {
                width: 24px;
                height: 24px;
                border-radius: 6px;
                border: 1px solid ${border};
                background: ${cardBg};
                color: ${text};
                font-size: 12.5px;
                font-weight: 700;
                line-height: 1;
                cursor: pointer;
                display: inline-flex;
                align-items: center;
                justify-content: center;
            }
            #${YOUTUBE_WINDOW_ID} #pmyt-btn-close {
                background: ${isDark ? '#3a1f24' : '#fee2e2'};
                color: ${isDark ? '#fecdd3' : '#991b1b'};
                border-color: ${isDark ? '#7c3541' : '#fca5a5'};
            }
            #pmyt-video-stage {
                width: 100%;
                flex-shrink: 0;
                background: #000000;
            }
            .pmyt-body {
                padding: 9px 11px;
                display: flex;
                flex-direction: column;
                gap: 7px;
                overflow-y: auto;
                flex: 1;
                min-height: 0;
            }
            .pmyt-card {
                background: ${cardBg};
                border: 1px solid ${cardBorder};
                border-radius: 8px;
                padding: 8px 9px;
                display: flex;
                flex-direction: column;
                gap: 6px;
            }
            .pmyt-btn-primary {
                padding: 6px 10px;
                border-radius: 7px;
                border: none;
                background: ${YT_RED};
                color: #ffffff;
                font-size: 11.5px;
                font-weight: 800;
                cursor: pointer;
            }
            .pmyt-btn-sec {
                padding: 5px 8px;
                border-radius: 6px;
                border: 1px solid ${border};
                background: ${surface};
                color: ${text};
                font-size: 11px;
                font-weight: 700;
                cursor: pointer;
            }
            .pmyt-input {
                width: 100%;
                padding: 6px 8px;
                border-radius: 6px;
                border: 1px solid ${border};
                background: ${surface};
                color: ${text};
                font-size: 11.5px;
                color-scheme: ${isDark ? 'dark' : 'light'};
            }
            .pmyt-input::placeholder { color: ${muted}; opacity: 1; }
            #${YOUTUBE_WINDOW_ID} select,
            #${YOUTUBE_WINDOW_ID} select.pmyt-input {
                background-color: ${surface} !important;
                color: ${text} !important;
                color-scheme: ${isDark ? 'dark' : 'light'};
            }
            #${YOUTUBE_WINDOW_ID} select option {
                background-color: ${bgRoot} !important;
                color: ${text} !important;
            }
            .pmyt-tabs { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; }
            .pmyt-tab {
                padding: 5px 4px;
                border-radius: 6px;
                border: 1px solid ${cardBorder};
                background: ${surface};
                color: ${muted};
                font-size: 10.5px;
                font-weight: 700;
                cursor: pointer;
                text-align: center;
            }
            .pmyt-tab.active {
                background: rgba(255, 0, 51, 0.16);
                border-color: ${YT_RED};
                color: ${isDark ? '#fda4af' : '#be123c'};
            }
            .pmyt-list {
                display: flex;
                flex-direction: column;
                gap: 5px;
                max-height: 190px;
                overflow-y: auto;
                padding-right: 2px;
            }
            .pmyt-row {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                padding: 5px 7px;
                border-radius: 7px;
                background: ${surface};
                border: 1px solid ${cardBorder};
            }
            .pmyt-row-info { display: flex; align-items: center; gap: 8px; min-width: 0; flex: 1; }
            .pmyt-thumb {
                width: 40px;
                height: 28px;
                border-radius: 4px;
                background: ${cardBg};
                overflow: hidden;
                flex-shrink: 0;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                font-size: 12px;
            }
            .pmyt-thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
            .pmyt-row-txt { min-width: 0; flex: 1; }
            .pmyt-row-name { font-size: 11.5px; font-weight: 700; color: ${text}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
            .pmyt-row-sub { font-size: 10px; color: ${muted}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
            .pmyt-footer {
                padding: 5px 12px;
                border-top: 1px solid ${cardBorder};
                text-align: center;
                font-size: 10px;
                font-weight: 600;
                color: ${muted};
                background: ${isDark ? bgRoot : surface};
                flex-shrink: 0;
            }
        `;
    }

    function ytLogoSvg(size = 15) {
        return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true" style="display:block;flex-shrink:0;"><rect x="2" y="4.5" width="20" height="15" rx="4.2" fill="${YT_RED}"/><polygon points="10,8.5 16.5,12 10,15.5" fill="#ffffff"/></svg>`;
    }

    function thumbHtml(videoId, alt = '') {
        if (!videoId) return '<span class="pmyt-thumb">▶</span>';
        return `<span class="pmyt-thumb"><img src="https://i.ytimg.com/vi/${escapeHtml(videoId)}/mqdefault.jpg" alt="${escapeHtml(alt)}" onerror="this.style.display='none';this.parentNode.textContent='▶';"></span>`;
    }

    function renderNowPlayingHtml() {
        const tema = obterTema();
        const isDark = !tema.isLight;
        const st = loadPlayerState();
        const repeatLabelHtml = st.repeat === 'track'
            ? '🔁<strong style="font-size:10px;margin-left:1px;">1</strong>'
            : '🔁';
        const repeatStyle = st.repeat === 'track'
            ? `background:${YT_RED};border-color:${YT_RED};color:#ffffff;font-weight:800;`
            : (st.repeat === 'context'
                ? `border-color:${YT_RED};color:${isDark ? '#fda4af' : '#be123c'};background:rgba(255,0,51,0.16);`
                : '');
        const repeatTitle = st.repeat === 'track'
            ? tUtils('Repetindo vídeo atual (clique para desligar)', 'Repeating current video (click to turn off)')
            : (st.repeat === 'context'
                ? tUtils('Repetindo playlist (clique para repetir o mesmo vídeo)', 'Repeating playlist (click to repeat current video)')
                : tUtils('Repetição desligada (clique para repetir playlist)', 'Repeat off (click to repeat playlist)'));

        return `
            <div class="pmyt-card" style="border-left:3px solid ${YT_RED};">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                    <div style="min-width:0;flex:1;">
                        <div class="pmyt-row-name">${escapeHtml(st.currentTitle || tUtils('Nenhum vídeo selecionado', 'No video selected'))}</div>
                        <div class="pmyt-row-sub">${escapeHtml(st.currentChannel || (st.queuePlaylistName ? `📀 ${st.queuePlaylistName}` : tUtils('Busque um vídeo ou escolha uma playlist abaixo.', 'Search a video or pick a playlist below.')))}</div>
                    </div>
                    ${st.currentVideoId ? `<a href="https://www.youtube.com/watch?v=${escapeHtml(st.currentVideoId)}" target="_blank" rel="noopener noreferrer" class="pmyt-btn-sec" title="${escapeHtml(tUtils('Abrir este vídeo no YouTube', 'Open this video on YouTube'))}" style="text-decoration:none;font-size:10px;padding:4px 7px;white-space:nowrap;">↗ YT</a>` : ''}
                </div>
                <div style="display:flex;align-items:center;justify-content:space-between;gap:4px;">
                    <div style="display:flex;align-items:center;gap:4px;">
                        <button type="button" class="pmyt-btn-sec" id="pmyt-btn-prev" title="${escapeHtml(tUtils('Anterior', 'Previous'))}" style="padding:5px 7px;">⏮</button>
                        <button type="button" class="pmyt-btn-primary" id="pmyt-btn-play" style="padding:5px 10px;">${st.isPlaying ? '⏸' : '▶'}</button>
                        <button type="button" class="pmyt-btn-sec" id="pmyt-btn-next" title="${escapeHtml(tUtils('Próxima', 'Next'))}" style="padding:5px 7px;">⏭</button>
                        <button type="button" class="pmyt-btn-sec" id="pmyt-btn-shuffle" title="${escapeHtml(tUtils('Aleatório', 'Shuffle'))}" style="padding:5px 7px;${st.shuffle ? `border-color:${YT_RED};color:${isDark ? '#fda4af' : '#be123c'};` : ''}">🔀</button>
                        <button type="button" class="pmyt-btn-sec" id="pmyt-btn-repeat" title="${escapeHtml(repeatTitle)}" style="padding:5px 7px;${repeatStyle}">${repeatLabelHtml}</button>
                        ${st.currentVideoId ? `<button type="button" class="pmyt-btn-sec" id="pmyt-btn-add-current" title="${escapeHtml(tUtils('Salvar vídeo atual na playlist alvo', 'Save current video to target playlist'))}" style="padding:5px 7px;">➕</button>` : ''}
                    </div>
                    <div style="display:flex;align-items:center;gap:4px;min-width:78px;">
                        <span style="font-size:11px;">🔊</span>
                        <input type="range" id="pmyt-vol-range" min="0" max="100" value="${st.volume}" style="width:54px;accent-color:${YT_RED};cursor:pointer;">
                    </div>
                </div>
                ${st.lastError ? `<div style="font-size:10px;color:${isDark ? '#fca5a5' : '#b91c1c'};">⚠️ ${escapeHtml(st.lastError)}</div>` : ''}
            </div>
        `;
    }

    function renderNowPlayingOnly() {
        const root = document.getElementById(YOUTUBE_WINDOW_ID);
        const area = root?.querySelector('#pmyt-now-playing-area');
        if (!area) return;
        area.innerHTML = renderNowPlayingHtml();
        bindNowPlayingEvents(area);
    }

    function bindNowPlayingEvents(area) {
        area.querySelector('#pmyt-btn-play')?.addEventListener('click', alternarPlayPause);
        area.querySelector('#pmyt-btn-prev')?.addEventListener('click', () => avancarFila(-1, false));
        area.querySelector('#pmyt-btn-next')?.addEventListener('click', () => avancarFila(1, false));
        area.querySelector('#pmyt-btn-shuffle')?.addEventListener('click', alternarShuffle);
        area.querySelector('#pmyt-btn-repeat')?.addEventListener('click', alternarRepeat);
        area.querySelector('#pmyt-btn-add-current')?.addEventListener('click', () => {
            const st = loadPlayerState();
            if (!st.currentVideoId) return;
            const target = getTargetPlaylist();
            adicionarTrackEmPlaylist(target?.id || '', {
                videoId: st.currentVideoId,
                title: st.currentTitle || `YouTube (${st.currentVideoId})`,
                channel: st.currentChannel || '',
                url: `https://www.youtube.com/watch?v=${st.currentVideoId}`
            });
        });
        area.querySelector('#pmyt-vol-range')?.addEventListener('change', (e) => alterarVolume(e.target.value));
    }

    function renderPlaylistsTabHtml() {
        const tema = obterTema();
        const isDark = !tema.isLight;
        const playlists = loadPlaylists();
        const rows = playlists.length
            ? playlists.map(pl => `
                <div class="pmyt-row">
                    <div class="pmyt-row-info" data-yt-open-pl="${escapeHtml(pl.id)}" style="cursor:pointer;" title="${escapeHtml(tUtils('Abrir vídeos da playlist', 'View playlist tracks'))}">
                        ${thumbHtml(pl.tracks?.[0]?.videoId, pl.name)}
                        <div class="pmyt-row-txt">
                            <div class="pmyt-row-name">${escapeHtml(pl.name)}</div>
                            <div class="pmyt-row-sub">${fmtUtils('{n} vídeos', '{n} videos', { n: (pl.tracks || []).length })}</div>
                        </div>
                    </div>
                    <div style="display:flex;gap:4px;flex-shrink:0;">
                        <button type="button" class="pmyt-btn-primary" data-yt-play-pl="${escapeHtml(pl.id)}" style="padding:5px 8px;">▶</button>
                        <button type="button" class="pmyt-btn-sec" data-yt-del-pl="${escapeHtml(pl.id)}" title="${escapeHtml(tUtils('Excluir playlist', 'Delete playlist'))}" style="padding:5px 7px;border-color:#7f1d1d;color:${isDark ? '#fecaca' : '#b91c1c'};">🗑️</button>
                    </div>
                </div>
            `).join('')
            : `<div style="text-align:center;color:${tema.muted || '#94a3b8'};padding:12px;line-height:1.4;">${escapeHtml(tUtils('Nenhuma playlist salva ainda. Crie uma ou importe pelo link do YouTube.', 'No saved playlists yet. Create one or import from a YouTube link.'))}</div>`;

        const createHtml = runtime.showCreatePlaylist ? `
            <div style="background:${tema.surface || '#131722'};border:1px solid ${tema.cardBorder || '#2e3548'};border-radius:7px;padding:8px;display:flex;flex-direction:column;gap:6px;">
                <input type="text" id="pmyt-new-pl-name" class="pmyt-input" placeholder="${escapeHtml(tUtils('Nome da nova playlist', 'New playlist name'))}" maxlength="80">
                <div style="display:flex;gap:6px;">
                    <button type="button" class="pmyt-btn-primary" id="pmyt-btn-create-pl" style="flex:1;">✓ ${escapeHtml(tUtils('Criar', 'Create'))}</button>
                    <button type="button" class="pmyt-btn-sec" id="pmyt-btn-cancel-create">${escapeHtml(tUtils('Cancelar', 'Cancel'))}</button>
                </div>
            </div>
        ` : '';

        const importHtml = runtime.showImportPlaylist ? `
            <div style="background:${tema.surface || '#131722'};border:1px solid ${tema.cardBorder || '#2e3548'};border-radius:7px;padding:8px;display:flex;flex-direction:column;gap:6px;">
                <input type="text" id="pmyt-import-pl-url" class="pmyt-input" placeholder="${escapeHtml(tUtils('Cole a URL da playlist pública do YouTube (?list=...)', 'Paste public YouTube playlist URL (?list=...)'))}">
                <div style="display:flex;gap:6px;">
                    <button type="button" class="pmyt-btn-primary" id="pmyt-btn-do-import" style="flex:1;" ${runtime.loadingImport ? 'disabled' : ''}>${runtime.loadingImport ? '⏳...' : `📥 ${escapeHtml(tUtils('Importar', 'Import'))}`}</button>
                    <button type="button" class="pmyt-btn-sec" id="pmyt-btn-cancel-import">${escapeHtml(tUtils('Cancelar', 'Cancel'))}</button>
                </div>
            </div>
        ` : '';

        return `
            <div class="pmyt-card">
                <div style="display:flex;gap:5px;">
                    <button type="button" class="pmyt-btn-sec" id="pmyt-btn-toggle-create" style="flex:1;">➕ ${escapeHtml(tUtils('Nova Playlist', 'New Playlist'))}</button>
                    <button type="button" class="pmyt-btn-sec" id="pmyt-btn-toggle-import" style="flex:1;">📥 ${escapeHtml(tUtils('Importar Link', 'Import URL'))}</button>
                </div>
                ${createHtml}
                ${importHtml}
                <div class="pmyt-list">${rows}</div>
            </div>
        `;
    }

    function renderTracksTabHtml() {
        const tema = obterTema();
        const isDark = !tema.isLight;
        const pl = getSelectedPlaylist();
        if (!pl) {
            return `<div class="pmyt-card" style="text-align:center;color:${tema.muted || '#94a3b8'};padding:14px;">${escapeHtml(tUtils('Crie ou selecione uma playlist na aba Playlists para ver os vídeos dela.', 'Create or pick a playlist in Playlists tab to view its tracks.'))}</div>`;
        }
        const rows = (pl.tracks || []).length
            ? pl.tracks.map((tr, idx) => `
                <div class="pmyt-row">
                    <div class="pmyt-row-info">
                        ${thumbHtml(tr.videoId, tr.title)}
                        <div class="pmyt-row-txt">
                            <div class="pmyt-row-name">${idx + 1}. ${escapeHtml(tr.title)}</div>
                            <div class="pmyt-row-sub">${escapeHtml(tr.channel || '')}${tr.durationText ? ` · ${escapeHtml(tr.durationText)}` : ''}</div>
                        </div>
                    </div>
                    <div style="display:flex;gap:4px;flex-shrink:0;">
                        <button type="button" class="pmyt-btn-primary" data-yt-play-idx="${idx}" style="padding:5px 8px;">▶</button>
                        <button type="button" class="pmyt-btn-sec" data-yt-del-vid="${escapeHtml(tr.videoId)}" title="${escapeHtml(tUtils('Remover da playlist', 'Remove from playlist'))}" style="padding:5px 7px;border-color:#7f1d1d;color:${isDark ? '#fecaca' : '#b91c1c'};">✕</button>
                    </div>
                </div>
            `).join('')
            : `<div style="text-align:center;color:${tema.muted || '#94a3b8'};padding:12px;">${escapeHtml(tUtils('Playlist vazia. Use a aba Buscar ou clique em + Playlist nos links do jogo.', 'Playlist is empty. Use Search tab or + Playlist on game links.'))}</div>`;

        return `
            <div class="pmyt-card">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                    <strong style="font-size:11.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">📀 ${escapeHtml(pl.name)}</strong>
                    <div style="display:flex;gap:4px;flex-shrink:0;">
                        <button type="button" class="pmyt-btn-sec" id="pmyt-btn-goto-search" title="${escapeHtml(tUtils('Buscar vídeos para adicionar aqui', 'Search videos to add here'))}" style="padding:4px 7px;">➕</button>
                        <button type="button" class="pmyt-btn-primary" data-yt-play-pl="${escapeHtml(pl.id)}" style="padding:4px 8px;">▶ ${escapeHtml(tUtils('Tocar tudo', 'Play all'))}</button>
                    </div>
                </div>
                <div class="pmyt-list">${rows}</div>
            </div>
        `;
    }

    function renderSearchTabHtml() {
        const tema = obterTema();
        const playlists = loadPlaylists();
        const target = getTargetPlaylist();
        const targetOpts = playlists.length
            ? playlists.map(pl => `<option value="${escapeHtml(pl.id)}" ${target && pl.id === target.id ? 'selected' : ''}>${escapeHtml(pl.name)}</option>`).join('')
            : `<option value="">${escapeHtml(tUtils('Criar "Favoritas do YouTube" automático', 'Auto-create "YouTube Favorites"'))}</option>`;

        const rows = runtime.loadingSearch
            ? `<div style="text-align:center;color:${tema.muted || '#94a3b8'};padding:14px;">⏳ ${escapeHtml(tUtils('Buscando no YouTube...', 'Searching YouTube...'))}</div>`
            : (runtime.searchResults.length
                ? runtime.searchResults.map((res, idx) => {
                    if (res.kind === 'playlist') {
                        return `
                            <div class="pmyt-row">
                                <div class="pmyt-row-info">
                                    <span class="pmyt-thumb">📂</span>
                                    <div class="pmyt-row-txt">
                                        <div class="pmyt-row-name">${escapeHtml(res.title)}</div>
                                        <div class="pmyt-row-sub">${escapeHtml(tUtils('Playlist do YouTube', 'YouTube Playlist'))} · ${escapeHtml(res.videoCount || res.channel || '')}</div>
                                    </div>
                                </div>
                                <button type="button" class="pmyt-btn-sec" data-yt-import-id="${escapeHtml(res.playlistId)}" style="padding:5px 8px;white-space:nowrap;">📥 ${escapeHtml(tUtils('Importar', 'Import'))}</button>
                            </div>
                        `;
                    }
                    return `
                        <div class="pmyt-row">
                            <div class="pmyt-row-info">
                                ${thumbHtml(res.videoId, res.title)}
                                <div class="pmyt-row-txt">
                                    <div class="pmyt-row-name">${escapeHtml(res.title)}</div>
                                    <div class="pmyt-row-sub">${escapeHtml(res.channel || '')}${res.durationText ? ` · ${escapeHtml(res.durationText)}` : ''}</div>
                                </div>
                            </div>
                            <div style="display:flex;gap:4px;flex-shrink:0;">
                                <button type="button" class="pmyt-btn-sec" data-yt-add-idx="${idx}" title="${escapeHtml(tUtils('Adicionar à playlist selecionada', 'Add to selected playlist'))}" style="padding:5px 7px;">➕</button>
                                <button type="button" class="pmyt-btn-primary" data-yt-play-res="${idx}" style="padding:5px 8px;">▶</button>
                            </div>
                        </div>
                    `;
                }).join('')
                : `<div style="text-align:center;color:${tema.muted || '#94a3b8'};padding:12px;">${escapeHtml(tUtils('Digite o nome da música/artista ou cole um link do YouTube.', 'Type a song/artist name or paste a YouTube link.'))}</div>`);

        return `
            <div class="pmyt-card">
                <div style="display:flex;gap:5px;">
                    <input type="search" id="pmyt-search-input" class="pmyt-input" placeholder="🔍 ${escapeHtml(tUtils('Buscar música, clipe ou link...', 'Search song, video or URL...'))}" value="${escapeHtml(runtime.searchQuery)}">
                    <button type="button" class="pmyt-btn-primary" id="pmyt-btn-search">${escapeHtml(tUtils('Ir', 'Go'))}</button>
                </div>
                <div style="display:flex;align-items:center;gap:6px;font-size:10.5px;color:${tema.muted || '#94a3b8'};">
                    <span style="white-space:nowrap;">➕ ${escapeHtml(tUtils('Salvar em:', 'Save to:'))}</span>
                    <select id="pmyt-target-pl" class="pmyt-input" style="padding:4px 6px;font-size:10.5px;">${targetOpts}</select>
                </div>
                <div class="pmyt-list">${rows}</div>
            </div>
        `;
    }

    function renderConfigTabHtml() {
        const cfg = loadConfig();
        const tema = obterTema();
        return `
            <div class="pmyt-card">
                <label style="display:flex;align-items:flex-start;gap:7px;font-size:11px;color:${tema.text || '#f8fafc'};cursor:pointer;line-height:1.35;">
                    <input type="checkbox" id="pmyt-cfg-autoresume" ${cfg.autoResume ? 'checked' : ''} style="margin-top:2px;">
                    <span><strong>${escapeHtml(tUtils('Retomar automaticamente ao mudar de página', 'Auto-resume across page navigation'))}</strong><br><span style="font-size:10px;color:${tema.muted || '#94a3b8'};">${escapeHtml(tUtils('Continua o vídeo do mesmo segundo ao abrir outra página no Popmundo.', 'Continues playback from the last timestamp when navigating Popmundo pages.'))}</span></span>
                </label>
                <label style="display:flex;align-items:center;gap:7px;font-size:11px;color:${tema.text || '#f8fafc'};cursor:pointer;">
                    <input type="checkbox" id="pmyt-cfg-autoskip" ${cfg.autoSkipError ? 'checked' : ''}>
                    <span>${escapeHtml(tUtils('Pular automaticamente se vídeo bloquear incorporação', 'Auto-skip videos with embed disabled'))}</span>
                </label>
                <label style="display:flex;flex-direction:column;gap:3px;">
                    <span style="font-size:10.5px;font-weight:700;color:${tema.muted || '#94a3b8'};">${escapeHtml(tUtils('YouTube Data API v3 Key (opcional — busca padrão não precisa)', 'YouTube Data API v3 Key (optional — default search needs none)'))}</span>
                    <input type="text" id="pmyt-cfg-apikey" class="pmyt-input" placeholder="AIza..." value="${escapeHtml(cfg.apiKey)}">
                </label>
                <button type="button" class="pmyt-btn-sec" id="pmyt-btn-save-cfg">${escapeHtml(tUtils('💾 Salvar Configurações', '💾 Save Settings'))}</button>
            </div>
        `;
    }

    function renderPanelContent() {
        const root = document.getElementById(YOUTUBE_WINDOW_ID);
        if (!root) return;
        const ui = loadUiState();
        const tema = obterTema();
        const isDark = !tema.isLight;
        const bodyEl = root.querySelector('.pmyt-body');
        if (!bodyEl) return;
        bodyEl.style.display = ui.minimized ? 'none' : 'flex';

        const footerEl = root.querySelector('.pmyt-footer');
        if (footerEl) footerEl.textContent = tUtils('Criado por Arcilio', 'Created by Arcilio');

        const toggleVidBtn = root.querySelector('#pmyt-btn-toggle-video');
        if (toggleVidBtn) {
            toggleVidBtn.title = ui.hideVideo
                ? tUtils('Mostrar tela do vídeo', 'Show video screen')
                : tUtils('Ocultar tela do vídeo (só áudio/controles)', 'Hide video screen (audio/controls only)');
            toggleVidBtn.style.opacity = ui.hideVideo ? '0.6' : '1';
        }

        let tabHtml = '';
        if (ui.tab === 'playlists') tabHtml = renderPlaylistsTabHtml();
        else if (ui.tab === 'tracks') tabHtml = renderTracksTabHtml();
        else if (ui.tab === 'search') tabHtml = renderSearchTabHtml();
        else tabHtml = renderConfigTabHtml();

        bodyEl.innerHTML = `
            <div id="pmyt-now-playing-area">${renderNowPlayingHtml()}</div>
            <div class="pmyt-tabs">
                <button type="button" class="pmyt-tab ${ui.tab === 'playlists' ? 'active' : ''}" data-pmyt-tab="playlists">🎵 ${escapeHtml(tUtils('Playlists', 'Playlists'))}</button>
                <button type="button" class="pmyt-tab ${ui.tab === 'tracks' ? 'active' : ''}" data-pmyt-tab="tracks">📀 ${escapeHtml(tUtils('Faixas', 'Tracks'))}</button>
                <button type="button" class="pmyt-tab ${ui.tab === 'search' ? 'active' : ''}" data-pmyt-tab="search">🔍 ${escapeHtml(tUtils('Buscar', 'Search'))}</button>
                <button type="button" class="pmyt-tab ${ui.tab === 'config' ? 'active' : ''}" data-pmyt-tab="config">⚙️ ${escapeHtml(tUtils('Config', 'Config'))}</button>
            </div>
            <div id="pmyt-tab-content">${tabHtml}</div>
            <div id="pmyt-status-line" style="font-size:10.5px;display:${runtime.statusMsg ? 'block' : 'none'};color:${runtime.statusIsErr ? (isDark ? '#fca5a5' : '#b91c1c') : (isDark ? '#86efac' : '#15803d')};">${escapeHtml(runtime.statusMsg)}</div>
        `;

        bindNowPlayingEvents(bodyEl.querySelector('#pmyt-now-playing-area'));

        bodyEl.querySelectorAll('[data-pmyt-tab]').forEach(btn => {
            btn.addEventListener('click', () => {
                saveUiState({ tab: btn.getAttribute('data-pmyt-tab') });
                renderPanelContent();
            });
        });

        bodyEl.querySelector('#pmyt-btn-toggle-create')?.addEventListener('click', () => {
            runtime.showCreatePlaylist = !runtime.showCreatePlaylist;
            runtime.showImportPlaylist = false;
            renderPanelContent();
        });
        bodyEl.querySelector('#pmyt-btn-cancel-create')?.addEventListener('click', () => {
            runtime.showCreatePlaylist = false;
            renderPanelContent();
        });
        bodyEl.querySelector('#pmyt-btn-create-pl')?.addEventListener('click', () => {
            criarPlaylistLocal(bodyEl.querySelector('#pmyt-new-pl-name')?.value || '');
        });

        bodyEl.querySelector('#pmyt-btn-toggle-import')?.addEventListener('click', () => {
            runtime.showImportPlaylist = !runtime.showImportPlaylist;
            runtime.showCreatePlaylist = false;
            renderPanelContent();
        });
        bodyEl.querySelector('#pmyt-btn-cancel-import')?.addEventListener('click', () => {
            runtime.showImportPlaylist = false;
            renderPanelContent();
        });
        bodyEl.querySelector('#pmyt-btn-do-import')?.addEventListener('click', () => {
            importarPlaylistYouTube(bodyEl.querySelector('#pmyt-import-pl-url')?.value || '');
        });

        bodyEl.querySelector('#pmyt-btn-goto-search')?.addEventListener('click', () => {
            const sel = getSelectedPlaylist();
            if (sel) runtime.targetPlaylistId = sel.id;
            saveUiState({ tab: 'search' });
            renderPanelContent();
        });

        bodyEl.querySelector('#pmyt-target-pl')?.addEventListener('change', (e) => {
            runtime.targetPlaylistId = String(e.target.value || '');
        });

        bodyEl.querySelector('#pmyt-btn-search')?.addEventListener('click', () => {
            buscarNoYouTube(bodyEl.querySelector('#pmyt-search-input')?.value || '');
        });
        bodyEl.querySelector('#pmyt-search-input')?.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                buscarNoYouTube(e.target.value);
            }
        });

        bodyEl.querySelector('#pmyt-btn-save-cfg')?.addEventListener('click', () => {
            saveConfig({
                autoResume: Boolean(bodyEl.querySelector('#pmyt-cfg-autoresume')?.checked),
                autoSkipError: Boolean(bodyEl.querySelector('#pmyt-cfg-autoskip')?.checked),
                apiKey: String(bodyEl.querySelector('#pmyt-cfg-apikey')?.value || '').trim()
            });
            setStatus(tUtils('Configurações salvas!', 'Settings saved!'), false);
        });

        bodyEl.querySelectorAll('[data-yt-open-pl]').forEach(el => {
            el.addEventListener('click', () => {
                runtime.selectedPlaylistId = el.getAttribute('data-yt-open-pl');
                runtime.targetPlaylistId = runtime.selectedPlaylistId;
                saveUiState({ tab: 'tracks' });
                renderPanelContent();
            });
        });

        bodyEl.querySelectorAll('[data-yt-play-pl]').forEach(btn => {
            btn.addEventListener('click', () => {
                const pl = loadPlaylists().find(p => p.id === btn.getAttribute('data-yt-play-pl'));
                if (pl) tocarPlaylistIndice(pl, 0);
            });
        });

        bodyEl.querySelectorAll('[data-yt-del-pl]').forEach(btn => {
            btn.addEventListener('click', () => {
                excluirPlaylistLocal(btn.getAttribute('data-yt-del-pl'));
            });
        });

        bodyEl.querySelectorAll('[data-yt-play-idx]').forEach(btn => {
            btn.addEventListener('click', () => {
                const pl = getSelectedPlaylist();
                const idx = parseInt(btn.getAttribute('data-yt-play-idx') || '0', 10) || 0;
                if (pl) tocarPlaylistIndice(pl, idx);
            });
        });

        bodyEl.querySelectorAll('[data-yt-del-vid]').forEach(btn => {
            btn.addEventListener('click', () => {
                const pl = getSelectedPlaylist();
                if (pl) removerTrackDePlaylist(pl.id, btn.getAttribute('data-yt-del-vid'));
            });
        });

        bodyEl.querySelectorAll('[data-yt-play-res]').forEach(btn => {
            btn.addEventListener('click', () => {
                const idx = parseInt(btn.getAttribute('data-yt-play-res') || '0', 10) || 0;
                const res = runtime.searchResults[idx];
                if (res && res.videoId) tocarTrackDireto(res);
            });
        });

        bodyEl.querySelectorAll('[data-yt-add-idx]').forEach(btn => {
            btn.addEventListener('click', () => {
                const idx = parseInt(btn.getAttribute('data-yt-add-idx') || '0', 10) || 0;
                const res = runtime.searchResults[idx];
                const target = getTargetPlaylist();
                if (res && res.videoId) adicionarTrackEmPlaylist(target?.id || '', res);
            });
        });

        bodyEl.querySelectorAll('[data-yt-import-id]').forEach(btn => {
            btn.addEventListener('click', () => {
                importarPlaylistYouTube(btn.getAttribute('data-yt-import-id'));
            });
        });
    }

    function mountPanel() {
        injectOrUpdatePanelStyles();
        const ui = loadUiState();
        if (document.getElementById(YOUTUBE_WINDOW_ID)) {
            syncVideoStage(false);
            renderPanelContent();
            return;
        }
        const root = document.createElement('div');
        root.id = YOUTUBE_WINDOW_ID;
        if (typeof ui.posTop === 'number' && typeof ui.posLeft === 'number') {
            root.style.bottom = 'auto';
            root.style.right = 'auto';
            root.style.top = `${Math.max(6, Math.min(window.innerHeight - 60, ui.posTop))}px`;
            root.style.left = `${Math.max(6, Math.min(window.innerWidth - 120, ui.posLeft))}px`;
        }
        root.innerHTML = `
            <div class="pmyt-hdr">
                <div class="pmyt-title-wrap">
                    ${ytLogoSvg(16)}
                    <strong style="font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">YouTube Player</strong>
                </div>
                <div class="pmyt-hdr-btns">
                    <button type="button" class="pmyt-icon-btn" id="pmyt-btn-toggle-video" title="${escapeHtml(tUtils('Mostrar/ocultar vídeo', 'Show/hide video'))}">📺</button>
                    <button type="button" class="pmyt-icon-btn" id="pmyt-btn-min">${ui.minimized ? '+' : '−'}</button>
                    <button type="button" class="pmyt-icon-btn" id="pmyt-btn-close">×</button>
                </div>
            </div>
            <div id="pmyt-video-stage"></div>
            <div class="pmyt-body"></div>
            <div class="pmyt-footer">${escapeHtml(tUtils('Criado por Arcilio', 'Created by Arcilio'))}</div>
        `;
        (document.body || document.documentElement).appendChild(root);

        root.querySelector('#pmyt-btn-toggle-video')?.addEventListener('click', () => {
            const cur = loadUiState();
            saveUiState({ hideVideo: !cur.hideVideo });
            syncVideoStage(false);
            renderPanelContent();
        });
        root.querySelector('#pmyt-btn-min')?.addEventListener('click', () => {
            const cur = loadUiState();
            const nextMin = !cur.minimized;
            saveUiState({ minimized: nextMin });
            const btnM = root.querySelector('#pmyt-btn-min');
            if (btnM) btnM.textContent = nextMin ? '+' : '−';
            syncVideoStage(false);
            renderPanelContent();
        });
        root.querySelector('#pmyt-btn-close')?.addEventListener('click', fecharPainel);
        tornarArrastavel(root, root.querySelector('.pmyt-hdr'));
        syncVideoStage(false);
        renderPanelContent();
    }

    // -------------------------------------------------------------------------
    // API pública do módulo para Popmundo Utils
    // -------------------------------------------------------------------------
    function estaAberto() {
        return Boolean(document.getElementById(YOUTUBE_WINDOW_ID));
    }

    function abrirPainel(opts = {}) {
        if (opts && opts.tema) temaAtual = opts.tema;
        saveUiState({ open: true, minimized: false });
        mountPanel();
    }

    function fecharPainel() {
        activeVideoId = '';
        if (handshakeTimer) {
            clearInterval(handshakeTimer);
            handshakeTimer = null;
        }
        savePlayerState({ isPlaying: false });
        saveUiState({ open: false });
        const prev = document.getElementById(YOUTUBE_WINDOW_ID);
        if (prev && prev.parentNode) {
            prev.parentNode.removeChild(prev);
        }
    }

    function alternarPainel(opts = {}) {
        if (estaAberto()) {
            fecharPainel();
            return false;
        }
        abrirPainel(opts);
        return true;
    }

    function init() {
        if (!document.body) return;
        if (window.__PM_YT_MINI_LOADED__) return;
        window.__PM_YT_MINI_LOADED__ = true;

        registrarProvedorBackup('youtube-player', {
            exportData: () => ({
                config: {
                    autoResume: loadConfig().autoResume,
                    autoSkipError: loadConfig().autoSkipError
                },
                playlists: loadPlaylists()
            }),
            importData: (dados) => {
                if (!dados || typeof dados !== 'object') return;
                if (dados.config && typeof dados.config === 'object') {
                    saveConfig(dados.config);
                }
                if (Array.isArray(dados.playlists)) {
                    savePlaylists(dados.playlists);
                }
                if (estaAberto()) renderPanelContent();
            }
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') fecharModal();
        });

        if (!messageListenerAttached) {
            messageListenerAttached = true;
            window.addEventListener('message', processarMensagemIframeYouTube);
            window.addEventListener('beforeunload', () => {
                const cur = loadPlayerState();
                if (cur.isPlaying && runtime.liveTimeSec > 0) {
                    savePlayerState({ currentTimeSec: Math.floor(runtime.liveTimeSec) });
                }
            });
        }

        injetarEstilosLegacyLinks();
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

        const ui = loadUiState();
        const cfg = loadConfig();
        const st = loadPlayerState();
        if (ui.open || (cfg.autoResume && st.isPlaying && st.currentVideoId)) {
            if (!cfg.autoResume && st.isPlaying) {
                savePlayerState({ isPlaying: false });
            }
            mountPanel();
        }
    }

    function setTema(tema) {
        if (tema) temaAtual = tema;
        if (estaAberto()) {
            injectOrUpdatePanelStyles();
            syncVideoStage(false);
            renderPanelContent();
        }
    }

    function setIdioma() {
        const titleTrigger = tUtils('Abrir vídeo (Nova aba ou Tela reduzida)', 'Open video (New tab or Mini player)');
        document.querySelectorAll(`.${PREFIX}-trigger`).forEach(btn => {
            btn.title = titleTrigger;
        });
        if (estaAberto()) {
            renderPanelContent();
        }
    }

    return {
        id: YOUTUBE_WINDOW_ID,
        init,
        abrir: abrirPainel,
        fechar: fecharPainel,
        alternar: alternarPainel,
        estaAberto,
        setTema,
        setIdioma
    };
})();
