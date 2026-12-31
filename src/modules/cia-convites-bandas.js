import { obterIdiomaUtils, tUtils } from '../core/i18n.js';
import { fetchComFilaGlobal } from '../core/request-queue.js';

// =========================================================================
// MÓDULO ISOLADO: Cia - Convites para Bandas
// =========================================================================
  const FRAME_NAME =
    "pm-unified-invites-frame-v3";

  const IS_TOOL_FRAME =
    window.self !== window.top &&
    window.name === FRAME_NAME;

  const IS_INVITE_PAGE =
    /\/World\/Popmundo\.aspx\/Artist\/InviteArtist\/\d+/i.test(
      location.pathname
    );

  const IDS = {
    day:
      "ctl00_cphLeftColumn_ctl01_ddlDay",

    hours:
      "ctl00_cphLeftColumn_ctl01_ddlHours",

    venues:
      "ctl00_cphLeftColumn_ctl01_ddlVenues",

    invite:
      "ctl00_cphLeftColumn_ctl01_btnInvite",

    rider:
      "ctl00_cphLeftColumn_ctl01_txtRider",

    ticket:
      "ctl00_cphLeftColumn_ctl01_txtTicketPrice",

    artistCut:
      "ctl00_cphLeftColumn_ctl01_txtArtistCut"
  };

  const KEYS = {
    hidden:
      "pm_unified_invites_hidden_v3",

    tab:
      "pm_unified_invites_tab_v3",

    quickText:
      "pm_unified_invites_quick_text_v3",

    quickArtist:
      "pm_unified_invites_quick_artist_v3",

    googleSheetUrl:
      "pm_unified_invites_google_sheet_url_v3",

    googleSheetTab:
      "pm_unified_invites_google_sheet_tab_v3",

    year:
      "pm_unified_invites_year_v3",

    time:
      "pm_unified_invites_time_v3",

    ticketOverride:
      "pm_unified_invites_ticket_override_v3",

    riderOverride:
      "pm_unified_invites_rider_override_v3",

    artistCutOverride:
      "pm_unified_invites_artist_cut_override_v3",

    prefixText:
      "pm_unified_invites_prefix_text_v3",

    prefixState:
      "pm_unified_invites_prefix_state_v3",

    queue:
      "pm_tour_invite_batches_v5",

    report:
      "pm_unified_invites_report_v3",

    visibleRun:
      "pm_tour_invite_visible_run_v5",

    language:
      "pm_unified_invites_language_v4",

    tourProfiles:
      "pm_unified_invites_tour_profiles_v4",

    profileSources:
      "pm_unified_invites_profile_sources_v4",

    savedRoutes:
      "pm_unified_invites_saved_routes_v41",

    selectedSavedRoute:
      "pm_unified_invites_selected_saved_route_v41",

    selectedProfile:
      "pm_unified_invites_selected_profile_v4",

    queueHelpOpen:
      "pm_unified_invites_queue_help_open_v4",

    queueSavedAt:
      "pm_tour_invite_queue_saved_at_v5",

    hardStop:
      "pm_tour_invite_hard_stop_v5",

    quickArtistOpen:
      "pm_tour_invite_quick_artist_open_v51",

    quickRouteOpen:
      "pm_tour_invite_quick_route_open_v51",

    settingsNetworksOpen:
      "pm_tour_invite_settings_networks_open_v52",

    settingsProfilesOpen:
      "pm_tour_invite_settings_profiles_open_v52",

    settingsRoutesOpen:
      "pm_tour_invite_settings_routes_open_v52",

    pauseRequested:
      "pm_tour_invite_pause_requested_v51"
  };

  const THEME = {
    panel:
      "#181b22",

    header:
      "#232732",

    border:
      "#343c50",

    panelBorder:
      "#3c4459",

    text:
      "#f1f5f9",

    subtext:
      "#94a3b8",

    accent:
      "#38bdf8",

    start:
      "linear-gradient(135deg,#2d8a68,#226f53)",

    stop:
      "linear-gradient(135deg,#c94a5a,#a63544)",

    secondary:
      "linear-gradient(135deg,#4b5d7a,#3a4962)",

    tabActive:
      "linear-gradient(135deg,#3b82f6,#2563eb)",

    tabInactive:
      "rgba(255,255,255,.06)",

    input:
      "#11141b",

    card:
      "rgba(255,255,255,.045)",

    shadow:
      "0 12px 28px rgba(0,0,0,.55)",

    font:
      '"Segoe UI",system-ui,-apple-system,Arial,sans-serif'
  };

  // No club networks are bundled with the public script.
  // Auto-detects network prefixes from the page's venue list when empty, or saves user input in Settings.
  const DEFAULT_PREFIXES = [];

  // Minimum interval between navigation, postback and verification requests (replaces Suite rate limiter cleanly)
  const SAFE_POSTBACK_DELAY_MS = 750;
  let lastRequestSlotAt = 0;

  async function waitForRequestSlot(minGapMs = SAFE_POSTBACK_DELAY_MS) {
    const waitMs = Math.max(0, lastRequestSlotAt + minGapMs - Date.now());
    if (waitMs > 0) {
      await sleep(waitMs);
    }
    lastRequestSlotAt = Date.now();
  }

  const TIMES = [
    "12:00",
    "14:00",
    "16:00",
    "18:00",
    "20:00",
    "22:00"
  ];

  // Randomised pacing BETWEEN completed invitation attempts.
  // Normal gap: 1–3 seconds.
  // 10% of gaps receive an additional 5–15 second pause.
  // Confirmation/verification timeouts remain separate and unchanged.
  const RANDOM_INVITE_DELAY = Object.freeze({
    minMs: 1000,
    maxMs: 3000,
    longPauseChance: 0.10,
    longPauseMinMs: 5000,
    longPauseMaxMs: 15000
  });

  function getRandomInviteDelayMs() {
    const base =
      RANDOM_INVITE_DELAY.minMs +
      Math.random() *
      (
        RANDOM_INVITE_DELAY.maxMs -
        RANDOM_INVITE_DELAY.minMs
      );

    if (
      Math.random() <
      RANDOM_INVITE_DELAY.longPauseChance
    ) {
      return Math.round(
        base +
        RANDOM_INVITE_DELAY.longPauseMinMs +
        Math.random() *
        (
          RANDOM_INVITE_DELAY.longPauseMaxMs -
          RANDOM_INVITE_DELAY.longPauseMinMs
        )
      );
    }

    return Math.round(base);
  }

  const TIME_PAIRS = {
    "12:00": "20:00",
    "20:00": "12:00",
    "14:00": "22:00",
    "22:00": "14:00"
  };

  const GENRE_TAGS = Object.freeze([
    "HH",
    "ROCK",
    "PR",
    "AM",
    "HM",
    "CLA",
    "LM",
    "MR",
    "POP",
    "FLA",
    "CW",
    "REG",
    "JAZ",
    "RB",
    "ELE",
    "WM",
    "BLU"
  ]);

  const GENRE_CODES = {
    "hh": "HH",
    "hip": "HH",
    "hip hop": "HH",
    "rock": "ROCK",
    "roc": "ROCK",
    "pr": "PR",
    "pun": "PR",
    "punk rock": "PR",
    "am": "AM",
    "afr": "AM",
    "african music": "AM",
    "musica africana": "AM",
    "hm": "HM",
    "heavy metal": "HM",
    "cla": "CLA",
    "classical": "CLA",
    "classical music": "CLA",
    "musica classica": "CLA",
    "lm": "LM",
    "lat": "LM",
    "latin music": "LM",
    "musica latina": "LM",
    "mr": "MR",
    "mro": "MR",
    "modern rock": "MR",
    "pop": "POP",
    "fla": "FLA",
    "flamenco": "FLA",
    "cw": "CW",
    "c w": "CW",
    "country western": "CW",
    "country and western": "CW",
    "reg": "REG",
    "reggae": "REG",
    "jaz": "JAZ",
    "jazz": "JAZ",
    "rb": "RB",
    "rnb": "RB",
    "r b": "RB",
    "r&b": "RB",
    "ele": "ELE",
    "electronica": "ELE",
    "eletronica": "ELE",
    "wm": "WM",
    "wor": "WM",
    "world music": "WM",
    "blu": "BLU",
    "blues": "BLU"
  };

  function pairedTime(value) {
    return TIME_PAIRS[normalizeTime(value, "")] || "";
  }

  function compactTime(value) {
    const normalized = normalizeTime(value, "");
    if (!normalized) return "";
    const [hour, minute] = normalized.split(":");
    return minute === "00" ? `${Number(hour)}h` : `${Number(hour)}h${minute}`;
  }

  function genreCodeFor(value) {
    const raw = String(value ?? "").trim().toUpperCase();
    if (!raw) return "";
    if (GENRE_TAGS.includes(raw)) return raw;
    return GENRE_CODES[normalize(value)] || "";
  }

  function sleep(milliseconds) {
    return new Promise(
      resolve =>
        setTimeout(
          resolve,
          Math.max(
            0,
            Number(milliseconds) || 0
          )
        )
    );
  }

  const LEVEL_TO_PRICE = {
    0: 5,
    1: 5,
    2: 6,
    3: 7,
    4: 8,
    5: 10,
    6: 12,
    7: 15,
    8: 18,
    9: 20,
    10: 25,
    11: 30,
    12: 36,
    13: 42,
    14: 48,
    15: 55,
    16: 60,
    17: 65,
    18: 70,
    19: 70,
    20: 75,
    21: 78
  };

  const CITIES = [
    {
      id: 8,
      name: "Amsterdam",
      aliases: ["AMS", "Amsterdã"]
    },

    {
      id: 35,
      name: "Ankara",
      aliases: ["ANK", "Ancara"]
    },

    {
      id: 61,
      name: "Antalya",
      aliases: ["ANT", "Antália"]
    },

    {
      id: 58,
      name: "Baku",
      aliases: ["BAK","Bakü", "Bacu"]
    },

    {
      id: 9,
      name: "Barcelona",
      aliases: ["BAR","BCN", "Barselona"]
    },

    {
      id: 36,
      name: "Belgrade",
      aliases: ["BEL", "Belgrad", "Belgrado" ]
    },

    {
      id: 7,
      name: "Berlin",
      aliases: ["BER","Berlim"]
    },

    {
      id: 33,
      name: "Brussels",
      aliases: ["BRU", "BRX", "BRUSSEL", "BRUSEL", "Bruxelles", "Bruxel", "Brüksel", "Bruxelas"]
    },

    {
      id: 46,
      name: "Bucharest",
      aliases: ["BUC", "Bükreş", "Bucareste"]
    },

    {
      id: 42,
      name: "Budapest",
      aliases: ["BUD", "Budapeşte", "Budapeste" ]
    },

    {
      id: 17,
      name: "Buenos Aires",
      aliases: ["BA", "BUE", "BUENOS"]
    },

    {
      id: 60,
      name: "Chicago",
      aliases: ["CHI", "Şikago"]
    },

    {
      id: 22,
      name: "Copenhagen",
      aliases: ["COP",  "CPH", "Kopenhag", "Copenhague", "Copenhaga"]
    },

    {
      id: 29,
      name: "Dubrovnik",
      aliases: ["DUB"]
    },

    {
      id: 27,
      name: "Glasgow",
      aliases: ["GLA"]
    },

    {
      id: 19,
      name: "Helsinki",
      aliases: ["HEL", "Helsinque", "Helsinquia"]
    },

    {
      id: 30,
      name: "Istanbul",
      aliases: ["IST", "İST", "ISTANBUL", "İSTANBUL", "İstanbul", "Istambul"]
    },

    {
      id: 47,
      name: "Izmir",
      aliases: [ "IZM","İZM", "IZMIR","İZMIR", "İZMİR", "Smyrna", "İzmir", "Esmirna"]
    },

    {
      id: 55,
      name: "Jakarta",
      aliases: ["JAK", "JKT", "CAK", "Cakarta", "Jacarta"]
    },

    {
      id: 51,
      name: "Johannesburg",
      aliases: ["JOH", "JH", "JNB", "Cohannesburg", "Joanesburgo"]
    },

    {
      id: 56,
      name: "Kyiv",
      aliases: ["KIE","KYV","Kiev"]
    },

    {
      id: 5,
      name: "London",
      aliases: ["LON","LDN", "Londra","Londres"]
    },

    {
      id: 14,
      name: "Los Angeles",
      aliases: ["LA", "LOS", "LAX"]
    },

    {
      id: 24,
      name: "Madrid",
      aliases: [ "MAD", "Madri"]
    },

    {
      id: 54,
      name: "Manila",
      aliases: ["MAN", "MNL"]
    },

    {
      id: 10,
      name: "Melbourne",
      aliases: ["MEL"]
    },

    {
      id: 32,
      name: "Mexico City",
      aliases: ["MEX", "CDM", "Mexico", "México", "Meksika", "Mexica", "CDMX", "Cidade do México", "Cuidad del Mexico"]
    },

    {
      id: 52,
      name: "Milan",
      aliases: ["MIL", "Milano", "Milão"]
    },

    {
      id: 38,
      name: "Montreal",
      aliases: ["MON","MTL"]
    },

    {
      id: 18,
      name: "Moscow",
      aliases: ["MOS", "Moskova", "Moscou", "Moscovo"]
    },

    {
      id: 11,
      name: "Nashville",
      aliases: ["NAS", "NSH", "Nash"]
    },

    {
      id: 6,
      name: "New York",
      aliases: ["NY", "NYC", "New York City", "Nova Iorque", "Nova York"]
    },

    {
      id: 20,
      name: "Paris",
      aliases: ["PAR"]
    },

    {
      id: 31,
      name: "Porto",
      aliases: ["POR"]
    },

    {
      id: 25,
      name: "Rio de Janeiro",
      aliases: ["RIO"]
    },

    {
      id: 23,
      name: "Rome",
      aliases: ["ROM","Roma"]
    },

    {
      id: 21,
      name: "São Paulo",
      aliases: ["SP", "SAO", "Sao Paulo", "SaoPaulo"]
    },

    {
      id: 49,
      name: "Sarajevo",
      aliases: ["SAR", "Saraybosna"]
    },

    {
      id: 50,
      name: "Seattle",
      aliases: ["SEA"]
    },

    {
      id: 45,
      name: "Shanghai",
      aliases: ["SHA", "XAN", "Şangay", "Xangai"]
    },

    {
      id: 39,
      name: "Singapore",
      aliases: [ "SIN", "Singapur", "Singapura", "Cingapura"]
    },

    {
      id: 53,
      name: "Sofia",
      aliases: ["SOF", "Sofya"]
    },

    {
      id: 1,
      name: "Stockholm",
      aliases: ["STO",  "Stokholm", "Stockhom", "Estocolmo"]
    },

    {
      id: 34,
      name: "Tallinn",
      aliases: ["TAL", "TLL", "Talin", "Talinn", "Tallin"]
    },

    {
      id: 62,
      name: "Tokyo",
      aliases: ["TOK", "TKY", "Tokio", "Tóquio"]
    },

    {
      id: 16,
      name: "Toronto",
      aliases: ["TOR"]
    },

    {
      id: 26,
      name: "Tromsø",
      aliases: ["TRO", "Tromso", "Tromsö" ]
    },

    {
      id: 28,
      name: "Vilnius",
      aliases: ["VIL"]
    },

    {
      id: 48,
      name: "Warsaw",
      aliases: ["WAR", "Varşova", "Varsóvia"]
    }
  ];

  const STORAGE_MISSING =
    "__PMUI_STORAGE_MISSING_4_2_0__";

  const nativeLocalStorage =
    window["localStorage"];

  const hasGMStorage =
    typeof GM_getValue === "function" &&
    typeof GM_setValue === "function" &&
    typeof GM_deleteValue === "function";

  function normaliseStoredRaw(value) {
    if (
      value === null ||
      value === undefined
    ) {
      return null;
    }

    if (
      typeof value === "string"
    ) {
      return value;
    }

    try {
      return JSON.stringify(value);
    } catch (_) {
      return String(value);
    }
  }

  function storageGetRaw(
    key,
    fallback = null
  ) {
    if (hasGMStorage) {
      try {
        const stored =
          GM_getValue(
            key,
            STORAGE_MISSING
          );

        if (
          stored !==
          STORAGE_MISSING
        ) {
          const raw =
            normaliseStoredRaw(
              stored
            );

          return raw === null
            ? fallback
            : raw;
        }
      } catch (_) {}
    }

    let localValue =
      null;

    try {
      localValue =
        nativeLocalStorage.getItem(
          key
        );
    } catch (_) {}

    if (
      localValue === null
    ) {
      return fallback;
    }

    // One-time migration from the current Popmundo server's localStorage
    // into Tampermonkey storage, which is shared by this userscript across
    // Popmundo servers and survives normal script updates.
    if (hasGMStorage) {
      try {
        GM_setValue(
          key,
          localValue
        );
      } catch (_) {}
    }

    return localValue;
  }

  function storageSetRaw(
    key,
    value
  ) {
    const raw =
      normaliseStoredRaw(
        value
      ) ?? "";

    if (hasGMStorage) {
      try {
        GM_setValue(
          key,
          raw
        );
      } catch (_) {}
    }

    // Keep a same-server mirror so existing storage events and older script
    // versions continue to work as a fallback.
    try {
      nativeLocalStorage.setItem(
        key,
        raw
      );
    } catch (_) {}
  }

  function storageRemove(key) {
    if (hasGMStorage) {
      try {
        GM_deleteValue(key);
      } catch (_) {}
    }

    try {
      nativeLocalStorage.removeItem(
        key
      );
    } catch (_) {}
  }

  function safeJson(
    value,
    fallback
  ) {
    if (
      value !== null &&
      typeof value === "object"
    ) {
      return value;
    }

    try {
      return JSON.parse(
        value
      );
    } catch {
      return fallback;
    }
  }

  function readJson(
    key,
    fallback
  ) {
    // 5.5: a missing or "null" value gives the fallback (a fresh install crashed in getPrefixState).
    const value = safeJson(
      storageGetRaw(
        key,
        null
      ),
      fallback
    );
    return value === null || value === undefined ? fallback : value;
  }

  function writeJson(
    key,
    value
  ) {
    storageSetRaw(
      key,
      JSON.stringify(
        value
      )
    );
  }

  function escapeHtml(value) {
    return String(
      value ??
      ""
    ).replace(
      /[&<>"']/g,
      character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
      })[character]
    );
  }

  function normalize(value) {
    let text =
      String(
        value ||
        ""
      )
        .trim()
        .replace(
          /İ/g,
          "I"
        )
        .replace(
          /ı/g,
          "i"
        )
        .toLowerCase();

    try {
      text =
        text
          .normalize(
            "NFD"
          )
          .replace(
            /[\u0300-\u036f]/g,
            ""
          );
    } catch {}

    return text
      .replace(
        /ø/g,
        "o"
      )
      .replace(
        /[^a-z0-9]+/g,
        " "
      )
      .replace(
        /\s+/g,
        " "
      )
      .trim();
  }

  function cityByAnyName(value) {
    const key =
      normalize(
        value
      );

    return (
      CITIES.find(
        city =>
          [
            city.name,
            ...city.aliases
          ].some(
            name =>
              normalize(
                name
              ) ===
              key
          )
      ) ||
      null
    );
  }

  function cityById(id) {
    return (
      CITIES.find(
        city =>
          city.id ===
          Number(id)
      ) ||
      null
    );
  }

  function pad2(value) {
    return String(
      value
    ).padStart(
      2,
      "0"
    );
  }

  function dateToIso(
    value,
    defaultYear = new Date().getFullYear()
  ) {
    const text = String(value || "")
      .trim()
      .replace(/[\u00A0\u2007\u202F]/g, " ")
      .replace(/\s+/g, " ");

    function validIso(year, month, day) {
      const y = Number(year);
      const m = Number(month);
      const d = Number(day);

      if (
        !Number.isInteger(y) ||
        !Number.isInteger(m) ||
        !Number.isInteger(d) ||
        y < 2000 ||
        y > 2100 ||
        m < 1 ||
        m > 12 ||
        d < 1 ||
        d > 31
      ) {
        return "";
      }

      const date = new Date(Date.UTC(y, m - 1, d));
      if (
        date.getUTCFullYear() !== y ||
        date.getUTCMonth() !== m - 1 ||
        date.getUTCDate() !== d
      ) {
        return "";
      }

      return `${y}-${pad2(m)}-${pad2(d)}`;
    }

    // YYYY-MM-DD, YYYY/MM/DD, YYYY.MM.DD or YYYY MM DD
    let match = text.match(
      /^(\d{4})(?:\s*[.\/-]\s*|\s+)(\d{1,2})(?:\s*[.\/-]\s*|\s+)(\d{1,2})(?:\s+.*)?$/
    );

    if (match) {
      return validIso(match[1], match[2], match[3]);
    }

    // DD-MM-YYYY, DD/MM/YYYY, DD.MM.YYYY or DD MM YYYY
    match = text.match(
      /^(\d{1,2})(?:\s*[.\/-]\s*|\s+)(\d{1,2})(?:\s*[.\/-]\s*|\s+)(\d{2}|\d{4})$/
    );

    if (match) {
      const year = match[3].length === 2 ? `20${match[3]}` : match[3];
      return validIso(year, match[2], match[1]);
    }

    // DD-MM, DD/MM, DD.MM or DD MM, using the selected default year
    match = text.match(
      /^(\d{1,2})(?:\s*[.\/-]\s*|\s+)(\d{1,2})$/
    );

    if (match) {
      return validIso(defaultYear, match[2], match[1]);
    }

    return "";
  }

  function isoToDisplay(value) {
    const match =
      String(
        value ||
        ""
      ).match(
        /^(\d{4})-(\d{2})-(\d{2})$/
      );

    return match
      ? `${match[3]}.${match[2]}.${match[1]}`
      : String(
          value ||
          ""
        );
  }

  function normalizeTime(
    value,
    fallback =
      "22:00"
  ) {
    const raw =
      String(
        value ??
        ""
      ).trim();

    if (
      /^\d+$/.test(
        raw
      ) &&
      TIMES[
        Number(raw)
      ]
    ) {
      return TIMES[
        Number(raw)
      ];
    }

    const match =
      raw.match(
        /^(\d{1,2}):(\d{2})/
      );

    if (match) {
      return (
        `${pad2(match[1])}:` +
        `${match[2]}`
      );
    }

    return fallback;
  }

  function currentArtistId() {
    return Number(
      location.pathname.match(
        /InviteArtist\/(\d+)/i
      )?.[1] ||
      0
    );
  }

  function extractArtistNameFromDoc(doc, fallbackArtistId = 0) {
    const candidates = [
      doc.querySelector("#ppm-main .artistPresentation h2"),
      doc.querySelector(".artistPresentation h2"),
      doc.querySelector("#ppm-main .localebox h2"),
      doc.querySelector(".localebox h2"),
      doc.querySelector("#ctl00_cphTopColumn_ctl00_lnkArtist"),
      doc.querySelector("#ppm-main h1"),
      doc.querySelector("#ppm-main h2"),
      doc.querySelector("h1"),
      doc.querySelector("h2")
    ];

    const name = candidates
      .find(element => element?.textContent?.trim())
      ?.textContent?.trim();

    return name || `Artist ${fallbackArtistId || currentArtistId()}`;
  }

  function extractFameFromDoc(doc) {
    const link =
      doc.querySelector("#ppm-main .artistPresentation a[href*='/Help/Scoring/']") ||
      doc.querySelector("#ppm-main a[href^='/World/Popmundo.aspx/Help/Scoring/']") ||
      doc.querySelector("a[href^='/World/Popmundo.aspx/Help/Scoring/']");

    const title = link?.getAttribute("title") || "";
    const match = String(title).match(/^\s*(\d+)/);
    const fame = match ? Number(match[1]) : NaN;
    return Number.isFinite(fame) ? fame : 0;
  }

  function currentArtistName() {
    return extractArtistNameFromDoc(document, currentArtistId());
  }

  function parseArtistId(value) {
    const text =
      String(
        value ||
        ""
      ).trim();

    const match =
      text.match(
        /(?:InviteArtist\/|Artist\/)(\d+)/i
      ) ||
      text.match(
        /^(\d+)$/
      );

    return match
      ? Number(
          match[1]
        )
      : 0;
  }

  function showKey(show) {
    const sourceType =
      normalize(
        show?.sourceType ||
        ""
      );

    const company =
      normalize(
        show?.importedCompanyName ||
        show?.companyName ||
        ""
      );

    const venue =
      normalize(
        String(show?.venueName || show?.venue || "")
          .replace(/\s*\([^)]+\)\s*$/, "")
          .trim()
      );

    return (
      `${show.cityId || normalize(show.cityName)}|` +
      `${show.date}|` +
      `${show.time}|` +
      `${sourceType}|` +
      `${company}` +
      `${venue ? `|${venue}` : ""}`
    );
  }

  function dispatchChange(element) {
    element.dispatchEvent(
      new Event(
        "change",
        {
          bubbles:
            true
        }
      )
    );
  }

  function findOption(
    select,
    predicate
  ) {
    return (
      [
        ...(
          select?.options ||
          []
        )
      ].find(
        predicate
      ) ||
      null
    );
  }

  function optionDateIso(option) {
    if (!option) {
      return "";
    }

    return (
      dateToIso(option.value || "") ||
      dateToIso(option.textContent || "") ||
      ""
    );
  }

  function findExactDateOption(select, dateValue) {
    const requested = dateToIso(dateValue);

    if (!select || !requested) {
      return null;
    }

    return findOption(
      select,
      option => optionDateIso(option) === requested
    );
  }

  function selectDate(
    select,
    dateValue
  ) {
    if (!select) {
      return false;
    }

    const option = findExactDateOption(
      select,
      dateValue
    );

    if (!option) {
      return false;
    }

    select.value = option.value;
    select.selectedIndex = option.index;
    dispatchChange(select);

    return true;
  }

  function selectTime(
    select,
    timeValue
  ) {
    if (!select) {
      return false;
    }

    const expected =
      normalizeTime(
        timeValue
      );

    const raw =
      String(
        timeValue ??
        ""
      ).trim();

    const option =
      findOption(
        select,
        item => {
          const text =
            normalizeTime(
              item.textContent,
              ""
            );

          return (
            String(
              item.value
            ) ===
              raw ||
            text ===
              expected
          );
        }
      );

    if (!option) {
      return false;
    }

    select.value =
      option.value;

    dispatchChange(
      select
    );

    return true;
  }

  function frameArtistInfo() {
    const artistId =
      currentArtistId();

    const candidates = [
      document.querySelector(
        ".artistPresentation h2"
      ),

      document.querySelector(
        "h1"
      ),

      document.querySelector(
        "h2"
      )
    ];

    const artistName =
      candidates.find(
        element =>
          element?.textContent?.trim()
      )?.textContent?.trim() ||
      `Artist ${artistId}`;

    const venues = [
      ...(
        document.getElementById(
          IDS.venues
        )?.options ||
        []
      )
    ]
      .map(
        option => ({
          id:
            Number(
              option.value ||
              0
            ),

          name:
            String(
              option.textContent ||
              ""
            ).trim()
        })
      )
      .filter(
        venue =>
          venue.id >
          0
      );

    return {
      artistId,
      artistName,
      venues
    };
  }

  function frameResult() {
    const notifications =
      [
        ...document.querySelectorAll(
          "#ppm-main #notifications div.notification-real, #notifications div.notification-real"
        )
      ];

    const notification =
      notifications[
        notifications.length - 1
      ] ||
      null;

    if (!notification) {
      return {
        found:
          false,

        success:
          false,

        uncertain:
          false,

        message:
          "No confirmation message received yet. / Ainda não foi recebida uma mensagem de confirmação."
      };
    }

    return {
      found:
        true,

      success:
        !notification.classList.contains(
          "notification-error"
        ),

      uncertain:
        false,

      message:
        notification.textContent.trim() ||
        notification.innerHTML
    };
  }

  function frameFame() {
    return extractFameFromDoc(document);
  }

  function postToParent(
    type,
    requestId,
    data
  ) {
    window.parent.postMessage(
      {
        source:
          FRAME_NAME,

        type,

        requestId,

        data
      },
      location.origin
    );
  }

  function initialiseToolFrame() {
    window.addEventListener(
      "message",
      event => {
        if (
          event.origin !==
            location.origin ||
          event.data?.source !==
            FRAME_NAME
        ) {
          return;
        }

        const {
          action,
          requestId,
          payload = {}
        } = event.data;

        try {
          if (
            action ===
            "getArtistInfo"
          ) {
            postToParent(
              "response",
              requestId,
              {
                ok:
                  true,

                value:
                  frameArtistInfo()
              }
            );

            return;
          }

          if (
            action ===
            "getFame"
          ) {
            postToParent(
              "response",
              requestId,
              {
                ok:
                  true,

                value:
                  frameFame()
              }
            );

            return;
          }

          if (
            action ===
            "getResult"
          ) {
            postToParent(
              "response",
              requestId,
              {
                ok:
                  true,

                value:
                  frameResult()
              }
            );

            return;
          }

          if (
            action ===
            "selectVenue"
          ) {
            const select =
              document.getElementById(
                IDS.venues
              );

            const option =
              findOption(
                select,
                item =>
                  Number(
                    item.value
                  ) ===
                  Number(
                    payload.venueId
                  )
              );

            if (
              !select ||
              !option
            ) {
              postToParent(
                "response",
                requestId,
                {
                  ok:
                    false,

                  error:
                    "Venue option not found. / Local não encontrado."
                }
              );

              return;
            }

            select.value =
              option.value;

            postToParent(
              "response",
              requestId,
              {
                ok:
                  true,

                value:
                  true
              }
            );

            setTimeout(
              () =>
                dispatchChange(
                  select
                ),
              80
            );

            return;
          }

          if (
            action ===
            "submitInvite"
          ) {
            const day =
              document.getElementById(
                IDS.day
              );

            const hours =
              document.getElementById(
                IDS.hours
              );

            const inviteButton =
              document.getElementById(
                IDS.invite
              );

            const rider =
              document.getElementById(
                IDS.rider
              );

            const ticket =
              document.getElementById(
                IDS.ticket
              );

            const cut =
              document.getElementById(
                IDS.artistCut
              );

            const errors = [];

            if (
              !selectDate(
                day,
                payload.date
              )
            ) {
              errors.push(
                "date / data"
              );
            }

            if (
              !selectTime(
                hours,
                payload.time
              )
            ) {
              errors.push(
                "time / hora"
              );
            }

            if (
              rider &&
              payload.rider !==
                undefined &&
              payload.rider !==
                null &&
              payload.rider !==
                ""
            ) {
              rider.value =
                String(
                  payload.rider
                );
            }

            if (
              ticket &&
              payload.ticketPrice !==
                undefined &&
              payload.ticketPrice !==
                null &&
              payload.ticketPrice !==
                ""
            ) {
              ticket.value =
                String(
                  payload.ticketPrice
                );
            }

            if (
              cut &&
              payload.artistCut !==
                undefined &&
              payload.artistCut !==
                null &&
              payload.artistCut !==
                ""
            ) {
              const value =
                String(
                  payload.artistCut
                );

              cut.value =
                value.includes(
                  "%"
                )
                  ? value
                  : `${value}%`;
            }

            if (!inviteButton) {
              errors.push(
                "invite button / botão de convite"
              );
            }

            if (
              errors.length
            ) {
              postToParent(
                "response",
                requestId,
                {
                  ok:
                    false,

                  error:
                    `Could not set: ${errors.join(", ")}. ` +
                    `/ Não foi possível definir: ${errors.join(", ")}.`
                }
              );

              return;
            }

            const form =
              inviteButton.form ||
              document.forms[0];

            if (!form) {
              postToParent(
                "response",
                requestId,
                {
                  ok:
                    false,

                  error:
                    "Invite form not found. / Formulário de convite não encontrado."
                }
              );

              return;
            }

            [
              day,
              hours,
              rider,
              ticket,
              cut
            ]
              .filter(Boolean)
              .forEach(
                element => {
                  element.dispatchEvent(
                    new Event(
                      "input",
                      {
                        bubbles:
                          true
                      }
                    )
                  );

                  element.dispatchEvent(
                    new Event(
                      "change",
                      {
                        bubbles:
                          true
                      }
                    )
                  );
                }
              );

            // Preserve the original Popmundo Invite button and submit it
            // exactly as a normal user click would. Do not remove onclick
            // handlers and do not bypass the button with form.submit().
            postToParent(
              "response",
              requestId,
              {
                ok:
                  true,

                value:
                  true
              }
            );

            setTimeout(
              () => {
                try {
                  inviteButton.click();
                } catch (error) {
                  postToParent(
                    "submit-error",
                    requestId,
                    {
                      ok:
                        false,

                      error:
                        error?.message ||
                        String(error)
                    }
                  );
                }
              },
              120
            );
          }
        } catch (error) {
          postToParent(
            "response",
            requestId,
            {
              ok:
                false,

              error:
                error?.message ||
                String(error)
            }
          );
        }
      }
    );

    const announce =
      () =>
        postToParent(
          "ready",
          null,
          {
            path:
              location.pathname,

            href:
              location.href
          }
        );

    if (
      document.readyState ===
      "loading"
    ) {
      document.addEventListener(
        "DOMContentLoaded",
        announce,
        {
          once:
            true
        }
      );
    } else {
      announce();
    }
  }


let frameOcultoIniciado = false;
export function inicializarFrameOcultoCiaConvites() {
  if (frameOcultoIniciado) return;
  frameOcultoIniciado = true;
  if (IS_TOOL_FRAME) {
    initialiseToolFrame();
  }
}

export function criarModuloCiaConvitesBandas() {
  const ID_MODULO = 'cia-convites-bandas';
  let instanciaAtiva = null;
  let activeCleanup = null;
  let setLangHandler = null;
  let refreshBackupUiHandler = null;

  function desmontar() {
    if (typeof activeCleanup === 'function') {
      try { activeCleanup(); } catch (e) { console.error('[Popmundo Utils] Erro ao desmontar Cia - Convites para Bandas:', e); }
      activeCleanup = null;
    }
    setLangHandler = null;
    refreshBackupUiHandler = null;
    instanciaAtiva = null;
  }

  function montar(opcoes = {}) {
    desmontar();
    document.getElementById("pmui-utils-style")?.remove();
    document.getElementById("pm-unified-invites-panel-v3")?.remove();
    document.getElementById("pmui-queue-control-dock")?.remove();
    document.getElementById("pm-unified-invites-iframe-v3")?.remove();
    const onFecharCallback = typeof opcoes?.onFechar === 'function' ? opcoes.onFechar : null;


  let requestCounter =
    0;

  let lastReady =
    null;

  const pending =
    new Map();

  const readyWaiters =
    new Set();

  const onParentMessage = event => {
      if (
        event.origin !==
          location.origin ||
        event.data?.source !==
          FRAME_NAME
      ) {
        return;
      }

      if (
        event.data.type ===
        "ready"
      ) {
        lastReady = {
          ...event.data.data,

          time:
            Date.now()
        };

        for (
          const waiter of
          [
            ...readyWaiters
          ]
        ) {
          if (
            waiter.test(
              lastReady
            )
          ) {
            readyWaiters.delete(
              waiter
            );

            clearTimeout(
              waiter.timer
            );

            waiter.resolve(
              lastReady
            );
          }
        }

        return;
      }

      if (
        event.data.type ===
        "response"
      ) {
        const item =
          pending.get(
            event.data.requestId
          );

        if (!item) {
          return;
        }

        pending.delete(
          event.data.requestId
        );

        clearTimeout(
          item.timer
        );

        if (
          event.data.data?.ok
        ) {
          item.resolve(
            event.data.data.value
          );
        } else {
          item.reject(
            new Error(
              event.data.data?.error ||
              "Unknown frame error"
            )
          );
        }
      }
    };
  window.addEventListener("message", onParentMessage);

  const iframe =
    document.createElement(
      "iframe"
    );

  iframe.id =
    "pm-unified-invites-iframe-v3";

  iframe.name =
    FRAME_NAME;

  iframe.style.cssText =
    "position:fixed;left:-10000px;top:-10000px;width:1px;height:1px;opacity:0;border:0;pointer-events:none;";

  document.body.appendChild(
    iframe
  );

  function resolveReadyWaiters(data) {
    lastReady = {
      ...data,

      time:
        Date.now()
    };

    for (
      const waiter of
      [
        ...readyWaiters
      ]
    ) {
      if (
        waiter.test(
          lastReady
        )
      ) {
        readyWaiters.delete(
          waiter
        );

        clearTimeout(
          waiter.timer
        );

        waiter.resolve(
          lastReady
        );
      }
    }
  }

  function recordDirectFrameReady() {
    try {
      const frameWindow =
        iframe.contentWindow;

      if (!frameWindow) {
        return;
      }

      resolveReadyWaiters({
        path:
          frameWindow.location.pathname,

        href:
          frameWindow.location.href
      });
    } catch (_) {}
  }

  iframe.addEventListener(
    "load",
    () => {
      setTimeout(
        recordDirectFrameReady,
        80
      );
    }
  );

  function waitForReady(
    pathFragment,
    afterTime =
      0,
    timeout =
      20000
  ) {
    if (
      lastReady &&
      lastReady.time >=
        afterTime &&
      (
        !pathFragment ||
        lastReady.path.includes(
          pathFragment
        )
      )
    ) {
      return Promise.resolve(
        lastReady
      );
    }

    return new Promise(
      (
        resolve,
        reject
      ) => {
        const waiter = {
          test:
            data =>
              data.time >=
                afterTime &&
              (
                !pathFragment ||
                data.path.includes(
                  pathFragment
                )
              ),

          resolve,

          timer:
            setTimeout(
              () => {
                readyWaiters.delete(
                  waiter
                );

                reject(
                  new Error(
                    `Timed out loading ${pathFragment || "frame"}. ` +
                    `/ Tempo esgotado ao carregar ${pathFragment || "a página"}.`
                  )
                );
              },
              timeout
            )
        };

        readyWaiters.add(
          waiter
        );
      }
    );
  }

  async function navigateFrame(relativePath) {
    await waitForRequestSlot();
    const wantedPath =
      String(relativePath || "")
        .replace(/^\/+/, "")
        .replace(/^World\/Popmundo\.aspx\//i, "");

    const started = Date.now();

    // Keep the existing ready-message path, but do not rely on it alone.
    // A frame can finish loading before/without the child userscript's
    // postMessage being observed by the parent.
    const messageReady = waitForReady(
      wantedPath,
      started,
      30000
    );

    // Avoid an unhandled rejection if the direct-load branch wins first.
    messageReady.catch(() => {});

    const directReady = new Promise((resolve, reject) => {
      let settled = false;
      let timer = null;
      let poll = null;

      const cleanup = () => {
        iframe.removeEventListener("load", check);
        if (timer) clearTimeout(timer);
        if (poll) clearInterval(poll);
      };

      const finish = data => {
        if (settled) return;
        settled = true;
        cleanup();

        // Feed the same readiness state used by the rest of the sender.
        resolveReadyWaiters(data);
        resolve(data);
      };

      const check = () => {
        if (settled) return;

        try {
          const frameWindow = iframe.contentWindow;
          const frameDocument =
            iframe.contentDocument ||
            frameWindow?.document;

          if (!frameWindow || !frameDocument) return;

          const pathname = String(
            frameWindow.location.pathname || ""
          );

          const relative = pathname.replace(
            /^\/World\/Popmundo\.aspx\//i,
            ""
          );

          if (
            relative.includes(wantedPath) &&
            frameDocument.readyState !== "loading"
          ) {
            finish({
              path: pathname,
              href: frameWindow.location.href
            });
          }
        } catch (_) {
          // Same-origin access may briefly fail during navigation; polling
          // continues until the Popmundo page becomes readable.
        }
      };

      iframe.addEventListener("load", check);
      poll = setInterval(check, 100);

      timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(
          new Error(
            `Timed out loading ${wantedPath || "frame"}. ` +
            `/ Tempo esgotado ao carregar ${wantedPath || "a página"}.`
          )
        );
      }, 30000);
    });

    iframe.src =
      `${location.origin}/World/Popmundo.aspx/` +
      `${wantedPath}` +
      `#pm-unified-invites-frame-v3-${Date.now()}`;

    // Either signal is sufficient. This fixes the false timeout while
    // preserving the original child-frame ready messaging as a fallback.
    await Promise.race([
      messageReady,
      directReady
    ]);
  }

  function getDirectFrameContext() {
    const frameWindow =
      iframe.contentWindow;

    const frameDocument =
      iframe.contentDocument ||
      frameWindow?.document;

    if (
      !frameWindow ||
      !frameDocument
    ) {
      throw new Error(
        "The hidden invitation page is unavailable. / A página oculta de convites não está disponível."
      );
    }

    return {
      frameWindow,
      frameDocument
    };
  }

  function directFrameArtistInfo() {
    const {
      frameWindow,
      frameDocument
    } = getDirectFrameContext();

    const artistId =
      Number(
        frameWindow.location.pathname.match(
          /InviteArtist\/(\d+)/i
        )?.[1] ||
        0
      );

    const artistName = extractArtistNameFromDoc(frameDocument, artistId);

    const venues = [
      ...(
        frameDocument.getElementById(
          IDS.venues
        )?.options ||
        []
      )
    ]
      .map(
        option => ({
          id:
            Number(
              option.value ||
              0
            ),

          name:
            String(
              option.textContent ||
              ""
            ).trim()
        })
      )
      .filter(
        venue =>
          venue.id >
          0
      );

    return {
      artistId,
      artistName,
      venues
    };
  }

  function directFrameFame() {
    const {
      frameDocument
    } = getDirectFrameContext();

    return extractFameFromDoc(frameDocument);
  }

  function directFrameResult() {
    const {
      frameDocument
    } = getDirectFrameContext();

    const notifications = [
      ...frameDocument.querySelectorAll(
        "#ppm-main #notifications div.notification-real, #notifications div.notification-real"
      )
    ];

    const notification =
      notifications[
        notifications.length - 1
      ] ||
      null;

    if (!notification) {
      return {
        found:
          false,

        success:
          false,

        uncertain:
          false,

        message:
          "No confirmation message received yet. / Ainda não foi recebida uma mensagem de confirmação."
      };
    }

    return {
      found:
        true,

      success:
        !notification.classList.contains(
          "notification-error"
        ),

      uncertain:
        false,

      message:
        notification.textContent.trim() ||
        notification.innerHTML
    };
  }

  async function waitForFrameResult(timeout = 15000, interval = 250) {
    const started = Date.now();

    while (Date.now() - started < timeout) {
      const result = directFrameResult();

      if (result?.found) {
        return result;
      }

      await sleep(interval);
    }

    return directFrameResult();
  }


  function invitationVenueKey(value) {
    return normalize(
      String(value || "")
        .replace(/\s*\([^)]+\)\s*$/, "")
        .trim()
    );
  }

  function invitationRowMatch(row, target) {
    const cells = row?.querySelectorAll("td") || [];

    if (cells.length < 2) {
      return null;
    }

    const parseRowWhen = text => {
      const clean = String(text || "").replace(/\s+/g, " ").trim();
      const iso = clean.match(/(\d{4})[./-](\d{1,2})[./-](\d{1,2})\s*,?\s*(\d{1,2}:\d{2})/);
      const dmy = iso ? null : clean.match(/(\d{1,2})[./-](\d{1,2})[./-](\d{4})\s*,?\s*(\d{1,2}:\d{2})/);
      if (!iso && !dmy) return null;
      const date = iso
        ? `${iso[1]}-${pad2(iso[2])}-${pad2(iso[3])}`
        : `${dmy[3]}-${pad2(dmy[2])}-${pad2(dmy[1])}`;
      const time = normalizeTime((iso || dmy)[4], "");
      return date && time ? { date, time } : null;
    };

    const parsedWhen = parseRowWhen(cells[0].textContent);
    if (!parsedWhen) {
      return null;
    }

    const rowDate = parsedWhen.date;
    const rowTime = parsedWhen.time;

    if (
      rowDate !== target.date ||
      rowTime !== target.time
    ) {
      return null;
    }

    const cityText =
      String(
        cells[1].querySelector("strong")?.textContent ||
        ""
      ).trim();

    const rowCity =
      cityByAnyName(cityText);

    const cityMatches =
      target.cityId
        ? Number(rowCity?.id || 0) === Number(target.cityId)
        : normalize(cityText) === normalize(target.cityName);

    if (!cityMatches) {
      return null;
    }

    const venueLink =
      cells[1].querySelector(
        'a[href*="/World/Popmundo.aspx/Locale/"]'
      );

    const venueText =
      String(
        venueLink?.textContent ||
        ""
      ).trim();

    const wantedVenue =
      invitationVenueKey(target.venueName);

    const foundVenue =
      invitationVenueKey(venueText);

    // Date + time + city on this artist's Invitations page is already a
    // strong match. When both venue names are available, require them to
    // agree as an extra safeguard against a false positive.
    if (
      wantedVenue &&
      foundVenue &&
      wantedVenue !== foundVenue &&
      !wantedVenue.includes(foundVenue) &&
      !foundVenue.includes(wantedVenue)
    ) {
      return null;
    }

    return {
      date: rowDate,
      time: rowTime,
      city: cityText,
      venue: venueText || target.venueName || ""
    };
  }

  async function verifyInvitationOnArtistPage(
    {
      artistId,
      date,
      time,
      cityId,
      cityName,
      venueName
    },
    attempts = 4,
    retryDelay = 2000
  ) {
    const numericArtistId =
      Number(artistId || 0);

    const targetDate =
      dateToIso(date);

    const targetTime =
      normalizeTime(time, "");

    if (
      !numericArtistId ||
      !targetDate ||
      !targetTime
    ) {
      return {
        found: false,
        message:
          "Secondary verification could not build a valid artist/date/time target."
      };
    }

    const target = {
      artistId: numericArtistId,
      date: targetDate,
      time: targetTime,
      cityId: Number(cityId || 0),
      cityName: String(cityName || ""),
      venueName: String(venueName || "")
    };

    let lastError = "";

    for (
      let attempt = 0;
      attempt < attempts;
      attempt++
    ) {
      try {
        await waitForRequestSlot();
        const verifyUrl =
          `${location.origin}/World/Popmundo.aspx/Artist/Invitations/` +
          `${numericArtistId}?pmuiVerify=${Date.now()}-${attempt}`;

        const response =
          await fetchComFilaGlobal(
            verifyUrl,
            {
              method: "GET",
              credentials: "same-origin",
              cache: "no-store",
              headers: {
                "Cache-Control": "no-cache"
              }
            },
            { minGapMs: 850, retryOnRateLimit: true }
          );

        if (response.status === 429 || response.status === 503) {
          throw new Error(
            currentLanguage === "en"
              ? `Server rate-limited requests (HTTP ${response.status}). Paused safely.`
              : `Servidor limitou requisições (HTTP ${response.status}). Pausado com segurança.`
          );
        }
        if (!response.ok) {
          lastError =
            `Invitations page returned HTTP ${response.status}.`;
        } else {
          const html =
            await response.text();

          const doc =
            new DOMParser().parseFromString(
              html,
              "text/html"
            );

          const rows = [
            ...doc.querySelectorAll("tr")
          ];

          for (const row of rows) {
            const match =
              invitationRowMatch(
                row,
                target
              );

            if (match) {
              return {
                found: true,
                ...match,
                message:
                  "Invitation verified on the artist's Invitations page."
              };
            }
          }
        }
      } catch (error) {
        lastError =
          error?.message ||
          String(error);
      }

      if (
        attempt <
        attempts - 1
      ) {
        await sleep(
          retryDelay
        );
      }
    }

    return {
      found: false,
      message:
        lastError ||
        "Invitation was not found on the artist's Invitations page."
    };
  }


        function setVisibleSelectOption(
    select,
    option
  ) {
    if (
      !select ||
      !option
    ) {
      return false;
    }

    select.value =
      option.value;

    select.selectedIndex =
      option.index;

    select.style.outline =
      "2px solid rgba(96,199,168,.85)";

    select.style.outlineOffset =
      "1px";

    return true;
  }

  let lastVisiblePreparationIssue = null;

  function mirrorVisibleInvitation({
    artistId,
    date,
    time,
    venueId,
    venueName,
    rider,
    ticketPrice,
    artistCut,
    progressText = ""
  }) {
    if (
      Number(artistId) !==
      currentArtistId()
    ) {
      return false;
    }

    const day =
      document.getElementById(
        IDS.day
      );

    const hours =
      document.getElementById(
        IDS.hours
      );

    const venues =
      document.getElementById(
        IDS.venues
      );

    const riderInput =
      document.getElementById(
        IDS.rider
      );

    const ticketInput =
      document.getElementById(
        IDS.ticket
      );

    const cutInput =
      document.getElementById(
        IDS.artistCut
      );

    const inviteButton =
      document.getElementById(
        IDS.invite
      );

    const iso =
      dateToIso(
        date
      );

    // Never reuse the currently selected/last date as a fallback.
    // The requested date must exist as an exact option in Popmundo.
    const dayOption =
      findExactDateOption(
        day,
        iso
      );

    const expectedTime =
      normalizeTime(
        time,
        ""
      );

    const timeOption =
      findOption(
        hours,
        option =>
          normalizeTime(
            option.textContent,
            ""
          ) ===
          expectedTime
      );

    const venueOption =
      findOption(
        venues,
        option =>
          Number(
            option.value
          ) ===
          Number(
            venueId
          ) ||
          (
            venueName &&
            normalize(
              option.textContent
            ) ===
            normalize(
              venueName
            )
          )
      );

    setVisibleSelectOption(
      day,
      dayOption
    );

    setVisibleSelectOption(
      hours,
      timeOption
    );

    setVisibleSelectOption(
      venues,
      venueOption
    );

    [
      [
        riderInput,
        rider
      ],
      [
        ticketInput,
        ticketPrice
      ],
      [
        cutInput,
        artistCut
      ]
    ].forEach(
      ([
        element,
        value
      ]) => {
        if (
          !element ||
          value ===
            null ||
          value ===
            undefined ||
          value ===
            ""
        ) {
          return;
        }

        element.value =
          element ===
            cutInput &&
          !String(
            value
          ).includes(
            "%"
          )
            ? `${value}%`
            : String(
                value
              );

        element.style.outline =
          "2px solid rgba(96,199,168,.85)";

        element.style.outlineOffset =
          "1px";
      }
    );

    [
      day,
      hours,
      riderInput,
      ticketInput,
      cutInput
    ]
      .filter(Boolean)
      .forEach(
        element => {
          element.dispatchEvent(
            new Event(
              "input",
              {
                bubbles:
                  true
              }
            )
          );

          if (
            element !==
            day &&
            element !==
            hours
          ) {
            element.dispatchEvent(
              new Event(
                "change",
                {
                  bubbles:
                    true
                }
              )
            );
          }
        }
      );

    if (inviteButton) {
      inviteButton.style.outline =
        "2px solid rgba(96,199,168,.9)";

      inviteButton.style.outlineOffset =
        "2px";
    }

    let visualStatus =
      document.getElementById(
        "pmui-visible-invite-status-v37"
      );

    if (!visualStatus) {
      visualStatus =
        document.createElement(
          "div"
        );

      visualStatus.id =
        "pmui-visible-invite-status-v37";

      visualStatus.style.cssText =
        `margin:10px 0 8px;padding:8px 10px;border:1px solid ${THEME.border};border-radius:9px;background:${THEME.card};color:${THEME.text};font:700 11px ${THEME.font};`;

      const invitationBox =
        inviteButton?.closest(
          ".box"
        ) ||
        inviteButton?.parentElement?.parentElement ||
        null;

      const actionButtons =
        invitationBox?.querySelector(
          ".actionbuttons"
        ) ||
        null;

      if (
        invitationBox &&
        actionButtons
      ) {
        invitationBox.insertBefore(
          visualStatus,
          actionButtons
        );
      } else if (invitationBox) {
        invitationBox.appendChild(
          visualStatus
        );
      }
    }

    if (visualStatus) {
      visualStatus.textContent =
        `${progressText ? `${progressText} · ` : ""}` +
        `${isoToDisplay(iso)} · ${expectedTime} · ${venueName || "Local"}`;
    }

    lastVisiblePreparationIssue = {
      dateFound: Boolean(dayOption),
      timeFound: Boolean(timeOption),
      venueFound: Boolean(venueOption),
      requestedDate: iso || String(date || ""),
      requestedTime: expectedTime || String(time || "")
    };

    return Boolean(
      dayOption &&
      timeOption &&
      venueOption
    );
  }

    async function directSelectVenue(
    venueId,
    timeout
  ) {
    const {
      frameWindow,
      frameDocument
    } = getDirectFrameContext();

    const select =
      frameDocument.getElementById(
        IDS.venues
      );

    const option =
      findOption(
        select,
        item =>
          Number(
            item.value
          ) ===
          Number(
            venueId
          )
      );

    if (
      !select ||
      !option
    ) {
      throw new Error(
        "Venue option not found. / Local não encontrado."
      );
    }

    const path =
      frameWindow.location.pathname.replace(
        /^\/World\/Popmundo\.aspx\//i,
        ""
      );

    const started =
      Date.now();

    const onchangeText =
      String(
        select.getAttribute(
          "onchange"
        ) ||
        ""
      );

    const expectsPostback =
      /__doPostBack|WebForm_DoPostBackWithOptions/i.test(
        onchangeText
      );

    if (expectsPostback) {
      await waitForRequestSlot();
    }

    // 5.5: wait for the new document, not a ready message (see waitForNewFrameDocument).
    const readyPromise =
      expectsPostback
        ? waitForNewFrameDocument(
            frameDocument,
            timeout
          )
        : null;

    select.value =
      option.value;

    select.dispatchEvent(
      new frameWindow.Event(
        "change",
        {
          bubbles:
            true
        }
      )
    );

    if (readyPromise) {
      await readyPromise;
    } else {
      await sleep(
        700
      );
    }

    return true;
  }

  async function directSubmitInvite(
    payload,
    timeout
  ) {
    const {
      frameWindow,
      frameDocument
    } = getDirectFrameContext();

    const day =
      frameDocument.getElementById(
        IDS.day
      );

    const hours =
      frameDocument.getElementById(
        IDS.hours
      );

    const inviteButton =
      frameDocument.getElementById(
        IDS.invite
      );

    const rider =
      frameDocument.getElementById(
        IDS.rider
      );

    const ticket =
      frameDocument.getElementById(
        IDS.ticket
      );

    const cut =
      frameDocument.getElementById(
        IDS.artistCut
      );

    const errors = [];

    if (
      !selectDate(
        day,
        payload.date
      )
    ) {
      errors.push(
        "date / data"
      );
    }

    if (
      !selectTime(
        hours,
        payload.time
      )
    ) {
      errors.push(
        "time / hora"
      );
    }

    if (
      rider &&
      payload.rider !==
        undefined &&
      payload.rider !==
        null &&
      payload.rider !==
        ""
    ) {
      rider.value =
        String(
          payload.rider
        );
    }

    if (
      ticket &&
      payload.ticketPrice !==
        undefined &&
      payload.ticketPrice !==
        null &&
      payload.ticketPrice !==
        ""
    ) {
      ticket.value =
        String(
          payload.ticketPrice
        );
    }

    if (
      cut &&
      payload.artistCut !==
        undefined &&
      payload.artistCut !==
        null &&
      payload.artistCut !==
        ""
    ) {
      const value =
        String(
          payload.artistCut
        );

      cut.value =
        value.includes(
          "%"
        )
          ? value
          : `${value}%`;
    }

    if (!inviteButton) {
      errors.push(
        "invite button / botão de convite"
      );
    }

    if (errors.length) {
      throw new Error(
        `Could not set: ${errors.join(", ")}. ` +
        `/ Não foi possível definir: ${errors.join(", ")}.`
      );
    }

    [
      day,
      hours,
      rider,
      ticket,
      cut
    ]
      .filter(Boolean)
      .forEach(
        element => {
          element.dispatchEvent(
            new frameWindow.Event(
              "input",
              {
                bubbles:
                  true
              }
            )
          );

          element.dispatchEvent(
            new frameWindow.Event(
              "change",
              {
                bubbles:
                  true
              }
            )
          );
        }
      );

    // Keep Popmundo's original Invite button handlers intact.
    // The native click is what supplies the ASP.NET submit-button semantics.
    const path =
      frameWindow.location.pathname.replace(
        /^\/World\/Popmundo\.aspx\//i,
        ""
      );

    const started =
      Date.now();

    const readyPromise =
      waitForReady(
        path,
        started,
        timeout
      );

    inviteButton.click();

    await readyPromise;

    return true;
  }

  async function frameCommand(
    action,
    payload = {},
    timeout =
      20000
  ) {
    if (
      action ===
      "getArtistInfo"
    ) {
      return directFrameArtistInfo();
    }

    if (
      action ===
      "getFame"
    ) {
      return directFrameFame();
    }

    if (
      action ===
      "getResult"
    ) {
      return directFrameResult();
    }

    if (
      action ===
      "selectVenue"
    ) {
      return directSelectVenue(
        payload.venueId,
        timeout
      );
    }

    if (
      action ===
      "submitInvite"
    ) {
      return directSubmitInvite(
        payload,
        timeout
      );
    }

    throw new Error(
      `Unknown frame command: ${action}. / Comando de iframe desconhecido: ${action}.`
    );
  }

  function extractVenuePrefixesFromTextList(names, { allowNonPipeFallback = true } = {}) {
    const piped = [];
    const nonPiped = [];
    const seenPiped = new Set();
    const seenNonPiped = new Set();

    (Array.isArray(names) ? names : []).forEach(rawName => {
      const text = String(rawName || "").replace(/\s+/g, " ").trim();
      if (!text) return;

      const noCity = text.replace(/\s*\([^)]+\)\s*$/, "").trim();
      if (!noCity) return;

      if (noCity.includes("|")) {
        const prefix = noCity.split("|")[0].trim();
        const key = normalize(prefix);
        if (prefix && key && !seenPiped.has(key)) {
          seenPiped.add(key);
          piped.push(prefix);
        }
      } else {
        const key = normalize(noCity);
        if (key && !seenNonPiped.has(key)) {
          seenNonPiped.add(key);
          nonPiped.push(noCity);
        }
      }
    });

    if (allowNonPipeFallback && nonPiped.length) {
      if (!piped.length) return nonPiped;
      if (nonPiped.length <= 25) {
        const merged = piped.slice();
        const seenMerged = new Set(seenPiped);
        nonPiped.forEach(item => {
          const key = normalize(item);
          if (key && !seenMerged.has(key)) {
            seenMerged.add(key);
            merged.push(item);
          }
        });
        return merged;
      }
    }
    if (piped.length) return piped;
    return [];
  }

  function detectVenuePrefixesFromDoc(doc = document, { allowNonPipeFallback = true } = {}) {
    const select = doc?.getElementById?.(IDS.venues);
    if (!select) return [];

    const names = [...(select.options || [])]
      .filter(option => Number(option.value || 0) > 0)
      .map(option => option.textContent);

    return extractVenuePrefixesFromTextList(names, { allowNonPipeFallback });
  }

  function detectVenuePrefixesFromPage({ allowNonPipeFallback = true } = {}) {
    return detectVenuePrefixesFromDoc(document, { allowNonPipeFallback });
  }

  function extractArtistIdsForNetworkDetect(doc, { allowMainContent = false } = {}) {
    if (!doc) return [];
    const ids = [];
    const seen = new Set();
    const add = val => {
      const n = Number(val || 0);
      if (n > 0 && !seen.has(n)) {
        seen.add(n);
        ids.push(n);
      }
    };

    const menuSelectors = [
      '#ppm-sidemenu a[href*="/Artist/"]',
      '#ctl00_cphRightColumn a[href*="/Artist/"]',
      '.sidemenu a[href*="/Artist/"]'
    ];
    menuSelectors.forEach(sel => {
      doc.querySelectorAll(sel).forEach(a => {
        const href = String(a.getAttribute("href") || "");
        const m = href.match(/\/Artist\/(?:[^/]+\/)?(\d+)(?:$|[/?#])/i);
        if (m) add(m[1]);
      });
    });

    if (allowMainContent) {
      doc.querySelectorAll('#ctl00_cphLeftColumn a[href*="/Artist/"], #ppm-content a[href*="/Artist/"]').forEach(a => {
        const href = String(a.getAttribute("href") || "");
        const m = href.match(/\/Artist\/(?:InviteArtist\/)?(\d+)(?:$|[/?#])/i);
        if (m) add(m[1]);
      });
    }
    return ids;
  }

  async function fetchHtmlDocForNetworkDetect(url) {
    await waitForRequestSlot();
    const res = await fetchComFilaGlobal(url, {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
      headers: { "Cache-Control": "no-cache" }
    }, { minGapMs: 850, retryOnRateLimit: true });
    if (res.status === 429 || res.status === 503) {
      throw new Error(
        currentLanguage === "en"
          ? `Server rate-limited requests (HTTP ${res.status}). Paused safely.`
          : `Servidor limitou requisições (HTTP ${res.status}). Pausado com segurança.`
      );
    }
    if (!res.ok) return null;
    const html = await res.text();
    const doc = new DOMParser().parseFromString(html, "text/html");
    if (
      doc.querySelector('input[id*="txtPassword"], input[name*="txtPassword"], form[action*="login" i]') &&
      !doc.querySelector("#ppm-content, #ppm-main, #ctl00_cphLeftColumn")
    ) {
      throw new Error(
        currentLanguage === "en"
          ? "Session appears logged out while detecting networks."
          : "A sessão parece estar desconectada ao detectar as redes."
      );
    }
    return doc;
  }

  async function fetchVenuePrefixesFromChooseCompany({ allowNonPipeFallback = true } = {}) {
    const companyIds = new Set();
    const addCompanyIdsFromDoc = doc => {
      if (!doc) return;
      doc.querySelectorAll('a[href*="/Company/"]').forEach(a => {
        if (a.closest("#ppm-sidemenu, nav, header, footer")) return;
        const m = String(a.getAttribute("href") || "").match(/\/Company\/(\d+)(?:$|[/?#])/i);
        if (m && m[1]) companyIds.add(m[1]);
      });
    };

    if (/\/Company\/\d+/i.test(location.pathname)) {
      const m = location.pathname.match(/\/Company\/(\d+)/i);
      if (m && m[1]) companyIds.add(m[1]);
      addCompanyIdsFromDoc(document);
    }

    try {
      const docChoose = await fetchHtmlDocForNetworkDetect(
        `${location.origin}/World/Popmundo.aspx/ChooseCompany?pmuiDetect=${Date.now()}`
      );
      addCompanyIdsFromDoc(docChoose);
    } catch (_) {}

    if (!companyIds.size) return [];

    const allLocaleNames = [];
    for (const companyId of companyIds) {
      try {
        const docLocales = await fetchHtmlDocForNetworkDetect(
          `${location.origin}/World/Popmundo.aspx/Company/Locales/${companyId}?pmuiDetect=${Date.now()}`
        );
        if (!docLocales) continue;
        const scope = docLocales.querySelector("#ctl00_cphLeftColumn, #ppm-content") || docLocales.body;
        scope?.querySelectorAll('a[href*="/Locale/"]').forEach(a => {
          if (a.closest("#ppm-sidemenu, #ctl00_cphRightColumn, .rightColumn")) return;
          if (!/\/Locale\/\d+(?:$|[/?#])/i.test(a.getAttribute("href") || "")) return;
          const name = String(a.textContent || "").replace(/\s+/g, " ").trim();
          if (name) allLocaleNames.push(name);
        });
      } catch (_) {}
    }

    const pipedOnly = extractVenuePrefixesFromTextList(allLocaleNames, { allowNonPipeFallback: false });
    if (pipedOnly.length) return pipedOnly;
    return allowNonPipeFallback
      ? extractVenuePrefixesFromTextList(allLocaleNames, { allowNonPipeFallback: true })
      : [];
  }

  async function detectVenuePrefixesAcrossPages({ allowNonPipeFallback = true } = {}) {
    const local = detectVenuePrefixesFromDoc(document, { allowNonPipeFallback });
    if (local.length) return local;

    const candidateArtistIds = [];
    const seenArtists = new Set();
    const addCandidateArtist = val => {
      const n = Number(val || 0);
      if (n > 0 && !seenArtists.has(n)) {
        seenArtists.add(n);
        candidateArtistIds.push(n);
      }
    };

    addCandidateArtist(currentArtistId());
    extractArtistIdsForNetworkDetect(document, { allowMainContent: false }).forEach(addCandidateArtist);
    addCandidateArtist(resolveTargetArtistIdForNav());

    if (!candidateArtistIds.length) {
      const docChar = await fetchHtmlDocForNetworkDetect(
        `${location.origin}/World/Popmundo.aspx/Character?pmuiDetect=${Date.now()}`
      );
      extractArtistIdsForNetworkDetect(docChar, { allowMainContent: true }).forEach(addCandidateArtist);
    }

    for (const artistId of candidateArtistIds.slice(0, 3)) {
      const docInvite = await fetchHtmlDocForNetworkDetect(
        `${location.origin}/World/Popmundo.aspx/Artist/InviteArtist/${artistId}?pmuiDetect=${Date.now()}`
      );
      const fromInvite = detectVenuePrefixesFromDoc(docInvite, { allowNonPipeFallback });
      if (fromInvite.length) return fromInvite;
    }

    return fetchVenuePrefixesFromChooseCompany({ allowNonPipeFallback });
  }

  function getClubPrefixes() {
    const savedText =
      storageGetRaw(
        KEYS.prefixText
      );

    const sourceText =
      savedText ===
      null
        ? DEFAULT_PREFIXES.join(
            ", "
          )
        : savedText;

    const prefixes = [];
    const seen =
      new Set();

    String(sourceText)
      .split(
        ","
      )
      .map(
        value =>
          value
            .replace(
              /\s+/g,
              " "
            )
            .trim()
      )
      .filter(Boolean)
      .forEach(
        prefix => {
          const key =
            normalize(
              prefix
            );

          if (
            !key ||
            seen.has(
              key
            )
          ) {
            return;
          }

          seen.add(
            key
          );

          prefixes.push(
            prefix
          );
        }
      );

    return prefixes;
  }

  function getPrefixState() {
    const prefixes =
      getClubPrefixes();

    const saved =
      readJson(
        KEYS.prefixState,
        {}
      );

    const savedByNormalisedName =
      new Map(
        Object.entries(
          saved
        ).map(
          (
            [
              name,
              enabled
            ]
          ) => [
            normalize(
              name
            ),

            enabled !==
            false
          ]
        )
      );

    return Object.fromEntries(
      prefixes.map(
        prefix => [
          prefix,

          savedByNormalisedName.has(
            normalize(
              prefix
            )
          )
            ? savedByNormalisedName.get(
                normalize(
                  prefix
                )
              )
            : true
        ]
      )
    );
  }

  function enabledPrefixes() {
    const state =
      getPrefixState();

    return new Set(
      getClubPrefixes()
        .filter(
          prefix =>
            state[prefix]
        )
        .map(
          normalize
        )
    );
  }

  function parseVenueOption(venue) {
    const text =
      String(
        venue?.name ||
        venue?.textContent ||
        ""
      ).trim();

    const cityMatch =
      text.match(
        /\(([^)]+)\)\s*$/
      );

    const beforePipe =
      text
        .split(
          "|"
        )[0]
        .trim();

    const prefix =
      getClubPrefixes().find(
        value =>
          normalize(
            beforePipe
          ).includes(
            normalize(
              value
            )
          )
      ) ||
      beforePipe;

    return {
      id:
        Number(
          venue?.id ||
          venue?.value ||
          0
        ),

      name:
        text,

      prefix,

      city:
        cityByAnyName(
          cityMatch?.[1] ||
          ""
        )
    };
  }

  function venueCompanyMatchLevel(venue, companyName) {
    const company = normalize(companyName);
    if (!company) return 0;

    const venueName = normalize(
      String(venue?.name || "")
        .replace(/\s*\([^)]+\)\s*$/, "")
        .trim()
    );
    const beforePipe = normalize(venueName.split("|")[0].trim());
    const venuePrefix = normalize(venue?.prefix || "");

    // Level 2: exact match on prefix, before-pipe, or clean venue name
    if (venuePrefix === company || beforePipe === company || venueName === company) {
      return 2;
    }

    // Level 1: safe boundary fallback (requires >= 3 chars to avoid overly broad substrings like "rock")
    if (company.length >= 3) {
      const hasWordPrefix = text =>
        text.startsWith(`${company} `) ||
        text.startsWith(`${company}|`) ||
        text.startsWith(`${company}-`);

      if (hasWordPrefix(venuePrefix) || hasWordPrefix(beforePipe) || hasWordPrefix(venueName)) {
        return 1;
      }
    }

    return 0;
  }

  function venueMatchesImportedCompany(venue, companyName) {
    return venueCompanyMatchLevel(venue, companyName) > 0;
  }

  function filterVenuesByImportedCompany(cityVenues, companyName) {
    const exactMatches = cityVenues.filter(venue => venueCompanyMatchLevel(venue, companyName) === 2);
    if (exactMatches.length) return exactMatches;
    return cityVenues.filter(venue => venueCompanyMatchLevel(venue, companyName) === 1);
  }

  function findVenueCandidates(
    venues,
    city,
    requiredCompanyName = ""
  ) {
    const cityVenues =
      venues
        .map(
          parseVenueOption
        )
        .filter(
          venue =>
            venue.id >
              0 &&
            venue.city?.id ===
              city.id
        );

    if (
      String(
        requiredCompanyName ||
        ""
      ).trim()
    ) {
      return filterVenuesByImportedCompany(
        cityVenues,
        requiredCompanyName
      );
    }

    const configuredPrefixes =
      getClubPrefixes();

    const allowed =
      enabledPrefixes();

    if (
      configuredPrefixes.length &&
      !allowed.size
    ) {
      return [];
    }

    return cityVenues.filter(
      venue =>
        !configuredPrefixes.length ||
        allowed.has(
          normalize(
            venue.prefix
          )
        )
    );
  }

  function priceForFame(fame) {
    const level =
      Number(
        fame
      );

    if (
      Object.prototype.hasOwnProperty.call(
        LEVEL_TO_PRICE,
        level
      )
    ) {
      return LEVEL_TO_PRICE[
        level
      ];
    }

    return level >
      21
      ? LEVEL_TO_PRICE[21]
      : LEVEL_TO_PRICE[0];
  }

  function readOverrides() {
    const riderText =
      document
        .getElementById(
          "pmui-rider-override"
        )
        ?.value.trim() ||
      "";

    const cutText =
      document
        .getElementById(
          "pmui-artist-cut-override"
        )
        ?.value.trim() ||
      "";

    const priceText =
      document
        .getElementById(
          "pmui-ticket-override"
        )
        ?.value.trim() ||
      "";

    const errors = [];

    let rider =
      null;

    let artistCut =
      null;

    let ticketPrice =
      null;

    if (riderText) {
      if (
        !/^\d+$/.test(
          riderText
        )
      ) {
        errors.push(
          "Rider override must be a whole number. / O rider deve ser um número inteiro."
        );
      } else {
        rider =
          Number(
            riderText
          );
      }
    }

    if (cutText) {
      const normalizedCut =
        cutText
          .replace(
            "%",
            ""
          )
          .replace(
            ",",
            "."
          )
          .trim();

      artistCut =
        Number(
          normalizedCut
        );

      if (
        !Number.isFinite(
          artistCut
        ) ||
        artistCut <
          0 ||
        artistCut >
          100
      ) {
        errors.push(
          "Artist cut must be between 0 and 100. / A percentagem deve estar entre 0 e 100."
        );
      }
    }

    if (priceText) {
      const normalizedPrice =
        priceText
          .replace(
            ",",
            "."
          )
          .trim();

      ticketPrice =
        Number(
          normalizedPrice
        );

      if (
        !Number.isFinite(
          ticketPrice
        ) ||
        ticketPrice <
          0
      ) {
        errors.push(
          "Ticket price must be a valid number. / O preço deve ser um número válido."
        );
      }
    }

    return {
      rider,
      artistCut,
      ticketPrice,
      errors
    };
  }

  function parseRouteLine(
    line,
    defaultYear,
    defaultTime
  ) {
    const raw =
      String(
        line ||
        ""
      )
        .replace(
          /\u00a0/g,
          " "
        )
        .trim()
        .replace(
          /[ \t]+/g,
          " "
        );

    if (!raw) {
      return [];
    }

    const fail =
      message => [
        {
          error:
            `${message}: ${raw}`
        }
      ];

    const createEntry =
      (
        cityText,
        dateText,
        timeText
      ) => {
        const cleanedCity =
          String(
            cityText ||
            ""
          )
            .replace(
              /^[,;\-–—\s]+|[,;\-–—\s]+$/g,
              ""
            )
            .trim();

        const date =
          dateToIso(
            dateText,
            defaultYear
          );

        const time =
          normalizeTime(
            timeText,
            defaultTime
          );

        const city =
          cityByAnyName(
            cleanedCity
          );

        if (!date) {
          return {
            error:
              `Data inválida / Invalid date (${dateText})`
          };
        }

        if (!cleanedCity || !city) {
          return {
            error:
              `Cidade não reconhecida / Unknown city (${cleanedCity || "vazia"})`
          };
        }

        if (!/^\d{2}:\d{2}$/.test(time)) {
          return {
            error:
              `Horário inválido / Invalid time (${timeText})`
          };
        }

        return {
          date,

          city,

          cityName:
            city.name,

          time
        };
      };

    const validateEntries =
      entries => {
        const invalid =
          entries.find(
            entry =>
              entry.error
          );

        return invalid
          ? fail(
              invalid.error
            )
          : entries;
      };

    const datePattern =
      "(?:\\d{4}\\s*-\\s*\\d{1,2}\\s*-\\s*\\d{1,2}|" +
      "\\d{1,2}\\s*[.\\/-]\\s*\\d{1,2}(?:\\s*[.\\/-]\\s*(?:\\d{2}|\\d{4}))?|" +
      "\\d{1,2}\\s+\\d{1,2}(?:\\s+(?:\\d{2}|\\d{4}))?)";

    /* Cidade, data, horário */
    let match =
      raw.match(
        new RegExp(
          `^(.+?)\\s*,\\s*(${datePattern})\\s*,\\s*(\\d{1,2}:\\d{2})$`,
          "i"
        )
      );

    if (match) {
      return validateEntries(
        [
          createEntry(
            match[1],
            match[2],
            match[3]
          )
        ]
      );
    }

    /* A rota normal começa pela data. */
    match =
      raw.match(
        new RegExp(
          `^(${datePattern})\\s+(.+)$`,
          "i"
        )
      );

    if (!match) {
      return fail(
        "Não foi possível identificar a data / Could not identify the date"
      );
    }

    const dateText =
      match[1];

    const remainder =
      match[2]
        .trim();

    if (
      !dateToIso(
        dateText,
        defaultYear
      )
    ) {
      return fail(
        `Data inválida / Invalid date (${dateText})`
      );
    }

    const timeMatches =
      [
        ...remainder.matchAll(
          /\d{1,2}:\d{2}/g
        )
      ];

    if (
      timeMatches.length >
      2
    ) {
      return fail(
        "Foram encontrados mais de dois horários / More than two times were found"
      );
    }

    if (
      timeMatches.length ===
      2
    ) {
      const first =
        timeMatches[0];

      const second =
        timeMatches[1];

      const beforeFirst =
        remainder
          .slice(
            0,
            first.index
          )
          .trim();

      const betweenTimes =
        remainder
          .slice(
            first.index +
            first[0].length,
            second.index
          )
          .trim();

      const afterSecond =
        remainder
          .slice(
            second.index +
            second[0].length
          )
          .trim();

      /* Data Cidade 1 Hora 1 Cidade 2 Hora 2 */
      if (
        beforeFirst &&
        betweenTimes &&
        !afterSecond
      ) {
        return validateEntries(
          [
            createEntry(
              beforeFirst,
              dateText,
              first[0]
            ),

            createEntry(
              betweenTimes,
              dateText,
              second[0]
            )
          ]
        );
      }

      /* Data Hora 1 Cidade 1 Hora 2 Cidade 2 */
      if (
        !beforeFirst &&
        betweenTimes &&
        afterSecond
      ) {
        return validateEntries(
          [
            createEntry(
              betweenTimes,
              dateText,
              first[0]
            ),

            createEntry(
              afterSecond,
              dateText,
              second[0]
            )
          ]
        );
      }

      return fail(
        "Formato de rota dupla inválido / Invalid two-city route format"
      );
    }

    if (
      timeMatches.length ===
      1
    ) {
      const foundTime =
        timeMatches[0];

      const beforeTime =
        remainder
          .slice(
            0,
            foundTime.index
          )
          .trim();

      const afterTime =
        remainder
          .slice(
            foundTime.index +
            foundTime[0].length
          )
          .trim();

      /* Data Cidade Hora, incluindo Paris18:00. */
      if (
        beforeTime &&
        !afterTime
      ) {
        return validateEntries(
          [
            createEntry(
              beforeTime,
              dateText,
              foundTime[0]
            )
          ]
        );
      }

      /* Data Hora Cidade. */
      if (
        !beforeTime &&
        afterTime
      ) {
        return validateEntries(
          [
            createEntry(
              afterTime,
              dateText,
              foundTime[0]
            )
          ]
        );
      }

      return fail(
        "Não foi possível separar a cidade e o horário / Could not separate city and time"
      );
    }

    /* Sem horário escrito: usa o horário padrão. Duas colunas largas
       continuam a significar duas cidades, às 12:00 e às 22:00. */
    const cityColumns =
      remainder
        .split(
          /\t+| {2,}/
        )
        .map(
          value =>
            value.trim()
        )
        .filter(Boolean);

    if (
      cityColumns.length ===
      2
    ) {
      return validateEntries(
        [
          createEntry(
            cityColumns[0],
            dateText,
            "12:00"
          ),

          createEntry(
            cityColumns[1],
            dateText,
            "22:00"
          )
        ]
      );
    }

    return validateEntries(
      [
        createEntry(
          remainder,
          dateText,
          defaultTime
        )
      ]
    );
  }

  function parseRouteText(
    text,
    defaultYear,
    defaultTime
  ) {
    const shows =
      [];

    String(
      text ||
      ""
    )
      .split(
        /\r?\n/
      )
      .map(
        line =>
          line.trim()
      )
      .filter(Boolean)
      .forEach(
        line => {
          parseRouteLine(
            line,
            defaultYear,
            defaultTime
          ).forEach(
            entry => {
              if (entry.error) {
                shows.push(
                  entry
                );

                return;
              }

              shows.push(
                {
                  cityId:
                    entry.city?.id ||
                    0,

                  cityName:
                    entry.city?.name ||
                    entry.cityName ||
                    "",

                  date:
                    entry.date,

                  time:
                    entry.time,

                  status:
                    "pending",

                  message:
                    ""
                }
              );
            }
          );
        }
      );

    return shows;
  }

  function parseCsv(text) {
    const clean =
      String(
        text ||
        ""
      ).replace(
        /^\uFEFF/,
        ""
      );

    const firstLine =
      clean
        .split(
          /\r?\n/
        )
        .find(
          line =>
            line.trim()
        ) ||
      "";

    const delimiter =
      (
        firstLine.match(
          /;/g
        ) ||
        []
      ).length >
      (
        firstLine.match(
          /,/g
        ) ||
        []
      ).length
        ? ";"
        : ",";

    const rows = [];

    let row =
      [];

    let cell =
      "";

    let quoted =
      false;

    for (
      let index = 0;
      index <
      clean.length;
      index++
    ) {
      const character =
        clean[index];

      if (quoted) {
        if (
          character ===
            '"' &&
          clean[index + 1] ===
            '"'
        ) {
          cell +=
            '"';

          index++;
        } else if (
          character ===
          '"'
        ) {
          quoted =
            false;
        } else {
          cell +=
            character;
        }
      } else if (
        character ===
        '"'
      ) {
        quoted =
          true;
      } else if (
        character ===
        delimiter
      ) {
        row.push(
          cell.trim()
        );

        cell =
          "";
      } else if (
        character ===
        "\n"
      ) {
        row.push(
          cell
            .replace(
              /\r$/,
              ""
            )
            .trim()
        );

        if (
          row.some(
            value =>
              value !==
              ""
          )
        ) {
          rows.push(
            row
          );
        }

        row = [];
        cell =
          "";
      } else {
        cell +=
          character;
      }
    }

    row.push(
      cell
        .replace(
          /\r$/,
          ""
        )
        .trim()
    );

    if (
      row.some(
        value =>
          value !==
          ""
      )
    ) {
      rows.push(
        row
      );
    }

    return rows;
  }

  function getGoogleSheetsDownloadUrl(rawUrl) {
    const value =
      String(
        rawUrl ||
        ""
      ).trim();

    if (!value) {
      throw new Error(
        "Paste a Google Sheets link. / Cole um link do Google Sheets."
      );
    }

    if (
      !/^https?:\/\/docs\.google\.com\/spreadsheets\//i.test(
        value
      )
    ) {
      throw new Error(
        "This does not look like a Google Sheets link. / Este link não parece ser do Google Sheets."
      );
    }

    const publishedMatch =
      value.match(
        /\/spreadsheets\/d\/e\/([a-zA-Z0-9-_]+)/i
      );

    if (publishedMatch) {
      return (
        "https://docs.google.com/spreadsheets/d/e/" +
        `${publishedMatch[1]}/pub?output=xlsx`
      );
    }

    const normalMatch =
      value.match(
        /\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/i
      );

    if (!normalMatch) {
      throw new Error(
        "Could not find the spreadsheet ID. / Não foi possível encontrar o ID da planilha."
      );
    }

    return (
      "https://docs.google.com/spreadsheets/d/" +
      `${normalMatch[1]}/export?format=xlsx`
    );
  }

  function downloadGoogleSpreadsheet(rawUrl) {
    const url =
      getGoogleSheetsDownloadUrl(
        rawUrl
      );

    return new Promise(
      (
        resolve,
        reject
      ) => {
        if (
          typeof GM_xmlhttpRequest !==
          "function"
        ) {
          reject(
            new Error(
              "Google Sheets permission is unavailable. Reinstall or update the userscript. / " +
              "A permissão do Google Sheets não está disponível. Reinstale ou atualize o script."
            )
          );

          return;
        }

        GM_xmlhttpRequest({
          method:
            "GET",

          url,

          responseType:
            "arraybuffer",

          timeout:
            30000,

          onload(response) {
            if (
              response.status >=
                200 &&
              response.status <
                300 &&
              response.response
            ) {
              try {
                const bytes = new Uint8Array(response.response.slice(0, 256));
                const isZip = bytes.length >= 2 && bytes[0] === 0x50 && bytes[1] === 0x4b;
                if (!isZip) {
                  const headText = new TextDecoder("utf-8", { fatal: false }).decode(bytes).trim().toLowerCase();
                  if (/^<!doctype|^<html|^<head|^<script/.test(headText)) {
                    reject(
                      new Error(
                        "The Google Sheet returned a login/HTML page instead of a spreadsheet. Make sure sharing is set to 'Anyone with the link'. / " +
                        "O Google Sheets retornou uma página HTML/login em vez da planilha. Verifique se o compartilhamento está como 'Qualquer pessoa com o link'."
                      )
                    );
                    return;
                  }
                }
              } catch (_) {}

              resolve(
                response.response
              );

              return;
            }

            reject(
              new Error(
                `Google Sheets returned HTTP ${response.status}. ` +
                "Make sure the sheet is shared for link access. " +
                `/ O Google Sheets devolveu HTTP ${response.status}. ` +
                "Confirme que a planilha está partilhada através do link."
              )
            );
          },

          ontimeout() {
            reject(
              new Error(
                "Google Sheets download timed out. / O download do Google Sheets excedeu o tempo limite."
              )
            );
          },

          onerror() {
            reject(
              new Error(
                "The Google Sheet could not be downloaded. Check its sharing settings. / " +
                "Não foi possível descarregar a planilha. Verifique as definições de partilha."
              )
            );
          }
        });
      }
    );
  }

  function spreadsheetDateToIso(
    value,
    defaultYear
  ) {
    if (
      value instanceof
        Date &&
      !Number.isNaN(
        value.getTime()
      )
    ) {
      return (
        `${value.getFullYear()}-` +
        `${pad2(value.getMonth() + 1)}-` +
        `${pad2(value.getDate())}`
      );
    }

    if (
      typeof value ===
        "number" &&
      Number.isFinite(
        value
      ) &&
      value >
        20000
    ) {
      const parsed =
        XLSX.SSF.parse_date_code(
          value
        );

      if (parsed) {
        return (
          `${parsed.y}-` +
          `${pad2(parsed.m)}-` +
          `${pad2(parsed.d)}`
        );
      }
    }

    return dateToIso(
      value,
      defaultYear
    );
  }

  function spreadsheetTime(
    value,
    fallback
  ) {
    if (
      value instanceof
        Date &&
      !Number.isNaN(
        value.getTime()
      )
    ) {
      return (
        `${pad2(value.getHours())}:` +
        `${pad2(value.getMinutes())}`
      );
    }

    if (
      typeof value ===
        "number" &&
      Number.isFinite(
        value
      )
    ) {
      if (
        value >=
          0 &&
        value <
          1
      ) {
        const totalMinutes =
          Math.round(
            value *
            24 *
            60
          ) %
          (
            24 *
            60
          );

        return (
          `${pad2(Math.floor(totalMinutes / 60))}:` +
          `${pad2(totalMinutes % 60)}`
        );
      }

      if (
        value >=
          0 &&
        value <=
          5 &&
        TIMES[
          value
        ]
      ) {
        return TIMES[
          value
        ];
      }
    }

    const raw =
      String(
        value ??
        ""
      ).trim();

    if (
      /^\d{3,4}$/.test(
        raw
      )
    ) {
      const padded =
        raw.padStart(
          4,
          "0"
        );

      const hours =
        Number(
          padded.slice(
            0,
            2
          )
        );

      const minutes =
        Number(
          padded.slice(
            2
          )
        );

      if (
        hours <=
          23 &&
        minutes <=
          59
      ) {
        return (
          `${pad2(hours)}:` +
          `${pad2(minutes)}`
        );
      }
    }

    return normalizeTime(
      raw,
      fallback
    );
  }

  function routeLine(
    city,
    date,
    time
  ) {
    return (
      `${city.name}, ` +
      `${isoToDisplay(date).replace(/\./g, "/")}, ` +
      `${time}`
    );
  }

  function rowsToRouteLines(
    rows,
    sheetName,
    defaultYear,
    defaultTime
  ) {
    const lines =
      [];

    const problems =
      [];

    const seen =
      new Set();

    function addLine(
      city,
      date,
      time,
      rowNumber
    ) {
      if (
        !city ||
        !date ||
        !time
      ) {
        problems.push(
          `${sheetName}, row ${rowNumber}: invalid city, date or time. / ` +
          `${sheetName}, linha ${rowNumber}: cidade, data ou hora inválida.`
        );

        return;
      }

      const line =
        routeLine(
          city,
          date,
          time
        );

      const key =
        normalize(
          line
        );

      if (
        !seen.has(
          key
        )
      ) {
        seen.add(
          key
        );

        lines.push(
          line
        );
      }
    }

    if (
      !Array.isArray(
        rows
      ) ||
      !rows.length
    ) {
      return {
        lines,

        problems: [
          "The selected sheet is empty. / A aba selecionada está vazia."
        ]
      };
    }

    let headerRowIndex =
      -1;

    let cityIndex =
      -1;

    let dateIndex =
      -1;

    let timeIndex =
      -1;

    const cityHeaders = [
      "city",
      "cidade",
      "location",
      "local",
      "town"
    ];

    const dateHeaders = [
      "date",
      "data",
      "show date",
      "concert date",
      "day",
      "dia"
    ];

    const timeHeaders = [
      "time",
      "hora",
      "hour",
      "horario",
      "horário",
      "show time"
    ];

    for (
      let index = 0;
      index <
      Math.min(
        rows.length,
        12
      );
      index++
    ) {
      const headers =
        (
          rows[index] ||
          []
        ).map(
          value =>
            normalize(
              value
            )
        );

      const foundCity =
        headers.findIndex(
          header =>
            cityHeaders.some(
              name =>
                header ===
                normalize(
                  name
                )
            )
        );

      const foundDate =
        headers.findIndex(
          header =>
            dateHeaders.some(
              name =>
                header ===
                normalize(
                  name
                )
            )
        );

      const foundTime =
        headers.findIndex(
          header =>
            timeHeaders.some(
              name =>
                header ===
                normalize(
                  name
                )
            )
        );

      if (
        foundCity >=
          0 &&
        foundDate >=
          0
      ) {
        headerRowIndex =
          index;

        cityIndex =
          foundCity;

        dateIndex =
          foundDate;

        timeIndex =
          foundTime;

        break;
      }
    }

    if (
      headerRowIndex >=
      0
    ) {
      rows
        .slice(
          headerRowIndex +
          1
        )
        .forEach(
          (
            row,
            offset
          ) => {
            if (
              !(
                row ||
                []
              ).some(
                value =>
                  String(
                    value ??
                    ""
                  ).trim()
              )
            ) {
              return;
            }

            const rowNumber =
              headerRowIndex +
              offset +
              2;

            const city =
              cityByAnyName(
                row[
                  cityIndex
                ]
              );

            const date =
              spreadsheetDateToIso(
                row[
                  dateIndex
                ],
                defaultYear
              );

            const time =
              timeIndex >=
              0
                ? spreadsheetTime(
                    row[
                      timeIndex
                    ],
                    defaultTime
                  )
                : defaultTime;

            addLine(
              city,
              date,
              time,
              rowNumber
            );
          }
        );

      return {
        lines,
        problems
      };
    }

    rows.forEach(
      (
        row,
        index
      ) => {
        const rowNumber =
          index +
          1;

        const cells =
          (
            row ||
            []
          ).filter(
            value =>
              String(
                value ??
                ""
              ).trim() !==
              ""
          );

        if (!cells.length) {
          return;
        }

        const dateCandidates =
          cells
            .map(
              (
                value,
                cellIndex
              ) => ({
                cellIndex,

                date:
                  spreadsheetDateToIso(
                    value,
                    defaultYear
                  )
              })
            )
            .filter(
              item =>
                item.date
            );

        const cityCandidates =
          cells
            .map(
              (
                value,
                cellIndex
              ) => ({
                cellIndex,

                city:
                  cityByAnyName(
                    value
                  )
              })
            )
            .filter(
              item =>
                item.city
            );

        const timeCandidates =
          cells
            .map(
              (
                value,
                cellIndex
              ) => {
                const raw =
                  String(
                    value ??
                    ""
                  ).trim();

                const isTimeLike =
                  (
                    value instanceof Date &&
                    !Number.isNaN(value.getTime()) &&
                    value.getFullYear() < 1901
                  ) ||
                  (
                    typeof value ===
                      "number" &&
                    value >=
                      0 &&
                    value <
                      1
                  ) ||
                  /^\d{1,2}:\d{2}(?::\d{2})?$/.test(
                    raw
                  ) ||
                  /^\d{3,4}$/.test(
                    raw
                  );

                return {
                  cellIndex,

                  time:
                    isTimeLike
                      ? spreadsheetTime(
                          value,
                          ""
                        )
                      : ""
                };
              }
            )
            .filter(
              item =>
                item.time
            );

        if (
          dateCandidates.length &&
          cityCandidates.length
        ) {
          const date =
            dateCandidates[0].date;

          cityCandidates.forEach(
            (
              cityItem,
              cityPosition
            ) => {
              const closestTime =
                timeCandidates
                  .slice()
                  .sort(
                    (
                      first,
                      second
                    ) =>
                      Math.abs(
                        first.cellIndex -
                        cityItem.cellIndex
                      ) -
                      Math.abs(
                        second.cellIndex -
                        cityItem.cellIndex
                      )
                  )[0];

              let time =
                closestTime?.time ||
                defaultTime;

              if (
                !closestTime &&
                cityCandidates.length ===
                  2
              ) {
                time =
                  cityPosition ===
                  0
                    ? normalizeTime(defaultTime, "22:00")
                    : pairedTime(defaultTime) || "14:00";
              }

              addLine(
                cityItem.city,
                date,
                time,
                rowNumber
              );
            }
          );

          return;
        }

        const attempts = [
          cells.join(
            ", "
          ),

          cells.join(
            " "
          ),

          cells.join(
            "  "
          )
        ];

        let parsed =
          [];

        for (
          const attempt of
          attempts
        ) {
          parsed =
            parseRouteLine(
              attempt,
              defaultYear,
              defaultTime
            ).filter(
              item =>
                !item.error &&
                item.city &&
                item.date &&
                item.time
            );

          if (
            parsed.length
          ) {
            break;
          }
        }

        if (
          parsed.length
        ) {
          parsed.forEach(
            item =>
              addLine(
                item.city,
                item.date,
                item.time,
                rowNumber
              )
          );
        } else {
          problems.push(
            `${sheetName}, row ${rowNumber}: could not detect a route. / ` +
            `${sheetName}, linha ${rowNumber}: não foi possível detetar uma rota.`
          );
        }
      }
    );

    return {
      lines,
      problems
    };
  }

  function headerIndex(
    headers,
    names
  ) {
    const normalized =
      headers.map(
        normalize
      );

    return normalized.findIndex(
      header =>
        names.some(
          name =>
            header ===
            normalize(
              name
            )
        )
    );
  }

  function rowsToTasks(
    rows,
    sheetName =
      "Import"
  ) {
    const tasksByArtist =
      new Map();

    const problems =
      [];

    function ensureTask({
      artistId,
      artistName,
      rider = null,
      artistCut = null,
      companyName = "",
      companyId = null,
      genre = "",
      genreCode = "",
      profileName = "",
      time1 = "",
      time2 = ""
    }) {
      const numericArtistId =
        Number(
          artistId
        );

      if (
        !tasksByArtist.has(
          numericArtistId
        )
      ) {
        tasksByArtist.set(
          numericArtistId,
          {
            id:
              `task-${Date.now()}-${Math.random()}`,

            artistId:
              numericArtistId,

            artistName:
              artistName ||
              `Artist ${numericArtistId}`,

            sourceType:
              "IMPORT",

            importedCompanyName:
              companyName ||
              "",

            importedCompanyId:
              companyId ||
              null,

            importedRider:
              rider,

            importedArtistCut:
              artistCut,

            genre:
              genre || "",

            genreCode:
              genreCode || genreCodeFor(genre),

            profileName:
              profileName || "",

            time1:
              time1 || "",

            time2:
              time2 || "",

            shows:
              []
          }
        );
      }

      const task =
        tasksByArtist.get(
          numericArtistId
        );

      if (
        (!task.artistName ||
          task.artistName ===
            `Artist ${numericArtistId}`) &&
        artistName
      ) {
        task.artistName =
          artistName;
      }

      if (
        !task.importedCompanyName &&
        companyName
      ) {
        task.importedCompanyName =
          companyName;
      }

      if (
        !task.importedCompanyId &&
        companyId
      ) {
        task.importedCompanyId =
          companyId;
      }

      if (
        task.importedRider ===
          null &&
        rider !==
          null
      ) {
        task.importedRider =
          rider;
      }

      if (
        task.importedArtistCut ===
          null &&
        artistCut !==
          null
      ) {
        task.importedArtistCut =
          artistCut;
      }

      if (!task.genre && genre) {
        task.genre = genre;
      }

      if (!task.genreCode && (genreCode || genre)) {
        task.genreCode = genreCode || genreCodeFor(genre);
      }

      if (!task.profileName && profileName) {
        task.profileName = profileName;
      }

      if (!task.time1 && time1) {
        task.time1 = time1;
      }

      if (!task.time2 && time2) {
        task.time2 = time2;
      }

      return task;
    }

    function addImportedShow({
      task,
      city,
      cityName,
      date,
      time,
      companyName,
      companyId,
      rider,
      artistCut,
      rowNumber
    }) {
      if (
        !city ||
        !date ||
        !time ||
        !String(
          companyName ||
          ""
        ).trim()
      ) {
        problems.push(
          `${sheetName}, row ${rowNumber}: invalid company, city, date or time. / ` +
          `${sheetName}, linha ${rowNumber}: companhia, cidade, data ou hora inválida.`
        );

        return;
      }

      task.shows.push(
        {
          cityId:
            city.id,

          cityName:
            city.name ||
            cityName ||
            "",

          date,

          time,

          sourceType:
            "IMPORT",

          importedCompanyName:
            String(
              companyName
            ).trim(),

          importedCompanyId:
            companyId ||
            null,

          importedRider:
            rider,

          importedArtistCut:
            artistCut,

          status:
            "pending",

          message:
            "",

          venue:
            ""
        }
      );
    }

    if (
      !Array.isArray(
        rows
      ) ||
      !rows.length
    ) {
      return {
        tasks:
          [],

        problems: [
          "The sheet is empty. / A folha está vazia."
        ]
      };
    }

    const looksOriginal =
      rows
        .slice(
          1
        )
        .some(
          row =>
            row.length >=
              17 &&
            Number(
              row[0]
            ) &&
            dateToIso(
              row[6]
            )
        );

    if (looksOriginal) {
      rows
        .slice(
          1
        )
        .forEach(
          (
            columns,
            index
          ) => {
            if (
              !columns.some(
                value =>
                  String(
                    value ??
                    ""
                  ).trim()
              )
            ) {
              return;
            }

            const rowNumber =
              index +
              2;

            if (
              columns.length <
              17
            ) {
              problems.push(
                `${sheetName}, row ${rowNumber}: fewer than 17 columns. / ` +
                `${sheetName}, linha ${rowNumber}: menos de 17 colunas.`
              );

              return;
            }

            const artistId =
              Number(
                columns[0]
              );

            const artistName =
              String(
                columns[1] ||
                `Artist ${artistId}`
              ).trim();

            const genre =
              String(
                columns[2] ||
                ""
              ).trim();

            const companyName =
              String(
                columns[3] ||
                ""
              ).trim();

            const companyId =
              Number(
                columns[16]
              ) ||
              null;

            const artistCutValue =
              Number(
                String(
                  columns[4] ??
                  ""
                )
                  .replace(
                    "%",
                    ""
                  )
                  .replace(
                    ",",
                    "."
                  )
              );

            const riderValue =
              Number(
                String(
                  columns[5] ??
                  ""
                )
                  .replace(
                    /[^0-9.-]/g,
                    ""
                  )
              );

            const artistCut =
              Number.isFinite(
                artistCutValue
              )
                ? artistCutValue
                : null;

            const rider =
              Number.isFinite(
                riderValue
              )
                ? riderValue
                : null;

            const date =
              dateToIso(
                columns[6]
              );

            if (
              !artistId ||
              !companyName ||
              !date
            ) {
              problems.push(
                `${sheetName}, row ${rowNumber}: invalid artist, company or date. / ` +
                `${sheetName}, linha ${rowNumber}: artista, companhia ou data inválida.`
              );

              return;
            }

            const task =
              ensureTask(
                {
                  artistId,
                  artistName,
                  rider,
                  artistCut,
                  companyName,
                  companyId,
                  genre,
                  genreCode: genreCodeFor(genre),
                  time1: normalizeTime(columns[8], ""),
                  time2: normalizeTime(columns[10], "")
                }
              );

            [
              {
                cityId:
                  Number(
                    columns[12]
                  ),

                cityName:
                  columns[7],

                time:
                  columns[8]
              },

              {
                cityId:
                  Number(
                    columns[13]
                  ),

                cityName:
                  columns[9],

                time:
                  columns[10]
              }
            ].forEach(
              entry => {
                if (
                  !entry.cityId &&
                  !String(
                    entry.cityName ||
                    ""
                  ).trim()
                ) {
                  return;
                }

                const city =
                  cityById(
                    entry.cityId
                  ) ||
                  cityByAnyName(
                    entry.cityName
                  );

                addImportedShow(
                  {
                    task,
                    city,
                    cityName:
                      entry.cityName,
                    date,
                    time:
                      normalizeTime(
                        entry.time,
                        ""
                      ),
                    companyName,
                    companyId,
                    rider,
                    artistCut,
                    rowNumber
                  }
                );
              }
            );
          }
        );

      return {
        tasks: [
          ...tasksByArtist.values()
        ],

        problems
      };
    }

    const headers =
      rows[0].map(
        value =>
          String(
            value ??
            ""
          ).trim()
      );

    const artistIdIndex =
      headerIndex(
        headers,
        [
          "artist id",
          "artistid",
          "id artista",
          "id do artista",
          "artista id"
        ]
      );

    const artistUrlIndex =
      headerIndex(
        headers,
        [
          "artist url",
          "url artista",
          "url do artista",
          "artist link",
          "link artista",
          "link do artista"
        ]
      );

    const artistNameIndex =
      headerIndex(
        headers,
        [
          "artist",
          "artist name",
          "artista",
          "nome artista",
          "nome do artista"
        ]
      );

    const genreIndex =
      headerIndex(
        headers,
        [
          "genre",
          "artist genre",
          "gênero",
          "genero",
          "gênero do artista",
          "genero do artista"
        ]
      );

    const genreCodeIndex =
      headerIndex(
        headers,
        [
          "genre code",
          "código do gênero",
          "codigo do genero",
          "sigla do gênero",
          "sigla do genero"
        ]
      );

    const profileNameIndex =
      headerIndex(
        headers,
        [
          "tour",
          "tour name",
          "tour profile",
          "profile",
          "route",
          "route name",
          "turnê",
          "turne",
          "nome da turnê",
          "nome da turne",
          "rota",
          "nome da rota",
          "perfil"
        ]
      );

    const companyIndex =
      headerIndex(
        headers,
        [
          "company",
          "company name",
          "companhia",
          "nome da companhia",
          "network",
          "rede",
          "club chain",
          "chain",
          "cadeia"
        ]
      );

    const companyIdIndex =
      headerIndex(
        headers,
        [
          "company id",
          "id company",
          "id da companhia",
          "id companhia",
          "network id",
          "id da rede"
        ]
      );

    const cityIndex =
      headerIndex(
        headers,
        [
          "city",
          "cidade"
        ]
      );

    const dateIndex =
      headerIndex(
        headers,
        [
          "date",
          "data"
        ]
      );

    const timeIndex =
      headerIndex(
        headers,
        [
          "time",
          "hora",
          "horário",
          "horario"
        ]
      );

    const riderIndex =
      headerIndex(
        headers,
        [
          "rider",
          "rider limit",
          "limite rider",
          "limite do rider",
          "limite de exigências",
          "limite de exigencias",
          "limite de exigências (m$)",
          "limite de exigencias (m$)"
        ]
      );

    const cutIndex =
      headerIndex(
        headers,
        [
          "artist cut",
          "artist cut %",
          "parte artista",
          "parte do artista",
          "parte do artista (%)",
          "percentagem artista",
          "porcentagem artista"
        ]
      );

    if (
      (
        artistIdIndex <
          0 &&
        artistUrlIndex <
          0
      ) ||
      companyIndex <
        0 ||
      cityIndex <
        0 ||
      dateIndex <
        0 ||
      timeIndex <
        0
    ) {
      return {
        tasks:
          [],

        problems: [
          "Could not detect Artist ID/URL, Company, City, Date and Time columns. / Não foi possível detetar as colunas Artista ID/URL, Companhia, Cidade, Data e Hora."
        ]
      };
    }

    rows
      .slice(
        1
      )
      .forEach(
        (
          columns,
          index
        ) => {
          if (
            !columns.some(
              value =>
                String(
                  value ??
                  ""
                ).trim()
            )
          ) {
            return;
          }

          const rowNumber =
            index +
            2;

          const artistId =
            artistIdIndex >=
              0
              ? Number(
                  columns[
                    artistIdIndex
                  ]
                )
              : parseArtistId(
                  columns[
                    artistUrlIndex
                  ]
                );

          const artistName =
            artistNameIndex >=
              0
              ? String(
                  columns[
                    artistNameIndex
                  ] ||
                  ""
                ).trim()
              : `Artist ${artistId}`;

          const genre =
            genreIndex >= 0
              ? String(columns[genreIndex] || "").trim()
              : "";

          const genreCode =
            genreCodeIndex >= 0
              ? String(columns[genreCodeIndex] || "").trim().toUpperCase()
              : genreCodeFor(genre);

          const profileName =
            profileNameIndex >= 0
              ? String(columns[profileNameIndex] || "").trim()
              : "";

          const companyName =
            String(
              columns[
                companyIndex
              ] ||
              ""
            ).trim();

          const companyId =
            companyIdIndex >=
              0
              ? Number(
                  columns[
                    companyIdIndex
                  ]
                ) ||
                null
              : null;

          const city =
            cityByAnyName(
              columns[
                cityIndex
              ]
            );

          const date =
            spreadsheetDateToIso(
              columns[
                dateIndex
              ],
              new Date()
                .getFullYear()
            );

          const time =
            spreadsheetTime(
              columns[
                timeIndex
              ],
              ""
            );

          const riderValue =
            riderIndex >=
              0 &&
            String(
              columns[
                riderIndex
              ] ??
              ""
            ).trim() !==
              ""
              ? Number(
                  String(
                    columns[
                      riderIndex
                    ]
                  ).replace(
                    /[^0-9.-]/g,
                    ""
                  )
                )
              : null;

          const artistCutValue =
            cutIndex >=
              0 &&
            String(
              columns[
                cutIndex
              ] ??
              ""
            ).trim() !==
              ""
              ? Number(
                  String(
                    columns[
                      cutIndex
                    ]
                  )
                    .replace(
                      "%",
                      ""
                    )
                    .replace(
                      ",",
                      "."
                    )
                )
              : null;

          const rider =
            Number.isFinite(
              riderValue
            )
              ? riderValue
              : null;

          const artistCut =
            Number.isFinite(
              artistCutValue
            )
              ? artistCutValue
              : null;

          if (
            !artistId ||
            !companyName ||
            !city ||
            !date ||
            !time
          ) {
            problems.push(
              `${sheetName}, row ${rowNumber}: invalid artist, company, city, date or time. / ` +
              `${sheetName}, linha ${rowNumber}: artista, companhia, cidade, data ou hora inválida.`
            );

            return;
          }

          const task =
            ensureTask(
              {
                artistId,
                artistName,
                rider,
                artistCut,
                companyName,
                companyId,
                genre,
                genreCode,
                profileName,
                time1: time,
                time2: ""
              }
            );

          addImportedShow(
            {
              task,
              city,
              cityName:
                columns[
                  cityIndex
                ],
              date,
              time,
              companyName,
              companyId,
              rider,
              artistCut,
              rowNumber
            }
          );
        }
      );

    return {
      tasks: [
        ...tasksByArtist.values()
      ],

      problems
    };
  }

  let report =
    readJson(
      KEYS.report,
      []
    );

  if (
    !Array.isArray(
      report
    )
  ) {
    report =
      [];

    writeJson(
      KEYS.report,
      report
    );
  }

  let tourQueue =
    readJson(
      KEYS.queue,
      []
    );

  if (
    !Array.isArray(
      tourQueue
    )
  ) {
    tourQueue =
      [];

    writeJson(
      KEYS.queue,
      tourQueue
    );
  }

  let stopRequested =
    false;

  let queueRunning =
    false;

  let importRunning =
    false;

  let importPreviewTasks =
    [];

  let importProblems =
    [];

  let googleWorkbook =
    null;

  let googleWorkbookName =
    "Google Sheets";

  let draggedTaskId =
    null;

  const HARD_STOP_EVENT =
    "pmui-unified-invites-hard-stop-v412";

  const runTimeouts =
    new Set();

  function trackedRunTimeout(callback, milliseconds) {
    const timer = setTimeout(
      () => {
        runTimeouts.delete(timer);
        callback();
      },
      milliseconds
    );

    runTimeouts.add(timer);
    return timer;
  }

  function clearRunTimeouts() {
    for (const timer of runTimeouts) {
      clearTimeout(timer);
    }

    runTimeouts.clear();
  }

  function readHardStop() {
    return readJson(
      KEYS.hardStop,
      null
    );
  }

  function hardStopMatchesRun(run) {
    if (!run) {
      return false;
    }

    const stop = readHardStop();

    if (!stop?.at) {
      return false;
    }

    if (
      stop.runId &&
      String(stop.runId) === String(run.id)
    ) {
      return true;
    }

    const createdAt = Date.parse(run.createdAt || 0) || 0;
    return Number(stop.at) >= createdAt;
  }

  function broadcastHardStop(run = null) {
    const payload = {
      at: Date.now(),
      runId: run?.id || null
    };

    writeJson(
      KEYS.hardStop,
      payload
    );

    try {
      unsafeWindow.__PMUI_UNIFIED_INVITES_HARD_STOP__ = payload;
    } catch (_) {}

    try {
      window.dispatchEvent(
        new CustomEvent(
          HARD_STOP_EVENT,
          { detail: payload }
        )
      );
    } catch (_) {}

    return payload;
  }

  function applyHardStopLocally() {
    stopRequested = true;
    queueRunning = false;
    importRunning = false;
    clearRunTimeouts();
    if (typeof syncQuickStopButton === "function") syncQuickStopButton();
  }

  const onStorageHardStop = event => {
    if (event.key === KEYS.hardStop) {
      applyHardStopLocally();
    }
  };
  let gmHardStopListenerId = null;

  window.addEventListener(
    HARD_STOP_EVENT,
    applyHardStopLocally
  );

  window.addEventListener(
    "storage",
    onStorageHardStop
  );

  if (
    typeof GM_addValueChangeListener ===
    "function"
  ) {
    try {
      gmHardStopListenerId = GM_addValueChangeListener(
        KEYS.hardStop,
        (
          _key,
          _oldValue,
          newValue,
          remote
        ) => {
          if (
            remote &&
            newValue
          ) {
            applyHardStopLocally();
          }
        }
      );
    } catch (_) {}
  }

  if (!document.getElementById("pmui-font-awesome-v3")) {
    const fontAwesome =
      document.createElement(
        "link"
      );

    fontAwesome.id =
      "pmui-font-awesome-v3";

    fontAwesome.rel =
      "stylesheet";

    fontAwesome.href =
      "https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css";

    document.head.appendChild(
      fontAwesome
    );
  }

  // v5.2.10: remove any legacy launcher left by an older injected copy.
  document.getElementById("pm-unified-invites-launcher-v3")?.remove();

  const panel =
    document.createElement(
      "div"
    );

  panel.id =
    "pm-unified-invites-panel-v3";

  panel.style.cssText = `
    position:fixed;
    right:calc(16px + env(safe-area-inset-right,0px));
    bottom:calc(70px + env(safe-area-inset-bottom,0px));
    z-index:2147483646;
    width:min(740px, calc(100vw - 32px));
    min-width:0;
    max-width:none;
    max-height:calc(100vh - 86px);
    overflow-y:auto;
    overflow-x:hidden;
    scrollbar-gutter:stable;
    box-sizing:border-box;
    padding:12px;
    border:1px solid ${THEME.panelBorder};
    border-radius:12px;
    background:${THEME.panel};
    box-shadow:${THEME.shadow};
    color:${THEME.text};
    font-family:${THEME.font};
    font-size:12px;
    display:none;
  `;

  panel.innerHTML = `
    <div class="pmui-header">
      <span class="pmui-brand-icon pmw-shell-icon" style="font-size:17px;line-height:1;" aria-hidden="true">🎶</span>

      <div class="pmui-brand-text">
        <div class="pmui-title">Cia - Convites para Bandas</div>
        <div class="pmui-subtitle">Configure, revise e envie os convites</div>
      </div>

      <div class="pmui-language-switch" style="display:none!important;" aria-hidden="true">
        <button id="pmui-lang-en" type="button">EN</button>
        <button id="pmui-lang-pt" type="button">PT</button>
      </div>

      <button
        id="pmui-minimize"
        class="pmui-win-btn pmui-min-btn"
        type="button"
        title="Minimizar ou expandir"
        aria-label="Minimizar ou expandir"
      >−</button>

      <button
        id="pmui-close"
        class="pmui-close pmui-win-btn pmui-close-btn"
        type="button"
        title="Fechar painel"
        aria-label="Fechar painel"
      >
        <i class="fa-solid fa-xmark" aria-hidden="true"></i>
      </button>
    </div>

    <div class="pmui-tabs" role="tablist" aria-label="Seções do painel">
      <button
        id="pmui-tab-settings"
        class="pmui-tab"
        type="button"
      >
        <i class="fa-solid fa-gear" aria-hidden="true"></i>
        <span>Configurações</span>
      </button>

      <button
        id="pmui-tab-quick"
        class="pmui-tab"
        type="button"
      >
        <i class="fa-solid fa-route" aria-hidden="true"></i>
        <span>Criar Rota</span>
      </button>

      <button
        id="pmui-tab-import"
        class="pmui-tab"
        type="button"
        style="display:none!important;"
        aria-hidden="true"
        tabindex="-1"
      >
        <i class="fa-solid fa-file-arrow-up" aria-hidden="true"></i>
        <span>Importar</span>
      </button>

      <button
        id="pmui-tab-queue"
        class="pmui-tab"
        type="button"
      >
        <i class="fa-solid fa-layer-group" aria-hidden="true"></i>
        <span>Fila</span>
      </button>

      <button
        id="pmui-tab-logs"
        class="pmui-tab"
        type="button"
      >
        <i class="fa-solid fa-clock-rotate-left" aria-hidden="true"></i>
        <span>Histórico</span>
      </button>
    </div>

    <div id="pmui-page-notice" class="pmui-verify-balloon" style="display:none;margin:0 0 9px 0;flex-direction:column;gap:7px;">
      <div style="display:flex;align-items:flex-start;gap:8px;">
        <i class="fa-solid fa-triangle-exclamation" aria-hidden="true" style="margin-top:2px;color:#facc15;font-size:13px;flex-shrink:0;"></i>
        <div id="pmui-page-notice-text" style="line-height:1.4;"></div>
      </div>
      <div>
        <button id="pmui-page-notice-go" class="pmui-task-verify-btn" type="button" style="min-height:30px;padding:5px 11px;">
          <i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i>
          <span id="pmui-page-notice-btn-text">Abrir Enviar convite</span>
        </button>
      </div>
    </div>

    <details class="pmui-advanced">
      <summary>
        <span class="pmui-summary-main">
          <span class="pmui-summary-icon" aria-hidden="true">
            <i class="fa-solid fa-sliders"></i>
          </span>

          <span>
            <strong>Configurações avançadas</strong>
            <small>Locais, rider, porcentagem e ingresso</small>
          </span>
        </span>
      </summary>

      <div class="pmui-advanced-body">
        <div class="pmui-section-title">
          <i class="fa-solid fa-building" aria-hidden="true"></i>
          <span>Redes de clubes aceitas</span>
        </div>

        <div id="pmui-network-setup-guide" class="pmui-status">
          Para detectar todas as redes de clubes clique no botão Detectar. Verifique se todas apareceram corretamente e clique em Salvar.
        </div>

        <div class="pmui-prefix-edit-row">
          <input
            id="pmui-prefix-text"
            type="hidden"
          >

          <button
            id="pmui-prefix-detect-settings"
            class="pmui-secondary"
            type="button"
            title="Detectar redes a partir dos locais desta página"
          >
            <i class="fa-solid fa-wand-magic-sparkles" aria-hidden="true"></i>
            <span>Detectar</span>
          </button>

          <button
            id="pmui-prefix-save"
            class="pmui-secondary"
            type="button"
          >
            <i class="fa-solid fa-floppy-disk" aria-hidden="true"></i>
            <span>Salvar</span>
          </button>
        </div>

        <div
          id="pmui-prefix-save-status"
          class="pmui-small"
        >
          Use o início exato do nome exibido nos locais. Sem redes cadastradas, todos os locais serão aceitos.
        </div>

        <details
          id="pmui-prefix-dropdown"
          class="pmui-prefix-dropdown"
        >
          <summary>
            <span>
              <i class="fa-solid fa-list-check" aria-hidden="true"></i>
              Escolher redes ativas
            </span>

            <span
              id="pmui-prefix-count"
              class="pmui-prefix-count"
            >
              0 ativas
            </span>
          </summary>

          <div class="pmui-prefix-dropdown-body">
            <div
              id="pmui-prefixes"
              class="pmui-prefix-options"
            ></div>

            <div class="pmui-row pmui-row-compact">
              <button
                id="pmui-prefix-all"
                class="pmui-secondary"
                type="button"
              >
                <i class="fa-solid fa-check-double" aria-hidden="true"></i>
                <span>Marcar todas</span>
              </button>

              <button
                id="pmui-prefix-none"
                class="pmui-stop"
                type="button"
              >
                <i class="fa-solid fa-ban" aria-hidden="true"></i>
                <span>Desmarcar</span>
              </button>
            </div>
          </div>
        </details>

        <div class="pmui-divider"></div>

        <div class="pmui-section-title">
          <i class="fa-solid fa-pen-to-square" aria-hidden="true"></i>
          <span>Valores manuais</span>
          <span class="pmui-optional">opcional</span>
        </div>

        <div class="pmui-grid-overrides">
          <label>
            Limite de rider

            <input
              id="pmui-rider-override"
              inputmode="numeric"
              placeholder="Automático"
            >
          </label>

          <label>
            Porcentagem do artista

            <input
              id="pmui-artist-cut-override"
              inputmode="decimal"
              placeholder="Automático"
            >
          </label>

          <label class="pmui-ticket-row">
            Preço do ingresso

            <input
              id="pmui-ticket-override"
              inputmode="decimal"
              placeholder="Calculado pela fama"
            >
          </label>
        </div>
      </div>
    </details>

    <section id="pmui-quick-section">
      <details id="pmui-artist-card" class="pmui-card pmui-step-card" open>
        <summary class="pmui-step-summary">
          <div class="pmui-step-heading">
            <span class="pmui-step-number">1</span>
            <div>
              <strong>Escolha o artista e a rota</strong>
              <small>Use a página atual ou informe outro ID</small>
            </div>
          </div>
        </summary>

        <div class="pmui-step-body">
        <label class="pmui-block-label">
          Perfil de turnê
          <select id="pmui-quick-profile">
            <option value="">Manual ou Selecione a banda cadastrada</option>
          </select>
        </label>

        <div id="pmui-quick-profile-summary" class="pmui-small"></div>

        <label class="pmui-block-label">
          Rota guardada
          <select id="pmui-quick-saved-route">
            <option value="">Manual ou Selecione a rota cadastrada</option>
          </select>
        </label>

        <div id="pmui-quick-saved-route-summary" class="pmui-small"></div>

        <label class="pmui-block-label">
          URL ou ID do artista

          <div class="pmui-artist-edit-row">
            <input
              id="pmui-quick-artist"
              placeholder="Vazio = artista da página atual"
            >

            <button
              id="pmui-use-current-artist"
              class="pmui-secondary"
              type="button"
            >
              <i class="fa-solid fa-location-crosshairs" aria-hidden="true"></i>
              <span>Usar atual</span>
            </button>
          </div>
        </label>

        <div class="pmui-grid-two pmui-defaults-grid">
          <label>
            Ano padrão
            <select id="pmui-year"></select>
          </label>

          <label>
            Horário padrão
            <select id="pmui-time">
              ${
                TIMES
                  .map(
                    time =>
                      `<option value="${time}">${time}</option>`
                  )
                  .join("")
              }
            </select>
          </label>
        </div>
        </div>
      </details>

      <details class="pmui-card pmui-sheet-card">
        <summary>
          <span class="pmui-summary-main">
            <span class="pmui-summary-icon" aria-hidden="true">
              <i class="fa-solid fa-table"></i>
            </span>

            <span>
              <strong>Importar rota do Google Sheets</strong>
              <small>Opcional — a rota continua editável antes do envio</small>
            </span>
          </span>
        </summary>

        <div class="pmui-sheet-body">
          <label class="pmui-block-label">
            Link da planilha

            <div class="pmui-sheet-link-row">
              <input
                id="pmui-google-sheet-url"
                type="text"
                placeholder="Cole o link compartilhado"
              >

              <button
                id="pmui-google-sheet-load"
                class="pmui-secondary"
                type="button"
              >
                <i class="fa-solid fa-cloud-arrow-down" aria-hidden="true"></i>
                <span>Carregar</span>
              </button>
            </div>
          </label>

          <div
            id="pmui-google-sheet-status"
            class="pmui-small"
          >
            A planilha precisa estar visível para quem possui o link.
          </div>

          <div
            id="pmui-google-sheet-selector"
            class="pmui-sheet-selector"
            style="display:none;"
          >
            <label>
              Aba da planilha
              <select id="pmui-google-sheet-tab"></select>
            </label>

            <button
              id="pmui-google-sheet-import"
              class="pmui-start"
              type="button"
            >
              <i class="fa-solid fa-arrow-down-long" aria-hidden="true"></i>
              <span>Levar para a rota</span>
            </button>
          </div>
        </div>
      </details>

      <details id="pmui-route-card" class="pmui-card pmui-step-card" open>
        <summary class="pmui-step-summary">
          <div class="pmui-step-heading">
            <span class="pmui-step-number">2</span>
            <div>
              <strong>Cole ou revise a rota</strong>
              <small>Uma apresentação por linha</small>
            </div>
          </div>
        </summary>

        <div class="pmui-step-body">
        <label class="pmui-block-label pmui-route-label">
          Rota

          <textarea
            id="pmui-quick-text"
            placeholder="London, 25/07/2026, 22:00&#10;26/07 Paris&#10;27.07.2026 Amsterdam 12:00"
          ></textarea>
        </label>

        <div class="pmui-example-line">
          <i class="fa-solid fa-circle-info" aria-hidden="true"></i>
          <span>Exemplo: Cidade, data, horário. Ano e horário podem usar os padrões acima.</span>
        </div>

        <div class="pmui-action-grid">
          <button
            id="pmui-quick-start"
            class="pmui-start pmui-primary-action"
            type="button"
          >
            <i class="fa-solid fa-paper-plane" aria-hidden="true"></i>
            <span>Enviar agora</span>
          </button>

          <button
            id="pmui-add-task"
            class="pmui-secondary"
            type="button"
          >
            <i class="fa-solid fa-layer-group" aria-hidden="true"></i>
            <span>Adicionar à fila</span>
          </button>

          <button
            id="pmui-quick-stop"
            class="pmui-stop pmui-icon-action"
            type="button"
            title="Parar envio"
            disabled
          >
            <i class="fa-solid fa-stop" aria-hidden="true"></i>
            <span>Parar</span>
          </button>
        </div>

        <div
          id="pmui-quick-status"
          class="pmui-status"
        >
          Pronto para começar.
        </div>

        <div
          id="pmui-add-status"
          class="pmui-small"
        ></div>
        </div>
      </details>

    </section>

    <section
      id="pmui-queue-section"
      style="display:none;"
    >
      <div
        id="pmui-queue-status"
        class="pmui-status"
        style="margin:0 0 9px 0;"
      >
        Fila pronta.
      </div>

      <div class="pmui-card">
        <div class="pmui-card-heading pmui-queue-heading">
          <div class="pmui-step-heading pmui-step-heading-inline">
            <span class="pmui-step-number">3</span>
            <div>
              <strong>Fila de turnês</strong>
              <small>Envie vários artistas em sequência</small>
            </div>
          </div>

          <span class="pmui-count-badge">
            <span id="pmui-queue-count">0</span>
            na fila
          </span>
        </div>

        <div class="pmui-toolbar">
          <button
            id="pmui-export-queue"
            class="pmui-secondary"
            type="button"
          >
            <i class="fa-solid fa-floppy-disk" aria-hidden="true"></i>
            <span>Salvar fila</span>
          </button>

          <button
            id="pmui-reset-statuses"
            class="pmui-secondary"
            type="button"
          >
            <i class="fa-solid fa-rotate-left" aria-hidden="true"></i>
            <span>Reiniciar fila</span>
          </button>

          <button
            id="pmui-import-queue-json"
            class="pmui-stop"
            type="button"
          >
            <i class="fa-solid fa-trash-can" aria-hidden="true"></i>
            <span>Apagar fila</span>
          </button>

          <input
            id="pmui-import-queue-json-file"
            type="file"
            accept=".json,application/json"
            style="display:none;"
          >
        </div>

        <div id="pmui-queue-list"></div>

        <div class="pmui-action-grid pmui-queue-actions">
          <button
            id="pmui-queue-start"
            class="pmui-start"
            type="button"
          >
            <i class="fa-solid fa-play" aria-hidden="true"></i>
            <span>Iniciar fila</span>
          </button>

          <button
            id="pmui-queue-pause"
            class="pmui-pause"
            type="button"
          >
            <i class="fa-solid fa-pause" aria-hidden="true"></i>
            <span>Pausar</span>
          </button>

          <button
            id="pmui-queue-stop"
            class="pmui-stop"
            type="button"
          >
            <i class="fa-solid fa-stop" aria-hidden="true"></i>
            <span>Parar</span>
          </button>
        </div>

        <details id="pmui-queue-help" class="pmui-queue-help">
          <summary><i class="fa-solid fa-circle-info" aria-hidden="true"></i> <span>Como funciona a fila</span></summary>
          <div class="pmui-help-body">
            <p><strong>Iniciar fila:</strong> começa pelo primeiro convite pendente disponível.</p>
            <p><strong>Pausar:</strong> deixa a ação atual terminar e não inicia a próxima. O mesmo botão passa a Continuar.</p>
            <p><strong>Parar:</strong> encerra a sessão atual, mantendo a fila e o progresso.</p>
            <p><strong>Reiniciar fila:</strong> mantém os itens, mas volta todos os convites para pendente.</p>
            <p><strong>Apagar fila:</strong> remove todos os artistas, convites e progresso. O histórico é mantido.</p>
            <p><strong>Salvar fila:</strong> grava manualmente a fila; ela também é salva automaticamente.</p>
            <p><strong>Datas futuras:</strong> ficam guardadas até aparecerem no seletor de datas do Popmundo.</p>
            <p class="pmui-help-legend">⏳ Pendente · 🔄 Processando · ✅ Enviado · ❌ Falhou · ⚠️ Incerto · ⏸ Pausado</p>
          </div>
        </details>
      </div>
    </section>

    <section
      id="pmui-import-section"
      aria-hidden="true"
      style="display:none;"
    >
      <div class="pmui-card">
        <div class="pmui-section-hero">
          <span class="pmui-hero-icon" aria-hidden="true">
            <i class="fa-solid fa-file-excel"></i>
          </span>

          <div>
            <strong>Importar CSV ou Excel</strong>
            <small>Revise os artistas e envie agora ou adicione à fila</small>
          </div>
        </div>

        <label class="pmui-file-picker">
          <i class="fa-solid fa-cloud-arrow-up" aria-hidden="true"></i>
          <span>Selecionar arquivos</span>

          <input
            id="pmui-import-file"
            type="file"
            multiple
            accept=".csv,.xlsx,.xls,text/csv"
          >
        </label>

        <div class="pmui-small">
          Aceita o CSV original de 17 colunas ou planilhas com Artista ID/URL, Cidade, Data e Hora.
        </div>

        <div
          id="pmui-import-summary"
          class="pmui-status"
        >
          Nenhum arquivo carregado.
        </div>

        <div
          id="pmui-import-preview"
          class="pmui-import-preview"
        ></div>

        <div class="pmui-action-grid">
          <button
            id="pmui-import-start"
            class="pmui-start pmui-primary-action"
            type="button"
            disabled
          >
            <i class="fa-solid fa-paper-plane" aria-hidden="true"></i>
            <span>Enviar agora</span>
          </button>

          <button
            id="pmui-import-to-queue"
            class="pmui-secondary"
            type="button"
            disabled
          >
            <i class="fa-solid fa-layer-group" aria-hidden="true"></i>
            <span>Adicionar à fila</span>
          </button>

          <button
            id="pmui-import-stop"
            class="pmui-stop pmui-icon-action"
            type="button"
            disabled
          >
            <i class="fa-solid fa-stop" aria-hidden="true"></i>
            <span>Parar</span>
          </button>
        </div>

        <div
          id="pmui-import-run-status"
          class="pmui-status"
        >
          Pronto para enviar ou adicionar à fila.
        </div>
      </div>
    </section>

    <section
      id="pmui-logs-section"
      style="display:none;"
    >
      <div class="pmui-card pmui-report-card">
        <div class="pmui-card-heading pmui-log-heading">
          <div class="pmui-section-hero pmui-section-hero-compact">
            <span class="pmui-hero-icon" aria-hidden="true">
              <i class="fa-solid fa-list-check"></i>
            </span>

            <div>
              <strong>Histórico de convites</strong>
              <small>Resultados de todos os modos de envio</small>
            </div>
          </div>

          <div class="pmui-mini-row">
            <button
              id="pmui-copy-failed"
              class="pmui-stop"
              type="button"
              title="Copiar falhas"
            >
              <i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>
              <span>Falhas</span>
            </button>

            <button
              id="pmui-copy-report"
              class="pmui-secondary"
              type="button"
              title="Copiar relatório"
            >
              <i class="fa-solid fa-copy" aria-hidden="true"></i>
              <span>Copiar</span>
            </button>

            <button
              id="pmui-clear-report"
              class="pmui-secondary"
              type="button"
              title="Limpar histórico"
            >
              <i class="fa-solid fa-trash-can" aria-hidden="true"></i>
              <span>Limpar</span>
            </button>
          </div>
        </div>

        <div class="pmui-table-wrap">
          <table id="pmui-report">
            <thead>
              <tr>
                <th>#</th>
                <th>Modo</th>
                <th>ID</th>
                <th>Artista</th>
                <th>Data</th>
                <th>Cidade</th>
                <th>Local</th>
                <th>Hora</th>
                <th>Status</th>
                <th>Mensagem</th>
              </tr>
            </thead>

            <tbody></tbody>
          </table>
        </div>
      </div>
    </section>

    <section
      id="pmui-settings-section"
      style="display:none;"
    >
      <details id="pmui-settings-networks-card" class="pmui-card pmui-step-card" open>
        <summary class="pmui-step-summary">
          <div class="pmui-section-hero pmui-section-hero-compact">
            <span class="pmui-hero-icon"><i class="fa-solid fa-building"></i></span>
            <div><strong>Redes de clubes</strong><small>Cadastre os nomes das redes usadas em Criar Rota</small></div>
          </div>
        </summary>
        <div class="pmui-step-body">
          <div id="pmui-settings-networks"></div>
          <div id="pmui-settings-network-list" class="pmui-profile-list"></div>
        </div>
      </details>

      <details id="pmui-settings-profiles-card" class="pmui-card pmui-step-card" open>
        <summary class="pmui-step-summary">
          <div class="pmui-section-hero pmui-section-hero-compact">
            <span class="pmui-hero-icon"><i class="fa-solid fa-music"></i></span>
            <div><strong>Perfis das bandas</strong><small>Cadastre a banda desejada</small></div>
          </div>
        </summary>
        <div class="pmui-step-body">
          <div id="pmui-profile-setup-guide" class="pmui-status">
            Informe o nome exato da banda, ID ou link do artista, o gênero, o horário do primeiro show e o horário do segundo (caso haja), a rede, parte do artista e o rider. Depois clique em Salvar perfil.
          </div>

          <input id="pmui-profile-name" type="hidden">

          <div class="pmui-profile-grid">
            <label>Artista<input id="pmui-profile-artist-name" placeholder="Digite o nome exato da banda"></label>
            <label>ID ou link do artista<input id="pmui-profile-artist-id" placeholder="Cole o ID numérico ou o link completo do artista"></label>
            <label>Gênero<select id="pmui-profile-genre"><option value="">—</option>${GENRE_TAGS.map(tag => `<option value="${tag}">${tag}</option>`).join("")}</select></label>
            <label>Horário 1<select id="pmui-profile-time1">${TIMES.map(time => `<option value="${time}">${time}</option>`).join("")}</select></label>
            <label>Horário 2<select id="pmui-profile-time2"><option value="">Turnê single / vazio</option>${TIMES.map(time => `<option value="${time}">${time}</option>`).join("")}</select></label>
            <label>Rede<select id="pmui-profile-company"><option value="">Selecione uma rede</option></select></label>
            <label>Parte do artista (%)<input id="pmui-profile-cut" inputmode="decimal" placeholder="Digite a percentagem, sem o símbolo %"></label>
            <label>Limite de exigências (M$)<input id="pmui-profile-rider" inputmode="numeric" placeholder="Digite o limite de rider em M$"></label>
          </div>

          <input id="pmui-profile-edit-id" type="hidden">
          <button id="pmui-profile-save" class="pmui-start pmui-full" type="button"><i class="fa-solid fa-floppy-disk"></i><span>Salvar perfil</span></button>
          <div id="pmui-profile-status" class="pmui-small"></div>
          <div id="pmui-profile-list" class="pmui-profile-list"></div>
        </div>
      </details>

      <details id="pmui-settings-routes-card" class="pmui-card pmui-step-card" open>
        <summary class="pmui-step-summary">
          <div class="pmui-section-hero pmui-section-hero-compact">
            <span class="pmui-hero-icon"><i class="fa-solid fa-route"></i></span>
            <div><strong>Rotas de turnês (Google Sheets)</strong><small>Guarde apenas as datas e as colunas de cidades para reutilizar com qualquer perfil</small></div>
          </div>
        </summary>
        <div class="pmui-step-body">
          <div id="pmui-route-setup-guide" class="pmui-status">
            <strong>Antes de salvar:</strong> dê um nome à rota, cole um link compartilhável do Google Sheets, carregue a planilha, escolha as colunas de data e cidades, revise a lista editável e só então salve.
          </div>

          <div class="pmui-profile-source-grid">
            <label>Nome da rota<input id="pmui-route-source-name" placeholder="Dê um nome a esta rota"></label>
            <label>Link do Google Sheets<input id="pmui-route-source-url" placeholder="Cole aqui um link compartilhável do Google Sheets"></label>
            <button id="pmui-route-source-load" class="pmui-secondary" type="button"><i class="fa-solid fa-cloud-arrow-down"></i><span>Carregar</span></button>
          </div>

          <div id="pmui-route-source-selector" style="display:none;">
            <div class="pmui-profile-grid">
              <label>Aba da planilha<select id="pmui-route-source-tab"></select></label>
              <label>Primeira linha com dados<input id="pmui-route-first-row" inputmode="numeric" value="2" placeholder="2"></label>
              <label>Coluna de datas<input id="pmui-route-date-column" value="D" placeholder="D"></label>
              <label>Coluna das cidades — Show 1<input id="pmui-route-city1-column" value="E" placeholder="E"></label>
              <label>Coluna das cidades — Show 2 (opcional)<input id="pmui-route-city2-column" value="F" placeholder="F ou vazio"></label>
            </div>

            <div class="pmui-action-grid" style="margin-top:10px;">
              <button id="pmui-route-source-preview-button" class="pmui-secondary" type="button"><i class="fa-solid fa-magnifying-glass"></i><span>Pré-visualizar</span></button>
              <button id="pmui-route-source-save" class="pmui-start" type="button"><i class="fa-solid fa-floppy-disk"></i><span>Importar e guardar rota</span></button>
            </div>
          </div>

          <input id="pmui-route-edit-id" type="hidden">
          <div id="pmui-route-source-status" class="pmui-small">A segunda coluna de cidades pode ficar vazia para rotas com apenas um show por dia.</div>
          <label id="pmui-route-source-preview-wrap" class="pmui-block-label" style="display:none;">
            <span>Lista editável da rota</span>
            <textarea id="pmui-route-source-preview" spellcheck="false" placeholder="22/04/2026 | Istanbul | Antalya"></textarea>
          </label>
          <div id="pmui-route-source-preview-help" class="pmui-small" style="display:none;">Uma linha por dia: DATA | CIDADE DO SHOW 1 | CIDADE DO SHOW 2. A terceira parte pode ficar vazia.</div>
          <div id="pmui-route-source-problems" class="pmui-status" style="display:none; white-space:pre-line;"></div>
          <div id="pmui-saved-route-list" class="pmui-profile-list"></div>
        </div>
      </details>
    </section>

    <div id="pmui-utils-attribution" class="pmui-small" style="text-align:center;margin-top:8px;padding-top:7px;border-top:1px solid #2e3442;opacity:.85;">
      Atualizado por Arcilio (Criado por Amarita)
    </div>

    <div
      id="pmui-edit-overlay"
      class="pmui-overlay"
      style="display:none;"
    >
      <div class="pmui-modal">
        <div class="pmui-card-heading">
          <div class="pmui-section-hero pmui-section-hero-compact">
            <span class="pmui-hero-icon" aria-hidden="true">
              <i class="fa-solid fa-pen"></i>
            </span>

            <div>
              <strong id="pmui-edit-title">Editar rota</strong>
              <small>Revise as apresentações deste artista</small>
            </div>
          </div>

          <button
            id="pmui-edit-close"
            class="pmui-close"
            type="button"
            title="Fechar edição"
            aria-label="Fechar edição"
          >
            <i class="fa-solid fa-xmark" aria-hidden="true"></i>
          </button>
        </div>

        <textarea id="pmui-edit-route"></textarea>

        <div class="pmui-small">
          Convites já enviados com a mesma cidade, data e horário serão preservados.
        </div>

        <button
          id="pmui-edit-save"
          class="pmui-start pmui-full"
          type="button"
        >
          <i class="fa-solid fa-floppy-disk" aria-hidden="true"></i>
          <span>Salvar alterações</span>
        </button>
      </div>
    </div>

  `;
  document.body.appendChild(
    panel
  );

  const queueDock =
    document.createElement(
      "div"
    );

  queueDock.id =
    "pmui-queue-control-dock";

  queueDock.setAttribute(
    "role",
    "group"
  );

  queueDock.setAttribute(
    "aria-label",
    "Queue controls / Controles da fila"
  );

  queueDock.innerHTML = `
    <div class="pmui-dock-summary">
      <strong id="pmui-dock-title">Controles da fila</strong>
      <small id="pmui-dock-count">0 na fila</small>
    </div>

    <button
      id="pmui-dock-start"
      class="pmui-dock-start"
      type="button"
      title="Iniciar fila"
    >
      <i class="fa-solid fa-play" aria-hidden="true"></i>
      <span>Iniciar</span>
    </button>

    <button
      id="pmui-dock-pause"
      class="pmui-dock-pause"
      type="button"
      title="Pausar fila"
    >
      <i class="fa-solid fa-pause" aria-hidden="true"></i>
      <span>Pausar</span>
    </button>

    <button
      id="pmui-dock-stop"
      class="pmui-dock-stop"
      type="button"
      title="Parar fila"
    >
      <i class="fa-solid fa-stop" aria-hidden="true"></i>
      <span>Parar</span>
    </button>
  `;

  document.body.appendChild(
    queueDock
  );

  const advancedSettings =
    panel.querySelector(
      ".pmui-advanced"
    );

  const quickSection =
    panel.querySelector(
      "#pmui-quick-section"
    );

  if (
    advancedSettings &&
    quickSection
  ) {
    quickSection.insertBefore(
      advancedSettings,
      quickSection.firstChild
    );
  }

  document.getElementById("pmui-utils-style")?.remove();

  const style =
    document.createElement(
      "style"
    );

  style.id = "pmui-utils-style";

  style.textContent = `
    #pm-unified-invites-panel-v3,
    #pm-unified-invites-panel-v3 *,
    #pmui-queue-control-dock,
    #pmui-queue-control-dock * {
      box-sizing:border-box;
    }

    #pm-unified-invites-panel-v3.pmui-minimized {
      width:min(360px, calc(100vw - 32px)) !important;
      overflow:hidden !important;
    }

    #pm-unified-invites-panel-v3.pmui-minimized > :not(.pmui-header) {
      display:none !important;
    }

    #pm-unified-invites-panel-v3.pmui-minimized .pmui-header {
      margin:-12px !important;
      border-bottom:0 !important;
    }

    #pm-unified-invites-panel-v3 .pmui-queue-actions {
      display:none !important;
    }

    #pmui-queue-control-dock {
      position:fixed;
      right:calc(16px + env(safe-area-inset-right,0px));
      left:auto;
      bottom:calc(10px + env(safe-area-inset-bottom,0px));
      z-index:2147483647;
      width:min(490px, calc(100vw - 32px));
      min-height:48px;
      display:none;
      grid-template-columns:minmax(96px,1fr) repeat(3,minmax(82px,auto));
      align-items:center;
      gap:6px;
      padding:6px 8px;
      border:1px solid ${THEME.panelBorder};
      border-radius:10px;
      background:${THEME.panel};
      box-shadow:${THEME.shadow};
      color:${THEME.text};
      font-family:${THEME.font};
    }

    #pmui-queue-control-dock .pmui-dock-summary {
      min-width:0;
      padding:0 5px;
      line-height:1.25;
    }

    #pmui-queue-control-dock .pmui-dock-summary strong,
    #pmui-queue-control-dock .pmui-dock-summary small {
      display:block;
      overflow:hidden;
      text-overflow:ellipsis;
      white-space:nowrap;
    }

    #pmui-queue-control-dock .pmui-dock-summary strong {
      font-size:10.5px;
      font-weight:700;
      color:#ffffff;
    }

    #pmui-queue-control-dock .pmui-dock-summary small {
      margin-top:2px;
      color:${THEME.subtext};
      font-size:9.5px;
    }

    #pmui-queue-control-dock button {
      min-width:0;
      height:34px;
      display:inline-flex;
      align-items:center;
      justify-content:center;
      gap:5px;
      padding:6px 10px;
      border:1px solid rgba(255,255,255,.12);
      border-radius:7px;
      color:white;
      font-family:${THEME.font};
      font-size:10.5px;
      font-weight:700;
      cursor:pointer;
      -webkit-appearance:none;
      -webkit-tap-highlight-color:transparent;
      touch-action:manipulation;
    }

    #pmui-queue-control-dock button:disabled {
      opacity:.48;
      cursor:not-allowed;
    }

    #pmui-queue-control-dock .pmui-dock-start {
      background:${THEME.start};
    }

    #pmui-queue-control-dock .pmui-dock-pause {
      background:${THEME.secondary};
    }

    #pmui-queue-control-dock .pmui-dock-stop {
      background:${THEME.stop};
    }

    @media (max-width:520px) {
      #pmui-queue-control-dock {
        left:12px;
        right:12px;
        width:auto;
        grid-template-columns:repeat(3,minmax(0,1fr));
      }

      #pmui-queue-control-dock .pmui-dock-summary {
        display:none;
      }

      #pmui-queue-control-dock button {
        padding:6px 5px;
      }
    }

    #pm-unified-invites-panel-v3 i {
      pointer-events:none;
    }

    #pm-unified-invites-panel-v3 .pmui-header,
    #pm-unified-invites-panel-v3 .pmui-card-heading,
    #pm-unified-invites-panel-v3 .pmui-step-heading,
    #pm-unified-invites-panel-v3 .pmui-section-hero {
      display:flex;
      align-items:center;
      gap:9px;
    }

    #pm-unified-invites-panel-v3 .pmui-header {
      position:sticky;
      top:-12px;
      z-index:5;
      margin:-12px -12px 10px -12px;
      padding:10px 12px;
      background:${THEME.header};
      border-bottom:1px solid #2e3442;
      border-radius:11px 11px 0 0;
    }

    #pm-unified-invites-panel-v3 .pmui-status-dot {
      width:8px;
      height:8px;
      border-radius:50%;
      background:${THEME.accent};
      flex:0 0 auto;
    }

    #pm-unified-invites-panel-v3 .pmui-brand-icon,
    #pm-unified-invites-panel-v3 .pmui-hero-icon,
    #pm-unified-invites-panel-v3 .pmui-summary-icon {
      display:inline-flex;
      align-items:center;
      justify-content:center;
      flex:0 0 auto;
      border:1px solid rgba(56,189,248,.28);
      background:rgba(56,189,248,.12);
      color:${THEME.accent};
    }

    #pm-unified-invites-panel-v3 .pmui-brand-icon {
      width:34px;
      height:34px;
      border-radius:8px;
      font-size:14px;
    }

    #pm-unified-invites-panel-v3 .pmui-brand-text,
    #pm-unified-invites-panel-v3 .pmui-step-heading > div,
    #pm-unified-invites-panel-v3 .pmui-section-hero > div {
      min-width:0;
    }

    #pm-unified-invites-panel-v3 .pmui-brand-text {
      flex:1;
    }

    #pm-unified-invites-panel-v3 .pmui-title {
      font-size:13px;
      font-weight:700;
      color:#ffffff;
      white-space:nowrap;
      overflow:hidden;
      text-overflow:ellipsis;
    }

    #pm-unified-invites-panel-v3 .pmui-subtitle,
    #pm-unified-invites-panel-v3 .pmui-step-heading small,
    #pm-unified-invites-panel-v3 .pmui-section-hero small,
    #pm-unified-invites-panel-v3 .pmui-summary-main small {
      display:block;
      margin-top:2px;
      color:${THEME.subtext};
      font-size:10px;
      font-weight:500;
      line-height:1.25;
    }

    #pm-unified-invites-panel-v3 .pmui-language-switch {
      display:flex;
      gap:4px;
      margin-left:auto;
    }

    #pm-unified-invites-panel-v3 .pmui-language-switch button {
      min-width:30px;
      height:24px;
      padding:0 7px;
      border:1px solid #3c4354;
      border-radius:6px;
      background:#2b303d;
      color:#cbd5e1;
      font:700 10px ${THEME.font};
      cursor:pointer;
    }

    #pm-unified-invites-panel-v3 .pmui-language-switch button.active {
      background:${THEME.tabActive};
      border-color:#60a5fa;
      color:#ffffff;
    }

    #pm-unified-invites-panel-v3 .pmui-close,
    #pm-unified-invites-panel-v3 .pmui-win-btn {
      display:inline-flex;
      align-items:center;
      justify-content:center;
      width:26px;
      height:24px;
      padding:0;
      border:1px solid #3c4354;
      border-radius:6px;
      background:#2b303d;
      color:#ffffff;
      font-size:12px;
      font-weight:700;
      cursor:pointer;
      flex-shrink:0;
    }

    #pm-unified-invites-panel-v3 .pmui-close-btn {
      background:#3a1f24;
      color:#fecdd3;
      border-color:#7c3541;
      font-size:13px;
    }

    #pm-unified-invites-panel-v3 .pmui-tabs {
      display:grid;
      grid-template-columns:repeat(4,minmax(0,1fr));
      gap:6px;
      margin-bottom:10px;
      padding:5px;
      border:1px solid ${THEME.border};
      border-radius:10px;
      background:#11141b;
    }

    #pm-unified-invites-panel-v3 .pmui-tab {
      display:flex;
      align-items:center;
      justify-content:center;
      gap:6px;
      min-height:34px;
      border:1px solid #2e3442;
      background:${THEME.tabInactive};
      color:${THEME.subtext};
      font-size:10.5px;
      font-weight:700;
    }

    #pm-unified-invites-panel-v3 .pmui-card,
    #pm-unified-invites-panel-v3 .pmui-advanced {
      margin-bottom:9px;
      border:1px solid ${THEME.border};
      border-radius:10px;
      background:${THEME.card};
    }

    #pm-unified-invites-panel-v3 .pmui-card {
      padding:11px;
    }

    #pm-unified-invites-panel-v3 .pmui-advanced,
    #pm-unified-invites-panel-v3 .pmui-sheet-card {
      padding:0;
      overflow:hidden;
    }

    #pm-unified-invites-panel-v3 .pmui-step-card {
      padding:0;
      overflow:hidden;
    }

    #pm-unified-invites-panel-v3 .pmui-step-card > summary {
      display:flex;
      align-items:center;
      justify-content:space-between;
      gap:10px;
      padding:10px 11px;
      cursor:pointer;
      color:${THEME.text};
      list-style:none;
      user-select:none;
    }

    #pm-unified-invites-panel-v3 .pmui-step-card > summary::-webkit-details-marker {
      display:none;
    }

    #pm-unified-invites-panel-v3 .pmui-step-card > summary::after {
      content:"\\f078";
      flex:0 0 auto;
      color:${THEME.subtext};
      font-family:"Font Awesome 6 Free";
      font-size:10px;
      font-weight:900;
      transition:transform .18s ease;
    }

    #pm-unified-invites-panel-v3 .pmui-step-card[open] > summary::after {
      transform:rotate(180deg);
    }

    #pm-unified-invites-panel-v3 .pmui-step-card .pmui-step-heading {
      margin:0;
      flex:1 1 auto;
      min-width:0;
    }

    #pm-unified-invites-panel-v3 .pmui-step-body {
      padding:0 11px 11px;
      border-top:1px solid #2e3442;
    }

    #pm-unified-invites-panel-v3 .pmui-advanced > summary,
    #pm-unified-invites-panel-v3 .pmui-sheet-card > summary {
      display:flex;
      align-items:center;
      justify-content:space-between;
      gap:10px;
      padding:10px 11px;
      cursor:pointer;
      color:${THEME.text};
      list-style:none;
      user-select:none;
    }

    #pm-unified-invites-panel-v3 .pmui-advanced > summary::-webkit-details-marker,
    #pm-unified-invites-panel-v3 .pmui-sheet-card > summary::-webkit-details-marker,
    #pm-unified-invites-panel-v3 .pmui-prefix-dropdown summary::-webkit-details-marker {
      display:none;
    }

    #pm-unified-invites-panel-v3 .pmui-advanced > summary::after,
    #pm-unified-invites-panel-v3 .pmui-sheet-card > summary::after {
      content:"\\f078";
      flex:0 0 auto;
      color:${THEME.subtext};
      font-family:"Font Awesome 6 Free";
      font-size:10px;
      font-weight:900;
      transition:transform .18s ease;
    }

    #pm-unified-invites-panel-v3 .pmui-advanced[open] > summary::after,
    #pm-unified-invites-panel-v3 .pmui-sheet-card[open] > summary::after {
      transform:rotate(180deg);
    }

    #pm-unified-invites-panel-v3 .pmui-summary-main {
      display:flex;
      align-items:center;
      min-width:0;
      gap:9px;
    }

    #pm-unified-invites-panel-v3 .pmui-summary-main strong {
      display:block;
      font-size:11.5px;
      color:#ffffff;
    }

    #pm-unified-invites-panel-v3 .pmui-summary-icon,
    #pm-unified-invites-panel-v3 .pmui-hero-icon {
      width:30px;
      height:30px;
      border-radius:8px;
      font-size:12px;
    }

    #pm-unified-invites-panel-v3 .pmui-advanced-body,
    #pm-unified-invites-panel-v3 .pmui-sheet-body {
      padding:0 11px 11px;
      border-top:1px solid #2e3442;
    }

    #pm-unified-invites-panel-v3 .pmui-section-title {
      display:flex;
      align-items:center;
      gap:7px;
      margin-top:10px;
      color:${THEME.text};
      font-size:11px;
      font-weight:700;
    }

    #pm-unified-invites-panel-v3 .pmui-section-title > i {
      width:15px;
      color:${THEME.accent};
      text-align:center;
    }

    #pm-unified-invites-panel-v3 .pmui-optional {
      margin-left:auto;
      padding:2px 7px;
      border-radius:999px;
      background:rgba(56,189,248,.14);
      border:1px solid rgba(56,189,248,.28);
      color:#7dd3fc;
      font-size:8.5px;
      font-weight:700;
      text-transform:uppercase;
    }

    #pm-unified-invites-panel-v3 .pmui-divider {
      height:1px;
      margin:11px 0 0;
      background:#2e3442;
    }

    #pm-unified-invites-panel-v3 .pmui-step-number {
      display:inline-flex;
      align-items:center;
      justify-content:center;
      flex:0 0 auto;
      width:26px;
      height:26px;
      border-radius:8px;
      background:${THEME.tabActive};
      color:white;
      font-size:11px;
      font-weight:800;
    }

    #pm-unified-invites-panel-v3 .pmui-step-heading strong,
    #pm-unified-invites-panel-v3 .pmui-section-hero strong {
      display:block;
      font-size:11.5px;
      font-weight:700;
      color:#ffffff;
    }

    #pm-unified-invites-panel-v3 .pmui-step-heading-inline {
      flex:1;
    }

    #pm-unified-invites-panel-v3 .pmui-section-hero {
      margin-bottom:10px;
    }

    #pm-unified-invites-panel-v3 .pmui-section-hero-compact {
      flex:1;
      margin-bottom:0;
    }

    #pm-unified-invites-panel-v3 .pmui-count-badge {
      flex:0 0 auto;
      padding:4px 8px;
      border-radius:999px;
      background:rgba(56,189,248,.14);
      border:1px solid rgba(56,189,248,.28);
      color:#7dd3fc;
      font-size:9.5px;
      font-weight:700;
      white-space:nowrap;
    }

    #pm-unified-invites-panel-v3 label {
      display:block;
      color:#cbd5e1;
      font-size:11px;
      font-weight:600;
    }

    #pm-unified-invites-panel-v3 .pmui-block-label {
      margin-top:10px;
    }

    #pm-unified-invites-panel-v3 input,
    #pm-unified-invites-panel-v3 select,
    #pm-unified-invites-panel-v3 textarea {
      width:100%;
      margin-top:5px;
      padding:7px 9px;
      border:1px solid ${THEME.border};
      border-radius:7px;
      background:${THEME.input};
      color:${THEME.text};
      font-family:${THEME.font};
      font-size:11.5px;
      outline:none;
      transition:border-color .15s, box-shadow .15s, background .15s;
    }

    #pm-unified-invites-panel-v3 input,
    #pm-unified-invites-panel-v3 select,
    #pm-unified-invites-panel-v3 textarea {
      box-sizing:border-box;
    }

    #pm-unified-invites-panel-v3 input::placeholder,
    #pm-unified-invites-panel-v3 textarea::placeholder {
      color:#64748b;
    }

    #pm-unified-invites-panel-v3 select {
      min-height:36px;
      height:36px;
      padding:6px 32px 6px 10px;
      line-height:20px;
      vertical-align:middle;
      color:${THEME.text};
      background-color:${THEME.input};
    }

    #pm-unified-invites-panel-v3 select option {
      color:${THEME.text};
      background:#181b22;
      line-height:1.35;
    }

    #pm-unified-invites-panel-v3 input:focus,
    #pm-unified-invites-panel-v3 select:focus,
    #pm-unified-invites-panel-v3 textarea:focus {
      border-color:#38bdf8;
      background:#0e1117;
      box-shadow:0 0 0 2px rgba(56,189,248,.18);
    }

    #pm-unified-invites-panel-v3 textarea {
      min-height:132px;
      resize:vertical;
      line-height:1.45;
    }

    #pm-unified-invites-panel-v3 button {
      display:inline-flex;
      align-items:center;
      justify-content:center;
      gap:6px;
      border:1px solid rgba(255,255,255,.1);
      border-radius:7px;
      padding:7px 10px;
      color:white;
      font-family:${THEME.font};
      font-size:10.5px;
      font-weight:700;
      line-height:1.15;
      cursor:pointer;
      -webkit-appearance:none;
      -webkit-tap-highlight-color:transparent;
      transition:filter .15s, transform .1s, opacity .15s;
    }

    #pm-unified-invites-panel-v3 button:hover:not(:disabled) {
      filter:brightness(1.08);
    }

    #pm-unified-invites-panel-v3 button:active:not(:disabled) {
      transform:translateY(1px);
    }

    #pm-unified-invites-panel-v3 button:disabled {
      opacity:.45;
      cursor:not-allowed;
    }

    #pm-unified-invites-panel-v3 .pmui-start {
      background:${THEME.start};
    }

    #pm-unified-invites-panel-v3 .pmui-stop {
      background:${THEME.stop};
    }

    #pm-unified-invites-panel-v3 .pmui-pause {
      background:linear-gradient(135deg,#d97706,#b45309);
      color:#ffffff;
    }

    #pm-unified-invites-panel-v3 .pmui-secondary {
      background:${THEME.secondary};
    }

    #pm-unified-invites-panel-v3 .pmui-full {
      width:100%;
      margin-top:9px;
      min-height:34px;
    }

    #pm-unified-invites-panel-v3 .pmui-grid-two,
    #pm-unified-invites-panel-v3 .pmui-grid-overrides {
      display:grid;
      grid-template-columns:minmax(0,1fr) minmax(0,1fr);
      gap:8px;
    }

    #pm-unified-invites-panel-v3 .pmui-defaults-grid {
      margin-top:9px;
      padding-top:9px;
      border-top:1px solid #2e3442;
    }

    #pm-unified-invites-panel-v3 .pmui-grid-overrides {
      margin-top:8px;
    }

    #pm-unified-invites-panel-v3 .pmui-ticket-row {
      grid-column:1/-1;
    }

    #pm-unified-invites-panel-v3 .pmui-artist-edit-row,
    #pm-unified-invites-panel-v3 .pmui-sheet-link-row,
    #pm-unified-invites-panel-v3 .pmui-prefix-edit-row {
      display:flex;
      align-items:stretch;
      gap:7px;
      margin-top:5px;
    }

    #pm-unified-invites-panel-v3 .pmui-artist-edit-row input,
    #pm-unified-invites-panel-v3 .pmui-sheet-link-row input,
    #pm-unified-invites-panel-v3 .pmui-prefix-edit-row input {
      flex:1;
      min-width:0;
      margin-top:0;
    }

    #pm-unified-invites-panel-v3 .pmui-artist-edit-row button,
    #pm-unified-invites-panel-v3 .pmui-sheet-link-row button,
    #pm-unified-invites-panel-v3 .pmui-prefix-edit-row button {
      flex:0 0 auto;
      min-width:96px;
    }

    #pm-unified-invites-panel-v3 .pmui-prefix-edit-row button {
      flex:1 1 0;
    }

    #pm-unified-invites-panel-v3 .pmui-sheet-selector {
      grid-template-columns:minmax(0,1fr) auto;
      align-items:end;
      gap:7px;
      margin-top:9px;
      padding:8px;
      border:1px solid ${THEME.border};
      border-radius:8px;
      background:#11141b;
    }

    #pm-unified-invites-panel-v3 .pmui-sheet-selector button {
      min-height:34px;
    }

    #pm-unified-invites-panel-v3 .pmui-prefix-dropdown {
      margin-top:9px;
      border:1px solid ${THEME.border};
      border-radius:8px;
      background:#11141b;
      overflow:hidden;
    }

    #pm-unified-invites-panel-v3 .pmui-prefix-dropdown summary {
      display:flex;
      align-items:center;
      justify-content:space-between;
      gap:9px;
      padding:8px 9px;
      cursor:pointer;
      color:${THEME.text};
      font-size:10.5px;
      font-weight:700;
      list-style:none;
      user-select:none;
    }

    #pm-unified-invites-panel-v3 .pmui-prefix-dropdown summary > span:first-child {
      display:flex;
      align-items:center;
      gap:6px;
    }

    #pm-unified-invites-panel-v3 .pmui-prefix-count {
      margin-left:auto;
      padding:2px 7px;
      border-radius:999px;
      background:rgba(56,189,248,.14);
      border:1px solid rgba(56,189,248,.28);
      color:#7dd3fc;
      font-size:9px;
      white-space:nowrap;
    }

    #pm-unified-invites-panel-v3 .pmui-prefix-dropdown-body {
      padding:0 9px 9px;
      border-top:1px solid #2e3442;
    }

    #pm-unified-invites-panel-v3 .pmui-prefix-options {
      display:grid;
      grid-template-columns:1fr 1fr;
      gap:6px 10px;
      margin-top:9px;
    }

    #pm-unified-invites-panel-v3 .pmui-prefix-options label {
      display:flex;
      align-items:center;
      gap:7px;
      font-weight:600;
      color:${THEME.text};
    }

    #pm-unified-invites-panel-v3 .pmui-prefix-options input {
      width:auto;
      margin:0;
      accent-color:#38bdf8;
    }

    #pm-unified-invites-panel-v3 .pmui-row {
      display:flex;
      gap:7px;
      margin-top:8px;
      flex-wrap:wrap;
    }

    #pm-unified-invites-panel-v3 .pmui-row > button {
      flex:1;
    }

    #pm-unified-invites-panel-v3 .pmui-row-compact button {
      padding:7px 8px;
    }

    #pm-unified-invites-panel-v3 .pmui-example-line {
      display:flex;
      align-items:flex-start;
      gap:6px;
      margin-top:6px;
      color:${THEME.subtext};
      font-size:10px;
      line-height:1.35;
    }

    #pm-unified-invites-panel-v3 .pmui-example-line i {
      margin-top:2px;
      color:${THEME.accent};
    }

    #pm-unified-invites-panel-v3 .pmui-action-grid {
      display:grid;
      grid-template-columns:minmax(0,1.55fr) minmax(0,1.25fr) auto;
      gap:7px;
      margin-top:10px;
    }

    #pm-unified-invites-panel-v3 .pmui-action-grid button {
      min-height:36px;
    }

    #pm-unified-invites-panel-v3 .pmui-primary-action {
      font-size:11px;
    }

    #pm-unified-invites-panel-v3 .pmui-icon-action {
      min-width:72px;
    }

    #pm-unified-invites-panel-v3 .pmui-toolbar {
      display:flex;
      gap:6px;
      margin-top:10px;
      padding:7px;
      border:1px solid #2e3442;
      border-radius:8px;
      background:#11141b;
      overflow-x:auto;
    }

    #pm-unified-invites-panel-v3 .pmui-toolbar button {
      flex:1 0 auto;
      padding:7px 8px;
      font-size:9.5px;
    }

    #pm-unified-invites-panel-v3 .pmui-queue-actions {
      grid-template-columns:repeat(3,minmax(0,1fr));
    }

    #pm-unified-invites-panel-v3 .pmui-status {
      position:relative;
      margin-top:8px;
      padding:8px 9px 8px 30px;
      border:1px solid #2e3442;
      border-radius:8px;
      background:#11141b;
      color:#cbd5e1;
      font-size:10.5px;
      line-height:1.4;
      word-break:break-word;
    }

    #pm-unified-invites-panel-v3 .pmui-status::before {
      content:"\\f05a";
      position:absolute;
      left:10px;
      top:9px;
      color:${THEME.accent};
      font-family:"Font Awesome 6 Free";
      font-size:11px;
      font-weight:900;
    }

    #pm-unified-invites-panel-v3 .pmui-small {
      margin-top:6px;
      color:${THEME.subtext};
      font-size:10px;
      line-height:1.4;
    }

    #pm-unified-invites-panel-v3 .pmui-file-picker {
      display:flex;
      align-items:center;
      justify-content:center;
      gap:8px;
      min-height:68px;
      margin-top:4px;
      border:1px dashed #475569;
      border-radius:9px;
      background:#11141b;
      color:${THEME.text};
      cursor:pointer;
    }

    #pm-unified-invites-panel-v3 .pmui-file-picker > i {
      color:${THEME.accent};
      font-size:18px;
    }

    #pm-unified-invites-panel-v3 .pmui-file-picker input {
      position:absolute;
      width:1px;
      height:1px;
      margin:0;
      padding:0;
      opacity:0;
      pointer-events:none;
    }

    #pm-unified-invites-panel-v3 .pmui-task {
      display:flex;
      align-items:center;
      gap:7px;
      margin-top:7px;
      padding:8px;
      border:1px solid ${THEME.border};
      border-radius:8px;
      background:#11141b;
      transition:.15s;
    }

    #pm-unified-invites-panel-v3 .pmui-task.dragging {
      opacity:.45;
    }

    #pm-unified-invites-panel-v3 .pmui-task.drag-over {
      border-color:#38bdf8;
      background:#1e293b;
    }

    #pm-unified-invites-panel-v3 .pmui-drag {
      cursor:grab;
      color:${THEME.subtext};
      font-size:13px;
      user-select:none;
    }

    #pm-unified-invites-panel-v3 .pmui-order {
      display:inline-flex;
      align-items:center;
      justify-content:center;
      flex:0 0 auto;
      min-width:22px;
      height:22px;
      border-radius:6px;
      background:#232732;
      border:1px solid #3c4354;
      color:#38bdf8;
      font-size:9.5px;
      font-weight:800;
    }

    #pm-unified-invites-panel-v3 .pmui-task-info {
      flex:1;
      min-width:0;
    }

    #pm-unified-invites-panel-v3 .pmui-task-name {
      font-size:11px;
      font-weight:700;
      color:#ffffff;
      white-space:nowrap;
      overflow:hidden;
      text-overflow:ellipsis;
    }

    #pm-unified-invites-panel-v3 .pmui-task-meta {
      margin-top:3px;
      color:${THEME.subtext};
      font-size:9.5px;
      line-height:1.35;
    }

    #pm-unified-invites-panel-v3 .pmui-task-actions {
      display:grid;
      grid-template-columns:repeat(2,28px);
      gap:4px;
    }

    #pm-unified-invites-panel-v3 .pmui-task-actions button {
      width:28px;
      min-width:28px;
      height:27px;
      padding:0;
      font-size:9.5px;
    }

    #pm-unified-invites-panel-v3 .pmui-mini-row {
      display:flex;
      gap:5px;
      flex-wrap:wrap;
      justify-content:flex-end;
      margin-left:auto;
    }

    #pm-unified-invites-panel-v3 .pmui-mini-row button {
      padding:6px 8px;
      font-size:9.5px;
    }

    #pm-unified-invites-panel-v3 .pmui-table-wrap {
      max-height:360px;
      overflow:auto;
      margin-top:9px;
      border:1px solid ${THEME.border};
      border-radius:8px;
      background:#11141b;
    }

    #pm-unified-invites-panel-v3 #pmui-report {
      width:100%;
      min-width:850px;
      border-collapse:collapse;
      background:#11141b;
      color:${THEME.text};
      font-size:10px;
    }

    #pm-unified-invites-panel-v3 #pmui-report th,
    #pm-unified-invites-panel-v3 #pmui-report td {
      padding:6px 7px;
      border-bottom:1px solid #232732;
      text-align:left;
      vertical-align:top;
    }

    #pm-unified-invites-panel-v3 #pmui-report thead {
      position:sticky;
      top:0;
      z-index:1;
      background:#232732;
      color:#ffffff;
    }

    #pm-unified-invites-panel-v3 .pmui-overlay {
      position:fixed;
      inset:0;
      z-index:2147483647;
      display:flex;
      align-items:center;
      justify-content:center;
      padding:12px;
      background:rgba(10,13,20,.68);
      backdrop-filter:blur(2px);
    }

    #pm-unified-invites-panel-v3 .pmui-modal {
      width:520px;
      max-width:calc(100vw - 24px);
      max-height:85vh;
      overflow:auto;
      padding:14px;
      border:1px solid ${THEME.panelBorder};
      border-radius:12px;
      background:${THEME.panel};
      box-shadow:${THEME.shadow};
      color:${THEME.text};
    }

    #pm-unified-invites-panel-v3 .pmui-modal > textarea {
      min-height:220px;
      margin-top:11px;
    }

    #pm-unified-invites-panel-v3 .pmui-import-preview {
      display:grid;
      gap:6px;
      max-height:250px;
      margin:8px 0;
      overflow:auto;
    }

    #pm-unified-invites-panel-v3 .pmui-import-preview-item {
      display:flex;
      align-items:center;
      gap:8px;
      padding:8px;
      border:1px solid ${THEME.border};
      border-radius:8px;
      background:#11141b;
    }

    #pm-unified-invites-panel-v3 .pmui-import-preview-icon {
      display:inline-flex;
      align-items:center;
      justify-content:center;
      flex:0 0 auto;
      width:28px;
      height:28px;
      border-radius:7px;
      background:rgba(56,189,248,.12);
      border:1px solid rgba(56,189,248,.28);
      color:${THEME.accent};
    }

    #pm-unified-invites-panel-v3 .pmui-import-preview-info {
      flex:1;
      min-width:0;
    }

    #pm-unified-invites-panel-v3 .pmui-import-preview-name {
      overflow:hidden;
      font-size:10.5px;
      font-weight:700;
      color:#ffffff;
      text-overflow:ellipsis;
      white-space:nowrap;
    }

    #pm-unified-invites-panel-v3 .pmui-import-preview-meta {
      margin-top:2px;
      color:${THEME.subtext};
      font-size:9.5px;
      line-height:1.3;
    }

    #pm-unified-invites-panel-v3 .pmui-queue-help {
      margin-top:8px;
      border:1px solid ${THEME.border};
      border-radius:8px;
      background:#11141b;
      overflow:hidden;
    }

    #pm-unified-invites-panel-v3 .pmui-queue-help summary {
      padding:9px 10px;
      color:${THEME.text};
      font-weight:700;
      cursor:pointer;
      list-style:none;
    }

    #pm-unified-invites-panel-v3 .pmui-help-body {
      padding:0 10px 9px;
      color:${THEME.subtext};
      font-size:10px;
      line-height:1.4;
    }

    #pm-unified-invites-panel-v3 .pmui-help-body p {
      margin:5px 0;
    }

    #pm-unified-invites-panel-v3 .pmui-help-legend {
      padding:7px;
      border-radius:7px;
      background:rgba(255,255,255,.04);
      border:1px solid #2e3442;
    }

    #pm-unified-invites-panel-v3 .pmui-profile-grid {
      display:grid;
      grid-template-columns:repeat(2,minmax(0,1fr));
      gap:8px;
      margin:10px 0;
    }

    #pm-unified-invites-panel-v3 .pmui-profile-grid label,
    #pm-unified-invites-panel-v3 .pmui-profile-source-grid label {
      display:flex;
      flex-direction:column;
      gap:5px;
      color:#cbd5e1;
      font-size:10.5px;
      font-weight:600;
    }

    #pm-unified-invites-panel-v3 .pmui-profile-source-grid {
      display:grid;
      grid-template-columns:160px minmax(0,1fr) auto;
      gap:8px;
      align-items:end;
      margin-top:10px;
    }

    #pm-unified-invites-panel-v3 .pmui-profile-list {
      display:grid;
      gap:7px;
      margin-top:10px;
    }

    #pm-unified-invites-panel-v3 .pmui-profile-item {
      display:flex;
      align-items:center;
      gap:8px;
      padding:8px;
      border:1px solid ${THEME.border};
      border-radius:8px;
      background:#11141b;
    }

    #pm-unified-invites-panel-v3 .pmui-profile-item-info {
      flex:1;
      min-width:0;
    }

    #pm-unified-invites-panel-v3 .pmui-profile-item strong {
      display:block;
      color:#ffffff;
      overflow:hidden;
      text-overflow:ellipsis;
      white-space:nowrap;
    }

    #pm-unified-invites-panel-v3 .pmui-profile-item small {
      display:block;
      margin-top:2px;
      color:${THEME.subtext};
      font-size:9.5px;
    }

    #pm-unified-invites-panel-v3 .pmui-task-send {
      background:${THEME.start};
      color:white;
    }

    #pm-unified-invites-panel-v3 .pmui-task-verify {
      background:linear-gradient(135deg,#facc15,#eab308);
      border-color:rgba(250,204,21,.6);
      color:#181b22 !important;
    }

    #pm-unified-invites-panel-v3 .pmui-verify-modal {
      width:min(620px, calc(100vw - 24px));
    }

    #pm-unified-invites-panel-v3 .pmui-verify-hero-icon {
      background:rgba(250,204,21,.15);
      border-color:rgba(250,204,21,.45);
      color:#facc15;
    }

    #pm-unified-invites-panel-v3 .pmui-verify-summary {
      display:flex;
      flex-wrap:wrap;
      gap:6px;
      margin-top:10px;
    }

    #pm-unified-invites-panel-v3 .pmui-verify-badge {
      padding:4px 8px;
      border-radius:999px;
      border:1px solid #343c50;
      background:#11141b;
      color:#cbd5e1;
      font-size:10px;
      font-weight:700;
    }

    #pm-unified-invites-panel-v3 .pmui-verify-badge.is-sent {
      border-color:rgba(74,222,128,.35);
      background:rgba(74,222,128,.12);
      color:#4ade80;
    }

    #pm-unified-invites-panel-v3 .pmui-verify-badge.is-conflict {
      border-color:rgba(250,204,21,.4);
      background:rgba(250,204,21,.12);
      color:#facc15;
    }

    #pm-unified-invites-panel-v3 .pmui-verify-list {
      display:grid;
      gap:6px;
      max-height:280px;
      overflow:auto;
      margin-top:10px;
      padding:2px;
    }

    #pm-unified-invites-panel-v3 .pmui-verify-item {
      display:flex;
      align-items:flex-start;
      justify-content:space-between;
      gap:8px;
      padding:8px 9px;
      border:1px solid #2e3442;
      border-radius:8px;
      background:#11141b;
    }

    #pm-unified-invites-panel-v3 .pmui-verify-item-main {
      min-width:0;
      flex:1;
    }

    #pm-unified-invites-panel-v3 .pmui-verify-item-title {
      font-size:11px;
      font-weight:700;
      color:#ffffff;
    }

    #pm-unified-invites-panel-v3 .pmui-verify-item-sub {
      margin-top:2px;
      font-size:9.5px;
      color:${THEME.subtext};
      line-height:1.35;
    }

    #pm-unified-invites-panel-v3 .pmui-verify-tag {
      flex:0 0 auto;
      padding:3px 7px;
      border-radius:999px;
      font-size:9px;
      font-weight:700;
      white-space:nowrap;
    }

    #pm-unified-invites-panel-v3 .pmui-verify-tag.is-sent {
      background:rgba(74,222,128,.15);
      border:1px solid rgba(74,222,128,.35);
      color:#4ade80;
    }

    #pm-unified-invites-panel-v3 .pmui-verify-tag.is-conflict {
      background:rgba(250,204,21,.15);
      border:1px solid rgba(250,204,21,.4);
      color:#facc15;
    }

    #pm-unified-invites-panel-v3 .pmui-verify-balloon {
      display:flex;
      align-items:flex-start;
      gap:9px;
      margin-top:10px;
      padding:9px 11px;
      border:1px solid rgba(250,204,21,.45);
      border-radius:9px;
      background:rgba(250,204,21,.10);
      color:#fde68a;
      font-size:10.5px;
      line-height:1.4;
    }

    #pm-unified-invites-panel-v3 .pmui-verify-balloon > i {
      margin-top:2px;
      color:#facc15;
      font-size:13px;
      flex-shrink:0;
    }

    #pm-unified-invites-panel-v3 .pmui-task-verify-btn {
      background:linear-gradient(135deg,#facc15,#eab308);
      border-color:rgba(250,204,21,.6);
      color:#181b22 !important;
      font-weight:800;
    }

    #pm-unified-invites-panel-v3 #pmui-settings-networks .pmui-divider {
      display:none;
    }

    @media (max-width:650px) {
      #pm-unified-invites-panel-v3 {
        right:12px !important;
        width:calc(100vw - 24px) !important;
      }

      #pm-unified-invites-panel-v3 .pmui-grid-overrides,
      #pm-unified-invites-panel-v3 .pmui-grid-two {
        grid-template-columns:1fr;
      }

      #pm-unified-invites-panel-v3 .pmui-ticket-row {
        grid-column:auto;
      }

      #pm-unified-invites-panel-v3 .pmui-artist-edit-row,
      #pm-unified-invites-panel-v3 .pmui-sheet-link-row,
      #pm-unified-invites-panel-v3 .pmui-prefix-edit-row {
        flex-direction:column;
      }

      #pm-unified-invites-panel-v3 .pmui-artist-edit-row button,
      #pm-unified-invites-panel-v3 .pmui-sheet-link-row button,
      #pm-unified-invites-panel-v3 .pmui-prefix-edit-row button {
        width:100%;
      }

      #pm-unified-invites-panel-v3 .pmui-sheet-selector {
        grid-template-columns:1fr;
      }

      #pm-unified-invites-panel-v3 .pmui-action-grid {
        grid-template-columns:1fr 1fr;
      }

      #pm-unified-invites-panel-v3 .pmui-action-grid .pmui-primary-action {
        grid-column:1/-1;
      }

      #pm-unified-invites-panel-v3 .pmui-queue-actions,
      #pm-unified-invites-panel-v3 .pmui-profile-grid,
      #pm-unified-invites-panel-v3 .pmui-profile-source-grid {
        grid-template-columns:1fr;
      }

      #pm-unified-invites-panel-v3 .pmui-prefix-options {
        grid-template-columns:1fr;
      }

      #pm-unified-invites-panel-v3 .pmui-log-heading {
        align-items:flex-start;
        flex-direction:column;
      }

      #pm-unified-invites-panel-v3 .pmui-mini-row {
        width:100%;
        margin-left:0;
      }

      #pm-unified-invites-panel-v3 .pmui-mini-row button {
        flex:1;
      }
    }
  `;
  document.head.appendChild(
    style
  );

  const $ =
    selector =>
      panel.querySelector(
        selector
      );

  function setHidden(hidden) {
    if (hidden) {
      fecharPainelPeloUtils();
      return;
    }

    panel.style.display = "block";
    updateQueueDock();
  }

  function showTab(tab) {
    const sections = {
      quick:
        $("#pmui-quick-section"),

      import:
        $("#pmui-import-section"),

      queue:
        $("#pmui-queue-section"),

      logs:
        $("#pmui-logs-section")
    };

    Object.entries(
      sections
    ).forEach(
      (
        [
          name,
          section
        ]
      ) => {
        section.style.display =
          name ===
          tab
            ? "block"
            : "none";
      }
    );

    [
      "quick",
      "import",
      "queue",
      "logs"
    ].forEach(
      name => {
        const button =
          $(
            `#pmui-tab-${name}`
          );

        const active =
          name ===
          tab;

        button.classList.toggle(
          "active",
          active
        );

        button.style.background =
          active
            ? THEME.tabActive
            : THEME.tabInactive;

        button.style.color =
          active
            ? "#ffffff"
            : THEME.subtext;
      }
    );

    const advanced =
      $(
        ".pmui-advanced"
      );

    if (advanced) {
      advanced.style.display =
        tab ===
        "quick"
          ? "block"
          : "none";
    }

    storageSetRaw(
      KEYS.tab,
      tab
    );

    updateQueueDock();
  }

  function buildYearOptions() {
    const now =
      new Date()
        .getFullYear();

    const selected =
      Number(
        storageGetRaw(
          KEYS.year
        ) ||
        now
      );

    const years = [
      ...new Set(
        [
          now - 1,
          now,
          now + 1,
          now + 2,
          selected
        ].filter(
          year => Number.isFinite(year) && year >= 2000 && year <= 2100
        )
      )
    ].sort((a, b) => a - b);

    $("#pmui-year").innerHTML =
      years
        .map(
          year =>
            `<option value="${year}" ${year === selected ? "selected" : ""}>${year}</option>`
        )
        .join("");

    $("#pmui-time").value =
      storageGetRaw(
        KEYS.time
      ) ||
      "22:00";
  }

  function updatePrefixSummary() {
    const prefixes =
      getClubPrefixes();

    const state =
      getPrefixState();

    const active =
      prefixes.filter(
        prefix =>
          state[prefix]
      ).length;

    const count =
      $("#pmui-prefix-count");

    if (count) {
      count.textContent =
        currentLanguage === "en"
          ? `${active}/${prefixes.length} active`
          : `${active}/${prefixes.length} ativas`;
    }
  }

  async function autoDetectAndSaveVenuePrefixes({ onlyWhenEmpty = false, allowNonPipeFallback = false, showFeedback = false, allowRemote = false } = {}) {
    const savedText = storageGetRaw(KEYS.prefixText);
    if (onlyWhenEmpty && savedText !== null) {
      return [];
    }

    const status = $("#pmui-prefix-save-status");
    const input = $("#pmui-prefix-text");
    const settingsBtn = $("#pmui-prefix-detect-settings");
    const inlineBtn = $("#pmui-prefix-detect-inline");

    let detected = detectVenuePrefixesFromPage({ allowNonPipeFallback });

    if (!detected.length && allowRemote) {
      if (showFeedback && status) {
        status.textContent = currentLanguage === "en"
          ? "Detecting club networks…"
          : "Detectando redes de clubes…";
      }
      if (settingsBtn) settingsBtn.disabled = true;
      if (inlineBtn) inlineBtn.disabled = true;
      try {
        detected = await detectVenuePrefixesAcrossPages({ allowNonPipeFallback });
      } catch (err) {
        if (showFeedback && status) {
          status.textContent = err?.message || String(err);
        }
        return [];
      } finally {
        if (settingsBtn) settingsBtn.disabled = false;
        if (inlineBtn) inlineBtn.disabled = false;
      }
    }

    if (!detected.length) {
      if (showFeedback && status) {
        status.textContent = currentLanguage === "en"
          ? "No club networks could be detected for your character or saved bands."
          : "Nenhuma rede pôde ser detectada para o personagem ou bandas cadastradas.";
      }
      return [];
    }

    const existing = getClubPrefixes();
    const seen = new Set(existing.map(normalize));
    const merged = existing.slice();
    detected.forEach(prefix => {
      const key = normalize(prefix);
      if (key && !seen.has(key)) {
        seen.add(key);
        merged.push(prefix);
      }
    });

    if (input) {
      input.value = merged.join(", ");
    }
    storageSetRaw(KEYS.prefixText, merged.join(", "));

    const prevState = getPrefixState();
    const nextState = Object.fromEntries(
      merged.map(prefix => [
        prefix,
        Object.prototype.hasOwnProperty.call(prevState, prefix) ? prevState[prefix] !== false : true
      ])
    );
    writeJson(KEYS.prefixState, nextState);

    buildPrefixes();
    populateProfileNetworkOptions();

    if (showFeedback && status) {
      status.textContent = currentLanguage === "en"
        ? `Detected ${detected.length} network(s) (${merged.length} saved).`
        : `${detected.length} rede(s) detectada(s) (${merged.length} salva(s)).`;
    }
    return merged;
  }

  function renderSettingsNetworks() {
    const listEl = $("#pmui-settings-network-list");
    if (!listEl) return;

    const prefixes = getClubPrefixes();
    const state = getPrefixState();
    const isEn = currentLanguage === "en";

    if (!prefixes.length) {
      listEl.innerHTML = `<div class="pmui-status">${escapeHtml(isEn ? "No club networks saved yet." : "Nenhuma rede de clubes salva ainda.")}</div>`;
      return;
    }

    listEl.innerHTML = prefixes.map(prefix => {
      const enabled = state[prefix] !== false;
      return `
        <div class="pmui-profile-item" data-network-name="${escapeHtml(prefix)}">
          <div class="pmui-profile-item-info">
            <strong>${escapeHtml(prefix)}</strong>
            <small>${escapeHtml(enabled ? (isEn ? "Active in Create Route" : "Ativa em Criar Rota") : (isEn ? "Inactive" : "Inativa"))}</small>
          </div>
          <button class="${enabled ? "pmui-start" : "pmui-secondary"} pmui-network-toggle" type="button" title="${escapeHtml(enabled ? (isEn ? "Deactivate" : "Desativar") : (isEn ? "Activate" : "Ativar"))}">
            <i class="fa-solid ${enabled ? "fa-check" : "fa-pause"}"></i>
          </button>
          <button class="pmui-stop pmui-network-delete" type="button" title="${escapeHtml(isEn ? "Remove network" : "Remover rede")}">
            <i class="fa-solid fa-trash-can"></i>
          </button>
        </div>
      `;
    }).join("");

    listEl.querySelectorAll(".pmui-network-toggle").forEach(button => {
      button.addEventListener("click", () => {
        const name = button.closest(".pmui-profile-item")?.dataset.networkName;
        if (!name) return;
        const next = getPrefixState();
        next[name] = next[name] === false;
        writeJson(KEYS.prefixState, next);
        buildPrefixes();
      });
    });

    listEl.querySelectorAll(".pmui-network-delete").forEach(button => {
      button.addEventListener("click", () => {
        const name = button.closest(".pmui-profile-item")?.dataset.networkName;
        if (!name) return;
        const remaining = getClubPrefixes().filter(item => normalize(item) !== normalize(name));
        storageSetRaw(KEYS.prefixText, remaining.join(", "));
        if ($("#pmui-prefix-text")) $("#pmui-prefix-text").value = remaining.join(", ");
        const nextState = { ...getPrefixState() };
        delete nextState[name];
        writeJson(KEYS.prefixState, nextState);
        buildPrefixes();
        populateProfileNetworkOptions();
      });
    });
  }

  function buildPrefixes() {
    const prefixes =
      getClubPrefixes();

    const state =
      getPrefixState();

    const container =
      $("#pmui-prefixes");

    if (!prefixes.length) {
      container.innerHTML = `
        <div
          class="pmui-small"
          style="grid-column:1/-1;"
        >
          <div>${escapeHtml(currentLanguage === "en"
            ? "No networks saved yet. All venues will be accepted."
            : "Nenhuma rede cadastrada. Todos os locais serão aceitos.")}</div>
          <div class="pmui-row pmui-row-compact" style="margin-top:8px;">
            <button id="pmui-prefix-detect-inline" class="pmui-secondary" type="button">
              <i class="fa-solid fa-wand-magic-sparkles" aria-hidden="true"></i>
              <span>${escapeHtml(currentLanguage === "en" ? "Detect from page" : "Detectar da página")}</span>
            </button>
            <button id="pmui-prefix-open-settings" class="pmui-secondary" type="button">
              <i class="fa-solid fa-gear" aria-hidden="true"></i>
              <span>${escapeHtml(currentLanguage === "en" ? "Configure in Settings" : "Configurar redes")}</span>
            </button>
          </div>
        </div>
      `;

      container.querySelector("#pmui-prefix-detect-inline")?.addEventListener("click", () => {
        autoDetectAndSaveVenuePrefixes({ onlyWhenEmpty: false, allowNonPipeFallback: true, showFeedback: true, allowRemote: true });
      });
      container.querySelector("#pmui-prefix-open-settings")?.addEventListener("click", () => {
        showTab("settings");
      });

      updatePrefixSummary();
      renderSettingsNetworks();
      return;
    }

    container.innerHTML =
      prefixes
        .map(
          prefix => `
            <label>
              <input
                type="checkbox"
                data-prefix="${escapeHtml(prefix)}"
                ${state[prefix] ? "checked" : ""}
              >

              <span>
                ${escapeHtml(prefix)}
              </span>
            </label>
          `
        )
        .join("");

    container
      .querySelectorAll(
        "input[data-prefix]"
      )
      .forEach(
        input => {
          input.addEventListener(
            "change",
            () => {
              const next =
                Object.fromEntries(
                  prefixes.map(
                    prefix => {
                      const checkbox =
                        [
                          ...container.querySelectorAll(
                            "input[data-prefix]"
                          )
                        ].find(
                          item =>
                            item.dataset.prefix ===
                            prefix
                        );

                      return [
                        prefix,
                        Boolean(
                          checkbox?.checked
                        )
                      ];
                    }
                  )
                );

              writeJson(
                KEYS.prefixState,
                next
              );

              updatePrefixSummary();
            }
          );
        }
      );

    updatePrefixSummary();
    renderSettingsNetworks();
  }

  function saveVenueWords() {
    const input =
      $("#pmui-prefix-text");

    const status =
      $("#pmui-prefix-save-status");

    const previousState =
      getPrefixState();

    const previousByNormalisedName =
      new Map(
        Object.entries(
          previousState
        ).map(
          (
            [
              name,
              enabled
            ]
          ) => [
            normalize(
              name
            ),

            enabled !==
            false
          ]
        )
      );

    storageSetRaw(
      KEYS.prefixText,
      input.value
    );

    const nextPrefixes =
      getClubPrefixes();

    const nextState =
      Object.fromEntries(
        nextPrefixes.map(
          prefix => [
            prefix,

            previousByNormalisedName.has(
              normalize(
                prefix
              )
            )
              ? previousByNormalisedName.get(
                  normalize(
                    prefix
                  )
                )
              : true
          ]
        )
      );

    writeJson(
      KEYS.prefixState,
      nextState
    );

    buildPrefixes();
    populateProfileNetworkOptions();

    status.textContent =
      nextPrefixes.length
        ? `Saved ${nextPrefixes.length} venue word(s). / ` +
          `${nextPrefixes.length} palavra(s) guardada(s).`
        : "Saved. With no words listed, all venues are allowed. / " +
          "Guardado. Sem palavras, todos os locais são permitidos.";
  }

  function saveQueue() {
    if (
      !Array.isArray(
        tourQueue
      )
    ) {
      tourQueue =
        [];
    }

    writeJson(
      KEYS.queue,
      tourQueue
    );
  }

  function reloadReportFromStorage() {
    const loaded = readJson(
      KEYS.report,
      []
    );
    report = Array.isArray(loaded) ? loaded : [];
    return report;
  }

  function addReport(entry) {
    reloadReportFromStorage();
    report.push(
      {
        id:
          `${Date.now()}-${Math.random()}`,

        created:
          new Date()
            .toISOString(),

        ...entry
      }
    );

    writeJson(
      KEYS.report,
      report
    );

    renderReport();
  }

  function sortKeyForReportDate(value) {
    const raw = String(value || "").trim();
    if (!raw || raw === "-") return "";
    const isoMatches = [...raw.matchAll(/(\d{4})-(\d{2})-(\d{2})/g)]
      .map(m => `${m[1]}-${m[2]}-${m[3]}`);
    if (isoMatches.length) {
      isoMatches.sort();
      return isoMatches[isoMatches.length - 1];
    }
    const dmyMatches = [...raw.matchAll(/(\d{1,2})[./-](\d{1,2})[./-](\d{4})/g)]
      .map(m => `${m[3]}-${pad2(m[2])}-${pad2(m[1])}`);
    if (dmyMatches.length) {
      dmyMatches.sort();
      return dmyMatches[dmyMatches.length - 1];
    }
    return "";
  }

  function sortedReportItems(items = report) {
    return (Array.isArray(items) ? items : [])
      .map((item, originalIndex) => ({ item, originalIndex }))
      .sort((a, b) => {
        const da = sortKeyForReportDate(a.item?.date);
        const db = sortKeyForReportDate(b.item?.date);
        if (da !== db) {
          if (!da) return 1;
          if (!db) return -1;
          return db.localeCompare(da);
        }
        const ta = String(a.item?.time || "");
        const tb = String(b.item?.time || "");
        if (ta !== tb) return tb.localeCompare(ta);
        const ca = String(a.item?.created || "");
        const cb = String(b.item?.created || "");
        if (ca !== cb) return cb.localeCompare(ca);
        return b.originalIndex - a.originalIndex;
      })
      .map(entry => entry.item);
  }

  function renderReport() {
    reloadReportFromStorage();
    $("#pmui-report tbody").innerHTML =
      sortedReportItems(report)
        .map(
          (
            item,
            index
          ) => `
            <tr>
              <td>${index + 1}</td>
              <td>${escapeHtml(item.mode || "-")}</td>
              <td>${escapeHtml(item.artistId || "-")}</td>
              <td>${escapeHtml(item.artistName || "-")}</td>
              <td>${escapeHtml(item.date || "-")}</td>
              <td>${escapeHtml(item.city || "-")}</td>
              <td>${escapeHtml(item.venue || "-")}</td>
              <td>${escapeHtml(item.time || "-")}</td>

              <td
                style="
                  color:${item.success ? "#4ade80" : item.uncertain ? "#fbbf24" : "#f87171"};
                  font-weight:700;
                "
              >
                ${item.success ? "OK" : item.uncertain ? "UNKNOWN / INCERTO" : "FAILED / FALHA"}
              </td>

              <td>${escapeHtml(item.message || "")}</td>
            </tr>
          `
        )
        .join("");
  }

  function reportText(items) {
    return items
      .map(
        item =>
          `${item.success ? "OK" : item.uncertain ? "UNKNOWN" : "FAILED"} | ` +
          `${item.mode || "-"} | ` +
          `${item.artistName || item.artistId || "-"} | ` +
          `${item.date || "-"} | ` +
          `${item.city || "-"} | ` +
          `${item.venue || "-"} | ` +
          `${item.time || "-"} | ` +
          `${item.message || ""}`
      )
      .join(
        "\n"
      );
  }

  async function copyText(
    text,
    successMessage
  ) {
    if (!text) {
      alert(
        "Nothing to copy. / Nada para copiar."
      );

      return;
    }

    try {
      await navigator.clipboard.writeText(
        text
      );
    } catch {
      const area =
        document.createElement(
          "textarea"
        );

      area.value =
        text;

      area.style.position =
        "fixed";

      area.style.left =
        "-9999px";

      document.body.appendChild(
        area
      );

      area.select();

      document.execCommand(
        "copy"
      );

      area.remove();
    }

    alert(
      successMessage
    );
  }

  function renderQueue() {
    const container =
      $("#pmui-queue-list");

    $("#pmui-queue-count").textContent =
      String(
        tourQueue.length
      );

    if (!tourQueue.length) {
      container.innerHTML = `
        <div class="pmui-status">
          A fila está vazia.
        </div>
      `;

      return;
    }

    container.innerHTML =
      tourQueue
        .map(
          (
            task,
            index
          ) => {
            const sent =
              task.shows.filter(
                show =>
                  show.status ===
                  "sent"
              ).length;

            const failed =
              task.shows.filter(
                show =>
                  show.status ===
                  "failed"
              ).length;

            const unknown =
              task.shows.filter(
                show =>
                  show.status ===
                  "unknown"
              ).length;

            const pending =
              task.shows.length -
              sent -
              failed -
              unknown;

            const importedCompanies =
              [
                ...new Set(
                  task.shows
                    .map(
                      show =>
                        String(
                          show.importedCompanyName ||
                          ""
                        ).trim()
                    )
                    .filter(Boolean)
                )
              ];

            const sourceMeta =
              importedCompanies.length
                ? ` · Rede: ${importedCompanies.join(", ")}`
                : (currentLanguage === "en" ? " · Create Route" : " · Criar Rota");

            return `
              <div
                class="pmui-task"
                draggable="true"
                data-task-id="${escapeHtml(task.id)}"
              >
                <span
                  class="pmui-drag"
                  title="Arrastar"
                >
                  <i class="fa-solid fa-grip-vertical" aria-hidden="true"></i>
                </span>

                <span class="pmui-order">
                  ${index + 1}
                </span>

                <div class="pmui-task-info">
                  <div class="pmui-task-name">
                    ${escapeHtml(task.artistName)}
                  </div>

                  <div class="pmui-task-meta">
                    ID ${task.artistId} ·
                    ${task.shows.length} shows ·
                    ${sent} enviados ·
                    ${failed} falharam ·
                    ${unknown} incertos ·
                    ${pending} pendentes${escapeHtml(sourceMeta)}
                  </div>
                </div>

                <div class="pmui-task-actions">
                  <button
                    class="pmui-secondary pmui-move-up"
                    data-task-id="${escapeHtml(task.id)}"
                    type="button"
                    ${index === 0 ? "disabled" : ""}
                  title="Mover para cima"
                  aria-label="Mover para cima"
                  >
                    <i class="fa-solid fa-chevron-up" aria-hidden="true"></i>
                  </button>

                  <button
                    class="pmui-secondary pmui-move-down"
                    data-task-id="${escapeHtml(task.id)}"
                    type="button"
                    ${index === tourQueue.length - 1 ? "disabled" : ""}
                  title="Mover para baixo"
                  aria-label="Mover para baixo"
                  >
                    <i class="fa-solid fa-chevron-down" aria-hidden="true"></i>
                  </button>

                  <button
                    class="pmui-secondary pmui-edit-task"
                    data-task-id="${escapeHtml(task.id)}"
                    type="button"
                  title="Editar rota"
                  aria-label="Editar rota"
                  >
                    <i class="fa-solid fa-pen" aria-hidden="true"></i>
                  </button>

                  <button
                    class="pmui-stop pmui-remove-task"
                    data-task-id="${escapeHtml(task.id)}"
                    type="button"
                  title="Remover da fila"
                  aria-label="Remover da fila"
                  >
                    <i class="fa-solid fa-trash-can" aria-hidden="true"></i>
                  </button>
                </div>
              </div>
            `;
          }
        )
        .join("");

    container
      .querySelectorAll(
        ".pmui-task"
      )
      .forEach(
        item => {
          item.addEventListener(
            "dragstart",
            () => {
              draggedTaskId =
                item.dataset.taskId;

              item.classList.add(
                "dragging"
              );
            }
          );

          item.addEventListener(
            "dragend",
            () => {
              draggedTaskId =
                null;

              item.classList.remove(
                "dragging"
              );

              container
                .querySelectorAll(
                  ".drag-over"
                )
                .forEach(
                  element =>
                    element.classList.remove(
                      "drag-over"
                    )
                );
            }
          );

          item.addEventListener(
            "dragover",
            event => {
              event.preventDefault();

              item.classList.add(
                "drag-over"
              );
            }
          );

          item.addEventListener(
            "dragleave",
            () =>
              item.classList.remove(
                "drag-over"
              )
          );

          item.addEventListener(
            "drop",
            event => {
              event.preventDefault();

              item.classList.remove(
                "drag-over"
              );

              const targetId =
                item.dataset.taskId;

              if (
                !draggedTaskId ||
                draggedTaskId ===
                  targetId
              ) {
                return;
              }

              const fromIndex =
                tourQueue.findIndex(
                  task =>
                    task.id ===
                    draggedTaskId
                );

              const toIndex =
                tourQueue.findIndex(
                  task =>
                    task.id ===
                    targetId
                );

              if (
                fromIndex <
                  0 ||
                toIndex <
                  0
              ) {
                return;
              }

              const [
                moved
              ] =
                tourQueue.splice(
                  fromIndex,
                  1
                );

              tourQueue.splice(
                toIndex,
                0,
                moved
              );

              saveQueue();
              renderQueue();
            }
          );
        }
      );

    container
      .querySelectorAll(
        ".pmui-move-up"
      )
      .forEach(
        button => {
          button.addEventListener(
            "click",
            () =>
              moveTask(
                button.dataset.taskId,
                -1
              )
          );
        }
      );

    container
      .querySelectorAll(
        ".pmui-move-down"
      )
      .forEach(
        button => {
          button.addEventListener(
            "click",
            () =>
              moveTask(
                button.dataset.taskId,
                1
              )
          );
        }
      );

    container
      .querySelectorAll(
        ".pmui-edit-task"
      )
      .forEach(
        button => {
          button.addEventListener(
            "click",
            () =>
              openEditTask(
                button.dataset.taskId
              )
          );
        }
      );

    container
      .querySelectorAll(
        ".pmui-remove-task"
      )
      .forEach(
        button => {
          button.addEventListener(
            "click",
            () =>
              removeTask(
                button.dataset.taskId
              )
          );
        }
      );
  }

  function moveTask(
    taskId,
    direction
  ) {
    const index =
      tourQueue.findIndex(
        task =>
          task.id ===
          taskId
      );

    const target =
      index +
      direction;

    if (
      index <
        0 ||
      target <
        0 ||
      target >=
        tourQueue.length
    ) {
      return;
    }

    [
      tourQueue[index],
      tourQueue[target]
    ] = [
      tourQueue[target],
      tourQueue[index]
    ];

    saveQueue();
    renderQueue();
  }

  function removeTask(taskId) {
    const task =
      tourQueue.find(
        item =>
          item.id ===
          taskId
      );

    if (!task) {
      return;
    }

    if (
      !confirm(
        `Remove ${task.artistName} from the queue? / ` +
        `Remover ${task.artistName} da fila?`
      )
    ) {
      return;
    }

    tourQueue =
      tourQueue.filter(
        item =>
          item.id !==
          taskId
      );

    saveQueue();
    renderQueue();
  }

  function openEditTask(taskId) {
    const task =
      tourQueue.find(
        item =>
          item.id ===
          taskId
      );

    if (!task) {
      return;
    }

    $("#pmui-edit-overlay").dataset.taskId =
      taskId;

    $("#pmui-edit-title").textContent =
      `Edit ${task.artistName} / Editar ${task.artistName}`;

    $("#pmui-edit-route").value =
      task.shows
        .map(
          show =>
            `${show.cityName}, ` +
            `${isoToDisplay(show.date).replace(/\./g, "/")}, ` +
            `${show.time}`
        )
        .join(
          "\n"
        );

    $("#pmui-edit-overlay").style.display =
      "flex";
  }

        function readVisibleRun() {
    const run =
      readJson(
        KEYS.visibleRun,
        null
      );

    if (
      !run ||
      typeof run !==
        "object" ||
      !Array.isArray(
        run.items
      )
    ) {
      return null;
    }

    return run;
  }

  function saveVisibleRun(run) {
    if (!run) {
      storageRemove(
        KEYS.visibleRun
      );
      if (typeof syncQuickStopButton === "function") syncQuickStopButton();

      return;
    }

    // A callback from an older page must never be able to revive a run
    // after the user has pressed Stop.
    if (hardStopMatchesRun(run)) {
      return;
    }

    writeJson(
      KEYS.visibleRun,
      run
    );
    if (typeof syncQuickStopButton === "function") syncQuickStopButton();
  }

  function visibleRunTab(mode) {
    if (mode === "IMPORT") {
      return "import";
    }

    if (mode === "QUEUE") {
      return "queue";
    }

    return "quick";
  }

  function visibleRunStatusElement(mode) {
    if (mode === "IMPORT") {
      return $(
        "#pmui-import-run-status"
      );
    }

    if (mode === "QUEUE") {
      return $(
        "#pmui-queue-status"
      );
    }

    return $(
      "#pmui-quick-status"
    );
  }

  function setVisibleRunStatus(
    run,
    message
  ) {
    const element =
      visibleRunStatusElement(
        run?.mode ||
        "QUICK"
      );

    if (element) {
      element.textContent =
        message;
    }
  }

  function haltVisibleRunForUnavailableDate(run, item) {
    const requestedDate = dateToIso(item?.date) || String(item?.date || "");
    const range = availableDateRange();
    const lastAvailable = range.max ? isoToDisplay(range.max) : "—";
    const requestedDisplay = requestedDate ? isoToDisplay(requestedDate) : "—";
    const message = currentLanguage === "en"
      ? `Stopped: ${requestedDisplay} is not available yet. The last available date is ${lastAvailable}. No future invitation was sent and the remaining items stay pending.`
      : `Parado: ${requestedDisplay} ainda não está disponível. A última data disponível é ${lastAvailable}. Nenhum convite futuro foi enviado e os restantes ficam pendentes.`;

    clearRunTimeouts();
    stopRequested = true;
    queueRunning = false;
    importRunning = false;

    if (run) {
      run.active = false;
      run.stopRequested = true;
      run.stopped = true;
      run.stopReason = "date-unavailable";
      run.unavailableDate = requestedDate;
      run.stoppedAt = new Date().toISOString();
      saveVisibleRun(run);
      setVisibleRunStatus(run, message);
    }

    updateImportControls();
    renderQueue();
    updateQueuePauseButton();
  }

  function stopVisibleRun(
    message =
      "Parado. O progresso enviado já foi guardado."
  ) {
    const run =
      readVisibleRun();

    // Broadcast first so every live callback, frame and duplicate instance
    // receives the stop before any more postback or Invite click can happen.
    broadcastHardStop(run);
    applyHardStopLocally();

    if (run) {
      run.active = false;
      run.stopRequested = true;
      run.stopped = true;
      run.stoppedAt = new Date().toISOString();

      setVisibleRunStatus(
        run,
        message
      );
    }

    // Remove the resumable state completely. Queue progress is already saved
    // show by show, and History keeps everything already processed.
    storageRemove(
      KEYS.visibleRun
    );

    // Abort an in-flight venue postback/page load. This is the missing part
    // that previously left Popmundo showing “Loading status…” indefinitely.
    try {
      iframe?.contentWindow?.stop?.();
    } catch (_) {}

    try {
      unsafeWindow?.stop?.();
    } catch (_) {}

    try {
      window.stop();
    } catch (_) {}

    updateImportControls();
    renderQueue();
    updateQueuePauseButton();
  }

  function invitationSourceType(
    task,
    show,
    mode = ""
  ) {
    const explicit =
      String(
        show?.sourceType ||
        task?.sourceType ||
        ""
      )
        .trim()
        .toUpperCase();

    if (explicit) {
      return explicit;
    }

    if (
      String(
        mode
      ).toUpperCase() ===
      "IMPORT"
    ) {
      return "IMPORT";
    }

    if (
      show?.importedCompanyName ||
      task?.importedCompanyName ||
      show?.importedRider !==
        null &&
      show?.importedRider !==
        undefined ||
      task?.importedRider !==
        null &&
      task?.importedRider !==
        undefined ||
      show?.importedArtistCut !==
        null &&
      show?.importedArtistCut !==
        undefined ||
      task?.importedArtistCut !==
        null &&
      task?.importedArtistCut !==
        undefined
    ) {
      return "IMPORT";
    }

    return "QUICK";
  }

  function visibleRunItemFromShow({
    mode,
    task,
    show,
    overrides = {},
    queueTaskId =
      null
  }) {
    const sourceType =
      invitationSourceType(
        task,
        show,
        mode
      );

    const isImported =
      sourceType ===
      "IMPORT";

    const importedCompanyName =
      show?.importedCompanyName ??
      task?.importedCompanyName ??
      "";

    const importedCompanyId =
      show?.importedCompanyId ??
      task?.importedCompanyId ??
      null;

    const importedRider =
      show?.importedRider ??
      task?.importedRider ??
      null;

    const importedArtistCut =
      show?.importedArtistCut ??
      task?.importedArtistCut ??
      null;

    const importedTicketPrice =
      show?.importedTicketPrice ??
      task?.importedTicketPrice ??
      null;

    return {
      id:
        `run-item-${Date.now()}-${Math.random()}`,

      mode,

      sourceType,

      artistId:
        Number(
          task?.artistId ||
          0
        ),

      artistName:
        task?.artistName ||
        `Artist ${task?.artistId || ""}`,

      cityId:
        Number(
          show?.cityId ||
          0
        ),

      cityName:
        show?.cityName ||
        "",

      date:
        show?.date ||
        "",

      time:
        show?.time ||
        "",

      companyName:
        isImported
          ? String(
              importedCompanyName ||
              ""
            ).trim()
          : "",

      companyId:
        isImported
          ? importedCompanyId
          : null,

      rider:
        isImported
          ? importedRider
          : overrides.rider !==
              null &&
            overrides.rider !==
              undefined
            ? overrides.rider
            : null,

      artistCut:
        isImported
          ? importedArtistCut
          : overrides.artistCut !==
              null &&
            overrides.artistCut !==
              undefined
            ? overrides.artistCut
            : null,

      ticketPrice:
        isImported
          ? importedTicketPrice
          : overrides.ticketPrice ??
            null,

      queueTaskId,

      queueShowKey:
        queueTaskId
          ? showKey(
              show
            )
          : null
    };
  }

  function updateQueueShowFromVisibleRun(
    item,
    result
  ) {
    if (!item.queueTaskId) {
      return;
    }

    const task =
      tourQueue.find(
        candidate =>
          String(
            candidate.id
          ) ===
          String(
            item.queueTaskId
          )
      );

    const show =
      task?.shows?.find(
        candidate =>
          showKey(
            candidate
          ) ===
          item.queueShowKey
      );

    if (!show) {
      return;
    }

    show.status =
      result.success
        ? "sent"
        : result.uncertain
          ? "unknown"
          : "failed";

    show.message =
      result.message ||
      "";

    show.venue =
      result.venue ||
      "-";

    saveQueue();
    renderQueue();
  }

  function reportBandGroupKey(item) {
    return item?.queueTaskId
      ? String(item.queueTaskId)
      : `artist:${item?.artistId || 0}`;
  }

  function recordVisibleRunResult(
    run,
    item,
    result
  ) {
    updateQueueShowFromVisibleRun(
      item,
      result
    );

    if (!run.bandProgress || typeof run.bandProgress !== "object") {
      run.bandProgress = {};
    }

    const groupKey = reportBandGroupKey(item);
    if (!run.bandProgress[groupKey]) {
      run.bandProgress[groupKey] = {
        artistId: item.artistId,
        artistName: item.artistName || `Artist ${item.artistId}`,
        mode: item.mode || run.mode,
        okCount: 0,
        failCount: 0,
        firstDate: item.date || "",
        lastDate: item.date || ""
      };
    }

    const bandState = run.bandProgress[groupKey];
    if (item.date) {
      if (!bandState.firstDate || item.date < bandState.firstDate) {
        bandState.firstDate = item.date;
      }
      if (!bandState.lastDate || item.date > bandState.lastDate) {
        bandState.lastDate = item.date;
      }
    }

    if (result.success) {
      bandState.okCount += 1;
    } else {
      bandState.failCount += 1;
      addReport(
        {
          mode:
            item.mode ||
            run.mode,

          artistId:
            item.artistId,

          artistName:
            item.artistName ||
            `Artist ${item.artistId}`,

          date:
            item.date ||
            "-",

          city:
            item.cityName ||
            "-",

          venue:
            result.venue ||
            run.currentVenue?.name ||
            "-",

          time:
            item.time ||
            "-",

          success:
            false,

          uncertain:
            Boolean(
              result.uncertain
            ),

          message:
            result.message ||
            ""
        }
      );
    }

    const remaining = Array.isArray(run.items)
      ? run.items.slice(Number(run.index || 0) + 1)
      : [];
    const hasMoreForBand = remaining.some(
      next => reportBandGroupKey(next) === groupKey
    );

    if (!hasMoreForBand && bandState.failCount === 0 && bandState.okCount > 0) {
      const dateRange = bandState.firstDate
        ? (
            bandState.firstDate === bandState.lastDate || !bandState.lastDate
              ? bandState.firstDate
              : `${bandState.firstDate} → ${bandState.lastDate}`
          )
        : "-";

      addReport(
        {
          mode:
            bandState.mode ||
            run.mode,

          artistId:
            bandState.artistId,

          artistName:
            bandState.artistName,

          date:
            dateRange,

          city:
            "-",

          venue:
            "-",

          time:
            "-",

          success:
            true,

          uncertain:
            false,

          message:
            `All OK! ${bandState.okCount} invitation(s) sent successfully. / Tudo OK! ${bandState.okCount} convite(s) enviado(s) com sucesso.`
        }
      );
    }
  }

  function advanceVisibleRun(
    run,
    result
  ) {
    const item =
      run.items[
        run.index
      ];

    if (item) {
      recordVisibleRunResult(
        run,
        item,
        result
      );
    }

    run.index +=
      1;

    run.phase =
      "selectVenue";

    run.candidateIndex =
      0;

    run.candidateCount =
      0;

    run.currentVenue =
      null;

    run.currentTicketPrice =
      null;

    run.lastResult =
      result;

    run.updatedAt =
      new Date()
        .toISOString();

    saveVisibleRun(
      run
    );
  }

  function finishVisibleRun(run) {
    run.active =
      false;

    run.finishedAt =
      new Date()
        .toISOString();

    const total =
      run.items.length;

    setVisibleRunStatus(
      run,
      `Finalizado. ${total} convite(s) processado(s).`
    );

    saveVisibleRun(
      null
    );

    queueRunning =
      false;

    importRunning =
      false;

    renderQueue();
    renderReport();
    updateImportControls();
  }

  function startVisibleRun(
    mode,
    items
  ) {
    const existing =
      readVisibleRun();

    if (
      existing?.active
    ) {
      setVisibleRunStatus(
        existing,
        "Já existe um envio em andamento. Pare-o antes de iniciar outro."
      );

      return false;
    }

    if (
      !Array.isArray(
        items
      ) ||
      !items.length
    ) {
      const temporary = {
        mode
      };

      setVisibleRunStatus(
        temporary,
        "Nenhum convite válido para processar."
      );

      return false;
    }

    const run = {
      version:
        "4.1.2",

      id:
        `visible-run-${Date.now()}-${Math.random()}`,

      active:
        true,

      mode,

      items,

      index:
        0,

      phase:
        "selectVenue",

      candidateIndex:
        0,

      candidateCount:
        0,

      currentVenue:
        null,

      currentTicketPrice:
        null,

      createdAt:
        new Date()
          .toISOString()
    };

    storageRemove(
      KEYS.hardStop
    );

    try {
      delete unsafeWindow.__PMUI_UNIFIED_INVITES_HARD_STOP__;
    } catch (_) {}

    stopRequested =
      false;

    queueRunning =
      mode ===
      "QUEUE";

    importRunning =
      mode ===
      "IMPORT";

    saveVisibleRun(
      run
    );

    storageSetRaw(
      KEYS.hidden,
      "0"
    );

    storageSetRaw(
      KEYS.tab,
      visibleRunTab(
        mode
      )
    );

    setHidden(
      false
    );

    showTab(
      visibleRunTab(
        mode
      )
    );

    setVisibleRunStatus(
      run,
      `A iniciar 1 de ${items.length}…`
    );

    updateImportControls();

    trackedRunTimeout(
      resumeVisibleRun,
      120
    );

    return true;
  }

  function currentVisibleRunProgress(
    run,
    item
  ) {
    return (
      `[${run.index + 1}/${run.items.length}] ` +
      `${item.artistName || `Artist ${item.artistId}`} — ` +
      `${item.cityName}, ${isoToDisplay(item.date)}, ${item.time}`
    );
  }

  function triggerVisibleVenuePostback(
    venueId,
    run
  ) {
    if (!visibleRunMayContinue(run)) {
      return false;
    }
    const select =
      document.getElementById(
        IDS.venues
      );

    const option =
      findOption(
        select,
        candidate =>
          Number(
            candidate.value
          ) ===
          Number(
            venueId
          )
      );

    if (
      !select ||
      !option
    ) {
      throw new Error(
        "O local selecionado não foi encontrado no formulário visível."
      );
    }

    select.value =
      option.value;

    select.selectedIndex =
      option.index;

    select.style.outline =
      "2px solid rgba(96,199,168,.9)";

    select.style.outlineOffset =
      "2px";

    select.dispatchEvent(
      new Event(
        "input",
        {
          bubbles:
            true
        }
      )
    );

    if (
      typeof unsafeWindow?.__doPostBack ===
      "function"
    ) {
      if (!visibleRunMayContinue(run)) {
        return false;
      }

      unsafeWindow.__doPostBack(
        select.name,
        ""
      );

      return true;
    }

    if (!visibleRunMayContinue(run)) {
      return false;
    }

    select.dispatchEvent(
      new Event(
        "change",
        {
          bubbles:
            true
        }
      )
    );

    return true;
  }

  function submitVisibleInvitationForm(run) {
    if (!visibleRunMayContinue(run)) {
      return false;
    }
    const inviteButton =
      document.getElementById(
        IDS.invite
      );

    if (!inviteButton) {
      throw new Error(
        "O botão Invite não foi encontrado no formulário visível."
      );
    }

    // Preserve Popmundo's native ASP.NET click/submit behaviour.
    // Removing the button's handlers prevents the real Invite action from
    // being submitted even though the page appears to refresh.
    if (!visibleRunMayContinue(run)) {
      return false;
    }

    inviteButton.focus();
    inviteButton.click();
    return true;
  }

  function visiblePageResult() {
    return frameResult();
  }

  let visibleRunLock =
    false;

  function visibleRunMayContinue(run) {
    if (
      stopRequested ||
      !run?.active ||
      run?.stopRequested ||
      run?.stopped ||
      hardStopMatchesRun(run)
    ) {
      return false;
    }

    const persisted =
      readVisibleRun();

    return Boolean(
      persisted?.active &&
      !persisted?.stopRequested &&
      !persisted?.stopped &&
      !hardStopMatchesRun(persisted) &&
      String(persisted.id) ===
        String(run.id)
    );
  }

  async function waitWhileVisibleRunIsActive(
    milliseconds,
    run
  ) {
    let remaining = Math.max(
      0,
      Number(milliseconds) || 0
    );

    while (remaining > 0) {
      if (!visibleRunMayContinue(run)) {
        return false;
      }

      const slice = Math.min(
        50,
        remaining
      );

      await sleep(slice);
      remaining -= slice;
    }

    return visibleRunMayContinue(run);
  }

  async function resumeVisibleRun() {
    if (visibleRunLock) {
      return;
    }

    const run =
      readVisibleRun();

    if (
      !run?.active ||
      !visibleRunMayContinue(
        run
      )
    ) {
      return;
    }

    visibleRunLock =
      true;

    try {
      setHidden(
        false
      );

      showTab(
        visibleRunTab(
          run.mode
        )
      );

      while (
        visibleRunMayContinue(
          run
        )
      ) {
        if (
          !visibleRunMayContinue(
            run
          )
        ) {
          return;
        }

        if (
          run.index >=
          run.items.length
        ) {
          finishVisibleRun(
            run
          );

          return;
        }

        const item =
          run.items[
            run.index
          ];

        const progress =
          currentVisibleRunProgress(
            run,
            item
          );

        setVisibleRunStatus(
          run,
          progress
        );

        if (
          !item.artistId ||
          !item.cityId ||
          !item.date ||
          !item.time
        ) {
          advanceVisibleRun(
            run,
            {
              success:
                false,

              uncertain:
                false,

              venue:
                "-",

              message:
                "Artista, cidade, data ou hora inválida."
            }
          );

          continue;
        }

        if (
          currentArtistId() !==
          Number(
            item.artistId
          )
        ) {
          run.phase =
            "selectVenue";

          saveVisibleRun(
            run
          );

          if (!visibleRunMayContinue(run)) {
            return;
          }

          location.href =
            `${location.origin}/World/Popmundo.aspx/Artist/InviteArtist/${item.artistId}`;

          return;
        }

        if (
          !item.artistName ||
          /^Artist\s+\d+$/i.test(
            item.artistName
          ) ||
          item.artistName ===
            "Invite Artist"
        ) {
          item.artistName =
            currentArtistName();

          saveVisibleRun(
            run
          );
        }

        if (
          run.phase !==
          "afterInvite"
        ) {
          const visibleDaySelect =
            document.getElementById(
              IDS.day
            );

          if (
            !findExactDateOption(
              visibleDaySelect,
              item.date
            )
          ) {
            haltVisibleRunForUnavailableDate(
              run,
              item
            );

            return;
          }
        }

        if (
          run.phase ===
          "afterInvite"
        ) {
          const result =
            visiblePageResult();

          if (
            result.found &&
            result.success
          ) {
            advanceVisibleRun(
              run,
              {
                success:
                  true,

                uncertain:
                  false,

                venue:
                  run.currentVenue?.name ||
                  "-",

                message:
                  result.message ||
                  "Convite enviado."
              }
            );

            if (
              run.index <
              run.items.length
            ) {
              if (
                !(await waitWhileVisibleRunIsActive(
                  getRandomInviteDelayMs(),
                  run
                ))
              ) {
                return;
              }

              continue;
            }

            finishVisibleRun(
              run
            );

            return;
          }

          if (
            result.found &&
            !result.success
          ) {
            const nextCandidateIndex =
              Number(
                run.candidateIndex ||
                0
              ) +
              1;

            if (
              nextCandidateIndex <
              Number(
                run.candidateCount ||
                0
              )
            ) {
              run.candidateIndex =
                nextCandidateIndex;

              run.phase =
                "selectVenue";

              run.currentVenue =
                null;

              run.lastVenueError =
                result.message ||
                "O local recusou o convite.";

              saveVisibleRun(
                run
              );

              setVisibleRunStatus(
                run,
                `${progress} · A tentar outro local…`
              );

              if (
                !(await waitWhileVisibleRunIsActive(
                  650,
                  run
                ))
              ) {
                return;
              }

              continue;
            }

            advanceVisibleRun(
              run,
              {
                success:
                  false,

                uncertain:
                  false,

                venue:
                  run.currentVenue?.name ||
                  "-",

                message:
                  result.message ||
                  "O Popmundo recusou o convite."
              }
            );

            if (
              !(await waitWhileVisibleRunIsActive(
                getRandomInviteDelayMs(),
                run
              ))
            ) {
              return;
            }

            continue;
          }

          advanceVisibleRun(
            run,
            {
              success:
                false,

              uncertain:
                true,

              venue:
                run.currentVenue?.name ||
                "-",

              message:
                "O formulário foi enviado, mas o Popmundo não mostrou uma mensagem de confirmação. Para evitar duplicados, nenhum outro local foi tentado para este convite."
            }
          );

          if (
            !(await waitWhileVisibleRunIsActive(
              getRandomInviteDelayMs(),
              run
            ))
          ) {
            return;
          }

          continue;
        }

        if (
          run.phase ===
          "afterVenue"
        ) {
          const selectedVenue =
            document.getElementById(
              IDS.venues
            );

          if (
            !selectedVenue ||
            Number(
              selectedVenue.value
            ) !==
            Number(
              run.currentVenue?.id
            )
          ) {
            run.phase =
              "selectVenue";

            saveVisibleRun(
              run
            );

            continue;
          }

          const fame =
            frameFame();

          const price =
            item.ticketPrice !==
              null &&
            item.ticketPrice !==
              undefined &&
            item.ticketPrice !==
              ""
              ? Number(
                  item.ticketPrice
                )
              : priceForFame(
                  fame
                );

          run.currentTicketPrice =
            price;

          const prepared =
            mirrorVisibleInvitation(
              {
                artistId:
                  item.artistId,

                date:
                  item.date,

                time:
                  item.time,

                venueId:
                  run.currentVenue.id,

                venueName:
                  run.currentVenue.name,

                rider:
                  item.rider,

                ticketPrice:
                  price,

                artistCut:
                  item.artistCut,

                progressText:
                  progress
              }
            );

          if (!prepared) {
          advanceVisibleRun(
            run,
              {
                success:
                  false,

                uncertain:
                  false,

                venue:
                  run.currentVenue?.name ||
                  "-",

                message:
                  !lastVisiblePreparationIssue?.dateFound
                    ? `A data ${lastVisiblePreparationIssue?.requestedDate || item.date} não existe nas opções atuais do formulário.`
                    : !lastVisiblePreparationIssue?.timeFound
                      ? `O horário ${lastVisiblePreparationIssue?.requestedTime || item.time} não existe nas opções atuais do formulário.`
                      : "O local selecionado não permaneceu disponível no formulário."
              }
            );

            continue;
          }

          run.phase =
            "afterInvite";

          run.submittedAt =
            new Date()
              .toISOString();

          saveVisibleRun(
            run
          );

          setVisibleRunStatus(
            run,
            `${progress} · A enviar agora…`
          );

          if (
            !(await waitWhileVisibleRunIsActive(
              1100,
              run
            ))
          ) {
            return;
          }

          submitVisibleInvitationForm(run);

          return;
        }

        const city =
          cityById(
            item.cityId
          ) ||
          cityByAnyName(
            item.cityName
          );

        if (!city) {
          advanceVisibleRun(
            run,
            {
              success:
                false,

              uncertain:
                false,

              venue:
                "-",

              message:
                "Cidade não reconhecida."
            }
          );

          continue;
        }

        const fixedCompany =
          String(
            item.companyName ||
            ""
          ).trim();

        const frozenNetworks =
          Object.prototype.hasOwnProperty.call(
            item,
            "networkNames"
          )
            ? item.networkNames
            : undefined;

        const artistInfo =
          frameArtistInfo();

        const candidates =
          findVenueCandidates(
            artistInfo.venues ||
            [],
            city,
            fixedCompany,
            frozenNetworks
          );

        if (!candidates.length) {
          advanceVisibleRun(
            run,
            {
              success:
                false,

              uncertain:
                false,

              venue:
                "-",

              message:
                fixedCompany
                  ? `Nenhum local da rede ${fixedCompany} foi encontrado em ${city.name}.`
                  : "Nenhum local corresponde às redes guardadas neste lote para esta cidade."
            }
          );

          continue;
        }

        run.candidateCount =
          candidates.length;

        const candidate =
          candidates[
            Number(
              run.candidateIndex ||
              0
            )
          ] ||
          candidates[0];

        run.currentVenue = {
          id:
            candidate.id,

          name:
            candidate.name
        };

        run.phase =
          "afterVenue";

        run.updatedAt =
          new Date()
            .toISOString();

        saveVisibleRun(
          run
        );

        setVisibleRunStatus(
          run,
          `${progress} · A selecionar ${candidate.name}…`
        );

        const visibleVenue =
          document.getElementById(
            IDS.venues
          );

        const visibleOption =
          findOption(
            visibleVenue,
            option =>
              Number(
                option.value
              ) ===
              Number(
                candidate.id
              )
          );

        setVisibleSelectOption(
          visibleVenue,
          visibleOption
        );

        if (
          !(await waitWhileVisibleRunIsActive(
            650,
            run
          ))
        ) {
          return;
        }

        triggerVisibleVenuePostback(
          candidate.id,
          run
        );

        return;
      }
    } catch (error) {
      const current =
        readVisibleRun();

      if (
        stopRequested ||
        current?.stopRequested ||
        current?.stopped ||
        !current?.active
      ) {
        return;
      }

      if (
        current?.active &&
        current.items[
          current.index
        ]
      ) {
        advanceVisibleRun(
          current,
          {
            success:
              false,

            uncertain:
              current.phase ===
              "afterInvite",

            venue:
              current.currentVenue?.name ||
              "-",

            message:
              error?.message ||
              String(
                error
              )
          }
        );

        setVisibleRunStatus(
          current,
          `Erro: ${error?.message || error}`
        );

        trackedRunTimeout(
          resumeVisibleRun,
          getRandomInviteDelayMs()
        );
      } else {
        saveVisibleRun(
          null
        );
      }
    } finally {
      visibleRunLock =
        false;
    }
  }

  function runQuick() {
    const overrides =
      readOverrides();

    if (
      overrides.errors.length
    ) {
      $(
        "#pmui-quick-status"
      ).textContent =
        overrides.errors.join(
          " "
        );

      return;
    }

    const year =
      Number(
        $(
          "#pmui-year"
        ).value
      );

    const defaultTime =
      $(
        "#pmui-time"
      ).value;

    const shows =
      parseRouteText(
        $(
          "#pmui-quick-text"
        ).value,
        year,
        defaultTime
      );

    if (!shows.length) {
      $(
        "#pmui-quick-status"
      ).textContent =
        "Nada para processar.";

      return;
    }

    const invalid =
      shows.find(
        show =>
          show.error ||
          !show.cityId ||
          !show.date ||
          !show.time
      );

    if (invalid) {
      $(
        "#pmui-quick-status"
      ).textContent =
        invalid.error ||
        "Uma linha da rota é inválida. O erro agora indica exatamente qual data, cidade ou horário não foi reconhecido.";

      return;
    }

    const artistId =
      parseArtistId(
        $(
          "#pmui-quick-artist"
        ).value
      ) ||
      currentArtistId();

    if (!artistId) {
      $(
        "#pmui-quick-status"
      ).textContent =
        "URL ou ID do artista inválido.";

      return;
    }

    const task = {
      artistId,

      artistName:
        artistId ===
        currentArtistId()
          ? currentArtistName()
          : `Artist ${artistId}`,

      sourceType:
        "QUICK",

      importedRider:
        null,

      importedArtistCut:
        null
    };

    const items =
      shows.map(
        show =>
          visibleRunItemFromShow(
            {
              mode:
                "QUICK",

              task,

              show,

              overrides
            }
          )
      );

    startVisibleRun(
      "QUICK",
      items
    );
  }

  function runQueue() {
    if (
      !Array.isArray(
        tourQueue
      ) ||
      !tourQueue.length
    ) {
      $(
        "#pmui-queue-status"
      ).textContent =
        "Fila vazia.";

      return;
    }

    const pendingEntries =
      [];

    tourQueue.forEach(
      task => {
        (task.shows || [])
          .filter(
            show =>
              show.status !==
                "sent" &&
              show.status !==
                "unknown"
          )
          .forEach(
            show =>
              pendingEntries.push(
                {
                  task,
                  show
                }
              )
          );
      }
    );

    if (!pendingEntries.length) {
      $(
        "#pmui-queue-status"
      ).textContent =
        "Todos os convites da fila já foram processados.";

      return;
    }

    const hasQuickEntries =
      pendingEntries.some(
        entry =>
          invitationSourceType(
            entry.task,
            entry.show,
            "QUEUE"
          ) !==
          "IMPORT"
      );

    const quickOverrides =
      readOverrides();

    if (
      hasQuickEntries &&
      quickOverrides.errors.length
    ) {
      $(
        "#pmui-queue-status"
      ).textContent =
        quickOverrides.errors.join(
          " "
        );

      return;
    }

    const items =
      pendingEntries.map(
        entry =>
          visibleRunItemFromShow(
            {
              mode:
                "QUEUE",

              task:
                entry.task,

              show:
                entry.show,

              overrides:
                invitationSourceType(
                  entry.task,
                  entry.show,
                  "QUEUE"
                ) ===
                "IMPORT"
                  ? {
                      rider:
                        null,
                      artistCut:
                        null,
                      ticketPrice:
                        null
                    }
                  : quickOverrides,

              queueTaskId:
                entry.task.id
            }
          )
      );

    startVisibleRun(
      "QUEUE",
      items
    );
  }

  function runImportedNow() {
    importPreviewTasks =
      consolidateTasks(
        importPreviewTasks
      );

    const importedValuesOnly = {
      rider:
        null,
      artistCut:
        null,
      ticketPrice:
        null,
      errors:
        []
    };

    const items =
      [];

    importPreviewTasks.forEach(
      task => {
        (task.shows || [])
          .filter(
            show =>
              show.status !==
                "sent" &&
              show.status !==
                "unknown"
          )
          .forEach(
            show =>
              items.push(
                visibleRunItemFromShow(
                  {
                    mode:
                      "IMPORT",

                    task,

                    show,

                    overrides:
                      importedValuesOnly
                  }
                )
              )
          );
      }
    );

    if (!items.length) {
      $(
        "#pmui-import-run-status"
      ).textContent =
        importPreviewTasks.length
          ? "Todos os convites importados já foram processados."
          : "Importe primeiro um ficheiro.";

      updateImportControls();
      return;
    }

    const missingCompany =
      items.find(
        item =>
          !String(
            item.companyName ||
            ""
          ).trim()
      );

    if (missingCompany) {
      $(
        "#pmui-import-run-status"
      ).textContent =
        "Um ou mais convites importados não têm Companhia/Rede. Reimporte o ficheiro correto.";

      return;
    }

    startVisibleRun(
      "IMPORT",
      items
    );
  }


  function cloneShow(show) {
    return {
      ...show,

      status:
        show.status ||
        "pending",

      message:
        show.message ||
        "",

      venue:
        show.venue ||
        ""
    };
  }

  function queueTaskIdentity(task) {
    return [
      Number(task?.artistId || 0),
      normalize(task?.routeName || task?.profileName || ""),
      normalize(task?.importedCompanyName || ""),
      normalize(task?.time1 || ""),
      normalize(task?.time2 || "")
    ].join("|");
  }

  function consolidateTasks(tasks) {
    const combined =
      new Map();

    (tasks || []).forEach(
      sourceTask => {
        const artistId =
          Number(
            sourceTask.artistId
          );

        if (!artistId) {
          return;
        }

        const identity = queueTaskIdentity(sourceTask);

        if (
          !combined.has(
            identity
          )
        ) {
          combined.set(
            identity,
            {
              id:
                sourceTask.id ||
                `task-${Date.now()}-${Math.random()}`,

              artistId,

              artistName:
                sourceTask.artistName ||
                `Artist ${artistId}`,

              sourceType:
                sourceTask.sourceType ||
                "",

              importedCompanyName:
                sourceTask.importedCompanyName ??
                "",

              importedCompanyId:
                sourceTask.importedCompanyId ??
                null,

              importedRider:
                sourceTask.importedRider ??
                null,

              importedArtistCut:
                sourceTask.importedArtistCut ??
                null,

              genre:
                sourceTask.genre || "",

              genreCode:
                sourceTask.genreCode || genreCodeFor(sourceTask.genre),

              profileName:
                sourceTask.profileName || "",

              routeName:
                sourceTask.routeName || "",

              tourProfileName:
                sourceTask.tourProfileName || "",

              time1:
                sourceTask.time1 || "",

              time2:
                sourceTask.time2 || "",

              shows:
                []
            }
          );
        }

        const target =
          combined.get(
            identity
          );

        if (
          (!target.artistName ||
            target.artistName ===
              `Artist ${artistId}`) &&
          sourceTask.artistName
        ) {
          target.artistName =
            sourceTask.artistName;
        }

        if (
          !target.sourceType &&
          sourceTask.sourceType
        ) {
          target.sourceType =
            sourceTask.sourceType;
        }

        if (
          !target.importedCompanyName &&
          sourceTask.importedCompanyName
        ) {
          target.importedCompanyName =
            sourceTask.importedCompanyName;
        }

        if (
          !target.importedCompanyId &&
          sourceTask.importedCompanyId
        ) {
          target.importedCompanyId =
            sourceTask.importedCompanyId;
        }

        if (
          target.importedRider ===
            null &&
          sourceTask.importedRider !==
            null &&
          sourceTask.importedRider !==
            undefined
        ) {
          target.importedRider =
            sourceTask.importedRider;
        }

        if (
          target.importedArtistCut ===
            null &&
          sourceTask.importedArtistCut !==
            null &&
          sourceTask.importedArtistCut !==
            undefined
        ) {
          target.importedArtistCut =
            sourceTask.importedArtistCut;
        }

        if (!target.genre && sourceTask.genre) target.genre = sourceTask.genre;
        if (!target.genreCode && (sourceTask.genreCode || sourceTask.genre)) {
          target.genreCode = sourceTask.genreCode || genreCodeFor(sourceTask.genre);
        }
        if (!target.profileName && sourceTask.profileName) target.profileName = sourceTask.profileName;
        if (!target.routeName && sourceTask.routeName) target.routeName = sourceTask.routeName;
        if (!target.tourProfileName && sourceTask.tourProfileName) target.tourProfileName = sourceTask.tourProfileName;
        if (!target.time1 && sourceTask.time1) target.time1 = sourceTask.time1;
        if (!target.time2 && sourceTask.time2) target.time2 = sourceTask.time2;

        const keys =
          new Set(
            target.shows.map(
              showKey
            )
          );

        (sourceTask.shows || []).forEach(
          sourceShow => {
            const show =
              cloneShow(
                sourceShow
              );

            if (
              !show.sourceType
            ) {
              show.sourceType =
                sourceTask.sourceType ||
                "";
            }

            if (
              !show.importedCompanyName &&
              sourceTask.importedCompanyName
            ) {
              show.importedCompanyName =
                sourceTask.importedCompanyName;
            }

            if (
              !show.importedCompanyId &&
              sourceTask.importedCompanyId
            ) {
              show.importedCompanyId =
                sourceTask.importedCompanyId;
            }

            if (
              show.importedRider ===
                undefined &&
              sourceTask.importedRider !==
                undefined
            ) {
              show.importedRider =
                sourceTask.importedRider;
            }

            if (
              show.importedArtistCut ===
                undefined &&
              sourceTask.importedArtistCut !==
                undefined
            ) {
              show.importedArtistCut =
                sourceTask.importedArtistCut;
            }

            const key =
              showKey(
                show
              );

            if (
              !keys.has(
                key
              )
            ) {
              target.shows.push(
                show
              );

              keys.add(
                key
              );
            }
          }
        );
      }
    );

    return [
      ...combined.values()
    ];
  }

  function mergeImportedTasks(tasks) {
    if (
      !Array.isArray(
        tourQueue
      )
    ) {
      tourQueue =
        [];
    }

    const consolidated =
      consolidateTasks(
        tasks
      );

    let addedArtists =
      0;

    let mergedArtists =
      0;

    let addedShows =
      0;

    consolidated.forEach(
      importedTask => {
        const existing =
          tourQueue.find(
            task =>
              queueTaskIdentity(task) ===
              queueTaskIdentity(importedTask)
          );

        if (!existing) {
          importedTask.id =
            `task-${Date.now()}-${Math.random()}`;

          tourQueue.push(
            importedTask
          );

          addedArtists++;
          addedShows +=
            importedTask.shows.length;

          return;
        }

        mergedArtists++;

        const keys =
          new Set(
            existing.shows.map(
              showKey
            )
          );

        importedTask.shows.forEach(
          show => {
            const key =
              showKey(
                show
              );

            if (
              !keys.has(
                key
              )
            ) {
              existing.shows.push(
                cloneShow(
                  show
                )
              );

              keys.add(
                key
              );

              addedShows++;
            }
          }
        );

        if (
          !existing.sourceType &&
          importedTask.sourceType
        ) {
          existing.sourceType =
            importedTask.sourceType;
        }

        if (
          !existing.importedCompanyName &&
          importedTask.importedCompanyName
        ) {
          existing.importedCompanyName =
            importedTask.importedCompanyName;
        }

        if (
          !existing.importedCompanyId &&
          importedTask.importedCompanyId
        ) {
          existing.importedCompanyId =
            importedTask.importedCompanyId;
        }

        if (
          existing.importedRider ===
            null ||
          existing.importedRider ===
            undefined
        ) {
          existing.importedRider =
            importedTask.importedRider;
        }

        if (!existing.genre && importedTask.genre) existing.genre = importedTask.genre;
        if (!existing.genreCode && (importedTask.genreCode || importedTask.genre)) {
          existing.genreCode = importedTask.genreCode || genreCodeFor(importedTask.genre);
        }
        if (!existing.profileName && importedTask.profileName) existing.profileName = importedTask.profileName;
        if (!existing.routeName && importedTask.routeName) existing.routeName = importedTask.routeName;
        if (!existing.tourProfileName && importedTask.tourProfileName) existing.tourProfileName = importedTask.tourProfileName;
        if (!existing.time1 && importedTask.time1) existing.time1 = importedTask.time1;
        if (!existing.time2 && importedTask.time2) existing.time2 = importedTask.time2;

        if (
          existing.importedArtistCut ===
            null ||
          existing.importedArtistCut ===
            undefined
        ) {
          existing.importedArtistCut =
            importedTask.importedArtistCut;
        }
      }
    );

    saveQueue();
    renderQueue();

    return {
      addedArtists,
      mergedArtists,
      addedShows
    };
  }

  function renderImportPreview() {
    const container =
      $("#pmui-import-preview");

    if (!importPreviewTasks.length) {
      container.innerHTML =
        "";

      return;
    }

    container.innerHTML =
      importPreviewTasks
        .map(
          task => {
            const sent =
              task.shows.filter(
                show =>
                  show.status ===
                  "sent"
              ).length;

            const failed =
              task.shows.filter(
                show =>
                  show.status ===
                  "failed"
              ).length;

            const unknown =
              task.shows.filter(
                show =>
                  show.status ===
                  "unknown"
              ).length;

            const pending =
              task.shows.length -
              sent -
              failed -
              unknown;

            const importedCompanies =
              [
                ...new Set(
                  task.shows
                    .map(
                      show =>
                        String(
                          show.importedCompanyName ||
                          ""
                        ).trim()
                    )
                    .filter(Boolean)
                )
              ];

            const importedRiders =
              [
                ...new Set(
                  task.shows
                    .map(
                      show =>
                        show.importedRider
                    )
                    .filter(
                      value =>
                        value !==
                          null &&
                        value !==
                          undefined
                    )
                )
              ];

            const importedCuts =
              [
                ...new Set(
                  task.shows
                    .map(
                      show =>
                        show.importedArtistCut
                    )
                    .filter(
                      value =>
                        value !==
                          null &&
                        value !==
                          undefined
                    )
                )
              ];

            const importedMeta =
              `${importedCompanies.length ? ` · Rede: ${importedCompanies.join(", ")}` : ""}` +
              `${importedCuts.length ? ` · Cut: ${importedCuts.join(", ")}%` : ""}` +
              `${importedRiders.length ? ` · Rider: ${importedRiders.join(", ")}` : ""}`;

            return `
              <div class="pmui-import-preview-item">
                <span class="pmui-import-preview-icon" aria-hidden="true">
                  <i class="fa-solid fa-music"></i>
                </span>

                <div class="pmui-import-preview-info">
                  <div class="pmui-import-preview-name">
                    ${escapeHtml(task.artistName)}
                  </div>

                  <div class="pmui-import-preview-meta">
                    ID ${task.artistId} ·
                    ${task.shows.length} convites ·
                    ${sent} enviados ·
                    ${failed} falharam ·
                    ${unknown} incertos ·
                    ${pending} pendentes${escapeHtml(importedMeta)}
                  </div>
                </div>
              </div>
            `;
          }
        )
        .join(
          ""
        );
  }

  function updateImportControls() {
    const persistentRun =
      readJson(
        KEYS.visibleRun,
        null
      );

    const persistentBusy =
      Boolean(
        persistentRun?.active
      );

    const hasShows =
      importPreviewTasks.some(
        task =>
          task.shows.length
      );

    const hasPending =
      importPreviewTasks.some(
        task =>
          task.shows.some(
            show =>
              show.status !==
                "sent" &&
              show.status !==
                "unknown"
          )
      );

    $("#pmui-import-start").disabled =
      importRunning ||
      queueRunning ||
      persistentBusy ||
      !hasPending;

    $("#pmui-import-to-queue").disabled =
      importRunning ||
      queueRunning ||
      persistentBusy ||
      !hasShows;

    $("#pmui-import-stop").disabled =
      !(
        importRunning ||
        persistentBusy
      );
  }

  function populateGoogleSheetTabs() {
    const selector =
      $("#pmui-google-sheet-tab");

    if (
      !googleWorkbook ||
      !googleWorkbook.SheetNames.length
    ) {
      selector.innerHTML =
        "";

      $("#pmui-google-sheet-selector").style.display =
        "none";

      return;
    }

    selector.innerHTML =
      googleWorkbook.SheetNames
        .map(
          sheetName =>
            `<option value="${escapeHtml(sheetName)}">${escapeHtml(sheetName)}</option>`
        )
        .join("");

    const savedTab =
      storageGetRaw(
        KEYS.googleSheetTab
      );

    if (
      savedTab &&
      googleWorkbook.SheetNames.includes(
        savedTab
      )
    ) {
      selector.value =
        savedTab;
    }

    $("#pmui-google-sheet-selector").style.display =
      "grid";
  }

  function importGoogleSheetToRoute(
    sheetName,
    askBeforeReplacing =
      true
  ) {
    const status =
      $("#pmui-google-sheet-status");

    if (
      !googleWorkbook ||
      !sheetName ||
      !googleWorkbook.Sheets[
        sheetName
      ]
    ) {
      status.textContent =
        "Choose a valid sheet tab. / Escolha uma aba válida.";

      return false;
    }

    const rows =
      XLSX.utils.sheet_to_json(
        googleWorkbook.Sheets[
          sheetName
        ],
        {
          header:
            1,

          raw:
            true,

          defval:
            ""
        }
      );

    const result =
      rowsToRouteLines(
        rows,
        `${googleWorkbookName} — ${sheetName}`,
        Number(
          $("#pmui-year").value
        ),
        $("#pmui-time").value
      );

    if (
      !result.lines.length
    ) {
      status.textContent =
        `No valid routes were found in "${sheetName}". ` +
        `/ Não foram encontradas rotas válidas em "${sheetName}".` +
        (
          result.problems.length
            ? ` ${result.problems.slice(0, 3).join(" • ")}`
            : ""
        );

      return false;
    }

    const routeBox =
      $("#pmui-quick-text");

    if (
      askBeforeReplacing &&
      routeBox.value.trim() &&
      !confirm(
        "Replace the current route with the imported spreadsheet route?\n\n" +
        "Substituir a rota atual pela rota importada da planilha?"
      )
    ) {
      return false;
    }

    routeBox.value =
      result.lines.join(
        "\n"
      );

    storageSetRaw(
      KEYS.quickText,
      routeBox.value
    );

    storageSetRaw(
      KEYS.googleSheetTab,
      sheetName
    );

    status.textContent =
      `Imported ${result.lines.length} show(s) from "${sheetName}" into the editable route box. ` +
      `${result.problems.length} row(s) ignored. ` +
      `/ ${result.lines.length} convite(s) importado(s) da aba "${sheetName}" para a caixa editável. ` +
      `${result.problems.length} linha(s) ignorada(s).` +
      (
        result.problems.length
          ? ` ${result.problems.slice(0, 3).join(" • ")}`
          : ""
      );

    return true;
  }

  async function loadGoogleSheetRoute() {
    const input =
      $("#pmui-google-sheet-url");

    const button =
      $("#pmui-google-sheet-load");

    const status =
      $("#pmui-google-sheet-status");

    const url =
      input.value.trim();

    if (!url) {
      status.textContent =
        "Paste a Google Sheets link first. / Cole primeiro um link do Google Sheets.";

      return;
    }

    storageSetRaw(
      KEYS.googleSheetUrl,
      url
    );

    button.disabled =
      true;

    status.textContent =
      "Loading Google Sheet... / A carregar a planilha do Google...";

    try {
      const arrayBuffer =
        await downloadGoogleSpreadsheet(
          url
        );

      googleWorkbook =
        XLSX.read(
          arrayBuffer,
          {
            type:
              "array",

            cellDates:
              true
          }
        );

      if (
        !googleWorkbook.SheetNames.length
      ) {
        throw new Error(
          "The spreadsheet has no sheet tabs. / A planilha não tem abas."
        );
      }

      googleWorkbookName =
        "Google Sheets";

      populateGoogleSheetTabs();

      const selectedTab =
        $("#pmui-google-sheet-tab").value ||
        googleWorkbook.SheetNames[0];

      importGoogleSheetToRoute(
        selectedTab,
        true
      );
    } catch (error) {
      googleWorkbook =
        null;

      $("#pmui-google-sheet-selector").style.display =
        "none";

      status.textContent =
        error.message;
    } finally {
      button.disabled =
        false;
    }
  }


  // ---------------------------------------------------------------------------
  // Version 4.2.0 cross-server storage, fixed queue controls, onboarding guidance, translations, exact-date safety and saved tour profiles
  // ---------------------------------------------------------------------------

  Object.assign(KEYS, {
    language: KEYS.language || "pm_unified_invites_language_v4",
    tourProfiles: KEYS.tourProfiles || "pm_unified_invites_tour_profiles_v4",
    profileSources: KEYS.profileSources || "pm_unified_invites_profile_sources_v4",
    savedRoutes: KEYS.savedRoutes || "pm_unified_invites_saved_routes_v41",
    selectedSavedRoute: KEYS.selectedSavedRoute || "pm_unified_invites_selected_saved_route_v41",
    selectedProfile: KEYS.selectedProfile || "pm_unified_invites_selected_profile_v4",
    queueHelpOpen: KEYS.queueHelpOpen || "pm_unified_invites_queue_help_open_v4",
    queueSavedAt: KEYS.queueSavedAt || "pm_unified_invites_queue_saved_at_v4"
  });

  const UI = {
    pt: {
      title: "Cia - Convites para Bandas",
      subtitle: "Configure, revise e envie os convites",
      quick: "Criar Rota",
      import: "Importar",
      queue: "Fila",
      logs: "Histórico",
      settings: "Configurações",
      close: "Fechar painel",
      startQueue: "Iniciar fila",
      dockStart: "Iniciar",
      pause: "Pausar",
      continue: "Continuar",
      stop: "Parar",
      resetQueue: "Reiniciar fila",
      deleteQueue: "Apagar fila",
      saveQueue: "Salvar fila",
      queueEmpty: "A fila está vazia.",
      queueReady: "Fila pronta.",
      sendItem: "Enviar este item",
      editRoute: "Editar rota",
      removeQueue: "Remover da fila",
      moveUp: "Mover para cima",
      moveDown: "Mover para baixo",
      pending: "pendentes",
      sent: "enviados",
      failed: "falharam",
      unknown: "incertos",
      shows: "shows",
      inQueue: "na fila",
      manualProfile: "Manual ou Selecione a banda cadastrada",
      profile: "Perfil de turnê",
      saved: "Fila salva para este userscript no navegador.",
      queuePaused: "Fila pausada. Clique em Continuar para retomar.",
      queueContinued: "A continuar a fila…",
      noPausedQueue: "Não existe uma fila pausada para continuar.",
      confirmReset: "Reiniciar esta fila? Todos os convites serão novamente marcados como pendentes. Nenhum item será apagado.",
      confirmDelete: "Apagar toda a fila? Todos os artistas, convites e progresso guardado serão removidos. O histórico será mantido.",
      resetDone: "Fila reiniciada. Todos os convites voltaram a pendente.",
      deleteDone: "Fila apagada. O histórico foi mantido.",
      noAvailableDates: "Não existem convites pendentes dentro das datas atualmente disponíveis no formulário. Os convites futuros continuam guardados.",
      profileSaved: "Perfil salvo.",
      profileDeleted: "Perfil apagado.",
      sourceLoaded: "Planilha carregada. Escolha a aba.",
      sourceImported: "Perfis importados e fonte guardada.",
      sourceDeleted: "Fonte removida.",
      currentArtist: "Usar atual",
      sendNow: "Enviar agora",
      addQueue: "Adicionar à fila",
      quickRoute: "Cole ou revise a rota",
      route: "Rota",
      artistChoice: "Escolha o artista e a rota",
      yearDefault: "Ano padrão",
      timeDefault: "Horário padrão",
      historyTitle: "Histórico de convites",
      settingsNetworks: "Redes de clubes",
      settingsProfiles: "Perfis das bandas",
      settingsSources: "Rotas de turnês (Google Sheets)",
      manualRoute: "Manual ou Selecione a rota cadastrada",
      savedRoute: "Rota guardada",
      useProfile: "Usar perfil",
      useRoute: "Usar rota",
      howQueueWorks: "Como funciona a fila",
      queueControls: "Controles da fila",
      queueIdleShort: "pronta para iniciar",
      queueRunningShort: "fila em execução",
      queuePausedShort: "fila pausada"
    },
    en: {
      title: "Corp - Band Invitations",
      subtitle: "Set up, review and send invitations",
      quick: "Create Route",
      import: "Import",
      queue: "Queue",
      logs: "History",
      settings: "Settings",
      close: "Close panel",
      startQueue: "Start Queue",
      dockStart: "Start",
      pause: "Pause",
      continue: "Continue",
      stop: "Stop",
      resetQueue: "Restart Queue",
      deleteQueue: "Delete Queue",
      saveQueue: "Save Queue",
      queueEmpty: "The queue is empty.",
      queueReady: "Queue ready.",
      sendItem: "Send this item",
      editRoute: "Edit route",
      removeQueue: "Remove from queue",
      moveUp: "Move up",
      moveDown: "Move down",
      pending: "pending",
      sent: "sent",
      failed: "failed",
      unknown: "uncertain",
      shows: "shows",
      inQueue: "in queue",
      manualProfile: "Manual or Select saved band",
      profile: "Tour profile",
      saved: "Queue saved for this userscript in this browser.",
      queuePaused: "Queue paused. Click Continue to resume.",
      queueContinued: "Continuing the queue…",
      noPausedQueue: "There is no paused queue to continue.",
      confirmReset: "Restart this queue? Every invitation will be marked as pending again. No items will be deleted.",
      confirmDelete: "Delete the entire queue? All artists, invitations and saved progress will be removed. History will be kept.",
      resetDone: "Queue restarted. Every invitation is pending again.",
      deleteDone: "Queue deleted. History was kept.",
      noAvailableDates: "There are no pending invitations within the dates currently available in the form. Future invitations remain saved.",
      profileSaved: "Profile saved.",
      profileDeleted: "Profile deleted.",
      sourceLoaded: "Spreadsheet loaded. Choose a sheet.",
      sourceImported: "Profiles imported and source saved.",
      sourceDeleted: "Source removed.",
      currentArtist: "Use current",
      sendNow: "Send now",
      addQueue: "Add to Queue",
      quickRoute: "Paste or review the route",
      route: "Route",
      artistChoice: "Choose the artist and route",
      yearDefault: "Default year",
      timeDefault: "Default time",
      historyTitle: "Invitation History",
      settingsNetworks: "Club Networks",
      settingsProfiles: "Band Profiles",
      settingsSources: "Tour Routes (Google Sheets)",
      manualRoute: "Manual or Select saved route",
      savedRoute: "Saved Route",
      useProfile: "Use Profile",
      useRoute: "Use Route",
      howQueueWorks: "How the Queue Works",
      queueControls: "Queue controls",
      queueIdleShort: "ready to start",
      queueRunningShort: "queue running",
      queuePausedShort: "queue paused"
    }
  };

  let currentLanguage = obterIdiomaUtils() === "en" ? "en" : "pt";
  storageSetRaw(KEYS.language, currentLanguage);

  function t(key) {
    return UI[currentLanguage]?.[key] ?? UI.pt[key] ?? key;
  }

  function chooseLegacyLanguage(text) {
    const value = String(text ?? "");
    if (!value.includes(" / ")) return value;
    const pieces = value.split(" / ");
    if (pieces.length !== 2) return value;
    return currentLanguage === "en" ? pieces[0] : pieces[1];
  }

  function setButtonText(selector, text) {
    const element = $(selector);
    const span = element?.querySelector("span");
    if (span) span.textContent = text;
  }

  function setDockButtonText(
    selector,
    text
  ) {
    const element =
      queueDock.querySelector(
        selector
      );

    const span =
      element?.querySelector(
        "span"
      );

    if (span) {
      span.textContent =
        text;
    }
  }

  function updateQueueDock() {
    const run =
      readVisibleRun();

    const queueRun =
      run?.mode ===
      "QUEUE";

    const active =
      Boolean(
        queueRun &&
        run.active
      );

    const paused =
      Boolean(
        queueRun &&
        run.paused &&
        !run.active
      );

    const panelVisible =
      panel.style.display !==
      "none";

    const currentTab =
      storageGetRaw(
        KEYS.tab,
        "quick"
      ) ||
      "quick";

    const shouldShow =
      active ||
      paused ||
      (
        panelVisible &&
        currentTab ===
          "queue" &&
        tourQueue.length >
          0
      );

    queueDock.style.display =
      shouldShow
        ? "grid"
        : "none";

    const title =
      queueDock.querySelector(
        "#pmui-dock-title"
      );

    const count =
      queueDock.querySelector(
        "#pmui-dock-count"
      );

    if (title) {
      title.textContent =
        t("queueControls");
    }

    if (count) {
      const stateText =
        active
          ? t("queueRunningShort")
          : paused
            ? t("queuePausedShort")
            : t("queueIdleShort");

      count.textContent =
        `${tourQueue.length} ${t("inQueue")} · ${stateText}`;
    }

    const startButton =
      queueDock.querySelector(
        "#pmui-dock-start"
      );

    const pauseButton =
      queueDock.querySelector(
        "#pmui-dock-pause"
      );

    const stopButton =
      queueDock.querySelector(
        "#pmui-dock-stop"
      );

    setDockButtonText(
      "#pmui-dock-start",
      t("dockStart")
    );

    setDockButtonText(
      "#pmui-dock-pause",
      paused
        ? t("continue")
        : t("pause")
    );

    setDockButtonText(
      "#pmui-dock-stop",
      t("stop")
    );

    if (startButton) {
      startButton.disabled =
        active ||
        paused ||
        !tourQueue.length;

      startButton.title = t("startQueue");
    }

    if (pauseButton) {
      pauseButton.disabled =
        !(
          active ||
          paused
        );

      pauseButton.title =
        paused
          ? t("continue")
          : t("pause");

      const icon =
        pauseButton.querySelector(
          "i"
        );

      if (icon) {
        icon.className =
          paused
            ? "fa-solid fa-play"
            : "fa-solid fa-pause";
      }
    }

    if (stopButton) {
      stopButton.disabled =
        !(
          active ||
          paused
        );

      stopButton.title =
        t("stop");
    }
  }

  function setFirstTextNode(element, text) {
    if (!element) return;
    const node = [...element.childNodes].find(item => item.nodeType === Node.TEXT_NODE && item.textContent.trim());
    if (node) node.textContent = `\n          ${text}\n          `;
  }

  const STATIC_TEXT_PAIRS = [
    ["Configurações avançadas", "Advanced Settings"],
    ["Locais, rider, porcentagem e ingresso", "Venues, rider, artist cut and ticket price"],
    ["Redes de clubes aceitas", "Accepted Club Networks"],
    ["Para detectar todas as redes de clubes clique no botão Detectar. Verifique se todas apareceram corretamente e clique em Salvar.", "To detect all club networks, click the Detect button. Check that all of them appeared correctly and click Save."],
    ["Salvar", "Save"],
    ["Use o início exato do nome exibido nos locais. Sem redes cadastradas, todos os locais serão aceitos.", "Use the exact beginning of the name shown on venues. When no networks are saved, all venues are allowed."],
    ["Escolher redes ativas", "Choose Active Networks"],
    ["Marcar todas", "Select All"],
    ["Desmarcar", "Clear All"],
    ["Valores manuais", "Manual Values"],
    ["opcional", "optional"],
    ["Limite de rider", "Rider Limit"],
    ["Porcentagem do artista", "Artist Cut"],
    ["Preço do ingresso", "Ticket Price"],
    ["Perfil de turnê", "Tour Profile"],
    ["Rota guardada", "Saved Route"],
    ["Manual ou Selecione a banda cadastrada", "Manual or Select saved band"],
    ["Manual ou Selecione a rota cadastrada", "Manual or Select saved route"],
    ["Escolha o artista e a rota", "Choose the Artist and Route"],
    ["Use a página atual ou informe outro ID", "Use the current page or enter another ID"],
    ["URL ou ID do artista", "Artist URL or ID"],
    ["Ano padrão", "Default Year"],
    ["Horário padrão", "Default Time"],
    ["Importar rota do Google Sheets", "Import Route from Google Sheets"],
    ["Opcional — a rota continua editável antes do envio", "Optional — the route remains editable before sending"],
    ["Link da planilha", "Spreadsheet Link"],
    ["Carregar", "Load"],
    ["A planilha precisa estar visível para quem possui o link.", "The spreadsheet must be visible to anyone with the link."],
    ["Aba da planilha", "Spreadsheet Sheet"],
    ["Levar para a rota", "Move to Route"],
    ["Cole ou revise a rota", "Paste or Review the Route"],
    ["Uma apresentação por linha", "One show per line"],
    ["Rota", "Route"],
    ["Exemplo: Cidade, data, horário. Ano e horário podem usar os padrões acima.", "Example: City, date, time. Year and time may use the defaults above."],
    ["Enviar agora", "Send Now"],
    ["Adicionar à fila", "Add to Queue"],
    ["Parar", "Stop"],
    ["Pronto para começar.", "Ready to start."],
    ["Fila de turnês", "Tour Queue"],
    ["Envie vários artistas em sequência", "Send several artists in sequence"],
    ["Reiniciar fila", "Restart Queue"],
    ["Apagar fila", "Delete Queue"],
    ["Salvar fila", "Save Queue"],
    ["Iniciar fila", "Start Queue"],
    ["Pausar", "Pause"],
    ["Continuar", "Continue"],
    ["Como funciona a fila", "How the Queue Works"],
    ["Iniciar fila:", "Start Queue:"],
    ["começa pelo primeiro convite pendente disponível.", "starts with the first available pending invitation."],
    ["Pausar:", "Pause:"],
    ["deixa a ação atual terminar e não inicia a próxima. O mesmo botão passa a Continuar.", "lets the current action finish and does not start the next one. The same button changes to Continue."],
    ["Parar:", "Stop:"],
    ["encerra a sessão atual, mantendo a fila e o progresso.", "ends the current session while keeping the queue and progress."],
    ["Reiniciar fila:", "Restart Queue:"],
    ["mantém os itens, mas volta todos os convites para pendente.", "keeps the items but marks every invitation as pending again."],
    ["Apagar fila:", "Delete Queue:"],
    ["remove todos os artistas, convites e progresso. O histórico é mantido.", "removes all artists, invitations and progress. History is kept."],
    ["Salvar fila:", "Save Queue:"],
    ["grava manualmente a fila; ela também é salva automaticamente.", "manually saves the queue; it is also saved automatically."],
    ["Datas futuras:", "Future Dates:"],
    ["ficam guardadas até aparecerem no seletor de datas do Popmundo.", "remain saved until they appear in Popmundo's date selector."],
    ["Fila pronta.", "Queue ready."],
    ["Importar CSV ou Excel", "Import CSV or Excel"],
    ["Revise os artistas e envie agora ou adicione à fila", "Review the artists and send now or add them to the queue"],
    ["Selecionar arquivos", "Select Files"],
    ["Aceita o CSV original de 17 colunas ou planilhas com Artista ID/URL, Cidade, Data e Hora.", "Accepts the original 17-column CSV or spreadsheets with Artist ID/URL, City, Date and Time."],
    ["Nenhum arquivo carregado.", "No files loaded."],
    ["Pronto para enviar ou adicionar à fila.", "Ready to send or add to the queue."],
    ["Histórico de convites", "Invitation History"],
    ["Resultados de todos os modos de envio", "Results from every sending mode"],
    ["Falhas", "Failures"],
    ["Copiar", "Copy"],
    ["Limpar", "Clear"],
    ["Modo", "Mode"],
    ["Artista", "Artist"],
    ["Data", "Date"],
    ["Cidade", "City"],
    ["Local", "Venue"],
    ["Hora", "Time"],
    ["Mensagem", "Message"],
    ["Redes de clubes", "Club Networks"],
    ["Cadastre os nomes das redes usadas em Criar Rota", "Register the network names used in Create Route"],
    ["Cadastre e ative as redes usadas em Criar Rota", "Add and activate the networks used in Create Route"],
    ["Perfis das bandas", "Band Profiles"],
    ["Cadastre a banda desejada", "Register the desired band"],
    ["Informe o nome exato da banda, ID ou link do artista, o gênero, o horário do primeiro show e o horário do segundo (caso haja), a rede, parte do artista e o rider. Depois clique em Salvar perfil.", "Enter the band's exact name, artist ID or link, genre, first show time and second show time (if any), network, artist cut, and rider. Then click Save Profile."],
    ["Nome da turnê / perfil", "Tour / Profile Name"],
    ["ID ou link do artista", "Artist ID or Link"],
    ["Gênero", "Genre"],
    ["Horário 1", "Time 1"],
    ["Horário 2", "Time 2"],
    ["Rede", "Network"],
    ["Parte do artista (%)", "Artist Cut (%)"],
    ["Limite de exigências (M$)", "Rider Limit (M$)"],
    ["Salvar perfil", "Save Profile"],
    ["Rotas de turnês (Google Sheets)", "Tour Routes (Google Sheets)"],
    ["Guarde apenas as datas e as colunas de cidades para reutilizar com qualquer perfil", "Save only dates and city columns to reuse with any profile"],
    ["Antes de salvar: dê um nome à rota, cole um link compartilhável do Google Sheets, carregue a planilha, escolha as colunas de data e cidades, revise a lista editável e só então salve.", "Before saving: name the route, paste a shareable Google Sheets link, load the spreadsheet, choose the date and city columns, review the editable list and only then save it."],
    ["Nome da rota", "Route Name"],
    ["Primeira linha com dados", "First Data Row"],
    ["Coluna de datas", "Date Column"],
    ["Coluna das cidades — Show 1", "City Column — Show 1"],
    ["Coluna das cidades — Show 2 (opcional)", "City Column — Show 2 (optional)"],
    ["A segunda coluna de cidades pode ficar vazia para rotas com apenas um show por dia.", "Leave the second city column blank for routes with only one show per day."],
    ["Pré-visualizar", "Preview"],
    ["Importar e guardar rota", "Import and Save Route"],
    ["Lista editável da rota", "Editable Route List"],
    ["Uma linha por dia: DATA | CIDADE DO SHOW 1 | CIDADE DO SHOW 2. A terceira parte pode ficar vazia.", "One line per day: DATE | SHOW 1 CITY | SHOW 2 CITY. The third part may be left blank."],
    ["Nome da fonte", "Source Name"],
    ["Link do Google Sheets", "Google Sheets Link"],
    ["Importar e guardar", "Import and Save"],
    ["Selecione uma rede", "Select a Network"],
    ["Usar", "Use"],
    ["Turnê single / vazio", "Single Tour / empty"],
    ["Editar rota", "Edit Route"],
    ["Revise as apresentações deste artista", "Review this artist's shows"],
    ["Convites já enviados com a mesma cidade, data e horário serão preservados.", "Already-sent invitations with the same city, date and time will be preserved."],
    ["Salvar alterações", "Save Changes"]
  ];

  function translateStaticTextNodes() {
    const map = new Map();
    STATIC_TEXT_PAIRS.forEach(([pt, en]) => {
      map.set(currentLanguage === "en" ? pt : en, currentLanguage === "en" ? en : pt);
    });
    const walker = document.createTreeWalker(panel, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(node => {
      const trimmed = node.textContent.trim();
      if (!trimmed || !map.has(trimmed)) return;
      const leading = node.textContent.match(/^\s*/)?.[0] || "";
      const trailing = node.textContent.match(/\s*$/)?.[0] || "";
      node.textContent = leading + map.get(trimmed) + trailing;
    });
  }

  function applyLanguage() {
    $(".pmui-title").textContent = t("title");
    $(".pmui-subtitle").textContent = t("subtitle");
    setButtonText("#pmui-tab-quick", t("quick"));
    setButtonText("#pmui-tab-import", t("import"));
    setButtonText("#pmui-tab-queue", t("queue"));
    setButtonText("#pmui-tab-logs", t("logs"));
    setButtonText("#pmui-tab-settings", t("settings"));
    setButtonText("#pmui-queue-start", t("startQueue"));
    setButtonText("#pmui-queue-stop", t("stop"));
    setButtonText("#pmui-reset-statuses", t("resetQueue"));
    setButtonText("#pmui-import-queue-json", t("deleteQueue"));
    setButtonText("#pmui-export-queue", t("saveQueue"));
    setButtonText("#pmui-use-current-artist", t("currentArtist"));
    setButtonText("#pmui-quick-start", t("sendNow"));
    setButtonText("#pmui-add-task", t("addQueue"));
    setButtonText("#pmui-import-start", t("sendNow"));
    setButtonText("#pmui-import-to-queue", t("addQueue"));
    setButtonText("#pmui-prefix-detect-settings", currentLanguage === "en" ? "Detect" : "Detectar");

    const minBtn = $("#pmui-minimize");
    if (minBtn) {
      const minLabel = currentLanguage === "en" ? "Minimize or expand" : "Minimizar ou expandir";
      minBtn.title = minLabel;
      minBtn.setAttribute("aria-label", minLabel);
    }

    const close = $("#pmui-close");
    if (close) {
      close.title = t("close");
      close.setAttribute("aria-label", t("close"));
    }

    const profileSelect = $("#pmui-quick-profile");
    if (profileSelect?.options[0]) profileSelect.options[0].textContent = t("manualProfile");

    const routeSelect = $("#pmui-quick-saved-route");
    if (routeSelect?.options[0]) routeSelect.options[0].textContent = t("manualRoute");

    const translatedPlaceholders = currentLanguage === "en"
      ? {
          prefix: "Enter the starting names of your networks, separated by commas",
          profileName: "Give this profile a name",
          artistName: "Enter the band's exact name",
          artistId: "Paste the numeric artist ID or full link",
          artistCut: "Enter the percentage without the % symbol",
          rider: "Enter the rider limit in M$",
          routeName: "Give this route a name",
          routeUrl: "Paste a shareable Google Sheets link here"
        }
      : {
          prefix: "Digite os nomes iniciais das suas redes, separados por vírgulas",
          profileName: "Dê um nome a este perfil",
          artistName: "Digite o nome exato da banda",
          artistId: "Cole o ID numérico ou o link completo do artista",
          artistCut: "Digite a percentagem, sem o símbolo %",
          rider: "Digite o limite de rider em M$",
          routeName: "Dê um nome a esta rota",
          routeUrl: "Cole aqui um link compartilhável do Google Sheets"
        };

    const placeholderTargets = [
      ["#pmui-prefix-text", translatedPlaceholders.prefix],
      ["#pmui-profile-name", translatedPlaceholders.profileName],
      ["#pmui-profile-artist-name", translatedPlaceholders.artistName],
      ["#pmui-profile-artist-id", translatedPlaceholders.artistId],
      ["#pmui-profile-cut", translatedPlaceholders.artistCut],
      ["#pmui-profile-rider", translatedPlaceholders.rider],
      ["#pmui-route-source-name", translatedPlaceholders.routeName],
      ["#pmui-route-source-url", translatedPlaceholders.routeUrl]
    ];
    placeholderTargets.forEach(([selector, value]) => {
      const input = $(selector);
      if (input) input.placeholder = value;
    });

    const helpSummary = $("#pmui-queue-help summary span");
    if (helpSummary) helpSummary.textContent = t("howQueueWorks");

    const pausedRun = readVisibleRun();
    const pauseButton = $("#pmui-queue-pause");
    if (pauseButton) {
      const continuing = pausedRun?.mode === "QUEUE" && pausedRun.paused && !pausedRun.active;
      setButtonText("#pmui-queue-pause", continuing ? t("continue") : t("pause"));
      const icon = pauseButton.querySelector("i");
      if (icon) icon.className = continuing ? "fa-solid fa-play" : "fa-solid fa-pause";
    }

    $("#pmui-lang-en")?.classList.toggle("active", currentLanguage === "en");
    $("#pmui-lang-pt")?.classList.toggle("active", currentLanguage === "pt");
    translateStaticTextNodes();

    panel.querySelectorAll(".pmui-status, .pmui-small").forEach(element => {
      if (element.dataset.noAutoTranslate === "1") return;
      const translated = chooseLegacyLanguage(element.textContent);
      if (translated !== element.textContent) element.textContent = translated;
    });

    const attrEl = $("#pmui-utils-attribution");
    if (attrEl) {
      attrEl.textContent = currentLanguage === "en"
        ? "Updated by Arcilio (Created by Amarita)"
        : "Atualizado por Arcilio (Criado por Amarita)";
    }

    const netGuideEl = $("#pmui-network-setup-guide");
    if (netGuideEl) {
      netGuideEl.textContent = currentLanguage === "en"
        ? "To detect all club networks, click the Detect button. Check that all of them appeared correctly and click Save."
        : "Para detectar todas as redes de clubes clique no botão Detectar. Verifique se todas apareceram corretamente e clique em Salvar.";
    }

    const profGuideEl = $("#pmui-profile-setup-guide");
    if (profGuideEl) {
      profGuideEl.textContent = currentLanguage === "en"
        ? "Enter the band's exact name, artist ID or link, genre, first show time and second show time (if any), network, artist cut, and rider. Then click Save Profile."
        : "Informe o nome exato da banda, ID ou link do artista, o gênero, o horário do primeiro show e o horário do segundo (caso haja), a rede, parte do artista e o rider. Depois clique em Salvar perfil.";
    }

    updatePageNotice();
    renderQueue();
    renderReport();
    renderProfiles();
    renderSavedRoutes();
    buildPrefixes();
    updateQueueDock();
  }

  function setLanguage(language) {
    if (!UI[language]) return;
    currentLanguage = language;
    storageSetRaw(KEYS.language, language);
    applyLanguage();
  }

  $("#pmui-lang-en")?.addEventListener("click", () => setLanguage("en"));
  $("#pmui-lang-pt")?.addEventListener("click", () => setLanguage("pt"));

  // Network-name management belongs in Settings, but the active-network
  // selector belongs to Quick Route > Advanced Settings because it controls
  // the current batch/run.
  const settingsNetworks = $("#pmui-settings-networks");
  const advancedBody = $(".pmui-advanced-body");

  if (settingsNetworks && advancedBody) {
    const networkTitle = [...advancedBody.querySelectorAll(".pmui-section-title")]
      .find(element => /Redes de clubes aceitas|Accepted Club Networks/i.test(element.textContent));

    const setupGuide = $("#pmui-network-setup-guide");
    const prefixInput = $("#pmui-prefix-text");
    const prefixEditRow = prefixInput?.closest(".pmui-prefix-edit-row");
    const prefixContainer = prefixEditRow?.closest(".pmui-block-label") || prefixEditRow;
    const saveStatus = $("#pmui-prefix-save-status");

    // Move only the controls that define/register network names.
    // Leave #pmui-prefix-dropdown ("Choose Active Networks") in Advanced Settings.
    [networkTitle, setupGuide, prefixContainer, saveStatus]
      .filter(Boolean)
      .forEach(element => settingsNetworks.appendChild(element));
  }

  let tourProfiles = readJson(KEYS.tourProfiles, []);
  if (!Array.isArray(tourProfiles)) tourProfiles = [];

  let profileSources = readJson(KEYS.profileSources, []);
  if (!Array.isArray(profileSources)) profileSources = [];

  let routeWorkbook = null;
  let routePreview = null;
  let savedRoutes = readJson(KEYS.savedRoutes, []);
  if (!Array.isArray(savedRoutes)) savedRoutes = [];

  function saveProfiles() {
    writeJson(KEYS.tourProfiles, tourProfiles);
    renderProfiles();
    populateQuickProfiles();
  }

  function profileById(id) {
    return tourProfiles.find(profile => String(profile.id) === String(id)) || null;
  }

  function normalizeProfile(raw) {
    const artistId = parseArtistId(raw.artistId || raw.artistUrl || raw.link || "");
    const genreCode = genreCodeFor(raw.genreCode || "") || genreCodeFor(raw.genre || "");
    const genre = genreCode;
    const time1 = normalizeTime(raw.time1 || raw.firstTime || "", "");
    const time2 = normalizeTime(raw.time2 || raw.secondTime || "", "");
    return {
      id: raw.id || `profile-${Date.now()}-${Math.random()}`,
      profileName: `${genreCode ? `[${genreCode}] ` : ""}${String(raw.artistName || raw.artist || "").trim()}`.trim(),
      artistName: String(raw.artistName || raw.artist || "").trim(),
      artistId,
      genre,
      genreCode,
      time1,
      time2,
      companyName: String(raw.companyName || raw.company || raw.network || "").trim(),
      artistCut: raw.artistCut === "" || raw.artistCut == null ? null : Number(String(raw.artistCut).replace("%", "").replace(",", ".")),
      rider: raw.rider === "" || raw.rider == null ? null : Number(String(raw.rider).replace(/[^0-9.-]/g, "")),
      sourceId: raw.sourceId || null
    };
  }

  {
    const usedProfileIds = new Set();
    tourProfiles = tourProfiles.map(rawProfile => {
      const profile = normalizeProfile(rawProfile);
      while (usedProfileIds.has(String(profile.id))) {
        profile.id = `profile-${Date.now()}-${Math.random()}`;
      }
      usedProfileIds.add(String(profile.id));
      return profile;
    });
  }
  writeJson(KEYS.tourProfiles, tourProfiles);

  function profileIsValid(profile) {
    return Boolean(
      profile.artistName &&
      profile.genreCode &&
      profile.artistId &&
      profile.time1 &&
      profile.companyName &&
      Number.isFinite(profile.artistCut) &&
      Number.isFinite(profile.rider)
    );
  }

  function profileTimes(profile) {
    return [profile?.time1, profile?.time2].filter(Boolean).map(compactTime).join("/");
  }

  function populateProfileNetworkOptions(selectedValue = null) {
    const select = $("#pmui-profile-company");
    if (!select) return;
    const selected = selectedValue == null ? select.value : String(selectedValue || "");
    const networks = getClubPrefixes().slice();
    if (selected && !networks.some(name => normalize(name) === normalize(selected))) networks.push(selected);
    select.innerHTML = `<option value="">${escapeHtml(currentLanguage === "en" ? "Select a Network" : "Selecione uma rede")}</option>` +
      networks.map(name => `<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`).join("");
    const matching = networks.find(name => normalize(name) === normalize(selected));
    select.value = matching || "";
  }

  function populateQuickProfiles() {
    const select = $("#pmui-quick-profile");
    if (!select) return;
    const selected = storageGetRaw(KEYS.selectedProfile) || "";
    select.innerHTML = `<option value="">${escapeHtml(t("manualProfile"))}</option>` +
      tourProfiles
        .slice()
        .sort((a, b) => a.profileName.localeCompare(b.profileName, undefined, { sensitivity: "base" }))
        .map(profile => `<option value="${escapeHtml(profile.id)}">${escapeHtml(profile.profileName)}</option>`)
        .join("");
    select.value = profileById(selected) ? selected : "";
    applySelectedProfile(false);
  }

  function applySelectedProfile(saveSelection = true) {
    const select = $("#pmui-quick-profile");
    const profile = profileById(select?.value || "");
    if (saveSelection) storageSetRaw(KEYS.selectedProfile, select?.value || "");
    const summary = $("#pmui-quick-profile-summary");

    if (!profile) {
      if (summary) summary.textContent = currentLanguage === "en"
        ? "No saved profile selected. Create Route will use the manual values below."
        : "Nenhum perfil salvo selecionado. A aba Criar Rota usará os valores manuais abaixo.";
      if ($("#pmui-quick-saved-route")?.value) applySelectedSavedRoute(false);
      return;
    }

    $("#pmui-quick-artist").value = String(profile.artistId);
    $("#pmui-time").value = profile.time1 || "22:00";
    $("#pmui-rider-override").value = profile.rider ?? "";
    $("#pmui-artist-cut-override").value = profile.artistCut ?? "";

    storageSetRaw(KEYS.quickArtist, String(profile.artistId));
    storageSetRaw(KEYS.time, profile.time1 || "22:00");
    storageSetRaw(KEYS.riderOverride, profile.rider ?? "");
    storageSetRaw(KEYS.artistCutOverride, profile.artistCut ?? "");

    if (summary) {
      const code = profile.genreCode ? `[${profile.genreCode}] ` : "";
      summary.textContent = `${code}${profile.artistName} · ${profileTimes(profile)} · ${profile.companyName} · ${profile.artistCut}% · ${profile.rider} M$`;
    }
    if ($("#pmui-quick-saved-route")?.value) applySelectedSavedRoute(false);
  }

  $("#pmui-quick-profile")?.addEventListener("change", () => applySelectedProfile(true));

  function clearProfileForm() {
    ["#pmui-profile-name", "#pmui-profile-artist-name", "#pmui-profile-artist-id", "#pmui-profile-genre", "#pmui-profile-cut", "#pmui-profile-rider", "#pmui-profile-edit-id"]
      .forEach(selector => { if ($(selector)) $(selector).value = ""; });
    populateProfileNetworkOptions("");
    $("#pmui-profile-time1").value = "12:00";
    $("#pmui-profile-time2").value = "20:00";
  }

  function renderProfiles() {
    const container = $("#pmui-profile-list");
    if (!container) return;
    if (!tourProfiles.length) {
      container.innerHTML = `<div class="pmui-status">${currentLanguage === "en" ? "No saved tour profiles." : "Nenhum perfil de turnê salvo."}</div>`;
      return;
    }
    container.innerHTML = tourProfiles
      .slice()
      .sort((a, b) => a.profileName.localeCompare(b.profileName, undefined, { sensitivity: "base" }))
      .map(profile => `
        <div class="pmui-profile-item" data-profile-id="${escapeHtml(profile.id)}">
          <div class="pmui-profile-item-info">
            <strong>${escapeHtml(profile.profileName)}</strong>
            <small>ID ${profile.artistId} · ${escapeHtml(profileTimes(profile))} · ${escapeHtml(profile.companyName)} · ${profile.artistCut}% · ${profile.rider} M$</small>
          </div>
          <button class="pmui-start pmui-profile-use" type="button" title="${escapeHtml(currentLanguage === "en" ? "Use this profile" : "Usar este perfil")}"><i class="fa-solid fa-play"></i></button>
          <button class="pmui-secondary pmui-profile-edit" type="button" title="${escapeHtml(currentLanguage === "en" ? "Edit profile" : "Editar perfil")}"><i class="fa-solid fa-pen"></i></button>
          <button class="pmui-stop pmui-profile-delete" type="button" title="${escapeHtml(currentLanguage === "en" ? "Delete profile" : "Apagar perfil")}"><i class="fa-solid fa-trash-can"></i></button>
        </div>`)
      .join("");

    container.querySelectorAll(".pmui-profile-use").forEach(button => button.addEventListener("click", () => {
      const profile = profileById(button.closest(".pmui-profile-item")?.dataset.profileId);
      if (!profile) return;
      storageSetRaw(KEYS.selectedProfile, profile.id);
      populateQuickProfiles();
      $("#pmui-quick-profile").value = profile.id;
      applySelectedProfile(true);
      showTab("quick");
    }));

    container.querySelectorAll(".pmui-profile-edit").forEach(button => button.addEventListener("click", () => {
      const profile = profileById(button.closest(".pmui-profile-item")?.dataset.profileId);
      if (!profile) return;
      $("#pmui-profile-edit-id").value = profile.id;
      $("#pmui-profile-name").value = profile.profileName;
      $("#pmui-profile-artist-name").value = profile.artistName;
      $("#pmui-profile-artist-id").value = String(profile.artistId);
      $("#pmui-profile-genre").value = profile.genreCode || genreCodeFor(profile.genre);
      $("#pmui-profile-time1").value = profile.time1;
      $("#pmui-profile-time2").value = profile.time2 || "";
      populateProfileNetworkOptions(profile.companyName);
      $("#pmui-profile-cut").value = profile.artistCut ?? "";
      $("#pmui-profile-rider").value = profile.rider ?? "";
      $("#pmui-profile-status").textContent = currentLanguage === "en" ? "Editing profile." : "A editar perfil.";
    }));

    container.querySelectorAll(".pmui-profile-delete").forEach(button => button.addEventListener("click", () => {
      const id = button.closest(".pmui-profile-item")?.dataset.profileId;
      const profile = profileById(id);
      if (!profile) return;
      if (!confirm(currentLanguage === "en" ? `Delete ${profile.profileName}?` : `Apagar ${profile.profileName}?`)) return;
      tourProfiles = tourProfiles.filter(item => String(item.id) !== String(id));
      saveProfiles();
      $("#pmui-profile-status").textContent = t("profileDeleted");
    }));
  }

  function chooseProfileConflictAction(profile, exactMatches) {
    const lines = exactMatches.map((match, index) =>
      `${index + 1} — ${match.profileName} · ${match.artistName} · ID ${match.artistId}`
    );

    const message = currentLanguage === "en"
      ? [
          "This band already has a saved profile.",
          "Type 0 to save this as a NEW profile.",
          "Type the number of a profile below to UPDATE that specific profile.",
          "Press Cancel to do nothing.",
          "",
          ...lines
        ].join("\n")
      : [
          "Esta banda já tem um perfil salvo.",
          "Digite 0 para guardar como um perfil NOVO.",
          "Digite o número de um perfil abaixo para ATUALIZAR apenas esse perfil.",
          "Carregue em Cancelar para não guardar.",
          "",
          ...lines
        ].join("\n");

    const answer = prompt(message, "0");
    if (answer === null) return { action: "cancel" };

    const choice = Number(String(answer).trim());
    if (choice === 0) return { action: "new" };
    if (Number.isInteger(choice) && choice >= 1 && choice <= exactMatches.length) {
      return { action: "update", target: exactMatches[choice - 1] };
    }

    alert(currentLanguage === "en" ? "Invalid option. The profile was not saved." : "Opção inválida. O perfil não foi guardado.");
    return { action: "cancel" };
  }

  $("#pmui-profile-save")?.addEventListener("click", () => {
    const raw = {
      id: $("#pmui-profile-edit-id").value || undefined,
      profileName: $("#pmui-profile-name").value,
      artistName: $("#pmui-profile-artist-name").value,
      artistId: $("#pmui-profile-artist-id").value,
      genre: $("#pmui-profile-genre").value,
      genreCode: $("#pmui-profile-genre").value,
      time1: $("#pmui-profile-time1").value,
      time2: $("#pmui-profile-time2").value,
      companyName: $("#pmui-profile-company").value,
      artistCut: $("#pmui-profile-cut").value,
      rider: $("#pmui-profile-rider").value
    };
    const profile = normalizeProfile(raw);
    if (!profileIsValid(profile)) {
      $("#pmui-profile-status").textContent = currentLanguage === "en"
        ? "Before saving, complete the band name, artist ID/link, genre, first time, network, artist cut and rider."
        : "Antes de salvar, preencha o nome da banda, ID/link do artista, gênero, primeiro horário, rede, percentagem e rider.";
      return;
    }
    const editId = String($("#pmui-profile-edit-id").value || "");
    const editingIndex = editId
      ? tourProfiles.findIndex(item => String(item.id) === editId)
      : -1;

    if (editingIndex >= 0) {
      // The pencil/edit flow updates only the exact profile that was opened.
      profile.id = tourProfiles[editingIndex].id;
      tourProfiles[editingIndex] = profile;
    } else {
      // A normal save never identifies profiles by tour/profile name.
      // Equal tour names are valid because they may belong to different artists.
      profile.id = `profile-${Date.now()}-${Math.random()}`;

      const normalizedArtistName = normalize(profile.artistName);
      const exactBandMatches = tourProfiles.filter(item =>
        Number(item.artistId) === Number(profile.artistId) &&
        normalize(item.artistName) === normalizedArtistName
      );

      const sameIdDifferentName = tourProfiles.find(item =>
        Number(item.artistId) === Number(profile.artistId) &&
        normalize(item.artistName) !== normalizedArtistName
      );

      const sameNameDifferentId = tourProfiles.find(item =>
        normalize(item.artistName) === normalizedArtistName &&
        Number(item.artistId) !== Number(profile.artistId)
      );

      if (exactBandMatches.length) {
        const choice = chooseProfileConflictAction(profile, exactBandMatches);
        if (choice.action === "cancel") return;
        if (choice.action === "update" && choice.target) {
          const targetIndex = tourProfiles.findIndex(item => String(item.id) === String(choice.target.id));
          if (targetIndex < 0) return;
          profile.id = tourProfiles[targetIndex].id;
          tourProfiles[targetIndex] = profile;
        } else {
          tourProfiles.push(profile);
        }
      } else {
        if (sameIdDifferentName) {
          const proceed = confirm(currentLanguage === "en"
            ? `This artist ID/link is already associated with “${sameIdDifferentName.artistName}”, but the band name entered is different. Save as a new profile anyway?`
            : `Este ID/link já está associado à banda “${sameIdDifferentName.artistName}”, mas o nome introduzido é diferente. Guardar como um perfil novo mesmo assim?`);
          if (!proceed) return;
        }

        if (sameNameDifferentId) {
          const proceed = confirm(currentLanguage === "en"
            ? `This band name is already used by a profile with a different artist ID. Save as a new profile anyway?`
            : `O nome desta banda já está num perfil com outro ID. Guardar como um perfil novo mesmo assim?`);
          if (!proceed) return;
        }

        tourProfiles.push(profile);
      }
    }
    saveProfiles();
    clearProfileForm();
    $("#pmui-profile-status").textContent = t("profileSaved");
  });

  function columnLettersToIndex(value) {
    const letters = String(value || "").trim().replace(/\$/g, "").toUpperCase();
    if (!/^[A-Z]+$/.test(letters)) return -1;
    let result = 0;
    for (const letter of letters) result = result * 26 + (letter.charCodeAt(0) - 64);
    return result - 1;
  }

  function normalizeSavedRoute(raw) {
    return {
      id: raw.id || `route-${Date.now()}-${Math.random()}`,
      name: String(raw.name || raw.routeName || "").trim(),
      url: String(raw.url || "").trim(),
      sheetName: String(raw.sheetName || "").trim(),
      dateColumn: String(raw.dateColumn || "D").trim().toUpperCase(),
      city1Column: String(raw.city1Column || "E").trim().toUpperCase(),
      city2Column: String(raw.city2Column || "").trim().toUpperCase(),
      firstRow: Math.max(1, Number(raw.firstRow || 2)),
      entries: Array.isArray(raw.entries) ? raw.entries.map(entry => ({
        date: dateToIso(entry.date),
        city1Id: Number(entry.city1Id || cityByAnyName(entry.city1Name)?.id || 0),
        city1Name: cityById(entry.city1Id)?.name || cityByAnyName(entry.city1Name)?.name || String(entry.city1Name || ""),
        city2Id: Number(entry.city2Id || cityByAnyName(entry.city2Name)?.id || 0),
        city2Name: cityById(entry.city2Id)?.name || cityByAnyName(entry.city2Name)?.name || String(entry.city2Name || "")
      })).filter(entry => entry.date && (entry.city1Id || entry.city2Id)) : [],
      updatedAt: raw.updatedAt || new Date().toISOString()
    };
  }

  savedRoutes = savedRoutes.map(normalizeSavedRoute).filter(route => route.name && route.entries.length);

  function saveSavedRoutes() {
    writeJson(KEYS.savedRoutes, savedRoutes);
    renderSavedRoutes();
    populateQuickSavedRoutes();
  }

  function savedRouteById(id) {
    return savedRoutes.find(route => String(route.id) === String(id)) || null;
  }

  function selectedQuickSavedRoute() {
    return savedRouteById($("#pmui-quick-saved-route")?.value || "");
  }

  function populateQuickSavedRoutes() {
    const select = $("#pmui-quick-saved-route");
    if (!select) return;
    const selected = storageGetRaw(KEYS.selectedSavedRoute) || "";
    select.innerHTML = `<option value="">${escapeHtml(t("manualRoute"))}</option>` + savedRoutes
      .slice()
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }))
      .map(route => `<option value="${escapeHtml(route.id)}">${escapeHtml(route.name)} — ${route.entries.length} ${currentLanguage === "en" ? "day(s)" : "dia(s)"}</option>`)
      .join("");
    select.value = savedRouteById(selected) ? selected : "";
  }

  function savedRouteLines(route) {
    const profile = selectedQuickProfile();
    const time1 = normalizeTime(profile?.time1 || $("#pmui-time")?.value || "22:00", "22:00");
    const time2 = profile ? normalizeTime(profile.time2 || "", "") : pairedTime(time1);
    const lines = [];
    let ignoredSecond = 0;
    (route?.entries || []).forEach(entry => {
      const date = dateToIso(entry.date);
      const city1 = cityById(entry.city1Id) || cityByAnyName(entry.city1Name);
      const city2 = cityById(entry.city2Id) || cityByAnyName(entry.city2Name);
      if (date && city1 && time1) lines.push(routeLine(city1, date, time1));
      if (date && city2) {
        if (time2) lines.push(routeLine(city2, date, time2));
        else ignoredSecond++;
      }
    });
    return { lines, time1, time2, ignoredSecond };
  }

  function applySelectedSavedRoute(saveSelection = true, askBeforeReplacing = false) {
    const select = $("#pmui-quick-saved-route");
    const route = savedRouteById(select?.value || "");
    if (saveSelection) storageSetRaw(KEYS.selectedSavedRoute, select?.value || "");
    const summary = $("#pmui-quick-saved-route-summary");
    if (!route) {
      if (summary) summary.textContent = currentLanguage === "en"
        ? "No saved route selected. Paste a route or import one below."
        : "Nenhuma rota guardada selecionada. Cole uma rota ou importe uma abaixo.";
      return;
    }
    const built = savedRouteLines(route);
    const box = $("#pmui-quick-text");
    if (askBeforeReplacing && box.value.trim() && !confirm(currentLanguage === "en"
      ? "Replace the current route with the selected saved route?"
      : "Substituir a rota atual pela rota guardada selecionada?")) return;
    box.value = built.lines.join("\n");
    storageSetRaw(KEYS.quickText, box.value);
    if (summary) {
      const times = [built.time1, built.time2].filter(Boolean).map(compactTime).join("/");
      const note = built.ignoredSecond
        ? (currentLanguage === "en" ? ` · ${built.ignoredSecond} second-show city/cities ignored because the profile is single-show` : ` · ${built.ignoredSecond} cidade(s) do segundo show ignorada(s) porque o perfil é single`)
        : "";
      summary.textContent = `${route.name} · ${route.entries.length} ${currentLanguage === "en" ? "day(s)" : "dia(s)"} · ${times}${note}`;
    }
  }

  $("#pmui-quick-saved-route")?.addEventListener("change", () => applySelectedSavedRoute(true, true));
  $("#pmui-time")?.addEventListener("change", () => {
    if ($("#pmui-quick-saved-route")?.value && !selectedQuickProfile()) applySelectedSavedRoute(false);
  });

  function routeConfigFromForm() {
    return {
      name: $("#pmui-route-source-name")?.value.trim() || "",
      url: $("#pmui-route-source-url")?.value.trim() || "",
      sheetName: $("#pmui-route-source-tab")?.value || "",
      dateColumn: $("#pmui-route-date-column")?.value.trim().toUpperCase() || "",
      city1Column: $("#pmui-route-city1-column")?.value.trim().toUpperCase() || "",
      city2Column: $("#pmui-route-city2-column")?.value.trim().toUpperCase() || "",
      firstRow: Math.max(1, Number($("#pmui-route-first-row")?.value || 2))
    };
  }

  function extractRouteEntries(workbook, config) {
    const problems = [];
    if (!workbook || !config.sheetName || !workbook.Sheets[config.sheetName]) {
      return { entries: [], problems: [currentLanguage === "en" ? "Choose a valid spreadsheet sheet." : "Escolha uma aba válida da planilha."] };
    }
    const dateIndex = columnLettersToIndex(config.dateColumn);
    const city1Index = columnLettersToIndex(config.city1Column);
    const city2Index = config.city2Column ? columnLettersToIndex(config.city2Column) : -1;
    if (dateIndex < 0 || city1Index < 0 || (config.city2Column && city2Index < 0)) {
      return { entries: [], problems: [currentLanguage === "en" ? "Use valid column letters, such as D, E and F." : "Use letras de coluna válidas, como D, E e F."] };
    }
    const rows = XLSX.utils.sheet_to_json(workbook.Sheets[config.sheetName], { header: 1, raw: true, defval: "" });
    const entries = [];
    const year = Number($("#pmui-year")?.value || new Date().getFullYear());
    const isBlankCity = value => !String(value ?? "").trim() || /^[-–—]$/.test(String(value).trim());
    rows.slice(config.firstRow - 1).forEach((row, offset) => {
      const rowNumber = config.firstRow + offset;
      const rawDate = row?.[dateIndex];
      const rawCity1 = row?.[city1Index];
      const rawCity2 = city2Index >= 0 ? row?.[city2Index] : "";
      if (!String(rawDate ?? "").trim() && isBlankCity(rawCity1) && isBlankCity(rawCity2)) return;
      const date = spreadsheetDateToIso(rawDate, year);
      if (!date) {
        if (!isBlankCity(rawCity1) || !isBlankCity(rawCity2)) problems.push(`${currentLanguage === "en" ? "Row" : "Linha"} ${rowNumber}: ${currentLanguage === "en" ? "invalid date" : "data inválida"}.`);
        return;
      }
      let city1 = null;
      let city2 = null;
      if (!isBlankCity(rawCity1)) {
        city1 = cityByAnyName(rawCity1);
        if (!city1) problems.push(`${currentLanguage === "en" ? "Row" : "Linha"} ${rowNumber}: ${currentLanguage === "en" ? "unknown Show 1 city" : "cidade desconhecida no Show 1"} — ${String(rawCity1).trim()}.`);
      }
      if (city2Index >= 0 && !isBlankCity(rawCity2)) {
        city2 = cityByAnyName(rawCity2);
        if (!city2) problems.push(`${currentLanguage === "en" ? "Row" : "Linha"} ${rowNumber}: ${currentLanguage === "en" ? "unknown Show 2 city" : "cidade desconhecida no Show 2"} — ${String(rawCity2).trim()}.`);
      }
      if (!city1 && !city2) return;
      entries.push({
        date,
        city1Id: city1?.id || 0,
        city1Name: city1?.name || "",
        city2Id: city2?.id || 0,
        city2Name: city2?.name || ""
      });
    });
    return { entries, problems };
  }

  function routeEditorDate(value) {
    const iso = dateToIso(value);
    if (!iso) return "";
    const [year, month, day] = iso.split("-");
    return `${day}/${month}/${year}`;
  }

  function routeEntriesToEditorText(entries) {
    return (entries || []).map(entry => {
      const date = routeEditorDate(entry.date);
      const city1 = cityById(entry.city1Id)?.name || cityByAnyName(entry.city1Name)?.name || String(entry.city1Name || "").trim();
      const city2 = cityById(entry.city2Id)?.name || cityByAnyName(entry.city2Name)?.name || String(entry.city2Name || "").trim();
      return `${date} | ${city1} | ${city2}`.trimEnd();
    }).filter(Boolean).join("\n");
  }

  function parseEditedRouteEntries(value) {
    const entries = [];
    const problems = [];
    const lines = String(value || "").replace(/\r/g, "").split("\n");

    lines.forEach((rawLine, index) => {
      const lineNumber = index + 1;
      const line = rawLine.trim();
      if (!line) return;

      let dateText = "";
      let city1Text = "";
      let city2Text = "";

      if (line.includes("|")) {
        const parts = line.split("|").map(part => part.trim());
        dateText = parts[0] || "";
        city1Text = parts[1] || "";
        city2Text = parts.slice(2).join("|").trim();
      } else {
        const invitationMatch = line.match(/^(.+?)\s*,\s*([^,]+?)\s*,\s*(\d{1,2}(?::\d{2})?)\s*$/);
        if (invitationMatch) {
          const cityText = invitationMatch[1].trim();
          dateText = invitationMatch[2].trim();
          const time = normalizeTime(invitationMatch[3], "");
          const profile = selectedQuickProfile();
          const time1 = normalizeTime(profile?.time1 || $("#pmui-time")?.value || "12:00", "12:00");
          const time2 = profile ? normalizeTime(profile.time2 || "", "") : pairedTime(time1);
          if (time2 && time === time2) city2Text = cityText;
          else city1Text = cityText;
        } else {
          problems.push(`${currentLanguage === "en" ? "Line" : "Linha"} ${lineNumber}: ${currentLanguage === "en" ? "use DATE | SHOW 1 CITY | SHOW 2 CITY" : "use DATA | CIDADE DO SHOW 1 | CIDADE DO SHOW 2"}.`);
          return;
        }
      }

      const date = dateToIso(dateText);
      if (!date) {
        problems.push(`${currentLanguage === "en" ? "Line" : "Linha"} ${lineNumber}: ${currentLanguage === "en" ? "invalid date" : "data inválida"} — ${dateText || "?"}.`);
        return;
      }

      const blankCity = value => !String(value || "").trim() || /^[-–—]$/.test(String(value).trim());
      const city1 = blankCity(city1Text) ? null : cityByAnyName(city1Text);
      const city2 = blankCity(city2Text) ? null : cityByAnyName(city2Text);

      if (!blankCity(city1Text) && !city1) {
        problems.push(`${currentLanguage === "en" ? "Line" : "Linha"} ${lineNumber}: ${currentLanguage === "en" ? "unknown Show 1 city" : "cidade desconhecida no Show 1"} — ${city1Text}.`);
      }
      if (!blankCity(city2Text) && !city2) {
        problems.push(`${currentLanguage === "en" ? "Line" : "Linha"} ${lineNumber}: ${currentLanguage === "en" ? "unknown Show 2 city" : "cidade desconhecida no Show 2"} — ${city2Text}.`);
      }
      if (!city1 && !city2) return;

      entries.push({
        date,
        city1Id: city1?.id || 0,
        city1Name: city1?.name || "",
        city2Id: city2?.id || 0,
        city2Name: city2?.name || ""
      });
    });

    return { entries, problems };
  }

  function routeSourceConfigKey(config) {
    return [
      String(config?.url || "").trim(),
      String(config?.sheetName || "").trim(),
      String(config?.dateColumn || "").trim().toUpperCase(),
      String(config?.city1Column || "").trim().toUpperCase(),
      String(config?.city2Column || "").trim().toUpperCase(),
      Math.max(1, Number(config?.firstRow || 2))
    ].join("|");
  }

  function showRoutePreview(result, config) {
    routePreview = { result, config, configKey: routeSourceConfigKey(config) };
    const preview = $("#pmui-route-source-preview");
    const previewWrap = $("#pmui-route-source-preview-wrap");
    const previewHelp = $("#pmui-route-source-preview-help");
    const problemBox = $("#pmui-route-source-problems");
    const status = $("#pmui-route-source-status");
    const profile = selectedQuickProfile();
    const time1 = normalizeTime(profile?.time1 || $("#pmui-time")?.value || "22:00", "22:00");
    const time2 = profile ? normalizeTime(profile.time2 || "", "") : pairedTime(time1);
    const invitations = result.entries.reduce((total, entry) => total + (entry.city1Id ? 1 : 0) + (entry.city2Id && time2 ? 1 : 0), 0);

    status.textContent = result.entries.length
      ? `${result.entries.length} ${currentLanguage === "en" ? "day(s) found" : "dia(s) encontrado(s)"} · ${invitations} ${currentLanguage === "en" ? "invitation(s) with the current profile times" : "convite(s) com os horários do perfil atual"} · ${result.problems.length} ${currentLanguage === "en" ? "problem(s)" : "problema(s)"}. ${currentLanguage === "en" ? "Edit the list before saving." : "Edite a lista antes de guardar."}`
      : (currentLanguage === "en" ? "No valid route rows found." : "Nenhuma linha de rota válida encontrada.");

    if (preview) preview.value = routeEntriesToEditorText(result.entries);
    if (previewWrap) previewWrap.style.display = "block";
    if (previewHelp) previewHelp.style.display = "block";

    if (problemBox) {
      problemBox.style.display = result.problems.length ? "block" : "none";
      problemBox.textContent = result.problems.slice(0, 12).join("\n");
    }
  }

  async function loadRouteWorkbook(url) {
    return XLSX.read(await downloadGoogleSpreadsheet(url), { type: "array", cellDates: true });
  }

  $("#pmui-route-source-load")?.addEventListener("click", async () => {
    const url = $("#pmui-route-source-url")?.value.trim();
    const status = $("#pmui-route-source-status");
    if (!url) {
      status.textContent = currentLanguage === "en" ? "Paste a Google Sheets link first." : "Cole primeiro um link do Google Sheets.";
      return;
    }
    status.textContent = currentLanguage === "en" ? "Loading spreadsheet…" : "A carregar a planilha…";
    try {
      routeWorkbook = await loadRouteWorkbook(url);
      routePreview = null;
      if ($("#pmui-route-edit-id")) $("#pmui-route-edit-id").value = "";
      if ($("#pmui-route-source-preview-wrap")) $("#pmui-route-source-preview-wrap").style.display = "none";
      if ($("#pmui-route-source-preview-help")) $("#pmui-route-source-preview-help").style.display = "none";
      if ($("#pmui-route-source-problems")) $("#pmui-route-source-problems").style.display = "none";
      const selector = $("#pmui-route-source-tab");
      selector.innerHTML = routeWorkbook.SheetNames.map(name => `<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`).join("");
      $("#pmui-route-source-selector").style.display = "block";
      status.textContent = currentLanguage === "en" ? "Spreadsheet loaded. Choose the sheet and column letters." : "Planilha carregada. Escolha a aba e as letras das colunas.";
    } catch (error) {
      routeWorkbook = null;
      $("#pmui-route-source-selector").style.display = "none";
      status.textContent = error.message;
    }
  });

  $("#pmui-route-source-preview-button")?.addEventListener("click", () => {
    const config = routeConfigFromForm();
    if (!routeWorkbook) {
      $("#pmui-route-source-status").textContent = currentLanguage === "en" ? "Load the spreadsheet first." : "Carregue primeiro a planilha.";
      return;
    }
    showRoutePreview(extractRouteEntries(routeWorkbook, config), config);
  });

  function clearRouteSourceForm() {
    routeWorkbook = null;
    routePreview = null;
    if ($("#pmui-route-edit-id")) $("#pmui-route-edit-id").value = "";
    if ($("#pmui-route-source-name")) $("#pmui-route-source-name").value = "";
    if ($("#pmui-route-source-url")) $("#pmui-route-source-url").value = "";
    if ($("#pmui-route-source-tab")) $("#pmui-route-source-tab").innerHTML = "";
    if ($("#pmui-route-first-row")) $("#pmui-route-first-row").value = "2";
    if ($("#pmui-route-date-column")) $("#pmui-route-date-column").value = "D";
    if ($("#pmui-route-city1-column")) $("#pmui-route-city1-column").value = "E";
    if ($("#pmui-route-city2-column")) $("#pmui-route-city2-column").value = "F";
    if ($("#pmui-route-source-preview")) $("#pmui-route-source-preview").value = "";
    if ($("#pmui-route-source-selector")) $("#pmui-route-source-selector").style.display = "none";
    if ($("#pmui-route-source-preview-wrap")) $("#pmui-route-source-preview-wrap").style.display = "none";
    if ($("#pmui-route-source-preview-help")) $("#pmui-route-source-preview-help").style.display = "none";
    if ($("#pmui-route-source-problems")) {
      $("#pmui-route-source-problems").style.display = "none";
      $("#pmui-route-source-problems").textContent = "";
    }
  }

  $("#pmui-route-source-save")?.addEventListener("click", () => {
    const config = routeConfigFromForm();
    const status = $("#pmui-route-source-status");
    if (!config.name || !config.url || !config.sheetName) {
      status.textContent = currentLanguage === "en" ? "Complete the route name, link and spreadsheet sheet." : "Preencha o nome da rota, o link e a aba da planilha.";
      return;
    }

    const preview = $("#pmui-route-source-preview");
    const canUseEditedPreview = Boolean(
      preview &&
      routePreview &&
      routePreview.configKey === routeSourceConfigKey(config)
    );

    let result;
    if (canUseEditedPreview) {
      result = parseEditedRouteEntries(preview.value);
    } else {
      if (!routeWorkbook) {
        status.textContent = currentLanguage === "en" ? "Load the spreadsheet or edit an existing saved route first." : "Carregue a planilha ou edite primeiro uma rota já guardada.";
        return;
      }
      result = extractRouteEntries(routeWorkbook, config);
      showRoutePreview(result, config);
    }

    if (!result.entries.length) {
      status.textContent = currentLanguage === "en" ? "No valid edited route rows found." : "Nenhuma linha válida foi encontrada na rota editada.";
      const problemBox = $("#pmui-route-source-problems");
      if (problemBox) {
        problemBox.style.display = result.problems.length ? "block" : "none";
        problemBox.textContent = result.problems.join("\n");
      }
      return;
    }

    const editId = $("#pmui-route-edit-id")?.value || "";
    const route = normalizeSavedRoute({
      ...config,
      id: editId || undefined,
      entries: result.entries,
      updatedAt: new Date().toISOString()
    });

    let existing = editId
      ? savedRoutes.findIndex(item => String(item.id) === String(editId))
      : savedRoutes.findIndex(item => normalize(item.name) === normalize(route.name));

    if (existing >= 0) {
      route.id = savedRoutes[existing].id;
      savedRoutes[existing] = route;
    } else {
      savedRoutes.push(route);
    }

    saveSavedRoutes();
    clearRouteSourceForm();

    const problemNote = result.problems.length
      ? ` · ${result.problems.length} ${currentLanguage === "en" ? "invalid edited line(s) ignored" : "linha(s) editada(s) inválida(s) ignorada(s)"}`
      : "";
    status.textContent = `${currentLanguage === "en" ? "Route saved" : "Rota guardada"}: ${route.name} · ${route.entries.length} ${currentLanguage === "en" ? "day(s)" : "dia(s)"}${problemNote}.`;
  });

  function renderSavedRoutes() {
    const container = $("#pmui-saved-route-list");
    if (!container) return;
    if (!savedRoutes.length) {
      container.innerHTML = `<div class="pmui-status">${currentLanguage === "en" ? "No saved Google Sheets routes." : "Nenhuma rota do Google Sheets guardada."}</div>`;
      return;
    }
    container.innerHTML = savedRoutes.slice().sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" })).map(route => `
      <div class="pmui-profile-item" data-route-id="${escapeHtml(route.id)}">
        <div class="pmui-profile-item-info">
          <strong>${escapeHtml(route.name)}</strong>
          <small>${escapeHtml(route.sheetName)} · ${route.entries.length} ${currentLanguage === "en" ? "day(s)" : "dia(s)"} · ${escapeHtml(route.dateColumn)} / ${escapeHtml(route.city1Column)}${route.city2Column ? ` / ${escapeHtml(route.city2Column)}` : ""} · ${currentLanguage === "en" ? "from row" : "desde a linha"} ${route.firstRow}</small>
        </div>
        <button class="pmui-start pmui-route-use" type="button" title="${escapeHtml(currentLanguage === "en" ? "Use route" : "Usar rota")}"><i class="fa-solid fa-play"></i></button>
        <button class="pmui-secondary pmui-route-edit" type="button" title="${escapeHtml(currentLanguage === "en" ? "Edit route list" : "Editar lista da rota")}"><i class="fa-solid fa-pen"></i></button>
        <button class="pmui-secondary pmui-route-refresh" type="button" title="${escapeHtml(currentLanguage === "en" ? "Refresh from Google Sheets" : "Atualizar pelo Google Sheets")}"><i class="fa-solid fa-rotate"></i></button>
        <button class="pmui-stop pmui-route-delete" type="button" title="${escapeHtml(currentLanguage === "en" ? "Delete route" : "Apagar rota")}"><i class="fa-solid fa-trash-can"></i></button>
      </div>`).join("");

    container.querySelectorAll(".pmui-route-use").forEach(button => button.addEventListener("click", () => {
      const route = savedRouteById(button.closest(".pmui-profile-item")?.dataset.routeId);
      if (!route) return;
      storageSetRaw(KEYS.selectedSavedRoute, route.id);
      populateQuickSavedRoutes();
      $("#pmui-quick-saved-route").value = route.id;
      applySelectedSavedRoute(true, true);
      showTab("quick");
    }));

    container.querySelectorAll(".pmui-route-edit").forEach(button => button.addEventListener("click", () => {
      const route = savedRouteById(button.closest(".pmui-profile-item")?.dataset.routeId);
      if (!route) return;

      routeWorkbook = null;
      $("#pmui-route-edit-id").value = route.id;
      $("#pmui-route-source-name").value = route.name;
      $("#pmui-route-source-url").value = route.url;
      $("#pmui-route-first-row").value = route.firstRow;
      $("#pmui-route-date-column").value = route.dateColumn;
      $("#pmui-route-city1-column").value = route.city1Column;
      $("#pmui-route-city2-column").value = route.city2Column || "";

      const selector = $("#pmui-route-source-tab");
      selector.innerHTML = `<option value="${escapeHtml(route.sheetName)}">${escapeHtml(route.sheetName)}</option>`;
      selector.value = route.sheetName;
      $("#pmui-route-source-selector").style.display = "block";

      const result = { entries: route.entries.map(entry => ({ ...entry })), problems: [] };
      showRoutePreview(result, route);
      $("#pmui-route-source-status").textContent = currentLanguage === "en"
        ? `Editing ${route.name}. Change the list and click Import and Save Route.`
        : `A editar ${route.name}. Altere a lista e clique em Importar e guardar rota.`;
      $("#pmui-route-source-preview")?.focus();
    }));

    container.querySelectorAll(".pmui-route-refresh").forEach(button => button.addEventListener("click", async () => {
      const route = savedRouteById(button.closest(".pmui-profile-item")?.dataset.routeId);
      if (!route) return;
      const status = $("#pmui-route-source-status");
      status.textContent = currentLanguage === "en" ? `Refreshing ${route.name}…` : `A atualizar ${route.name}…`;
      try {
        const workbook = await loadRouteWorkbook(route.url);
        const result = extractRouteEntries(workbook, route);
        if (!result.entries.length) throw new Error(currentLanguage === "en" ? "No valid route rows found." : "Nenhuma linha de rota válida encontrada.");
        route.entries = result.entries;
        route.updatedAt = new Date().toISOString();
        saveSavedRoutes();
        showRoutePreview(result, route);
        if ($("#pmui-route-edit-id")) $("#pmui-route-edit-id").value = route.id;
        status.textContent = `${route.name}: ${result.entries.length} ${currentLanguage === "en" ? "day(s) refreshed" : "dia(s) atualizado(s)"} · ${result.problems.length} ${currentLanguage === "en" ? "problem(s)" : "problema(s)"}. ${currentLanguage === "en" ? "You may edit the list and save it again." : "Pode editar a lista e guardá-la novamente."}`;
        if ($("#pmui-quick-saved-route")?.value === route.id) applySelectedSavedRoute(false);
      } catch (error) {
        status.textContent = error.message;
      }
    }));

    container.querySelectorAll(".pmui-route-delete").forEach(button => button.addEventListener("click", () => {
      const id = button.closest(".pmui-profile-item")?.dataset.routeId;
      const route = savedRouteById(id);
      if (!route) return;
      if (!confirm(currentLanguage === "en" ? `Delete ${route.name}?` : `Apagar ${route.name}?`)) return;
      savedRoutes = savedRoutes.filter(item => String(item.id) !== String(id));
      if (storageGetRaw(KEYS.selectedSavedRoute) === String(id)) storageRemove(KEYS.selectedSavedRoute);
      saveSavedRoutes();
      $("#pmui-route-source-status").textContent = currentLanguage === "en" ? "Route deleted." : "Rota apagada.";
    }));
  }

  const originalShowTab = showTab;
  showTab = function upgradedShowTab(tab) {
    if (tab === "import") tab = "quick";
    const sections = {
      quick: $("#pmui-quick-section"),
      import: $("#pmui-import-section"),
      queue: $("#pmui-queue-section"),
      logs: $("#pmui-logs-section"),
      settings: $("#pmui-settings-section")
    };
    Object.entries(sections).forEach(([name, section]) => {
      if (section) section.style.display = name === tab ? "block" : "none";
    });
    ["quick", "queue", "logs", "settings"].forEach(name => {
      const button = $(`#pmui-tab-${name}`);
      if (!button) return;
      const active = name === tab;
      button.style.background = active ? THEME.tabActive : THEME.tabInactive;
      button.style.color = active ? "#ffffff" : THEME.subtext;
    });
    const advanced = $(".pmui-advanced");
    if (advanced) advanced.style.display = tab === "quick" ? "block" : "none";
    storageSetRaw(KEYS.tab, tab);
    if (tab === "logs") renderReport();
    updatePageNotice(tab);
    updateQueueDock();
  };

  $("#pmui-tab-settings")?.addEventListener("click", () => showTab("settings"));

  let cachedRemoteDateRange = null;
  let cachedRemoteDateRangeAt = 0;

  function availableDateRangeFromDoc(doc = document) {
    const select = doc?.getElementById?.(IDS.day);
    const dates = [...(select?.options || [])]
      .map(option => dateToIso(option.value) || dateToIso(option.textContent))
      .filter(Boolean)
      .sort();
    return {
      set: new Set(dates),
      min: dates[0] || "",
      max: dates[dates.length - 1] || ""
    };
  }

  function availableDateRange() {
    const localRange = availableDateRangeFromDoc(document);
    if (localRange.max) return localRange;
    if (cachedRemoteDateRange && (Date.now() - cachedRemoteDateRangeAt) < 120000) {
      return cachedRemoteDateRange;
    }
    return localRange;
  }

  async function resolveAvailableDateRangeForTasks(tasks = []) {
    const localRange = availableDateRangeFromDoc(document);
    if (localRange.max) {
      cachedRemoteDateRange = localRange;
      cachedRemoteDateRangeAt = Date.now();
      return localRange;
    }
    if (cachedRemoteDateRange?.max && (Date.now() - cachedRemoteDateRangeAt) < 120000) {
      return cachedRemoteDateRange;
    }

    const candidateIds = [];
    const seen = new Set();
    const addId = val => {
      const n = Number(val || 0);
      if (n > 0 && !seen.has(n)) {
        seen.add(n);
        candidateIds.push(n);
      }
    };

    (Array.isArray(tasks) ? tasks : []).forEach(task => addId(task?.artistId));
    addId(resolveTargetArtistIdForNav());

    for (const artistId of candidateIds.slice(0, 3)) {
      try {
        const doc = await fetchHtmlDocForNetworkDetect(
          `${location.origin}/World/Popmundo.aspx/Artist/InviteArtist/${artistId}?pmuiDates=${Date.now()}`
        );
        const range = availableDateRangeFromDoc(doc);
        if (range.max) {
          cachedRemoteDateRange = range;
          cachedRemoteDateRangeAt = Date.now();
          return range;
        }
      } catch (_) {}
    }

    return localRange;
  }

  function normalizeQueueShow(show) {
    const date = dateToIso(show?.date);
    const time = normalizeTime(show?.time, "");
    return {
      ...show,
      date,
      time,
      cityId: Number(show?.cityId || cityByAnyName(show?.cityName)?.id || 0),
      cityName: cityById(show?.cityId)?.name || cityByAnyName(show?.cityName)?.name || show?.cityName || ""
    };
  }

  function taskDisplayTimes(task) {
    const preferred = [task.time1, task.time2].filter(Boolean);
    const actual = [...new Set((task.shows || []).map(show => normalizeTime(show.time, "")).filter(Boolean))];
    const values = preferred.length ? preferred : actual;
    return values.slice(0, 2).map(compactTime).join("/");
  }

  renderQueue = function upgradedRenderQueue() {
    const container = $("#pmui-queue-list");
    if (!container) return;
    $("#pmui-queue-count").textContent = String(tourQueue.length);
    const badgeText = $("#pmui-queue-count")?.parentElement;
    if (badgeText) {
      const countSpan = $("#pmui-queue-count");
      badgeText.textContent = "";
      badgeText.append(countSpan, document.createTextNode(` ${t("inQueue")}`));
    }

    if (!tourQueue.length) {
      container.innerHTML = `<div class="pmui-status">${escapeHtml(t("queueEmpty"))}</div>`;
      updateQueuePauseButton();
      updateQueueDock();
      return;
    }

    const run = readVisibleRun();
    const locked = Boolean(run?.active);
    const sendLocked = locked;
    container.innerHTML = tourQueue.map((task, index) => {
      task.shows = (task.shows || []).map(normalizeQueueShow);
      const sent = task.shows.filter(show => show.status === "sent").length;
      const failed = task.shows.filter(show => show.status === "failed").length;
      const unknown = task.shows.filter(show => show.status === "unknown").length;
      const pending = task.shows.length - sent - failed - unknown;
      const companies = [...new Set(task.shows.map(show => show.importedCompanyName || task.importedCompanyName || "").filter(Boolean))];
      const code = task.genreCode || genreCodeFor(task.genre);
      const routeLabel = task.routeName || "";
      const title = `${code ? `[${code}] ` : ""}${task.artistName || `Artist ${task.artistId}`} · ${taskDisplayTimes(task) || "—"}${routeLabel ? ` · ${routeLabel}` : ""}`;
      const sourceMeta = companies.length ? ` · ${companies.join(", ")}` : "";
      return `
        <div class="pmui-task" draggable="true" data-task-id="${escapeHtml(task.id)}">
          <span class="pmui-drag" title="Drag"><i class="fa-solid fa-grip-vertical"></i></span>
          <span class="pmui-order">${index + 1}</span>
          <div class="pmui-task-info">
            <div class="pmui-task-name">${escapeHtml(title)}</div>
            <div class="pmui-task-meta">ID ${task.artistId} · ${task.shows.length} ${t("shows")} · ${sent} ${t("sent")} · ${failed} ${t("failed")} · ${unknown} ${t("unknown")} · ${pending} ${t("pending")}${escapeHtml(sourceMeta)}</div>
          </div>
          <div class="pmui-task-actions">
            <button class="pmui-secondary pmui-move-up" data-task-id="${escapeHtml(task.id)}" type="button" ${index === 0 ? "disabled" : ""} title="${escapeHtml(t("moveUp"))}"><i class="fa-solid fa-chevron-up"></i></button>
            <button class="pmui-secondary pmui-move-down" data-task-id="${escapeHtml(task.id)}" type="button" ${index === tourQueue.length - 1 ? "disabled" : ""} title="${escapeHtml(t("moveDown"))}"><i class="fa-solid fa-chevron-down"></i></button>
            <button class="pmui-secondary pmui-edit-task" data-task-id="${escapeHtml(task.id)}" type="button" title="${escapeHtml(t("editRoute"))}"><i class="fa-solid fa-pen"></i></button>
            <button class="pmui-task-send" data-task-id="${escapeHtml(task.id)}" type="button" ${sendLocked ? "disabled" : ""} title="${escapeHtml(t("sendItem"))}"><i class="fa-solid fa-paper-plane"></i></button>
            <button class="pmui-stop pmui-remove-task" data-task-id="${escapeHtml(task.id)}" type="button" ${locked ? "disabled" : ""} title="${escapeHtml(t("removeQueue"))}"><i class="fa-solid fa-trash-can"></i></button>
          </div>
        </div>`;
    }).join("");

    container.querySelectorAll(".pmui-task").forEach(item => {
      item.addEventListener("dragstart", () => { draggedTaskId = item.dataset.taskId; item.classList.add("dragging"); });
      item.addEventListener("dragend", () => { draggedTaskId = null; item.classList.remove("dragging"); });
      item.addEventListener("dragover", event => { event.preventDefault(); item.classList.add("drag-over"); });
      item.addEventListener("dragleave", () => item.classList.remove("drag-over"));
      item.addEventListener("drop", event => {
        event.preventDefault();
        item.classList.remove("drag-over");
        const targetId = item.dataset.taskId;
        if (!draggedTaskId || draggedTaskId === targetId) return;
        const from = tourQueue.findIndex(task => task.id === draggedTaskId);
        const to = tourQueue.findIndex(task => task.id === targetId);
        if (from < 0 || to < 0) return;
        const [moved] = tourQueue.splice(from, 1);
        tourQueue.splice(to, 0, moved);
        saveQueue();
        renderQueue();
      });
    });
    container.querySelectorAll(".pmui-move-up").forEach(button => button.addEventListener("click", () => moveTask(button.dataset.taskId, -1)));
    container.querySelectorAll(".pmui-move-down").forEach(button => button.addEventListener("click", () => moveTask(button.dataset.taskId, 1)));
    container.querySelectorAll(".pmui-edit-task").forEach(button => button.addEventListener("click", () => openEditTask(button.dataset.taskId)));
    container.querySelectorAll(".pmui-remove-task").forEach(button => button.addEventListener("click", () => removeTask(button.dataset.taskId)));
    container.querySelectorAll(".pmui-task-send").forEach(button => button.addEventListener("click", () => runQueueTask(button.dataset.taskId)));
    updateQueuePauseButton();
    updateQueueDock();
  };

  function extractArtistShowEntriesFromDoc(doc, { requireShowLink = false } = {}) {
    const entries = [];
    if (!doc) return entries;
    const rows = [...doc.querySelectorAll("tr")];

    for (const row of rows) {
      const cells = row.querySelectorAll("td");
      if (cells.length < 2) continue;

      if (requireShowLink && !row.querySelector('a[href*="/World/Popmundo.aspx/Locale/"], a[href*="PerformanceDetails"]')) {
        continue;
      }

      const whenText = String(cells[0].textContent || "").replace(/\s+/g, " ").trim();
      const iso = whenText.match(/(\d{4})[./-](\d{1,2})[./-](\d{1,2})\s*,?\s*(\d{1,2}:\d{2})/);
      const dmy = iso ? null : whenText.match(/(\d{1,2})[./-](\d{1,2})[./-](\d{4})\s*,?\s*(\d{1,2}:\d{2})/);
      if (!iso && !dmy) continue;

      const date = iso
        ? `${iso[1]}-${pad2(iso[2])}-${pad2(iso[3])}`
        : `${dmy[3]}-${pad2(dmy[2])}-${pad2(dmy[1])}`;
      const time = normalizeTime((iso || dmy)[4], "");
      if (!date || !time) continue;

      const cityLink = cells[1].querySelector('a[href*="/World/Popmundo.aspx/City/"]');
      const cityLinkId = Number(cityLink?.getAttribute("href")?.match(/\/City\/(\d+)/i)?.[1] || 0);
      const cityText = String(
        cells[1].querySelector("strong")?.textContent ||
        cityLink?.textContent ||
        ""
      ).trim();
      const resolvedCity = cityLinkId ? cityById(cityLinkId) : cityByAnyName(cityText);
      const cityId = Number(cityLinkId || resolvedCity?.id || 0);
      const cityName = resolvedCity?.name || cityText;
      if (!cityId && !cityName) continue;

      const venueLink = row.querySelector('a[href*="/World/Popmundo.aspx/Locale/"]');
      const venueName = String(venueLink?.textContent || "").trim();

      entries.push({ date, time, cityId, cityName, venueName });
    }

    return entries;
  }

  async function fetchArtistSentAndScheduledShows(artistId) {
    const numericArtistId = Number(artistId || 0);
    if (!numericArtistId) {
      throw new Error(currentLanguage === "en" ? "Invalid artist ID." : "ID de artista inválido.");
    }

    await waitForRequestSlot();
    const invRes = await fetchComFilaGlobal(
      `${location.origin}/World/Popmundo.aspx/Artist/Invitations/${numericArtistId}?pmuiVerify=${Date.now()}`,
      { method: "GET", credentials: "same-origin", cache: "no-store", headers: { "Cache-Control": "no-cache" } },
      { minGapMs: 850, retryOnRateLimit: true }
    );
    if (invRes.status === 429 || invRes.status === 503) {
      throw new Error(
        currentLanguage === "en"
          ? `Server rate-limited requests (HTTP ${invRes.status}). Paused safely.`
          : `Servidor limitou requisições (HTTP ${invRes.status}). Pausado com segurança.`
      );
    }
    if (!invRes.ok) {
      throw new Error(
        currentLanguage === "en"
          ? `Could not read Invitations page (HTTP ${invRes.status}).`
          : `Não foi possível ler a página de convites (HTTP ${invRes.status}).`
      );
    }
    const invHtml = await invRes.text();
    const invDoc = new DOMParser().parseFromString(invHtml, "text/html");
    if (invDoc.querySelector('input[id*="txtPassword"], input[name*="txtPassword"], form[action*="login" i]') && !invDoc.querySelector("#ppm-content, #ppm-main")) {
      throw new Error(
        currentLanguage === "en"
          ? "Session appears logged out while reading Invitations."
          : "A sessão parece estar desconectada ao verificar os convites."
      );
    }

    const invitedEntries = extractArtistShowEntriesFromDoc(invDoc, { requireShowLink: false });

    let upcomingEntries = [];
    try {
      await waitForRequestSlot();
      const upRes = await fetchComFilaGlobal(
        `${location.origin}/World/Popmundo.aspx/Artist/UpcomingPerformances/${numericArtistId}?pmuiVerify=${Date.now()}`,
        { method: "GET", credentials: "same-origin", cache: "no-store", headers: { "Cache-Control": "no-cache" } },
        { minGapMs: 850, retryOnRateLimit: true }
      );
      if (upRes.ok) {
        const upDoc = new DOMParser().parseFromString(await upRes.text(), "text/html");
        upcomingEntries = extractArtistShowEntriesFromDoc(upDoc, { requireShowLink: true });
      }
    } catch (_) {}

    return {
      invitedEntries,
      upcomingEntries
    };
  }

  async function autoCleanTaskAfterCompletion(
    run,
    item,
    { allowPartial = false, preserveStatus = false } = {}
  ) {
    if (run?.mode !== "QUEUE" || !item?.queueTaskId) return 0;

    if (!allowPartial) {
      const remaining = Array.isArray(run.items)
        ? run.items.slice(Number(run.index || 0))
        : [];
      const hasMoreForTask = remaining.some(
        next => String(next?.queueTaskId || "") === String(item.queueTaskId)
      );
      if (hasMoreForTask) return 0;
    }

    const task = tourQueue.find(
      candidate => String(candidate.id) === String(item.queueTaskId)
    );
    if (!task || !Array.isArray(task.shows) || !task.shows.length) return 0;

    task.shows = task.shows.map(show => normalizeQueueShow(show));

    const invitedByDate = new Set();
    const bookedByDate = new Set();
    try {
      const { invitedEntries, upcomingEntries } =
        await fetchArtistSentAndScheduledShows(task.artistId);
      invitedEntries.forEach(entry => {
        if (entry?.date) invitedByDate.add(entry.date);
      });
      upcomingEntries.forEach(entry => {
        if (entry?.date) bookedByDate.add(entry.date);
      });
    } catch (_) {
      // Fall back to clearing dates already confirmed as sent in this batch.
    }

    const datesToClear = new Set();
    task.shows.forEach(show => {
      const isoDate = dateToIso(show.date);
      if (!isoDate) return;
      if (show.status === "sent" || invitedByDate.has(isoDate) || bookedByDate.has(isoDate)) {
        datesToClear.add(isoDate);
      }
    });

    if (!datesToClear.size) return 0;

    const beforeCount = task.shows.length;
    task.shows = task.shows.filter(show => {
      const isoDate = dateToIso(show.date);
      return !isoDate || !datesToClear.has(isoDate);
    });
    const removedCount = beforeCount - task.shows.length;
    if (!removedCount) return 0;

    saveQueue();
    renderQueue();

    const editOverlay = $("#pmui-edit-overlay");
    if (
      editOverlay &&
      editOverlay.style.display !== "none" &&
      String(editOverlay.dataset.taskId) === String(task.id)
    ) {
      $("#pmui-edit-route").value = task.shows
        .map(show => `${show.cityName}, ${isoToDisplay(show.date).replace(/\./g, "/")}, ${show.time}`)
        .join("\n");
    }

    if (!preserveStatus) {
      const statusEl = $("#pmui-queue-status");
      if (statusEl) {
        statusEl.textContent = currentLanguage === "en"
          ? `Auto-cleaned ${removedCount} show line(s) from ${task.artistName}. ${task.shows.length} remaining in route.`
          : `${removedCount} linha(s) removida(s) automaticamente da rota de ${task.artistName}. ${task.shows.length} restante(s).`;
      }
    }

    return removedCount;
  }

  const originalVisibleRunItemFromShow = visibleRunItemFromShow;
  visibleRunItemFromShow = function upgradedVisibleRunItemFromShow(args) {
    const item = originalVisibleRunItemFromShow(args);
    item.profileName = args.task?.profileName || "";
    item.routeName = args.task?.routeName || "";
    item.tourProfileName = args.task?.tourProfileName || "";
    item.genre = args.task?.genre || "";
    item.genreCode = args.task?.genreCode || genreCodeFor(args.task?.genre);
    item.date = dateToIso(item.date);
    item.time = normalizeTime(item.time, "");
    return item;
  };

  function queueItemsForTasks(tasks, explicitRange = null) {
    const range = explicitRange || availableDateRange();
    const pendingEntries = [];
    tasks.forEach(task => {
      task.shows = (task.shows || []).map(normalizeQueueShow);
      task.shows
        .filter(show => show.status !== "sent" && show.status !== "unknown")
        .filter(show => show.date && show.time)
        .filter(show => !range.max || show.date <= range.max)
        .filter(show => !range.min || show.date >= range.min)
        .forEach(show => pendingEntries.push({ task, show }));
    });
    return pendingEntries;
  }

  runQueue = function upgradedRunQueue() {
    const paused = readVisibleRun();
    if (paused?.mode === "QUEUE" && paused.paused && !paused.active) {
      $("#pmui-queue-status").textContent = currentLanguage === "en"
        ? "This queue is paused. Use Continue."
        : "Esta fila está pausada. Use Continuar.";
      updateQueuePauseButton();
      return;
    }
    if (!Array.isArray(tourQueue) || !tourQueue.length) {
      $("#pmui-queue-status").textContent = t("queueEmpty");
      return;
    }
    const entries = queueItemsForTasks(tourQueue);
    if (!entries.length) {
      $("#pmui-queue-status").textContent = t("noAvailableDates");
      return;
    }
    const hasQuick = entries.some(entry => invitationSourceType(entry.task, entry.show, "QUEUE") !== "IMPORT");
    const quickOverrides = readOverrides();
    if (hasQuick && quickOverrides.errors.length) {
      $("#pmui-queue-status").textContent = chooseLegacyLanguage(quickOverrides.errors.join(" "));
      return;
    }
    const items = entries.map(entry => visibleRunItemFromShow({
      mode: "QUEUE",
      task: entry.task,
      show: entry.show,
      overrides: invitationSourceType(entry.task, entry.show, "QUEUE") === "IMPORT"
        ? { rider: null, artistCut: null, ticketPrice: null }
        : quickOverrides,
      queueTaskId: entry.task.id
    }));
    startVisibleRun("QUEUE", items);
    updateQueuePauseButton();
  };

  function runQueueTask(taskId) {
    const task = tourQueue.find(item => String(item.id) === String(taskId));
    if (!task) return;
    if (readVisibleRun()?.active) {
      $("#pmui-queue-status").textContent = currentLanguage === "en" ? "Another send is already running." : "Já existe outro envio em andamento.";
      return;
    }
    const entries = queueItemsForTasks([task]);
    if (!entries.length) {
      $("#pmui-queue-status").textContent = t("noAvailableDates");
      return;
    }
    const quickOverrides = readOverrides();
    const items = entries.map(entry => visibleRunItemFromShow({
      mode: "QUEUE",
      task: entry.task,
      show: entry.show,
      overrides: invitationSourceType(entry.task, entry.show, "QUEUE") === "IMPORT"
        ? { rider: null, artistCut: null, ticketPrice: null }
        : quickOverrides,
      queueTaskId: entry.task.id
    }));
    startVisibleRun("QUEUE", items);
    $("#pmui-queue-status").textContent = `${t("sendItem")}: ${task.artistName}`;
  }

  function selectedQuickProfile() {
    return profileById($("#pmui-quick-profile")?.value || "");
  }

  function createQuickTask(shows) {
    const profile = selectedQuickProfile();
    const artistId = profile?.artistId || parseArtistId($("#pmui-quick-artist").value) || currentArtistId();
    const overrides = readOverrides();
    if (!artistId) throw new Error(currentLanguage === "en" ? "Invalid artist ID or URL." : "URL ou ID do artista inválido.");
    if (overrides.errors.length) throw new Error(chooseLegacyLanguage(overrides.errors.join(" ")));
    const task = {
      id: `task-${Date.now()}-${Math.random()}`,
      artistId,
      artistName: profile?.artistName || (artistId === currentArtistId() ? currentArtistName() : `Artist ${artistId}`),
      profileName: "",
      routeName: selectedQuickSavedRoute()?.name || "",
      tourProfileName: profile?.profileName || "",
      genre: profile?.genre || "",
      genreCode: profile?.genreCode || "",
      time1: profile?.time1 || "",
      time2: profile?.time2 || "",
      sourceType: profile ? "PROFILE" : "MANUAL",
      importedCompanyName: profile?.companyName || "",
      importedCompanyId: null,
      importedRider: profile ? (overrides.rider ?? profile.rider) : null,
      importedArtistCut: profile ? (overrides.artistCut ?? profile.artistCut) : null,
      importedTicketPrice: profile ? overrides.ticketPrice : null,
      shows: shows.map(show => ({
        ...normalizeQueueShow(show),
        sourceType: profile ? "PROFILE" : "MANUAL",
        importedCompanyName: profile?.companyName || "",
        importedCompanyId: null,
        importedRider: profile ? (overrides.rider ?? profile.rider) : null,
        importedArtistCut: profile ? (overrides.artistCut ?? profile.artistCut) : null,
        importedTicketPrice: profile ? overrides.ticketPrice : null,
        status: show.status || "pending",
        message: show.message || "",
        venue: show.venue || ""
      }))
    };
    return { task, overrides };
  }

  runQuick = function upgradedRunQuick() {
    const year = Number($("#pmui-year").value);
    const profile = selectedQuickProfile();
    const defaultTime = profile?.time1 || $("#pmui-time").value;
    const shows = parseRouteText($("#pmui-quick-text").value, year, defaultTime);
    const invalid = shows.find(show => show.error || !show.cityId || !show.date || !show.time);
    if (!shows.length) {
      $("#pmui-quick-status").textContent = currentLanguage === "en" ? "Nothing to process." : "Nada para processar.";
      return;
    }
    if (invalid) {
      $("#pmui-quick-status").textContent = chooseLegacyLanguage(invalid.error || (currentLanguage === "en" ? "Invalid route line." : "Uma linha da rota é inválida."));
      return;
    }
    try {
      const { task, overrides } = createQuickTask(shows);
      const items = shows.map((show, index) => visibleRunItemFromShow({
        mode: "QUICK",
        task,
        show: task.shows[index],
        overrides: task.sourceType === "IMPORT" ? { rider: null, artistCut: null, ticketPrice: null } : overrides
      }));
      startVisibleRun("QUICK", items);
    } catch (error) {
      $("#pmui-quick-status").textContent = error.message;
    }
  };

  function addQuickTaskToQueue() {
    const status = $("#pmui-add-status");
    const year = Number($("#pmui-year").value);
    const profile = selectedQuickProfile();
    const defaultTime = profile?.time1 || $("#pmui-time").value;
    const routeText = $("#pmui-quick-text").value.trim();
    if (!routeText) {
      status.textContent = currentLanguage === "en" ? "Add a route first." : "Adicione uma rota primeiro.";
      return;
    }
    const shows = parseRouteText(routeText, year, defaultTime);
    const invalid = shows.find(show => show.error || !show.cityId || !show.date || !show.time);
    if (!shows.length || invalid) {
      status.textContent = chooseLegacyLanguage(invalid?.error || (currentLanguage === "en" ? "One or more route lines are invalid." : "Uma ou mais linhas da rota são inválidas."));
      return;
    }
    try {
      const { task } = createQuickTask(shows);
      const stats = mergeImportedTasks([task]);
      status.textContent = stats.addedShows
        ? `${stats.addedShows} ${currentLanguage === "en" ? "invitation(s) added to the queue" : "convite(s) adicionado(s) à fila"}.`
        : currentLanguage === "en" ? "This route is already in the queue." : "Esta rota já está na fila.";
      renderQueue();
      showTab("queue");
    } catch (error) {
      status.textContent = error.message;
    }
  }

  function updateQueuePauseButton() {
    const button = $("#pmui-queue-pause");
    if (!button) return;
    const run = readVisibleRun();
    const paused = run?.mode === "QUEUE" && run.paused && !run.active;
    setButtonText("#pmui-queue-pause", paused ? t("continue") : t("pause"));
    const icon = button.querySelector("i");
    if (icon) icon.className = paused ? "fa-solid fa-play" : "fa-solid fa-pause";
    button.disabled = !((run?.mode === "QUEUE" && run.active) || paused);
    updateQueueDock();
  }

  function pauseOrContinueQueue() {
    const run = readVisibleRun();
    if (run?.mode === "QUEUE" && run.active) {
      run.active = false;
      run.paused = true;
      run.pausedAt = new Date().toISOString();
      saveVisibleRun(run);
      queueRunning = false;
      $("#pmui-queue-status").textContent = t("queuePaused");
      updateQueuePauseButton();
      return;
    }
    if (run?.mode === "QUEUE" && run.paused && !run.active) {
      run.active = true;
      run.paused = false;
      run.updatedAt = new Date().toISOString();
      saveVisibleRun(run);
      queueRunning = true;
      $("#pmui-queue-status").textContent = t("queueContinued");
      updateQueuePauseButton();
      trackedRunTimeout(resumeVisibleRun, 120);
      return;
    }
    $("#pmui-queue-status").textContent = t("noPausedQueue");
  }

  $("#pmui-queue-pause")?.addEventListener("click", pauseOrContinueQueue);

  queueDock
    .querySelector(
      "#pmui-dock-start"
    )
    ?.addEventListener(
      "click",
      runQueue
    );

  queueDock
    .querySelector(
      "#pmui-dock-pause"
    )
    ?.addEventListener(
      "click",
      pauseOrContinueQueue
    );

  queueDock
    .querySelector(
      "#pmui-dock-stop"
    )
    ?.addEventListener(
      "click",
      event => {
        event.preventDefault();
        event.stopImmediatePropagation();
        stopVisibleRun();
        updateQueueDock();
      },
      true
    );

  $("#pmui-add-task")?.addEventListener("click", event => {
    event.preventDefault();
    event.stopImmediatePropagation();
    addQuickTaskToQueue();
  }, true);

  $("#pmui-reset-statuses")?.addEventListener("click", event => {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!confirm(t("confirmReset"))) return;
    const run = readVisibleRun();
    if (run?.mode === "QUEUE") saveVisibleRun(null);
    tourQueue.forEach(task => (task.shows || []).forEach(show => {
      show.status = "pending";
      show.message = "";
      show.venue = "";
    }));
    saveQueue();
    renderQueue();
    $("#pmui-queue-status").textContent = t("resetDone");
  }, true);

  $("#pmui-import-queue-json")?.addEventListener("click", event => {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!confirm(t("confirmDelete"))) return;
    const run = readVisibleRun();
    if (run?.mode === "QUEUE") saveVisibleRun(null);
    tourQueue = [];
    saveQueue();
    renderQueue();
    $("#pmui-queue-status").textContent = t("deleteDone");
  }, true);

  $("#pmui-export-queue")?.addEventListener("click", event => {
    event.preventDefault();
    event.stopImmediatePropagation();
    saveQueue();
    storageSetRaw(KEYS.queueSavedAt, new Date().toISOString());
    $("#pmui-queue-status").textContent = t("saved");
  }, true);

  $("#pmui-queue-help")?.addEventListener("toggle", event => {
    storageSetRaw(KEYS.queueHelpOpen, event.currentTarget.open ? "1" : "0");
  });
  $("#pmui-queue-help").open = storageGetRaw(KEYS.queueHelpOpen) === "1";

  // Make the status table language-specific rather than showing both labels.
  renderReport = function upgradedRenderReport() {
    reloadReportFromStorage();
    const body = $("#pmui-report tbody");
    if (!body) return;
    body.innerHTML = sortedReportItems(report).map((item, index) => `
      <tr>
        <td>${index + 1}</td><td>${escapeHtml(item.mode || "-")}</td><td>${escapeHtml(item.artistId || "-")}</td>
        <td>${escapeHtml(item.artistName || "-")}</td><td>${escapeHtml(item.date || "-")}</td><td>${escapeHtml(item.city || "-")}</td>
        <td>${escapeHtml(item.venue || "-")}</td><td>${escapeHtml(item.time || "-")}</td>
        <td style="color:${item.success ? "#4ade80" : item.uncertain ? "#fbbf24" : "#f87171"};font-weight:700;">
          ${item.success ? "OK" : item.uncertain ? (currentLanguage === "en" ? "UNCERTAIN" : "INCERTO") : (currentLanguage === "en" ? "FAILED" : "FALHA")}
        </td>
        <td>${escapeHtml(chooseLegacyLanguage(item.message || ""))}</td>
      </tr>`).join("");
  };


  // ---------------------------------------------------------------------------
  // Version 5.0.0 — isolated batches, Manual + Google Sheets only
  // ---------------------------------------------------------------------------

  function newBatchId() {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return `batch-${crypto.randomUUID()}`;
    }
    return `batch-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }

  function snapshotActiveNetworks() {
    const configured = getClubPrefixes();
    if (!configured.length) return null; // null = all venues allowed
    const state = getPrefixState();
    return configured.filter(name => state[name] !== false);
  }

  function normaliseBatchTask(sourceTask) {
    const artistId = Number(sourceTask?.artistId || 0);
    if (!artistId) return null;
    const batchId = String(sourceTask?.batchId || sourceTask?.id || newBatchId());
    const taskNetworks = Array.isArray(sourceTask?.networkNames)
      ? sourceTask.networkNames.map(String)
      : sourceTask?.companyName || sourceTask?.importedCompanyName
        ? [String(sourceTask.companyName || sourceTask.importedCompanyName)]
        : null;
    return {
      ...sourceTask,
      id: batchId,
      batchId,
      artistId,
      artistName: sourceTask.artistName || `Artist ${artistId}`,
      sourceType: sourceTask.sourceType === "PROFILE" ? "PROFILE" : "MANUAL",
      companyName: String(sourceTask.companyName || sourceTask.importedCompanyName || "").trim(),
      networkNames: taskNetworks,
      rider: sourceTask.rider ?? sourceTask.importedRider ?? null,
      artistCut: sourceTask.artistCut ?? sourceTask.importedArtistCut ?? null,
      ticketPrice: sourceTask.ticketPrice ?? sourceTask.importedTicketPrice ?? null,
      shows: (sourceTask.shows || []).map(show => ({
        ...normalizeQueueShow(show),
        sourceType: sourceTask.sourceType === "PROFILE" ? "PROFILE" : "MANUAL",
        companyName: String(show.companyName || show.importedCompanyName || sourceTask.companyName || sourceTask.importedCompanyName || "").trim(),
        networkNames: Array.isArray(show.networkNames) ? show.networkNames.map(String) : taskNetworks,
        rider: show.rider ?? show.importedRider ?? sourceTask.rider ?? sourceTask.importedRider ?? null,
        artistCut: show.artistCut ?? show.importedArtistCut ?? sourceTask.artistCut ?? sourceTask.importedArtistCut ?? null,
        ticketPrice: show.ticketPrice ?? show.importedTicketPrice ?? sourceTask.ticketPrice ?? sourceTask.importedTicketPrice ?? null,
        status: show.status || "pending",
        message: show.message || "",
        venue: show.venue || ""
      }))
    };
  }

  // IMPORTANT: this function intentionally DOES NOT consolidate different tasks.
  // Every Add to Queue / Send batch remains independent, even for the same artist.
  consolidateTasks = function v5KeepBatchesSeparate(tasks) {
    return (Array.isArray(tasks) ? tasks : [])
      .map(normaliseBatchTask)
      .filter(Boolean);
  };

  mergeImportedTasks = function v5AppendIndependentBatches(tasks) {
    if (!Array.isArray(tourQueue)) tourQueue = [];
    let addedShows = 0;
    let addedArtists = 0;
    (Array.isArray(tasks) ? tasks : []).forEach(sourceTask => {
      const clone = normaliseBatchTask({ ...sourceTask, id: newBatchId(), batchId: undefined });
      if (!clone || !clone.shows.length) return;
      tourQueue.push(clone);
      addedArtists += 1;
      addedShows += clone.shows.length;
    });
    saveQueue();
    renderQueue();
    return { addedArtists, mergedArtists: 0, addedShows };
  };

  invitationSourceType = function v5InvitationSourceType(task, show) {
    const value = String(show?.sourceType || task?.sourceType || "MANUAL").toUpperCase();
    return value === "PROFILE" ? "PROFILE" : "MANUAL";
  };

  const v5BaseVisibleRunItemFromShow = visibleRunItemFromShow;
  visibleRunItemFromShow = function v5VisibleRunItemFromShow(args) {
    const base = v5BaseVisibleRunItemFromShow(args);
    const task = args.task || {};
    const show = args.show || {};
    const overrides = args.overrides || {};
    const companyName = String(show.companyName || task.companyName || show.importedCompanyName || task.importedCompanyName || "").trim();
    const networkNames = Array.isArray(show.networkNames)
      ? show.networkNames.map(String)
      : Array.isArray(task.networkNames)
        ? task.networkNames.map(String)
        : companyName ? [companyName] : null;
    return {
      ...base,
      batchId: task.batchId || task.id || null,
      sourceType: invitationSourceType(task, show),
      companyName,
      networkNames,
      rider: show.rider ?? task.rider ?? show.importedRider ?? task.importedRider ?? overrides.rider ?? null,
      artistCut: show.artistCut ?? task.artistCut ?? show.importedArtistCut ?? task.importedArtistCut ?? overrides.artistCut ?? null,
      ticketPrice: show.ticketPrice ?? task.ticketPrice ?? show.importedTicketPrice ?? task.importedTicketPrice ?? overrides.ticketPrice ?? null
    };
  };

  const v5BaseFindVenueCandidates = findVenueCandidates;
  findVenueCandidates = function v5FindVenueCandidates(venues, city, requiredCompanyName = "", allowedNetworkNames = undefined) {
    const cityVenues = venues
      .map(parseVenueOption)
      .filter(venue => venue.id > 0 && venue.city?.id === city.id);

    const company = String(requiredCompanyName || "").trim();
    if (company) return filterVenuesByImportedCompany(cityVenues, company);

    if (Array.isArray(allowedNetworkNames)) {
      if (!allowedNetworkNames.length) return [];
      const allowed = new Set(allowedNetworkNames.map(normalize));
      return cityVenues.filter(venue => allowed.has(normalize(venue.prefix)));
    }

    if (allowedNetworkNames === null) return cityVenues;
    return v5BaseFindVenueCandidates(venues, city, "");
  };

  // The sender receives each item's frozen network configuration directly.

  createQuickTask = function v5CreateQuickTask(shows) {
    const profile = selectedQuickProfile();
    const artistId = profile?.artistId || parseArtistId($("#pmui-quick-artist").value) || currentArtistId();
    const overrides = readOverrides();
    if (!artistId) throw new Error(currentLanguage === "en" ? "Invalid artist ID or URL." : "URL ou ID do artista inválido.");
    if (overrides.errors.length) throw new Error(chooseLegacyLanguage(overrides.errors.join(" ")));

    const batchId = newBatchId();
    const companyName = profile?.companyName || "";
    const networkNames = profile ? [companyName] : snapshotActiveNetworks();
    const rider = overrides.rider ?? profile?.rider ?? null;
    const artistCut = overrides.artistCut ?? profile?.artistCut ?? null;
    const ticketPrice = overrides.ticketPrice ?? null;
    const sourceType = profile ? "PROFILE" : "MANUAL";

    const task = {
      id: batchId,
      batchId,
      artistId,
      artistName: profile?.artistName || (artistId === currentArtistId() ? currentArtistName() : `Artist ${artistId}`),
      profileName: profile?.profileName || "",
      routeName: selectedQuickSavedRoute()?.name || "",
      tourProfileName: profile?.profileName || "",
      genre: profile?.genre || "",
      genreCode: profile?.genreCode || "",
      time1: profile?.time1 || "",
      time2: profile?.time2 || "",
      sourceType,
      companyName,
      networkNames,
      rider,
      artistCut,
      ticketPrice,
      createdAt: new Date().toISOString(),
      shows: shows.map(show => ({
        ...normalizeQueueShow(show),
        sourceType,
        companyName,
        networkNames: Array.isArray(networkNames) ? [...networkNames] : networkNames,
        rider,
        artistCut,
        ticketPrice,
        status: show.status || "pending",
        message: show.message || "",
        venue: show.venue || ""
      }))
    };
    return { task, overrides: { rider, artistCut, ticketPrice } };
  };

  let preparingVisibleRun = false;

  runQuick = async function v5RunQuick() {
    if (preparingVisibleRun) return;
    const year = Number($("#pmui-year").value);
    const profile = selectedQuickProfile();
    const defaultTime = profile?.time1 || $("#pmui-time").value;
    const shows = parseRouteText($("#pmui-quick-text").value, year, defaultTime);
    const invalid = shows.find(show => show.error || !show.cityId || !show.date || !show.time);
    if (!shows.length) {
      $("#pmui-quick-status").textContent = currentLanguage === "en" ? "Nothing to process." : "Nada para processar.";
      return;
    }
    if (invalid) {
      $("#pmui-quick-status").textContent = chooseLegacyLanguage(invalid.error || (currentLanguage === "en" ? "Invalid route line." : "Uma linha da rota é inválida."));
      return;
    }
    try {
      const { task } = createQuickTask(shows);
      let range = availableDateRange();
      if (!range.max) {
        preparingVisibleRun = true;
        $("#pmui-quick-status").textContent = currentLanguage === "en"
          ? "Checking available dates on Popmundo…"
          : "Verificando datas disponíveis no Popmundo…";
        try {
          range = await resolveAvailableDateRangeForTasks([task]);
        } finally {
          preparingVisibleRun = false;
        }
      }
      const filteredShows = task.shows.filter(show => {
        if (range.min && show.date < range.min) return false;
        if (range.max && show.date > range.max) return false;
        return true;
      });
      if (!filteredShows.length) {
        $("#pmui-quick-status").textContent = t("noAvailableDates");
        return;
      }
      const items = filteredShows.map(show => visibleRunItemFromShow({ mode: "QUICK", task, show, overrides: {}, queueTaskId: null }));
      startVisibleRun("QUICK", items);
    } catch (error) {
      $("#pmui-quick-status").textContent = error.message;
    }
  };

  addQuickTaskToQueue = function v5AddQuickTaskToQueue() {
    const status = $("#pmui-add-status");
    const year = Number($("#pmui-year").value);
    const profile = selectedQuickProfile();
    const defaultTime = profile?.time1 || $("#pmui-time").value;
    const routeText = $("#pmui-quick-text").value.trim();
    if (!routeText) {
      status.textContent = currentLanguage === "en" ? "Add a route first." : "Adicione uma rota primeiro.";
      return;
    }
    const shows = parseRouteText(routeText, year, defaultTime);
    const invalid = shows.find(show => show.error || !show.cityId || !show.date || !show.time);
    if (!shows.length || invalid) {
      status.textContent = chooseLegacyLanguage(invalid?.error || (currentLanguage === "en" ? "One or more route lines are invalid." : "Uma ou mais linhas da rota são inválidas."));
      return;
    }
    try {
      const { task } = createQuickTask(shows);
      tourQueue.push(normaliseBatchTask(task));
      saveQueue();
      renderQueue();
      status.textContent = `${task.shows.length} ${currentLanguage === "en" ? "invitation(s) added as a new independent batch." : "convite(s) adicionado(s) como um novo lote independente."}`;
      showTab("queue");
    } catch (error) {
      status.textContent = error.message;
    }
  };

  function v5ItemsForTasks(tasks, explicitRange = null) {
    const entries = queueItemsForTasks(tasks, explicitRange);
    return entries.map(entry => visibleRunItemFromShow({
      mode: "QUEUE",
      task: entry.task,
      show: entry.show,
      overrides: {},
      queueTaskId: entry.task.id
    }));
  }

  runQueue = async function v5RunQueue() {
    if (preparingVisibleRun) return;
    const paused = readVisibleRun();
    if (paused?.mode === "QUEUE" && paused.paused && !paused.active) {
      $("#pmui-queue-status").textContent = currentLanguage === "en" ? "This queue is paused. Use Continue." : "Esta fila está pausada. Use Continuar.";
      updateQueuePauseButton();
      return;
    }
    if (!Array.isArray(tourQueue) || !tourQueue.length) {
      $("#pmui-queue-status").textContent = t("queueEmpty");
      return;
    }

    let range = availableDateRange();
    if (!range.max) {
      preparingVisibleRun = true;
      $("#pmui-queue-status").textContent = currentLanguage === "en"
        ? "Checking available dates on Popmundo…"
        : "Verificando datas disponíveis no Popmundo…";
      try {
        range = await resolveAvailableDateRangeForTasks(tourQueue);
      } finally {
        preparingVisibleRun = false;
      }
    }

    const items = v5ItemsForTasks(tourQueue, range);
    if (!items.length) {
      $("#pmui-queue-status").textContent = t("noAvailableDates");
      return;
    }
    startVisibleRun("QUEUE", items);
    updateQueuePauseButton();
  };

  runQueueTask = async function v5RunQueueTask(taskId) {
    if (preparingVisibleRun) return;
    const task = tourQueue.find(item => String(item.id) === String(taskId));
    if (!task) return;
    if (readVisibleRun()?.active) {
      $("#pmui-queue-status").textContent = currentLanguage === "en" ? "Another send is already running." : "Já existe outro envio em andamento.";
      return;
    }

    let range = availableDateRange();
    if (!range.max) {
      preparingVisibleRun = true;
      $("#pmui-queue-status").textContent = currentLanguage === "en"
        ? "Checking available dates on Popmundo…"
        : "Verificando datas disponíveis no Popmundo…";
      try {
        range = await resolveAvailableDateRangeForTasks([task]);
      } finally {
        preparingVisibleRun = false;
      }
    }

    const items = v5ItemsForTasks([task], range);
    if (!items.length) {
      $("#pmui-queue-status").textContent = t("noAvailableDates");
      return;
    }
    startVisibleRun("QUEUE", items);
    $("#pmui-queue-status").textContent = `${t("sendItem")}: ${task.artistName}`;
  };

  // Queue cards now describe the frozen batch configuration instead of legacy import metadata.
  const v5OldRenderQueue = renderQueue;
  renderQueue = function v5RenderQueue() {
    v5OldRenderQueue();
    $("#pmui-queue-list")?.querySelectorAll(".pmui-task").forEach(card => {
      const task = tourQueue.find(item => String(item.id) === String(card.dataset.taskId));
      const meta = card.querySelector(".pmui-task-meta");
      if (!task || !meta) return;
      const networks = task.companyName
        ? [task.companyName]
        : Array.isArray(task.networkNames)
          ? task.networkNames
          : [];
      const source = task.sourceType === "PROFILE"
        ? (currentLanguage === "en" ? "saved profile" : "perfil salvo")
        : (currentLanguage === "en" ? "manual" : "manual");
      const extra = networks.length ? ` · ${networks.join(", ")}` : (task.networkNames === null ? ` · ${currentLanguage === "en" ? "all venues" : "todos os locais"}` : "");
      meta.textContent = `${meta.textContent.split(" · ").slice(0, 6).join(" · ")} · ${source}${extra}`;
    });
  };

  function updateAutomaticProfileNamePreview() {
    const artist = String($("#pmui-profile-artist-name")?.value || "").trim();
    const genre = genreCodeFor($("#pmui-profile-genre")?.value || "");
    if ($("#pmui-profile-name")) $("#pmui-profile-name").value = artist && genre ? `[${genre}] ${artist}` : "";
  }

  $("#pmui-profile-artist-name")?.addEventListener("input", updateAutomaticProfileNamePreview);
  $("#pmui-profile-genre")?.addEventListener("change", updateAutomaticProfileNamePreview);
  $("#pmui-profile-list")?.addEventListener("click", event => {
    if (event.target.closest(".pmui-profile-edit")) setTimeout(updateAutomaticProfileNamePreview, 0);
  });
  $("#pmui-profile-save")?.addEventListener("click", () => setTimeout(updateAutomaticProfileNamePreview, 0));
  $("#pmui-lang-en")?.addEventListener("click", () => setTimeout(updateAutomaticProfileNamePreview, 0));
  $("#pmui-lang-pt")?.addEventListener("click", () => setTimeout(updateAutomaticProfileNamePreview, 0));
  updateAutomaticProfileNamePreview();

  // The old queue dock registered Start before the v5 override existed.
  // Capture the click first so the dock always starts the isolated-batch engine.
  queueDock.querySelector("#pmui-dock-start")?.addEventListener("click", event => {
    event.preventDefault();
    event.stopImmediatePropagation();
    runQueue();
  }, true);

  // Legacy file import is deliberately disabled in v5. Google Sheets saved routes remain available.
  $("#pmui-import-file")?.setAttribute("disabled", "disabled");
  $("#pmui-import-start")?.setAttribute("disabled", "disabled");
  $("#pmui-import-to-queue")?.setAttribute("disabled", "disabled");

  // Keep genre/profile metadata while preserving every v5 batch as a separate object.
  tourQueue = consolidateTasks(tourQueue).map(task => ({

    ...task,
    genreCode: task.genreCode || genreCodeFor(task.genre),
    shows: (task.shows || []).map(normalizeQueueShow)
  }));

  // Do not create an empty cross-server queue merely by opening a server
  // that has never held queue data. This leaves the first real local queue
  // available for one-time migration when that server is opened.
  if (
    tourQueue.length ||
    storageGetRaw(
      KEYS.queue,
      null
    ) !== null
  ) {
    saveQueue();
  }

  populateProfileNetworkOptions();
  populateQuickProfiles();
  populateQuickSavedRoutes();
  renderProfiles();
  renderSavedRoutes();
  applyLanguage();


  $("#pmui-minimize")?.addEventListener(
    "click",
    () => {
      const minimized = panel.classList.toggle("pmui-minimized");
      const btn = $("#pmui-minimize");
      if (btn) {
        btn.textContent = minimized ? "+" : "−";
      }
    }
  );

  $("#pmui-close").addEventListener(
    "click",
    () =>
      setHidden(
        true
      )
  );

  [
    "quick",
    "queue",
    "logs",
    "settings"
  ].forEach(
    tab => {
      $(
        `#pmui-tab-${tab}`
      ).addEventListener(
        "click",
        () =>
          showTab(
            tab
          )
      );
    }
  );

  $("#pmui-year").addEventListener(
    "change",
    event =>
      storageSetRaw(
        KEYS.year,
        event.target.value
      )
  );

  $("#pmui-time").addEventListener(
    "change",
    event =>
      storageSetRaw(
        KEYS.time,
        event.target.value
      )
  );

  $("#pmui-quick-text").addEventListener(
    "input",
    event =>
      storageSetRaw(
        KEYS.quickText,
        event.target.value
      )
  );

  $("#pmui-quick-artist").addEventListener(
    "input",
    event =>
      storageSetRaw(
        KEYS.quickArtist,
        event.target.value
      )
  );

  $("#pmui-use-current-artist").addEventListener(
    "click",
    () => {
      $("#pmui-quick-artist").value =
        String(
          currentArtistId() ||
          ""
        );

      storageSetRaw(
        KEYS.quickArtist,
        $("#pmui-quick-artist").value
      );
    }
  );

  $("#pmui-google-sheet-load").addEventListener(
    "click",
    loadGoogleSheetRoute
  );

  $("#pmui-google-sheet-url").addEventListener(
    "input",
    event => {
      storageSetRaw(
        KEYS.googleSheetUrl,
        event.target.value
      );
    }
  );

  $("#pmui-google-sheet-url").addEventListener(
    "keydown",
    event => {
      if (
        event.key ===
        "Enter"
      ) {
        event.preventDefault();
        loadGoogleSheetRoute();
      }
    }
  );

  $("#pmui-google-sheet-tab").addEventListener(
    "change",
    event => {
      storageSetRaw(
        KEYS.googleSheetTab,
        event.target.value
      );
    }
  );

  $("#pmui-google-sheet-import").addEventListener(
    "click",
    () => {
      importGoogleSheetToRoute(
        $("#pmui-google-sheet-tab").value,
        true
      );
    }
  );

  $("#pmui-rider-override").addEventListener(
    "input",
    event =>
      storageSetRaw(
        KEYS.riderOverride,
        event.target.value
      )
  );

  $("#pmui-artist-cut-override").addEventListener(
    "input",
    event =>
      storageSetRaw(
        KEYS.artistCutOverride,
        event.target.value
      )
  );

  $("#pmui-ticket-override").addEventListener(
    "input",
    event =>
      storageSetRaw(
        KEYS.ticketOverride,
        event.target.value
      )
  );

  $("#pmui-prefix-save").addEventListener(
    "click",
    saveVenueWords
  );

  $("#pmui-prefix-detect-settings")?.addEventListener(
    "click",
    () => autoDetectAndSaveVenuePrefixes({ onlyWhenEmpty: false, allowNonPipeFallback: true, showFeedback: true, allowRemote: true })
  );

  $("#pmui-prefix-text").addEventListener(
    "keydown",
    event => {
      if (
        event.key ===
        "Enter"
      ) {
        event.preventDefault();
        saveVenueWords();
      }
    }
  );

  $("#pmui-prefix-all").addEventListener(
    "click",
    () => {
      writeJson(
        KEYS.prefixState,
        Object.fromEntries(
          getClubPrefixes().map(
            prefix => [
              prefix,
              true
            ]
          )
        )
      );

      buildPrefixes();
    }
  );

  $("#pmui-prefix-none").addEventListener(
    "click",
    () => {
      writeJson(
        KEYS.prefixState,
        Object.fromEntries(
          getClubPrefixes().map(
            prefix => [
              prefix,
              false
            ]
          )
        )
      );

      buildPrefixes();
    }
  );

  $("#pmui-quick-start").addEventListener(
    "click",
    runQuick
  );

  $("#pmui-quick-stop").addEventListener(
    "click",
    event => {
      event.preventDefault();
      event.stopImmediatePropagation();
      stopVisibleRun();
    },
    true
  );

  $("#pmui-add-task").addEventListener(
    "click",
    () => {
      const status =
        $("#pmui-add-status");

      try {
        const artistId =
          parseArtistId(
            $("#pmui-quick-artist").value
          ) ||
          currentArtistId();

        const routeText =
          $("#pmui-quick-text")
            .value
            .trim();

        const year =
          Number(
            $("#pmui-year").value
          );

        const defaultTime =
          $("#pmui-time").value;

        if (!artistId) {
          status.textContent =
            "URL ou ID do artista inválido.";

          return;
        }

        if (!routeText) {
          status.textContent =
            "Adicione uma rota primeiro.";

          return;
        }

        const shows =
          parseRouteText(
            routeText,
            year,
            defaultTime
          );

        const invalid =
          shows.filter(
            show =>
              show.error ||
              !show.cityId ||
              !show.date ||
              !show.time
          );

        if (
          !shows.length ||
          invalid.length
        ) {
          status.textContent =
            invalid[0]?.error ||
            "Uma ou mais linhas da rota são inválidas. Use DD/MM/AAAA, DD.MM.AAAA ou DD-MM-AAAA.";

          return;
        }

        if (
          !Array.isArray(
            tourQueue
          )
        ) {
          tourQueue =
            [];
        }

        const artistName =
          artistId === currentArtistId()
            ? currentArtistName()
            : `Artist ${artistId}`;

        const stats =
          mergeImportedTasks(
            [
              {
                id:
                  `task-${Date.now()}-${Math.random()}`,

                artistId,

                artistName,

                sourceType:
                  "QUICK",

                importedRider:
                  null,

                importedArtistCut:
                  null,

                shows:
                  shows.map(
                    show => ({
                      ...show,
                      sourceType:
                        "QUICK"
                    })
                  )
              }
            ]
          );

        if (
          stats.addedShows < 1
        ) {
          status.textContent =
            "Esta rota já está na fila; nenhum convite novo foi adicionado.";

          showTab(
            "queue"
          );

          return;
        }

        status.textContent =
          `${stats.addedShows} convite(s) adicionado(s) à fila.`;

        $("#pmui-queue-status").textContent =
          `${stats.addedShows} convite(s) adicionado(s): ` +
          `${stats.addedArtists} artista(s) novo(s), ` +
          `${stats.mergedArtists} artista(s) combinado(s).`;

        $("#pmui-quick-artist").value =
          "";

        $("#pmui-quick-text").value =
          "";

        storageRemove(
          KEYS.quickArtist
        );

        storageRemove(
          KEYS.quickText
        );

        renderQueue();

        showTab(
          "queue"
        );
      } catch (error) {
        status.textContent =
          `Não foi possível adicionar à fila: ${error?.message || error}`;
      }
    }
  );

  $("#pmui-queue-start").addEventListener(
    "click",
    runQueue
  );

  $("#pmui-queue-stop").addEventListener(
    "click",
    event => {
      event.preventDefault();
      event.stopImmediatePropagation();
      stopVisibleRun();
    },
    true
  );

  $("#pmui-reset-statuses").addEventListener(
    "click",
    () => {
      if (
        !confirm(
          "Reset all queue shows to pending? / Repor todos os convites como pendentes?"
        )
      ) {
        return;
      }

      tourQueue.forEach(
        task =>
          task.shows.forEach(
            show => {
              show.status =
                "pending";

              show.message =
                "";

              show.venue =
                "";
            }
          )
      );

      saveQueue();
      renderQueue();
    }
  );

  $("#pmui-export-queue").addEventListener(
    "click",
    () => {
      copyText(
        JSON.stringify(
          tourQueue,
          null,
          2
        ),
        "Queue JSON copied. / JSON da fila copiado."
      );
    }
  );

  $("#pmui-import-queue-json").addEventListener(
    "click",
    () =>
      $("#pmui-import-queue-json-file").click()
  );

  $("#pmui-import-queue-json-file").addEventListener(
    "change",
    async event => {
      const file =
        event.target.files?.[0];

      if (!file) {
        return;
      }

      try {
        const parsed =
          JSON.parse(
            await file.text()
          );

        if (
          !Array.isArray(
            parsed
          )
        ) {
          throw new Error(
            "The JSON must contain a queue array. / O JSON deve conter uma lista."
          );
        }

        mergeImportedTasks(
          parsed
        );

        showTab(
          "queue"
        );

        $("#pmui-queue-status").textContent =
          "Queue imported. / Fila importada.";
      } catch (error) {
        $("#pmui-queue-status").textContent =
          error.message;
      }

      event.target.value =
        "";
    }
  );

  $("#pmui-edit-close").addEventListener(
    "click",
    () => {
      $("#pmui-edit-overlay").style.display =
        "none";
    }
  );

  $("#pmui-edit-overlay").addEventListener(
    "click",
    event => {
      if (
        event.target ===
        $("#pmui-edit-overlay")
      ) {
        $("#pmui-edit-overlay").style.display =
          "none";
      }
    }
  );

  $("#pmui-edit-save").addEventListener(
    "click",
    () => {
      const taskId =
        $("#pmui-edit-overlay").dataset.taskId;

      const task =
        tourQueue.find(
          item =>
            item.id ===
            taskId
        );

      if (!task) {
        return;
      }

      const newShows =
        parseRouteText(
          $("#pmui-edit-route").value,
          Number(
            $("#pmui-year").value
          ),
          $("#pmui-time").value
        );

      const invalid =
        newShows.find(
          show =>
            show.error ||
            !show.cityId ||
            !show.date
        );

      if (invalid) {
        alert(
          invalid.error ||
          "Invalid route line. / Linha inválida."
        );

        return;
      }

      const sentMap =
        new Map(
          task.shows
            .filter(
              show =>
                show.status ===
                "sent"
            )
            .map(
              show => [
                showKey(
                  show
                ),
                show
              ]
            )
        );

      newShows.forEach(
        show => {
          const previous =
            sentMap.get(
              showKey(
                show
              )
            );

          if (previous) {
            show.status =
              "sent";

            show.message =
              previous.message ||
              "";

            show.venue =
              previous.venue ||
              "";
          }
        }
      );

      const inheritedSourceType =
        String(
          task.sourceType ||
          ""
        ).toUpperCase() ||
        (
          task.importedCompanyName
            ? "IMPORT"
            : "QUICK"
        );

      newShows.forEach(
        show => {
          show.sourceType =
            inheritedSourceType;

          if (
            inheritedSourceType ===
            "IMPORT"
          ) {
            show.importedCompanyName =
              task.importedCompanyName ||
              "";

            show.importedCompanyId =
              task.importedCompanyId ||
              null;

            show.importedRider =
              task.importedRider ??
              null;

            show.importedArtistCut =
              task.importedArtistCut ??
              null;
          }
        }
      );

      task.shows =
        newShows;

      saveQueue();
      renderQueue();

      $("#pmui-edit-overlay").style.display =
        "none";
    }
  );

  $("#pmui-import-file").addEventListener(
    "change",
    async event => {
      if (importRunning) {
        return;
      }

      importPreviewTasks =
        [];

      importProblems =
        [];

      const files = [
        ...(
          event.target.files ||
          []
        )
      ];

      if (!files.length) {
        $("#pmui-import-summary").textContent =
          "No files loaded. / Nenhum ficheiro carregado.";

        $("#pmui-import-run-status").textContent =
          "Pronto para enviar ou adicionar à fila.";

        renderImportPreview();
        updateImportControls();

        return;
      }

      $("#pmui-import-summary").textContent =
        "Reading files... / A ler ficheiros...";

      $("#pmui-import-run-status").textContent =
        "A preparar pré-visualização...";

      for (
        const file of
        files
      ) {
        try {
          const lowerName =
            file.name.toLowerCase();

          if (
            lowerName.endsWith(
              ".xlsx"
            ) ||
            lowerName.endsWith(
              ".xls"
            )
          ) {
            if (
              typeof XLSX ===
              "undefined"
            ) {
              throw new Error(
                "Excel library unavailable. / Biblioteca Excel indisponível."
              );
            }

            const workbook =
              XLSX.read(
                await file.arrayBuffer(),
                {
                  type:
                    "array"
                }
              );

            workbook.SheetNames.forEach(
              sheetName => {
                const rows =
                  XLSX.utils.sheet_to_json(
                    workbook.Sheets[
                      sheetName
                    ],
                    {
                      header:
                        1,

                      raw:
                        false,

                      defval:
                        ""
                    }
                  );

                const result =
                  rowsToTasks(
                    rows,
                    `${file.name} — ${sheetName}`
                  );

                importPreviewTasks.push(
                  ...result.tasks
                );

                importProblems.push(
                  ...result.problems
                );
              }
            );
          } else {
            const result =
              rowsToTasks(
                parseCsv(
                  await file.text()
                ),
                file.name
              );

            importPreviewTasks.push(
              ...result.tasks
            );

            importProblems.push(
              ...result.problems
            );
          }
        } catch (error) {
          importProblems.push(
            `${file.name}: ${error.message}`
          );
        }
      }

      importPreviewTasks =
        consolidateTasks(
          importPreviewTasks
        );

      const artists =
        importPreviewTasks.length;

      const shows =
        importPreviewTasks.reduce(
          (
            total,
            task
          ) =>
            total +
            task.shows.length,
          0
        );

      $("#pmui-import-summary").textContent =
        `${files.length} file(s) · ` +
        `${artists} artist(s) · ` +
        `${shows} show(s) · ` +
        `${importProblems.length} problem(s). ` +
        `/ ${files.length} ficheiro(s) · ` +
        `${artists} artista(s) · ` +
        `${shows} convite(s) · ` +
        `${importProblems.length} problema(s).` +
        (
          importProblems.length
            ? ` ${importProblems.slice(0, 4).join(" • ")}`
            : ""
        );

      $("#pmui-import-run-status").textContent =
        shows
          ? "Pré-visualização pronta. A companhia, rider e parte do artista serão lidos do ficheiro; as Configurações avançadas serão ignoradas."
          : "Nenhum convite válido foi encontrado.";

      renderImportPreview();
      updateImportControls();

      event.target.value =
        "";
    }
  );

  $("#pmui-import-start").addEventListener(
    "click",
    runImportedNow
  );

  $("#pmui-import-stop").addEventListener(
    "click",
    event => {
      event.preventDefault();
      event.stopImmediatePropagation();
      stopVisibleRun();
    },
    true
  );

  $("#pmui-import-to-queue").addEventListener(
    "click",
    () => {
      const status =
        $("#pmui-import-run-status");

      if (importRunning) {
        status.textContent =
          "Pare o envio atual antes de adicionar à fila.";

        return;
      }

      if (
        !Array.isArray(
          importPreviewTasks
        ) ||
        !importPreviewTasks.length
      ) {
        status.textContent =
          "Importe um ficheiro válido primeiro.";

        return;
      }

      try {
        if (
          !Array.isArray(
            tourQueue
          )
        ) {
          tourQueue =
            [];
        }

        const stats =
          mergeImportedTasks(
            importPreviewTasks
          );

        if (
          stats.addedShows < 1
        ) {
          status.textContent =
            "Todos estes convites já se encontram na fila.";

          showTab(
            "queue"
          );

          return;
        }

        $("#pmui-queue-status").textContent =
          `Adicionados ${stats.addedShows} convite(s): ` +
          `${stats.addedArtists} artista(s) novo(s), ` +
          `${stats.mergedArtists} artista(s) combinado(s).`;

        $("#pmui-import-summary").textContent =
          `${stats.addedShows} convite(s) foram adicionados à fila.`;

        status.textContent =
          "Adicionado com sucesso. A abrir a aba Fila…";

        importPreviewTasks =
          [];

        importProblems =
          [];

        renderImportPreview();
        updateImportControls();
        renderQueue();

        showTab(
          "queue"
        );
      } catch (error) {
        status.textContent =
          `Não foi possível adicionar à fila: ${error?.message || error}`;
      }
    }
  );

  $("#pmui-copy-failed").addEventListener(
    "click",
    () => {
      reloadReportFromStorage();
      copyText(
        reportText(
          sortedReportItems(
            report.filter(
              item =>
                !item.success
            )
          )
        ),
        "Failed invitations copied. / Convites falhados copiados."
      );
    }
  );

  $("#pmui-copy-report").addEventListener(
    "click",
    () => {
      reloadReportFromStorage();
      copyText(
        reportText(
          sortedReportItems(report)
        ),
        "Report copied. / Relatório copiado."
      );
    }
  );

  $("#pmui-clear-report").addEventListener(
    "click",
    () => {
      if (
        !confirm(
          "Clear the invitation log? / Limpar o registo de convites?"
        )
      ) {
        return;
      }

      report =
        [];

      writeJson(
        KEYS.report,
        report
      );

      renderReport();
    }
  );


  // ---------------------------------------------------------------------------
  // Version 5.1.0 — collapsible setup cards + hidden-frame sender
  // ---------------------------------------------------------------------------

  function bindPersistentStepCard(selector, storageKey) {
    const details = $(selector);
    if (!details) return;

    const saved = storageGetRaw(storageKey);
    details.open = saved === null ? true : saved === "1";

    details.addEventListener("toggle", () => {
      storageSetRaw(storageKey, details.open ? "1" : "0");
    });
  }

  bindPersistentStepCard("#pmui-artist-card", KEYS.quickArtistOpen);
  bindPersistentStepCard("#pmui-route-card", KEYS.quickRouteOpen);
  bindPersistentStepCard("#pmui-settings-networks-card", KEYS.settingsNetworksOpen);
  bindPersistentStepCard("#pmui-settings-profiles-card", KEYS.settingsProfilesOpen);
  bindPersistentStepCard("#pmui-settings-routes-card", KEYS.settingsRoutesOpen);

  function pauseRequestMatches(run) {
    return Boolean(
      run?.id &&
      String(storageGetRaw(KEYS.pauseRequested) || "") === String(run.id)
    );
  }

  function clearPauseRequest(run = null) {
    const current = storageGetRaw(KEYS.pauseRequested);
    if (
      !run ||
      !run.id ||
      !current ||
      String(current) === String(run.id)
    ) {
      storageRemove(KEYS.pauseRequested);
    }
  }

  function hiddenRunStillExists(run) {
    if (
      stopRequested ||
      !run?.id ||
      hardStopMatchesRun(run)
    ) {
      return false;
    }

    const persisted = readVisibleRun();

    return Boolean(
      persisted &&
      String(persisted.id) === String(run.id) &&
      !persisted.stopRequested &&
      !persisted.stopped &&
      !hardStopMatchesRun(persisted)
    );
  }

  function pauseRunAtSafePoint(run) {
    if (!pauseRequestMatches(run)) return false;

    const persisted = readVisibleRun();
    if (!persisted || String(persisted.id) !== String(run.id)) {
      clearPauseRequest(run);
      return true;
    }

    persisted.active = false;
    persisted.paused = true;
    persisted.pausedAt = new Date().toISOString();
    persisted.pauseRequested = false;
    writeJson(KEYS.visibleRun, persisted);
    clearPauseRequest(run);

    queueRunning = false;
    importRunning = false;

    const status = visibleRunStatusElement(persisted.mode);
    if (status) status.textContent = t("queuePaused");

    updateQueuePauseButton();
    updateQueueDock();
    return true;
  }

  function frameDateRange() {
    try {
      const { frameDocument } = getDirectFrameContext();
      const select = frameDocument.getElementById(IDS.day);
      const dates = [...(select?.options || [])]
        .map(option => optionDateIso(option))
        .filter(Boolean)
        .sort();

      return {
        set: new Set(dates),
        min: dates[0] || "",
        max: dates[dates.length - 1] || ""
      };
    } catch (_) {
      return { set: new Set(), min: "", max: "" };
    }
  }

  function haltHiddenRunForUnavailableDate(run, item) {
    const requestedDate = dateToIso(item?.date) || String(item?.date || "");
    const range = frameDateRange();
    const lastAvailable = range.max ? isoToDisplay(range.max) : "—";
    const requestedDisplay = requestedDate ? isoToDisplay(requestedDate) : "—";

    const message = currentLanguage === "en"
      ? `Stopped: ${requestedDisplay} is not available yet. The last available date is ${lastAvailable}. No future invitation was sent and the remaining items stay pending.`
      : `Parado: ${requestedDisplay} ainda não está disponível. A última data disponível é ${lastAvailable}. Nenhum convite futuro foi enviado e os restantes ficam pendentes.`;

    clearRunTimeouts();
    stopRequested = true;
    queueRunning = false;
    importRunning = false;
    clearPauseRequest(run);

    const persisted = readVisibleRun();
    const target = persisted && String(persisted.id) === String(run.id) ? persisted : run;
    target.active = false;
    target.stopRequested = true;
    target.stopped = true;
    target.stopReason = "date-unavailable";
    target.unavailableDate = requestedDate;
    target.stoppedAt = new Date().toISOString();
    writeJson(KEYS.visibleRun, target);

    setVisibleRunStatus(target, message);
    updateImportControls();
    renderQueue();
    updateQueuePauseButton();
    updateQueueDock();
  }

  function currentFrameHasDate(date) {
    try {
      const { frameDocument } = getDirectFrameContext();
      return Boolean(
        findExactDateOption(
          frameDocument.getElementById(IDS.day),
          date
        )
      );
    } catch (_) {
      return false;
    }
  }

  // 5.5 — choose the date and time the way a player does.
  // After the venue postback Popmundo keeps the form's date in its page state.
  // A date changed silently (no change event) was not seen, so the invite was
  // checked against the page's old date and refused with "Maximum number of
  // shows booked for the selected date". Leni's and Batman's scripts never hit
  // this: one never posts the venue, the other fires change on date and time.
  // 5.5 — wait for the hidden page to be a NEW, fully loaded document.
  // The old wait trusted a "ready" message by its time stamp, and a late message
  // from the previous load could pass, so the script went on while Popmundo was
  // still reloading. The next click then merged into the venue postback.
  // Returns true if we halted the entire run, or false if the run was a multi-band/multi-date QUEUE
  // where skipping just the current unavailable item allows other batches/earlier dates to continue.
  async function handleUnavailableFrameDate(run, item) {
    const requestedDate = dateToIso(item?.date) || String(item?.date || "");
    const range = frameDateRange();
    const lastAvailable = range.max ? isoToDisplay(range.max) : "—";
    const requestedDisplay = requestedDate ? isoToDisplay(requestedDate) : "—";

    const remaining = (run?.items || []).slice(Number(run?.index || 0) + 1);
    const hasOtherBatchOrEarlierDate =
      run?.mode === "QUEUE" &&
      remaining.some(next => {
        const sameArtist = Number(next?.artistId || 0) === Number(item?.artistId || 0);
        const nextDate = dateToIso(next?.date) || "";
        return !sameArtist || (nextDate && requestedDate && nextDate < requestedDate);
      });

    if (hasOtherBatchOrEarlierDate) {
      const itemMessage = currentLanguage === "en"
        ? `Date ${requestedDisplay} is not available yet (last available: ${lastAvailable}). Skipped to continue remaining queue batches.`
        : `A data ${requestedDisplay} ainda não está disponível (última disponível: ${lastAvailable}). Item ignorado para continuar os demais lotes.`;

      advanceVisibleRun(run, {
        success: false,
        uncertain: false,
        venue: "-",
        message: itemMessage
      });
      await autoCleanTaskAfterCompletion(run, item);
      renderReport();
      updateQueuePauseButton();
      updateQueueDock();
      return false;
    }

    haltHiddenRunForUnavailableDate(run, item);
    await autoCleanTaskAfterCompletion(run, item, { allowPartial: true, preserveStatus: true });
    return true;
  }

  function waitForNewFrameDocument(oldDocument, timeout = 25000, snapshot = null) {
    const started = Date.now();
    const oldViewState = oldDocument?.getElementById("__VIEWSTATE")?.value || "";
    const oldHoursCount = oldDocument?.getElementById(IDS.hours)?.options?.length ?? -1;

    return new Promise((resolve, reject) => {
      const tick = () => {
        let doc = null;
        let win = null;
        try {
          win = iframe.contentWindow;
          doc = iframe.contentDocument || win?.document || null;
        } catch (_) {
          doc = null;
        }
        if (doc && doc !== oldDocument && doc.readyState === "complete" && doc.body) {
          resolve(doc);
          return;
        }
        // Fallback for ASP.NET partial updates (UpdatePanel) that mutate the same Document without replacing it
        if (doc && doc === oldDocument && doc.readyState === "complete" && Date.now() - started >= 1400) {
          let prmInPostback = false;
          try {
            prmInPostback = Boolean(win?.Sys?.WebForms?.PageRequestManager?.getInstance?.()?.get_isInAsyncPostBack?.());
          } catch (_) {}
          if (!prmInPostback) {
            const newViewState = doc.getElementById("__VIEWSTATE")?.value || "";
            const newHoursCount = doc.getElementById(IDS.hours)?.options?.length ?? -1;
            const changed =
              (snapshot && snapshot.venueId !== undefined && Number(doc.getElementById(IDS.venues)?.value) === Number(snapshot.venueId) && newViewState !== oldViewState) ||
              (newViewState && oldViewState && newViewState !== oldViewState) ||
              (newHoursCount >= 0 && oldHoursCount >= 0 && newHoursCount !== oldHoursCount);
            if (changed) {
              resolve(doc);
              return;
            }
          }
        }
        if (Date.now() - started > timeout) {
          reject(new Error("Timed out waiting for the invite page to reload. / Tempo esgotado ao recarregar a página de convite."));
          return;
        }
        setTimeout(tick, 100);
      };
      setTimeout(tick, 50);
    });
  }

  async function hiddenChooseLikePlayer(select, option, timeout) {
    const { frameWindow } = getDirectFrameContext();
    if (!select || !option) return false;
    const onchangeText = String(select.getAttribute("onchange") || "");
    const expectsPostback = /__doPostBack|WebForm_DoPostBackWithOptions/i.test(onchangeText);
    if (expectsPostback) {
      await waitForRequestSlot();
    }
    const readyPromise = expectsPostback ? waitForNewFrameDocument(select.ownerDocument, timeout) : null;
    select.value = option.value;
    select.selectedIndex = option.index;
    select.dispatchEvent(new frameWindow.Event("change", { bubbles: true }));
    if (readyPromise) await readyPromise;
    else await sleep(300);
    return expectsPostback;
  }

  async function hiddenPrepareDateAndTime(item, venueId, timeout = 25000) {
    let frameDocument = getDirectFrameContext().frameDocument;
    const dayOption = findExactDateOption(frameDocument.getElementById(IDS.day), item.date);
    if (!dayOption) return { ok: false, what: "date" };
    await hiddenChooseLikePlayer(frameDocument.getElementById(IDS.day), dayOption, timeout);

    // The page may have reloaded: read everything again from the new document.
    frameDocument = getDirectFrameContext().frameDocument;
    const day = frameDocument.getElementById(IDS.day);
    const chosenDay = day && day.options[day.selectedIndex];
    if (!chosenDay || optionDateIso(chosenDay) !== dateToIso(item.date)) return { ok: false, what: "date" };
    const venues = frameDocument.getElementById(IDS.venues);
    if (venues && venueId !== undefined && Number(venues.value) !== Number(venueId)) return { ok: false, what: "venue" };

    const hours = frameDocument.getElementById(IDS.hours);
    const expectedTime = normalizeTime(item.time, "");
    const timeOption = findOption(
      hours,
      option =>
        String(option.value) === String(item.time ?? "").trim() ||
        normalizeTime(option.textContent, "") === expectedTime
    );
    if (!timeOption) return { ok: false, what: "time" };
    await hiddenChooseLikePlayer(hours, timeOption, timeout);

    frameDocument = getDirectFrameContext().frameDocument;
    const dayAfter = frameDocument.getElementById(IDS.day);
    const venuesAfter = frameDocument.getElementById(IDS.venues);
    if (!dayAfter || optionDateIso(dayAfter.options[dayAfter.selectedIndex]) !== dateToIso(item.date)) return { ok: false, what: "date" };
    if (venuesAfter && venueId !== undefined && Number(venuesAfter.value) !== Number(venueId)) return { ok: false, what: "venue" };
    return { ok: true };
  }

  async function hiddenSubmitInvite(payload, timeout = 25000) {
    const {
      frameWindow,
      frameDocument
    } = getDirectFrameContext();

    const day = frameDocument.getElementById(IDS.day);
    const hours = frameDocument.getElementById(IDS.hours);
    const inviteButton = frameDocument.getElementById(IDS.invite);
    const rider = frameDocument.getElementById(IDS.rider);
    const ticket = frameDocument.getElementById(IDS.ticket);
    const cut = frameDocument.getElementById(IDS.artistCut);

    const dayOption = findExactDateOption(day, payload.date);
    const expectedTime = normalizeTime(payload.time, "");
    const timeOption = findOption(
      hours,
      option =>
        String(option.value) === String(payload.time ?? "").trim() ||
        normalizeTime(option.textContent, "") === expectedTime
    );

    const errors = [];

    if (!day || !dayOption) errors.push("date / data");
    if (!hours || !timeOption) errors.push("time / hora");
    if (!inviteButton) errors.push("invite button / botão de convite");

    if (errors.length) {
      throw new Error(
        `Could not set: ${errors.join(", ")}. / Não foi possível definir: ${errors.join(", ")}.`
      );
    }

    // Set date/time without firing their onchange postbacks. The venue has
    // already been selected and its postback completed in the hidden frame.
    day.value = dayOption.value;
    day.selectedIndex = dayOption.index;
    hours.value = timeOption.value;
    hours.selectedIndex = timeOption.index;

    if (
      rider &&
      payload.rider !== undefined &&
      payload.rider !== null &&
      payload.rider !== ""
    ) {
      rider.value = String(payload.rider);
    }

    if (
      ticket &&
      payload.ticketPrice !== undefined &&
      payload.ticketPrice !== null &&
      payload.ticketPrice !== ""
    ) {
      ticket.value = String(payload.ticketPrice);
    }

    if (
      cut &&
      payload.artistCut !== undefined &&
      payload.artistCut !== null &&
      payload.artistCut !== ""
    ) {
      const value = String(payload.artistCut);
      cut.value = value.includes("%") ? value : `${value}%`;
    }

    [day, hours, rider, ticket, cut]
      .filter(Boolean)
      .forEach(element => {
        element.dispatchEvent(
          new frameWindow.Event("input", { bubbles: true })
        );

        if (element !== day && element !== hours) {
          element.dispatchEvent(
            new frameWindow.Event("change", { bubbles: true })
          );
        }
      });

    // IMPORTANT: do not remove onclick/jQuery handlers from the Invite button.
    // Popmundo relies on the real button submission behaviour. Stripping those
    // handlers made the script look as if it was sending while no invitation
    // was actually registered.
    const path = frameWindow.location.pathname.replace(
      /^\/World\/Popmundo\.aspx\//i,
      ""
    );

    // 5.5: a leftover __EVENTTARGET from the venue or date postback would make
    // Popmundo handle that change again together with the invite (and reset
    // the date). The Invite button posts on its own name, so clear it.
    ["__EVENTTARGET", "__EVENTARGUMENT"].forEach(name => {
      const field = frameDocument.getElementById(name) || frameDocument.querySelector(`input[name="${name}"]`);
      if (field) field.value = "";
    });

    await waitForRequestSlot();

    const readyPromise = waitForNewFrameDocument(frameDocument, timeout);

    inviteButton.click();
    await readyPromise;

    // The iframe can report ready just before Popmundo finishes rendering
    // its notification area. Give the result UI a moment to settle.
    await sleep(1000);

    return true;
  }

  // Pause no longer kills the active async operation. It requests a pause and
  // the hidden sender stops at the next safe boundary, after the current invite.
  pauseOrContinueQueue = function v51PauseOrContinueQueue() {
    const run = readVisibleRun();

    if (run?.mode === "QUEUE" && run.active) {
      storageSetRaw(KEYS.pauseRequested, String(run.id));
      $("#pmui-queue-status").textContent = currentLanguage === "en"
        ? "Pause requested. The current invitation will finish first."
        : "Pausa solicitada. O convite atual será concluído primeiro.";
      updateQueuePauseButton();
      updateQueueDock();
      return;
    }

    if (run?.mode === "QUEUE" && run.paused && !run.active) {
      clearPauseRequest(run);
      run.active = true;
      run.paused = false;
      run.updatedAt = new Date().toISOString();
      writeJson(KEYS.visibleRun, run);

      queueRunning = true;
      $("#pmui-queue-status").textContent = t("queueContinued");
      updateQueuePauseButton();
      updateQueueDock();
      trackedRunTimeout(resumeVisibleRun, 120);
      return;
    }

    $("#pmui-queue-status").textContent = t("noPausedQueue");
  };

  updateQueuePauseButton = function v51UpdateQueuePauseButton() {
    const button = $("#pmui-queue-pause");
    const run = readVisibleRun();
    const paused = run?.mode === "QUEUE" && run.paused && !run.active;
    const pausing = run?.mode === "QUEUE" && run.active && pauseRequestMatches(run);

    if (button) {
      setButtonText(
        "#pmui-queue-pause",
        paused
          ? t("continue")
          : pausing
            ? (currentLanguage === "en" ? "Pausing…" : "Pausando…")
            : t("pause")
      );

      const icon = button.querySelector("i");
      if (icon) {
        icon.className = paused
          ? "fa-solid fa-play"
          : pausing
            ? "fa-solid fa-hourglass-half"
            : "fa-solid fa-pause";
      }

      button.disabled = pausing || !((run?.mode === "QUEUE" && run.active) || paused);
    }

    const dockPause = $("#pmui-dock-pause");
    if (dockPause) {
      setDockButtonText(
        "#pmui-dock-pause",
        paused
          ? t("continue")
          : pausing
            ? (currentLanguage === "en" ? "Pausing…" : "Pausando…")
            : t("pause")
      );

      const icon = dockPause.querySelector("i");
      if (icon) {
        icon.className = paused
          ? "fa-solid fa-play"
          : pausing
            ? "fa-solid fa-hourglass-half"
            : "fa-solid fa-pause";
      }

      dockPause.disabled = pausing || !((run?.mode === "QUEUE" && run.active) || paused);
    }
  };

  const v51BaseStartVisibleRun = startVisibleRun;
  startVisibleRun = function v51StartVisibleRun(mode, items) {
    clearPauseRequest();
    return v51BaseStartVisibleRun(mode, items);
  };

  // Stop only aborts the hidden sender frame. The visible Popmundo page and
  // the manager UI stay alive, so Stop/Pause buttons remain clickable.
  stopVisibleRun = function v51StopVisibleRun(
    message = "Parado. O progresso enviado já foi guardado."
  ) {
    const run = readVisibleRun();

    broadcastHardStop(run);
    applyHardStopLocally();
    clearPauseRequest(run);

    if (run) {
      run.active = false;
      run.stopRequested = true;
      run.stopped = true;
      run.stoppedAt = new Date().toISOString();
      setVisibleRunStatus(run, message);
    }

    storageRemove(KEYS.visibleRun);
    if (typeof syncQuickStopButton === "function") syncQuickStopButton();

    try {
      iframe?.contentWindow?.stop?.();
    } catch (_) {}

    updateImportControls();
    renderQueue();
    updateQueuePauseButton();
    updateQueueDock();
  };

  // Hidden-frame sender: all Popmundo postbacks and page loads happen inside
  // the invisible iframe. The visible Invite Artist page never navigates or
  // flashes while a queue is running.
  resumeVisibleRun = async function v51ResumeHiddenRun() {
    if (visibleRunLock) return;

    const run = readVisibleRun();

    if (
      !run ||
      !run.active ||
      run.paused ||
      hardStopMatchesRun(run)
    ) {
      return;
    }

    visibleRunLock = true;

    try {
      setHidden(false);
      showTab(visibleRunTab(run.mode));

      while (hiddenRunStillExists(run)) {
        if (pauseRunAtSafePoint(run)) return;

        const persisted = readVisibleRun();
        if (
          !persisted ||
          !persisted.active ||
          persisted.paused ||
          String(persisted.id) !== String(run.id)
        ) {
          return;
        }

        // Keep local progress in sync with the latest persisted copy.
        run.index = Number(persisted.index || 0);

        if (run.index >= run.items.length) {
          finishVisibleRun(run);
          clearPauseRequest(run);
          updateQueueDock();
          return;
        }

        const item = run.items[run.index];
        const progress = currentVisibleRunProgress(run, item);
        setVisibleRunStatus(run, progress);

        if (
          !item.artistId ||
          !item.cityId ||
          !item.date ||
          !item.time
        ) {
          advanceVisibleRun(run, {
            success: false,
            uncertain: false,
            venue: "-",
            message: currentLanguage === "en"
              ? "Invalid artist, city, date or time."
              : "Artista, cidade, data ou hora inválida."
          });
          await autoCleanTaskAfterCompletion(run, item);
          if (pauseRunAtSafePoint(run)) return;
          continue;
        }

        const city = cityById(item.cityId) || cityByAnyName(item.cityName);

        if (!city) {
          advanceVisibleRun(run, {
            success: false,
            uncertain: false,
            venue: "-",
            message: currentLanguage === "en"
              ? "City not recognised."
              : "Cidade não reconhecida."
          });
          await autoCleanTaskAfterCompletion(run, item);
          if (pauseRunAtSafePoint(run)) return;
          continue;
        }

        setVisibleRunStatus(
          run,
          `${progress} · ${currentLanguage === "en" ? "opening hidden invitation page…" : "abrindo página oculta de convites…"}`
        );

        await navigateFrame(`Artist/InviteArtist/${item.artistId}`);

        if (!hiddenRunStillExists(run)) return;

        if (!currentFrameHasDate(item.date)) {
          if (await handleUnavailableFrameDate(run, item)) return;
          if (pauseRunAtSafePoint(run)) return;
          continue;
        }

        const artistInfo = await frameCommand("getArtistInfo");
        if (!hiddenRunStillExists(run)) return;

        if (
          (!item.artistName || /^Artist\s+\d+$/i.test(item.artistName) || item.artistName === "Invite Artist") &&
          artistInfo?.artistName
        ) {
          item.artistName = artistInfo.artistName;
        }

        const fixedCompany = String(item.companyName || "").trim();
        const frozenNetworks = Object.prototype.hasOwnProperty.call(item, "networkNames")
          ? item.networkNames
          : undefined;

        const candidates = findVenueCandidates(
          artistInfo?.venues || [],
          city,
          fixedCompany,
          frozenNetworks
        );

        if (!candidates.length) {
          advanceVisibleRun(run, {
            success: false,
            uncertain: false,
            venue: "-",
            message: fixedCompany
              ? (currentLanguage === "en"
                  ? `No ${fixedCompany} venue was found in ${city.name}.`
                  : `Nenhum local da rede ${fixedCompany} foi encontrado em ${city.name}.`)
              : (currentLanguage === "en"
                  ? "No venue matches the networks saved in this batch for this city."
                  : "Nenhum local corresponde às redes guardadas neste lote para esta cidade.")
          });
          await autoCleanTaskAfterCompletion(run, item);
          if (pauseRunAtSafePoint(run)) return;
          continue;
        }

        let finalResult = null;
        let unavailableAfterVenue = false;

        for (let candidateIndex = 0; candidateIndex < candidates.length; candidateIndex++) {
          if (!hiddenRunStillExists(run)) return;

          const candidate = candidates[candidateIndex];

          run.currentVenue = {
            id: candidate.id,
            name: candidate.name
          };
          run.candidateIndex = candidateIndex;
          run.candidateCount = candidates.length;
          run.updatedAt = new Date().toISOString();
          saveVisibleRun(run);

          setVisibleRunStatus(
            run,
            `${progress} · ${currentLanguage === "en" ? "selecting" : "selecionando"} ${candidate.name}…`
          );

          await frameCommand(
            "selectVenue",
            { venueId: candidate.id },
            25000
          );

          if (!hiddenRunStillExists(run)) return;

          // Venue postback can rebuild the form, so verify the requested date
          // again before submitting anything.
          if (!currentFrameHasDate(item.date)) {
            if (await handleUnavailableFrameDate(run, item)) return;
            unavailableAfterVenue = true;
            break;
          }

          const fame = await frameCommand("getFame");
          if (!hiddenRunStillExists(run)) return;

          const ticketPrice =
            item.ticketPrice !== null &&
            item.ticketPrice !== undefined &&
            item.ticketPrice !== ""
              ? Number(item.ticketPrice)
              : priceForFame(fame);

          run.currentTicketPrice = ticketPrice;
          saveVisibleRun(run);

          setVisibleRunStatus(
            run,
            `${progress} · ${currentLanguage === "en" ? "choosing date and time…" : "escolhendo data e hora…"}`
          );

          const prepared = await hiddenPrepareDateAndTime(item, candidate.id, 25000);
          if (!hiddenRunStillExists(run)) return;

          if (!prepared.ok) {
            finalResult = {
              success: false,
              uncertain: false,
              venue: candidate.name,
              message:
                currentLanguage === "en"
                  ? `Not sent: the invite form would not keep the ${prepared.what === "venue" ? "venue" : prepared.what === "time" ? "time" : "date"} selected. Nothing was submitted.`
                  : `Não enviado: o formulário não manteve ${prepared.what === "venue" ? "o local" : prepared.what === "time" ? "a hora" : "a data"} selecionado(a). Nada foi enviado.`
            };
            break;
          }

          setVisibleRunStatus(
            run,
            `${progress} · ${currentLanguage === "en" ? "sending invitation…" : "enviando convite…"}`
          );

          await hiddenSubmitInvite(
            {
              date: item.date,
              time: item.time,
              rider: item.rider,
              ticketPrice,
              artistCut: item.artistCut
            },
            25000
          );

          if (!hiddenRunStillExists(run)) return;

          // Popmundo may render the result notification slightly after the
          // postback completes, so poll instead of checking only once.
          const result = await waitForFrameResult(15000, 250);

          if (!result?.found) {
            setVisibleRunStatus(
              run,
              `${progress} · ${
                currentLanguage === "en"
                  ? "checking Invitations page…"
                  : "verificando a página de convites…"
              }`
            );

            const verified =
              await verifyInvitationOnArtistPage(
                {
                  artistId: item.artistId,
                  date: item.date,
                  time: item.time,
                  cityId: item.cityId,
                  cityName: item.cityName,
                  venueName: candidate.name
                },
                4,
                2000
              );

            if (verified?.found) {
              finalResult = {
                success: true,
                uncertain: false,
                venue:
                  verified.venue ||
                  candidate.name,
                message:
                  currentLanguage === "en"
                    ? "Invitation sent. Success confirmed on the artist's Invitations page."
                    : "Convite enviado. Sucesso confirmado na página de convites do artista."
              };
              break;
            }

            finalResult = {
              success: false,
              uncertain: false,
              venue: candidate.name,
              message:
                currentLanguage === "en"
                  ? "FAILED: no confirmation message was detected and the invitation was not found on the artist's Invitations page after secondary verification. No other venue was tried to avoid a possible duplicate."
                  : "FALHA: nenhuma mensagem de confirmação foi detectada e o convite não foi encontrado na página de convites do artista após a verificação secundária. Nenhum outro local foi tentado para evitar um possível duplicado."
            };
            break;
          }

          if (result.success) {
            finalResult = {
              success: true,
              uncertain: false,
              venue: candidate.name,
              message: result.message || (
                currentLanguage === "en"
                  ? "Invitation sent."
                  : "Convite enviado."
              )
            };
            break;
          }

          finalResult = {
            success: false,
            uncertain: false,
            venue: candidate.name,
            message: result.message || (
              currentLanguage === "en"
                ? "Popmundo rejected the invitation."
                : "O Popmundo recusou o convite."
            )
          };

          if (candidateIndex < candidates.length - 1) {
            setVisibleRunStatus(
              run,
              `${progress} · ${currentLanguage === "en" ? "trying another venue…" : "tentando outro local…"}`
            );

            // Reload a clean hidden artist form before trying a different venue.
            await navigateFrame(`Artist/InviteArtist/${item.artistId}`);
            if (!hiddenRunStillExists(run)) return;
          }
        }

        if (unavailableAfterVenue) {
          if (pauseRunAtSafePoint(run)) return;
          continue;
        }

        advanceVisibleRun(
          run,
          finalResult || {
            success: false,
            uncertain: false,
            venue: run.currentVenue?.name || "-",
            message: currentLanguage === "en"
              ? "The invitation could not be processed."
              : "Não foi possível processar o convite."
          }
        );

        await autoCleanTaskAfterCompletion(run, item);
        renderReport();
        updateQueuePauseButton();
        updateQueueDock();

        // A requested pause takes effect only after the current invitation has
        // been fully recorded, preventing duplicate sends on Continue.
        if (pauseRunAtSafePoint(run)) return;

        if (run.index < run.items.length) {
          let remaining = getRandomInviteDelayMs();

          while (remaining > 0) {
            if (!hiddenRunStillExists(run)) return;
            if (pauseRunAtSafePoint(run)) return;

            const slice = Math.min(100, remaining);
            await sleep(slice);
            remaining -= slice;
          }
        }
      }
    } catch (error) {
      const current = readVisibleRun();

      if (
        stopRequested ||
        hardStopMatchesRun(run) ||
        !current ||
        current.stopped ||
        current.stopRequested
      ) {
        return;
      }

      const activeRun = current && String(current.id) === String(run.id)
        ? current
        : run;

      if (activeRun?.items?.[activeRun.index]) {
        const erroredItem = activeRun.items[activeRun.index];
        advanceVisibleRun(activeRun, {
          success: false,
          uncertain: false,
          venue: activeRun.currentVenue?.name || "-",
          message: error?.message || String(error)
        });

        await autoCleanTaskAfterCompletion(activeRun, erroredItem, { preserveStatus: true });

        setVisibleRunStatus(
          activeRun,
          `${currentLanguage === "en" ? "Error" : "Erro"}: ${error?.message || error}`
        );

        if (pauseRunAtSafePoint(activeRun)) return;

        trackedRunTimeout(
          resumeVisibleRun,
          getRandomInviteDelayMs()
        );
      } else {
        storageRemove(KEYS.visibleRun);
    if (typeof syncQuickStopButton === "function") syncQuickStopButton();
      }
    } finally {
      visibleRunLock = false;
    }
  };


  // Older versions of this file registered some Start/Pause handlers before
  // the v5 overrides were defined. Capture-phase guards make sure only the
  // current v5.1 functions run, preventing legacy visible-page senders from
  // firing underneath the hidden-frame sender.
  function bindCurrentAction(selector, action) {
    const element = $(selector);
    if (!element) return;

    element.addEventListener(
      "click",
      event => {
        event.preventDefault();
        event.stopImmediatePropagation();
        action();
      },
      true
    );
  }

  bindCurrentAction("#pmui-quick-start", () => runQuick());
  bindCurrentAction("#pmui-queue-start", () => runQueue());
  bindCurrentAction("#pmui-queue-pause", () => pauseOrContinueQueue());
  bindCurrentAction("#pmui-dock-start", () => runQueue());
  bindCurrentAction("#pmui-dock-pause", () => pauseOrContinueQueue());



  buildYearOptions();

  autoDetectAndSaveVenuePrefixes({ onlyWhenEmpty: true, allowNonPipeFallback: true, showFeedback: false });

  $("#pmui-prefix-text").value =
    storageGetRaw(
      KEYS.prefixText
    ) ??
    DEFAULT_PREFIXES.join(
      ", "
    );

  $("#pmui-rider-override").value =
    storageGetRaw(
      KEYS.riderOverride
    ) ||
    "";

  $("#pmui-artist-cut-override").value =
    storageGetRaw(
      KEYS.artistCutOverride
    ) ||
    "";

  $("#pmui-ticket-override").value =
    storageGetRaw(
      KEYS.ticketOverride
    ) ||
    "";

  $("#pmui-quick-text").value =
    storageGetRaw(
      KEYS.quickText
    ) ||
    "";

  $("#pmui-quick-artist").value =
    storageGetRaw(
      KEYS.quickArtist
    ) ||
    "";

  $("#pmui-google-sheet-url").value =
    storageGetRaw(
      KEYS.googleSheetUrl
    ) ||
    "";

  buildPrefixes();
  populateProfileNetworkOptions();
  populateQuickSavedRoutes();
  applySelectedSavedRoute(false);
  renderSavedRoutes();
  renderQueue();
  renderReport();
  renderImportPreview();
  updateImportControls();

  showTab(
    [
      "quick",
      "import",
      "queue",
      "logs",
      "settings"
    ].includes(
      storageGetRaw(
        KEYS.tab
      )
    )
      ? storageGetRaw(
          KEYS.tab
        )
      : "quick"
  );

  function resolveTargetArtistIdForNav() {
    const pageArtistId = currentArtistId();
    if (pageArtistId) return pageArtistId;
    const logoId = Number(((document.querySelector(".entityLogo .idHolder") || {}).textContent || "").replace(/\D/g, "") || 0);
    if (logoId) return logoId;
    const fromInput = parseArtistId($("#pmui-quick-artist")?.value || "");
    if (fromInput) return fromInput;
    const profileArtist = Number(selectedQuickProfile()?.artistId || 0);
    if (profileArtist) return profileArtist;
    const savedProfileArtist = Number((tourProfiles || []).find(p => Number(p?.artistId || 0) > 0)?.artistId || 0);
    if (savedProfileArtist) return savedProfileArtist;
    const queueArtist = Number((tourQueue || []).find(t => Number(t?.artistId || 0) > 0)?.artistId || 0);
    if (queueArtist) return queueArtist;
    const pageArtistLink = [...document.querySelectorAll('a[href*="/World/Popmundo.aspx/Artist/"]')]
      .map(a => Number((a.getAttribute("href") || "").match(/\/Artist\/(?:[^/]+\/)?(\d+)(?:[/?#]|$)/i)?.[1] || 0))
      .find(id => id > 0);
    if (pageArtistLink) return pageArtistLink;
    try {
      const last = String(JSON.parse(storageGetRaw("lastArtist") || "null") || "").replace(/\D/g, "");
      if (last) return Number(last);
    } catch (_) {}
    return 0;
  }

  function syncQuickStopButton() {
    const btn = $("#pmui-quick-stop");
    if (!btn) return;
    const run = readVisibleRun();
    const activeQuick = Boolean(!stopRequested && run && run.active && run.mode === "QUICK");
    btn.disabled = !activeQuick;
    btn.title = activeQuick
      ? (currentLanguage === "en" ? "Stop sending" : "Parar envio")
      : (currentLanguage === "en"
        ? "Locked: unlocked only while Send Now is running."
        : "Bloqueado: liberado apenas enquanto Enviar agora estiver em andamento.");
  }

  function syncStartButtonsAvailability() {
    ["#pmui-quick-start", "#pmui-queue-start"].forEach(sel => {
      const btn = $(sel);
      if (!btn) return;
      btn.disabled = false;
      btn.removeAttribute("title");
    });
    syncQuickStopButton();
  }

  function updatePageNotice(explicitTab) {
    const box = $("#pmui-page-notice");
    const txt = $("#pmui-page-notice-text");
    const btnGo = $("#pmui-page-notice-go");
    const btnWrap = btnGo?.parentElement || null;
    const btnTxt = $("#pmui-page-notice-btn-text");
    syncStartButtonsAvailability();
    if (!box || !txt || !btnTxt) return;

    const activeTab = explicitTab || storageGetRaw(KEYS.tab) || "quick";

    if (activeTab === "settings") {
      box.style.display = "flex";
      if (btnWrap) btnWrap.style.display = "none";
      else if (btnGo) btnGo.style.display = "none";
      txt.innerHTML = currentLanguage === "en"
        ? "<strong>Notice:</strong> In this tab you first need to detect the club network(s). Then in <strong>Band Profiles</strong> register all bands, and finally in <strong>Tour Routes</strong> register the routes that will be used."
        : "<strong>Atenção:</strong> Nessa aba você precisa primeiro detectar a(s) rede(s) de clubes. Depois em <strong>Perfis das bandas</strong> cadastrar todas as bandas e por último em <strong>Rotas de turnês</strong> cadastrar as rotas que serão usadas.";
      return;
    }

    if (activeTab === "quick" || activeTab === "import") {
      box.style.display = "flex";
      if (btnWrap) btnWrap.style.display = "none";
      else if (btnGo) btnGo.style.display = "none";
      txt.textContent = currentLanguage === "en"
        ? "In this tab you choose the registered artist and route, then go to the Paste or Review the Route panel to check it and click Add to Queue, which sends it to the Queue tab."
        : "Nessa aba você escolhe o artista cadastrado e a rota, e vá na janela Cole ou revise a rota para conferir e depois clicar em Adicionar à fila. Que será enviado para a aba Fila.";
      return;
    }

    if (activeTab === "queue") {
      box.style.display = "flex";
      if (btnWrap) btnWrap.style.display = "none";
      else if (btnGo) btnGo.style.display = "none";
      txt.textContent = currentLanguage === "en"
        ? "You can start band invitations manually one by one, or in Queue Controls click Start to send for all bands at once."
        : "Você pode iniciar manualmente o convite das bandas de forma individual, ou no controle da fila clicar em Iniciar e mandar para todas as bandas de uma vez só.";
      return;
    }

    box.style.display = "none";
  }

  $("#pmui-page-notice-go")?.addEventListener("click", () => {
    const inviteLink = [...document.querySelectorAll('a[href*="/World/Popmundo.aspx/Artist/InviteArtist/"]')]
      .find(link => /\/Artist\/InviteArtist\/\d+/i.test(link.getAttribute("href") || link.href || ""));
    if (inviteLink?.href) {
      location.href = inviteLink.href;
      return;
    }
    const artistId = resolveTargetArtistIdForNav();
    if (artistId) {
      location.href = `/World/Popmundo.aspx/Artist/InviteArtist/${artistId}`;
      return;
    }
    const txt = $("#pmui-page-notice-text");
    if (txt) {
      txt.innerHTML = currentLanguage === "en"
        ? "Could not detect a band ID on this page. Open your band's page and click <strong>Invite Artist</strong>."
        : "Não foi possível detectar o ID da banda nesta página. Abra a página da sua banda e clique em <strong>Enviar convite</strong>.";
    }
  });

  function cleanupModuleDomAndListeners() {
    clearRunTimeouts();
    stopRequested = true;
    queueRunning = false;
    importRunning = false;
    try { iframe?.contentWindow?.stop?.(); } catch (_) {}
    window.removeEventListener("message", onParentMessage);
    window.removeEventListener(HARD_STOP_EVENT, applyHardStopLocally);
    window.removeEventListener("storage", onStorageHardStop);
    if (gmHardStopListenerId != null && typeof GM_removeValueChangeListener === "function") {
      try { GM_removeValueChangeListener(gmHardStopListenerId); } catch (_) {}
    }
    panel?.remove();
    queueDock?.remove();
    iframe?.remove();
    style?.remove();
  }

  function fecharPainelPeloUtils() {
    cleanupModuleDomAndListeners();
    if (typeof onFecharCallback === "function") {
      onFecharCallback();
    }
  }

  setLangHandler = lang => {
    setLanguage(lang === "en" ? "en" : "pt");
  };

  refreshBackupUiHandler = () => {
    const newProfiles = readJson(KEYS.tourProfiles, []);
    tourProfiles = (Array.isArray(newProfiles) ? newProfiles : []).map(normalizeProfile);
    const newSources = readJson(KEYS.profileSources, []);
    profileSources = Array.isArray(newSources) ? newSources : [];
    const newRoutes = readJson(KEYS.savedRoutes, []);
    savedRoutes = (Array.isArray(newRoutes) ? newRoutes : []).map(normalizeSavedRoute).filter(r => r.name && r.entries.length);
    const newQueue = readJson(KEYS.queue, []);
    tourQueue = Array.isArray(newQueue) ? newQueue : [];
    renderProfiles();
    populateQuickProfiles();
    renderSavedRoutes();
    populateQuickSavedRoutes();
    renderQueue();
    updateQueueDock();
  };

  activeCleanup = cleanupModuleDomAndListeners;

  setHidden(false);
  applyLanguage();
  updateQueuePauseButton();

  {
    updateQueueDock();

    const startupRun = readVisibleRun();

    if (startupRun?.active && hardStopMatchesRun(startupRun)) {
      storageRemove(KEYS.visibleRun);
    if (typeof syncQuickStopButton === "function") syncQuickStopButton();
    } else if (startupRun?.active) {
      trackedRunTimeout(
        resumeVisibleRun,
        250
      );
    }
  }

    const controlador = {
      elemento: panel,
      desmontar
    };
    instanciaAtiva = controlador;
    return controlador;
  }

  return {
    id: ID_MODULO,
    get nome() {
      return tUtils('Cia - Convites para Bandas', 'Corp - Band Invitations');
    },
    get descricao() {
      return tUtils(
        'Crie Perfis das bandas, salve Rotas de turnês, crie as rotas das bandas e envie convites individualmente ou em lotes automaticamente.',
        'Create band Profiles, save tour Routes, build band routes, and automatically send invitations individually or in batches.'
      );
    },
    corDestaque: '#38bdf8',
    montar,
    desmontar,
    setIdioma(novoIdioma) {
      if (typeof setLangHandler === 'function') {
        setLangHandler(novoIdioma);
      }
    },
    exportBackup() {
      return {
        tourProfiles: readJson(KEYS.tourProfiles, []),
        profileSources: readJson(KEYS.profileSources, []),
        selectedProfile: storageGetRaw(KEYS.selectedProfile, ''),
        savedRoutes: readJson(KEYS.savedRoutes, []),
        selectedSavedRoute: storageGetRaw(KEYS.selectedSavedRoute, ''),
        prefixText: storageGetRaw(KEYS.prefixText, ''),
        prefixState: storageGetRaw(KEYS.prefixState, ''),
        queue: readJson(KEYS.queue, []),
        queueSavedAt: storageGetRaw(KEYS.queueSavedAt, '')
      };
    },
    importBackup(data) {
      if (!data || typeof data !== 'object') return false;
      if (Array.isArray(data.tourProfiles)) writeJson(KEYS.tourProfiles, data.tourProfiles);
      if (Array.isArray(data.profileSources)) writeJson(KEYS.profileSources, data.profileSources);
      if (typeof data.selectedProfile === 'string') storageSetRaw(KEYS.selectedProfile, data.selectedProfile);
      if (Array.isArray(data.savedRoutes)) writeJson(KEYS.savedRoutes, data.savedRoutes);
      if (typeof data.selectedSavedRoute === 'string') storageSetRaw(KEYS.selectedSavedRoute, data.selectedSavedRoute);
      if (typeof data.prefixText === 'string') storageSetRaw(KEYS.prefixText, data.prefixText);
      if (typeof data.prefixState === 'string') storageSetRaw(KEYS.prefixState, data.prefixState);
      if (Array.isArray(data.queue)) writeJson(KEYS.queue, data.queue);
      if (data.queueSavedAt !== undefined && data.queueSavedAt !== null) {
        storageSetRaw(KEYS.queueSavedAt, String(data.queueSavedAt));
      }
      if (typeof refreshBackupUiHandler === 'function') {
        refreshBackupUiHandler();
      }
      return true;
    }
  };
}
