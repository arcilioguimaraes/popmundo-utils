import { lerStorage, salvarStorage } from '../core/storage.js';
import { tUtils, fmtUtils, lerIdiomaUtils } from '../core/i18n.js';
import { lerTemaUtils } from '../core/theme.js';
import { criarBadgeIconeModulo } from '../core/window.js';

export const MONITOR_WINDOW_ID = 'popmundo-modulo-monitor';
export const STORAGE_KEY_MONITOR_ABERTO = 'pm_utils_monitor_aberto_v1';
export const STORAGE_KEY_MONITOR_SNAPSHOT = 'pm_utils_monitor_snapshot_v1';
export const STORAGE_KEY_MONITOR_SONGS_CACHE = 'pm_utils_monitor_songs_cache_v1';
export const STORAGE_KEY_MONITOR_CALENDAR = 'pm_utils_monitor_calendar_v1';
export const STORAGE_KEY_MONITOR_CALENDAR_DISMISSED = 'pm_utils_monitor_calendar_dismissed_v1';

const MONITOR_STYLES_ID = 'pm-utils-monitor-styles';
const CALENDAR_BANNER_ID = 'pm-monitor-calendar-ingame-alert';
const HEALTH_MOOD_THRESHOLD = 80;
const BH_COOLDOWN_DAYS = 60;
const MAX_DIARY_PAGES = 2;
const MAX_SONGS_UNCACHED_PER_CHAR = 15;
const SAFE_REQ_MIN_MS = 950;
const SAFE_REQ_MAX_MS = 1300;
const CALENDAR_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const FRANK_DAY_NUMBER = 27;
const CALENDAR_GAME_URL = '/World/Popmundo.aspx/City/Calendar';

const RE_DIARY_BORED = /saco\s*\.{0,3}\s*focar\s+no\s+mesmo\s+objetivo\s+de\s+carreira\s+todo\s+o\s+tempo\s+[eé]\s+realmente\s+chato|sigh\s*\.{0,3}\s*focusing\s+on\s+the\s+same\s+career\s+goal\s+all\s+the\s+time\s+is\s+really\s+boring/i;
const RE_DIARY_COMPOSITION_PT = /acho\s+que\s+n[ãa]o\s+tenho\s+mais\s+o\s+que\s+acrescentar\s+a\s+(.+?)\.?$/i;
const RE_DIARY_COMPOSITION_EN = /i\s+don['’]?t\s+think\s+(?:there\s+is\s+anything\s+left\s+(?:for\s+me\s+)?to\s+add|i\s+can\s+add\s+anything\s+(?:more|else))\s+to\s+(.+?)\.?$/i;
const RE_DIARY_EXPERT_PT = /agora\s+sou\s+expert\s+em\s+(.+?)\s+e\s+n[ãa]o\s+preciso\s+mais\s+estudar\s+isto/i;
const RE_DIARY_EXPERT_EN = /i\s+am\s+now\s+(?:an\s+)?expert\s+in\s+(.+?)\s+and\s+(?:don['’]?t|do\s+not)\s+need\s+to\s+study\s+(?:this|it)\s+anymore/i;
const RE_DIARY_FOCUS_CHANGE_PT = /acho\s+que\s+a\s+melhor\s+coisa\s+para\s+a?\s*minha\s+carreira\s+agora\s+[eé]\s+focar\s+(?:em|no|na)\s+(.+?)(?:\s+por\s+um\s+tempo)?\.?$/i;
const RE_DIARY_FOCUS_CHANGE_EN = /i\s+think\s+the\s+best\s+thing\s+for\s+my\s+career\s+right\s+now\s+is\s+to\s+focus\s+on\s+(.+?)(?:\s+for\s+a\s+while)?\.?$/i;
const RE_DIARY_SKILL_STUDY_PT = /decidi\s+estudar\s+para\s+aprimorar\s+minhas?\s+habilidades?\s+em\s+(.+?)\.?$/i;
const RE_DIARY_SKILL_STUDY_EN = /(?:i\s+)?decided\s+to\s+study\s+to\s+improve\s+my\s+skills?\s+in\s+(.+?)\.?$/i;

function limparTexto(str) {
    return String(str || '').replace(/\s+/g, ' ').trim();
}

function escaparHtml(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function limparNomeChar(nome) {
    return String(nome || '')
        .replace(/\s*\(\d+\s+(?:new|unread|nova|novas)\s+(?:message|messages|mensagem|mensagens)\)\s*$/i, '')
        .replace(/\s+/g, ' ')
        .trim();
}

function normalizarComparacao(nome) {
    let txt = limparNomeChar(nome).toLowerCase();
    try {
        txt = txt.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    } catch (_) { /* ignore */ }
    return txt.replace(/[^a-z0-9]+/g, ' ').trim();
}

function ehOpcaoSelecaoPersonagem(nome) {
    const limpo = limparNomeChar(nome);
    return /^(?:ir\s+para\s+a?\s*p[áa]gina\s+de\s+sele[çc][ãa]o\s+de\s+personagem|go\s+to\s+(?:the\s+)?character\s+selection\s+page|sele[çc][ãa]o\s+de\s+personagem|escolher\s+personagem|choose\s+(?:a\s+)?character|select\s+character)/i.test(limpo);
}

/**
 * Converte data e hora de uma entrada do Diário para timestamp UTC comparável.
 * Mantém `hasDate: false` quando não há cabeçalho de data válido na página.
 */
export function parseDiaryEntryTimestampMs(dateStr, timeStr) {
    const tMatch = /^(\d{1,2}):(\d{2})$/.exec(String(timeStr || '').trim());
    if (!tMatch) return { tsMs: 0, hasDate: false };
    const hh = parseInt(tMatch[1], 10);
    const mm = parseInt(tMatch[2], 10);
    if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return { tsMs: 0, hasDate: false };

    let y = 0;
    let m = 0;
    let d = 0;
    const ds = String(dateStr || '').trim();
    const dmy = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(ds);
    const ymd = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(ds);
    if (dmy) {
        d = parseInt(dmy[1], 10);
        m = parseInt(dmy[2], 10);
        y = parseInt(dmy[3], 10);
    } else if (ymd) {
        y = parseInt(ymd[1], 10);
        m = parseInt(ymd[2], 10);
        d = parseInt(ymd[3], 10);
    }
    if (!y || !m || !d) {
        return { tsMs: (hh * 60 + mm) * 60 * 1000, hasDate: false };
    }
    return {
        tsMs: Date.UTC(y, m - 1, d, hh, mm, 0),
        hasDate: true
    };
}

function extrairNumeroProgressoLinha(tr) {
    if (!tr) return null;
    const bar = tr.querySelector?.(
        '.progressBar div div, .progressBar .Positive, .progressBar .Negative, div[class*="rogressBar"], .progressBar, .progressbar'
    );
    const sortEl = tr.querySelector?.('.sortkey');
    const sources = [
        bar?.textContent,
        bar?.getAttribute?.('title'),
        bar?.style?.width,
        sortEl?.textContent,
        tr.textContent
    ];
    for (const src of sources) {
        if (!src) continue;
        const pctMatch = String(src).match(/(\d{1,3}(?:[.,]\d+)?)\s*%/);
        if (pctMatch?.[1]) {
            const n = Math.round(parseFloat(pctMatch[1].replace(',', '.')));
            if (n >= 0 && n <= 100) return n;
        }
        const numMatch = String(src).match(/\b(\d{1,3})\b/);
        if (numMatch?.[1]) {
            const n = parseInt(numMatch[1], 10);
            if (n >= 0 && n <= 100) return n;
        }
    }
    return null;
}

/**
 * Extrai Humor, Saúde, ID, Nome e Focos de um documento de visão geral (/Character).
 */
export function extrairDadosOverviewMonitor(doc) {
    if (!doc) {
        return { id: '', name: '', mood: null, health: null, focusFree: '', focusCareer: '' };
    }

    let id = '';
    const sidemenu = doc.getElementById?.('ppm-sidemenu') || doc.querySelector?.('#ppm-sidemenu');
    if (sidemenu) {
        const links = Array.from(sidemenu.querySelectorAll('a[href*="/Character/"]'));
        for (const a of links) {
            const m = (a.getAttribute?.('href') || '').match(/\/Character\/(?:Items|Diary|Blog|Relations)?\/?(\d+)(?:[/?#]|$)/i);
            if (m && m[1]) {
                id = String(m[1]);
                break;
            }
        }
        if (!id) {
            const idHolder = sidemenu.querySelector('.idHolder');
            const txtId = limparTexto(idHolder?.textContent);
            if (/^\d+$/.test(txtId)) id = txtId;
        }
    }
    if (!id) {
        const presId = doc.querySelector?.('#ppm-content .charPresBox .idHolder, #ppm-content .idHolder');
        const txtPresId = limparTexto(presId?.textContent);
        if (/^\d+$/.test(txtPresId)) id = txtPresId;
    }

    let name = '';
    const h1 = doc.querySelector?.('#ppm-content h1, #ctl00_cphLeftColumn h1, .charPresBox h2');
    if (h1) {
        const clone = h1.cloneNode ? h1.cloneNode(true) : h1;
        clone.querySelectorAll?.('.idHolder, img, script, style').forEach?.(n => n.remove());
        const cand = limparNomeChar(clone.textContent);
        if (cand && !/^(?:personagem|character|bem-vindo|welcome)$/i.test(cand)) {
            name = cand;
        }
    }

    const scope = doc.getElementById?.('ppm-content') || doc.body || doc;
    const moodImg = scope.querySelector?.('img[src*="TinyIcon_Mood"], img[id*="imgMood"]');
    const healthImg = scope.querySelector?.('img[src*="TinyIcon_Health"], img[id*="imgHealth"]');

    let mood = extrairNumeroProgressoLinha(moodImg?.closest?.('tr') || null);
    let health = extrairNumeroProgressoLinha(healthImg?.closest?.('tr') || null);

    if (mood === null || health === null) {
        for (const tr of (scope.querySelectorAll?.('tr') || [])) {
            const txt = normalizarComparacao(tr.textContent || '');
            const hasBar = Boolean(tr.querySelector?.('div[class*="rogressBar"], .progressBar, .progressbar'));
            if (!hasBar) continue;
            if (mood === null && /\b(?:humor|mood)\b/.test(txt)) {
                mood = extrairNumeroProgressoLinha(tr);
            }
            if (health === null && /\b(?:saude|health)\b/.test(txt)) {
                health = extrairNumeroProgressoLinha(tr);
            }
        }
    }

    let focusFree = '';
    let focusCareer = '';
    let age = null;
    const ps = Array.from(scope.querySelectorAll?.('.charPresBox p, .characterPresentation p, p') || []);
    for (const pEl of ps) {
        const txtP = limparTexto(pEl.textContent);
        const mAge = /\btem\s+(\d{1,3})\s+anos\b|\bis\s+(\d{1,3})\s+years\s+old\b/i.exec(txtP);
        if (mAge) {
            const valAge = parseInt(mAge[1] || mAge[2], 10);
            if (Number.isFinite(valAge) && valAge >= 0 && valAge < 200) {
                age = valAge;
                break;
            }
        }
    }
    const pFocus = ps.find(p => {
        const t = normalizarComparacao(p.textContent || '');
        return (t.includes('tempo livre') && t.includes('carreira')) ||
            (t.includes('free time') && t.includes('career')) ||
            /foco(?:\s+de)?\s+carreira|career\s+focus/.test(t);
    });
    if (pFocus) {
        const strongs = Array.from(pFocus.querySelectorAll?.('strong, b') || [])
            .map(el => limparTexto(el.textContent))
            .filter(Boolean);
        if (strongs.length >= 2) {
            focusFree = strongs[0];
            focusCareer = strongs[1];
        } else if (strongs.length === 1) {
            focusCareer = strongs[0];
        }
    }

    return { id, name, age, mood, health, focusFree, focusCareer };
}

/**
 * Lê entradas cronológicas do documento de Diário (/Character/Diary) mantendo data + horário.
 */
export function extrairEntradasDiarioMonitor(doc, initialDate = '', pageIndex = 0) {
    if (!doc) return { entries: [], lastDate: initialDate || '' };
    const scope = doc.querySelector?.('#ppm-content, #ctl00_cphLeftColumn') || doc.body || doc;
    if (!scope || !scope.querySelectorAll) return { entries: [], lastDate: initialDate || '' };

    const entries = [];
    let currentDate = initialDate || '';
    const dateOnlyRe = /^(\d{1,2}\/\d{1,2}\/\d{4}|\d{4}-\d{1,2}-\d{1,2})$/;
    const datePrefixRe = /^(\d{1,2}\/\d{1,2}\/\d{4}|\d{4}-\d{1,2}-\d{1,2})\b/;
    const inlineDateTimeRe = /^(\d{1,2}\/\d{1,2}\/\d{4}|\d{4}-\d{1,2}-\d{1,2})[,\s]+(\d{1,2}:\d{2})\s*:\s*(.+)$/;
    const timeEntryRe = /^(\d{1,2}:\d{2})\s*:\s*(.+)$/;

    function registrarEntrada(dateStr, timeStr, msgText) {
        const cleanMsg = limparTexto(msgText);
        if (!cleanMsg) return;
        const parsed = parseDiaryEntryTimestampMs(dateStr, timeStr);
        entries.push({
            date: dateStr || '',
            time: timeStr || '',
            text: cleanMsg,
            tsMs: parsed.tsMs,
            hasDate: parsed.hasDate,
            pageIndex,
            orderIndex: entries.length
        });
    }

    function walkNode(node) {
        if (!node) return;
        const cls = String(node.className || '');
        const idStr = String(node.id || '');
        if (
            /\b(?:pager|pagination|charPresBox|characterPresentation|idHolder)\b/i.test(cls) ||
            /^(?:ppm-sidemenu|ctl00_cphRightColumn)$/i.test(idStr) ||
            /Pager/i.test(idStr)
        ) {
            return;
        }

        const tag = String(node.tagName || '').toUpperCase();
        if (tag === 'FORM' && !node.querySelector?.('ul, ol, li, table, p')) return;
        if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || tag === 'BUTTON' || tag === 'SCRIPT' || tag === 'STYLE') return;

        if (tag === 'TR') {
            if (node.querySelector?.('th')) return;
            const tds = Array.from(node.children || []).filter(c => String(c.tagName || '').toUpperCase() === 'TD');
            if (tds.length >= 2) {
                const c0 = limparTexto(tds[0].textContent);
                const c1 = limparTexto(tds[1].textContent);
                if (dateOnlyRe.test(c0)) currentDate = c0;
                const dmTime = inlineDateTimeRe.exec(`${c0} ${c1}`);
                if (dmTime) {
                    currentDate = dmTime[1];
                    registrarEntrada(dmTime[1], dmTime[2], dmTime[3]);
                    return;
                }
                const tm0 = /^(\d{1,2}:\d{2}):?$/.exec(c0);
                if (tm0 && c1) {
                    registrarEntrada(currentDate, tm0[1], c1);
                    return;
                }
                const tm1 = timeEntryRe.exec(c1);
                if (tm1) {
                    registrarEntrada(currentDate, tm1[1], tm1[2]);
                    return;
                }
            }
        }

        const children = Array.from(node.children || []);
        const BLOCK_TAGS = new Set(['DIV', 'P', 'SECTION', 'ARTICLE', 'UL', 'OL', 'LI', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TD', 'TH', 'H1', 'H2', 'H3', 'H4', 'H5', 'BLOCKQUOTE']);
        const hasBlockChildren = children.some(ch => BLOCK_TAGS.has(String(ch.tagName || '').toUpperCase()));

        if (!hasBlockChildren || tag === 'H2' || tag === 'H3' || tag === 'STRONG' || tag === 'B' || tag === 'P') {
            const clean = limparTexto(node.textContent);
            if (clean) {
                const dm = dateOnlyRe.exec(clean);
                if (dm) {
                    currentDate = dm[1];
                    return;
                }
                if (!hasBlockChildren) {
                    const idt = inlineDateTimeRe.exec(clean);
                    if (idt) {
                        currentDate = idt[1];
                        registrarEntrada(idt[1], idt[2], idt[3]);
                        return;
                    }
                    const em = timeEntryRe.exec(clean);
                    if (em) {
                        registrarEntrada(currentDate, em[1], em[2]);
                        return;
                    }
                }
            }
        }

        if (tag === 'LI' && hasBlockChildren) {
            const rawWhole = limparTexto(node.textContent);
            const pm = datePrefixRe.exec(rawWhole);
            if (pm) currentDate = pm[1];
        }

        const rawChildNodes = Array.from(node.childNodes || []);
        if (rawChildNodes.length) {
            for (const ch of rawChildNodes) {
                if (ch.nodeType === 3) {
                    const txtNode = limparTexto(ch.nodeValue);
                    if (txtNode && dateOnlyRe.test(txtNode)) {
                        currentDate = txtNode;
                    }
                } else if (ch.nodeType === 1) {
                    walkNode(ch);
                }
            }
        } else {
            children.forEach(walkNode);
        }
    }

    walkNode(scope);

    if (!entries.length) {
        for (const el of (scope.querySelectorAll('li, p, tr, b, strong, h3') || [])) {
            if (el.closest?.('.pager, .pagination, [id*="Pager"]')) continue;
            const clean = limparTexto(el.textContent);
            if (!clean) continue;
            const dm = dateOnlyRe.exec(clean);
            if (dm) {
                currentDate = dm[1];
                continue;
            }
            const idt = inlineDateTimeRe.exec(clean);
            if (idt) {
                currentDate = idt[1];
                registrarEntrada(idt[1], idt[2], idt[3]);
                continue;
            }
            const em = timeEntryRe.exec(clean);
            if (em) {
                registrarEntrada(currentDate, em[1], em[2]);
            }
        }
    }

    return { entries, lastDate: currentDate };
}

function compararEntradasMaisRecentePrimeiro(a, b) {
    if (a.hasDate && b.hasDate && a.tsMs !== b.tsMs) {
        return b.tsMs - a.tsMs;
    }
    if (a.pageIndex !== b.pageIndex) {
        return a.pageIndex - b.pageIndex;
    }
    return a.orderIndex - b.orderIndex;
}

/**
 * Analisa cronologicamente o diário de um personagem (mais recente -> mais antigo).
 * Qualquer alerta ocorrido antes de uma mudança de foco de carreira é desconsiderado.
 */
export function analisarDiarioMonitor(entries) {
    const lista = Array.isArray(entries) ? [...entries].sort(compararEntradasMaisRecentePrimeiro) : [];
    const alerts = [];
    const vistos = new Set();
    let lastFocusChange = null;
    let lastSkillStudyChange = null;

    for (const entry of lista) {
        const text = limparTexto(entry?.text);
        if (!text) continue;

        const mFocus = RE_DIARY_FOCUS_CHANGE_PT.exec(text) || RE_DIARY_FOCUS_CHANGE_EN.exec(text);
        if (mFocus) {
            lastFocusChange = {
                target: limparTexto(mFocus[1]),
                date: entry.date || '',
                time: entry.time || '',
                tsMs: entry.tsMs || 0
            };
            break;
        }

        const mStudy = RE_DIARY_SKILL_STUDY_PT.exec(text) || RE_DIARY_SKILL_STUDY_EN.exec(text);
        if (mStudy && mStudy[1]) {
            if (!lastSkillStudyChange) {
                lastSkillStudyChange = {
                    target: limparTexto(mStudy[1]),
                    date: entry.date || '',
                    time: entry.time || '',
                    tsMs: entry.tsMs || 0
                };
            }
            continue;
        }

        if (RE_DIARY_BORED.test(text)) {
            const key = 'focus_bored';
            if (!vistos.has(key)) {
                vistos.add(key);
                alerts.push({
                    type: 'focus_bored',
                    target: '',
                    date: entry.date || '',
                    time: entry.time || '',
                    tsMs: entry.tsMs || 0
                });
            }
            continue;
        }

        const mComp = RE_DIARY_COMPOSITION_PT.exec(text) || RE_DIARY_COMPOSITION_EN.exec(text);
        if (mComp && mComp[1]) {
            const song = limparTexto(mComp[1]);
            const key = `composition_done:${normalizarComparacao(song)}`;
            if (!vistos.has(key)) {
                vistos.add(key);
                alerts.push({
                    type: 'composition_done',
                    target: song,
                    date: entry.date || '',
                    time: entry.time || '',
                    tsMs: entry.tsMs || 0
                });
            }
            continue;
        }

        const mExpert = RE_DIARY_EXPERT_PT.exec(text) || RE_DIARY_EXPERT_EN.exec(text);
        if (mExpert && mExpert[1]) {
            if (lastSkillStudyChange) continue;
            const skill = limparTexto(mExpert[1]);
            const key = `skill_expert:${normalizarComparacao(skill)}`;
            if (!vistos.has(key)) {
                vistos.add(key);
                alerts.push({
                    type: 'skill_expert',
                    target: skill,
                    date: entry.date || '',
                    time: entry.time || '',
                    tsMs: entry.tsMs || 0
                });
            }
        }
    }

    return {
        alerts,
        lastFocusChange,
        lastSkillStudyChange,
        foundFocusChange: Boolean(lastFocusChange)
    };
}

function parseDataCalendarioUtc(dateStr) {
    const ds = String(dateStr || '').trim();
    const dmy = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(ds);
    if (dmy) {
        return Date.UTC(parseInt(dmy[3], 10), parseInt(dmy[2], 10) - 1, parseInt(dmy[1], 10));
    }
    const ymd = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(ds);
    if (ymd) {
        return Date.UTC(parseInt(ymd[1], 10), parseInt(ymd[2], 10) - 1, parseInt(ymd[3], 10));
    }
    return NaN;
}

function obterHojeUtcMeiaNoiteStockholm(nowOpt = null) {
    if (typeof nowOpt === 'number' && Number.isFinite(nowOpt)) {
        const d = new Date(nowOpt);
        return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
    }
    if (typeof nowOpt === 'string') {
        const parsed = parseDataCalendarioUtc(nowOpt);
        if (Number.isFinite(parsed)) return parsed;
    }
    try {
        const fmt = new Intl.DateTimeFormat('en-CA', {
            timeZone: 'Europe/Stockholm',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit'
        });
        const parts = {};
        fmt.formatToParts(new Date()).forEach(p => { if (p.type !== 'literal') parts[p.type] = p.value; });
        return Date.UTC(parseInt(parts.year, 10), parseInt(parts.month, 10) - 1, parseInt(parts.day, 10));
    } catch (_) {
        const d = new Date();
        return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
    }
}

/**
 * Calcula quantos dias corridos se passaram desde a data escrita da música até hoje (ou `nowOpt`).
 */
export function calcularDiasCalendarioDesde(dateStr, nowOpt = null) {
    const startUtc = parseDataCalendarioUtc(dateStr);
    if (!Number.isFinite(startUtc)) return null;
    const endUtc = obterHojeUtcMeiaNoiteStockholm(nowOpt);
    if (!Number.isFinite(endUtc)) return null;
    return Math.floor((endUtc - startUtc) / 86400000);
}

/**
 * Extrai a lista ordenada (mais recente -> mais antiga) de músicas finalizadas em /Character/Songs.
 * Ignora a caixa "Compondo músicas" (em andamento).
 */
export function extrairListaMusicasPersonagem(docSongs, baseUrl = 'https://www.popmundo.com') {
    if (!docSongs) return [];
    const scope = docSongs.querySelector?.('#ppm-content, #ctl00_cphLeftColumn') || docSongs.body || docSongs;
    if (!scope || !scope.querySelectorAll) return [];

    const songHrefRe = /(?:^|\/)(?:(?:Character|Artist|User|Music)\/)?(?:SongDetails|ViewSong|MusicDetails|SongView|OriginalSong|Track|Song)\/(?:[a-z]+\/)?(\d+)(?:[/?#]|$)|[?&](?:SongID|songId|id)=(\d+)/i;
    const ignorarRotaExataRe = /\/(?:Character|Artist|Album|City|Locale|Company|User)\/\d+(?:[/?#]|$)|\/(?:Character|Artist)\/Songs(?:\/\d+)?(?:[/?#]|$)|\/(?:WriteSong|NewSong|CreateSong|ComposeSong|BuySong|SongMarket|Help|Forum|Messages|Diary)\b/i;
    const out = [];
    const vistos = new Set();

    const links = Array.from(scope.querySelectorAll('a[href]') || []);
    for (const a of links) {
        if (a.closest?.('h2, thead, th, .pager, .pagination, [id*="Pager"], #ppm-sidemenu, #ctl00_cphRightColumn')) continue;

        const parentBox = a.closest?.('.box');
        if (parentBox) {
            const h2Box = parentBox.querySelector?.('h2');
            const tituloBox = limparTexto(h2Box?.textContent);
            if (tituloBox && /compondo\s+m[úu]sicas|composing\s+songs|menu|filtrar|filter|op[çc][õo]es|options/i.test(tituloBox)) {
                continue;
            }
        }

        const href = String(a.getAttribute?.('href') || '');
        if (!href || href.startsWith('#') || /^javascript:/i.test(href)) continue;

        const name = limparTexto(a.textContent);
        if (!name || /come[çc]ar\s+a\s+trabalhar|start\s+working\s+on\s+a\s+new/i.test(name)) continue;

        let songId = '';
        const m = songHrefRe.exec(href);
        if (m) {
            songId = String(m[1] || m[2] || '');
        } else if (!ignorarRotaExataRe.test(href)) {
            const emTabelaOuBoxMusicas = Boolean(a.closest?.('table') || (
                parentBox &&
                /m[úu]sicas\s+novas|new\s+songs|repert[óo]rio|repertoire|m[úu]sicas\s+lan[çc]adas|released\s+songs|can[çc][õo]es|songs/i.test(
                    limparTexto(parentBox.querySelector?.('h2')?.textContent)
                )
            ));
            if (emTabelaOuBoxMusicas) {
                const mNum = /[\/=](\d+)(?:[/?#&]|$)/.exec(href);
                if (mNum && mNum[1]) {
                    songId = String(mNum[1]);
                } else if (/song|music|musica|m[úu]sica/i.test(href)) {
                    songId = href;
                }
            }
        }
        if (!songId || vistos.has(songId)) continue;
        vistos.add(songId);

        let url = href;
        try {
            url = new URL(href, baseUrl).href;
        } catch (_) { /* ignore */ }
        out.push({ songId, name, url });
    }

    return out;
}

/**
 * Extrai melodia, letra, se é BH (26/26), data escrita e autor da página de detalhes da música.
 */
export function extrairDetalhesMusicaMonitor(docSong, fallbackName = '') {
    if (!docSong) return null;
    const scope = docSong.querySelector?.('#ppm-content, #ctl00_cphLeftColumn') || docSong.body || docSong;
    if (!scope) return null;

    let name = limparTexto(fallbackName);
    const h1 = scope.querySelector?.('h1');
    if (h1) {
        const txtH1 = limparTexto(h1.textContent);
        if (txtH1 && !/^detalhes/i.test(txtH1)) name = txtH1;
    }

    let mel = null;
    let letN = null;

    const linksNotas = Array.from(scope.querySelectorAll?.('p a[title], p span[title]') || [])
        .filter(a => /\d+\s*\/\s*\d+/.test(a.getAttribute?.('title') || ''));
    if (linksNotas.length >= 2) {
        const m0 = /(\d+)\s*\/\s*\d+/.exec(linksNotas[0].getAttribute('title') || '');
        const m1 = /(\d+)\s*\/\s*\d+/.exec(linksNotas[1].getAttribute('title') || '');
        if (m0) mel = parseInt(m0[1], 10);
        if (m1) letN = parseInt(m1[1], 10);
    }

    const textoScope = limparTexto(scope.textContent);
    if (mel === null) {
        const mMel = /a\s+melodia\s+[eé]\s+[^\d.\n]*?(\d{1,2})\b|the\s+melody\s+is\s+[^\d.\n]*?(\d{1,2})\b/i.exec(textoScope);
        if (mMel) mel = parseInt(mMel[1] || mMel[2], 10);
    }
    if (letN === null) {
        const mLet = /e\s+a\s+letra\s+[eé]\s+[^\d.\n]*?(\d{1,2})\b|and\s+(?:the\s+)?lyrics\s+(?:is|are)\s+[^\d.\n]*?(\d{1,2})\b/i.exec(textoScope);
        if (mLet) letN = parseInt(mLet[1] || mLet[2], 10);
    }

    let writtenDate = '';
    let authorName = '';
    let authorId = '';
    const ps = Array.from(scope.querySelectorAll?.('p') || []);
    const pEscrita = ps.find(p => /esta\s+m[úu]sica\s+foi\s+escrita|this\s+song\s+was\s+written/i.test(p.textContent || ''));
    const textoEscrita = pEscrita ? limparTexto(pEscrita.textContent) : textoScope;
    const mData = /esta\s+m[úu]sica\s+foi\s+escrita\s+(?:em\s+)?(\d{1,2}\/\d{1,2}\/\d{4}|\d{4}-\d{1,2}-\d{1,2})(?:\s+por\s+([^.\n]+))?|this\s+song\s+was\s+written\s+(?:on\s+)?(\d{1,2}\/\d{1,2}\/\d{4}|\d{4}-\d{1,2}-\d{1,2})(?:\s+by\s+([^.\n]+))?/i.exec(textoEscrita);
    if (mData) {
        writtenDate = mData[1] || mData[3] || '';
        authorName = limparNomeChar((mData[2] || mData[4] || '').trim());
    }
    if (pEscrita) {
        const linkAutor = Array.from(pEscrita.querySelectorAll?.('a[href*="/Character/"]') || [])
            .find(a => /\/Character\/\d+/i.test(a.getAttribute?.('href') || ''));
        if (linkAutor) {
            const ma = /\/Character\/(\d+)/i.exec(linkAutor.getAttribute('href') || '');
            if (ma && ma[1]) authorId = String(ma[1]);
            if (!authorName) authorName = limparNomeChar(linkAutor.textContent);
        }
    }

    const isBh = mel === 26 && letN === 26;
    return {
        name,
        mel,
        letN,
        isBh,
        writtenDate,
        authorName,
        authorId
    };
}

/**
 * Avalia se a última BH encontrada atingiu 60+ dias para nova composição BH.
 */
export function avaliarBhPersonagem(bhSong, nowOpt = null, age = null) {
    if (typeof age === 'number' && age < 16) {
        return {
            status: 'underage',
            age,
            songId: '',
            songName: '',
            writtenDate: '',
            daysSince: null,
            daysRemaining: null,
            ready: false
        };
    }
    if (!bhSong || !bhSong.isBh || !bhSong.writtenDate) return null;
    const daysSince = calcularDiasCalendarioDesde(bhSong.writtenDate, nowOpt);
    if (typeof daysSince !== 'number' || Number.isNaN(daysSince)) return null;
    const ready = daysSince >= BH_COOLDOWN_DAYS;
    return {
        status: ready ? 'ready' : 'cooldown',
        age: typeof age === 'number' ? age : null,
        songId: bhSong.songId || '',
        songName: bhSong.name || 'BH',
        writtenDate: bhSong.writtenDate,
        daysSince,
        daysRemaining: Math.max(0, BH_COOLDOWN_DAYS - daysSince),
        ready
    };
}

/**
 * Combina os alertas de Humor/Saúde (< 80%), Diário e Cooldown de BH (60+ dias) do personagem.
 */
export function montarAlertasCompletosPersonagem(charInfo, diaryAnalysis, bhStatus = null) {
    const lista = [];
    if (typeof charInfo?.health === 'number' && charInfo.health < HEALTH_MOOD_THRESHOLD) {
        lista.push({
            type: 'health_low',
            value: charInfo.health,
            target: `${charInfo.health}%`,
            date: '',
            time: ''
        });
    }
    if (typeof charInfo?.mood === 'number' && charInfo.mood < HEALTH_MOOD_THRESHOLD) {
        lista.push({
            type: 'mood_low',
            value: charInfo.mood,
            target: `${charInfo.mood}%`,
            date: '',
            time: ''
        });
    }
    if (diaryAnalysis && Array.isArray(diaryAnalysis.alerts)) {
        diaryAnalysis.alerts.forEach(a => lista.push(a));
    }
    const temIdade = typeof charInfo?.age !== 'number' || charInfo.age >= 16;
    if (temIdade && bhStatus && bhStatus.ready) {
        lista.push({
            type: 'bh_ready',
            target: bhStatus.songName || '',
            date: bhStatus.writtenDate || '',
            time: '',
            daysSince: bhStatus.daysSince
        });
    }
    return lista;
}

/**
 * Converte data DD/MM/YYYY ou YYYY-MM-DD para { dateIso, dateStr }.
 */
export function parseDateToIsoMonitor(str) {
    const txt = limparTexto(str);
    let m = /(\d{2})\/(\d{2})\/(\d{4})/.exec(txt);
    if (m) {
        return {
            dateIso: `${m[3]}-${m[2]}-${m[1]}`,
            dateStr: `${m[1]}/${m[2]}/${m[3]}`
        };
    }
    m = /(\d{4})-(\d{2})-(\d{2})/.exec(txt);
    if (m) {
        return {
            dateIso: `${m[1]}-${m[2]}-${m[3]}`,
            dateStr: `${m[3]}/${m[2]}/${m[1]}`
        };
    }
    return null;
}

function extrairIndiceDiaSemanaMonitor(texto) {
    const t = limparTexto(texto);
    if (/^(?:domingo|sunday)\b/i.test(t)) return 0;
    if (/^(?:segunda(?:-feira)?|monday)\b/i.test(t)) return 1;
    if (/^(?:ter[çc]a(?:-feira)?|tuesday)\b/i.test(t)) return 2;
    if (/^(?:quarta(?:-feira)?|wednesday)\b/i.test(t)) return 3;
    if (/^(?:quinta(?:-feira)?|thursday)\b/i.test(t)) return 4;
    if (/^(?:sexta(?:-feira)?|friday)\b/i.test(t)) return 5;
    if (/^(?:s[áa]bado|saturday)\b/i.test(t)) return 6;
    return -1;
}

function formatarDataHoraStockholmAgora(nowMs = Date.now()) {
    try {
        const parts = new Intl.DateTimeFormat('en-CA', {
            timeZone: 'Europe/Stockholm',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: false
        }).formatToParts(new Date(nowMs));
        const map = {};
        parts.forEach(p => { map[p.type] = p.value; });
        const hhNum = map.hour === '24' ? 0 : parseInt(map.hour || '0', 10);
        const hh = String(hhNum).padStart(2, '0');
        const mm = String(map.minute || '00').padStart(2, '0');
        const ss = String(map.second || '00').padStart(2, '0');
        if (map.year && map.month && map.day) {
            return {
                dateIso: `${map.year}-${map.month}-${map.day}`,
                dateStr: `${map.day}/${map.month}/${map.year}`,
                timeStr: `${hh}:${mm}`,
                year: parseInt(map.year, 10),
                month: parseInt(map.month, 10),
                day: parseInt(map.day, 10),
                hour: hhNum,
                minute: parseInt(mm, 10),
                second: parseInt(ss, 10)
            };
        }
    } catch (_) { /* ignore */ }
    const agora = new Date(nowMs);
    const y = agora.getUTCFullYear();
    const m = String(agora.getUTCMonth() + 1).padStart(2, '0');
    const d = String(agora.getUTCDate()).padStart(2, '0');
    const hh = String(agora.getUTCHours()).padStart(2, '0');
    const mm = String(agora.getUTCMinutes()).padStart(2, '0');
    return {
        dateIso: `${y}-${m}-${d}`,
        dateStr: `${d}/${m}/${y}`,
        timeStr: `${hh}:${mm}`,
        year: y,
        month: agora.getUTCMonth() + 1,
        day: agora.getUTCDate(),
        hour: agora.getUTCHours(),
        minute: agora.getUTCMinutes(),
        second: agora.getUTCSeconds()
    };
}

/**
 * Retorna os timestamps UTC de início (00:00) e fim (00:00 do dia seguinte) de uma data em Europe/Stockholm.
 */
export function obterIntervaloDiaStockholmUtcMs(dateIso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateIso || '').trim());
    if (!m) return null;
    const yy = parseInt(m[1], 10);
    const mm = parseInt(m[2], 10);
    const dd = parseInt(m[3], 10);

    const stockholmMidnightUtc = (y, mo, d) => {
        let guess = Date.UTC(y, mo - 1, d, 0, 0, 0);
        const target = Date.UTC(y, mo - 1, d, 0, 0, 0);
        for (let i = 0; i < 3; i++) {
            const p = formatarDataHoraStockholmAgora(guess);
            const got = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second || 0);
            const diff = target - got;
            if (diff === 0) break;
            guess += diff;
        }
        return guess;
    };

    const startMs = stockholmMidnightUtc(yy, mm, dd);
    const nextDay = new Date(Date.UTC(yy, mm - 1, dd + 1));
    const endMs = stockholmMidnightUtc(nextDay.getUTCFullYear(), nextDay.getUTCMonth() + 1, nextDay.getUTCDate());
    return { startMs, endMs };
}

function formatarDataHoraLocalCurta(ms) {
    const d = new Date(ms);
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const mi = String(d.getMinutes()).padStart(2, '0');
    return `${dd}/${mm} ${hh}:${mi}`;
}

function formatarDuracaoCurta(ms) {
    const totalMin = Math.max(0, Math.floor(ms / 60000));
    const dias = Math.floor(totalMin / 1440);
    const horas = Math.floor((totalMin % 1440) / 60);
    const mins = totalMin % 60;
    if (dias > 0) return `${dias}d ${horas}h`;
    if (horas > 0) return `${horas}h ${String(mins).padStart(2, '0')}m`;
    return `${mins}min`;
}

export function descreverJanelaStockholmMonitor(dateIso, dateStr = '', nowMs = Date.now()) {
    const intervalo = obterIntervaloDiaStockholmUtcMs(dateIso);
    const stAgora = formatarDataHoraStockholmAgora(nowMs);
    if (!intervalo) return '';

    const iniLocal = formatarDataHoraLocalCurta(intervalo.startMs);
    const fimLocal = formatarDataHoraLocalCurta(intervalo.endMs);
    const dataSt = dateStr || `${dateIso.slice(8, 10)}/${dateIso.slice(5, 7)}/${dateIso.slice(0, 4)}`;

    if (nowMs >= intervalo.startMs && nowMs < intervalo.endMs) {
        const rem = formatarDuracaoCurta(intervalo.endMs - nowMs);
        return fmtUtils(
            'Estocolmo agora: {horaSt} · Ativo de 00:00 às 23:59 lá (seu horário: {ini} até {fim} · falta {rem})',
            'Stockholm now: {horaSt} · Active 00:00–23:59 there (local: {ini} to {fim} · {rem} left)',
            { horaSt: stAgora.timeStr, ini: iniLocal, fim: fimLocal, rem }
        );
    }
    if (nowMs < intervalo.startMs) {
        const cd = formatarDuracaoCurta(intervalo.startMs - nowMs);
        return fmtUtils(
            'Inicia em Estocolmo às 00:00 de {dataSt} (seu horário: {ini} · falta {cd})',
            'Starts in Stockholm at 00:00 on {dataSt} (local: {ini} · in {cd})',
            { dataSt, ini: iniLocal, cd }
        );
    }
    return fmtUtils(
        'Janela em Estocolmo: {dataSt} 00:00–23:59 (seu horário: {ini} até {fim})',
        'Stockholm window: {dataSt} 00:00–23:59 (local: {ini} to {fim})',
        { dataSt, ini: iniLocal, fim: fimLocal }
    );
}

export function obterInfoRelogioPopmundoAtual(doc = null, nowMs = Date.now()) {
    const root = doc || (typeof document !== 'undefined' ? document : null);
    const stAgora = formatarDataHoraStockholmAgora(nowMs);
    const stockholmIso = stAgora.dateIso;

    const agora = new Date(nowMs);
    const yLoc = agora.getFullYear();
    const mLoc = String(agora.getMonth() + 1).padStart(2, '0');
    const dLoc = String(agora.getDate()).padStart(2, '0');
    let cityTodayIso = `${yLoc}-${mLoc}-${dLoc}`;
    let domGameDay = 0;
    let domGameYear = 0;

    if (root) {
        const adaptedL1 = root.querySelector?.('.pm-cr-clock-l1');
        if (adaptedL1) {
            const mL1 = /(?:dia|day)\s+(\d{1,2})\s*[·•-]\s*(?:ano|year)\s+(\d+)/i.exec(limparTexto(adaptedL1.textContent));
            if (mL1) {
                domGameDay = parseInt(mL1[1], 10) || 0;
                domGameYear = parseInt(mL1[2], 10) || 0;
            }
        }
        const adaptedL2 = root.querySelector?.('.pm-cr-clock-l2');
        const textoDiaSemana = adaptedL2 ? limparTexto(adaptedL2.textContent) : '';
        let wd = extrairIndiceDiaSemanaMonitor(textoDiaSemana);

        if (wd < 0) {
            const topEl = Array.from(root.querySelectorAll?.('#ppm-wrapper div, #ppm-wrapper span, #ppm-wrapper a, #ppm-wrapper p') || []).find(el => {
                if (el.closest?.('#ppm-content, #ppm-sidemenu, #ppm-footer, .box, select')) return false;
                const t = limparTexto(el.textContent);
                return /^(?:domingo|segunda(?:-feira)?|ter[çc]a(?:-feira)?|quarta(?:-feira)?|quinta(?:-feira)?|sexta(?:-feira)?|s[áa]bado|sunday|monday|tuesday|wednesday|thursday|friday|saturday)\s+\d{1,2}:\d{2}$/i.test(t);
            });
            if (topEl) wd = extrairIndiceDiaSemanaMonitor(limparTexto(topEl.textContent));
        }

        if (wd >= 0) {
            const cands = [-1, 0, 1].map(offset => new Date(Date.UTC(
                agora.getUTCFullYear(),
                agora.getUTCMonth(),
                agora.getUTCDate() + offset
            )));
            const match = cands.find(dt => dt.getUTCDay() === wd);
            if (match) {
                const y = match.getUTCFullYear();
                const m = String(match.getUTCMonth() + 1).padStart(2, '0');
                const d = String(match.getUTCDate()).padStart(2, '0');
                cityTodayIso = `${y}-${m}-${d}`;
            }
        }
    }

    return {
        todayIso: cityTodayIso,
        cityTodayIso,
        stockholmIso,
        stockholmDateStr: stAgora.dateStr,
        stockholmTimeStr: stAgora.timeStr,
        domGameDay,
        domGameYear
    };
}

/**
 * Extrai apenas os nomes de feriados/datas importantes (em preto, fora de links <a>) da célula Feriado.
 */
export function extrairDatasImportantesCelulaCalendario(td) {
    if (!td) return [];
    let rawText = '';
    if (typeof td.cloneNode === 'function') {
        const clone = td.cloneNode(true);
        clone.querySelectorAll?.('a, img, script, style').forEach?.(el => {
            if (typeof el.remove === 'function') el.remove();
            else if (el.parentNode?.removeChild) el.parentNode.removeChild(el);
        });
        rawText = String(clone.textContent || '');
    } else {
        rawText = String(td.textContent || '');
    }

    const vistos = new Set();
    const saida = [];
    rawText.split(/[,;\r\n]+/).forEach(part => {
        const clean = limparTexto(part);
        if (!clean || !/[a-z0-9\u00C0-\u024F]/i.test(clean)) return;
        const norm = normalizarComparacao(clean);
        if (!norm || vistos.has(norm)) return;
        vistos.add(norm);
        saida.push(clean);
    });
    return saida;
}

function obterNomeItemCalendario(item) {
    if (!item) return '';
    if (item.isFrankDay) {
        return tUtils('Dia de Frank', "Frank's Day");
    }
    return String(item.name || '');
}

const REGRAS_DICAS_CALENDARIO = [
    {
        id: 'frank',
        match: (item) => Boolean(item?.isFrankDay) || /dia\s+de\s+frank|frank'?s\s+day/i.test(String(item?.name || '')),
        icon: '🏛️',
        pt: 'Vá para Estocolmo, entre no cemitério da cidade e use o monólito para ganhar 3 XP!',
        en: 'Travel to Stockholm, go to the city cemetery and use the monolith to gain 3 XP!'
    },
    {
        id: 'new_years_eve',
        match: (item) => /\bv[ée]spera\s+de\s+ano\s+novo\b|\bnew\s+year'?s\s+eve\b/i.test(normalizarComparacao(item?.name || '') + ' ' + String(item?.name || '')),
        icon: '🎆',
        pt: 'Use o Pequeno Kit de Fogos de Artifício para ganhar bônus de humor e a conquista Celebrei o Ano Novo. Se estiver em NY pode usar os Fogos de Artifício da Estátua da Liberdade.',
        en: 'Use the Small Fireworks Kit to gain a mood bonus and the Celebrated New Year achievement. If you are in NY, you can use the Statue of Liberty Fireworks.'
    },
    {
        id: 'new_years_day',
        match: (item) => /\bdia\s+d[eo]\s+ano\s+novo\b|\bnew\s+year'?s\s+day\b/i.test(normalizarComparacao(item?.name || '') + ' ' + String(item?.name || '')),
        icon: '🥂',
        pt: 'Feliz Ano Novo! As inscrições para o The Big Bang iniciam hoje.',
        en: 'Happy New Year! Registrations for The Big Bang open today.'
    },
    {
        id: 'big_bang',
        match: (item) => /\bbig\s+bang\b/i.test(normalizarComparacao(item?.name || '')),
        icon: '🎸',
        pt: 'Hoje é dia de Rock bebê!',
        en: 'Today is Rock day, baby!'
    },
    {
        id: 'valentines',
        match: (item) => /\bdia\s+dos\s+namorados\b|\bvalentine/i.test(normalizarComparacao(item?.name || '')),
        icon: '💘',
        pt: 'Você pode comprar um Cartão de Dia dos Namorados e dar para a pessoa amada para ganhar a conquista Celebrei o Dia dos Namorados. Usar a Caixa de Bombons em Formato de Coração dá bônus de humor.',
        en: 'Buy a Valentine\'s Card and give it to your loved one to earn the Celebrated Valentine\'s Day achievement. Using a Heart-Shaped Box of Chocolates gives a mood bonus.'
    },
    {
        id: 'popopalooza',
        match: (item) => /\bpopopalooza\b/i.test(normalizarComparacao(item?.name || '')),
        icon: '🎪',
        pt: 'Hoje é dia de sobreviver!',
        en: 'Today is survival day!'
    },
    {
        id: 'kraken',
        match: (item) => /\bkraken\b/i.test(normalizarComparacao(item?.name || '')),
        icon: '🐙',
        pt: 'Compre a sua placa de protesto, use e escolha o seu lado. Você ainda pode ir nos Sete Mares e ajudar na causa.',
        en: 'Buy your protest sign, use it and choose your side. You can also visit the Seven Seas and help the cause.'
    },
    {
        id: 'day_of_dead',
        match: (item) => /\bdia\s+dos\s+mortos\b|\bday\s+of\s+the\s+dead\b/i.test(normalizarComparacao(item?.name || '')),
        icon: '💀',
        pt: 'É considerado o Dia Z! Você pode ir no cemitério de qualquer cidade, usar o quadro de avisos e ganhar um bilhete de passagem para a cripta. É um dia usado para caçar também — pegue o seu bilhete e vá caçar.',
        en: 'Considered Z-Day! Go to any city cemetery, use the notice board and get a crypt passage ticket. It is also a hunting day — grab your ticket and go hunt.'
    },
    {
        id: 'st_kobe',
        match: (item) => /\bsanta\s+kobe\b|\bsa?int?\s+kobe/i.test(normalizarComparacao(item?.name || '')),
        icon: '🛕',
        pt: 'Escolha uma das quatro cidades, vá no templo delas e usar a Estátua da Beleza Celestial para fazer a quest e ganhar a conquista dela e 1 estrela em alguma habilidade de gênero musical ou criminal se for TGH.',
        en: 'Choose one of the four cities, go to its temple and use the Statue of Heavenly Beauty to do the quest, earn its achievement and 1 star in a music genre skill (or criminal skill for TGH).'
    },
    {
        id: 'halloween',
        match: (item) => /\bhalloween\b|\bdia\s+das\s+bruxas\b/i.test(normalizarComparacao(item?.name || '')),
        icon: '🎃',
        pt: 'Você pode colocar sua Máscara de Monstro para Halloween ou Fantasia de Homem-peixe horripilante para aumentar o humor e ganhar a conquista do Halloween. Crianças podem usar a Lanterna de abóbora para ganhar 1 XP. É um bom dia para caçar e usar os itens na cripta.',
        en: 'Put on your Monster Halloween Mask or Creepy Fishman Costume to boost mood and earn the Halloween achievement. Kids can use a Pumpkin Lantern to gain 1 XP. Great day to hunt and use items in the crypt.'
    },
    {
        id: 'christmas',
        match: (item) => /\bnatal\b|\bchristmas\b/i.test(normalizarComparacao(item?.name || '')),
        icon: '🎄',
        pt: 'Você pode usar a Gemada para comemorar o Natal, além de poder usar a Árvore de Natal ou Estátua gigante de Papai Noel para aumentar o humor. O Valioso Presente de Natal recupera a saúde, humor e dá pontos de XP.',
        en: 'Use Eggnog to celebrate Christmas, or use a Christmas Tree or Giant Santa Statue to boost mood. The Valuable Christmas Present restores health, mood and gives XP.'
    },
    {
        id: 'liberation',
        match: (item) => /\bdia\s+da\s+libertacao\b|\bliberation\s+day\b/i.test(normalizarComparacao(item?.name || '')),
        icon: '✊',
        pt: 'Você pode usar a Camiseta (Melvin Vive!) para ganhar 1 XP ou incitar as massas para tentar a conquista Viva La Revolución.',
        en: 'You can use the Melvin Lives! T-Shirt to gain 1 XP or incite the masses to try for the Viva La Revolución achievement.'
    }
];

export function obterDicasEventosDiaCalendario(ev) {
    if (!ev || !Array.isArray(ev.items)) return [];
    const vistos = new Set();
    const dicas = [];
    for (const item of ev.items) {
        for (const regra of REGRAS_DICAS_CALENDARIO) {
            if (!vistos.has(regra.id) && regra.match(item)) {
                vistos.add(regra.id);
                dicas.push({
                    id: regra.id,
                    icon: regra.icon,
                    text: tUtils(regra.pt, regra.en)
                });
            }
        }
    }
    return dicas;
}

/**
 * Faz o parse completo da página /World/Popmundo.aspx/City/Calendar (datas importantes + Dia 27 Dia de Frank).
 */
export function parsearCalendarioJogoDoc(doc) {
    if (!doc) return null;
    const scope = doc.getElementById?.('ppm-content') || doc.querySelector?.('#ctl00_cphLeftColumn') || doc.body || doc;
    if (!scope) return null;

    let todayIso = '';
    let todayStr = '';
    let gameYear = 0;
    let gameDay = 0;

    const todasTabelas = Array.from(scope.querySelectorAll?.('table') || []);
    for (const tbl of todasTabelas) {
        if (tbl.id === 'tablecalendar') continue;
        const trs = Array.from(tbl.querySelectorAll?.('tr') || []).filter(tr => !tr.querySelector?.('table'));
        if (trs.length !== 3) continue;
        const vals = trs.map(tr => {
            const tds = Array.from(tr.children || []).filter(c => c.tagName === 'TD');
            return tds.length >= 2 ? limparTexto(tds[1].textContent) : '';
        });
        const pData = parseDateToIsoMonitor(vals[0]);
        const ano = parseInt(vals[1].replace(/[^\d]/g, ''), 10);
        const dia = parseInt(vals[2].replace(/[^\d]/g, ''), 10);
        if (pData && Number.isInteger(ano) && ano > 0 && Number.isInteger(dia) && dia > 0) {
            todayIso = pData.dateIso;
            todayStr = pData.dateStr;
            gameYear = ano;
            gameDay = dia;
            break;
        }
    }

    const calTable = doc.getElementById?.('tablecalendar') ||
        scope.querySelector?.('#tablecalendar') ||
        todasTabelas.find(tbl => {
            const trs = Array.from(tbl.querySelectorAll?.('tr') || []);
            return trs.length >= 20;
        });

    if (!calTable) return null;

    const days = [];
    const diasVistos = new Set();
    const linhas = Array.from(calTable.querySelectorAll?.('tr') || []);

    linhas.forEach(tr => {
        if (tr.querySelector?.('table')) return;
        const tds = Array.from(tr.children || []).filter(c => c.tagName === 'TD');
        if (tds.length < 4) return;

        const diaTxt = limparTexto(tds[0].textContent);
        if (!/^\d{1,2}$/.test(diaTxt)) return;
        const day = parseInt(diaTxt, 10);
        if (day < 1 || day > 56 || diasVistos.has(day)) return;

        const pData = parseDateToIsoMonitor(tds[1].textContent);
        if (!pData) return;

        diasVistos.add(day);
        const weekday = limparTexto(tds[2].textContent).replace(/^\d+\s*/, '');
        const nomesPretos = extrairDatasImportantesCelulaCalendario(tds[3]);
        const items = nomesPretos.map(name => ({ name, isFrankDay: false }));

        if (day === FRANK_DAY_NUMBER) {
            const jaTemFrank = items.some(it => /dia\s+de\s+frank|frank'?s\s+day/i.test(it.name));
            if (!jaTemFrank) {
                items.push({ name: 'Dia de Frank', isFrankDay: true });
            }
        }

        days.push({
            day,
            dateIso: pData.dateIso,
            dateStr: pData.dateStr,
            weekday,
            items
        });
    });

    if (!days.length) return null;
    days.sort((a, b) => a.day - b.day);

    const importantDays = days.filter(d => Array.isArray(d.items) && d.items.length > 0);
    return {
        gameYear,
        gameDay,
        todayIso,
        todayStr,
        fetchedAtMs: Date.now(),
        days,
        importantDays
    };
}

export function obterEventoHojeCalendario(calendarData, domDoc = null, nowMs = Date.now()) {
    const info = obterInfoRelogioPopmundoAtual(domDoc, nowMs);
    const { cityTodayIso, stockholmIso, stockholmDateStr, stockholmTimeStr, domGameDay, domGameYear } = info;
    if (!calendarData || !Array.isArray(calendarData.days)) {
        return {
            todayIso: cityTodayIso,
            cityTodayIso,
            stockholmIso,
            stockholmDateStr,
            stockholmTimeStr,
            domGameDay,
            domGameYear,
            currentDayEntry: null,
            todayEvent: null,
            nextImportantDay: null
        };
    }

    const importantDays = Array.isArray(calendarData.importantDays)
        ? calendarData.importantDays
        : calendarData.days.filter(d => Array.isArray(d.items) && d.items.length > 0);

    const cacheCobreCidade = calendarData.days.some(d => d.dateIso === cityTodayIso);
    let currentDayEntry = calendarData.days.find(d => d.dateIso === cityTodayIso) || null;
    if (!currentDayEntry && !cacheCobreCidade && domGameDay > 0 && (!calendarData.gameYear || !domGameYear || calendarData.gameYear === domGameYear)) {
        currentDayEntry = calendarData.days.find(d => d.day === domGameDay) || null;
    }

    // Dia de Frank segue estritamente o fuso horário de Estocolmo (00:00–23:59 CET/CEST)
    const frankEntry = importantDays.find(d => d.dateIso === stockholmIso && Array.isArray(d.items) && d.items.some(it => it.isFrankDay)) || null;
    const frankItems = frankEntry ? frankEntry.items.filter(it => it.isFrankDay) : [];

    // Demais datas seguem o dia atual da cidade do personagem
    let regularEntry = importantDays.find(d => d.dateIso === cityTodayIso && Array.isArray(d.items) && d.items.some(it => !it.isFrankDay)) || null;
    if (!regularEntry && !cacheCobreCidade && domGameDay > 0 && (!calendarData.gameYear || !domGameYear || calendarData.gameYear === domGameYear)) {
        regularEntry = importantDays.find(d => d.day === domGameDay && Array.isArray(d.items) && d.items.some(it => !it.isFrankDay)) || null;
    }
    const regularItems = regularEntry ? regularEntry.items.filter(it => !it.isFrankDay) : [];

    let todayEvent = null;
    if (frankItems.length || regularItems.length) {
        const base = frankEntry || regularEntry;
        todayEvent = {
            ...base,
            items: [...frankItems, ...regularItems]
        };
    }

    const refIso = currentDayEntry?.dateIso || cityTodayIso;
    const nextImportantDay = importantDays.find(d => d.dateIso > refIso) || null;

    return {
        todayIso: refIso,
        cityTodayIso,
        stockholmIso,
        stockholmDateStr,
        stockholmTimeStr,
        domGameDay: currentDayEntry?.day || domGameDay || calendarData.gameDay || 0,
        domGameYear: calendarData.gameYear || domGameYear || 0,
        currentDayEntry,
        todayEvent,
        nextImportantDay
    };
}

export const ModuloMonitor = (() => {
    let temaAtual = null;
    let emVarredura = false;
    let emTrocaChar = false;
    let cancelarSolicitado = false;
    let progressoTexto = '';
    let erroTexto = '';
    let filtroAtivo = 'all'; // 'all' | 'alerts' | 'bh' | 'calendar'
    let snapshotAtual = null;
    let calendarCache = null;
    let calendarLoading = false;
    let calendarError = '';
    let calendarFetchPromise = null;
    let calendarLastAttemptMs = 0;
    let calendarHooksInstalled = false;
    let dragPos = null; // { top, left } quando arrastado pelo usuário
    let estaMinimizado = false;
    let ultimaRequisicaoMs = 0;
    let songsCache = null;

    function carregarCacheMusicas() {
        if (songsCache) return songsCache;
        const salvo = lerStorage(STORAGE_KEY_MONITOR_SONGS_CACHE, null);
        songsCache = (salvo && typeof salvo === 'object' && !Array.isArray(salvo)) ? salvo : {};
        return songsCache;
    }

    function salvarCacheMusicas(mapa) {
        songsCache = mapa;
        salvarStorage(STORAGE_KEY_MONITOR_SONGS_CACHE, mapa);
    }

    async function pausaSegura() {
        if (ultimaRequisicaoMs > 0) {
            const elapsed = Date.now() - ultimaRequisicaoMs;
            const alvo = SAFE_REQ_MIN_MS + Math.floor(Math.random() * (SAFE_REQ_MAX_MS - SAFE_REQ_MIN_MS + 1));
            if (elapsed < alvo) {
                await esperar(alvo - elapsed);
            }
        }
        ultimaRequisicaoMs = Date.now();
    }

    function validarRespostaFetch(res, html) {
        if (res.status === 429 || res.status === 503) {
            throw new Error(fmtUtils(
                'Servidor limitou requisições (HTTP {status}). Varredura pausada com segurança.',
                'Server rate-limited requests (HTTP {status}). Scan safely paused.',
                { status: res.status }
            ));
        }
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        if (/\/Login\.aspx/i.test(res.url || '')) {
            throw new Error(tUtils('Sessão expirada no Popmundo. Faça login novamente.', 'Popmundo session expired. Please log in again.'));
        }
        const doc = parseHTML(html);
        if (doc.querySelector?.('#ctl00_cphLeftColumn input[type="password"]')) {
            throw new Error(tUtils('Sessão expirada no Popmundo. Faça login novamente.', 'Popmundo session expired. Please log in again.'));
        }
        return doc;
    }

    function obterTema() {
        return temaAtual || lerTemaUtils();
    }

    function carregarSnapshot() {
        if (!emVarredura) {
            const salvo = lerStorage(STORAGE_KEY_MONITOR_SNAPSHOT, null);
            if (salvo && typeof salvo === 'object' && Array.isArray(salvo.chars)) {
                snapshotAtual = salvo;
            }
        }
        return snapshotAtual;
    }

    function salvarSnapshot(snap) {
        snapshotAtual = snap;
        salvarStorage(STORAGE_KEY_MONITOR_SNAPSHOT, snap);
    }

    function carregarCalendarioCache() {
        if (calendarCache && Array.isArray(calendarCache.days)) return calendarCache;
        const salvo = lerStorage(STORAGE_KEY_MONITOR_CALENDAR, null);
        if (salvo && typeof salvo === 'object' && Array.isArray(salvo.days) && salvo.days.length > 0) {
            calendarCache = salvo;
        }
        return calendarCache;
    }

    function salvarCalendarioCache(dados) {
        calendarCache = dados;
        salvarStorage(STORAGE_KEY_MONITOR_CALENDAR, dados);
    }

    function calendarioPrecisaAtualizar(cache, force = false) {
        if (force || !cache || !Array.isArray(cache.days) || !cache.days.length) return true;
        const { todayIso } = obterInfoRelogioPopmundoAtual(document);
        if (todayIso && !cache.days.some(d => d.dateIso === todayIso)) return true;
        if (!cache.fetchedAtMs || Date.now() - cache.fetchedAtMs > CALENDAR_CACHE_TTL_MS) return true;
        return false;
    }

    async function descobrirEBuscarCalendario(forcar = false) {
        if (calendarFetchPromise) return calendarFetchPromise;
        const atual = carregarCalendarioCache();
        if (!calendarioPrecisaAtualizar(atual, forcar)) {
            return atual;
        }

        if (/^\/World\/Popmundo\.aspx\/City\/Calendar(?:\/\d+)?(?:\/)?$/i.test(location.pathname || '')) {
            const localParsed = parsearCalendarioJogoDoc(document);
            if (localParsed) {
                calendarError = '';
                salvarCalendarioCache(localParsed);
                renderizarAvisoCalendarioNoJogo();
                if (estaAberto()) renderizarMonitor();
                return localParsed;
            }
        }

        const agora = Date.now();
        if (typeof fetch !== 'function') return atual;
        if (!forcar && agora - calendarLastAttemptMs < 60000) {
            return atual;
        }
        calendarLastAttemptMs = agora;
        calendarLoading = true;
        if (forcar) calendarError = '';
        if (estaAberto() && filtroAtivo === 'calendar') renderizarMonitor();

        calendarFetchPromise = (async () => {
            try {
                const urlCal = new URL(CALENDAR_GAME_URL, location.origin).href;
                let pag = await buscarDocFetch(urlCal);
                let parsed = parsearCalendarioJogoDoc(pag.doc);

                // Fallback caso precise descobrir o link "Calendário" no menu direito da página Cidade
                if (!parsed) {
                    const urlCidade = new URL('/World/Popmundo.aspx/City', location.origin).href;
                    const pagCidade = await buscarDocFetch(urlCidade);
                    const linksMenu = Array.from(pagCidade.doc.querySelectorAll?.('#ppm-sidemenu a[href], #ctl00_cphRightColumn a[href]') || []);
                    const linkCal = linksMenu.find(a => /\/City\/Calendar/i.test(a.getAttribute('href') || '')) ||
                        linksMenu.find(a => /^(?:calend[áa]rio|calendar)$/i.test(limparTexto(a.textContent)));
                    if (linkCal) {
                        const href = new URL(linkCal.getAttribute('href'), pagCidade.url).href;
                        pag = await buscarDocFetch(href);
                        parsed = parsearCalendarioJogoDoc(pag.doc);
                    }
                }

                if (!parsed) {
                    throw new Error(tUtils('Tabela do calendário não encontrada.', 'Calendar table not found.'));
                }

                calendarError = '';
                salvarCalendarioCache(parsed);
                renderizarAvisoCalendarioNoJogo();
                return parsed;
            } catch (err) {
                calendarError = err?.message || tUtils('Erro ao carregar calendário.', 'Error loading calendar.');
                return atual;
            } finally {
                calendarLoading = false;
                calendarFetchPromise = null;
                if (estaAberto()) renderizarMonitor();
            }
        })();

        return calendarFetchPromise;
    }

    function renderizarAvisoCalendarioNoJogo() {
        const antigo = document.getElementById(CALENDAR_BANNER_ID);
        if (antigo && antigo.parentNode) {
            antigo.parentNode.removeChild(antigo);
        }

        if (typeof document === 'undefined' || !document.body) return;
        const cal = carregarCalendarioCache();
        if (!cal) return;

        const { todayIso, todayEvent } = obterEventoHojeCalendario(cal, document);
        if (!todayEvent || !Array.isArray(todayEvent.items) || !todayEvent.items.length) return;

        const dismissedIso = String(lerStorage(STORAGE_KEY_MONITOR_CALENDAR_DISMISSED, '') || '');
        if (dismissedIso && dismissedIso === todayEvent.dateIso) return;

        const tema = obterTema();
        const temFrank = todayEvent.items.some(it => it.isFrankDay);
        const nomesStr = todayEvent.items.map(obterNomeItemCalendario).join(', ');
        const isLight = Boolean(tema.isLight);

        const bg = temFrank
            ? (isLight ? '#fef3c7' : 'rgba(120, 53, 15, 0.92)')
            : (isLight ? '#e0f2fe' : 'rgba(12, 74, 110, 0.92)');
        const border = temFrank
            ? (isLight ? '#f59e0b' : '#fbbf24')
            : (isLight ? '#0284c7' : '#38bdf8');
        const txtColor = temFrank
            ? (isLight ? '#78350f' : '#fef3c7')
            : (isLight ? '#0c4a6e' : '#e0f2fe');
        const pillBg = temFrank
            ? (isLight ? '#fde68a' : 'rgba(245, 158, 11, 0.25)')
            : (isLight ? '#bae6fd' : 'rgba(56, 189, 248, 0.22)');

        const banner = document.createElement('div');
        banner.id = CALENDAR_BANNER_ID;
        banner.setAttribute('data-date-iso', todayEvent.dateIso || todayIso);
        banner.style.cssText = [
            'display:flex',
            'align-items:center',
            'justify-content:space-between',
            'gap:10px',
            'flex-wrap:wrap',
            'padding:8px 12px',
            'margin:0 0 8px 0',
            'border-radius:8px',
            `background:${bg}`,
            `border:1px solid ${border}`,
            `border-left:4px solid ${border}`,
            `color:${txtColor}`,
            'font-family:"Segoe UI",system-ui,-apple-system,Arial,sans-serif',
            'font-size:12px',
            'line-height:1.4',
            'box-sizing:border-box',
            'box-shadow:0 3px 10px rgba(0,0,0,0.16)'
        ].join(';');

        const janelaStockholmTexto = temFrank
            ? descreverJanelaStockholmMonitor(todayEvent.dateIso || todayIso, todayEvent.dateStr)
            : '';
        const dicasHoje = obterDicasEventosDiaCalendario(todayEvent);
        const dicasHtml = dicasHoje.map(d =>
            `<div style="margin-top:3px;font-size:11.5px;">${d.icon} ${escaparHtml(d.text)}</div>`
        ).join('');

        banner.innerHTML = `
            <div style="flex:1;min-width:220px;">
                <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                    <span style="padding:1px 7px;border-radius:999px;font-size:10.5px;font-weight:700;background:${pillBg};border:1px solid ${border};">${temFrank ? '🏛️' : '📅'} ${escaparHtml(fmtUtils('Calendário · Dia {d} ({data})', 'Calendar · Day {d} ({data})', { d: todayEvent.day, data: todayEvent.dateStr }))}</span>
                    <strong style="font-size:12.5px;">${escaparHtml(nomesStr)}</strong>
                </div>
                ${janelaStockholmTexto ? `<div style="margin-top:2px;font-size:10.5px;opacity:0.92;">🕐 ${escaparHtml(janelaStockholmTexto)}</div>` : ''}
                ${dicasHtml}
            </div>
            <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
                <button type="button" id="pm-cal-alert-open" style="padding:4px 9px;border-radius:6px;font-size:11px;font-weight:700;cursor:pointer;background:${pillBg};color:${txtColor};border:1px solid ${border};">📅 ${escaparHtml(tUtils('Calendário', 'Calendar'))}</button>
                <button type="button" id="pm-cal-alert-dismiss" title="${escaparHtml(tUtils('Dispensar aviso hoje', 'Dismiss today'))}" style="padding:4px 8px;border-radius:6px;font-size:11px;font-weight:700;cursor:pointer;background:transparent;color:${txtColor};border:1px solid ${border};">✕</button>
            </div>
        `;

        const notifEl = document.getElementById('ppm-notifications');
        const contentEl = document.getElementById('ppm-content') || document.querySelector?.('#ctl00_cphLeftColumn');
        if (contentEl && typeof contentEl.insertBefore === 'function' && contentEl.children?.length) {
            contentEl.insertBefore(banner, contentEl.children[0]);
        } else if (notifEl && notifEl.parentNode && typeof notifEl.parentNode.insertBefore === 'function') {
            notifEl.parentNode.insertBefore(banner, notifEl);
        } else if (contentEl && typeof contentEl.appendChild === 'function') {
            contentEl.appendChild(banner);
        } else {
            banner.style.position = 'fixed';
            banner.style.top = '10px';
            banner.style.left = '50%';
            banner.style.transform = 'translateX(-50%)';
            banner.style.zIndex = '2147483640';
            banner.style.maxWidth = '640px';
            document.body.appendChild(banner);
        }

        const btnOpen = banner.querySelector('#pm-cal-alert-open');
        if (btnOpen) {
            btnOpen.onclick = () => {
                filtroAtivo = 'calendar';
                abrir({ tema: obterTema() });
                if (estaAberto()) {
                    filtroAtivo = 'calendar';
                    renderizarMonitor();
                }
            };
        }
        const btnDismiss = banner.querySelector('#pm-cal-alert-dismiss');
        if (btnDismiss) {
            btnDismiss.onclick = () => {
                salvarStorage(STORAGE_KEY_MONITOR_CALENDAR_DISMISSED, todayEvent.dateIso || todayIso);
                if (banner.parentNode) banner.parentNode.removeChild(banner);
            };
        }
    }

    function injetarEstilosMonitor() {
        if (document.getElementById(MONITOR_STYLES_ID)) return;
        const st = document.createElement('style');
        st.id = MONITOR_STYLES_ID;
        st.textContent = `
            #${MONITOR_WINDOW_ID} * { box-sizing: border-box; }
            #${MONITOR_WINDOW_ID} .pmm-scroll::-webkit-scrollbar { width: 6px; }
            #${MONITOR_WINDOW_ID} .pmm-scroll::-webkit-scrollbar-thumb { background: rgba(148,163,184,0.35); border-radius: 999px; }
        `;
        (document.head || document.documentElement).appendChild(st);
    }

    function parseHTML(html) {
        return new DOMParser().parseFromString(String(html || ''), 'text/html');
    }

    async function buscarDocFetch(url) {
        await pausaSegura();
        const res = await fetch(url, { credentials: 'include' });
        const html = await res.text();
        ultimaRequisicaoMs = Date.now();
        return {
            url: res.url || url,
            doc: validarRespostaFetch(res, html)
        };
    }

    function encontrarBotaoTroca(doc, ddl) {
        if (!doc || !ddl) return null;
        const porId = doc.querySelector("input[id$='_ucCharacterBar_btnChangeCharacter'], input[id*='btnChangeCharacter'], button[id*='btnChangeCharacter']");
        if (porId) return porId;
        const escopo = ddl.parentElement;
        if (escopo) {
            return escopo.querySelector('input[type="image"], input[type="submit"], button, a[href*="__doPostBack"]');
        }
        return null;
    }

    async function enviarPostForm(pageUrl, doc, form, overrides = [], triggerEl = null) {
        const body = new URLSearchParams();
        const formEl = form || doc.querySelector('form') || doc.forms?.[0];
        if (!formEl) throw new Error(tUtils('Formulário não encontrado.', 'Form not found.'));

        Array.from(formEl.querySelectorAll('input, select, textarea')).forEach(el => {
            const nome = el.getAttribute('name') || el.name;
            if (!nome) return;
            const tipo = String(el.getAttribute('type') || '').toLowerCase();
            if ((tipo === 'checkbox' || tipo === 'radio') && !el.checked) return;
            if (['submit', 'button', 'image', 'reset'].includes(tipo)) return;
            body.set(nome, el.value || '');
        });

        ['__VIEWSTATE', '__VIEWSTATEGENERATOR', '__EVENTVALIDATION', '__PREVIOUSPAGE'].forEach(hiddenName => {
            const hEl = doc.querySelector(`input[name="${hiddenName}"]`);
            if (hEl) body.set(hiddenName, hEl.value || '');
        });

        overrides.forEach(([k, v]) => {
            if (k) body.set(k, v);
        });

        if (triggerEl) {
            const tipo = String(triggerEl.getAttribute?.('type') || '').toLowerCase();
            const nomeBtn = triggerEl.getAttribute?.('name') || triggerEl.name || '';
            if (tipo === 'image' && nomeBtn) {
                body.set(`${nomeBtn}.x`, '5');
                body.set(`${nomeBtn}.y`, '5');
            } else if (nomeBtn) {
                body.set(nomeBtn, triggerEl.getAttribute?.('value') || triggerEl.value || triggerEl.textContent || 'Go');
            } else {
                const href = triggerEl.getAttribute?.('href') || '';
                const mPb = href.match(/__doPostBack\(['"]([^'"]+)['"]\s*,\s*['"]([^'"]*)['"]\)/i);
                if (mPb) {
                    body.set('__EVENTTARGET', mPb[1]);
                    body.set('__EVENTARGUMENT', mPb[2]);
                }
            }
        }

        const actionAttr = formEl.getAttribute?.('action') || '';
        const actionUrl = new URL(actionAttr || pageUrl, pageUrl).href;
        await pausaSegura();
        const res = await fetch(actionUrl, {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: body.toString()
        });
        const html = await res.text();
        ultimaRequisicaoMs = Date.now();
        return {
            url: res.url || actionUrl,
            doc: validarRespostaFetch(res, html)
        };
    }

    async function acionarTrocaDropdownFetch(pageUrl, docAtual, guidAlvo) {
        const ddl = docAtual?.querySelector?.("select[id$='_ucCharacterBar_ddlCurrentCharacter'], select[id*='ddlCurrentCharacter']");
        if (!ddl) return null;
        const ddlName = ddl.getAttribute('name') || ddl.name;
        if (!ddlName) return null;
        const btn = encontrarBotaoTroca(docAtual, ddl);
        const form = ddl.form || ddl.closest?.('form') || docAtual.querySelector('form') || docAtual.forms?.[0];
        if (!form) return null;

        if (!btn) {
            return await enviarPostForm(pageUrl, docAtual, form, [
                [ddlName, guidAlvo],
                ['__EVENTTARGET', ddlName],
                ['__EVENTARGUMENT', '']
            ], null);
        }
        return await enviarPostForm(pageUrl, docAtual, form, [[ddlName, guidAlvo]], btn);
    }

    function extrairCardsEscolhaPersonagem(doc) {
        const cards = [];
        const vistosBox = new Set();
        if (!doc) return cards;

        const conteudo = doc.querySelector?.('#ppm-content, #ctl00_cphLeftColumn') || doc.body || doc;
        const boxes = Array.from(conteudo.querySelectorAll?.('.box') || []);
        boxes.forEach(box => {
            if (box.closest?.('#ppm-sidemenu, #ctl00_cphRightColumn') || vistosBox.has(box)) return;
            vistosBox.add(box);

            const h2 = box.querySelector('h2');
            const nomeH2 = limparNomeChar(h2?.textContent || '');
            if (!nomeH2 || /^(?:escolha\s+o\s+personagem|choose\s+(?:a\s+)?character|controlando\s+mais\s+de\s+um\s+personagem|controlling\s+more\s+than\s+one\s+character|menu)$/i.test(nomeH2)) {
                return;
            }

            const btnEscolher = Array.from(box.querySelectorAll('input[type="submit"], button, input[type="button"]')).find(el => {
                const txt = limparNomeChar(el.value || el.textContent || '');
                return /^(?:escolher|choose|select|play)\b/i.test(txt);
            }) || null;

            const idHolder = box.querySelector('.idHolder');
            const txtIdHolder = limparTexto(idHolder?.textContent);
            let id = /^\d+$/.test(txtIdHolder) ? txtIdHolder : '';
            if (!id) {
                const linkChar = box.querySelector('a[href*="/Character/"]');
                const mLink = (linkChar?.getAttribute('href') || '').match(/\/Character\/(?:[^/]+\/)?(\d+)(?:[/?#]|$)/i);
                if (mLink && mLink[1]) id = String(mLink[1]);
            }

            if (!btnEscolher && !id) return;
            cards.push({ id, nome: nomeH2, box, btnEscolher });
        });
        return cards;
    }

    function descobrirUrlDiarioProprio(docOverview) {
        const links = Array.from(docOverview?.querySelectorAll?.('a[href*="/World/Popmundo.aspx/Character/Diary"]') || []);
        const linkProprio = links.find(a => /\/Character\/Diary\/?$/i.test((a.getAttribute('href') || '').split(/[?#]/)[0]));
        const escolhido = linkProprio || links[0];
        if (escolhido) {
            try {
                return new URL(escolhido.getAttribute('href'), location.origin).href;
            } catch (_) { /* ignore */ }
        }
        return new URL('/World/Popmundo.aspx/Character/Diary', location.origin).href;
    }

    async function buscarProximaPaginaDiarioFetch(curDoc, curUrl, nextPageNum) {
        const pagerLinks = Array.from(curDoc.querySelectorAll('.pager a, .pagination a, [id*="Pager"] a') || []);
        const nextNum = String(nextPageNum);
        const nextLink = pagerLinks.find(a => {
            const txt = limparTexto(a.textContent);
            return txt === nextNum || /^(?:»|›|pr[óo]xim[ao]?|next)$/i.test(txt);
        });
        if (!nextLink) return null;

        const href = String(nextLink.getAttribute('href') || '');
        const onclick = String(nextLink.getAttribute('onclick') || '');
        const pb = (href + ' ' + onclick).match(/__doPostBack\(['"]([^'"]+)['"]\s*,\s*['"]([^'"]*)['"]\)/i);
        if (pb) {
            const form = curDoc.querySelector('form') || curDoc.forms?.[0];
            if (!form) return null;
            return await enviarPostForm(curUrl, curDoc, form, [
                ['__EVENTTARGET', pb[1]],
                ['__EVENTARGUMENT', pb[2]]
            ], null);
        }
        if (href && !href.startsWith('#') && !/^javascript:/i.test(href)) {
            return await buscarDocFetch(new URL(href, curUrl).href);
        }
        return null;
    }

    async function coletarDiarioEAnalisar(docOverview) {
        const diaryUrl = descobrirUrlDiarioProprio(docOverview);
        const pag1 = await buscarDocFetch(diaryUrl);
        let { entries, lastDate } = extrairEntradasDiarioMonitor(pag1.doc, '', 0);
        let analysis = analisarDiarioMonitor(entries);

        // Página 2 só é buscada se não houve nem alerta nem troca de foco na página 1
        if (!analysis.foundFocusChange && analysis.alerts.length === 0 && MAX_DIARY_PAGES > 1) {
            try {
                const pag2 = await buscarProximaPaginaDiarioFetch(pag1.doc, pag1.url, 2);
                if (pag2?.doc) {
                    const extra = extrairEntradasDiarioMonitor(pag2.doc, lastDate, 1);
                    if (extra.entries.length > 0) {
                        entries = entries.concat(extra.entries);
                        analysis = analisarDiarioMonitor(entries);
                    }
                }
            } catch (_) { /* ignore pagination failure */ }
        }
        return analysis;
    }

    function criarIframeOcultoMonitor() {
        const antigo = document.getElementById('pm-monitor-hidden-frame');
        if (antigo) antigo.remove();
        const iframe = document.createElement('iframe');
        iframe.id = 'pm-monitor-hidden-frame';
        iframe.style.cssText = 'position:fixed;left:-10000px;top:-10000px;width:1024px;height:768px;border:0;opacity:0;pointer-events:none;';
        document.body.appendChild(iframe);
        return iframe;
    }

    function aguardarLoadIframe(iframe, triggerFn = null, timeoutMs = 25000) {
        return new Promise((resolve, reject) => {
            let finalizado = false;
            let pollTimer = null;
            try {
                if (iframe.contentDocument) iframe.contentDocument.__pmMonOldDoc = true;
            } catch (_) { /* ignore */ }

            const limpar = () => {
                clearTimeout(timer);
                if (pollTimer) {
                    clearInterval(pollTimer);
                    pollTimer = null;
                }
                iframe.removeEventListener('load', onLoad);
            };

            const concluir = (err = null) => {
                if (finalizado) return;
                finalizado = true;
                limpar();
                if (err) {
                    reject(err);
                    return;
                }
                setTimeout(() => resolve(iframe.contentDocument), 90);
            };

            const timer = setTimeout(() => {
                concluir(new Error(tUtils('Tempo esgotado ao carregar personagem em segundo plano.', 'Timed out loading character in background.')));
            }, timeoutMs);

            function onLoad() {
                if (finalizado) return;
                try {
                    const doc = iframe.contentDocument;
                    if (!doc || doc.location?.href === 'about:blank') return;
                } catch (_) { /* ignore */ }
                concluir();
            }

            pollTimer = setInterval(() => {
                if (finalizado) return;
                try {
                    const doc = iframe.contentDocument;
                    if (doc && !doc.__pmMonOldDoc && doc.location?.href !== 'about:blank' && doc.readyState === 'complete' && doc.body?.children?.length > 0) {
                        concluir();
                    }
                } catch (_) { /* ignore */ }
            }, 200);

            iframe.addEventListener('load', onLoad);
            if (typeof triggerFn === 'function') {
                try {
                    triggerFn();
                } catch (err) {
                    concluir(err);
                }
            }
        });
    }

    async function acionarTrocaDropdownIframe(iframe, docAtual, guidAlvo) {
        const ddl = docAtual?.querySelector?.("select[id$='_ucCharacterBar_ddlCurrentCharacter'], select[id*='ddlCurrentCharacter']");
        if (!ddl) throw new Error(tUtils('Caixa de personagem não encontrada.', 'Character dropdown not found.'));
        ddl.value = guidAlvo;
        const btn = encontrarBotaoTroca(docAtual, ddl);
        const controlName = btn?.name || (ddl.name ? ddl.name.replace(/ddlCurrentCharacter$/, 'btnChangeCharacter') : '');

        return await aguardarLoadIframe(iframe, () => {
            const form = ddl.form || docAtual.forms?.[0];
            if (form && controlName) {
                const evTarget = form.querySelector('input[name="__EVENTTARGET"]');
                const evArg = form.querySelector('input[name="__EVENTARGUMENT"]');
                if (evTarget) evTarget.value = controlName;
                if (evArg) evArg.value = '';
            }
            if (btn && typeof btn.click === 'function') {
                btn.click();
            } else if (controlName && typeof iframe.contentWindow?.__doPostBack === 'function') {
                iframe.contentWindow.__doPostBack(controlName, '');
            } else if (form) {
                form.submit();
            } else {
                throw new Error(tUtils('Botão de troca não encontrado.', 'Switch button not found.'));
            }
        });
    }

    function esperar(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    function atualizarProgresso(texto) {
        progressoTexto = texto || '';
        renderizarMonitor();
    }

    function lerContextoDropdown(doc) {
        const ddl = doc?.querySelector?.("select[id$='_ucCharacterBar_ddlCurrentCharacter'], select[id*='ddlCurrentCharacter']");
        if (!ddl || !ddl.options || !ddl.options.length) return null;

        const guidAnterior = String(ddl.value || '').trim();
        const optAtiva = ddl.selectedIndex >= 0 ? ddl.options[ddl.selectedIndex] : null;
        const nomeAtivoBarra = limparNomeChar(optAtiva?.text || optAtiva?.textContent || '');

        let optSelecao = null;
        const opcoesDropdownChars = [];
        Array.from(ddl.options).forEach(opt => {
            const nome = limparNomeChar(opt.text || opt.textContent || '');
            const val = String(opt.value || '').trim();
            if (!nome || /^-{2,}$/.test(nome) || !val) return;
            if (ehOpcaoSelecaoPersonagem(nome)) {
                if (!optSelecao) optSelecao = { nome, value: val };
                return;
            }
            if (val === '-1' || val === '0') return;
            opcoesDropdownChars.push({ nome, guid: val });
        });

        return { guidAnterior, nomeAtivoBarra, optSelecao, opcoesDropdownChars };
    }

    function descobrirUrlMusicasProprio(docOverview) {
        const escopos = [
            docOverview?.getElementById?.('ppm-sidemenu'),
            docOverview?.querySelector?.('#ctl00_cphRightColumn'),
            docOverview
        ].filter(Boolean);

        for (let i = 0; i < escopos.length; i++) {
            const esc = escopos[i];
            const noSidebar = i < 2;
            const links = Array.from(esc.querySelectorAll?.('a[href]') || []);
            const porHref = links.find(a => /\/Character\/(?:Songs|Music|Compositions)(?:\/\d+)?(?:[/?#]|$)/i.test(a.getAttribute?.('href') || ''));
            if (porHref) {
                try {
                    return new URL(porHref.getAttribute('href'), location.origin).href;
                } catch (_) { /* ignore */ }
            }
            const porTexto = links.find(a =>
                /^(?:m[úu]sicas|songs)$/i.test(limparTexto(a.textContent)) &&
                (noSidebar || !/\/Artist\//i.test(a.getAttribute?.('href') || ''))
            );
            if (porTexto) {
                try {
                    return new URL(porTexto.getAttribute('href'), location.origin).href;
                } catch (_) { /* ignore */ }
            }
        }
        return new URL('/World/Popmundo.aspx/Character/Songs', location.origin).href;
    }

    async function coletarStatusBhPersonagem(docOverview, overviewInfo) {
        const age = typeof overviewInfo?.age === 'number' ? overviewInfo.age : null;
        if (age !== null && age < 16) {
            return avaliarBhPersonagem(null, null, age);
        }

        const urlMusicas = descobrirUrlMusicasProprio(docOverview);
        const pagMusicas = await buscarDocFetch(urlMusicas);
        const lista = extrairListaMusicasPersonagem(pagMusicas.doc, pagMusicas.url);
        if (!lista.length) {
            try {
                const dbgContent = pagMusicas.doc.querySelector?.('#ppm-content, #ctl00_cphLeftColumn') || pagMusicas.doc.body;
                const dbgBoxes = Array.from(dbgContent?.querySelectorAll?.('.box h2') || []).map(h => limparTexto(h.textContent));
                const dbgLinks = Array.from(dbgContent?.querySelectorAll?.('a[href]') || []).slice(0, 12).map(a => ({
                    txt: limparTexto(a.textContent),
                    href: a.getAttribute('href')
                }));
                console.info('[Popmundo Utils - Monitor BH] 0 músicas extraídas', {
                    char: overviewInfo?.name,
                    urlMusicas,
                    finalUrl: pagMusicas.url,
                    boxes: dbgBoxes,
                    sampleLinks: dbgLinks
                });
            } catch (_) { /* ignore */ }
            return { status: 'none', age, songName: '', writtenDate: '', daysSince: null, daysRemaining: null, ready: false, totalSongs: 0 };
        }

        const cache = carregarCacheMusicas();
        let cacheAlterado = false;
        let fetchesSemCache = 0;
        const normChar = normalizarComparacao(overviewInfo?.name || '');
        const charId = String(overviewInfo?.id || '').trim();

        for (const item of lista) {
            if (cancelarSolicitado) break;
            let info = cache[item.songId] || null;
            const cacheValido = info && typeof info.mel === 'number' && typeof info.letN === 'number';
            if (!cacheValido) {
                if (fetchesSemCache >= MAX_SONGS_UNCACHED_PER_CHAR) break;
                fetchesSemCache += 1;
                const pagSong = await buscarDocFetch(item.url);
                const parsed = extrairDetalhesMusicaMonitor(pagSong.doc, item.name);
                if (parsed) {
                    info = {
                        songId: item.songId,
                        name: parsed.name || item.name,
                        mel: parsed.mel,
                        letN: parsed.letN,
                        isBh: parsed.isBh,
                        writtenDate: parsed.writtenDate || '',
                        authorName: parsed.authorName || '',
                        authorId: parsed.authorId || ''
                    };
                    cache[item.songId] = info;
                    cacheAlterado = true;
                }
            }
            if (!info || !info.isBh) continue;

            // Garante que a BH foi composta pelo próprio personagem (caso haja música adquirida)
            const autorConfere =
                (!info.authorId && !info.authorName) ||
                (charId && info.authorId && charId === String(info.authorId)) ||
                (normChar && info.authorName && normalizarComparacao(info.authorName) === normChar);
            if (!autorConfere) continue;

            if (cacheAlterado) salvarCacheMusicas(cache);
            return avaliarBhPersonagem(info, null, age);
        }

        if (cacheAlterado) salvarCacheMusicas(cache);
        return { status: 'none', age, songName: '', writtenDate: '', daysSince: null, daysRemaining: null, ready: false, totalSongs: lista.length };
    }

    function montarRegistroPersonagem(overview, nomeFallback, diaryAnalysis, isCurrent, bhStatus = null) {
        const info = {
            id: overview?.id || '',
            name: overview?.name || nomeFallback || 'Personagem',
            age: typeof overview?.age === 'number' ? overview.age : null,
            mood: typeof overview?.mood === 'number' ? overview.mood : null,
            health: typeof overview?.health === 'number' ? overview.health : null,
            focusFree: overview?.focusFree || '',
            focusCareer: overview?.focusCareer || '',
            lastDiaryFocusChange: diaryAnalysis?.lastFocusChange || null,
            bhStatus: bhStatus || null,
            isCurrent: Boolean(isCurrent)
        };
        info.alerts = montarAlertasCompletosPersonagem(info, diaryAnalysis, bhStatus);
        return info;
    }

    async function coletarRegistroCompleto(docOverview, overview, nomeFallback, isCurrent) {
        const diario = await coletarDiarioEAnalisar(docOverview);
        const ovComNome = { ...overview, name: overview?.name || nomeFallback };
        let bhStatus = null;
        try {
            bhStatus = await coletarStatusBhPersonagem(docOverview, ovComNome);
        } catch (err) {
            console.warn('[Popmundo Utils - Monitor] Falha ao ler BH de', ovComNome.name, err);
        }
        return montarRegistroPersonagem(ovComNome, nomeFallback, diario, isCurrent, bhStatus);
    }

    function encontrarGuidNoDropdownDoc(doc, nomeAlvo) {
        const ctxDoc = lerContextoDropdown(doc);
        if (!ctxDoc) return '';
        const normAlvo = normalizarComparacao(nomeAlvo);
        if (!normAlvo) return '';
        const exato = ctxDoc.opcoesDropdownChars.find(o => normalizarComparacao(o.nome) === normAlvo);
        return exato ? exato.guid : '';
    }

    function marcarCharAtivoNoSnapshot(alvoInfo) {
        const snap = carregarSnapshot();
        if (!snap || !Array.isArray(snap.chars)) return;
        const normAlvo = normalizarComparacao(alvoInfo?.name || '');
        const updated = snap.chars.map(c => {
            const bateId = alvoInfo?.id && c.id && String(c.id) === String(alvoInfo.id);
            const bateNome = normAlvo && normalizarComparacao(c.name) === normAlvo;
            return { ...c, isCurrent: Boolean(bateId || bateNome) };
        });
        salvarSnapshot({ ...snap, chars: updated });
    }

    async function irParaPersonagem(charInfo, btnEl = null) {
        if (emVarredura || emTrocaChar || !charInfo) return;
        emTrocaChar = true;
        erroTexto = '';
        if (btnEl) {
            btnEl.disabled = true;
            btnEl.textContent = tUtils('Indo...', 'Going...');
        }

        const urlCharBase = new URL('/World/Popmundo.aspx/Character', location.origin).href;
        try {
            const ctxLocal = lerContextoDropdown(document);
            const normAlvo = normalizarComparacao(charInfo.name);
            const jaAtivo = Boolean(charInfo.isCurrent) ||
                (ctxLocal?.nomeAtivoBarra && normalizarComparacao(ctxLocal.nomeAtivoBarra) === normAlvo);

            if (jaAtivo) {
                marcarCharAtivoNoSnapshot(charInfo);
                window.location.assign(urlCharBase);
                return;
            }

            // 1) Verifica se há GUID direto no dropdown da página atual ou em /Character
            let guidDireto = encontrarGuidNoDropdownDoc(document, charInfo.name);
            let docBase = document;
            let urlBase = location.href;

            if (!guidDireto) {
                const pagChar = await buscarDocFetch(urlCharBase);
                docBase = pagChar.doc;
                urlBase = pagChar.url;
                guidDireto = encontrarGuidNoDropdownDoc(docBase, charInfo.name);
            }

            if (guidDireto) {
                const resTroca = await acionarTrocaDropdownFetch(urlBase, docBase, guidDireto);
                if (resTroca) {
                    marcarCharAtivoNoSnapshot(charInfo);
                    window.location.assign(urlCharBase);
                    return;
                }
            }

            // 2) Se não está no dropdown direto, usa "Ir para a página de seleção de personagem"
            const ctxBase = lerContextoDropdown(docBase);
            if (!ctxBase?.optSelecao) {
                throw new Error(tUtils('Personagem não encontrado na conta.', 'Character not found in account.'));
            }

            const pagChoose = await acionarTrocaDropdownFetch(urlBase, docBase, ctxBase.optSelecao.value);
            const cards = pagChoose ? extrairCardsEscolhaPersonagem(pagChoose.doc) : [];
            const cardAlvo = cards.find(c => (charInfo.id && c.id === charInfo.id) || normalizarComparacao(c.nome) === normAlvo);

            if (cardAlvo?.btnEscolher) {
                const formCard = cardAlvo.btnEscolher.closest?.('form') || pagChoose.doc.querySelector('form') || pagChoose.doc.forms?.[0];
                await enviarPostForm(pagChoose.url, pagChoose.doc, formCard, [], cardAlvo.btnEscolher);
                marcarCharAtivoNoSnapshot(charInfo);
                window.location.assign(urlCharBase);
                return;
            }

            // Fallback por iframe oculto para ChooseCharacter
            const iframe = criarIframeOcultoMonitor();
            try {
                let docIfr = await aguardarLoadIframe(iframe, () => { iframe.src = urlCharBase; });
                docIfr = await acionarTrocaDropdownIframe(iframe, docIfr, ctxBase.optSelecao.value);
                const cardsI = extrairCardsEscolhaPersonagem(docIfr);
                const cardI = cardsI.find(c => (charInfo.id && c.id === charInfo.id) || normalizarComparacao(c.nome) === normAlvo);
                if (!cardI?.btnEscolher) {
                    throw new Error(tUtils('Personagem não encontrado na seleção.', 'Character not found in selection.'));
                }
                await aguardarLoadIframe(iframe, () => cardI.btnEscolher.click());
                marcarCharAtivoNoSnapshot(charInfo);
                window.location.assign(urlCharBase);
            } finally {
                if (iframe && iframe.parentNode) iframe.parentNode.removeChild(iframe);
            }
        } catch (err) {
            erroTexto = err?.message || tUtils('Erro ao ir para o personagem.', 'Failed to switch character.');
            emTrocaChar = false;
            renderizarMonitor();
        }
    }

    async function verificarOverviewCompleto(pag, urlCharBase) {
        const dados = extrairDadosOverviewMonitor(pag?.doc);
        if (dados.mood === null && dados.health === null) {
            const pagChar = await buscarDocFetch(urlCharBase);
            return {
                pag: pagChar,
                overview: extrairDadosOverviewMonitor(pagChar.doc)
            };
        }
        return { pag, overview: dados };
    }

    async function executarVarreduraConta() {
        if (emVarredura) return;

        if (/\/Login\.aspx/i.test(location.pathname || '') || document.querySelector('#ctl00_cphLeftColumn input[type="password"]')) {
            erroTexto = tUtils('Faça login no Popmundo para usar o Monitor.', 'Log in to Popmundo to use the Monitor.');
            renderizarMonitor();
            return;
        }

        emVarredura = true;
        cancelarSolicitado = false;
        erroTexto = '';
        atualizarProgresso(tUtils('Identificando personagens da conta...', 'Detecting account characters...'));

        const urlCharBase = new URL('/World/Popmundo.aspx/Character', location.origin).href;
        let resultados = [];
        let pagAtual = null;
        let guidAnterior = '';
        let nomeAtivoBarra = '';
        let idAtivoInicial = '';
        let restaurado = false;

        async function restaurarPorFetch(pag) {
            if (restaurado || !guidAnterior || !pag?.doc) return;
            try {
                const ddlI = pag.doc.querySelector("select[id$='_ucCharacterBar_ddlCurrentCharacter'], select[id*='ddlCurrentCharacter']");
                if (ddlI && Array.from(ddlI.options || []).some(o => String(o.value || '').trim() === guidAnterior)) {
                    await acionarTrocaDropdownFetch(pag.url, pag.doc, guidAnterior);
                    restaurado = true;
                    return;
                }
                const cards = extrairCardsEscolhaPersonagem(pag.doc);
                const normAtivo = normalizarComparacao(nomeAtivoBarra);
                const cardAlvo =
                    cards.find(c => idAtivoInicial && c.id === idAtivoInicial) ||
                    cards.find(c => normAtivo && normalizarComparacao(c.nome) === normAtivo);
                if (cardAlvo?.btnEscolher) {
                    const formCard = cardAlvo.btnEscolher.closest?.('form') || pag.doc.querySelector('form') || pag.doc.forms?.[0];
                    await enviarPostForm(pag.url, pag.doc, formCard, [], cardAlvo.btnEscolher);
                    restaurado = true;
                }
            } catch (_) { /* best-effort restore */ }
        }

        try {
            pagAtual = await buscarDocFetch(urlCharBase);
            const ctx = lerContextoDropdown(pagAtual.doc) || lerContextoDropdown(document);

            if (!ctx || (!ctx.optSelecao && ctx.opcoesDropdownChars.length <= 1)) {
                const ovUnico = extrairDadosOverviewMonitor(pagAtual.doc);
                if (!ovUnico.name && ctx?.nomeAtivoBarra) ovUnico.name = ctx.nomeAtivoBarra;
                resultados.push(await coletarRegistroCompleto(pagAtual.doc, ovUnico, ctx?.nomeAtivoBarra || ovUnico.name, true));
                salvarSnapshot({
                    scannedAtMs: Date.now(),
                    totalChars: resultados.length,
                    chars: resultados
                });
                return;
            }

            guidAnterior = ctx.guidAnterior;
            nomeAtivoBarra = ctx.nomeAtivoBarra;
            const normAtivo = normalizarComparacao(nomeAtivoBarra);

            // Coleta primeiro o personagem já ativo (evita troca extra desnecessária)
            let registroInicial = null;
            if (nomeAtivoBarra && !ehOpcaoSelecaoPersonagem(nomeAtivoBarra)) {
                atualizarProgresso(fmtUtils('Verificando 1: {name}...', 'Checking 1: {name}...', { name: nomeAtivoBarra }));
                const ovIni = extrairDadosOverviewMonitor(pagAtual.doc);
                if (!ovIni.name) ovIni.name = nomeAtivoBarra;
                idAtivoInicial = ovIni.id;
                registroInicial = await coletarRegistroCompleto(pagAtual.doc, ovIni, nomeAtivoBarra, true);
                resultados.push(registroInicial);
            }

            if (ctx.optSelecao) {
                let pagChoose = await acionarTrocaDropdownFetch(pagAtual.url, pagAtual.doc, ctx.optSelecao.value);
                let cards = pagChoose ? extrairCardsEscolhaPersonagem(pagChoose.doc) : [];

                // Fallback por iframe se fetch POST não retornou a tela ChooseCharacter
                if (!cards.length) {
                    const iframe = criarIframeOcultoMonitor();
                    let docIfr = null;
                    let ifrRestaurado = false;

                    async function restaurarIframe(docCur) {
                        if (ifrRestaurado || !guidAnterior || !docCur) return;
                        try {
                            const ddlI = docCur.querySelector("select[id$='_ucCharacterBar_ddlCurrentCharacter'], select[id*='ddlCurrentCharacter']");
                            if (ddlI && Array.from(ddlI.options || []).some(o => String(o.value || '').trim() === guidAnterior)) {
                                await acionarTrocaDropdownIframe(iframe, docCur, guidAnterior);
                                ifrRestaurado = true;
                                return;
                            }
                            const cardsI = extrairCardsEscolhaPersonagem(docCur);
                            const alvoI = cardsI.find(c => idAtivoInicial && c.id === idAtivoInicial) ||
                                cardsI.find(c => normAtivo && normalizarComparacao(c.nome) === normAtivo);
                            if (alvoI?.btnEscolher) {
                                await aguardarLoadIframe(iframe, () => alvoI.btnEscolher.click());
                                ifrRestaurado = true;
                            }
                        } catch (_) { /* ignore */ }
                    }

                    try {
                        docIfr = await aguardarLoadIframe(iframe, () => { iframe.src = urlCharBase; });
                        docIfr = await acionarTrocaDropdownIframe(iframe, docIfr, ctx.optSelecao.value);
                        cards = extrairCardsEscolhaPersonagem(docIfr);

                        const total = Math.max(cards.length, resultados.length);
                        for (let i = 0; i < cards.length; i++) {
                            if (cancelarSolicitado) break;
                            const cardInfo = cards[i];
                            const mesmoInicial = registroInicial && (
                                (registroInicial.id && cardInfo.id && registroInicial.id === cardInfo.id) ||
                                normalizarComparacao(cardInfo.nome) === normAtivo
                            );
                            if (mesmoInicial) continue;

                            const cardAtual = extrairCardsEscolhaPersonagem(docIfr).find(
                                c => normalizarComparacao(c.nome) === normalizarComparacao(cardInfo.nome)
                            );
                            if (!cardAtual?.btnEscolher) continue;

                            atualizarProgresso(fmtUtils('Verificando {n}/{total}: {name}...', 'Checking {n}/{total}: {name}...', {
                                n: resultados.length + 1,
                                total,
                                name: cardInfo.nome
                            }));

                            docIfr = await aguardarLoadIframe(iframe, () => cardAtual.btnEscolher.click());
                            let ov = extrairDadosOverviewMonitor(docIfr);
                            let docRef = docIfr;
                            if (ov.mood === null && ov.health === null) {
                                const pagOv = await buscarDocFetch(urlCharBase);
                                ov = extrairDadosOverviewMonitor(pagOv.doc);
                                docRef = pagOv.doc;
                            }
                            resultados.push(await coletarRegistroCompleto(docRef, ov, cardInfo.nome, false));

                            const ddlVolta = docIfr.querySelector("select[id$='_ucCharacterBar_ddlCurrentCharacter'], select[id*='ddlCurrentCharacter']");
                            const optSelVolta = Array.from(ddlVolta?.options || []).find(o => ehOpcaoSelecaoPersonagem(o.text || o.textContent || ''));
                            if (optSelVolta) {
                                docIfr = await acionarTrocaDropdownIframe(iframe, docIfr, optSelVolta.value);
                            }
                            await esperar(120);
                        }
                        await restaurarIframe(docIfr);
                        restaurado = ifrRestaurado;
                    } finally {
                        if (!ifrRestaurado && docIfr) await restaurarIframe(docIfr);
                        if (iframe && iframe.parentNode) iframe.parentNode.removeChild(iframe);
                    }
                } else {
                    pagAtual = pagChoose;
                    const total = Math.max(cards.length, resultados.length);
                    const pendentes = cards.filter(c => {
                        if (!registroInicial) return true;
                        if (registroInicial.id && c.id && registroInicial.id === c.id) return false;
                        return normalizarComparacao(c.nome) !== normAtivo;
                    });

                    for (const alvo of pendentes) {
                        if (cancelarSolicitado) break;
                        const normAlvo = normalizarComparacao(alvo.nome);

                        // Tenta trocar direto pelo dropdown atual (1 requisição a menos por char!)
                        const guidDireto = encontrarGuidNoDropdownDoc(pagAtual.doc, alvo.nome);
                        if (guidDireto) {
                            atualizarProgresso(fmtUtils('Verificando {n}/{total}: {name}...', 'Checking {n}/{total}: {name}...', {
                                n: resultados.length + 1,
                                total,
                                name: alvo.nome
                            }));
                            const prox = await acionarTrocaDropdownFetch(pagAtual.url, pagAtual.doc, guidDireto);
                            if (prox) {
                                pagAtual = prox;
                                const verif = await verificarOverviewCompleto(pagAtual, urlCharBase);
                                resultados.push(await coletarRegistroCompleto(verif.pag.doc, verif.overview, alvo.nome, false));
                                continue;
                            }
                        }

                        // Caso contrário, volta para ChooseCharacter se ainda não estiver nela
                        let cardAtual = extrairCardsEscolhaPersonagem(pagAtual.doc).find(c => normalizarComparacao(c.nome) === normAlvo);
                        if (!cardAtual?.btnEscolher) {
                            const ddlVolta = pagAtual.doc.querySelector("select[id$='_ucCharacterBar_ddlCurrentCharacter'], select[id*='ddlCurrentCharacter']");
                            const optSelVolta = Array.from(ddlVolta?.options || []).find(o => ehOpcaoSelecaoPersonagem(o.text || o.textContent || ''));
                            if (optSelVolta) {
                                const voltar = await acionarTrocaDropdownFetch(pagAtual.url, pagAtual.doc, optSelVolta.value);
                                if (voltar) pagAtual = voltar;
                            }
                            cardAtual = extrairCardsEscolhaPersonagem(pagAtual.doc).find(c => normalizarComparacao(c.nome) === normAlvo);
                        }
                        if (!cardAtual?.btnEscolher) continue;

                        atualizarProgresso(fmtUtils('Verificando {n}/{total}: {name}...', 'Checking {n}/{total}: {name}...', {
                            n: resultados.length + 1,
                            total,
                            name: alvo.nome
                        }));

                        const formCard = cardAtual.btnEscolher.closest?.('form') || pagAtual.doc.querySelector('form') || pagAtual.doc.forms?.[0];
                        pagAtual = await enviarPostForm(pagAtual.url, pagAtual.doc, formCard, [], cardAtual.btnEscolher);

                        const verif = await verificarOverviewCompleto(pagAtual, urlCharBase);
                        resultados.push(await coletarRegistroCompleto(verif.pag.doc, verif.overview, alvo.nome, false));
                    }

                    await restaurarPorFetch(pagAtual);
                }
            } else {
                const total = ctx.opcoesDropdownChars.length;
                const pendentes = ctx.opcoesDropdownChars.filter(o => {
                    if (guidAnterior && o.guid === guidAnterior) return false;
                    return !registroInicial || normalizarComparacao(o.nome) !== normAtivo;
                });

                for (const pend of pendentes) {
                    if (cancelarSolicitado) break;
                    atualizarProgresso(fmtUtils('Verificando {n}/{total}: {name}...', 'Checking {n}/{total}: {name}...', {
                        n: resultados.length + 1,
                        total,
                        name: pend.nome
                    }));

                    const prox = await acionarTrocaDropdownFetch(pagAtual.url, pagAtual.doc, pend.guid);
                    if (!prox) break;
                    pagAtual = prox;

                    const verif = await verificarOverviewCompleto(pagAtual, urlCharBase);
                    resultados.push(await coletarRegistroCompleto(verif.pag.doc, verif.overview, pend.nome, false));
                }

                await restaurarPorFetch(pagAtual);
            }

            if (resultados.length > 0) {
                salvarSnapshot({
                    scannedAtMs: Date.now(),
                    totalChars: resultados.length,
                    chars: resultados
                });
            }
        } catch (err) {
            console.error('[Popmundo Utils - Monitor] Erro na varredura:', err);
            erroTexto = err?.message || tUtils('Erro ao verificar personagens.', 'Error checking characters.');
        } finally {
            if (!restaurado && pagAtual) {
                await restaurarPorFetch(pagAtual);
            }
            emVarredura = false;
            cancelarSolicitado = false;
            progressoTexto = '';
            renderizarMonitor();
        }
    }

    function formatarHoraLocal(ms) {
        if (!ms) return '—';
        try {
            const d = new Date(ms);
            const hh = String(d.getHours()).padStart(2, '0');
            const mm = String(d.getMinutes()).padStart(2, '0');
            const ss = String(d.getSeconds()).padStart(2, '0');
            return `${hh}:${mm}:${ss}`;
        } catch (_) {
            return '—';
        }
    }

    function descreverAlerta(alerta) {
        const quando = (alerta.date || alerta.time)
            ? ` (${[alerta.date, alerta.time].filter(Boolean).join(' ')})`
            : '';

        switch (alerta.type) {
            case 'health_low':
                return {
                    icon: '❤️',
                    severity: 'danger',
                    text: fmtUtils('Saúde abaixo de 80% ({val}%)', 'Health below 80% ({val}%)', { val: alerta.value })
                };
            case 'mood_low':
                return {
                    icon: '😊',
                    severity: 'warn',
                    text: fmtUtils('Humor abaixo de 80% ({val}%)', 'Mood below 80% ({val}%)', { val: alerta.value })
                };
            case 'focus_bored':
                return {
                    icon: '⚠️',
                    severity: 'warn',
                    text: fmtUtils(
                        'Objetivo de carreira repetitivo ("Saco...") — troque o foco.{quando}',
                        'Repetitive career focus ("Boring...") — change focus.{quando}',
                        { quando }
                    )
                };
            case 'composition_done':
                return {
                    icon: '🎵',
                    severity: 'warn',
                    text: fmtUtils(
                        'Composição concluída ({alvo}) — troque o foco de carreira.{quando}',
                        'Composition finished ({alvo}) — change career focus.{quando}',
                        { alvo: alerta.target || '—', quando }
                    )
                };
            case 'skill_expert':
                return {
                    icon: '🎓',
                    severity: 'warn',
                    text: fmtUtils(
                        'Habilidade completa / Expert ({alvo}) — troque o foco ou para outra habilidade.{quando}',
                        'Skill completed / Expert ({alvo}) — change focus or study another skill.{quando}',
                        { alvo: alerta.target || '—', quando }
                    )
                };
            case 'bh_ready':
                return {
                    icon: '🎼',
                    severity: 'info',
                    text: fmtUtils(
                        'Já pode compor música BH! (Última BH: {alvo} em {data} — há {dias} dias)',
                        'Ready to compose a BH song! (Last BH: {alvo} on {data} — {dias} days ago)',
                        { alvo: alerta.target || 'BH', data: alerta.date || '—', dias: alerta.daysSince ?? 60 }
                    )
                };
            default:
                return {
                    icon: '⚠️',
                    severity: 'warn',
                    text: escaparHtml(alerta.type || '')
                };
        }
    }

    function corBadgeVital(val, isLight) {
        if (typeof val !== 'number') {
            return isLight
                ? { bg: '#f1f5f9', border: '#cbd5e1', color: '#475569' }
                : { bg: 'rgba(148,163,184,0.12)', border: 'rgba(148,163,184,0.32)', color: '#cbd5e1' };
        }
        if (val < HEALTH_MOOD_THRESHOLD) {
            return isLight
                ? { bg: '#fee2e2', border: '#f87171', color: '#b91c1c' }
                : { bg: 'rgba(239,68,68,0.18)', border: 'rgba(248,113,113,0.55)', color: '#fca5a5' };
        }
        return isLight
            ? { bg: '#dcfce7', border: '#4ade80', color: '#15803d' }
            : { bg: 'rgba(34,197,94,0.16)', border: 'rgba(74,222,128,0.45)', color: '#86efac' };
    }

    function corAlerta(severity, isLight) {
        if (severity === 'danger') {
            return isLight
                ? { bg: '#fee2e2', border: '#f87171', color: '#991b1b' }
                : { bg: 'rgba(239,68,68,0.16)', border: 'rgba(248,113,113,0.45)', color: '#fecaca' };
        }
        if (severity === 'info') {
            return isLight
                ? { bg: '#e0f2fe', border: '#38bdf8', color: '#0369a1' }
                : { bg: 'rgba(56,189,248,0.16)', border: 'rgba(56,189,248,0.48)', color: '#bae6fd' };
        }
        return isLight
            ? { bg: '#fef3c7', border: '#f59e0b', color: '#92400e' }
            : { bg: 'rgba(245,158,11,0.15)', border: 'rgba(251,191,36,0.42)', color: '#fde68a' };
    }

    function atualizarEstadoVisualJanela() {
        const win = document.getElementById(MONITOR_WINDOW_ID);
        if (!win) return;

        const tema = obterTema();
        win.style.background = tema.bg;
        win.style.color = tema.text;
        win.style.borderColor = tema.border;

        const hdr = win.querySelector('#pm-monitor-hdr');
        if (hdr) {
            hdr.style.background = tema.headerBg || tema.surface;
            hdr.style.borderBottomColor = tema.cardBorder;
        }
        const titleEl = win.querySelector('.pmw-shell-title');
        if (titleEl) {
            titleEl.style.color = tema.headerText || tema.text;
        }
        const iconBadge = win.querySelector('.pmw-shell-icon');
        if (iconBadge) {
            if (tema.headerIsDark) {
                iconBadge.style.background = 'rgba(255,255,255,0.18)';
                iconBadge.style.borderColor = 'rgba(255,255,255,0.45)';
                iconBadge.style.color = '#ffffff';
            } else {
                iconBadge.style.background = tema.accentSoft;
                iconBadge.style.borderColor = tema.accent;
                iconBadge.style.color = tema.accent;
            }
        }
    }

    function renderizarMonitor() {
        const win = document.getElementById(MONITOR_WINDOW_ID);
        if (!win) return;

        const tema = obterTema();
        atualizarEstadoVisualJanela();

        const body = win.querySelector('#pm-monitor-body');
        const footer = win.querySelector('#pm-monitor-footer');
        const countHdr = win.querySelector('#pm-monitor-hdr-count');
        const btnMin = win.querySelector('#pm-monitor-btn-min');
        const btnClose = win.querySelector('#pm-monitor-btn-close');
        const btnHdrStyle = tema.isPadrao
            ? 'background:#2b303d;color:#ffffff;border:1px solid #3c4354;'
            : (tema.headerIsDark
                ? 'background:rgba(15,23,42,0.28);color:#ffffff;border:1px solid rgba(255,255,255,0.32);'
                : `background:${tema.card};color:${tema.text};border:1px solid ${tema.border};`);

        if (btnMin) {
            btnMin.style.cssText = `width:26px;height:24px;display:inline-flex;align-items:center;justify-content:center;${btnHdrStyle}border-radius:6px;font-size:12px;font-weight:700;cursor:pointer;`;
            btnMin.textContent = estaMinimizado ? '+' : '−';
        }
        if (btnClose) {
            btnClose.style.cssText = tema.isLight && !tema.headerIsDark
                ? 'width:26px;height:24px;display:inline-flex;align-items:center;justify-content:center;background:#fee2e2;color:#b91c1c;border:1px solid #fca5a5;border-radius:6px;font-size:13px;font-weight:700;cursor:pointer;'
                : 'width:26px;height:24px;display:inline-flex;align-items:center;justify-content:center;background:#3a1f24;color:#fecdd3;border:1px solid #7c3541;border-radius:6px;font-size:13px;font-weight:700;cursor:pointer;';
        }

        const snap = carregarSnapshot();
        const chars = Array.isArray(snap?.chars) ? snap.chars : [];
        const comAlertas = chars.filter(c => Array.isArray(c.alerts) && c.alerts.length > 0);
        const totalAlertas = comAlertas.reduce((s, c) => s + c.alerts.length, 0);

        if (countHdr) {
            countHdr.textContent = chars.length ? `${chars.length}` : '0';
            countHdr.style.cssText = tema.headerIsDark
                ? 'padding:1px 7px;border-radius:999px;font-size:10px;font-weight:700;background:rgba(15,23,42,0.34);color:#ffffff;border:1px solid rgba(255,255,255,0.38);'
                : `padding:1px 7px;border-radius:999px;font-size:10px;font-weight:700;background:rgba(255,255,255,0.75);color:${tema.accent};border:1px solid ${tema.accent};`;
        }

        if (footer) {
            footer.textContent = tUtils('Criado por Arcilio', 'Created by Arcilio');
            footer.style.background = tema.isPadrao ? '#14171f' : tema.surface;
            footer.style.borderTopColor = tema.cardBorder;
            footer.style.color = tema.muted;
        }

        if (!body) return;
        body.style.display = estaMinimizado ? 'none' : 'flex';
        if (footer) footer.style.display = estaMinimizado ? 'none' : 'block';
        if (estaMinimizado) return;

        const btnPrimaryCss = tema.isPadrao
            ? 'background:#3b82f6;color:#ffffff;border:1px solid #2563eb;'
            : `background:${tema.primaryBtn || tema.accent};color:${tema.primaryBtnText || '#ffffff'};border:1px solid ${tema.primaryBtn || tema.accent};`;
        const btnSecCss = tema.isPadrao
            ? 'background:#2b303d;color:#e5e7eb;border:1px solid #3c4354;'
            : `background:${tema.surface};color:${tema.text};border:1px solid ${tema.border};`;

        const listaExibirRaw = filtroAtivo === 'alerts' ? comAlertas : chars;
        const ehSub16 = (c) => (typeof c.age === 'number' && c.age < 16) || c.bhStatus?.status === 'underage';
        const prioridadeBh = (c) => {
            if (ehSub16(c)) return { tier: 3, rem: 99999 };
            if (c.bhStatus?.ready) return { tier: 0, rem: 0 };
            if (c.bhStatus?.status === 'cooldown' && typeof c.bhStatus.daysRemaining === 'number') {
                return { tier: 1, rem: c.bhStatus.daysRemaining };
            }
            return { tier: 2, rem: 9999 };
        };
        const listaExibir = [...listaExibirRaw].sort((a, b) => {
            if (filtroAtivo === 'bh') {
                const pa = prioridadeBh(a);
                const pb = prioridadeBh(b);
                if (pa.tier !== pb.tier) return pa.tier - pb.tier;
                return pa.rem - pb.rem;
            }
            const ha = a.alerts?.length ? 1 : 0;
            const hb = b.alerts?.length ? 1 : 0;
            return hb - ha;
        });

        const resumoAlertaBadge = chars.length === 0
            ? ''
            : totalAlertas > 0
                ? `<span style="padding:2px 7px;border-radius:999px;font-size:10.5px;font-weight:700;background:${tema.isLight ? '#fee2e2' : 'rgba(239,68,68,0.18)'};color:${tema.isLight ? '#b91c1c' : '#fca5a5'};border:1px solid ${tema.isLight ? '#f87171' : 'rgba(248,113,113,0.45)'};">⚠️ ${fmtUtils('{n} alerta(s)', '{n} alert(s)', { n: totalAlertas })}</span>`
                : `<span style="padding:2px 7px;border-radius:999px;font-size:10.5px;font-weight:700;background:${tema.isLight ? '#dcfce7' : 'rgba(34,197,94,0.16)'};color:${tema.isLight ? '#15803d' : '#86efac'};border:1px solid ${tema.isLight ? '#4ade80' : 'rgba(74,222,128,0.4)'};">✓ ${tUtils('Tudo OK', 'All OK')}</span>`;

        const cardsHtml = listaExibir.map((c, idxExibir) => {
            const alertas = Array.isArray(c.alerts) ? c.alerts : [];
            const temAlerta = alertas.length > 0;
            const corHumor = corBadgeVital(c.mood, tema.isLight);
            const corSaude = corBadgeVital(c.health, tema.isLight);
            const sub16 = ehSub16(c);
            const bhPronto = !sub16 && Boolean(c.bhStatus?.ready);

            if (filtroAtivo === 'bh') {
                const podeIrBh = bhPronto || temAlerta;
                const btnIrBh = podeIrBh
                    ? `<button type="button" class="pm-monitor-go-char" data-exibir-idx="${idxExibir}" title="${escaparHtml(tUtils('Ir para este personagem', 'Go to this character'))}" style="padding:2px 7px;border-radius:5px;font-size:10px;font-weight:700;cursor:pointer;flex-shrink:0;${btnPrimaryCss}">${tUtils('Ir para o char', 'Go to char')}</button>`
                    : '';

                let bhBadgeHtml = '';
                let cardBorderBh = tema.cardBorder;
                if (sub16) {
                    const idadeNum = typeof c.age === 'number' ? c.age : c.bhStatus?.age;
                    const estSub = tema.isLight
                        ? { bg: '#f1f5f9', border: '#cbd5e1', color: '#475569' }
                        : { bg: 'rgba(148,163,184,0.12)', border: 'rgba(148,163,184,0.32)', color: '#cbd5e1' };
                    bhBadgeHtml = `<div style="margin-top:4px;padding:4px 7px;border-radius:6px;background:${estSub.bg};border:1px solid ${estSub.border};color:${estSub.color};font-size:11px;line-height:1.35;">
                        🔞 ${escaparHtml(fmtUtils(
                            'Abaixo de 16 anos ({idade} anos) — ainda não pode compor músicas.',
                            'Under 16 years old ({idade} yrs) — cannot compose songs yet.',
                            { idade: idadeNum ?? '<16' }
                        ))}
                    </div>`;
                } else if (bhPronto) {
                    cardBorderBh = tema.isLight ? '#38bdf8' : 'rgba(56,189,248,0.55)';
                    const estInfo = corAlerta('info', tema.isLight);
                    bhBadgeHtml = `<div style="margin-top:4px;padding:4px 7px;border-radius:6px;background:${estInfo.bg};border:1px solid ${estInfo.border};color:${estInfo.color};font-size:11px;line-height:1.35;font-weight:700;">
                        ✅ ${escaparHtml(fmtUtils(
                            'Já pode compor BH! (Última BH: {nome} em {data} — há {dias} dias)',
                            'Ready to compose BH! (Last BH: {nome} on {data} — {dias} days ago)',
                            { nome: c.bhStatus.songName || 'BH', data: c.bhStatus.writtenDate || '—', dias: c.bhStatus.daysSince ?? 60 }
                        ))}
                    </div>`;
                } else if (c.bhStatus?.status === 'cooldown') {
                    const faltam = c.bhStatus.daysRemaining;
                    const faltamTxt = faltam === 1
                        ? tUtils('Falta 1 dia para compor a próxima BH', '1 day left until next BH')
                        : fmtUtils('Faltam {n} dias para compor a próxima BH', '{n} days left until next BH', { n: faltam });
                    bhBadgeHtml = `<div style="margin-top:4px;padding:4px 7px;border-radius:6px;background:${tema.surface};border:1px solid ${tema.cardBorder};color:${tema.text};font-size:11px;line-height:1.35;">
                        ⏳ <strong>${escaparHtml(faltamTxt)}</strong>
                        <div style="margin-top:2px;font-size:10px;color:${tema.muted};">
                            ${escaparHtml(fmtUtils(
                                'Última BH: {nome} ({data} — há {dias}d)',
                                'Last BH: {nome} ({data} — {dias}d ago)',
                                { nome: c.bhStatus.songName || 'BH', data: c.bhStatus.writtenDate || '—', dias: c.bhStatus.daysSince ?? 0 }
                            ))}
                        </div>
                    </div>`;
                } else if (c.bhStatus?.status === 'none') {
                    bhBadgeHtml = `<div style="margin-top:4px;font-size:10.5px;color:${tema.muted};">
                        🎵 ${escaparHtml(c.bhStatus.totalSongs === 0
                            ? tUtils('Nenhuma música composta ainda.', 'No composed songs yet.')
                            : tUtils('Nenhuma BH (26/26) encontrada nas músicas recentes.', 'No BH (26/26) found in recent songs.'))}
                    </div>`;
                } else {
                    bhBadgeHtml = `<div style="margin-top:4px;font-size:10.5px;color:${tema.muted};">
                        ⌛ ${tUtils('Clique em Atualizar para verificar as músicas.', 'Click Refresh to check songs.')}
                    </div>`;
                }

                return `<div style="padding:8px 9px;border-radius:8px;background:${tema.card};border:1px solid ${cardBorderBh};">
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;">
                        <div style="display:flex;align-items:center;gap:5px;min-width:0;flex:1;flex-wrap:wrap;">
                            <strong style="font-size:12px;color:${tema.text};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${escaparHtml(c.name)}">${escaparHtml(c.name)}</strong>
                            ${btnIrBh}
                            ${c.isCurrent ? `<span style="padding:1px 5px;border-radius:999px;font-size:9.5px;font-weight:700;background:${tema.accentSoft};color:${tema.accent};border:1px solid ${tema.accent};flex-shrink:0;">${tUtils('Ativo', 'Active')}</span>` : ''}
                        </div>
                        ${typeof c.age === 'number' ? `<span style="padding:2px 6px;border-radius:6px;font-size:10px;font-weight:700;background:${tema.surface};border:1px solid ${tema.cardBorder};color:${tema.muted};flex-shrink:0;">${fmtUtils('{n} anos', '{n} yrs', { n: c.age })}</span>` : ''}
                    </div>
                    ${bhBadgeHtml}
                </div>`;
            }

            const cardBorder = temAlerta
                ? (tema.isLight ? '#f59e0b' : 'rgba(251,191,36,0.55)')
                : tema.cardBorder;

            const btnIrChar = temAlerta
                ? `<button type="button" class="pm-monitor-go-char" data-exibir-idx="${idxExibir}" title="${escaparHtml(tUtils('Ir para este personagem', 'Go to this character'))}" style="padding:2px 7px;border-radius:5px;font-size:10px;font-weight:700;cursor:pointer;flex-shrink:0;${btnPrimaryCss}">${tUtils('Ir para o char', 'Go to char')}</button>`
                : '';

            const alertasHtml = temAlerta
                ? alertas.map(al => {
                    const desc = descreverAlerta(al);
                    const est = corAlerta(desc.severity, tema.isLight);
                    return `<div style="margin-top:4px;padding:4px 7px;border-radius:6px;background:${est.bg};border:1px solid ${est.border};color:${est.color};font-size:11px;line-height:1.35;display:flex;align-items:flex-start;gap:5px;">
                        <span style="flex-shrink:0;">${desc.icon}</span>
                        <span>${escaparHtml(desc.text)}</span>
                    </div>`;
                }).join('')
                : `<div style="margin-top:4px;font-size:10.5px;color:${tema.isLight ? '#15803d' : '#86efac'};font-weight:600;">✓ ${tUtils('Nenhum alerta ativo', 'No active alerts')}</div>`;

            const focoLinha = c.focusCareer
                ? `<div style="margin-top:3px;font-size:10.5px;color:${tema.muted};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${escaparHtml(c.focusCareer)}">🎯 ${escaparHtml(tUtils('Foco:', 'Focus:'))} <span style="color:${tema.text};font-weight:600;">${escaparHtml(c.focusCareer)}</span></div>`
                : '';

            return `<div style="padding:8px 9px;border-radius:8px;background:${tema.card};border:1px solid ${cardBorder};">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;">
                    <div style="display:flex;align-items:center;gap:5px;min-width:0;flex:1;flex-wrap:wrap;">
                        <strong style="font-size:12px;color:${tema.text};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${escaparHtml(c.name)}">${escaparHtml(c.name)}</strong>
                        ${btnIrChar}
                        ${c.isCurrent ? `<span style="padding:1px 5px;border-radius:999px;font-size:9.5px;font-weight:700;background:${tema.accentSoft};color:${tema.accent};border:1px solid ${tema.accent};flex-shrink:0;">${tUtils('Ativo', 'Active')}</span>` : ''}
                    </div>
                    <div style="display:flex;align-items:center;gap:4px;flex-shrink:0;">
                        <span style="padding:2px 6px;border-radius:6px;font-size:10.5px;font-weight:700;background:${corHumor.bg};border:1px solid ${corHumor.border};color:${corHumor.color};" title="${tUtils('Humor', 'Mood')}">😊 ${typeof c.mood === 'number' ? `${c.mood}%` : '—'}</span>
                        <span style="padding:2px 6px;border-radius:6px;font-size:10.5px;font-weight:700;background:${corSaude.bg};border:1px solid ${corSaude.border};color:${corSaude.color};" title="${tUtils('Saúde', 'Health')}">❤️ ${typeof c.health === 'number' ? `${c.health}%` : '—'}</span>
                    </div>
                </div>
                ${focoLinha}
                ${alertasHtml}
            </div>`;
        }).join('');

        const corpoVazio = !chars.length && !emVarredura
            ? `<div style="padding:14px 10px;text-align:center;border-radius:8px;background:${tema.card};border:1px dashed ${tema.cardBorder};color:${tema.muted};font-size:11.5px;line-height:1.45;">
                ${tUtils(
                    'Clique em <b>Atualizar</b> para verificar todos os personagens da conta.',
                    'Click <b>Refresh</b> to check all characters in the account.'
                )}
            </div>`
            : (!listaExibir.length && filtroAtivo === 'alerts'
                ? `<div style="padding:12px 10px;text-align:center;border-radius:8px;background:${tema.card};border:1px solid ${tema.cardBorder};color:${tema.muted};font-size:11.5px;">
                    ${tUtils('Nenhum personagem com alertas no momento.', 'No characters with alerts right now.')}
                </div>`
                : '');

        const calCache = carregarCalendarioCache();
        const calResumo = calCache ? obterEventoHojeCalendario(calCache, document) : null;

        let conteudoScrollHtml = cardsHtml || corpoVazio;
        if (filtroAtivo === 'calendar') {
            if (!calCache && !calendarLoading && !calendarFetchPromise) {
                descobrirEBuscarCalendario(false);
            }

            const escapaLinhaDiaAtual = (res) => {
                const dtTxt = res.currentDayEntry?.dateStr ? ` (${res.currentDayEntry.dateStr})` : '';
                const baseTxt = fmtUtils('Dia atual no jogo: Dia {d}{dt}', 'Current game day: Day {d}{dt}', { d: res.domGameDay, dt: dtTxt });
                if (calCache?.fetchedAtMs) {
                    return `${escaparHtml(baseTxt)} · ${escaparHtml(fmtUtils('Sincronizado às {hora}', 'Synced at {hora}', { hora: formatarHoraLocal(calCache.fetchedAtMs) }))}`;
                }
                return escaparHtml(baseTxt);
            };

            const importantDays = Array.isArray(calCache?.importantDays) ? calCache.importantDays : [];
            const headerCalHtml = `
                <div style="padding:8px 9px;border-radius:8px;background:${tema.card};border:1px solid ${tema.cardBorder};display:flex;flex-direction:column;gap:5px;">
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;">
                        <div style="font-size:11.5px;font-weight:700;color:${tema.text};">
                            📅 ${escaparHtml(tUtils('Datas Importantes do Jogo', 'Important Game Dates'))}
                            ${calResumo?.domGameYear ? `<span style="color:${tema.accent};">· ${escaparHtml(fmtUtils('Ano {y}', 'Year {y}', { y: calResumo.domGameYear }))}</span>` : ''}
                        </div>
                        <button id="pm-monitor-cal-refresh" type="button" style="padding:3px 8px;border-radius:6px;font-size:10.5px;font-weight:700;cursor:pointer;${btnSecCss}" ${calendarLoading ? 'disabled' : ''}>
                            ${calendarLoading ? `⏳ ${tUtils('Buscando...', 'Fetching...')}` : `🔄 ${tUtils('Atualizar calendário', 'Refresh calendar')}`}
                        </button>
                    </div>
                    <div style="font-size:10.5px;color:${tema.muted};">
                        ${calResumo?.domGameDay
                            ? escapaLinhaDiaAtual(calResumo)
                            : (calCache?.fetchedAtMs ? fmtUtils('Sincronizado às {hora}', 'Synced at {hora}', { hora: formatarHoraLocal(calCache.fetchedAtMs) }) : tUtils('Clique em Atualizar calendário para buscar as datas da cidade.', 'Click Refresh calendar to fetch city dates.'))}
                    </div>
                    ${calendarError ? `<div style="padding:4px 7px;border-radius:6px;background:${tema.isLight ? '#fee2e2' : 'rgba(239,68,68,0.16)'};border:1px solid ${tema.isLight ? '#f87171' : 'rgba(248,113,113,0.45)'};color:${tema.isLight ? '#b91c1c' : '#fca5a5'};font-size:10.5px;">${escaparHtml(calendarError)}</div>` : ''}
                </div>
            `;

            const calItemsHtml = importantDays.length
                ? importantDays.map(ev => {
                    const hasFrank = ev.items.some(it => it.isFrankDay);
                    const refDateCard = hasFrank ? (calResumo?.stockholmIso || calResumo?.todayIso) : calResumo?.todayIso;
                    const isToday = Boolean(calResumo && (
                        hasFrank
                            ? ev.dateIso === calResumo.stockholmIso
                            : (ev.dateIso === calResumo.todayIso || (calResumo.domGameDay && ev.day === calResumo.domGameDay && (!calCache?.gameYear || !calResumo.domGameYear || calCache.gameYear === calResumo.domGameYear)))
                    ));
                    const isPast = Boolean(!isToday && refDateCard && ev.dateIso < refDateCard);
                    const weekdayClean = String(ev.weekday || '').replace(/^\d+\s*/, '');
                    const nomesStr = ev.items.map(obterNomeItemCalendario).join(', ');
                    const borderCard = isToday
                        ? (hasFrank ? (tema.isLight ? '#f59e0b' : '#fbbf24') : (tema.isLight ? '#0284c7' : '#38bdf8'))
                        : tema.cardBorder;
                    const bgCard = isToday
                        ? (hasFrank
                            ? (tema.isLight ? '#fef3c7' : 'rgba(120, 53, 15, 0.35)')
                            : (tema.isLight ? '#e0f2fe' : 'rgba(12, 74, 110, 0.35)'))
                        : tema.card;
                    const statusBadge = isToday
                        ? `<span style="padding:1px 6px;border-radius:999px;font-size:9.5px;font-weight:700;background:${tema.isLight ? '#dcfce7' : 'rgba(34,197,94,0.2)'};color:${tema.isLight ? '#15803d' : '#86efac'};border:1px solid ${tema.isLight ? '#4ade80' : 'rgba(74,222,128,0.45)'};">${tUtils('HOJE', 'TODAY')}</span>`
                        : (isPast
                            ? `<span style="padding:1px 6px;border-radius:999px;font-size:9.5px;font-weight:600;background:${tema.surface};color:${tema.muted};border:1px solid ${tema.cardBorder};">${tUtils('Passou', 'Past')}</span>`
                            : `<span style="padding:1px 6px;border-radius:999px;font-size:9.5px;font-weight:600;background:${tema.accentSoft};color:${tema.accent};border:1px solid ${tema.accent};">${tUtils('Em breve', 'Upcoming')}</span>`);
                    const janelaTexto = hasFrank ? descreverJanelaStockholmMonitor(ev.dateIso, ev.dateStr) : '';
                    const dicasHojeCard = isToday ? obterDicasEventosDiaCalendario(ev) : [];
                    const dicasCardHtml = dicasHojeCard.map(d =>
                        `<div style="margin-top:4px;padding:4px 7px;border-radius:6px;background:${tema.isLight ? (hasFrank ? '#fffbeb' : '#f0f9ff') : (hasFrank ? 'rgba(245,158,11,0.14)' : 'rgba(56,189,248,0.14)')};border:1px solid ${tema.isLight ? (hasFrank ? '#fbbf24' : '#38bdf8') : (hasFrank ? 'rgba(251,191,36,0.38)' : 'rgba(56,189,248,0.38)')};color:${tema.isLight ? (hasFrank ? '#78350f' : '#0c4a6e') : (hasFrank ? '#fde68a' : '#bae6fd')};font-size:10.5px;line-height:1.35;">${d.icon} ${escaparHtml(d.text)}</div>`
                    ).join('');

                    return `<div style="padding:7px 9px;border-radius:8px;background:${bgCard};border:1px solid ${borderCard};opacity:${isPast ? '0.72' : '1'};">
                        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;">
                            <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
                                <span style="padding:1px 6px;border-radius:5px;font-size:10px;font-weight:700;background:${tema.surface};color:${tema.text};border:1px solid ${tema.cardBorder};">${escaparHtml(fmtUtils('Dia {d}', 'Day {d}', { d: ev.day }))}</span>
                                <span style="font-size:10.5px;font-weight:600;color:${tema.muted};">${escaparHtml(ev.dateStr)}${weekdayClean ? ` · ${escaparHtml(weekdayClean)}` : ''}</span>
                            </div>
                            ${statusBadge}
                        </div>
                        <div style="margin-top:4px;font-size:11.5px;font-weight:700;color:${tema.text};">
                            ${hasFrank ? '🏛️ ' : '🎉 '}${escaparHtml(nomesStr)}
                        </div>
                        ${janelaTexto ? `<div style="margin-top:2px;font-size:10px;color:${tema.muted};">🕐 ${escaparHtml(janelaTexto)}</div>` : ''}
                        ${dicasCardHtml}
                    </div>`;
                }).join('')
                : `<div style="padding:12px 10px;text-align:center;border-radius:8px;background:${tema.card};border:1px dashed ${tema.cardBorder};color:${tema.muted};font-size:11px;">
                    ${calendarLoading
                        ? tUtils('⏳ Carregando datas importantes do calendário...', '⏳ Loading important calendar dates...')
                        : tUtils('Nenhuma data importante carregada ainda. Clique em Atualizar calendário.', 'No important dates loaded yet. Click Refresh calendar.')}
                </div>`;

            conteudoScrollHtml = `${headerCalHtml}${calItemsHtml}<div style="font-size:10px;color:${tema.muted};text-align:center;padding:2px 4px;">${escaparHtml(tUtils('Somente datas importantes em preto no calendário + Dia de Frank (dia 27).', 'Only black important calendar dates + Frank\'s Day (day 27).'))}</div>`;
        }

        const todayBannerMonitorHtml = (filtroAtivo !== 'calendar' && calResumo?.todayEvent?.items?.length)
            ? (() => {
                const ev = calResumo.todayEvent;
                const temF = ev.items.some(it => it.isFrankDay);
                const estCal = corAlerta(temF ? 'warn' : 'info', tema.isLight);
                const titulo = ev.items.map(obterNomeItemCalendario).join(', ');
                const janela = temF ? descreverJanelaStockholmMonitor(ev.dateIso, ev.dateStr) : '';
                const dicasHojeMon = obterDicasEventosDiaCalendario(ev);
                const dicasMonHtml = dicasHojeMon.map(d => `<div>${d.icon} ${escaparHtml(d.text)}</div>`).join('');
                return `<div style="padding:5px 8px;border-radius:6px;background:${estCal.bg};border:1px solid ${estCal.border};color:${estCal.color};font-size:10.5px;line-height:1.35;">
                    <strong>${temF ? '🏛️' : '📅'} ${escaparHtml(fmtUtils('Hoje (Dia {d}): {titulo}', 'Today (Day {d}): {titulo}', { d: ev.day, titulo }))}</strong>
                    ${janela ? `<div style="font-size:10px;opacity:0.92;">🕐 ${escaparHtml(janela)}</div>` : ''}
                    ${dicasMonHtml}
                </div>`;
            })()
            : '';

        body.innerHTML = `
            <div style="padding:8px 10px;border-radius:8px;background:${tema.card};border:1px solid ${tema.cardBorder};display:flex;flex-direction:column;gap:6px;">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                    <div style="font-size:11.5px;font-weight:700;color:${tema.text};">
                        ${tUtils('Personagens na conta:', 'Characters in account:')} <span style="color:${tema.accent};">${chars.length || '—'}</span>
                    </div>
                    ${resumoAlertaBadge}
                </div>
                <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                    <span style="font-size:10.5px;color:${tema.muted};">
                        ${snap?.scannedAtMs
                            ? fmtUtils('Última verificação: {hora}', 'Last checked: {hora}', { hora: formatarHoraLocal(snap.scannedAtMs) })
                            : tUtils('Ainda não verificado', 'Not checked yet')}
                    </span>
                    <button id="pm-monitor-btn-refresh" type="button" style="padding:5px 10px;border-radius:6px;font-size:11px;font-weight:700;cursor:pointer;${emVarredura ? 'background:#7f1d1d;color:#fecaca;border:1px solid #ef4444;' : btnPrimaryCss}">
                        ${emVarredura ? `⏹ ${tUtils('Parar', 'Stop')}` : `🔄 ${tUtils('Atualizar', 'Refresh')}`}
                    </button>
                </div>
                ${emVarredura && progressoTexto ? `<div style="font-size:10.5px;font-weight:600;color:${tema.accent};">${escaparHtml(progressoTexto)}</div>` : ''}
                ${erroTexto ? `<div style="padding:5px 7px;border-radius:6px;background:${tema.isLight ? '#fee2e2' : 'rgba(239,68,68,0.16)'};border:1px solid ${tema.isLight ? '#f87171' : 'rgba(248,113,113,0.45)'};color:${tema.isLight ? '#b91c1c' : '#fca5a5'};font-size:11px;">${escaparHtml(erroTexto)}</div>` : ''}
                ${todayBannerMonitorHtml}
                <div style="display:flex;gap:4px;">
                    <button id="pm-monitor-flt-all" type="button" style="flex:1;padding:4px 5px;border-radius:6px;font-size:10px;font-weight:700;cursor:pointer;white-space:nowrap;${filtroAtivo === 'all' ? btnPrimaryCss : btnSecCss}">
                        ${tUtils('Todos', 'All')}${chars.length ? ` (${chars.length})` : ''}
                    </button>
                    <button id="pm-monitor-flt-alerts" type="button" style="flex:1;padding:4px 5px;border-radius:6px;font-size:10px;font-weight:700;cursor:pointer;white-space:nowrap;${filtroAtivo === 'alerts' ? btnPrimaryCss : btnSecCss}">
                        ${tUtils('Com alertas', 'Alerts')}${chars.length ? ` (${comAlertas.length})` : ''}
                    </button>
                    <button id="pm-monitor-flt-bh" type="button" style="padding:4px 8px;border-radius:6px;font-size:10px;font-weight:700;cursor:pointer;flex-shrink:0;white-space:nowrap;${filtroAtivo === 'bh' ? btnPrimaryCss : btnSecCss}">
                        BH
                    </button>
                    <button id="pm-monitor-flt-calendar" type="button" style="padding:4px 8px;border-radius:6px;font-size:10px;font-weight:700;cursor:pointer;flex-shrink:0;white-space:nowrap;${filtroAtivo === 'calendar' ? btnPrimaryCss : btnSecCss}">
                        📅 ${tUtils('Calendário', 'Calendar')}
                    </button>
                </div>
            </div>
            <div class="pmm-scroll" style="display:flex;flex-direction:column;gap:6px;overflow-y:auto;max-height:55vh;padding-right:2px;">
                ${conteudoScrollHtml}
            </div>
        `;

        const btnCalRefresh = body.querySelector('#pm-monitor-cal-refresh');
        if (btnCalRefresh) {
            btnCalRefresh.onclick = () => {
                descobrirEBuscarCalendario(true);
            };
        }
        const btnCalendar = body.querySelector('#pm-monitor-flt-calendar');
        if (btnCalendar) {
            btnCalendar.onclick = () => {
                filtroAtivo = 'calendar';
                renderizarMonitor();
            };
        }

        const btnRefresh = body.querySelector('#pm-monitor-btn-refresh');
        if (btnRefresh) {
            btnRefresh.onclick = () => {
                if (emVarredura) {
                    cancelarSolicitado = true;
                    atualizarProgresso(tUtils('Cancelando e restaurando personagem...', 'Cancelling and restoring character...'));
                } else {
                    executarVarreduraConta();
                }
            };
        }
        const btnAll = body.querySelector('#pm-monitor-flt-all');
        if (btnAll) {
            btnAll.onclick = () => {
                filtroAtivo = 'all';
                renderizarMonitor();
            };
        }
        const btnAlerts = body.querySelector('#pm-monitor-flt-alerts');
        if (btnAlerts) {
            btnAlerts.onclick = () => {
                filtroAtivo = 'alerts';
                renderizarMonitor();
            };
        }
        const btnBh = body.querySelector('#pm-monitor-flt-bh');
        if (btnBh) {
            btnBh.onclick = () => {
                filtroAtivo = 'bh';
                renderizarMonitor();
            };
        }
        Array.from(body.querySelectorAll?.('.pm-monitor-go-char') || []).forEach(btnGo => {
            btnGo.onclick = (e) => {
                e?.stopPropagation?.();
                const idx = parseInt(btnGo.getAttribute('data-exibir-idx') || '-1', 10);
                const charTarget = idx >= 0 ? listaExibir[idx] : null;
                if (charTarget) irParaPersonagem(charTarget, btnGo);
            };
        });
    }

    function criarJanelaMonitor(onFecharCallback = null) {
        const anterior = document.getElementById(MONITOR_WINDOW_ID);
        if (anterior && anterior.parentNode) return anterior;

        const alvo = document.body || document.documentElement;
        if (!alvo) return null;

        injetarEstilosMonitor();
        const tema = obterTema();

        const win = document.createElement('div');
        win.id = MONITOR_WINDOW_ID;
        const topPx = dragPos ? `${dragPos.top}px` : '16px';
        const leftPx = dragPos ? `${dragPos.left}px` : '16px';
        win.style.cssText = [
            'position:fixed',
            `top:${topPx}`,
            `left:${leftPx}`,
            'z-index:2147483645',
            'width:400px',
            'max-width:calc(100vw - 32px)',
            'max-height:calc(100vh - 32px)',
            `background:${tema.bg}`,
            `color:${tema.text}`,
            `border:1px solid ${tema.border}`,
            'border-radius:12px',
            'font-family:"Segoe UI",system-ui,-apple-system,Arial,sans-serif',
            'font-size:12px',
            'box-shadow:0 12px 28px rgba(0,0,0,0.55)',
            'overflow:hidden',
            'display:flex',
            'flex-direction:column',
            'box-sizing:border-box'
        ].join(';');

        const hdr = document.createElement('div');
        hdr.id = 'pm-monitor-hdr';
        hdr.className = 'pmw-shell-hdr';
        hdr.style.cssText = [
            'display:flex',
            'align-items:center',
            'justify-content:space-between',
            'gap:8px',
            'padding:9px 11px',
            `background:${tema.headerBg || tema.surface}`,
            `border-bottom:1px solid ${tema.cardBorder}`,
            'cursor:move',
            'user-select:none',
            'flex-shrink:0'
        ].join(';');

        const esq = document.createElement('div');
        esq.style.cssText = 'display:flex;align-items:center;gap:7px;min-width:0;';

        const icone = criarBadgeIconeModulo('📊', tema.accent || '#38bdf8');
        const titleEl = document.createElement('span');
        titleEl.className = 'pmw-shell-title';
        titleEl.textContent = 'Monitor';
        titleEl.style.cssText = 'font-size:13px;font-weight:700;white-space:nowrap;';

        const countHdr = document.createElement('span');
        countHdr.id = 'pm-monitor-hdr-count';

        const dir = document.createElement('div');
        dir.style.cssText = 'display:flex;align-items:center;gap:5px;flex-shrink:0;';

        const btnMin = document.createElement('button');
        btnMin.id = 'pm-monitor-btn-min';
        btnMin.type = 'button';
        btnMin.title = tUtils('Minimizar ou expandir', 'Minimize or expand');
        btnMin.onclick = (e) => {
            e.stopPropagation();
            estaMinimizado = !estaMinimizado;
            renderizarMonitor();
        };

        const btnClose = document.createElement('button');
        btnClose.id = 'pm-monitor-btn-close';
        btnClose.type = 'button';
        btnClose.textContent = '×';
        btnClose.title = tUtils('Fechar Monitor', 'Close Monitor');
        btnClose.onclick = (e) => {
            e.stopPropagation();
            fechar();
            if (typeof onFecharCallback === 'function') onFecharCallback();
        };

        // Arrastar janela pelo cabeçalho
        hdr.onmousedown = (ev) => {
            if (ev.target && ev.target.closest && ev.target.closest('button')) return;
            const rect = win.getBoundingClientRect();
            const startX = ev.clientX;
            const startY = ev.clientY;
            const origLeft = rect.left;
            const origTop = rect.top;

            function onMove(mv) {
                const nl = Math.max(4, Math.min(window.innerWidth - rect.width - 4, origLeft + mv.clientX - startX));
                const nt = Math.max(4, Math.min(window.innerHeight - 40, origTop + mv.clientY - startY));
                dragPos = { left: Math.round(nl), top: Math.round(nt) };
                win.style.left = `${dragPos.left}px`;
                win.style.top = `${dragPos.top}px`;
            }
            function onUp() {
                document.removeEventListener('mousemove', onMove);
                document.removeEventListener('mouseup', onUp);
            }
            document.addEventListener('mousemove', onMove);
            document.addEventListener('mouseup', onUp);
        };

        esq.appendChild(icone);
        esq.appendChild(titleEl);
        esq.appendChild(countHdr);
        dir.appendChild(btnMin);
        dir.appendChild(btnClose);
        hdr.appendChild(esq);
        hdr.appendChild(dir);

        const body = document.createElement('div');
        body.id = 'pm-monitor-body';
        body.style.cssText = 'padding:10px 11px;display:flex;flex-direction:column;gap:8px;min-height:0;';

        const footer = document.createElement('div');
        footer.id = 'pm-monitor-footer';
        footer.style.cssText = 'padding:6px 12px;border-top:1px solid #262c3a;font-size:10.5px;text-align:center;flex-shrink:0;';

        win.appendChild(hdr);
        win.appendChild(body);
        win.appendChild(footer);
        alvo.appendChild(win);

        renderizarMonitor();
        return win;
    }

    function estaAberto() {
        return Boolean(document.getElementById(MONITOR_WINDOW_ID));
    }

    function abrir(opts = {}) {
        if (opts && opts.tema) temaAtual = opts.tema;
        salvarStorage(STORAGE_KEY_MONITOR_ABERTO, true);
        const jaExistia = estaAberto();
        criarJanelaMonitor(opts.onFechar || null);
        if (!jaExistia) {
            const snap = carregarSnapshot();
            if (!snap || !Array.isArray(snap.chars) || snap.chars.length === 0) {
                executarVarreduraConta();
            } else {
                // Atualiza silenciosamente apenas o char ativo se estiver na visão geral
                if (/^\/World\/Popmundo\.aspx\/Character(?:\/\d+)?(?:\/)?$/i.test(location.pathname || '')) {
                    const ov = extrairDadosOverviewMonitor(document);
                    const ctx = lerContextoDropdown(document);
                    const nome = ov.name || ctx?.nomeAtivoBarra || '';
                    if (nome && (ov.mood !== null || ov.health !== null)) {
                        const norm = normalizarComparacao(nome);
                        const idx = snap.chars.findIndex(c => (ov.id && c.id === ov.id) || normalizarComparacao(c.name) === norm);
                        if (idx >= 0) {
                            const updated = snap.chars.map((c, i) => {
                                if (i !== idx) return { ...c, isCurrent: false };
                                const base = {
                                    ...c,
                                    id: ov.id || c.id,
                                    name: nome,
                                    mood: ov.mood !== null ? ov.mood : c.mood,
                                    health: ov.health !== null ? ov.health : c.health,
                                    focusFree: ov.focusFree || c.focusFree,
                                    focusCareer: ov.focusCareer || c.focusCareer,
                                    isCurrent: true
                                };
                                const diaryStub = { alerts: (c.alerts || []).filter(a => a.type !== 'health_low' && a.type !== 'mood_low' && a.type !== 'bh_ready') };
                                base.alerts = montarAlertasCompletosPersonagem(base, diaryStub, c.bhStatus || null);
                                return base;
                            });
                            salvarSnapshot({ ...snap, chars: updated });
                            renderizarMonitor();
                        }
                    }
                }
            }
        }
    }

    function fechar() {
        salvarStorage(STORAGE_KEY_MONITOR_ABERTO, false);
        const win = document.getElementById(MONITOR_WINDOW_ID);
        if (win && win.parentNode) {
            win.parentNode.removeChild(win);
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

    function restaurarSeAberto(opts = {}) {
        if (opts && opts.tema) temaAtual = opts.tema;
        if (Boolean(lerStorage(STORAGE_KEY_MONITOR_ABERTO, false))) {
            abrir(opts);
        }
    }

    function setTema(tema) {
        if (tema) temaAtual = tema;
        if (document.getElementById(CALENDAR_BANNER_ID)) renderizarAvisoCalendarioNoJogo();
        if (estaAberto()) renderizarMonitor();
    }

    function setIdioma() {
        if (document.getElementById(CALENDAR_BANNER_ID)) renderizarAvisoCalendarioNoJogo();
        if (estaAberto()) renderizarMonitor();
    }

    function atualizarCalendarioAoMudarDia() {
        const cal = carregarCalendarioCache();
        if (cal) {
            renderizarAvisoCalendarioNoJogo();
            if (estaAberto() && filtroAtivo === 'calendar') {
                renderizarMonitor();
            }
        }
        descobrirEBuscarCalendario(false);
    }

    function init() {
        restaurarSeAberto({ tema: obterTema() });
        renderizarAvisoCalendarioNoJogo();
        descobrirEBuscarCalendario(false);
        if (!calendarHooksInstalled && typeof document !== 'undefined') {
            calendarHooksInstalled = true;
            if (typeof document.addEventListener === 'function') {
                document.addEventListener('visibilitychange', () => {
                    if (!document.hidden) atualizarCalendarioAoMudarDia();
                });
            }
            if (typeof setInterval === 'function' && typeof fetch === 'function') {
                const t = setInterval(() => {
                    if (typeof document !== 'undefined' && document.body) {
                        atualizarCalendarioAoMudarDia();
                    }
                }, 60000);
                if (t && typeof t.unref === 'function') t.unref();
            }
        }
    }

    return {
        id: MONITOR_WINDOW_ID,
        init,
        abrir,
        fechar,
        alternar,
        estaAberto,
        restaurarSeAberto,
        escanear: executarVarreduraConta,
        setTema,
        setIdioma
    };
})();
