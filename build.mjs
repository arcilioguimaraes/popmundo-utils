import fs from 'node:fs';
import { build, context } from 'esbuild';
import { CHANGELOG_RELEASES } from './src/core/changelog.js';

const watchMode = process.argv.includes('--watch');
const pkg = JSON.parse(fs.readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
const pkgVersion = String(pkg.version || '').trim();
const headerBasico = fs.readFileSync(new URL('./src/header.txt', import.meta.url), 'utf8').trimEnd();
const headerComplementos = fs.readFileSync(new URL('./src/header-complementos.txt', import.meta.url), 'utf8').trimEnd();

function validarSincronizacaoVersao() {
    const mBas = headerBasico.match(/^\/\/\s*@version\s+([^\s]+)/m);
    const mComp = headerComplementos.match(/^\/\/\s*@version\s+([^\s]+)/m);
    if (!mBas || mBas[1] !== pkgVersion) {
        console.warn(`[Popmundo Utils][AVISO] @version em src/header.txt (${mBas?.[1] || 'ausente'}) difere de package.json (${pkgVersion}).`);
    }
    if (!mComp || mComp[1] !== pkgVersion) {
        console.warn(`[Popmundo Utils][AVISO] @version em src/header-complementos.txt (${mComp?.[1] || 'ausente'}) difere de package.json (${pkgVersion}).`);
    }
    if (!CHANGELOG_RELEASES.some(r => r && r.version === pkgVersion)) {
        console.warn(`[Popmundo Utils][AVISO] Versão ${pkgVersion} ainda não possui entrada em src/core/changelog.js.`);
    }
}

validarSincronizacaoVersao();

const defineVars = {
    __PM_UTILS_VERSION__: JSON.stringify(pkgVersion)
};

const baseOptions = {
    entryPoints: ['src/main.js'],
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: ['es2020'],
    minify: false,
    charset: 'utf8',
    define: defineVars,
    banner: {
        js: `${headerBasico}\n`
    },
    outfile: 'dist/popmundo-utils.user.js'
};

const complementosOptions = {
    entryPoints: ['src/complementos-main.js'],
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: ['es2020'],
    minify: false,
    charset: 'utf8',
    define: defineVars,
    banner: {
        js: `${headerComplementos}\n`
    },
    outfile: 'dist/popmundo-utils-complementos.user.js'
};

if (watchMode) {
    const [ctxBase, ctxComp] = await Promise.all([
        context(baseOptions),
        context(complementosOptions)
    ]);
    await Promise.all([ctxBase.watch(), ctxComp.watch()]);
    console.log('[Popmundo Utils] Modo watch ativo para Básico + Complementos...');
} else {
    await Promise.all([build(baseOptions), build(complementosOptions)]);
    fs.copyFileSync('dist/popmundo-utils.user.js', 'popmundo-utils.user.js');
    fs.copyFileSync('dist/popmundo-utils-complementos.user.js', 'popmundo-utils-complementos.user.js');
    console.log(`[Popmundo Utils] Builds v${pkgVersion} gerados:`);
    console.log(' - Básico: dist/popmundo-utils.user.js e popmundo-utils.user.js');
    console.log(' - Complementos: dist/popmundo-utils-complementos.user.js e popmundo-utils-complementos.user.js');
}
