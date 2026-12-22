import { build } from 'vite';
import vue from '@vitejs/plugin-vue';
import { mkdir, writeFile } from 'node:fs/promises';

// A single local file, independent of the app's origin, storage and service worker.
const result = await build({
  define: { 'process.env.NODE_ENV': '"production"' },
  configFile: false,
  publicDir: false,
  plugins: [vue()],
  build: { write: false, lib: { entry: 'prototypes/reading/main.js', name: 'Reading', formats: ['iife'] } },
});
const { output } = Array.isArray(result) ? result[0] : result;
const script = output.find((item) => item.type === 'chunk').code;
const styles = output.find((item) => item.fileName.endsWith('.css')).source;
await mkdir('.local', { recursive: true });
await writeFile(
  '.local/reading.html',
  `<!doctype html><html lang="ru"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Траектория · Чтение дневника</title><style>${styles}</style>
<div id="app"></div><script>${script.replaceAll('</script', '<\\/script')}</script></html>`,
);
