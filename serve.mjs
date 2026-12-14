import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = 4173;
const HOST = '127.0.0.1';
const SCRIPT_PATH = path.join(__dirname, 'popmundo-utils.user.js');

const server = http.createServer((req, res) => {
    const reqPath = (req.url || '/').split('?')[0];
    if (req.method !== 'GET' || !['/', '/popmundo-utils.user.js', '/dist/popmundo-utils.user.js'].includes(reqPath)) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not found');
        return;
    }

    try {
        const content = fs.readFileSync(SCRIPT_PATH, 'utf8');
        res.writeHead(200, {
            'Content-Type': 'application/javascript; charset=utf-8',
            'Cache-Control': 'no-store, no-cache, must-revalidate',
            'Pragma': 'no-cache',
            'Access-Control-Allow-Origin': '*'
        });
        res.end(content);
    } catch (err) {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end(`Erro ao ler script: ${err.message}`);
    }
});

server.listen(PORT, HOST, () => {
    console.log(`[Popmundo Utils] Servidor local ativo em http://${HOST}:${PORT}/popmundo-utils.user.js`);
});
