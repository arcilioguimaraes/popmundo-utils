import { tUtils } from './i18n.js';

export function criarJanelaModuloDireita(idJanela, tituloModulo, corDestaque = '#38bdf8', onFechar = null) {
    const anterior = document.getElementById(idJanela);
    if (anterior && anterior.parentNode) {
        anterior.parentNode.removeChild(anterior);
    }

    const alvo = document.body || document.documentElement;
    if (!alvo) return null;

    const janelaMod = document.createElement('div');
    janelaMod.id = idJanela;
    janelaMod.style.cssText = [
        'position:fixed',
        'bottom:16px',
        'right:16px',
        'z-index:2147483647',
        'width:320px',
        'max-width:calc(100vw - 32px)',
        'max-height:calc(100vh - 32px)',
        'overflow-y:auto',
        'background:#181b22',
        'color:#ffffff',
        'border:1px solid #3c4459',
        'border-radius:12px',
        'font-family:"Segoe UI",system-ui,-apple-system,Arial,sans-serif',
        'font-size:12px',
        'box-shadow:0 12px 28px rgba(0,0,0,0.55)',
        'box-sizing:border-box'
    ].join(';');

    const cabecalho = document.createElement('div');
    cabecalho.style.cssText = [
        'display:flex',
        'align-items:center',
        'justify-content:space-between',
        'gap:8px',
        'padding:10px 12px',
        'background:#232732',
        'border-bottom:1px solid #2e3442'
    ].join(';');

    const esq = document.createElement('div');
    esq.style.cssText = 'display:flex;align-items:center;gap:7px;min-width:0;';

    const dot = document.createElement('span');
    dot.style.cssText = [
        'width:8px',
        'height:8px',
        'border-radius:50%',
        `background:${corDestaque}`,
        'flex-shrink:0'
    ].join(';');

    const tituloEl = document.createElement('span');
    tituloEl.textContent = tituloModulo;
    tituloEl.style.cssText = [
        'font-size:13px',
        'font-weight:700',
        'color:#ffffff',
        'white-space:nowrap',
        'overflow:hidden',
        'text-overflow:ellipsis'
    ].join(';');

    const dirControles = document.createElement('div');
    dirControles.style.cssText = 'display:flex;align-items:center;gap:5px;flex-shrink:0;';

    const btnMin = document.createElement('button');
    btnMin.type = 'button';
    btnMin.textContent = '−';
    btnMin.title = tUtils('Minimizar ou expandir', 'Minimize or expand');
    btnMin.style.cssText = [
        'width:26px',
        'height:24px',
        'display:inline-flex',
        'align-items:center',
        'justify-content:center',
        'background:#2b303d',
        'color:#ffffff',
        'border:1px solid #3c4354',
        'border-radius:6px',
        'font-size:12px',
        'font-weight:700',
        'cursor:pointer'
    ].join(';');

    const btnFechar = document.createElement('button');
    btnFechar.type = 'button';
    btnFechar.textContent = '×';
    btnFechar.title = tUtils('Fechar módulo', 'Close module');
    btnFechar.style.cssText = [
        'width:26px',
        'height:24px',
        'display:inline-flex',
        'align-items:center',
        'justify-content:center',
        'background:#3a1f24',
        'color:#fecdd3',
        'border:1px solid #7c3541',
        'border-radius:6px',
        'font-size:13px',
        'font-weight:700',
        'cursor:pointer'
    ].join(';');

    const corpo = document.createElement('div');
    corpo.style.cssText = 'padding:11px 12px;';

    let minimizado = false;
    btnMin.onclick = () => {
        minimizado = !minimizado;
        corpo.style.display = minimizado ? 'none' : 'block';
        btnMin.textContent = minimizado ? '+' : '−';
    };

    const destruir = () => {
        if (janelaMod.parentNode) {
            janelaMod.parentNode.removeChild(janelaMod);
        }
    };

    btnFechar.onclick = () => {
        if (typeof onFechar === 'function') {
            onFechar();
        } else {
            destruir();
        }
    };

    esq.appendChild(dot);
    esq.appendChild(tituloEl);
    dirControles.appendChild(btnMin);
    dirControles.appendChild(btnFechar);
    cabecalho.appendChild(esq);
    cabecalho.appendChild(dirControles);

    janelaMod.appendChild(cabecalho);
    janelaMod.appendChild(corpo);
    alvo.appendChild(janelaMod);

    return {
        janela: janelaMod,
        corpo,
        destruir,
        definirTitulo: (novoTitulo) => {
            tituloEl.textContent = novoTitulo;
        }
    };
}
