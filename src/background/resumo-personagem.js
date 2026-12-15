// =========================================================================
// MÓDULO ISOLADO 9: Resumo Visual do Personagem (oculto na caixa de seleção;
// funciona silenciosamente em segundo plano enquanto o Popmundo Utils estiver ativo)
// Reorganiza as barras (Humor/Saúde/Qualidade), Dinheiro + VIP + Autoridades,
// dados da conta nos balões com cores nativas do Popmundo e botões de ação em
// linha única no padrão visual do Popmundo Utils, com alternância "Ver original".
// =========================================================================
export const ModuloResumoPersonagem = (() => {
    const WRAPPER_ID = 'pm-char-resumo-grid';
    const INTRO_WRAPPER_ID = 'pm-char-intro-organizada';
    const PRES_WRAPPER_ID = 'pm-char-pres-organizada';
    const FOCO_DRAWER_ID = 'pm-cr-foco-drawer';
    const ATITUDE_DRAWER_ID = 'pm-cr-atitude-drawer';
    const APRIMORAR_DRAWER_ID = 'pm-cr-aprimorar-drawer';
    const TEXTOS_DRAWER_ID = 'pm-cr-textos-drawer';
    const STYLE_ID = 'pm-char-resumo-styles';
    const STORAGE_KEY_VISUAL = 'pm_utils_visual_jogo_v1';
    const STORAGE_KEY_CALENDARIO = 'pm_utils_calendario_jogo_v1';
    const BODY_CLASS_ADAPTADO = 'pm-utils-modo-adaptado';

    let estruturaCache = null;
    let presCache = null;
    let relogioTopoElCache = null;
    let observerRelogioTopo = null;
    let calendarioFetchPromise = null;
    let calendarioUltimaTentativaMs = 0;
    let focoUrlAtual = '';
    let focoDocCache = null;
    let focoActionUrlCache = '';
    let focoEmRequisicao = false;
    let atitudeUrlAtual = '';
    let atitudeDocCache = null;
    let atitudeActionUrlCache = '';
    let atitudeEmRequisicao = false;
    let aprimorarUrlAtual = '';
    let aprimorarDocCache = null;
    let aprimorarActionUrlCache = '';
    let aprimorarEmRequisicao = false;
    let textosUrlAtual = '';
    let textosDocCache = null;
    let textosActionUrlCache = '';
    let textosEmRequisicao = false;
    let textosAbaAtiva = '';
    let observerTitulosJanelas = null;

    function estaNaPaginaVisaoGeralPersonagem() {
        return /^\/World\/Popmundo\.aspx\/Character(?:\/\d+)?(?:\/)?$/i.test(window.location.pathname || '');
    }

    function limparTexto(str) {
        return String(str || '').replace(/\s+/g, ' ').trim();
    }

    function lerModoPreferido() {
        try {
            const salvo = localStorage.getItem(STORAGE_KEY_VISUAL);
            return salvo === 'adaptada' ? 'adaptada' : 'original';
        } catch (_) {
            return 'original';
        }
    }

    function injetarEstilos() {
        if (document.getElementById(STYLE_ID)) return;
        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = `
            #${WRAPPER_ID} {
                margin: 8px 0 10px 0;
                box-sizing: border-box;
                clear: both;
            }
            #${WRAPPER_ID} * {
                box-sizing: border-box;
            }
            #${WRAPPER_ID} .pm-cr-top-row {
                display: grid;
                grid-template-columns: minmax(148px, 0.95fr) minmax(144px, 0.95fr) minmax(175px, 1.25fr);
                gap: 6px;
                align-items: stretch;
            }
            @media (max-width: 620px) {
                #${WRAPPER_ID} .pm-cr-top-row {
                    grid-template-columns: 1fr;
                }
            }
            #${WRAPPER_ID} .pm-cr-card {
                margin: 0 !important;
                padding: 7px 9px !important;
                background-color: #eeeeee;
                border: 1px solid #b5b5b5;
                border-radius: 7px;
                color: #1f2937;
                min-width: 0;
            }
            #${WRAPPER_ID} .pm-cr-bars-card {
                display: flex;
                flex-direction: column;
                justify-content: center;
                gap: 6px;
            }
            #${WRAPPER_ID} .pm-cr-bar-row {
                display: flex;
                align-items: center;
                gap: 6px;
            }
            #${WRAPPER_ID} .pm-cr-bar-row img {
                flex-shrink: 0;
                display: block;
            }
            #${WRAPPER_ID} .pm-cr-bar-wrap {
                flex: 1;
                min-width: 0;
            }
            #${WRAPPER_ID} .pm-cr-bar-wrap > div[class*="rogressBar"] {
                width: 100% !important;
                max-width: 100%;
                margin: 0 !important;
            }
            #${WRAPPER_ID} .pm-cr-center-col {
                display: flex;
                flex-direction: column;
                gap: 6px;
                min-width: 0;
            }
            #${WRAPPER_ID} .pm-cr-cash-card {
                flex: 1;
                display: flex;
                align-items: center;
                justify-content: center;
                gap: 4px;
                text-align: center;
                font-size: 10.5px;
                font-weight: 700;
                white-space: nowrap;
                padding: 6px 7px !important;
            }
            #${WRAPPER_ID} .pm-cr-vip-card,
            #${WRAPPER_ID} .pm-cr-auth-card {
                margin: 0 !important;
                padding: 5px 7px !important;
                background-color: #eeeeee;
                border: 1px solid #b5b5b5;
                border-radius: 7px;
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                text-align: center;
                font-size: 10.5px;
                line-height: 1.3;
                color: #1f2937;
            }
            #${WRAPPER_ID} .pm-cr-vip-card {
                font-weight: 700;
                white-space: nowrap;
            }
            #${WRAPPER_ID} .pm-cr-auth-title {
                font-weight: 700;
                color: #111827;
            }
            #${WRAPPER_ID} .pm-cr-auth-role {
                font-weight: 400;
                color: #1f2937;
                word-break: break-word;
            }
            #${WRAPPER_ID} .pm-cr-info-card {
                display: flex;
                flex-direction: column;
                justify-content: center;
                gap: 3px;
                font-size: 10.5px;
                line-height: 1.35;
            }
            #${WRAPPER_ID} .pm-cr-info-row {
                word-break: break-word;
            }
            #${WRAPPER_ID} .pm-cr-actions-row {
                display: flex;
                flex-wrap: nowrap;
                gap: 4px;
                margin-top: 7px;
                font-family: "Segoe UI", system-ui, -apple-system, Arial, sans-serif;
            }
            @media (max-width: 520px) {
                #${WRAPPER_ID} .pm-cr-actions-row {
                    flex-wrap: wrap;
                }
            }
            #${WRAPPER_ID} .pm-cr-action-btn {
                flex: 1 1 auto;
                min-width: 0;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                gap: 3px;
                padding: 4px 5px;
                background: linear-gradient(to bottom, #ffffff 0%, #e8e8e8 100%);
                border: 1px solid #b5b5b5;
                border-radius: 6px;
                color: #1f5f99 !important;
                font-size: 10px;
                font-weight: 600;
                text-decoration: none !important;
                cursor: pointer;
                transition: background 0.15s ease, border-color 0.15s ease;
                white-space: nowrap;
            }
            #${WRAPPER_ID} .pm-cr-action-btn img {
                flex-shrink: 0;
                display: block;
                max-width: 14px;
                max-height: 14px;
            }
            #${WRAPPER_ID} a.pm-cr-action-btn:hover {
                background: linear-gradient(to bottom, #f4f8fc 0%, #dce7f3 100%);
                border-color: #7ea3c8;
                color: #144673 !important;
            }
            #${WRAPPER_ID} .pm-cr-action-btn.pm-cr-status-readonly {
                background: #e6e6e6;
                border-color: #c5c5c5;
                color: #374151 !important;
                cursor: default;
            }
            #${PRES_WRAPPER_ID} {
                margin: 7px 0;
                padding: 5px 9px;
                background-color: #ffffff;
                border: 1px solid #d0d0d0;
                border-radius: 7px;
                text-align: center;
                font-size: 9.5px;
                line-height: 1.38;
                color: #374151;
                box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
            }
            #${PRES_WRAPPER_ID} .pm-cp-line {
                margin: 0;
            }
            #${WRAPPER_ID} a.pm-cr-action-btn.pm-cr-btn-ativo {
                background: linear-gradient(to bottom, #e8f1fa 0%, #cfe0f2 100%);
                border-color: #5f8bb7;
                color: #144673 !important;
            }
            #${WRAPPER_ID} .pm-cr-inline-drawer {
                margin: 7px 0 0 0 !important;
                padding: 8px 10px !important;
                background-color: #eeeeee;
                border: 1px solid #b5b5b5;
                border-radius: 7px;
                color: #1f2937;
                font-family: "Segoe UI", system-ui, -apple-system, Arial, sans-serif;
                font-size: 11px;
            }
            #${WRAPPER_ID} .pm-cr-inline-drawer .pm-cr-foco-row {
                display: flex;
                align-items: center;
                gap: 6px;
                margin-bottom: 6px;
            }
            @media (max-width: 520px) {
                #${WRAPPER_ID} .pm-cr-inline-drawer .pm-cr-foco-row {
                    flex-wrap: wrap;
                }
            }
            #${WRAPPER_ID} .pm-cr-inline-drawer .pm-cr-foco-label {
                font-weight: 700;
                min-width: 74px;
                color: #111827;
                font-size: 11px;
                flex-shrink: 0;
            }
            #${WRAPPER_ID} .pm-cr-inline-drawer .pm-cr-atitude-label {
                min-width: 112px;
            }
            #${WRAPPER_ID} .pm-cr-inline-drawer .pm-cr-foco-selects {
                display: flex;
                align-items: center;
                gap: 5px;
                flex: 1;
                min-width: 0;
            }
            #${WRAPPER_ID} .pm-cr-inline-drawer .pm-cr-foco-selects select {
                flex: 1 1 0;
                min-width: 0;
                max-width: 100%;
                padding: 3px 5px;
                font-size: 11px;
                border: 1px solid #b5b5b5;
                border-radius: 4px;
                background: #ffffff;
                color: #111827;
            }
            #${WRAPPER_ID} .pm-cr-inline-drawer .pm-cr-foco-btn {
                flex-shrink: 0;
                padding: 3px 9px;
                background: linear-gradient(to bottom, #ffffff 0%, #e6e6e6 100%);
                border: 1px solid #b5b5b5;
                border-radius: 5px;
                color: #1f5f99;
                font-size: 10.5px;
                font-weight: 600;
                cursor: pointer;
                white-space: nowrap;
            }
            #${WRAPPER_ID} .pm-cr-inline-drawer .pm-cr-foco-btn:hover:not(:disabled) {
                background: linear-gradient(to bottom, #f4f8fc 0%, #dce7f3 100%);
                border-color: #7ea3c8;
                color: #144673;
            }
            #${WRAPPER_ID} .pm-cr-inline-drawer .pm-cr-foco-btn:disabled,
            #${WRAPPER_ID} .pm-cr-inline-drawer select:disabled {
                opacity: 0.6;
                cursor: wait;
            }
            #${WRAPPER_ID} .pm-cr-inline-drawer .pm-cr-foco-footer {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                margin-top: 2px;
                min-height: 15px;
            }
            #${WRAPPER_ID} .pm-cr-inline-drawer .pm-cr-foco-status {
                font-size: 10.5px;
                color: #4b5563;
            }
            #${WRAPPER_ID} .pm-cr-inline-drawer .pm-cr-foco-link {
                font-size: 10px;
                color: #1f5f99 !important;
                text-decoration: none;
                white-space: nowrap;
            }
            #${WRAPPER_ID} .pm-cr-inline-drawer .pm-cr-foco-link:hover {
                text-decoration: underline;
            }
            #${APRIMORAR_DRAWER_ID} .pm-cr-aprimorar-xp {
                margin-bottom: 6px;
                font-size: 11px;
                color: #111827;
            }
            #${APRIMORAR_DRAWER_ID} .pm-cr-attr-table {
                width: 100%;
                border-collapse: collapse;
                margin-bottom: 8px;
                background: #ffffff;
                border: 1px solid #c5c5c5;
                border-radius: 4px;
                overflow: hidden;
                font-size: 10.5px;
            }
            #${APRIMORAR_DRAWER_ID} .pm-cr-attr-table th {
                text-align: left;
                padding: 4px 6px;
                background: linear-gradient(to bottom, #8c96a0 0%, #6d7782 100%);
                color: #ffffff;
                font-size: 10.5px;
                font-weight: 700;
            }
            #${APRIMORAR_DRAWER_ID} .pm-cr-attr-table td {
                padding: 3px 6px;
                vertical-align: middle;
                border-top: 1px solid #e2e5e9;
            }
            #${APRIMORAR_DRAWER_ID} .pm-cr-attr-table tr:nth-child(even) td {
                background: #f5f6f8;
            }
            #${APRIMORAR_DRAWER_ID} .pm-cr-attr-table td.pm-cr-attr-action {
                text-align: right;
                white-space: nowrap;
            }
            #${APRIMORAR_DRAWER_ID} .pm-cr-attr-table div[class*="rogressBar"] {
                width: 115px !important;
                margin: 0 !important;
            }
            body.${BODY_CLASS_ADAPTADO} .charPresBox .pm-cr-speech-bubble {
                border: 1px solid #c5c5c5 !important;
                box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06) !important;
            }
            #${TEXTOS_DRAWER_ID} .pm-cr-textos-prompt {
                display: flex;
                align-items: center;
                justify-content: space-between;
                flex-wrap: wrap;
                gap: 8px;
            }
            #${TEXTOS_DRAWER_ID} .pm-cr-textos-question {
                font-size: 11px;
                font-weight: 700;
                color: #111827;
            }
            #${TEXTOS_DRAWER_ID} .pm-cr-textos-tabs {
                display: flex;
                align-items: center;
                flex-wrap: wrap;
                gap: 6px;
            }
            #${TEXTOS_DRAWER_ID} .pm-cr-textos-tab-btn {
                display: inline-flex;
                align-items: center;
                gap: 4px;
                padding: 4px 10px;
                background: linear-gradient(to bottom, #ffffff 0%, #e6e6e6 100%);
                border: 1px solid #b5b5b5;
                border-radius: 5px;
                color: #1f5f99;
                font-size: 10.5px;
                font-weight: 600;
                cursor: pointer;
                white-space: nowrap;
            }
            #${TEXTOS_DRAWER_ID} .pm-cr-textos-tab-btn svg {
                display: block;
                flex-shrink: 0;
            }
            #${TEXTOS_DRAWER_ID} .pm-cr-textos-tab-btn:hover:not(:disabled) {
                background: linear-gradient(to bottom, #f4f8fc 0%, #dce7f3 100%);
                border-color: #7ea3c8;
                color: #144673;
            }
            #${TEXTOS_DRAWER_ID} .pm-cr-textos-tab-btn.pm-cr-btn-ativo {
                background: linear-gradient(to bottom, #e8f1fa 0%, #cfe0f2 100%);
                border-color: #5f8bb7;
                color: #144673;
            }
            #${TEXTOS_DRAWER_ID} .pm-cr-textos-panel {
                margin-top: 8px;
                padding-top: 8px;
                border-top: 1px solid #d1d5db;
            }
            #${TEXTOS_DRAWER_ID} .pm-cr-textos-desc {
                margin: 0 0 6px 0;
                font-size: 10.5px;
                line-height: 1.38;
                color: #374151;
            }
            #${TEXTOS_DRAWER_ID} .pm-cr-bbcode-bar {
                display: flex;
                flex-wrap: wrap;
                gap: 3px;
                margin-bottom: 5px;
            }
            #${TEXTOS_DRAWER_ID} .pm-cr-bbcode-btn {
                padding: 2px 6px;
                background: linear-gradient(to bottom, #ffffff 0%, #e6e6e6 100%);
                border: 1px solid #b5b5b5;
                border-radius: 4px;
                color: #1f2937;
                font-size: 10px;
                font-weight: 600;
                cursor: pointer;
                line-height: 1.3;
            }
            #${TEXTOS_DRAWER_ID} .pm-cr-bbcode-btn:hover:not(:disabled) {
                background: linear-gradient(to bottom, #f4f8fc 0%, #dce7f3 100%);
                border-color: #7ea3c8;
                color: #144673;
            }
            #${TEXTOS_DRAWER_ID} .pm-cr-emoji-bar {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                gap: 3px;
                margin-bottom: 5px;
            }
            #${TEXTOS_DRAWER_ID} .pm-cr-emoji-btn {
                display: inline-flex;
                align-items: center;
                justify-content: center;
                padding: 2px 3px;
                background: #ffffff;
                border: 1px solid #c5c5c5;
                border-radius: 4px;
                cursor: pointer;
                min-width: 22px;
                min-height: 22px;
            }
            #${TEXTOS_DRAWER_ID} .pm-cr-emoji-btn:hover:not(:disabled) {
                border-color: #7ea3c8;
                background: #f4f8fc;
            }
            #${TEXTOS_DRAWER_ID} .pm-cr-emoji-btn img {
                display: block;
                max-width: 16px;
                max-height: 16px;
            }
            #${TEXTOS_DRAWER_ID} .pm-cr-preview-row {
                display: flex;
                justify-content: flex-end;
                margin-bottom: 5px;
            }
            #${TEXTOS_DRAWER_ID} .pm-cr-preview-btn {
                display: inline-flex;
                align-items: center;
                gap: 4px;
            }
            #${TEXTOS_DRAWER_ID} .pm-cr-preview-btn img {
                display: block;
                max-height: 13px;
            }
            #${TEXTOS_DRAWER_ID} .pm-cr-textos-preview {
                margin-bottom: 6px;
                padding: 7px 9px;
                background: #ffffff;
                border: 1px solid #c5c5c5;
                border-radius: 5px;
                font-size: 11px;
                line-height: 1.42;
                color: #111827;
                max-height: 220px;
                overflow-y: auto;
                word-break: break-word;
            }
            #${TEXTOS_DRAWER_ID} .pm-cr-textos-preview blockquote {
                margin: 4px 0;
                padding: 4px 8px;
                background: #f3f4f6;
                border-left: 3px solid #9ca3af;
            }
            #${TEXTOS_DRAWER_ID} .pm-cr-textos-textarea {
                width: 100%;
                padding: 6px 8px;
                font-size: 11px;
                font-family: inherit;
                line-height: 1.4;
                border: 1px solid #b5b5b5;
                border-radius: 5px;
                background: #ffffff;
                color: #111827;
                resize: vertical;
                box-sizing: border-box;
            }
            #${TEXTOS_DRAWER_ID} .pm-cr-textos-textarea:disabled {
                opacity: 0.65;
                cursor: wait;
            }
            #${TEXTOS_DRAWER_ID} .pm-cr-textos-actions {
                display: flex;
                align-items: center;
                justify-content: space-between;
                flex-wrap: wrap;
                gap: 8px;
                margin-top: 6px;
                margin-bottom: 4px;
            }
            #${TEXTOS_DRAWER_ID} .pm-cr-textos-counter {
                font-size: 10.5px;
                color: #374151;
            }
            #${TEXTOS_DRAWER_ID} .pm-cr-textos-counter.pm-cr-over {
                color: #b91c1c;
                font-weight: 700;
            }
            body.${BODY_CLASS_ADAPTADO} #ppm-content .box:not(.pm-cr-card):not(.pm-cr-vip-card):not(.pm-cr-auth-card),
            body.${BODY_CLASS_ADAPTADO} #ppm-sidemenu .box:not(.pm-cr-card):not(.pm-cr-vip-card):not(.pm-cr-auth-card),
            body.${BODY_CLASS_ADAPTADO} #ppm-wrapper .box:not(.pm-cr-card):not(.pm-cr-vip-card):not(.pm-cr-auth-card) {
                box-shadow: 0 0 0 1px #b5b5b5, 0 1px 2px rgba(0, 0, 0, 0.06) !important;
            }
            .pm-cr-h2-icon {
                display: none;
            }
            body.${BODY_CLASS_ADAPTADO} .pm-cr-h2-icon {
                display: inline-flex;
                align-items: center;
                vertical-align: middle;
                margin-left: 6px;
                margin-top: -2px;
                color: currentColor;
                opacity: 0.92;
                pointer-events: none;
            }
            body.${BODY_CLASS_ADAPTADO} .pm-cr-h2-icon svg {
                display: block;
            }
            body.${BODY_CLASS_ADAPTADO} .pm-cr-top-clock-2l {
                display: inline-flex !important;
                flex-direction: column !important;
                align-items: center !important;
                justify-content: center !important;
                line-height: 1.08 !important;
                height: 30px !important;
                max-height: 32px !important;
                padding-top: 0 !important;
                padding-bottom: 0 !important;
                margin-top: 0 !important;
                margin-bottom: 0 !important;
                vertical-align: middle !important;
                white-space: nowrap !important;
                box-sizing: border-box !important;
            }
            body.${BODY_CLASS_ADAPTADO} .pm-cr-top-clock-2l .pm-cr-clock-l1 {
                display: block !important;
                font-size: 9.5px !important;
                line-height: 1.1 !important;
                opacity: 0.92;
            }
            body.${BODY_CLASS_ADAPTADO} .pm-cr-top-clock-2l .pm-cr-clock-l2 {
                display: block !important;
                font-size: 10.5px !important;
                line-height: 1.12 !important;
            }
        `;
        document.head.appendChild(style);
    }

    function clonarSemIds(el) {
        if (!el) return null;
        const clone = el.cloneNode(true);
        if (clone.removeAttribute) clone.removeAttribute('id');
        if (clone.querySelectorAll) {
            clone.querySelectorAll('[id]').forEach(n => n.removeAttribute('id'));
        }
        return clone;
    }

    function encontrarAncestralComum(elementos) {
        const validos = elementos.filter(Boolean);
        if (validos.length === 0) return null;
        let atual = validos[0];
        while (atual && atual !== document.body && atual !== document.documentElement) {
            if (validos.every(el => atual.contains(el))) {
                return atual;
            }
            atual = atual.parentElement;
        }
        return null;
    }

    function subirAteFilhoDireto(el, pai) {
        if (!el || !pai) return null;
        let atual = el;
        while (atual && atual.parentElement && atual.parentElement !== pai) {
            atual = atual.parentElement;
        }
        return atual && atual.parentElement === pai ? atual : null;
    }

    function encontrarBlocosResumoOriginal() {
        const ppmContent = document.getElementById('ppm-content') || document.body;
        if (!ppmContent) return null;

        const moodImg = ppmContent.querySelector('img[src*="TinyIcon_Mood"]');
        const cashImg = ppmContent.querySelector('img[src*="TinyIcon_Cash"]');
        const anchorDir = ppmContent.querySelector('[id$="_lnkAchievementPoints"], [id$="_lnkOnlineStatus"]');
        const anchorAcao = ppmContent.querySelector('[id$="_lnkAttitude"], [id$="_imgState"]');

        if (!moodImg || !cashImg || !anchorDir) return null;

        const blocoBarras = encontrarAncestralComum([moodImg, cashImg]) || moodImg.closest('table') || moodImg.closest('div');
        const blocoDireita = anchorDir.closest('table') || anchorDir.closest('div');
        const blocoAcoes = anchorAcao ? (anchorAcao.closest('table') || anchorAcao.closest('div')) : null;

        if (!blocoBarras || !blocoDireita) return null;

        const comum = encontrarAncestralComum([blocoAcoes, blocoBarras, blocoDireita]);
        let containersOcultar = [];
        let anchorInsercao = null;

        const comumEhDedicado =
            comum &&
            comum !== ppmContent &&
            comum !== document.body &&
            comum.tagName !== 'FORM' &&
            !comum.classList.contains('charPresBox') &&
            !comum.classList.contains('characterPresentation') &&
            !comum.querySelector('.charPresBox, .characterPresentation, .box, h2');

        if (comumEhDedicado) {
            containersOcultar = [comum];
            anchorInsercao = comum;
        } else if (comum) {
            const candidatos = [blocoAcoes, blocoBarras, blocoDireita]
                .map(b => subirAteFilhoDireto(b, comum))
                .filter(el =>
                    el &&
                    !el.classList.contains('charPresBox') &&
                    !el.classList.contains('characterPresentation') &&
                    !el.querySelector('.charPresBox, .characterPresentation, .box, h2')
                );
            containersOcultar = Array.from(new Set(candidatos));
            anchorInsercao = containersOcultar[0] || blocoAcoes || blocoBarras;
        } else {
            containersOcultar = Array.from(new Set([blocoAcoes, blocoBarras, blocoDireita].filter(Boolean)));
            anchorInsercao = containersOcultar[0];
        }

        if (!anchorInsercao || !anchorInsercao.parentNode || containersOcultar.length === 0) {
            return null;
        }

        return {
            blocoAcoes,
            blocoBarras,
            blocoDireita,
            containersOcultar,
            anchorInsercao
        };
    }

    function extrairDadosBlocos(estrutura) {
        const { blocoAcoes, blocoBarras, blocoDireita } = estrutura;
        const barras = [];
        const iconesBarras = ['TinyIcon_Mood', 'TinyIcon_Health', 'TinyIcon_StarQuality'];

        iconesBarras.forEach(icone => {
            const img = blocoBarras.querySelector(`img[src*="${icone}"]`);
            if (!img) return;
            const tr = img.closest('tr');
            if (!tr) return;
            const bar = tr.querySelector('div[class*="rogressBar"]');
            if (!bar) return;
            barras.push({
                icon: clonarSemIds(img),
                bar: clonarSemIds(bar)
            });
        });

        // Dinheiro em mãos
        let dinheiro = null;
        const cashImg = blocoBarras.querySelector('img[src*="TinyIcon_Cash"]');
        if (cashImg) {
            const trCash = cashImg.closest('tr');
            if (trCash) {
                const tds = Array.from(trCash.children).filter(c => c.tagName === 'TD');
                const tdValor = tds[tds.length - 1];
                if (tdValor) {
                    const linkCash = tdValor.querySelector('a');
                    const cloneTd = clonarSemIds(tdValor);
                    if (cloneTd) {
                        cloneTd.querySelectorAll('img').forEach(im => im.remove());
                    }
                    dinheiro = {
                        icon: clonarSemIds(cashImg),
                        node: linkCash ? clonarSemIds(linkCash) : null,
                        texto: limparTexto(cloneTd ? cloneTd.textContent : tdValor.textContent)
                    };
                }
            }
        }

        // VIP (se o usuário for VIP)
        let vipLink = null;
        const escopoVip = blocoBarras.parentElement || blocoBarras;
        const linkVip = Array.from(escopoVip.querySelectorAll('a')).find(a =>
            /usu[áa]rio\s+vip|vip\s+user|\bvip\b/i.test(limparTexto(a.textContent))
        );
        if (linkVip) {
            vipLink = clonarSemIds(linkVip);
        }

        // Bloco da direita (Jogo, Pontos, Dias na ativa, Último login, Status online) + Autoridades separado
        const infosDireita = [];
        let autoridade = null;
        const linhasDireita = Array.from(blocoDireita.querySelectorAll('tr')).filter(tr => {
            if (tr.querySelector('table')) return false;
            return Boolean(limparTexto(tr.textContent));
        });

        linhasDireita.forEach(tr => {
            const txtCompleto = limparTexto(tr.textContent);
            const matchAuth = txtCompleto.match(/^(Autoridades|Authorities|Authority)\s*:\s*(.+)$/i);
            if (matchAuth) {
                const tds = Array.from(tr.children).filter(c => c.tagName === 'TD');
                let cargoNode = null;
                if (tds.length >= 2) {
                    cargoNode = clonarSemIds(tds[tds.length - 1]);
                } else {
                    const divTmp = document.createElement('div');
                    const cloneTr = clonarSemIds(tr);
                    const linkRole = cloneTr.querySelector('a');
                    if (linkRole) {
                        divTmp.appendChild(linkRole);
                    } else {
                        divTmp.textContent = matchAuth[2].trim();
                    }
                    cargoNode = divTmp;
                }

                autoridade = {
                    titulo: matchAuth[1],
                    cargoNode,
                    cargoTexto: matchAuth[2].trim()
                };
                return;
            }

            const tds = Array.from(tr.children).filter(c => c.tagName === 'TD');
            const container = document.createElement('div');
            container.className = 'pm-cr-info-row';
            if (tds.length >= 2) {
                tds.forEach((td, idx) => {
                    if (idx > 0) container.appendChild(document.createTextNode(' '));
                    const cloneTd = clonarSemIds(td);
                    while (cloneTd.firstChild) {
                        container.appendChild(cloneTd.firstChild);
                    }
                });
            } else {
                const cloneTr = clonarSemIds(tr);
                container.innerHTML = cloneTr.innerHTML;
            }
            if (limparTexto(container.textContent)) {
                infosDireita.push(container);
            }
        });

        // Bloco de ações com ícones (Atitude, Condição "Normal", Aprimorar, Foco, Configurações)
        const acoes = [];
        if (blocoAcoes) {
            const ehMeuPersonagem = Boolean(
                blocoAcoes.querySelector('a[href*="/Character/Focus"], a[href*="/Character/Improve"], a[href*="/User/Settings"]')
            );
            const linhasAcoes = Array.from(blocoAcoes.querySelectorAll('tr')).filter(tr => {
                if (tr.querySelector('table')) return false;
                const img = tr.querySelector('img');
                if (!img) return false;
                const src = img.getAttribute('src') || '';
                if (/TinyIcon_(?:Mood|Health|StarQuality|Cash)/i.test(src)) return false;
                if (tr.querySelector('div[class*="rogressBar"]')) return false;
                return true;
            });

            linhasAcoes.forEach(tr => {
                const img = tr.querySelector('img');
                const tds = Array.from(tr.children).filter(c => c.tagName === 'TD');
                const tdTexto = tds.find(td => td !== img.closest('td')) || tds[tds.length - 1];
                if (!tdTexto) return;

                const link = tdTexto.querySelector('a');
                const texto = limparTexto(link ? link.textContent : tdTexto.textContent);
                if (!texto) return;

                const href = link ? (link.getAttribute('href') || '') : '';
                const idLink = link ? (link.getAttribute('id') || '') : '';
                const ehAtitude = Boolean(
                    link && ehMeuPersonagem && (
                        /_lnkAttitude$/i.test(idLink) ||
                        /\/Character\/(?:Personalities|Attitude|Preferences)(?:\/|$|[?#])/i.test(href)
                    )
                );
                const ehAprimorar = Boolean(
                    link && ehMeuPersonagem && /\/Character\/Improve(?:Character)?(?:\/|$|[?#])/i.test(href)
                );

                acoes.push({
                    icon: clonarSemIds(img),
                    texto,
                    href,
                    onclick: link ? (link.getAttribute('onclick') || '') : '',
                    title: (link && link.getAttribute('title')) || img.getAttribute('title') || img.getAttribute('alt') || '',
                    ehAtitude,
                    ehAprimorar
                });
            });
        }

        return { barras, dinheiro, vipLink, autoridade, infosDireita, acoes };
    }

    function encontrarDeclaracaoOriginal(presBox) {
        if (!presBox) return { balao: null, linkCanetinha: null, urlTextos: '' };
        const charPresBox = presBox.closest('.charPresBox') || presBox.parentElement || presBox;

        const filtrarLinksPres = (raiz) => Array.from(raiz.querySelectorAll('a[href]')).filter(a => {
            if (a.closest(`#${INTRO_WRAPPER_ID}, #${PRES_WRAPPER_ID}`)) return false;
            if (a.closest('h2, .idHolder, .avatar, [class*="portrait" i]')) return false;
            return true;
        });

        const buscarCanetinhaEm = (links) => {
            let link = links.find(a => {
                const href = a.getAttribute('href') || '';
                return /\/Character\/(?:EditTexts|Texts|CharacterTexts|EditStatement|PublicStatement|EditCharacterTexts|MiscTexts|EditProfile)(?:\/|$|[?#])/i.test(href);
            }) || null;

            if (!link) {
                link = links.find(a => {
                    const href = a.getAttribute('href') || '';
                    if (!/\/Character\//i.test(href)) return false;
                    if (/\/Character\/(?:\d+|Focus|Improve|Attitude|Personalities|Preferences|Diary|History|Skills|Recipes|Achievements|DaysPlayed|OnlineStatus|Friends|Relationships|Items)/i.test(href)) {
                        return false;
                    }
                    const img = a.querySelector('img');
                    const meta = `${a.getAttribute('title') || ''} ${img ? (img.getAttribute('src') || '') : ''} ${img ? (img.getAttribute('alt') || '') : ''} ${img ? (img.getAttribute('title') || '') : ''}`;
                    return /pencil|edit|write|pen|note|txt|caneta|editar|alterar|declara|text|status/i.test(meta);
                }) || null;
            }

            if (!link) {
                link = links.find(a => {
                    const img = a.querySelector('img');
                    if (!img) return false;
                    const href = a.getAttribute('href') || '';
                    if (/\/(?:Artist|City|Locale)\//i.test(href)) return false;
                    const dentroBolha = Boolean(a.closest('[class*="bubble" i], [class*="speech" i], [class*="quote" i], [class*="talk" i], [class*="balloon" i]'));
                    return dentroBolha || /\/Character\//i.test(href);
                }) || null;
            }
            return link;
        };

        const linkCanetinha = buscarCanetinhaEm(filtrarLinksPres(presBox)) ||
            (charPresBox !== presBox ? buscarCanetinhaEm(filtrarLinksPres(charPresBox)) : null);

        let balao = null;
        if (linkCanetinha) {
            let atual = linkCanetinha.parentElement;
            let candidatoDireto = null;
            let candidatoBranco = null;
            while (atual && atual !== presBox && atual !== charPresBox && atual !== document.body) {
                if (atual.id !== INTRO_WRAPPER_ID && atual.id !== PRES_WRAPPER_ID) {
                    const cls = String(atual.className || '');
                    if (/bubble|speech|quote|talk|balloon|statement/i.test(cls)) {
                        balao = atual;
                        break;
                    }
                    try {
                        if (window.getComputedStyle(atual).backgroundColor === 'rgb(255, 255, 255)') {
                            candidatoBranco = atual;
                        }
                    } catch (_) { /* ignore */ }
                    if ((atual.parentElement === presBox || atual.parentElement === charPresBox) && /^(DIV|BLOCKQUOTE|P)$/i.test(atual.tagName)) {
                        candidatoDireto = atual;
                    }
                }
                atual = atual.parentElement;
            }
            balao = balao || candidatoBranco || candidatoDireto || null;
        }

        if (!balao) {
            const candidatosBolha = Array.from(charPresBox.querySelectorAll('div, blockquote, p')).filter(el => {
                if (el === presBox || el === charPresBox) return false;
                if (el.id === INTRO_WRAPPER_ID || el.id === PRES_WRAPPER_ID) return false;
                if (el.closest(`#${INTRO_WRAPPER_ID}, #${PRES_WRAPPER_ID}`)) return false;
                const cls = String(el.className || '');
                if (/bubble|speech|quote|talk|balloon|statement/i.test(cls)) return true;
                try {
                    const bg = window.getComputedStyle(el).backgroundColor;
                    if (bg === 'rgb(255, 255, 255)' && limparTexto(el.textContent)) return true;
                } catch (_) { /* ignore */ }
                return false;
            });
            balao = candidatosBolha[0] || null;
        }

        let urlTextos = '';
        if (linkCanetinha) {
            const hrefBruto = linkCanetinha.getAttribute('href') || '';
            if (hrefBruto) {
                try {
                    urlTextos = new URL(hrefBruto, window.location.origin).href;
                } catch (_) {
                    urlTextos = hrefBruto;
                }
            }
        }

        return { balao, linkCanetinha, urlTextos };
    }

    function encontrarApresentacaoOriginal() {
        const ppmContent = document.getElementById('ppm-content') || document.body;
        if (!ppmContent) return null;

        const presBox = ppmContent.querySelector('.charPresBox .characterPresentation') ||
            ppmContent.querySelector('.characterPresentation');
        if (!presBox) return null;

        const declaracao = encontrarDeclaracaoOriginal(presBox);
        const paragrafos = Array.from(presBox.children).filter(el => el.tagName === 'P');
        const listaPs = paragrafos.length > 0
            ? paragrafos
            : Array.from(presBox.querySelectorAll('p')).filter(p => !p.closest(`#${PRES_WRAPPER_ID}`));

        const pIntro = listaPs.find(p =>
            p.id !== INTRO_WRAPPER_ID &&
            (!declaracao.balao || !declaracao.balao.contains(p)) &&
            /tem\s+\d+\s+anos|is\s+\d+\s+years\s+old|\best[áa]\s+em\b|\bis\s+in\b|usa\s+tamb[ée]m\s+o\s+nome|also\s+goes\s+by/i.test(
                limparTexto(p.textContent)
            )
        ) || listaPs.find(p => p.id !== INTRO_WRAPPER_ID && (!declaracao.balao || !declaracao.balao.contains(p))) || null;

        const pFocus = listaPs.find(p =>
            p !== pIntro &&
            p.id !== INTRO_WRAPPER_ID &&
            (!declaracao.balao || !declaracao.balao.contains(p)) &&
            !p.closest('[class*="bubble"], [class*="quote"]') &&
            !p.querySelector('img') && (
                /horas vagas|sucesso profissional|durante suas horas|esfor[çc]a para|free time|spare time|career|professional success/i.test(
                    limparTexto(p.textContent)
                ) || p.querySelectorAll('strong, b').length >= 2
            )
        ) || null;

        if (!pIntro && !pFocus && !declaracao.balao && !declaracao.urlTextos) return null;

        return {
            container: presBox,
            pIntro,
            pFocus,
            balaoDeclaracao: declaracao.balao,
            linkCanetinha: declaracao.linkCanetinha,
            urlTextos: declaracao.urlTextos
        };
    }

    function dividirSentencasPreservandoLinks(pEl) {
        if (!pEl) return [];
        const sentencas = [];
        let atualWrap = document.createElement('div');
        let emAspas = false;

        const finalizarSentenca = () => {
            const texto = limparTexto(atualWrap.textContent);
            const html = atualWrap.innerHTML.trim();
            if (texto && html) {
                sentencas.push({ html, text: texto });
            }
            atualWrap = document.createElement('div');
        };

        Array.from(pEl.childNodes).forEach(node => {
            if (node.nodeType === 3) {
                const str = node.nodeValue || '';
                let buf = '';
                for (let i = 0; i < str.length; i++) {
                    const ch = str[i];
                    if (ch === '"' || ch === '“' || ch === '”') {
                        emAspas = ch === '“' ? true : (ch === '”' ? false : !emAspas);
                        buf += ch;
                        continue;
                    }
                    buf += ch;

                    if (ch === '.' && !emAspas) {
                        let j = i + 1;
                        while (j < str.length && (str[j] === '"' || str[j] === '”')) {
                            buf += str[j];
                            emAspas = false;
                            j++;
                            i++;
                        }
                        if (j >= str.length || /\s/.test(str[j])) {
                            atualWrap.appendChild(document.createTextNode(buf));
                            finalizarSentenca();
                            buf = '';
                            while (i + 1 < str.length && /\s/.test(str[i + 1])) {
                                i++;
                            }
                        }
                    }
                }
                if (buf) {
                    atualWrap.appendChild(document.createTextNode(buf));
                }
            } else if (node.nodeType === 1) {
                if (node.tagName === 'BR') {
                    atualWrap.appendChild(document.createTextNode(' '));
                } else {
                    atualWrap.appendChild(clonarSemIds(node));
                }
            }
        });

        finalizarSentenca();
        return sentencas;
    }

    function construirIntroAdaptada(pIntro) {
        if (!pIntro) return null;
        const sentencas = dividirSentencasPreservandoLinks(pIntro);
        if (sentencas.length === 0) return null;

        const textoGeral = limparTexto(pIntro.textContent);
        let pronome = null;
        if (/\bEla\b/i.test(textoGeral)) pronome = 'Ela';
        else if (/\bEle\b/i.test(textoGeral)) pronome = 'Ele';
        else if (/\bShe\b/i.test(textoGeral)) pronome = 'She';
        else if (/\bHe\b/i.test(textoGeral)) pronome = 'He';

        const ehIngles = /\byears\s+old\b|\bis\s+in\b|\bhe\s+is\b|\bshe\s+is\b/i.test(textoGeral);
        const conjuncaoE = ehIngles ? 'and' : 'e';

        const ehIdade = (s) => /tem\s+\d+\s+anos|is\s+\d+\s+years\s+old/i.test(s.text);
        const ehBanda = (s) =>
            /^(?:ele|ela|he|she|they)\s+(?:[ée]|is)\b/i.test(s.text) ||
            /href=["'][^"']*\/Artist\//i.test(s.html);
        const ehApelido = (s) =>
            /usa\s+tamb[ée]m\s+o\s+nome|tamb[ée]m\s+[ée]\s+conhecid|also\s+goes\s+by|also\s+known\s+as/i.test(s.text);
        const ehLocal = (s) =>
            /\best[áa]\s+em\b|\bis\s+in\b|zanzando\s+em|hanging\s+out|viajando|traveling|href=["'][^"']*\/(?:City|Locale)\//i.test(s.html);

        const idxIdade = sentencas.findIndex(ehIdade);
        const idxBanda = sentencas.findIndex((s, i) => i !== idxIdade && ehBanda(s));
        const idxApelido = sentencas.findIndex((s, i) => i !== idxIdade && i !== idxBanda && ehApelido(s));
        const idxLocal = sentencas.findIndex((s, i) => i !== idxIdade && i !== idxBanda && i !== idxApelido && ehLocal(s));

        const usadas = new Set();
        const partesFinais = [];

        if (idxIdade !== -1) {
            usadas.add(idxIdade);
            let idadeHtml = sentencas[idxIdade].html;

            if (idxBanda === -1 && idxApelido !== -1) {
                usadas.add(idxApelido);
                const apelidoSemNome = sentencas[idxApelido].html.replace(
                    /^.*?\b(usa\s+tamb[ée]m\s+o\s+nome|tamb[ée]m\s+[ée]\s+conhecid|also\s+goes\s+by|also\s+known\s+as)/i,
                    '$1'
                );
                idadeHtml = `${idadeHtml.replace(/\.\s*$/, '').trim()} ${conjuncaoE} ${apelidoSemNome}`;
            }
            partesFinais.push(idadeHtml);
        }

        if (idxBanda !== -1) {
            usadas.add(idxBanda);
            let bandaHtml = sentencas[idxBanda].html;
            if (idxApelido !== -1) {
                usadas.add(idxApelido);
                const apelidoSemNome = sentencas[idxApelido].html.replace(
                    /^.*?\b(usa\s+tamb[ée]m\s+o\s+nome|tamb[ée]m\s+[ée]\s+conhecid|also\s+goes\s+by|also\s+known\s+as)/i,
                    '$1'
                );
                bandaHtml = `${bandaHtml.replace(/\.\s*$/, '').trim()} ${conjuncaoE} ${apelidoSemNome}`;
            }
            partesFinais.push(bandaHtml);
        }

        if (idxApelido !== -1 && !usadas.has(idxApelido)) {
            usadas.add(idxApelido);
            partesFinais.push(sentencas[idxApelido].html);
        }

        if (idxLocal !== -1) {
            usadas.add(idxLocal);
            let localHtml = sentencas[idxLocal].html;
            if (pronome) {
                localHtml = localHtml.replace(
                    /^[^<]*?\b(est[áa]\s+em|est[áa]\s+viajando|is\s+in|is\s+traveling|viajando|traveling)\b/i,
                    `${pronome} $1`
                );
            }
            localHtml = localHtml.replace(/,\s*(zanzando\s+em|hanging\s+out)/i, ' $1');
            partesFinais.push(localHtml);
        }

        sentencas.forEach((s, i) => {
            if (!usadas.has(i)) {
                partesFinais.push(s.html);
            }
        });

        const pAdaptado = document.createElement('p');
        pAdaptado.id = INTRO_WRAPPER_ID;
        pAdaptado.className = 'pm-ba-ignore';
        pAdaptado.innerHTML = partesFinais.join(' ');
        return pAdaptado;
    }

    function construirFocosBalao(pres) {
        if (!pres || !pres.pFocus) return null;

        const wrap = document.createElement('div');
        wrap.id = PRES_WRAPPER_ID;
        wrap.className = 'pm-ba-ignore';

        const strongs = Array.from(pres.pFocus.querySelectorAll('strong, b'))
            .map(el => limparTexto(el.textContent))
            .filter(Boolean);

        if (strongs.length >= 2) {
            const linhaLivre = document.createElement('div');
            linhaLivre.className = 'pm-cp-line';
            const bLivre = document.createElement('strong');
            bLivre.textContent = 'Foco de tempo livre:';
            linhaLivre.appendChild(bLivre);
            linhaLivre.appendChild(document.createTextNode(` ${strongs[0]}`));

            const linhaCarreira = document.createElement('div');
            linhaCarreira.className = 'pm-cp-line';
            const bCarreira = document.createElement('strong');
            bCarreira.textContent = 'Foco de carreira:';
            linhaCarreira.appendChild(bCarreira);
            linhaCarreira.appendChild(document.createTextNode(` ${strongs[1]}`));

            wrap.appendChild(linhaLivre);
            wrap.appendChild(linhaCarreira);
        } else {
            const cloneFocus = clonarSemIds(pres.pFocus);
            const linhaFallback = document.createElement('div');
            linhaFallback.className = 'pm-cp-line';
            linhaFallback.innerHTML = cloneFocus.innerHTML;
            wrap.appendChild(linhaFallback);
        }

        return wrap;
    }

    function minusculaInicialFoco(texto) {
        const str = limparTexto(texto);
        if (!str) return '';
        return str.charAt(0).toLowerCase() + str.slice(1);
    }

    function atualizarTextoFocoNaTela(tipo, textoOpcao) {
        const valorFormatado = minusculaInicialFoco(textoOpcao);
        if (!valorFormatado) return;

        const balaoFocos = document.getElementById(PRES_WRAPPER_ID);
        if (balaoFocos) {
            const linhas = Array.from(balaoFocos.querySelectorAll('.pm-cp-line'));
            const linhaAlvo = tipo === 'free' ? linhas[0] : linhas[1];
            if (linhaAlvo) {
                const strongLabel = linhaAlvo.querySelector('strong');
                if (strongLabel) {
                    linhaAlvo.textContent = '';
                    linhaAlvo.appendChild(strongLabel);
                    linhaAlvo.appendChild(document.createTextNode(` ${valorFormatado}`));
                }
            }
        }

        if (presCache && presCache.pFocus) {
            const strongsOrig = presCache.pFocus.querySelectorAll('strong, b');
            const alvoOrig = tipo === 'free' ? strongsOrig[0] : strongsOrig[1];
            if (alvoOrig) {
                alvoOrig.textContent = valorFormatado;
            }
        }
    }

    function coletarDadosFormularioFoco(doc, form) {
        const body = new URLSearchParams();
        if (!form) return body;

        form.querySelectorAll('input, select, textarea').forEach(el => {
            const nome = el.getAttribute('name');
            if (!nome) return;
            const tipo = String(el.getAttribute('type') || '').toLowerCase();
            if ((tipo === 'checkbox' || tipo === 'radio') && !el.checked) return;
            if (tipo === 'submit' || tipo === 'button' || tipo === 'image') return;
            body.set(nome, el.value || '');
        });

        ['__VIEWSTATE', '__VIEWSTATEGENERATOR', '__EVENTVALIDATION', '__PREVIOUSPAGE'].forEach(nome => {
            const el = doc.querySelector(`input[name="${nome}"]`);
            if (el) body.set(nome, el.value || '');
        });

        return body;
    }

    function resolverActionFormularioFoco(form, fallbackUrl) {
        const action = form ? form.getAttribute('action') : '';
        if (!action) return fallbackUrl;
        try {
            return new URL(action, fallbackUrl).href;
        } catch (_) {
            return fallbackUrl;
        }
    }

    function verificarSessaoAtivaFoco(res, html) {
        const finalUrl = String((res && res.url) || '');
        if (/\/Default\.aspx(?:$|[?#])/i.test(finalUrl) || /Login\.aspx/i.test(finalUrl)) {
            throw new Error('Sessão do Popmundo expirada. Faça login novamente.');
        }
        if (typeof html === 'string' && /id=["'][^"']*btnLogin["']|name=["'][^"']*btnLogin["']/i.test(html)) {
            throw new Error('Sessão do Popmundo expirada. Faça login novamente.');
        }
    }

    function extrairEstruturaFoco(doc, urlBase) {
        const ddlFree = doc.querySelector('select[id$="ddlPriorities"], select[name$="$ddlPriorities"]');
        const ddlCareer = doc.querySelector('select[id$="ddlWorkTypes"], select[name$="$ddlWorkTypes"]');
        const ddlExtras = doc.querySelector('select[id$="ddlExtras"], select[name$="$ddlExtras"]');
        const form = (ddlFree && ddlFree.closest('form')) || (ddlCareer && ddlCareer.closest('form')) || doc.querySelector('form');

        const boxFree = ddlFree ? ddlFree.closest('.box') : null;
        const boxCareer = ddlCareer ? ddlCareer.closest('.box') : null;
        const submitsForm = form ? Array.from(form.querySelectorAll('input[type="submit"], button[type="submit"]')) : [];

        const btnFree = (boxFree && boxFree.querySelector('input[type="submit"], button[type="submit"]')) || submitsForm[0] || null;
        const btnCareer = (boxCareer && boxCareer.querySelector('input[type="submit"], button[type="submit"]')) || submitsForm[1] || submitsForm[0] || null;

        const erros = Array.from(
            doc.querySelectorAll('.error, .notification-error, .notificationError, .validation-summary-errors')
        ).map(el => limparTexto(el.textContent)).filter(Boolean);

        return {
            doc,
            form,
            actionUrl: resolverActionFormularioFoco(form, urlBase),
            ddlFree,
            ddlCareer,
            ddlExtras,
            btnFree,
            btnCareer,
            textoErro: erros.join(' ')
        };
    }

    function popularSelectFoco(selectDestino, selectOrigem) {
        if (!selectDestino) return;
        selectDestino.innerHTML = '';
        if (!selectOrigem) {
            selectDestino.style.display = 'none';
            return;
        }
        selectDestino.style.display = '';
        Array.from(selectOrigem.options).forEach(optOrig => {
            const opt = document.createElement('option');
            opt.value = optOrig.value;
            opt.textContent = limparTexto(optOrig.textContent);
            opt.selected = optOrig.selected;
            selectDestino.appendChild(opt);
        });
    }

    function sincronizarDrawerComDoc(doc, urlBase) {
        const drawer = document.getElementById(FOCO_DRAWER_ID);
        if (!drawer) return null;

        const info = extrairEstruturaFoco(doc, urlBase);
        focoDocCache = doc;
        focoActionUrlCache = info.actionUrl;

        const selFree = drawer.querySelector('#pm-cr-foco-free-select');
        const selCareer = drawer.querySelector('#pm-cr-foco-career-select');
        const selExtras = drawer.querySelector('#pm-cr-foco-extras-select');

        popularSelectFoco(selFree, info.ddlFree);
        popularSelectFoco(selCareer, info.ddlCareer);
        popularSelectFoco(selExtras, info.ddlExtras);

        return info;
    }

    function definirEstadoDrawerCarregando(drawer, carregando, textoStatus = '', corStatus = '#4b5563') {
        if (!drawer) return;
        focoEmRequisicao = carregando;
        drawer.querySelectorAll('select, button').forEach(el => {
            el.disabled = carregando;
        });
        const statusEl = drawer.querySelector('.pm-cr-foco-status');
        if (statusEl && textoStatus !== null) {
            statusEl.textContent = textoStatus;
            statusEl.style.color = corStatus;
        }
    }

    async function enviarRequisicaoFoco(body) {
        const targetUrl = focoActionUrlCache || focoUrlAtual;
        const res = await fetch(targetUrl, {
            method: 'POST',
            credentials: 'include',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded'
            },
            body: body.toString()
        });
        if (!res.ok) {
            throw new Error(`Falha ao comunicar com o servidor (HTTP ${res.status}).`);
        }
        const html = await res.text();
        verificarSessaoAtivaFoco(res, html);
        return new DOMParser().parseFromString(html, 'text/html');
    }

    async function carregarOpcoesFoco(drawer, forcarReload = false) {
        if (!focoUrlAtual || focoEmRequisicao) return;
        if (!forcarReload && focoDocCache) {
            sincronizarDrawerComDoc(focoDocCache, focoUrlAtual);
            definirEstadoDrawerCarregando(drawer, false, 'Pronto para alterar.', '#4b5563');
            return;
        }

        definirEstadoDrawerCarregando(drawer, true, 'Carregando opções de foco...', '#4b5563');
        try {
            const res = await fetch(focoUrlAtual, { credentials: 'include' });
            if (!res.ok) {
                throw new Error(`Falha ao abrir Foco (HTTP ${res.status}).`);
            }
            const html = await res.text();
            verificarSessaoAtivaFoco(res, html);
            const doc = new DOMParser().parseFromString(html, 'text/html');
            const info = sincronizarDrawerComDoc(doc, focoUrlAtual);

            if (!info || (!info.ddlFree && !info.ddlCareer)) {
                throw new Error('Não foi possível localizar as opções na página de Foco.');
            }
            definirEstadoDrawerCarregando(drawer, false, '', '#4b5563');
        } catch (err) {
            definirEstadoDrawerCarregando(drawer, false, err.message || 'Erro ao carregar foco.', '#b91c1c');
        }
    }

    function construirDrawerFoco(urlFoco) {
        const drawer = document.createElement('div');
        drawer.id = FOCO_DRAWER_ID;
        drawer.className = 'box pm-cr-inline-drawer pm-ba-ignore';
        drawer.style.display = 'none';

        // Linha 1: Foco de tempo livre
        const rowFree = document.createElement('div');
        rowFree.className = 'pm-cr-foco-row';

        const lblFree = document.createElement('span');
        lblFree.className = 'pm-cr-foco-label';
        lblFree.textContent = 'Tempo livre:';

        const selFreeWrap = document.createElement('div');
        selFreeWrap.className = 'pm-cr-foco-selects';
        const selFree = document.createElement('select');
        selFree.id = 'pm-cr-foco-free-select';
        selFreeWrap.appendChild(selFree);

        const btnFreeSave = document.createElement('button');
        btnFreeSave.type = 'button';
        btnFreeSave.id = 'pm-cr-foco-free-btn';
        btnFreeSave.className = 'pm-cr-foco-btn';
        btnFreeSave.textContent = 'Salvar';
        btnFreeSave.title = 'Salvar foco de tempo livre';

        rowFree.appendChild(lblFree);
        rowFree.appendChild(selFreeWrap);
        rowFree.appendChild(btnFreeSave);

        // Linha 2: Foco de carreira (+ subselect ddlExtras quando aplicável)
        const rowCareer = document.createElement('div');
        rowCareer.className = 'pm-cr-foco-row';

        const lblCareer = document.createElement('span');
        lblCareer.className = 'pm-cr-foco-label';
        lblCareer.textContent = 'Carreira:';

        const selCareerWrap = document.createElement('div');
        selCareerWrap.className = 'pm-cr-foco-selects';
        const selCareer = document.createElement('select');
        selCareer.id = 'pm-cr-foco-career-select';
        const selExtras = document.createElement('select');
        selExtras.id = 'pm-cr-foco-extras-select';
        selExtras.style.display = 'none';
        selCareerWrap.appendChild(selCareer);
        selCareerWrap.appendChild(selExtras);

        const btnCareerSave = document.createElement('button');
        btnCareerSave.type = 'button';
        btnCareerSave.id = 'pm-cr-foco-career-btn';
        btnCareerSave.className = 'pm-cr-foco-btn';
        btnCareerSave.textContent = 'Salvar';
        btnCareerSave.title = 'Salvar foco de carreira';

        rowCareer.appendChild(lblCareer);
        rowCareer.appendChild(selCareerWrap);
        rowCareer.appendChild(btnCareerSave);

        // Rodapé discreto (status + link opcional para página completa)
        const footer = document.createElement('div');
        footer.className = 'pm-cr-foco-footer';

        const statusEl = document.createElement('span');
        statusEl.className = 'pm-cr-foco-status';

        const linkFull = document.createElement('a');
        linkFull.className = 'pm-cr-foco-link';
        linkFull.href = urlFoco;
        linkFull.textContent = 'Abrir página completa ↗';

        footer.appendChild(statusEl);
        footer.appendChild(linkFull);

        drawer.appendChild(rowFree);
        drawer.appendChild(rowCareer);
        drawer.appendChild(footer);

        // PostBack ao trocar foco de carreira (para carregar/ocultar ddlExtras quando necessário)
        selCareer.addEventListener('change', async () => {
            if (!focoDocCache || focoEmRequisicao) return;
            const info = extrairEstruturaFoco(focoDocCache, focoUrlAtual);
            if (!info.ddlCareer || !info.form) return;

            const onchangeAttr = info.ddlCareer.getAttribute('onchange') || '';
            if (!/__doPostBack/i.test(onchangeAttr)) return;

            const matchPb = onchangeAttr.match(/__doPostBack\(\\?['"]([^'"\\]+)\\?['"]\s*,\s*\\?['"]([^'"\\]*)\\?['"]\)/i);
            const target = matchPb ? matchPb[1] : (info.ddlCareer.getAttribute('name') || info.ddlCareer.id);
            const arg = matchPb ? matchPb[2] : '';

            const body = coletarDadosFormularioFoco(focoDocCache, info.form);
            const nomeFree = info.ddlFree && (info.ddlFree.getAttribute('name') || info.ddlFree.id);
            const nomeCareer = info.ddlCareer.getAttribute('name') || info.ddlCareer.id;
            if (nomeFree) body.set(nomeFree, selFree.value);
            if (nomeCareer) body.set(nomeCareer, selCareer.value);
            if (target) body.set('__EVENTTARGET', target);
            body.set('__EVENTARGUMENT', arg);

            definirEstadoDrawerCarregando(drawer, true, 'Atualizando opções de carreira...', '#4b5563');
            try {
                const novoDoc = await enviarRequisicaoFoco(body);
                sincronizarDrawerComDoc(novoDoc, focoUrlAtual);
                definirEstadoDrawerCarregando(drawer, false, '', '#4b5563');
            } catch (err) {
                definirEstadoDrawerCarregando(drawer, false, err.message || 'Falha ao atualizar opções.', '#b91c1c');
            }
        });

        // Salvar foco de tempo livre
        btnFreeSave.addEventListener('click', async () => {
            if (!focoDocCache || focoEmRequisicao) return;
            const info = extrairEstruturaFoco(focoDocCache, focoUrlAtual);
            if (!info.ddlFree || !info.btnFree || !info.form) return;

            const textoSelecionado = selFree.options[selFree.selectedIndex]
                ? selFree.options[selFree.selectedIndex].textContent
                : '';

            const body = coletarDadosFormularioFoco(focoDocCache, info.form);
            const nomeFree = info.ddlFree.getAttribute('name') || info.ddlFree.id;
            const nomeCareer = info.ddlCareer && (info.ddlCareer.getAttribute('name') || info.ddlCareer.id);
            const nomeExtras = info.ddlExtras && (info.ddlExtras.getAttribute('name') || info.ddlExtras.id);
            const nomeBtn = info.btnFree.getAttribute('name') || info.btnFree.id;

            if (nomeFree) body.set(nomeFree, selFree.value);
            if (nomeCareer) body.set(nomeCareer, selCareer.value);
            if (nomeExtras && selExtras.style.display !== 'none') body.set(nomeExtras, selExtras.value);
            if (nomeBtn) body.set(nomeBtn, info.btnFree.getAttribute('value') || 'Selecionar');
            body.set('__EVENTTARGET', '');
            body.set('__EVENTARGUMENT', '');

            definirEstadoDrawerCarregando(drawer, true, 'Salvando foco de tempo livre...', '#4b5563');
            try {
                const novoDoc = await enviarRequisicaoFoco(body);
                const novaInfo = sincronizarDrawerComDoc(novoDoc, focoUrlAtual);
                if (novaInfo && novaInfo.textoErro) {
                    definirEstadoDrawerCarregando(drawer, false, novaInfo.textoErro, '#b91c1c');
                    return;
                }
                atualizarTextoFocoNaTela('free', textoSelecionado);
                definirEstadoDrawerCarregando(drawer, false, 'Foco de tempo livre salvo! Atualizando tela...', '#166534');
                window.location.reload();
            } catch (err) {
                definirEstadoDrawerCarregando(drawer, false, err.message || 'Erro ao salvar foco.', '#b91c1c');
            }
        });

        // Salvar foco de carreira
        btnCareerSave.addEventListener('click', async () => {
            if (!focoDocCache || focoEmRequisicao) return;
            const info = extrairEstruturaFoco(focoDocCache, focoUrlAtual);
            if (!info.ddlCareer || !info.btnCareer || !info.form) return;

            const textoSelecionado = selCareer.options[selCareer.selectedIndex]
                ? selCareer.options[selCareer.selectedIndex].textContent
                : '';

            const body = coletarDadosFormularioFoco(focoDocCache, info.form);
            const nomeFree = info.ddlFree && (info.ddlFree.getAttribute('name') || info.ddlFree.id);
            const nomeCareer = info.ddlCareer.getAttribute('name') || info.ddlCareer.id;
            const nomeExtras = info.ddlExtras && (info.ddlExtras.getAttribute('name') || info.ddlExtras.id);
            const nomeBtn = info.btnCareer.getAttribute('name') || info.btnCareer.id;

            if (nomeFree) body.set(nomeFree, selFree.value);
            if (nomeCareer) body.set(nomeCareer, selCareer.value);
            if (nomeExtras && selExtras.style.display !== 'none') body.set(nomeExtras, selExtras.value);
            if (nomeBtn) body.set(nomeBtn, info.btnCareer.getAttribute('value') || 'Selecionar');
            body.set('__EVENTTARGET', '');
            body.set('__EVENTARGUMENT', '');

            definirEstadoDrawerCarregando(drawer, true, 'Salvando foco de carreira...', '#4b5563');
            try {
                const novoDoc = await enviarRequisicaoFoco(body);
                const novaInfo = sincronizarDrawerComDoc(novoDoc, focoUrlAtual);
                if (novaInfo && novaInfo.textoErro) {
                    definirEstadoDrawerCarregando(drawer, false, novaInfo.textoErro, '#b91c1c');
                    return;
                }
                atualizarTextoFocoNaTela('career', textoSelecionado);
                definirEstadoDrawerCarregando(drawer, false, 'Foco de carreira salvo! Atualizando tela...', '#166534');
                window.location.reload();
            } catch (err) {
                definirEstadoDrawerCarregando(drawer, false, err.message || 'Erro ao salvar foco.', '#b91c1c');
            }
        });

        return drawer;
    }

    function obterRotuloCurtoAtitude(box, selects) {
        const nomes = selects.map(s => `${s.getAttribute('name') || ''} ${s.id || ''}`).join(' ');
        if (/ddlAttitudes/i.test(nomes)) return 'Atitude';
        if (/ddlTourBusPreference/i.test(nomes)) return 'Ônibus de turnê';
        if (/ddlHotelBehaviours/i.test(nomes)) return 'Hotel';
        if (/ddlGroupies/i.test(nomes)) return 'Groupies';
        if (/ddlDefaultTravelPrimary|ddlDefaultTravelSecondary/i.test(nomes)) return 'Transporte padrão';
        if (/ddlArrivalOptions/i.test(nomes)) return 'Chegada';

        const h2 = box.querySelector(':scope > h2, h2');
        const titulo = limparTexto(h2 ? h2.textContent : '');
        return titulo || 'Preferência';
    }

    function extrairSecoesAtitude(doc, urlBase) {
        const scope = doc.getElementById('ppm-content') || doc.body;
        if (!scope) return { form: null, actionUrl: urlBase, secoes: [], textoErro: '' };

        const form = scope.querySelector('form') || doc.querySelector('form');
        const boxes = Array.from(scope.querySelectorAll('.box'));
        const secoes = [];

        boxes.forEach(box => {
            if (box.classList.contains('charPresBox')) return;
            const selects = Array.from(box.querySelectorAll('select')).filter(sel => sel.closest('.box') === box);
            if (selects.length === 0) return;

            const btnSubmit = box.querySelector('input[type="submit"], button[type="submit"]');
            if (!btnSubmit) return;

            secoes.push({
                rotulo: obterRotuloCurtoAtitude(box, selects),
                selects,
                btnSubmit
            });
        });

        const erros = Array.from(
            doc.querySelectorAll('.error, .notification-error, .notificationError, .validation-summary-errors')
        ).map(el => limparTexto(el.textContent)).filter(Boolean);

        return {
            form,
            actionUrl: resolverActionFormularioFoco(form, urlBase),
            secoes,
            textoErro: erros.join(' ')
        };
    }

    function definirEstadoDrawerAtitude(drawer, carregando, textoStatus = '', corStatus = '#4b5563') {
        if (!drawer) return;
        atitudeEmRequisicao = carregando;
        drawer.querySelectorAll('select, button').forEach(el => {
            el.disabled = carregando;
        });
        const statusEl = drawer.querySelector('.pm-cr-foco-status');
        if (statusEl && textoStatus !== null) {
            statusEl.textContent = textoStatus;
            statusEl.style.color = corStatus;
        }
    }

    async function enviarRequisicaoAtitude(body) {
        const targetUrl = atitudeActionUrlCache || atitudeUrlAtual;
        const res = await fetch(targetUrl, {
            method: 'POST',
            credentials: 'include',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded'
            },
            body: body.toString()
        });
        if (!res.ok) {
            throw new Error(`Falha ao salvar preferência (HTTP ${res.status}).`);
        }
        const html = await res.text();
        verificarSessaoAtivaFoco(res, html);
        return new DOMParser().parseFromString(html, 'text/html');
    }

    function renderizarSecoesDrawerAtitude(drawer, doc, urlBase) {
        const rowsContainer = drawer.querySelector('.pm-cr-atitude-rows');
        if (!rowsContainer) return null;

        const info = extrairSecoesAtitude(doc, urlBase);
        atitudeDocCache = doc;
        atitudeActionUrlCache = info.actionUrl;
        rowsContainer.innerHTML = '';

        const mapaSelectsUI = new Map();

        info.secoes.forEach(secao => {
            const row = document.createElement('div');
            row.className = 'pm-cr-foco-row';

            const lbl = document.createElement('span');
            lbl.className = 'pm-cr-foco-label pm-cr-atitude-label';
            lbl.textContent = `${secao.rotulo}:`;

            const selWrap = document.createElement('div');
            selWrap.className = 'pm-cr-foco-selects';

            secao.selects.forEach(selOrig => {
                const selUI = document.createElement('select');
                const chaveSel = selOrig.getAttribute('name') || selOrig.id;
                popularSelectFoco(selUI, selOrig);
                if (chaveSel) {
                    mapaSelectsUI.set(chaveSel, selUI);
                }

                const onchangeAttr = selOrig.getAttribute('onchange') || '';
                if (/__doPostBack/i.test(onchangeAttr)) {
                    selUI.addEventListener('change', async () => {
                        if (!atitudeDocCache || atitudeEmRequisicao || !info.form) return;
                        const matchPb = onchangeAttr.match(/__doPostBack\(\\?['"]([^'"\\]+)\\?['"]\s*,\s*\\?['"]([^'"\\]*)\\?['"]\)/i);
                        const target = matchPb ? matchPb[1] : chaveSel;
                        const arg = matchPb ? matchPb[2] : '';

                        const body = coletarDadosFormularioFoco(atitudeDocCache, info.form);
                        mapaSelectsUI.forEach((s, k) => body.set(k, s.value));
                        if (target) body.set('__EVENTTARGET', target);
                        body.set('__EVENTARGUMENT', arg);

                        definirEstadoDrawerAtitude(drawer, true, `Atualizando ${secao.rotulo}...`, '#4b5563');
                        try {
                            const novoDoc = await enviarRequisicaoAtitude(body);
                            renderizarSecoesDrawerAtitude(drawer, novoDoc, atitudeUrlAtual);
                            definirEstadoDrawerAtitude(drawer, false, '', '#4b5563');
                        } catch (err) {
                            definirEstadoDrawerAtitude(drawer, false, err.message || 'Erro ao atualizar opções.', '#b91c1c');
                        }
                    });
                }

                selWrap.appendChild(selUI);
            });

            const btnSave = document.createElement('button');
            btnSave.type = 'button';
            btnSave.className = 'pm-cr-foco-btn';
            btnSave.textContent = 'Salvar';
            btnSave.title = `Salvar ${secao.rotulo}`;

            btnSave.addEventListener('click', async () => {
                if (!atitudeDocCache || atitudeEmRequisicao || !info.form) return;

                const body = coletarDadosFormularioFoco(atitudeDocCache, info.form);
                mapaSelectsUI.forEach((s, k) => body.set(k, s.value));

                const nomeBtn = secao.btnSubmit.getAttribute('name') || secao.btnSubmit.id;
                if (nomeBtn) {
                    body.set(nomeBtn, secao.btnSubmit.getAttribute('value') || 'Salvar');
                }
                body.set('__EVENTTARGET', '');
                body.set('__EVENTARGUMENT', '');

                definirEstadoDrawerAtitude(drawer, true, `Salvando ${secao.rotulo}...`, '#4b5563');
                try {
                    const novoDoc = await enviarRequisicaoAtitude(body);
                    const novaInfo = renderizarSecoesDrawerAtitude(drawer, novoDoc, atitudeUrlAtual);
                    if (novaInfo && novaInfo.textoErro) {
                        definirEstadoDrawerAtitude(drawer, false, novaInfo.textoErro, '#b91c1c');
                        return;
                    }
                    definirEstadoDrawerAtitude(drawer, false, `${secao.rotulo} salvo! Atualizando tela...`, '#166534');
                    window.location.reload();
                } catch (err) {
                    definirEstadoDrawerAtitude(drawer, false, err.message || `Erro ao salvar ${secao.rotulo}.`, '#b91c1c');
                }
            });

            row.appendChild(lbl);
            row.appendChild(selWrap);
            row.appendChild(btnSave);
            rowsContainer.appendChild(row);
        });

        return info;
    }

    async function carregarOpcoesAtitude(drawer, forcarReload = false) {
        if (!atitudeUrlAtual || atitudeEmRequisicao) return;
        if (!forcarReload && atitudeDocCache) {
            renderizarSecoesDrawerAtitude(drawer, atitudeDocCache, atitudeUrlAtual);
            definirEstadoDrawerAtitude(drawer, false, 'Pronto para alterar.', '#4b5563');
            return;
        }

        definirEstadoDrawerAtitude(drawer, true, 'Carregando opções de atitude e preferências...', '#4b5563');
        try {
            const res = await fetch(atitudeUrlAtual, { credentials: 'include' });
            if (!res.ok) {
                throw new Error(`Falha ao abrir página de atitude (HTTP ${res.status}).`);
            }
            const html = await res.text();
            verificarSessaoAtivaFoco(res, html);
            const doc = new DOMParser().parseFromString(html, 'text/html');
            const info = renderizarSecoesDrawerAtitude(drawer, doc, atitudeUrlAtual);

            if (!info || info.secoes.length === 0) {
                throw new Error('Nenhuma opção encontrada na página de Atitude.');
            }
            definirEstadoDrawerAtitude(drawer, false, '', '#4b5563');
        } catch (err) {
            definirEstadoDrawerAtitude(drawer, false, err.message || 'Erro ao carregar preferências.', '#b91c1c');
        }
    }

    function construirDrawerAtitude(urlAtitude) {
        const drawer = document.createElement('div');
        drawer.id = ATITUDE_DRAWER_ID;
        drawer.className = 'box pm-cr-inline-drawer pm-ba-ignore';
        drawer.style.display = 'none';

        const rowsContainer = document.createElement('div');
        rowsContainer.className = 'pm-cr-atitude-rows';

        const footer = document.createElement('div');
        footer.className = 'pm-cr-foco-footer';

        const statusEl = document.createElement('span');
        statusEl.className = 'pm-cr-foco-status';

        const linkFull = document.createElement('a');
        linkFull.className = 'pm-cr-foco-link';
        linkFull.href = urlAtitude;
        linkFull.textContent = 'Abrir página completa ↗';

        footer.appendChild(statusEl);
        footer.appendChild(linkFull);

        drawer.appendChild(rowsContainer);
        drawer.appendChild(footer);

        return drawer;
    }

    function formatarNivelAtributoClonado(celulaNivel) {
        const clone = clonarSemIds(celulaNivel);
        if (!clone) return document.createElement('span');

        clone.querySelectorAll('a[href*="Scoring"]').forEach(link => {
            const title = (link.getAttribute('title') || '').trim();
            const match = title.match(/^(\d+)\s*\/\s*\d+/);
            if (!match) return;
            const sufixo = `(${match[1]})`;
            const txt = limparTexto(link.textContent);
            if (txt && !txt.endsWith(sufixo)) {
                link.textContent = `${txt} ${sufixo}`;
            }
        });

        clone.querySelectorAll('div[class*="rogressBar"]').forEach(barra => {
            const title = (barra.getAttribute('title') || '').trim();
            const match = title.match(/(-?\d+(?:[.,]\d+)?)\s*%/);
            if (!match) return;
            const inner = Array.from(barra.children).find(ch => ch.tagName === 'DIV');
            if (!inner || inner.querySelector('.pm-ba-pct')) return;
            const span = document.createElement('span');
            span.className = 'pm-ba-pct';
            span.style.cssText = 'text-align:center;font-weight:400;font-size:smaller;white-space:nowrap;';
            span.textContent = `\u00A0${match[1]}%`;
            inner.appendChild(span);
        });

        return clone;
    }

    function obterRotuloCurtoSecaoAprimorar(box, selects, btnSubmit) {
        const nomes = selects.map(s => `${s.getAttribute('name') || ''} ${s.id || ''}`).join(' ');
        const h2 = box.querySelector(':scope > h2, h2');
        const titulo = limparTexto(h2 ? h2.textContent : '');
        const btnTexto = limparTexto(btnSubmit ? (btnSubmit.value || btnSubmit.textContent) : '');

        if (/ddlSkills/i.test(nomes) || /habilidades|skills/i.test(titulo)) return 'Habilidades';
        if (/song/i.test(nomes) || /m[úu]sicas|songs/i.test(titulo)) return 'Músicas';
        if (/recipe/i.test(nomes) || /receita|recipe/i.test(titulo) || /receita|recipe/i.test(btnTexto)) return 'Receita';
        return titulo || 'Aprimorar';
    }

    function extrairEstruturaAprimorar(doc, urlBase) {
        const scope = doc.getElementById('ppm-content') || doc.body;
        if (!scope) return { form: null, actionUrl: urlBase, xpTexto: '', atributos: [], secoesSelects: [], textoErro: '' };

        const form = scope.querySelector('form') || doc.querySelector('form');
        const tableAttr = doc.getElementById('tableattributes');
        const boxAttr = tableAttr ? tableAttr.closest('.box') : null;

        let xpTexto = '';
        if (tableAttr && tableAttr.previousElementSibling) {
            const prev = tableAttr.previousElementSibling;
            const strong = prev.querySelector('strong');
            const mXp = limparTexto(prev.textContent).match(/(\d+)\s*(?:xp|pontos?\s+de\s+experi[êe]ncia|experience\s+points)/i);
            if (strong && /^\d+$/.test(limparTexto(strong.textContent))) {
                xpTexto = limparTexto(strong.textContent);
            } else if (mXp && mXp[1]) {
                xpTexto = mXp[1];
            }
        }

        const atributos = [];
        if (tableAttr) {
            Array.from(tableAttr.querySelectorAll('tr')).forEach(tr => {
                if (tr.querySelector('th')) return;
                const tds = Array.from(tr.children).filter(c => c.tagName === 'TD');
                if (tds.length < 2) return;

                const btnBoost = tr.querySelector('input[name$="btnBoostAttribute"], input[type="submit"], button[type="submit"]');
                atributos.push({
                    nomeNode: clonarSemIds(tds[0]),
                    nivelNode: formatarNivelAtributoClonado(tds[1]),
                    custoTexto: tds[2] ? limparTexto(tds[2].textContent) : '',
                    btnBoost
                });
            });
        }

        const secoesSelects = [];
        Array.from(scope.querySelectorAll('.box')).forEach(box => {
            if (box.classList.contains('charPresBox') || box === boxAttr) return;
            const selects = Array.from(box.querySelectorAll('select')).filter(sel => sel.closest('.box') === box);
            if (selects.length === 0) return;

            const btnSubmit = box.querySelector('input[type="submit"], button[type="submit"]');
            if (!btnSubmit) return;

            const rotulo = obterRotuloCurtoSecaoAprimorar(box, selects, btnSubmit);
            const btnLabelRaw = limparTexto(btnSubmit.getAttribute('value') || btnSubmit.textContent || 'Aprimorar');
            const textoBotao = /receita|recipe/i.test(btnLabelRaw) ? btnLabelRaw : 'Aprimorar';

            secoesSelects.push({
                rotulo,
                selects,
                btnSubmit,
                textoBotao
            });
        });

        const erros = Array.from(
            doc.querySelectorAll('.error, .notification-error, .notificationError, .validation-summary-errors')
        ).map(el => limparTexto(el.textContent)).filter(Boolean);

        return {
            form,
            actionUrl: resolverActionFormularioFoco(form, urlBase),
            xpTexto,
            atributos,
            secoesSelects,
            textoErro: erros.join(' ')
        };
    }

    function definirEstadoDrawerAprimorar(drawer, carregando, textoStatus = '', corStatus = '#4b5563') {
        if (!drawer) return;
        aprimorarEmRequisicao = carregando;
        drawer.querySelectorAll('select, button').forEach(el => {
            el.disabled = carregando;
        });
        const statusEl = drawer.querySelector('.pm-cr-foco-status');
        if (statusEl && textoStatus !== null) {
            statusEl.textContent = textoStatus;
            statusEl.style.color = corStatus;
        }
    }

    async function enviarRequisicaoAprimorar(body) {
        const targetUrl = aprimorarActionUrlCache || aprimorarUrlAtual;
        const res = await fetch(targetUrl, {
            method: 'POST',
            credentials: 'include',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded'
            },
            body: body.toString()
        });
        if (!res.ok) {
            throw new Error(`Falha ao enviar aprimoramento (HTTP ${res.status}).`);
        }
        const html = await res.text();
        verificarSessaoAtivaFoco(res, html);
        return new DOMParser().parseFromString(html, 'text/html');
    }

    function renderizarDrawerAprimorar(drawer, doc, urlBase) {
        const corpoContainer = drawer.querySelector('.pm-cr-aprimorar-body');
        if (!corpoContainer) return null;

        const info = extrairEstruturaAprimorar(doc, urlBase);
        aprimorarDocCache = doc;
        aprimorarActionUrlCache = info.actionUrl;
        corpoContainer.innerHTML = '';

        const mapaSelectsUI = new Map();

        if (info.xpTexto) {
            const xpBar = document.createElement('div');
            xpBar.className = 'pm-cr-aprimorar-xp';
            xpBar.innerHTML = `<strong>XP disponível:</strong> ${info.xpTexto}`;
            corpoContainer.appendChild(xpBar);
        }

        // Janela 1: Tabela de atributos
        if (info.atributos.length > 0) {
            const table = document.createElement('table');
            table.className = 'pm-cr-attr-table';

            const thead = document.createElement('thead');
            thead.innerHTML = '<tr><th>Atributo</th><th>Nível</th><th>Custo</th><th></th></tr>';
            table.appendChild(thead);

            const tbody = document.createElement('tbody');
            info.atributos.forEach(attr => {
                const tr = document.createElement('tr');

                const tdNome = document.createElement('td');
                while (attr.nomeNode.firstChild) tdNome.appendChild(attr.nomeNode.firstChild);

                const tdNivel = document.createElement('td');
                while (attr.nivelNode.firstChild) tdNivel.appendChild(attr.nivelNode.firstChild);

                const tdCusto = document.createElement('td');
                tdCusto.textContent = attr.custoTexto;

                const tdAcao = document.createElement('td');
                tdAcao.className = 'pm-cr-attr-action';

                if (attr.btnBoost && info.form) {
                    const btnAttr = document.createElement('button');
                    btnAttr.type = 'button';
                    btnAttr.className = 'pm-cr-foco-btn';
                    btnAttr.textContent = limparTexto(attr.btnBoost.getAttribute('value') || 'Aprimorar');
                    btnAttr.addEventListener('click', async () => {
                        if (!aprimorarDocCache || aprimorarEmRequisicao) return;
                        const body = coletarDadosFormularioFoco(aprimorarDocCache, info.form);
                        mapaSelectsUI.forEach((s, k) => body.set(k, s.value));

                        const nomeBtn = attr.btnBoost.getAttribute('name') || attr.btnBoost.id;
                        const onclickBtn = attr.btnBoost.getAttribute('onclick') || '';
                        if (nomeBtn) {
                            body.set(nomeBtn, attr.btnBoost.getAttribute('value') || 'Aprimorar');
                            body.set('__EVENTTARGET', '');
                            body.set('__EVENTARGUMENT', '');
                        } else if (/__doPostBack/i.test(onclickBtn)) {
                            const matchPb = onclickBtn.match(/__doPostBack\(\\?['"]([^'"\\]+)\\?['"]\s*,\s*\\?['"]([^'"\\]*)\\?['"]\)/i);
                            if (matchPb) {
                                body.set('__EVENTTARGET', matchPb[1]);
                                body.set('__EVENTARGUMENT', matchPb[2] || '');
                            }
                        }

                        definirEstadoDrawerAprimorar(drawer, true, 'Aprimorando atributo...', '#4b5563');
                        try {
                            const novoDoc = await enviarRequisicaoAprimorar(body);
                            const novaInfo = renderizarDrawerAprimorar(drawer, novoDoc, aprimorarUrlAtual);
                            if (novaInfo && novaInfo.textoErro) {
                                definirEstadoDrawerAprimorar(drawer, false, novaInfo.textoErro, '#b91c1c');
                                return;
                            }
                            definirEstadoDrawerAprimorar(drawer, false, 'Atributo aprimorado! Atualizando tela...', '#166534');
                            window.location.reload();
                        } catch (err) {
                            definirEstadoDrawerAprimorar(drawer, false, err.message || 'Erro ao aprimorar atributo.', '#b91c1c');
                        }
                    });
                    tdAcao.appendChild(btnAttr);
                }

                tr.appendChild(tdNome);
                tr.appendChild(tdNivel);
                tr.appendChild(tdCusto);
                tr.appendChild(tdAcao);
                tbody.appendChild(tr);
            });

            table.appendChild(tbody);
            corpoContainer.appendChild(table);
        }

        // Janelas 2, 3 e 4: Habilidades, Músicas e Descobrir Receita
        info.secoesSelects.forEach(secao => {
            const row = document.createElement('div');
            row.className = 'pm-cr-foco-row';

            const lbl = document.createElement('span');
            lbl.className = 'pm-cr-foco-label pm-cr-atitude-label';
            lbl.textContent = `${secao.rotulo}:`;

            const selWrap = document.createElement('div');
            selWrap.className = 'pm-cr-foco-selects';

            secao.selects.forEach(selOrig => {
                const selUI = document.createElement('select');
                const chaveSel = selOrig.getAttribute('name') || selOrig.id;
                popularSelectFoco(selUI, selOrig);
                if (chaveSel) {
                    mapaSelectsUI.set(chaveSel, selUI);
                }

                const onchangeAttr = selOrig.getAttribute('onchange') || '';
                if (/__doPostBack/i.test(onchangeAttr)) {
                    selUI.addEventListener('change', async () => {
                        if (!aprimorarDocCache || aprimorarEmRequisicao || !info.form) return;
                        const matchPb = onchangeAttr.match(/__doPostBack\(\\?['"]([^'"\\]+)\\?['"]\s*,\s*\\?['"]([^'"\\]*)\\?['"]\)/i);
                        const target = matchPb ? matchPb[1] : chaveSel;
                        const arg = matchPb ? matchPb[2] : '';

                        const body = coletarDadosFormularioFoco(aprimorarDocCache, info.form);
                        mapaSelectsUI.forEach((s, k) => body.set(k, s.value));
                        if (target) body.set('__EVENTTARGET', target);
                        body.set('__EVENTARGUMENT', arg);

                        definirEstadoDrawerAprimorar(drawer, true, `Atualizando ${secao.rotulo}...`, '#4b5563');
                        try {
                            const novoDoc = await enviarRequisicaoAprimorar(body);
                            renderizarDrawerAprimorar(drawer, novoDoc, aprimorarUrlAtual);
                            definirEstadoDrawerAprimorar(drawer, false, '', '#4b5563');
                        } catch (err) {
                            definirEstadoDrawerAprimorar(drawer, false, err.message || 'Erro ao atualizar opções.', '#b91c1c');
                        }
                    });
                }

                selWrap.appendChild(selUI);
            });

            const btnSecao = document.createElement('button');
            btnSecao.type = 'button';
            btnSecao.className = 'pm-cr-foco-btn';
            btnSecao.textContent = secao.textoBotao;
            btnSecao.title = secao.textoBotao;

            btnSecao.addEventListener('click', async () => {
                if (!aprimorarDocCache || aprimorarEmRequisicao || !info.form) return;

                const body = coletarDadosFormularioFoco(aprimorarDocCache, info.form);
                mapaSelectsUI.forEach((s, k) => body.set(k, s.value));

                const nomeBtn = secao.btnSubmit.getAttribute('name') || secao.btnSubmit.id;
                if (nomeBtn) {
                    body.set(nomeBtn, secao.btnSubmit.getAttribute('value') || secao.textoBotao);
                }
                body.set('__EVENTTARGET', '');
                body.set('__EVENTARGUMENT', '');

                definirEstadoDrawerAprimorar(drawer, true, `Processando ${secao.rotulo}...`, '#4b5563');
                try {
                    const novoDoc = await enviarRequisicaoAprimorar(body);
                    const novaInfo = renderizarDrawerAprimorar(drawer, novoDoc, aprimorarUrlAtual);
                    if (novaInfo && novaInfo.textoErro) {
                        definirEstadoDrawerAprimorar(drawer, false, novaInfo.textoErro, '#b91c1c');
                        return;
                    }
                    definirEstadoDrawerAprimorar(drawer, false, `${secao.rotulo} atualizado! Atualizando tela...`, '#166534');
                    window.location.reload();
                } catch (err) {
                    definirEstadoDrawerAprimorar(drawer, false, err.message || `Erro em ${secao.rotulo}.`, '#b91c1c');
                }
            });

            row.appendChild(lbl);
            row.appendChild(selWrap);
            row.appendChild(btnSecao);
            corpoContainer.appendChild(row);
        });

        return info;
    }

    async function carregarOpcoesAprimorar(drawer, forcarReload = false) {
        if (!aprimorarUrlAtual || aprimorarEmRequisicao) return;
        if (!forcarReload && aprimorarDocCache) {
            renderizarDrawerAprimorar(drawer, aprimorarDocCache, aprimorarUrlAtual);
            definirEstadoDrawerAprimorar(drawer, false, 'Pronto para aprimorar.', '#4b5563');
            return;
        }

        definirEstadoDrawerAprimorar(drawer, true, 'Carregando opções de aprimoramento...', '#4b5563');
        try {
            const res = await fetch(aprimorarUrlAtual, { credentials: 'include' });
            if (!res.ok) {
                throw new Error(`Falha ao abrir página Aprimorar (HTTP ${res.status}).`);
            }
            const html = await res.text();
            verificarSessaoAtivaFoco(res, html);
            const doc = new DOMParser().parseFromString(html, 'text/html');
            const info = renderizarDrawerAprimorar(drawer, doc, aprimorarUrlAtual);

            if (!info || (info.atributos.length === 0 && info.secoesSelects.length === 0)) {
                throw new Error('Nenhuma opção encontrada na página Aprimorar.');
            }
            definirEstadoDrawerAprimorar(drawer, false, '', '#4b5563');
        } catch (err) {
            definirEstadoDrawerAprimorar(drawer, false, err.message || 'Erro ao carregar página Aprimorar.', '#b91c1c');
        }
    }

    function construirDrawerAprimorar(urlAprimorar) {
        const drawer = document.createElement('div');
        drawer.id = APRIMORAR_DRAWER_ID;
        drawer.className = 'box pm-cr-inline-drawer pm-ba-ignore';
        drawer.style.display = 'none';

        const corpoContainer = document.createElement('div');
        corpoContainer.className = 'pm-cr-aprimorar-body';

        const footer = document.createElement('div');
        footer.className = 'pm-cr-foco-footer';

        const statusEl = document.createElement('span');
        statusEl.className = 'pm-cr-foco-status';

        const linkFull = document.createElement('a');
        linkFull.className = 'pm-cr-foco-link';
        linkFull.href = urlAprimorar;
        linkFull.textContent = 'Abrir página completa ↗';

        footer.appendChild(statusEl);
        footer.appendChild(linkFull);

        drawer.appendChild(corpoContainer);
        drawer.appendChild(footer);

        return drawer;
    }

    const FALLBACK_BBCODE_POR_ROTULO = [
        [/^negrito$|^bold$/i, '[b]', '[/b]'],
        [/^it[áa]lico$|^italic$/i, '[i]', '[/i]'],
        [/^sublinhado$|^underline$/i, '[u]', '[/u]'],
        [/^quebra$|^break$|^line\s*break$/i, '[br]', ''],
        [/^r[ée]gua\s+horizontal$|^horizontal\s+rule$|^rule$/i, '[hr]', ''],
        [/^cita[çc][ãa]o$|^quote$/i, '[quote]', '[/quote]'],
        [/^fixo$|^fixed$|^monospace/i, '[fixed]', '[/fixed]'],
        [/^texto\s+oculto$|^spoiler$|^hidden\s*text$/i, '[spoiler]', '[/spoiler]'],
        [/^link\s+em\s+imagem$|^image\s+link$/i, '[url=https://][img]', '[/img][/url]'],
        [/^link$|^url$/i, '[url=https://]', '[/url]'],
        [/^imagem$|^image$/i, '[img]', '[/img]'],
        [/^artista$|^artist$/i, '[artistid= name=]', ''],
        [/^blog$/i, '[blogid= name=]', ''],
        [/^atividade$|^activity$/i, '[activityid= name=]', ''],
        [/^personagem$|^character$/i, '[charid= name=]', ''],
        [/^cidade$|^city$/i, '[cityid= name=]', ''],
        [/^companhia$|^company$/i, '[companyid= name=]', ''],
        [/^competi[çc][ãa]o$|^competition$/i, '[competitionid= name=]', ''],
        [/^local$|^locale$/i, '[localeid= name=]', ''],
        [/^mensagem$|^message$/i, '[messageid= name=]', ''],
        [/^disco$|^record$|^album$/i, '[recordid= name=]', ''],
        [/^can[çc][ãa]o$|^song$/i, '[songid= name=]', ''],
        [/^clube\s+social$|^social\s+club$|^club$/i, '[clubid= name=]', ''],
        [/^casamento$|^marriage$/i, '[marriageid= name=]', ''],
        [/^artigo$|^article$/i, '[articleid= name=]', '']
    ];

    const FALLBACK_EMOJI_POR_CHAVE = [
        [/wink/i, ';)'],
        [/grin|bigsmile|happy/i, ':D'],
        [/cool|sunglass/i, '8)'],
        [/kiss|heart/i, ':*'],
        [/neutral|straight/i, ':|'],
        [/confus|unsure|slant/i, ':/'],
        [/sad|frown/i, ':('],
        [/laugh|lol|xd/i, ':))'],
        [/cry|tear/i, ';('],
        [/angry|mad/i, ':@'],
        [/roll|eye/i, '8|'],
        [/blush|shy|red/i, ':$'],
        [/sleep|tired|zzz/i, '|-)'],
        [/evil|devil/i, '>:)'],
        [/grimace|tooth|teeth|eek/i, ':E'],
        [/tongue|razz/i, ':P'],
        [/smile/i, ':)']
    ];

    function inserirTextoNoTextarea(textarea, abertura, fechamento = '') {
        if (!textarea) return;
        const start = typeof textarea.selectionStart === 'number' ? textarea.selectionStart : textarea.value.length;
        const end = typeof textarea.selectionEnd === 'number' ? textarea.selectionEnd : textarea.value.length;
        const scrollTop = textarea.scrollTop;
        const antes = textarea.value.slice(0, start);
        const selecionado = textarea.value.slice(start, end);
        const depois = textarea.value.slice(end);

        const insercao = fechamento ? `${abertura}${selecionado}${fechamento}` : abertura;
        textarea.value = `${antes}${insercao}${depois}`;

        if (fechamento) {
            const novoPos = selecionado
                ? start + insercao.length
                : start + abertura.length;
            textarea.selectionStart = novoPos;
            textarea.selectionEnd = novoPos;
        } else {
            const novoPos = start + insercao.length;
            textarea.selectionStart = novoPos;
            textarea.selectionEnd = novoPos;
        }

        textarea.scrollTop = scrollTop;
        textarea.focus();
        textarea.dispatchEvent(new Event('input', { bubbles: true }));
    }

    function extrairLiteraisTexto(codigo) {
        const literais = [];
        if (!codigo) return literais;
        const rx = /(['"])((?:\\.|(?!\1).)*)\1/g;
        let m;
        while ((m = rx.exec(codigo)) !== null) {
            const val = m[2].replace(/\\(['"\\])/g, '$1');
            literais.push(val);
        }
        return literais;
    }

    function resolverInsercaoToolbar(el, ehEmoji, rotulo) {
        const dataOpen = el.getAttribute('data-open') || el.getAttribute('data-tag') || el.getAttribute('data-bbcode') || '';
        const dataClose = el.getAttribute('data-close') || '';
        const dataSmiley = el.getAttribute('data-smiley') || el.getAttribute('data-insert') || '';
        if (dataOpen) return { open: dataOpen, close: dataClose };
        if (dataSmiley) return { open: dataSmiley, close: '' };

        const handlerStr = `${el.getAttribute('onclick') || ''} ${el.getAttribute('href') || ''}`;
        const literais = extrairLiteraisTexto(handlerStr);

        if (!ehEmoji) {
            const tags = literais.filter(s => /^\[[^\]]+\]$/.test(s.trim()) || /\[[^\]]+\]/.test(s));
            if (tags.length >= 2) {
                return { open: tags[0], close: tags[1] };
            }
            if (tags.length === 1) {
                const t = tags[0];
                if (/^\[[a-z]+\]$/i.test(t) && !/^\[(?:br|hr)\]$/i.test(t)) {
                    return { open: t, close: t.replace(/^\[/, '[/') };
                }
                return { open: t, close: '' };
            }

            const rotuloLimpo = limparTexto(rotulo);
            for (const [rx, open, close] of FALLBACK_BBCODE_POR_ROTULO) {
                if (rx.test(rotuloLimpo)) {
                    return { open, close };
                }
            }
            return null;
        }

        const smileysHandler = literais.filter(s => {
            const t = s.trim();
            if (!t || t.length > 10) return false;
            if (/^(?:ctl\d+|txt|btn|void|return|false|true|javascript)/i.test(t)) return false;
            return /[:;8x=|>\(\)\[\]\*\-\/]/i.test(t);
        });
        if (smileysHandler.length > 0) {
            return { open: ` ${smileysHandler[0].trim()} `, close: '' };
        }

        const img = el.tagName === 'IMG' ? el : el.querySelector('img');
        const altTitle = limparTexto(
            el.getAttribute('title') ||
            el.getAttribute('alt') ||
            (img ? (img.getAttribute('alt') || img.getAttribute('title') || '') : '')
        );
        if (altTitle && altTitle.length <= 8 && /[:;8x=|>\(\)\*\-\/]/i.test(altTitle)) {
            return { open: ` ${altTitle} `, close: '' };
        }

        const chaveSrc = `${altTitle} ${img ? (img.getAttribute('src') || '') : ''}`;
        for (const [rx, code] of FALLBACK_EMOJI_POR_CHAVE) {
            if (rx.test(chaveSrc)) {
                return { open: ` ${code} `, close: '' };
            }
        }
        return altTitle ? { open: ` ${altTitle} `, close: '' } : { open: ' :) ', close: '' };
    }

    function normalizarTextoSeguro(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function renderizarPreviewBBCodeFallback(texto) {
        let html = normalizarTextoSeguro(texto || '');
        html = html
            .replace(/\[hr\]/gi, '<hr style="border:0;border-top:1px solid #d1d5db;margin:6px 0;">')
            .replace(/\[br\]/gi, '<br>')
            .replace(/\[b\]([\s\S]*?)\[\/b\]/gi, '<strong>$1</strong>')
            .replace(/\[i\]([\s\S]*?)\[\/i\]/gi, '<em>$1</em>')
            .replace(/\[u\]([\s\S]*?)\[\/u\]/gi, '<span style="text-decoration:underline;">$1</span>')
            .replace(/\[fixed\]([\s\S]*?)\[\/fixed\]/gi, '<code style="font-family:monospace;">$1</code>')
            .replace(/\[quote\]([\s\S]*?)\[\/quote\]/gi, '<blockquote>$1</blockquote>')
            .replace(/\[spoiler\]([\s\S]*?)\[\/spoiler\]/gi, '<span style="background:#d1d5db;color:#111827;padding:0 3px;border-radius:2px;">$1</span>')
            .replace(/\[url=([^\]]+)\]([\s\S]*?)\[\/url\]/gi, '<a href="$1" target="_blank" rel="noopener noreferrer">$2</a>')
            .replace(/\[img\]([\s\S]*?)\[\/img\]/gi, '<img src="$1" alt="imagem" style="max-width:100%;">')
            .replace(/\[(artistid|charid|characterid|cityid|localeid|blogid|activityid|companyid|competitionid|messageid|recordid|songid|clubid|marriageid|articleid)=([^\s\]]+)\s+name=([^\]]+)\]/gi, '<strong>$3</strong>')
            .replace(/\r?\n/g, '<br>');
        return html || '<em>(Vazio)</em>';
    }

    function extrairDadosCaixaTexto(box, tipoPadrao) {
        if (!box) return null;
        const h2 = box.querySelector('h2');
        const tituloBruto = h2 ? h2.textContent : (tipoPadrao === 'declaracao' ? 'Declaração pública' : 'Trivialidades');
        const temEstrela = Boolean(
            h2 && (
                /\bstar\b|★|☆/i.test(tituloBruto || '') ||
                h2.querySelector('img[alt*="star" i], img[src*="star" i], [class*="star" i]')
            )
        );
        const tituloLimpo = limparTexto(
            String(tituloBruto || '').replace(/\s*(?:★|☆|\bstar\b)\s*$/i, '')
        );
        const titulo = tituloLimpo || (tipoPadrao === 'declaracao' ? 'Declaração pública' : 'Trivialidades');
        const textarea = box.querySelector('textarea');
        if (!textarea) return null;

        const nameTextarea = textarea.getAttribute('name') || textarea.id || '';
        const valorAtual = textarea.value || '';

        const paragrafosIntro = Array.from(box.querySelectorAll('p')).filter(p =>
            !p.querySelector('textarea, input, button') &&
            !/caracteres\s+restantes|remaining|characters\s+left/i.test(limparTexto(p.textContent))
        );
        const descricao = paragrafosIntro.length > 0 ? limparTexto(paragrafosIntro[0].textContent) : '';

        let maxChars = parseInt(textarea.getAttribute('maxlength') || '', 10);
        if (!Number.isFinite(maxChars) || maxChars <= 0) {
            const textoBox = limparTexto(box.textContent);
            const matchRest = textoBox.match(/(?:caracteres\s+restantes|characters\s+remaining|remaining\s+characters)\s*:\s*(-?\d+)/i);
            if (matchRest) {
                const restante = parseInt(matchRest[1], 10);
                const maxMatch = textoBox.match(/\b(100|1000|2000|500)\b/);
                if (maxMatch) {
                    maxChars = parseInt(maxMatch[1], 10);
                } else if (Number.isFinite(restante)) {
                    maxChars = valorAtual.length + restante;
                }
            }
        }
        if (!Number.isFinite(maxChars) || maxChars <= 0) {
            maxChars = tipoPadrao === 'declaracao' ? 100 : 1000;
        }

        const botoesSubmit = Array.from(box.querySelectorAll('input[type="submit"], button[type="submit"], a[onclick*="__doPostBack"], a[href*="__doPostBack"]'));
        const btnPreview = botoesSubmit.find(b => {
            const meta = `${b.id || ''} ${b.getAttribute('name') || ''} ${b.getAttribute('value') || ''} ${limparTexto(b.textContent)}`;
            return /preview|visualiz/i.test(meta);
        }) || null;

        const submitsSalvar = botoesSubmit.filter(b => b !== btnPreview);
        const btnSalvar = submitsSalvar[submitsSalvar.length - 1] || null;

        // Botões BBCode e Emojis (presentes na caixa Trivialidades)
        const botoesBBCode = [];
        const botoesEmoji = [];
        const vistos = new Set();

        const candidatosToolbar = Array.from(box.querySelectorAll('input[type="button"], input[type="image"], button[type="button"], a'));
        candidatosToolbar.forEach(el => {
            if (el === btnSalvar || el === btnPreview) return;
            if (paragrafosIntro.some(p => p.contains(el))) return;
            if (el.closest('div[id*="preview" i], div[class*="preview" i]')) return;

            const img = el.tagName === 'IMG' ? el : el.querySelector('img');
            const href = el.getAttribute('href') || '';
            const onclick = el.getAttribute('onclick') || '';
            const ehLinkNavegacaoPura = el.tagName === 'A' && href && !/^javascript:/i.test(href) && !/__doPostBack|insert|bb|smiley|emoticon|tag/i.test(onclick) && !img;
            if (ehLinkNavegacaoPura) return;

            if (el.tagName === 'INPUT' && el.type === 'image') {
                const acao = resolverInsercaoToolbar(el, true, '');
                if (acao && !vistos.has(el)) {
                    vistos.add(el);
                    botoesEmoji.push({ el, imgSrc: el.getAttribute('src') || '', alt: el.getAttribute('alt') || el.getAttribute('title') || '', acao });
                }
                return;
            }

            if (img && (!limparTexto(el.textContent) || el.tagName === 'A')) {
                const src = img.getAttribute('src') || '';
                if (/preview|visualiz|glasses|eye/i.test(`${src} ${el.id || ''}`)) return;
                const acao = resolverInsercaoToolbar(el, true, '');
                if (acao && !vistos.has(el)) {
                    vistos.add(el);
                    botoesEmoji.push({
                        el,
                        imgSrc: src,
                        alt: img.getAttribute('alt') || img.getAttribute('title') || el.getAttribute('title') || '',
                        acao
                    });
                }
                return;
            }

            const rotulo = limparTexto(el.tagName === 'INPUT' ? (el.getAttribute('value') || '') : el.textContent);
            if (!rotulo) return;
            const acao = resolverInsercaoToolbar(el, false, rotulo);
            if (acao && !vistos.has(el)) {
                vistos.add(el);
                botoesBBCode.push({ el, rotulo, title: el.getAttribute('title') || rotulo, acao });
            }
        });

        // Preview renderizado pelo servidor (após clicar Visualização)
        let previewHtml = '';
        const previewEl = Array.from(box.querySelectorAll('div, p, blockquote')).find(el => {
            if (el === h2 || paragrafosIntro.includes(el)) return false;
            if (el.contains(textarea)) return false;
            const meta = `${el.id || ''} ${el.className || ''}`;
            if (/preview|visualiz/i.test(meta) && !el.querySelector('textarea, input[type="submit"], button[type="submit"]')) {
                return Boolean(limparTexto(el.textContent) || el.querySelector('img, hr'));
            }
            return false;
        }) || null;

        if (previewEl) {
            const clonePrev = clonarSemIds(previewEl);
            previewHtml = clonePrev.innerHTML;
        }

        return {
            box,
            titulo,
            temEstrela,
            descricao,
            textarea,
            nameTextarea,
            valorAtual,
            maxChars,
            btnSalvar,
            btnPreview,
            botoesBBCode,
            botoesEmoji,
            previewHtml
        };
    }

    function extrairEstruturaTextos(doc, urlBase) {
        const escopo = doc.getElementById('ppm-content') || doc.body;
        const boxesComTextarea = Array.from(escopo.querySelectorAll('.box')).filter(b => b.querySelector('textarea'));

        let boxDecl = boxesComTextarea.find(b => {
            const h2 = limparTexto((b.querySelector('h2') || {}).textContent || '');
            const ta = b.querySelector('textarea');
            const meta = `${h2} ${(ta && (ta.id || ta.getAttribute('name'))) || ''}`;
            return /declara|statement|public|speech|status/i.test(meta);
        }) || boxesComTextarea[0] || null;

        let boxTriv = boxesComTextarea.find(b => {
            if (b === boxDecl) return false;
            const h2 = limparTexto((b.querySelector('h2') || {}).textContent || '');
            const ta = b.querySelector('textarea');
            const meta = `${h2} ${(ta && (ta.id || ta.getAttribute('name'))) || ''}`;
            return /trivial|trivia|misc|bio/i.test(meta);
        }) || boxesComTextarea.find(b => b !== boxDecl) || null;

        if (!boxDecl && boxesComTextarea.length > 0) boxDecl = boxesComTextarea[0];
        if (!boxTriv && boxesComTextarea.length > 1) boxTriv = boxesComTextarea[1];

        const form = (boxDecl && boxDecl.closest('form')) || (boxTriv && boxTriv.closest('form')) || doc.querySelector('form');

        const erros = Array.from(
            doc.querySelectorAll('.error, .notification-error, .notificationError, .validation-summary-errors')
        ).map(el => limparTexto(el.textContent)).filter(Boolean);

        return {
            doc,
            form,
            actionUrl: resolverActionFormularioFoco(form, urlBase),
            declaracao: extrairDadosCaixaTexto(boxDecl, 'declaracao'),
            trivialidades: extrairDadosCaixaTexto(boxTriv, 'trivialidades'),
            textoErro: erros.join(' ')
        };
    }

    function definirEstadoDrawerTextos(drawer, carregando, textoStatus = '', corStatus = '#4b5563') {
        if (!drawer) return;
        textosEmRequisicao = carregando;
        drawer.querySelectorAll('button, textarea').forEach(el => {
            el.disabled = carregando;
        });
        const statusEl = drawer.querySelector('.pm-cr-foco-status');
        if (statusEl && textoStatus !== null) {
            statusEl.textContent = textoStatus;
            statusEl.style.color = corStatus;
        }
    }

    async function enviarRequisicaoTextos(body) {
        const targetUrl = textosActionUrlCache || textosUrlAtual;
        const res = await fetch(targetUrl, {
            method: 'POST',
            credentials: 'include',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded'
            },
            body: body.toString()
        });
        if (!res.ok) {
            throw new Error(`Falha ao comunicar com o servidor (HTTP ${res.status}).`);
        }
        const html = await res.text();
        verificarSessaoAtivaFoco(res, html);
        return new DOMParser().parseFromString(html, 'text/html');
    }

    function aplicarTriggerBotaoPostback(body, btnEl, fallbackLabel) {
        if (!btnEl) return;
        const nomeBtn = btnEl.getAttribute('name');
        const onclickBtn = btnEl.getAttribute('onclick') || '';
        const hrefBtn = btnEl.getAttribute('href') || '';
        const handlerPb = `${onclickBtn} ${hrefBtn}`;

        if (nomeBtn && btnEl.tagName !== 'A') {
            body.set(nomeBtn, btnEl.getAttribute('value') || fallbackLabel || '');
            body.set('__EVENTTARGET', '');
            body.set('__EVENTARGUMENT', '');
            return;
        }
        if (/__doPostBack/i.test(handlerPb)) {
            const matchPb = handlerPb.match(/__doPostBack\(\\?['"]([^'"\\]+)\\?['"]\s*,\s*\\?['"]([^'"\\]*)\\?['"]\)/i);
            if (matchPb) {
                body.set('__EVENTTARGET', matchPb[1]);
                body.set('__EVENTARGUMENT', matchPb[2] || '');
                return;
            }
        }
        if (btnEl.id) {
            body.set('__EVENTTARGET', btnEl.id.replace(/_/g, '$'));
            body.set('__EVENTARGUMENT', '');
        }
    }

    function atualizarTextoDeclaracaoNaTela(novoTexto) {
        if (!presCache || !presCache.balaoDeclaracao) return;
        const balao = presCache.balaoDeclaracao;
        const textoLimpo = String(novoTexto || '').trim();
        const link = presCache.linkCanetinha;
        if (!link) return;

        // Mantém o link da canetinha e atualiza o texto ao redor de forma limpa
        const filhos = Array.from(balao.childNodes);
        let atualizou = false;
        filhos.forEach(node => {
            if (node.nodeType === 3 && limparTexto(node.nodeValue)) {
                if (!atualizou) {
                    node.nodeValue = textoLimpo ? `${textoLimpo} ` : '';
                    atualizou = true;
                } else {
                    node.nodeValue = '';
                }
            }
        });
        if (!atualizou && textoLimpo) {
            balao.insertBefore(document.createTextNode(`${textoLimpo} `), link);
        }
    }

    const SVGS_MONOCROMATICOS = {
        estrela: '<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor" aria-hidden="true"><path d="M12 2.5l2.93 5.94 6.56.95-4.74 4.62 1.12 6.53L12 17.45l-5.87 3.09 1.12-6.53L2.51 9.39l6.56-.95L12 2.5z"/></svg>',
        blog: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="14" y2="17"/></svg>',
        diario: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/><line x1="9" y1="7" x2="16" y2="7"/><line x1="9" y1="11" x2="14" y2="11"/></svg>',
        interacoes: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="3"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a3 3 0 0 1 0 5.75"/></svg>',
        rastros: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 10c0 6-9 12-9 12s-9-6-9-12a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>',
        roupas: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.38 3.46L16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z"/></svg>',
        personagem: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>'
    };

    function criarIconeMonocromaticoSpan(tipo, classe = 'pm-cr-h2-icon') {
        const span = document.createElement('span');
        span.className = classe;
        span.dataset.pmCrIcon = tipo;
        span.setAttribute('aria-hidden', 'true');
        span.innerHTML = SVGS_MONOCROMATICOS[tipo] || '';
        return span;
    }

    function identificarTipoIconeJanela(tituloTexto, boxEl) {
        const t = limparTexto(tituloTexto);
        if (/[úu]ltima\s+postagem\s+no\s+blog|latest\s+blog|blog\s+(?:entry|post)/i.test(t)) return 'blog';
        if ((boxEl && boxEl.id === 'pm-diary-box-outros') || /registros\s+do\s+di[áa]rio|diary\s+entries|recent\s+diary/i.test(t)) return 'diario';
        if ((boxEl && boxEl.id === 'pm-diary-box-interacoes') || /intera[çc][õo]es\s+e\s+aten[çc][ãa]o|recent\s+(?:interactions|attention)/i.test(t)) return 'interacoes';
        if (/[úu]ltimos\s+rastros|hot\s+trace|last\s+seen|whereabouts/i.test(t) || (boxEl && boxEl.querySelector('[id$="_pnlHotTrace"]'))) return 'rastros';
        if (/roupas\s+e\s+tatuagens|clothes\s+and\s+tattoos|featured\s+items/i.test(t)) return 'roupas';
        if (/^(?:personagem|character)$/i.test(t) && boxEl && (boxEl.closest('#ppm-sidemenu') || boxEl.querySelector('a[href*="/Character/"]'))) return 'personagem';
        return '';
    }

    function aplicarIconesJanelas() {
        const raizes = [document.getElementById('ppm-content'), document.getElementById('ppm-sidemenu')].filter(Boolean);
        if (raizes.length === 0) return;

        const boxes = raizes.flatMap(raiz => Array.from(raiz.querySelectorAll('.box')));
        boxes.forEach(box => {
            if (box.id === WRAPPER_ID || box.closest(`#${WRAPPER_ID}`) || box.classList.contains('pm-cr-inline-drawer')) return;
            const h2 = box.querySelector(':scope > h2');
            if (!h2) return;

            const tipo = identificarTipoIconeJanela(h2.textContent, box);
            if (!tipo) return;

            const existente = h2.querySelector('.pm-cr-h2-icon');
            if (existente && existente.dataset.pmCrIcon === tipo) return;
            if (existente) existente.remove();

            const iconSpan = criarIconeMonocromaticoSpan(tipo, 'pm-cr-h2-icon');
            const statusSpan = Array.from(h2.children).find(ch =>
                !ch.classList.contains('pm-cr-h2-icon') && /carregando|loading/i.test(ch.textContent || '')
            );
            if (statusSpan) {
                h2.insertBefore(iconSpan, statusSpan);
            } else {
                h2.appendChild(iconSpan);
            }
        });
    }

    function pararObservarTitulosJanelas() {
        if (observerTitulosJanelas) {
            observerTitulosJanelas.disconnect();
            observerTitulosJanelas = null;
        }
    }

    const REGEX_RELOGIO_TOPO = /^(?:Domingo|Segunda(?:-Feira)?|Ter[çc]a(?:-Feira)?|Quarta(?:-Feira)?|Quinta(?:-Feira)?|Sexta(?:-Feira)?|S[áa]bado|Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday)\s+\d{1,2}:\d{2}$/i;

    function extrairIndiceDiaSemana(texto) {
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

    function formatarDataIsoUtc(dt) {
        const y = dt.getUTCFullYear();
        const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
        const d = String(dt.getUTCDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    }

    function resolverDataLocalCidadePorRelogio(textoRelogio) {
        const wd = extrairIndiceDiaSemana(textoRelogio);
        if (wd < 0) return '';
        const agora = new Date();
        const candidatos = [-1, 0, 1].map(offset => new Date(Date.UTC(
            agora.getUTCFullYear(),
            agora.getUTCMonth(),
            agora.getUTCDate() + offset
        )));
        const match = candidatos.find(dt => dt.getUTCDay() === wd);
        return match ? formatarDataIsoUtc(match) : '';
    }

    function lerCacheCalendarioJogo() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY_CALENDARIO);
            if (!raw) return null;
            const obj = JSON.parse(raw);
            if (!obj || !Number.isInteger(obj.gameYear) || !Number.isInteger(obj.gameDay) || !obj.dateKey) {
                return null;
            }
            return obj;
        } catch (_) {
            return null;
        }
    }

    function salvarCacheCalendarioJogo(dados) {
        if (!dados || !Number.isInteger(dados.gameYear) || !Number.isInteger(dados.gameDay) || !dados.dateKey) return;
        try {
            localStorage.setItem(STORAGE_KEY_CALENDARIO, JSON.stringify({
                dateKey: dados.dateKey,
                gameYear: dados.gameYear,
                gameDay: dados.gameDay,
                fetchedAt: Date.now()
            }));
        } catch (_) { /* ignore */ }
    }

    function extrairDataIsoDeTextoCalendario(texto) {
        const t = limparTexto(texto);
        let m = t.match(/(\d{2})\/(\d{2})\/(\d{4})/);
        if (m) return `${m[3]}-${m[2]}-${m[1]}`;
        m = t.match(/(\d{4})-(\d{2})-(\d{2})/);
        if (m) return `${m[1]}-${m[2]}-${m[3]}`;
        return '';
    }

    function parsearCalendarioCidadeDoc(doc) {
        if (!doc) return null;
        const ppmContent = doc.getElementById('ppm-content') || doc.body;
        if (!ppmContent) return null;

        const tabelas = Array.from(ppmContent.querySelectorAll('table')).filter(t => t.id !== 'tablecalendar');
        for (const tbl of tabelas) {
            const linhas = Array.from(tbl.querySelectorAll('tr')).filter(tr => !tr.querySelector('table'));
            if (linhas.length !== 3) continue;
            const valores = linhas.map(tr => {
                const tds = Array.from(tr.children).filter(c => c.tagName === 'TD');
                return tds.length >= 2 ? limparTexto(tds[1].textContent) : '';
            });
            const dateKey = extrairDataIsoDeTextoCalendario(valores[0]);
            const gameYear = parseInt(valores[1].replace(/[^\d]/g, ''), 10);
            const gameDay = parseInt(valores[2].replace(/[^\d]/g, ''), 10);
            if (dateKey && Number.isInteger(gameYear) && gameYear > 0 && Number.isInteger(gameDay) && gameDay > 0) {
                return { dateKey, gameYear, gameDay };
            }
        }
        return null;
    }

    function formatarTextoRelogioAdaptado(textoOriginal, calendario) {
        const limpo = limparTexto(textoOriginal).replace(/-Feira\b/g, '-feira');
        if (!calendario || !Number.isInteger(calendario.gameDay) || !Number.isInteger(calendario.gameYear)) {
            return { linha1: '', linha2: limpo };
        }
        return {
            linha1: `Dia ${calendario.gameDay} Ano ${calendario.gameYear}`,
            linha2: limpo
        };
    }

    function encontrarElementoRelogioTopo() {
        if (relogioTopoElCache && document.contains(relogioTopoElCache)) {
            return relogioTopoElCache;
        }
        const raiz = document.getElementById('ppm-wrapper') || document.body;
        if (!raiz) return null;

        const candidatos = Array.from(raiz.querySelectorAll('div, span, a, p, td, strong')).filter(el => {
            if (el.closest('#ppm-content, #ppm-sidemenu, #ppm-footer, .box, .pm-ba-ignore, select')) return false;
            if (el.children.length > 0) return false;
            const txt = limparTexto(el.textContent);
            if (!txt || !REGEX_RELOGIO_TOPO.test(txt)) return false;
            try {
                const rect = el.getBoundingClientRect();
                if (rect.top > 130) return false;
            } catch (_) { /* ignore */ }
            return true;
        });

        if (candidatos.length > 0) {
            relogioTopoElCache = candidatos[0];
            return relogioTopoElCache;
        }

        const walker = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
        let textNode;
        while ((textNode = walker.nextNode())) {
            const parent = textNode.parentElement;
            if (!parent || parent.closest('#ppm-content, #ppm-sidemenu, #ppm-footer, .box, .pm-ba-ignore, select, script, style')) continue;
            const txt = limparTexto(textNode.nodeValue);
            if (!txt || !REGEX_RELOGIO_TOPO.test(txt)) continue;
            try {
                if (parent.getBoundingClientRect().top > 130) continue;
            } catch (_) { /* ignore */ }
            const spanWrap = document.createElement('span');
            spanWrap.textContent = txt;
            parent.replaceChild(spanWrap, textNode);
            relogioTopoElCache = spanWrap;
            return relogioTopoElCache;
        }

        return null;
    }

    function pararObservarRelogioTopo() {
        if (observerRelogioTopo) {
            observerRelogioTopo.disconnect();
            observerRelogioTopo = null;
        }
    }

    function obterOriginalRelogio(el) {
        if (el.querySelector('.pm-cr-clock-l1')) {
            return el.dataset.pmCrOriginalClock || '';
        }
        const atual = limparTexto(el.textContent);
        if (atual && !/^Dia\s+\d+\s+Ano\s+\d+\s+/i.test(atual) && REGEX_RELOGIO_TOPO.test(atual)) {
            el.dataset.pmCrOriginalClock = atual;
        }
        return el.dataset.pmCrOriginalClock || atual;
    }

    function calibrarCalendarioSeNecessario(dateKeyCidade) {
        if (!dateKeyCidade) return Promise.resolve(null);
        if (/^\/World\/Popmundo\.aspx\/City\/Calendar(?:\/\d+)?(?:\/)?$/i.test(window.location.pathname || '')) {
            const localDoc = parsearCalendarioCidadeDoc(document);
            if (localDoc) {
                salvarCacheCalendarioJogo(localDoc);
                return Promise.resolve(localDoc);
            }
        }

        const cacheAtual = lerCacheCalendarioJogo();
        if (cacheAtual && cacheAtual.dateKey === dateKeyCidade) {
            return Promise.resolve(cacheAtual);
        }

        const agora = Date.now();
        if (calendarioFetchPromise) return calendarioFetchPromise;
        if (agora - calendarioUltimaTentativaMs < 60000) {
            return Promise.resolve(null);
        }
        calendarioUltimaTentativaMs = agora;

        calendarioFetchPromise = fetch('/World/Popmundo.aspx/City/Calendar', { credentials: 'include' })
            .then(res => (res.ok ? res.text() : ''))
            .then(html => {
                if (!html || /id=["'][^"']*btnLogin["']|name=["'][^"']*btnLogin["']/i.test(html)) {
                    return null;
                }
                const doc = new DOMParser().parseFromString(html, 'text/html');
                const parsed = parsearCalendarioCidadeDoc(doc);
                if (parsed) {
                    salvarCacheCalendarioJogo(parsed);
                    return parsed;
                }
                return null;
            })
            .catch(() => null)
            .finally(() => {
                calendarioFetchPromise = null;
            });

        return calendarioFetchPromise;
    }

    function aplicarTextoRelogioAdaptado(el, calendario) {
        if (!el || !document.body.classList.contains(BODY_CLASS_ADAPTADO)) return;
        const original = obterOriginalRelogio(el);
        if (!original) return;
        const { linha1, linha2 } = formatarTextoRelogioAdaptado(original, calendario);

        if (!linha1) {
            el.classList.remove('pm-cr-top-clock-2l');
            if (el.textContent !== linha2) {
                el.textContent = linha2;
            }
            return;
        }

        const span1Exist = el.querySelector('.pm-cr-clock-l1');
        const span2Exist = el.querySelector('.pm-cr-clock-l2');
        if (span1Exist && span2Exist) {
            if (span1Exist.textContent !== linha1) span1Exist.textContent = linha1;
            if (span2Exist.textContent !== linha2) span2Exist.textContent = linha2;
            el.classList.add('pm-cr-top-clock-2l');
            return;
        }

        const s1 = document.createElement('span');
        s1.className = 'pm-cr-clock-l1';
        s1.textContent = linha1;

        const s2 = document.createElement('span');
        s2.className = 'pm-cr-clock-l2';
        s2.textContent = linha2;

        el.textContent = '';
        el.appendChild(s1);
        el.appendChild(s2);
        el.classList.add('pm-cr-top-clock-2l');
    }

    function observarRelogioTopo(el) {
        if (!el || observerRelogioTopo) return;
        observerRelogioTopo = new MutationObserver(() => {
            if (!document.body.classList.contains(BODY_CLASS_ADAPTADO)) return;
            if (el.querySelector('.pm-cr-clock-l1')) return;
            const atual = limparTexto(el.textContent);
            if (!atual || /^Dia\s+\d+\s+Ano\s+\d+\s*/i.test(atual)) return;
            if (!REGEX_RELOGIO_TOPO.test(atual)) return;

            el.dataset.pmCrOriginalClock = atual;
            const dateKey = resolverDataLocalCidadePorRelogio(atual);
            const cache = lerCacheCalendarioJogo();
            if (cache && cache.dateKey === dateKey) {
                aplicarTextoRelogioAdaptado(el, cache);
            } else {
                aplicarTextoRelogioAdaptado(el, null);
                calibrarCalendarioSeNecessario(dateKey).then(cal => {
                    if (cal && cal.dateKey === resolverDataLocalCidadePorRelogio(obterOriginalRelogio(el))) {
                        aplicarTextoRelogioAdaptado(el, cal);
                    }
                });
            }
        });
        observerRelogioTopo.observe(el, { characterData: true, childList: true, subtree: true });
    }

    function atualizarRelogioTopoPorModo(modo) {
        const el = encontrarElementoRelogioTopo();
        if (!el) return;

        if (modo !== 'adaptada') {
            pararObservarRelogioTopo();
            el.classList.remove('pm-cr-top-clock-2l');
            if (el.dataset.pmCrOriginalClock && (el.querySelector('.pm-cr-clock-l1') || el.textContent !== el.dataset.pmCrOriginalClock)) {
                el.textContent = el.dataset.pmCrOriginalClock;
            }
            return;
        }

        const original = obterOriginalRelogio(el);
        const dateKey = resolverDataLocalCidadePorRelogio(original);
        const cache = lerCacheCalendarioJogo();

        if (cache && cache.dateKey === dateKey) {
            aplicarTextoRelogioAdaptado(el, cache);
        } else {
            aplicarTextoRelogioAdaptado(el, null);
            calibrarCalendarioSeNecessario(dateKey).then(cal => {
                if (!document.body.classList.contains(BODY_CLASS_ADAPTADO)) return;
                const keyAtual = resolverDataLocalCidadePorRelogio(obterOriginalRelogio(el));
                if (cal && (!keyAtual || cal.dateKey === keyAtual)) {
                    aplicarTextoRelogioAdaptado(el, cal);
                }
            });
        }
        observarRelogioTopo(el);
    }

    function observarTitulosJanelas() {
        const ppmContent = document.getElementById('ppm-content');
        if (!ppmContent || observerTitulosJanelas) return;

        let agendado = false;
        observerTitulosJanelas = new MutationObserver(() => {
            if (agendado || !document.body.classList.contains(BODY_CLASS_ADAPTADO)) return;
            agendado = true;
            window.requestAnimationFrame(() => {
                agendado = false;
                if (document.body.classList.contains(BODY_CLASS_ADAPTADO)) {
                    aplicarIconesJanelas();
                }
            });
        });
        observerTitulosJanelas.observe(ppmContent, { childList: true, subtree: true });
    }

    function renderizarDrawerTextos(drawer, doc, urlBase, rascunhoPreservado = null) {
        if (!drawer) return null;
        const info = extrairEstruturaTextos(doc, urlBase);
        textosDocCache = doc;
        textosActionUrlCache = info.actionUrl;

        const corpoContainer = drawer.querySelector('.pm-cr-textos-body');
        if (!corpoContainer) return info;
        corpoContainer.innerHTML = '';

        // Linha perguntando qual texto deseja editar + botões Declaração pública e Trivialidades
        const promptRow = document.createElement('div');
        promptRow.className = 'pm-cr-textos-prompt';

        const questionEl = document.createElement('span');
        questionEl.className = 'pm-cr-textos-question';
        questionEl.textContent = 'Qual texto do personagem deseja editar?';

        const tabsWrap = document.createElement('div');
        tabsWrap.className = 'pm-cr-textos-tabs';

        const btnTabDecl = document.createElement('button');
        btnTabDecl.type = 'button';
        btnTabDecl.className = 'pm-cr-textos-tab-btn';
        btnTabDecl.textContent = (info.declaracao && info.declaracao.titulo) ? info.declaracao.titulo : 'Declaração pública';
        if (!info.declaracao || info.declaracao.temEstrela) {
            const starSpan = document.createElement('span');
            starSpan.style.cssText = 'display:inline-flex;align-items:center;';
            starSpan.innerHTML = SVGS_MONOCROMATICOS.estrela;
            btnTabDecl.appendChild(starSpan);
        }

        const btnTabTriv = document.createElement('button');
        btnTabTriv.type = 'button';
        btnTabTriv.className = 'pm-cr-textos-tab-btn';
        btnTabTriv.textContent = (info.trivialidades && info.trivialidades.titulo) || 'Trivialidades';

        tabsWrap.appendChild(btnTabDecl);
        tabsWrap.appendChild(btnTabTriv);
        promptRow.appendChild(questionEl);
        promptRow.appendChild(tabsWrap);
        corpoContainer.appendChild(promptRow);

        const subPanelDecl = document.createElement('div');
        subPanelDecl.className = 'pm-cr-textos-panel';
        subPanelDecl.style.display = 'none';

        const subPanelTriv = document.createElement('div');
        subPanelTriv.className = 'pm-cr-textos-panel';
        subPanelTriv.style.display = 'none';

        let taDeclUI = null;
        let taTrivUI = null;

        const atualizarVisibilidadeAbas = () => {
            btnTabDecl.classList.toggle('pm-cr-btn-ativo', textosAbaAtiva === 'declaracao');
            btnTabTriv.classList.toggle('pm-cr-btn-ativo', textosAbaAtiva === 'trivialidades');
            subPanelDecl.style.display = textosAbaAtiva === 'declaracao' ? 'block' : 'none';
            subPanelTriv.style.display = textosAbaAtiva === 'trivialidades' ? 'block' : 'none';
        };

        btnTabDecl.addEventListener('click', () => {
            textosAbaAtiva = textosAbaAtiva === 'declaracao' ? '' : 'declaracao';
            atualizarVisibilidadeAbas();
        });
        btnTabTriv.addEventListener('click', () => {
            textosAbaAtiva = textosAbaAtiva === 'trivialidades' ? '' : 'trivialidades';
            atualizarVisibilidadeAbas();
        });

        const sincronizarValoresNoBody = (body) => {
            if (info.declaracao && info.declaracao.nameTextarea) {
                const valDecl = taDeclUI ? taDeclUI.value : info.declaracao.valorAtual;
                body.set(info.declaracao.nameTextarea, valDecl);
            }
            if (info.trivialidades && info.trivialidades.nameTextarea) {
                const valTriv = taTrivUI ? taTrivUI.value : info.trivialidades.valorAtual;
                body.set(info.trivialidades.nameTextarea, valTriv);
            }
        };

        // Janela 1: Declaração pública
        if (info.declaracao) {
            const decl = info.declaracao;
            if (decl.descricao) {
                const pDesc = document.createElement('p');
                pDesc.className = 'pm-cr-textos-desc';
                pDesc.textContent = decl.descricao;
                subPanelDecl.appendChild(pDesc);
            }

            taDeclUI = document.createElement('textarea');
            taDeclUI.className = 'pm-cr-textos-textarea';
            taDeclUI.rows = 3;
            taDeclUI.value = (rascunhoPreservado && typeof rascunhoPreservado.decl === 'string')
                ? rascunhoPreservado.decl
                : decl.valorAtual;
            subPanelDecl.appendChild(taDeclUI);

            const actionsDecl = document.createElement('div');
            actionsDecl.className = 'pm-cr-textos-actions';

            const counterDecl = document.createElement('span');
            counterDecl.className = 'pm-cr-textos-counter';

            const atualizarContadorDecl = () => {
                const restante = decl.maxChars - taDeclUI.value.length;
                counterDecl.textContent = `Caracteres restantes: ${restante}`;
                counterDecl.classList.toggle('pm-cr-over', restante < 0);
            };
            taDeclUI.addEventListener('input', atualizarContadorDecl);
            atualizarContadorDecl();

            const btnSalvarDecl = document.createElement('button');
            btnSalvarDecl.type = 'button';
            btnSalvarDecl.className = 'pm-cr-foco-btn';
            btnSalvarDecl.textContent = limparTexto((decl.btnSalvar && (decl.btnSalvar.getAttribute('value') || decl.btnSalvar.textContent)) || 'Atualizar declaração pública');

            btnSalvarDecl.addEventListener('click', async () => {
                if (!textosDocCache || textosEmRequisicao || !info.form) return;
                const restante = decl.maxChars - taDeclUI.value.length;
                if (restante < 0) {
                    definirEstadoDrawerTextos(drawer, false, `Limite de ${decl.maxChars} caracteres excedido.`, '#b91c1c');
                    return;
                }

                const body = coletarDadosFormularioFoco(textosDocCache, info.form);
                sincronizarValoresNoBody(body);
                aplicarTriggerBotaoPostback(body, decl.btnSalvar, btnSalvarDecl.textContent);

                const rascunhoAtual = {
                    decl: taDeclUI.value,
                    triv: taTrivUI ? taTrivUI.value : (info.trivialidades ? info.trivialidades.valorAtual : '')
                };

                definirEstadoDrawerTextos(drawer, true, 'Salvando declaração pública...', '#4b5563');
                try {
                    const novoDoc = await enviarRequisicaoTextos(body);
                    const errosNovo = Array.from(
                        novoDoc.querySelectorAll('.error, .notification-error, .notificationError, .validation-summary-errors')
                    ).map(el => limparTexto(el.textContent)).filter(Boolean).join(' ');

                    if (errosNovo) {
                        renderizarDrawerTextos(drawer, novoDoc, textosUrlAtual, rascunhoAtual);
                        definirEstadoDrawerTextos(drawer, false, errosNovo, '#b91c1c');
                        return;
                    }

                    atualizarTextoDeclaracaoNaTela(taDeclUI.value);
                    definirEstadoDrawerTextos(drawer, false, 'Declaração pública atualizada! Atualizando tela...', '#166534');
                    window.location.reload();
                } catch (err) {
                    definirEstadoDrawerTextos(drawer, false, err.message || 'Erro ao salvar declaração pública.', '#b91c1c');
                }
            });

            actionsDecl.appendChild(counterDecl);
            actionsDecl.appendChild(btnSalvarDecl);
            subPanelDecl.appendChild(actionsDecl);
        } else {
            const pSemDecl = document.createElement('p');
            pSemDecl.className = 'pm-cr-textos-desc';
            pSemDecl.textContent = 'Campo de declaração pública não disponível para este personagem.';
            subPanelDecl.appendChild(pSemDecl);
        }

        // Janela 2: Trivialidades (BBCode + Emojis + Visualização + Textarea + Contador + Salvar)
        if (info.trivialidades) {
            const triv = info.trivialidades;
            if (triv.descricao) {
                const pDesc = document.createElement('p');
                pDesc.className = 'pm-cr-textos-desc';
                pDesc.textContent = triv.descricao;
                subPanelTriv.appendChild(pDesc);
            }

            taTrivUI = document.createElement('textarea');
            taTrivUI.className = 'pm-cr-textos-textarea';
            taTrivUI.rows = 8;
            taTrivUI.value = (rascunhoPreservado && typeof rascunhoPreservado.triv === 'string')
                ? rascunhoPreservado.triv
                : triv.valorAtual;

            if (triv.botoesBBCode.length > 0) {
                const bbBar = document.createElement('div');
                bbBar.className = 'pm-cr-bbcode-bar';
                triv.botoesBBCode.forEach(item => {
                    const b = document.createElement('button');
                    b.type = 'button';
                    b.className = 'pm-cr-bbcode-btn';
                    b.textContent = item.rotulo;
                    b.title = item.title;
                    b.addEventListener('click', () => {
                        inserirTextoNoTextarea(taTrivUI, item.acao.open, item.acao.close);
                    });
                    bbBar.appendChild(b);
                });
                subPanelTriv.appendChild(bbBar);
            }

            if (triv.botoesEmoji.length > 0) {
                const emojiBar = document.createElement('div');
                emojiBar.className = 'pm-cr-emoji-bar';
                triv.botoesEmoji.forEach(item => {
                    const b = document.createElement('button');
                    b.type = 'button';
                    b.className = 'pm-cr-emoji-btn';
                    b.title = item.alt || item.acao.open.trim();
                    if (item.imgSrc) {
                        const img = document.createElement('img');
                        img.src = item.imgSrc;
                        img.alt = item.alt || '';
                        b.appendChild(img);
                    } else {
                        b.textContent = item.alt || item.acao.open.trim();
                    }
                    b.addEventListener('click', () => {
                        inserirTextoNoTextarea(taTrivUI, item.acao.open, '');
                    });
                    emojiBar.appendChild(b);
                });
                subPanelTriv.appendChild(emojiBar);
            }

            const previewRow = document.createElement('div');
            previewRow.className = 'pm-cr-preview-row';

            const btnPreviewUI = document.createElement('button');
            btnPreviewUI.type = 'button';
            btnPreviewUI.className = 'pm-cr-foco-btn pm-cr-preview-btn';
            if (triv.btnPreview) {
                const imgPrevOrig = triv.btnPreview.querySelector('img');
                if (imgPrevOrig) {
                    const imgClone = clonarSemIds(imgPrevOrig);
                    btnPreviewUI.appendChild(imgClone);
                }
            }
            const spanPrevTxt = document.createElement('span');
            spanPrevTxt.textContent = limparTexto((triv.btnPreview && (triv.btnPreview.getAttribute('value') || triv.btnPreview.textContent)) || 'Visualização');
            btnPreviewUI.appendChild(spanPrevTxt);

            previewRow.appendChild(btnPreviewUI);
            subPanelTriv.appendChild(previewRow);

            const previewBoxUI = document.createElement('div');
            previewBoxUI.className = 'pm-cr-textos-preview';
            if (triv.previewHtml) {
                previewBoxUI.innerHTML = triv.previewHtml;
                previewBoxUI.style.display = 'block';
            } else {
                previewBoxUI.style.display = 'none';
            }
            subPanelTriv.appendChild(previewBoxUI);

            btnPreviewUI.addEventListener('click', async () => {
                if (!textosDocCache || textosEmRequisicao) return;
                if (!triv.btnPreview || !info.form) {
                    previewBoxUI.innerHTML = renderizarPreviewBBCodeFallback(taTrivUI.value);
                    previewBoxUI.style.display = 'block';
                    return;
                }

                const body = coletarDadosFormularioFoco(textosDocCache, info.form);
                sincronizarValoresNoBody(body);
                aplicarTriggerBotaoPostback(body, triv.btnPreview, spanPrevTxt.textContent);

                const rascunhoAtual = {
                    decl: taDeclUI ? taDeclUI.value : (info.declaracao ? info.declaracao.valorAtual : ''),
                    triv: taTrivUI.value
                };

                definirEstadoDrawerTextos(drawer, true, 'Gerando visualização...', '#4b5563');
                try {
                    const novoDoc = await enviarRequisicaoTextos(body);
                    const novaInfo = renderizarDrawerTextos(drawer, novoDoc, textosUrlAtual, rascunhoAtual);
                    const novoPreviewEl = drawer.querySelector('.pm-cr-textos-preview');
                    const novoTaTriv = drawer.querySelectorAll('.pm-cr-textos-textarea')[1] || drawer.querySelector('.pm-cr-textos-textarea');
                    if (novaInfo && novaInfo.textoErro) {
                        definirEstadoDrawerTextos(drawer, false, novaInfo.textoErro, '#b91c1c');
                        return;
                    }
                    if (novoPreviewEl && (!novaInfo || !novaInfo.trivialidades || !novaInfo.trivialidades.previewHtml)) {
                        novoPreviewEl.innerHTML = renderizarPreviewBBCodeFallback(novoTaTriv ? novoTaTriv.value : rascunhoAtual.triv);
                        novoPreviewEl.style.display = 'block';
                    }
                    definirEstadoDrawerTextos(drawer, false, 'Visualização atualizada.', '#4b5563');
                } catch (err) {
                    previewBoxUI.innerHTML = renderizarPreviewBBCodeFallback(taTrivUI.value);
                    previewBoxUI.style.display = 'block';
                    definirEstadoDrawerTextos(drawer, false, err.message ? `Visualização local (${err.message})` : 'Visualização local exibida.', '#4b5563');
                }
            });

            subPanelTriv.appendChild(taTrivUI);

            const actionsTriv = document.createElement('div');
            actionsTriv.className = 'pm-cr-textos-actions';

            const counterTriv = document.createElement('span');
            counterTriv.className = 'pm-cr-textos-counter';

            const atualizarContadorTriv = () => {
                const restante = triv.maxChars - taTrivUI.value.length;
                counterTriv.textContent = `Caracteres restantes: ${restante}`;
                counterTriv.classList.toggle('pm-cr-over', restante < 0);
            };
            taTrivUI.addEventListener('input', atualizarContadorTriv);
            atualizarContadorTriv();

            const btnSalvarTriv = document.createElement('button');
            btnSalvarTriv.type = 'button';
            btnSalvarTriv.className = 'pm-cr-foco-btn';
            btnSalvarTriv.textContent = limparTexto((triv.btnSalvar && (triv.btnSalvar.getAttribute('value') || triv.btnSalvar.textContent)) || 'Atualizar trivialidades');

            btnSalvarTriv.addEventListener('click', async () => {
                if (!textosDocCache || textosEmRequisicao || !info.form) return;
                const restante = triv.maxChars - taTrivUI.value.length;
                if (restante < 0) {
                    definirEstadoDrawerTextos(drawer, false, `Limite de ${triv.maxChars} caracteres excedido.`, '#b91c1c');
                    return;
                }

                const body = coletarDadosFormularioFoco(textosDocCache, info.form);
                sincronizarValoresNoBody(body);
                aplicarTriggerBotaoPostback(body, triv.btnSalvar, btnSalvarTriv.textContent);

                const rascunhoAtual = {
                    decl: taDeclUI ? taDeclUI.value : (info.declaracao ? info.declaracao.valorAtual : ''),
                    triv: taTrivUI.value
                };

                definirEstadoDrawerTextos(drawer, true, 'Salvando trivialidades...', '#4b5563');
                try {
                    const novoDoc = await enviarRequisicaoTextos(body);
                    const errosNovo = Array.from(
                        novoDoc.querySelectorAll('.error, .notification-error, .notificationError, .validation-summary-errors')
                    ).map(el => limparTexto(el.textContent)).filter(Boolean).join(' ');

                    if (errosNovo) {
                        renderizarDrawerTextos(drawer, novoDoc, textosUrlAtual, rascunhoAtual);
                        definirEstadoDrawerTextos(drawer, false, errosNovo, '#b91c1c');
                        return;
                    }

                    definirEstadoDrawerTextos(drawer, false, 'Trivialidades atualizadas! Atualizando tela...', '#166534');
                    window.location.reload();
                } catch (err) {
                    definirEstadoDrawerTextos(drawer, false, err.message || 'Erro ao salvar trivialidades.', '#b91c1c');
                }
            });

            actionsTriv.appendChild(counterTriv);
            actionsTriv.appendChild(btnSalvarTriv);
            subPanelTriv.appendChild(actionsTriv);
        } else {
            const pSemTriv = document.createElement('p');
            pSemTriv.className = 'pm-cr-textos-desc';
            pSemTriv.textContent = 'Campo de trivialidades não disponível para este personagem.';
            subPanelTriv.appendChild(pSemTriv);
        }

        corpoContainer.appendChild(subPanelDecl);
        corpoContainer.appendChild(subPanelTriv);
        atualizarVisibilidadeAbas();

        return info;
    }

    async function carregarOpcoesTextos(drawer, forcarReload = false) {
        if (!textosUrlAtual || textosEmRequisicao) return;
        if (!forcarReload && textosDocCache) {
            renderizarDrawerTextos(drawer, textosDocCache, textosUrlAtual);
            definirEstadoDrawerTextos(drawer, false, '', '#4b5563');
            return;
        }

        definirEstadoDrawerTextos(drawer, true, 'Carregando editor de textos do personagem...', '#4b5563');
        try {
            const res = await fetch(textosUrlAtual, { credentials: 'include' });
            if (!res.ok) {
                throw new Error(`Falha ao abrir Editar textos (HTTP ${res.status}).`);
            }
            const html = await res.text();
            verificarSessaoAtivaFoco(res, html);
            const doc = new DOMParser().parseFromString(html, 'text/html');
            const info = renderizarDrawerTextos(drawer, doc, textosUrlAtual);

            if (!info || (!info.declaracao && !info.trivialidades)) {
                throw new Error('Não foi possível localizar os campos de texto do personagem.');
            }
            definirEstadoDrawerTextos(drawer, false, '', '#4b5563');
        } catch (err) {
            definirEstadoDrawerTextos(drawer, false, err.message || 'Erro ao carregar textos do personagem.', '#b91c1c');
        }
    }

    function construirDrawerTextos(urlTextos) {
        const drawer = document.createElement('div');
        drawer.id = TEXTOS_DRAWER_ID;
        drawer.className = 'box pm-cr-inline-drawer pm-ba-ignore';
        drawer.style.display = 'none';

        const corpoContainer = document.createElement('div');
        corpoContainer.className = 'pm-cr-textos-body';

        // Estado inicial imediato enquanto carrega da rede
        const promptInicial = document.createElement('div');
        promptInicial.className = 'pm-cr-textos-prompt';
        const qInicial = document.createElement('span');
        qInicial.className = 'pm-cr-textos-question';
        qInicial.textContent = 'Qual texto do personagem deseja editar?';
        const tabsInicial = document.createElement('div');
        tabsInicial.className = 'pm-cr-textos-tabs';

        ['Declaração pública', 'Trivialidades'].forEach((rot, idx) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'pm-cr-textos-tab-btn';
            b.textContent = rot;
            if (idx === 0) {
                const starSpan = document.createElement('span');
                starSpan.style.cssText = 'display:inline-flex;align-items:center;';
                starSpan.innerHTML = SVGS_MONOCROMATICOS.estrela;
                b.appendChild(starSpan);
            }
            b.addEventListener('click', () => {
                const chave = idx === 0 ? 'declaracao' : 'trivialidades';
                textosAbaAtiva = textosAbaAtiva === chave ? '' : chave;
            });
            tabsInicial.appendChild(b);
        });

        promptInicial.appendChild(qInicial);
        promptInicial.appendChild(tabsInicial);
        corpoContainer.appendChild(promptInicial);

        const footer = document.createElement('div');
        footer.className = 'pm-cr-foco-footer';

        const statusEl = document.createElement('span');
        statusEl.className = 'pm-cr-foco-status';

        const linkFull = document.createElement('a');
        linkFull.className = 'pm-cr-foco-link';
        linkFull.href = urlTextos;
        linkFull.textContent = 'Abrir página completa ↗';

        footer.appendChild(statusEl);
        footer.appendChild(linkFull);

        drawer.appendChild(corpoContainer);
        drawer.appendChild(footer);

        return drawer;
    }

    function alternarApresentacao(organizado) {
        if (!presCache) return;

        if (presCache.balaoDeclaracao) {
            presCache.balaoDeclaracao.classList.toggle('pm-cr-speech-bubble', Boolean(organizado));
        }

        if (presCache.pIntro) {
            const introAdaptada = document.getElementById(INTRO_WRAPPER_ID);
            if (organizado) {
                if (!introAdaptada) {
                    const novaIntro = construirIntroAdaptada(presCache.pIntro);
                    if (novaIntro) {
                        presCache.pIntro.parentNode.insertBefore(novaIntro, presCache.pIntro);
                        presCache.pIntro.style.setProperty('display', 'none', 'important');
                    }
                } else {
                    introAdaptada.style.display = '';
                    presCache.pIntro.style.setProperty('display', 'none', 'important');
                }
            } else {
                if (introAdaptada) introAdaptada.style.display = 'none';
                presCache.pIntro.style.removeProperty('display');
            }
        }

        if (presCache.pFocus) {
            const balaoFocos = document.getElementById(PRES_WRAPPER_ID);
            if (organizado) {
                if (!balaoFocos) {
                    const novo = construirFocosBalao(presCache);
                    if (!novo) return;
                    presCache.pFocus.parentNode.insertBefore(novo, presCache.pFocus);
                } else {
                    balaoFocos.style.display = '';
                }
                presCache.pFocus.style.setProperty('display', 'none', 'important');
            } else {
                if (balaoFocos) balaoFocos.style.display = 'none';
                presCache.pFocus.style.removeProperty('display');
            }
        }
    }

    function aplicarClasseVisualGlobal(modo) {
        if (!document.body) return;
        if (modo === 'adaptada') {
            document.body.classList.add(BODY_CLASS_ADAPTADO);
        } else {
            document.body.classList.remove(BODY_CLASS_ADAPTADO);
        }
    }

    function construirVisualResumo(dados) {
        const wrapper = document.createElement('div');
        wrapper.id = WRAPPER_ID;
        wrapper.className = 'pm-ba-ignore';

        const topRow = document.createElement('div');
        topRow.className = 'pm-cr-top-row';

        // 1. Esquerda: Balão nativo (.box) com barras
        const cardBarras = document.createElement('div');
        cardBarras.className = 'box pm-cr-card pm-cr-bars-card';
        dados.barras.forEach(item => {
            const row = document.createElement('div');
            row.className = 'pm-cr-bar-row';
            row.appendChild(item.icon);

            const wrapBar = document.createElement('div');
            wrapBar.className = 'pm-cr-bar-wrap';
            wrapBar.appendChild(item.bar);

            row.appendChild(wrapBar);
            cardBarras.appendChild(row);
        });
        topRow.appendChild(cardBarras);

        // 2. Centro: Balão Dinheiro + Balão VIP abaixo (se VIP) + Balão Autoridades abaixo (se existir)
        const centerCol = document.createElement('div');
        centerCol.className = 'pm-cr-center-col';

        const cardDinheiro = document.createElement('div');
        cardDinheiro.className = 'box pm-cr-card pm-cr-cash-card';
        if (dados.dinheiro) {
            if (dados.dinheiro.icon) cardDinheiro.appendChild(dados.dinheiro.icon);
            if (dados.dinheiro.node) {
                cardDinheiro.appendChild(dados.dinheiro.node);
            } else {
                const spanCash = document.createElement('span');
                spanCash.textContent = dados.dinheiro.texto;
                cardDinheiro.appendChild(spanCash);
            }
        }
        centerCol.appendChild(cardDinheiro);

        if (dados.vipLink) {
            const cardVip = document.createElement('div');
            cardVip.className = 'box pm-cr-vip-card';
            cardVip.appendChild(dados.vipLink);
            centerCol.appendChild(cardVip);
        }

        if (dados.autoridade) {
            const cardAuth = document.createElement('div');
            cardAuth.className = 'box pm-cr-auth-card';

            const divTitulo = document.createElement('div');
            divTitulo.className = 'pm-cr-auth-title';
            divTitulo.textContent = dados.autoridade.titulo;

            const divCargo = document.createElement('div');
            divCargo.className = 'pm-cr-auth-role';
            if (dados.autoridade.cargoNode) {
                while (dados.autoridade.cargoNode.firstChild) {
                    divCargo.appendChild(dados.autoridade.cargoNode.firstChild);
                }
            } else {
                divCargo.textContent = dados.autoridade.cargoTexto;
            }

            cardAuth.appendChild(divTitulo);
            cardAuth.appendChild(divCargo);
            centerCol.appendChild(cardAuth);
        }

        topRow.appendChild(centerCol);

        // 3. Direita: Balão nativo (.box) com Jogo, Pontos, Dias na ativa, Status online
        const cardInfos = document.createElement('div');
        cardInfos.className = 'box pm-cr-card pm-cr-info-card';
        dados.infosDireita.forEach(row => {
            cardInfos.appendChild(row);
        });
        topRow.appendChild(cardInfos);

        wrapper.appendChild(topRow);

        // 4. Abaixo: Botões em única linha no design nativo + painéis inline de Atitude, Aprimorar e Foco
        const actionsRow = document.createElement('div');
        actionsRow.className = 'pm-cr-actions-row';

        let drawerFoco = null;
        let urlFocoDetectada = '';
        let btnFocoEl = null;

        let drawerAtitude = null;
        let urlAtitudeDetectada = '';
        let btnAtitudeEl = null;

        let drawerAprimorar = null;
        let urlAprimorarDetectada = '';
        let btnAprimorarEl = null;

        let drawerTextos = null;
        const urlTextosDetectada = (presCache && presCache.urlTextos) || '';

        const fecharOutrosDrawers = (exceto) => {
            if (exceto !== 'foco') {
                if (drawerFoco) drawerFoco.style.display = 'none';
                if (btnFocoEl) btnFocoEl.classList.remove('pm-cr-btn-ativo');
            }
            if (exceto !== 'atitude') {
                if (drawerAtitude) drawerAtitude.style.display = 'none';
                if (btnAtitudeEl) btnAtitudeEl.classList.remove('pm-cr-btn-ativo');
            }
            if (exceto !== 'aprimorar') {
                if (drawerAprimorar) drawerAprimorar.style.display = 'none';
                if (btnAprimorarEl) btnAprimorarEl.classList.remove('pm-cr-btn-ativo');
            }
            if (exceto !== 'textos') {
                if (drawerTextos) drawerTextos.style.display = 'none';
            }
        };

        dados.acoes.forEach(acao => {
            const temLink = Boolean(acao.href || acao.onclick);
            const ehBotaoFoco = Boolean(acao.href && /\/Character\/Focus(?:\/|$|[?#])/i.test(acao.href));
            const ehBotaoAtitude = Boolean(acao.ehAtitude && acao.href);
            const ehBotaoAprimorar = Boolean(acao.ehAprimorar && acao.href);
            const el = document.createElement(temLink ? 'a' : 'span');
            el.className = temLink
                ? 'pm-cr-action-btn'
                : 'pm-cr-action-btn pm-cr-status-readonly';

            if (temLink) {
                if (acao.href) el.setAttribute('href', acao.href);
                if (acao.onclick) el.setAttribute('onclick', acao.onclick);
            }
            if (acao.title) {
                el.setAttribute('title', acao.title);
            } else if (!temLink) {
                el.setAttribute('title', 'Condição atual do personagem');
            }

            if (acao.icon) el.appendChild(acao.icon);
            const spanTxt = document.createElement('span');
            spanTxt.textContent = acao.texto;
            el.appendChild(spanTxt);

            if (ehBotaoFoco) {
                try {
                    urlFocoDetectada = new URL(acao.href, window.location.origin).href;
                } catch (_) {
                    urlFocoDetectada = acao.href;
                }
                focoUrlAtual = urlFocoDetectada;
                btnFocoEl = el;
                el.setAttribute('title', 'Abrir/fechar alteração rápida de Foco');
                el.addEventListener('click', (e) => {
                    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
                    e.preventDefault();
                    if (!drawerFoco) return;
                    fecharOutrosDrawers('foco');
                    const abrir = drawerFoco.style.display === 'none';
                    drawerFoco.style.display = abrir ? 'block' : 'none';
                    el.classList.toggle('pm-cr-btn-ativo', abrir);
                    if (abrir) {
                        carregarOpcoesFoco(drawerFoco, false);
                    }
                });
            } else if (ehBotaoAtitude) {
                try {
                    urlAtitudeDetectada = new URL(acao.href, window.location.origin).href;
                } catch (_) {
                    urlAtitudeDetectada = acao.href;
                }
                atitudeUrlAtual = urlAtitudeDetectada;
                btnAtitudeEl = el;
                el.setAttribute('title', 'Abrir/fechar alteração rápida de Atitude e preferências');
                el.addEventListener('click', (e) => {
                    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
                    e.preventDefault();
                    if (!drawerAtitude) return;
                    fecharOutrosDrawers('atitude');
                    const abrir = drawerAtitude.style.display === 'none';
                    drawerAtitude.style.display = abrir ? 'block' : 'none';
                    el.classList.toggle('pm-cr-btn-ativo', abrir);
                    if (abrir) {
                        carregarOpcoesAtitude(drawerAtitude, false);
                    }
                });
            } else if (ehBotaoAprimorar) {
                try {
                    urlAprimorarDetectada = new URL(acao.href, window.location.origin).href;
                } catch (_) {
                    urlAprimorarDetectada = acao.href;
                }
                aprimorarUrlAtual = urlAprimorarDetectada;
                btnAprimorarEl = el;
                el.setAttribute('title', 'Abrir/fechar tela rápida de Aprimorar (XP)');
                el.addEventListener('click', (e) => {
                    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
                    e.preventDefault();
                    if (!drawerAprimorar) return;
                    fecharOutrosDrawers('aprimorar');
                    const abrir = drawerAprimorar.style.display === 'none';
                    drawerAprimorar.style.display = abrir ? 'block' : 'none';
                    el.classList.toggle('pm-cr-btn-ativo', abrir);
                    if (abrir) {
                        carregarOpcoesAprimorar(drawerAprimorar, false);
                    }
                });
            }

            actionsRow.appendChild(el);
        });

        wrapper.appendChild(actionsRow);

        if (urlAtitudeDetectada) {
            drawerAtitude = construirDrawerAtitude(urlAtitudeDetectada);
            wrapper.appendChild(drawerAtitude);
        }
        if (urlAprimorarDetectada) {
            drawerAprimorar = construirDrawerAprimorar(urlAprimorarDetectada);
            wrapper.appendChild(drawerAprimorar);
        }
        if (urlFocoDetectada) {
            drawerFoco = construirDrawerFoco(urlFocoDetectada);
            wrapper.appendChild(drawerFoco);
        }
        if (urlTextosDetectada && presCache && presCache.linkCanetinha) {
            textosUrlAtual = urlTextosDetectada;
            drawerTextos = construirDrawerTextos(urlTextosDetectada);
            wrapper.appendChild(drawerTextos);
            vincularCliqueCanetinha(() => {
                fecharOutrosDrawers('textos');
                return document.getElementById(TEXTOS_DRAWER_ID) || drawerTextos;
            });
        }

        return wrapper;
    }

    function vincularCliqueCanetinha(obterDrawerCallback) {
        if (!presCache || !presCache.linkCanetinha) return;
        const link = presCache.linkCanetinha;
        if (link.dataset.pmCrTextosBound) return;

        link.dataset.pmCrTextosBound = '1';
        link.setAttribute('title', 'Editar declaração pública ou trivialidades');
        link.addEventListener('click', (e) => {
            if (!document.body.classList.contains(BODY_CLASS_ADAPTADO)) return;
            if (e.ctrlKey || e.metaKey || e.shiftKey) return;
            e.preventDefault();
            const drawerAtual = obterDrawerCallback();
            if (!drawerAtual) return;
            const abrir = drawerAtual.style.display === 'none';
            drawerAtual.style.display = abrir ? 'block' : 'none';
            if (abrir) {
                carregarOpcoesTextos(drawerAtual, false);
            }
        });
    }

    function garantirDrawerTextosSubpagina() {
        if (!presCache || !presCache.urlTextos || !presCache.linkCanetinha) return;
        textosUrlAtual = presCache.urlTextos;

        let grid = document.getElementById(WRAPPER_ID);
        if (!grid) {
            grid = document.createElement('div');
            grid.id = WRAPPER_ID;
            grid.className = 'pm-ba-ignore';
            const drawerTextos = construirDrawerTextos(presCache.urlTextos);
            grid.appendChild(drawerTextos);

            const charPresBox = presCache.container ? (presCache.container.closest('.charPresBox') || presCache.container) : null;
            if (charPresBox && charPresBox.parentNode) {
                charPresBox.parentNode.insertBefore(grid, charPresBox.nextSibling);
            }
        } else {
            grid.style.display = '';
        }

        vincularCliqueCanetinha(() => document.getElementById(TEXTOS_DRAWER_ID));
    }

    function ativarModoOriginal() {
        pararObservarTitulosJanelas();
        aplicarClasseVisualGlobal('original');
        atualizarRelogioTopoPorModo('original');
        alternarApresentacao(false);

        const grid = document.getElementById(WRAPPER_ID);
        if (grid) grid.style.display = 'none';

        if (!estruturaCache) return;
        estruturaCache.containersOcultar.forEach(el => {
            el.style.removeProperty('display');
        });
    }

    function ativarModoOrganizado() {
        aplicarClasseVisualGlobal('adaptada');
        atualizarRelogioTopoPorModo('adaptada');
        alternarApresentacao(true);
        aplicarIconesJanelas();
        observarTitulosJanelas();

        if (!estruturaCache) {
            garantirDrawerTextosSubpagina();
            return;
        }

        let grid = document.getElementById(WRAPPER_ID);
        if (!grid) {
            const dados = extrairDadosBlocos(estruturaCache);
            if (dados.barras.length === 0 && !dados.dinheiro) {
                garantirDrawerTextosSubpagina();
                return;
            }
            grid = construirVisualResumo(dados);
            estruturaCache.anchorInsercao.parentNode.insertBefore(grid, estruturaCache.anchorInsercao);
        }
        grid.style.display = '';

        estruturaCache.containersOcultar.forEach(el => {
            el.style.setProperty('display', 'none', 'important');
        });
    }

    function setModo(modo) {
        injetarEstilos();
        aplicarClasseVisualGlobal(modo);
        atualizarRelogioTopoPorModo(modo);
        if (modo === 'adaptada') aplicarIconesJanelas();

        const naVisaoGeral = estaNaPaginaVisaoGeralPersonagem();
        if (naVisaoGeral && !estruturaCache) {
            estruturaCache = encontrarBlocosResumoOriginal();
        } else if (!naVisaoGeral) {
            estruturaCache = null;
        }
        if (!presCache) {
            presCache = encontrarApresentacaoOriginal();
        }
        if (!estruturaCache && !presCache) return;

        if (modo === 'original') {
            ativarModoOriginal();
        } else {
            ativarModoOrganizado();
        }
    }

    function aplicar() {
        const modoAtual = lerModoPreferido();
        injetarEstilos();
        aplicarClasseVisualGlobal(modoAtual);
        atualizarRelogioTopoPorModo(modoAtual);
        if (modoAtual === 'adaptada') aplicarIconesJanelas();

        estruturaCache = estaNaPaginaVisaoGeralPersonagem() ? encontrarBlocosResumoOriginal() : null;
        presCache = encontrarApresentacaoOriginal();
        if (!estruturaCache && !presCache) return;

        if (modoAtual === 'original') {
            ativarModoOriginal();
        } else {
            ativarModoOrganizado();
        }
    }

    function init() {
        if (!document.body) return;
        if (window.__PM_CHAR_RESUMO_LOADED__) return;
        window.__PM_CHAR_RESUMO_LOADED__ = true;

        aplicar();
    }

    return {
        init,
        setModo
    };
})();
