const QUEUE_GATE_STORAGE_KEY = 'pm_utils_global_req_gate_v1';
const DEFAULT_MIN_GAP_MS = 850;
const DEFAULT_JITTER_MS = 160;
const MAX_BACKOFF_MS = 30000;

function sleepQueue(ms) {
    return new Promise(resolve => setTimeout(resolve, Math.max(0, ms)));
}

function obterHostQueue() {
    if (typeof unsafeWindow !== 'undefined' && unsafeWindow) return unsafeWindow;
    if (typeof window !== 'undefined' && window) return window;
    return globalThis;
}

function lerGateStorage() {
    try {
        if (typeof localStorage === 'undefined') return { lastAt: 0, backoffUntil: 0, streak: 0 };
        const raw = localStorage.getItem(QUEUE_GATE_STORAGE_KEY);
        if (!raw) return { lastAt: 0, backoffUntil: 0, streak: 0 };
        const parsed = JSON.parse(raw);
        return {
            lastAt: Number(parsed?.lastAt || 0),
            backoffUntil: Number(parsed?.backoffUntil || 0),
            streak: Number(parsed?.streak || 0)
        };
    } catch (_) {
        return { lastAt: 0, backoffUntil: 0, streak: 0 };
    }
}

function salvarGateStorage(gate) {
    try {
        if (typeof localStorage === 'undefined') return;
        localStorage.setItem(QUEUE_GATE_STORAGE_KEY, JSON.stringify({
            lastAt: Number(gate.lastAt || 0),
            backoffUntil: Number(gate.backoffUntil || 0),
            streak: Number(gate.streak || 0)
        }));
    } catch (_) {}
}

/**
 * Retorna a instância singleton da fila global de requisições no host compartilhado
 * para evitar rajadas simultâneas entre Núcleo e Complementos.
 */
export function obterFilaGlobalRequisicoes() {
    const host = obterHostQueue();
    if (!host.__pmUtilsGlobalReqQueue) {
        const state = {
            tail: Promise.resolve(),
            pending: 0,
            lastRequestAt: 0,
            backoffUntil: 0,
            backoffStreak: 0
        };

        const enqueue = async (fn, opts = {}) => {
            const minGapMs = Math.max(200, Number(opts.minGapMs ?? DEFAULT_MIN_GAP_MS) || DEFAULT_MIN_GAP_MS);
            const jitterMs = Math.max(0, Number(opts.jitterMs ?? DEFAULT_JITTER_MS) || 0);
            state.pending += 1;

            const runTask = async () => {
                try {
                    const ext = lerGateStorage();
                    const now = Date.now();
                    const refLast = Math.max(state.lastRequestAt, ext.lastAt);
                    const refBackoff = Math.max(state.backoffUntil, ext.backoffUntil);
                    const jitter = jitterMs > 0 ? Math.floor(Math.random() * jitterMs) : 0;
                    const prontoGap = refLast + minGapMs + jitter;
                    const prontoTotal = Math.max(prontoGap, refBackoff);

                    if (prontoTotal > now) {
                        await sleepQueue(prontoTotal - now);
                    }

                    const startAt = Date.now();
                    state.lastRequestAt = startAt;
                    salvarGateStorage({ lastAt: startAt, backoffUntil: state.backoffUntil, streak: state.backoffStreak });

                    const res = await fn();
                    const endAt = Date.now();
                    state.lastRequestAt = endAt;
                    salvarGateStorage({ lastAt: endAt, backoffUntil: state.backoffUntil, streak: state.backoffStreak });
                    return res;
                } finally {
                    state.pending = Math.max(0, state.pending - 1);
                }
            };

            const next = state.tail.then(runTask, runTask);
            state.tail = next.catch(() => {});
            return next;
        };

        const registerBackoff = (msHint = 0) => {
            const nextStreak = Math.min(4, state.backoffStreak + 1);
            state.backoffStreak = nextStreak;
            const autoMs = Math.min(MAX_BACKOFF_MS, 3500 * Math.pow(2, nextStreak - 1));
            const waitMs = Math.max(autoMs, Number(msHint || 0));
            const until = Date.now() + waitMs;
            state.backoffUntil = Math.max(state.backoffUntil, until);
            salvarGateStorage({ lastAt: state.lastRequestAt, backoffUntil: state.backoffUntil, streak: nextStreak });
            return waitMs;
        };

        const resetBackoff = () => {
            if (state.backoffStreak > 0 || state.backoffUntil > 0) {
                state.backoffStreak = 0;
                state.backoffUntil = 0;
                salvarGateStorage({ lastAt: state.lastRequestAt, backoffUntil: 0, streak: 0 });
            }
        };

        host.__pmUtilsGlobalReqQueue = {
            enqueue,
            registerBackoff,
            resetBackoff,
            getStats: () => ({
                pending: state.pending,
                lastRequestAt: state.lastRequestAt,
                backoffUntil: state.backoffUntil,
                backoffStreak: state.backoffStreak
            })
        };
    }
    return host.__pmUtilsGlobalReqQueue;
}

/**
 * Agenda uma função assíncrona na fila global compartilhada.
 */
export function agendarNaFilaGlobal(fn, opcoes = {}) {
    if (typeof fn !== 'function') return Promise.resolve();
    const q = obterFilaGlobalRequisicoes();
    return q.enqueue(fn, opcoes);
}

/**
 * Executa fetch respeitando a fila global compartilhada e tratando backoff em 429/503.
 */
export async function fetchComFilaGlobal(url, fetchOpts = {}, opcoesFila = {}) {
    const q = obterFilaGlobalRequisicoes();
    const method = String(fetchOpts?.method || 'GET').toUpperCase();
    const podeRepetir = opcoesFila.retryOnRateLimit !== undefined ? Boolean(opcoesFila.retryOnRateLimit) : method === 'GET';

    const executarUma = () => q.enqueue(async () => {
        const res = await fetch(url, { credentials: 'include', ...fetchOpts });
        if (res.status === 429 || res.status === 503) {
            const retryAfterRaw = res.headers?.get?.('Retry-After');
            const retryAfterSec = retryAfterRaw && /^\d+$/.test(String(retryAfterRaw).trim()) ? parseInt(retryAfterRaw, 10) : 0;
            q.registerBackoff(retryAfterSec > 0 ? retryAfterSec * 1000 : 0);
        } else if (res.ok) {
            q.resetBackoff();
        }
        return res;
    }, opcoesFila);

    const primeira = await executarUma();
    if ((primeira.status === 429 || primeira.status === 503) && podeRepetir) {
        return executarUma();
    }
    return primeira;
}
