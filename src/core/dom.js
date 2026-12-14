export function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

export function parseHTML(html) {
    return new DOMParser().parseFromString(html, 'text/html');
}

export function limparTexto(el) {
    return el ? el.textContent.replace(/\s+/g, ' ').trim() : '';
}
