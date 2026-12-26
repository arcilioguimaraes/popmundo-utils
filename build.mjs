import fs from 'node:fs';
import { build, context } from 'esbuild';

const watchMode = process.argv.includes('--watch');
const headerBasico = fs.readFileSync(new URL('./src/header.txt', import.meta.url), 'utf8').trimEnd();
const headerComplementos = fs.readFileSync(new URL('./src/header-complementos.txt', import.meta.url), 'utf8').trimEnd();

const baseOptions = {
    entryPoints: ['src/main.js'],
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: ['es2020'],
    minify: false,
    charset: 'utf8',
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
    console.log('[Popmundo Utils] Builds gerados:');
    console.log(' - Básico: dist/popmundo-utils.user.js e popmundo-utils.user.js');
    console.log(' - Complementos: dist/popmundo-utils-complementos.user.js e popmundo-utils-complementos.user.js');
}
