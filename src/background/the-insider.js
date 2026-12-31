import { lerModoVisualModulo } from '../core/storage.js';
import { tUtils, fmtUtils } from '../core/i18n.js';

// =========================================================================
// MÓDULO ISOLADO 15: The Insider (Social -> The Insider)
// Ativo no visual "Adaptada": separa os artigos em balões individuais,
// destaca Editoriais com cor própria (inclusive após "Mostrar artigos mais
// antigos") e estiliza as janelas laterais (Filtro de artigos / Sua assinatura).
// Sem requisições extras.
// =========================================================================
export const ModuloTheInsider = (() => {
    const STYLE_ID = 'pm-ti-styles';
    const FEED_WRAP_ID = 'pm-ti-feed-wrap';
    const FLAG_PROCESSED = 'pmTiProcessed';

    const SVG_MAP = {
        jornal: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2Zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2"/><path d="M18 14h-8"/><path d="M15 18h-5"/><path d="M10 6h8v4h-8V6Z"/></svg>',
        revista: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 4h7a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H2z"/><path d="M22 4h-7a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h8z"/><line x1="5" y1="9" x2="9" y2="9"/><line x1="5" y1="13" x2="9" y2="13"/><line x1="15" y1="9" x2="19" y2="9"/><line x1="15" y1="13" x2="19" y2="13"/></svg>',
        editorial: '<svg viewBox="0 0 24 24" width="11" height="11" fill="currentColor" aria-hidden="true"><path d="M12 2.5l2.93 5.94 6.56.95-4.74 4.62 1.12 6.53L12 17.45l-5.87 3.09 1.12-6.53L2.51 9.39l6.56-.95L12 2.5z"/></svg>',
        autor: '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>',
        mais: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>',
        cidade: '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 10c0 6-9 12-9 12s-9-6-9-12a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>',
        idioma: '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>',
        tipo: '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg>',
        quadrinhos: '<svg viewBox="0 0 24 24" width="10" height="10" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="12" y1="3" x2="12" y2="21"/><line x1="3" y1="12" x2="21" y2="12"/></svg>',
        calendario: '<svg viewBox="0 0 24 24" width="10" height="10" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>',
        arquivo: '<svg viewBox="0 0 24 24" width="10" height="10" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="4" width="20" height="5" rx="1"/><path d="M4 9v10a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9"/><path d="M10 13h4"/></svg>',
        info: '<svg viewBox="0 0 24 24" width="10" height="10" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>'
    };

    let feedObserver = null;
    let rafAgendado = false;

    function limparTexto(str) {
        return String(str || '').replace(/\s+/g, ' ').trim();
    }

    function injetarEstilos() {
        if (document.getElementById(STYLE_ID)) return;
        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = `
            body.pm-utils-modo-adaptado .pm-ti-orig-hidden {
                display: none !important;
            }
            body.pm-utils-modo-adaptado .pm-ti-orig-hr {
                border: 0 !important;
                height: 1px !important;
                background: #dbe1e6 !important;
                margin: 12px 0 10px 0 !important;
            }
            #${FEED_WRAP_ID} {
                box-sizing: border-box;
                padding: 4px 2px 6px 2px;
                color: #1f2937;
            }
            #${FEED_WRAP_ID} * {
                box-sizing: border-box;
            }
            #${FEED_WRAP_ID} .pm-ti-topbar {
                display: flex;
                align-items: center;
                justify-content: space-between;
                flex-wrap: wrap;
                gap: 6px;
                margin-bottom: 10px;
                padding-bottom: 8px;
                border-bottom: 1px solid #e2e8f0;
            }
            #${FEED_WRAP_ID} .pm-ti-brand {
                display: inline-flex;
                align-items: center;
                gap: 6px;
                font-size: 12px;
                font-weight: 700;
                color: #334155;
                letter-spacing: 0.2px;
            }
            #${FEED_WRAP_ID} .pm-ti-brand svg {
                color: #5e7482;
                flex-shrink: 0;
            }
            #${FEED_WRAP_ID} .pm-ti-pills {
                display: flex;
                align-items: center;
                flex-wrap: wrap;
                gap: 5px;
            }
            #${FEED_WRAP_ID} .pm-ti-pill {
                display: inline-flex;
                align-items: center;
                gap: 4px;
                padding: 2px 8px;
                border-radius: 999px;
                background: #eef2f5;
                border: 1px solid #cfd6dc;
                color: #334155;
                font-size: 10px;
                font-weight: 600;
            }
            #${FEED_WRAP_ID} .pm-ti-pill.is-editorial {
                background: #f9eed2;
                border-color: #dec17c;
                color: #7c4d0e;
            }
            #${FEED_WRAP_ID} .pm-ti-grid {
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 10px;
                align-items: stretch;
            }
            @media (max-width: 600px) {
                #${FEED_WRAP_ID} .pm-ti-grid {
                    grid-template-columns: 1fr;
                }
            }
            #${FEED_WRAP_ID} .pm-ti-card {
                background: #ffffff;
                border: 1px solid #c5cdd2;
                border-top: 3px solid #6b7f8c;
                border-radius: 8px;
                padding: 10px 12px;
                box-shadow: 0 1px 3px rgba(15, 23, 42, 0.05);
                display: flex;
                flex-direction: column;
                gap: 7px;
                min-width: 0;
                transition: border-color 0.15s ease, box-shadow 0.15s ease, transform 0.15s ease;
            }
            #${FEED_WRAP_ID} .pm-ti-card:hover {
                border-color: #9aa7b2;
                border-top-color: #4f6472;
                box-shadow: 0 4px 10px rgba(15, 23, 42, 0.08);
            }
            #${FEED_WRAP_ID} .pm-ti-card.is-editorial {
                background: linear-gradient(180deg, #fffdf5 0%, #fbf4df 100%);
                border: 1px solid #dec17c;
                border-top: 3px solid #c28522;
                box-shadow: 0 1px 4px rgba(161, 107, 25, 0.08);
            }
            #${FEED_WRAP_ID} .pm-ti-card.is-editorial:hover {
                border-color: #cfa64c;
                border-top-color: #a66e14;
                box-shadow: 0 4px 12px rgba(161, 107, 25, 0.15);
            }
            #${FEED_WRAP_ID} .pm-ti-card-badges {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 6px;
            }
            #${FEED_WRAP_ID} .pm-ti-editorial-badge {
                display: inline-flex;
                align-items: center;
                gap: 4px;
                padding: 1px 7px;
                border-radius: 999px;
                background: #f5e5bd;
                border: 1px solid #d9b86c;
                color: #7c4d0e;
                font-size: 9.5px;
                font-weight: 700;
                text-transform: uppercase;
                letter-spacing: 0.35px;
            }
            #${FEED_WRAP_ID} .pm-ti-card-head {
                display: flex;
                flex-direction: column;
                gap: 3px;
                min-width: 0;
            }
            #${FEED_WRAP_ID} .pm-ti-card-title {
                display: flex;
                align-items: flex-start;
                gap: 6px;
                margin: 0 !important;
                padding: 0 !important;
                text-indent: 0 !important;
                font-size: 12.5px;
                font-weight: 700;
                line-height: 1.3;
                word-break: break-word;
            }
            #${FEED_WRAP_ID} .pm-ti-title-ico {
                display: inline-flex;
                align-items: center;
                margin-top: 2px;
                color: #5e7482;
                flex-shrink: 0;
            }
            #${FEED_WRAP_ID} .pm-ti-card.is-editorial .pm-ti-title-ico {
                color: #8f540c;
            }
            #${FEED_WRAP_ID} .pm-ti-card-title a {
                color: #1e293b;
                text-decoration: none;
            }
            #${FEED_WRAP_ID} .pm-ti-card-title a:hover {
                color: #2c5d83;
                text-decoration: underline;
            }
            #${FEED_WRAP_ID} .pm-ti-card.is-editorial .pm-ti-card-title a {
                color: #6b3f08;
            }
            #${FEED_WRAP_ID} .pm-ti-card.is-editorial .pm-ti-card-title a:hover {
                color: #8f540c;
            }
            #${FEED_WRAP_ID} .pm-ti-card-author {
                display: inline-flex;
                align-items: center;
                gap: 4px;
                font-size: 10.5px;
                font-style: italic;
                color: #526071;
                line-height: 1.25;
            }
            #${FEED_WRAP_ID} .pm-ti-card-author svg {
                opacity: 0.72;
                flex-shrink: 0;
            }
            #${FEED_WRAP_ID} .pm-ti-card.is-editorial .pm-ti-card-author {
                color: #7c5c29;
            }
            #${FEED_WRAP_ID} .pm-ti-card-media {
                display: flex;
                align-items: center;
                justify-content: center;
                padding: 4px;
                border-radius: 6px;
                background: #f8fafc;
                border: 1px solid #e2e8f0;
                overflow: hidden;
            }
            #${FEED_WRAP_ID} .pm-ti-card.is-editorial .pm-ti-card-media {
                background: #fffaf0;
                border-color: #ead8ac;
            }
            #${FEED_WRAP_ID} .pm-ti-card-media img {
                max-width: 100%;
                max-height: 130px;
                width: auto;
                height: auto;
                object-fit: contain;
                border-radius: 4px;
                display: block;
            }
            #${FEED_WRAP_ID}.is-comics .pm-ti-card-media img {
                max-height: 460px;
            }
            #${FEED_WRAP_ID} .pm-ti-card-preface {
                font-size: 11px;
                line-height: 1.45;
                color: #334155;
                margin-top: 0;
                padding-top: 2px;
                word-break: break-word;
            }
            #${FEED_WRAP_ID} .pm-ti-card.is-editorial .pm-ti-card-preface {
                color: #4a3a1e;
            }

            /* Link "Mostrar artigos mais antigos" */
            body.pm-utils-modo-adaptado .pm-ti-more-wrap {
                text-align: center !important;
                margin: 4px 0 2px 0 !important;
                padding: 2px 0 !important;
            }
            body.pm-utils-modo-adaptado a.pm-ti-more-link,
            body.pm-utils-modo-adaptado input.pm-ti-more-link,
            body.pm-utils-modo-adaptado button.pm-ti-more-link {
                display: flex !important;
                width: fit-content !important;
                margin: 4px auto !important;
                align-items: center !important;
                justify-content: center !important;
                gap: 5px !important;
                padding: 5px 14px !important;
                border-radius: 999px !important;
                border: 1px solid #c5cdd2 !important;
                background: #f7f8f9 !important;
                color: #2c5d83 !important;
                font-size: 11px !important;
                font-weight: 600 !important;
                text-decoration: none !important;
                cursor: pointer !important;
                box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04) !important;
                transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease !important;
            }
            body.pm-utils-modo-adaptado a.pm-ti-more-link:hover,
            body.pm-utils-modo-adaptado input.pm-ti-more-link:hover,
            body.pm-utils-modo-adaptado button.pm-ti-more-link:hover {
                background: #eef2f5 !important;
                border-color: #94a3b8 !important;
                color: #1e3a5f !important;
                text-decoration: none !important;
            }
            .pm-ti-more-ico {
                display: none;
            }
            body.pm-utils-modo-adaptado .pm-ti-more-ico {
                display: inline-flex;
                align-items: center;
                pointer-events: none;
            }

            /* Janelas laterais (#ppm-sidemenu): Filtro de artigos & Sua assinatura */
            body.pm-utils-modo-adaptado #ppm-sidemenu .box.pm-ti-side-filter {
                padding-bottom: 10px !important;
            }
            body.pm-utils-modo-adaptado #ppm-sidemenu .box.pm-ti-side-filter p,
            body.pm-utils-modo-adaptado #ppm-sidemenu .box.pm-ti-side-filter div:not(.pm-ti-ignore) {
                line-height: 1.4;
            }
            body.pm-utils-modo-adaptado #ppm-sidemenu .box.pm-ti-side-filter strong,
            body.pm-utils-modo-adaptado #ppm-sidemenu .box.pm-ti-side-filter b,
            body.pm-utils-modo-adaptado #ppm-sidemenu .box.pm-ti-side-filter label {
                display: inline-flex;
                align-items: center;
                gap: 4px;
                font-size: 10.5px;
                font-weight: 700;
                color: #334155;
                margin-bottom: 3px;
            }
            body.pm-utils-modo-adaptado #ppm-sidemenu .box.pm-ti-side-filter select {
                width: 100% !important;
                box-sizing: border-box !important;
                padding: 4px 7px !important;
                margin: 2px 0 8px 0 !important;
                border: 1px solid #c5cdd2 !important;
                border-radius: 6px !important;
                background: #ffffff !important;
                color: #1e293b !important;
                font-size: 11px !important;
                outline: none !important;
                box-shadow: 0 1px 2px rgba(0, 0, 0, 0.03) !important;
            }
            body.pm-utils-modo-adaptado #ppm-sidemenu .box.pm-ti-side-filter select:focus {
                border-color: #64748b !important;
            }
            body.pm-utils-modo-adaptado #ppm-sidemenu .box.pm-ti-side-filter hr,
            body.pm-utils-modo-adaptado #ppm-sidemenu .box.pm-ti-side-sub hr {
                border: 0 !important;
                height: 1px !important;
                background: #e2e8f0 !important;
                margin: 8px 0 !important;
            }
            body.pm-utils-modo-adaptado #ppm-sidemenu .box.pm-ti-side-filter .pm-ti-btn-wrap {
                margin: 4px 0 0 0 !important;
                padding: 0 !important;
                float: none !important;
                width: 100% !important;
                text-align: center !important;
                box-sizing: border-box !important;
            }
            body.pm-utils-modo-adaptado #ppm-sidemenu .box.pm-ti-side-filter input[type="submit"],
            body.pm-utils-modo-adaptado #ppm-sidemenu .box.pm-ti-side-filter input[type="button"],
            body.pm-utils-modo-adaptado #ppm-sidemenu .box.pm-ti-side-filter button {
                display: block !important;
                float: none !important;
                position: static !important;
                width: 100% !important;
                max-width: 100% !important;
                margin: 4px 0 0 0 !important;
                padding: 5px 12px !important;
                box-sizing: border-box !important;
                border-radius: 6px !important;
                border: 1px solid #4c5f6b !important;
                background: #5e7482 !important;
                color: #ffffff !important;
                font-size: 11px !important;
                font-weight: 600 !important;
                cursor: pointer !important;
                text-shadow: none !important;
                box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08) !important;
                transition: background 0.15s ease !important;
            }
            body.pm-utils-modo-adaptado #ppm-sidemenu .box.pm-ti-side-filter input[type="submit"]:hover,
            body.pm-utils-modo-adaptado #ppm-sidemenu .box.pm-ti-side-filter input[type="button"]:hover,
            body.pm-utils-modo-adaptado #ppm-sidemenu .box.pm-ti-side-filter button:hover {
                background: #4d616e !important;
            }

            .pm-ti-field-ico {
                display: none;
            }
            body.pm-utils-modo-adaptado .pm-ti-field-ico {
                display: inline-flex;
                align-items: center;
                color: #5e7482;
                flex-shrink: 0;
            }

            body.pm-utils-modo-adaptado #ppm-sidemenu .box.pm-ti-side-sub {
                padding-bottom: 10px !important;
            }
            body.pm-utils-modo-adaptado #ppm-sidemenu .box.pm-ti-side-sub .pm-ti-sub-desc {
                background: #f7f8f9;
                border: 1px solid #dbe1e6;
                border-radius: 6px;
                padding: 6px 8px;
                font-size: 11px;
                color: #475569;
                line-height: 1.35;
                margin-bottom: 6px;
            }
            body.pm-utils-modo-adaptado #ppm-sidemenu .box.pm-ti-side-sub .pm-ti-sub-action-row {
                display: flex !important;
                align-items: center !important;
                justify-content: center !important;
                gap: 5px !important;
                width: 100% !important;
                margin: 0 !important;
                padding: 6px 8px !important;
                float: none !important;
                text-align: center !important;
                text-indent: 0 !important;
                border-radius: 6px !important;
                background: #eef2f5 !important;
                border: 1px solid #c5cdd2 !important;
                box-sizing: border-box !important;
                transition: background 0.15s ease, border-color 0.15s ease !important;
            }
            body.pm-utils-modo-adaptado #ppm-sidemenu .box.pm-ti-side-sub .pm-ti-sub-action-row:hover {
                background: #e3e9ee !important;
                border-color: #9aa7b2 !important;
            }
            body.pm-utils-modo-adaptado #ppm-sidemenu .box.pm-ti-side-sub .pm-ti-sub-action-row a {
                display: inline-flex !important;
                align-items: center !important;
                gap: 4px !important;
                float: none !important;
                margin: 0 !important;
                padding: 0 !important;
                text-indent: 0 !important;
                white-space: nowrap !important;
                color: #2c5d83 !important;
                font-size: 10px !important;
                font-weight: 600 !important;
                line-height: 1.2 !important;
                text-decoration: none !important;
            }
            body.pm-utils-modo-adaptado #ppm-sidemenu .box.pm-ti-side-sub .pm-ti-sub-action-row img {
                flex-shrink: 0 !important;
                vertical-align: middle !important;
                margin: 0 !important;
            }
            body.pm-utils-modo-adaptado #ppm-sidemenu .box.pm-ti-side-sub a.pm-ti-sub-cta {
                display: inline-flex !important;
                align-items: center !important;
                justify-content: center !important;
                gap: 4px !important;
                width: 100% !important;
                padding: 6px 8px !important;
                margin: 0 !important;
                float: none !important;
                text-indent: 0 !important;
                white-space: nowrap !important;
                border-radius: 6px !important;
                background: #eef2f5 !important;
                border: 1px solid #c5cdd2 !important;
                color: #2c5d83 !important;
                font-size: 10px !important;
                font-weight: 600 !important;
                line-height: 1.2 !important;
                text-decoration: none !important;
                box-sizing: border-box !important;
                transition: background 0.15s ease, border-color 0.15s ease !important;
            }
            body.pm-utils-modo-adaptado #ppm-sidemenu .box.pm-ti-side-sub a.pm-ti-sub-cta:hover {
                background: #e3e9ee !important;
                border-color: #9aa7b2 !important;
                text-decoration: none !important;
            }

            /* Submenu superior moderno da The Insider */
            body.pm-utils-modo-adaptado .pm-ti-subnav {
                display: flex !important;
                align-items: center !important;
                justify-content: flex-start !important;
                flex-wrap: nowrap !important;
                gap: 5px !important;
                list-style: none !important;
                width: 100% !important;
                max-width: 100% !important;
                margin: 0 !important;
                padding: 0 8px !important;
                height: 29px !important;
                min-height: 29px !important;
                max-height: 29px !important;
                background: linear-gradient(180deg, #697781 0%, #586670 100%) !important;
                border-top: 0 !important;
                border-bottom: 1px solid #49555e !important;
                box-sizing: border-box !important;
                overflow-x: auto !important;
                overflow-y: hidden !important;
                -webkit-overflow-scrolling: touch !important;
                touch-action: pan-x !important;
                scrollbar-width: none !important;
                -ms-overflow-style: none !important;
                cursor: grab !important;
                user-select: none !important;
            }
            body.pm-utils-modo-adaptado .pm-ti-subnav::-webkit-scrollbar {
                display: none !important;
                width: 0 !important;
                height: 0 !important;
            }
            body.pm-utils-modo-adaptado .pm-ti-subnav.is-dragging {
                cursor: grabbing !important;
            }
            body.pm-utils-modo-adaptado .pm-ti-subnav-li {
                display: inline-flex !important;
                align-items: center !important;
                flex: 0 0 auto !important;
                float: none !important;
                margin: 0 !important;
                padding: 0 !important;
                background: transparent !important;
                background-image: none !important;
                border: 0 !important;
                height: auto !important;
                line-height: 1 !important;
            }
            body.pm-utils-modo-adaptado .pm-ti-subnav-li:first-child {
                margin-left: auto !important;
            }
            body.pm-utils-modo-adaptado .pm-ti-subnav-li:last-child {
                margin-right: auto !important;
            }
            body.pm-utils-modo-adaptado a.pm-ti-subnav-item {
                display: inline-flex !important;
                align-items: center !important;
                gap: 4px !important;
                float: none !important;
                margin: 0 !important;
                padding: 2px 8px !important;
                height: auto !important;
                line-height: 1.25 !important;
                border-radius: 999px !important;
                background: rgba(255, 255, 255, 0.1) !important;
                background-image: none !important;
                border: 1px solid rgba(255, 255, 255, 0.16) !important;
                color: #f1f5f9 !important;
                font-size: 9.5px !important;
                font-weight: 600 !important;
                letter-spacing: 0.1px !important;
                text-decoration: none !important;
                text-shadow: none !important;
                white-space: nowrap !important;
                transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease, box-shadow 0.15s ease !important;
            }
            body.pm-utils-modo-adaptado a.pm-ti-subnav-item:hover {
                background: rgba(255, 255, 255, 0.22) !important;
                border-color: rgba(255, 255, 255, 0.32) !important;
                color: #ffffff !important;
                text-decoration: none !important;
            }
            body.pm-utils-modo-adaptado a.pm-ti-subnav-item.is-active {
                background: #ffffff !important;
                border-color: #ffffff !important;
                color: #1e293b !important;
                box-shadow: 0 1px 4px rgba(15, 23, 42, 0.2) !important;
            }
            .pm-ti-nav-ico {
                display: none;
            }
            body.pm-utils-modo-adaptado .pm-ti-nav-ico {
                display: inline-flex;
                align-items: center;
                opacity: 0.92;
                pointer-events: none;
            }
            body.pm-utils-modo-adaptado .pm-ti-nav-ico svg {
                width: 10px !important;
                height: 10px !important;
                display: block !important;
            }

            /* Aba Eventos (quando houver tabela, listas ou blocos de conteúdo) */
            body.pm-utils-modo-adaptado #ppm-content.pm-ti-events-page {
                color: #1f2937;
            }
            body.pm-utils-modo-adaptado #ppm-content.pm-ti-events-page .pm-ti-events-banner {
                display: flex;
                align-items: center;
                justify-content: space-between;
                flex-wrap: wrap;
                gap: 6px;
                margin: 2px 2px 10px 2px;
                padding: 7px 11px;
                border-radius: 8px;
                background: #f7f8f9;
                border: 1px solid #c5cdd2;
                border-left: 3.5px solid #5e7482;
            }
            body.pm-utils-modo-adaptado #ppm-content.pm-ti-events-page .pm-ti-events-banner-title {
                display: inline-flex;
                align-items: center;
                gap: 6px;
                font-size: 12px;
                font-weight: 700;
                color: #1e293b;
            }
            body.pm-utils-modo-adaptado #ppm-content.pm-ti-events-page .pm-ti-events-banner-title svg {
                color: #5e7482;
            }
            body.pm-utils-modo-adaptado #ppm-content.pm-ti-events-page .pm-ti-events-banner-sub {
                font-size: 10.5px;
                font-weight: 600;
                color: #64748b;
            }
            body.pm-utils-modo-adaptado #ppm-content.pm-ti-events-page table {
                width: 100%;
                border-collapse: separate;
                border-spacing: 0;
                border: 1px solid #c5cdd2;
                border-radius: 8px;
                overflow: hidden;
                background: #ffffff;
                margin-bottom: 10px;
                box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
            }
            body.pm-utils-modo-adaptado #ppm-content.pm-ti-events-page table th {
                background: #eef2f5 !important;
                color: #334155 !important;
                font-size: 10.5px !important;
                font-weight: 700 !important;
                padding: 7px 9px !important;
                border-bottom: 1px solid #cfd6dc !important;
                text-align: left;
            }
            body.pm-utils-modo-adaptado #ppm-content.pm-ti-events-page table td {
                padding: 7px 9px !important;
                font-size: 11px !important;
                border-bottom: 1px solid #edf1f4 !important;
                color: #1f2937;
                vertical-align: middle;
            }
            body.pm-utils-modo-adaptado #ppm-content.pm-ti-events-page table tr:last-child td {
                border-bottom: 0 !important;
            }
            body.pm-utils-modo-adaptado #ppm-content.pm-ti-events-page table tr:hover td {
                background: #f8fafc !important;
            }
            body.pm-utils-modo-adaptado #ppm-content.pm-ti-events-page table a {
                color: #2c5d83;
                font-weight: 600;
                text-decoration: none;
            }
            body.pm-utils-modo-adaptado #ppm-content.pm-ti-events-page table a:hover {
                text-decoration: underline;
            }
            body.pm-utils-modo-adaptado #ppm-content.pm-ti-events-page > p:not(.pm-ti-more-wrap) {
                padding: 7px 10px;
                margin: 0 0 8px 0;
                border-radius: 7px;
                background: #f8fafc;
                border: 1px solid #e2e8f0;
                font-size: 11.5px;
                line-height: 1.45;
                color: #334155;
            }
        `;
        document.head.appendChild(style);
    }

    function encontrarCaixasLateraisInsider() {
        const sidemenu = document.getElementById('ppm-sidemenu');
        if (!sidemenu) return { filtro: null, assinatura: null };

        const boxes = Array.from(sidemenu.querySelectorAll('.box')).filter(b => !b.classList.contains('pm-ba-ignore'));
        let filtro = null;
        let assinatura = null;

        boxes.forEach(box => {
            const h2 = box.querySelector(':scope > h2, h2');
            const titulo = limparTexto(h2 ? h2.textContent : '');
            if (/filtro\s+de\s+artigos|article\s+filter|filter\s+articles/i.test(titulo) ||
                (!filtro && box.querySelectorAll('select').length >= 2 && /cidade|idioma|city|language/i.test(box.textContent || ''))) {
                filtro = box;
            } else if (/sua\s+assinatura|your\s+subscription/i.test(titulo) ||
                (!assinatura && /configure\s+a\s+sua\s+assinatura|configure\s+your\s+subscription/i.test(box.textContent || ''))) {
                assinatura = box;
            }
        });

        return { filtro, assinatura };
    }

    function ehLinkMaisAntigos(el) {
        if (!el) return false;
        const txt = limparTexto(el.textContent || el.value || '');
        return /mostrar\s+(?:artigos|quadrinhos|eventos|not[íi]cias)\s+mais\s+antigos|show\s+older\s+(?:articles|comics|events|news)|older\s+(?:articles|comics|events)/i.test(txt);
    }

    function encontrarMenuSuperiorInsider() {
        const raiz = document.getElementById('ppm-wrapper') || document.body;
        if (!raiz) return null;

        const linksCandidatos = Array.from(raiz.querySelectorAll('a')).filter(a => {
            if (a.closest('#ppm-content, #ppm-sidemenu, #ppm-footer, .box, .pm-ba-ignore')) return false;
            try {
                const r = a.getBoundingClientRect();
                if (r.width <= 0 || r.height <= 0 || r.top > 260) return false;
            } catch (_) {
                return false;
            }
            const t = limparTexto(a.textContent);
            return /^(?:the\s+insider|quadrinhos|comics|eventos|events|arquivo\s+de\s+artigos|article\s+archive|suas\s+submiss[õo]es|your\s+submissions|sobre|about)$/i.test(t);
        });

        if (linksCandidatos.length < 3) return null;

        const temExclusivoInsider = linksCandidatos.some(a =>
            /^(?:quadrinhos|comics|arquivo\s+de\s+artigos|article\s+archive|suas\s+submiss[õo]es|your\s+submissions)$/i.test(limparTexto(a.textContent))
        );
        if (!temExclusivoInsider) return null;

        let container = linksCandidatos[0].parentElement;
        while (container && container !== raiz && container !== document.body) {
            if (linksCandidatos.every(a => container.contains(a))) {
                break;
            }
            container = container.parentElement;
        }
        if (!container || container === raiz || container === document.body) return null;

        return { container, links: linksCandidatos };
    }

    function obterTextoAbaAtivaInsider() {
        const menu = encontrarMenuSuperiorInsider();
        if (!menu) return '';
        const ativa = menu.links.find(a => a.classList.contains('is-active'));
        if (ativa) return limparTexto(ativa.textContent);
        const curPath = (window.location.pathname || '').replace(/\/+$/, '').toLowerCase();
        const porPath = menu.links.find(a => {
            try {
                const p = new URL(a.href, window.location.origin).pathname.replace(/\/+$/, '').toLowerCase();
                return p && p === curPath;
            } catch (_) {
                return false;
            }
        });
        return porPath ? limparTexto(porPath.textContent) : '';
    }

    function ehAbaQuadrinhos() {
        const path = window.location.pathname || '';
        if (/\/(?:Comics|Quadrinhos)(?:\/|$)/i.test(path)) return true;
        if (/^(?:quadrinhos|comics)$/i.test(obterTextoAbaAtivaInsider())) return true;
        const ppmContent = document.getElementById('ppm-content');
        if (ppmContent && Array.from(ppmContent.querySelectorAll('a, input, button')).some(el =>
            /quadrinhos|comics/i.test(el.textContent || el.value || '') && ehLinkMaisAntigos(el)
        )) return true;
        return false;
    }

    function ehAbaEventos() {
        const path = window.location.pathname || '';
        if (/\/(?:Press|Insider|Community\/Press)\/Events(?:\/|$)/i.test(path)) return true;
        if (/^(?:eventos|events)$/i.test(obterTextoAbaAtivaInsider())) return true;
        return false;
    }

    function ehLinkTituloArtigo(a) {
        if (!a || a.tagName !== 'A') return false;
        if (a.closest(`#${FEED_WRAP_ID}, #ppm-notifications, .notifications, .pm-ti-ignore, .pm-ba-ignore, ul.tab, .tabs`)) return false;
        if (ehLinkMaisAntigos(a)) return false;

        const txt = limparTexto(a.textContent);
        if (txt.length < 2) return false;

        const href = (a.getAttribute('href') || '').trim();
        const onclick = (a.getAttribute('onclick') || '').trim();
        if ((!href || href === '#') && !onclick) return false;
        if (/Subscription|Archive|Comics|Events|Submissions|About|Ranking|City\/|Character\//i.test(href) && !/Article/i.test(href)) {
            return false;
        }

        const emNegrito = Boolean(
            a.closest('strong, b, h1, h2, h3, h4, h5') ||
            a.querySelector('strong, b')
        );
        if (emNegrito) return true;

        try {
            const fw = window.getComputedStyle(a).fontWeight;
            if (fw === 'bold' || Number.parseInt(fw, 10) >= 600) {
                return true;
            }
        } catch (_) { /* ignore */ }

        return false;
    }

    function estaEmPaginaArtigoIndividual() {
        const path = window.location.pathname || '';
        const search = window.location.search || '';
        const abaAtiva = obterTextoAbaAtivaInsider();

        if (/^(?:arquivo\s+de\s+artigos|article\s+archive|suas\s+submiss[õo]es|your\s+submissions|sobre|about)$/i.test(abaAtiva)) {
            return true;
        }

        const ppmContent = document.getElementById('ppm-content');
        const temMaisAntigos = Boolean(
            ppmContent && Array.from(ppmContent.querySelectorAll('a, input, button')).some(ehLinkMaisAntigos)
        );
        const temTextarea = Boolean(ppmContent && ppmContent.querySelector('textarea'));
        if (temTextarea) return true;

        // Se o link "Mostrar artigos/quadrinhos mais antigos" está visível, é garantidamente a listagem do feed
        if (temMaisAntigos) return false;

        if (/\/\d+(?:\/)?$/i.test(path) || /[?&](?:article|comic|edition)?id=\d+/i.test(search)) {
            return true;
        }
        if (/\/(?:Press|Insider|Newspaper|Community\/Press|Community\/Newspaper)\/(?:Article|Read|ViewArticle|ShowArticle|Archive|Submissions|About|Subscription)/i.test(path)) {
            return true;
        }

        const { filtro } = encontrarCaixasLateraisInsider();
        if (!filtro) return true;

        return false;
    }

    function encontrarCaixaArtigos() {
        if (estaEmPaginaArtigoIndividual()) return null;
        const ppmContent = document.getElementById('ppm-content');
        if (!ppmContent) return null;

        const boxes = Array.from(ppmContent.querySelectorAll('.box')).filter(b => !b.classList.contains('pm-ba-ignore'));
        const { filtro, assinatura } = encontrarCaixasLateraisInsider();
        const temSidemenuInsider = Boolean(filtro || assinatura);

        for (const box of boxes) {
            const links = Array.from(box.querySelectorAll('a')).filter(ehLinkTituloArtigo);
            const temMaisAntigos = Array.from(box.querySelectorAll('a, input, button')).some(ehLinkMaisAntigos);
            if (links.length >= 2 || (temSidemenuInsider && links.length >= 1) || (temMaisAntigos && links.length >= 1)) {
                return box;
            }
        }

        // Na The Insider, os artigos ficam diretamente dentro de #ppm-content (sem .box ao redor)
        const linksDiretos = Array.from(ppmContent.querySelectorAll('a')).filter(ehLinkTituloArtigo);
        const temMaisAntigosDireto = Array.from(ppmContent.querySelectorAll('a, input, button')).some(ehLinkMaisAntigos);
        if (linksDiretos.length >= 2 || (temSidemenuInsider && linksDiretos.length >= 1) || (temMaisAntigosDireto && linksDiretos.length >= 1)) {
            return ppmContent;
        }
        return null;
    }

    function estaNaPaginaTheInsider() {
        const path = window.location.pathname || '';
        if (encontrarMenuSuperiorInsider()) return true;
        const { filtro, assinatura } = encontrarCaixasLateraisInsider();
        const boxArtigos = encontrarCaixaArtigos();
        if (boxArtigos) return true;
        if ((filtro || assinatura) && /\/(?:Press|Insider|Community|Social)/i.test(path)) return true;
        return Boolean(filtro && assinatura);
    }

    function extrairDadosDeUnidadeArtigo(nodes, titleLink) {
        const titleText = limparTexto(titleLink.textContent);
        const href = titleLink.getAttribute('href') || '#';
        const onclickAttr = titleLink.getAttribute('onclick') || '';
        const targetAttr = titleLink.getAttribute('target') || '';

        const titleBlock = titleLink.closest('h1, h2, h3, h4, h5, strong, b') || titleLink;
        let authorText = '';
        let authorEl = null;
        let imgSrc = '';
        let imgAlt = '';
        const prefaceParts = [];
        let passouTitulo = false;
        let passouImagem = false;

        const visitar = (node) => {
            if (!node) return;
            if (node === titleBlock || node === titleLink || (node.nodeType === 1 && (node.contains(titleLink) && node !== titleBlock))) {
                if (node === titleBlock || node === titleLink) {
                    passouTitulo = true;
                    return;
                }
            }
            if (node.nodeType === 1 && node.matches && node.matches('.pm-ti-ignore, .pm-ba-ignore, script, style')) {
                return;
            }

            if (node.nodeType === 3) {
                const t = limparTexto(node.nodeValue);
                if (!t || !passouTitulo) return;
                if (!authorText && !passouImagem) {
                    authorText = t;
                    return;
                }
                prefaceParts.push(t);
                return;
            }

            if (node.nodeType !== 1) return;

            if (node === titleBlock || node === titleLink) {
                passouTitulo = true;
                return;
            }

            if (node.tagName === 'IMG') {
                if (!imgSrc) {
                    imgSrc = node.getAttribute('src') || '';
                    imgAlt = limparTexto(node.getAttribute('alt') || node.getAttribute('title') || '');
                }
                passouImagem = true;
                return;
            }

            if (node.tagName === 'BR' || node.tagName === 'HR') {
                return;
            }

            if (passouTitulo && !authorText && !passouImagem && !node.querySelector('img')) {
                const tEl = limparTexto(node.textContent);
                if (tEl && tEl !== titleText) {
                    const tag = node.tagName;
                    const ehItalico = tag === 'EM' || tag === 'I' || (() => {
                        try { return window.getComputedStyle(node).fontStyle === 'italic'; } catch (_) { return false; }
                    })();
                    if (ehItalico || tEl.length <= 90) {
                        authorText = tEl;
                        authorEl = node;
                        return;
                    }
                }
            }

            if (node === authorEl) return;

            Array.from(node.childNodes).forEach(visitar);
        };

        nodes.forEach(n => visitar(n));

        const prefaceText = limparTexto(prefaceParts.join(' '));
        const isEditorial = /\beditorial\b/i.test(titleText) ||
            /\beditorial\b|\beditores?\s+d[aeo]\s+the\s+insider/i.test(authorText);

        return {
            titleText,
            href,
            onclickAttr,
            targetAttr,
            authorText,
            imgSrc,
            imgAlt,
            prefaceText,
            isEditorial
        };
    }

    function coletarUnidadesArtigos(box) {
        const titleLinks = Array.from(box.querySelectorAll('a')).filter(ehLinkTituloArtigo);
        const linkMais = Array.from(box.querySelectorAll('a, input, button')).find(ehLinkMaisAntigos) || null;
        const setLinks = new Set(titleLinks);
        const unidades = [];

        const encontrarUnidadeParaLink = (link) => {
            let melhor = null;
            let curr = link.parentElement;
            while (curr && curr !== box) {
                if (curr.id === FEED_WRAP_ID || curr.id === 'ppm-notifications') return null;
                if (linkMais && curr.contains(linkMais)) break;
                if (curr.tagName === 'TABLE' || curr.tagName === 'TBODY' || curr.tagName === 'TR') break;
                if (curr.querySelector('#ppm-notifications')) break;

                const linksDentro = Array.from(curr.querySelectorAll('a')).filter(a => setLinks.has(a));
                if (linksDentro.length > 1) break;
                melhor = curr;
                curr = curr.parentElement;
            }
            return melhor;
        };

        const unidadesPorLink = titleLinks.map(link => ({
            link,
            unit: encontrarUnidadeParaLink(link)
        }));

        const unitsUnicas = new Set(unidadesPorLink.map(u => u.unit).filter(Boolean));
        const todosTemUnitUnica = unidadesPorLink.every(u => u.unit !== null) && unitsUnicas.size === unidadesPorLink.length;

        if (todosTemUnitUnica) {
            unidadesPorLink.forEach(({ link, unit }) => {
                if (unit.dataset[FLAG_PROCESSED] === '1') return;
                const dados = extrairDadosDeUnidadeArtigo([unit], link);
                unidades.push({
                    dados,
                    hideTargets: [unit],
                    parentForTableHide: unit.closest('table')
                });
            });
            return unidades;
        }

        // Fallback para marcação corrida sem wrapper individual por artigo
        let sharedHost = box;
        if (titleLinks.length > 0) {
            let p = titleLinks[0].parentElement;
            while (p && p !== box) {
                if (titleLinks.every(l => p.contains(l))) {
                    sharedHost = p;
                    break;
                }
                p = p.parentElement;
            }
        }

        const filhos = Array.from(sharedHost.childNodes);
        const titleRootIndices = [];

        titleLinks.forEach(link => {
            const idx = filhos.findIndex(node => node === link || (node.nodeType === 1 && node.contains(link)));
            if (idx >= 0 && !titleRootIndices.some(x => x.idx === idx)) {
                titleRootIndices.push({ idx, link });
            }
        });
        titleRootIndices.sort((a, b) => a.idx - b.idx);

        for (let i = 0; i < titleRootIndices.length; i++) {
            const start = titleRootIndices[i].idx;
            const end = (i + 1 < titleRootIndices.length) ? titleRootIndices[i + 1].idx : filhos.length;
            const sliceNodes = [];
            for (let j = start; j < end; j++) {
                const n = filhos[j];
                if (n.nodeType === 1) {
                    if (n.id === FEED_WRAP_ID) continue;
                    if (n.tagName === 'HR' || (linkMais && (n === linkMais || n.contains(linkMais)))) break;
                }
                sliceNodes.push(n);
            }
            const raizRef = sliceNodes[0];
            if (!raizRef || (raizRef.nodeType === 1 && raizRef.dataset[FLAG_PROCESSED] === '1')) continue;

            const dados = extrairDadosDeUnidadeArtigo(sliceNodes, titleRootIndices[i].link);
            const hideTargets = [];
            sliceNodes.forEach(n => {
                if (n.nodeType === 1) {
                    hideTargets.push(n);
                } else if (n.nodeType === 3 && limparTexto(n.nodeValue)) {
                    const span = document.createElement('span');
                    span.className = 'pm-ti-wrapped-txt';
                    span.textContent = n.nodeValue;
                    sharedHost.replaceChild(span, n);
                    hideTargets.push(span);
                }
            });
            unidades.push({
                dados,
                hideTargets,
                parentForTableHide: null
            });
        }

        return unidades;
    }

    function criarCardArtigo(dados) {
        const card = document.createElement('article');
        card.className = dados.isEditorial ? 'pm-ti-card is-editorial' : 'pm-ti-card';
        card.dataset.pmTiEditorial = dados.isEditorial ? '1' : '0';

        if (dados.isEditorial) {
            const badges = document.createElement('div');
            badges.className = 'pm-ti-card-badges';
            const badge = document.createElement('span');
            badge.className = 'pm-ti-editorial-badge';
            badge.innerHTML = `${SVG_MAP.editorial}<span>${tUtils('Editorial', 'Editorial')}</span>`;
            badges.appendChild(badge);
            card.appendChild(badges);
        }

        const head = document.createElement('div');
        head.className = 'pm-ti-card-head';

        const titleEl = document.createElement('div');
        titleEl.className = 'pm-ti-card-title';
        const titleIco = document.createElement('span');
        titleIco.className = 'pm-ti-title-ico';
        titleIco.setAttribute('aria-hidden', 'true');
        titleIco.innerHTML = SVG_MAP.revista;
        const a = document.createElement('a');
        a.href = dados.href;
        if (dados.onclickAttr) a.setAttribute('onclick', dados.onclickAttr);
        if (dados.targetAttr) a.setAttribute('target', dados.targetAttr);
        a.textContent = dados.titleText;
        titleEl.appendChild(titleIco);
        titleEl.appendChild(a);
        head.appendChild(titleEl);

        if (dados.authorText) {
            const author = document.createElement('div');
            author.className = 'pm-ti-card-author';
            author.innerHTML = SVG_MAP.autor;
            const authorName = document.createElement('span');
            authorName.textContent = dados.authorText;
            author.appendChild(authorName);
            head.appendChild(author);
        }
        card.appendChild(head);

        if (dados.imgSrc) {
            const media = document.createElement('div');
            media.className = 'pm-ti-card-media';
            const img = document.createElement('img');
            img.src = dados.imgSrc;
            if (dados.imgAlt) img.alt = dados.imgAlt;
            img.loading = 'lazy';
            media.appendChild(img);
            card.appendChild(media);
        }

        if (dados.prefaceText) {
            const preface = document.createElement('div');
            preface.className = 'pm-ti-card-preface';
            preface.textContent = dados.prefaceText;
            card.appendChild(preface);
        }

        return card;
    }

    function estilizarRodapeMaisAntigos(box) {
        const linkMais = Array.from(box.querySelectorAll('a, input, button')).find(ehLinkMaisAntigos);
        if (!linkMais) return null;

        linkMais.classList.add('pm-ti-more-link');
        if (linkMais.tagName === 'A' && !linkMais.querySelector('.pm-ti-more-ico')) {
            const ico = document.createElement('span');
            ico.className = 'pm-ti-more-ico pm-ti-ignore pm-ba-ignore';
            ico.setAttribute('aria-hidden', 'true');
            ico.innerHTML = SVG_MAP.mais;
            linkMais.appendChild(ico);
        }

        const wrap = linkMais.closest('p, div');
        const blocoMais = (wrap && wrap !== box && !wrap.querySelector('a:not(.pm-ti-more-link)')) ? wrap : null;
        if (blocoMais) {
            blocoMais.classList.add('pm-ti-more-wrap');
        }

        const hrs = Array.from(box.querySelectorAll('hr'));
        const hrFinal = hrs.find(hr => {
            try {
                return Boolean(hr.compareDocumentPosition(linkMais) & Node.DOCUMENT_POSITION_FOLLOWING);
            } catch (_) {
                return false;
            }
        }) || null;
        if (hrFinal) hrFinal.classList.add('pm-ti-orig-hr');

        return {
            hrFinal,
            blocoMais: blocoMais || linkMais,
            ancora: hrFinal || blocoMais || linkMais
        };
    }

    function atualizarContadoresTopo(wrap, tipoSecao = 'artigos') {
        if (!wrap) return;
        const grid = wrap.querySelector('.pm-ti-grid');
        const pills = wrap.querySelector('.pm-ti-pills');
        if (!grid || !pills) return;

        const cards = Array.from(grid.querySelectorAll('.pm-ti-card'));
        const total = cards.length;
        const editoriais = cards.filter(c => c.dataset.pmTiEditorial === '1').length;

        pills.textContent = '';

        const pillTotal = document.createElement('span');
        pillTotal.className = 'pm-ti-pill';
        if (tipoSecao === 'quadrinhos') {
            pillTotal.textContent = total === 1
                ? fmtUtils('{n} quadrinho', '{n} comic', { n: total })
                : fmtUtils('{n} quadrinhos', '{n} comics', { n: total });
        } else if (tipoSecao === 'eventos') {
            pillTotal.textContent = total === 1
                ? fmtUtils('{n} evento', '{n} event', { n: total })
                : fmtUtils('{n} eventos', '{n} events', { n: total });
        } else {
            pillTotal.textContent = total === 1
                ? fmtUtils('{n} artigo', '{n} article', { n: total })
                : fmtUtils('{n} artigos', '{n} articles', { n: total });
        }
        pills.appendChild(pillTotal);

        if (editoriais > 0) {
            const pillEd = document.createElement('span');
            pillEd.className = 'pm-ti-pill is-editorial';
            const edTxt = editoriais === 1
                ? fmtUtils('{n} editorial', '{n} editorial', { n: editoriais })
                : fmtUtils('{n} editoriais', '{n} editorials', { n: editoriais });
            pillEd.innerHTML = `${SVG_MAP.editorial}<span>${edTxt}</span>`;
            pills.appendChild(pillEd);
        }
    }

    function construirFeedInsider(box) {
        if (!box) return;
        const unidades = coletarUnidadesArtigos(box);
        const rodape = estilizarRodapeMaisAntigos(box);
        const ancoraFinal = rodape ? rodape.ancora : null;
        const isComics = ehAbaQuadrinhos();
        const isEventos = ehAbaEventos();
        const tipoSecao = isComics ? 'quadrinhos' : (isEventos ? 'eventos' : 'artigos');

        let wrap = document.getElementById(FEED_WRAP_ID);
        if (!wrap) {
            if (unidades.length === 0) return;
            wrap = document.createElement('div');
            wrap.id = FEED_WRAP_ID;
            wrap.className = isComics ? 'pm-ba-ignore pm-ti-ignore is-comics' : 'pm-ba-ignore pm-ti-ignore';

            const topbar = document.createElement('div');
            topbar.className = 'pm-ti-topbar';

            const brand = document.createElement('span');
            brand.className = 'pm-ti-brand';
            if (isComics) {
                brand.innerHTML = `${SVG_MAP.quadrinhos}<span>${tUtils('Quadrinhos da edição', 'Issue comics')}</span>`;
            } else if (isEventos) {
                brand.innerHTML = `${SVG_MAP.calendario}<span>${tUtils('Eventos em destaque', 'Featured events')}</span>`;
            } else {
                brand.innerHTML = `${SVG_MAP.jornal}<span>${tUtils('Artigos da edição', 'Issue articles')}</span>`;
            }

            const pills = document.createElement('div');
            pills.className = 'pm-ti-pills';

            topbar.appendChild(brand);
            topbar.appendChild(pills);

            const grid = document.createElement('div');
            grid.className = 'pm-ti-grid';

            wrap.appendChild(topbar);
            wrap.appendChild(grid);

            const notif = box.querySelector('#ppm-notifications');
            if (notif && notif.parentNode === box) {
                notif.insertAdjacentElement('afterend', wrap);
            } else if (ancoraFinal && ancoraFinal.parentNode === box) {
                box.insertBefore(wrap, ancoraFinal);
            } else {
                box.appendChild(wrap);
            }
        }

        const grid = wrap.querySelector('.pm-ti-grid');
        if (grid && unidades.length > 0) {
            unidades.forEach(({ dados, hideTargets, parentForTableHide }) => {
                if (!dados || !dados.titleText) return;
                grid.appendChild(criarCardArtigo(dados));
                hideTargets.forEach(el => {
                    if (el && el.nodeType === 1) {
                        el.dataset[FLAG_PROCESSED] = '1';
                        el.classList.add('pm-ti-orig-hidden');
                    }
                });
                if (parentForTableHide && box.contains(parentForTableHide)) {
                    parentForTableHide.classList.add('pm-ti-orig-hidden');
                }
            });
        }

        // Garante que "Mostrar ... mais antigos" fique sempre ao final da página (abaixo dos cards)
        if (rodape && wrap.parentNode === box) {
            const moverParaDepoisDoWrap = (el) => {
                if (!el || el === wrap) return null;
                let topo = el;
                while (topo.parentNode && topo.parentNode !== box) {
                    topo = topo.parentNode;
                }
                if (topo.parentNode !== box || topo === wrap) return null;
                if (wrap.compareDocumentPosition(topo) & Node.DOCUMENT_POSITION_PRECEDING) {
                    return topo;
                }
                return null;
            };

            const blocoTopo = moverParaDepoisDoWrap(rodape.blocoMais);
            const hrTopo = moverParaDepoisDoWrap(rodape.hrFinal);
            if (hrTopo && blocoTopo && hrTopo === blocoTopo) {
                wrap.insertAdjacentElement('afterend', blocoTopo);
            } else {
                if (blocoTopo) wrap.insertAdjacentElement('afterend', blocoTopo);
                if (hrTopo) wrap.insertAdjacentElement('afterend', hrTopo);
            }
        }

        atualizarContadoresTopo(wrap, tipoSecao);
    }

    function estilizarMenuSuperiorInsider() {
        const menu = encontrarMenuSuperiorInsider();
        if (!menu) return;
        const { container, links } = menu;

        container.classList.add('pm-ti-subnav');

        if (!container.dataset.pmTiDragScroll) {
            container.dataset.pmTiDragScroll = '1';
            let pointerDown = false;
            let startX = 0;
            let scrollStart = 0;
            let arrastou = false;

            container.addEventListener('pointerdown', (e) => {
                if (e.pointerType === 'touch') return;
                if (e.button !== 0) return;
                pointerDown = true;
                arrastou = false;
                startX = e.clientX;
                scrollStart = container.scrollLeft;
            });

            window.addEventListener('pointermove', (e) => {
                if (!pointerDown) return;
                const dx = e.clientX - startX;
                if (!arrastou && Math.abs(dx) > 5) {
                    arrastou = true;
                    container.classList.add('is-dragging');
                }
                if (arrastou) {
                    container.scrollLeft = scrollStart - dx;
                }
            });

            const finalizarDrag = () => {
                if (!pointerDown) return;
                pointerDown = false;
                container.classList.remove('is-dragging');
                if (arrastou) {
                    window.setTimeout(() => { arrastou = false; }, 60);
                }
            };
            window.addEventListener('pointerup', finalizarDrag);
            window.addEventListener('pointercancel', finalizarDrag);

            container.addEventListener('click', (e) => {
                if (arrastou && container.classList.contains('pm-ti-subnav')) {
                    e.preventDefault();
                    e.stopPropagation();
                }
            }, true);
        }

        let linkAtivo = links.find(a =>
            a.classList.contains('is-active') ||
            /\b(?:active|selected|current|on)\b/i.test(a.className || '') ||
            (a.parentElement && /\b(?:active|selected|current|on)\b/i.test(a.parentElement.className || ''))
        );

        if (!linkAtivo) {
            const bgs = links.map(a => {
                const alvo = (a.parentElement && a.parentElement.tagName === 'LI') ? a.parentElement : a;
                try {
                    const cs = window.getComputedStyle(alvo);
                    return `${cs.backgroundColor}|${cs.backgroundImage}`;
                } catch (_) {
                    return '';
                }
            });
            const counts = new Map();
            bgs.forEach(bg => counts.set(bg, (counts.get(bg) || 0) + 1));
            const idxUnico = bgs.findIndex(bg => bg && counts.get(bg) === 1);
            if (idxUnico >= 0) linkAtivo = links[idxUnico];
        }

        if (!linkAtivo) {
            const curPath = (window.location.pathname || '').replace(/\/+$/, '').toLowerCase();
            linkAtivo = links.find(a => {
                try {
                    const p = new URL(a.href, window.location.origin).pathname.replace(/\/+$/, '').toLowerCase();
                    return p && p === curPath;
                } catch (_) {
                    return false;
                }
            }) || null;
        }

        links.forEach(a => {
            if (a.parentElement && a.parentElement.tagName === 'LI') {
                a.parentElement.classList.add('pm-ti-subnav-li');
            }
            a.classList.add('pm-ti-subnav-item');
            if (a === linkAtivo) {
                a.classList.add('is-active');
            }

            if (!a.querySelector('.pm-ti-nav-ico')) {
                const t = limparTexto(a.textContent);
                let svg = '';
                if (/the\s+insider/i.test(t)) svg = SVG_MAP.jornal;
                else if (/quadrinhos|comics/i.test(t)) svg = SVG_MAP.quadrinhos;
                else if (/eventos|events/i.test(t)) svg = SVG_MAP.calendario;
                else if (/arquivo|archive/i.test(t)) svg = SVG_MAP.arquivo;
                else if (/submiss[õo]es|submissions/i.test(t)) svg = SVG_MAP.autor;
                else if (/sobre|about/i.test(t)) svg = SVG_MAP.info;

                if (svg) {
                    const ico = document.createElement('span');
                    ico.className = 'pm-ti-nav-ico pm-ti-ignore pm-ba-ignore';
                    ico.setAttribute('aria-hidden', 'true');
                    ico.innerHTML = svg;
                    a.insertBefore(ico, a.firstChild);
                }
            }
        });
    }

    function estilizarEventosFallback() {
        const ppmContent = document.getElementById('ppm-content');
        if (!ppmContent) return;

        if (!ehAbaEventos() || document.getElementById(FEED_WRAP_ID)) {
            ppmContent.classList.remove('pm-ti-events-page');
            const banner = ppmContent.querySelector('.pm-ti-events-banner');
            if (banner) banner.remove();
            return;
        }

        ppmContent.classList.add('pm-ti-events-page');
        estilizarRodapeMaisAntigos(ppmContent);

        if (!ppmContent.querySelector('.pm-ti-events-banner')) {
            const banner = document.createElement('div');
            banner.className = 'pm-ti-events-banner pm-ti-ignore pm-ba-ignore';
            banner.innerHTML = `<span class="pm-ti-events-banner-title">${SVG_MAP.calendario}<span>${tUtils('Eventos — The Insider', 'Events — The Insider')}</span></span><span class="pm-ti-events-banner-sub">${tUtils('Agenda & destaques da comunidade', 'Community schedule & highlights')}</span>`;

            const notif = ppmContent.querySelector('#ppm-notifications');
            if (notif && notif.parentNode === ppmContent) {
                notif.insertAdjacentElement('afterend', banner);
            } else {
                ppmContent.insertBefore(banner, ppmContent.firstChild);
            }
        }
    }

    function estilizarCaixasLaterais() {
        const { filtro, assinatura } = encontrarCaixasLateraisInsider();

        if (filtro) {
            filtro.classList.add('pm-ti-side-box', 'pm-ti-side-filter');
            const rotulos = Array.from(filtro.querySelectorAll('strong, b, label'));
            rotulos.forEach(lbl => {
                if (lbl.querySelector('.pm-ti-field-ico')) return;
                const txt = limparTexto(lbl.textContent);
                let iconeSvg = '';
                if (/cidade|city/i.test(txt)) iconeSvg = SVG_MAP.cidade;
                else if (/idioma|language/i.test(txt)) iconeSvg = SVG_MAP.idioma;
                else if (/tipo|type/i.test(txt)) iconeSvg = SVG_MAP.tipo;
                if (!iconeSvg) return;

                const span = document.createElement('span');
                span.className = 'pm-ti-field-ico pm-ti-ignore pm-ba-ignore';
                span.setAttribute('aria-hidden', 'true');
                span.innerHTML = iconeSvg;
                lbl.insertBefore(span, lbl.firstChild);
            });

            const btnOk = filtro.querySelector('input[type="submit"], input[type="button"], button');
            if (btnOk && btnOk.parentElement && btnOk.parentElement !== filtro && !btnOk.parentElement.classList.contains('box')) {
                btnOk.parentElement.classList.add('pm-ti-btn-wrap');
            }
        }

        if (assinatura) {
            assinatura.classList.add('pm-ti-side-box', 'pm-ti-side-sub');
            const ps = Array.from(assinatura.querySelectorAll('p'));
            ps.forEach(p => {
                const txt = limparTexto(p.textContent);
                if (/personalize|fluxo\s+de\s+not[íi]cias|personalize\s+your\s+news/i.test(txt) && !p.querySelector('a')) {
                    p.classList.add('pm-ti-sub-desc');
                }
            });

            const linkSub = Array.from(assinatura.querySelectorAll('a')).find(a =>
                /configure\s+a\s+sua\s+assinatura|configure\s+your\s+subscription/i.test(limparTexto(a.textContent))
            );
            if (linkSub) {
                const pRow = linkSub.closest('p, div');
                if (pRow && pRow !== assinatura && !pRow.classList.contains('box') &&
                    pRow.querySelectorAll('a').length === 1 && !pRow.classList.contains('pm-ti-sub-desc')) {
                    pRow.classList.add('pm-ti-sub-action-row');
                } else {
                    linkSub.classList.add('pm-ti-sub-cta');
                }
            }
        }
    }

    function observarMudancasFeed() {
        const ppmContent = document.getElementById('ppm-content');
        if (!ppmContent || feedObserver) return;

        feedObserver = new MutationObserver(() => {
            if (lerModoVisualModulo('the-insider') !== 'adaptada') return;
            if (rafAgendado) return;
            rafAgendado = true;
            window.requestAnimationFrame(() => {
                rafAgendado = false;
                if (lerModoVisualModulo('the-insider') !== 'adaptada') return;
                const box = encontrarCaixaArtigos();
                if (box) construirFeedInsider(box);
                estilizarEventosFallback();
                estilizarCaixasLaterais();
                estilizarMenuSuperiorInsider();
            });
        });

        feedObserver.observe(ppmContent, { childList: true, subtree: true });
    }

    function pararObservarFeed() {
        if (feedObserver) {
            feedObserver.disconnect();
            feedObserver = null;
        }
        rafAgendado = false;
    }

    function restaurarOriginal() {
        pararObservarFeed();

        const wrap = document.getElementById(FEED_WRAP_ID);
        if (wrap) wrap.remove();

        document.querySelectorAll('.pm-ti-orig-hidden').forEach(el => {
            el.classList.remove('pm-ti-orig-hidden');
            if (el.dataset) delete el.dataset[FLAG_PROCESSED];
        });
        document.querySelectorAll('.pm-ti-wrapped-txt').forEach(sp => {
            const parent = sp.parentNode;
            if (parent) parent.replaceChild(document.createTextNode(sp.textContent || ''), sp);
        });
        document.querySelectorAll('.pm-ti-orig-hr').forEach(el => el.classList.remove('pm-ti-orig-hr'));
        document.querySelectorAll('.pm-ti-more-wrap').forEach(el => el.classList.remove('pm-ti-more-wrap'));
        document.querySelectorAll('.pm-ti-more-link').forEach(el => el.classList.remove('pm-ti-more-link'));
        document.querySelectorAll('.pm-ti-more-ico, .pm-ti-field-ico, .pm-ti-nav-ico, .pm-ti-events-banner').forEach(el => el.remove());
        document.querySelectorAll('.pm-ti-events-page').forEach(el => el.classList.remove('pm-ti-events-page'));
        document.querySelectorAll('.pm-ti-subnav').forEach(el => el.classList.remove('pm-ti-subnav'));
        document.querySelectorAll('.pm-ti-subnav-li').forEach(el => el.classList.remove('pm-ti-subnav-li'));
        document.querySelectorAll('.pm-ti-subnav-item').forEach(el => el.classList.remove('pm-ti-subnav-item', 'is-active'));

        document.querySelectorAll('.pm-ti-btn-wrap').forEach(el => el.classList.remove('pm-ti-btn-wrap'));
        document.querySelectorAll('.pm-ti-side-box').forEach(el => {
            el.classList.remove('pm-ti-side-box', 'pm-ti-side-filter', 'pm-ti-side-sub');
        });
        document.querySelectorAll('.pm-ti-sub-desc').forEach(el => el.classList.remove('pm-ti-sub-desc'));
        document.querySelectorAll('.pm-ti-sub-action-row').forEach(el => el.classList.remove('pm-ti-sub-action-row'));
        document.querySelectorAll('.pm-ti-sub-cta').forEach(el => el.classList.remove('pm-ti-sub-cta'));
    }

    function aplicar() {
        if (!estaNaPaginaTheInsider()) return;
        const modo = lerModoVisualModulo('the-insider');
        if (modo !== 'adaptada') {
            restaurarOriginal();
            return;
        }
        injetarEstilos();
        estilizarMenuSuperiorInsider();
        estilizarCaixasLaterais();
        const box = encontrarCaixaArtigos();
        if (box) {
            construirFeedInsider(box);
            observarMudancasFeed();
        }
        estilizarEventosFallback();
    }

    function setModo(modo) {
        if (modo !== 'adaptada') {
            restaurarOriginal();
            return;
        }
        aplicar();
    }

    function init() {
        aplicar();
    }

    return { init, setModo };
})();
