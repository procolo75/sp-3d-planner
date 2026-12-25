// Compila la card di Home Assistant in public/ha/: sp-3d-card.js e la pagina di prova (tutta in un file, si apre anche da disco).
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const configFile = join(root, 'vite.card.config.ts');
await build({ root, configFile });
const demo = await build({ root, configFile, build: { write: false, lib: { entry: join(root, 'src/ha3d/demo.ts'), formats: ['es'], fileName: () => 'demo.js' } } });
const js = demo[0].output[0].code.replace(/<\/script/gi, '<\\/script');
writeFileSync(join(root, 'public/ha/prova.html'), readFileSync(join(root, 'src/ha3d/demo.html'), 'utf8').replace('/*CARD*/', () => js));
console.log('card compilata in public/ha');
