import { mkdir, cp, rm, writeFile } from 'node:fs/promises';

const out = '.cloudflare/output/v1';
const workerDir = `${out}/workers/default`;

await rm('.cloudflare/output', { recursive: true, force: true });
await mkdir(`${workerDir}/bundle`, { recursive: true });
await mkdir(`${workerDir}/assets`, { recursive: true });

await writeFile(
  `${out}/config.json`,
  JSON.stringify({ buildContext: { isPreview: false } }, null, 2)
);

await writeFile(
  `${workerDir}/worker.config.json`,
  JSON.stringify(
    {
      name: 'arbol-de-richy',
      compatibilityDate: '2026-12-22',
      workersDev: true,
      assets: {
        runWorkerFirst: true,
      },
      env: {
        DB: {
          type: 'd1',
          id: 'e0063c3f-3add-44b3-9f50-033b78bab0d3',
          name: 'arbol-de-richy-db',
        },
        ASSETS: {
          type: 'assets',
        },
      },
      manifest: {
        type: 'complete',
        mainModule: 'index.js',
        modules: {
          'index.js': { type: 'esm' },
        },
      },
    },
    null,
    2
  )
);

await cp('worker/index.js', `${workerDir}/bundle/index.js`);
await cp('worker/arbol.html', `${workerDir}/assets/arbol.html`);

console.log('Build Output de Cloudflare generado en .cloudflare/output/v1');
