import { lerModoVisualModulo } from '../core/storage.js';
import { tUtils } from '../core/i18n.js';

// =========================================================================
// MÓDULO ISOLADO 16: Informações básicas do Local (/Locale/)
// Ativo no visual "Adaptada": organiza os dados da janela "Informações
// básicas" em cards limpos com ícones semânticos e barra sutil de condição.
// Sem requisições extras.
// =========================================================================
export const ModuloLocalInfo = (() => {
    const STYLE_ID = 'pm-li-styles';
    const WRAP_CLASS = 'pm-li-wrap';
    const ORIG_BTN_CLASS = 'pm-li-orig-btn';
    const STORAGE_KEY_LOCAL_ORIG = 'pm_utils_li_ver_original_v1';

    const REGEX_ROTA_LOCAL = /\/World\/Popmundo\.aspx\/Locale(?:\/\d+)?\/?$/i;

    const SVG_MAP = {
        tipo: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4"/><path d="M2 7h20"/></svg>',
        cidade: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"/><path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2"/><path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2"/><path d="M10 6h4"/><path d="M10 10h4"/><path d="M10 14h4"/></svg>',
        zona: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 10c0 6-9 12-9 12s-9-6-9-12a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>',
        admin: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="20" height="14" x="2" y="7" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>',
        qualidade: '<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true"><path d="M12 2.5l2.93 5.94 6.56.95-4.74 4.62 1.12 6.53L12 17.45l-5.87 3.09 1.12-6.53L2.51 9.39l6.56-.95L12 2.5z"/></svg>',
        condicao: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/></svg>',
        dinheiro: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="8" r="6"/><path d="M18.09 10.37A6 6 0 1 1 10.34 18"/><path d="M7 6h1v4"/><path d="m16.71 13.88.7.71-2.82 2.82"/></svg>',
        custo: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M13 5v2"/><path d="M13 17v2"/><path d="M13 11v2"/></svg>',
        pessoas: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="3"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a3 3 0 0 1 0 5.75"/></svg>',
        musica: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>',
        info: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>'
    };

    function limparTexto(str) {
        return String(str || '').replace(/\s+/g, ' ').trim();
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
            body.pm-utils-modo-adaptado .pm-li-orig-hidden {
                display: none !important;
            }
            .${WRAP_CLASS} {
                padding: 9px 11px 10px 11px;
                box-sizing: border-box;
                color: #1f2937;
            }
            .${WRAP_CLASS} * {
                box-sizing: border-box;
            }
            .${WRAP_CLASS} .pm-li-grid {
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 7px;
            }
            @media (max-width: 520px) {
                .${WRAP_CLASS} .pm-li-grid {
                    grid-template-columns: 1fr;
                }
            }
            .${WRAP_CLASS} .pm-li-card {
                display: flex;
                align-items: flex-start;
                gap: 9px;
                padding: 7px 9px;
                background: #f7f8f9;
                border: 1px solid #c5cdd2;
                border-radius: 7px;
                box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
                min-width: 0;
                transition: border-color 0.15s ease, background 0.15s ease;
            }
            .${WRAP_CLASS} .pm-li-card:hover {
                background: #ffffff;
                border-color: #aab5be;
            }
            .${WRAP_CLASS} .pm-li-ico {
                width: 24px;
                height: 24px;
                border-radius: 6px;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                flex-shrink: 0;
                margin-top: 1px;
                background: #eef2f5;
                border: 1px solid #cfd6dc;
                color: #475569;
            }
            .${WRAP_CLASS} .pm-li-ico.tone-gold {
                background: #f8f3e3;
                border-color: #e4d4a6;
                color: #9e6b17;
            }
            .${WRAP_CLASS} .pm-li-ico.tone-money {
                background: #eef3f0;
                border-color: #cbd8cf;
                color: #356649;
            }
            .${WRAP_CLASS} .pm-li-ico.tone-cost {
                background: #f5f2eb;
                border-color: #dcd3be;
                color: #7c5821;
            }
            .${WRAP_CLASS} .pm-li-ico.tone-cond-high {
                background: #eef3f0;
                border-color: #cbd8cf;
                color: #356649;
            }
            .${WRAP_CLASS} .pm-li-ico.tone-cond-med {
                background: #f5f2eb;
                border-color: #dcd3be;
                color: #856122;
            }
            .${WRAP_CLASS} .pm-li-ico.tone-cond-low {
                background: #f6eeee;
                border-color: #dfcbcb;
                color: #8c4545;
            }
            .${WRAP_CLASS} .pm-li-body {
                display: flex;
                flex-direction: column;
                gap: 2px;
                flex: 1;
                min-width: 0;
            }
            .${WRAP_CLASS} .pm-li-label {
                font-size: 9.5px;
                font-weight: 700;
                color: #64748b;
                letter-spacing: 0.2px;
                line-height: 1.2;
            }
            .${WRAP_CLASS} .pm-li-val {
                font-size: 11.5px;
                font-weight: 600;
                color: #1e293b;
                line-height: 1.3;
                word-break: break-word;
            }
            .${WRAP_CLASS} .pm-li-val a {
                color: #2c5d83;
                text-decoration: none;
            }
            .${WRAP_CLASS} .pm-li-val a:hover {
                text-decoration: underline;
            }
            .${WRAP_CLASS} .pm-li-val img {
                vertical-align: middle;
                display: inline-block;
            }
            .${WRAP_CLASS} .pm-li-val .pm-ba-pct {
                font-size: 10px;
                font-weight: 600;
                color: #64748b;
            }
            .${WRAP_CLASS} .pm-li-stars-wrap {
                display: inline-flex;
                align-items: center;
                gap: 2px;
                padding: 2px 6px;
                border-radius: 999px;
                background: #ffffff;
                border: 1px solid #dfe4e8;
            }
            .${WRAP_CLASS} .pm-li-cond-track {
                width: 100%;
                height: 4px;
                border-radius: 999px;
                background: #e4e8ec;
                overflow: hidden;
                margin-top: 3px;
            }
            .${WRAP_CLASS} .pm-li-cond-fill {
                height: 100%;
                border-radius: 999px;
            }
            .${WRAP_CLASS} .pm-li-cond-fill.tier-high {
                background: linear-gradient(90deg, #4b8763 0%, #68a681 100%);
            }
            .${WRAP_CLASS} .pm-li-cond-fill.tier-med {
                background: linear-gradient(90deg, #b88435 0%, #d19d4f 100%);
            }
            .${WRAP_CLASS} .pm-li-cond-fill.tier-low {
                background: linear-gradient(90deg, #a65757 0%, #c47474 100%);
            }
            .${WRAP_CLASS} .pm-li-footer {
                display: flex;
                align-items: center;
                justify-content: flex-end;
                margin-top: 7px;
            }
            .${WRAP_CLASS} .${ORIG_BTN_CLASS},
            .${ORIG_BTN_CLASS}.is-outside {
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
            }
            .${WRAP_CLASS} .${ORIG_BTN_CLASS}:hover,
            .${ORIG_BTN_CLASS}.is-outside:hover {
                background: #eef2f5;
                color: #1e293b;
                border-color: #94a3b8;
            }
            .${ORIG_BTN_CLASS}.is-outside {
                display: none;
                margin: 2px 10px 8px auto;
            }
            body.pm-utils-modo-adaptado .${ORIG_BTN_CLASS}.is-outside {
                display: inline-flex;
            }
        `;
        document.head.appendChild(style);
    }

    function ehCaixaInfoBasicaLocal(box, h2) {
        if (!box || !h2) return false;
        const titulo = limparTexto(h2.textContent);
        if (!/^informa[çc][õo]es\s+b[áa]sicas$|^basic\s+info(?:rmation)?$/i.test(titulo)) {
            return false;
        }
        const path = window.location.pathname || '';
        if (REGEX_ROTA_LOCAL.test(path)) return true;

        const txt = box.textContent || '';
        return /tipo\s+de\s+local|locale\s+type|zona\s+da\s+cidade|city\s+district/i.test(txt);
    }

    function encontrarCaixaInfoLocal() {
        const ppmContent = document.getElementById('ppm-content');
        if (!ppmContent) return null;
        const boxes = Array.from(ppmContent.querySelectorAll('.box')).filter(b => !b.classList.contains('pm-ba-ignore'));
        for (const box of boxes) {
            const h2 = box.querySelector(':scope > h2, h2');
            if (ehCaixaInfoBasicaLocal(box, h2)) {
                return { box, h2 };
            }
        }
        return null;
    }

    function identificarCampo(labelTexto, valorTexto) {
        const rot = limparTexto(labelTexto).replace(/:$/, '');
        if (/tipo\s+de\s+local|locale\s+type|type/i.test(rot)) {
            return { key: 'tipo', svg: SVG_MAP.tipo, tone: '' };
        }
        if (/zona\s+da\s+cidade|district|zone|bairro/i.test(rot)) {
            return { key: 'zona', svg: SVG_MAP.zona, tone: '' };
        }
        if (/cidade|city/i.test(rot)) {
            return { key: 'cidade', svg: SVG_MAP.cidade, tone: '' };
        }
        if (/administra[çc][ãa]o|propriet[áa]rio|dono|management|owner/i.test(rot)) {
            return { key: 'admin', svg: SVG_MAP.admin, tone: '' };
        }
        if (/qualidade|quality/i.test(rot)) {
            return { key: 'qualidade', svg: SVG_MAP.qualidade, tone: 'tone-gold' };
        }
        if (/condi[çc][ãa]o|condition|conserva[çc][ãa]o/i.test(rot)) {
            const m = String(valorTexto || '').match(/\((\d+)\)/);
            const nota = m ? parseInt(m[1], 10) : null;
            let tone = 'tone-cond-high';
            if (nota !== null) {
                if (nota >= 16) tone = 'tone-cond-high';
                else if (nota >= 9) tone = 'tone-cond-med';
                else tone = 'tone-cond-low';
            }
            return { key: 'condicao', svg: SVG_MAP.condicao, tone, nota };
        }
        if (/dinheiro|saldo|cash|money/i.test(rot)) {
            return { key: 'dinheiro', svg: SVG_MAP.dinheiro, tone: 'tone-money' };
        }
        if (/custo|pre[çc]o|ingresso|taxa|aluguel|fee|price|cost|ticket|rent/i.test(rot)) {
            return { key: 'custo', svg: SVG_MAP.custo, tone: 'tone-cost' };
        }
        if (/capacidade|lota[çc][ãa]o|clientes|visitantes|pessoas|capacity|guests|visitors/i.test(rot)) {
            return { key: 'pessoas', svg: SVG_MAP.pessoas, tone: '' };
        }
        if (/estilo|g[êe]nero|m[úu]sica|genre|music/i.test(rot)) {
            return { key: 'musica', svg: SVG_MAP.musica, tone: '' };
        }
        return { key: 'outro', svg: SVG_MAP.info, tone: '' };
    }

    function extrairLinhasTabela(box, h2) {
        const table = Array.from(box.querySelectorAll('table')).find(t => !t.closest(`.${WRAP_CLASS}`));
        const itens = [];

        if (table) {
            const trs = Array.from(table.querySelectorAll('tr'));
            trs.forEach(tr => {
                const cells = Array.from(tr.children).filter(c => c.tagName === 'TD' || c.tagName === 'TH');
                if (cells.length < 2) return;
                const label = limparTexto(cells[0].textContent).replace(/:\s*$/, '');
                if (!label) return;
                itens.push({
                    label,
                    valNode: cells[1].cloneNode(true),
                    valText: limparTexto(cells[1].textContent)
                });
            });
            return itens;
        }

        // Fallback caso algum tema não use <table>
        Array.from(box.children).forEach(ch => {
            if (ch === h2 || ch.classList.contains(WRAP_CLASS) || ch.classList.contains(ORIG_BTN_CLASS)) return;
            const txt = limparTexto(ch.textContent);
            const idx = txt.indexOf(':');
            if (idx > 0 && idx < 40) {
                const label = limparTexto(txt.slice(0, idx));
                const div = document.createElement('div');
                div.textContent = limparTexto(txt.slice(idx + 1));
                itens.push({ label, valNode: div, valText: div.textContent });
            }
        });
        return itens;
    }

    function ocultarFilhosOriginais(box, h2) {
        Array.from(box.childNodes).forEach(node => {
            if (node === h2) return;
            if (node.nodeType === 1) {
                if (node.classList.contains(WRAP_CLASS) || node.classList.contains(ORIG_BTN_CLASS)) return;
                node.classList.add('pm-li-orig-hidden');
            } else if (node.nodeType === 3 && limparTexto(node.nodeValue)) {
                const sp = document.createElement('span');
                sp.className = 'pm-li-wrapped-txt pm-li-orig-hidden';
                sp.textContent = node.nodeValue;
                box.replaceChild(sp, node);
            }
        });
    }

    function restaurarOriginal() {
        document.querySelectorAll(`.${WRAP_CLASS}`).forEach(el => el.remove());
        document.querySelectorAll(`.${ORIG_BTN_CLASS}`).forEach(el => el.remove());
        document.querySelectorAll('.pm-li-orig-hidden').forEach(el => el.classList.remove('pm-li-orig-hidden'));
        document.querySelectorAll('.pm-li-wrapped-txt').forEach(sp => {
            const parent = sp.parentNode;
            if (parent) parent.replaceChild(document.createTextNode(sp.textContent || ''), sp);
        });
    }

    function renderizar() {
        const alvo = encontrarCaixaInfoLocal();
        if (!alvo) return;
        const { box, h2 } = alvo;

        const modo = lerModoVisualModulo('local-info');
        if (modo !== 'adaptada') {
            restaurarOriginal();
            return;
        }

        injetarEstilos();

        if (lerVerOriginalLocal()) {
            document.querySelectorAll(`.${WRAP_CLASS}`).forEach(el => el.remove());
            document.querySelectorAll('.pm-li-orig-hidden').forEach(el => el.classList.remove('pm-li-orig-hidden'));
            if (!box.querySelector(`.${ORIG_BTN_CLASS}.is-outside`)) {
                const btnVoltar = document.createElement('button');
                btnVoltar.type = 'button';
                btnVoltar.className = `${ORIG_BTN_CLASS} is-outside pm-ba-ignore`;
                btnVoltar.textContent = tUtils('Visual organizado', 'Organized view');
                btnVoltar.onclick = () => {
                    salvarVerOriginalLocal(false);
                    renderizar();
                };
                box.appendChild(btnVoltar);
            }
            return;
        }

        box.querySelectorAll(`.${ORIG_BTN_CLASS}.is-outside`).forEach(el => el.remove());

        const itens = extrairLinhasTabela(box, h2);
        if (itens.length === 0) return;

        ocultarFilhosOriginais(box, h2);

        let wrap = box.querySelector(`:scope > .${WRAP_CLASS}`);
        if (!wrap) {
            wrap = document.createElement('div');
            wrap.className = `${WRAP_CLASS} pm-ba-ignore`;
            box.appendChild(wrap);
        }
        wrap.textContent = '';

        const grid = document.createElement('div');
        grid.className = 'pm-li-grid';

        itens.forEach(({ label, valNode, valText }) => {
            const meta = identificarCampo(label, valText);

            const card = document.createElement('div');
            card.className = 'pm-li-card';

            const ico = document.createElement('span');
            ico.className = meta.tone ? `pm-li-ico ${meta.tone}` : 'pm-li-ico';
            ico.setAttribute('aria-hidden', 'true');
            ico.innerHTML = meta.svg;

            const body = document.createElement('div');
            body.className = 'pm-li-body';

            const lbl = document.createElement('div');
            lbl.className = 'pm-li-label';
            lbl.textContent = label;

            const val = document.createElement('div');
            val.className = 'pm-li-val';

            if (meta.key === 'qualidade' && valNode.querySelector('img')) {
                const starsWrap = document.createElement('span');
                starsWrap.className = 'pm-li-stars-wrap';
                while (valNode.firstChild) starsWrap.appendChild(valNode.firstChild);
                val.appendChild(starsWrap);
            } else {
                while (valNode.firstChild) val.appendChild(valNode.firstChild);
            }

            body.appendChild(lbl);
            body.appendChild(val);

            if (meta.key === 'condicao' && Number.isInteger(meta.nota)) {
                const pct = Math.max(0, Math.min(100, Math.round((meta.nota / 26) * 100)));
                const tier = meta.nota >= 16 ? 'tier-high' : (meta.nota >= 9 ? 'tier-med' : 'tier-low');
                const track = document.createElement('div');
                track.className = 'pm-li-cond-track';
                const fill = document.createElement('div');
                fill.className = `pm-li-cond-fill ${tier}`;
                fill.style.width = `${pct}%`;
                track.appendChild(fill);
                body.appendChild(track);
            }

            card.appendChild(ico);
            card.appendChild(body);
            grid.appendChild(card);
        });

        wrap.appendChild(grid);

        const footer = document.createElement('div');
        footer.className = 'pm-li-footer';
        const btnOrig = document.createElement('button');
        btnOrig.type = 'button';
        btnOrig.className = ORIG_BTN_CLASS;
        btnOrig.textContent = tUtils('Ver original', 'View original');
        btnOrig.onclick = () => {
            salvarVerOriginalLocal(true);
            renderizar();
        };
        footer.appendChild(btnOrig);
        wrap.appendChild(footer);
    }

    function setModo(modo) {
        if (modo !== 'adaptada') {
            restaurarOriginal();
            return;
        }
        renderizar();
    }

    function init() {
        renderizar();
    }

    return { init, setModo };
})();
