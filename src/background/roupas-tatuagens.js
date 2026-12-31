import { lerModoVisualModulo } from '../core/storage.js';
import { tUtils } from '../core/i18n.js';

// =========================================================================
// MÓDULO ISOLADO 15: Roupas e Tatuagens em Destaque (/Character)
// Ativo no visual "Adaptada": separa roupas em balão próprio e exibe
// tatuagens visíveis conectadas por linhas a uma silhueta corporal SVG.
// =========================================================================
export const ModuloRoupasTatuagens = (() => {
    const STYLE_ID = 'pm-rt-styles';
    const WRAPPER_ID = 'pm-rt-wrap';
    const ORIG_BTN_ID = 'pm-rt-ver-adaptado-btn';
    const STORAGE_KEY_LOCAL_ORIG = 'pm_utils_rt_ver_original_v1';

    const REGEX_PAGINA_PERSONAGEM = /^\/World\/Popmundo\.aspx\/Character(?:\/\d+)?\/?$/i;
    const REGEX_TITULO_BOX = /roupas\s+e\s+tatuagens|clothes\s+and\s+tattoos|featured\s+items/i;

    const SVG_SHIRT = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.38 3.46L16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z"/></svg>';
    const SVG_NEEDLE = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19l7-7 3 3-7 7-3-3z"/><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/><path d="M2 2l7.586 7.586"/><circle cx="11" cy="11" r="2"/></svg>';

    // Coordenadas anatômicas no SVG central viewBox="0 0 140 276" (de frente)
    // Lado esquerdo anatômico fica à direita visual; lado direito anatômico à esquerda visual.
    const PONTOS_CORPO = {
        cabeca:       { x: 70,  y: 23,  side: 'left',  back: false, label: 'Cabeça', labelEn: 'Head' },
        pescoco_dir:  { x: 63,  y: 46,  side: 'left',  back: false, label: 'Pescoço lado direito', labelEn: 'Right side of neck' },
        pescoco_esq:  { x: 77,  y: 46,  side: 'right', back: false, label: 'Pescoço lado esquerdo', labelEn: 'Left side of neck' },
        pescoco:      { x: 70,  y: 47,  side: 'right', back: false, label: 'Pescoço', labelEn: 'Neck' },
        ombro_dir:    { x: 46,  y: 62,  side: 'left',  back: false, label: 'Ombro direito', labelEn: 'Right shoulder' },
        ombro_esq:    { x: 94,  y: 62,  side: 'right', back: false, label: 'Ombro esquerdo', labelEn: 'Left shoulder' },
        ombro:        { x: 46,  y: 62,  side: 'left',  back: false, label: 'Ombro', labelEn: 'Shoulder' },
        costas_sup:   { x: 70,  y: 70,  side: 'left',  back: true,  label: 'Parte superior das costas', labelEn: 'Upper back' },
        peito:        { x: 70,  y: 83,  side: 'right', back: false, label: 'Peito', labelEn: 'Chest' },
        braco_dir:    { x: 32,  y: 100, side: 'left',  back: false, label: 'Braço lado direito', labelEn: 'Right arm' },
        braco_esq:    { x: 108, y: 100, side: 'right', back: false, label: 'Braço lado esquerdo', labelEn: 'Left arm' },
        braco:        { x: 32,  y: 100, side: 'left',  back: false, label: 'Braço', labelEn: 'Arm' },
        costas_inf:   { x: 70,  y: 112, side: 'left',  back: true,  label: 'Parte inferior das costas', labelEn: 'Lower back' },
        cintura:      { x: 70,  y: 123, side: 'right', back: false, label: 'Cintura', labelEn: 'Waist' },
        pulso_dir:    { x: 24,  y: 133, side: 'left',  back: false, label: 'Pulso direito', labelEn: 'Right wrist' },
        pulso_esq:    { x: 116, y: 133, side: 'right', back: false, label: 'Pulso esquerdo', labelEn: 'Left wrist' },
        pulso:        { x: 24,  y: 133, side: 'left',  back: false, label: 'Pulso', labelEn: 'Wrist' },
        bunda:        { x: 70,  y: 143, side: 'left',  back: true,  label: 'Bunda', labelEn: 'Buttocks' },
        mao_dir:      { x: 20,  y: 152, side: 'left',  back: false, label: 'Mão direita', labelEn: 'Right hand' },
        mao_esq:      { x: 120, y: 152, side: 'right', back: false, label: 'Mão esquerda', labelEn: 'Left hand' },
        mao:          { x: 20,  y: 152, side: 'left',  back: false, label: 'Mão', labelEn: 'Hand' },
        perna_dir:    { x: 56,  y: 192, side: 'left',  back: false, label: 'Perna direita', labelEn: 'Right leg' },
        perna_esq:    { x: 84,  y: 192, side: 'right', back: false, label: 'Perna esquerda', labelEn: 'Left leg' },
        perna:        { x: 56,  y: 192, side: 'left',  back: false, label: 'Perna', labelEn: 'Leg' },
        tornozelo_dir:{ x: 56,  y: 242, side: 'left',  back: false, label: 'Tornozelo direito', labelEn: 'Right ankle' },
        tornozelo_esq:{ x: 84,  y: 242, side: 'right', back: false, label: 'Tornozelo esquerdo', labelEn: 'Left ankle' },
        tornozelo:    { x: 56,  y: 242, side: 'left',  back: false, label: 'Tornozelo', labelEn: 'Ankle' },
        pe_dir:       { x: 53,  y: 262, side: 'left',  back: false, label: 'Pé direito', labelEn: 'Right foot' },
        pe_esq:       { x: 87,  y: 262, side: 'right', back: false, label: 'Pé esquerdo', labelEn: 'Left foot' },
        pe:           { x: 53,  y: 262, side: 'left',  back: false, label: 'Pé', labelEn: 'Foot' }
    };

    const REGRAS_REGIOES = [
        { key: 'costas_sup',    re: /^(?:parte\s+superior\s+das\s+costas|upper\s+back)(?=$|[\s:–-])/i },
        { key: 'costas_inf',    re: /^(?:parte\s+inferior\s+das\s+costas|lower\s+back)(?=$|[\s:–-])/i },
        { key: 'pescoco_esq',   re: /^(?:pesco[çc]o\s+(?:lado\s+)?esquerdo|left\s+(?:side\s+of\s+)?neck)(?=$|[\s:–-])/i },
        { key: 'pescoco_dir',   re: /^(?:pesco[çc]o\s+(?:lado\s+)?direito|right\s+(?:side\s+of\s+)?neck)(?=$|[\s:–-])/i },
        { key: 'pescoco',       re: /^(?:pesco[çc]o|neck)(?=$|[\s:–-])/i },
        { key: 'ombro_esq',     re: /^(?:ombro\s+(?:lado\s+)?esquerdo|left\s+shoulder)(?=$|[\s:–-])/i },
        { key: 'ombro_dir',     re: /^(?:ombro\s+(?:lado\s+)?direito|right\s+shoulder)(?=$|[\s:–-])/i },
        { key: 'ombro',         re: /^(?:ombro|shoulder)(?=$|[\s:–-])/i },
        { key: 'braco_esq',     re: /^(?:bra[çc]o\s+(?:lado\s+)?esquerdo|left\s+arm)(?=$|[\s:–-])/i },
        { key: 'braco_dir',     re: /^(?:bra[çc]o\s+(?:lado\s+)?direito|right\s+arm)(?=$|[\s:–-])/i },
        { key: 'braco',         re: /^(?:bra[çc]o|arm)(?=$|[\s:–-])/i },
        { key: 'pulso_esq',     re: /^(?:pulso\s+(?:lado\s+)?esquerdo|left\s+wrist)(?=$|[\s:–-])/i },
        { key: 'pulso_dir',     re: /^(?:pulso\s+(?:lado\s+)?direito|right\s+wrist)(?=$|[\s:–-])/i },
        { key: 'pulso',         re: /^(?:pulso|wrist)(?=$|[\s:–-])/i },
        { key: 'mao_esq',       re: /^(?:m[ãa]o\s+(?:lado\s+)?esquerda|left\s+hand)(?=$|[\s:–-])/i },
        { key: 'mao_dir',       re: /^(?:m[ãa]o\s+(?:lado\s+)?direita|right\s+hand)(?=$|[\s:–-])/i },
        { key: 'mao',           re: /^(?:m[ãa]o|hand)(?=$|[\s:–-])/i },
        { key: 'perna_esq',     re: /^(?:perna\s+(?:lado\s+)?esquerda|left\s+leg)(?=$|[\s:–-])/i },
        { key: 'perna_dir',     re: /^(?:perna\s+(?:lado\s+)?direita|right\s+leg)(?=$|[\s:–-])/i },
        { key: 'perna',         re: /^(?:perna|leg)(?=$|[\s:–-])/i },
        { key: 'tornozelo_esq', re: /^(?:tornozelo\s+(?:lado\s+)?esquerdo|left\s+ankle)(?=$|[\s:–-])/i },
        { key: 'tornozelo_dir', re: /^(?:tornozelo\s+(?:lado\s+)?direito|right\s+ankle)(?=$|[\s:–-])/i },
        { key: 'tornozelo',     re: /^(?:tornozelo|ankle)(?=$|[\s:–-])/i },
        { key: 'pe_esq',        re: /^(?:p[ée]\s+(?:lado\s+)?esquerdo|left\s+foot)(?=$|[\s:–-])/i },
        { key: 'pe_dir',        re: /^(?:p[ée]\s+(?:lado\s+)?direito|right\s+foot)(?=$|[\s:–-])/i },
        { key: 'pe',            re: /^(?:p[ée]|foot)(?=$|[\s:–-])/i },
        { key: 'cabeca',        re: /^(?:cabe[çc]a|head)(?=$|[\s:–-])/i },
        { key: 'peito',         re: /^(?:peito|chest)(?=$|[\s:–-])/i },
        { key: 'cintura',       re: /^(?:cintura|waist)(?=$|[\s:–-])/i },
        { key: 'bunda',         re: /^(?:bunda|butt(?:ocks)?)(?=$|[\s:–-])/i }
    ];

    let boxCache = null;
    let resizeObs = null;

    function limparTexto(str) {
        return String(str || '').replace(/\s+/g, ' ').trim();
    }

    function estaNaPaginaPersonagem() {
        return REGEX_PAGINA_PERSONAGEM.test(window.location.pathname || '');
    }

    function lerVerOriginalLocal() {
        try {
            return localStorage.getItem(STORAGE_KEY_LOCAL_ORIG) === '1';
        } catch (_) {
            return false;
        }
    }

    function salvarVerOriginalLocal(ativo) {
        try {
            localStorage.setItem(STORAGE_KEY_LOCAL_ORIG, ativo ? '1' : '0');
        } catch (_) { /* ignore */ }
    }

    function injetarEstilos() {
        if (document.getElementById(STYLE_ID)) return;
        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = `
            #${WRAPPER_ID} {
                padding: 8px 10px 10px 10px;
                box-sizing: border-box;
                color: #1f2937;
                display: flex;
                flex-direction: column;
                gap: 8px;
            }
            #${WRAPPER_ID} * {
                box-sizing: border-box;
            }
            #${WRAPPER_ID} .pm-rt-block {
                background: #f7f8f9;
                border: 1px solid #c5cdd2;
                border-radius: 7px;
                padding: 8px 10px;
                box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
            }
            #${WRAPPER_ID} .pm-rt-block-head {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 6px;
                margin-bottom: 6px;
                padding-bottom: 5px;
                border-bottom: 1px solid #e1e6ea;
            }
            #${WRAPPER_ID} .pm-rt-block-title {
                display: inline-flex;
                align-items: center;
                gap: 5px;
                font-size: 10.5px;
                font-weight: 700;
                color: #334155;
                text-transform: uppercase;
                letter-spacing: 0.3px;
            }
            #${WRAPPER_ID} .pm-rt-count {
                display: inline-flex;
                align-items: center;
                padding: 1px 6px;
                border-radius: 999px;
                background: #e9eef2;
                border: 1px solid #cfd6dc;
                color: #475569;
                font-size: 9.5px;
                font-weight: 700;
            }
            #${WRAPPER_ID} .pm-rt-warn {
                margin-bottom: 6px;
                padding: 5px 8px;
                border-radius: 5px;
                background: #f2f4f7;
                border: 1px dashed #c8d0d6;
                color: #475569;
                font-size: 10px;
                line-height: 1.35;
            }
            #${WRAPPER_ID} .pm-rt-clothes-list {
                display: flex;
                flex-wrap: wrap;
                gap: 5px;
            }
            #${WRAPPER_ID} .pm-rt-cloth-chip {
                display: inline-flex;
                align-items: center;
                flex-wrap: wrap;
                gap: 4px;
                padding: 3px 8px;
                border-radius: 6px;
                background: #ffffff;
                border: 1px solid #cfd6dc;
                font-size: 10.5px;
                color: #1e293b;
                line-height: 1.3;
            }
            #${WRAPPER_ID} .pm-rt-cloth-chip a {
                color: #2c5d83;
                font-weight: 600;
                text-decoration: none;
            }
            #${WRAPPER_ID} .pm-rt-cloth-chip a:hover {
                text-decoration: underline;
            }
            #${WRAPPER_ID} .pm-rt-cloth-mat {
                font-size: 9.5px;
                color: #64748b;
            }

            /* Mapa Corporal de Tatuagens */
            .pm-rt-map-host .pm-rt-stage {
                position: relative;
                display: grid;
                grid-template-columns: minmax(0, 1fr) 106px minmax(0, 1fr);
                align-items: center;
                gap: 10px;
                padding: 4px 2px;
                min-height: 210px;
            }
            .pm-rt-map-host .pm-rt-stage.only-right {
                grid-template-columns: 106px minmax(0, 1fr);
            }
            .pm-rt-map-host .pm-rt-stage.only-left {
                grid-template-columns: minmax(0, 1fr) 106px;
            }
            .pm-rt-map-host .pm-rt-col {
                display: flex;
                flex-direction: column;
                justify-content: center;
                gap: 7px;
                min-width: 0;
                z-index: 2;
            }
            .pm-rt-map-host .pm-rt-body-wrap {
                display: flex;
                align-items: center;
                justify-content: center;
                z-index: 2;
            }
            .pm-rt-map-host .pm-rt-body-svg {
                width: 102px;
                height: 202px;
                display: block;
                overflow: visible;
            }
            .pm-rt-map-host .pm-rt-lines-svg {
                position: absolute;
                inset: 0;
                width: 100%;
                height: 100%;
                pointer-events: none;
                z-index: 1;
            }
            .pm-rt-map-host .pm-rt-tat-card {
                background: #ffffff;
                border: 1px solid #c5cdd2;
                border-radius: 6px;
                padding: 5px 7px;
                box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
                min-width: 0;
            }
            .pm-rt-map-host .pm-rt-tat-card-head {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 4px;
                margin-bottom: 4px;
            }
            .pm-rt-map-host .pm-rt-tat-part {
                font-size: 9px;
                font-weight: 700;
                color: #475569;
                line-height: 1.2;
            }
            .pm-rt-map-host .pm-rt-tat-back {
                padding: 0 4px;
                border-radius: 3px;
                background: #eef2f5;
                border: 1px solid #cfd6dc;
                color: #64748b;
                font-size: 8.5px;
                font-weight: 700;
                text-transform: uppercase;
            }
            .pm-rt-map-host .pm-rt-tat-items {
                display: flex;
                flex-direction: column;
                gap: 4px;
            }
            .pm-rt-map-host .pm-rt-tat-item-row {
                display: flex;
                align-items: center;
                justify-content: flex-start;
                gap: 5px;
                min-width: 0;
            }
            .pm-rt-map-host .pm-rt-tat-item-row.has-qual {
                flex-direction: column;
                align-items: flex-start;
                gap: 3px;
            }
            .pm-rt-map-host .pm-rt-tat-item-row.has-qual + .pm-rt-tat-item-row.has-qual {
                padding-top: 4px;
                border-top: 1px dashed #e2e8f0;
            }
            .pm-rt-map-host .pm-rt-tat-art {
                width: 100%;
                min-width: 0;
                overflow: hidden;
                font-size: 10.5px;
                line-height: 1.3;
            }
            .pm-rt-map-host .pm-rt-tat-art-inner {
                display: inline-flex;
                align-items: center;
                gap: 3px;
                white-space: nowrap;
                transform-origin: left top;
            }
            .pm-rt-map-host .pm-rt-tat-qual {
                display: inline-flex;
                align-items: center;
                padding: 1px 6px;
                border-radius: 999px;
                background: #eef2f5;
                border: 1px solid #cfd6dc;
                font-size: 9px;
                font-weight: 600;
                line-height: 1.3;
                white-space: nowrap;
                max-width: 100%;
            }
            .pm-rt-map-host .pm-rt-tat-qual a {
                color: #2c5d83;
                text-decoration: none;
            }
            .pm-rt-map-host .pm-rt-tat-qual a:hover {
                text-decoration: underline;
            }
            @media (max-width: 520px) {
                .pm-rt-map-host .pm-rt-stage,
                .pm-rt-map-host .pm-rt-stage.only-right,
                .pm-rt-map-host .pm-rt-stage.only-left {
                    grid-template-columns: 88px minmax(0, 1fr);
                    gap: 10px;
                }
                .pm-rt-map-host .pm-rt-body-wrap {
                    grid-column: 1;
                    grid-row: 1 / span 2;
                    align-self: center;
                }
                .pm-rt-map-host .pm-rt-col-left,
                .pm-rt-map-host .pm-rt-col-right {
                    grid-column: 2;
                }
                .pm-rt-map-host .pm-rt-body-svg {
                    width: 86px;
                    height: 172px;
                }
            }
            #${WRAPPER_ID} .pm-rt-empty-tat {
                font-size: 10.5px;
                color: #64748b;
                font-style: italic;
                padding: 2px 0;
            }
            #${WRAPPER_ID} .pm-rt-footer {
                display: flex;
                align-items: center;
                justify-content: space-between;
                flex-wrap: wrap;
                gap: 6px;
            }
            #${WRAPPER_ID} .pm-rt-note {
                font-size: 9.5px;
                color: #64748b;
            }
            #${WRAPPER_ID} .pm-rt-mini-btn {
                display: inline-flex;
                align-items: center;
                padding: 2px 8px;
                border-radius: 5px;
                border: 1px solid #c5cdd2;
                background: #f7f8f9;
                color: #475569;
                font-size: 10px;
                font-weight: 600;
                cursor: pointer;
                margin-left: auto;
            }
            #${WRAPPER_ID} .pm-rt-mini-btn:hover {
                background: #eef2f5;
                color: #1e293b;
                border-color: #94a3b8;
            }
            #${ORIG_BTN_ID} {
                display: inline-flex;
                align-items: center;
                margin: 4px 10px 8px 10px;
                padding: 3px 9px;
                border-radius: 5px;
                border: 1px solid #c5cdd2;
                background: #f7f8f9;
                color: #334155;
                font-size: 10px;
                font-weight: 600;
                cursor: pointer;
            }
            #${ORIG_BTN_ID}:hover {
                background: #eef2f5;
                border-color: #94a3b8;
            }
        `;
        document.head.appendChild(style);
    }

    function encontrarCaixaRoupasETatuagens() {
        const ppmContent = document.getElementById('ppm-content');
        if (!ppmContent) return null;
        const boxes = Array.from(ppmContent.querySelectorAll('.box')).filter(b => !b.classList.contains('pm-ba-ignore'));
        for (const box of boxes) {
            const h2 = box.querySelector(':scope > h2, h2');
            if (!h2) continue;
            if (REGEX_TITULO_BOX.test(limparTexto(h2.textContent))) {
                return box;
            }
        }
        return null;
    }

    function identificarRegiaoTatuagem(texto) {
        const t = limparTexto(texto);
        for (const regra of REGRAS_REGIOES) {
            const m = t.match(regra.re);
            if (m) {
                return {
                    key: regra.key,
                    regex: regra.re,
                    matchedLabel: limparTexto(m[0])
                };
            }
        }
        return null;
    }

    function removerLabelInicioDom(clone, regexLabel) {
        const walker = document.createTreeWalker(clone, NodeFilter.SHOW_TEXT);
        let node;
        while ((node = walker.nextNode())) {
            const val = node.nodeValue || '';
            if (!val.trim()) continue;
            const trimmedLeft = val.replace(/^\s+/, '');
            const m = trimmedLeft.match(regexLabel);
            if (m) {
                const resto = trimmedLeft.slice(m[0].length).replace(/^\s*[:\-–]?\s*/, '');
                const parentEl = node.parentElement;
                node.nodeValue = resto;
                if (!resto && parentEl && parentEl !== clone && !limparTexto(parentEl.textContent) && !parentEl.querySelector('img, svg')) {
                    parentEl.remove();
                }
            }
            break;
        }
    }

    function extrairSegmentosBox(box, h2) {
        const segmentos = [];
        const tmpRoot = document.createElement('div');
        Array.from(box.childNodes).forEach(node => {
            if (node === h2) return;
            if (node.nodeType === 1 && (node.id === WRAPPER_ID || node.id === ORIG_BTN_ID || node.classList.contains('pm-ba-ignore'))) return;
            tmpRoot.appendChild(node.cloneNode(true));
        });

        const dividirPorBr = (html) => {
            String(html || '')
                .split(/<br\s*\/?>/i)
                .map(h => h.trim())
                .filter(Boolean)
                .forEach(parte => {
                    const div = document.createElement('div');
                    div.innerHTML = parte;
                    if (limparTexto(div.textContent)) {
                        segmentos.push(div);
                    }
                });
        };

        const coletarDeNo = (container) => {
            let bufferInline = '';
            const descarregarInline = () => {
                if (bufferInline.trim()) {
                    dividirPorBr(bufferInline);
                    bufferInline = '';
                }
            };

            Array.from(container.childNodes).forEach(node => {
                if (node.nodeType === 3) {
                    bufferInline += node.nodeValue || '';
                    return;
                }
                if (node.nodeType !== 1) return;

                const tag = node.tagName;
                if (tag === 'BR') {
                    bufferInline += '<br>';
                    return;
                }
                if (tag === 'UL' || tag === 'OL') {
                    descarregarInline();
                    Array.from(node.querySelectorAll('li')).forEach(li => {
                        if (limparTexto(li.textContent)) segmentos.push(li);
                    });
                    return;
                }
                if (tag === 'TABLE') {
                    descarregarInline();
                    Array.from(node.querySelectorAll('tr')).forEach(tr => {
                        if (!tr.querySelector('th') && limparTexto(tr.textContent)) {
                            segmentos.push(tr);
                        }
                    });
                    return;
                }
                if (tag === 'P' || tag === 'DIV' || tag === 'BLOCKQUOTE') {
                    descarregarInline();
                    if (node.querySelector('p, ul, ol, table')) {
                        coletarDeNo(node);
                    } else {
                        dividirPorBr(node.innerHTML);
                    }
                    return;
                }

                bufferInline += node.outerHTML || '';
            });
            descarregarInline();
        };

        coletarDeNo(tmpRoot);
        return segmentos;
    }

    function ehSegmentoIniciadoPorLink(seg) {
        if (!seg) return false;
        const walker = document.createTreeWalker(seg, NodeFilter.SHOW_TEXT);
        let node;
        while ((node = walker.nextNode())) {
            if (!(node.nodeValue || '').trim()) continue;
            return Boolean(node.parentElement && node.parentElement.closest('a'));
        }
        return false;
    }

    function extrairDadosCaixa(box) {
        const h2 = box.querySelector(':scope > h2, h2');
        const segmentos = extrairSegmentosBox(box, h2);

        let avisoSemRoupa = '';
        let notaCobertura = '';
        const roupas = [];
        const tattoosMap = new Map();

        segmentos.forEach(seg => {
            const txt = limparTexto(seg.textContent);
            if (!txt) return;

            if (/n[ãa]o\s+est[áa]\s+usando\s+nenhuma\s+pe[çc]a\s+de\s+roupa|not\s+wearing\s+anything/i.test(txt)) {
                avisoSemRoupa = txt;
                return;
            }
            if (/^nota\s*:.*tatuagens|^note\s*:.*tattoos/i.test(txt)) {
                notaCobertura = txt;
                return;
            }

            const regiao = !ehSegmentoIniciadoPorLink(seg) ? identificarRegiaoTatuagem(txt) : null;
            if (regiao) {
                const clone = seg.cloneNode(true);
                removerLabelInicioDom(clone, regiao.regex);
                const ponto = PONTOS_CORPO[regiao.key] || { side: 'right', back: false, label: regiao.matchedLabel };
                if (!tattoosMap.has(regiao.key)) {
                    tattoosMap.set(regiao.key, {
                        key: regiao.key,
                        label: regiao.matchedLabel || ponto.label,
                        side: ponto.side,
                        back: Boolean(ponto.back),
                        artes: []
                    });
                }
                tattoosMap.get(regiao.key).artes.push(clone);
                return;
            }

            // Roupa / Acessório
            const link = seg.querySelector('a');
            if (link) {
                const nome = limparTexto(link.textContent);
                const href = link.getAttribute('href') || '#';
                const resto = limparTexto(txt.replace(nome, ''));
                roupas.push({ nome, href, material: resto });
            } else {
                roupas.push({ nome: txt, href: '', material: '' });
            }
        });

        return {
            avisoSemRoupa,
            notaCobertura,
            roupas,
            gruposTatuagens: Array.from(tattoosMap.values())
        };
    }

    function criarSilhuetaCorpoSvg(chavesAtivas) {
        const ns = 'http://www.w3.org/2000/svg';
        const svg = document.createElementNS(ns, 'svg');
        svg.setAttribute('viewBox', '0 0 140 276');
        svg.setAttribute('class', 'pm-rt-body-svg');
        svg.setAttribute('aria-hidden', 'true');

        // Silhueta anatômica limpa e neutra
        const paths = [
            // Cabeça
            '<circle cx="70" cy="23" r="14" fill="#e5eaee" stroke="#8b9aa6" stroke-width="1.5"/>',
            // Pescoço
            '<path d="M64 36 L64 49 L76 49 L76 36" fill="#e5eaee" stroke="#8b9aa6" stroke-width="1.4" stroke-linejoin="round"/>',
            // Tronco + Braços + Pernas
            '<path d="M64 48 C56 50 43 54 38 62 L23 125 L16 149 C15 154 20 158 24 153 L31 132 L42 84 L46 132 L43 196 L46 254 L42 263 C41 267 56 267 58 263 L60 250 L64 162 L70 156 L76 162 L80 250 L82 263 C84 267 99 267 98 263 L94 254 L97 196 L94 132 L98 84 L109 132 L116 153 C120 158 125 154 124 149 L117 125 L102 62 C97 54 84 50 76 48 Z" fill="#e5eaee" stroke="#8b9aa6" stroke-width="1.5" stroke-linejoin="round"/>',
            // Linha sutil do peito / cintura para referência anatômica
            '<path d="M51 82 Q70 86 89 82" fill="none" stroke="#c3cdd5" stroke-width="1" stroke-dasharray="2 2"/>',
            '<path d="M49 123 Q70 126 91 123" fill="none" stroke="#c3cdd5" stroke-width="1" stroke-dasharray="2 2"/>'
        ];
        svg.innerHTML = paths.join('');

        // Desenha marcadores apenas nos pontos principais + pontos ativos
        const referenciaDiscreta = ['cabeca', 'peito', 'cintura', 'braco_dir', 'braco_esq', 'perna_dir', 'perna_esq'];
        const exibirSet = new Set([...referenciaDiscreta, ...chavesAtivas]);

        exibirSet.forEach(key => {
            const p = PONTOS_CORPO[key];
            if (!p) return;
            const ativo = chavesAtivas.has(key);
            if (ativo) {
                const halo = document.createElementNS(ns, 'circle');
                halo.setAttribute('cx', String(p.x));
                halo.setAttribute('cy', String(p.y));
                halo.setAttribute('r', '6.8');
                halo.setAttribute('fill', 'rgba(44, 93, 131, 0.16)');
                svg.appendChild(halo);
            }
            const dot = document.createElementNS(ns, 'circle');
            dot.setAttribute('cx', String(p.x));
            dot.setAttribute('cy', String(p.y));
            dot.setAttribute('r', ativo ? '3.6' : '1.9');
            dot.setAttribute('fill', ativo ? '#2c5d83' : '#b8c4ce');
            if (ativo) {
                dot.setAttribute('stroke', '#ffffff');
                dot.setAttribute('stroke-width', '1.1');
            }
            dot.dataset.pmBodyPoint = key;
            svg.appendChild(dot);
        });

        return svg;
    }

    function desenharLinhasConectoras(stage) {
        if (!stage || !document.contains(stage)) return;
        const linesSvg = stage.querySelector('.pm-rt-lines-svg');
        const bodySvg = stage.querySelector('.pm-rt-body-svg');
        if (!linesSvg || !bodySvg) return;

        const stageRect = stage.getBoundingClientRect();
        if (stageRect.width <= 0 || stageRect.height <= 0) return;

        const bodyRect = bodySvg.getBoundingClientRect();
        const bodyCenterX = bodyRect.left + bodyRect.width / 2;

        linesSvg.setAttribute('viewBox', `0 0 ${stageRect.width} ${stageRect.height}`);
        linesSvg.textContent = '';

        const ns = 'http://www.w3.org/2000/svg';
        const cards = Array.from(stage.querySelectorAll('.pm-rt-tat-card'));

        cards.forEach(card => {
            const key = card.dataset.pmBodyPart;
            if (!key) return;
            const dot = bodySvg.querySelector(`[data-pm-body-point="${key}"]`);
            if (!dot) return;

            const dotRect = dot.getBoundingClientRect();
            const cardRect = card.getBoundingClientRect();

            const x1 = (dotRect.left + dotRect.width / 2) - stageRect.left;
            const y1 = (dotRect.top + dotRect.height / 2) - stageRect.top;

            const naEsquerda = (cardRect.left + cardRect.width / 2) < bodyCenterX;
            const x2 = (naEsquerda ? cardRect.right : cardRect.left) - stageRect.left;
            const y2 = (cardRect.top + cardRect.height / 2) - stageRect.top;

            const dx = (x2 - x1) * 0.48;
            const d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${(x1 + dx).toFixed(1)} ${y1.toFixed(1)}, ${(x2 - dx).toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;

            const path = document.createElementNS(ns, 'path');
            path.setAttribute('d', d);
            path.setAttribute('fill', 'none');
            path.setAttribute('stroke', '#8da0ae');
            path.setAttribute('stroke-width', '1.3');
            path.setAttribute('stroke-linecap', 'round');
            linesSvg.appendChild(path);

            const endDot = document.createElementNS(ns, 'circle');
            endDot.setAttribute('cx', x2.toFixed(1));
            endDot.setAttribute('cy', y2.toFixed(1));
            endDot.setAttribute('r', '2.2');
            endDot.setAttribute('fill', '#2c5d83');
            linesSvg.appendChild(endDot);
        });
    }

    function criarCardGrupoTatuagem(grupo) {
        const card = document.createElement('div');
        card.className = 'pm-rt-tat-card';
        card.dataset.pmBodyPart = grupo.key;

        const head = document.createElement('div');
        head.className = 'pm-rt-tat-card-head';

        const part = document.createElement('span');
        part.className = 'pm-rt-tat-part';
        part.textContent = grupo.label;
        head.appendChild(part);

        if (grupo.back) {
            const backTag = document.createElement('span');
            backTag.className = 'pm-rt-tat-back';
            backTag.textContent = tUtils('Costas', 'Back');
            head.appendChild(backTag);
        }
        card.appendChild(head);

        const items = document.createElement('div');
        items.className = 'pm-rt-tat-items';
        grupo.artes.forEach(entrada => {
            const artNode = entrada && entrada.artNode ? entrada.artNode : entrada;
            const qualNode = entrada && entrada.qualNode ? entrada.qualNode : null;

            const itemRow = document.createElement('div');
            itemRow.className = qualNode ? 'pm-rt-tat-item-row has-qual' : 'pm-rt-tat-item-row';

            const row = document.createElement('div');
            row.className = 'pm-rt-tat-art';
            const inner = document.createElement('span');
            inner.className = 'pm-rt-tat-art-inner';
            while (artNode.firstChild) inner.appendChild(artNode.firstChild);
            row.appendChild(inner);
            itemRow.appendChild(row);

            if (qualNode) {
                const qualWrap = document.createElement('span');
                qualWrap.className = 'pm-rt-tat-qual';
                while (qualNode.firstChild) qualWrap.appendChild(qualNode.firstChild);
                itemRow.appendChild(qualWrap);
            }

            items.appendChild(itemRow);
        });
        card.appendChild(items);
        return card;
    }

    function obterInfoRegiao(regiaoKey, matchedLabel = '') {
        const p = PONTOS_CORPO[regiaoKey];
        const label = p ? tUtils(p.label, p.labelEn) : matchedLabel;
        return {
            key: regiaoKey,
            label,
            side: p ? p.side : 'right',
            back: Boolean(p.back)
        };
    }

    function montarMapaTatuagensEm(container, gruposTatuagens) {
        if (!container) return null;
        injetarEstilos();
        container.classList.add('pm-rt-map-host');

        const stage = document.createElement('div');
        stage.className = 'pm-rt-stage';

        const leftGroups = [];
        const rightGroups = [];
        gruposTatuagens.forEach(g => {
            if (g.side === 'left') leftGroups.push(g);
            else rightGroups.push(g);
        });

        // Ordena verticalmente pelo eixo Y anatômico no SVG para minimizar cruzamento de linhas
        const sortByY = (a, b) => ((PONTOS_CORPO[a.key]?.y || 0) - (PONTOS_CORPO[b.key]?.y || 0));
        leftGroups.sort(sortByY);
        rightGroups.sort(sortByY);

        if (leftGroups.length === 0) stage.classList.add('only-right');
        else if (rightGroups.length === 0) stage.classList.add('only-left');

        const ns = 'http://www.w3.org/2000/svg';
        const linesSvg = document.createElementNS(ns, 'svg');
        linesSvg.setAttribute('class', 'pm-rt-lines-svg');
        stage.appendChild(linesSvg);

        if (leftGroups.length > 0) {
            const colLeft = document.createElement('div');
            colLeft.className = 'pm-rt-col pm-rt-col-left';
            leftGroups.forEach(g => colLeft.appendChild(criarCardGrupoTatuagem(g)));
            stage.appendChild(colLeft);
        }

        const bodyWrap = document.createElement('div');
        bodyWrap.className = 'pm-rt-body-wrap';
        const chavesAtivas = new Set(gruposTatuagens.map(g => g.key));
        bodyWrap.appendChild(criarSilhuetaCorpoSvg(chavesAtivas));
        stage.appendChild(bodyWrap);

        if (rightGroups.length > 0) {
            const colRight = document.createElement('div');
            colRight.className = 'pm-rt-col pm-rt-col-right';
            rightGroups.forEach(g => colRight.appendChild(criarCardGrupoTatuagem(g)));
            stage.appendChild(colRight);
        }

        container.appendChild(stage);

        const atualizarStage = () => {
            ajustarEscalaTatuagens(stage);
            desenharLinhasConectoras(stage);
        };
        window.requestAnimationFrame(atualizarStage);
        if (typeof ResizeObserver === 'function') {
            if (resizeObs) resizeObs.disconnect();
            resizeObs = new ResizeObserver(atualizarStage);
            resizeObs.observe(stage);
        }
        return stage;
    }

    function ajustarEscalaTatuagens(stage) {
        if (!stage || !document.contains(stage)) return;
        const arts = Array.from(stage.querySelectorAll('.pm-rt-tat-art'));
        arts.forEach(art => {
            const inner = art.querySelector('.pm-rt-tat-art-inner');
            if (!inner) return;
            inner.style.transform = '';
            art.style.height = '';
            const disponivel = art.clientWidth;
            const largura = inner.scrollWidth;
            const altura = inner.offsetHeight;
            if (disponivel > 0 && largura > disponivel) {
                const scale = Math.max(0.35, disponivel / largura);
                inner.style.transform = `scale(${scale.toFixed(3)})`;
                if (altura > 0) {
                    art.style.height = `${Math.ceil(altura * scale) + 1}px`;
                }
            }
        });
    }

    function renderizarConteudo(box, h2, dados) {
        let wrap = document.getElementById(WRAPPER_ID);
        if (!wrap) {
            wrap = document.createElement('div');
            wrap.id = WRAPPER_ID;
            wrap.className = 'pm-ba-ignore pm-rt-map-host';
            box.appendChild(wrap);
        }
        wrap.textContent = '';

        // 1. Balão de Roupas e Acessórios
        const clothesBlock = document.createElement('div');
        clothesBlock.className = 'pm-rt-block';

        const cHead = document.createElement('div');
        cHead.className = 'pm-rt-block-head';
        const cTitle = document.createElement('span');
        cTitle.className = 'pm-rt-block-title';
        cTitle.innerHTML = `${SVG_SHIRT}<span>${tUtils('Roupas & Acessórios', 'Clothes & Accessories')}</span>`;
        const cCount = document.createElement('span');
        cCount.className = 'pm-rt-count';
        cCount.textContent = String(dados.roupas.length);
        cHead.appendChild(cTitle);
        cHead.appendChild(cCount);
        clothesBlock.appendChild(cHead);

        if (dados.avisoSemRoupa) {
            const warn = document.createElement('div');
            warn.className = 'pm-rt-warn';
            warn.textContent = dados.avisoSemRoupa;
            clothesBlock.appendChild(warn);
        }

        if (dados.roupas.length > 0) {
            const list = document.createElement('div');
            list.className = 'pm-rt-clothes-list';
            dados.roupas.forEach(r => {
                const chip = document.createElement('span');
                chip.className = 'pm-rt-cloth-chip';
                if (r.href) {
                    const a = document.createElement('a');
                    a.href = r.href;
                    a.textContent = r.nome;
                    chip.appendChild(a);
                } else {
                    const sp = document.createElement('span');
                    sp.textContent = r.nome;
                    chip.appendChild(sp);
                }
                if (r.material) {
                    const mat = document.createElement('span');
                    mat.className = 'pm-rt-cloth-mat';
                    mat.textContent = r.material;
                    chip.appendChild(mat);
                }
                list.appendChild(chip);
            });
            clothesBlock.appendChild(list);
        } else if (!dados.avisoSemRoupa) {
            const empty = document.createElement('div');
            empty.className = 'pm-rt-empty-tat';
            empty.textContent = tUtils('Nenhuma peça em destaque.', 'No featured items.');
            clothesBlock.appendChild(empty);
        }
        wrap.appendChild(clothesBlock);

        // 2. Bloco de Tatuagens (Mapa Corporal quando houver visíveis; aviso compacto quando todas cobertas)
        const totalTatuagens = dados.gruposTatuagens.reduce((acc, g) => acc + g.artes.length, 0);
        const tatBlock = document.createElement('div');
        tatBlock.className = 'pm-rt-block';

        const tHead = document.createElement('div');
        tHead.className = 'pm-rt-block-head';
        const tTitle = document.createElement('span');
        tTitle.className = 'pm-rt-block-title';
        tTitle.innerHTML = `${SVG_NEEDLE}<span>${tUtils('Tatuagens Visíveis', 'Visible Tattoos')}</span>`;
        const tCount = document.createElement('span');
        tCount.className = 'pm-rt-count';
        tCount.textContent = String(totalTatuagens);
        tHead.appendChild(tTitle);
        tHead.appendChild(tCount);
        tatBlock.appendChild(tHead);

        if (totalTatuagens === 0) {
            const msg = document.createElement('div');
            msg.className = 'pm-rt-empty-tat';
            msg.textContent = tUtils('Nenhuma tatuagem visível (todas cobertas pelas roupas atuais ou sem tatuagens).', 'No visible tattoos (all covered by current clothes or no tattoos).');
            tatBlock.appendChild(msg);
        } else {
            montarMapaTatuagensEm(tatBlock, dados.gruposTatuagens);
        }

        wrap.appendChild(tatBlock);

        // Rodapé com nota e botão Ver original
        const footer = document.createElement('div');
        footer.className = 'pm-rt-footer';
        if (dados.notaCobertura) {
            const note = document.createElement('span');
            note.className = 'pm-rt-note';
            note.textContent = dados.notaCobertura;
            footer.appendChild(note);
        }
        const btnOrig = document.createElement('button');
        btnOrig.type = 'button';
        btnOrig.className = 'pm-rt-mini-btn';
        btnOrig.textContent = tUtils('Ver original', 'View original');
        btnOrig.onclick = () => {
            salvarVerOriginalLocal(true);
            mostrarOriginalComBotaoRetorno();
        };
        footer.appendChild(btnOrig);
        wrap.appendChild(footer);
    }

    function restaurarOriginal() {
        if (resizeObs) {
            resizeObs.disconnect();
            resizeObs = null;
        }
        const wrap = document.getElementById(WRAPPER_ID);
        if (wrap) wrap.remove();
        const btn = document.getElementById(ORIG_BTN_ID);
        if (btn) btn.remove();

        const box = boxCache || encontrarCaixaRoupasETatuagens();
        if (!box) return;
        Array.from(box.children).forEach(ch => {
            if (ch.dataset && ch.dataset.pmRtHidden === '1') {
                ch.style.removeProperty('display');
                delete ch.dataset.pmRtHidden;
            }
        });
    }

    function mostrarOriginalComBotaoRetorno() {
        restaurarOriginal();
        if (lerModoVisualModulo('roupas-tatuagens') !== 'adaptada') return;
        const box = boxCache || encontrarCaixaRoupasETatuagens();
        if (!box) return;

        const btn = document.createElement('button');
        btn.id = ORIG_BTN_ID;
        btn.type = 'button';
        btn.className = 'pm-ba-ignore';
        btn.textContent = tUtils('Visual adaptado', 'Adapted view');
        btn.onclick = () => {
            salvarVerOriginalLocal(false);
            aplicarVisualAdaptado();
        };
        box.appendChild(btn);
    }

    function aplicarVisualAdaptado() {
        if (!estaNaPaginaPersonagem()) return;
        injetarEstilos();
        const box = boxCache || encontrarCaixaRoupasETatuagens();
        if (!box) return;
        boxCache = box;

        if (lerVerOriginalLocal()) {
            mostrarOriginalComBotaoRetorno();
            return;
        }

        const btnOrig = document.getElementById(ORIG_BTN_ID);
        if (btnOrig) btnOrig.remove();

        const dados = extrairDadosCaixa(box);
        const h2 = box.querySelector(':scope > h2, h2');
        Array.from(box.children).forEach(ch => {
            if (ch === h2 || ch.id === WRAPPER_ID || ch.id === ORIG_BTN_ID) return;
            if (ch.dataset.pmRtHidden !== '1') {
                ch.dataset.pmRtHidden = '1';
                ch.style.setProperty('display', 'none', 'important');
            }
        });

        renderizarConteudo(box, h2, dados);
    }

    function setModo(modo) {
        if (!estaNaPaginaPersonagem()) return;
        if (modo === 'adaptada') {
            aplicarVisualAdaptado();
        } else {
            restaurarOriginal();
        }
    }

    function init() {
        if (!document.body || !estaNaPaginaPersonagem()) return;
        if (window.__PM_ROUPAS_TATUAGENS_LOADED__) return;
        window.__PM_ROUPAS_TATUAGENS_LOADED__ = true;

        injetarEstilos();
        if (lerModoVisualModulo('roupas-tatuagens') === 'adaptada') {
            aplicarVisualAdaptado();
        }
    }

    return {
        init,
        setModo,
        identificarRegiaoTatuagem,
        obterInfoRegiao,
        montarMapaTatuagensEm
    };
})();
