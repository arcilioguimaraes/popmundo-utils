import fs from 'node:fs';
import { build, context } from 'esbuild';

const watchMode = process.argv.includes('--watch');
const header = fs.readFileSync(new URL('./src/header.txt', import.meta.url), 'utf8').trimEnd();

const options = {
    entryPoints: ['src/main.js'],
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: ['es2020'],
    minify: false,
    charset: 'utf8',
    banner: {
        js: `${header}\n`
    },
    outfile: 'dist/popmundo-utils.user.js'
};

if (watchMode) {
    const ctx = await context(options);
    await ctx.watch();
    console.log('[Popmundo Utils] Modo watch ativo. Recompilando em dist/popmundo-utils.user.js...');
} else {
    await build(options);
    fs.copyFileSync('dist/popmundo-utils.user.js', 'popmundo-utils.user.js');
    console.log('[Popmundo Utils] Build gerado em dist/popmundo-utils.user.js e popmundo-utils.user.js');
}
