import { lerStorage, salvarStorage } from '../core/storage.js';
import { tUtils, fmtUtils } from '../core/i18n.js';
import { lerTemaUtils } from '../core/theme.js';
import { registrarProvedorBackup } from '../core/backup.js';

export const SPOTIFY_WINDOW_ID = 'pm-spotify-root';
const STYLE_ID = 'pm-spotify-style';
const SPOTIFY_GREEN = '#1db954';

const KEYS = {
    CONFIG: 'pm_spotify_cfg_v1',
    AUTH: 'pm_spotify_auth_v1',
    PKCE: 'pm_spotify_pkce_v1',
    UI: 'pm_spotify_ui_v1',
    PINNED: 'pm_spotify_pinned_playlists_v1'
};

const SPOTIFY_SCOPES = [
    'user-read-private',
    'user-read-playback-state',
    'user-modify-playback-state',
    'user-read-currently-playing',
    'playlist-read-private',
    'playlist-read-collaborative',
    'playlist-modify-public',
    'playlist-modify-private',
    'user-library-read'
].join(' ');

export const ModuloSpotifyPlayer = (() => {
    let temaAtual = null;

    const runtime = {
        profile: null,
        playback: null,
        devices: [],
        playlists: [],
        playlistsFilter: '',
        selectedPlaylist: null,
        playlistTracks: [],
        tracksError: '',
        showCreatePlaylist: false,
        editingPlaylistId: '',
        targetPlaylistId: '',
        searchQuery: '',
        searchResults: [],
        loadingPlaylists: false,
        loadingTracks: false,
        loadingSearch: false,
        statusMsg: '',
        statusIsErr: false,
        lastPlaybackSyncAt: 0,
        pollTimer: null,
        tickTimer: null,
        refreshPromise: null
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

    function storeDel(key) {
        try {
            if (typeof GM_deleteValue === 'function') {
                GM_deleteValue(key);
            } else {
                salvarStorage(key, null);
            }
        } catch (_) {}
        try {
            localStorage.removeItem(key);
        } catch (_) {}
    }

    function getDefaultRedirectUri() {
        return `${window.location.origin}/World/Popmundo.aspx/Character`;
    }

    function getAllServerRedirectUris() {
        const current = getDefaultRedirectUri();
        const hosts = ['www', '73', '74', '75', '76'];
        const list = [current];
        const proto = (typeof window !== 'undefined' && window.location && window.location.protocol === 'http:') ? 'http:' : 'https:';
        hosts.forEach(h => {
            const url = `${proto}//${h}.popmundo.com/World/Popmundo.aspx/Character`;
            if (!list.includes(url)) list.push(url);
        });
        return list;
    }

    function loadConfig() {
        const saved = storeGet(KEYS.CONFIG, {}) || {};
        return {
            clientId: String(saved.clientId || '').trim(),
            redirectUri: String(saved.redirectUri || getDefaultRedirectUri()).trim()
        };
    }

    function saveConfig(patch) {
        const next = { ...loadConfig(), ...(patch || {}) };
        storeSet(KEYS.CONFIG, next);
        return next;
    }

    function loadAuth() {
        const a = storeGet(KEYS.AUTH, null);
        if (!a || typeof a !== 'object') return null;
        return a;
    }

    function saveAuth(authObj) {
        if (!authObj) {
            storeDel(KEYS.AUTH);
            return null;
        }
        storeSet(KEYS.AUTH, authObj);
        return authObj;
    }

    function loadUiState() {
        const ui = storeGet(KEYS.UI, {}) || {};
        return {
            open: Boolean(ui.open),
            minimized: Boolean(ui.minimized),
            tab: ['playlists', 'tracks', 'search', 'config'].includes(ui.tab) ? ui.tab : 'playlists',
            selectedDeviceId: String(ui.selectedDeviceId || ''),
            localRepeatUri: String(ui.localRepeatUri || ''),
            localRepeatName: String(ui.localRepeatName || ''),
            posTop: typeof ui.posTop === 'number' ? ui.posTop : null,
            posLeft: typeof ui.posLeft === 'number' ? ui.posLeft : null
        };
    }

    function saveUiState(patch) {
        const next = { ...loadUiState(), ...(patch || {}) };
        storeSet(KEYS.UI, next);
        return next;
    }

    function loadPinnedIds() {
        const arr = storeGet(KEYS.PINNED, []);
        return Array.isArray(arr) ? arr.map(String) : [];
    }

    function togglePinnedId(playlistId) {
        const pid = String(playlistId || '');
        if (!pid) return;
        const cur = loadPinnedIds();
        const idx = cur.indexOf(pid);
        if (idx >= 0) cur.splice(idx, 1);
        else cur.unshift(pid);
        storeSet(KEYS.PINNED, cur);
    }

    function setStatus(msg, isErr = false) {
        runtime.statusMsg = String(msg || '');
        runtime.statusIsErr = Boolean(isErr);
        updateStatusLineOnly();
    }

    // -------------------------------------------------------------------------
    // HTTP Helper via GM_xmlhttpRequest (contorna CSP/CORS do Popmundo)
    // -------------------------------------------------------------------------
    function gmRequest(method, url, headers = {}, body = null) {
        return new Promise((resolve, reject) => {
            if (typeof GM_xmlhttpRequest !== 'function') {
                reject(new Error(tUtils(
                    'GM_xmlhttpRequest indisponível neste gerenciador de scripts.',
                    'GM_xmlhttpRequest is unavailable in this userscript manager.'
                )));
                return;
            }
            GM_xmlhttpRequest({
                method,
                url,
                headers,
                data: body,
                timeout: 20000,
                onload: (res) => resolve(res),
                onerror: (err) => reject(new Error(err?.error || tUtils('Erro de rede ao contatar o Spotify.', 'Network error contacting Spotify.'))),
                ontimeout: () => reject(new Error(tUtils('Tempo esgotado ao contatar o Spotify.', 'Spotify request timed out.')))
            });
        });
    }

    // -------------------------------------------------------------------------
    // OAuth 2.0 PKCE
    // -------------------------------------------------------------------------
    function randomString(len = 64) {
        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~';
        const bytes = new Uint8Array(len);
        (window.crypto || globalThis.crypto).getRandomValues(bytes);
        let out = '';
        for (let i = 0; i < bytes.length; i++) {
            out += chars[bytes[i] % chars.length];
        }
        return out;
    }

    function base64UrlEncode(buf) {
        const bytes = new Uint8Array(buf);
        let bin = '';
        for (let i = 0; i < bytes.length; i++) {
            bin += String.fromCharCode(bytes[i]);
        }
        return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    }

    async function sha256Base64Url(plain) {
        const enc = new TextEncoder().encode(plain);
        const subtle = (window.crypto || globalThis.crypto)?.subtle;
        if (!subtle) {
            throw new Error(tUtils(
                'WebCrypto (crypto.subtle) indisponível neste contexto HTTPS/browser.',
                'WebCrypto (crypto.subtle) unavailable in this browser context.'
            ));
        }
        const digest = await subtle.digest('SHA-256', enc);
        return base64UrlEncode(digest);
    }

    async function startSpotifyLogin() {
        const cfg = loadConfig();
        if (!cfg.clientId || cfg.clientId.length < 16) {
            setStatus(tUtils('Informe um Client ID válido antes de conectar.', 'Enter a valid Client ID before connecting.'), true);
            return;
        }
        if (!/^https?:\/\//i.test(cfg.redirectUri)) {
            setStatus(tUtils('Redirect URI inválida.', 'Invalid Redirect URI.'), true);
            return;
        }

        const verifier = randomString(64);
        const state = randomString(24);
        const challenge = await sha256Base64Url(verifier);

        storeSet(KEYS.PKCE, {
            verifier,
            state,
            clientId: cfg.clientId,
            redirectUri: cfg.redirectUri,
            returnUrl: window.location.href,
            createdAt: Date.now()
        });

        const params = new URLSearchParams({
            response_type: 'code',
            client_id: cfg.clientId,
            scope: SPOTIFY_SCOPES,
            code_challenge_method: 'S256',
            code_challenge: challenge,
            redirect_uri: cfg.redirectUri,
            state
        });
        window.location.href = `https://accounts.spotify.com/authorize?${params.toString()}`;
    }

    async function exchangeCodeForToken(code, pkceData) {
        const body = new URLSearchParams({
            client_id: pkceData.clientId,
            grant_type: 'authorization_code',
            code,
            redirect_uri: pkceData.redirectUri,
            code_verifier: pkceData.verifier
        }).toString();

        const res = await gmRequest('POST', 'https://accounts.spotify.com/api/token', {
            'Content-Type': 'application/x-www-form-urlencoded'
        }, body);

        let data = {};
        try { data = JSON.parse(res.responseText || '{}'); } catch (_) {}
        if (res.status < 200 || res.status >= 300 || !data.access_token) {
            throw new Error(data.error_description || data.error || `HTTP ${res.status}`);
        }

        saveAuth({
            access_token: data.access_token,
            refresh_token: data.refresh_token || '',
            token_type: data.token_type || 'Bearer',
            scope: String(data.scope || SPOTIFY_SCOPES),
            expires_at: Date.now() + (Number(data.expires_in) || 3600) * 1000
        });
    }

    async function refreshAccessToken() {
        if (runtime.refreshPromise) return runtime.refreshPromise;

        runtime.refreshPromise = (async () => {
            const auth = loadAuth();
            const cfg = loadConfig();
            if (!auth?.refresh_token || !cfg.clientId) {
                throw new Error(tUtils('Sessão do Spotify expirada. Reconecte sua conta.', 'Spotify session expired. Please reconnect.'));
            }

            const body = new URLSearchParams({
                grant_type: 'refresh_token',
                refresh_token: auth.refresh_token,
                client_id: cfg.clientId
            }).toString();

            const res = await gmRequest('POST', 'https://accounts.spotify.com/api/token', {
                'Content-Type': 'application/x-www-form-urlencoded'
            }, body);

            let data = {};
            try { data = JSON.parse(res.responseText || '{}'); } catch (_) {}
            if (res.status < 200 || res.status >= 300 || !data.access_token) {
                if (res.status === 400 || res.status === 401) {
                    saveAuth(null);
                }
                throw new Error(data.error_description || data.error || `HTTP ${res.status}`);
            }

            return saveAuth({
                access_token: data.access_token,
                refresh_token: data.refresh_token || auth.refresh_token,
                token_type: data.token_type || 'Bearer',
                scope: String(data.scope || auth.scope || ''),
                expires_at: Date.now() + (Number(data.expires_in) || 3600) * 1000
            });
        })();

        try {
            return await runtime.refreshPromise;
        } finally {
            runtime.refreshPromise = null;
        }
    }

    async function ensureValidToken() {
        const auth = loadAuth();
        if (!auth?.access_token) return null;
        if (Number(auth.expires_at) > Date.now() + 60000) {
            return auth.access_token;
        }
        const refreshed = await refreshAccessToken();
        return refreshed?.access_token || null;
    }

    async function handleOAuthCallbackIfPresent() {
        const qs = new URLSearchParams(window.location.search || '');
        const code = qs.get('code');
        const state = qs.get('state');
        const error = qs.get('error');
        if (!code && !error) return false;

        const pkce = storeGet(KEYS.PKCE, null);
        if (!pkce || !pkce.verifier || state !== pkce.state) {
            return false;
        }

        storeDel(KEYS.PKCE);
        try {
            const cleanUrl = window.location.origin + window.location.pathname;
            window.history.replaceState({}, document.title, cleanUrl);
        } catch (_) {}

        saveUiState({ open: true, minimized: false });

        if (error) {
            setStatus(fmtUtils('Autorização negada no Spotify: {err}', 'Spotify authorization denied: {err}', { err: error }), true);
            return true;
        }

        try {
            await exchangeCodeForToken(code, pkce);
            setStatus(tUtils('Conta Spotify conectada com sucesso!', 'Spotify account connected!'), false);
            if (pkce.returnUrl && /^https?:\/\//i.test(pkce.returnUrl)) {
                try {
                    const ret = new URL(pkce.returnUrl);
                    if (ret.origin !== window.location.origin) {
                        window.location.replace(ret.href);
                        return true;
                    }
                } catch (_) {}
            }
        } catch (err) {
            setStatus(fmtUtils('Erro ao autenticar no Spotify: {msg}', 'Spotify auth failed: {msg}', { msg: err.message }), true);
        }
        return true;
    }

    // -------------------------------------------------------------------------
    // Spotify Web API Wrapper
    // -------------------------------------------------------------------------
    async function spotifyApi(method, pathOrUrl, jsonBody = null, retried = false) {
        const token = await ensureValidToken();
        if (!token) {
            throw new Error(tUtils('Conecte sua conta Spotify primeiro.', 'Connect your Spotify account first.'));
        }
        const url = /^https?:\/\//i.test(pathOrUrl)
            ? pathOrUrl
            : `https://api.spotify.com/v1${pathOrUrl}`;
        const headers = {
            Authorization: `Bearer ${token}`
        };
        let payload = null;
        if (jsonBody !== null) {
            headers['Content-Type'] = 'application/json';
            payload = JSON.stringify(jsonBody);
        }

        const res = await gmRequest(method, url, headers, payload);
        if (res.status === 401 && !retried) {
            await refreshAccessToken();
            return spotifyApi(method, pathOrUrl, jsonBody, true);
        }
        if (res.status === 204 || res.status === 202) {
            return null;
        }
        let data = null;
        try {
            data = res.responseText ? JSON.parse(res.responseText) : null;
        } catch (_) {
            data = null;
        }
        if (res.status < 200 || res.status >= 300) {
            const reason = data?.error?.reason || '';
            const rawMsg = data?.error?.message || `HTTP ${res.status}`;
            if (reason === 'NO_ACTIVE_DEVICE' || /no active device/i.test(rawMsg)) {
                throw new Error(tUtils(
                    'Nenhum dispositivo ativo no Spotify. Abra o Spotify no PC, celular ou Web Player e selecione-o acima.',
                    'No active Spotify device. Open Spotify on Desktop, Mobile, or Web Player and pick it above.'
                ));
            }
            if (reason === 'PREMIUM_REQUIRED' || /premium required/i.test(rawMsg)) {
                throw new Error(tUtils(
                    'O controle remoto via API exige uma conta Spotify Premium.',
                    'Playback control via API requires a Spotify Premium account.'
                ));
            }
            const err = new Error(rawMsg);
            err.status = res.status;
            err.reason = reason;
            throw err;
        }
        return data;
    }

    async function loadProfile() {
        try {
            runtime.profile = await spotifyApi('GET', '/me');
        } catch (_) {
            runtime.profile = null;
        }
    }

    async function loadDevices() {
        try {
            const data = await spotifyApi('GET', '/me/player/devices');
            runtime.devices = Array.isArray(data?.devices) ? data.devices : [];
            const ui = loadUiState();
            const active = runtime.devices.find(d => d.is_active);
            if (active?.id) {
                saveUiState({ selectedDeviceId: active.id });
            } else if (ui.selectedDeviceId && !runtime.devices.some(d => d.id === ui.selectedDeviceId)) {
                saveUiState({ selectedDeviceId: runtime.devices[0]?.id || '' });
            } else if (!ui.selectedDeviceId && runtime.devices[0]?.id) {
                saveUiState({ selectedDeviceId: runtime.devices[0].id });
            }
        } catch (_) {
            runtime.devices = [];
        }
    }

    async function syncPlaybackState() {
        try {
            const data = await spotifyApi('GET', '/me/player');
            runtime.playback = data || null;
            runtime.lastPlaybackSyncAt = Date.now();
            if (data?.device?.id) {
                saveUiState({ selectedDeviceId: data.device.id });
            }
            const ui = loadUiState();
            if (ui.localRepeatUri && data?.item?.uri && data.item.uri !== ui.localRepeatUri) {
                // Se o Spotify avançou/trocou para outra faixa enquanto o loop local está ativo, retorna à faixa repetida
                await triggerLocalTrackRepeat(ui.localRepeatUri);
            }
        } catch (_) {
            // 204 ou sem player ativo
        }
        updatePlaybackAreaOnly();
    }

    async function loadAllPlaylists() {
        if (runtime.loadingPlaylists) return;
        runtime.loadingPlaylists = true;
        renderPanelContent();
        const items = [];
        let nextUrl = '/me/playlists?limit=50';
        try {
            while (nextUrl && items.length < 250) {
                const page = await spotifyApi('GET', nextUrl);
                if (Array.isArray(page?.items)) {
                    page.items.forEach(p => {
                        if (p && p.id) items.push(p);
                    });
                }
                nextUrl = page?.next || null;
            }
            runtime.playlists = items;
            setStatus(fmtUtils('{n} playlist(s) carregada(s).', '{n} playlist(s) loaded.', { n: items.length }), false);
        } catch (err) {
            setStatus(fmtUtils('Erro ao carregar playlists: {msg}', 'Failed to load playlists: {msg}', { msg: err.message }), true);
        } finally {
            runtime.loadingPlaylists = false;
            renderPanelContent();
        }
    }

    function hasPlaylistWriteScope() {
        const sc = String(loadAuth()?.scope || '');
        return sc.includes('playlist-modify-public') || sc.includes('playlist-modify-private');
    }

    function canEditPlaylist(pl) {
        if (!pl) return false;
        if (pl.collaborative) return true;
        if (!runtime.profile?.id || !pl.owner?.id) return true;
        return String(pl.owner.id) === String(runtime.profile.id);
    }

    function getEditablePlaylists() {
        return runtime.playlists.filter(canEditPlaylist);
    }

    function getTargetPlaylist() {
        const editable = getEditablePlaylists();
        const tid = String(runtime.targetPlaylistId || '');
        if (tid) {
            const byTarget = editable.find(p => String(p.id) === tid);
            if (byTarget) return byTarget;
        }
        if (runtime.selectedPlaylist && canEditPlaylist(runtime.selectedPlaylist)) {
            return runtime.selectedPlaylist;
        }
        return editable[0] || null;
    }

    async function playlistItemsRequest(method, primaryPath, fallbackPath, body = null) {
        try {
            return await spotifyApi(method, primaryPath, body);
        } catch (err) {
            if (fallbackPath && (err?.status === 404 || err?.status === 400)) {
                return await spotifyApi(method, fallbackPath, body);
            }
            throw err;
        }
    }

    function handlePlaylistWriteError(err, actionLabel) {
        if (err?.status === 403 && !hasPlaylistWriteScope()) {
            setStatus(tUtils(
                'Permissão de escrita ausente. Clique em Reconectar (aba Conta) para autorizar edição de playlists.',
                'Write permission missing. Click Reconnect in Account tab to authorize playlist editing.'
            ), true);
            return;
        }
        setStatus(fmtUtils('{act}: {msg}', '{act}: {msg}', { act: actionLabel, msg: err.message }), true);
    }

    async function openPlaylistTracks(playlist) {
        runtime.selectedPlaylist = playlist;
        runtime.loadingTracks = true;
        runtime.playlistTracks = [];
        runtime.tracksError = '';
        runtime.editingPlaylistId = '';
        if (canEditPlaylist(playlist)) {
            runtime.targetPlaylistId = String(playlist.id);
        }
        saveUiState({ tab: 'tracks' });
        renderPanelContent();
        try {
            const collected = [];
            let nextUrl = `/playlists/${encodeURIComponent(playlist.id)}/items?limit=100`;
            while (nextUrl && collected.length < 300) {
                const isFirst = nextUrl.startsWith('/playlists/');
                const page = isFirst
                    ? await playlistItemsRequest(
                        'GET',
                        nextUrl,
                        `/playlists/${encodeURIComponent(playlist.id)}/tracks?limit=100`
                    )
                    : await spotifyApi('GET', nextUrl);
                if (Array.isArray(page?.items)) {
                    page.items.forEach(it => {
                        const media = it?.item || it?.track;
                        if (media && media.uri && media.name) collected.push(media);
                    });
                }
                nextUrl = page?.next || null;
            }
            runtime.playlistTracks = collected;
            setStatus('', false);
        } catch (err) {
            if (err?.status === 403) {
                const msg403 = tUtils(
                    'Sem permissão para listar faixas desta playlist no Modo Desenvolvimento do Spotify (funciona em playlists criadas por você/colaborativas; mas "▶ Tocar tudo" funciona normal).',
                    'Spotify Dev Mode restricts listing tracks of playlists you do not own/collaborate on ("▶ Play all" still works).'
                );
                runtime.tracksError = msg403;
                setStatus(msg403, true);
            } else {
                const msgErr = fmtUtils('Erro ao ler faixas: {msg}', 'Failed to read tracks: {msg}', { msg: err.message });
                runtime.tracksError = msgErr;
                setStatus(msgErr, true);
            }
        } finally {
            runtime.loadingTracks = false;
            renderPanelContent();
        }
    }

    async function createNewPlaylist(name, description = '', isPublic = false) {
        const cleanName = String(name || '').trim();
        if (!cleanName) {
            setStatus(tUtils('Digite um nome para a playlist.', 'Enter a playlist name.'), true);
            return;
        }
        try {
            const created = await spotifyApi('POST', '/me/playlists', {
                name: cleanName,
                description: String(description || '').trim(),
                public: Boolean(isPublic),
                collaborative: false
            });
            if (created && created.id) {
                runtime.playlists.unshift(created);
                runtime.targetPlaylistId = String(created.id);
                runtime.selectedPlaylist = created;
                runtime.playlistTracks = [];
                runtime.showCreatePlaylist = false;
                setStatus(fmtUtils('Playlist "{name}" criada!', 'Playlist "{name}" created!', { name: created.name }), false);
                renderPanelContent();
            }
        } catch (err) {
            handlePlaylistWriteError(err, tUtils('Erro ao criar playlist', 'Failed to create playlist'));
        }
    }

    async function updatePlaylistDetails(playlistId, { name, description, isPublic }) {
        const cleanName = String(name || '').trim();
        if (!cleanName) {
            setStatus(tUtils('O nome da playlist não pode ficar vazio.', 'Playlist name cannot be empty.'), true);
            return;
        }
        try {
            await spotifyApi('PUT', `/playlists/${encodeURIComponent(playlistId)}`, {
                name: cleanName,
                description: String(description || '').trim(),
                public: Boolean(isPublic)
            });
            const applyPatch = (pl) => {
                if (!pl || String(pl.id) !== String(playlistId)) return;
                pl.name = cleanName;
                pl.description = String(description || '').trim();
                pl.public = Boolean(isPublic);
            };
            runtime.playlists.forEach(applyPatch);
            applyPatch(runtime.selectedPlaylist);
            runtime.editingPlaylistId = '';
            setStatus(tUtils('Playlist atualizada!', 'Playlist updated!'), false);
            renderPanelContent();
        } catch (err) {
            handlePlaylistWriteError(err, tUtils('Erro ao editar playlist', 'Failed to edit playlist'));
        }
    }

    function adjustPlaylistCount(playlistId, delta) {
        const pl = runtime.playlists.find(p => String(p.id) === String(playlistId));
        if (!pl) return;
        if (pl.items && typeof pl.items.total === 'number') {
            pl.items.total = Math.max(0, pl.items.total + delta);
        }
        if (pl.tracks && typeof pl.tracks.total === 'number') {
            pl.tracks.total = Math.max(0, pl.tracks.total + delta);
        }
    }

    async function addTrackToPlaylist(playlistId, trackUri, trackName = '') {
        if (!playlistId) {
            setStatus(tUtils('Selecione ou crie uma playlist sua antes de adicionar faixas.', 'Select or create one of your playlists first.'), true);
            return;
        }
        if (!trackUri) return;
        try {
            const pid = encodeURIComponent(playlistId);
            await playlistItemsRequest(
                'POST',
                `/playlists/${pid}/items`,
                `/playlists/${pid}/tracks`,
                { uris: [trackUri] }
            );
            adjustPlaylistCount(playlistId, 1);
            const targetPl = runtime.playlists.find(p => String(p.id) === String(playlistId));
            const plLabel = targetPl?.name || tUtils('playlist', 'playlist');
            setStatus(fmtUtils('Adicionada em "{pl}"{tr}.', 'Added to "{pl}"{tr}.', {
                pl: plLabel,
                tr: trackName ? `: ${trackName}` : ''
            }), false);
            if (runtime.selectedPlaylist && String(runtime.selectedPlaylist.id) === String(playlistId)) {
                await openPlaylistTracks(runtime.selectedPlaylist);
            } else {
                renderPanelContent();
            }
        } catch (err) {
            handlePlaylistWriteError(err, tUtils('Erro ao adicionar música', 'Failed to add track'));
        }
    }

    async function removeTrackFromPlaylist(playlistId, trackUri) {
        if (!playlistId || !trackUri) return;
        try {
            const pid = encodeURIComponent(playlistId);
            try {
                await spotifyApi('DELETE', `/playlists/${pid}/items`, {
                    items: [{ uri: trackUri }]
                });
            } catch (err) {
                if (err?.status === 404 || err?.status === 400) {
                    await spotifyApi('DELETE', `/playlists/${pid}/tracks`, {
                        tracks: [{ uri: trackUri }]
                    });
                } else {
                    throw err;
                }
            }
            const before = runtime.playlistTracks.length;
            runtime.playlistTracks = runtime.playlistTracks.filter(tr => tr.uri !== trackUri);
            const removed = Math.max(1, before - runtime.playlistTracks.length);
            adjustPlaylistCount(playlistId, -removed);
            setStatus(tUtils('Música removida da playlist.', 'Track removed from playlist.'), false);
            renderPanelContent();
        } catch (err) {
            handlePlaylistWriteError(err, tUtils('Erro ao remover música', 'Failed to remove track'));
        }
    }

    async function runSearch(query) {
        const q = String(query || '').trim();
        runtime.searchQuery = q;
        if (!q) {
            runtime.searchResults = [];
            renderPanelContent();
            return;
        }
        runtime.loadingSearch = true;
        renderPanelContent();
        try {
            const data = await spotifyApi('GET', `/search?type=track,playlist&limit=10&q=${encodeURIComponent(q)}`);
            const tracks = (data?.tracks?.items || []).filter(Boolean).map(tr => ({ kind: 'track', item: tr }));
            const pls = (data?.playlists?.items || []).filter(Boolean).map(pl => ({ kind: 'playlist', item: pl }));
            runtime.searchResults = [...pls.slice(0, 6), ...tracks.slice(0, 10)];
        } catch (err) {
            setStatus(fmtUtils('Erro na busca: {msg}', 'Search error: {msg}', { msg: err.message }), true);
        } finally {
            runtime.loadingSearch = false;
            renderPanelContent();
        }
    }

    function getPreferredDeviceId() {
        const ui = loadUiState();
        if (runtime.playback?.device?.id) return runtime.playback.device.id;
        if (ui.selectedDeviceId && runtime.devices.some(d => d.id === ui.selectedDeviceId)) {
            return ui.selectedDeviceId;
        }
        const active = runtime.devices.find(d => d.is_active);
        return active?.id || runtime.devices[0]?.id || '';
    }

    async function resolveTargetDeviceId() {
        let devId = getPreferredDeviceId();
        if (!devId) {
            await loadDevices();
            devId = getPreferredDeviceId();
        }
        return devId;
    }

    async function triggerLocalTrackRepeat(trackUri) {
        if (!trackUri) return false;
        const agora = Date.now();
        if (runtime.lastLocalRepeatAt && (agora - runtime.lastLocalRepeatAt) < 5000) {
            return false;
        }
        runtime.lastLocalRepeatAt = agora;
        try {
            const devId = await resolveTargetDeviceId();
            const qs = devId ? `?device_id=${encodeURIComponent(devId)}` : '';
            await spotifyApi('PUT', `/me/player/play${qs}`, { uris: [trackUri] });
            if (runtime.playback) {
                runtime.playback.is_playing = true;
                runtime.playback.progress_ms = 0;
                runtime.lastPlaybackSyncAt = Date.now();
            }
            setTimeout(syncPlaybackState, 450);
            return true;
        } catch (_) {
            return false;
        }
    }

    async function playContextOrTrack(payload) {
        try {
            saveUiState({ localRepeatUri: '', localRepeatName: '' });
            const devId = await resolveTargetDeviceId();
            const qs = devId ? `?device_id=${encodeURIComponent(devId)}` : '';
            await spotifyApi('PUT', `/me/player/play${qs}`, payload);
            setStatus(tUtils('Reprodução iniciada!', 'Playback started!'), false);
            setTimeout(syncPlaybackState, 450);
        } catch (err) {
            setStatus(err.message, true);
        }
    }

    async function togglePlayPause() {
        try {
            const isPlaying = Boolean(runtime.playback?.is_playing);
            const devId = await resolveTargetDeviceId();
            const qs = devId ? `?device_id=${encodeURIComponent(devId)}` : '';
            if (isPlaying) {
                await spotifyApi('PUT', `/me/player/pause${qs}`, null);
                if (runtime.playback) runtime.playback.is_playing = false;
            } else {
                await spotifyApi('PUT', `/me/player/play${qs}`, {});
                if (runtime.playback) runtime.playback.is_playing = true;
            }
            updatePlaybackAreaOnly();
            setTimeout(syncPlaybackState, 450);
        } catch (err) {
            setStatus(err.message, true);
        }
    }

    async function stepTrack(dir) {
        try {
            saveUiState({ localRepeatUri: '', localRepeatName: '' });
            const devId = await resolveTargetDeviceId();
            const qs = devId ? `?device_id=${encodeURIComponent(devId)}` : '';
            await spotifyApi('POST', `/me/player/${dir === 'prev' ? 'previous' : 'next'}${qs}`, null);
            setTimeout(syncPlaybackState, 450);
        } catch (err) {
            setStatus(err.message, true);
        }
    }

    async function toggleShuffle() {
        try {
            const disallows = runtime.playback?.actions?.disallows || {};
            if (disallows.toggling_shuffle) {
                setStatus(tUtils(
                    'O modo aleatório não é permitido pelo Spotify nesta reprodução/dispositivo no momento.',
                    'Shuffle is currently restricted by Spotify on this playback/device.'
                ), true);
                return;
            }
            const nextState = !Boolean(runtime.playback?.shuffle_state);
            const devId = await resolveTargetDeviceId();
            const qs = `?state=${nextState ? 'true' : 'false'}${devId ? `&device_id=${encodeURIComponent(devId)}` : ''}`;
            await spotifyApi('PUT', `/me/player/shuffle${qs}`, null);
            if (runtime.playback) runtime.playback.shuffle_state = nextState;
            updatePlaybackAreaOnly();
            setTimeout(syncPlaybackState, 450);
        } catch (err) {
            if (err?.status === 403 && /restriction violated/i.test(String(err?.message || ''))) {
                setStatus(tUtils(
                    'O modo aleatório não é permitido pelo Spotify nesta reprodução/dispositivo no momento.',
                    'Shuffle is currently restricted by Spotify on this playback/device.'
                ), true);
                return;
            }
            setStatus(err.message, true);
        }
    }

    function obterProximosEstadosRepeat(curState, disallows = {}) {
        const cur = ['off', 'context', 'track'].includes(curState) ? curState : 'off';
        if (cur === 'off') {
            if (disallows.toggling_repeat_context && !disallows.toggling_repeat_track) {
                return ['track', 'context'];
            }
            return ['context', 'track'];
        }
        if (cur === 'context') {
            return disallows.toggling_repeat_track ? ['off', 'track'] : ['track', 'off'];
        }
        return ['off'];
    }

    async function cycleRepeat() {
        try {
            const uiAtual = loadUiState();
            if (uiAtual.localRepeatUri) {
                saveUiState({ localRepeatUri: '', localRepeatName: '' });
                updatePlaybackAreaOnly();
                setStatus(tUtils('Repetição desligada.', 'Repeat turned off.'), false);
                return;
            }

            await syncPlaybackState();
            const cur = ['off', 'context', 'track'].includes(runtime.playback?.repeat_state)
                ? runtime.playback.repeat_state
                : 'off';
            const disallows = runtime.playback?.actions?.disallows || {};
            const candidatos = obterProximosEstadosRepeat(cur, disallows);

            const devId = await resolveTargetDeviceId();
            let appliedState = null;
            let lastErr = null;

            for (const cand of candidatos) {
                const qs = `?state=${cand}${devId ? `&device_id=${encodeURIComponent(devId)}` : ''}`;
                try {
                    await spotifyApi('PUT', `/me/player/repeat${qs}`, null);
                    appliedState = cand;
                    break;
                } catch (err) {
                    lastErr = err;
                    const ehRestricao = err?.status === 403 || /restriction violated/i.test(String(err?.message || ''));
                    if (!ehRestricao) throw err;
                }
            }

            if (!appliedState) {
                const item = runtime.playback?.item;
                const ehFree = String(runtime.profile?.product || '').toLowerCase() === 'free'
                    || lastErr?.reason === 'PREMIUM_REQUIRED'
                    || /premium/i.test(String(lastErr?.message || ''));
                if (!ehFree && item?.uri) {
                    saveUiState({ localRepeatUri: item.uri, localRepeatName: item.name || '' });
                    updatePlaybackAreaOnly();
                    setStatus(
                        fmtUtils(
                            '🔁1 Repetição ativada pelo player para "{nome}" (o Spotify restringiu o controle nativo neste modo).',
                            '🔁1 Player repeat enabled for "{nome}" (Spotify restricted native control in this mode).',
                            { nome: item.name || 'Track' }
                        ),
                        false
                    );
                    return;
                }

                if (ehFree) {
                    setStatus(tUtils(
                        'O controle remoto de repetição via API exige uma conta Spotify Premium.',
                        'Remote repeat control via API requires a Spotify Premium account.'
                    ), true);
                    return;
                }

                const detalheModo = runtime.playback?.smart_shuffle
                    ? tUtils('Desative o Smart Shuffle no Spotify ou inicie uma playlist sua.', 'Turn off Smart Shuffle in Spotify or start one of your playlists.')
                    : tUtils('Inicie uma música ou playlist para ativar a repetição.', 'Start a track or playlist to enable repeat.');
                setStatus(detalheModo, true);
                return;
            }

            saveUiState({ localRepeatUri: '', localRepeatName: '' });
            if (runtime.playback) runtime.playback.repeat_state = appliedState;
            updatePlaybackAreaOnly();
            setTimeout(syncPlaybackState, 450);
            const msg = appliedState === 'context'
                ? tUtils('🔁 Repetir: playlist atual.', '🔁 Repeat: current playlist.')
                : (appliedState === 'track'
                    ? tUtils('🔁1 Repetir: mesma música sem parar.', '🔁1 Repeat: current track.')
                    : tUtils('Repetição desligada.', 'Repeat turned off.'));
            setStatus(msg, false);
        } catch (err) {
            setStatus(err.message, true);
        }
    }

    async function changeVolume(volPercent) {
        const vol = Math.max(0, Math.min(100, Math.round(Number(volPercent) || 0)));
        try {
            const devId = await resolveTargetDeviceId();
            const qs = `?volume_percent=${vol}${devId ? `&device_id=${encodeURIComponent(devId)}` : ''}`;
            await spotifyApi('PUT', `/me/player/volume${qs}`, null);
            if (runtime.playback?.device) runtime.playback.device.volume_percent = vol;
        } catch (err) {
            setStatus(err.message, true);
        }
    }

    async function selectDevice(deviceId) {
        if (!deviceId) return;
        saveUiState({ selectedDeviceId: deviceId });
        try {
            await spotifyApi('PUT', '/me/player', {
                device_ids: [deviceId],
                play: Boolean(runtime.playback?.is_playing)
            });
            setStatus(tUtils('Dispositivo alterado!', 'Device switched!'), false);
            await loadDevices();
            setTimeout(syncPlaybackState, 500);
        } catch (err) {
            setStatus(err.message, true);
        }
    }

    async function bootstrapConnectedData() {
        const auth = loadAuth();
        if (!auth?.access_token) return;
        await Promise.all([loadProfile(), loadDevices(), syncPlaybackState()]);
        if (!runtime.playlists.length) {
            await loadAllPlaylists();
        } else {
            renderPanelContent();
        }
    }

    // -------------------------------------------------------------------------
    // Helpers de Formatação & UI no padrão Popmundo Utils
    // -------------------------------------------------------------------------
    function formatDuration(ms) {
        const totalSec = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
        const m = Math.floor(totalSec / 60);
        const s = totalSec % 60;
        return `${m}:${String(s).padStart(2, '0')}`;
    }

    function getCurrentProgressMs() {
        const pb = runtime.playback;
        if (!pb || !pb.item) return 0;
        const base = Number(pb.progress_ms) || 0;
        if (!pb.is_playing || !runtime.lastPlaybackSyncAt) return base;
        const elapsed = Date.now() - runtime.lastPlaybackSyncAt;
        return Math.min(Number(pb.item.duration_ms) || base, base + Math.max(0, elapsed));
    }

    function injectOrUpdateStyles() {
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

        let st = document.getElementById(STYLE_ID);
        if (!st) {
            st = document.createElement('style');
            st.id = STYLE_ID;
            (document.head || document.documentElement).appendChild(st);
        }

        st.textContent = `
            #${SPOTIFY_WINDOW_ID} {
                position: fixed;
                bottom: 16px;
                right: 16px;
                z-index: 2147483646;
                width: 390px;
                max-width: calc(100vw - 24px);
                max-height: 82vh;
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
            #${SPOTIFY_WINDOW_ID} * { box-sizing: border-box; }
            .pmsp-hdr {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                padding: 9px 12px;
                background: ${hdrBg};
                color: ${hdrText};
                border-bottom: 1px solid ${cardBorder};
                cursor: move;
                user-select: none;
            }
            .pmsp-title-wrap {
                display: flex;
                align-items: center;
                gap: 8px;
                min-width: 0;
            }
            .pmsp-badge-dot {
                width: 22px;
                height: 22px;
                border-radius: 999px;
                background: ${SPOTIFY_GREEN};
                color: #06210f;
                font-weight: 800;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                flex-shrink: 0;
            }
            .pmsp-hdr-btns { display: flex; gap: 6px; flex-shrink: 0; }
            .pmsp-icon-btn {
                width: 24px;
                height: 24px;
                border-radius: 6px;
                border: 1px solid ${border};
                background: ${cardBg};
                color: ${text};
                font-size: 13px;
                font-weight: 700;
                line-height: 1;
                cursor: pointer;
                display: inline-flex;
                align-items: center;
                justify-content: center;
            }
            #${SPOTIFY_WINDOW_ID} #pmsp-btn-close {
                background: ${isDark ? '#3a1f24' : '#fee2e2'};
                color: ${isDark ? '#fecdd3' : '#991b1b'};
                border-color: ${isDark ? '#7c3541' : '#fca5a5'};
            }
            .pmsp-body {
                padding: 10px 12px;
                display: flex;
                flex-direction: column;
                gap: 8px;
                overflow-y: auto;
                max-height: calc(82vh - 76px);
            }
            .pmsp-card {
                background: ${cardBg};
                border: 1px solid ${cardBorder};
                border-radius: 8px;
                padding: 8px 10px;
                display: flex;
                flex-direction: column;
                gap: 6px;
            }
            .pmsp-btn-primary {
                padding: 7px 11px;
                border-radius: 7px;
                border: none;
                background: ${SPOTIFY_GREEN};
                color: #052e16;
                font-size: 11.5px;
                font-weight: 800;
                cursor: pointer;
            }
            .pmsp-btn-sec {
                padding: 5px 9px;
                border-radius: 6px;
                border: 1px solid ${border};
                background: ${surface};
                color: ${text};
                font-size: 11px;
                font-weight: 700;
                cursor: pointer;
            }
            .pmsp-input {
                width: 100%;
                padding: 6px 8px;
                border-radius: 6px;
                border: 1px solid ${border};
                background: ${surface};
                color: ${text};
                font-size: 11.5px;
                color-scheme: ${isDark ? 'dark' : 'light'};
            }
            .pmsp-input::placeholder {
                color: ${muted};
                opacity: 1;
            }
            #${SPOTIFY_WINDOW_ID} select,
            #${SPOTIFY_WINDOW_ID} select.pmsp-input {
                background-color: ${surface} !important;
                color: ${text} !important;
                color-scheme: ${isDark ? 'dark' : 'light'};
            }
            #${SPOTIFY_WINDOW_ID} select option {
                background-color: ${bgRoot} !important;
                color: ${text} !important;
            }
            #${SPOTIFY_WINDOW_ID} select option:checked,
            #${SPOTIFY_WINDOW_ID} select option:hover {
                background-color: ${cardBg} !important;
                color: ${text} !important;
            }
            .pmsp-tabs {
                display: grid;
                grid-template-columns: repeat(4, 1fr);
                gap: 4px;
            }
            .pmsp-tab {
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
            .pmsp-tab.active {
                background: rgba(29, 185, 84, 0.16);
                border-color: ${SPOTIFY_GREEN};
                color: ${isDark ? '#86efac' : '#15803d'};
            }
            .pmsp-list {
                display: flex;
                flex-direction: column;
                gap: 5px;
                max-height: 220px;
                overflow-y: auto;
                padding-right: 2px;
            }
            .pmsp-row {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                padding: 6px 8px;
                border-radius: 7px;
                background: ${surface};
                border: 1px solid ${cardBorder};
            }
            .pmsp-row-info {
                display: flex;
                align-items: center;
                gap: 8px;
                min-width: 0;
                flex: 1;
            }
            .pmsp-cover {
                width: 34px;
                height: 34px;
                border-radius: 5px;
                background: ${cardBg};
                display: inline-flex;
                align-items: center;
                justify-content: center;
                flex-shrink: 0;
                overflow: hidden;
                font-size: 14px;
            }
            .pmsp-cover img {
                width: 100%;
                height: 100%;
                object-fit: cover;
            }
            .pmsp-row-txt {
                min-width: 0;
                flex: 1;
            }
            .pmsp-row-name {
                font-size: 11.5px;
                font-weight: 700;
                color: ${text};
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            .pmsp-row-sub {
                font-size: 10px;
                color: ${muted};
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            .pmsp-footer {
                padding: 5px 12px;
                border-top: 1px solid ${cardBorder};
                text-align: center;
                font-size: 10px;
                font-weight: 600;
                color: ${muted};
                background: ${isDark ? bgRoot : surface};
            }
        `;
    }

    function spotifyLogoSvg(size = 14) {
        return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true" style="display:block;flex-shrink:0;"><circle cx="12" cy="12" r="11" fill="${SPOTIFY_GREEN}"/><path d="M6.8 9.2c3.5-1.1 7.6-.8 10.6.9M7.6 12.2c2.9-.8 6.2-.6 8.8.8M8.3 15c2.2-.6 4.8-.4 6.8.7" fill="none" stroke="#06210f" stroke-width="1.9" stroke-linecap="round"/></svg>`;
    }

    function coverHtml(images, altText = '') {
        const imgUrl = Array.isArray(images) && images.length ? (images[images.length - 1]?.url || images[0]?.url || '') : '';
        if (!imgUrl) {
            return '<span class="pmsp-cover">🎵</span>';
        }
        return `<span class="pmsp-cover"><img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(altText)}" onerror="this.style.display='none';this.parentNode.textContent='🎵';"></span>`;
    }

    function updateStatusLineOnly() {
        const root = document.getElementById(SPOTIFY_WINDOW_ID);
        const stEl = root?.querySelector('#pmsp-status-line');
        if (!stEl) return;
        const tema = obterTema();
        const isDark = !tema.isLight;
        stEl.textContent = runtime.statusMsg || '';
        stEl.style.color = runtime.statusIsErr
            ? (isDark ? '#fca5a5' : '#b91c1c')
            : (isDark ? '#86efac' : '#15803d');
        stEl.style.display = runtime.statusMsg ? 'block' : 'none';
    }

    function renderNowPlayingHtml() {
        const tema = obterTema();
        const isDark = !tema.isLight;
        const pb = runtime.playback;
        const item = pb?.item || null;
        const isPlaying = Boolean(pb?.is_playing);
        const shuffle = Boolean(pb?.shuffle_state);
        const uiState = loadUiState();
        const localRepeatAtivo = Boolean(uiState.localRepeatUri && pb?.repeat_state !== 'context' && pb?.repeat_state !== 'track');
        const repeat = localRepeatAtivo
            ? 'track'
            : (['context', 'track'].includes(pb?.repeat_state) ? pb.repeat_state : 'off');
        const repeatLabelHtml = repeat === 'track'
            ? '🔁<strong style="font-size:10px;margin-left:1px;">1</strong>'
            : '🔁';
        const repeatStyle = repeat === 'track'
            ? `background:${SPOTIFY_GREEN};border-color:${SPOTIFY_GREEN};color:#052e16;font-weight:800;`
            : (repeat === 'context'
                ? `border-color:${SPOTIFY_GREEN};color:${isDark ? '#86efac' : '#15803d'};background:rgba(29,185,84,0.18);`
                : '');
        const repeatTitle = localRepeatAtivo
            ? tUtils('Repetindo música atual pelo player (clique para desligar)', 'Repeating current track via player (click to turn off)')
            : (repeat === 'track'
                ? tUtils('Repetindo música atual (clique para desligar)', 'Repeating current track (click to turn off)')
                : (repeat === 'context'
                    ? tUtils('Repetindo playlist (clique para repetir a mesma música)', 'Repeating playlist (click to repeat current track)')
                    : tUtils('Repetição desligada (clique para repetir playlist)', 'Repeat off (click to repeat playlist)')));
        const vol = typeof pb?.device?.volume_percent === 'number' ? pb.device.volume_percent : 70;
        const curMs = getCurrentProgressMs();
        const durMs = Number(item?.duration_ms) || 0;
        const pct = durMs > 0 ? Math.min(100, Math.round((curMs / durMs) * 100)) : 0;
        const artists = Array.isArray(item?.artists) ? item.artists.map(a => a.name).join(', ') : '';

        const devOpts = runtime.devices.length
            ? runtime.devices.map(d => `<option value="${escapeHtml(d.id)}" ${d.id === getPreferredDeviceId() ? 'selected' : ''}>${escapeHtml(d.name)} (${escapeHtml(d.type)})</option>`).join('')
            : `<option value="">${escapeHtml(tUtils('Nenhum dispositivo ativo encontrado', 'No active device found'))}</option>`;

        return `
            <div class="pmsp-card" style="border-left:3px solid ${SPOTIFY_GREEN};">
                <div style="display:flex;align-items:center;gap:9px;">
                    ${coverHtml(item?.album?.images, item?.name || '')}
                    <div style="min-width:0;flex:1;">
                        <div class="pmsp-row-name">${escapeHtml(item ? item.name : tUtils('Nada tocando no momento', 'Nothing playing right now'))}</div>
                        <div class="pmsp-row-sub">${escapeHtml(item ? artists : tUtils('Escolha uma playlist abaixo ou inicie no seu app Spotify.', 'Pick a playlist below or start your Spotify app.'))}</div>
                    </div>
                </div>
                ${item ? `
                    <div>
                        <div style="height:4px;border-radius:999px;background:${tema.surface || '#131722'};overflow:hidden;">
                            <div id="pmsp-prog-fill" style="height:100%;width:${pct}%;background:${SPOTIFY_GREEN};"></div>
                        </div>
                        <div style="display:flex;justify-content:space-between;font-size:9.5px;color:${tema.muted || '#94a3b8'};margin-top:2px;">
                            <span id="pmsp-prog-cur">${formatDuration(curMs)}</span>
                            <span>${formatDuration(durMs)}</span>
                        </div>
                    </div>
                ` : ''}
                <div style="display:flex;align-items:center;justify-content:space-between;gap:5px;">
                    <div style="display:flex;align-items:center;gap:4px;">
                        <button type="button" class="pmsp-btn-sec" id="pmsp-btn-prev" title="${escapeHtml(tUtils('Anterior', 'Previous'))}" style="padding:5px 7px;">⏮</button>
                        <button type="button" class="pmsp-btn-primary" id="pmsp-btn-play" style="padding:6px 10px;">${isPlaying ? '⏸' : '▶'}</button>
                        <button type="button" class="pmsp-btn-sec" id="pmsp-btn-next" title="${escapeHtml(tUtils('Próxima', 'Next'))}" style="padding:5px 7px;">⏭</button>
                        <button type="button" class="pmsp-btn-sec" id="pmsp-btn-shuffle" title="${escapeHtml(tUtils('Aleatório', 'Shuffle'))}" style="padding:5px 7px;${shuffle ? `border-color:${SPOTIFY_GREEN};color:${isDark ? '#86efac' : '#15803d'};` : ''}">🔀</button>
                        <button type="button" class="pmsp-btn-sec" id="pmsp-btn-repeat" title="${escapeHtml(repeatTitle)}" style="padding:5px 7px;${repeatStyle}">${repeatLabelHtml}</button>
                        ${item?.uri ? `<button type="button" class="pmsp-btn-sec" id="pmsp-btn-add-current" title="${escapeHtml(tUtils('Salvar música atual na playlist alvo', 'Save current track to target playlist'))}" style="padding:5px 7px;">➕</button>` : ''}
                    </div>
                    <div style="display:flex;align-items:center;gap:4px;min-width:80px;">
                        <span style="font-size:11px;">🔊</span>
                        <input type="range" id="pmsp-vol-range" min="0" max="100" value="${vol}" style="width:58px;accent-color:${SPOTIFY_GREEN};cursor:pointer;">
                    </div>
                </div>
                <div style="display:flex;align-items:center;gap:5px;">
                    <select id="pmsp-device-select" class="pmsp-input" style="padding:4px 6px;font-size:10.5px;">${devOpts}</select>
                    <button type="button" class="pmsp-btn-sec" id="pmsp-btn-refresh-dev" title="${escapeHtml(tUtils('Atualizar dispositivos', 'Refresh devices'))}">🔄</button>
                </div>
                ${runtime.devices.length === 0 ? `
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;font-size:10px;color:${isDark ? '#fcd34d' : '#b45309'};">
                        <span>${escapeHtml(tUtils('Abra o Spotify no PC, celular ou Web Player.', 'Open Spotify on Desktop, Mobile, or Web Player.'))}</span>
                        <a href="https://open.spotify.com" target="_blank" rel="noopener noreferrer" style="color:${isDark ? '#86efac' : '#15803d'};font-weight:700;white-space:nowrap;">open.spotify.com ↗</a>
                    </div>
                ` : ''}
            </div>
        `;
    }

    function updatePlaybackAreaOnly() {
        const root = document.getElementById(SPOTIFY_WINDOW_ID);
        const area = root?.querySelector('#pmsp-now-playing-area');
        if (!area) return;
        area.innerHTML = renderNowPlayingHtml();
        bindNowPlayingEvents(area);
    }

    function updateProgressTickOnly() {
        const root = document.getElementById(SPOTIFY_WINDOW_ID);
        if (!runtime.playback?.is_playing || !runtime.playback?.item) return;
        const curMs = getCurrentProgressMs();
        const durMs = Number(runtime.playback.item.duration_ms) || 0;
        if (root) {
            const curEl = root.querySelector('#pmsp-prog-cur');
            const fillEl = root.querySelector('#pmsp-prog-fill');
            if (curEl) curEl.textContent = formatDuration(curMs);
            if (fillEl && durMs > 0) {
                fillEl.style.width = `${Math.min(100, Math.round((curMs / durMs) * 100))}%`;
            }
        }
        const ui = loadUiState();
        if (ui.localRepeatUri && durMs > 5000 && curMs >= durMs - 1400) {
            triggerLocalTrackRepeat(ui.localRepeatUri);
        }
    }

    function bindNowPlayingEvents(area) {
        area.querySelector('#pmsp-btn-play')?.addEventListener('click', togglePlayPause);
        area.querySelector('#pmsp-btn-prev')?.addEventListener('click', () => stepTrack('prev'));
        area.querySelector('#pmsp-btn-next')?.addEventListener('click', () => stepTrack('next'));
        area.querySelector('#pmsp-btn-shuffle')?.addEventListener('click', toggleShuffle);
        area.querySelector('#pmsp-btn-repeat')?.addEventListener('click', cycleRepeat);
        area.querySelector('#pmsp-btn-add-current')?.addEventListener('click', () => {
            const tr = runtime.playback?.item;
            if (!tr?.uri) return;
            const target = getTargetPlaylist();
            addTrackToPlaylist(target?.id || '', tr.uri, tr.name);
        });
        area.querySelector('#pmsp-btn-refresh-dev')?.addEventListener('click', async () => {
            await loadDevices();
            await syncPlaybackState();
        });
        area.querySelector('#pmsp-device-select')?.addEventListener('change', (e) => {
            selectDevice(e.target.value);
        });
        area.querySelector('#pmsp-vol-range')?.addEventListener('change', (e) => {
            changeVolume(e.target.value);
        });
    }

    function renderSetupHtml() {
        const cfg = loadConfig();
        const suggestedUri = getDefaultRedirectUri();
        const allUris = getAllServerRedirectUris();
        const tema = obterTema();
        const isDark = !tema.isLight;
        return `
            <div class="pmsp-card" style="border-left:3px solid ${SPOTIFY_GREEN};">
                <div style="font-weight:800;font-size:12px;color:${isDark ? '#86efac' : '#15803d'};">🎧 ${escapeHtml(tUtils('Conectar sua conta Spotify', 'Connect your Spotify account'))}</div>
                <div style="font-size:10.5px;color:${tema.text || '#cbd5e1'};line-height:1.45;">
                    ${escapeHtml(tUtils(
                        'Para listar suas playlists reais e controlar o Spotify sem cortar a música ao mudar de página (requer Spotify Premium):',
                        'To load your account playlists and control Spotify without cutting playback across page loads (requires Spotify Premium):'
                    ))}
                </div>
                <div style="font-size:10.5px;color:${tema.muted || '#94a3b8'};line-height:1.45;background:${tema.surface || '#131722'};padding:7px 8px;border-radius:6px;border:1px solid ${tema.cardBorder || '#262e42'};">
                    <div>1. ${escapeHtml(tUtils('Acesse', 'Open'))} <a href="https://developer.spotify.com/dashboard" target="_blank" rel="noopener noreferrer" style="color:${isDark ? '#86efac' : '#15803d'};font-weight:700;">developer.spotify.com/dashboard ↗</a> ${escapeHtml(tUtils('e clique em Create app.', 'and click Create app.'))}</div>
                    <div>2. ${escapeHtml(tUtils('Em Redirect URIs, o Spotify exige URL exata (sem "*"), mas depois de conectado funciona em todos os servidores:', 'In Redirect URIs, Spotify requires exact URLs (no "*"), though once connected it works across all servers:'))}</div>
                    <div style="display:flex;gap:4px;margin:4px 0;">
                        <input type="text" id="pmsp-setup-uri" class="pmsp-input" value="${escapeHtml(cfg.redirectUri || suggestedUri)}" style="font-size:10px;padding:4px 6px;">
                        <button type="button" class="pmsp-btn-sec" id="pmsp-copy-uri" title="${escapeHtml(tUtils('Copiar esta URL', 'Copy this URL'))}" style="white-space:nowrap;">📋</button>
                    </div>
                    <div style="display:flex;gap:4px;margin:4px 0;">
                        <button type="button" class="pmsp-btn-sec" id="pmsp-copy-all-uris" style="flex:1;font-size:10px;padding:4px 6px;">📋 ${escapeHtml(tUtils('Copiar todos os servidores (73, 74, 75, 76, www)', 'Copy all servers (73, 74, 75, 76, www)'))}</button>
                    </div>
                    <details id="pmsp-setup-uris-all" style="margin:4px 0;">
                        <summary style="cursor:pointer;font-size:10px;color:${isDark ? '#86efac' : '#15803d'};user-select:none;">${escapeHtml(tUtils('Ver lista completa de URLs dos servidores', 'View full server URL list'))} (${allUris.length})</summary>
                        <div style="margin-top:4px;display:flex;flex-direction:column;gap:3px;">
                            ${allUris.map(u => `<div style="font-size:9.5px;word-break:break-all;padding:2px 4px;border-radius:4px;background:rgba(255,255,255,0.04);">${escapeHtml(u)}</div>`).join('')}
                        </div>
                    </details>
                    <div>3. ${escapeHtml(tUtils('Marque "Web API", copie o Client ID e cole abaixo:', 'Check "Web API", copy the Client ID, and paste below:'))}</div>
                </div>
                <label style="display:flex;flex-direction:column;gap:3px;">
                    <span style="font-size:10.5px;font-weight:700;color:${tema.text || '#cbd5e1'};">Client ID</span>
                    <input type="text" id="pmsp-setup-clientid" class="pmsp-input" placeholder="Ex: 4f1a2b3c4d5e..." value="${escapeHtml(cfg.clientId)}">
                </label>
                <button type="button" class="pmsp-btn-primary" id="pmsp-btn-connect">🔗 ${escapeHtml(tUtils('Conectar ao Spotify', 'Connect to Spotify'))}</button>
            </div>
        `;
    }

    function renderWriteScopeHintHtml() {
        if (hasPlaylistWriteScope()) return '';
        const tema = obterTema();
        const isDark = !tema.isLight;
        return `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;background:rgba(245,158,11,0.12);border:1px solid rgba(245,158,11,0.35);border-radius:6px;padding:5px 7px;font-size:10px;color:${isDark ? '#fcd34d' : '#b45309'};">
                <span>🔒 ${escapeHtml(tUtils('Reconecte 1x para liberar criar/editar playlists.', 'Reconnect once to allow playlist editing.'))}</span>
                <button type="button" class="pmsp-btn-sec" data-pmsp-reauth="1" style="padding:3px 7px;font-size:10px;white-space:nowrap;">🔄 ${escapeHtml(tUtils('Reconectar', 'Reconnect'))}</button>
            </div>
        `;
    }

    function renderPlaylistsTabHtml() {
        const tema = obterTema();
        const isDark = !tema.isLight;
        const pinned = loadPinnedIds();
        const term = runtime.playlistsFilter.trim().toLowerCase();
        const sorted = [...runtime.playlists].sort((a, b) => {
            const pa = pinned.includes(String(a.id)) ? 1 : 0;
            const pb = pinned.includes(String(b.id)) ? 1 : 0;
            if (pa !== pb) return pb - pa;
            return 0;
        });
        const filtered = term
            ? sorted.filter(p => String(p.name || '').toLowerCase().includes(term))
            : sorted;

        const rowsHtml = runtime.loadingPlaylists
            ? `<div style="text-align:center;color:${tema.muted || '#94a3b8'};padding:14px;">⏳ ${escapeHtml(tUtils('Carregando playlists...', 'Loading playlists...'))}</div>`
            : (filtered.length
                ? filtered.map(pl => {
                    const isPinned = pinned.includes(String(pl.id));
                    const totalTracks = pl.items?.total ?? pl.tracks?.total ?? 0;
                    const owner = pl.owner?.display_name || '';
                    return `
                        <div class="pmsp-row">
                            <div class="pmsp-row-info" data-open-pl="${escapeHtml(pl.id)}" style="cursor:pointer;" title="${escapeHtml(tUtils('Abrir faixas da playlist', 'View playlist tracks'))}">
                                ${coverHtml(pl.images, pl.name)}
                                <div class="pmsp-row-txt">
                                    <div class="pmsp-row-name">${isPinned ? '📌 ' : ''}${escapeHtml(pl.name)}</div>
                                    <div class="pmsp-row-sub">${fmtUtils('{n} faixas', '{n} tracks', { n: totalTracks })}${owner ? ` · ${escapeHtml(owner)}` : ''}</div>
                                </div>
                            </div>
                            <div style="display:flex;gap:4px;flex-shrink:0;">
                                <button type="button" class="pmsp-btn-sec" data-pin-pl="${escapeHtml(pl.id)}" title="${escapeHtml(tUtils('Fixar no topo', 'Pin on top'))}">${isPinned ? '★' : '☆'}</button>
                                <button type="button" class="pmsp-btn-primary" data-play-uri="${escapeHtml(pl.uri)}" style="padding:5px 8px;">▶</button>
                            </div>
                        </div>
                    `;
                }).join('')
                : `<div style="text-align:center;color:${tema.muted || '#94a3b8'};padding:12px;">${escapeHtml(tUtils('Nenhuma playlist encontrada.', 'No playlists found.'))}</div>`);

        const createFormHtml = runtime.showCreatePlaylist ? `
            <div style="background:${tema.surface || '#131722'};border:1px solid ${tema.cardBorder || '#2e3548'};border-radius:7px;padding:8px;display:flex;flex-direction:column;gap:6px;">
                <div style="font-weight:700;font-size:11px;color:${isDark ? '#86efac' : '#15803d'};">➕ ${escapeHtml(tUtils('Nova playlist', 'New playlist'))}</div>
                <input type="text" id="pmsp-new-pl-name" class="pmsp-input" placeholder="${escapeHtml(tUtils('Nome da playlist', 'Playlist name'))}" maxlength="100">
                <input type="text" id="pmsp-new-pl-desc" class="pmsp-input" placeholder="${escapeHtml(tUtils('Descrição (opcional)', 'Description (optional)'))}" maxlength="300">
                <label style="display:flex;align-items:center;gap:6px;font-size:10.5px;color:${tema.text || '#cbd5e1'};cursor:pointer;">
                    <input type="checkbox" id="pmsp-new-pl-public">
                    <span>${escapeHtml(tUtils('Playlist pública (desmarcado = privada)', 'Public playlist (unchecked = private)'))}</span>
                </label>
                <div style="display:flex;gap:6px;">
                    <button type="button" class="pmsp-btn-primary" id="pmsp-btn-create-pl" style="flex:1;">✓ ${escapeHtml(tUtils('Criar', 'Create'))}</button>
                    <button type="button" class="pmsp-btn-sec" id="pmsp-btn-cancel-create">${escapeHtml(tUtils('Cancelar', 'Cancel'))}</button>
                </div>
            </div>
        ` : '';

        return `
            <div class="pmsp-card">
                ${renderWriteScopeHintHtml()}
                <div style="display:flex;gap:5px;">
                    <input type="search" id="pmsp-pl-filter" class="pmsp-input" placeholder="🔍 ${escapeHtml(tUtils('Filtrar suas playlists...', 'Filter your playlists...'))}" value="${escapeHtml(runtime.playlistsFilter)}">
                    <button type="button" class="pmsp-btn-sec" id="pmsp-btn-toggle-create" title="${escapeHtml(tUtils('Criar nova playlist', 'Create new playlist'))}" style="white-space:nowrap;">➕ ${escapeHtml(tUtils('Nova', 'New'))}</button>
                    <button type="button" class="pmsp-btn-sec" id="pmsp-btn-reload-pl" title="${escapeHtml(tUtils('Recarregar playlists', 'Reload playlists'))}">🔄</button>
                </div>
                ${createFormHtml}
                <div class="pmsp-list">${rowsHtml}</div>
            </div>
        `;
    }

    function renderTracksTabHtml() {
        const tema = obterTema();
        const isDark = !tema.isLight;
        const pl = runtime.selectedPlaylist;
        if (!pl) {
            return `<div class="pmsp-card" style="text-align:center;color:${tema.muted || '#94a3b8'};padding:14px;">${escapeHtml(tUtils('Clique no nome de qualquer playlist na aba Playlists para ver, editar ou remover faixas.', 'Click any playlist name in Playlists to browse, edit, or remove tracks.'))}</div>`;
        }
        const editable = canEditPlaylist(pl);
        const isEditing = editable && runtime.editingPlaylistId === String(pl.id);
        const rows = runtime.loadingTracks
            ? `<div style="text-align:center;color:${tema.muted || '#94a3b8'};padding:14px;">⏳ ${escapeHtml(tUtils('Carregando faixas...', 'Loading tracks...'))}</div>`
            : (runtime.playlistTracks.length
                ? runtime.playlistTracks.map((tr, idx) => {
                    const art = Array.isArray(tr.artists) ? tr.artists.map(a => a.name).join(', ') : (tr.show?.publisher || '');
                    const imgs = tr.album?.images || tr.images || tr.show?.images;
                    return `
                        <div class="pmsp-row">
                            <div class="pmsp-row-info">
                                ${coverHtml(imgs, tr.name)}
                                <div class="pmsp-row-txt">
                                    <div class="pmsp-row-name">${idx + 1}. ${escapeHtml(tr.name)}</div>
                                    <div class="pmsp-row-sub">${escapeHtml(art)} · ${formatDuration(tr.duration_ms)}</div>
                                </div>
                            </div>
                            <div style="display:flex;gap:4px;flex-shrink:0;">
                                <button type="button" class="pmsp-btn-primary" data-play-pl-ctx="${escapeHtml(pl.uri)}" data-play-offset="${idx}" style="padding:5px 8px;">▶</button>
                                ${editable ? `<button type="button" class="pmsp-btn-sec" data-del-track-uri="${escapeHtml(tr.uri)}" title="${escapeHtml(tUtils('Remover da playlist', 'Remove from playlist'))}" style="padding:5px 7px;border-color:#7f1d1d;color:${isDark ? '#fecaca' : '#b91c1c'};">✕</button>` : ''}
                            </div>
                        </div>
                    `;
                }).join('')
                : `<div style="text-align:center;color:${runtime.tracksError ? (isDark ? '#fca5a5' : '#b91c1c') : (tema.muted || '#94a3b8')};padding:12px;line-height:1.4;">${escapeHtml(runtime.tracksError || tUtils('Lista vazia ou indisponível.', 'Empty or unavailable track list.'))}</div>`);

        const editFormHtml = isEditing ? `
            <div style="background:${tema.surface || '#131722'};border:1px solid ${tema.cardBorder || '#2e3548'};border-radius:7px;padding:8px;display:flex;flex-direction:column;gap:6px;">
                <input type="text" id="pmsp-edit-pl-name" class="pmsp-input" value="${escapeHtml(pl.name || '')}" placeholder="${escapeHtml(tUtils('Nome da playlist', 'Playlist name'))}" maxlength="100">
                <input type="text" id="pmsp-edit-pl-desc" class="pmsp-input" value="${escapeHtml(pl.description || '')}" placeholder="${escapeHtml(tUtils('Descrição (opcional)', 'Description (optional)'))}" maxlength="300">
                <label style="display:flex;align-items:center;gap:6px;font-size:10.5px;color:${tema.text || '#cbd5e1'};cursor:pointer;">
                    <input type="checkbox" id="pmsp-edit-pl-public" ${pl.public ? 'checked' : ''}>
                    <span>${escapeHtml(tUtils('Playlist pública', 'Public playlist'))}</span>
                </label>
                <div style="display:flex;gap:6px;">
                    <button type="button" class="pmsp-btn-primary" id="pmsp-btn-save-pl-edit" style="flex:1;">✓ ${escapeHtml(tUtils('Salvar', 'Save'))}</button>
                    <button type="button" class="pmsp-btn-sec" id="pmsp-btn-cancel-edit-pl">${escapeHtml(tUtils('Cancelar', 'Cancel'))}</button>
                </div>
            </div>
        ` : '';

        return `
            <div class="pmsp-card">
                ${editable ? renderWriteScopeHintHtml() : ''}
                <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                    <strong style="font-size:11.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">📀 ${escapeHtml(pl.name)}</strong>
                    <div style="display:flex;gap:4px;flex-shrink:0;">
                        ${editable ? `<button type="button" class="pmsp-btn-sec" id="pmsp-btn-toggle-edit-pl" title="${escapeHtml(tUtils('Editar nome/descrição', 'Edit details'))}" style="padding:4px 7px;">✏️</button>` : ''}
                        ${editable ? `<button type="button" class="pmsp-btn-sec" id="pmsp-btn-goto-search" title="${escapeHtml(tUtils('Buscar músicas para adicionar nesta playlist', 'Search tracks to add to this playlist'))}" style="padding:4px 7px;">➕</button>` : ''}
                        <button type="button" class="pmsp-btn-primary" data-play-uri="${escapeHtml(pl.uri)}" style="padding:4px 8px;">▶ ${escapeHtml(tUtils('Tocar tudo', 'Play all'))}</button>
                    </div>
                </div>
                ${editFormHtml}
                <div class="pmsp-list">${rows}</div>
            </div>
        `;
    }

    function renderSearchTabHtml() {
        const tema = obterTema();
        const editable = getEditablePlaylists();
        const target = getTargetPlaylist();
        const targetOpts = editable.length
            ? editable.map(pl => `<option value="${escapeHtml(pl.id)}" ${target && String(pl.id) === String(target.id) ? 'selected' : ''}>${escapeHtml(pl.name)}</option>`).join('')
            : `<option value="">${escapeHtml(tUtils('Nenhuma playlist editável carregada', 'No editable playlists loaded'))}</option>`;

        const rows = runtime.loadingSearch
            ? `<div style="text-align:center;color:${tema.muted || '#94a3b8'};padding:14px;">⏳ ${escapeHtml(tUtils('Buscando...', 'Searching...'))}</div>`
            : (runtime.searchResults.length
                ? runtime.searchResults.map(res => {
                    if (res.kind === 'playlist') {
                        const pl = res.item;
                        return `
                            <div class="pmsp-row">
                                <div class="pmsp-row-info" data-open-pl="${escapeHtml(pl.id)}" style="cursor:pointer;">
                                    ${coverHtml(pl.images, pl.name)}
                                    <div class="pmsp-row-txt">
                                        <div class="pmsp-row-name">📂 ${escapeHtml(pl.name)}</div>
                                        <div class="pmsp-row-sub">${escapeHtml(tUtils('Playlist', 'Playlist'))} · ${escapeHtml(pl.owner?.display_name || '')}</div>
                                    </div>
                                </div>
                                <button type="button" class="pmsp-btn-primary" data-play-uri="${escapeHtml(pl.uri)}" style="padding:5px 8px;">▶</button>
                            </div>
                        `;
                    }
                    const tr = res.item;
                    const art = Array.isArray(tr.artists) ? tr.artists.map(a => a.name).join(', ') : '';
                    return `
                        <div class="pmsp-row">
                            <div class="pmsp-row-info">
                                ${coverHtml(tr.album?.images, tr.name)}
                                <div class="pmsp-row-txt">
                                    <div class="pmsp-row-name">🎵 ${escapeHtml(tr.name)}</div>
                                    <div class="pmsp-row-sub">${escapeHtml(art)} · ${formatDuration(tr.duration_ms)}</div>
                                </div>
                            </div>
                            <div style="display:flex;gap:4px;flex-shrink:0;">
                                <button type="button" class="pmsp-btn-sec" data-add-track-uri="${escapeHtml(tr.uri)}" data-add-track-name="${escapeHtml(tr.name)}" title="${escapeHtml(tUtils('Adicionar à playlist selecionada acima', 'Add to playlist selected above'))}" style="padding:5px 7px;">➕</button>
                                <button type="button" class="pmsp-btn-primary" data-play-track="${escapeHtml(tr.uri)}" style="padding:5px 8px;">▶</button>
                            </div>
                        </div>
                    `;
                }).join('')
                : `<div style="text-align:center;color:${tema.muted || '#94a3b8'};padding:12px;">${escapeHtml(tUtils('Digite o nome de uma música, artista ou playlist.', 'Type a song, artist, or playlist name.'))}</div>`);

        return `
            <div class="pmsp-card">
                ${renderWriteScopeHintHtml()}
                <div style="display:flex;gap:5px;">
                    <input type="search" id="pmsp-search-input" class="pmsp-input" placeholder="🔍 ${escapeHtml(tUtils('Buscar no Spotify...', 'Search Spotify...'))}" value="${escapeHtml(runtime.searchQuery)}">
                    <button type="button" class="pmsp-btn-primary" id="pmsp-btn-search">${escapeHtml(tUtils('Ir', 'Go'))}</button>
                </div>
                <div style="display:flex;align-items:center;gap:6px;font-size:10.5px;color:${tema.muted || '#94a3b8'};">
                    <span style="white-space:nowrap;">➕ ${escapeHtml(tUtils('Salvar em:', 'Save to:'))}</span>
                    <select id="pmsp-target-pl" class="pmsp-input" style="padding:4px 6px;font-size:10.5px;">${targetOpts}</select>
                </div>
                <div class="pmsp-list">${rows}</div>
            </div>
        `;
    }

    function renderConfigTabHtml() {
        const tema = obterTema();
        const isDark = !tema.isLight;
        const cfg = loadConfig();
        const prof = runtime.profile;
        const isFree = prof && prof.product && String(prof.product).toLowerCase() !== 'premium';
        const writeOk = hasPlaylistWriteScope();
        return `
            <div class="pmsp-card">
                <div style="font-weight:700;font-size:11.5px;">👤 ${escapeHtml(prof?.display_name || tUtils('Conta conectada', 'Connected account'))} ${prof?.product ? `<span style="color:${isFree ? (isDark ? '#fca5a5' : '#b91c1c') : (isDark ? '#86efac' : '#15803d')};">(${escapeHtml(prof.product)})</span>` : ''}</div>
                ${isFree ? `<div style="font-size:10px;color:${isDark ? '#fca5a5' : '#b91c1c'};">⚠️ ${escapeHtml(tUtils('Sua conta parece ser Free. O controle remoto via API exige Spotify Premium.', 'Your account appears to be Free. Remote playback control requires Spotify Premium.'))}</div>` : ''}
                <div style="font-size:10px;color:${writeOk ? (isDark ? '#86efac' : '#15803d') : (isDark ? '#fcd34d' : '#b45309')};">${writeOk ? `✓ ${escapeHtml(tUtils('Permissão para criar/editar playlists ativa.', 'Playlist write permission active.'))}` : `🔒 ${escapeHtml(tUtils('Reconecte para liberar criar/editar playlists.', 'Reconnect to authorize playlist editing.'))}`}</div>
                <div style="font-size:10px;color:${tema.muted || '#94a3b8'};word-break:break-all;">Client ID: ${escapeHtml(cfg.clientId || '—')}</div>
                <div style="font-size:10px;color:${tema.muted || '#94a3b8'};word-break:break-all;">Redirect URI: ${escapeHtml(cfg.redirectUri || '—')}</div>
                <div style="display:flex;gap:6px;margin-top:4px;">
                    <button type="button" class="pmsp-btn-sec" id="pmsp-btn-reconnect" style="flex:1;">🔄 ${escapeHtml(tUtils('Reconectar', 'Reconnect'))}</button>
                    <button type="button" class="pmsp-btn-sec" id="pmsp-btn-logout" style="flex:1;border-color:#7f1d1d;color:${isDark ? '#fecaca' : '#b91c1c'};">🔌 ${escapeHtml(tUtils('Desconectar', 'Disconnect'))}</button>
                </div>
            </div>
        `;
    }

    function bindListButtons(scopeEl) {
        scopeEl.querySelectorAll('[data-play-uri]').forEach(btn => {
            btn.addEventListener('click', () => {
                playContextOrTrack({ context_uri: btn.getAttribute('data-play-uri') });
            });
        });
        scopeEl.querySelectorAll('[data-play-track]').forEach(btn => {
            btn.addEventListener('click', () => {
                playContextOrTrack({ uris: [btn.getAttribute('data-play-track')] });
            });
        });
        scopeEl.querySelectorAll('[data-play-pl-ctx]').forEach(btn => {
            btn.addEventListener('click', () => {
                const uri = btn.getAttribute('data-play-pl-ctx');
                const offset = parseInt(btn.getAttribute('data-play-offset') || '0', 10) || 0;
                playContextOrTrack({ context_uri: uri, offset: { position: offset } });
            });
        });
        scopeEl.querySelectorAll('[data-add-track-uri]').forEach(btn => {
            btn.addEventListener('click', () => {
                const uri = btn.getAttribute('data-add-track-uri');
                const name = btn.getAttribute('data-add-track-name') || '';
                const target = getTargetPlaylist();
                addTrackToPlaylist(target?.id || '', uri, name);
            });
        });
        scopeEl.querySelectorAll('[data-del-track-uri]').forEach(btn => {
            btn.addEventListener('click', () => {
                const uri = btn.getAttribute('data-del-track-uri');
                const pid = String(runtime.selectedPlaylist?.id || '');
                removeTrackFromPlaylist(pid, uri);
            });
        });
        scopeEl.querySelectorAll('[data-pin-pl]').forEach(btn => {
            btn.addEventListener('click', () => {
                togglePinnedId(btn.getAttribute('data-pin-pl'));
                renderPanelContent();
            });
        });
        scopeEl.querySelectorAll('[data-open-pl]').forEach(row => {
            row.addEventListener('click', () => {
                const pid = row.getAttribute('data-open-pl');
                const pl = runtime.playlists.find(p => String(p.id) === String(pid))
                    || runtime.searchResults.find(r => r.kind === 'playlist' && String(r.item.id) === String(pid))?.item;
                if (pl) openPlaylistTracks(pl);
            });
        });
    }

    function renderPanelContent() {
        const root = document.getElementById(SPOTIFY_WINDOW_ID);
        if (!root) return;
        const ui = loadUiState();
        const tema = obterTema();
        const isDark = !tema.isLight;
        const bodyEl = root.querySelector('.pmsp-body');
        if (!bodyEl) return;
        bodyEl.style.display = ui.minimized ? 'none' : 'flex';

        const footerEl = root.querySelector('.pmsp-footer');
        if (footerEl) footerEl.textContent = tUtils('Criado por Arcilio', 'Created by Arcilio');

        const auth = loadAuth();
        if (!auth?.access_token) {
            bodyEl.innerHTML = `
                ${renderSetupHtml()}
                <div id="pmsp-status-line" style="font-size:10.5px;display:${runtime.statusMsg ? 'block' : 'none'};color:${runtime.statusIsErr ? (isDark ? '#fca5a5' : '#b91c1c') : (isDark ? '#86efac' : '#15803d')};">${escapeHtml(runtime.statusMsg)}</div>
            `;
            bodyEl.querySelector('#pmsp-copy-uri')?.addEventListener('click', () => {
                const inp = bodyEl.querySelector('#pmsp-setup-uri');
                const val = String(inp?.value || getDefaultRedirectUri()).trim();
                saveConfig({ redirectUri: val });
                try { navigator.clipboard?.writeText(val); } catch (_) {}
                setStatus(tUtils('Redirect URI copiada!', 'Redirect URI copied!'), false);
            });
            bodyEl.querySelector('#pmsp-copy-all-uris')?.addEventListener('click', () => {
                const all = getAllServerRedirectUris();
                const txt = all.join('\n');
                try { navigator.clipboard?.writeText(txt); } catch (_) {}
                setStatus(fmtUtils('{n} Redirect URIs copiadas! Adicione todas no app do Spotify.', '{n} Redirect URIs copied! Add all of them in your Spotify app.', { n: all.length }), false);
            });
            bodyEl.querySelector('#pmsp-btn-connect')?.addEventListener('click', () => {
                const cid = String(bodyEl.querySelector('#pmsp-setup-clientid')?.value || '').trim();
                const ruri = String(bodyEl.querySelector('#pmsp-setup-uri')?.value || getDefaultRedirectUri()).trim();
                saveConfig({ clientId: cid, redirectUri: ruri });
                startSpotifyLogin();
            });
            return;
        }

        let tabHtml = '';
        if (ui.tab === 'playlists') tabHtml = renderPlaylistsTabHtml();
        else if (ui.tab === 'tracks') tabHtml = renderTracksTabHtml();
        else if (ui.tab === 'search') tabHtml = renderSearchTabHtml();
        else tabHtml = renderConfigTabHtml();

        bodyEl.innerHTML = `
            <div id="pmsp-now-playing-area">${renderNowPlayingHtml()}</div>
            <div class="pmsp-tabs">
                <button type="button" class="pmsp-tab ${ui.tab === 'playlists' ? 'active' : ''}" data-pmsp-tab="playlists">🎵 ${escapeHtml(tUtils('Playlists', 'Playlists'))}</button>
                <button type="button" class="pmsp-tab ${ui.tab === 'tracks' ? 'active' : ''}" data-pmsp-tab="tracks">📀 ${escapeHtml(tUtils('Faixas', 'Tracks'))}</button>
                <button type="button" class="pmsp-tab ${ui.tab === 'search' ? 'active' : ''}" data-pmsp-tab="search">🔍 ${escapeHtml(tUtils('Buscar', 'Search'))}</button>
                <button type="button" class="pmsp-tab ${ui.tab === 'config' ? 'active' : ''}" data-pmsp-tab="config">⚙️ ${escapeHtml(tUtils('Conta', 'Account'))}</button>
            </div>
            <div id="pmsp-tab-content">${tabHtml}</div>
            <div id="pmsp-status-line" style="font-size:10.5px;display:${runtime.statusMsg ? 'block' : 'none'};color:${runtime.statusIsErr ? (isDark ? '#fca5a5' : '#b91c1c') : (isDark ? '#86efac' : '#15803d')};">${escapeHtml(runtime.statusMsg)}</div>
        `;

        bindNowPlayingEvents(bodyEl.querySelector('#pmsp-now-playing-area'));

        bodyEl.querySelectorAll('[data-pmsp-tab]').forEach(btn => {
            btn.addEventListener('click', () => {
                saveUiState({ tab: btn.getAttribute('data-pmsp-tab') });
                renderPanelContent();
            });
        });

        bodyEl.querySelector('#pmsp-pl-filter')?.addEventListener('input', (e) => {
            runtime.playlistsFilter = e.target.value;
            const listWrap = bodyEl.querySelector('#pmsp-tab-content .pmsp-list');
            if (!listWrap) return;
            const tmp = document.createElement('div');
            tmp.innerHTML = renderPlaylistsTabHtml();
            const novoList = tmp.querySelector('.pmsp-list');
            if (novoList) {
                listWrap.replaceWith(novoList);
                bindListButtons(bodyEl);
            }
        });

        bodyEl.querySelector('#pmsp-btn-reload-pl')?.addEventListener('click', loadAllPlaylists);
        bodyEl.querySelector('#pmsp-btn-toggle-create')?.addEventListener('click', () => {
            runtime.showCreatePlaylist = !runtime.showCreatePlaylist;
            renderPanelContent();
        });
        bodyEl.querySelector('#pmsp-btn-cancel-create')?.addEventListener('click', () => {
            runtime.showCreatePlaylist = false;
            renderPanelContent();
        });
        bodyEl.querySelector('#pmsp-btn-create-pl')?.addEventListener('click', () => {
            createNewPlaylist(
                bodyEl.querySelector('#pmsp-new-pl-name')?.value || '',
                bodyEl.querySelector('#pmsp-new-pl-desc')?.value || '',
                Boolean(bodyEl.querySelector('#pmsp-new-pl-public')?.checked)
            );
        });

        bodyEl.querySelector('#pmsp-btn-toggle-edit-pl')?.addEventListener('click', () => {
            const pid = String(runtime.selectedPlaylist?.id || '');
            runtime.editingPlaylistId = runtime.editingPlaylistId === pid ? '' : pid;
            renderPanelContent();
        });
        bodyEl.querySelector('#pmsp-btn-cancel-edit-pl')?.addEventListener('click', () => {
            runtime.editingPlaylistId = '';
            renderPanelContent();
        });
        bodyEl.querySelector('#pmsp-btn-save-pl-edit')?.addEventListener('click', () => {
            const pid = String(runtime.selectedPlaylist?.id || '');
            if (!pid) return;
            updatePlaylistDetails(pid, {
                name: bodyEl.querySelector('#pmsp-edit-pl-name')?.value || '',
                description: bodyEl.querySelector('#pmsp-edit-pl-desc')?.value || '',
                isPublic: Boolean(bodyEl.querySelector('#pmsp-edit-pl-public')?.checked)
            });
        });
        bodyEl.querySelector('#pmsp-btn-goto-search')?.addEventListener('click', () => {
            if (runtime.selectedPlaylist?.id) {
                runtime.targetPlaylistId = String(runtime.selectedPlaylist.id);
            }
            saveUiState({ tab: 'search' });
            renderPanelContent();
        });

        bodyEl.querySelector('#pmsp-target-pl')?.addEventListener('change', (e) => {
            runtime.targetPlaylistId = String(e.target.value || '');
        });

        bodyEl.querySelectorAll('[data-pmsp-reauth]').forEach(btn => {
            btn.addEventListener('click', startSpotifyLogin);
        });

        bodyEl.querySelector('#pmsp-btn-search')?.addEventListener('click', () => {
            runSearch(bodyEl.querySelector('#pmsp-search-input')?.value || '');
        });
        bodyEl.querySelector('#pmsp-search-input')?.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                runSearch(e.target.value);
            }
        });

        bodyEl.querySelector('#pmsp-btn-reconnect')?.addEventListener('click', startSpotifyLogin);
        bodyEl.querySelector('#pmsp-btn-logout')?.addEventListener('click', () => {
            saveAuth(null);
            runtime.profile = null;
            runtime.playback = null;
            runtime.playlists = [];
            setStatus(tUtils('Conta Spotify desconectada.', 'Spotify account disconnected.'), false);
            renderPanelContent();
        });

        bindListButtons(bodyEl);
    }

    function startPollingTimers() {
        stopPollingTimers();
        runtime.tickTimer = setInterval(updateProgressTickOnly, 1000);
        runtime.pollTimer = setInterval(() => {
            if (!document.hidden && estaAberto() && loadAuth()?.access_token) {
                syncPlaybackState();
            }
        }, 8000);
    }

    function stopPollingTimers() {
        if (runtime.tickTimer) {
            clearInterval(runtime.tickTimer);
            runtime.tickTimer = null;
        }
        if (runtime.pollTimer) {
            clearInterval(runtime.pollTimer);
            runtime.pollTimer = null;
        }
    }

    function mountPanel() {
        injectOrUpdateStyles();
        const ui = loadUiState();

        if (document.getElementById(SPOTIFY_WINDOW_ID)) {
            renderPanelContent();
            return;
        }

        const root = document.createElement('div');
        root.id = SPOTIFY_WINDOW_ID;
        if (typeof ui.posTop === 'number' && typeof ui.posLeft === 'number') {
            root.style.bottom = 'auto';
            root.style.right = 'auto';
            root.style.top = `${Math.max(6, Math.min(window.innerHeight - 60, ui.posTop))}px`;
            root.style.left = `${Math.max(6, Math.min(window.innerWidth - 120, ui.posLeft))}px`;
        }

        root.innerHTML = `
            <div class="pmsp-hdr">
                <div class="pmsp-title-wrap">
                    <span class="pmsp-badge-dot">${spotifyLogoSvg(14)}</span>
                    <strong style="font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Spotify Player</strong>
                </div>
                <div class="pmsp-hdr-btns">
                    <button type="button" class="pmsp-icon-btn" id="pmsp-btn-min">${ui.minimized ? '+' : '−'}</button>
                    <button type="button" class="pmsp-icon-btn" id="pmsp-btn-close">×</button>
                </div>
            </div>
            <div class="pmsp-body"></div>
            <div class="pmsp-footer">${escapeHtml(tUtils('Criado por Arcilio', 'Created by Arcilio'))}</div>
        `;

        (document.body || document.documentElement).appendChild(root);

        root.querySelector('#pmsp-btn-min')?.addEventListener('click', () => {
            const cur = loadUiState();
            const nextMin = !cur.minimized;
            saveUiState({ minimized: nextMin });
            const btnM = root.querySelector('#pmsp-btn-min');
            if (btnM) btnM.textContent = nextMin ? '+' : '−';
            renderPanelContent();
        });

        root.querySelector('#pmsp-btn-close')?.addEventListener('click', () => {
            fechar();
        });

        const hdr = root.querySelector('.pmsp-hdr');
        if (hdr) {
            hdr.addEventListener('mousedown', e => {
                if (e.target?.closest?.('button')) return;
                const rect = root.getBoundingClientRect();
                root.style.bottom = 'auto';
                root.style.right = 'auto';
                root.style.left = `${rect.left}px`;
                root.style.top = `${rect.top}px`;
                const sx = e.clientX;
                const sy = e.clientY;
                const ol = rect.left;
                const ot = rect.top;
                const onMove = (ev) => {
                    const nl = Math.max(4, Math.min(window.innerWidth - rect.width - 4, ol + ev.clientX - sx));
                    const nt = Math.max(4, Math.min(window.innerHeight - 40, ot + ev.clientY - sy));
                    root.style.left = `${nl}px`;
                    root.style.top = `${nt}px`;
                };
                const onUp = () => {
                    document.removeEventListener('mousemove', onMove);
                    document.removeEventListener('mouseup', onUp);
                    const r2 = root.getBoundingClientRect();
                    saveUiState({ posLeft: Math.round(r2.left), posTop: Math.round(r2.top) });
                };
                document.addEventListener('mousemove', onMove);
                document.addEventListener('mouseup', onUp);
            });
        }

        renderPanelContent();
        startPollingTimers();
    }

    function estaAberto() {
        return Boolean(document.getElementById(SPOTIFY_WINDOW_ID));
    }

    function abrir(opts = {}) {
        if (opts && opts.tema) temaAtual = opts.tema;
        saveUiState({ open: true, minimized: false });
        mountPanel();
        if (loadAuth()?.access_token) {
            bootstrapConnectedData();
        }
    }

    function fechar() {
        saveUiState({ open: false });
        stopPollingTimers();
        const prev = document.getElementById(SPOTIFY_WINDOW_ID);
        if (prev && prev.parentNode) {
            prev.parentNode.removeChild(prev);
        }
    }

    function alternar(opts = {}) {
        if (estaAberto()) {
            fechar();
            return false;
        }
        abrir(opts);
        return true;
    }

    function setTema(tema) {
        if (tema) temaAtual = tema;
        if (estaAberto()) {
            injectOrUpdateStyles();
            renderPanelContent();
        }
    }

    function setIdioma() {
        if (estaAberto()) {
            renderPanelContent();
        }
    }

    async function init() {
        registrarProvedorBackup('spotify-player', {
            exportData: () => ({
                config: loadConfig(),
                pinned: loadPinnedIds()
            }),
            importData: (dados) => {
                if (!dados || typeof dados !== 'object') return;
                if (dados.config && typeof dados.config === 'object') {
                    saveConfig(dados.config);
                }
                if (Array.isArray(dados.pinned)) {
                    storeSet(KEYS.PINNED, dados.pinned.map(String));
                }
                if (estaAberto()) renderPanelContent();
            }
        });

        await handleOAuthCallbackIfPresent();
        const ui = loadUiState();
        if (ui.open) {
            abrir({ tema: obterTema() });
        }
    }

    return {
        id: SPOTIFY_WINDOW_ID,
        init,
        abrir,
        fechar,
        alternar,
        estaAberto,
        setTema,
        setIdioma
    };
})();
