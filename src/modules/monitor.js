import { lerStorage, salvarStorage } from '../core/storage.js';
import { tUtils, fmtUtils, lerIdiomaUtils } from '../core/i18n.js';
import { lerTemaUtils } from '../core/theme.js';
import { criarBadgeIconeModulo } from '../core/window.js';
import { fetchComFilaGlobal } from '../core/request-queue.js';
import { registrarProvedorBackup } from '../core/backup.js';

export const MONITOR_WINDOW_ID = 'popmundo-modulo-monitor';
export const STORAGE_KEY_MONITOR_ABERTO = 'pm_utils_monitor_aberto_v1';
export const STORAGE_KEY_MONITOR_SNAPSHOT = 'pm_utils_monitor_snapshot_v1';
export const STORAGE_KEY_MONITOR_SONGS_CACHE = 'pm_utils_monitor_songs_cache_v1';
export const STORAGE_KEY_MONITOR_CALENDAR = 'pm_utils_monitor_calendar_v1';
export const STORAGE_KEY_MONITOR_CALENDAR_DISMISSED = 'pm_utils_monitor_calendar_dismissed_v1';
export const STORAGE_KEY_MONITOR_CALENDAR_EARLY_DISMISSED = 'pm_utils_monitor_cal_early_dismissed_v1';
export const STORAGE_KEY_MONITOR_SPOUSE_CACHE = 'pm_utils_monitor_spouse_cache_v1';
export const STORAGE_KEY_MONITOR_CONFIG = 'pm_utils_monitor_config_v1';
export const STORAGE_KEY_MONITOR_TG_SENT = 'pm_utils_monitor_tg_sent_v1';
export const STORAGE_KEY_MONITOR_AUTOSCAN_LOCK = 'pm_utils_monitor_autoscan_lock_v1';

const MONITOR_CONFIG_PADRAO = {
    autoScanEnabled: false,
    autoScanIntervalMin: 30,
    earlyAlertDays: 2,
    birthdayDisplayMode: 'both',
    telegramEnabled: false,
    telegramBotToken: '',
    telegramChatId: '',
    telegramNotifyAlerts: true,
    telegramNotifyCalendar: true,
    telegramMinGapMin: 30
};

function normalizarModoExibicaoAniversario(val) {
    return ['character', 'both', 'monitor'].includes(val) ? val : 'both';
}

export function lerConfigMonitor() {
    const salvo = lerStorage(STORAGE_KEY_MONITOR_CONFIG, null);
    if (!salvo || typeof salvo !== 'object' || Array.isArray(salvo)) {
        return { ...MONITOR_CONFIG_PADRAO };
    }
    const clampedInterval = Math.min(1440, Math.max(5, parseInt(salvo.autoScanIntervalMin, 10) || MONITOR_CONFIG_PADRAO.autoScanIntervalMin));
    const clampedEarly = Math.min(15, Math.max(0, Number.isFinite(Number(salvo.earlyAlertDays)) ? parseInt(salvo.earlyAlertDays, 10) : MONITOR_CONFIG_PADRAO.earlyAlertDays));
    const clampedGap = Math.min(720, Math.max(5, parseInt(salvo.telegramMinGapMin, 10) || MONITOR_CONFIG_PADRAO.telegramMinGapMin));
    return {
        autoScanEnabled: Boolean(salvo.autoScanEnabled),
        autoScanIntervalMin: clampedInterval,
        earlyAlertDays: clampedEarly,
        birthdayDisplayMode: normalizarModoExibicaoAniversario(salvo.birthdayDisplayMode),
        telegramEnabled: Boolean(salvo.telegramEnabled),
        telegramBotToken: String(salvo.telegramBotToken || '').trim(),
        telegramChatId: String(salvo.telegramChatId || '').trim(),
        telegramNotifyAlerts: salvo.telegramNotifyAlerts !== false,
        telegramNotifyCalendar: salvo.telegramNotifyCalendar !== false,
        telegramMinGapMin: clampedGap
    };
}

export function salvarConfigMonitor(cfgParcial) {
    const atual = lerConfigMonitor();
    const merged = { ...atual, ...(cfgParcial && typeof cfgParcial === 'object' ? cfgParcial : {}) };
    salvarStorage(STORAGE_KEY_MONITOR_CONFIG, merged);
    return lerConfigMonitor();
}

const MONITOR_STYLES_ID = 'pm-utils-monitor-styles';
const CALENDAR_BANNER_ID = 'pm-monitor-calendar-ingame-alert';
const MONITOR_SCAN_BANNER_ID = 'pm-monitor-scan-ingame-banner';
const MONITOR_AUTOSCAN_PROMPT_ID = 'pm-monitor-autoscan-prompt-banner';
const SESSION_KEY_MONITOR_AUTOSCAN_OK = 'pm_utils_monitor_autoscan_session_ok_v1';
const AUTO_SCAN_BOOT_DELAY_MS = 1500;
const AUTO_SCAN_STALE_DEFER_MS = 60 * 60 * 1000;
const HEALTH_MOOD_THRESHOLD = 80;
const BH_COOLDOWN_DAYS = 60;
const MAX_DIARY_PAGES = 2;
const MAX_SONGS_UNCACHED_PER_CHAR = 20;
const SAFE_REQ_MIN_MS = 950;
const SAFE_REQ_MAX_MS = 1300;
const CALENDAR_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const SPOUSE_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const SPOUSE_CACHE_SCHEMA_VERSION = 6;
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
            const m = (a.getAttribute?.('href') || '').match(/\/Character\/(?:(?:Family|FamilyTree|FamilyRelations|History|Items|Diary|Blog|Relations)\/)?(\d+)(?:[/?#]|$)/i);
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

    // Dinheiro em mãos
    let cash = '';
    const cashImg = scope.querySelector?.('img[src*="TinyIcon_Cash"]');
    if (cashImg) {
        const trCash = cashImg.closest?.('tr');
        if (trCash) {
            const tds = Array.from(trCash.children || []).filter(c => c.tagName === 'TD');
            const tdVal = tds[tds.length - 1];
            if (tdVal) {
                const cloneTd = tdVal.cloneNode ? tdVal.cloneNode(true) : tdVal;
                cloneTd.querySelectorAll?.('img, script, style').forEach?.(n => n.remove());
                cash = limparTexto(cloneTd.textContent);
            }
        }
    }
    if (!cash) {
        const cashAdapted = scope.querySelector?.('.pm-cr-cash-card');
        if (cashAdapted) {
            cash = limparTexto(cashAdapted.textContent);
        }
    }

    // XP disponível no menu lateral ("Aprimorar personagem (56 xp)")
    let xp = null;
    const sidemenuEl = doc.querySelector?.('#ppm-sidemenu, #ctl00_cphRightColumn') || doc;
    let improveLink = sidemenuEl.querySelector?.('a[href*="/Character/ImproveCharacter"], a[href*="/Character/Improve"]');
    if (!improveLink) {
        improveLink = Array.from(sidemenuEl.querySelectorAll?.('a') || []).find(a =>
            /improve|aprimorar/i.test(String(a.getAttribute?.('href') || '')) ||
            /aprimorar\s+personagem|improve\s+character/i.test(limparTexto(a.textContent))
        ) || null;
    }
    if (improveLink) {
        const sibTxt = limparTexto(improveLink.nextSibling?.textContent);
        const candTexts = [
            sibTxt,
            limparTexto(improveLink.parentElement?.textContent),
            limparTexto(improveLink.closest?.('li, td, tr, div, p')?.textContent),
            limparTexto(improveLink.textContent)
        ].filter(Boolean);
        for (const txt of candTexts) {
            const mXp = /\(\s*(\d+)\s*(?:xp|pontos?\s+de\s+experi[êe]ncia|experience\s+points)\s*\)/i.exec(txt)
                || /\b(\d+)\s*(?:xp|pontos?\s+de\s+experi[êe]ncia|experience\s+points)\b/i.exec(txt);
            if (mXp && mXp[1]) {
                xp = Math.max(0, parseInt(mXp[1], 10) || 0);
                break;
            }
        }
    }

    // Cidade atual na caixa de apresentação + Foco + Idade
    let focusFree = '';
    let focusCareer = '';
    let age = null;
    let city = '';
    const ps = Array.from(scope.querySelectorAll?.('.charPresBox p, .characterPresentation p, p') || []);
    for (const pEl of ps) {
        const txtP = limparTexto(pEl.textContent);
        const mAge = /\btem\s+(\d{1,3})\s+anos\b|\bis\s+(\d{1,3})\s+years\s+old\b/i.exec(txtP);
        if (mAge && age === null) {
            const valAge = parseInt(mAge[1] || mAge[2], 10);
            if (Number.isFinite(valAge) && valAge >= 0 && valAge < 200) {
                age = valAge;
            }
        }
        if (!city) {
            const cityLinks = Array.from(pEl.querySelectorAll?.('a[href*="/City/"]') || []);
            if (cityLinks.length === 1) {
                city = limparTexto(cityLinks[0].textContent);
            } else if (cityLinks.length > 1) {
                const orig = limparTexto(cityLinks[0].textContent);
                const dest = limparTexto(cityLinks[cityLinks.length - 1].textContent);
                const viajando = /viajando|travell?ing|voando|flying|heading\s+to|indo\s+para/i.test(txtP);
                city = viajando && orig && dest && orig !== dest ? `${orig} → ${dest}` : (dest || orig);
            }
        }
    }
    if (!city) {
        const fallbackCity = scope.querySelector?.('.charPresBox a[href*="/City/"], .characterPresentation a[href*="/City/"]');
        if (fallbackCity) city = limparTexto(fallbackCity.textContent);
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

    const notifInfo = extrairNotificacoesTopoMonitor(doc);

    return {
        id,
        name,
        age,
        mood,
        health,
        focusFree,
        focusCareer,
        xp,
        city,
        cash,
        badgeTotal: notifInfo.badgeTotal,
        notifPageHref: notifInfo.notifPageHref || '',
        messagesCount: notifInfo.messagesCount,
        notificationsCount: notifInfo.notificationsCount
    };
}

const REGEX_NOTIF_MSG_ITEM = /(?:^|\b)(?:mensagem\s+(?:de|para|from)|message\s+(?:from|to)|nova\s+mensagem|new\s+message)\b/i;
const REGEX_NOTIF_MSG_HREF = /\/(?:Conversations|Messages|ReadMessage|SendMessage)\b/i;

/**
 * Extrai contagem de Mensagens e Notificações de uma página de /Notifications.
 */
export function extrairContagemPaginaNotificacoes(docNotif, maxCount = null) {
    if (!docNotif || typeof docNotif.querySelectorAll !== 'function') {
        return { messagesCount: null, notificationsCount: null };
    }
    const scope = docNotif.querySelector?.('#ppm-content, #ctl00_cphLeftColumn') || docNotif.body || docNotif;
    const ignorar = /^(?:data|date|evento|event|notifica[çc][õo]es|notifications|limpar\s+tudo|clear\s+all|ir\s+[àa]\s+p[áa]gina|go\s+to\s+page|ver\s+todas|view\s+all|pr[óo]xim[ao]|next|anterior|previous|carregar\s+mais|load\s+more|p[áa]gina\s+\d+|page\s+\d+|nenhuma|none|reply|close|clear|delete|responder|fechar|excluir)$/i;

    const ehLinhaIndiv = (el) => {
        if (!el || el.querySelector?.('th') || el.closest?.('#ppm-sidemenu')) return false;
        if (el.querySelector?.('table')) return false;
        const tag = String(el.tagName || '').toUpperCase();
        if (tag === 'TD' || tag === 'TH' || tag === 'SPAN' || tag === 'A') return false;
        const txt = limparTexto(el.textContent).replace(/\bschedule\s*(?=\d{1,2}[:/.-])/gi, '');
        if (!txt || txt.length < 4 || ignorar.test(txt)) return false;
        if (/^(?:notifica[çc][õo]es|notifications)\b/i.test(txt) && txt.length < 25) return false;
        if (/^(?:voc[êe]\s+n[ãa]o\s+tem\s+notifica[çc][õo]es\s+pendentes|you\s+have\s+no\s+pending\s+notifications|no\s+pending\s+notifications)/i.test(txt)) return false;
        const links = Array.from(el.querySelectorAll?.('a') || []).filter(a => {
            const at = limparTexto(a.textContent);
            return at.length >= 3 && !ignorar.test(at);
        });
        return links.length > 0 || /\b\d{1,2}:\d{2}\b/.test(txt);
    };

    const explicitNotifItems = Array.from(scope.querySelectorAll?.('.notification-item') || [])
        .filter(el => !el.closest?.('#ppm-sidemenu'));

    const seen = new Set();
    const itens = [];
    const candTrs = explicitNotifItems.length > 0
        ? explicitNotifItems
        : Array.from(scope.querySelectorAll?.('table tr, ul li, .box p, .box div') || []).filter(el => {
            if (!ehLinhaIndiv(el)) return false;
            const tag = String(el.tagName || '').toUpperCase();
            if (tag === 'TR' || tag === 'LI') return true;
            const childHasRow = Array.from(el.children || []).some(ch => ehLinhaIndiv(ch));
            return !childHasRow;
        });

    for (const el of candTrs) {
        const cl = el.cloneNode ? el.cloneNode(true) : el;
        cl.querySelectorAll?.('.material-icons, .material-symbols-outlined, .material-symbols-rounded, .material-symbols-sharp, script, style, svg, img').forEach?.(n => n.remove());
        const txt = limparTexto(cl.textContent)
            .replace(/\bschedule\s*(?=\d{1,2}[:/.-])/gi, '')
            .replace(/(\d{1,2}:\d{2})(?=[A-Za-zÀ-ÿ])/g, '$1 ');
        if (!txt || ignorar.test(txt) || seen.has(txt)) continue;
        seen.add(txt);
        const anchorEls = Array.from(el.querySelectorAll?.('a') || []);
        const hrefs = anchorEls.map(a => String(a.getAttribute?.('href') || ''));
        const linkTexts = anchorEls.map(a => limparTexto(a.textContent)).filter(Boolean);
        itens.push({ txt, hrefs, linkTexts });
        if (typeof maxCount === 'number' && maxCount > 0 && itens.length >= maxCount) break;
    }

    if (!itens.length) {
        const scopeTxt = limparTexto(scope.textContent || '');
        if (/(?:voc[êe]\s+n[ãa]o\s+tem\s+notifica[çc][õo]es\s+pendentes|you\s+have\s+no\s+pending\s+notifications|no\s+pending\s+notifications|nenhuma\s+notifica[çc][õo]o\s+pendente|nenhuma\s+notifica[çc][ãa]o\s+pendente)/i.test(scopeTxt)) {
            return { messagesCount: 0, notificationsCount: 0 };
        }
        return { messagesCount: null, notificationsCount: null };
    }

    let messagesCount = 0;
    let notificationsCount = 0;
    for (const it of itens) {
        if (
            REGEX_NOTIF_MSG_ITEM.test(it.txt) ||
            it.linkTexts.some(lt => REGEX_NOTIF_MSG_ITEM.test(lt)) ||
            it.hrefs.some(h => REGEX_NOTIF_MSG_HREF.test(h))
        ) {
            messagesCount += 1;
        } else {
            notificationsCount += 1;
        }
    }
    return { messagesCount, notificationsCount };
}

/**
 * Extrai contagem de Mensagens e Notificações no ícone [!] / popup superior do Popmundo.
 */
export function extrairNotificacoesTopoMonitor(doc) {
    if (!doc || typeof doc.querySelectorAll !== 'function') {
        return { badgeTotal: null, messagesCount: null, notificationsCount: null, notifPageHref: '' };
    }

    const dentroUiIgnorada = (el) => {
        if (!el?.closest) return false;
        if (el.closest('#ppm-content, #ppm-sidemenu, #ppm-footer, #popmundo-utils-janela-principal, #popmundo-utils-modal-config, #pm-utils-shortcuts-popover, #pm-utils-menubar-item, #popmundo-modulo-monitor, #pm-char-cacador-root, #pm-monitor-calendar-ingame-alert, #ppm-utils-tg-quests-top, [data-pm-utils-window="1"], [id^="popmundo-utils-"], [id^="pm-utils-"], [id^="pm-monitor-"], [id^="pm-char-"]')) {
            return true;
        }
        if (el.closest('#ppm-main #notifications, #ppm-main #ppm-notifications, #ppm-main .notification, #ppm-main .notification-success, #ppm-main .notification-error')) {
            return true;
        }
        return false;
    };

    const reTituloNotif = /(?:notifica[çc][õo]es|notifications)/i;
    const reAcaoPopup = /(?:limpar\s+tudo|clear\s+all|ir\s+[àa]\s+p[áa]gina|go\s+to\s+page)/i;
    const reVazioPopup = /(?:voc[êe]\s+n[ãa]o\s+tem\s+notifica[çc][õo]es\s+pendentes|you\s+have\s+no\s+pending\s+notifications|no\s+pending\s+notifications|sem\s+notifica[çc][õo]es\s+pendentes|nenhuma\s+notifica[çc][ãa]o\s+pendente)/i;

    const ehPopupNotif = (el) => {
        if (!el || dentroUiIgnorada(el) || el.querySelector?.('#ppm-content, #ppm-main')) return false;
        const txt = String(el.textContent || '');
        return reTituloNotif.test(txt) && (reAcaoPopup.test(txt) || reVazioPopup.test(txt));
    };

    let popupEl = doc.querySelector?.('#top-menu-notifications-list') || null;
    if (popupEl && (dentroUiIgnorada(popupEl) || popupEl.querySelector?.('#ppm-content, #ppm-main'))) {
        popupEl = null;
    }
    if (!popupEl) {
        const candPopups = Array.from(doc.querySelectorAll('div, ul, section, aside') || []).filter(el => {
            if (!ehPopupNotif(el)) return false;
            const filhoMatch = Array.from(el.children || []).some(c => ehPopupNotif(c));
            return !filhoMatch;
        });
        if (candPopups.length > 0) popupEl = candPopups[0];
    }

    let notifPageHref = '';
    if (popupEl) {
        const goPageLink = Array.from(popupEl.querySelectorAll?.('a[href]') || []).find(a =>
            /ir\s+[àa]\s+p[áa]gina|go\s+to\s+page|notif/i.test(`${limparTexto(a.textContent)} ${a.getAttribute?.('href') || ''}`)
        );
        if (goPageLink) notifPageHref = String(goPageLink.getAttribute?.('href') || '');
    }

    // Localiza a faixa do menu superior próxima a "Bem-vindo" (onde ficam o ícone [!] e as abas principais)
    let menuBarScope = null;
    let bemVindoAnchorRef = null;
    const reBemVindo = /^(?:bem[\s-]?vindo|welcome|start|home|in[íi]cio|hem|v[äa]lkommen|bienvenido|benvenuto|bienvenue)$/i;
    const reOutrasAbas = /^(?:cidade|city|local|locale|personagem|character|artista|artist|companhia|company|guia|guides?|paradas|charts|social|loja|shop)$/i;
    const linksBv = Array.from(doc.querySelectorAll('a') || []).filter(a => !dentroUiIgnorada(a) && reBemVindo.test(limparTexto(a.textContent)));
    for (const bv of linksBv) {
        const directLi = bv.closest?.('li');
        const cands = [directLi?.parentElement, bv.closest?.('ul, ol, nav'), bv.parentElement].filter(Boolean);
        for (const cont of cands) {
            const abasCount = Array.from(cont.querySelectorAll?.('a') || []).filter(a => a !== bv && reOutrasAbas.test(limparTexto(a.textContent))).length;
            if (abasCount >= 2) {
                let barra = cont;
                for (let up = 0; up < 3 && barra.parentElement; up++) {
                    const pai = barra.parentElement;
                    if (pai.tagName === 'BODY' || pai.querySelector?.('#ppm-content, #ppm-main')) break;
                    barra = pai;
                }
                menuBarScope = barra;
                bemVindoAnchorRef = directLi || bv;
                break;
            }
        }
        if (menuBarScope) break;
    }

    let badgeTotal = null;
    const numElExato = doc.querySelector?.('#top-menu-notifications-num');
    if (numElExato && !dentroUiIgnorada(numElExato)) {
        const stNumAttr = String(numElExato.getAttribute?.('style') || '');
        const ocultoNum = Boolean(
            numElExato.hidden === true ||
            (typeof numElExato.hasAttribute === 'function' && numElExato.hasAttribute('hidden')) ||
            /display\s*:\s*none|visibility\s*:\s*hidden/i.test(stNumAttr) ||
            numElExato.style?.display === 'none' ||
            numElExato.style?.visibility === 'hidden'
        );
        if (ocultoNum) {
            badgeTotal = 0;
        } else {
            const numTxt = limparTexto(numElExato.textContent);
            if (/^\d{1,3}$/.test(numTxt)) badgeTotal = parseInt(numTxt, 10);
            else if (!/\d/.test(numTxt)) badgeTotal = 0;
        }
    }

    const explicitTopMenuBtn = badgeTotal === null
        ? doc.querySelector?.('#top-menu-notifications, #top-menu-notification, [id^="top-menu-notification"]:not(#top-menu-notifications-list)')
        : null;
    if (explicitTopMenuBtn && !dentroUiIgnorada(explicitTopMenuBtn)) {
        const expHref = explicitTopMenuBtn.tagName === 'A' ? String(explicitTopMenuBtn.getAttribute?.('href') || '') : '';
        if (!notifPageHref && /notif/i.test(expHref)) notifPageHref = expHref;
        const numSpan = Array.from(explicitTopMenuBtn.querySelectorAll?.('span, sup, b, strong, div, small, em') || [])
            .map(c => limparTexto(c.textContent))
            .find(t => /^\d{1,3}$/.test(t));
        const expTxt = limparTexto(explicitTopMenuBtn.textContent);
        if (numSpan) badgeTotal = parseInt(numSpan, 10);
        else if (/^!?\s*(\d{1,3})$/.test(expTxt)) badgeTotal = parseInt(expTxt.match(/^!?\s*(\d{1,3})$/)[1], 10);
        else if (!/\d/.test(expTxt)) badgeTotal = 0;
    }

    // Busca na área superior o botão [!] de notificações e seu badge numérico (fallback genérico)
    const rawTopoEls = badgeTotal === null ? Array.from(doc.querySelectorAll('a, button, div, span, li') || []) : [];
    const scoredBadgeRoots = [];

    for (const el of rawTopoEls) {
        if (dentroUiIgnorada(el) || el.closest?.('#top-menu-notifications-list')) continue;
        if (el.querySelector?.('#ppm-content, #ppm-main, table, form, select')) continue;
        const im = el.querySelector?.('img');
        const imMeta = im ? `${im.getAttribute?.('src') || ''} ${im.getAttribute?.('alt') || ''} ${im.getAttribute?.('title') || ''}` : '';
        const meta = `${el.id || ''} ${el.className || ''} ${el.getAttribute?.('title') || ''} ${el.getAttribute?.('aria-label') || ''} ${el.getAttribute?.('onclick') || ''} ${el.getAttribute?.('href') || ''} ${imMeta}`;
        if (/calend[áa]rio|calendar|clock|relogio|tempo|timer|\blogo\b|logoff|logout|signout|\bsair\b|idioma|language/i.test(meta)) continue;
        const txt = limparTexto(el.textContent);
        if (txt.length > 20 || /\d:\d/.test(txt) || /%/.test(txt)) continue;
        if (/\b(?:dia|day|ano|year)\s+\d/i.test(txt)) continue;
        if (popupEl && (popupEl === el || (popupEl.contains(el) && reTituloNotif.test(txt)))) continue;

        const temImgNotif = /(?:notif|exclam|warning|alert|bell|priority_high)/i.test(imMeta);
        const temMetaNotif = /(?:notif|exclam|priority_high|bell|warning|alert)/i.test(meta);
        const ehLiteralExclam = /^!\s*\d{0,3}$/.test(txt);
        const naMenuBar = Boolean(menuBarScope && menuBarScope.contains(el));
        const antesBemVindo = Boolean(
            naMenuBar &&
            bemVindoAnchorRef &&
            typeof el.compareDocumentPosition === 'function' &&
            (el.compareDocumentPosition(bemVindoAnchorRef) & 4) !== 0 &&
            !reOutrasAbas.test(txt) &&
            !reBemVindo.test(txt)
        );
        const temVisualTrigger = el.tagName === 'A' || el.tagName === 'BUTTON' || Boolean(el.querySelector?.('a, img, i, svg, .material-icons, .material-symbols-outlined, [class*="badge" i], [class*="count" i]'));

        if (!ehLiteralExclam && !temImgNotif && !temMetaNotif && !(antesBemVindo && temVisualTrigger && (/^!/.test(txt) || /\d{1,3}/.test(txt) || txt === ''))) {
            continue;
        }

        let numEncontrado = null;
        const numChild = Array.from(el.querySelectorAll?.('span, sup, b, strong, div, small, em') || [])
            .map(c => limparTexto(c.textContent))
            .find(t => /^\d{1,3}$/.test(t));
        if (numChild) {
            numEncontrado = parseInt(numChild, 10);
        } else {
            const mExcl = txt.match(/^!\s*(\d{1,3})$/);
            const mOnly = (temMetaNotif || temImgNotif) && /^\d{1,3}$/.test(txt) ? [null, txt] : null;
            const mInline = mExcl || mOnly;
            if (mInline && mInline[1]) {
                numEncontrado = parseInt(mInline[1], 10);
            } else if (el.tagName === 'A' || el.tagName === 'BUTTON' || el.querySelector?.('img') || temMetaNotif) {
                const par = el.parentElement;
                const sibBadge = par && par !== menuBarScope && (par.children?.length || 0) <= 3
                    ? Array.from(par.children || [])
                        .filter(ch => ch !== el && !dentroUiIgnorada(ch))
                        .map(ch => limparTexto(ch.textContent))
                        .find(t => /^\d{1,3}$/.test(t))
                    : null;
                if (sibBadge) {
                    numEncontrado = parseInt(sibBadge, 10);
                } else if ((ehLiteralExclam || temImgNotif || temMetaNotif) && !/\d/.test(txt)) {
                    numEncontrado = 0;
                }
            }
        }

        if (numEncontrado === null && !notifPageHref && el.tagName === 'A' && /notif/i.test(String(el.getAttribute?.('href') || ''))) {
            notifPageHref = String(el.getAttribute?.('href') || '');
        }
        if (typeof numEncontrado === 'number') {
            const score = (numEncontrado > 0 ? 100 : 10)
                + (temMetaNotif || temImgNotif ? 20 : 0)
                + (ehLiteralExclam ? 15 : 0)
                + (naMenuBar ? 10 : 0)
                + (el.tagName === 'A' || el.tagName === 'BUTTON' ? 5 : 0);
            scoredBadgeRoots.push({ el, numEncontrado, score });
        }
    }

    if (scoredBadgeRoots.length > 0) {
        scoredBadgeRoots.sort((a, b) => b.score - a.score);
        for (const item of scoredBadgeRoots) {
            if (!notifPageHref && item.el.tagName === 'A' && /notif/i.test(String(item.el.getAttribute?.('href') || ''))) {
                notifPageHref = String(item.el.getAttribute?.('href') || '');
            }
        }
        badgeTotal = scoredBadgeRoots[0].numEncontrado;
    }

    if (!popupEl) {
        if (typeof badgeTotal === 'number') {
            return {
                badgeTotal,
                notifPageHref,
                messagesCount: badgeTotal === 0 ? 0 : null,
                notificationsCount: badgeTotal === 0 ? 0 : badgeTotal
            };
        }
        return { badgeTotal: null, notifPageHref, messagesCount: null, notificationsCount: null };
    }

    const limparTextoPopup = (el) => {
        const cl = el.cloneNode ? el.cloneNode(true) : el;
        cl.querySelectorAll?.('.material-icons, .material-symbols-outlined, .material-symbols-rounded, .material-symbols-sharp, script, style, svg, img').forEach?.(n => n.remove());
        return limparTexto(cl.textContent)
            .replace(/\bschedule\s*(?=\d{1,2}:\d{2})/gi, '')
            .replace(/(\d{1,2}:\d{2})(?=[A-Za-zÀ-ÿ])/g, '$1 ');
    };

    const ehOcultoPopup = (el) => {
        if (!el || el === popupEl) return false;
        if (el.hidden === true || (typeof el.hasAttribute === 'function' && el.hasAttribute('hidden'))) return true;
        const stAttr = String(el.getAttribute?.('style') || '');
        if (/display\s*:\s*none|visibility\s*:\s*hidden/i.test(stAttr)) return true;
        if (el.style?.display === 'none' || el.style?.visibility === 'hidden') return true;
        const win = el.ownerDocument?.defaultView;
        if (win && typeof win.getComputedStyle === 'function') {
            try {
                const cs = win.getComputedStyle(el);
                if (cs && (cs.display === 'none' || cs.visibility === 'hidden')) return true;
            } catch (_) {}
        }
        return false;
    };

    const ignorarTextoItem = /^(?:notifica[çc][õo]es|notifications|(?:\d{1,2}\/\d{1,2}\/\d{2,4}\s*)?(?:limpar\s+tudo|clear\s+all)(?:\s*\d{1,2}\/\d{1,2}\/\d{2,4})?|(?:ir\s+[àa]\s+p[áa]gina|go\s+to\s+page)(?:\s+(?:limpar\s+tudo|clear\s+all))?|carregando\.{0,3}|loading\.{0,3}|reply|close|clear|delete|responder|fechar|excluir|×|✕|↩|\d{1,2}\/\d{1,2}\/\d{2,4})$/i;

    const ehItemPopup = (el, exigirHora = false) => {
        if (!el || el === popupEl || ehOcultoPopup(el)) return false;
        const tag = String(el.tagName || '').toUpperCase();
        if (tag === 'TD' || tag === 'TH' || tag === 'SPAN' || tag === 'A') return false;
        const txt = limparTextoPopup(el);
        if (!txt || txt.length < 4 || ignorarTextoItem.test(txt)) return false;
        if (/^(?:notifica[çc][õo]es|notifications)\b/i.test(txt) && /(?:limpar\s+tudo|ir\s+[àa]\s+p[áa]gina|clear\s+all|go\s+to\s+page)/i.test(txt)) return false;
        if (reVazioPopup.test(txt)) return false;
        const temHora = /\b\d{1,2}:\d{2}\b/.test(txt);
        const temLinkConteudo = Array.from(el.querySelectorAll?.('a') || []).some(a => {
            if (ehOcultoPopup(a)) return false;
            const at = limparTextoPopup(a);
            return at.length >= 3 && !ignorarTextoItem.test(at);
        });
        if (exigirHora) return temHora && temLinkConteudo;
        return temHora || temLinkConteudo;
    };

    const filtrarFolhasPopup = (exigirHora) => {
        const allCands = Array.from(popupEl.querySelectorAll('li, tr, div, p') || []);
        return allCands.filter(el => {
            if (!ehItemPopup(el, exigirHora)) return false;
            const descItem = Array.from(el.querySelectorAll?.('li, tr, div, p') || []).some(ch => ch !== el && ehItemPopup(ch, exigirHora));
            return !descItem;
        });
    };

    const timedCands = filtrarFolhasPopup(true);
    const explicitPopupItems = Array.from(popupEl.querySelectorAll?.('.notification-item') || [])
        .filter(el => !ehOcultoPopup(el));
    let rowCands = explicitPopupItems.length > 0 ? explicitPopupItems : timedCands;
    if (rowCands.length === 0) {
        const horaSemLink = Array.from(popupEl.querySelectorAll('li, tr, div, p') || []).filter(el => {
            if (!el || el === popupEl || ehOcultoPopup(el)) return false;
            const tag = String(el.tagName || '').toUpperCase();
            if (tag === 'TD' || tag === 'TH' || tag === 'SPAN' || tag === 'A') return false;
            const txt = limparTextoPopup(el);
            return Boolean(txt && txt.length >= 8 && !ignorarTextoItem.test(txt) && !reVazioPopup.test(txt) && /\b\d{1,2}:\d{2}\b/.test(txt));
        });
        rowCands = horaSemLink.length > 0 ? horaSemLink : filtrarFolhasPopup(false);
    }

    const seen = new Set();
    const itensPopup = [];

    if (rowCands.length > 0) {
        for (const row of rowCands) {
            const txt = limparTextoPopup(row);
            if (!txt || seen.has(txt)) continue;
            seen.add(txt);
            const anchorEls = Array.from(row.querySelectorAll?.('a') || []);
            const hrefs = anchorEls.map(a => String(a.getAttribute?.('href') || ''));
            const linkTexts = anchorEls.map(a => limparTextoPopup(a)).filter(Boolean);
            itensPopup.push({ txt, hrefs, linkTexts });
        }
    } else {
        const links = Array.from(popupEl.querySelectorAll?.('a') || []).filter(a => {
            if (ehOcultoPopup(a)) return false;
            const txt = limparTextoPopup(a);
            return txt.length >= 3 && !ignorarTextoItem.test(txt);
        });
        for (const a of links) {
            const txt = limparTextoPopup(a);
            if (seen.has(txt)) continue;
            seen.add(txt);
            const href = String(a.getAttribute?.('href') || '');
            itensPopup.push({ txt, hrefs: [href], linkTexts: [txt] });
        }
    }

    const itensFinais = (typeof badgeTotal === 'number' && badgeTotal >= 0 && itensPopup.length > badgeTotal)
        ? itensPopup.slice(0, badgeTotal)
        : itensPopup;

    let messagesCount = 0;
    let notificationsCount = 0;
    for (const it of itensFinais) {
        if (
            REGEX_NOTIF_MSG_ITEM.test(it.txt) ||
            (Array.isArray(it.linkTexts) && it.linkTexts.some(lt => REGEX_NOTIF_MSG_ITEM.test(lt))) ||
            it.hrefs.some(h => REGEX_NOTIF_MSG_HREF.test(h))
        ) {
            messagesCount += 1;
        } else {
            notificationsCount += 1;
        }
    }

    const totalParsed = messagesCount + notificationsCount;
    if (totalParsed === 0) {
        const popupTxt = limparTextoPopup(popupEl);
        if (reVazioPopup.test(popupTxt)) {
            return {
                badgeTotal: typeof badgeTotal === 'number' ? badgeTotal : 0,
                notifPageHref,
                messagesCount: 0,
                notificationsCount: 0
            };
        }
        if (typeof badgeTotal === 'number' && badgeTotal > 0) {
            return { badgeTotal, notifPageHref, messagesCount: null, notificationsCount: badgeTotal };
        }
    }
    return {
        badgeTotal: typeof badgeTotal === 'number' ? badgeTotal : totalParsed,
        notifPageHref,
        messagesCount,
        notificationsCount
    };
}

/**
 * Interpreta a resposta de /WebServices/A/Open.asmx/GetMenuNotifications (HTML em JSON `.d`, array ou objeto).
 */
export function extrairNotificacoesDeMenuWebService(rawData, maxCount = null) {
    if (rawData === null || rawData === undefined) return { messagesCount: null, notificationsCount: null };

    const reVazioWs = /(?:voc[êe]\s+n[ãa]o\s+tem\s+notifica[çc][õo]es\s+pendentes|you\s+have\s+no\s+pending\s+notifications|no\s+pending\s+notifications|sem\s+notifica[çc][õo]es\s+pendentes|nenhuma\s+notifica[çc][ãa]o\s+pendente)/i;
    const stripTags = (s) => limparTexto(String(s || '').replace(/<[^>]*>/g, ' '))
        .replace(/\bschedule\s*(?=\d{1,2}[:/.-])/gi, '')
        .replace(/(\d{1,2}:\d{2})(?=[A-Za-zÀ-ÿ])/g, '$1 ');

    const unwrap = (val) => {
        let cur = val;
        for (let depth = 0; depth < 3; depth++) {
            if (cur && typeof cur === 'object' && !Array.isArray(cur) && Object.prototype.hasOwnProperty.call(cur, 'd')) {
                cur = cur.d;
                continue;
            }
            if (typeof cur === 'string') {
                const t = cur.trim();
                if ((t.startsWith('{') && t.endsWith('}')) || (t.startsWith('[') && t.endsWith(']'))) {
                    try {
                        cur = JSON.parse(t);
                        continue;
                    } catch (_) {}
                }
            }
            break;
        }
        return cur;
    };

    const payload = unwrap(rawData);
    if (payload === null || payload === undefined) return { messagesCount: null, notificationsCount: null };

    if (typeof payload === 'string') {
        const htmlStr = payload.trim();
        if (!htmlStr || reVazioWs.test(stripTags(htmlStr))) {
            return { messagesCount: 0, notificationsCount: 0 };
        }
        if (/<[a-z][\s\S]*>/i.test(htmlStr) && typeof DOMParser !== 'undefined') {
            const parsedDoc = new DOMParser().parseFromString(`<div id="top-menu-notifications-list">${htmlStr}</div>`, 'text/html');
            const resTopo = extrairNotificacoesTopoMonitor(parsedDoc);
            if (typeof resTopo.messagesCount === 'number' && typeof resTopo.notificationsCount === 'number') {
                const total = resTopo.messagesCount + resTopo.notificationsCount;
                if (typeof maxCount === 'number' && maxCount > 0 && total > maxCount) {
                    const itens = Array.from(parsedDoc.querySelectorAll('.notification-item')).slice(0, maxCount);
                    let m = 0;
                    let n = 0;
                    for (const it of itens) {
                        const cl = it.cloneNode(true);
                        cl.querySelectorAll('.material-icons, .material-symbols-outlined, .material-symbols-rounded, .material-symbols-sharp, script, style, svg, img').forEach(x => x.remove());
                        const tx = stripTags(cl.textContent);
                        const anchors = Array.from(it.querySelectorAll('a'));
                        const isMsg = REGEX_NOTIF_MSG_ITEM.test(tx)
                            || anchors.some(a => REGEX_NOTIF_MSG_ITEM.test(stripTags(a.textContent)))
                            || anchors.some(a => REGEX_NOTIF_MSG_HREF.test(String(a.getAttribute('href') || '')));
                        if (isMsg) m += 1;
                        else n += 1;
                    }
                    return { messagesCount: m, notificationsCount: n };
                }
                return { messagesCount: resTopo.messagesCount, notificationsCount: resTopo.notificationsCount };
            }
            const resPag = extrairContagemPaginaNotificacoes(parsedDoc, maxCount);
            if (typeof resPag.messagesCount === 'number' && typeof resPag.notificationsCount === 'number') {
                return resPag;
            }
        }
        return { messagesCount: null, notificationsCount: null };
    }

    if (Array.isArray(payload)) {
        const list = (typeof maxCount === 'number' && maxCount > 0) ? payload.slice(0, maxCount) : payload;
        let messagesCount = 0;
        let notificationsCount = 0;
        for (const item of list) {
            if (item === null || item === undefined) continue;
            if (typeof item === 'string') {
                const tx = stripTags(item);
                if (!tx || reVazioWs.test(tx)) continue;
                if (REGEX_NOTIF_MSG_ITEM.test(tx)) messagesCount += 1;
                else notificationsCount += 1;
                continue;
            }
            if (typeof item === 'object') {
                const strVals = [];
                const hrefVals = [];
                for (const [k, v] of Object.entries(item)) {
                    if (typeof v !== 'string') continue;
                    const tv = v.trim();
                    if (!tv) continue;
                    if (/^(?:url|href|link|actionurl|targeturl)$/i.test(k) || /^\/|^https?:/i.test(tv)) {
                        hrefVals.push(tv);
                    } else if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(tv)) {
                        strVals.push(stripTags(tv));
                    }
                }
                const combined = strVals.join(' ');
                if (!combined && !hrefVals.length) continue;
                const isMsg = item.Type === 56
                    || REGEX_NOTIF_MSG_ITEM.test(combined)
                    || strVals.some(sv => REGEX_NOTIF_MSG_ITEM.test(sv))
                    || hrefVals.some(hv => REGEX_NOTIF_MSG_HREF.test(hv));
                if (isMsg) messagesCount += 1;
                else notificationsCount += 1;
            }
        }
        return { messagesCount, notificationsCount };
    }

    if (typeof payload === 'object') {
        for (const key of ['Html', 'html', 'HTML', 'Content', 'content', 'Markup', 'markup', 'ListHtml', 'listHtml', 'NotificationsHtml']) {
            if (typeof payload[key] === 'string') {
                const res = extrairNotificacoesDeMenuWebService(payload[key], maxCount);
                if (typeof res.messagesCount === 'number' && typeof res.notificationsCount === 'number') return res;
            }
        }
        for (const key of ['Items', 'items', 'Notifications', 'notifications', 'List', 'list', 'Data', 'data', 'Results', 'results', 'Messages', 'messages']) {
            if (Array.isArray(payload[key])) {
                return extrairNotificacoesDeMenuWebService(payload[key], maxCount);
            }
        }
        for (const key of ['Count', 'count', 'Total', 'total', 'UnreadCount', 'unreadCount']) {
            if (payload[key] === 0) return { messagesCount: 0, notificationsCount: 0 };
        }
    }

    return { messagesCount: null, notificationsCount: null };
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

function detectarIconeVendaMusicaRow(tr) {
    if (!tr || !tr.querySelectorAll) return false;
    const imgs = Array.from(tr.querySelectorAll('img') || []);
    return imgs.some(img => {
        const meta = `${img.getAttribute?.('src') || ''} ${img.getAttribute?.('alt') || ''} ${img.getAttribute?.('title') || ''}`;
        if (/\b(?:note|music|song|nota)\b/i.test(meta) && !/money|bag|coin|sale|sell|saco|cash|dollar|gold/i.test(meta)) {
            return false;
        }
        return /money|bag|coin|sale|sell|market|cash|dollar|currency|saco|venda|dinheiro/i.test(meta);
    });
}

function extrairDataEscritaLinhaMusica(tr) {
    if (!tr) return '';
    const txt = limparTexto(tr.textContent);
    const m = /\b(\d{1,2}\/\d{1,2}\/\d{4}|\d{4}-\d{1,2}-\d{1,2})\b/.exec(txt);
    return m ? m[1] : '';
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
        let tituloBox = '';
        if (parentBox) {
            const h2Box = parentBox.querySelector?.('h2');
            tituloBox = limparTexto(h2Box?.textContent);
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
                /m[úu]sicas\s+novas|new\s+songs|repert[óo]rio|repertoire|m[úu]sicas\s+lan[çc]adas|released\s+songs|m[úu]sicas\s+conhecidas|known\s+songs|can[çc][õo]es|songs/i.test(
                    tituloBox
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

        const tr = a.closest?.('tr');
        const writtenDate = extrairDataEscritaLinhaMusica(tr);
        const parsedUtc = writtenDate ? parseDataCalendarioUtc(writtenDate) : NaN;
        const writtenUtc = Number.isFinite(parsedUtc) ? parsedUtc : null;
        const forSale = detectarIconeVendaMusicaRow(tr);
        const section = (writtenUtc !== null || /conhecid|known/i.test(tituloBox)) ? 'known' : 'new';

        out.push({
            songId,
            name,
            url,
            forSale,
            writtenDate,
            writtenUtc,
            section
        });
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
 * Avalia qual é a BH (26/26) própria mais recente de uma lista de músicas, evitando que
 * músicas antigas paradas em "Músicas novas prontas para o lançamento" (ou à venda)
 * mascarem uma BH composta mais recentemente em "Músicas conhecidas".
 */
export async function resolverMelhorBhPorMusicas(lista, {
    cache = {},
    fetchDetalhes = null,
    age = null,
    charId = '',
    charName = '',
    maxUncached = MAX_SONGS_UNCACHED_PER_CHAR,
    nowOpt = null,
    shouldCancel = null
} = {}) {
    if (typeof age === 'number' && age < 16) {
        return { bhStatus: avaliarBhPersonagem(null, nowOpt, age), cacheAlterado: false };
    }
    if (!Array.isArray(lista) || !lista.length) {
        return {
            bhStatus: { status: 'none', age, songName: '', writtenDate: '', daysSince: null, daysRemaining: null, ready: false, totalSongs: 0 },
            cacheAlterado: false
        };
    }

    const normChar = normalizarComparacao(charName || '');
    const strCharId = String(charId || '').trim();
    const avaliarCandidataBh = (info) => {
        if (!info || !info.isBh || !info.writtenDate) return null;
        const autorConfere =
            (!info.authorId && !info.authorName) ||
            (strCharId && info.authorId && strCharId === String(info.authorId)) ||
            (normChar && info.authorName && normalizarComparacao(info.authorName) === normChar);
        if (!autorConfere) return null;
        const writtenUtc = parseDataCalendarioUtc(info.writtenDate);
        if (!Number.isFinite(writtenUtc)) return null;
        return { info, writtenUtc };
    };

    let melhor = null;
    const atualizarMelhor = (info) => {
        const cand = avaliarCandidataBh(info);
        if (!cand) return;
        if (!melhor || cand.writtenUtc > melhor.writtenUtc) {
            melhor = cand;
        }
    };

    const semCache = [];
    for (const item of lista) {
        const cached = cache[item.songId] || null;
        const cacheValido = cached && typeof cached.mel === 'number' && typeof cached.letN === 'number';
        if (cacheValido) {
            atualizarMelhor(cached);
        } else {
            semCache.push(item);
        }
    }

    // Prioridade: 1) Novas sem ícone de venda -> 2) Conhecidas (ordenadas por data) -> 3) Novas à venda (💰)
    const filaOrdenada = [
        ...semCache.filter(it => it.section !== 'known' && !it.forSale),
        ...semCache.filter(it => it.section === 'known'),
        ...semCache.filter(it => it.section !== 'known' && it.forSale)
    ];

    let cacheAlterado = false;
    let fetchesSemCache = 0;

    for (const item of filaOrdenada) {
        if (typeof shouldCancel === 'function' && shouldCancel()) break;
        if (item.section === 'known' && item.writtenUtc !== null && melhor && item.writtenUtc <= melhor.writtenUtc) {
            continue;
        }
        if (fetchesSemCache >= maxUncached) break;
        fetchesSemCache += 1;

        const parsed = typeof fetchDetalhes === 'function' ? await fetchDetalhes(item) : null;
        if (!parsed) continue;

        const info = {
            songId: item.songId,
            name: parsed.name || item.name,
            mel: parsed.mel,
            letN: parsed.letN,
            isBh: parsed.isBh,
            writtenDate: parsed.writtenDate || item.writtenDate || '',
            authorName: parsed.authorName || '',
            authorId: parsed.authorId || ''
        };
        cache[item.songId] = info;
        cacheAlterado = true;
        atualizarMelhor(info);
    }

    if (melhor) {
        return { bhStatus: avaliarBhPersonagem(melhor.info, nowOpt, age), cacheAlterado };
    }
    return {
        bhStatus: { status: 'none', age, songName: '', writtenDate: '', daysSince: null, daysRemaining: null, ready: false, totalSongs: lista.length },
        cacheAlterado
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

export function normalizarListaConjuges(spouseInfo) {
    if (!spouseInfo || typeof spouseInfo !== 'object') return [];
    const lista = [];
    const vistos = new Set();
    const rootCharName = String(spouseInfo.charName || '').trim();
    const pushItem = (raw) => {
        const sid = String(raw?.spouseId || '').trim();
        const ownerChar = String(raw?.charName || rootCharName || '').trim();
        const dedup = ownerChar ? `${ownerChar.toLowerCase()}::${sid}` : sid;
        if (!sid || vistos.has(dedup)) return;
        vistos.add(dedup);
        lista.push({
            spouseId: sid,
            spouseName: String(raw?.spouseName || '').trim(),
            nextBirthdayIso: String(raw?.nextBirthdayIso || '').trim(),
            nextBirthdayStr: String(raw?.nextBirthdayStr || '').trim(),
            isEngaged: Boolean(raw?.isEngaged),
            ...(ownerChar ? { charName: ownerChar } : {})
        });
    };
    if (Array.isArray(spouseInfo.spouses)) {
        spouseInfo.spouses.forEach(pushItem);
    }
    if (spouseInfo.spouseId) {
        pushItem(spouseInfo);
    }
    return lista;
}

/**
 * Combina os alertas de Humor/Saúde (< 80%), Diário, Cooldown de BH (60+ dias) e aniversário do(s) cônjuge(s).
 */
export function montarAlertasCompletosPersonagem(charInfo, diaryAnalysis, bhStatus = null, spouseInfo = null, nowMs = Date.now()) {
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
    const conjugesLista = normalizarListaConjuges(spouseInfo);
    if (conjugesLista.length > 0) {
        const infoRelogio = obterInfoRelogioPopmundoAtual(null, nowMs);
        conjugesLista.forEach(sp => {
            if (sp.spouseId && sp.nextBirthdayIso && sp.nextBirthdayIso === infoRelogio.cityTodayIso) {
                lista.push({
                    type: 'spouse_birthday',
                    target: sp.spouseName || '',
                    date: sp.nextBirthdayStr || '',
                    time: '',
                    isEngaged: Boolean(sp.isEngaged)
                });
            }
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
    },
    {
        id: 'spouse_birthday',
        match: (item) => Boolean(item?.isSpouseBirthday),
        icon: '🎂',
        getText: (item) => item?.isEngaged
            ? fmtUtils(
                'Hoje é aniversário do(a) seu(sua) noivo(a) {nome}! Dê um bolo de aniversário para a pessoa amada e um cartão de aniversário.',
                "Today is your fiancé(e) {nome}'s birthday! Give a birthday cake and a birthday card to your loved one.",
                { nome: item?.spouseName || '' }
            )
            : fmtUtils(
                'Hoje é aniversário do(a) seu cônjuge {nome}! Dê um bolo de aniversário para a pessoa amada e um cartão de aniversário.',
                "Today is your spouse {nome}'s birthday! Give a birthday cake and a birthday card to your loved one.",
                { nome: item?.spouseName || '' }
            )
    }
];

export function obterDicasEventosDiaCalendario(ev) {
    if (!ev || !Array.isArray(ev.items)) return [];
    const vistos = new Set();
    const dicas = [];
    for (const item of ev.items) {
        for (const regra of REGRAS_DICAS_CALENDARIO) {
            const chave = regra.id === 'spouse_birthday'
                ? `spouse:${item?.spouseId || item?.spouseName || ''}`
                : regra.id;
            if (!vistos.has(chave) && regra.match(item)) {
                vistos.add(chave);
                dicas.push({
                    id: regra.id,
                    icon: regra.icon,
                    text: typeof regra.getText === 'function' ? regra.getText(item) : tUtils(regra.pt, regra.en)
                });
            }
        }
    }
    return dicas;
}

function extrairCharIdDeHrefMonitor(href) {
    const s = String(href || '').trim();
    if (!s) return '';
    const m = /\/Character\/(?:(?:Family|FamilyTree|FamilyRelations|Relations|History|Diary|Blog|Items|Overview)\/)*(\d+)(?:[/?#]|$)/i.exec(s);
    if (m && m[1]) return String(m[1]);
    const q = /[?&](?:CharacterID|charId|id)=(\d+)/i.exec(s);
    return q?.[1] ? String(q[1]) : '';
}

/**
 * Extrai TODOS os cônjuges ativos ("Casados desde: ..." e "Noivos(as)") da página /World/Popmundo.aspx/Character/Family.
 * Ignora casamentos "Encerrado", "Divorciados", "Viúvos" e "Anulados".
 */
export function extrairConjugesAtivosDeFamiliaDoc(doc, excludeCharId = '') {
    if (!doc) return [];
    const scope = doc.getElementById?.('ppm-content') || doc.querySelector?.('#ctl00_cphLeftColumn') || doc.body || doc;
    if (!scope) return [];
    const excludeStr = String(excludeCharId || '').trim();

    const identificarSecao = (txt) => {
        const clean = limparTexto(txt).replace(/\s*\(\d+\)\s*$/, '').replace(/:$/, '').trim();
        if (!clean || clean.length > 60) return '';
        if (/^(?:pais|parents)$/i.test(clean)) return 'pais';
        if (/^(?:irm[ãa]os(?:\(?[ãa]s?\)?)?|siblings|brothers\s+and\s+sisters)$/i.test(clean)) return 'irmaos';
        if (/^(?:c[ôo]njuges(?:\(?s\)?)?|c[ôo]njuge\(s\)|spouses?(?:\(?s\)?)?|partners?)$/i.test(clean)) return 'conjuges';
        if (/^(?:filhos?(?:\(?as?\)?)?|children)$/i.test(clean)) return 'filhos';
        if (/^(?:av[óo]s|grandparents|netos?(?:\(?as?\)?)?|grandchildren|primos?(?:\(?as?\)?)?|cousins|tios?(?:\(?as?\)?)?|sobrinhos?(?:\(?as?\)?)?|outros\s+familiares|other\s+relatives)$/i.test(clean)) return 'outros';
        return '';
    };

    const ehIgnorado = (el) => Boolean(el?.closest?.('#ppm-sidemenu, #ctl00_cphRightColumn, nav, header, footer, .pm-ba-ignore, #pm-familia-arvore-wrap'));

    const avaliarStatusCardCasamento = (cardTxtRaw) => {
        const txt = limparTexto(cardTxtRaw);
        const encerradoOuDivorcio = /\b(?:encerrad[oa]s?|finalizad[oa]s?|ended|terminated|divorciad[oa]s?|divorced|vi[úu]v[oa]s?|widowed|anulad[oa]s?|annulled)\b/i.test(txt);
        const temCasadosDesde = /\bcasad[oa]s?\s+desde\b|\bmarried\s+since\b/i.test(txt);
        const temCasadoFechadoSemDesde = !temCasadosDesde && /\bcasad[oa]s?\s*:\s*\d{1,2}\//i.test(txt);
        const isEngaged = !temCasadosDesde && /(?:^|\b)(?:noiv[oa]s?(?:\s*\(as?\))?|noivado|engaged|fianc[ée]e?)(?!\w)/i.test(txt);
        const ativo = !encerradoOuDivorcio && !temCasadoFechadoSemDesde;
        return { ativo, temCasadosDesde, isEngaged };
    };

    const limparTextoCardSemIdHolder = (cardEl) => {
        if (!cardEl) return '';
        let alvo = cardEl;
        if (typeof cardEl.cloneNode === 'function' && typeof cardEl.querySelectorAll === 'function') {
            try {
                const clone = cardEl.cloneNode(true);
                clone.querySelectorAll?.('.idHolder, script, style').forEach?.(n => n.remove?.());
                alvo = clone;
            } catch (_) { /* ignore */ }
        }
        const rawHtml = String(alvo?.innerHTML || '');
        if (rawHtml && /<[^>]+>/.test(rawHtml)) {
            const comEspacos = limparTexto(
                rawHtml
                    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ')
                    .replace(/<[^>]+>/g, ' ')
                    .replace(/&nbsp;/gi, ' ')
            );
            if (comEspacos) return comEspacos;
        }
        return limparTexto(alvo?.textContent || cardEl.textContent);
    };

    const allBoxes = Array.from(scope.querySelectorAll?.('.box') || []).filter(b => !ehIgnorado(b));
    const raizesOrdenadas = [];
    const seenRaizes = new Set();
    const pushRaiz = (el) => {
        if (el && !seenRaizes.has(el)) {
            seenRaizes.add(el);
            raizesOrdenadas.push(el);
        }
    };

    // 1. Box exata "Familiares próximos" / "Close relatives"
    allBoxes.filter(b => {
        const h2 = b.querySelector?.('h2');
        return /^(?:familiares\s+pr[óo]ximos|close\s+relatives|immediate\s+family|family\s+members)$/i.test(limparTexto(h2?.textContent));
    }).forEach(pushRaiz);

    // 2. Qualquer box não-sidebar que contenha cabeçalho de Cônjuges/Spouses
    allBoxes.filter(b => {
        const heads = Array.from(b.querySelectorAll?.('h2, h3, h4, h5, dt, th, legend, strong, b, p, div') || []);
        return heads.some(h => !ehIgnorado(h) && !h.querySelector?.('a, table') && identificarSecao(h.textContent) === 'conjuges');
    }).forEach(pushRaiz);

    // 3. Outras boxes com menção a família/parentes no H2 e por fim o escopo inteiro
    allBoxes.filter(b => {
        const h2 = b.querySelector?.('h2');
        return /familiares|relatives|fam[íi]lia|family/i.test(limparTexto(h2?.textContent));
    }).forEach(pushRaiz);
    pushRaiz(scope);

    for (const raiz of raizesOrdenadas) {
        const candidatos = [];
        const vistosId = new Set();

        // Estratégia principal no DOM do navegador: compareDocumentPosition (idêntica ao ModuloFamiliaArvore)
        const h2Raiz = raiz.querySelector?.(':scope > h2, h2');
        const headers = [];
        Array.from(raiz.querySelectorAll?.('h2, h3, h4, h5, dt, th, legend, strong, b, p, div') || []).forEach(el => {
            if (ehIgnorado(el)) return;
            if (h2Raiz && (el === h2Raiz || h2Raiz.contains?.(el))) return;
            if (el.querySelector?.('a, table, h2, h3, h4, h5')) return;
            const sec = identificarSecao(el.textContent);
            if (!sec) return;
            if (headers.some(h => h.el.contains?.(el) || el.contains?.(h.el))) return;
            headers.push({ chave: sec, el });
        });

        const temComparePos = headers.length > 0 && typeof headers[0].el?.compareDocumentPosition === 'function';
        if (temComparePos) {
            const secaoNoPontoDom = (el) => {
                let encontrada = '';
                for (const h of headers) {
                    const pos = h.el.compareDocumentPosition(el);
                    if (pos & 4) { // DOCUMENT_POSITION_FOLLOWING
                        encontrada = h.chave;
                    }
                }
                return encontrada;
            };

            const cardsVistos = new Set();
            const links = Array.from(raiz.querySelectorAll?.('a[href*="/Character/"]') || [])
                .filter(a => !ehIgnorado(a) && !a.closest?.('h2'));

            for (const link of links) {
                let atual = link.parentNode;
                let cardEl = null;
                while (atual && atual !== raiz && atual.tagName !== 'BODY') {
                    const idsNoBloco = new Set(
                        Array.from(atual.querySelectorAll?.('a[href*="/Character/"]') || [])
                            .map(a => extrairCharIdDeHrefMonitor(a.getAttribute?.('href') || ''))
                            .filter(id => id && id !== excludeStr)
                    );
                    const contemHeader = headers.some(h => atual === h.el || atual.contains?.(h.el));
                    if (idsNoBloco.size === 1 && !contemHeader) {
                        cardEl = atual;
                        atual = atual.parentNode;
                    } else {
                        break;
                    }
                }
                cardEl = cardEl || link.parentNode || link;
                if (cardsVistos.has(cardEl)) continue;
                cardsVistos.add(cardEl);

                if (secaoNoPontoDom(cardEl) !== 'conjuges') continue;

                const linksTexto = Array.from(cardEl.querySelectorAll?.('a[href*="/Character/"]') || []);
                const linkNome = linksTexto.find(a => limparNomeChar(a.textContent)) || link;
                const spouseId = extrairCharIdDeHrefMonitor(linkNome.getAttribute?.('href') || '');
                if (!spouseId) continue;
                if (excludeStr && spouseId === excludeStr) continue;
                const spouseName = limparNomeChar(linkNome.textContent);
                if (!spouseName || vistosId.has(spouseId)) continue;

                const statusInfo = avaliarStatusCardCasamento(limparTextoCardSemIdHolder(cardEl));
                if (!statusInfo.ativo) continue;

                vistosId.add(spouseId);
                candidatos.push({ spouseId, spouseName, temCasadosDesde: statusInfo.temCasadosDesde, isEngaged: statusInfo.isEngaged });
            }
        } else {
            // Fallback em DOM simplificado (mock de testes sem compareDocumentPosition)
            let secaoAtual = '';
            const visitar = (node) => {
                if (!node || node.nodeType !== 1) return;
                if (ehIgnorado(node)) return;
                const tag = String(node.tagName || '').toUpperCase();

                if (/^(?:H2|H3|H4|H5|DT|TH|LEGEND|STRONG|B|P|DIV)$/.test(tag)) {
                    const hasLinkOrTable = Boolean(node.querySelector?.('a, table, h2, h3, h4, h5'));
                    if (!hasLinkOrTable) {
                        const sec = identificarSecao(node.textContent);
                        if (sec) {
                            secaoAtual = sec;
                            return;
                        }
                    }
                }

                if (secaoAtual === 'conjuges' && tag === 'A') {
                    if (node.closest?.('h2')) return;
                    const spouseId = extrairCharIdDeHrefMonitor(node.getAttribute?.('href') || '');
                    if (spouseId) {
                        if (excludeStr && spouseId === excludeStr) return;
                        const spouseName = limparNomeChar(node.textContent);
                        if (spouseName && !vistosId.has(spouseId)) {
                            let container = node.parentNode || node;
                            while (container && container !== raiz && container.tagName !== 'BODY') {
                                const charLinksNoContainer = new Set(
                                    Array.from(container.querySelectorAll?.('a[href*="/Character/"]') || [])
                                        .map(a => extrairCharIdDeHrefMonitor(a.getAttribute?.('href') || ''))
                                        .filter(id => id && id !== excludeStr)
                                );
                                const temSecaoCab = Array.from(container.querySelectorAll?.('h2, h3, h4, h5, dt, th, legend, strong, b, p, div') || [])
                                    .some(el => !el.querySelector?.('a, table') && Boolean(identificarSecao(el.textContent)));
                                if (charLinksNoContainer.size === 1 && !temSecaoCab && container.parentNode && container.parentNode !== raiz) {
                                    const nextParent = container.parentNode;
                                    const linksParent = new Set(
                                        Array.from(nextParent.querySelectorAll?.('a[href*="/Character/"]') || [])
                                            .map(a => extrairCharIdDeHrefMonitor(a.getAttribute?.('href') || ''))
                                            .filter(id => id && id !== excludeStr)
                                    );
                                    const parentTemCab = Array.from(nextParent.querySelectorAll?.('h2, h3, h4, h5, dt, th, legend, strong, b, p, div') || [])
                                        .some(el => !el.querySelector?.('a, table') && Boolean(identificarSecao(el.textContent)));
                                    if (linksParent.size === 1 && !parentTemCab) {
                                        container = nextParent;
                                        continue;
                                    }
                                }
                                break;
                            }
                            const statusInfo = avaliarStatusCardCasamento(limparTextoCardSemIdHolder(container));
                            if (statusInfo.ativo) {
                                vistosId.add(spouseId);
                                candidatos.push({ spouseId, spouseName, temCasadosDesde: statusInfo.temCasadosDesde, isEngaged: statusInfo.isEngaged });
                            }
                        }
                    }
                    return;
                }

                for (const ch of (node.children || [])) {
                    visitar(ch);
                }
            };
            visitar(raiz);
        }

        if (candidatos.length > 0) {
            const comVinculoExplicito = candidatos.filter(c => c.temCasadosDesde || c.isEngaged);
            const escolhidos = comVinculoExplicito.length > 0 ? comVinculoExplicito : candidatos;
            return escolhidos.map(({ spouseId, spouseName, isEngaged }) => ({ spouseId, spouseName, isEngaged: Boolean(isEngaged) }));
        }
    }

    // Fallback: linha/bloco explícito indicando casamento ou noivado ativo dentro da página de família
    const linhas = Array.from(scope.querySelectorAll?.('tr, p, li, div') || []);
    const ativosFallback = [];
    const vistosFb = new Set();
    for (const el of linhas) {
        if (ehIgnorado(el)) continue;
        if (el.querySelector?.('table, h2')) continue;
        const txt = limparTexto(el.textContent);
        if (!txt || txt.length > 260) continue;
        const temCasamento = /casad[oa]s?\s+(?:com|desde)|married\s+(?:to|since)|c[ôo]njuge\s*:|spouse\s*:/i.test(txt);
        const temNoivado = /(?:^|\b)(?:noiv[oa]s?(?:\s*\(as?\))?|noivado|engaged|fianc[ée]e?)(?!\w)/i.test(txt);
        if (!temCasamento && !temNoivado) continue;
        if (/\b(?:encerrad[oa]s?|finalizad[oa]s?|ended|ex[-\s]?c[ôo]njuge|ex[-\s]?spouse|divorciad[oa]s?|divorced)\b/i.test(txt)) continue;
        const links = Array.from(el.querySelectorAll?.('a[href*="/Character/"]') || [])
            .map(a => {
                const cidLink = extrairCharIdDeHrefMonitor(a.getAttribute?.('href') || '');
                return cidLink ? { id: cidLink, name: limparNomeChar(a.textContent) } : null;
            })
            .filter(item => item && item.name && (!excludeStr || item.id !== excludeStr));
        const uniqueIds = new Set(links.map(l => l.id));
        if (uniqueIds.size === 1 && !vistosFb.has(links[0].id)) {
            vistosFb.add(links[0].id);
            ativosFallback.push({ spouseId: links[0].id, spouseName: links[0].name, isEngaged: !temCasamento && temNoivado });
        }
    }

    return ativosFallback;
}

/**
 * Compatibilidade: retorna o primeiro cônjuge ativo encontrado em /Character/Family.
 */
export function extrairConjugeDeFamiliaDoc(doc, excludeCharId = '') {
    const lista = extrairConjugesAtivosDeFamiliaDoc(doc, excludeCharId);
    return lista[0] || null;
}

/**
 * Fallback para extrair cônjuge(s) casado(s) ou noivo(a)(s) na página /World/Popmundo.aspx/Character/Relations/{id}.
 */
export function extrairConjugesDeRelacionamentosDoc(doc, excludeCharId = '') {
    if (!doc) return [];
    const scope = doc.getElementById?.('ppm-content') || doc.querySelector?.('#ctl00_cphLeftColumn') || doc.body || doc;
    if (!scope) return [];
    const excludeStr = String(excludeCharId || '').trim();
    const ehIgnorado = (el) => Boolean(el?.closest?.('#ppm-sidemenu, #ctl00_cphRightColumn, nav, header, footer, h2'));

    const blocos = Array.from(scope.querySelectorAll?.('tr, li, p, div') || []);
    const encontrados = [];
    const vistos = new Set();
    for (const el of blocos) {
        if (ehIgnorado(el) || el.querySelector?.('table')) continue;
        const txt = limparTexto(el.textContent);
        if (!txt || txt.length > 260) continue;
        const ehCasamento = /(?:casad[oa]\s+com|married\s+to|c[ôo]njuge|spouse|\bmarid[oa]\b|\bespos[oa]\b|\bhusband\b|\bwife\b)/i.test(txt);
        const ehNoivado = /(?:^|\b)(?:noiv[oa]s?(?:\s*\(as?\))?|noivado|engaged|fianc[ée]e?)(?!\w)/i.test(txt);
        if (!ehCasamento && !ehNoivado) continue;
        if (/\b(?:encerrad[oa]s?|ended|ex[-\s]?c[ôo]njuge|ex[-\s]?espos[oa]|ex[-\s]?marid[oa]|ex[-\s]?spouse|divorciad[oa]s?|divorced|namorad|rom[âa]ntic|crush|paquera)\b/i.test(txt)) continue;
        const links = Array.from(el.querySelectorAll?.('a[href*="/Character/"]') || [])
            .map(a => {
                const m = /\/Character\/(\d+)(?:[/?#]|$)/i.exec(a.getAttribute?.('href') || '');
                return m?.[1] ? { id: String(m[1]), name: limparNomeChar(a.textContent) } : null;
            })
            .filter(item => item && item.name && (!excludeStr || item.id !== excludeStr));
        const uniqueIds = new Set(links.map(l => l.id));
        if (uniqueIds.size === 1 && !vistos.has(links[0].id)) {
            vistos.add(links[0].id);
            encontrados.push({ spouseId: links[0].id, spouseName: links[0].name, isEngaged: !ehCasamento && ehNoivado });
        }
    }
    return encontrados;
}

export function extrairConjugeDeRelacionamentosDoc(doc, excludeCharId = '') {
    const lista = extrairConjugesDeRelacionamentosDoc(doc, excludeCharId);
    return lista[0] || null;
}

/**
 * Extrai a data de "Próximo aniversário" / "Next birthday" na página Histórico & Diversos (/Character/History).
 */
export function extrairProximoAniversarioDeHistoricoDoc(doc) {
    if (!doc) return null;
    const scope = doc.getElementById?.('ppm-content') || doc.querySelector?.('#ctl00_cphLeftColumn') || doc.body || doc;
    if (!scope) return null;

    const candidatos = Array.from(scope.querySelectorAll?.('p, tr, li, .pm-hd-fact-card, div') || []);
    for (const el of candidatos) {
        if (el.closest?.('#ppm-sidemenu, #ctl00_cphRightColumn')) continue;
        // Evita capturar um container pai grande que englobe vários parágrafos
        if (el.tagName === 'DIV' && !el.className?.includes('pm-hd-fact-card') && el.querySelector?.('p, table, .pm-hd-fact-card')) {
            continue;
        }
        const txt = limparTexto(el.textContent);
        if (!txt) continue;
        const m = /(?:pr[óo]ximo\s+anivers[áa]rio|next\s+birthday)\s*:?\s*(.+)$/i.exec(txt);
        if (!m || !m[1]) continue;
        const parsed = parseDateToIsoMonitor(m[1]);
        if (parsed) {
            return {
                nextBirthdayIso: parsed.dateIso,
                nextBirthdayStr: parsed.dateStr
            };
        }
    }
    return null;
}

/**
 * Calcula o Dia (1..56) e Ano no Popmundo correspondentes a uma data real (YYYY-MM-DD),
 * usando os 56 dias do ano no calendário carregado.
 */
export function calcularDiaNoJogoParaDataIso(dateIso, calendarData) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateIso || '').trim());
    if (!m || !calendarData || !Array.isArray(calendarData.days) || !calendarData.days.length) {
        return null;
    }

    const exato = calendarData.days.find(d => d.dateIso === dateIso);
    if (exato) {
        return {
            day: exato.day,
            gameYear: calendarData.gameYear || 0,
            inCurrentYear: true,
            weekday: exato.weekday || ''
        };
    }

    const base = calendarData.days[0];
    const mb = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(base?.dateIso || '').trim());
    if (!mb) return null;

    const targetUtc = Date.UTC(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10));
    const baseUtc = Date.UTC(parseInt(mb[1], 10), parseInt(mb[2], 10) - 1, parseInt(mb[3], 10));
    const diffFromDay1 = Math.round((targetUtc - baseUtc) / 86400000) + ((base.day || 1) - 1);
    const yearOffset = Math.floor(diffFromDay1 / 56);
    const day = ((diffFromDay1 % 56) + 56) % 56 + 1;

    return {
        day,
        gameYear: calendarData.gameYear ? calendarData.gameYear + yearOffset : 0,
        inCurrentYear: yearOffset === 0 && day >= (calendarData.days[0]?.day || 1) && day <= (calendarData.days[calendarData.days.length - 1]?.day || 56),
        weekday: ''
    };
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

export function obterCalendarioComConjugeParaChar(calendarData, spouseInfo = null) {
    if (!calendarData || !Array.isArray(calendarData.days)) {
        return { days: [], importantDays: [], gameYear: 0, gameDay: 0, spouseNextYear: null, spouseNextYearList: [] };
    }

    const baseImportant = Array.isArray(calendarData.importantDays)
        ? calendarData.importantDays.map(d => ({ ...d, items: Array.isArray(d.items) ? [...d.items] : [] }))
        : calendarData.days
            .filter(d => Array.isArray(d.items) && d.items.length > 0)
            .map(d => ({ ...d, items: [...d.items] }));

    const spouseNextYearList = [];
    const listaConjuges = normalizarListaConjuges(spouseInfo);

    listaConjuges.forEach(sp => {
        if (!sp.spouseId || !sp.nextBirthdayIso) return;
        const calc = calcularDiaNoJogoParaDataIso(sp.nextBirthdayIso, calendarData);
        const labelNome = sp.isEngaged
            ? (sp.charName
                ? fmtUtils('Aniversário de {nome} (noivo(a) de {char})', "{nome}'s Birthday ({char}'s fiancé(e))", { nome: sp.spouseName, char: sp.charName })
                : fmtUtils('Aniversário de {nome} (noivo(a))', "{nome}'s Birthday (fiancé(e))", { nome: sp.spouseName }))
            : (sp.charName
                ? fmtUtils('Aniversário de {nome} (cônjuge de {char})', "{nome}'s Birthday ({char}'s spouse)", { nome: sp.spouseName, char: sp.charName })
                : fmtUtils('Aniversário de {nome} (cônjuge)', "{nome}'s Birthday (spouse)", { nome: sp.spouseName }));
        const spouseItem = {
            name: labelNome,
            isFrankDay: false,
            isSpouseBirthday: true,
            isEngaged: Boolean(sp.isEngaged),
            spouseId: sp.spouseId,
            spouseName: sp.spouseName,
            ownerCharName: sp.charName || '',
            dateIso: sp.nextBirthdayIso,
            dateStr: sp.nextBirthdayStr || `${sp.nextBirthdayIso.slice(8, 10)}/${sp.nextBirthdayIso.slice(5, 7)}/${sp.nextBirthdayIso.slice(0, 4)}`,
            calcDay: calc?.day || 0,
            calcYear: calc?.gameYear || 0
        };

        const diaNoCache = calendarData.days.find(d => d.dateIso === sp.nextBirthdayIso) || null;
        if (diaNoCache) {
            const existingImp = baseImportant.find(d => d.dateIso === sp.nextBirthdayIso);
            if (existingImp) {
                if (!existingImp.items.some(it => it.isSpouseBirthday && String(it.spouseId) === String(sp.spouseId) && String(it.ownerCharName || '') === String(sp.charName || ''))) {
                    existingImp.items.push(spouseItem);
                }
            } else {
                baseImportant.push({
                    day: diaNoCache.day,
                    dateIso: diaNoCache.dateIso,
                    dateStr: diaNoCache.dateStr,
                    weekday: diaNoCache.weekday || '',
                    items: [spouseItem]
                });
                baseImportant.sort((a, b) => a.day - b.day);
            }
        } else if (calc) {
            spouseNextYearList.push({
                ...spouseItem,
                day: calc.day,
                gameYear: calc.gameYear
            });
        }
    });

    spouseNextYearList.sort((a, b) => (a.day || 999) - (b.day || 999) || (a.gameYear || 0) - (b.gameYear || 0));

    return {
        ...calendarData,
        importantDays: baseImportant,
        spouseNextYear: spouseNextYearList[0] || null,
        spouseNextYearList
    };
}

export function shiftIsoDateUtcDays(dateIso, deltaDays) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateIso || '').trim());
    if (!m) return null;
    const utcMs = Date.UTC(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10)) + (Number(deltaDays || 0) * 86400000);
    const d = new Date(utcMs);
    const y = d.getUTCFullYear();
    const mo = String(d.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(d.getUTCDate()).padStart(2, '0');
    const wdNames = getLangSafeWeekdayNames();
    return {
        dateIso: `${y}-${mo}-${dd}`,
        dateStr: `${dd}/${mo}/${y}`,
        weekday: wdNames[d.getUTCDay()] || ''
    };
}

function getLangSafeWeekdayNames() {
    return tUtils(
        ['Domingo', 'Segunda-Feira', 'Terça-Feira', 'Quarta-Feira', 'Quinta-Feira', 'Sexta-Feira', 'Sábado'],
        ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
    );
}

/**
 * Projeta feriados do jogo + aniversários individuais de cônjuges de todos os personagens
 * para um Ano Popmundo específico, ordenados por Dia do jogo (1..56).
 */
export function projetarCalendarioParaAno(calendarData, allSpousesList = [], targetYear = null) {
    if (!calendarData || !Array.isArray(calendarData.days)) {
        return { viewYear: targetYear || 0, baseYear: 0, cards: [], futureSpousesCount: 0 };
    }
    const baseYear = Number(calendarData.gameYear || 0);
    const viewYear = Number(targetYear || baseYear || 0);
    const yearDelta = (baseYear && viewYear) ? (viewYear - baseYear) : 0;
    const cards = [];

    const baseImp = Array.isArray(calendarData.importantDays)
        ? calendarData.importantDays
        : calendarData.days.filter(d => Array.isArray(d.items) && d.items.length > 0);

    baseImp.forEach(ev => {
        const holidayItems = (ev.items || []).filter(it => !it.isSpouseBirthday);
        if (!holidayItems.length) return;
        const shifted = shiftIsoDateUtcDays(ev.dateIso, yearDelta * 56);
        if (!shifted) return;
        cards.push({
            kind: 'holiday',
            day: ev.day,
            gameYear: viewYear,
            dateIso: shifted.dateIso,
            dateStr: yearDelta === 0 && ev.dateStr ? ev.dateStr : shifted.dateStr,
            weekday: yearDelta === 0 && ev.weekday ? String(ev.weekday).replace(/^\d+\s*/, '') : shifted.weekday,
            items: holidayItems
        });
    });

    let futureSpousesCount = 0;
    (Array.isArray(allSpousesList) ? allSpousesList : []).forEach(sp => {
        if (!sp || !sp.spouseId || !sp.nextBirthdayIso) return;
        const calc = calcularDiaNoJogoParaDataIso(sp.nextBirthdayIso, calendarData);
        if (!calc) return;
        const spBaseYear = Number(calc.gameYear || viewYear);
        if (viewYear && spBaseYear > viewYear) {
            futureSpousesCount++;
            return;
        }
        const spDelta = viewYear ? (viewYear - spBaseYear) : 0;
        const shifted = shiftIsoDateUtcDays(sp.nextBirthdayIso, spDelta * 56);
        if (!shifted) return;

        const labelNome = sp.isEngaged
            ? (sp.charName
                ? fmtUtils('Noivo(a) de {char}: {nome}', 'Fiancé(e) of {char}: {nome}', { char: sp.charName, nome: sp.spouseName })
                : fmtUtils('Aniversário de {nome} (noivo(a))', "{nome}'s Birthday (fiancé(e))", { nome: sp.spouseName }))
            : (sp.charName
                ? fmtUtils('Cônjuge de {char}: {nome}', 'Spouse of {char}: {nome}', { char: sp.charName, nome: sp.spouseName })
                : fmtUtils('Aniversário de {nome} (cônjuge)', "{nome}'s Birthday (spouse)", { nome: sp.spouseName }));

        cards.push({
            kind: 'spouse',
            day: calc.day,
            gameYear: viewYear,
            dateIso: shifted.dateIso,
            dateStr: spDelta === 0 && sp.nextBirthdayStr ? sp.nextBirthdayStr : shifted.dateStr,
            weekday: shifted.weekday,
            charName: sp.charName || '',
            spouseName: sp.spouseName || '',
            items: [{
                name: labelNome,
                isFrankDay: false,
                isSpouseBirthday: true,
                isEngaged: Boolean(sp.isEngaged),
                spouseId: sp.spouseId,
                spouseName: sp.spouseName,
                ownerCharName: sp.charName || ''
            }]
        });
    });

    cards.sort((a, b) => {
        if (a.day !== b.day) return a.day - b.day;
        if (a.kind !== b.kind) return a.kind === 'holiday' ? -1 : 1;
        return String(a.spouseName || '').localeCompare(String(b.spouseName || ''));
    });

    return { viewYear, baseYear, cards, futureSpousesCount };
}

export function obterEventoHojeCalendario(calendarData, domDoc = null, nowMs = Date.now(), spouseInfo = null) {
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

    const calMerged = obterCalendarioComConjugeParaChar(calendarData, spouseInfo);
    const importantDays = calMerged.importantDays;

    const cacheCobreCidade = calendarData.days.some(d => d.dateIso === cityTodayIso);
    let currentDayEntry = calendarData.days.find(d => d.dateIso === cityTodayIso) || null;
    if (!currentDayEntry && !cacheCobreCidade && domGameDay > 0 && (!calendarData.gameYear || !domGameYear || calendarData.gameYear === domGameYear)) {
        currentDayEntry = calendarData.days.find(d => d.day === domGameDay) || null;
    }

    // Dia de Frank segue estritamente o fuso horário de Estocolmo (00:00–23:59 CET/CEST)
    const frankEntry = importantDays.find(d => d.dateIso === stockholmIso && Array.isArray(d.items) && d.items.some(it => it.isFrankDay)) || null;
    const frankItems = frankEntry ? frankEntry.items.filter(it => it.isFrankDay) : [];

    // Demais datas (incluindo aniversário do cônjuge do char ativo) seguem o dia atual da cidade do personagem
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

function diferencaDiasIsoUtc(isoAlvo, isoRef) {
    const mA = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(isoAlvo || '').trim());
    const mR = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(isoRef || '').trim());
    if (!mA || !mR) return null;
    const tA = Date.UTC(parseInt(mA[1], 10), parseInt(mA[2], 10) - 1, parseInt(mA[3], 10));
    const tR = Date.UTC(parseInt(mR[1], 10), parseInt(mR[2], 10) - 1, parseInt(mR[3], 10));
    return Math.round((tA - tR) / 86400000);
}

/**
 * Retorna eventos importantes próximos (Dia de Frank, aniversário do cônjuge e feriados)
 * dentro da janela de antecedência configurada (1 .. diasAntecedencia).
 */
export function obterAlertasAntecipadosCalendario(calendarData, domDoc = null, nowMs = Date.now(), spouseInfo = null, diasAntecedencia = 2) {
    const earlyDays = Math.min(15, Math.max(0, parseInt(diasAntecedencia, 10) || 0));
    const info = obterInfoRelogioPopmundoAtual(domDoc, nowMs);
    const { cityTodayIso, stockholmIso } = info;
    if (!earlyDays || !calendarData || !Array.isArray(calendarData.days)) {
        return { earlyDays, cityTodayIso, stockholmIso, alerts: [] };
    }

    const calMerged = obterCalendarioComConjugeParaChar(calendarData, spouseInfo);
    const resultados = [];
    const chavesVistas = new Set();

    const processarEntrada = (ev, extraYear = 0) => {
        if (!ev || !ev.dateIso || !Array.isArray(ev.items) || !ev.items.length) return;
        const frankItems = ev.items.filter(it => it.isFrankDay);
        const regularItems = ev.items.filter(it => !it.isFrankDay);

        const registrarGrupo = (itemsGrupo, refIsoGrupo) => {
            if (!itemsGrupo.length) return;
            const daysUntil = diferencaDiasIsoUtc(ev.dateIso, refIsoGrupo);
            if (daysUntil === null || daysUntil < 1 || daysUntil > earlyDays) return;
            const chave = `${ev.dateIso}:${itemsGrupo.some(it => it.isFrankDay) ? 'frank' : 'reg'}`;
            if (chavesVistas.has(chave)) return;
            chavesVistas.add(chave);
            resultados.push({
                day: ev.day,
                gameYear: extraYear || calendarData.gameYear || 0,
                dateIso: ev.dateIso,
                dateStr: ev.dateStr,
                weekday: ev.weekday || '',
                daysUntil,
                items: itemsGrupo,
                isFrankDay: itemsGrupo.some(it => it.isFrankDay),
                isSpouseBirthday: itemsGrupo.some(it => it.isSpouseBirthday)
            });
        };

        registrarGrupo(frankItems, stockholmIso);
        registrarGrupo(regularItems, cityTodayIso);
    };

    (calMerged.importantDays || []).forEach(ev => processarEntrada(ev, calendarData.gameYear || 0));
    const nextYearList = Array.isArray(calMerged.spouseNextYearList)
        ? calMerged.spouseNextYearList
        : (calMerged.spouseNextYear ? [calMerged.spouseNextYear] : []);
    nextYearList.forEach(ny => {
        processarEntrada({
            day: ny.day,
            dateIso: ny.dateIso,
            dateStr: ny.dateStr,
            weekday: '',
            items: [ny]
        }, ny.gameYear || 0);
    });

    resultados.sort((a, b) => a.daysUntil - b.daysUntil || a.day - b.day);
    return {
        earlyDays,
        cityTodayIso,
        stockholmIso,
        alerts: resultados
    };
}

/**
 * Formata a mensagem amigável de um evento antecipado do calendário (feriado, Dia de Frank ou aniversário de cônjuge/noivo(a)).
 */
function formatarTextoAntecipadoCalendario(ev, compactDays = false, incluirDono = false) {
    const faltaTxt = ev.daysUntil === 1
        ? tUtils('Amanhã', 'Tomorrow')
        : (compactDays
            ? fmtUtils('Em {n}d', 'In {n}d', { n: ev.daysUntil })
            : fmtUtils('Em {n} dias', 'In {n} days', { n: ev.daysUntil }));
    const dataParte = ev.dateStr
        ? `${fmtUtils('Dia {d}', 'Day {d}', { d: ev.day })}, ${ev.dateStr}`
        : fmtUtils('Dia {d}', 'Day {d}', { d: ev.day });

    const spouseItems = (ev.items || []).filter(it => it.isSpouseBirthday);
    const outrosItems = (ev.items || []).filter(it => !it.isSpouseBirthday);

    if (spouseItems.length > 0) {
        const spFrases = spouseItems.map(sp => {
            const rel = sp.isEngaged
                ? tUtils('seu(sua) noivo(a)', 'your fiancé(e)')
                : tUtils('seu cônjuge', 'your spouse');
            const nomeBase = sp.spouseName || obterNomeItemCalendario(sp);
            const nomeSp = (incluirDono && sp.ownerCharName)
                ? fmtUtils('{nome} (de {char})', "{nome} ({char}'s)", { nome: nomeBase, char: sp.ownerCharName })
                : nomeBase;
            return fmtUtils(
                'é aniversário do(a) {rel} {nome}! Prepare um bolo de aniversário para a pessoa amada e um cartão de aniversário.',
                "it's {rel} {nome}'s birthday! Prepare a birthday cake and a birthday card for your loved one.",
                { rel, nome: nomeSp }
            );
        });
        const outrosNomes = outrosItems.length ? outrosItems.map(obterNomeItemCalendario).join(', ') : '';
        const extrasTxt = outrosNomes ? ` (+ ${outrosNomes})` : '';
        return {
            faltaTxt,
            dataParte,
            corpo: `${spFrases.join('\n')}${extrasTxt}`,
            spFrases,
            outrosNomes,
            temSpouseCompleto: true
        };
    }

    const nomes = (ev.items || []).map(obterNomeItemCalendario).join(', ');
    const dicaFrank = ev.isFrankDay
        ? ` · ${tUtils('programe a viagem para Estocolmo se quiser ir à Câmara Municipal!', 'plan travel to Stockholm if going to City Hall!')}`
        : '';
    return {
        faltaTxt,
        dataParte,
        corpo: `${nomes}${dicaFrank}`,
        spFrases: [],
        outrosNomes: '',
        temSpouseCompleto: false
    };
}

function filtrarEventoCalendarioPorAniversario(ev, incluirAniversarios) {
    if (incluirAniversarios || !ev || !Array.isArray(ev.items)) return ev || null;
    const itemsFiltrados = ev.items.filter(it => !it?.isSpouseBirthday);
    if (!itemsFiltrados.length) return null;
    return { ...ev, items: itemsFiltrados };
}

function filtrarAlertasAntecipadosPorAniversario(alerts, incluirAniversarios) {
    if (!Array.isArray(alerts)) return [];
    if (incluirAniversarios) return alerts;
    return alerts.reduce((acc, ev) => {
        const itemsFiltrados = (ev?.items || []).filter(it => !it?.isSpouseBirthday);
        if (!itemsFiltrados.length) return acc;
        acc.push({ ...ev, items: itemsFiltrados, isSpouseBirthday: false });
        return acc;
    }, []);
}

/**
 * Formata texto e ícone amigáveis para um alerta de personagem do Monitor.
 */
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
        case 'spouse_birthday':
            return {
                icon: '🎂',
                severity: 'info',
                text: alerta.isEngaged
                    ? fmtUtils(
                        'Hoje é aniversário do(a) seu(sua) noivo(a) {alvo}! Dê um bolo de aniversário para a pessoa amada e um cartão de aniversário.',
                        "Today is your fiancé(e) {alvo}'s birthday! Give a birthday cake and a birthday card to your loved one.",
                        { alvo: alerta.target || '' }
                    )
                    : fmtUtils(
                        'Hoje é aniversário do(a) seu cônjuge {alvo}! Dê um bolo de aniversário para a pessoa amada e um cartão de aniversário.',
                        "Today is your spouse {alvo}'s birthday! Give a birthday cake and a birthday card to your loved one.",
                        { alvo: alerta.target || '' }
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

/**
 * Monta os alertas de personagens para envio no Telegram no máximo 1 vez por dia por alerta.
 */
export function montarAlertasPersonagemTelegram(snap, sentCache = {}, domDoc = null, agoraMs = Date.now()) {
    const linhas = [];
    const chaves = [];
    const coveredTodaySpouses = new Set();
    let jaEnviadosHoje = 0;
    let ultimoEnvioMs = 0;

    if (!Array.isArray(snap?.chars)) {
        return { linhas, chaves, coveredTodaySpouses, jaEnviadosHoje, ultimoEnvioMs };
    }

    const dLoc = new Date(agoraMs);
    const diaLocalIso = `${dLoc.getFullYear()}-${String(dLoc.getMonth() + 1).padStart(2, '0')}-${String(dLoc.getDate()).padStart(2, '0')}`;
    const infoDia = obterInfoRelogioPopmundoAtual(domDoc, agoraMs);
    const diaJogoIso = infoDia?.cityTodayIso || diaLocalIso;

    snap.chars.forEach(c => {
        const alertas = Array.isArray(c.alerts) ? c.alerts : [];
        const novosChar = [];
        alertas.forEach(al => {
            if (al.type === 'spouse_birthday') {
                const ownerNorm = normalizarComparacao(c.name || '');
                const targetNorm = normalizarComparacao(al.target || '');
                if (targetNorm) {
                    coveredTodaySpouses.add(`${ownerNorm}::${targetNorm}`);
                    coveredTodaySpouses.add(`::${targetNorm}`);
                }
                if (al.spouseId) {
                    coveredTodaySpouses.add(`${ownerNorm}::id:${al.spouseId}`);
                }
            }

            const diaChave = al.type === 'spouse_birthday' ? diaJogoIso : diaLocalIso;
            const bucket = (al.type === 'health_low' || al.type === 'mood_low')
                ? ''
                : String(al.target || al.date || '');
            const chave = `char:${diaChave}:${c.id || normalizarComparacao(c.name)}:${al.type}:${bucket}`;
            const ultimo = Number(sentCache?.[chave] || 0);
            if (!ultimo) {
                chaves.push(chave);
                const d = descreverAlerta(al);
                novosChar.push(`• ${d.icon} ${escaparHtml(d.text)}`);
            } else {
                jaEnviadosHoje++;
                ultimoEnvioMs = Math.max(ultimoEnvioMs, ultimo);
            }
        });
        if (novosChar.length) {
            linhas.push(`<b>👤 ${escaparHtml(c.name)}</b>\n${novosChar.join('\n')}`);
        }
    });

    return { linhas, chaves, coveredTodaySpouses, jaEnviadosHoje, ultimoEnvioMs };
}

/**
 * Monta os blocos de Calendário (hoje + aviso prévio) para envio no Telegram no máximo 1 vez por dia/etapa.
 */
export function montarNotificacoesCalendarioTelegram(cal, sentCache = {}, earlyAlertDays = 2, domDoc = null, agoraMs = Date.now(), spouseInfo = null, scopeId = 'all', opcoes = {}) {
    if (!cal) return { linhas: [], chaves: [], jaEnviadosHoje: 0, ultimoEnvioMs: 0 };
    const linhas = [];
    const chaves = [];
    let jaEnviadosHoje = 0;
    let ultimoEnvioMs = 0;
    const infoDia = obterInfoRelogioPopmundoAtual(domDoc, agoraMs);
    const diaEnvioIso = infoDia.cityTodayIso || new Date(agoraMs).toISOString().slice(0, 10);
    const naoEnviadoAinda = (chave) => !Number(sentCache?.[chave] || 0);
    const spTag = (items = []) => {
        const ids = items
            .filter(it => it.isSpouseBirthday)
            .map(it => `${it.ownerCharName || ''}:${it.spouseId || it.spouseName || ''}`)
            .sort();
        return ids.length ? `:sp=${ids.join('|')}` : '';
    };
    const coveredSet = opcoes?.coveredTodaySpouses instanceof Set
        ? opcoes.coveredTodaySpouses
        : (Array.isArray(opcoes?.coveredTodaySpouses) ? new Set(opcoes.coveredTodaySpouses) : null);

    const { todayEvent } = obterEventoHojeCalendario(cal, domDoc, agoraMs, spouseInfo);
    if (todayEvent?.items?.length) {
        const itemsHojeFiltrados = coveredSet && coveredSet.size > 0
            ? todayEvent.items.filter(it => {
                if (!it.isSpouseBirthday) return true;
                const ownerNorm = normalizarComparacao(it.ownerCharName || '');
                const spNorm = normalizarComparacao(it.spouseName || '');
                const kName = `${ownerNorm}::${spNorm}`;
                const kId = it.spouseId ? `${ownerNorm}::id:${it.spouseId}` : '';
                if (coveredSet.has(kName) || (kId && coveredSet.has(kId))) return false;
                if (!ownerNorm && spNorm && coveredSet.has(`::${spNorm}`)) return false;
                return true;
            })
            : todayEvent.items;

        if (itemsHojeFiltrados.length > 0) {
            const todayEvEfetivo = {
                ...todayEvent,
                items: itemsHojeFiltrados,
                isSpouseBirthday: itemsHojeFiltrados.some(it => it.isSpouseBirthday),
                isFrankDay: itemsHojeFiltrados.some(it => it.isFrankDay)
            };
            const calScope = todayEvEfetivo.items.some(it => it.isSpouseBirthday) ? (scopeId || 'all') : 'acc';
            const chaveHoje = `cal-today:${diaEnvioIso}:${calScope}:${todayEvEfetivo.dateIso}${spTag(todayEvEfetivo.items)}`;
            if (naoEnviadoAinda(chaveHoje)) {
                chaves.push(chaveHoje);
                const nomes = todayEvEfetivo.items.map(obterNomeItemCalendario).join(', ');
                const dicas = obterDicasEventosDiaCalendario(todayEvEfetivo).map(d => `${d.icon} ${d.text}`).join(' ');
                linhas.push(`<b>📅 ${escaparHtml(fmtUtils('Hoje (Dia {d} · {data})', 'Today (Day {d} · {data})', { d: todayEvEfetivo.day, data: todayEvEfetivo.dateStr }))}</b>\n• ${escaparHtml(nomes)}${dicas ? `\n${escaparHtml(dicas)}` : ''}`);
            } else {
                jaEnviadosHoje++;
                ultimoEnvioMs = Math.max(ultimoEnvioMs, Number(sentCache[chaveHoje] || 0));
            }
        }
    }

    const early = obterAlertasAntecipadosCalendario(cal, domDoc, agoraMs, spouseInfo, earlyAlertDays);
    if (early.alerts.length) {
        const earlyLines = [];
        early.alerts.forEach(ev => {
            const calScope = ev.items.some(it => it.isSpouseBirthday) ? (scopeId || 'all') : 'acc';
            const chaveEarly = `cal-early:${diaEnvioIso}:${calScope}:${ev.dateIso}:${ev.daysUntil}${spTag(ev.items)}`;
            if (naoEnviadoAinda(chaveEarly)) {
                chaves.push(chaveEarly);
                const infoEv = formatarTextoAntecipadoCalendario(ev, false, true);
                if (infoEv.spFrases && infoEv.spFrases.length > 0) {
                    infoEv.spFrases.forEach(fr => {
                        earlyLines.push(`• 🎂 ${escaparHtml(infoEv.faltaTxt)} (${escaparHtml(infoEv.dataParte)}) ${escaparHtml(fr)}`);
                    });
                    if (infoEv.outrosNomes) {
                        earlyLines.push(`• ⏳ ${escaparHtml(infoEv.faltaTxt)} (${escaparHtml(infoEv.dataParte)}): ${escaparHtml(infoEv.outrosNomes)}`);
                    }
                } else {
                    const ic = ev.isFrankDay ? '🏛️' : (ev.isSpouseBirthday ? '🎂' : '⏳');
                    const sep = infoEv.temSpouseCompleto ? ' ' : ': ';
                    earlyLines.push(`• ${ic} ${escaparHtml(infoEv.faltaTxt)} (${escaparHtml(infoEv.dataParte)})${sep}${escaparHtml(infoEv.corpo)}`);
                }
            } else {
                jaEnviadosHoje++;
                ultimoEnvioMs = Math.max(ultimoEnvioMs, Number(sentCache[chaveEarly] || 0));
            }
        });
        if (earlyLines.length) {
            linhas.push(`<b>🗓️ ${escaparHtml(tUtils('Em breve no Calendário', 'Upcoming on Calendar'))}</b>\n${earlyLines.join('\n')}`);
        }
    }

    return { linhas, chaves, jaEnviadosHoje, ultimoEnvioMs };
}

export const ModuloMonitor = (() => {
    let temaAtual = null;
    let emVarredura = false;
    let varreduraEhAuto = false;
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
    let calSelectedYear = null;
    let spouseCache = null;
    let spouseFetchPromise = null;
    let spouseLastAttemptByChar = Object.create(null);
    let dragPos = null; // { top, left } quando arrastado pelo usuário
    let estaMinimizado = false;
    let mostrarConfig = false;
    let tgTesteFeedback = { texto: '', ok: true };
    let tgAutoFeedback = null;
    let ultimaRequisicaoMs = 0;
    let songsCache = null;
    const tabLockId = `tab_${Math.random().toString(36).slice(2, 10)}`;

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

    function carregarSpouseCache() {
        if (spouseCache && spouseCache.byCharId && spouseCache.byCharName) return spouseCache;
        const salvo = lerStorage(STORAGE_KEY_MONITOR_SPOUSE_CACHE, null);
        if (salvo && typeof salvo === 'object' && salvo.byCharId && typeof salvo.byCharId === 'object') {
            spouseCache = {
                byCharId: salvo.byCharId,
                byCharName: salvo.byCharName && typeof salvo.byCharName === 'object' ? salvo.byCharName : {}
            };
        } else {
            spouseCache = { byCharId: {}, byCharName: {} };
        }
        return spouseCache;
    }

    function salvarSpouseCache(cacheObj) {
        spouseCache = cacheObj;
        salvarStorage(STORAGE_KEY_MONITOR_SPOUSE_CACHE, cacheObj);
    }

    function registrarSpouseNoCache(entry) {
        if (!entry) return;
        const cache = carregarSpouseCache();
        const cid = String(entry.charId || '').trim();
        const normName = normalizarComparacao(entry.charName || '');
        if (cid) {
            cache.byCharId[cid] = entry;
            if (normName) cache.byCharName[normName] = cid;
        }
        salvarSpouseCache(cache);
    }

    function obterCharAtivoEmJogoMonitor(doc = document) {
        const snap = carregarSnapshot();
        const cache = carregarSpouseCache();
        const ctx = lerContextoDropdown(doc);
        const nomeBarra = ctx?.nomeAtivoBarra || '';
        const normBarra = normalizarComparacao(nomeBarra);

        let id = '';
        let nome = nomeBarra;

        if (normBarra) {
            if (cache.byCharName[normBarra]) {
                id = String(cache.byCharName[normBarra]);
            }
            if (!id && Array.isArray(snap?.chars)) {
                const matchSnap = snap.chars.find(c => normalizarComparacao(c.name) === normBarra);
                if (matchSnap?.id) {
                    id = String(matchSnap.id);
                    if (!nome) nome = matchSnap.name;
                }
            }
        }

        if (!id && doc) {
            const pathCur = String(doc.location?.pathname || location.pathname || '');
            if (/\/World\/Popmundo\.aspx\/Character(?:\/(?:Family|History|Diary|Items|Songs|Relations))?\/?$/i.test(pathCur)) {
                const ov = extrairDadosOverviewMonitor(doc);
                if (ov.id) id = String(ov.id);
                if (!nome && ov.name) nome = ov.name;
            }
        }

        if (!id && Array.isArray(snap?.chars)) {
            const cur = snap.chars.find(c => c.isCurrent);
            if (cur?.id) {
                id = String(cur.id);
                if (!nome) nome = cur.name;
            }
        }

        return { charId: id, charName: nome, normName: normBarra || normalizarComparacao(nome) };
    }

    function obterSpouseParaChar(charId, charName = '') {
        const cid = String(charId || '').trim();
        const norm = normalizarComparacao(charName);
        const cache = carregarSpouseCache();
        if (cid && cache.byCharId[cid]) return cache.byCharId[cid];
        if (norm && cache.byCharName[norm] && cache.byCharId[cache.byCharName[norm]]) {
            return cache.byCharId[cache.byCharName[norm]];
        }
        const snap = carregarSnapshot();
        const fromSnap = Array.isArray(snap?.chars)
            ? snap.chars.find(c => (cid && String(c.id) === cid) || (norm && normalizarComparacao(c.name) === norm))
            : null;
        return fromSnap?.spouse || null;
    }

    function extrairLinkFamiliaDoMenuDoc(docOverview, charId = '') {
        if (!docOverview) return '';
        const cid = String(charId || '').trim();
        const links = Array.from(docOverview.querySelectorAll?.('#ppm-sidemenu a[href], #ctl00_cphRightColumn a[href]') || []);
        if (!links.length) return '';

        const linkFamiliaPorId = cid
            ? links.find(a => new RegExp(`/Character/Family/${cid}(?:[/?#]|$)`, 'i').test(a.getAttribute('href') || ''))
            : null;
        if (linkFamiliaPorId) {
            try {
                return new URL(linkFamiliaPorId.getAttribute('href'), location.origin).href;
            } catch (_) { /* ignore */ }
        }

        const linkFamiliaProprio = links.find(a => /\/Character\/Family\/?$/i.test((a.getAttribute('href') || '').split(/[?#]/)[0])) ||
            links.find(a => /^(?:fam[íi]lia|family)$/i.test(limparTexto(a.textContent)));
        if (linkFamiliaProprio) {
            const ovId = extrairDadosOverviewMonitor(docOverview)?.id || '';
            if (!cid || !ovId || String(ovId) === cid) {
                try {
                    return new URL(linkFamiliaProprio.getAttribute('href'), location.origin).href;
                } catch (_) { /* ignore */ }
            }
        }
        return '';
    }

    function buscarAniversarioEmCachePorSpouseId(spouseId, refTodayIso) {
        const sid = String(spouseId || '').trim();
        if (!sid) return null;
        const cache = carregarSpouseCache();
        const allEntries = Object.values(cache.byCharId || {});
        for (const item of allEntries) {
            if (!item) continue;
            if (item.checkedAtMs && Date.now() - item.checkedAtMs > SPOUSE_CACHE_TTL_MS * 7) continue;
            const lista = normalizarListaConjuges(item);
            const hit = lista.find(sp => String(sp.spouseId) === sid && sp.nextBirthdayIso && (!refTodayIso || sp.nextBirthdayIso >= refTodayIso));
            if (hit) {
                return {
                    nextBirthdayIso: hit.nextBirthdayIso,
                    nextBirthdayStr: hit.nextBirthdayStr
                };
            }
        }
        return null;
    }

    async function buscarAniversarioConjugePorId(spouseId, refTodayIso = '', forcar = false) {
        if (!forcar) {
            const cached = buscarAniversarioEmCachePorSpouseId(spouseId, refTodayIso);
            if (cached) return cached;
        }

        // Passo: acessar a página do cônjuge -> menu direito "Histórico & Diversos" -> "Próximo aniversário"
        const urlPerfil = new URL(`/World/Popmundo.aspx/Character/${spouseId}`, location.origin).href;
        let urlHist = new URL(`/World/Popmundo.aspx/Character/History/${spouseId}`, location.origin).href;
        try {
            const pagPerfil = await buscarDocFetch(urlPerfil);
            const links = Array.from(pagPerfil.doc.querySelectorAll?.('#ppm-sidemenu a[href], #ctl00_cphRightColumn a[href]') || []);
            const linkHist = links.find(a => /\/Character\/History/i.test(a.getAttribute('href') || '')) ||
                links.find(a => /hist[óo]rico\s*&\s*diversos|history\s*&\s*misc/i.test(limparTexto(a.textContent)));
            if (linkHist) {
                urlHist = new URL(linkHist.getAttribute('href'), pagPerfil.url).href;
            }
        } catch (_) { /* fallback direto para /Character/History/{id} */ }

        const pagHist = await buscarDocFetch(urlHist);
        return extrairProximoAniversarioDeHistoricoDoc(pagHist.doc);
    }

    function entradaConjugeEstaAtualizada(existente, cityTodayIso) {
        if (!existente || !existente.checkedAtMs) return false;
        if (Number(existente.schemaV || 0) < SPOUSE_CACHE_SCHEMA_VERSION) return false;
        if (Date.now() - existente.checkedAtMs > SPOUSE_CACHE_TTL_MS) return false;
        const lista = normalizarListaConjuges(existente);
        if (cityTodayIso && lista.some(sp => sp.nextBirthdayIso && sp.nextBirthdayIso < cityTodayIso)) return false;
        return true;
    }

    async function coletarConjugePersonagem(docOverview, charId, charName, forcar = false) {
        const cid = String(charId || '').trim();
        const { cityTodayIso } = obterInfoRelogioPopmundoAtual(docOverview || document);

        if (!forcar && cid) {
            const existente = obterSpouseParaChar(cid, charName);
            if (entradaConjugeEstaAtualizada(existente, cityTodayIso)) {
                return normalizarListaConjuges(existente).length > 0 ? existente : null;
            }
        }

        let resolvedCharId = cid;
        let resolvedCharName = String(charName || '').trim();
        let familyUrl = extrairLinkFamiliaDoMenuDoc(docOverview, resolvedCharId);

        // Passo 1: se a página atual não é a do personagem ativo (menu Personagem), acessa /Character para obter o link real de Família
        if (!familyUrl) {
            const urlMenuPersonagem = new URL('/World/Popmundo.aspx/Character', location.origin).href;
            const pagPersonagem = await buscarDocFetch(urlMenuPersonagem);
            const ovPers = extrairDadosOverviewMonitor(pagPersonagem.doc);
            if (!resolvedCharId && ovPers?.id) resolvedCharId = String(ovPers.id);
            if (!resolvedCharName && ovPers?.name) resolvedCharName = ovPers.name;
            familyUrl = extrairLinkFamiliaDoMenuDoc(pagPersonagem.doc, resolvedCharId) ||
                new URL(resolvedCharId ? `/World/Popmundo.aspx/Character/Family/${resolvedCharId}` : '/World/Popmundo.aspx/Character/Family', location.origin).href;
        }

        // Passo 2: acessar "Família" -> "Familiares próximos" -> "Cônjuges" ativos (ignora Encerrado/Divorciados)
        const pagFam = await buscarDocFetch(familyUrl);
        if (!resolvedCharId) {
            const ovFam = extrairDadosOverviewMonitor(pagFam.doc);
            if (ovFam?.id) resolvedCharId = String(ovFam.id);
            if (!resolvedCharName && ovFam?.name) resolvedCharName = ovFam.name;
        }

        let ativos = extrairConjugesAtivosDeFamiliaDoc(pagFam.doc, resolvedCharId);
        if (!ativos.length && resolvedCharId) {
            const urlFamId = new URL(`/World/Popmundo.aspx/Character/Family/${resolvedCharId}`, location.origin).href;
            if (urlFamId !== familyUrl) {
                try {
                    const pagFamId = await buscarDocFetch(urlFamId);
                    ativos = extrairConjugesAtivosDeFamiliaDoc(pagFamId.doc, resolvedCharId);
                } catch (_) { /* ignore */ }
            }
        }
        if (!ativos.length && resolvedCharId) {
            try {
                const urlRel = new URL(`/World/Popmundo.aspx/Character/Relations/${resolvedCharId}`, location.origin).href;
                const pagRel = await buscarDocFetch(urlRel);
                ativos = extrairConjugesDeRelacionamentosDoc(pagRel.doc, resolvedCharId);
            } catch (_) { /* ignore */ }
        }

        if (!ativos.length) {
            const emptyReg = {
                charId: resolvedCharId,
                charName: resolvedCharName,
                spouses: [],
                spouseId: '',
                spouseName: '',
                nextBirthdayIso: '',
                nextBirthdayStr: '',
                schemaV: SPOUSE_CACHE_SCHEMA_VERSION,
                checkedAtMs: Date.now()
            };
            if (resolvedCharId) {
                registrarSpouseNoCache(emptyReg);
            }
            return null;
        }

        // Passo 3: entrar individualmente em cada cônjuge ativo -> Histórico & Diversos -> Próximo aniversário
        const detalhes = [];
        for (const conj of ativos) {
            let bday = null;
            try {
                bday = await buscarAniversarioConjugePorId(conj.spouseId, cityTodayIso, forcar);
            } catch (_) { /* ignore */ }
            detalhes.push({
                spouseId: conj.spouseId,
                spouseName: conj.spouseName,
                isEngaged: Boolean(conj.isEngaged),
                nextBirthdayIso: bday?.nextBirthdayIso || '',
                nextBirthdayStr: bday?.nextBirthdayStr || ''
            });
        }

        const primeiro = detalhes[0];
        const reg = {
            charId: resolvedCharId,
            charName: resolvedCharName,
            spouses: detalhes,
            spouseId: primeiro.spouseId,
            spouseName: primeiro.spouseName,
            isEngaged: Boolean(primeiro.isEngaged),
            nextBirthdayIso: primeiro.nextBirthdayIso,
            nextBirthdayStr: primeiro.nextBirthdayStr,
            schemaV: SPOUSE_CACHE_SCHEMA_VERSION,
            checkedAtMs: Date.now()
        };
        if (resolvedCharId) {
            registrarSpouseNoCache(reg);
        }
        return reg;
    }

    function capturarFamiliaPassivaSeNaPagina() {
        if (typeof document === 'undefined' || typeof location === 'undefined') return;
        const path = String(location.pathname || '');
        const mFam = /^\/World\/Popmundo\.aspx\/Character\/Family(?:\/(\d+))?\/?$/i.exec(path);
        if (!mFam) return;
        const ativo = obterCharAtivoEmJogoMonitor(document);
        const ov = extrairDadosOverviewMonitor(document);
        const cid = ativo.charId || ov.id || '';
        const cname = ativo.charName || ov.name || '';
        if (!cid) return;
        if (mFam[1] && String(mFam[1]) !== String(cid)) return;
        const ativos = extrairConjugesAtivosDeFamiliaDoc(document, cid);
        const anterior = obterSpouseParaChar(cid, cname);
        if (!ativos.length) {
            registrarSpouseNoCache({
                charId: cid,
                charName: cname,
                spouses: [],
                spouseId: '',
                spouseName: '',
                nextBirthdayIso: '',
                nextBirthdayStr: '',
                schemaV: SPOUSE_CACHE_SCHEMA_VERSION,
                checkedAtMs: Date.now()
            });
            return;
        }
        const anteriores = normalizarListaConjuges(anterior);
        if (anteriores.length === ativos.length && ativos.every(a => anteriores.some(p => p.spouseId === a.spouseId && Boolean(p.isEngaged) === Boolean(a.isEngaged) && p.nextBirthdayIso))) {
            const mesclados = ativos.map(a => {
                const hit = anteriores.find(p => p.spouseId === a.spouseId);
                return {
                    spouseId: a.spouseId,
                    spouseName: a.spouseName,
                    isEngaged: Boolean(a.isEngaged),
                    nextBirthdayIso: hit?.nextBirthdayIso || '',
                    nextBirthdayStr: hit?.nextBirthdayStr || ''
                };
            });
            registrarSpouseNoCache({
                charId: cid,
                charName: cname,
                spouses: mesclados,
                spouseId: mesclados[0].spouseId,
                spouseName: mesclados[0].spouseName,
                isEngaged: Boolean(mesclados[0].isEngaged),
                nextBirthdayIso: mesclados[0].nextBirthdayIso,
                nextBirthdayStr: mesclados[0].nextBirthdayStr,
                schemaV: SPOUSE_CACHE_SCHEMA_VERSION,
                checkedAtMs: Date.now()
            });
        }
    }

    async function sincronizarConjugeAtivoBackground(forcar = false) {
        if (spouseFetchPromise) return spouseFetchPromise;
        if (typeof fetch !== 'function' || typeof document === 'undefined') return null;
        if (!forcar && estaNaTelaLoginOuSemCharAtivo(document)) return null;

        const ativo = obterCharAtivoEmJogoMonitor(document);
        const { cityTodayIso } = obterInfoRelogioPopmundoAtual(document);
        const cacheKey = ativo.charId || ativo.normName || 'active';

        if (!forcar && ativo.charId) {
            const existente = obterSpouseParaChar(ativo.charId, ativo.charName);
            if (entradaConjugeEstaAtualizada(existente, cityTodayIso)) return existente;
        }

        const agora = Date.now();
        if (!forcar && spouseLastAttemptByChar[cacheKey] && agora - spouseLastAttemptByChar[cacheKey] < 60000) {
            return null;
        }
        spouseLastAttemptByChar[cacheKey] = agora;

        spouseFetchPromise = (async () => {
            try {
                const reg = await coletarConjugePersonagem(document, ativo.charId, ativo.charName, forcar);
                if (reg && reg.charId) {
                    const snap = carregarSnapshot();
                    if (snap && Array.isArray(snap.chars)) {
                        const updated = snap.chars.map(c => {
                            if (String(c.id) !== String(reg.charId) && normalizarComparacao(c.name) !== normalizarComparacao(reg.charName)) {
                                return c;
                            }
                            return { ...c, spouse: reg };
                        });
                        salvarSnapshot({ ...snap, chars: updated });
                    }
                }
                renderizarAvisoCalendarioNoJogo();
                if (estaAberto()) renderizarMonitor();
                return reg;
            } catch (_) {
                return null;
            } finally {
                spouseFetchPromise = null;
            }
        })();

        return spouseFetchPromise;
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
        if (!forcar && estaNaTelaLoginOuSemCharAtivo(document)) {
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

    function inserirBannerTopoJogoMonitor(bannerEl, priorizarTopoAbsoluto = false) {
        const notifEl = document.getElementById('ppm-notifications');
        const contentEl = document.getElementById('ppm-content') || document.querySelector?.('#ctl00_cphLeftColumn');
        if (contentEl && typeof contentEl.insertBefore === 'function' && contentEl.children?.length) {
            const primeiro = contentEl.children[0];
            if (!priorizarTopoAbsoluto && primeiro?.id === MONITOR_SCAN_BANNER_ID) {
                contentEl.insertBefore(bannerEl, primeiro.nextSibling || null);
            } else {
                contentEl.insertBefore(bannerEl, primeiro);
            }
        } else if (notifEl && notifEl.parentNode && typeof notifEl.parentNode.insertBefore === 'function') {
            notifEl.parentNode.insertBefore(bannerEl, notifEl);
        } else if (contentEl && typeof contentEl.appendChild === 'function') {
            contentEl.appendChild(bannerEl);
        } else {
            bannerEl.style.position = 'fixed';
            bannerEl.style.top = priorizarTopoAbsoluto ? '10px' : '58px';
            bannerEl.style.left = '50%';
            bannerEl.style.transform = 'translateX(-50%)';
            bannerEl.style.zIndex = '2147483645';
            bannerEl.style.maxWidth = '640px';
            bannerEl.style.width = 'calc(100vw - 32px)';
            document.body.appendChild(bannerEl);
        }
    }

    function renderizarBannerVarreduraNoJogo() {
        const existente = document.getElementById(MONITOR_SCAN_BANNER_ID);
        if (!emVarredura || typeof document === 'undefined' || !document.body) {
            if (existente && existente.parentNode) existente.parentNode.removeChild(existente);
            return;
        }

        const tituloMsg = varreduraEhAuto
            ? tUtils('🔄 Auto-varredura do Monitor em andamento (não navegue até concluir)...', '🔄 Monitor auto-scan in progress (do not navigate until finished)...')
            : tUtils('🔄 Varredura do Monitor em andamento (não navegue até concluir)...', '🔄 Monitor scan in progress (do not navigate until finished)...');

        if (existente) {
            const msgEl = existente.querySelector('#pm-monitor-scan-banner-msg');
            const progEl = existente.querySelector('#pm-monitor-scan-banner-prog');
            if (msgEl) msgEl.textContent = tituloMsg;
            if (progEl) {
                progEl.textContent = progressoTexto || '';
                progEl.style.display = progressoTexto ? 'block' : 'none';
            }
            return;
        }

        const tema = obterTema();
        const isLight = Boolean(tema.isLight);
        const bg = isLight ? '#fef3c7' : 'rgba(120, 53, 15, 0.94)';
        const border = isLight ? '#d97706' : '#fbbf24';
        const txtColor = isLight ? '#78350f' : '#fef3c7';
        const btnBg = isLight ? '#fde68a' : 'rgba(245, 158, 11, 0.25)';

        const banner = document.createElement('div');
        banner.id = MONITOR_SCAN_BANNER_ID;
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
            'line-height:1.35',
            'box-sizing:border-box',
            'box-shadow:0 3px 10px rgba(0,0,0,0.18)'
        ].join(';');

        banner.innerHTML = `
            <div style="flex:1;min-width:220px;">
                <div id="pm-monitor-scan-banner-msg" style="font-weight:700;">${escaparHtml(tituloMsg)}</div>
                <div id="pm-monitor-scan-banner-prog" style="margin-top:2px;font-size:11px;opacity:0.92;display:${progressoTexto ? 'block' : 'none'};">${escaparHtml(progressoTexto || '')}</div>
            </div>
            <button type="button" id="pm-monitor-scan-banner-stop" style="padding:4px 9px;border-radius:6px;font-size:11px;font-weight:700;cursor:pointer;background:${btnBg};color:${txtColor};border:1px solid ${border};flex-shrink:0;">⏹ ${escaparHtml(tUtils('Parar', 'Stop'))}</button>
        `;

        inserirBannerTopoJogoMonitor(banner, true);

        const btnStop = banner.querySelector('#pm-monitor-scan-banner-stop');
        if (btnStop) {
            btnStop.onclick = () => {
                cancelarSolicitado = true;
                atualizarProgresso(tUtils('Cancelando e restaurando personagem...', 'Cancelling and restoring character...'));
            };
        }
    }

    let autoScanDeferTimer = null;

    function estaNaTelaLoginOuSemCharAtivo(doc = document) {
        if (!doc || typeof doc.querySelector !== 'function') return true;
        const path = String((typeof location !== 'undefined' && location.pathname) || '').toLowerCase();
        if (
            /\/(?:login|default|portal|register|choosecharacter)\.aspx/i.test(path) ||
            /\/choosecharacter\b|\/login\b/i.test(path)
        ) {
            return true;
        }
        if (doc.querySelector('input[type="password"]')) {
            return true;
        }
        const ctx = lerContextoDropdown(doc);
        const nomeBarra = String(ctx?.nomeAtivoBarra || '').trim();
        const guidBarra = String(ctx?.guidAnterior || '').trim();
        if (ctx && guidBarra && guidBarra !== '0' && guidBarra !== '-1' && nomeBarra && !ehOpcaoSelecaoPersonagem(nomeBarra)) {
            return false;
        }
        const sidemenu = doc.getElementById?.('ppm-sidemenu') || doc.querySelector?.('#ppm-sidemenu');
        if (sidemenu && sidemenu.querySelector?.('a[href*="/Character/"]')) {
            return false;
        }
        return true;
    }

    function lerSessaoAutoScanAutorizada() {
        try {
            if (typeof sessionStorage !== 'undefined') {
                return sessionStorage.getItem(SESSION_KEY_MONITOR_AUTOSCAN_OK) === '1';
            }
        } catch (_) {}
        return false;
    }

    function marcarSessaoAutoScanAutorizada(ativa = true) {
        try {
            if (typeof sessionStorage !== 'undefined') {
                if (ativa) sessionStorage.setItem(SESSION_KEY_MONITOR_AUTOSCAN_OK, '1');
                else sessionStorage.removeItem(SESSION_KEY_MONITOR_AUTOSCAN_OK);
            }
        } catch (_) {}
    }

    function removerBannerPromptAutoVarredura() {
        const el = typeof document !== 'undefined' ? document.getElementById(MONITOR_AUTOSCAN_PROMPT_ID) : null;
        if (el && el.parentNode) el.parentNode.removeChild(el);
    }

    function agendarTimerAutoScanAdiado(delayMs) {
        if (autoScanDeferTimer) {
            clearTimeout(autoScanDeferTimer);
            autoScanDeferTimer = null;
        }
        const waitMs = Math.max(500, Number(delayMs) || 0);
        autoScanDeferTimer = setTimeout(() => {
            autoScanDeferTimer = null;
            verificarAutoVarreduraAgendada();
        }, waitMs);
        if (autoScanDeferTimer && typeof autoScanDeferTimer.unref === 'function') {
            autoScanDeferTimer.unref();
        }
    }

    function renderizarBannerPromptAutoVarreduraNoJogo() {
        if (typeof document === 'undefined' || !document.body) return;
        if (emVarredura || estaNaTelaLoginOuSemCharAtivo(document)) {
            removerBannerPromptAutoVarredura();
            return;
        }
        if (document.getElementById(MONITOR_AUTOSCAN_PROMPT_ID)) return;

        const cfg = lerConfigMonitor();
        const snap = carregarSnapshot();
        const ultimaMs = Number(snap?.scannedAtMs || 0);
        const infoUltima = ultimaMs > 0
            ? fmtUtils('Última varredura há {m} min.', 'Last scan {m} min ago.', { m: Math.max(1, Math.round((Date.now() - ultimaMs) / 60000)) })
            : tUtils('Nenhuma varredura registrada ainda.', 'No scan recorded yet.');

        const tema = obterTema();
        const isLight = Boolean(tema.isLight);
        const bg = isLight ? '#eff6ff' : 'rgba(15, 23, 42, 0.94)';
        const border = isLight ? '#2563eb' : '#38bdf8';
        const txtColor = isLight ? '#1e3a8a' : '#e0f2fe';
        const mutedColor = isLight ? '#475569' : '#94a3b8';
        const pillBg = isLight ? '#dbeafe' : 'rgba(56, 189, 248, 0.18)';
        const inputBg = isLight ? '#ffffff' : '#1e293b';
        const primaryBg = isLight ? '#2563eb' : '#0284c7';

        const banner = document.createElement('div');
        banner.id = MONITOR_AUTOSCAN_PROMPT_ID;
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
            'line-height:1.35',
            'box-sizing:border-box',
            'box-shadow:0 3px 10px rgba(0,0,0,0.18)'
        ].join(';');

        const opcoesMin = [5, 10, 15, 20, 25, 30];
        const opcoesHtml = opcoesMin.map(m =>
            `<option value="${m}" ${m === 10 ? 'selected' : ''}>${fmtUtils('{m} min', '{m} min', { m })}</option>`
        ).join('');

        banner.innerHTML = `
            <div style="flex:1;min-width:220px;">
                <div style="font-weight:700;">🔄 ${escaparHtml(tUtils('Auto-varredura do Monitor pronta para iniciar', 'Monitor auto-scan is ready to run'))}</div>
                <div style="margin-top:2px;font-size:11px;color:${mutedColor};">${escaparHtml(infoUltima)} ${escaparHtml(tUtils('Deseja executar agora ou programar para daqui a alguns minutos?', 'Run now or schedule it for a few minutes from now?'))}</div>
            </div>
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;flex-shrink:0;">
                <button type="button" id="pm-mon-prompt-run-now" style="padding:5px 10px;border-radius:6px;font-size:11px;font-weight:700;cursor:pointer;background:${primaryBg};color:#ffffff;border:none;">▶ ${escaparHtml(tUtils('Executar agora', 'Run now'))}</button>
                <select id="pm-mon-prompt-delay" style="padding:4px 6px;border-radius:6px;font-size:11px;font-weight:600;background:${inputBg};color:${txtColor};border:1px solid ${border};cursor:pointer;">${opcoesHtml}</select>
                <button type="button" id="pm-mon-prompt-defer" style="padding:5px 9px;border-radius:6px;font-size:11px;font-weight:700;cursor:pointer;background:${pillBg};color:${txtColor};border:1px solid ${border};">⏱️ ${escaparHtml(tUtils('Executar após tempo', 'Schedule'))}</button>
                <button type="button" id="pm-mon-prompt-dismiss" title="${escaparHtml(tUtils('Agora não', 'Not now'))}" style="padding:4px 8px;border-radius:6px;font-size:11px;font-weight:700;cursor:pointer;background:transparent;color:${txtColor};border:1px solid ${border};">✕</button>
            </div>
        `;

        inserirBannerTopoJogoMonitor(banner, false);

        banner.querySelector('#pm-mon-prompt-run-now')?.addEventListener('click', () => {
            removerBannerPromptAutoVarredura();
            const nowClick = Date.now();
            marcarSessaoAutoScanAutorizada(true);
            salvarLockAutoVarredura({
                owner: tabLockId,
                startedAtMs: nowClick,
                deferUntilMs: 0,
                deferAutoRun: false
            });
            executarVarreduraConta({ auto: true });
        });

        banner.querySelector('#pm-mon-prompt-defer')?.addEventListener('click', () => {
            const sel = banner.querySelector('#pm-mon-prompt-delay');
            const mins = Math.max(5, Math.min(30, parseInt(sel?.value || '10', 10) || 10));
            const delayMs = mins * 60 * 1000;
            const targetMs = Date.now() + delayMs;
            salvarLockAutoVarredura({
                deferUntilMs: targetMs,
                deferAutoRun: true,
                deferLabelMin: mins
            });
            removerBannerPromptAutoVarredura();
            agendarTimerAutoScanAdiado(delayMs);
        });

        banner.querySelector('#pm-mon-prompt-dismiss')?.addEventListener('click', () => {
            const intervalMs = Math.max(5, cfg.autoScanIntervalMin) * 60 * 1000;
            salvarLockAutoVarredura({
                deferUntilMs: Date.now() + intervalMs,
                deferAutoRun: false
            });
            removerBannerPromptAutoVarredura();
        });
    }

    function renderizarAvisoCalendarioNoJogo() {
        const antigo = document.getElementById(CALENDAR_BANNER_ID);
        if (antigo && antigo.parentNode) {
            antigo.parentNode.removeChild(antigo);
        }

        if (typeof document === 'undefined' || !document.body) return;
        const cal = carregarCalendarioCache();
        if (!cal) return;

        const charAtivo = obterCharAtivoEmJogoMonitor(document);
        const spouseAtivo = (charAtivo.charId || charAtivo.normName)
            ? obterSpouseParaChar(charAtivo.charId, charAtivo.charName)
            : null;
        const cfgMon = lerConfigMonitor();
        const mostrarAnivPagina = cfgMon.birthdayDisplayMode !== 'monitor';

        const { todayIso, todayEvent: todayEventRaw } = obterEventoHojeCalendario(cal, document, Date.now(), spouseAtivo);
        const earlyInfo = obterAlertasAntecipadosCalendario(cal, document, Date.now(), spouseAtivo, cfgMon.earlyAlertDays);
        const todayEvent = filtrarEventoCalendarioPorAniversario(todayEventRaw, mostrarAnivPagina);
        const earlyAlerts = filtrarAlertasAntecipadosPorAniversario(earlyInfo.alerts || [], mostrarAnivPagina);

        const temHoje = Boolean(todayEvent && Array.isArray(todayEvent.items) && todayEvent.items.length);
        const dismissScope = temHoje
            ? (spouseAtivo && todayEvent.items.some(it => it.isSpouseBirthday)
                ? `${charAtivo.charId || charAtivo.normName || 'char'}:${todayEvent.dateIso}`
                : String(todayEvent.dateIso || ''))
            : '';
        const dismissedIso = String(lerStorage(STORAGE_KEY_MONITOR_CALENDAR_DISMISSED, '') || '');
        const hojeDispensado = !temHoje || (Boolean(dismissedIso) && (dismissedIso === dismissScope || dismissedIso === todayEvent.dateIso));

        const earlySignature = earlyAlerts.map(e => `${e.dateIso}:${e.daysUntil}:${e.isFrankDay ? 'f' : (e.isSpouseBirthday ? 's' : 'r')}`).join('|');
        const earlyDismissScope = `${charAtivo.charId || charAtivo.normName || 'char'}:${earlySignature}`;
        const earlyDismissed = String(lerStorage(STORAGE_KEY_MONITOR_CALENDAR_EARLY_DISMISSED, '') || '');
        const earlyVisiveis = (earlyAlerts.length > 0 && earlyDismissed !== earlyDismissScope) ? earlyAlerts : [];

        if (hojeDispensado && earlyVisiveis.length === 0) return;

        const tema = obterTema();
        const isLight = Boolean(tema.isLight);

        const banner = document.createElement('div');
        banner.id = CALENDAR_BANNER_ID;
        banner.setAttribute('data-date-iso', (temHoje ? todayEvent.dateIso : earlyVisiveis[0]?.dateIso) || todayIso);

        let bg = isLight ? '#e0f2fe' : 'rgba(12, 74, 110, 0.92)';
        let border = isLight ? '#0284c7' : '#38bdf8';
        let txtColor = isLight ? '#0c4a6e' : '#e0f2fe';
        let pillBg = isLight ? '#bae6fd' : 'rgba(56, 189, 248, 0.22)';

        let blocosHtml = '';
        if (!hojeDispensado && temHoje) {
            const temFrank = todayEvent.items.some(it => it.isFrankDay);
            const temSpouse = todayEvent.items.some(it => it.isSpouseBirthday);
            const nomesStr = todayEvent.items.map(obterNomeItemCalendario).join(', ');

            if (temFrank) {
                bg = isLight ? '#fef3c7' : 'rgba(120, 53, 15, 0.92)';
                border = isLight ? '#f59e0b' : '#fbbf24';
                txtColor = isLight ? '#78350f' : '#fef3c7';
                pillBg = isLight ? '#fde68a' : 'rgba(245, 158, 11, 0.25)';
            } else if (temSpouse) {
                bg = isLight ? '#fce7f3' : 'rgba(131, 24, 67, 0.92)';
                border = isLight ? '#ec4899' : '#f472b6';
                txtColor = isLight ? '#831843' : '#fce7f3';
                pillBg = isLight ? '#fbcfe8' : 'rgba(244, 114, 182, 0.25)';
            }

            const janelaStockholmTexto = temFrank
                ? descreverJanelaStockholmMonitor(todayEvent.dateIso || todayIso, todayEvent.dateStr)
                : '';
            const dicasHoje = obterDicasEventosDiaCalendario(todayEvent);
            const dicasHtml = dicasHoje.map(d =>
                `<div style="margin-top:3px;font-size:11.5px;">${d.icon} ${escaparHtml(d.text)}</div>`
            ).join('');
            const iconeBanner = temFrank ? '🏛️' : (temSpouse ? '🎂' : '📅');

            blocosHtml += `
                <div>
                    <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                        <span style="padding:1px 7px;border-radius:999px;font-size:10.5px;font-weight:700;background:${pillBg};border:1px solid ${border};">${iconeBanner} ${escaparHtml(fmtUtils('Calendário · Dia {d} ({data})', 'Calendar · Day {d} ({data})', { d: todayEvent.day, data: todayEvent.dateStr }))}</span>
                        <strong style="font-size:12.5px;">${escaparHtml(nomesStr)}</strong>
                    </div>
                    ${janelaStockholmTexto ? `<div style="margin-top:2px;font-size:10.5px;opacity:0.92;">🕐 ${escaparHtml(janelaStockholmTexto)}</div>` : ''}
                    ${dicasHtml}
                </div>
            `;
        } else if (earlyVisiveis.length > 0) {
            const primeiro = earlyVisiveis[0];
            if (primeiro.isFrankDay) {
                bg = isLight ? '#fef3c7' : 'rgba(120, 53, 15, 0.88)';
                border = isLight ? '#f59e0b' : '#fbbf24';
                txtColor = isLight ? '#78350f' : '#fef3c7';
                pillBg = isLight ? '#fde68a' : 'rgba(245, 158, 11, 0.25)';
            } else if (primeiro.isSpouseBirthday) {
                bg = isLight ? '#fce7f3' : 'rgba(131, 24, 67, 0.88)';
                border = isLight ? '#ec4899' : '#f472b6';
                txtColor = isLight ? '#831843' : '#fce7f3';
                pillBg = isLight ? '#fbcfe8' : 'rgba(244, 114, 182, 0.25)';
            }
        }

        if (earlyVisiveis.length > 0) {
            const linhasEarly = earlyVisiveis.map(e => {
                const ic = e.isFrankDay ? '🏛️' : (e.isSpouseBirthday ? '🎂' : '⏰');
                const infoEv = formatarTextoAntecipadoCalendario(e, false);
                const sep = infoEv.temSpouseCompleto ? ' ' : ': ';
                return `<div style="font-size:11px;margin-top:2px;">${ic} <strong>${escaparHtml(infoEv.faltaTxt)}</strong> (${escaparHtml(infoEv.dataParte)})${sep}${escaparHtml(infoEv.corpo)}</div>`;
            }).join('');
            blocosHtml += `
                <div style="${!hojeDispensado && temHoje ? `margin-top:6px;padding-top:5px;border-top:1px dashed ${border};` : ''}">
                    <span style="padding:1px 6px;border-radius:999px;font-size:10px;font-weight:700;background:${pillBg};border:1px solid ${border};">⏳ ${escaparHtml(tUtils('Alerta antecipado do Calendário', 'Early Calendar Alert'))}</span>
                    ${linhasEarly}
                </div>
            `;
        }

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

        banner.innerHTML = `
            <div style="flex:1;min-width:220px;">
                ${blocosHtml}
            </div>
            <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
                <button type="button" id="pm-cal-alert-open" style="padding:4px 9px;border-radius:6px;font-size:11px;font-weight:700;cursor:pointer;background:${pillBg};color:${txtColor};border:1px solid ${border};">📅 ${escaparHtml(tUtils('Calendário', 'Calendar'))}</button>
                <button type="button" id="pm-cal-alert-dismiss" title="${escaparHtml(tUtils('Dispensar aviso hoje', 'Dismiss today'))}" style="padding:4px 8px;border-radius:6px;font-size:11px;font-weight:700;cursor:pointer;background:transparent;color:${txtColor};border:1px solid ${border};">✕</button>
            </div>
        `;

        inserirBannerTopoJogoMonitor(banner, false);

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
                if (!hojeDispensado && dismissScope) {
                    salvarStorage(STORAGE_KEY_MONITOR_CALENDAR_DISMISSED, dismissScope);
                }
                if (earlyVisiveis.length > 0 && earlyDismissScope) {
                    salvarStorage(STORAGE_KEY_MONITOR_CALENDAR_EARLY_DISMISSED, earlyDismissScope);
                }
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
        const res = await fetchComFilaGlobal(url, { credentials: 'include' }, {
            minGapMs: SAFE_REQ_MIN_MS,
            jitterMs: Math.max(0, SAFE_REQ_MAX_MS - SAFE_REQ_MIN_MS),
            retryOnRateLimit: true
        });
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
        const res = await fetchComFilaGlobal(actionUrl, {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: body.toString()
        }, {
            minGapMs: SAFE_REQ_MIN_MS,
            jitterMs: Math.max(0, SAFE_REQ_MAX_MS - SAFE_REQ_MIN_MS),
            retryOnRateLimit: false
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
        renderizarBannerVarreduraNoJogo();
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
        const { bhStatus, cacheAlterado } = await resolverMelhorBhPorMusicas(lista, {
            cache,
            age,
            charId: String(overviewInfo?.id || '').trim(),
            charName: overviewInfo?.name || '',
            maxUncached: MAX_SONGS_UNCACHED_PER_CHAR,
            shouldCancel: () => cancelarSolicitado,
            fetchDetalhes: async (item) => {
                const pagSong = await buscarDocFetch(item.url);
                return extrairDetalhesMusicaMonitor(pagSong.doc, item.name);
            }
        });

        if (cacheAlterado) salvarCacheMusicas(cache);
        return bhStatus;
    }

    function montarRegistroPersonagem(overview, nomeFallback, diaryAnalysis, isCurrent, bhStatus = null, spouseInfo = null) {
        const info = {
            id: overview?.id || '',
            name: overview?.name || nomeFallback || 'Personagem',
            age: typeof overview?.age === 'number' ? overview.age : null,
            mood: typeof overview?.mood === 'number' ? overview.mood : null,
            health: typeof overview?.health === 'number' ? overview.health : null,
            focusFree: overview?.focusFree || '',
            focusCareer: overview?.focusCareer || '',
            xp: typeof overview?.xp === 'number' ? overview.xp : null,
            city: overview?.city || '',
            cash: overview?.cash || '',
            messagesCount: typeof overview?.messagesCount === 'number' ? overview.messagesCount : null,
            notificationsCount: typeof overview?.notificationsCount === 'number' ? overview.notificationsCount : null,
            lastDiaryFocusChange: diaryAnalysis?.lastFocusChange || null,
            bhStatus: bhStatus || null,
            spouse: spouseInfo || null,
            isCurrent: Boolean(isCurrent)
        };
        info.alerts = montarAlertasCompletosPersonagem(info, diaryAnalysis, bhStatus, spouseInfo);
        return info;
    }

    async function buscarNotificacoesMenuWebService(maxCount = null) {
        try {
            const wsUrl = new URL('/WebServices/A/Open.asmx/GetMenuNotifications', location.origin).href;
            const resp = await fetchComFilaGlobal(wsUrl, {
                method: 'POST',
                credentials: 'include',
                cache: 'no-store',
                headers: {
                    'Content-Type': 'application/json; charset=utf-8',
                    'X-Requested-With': 'XMLHttpRequest'
                },
                body: JSON.stringify({ ts: String(Date.now()) })
            }, {
                minGapMs: 450,
                jitterMs: 100,
                retryOnRateLimit: false
            });
            if (!resp.ok) return null;
            const txt = await resp.text();
            if (!txt) return null;
            let parsed = txt;
            try { parsed = JSON.parse(txt); } catch (_) {}
            const split = extrairNotificacoesDeMenuWebService(parsed, maxCount);
            if (typeof split.messagesCount === 'number' && typeof split.notificationsCount === 'number') {
                return split;
            }
        } catch (_) {}
        return null;
    }

    async function resolverSplitNotificacoesPersonagem(overview, forcarWs = false) {
        if (!overview) return overview;
        if (!forcarWs && typeof overview.messagesCount === 'number' && typeof overview.notificationsCount === 'number') {
            return overview;
        }
        const capCount = (typeof overview.badgeTotal === 'number' && overview.badgeTotal > 0) ? overview.badgeTotal : null;
        const wsSplit = await buscarNotificacoesMenuWebService(capCount);
        if (wsSplit && typeof wsSplit.messagesCount === 'number' && typeof wsSplit.notificationsCount === 'number') {
            const totalWs = wsSplit.messagesCount + wsSplit.notificationsCount;
            return {
                ...overview,
                badgeTotal: typeof overview.badgeTotal === 'number' && overview.badgeTotal > 0 ? overview.badgeTotal : totalWs,
                messagesCount: wsSplit.messagesCount,
                notificationsCount: wsSplit.notificationsCount
            };
        }

        if (typeof overview.badgeTotal !== 'number' || overview.badgeTotal <= 0) {
            return overview;
        }
        const candUrls = [
            overview.notifPageHref,
            '/World/Popmundo.aspx/Character/Notifications',
            '/World/Popmundo.aspx/Notifications',
            '/World/Popmundo.aspx/User/Notifications'
        ].filter(Boolean);

        for (const rawUrl of candUrls) {
            try {
                const absUrl = new URL(rawUrl, location.origin).href;
                const pagNotif = await buscarDocFetch(absUrl);
                const split = extrairContagemPaginaNotificacoes(pagNotif.doc, overview.badgeTotal);
                if (typeof split.messagesCount === 'number' && typeof split.notificationsCount === 'number') {
                    return {
                        ...overview,
                        messagesCount: split.messagesCount,
                        notificationsCount: split.notificationsCount
                    };
                }
            } catch (_) {}
        }
        return overview;
    }

    async function coletarRegistroCompleto(docOverview, overview, nomeFallback, isCurrent) {
        const diario = await coletarDiarioEAnalisar(docOverview);
        const temPopupPopulado = Boolean(docOverview?.querySelector?.('#top-menu-notifications-list .notification-item'));
        const ovComNotif = await resolverSplitNotificacoesPersonagem(
            { ...overview, name: overview?.name || nomeFallback },
            !temPopupPopulado
        );
        const ovComNome = ovComNotif;
        let bhStatus = null;
        try {
            bhStatus = await coletarStatusBhPersonagem(docOverview, ovComNome);
        } catch (err) {
            console.warn('[Popmundo Utils - Monitor] Falha ao ler BH de', ovComNome.name, err);
        }
        let spouseInfo = null;
        try {
            spouseInfo = await coletarConjugePersonagem(docOverview, ovComNome.id, ovComNome.name, false);
        } catch (err) {
            console.warn('[Popmundo Utils - Monitor] Falha ao ler cônjuge de', ovComNome.name, err);
        }
        return montarRegistroPersonagem(ovComNome, nomeFallback, diario, isCurrent, bhStatus, spouseInfo);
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

    function lerLockAutoVarredura() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY_MONITOR_AUTOSCAN_LOCK);
            return raw ? (JSON.parse(raw) || {}) : {};
        } catch (_) {
            return {};
        }
    }

    function salvarLockAutoVarredura(patch) {
        try {
            const atual = lerLockAutoVarredura();
            localStorage.setItem(STORAGE_KEY_MONITOR_AUTOSCAN_LOCK, JSON.stringify({ ...atual, ...patch }));
        } catch (_) {}
    }

    function liberarLockAutoVarredura() {
        const atual = lerLockAutoVarredura();
        if (atual && atual.owner === tabLockId) {
            salvarLockAutoVarredura({ owner: '', startedAtMs: 0, lastCompletedAtMs: Date.now() });
        }
    }

    function enviarMensagemTelegramMonitor(botToken, chatId, textoHtml) {
        const token = String(botToken || '').trim();
        const chat = String(chatId || '').trim();
        if (!token || !chat) {
            return Promise.reject(new Error(tUtils('Preencha Bot Token e Chat ID.', 'Fill in Bot Token and Chat ID.')));
        }
        const url = `https://api.telegram.org/bot${encodeURIComponent(token)}/sendMessage`;
        const formParams = new URLSearchParams();
        formParams.set('chat_id', chat);
        formParams.set('text', String(textoHtml || ''));
        formParams.set('parse_mode', 'HTML');
        formParams.set('disable_web_page_preview', 'true');
        const payload = formParams.toString();

        if (typeof GM_xmlhttpRequest === 'function') {
            return new Promise((resolve, reject) => {
                GM_xmlhttpRequest({
                    method: 'POST',
                    url,
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
                    data: payload,
                    timeout: 12000,
                    onload: (res) => {
                        try {
                            const data = JSON.parse(res.responseText || '{}');
                            if (res.status >= 200 && res.status < 300 && data?.ok !== false) {
                                resolve(data);
                            } else {
                                reject(new Error(data?.description || `HTTP ${res.status}`));
                            }
                        } catch (_) {
                            if (res.status >= 200 && res.status < 300) resolve({});
                            else reject(new Error(`HTTP ${res.status}`));
                        }
                    },
                    onerror: () => reject(new Error(tUtils('Falha de conexão com Telegram.', 'Telegram connection failed.'))),
                    ontimeout: () => reject(new Error(tUtils('Tempo esgotado no Telegram.', 'Telegram request timed out.')))
                });
            });
        }
        return fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
            body: payload
        }).then(async res => {
            const data = await res.json().catch(() => ({}));
            if (!res.ok || data?.ok === false) throw new Error(data?.description || `HTTP ${res.status}`);
            return data;
        });
    }

    async function processarNotificacoesTelegramMonitor(snap) {
        const cfg = lerConfigMonitor();
        if (!cfg.telegramEnabled) {
            tgAutoFeedback = null;
            return;
        }
        if (!cfg.telegramBotToken || !cfg.telegramChatId) {
            tgAutoFeedback = {
                ok: false,
                texto: tUtils('Telegram ativo, mas falta preencher Bot Token e Chat ID.', 'Telegram enabled, but Bot Token and Chat ID are missing.')
            };
            return;
        }

        const agora = Date.now();
        const sentCacheRaw = lerStorage(STORAGE_KEY_MONITOR_TG_SENT, {});
        const sentCache = (sentCacheRaw && typeof sentCacheRaw === 'object' && !Array.isArray(sentCacheRaw))
            ? { ...sentCacheRaw }
            : {};

        // Mantém histórico de envios recentes (72h) para impedir reenvio repetido no mesmo dia
        Object.keys(sentCache).forEach(k => {
            if (typeof sentCache[k] !== 'number' || agora - sentCache[k] > 72 * 3600 * 1000) {
                delete sentCache[k];
            }
        });

        const linhasEnviar = [];
        const chavesParaMarcar = [];
        let calJaEnviadosHoje = 0;
        let calUltimoEnvioMs = 0;

        let coveredTodaySpouses = new Set();
        if (cfg.telegramNotifyAlerts && Array.isArray(snap?.chars)) {
            const charsTg = montarAlertasPersonagemTelegram(snap, sentCache, document, agora);
            coveredTodaySpouses = charsTg.coveredTodaySpouses;
            calJaEnviadosHoje += Number(charsTg.jaEnviadosHoje || 0);
            calUltimoEnvioMs = Math.max(calUltimoEnvioMs, Number(charsTg.ultimoEnvioMs || 0));
            if (charsTg.linhas.length) {
                linhasEnviar.push(...charsTg.linhas);
                chavesParaMarcar.push(...charsTg.chaves);
            }
        }

        if (cfg.telegramNotifyCalendar) {
            let cal = carregarCalendarioCache();
            if (!cal) {
                try { cal = await descobrirEBuscarCalendario(false); } catch (_) {}
            }
            if (cal) {
                const todosSpousesConta = [];
                const vistosSpTg = new Set();
                const adicionarSpTg = (spInfo, fallbackCharName = '') => {
                    normalizarListaConjuges(spInfo).forEach(spItem => {
                        const owner = String(spItem.charName || fallbackCharName || '').trim();
                        const dedup = `${normalizarComparacao(owner)}::${String(spItem.spouseId || normalizarComparacao(spItem.spouseName))}`;
                        if (!spItem.spouseId || vistosSpTg.has(dedup)) return;
                        vistosSpTg.add(dedup);
                        todosSpousesConta.push({
                            ...spItem,
                            ...(owner ? { charName: owner } : {})
                        });
                    });
                };
                if (Array.isArray(snap?.chars)) {
                    snap.chars.forEach(c => adicionarSpTg(c.spouse || obterSpouseParaChar(c.id, c.name), c.name));
                }
                const spCacheTg = carregarSpouseCache();
                Object.values(spCacheTg.byCharId || {}).forEach(entry => adicionarSpTg(entry, entry?.charName || ''));

                const calTg = montarNotificacoesCalendarioTelegram(
                    cal,
                    sentCache,
                    cfg.earlyAlertDays,
                    document,
                    agora,
                    todosSpousesConta.length ? { spouses: todosSpousesConta } : null,
                    'all',
                    { coveredTodaySpouses }
                );
                calJaEnviadosHoje += Number(calTg.jaEnviadosHoje || 0);
                calUltimoEnvioMs = Math.max(calUltimoEnvioMs, Number(calTg.ultimoEnvioMs || 0));
                if (calTg.linhas.length) {
                    linhasEnviar.push(...calTg.linhas);
                    chavesParaMarcar.push(...calTg.chaves);
                }
            }
        }

        if (!linhasEnviar.length) {
            tgAutoFeedback = calJaEnviadosHoje > 0
                ? {
                    ok: true,
                    texto: calUltimoEnvioMs
                        ? fmtUtils('Telegram: avisos de hoje já enviados às {h}.', 'Telegram: today\'s alerts already sent at {h}.', { h: formatarHoraLocal(calUltimoEnvioMs) })
                        : tUtils('Telegram: avisos de hoje já foram enviados.', 'Telegram: today\'s alerts already sent.')
                }
                : null;
            return;
        }
        const msgCompleta = `📊 <b>Popmundo Utils · Monitor</b>\n\n${linhasEnviar.join('\n\n')}`;
        try {
            await enviarMensagemTelegramMonitor(cfg.telegramBotToken, cfg.telegramChatId, msgCompleta);
            chavesParaMarcar.forEach(k => { sentCache[k] = agora; });
            salvarStorage(STORAGE_KEY_MONITOR_TG_SENT, sentCache);
            tgAutoFeedback = {
                ok: true,
                texto: fmtUtils('Telegram: notificação enviada às {h}.', 'Telegram: notification sent at {h}.', { h: formatarHoraLocal(agora) })
            };
        } catch (err) {
            console.warn('[Popmundo Utils - Monitor] Erro ao enviar Telegram:', err?.message || err);
            tgAutoFeedback = {
                ok: false,
                texto: fmtUtils('Telegram falhou: {err}', 'Telegram failed: {err}', { err: err?.message || err })
            };
        }
    }

    function verificarAutoVarreduraAgendada() {
        if (emVarredura || emTrocaChar) return;
        const cfg = lerConfigMonitor();
        if (!cfg.autoScanEnabled) {
            removerBannerPromptAutoVarredura();
            return;
        }
        if (typeof document === 'undefined' || !document.body) return;
        if (estaNaTelaLoginOuSemCharAtivo(document)) {
            removerBannerPromptAutoVarredura();
            return;
        }

        const now = Date.now();
        const lock = lerLockAutoVarredura();
        const deferUntilMs = Number(lock?.deferUntilMs || 0);
        const deferAutoRun = Boolean(lock?.deferAutoRun);

        // Se o usuário escolheu adiar (5–30 min), respeita exatamente o tempo antes de executar ou reexibir aviso
        if (deferUntilMs > 0) {
            if (now < deferUntilMs) {
                removerBannerPromptAutoVarredura();
                if (deferAutoRun && !autoScanDeferTimer) {
                    agendarTimerAutoScanAdiado(deferUntilMs - now);
                }
                return;
            }
            // Tempo escolhido venceu!
            if (deferAutoRun && (now - deferUntilMs) <= AUTO_SCAN_STALE_DEFER_MS) {
                removerBannerPromptAutoVarredura();
                if (lock?.owner && lock.owner !== tabLockId && lock.startedAtMs && (now - lock.startedAtMs) < 5 * 60 * 1000) {
                    return;
                }
                marcarSessaoAutoScanAutorizada(true);
                salvarLockAutoVarredura({
                    owner: tabLockId,
                    startedAtMs: now,
                    deferUntilMs: 0,
                    deferAutoRun: false
                });
                executarVarreduraConta({ auto: true });
                return;
            }
            salvarLockAutoVarredura({ deferUntilMs: 0, deferAutoRun: false });
        }

        const intervalMs = Math.max(5, cfg.autoScanIntervalMin) * 60 * 1000;
        const snap = carregarSnapshot();
        const ultimaExec = Math.max(Number(snap?.scannedAtMs || 0), Number(lock?.lastCompletedAtMs || 0));
        if (ultimaExec > 0 && (now - ultimaExec) < intervalMs) return;

        if (lock?.owner && lock.owner !== tabLockId && lock.startedAtMs && (now - lock.startedAtMs) < 5 * 60 * 1000) {
            return;
        }

        // Ao entrar no jogo pela primeira vez na sessão, pergunta antes em vez de sair varrendo sozinho
        if (!lerSessaoAutoScanAutorizada()) {
            renderizarBannerPromptAutoVarreduraNoJogo();
            return;
        }

        salvarLockAutoVarredura({ owner: tabLockId, startedAtMs: now });
        executarVarreduraConta({ auto: true });
    }

    async function executarVarreduraConta(opts = {}) {
        if (emVarredura) return;

        if (estaNaTelaLoginOuSemCharAtivo(document)) {
            erroTexto = tUtils('Faça login e selecione um personagem no Popmundo para usar o Monitor.', 'Log in and select a character in Popmundo to use the Monitor.');
            renderizarMonitor();
            return;
        }

        removerBannerPromptAutoVarredura();
        marcarSessaoAutoScanAutorizada(true);
        salvarLockAutoVarredura({ deferUntilMs: 0, deferAutoRun: false });

        emVarredura = true;
        varreduraEhAuto = Boolean(opts && opts.auto);
        cancelarSolicitado = false;
        erroTexto = '';
        renderizarBannerVarreduraNoJogo();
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
                const snapUnico = {
                    scannedAtMs: Date.now(),
                    totalChars: resultados.length,
                    chars: resultados
                };
                salvarSnapshot(snapUnico);
                await processarNotificacoesTelegramMonitor(snapUnico);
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
                if (ovIni.badgeTotal === null || (ovIni.badgeTotal > 0 && ovIni.messagesCount === null)) {
                    const liveNotif = extrairNotificacoesTopoMonitor(document);
                    if (typeof liveNotif.badgeTotal === 'number') {
                        ovIni.badgeTotal = liveNotif.badgeTotal;
                        if (liveNotif.notifPageHref && !ovIni.notifPageHref) ovIni.notifPageHref = liveNotif.notifPageHref;
                        if (typeof liveNotif.messagesCount === 'number') ovIni.messagesCount = liveNotif.messagesCount;
                        if (typeof liveNotif.notificationsCount === 'number') ovIni.notificationsCount = liveNotif.notificationsCount;
                    }
                }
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
                const snapFinal = {
                    scannedAtMs: Date.now(),
                    totalChars: resultados.length,
                    chars: resultados
                };
                salvarSnapshot(snapFinal);
                await processarNotificacoesTelegramMonitor(snapFinal);
            }
        } catch (err) {
            console.error('[Popmundo Utils - Monitor] Erro na varredura:', err);
            erroTexto = err?.message || tUtils('Erro ao verificar personagens.', 'Error checking characters.');
        } finally {
            if (!restaurado && pagAtual) {
                await restaurarPorFetch(pagAtual);
            }
            if (opts && opts.auto) {
                salvarLockAutoVarredura({ owner: '', startedAtMs: 0, lastCompletedAtMs: Date.now() });
            } else {
                liberarLockAutoVarredura();
            }
            emVarredura = false;
            varreduraEhAuto = false;
            cancelarSolicitado = false;
            progressoTexto = '';
            renderizarBannerVarreduraNoJogo();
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
        const charsRaw = Array.isArray(snap?.chars) ? snap.chars : [];
        const infoClockRender = obterInfoRelogioPopmundoAtual(document);
        const chars = charsRaw.map(c => {
            const baseAlerts = Array.isArray(c.alerts) ? c.alerts : [];
            const sp = c.spouse || obterSpouseParaChar(c.id, c.name);
            const semSpouseAntigo = baseAlerts.filter(a => a.type !== 'spouse_birthday');
            normalizarListaConjuges(sp).forEach(itemSp => {
                if (itemSp.spouseId && itemSp.nextBirthdayIso && itemSp.nextBirthdayIso === infoClockRender.cityTodayIso) {
                    semSpouseAntigo.push({
                        type: 'spouse_birthday',
                        target: itemSp.spouseName || '',
                        date: itemSp.nextBirthdayStr || '',
                        time: '',
                        isEngaged: Boolean(itemSp.isEngaged)
                    });
                }
            });
            return { ...c, spouse: sp || null, alerts: semSpouseAntigo };
        });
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

            const ativoPill = c.isCurrent
                ? `<span style="padding:1px 6px;border-radius:999px;font-size:9.5px;font-weight:700;background:${tema.accentSoft};color:${tema.accent};border:1px solid ${tema.accent};flex-shrink:0;">${tUtils('Ativo', 'Active')}</span>`
                : '';

            const svgXp = '<svg viewBox="0 0 24 24" width="11" height="11" fill="currentColor" aria-hidden="true"><path d="M12 2l2.15 5.85L20 10l-5.85 2.15L12 18l-2.15-5.85L4 10l5.85-2.15L12 2z"/><circle cx="19" cy="4" r="1.4"/><circle cx="5" cy="19" r="1.2"/></svg>';
            const svgGps = '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>';
            const svgCash = '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="20" height="12" x="2" y="6" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/></svg>';
            const svgMsg = '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>';
            const svgBell = '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>';

            const xpEst = tema.isLight
                ? { bg: '#fef3c7', border: '#f59e0b', color: '#b45309' }
                : { bg: 'rgba(245,158,11,0.16)', border: 'rgba(251,191,36,0.48)', color: '#fcd34d' };
            const gpsEst = tema.isLight
                ? { bg: '#e0f2fe', border: '#7dd3fc', color: '#0369a1' }
                : { bg: 'rgba(56,189,248,0.14)', border: 'rgba(56,189,248,0.38)', color: '#7dd3fc' };
            const cashEst = tema.isLight
                ? { bg: '#dcfce7', border: '#86efac', color: '#15803d' }
                : { bg: 'rgba(34,197,94,0.14)', border: 'rgba(74,222,128,0.38)', color: '#86efac' };

            const msgNum = typeof c.messagesCount === 'number' ? c.messagesCount : null;
            const notifNum = typeof c.notificationsCount === 'number' ? c.notificationsCount : null;
            const msgEst = (msgNum && msgNum > 0)
                ? (tema.isLight ? { bg: '#ede9fe', border: '#a78bfa', color: '#5b21b6' } : { bg: 'rgba(139,92,246,0.2)', border: 'rgba(167,139,250,0.5)', color: '#ddd6fe' })
                : { bg: tema.surface, border: tema.cardBorder, color: tema.muted };
            const notifEst = (notifNum && notifNum > 0)
                ? (tema.isLight ? { bg: '#ffedd5', border: '#fb923c', color: '#9a3412' } : { bg: 'rgba(249,115,22,0.18)', border: 'rgba(251,146,60,0.5)', color: '#fed7aa' })
                : { bg: tema.surface, border: tema.cardBorder, color: tema.muted };

            const xpValTxt = typeof c.xp === 'number' ? `${c.xp}` : '—';
            const xpPill = `<span style="display:inline-flex;align-items:center;gap:3px;padding:2px 6px;border-radius:6px;font-size:10.5px;font-weight:700;background:${xpEst.bg};border:1px solid ${xpEst.border};color:${xpEst.color};" title="${escaparHtml(tUtils('XP disponível', 'Available XP'))}">${svgXp}<span>${xpValTxt}</span></span>`;

            const cityPill = `<span style="display:inline-flex;align-items:center;gap:3px;max-width:128px;padding:2px 6px;border-radius:6px;font-size:10px;font-weight:600;background:${gpsEst.bg};border:1px solid ${gpsEst.border};color:${gpsEst.color};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${escaparHtml(tUtils('Cidade atual:', 'Current city:'))} ${escaparHtml(c.city || '—')}">${svgGps}<span style="overflow:hidden;text-overflow:ellipsis;">${escaparHtml(c.city || '—')}</span></span>`;
            const cashPill = `<span style="display:inline-flex;align-items:center;gap:3px;padding:2px 6px;border-radius:6px;font-size:10px;font-weight:700;background:${cashEst.bg};border:1px solid ${cashEst.border};color:${cashEst.color};font-variant-numeric:tabular-nums;white-space:nowrap;" title="${escaparHtml(tUtils('Dinheiro em mãos:', 'Cash on hand:'))} ${escaparHtml(c.cash || '—')}">${svgCash}<span>${escaparHtml(c.cash || '—')}</span></span>`;
            const msgPill = `<span style="display:inline-flex;align-items:center;gap:3px;padding:2px 6px;border-radius:6px;font-size:10px;font-weight:700;background:${msgEst.bg};border:1px solid ${msgEst.border};color:${msgEst.color};white-space:nowrap;" title="${escaparHtml(tUtils('Mensagens nas notificações', 'Messages in notifications'))}">${svgMsg}<span>${msgNum !== null ? msgNum : '—'}</span></span>`;
            const bellPill = `<span style="display:inline-flex;align-items:center;gap:3px;padding:2px 6px;border-radius:6px;font-size:10px;font-weight:700;background:${notifEst.bg};border:1px solid ${notifEst.border};color:${notifEst.color};white-space:nowrap;" title="${escaparHtml(tUtils('Outras notificações', 'Other notifications'))}">${svgBell}<span>${notifNum !== null ? notifNum : '—'}</span></span>`;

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
                ? `<div style="margin-top:4px;font-size:10.5px;color:${tema.muted};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${escaparHtml(c.focusCareer)}">🎯 ${escaparHtml(tUtils('Foco:', 'Focus:'))} <span style="color:${tema.text};font-weight:600;">${escaparHtml(c.focusCareer)}</span></div>`
                : '';

            return `<div style="padding:8px 9px;border-radius:8px;background:${tema.card};border:1px solid ${cardBorder};">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                    <div style="display:flex;align-items:center;gap:5px;min-width:0;flex:1;">
                        <strong style="font-size:12px;color:${tema.text};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${escaparHtml(c.name)}">${escaparHtml(c.name)}</strong>
                        ${ativoPill}
                    </div>
                    <div style="display:flex;align-items:center;gap:4px;flex-shrink:0;">
                        <span style="padding:2px 6px;border-radius:6px;font-size:10.5px;font-weight:700;background:${corHumor.bg};border:1px solid ${corHumor.border};color:${corHumor.color};" title="${tUtils('Humor', 'Mood')}">😊 ${typeof c.mood === 'number' ? `${c.mood}%` : '—'}</span>
                        <span style="padding:2px 6px;border-radius:6px;font-size:10.5px;font-weight:700;background:${corSaude.bg};border:1px solid ${corSaude.border};color:${corSaude.color};" title="${tUtils('Saúde', 'Health')}">❤️ ${typeof c.health === 'number' ? `${c.health}%` : '—'}</span>
                        ${xpPill}
                    </div>
                </div>
                <div style="margin-top:5px;padding-top:5px;border-top:1px dashed ${tema.cardBorder};display:flex;align-items:center;justify-content:space-between;gap:4px;flex-wrap:wrap;">
                    <div style="display:flex;align-items:center;gap:4px;flex-wrap:wrap;min-width:0;flex:1;">
                        ${cityPill}
                        ${cashPill}
                        ${msgPill}
                        ${bellPill}
                    </div>
                    ${btnIrChar ? `<div style="display:flex;align-items:center;gap:4px;flex-shrink:0;margin-left:auto;">${btnIrChar}</div>` : ''}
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
        const cfgMonRender = lerConfigMonitor();
        const charAtivoCal = obterCharAtivoEmJogoMonitor(document);
        const charsListaCal = [];
        const idsCalVistos = new Set();
        const addCharOpcaoCal = (cid, cname, isCur = false) => {
            const idStr = String(cid || '').trim();
            const nStr = String(cname || '').trim();
            if (!idStr && !nStr) return;
            const chaveUnica = idStr || `n:${normalizarComparacao(nStr)}`;
            if (idsCalVistos.has(chaveUnica)) return;
            idsCalVistos.add(chaveUnica);
            charsListaCal.push({ id: idStr || chaveUnica, name: nStr || `Char ${idStr}`, isCurrent: isCur });
        };
        if (charAtivoCal.charId || charAtivoCal.charName) {
            addCharOpcaoCal(charAtivoCal.charId, charAtivoCal.charName, true);
        }
        chars.forEach(c => addCharOpcaoCal(c.id, c.name, Boolean(c.isCurrent)));
        const spCacheAll = carregarSpouseCache();
        Object.values(spCacheAll.byCharId || {}).forEach(sp => addCharOpcaoCal(sp.charId, sp.charName, false));

        const activeSpouseInfo = (charAtivoCal.charId || charAtivoCal.normName)
            ? obterSpouseParaChar(charAtivoCal.charId, charAtivoCal.charName)
            : null;

        // Consolida cônjuges de TODOS os personagens da conta, ordenados pelo dia do jogo
        const allSpousesList = [];
        const seenCharSpouse = new Set();
        charsListaCal.forEach(ch => {
            const spInfo = obterSpouseParaChar(ch.id, ch.name);
            const lista = normalizarListaConjuges(spInfo);
            lista.forEach(spItem => {
                const dedupKey = `${normalizarComparacao(ch.name)}::${String(spItem.spouseId || normalizarComparacao(spItem.spouseName))}`;
                if (seenCharSpouse.has(dedupKey)) return;
                seenCharSpouse.add(dedupKey);
                const calcDia = (calCache && spItem.nextBirthdayIso) ? calcularDiaNoJogoParaDataIso(spItem.nextBirthdayIso, calCache) : null;
                allSpousesList.push({
                    ...spItem,
                    charId: ch.id,
                    charName: ch.name,
                    gameDay: calcDia?.day || 0,
                    gameYear: calcDia?.gameYear || 0
                });
            });
        });
        allSpousesList.sort((a, b) => {
            const da = a.gameDay > 0 ? a.gameDay : 9999;
            const db = b.gameDay > 0 ? b.gameDay : 9999;
            if (da !== db) return da - db;
            return (a.gameYear || 9999) - (b.gameYear || 9999) || String(a.spouseName || '').localeCompare(String(b.spouseName || ''));
        });

        const calSpousesPayload = allSpousesList.length ? { spouses: allSpousesList } : activeSpouseInfo;
        const calResumo = calCache ? obterEventoHojeCalendario(calCache, document, Date.now(), calSpousesPayload) : null;
        const calEarlyAtivo = calCache ? obterAlertasAntecipadosCalendario(calCache, document, Date.now(), calSpousesPayload, cfgMonRender.earlyAlertDays) : null;
        const calResumoSelecionado = calResumo;
        const baseGameYear = Number(calResumoSelecionado?.domGameYear || calCache?.gameYear || 0);
        if (baseGameYear && (calSelectedYear === null || calSelectedYear < 1)) {
            calSelectedYear = baseGameYear;
        }
        const effectiveViewYear = Number(calSelectedYear || baseGameYear || 0);
        const projecaoAno = calCache ? projetarCalendarioParaAno(calCache, allSpousesList, effectiveViewYear) : { viewYear: effectiveViewYear, baseYear: baseGameYear, cards: [], futureSpousesCount: 0 };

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

            const yearNavHtml = effectiveViewYear
                ? `<div style="display:inline-flex;align-items:center;gap:4px;">
                    <button id="pm-monitor-cal-prev-year" type="button" title="${escaparHtml(tUtils('Ano anterior', 'Previous year'))}" style="padding:1px 6px;border-radius:5px;font-size:10.5px;font-weight:700;cursor:pointer;${btnSecCss}">◀</button>
                    <span style="font-size:11px;font-weight:700;color:${tema.accent};min-width:54px;text-align:center;">${escaparHtml(fmtUtils('Ano {y}', 'Year {y}', { y: effectiveViewYear }))}</span>
                    <button id="pm-monitor-cal-next-year" type="button" title="${escaparHtml(tUtils('Próximo ano', 'Next year'))}" style="padding:1px 6px;border-radius:5px;font-size:10.5px;font-weight:700;cursor:pointer;${btnSecCss}">▶</button>
                    ${baseGameYear && effectiveViewYear !== baseGameYear ? `<button id="pm-monitor-cal-cur-year" type="button" title="${escaparHtml(tUtils('Voltar ao ano atual', 'Back to current year'))}" style="padding:1px 6px;border-radius:5px;font-size:9.5px;font-weight:700;cursor:pointer;${btnSecCss}">${escaparHtml(tUtils('Atual', 'Now'))}</button>` : ''}
                </div>`
                : '';

            const importantCards = projecaoAno.cards || [];
            const futureHintHtml = projecaoAno.futureSpousesCount > 0
                ? `<div style="font-size:10px;color:${tema.muted};">💍 ${escaparHtml(fmtUtils('{n} aniversário(s) nos próximos anos (clique em ▶ para ver Ano {y}).', '{n} birthday(s) in upcoming years (click ▶ to view Year {y}).', { n: projecaoAno.futureSpousesCount, y: effectiveViewYear + 1 }))}</div>`
                : '';

            const headerCalHtml = `
                <div style="padding:8px 9px;border-radius:8px;background:${tema.card};border:1px solid ${tema.cardBorder};display:flex;flex-direction:column;gap:5px;">
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;">
                        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:11.5px;font-weight:700;color:${tema.text};">
                            <span>📅 ${escaparHtml(tUtils('Datas Importantes', 'Important Dates'))}</span>
                            ${yearNavHtml}
                        </div>
                        <button id="pm-monitor-cal-refresh" type="button" style="padding:3px 8px;border-radius:6px;font-size:10.5px;font-weight:700;cursor:pointer;${btnSecCss}" ${calendarLoading ? 'disabled' : ''}>
                            ${calendarLoading ? `⏳ ${tUtils('Buscando...', 'Fetching...')}` : `🔄 ${tUtils('Atualizar calendário', 'Refresh calendar')}`}
                        </button>
                    </div>
                    ${futureHintHtml}
                    <div style="font-size:10.5px;color:${tema.muted};">
                        ${calResumoSelecionado?.domGameDay
                            ? escapaLinhaDiaAtual(calResumoSelecionado)
                            : (calCache?.fetchedAtMs ? fmtUtils('Sincronizado às {hora}', 'Synced at {hora}', { hora: formatarHoraLocal(calCache.fetchedAtMs) }) : tUtils('Clique em Atualizar calendário para buscar as datas da cidade.', 'Click Refresh calendar to fetch city dates.'))}
                    </div>
                    ${calendarError ? `<div style="padding:4px 7px;border-radius:6px;background:${tema.isLight ? '#fee2e2' : 'rgba(239,68,68,0.16)'};border:1px solid ${tema.isLight ? '#f87171' : 'rgba(248,113,113,0.45)'};color:${tema.isLight ? '#b91c1c' : '#fca5a5'};font-size:10.5px;">${escaparHtml(calendarError)}</div>` : ''}
                </div>
            `;

            const calItemsHtml = importantCards.length
                ? importantCards.map(ev => {
                    const hasFrank = ev.items.some(it => it.isFrankDay);
                    const hasSpouse = ev.items.some(it => it.isSpouseBirthday);
                    const refDateCard = hasFrank ? (calResumoSelecionado?.stockholmIso || calResumoSelecionado?.todayIso) : calResumoSelecionado?.todayIso;
                    const isToday = Boolean(calResumoSelecionado && (
                        hasFrank
                            ? ev.dateIso === calResumoSelecionado.stockholmIso
                            : (ev.dateIso === calResumoSelecionado.todayIso || (calResumoSelecionado.domGameDay && ev.day === calResumoSelecionado.domGameDay && (!baseGameYear || ev.gameYear === baseGameYear)))
                    ));
                    const isPast = Boolean(!isToday && refDateCard && ev.dateIso < refDateCard);
                    const daysUntilCard = (!isToday && !isPast && refDateCard) ? diferencaDiasIsoUtc(ev.dateIso, refDateCard) : null;
                    const emJanelaAntecipada = Boolean(daysUntilCard !== null && cfgMonRender.earlyAlertDays > 0 && daysUntilCard >= 1 && daysUntilCard <= cfgMonRender.earlyAlertDays);
                    const weekdayClean = String(ev.weekday || '').replace(/^\d+\s*/, '');
                    const nomesStr = ev.items.map(obterNomeItemCalendario).join(', ');
                    const borderCard = isToday
                        ? (hasFrank ? (tema.isLight ? '#f59e0b' : '#fbbf24') : (hasSpouse ? (tema.isLight ? '#ec4899' : '#f472b6') : (tema.isLight ? '#0284c7' : '#38bdf8')))
                        : (emJanelaAntecipada ? (tema.isLight ? '#f59e0b' : '#fbbf24') : (hasSpouse ? (tema.isLight ? '#f9a8d4' : 'rgba(244,114,182,0.4)') : tema.cardBorder));
                    const bgCard = isToday
                        ? (hasFrank
                            ? (tema.isLight ? '#fef3c7' : 'rgba(120, 53, 15, 0.35)')
                            : (hasSpouse
                                ? (tema.isLight ? '#fce7f3' : 'rgba(131, 24, 67, 0.35)')
                                : (tema.isLight ? '#e0f2fe' : 'rgba(12, 74, 110, 0.35)')))
                        : (emJanelaAntecipada ? (tema.isLight ? '#fffbeb' : 'rgba(120, 53, 15, 0.18)') : tema.card);
                    const labelEmBreve = daysUntilCard === 1
                        ? tUtils('Amanhã', 'Tomorrow')
                        : (daysUntilCard !== null && daysUntilCard > 1
                            ? fmtUtils('Em {d}d', 'In {d}d', { d: daysUntilCard })
                            : tUtils('Em breve', 'Upcoming'));
                    const statusBadge = isToday
                        ? `<span style="padding:1px 6px;border-radius:999px;font-size:9.5px;font-weight:700;background:${tema.isLight ? '#dcfce7' : 'rgba(34,197,94,0.2)'};color:${tema.isLight ? '#15803d' : '#86efac'};border:1px solid ${tema.isLight ? '#4ade80' : 'rgba(74,222,128,0.45)'};">${tUtils('HOJE', 'TODAY')}</span>`
                        : (isPast
                            ? `<span style="padding:1px 6px;border-radius:999px;font-size:9.5px;font-weight:600;background:${tema.surface};color:${tema.muted};border:1px solid ${tema.cardBorder};">${tUtils('Passou', 'Past')}</span>`
                            : `<span style="padding:1px 6px;border-radius:999px;font-size:9.5px;font-weight:${emJanelaAntecipada ? '700' : '600'};background:${emJanelaAntecipada ? (tema.isLight ? '#fef3c7' : 'rgba(245,158,11,0.22)') : tema.accentSoft};color:${emJanelaAntecipada ? (tema.isLight ? '#b45309' : '#fcd34d') : tema.accent};border:1px solid ${emJanelaAntecipada ? '#f59e0b' : tema.accent};">${emJanelaAntecipada ? '⏳ ' : ''}${labelEmBreve}</span>`);
                    const janelaTexto = hasFrank ? descreverJanelaStockholmMonitor(ev.dateIso, ev.dateStr) : '';
                    const dicasHojeCard = isToday ? obterDicasEventosDiaCalendario(ev) : [];
                    const dicasCardHtml = dicasHojeCard.map(d =>
                        `<div style="margin-top:4px;padding:4px 7px;border-radius:6px;background:${tema.isLight ? (hasFrank ? '#fffbeb' : (hasSpouse ? '#fdf2f8' : '#f0f9ff')) : (hasFrank ? 'rgba(245,158,11,0.14)' : (hasSpouse ? 'rgba(244,114,182,0.14)' : 'rgba(56,189,248,0.14)'))};border:1px solid ${tema.isLight ? (hasFrank ? '#fbbf24' : (hasSpouse ? '#f472b6' : '#38bdf8')) : (hasFrank ? 'rgba(251,191,36,0.38)' : (hasSpouse ? 'rgba(244,114,182,0.38)' : 'rgba(56,189,248,0.38)'))};color:${tema.isLight ? (hasFrank ? '#78350f' : (hasSpouse ? '#831843' : '#0c4a6e')) : (hasFrank ? '#fde68a' : (hasSpouse ? '#fbcfe8' : '#bae6fd'))};font-size:10.5px;line-height:1.35;">${d.icon} ${escaparHtml(d.text)}</div>`
                    ).join('');
                    const iconeCard = hasFrank ? '🏛️ ' : (hasSpouse ? '🎂 ' : '🎉 ');

                    return `<div style="padding:7px 9px;border-radius:8px;background:${bgCard};border:1px solid ${borderCard};opacity:${isPast ? '0.72' : '1'};">
                        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;">
                            <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
                                <span style="padding:1px 6px;border-radius:5px;font-size:10px;font-weight:700;background:${tema.surface};color:${tema.text};border:1px solid ${tema.cardBorder};">${escaparHtml(fmtUtils('Dia {d}', 'Day {d}', { d: ev.day }))}</span>
                                <span style="font-size:10.5px;font-weight:600;color:${tema.muted};">${escaparHtml(ev.dateStr)}${weekdayClean ? ` · ${escaparHtml(weekdayClean)}` : ''}</span>
                            </div>
                            ${statusBadge}
                        </div>
                        <div style="margin-top:4px;font-size:11.5px;font-weight:700;color:${tema.text};">
                            ${iconeCard}${escaparHtml(nomesStr)}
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

            conteudoScrollHtml = `${headerCalHtml}${calItemsHtml}<div style="font-size:10px;color:${tema.muted};text-align:center;padding:2px 4px;">${escaparHtml(tUtils('Datas importantes do jogo + Dia de Frank (dia 27) + aniversário dos cônjuges/noivos(as) de todos os personagens.', 'Important game dates + Frank\'s Day (day 27) + spouse/fiancé(e) birthdays of all characters.'))}</div>`;
        }

        const todayBannerMonitorHtml = (() => {
            if (filtroAtivo === 'calendar') return '';
            const mostrarAnivMonitor = cfgMonRender.birthdayDisplayMode !== 'character';
            const evHojeMonitor = filtrarEventoCalendarioPorAniversario(calResumo?.todayEvent, mostrarAnivMonitor);
            const alertasEarlyMonitor = filtrarAlertasAntecipadosPorAniversario(calEarlyAtivo?.alerts || [], mostrarAnivMonitor);
            const parts = [];
            if (evHojeMonitor?.items?.length) {
                const ev = evHojeMonitor;
                const temF = ev.items.some(it => it.isFrankDay);
                const temS = ev.items.some(it => it.isSpouseBirthday);
                const estCal = corAlerta(temF ? 'warn' : 'info', tema.isLight);
                const titulo = ev.items.map(obterNomeItemCalendario).join(', ');
                const janela = temF ? descreverJanelaStockholmMonitor(ev.dateIso, ev.dateStr) : '';
                const dicasHojeMon = obterDicasEventosDiaCalendario(ev);
                const dicasMonHtml = dicasHojeMon.map(d => `<div>${d.icon} ${escaparHtml(d.text)}</div>`).join('');
                parts.push(`<div style="padding:5px 8px;border-radius:6px;background:${estCal.bg};border:1px solid ${estCal.border};color:${estCal.color};font-size:10.5px;line-height:1.35;">
                    <strong>${temF ? '🏛️' : (temS ? '🎂' : '📅')} ${escaparHtml(fmtUtils('Hoje (Dia {d}): {titulo}', 'Today (Day {d}): {titulo}', { d: ev.day, titulo }))}</strong>
                    ${janela ? `<div style="font-size:10px;opacity:0.92;">🕐 ${escaparHtml(janela)}</div>` : ''}
                    ${dicasMonHtml}
                </div>`);
            }
            if (alertasEarlyMonitor.length) {
                const estEarly = corAlerta('warn', tema.isLight);
                const linhas = alertasEarlyMonitor.map(e => {
                    const infoEv = formatarTextoAntecipadoCalendario(e, true, true);
                    if (infoEv.spFrases && infoEv.spFrases.length > 0) {
                        const itensHtml = infoEv.spFrases.map(fr =>
                            `<div>🎂 <strong>${escaparHtml(infoEv.faltaTxt)}</strong> (Dia ${e.day}) ${escaparHtml(fr)}</div>`
                        );
                        if (infoEv.outrosNomes) {
                            itensHtml.push(`<div>⏳ <strong>${escaparHtml(infoEv.faltaTxt)}</strong> (Dia ${e.day}): ${escaparHtml(infoEv.outrosNomes)}</div>`);
                        }
                        return itensHtml.join('');
                    }
                    const ic = e.isFrankDay ? '🏛️' : (e.isSpouseBirthday ? '🎂' : '⏳');
                    const sep = infoEv.temSpouseCompleto ? ' ' : ': ';
                    return `<div>${ic} <strong>${escaparHtml(infoEv.faltaTxt)}</strong> (Dia ${e.day})${sep}${escaparHtml(infoEv.corpo)}</div>`;
                }).join('');
                parts.push(`<div style="padding:5px 8px;border-radius:6px;background:${estEarly.bg};border:1px solid ${estEarly.border};color:${estEarly.color};font-size:10.5px;line-height:1.35;">
                    <strong>⏳ ${escaparHtml(tUtils('Em breve no Calendário:', 'Upcoming on Calendar:'))}</strong>
                    ${linhas}
                </div>`);
            }
            return parts.join('');
        })();

        const cfgPanelHtml = mostrarConfig ? `
            <div id="pm-monitor-cfg-panel" style="padding:8px 9px;border-radius:8px;background:${tema.surface};border:1px solid ${tema.border};display:flex;flex-direction:column;gap:6px;font-size:10.5px;">
                <div style="display:flex;align-items:center;justify-content:space-between;">
                    <strong style="color:${tema.text};">⚙️ ${escaparHtml(tUtils('Configurações do Monitor', 'Monitor Settings'))}</strong>
                    ${cfgMonRender.autoScanEnabled ? `<span style="font-size:9.5px;font-weight:700;color:${tema.accent};">⏱️ ${cfgMonRender.autoScanIntervalMin} min</span>` : ''}
                </div>
                <label style="display:flex;align-items:center;justify-content:space-between;gap:6px;cursor:pointer;">
                    <span>🔄 ${escaparHtml(tUtils('Auto-varredura agendada', 'Scheduled auto-scan'))}</span>
                    <input type="checkbox" id="pm-mon-cfg-autoscan" ${cfgMonRender.autoScanEnabled ? 'checked' : ''} style="accent-color:${tema.accent};">
                </label>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
                    <label style="display:flex;flex-direction:column;gap:2px;">
                        <span style="color:${tema.muted};font-size:10px;">${escaparHtml(tUtils('Intervalo (min)', 'Interval (min)'))}</span>
                        <input type="number" id="pm-mon-cfg-interval" min="5" max="1440" value="${cfgMonRender.autoScanIntervalMin}" style="width:100%;padding:3px 6px;border-radius:5px;border:1px solid ${tema.border};background:${tema.inputBg};color:${tema.text};font-size:11px;">
                    </label>
                    <label style="display:flex;flex-direction:column;gap:2px;">
                        <span style="color:${tema.muted};font-size:10px;">${escaparHtml(tUtils('Aviso prévio calendário (dias)', 'Early calendar alert (days)'))}</span>
                        <input type="number" id="pm-mon-cfg-early" min="0" max="15" value="${cfgMonRender.earlyAlertDays}" style="width:100%;padding:3px 6px;border-radius:5px;border:1px solid ${tema.border};background:${tema.inputBg};color:${tema.text};font-size:11px;">
                    </label>
                </div>
                <label style="display:flex;flex-direction:column;gap:2px;">
                    <span style="color:${tema.muted};font-size:10px;">🎂 ${escaparHtml(tUtils('Exibição das mensagens de aniversário', 'Birthday messages display'))}</span>
                    <select id="pm-mon-cfg-bday-mode" style="width:100%;padding:3px 6px;border-radius:5px;border:1px solid ${tema.border};background:${tema.inputBg};color:${tema.text};font-size:10.5px;color-scheme:${tema.isLight ? 'light' : 'dark'};">
                        <option value="character" style="background:${tema.inputBg};color:${tema.text};" ${cfgMonRender.birthdayDisplayMode === 'character' ? 'selected' : ''}>${escaparHtml(tUtils('Somente na página do personagem', 'Character page only'))}</option>
                        <option value="both" style="background:${tema.inputBg};color:${tema.text};" ${cfgMonRender.birthdayDisplayMode === 'both' ? 'selected' : ''}>${escaparHtml(tUtils('Página do personagem e Monitor', 'Character page and Monitor'))}</option>
                        <option value="monitor" style="background:${tema.inputBg};color:${tema.text};" ${cfgMonRender.birthdayDisplayMode === 'monitor' ? 'selected' : ''}>${escaparHtml(tUtils('Somente no Monitor', 'Monitor only'))}</option>
                    </select>
                </label>
                <div style="border-top:1px dashed ${tema.cardBorder};padding-top:5px;display:flex;flex-direction:column;gap:5px;">
                    <label style="display:flex;align-items:center;justify-content:space-between;gap:6px;cursor:pointer;">
                        <span>📢 ${escaparHtml(tUtils('Notificações via Telegram', 'Telegram notifications'))}</span>
                        <input type="checkbox" id="pm-mon-cfg-tg-en" ${cfgMonRender.telegramEnabled ? 'checked' : ''} style="accent-color:${tema.accent};">
                    </label>
                    <div style="display:grid;grid-template-columns:1fr 1fr;gap:5px;">
                        <input type="password" id="pm-mon-cfg-tg-token" placeholder="Bot Token" value="${escaparHtml(cfgMonRender.telegramBotToken)}" style="width:100%;padding:3px 6px;border-radius:5px;border:1px solid ${tema.border};background:${tema.inputBg};color:${tema.text};font-size:10.5px;">
                        <input type="text" id="pm-mon-cfg-tg-chat" placeholder="Chat ID" value="${escaparHtml(cfgMonRender.telegramChatId)}" style="width:100%;padding:3px 6px;border-radius:5px;border:1px solid ${tema.border};background:${tema.inputBg};color:${tema.text};font-size:10.5px;">
                    </div>
                    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:10px;">
                        <label style="display:inline-flex;align-items:center;gap:4px;cursor:pointer;"><input type="checkbox" id="pm-mon-cfg-tg-alerts" ${cfgMonRender.telegramNotifyAlerts ? 'checked' : ''}> ${escaparHtml(tUtils('Alertas de chars', 'Char alerts'))}</label>
                        <label style="display:inline-flex;align-items:center;gap:4px;cursor:pointer;"><input type="checkbox" id="pm-mon-cfg-tg-cal" ${cfgMonRender.telegramNotifyCalendar ? 'checked' : ''}> ${escaparHtml(tUtils('Calendário', 'Calendar'))}</label>
                        <span style="margin-left:auto;font-size:9.5px;color:${tema.muted};">${escaparHtml(tUtils('Envio: 1x/dia por aviso', 'Limit: 1x/day per alert'))}</span>
                    </div>
                    <div style="display:flex;align-items:center;gap:6px;">
                        <button type="button" id="pm-mon-cfg-tg-test" style="padding:3px 8px;border-radius:5px;font-size:10.5px;font-weight:700;cursor:pointer;${btnSecCss}">📨 ${escaparHtml(tUtils('Testar Telegram', 'Test Telegram'))}</button>
                        <span id="pm-mon-cfg-tg-status" style="font-size:10px;color:${tgTesteFeedback.ok ? (tema.isLight ? '#15803d' : '#86efac') : (tema.isLight ? '#b91c1c' : '#fca5a5')};">${escaparHtml(tgTesteFeedback.texto)}</span>
                    </div>
                    ${(!cfgMonRender.telegramEnabled && cfgMonRender.telegramBotToken && cfgMonRender.telegramChatId)
                        ? `<div style="font-size:10px;color:${tema.isLight ? '#b45309' : '#fcd34d'};">⚠️ ${escaparHtml(tUtils('Marque "Notificações via Telegram" acima para ativar o envio nas varreduras.', 'Check "Telegram notifications" above to enable sending on scans.'))}</div>`
                        : ''}
                </div>
            </div>
        ` : '';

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
                ${tgAutoFeedback?.texto ? `<div id="pm-monitor-tg-auto-status" style="font-size:10px;color:${tgAutoFeedback.ok ? (tema.isLight ? '#15803d' : '#86efac') : (tema.isLight ? '#b91c1c' : '#fca5a5')};">📢 ${escaparHtml(tgAutoFeedback.texto)}</div>` : ''}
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
                    <button id="pm-monitor-btn-cfg" type="button" title="${escaparHtml(tUtils('Auto-varredura & Telegram', 'Auto-scan & Telegram'))}" style="padding:4px 7px;border-radius:6px;font-size:10px;font-weight:700;cursor:pointer;flex-shrink:0;${mostrarConfig ? btnPrimaryCss : btnSecCss}">
                        ⚙️
                    </button>
                </div>
                ${cfgPanelHtml}
            </div>
            <div class="pmm-scroll" style="display:flex;flex-direction:column;gap:6px;overflow-y:auto;max-height:55vh;padding-right:2px;">
                ${conteudoScrollHtml}
            </div>
        `;

        const btnPrevYear = body.querySelector('#pm-monitor-cal-prev-year');
        if (btnPrevYear) {
            btnPrevYear.onclick = () => {
                calSelectedYear = Math.max(1, (effectiveViewYear || baseGameYear || 1) - 1);
                renderizarMonitor();
            };
        }
        const btnNextYear = body.querySelector('#pm-monitor-cal-next-year');
        if (btnNextYear) {
            btnNextYear.onclick = () => {
                calSelectedYear = (effectiveViewYear || baseGameYear || 1) + 1;
                renderizarMonitor();
            };
        }
        const btnCurYear = body.querySelector('#pm-monitor-cal-cur-year');
        if (btnCurYear) {
            btnCurYear.onclick = () => {
                calSelectedYear = baseGameYear || null;
                renderizarMonitor();
            };
        }
        const btnCalRefresh = body.querySelector('#pm-monitor-cal-refresh');
        if (btnCalRefresh) {
            btnCalRefresh.onclick = () => {
                descobrirEBuscarCalendario(true);
                sincronizarConjugeAtivoBackground(true);
            };
        }
        const btnCalendar = body.querySelector('#pm-monitor-flt-calendar');
        if (btnCalendar) {
            btnCalendar.onclick = () => {
                filtroAtivo = 'calendar';
                renderizarMonitor();
            };
        }
        const btnCfgMon = body.querySelector('#pm-monitor-btn-cfg');
        if (btnCfgMon) {
            btnCfgMon.onclick = () => {
                mostrarConfig = !mostrarConfig;
                renderizarMonitor();
            };
        }
        const salvarCfgPanel = (rerender = false) => {
            const elAuto = body.querySelector('#pm-mon-cfg-autoscan');
            const elInt = body.querySelector('#pm-mon-cfg-interval');
            const elEarly = body.querySelector('#pm-mon-cfg-early');
            const elBdayMode = body.querySelector('#pm-mon-cfg-bday-mode');
            const elTgEn = body.querySelector('#pm-mon-cfg-tg-en');
            const elTgTok = body.querySelector('#pm-mon-cfg-tg-token');
            const elTgChat = body.querySelector('#pm-mon-cfg-tg-chat');
            const elTgAl = body.querySelector('#pm-mon-cfg-tg-alerts');
            const elTgCal = body.querySelector('#pm-mon-cfg-tg-cal');
            const elTgGap = body.querySelector('#pm-mon-cfg-tg-gap');
            salvarConfigMonitor({
                autoScanEnabled: Boolean(elAuto?.checked),
                autoScanIntervalMin: parseInt(elInt?.value || '30', 10) || 30,
                earlyAlertDays: elEarly ? parseInt(elEarly.value || '0', 10) : 2,
                birthdayDisplayMode: normalizarModoExibicaoAniversario(elBdayMode?.value),
                telegramEnabled: Boolean(elTgEn?.checked),
                telegramBotToken: String(elTgTok?.value || '').trim(),
                telegramChatId: String(elTgChat?.value || '').trim(),
                telegramNotifyAlerts: Boolean(elTgAl?.checked),
                telegramNotifyCalendar: Boolean(elTgCal?.checked),
                telegramMinGapMin: parseInt(elTgGap?.value || '30', 10) || 30
            });
            renderizarAvisoCalendarioNoJogo();
            if (rerender) renderizarMonitor();
        };
        if (mostrarConfig) {
            ['#pm-mon-cfg-autoscan', '#pm-mon-cfg-interval', '#pm-mon-cfg-early', '#pm-mon-cfg-bday-mode', '#pm-mon-cfg-tg-en', '#pm-mon-cfg-tg-token', '#pm-mon-cfg-tg-chat', '#pm-mon-cfg-tg-alerts', '#pm-mon-cfg-tg-cal', '#pm-mon-cfg-tg-gap'].forEach(sel => {
                const el = body.querySelector(sel);
                if (!el) return;
                el.onchange = () => salvarCfgPanel(sel === '#pm-mon-cfg-early' || sel === '#pm-mon-cfg-bday-mode' || sel === '#pm-mon-cfg-autoscan' || sel === '#pm-mon-cfg-interval' || sel === '#pm-mon-cfg-tg-en');
                if (sel === '#pm-mon-cfg-tg-token' || sel === '#pm-mon-cfg-tg-chat' || sel === '#pm-mon-cfg-interval' || sel === '#pm-mon-cfg-early' || sel === '#pm-mon-cfg-tg-gap') {
                    el.oninput = () => salvarCfgPanel(false);
                }
            });
            const btnTgTest = body.querySelector('#pm-mon-cfg-tg-test');
            if (btnTgTest) {
                btnTgTest.onclick = async () => {
                    salvarCfgPanel(false);
                    const c = lerConfigMonitor();
                    tgTesteFeedback = { texto: tUtils('Enviando...', 'Sending...'), ok: true };
                    renderizarMonitor();
                    try {
                        await enviarMensagemTelegramMonitor(
                            c.telegramBotToken,
                            c.telegramChatId,
                            `✅ <b>Popmundo Utils · Monitor</b>\n${escaparHtml(tUtils('Teste de conexão Telegram realizado com sucesso!', 'Telegram connection test succeeded!'))}`
                        );
                        tgTesteFeedback = { texto: tUtils('Enviado com sucesso!', 'Sent successfully!'), ok: true };
                    } catch (err) {
                        tgTesteFeedback = { texto: err?.message || tUtils('Falha ao enviar.', 'Send failed.'), ok: false };
                    }
                    renderizarMonitor();
                };
            }
        }

        const btnRefresh = body.querySelector('#pm-monitor-btn-refresh');
        if (btnRefresh) {
            btnRefresh.onclick = () => {
                if (emVarredura) {
                    cancelarSolicitado = true;
                    atualizarProgresso(tUtils('Cancelando e restaurando personagem...', 'Cancelling and restoring character...'));
                } else {
                    if (mostrarConfig) salvarCfgPanel(false);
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
                                const cacheSomaBate = typeof c.messagesCount === 'number' &&
                                    typeof c.notificationsCount === 'number' &&
                                    typeof ov.badgeTotal === 'number' &&
                                    (c.messagesCount + c.notificationsCount) === ov.badgeTotal;
                                const msgVal = typeof ov.messagesCount === 'number'
                                    ? ov.messagesCount
                                    : (cacheSomaBate ? c.messagesCount : null);
                                const notifVal = typeof ov.messagesCount === 'number'
                                    ? ov.notificationsCount
                                    : (cacheSomaBate ? c.notificationsCount : (typeof ov.notificationsCount === 'number' ? ov.notificationsCount : c.notificationsCount));
                                const base = {
                                    ...c,
                                    id: ov.id || c.id,
                                    name: nome,
                                    mood: ov.mood !== null ? ov.mood : c.mood,
                                    health: ov.health !== null ? ov.health : c.health,
                                    focusFree: ov.focusFree || c.focusFree,
                                    focusCareer: ov.focusCareer || c.focusCareer,
                                    xp: typeof ov.xp === 'number' ? ov.xp : c.xp,
                                    city: ov.city || c.city,
                                    cash: ov.cash || c.cash,
                                    messagesCount: msgVal,
                                    notificationsCount: notifVal,
                                    isCurrent: true
                                };
                                const diaryStub = { alerts: (c.alerts || []).filter(a => a.type !== 'health_low' && a.type !== 'mood_low' && a.type !== 'bh_ready' && a.type !== 'spouse_birthday') };
                                base.alerts = montarAlertasCompletosPersonagem(base, diaryStub, c.bhStatus || null, c.spouse || null);
                                return base;
                            });
                            salvarSnapshot({ ...snap, chars: updated });
                            renderizarMonitor();
                            const temPopupPopuladoLive = Boolean(document.querySelector('#top-menu-notifications-list .notification-item'));
                            if (ov.messagesCount === null || !temPopupPopuladoLive) {
                                resolverSplitNotificacoesPersonagem(ov, !temPopupPopuladoLive).then(ovSplit => {
                                    if (typeof ovSplit.messagesCount !== 'number') return;
                                    const s2 = carregarSnapshot();
                                    if (!s2 || !Array.isArray(s2.chars)) return;
                                    const u2 = s2.chars.map(ch => (ch.id === (ov.id || ch.id) && ch.isCurrent)
                                        ? { ...ch, messagesCount: ovSplit.messagesCount, notificationsCount: ovSplit.notificationsCount }
                                        : ch
                                    );
                                    salvarSnapshot({ ...s2, chars: u2 });
                                    renderizarMonitor();
                                }).catch(() => {});
                            }
                        }
                    }
                }
            }
        }
        const topNotifListEl = document.getElementById('top-menu-notifications-list');
        const topNotifNumEl = document.getElementById('top-menu-notifications-num');
        const aplicarSplitAtual = (messagesCount, notificationsCount) => {
            if (typeof messagesCount !== 'number' || typeof notificationsCount !== 'number') return;
            const sNow = carregarSnapshot();
            if (!sNow || !Array.isArray(sNow.chars)) return;
            let mudou = false;
            const uNow = sNow.chars.map(ch => {
                if (!ch.isCurrent) return ch;
                if (ch.messagesCount === messagesCount && ch.notificationsCount === notificationsCount) return ch;
                mudou = true;
                return { ...ch, messagesCount, notificationsCount };
            });
            if (mudou) {
                salvarSnapshot({ ...sNow, chars: uNow });
                renderizarMonitor();
            }
        };
        const sincronizarNotifAoVivo = () => {
            if (!estaAberto() || emVarredura) return;
            const live = extrairNotificacoesTopoMonitor(document);
            const temPopupPopuladoLive = Boolean(document.querySelector('#top-menu-notifications-list .notification-item'));
            if ((temPopupPopuladoLive || live.badgeTotal === 0) && typeof live.messagesCount === 'number' && typeof live.notificationsCount === 'number') {
                aplicarSplitAtual(live.messagesCount, live.notificationsCount);
            } else {
                resolverSplitNotificacoesPersonagem(live, true).then(ovSplit => {
                    aplicarSplitAtual(ovSplit?.messagesCount, ovSplit?.notificationsCount);
                }).catch(() => {});
            }
        };
        let syncTimerObs = null;
        const agendarSyncObs = () => {
            if (syncTimerObs) clearTimeout(syncTimerObs);
            syncTimerObs = setTimeout(sincronizarNotifAoVivo, 120);
        };
        if (topNotifListEl && !topNotifListEl.dataset.pmMonitorNotifObs) {
            topNotifListEl.dataset.pmMonitorNotifObs = '1';
            const obsList = new MutationObserver(agendarSyncObs);
            obsList.observe(topNotifListEl, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class', 'hidden'] });
        }
        if (topNotifNumEl && !topNotifNumEl.dataset.pmMonitorNotifNumObs) {
            topNotifNumEl.dataset.pmMonitorNotifNumObs = '1';
            const obsNum = new MutationObserver(agendarSyncObs);
            obsNum.observe(topNotifNumEl, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['style', 'class', 'hidden'] });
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
        if (document.getElementById(MONITOR_SCAN_BANNER_ID)) {
            const b = document.getElementById(MONITOR_SCAN_BANNER_ID);
            if (b && b.parentNode) b.parentNode.removeChild(b);
            renderizarBannerVarreduraNoJogo();
        }
        if (document.getElementById(MONITOR_AUTOSCAN_PROMPT_ID)) {
            removerBannerPromptAutoVarredura();
            renderizarBannerPromptAutoVarreduraNoJogo();
        }
        if (document.getElementById(CALENDAR_BANNER_ID)) renderizarAvisoCalendarioNoJogo();
        if (estaAberto()) renderizarMonitor();
    }

    function setIdioma() {
        if (document.getElementById(MONITOR_SCAN_BANNER_ID)) renderizarBannerVarreduraNoJogo();
        if (document.getElementById(MONITOR_AUTOSCAN_PROMPT_ID)) {
            removerBannerPromptAutoVarredura();
            renderizarBannerPromptAutoVarreduraNoJogo();
        }
        if (document.getElementById(CALENDAR_BANNER_ID)) renderizarAvisoCalendarioNoJogo();
        if (estaAberto()) renderizarMonitor();
    }

    function atualizarCalendarioAoMudarDia() {
        if (estaNaTelaLoginOuSemCharAtivo(document)) {
            return;
        }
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
        registrarProvedorBackup('monitor-config', {
            exportData: () => lerConfigMonitor(),
            importData: (dados) => {
                if (dados && typeof dados === 'object') {
                    salvarConfigMonitor(dados);
                    renderizarAvisoCalendarioNoJogo();
                    if (estaAberto()) renderizarMonitor();
                }
            }
        });
        const pathBoot = String((typeof location !== 'undefined' && location.pathname) || '');
        const emRotaAuthOuEscolha = /\/(?:login|default|portal|register|choosecharacter)\.aspx|\/choosecharacter\b|\/login\b/i.test(pathBoot)
            || Boolean(document.querySelector?.('input[type="password"]'));
        const semCharAtivo = emRotaAuthOuEscolha || estaNaTelaLoginOuSemCharAtivo(document);
        if (!semCharAtivo) {
            capturarFamiliaPassivaSeNaPagina();
        }
        restaurarSeAberto({ tema: obterTema() });
        if (!emRotaAuthOuEscolha) {
            renderizarAvisoCalendarioNoJogo();
        }
        if (!semCharAtivo) {
            descobrirEBuscarCalendario(false);
            sincronizarConjugeAtivoBackground(false);
        }
        const bootTimer = setTimeout(verificarAutoVarreduraAgendada, AUTO_SCAN_BOOT_DELAY_MS);
        if (bootTimer && typeof bootTimer.unref === 'function') bootTimer.unref();
        if (!calendarHooksInstalled && typeof document !== 'undefined') {
            calendarHooksInstalled = true;
            if (typeof document.addEventListener === 'function') {
                document.addEventListener('visibilitychange', () => {
                    if (!document.hidden) {
                        atualizarCalendarioAoMudarDia();
                        verificarAutoVarreduraAgendada();
                    }
                });
            }
            if (typeof setInterval === 'function' && typeof fetch === 'function') {
                const t = setInterval(() => {
                    if (typeof document !== 'undefined' && document.body) {
                        atualizarCalendarioAoMudarDia();
                        verificarAutoVarreduraAgendada();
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
        verificarAutoVarredura: verificarAutoVarreduraAgendada,
        setTema,
        setIdioma
    };
})();
